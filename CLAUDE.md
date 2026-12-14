# TripnVibe: project notes

Read this first. It records what the project is, how it is built, the rules we follow, and the state of the branches, so none of it has to be rediscovered.

## What it is

A group trip planner. An organizer answers a short "Vibe Check", AI generates trip options, friends join a **Trip Room** with a 6-character code, vote on the options, split expenses and pay.

Client roadmap: [docs/IMPROVEMENT_ROADMAP.md](docs/IMPROVEMENT_ROADMAP.md) (original `.docx` and survey charts are in `docs/`). It comes from the Level 1 MVP survey (28 responses).

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Node.js, Express 5, Mongoose 9 (MongoDB), Socket.IO 4 (live room updates) |
| AI | Google Gemini via `@google/genai`. Models are pinned in `src/constants/app.constants.js` (`GEMINI`), on purpose: aliases like `-latest` drifted onto a model with a tiny daily quota |
| Frontend | React 18, Vite 5, React Router 6, Tailwind 3, axios, socket.io-client |
| Photos | Unsplash API (`frontend/src/services/unsplashService.js`) |
| Hosting | Render, single web service (`render.yaml`). The backend also serves the built frontend from `frontend/dist` |

Tests: `npm test` runs the backend unit tests in `tests/` (Node's built-in runner, no extra packages). They cover requirements, filters, no-match, ranking, CSV import and the planning flow with the database and Gemini faked. There are no frontend tests: verify with lint, build and a manual run.

## Layout

```
src/                     backend (CommonJS)
  controllers/ routes/ services/ models/ middlewares/ config/ utils/
  prompts/itinerary.prompts.js        master AI prompt (normal mode and villa mode)
  services/ai/                         prompt builder, Gemini call, parser, budget validator
  services/tripPlanner.service.js      the whole planning flow, see "How a trip is planned"
  services/villa/                      requirements, filter, ranker, catalog, CSV, web source, feedback
  models/villa.js                      villa record
  constants/app.constants.js           ROOM_STATUS, GEMINI settings, VIBE lists, VILLA rules and weights
scripts/importVillas.js  load villas from CSV into MongoDB
data/sample-villas.csv   8 SAMPLE villas for testing (not real properties)
tests/                   backend unit tests
frontend/src/            React app
  pages/ components/ context/TripContext.jsx  services/ constants/vibes.js
docs/                    client roadmap and survey results
```

API (all under `/api/v1`):
- `POST /vibe/generate`: build the prompt, call Gemini, parse and budget-check the options
- `POST /rooms/create`, `POST /rooms/join/:roomCode`, `GET /rooms/:roomCode`
- `POST /rooms/:roomCode/vote`, `/finalize`, `/expenses`, `/complete-payment`; `DELETE /rooms/:roomCode/expenses/:expenseId`

## Run it

```
npm install && npm install --prefix frontend      # dependencies
npm start                                         # backend on PORT (serves frontend/dist)
npm run dev --prefix frontend                     # frontend dev server
npm run build                                     # production build (what Render runs)
npm run lint --prefix frontend                    # lint
npm test                                          # backend unit tests
npm run import:villas -- data/sample-villas.csv --dry-run   # check a villa CSV
npm run import:villas -- path/to/villas.csv                 # load it into MONGO_URI
```

Environment variables go in `.env` (root) and `frontend/.env`. **Both are git-ignored and must never be committed.** Names only:
`PORT`, `MONGO_URI`, `GEMINI_API_KEY`, `CLIENT_URL`, `NODE_ENV`, `VITE_UNSPLASH_ACCESS_KEY`,
and optional `VILLA_WEB_SEARCH=false` (switches the web villa search off; it is on by default).
On Render these are set in the dashboard (`sync: false` in `render.yaml`).

## Rules

1. **Never commit secrets.** Do not commit `.env` files or `.claude/settings.local.json`.
2. **Never push straight to `main`.** `main` is the live version and Render is likely deploying from it (check the auto-deploy setting in the Render dashboard). Work on a branch and merge once it has been run in a browser.
3. **Keep the vibe lists in sync.** The mood and preference lists exist twice: `VIBE` in `src/constants/app.constants.js` (the server rejects anything not in it) and `frontend/src/constants/vibes.js`. Change both together.
4. **Keep the Gemini models pinned.** Do not switch to `-latest` aliases. Keep the timeout and fallback model behaviour.
5. **Room code is shown only at room creation.** It is not shown on the Trip Room page. Friends join through the invite link.
6. **Check with real exit codes.** Run lint and build separately. Piping them through `tail` hides failures.
7. **Never present unverified stays as real.** Every option carries `stayStatus` (`verified`, `unverified`, `sample`, `web`, `ai_known`, `ai`) and the UI shows a label for it. Sample villas are test data and must never be marked verified.
8. **Do not load sample villas into the live database.** `.env` points at the cloud MongoDB (Atlas). Test against a local `mongod` instead.
9. **Villa tags are a fixed list** (`VILLA.TAGS`). The CSV import rejects unknown tags. Add a tag in the constants first.
10. **Do not keep the project in an iCloud-synced folder** (`~/Desktop`, `~/Documents`). macOS evicts files to iCloud and tools then time out reading `node_modules`. The working copy lives at `~/Developer/tripNvibe`.

## Vibe model

One **primary mood** (required): Couple Getaway, Friends & Celebration, Nature Escape, Adventure & Camping.
Up to **3 secondary preferences** (optional): Luxury Stay, Games & Activities, Party-Friendly, Nature & Scenic Views, Near the Beach, Private Pool.
In the code the primary mood is still called `vibeType`; extras are `secondaryPreferences`. The AI prompt treats the primary mood as the main intent and the extras as nice-to-haves.

## How a trip is planned

`POST /vibe/generate` -> `planTrip()` in `src/services/tripPlanner.service.js`:

1. **Requirements** (`requirements.service.js`): a fixed table turns mood and extras into rules. Private Pool, Party-Friendly and Near the Beach are firm must-haves; Luxury Stay, Games & Activities and Nature & Scenic Views only affect ranking. The stay may use 60% of the per-person budget.
2. **Find villas**, trying sources in order and stopping at the first that returns any:
   1. **Catalog** (`villaCatalog.service.js`): the client's villa database in MongoDB.
   2. **Web search** (`webVillaSource.service.js`): Gemini with Google Search grounding. On by default (`VILLA_WEB_SEARCH=false` turns it off). Needs a Gemini plan that includes search; on a quota or permission error (429/403) it pauses itself for 30 minutes so users do not wait on a call known to fail. Its timeout is 25 s.
   3. **Gemini's own knowledge** (`aiKnowledgeVillaSource.service.js`): Gemini suggests villas it knows, with a price target from the budget. Used whenever web search is off, paused, failing or empty.
   A source that errors is skipped, never fatal.
3. **No source has any villa** -> last resort: the AI plans everything, options labelled `ai` ("may not exist").
4. **Filter** (`villaFilter.js`): drop villas that fail group size, budget or a must-have. If none pass, return `noMatch` with the blocking rule and alternatives; the app shows a "No perfect match yet" screen. This applies to every source, so the app never swaps in invented stays to fill a gap.
5. **Rank** (`villaRanker.js`): mood 30, extras 25, price 20, rating 15, past group choices 10. Reasons are built from the villa's data, not by the AI.
6. **AI itineraries** around the top 4 villas. The AI must copy each villa's id; options naming an unknown villa are dropped, and the real villa name and a minimum cost are enforced.
7. **Feedback**: when a room finalizes, the winning villa gets `stats.chosen + 1`, the others `stats.rejected + 1` (counted once per room).

**Villa data is the client's responsibility.** Load it with the CSV import (columns are documented in `scripts/importVillas.js`) or replace `villaCatalog.service.js` with a partner API (for example Expedia Rapid or Rentals United). Nothing else needs to change.

**Current state of the web search (2026-12-14):** the project's Gemini key returns a quota error (429) for search grounding while plain calls work, so in practice results come from Gemini's own knowledge until the plan is upgraded. No code change is needed after the upgrade: the next request after the 30-minute pause tries web search again. The web-search path is covered by unit tests but has not run live. Live checks on 2026-12-14: web search failed with 429 and paused itself as designed; the Gemini-knowledge step returned 6 Goa villas when called directly; a full request through the knowledge path could not be completed because Gemini was overloaded (503) and then out of daily free quota (429). Re-run it when quota resets.

Client-facing explanation of how results appear: [docs/CLIENT_UPDATE.md](docs/CLIENT_UPDATE.md).

## Branches

| Branch | Purpose | State |
|---|---|---|
| `main` | Live version | Does not yet include the multi-vibe or room-code changes |
| `feature/multi-vibe-room-code` | Roadmap items 1 and 2, plus the villa matching flow (requirements, villa sources catalog -> web search -> Gemini knowledge, filters, no-match, ranking with reasons, feedback, CSV import, stay labels) | Pushed. Unit tests, lint and build pass; API tested end to end against a local MongoDB with sample villas and live Gemini. **Not yet clicked through in a browser.** Not merged |

Keep this table up to date when branches are created or merged.

## Roadmap status

| Item | Status |
|---|---|
| 1. Multi vibe selection | Done on the feature branch (UI, validation, AI prompt, saved with the room) |
| 2. Room code only at creation | Done on the feature branch |
| 3. Photos and videos of each option | Not started. The client document gives no detail: need to know which media and where from |
| 4. Redesign the dashboard | Not started. Need to know which screen testers found confusing |
| Flowchart: requirements, hard filters, "no eligible villas" path, scoring and ranking, reasons, choice/rejection feedback | Built on the feature branch. Works with any villa data loaded |
| Flowchart: verified villa database | **Waiting on the client.** Only 8 sample villas exist. Until real data is loaded, villas come from web search (once the Gemini plan allows it) or Gemini's own knowledge, labelled "verify before booking" |
| Web search for villas | Built and on by default, but the current Gemini plan refuses search grounding (429). **Client to upgrade the Gemini plan** |
| Flowchart: save and compare | Not built (rooms and voting exist) |
| Photos per villa | The villa record has a `photos` field and the cards use it; until the client supplies photos, cards show area scenery from Unsplash |
