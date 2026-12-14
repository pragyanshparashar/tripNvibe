const test = require("node:test");
const assert = require("node:assert");
const Module = require("module");

// Fake the database and Gemini so the planning flow runs offline.
const fake = { villas: [], catalogError: null, aiText: "", prompts: [] };
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request.endsWith("villa/villaCatalog.service")) {
    return { findCatalogVillas: async () => { if (fake.catalogError) throw fake.catalogError; return fake.villas; } };
  }
  if (request.endsWith("ai/gemini.service")) {
    const fn = async (prompt) => { fake.prompts.push(prompt); return fake.aiText; };
    fn.searchWithGrounding = async () => ({ text: "", sources: [] });
    return fn;
  }
  return originalLoad.call(this, request, ...rest);
};
const { planTrip } = require("../src/services/tripPlanner.service");
Module._load = originalLoad;

const trip = {
  destination: "North Goa", vibeType: "Friends & Celebration", secondaryPreferences: ["Private Pool"],
  groupSize: 6, budget: 10000, tripDates: { startDate: "2026-12-10", endDate: "2026-12-12" }
};
const villa = (o) => ({ externalId: "v1", name: "Villa One", destination: "Goa", area: "Anjuna", pricePerNight: 9000,
  maxGuests: 8, tags: ["private_pool", "party_friendly"], rating: 4.5, source: "catalog", verified: true, stats: {}, ...o });
const option = (o) => ({ title: "T", summary: "S", estimatedCost: 5000, hotelSuggestion: "x", transportation: "",
  restaurants: [], dayWisePlan: [], ...o });

test("matched villas: options are tied to real villas, invented ones dropped", async () => {
  fake.villas = [villa({}), villa({ externalId: "v2", name: "Villa Two", source: "sample", verified: false })];
  fake.catalogError = null;
  fake.aiText = JSON.stringify({ tripOptions: [
    option({ villaId: "v1", hotelSuggestion: "Wrong Name", estimatedCost: 100 }),
    option({ villaId: "made-up", hotelSuggestion: "Imaginary Villa" }),
    option({ villaId: "v2" })
  ] });
  fake.prompts = [];

  const { tripOptions, noMatch } = await planTrip(trip);
  assert.strictEqual(noMatch, null);
  assert.deepStrictEqual(tripOptions.map((o) => o.villa.id).sort(), ["v1", "v2"]);
  const v1 = tripOptions.find((o) => o.villa.id === "v1");
  assert.strictEqual(v1.hotelSuggestion, "Villa One");     // real name, not the AI's
  assert.strictEqual(v1.estimatedCost, 3000);              // raised to the stay cost: 9000*2/6
  assert.strictEqual(v1.stayStatus, "verified");
  assert.strictEqual(tripOptions.find((o) => o.villa.id === "v2").stayStatus, "sample");
  assert.ok(v1.matchReasons.length > 0);
  assert.match(fake.prompts[0], /Matched Stays:[\s\S]*id: v1/);
});

test("villas exist but none fits: returns a no-match explanation, no AI call", async () => {
  fake.villas = [villa({ tags: ["party_friendly"] })];
  fake.prompts = [];
  const { tripOptions, noMatch } = await planTrip(trip);
  assert.deepStrictEqual(tripOptions, []);
  assert.match(noMatch.message, /No villa in North Goa/);
  assert.match(noMatch.suggestions[0], /drop a private pool/);
  assert.strictEqual(fake.prompts.length, 0);
});

test("no villa data: falls back to AI-only plans labelled as unverified", async () => {
  fake.villas = [];
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "" })] });
  const { tripOptions } = await planTrip(trip);
  assert.strictEqual(tripOptions[0].stayStatus, "ai");
  assert.strictEqual(tripOptions[0].villa, null);
});

test("database error: planning still works via the AI-only path", async () => {
  fake.catalogError = new Error("db down");
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "" })] });
  const { tripOptions } = await planTrip(trip);
  assert.strictEqual(tripOptions[0].stayStatus, "ai");
  fake.catalogError = null;
});
