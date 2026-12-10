import { useMemo, useState } from 'react'
import { MONTH_LABELS, WEEKDAYS } from '../domain/constants'
import { formatHour, formatInt, formatMass } from '../domain/format'
import { collectYears, computeStats, indexOfMax } from '../domain/stats'
import type { ParsedExport } from '../domain/types'
import { BarChart } from './BarChart'
import { HoursChart } from './HoursChart'
import { RankedList } from './RankedList'
import { StatGrid } from './StatGrid'
import { YearPicker } from './YearPicker'

interface WrappedPageProps {
  fileName: string
  data: ParsedExport
  onReset: () => void
}

export function WrappedPage({ fileName, data, onReset }: WrappedPageProps) {
  const years = useMemo(() => collectYears(data), [data])
  const [year, setYear] = useState<number | null>(() => years[0] ?? null)
  const stats = useMemo(() => computeStats(data, year ?? undefined), [data, year])

  const peakMonthIdx = indexOfMax(stats.brewsByMonth)
  const peakMonthBrews = stats.brewsByMonth[peakMonthIdx] ?? 0
  const peakDayIdx = indexOfMax(stats.brewsByWeekday)
  const peakHourIdx = indexOfMax(stats.brewsByHour)

  return (
    <div className="app-shell">
      {years.length > 1 && <YearPicker years={years} selected={year} onSelect={setYear} />}

      <main className="wrapped">
        <header className="hero-header">
          <p className="eyebrow">{fileName}</p>
          <h1>
            Your Coffee Wrapped{' '}
            <span className={year === null ? 'year' : 'year active'}>{year ?? 'All time'}</span>
          </h1>
          <p className="tagline">
            ☕ {formatInt(stats.totalBrews)} brews logged — {formatMass(stats.totalDoseGrams)} of coffee
          </p>
        </header>

        <StatGrid stats={stats} />

        {peakMonthBrews > 0 && (
          <section className="panel">
            <h2>Monthly rhythm</h2>
            <p className="panel-note">
              Peak month: <strong>{MONTH_LABELS[peakMonthIdx]}</strong> with {peakMonthBrews} brews
            </p>
            <BarChart data={stats.brewsByMonth} labels={MONTH_LABELS} />
          </section>
        )}

        <section className="panel-row">
          {stats.topBeans.length > 0 && (
            <div className="panel">
              <h2>Top beans</h2>
              <RankedList items={stats.topBeans} />
            </div>
          )}
          {stats.topRoasters.length > 0 && (
            <div className="panel">
              <h2>Top roasters</h2>
              <RankedList items={stats.topRoasters} />
            </div>
          )}
        </section>

        {stats.topMethods.length > 0 && (
          <section className="panel-row">
            <div className="panel">
              <h2>Brew methods</h2>
              <RankedList items={stats.topMethods} />
            </div>
          </section>
        )}

        {stats.totalBrews > 1 && (
          <section className="panel-row">
            <div className="panel">
              <h2>Brews by weekday</h2>
              <p className="panel-note">
                Busiest: <strong>{WEEKDAYS[peakDayIdx]}</strong>
              </p>
              <BarChart data={stats.brewsByWeekday} labels={WEEKDAYS} />
            </div>
            <div className="panel">
              <h2>Brews by hour</h2>
              <p className="panel-note">
                Peak hour: <strong>{formatHour(peakHourIdx)}</strong>
              </p>
              <HoursChart data={stats.brewsByHour} />
            </div>
          </section>
        )}

        <footer className="footer">Made with coffee-wrapped · import a fresh JSON to compare years</footer>
      </main>

      <button type="button" className="reset" onClick={onReset}>
        Load a different file
      </button>
    </div>
  )
}
