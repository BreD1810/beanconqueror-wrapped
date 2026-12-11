import { formatInt, formatMass, formatRating, formatVolume } from '../domain/format'
import type { BrewStats } from '../domain/types'
import { StatCard } from './StatCard'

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
