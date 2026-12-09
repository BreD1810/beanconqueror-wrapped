import { useRef, useState } from 'react'
import { computeStats, extractBrews, type BrewStats } from './wrapped'
import { loadZip } from './zipUtils'
import './App.css'

type Loaded = { fileName: string; stats: BrewStats }

function fmt(n: number): string {
  return new Intl.NumberFormat().format(n)
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Format hour index (0-23) as a readable AM/PM time label. */
function fmtHour(h: number): string {
  // Convert to 12-hour clock, then capitalize appropriately
  const ampm = h >= 12 ? 'pm' : 'am'
  let hour = h % 12
  if (hour === 0) hour = 12
  return `${hour}${ampm}`
}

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

function Wrapped({ fileName, stats, currentYear }: Loaded & { currentYear?: number }) {
  const brewsPerMonth = stats.monthlyCounts.map((m) => m.brews)
  const peakHourIdx = stats.hoursCounts.indexOf(Math.max(...stats.hoursCounts))
  const peakDayIdx = stats.weekdayCounts.indexOf(Math.max(...stats.weekdayCounts))

  return (
    <main className="wrapped">
      <header className="hero-header">
        <p className="eyebrow">{fileName}</p>
        <h1>
          Your Coffee Wrapped <span className={currentYear === stats.year ? 'year active' : 'year'}>{stats.year}</span>
        </h1>
        <p className="tagline">
          ☕ {fmt(stats.totalBrews)} brews logged —{' '}
          {stats.totalDoseGrams >= 1000
            ? `${(stats.totalDoseGrams / 1000).toFixed(1)} kg of coffee`
            : `${fmt(stats.totalDoseGrams)} g of coffee`}
        </p>
      </header>

      <section className="stat-grid">
        <StatCard value={fmt(stats.totalBrews)} label="cups of coffee" />
        <StatCard
          value={stats.totalDoseGrams >= 1000 ? `${(stats.totalDoseGrams / 1000).toFixed(1)} kg` : `${fmt(stats.totalDoseGrams)} g`}
          label="coffee used"
        />
        <StatCard value={fmt(stats.distinctBeans)} label="distinct beans" />
        <StatCard value={fmt(stats.distinctMethods)} label="brew methods" />
        {stats.avgRating !== null && (
          <StatCard
            value={stats.avgRating.value.toFixed(1)}
            label="avg rating"
            sub={`out of ${stats.avgRating.scale}`}
          />
        )}
        {stats.totalBeverageMl > 0 && (
          <StatCard
            value={stats.totalBeverageMl >= 1000 ? `${(stats.totalBeverageMl / 1000).toFixed(1)} L` : `${fmt(stats.totalBeverageMl)} ml`}
            label="liquid logged"
          />
        )}
      </section>

      {stats.peakMonth && stats.peakMonth.brews > 0 && (
        <section className="panel">
          <h2>Monthly rhythm</h2>
          <p className="panel-note">
            Peak month: <strong>{stats.peakMonth.label}</strong> with {stats.peakMonth.brews} brews
          </p>
          <BarChart data={brewsPerMonth} labels={stats.monthlyCounts.map((m) => m.label)} />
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
          <BarChart data={stats.weekdayCounts} labels={WEEKDAYS} />
        </div>
        <div className="panel">
          <h2>Brews by hour</h2>
          <p className="panel-note">
            Peak hour: <strong>{fmtHour(peakHourIdx)}</strong>
          </p>
          <HoursChart data={stats.hoursCounts} />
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
  const [raw, setRaw] = useState<unknown>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    try {
      // Load and parse the ZIP file
      const zipExport = await loadZip(file)
      setRaw(zipExport)
      setLoaded({ fileName: file.name, stats: computeStats(zipExport) })
      setYear(undefined)
    } catch {
      setError('Could not parse that ZIP file. Is it a Beanconqueror export?')
    }
  }

  if (loaded && raw) {
    // Collect years from brews AND beans (beans may have later timestamps
    // when a user bought beans but hasn't brewed them yet).
    const years = new Set(
      [
        ...extractBrews(raw),
        ...(raw && typeof raw === 'object'
          ? (raw as { BEANS?: { config?: { unix_timestamp?: number } }[] }).BEANS ?? []
          : []),
      ]
        .map((b: { config?: { unix_timestamp?: number } }) => b.config?.unix_timestamp)
        .filter((ts): ts is number => typeof ts === 'number' && ts > 0)
        .map((ts) => new Date(ts < 1e12 ? ts * 1000 : ts).getUTCFullYear()),
    )
    const sortedYears = [...years].sort((a, b) => b - a)
    if (sortedYears.length > 1) {
      return (
        <div className="app-shell">
          <div className="year-picker">
            {sortedYears.map((y) => (
              <button
                key={y}
                type="button"
                className={year === y ? 'year-btn active' : 'year-btn'}
              onClick={() => { setYear(y); setLoaded({ fileName: loaded.fileName, stats: computeStats(raw, y) }) }}
              >
                {y}
              </button>
            ))}
            <button
              type="button"
              className={year === undefined ? 'year-btn active' : 'year-btn'}
              onClick={() => { setYear(undefined); setLoaded({ fileName: loaded.fileName, stats: computeStats(raw) }) }}
            >
              All
            </button>
          </div>
          <Wrapped key={year} {...loaded} currentYear={year} />
          <button type="button" className="reset" onClick={() => { setLoaded(null); setRaw(null) }}>
            Load a different file
          </button>
        </div>
      )
    }
    return (
      <div className="app-shell">
        <Wrapped {...loaded} />
        <button type="button" className="reset" onClick={() => { setLoaded(null); setRaw(null) }}>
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