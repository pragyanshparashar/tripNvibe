const { GEMINI } = require("../constants/app.constants");

// villaMode: true when the options must be built around the matched stays that
// the prompt builder lists. The AI then writes itineraries but never picks or
// invents the stay itself.
function getItineraryPrompt({ optionCount = GEMINI.TRIP_OPTION_COUNT, villaMode = false } = {}) {
  const villaRules = villaMode ? `
9. A list of "Matched Stays" is given below. Build each option around exactly ONE
   of those stays, using a different stay for each option.
10. Never invent, rename or add a stay. Copy the stay's name exactly into
   "hotelSuggestion" and its id exactly into "villaId".
11. Plan activities, restaurants and transport near the stay's area.
12. "estimatedCost" is the total per person: the stay cost per person given for
   that stay, plus your estimate for food, transport and activities.
` : `
9. Set "villaId" to "" (no matched stays are available).
`;

  return `
You are an expert travel planner.

Generate ${optionCount} different trip itinerary options based on the user's travel details.

Rules:

1. Stay within the user's budget.
2. Return ONLY valid JSON.
3. Do not add markdown.
4. Do not add explanations.
5. Do not wrap the response inside \`\`\`.
6. Every itinerary should include:
   - title
   - summary
   - estimatedCost
   - hotelSuggestion
   - transportation
   - restaurants
   - dayWisePlan
7. Each activity inside dayWisePlan must be an object with "time" (e.g. "9:00 AM"),
   "location" (a short place name), and "activity" (what happens there) — not a plain string.
8. The Primary Mood is the main intent: every option must clearly fit it.
   Secondary Preferences are nice-to-haves: work in as many as the budget allows,
   but never at the expense of the Primary Mood.
${villaRules}
Return JSON in this format:

{
  "tripOptions": [
    {
      "villaId": "",
      "title": "",
      "summary": "",
      "estimatedCost": 0,
      "hotelSuggestion": "",
      "transportation": "",
      "restaurants": [],
      "dayWisePlan": [
        {
          "day": 1,
          "activities": [
            {
              "time": "",
              "location": "",
              "activity": ""
            }
          ]
        }
      ]
    }
  ]
}
`;
}

module.exports = getItineraryPrompt;