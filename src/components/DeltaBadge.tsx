// Signed comparison chip shown under a stat card. Keeps the arrow, tone, and
// rounding rules in one place so the stats page and story agree.

import { formatSignedPercent } from '../domain/format'

interface DeltaBadgeProps {
  /** Signed change from the previous period. */
  change: number
  /** change / previous; null when the previous value was zero. */
  relative: number | null
  /** Percent for counts, points for the 0-10 rating scale. */
  mode?: 'percent' | 'points'
  /** Accessible suffix, e.g. "vs 2024". */
  caption?: string
}

export function DeltaBadge({ change, relative, mode = 'percent', caption }: DeltaBadgeProps) {
  const tone = change > 0 ? 'delta-up' : change < 0 ? 'delta-down' : 'delta-same'
  const arrow = change > 0 ? '▲' : change < 0 ? '▼' : '•'

  let visible: string
  let spoken: string
  if (mode === 'points') {
    visible = `${arrow} ${Math.abs(change).toFixed(1)}`
    spoken = `${Math.abs(change).toFixed(1)} points`
  } else if (relative === null) {
    visible = change > 0 ? `${arrow} new` : `${arrow} 0%`
    spoken = change > 0 ? 'new' : 'no change'
  } else {
    // The arrow already carries the sign; `formatSignedPercent` owns rounding.
    visible = `${arrow} ${formatSignedPercent(relative).replace(/^[+-]/, '')}`
    spoken = `${Math.abs(Math.round(relative * 100))} percent`
  }

  const direction = change > 0 ? 'up' : change < 0 ? 'down' : null
  const label = spoken === 'new' || spoken === 'no change' || !direction
    ? spoken
    : `${direction} ${spoken}`
  const accessible = caption ? `${label} ${caption}` : label

  return (
    <span className={`delta-badge ${tone}`} title={caption} aria-label={accessible}>
      {visible}
    </span>
  )
}
