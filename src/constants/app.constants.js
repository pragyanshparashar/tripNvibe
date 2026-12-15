const ROOM_STATUS = {
    PLANNING : 'planning' ,
    VOTING : 'voting' ,
    FINALIZED : 'finalized'
}

const GEMINI = {
    // Pinned deliberately, NOT an alias like `gemini-flash-latest`. Aliases move
    // between model generations without warning, and each generation has its own
    // free-tier quota bucket — the alias had drifted onto a model capped at
    // 20 requests/day, which is what made generation start failing constantly.
    MODEL : 'gemini-3.5-flash',

    // Tried when the primary model is rate-limited or errors. Separate quota
    // bucket, and roughly 3x faster at some cost to itinerary richness.
    FALLBACK_MODEL : 'gemini-3.5-flash-lite',

    // These are thinking models: reasoning tokens are drawn from the same output
    // budget as the response. The default budget is too small here, so the model
    // spends it thinking and returns empty text. Measured: ~2.1k thinking tokens
    // + ~4k response tokens for 4 itineraries.
    MAX_OUTPUT_TOKENS : 32768,

    // Number of itineraries per generation. Each one costs meaningful latency:
    // 10 options took ~122s, 4 options takes ~27s.
    TRIP_OPTION_COUNT : 4,

    // Per-attempt ceiling, not a total. Measured live latency for the primary
    // swings widely (13s, 46s, and one run past 90s), so this is set to give up
    // on a slow primary early rather than ride it out — the lite fallback
    // answers in under 10s, making fail-fast-then-retry the faster path.
    REQUEST_TIMEOUT_MS : 45000,

    // Limit for the primary model only. Shorter than REQUEST_TIMEOUT_MS so a
    // primary that hangs (seen 2026-12-15: no answer at all, even to a one-line
    // prompt) leaves time for the fallback and its retries within the app's
    // 120 s request limit.
    PRIMARY_TIMEOUT_MS : 30000,

    // Tries on the fallback model when it answers "503 high demand". Those
    // errors come back in about a second, so retries cost little time.
    FALLBACK_ATTEMPTS : 3,
    RETRY_DELAY_MS : 1500,

    // Ceiling for each villa step (web search, and the quick JSON calls that
    // list or convert villas). Kept short so the itinerary call that follows
    // still fits inside the app's 120 s request limit.
    WEB_SEARCH_TIMEOUT_MS : 25000
}

// The trip's intent is one primary mood plus optional secondary preferences.
// A single primary keeps the AI's ranking focused; secondaries only refine it.
// Keep these lists in sync with frontend/src/constants/vibes.js.
const VIBE = {
    PRIMARY_MOODS : [
        'Couple Getaway',
        'Friends & Celebration',
        'Nature Escape',
        'Adventure & Camping'
    ],
    SECONDARY_PREFERENCES : [
        'Luxury Stay',
        'Games & Activities',
        'Party-Friendly',
        'Nature & Scenic Views',
        'Near the Beach',
        'Private Pool'
    ],
    MAX_SECONDARY_PREFERENCES : 3
}

// Villa matching. Amenity tags are the shared vocabulary between the villa
// catalog (CSV / database) and the rules below.
const VILLA = {
    TAGS : [
        'private_pool', 'luxury', 'games', 'party_friendly',
        'scenic', 'beachfront', 'nature', 'family_friendly'
    ],

    // Firm yes/no rules: a villa without the tag is dropped. Reserved for
    // facts about the property or its house rules. Subjective extras
    // (luxury, games, scenic views) only influence ranking.
    HARD_PREFERENCE_TAGS : {
        'Private Pool'   : 'private_pool',
        'Party-Friendly' : 'party_friendly',
        'Near the Beach' : 'beachfront'
    },
    SOFT_PREFERENCE_TAGS : {
        'Luxury Stay'           : 'luxury',
        'Games & Activities'    : 'games',
        'Nature & Scenic Views' : 'scenic'
    },

    // Tags that suggest a villa suits each primary mood, used for ranking only.
    MOOD_TAGS : {
        'Couple Getaway'        : ['luxury', 'private_pool', 'scenic'],
        'Friends & Celebration' : ['party_friendly', 'games', 'private_pool'],
        'Nature Escape'         : ['nature', 'scenic'],
        'Adventure & Camping'   : ['nature', 'games']
    },

    // Budget is per person for the whole trip. The stay may use this share of
    // it; the rest is left for food, transport and activities.
    STAY_BUDGET_SHARE : 0.6,

    // How many villas are handed to the AI to build itineraries around.
    MAX_OPTIONS : 4,

    // Ranking weights (sum to 100).
    WEIGHTS : { mood : 30, preferences : 25, price : 20, rating : 15, feedback : 10 }
}

module.exports = {ROOM_STATUS,GEMINI,VIBE,VILLA};
