const Villa = require("../../models/villa");

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// "North Goa, India" -> ["north", "goa", "india"]. A villa matches when its
// destination or area equals any word the user typed.
function destinationTokens(destination) {
  return [...new Set(
    String(destination).toLowerCase().split(/[\s,]+/).filter((word) => word.length >= 3)
  )];
}

async function findCatalogVillas(destination) {
  const tokens = destinationTokens(destination);
  if (tokens.length === 0) return [];

  const patterns = tokens.map((t) => new RegExp(`^${escapeRegex(t)}$`, "i"));
  return Villa.find({
    $or: [{ destination: { $in: patterns } }, { area: { $in: patterns } }]
  }).lean();
}

module.exports = { findCatalogVillas, destinationTokens };
