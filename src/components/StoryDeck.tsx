// Story deck — navigation, keyboard handling, and clamping between slides.
// Next / Back / Skip are always rendered so keyboard is never the only path.

import { useCallback, useEffect } from 'react'
import type { StorySlide as Slide } from '../domain/story'
import { StorySlide } from './StorySlide'

interface StoryDeckProps {
  slides: Slide[]
  /** Zero-based index owned by the parent so replay can reset it. */
  index: number
  onIndexChange: (index: number) => void
  /** Called by "Skip to stats", Escape, and the outro button. */
  onFinish: () => void
}

/** Render story slides and handle navigation. */
export function StoryDeck({ slides, index, onIndexChange, onFinish }: StoryDeckProps) {
  const lastIndex = slides.length - 1
  const safeIndex = Math.max(0, Math.min(index, lastIndex))

  const goTo = useCallback(
    (next: number) => {
      onIndexChange(Math.max(0, Math.min(next, lastIndex)))
    },
    [lastIndex, onIndexChange],
  )

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (slides.length === 0) return
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return
      }

      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault()
          goTo(safeIndex - 1)
          break
        case 'ArrowRight':
        case ' ':
        case 'Spacebar':
          event.preventDefault()
          goTo(safeIndex + 1)
          break
        case 'Home':
          event.preventDefault()
          goTo(0)
          break
        case 'End':
          event.preventDefault()
          goTo(lastIndex)
          break
        case 'Escape':
          event.preventDefault()
          onFinish()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goTo, lastIndex, onFinish, safeIndex, slides.length])

  if (slides.length === 0) return null

  return (
    <div className="app-shell story-shell">
      <main className="story-container">
        <StorySlide
          key={safeIndex}
          slide={slides[safeIndex]}
          index={safeIndex}
          total={slides.length}
          onFinish={onFinish}
        />
      </main>

      <button
        type="button"
        className="nav-btn nav-back"
        onClick={() => goTo(safeIndex - 1)}
        disabled={safeIndex === 0}
        aria-label="Back"
      >
        <span aria-hidden="true">←</span> Back
      </button>

      <button
        type="button"
        className="nav-btn nav-next"
        onClick={() => goTo(safeIndex + 1)}
        disabled={safeIndex === lastIndex}
        aria-label="Next"
      >
        Next <span aria-hidden="true">→</span>
      </button>

      <button type="button" className="skip-btn" onClick={onFinish}>
        Skip to stats
      </button>
    </div>
  )
}
