// Streak and consistency stats over one period. All arithmetic uses
// `dayIndex` so DST transitions never add or remove a fake day.

import type { Brew } from './types'
import { dayIndex } from './period'
import type { Period } from './period'

export interface StreakStats {
  brewedDays: number
  daysInPeriod: number
  /** brewedDays / daysInPeriod, 0-1. */
  consistency: number
  longestStreak: number
  longestStreakStart: Date | null
  longestStreakEnd: Date | null
  longestGap: number
  longestGapStart: Date | null
  longestGapEnd: Date | null
  mostBrewsInADay: number
  mostBrewsDate: Date | null
}

/** Rebuild a local midnight date from a `dayIndex` value. */
function dateFromDayIndex(index: number): Date {
  const utc = new Date(index * 86_400_000)
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
}

interface Gap {
  days: number
  start: number
  end: number
}

/** Track the largest gap, keeping the earliest when two gaps tie. */
function longestOf(gaps: Gap[]): Gap | null {
  let best: Gap | null = null
  for (const gap of gaps) {
    if (gap.days > 0 && (!best || gap.days > best.days)) best = gap
  }
  return best
}

export function computeStreaks(brews: Brew[], period: Period): StreakStats {
  const periodStart = dayIndex(period.start)
  const periodEnd = dayIndex(period.end)
  const daysInPeriod = Math.max(0, periodEnd - periodStart + 1)

  const brewsByDay = new Map<number, number>()
  for (const brew of brews) {
    if (!brew.date) continue
    const index = dayIndex(brew.date)
    if (index < periodStart || index > periodEnd) continue
    brewsByDay.set(index, (brewsByDay.get(index) ?? 0) + 1)
  }

  const days = [...brewsByDay.keys()].sort((a, b) => a - b)
  const brewedDays = days.length

  let longestStreak = 0
  let longestStreakStart: number | null = null
  let longestStreakEnd: number | null = null

  if (brewedDays > 0) {
    let runStart = days[0]
    let runLength = 1

    for (let i = 1; i <= days.length; i++) {
      const continues = i < days.length && days[i] === days[i - 1] + 1
      if (continues) {
        runLength++
        continue
      }

      if (runLength > longestStreak) {
        longestStreak = runLength
        longestStreakStart = runStart
        longestStreakEnd = days[i - 1]
      }

      if (i < days.length) {
        runStart = days[i]
        runLength = 1
      }
    }
  }

  const gaps: Gap[] = []
  if (brewedDays === 0) {
    if (daysInPeriod > 0) {
      gaps.push({ days: daysInPeriod, start: periodStart, end: periodEnd })
    }
  } else {
    // The dry spell at each edge belongs to the period, so a past year does
    // not count days after December 31.
    gaps.push({ days: days[0] - periodStart, start: periodStart, end: days[0] - 1 })
    for (let i = 1; i < days.length; i++) {
      gaps.push({ days: days[i] - days[i - 1] - 1, start: days[i - 1] + 1, end: days[i] - 1 })
    }
    gaps.push({
      days: periodEnd - days[days.length - 1],
      start: days[days.length - 1] + 1,
      end: periodEnd,
    })
  }

  const longestGap = longestOf(gaps)

  let mostBrewsInADay = 0
  let mostBrewsDay: number | null = null
  for (const day of days) {
    const count = brewsByDay.get(day) ?? 0
    if (count > mostBrewsInADay) {
      mostBrewsInADay = count
      mostBrewsDay = day
    }
  }

  return {
    brewedDays,
    daysInPeriod,
    consistency: daysInPeriod > 0 ? brewedDays / daysInPeriod : 0,
    longestStreak,
    longestStreakStart:
      longestStreakStart === null ? null : dateFromDayIndex(longestStreakStart),
    longestStreakEnd: longestStreakEnd === null ? null : dateFromDayIndex(longestStreakEnd),
    longestGap: longestGap?.days ?? 0,
    longestGapStart: longestGap ? dateFromDayIndex(longestGap.start) : null,
    longestGapEnd: longestGap ? dateFromDayIndex(longestGap.end) : null,
    mostBrewsInADay,
    mostBrewsDate: mostBrewsDay === null ? null : dateFromDayIndex(mostBrewsDay),
  }
}
