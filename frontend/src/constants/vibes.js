// Keep these values in sync with VIBE in src/constants/app.constants.js:
// the server rejects any value not in its lists.

export const PRIMARY_MOODS = [
  { value: 'Couple Getaway', emoji: '💑' },
  { value: 'Friends & Celebration', emoji: '🎉' },
  { value: 'Nature Escape', emoji: '🌿' },
  { value: 'Adventure & Camping', emoji: '🏕️' },
]

export const SECONDARY_PREFERENCES = [
  { value: 'Luxury Stay', emoji: '✨' },
  { value: 'Games & Activities', emoji: '🎳' },
  { value: 'Party-Friendly', emoji: '🪩' },
  { value: 'Nature & Scenic Views', emoji: '🏞️' },
  { value: 'Near the Beach', emoji: '🏖️' },
  { value: 'Private Pool', emoji: '🏊' },
]

export const MAX_SECONDARY_PREFERENCES = 3

export function isPrimaryMood(value) {
  return PRIMARY_MOODS.some((mood) => mood.value === value)
}
