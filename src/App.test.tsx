import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { localSeconds, makeBean, makeBrew, makeExport, makeZip } from './test/fixtures'

type User = ReturnType<typeof userEvent.setup>

async function importZip(user: User, file: File): Promise<void> {
  await user.upload(screen.getByLabelText(/import/i), file)
}

/** Leave the story via "Skip to stats" and wait for the stats page. */
export async function skipStory(user: User): Promise<void> {
  await screen.findByRole('button', { name: /skip to stats/i })
  await user.click(screen.getByRole('button', { name: /skip to stats/i }))
  await screen.findByRole('button', { name: /load a different file/i })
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
  it('renders the landing page with a focusable import control', () => {
    render(<App />)

    screen.getByRole('heading', { name: /coffee wrapped/i })
    const input = screen.getByLabelText(/import/i)
    expect(input).toBeInTheDocument()
    // Visually hidden instead of `hidden`, so keyboard users can reach it.
    expect(input).toHaveClass('visually-hidden')
    expect(input).not.toHaveAttribute('hidden')
  })

  it('displays peak hour in AM/PM format', async () => {
    const user = userEvent.setup()
    const zipFile = await makeZip({
      files: { 'Beanconqueror.json': makeSingleYearExport() },
      name: 'single_year.zip',
    })

    render(<App />)
    await importZip(user, zipFile)
    await skipStory(user)

    expect(await screen.findByText(/peak hour/i)).toHaveTextContent('9am')
  })
})

describe('App loading behavior', () => {
  it('shows wrapped stats for the newest year by default', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)

    await screen.findByRole('heading', { name: /your coffee wrapped/i })
    expect(screen.getByText(/3 brews logged/)).toBeInTheDocument()
    expect(screen.getByText('Ethiopia Yirgacheffe')).toBeInTheDocument()
  })

  it('defaults to the newest year and lets the picker switch to All', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)
    await screen.findByRole('heading', { name: /your coffee wrapped/i })

    const order = [...document.querySelectorAll('.year-picker .year-btn')].map((el) => el.textContent)
    expect(order).toEqual(['2024', '2025', 'All'])

    const newest = screen.getByRole('button', { name: '2025' })
    expect(newest).toHaveAttribute('aria-pressed', 'true')
    expect(newest).toHaveClass('active')
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false')
    expect(document.querySelector('.hero-header .year.active')).toHaveTextContent('2025')

    await user.click(screen.getByRole('button', { name: 'All' }))

    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '2025' })).toHaveAttribute('aria-pressed', 'false')
    expect(document.querySelector('.hero-header .year.active')).toBeNull()
    expect(document.querySelector('.hero-header .year')).toHaveTextContent('All time')
    expect(screen.getByText(/4 brews logged/)).toBeInTheDocument()
  })

  it('renders the top roasters panel', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)

    const heading = await screen.findByRole('heading', { name: /top roasters/i })
    expect(within(heading.closest('.panel') as HTMLElement).getByText('Roasty Co')).toBeInTheDocument()
  })

  it('shows an error for an unusable file and clears it on the next import', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.upload(
      screen.getByLabelText(/import/i),
      new File(['not a zip'], 'broken.zip', { type: 'application/zip' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not parse/i)

    await importZip(user, await makeZip())
    await skipStory(user)

    expect(await screen.findByRole('heading', { name: /your coffee wrapped/i })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('returns to the landing page when reset', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)
    await screen.findByRole('heading', { name: /your coffee wrapped/i })

    await user.click(screen.getByRole('button', { name: /load a different file/i }))

    expect(screen.getByRole('heading', { name: /coffee wrapped/i })).toBeInTheDocument()
  })

  it('shows the story deck by default on import and the outro leads to stats', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())

    // Story should be the first thing shown.
    expect(screen.getByText(/brews logged/)).toHaveTextContent('3 brews logged')
    expect(screen.getByRole('status')).toHaveTextContent(/slide 1 of \d+/i)
    expect(screen.getByRole('button', { name: /skip to stats/i })).toBeInTheDocument()

    // Jump to the outro and leave via its button.
    await user.keyboard('{End}')
    await user.click(screen.getByRole('button', { name: /see full stats/i }))

    // The stats page (and its year picker) is now visible.
    expect(await screen.findByRole('button', { name: '2025' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /skip to stats/i })).toBeNull()
  })

  it('labels story navigation and hides decorative icons from assistive tech', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())

    // Explicit names survive the arrow glyphs being hidden from screen readers.
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    expect(screen.getByRole('button', { name: /skip to stats/i })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(document.querySelector('.intro-icon')).toHaveAttribute('aria-hidden', 'true')
    expect(document.querySelector('.progress-track')).toHaveAttribute('aria-hidden', 'true')
  })

  it('offers the share card on the card slide and in the stats footer', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())

    // The card slide sits directly before the outro.
    await user.keyboard('{End}')
    await user.keyboard('{ArrowLeft}')
    expect(await screen.findByRole('button', { name: /download card/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /skip to stats/i }))
    expect(await screen.findByRole('button', { name: /download card/i })).toBeInTheDocument()
  })

  it('shows streak, lifecycle, and year-over-year panels with delta badges', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)

    expect(
      await screen.findByRole('heading', { name: /streaks & consistency/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /bean lifecycle/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /year over year/i })).toBeInTheDocument()

    // Cost coverage is stated explicitly, and the sparkline keeps every year.
    expect(screen.getByText(/based on 3 of 3 brews/i)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /brews per year/i })).toBeInTheDocument()

    // The calendar has a previous year, so the stat cards carry deltas.
    expect(screen.getAllByLabelText(/vs 2024/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /replay story/i })).toBeInTheDocument()
  })

  it('hides year-over-year data when there is no previous period', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)

    await user.click(screen.getByRole('button', { name: 'All' }))

    expect(screen.queryByRole('heading', { name: /year over year/i })).toBeNull()
    expect(screen.queryByRole('img', { name: /brews per year/i })).toBeNull()
  })

  it('replays the story without resetting the selected year', async () => {
    const user = userEvent.setup()
    render(<App />)

    await importZip(user, await makeZip())
    await skipStory(user)

    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: /replay story/i }))
    expect(await screen.findByRole('status')).toHaveTextContent(/slide 1 of/i)

    await skipStory(user)
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('skips the story for a bean-only year', async () => {
    const user = userEvent.setup()
    render(<App />)

    const beanOnly = makeExport({
      BREWS: [],
      BEANS: [
        makeBean({
          config: { uuid: 'bean-1', unix_timestamp: localSeconds(2025, 0, 1) },
        }),
      ],
    })

    await importZip(user, await makeZip({ files: { 'Beanconqueror.json': beanOnly } }))

    // No story controls or slides; the stats page is shown directly.
    expect(screen.queryByRole('button', { name: /skip to stats/i })).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(await screen.findByRole('heading', { name: /your coffee wrapped/i })).toBeInTheDocument()
    expect(screen.getByText(/0 brews logged/)).toBeInTheDocument()
  })
})
