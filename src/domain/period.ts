// One definition of "the period" shared by stats, streaks, lifecycle, and
// comparison, so every module agrees on the same inclusive local bounds.

import type { ParsedExport } from './types'

export interface Period {
  /** null means all time. */
  year: number | null
  /** Inclusive local start. */
  start: Date
  /** Inclusive local end; the current year is capped at today. */
  end: Date
  /** "2025" or "all time", for headings. */
  label: string
}

const ALL_TIME_LABEL = 'all time'

/**
 * Local calendar day as an integer, via Date.UTC, so DST never breaks
 * arithmetic. Never divide a local timestamp by 86 400 000: two consecutive
 * local days are not always 24 hours apart.
 */
export function dayIndex(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)
}

export function resolvePeriod(
  data: ParsedExport,
  year: number | null,
  now: Date = new Date(),
): Period {
  if (year === null) {
    let earliest: Date | null = null
    let latest: Date | null = null

    for (const brew of data.brews) {
      if (!brew.date) continue
      if (!earliest || brew.date < earliest) earliest = brew.date
      if (!latest || brew.date > latest) latest = brew.date
    }

    if (!earliest || !latest) {
      return { year: null, start: now, end: now, label: ALL_TIME_LABEL }
    }

    return {
      year: null,
      start: startOfDay(earliest),
      end: endOfDay(latest),
      label: ALL_TIME_LABEL,
    }
  }

  const start = new Date(year, 0, 1)
  const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999)
  const end = year === now.getFullYear() && endOfDay(now) < yearEnd ? endOfDay(now) : yearEnd

  return { year, start, end, label: String(year) }
}
