/** Counts in copy, for the renderer and the main process: one place for the grammar around a number. */

/** 1204 reads as "1,204". */
export const formatCount = (n: number): string => n.toLocaleString('en-US')

/** "1 item", "3 items". Give `many` when the plural is more than an added s ("PSDs turned"). */
export function pluralise(n: number, one: string, many = `${one}s`): string {
  return `${formatCount(n)} ${n === 1 ? one : many}`
}

/** "1 mockup", "1,204 mockups". */
export const mockups = (n: number): string => pluralise(n, 'mockup')

/** "the mockup", "both mockups", "all 5 mockups", "no mockups": every one of a set of n. */
export function allOf(n: number, one: string, many = `${one}s`): string {
  if (n === 0) return `no ${many}`
  if (n === 1) return `the ${one}`
  if (n === 2) return `both ${many}`
  return `all ${formatCount(n)} ${many}`
}

/** "the mockup", "both mockups", "all 5 mockups". */
export const allMockups = (n: number): string => allOf(n, 'mockup')

/** The word that agrees with a count: `agree(n, 'waits', 'wait')`, `agree(n, 'is', 'are')`, `agree(n, 'it', 'they')`. */
export const agree = (n: number, one: string, many: string): string => (n === 1 ? one : many)

/** A sentence that starts with a capital: "The mockup", "Both mockups". */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)
