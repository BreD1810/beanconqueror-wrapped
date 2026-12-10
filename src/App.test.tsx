import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { localSeconds, makeBrew, makeExport, makeZip } from './test/fixtures'

type User = ReturnType<typeof userEvent.setup>

async function importZip(user: User, file: File): Promise<void> {
  await user.click(screen.getByRole('button', { name: /import/i }))
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('file input missing')
  await user.upload(input, file)
}

/** Three 2025 brews at 09:30, 14:45 and 22:00 local time, so the peak hour is 9am. */
function makeSingleYearExport() {
  return makeExport({
    BREWS: [
      makeBrew({
        bean_weight_in: undefined,
        grind_weight: 18,
        rating: undefined,
        method_of_preparation: undefined,
        config: { uuid: 'w1', unix_timestamp: localSeconds(2025, 7, 1, 9, 30) },
      }),
      makeBrew({
        bean_weight_in: undefined,
        grind_weight: 16,
        rating: undefined,
        method_of_preparation: undefined,
        config: { uuid: 'w2', unix_timestamp: localSeconds(2025, 7, 2, 14, 45) },
      }),
      makeBrew({
        bean_weight_in: undefined,
        grind_weight: 17,
        rating: undefined,
        method_of_preparation: undefined,
        config: { uuid: 'w3', unix_timestamp: localSeconds(2025, 7, 3, 22, 0) },
      }),
    ],
  })
}

describe('App landing page', () => {
  it('renders the landing page', async () => {
    render(<App />)

    await screen.findByRole('heading', { name: /coffee wrapped/i })
    expect(screen.getByRole('button', { name: /import/i })).toBeInTheDocument()
  })

  it('displays peak hour in AM/PM format', async () => {
    const user = userEvent.setup()
    const zipFile = await makeZip({
      files: { 'Beanconqueror.json': makeSingleYearExport() },
      name: 'single_year.zip',
    })

    render(<App />)
    await importZip(user, zipFile)

    expect(await screen.findByText(/peak hour/i)).toHaveTextContent('9am')
  })
})

describe('App loading behavior', () => {
  it('shows wrapped stats after loading a ZIP export', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())

    expect(await screen.findByRole('heading', { name: /your coffee wrapped/i })).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument() // total brews
    expect(screen.getByText('Ethiopia Yirgacheffe')).toBeInTheDocument()
  })

  it('highlights the selected year in the header and picker', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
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
