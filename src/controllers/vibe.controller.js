const buildPrompt = require("../services/ai/promptBuilder.service");
const generateTripItinerary = require("../services/ai/gemini.service");
const parseItineraryResponse = require("../services/ai/itineraryParser.service");
const validateBudget = require("../services/ai/budgetValidator.service");

const {
  successResponse
} = require("../utils/responseHandler");
const { VIBE } = require("../constants/app.constants");

// Returns an error message, or null when the vibe input is valid.
function validateVibe(vibeType, secondaryPreferences) {
  if (!VIBE.PRIMARY_MOODS.includes(vibeType)) {
    return "Please choose one primary mood";
  }

  if (!Array.isArray(secondaryPreferences)) {
    return "Secondary preferences must be a list";
  }

  if (secondaryPreferences.length > VIBE.MAX_SECONDARY_PREFERENCES) {
    return `Choose up to ${VIBE.MAX_SECONDARY_PREFERENCES} secondary preferences`;
  }

  if (secondaryPreferences.some((pref) => !VIBE.SECONDARY_PREFERENCES.includes(pref))) {
    return "Unknown secondary preference";
  }

  return null;
}

async function generateTrip(req, res, next) {
  try {
    const {
      destination,
      tripDates,
      budget,
      groupSize,
      vibeType,
      secondaryPreferences = []
    } = req.body;

    if (
      !destination ||
      !tripDates ||
      !tripDates.startDate ||
      !tripDates.endDate ||
      !budget ||
      !groupSize ||
      !vibeType
    ) {
      return res.status(400).json({
        success: false,
        message: "All trip details are required"
      });
    }

    const vibeError = validateVibe(vibeType, secondaryPreferences);
    if (vibeError) {
      return res.status(400).json({
        success: false,
        message: vibeError
      });
    }

    const tripDetails = {
      destination,
      tripDates,
      budget,
      groupSize,
      vibeType,
      secondaryPreferences
    };

    // Step 1: Build Gemini prompt
    const prompt = buildPrompt(tripDetails);

    // Step 2: Send prompt to Gemini
    const aiResponse = await generateTripItinerary(prompt);

    // Step 3: Parse Gemini response
    const parsedResponse = parseItineraryResponse(aiResponse);

    // Step 4: Validate generated itineraries
    const validTripOptions = validateBudget(
      parsedResponse.tripOptions,
      budget
    );

    return successResponse(
      res,
      "Trip itinerary generated successfully",
      {
        tripOptions: validTripOptions
      }
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateTrip
};