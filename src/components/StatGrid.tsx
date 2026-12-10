import { formatInt, formatMass, formatRating, formatVolume } from '../domain/format'
import type { BrewStats } from '../domain/types'

interface StatCardProps {
  value: string
  label: string
  sub?: string
}

function StatCard({ value, label, sub }: StatCardProps) {
  return (
    <div className="card">
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
  )
}

interface StatGridProps {
  stats: BrewStats
}

export function StatGrid({ stats }: StatGridProps) {
  return (
    <section className="stat-grid">
      <StatCard value={formatInt(stats.totalBrews)} label="cups of coffee" />
      <StatCard value={formatMass(stats.totalDoseGrams)} label="coffee used" />
      <StatCard value={formatInt(stats.distinctBeans)} label="distinct beans" />
      <StatCard value={formatInt(stats.distinctMethods)} label="brew methods" />
      {stats.averageRating !== null && (
        <StatCard value={formatRating(stats.averageRating)} label="avg rating" sub="out of 10" />
      )}
      {stats.totalBeverageMl > 0 && (
        <StatCard value={formatVolume(stats.totalBeverageMl)} label="liquid logged" />
      )}
    </section>
  )
}
