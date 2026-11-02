import { describe, expect, it } from 'vitest'
import { stashCheckCopy as copy } from './stash-check-copy'

const at = <T>(f: (n: number) => T) => [1, 2, 5].map(f)

describe('stash check copy at 1, 2 and 5', () => {
  it('counts what was added, removed and ignored', () => {
    expect(at(copy.added)).toEqual([
      'Added 1 file to To sort',
      'Added 2 files to To sort',
      'Added 5 files to To sort'
    ])
    expect(at(copy.removed)).toEqual(['Removed 1 mockup', 'Removed 2 mockups', 'Removed 5 mockups'])
    expect(at(copy.ignored)).toEqual(['Ignored 1 change', 'Ignored 2 changes', 'Ignored 5 changes'])
  })

  it('says that or those when an action fails', () => {
    for (const failed of [copy.couldNotAdd, copy.couldNotRemove, copy.couldNotIgnore]) {
      const [one, two, five] = at(failed)
      expect(one).toContain('that.')
      expect(two).toContain('those.')
      expect(five).toBe(two)
    }
    expect(copy.couldNotAdd(1)).toBe('Couldn’t add that. Try again.')
  })
})
