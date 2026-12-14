function validateBudget(tripOptions, userBudget) {
  if (!Array.isArray(tripOptions)) {
    throw new Error("Trip options must be an array");
  }

  if (!userBudget || userBudget <= 0) {
    throw new Error("Invalid user budget");
  }

  const validTripOptions = tripOptions.filter((trip) => {
    if (
      typeof trip.estimatedCost !== "number" ||
      trip.estimatedCost <= 0
    ) {
      return false;
    }

    return trip.estimatedCost <= userBudget;
  });

  if (validTripOptions.length === 0) {
    // A user-fixable problem, so say what to change instead of a generic 500.
    const error = new Error("No itinerary was generated within the selected budget");
    error.statusCode = 422;
    error.clientMessage =
      `We couldn't fit a trip within ₹${Number(userBudget).toLocaleString("en-IN")} per person. Try raising the budget or shortening the trip.`;
    throw error;
  }

  return validTripOptions;
}

module.exports = validateBudget;