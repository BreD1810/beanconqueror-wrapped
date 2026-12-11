// A single value/label card, shared by the stats grid and story slides.

interface StatCardProps {
  value: string
  label: string
  sub?: string
  /** Optional class for the sub-line, used by delta badges. */
  subClassName?: string
}

export function StatCard({ value, label, sub, subClassName }: StatCardProps) {
  return (
    <div className="card">
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
      {sub && <div className={subClassName ? `card-sub ${subClassName}` : 'card-sub'}>{sub}</div>}
    </div>
  )
}
