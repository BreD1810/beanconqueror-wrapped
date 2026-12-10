import { describe, expect, it } from 'vitest'
import { loadZip } from './zipUtils'
import { localSeconds, makeBean, makeBrew, makeExport, makePreparation, makeZip } from './test/fixtures'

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
          '0': makeBrew({ config: { uuid: 'w1', unix_timestamp: localSeconds(2025, 0, 15, 8, 30) } }),
          '1': makeBrew({ config: { uuid: 'w2', unix_timestamp: localSeconds(2025, 0, 16, 9, 0) } }),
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
