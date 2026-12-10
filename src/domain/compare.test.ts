import { describe, expect, it } from 'vitest'
import { localSeconds, makeBean, makeBrew, makePreparation } from '../test/fixtures'
import { computeComparison } from './compare'
import { parseExport } from './parse'
import type { BCBean, BCBrew, BeanconquerorExport } from './types'

function bean(uuid: string, overrides: Partial<BCBean> = {}): BCBean {
  return makeBean({
    ...overrides,
    config: {
      uuid,
      unix_timestamp: localSeconds(2024, 0, 1),
      ...overrides.config,
    },
  })
}

function brew(
  uuid: string,
  beanId: string,
  methodId: string,
  year: number,
  month: number,
  day: number,
  overrides: Partial<BCBrew> = {},
): BCBrew {
  return makeBrew({
    bean: beanId,
    method_of_preparation: methodId,
    ...overrides,
    config: {
      uuid,
      unix_timestamp: localSeconds(year, month, day, 8),
      ...overrides.config,
    },
  })
}

function comparisonOf(data: BeanconquerorExport, year: number | null) {
  return computeComparison(parseExport(data), year)
}

describe('computeComparison', () => {
  it('returns null for all-time', () => {
    const data = { BREWS: [brew('w1', 'bean-1', 'prep-1', 2025, 0, 1)] }

    expect(comparisonOf(data, null)).toBeNull()
  })

  it('marks a missing previous year as no data and leaves relative null', () => {
    const data = { BREWS: [brew('w1', 'bean-1', 'prep-1', 2025, 0, 1)] }

    const comparison = comparisonOf(data, 2025)

    expect(comparison?.previousYear).toBe(2024)
    expect(comparison?.hasData).toBe(false)
    expect(comparison?.brews).toEqual({ value: 1, previous: 0, change: 1, relative: null })
    expect(comparison?.doseGrams.previous).toBe(0)
    expect(comparison?.doseGrams.relative).toBeNull()
  })

  it('leaves the rating change null when either side has no rating', () => {
    const data = {
      BREWS: [
        brew('w1', 'bean-1', 'prep-1', 2024, 0, 1, { rating: 5 }),
        brew('w2', 'bean-1', 'prep-1', 2025, 0, 1, { rating: undefined }),
      ],
    }

    const comparison = comparisonOf(data, 2025)

    expect(comparison?.averageRating).toEqual({
      value: null,
      previous: 5,
      change: null,
    })
  })

  it('leaves the rating change null when both sides are unrated', () => {
    const data = {
      BREWS: [
        brew('w1', 'bean-1', 'prep-1', 2024, 0, 1, { rating: undefined }),
        brew('w2', 'bean-1', 'prep-1', 2025, 0, 1, { rating: undefined }),
      ],
    }

    expect(comparisonOf(data, 2025)?.averageRating.change).toBeNull()
  })

  it('compares a multi-year fixture by method and bean identity', () => {
    const data = {
      BEANS: [bean('bean-1'), bean('bean-2'), bean('bean-3')],
      PREPARATION: [
        makePreparation(),
        makePreparation({ name: 'Espresso', config: { uuid: 'prep-espresso' } }),
        makePreparation({ name: 'AeroPress', config: { uuid: 'prep-aeropress' } }),
      ],
      BREWS: [
        brew('w1', 'bean-1', 'prep-1', 2024, 2, 1),
        brew('w2', 'bean-2', 'prep-espresso', 2024, 3, 1),
        brew('w3', 'bean-1', 'prep-1', 2025, 2, 1),
        brew('w4', 'bean-3', 'prep-aeropress', 2025, 3, 1),
        brew('w5', 'bean-1', 'prep-aeropress', 2025, 4, 1),
      ],
    }

    const comparison = comparisonOf(data, 2025)

    expect(comparison?.hasData).toBe(true)
    expect(comparison?.brews).toEqual({ value: 3, previous: 2, change: 1, relative: 0.5 })
    expect(comparison?.distinctBeans).toEqual({
      value: 2,
      previous: 2,
      change: 0,
      relative: 0,
    })
    expect(comparison?.newMethods).toEqual(['AeroPress'])
    expect(comparison?.droppedMethods).toEqual(['Espresso'])
    expect(comparison?.sharedBeans).toBe(1)
    expect(comparison?.brewsByYear).toEqual([
      { year: 2024, brews: 2 },
      { year: 2025, brews: 3 },
    ])
  })

  it('fills gap years in the sparkline series', () => {
    const data = {
      BREWS: [
        brew('w1', 'bean-1', 'prep-1', 2023, 0, 1),
        brew('w2', 'bean-1', 'prep-1', 2025, 0, 1),
      ],
    }

    expect(comparisonOf(data, 2025)?.brewsByYear).toEqual([
      { year: 2023, brews: 1 },
      { year: 2024, brews: 0 },
      { year: 2025, brews: 1 },
    ])
  })
})
