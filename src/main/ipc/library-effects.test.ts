import { describe, expect, it, vi } from 'vitest'
import { IPC_CHANNELS } from '@shared/ipc'
import type { HandlerContext } from './context'

const queue = vi.hoisted(() => ({
  cancel: vi.fn(),
  enqueue: vi.fn(async () => {}),
  deps: null as null | { onFinished: (run: Record<string, unknown>) => void }
}))
vi.mock('../ai/inference-queue', () => ({
  InferenceQueue: class {
    cancel = queue.cancel
    enqueue = queue.enqueue
    constructor(deps: typeof queue.deps) {
      queue.deps = deps
    }
  }
}))

import { countsChanged, mockupsArrived, mockupsLeft } from './library-effects'

// A pile (10) with members 11 and 12; 20 is a mockup on its own.
const members: Record<number, number[]> = { 10: [10, 11, 12], 20: [20] }

const makeCtx = () => {
  const push = vi.fn()
  const track = vi.fn()
  const ctx = {
    telemetry: { get: () => ({ track }) },
    repo: {
      piles: { collectGroupIds: (id: number) => members[id] ?? [id] },
      inbox: { getCounts: () => ({ toSort: 1, toStash: 0, sniffing: 0, trash: 0 }) }
    },
    ai: { activeProvider: async () => null },
    push
  } as unknown as HandlerContext
  return { ctx, push, track }
}

describe('library effects', () => {
  it('cancels a pile together with its members, once each', () => {
    const { ctx } = makeCtx()
    mockupsLeft(ctx, [10, 11, 20])
    expect(queue.cancel).toHaveBeenCalledWith([10, 11, 12, 20])
  })

  it('queues a pile together with its members', () => {
    const { ctx } = makeCtx()
    mockupsArrived(ctx, [10])
    expect(queue.enqueue).toHaveBeenCalledWith([10, 11, 12])
  })

  it('logs a failed enqueue instead of throwing into the caller', async () => {
    const { ctx } = makeCtx()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    queue.enqueue.mockRejectedValueOnce(new Error('boom'))
    expect(() => mockupsArrived(ctx, [20])).not.toThrow()
    await vi.waitFor(() => expect(error).toHaveBeenCalled())
    error.mockRestore()
  })

  it('sends ai_suggestion_finished for each finished run, with a reason only when it failed', () => {
    const { ctx, track } = makeCtx()
    mockupsArrived(ctx, [20])
    queue.deps!.onFinished({ modelId: 'qwen3-vl-4b', durationMs: 4100, ok: true, variant: false })
    queue.deps!.onFinished({
      modelId: null,
      durationMs: 90,
      ok: false,
      reason: 'bad_reply',
      variant: true
    })
    expect(track).toHaveBeenNthCalledWith(1, 'ai_suggestion_finished', {
      model_id: 'qwen3-vl-4b',
      duration_ms: 4100,
      ok: true,
      variant: false
    })
    expect(track).toHaveBeenNthCalledWith(2, 'ai_suggestion_finished', {
      model_id: 'none',
      duration_ms: 90,
      ok: false,
      reason: 'bad_reply',
      variant: true
    })
  })

  it('pushes the counts', () => {
    const { ctx, push } = makeCtx()
    countsChanged(ctx)
    expect(push).toHaveBeenCalledWith(IPC_CHANNELS.INBOX_COUNTS_CHANGED, {
      toSort: 1,
      toStash: 0,
      sniffing: 0,
      trash: 0
    })
  })
})
