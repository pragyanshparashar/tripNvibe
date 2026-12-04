const getItineraryPrompt = require("../../prompts/itinerary.prompts");

function buildPrompt(tripDetails) {
  const masterPrompt = getItineraryPrompt();
  const secondaryPreferences = tripDetails.secondaryPreferences || [];

  const userTripDetails = `
Destination: ${tripDetails.destination}

Trip Dates:
Start Date: ${tripDetails.tripDates.startDate}
End Date: ${tripDetails.tripDates.endDate}

Budget: ₹${tripDetails.budget}

Group Size: ${tripDetails.groupSize}

Primary Mood: ${tripDetails.vibeType}

Secondary Preferences: ${secondaryPreferences.length ? secondaryPreferences.join(", ") : "None"}
`;

  const finalPrompt = `
${masterPrompt}

User Trip Details:

${userTripDetails}
`;

  return finalPrompt;
}

module.exports = buildPrompt;