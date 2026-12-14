const generateTripItinerary = require("../ai/gemini.service");
const { searchWithGrounding } = generateTripItinerary;
const { VILLA } = require("../../constants/app.constants");

// OPTIONAL source, off unless VILLA_WEB_SEARCH=true. Asks Gemini to search the
// web for real villas and returns them marked as unverified web results.
// It is a stand-in until the client supplies a verified villa database or
// partner API, and it needs a Gemini key whose plan includes search grounding.

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isEnabled() {
  return process.env.VILLA_WEB_SEARCH === "true";
}

async function findWebVillas(destination, requirements) {
  const { text, sources } = await searchWithGrounding(`
Search the web for real private villas that can be rented in ${destination}, India,
for ${requirements.groupSize} guests. Prefer villas with: ${[...requirements.mustHave, ...requirements.niceToHave].join(", ") || "no special requirements"}.
List up to 8 villas. For each give: name, area, nightly price in INR if shown, maximum guests,
amenities, and the web page where you found it. Only include villas you actually found; never invent one.`);

  if (!text.trim()) return [];

  // Second step: turn the free text into strict JSON using only what it states.
  const json = await generateTripItinerary(`
Convert the villa notes below into JSON: {"villas":[{"name":"","area":"","pricePerNight":0,"maxGuests":0,"tags":[],"sourceUrl":""}]}
Rules: use only facts stated in the notes. Omit any villa with no price or no guest limit.
"tags" may only contain values from: ${VILLA.TAGS.join(", ")}. Leave "sourceUrl" empty if none is stated.
Return ONLY JSON.

Notes:
${text}

Pages consulted:
${sources.join("\n")}`);

  let parsed;
  try {
    parsed = JSON.parse(json.replace(/```json|```/g, "").trim());
  } catch {
    return [];
  }

  return (parsed.villas || [])
    .filter((v) => v.name && v.pricePerNight > 0 && v.maxGuests > 0)
    .map((v) => ({
      externalId: `web-${slug(`${v.name}-${v.area}`)}`,
      name: v.name,
      destination,
      area: v.area || "",
      description: "",
      pricePerNight: v.pricePerNight,
      maxGuests: v.maxGuests,
      rating: null,
      tags: (v.tags || []).filter((t) => VILLA.TAGS.includes(t)),
      photos: [],
      sourceUrl: v.sourceUrl || "",
      source: "web",
      verified: false,
      stats: { chosen: 0, rejected: 0 }
    }));
}

module.exports = { findWebVillas, isEnabled };
