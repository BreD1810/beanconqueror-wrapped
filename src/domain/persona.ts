// Deterministic persona label for the share card and story outro.
//
// Rules are evaluated in the fixed order below, so the same stats always
// produce the same persona. New rules belong at the end of the order to keep
// existing results stable.

import type { BeanLifecycle } from './lifecycle'
import type { StreakStats } from './streaks'
import type { BrewStats } from './types'

/** Share of days in the period that must have a brew. */
const RITUAL_CONSISTENCY = 0.5
/** A streak this long marks a ritual even on a sparse period. */
const RITUAL_STREAK_DAYS = 14
const EXPLORER_BEANS = 10
const EXPLORER_ROASTERS = 5
const TINKERER_METHODS = 4
/** Days between a bean's first and last brew for it to feel like a staple. */
const LOYAL_ACTIVE_DAYS = 30

export function personaFor(
  stats: BrewStats,
  streaks: StreakStats,
  lifecycle: BeanLifecycle,
): string {
  // 1. Nothing logged yet: the only honest label.
  if (stats.totalBrews === 0) return 'The Daydreamer'

  // 2. A brew on most days, or one very long run, is a ritual.
  if (streaks.consistency >= RITUAL_CONSISTENCY || streaks.longestStreak >= RITUAL_STREAK_DAYS) {
    return 'The Ritualist'
  }

  // 3. Lots of different beans or roasters means exploration.
  if (stats.distinctBeans >= EXPLORER_BEANS || stats.distinctRoasters >= EXPLORER_ROASTERS) {
    return 'The Explorer'
  }

  // 4. Many methods means experimentation with the brew itself.
  if (stats.distinctMethods >= TINKERER_METHODS) return 'The Tinkerer'

  // 5. A bean brewed over a long stretch reads as loyalty.
  if (lifecycle.longestLovedBean && lifecycle.longestLovedBean.activeDays >= LOYAL_ACTIVE_DAYS) {
    return 'The Loyalist'
  }

  // 6. One method and a couple of beans is a deliberate, narrow setup.
  if (stats.distinctBeans <= 2 && stats.distinctMethods <= 1) return 'The Minimalist'

  // 7. Explicit fallback for every remaining brewery.
  return 'The Coffee Lover'
}
