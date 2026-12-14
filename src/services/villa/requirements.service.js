const { VILLA } = require("../../constants/app.constants");

// Turns the user's mood and extras into rules the filter and ranker can use.
// This is a fixed table on purpose: it is instant, free, predictable and
// testable. The AI is only used later, to write about villas that passed.

function nightsBetween(startDate, endDate) {
  const ms = new Date(endDate) - new Date(startDate);
  const nights = Math.round(ms / 86400000);
  return Number.isFinite(nights) && nights > 0 ? nights : 1;
}

function buildRequirements({ vibeType, secondaryPreferences = [], groupSize, budget, tripDates }) {
  const mustHave = [];
  const niceToHave = [];

  for (const pref of secondaryPreferences) {
    if (VILLA.HARD_PREFERENCE_TAGS[pref]) mustHave.push(VILLA.HARD_PREFERENCE_TAGS[pref]);
    else if (VILLA.SOFT_PREFERENCE_TAGS[pref]) niceToHave.push(VILLA.SOFT_PREFERENCE_TAGS[pref]);
  }

  const nights = nightsBetween(tripDates.startDate, tripDates.endDate);
  const people = Number(groupSize);
  const perPersonBudget = Number(budget);

  return {
    primaryMood: vibeType,
    moodTags: VILLA.MOOD_TAGS[vibeType] || [],
    mustHave,
    niceToHave,
    groupSize: people,
    nights,
    // Most the whole villa may cost for the stay.
    maxStayCost: Math.round(perPersonBudget * people * VILLA.STAY_BUDGET_SHARE),
    perPersonBudget
  };
}

module.exports = { buildRequirements, nightsBetween };
