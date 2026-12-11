// Streaks and consistency for the selected period. Returns null when no day
// was brewed so the stats page never shows an empty panel.

import { formatDays, formatInt } from '../domain/format'
import type { StreakStats } from '../domain/streaks'
import { StatCard } from './StatCard'

interface StreakPanelProps {
  streaks: StreakStats
}

const DAY_FORMAT = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

function dayLabel(date: Date | null): string | undefined {
  return date ? DAY_FORMAT.format(date) : undefined
}

function rangeLabel(start: Date | null, end: Date | null): string | undefined {
  if (!start || !end) return undefined
  if (start.getTime() === end.getTime()) return dayLabel(start)
  return `${DAY_FORMAT.format(start)} – ${DAY_FORMAT.format(end)}`
}

export function StreakPanel({ streaks }: StreakPanelProps) {
  if (streaks.brewedDays === 0) return null

  return (
    <section className="panel">
      <h2>Streaks &amp; consistency</h2>
      <div className="stat-grid">
        <StatCard
          value={formatDays(streaks.longestStreak)}
          label="longest streak"
          sub={rangeLabel(streaks.longestStreakStart, streaks.longestStreakEnd)}
        />
        <StatCard
          value={`${Math.round(streaks.consistency * 100)}%`}
          label="consistency"
          sub={`${formatInt(streaks.brewedDays)} of ${formatInt(streaks.daysInPeriod)} days`}
        />
        <StatCard
          value={formatDays(streaks.longestGap)}
          label="longest dry spell"
          sub={rangeLabel(streaks.longestGapStart, streaks.longestGapEnd)}
        />
        <StatCard
          value={`${formatInt(streaks.mostBrewsInADay)} ${streaks.mostBrewsInADay === 1 ? 'brew' : 'brews'}`}
          label="biggest day"
          sub={dayLabel(streaks.mostBrewsDate)}
        />
      </div>
    </section>
  )
}
