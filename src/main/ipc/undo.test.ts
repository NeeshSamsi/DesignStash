import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { IPC_CHANNELS, type IpcResult } from '@shared/ipc'

const handlers = vi.hoisted(
  () => new Map<string, (event: unknown, args: unknown) => Promise<unknown>>()
)
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (event: unknown, args: unknown) => Promise<unknown>) =>
      handlers.set(channel, fn)
  }
}))

import { createSettingsStore } from '../settings'
import type { UndoMenuItems } from '../undo/menu-items'
import { createUndoService, type UndoService } from '../undo/undo-service'
import type { HandlerContext } from './context'
import { registerUndoHandlers } from './undo'

const call = async <T = unknown>(channel: string, args?: unknown): Promise<T> => {
  const res = (await handlers.get(channel)!(null, args)) as IpcResult<T>
  if (!res.success) throw new Error(`${channel}: ${res.error.message}`)
  return res.data
}

let dir: string
let undo: UndoService
let menus: UndoMenuItems[]
let editField: Mock<(direction: 'undo' | 'redo') => void>
let pushed: Mock<(channel: string, payload: unknown) => void>
const ran: unknown[] = []
const track = vi.fn()

beforeEach(() => {
  handlers.clear()
  track.mockClear()
  ran.length = 0
  menus = []
  editField = vi.fn<(direction: 'undo' | 'redo') => void>()
  dir = mkdtempSync(join(tmpdir(), 'ds-undo-ipc-'))
  undo = createUndoService({
    data: {
      run: (op) => {
        ran.push(op)
        return { ok: true }
      }
    },
    settings: createSettingsStore(dir),
    push: () => {},
    menu: (items) => menus.push(items),
    editField
  })
  pushed = vi.fn()
  // Only the counts are read: the sidebar is told after every step that ran.
  const repo = {
    inbox: { getCounts: () => ({ toSort: 1, toStash: 0, sniffing: 0, trash: 2 }) },
    // The fake ops change nothing, so the AI queue only hears that these mockups left.
    mockups: { getMockup: () => undefined },
    piles: { collectGroupIds: (id: number) => [id] }
  }
  registerUndoHandlers({
    undo,
    repo,
    push: pushed,
    telemetry: { get: () => ({ track }) }
  } as unknown as HandlerContext)
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

const trash = (id: number) =>
  undo.record({
    label: 'Move to Trash',
    undo: { kind: 'restore', payload: { ids: [id] } },
    redo: { kind: 'trash', payload: { ids: [id], origin: 'import' } },
    targets: [{ kind: 'mockup', id }]
  })!

describe('undo_used telemetry', () => {
  it('names the kind of action undone and how it was undone, never what it touched', async () => {
    trash(1)
    trash(2)
    await call(IPC_CHANNELS.UNDO_RUN, { via: 'keyboard' })
    expect(track).toHaveBeenLastCalledWith('undo_used', { kind: 'move_to_trash', via: 'keyboard' })
    const entry = undo.history.state().entries[0]!.id
    await call(IPC_CHANNELS.UNDO_ENTRY, { id: entry, via: 'toast' })
    expect(track).toHaveBeenLastCalledWith('undo_used', { kind: 'move_to_trash', via: 'toast' })
  })

  it('counts an undo, not a redo, and nothing when there was nothing to undo', async () => {
    await call(IPC_CHANNELS.UNDO_RUN)
    trash(1)
    await call(IPC_CHANNELS.UNDO_RUN)
    track.mockClear()
    await call(IPC_CHANNELS.REDO_RUN)
    expect(track).not.toHaveBeenCalled()
  })

  it('drops the numbers from an import’s name', async () => {
    undo.record({
      label: 'Import of 12 mockups',
      undo: { kind: 'restore', payload: { ids: [5] } },
      redo: { kind: 'trash', payload: { ids: [5], origin: 'import' } },
      targets: [{ kind: 'mockup', id: 5 }]
    })
    await call(IPC_CHANNELS.UNDO_RUN)
    expect(track).toHaveBeenLastCalledWith('undo_used', { kind: 'import_of_mockups' })
  })
})

describe('undo handlers', () => {
  it('undo:run and redo:run walk the app history', async () => {
    trash(1)
    expect(await call(IPC_CHANNELS.UNDO_RUN)).toEqual({ status: 'done', label: 'Move to Trash' })
    expect(await call(IPC_CHANNELS.REDO_RUN)).toEqual({ status: 'done', label: 'Move to Trash' })
    expect(ran).toEqual([
      { kind: 'restore', payload: { ids: [1] } },
      { kind: 'trash', payload: { ids: [1], origin: 'import' } }
    ])
  })

  it('says when there is nothing to undo, and tells the sidebar nothing', async () => {
    expect(await call(IPC_CHANNELS.UNDO_RUN)).toEqual({ status: 'empty' })
    expect(pushed).not.toHaveBeenCalled()
  })

  it('tells the sidebar its counts after an undo, a redo or a toast’s undo', async () => {
    const id = trash(1)
    await call(IPC_CHANNELS.UNDO_RUN)
    await call(IPC_CHANNELS.REDO_RUN)
    await call(IPC_CHANNELS.UNDO_ENTRY, { id })
    expect(pushed.mock.calls.filter(([c]) => c === IPC_CHANNELS.INBOX_COUNTS_CHANGED)).toEqual([
      [IPC_CHANNELS.INBOX_COUNTS_CHANGED, { toSort: 1, toStash: 0, sniffing: 0, trash: 2 }],
      [IPC_CHANNELS.INBOX_COUNTS_CHANGED, { toSort: 1, toStash: 0, sniffing: 0, trash: 2 }],
      [IPC_CHANNELS.INBOX_COUNTS_CHANGED, { toSort: 1, toStash: 0, sniffing: 0, trash: 2 }]
    ])
  })

  it('undo:entry undoes a toast’s own entry, and says when a newer action blocks it', async () => {
    const older = trash(1)
    const newer = trash(1)
    expect(await call(IPC_CHANNELS.UNDO_ENTRY, { id: older })).toEqual({
      status: 'blocked',
      label: 'Move to Trash',
      blockedBy: newer
    })
    expect(await call(IPC_CHANNELS.UNDO_ENTRY, { id: newer })).toEqual({
      status: 'done',
      label: 'Move to Trash'
    })
  })

  it('undo:context sets the Edit menu’s labels', async () => {
    trash(1)
    await call(IPC_CHANNELS.UNDO_CONTEXT, { context: 'flow' })
    expect(menus.at(-1)?.undo.label).toBe('Undo')
    await call(IPC_CHANNELS.UNDO_CONTEXT, { context: 'app' })
    expect(menus.at(-1)?.undo.label).toBe('Undo Move to Trash')
  })

  it('undo:field sends a field’s own undo to the window', async () => {
    await call(IPC_CHANNELS.UNDO_FIELD, { direction: 'redo' })
    expect(editField).toHaveBeenCalledWith('redo')
  })

  it('undo:record-discard keeps the values and gives the toast its entry', async () => {
    const values = { title: 'Tote bag', description: '', tagIds: [] }
    const { undoEntryId } = await call<{ undoEntryId: number }>(IPC_CHANNELS.UNDO_RECORD_DISCARD, {
      mockupId: 5,
      values
    })
    expect(await call(IPC_CHANNELS.UNDO_ENTRY, { id: undoEntryId })).toEqual({
      status: 'done',
      label: 'Discard changes',
      renderer: { kind: 'reopen-editor', mockupId: 5, values }
    })
  })
})
