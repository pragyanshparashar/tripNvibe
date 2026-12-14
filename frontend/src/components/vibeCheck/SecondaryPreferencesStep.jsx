import { SECONDARY_PREFERENCES, MAX_SECONDARY_PREFERENCES } from '../../constants/vibes'

export default function SecondaryPreferencesStep({ value, onChange }) {
  const selected = Array.isArray(value) ? value : []
  const isFull = selected.length >= MAX_SECONDARY_PREFERENCES

  function toggle(pref) {
    if (selected.includes(pref)) {
      onChange(selected.filter((item) => item !== pref))
    } else if (!isFull) {
      onChange([...selected, pref])
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SECONDARY_PREFERENCES.map((pref) => {
          const isSelected = selected.includes(pref.value)
          const isDisabled = !isSelected && isFull
          return (
            <button
              key={pref.value}
              type="button"
              aria-pressed={isSelected}
              disabled={isDisabled}
              onClick={() => toggle(pref.value)}
              className={`flex flex-col items-center gap-2 rounded-2xl border-2 px-4 py-5 transition-all ${
                isSelected
                  ? 'border-teal-500 bg-teal-50 shadow-soft'
                  : 'border-navy-900/10 bg-white hover:border-teal-300'
              } disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-navy-900/10`}
            >
              <span className="text-3xl">{pref.emoji}</span>
              <span className="font-body text-sm font-semibold text-navy-800">{pref.value}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-4 font-body text-sm text-navy-400" aria-live="polite">
        {selected.length} of {MAX_SECONDARY_PREFERENCES} selected
      </p>
    </div>
  )
}
