import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { computeStats, extractBrews } from './wrapped'

// Minimal Beanconqueror-style export: three 2025 brews, one 2024 brew.
function makeExport() {
  const day = (s: string) => new Date(s).getTime() / 1000
  return {
    BEANS: [
      { config: { uuid: 'b1', unix_timestamp: 1 }, name: 'Ethiopia Yirgacheffe', roaster: 'Roasty Co' },
      { config: { uuid: 'b2', unix_timestamp: 1 }, name: 'Brazil Natural', roaster: 'Roasty Co' },
    ],
    PREPARATION: [{ config: { uuid: 'p1', unix_timestamp: 1 }, name: 'V60' }],
    BREWS: [
      { config: { uuid: 'w1', unix_timestamp: day('2025-01-15T08:30:00Z') }, bean: 'b1', bean_weight_in: 18, brew_quantity: 0, brew_beverage_quantity: 250, brew_beverage_quantity_type: 'GR', rating: 4, method_of_preparation: 'p1' },
      { config: { uuid: 'w2', unix_timestamp: day('2025-06-02T15:00:00Z') }, bean: 'b2', bean_weight_in: 20, brew_quantity: 300, brew_quantity_type: 'GR', rating: 5, method_of_preparation: 'p1' },
      { config: { uuid: 'w3', unix_timestamp: day('2025-06-20T09:10:00Z') }, bean: 'b1', grind_weight: 18 },
      { config: { uuid: 'w4', unix_timestamp: day('2024-03-10T18:00:00Z') }, bean: 'b1', bean_weight_in: 16 },
    ],
  }
}

describe('wrapped stats', () => {
  it('extracts brews from a Beanconqueror export', () => {
    expect(extractBrews(makeExport())).toHaveLength(4)
  })

  it('counts all-time stats', () => {
    const stats = computeStats(makeExport())
    expect(stats.totalBrews).toBe(4)
    expect(stats.totalDoseGrams).toBe(72) // w3 has only grind_weight (like real exports)
    expect(stats.totalBeverageMl).toBe(550) // w1 from brew_beverage_quantity, w2 from brew_quantity
    expect(stats.avgRating?.value).toBeCloseTo(4.5)
    expect(stats.avgRating?.scale).toBe(5)
    expect(stats.distinctBeans).toBe(2)
    expect(stats.topBeans[0]?.name).toBe('Ethiopia Yirgacheffe')
  })

  it('filters by year', () => {
    const stats = computeStats(makeExport(), 2025)
    expect(stats.totalBrews).toBe(3)
    expect(stats.totalDoseGrams).toBe(56)
    expect(stats.peakMonth?.label).toBe('Jun')
  })

  it('attributes dose grams to the top beans', () => {
    const stats = computeStats(makeExport(), 2025)
    const ethiopia = stats.topBeans.find((b) => b.name === 'Ethiopia Yirgacheffe')
    // w1 (18g bean_weight_in) + w3 (18g grind_weight fallback)
    expect(ethiopia?.grams).toBe(36)
  })

  it('normalizes 0-100 ratings to an out-of-5 scale', () => {
    const exp = makeExport()
    exp.BREWS[0]!.rating = 80
    exp.BREWS[1]!.rating = 70
    const stats = computeStats(exp, 2025)
    expect(stats.avgRating?.scale).toBe(5)
    // 2025 ratings 80, 70 -> 4, 3.5 -> mean 3.75/5 (w3/w4 are unrated)
    expect(stats.avgRating?.value).toBeCloseTo(3.75)
  })

  it('falls back to brew_beverage_quantity when brew_quantity is 0', () => {
    const day = (s: string) => new Date(s).getTime() / 1000
    const exp = {
      BREWS: [
        { config: { unix_timestamp: day('2025-02-01T00:00:00Z') }, brew_quantity: 0, brew_beverage_quantity: 38, brew_beverage_quantity_type: 'GR' },
        { config: { unix_timestamp: day('2025-02-02T00:00:00Z') }, brew_quantity: 0, brew_beverage_quantity: 41.5, brew_beverage_quantity_type: 'GR' },
      ],
    }
    expect(computeStats(exp).totalBeverageMl).toBe(80)
  })
})

// Helper to test the hours chart
function makeSingleYearExport() {
  const day = (s: string) => new Date(s).getTime() / 1000
  return {
    BEANS: [
      { config: { uuid: 'b1', unix_timestamp: 1 }, name: 'Ethiopia Yirgacheffe', roaster: 'Roasty Co' },
    ],
    PREPARATION: [{ config: { uuid: 'p1', unix_timestamp: 1 }, name: 'V60' }],
    BREWS: [
      { config: { uuid: 'w1', unix_timestamp: day('2025-08-01T09:30:00Z') }, bean: 'b1', grind_weight: 18 },
      { config: { uuid: 'w2', unix_timestamp: day('2025-08-02T14:45:00Z') }, bean: 'b1', grind_weight: 16 },
      { config: { uuid: 'w3', unix_timestamp: day('2025-08-03T22:00:00Z') }, bean: 'b1', grind_weight: 17 },
    ],
  }
}

/** Format hour index (0-23) as a readable AM/PM time label. */
function fmtHour(h: number): string {
  const ampm = h >= 12 ? 'pm' : 'am'
  let hour = h % 12
  if (hour === 0) hour = 12
  return `${hour}${ampm}`
}

describe('hours chart', () => {
  it('formats hours as AM/PM times', () => {
    expect(fmtHour(0)).toBe('12am')
    expect(fmtHour(1)).toBe('1am')
    expect(fmtHour(6)).toBe('6am')
    expect(fmtHour(9)).toBe('9am')
    expect(fmtHour(12)).toBe('12pm')
    expect(fmtHour(15)).toBe('3pm')
    expect(fmtHour(21)).toBe('9pm')
  })

  it('displays peak hour in AM/PM format', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /choose export json/i }))
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    const file = new File([JSON.stringify(makeSingleYearExport())], 'export.json', { type: 'application/json' })
    await user.upload(input, file)

    // 2025 data has brews at hours: 9, 14, 22 => hoursCounts = [0,...,9=1,14=1,22=1,...]
    // Max is 1, so peakHourIdx will be the first hour with count 1 (hour 9)

    // The "Peak hour" element should contain an AM/PM time, not a "9:00" style
    expect(screen.getByText(/peak hour/i)).toHaveTextContent('9am')
  })
})

describe('App', () => {
  it('renders the landing page', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /coffee wrapped/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /choose export json/i })).toBeInTheDocument()
  })

  it('shows wrapped stats after loading a JSON export', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /choose export json/i }))
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    const file = new File([JSON.stringify(makeExport())], 'export.json', { type: 'application/json' })
    await user.upload(input, file)

    expect(await screen.findByRole('heading', { name: /your coffee wrapped/i })).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument() // total brews
    expect(screen.getByText('Ethiopia Yirgacheffe')).toBeInTheDocument()
  })

  it('highlights the selected year in the header and picker', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /choose export json/i }))
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    const file = new File([JSON.stringify(makeExport())], 'export.json', { type: 'application/json' })
    await user.upload(input, file)

    await screen.findByRole('heading', { name: /your coffee wrapped/i })

    // "All" mode: no year highlighted
    expect(screen.getByRole('button', { name: 'All' })).toHaveClass('active')
    // Only one year button for 2025 since the header doesn't repeat it
    expect(screen.getByRole('button', { name: '2025' })).not.toHaveClass('active')
    expect(document.querySelector('.hero-header .year.active')).toBeNull()

    // Select 2025: picker button and header year highlight together
    await user.click(screen.getByRole('button', { name: '2025' }))
    expect(screen.getByRole('button', { name: '2025' })).toHaveClass('active')
    expect(screen.getByRole('button', { name: 'All' })).not.toHaveClass('active')
    expect(document.querySelector('.hero-header .year.active')).not.toBeNull()

    // Back to All: header year un-highlights again
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByRole('button', { name: 'All' })).toHaveClass('active')
    expect(document.querySelector('.hero-header .year.active')).toBeNull()
  })
})