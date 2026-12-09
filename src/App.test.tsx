import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

// Minimal Beanconqueror-style export: three 2025 brews, one 2024 brew.
function makeExport(): Record<string, unknown> {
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

/** Helper to create a ZIP file with the export JSON. */
async function makeZipWithExport(): Promise<File> {
  const zip = new (await import('jszip')).default()
  zip.file('Beanconqueror.json', JSON.stringify(makeExport()))
  const buffer = await zip.generateAsync({ type: 'arraybuffer' })
  return new File([buffer], 'Beanconqueror.zip', { type: 'application/zip' })
}

/** Helper to create a ZIP file with single-year export. */
async function makeZipWithSingleYearExport(): Promise<File> {
  const day = (s: string) => new Date(s).getTime() / 1000
  const exportObj = {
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
  const zip = new (await import('jszip')).default()
  zip.file('Beanconqueror.json', JSON.stringify(exportObj))
  const buffer = await zip.generateAsync({ type: 'arraybuffer' })
  return new File([buffer], 'single_year.zip', { type: 'application/zip' })
}

describe('App landing page', () => {
  it('renders the landing page', async () => {
    render(<App />)
    
    await screen.findByRole('heading', { name: /coffee wrapped/i })
    expect(screen.getByRole('button', { name: /import/i })).toBeInTheDocument()
  })

  it('displays peak hour in AM/PM format', async () => {
    const user = userEvent.setup()
    const zipFile = await makeZipWithSingleYearExport()
    
    render(<App />)

    await user.click(screen.getByRole('button', { name: /import/i }))
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    await user.upload(input, zipFile)

    // 2025 data has brews at hours: 9, 14, 22 => hoursCounts = [0,...,9=1,14=1,22=1,...]
    // Max is 1, so peakHourIdx will be the first hour with count 1 (hour 9)

    // The "Peak hour" element should contain an AM/PM time, not a "9:00" style
    expect(await screen.findByText(/peak hour/i)).toHaveTextContent('9am')
  })
})

describe('App loading behavior', () => {
  it('shows wrapped stats after loading a ZIP export', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /import/i }))
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    const zipFile = await makeZipWithExport()
    await user.upload(input, zipFile)

    expect(await screen.findByRole('heading', { name: /your coffee wrapped/i })).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument() // total brews
    expect(screen.getByText('Ethiopia Yirgacheffe')).toBeInTheDocument()
  })

  it('highlights the selected year in the header and picker', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /import/i }))
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error('file input missing')
    const zipFile = await makeZipWithExport()
    await user.upload(input, zipFile)

    await screen.findByRole('heading', { name: /your coffee wrapped/i })

    // "All" mode: no year highlighted
    expect(screen.getByRole('button', { name: 'All' })).toHaveClass('active')
    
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
