// Segmented progress bar and "Slide N of M" counter.

interface SlideProgressProps {
  index: number
  total: number
}

export function SlideProgress({ index, total }: SlideProgressProps) {
  const segments = Array.from({ length: total }, (_, i) => (
    <span key={i} className={`progress-segment${i <= index ? ' active' : ''}`} />
  ))

  return (
    <div className="slide-progress" role="status" aria-live="polite">
      <div className="progress-track" aria-hidden="true">{segments}</div>
      <span className="progress-label">
        Slide {index + 1} of {total}
      </span>
    </div>
  )
}
