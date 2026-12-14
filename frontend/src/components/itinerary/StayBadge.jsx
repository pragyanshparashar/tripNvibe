// Tells the user how far to trust the stay in an option. Never let sample,
// web or AI-named stays look the same as a verified villa.
const STATUS = {
  verified: { label: '✓ Verified villa', className: 'bg-teal-500 text-white' },
  unverified: { label: 'Villa, not yet verified', className: 'bg-amber-100 text-amber-800' },
  sample: { label: 'Sample data (test only)', className: 'bg-navy-100 text-navy-700' },
  web: { label: 'Found on the web: verify before booking', className: 'bg-amber-100 text-amber-800' },
  ai_known: { label: 'Suggested by AI: verify before booking', className: 'bg-amber-100 text-amber-800' },
  ai: { label: 'AI-suggested stay: may not exist', className: 'bg-amber-100 text-amber-800' },
}

export default function StayBadge({ status, className = '' }) {
  const config = STATUS[status] || STATUS.ai
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 font-body text-xs font-semibold ${config.className} ${className}`}
    >
      {config.label}
    </span>
  )
}
