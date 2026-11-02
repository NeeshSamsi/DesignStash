import { describe, expect, it } from 'vitest'
import {
  couldNotToss,
  finishLaterNote,
  onTheirOwn,
  pileStashedNote,
  selectionMenuLabels,
  tossedNote,
  waitingHint
} from './count-copy'

const at = <T>(f: (n: number) => T) => [1, 2, 5].map(f)

describe('copy that changes with the count (1, 2 and 5)', () => {
  it('Sort’s Finish later dialog says the, both or all', () => {
    expect(at(finishLaterNote)).toEqual([
      'Your piles so far are kept. The mockup waits in To sort until you come back.',
      'Your piles so far are kept. Both mockups wait in To sort until you come back.',
      'Your piles so far are kept. All 5 mockups wait in To sort until you come back.'
    ])
  })

  it('Disband says where the mockups went', () => {
    expect(at(onTheirOwn)).toEqual([
      '1 mockup is on its own',
      '2 mockups are on their own',
      '5 mockups are on their own'
    ])
  })

  it('a toss says where it went, and the error says what failed', () => {
    expect(at(tossedNote)).toEqual([
      { title: 'Tossed 1 mockup', description: 'It’s in Trash' },
      { title: 'Tossed 2 mockups', description: 'They’re in Trash' },
      { title: 'Tossed 5 mockups', description: 'They’re in Trash' }
    ])
    expect(at(couldNotToss)).toEqual([
      'Couldn’t toss that. Try again.',
      'Couldn’t toss those. Try again.',
      'Couldn’t toss those. Try again.'
    ])
  })

  it('the waiting strip’s hint agrees, copying or landed', () => {
    expect(at((n) => waitingHint(n, true))).toEqual([
      'Still copying. It lands in To sort as it arrives, so you can start on what is here.',
      'Still copying. They land in To sort as they arrive, so you can start on what is here.',
      'Still copying. They land in To sort as they arrive, so you can start on what is here.'
    ])
    expect(at((n) => waitingHint(n, false))).toEqual([
      'It landed in To sort. Sort it into a pile, then look it over to stash it.',
      'They landed in To sort. Sort them into piles, then look them over to stash them.',
      'They landed in To sort. Sort them into piles, then look them over to stash them.'
    ])
  })

  it('the Library menu on a selection never says "1 mockups"', () => {
    expect(at((n) => selectionMenuLabels(n, false))).toEqual([
      { pile: 'New pile from 1 mockup', star: 'Star', trash: 'Move to Trash' },
      { pile: 'New pile from 2 mockups', star: 'Star 2', trash: 'Move 2 to Trash' },
      { pile: 'New pile from 5 mockups', star: 'Star 5', trash: 'Move 5 to Trash' }
    ])
    expect(at((n) => selectionMenuLabels(n, true).star)).toEqual([
      'Remove star',
      'Remove star from 2',
      'Remove star from 5'
    ])
  })

  it('a stashed pile counts its mockups', () => {
    expect(at(pileStashedNote)).toEqual([
      'Pile stashed · 1 mockup',
      'Pile stashed · 2 mockups',
      'Pile stashed · 5 mockups'
    ])
  })
})
