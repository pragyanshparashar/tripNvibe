const test = require("node:test");
const assert = require("node:assert");
const { buildRequirements } = require("../src/services/villa/requirements.service");
const { filterVillas, explainNoMatch } = require("../src/services/villa/villaFilter");
const { rankVillas } = require("../src/services/villa/villaRanker");

const trip = {
  vibeType: "Friends & Celebration",
  secondaryPreferences: ["Private Pool", "Games & Activities"],
  groupSize: 6,
  budget: 10000,
  tripDates: { startDate: "2026-12-10", endDate: "2026-12-12" }
};
const villa = (o) => ({ name: "V", pricePerNight: 8000, maxGuests: 8, tags: [], rating: 4, stats: {}, ...o });

test("requirements: hard vs soft extras, nights and stay budget", () => {
  const r = buildRequirements(trip);
  assert.deepStrictEqual(r.mustHave, ["private_pool"]);
  assert.deepStrictEqual(r.niceToHave, ["games"]);
  assert.strictEqual(r.nights, 2);
  assert.strictEqual(r.maxStayCost, 36000); // 10000 * 6 people * 0.6
});

test("filter: drops villas that break capacity, budget or a must-have", () => {
  const r = buildRequirements(trip);
  const good = villa({ name: "good", tags: ["private_pool"] });
  const small = villa({ name: "small", tags: ["private_pool"], maxGuests: 4 });
  const dear = villa({ name: "dear", tags: ["private_pool"], pricePerNight: 30000 });
  const noPool = villa({ name: "noPool", tags: [] });
  const { eligible, rejected } = filterVillas([good, small, dear, noPool], r);
  assert.deepStrictEqual(eligible.map((v) => v.name), ["good"]);
  assert.deepStrictEqual(rejected.map((x) => x.failed), [["capacity"], ["budget"], ["tag:private_pool"]]);
});

test("no-match: names the single blocking rule", () => {
  const r = buildRequirements(trip);
  const { rejected } = filterVillas([villa({ tags: [] }), villa({ tags: [] })], r);
  const out = explainNoMatch(rejected, r, "Goa");
  assert.match(out.message, /No villa in Goa/);
  assert.match(out.suggestions[0], /2 villa\(s\).*drop a private pool/);
});

test("no-match: empty catalog is reported honestly", () => {
  const out = explainNoMatch([], buildRequirements(trip), "Goa");
  assert.match(out.message, /don't have any villas listed in Goa/);
});

test("ranking: better mood/preference match wins, reasons come from real data", () => {
  const r = buildRequirements(trip);
  const best = villa({ name: "best", tags: ["private_pool", "party_friendly", "games"] });
  const plain = villa({ name: "plain", tags: ["private_pool"] });
  const ranked = rankVillas([plain, best], r);
  assert.strictEqual(ranked[0].villa.name, "best");
  assert.ok(ranked[0].reasons.some((x) => /private pool, as you asked/.test(x)));
  assert.ok(ranked[0].reasons.some((x) => /games and activities/.test(x)));
});

test("ranking: feedback moves a villa up or down", () => {
  const r = buildRequirements(trip);
  const liked = villa({ name: "liked", tags: ["private_pool"], stats: { chosen: 20, rejected: 0 } });
  const disliked = villa({ name: "disliked", tags: ["private_pool"], stats: { chosen: 0, rejected: 20 } });
  assert.strictEqual(rankVillas([disliked, liked], r)[0].villa.name, "liked");
});

const { parseCsv, rowToVilla } = require("../src/services/villa/villaCsv");
const fs = require("fs");

test("csv: sample file parses and every row is valid", () => {
  const rows = parseCsv(fs.readFileSync(__dirname + "/../data/sample-villas.csv", "utf8"));
  assert.strictEqual(rows.length, 8);
  for (const row of rows) {
    const { villa, error } = rowToVilla(row);
    assert.ok(!error, error);
    assert.strictEqual(villa.verified, false);
    assert.strictEqual(villa.source, "sample");
  }
});

test("csv: quoted commas and bad rows are handled with clear errors", () => {
  const rows = parseCsv('externalId,name,destination,pricePerNight,maxGuests,tags\nx1,"Villa, with comma",Goa,5000,4,private_pool\nx2,Bad,Goa,abc,4,\nx3,BadTag,Goa,5000,4,jacuzzi\n');
  assert.strictEqual(rowToVilla(rows[0]).villa.name, "Villa, with comma");
  assert.match(rowToVilla(rows[1]).error, /pricePerNight must be a positive number/);
  assert.match(rowToVilla(rows[2]).error, /unknown tag\(s\) jacuzzi/);
});

const validateBudget = require("../src/services/ai/budgetValidator.service");

test("budget: nothing affordable gives a clear 422 message, not a generic 500", () => {
  assert.throws(
    () => validateBudget([{ estimatedCost: 9000 }], 4000),
    (err) => err.statusCode === 422 && /couldn't fit a trip within ₹4,000 per person/.test(err.clientMessage)
  );
});
