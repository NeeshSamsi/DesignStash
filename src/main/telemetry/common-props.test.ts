import { describe, expect, it, vi } from 'vitest'
import { chipName, createCommonProps, type CommonPropsSources } from './common-props'

const GB = 1024 ** 3

function sources(over: Partial<CommonPropsSources> = {}): CommonPropsSources {
  return {
    appVersion: '0.1.0',
    osVersion: '26.2',
    cpuModel: 'Apple M2 Pro',
    totalMemoryBytes: 16 * GB,
    launchId: 'launch-1',
    settings: () => ({ activeModelId: 'gemma-4-e4b', onboarded: true }),
    librarySize: () => 12,
    ...over
  }
}

describe('createCommonProps', () => {
  it('has every property the spec lists', () => {
    expect(createCommonProps(sources())()).toEqual({
      $app_version: '0.1.0',
      os_version: '26.2',
      chip: 'M2 Pro',
      ram_gb: 16,
      active_model: 'gemma-4-e4b',
      library_size_bucket: '10-49',
      launch_id: 'launch-1',
      channel: 'beta',
      onboarded: true
    })
  })

  it('reads the active model and onboarded at send time', () => {
    let current: { activeModelId: string | null; onboarded: boolean } = {
      activeModelId: null,
      onboarded: false
    }
    const props = createCommonProps(sources({ settings: () => current }))
    expect(props()).toMatchObject({ active_model: 'none', onboarded: false })
    current = { activeModelId: 'apple', onboarded: true }
    expect(props()).toMatchObject({ active_model: 'apple', onboarded: true })
  })

  it('rounds memory to whole GB', () => {
    expect(createCommonProps(sources({ totalMemoryBytes: 17.2 * GB }))().ram_gb).toBe(17)
  })

  it('counts the library about every 30 seconds, however many events go out', () => {
    let now = 1_000
    const librarySize = vi.fn(() => 5)
    const props = createCommonProps(sources({ librarySize, now: () => now }))

    expect(props().library_size_bucket).toBe('1-9')
    now += 29_000
    librarySize.mockReturnValue(50)
    expect(props().library_size_bucket).toBe('1-9')
    expect(librarySize).toHaveBeenCalledOnce()

    now += 2_000
    expect(props().library_size_bucket).toBe('50-199')
    expect(librarySize).toHaveBeenCalledTimes(2)
  })

  it('says unavailable when no library is open', () => {
    expect(createCommonProps(sources({ librarySize: () => null }))().library_size_bucket).toBe(
      'unavailable'
    )
  })

  it('keeps the last size when the count throws, and never throws itself', () => {
    let now = 0
    const librarySize = vi.fn((): number => 5)
    const props = createCommonProps(sources({ librarySize, now: () => now }))
    expect(props().library_size_bucket).toBe('1-9')

    now += 31_000
    librarySize.mockImplementation(() => {
      throw new Error('The database connection is not open')
    })
    expect(props().library_size_bucket).toBe('1-9')
  })

  it('says unavailable when the very first count throws', () => {
    const props = createCommonProps(
      sources({
        librarySize: () => {
          throw new Error('no database')
        }
      })
    )
    expect(props().library_size_bucket).toBe('unavailable')
  })
})

describe('chipName', () => {
  it.each([
    ['Apple M1', 'M1'],
    ['Apple M2 Pro', 'M2 Pro'],
    ['Apple M3 Max', 'M3 Max'],
    ['', 'unknown']
  ])('%s reads as %s', (model, chip) => {
    expect(chipName(model)).toBe(chip)
  })
})
