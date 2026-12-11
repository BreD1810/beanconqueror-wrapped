import { formatInt, formatMass, formatRating, formatVolume } from '../domain/format'
import type { Delta, YearComparison } from '../domain/compare'
import type { BrewStats } from '../domain/types'
import { DeltaBadge } from './DeltaBadge'
import { StatCard } from './StatCard'

interface StatGridProps {
  stats: BrewStats
  /** Badges appear only when the previous year has brews to compare. */
  comparison?: YearComparison | null
}

export function StatGrid({ stats, comparison }: StatGridProps) {
  const previous = comparison?.hasData ? comparison : null

  const deltaSub = (delta: Delta | undefined) => {
    if (!previous || !delta) return undefined
    return (
      <DeltaBadge
        change={delta.change}
        relative={delta.relative}
        caption={`vs ${previous.previousYear}`}
      />
    )
  }

  const ratingSub =
    previous && previous.averageRating.change !== null ? (
      <DeltaBadge
        change={previous.averageRating.change}
        relative={null}
        mode="points"
        caption={`vs ${previous.previousYear}`}
      />
    ) : undefined

  return (
    <section className="stat-grid">
      <StatCard
        value={formatInt(stats.totalBrews)}
        label="cups of coffee"
        sub={deltaSub(previous?.brews)}
      />
      <StatCard
        value={formatMass(stats.totalDoseGrams)}
        label="coffee used"
        sub={deltaSub(previous?.doseGrams)}
      />
      <StatCard
        value={formatInt(stats.distinctBeans)}
        label="distinct beans"
        sub={deltaSub(previous?.distinctBeans)}
      />
      <StatCard
        value={formatInt(stats.distinctMethods)}
        label="brew methods"
        sub={deltaSub(previous?.distinctMethods)}
      />
      {stats.averageRating !== null && (
        <StatCard
          value={formatRating(stats.averageRating)}
          label="avg rating"
          sub={ratingSub ?? 'out of 10'}
        />
      )}
      {stats.totalBeverageMl > 0 && (
        <StatCard
          value={formatVolume(stats.totalBeverageMl)}
          label="liquid logged"
          sub={deltaSub(previous?.beverageMl)}
        />
      )}
    </section>
  )
}
