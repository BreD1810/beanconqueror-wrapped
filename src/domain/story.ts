// Slide manifest for story mode. Selection is pure and unit-tested; the UI
// only switches on `kind`, so no React or markup belongs here.

import { buildShareCard } from './shareCard'
import type { ShareCardModel } from './shareCard'
import type { YearComparison } from './compare'
import type { BeanLifecycle } from './lifecycle'
import type { Period } from './period'
import type { StreakStats } from './streaks'
import type { BrewStats } from './types'

export type StorySlide =
  | { kind: 'intro'; periodLabel: string; totalBrews: number }
  | { kind: 'totals'; stats: BrewStats }
  | { kind: 'streak'; streaks: StreakStats; period: Period }
  | { kind: 'rhythm'; stats: BrewStats }
  | { kind: 'favourites'; stats: BrewStats }
  | { kind: 'methods'; stats: BrewStats }
  | { kind: 'beans'; lifecycle: BeanLifecycle }
  | { kind: 'compare'; comparison: YearComparison }
  | { kind: 'card'; model: ShareCardModel }
  | { kind: 'outro'; totalBrews: number }

/** A period with no brews has no story; `WrappedPage` reads `[]` as "skip". */
export function buildStory(
  stats: BrewStats,
  streaks: StreakStats,
  lifecycle: BeanLifecycle,
  comparison: YearComparison | null,
  period: Period,
): StorySlide[] {
  if (stats.totalBrews === 0) return []

  const slides: StorySlide[] = [
    { kind: 'intro', periodLabel: period.label, totalBrews: stats.totalBrews },
    { kind: 'totals', stats },
  ]

  if (streaks.longestStreak >= 2) {
    slides.push({ kind: 'streak', streaks, period })
  }

  if (stats.totalBrews > 1) {
    slides.push({ kind: 'rhythm', stats })
  }

  if (stats.topBeans.length > 0 || stats.topRoasters.length > 0) {
    slides.push({ kind: 'favourites', stats })
  }

  if (stats.topMethods.length > 0) {
    slides.push({ kind: 'methods', stats })
  }

  const hasLifecycle =
    lifecycle.newBeans > 0 ||
    lifecycle.retiredBeans > 0 ||
    lifecycle.averageActiveDays !== null ||
    lifecycle.freshnessDays !== null ||
    lifecycle.cost !== null

  if (hasLifecycle) {
    slides.push({ kind: 'beans', lifecycle })
  }

  if (comparison?.hasData) {
    slides.push({ kind: 'compare', comparison })
  }

  slides.push({ kind: 'card', model: buildShareCard(stats, streaks, lifecycle, period) })
  slides.push({ kind: 'outro', totalBrews: stats.totalBrews })

  return slides
}
