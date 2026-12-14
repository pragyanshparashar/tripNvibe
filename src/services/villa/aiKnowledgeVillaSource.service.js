const { quickJson } = require("../ai/gemini.service");
const { VILLA } = require("../../constants/app.constants");
const { toVillaRecords } = require("./villaJson");

const TAG_WORDS = {
  private_pool: "a private pool", party_friendly: "party-friendly house rules", beachfront: "near the beach",
  luxury: "luxury", games: "games and activities", scenic: "scenic views"
};

// Source 3: used when there is no catalog data and web search is unavailable.
// Gemini suggests villas from what it already knows. They are labelled in the
// app as AI-suggested from its knowledge: they may be outdated or not bookable.
// They still go through our filters and ranking like any other villa.
async function findKnownVillas(destination, requirements) {
  const wants = [
    ...requirements.mustHave.map((t) => `${TAG_WORDS[t] || t} (required)`),
    ...requirements.niceToHave.map((t) => `${TAG_WORDS[t] || t} (preferred)`)
  ];

  // The price target is a preference, not a rule: our filter applies the real
  // budget check. A hard budget rule made the model return nothing at all.
  const targetPerNight = Math.round(requirements.maxStayCost / requirements.nights / 100) * 100;
  const json = await quickJson(`
You are a travel expert. From your own knowledge (no web search), suggest up to 8
private villas or villa stays in ${destination}, India for a group trip.

The group: ${requirements.groupSize} guests, mood "${requirements.primaryMood}".
Wishes: ${wants.join(", ") || "none"}.
Price target: mostly villas at or under about ₹${targetPerNight.toLocaleString("en-IN")} per night
for the whole villa. Include one or two pricier ones only if few fit.

What to include:
- Named villa properties, villa resorts, or villas listed by established villa-rental
  companies in ${destination} that you know of. Prefer well-known ones.
- Do not make up names. If you are unsure a property exists, leave it out.
- pricePerNight: your best estimate in INR for the whole villa.
- maxGuests: how many guests it sleeps.
- tags: only from ${VILLA.TAGS.join(", ")}, and only if you believe the villa has it.
- sourceUrl: the property's official website if you know it, otherwise "".

Return ONLY JSON: {"villas":[{"name":"","area":"","pricePerNight":0,"maxGuests":0,"tags":[],"sourceUrl":""}]}`);

  return toVillaRecords(json, destination, "ai_known");
}

module.exports = { findKnownVillas };
