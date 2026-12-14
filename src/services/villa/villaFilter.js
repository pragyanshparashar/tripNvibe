const { VILLA } = require("../../constants/app.constants");

const TAG_LABELS = {
  private_pool: "a private pool",
  party_friendly: "party-friendly house rules",
  beachfront: "being near the beach"
};

function stayCost(villa, requirements) {
  return villa.pricePerNight * requirements.nights;
}

// Every firm rule a villa breaks. An empty list means it is eligible.
function failedRules(villa, requirements) {
  const failed = [];

  if (villa.maxGuests < requirements.groupSize) failed.push("capacity");
  if (stayCost(villa, requirements) > requirements.maxStayCost) failed.push("budget");

  for (const tag of requirements.mustHave) {
    if (!(villa.tags || []).includes(tag)) failed.push(`tag:${tag}`);
  }

  return failed;
}

function filterVillas(villas, requirements) {
  const eligible = [];
  const rejected = [];

  for (const villa of villas) {
    const failed = failedRules(villa, requirements);
    if (failed.length === 0) eligible.push(villa);
    else rejected.push({ villa, failed });
  }

  return { eligible, rejected };
}

// When nothing passes, work out which single rule is the blocker: for each rule,
// how many villas would pass if only that rule were dropped. Returns a message
// safe to show a user plus concrete alternatives.
// source: "catalog" for the client's villa data; anything else means the
// villas came from AI search or AI knowledge, so the wording must not claim
// that no such villa exists at all.
function explainNoMatch(rejected, requirements, destination, source = "catalog") {
  if (rejected.length === 0) {
    return {
      message: `We don't have any villas listed in ${destination} yet.`,
      suggestions: ["Try a nearby destination."]
    };
  }

  const rules = new Set(rejected.flatMap((r) => r.failed));
  const suggestions = [];

  for (const rule of rules) {
    const wouldPass = rejected.filter((r) => r.failed.every((f) => f === rule));
    if (wouldPass.length === 0) continue;

    if (rule === "capacity") {
      const best = Math.max(...wouldPass.map((r) => r.villa.maxGuests));
      suggestions.push(`${wouldPass.length} villa(s) match everything else but sleep at most ${best} guests: try a smaller group.`);
    } else if (rule === "budget") {
      const cheapest = Math.min(...wouldPass.map((r) => stayCost(r.villa, requirements)));
      const needed = Math.ceil(cheapest / (requirements.groupSize * VILLA.STAY_BUDGET_SHARE) / 100) * 100;
      suggestions.push(`${wouldPass.length} villa(s) match everything else with a budget of about ₹${needed.toLocaleString("en-IN")} per person.`);
    } else if (rule.startsWith("tag:")) {
      const label = TAG_LABELS[rule.slice(4)] || rule.slice(4);
      suggestions.push(`${wouldPass.length} villa(s) match everything else if you drop ${label}.`);
    }
  }

  if (suggestions.length === 0) {
    suggestions.push("Several of your requirements conflict. Try removing one extra or raising the budget.");
  }

  return {
    message: source === "catalog"
      ? `No villa in ${destination} matches all of your requirements.`
      : `None of the villas our AI found in ${destination} match all of your requirements.`,
    suggestions
  };
}

module.exports = { filterVillas, explainNoMatch, failedRules, stayCost };
