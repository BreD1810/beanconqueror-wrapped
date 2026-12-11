import { describe, expect, it } from 'vitest'
import {
  formatCost,
  formatDays,
  formatHour,
  formatInt,
  formatMass,
  formatRating,
  formatSignedPercent,
  formatVolume,
} from './format'

describe('formatInt', () => {
  it('adds thousands separators', () => {
    expect(formatInt(1000)).toBe('1,000')
    expect(formatInt(12345)).toBe('12,345')
  })
})

describe('formatMass', () => {
  it('uses grams below 1 kg', () => {
    expect(formatMass(0)).toBe('0 g')
    expect(formatMass(999)).toBe('999 g')
  })

  it('uses kilograms from 1 kg upward', () => {
    expect(formatMass(1000)).toBe('1.0 kg')
    expect(formatMass(1250)).toBe('1.3 kg')
    expect(formatMass(12345)).toBe('12.3 kg')
  })
})

describe('formatVolume', () => {
  it('uses millilitres below 1 L', () => {
    expect(formatVolume(0)).toBe('0 ml')
    expect(formatVolume(999)).toBe('999 ml')
  })

  it('uses litres from 1 L upward', () => {
    expect(formatVolume(1000)).toBe('1.0 L')
    expect(formatVolume(1500)).toBe('1.5 L')
  })
})

describe('formatHour', () => {
  it('formats midnight and noon as 12', () => {
    expect(formatHour(0)).toBe('12am')
    expect(formatHour(12)).toBe('12pm')
  })

  it('formats morning and evening hours as AM/PM', () => {
    expect(formatHour(9)).toBe('9am')
    expect(formatHour(11)).toBe('11am')
    expect(formatHour(13)).toBe('1pm')
    expect(formatHour(23)).toBe('11pm')
  })
})

describe('formatRating', () => {
  it('shows one decimal place', () => {
    expect(formatRating(4)).toBe('4.0')
    expect(formatRating(8.54)).toBe('8.5')
  })
})

describe('formatDays', () => {
  it('uses a singular unit for one day', () => {
    expect(formatDays(0)).toBe('0 days')
    expect(formatDays(1)).toBe('1 day')
    expect(formatDays(12)).toBe('12 days')
  })
})

describe('formatCost', () => {
  it('shows bare two-decimal values with no currency guess', () => {
    expect(formatCost(1.5)).toBe('1.50')
    expect(formatCost(12.345)).toBe('12.35')
  })
})

describe('formatSignedPercent', () => {
  it('rounds and includes the sign', () => {
    expect(formatSignedPercent(0.125)).toBe('+13%')
    expect(formatSignedPercent(-0.08)).toBe('-8%')
    expect(formatSignedPercent(0)).toBe('0%')
    expect(formatSignedPercent(0.004)).toBe('0%')
  })
})
