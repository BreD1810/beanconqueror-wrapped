import { render, screen, fireEvent } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { StoryDeck } from './StoryDeck'
import { loadExport } from '../lib/loadExport'
import { collectYears, computeStats } from '../domain/stats'
import { resolvePeriod } from '../domain/period'
import { computeStreaks } from '../domain/streaks'
import { computeBeanLifecycle } from '../domain/lifecycle'
import { computeComparison } from '../domain/compare'
import { buildStory } from '../domain/story'
import type { StorySlide } from '../domain/story'
import type { ParsedExport } from '../domain/types'
import { localSeconds, makeBrew, makeExport, makeZip } from '../test/fixtures'

/** Build a test ZIP file with three 2025 brews. */
async function makeTestFile(): Promise<File> {
  return makeZip({
    files: {
      'Beanconqueror.json': makeExport({
        BREWS: [
          makeBrew({ config: { uuid: 'b1', unix_timestamp: localSeconds(2025, 0, 1, 9, 0) } }),
          makeBrew({ bean: 'bean-1', config: { uuid: 'b2', unix_timestamp: localSeconds(2025, 0, 2, 9, 0) } }),
          makeBrew({ bean: 'bean-1', config: { uuid: 'b3', unix_timestamp: localSeconds(2025, 0, 3, 9, 0) } }),
        ],
      }),
    },
  })
}

function storyFor(data: ParsedExport): StorySlide[] {
  const year = collectYears(data)[0] ?? null
  const period = resolvePeriod(data, year)
  const stats = computeStats(data, year ?? undefined)
  return buildStory(
    stats,
    computeStreaks(data.brews, period),
    computeBeanLifecycle(data, period),
    computeComparison(data, year),
    period,
  )
}

function DeckHarness({
  slides,
  onFinish,
}: {
  slides: StorySlide[]
  onFinish: () => void
}) {
  const [index, setIndex] = useState(0)
  return (
    <StoryDeck
      slides={slides}
      index={index}
      onIndexChange={setIndex}
      onFinish={onFinish}
    />
  )
}

async function renderDeck() {
  const parsed = await loadExport(await makeTestFile())
  const slides = storyFor(parsed)
  const onFinish = vi.fn()
  render(<DeckHarness slides={slides} onFinish={onFinish} />)
  return { slides, onFinish }
}

function progressText(): string {
  return screen.getByRole('status').textContent ?? ''
}

describe('StoryDeck', () => {
  it('shows "Slide N of M" in a polite live region', async () => {
    const { slides } = await renderDeck()

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveTextContent(`Slide 1 of ${slides.length}`)
  })

  it('navigates and clamps with the keyboard', async () => {
    const { slides } = await renderDeck()

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(progressText()).toContain('Slide 2')

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(progressText()).toContain('Slide 1')

    // Clamped at the start.
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(progressText()).toContain('Slide 1')

    fireEvent.keyDown(window, { key: 'End' })
    expect(progressText()).toContain(`Slide ${slides.length}`)

    // Clamped at the end.
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(progressText()).toContain(`Slide ${slides.length}`)

    fireEvent.keyDown(window, { key: 'Home' })
    expect(progressText()).toContain('Slide 1')

    fireEvent.keyDown(window, { key: ' ' })
    expect(progressText()).toContain('Slide 2')
  })

  it('always renders Back, Next, and Skip', async () => {
    const { slides } = await renderDeck()

    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /skip to stats/i })).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'End' })
    expect(progressText()).toContain(`Slide ${slides.length}`)
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /skip to stats/i })).toBeInTheDocument()
  })

  it('skips straight to stats', async () => {
    const { onFinish } = await renderDeck()

    fireEvent.click(screen.getByRole('button', { name: /skip to stats/i }))
    expect(onFinish).toHaveBeenCalledTimes(1)
  })

  it('leaves the story on Escape', async () => {
    const { onFinish } = await renderDeck()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onFinish).toHaveBeenCalledTimes(1)
  })
})
