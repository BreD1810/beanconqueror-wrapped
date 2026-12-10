import { describe, expect, it } from 'vitest'
import { makeBean, makeExport } from '../test/fixtures'
import { parseExport } from './parse'
import { dayIndex, resolvePeriod } from './period'

function parsed(overrides = {}) {
  return parseExport(makeExport(overrides))
}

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

describe('resolvePeriod', () => {
  it('uses local calendar bounds for a year', () => {
    const period = resolvePeriod(parsed(), 2024, new Date(2026, 0, 1))

    expect(period.year).toBe(2024)
    expect(period.label).toBe('2024')
    expect(period.start).toEqual(new Date(2024, 0, 1))
    expect(period.end).toEqual(new Date(2024, 11, 31, 23, 59, 59, 999))
  })

  it('caps the current year at the end of today', () => {
    const now = new Date(2025, 5, 15, 12, 30)
    const period = resolvePeriod(parsed(), 2025, now)

    expect(period.start).toEqual(new Date(2025, 0, 1))
    expect(period.end).toEqual(new Date(2025, 5, 15, 23, 59, 59, 999))
  })

  it('reports 366 days for a leap year', () => {
    const period = resolvePeriod(parsed(), 2024, new Date(2026, 0, 1))

    expect(dayIndex(period.end) - dayIndex(period.start) + 1).toBe(366)
  })

  it('spans first to last brew day inclusive in all-time mode', () => {
    const period = resolvePeriod(parsed(), null)

    expect(period.year).toBeNull()
    expect(period.label).toBe('all time')
    expect(period.start).toEqual(new Date(2024, 2, 10))
    expect(period.end).toEqual(new Date(2025, 5, 20, 23, 59, 59, 999))
  })

  it('falls back to now when there are no brews', () => {
    const now = new Date(2025, 4, 1, 9, 30)
    const period = resolvePeriod(parseExport({ BEANS: [makeBean()] }), null, now)

    expect(period.year).toBeNull()
    expect(period.label).toBe('all time')
    expect(period.start).toBe(now)
    expect(period.end).toBe(now)
  })
})

describe('dayIndex', () => {
  it('keeps every time within one local day on the same index', () => {
    withTimezone('America/New_York', () => {
      expect(dayIndex(new Date(2025, 2, 9, 0, 0))).toBe(dayIndex(new Date(2025, 2, 9, 23, 59)))
    })
  })

  it('increments by exactly one across a DST boundary', () => {
    withTimezone('America/New_York', () => {
      const before = new Date(2025, 2, 9, 0, 0) // EST
      const after = new Date(2025, 2, 10, 0, 0) // EDT, 23 hours later

      expect(after.getTime() - before.getTime()).toBe(23 * 60 * 60 * 1000)
      expect(dayIndex(after) - dayIndex(before)).toBe(1)
    })
  })
})
