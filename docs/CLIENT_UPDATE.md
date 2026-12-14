# TripnVibe: update on the improvement roadmap

This note covers what has changed since the Level 1 feedback, how trip results now appear, and what we need from you to make the results fully accurate.

## What is done

**1. Multi vibe selection.** Users now pick one main mood (Couple Getaway, Friends & Celebration, Nature Escape, Adventure & Camping) and then up to 3 extras (Luxury Stay, Games & Activities, Party-Friendly, Nature & Scenic Views, Near the Beach, Private Pool), as in your flowchart.

**2. Room code.** The code is shown only when the room is created. Friends join with the invite link.

**The villa matching flow from your flowchart:**
- The app turns the mood and extras into requirements. Private Pool, Party-Friendly and Near the Beach are treated as must-haves. The other extras make a villa rank higher.
- It finds villas and keeps only those that fit the group size, the budget and the must-haves.
- If none fit, the user sees why, with a concrete alternative. For example: "2 villas match if you drop the private pool" or "with a budget of about ₹15,000 per person".
- It ranks the villas that fit and shows **why each one fits**, built from the villa's own details.
- It builds a full itinerary around each of the top villas.
- When a group picks its final trip, the app records which villa won and which lost, so villas that groups prefer rank higher over time.

## How results appear today

The app looks for villas in this order and uses the first source that has any:

| Order | Where the villas come from | Label on each result | How far to trust it |
|---|---|---|---|
| 1 | **Your villa database** | ✓ Verified villa | Real, checked by your team |
| 2 | **Web search:** our AI searches the internet for villas | Found on the web: verify before booking | Real listings, but details and prices can change |
| 3 | **AI knowledge:** used when web search isn't available | Suggested by AI: verify before booking | Villas the AI knows of. Usually real, but they can be outdated or not bookable |
| 4 | **Last resort:** none of the above found any villa | AI-suggested stay: may not exist | The AI names the stay inside the plan. Least reliable |

A short note above the results also tells users where that set of villas came from.

**Right now results come from option 3, AI knowledge.** You don't have a villa database yet, and web search (option 2) isn't included in the current AI plan. Our AI provider (Google Gemini) turns down the search requests on the current plan. Once the plan is upgraded, the app switches to web search automatically. No code change is needed.

## What we need from you

1. **A villa database: the most important step for accurate, bookable results.** Either:
   - a spreadsheet of your villas (name, area, price per night, number of guests, amenities, photos, website), which we load with one command and can update at any time, or
   - access to a villa partner API (for example Expedia Rapid or Rentals United, which need a business application).

   As soon as villas exist for a destination, the app uses them first, and they show as "Verified".
2. **Upgrade the Gemini plan to one that includes Google Search.** This switches on web search (option 2) until your villa database covers every destination. Please check Google's current pricing for search.
3. **Answers on the two remaining items:**
   - **Photos and videos of each option:** which do you want (photos only, or video too), and where should they come from? Real villa photos would come with your villa data.
   - **Dashboard redesign:** which screen did testers find confusing?

## Not yet started
- Saving and comparing villas side by side. Rooms and group voting already exist.
- Photos and videos per option, and the dashboard redesign, which need your answers above.
