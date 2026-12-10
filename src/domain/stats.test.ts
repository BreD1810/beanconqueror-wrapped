import { describe, expect, it } from 'vitest'
import { localSeconds, makeBean, makeBrew, makeExport } from '../test/fixtures'
import { parseExport } from './parse'
import { collectYears, computeStats, computeYearCounts, indexOfMax } from './stats'
import type { BeanconquerorExport, BrewStats } from './types'

function statsOf(overrides: Partial<BeanconquerorExport> = {}, year?: number): BrewStats {
  return computeStats(parseExport(makeExport(overrides)), year)
}

describe('computeStats', () => {
  it('filters brews by year', () => {
    expect(statsOf({}, 2025).totalBrews).toBe(3)
    expect(statsOf({}, 2024).totalBrews).toBe(1)
    expect(statsOf().totalBrews).toBe(4)
  })

  it('excludes dateless brews from a year view', () => {
    const data = { BREWS: [makeBrew({ config: { uuid: 'w1', unix_timestamp: 0 } })] }

    expect(statsOf(data, 2025).totalBrews).toBe(0)
    expect(statsOf(data).totalBrews).toBe(1)
  })

  it('sums doses using the parsed fallback', () => {
    expect(statsOf({}, 2025).totalDoseGrams).toBe(56)

    const data = { BREWS: [makeBrew({ bean_weight_in: 18, grind_weight: 25 })] }
    expect(statsOf(data).totalDoseGrams).toBe(18)
  })

  it('sums beverage output using the parsed fallback', () => {
    expect(statsOf({}, 2025).totalBeverageMl).toBe(550)

    const data = { BREWS: [makeBrew({ brew_quantity: 300, brew_beverage_quantity: 250 })] }
    expect(statsOf(data).totalBeverageMl).toBe(300)
  })

  it('averages rated brews on a 0-10 scale', () => {
    expect(statsOf({}, 2025).averageRating).toBe(4.5)
  })

  it('ignores -1 but counts zero-rated brews', () => {
    const data = {
      BREWS: [
        makeBrew({ rating: -1 }),
        makeBrew({ rating: 0, config: { uuid: 'w2' } }),
        makeBrew({ rating: 4, config: { uuid: 'w3' } }),
      ],
    }

    expect(statsOf(data).averageRating).toBe(2)
  })

  it('converts legacy 0-100 ratings by dividing by 10', () => {
    const data = { BREWS: [makeBrew({ rating: 85 })] }

    expect(statsOf(data).averageRating).toBe(8.5)
  })

  it('returns empty stats for an empty export', () => {
    const stats = computeStats(parseExport({}))

    expect(stats.totalBrews).toBe(0)
    expect(stats.totalDoseGrams).toBe(0)
    expect(stats.totalBeverageMl).toBe(0)
    expect(stats.averageRating).toBeNull()
    expect(stats.distinctBeans).toBe(0)
    expect(stats.distinctRoasters).toBe(0)
    expect(stats.distinctMethods).toBe(0)
    expect(stats.topBeans).toEqual([])
    expect(stats.topRoasters).toEqual([])
    expect(stats.topMethods).toEqual([])
    expect(stats.brewsByMonth).toEqual(Array.from({ length: 12 }, () => 0))
    expect(stats.brewsByWeekday).toEqual(Array.from({ length: 7 }, () => 0))
    expect(stats.brewsByHour).toEqual(Array.from({ length: 24 }, () => 0))
  })

  it('aggregates roasters only for beans that were brewed', () => {
    const data = {
      BEANS: [
        makeBean(),
        makeBean({ name: 'Kenya AA', roaster: 'Other Roaster', config: { uuid: 'bean-2' } }),
        makeBean({ name: 'Unused', roaster: 'Never Brewed', config: { uuid: 'bean-3' } }),
      ],
      BREWS: [
        makeBrew({ bean: 'bean-1' }),
        makeBrew({ bean: 'bean-1', config: { uuid: 'w2' } }),
        makeBrew({ bean: 'bean-2', config: { uuid: 'w3' } }),
      ],
    }

    const stats = statsOf(data)

    expect(stats.distinctRoasters).toBe(2)
    expect(stats.topRoasters[0]).toEqual({ name: 'Roasty Co', brews: 2 })
  })

  it('counts distinct beans by UUID, not display name', () => {
    const data = {
      BEANS: [
        makeBean(),
        makeBean({ config: { uuid: 'bean-dup' } }),
      ],
      BREWS: [
        makeBrew(),
        makeBrew({ bean: 'bean-dup', config: { uuid: 'w2' } }),
      ],
    }

    expect(statsOf(data).distinctBeans).toBe(2)
  })

  it('ranks top beans without a grams field', () => {
    expect(statsOf({}, 2025).topBeans[0]).toEqual({
      name: 'Ethiopia Yirgacheffe',
      brews: 2,
    })
  })

  it('groups month, weekday and hour in the local timezone', () => {
    const data = {
      BREWS: [
        makeBrew({
          config: { uuid: 'w1', unix_timestamp: localSeconds(2025, 0, 15, 8, 30) },
        }),
      ],
    }

    const stats = statsOf(data)

    expect(stats.brewsByMonth[0]).toBe(1) // January
    expect(stats.brewsByWeekday[3]).toBe(1) // Wednesday
    expect(stats.brewsByHour[8]).toBe(1)
  })
})

describe('collectYears', () => {
  it('returns years from brews and beans, newest first', () => {
    expect(collectYears(parseExport(makeExport()))).toEqual([2025, 2024])
  })

  it('returns an empty list for an empty export', () => {
    expect(collectYears(parseExport({}))).toEqual([])
  })
})

describe('computeYearCounts', () => {
  it('counts brews per year in ascending order', () => {
    expect(computeYearCounts(parseExport(makeExport()))).toEqual([
      { year: 2024, brews: 1 },
      { year: 2025, brews: 3 },
    ])
  })

  it('includes zero years between the first and last brew', () => {
    const data = {
      BREWS: [
        makeBrew({ config: { uuid: 'w1', unix_timestamp: localSeconds(2023, 0, 1) } }),
        makeBrew({ config: { uuid: 'w2', unix_timestamp: localSeconds(2025, 0, 1) } }),
      ],
    }

    expect(computeYearCounts(parseExport(data))).toEqual([
      { year: 2023, brews: 1 },
      { year: 2024, brews: 0 },
      { year: 2025, brews: 1 },
    ])
  })

  it('returns an empty list for no dated brews', () => {
    expect(computeYearCounts(parseExport({ BEANS: [makeBean()] }))).toEqual([])
  })
})

describe('indexOfMax', () => {
  it('returns the index of the first maximum', () => {
    expect(indexOfMax([0, 3, 1])).toBe(1)
    expect(indexOfMax([2, 2, 1])).toBe(0)
    expect(indexOfMax([0, 0])).toBe(0)
  })

  it('returns -1 for an empty array', () => {
    expect(indexOfMax([])).toBe(-1)
  })
})
