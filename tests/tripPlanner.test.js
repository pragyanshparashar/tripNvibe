const test = require("node:test");
const assert = require("node:assert");
const Module = require("module");

// Fake the database and Gemini so the planning flow runs offline. The fake
// Gemini answers by prompt type: villa knowledge, web-notes conversion, or itinerary.
const fake = { villas: [], catalogError: null, searchError: null, searchText: "", knownJson: "", aiText: "", prompts: [], searches: 0 };
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request.endsWith("villa/villaCatalog.service")) {
    return { findCatalogVillas: async () => { if (fake.catalogError) throw fake.catalogError; return fake.villas; } };
  }
  if (request.endsWith("ai/gemini.service")) {
    const fn = async (prompt) => {
      fake.prompts.push(prompt);
      if (prompt.includes("From your own knowledge")) return fake.knownJson;
      if (prompt.includes("Convert the villa notes")) return fake.webJson;
      return fake.aiText;
    };
    fn.quickJson = fn;
    fn.searchWithGrounding = async () => {
      fake.searches++;
      if (fake.searchError) throw fake.searchError;
      return { text: fake.searchText, sources: [] };
    };
    return fn;
  }
  return originalLoad.call(this, request, ...rest);
};
const { planTrip } = require("../src/services/tripPlanner.service");
const webSource = require("../src/services/villa/webVillaSource.service");
Module._load = originalLoad;

const trip = {
  destination: "North Goa", vibeType: "Friends & Celebration", secondaryPreferences: ["Private Pool"],
  groupSize: 6, budget: 10000, tripDates: { startDate: "2026-12-10", endDate: "2026-12-12" }
};
const villa = (o) => ({ externalId: "v1", name: "Villa One", destination: "Goa", area: "Anjuna", pricePerNight: 9000,
  maxGuests: 8, tags: ["private_pool", "party_friendly"], rating: 4.5, source: "catalog", verified: true, stats: {}, ...o });
const option = (o) => ({ title: "T", summary: "S", estimatedCost: 5000, hotelSuggestion: "x", transportation: "",
  restaurants: [], dayWisePlan: [], ...o });
const known = (villas) => JSON.stringify({ villas });
const quota = new Error('{"error":{"code":429,"message":"You exceeded your current quota"}}');

function reset() {
  Object.assign(fake, { villas: [], catalogError: null, searchError: null, searchText: "", webJson: "", knownJson: "", aiText: "", prompts: [], searches: 0 });
  webSource.resetPause();
  delete process.env.VILLA_WEB_SEARCH;
}

test("catalog villas: options tied to real villas, invented ones dropped", async () => {
  reset();
  fake.villas = [villa({}), villa({ externalId: "v2", name: "Villa Two", source: "sample", verified: false })];
  fake.aiText = JSON.stringify({ tripOptions: [
    option({ villaId: "v1", hotelSuggestion: "Wrong Name", estimatedCost: 100 }),
    option({ villaId: "made-up", hotelSuggestion: "Imaginary Villa" }),
    option({ villaId: "v2" })
  ] });

  const { tripOptions, noMatch, villaSource } = await planTrip(trip);
  assert.strictEqual(noMatch, null);
  assert.strictEqual(villaSource, "catalog");
  assert.deepStrictEqual(tripOptions.map((o) => o.villa.id).sort(), ["v1", "v2"]);
  const v1 = tripOptions.find((o) => o.villa.id === "v1");
  assert.strictEqual(v1.hotelSuggestion, "Villa One");
  assert.strictEqual(v1.estimatedCost, 3000);
  assert.strictEqual(v1.stayStatus, "verified");
  assert.strictEqual(tripOptions.find((o) => o.villa.id === "v2").stayStatus, "sample");
  assert.strictEqual(fake.searches, 0, "web search is not used when the catalog has villas");
});

test("catalog has villas but none fits: no-match explanation, no AI call", async () => {
  reset();
  fake.villas = [villa({ tags: ["party_friendly"] })];
  const { tripOptions, noMatch } = await planTrip(trip);
  assert.deepStrictEqual(tripOptions, []);
  assert.match(noMatch.suggestions[0], /drop a private pool/);
  assert.strictEqual(fake.prompts.length, 0);
});

test("no catalog, web search works: web villas used and labelled", async () => {
  reset();
  fake.searchText = "Found: Casa Web in Anjuna, pool, 8 guests, ₹9000/night";
  fake.webJson = known([{ name: "Casa Web", area: "Anjuna", pricePerNight: 9000, maxGuests: 8, tags: ["private_pool"], sourceUrl: "https://example.com/casa" }]);
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "web-casa-web-anjuna" })] });
  const { tripOptions, villaSource } = await planTrip(trip);
  assert.strictEqual(villaSource, "web");
  assert.strictEqual(tripOptions[0].stayStatus, "web");
  assert.strictEqual(tripOptions[0].villa.sourceUrl, "https://example.com/casa");
});

test("web search refused (quota): Gemini's own knowledge supplies villas, and search pauses", async () => {
  reset();
  fake.searchError = quota;
  fake.knownJson = known([
    { name: "Known Villa", area: "Candolim", pricePerNight: 8000, maxGuests: 8, tags: ["private_pool", "party_friendly"] },
    { name: "No Pool Villa", area: "Baga", pricePerNight: 6000, maxGuests: 8, tags: [] },
    { name: "Bad Entry", pricePerNight: 0, maxGuests: 4 }
  ]);
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "ai-known-villa-candolim" })] });

  const first = await planTrip(trip);
  assert.strictEqual(first.villaSource, "ai_known");
  assert.strictEqual(first.tripOptions.length, 1, "the no-pool villa is filtered out by the requirements");
  assert.strictEqual(first.tripOptions[0].stayStatus, "ai_known");
  assert.strictEqual(first.tripOptions[0].villa.name, "Known Villa");
  assert.strictEqual(fake.searches, 1);

  await planTrip(trip);
  assert.strictEqual(fake.searches, 1, "after a quota error web search is skipped for a while");
});

test("web search switched off by setting: goes straight to Gemini's knowledge", async () => {
  reset();
  process.env.VILLA_WEB_SEARCH = "false";
  fake.knownJson = known([{ name: "Known Villa", area: "Candolim", pricePerNight: 8000, maxGuests: 8, tags: ["private_pool"] }]);
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "ai-known-villa-candolim" })] });
  const { villaSource } = await planTrip(trip);
  assert.strictEqual(villaSource, "ai_known");
  assert.strictEqual(fake.searches, 0);
});

test("AI-known villas exist but none fits: explains the blocker instead of inventing stays", async () => {
  reset();
  fake.searchError = quota;
  fake.knownJson = known([{ name: "Pricey Pool Villa", area: "Baga", pricePerNight: 90000, maxGuests: 8, tags: ["private_pool"] }]);
  const { tripOptions, noMatch, villaSource } = await planTrip(trip);
  assert.deepStrictEqual(tripOptions, []);
  assert.strictEqual(villaSource, "ai_known");
  assert.match(noMatch.message, /None of the villas our AI found in North Goa/);
  assert.match(noMatch.suggestions[0], /budget of about ₹/);
});

test("no source has any villa: last resort is AI-only planning labelled 'may not exist'", async () => {
  reset();
  fake.searchError = quota;
  fake.knownJson = known([]);
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "" })] });
  const { tripOptions, villaSource } = await planTrip(trip);
  assert.strictEqual(villaSource, "ai");
  assert.strictEqual(tripOptions[0].stayStatus, "ai");
  assert.strictEqual(tripOptions[0].villa, null);
});

test("database error: planning carries on with the next source", async () => {
  reset();
  fake.catalogError = new Error("db down");
  fake.searchError = quota;
  fake.knownJson = known([{ name: "Known Villa", area: "Candolim", pricePerNight: 8000, maxGuests: 8, tags: ["private_pool"] }]);
  fake.aiText = JSON.stringify({ tripOptions: [option({ villaId: "ai-known-villa-candolim" })] });
  const { villaSource } = await planTrip(trip);
  assert.strictEqual(villaSource, "ai_known");
});
