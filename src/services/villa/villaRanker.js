const { VILLA } = require("../../constants/app.constants");
const { stayCost } = require("./villaFilter");

const TAG_WORDS = {
  private_pool: "private pool", luxury: "luxury stay", games: "games and activities",
  party_friendly: "party-friendly", scenic: "scenic views", beachfront: "near the beach",
  nature: "surrounded by nature", family_friendly: "family-friendly"
};

function share(matched, total) {
  return total === 0 ? 0 : matched / total;
}

// Learned preference: a villa people keep choosing rises, one they keep
// rejecting falls. Smoothed so one early vote cannot dominate.
function feedbackScore(villa) {
  const chosen = villa.stats?.chosen || 0;
  const rejected = villa.stats?.rejected || 0;
  return (chosen + 1) / (chosen + rejected + 2);
}

// Scores eligible villas 0-100 and attaches reasons built only from the villa's
// real data, so "why it fits" can never be invented by the AI.
function rankVillas(villas, requirements) {
  const W = VILLA.WEIGHTS;

  const scored = villas.map((villa) => {
    const tags = villa.tags || [];
    const moodHits = requirements.moodTags.filter((t) => tags.includes(t));
    const niceHits = requirements.niceToHave.filter((t) => tags.includes(t));

    const cost = stayCost(villa, requirements);
    const priceFit = 1 - Math.min(1, cost / requirements.maxStayCost);

    const score =
      W.mood * share(moodHits.length, requirements.moodTags.length) +
      W.preferences * (requirements.niceToHave.length ? share(niceHits.length, requirements.niceToHave.length) : 1) +
      W.price * priceFit +
      W.rating * ((villa.rating || 0) / 5) +
      W.feedback * feedbackScore(villa);

    const reasons = [];
    for (const tag of requirements.mustHave) reasons.push(`Has ${TAG_WORDS[tag] || tag}, as you asked`);
    for (const tag of niceHits) reasons.push(`Offers ${TAG_WORDS[tag] || tag}`);
    for (const tag of moodHits) {
      if (!niceHits.includes(tag) && !requirements.mustHave.includes(tag)) {
        const word = TAG_WORDS[tag] || tag;
        reasons.push(`${word[0].toUpperCase()}${word.slice(1)}: suits a ${requirements.primaryMood} trip`);
      }
    }
    reasons.push(`Sleeps up to ${villa.maxGuests}, comfortably fits your group of ${requirements.groupSize}`);
    reasons.push(`About ₹${Math.round(cost / requirements.groupSize).toLocaleString("en-IN")} per person for the stay`);
    if (villa.rating) reasons.push(`Rated ${villa.rating} out of 5`);

    return { villa, score: Math.round(score * 10) / 10, reasons };
  });

  return scored.sort((a, b) => b.score - a.score);
}

module.exports = { rankVillas };
