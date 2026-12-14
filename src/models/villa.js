const mongoose = require("mongoose");
const { VILLA } = require("../constants/app.constants");

// One bookable villa. `verified` means a person on our side or the client's
// confirmed it exists; `source` records where the record came from so the UI
// never presents sample or web data as verified.
const villaSchema = new mongoose.Schema({
  externalId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  destination: { type: String, required: true, index: true },
  area: { type: String, default: "" },
  description: { type: String, default: "" },
  pricePerNight: { type: Number, required: true, min: 1 },
  maxGuests: { type: Number, required: true, min: 1 },
  bedrooms: { type: Number, default: 1 },
  rating: { type: Number, min: 0, max: 5, default: null },
  tags: { type: [String], enum: VILLA.TAGS, default: [] },
  photos: { type: [String], default: [] },
  sourceUrl: { type: String, default: "" },
  source: { type: String, enum: ["catalog", "sample", "web", "ai_known"], default: "catalog" },
  verified: { type: Boolean, default: false },
  // Feedback counters that feed the ranking.
  stats: {
    chosen: { type: Number, default: 0 },
    rejected: { type: Number, default: 0 }
  }
}, { timestamps: true });

module.exports = mongoose.models.Villa || mongoose.model("Villa", villaSchema);
