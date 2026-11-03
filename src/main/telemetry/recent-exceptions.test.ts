import { describe, expect, it } from 'vitest'
import { RecentExceptions } from './recent-exceptions'

const MINUTE = 60_000

describe('RecentExceptions', () => {
  it('starts empty and lists what was added, oldest first', () => {
    const recent = new RecentExceptions()
    expect(recent.ids()).toEqual([])
    recent.add('a')
    recent.add('b')
    expect(recent.ids()).toEqual(['a', 'b'])
  })

  it('keeps the last 10', () => {
    const recent = new RecentExceptions()
    for (let i = 0; i < 12; i++) recent.add(`id-${i}`)
    expect(recent.ids()).toHaveLength(10)
    expect(recent.ids()[0]).toBe('id-2')
    expect(recent.ids()[9]).toBe('id-11')
  })

  it('forgets an id after 10 minutes', () => {
    let now = 0
    const recent = new RecentExceptions(() => now)
    recent.add('old')
    now = 9 * MINUTE
    recent.add('new')
    expect(recent.ids()).toEqual(['old', 'new'])
    now = 10 * MINUTE + 1
    expect(recent.ids()).toEqual(['new'])
  })
})
