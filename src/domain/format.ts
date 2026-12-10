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
