// Raw export -> normalized model. All Beanconqueror leniency lives here:
// shape variants, timestamp units, missing fields, rating scales, and uuid
// resolution. Stats and components can trust the result.

import type { Bean, Brew, ParsedExport } from './types'

const HOUSE_BLEND = 'standard'
const UNKNOWN_BEAN = 'Unknown bean'
const UNKNOWN_METHOD = 'Unknown method'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function positiveNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function positiveNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

/** Beanconqueror stores seconds; tolerate millisecond timestamps too. */
function parseTimestamp(value: unknown): Date | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  const date = new Date(value < 1e12 ? value * 1000 : value)
  return Number.isNaN(date.getTime()) ? null : date
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_DATETIME =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})?$/

/**
 * Beanconqueror stores roast and buy dates as strings rather than
 * `config.unix_timestamp`. Accept ISO datetimes, date-only strings, and epoch
 * numbers in either unit; reject everything else instead of guessing.
 */
function parseDateString(value: unknown): Date | null {
  if (typeof value === 'number') return parseTimestamp(value)
  if (typeof value !== 'string') return null

  const trimmed = value.trim()
  if (!trimmed) return null

  const dateOnly = DATE_ONLY.exec(trimmed)
  if (dateOnly) {
    const year = Number(dateOnly[1])
    const month = Number(dateOnly[2]) - 1
    const day = Number(dateOnly[3])
    const date = new Date(year, month, day)
    // Date rolls invalid days over (2025-02-31 -> March); treat those as junk.
    const valid =
      date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    return valid ? date : null
  }

  if (!ISO_DATETIME.test(trimmed)) return null
  const date = new Date(trimmed.includes(' ') ? trimmed.replace(' ', 'T') : trimmed)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Ratings come from a user-configurable scale (5, 9 or 100 max) and a user may
 * switch scales between years. Ignore the -1 "unrated" sentinel; anything
 * above 10 can only come from a 0-100 scale, so divide it by 10.
 */
function normalizeRating(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  return value > 10 ? value / 10 : value
}

/**
 * `bean_weight_in` is the tracked dose but is null on every brew in real v8
 * exports; `grind_weight` is where users actually recorded the dose.
 */
function parseDose(record: Record<string, unknown>): number {
  const tracked = positiveNumber(record.bean_weight_in)
  return tracked > 0 ? tracked : positiveNumber(record.grind_weight)
}

/** `brew_quantity` is often 0, with the measured output in `brew_beverage_quantity`. */
function parseBeverage(record: Record<string, unknown>): number {
  const target = positiveNumber(record.brew_quantity)
  return target > 0 ? target : positiveNumber(record.brew_beverage_quantity)
}

function extractCollection(raw: unknown, keys: string[]): unknown[] {
  if (!isRecord(raw)) return []
  for (const key of keys) {
    const value = raw[key]
    if (Array.isArray(value)) return value
  }
  return []
}

/** Brew collections appear as BREWS arrays, bare arrays, or numeric-key maps. */
function extractBrews(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (!isRecord(raw)) return []

  for (const key of ['BREWS', 'brews', 'Brew']) {
    const value = raw[key]
    if (Array.isArray(value)) return value
  }

  const numericKeys = Object.keys(raw).filter((key) => /^\d+$/.test(key))
  if (numericKeys.length > 0) {
    return numericKeys.map((key) => raw[key])
  }

  for (const [key, value] of Object.entries(raw)) {
    if (/brew/i.test(key) && Array.isArray(value)) return value
  }

  return []
}

function parseBean(value: unknown): Bean | null {
  if (!isRecord(value)) return null

  const config = isRecord(value.config) ? value.config : {}
  const id = asString(config.uuid)
  const name = asString(value.name)
  if (!id && !name) return null

  const roaster = asString(value.roaster)?.trim()

  return {
    id: id ?? '',
    name: name ?? UNKNOWN_BEAN,
    roaster: roaster ? roaster : null,
    addedAt: parseTimestamp(config.unix_timestamp),
    cost: positiveNumberOrNull(value.cost),
    weightGrams: positiveNumberOrNull(value.weight),
    roastedAt: parseDateString(value.roastingDate),
  }
}

/** Resolve beans by uuid, preferring a record that actually has a name. */
function indexBeans(beans: Bean[]): Map<string, Bean> {
  const byId = new Map<string, Bean>()
  for (const bean of beans) {
    if (!bean.id) continue
    const existing = byId.get(bean.id)
    if (!existing || (existing.name === UNKNOWN_BEAN && bean.name !== UNKNOWN_BEAN)) {
      byId.set(bean.id, bean)
    }
  }
  return byId
}

function indexMethods(raw: unknown): Map<string, string> {
  const byId = new Map<string, string>()
  for (const value of extractCollection(raw, ['PREPARATION', 'preparations', 'PREPARATIONS'])) {
    if (!isRecord(value)) continue
    const config = isRecord(value.config) ? value.config : {}
    const id = asString(config.uuid)
    const name = asString(value.name)
    if (id && name) byId.set(id, name)
  }
  return byId
}

function resolveBean(uuid: string | undefined, beans: Map<string, Bean>): Bean | null {
  if (!uuid || uuid === HOUSE_BLEND) return null
  return (
    beans.get(uuid) ?? {
      id: uuid,
      name: UNKNOWN_BEAN,
      roaster: null,
      addedAt: null,
      cost: null,
      weightGrams: null,
      roastedAt: null,
    }
  )
}

function resolveMethod(uuid: string | undefined, methods: Map<string, string>): string {
  if (!uuid || uuid === HOUSE_BLEND) return 'Standard'
  return methods.get(uuid) ?? UNKNOWN_METHOD
}

function parseBrew(
  record: Record<string, unknown>,
  beans: Map<string, Bean>,
  methods: Map<string, string>,
): Brew {
  const config = isRecord(record.config) ? record.config : {}

  return {
    date: parseTimestamp(config.unix_timestamp),
    doseGrams: parseDose(record),
    beverageMl: parseBeverage(record),
    rating: normalizeRating(record.rating),
    bean: resolveBean(asString(record.bean), beans),
    method: resolveMethod(asString(record.method_of_preparation), methods),
  }
}

export function parseExport(raw: unknown): ParsedExport {
  const beans: Bean[] = []
  for (const value of extractCollection(raw, ['BEANS', 'beans'])) {
    const bean = parseBean(value)
    if (bean) beans.push(bean)
  }

  const beansById = indexBeans(beans)
  const methodsById = indexMethods(raw)

  const brews: Brew[] = []
  for (const value of extractBrews(raw)) {
    if (isRecord(value)) brews.push(parseBrew(value, beansById, methodsById))
  }

  return { brews, beans }
}

type RawRecord = Record<string, unknown>

const COLLECTION_ALIASES: Record<string, string> = {
  bean: 'BEANS',
  beans: 'BEANS',
  brew: 'BREWS',
  brews: 'BREWS',
  preparation: 'PREPARATION',
  preparations: 'PREPARATION',
  mill: 'MILL',
  mills: 'MILL',
  water: 'WATER',
}

function collectionName(key: string): string {
  return COLLECTION_ALIASES[key.toLowerCase()] ?? key.toUpperCase()
}

function recordUuid(value: RawRecord): string | null {
  const config = isRecord(value.config) ? value.config : {}
  return asString(config.uuid) ?? null
}

/** Fill gaps in `base` from `incoming` without overwriting recorded values. */
function mergeRecords(base: RawRecord, incoming: RawRecord): RawRecord {
  const merged = { ...base }
  for (const [key, value] of Object.entries(incoming)) {
    const current = merged[key]
    if (current === undefined || current === null || current === '') {
      merged[key] = value
    } else if (isRecord(current) && isRecord(value)) {
      merged[key] = mergeRecords(current, value)
    }
  }
  return merged
}

/**
 * Merge a ZIP's JSON files into one synthetic export.
 *
 * Old exports keep `BEANS`/`BREWS`/`PREPARATION` arrays in a single file; newer
 * exports spread collections across files and store brews under numeric keys.
 * The same entity can appear in more than one file, so every collection is
 * deduplicated by `config.uuid` while keeping the richest version of a record.
 */
export function mergeExportFiles(files: Record<string, unknown>): unknown {
  const collections: Record<string, RawRecord[]> = {}
  const seen = new Map<string, Map<string, number>>()

  function add(name: string, item: unknown): void {
    if (!isRecord(item)) return

    const items = (collections[name] ??= [])
    const byUuid = seen.get(name) ?? new Map<string, number>()
    seen.set(name, byUuid)

    const uuid = recordUuid(item)
    const index = uuid ? byUuid.get(uuid) : undefined
    if (uuid && index !== undefined) {
      items[index] = mergeRecords(items[index], item)
      return
    }
    if (uuid) byUuid.set(uuid, items.length)
    items.push(item)
  }

  for (const file of Object.values(files)) {
    if (Array.isArray(file)) {
      // A bare array file is a brew list; collection files are keyed objects.
      for (const item of file) add('BREWS', item)
      continue
    }
    if (!isRecord(file)) continue

    for (const [key, value] of Object.entries(file)) {
      if (/^\d+$/.test(key)) {
        // Newer multi-file exports put one brew under each numeric key.
        add('BREWS', value)
      } else if (Array.isArray(value)) {
        for (const item of value) add(collectionName(key), item)
      }
    }
  }

  return collections
}
