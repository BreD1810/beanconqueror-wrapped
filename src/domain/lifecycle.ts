// Bean lifecycle over a period. Classification looks at every brew ever
// recorded (so "new" and "retired" are real first/last brews), while the
// reported freshness and cost cover only brews inside the period.

import type { Bean, ParsedExport } from './types'
import { dayIndex } from './period'
import type { Period } from './period'

export interface BeanCycle {
  name: string
  roaster: string | null
  brews: number
  firstBrew: Date
  lastBrew: Date
  /** lastBrew - firstBrew in days; 0 for a single brew. */
  activeDays: number
}

export interface BeanLifecycle {
  /** Beans whose first-ever brew falls in the period. */
  newBeans: number
  /** Beans with no brew after the period but at least one inside it. */
  retiredBeans: number
  oneAndDone: number
  unopenedBeans: number
  averageActiveDays: number | null
  longestLovedBean: BeanCycle | null
  /** Median days from roast date to brew date; null when no roast dates. */
  freshnessDays: number | null
  cost: { total: number; perCup: number | null; brewsCovered: number } | null
}

interface BeanEntry {
  bean: Bean
  /** Dated brews only, sorted ascending. */
  dates: Date[]
  /** Every brew for the bean, including dateless ones. */
  totalBrews: number
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

function preferredCycle(a: BeanCycle, b: BeanCycle): number {
  if (b.activeDays !== a.activeDays) return b.activeDays - a.activeDays
  if (b.brews !== a.brews) return b.brews - a.brews
  if (a.firstBrew.getTime() !== b.firstBrew.getTime()) {
    return a.firstBrew.getTime() - b.firstBrew.getTime()
  }
  return a.name.localeCompare(b.name)
}

export function computeBeanLifecycle(data: ParsedExport, period: Period): BeanLifecycle {
  const periodStart = dayIndex(period.start)
  const periodEnd = dayIndex(period.end)

  const byBean = new Map<string, BeanEntry>()
  for (const brew of data.brews) {
    if (!brew.bean) continue

    const entry = byBean.get(brew.bean.id) ?? {
      bean: brew.bean,
      dates: [],
      totalBrews: 0,
    }
    entry.totalBrews++
    if (brew.date) entry.dates.push(brew.date)
    byBean.set(brew.bean.id, entry)
  }

  let newBeans = 0
  let retiredBeans = 0
  let oneAndDone = 0
  const periodCycles: BeanCycle[] = []
  const freshness: number[] = []

  let costTotal = 0
  let costCovered = 0

  for (const entry of byBean.values()) {
    if (entry.dates.length === 0) continue

    entry.dates.sort((a, b) => a.getTime() - b.getTime())
    const firstIndex = dayIndex(entry.dates[0])
    const lastIndex = dayIndex(entry.dates[entry.dates.length - 1])
    const indexInPeriod = (index: number) => index >= periodStart && index <= periodEnd
    const hasBrewInPeriod = entry.dates.some((date) => indexInPeriod(dayIndex(date)))
    const hasBrewAfterPeriod = lastIndex > periodEnd

    if (indexInPeriod(firstIndex)) newBeans++
    if (hasBrewInPeriod && !hasBrewAfterPeriod) retiredBeans++
    if (entry.totalBrews === 1 && hasBrewInPeriod) oneAndDone++

    if (!hasBrewInPeriod) continue

    periodCycles.push({
      name: entry.bean.name,
      roaster: entry.bean.roaster,
      brews: entry.totalBrews,
      firstBrew: entry.dates[0],
      lastBrew: entry.dates[entry.dates.length - 1],
      activeDays: entry.dates.length >= 2 ? lastIndex - firstIndex : 0,
    })
  }

  // Unopened beans never appear in any brew, so they are absent from `byBean`.
  let unopenedBeans = 0
  for (const bean of data.beans) {
    if (!bean.addedAt) continue
    const addedIndex = dayIndex(bean.addedAt)
    if (addedIndex < periodStart || addedIndex > periodEnd) continue
    if (!byBean.has(bean.id)) unopenedBeans++
  }

  for (const brew of data.brews) {
    if (!brew.date || !brew.bean) continue
    const brewIndex = dayIndex(brew.date)
    if (brewIndex < periodStart || brewIndex > periodEnd) continue

    const bean = brew.bean
    if (bean.roastedAt) {
      const days = brewIndex - dayIndex(bean.roastedAt)
      // A roast date after the brew is bad data, not a negative freshness.
      if (days >= 0) freshness.push(days)
    }

    // Coverage follows the spec's "has both cost and weight" rule. A brew
    // with an unrecorded dose still counts as covered and contributes 0.
    if (bean.cost !== null && bean.weightGrams !== null) {
      costTotal += (bean.cost / bean.weightGrams) * brew.doseGrams
      costCovered++
    }
  }

  const averageActiveDays =
    periodCycles.length > 0
      ? periodCycles.reduce((sum, cycle) => sum + cycle.activeDays, 0) / periodCycles.length
      : null

  const longestLovedBean =
    periodCycles.length > 0 ? [...periodCycles].sort(preferredCycle)[0] : null

  return {
    newBeans,
    retiredBeans,
    oneAndDone,
    unopenedBeans,
    averageActiveDays,
    longestLovedBean,
    freshnessDays: median(freshness),
    cost:
      costCovered > 0
        ? { total: costTotal, perCup: costTotal / costCovered, brewsCovered: costCovered }
        : null,
  }
}
