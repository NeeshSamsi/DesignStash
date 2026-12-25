import { describe, expect, it } from 'vitest'
import { agree, allMockups, allOf, capital, formatCount, mockups, pluralise } from './plural'

describe('counts in copy', () => {
  it('writes a count with its noun at 0, 1, 2 and 5', () => {
    expect([0, 1, 2, 5].map(mockups)).toEqual(['0 mockups', '1 mockup', '2 mockups', '5 mockups'])
    expect(mockups(1204)).toBe('1,204 mockups')
    expect([1, 2].map((n) => pluralise(n, 'PSD turned', 'PSDs turned'))).toEqual([
      '1 PSD turned',
      '2 PSDs turned'
    ])
    expect(formatCount(1204)).toBe('1,204')
  })

  it('says "the", "both" or "all N" for every one of a set', () => {
    expect([0, 1, 2, 5].map(allMockups)).toEqual([
      'no mockups',
      'the mockup',
      'both mockups',
      'all 5 mockups'
    ])
    expect(allOf(2, 'pile or mockup', 'piles or mockups')).toBe('both piles or mockups')
    expect(allOf(1204, 'file')).toBe('all 1,204 files')
  })

  it('picks the word that agrees with the count', () => {
    expect([0, 1, 2, 5].map((n) => agree(n, 'is', 'are'))).toEqual(['are', 'is', 'are', 'are'])
    expect(agree(1, 'it', 'they')).toBe('it')
    expect(agree(2, 'it', 'they')).toBe('they')
  })

  it('opens a sentence with a capital', () => {
    expect(capital(allMockups(1))).toBe('The mockup')
    expect(capital(allMockups(2))).toBe('Both mockups')
    expect(capital(allMockups(5))).toBe('All 5 mockups')
  })
})
