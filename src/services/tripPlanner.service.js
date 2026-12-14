const buildPrompt = require("./ai/promptBuilder.service");
const generateTripItinerary = require("./ai/gemini.service");
const parseItineraryResponse = require("./ai/itineraryParser.service");
const validateBudget = require("./ai/budgetValidator.service");
const { buildRequirements } = require("./villa/requirements.service");
const { filterVillas, explainNoMatch, stayCost } = require("./villa/villaFilter");
const { rankVillas } = require("./villa/villaRanker");
const { findCatalogVillas } = require("./villa/villaCatalog.service");
const webVillaSource = require("./villa/webVillaSource.service");
const { VILLA } = require("../constants/app.constants");

// How trustworthy the stay in an option is. The UI shows a label for each.
//   verified - confirmed villa from the catalog
//   unverified - catalog villa not yet checked by a person
//   sample - test data, never a real property
//   web - found by AI web search, not verified
//   ai - no villa data: the AI named the stay itself, it may not exist
function stayStatus(villa) {
  if (!villa) return "ai";
  if (villa.source === "sample") return "sample";
  if (villa.source === "web") return "web";
  return villa.verified ? "verified" : "unverified";
}

async function loadVillas(destination, requirements) {
  let villas = [];
  try {
    villas = await findCatalogVillas(destination);
  } catch (error) {
    // A database problem must not take trip planning down with it.
    console.log("VILLA CATALOG ERROR:", error.message);
  }

  if (villas.length === 0 && webVillaSource.isEnabled()) {
    try {
      villas = await webVillaSource.findWebVillas(destination, requirements);
    } catch (error) {
      console.log("WEB VILLA SEARCH ERROR:", error.message);
    }
  }

  return villas;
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

// Returns { tripOptions, noMatch }. noMatch is set (and tripOptions empty) when
// villas exist for the destination but none fits the user's firm requirements.
async function planTrip(tripDetails) {
  const requirements = buildRequirements(tripDetails);
  const villas = await loadVillas(tripDetails.destination, requirements);

  // No villa data for this destination: fall back to AI-only planning, labelled.
  if (villas.length === 0) {
    const aiResponse = await generateTripItinerary(buildPrompt(tripDetails));
    const { tripOptions } = parseItineraryResponse(aiResponse);
    const options = validateBudget(tripOptions, tripDetails.budget).map((option) => ({
      ...option,
      stayStatus: "ai",
      matchReasons: [],
      villa: null
    }));
    return { tripOptions: options, noMatch: null };
  }

  const { eligible, rejected } = filterVillas(villas, requirements);
  if (eligible.length === 0) {
    return { tripOptions: [], noMatch: explainNoMatch(rejected, requirements, tripDetails.destination) };
  }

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
  return { tripOptions: validateBudget(options, tripDetails.budget), noMatch: null };
}

module.exports = { planTrip, attachVillas, stayStatus };
