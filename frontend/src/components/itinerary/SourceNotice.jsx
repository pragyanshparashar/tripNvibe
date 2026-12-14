// One line above the results saying where the stays came from, so users know
// how much to trust them before they open any option.
const NOTICES = {
  web: 'These villas were found by searching the web. Details and prices can change, so check each listing before booking.',
  ai_known:
    "These villas were suggested by our AI from what it knows. They are not verified and may be outdated, so check each one before booking.",
  ai: "We don't have villa data for this destination yet, so our AI suggested the stays. They may not exist: check before booking.",
  sample: 'These results use sample villas for testing. They are not real properties.',
}

export default function SourceNotice({ itineraries }) {
  const status = itineraries?.[0]?.stayStatus
  const text = NOTICES[status]
  if (!text) return null

  return (
    <p className="mx-auto mt-4 max-w-2xl rounded-2xl bg-amber-50 px-4 py-3 font-body text-sm text-amber-800">
      {text}
    </p>
  )
}
