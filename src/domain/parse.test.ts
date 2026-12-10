import { describe, expect, it } from 'vitest'
import { makeBean, makeBrew, makeExport, makePreparation, makeZip, utcSeconds } from '../test/fixtures'
import { computeStats, extractBrews } from '../wrapped'
import { loadZip } from '../zipUtils'

describe('extractBrews', () => {
  it('reads a top-level BREWS array', () => {
    expect(extractBrews({ BREWS: [makeBrew(), makeBrew()] })).toHaveLength(2)
  })

  it('reads lowercase and singular brew keys', () => {
    expect(extractBrews({ brews: [makeBrew()] })).toHaveLength(1)
    expect(extractBrews({ Brew: [makeBrew()] })).toHaveLength(1)
  })

  it('reads a numeric-key brew map', () => {
    const data = {
      '0': makeBrew({ config: { uuid: 'w1', unix_timestamp: utcSeconds(2025, 0, 15, 8, 30) } }),
      '1': makeBrew({ config: { uuid: 'w2', unix_timestamp: utcSeconds(2025, 0, 16, 9, 0) } }),
    }

    expect(extractBrews(data)).toHaveLength(2)
  })

  it('reads a bare array of brews', () => {
    expect(extractBrews([makeBrew(), makeBrew()])).toHaveLength(2)
  })

  it('returns no brews for a beans-only export', () => {
    expect(extractBrews({ BEANS: [makeBean()] })).toEqual([])
  })
})

describe('loadZip', () => {
  it('loads the old single-file export shape', async () => {
    const loaded = await loadZip(await makeZip())

    expect(loaded.BREWS).toHaveLength(4)
    expect(loaded.BEANS).toHaveLength(2)
  })

  it('merges brews from numeric-key files with beans from another file', async () => {
    const zip = await makeZip({
      files: {
        'Beanconqueror.json': {
          BEANS: [makeBean()],
          PREPARATION: [makePreparation()],
        },
        'brews.json': {
          '0': makeBrew({ config: { uuid: 'w1', unix_timestamp: utcSeconds(2025, 0, 15, 8, 30) } }),
          '1': makeBrew({ config: { uuid: 'w2', unix_timestamp: utcSeconds(2025, 0, 16, 9, 0) } }),
        },
      },
    })

    const loaded = await loadZip(zip)

    expect(loaded.BREWS).toHaveLength(2)
    expect(loaded.BEANS).toHaveLength(1)
  })

  it('skips malformed JSON files', async () => {
    const zip = await makeZip({
      files: {
        'broken.json': '{ this is not json',
        'Beanconqueror.json': makeExport(),
      },
    })

    const loaded = await loadZip(zip)

    expect(loaded.BREWS).toHaveLength(4)
    expect(loaded.BEANS).toHaveLength(2)
  })
})

describe('bean and preparation UUID resolution', () => {
  it('resolves known bean and method UUIDs to display names', () => {
    const stats = computeStats(makeExport())

    expect(stats.topBeans[0]?.name).toBe('Ethiopia Yirgacheffe')
    expect(stats.topMethods[0]?.name).toBe('V60')
  })

  it('falls back to Unknown bean and Unknown method for missing UUIDs', () => {
    const stats = computeStats(
      makeExport({
        BREWS: [makeBrew({ bean: 'missing-bean', method_of_preparation: 'missing-method' })],
      }),
    )

    expect(stats.topBeans[0]?.name).toBe('Unknown bean')
    expect(stats.topMethods[0]?.name).toBe('Unknown method')
  })

  it('treats the standard method sentinel as Standard', () => {
    const stats = computeStats(
      makeExport({ BREWS: [makeBrew({ method_of_preparation: 'standard' })] }),
    )

    expect(stats.topMethods[0]?.name).toBe('Standard')
  })
})
