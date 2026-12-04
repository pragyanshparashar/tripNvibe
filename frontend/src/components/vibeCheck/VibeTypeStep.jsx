import { PRIMARY_MOODS } from '../../constants/vibes'

export default function VibeTypeStep({ value, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Primary mood">
      {PRIMARY_MOODS.map((mood) => {
        const isSelected = value === mood.value
        return (
          <button
            key={mood.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(mood.value)}
            className={`flex flex-col items-center gap-2 rounded-2xl border-2 px-4 py-5 transition-all ${
              isSelected
                ? 'border-teal-500 bg-teal-50 shadow-soft'
                : 'border-navy-900/10 bg-white hover:border-teal-300'
            }`}
          >
            <span className="text-3xl">{mood.emoji}</span>
            <span className="font-body text-sm font-semibold text-navy-800">{mood.value}</span>
          </button>
        )
      })}
    </div>
  )
}
