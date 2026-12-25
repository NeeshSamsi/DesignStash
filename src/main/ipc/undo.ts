import { IPC_CHANNELS } from '@shared/ipc'
import type { UndoRunResult } from '@shared/ipc/undo'
import { TELEMETRY_EVENTS } from '@shared/telemetry'
import { undoKind } from '../telemetry/events'
import type { HandlerContext } from './context'
import { countsChanged, mockupsTouched } from './library-effects'
import { registerIpcHandler } from './register'

/**
 * The app's undo history (design/specs/undo.md): ⌘Z and ⇧⌘Z outside a field or flow, a toast's
 * own Undo, where ⌘Z lands now, a field's own undo through the window, and Discard your changes.
 */
export function registerUndoHandlers(ctx: HandlerContext): void {
  const { undo } = ctx
  // What a step brings back to an inbox gets its suggestions now; what it takes away stops.
  undo.onTouched((ids) => mockupsTouched(ctx, ids))
  /** A step that ran may have moved mockups between the inboxes, Trash and My Stash. */
  const ran = (result: UndoRunResult): UndoRunResult => {
    if (result.status === 'done' || result.status === 'dropped') countsChanged(ctx)
    return result
  }

  /** Telemetry: an undo that ran, by the kind of action and how it was asked for. Redo is not counted. */
  const used = (result: UndoRunResult, via: string | undefined): UndoRunResult => {
    if (result.status === 'done') {
      ctx.telemetry.get().track(TELEMETRY_EVENTS.UNDO_USED, {
        kind: undoKind(result.label),
        ...(via ? { via } : {})
      })
    }
    return result
  }

  registerIpcHandler(IPC_CHANNELS.UNDO_RUN, async (args) =>
    ran(used(await undo.history.undo(), args?.via))
  )
  registerIpcHandler(IPC_CHANNELS.REDO_RUN, async () => ran(await undo.history.redo()))
  registerIpcHandler(IPC_CHANNELS.UNDO_ENTRY, async ({ id, via }) =>
    ran(used(await undo.history.undoEntry(id), via))
  )
  registerIpcHandler(IPC_CHANNELS.UNDO_CONTEXT, ({ context }) => undo.setContext(context))
  registerIpcHandler(IPC_CHANNELS.UNDO_FIELD, ({ direction }) => undo.editField(direction))
  registerIpcHandler(IPC_CHANNELS.UNDO_RECORD_DISCARD, ({ mockupId, values }) => ({
    undoEntryId: undo.recordDiscard(mockupId, values)
  }))
}
