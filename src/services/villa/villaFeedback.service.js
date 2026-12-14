const Villa = require("../../models/villa");

// Records a group's final decision: the winning villa counts as chosen, the
// other shortlisted villas as rejected. The ranker reads these counters, so
// villas that groups keep picking rise in future results.
async function recordGroupDecision(tripOptions, choiceIndex) {
  const updates = [];

  tripOptions.forEach((option, index) => {
    const villaId = option?.villa?.id;
    if (!villaId || villaId.startsWith("web-")) return; // web results are not stored
    const field = index === choiceIndex ? "stats.chosen" : "stats.rejected";
    updates.push({ updateOne: { filter: { externalId: villaId }, update: { $inc: { [field]: 1 } } } });
  });

  if (updates.length === 0) return;
  await Villa.bulkWrite(updates);
}

module.exports = { recordGroupDecision };
