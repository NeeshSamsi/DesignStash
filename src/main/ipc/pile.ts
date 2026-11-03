import { IPC_CHANNELS } from '@shared/ipc'
import { TELEMETRY_EVENTS } from '@shared/telemetry'
import { LookOverService } from '../import/look-over-service'
import { StashService } from '../import/stash-service'
import { PileService } from '../library/pile-service'
import { PileTitles } from '../library/pile-titles'
import type { StashResult } from '@shared/approval'
import { pilesOf, undoEntry } from '../undo/undo-service'
import type { HandlerContext } from './context'
import { countsChanged, inferenceQueueFor } from './library-effects'
import { registerIpcHandler } from './register'

/** The four ways a pile in the Library changes that telemetry tells apart. */
type PileAction = 'created' | 'added' | 'removed' | 'disbanded'

export function registerPileHandlers(ctx: HandlerContext): void {
  const { repo, ai, telemetry } = ctx
  // Telemetry: how many mockups were approved into My Stash, whether a model was on, whether it was a
  // pile or a mockup on its own, and how many had their AI words changed by the person. Counts only.
  const approved = async (count: number, kind: 'mockup' | 'pile', edited: number) => {
    telemetry.get().track(TELEMETRY_EVENTS.AI_ITEM_APPROVED, {
      count,
      had_model: (await ai.activeProvider()) !== null,
      kind,
      edited
    })
  }
  /** How many of these mockups the person edited in Look it over. Read before the stash clears the drafts. */
  const editedIn = (ids: number[]) =>
    [...repo.drafts.getDrafts(ids).values()].filter((d) => d.keptFields.length > 0).length
  const piles = new PileService(repo)
  const lookOver = new LookOverService(repo, () => ai.activeProvider())
  const stash = new StashService(repo, lookOver)
  const titles = new PileTitles(repo)
  // A pile waiting in To stash keeps its titles in its drafts: they are made before a title changes.
  const draftsReady = async (pileId: number | null) => {
    if (pileId !== null && repo.mockups.getMockup(pileId)?.stage === 'to_stash')
      await lookOver.draftsFor(pileId)
  }

  // A mockup that joins takes its file marker or number at once; the model then names the pile again (L8).
  const joined = <T extends { pileId: number }>(result: T): T => {
    void inferenceQueueFor(ctx).askPile(result.pileId)
    return result
  }

  /** Runs a pile action as one entry in the undo history, scoped to every pile `ids` touch. */
  const recorded = async <T extends object>(
    label: string,
    ids: number[],
    run: () => T | Promise<T>,
    action?: PileAction
  ) => {
    const { result, record } = await ctx.dataOps.track(
      label,
      { mockupIds: pilesOf(ctx.dataOps.scopes, ids) },
      run
    )
    if (action) telemetry.get().track(TELEMETRY_EVENTS.LIBRARY_PILE_CHANGED, { action })
    return { ...result, ...undoEntry(ctx.undo.record(record)) }
  }

  registerIpcHandler(IPC_CHANNELS.PILE_CREATE, (args) =>
    recorded(
      'New pile',
      args.memberIds,
      () => joined(piles.create(args.memberIds, args.topId)),
      'created'
    )
  )
  registerIpcHandler(IPC_CHANNELS.PILE_ADD, (args) =>
    recorded(
      'Add to pile',
      [args.pileId, ...args.memberIds],
      () => joined(piles.add(args.pileId, args.memberIds)),
      'added'
    )
  )
  registerIpcHandler(IPC_CHANNELS.PILE_MERGE, (args) =>
    recorded(
      'Merge piles',
      [...args.sourceIds, args.targetId],
      () => joined(piles.merge(args.sourceIds, args.targetId)),
      'added'
    )
  )
  registerIpcHandler(IPC_CHANNELS.PILE_SET_TOP, (args) =>
    recorded('Put on top', [args.pileId], () => piles.setTop(args.pileId, args.topId))
  )
  // Disbanding several piles is one action in the undo history. Every id must be a pile, or none
  // is disbanded.
  registerIpcHandler(IPC_CHANNELS.PILE_DISBAND, async (args) => {
    for (const id of args.pileIds) {
      if (!repo.mockups.getMockup(id)?.isGroup) throw new Error(`${id} is not a pile`)
    }
    const { result, record } = await ctx.dataOps.track(
      args.pileIds.length > 1 ? 'Disband piles' : 'Disband pile',
      { mockupIds: pilesOf(ctx.dataOps.scopes, args.pileIds) },
      () => {
        return { freedIds: args.pileIds.flatMap((id) => piles.disband(id).freedIds) }
      }
    )
    telemetry.get().track(TELEMETRY_EVENTS.LIBRARY_PILE_CHANGED, { action: 'disbanded' })
    return { ...result, ...undoEntry(ctx.undo.record(record)) }
  })
  registerIpcHandler(IPC_CHANNELS.PILE_REMOVE, (args) =>
    recorded(
      'Remove from pile',
      [args.pileId],
      () => piles.removeFromPile(args.pileId, args.mockupId),
      'removed'
    )
  )
  registerIpcHandler(IPC_CHANNELS.PILE_MEMBERS, (args) => ({
    items: repo.library.getPileItems(args.pileId)
  }))

  // The drafts a waiting pile needs are made first, so the entry is the rename alone.
  registerIpcHandler(IPC_CHANNELS.PILE_RENAME, async (args) => {
    await draftsReady(args.pileId)
    return recorded('Rename pile', [args.pileId], () => titles.renameBase(args.pileId, args.base))
  })

  registerIpcHandler(IPC_CHANNELS.PILE_SET_VARIATION, async (args) => {
    const m = repo.mockups.getMockup(args.mockupId)
    await draftsReady(m ? (m.isGroup ? m.id : m.groupId) : null)
    return recorded('Edit variation', [args.mockupId], () =>
      titles.setVariation(args.mockupId, args.words, args.source)
    )
  })

  // Stash pile and Stash & next are one action each in the undo history, and in Look it over's own
  // steps: undo puts the mockups back in To stash with their drafts.
  const stashed = async (
    label: string,
    mockupIds: number[],
    kind: 'mockup' | 'pile',
    run: () => Promise<StashResult>
  ) => {
    const edited = editedIn(mockupIds)
    const { result, record } = await ctx.dataOps.track(label, { mockupIds }, run)
    if (!result.ok) return result
    countsChanged(ctx)
    void approved(result.stashedIds.length, kind, edited).catch(() => {})
    return { ...result, ...undoEntry(ctx.undo.record(record)) }
  }

  registerIpcHandler(IPC_CHANNELS.PILE_STASH, (args) =>
    stashed('Stash pile', ctx.dataOps.scopes.pile(args.pileId), 'pile', () =>
      stash.stashPile(args.pileId)
    )
  )

  registerIpcHandler(IPC_CHANNELS.MOCKUP_STASH, (args) =>
    stashed('Stash', [args.mockupId], 'mockup', () => stash.stashSingle(args.mockupId))
  )
}
