import { useMemo, useState } from 'react'
import { MONTH_LABELS, WEEKDAYS } from '../domain/constants'
import { formatHour, formatInt, formatMass } from '../domain/format'
import { collectYears, computeStats, indexOfMax } from '../domain/stats'
import { resolvePeriod } from '../domain/period'
import { computeStreaks } from '../domain/streaks'
import { computeBeanLifecycle } from '../domain/lifecycle'
import { computeComparison } from '../domain/compare'
import { buildShareCard } from '../domain/shareCard'
import { buildStory } from '../domain/story'
import type { ParsedExport } from '../domain/types'
import { BarChart } from './BarChart'
import { BeanLifecyclePanel } from './BeanLifecyclePanel'
import { ComparisonPanel } from './ComparisonPanel'
import { HoursChart } from './HoursChart'
import { RankedList } from './RankedList'
import { ShareCardButton } from './ShareCardButton'
import { StatGrid } from './StatGrid'
import { StoryDeck } from './StoryDeck'
import { StreakPanel } from './StreakPanel'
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

  const period = useMemo(() => resolvePeriod(data, year), [data, year])
  const streaks = useMemo(() => computeStreaks(data.brews, period), [data.brews, period])
  const lifecycle = useMemo(() => computeBeanLifecycle(data, period), [data, period])
  const comparison = useMemo(() => computeComparison(data, year), [data, year])
  const shareCard = useMemo(
    () => buildShareCard(stats, streaks, lifecycle, period),
    [stats, streaks, lifecycle, period],
  )
  const storySlides = useMemo(
    () => buildStory(stats, streaks, lifecycle, comparison, period),
    [stats, streaks, lifecycle, comparison, period],
  )

  // A bean-only year has no slides; land on stats directly instead of
  // rendering the deck and bouncing back out of it.
  const [stage, setStage] = useState<'story' | 'stats'>(() =>
    storySlides.length > 0 ? 'story' : 'stats',
  )
  const [slideIndex, setSlideIndex] = useState(0)

  // Replaying keeps the selected year; only the stage and slide index reset.
  const replayStory = () => {
    if (storySlides.length === 0) return
    setSlideIndex(0)
    setStage('story')
  }

  const peakMonthIdx = indexOfMax(stats.brewsByMonth)
  const peakMonthBrews = stats.brewsByMonth[peakMonthIdx] ?? 0
  const peakDayIdx = indexOfMax(stats.brewsByWeekday)
  const peakHourIdx = indexOfMax(stats.brewsByHour)

  return (
    <div className="app-shell">
      {stage === 'story' && storySlides.length > 0 ? (
        <StoryDeck
          slides={storySlides}
          index={slideIndex}
          onIndexChange={setSlideIndex}
          onFinish={() => setStage('stats')}
        />
      ) : (
        <>
          {years.length > 1 && <YearPicker years={years} selected={year} onSelect={setYear} />}

          <main className="wrapped">
            <header className="hero-header">
              <p className="eyebrow">{fileName}</p>
              <h1>
                Your Coffee Wrapped{' '}
                <span className={year === null ? 'year' : 'year active'}>{year ?? 'All time'}</span>
              </h1>
              <p className="tagline">
                <span aria-hidden="true">☕</span> {formatInt(stats.totalBrews)} brews logged —{' '}
                {formatMass(stats.totalDoseGrams)} of coffee
              </p>
            </header>

            <StatGrid stats={stats} comparison={comparison} />

            <StreakPanel streaks={streaks} />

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

            <BeanLifecyclePanel lifecycle={lifecycle} totalBrews={stats.totalBrews} />

            {comparison?.hasData && <ComparisonPanel comparison={comparison} />}

            <footer className="footer">
              <p>Made with coffee-wrapped · import a fresh JSON to compare years</p>
              <div className="footer-actions">
                <ShareCardButton model={shareCard} />
                {storySlides.length > 0 && (
                  <button type="button" className="footer-btn" onClick={replayStory}>
                    Replay story
                  </button>
                )}
              </div>
            </footer>
          </main>

          <button type="button" className="reset" onClick={onReset}>
            Load a different file
          </button>
        </>
      )}
    </div>
  )
}
