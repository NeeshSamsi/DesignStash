import { useLibraryStore } from '@renderer/stores/libraryStore'

/**
 * Where a mockup sits in the search typed on the library page, for telemetry. Only whether a search
 * is on and the place among its results travel to main (it turns the place into a range). The
 * words typed never do.
 */
export function searchContext(mockupId: number): { searchActive: boolean; resultPosition?: number } {
  const { query, items } = useLibraryStore.getState()
  const searchActive = query.trim() !== ''
  const index = searchActive ? items.findIndex((item) => item.id === mockupId) : -1
  return { searchActive, ...(index >= 0 ? { resultPosition: index + 1 } : {}) }
}
