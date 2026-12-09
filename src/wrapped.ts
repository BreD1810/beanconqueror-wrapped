// Types + stats for Beanconqueror JSON exports.
//
// Beanconqueror exports (Settings -> full export) are a flat object keyed by
// storage name, e.g. { "BEANS": [ {config:{uuid,unix_timestamp}, name, ...}, ... ],
//                      "BREWS": [...], "PREPARATION": [...], ... }

export interface BCConfig {
  uuid?: string
  unix_timestamp?: number
}

export interface BCBean {
  config?: BCConfig
  name?: string
  roaster?: string
  cost?: number
  weight?: number
  rating?: number
  buyDate?: string
  roastingDate?: string
}

export interface BCBrew {
  config?: BCConfig
  bean?: string // bean uuid, 'standard' for house blend / unknown
  grind_size?: string
  grind_weight?: number // dose/ground coffee weight; the only dose field in older exports
  bean_weight_in?: number // dose used for retention tracking; often null in exports
  brew_quantity?: number // target output
  brew_quantity_type?: string // 'GR'/'ML' or lowercase 'gr'/'ml'
  brew_beverage_quantity?: number // measured output weight
  brew_beverage_quantity_type?: string
  method_of_preparation?: string // preparation uuid
  water?: string // water uuid
  brew_time?: number
  brew_temperature?: number
  rating?: number // user-configurable scale (0-5, 0-9 or 0-100); -1 = unrated
  tds?: number
  note?: string
}

export interface BCPreparation {
  config?: BCConfig
  name?: string
}

export interface BeanconquerorExport {
  BEANS?: unknown[]
  BREWS?: unknown[]
  PREPARATION?: unknown[]
  [key: string]: unknown
}

export interface BrewStats {
  totalBrews: number
  totalDoseGrams: number
  totalBeverageMl: number
  avgRating: { value: number; scale: number } | null
  distinctBeans: number
  distinctRoasters: number
  distinctMethods: number
  topBeans: { name: string; brews: number; grams: number }[]
  topMethods: { name: string; brews: number }[]
  peakMonth: { label: string; brews: number } | null
  monthlyCounts: { label: string; brews: number }[]
  weekdayCounts: number[] // index 0 = Sunday
  hoursCounts: number[] // index 0 = midnight
  year: number | 'All time'
}

const EMPTY_BREW_STATS: BrewStats = {
  totalBrews: 0,
  totalDoseGrams: 0,
  totalBeverageMl: 0,
  avgRating: null,
  distinctBeans: 0,
  distinctRoasters: 0,
  distinctMethods: 0,
  topBeans: [],
  topMethods: [],
  peakMonth: null,
  monthlyCounts: [],
  weekdayCounts: [0, 0, 0, 0, 0, 0, 0],
  hoursCounts: Array.from({ length: 24 }, () => 0),
  year: new Date().getFullYear(),
}

/**
 * Extract the brew list from any plausible export shape, tolerating variants.
 */
export function extractBrews(data: unknown): BCBrew[] {
  if (Array.isArray(data)) return data as BCBrew[]
  
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>

    // Format A: BREWS array key (old format)
    for (const key of ['BREWS', 'brews', 'Brew']) {
      const v = obj[key]
      if (Array.isArray(v)) return v as BCBrew[]
    }

    // Format B: Numeric-key format where each value is a single brew object
    // This happens when all top-level keys are numbers ("0", "1", etc.)
    const numericKeys = Object.keys(obj).filter(k => /^\d+$/.test(k))
    if (numericKeys.length > 0) {
      // SAFETY: Numeric-key format guarantees each value is a brew object, not an array.
      const result: BCBrew[] = []
      for (const k of numericKeys) {
        const v = obj[k]
        if (v && typeof v === 'object') {
          result.push(v as BCBrew) // SAFETY: each value in numeric-key export is a brew object
        }
      }
      return result
    }

    // Format C: Flat object where each value is a brew (fall back to first array-valued key)
    for (const [key, v] of Object.entries(obj)) {
      if (/brew/i.test(key) && Array.isArray(v)) return v as BCBrew[]
    }

    // Fall back: look for any BEANS key (old Beanconqueror.json shape)
    // If present but no BREWS, return empty — beans-only won't be used by stats
    if (!('BEANS' in obj)) return []
  }
  
  return []
}

function extractCollection(data: unknown, key: string): unknown[] {
  if (Array.isArray(data)) return []
  if (data && typeof data === 'object') {
    const v = (data as Record<string, unknown>)[key]
    if (Array.isArray(v)) return v
  }
  return []
}

function brewTimestamp(brew: BCBrew): Date | null {
  const ts = brew.config?.unix_timestamp
  if (typeof ts === 'number' && ts > 0) {
    // Beanconqueror stores seconds
    const d = new Date(ts < 1e12 ? ts * 1000 : ts)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

function qtyToMl(qty: number, type?: string): number {
  // Beanconqueror exports use both 'GR'/'ML' and lowercase 'gr'/'ml'
  const t = typeof type === 'string' ? type.toUpperCase() : undefined
  if (t === 'GR') return qty // 1 g of coffee ≈ 1 ml of brewed coffee
  if (t === undefined || t === 'ML') return qty
  return qty
}

/**
 * Ratings use a user-configurable scale (Beanconqueror settings: 5, 9 or 100
 * max) and one user may switch scales over time, so normalize each brew
 * independently: a rating above 10 can only come from the 100-scale.
 */
function normalizeRating(rating: number): number {
  return rating > 10 ? (rating / 100) * 5 : rating
}

/** Resolve the display name for a bean uuid from the beans collection. */
function makeBeanNameResolver(data: unknown): (uuid: string | undefined) => string {
  const beans = extractCollection(data, 'BEANS') as BCBean[]
  const byUuid = new Map<string, string>()
  for (const bean of beans) {
    const uuid = bean.config?.uuid
    if (uuid && bean.name) byUuid.set(uuid, bean.name)
  }
  return (uuid?: string) => {
    if (!uuid || uuid === 'standard') return 'House blend'
    return byUuid.get(uuid) ?? 'Unknown bean'
  }
}

function makePrepNameResolver(data: unknown): (uuid: string | undefined) => string {
  const preps = extractCollection(data, 'PREPARATION') as BCPreparation[]
  const byUuid = new Map<string, string>()
  for (const prep of preps) {
    const uuid = prep.config?.uuid
    if (uuid && prep.name) byUuid.set(uuid, prep.name)
  }
  return (uuid?: string) => {
    if (!uuid || uuid === 'standard') return 'Standard'
    return byUuid.get(uuid) ?? 'Unknown method'
  }
}

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

/**
 * Compute year-in-review stats from a parsed Beanconqueror export.
 * If `year` is provided, only brews from that year are counted;
 * otherwise all brews are counted.
 */
export function computeStats(data: unknown, year?: number): BrewStats {
  const brews = extractBrews(data)
  if (brews.length === 0) return { ...EMPTY_BREW_STATS, year: year ?? EMPTY_BREW_STATS.year }

  const beanName = makeBeanNameResolver(data)
  const methodName = makePrepNameResolver(data)

  let totalBrews = 0
  let totalDoseGrams = 0
  let totalBeverageMl = 0
  let ratingSum = 0
  let ratingCount = 0
  const beansUsed = new Map<string, number>()
  const beanGrams = new Map<string, number>()
  const roasters = new Set<string>()
  const methods = new Map<string, number>()
  const monthly = Array.from({ length: 12 }, () => 0)
  const weekday = [0, 0, 0, 0, 0, 0, 0]
  const hours = Array.from({ length: 24 }, () => 0)

  const beans = extractCollection(data, 'BEANS') as BCBean[]
  const roasterByBeanUuid = new Map<string, string>()
  for (const bean of beans) {
    if (bean.config?.uuid && bean.roaster) roasterByBeanUuid.set(bean.config.uuid, bean.roaster)
  }

  for (const brew of brews) {
    const date = brewTimestamp(brew)
    if (year !== undefined && date && date.getUTCFullYear() !== year) continue

    totalBrews++
    if (date) {
      monthly[date.getUTCMonth()]++
      weekday[date.getUTCDay()]++
      hours[date.getUTCHours()]++
    }
    const dose =
      typeof brew.bean_weight_in === 'number' && brew.bean_weight_in > 0
        ? brew.bean_weight_in
        : typeof brew.grind_weight === 'number' && brew.grind_weight > 0
          ? brew.grind_weight
          : 0
    if (dose > 0) {
      totalDoseGrams += dose
    }
    const beverageQty =
      typeof brew.brew_quantity === 'number' && brew.brew_quantity > 0
        ? brew.brew_quantity
        : typeof brew.brew_beverage_quantity === 'number' && brew.brew_beverage_quantity > 0
          ? brew.brew_beverage_quantity
          : 0
    if (beverageQty > 0) {
      totalBeverageMl += qtyToMl(
        beverageQty,
        typeof brew.brew_quantity === 'number' && brew.brew_quantity > 0
          ? brew.brew_quantity_type
          : brew.brew_beverage_quantity_type,
      )
    }
    if (typeof brew.rating === 'number' && brew.rating > 0) {
      ratingSum += normalizeRating(brew.rating)
      ratingCount++
    }
    if (brew.bean && brew.bean !== 'standard') {
      const name = beanName(brew.bean)
      beansUsed.set(name, (beansUsed.get(name) ?? 0) + 1)
      if (dose > 0) beanGrams.set(name, (beanGrams.get(name) ?? 0) + dose)
      const roaster = roasterByBeanUuid.get(brew.bean)
      if (roaster) roasters.add(roaster)
    }
    const method = methodName(brew.method_of_preparation)
    methods.set(method, (methods.get(method) ?? 0) + 1)
  }

  if (totalBrews === 0) {
    return { ...EMPTY_BREW_STATS, year: year ?? EMPTY_BREW_STATS.year }
  }

  const topBeans = [...beansUsed.entries()]
    .map(([name, count]) => ({ name, brews: count, grams: beanGrams.get(name) ?? 0 }))
    .sort((a, b) => b.brews - a.brews)
    .slice(0, 5)

  const topMethods = [...methods.entries()]
    .map(([name, count]) => ({ name, brews: count }))
    .sort((a, b) => b.brews - a.brews)
    .slice(0, 5)

  const monthlyCounts = MONTH_LABELS.map((label, i) => ({ label, brews: monthly[i] }))
  const peakMonth = monthlyCounts.reduce(
    (best, cur) => (cur.brews > best.brews ? cur : best),
    monthlyCounts[0]!,
  )

  return {
    totalBrews,
    totalDoseGrams: Math.round(totalDoseGrams),
    totalBeverageMl: Math.round(totalBeverageMl),
    avgRating: ratingCount > 0 ? { value: ratingSum / ratingCount, scale: 5 } : null,
    distinctBeans: beansUsed.size,
    distinctRoasters: roasters.size,
    distinctMethods: methods.size,
    topBeans,
    topMethods,
    peakMonth,
    monthlyCounts,
    weekdayCounts: weekday,
    hoursCounts: hours,
    year: year ?? 'All time',
  }
}
