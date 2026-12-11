import { describe, expect, it } from 'vitest'
import type { ShareCardModel } from '../domain/shareCard'
import { cardToSvg } from './renderCard'

function model(overrides: Partial<ShareCardModel> = {}): ShareCardModel {
  return {
    title: 'Your Coffee Wrapped',
    periodLabel: '2025',
    persona: 'The Ritualist',
    headline: [
      { value: '1,234', label: 'brews' },
      { value: '1.3 kg', label: 'coffee used' },
      { value: '7 days', label: 'longest streak' },
      { value: '8.5', label: 'avg rating' },
    ],
    topBean: 'Ethiopia Yirgacheffe',
    topMethod: 'V60',
    footer: 'Made with coffee-wrapped',
    ...overrides,
  }
}

describe('cardToSvg', () => {
  it('renders a fixed 1080x1350 canvas with a background rect', () => {
    const svg = cardToSvg(model())

    expect(svg).toContain('viewBox="0 0 1080 1350"')
    expect(svg).toContain('width="1080"')
    expect(svg).toContain('height="1350"')
    expect(svg).toMatch(/<rect width="1080" height="1350" fill="[^"]+"/)
  })

  it('includes every headline value and label', () => {
    const svg = cardToSvg(model())

    for (const entry of model().headline) {
      expect(svg).toContain(entry.value)
      expect(svg).toContain(entry.label.toUpperCase())
    }
  })

  it('includes the title, period, persona, favourites, and footer', () => {
    const svg = cardToSvg(model())

    expect(svg).toContain('Your Coffee Wrapped')
    expect(svg).toContain('2025')
    expect(svg).toContain('The Ritualist')
    expect(svg).toContain('Ethiopia Yirgacheffe')
    expect(svg).toContain('V60')
    expect(svg).toContain('Made with coffee-wrapped')
  })

  it('omits missing favourites instead of rendering a placeholder', () => {
    const svg = cardToSvg(model({ topBean: null, topMethod: null }))

    expect(svg).not.toContain('TOP BEAN')
    expect(svg).not.toContain('TOP METHOD')
    expect(svg).not.toContain('Unknown')
    expect(svg).not.toContain('undefined')
  })

  it('escapes XML special characters in user-provided text', () => {
    const svg = cardToSvg(
      model({ topBean: 'A & B <Coffee>', topMethod: '"Quoted" roast' }),
    )

    expect(svg).toContain('A &amp; B &lt;Coffee&gt;')
    expect(svg).toContain('&quot;Quoted&quot; roast')
    expect(svg).not.toContain('<Coffee>')
  })

  it('labels the all-time period without changing the layout', () => {
    const svg = cardToSvg(model({ periodLabel: 'all time' }))

    expect(svg).toContain('all time')
    expect(svg).toContain('viewBox="0 0 1080 1350"')
  })
})
