// Year-over-year panel: value cards with delta badges, method changes, and
// a sparkline that keeps the full timeline in context.

import type { YearComparison } from '../domain/compare'
import { formatInt, formatMass, formatRating } from '../domain/format'
import { DeltaBadge } from './DeltaBadge'
import { Sparkline } from './Sparkline'
import { StatCard } from './StatCard'

interface ComparisonPanelProps {
  comparison: YearComparison
}

export function ComparisonPanel({ comparison }: ComparisonPanelProps) {
  if (!comparison.hasData) return null

  const caption = `vs ${comparison.previousYear}`

  return (
    <section className="panel">
      <h2>Year over year</h2>
      <p className="panel-note">Compared with {comparison.previousYear}</p>

      <div className="stat-grid">
        <StatCard
          value={formatInt(comparison.brews.value)}
          label="brews"
          sub={
            <DeltaBadge
              change={comparison.brews.change}
              relative={comparison.brews.relative}
              caption={caption}
            />
          }
        />
        <StatCard
          value={formatMass(comparison.doseGrams.value)}
          label="coffee used"
          sub={
            <DeltaBadge
              change={comparison.doseGrams.change}
              relative={comparison.doseGrams.relative}
              caption={caption}
            />
          }
        />
        <StatCard
          value={formatInt(comparison.distinctBeans.value)}
          label="distinct beans"
          sub={
            <DeltaBadge
              change={comparison.distinctBeans.change}
              relative={comparison.distinctBeans.relative}
              caption={caption}
            />
          }
        />
        <StatCard
          value={formatInt(comparison.distinctMethods.value)}
          label="brew methods"
          sub={
            <DeltaBadge
              change={comparison.distinctMethods.change}
              relative={comparison.distinctMethods.relative}
              caption={caption}
            />
          }
        />
        {comparison.averageRating.value !== null && (
          <StatCard
            value={formatRating(comparison.averageRating.value)}
            label="avg rating"
            sub={
              comparison.averageRating.change === null ? (
                undefined
              ) : (
                <DeltaBadge
                  change={comparison.averageRating.change}
                  relative={null}
                  mode="points"
                  caption={caption}
                />
              )
            }
          />
        )}
      </div>

      {comparison.newMethods.length > 0 && (
        <p className="panel-note">
          <strong>New methods:</strong> {comparison.newMethods.join(', ')}
        </p>
      )}
      {comparison.droppedMethods.length > 0 && (
        <p className="panel-note">
          <strong>Dropped methods:</strong> {comparison.droppedMethods.join(', ')}
        </p>
      )}

      <h3>Brews per year</h3>
      <Sparkline data={comparison.brewsByYear} selectedYear={comparison.previousYear + 1} />
    </section>
  )
}
