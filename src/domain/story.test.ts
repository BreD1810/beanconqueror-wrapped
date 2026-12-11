import { describe, expect, it } from 'vitest'
import type { YearComparison } from './compare'
import type { BeanLifecycle } from './lifecycle'
import type { Period } from './period'
import type { StreakStats } from './streaks'
import { buildStory } from './story'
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
    totalBrews: 10,
    totalDoseGrams: 180,
    totalBeverageMl: 2500,
    averageRating: 7,
    distinctBeans: 3,
    distinctRoasters: 2,
    distinctMethods: 2,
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
    brewedDays: 10,
    daysInPeriod: 365,
    consistency: 0.1,
    longestStreak: 1,
    longestStreakStart: null,
    longestStreakEnd: null,
    longestGap: 0,
    longestGapStart: null,
    longestGapEnd: null,
    mostBrewsInADay: 1,
    mostBrewsDate: null,
    ...overrides,
  }
}

function lifecycle(overrides: Partial<BeanLifecycle> = {}): BeanLifecycle {
  return {
    newBeans: 0,
    retiredBeans: 0,
    oneAndDone: 0,
    unopenedBeans: 0,
    averageActiveDays: null,
    longestLovedBean: null,
    freshnessDays: null,
    cost: null,
    ...overrides,
  }
}

function comparison(overrides: Partial<YearComparison> = {}): YearComparison {
  return {
    previousYear: 2024,
    hasData: true,
    brews: { value: 10, previous: 5, change: 5, relative: 1 },
    doseGrams: { value: 180, previous: 90, change: 90, relative: 1 },
    beverageMl: { value: 2500, previous: 1250, change: 1250, relative: 1 },
    distinctBeans: { value: 3, previous: 2, change: 1, relative: 0.5 },
    distinctRoasters: { value: 2, previous: 1, change: 1, relative: 1 },
    distinctMethods: { value: 2, previous: 1, change: 1, relative: 1 },
    averageRating: { value: 7, previous: 6, change: 1 },
    newMethods: [],
    droppedMethods: [],
    sharedBeans: 0,
    brewsByYear: [],
    ...overrides,
  }
}

function kinds(
  storyStats: BrewStats,
  storyStreaks: StreakStats = streaks(),
  storyLifecycle: BeanLifecycle = lifecycle(),
  storyComparison: YearComparison | null = null,
  period: Period = YEAR,
): string[] {
  return buildStory(storyStats, storyStreaks, storyLifecycle, storyComparison, period).map(
    (slide) => slide.kind,
  )
}

describe('buildStory', () => {
  it('returns no slides when the period has no brews', () => {
    expect(
      buildStory(stats({ totalBrews: 0 }), streaks(), lifecycle(), comparison(), YEAR),
    ).toEqual([])
  })

  it('orders every slide as specified', () => {
    const fullStats = stats({
      topBeans: [{ name: 'Ethiopia Yirgacheffe', brews: 5 }],
      topRoasters: [{ name: 'Roasty Co', brews: 8 }],
      topMethods: [{ name: 'V60', brews: 9 }],
    })

    expect(
      kinds(fullStats, streaks({ longestStreak: 4 }), lifecycle({ newBeans: 1 }), comparison()),
    ).toEqual([
      'intro',
      'totals',
      'streak',
      'rhythm',
      'favourites',
      'methods',
      'beans',
      'compare',
      'card',
      'outro',
    ])
  })

  it('includes the streak slide only from two consecutive days', () => {
    expect(kinds(stats(), streaks({ longestStreak: 1 }))).not.toContain('streak')
    expect(kinds(stats(), streaks({ longestStreak: 2 }))).toContain('streak')
  })

  it('includes the rhythm slide only above one brew', () => {
    expect(kinds(stats({ totalBrews: 1 }))).not.toContain('rhythm')
    expect(kinds(stats({ totalBrews: 2 }))).toContain('rhythm')
  })

  it('includes favourites for beans or roasters', () => {
    expect(kinds(stats({ topBeans: [{ name: 'Ethiopia', brews: 3 }] }))).toContain('favourites')
    expect(kinds(stats({ topRoasters: [{ name: 'Roasty Co', brews: 3 }] }))).toContain('favourites')
    expect(kinds(stats())).not.toContain('favourites')
  })

  it('includes methods only when a method is ranked', () => {
    expect(kinds(stats({ topMethods: [{ name: 'V60', brews: 3 }] }))).toContain('methods')
    expect(kinds(stats())).not.toContain('methods')
  })

  it.each<[string, Partial<BeanLifecycle>]>([
    ['new beans', { newBeans: 1 }],
    ['retired beans', { retiredBeans: 1 }],
    ['average active days', { averageActiveDays: 0 }],
    ['freshness', { freshnessDays: 0 }],
    ['cost', { cost: { total: 10, perCup: 2, brewsCovered: 5 } }],
  ])('includes the bean lifecycle slide for %s', (_label, overrides) => {
    expect(kinds(stats(), streaks(), lifecycle(overrides))).toContain('beans')
  })

  it('omits the bean lifecycle slide when no lifecycle data exists', () => {
    expect(kinds(stats(), streaks(), lifecycle())).not.toContain('beans')
  })

  it('includes the comparison slide only when the previous year has data', () => {
    expect(kinds(stats(), streaks(), lifecycle(), comparison())).toContain('compare')
    expect(kinds(stats(), streaks(), lifecycle(), comparison({ hasData: false }))).not.toContain(
      'compare',
    )
    expect(kinds(stats(), streaks(), lifecycle(), null)).not.toContain('compare')
  })

  it('always ends with the card and outro', () => {
    expect(kinds(stats({ totalBrews: 1 })).slice(-2)).toEqual(['card', 'outro'])
    expect(kinds(stats({ totalBrews: 10 }), streaks({ longestStreak: 5 })).slice(-2)).toEqual([
      'card',
      'outro',
    ])
  })

  it('labels an all-time story as all time on the intro and card', () => {
    const slides = buildStory(stats(), streaks(), lifecycle(), null, ALL_TIME)

    expect(slides[0]).toMatchObject({ kind: 'intro', periodLabel: 'all time' })
    expect(slides).toContainEqual(
      expect.objectContaining({
        kind: 'card',
        model: expect.objectContaining({ periodLabel: 'all time' }),
      }),
    )
  })

  it('carries plain data only, with no markup', () => {
    const slides = buildStory(
      stats({ topBeans: [{ name: 'Ethiopia', brews: 3 }] }),
      streaks({ longestStreak: 3 }),
      lifecycle({ newBeans: 1 }),
      comparison(),
      YEAR,
    )

    expect(JSON.stringify(slides)).not.toMatch(/<[a-z][\s\S]*>/i)
  })
})
