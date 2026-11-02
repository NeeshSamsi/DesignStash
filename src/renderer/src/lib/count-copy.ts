import { agree, allMockups, capital, mockups } from './plural'

/** Copy that changes with how many mockups it is about. Pure, so each count can be tested. */

/** Sort's Finish later dialog: "Both mockups wait in To sort…". */
export const finishLaterNote = (total: number): string =>
  `Your piles so far are kept. ${capital(allMockups(total))} ${agree(total, 'waits', 'wait')} in To sort until you come back.`

/** The toast after Disband: where the freed mockups went. */
export const onTheirOwn = (n: number): string =>
  `${mockups(n)} ${agree(n, 'is', 'are')} on ${agree(n, 'its', 'their')} own`

/** The toast after a toss. */
export const tossedNote = (n: number): { title: string; description: string } => ({
  title: `Tossed ${mockups(n)}`,
  description: agree(n, 'It’s in Trash', 'They’re in Trash')
})

export const couldNotToss = (n: number): string =>
  `Couldn’t toss ${agree(n, 'that', 'those')}. Try again.`

/** The strip over the Library while mockups wait in To sort. */
export const waitingHint = (waiting: number, copying: boolean): string =>
  copying
    ? `Still copying. ${agree(waiting, 'It lands', 'They land')} in To sort as ${agree(waiting, 'it arrives', 'they arrive')}, so you can start on what is here.`
    : `${agree(waiting, 'It landed', 'They landed')} in To sort. Sort ${agree(waiting, 'it', 'them')} into ${agree(waiting, 'a pile', 'piles')}, then look ${agree(waiting, 'it', 'them')} over to stash ${agree(waiting, 'it', 'them')}.`

/** The Library menu on a selection of n. */
export const selectionMenuLabels = (
  n: number,
  allStarred: boolean
): { pile: string; star: string; trash: string } => ({
  pile: `New pile from ${mockups(n)}`,
  star: allStarred
    ? agree(n, 'Remove star', `Remove star from ${n}`)
    : agree(n, 'Star', `Star ${n}`),
  trash: agree(n, 'Move to Trash', `Move ${n} to Trash`)
})

export const pileStashedNote = (n: number): string => `Pile stashed · ${mockups(n)}`
