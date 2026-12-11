// Compact brews-per-year bar strip. The selected year is emphasised without
// changing bar heights, so the timeline stays comparable at a glance.

interface SparklinePoint {
  year: number
  brews: number
}

interface SparklineProps {
  data: SparklinePoint[]
  /** Year to emphasise, when present. */
  selectedYear?: number
}

export function Sparkline({ data, selectedYear }: SparklineProps) {
  if (data.length === 0) return null

  const max = Math.max(1, ...data.map((point) => point.brews))

  return (
    <div
      className="sparkline"
      role="img"
      aria-label={`Brews per year: ${data
        .map((point) => `${point.year}: ${point.brews}`)
        .join(', ')}`}
    >
      {data.map((point) => (
        <div
          key={point.year}
          className={`sparkline-col${point.year === selectedYear ? ' selected' : ''}`}
          title={`${point.year}: ${point.brews} brews`}
        >
          <span className="sparkline-count">{point.brews}</span>
          <div
            className="sparkline-bar"
            style={{ height: `${Math.max(2, (point.brews / max) * 100)}%` }}
          />
          <span className="sparkline-label">{point.year}</span>
        </div>
      ))}
    </div>
  )
}
