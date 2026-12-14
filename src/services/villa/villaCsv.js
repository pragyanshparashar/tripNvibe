const { VILLA } = require("../../constants/app.constants");

// Minimal CSV reader: handles quoted fields, commas and quotes inside quotes.
function parseCsv(text) {
  const rows = [];
  let field = "", row = [], quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); if (row.some((cell) => cell.trim() !== "")) rows.push(row); }

  const [header, ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((h, i) => [h.trim(), (cells[i] || "").trim()])));
}

const list = (value) => value.split("|").map((s) => s.trim()).filter(Boolean);

// Validates one CSV row. Returns { villa } or { error } with a message a person
// can act on, so bad rows are reported instead of silently skipped.
function rowToVilla(row) {
  const required = ["externalId", "name", "destination", "pricePerNight", "maxGuests"];
  const missing = required.filter((k) => !row[k]);
  if (missing.length) return { error: `missing ${missing.join(", ")}` };

  const pricePerNight = Number(row.pricePerNight);
  const maxGuests = Number(row.maxGuests);
  if (!(pricePerNight > 0)) return { error: `pricePerNight must be a positive number (got "${row.pricePerNight}")` };
  if (!(maxGuests >= 1)) return { error: `maxGuests must be at least 1 (got "${row.maxGuests}")` };

  const tags = list(row.tags || "");
  const unknown = tags.filter((t) => !VILLA.TAGS.includes(t));
  if (unknown.length) return { error: `unknown tag(s) ${unknown.join(", ")}. Valid: ${VILLA.TAGS.join(", ")}` };

  const source = row.source || "catalog";
  if (!["catalog", "sample", "web"].includes(source)) return { error: `unknown source "${source}"` };

  const rating = row.rating === "" || row.rating === undefined ? null : Number(row.rating);
  if (rating !== null && !(rating >= 0 && rating <= 5)) return { error: `rating must be 0-5 (got "${row.rating}")` };

  return {
    villa: {
      externalId: row.externalId,
      name: row.name,
      destination: row.destination,
      area: row.area || "",
      description: row.description || "",
      pricePerNight,
      maxGuests,
      bedrooms: Number(row.bedrooms) || 1,
      rating,
      tags,
      photos: list(row.photos || ""),
      sourceUrl: row.sourceUrl || "",
      source,
      verified: row.verified === "true"
    }
  };
}

module.exports = { parseCsv, rowToVilla };
