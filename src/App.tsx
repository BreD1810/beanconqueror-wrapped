import { useRef, useState } from 'react'
import { MONTH_LABELS, WEEKDAYS } from './domain/constants'
import {
  formatHour as fmtHour,
  formatInt as fmt,
  formatMass,
  formatRating,
  formatVolume,
} from './domain/format'
import { parseExport } from './domain/parse'
import { collectYears, computeStats, indexOfMax } from './domain/stats'
import type { BrewStats, ParsedExport } from './domain/types'
import { loadZip } from './zipUtils'
import './App.css'

type Loaded = { fileName: string; data: ParsedExport }

function BarChart({ data, labels }: { data: number[]; labels: string[] }) {
  const max = Math.max(1, ...data)
  return (
    <div className="bar-chart" role="img" aria-label={`chart: ${labels.map((l, i) => `${l}: ${data[i]}`).join(', ')}`}>
      {data.map((v, i) => (
        <div key={i} className="bar-col" title={`${labels[i]}: ${v}`}>
          <span className="bar-count">{v}</span>
          <div className="bar" style={{ height: `${Math.max(2, (v / max) * 100)}%` }} />
          <span className="bar-label">{labels[i]}</span>
        </div>
      ))}
    </div>
  )
}

function HoursChart({ data }: { data: number[] }) {
  const max = Math.max(1, ...data)
  return (
    <div className="hours-chart" role="img" aria-label={`chart: ${data.map((v, i) => `${fmtHour(i)}: ${v}`).join(', ')}`}>
      {data.map((v, i) => (
        <div key={i} className="hour-col" title={`${fmtHour(i)}: ${v} brew${v === 1 ? '' : 's'}`}>
          {v > 0 && <div className="hour-bar" style={{ height: `${(v / max) * 100}%` }} />}
          <span className="hour-count">{v}</span>
          <span className="hour-label">{fmtHour(i)}</span>
        </div>
      ))}
    </div>
  )
}

function StatCard({ value, label, sub }: { value: string; label: string; sub?: string }) {
  return (
    <div className="card">
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
  )
}

function Wrapped({ fileName, stats, currentYear }: { fileName: string; stats: BrewStats; currentYear?: number }) {
  const peakMonthIdx = indexOfMax(stats.brewsByMonth)
  const peakMonthBrews = stats.brewsByMonth[peakMonthIdx] ?? 0
  const peakHourIdx = indexOfMax(stats.brewsByHour)
  const peakDayIdx = indexOfMax(stats.brewsByWeekday)

  return (
    <main className="wrapped">
      <header className="hero-header">
        <p className="eyebrow">{fileName}</p>
        <h1>
          Your Coffee Wrapped <span className={currentYear === undefined ? 'year' : 'year active'}>{currentYear ?? 'All time'}</span>
        </h1>
        <p className="tagline">
          ☕ {fmt(stats.totalBrews)} brews logged — {formatMass(stats.totalDoseGrams)} of coffee
        </p>
      </header>

      <section className="stat-grid">
        <StatCard value={fmt(stats.totalBrews)} label="cups of coffee" />
        <StatCard value={formatMass(stats.totalDoseGrams)} label="coffee used" />
        <StatCard value={fmt(stats.distinctBeans)} label="distinct beans" />
        <StatCard value={fmt(stats.distinctMethods)} label="brew methods" />
        {stats.averageRating !== null && (
          <StatCard
            value={formatRating(stats.averageRating)}
            label="avg rating"
            sub="out of 10"
          />
        )}
        {stats.totalBeverageMl > 0 && (
          <StatCard value={formatVolume(stats.totalBeverageMl)} label="liquid logged" />
        )}
      </section>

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
            <ol className="rank-list">
              {stats.topBeans.map((b) => (
                <li key={b.name}>
                  <span className="rank-name">{b.name}</span>
                  <span className="rank-count">{fmt(b.brews)} brews</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {stats.topMethods.length > 0 && (
          <div className="panel">
            <h2>Brew methods</h2>
            <ol className="rank-list">
              {stats.topMethods.map((m) => (
                <li key={m.name}>
                  <span className="rank-name">{m.name}</span>
                  <span className="rank-count">{fmt(m.brews)} brews</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {stats.totalBrews > 1 && (
        <section className="panel-row">
        <div className="panel">
          <h2>Brews by weekday</h2>
          <p className="panel-note">Busiest: <strong>{WEEKDAYS[peakDayIdx]}</strong></p>
          <BarChart data={stats.brewsByWeekday} labels={WEEKDAYS} />
        </div>
        <div className="panel">
          <h2>Brews by hour</h2>
          <p className="panel-note">
            Peak hour: <strong>{fmtHour(peakHourIdx)}</strong>
          </p>
          <HoursChart data={stats.brewsByHour} />
        </div>
      </section>
      )}

      <footer className="footer">Made with coffee-wrapped · import a fresh JSON to compare years</footer>
    </main>
  )
}

function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [year, setYear] = useState<number | undefined>(undefined)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    try {
      const data = parseExport(await loadZip(file))
      setLoaded({ fileName: file.name, data })
      setYear(undefined)
    } catch {
      setError('Could not parse that ZIP file. Is it a Beanconqueror export?')
    }
  }

  if (loaded) {
    const years = collectYears(loaded.data)
    const stats = computeStats(loaded.data, year)

    return (
      <div className="app-shell">
        {years.length > 1 && (
          <div className="year-picker">
            {years.map((y) => (
              <button
                key={y}
                type="button"
                className={year === y ? 'year-btn active' : 'year-btn'}
                onClick={() => setYear(y)}
              >
                {y}
              </button>
            ))}
            <button
              type="button"
              className={year === undefined ? 'year-btn active' : 'year-btn'}
              onClick={() => setYear(undefined)}
            >
              All
            </button>
          </div>
        )}
        <Wrapped fileName={loaded.fileName} stats={stats} currentYear={year} />
        <button type="button" className="reset" onClick={() => setLoaded(null)}>
          Load a different file
        </button>
      </div>
    )
  }

  return (
    <main className="landing">
      <h1>☕ Coffee Wrapped</h1>
      <p>
        Spotify Wrapped for your coffee. Import the ZIP file from Beanconqueror and get your year in review.
      </p>
      <button type="button" className="counter" onClick={() => inputRef.current?.click()}>
        Import Beanconquerer ZIP
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".zip,application/zip"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleFile(f)
        }}
      />
      {error && <p className="error">{error}</p>}
      <p className="privacy">Your data never leaves the browser — everything is computed locally.</p>
    </main>
  )
}

export default App
