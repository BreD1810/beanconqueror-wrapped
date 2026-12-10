import { describe, expect, it } from 'vitest'
import { localSeconds, makeBean, makeBrew } from '../test/fixtures'
import { computeBeanLifecycle } from './lifecycle'
import type { Period } from './period'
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
  year: number,
  month: number,
  day: number,
  overrides: Partial<BCBrew> = {},
): BCBrew {
  return makeBrew({
    bean: beanId,
    ...overrides,
    config: {
      uuid,
      unix_timestamp: localSeconds(year, month, day, 8),
      ...overrides.config,
    },
  })
}

function yearPeriod(year: number): Period {
  return {
    year,
    start: new Date(year, 0, 1),
    end: new Date(year, 11, 31, 23, 59, 59, 999),
    label: String(year),
  }
}

function lifecycleOf(data: BeanconquerorExport, period: Period) {
  return computeBeanLifecycle(parseExport(data), period)
}

describe('computeBeanLifecycle', () => {
  it('classifies first and last brews inside the selected period', () => {
    const data = {
      BEANS: [bean('a'), bean('b'), bean('c')],
      BREWS: [
        brew('w1', 'a', 2024, 2, 1),
        brew('w2', 'a', 2025, 1, 1),
        brew('w3', 'b', 2025, 2, 1),
        brew('w4', 'c', 2025, 3, 1),
        brew('w5', 'c', 2026, 0, 1),
      ],
    }

    const lifecycle = lifecycleOf(data, yearPeriod(2025))

    expect(lifecycle.newBeans).toBe(2) // b and c
    expect(lifecycle.retiredBeans).toBe(2) // a and b
    expect(lifecycle.oneAndDone).toBe(1) // b
  })

  it('requires exactly one lifetime brew inside the period for one-and-done', () => {
    const data = {
      BEANS: [bean('outside'), bean('loyal'), bean('single')],
      BREWS: [
        brew('w1', 'outside', 2024, 5, 1),
        brew('w2', 'loyal', 2024, 5, 1),
        brew('w3', 'loyal', 2025, 5, 1),
        brew('w4', 'single', 2025, 5, 1),
      ],
    }

    const lifecycle = lifecycleOf(data, yearPeriod(2025))

    expect(lifecycle.oneAndDone).toBe(1)
    expect(lifecycle.newBeans).toBe(1) // single
  })

  it('counts unopened beans added inside the period with no brew ever', () => {
    const data = {
      BEANS: [
        bean('used', { config: { unix_timestamp: localSeconds(2024, 0, 1) } }),
        bean('unopened', { config: { unix_timestamp: localSeconds(2025, 5, 1) } }),
        bean('old-unopened', { config: { unix_timestamp: localSeconds(2024, 5, 1) } }),
        bean('opened', { config: { unix_timestamp: localSeconds(2025, 6, 1) } }),
      ],
      BREWS: [
        brew('w1', 'used', 2024, 6, 1),
        brew('w2', 'opened', 2025, 7, 1),
      ],
    }

    expect(lifecycleOf(data, yearPeriod(2025)).unopenedBeans).toBe(1)
  })

  it('averages active days over beans brewed in the period', () => {
    const data = {
      BEANS: [bean('a'), bean('b'), bean('c')],
      BREWS: [
        brew('w1', 'a', 2025, 0, 1),
        brew('w2', 'a', 2025, 0, 11),
        brew('w3', 'b', 2025, 0, 5),
        brew('w4', 'c', 2025, 1, 1),
        brew('w5', 'c', 2025, 1, 21),
      ],
    }

    const lifecycle = lifecycleOf(data, yearPeriod(2025))

    expect(lifecycle.averageActiveDays).toBe(10)
    expect(lifecycle.longestLovedBean?.name).toBe('Ethiopia Yirgacheffe')
    expect(lifecycle.longestLovedBean?.activeDays).toBe(20)
  })

  it('takes the median freshness and ignores missing or future roast dates', () => {
    const data = {
      BEANS: [
        bean('a', { roastingDate: '2025-01-01' }),
        bean('b', { roastingDate: '2025-01-01' }),
        bean('future', { roastingDate: '2025-01-15' }),
        bean('missing', { roastingDate: undefined }),
        bean('outside', { roastingDate: '2024-01-01' }),
      ],
      BREWS: [
        brew('w1', 'a', 2025, 0, 10),
        brew('w2', 'b', 2025, 0, 20),
        brew('w3', 'future', 2025, 0, 10),
        brew('w4', 'missing', 2025, 0, 12),
        brew('w5', 'outside', 2024, 0, 10),
      ],
    }

    expect(lifecycleOf(data, yearPeriod(2025)).freshnessDays).toBe(14)
  })

  it('covers cost only for brews with bean cost and weight, and reports coverage', () => {
    const data = {
      BEANS: [
        bean('paid', { cost: 20, weight: 250 }),
        bean('free', { cost: undefined, weight: undefined }),
      ],
      BREWS: [
        brew('w1', 'paid', 2025, 0, 1),
        brew('w2', 'paid', 2025, 0, 2, { bean_weight_in: 20 }),
        brew('w3', 'free', 2025, 0, 3),
      ],
    }

    const lifecycle = lifecycleOf(data, yearPeriod(2025))

    expect(lifecycle.cost?.brewsCovered).toBe(2)
    expect(lifecycle.cost?.total).toBeCloseTo(3.04)
    expect(lifecycle.cost?.perCup).toBeCloseTo(1.52)
  })

  it('returns a null cost when nothing is covered', () => {
    const data = {
      BEANS: [bean('free', { cost: undefined, weight: undefined })],
      BREWS: [brew('w1', 'free', 2025, 0, 1)],
    }

    expect(lifecycleOf(data, yearPeriod(2025)).cost).toBeNull()
  })

  it('groups beans by uuid rather than display name', () => {
    const data = {
      BEANS: [bean('one'), bean('two')],
      BREWS: [
        brew('w1', 'one', 2025, 0, 1),
        brew('w2', 'two', 2025, 0, 2),
      ],
    }

    const lifecycle = lifecycleOf(data, yearPeriod(2025))

    expect(lifecycle.newBeans).toBe(2)
    expect(lifecycle.oneAndDone).toBe(2)
  })
})
