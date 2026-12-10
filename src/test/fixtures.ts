// Canonical Beanconqueror fixtures shared by the test suite.
//
// These mirror the shape of a real export closely enough to exercise the
// parser and stats code, and every factory accepts overrides so individual
// tests can vary one field without restating the whole record. Timestamps use
// local-time constructors so grouping tests are deterministic in any timezone.

import type { BCBean, BCBrew, BCPreparation, BeanconquerorExport } from '../domain/types'

/** Unix seconds for a local date, matching how stats groups timestamps. */
export function localSeconds(
  year: number,
  monthIndex: number,
  day: number,
  hour = 0,
  minute = 0,
): number {
  return Math.floor(new Date(year, monthIndex, day, hour, minute).getTime() / 1000)
}

/** Arbitrary positive seconds timestamp used for records that need one. */
const FIXED_TIMESTAMP = localSeconds(2024, 0, 1)

export function makeBean(overrides: Partial<BCBean> = {}): BCBean {
  return {
    name: 'Ethiopia Yirgacheffe',
    roaster: 'Roasty Co',
    cost: 20,
    weight: 250,
    roastingDate: '2024-12-20',
    ...overrides,
    config: { uuid: 'bean-1', unix_timestamp: FIXED_TIMESTAMP, ...overrides.config },
  }
}

export function makePreparation(overrides: Partial<BCPreparation> = {}): BCPreparation {
  return {
    name: 'V60',
    ...overrides,
    config: { uuid: 'prep-1', unix_timestamp: FIXED_TIMESTAMP, ...overrides.config },
  }
}

export function makeBrew(overrides: Partial<BCBrew> = {}): BCBrew {
  return {
    bean: 'bean-1',
    bean_weight_in: 18,
    brew_quantity: 0,
    brew_beverage_quantity: 250,
    brew_beverage_quantity_type: 'GR',
    rating: 4,
    method_of_preparation: 'prep-1',
    ...overrides,
    config: {
      uuid: 'brew-1',
      unix_timestamp: localSeconds(2025, 0, 15, 8, 30),
      ...overrides.config,
    },
  }
}

/**
 * Minimal export: two beans, one method, three 2025 brews and one 2024 brew.
 *
 * Dose: 18 + 20 + 18 + 16 = 72 g (56 g in 2025).
 * Beverage: 250 + 300 = 550 ml (w1 falls back to `brew_beverage_quantity`).
 */
export function makeExport(overrides: Partial<BeanconquerorExport> = {}): BeanconquerorExport {
  return {
    BEANS: [
      makeBean(),
      makeBean({ name: 'Brazil Natural', config: { uuid: 'bean-2' } }),
    ],
    PREPARATION: [makePreparation()],
    BREWS: [
      makeBrew(),
      makeBrew({
        bean: 'bean-2',
        bean_weight_in: 20,
        brew_quantity: 300,
        brew_quantity_type: 'GR',
        brew_beverage_quantity: 0,
        rating: 5,
        config: { uuid: 'brew-2', unix_timestamp: localSeconds(2025, 5, 2, 15, 0) },
      }),
      makeBrew({
        bean_weight_in: undefined,
        grind_weight: 18,
        brew_beverage_quantity: 0,
        rating: undefined,
        method_of_preparation: undefined,
        config: { uuid: 'brew-3', unix_timestamp: localSeconds(2025, 5, 20, 9, 10) },
      }),
      makeBrew({
        bean_weight_in: 16,
        brew_quantity: 0,
        brew_beverage_quantity: 0,
        rating: undefined,
        method_of_preparation: undefined,
        config: { uuid: 'brew-4', unix_timestamp: localSeconds(2024, 2, 10, 18, 0) },
      }),
    ],
    ...overrides,
  }
}

export interface MakeZipOptions {
  /** Map of path -> parsed JSON value (or a raw string for malformed input). */
  files?: Record<string, unknown>
  name?: string
}

/** Build an in-memory ZIP `File`, defaulting to a single canonical export. */
export async function makeZip({
  files = { 'Beanconqueror.json': makeExport() },
  name = 'Beanconqueror.zip',
}: MakeZipOptions = {}): Promise<File> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()

  for (const [path, content] of Object.entries(files)) {
    zip.file(path, typeof content === 'string' ? content : JSON.stringify(content))
  }

  const buffer = await zip.generateAsync({ type: 'arraybuffer' })
  return new File([buffer], name, { type: 'application/zip' })
}
