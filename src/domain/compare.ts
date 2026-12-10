// Year-over-year comparison for the stats page. The current and previous
// years use `computeStats`, while method and bean identity needs the raw
// brews (top lists are truncated and roaster names are not ids).

import type { ParsedExport } from './types'
import { computeStats, computeYearCounts } from './stats'

export interface Delta {
  value: number
  previous: number
  change: number
  /** change / previous; null when previous is 0. */
  relative: number | null
}

export interface YearComparison {
  previousYear: number
  /** False when the previous year has no brews (first-year user). */
  hasData: boolean
  brews: Delta
  doseGrams: Delta
  beverageMl: Delta
  distinctBeans: Delta
  distinctRoasters: Delta
  distinctMethods: Delta
  averageRating: { value: number | null; previous: number | null; change: number | null }
  newMethods: string[]
  droppedMethods: string[]
  /** Beans brewed in both years. */
  sharedBeans: number
  brewsByYear: { year: number; brews: number }[]
}

function delta(value: number, previous: number): Delta {
  const change = value - previous
  return {
    value,
    previous,
    change,
    relative: previous === 0 ? null : change / previous,
  }
}

function methodsInYear(data: ParsedExport, year: number): Set<string> {
  const methods = new Set<string>()
  for (const brew of data.brews) {
    if (brew.date?.getFullYear() === year) methods.add(brew.method)
  }
  return methods
}

function beansInYear(data: ParsedExport, year: number): Set<string> {
  const beans = new Set<string>()
  for (const brew of data.brews) {
    if (brew.bean && brew.date?.getFullYear() === year) beans.add(brew.bean.id)
  }
  return beans
}

function difference(values: Set<string>, excluded: Set<string>): string[] {
  return [...values].filter((value) => !excluded.has(value)).sort((a, b) => a.localeCompare(b))
}

/** null for all-time: there is no previous period to compare against. */
export function computeComparison(
  data: ParsedExport,
  year: number | null,
): YearComparison | null {
  if (year === null) return null

  const previousYear = year - 1
  const current = computeStats(data, year)
  const previous = computeStats(data, previousYear)

  const currentMethods = methodsInYear(data, year)
  const previousMethods = methodsInYear(data, previousYear)
  const currentBeans = beansInYear(data, year)
  const previousBeans = beansInYear(data, previousYear)

  let sharedBeans = 0
  for (const id of currentBeans) {
    if (previousBeans.has(id)) sharedBeans++
  }

  const value = current.averageRating
  const previousRating = previous.averageRating

  return {
    previousYear,
    hasData: previous.totalBrews > 0,
    brews: delta(current.totalBrews, previous.totalBrews),
    doseGrams: delta(current.totalDoseGrams, previous.totalDoseGrams),
    beverageMl: delta(current.totalBeverageMl, previous.totalBeverageMl),
    distinctBeans: delta(current.distinctBeans, previous.distinctBeans),
    distinctRoasters: delta(current.distinctRoasters, previous.distinctRoasters),
    distinctMethods: delta(current.distinctMethods, previous.distinctMethods),
    averageRating: {
      value,
      previous: previousRating,
      change: value !== null && previousRating !== null ? value - previousRating : null,
    },
    newMethods: difference(currentMethods, previousMethods),
    droppedMethods: difference(previousMethods, currentMethods),
    sharedBeans,
    brewsByYear: computeYearCounts(data),
  }
}
