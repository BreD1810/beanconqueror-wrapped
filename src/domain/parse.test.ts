import { describe, expect, it } from 'vitest'
import {
  localSeconds,
  makeBean,
  makeBrew,
  makeExport,
  makePreparation,
} from '../test/fixtures'
import { mergeExportFiles, parseExport } from './parse'

describe('parseExport export shapes', () => {
  it('reads the old BREWS/BEANS/PREPARATION shape', () => {
    const parsed = parseExport(makeExport())

    expect(parsed.brews).toHaveLength(4)
    expect(parsed.beans).toHaveLength(2)
  })

  it('reads lowercase and singular brew keys', () => {
    expect(parseExport({ brews: [makeBrew()] }).brews).toHaveLength(1)
    expect(parseExport({ Brew: [makeBrew()] }).brews).toHaveLength(1)
  })

  it('reads a numeric-key brew map', () => {
    const data = {
      '0': makeBrew({ config: { uuid: 'w1', unix_timestamp: localSeconds(2025, 0, 15, 8, 30) } }),
      '1': makeBrew({ config: { uuid: 'w2', unix_timestamp: localSeconds(2025, 0, 16, 9, 0) } }),
    }

    expect(parseExport(data).brews).toHaveLength(2)
  })

  it('reads a bare array of brews', () => {
    expect(parseExport([makeBrew(), makeBrew()]).brews).toHaveLength(2)
  })

  it('returns no brews for a beans-only export', () => {
    expect(parseExport({ BEANS: [makeBean()] }).brews).toEqual([])
  })

  it('skips malformed entries', () => {
    const parsed = parseExport({
      BEANS: [null, 'nope', 42, makeBean()],
      BREWS: [null, 'nope', 42, makeBrew()],
    })

    expect(parsed.beans).toHaveLength(1)
    expect(parsed.brews).toHaveLength(1)
  })
})

describe('parseExport normalization', () => {
  it('converts seconds and milliseconds timestamps to local dates', () => {
    const seconds = localSeconds(2025, 0, 15, 8, 30)
    const [fromSeconds] = parseExport({
      BREWS: [makeBrew({ config: { uuid: 'w1', unix_timestamp: seconds } })],
    }).brews
    const [fromMillis] = parseExport({
      BREWS: [makeBrew({ config: { uuid: 'w2', unix_timestamp: seconds * 1000 } })],
    }).brews

    expect(fromSeconds.date?.getFullYear()).toBe(2025)
    expect(fromSeconds.date?.getMonth()).toBe(0)
    expect(fromSeconds.date?.getDate()).toBe(15)
    expect(fromSeconds.date?.getHours()).toBe(8)
    expect(fromSeconds.date?.getMinutes()).toBe(30)
    expect(fromMillis.date?.getTime()).toBe(fromSeconds.date?.getTime())
  })

  it('treats missing or non-positive timestamps as dateless', () => {
    const [brew] = parseExport({
      BREWS: [makeBrew({ config: { uuid: 'w1', unix_timestamp: 0 } })],
    }).brews

    expect(brew.date).toBeNull()
  })

  it('prefers bean_weight_in and falls back to grind_weight for dose', () => {
    const [tracked] = parseExport({
      BREWS: [makeBrew({ bean_weight_in: 18, grind_weight: 25 })],
    }).brews
    const [fallback] = parseExport({
      BREWS: [makeBrew({ bean_weight_in: undefined, grind_weight: 18 })],
    }).brews
    const [missing] = parseExport({
      BREWS: [makeBrew({ bean_weight_in: undefined, grind_weight: undefined })],
    }).brews

    expect(tracked.doseGrams).toBe(18)
    expect(fallback.doseGrams).toBe(18)
    expect(missing.doseGrams).toBe(0)
  })

  it('prefers brew_quantity and falls back to brew_beverage_quantity', () => {
    const [target] = parseExport({
      BREWS: [makeBrew({ brew_quantity: 300, brew_beverage_quantity: 250 })],
    }).brews
    const [measured] = parseExport({
      BREWS: [makeBrew({ brew_quantity: 0, brew_beverage_quantity: 250 })],
    }).brews

    expect(target.beverageMl).toBe(300)
    expect(measured.beverageMl).toBe(250)
  })

  it('normalizes ratings to a 0-10 scale and ignores -1', () => {
    const ratings = [-1, 0, 8.5, 85, 100].map(
      (rating) => parseExport({ BREWS: [makeBrew({ rating })] }).brews[0].rating,
    )

    expect(ratings).toEqual([null, 0, 8.5, 8.5, 10])
  })

  it('resolves bean and preparation UUIDs to display names', () => {
    const parsed = parseExport(makeExport())
    const [first] = parsed.brews

    expect(first.bean?.name).toBe('Ethiopia Yirgacheffe')
    expect(first.bean?.roaster).toBe('Roasty Co')
    expect(first.method).toBe('V60')
  })

  it('treats the standard sentinels as house blend and Standard method', () => {
    const [brew] = parseExport({
      BREWS: [makeBrew({ bean: 'standard', method_of_preparation: 'standard' })],
    }).brews

    expect(brew.bean).toBeNull()
    expect(brew.method).toBe('Standard')
  })

  it('falls back to Unknown bean and Unknown method for missing UUIDs', () => {
    const [brew] = parseExport({
      BREWS: [makeBrew({ bean: 'missing-bean', method_of_preparation: 'missing-method' })],
    }).brews

    expect(brew.bean?.id).toBe('missing-bean')
    expect(brew.bean?.name).toBe('Unknown bean')
    expect(brew.method).toBe('Unknown method')
  })
})

describe('parseExport bean metadata', () => {
  function beanWithRoastingDate(roastingDate: unknown) {
    return parseExport({ BEANS: [{ ...makeBean(), roastingDate }] }).beans[0]
  }

  it('stores positive cost and weight', () => {
    const bean = parseExport({ BEANS: [makeBean({ cost: 18.5, weight: 340 })] }).beans[0]

    expect(bean.cost).toBe(18.5)
    expect(bean.weightGrams).toBe(340)
  })

  it('stores null for unusable cost and weight', () => {
    const values = [undefined, 0, -5, Number.NaN, Number.POSITIVE_INFINITY]

    for (const value of values) {
      const bean = parseExport({ BEANS: [makeBean({ cost: value, weight: value })] }).beans[0]
      expect(bean.cost).toBeNull()
      expect(bean.weightGrams).toBeNull()
    }
  })

  it('parses ISO datetimes, date-only strings and epoch numbers', () => {
    const iso = beanWithRoastingDate('2025-01-15T08:30:00').roastedAt
    expect(iso?.getFullYear()).toBe(2025)
    expect(iso?.getMonth()).toBe(0)
    expect(iso?.getDate()).toBe(15)
    expect(iso?.getHours()).toBe(8)
    expect(iso?.getMinutes()).toBe(30)

    expect(beanWithRoastingDate('2025-01-15').roastedAt).toEqual(new Date(2025, 0, 15))

    const seconds = localSeconds(2025, 0, 15, 8, 30)
    const fromSeconds = beanWithRoastingDate(seconds).roastedAt
    const fromMillis = beanWithRoastingDate(seconds * 1000).roastedAt

    expect(fromSeconds?.getTime()).toBe(seconds * 1000)
    expect(fromMillis?.getTime()).toBe(fromSeconds?.getTime())
  })

  it('treats missing, empty, zero and junk dates as unrecorded', () => {
    const values = [
      undefined,
      '',
      0,
      '0',
      'not a date',
      '20250115',
      '2025-02-31',
      -1,
      Number.NaN,
    ]

    for (const value of values) {
      expect(beanWithRoastingDate(value).roastedAt).toBeNull()
    }
  })
})

describe('mergeExportFiles', () => {
  it('merges collections from every file, including preparations', () => {
    const parsed = parseExport(
      mergeExportFiles({
        'a.json': { BEANS: [makeBean()], PREPARATION: [makePreparation()] },
        'b.json': { BREWS: [makeBrew()] },
      }),
    )

    expect(parsed.beans).toHaveLength(1)
    expect(parsed.brews).toHaveLength(1)
    expect(parsed.brews[0].method).toBe('V60')
  })

  it('folds numeric-key brews into the brew collection', () => {
    const parsed = parseExport(
      mergeExportFiles({
        'brews.json': {
          '0': makeBrew(),
          '1': makeBrew({ config: { uuid: 'brew-2' } }),
        },
      }),
    )

    expect(parsed.brews).toHaveLength(2)
  })

  it('deduplicates records by uuid and keeps the richer record', () => {
    const parsed = parseExport(
      mergeExportFiles({
        'a.json': { BEANS: [makeBean({ name: undefined })] },
        'b.json': {
          BEANS: [makeBean({ roaster: undefined })],
          BREWS: [makeBrew(), makeBrew()],
        },
      }),
    )

    expect(parsed.beans).toHaveLength(1)
    expect(parsed.beans[0]).toMatchObject({
      name: 'Ethiopia Yirgacheffe',
      roaster: 'Roasty Co',
    })
    expect(parsed.brews).toHaveLength(1)
  })

  it('ignores malformed files and entries', () => {
    const parsed = parseExport(
      mergeExportFiles({
        'broken.json': '{ this is not json',
        'mixed.json': {
          BEANS: [null, 42, makeBean()],
          BREWS: [null, 'nope', makeBrew()],
        },
      }),
    )

    expect(parsed.beans).toHaveLength(1)
    expect(parsed.brews).toHaveLength(1)
    expect(parseExport(mergeExportFiles({ 'broken.json': 'not json' })).brews).toEqual([])
  })
})
