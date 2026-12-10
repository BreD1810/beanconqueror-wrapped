import { formatHour } from '../domain/format'

interface HoursChartProps {
  data: number[]
}

export function HoursChart({ data }: HoursChartProps) {
  const max = Math.max(1, ...data)

  return (
    <div
      className="hours-chart"
      role="img"
      aria-label={`chart: ${data.map((value, i) => `${formatHour(i)}: ${value}`).join(', ')}`}
    >
      {data.map((value, i) => (
        <div key={i} className="hour-col" title={`${formatHour(i)}: ${value} brew${value === 1 ? '' : 's'}`}>
          {value > 0 && <div className="hour-bar" style={{ height: `${(value / max) * 100}%` }} />}
          <span className="hour-count">{value}</span>
          <span className="hour-label">{formatHour(i)}</span>
        </div>
      ))}
    </div>
  )
}
