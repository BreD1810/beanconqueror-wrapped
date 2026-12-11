// Renders a single story slide based on its `kind`. Reuses existing
// presentational components; no layout or animation lives here.

import { MONTH_LABELS } from '../domain/constants'
import { formatInt, formatMass, formatRating } from '../domain/format'
import { indexOfMax } from '../domain/stats'
import type { StorySlide as Slide } from '../domain/story'
import type { BrewStats } from '../domain/types'
import type { StreakStats } from '../domain/streaks'
import type { Period } from '../domain/period'
import type { BeanLifecycle } from '../domain/lifecycle'
import type { YearComparison } from '../domain/compare'
import type { ShareCardModel } from '../domain/shareCard'
import { BarChart } from './BarChart'
import { DeltaBadge } from './DeltaBadge'
import { HoursChart } from './HoursChart'
import { RankedList } from './RankedList'
import { ShareCardButton } from './ShareCardButton'
import { SlideProgress } from './SlideProgress'
import { StatCard } from './StatCard'
import { StatGrid } from './StatGrid'

// Narrowed types for each sub-component.
interface IntroProps {
  periodLabel: string
  totalBrews: number
}

// ---- Slide sub-components ----

function IntroSlide({ periodLabel, totalBrews }: IntroProps) {
  return (
    <div className="slide-body slide-intro">
      <span className="intro-icon" aria-hidden="true">☕</span>
      <h2>Your Coffee Wrapped — {periodLabel}</h2>
      <p>{formatInt(totalBrews)} brews logged</p>
    </div>
  )
}

function TotalsSlide({ stats }: { stats: BrewStats }) {
  return (
    <div className="slide-body slide-totals">
      <h2>The numbers</h2>
      <StatGrid stats={stats} />
    </div>
  )
}

function StreakSlide({ streaks }: { streaks: StreakStats; period: Period }) {
  return (
    <div className="slide-body slide-streak">
      <h2>Consistency</h2>
      <div className="stat-grid">
        <StatCard
          value={formatInt(streaks.longestStreak)}
          label={streaks.longestStreak === 1 ? 'day streak' : 'days streak'}
        />
        <StatCard value={`${Math.round(streaks.consistency * 100)}%`} label="consistency" />
        <StatCard value={formatInt(streaks.longestGap)} label="longest gap" />
        <StatCard value={formatInt(streaks.mostBrewsInADay)} label="most in a day" />
      </div>
    </div>
  )
}

function RhythmSlide({ stats }: { stats: BrewStats }) {
  const peakMonthIdx = indexOfMax(stats.brewsByMonth)
  return (
    <div className="slide-body slide-rhythm">
      <h2>Monthly rhythm</h2>
      <p className="panel-note">
        Peak month: <strong>{MONTH_LABELS[peakMonthIdx]}</strong>
      </p>
      <div className="story-chart">
        <BarChart data={stats.brewsByMonth} labels={MONTH_LABELS.map((label) => label[0])} />
      </div>
      <h3>Time of day</h3>
      <div className="story-chart">
        <HoursChart data={stats.brewsByHour} />
      </div>
    </div>
  )
}

function FavouritesSlide({ stats }: { stats: BrewStats }) {
  return (
    <div className="slide-body slide-favourites">
      <h2>Your favourites</h2>
      <section className="favourite-section">
        {stats.topBeans.length > 0 && (
          <div className="favourite-column">
            <h3>Top beans</h3>
            <RankedList items={stats.topBeans} />
          </div>
        )}
        {stats.topRoasters.length > 0 && (
          <div className="favourite-column">
            <h3>Top roasters</h3>
            <RankedList items={stats.topRoasters} />
          </div>
        )}
      </section>
    </div>
  )
}

function MethodsSlide({ stats }: { stats: BrewStats }) {
  return (
    <div className="slide-body slide-methods">
      <h2>Brew methods</h2>
      <RankedList items={stats.topMethods} />
    </div>
  )
}

function BeansSlide({ lifecycle }: { lifecycle: BeanLifecycle }) {
  return (
    <div className="slide-body slide-beans">
      <h2>Bean lifecycle</h2>
      <div className="stat-grid">
        {lifecycle.newBeans > 0 && (
          <StatCard value={formatInt(lifecycle.newBeans)} label="new beans" />
        )}
        {lifecycle.retiredBeans > 0 && (
          <StatCard value={formatInt(lifecycle.retiredBeans)} label="retired" />
        )}
        {lifecycle.oneAndDone > 0 && (
          <StatCard value={formatInt(lifecycle.oneAndDone)} label="one-and-done" />
        )}
        {lifecycle.unopenedBeans > 0 && (
          <StatCard value={formatInt(lifecycle.unopenedBeans)} label="unopened" />
        )}
        {lifecycle.averageActiveDays !== null && (
          <StatCard value={`${Math.round(lifecycle.averageActiveDays)}d`} label="avg bag life" />
        )}
        {lifecycle.freshnessDays !== null && (
          <StatCard value={`${Math.round(lifecycle.freshnessDays)}d`} label="avg freshness" />
        )}
        {lifecycle.cost !== null && (
          <StatCard
            value={formatInt(lifecycle.cost.brewsCovered)}
            label="brews with cost"
            sub={
              lifecycle.cost.perCup !== null
                ? `${formatInt(Math.round(lifecycle.cost.perCup * 100) / 100)} per cup`
                : undefined
            }
          />
        )}
      </div>
    </div>
  )
}

function CompareSlide({ comparison }: { comparison: YearComparison }) {
  const caption = `vs ${comparison.previousYear}`

  return (
    <div className="slide-body slide-compare">
      <h2>vs {comparison.previousYear}</h2>
      <div className="stat-grid">
        <StatCard
          value={formatInt(comparison.brews.value)}
          label="brews"
          sub={
            <DeltaBadge
              change={comparison.brews.change}
              relative={comparison.brews.relative}
              caption={caption}
            />
          }
        />
        <StatCard
          value={formatMass(comparison.doseGrams.value)}
          label="dose"
          sub={
            <DeltaBadge
              change={comparison.doseGrams.change}
              relative={comparison.doseGrams.relative}
              caption={caption}
            />
          }
        />
        <StatCard
          value={formatInt(comparison.distinctBeans.value)}
          label="beans"
          sub={
            <DeltaBadge
              change={comparison.distinctBeans.change}
              relative={comparison.distinctBeans.relative}
              caption={caption}
            />
          }
        />
        <StatCard
          value={formatInt(comparison.distinctMethods.value)}
          label="methods"
          sub={
            <DeltaBadge
              change={comparison.distinctMethods.change}
              relative={comparison.distinctMethods.relative}
              caption={caption}
            />
          }
        />
        {comparison.averageRating.value !== null && (
          <StatCard
            value={formatRating(comparison.averageRating.value)}
            label="avg rating"
            sub={
              comparison.averageRating.change === null ? (
                undefined
              ) : (
                <DeltaBadge
                  change={comparison.averageRating.change}
                  relative={null}
                  mode="points"
                  caption={caption}
                />
              )
            }
          />
        )}
      </div>
      {comparison.newMethods.length > 0 && (
        <p className="panel-note">New this year: {comparison.newMethods.join(', ')}</p>
      )}
      {comparison.droppedMethods.length > 0 && (
        <p className="panel-note">Dropped last year: {comparison.droppedMethods.join(', ')}</p>
      )}
    </div>
  )
}

function CardSlide({ model }: { model: ShareCardModel }) {
  return (
    <div className="slide-body slide-card">
      <h2>{model.title}</h2>
      <p className="card-persona">{model.persona}</p>
      <ul className="card-headline">
        {model.headline.map((item, i) => (
          <li key={i} className="card-headline-item">
            <span className="card-headline-value">{item.value}</span>
            <span className="card-headline-label">{item.label}</span>
          </li>
        ))}
      </ul>
      <ShareCardButton model={model} />
    </div>
  )
}

function OutroSlide({ totalBrews, onFinish }: { totalBrews: number; onFinish?: () => void }) {
  return (
    <div className="slide-body slide-outro">
      <span className="intro-icon" aria-hidden="true">☕</span>
      <h2>{formatInt(totalBrews)} brews.</h2>
      <p>That's a lot of coffee — and a lot of stories in every cup.</p>
      {onFinish && (
        <button type="button" className="skip-btn story-finish-btn" onClick={onFinish}>
          See full stats
        </button>
      )}
    </div>
  )
}

interface StorySlideProps {
  slide: Slide
  index: number
  total: number
  onFinish?: () => void
}

/** Render the correct visual for a given slide kind. */
export function StorySlide({ slide, index, total, onFinish }: StorySlideProps) {
  let content: React.ReactNode

  switch (slide.kind) {
    case 'intro':
      content = <IntroSlide periodLabel={slide.periodLabel} totalBrews={slide.totalBrews} />
      break
    case 'totals':
      content = <TotalsSlide stats={slide.stats} />
      break
    case 'streak':
      content = <StreakSlide streaks={slide.streaks} period={slide.period} />
      break
    case 'rhythm':
      content = <RhythmSlide stats={slide.stats} />
      break
    case 'favourites':
      content = <FavouritesSlide stats={slide.stats} />
      break
    case 'methods':
      content = <MethodsSlide stats={slide.stats} />
      break
    case 'beans':
      content = <BeansSlide lifecycle={slide.lifecycle} />
      break
    case 'compare':
      content = <CompareSlide comparison={slide.comparison} />
      break
    case 'card':
      content = <CardSlide model={slide.model} />
      break
    case 'outro':
      content = <OutroSlide totalBrews={slide.totalBrews} onFinish={onFinish} />
      break
  }

  return (
    <div className="story-slide">
      <SlideProgress index={index} total={total} />
      {content}
    </div>
  )
}
