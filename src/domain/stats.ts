// Pure stats over a normalized export. Grouping uses local-time getters so
// "8am" and "Wednesday" match the clock the brewer actually saw.

import type { BrewStats, ParsedExport, RankedItem } from './types'

const TOP_LIMIT = 5

function emptyStats(): BrewStats {
  return {
    totalBrews: 0,
    totalDoseGrams: 0,
    totalBeverageMl: 0,
    averageRating: null,
    distinctBeans: 0,
    distinctRoasters: 0,
    distinctMethods: 0,
    topBeans: [],
    topRoasters: [],
    topMethods: [],
    brewsByMonth: Array.from({ length: 12 }, () => 0),
    brewsByWeekday: Array.from({ length: 7 }, () => 0),
    brewsByHour: Array.from({ length: 24 }, () => 0),
  }
}

/** Index of the first maximum; -1 for an empty array. */
export function indexOfMax(values: number[]): number {
  if (values.length === 0) return -1
  let best = 0
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[best]) best = i
  }
  return best
}

/**
 * Brew counts for every year between the first and last brew, ascending.
 * Zero years are included so a sparkline keeps its timeline context; bean
 * purchase years are excluded because they have no brews.
 */
export function computeYearCounts(data: ParsedExport): { year: number; brews: number }[] {
  const counts = new Map<number, number>()
  for (const brew of data.brews) {
    if (!brew.date) continue
    const year = brew.date.getFullYear()
    counts.set(year, (counts.get(year) ?? 0) + 1)
  }
  if (counts.size === 0) return []

  let first = Number.POSITIVE_INFINITY
  let last = Number.NEGATIVE_INFINITY
  for (const year of counts.keys()) {
    if (year < first) first = year
    if (year > last) last = year
  }

  const result: { year: number; brews: number }[] = []
  for (let year = first; year <= last; year++) {
    result.push({ year, brews: counts.get(year) ?? 0 })
  }
  return result
}

/** Years present in the export, newest first. Includes bean purchase years. */
export function collectYears(data: ParsedExport): number[] {
  const years = new Set<number>()
  for (const brew of data.brews) {
    if (brew.date) years.add(brew.date.getFullYear())
  }
  for (const bean of data.beans) {
    if (bean.addedAt) years.add(bean.addedAt.getFullYear())
  }
  return [...years].sort((a, b) => b - a)
}

function increment(counts: Map<string, RankedItem>, key: string, name: string): void {
  const existing = counts.get(key)
  if (existing) {
    existing.brews++
    return
  }
  counts.set(key, { name, brews: 1 })
}

function topCounts(counts: Map<string, RankedItem>): RankedItem[] {
  return [...counts.values()]
    .sort((a, b) => b.brews - a.brews || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .slice(0, TOP_LIMIT)
}

/**
 * Compute year-in-review stats. When `year` is given, only brews with a
 * timestamp in that local year count; dateless brews belong to no year.
 */
export function computeStats(data: ParsedExport, year?: number): BrewStats {
  const stats = emptyStats()
  const beans = new Map<string, RankedItem>()
  const roasters = new Map<string, RankedItem>()
  const methods = new Map<string, RankedItem>()

  let doseTotal = 0
  let beverageTotal = 0
  let ratingSum = 0
  let ratingCount = 0

  for (const brew of data.brews) {
    if (year !== undefined && (!brew.date || brew.date.getFullYear() !== year)) continue

    stats.totalBrews++
    doseTotal += brew.doseGrams
    beverageTotal += brew.beverageMl

    if (brew.rating !== null) {
      ratingSum += brew.rating
      ratingCount++
    }

    if (brew.date) {
      stats.brewsByMonth[brew.date.getMonth()]++
      stats.brewsByWeekday[brew.date.getDay()]++
      stats.brewsByHour[brew.date.getHours()]++
    }

    if (brew.bean) {
      increment(beans, brew.bean.id, brew.bean.name)
      if (brew.bean.roaster) increment(roasters, brew.bean.roaster, brew.bean.roaster)
    }

    increment(methods, brew.method, brew.method)
  }

  stats.totalDoseGrams = Math.round(doseTotal)
  stats.totalBeverageMl = Math.round(beverageTotal)
  stats.averageRating = ratingCount > 0 ? ratingSum / ratingCount : null
  stats.distinctBeans = beans.size
  stats.distinctRoasters = roasters.size
  stats.distinctMethods = methods.size
  stats.topBeans = topCounts(beans)
  stats.topRoasters = topCounts(roasters)
  stats.topMethods = topCounts(methods)

  return stats
}
