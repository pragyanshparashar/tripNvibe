const { VILLA } = require("../../constants/app.constants");

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const ID_PREFIX = { web: "web", ai_known: "ai" };

// Turns an AI JSON reply ({"villas":[...]}) into villa records the filter and
// ranker understand. Drops anything without a name, price or guest limit, and
// any tag outside the fixed list. Never marked verified.
function toVillaRecords(jsonText, destination, source) {
  let parsed;
  try {
    parsed = JSON.parse(String(jsonText).replace(/```json|```/g, "").trim());
  } catch {
    return [];
  }

  const seen = new Set();
  return (Array.isArray(parsed?.villas) ? parsed.villas : [])
    .filter((v) => v && v.name && Number(v.pricePerNight) > 0 && Number(v.maxGuests) > 0)
    .map((v) => ({
      externalId: `${ID_PREFIX[source]}-${slug(`${v.name}-${v.area || ""}`)}`,
      name: String(v.name),
      destination,
      area: v.area ? String(v.area) : "",
      description: "",
      pricePerNight: Number(v.pricePerNight),
      maxGuests: Number(v.maxGuests),
      rating: null,
      tags: (Array.isArray(v.tags) ? v.tags : []).filter((t) => VILLA.TAGS.includes(t)),
      photos: [],
      sourceUrl: typeof v.sourceUrl === "string" && /^https?:\/\//.test(v.sourceUrl) ? v.sourceUrl : "",
      source,
      verified: false,
      stats: { chosen: 0, rejected: 0 }
    }))
    .filter((v) => (seen.has(v.externalId) ? false : seen.add(v.externalId)));
}

// Villas that live only in one response (not in our database).
function isTransientVillaId(id) {
  return /^(web|ai)-/.test(id);
}

module.exports = { toVillaRecords, isTransientVillaId };
