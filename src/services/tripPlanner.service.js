const buildPrompt = require("./ai/promptBuilder.service");
const generateTripItinerary = require("./ai/gemini.service");
const parseItineraryResponse = require("./ai/itineraryParser.service");
const validateBudget = require("./ai/budgetValidator.service");
const { buildRequirements } = require("./villa/requirements.service");
const { filterVillas, explainNoMatch, stayCost } = require("./villa/villaFilter");
const { rankVillas } = require("./villa/villaRanker");
const { findCatalogVillas } = require("./villa/villaCatalog.service");
const webVillaSource = require("./villa/webVillaSource.service");
const { findKnownVillas } = require("./villa/aiKnowledgeVillaSource.service");
const { VILLA } = require("../constants/app.constants");

// How trustworthy the stay in an option is. The UI shows a label for each.
//   verified - confirmed villa from the catalog
//   unverified - catalog villa not yet checked by a person
//   sample - test data, never a real property
//   web - found by AI web search, not verified
//   ai_known - suggested by Gemini from its own knowledge, may be outdated
//   ai - last resort: the AI named the stay inside the itinerary, it may not exist
function stayStatus(villa) {
  if (!villa) return "ai";
  if (villa.source === "sample") return "sample";
  if (villa.source === "web") return "web";
  if (villa.source === "ai_known") return "ai_known";
  return villa.verified ? "verified" : "unverified";
}

// Villa sources, tried in order until one gives villas that fit:
//   1. catalog  - the client's villa database (verified data wins)
//   2. web      - Gemini web search (needs a plan with search grounding)
//   3. ai_known - Gemini's own knowledge, when web search is unavailable
// A source that errors or returns nothing is skipped, never fatal.
const SOURCES = [
  { name: "catalog", find: (destination) => findCatalogVillas(destination) },
  { name: "web", enabled: () => webVillaSource.isEnabled(), find: (d, r) => webVillaSource.findWebVillas(d, r) },
  { name: "ai_known", find: (d, r) => findKnownVillas(d, r) }
];

async function trySource(source, destination, requirements) {
  if (source.enabled && !source.enabled()) return [];
  try {
    return await source.find(destination, requirements);
  } catch (error) {
    console.log(`VILLA SOURCE ${source.name} FAILED:`, error.message.slice(0, 200));
    return [];
  }
}

// Joins each AI option to the real villa it was built around. Options that
// point at an unknown stay are dropped: that is the AI inventing a villa.
function attachVillas(tripOptions, matched, requirements) {
  const byId = new Map(matched.map((entry) => [entry.villa.externalId, entry]));
  const used = new Set();
  const result = [];

  for (const option of tripOptions) {
    const entry = byId.get(option.villaId);
    if (!entry || used.has(option.villaId)) continue;
    used.add(option.villaId);

    const { villa, reasons, score } = entry;
    const stayPerPerson = Math.round(stayCost(villa, requirements) / requirements.groupSize);

    result.push({
      ...option,
      hotelSuggestion: villa.name,
      // The stay cost is a known fact, so the total can never be below it.
      estimatedCost: Math.max(Number(option.estimatedCost) || 0, stayPerPerson),
      stayStatus: stayStatus(villa),
      matchScore: score,
      matchReasons: reasons,
      villa: {
        id: villa.externalId,
        name: villa.name,
        area: villa.area,
        destination: villa.destination,
        pricePerNight: villa.pricePerNight,
        maxGuests: villa.maxGuests,
        rating: villa.rating,
        tags: villa.tags,
        photos: villa.photos || [],
        sourceUrl: villa.sourceUrl || "",
        stayPerPerson
      }
    });
  }

  return result;
}

async function planWithVillas(tripDetails, requirements, eligible) {
  const matched = rankVillas(eligible, requirements).slice(0, VILLA.MAX_OPTIONS);
  const aiResponse = await generateTripItinerary(buildPrompt(tripDetails, matched, requirements));
  const { tripOptions } = parseItineraryResponse(aiResponse);

  const options = attachVillas(tripOptions, matched, requirements);
  if (options.length === 0) {
    const error = new Error("AI did not build any option around a matched villa");
    error.statusCode = 502;
    error.clientMessage = "Our AI planner returned an unexpected response. Please try again.";
    throw error;
  }

  // Keep the best-ranked villa first, whatever order the AI wrote them in.
  options.sort((a, b) => b.matchScore - a.matchScore);
  return validateBudget(options, tripDetails.budget);
}

// Last resort: no source produced a fitting villa, so the AI plans the whole
// trip and names the stay itself. Labelled "may not exist" in the app.
async function planWithoutVillas(tripDetails) {
  const aiResponse = await generateTripItinerary(buildPrompt(tripDetails));
  const { tripOptions } = parseItineraryResponse(aiResponse);
  return validateBudget(tripOptions, tripDetails.budget).map((option) => ({
    ...option,
    stayStatus: "ai",
    matchReasons: [],
    villa: null
  }));
}

// Returns { tripOptions, noMatch, villaSource }.
// noMatch is set (and tripOptions empty) when a source returned villas but none
// meets the firm requirements: we explain the blocking rule (for example the
// budget) instead of falling back to stays the AI would have to invent.
async function planTrip(tripDetails) {
  const requirements = buildRequirements(tripDetails);

  for (const source of SOURCES) {
    const villas = await trySource(source, tripDetails.destination, requirements);
    if (villas.length === 0) continue;

    const { eligible, rejected } = filterVillas(villas, requirements);
    if (eligible.length === 0) {
      return {
        tripOptions: [],
        noMatch: explainNoMatch(rejected, requirements, tripDetails.destination, source.name),
        villaSource: source.name
      };
    }

    return {
      tripOptions: await planWithVillas(tripDetails, requirements, eligible),
      noMatch: null,
      villaSource: source.name
    };
  }

  return { tripOptions: await planWithoutVillas(tripDetails), noMatch: null, villaSource: "ai" };
}

module.exports = { planTrip, attachVillas, stayStatus };
