import { describe, expect, it } from 'vitest'
import type { BeanLifecycle } from './lifecycle'
import { personaFor } from './persona'
import type { StreakStats } from './streaks'
import type { BrewStats } from './types'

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

function lovedBean(activeDays: number) {
  return {
    name: 'Ethiopia Yirgacheffe',
    roaster: 'Roasty Co',
    brews: 8,
    firstBrew: new Date(2025, 0, 1),
    lastBrew: new Date(2025, 1, 15),
    activeDays,
  }
}

describe('personaFor', () => {
  it('is deterministic for the same input', () => {
    const input = [stats(), streaks(), lifecycle()] as const

    expect(personaFor(...input)).toBe(personaFor(...input))
  })

  it('calls an empty brewery The Daydreamer', () => {
    expect(personaFor(stats({ totalBrews: 0 }), streaks(), lifecycle())).toBe('The Daydreamer')
  })

  it('calls high consistency The Ritualist', () => {
    expect(personaFor(stats(), streaks({ consistency: 0.6 }), lifecycle())).toBe('The Ritualist')
  })

  it('calls a long streak The Ritualist even on a sparse period', () => {
    expect(personaFor(stats(), streaks({ consistency: 0.1, longestStreak: 14 }), lifecycle())).toBe(
      'The Ritualist',
    )
  })

  it('calls many beans or roasters The Explorer', () => {
    expect(personaFor(stats({ distinctBeans: 10 }), streaks(), lifecycle())).toBe('The Explorer')
    expect(personaFor(stats({ distinctRoasters: 5 }), streaks(), lifecycle())).toBe('The Explorer')
  })

  it('calls many methods The Tinkerer', () => {
    expect(personaFor(stats({ distinctMethods: 4 }), streaks(), lifecycle())).toBe('The Tinkerer')
  })

  it('calls a long-lived bag The Loyalist', () => {
    const bag = lifecycle({ longestLovedBean: lovedBean(30) })

    expect(personaFor(stats({ distinctBeans: 5, distinctMethods: 3 }), streaks(), bag)).toBe(
      'The Loyalist',
    )
  })

  it('calls a narrow setup The Minimalist', () => {
    expect(
      personaFor(
        stats({ distinctBeans: 2, distinctMethods: 1 }),
        streaks(),
        lifecycle(),
      ),
    ).toBe('The Minimalist')
  })

  it('falls back to The Coffee Lover', () => {
    expect(
      personaFor(
        stats({ distinctBeans: 5, distinctMethods: 3 }),
        streaks({ consistency: 0.2 }),
        lifecycle(),
      ),
    ).toBe('The Coffee Lover')
  })

  it('evaluates rules in the documented order', () => {
    const busy = stats({ distinctBeans: 20, distinctRoasters: 10, distinctMethods: 8 })

    expect(personaFor(busy, streaks({ consistency: 0.7 }), lifecycle())).toBe('The Ritualist')
    expect(personaFor(busy, streaks(), lifecycle())).toBe('The Explorer')
  })
})
