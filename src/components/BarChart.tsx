interface BarChartProps {
  data: number[]
  labels: string[]
}

export function BarChart({ data, labels }: BarChartProps) {
  const max = Math.max(1, ...data)

  return (
    <div
      className="bar-chart"
      role="img"
      aria-label={`chart: ${labels.map((label, i) => `${label}: ${data[i]}`).join(', ')}`}
    >
      {data.map((value, i) => (
        <div key={i} className="bar-col" title={`${labels[i]}: ${value}`}>
          <span className="bar-count">{value}</span>
          <div className="bar" style={{ height: `${Math.max(2, (value / max) * 100)}%` }} />
          <span className="bar-label">{labels[i]}</span>
        </div>
      ))}
    </div>
  )
}
