import { afterEach, describe, expect, it, vi } from 'vitest'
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

import { attachLogFile } from '../logger'
import { registerIpcHandler, setIpcErrorReporter } from './register'

function logLines(): string[] {
  const lines: string[] = []
  attachLogFile({ write: (l) => lines.push(l), tail: () => lines.join('\n') })
  return lines
}

const call = async (channel: string): Promise<IpcResult<unknown>> =>
  (await handlers.get(channel)!(null, undefined)) as IpcResult<unknown>

afterEach(() => {
  attachLogFile(null)
  setIpcErrorReporter(null)
  handlers.clear()
  vi.restoreAllMocks()
})

describe('registerIpcHandler', () => {
  it('writes a handler that throws to the log file, with its channel', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const lines = logLines()
    registerIpcHandler(IPC_CHANNELS.APP_INFO, () => {
      throw new Error('disk full')
    })

    const res = await call(IPC_CHANNELS.APP_INFO)

    expect(res).toMatchObject({ success: false, error: { code: 'UNEXPECTED_ERROR' } })
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^\[ERROR\] .*app:info.*Error: disk full/)
  })

  it('writes a reply that breaks its contract to the log file', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const lines = logLines()
    registerIpcHandler(IPC_CHANNELS.APP_INFO, () => ({}) as never)

    const res = await call(IPC_CHANNELS.APP_INFO)

    expect(res).toMatchObject({ success: false, error: { code: 'INTERNAL_ERROR' } })
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^\[ERROR\] .*app:info/)
  })

  describe('the error reporter', () => {
    it('hears about a handler that throws, with its channel', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const report = vi.fn()
      setIpcErrorReporter(report)
      const err = new Error('disk full')
      registerIpcHandler(IPC_CHANNELS.APP_INFO, () => {
        throw err
      })

      const res = await call(IPC_CHANNELS.APP_INFO)

      expect(res).toMatchObject({ success: false, error: { code: 'UNEXPECTED_ERROR' } })
      expect(report).toHaveBeenCalledExactlyOnceWith(err, IPC_CHANNELS.APP_INFO)
    })

    it('hears about a reply that breaks its contract, without the reply’s contents', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const report = vi.fn()
      setIpcErrorReporter(report)
      registerIpcHandler(IPC_CHANNELS.APP_INFO, () => ({ name: 'Acme hero.psd' }) as never)

      await call(IPC_CHANNELS.APP_INFO)

      expect(report).toHaveBeenCalledOnce()
      const [err, channel] = report.mock.calls[0]! as [Error, string]
      expect(channel).toBe(IPC_CHANNELS.APP_INFO)
      expect(err.message).toBe('Response validation failed')
      expect(err.message).not.toContain('Acme')
    })

    it('does not hear about a request the contract refused or a handler that worked', async () => {
      const report = vi.fn()
      setIpcErrorReporter(report)
      registerIpcHandler(IPC_CHANNELS.APP_RENDERER_ERROR, () => {})
      registerIpcHandler(IPC_CHANNELS.APP_RELOAD, () => ({ reloading: true }))

      const refused = await handlers.get(IPC_CHANNELS.APP_RENDERER_ERROR)!(null, { source: 'no' })
      const worked = await call(IPC_CHANNELS.APP_RELOAD)

      expect(refused).toMatchObject({ success: false, error: { code: 'INVALID_REQUEST' } })
      expect(worked).toMatchObject({ success: true })
      expect(report).not.toHaveBeenCalled()
    })

    it('a reporter that throws still leaves the normal failed reply', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      setIpcErrorReporter(() => {
        throw new Error('reporter broke')
      })
      registerIpcHandler(IPC_CHANNELS.APP_INFO, () => {
        throw new Error('disk full')
      })

      const res = await call(IPC_CHANNELS.APP_INFO)

      expect(res).toMatchObject({
        success: false,
        error: { code: 'UNEXPECTED_ERROR', message: 'disk full' }
      })
    })
  })
})
