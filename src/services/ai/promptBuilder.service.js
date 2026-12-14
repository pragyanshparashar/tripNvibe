const getItineraryPrompt = require("../../prompts/itinerary.prompts");

// matchedVillas: ranked entries from the villa ranker, or [] when there is no
// villa data for the destination (the AI then plans the stay on its own).
function buildPrompt(tripDetails, matchedVillas = [], requirements = null) {
  const villaMode = matchedVillas.length > 0;
  const masterPrompt = getItineraryPrompt({
    optionCount: villaMode ? matchedVillas.length : undefined,
    villaMode
  });
  const secondaryPreferences = tripDetails.secondaryPreferences || [];

  const userTripDetails = `
Destination: ${tripDetails.destination}

Trip Dates:
Start Date: ${tripDetails.tripDates.startDate}
End Date: ${tripDetails.tripDates.endDate}

Budget: ₹${tripDetails.budget} per person

Group Size: ${tripDetails.groupSize}

Primary Mood: ${tripDetails.vibeType}

Secondary Preferences: ${secondaryPreferences.length ? secondaryPreferences.join(", ") : "None"}
`;

  const stays = villaMode
    ? `
Matched Stays:
${matchedVillas.map(({ villa }) => `- id: ${villa.externalId}
  name: ${villa.name}
  area: ${villa.area || villa.destination}
  features: ${(villa.tags || []).join(", ") || "none listed"}
  stay cost per person: ₹${Math.round((villa.pricePerNight * requirements.nights) / requirements.groupSize)}`).join("\n")}
`
    : "";

  const finalPrompt = `
${masterPrompt}

User Trip Details:

${userTripDetails}
${stays}`;

  return finalPrompt;
}

module.exports = buildPrompt;