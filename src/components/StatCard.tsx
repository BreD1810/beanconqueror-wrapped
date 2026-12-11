// A single value/label card, shared by the stats grid and story slides.

import type { ReactNode } from 'react'

interface StatCardProps {
  value: string
  label: string
  /** Secondary line, such as a date range or delta badge. */
  sub?: ReactNode
}

export function StatCard({ value, label, sub }: StatCardProps) {
  return (
    <div className="card">
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
  )
}
