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

/** Beanconqueror stores seconds; tolerate millisecond timestamps too. */
function parseTimestamp(value: unknown): Date | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  const date = new Date(value < 1e12 ? value * 1000 : value)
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
