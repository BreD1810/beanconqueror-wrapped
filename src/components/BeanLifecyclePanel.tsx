// Bean lifecycle panel. Every section is gated on recorded data, and cost
// always states how many brews it covers so partial coverage is not misread.

import { formatCost, formatDays, formatInt } from '../domain/format'
import type { BeanLifecycle } from '../domain/lifecycle'
import { StatCard } from './StatCard'

interface BeanLifecyclePanelProps {
  lifecycle: BeanLifecycle
  /** All brews in the period, for the "N of M" cost coverage note. */
  totalBrews: number
}

export function BeanLifecyclePanel({ lifecycle, totalBrews }: BeanLifecyclePanelProps) {
  const hasData =
    lifecycle.newBeans > 0 ||
    lifecycle.retiredBeans > 0 ||
    lifecycle.oneAndDone > 0 ||
    lifecycle.unopenedBeans > 0 ||
    lifecycle.averageActiveDays !== null ||
    lifecycle.freshnessDays !== null ||
    lifecycle.cost !== null

  if (!hasData) return null

  return (
    <section className="panel">
      <h2>Bean lifecycle</h2>
      <div className="stat-grid">
        {lifecycle.newBeans > 0 && (
          <StatCard value={formatInt(lifecycle.newBeans)} label="new beans" />
        )}
        {lifecycle.retiredBeans > 0 && (
          <StatCard value={formatInt(lifecycle.retiredBeans)} label="retired bags" />
        )}
        {lifecycle.oneAndDone > 0 && (
          <StatCard value={formatInt(lifecycle.oneAndDone)} label="one-and-done" />
        )}
        {lifecycle.unopenedBeans > 0 && (
          <StatCard value={formatInt(lifecycle.unopenedBeans)} label="unopened" />
        )}
        {lifecycle.averageActiveDays !== null && (
          <StatCard
            value={formatDays(Math.round(lifecycle.averageActiveDays))}
            label="average bag life"
          />
        )}
        {lifecycle.freshnessDays !== null && (
          <StatCard
            value={formatDays(Math.round(lifecycle.freshnessDays))}
            label="median freshness"
            sub="roast to brew"
          />
        )}
        {lifecycle.cost !== null && (
          <StatCard value={formatCost(lifecycle.cost.total)} label="logged cost" />
        )}
        {lifecycle.cost !== null && lifecycle.cost.perCup !== null && (
          <StatCard value={formatCost(lifecycle.cost.perCup)} label="per cup" />
        )}
      </div>
      {lifecycle.cost !== null && (
        <p className="panel-note panel-note-top">
          Cost based on {formatInt(lifecycle.cost.brewsCovered)} of {formatInt(totalBrews)} brews.
        </p>
      )}
    </section>
  )
}
