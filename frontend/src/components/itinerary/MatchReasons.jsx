// "Why this fits": built on the server from the villa's real data.
export default function MatchReasons({ reasons, limit }) {
  if (!Array.isArray(reasons) || reasons.length === 0) return null
  const shown = limit ? reasons.slice(0, limit) : reasons

  return (
    <ul className="space-y-1">
      {shown.map((reason) => (
        <li key={reason} className="flex gap-2 font-body text-sm text-navy-600">
          <span className="text-teal-500" aria-hidden="true">✓</span>
          <span>{reason}</span>
        </li>
      ))}
    </ul>
  )
}
