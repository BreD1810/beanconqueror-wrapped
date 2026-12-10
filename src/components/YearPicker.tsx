interface YearPickerProps {
  years: number[]
  selected: number | null
  onSelect: (year: number | null) => void
}

export function YearPicker({ years, selected, onSelect }: YearPickerProps) {
  return (
    <div className="year-picker" role="group" aria-label="Year">
      {years.map((year) => (
        <button
          key={year}
          type="button"
          className={selected === year ? 'year-btn active' : 'year-btn'}
          aria-pressed={selected === year}
          onClick={() => onSelect(year)}
        >
          {year}
        </button>
      ))}
      <button
        type="button"
        className={selected === null ? 'year-btn active' : 'year-btn'}
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
      >
        All
      </button>
    </div>
  )
}
