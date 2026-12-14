// Loads villas from a CSV into MongoDB. Safe to re-run: records are matched on
// externalId and updated, never duplicated.
//
//   node scripts/importVillas.js data/sample-villas.csv
//   node scripts/importVillas.js path/to/real-villas.csv --dry-run   (check only)
//
// Columns: externalId,name,destination,area,description,pricePerNight,maxGuests,
// bedrooms,rating,tags,photos,sourceUrl,source,verified
// "tags" and "photos" use | as the separator. Valid tags are in VILLA.TAGS.
const fs = require("fs");
const path = require("path");
const { parseCsv, rowToVilla } = require("../src/services/villa/villaCsv");

async function main() {
  const file = process.argv[2];
  const dryRun = process.argv.includes("--dry-run");
  if (!file) {
    console.error("Usage: node scripts/importVillas.js <file.csv> [--dry-run]");
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(path.resolve(file), "utf8"));
  const villas = [];
  const problems = [];

  rows.forEach((row, i) => {
    const { villa, error } = rowToVilla(row);
    if (error) problems.push(`row ${i + 2}: ${error}`);
    else villas.push(villa);
  });

  console.log(`${villas.length} valid, ${problems.length} rejected`);
  problems.forEach((p) => console.log("  " + p));
  if (dryRun || villas.length === 0) return;

  require("dotenv").config({ quiet: true });
  const mongoose = require("mongoose");
  const Villa = require("../src/models/villa");
  await mongoose.connect(process.env.MONGO_URI);

  const result = await Villa.bulkWrite(
    villas.map((v) => ({ updateOne: { filter: { externalId: v.externalId }, update: { $set: v }, upsert: true } }))
  );
  console.log(`inserted ${result.upsertedCount}, updated ${result.modifiedCount}`);
  await mongoose.disconnect();
}

main().catch((err) => { console.error(err.message); process.exit(1); });
