import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { track } from '@renderer/telemetry'
import { useFilterTelemetry } from './use-filter-telemetry'

vi.mock('@renderer/telemetry', () => ({ track: vi.fn() }))

const base = { tags: 0, categories: 0, starredOnly: false, searching: false }

beforeEach(() => vi.mocked(track).mockClear())

describe('useFilterTelemetry', () => {
  it('says nothing on the first draw, even with a filter left from before', () => {
    renderHook(() => useFilterTelemetry({ ...base, tags: 2 }))
    expect(track).not.toHaveBeenCalled()
  })

  it('counts a change to the tag filter', () => {
    const { rerender } = renderHook((p) => useFilterTelemetry(p), { initialProps: base })
    rerender({ ...base, tags: 2, categories: 1 })
    expect(track).toHaveBeenCalledWith('library_filtered', {
      tags: 2,
      categories: 1,
      starred_only: false
    })
  })

  it('counts Starred opening', () => {
    renderHook(() => useFilterTelemetry({ ...base, starredOnly: true }))
    expect(track).toHaveBeenCalledWith('library_filtered', {
      tags: 0,
      categories: 0,
      starred_only: true
    })
  })

  it('stays quiet while a search is typed, and when only the search changes', () => {
    const { rerender } = renderHook((p) => useFilterTelemetry(p), { initialProps: base })
    rerender({ ...base, tags: 1, searching: true })
    rerender({ ...base, tags: 1, searching: false })
    expect(track).not.toHaveBeenCalled()
  })
})
