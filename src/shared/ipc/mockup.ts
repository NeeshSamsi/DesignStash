import { z } from 'zod'
import { IPC_CHANNELS } from '../ipc-channels'
import { CoverChangeSchema, MockupDetailSchema } from '../library'
import { withUndoEntry } from './undo'

/** A single mockup or pile. */
export const mockupContract = {
  [IPC_CHANNELS.MOCKUP_DETAIL]: {
    request: z.object({ mockupId: z.number() }),
    response: MockupDetailSchema
  },
  /** Star or unstar several at once: one action in the undo history. */
  [IPC_CHANNELS.MOCKUP_SET_FAVOURITE]: {
    request: z.object({
      ids: z.array(z.number()).min(1),
      favourite: z.boolean(),
      /** Where the star was pressed, for telemetry. */
      from: z.enum(['card', 'details', 'menu']).optional()
    }),
    response: withUndoEntry(z.object({ favourite: z.boolean() }))
  },
  [IPC_CHANNELS.MOCKUP_UPDATE]: {
    request: z.object({
      mockupId: z.number(),
      /** In a pile, the pile's base (Edit pile details, D3.3): a new one renames every mockup in it. */
      title: z.string().trim().min(1),
      description: z.string(),
      tagIds: z.array(z.number()),
      /** In a pile, this mockup's variation (as `pile:set-variation`). Left out, it stays as it is. */
      variation: z.string().optional()
    }),
    response: withUndoEntry(z.object({ updated: z.boolean() }))
  },
  [IPC_CHANNELS.MOCKUP_OPEN_EXTERNAL]: {
    request: z.object({
      mockupId: z.number(),
      /** Telemetry context from the screen. Nothing the person typed travels here. */
      from: z.enum(['card', 'details', 'menu', 'keyboard', 'look_over']).optional(),
      /** A search is typed on the page it was opened from. */
      searchActive: z.boolean().optional(),
      /** The mockup's place among those results, from 1. Main turns it into a range. */
      resultPosition: z.number().int().min(1).optional()
    }),
    response: z.discriminatedUnion('opened', [
      z.object({ opened: z.literal(true) }),
      z.object({ opened: z.literal(false), reason: z.enum(['no-app', 'failed']) })
    ])
  },
  [IPC_CHANNELS.MOCKUP_SET_COVER]: {
    request: z.object({
      mockupId: z.number(),
      filePath: z.string().min(1),
      /** How the file came in, for telemetry: chosen or pasted (`file`), or dropped. */
      via: z.enum(['file', 'drop']).optional()
    }),
    response: withUndoEntry(CoverChangeSchema)
  },
  [IPC_CHANNELS.MOCKUP_USE_EMBEDDED_COVER]: {
    request: z.object({ mockupId: z.number() }),
    response: withUndoEntry(CoverChangeSchema)
  }
} as const
