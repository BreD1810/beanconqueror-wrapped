import { describe, expect, it } from 'vitest'
import type { BeanLifecycle } from './lifecycle'
import type { Period } from './period'
import { buildShareCard } from './shareCard'
import type { StreakStats } from './streaks'
import type { BrewStats } from './types'

const YEAR: Period = {
  year: 2025,
  start: new Date(2025, 0, 1),
  end: new Date(2025, 11, 31, 23, 59, 59, 999),
  label: '2025',
}

const ALL_TIME: Period = {
  year: null,
  start: new Date(2024, 0, 1),
  end: new Date(2025, 11, 31, 23, 59, 59, 999),
  label: 'all time',
}

function stats(overrides: Partial<BrewStats> = {}): BrewStats {
  return {
    totalBrews: 120,
    totalDoseGrams: 2160,
    totalBeverageMl: 24000,
    averageRating: 7.5,
    distinctBeans: 4,
    distinctRoasters: 2,
    distinctMethods: 3,
    topBeans: [],
    topRoasters: [],
    topMethods: [],
    brewsByMonth: Array.from({ length: 12 }, () => 0),
    brewsByWeekday: Array.from({ length: 7 }, () => 0),
    brewsByHour: Array.from({ length: 24 }, () => 0),
    ...overrides,
  }
}

function streaks(overrides: Partial<StreakStats> = {}): StreakStats {
  return {
    brewedDays: 80,
    daysInPeriod: 365,
    consistency: 80 / 365,
    longestStreak: 7,
    longestStreakStart: new Date(2025, 0, 1),
    longestStreakEnd: new Date(2025, 0, 7),
    longestGap: 12,
    longestGapStart: new Date(2025, 3, 1),
    longestGapEnd: new Date(2025, 3, 12),
    mostBrewsInADay: 3,
    mostBrewsDate: new Date(2025, 5, 1),
    ...overrides,
  }
}

function lifecycle(overrides: Partial<BeanLifecycle> = {}): BeanLifecycle {
  return {
    newBeans: 2,
    retiredBeans: 1,
    oneAndDone: 1,
    unopenedBeans: 0,
    averageActiveDays: 20,
    longestLovedBean: null,
    freshnessDays: 10,
    cost: null,
    ...overrides,
  }
}

describe('buildShareCard', () => {
  it('sets the fixed headline set with formatted values', () => {
    const model = buildShareCard(
      stats({ totalBrews: 1234, totalDoseGrams: 1250, averageRating: 8.5 }),
      streaks({ longestStreak: 7 }),
      lifecycle(),
      YEAR,
    )

    expect(model.headline).toEqual([
      { value: '1,234', label: 'brews' },
      { value: '1.3 kg', label: 'coffee used' },
      { value: '7 days', label: 'longest streak' },
      { value: '8.5', label: 'avg rating' },
    ])
  })

  it('omits the rating headline when nothing was rated', () => {
    const model = buildShareCard(
      stats({ averageRating: null }),
      streaks(),
      lifecycle(),
      YEAR,
    )

    expect(model.headline.map((entry) => entry.label)).toEqual([
      'brews',
      'coffee used',
      'longest streak',
    ])
  })

  it('uses a singular day for a one-day streak', () => {
    const model = buildShareCard(stats(), streaks({ longestStreak: 1 }), lifecycle(), YEAR)

    expect(model.headline[2]).toEqual({ value: '1 day', label: 'longest streak' })
  })

  it('keeps missing favourites null instead of inventing a name', () => {
    const model = buildShareCard(stats(), streaks(), lifecycle(), YEAR)

    expect(model.topBean).toBeNull()
    expect(model.topMethod).toBeNull()
  })

  it('uses the first ranked bean and method', () => {
    const model = buildShareCard(
      stats({
        topBeans: [{ name: 'Ethiopia Yirgacheffe', brews: 9 }],
        topMethods: [{ name: 'V60', brews: 12 }],
      }),
      streaks(),
      lifecycle(),
      YEAR,
    )

    expect(model.topBean).toBe('Ethiopia Yirgacheffe')
    expect(model.topMethod).toBe('V60')
  })

  it('labels all-time and includes a persona', () => {
    const model = buildShareCard(stats(), streaks(), lifecycle(), ALL_TIME)

    expect(model.periodLabel).toBe('all time')
    expect(model.persona).not.toBe('')
    expect(model.title).not.toBe('')
    expect(model.footer).not.toBe('')
  })
})
