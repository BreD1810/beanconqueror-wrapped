import { describe, expect, it } from 'vitest'
import { makeBean, makeBrew, makeExport, utcSeconds } from '../test/fixtures'
import { computeStats } from '../wrapped'

describe('computeStats', () => {
  it('filters brews by year', () => {
    expect(computeStats(makeExport(), 2025).totalBrews).toBe(3)
    expect(computeStats(makeExport(), 2024).totalBrews).toBe(1)
    expect(computeStats(makeExport()).totalBrews).toBe(4)
  })

  it('uses bean_weight_in and falls back to grind_weight for dose', () => {
    expect(computeStats(makeExport(), 2025).totalDoseGrams).toBe(56)

    const data = makeExport({ BREWS: [makeBrew({ bean_weight_in: 18, grind_weight: 25 })] })
    expect(computeStats(data).totalDoseGrams).toBe(18)
  })

  it('uses brew_quantity and falls back to brew_beverage_quantity', () => {
    expect(computeStats(makeExport(), 2025).totalBeverageMl).toBe(550)

    const data = makeExport({
      BREWS: [makeBrew({ brew_quantity: 300, brew_beverage_quantity: 250 })],
    })
    expect(computeStats(data).totalBeverageMl).toBe(300)
  })

  it('averages rated brews on the current 5-point scale', () => {
    expect(computeStats(makeExport(), 2025).avgRating).toEqual({ value: 4.5, scale: 5 })
  })

  it('ignores -1 and 0 ratings', () => {
    const data = makeExport({
      BREWS: [
        makeBrew({ rating: -1 }),
        makeBrew({ rating: 0, config: { uuid: 'w2' } }),
        makeBrew({ rating: 4, config: { uuid: 'w3' } }),
      ],
    })

    expect(computeStats(data).avgRating).toEqual({ value: 4, scale: 5 })
  })

  it('normalizes legacy 0-100 ratings to the 5-point scale', () => {
    // Phase 2 changes this to a 0-10 scale: 85 should become 8.5.
    const data = makeExport({ BREWS: [makeBrew({ rating: 85 })] })

    expect(computeStats(data).avgRating).toEqual({ value: 4.25, scale: 5 })
  })

  it('returns empty stats for an empty export', () => {
    const stats = computeStats({})

    expect(stats.totalBrews).toBe(0)
    expect(stats.totalDoseGrams).toBe(0)
    expect(stats.totalBeverageMl).toBe(0)
    expect(stats.avgRating).toBeNull()
    expect(stats.distinctBeans).toBe(0)
    expect(stats.distinctRoasters).toBe(0)
    expect(stats.distinctMethods).toBe(0)
    expect(stats.topBeans).toEqual([])
    expect(stats.topMethods).toEqual([])
    expect(stats.monthlyCounts).toEqual([])
    expect(stats.weekdayCounts).toEqual([0, 0, 0, 0, 0, 0, 0])
    expect(stats.hoursCounts).toEqual(Array.from({ length: 24 }, () => 0))
  })

  it('counts roasters only for beans that were brewed', () => {
    const data = makeExport({
      BEANS: [
        makeBean(),
        makeBean({ name: 'Kenya AA', roaster: 'Other Roaster', config: { uuid: 'bean-2' } }),
        makeBean({ name: 'Unused', roaster: 'Never Brewed', config: { uuid: 'bean-3' } }),
      ],
      BREWS: [
        makeBrew({ bean: 'bean-1' }),
        makeBrew({ bean: 'bean-2', config: { uuid: 'w2' } }),
      ],
    })

    expect(computeStats(data).distinctRoasters).toBe(2)
  })

  it('groups month, weekday and hour in UTC', () => {
    const data = makeExport({
      BREWS: [
        makeBrew({
          config: { uuid: 'w1', unix_timestamp: utcSeconds(2025, 0, 15, 8, 30) },
        }),
      ],
    })

    const stats = computeStats(data)

    expect(stats.monthlyCounts[0]?.brews).toBe(1) // January
    expect(stats.weekdayCounts[3]).toBe(1) // Wednesday
    expect(stats.hoursCounts[8]).toBe(1)
    // Phase 2 switches these groupings to the local timezone.
  })

  it('counts dateless brews even when a year filter is active', () => {
    // Phase 4 changes this: dateless brews are excluded from a year view.
    const data = makeExport({
      BREWS: [makeBrew({ config: { uuid: 'w1', unix_timestamp: 0 } })],
    })

    expect(computeStats(data, 2025).totalBrews).toBe(1)
  })
})
