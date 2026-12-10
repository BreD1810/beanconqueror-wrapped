import { describe, expect, it } from 'vitest'
import { localSeconds, makeBrew } from '../test/fixtures'
import { parseExport } from './parse'
import type { Period } from './period'
import { resolvePeriod } from './period'
import { computeStreaks } from './streaks'
import type { BCBrew } from './types'

/** Temporarily pin the process timezone so DST behaviour is deterministic. */
function withTimezone<T>(timeZone: string, run: () => T): T {
  const original = process.env.TZ
  process.env.TZ = timeZone
  try {
    return run()
  } finally {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  }
}

function brew(uuid: string, year: number, month: number, day: number, hour = 8): BCBrew {
  return makeBrew({ config: { uuid, unix_timestamp: localSeconds(year, month, day, hour) } })
}

function periodBetween(
  year: number,
  start: [number, number],
  end: [number, number],
): Period {
  return {
    year,
    start: new Date(year, start[0], start[1]),
    end: new Date(year, end[0], end[1], 23, 59, 59, 999),
    label: String(year),
  }
}

function streaksOf(
  brews: BCBrew[],
  period: Period,
): ReturnType<typeof computeStreaks> {
  return computeStreaks(parseExport({ BREWS: brews }).brews, period)
}

describe('computeStreaks', () => {
  it('measures a run of consecutive local days', () => {
    const stats = streaksOf(
      [brew('w1', 2025, 0, 1), brew('w2', 2025, 0, 2), brew('w3', 2025, 0, 3)],
      periodBetween(2025, [0, 1], [0, 31]),
    )

    expect(stats.brewedDays).toBe(3)
    expect(stats.daysInPeriod).toBe(31)
    expect(stats.consistency).toBeCloseTo(3 / 31)
    expect(stats.longestStreak).toBe(3)
    expect(stats.longestStreakStart).toEqual(new Date(2025, 0, 1))
    expect(stats.longestStreakEnd).toEqual(new Date(2025, 0, 3))
  })

  it('counts multiple brews in one day once for the streak but twice for the day', () => {
    const stats = streaksOf(
      [
        brew('w1', 2025, 0, 1, 7),
        brew('w2', 2025, 0, 1, 16),
        brew('w3', 2025, 0, 2),
      ],
      periodBetween(2025, [0, 1], [0, 31]),
    )

    expect(stats.brewedDays).toBe(2)
    expect(stats.longestStreak).toBe(2)
    expect(stats.mostBrewsInADay).toBe(2)
    expect(stats.mostBrewsDate).toEqual(new Date(2025, 0, 1))
  })

  it('clamps leading and trailing gaps to the period and picks the earliest tie', () => {
    const stats = streaksOf(
      [brew('w1', 2025, 0, 3), brew('w2', 2025, 0, 7)],
      periodBetween(2025, [0, 1], [0, 10]),
    )

    expect(stats.longestStreak).toBe(1)
    expect(stats.longestGap).toBe(3)
    expect(stats.longestGapStart).toEqual(new Date(2025, 0, 4))
    expect(stats.longestGapEnd).toEqual(new Date(2025, 0, 6))
  })

  it('ignores brews outside the period', () => {
    const period = periodBetween(2025, [0, 1], [11, 31])
    const stats = streaksOf(
      [brew('w1', 2024, 11, 31), brew('w2', 2026, 0, 1)],
      period,
    )

    expect(stats.brewedDays).toBe(0)
    expect(stats.longestStreak).toBe(0)
    expect(stats.longestStreakStart).toBeNull()
    expect(stats.longestGap).toBe(365)
    expect(stats.longestGapStart).toEqual(new Date(2025, 0, 1))
    expect(stats.longestGapEnd).toEqual(new Date(2025, 11, 31))
  })

  it('reports an empty period without dates when nothing was brewed', () => {
    const stats = streaksOf([], periodBetween(2025, [0, 1], [0, 10]))

    expect(stats.brewedDays).toBe(0)
    expect(stats.consistency).toBe(0)
    expect(stats.mostBrewsInADay).toBe(0)
    expect(stats.mostBrewsDate).toBeNull()
    expect(stats.longestStreak).toBe(0)
  })

  it('uses resolvePeriod bounds to filter a year', () => {
    const data = parseExport({
      BREWS: [brew('w1', 2024, 11, 31), brew('w2', 2025, 0, 1), brew('w3', 2025, 0, 2)],
    })
    const period = resolvePeriod(data, 2025, new Date(2026, 0, 1))
    const stats = computeStreaks(data.brews, period)

    expect(stats.brewedDays).toBe(2)
    expect(stats.longestStreak).toBe(2)
    expect(stats.daysInPeriod).toBe(365)
  })

  it('keeps day arithmetic correct across a spring-forward DST boundary', () => {
    withTimezone('America/New_York', () => {
      const before = new Date(2025, 2, 9, 0, 0) // EST
      const after = new Date(2025, 2, 10, 0, 0) // EDT, 23 hours later
      expect(after.getTime() - before.getTime()).toBe(23 * 60 * 60 * 1000)

      const period: Period = {
        year: 2025,
        start: new Date(2025, 2, 9),
        end: new Date(2025, 2, 10, 23, 59, 59, 999),
        label: '2025',
      }
      const stats = streaksOf([brew('w1', 2025, 2, 9), brew('w2', 2025, 2, 10)], period)

      expect(stats.daysInPeriod).toBe(2)
      expect(stats.brewedDays).toBe(2)
      expect(stats.longestStreak).toBe(2)
      expect(stats.consistency).toBe(1)
      expect(stats.longestGap).toBe(0)
    })
  })
})
