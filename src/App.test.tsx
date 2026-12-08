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
      { config: { uuid: 'w1', unix_timestamp: day('2025-01-15T08:30:00Z') }, bean: 'b1', bean_weight_in: 18, brew_quantity: 250, brew_quantity_type: 'GR', rating: 4, method_of_preparation: 'p1' },
      { config: { uuid: 'w2', unix_timestamp: day('2025-06-02T15:00:00Z') }, bean: 'b2', bean_weight_in: 20, brew_quantity: 300, brew_quantity_type: 'GR', rating: 5, method_of_preparation: 'p1' },
      { config: { uuid: 'w3', unix_timestamp: day('2025-06-20T09:10:00Z') }, bean: 'b1', bean_weight_in: 18 },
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
    expect(stats.totalDoseGrams).toBe(72)
    expect(stats.totalBeverageMl).toBe(550)
    expect(stats.avgRating).toBeCloseTo(4.5)
    expect(stats.distinctBeans).toBe(2)
    expect(stats.topBeans[0]?.name).toBe('Ethiopia Yirgacheffe')
  })

  it('filters by year', () => {
    const stats = computeStats(makeExport(), 2025)
    expect(stats.totalBrews).toBe(3)
    expect(stats.totalDoseGrams).toBe(56)
    expect(stats.peakMonth?.label).toBe('Jun')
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
})