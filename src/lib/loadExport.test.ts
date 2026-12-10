import { describe, expect, it } from 'vitest'
import {
  localSeconds,
  makeBean,
  makeBrew,
  makeExport,
  makePreparation,
  makeZip,
} from '../test/fixtures'
import { loadExport } from './loadExport'
import { readZip } from './readZip'

describe('readZip', () => {
  it('reads JSON entries and ignores other archive files', async () => {
    const zip = await makeZip({
      files: {
        'a.json': { BREWS: [] },
        'b.json': { BEANS: [] },
        'notes.txt': 'not an export',
      },
    })

    expect(Object.keys(await readZip(zip)).sort()).toEqual(['a.json', 'b.json'])
  })

  it('skips malformed JSON entries', async () => {
    const zip = await makeZip({
      files: {
        'broken.json': '{ this is not json',
        'Beanconqueror.json': makeExport(),
      },
    })

    const files = await readZip(zip)

    expect(files).not.toHaveProperty('broken.json')
    expect(files).toHaveProperty('Beanconqueror.json')
  })
})

describe('loadExport', () => {
  it('resolves preparation names from a multi-file numeric-key zip', async () => {
    const zip = await makeZip({
      files: {
        'Beanconqueror.json': {
          BEANS: [makeBean()],
          PREPARATION: [makePreparation()],
        },
        'brews.json': {
          '0': makeBrew({
            config: { uuid: 'brew-a', unix_timestamp: localSeconds(2025, 0, 15, 8, 30) },
          }),
          '1': makeBrew({
            config: { uuid: 'brew-b', unix_timestamp: localSeconds(2025, 0, 16, 9, 0) },
          }),
        },
      },
    })

    const data = await loadExport(zip)

    expect(data.brews).toHaveLength(2)
    expect(data.brews.map((brew) => brew.method)).toEqual(['V60', 'V60'])
  })

  it('merges duplicate beans by uuid instead of duplicating them', async () => {
    const zip = await makeZip({
      files: {
        'beans-a.json': { BEANS: [makeBean({ name: undefined })] },
        'beans-b.json': { BEANS: [makeBean({ roaster: undefined })] },
      },
    })

    const data = await loadExport(zip)

    expect(data.beans).toHaveLength(1)
    expect(data.beans[0]).toMatchObject({
      name: 'Ethiopia Yirgacheffe',
      roaster: 'Roasty Co',
    })
  })

  it('deduplicates brews that appear in multiple files', async () => {
    const zip = await makeZip({
      files: {
        'Beanconqueror.json': { BREWS: [makeBrew()] },
        'brews.json': { '0': makeBrew() },
      },
    })

    expect((await loadExport(zip)).brews).toHaveLength(1)
  })

  it('skips malformed files and entries', async () => {
    const zip = await makeZip({
      files: {
        'broken.json': '{ this is not json',
        'mixed.json': {
          BEANS: [null, 42, makeBean()],
          BREWS: [null, 'nope', makeBrew()],
        },
      },
    })

    const data = await loadExport(zip)

    expect(data.beans).toHaveLength(1)
    expect(data.brews).toHaveLength(1)
  })
})
