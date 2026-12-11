// Presentation-only formatting helpers. These are pure so they can be
// unit-tested without rendering the app.

export function formatInt(value: number): string {
  return new Intl.NumberFormat().format(value)
}

/** Grams below 1 kg, otherwise kilograms with one decimal. */
export function formatMass(grams: number): string {
  return grams >= 1000 ? `${(grams / 1000).toFixed(1)} kg` : `${formatInt(grams)} g`
}

/** Millilitres below 1 L, otherwise litres with one decimal. */
export function formatVolume(ml: number): string {
  return ml >= 1000 ? `${(ml / 1000).toFixed(1)} L` : `${formatInt(ml)} ml`
}

/** Hour index (0-23) as a compact 12-hour clock label, e.g. 0 -> "12am". */
export function formatHour(hour: number): string {
  const suffix = hour >= 12 ? 'pm' : 'am'
  const clockHour = hour % 12 === 0 ? 12 : hour % 12
  return `${clockHour}${suffix}`
}

export function formatRating(rating: number): string {
  return rating.toFixed(1)
}

/** "1 day" / "4 days", for streaks, gaps, and bag life. */
export function formatDays(days: number): string {
  return `${formatInt(days)} ${days === 1 ? 'day' : 'days'}`
}

/**
 * Bare two-decimal cost. Beanconqueror has no currency setting, so the UI
 * never guesses a symbol; the label carries the meaning.
 */
export function formatCost(cost: number): string {
  return cost.toFixed(2)
}

/** Signed percentage for a delta, e.g. 0.125 -> "+13%". */
export function formatSignedPercent(relative: number): string {
  const rounded = Math.round(relative * 100)
  if (rounded === 0) return '0%'
  return `${rounded > 0 ? '+' : ''}${rounded}%`
}
