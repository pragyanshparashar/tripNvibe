const { searchWithGrounding, quickJson } = require("../ai/gemini.service");
const { toVillaRecords } = require("./villaJson");

// Source 2: Gemini searches the web (Google Search grounding) for real villas.
// On by default; set VILLA_WEB_SEARCH=false to switch it off. It needs a Gemini
// plan that includes search grounding. When the plan refuses (quota/permission),
// the source pauses itself for a while so users do not wait on a call that is
// known to fail; the planner then moves on to Gemini's own knowledge.

const QUOTA_PAUSE_MS = 30 * 60 * 1000;
let pausedUntil = 0;

function isEnabled() {
  return process.env.VILLA_WEB_SEARCH !== "false" && Date.now() >= pausedUntil;
}

function errorCode(error) {
  const match = /"code"\s*:\s*(\d+)/.exec(error.message || "");
  return match ? Number(match[1]) : null;
}

async function findWebVillas(destination, requirements) {
  let found;
  try {
    found = await searchWithGrounding(`
Search the web for real private villas that can be rented in ${destination}, India,
for ${requirements.groupSize} guests. Prefer villas with: ${[...requirements.mustHave, ...requirements.niceToHave].join(", ") || "no special requirements"}.
List up to 8 villas. For each give: name, area, nightly price in INR if shown, maximum guests,
amenities, and the web page where you found it. Only include villas you actually found; never invent one.`);
  } catch (error) {
    if ([429, 403].includes(errorCode(error))) {
      pausedUntil = Date.now() + QUOTA_PAUSE_MS;
      console.log("WEB VILLA SEARCH: not available on this Gemini plan, paused for 30 minutes");
    }
    throw error;
  }

  if (!found.text.trim()) return [];

  // Second step: turn the free text into strict JSON using only what it states.
  const json = await quickJson(`
Convert the villa notes below into JSON: {"villas":[{"name":"","area":"","pricePerNight":0,"maxGuests":0,"tags":[],"sourceUrl":""}]}
Rules: use only facts stated in the notes. Omit any villa with no price or no guest limit.
Leave "sourceUrl" empty if none is stated. Allowed tags are listed below.
Return ONLY JSON.

Allowed tags: private_pool, luxury, games, party_friendly, scenic, beachfront, nature, family_friendly

Notes:
${found.text}

Pages consulted:
${found.sources.join("\n")}`);

  return toVillaRecords(json, destination, "web");
}

// For tests.
function resetPause() {
  pausedUntil = 0;
}

module.exports = { findWebVillas, isEnabled, resetPause };
