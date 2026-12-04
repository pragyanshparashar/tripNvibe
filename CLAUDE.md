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

There are no automated tests yet (`npm test` is a placeholder). Verify with lint, build and a manual run.

## Layout

```
src/                     backend (CommonJS)
  controllers/ routes/ services/ models/ middlewares/ config/ utils/
  prompts/itinerary.prompts.js        master AI prompt
  services/ai/                         prompt builder, Gemini call, parser, budget validator
  constants/app.constants.js           ROOM_STATUS, GEMINI settings, VIBE lists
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
```

Environment variables go in `.env` (root) and `frontend/.env`. **Both are git-ignored and must never be committed.** Names only:
`PORT`, `MONGO_URI`, `GEMINI_API_KEY`, `CLIENT_URL`, `NODE_ENV`, `VITE_UNSPLASH_ACCESS_KEY`.
On Render these are set in the dashboard (`sync: false` in `render.yaml`).

## Rules

1. **Never commit secrets.** Do not commit `.env` files or `.claude/settings.local.json`.
2. **Never push straight to `main`.** `main` is the live version and Render is likely deploying from it (check the auto-deploy setting in the Render dashboard). Work on a branch and merge once it has been run in a browser.
3. **Keep the vibe lists in sync.** The mood and preference lists exist twice: `VIBE` in `src/constants/app.constants.js` (the server rejects anything not in it) and `frontend/src/constants/vibes.js`. Change both together.
4. **Keep the Gemini models pinned.** Do not switch to `-latest` aliases. Keep the timeout and fallback model behaviour.
5. **Room code is shown only at room creation.** It is not shown on the Trip Room page. Friends join through the invite link.
6. **Check with real exit codes.** Run lint and build separately. Piping them through `tail` hides failures.
7. **Do not keep the project in an iCloud-synced folder** (`~/Desktop`, `~/Documents`). macOS evicts files to iCloud and tools then time out reading `node_modules`. The working copy lives at `~/Developer/tripNvibe`.

## Vibe model

One **primary mood** (required): Couple Getaway, Friends & Celebration, Nature Escape, Adventure & Camping.
Up to **3 secondary preferences** (optional): Luxury Stay, Games & Activities, Party-Friendly, Nature & Scenic Views, Near the Beach, Private Pool.
In the code the primary mood is still called `vibeType`; extras are `secondaryPreferences`. The AI prompt treats the primary mood as the main intent and the extras as nice-to-haves.

## Branches

| Branch | Purpose | State |
|---|---|---|
| `main` | Live version | Does not yet include the multi-vibe or room-code changes |
| `feature/multi-vibe-room-code` | Roadmap items 1 and 2 (primary mood + up to 3 extras, room code only at creation) | Pushed. Lint and build pass, backend validation tested. **Not yet clicked through in a browser.** Not merged |

Keep this table up to date when branches are created or merged.

## Roadmap status

| Item | Status |
|---|---|
| 1. Multi vibe selection | Done on the feature branch (UI, validation, AI prompt, saved with the room) |
| 2. Room code only at creation | Done on the feature branch |
| 3. Photos and videos of each option | Not started. The client document gives no detail: need to know which media and where from |
| 4. Redesign the dashboard | Not started. Need to know which screen testers found confusing |
| Flowchart: verified villa database, hard filters, scoring and ranking, "no eligible villas" path, choice/rejection feedback loop | Not started. Large separate project: the app currently has no villa data and asks the AI to invent options |

Idea that needs no villa database: have the AI explain why each option fits the chosen mood and extras.
