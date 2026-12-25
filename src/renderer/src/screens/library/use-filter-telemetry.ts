import { useEffect, useRef } from 'react'
import { track } from '@renderer/telemetry'

/**
 * Tells telemetry when the tag filter or Starred changes what the Library shows, with how many tags
 * and categories are ticked. Silent while a search is typed (that is `search_performed`'s), on the
 * first draw (the filter the person left is not a change) and when Starred opens (it is one).
 */
export function useFilterTelemetry(input: {
  tags: number
  categories: number
  starredOnly: boolean
  searching: boolean
}): void {
  const { tags, categories, starredOnly, searching } = input
  const first = useRef(true)
  useEffect(() => {
    const opening = first.current
    first.current = false
    if (searching || (opening && !starredOnly)) return
    track('library_filtered', { tags, categories, starred_only: starredOnly })
    // `searching` only gates: typing or clearing a search is not a filter change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tags, categories, starredOnly])
}
