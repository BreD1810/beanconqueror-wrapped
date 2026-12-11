// Model for the share card. Kept free of DOM and canvas so the layout can be
// unit-tested and only `src/lib/renderCard.ts` needs a browser.

import { formatInt, formatMass, formatRating } from './format'
import { personaFor } from './persona'
import type { BeanLifecycle } from './lifecycle'
import type { Period } from './period'
import type { StreakStats } from './streaks'
import type { BrewStats } from './types'

export interface ShareCardModel {
  title: string
  periodLabel: string
  persona: string
  headline: { value: string; label: string }[]
  topBean: string | null
  topMethod: string | null
  footer: string
}

export function buildShareCard(
  stats: BrewStats,
  streaks: StreakStats,
  lifecycle: BeanLifecycle,
  period: Period,
): ShareCardModel {
  // A fixed headline set keeps the 1080x1350 layout balanced. The rating is
  // the only optional entry: null means "not recorded", never zero.
  const headline = [
    { value: formatInt(stats.totalBrews), label: 'brews' },
    { value: formatMass(stats.totalDoseGrams), label: 'coffee used' },
    {
      value: `${formatInt(streaks.longestStreak)} ${streaks.longestStreak === 1 ? 'day' : 'days'}`,
      label: 'longest streak',
    },
  ]

  if (stats.averageRating !== null) {
    headline.push({ value: formatRating(stats.averageRating), label: 'avg rating' })
  }

  return {
    title: 'Your Coffee Wrapped',
    periodLabel: period.label,
    persona: personaFor(stats, streaks, lifecycle),
    headline,
    topBean: stats.topBeans[0]?.name ?? null,
    topMethod: stats.topMethods[0]?.name ?? null,
    footer: 'Made with coffee-wrapped',
  }
}
