import Button from '../common/Button'

// Shown when villas exist for the destination but none meets the firm
// requirements. Explains the blocker and what would work instead.
export default function NoMatchState({ noMatch, onAdjust }) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-teal-100 text-3xl">🏝️</div>
      <h2 className="font-display text-xl font-semibold text-navy-900">No perfect match yet</h2>
      <p className="mt-2 font-body text-navy-500">{noMatch.message}</p>

      {noMatch.suggestions?.length > 0 && (
        <ul className="mt-6 w-full space-y-2 text-left">
          {noMatch.suggestions.map((suggestion) => (
            <li key={suggestion} className="rounded-2xl bg-white px-4 py-3 font-body text-sm text-navy-700 shadow-soft">
              {suggestion}
            </li>
          ))}
        </ul>
      )}

      <Button variant="primary" className="mt-8" onClick={onAdjust}>
        Adjust my trip
      </Button>
    </div>
  )
}
