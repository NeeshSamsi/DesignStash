import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IPC_CHANNELS, type IpcResult } from '@shared/ipc'

const handlers = vi.hoisted(
  () => new Map<string, (event: unknown, args: unknown) => Promise<unknown>>()
)
vi.mock('electron', () => ({
  app: { getVersion: () => '1.0.0', getPath: () => '' },
  shell: {},
  ipcMain: {
    handle: (channel: string, fn: (event: unknown, args: unknown) => Promise<unknown>) =>
      handlers.set(channel, fn)
  }
}))
vi.mock('../db/connection', () => ({ getDb: vi.fn(), getSqlite: vi.fn() }))

import { TELEMETRY_EVENTS } from '@shared/telemetry'
import { createSettingsStore, type SettingsStore } from '../settings'
import { startLaunchTelemetry, type LaunchTelemetry } from '../telemetry/launch-telemetry'
import type { PostHogClientLike } from '../telemetry/posthog-telemetry'
import { NoopTelemetry } from '../telemetry/telemetry'
import type { HandlerContext } from './context'
import { registerTelemetryHandlers } from './telemetry'

const call = async <T>(channel: string, args?: unknown): Promise<IpcResult<T>> =>
  (await handlers.get(channel)!(null, args)) as IpcResult<T>

let dir: string
let settings: SettingsStore
let events: Array<{ event: string; properties: Record<string, unknown> }>
let exceptions: number
let shutdown: ReturnType<typeof vi.fn<() => Promise<void>>>
let telemetry: LaunchTelemetry

/** The real telemetry and settings, on a fake PostHog client, so nothing reaches the network. */
function launch(): void {
  const client: PostHogClientLike = {
    capture: ({ event, properties }) => void events.push({ event, properties: properties ?? {} }),
    captureException: () => void exceptions++,
    shutdown
  }
  telemetry = startLaunchTelemetry({
    settings,
    isProd: true,
    isTest: false,
    apiKey: 'phc_test',
    host: undefined,
    system: { appVersion: '0.1.0', osVersion: '26.2', cpuModel: 'Apple M1', totalMemoryBytes: 1 },
    librarySize: () => 0,
    client
  })
  // app_opened went out on launch; these tests are about what follows.
  events.length = 0
  registerTelemetryHandlers({ settings, telemetry } as unknown as HandlerContext)
}

const sentEvents = (): string[] => events.map((e) => e.event)

beforeEach(() => {
  handlers.clear()
  dir = mkdtempSync(join(tmpdir(), 'ds-ipc-telemetry-'))
  settings = createSettingsStore(dir)
  events = []
  exceptions = 0
  shutdown = vi.fn<() => Promise<void>>(async () => {})
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('turning usage data off', () => {
  beforeEach(() => {
    settings.update({ onboarded: true })
    launch()
  })

  it('sends one usage_data_turned_off on the live client, and flushes it', async () => {
    const res = await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, {
      enabled: false,
      where: 'settings'
    })

    expect(res).toEqual({ success: true, data: { enabled: false } })
    expect(sentEvents()).toEqual([TELEMETRY_EVENTS.USAGE_DATA_TURNED_OFF])
    expect(events[0]!.properties).toMatchObject({ where: 'settings' })
    expect(shutdown).toHaveBeenCalledOnce()
    expect(settings.get().telemetryEnabled).toBe(false)
  })

  it('then nothing at all goes out', async () => {
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: false, where: 'settings' })

    await call(IPC_CHANNELS.TELEMETRY_TRACK, { event: TELEMETRY_EVENTS.DETAILS_OPENED })
    telemetry.get().track(TELEMETRY_EVENTS.IMPORT_STARTED)
    telemetry.get().captureError(new Error('boom'))

    expect(telemetry.get()).toBeInstanceOf(NoopTelemetry)
    expect(sentEvents()).toEqual([TELEMETRY_EVENTS.USAGE_DATA_TURNED_OFF])
    expect(exceptions).toBe(0)
  })

  it('says where it was turned off, and defaults to settings', async () => {
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: false })
    expect(events[0]!.properties).toMatchObject({ where: 'settings' })
  })

  it('off again sends nothing more', async () => {
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: false })
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: false })
    expect(sentEvents()).toEqual([TELEMETRY_EVENTS.USAGE_DATA_TURNED_OFF])
    expect(shutdown).toHaveBeenCalledOnce()
  })
})

describe('turning usage data back on', () => {
  it('rebuilds, then sends usage_data_turned_on', async () => {
    settings.update({ onboarded: true, telemetryEnabled: false })
    launch()
    expect(telemetry.get()).toBeInstanceOf(NoopTelemetry)

    const res = await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, {
      enabled: true,
      where: 'settings'
    })

    expect(res).toEqual({ success: true, data: { enabled: true } })
    expect(telemetry.get()).not.toBeInstanceOf(NoopTelemetry)
    expect(sentEvents()).toEqual([TELEMETRY_EVENTS.USAGE_DATA_TURNED_ON])
    expect(events[0]!.properties).toMatchObject({ where: 'settings' })
  })

  it('sends again after it was off in this launch', async () => {
    settings.update({ onboarded: true })
    launch()
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: false })
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: true })
    await call(IPC_CHANNELS.TELEMETRY_TRACK, { event: TELEMETRY_EVENTS.DETAILS_OPENED })
    expect(sentEvents()).toEqual([
      TELEMETRY_EVENTS.USAGE_DATA_TURNED_OFF,
      TELEMETRY_EVENTS.USAGE_DATA_TURNED_ON,
      TELEMETRY_EVENTS.DETAILS_OPENED
    ])
  })
})

describe('the privacy step in onboarding', () => {
  beforeEach(() => {
    launch()
  })

  it('keeping it on sends nothing extra, keeps the client and marks onboarding done', async () => {
    const before = telemetry.get()
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: true, where: 'onboarding' })
    expect(sentEvents()).toEqual([])
    expect(telemetry.get()).toBe(before)
    expect(shutdown).not.toHaveBeenCalled()
    expect(settings.get().onboarded).toBe(true)
  })

  it('switching it off there sends usage_data_turned_off with where onboarding', async () => {
    await call(IPC_CHANNELS.TELEMETRY_SET_CONSENT, { enabled: false, where: 'onboarding' })
    expect(sentEvents()).toEqual([TELEMETRY_EVENTS.USAGE_DATA_TURNED_OFF])
    expect(events[0]!.properties).toMatchObject({ where: 'onboarding' })
    expect(telemetry.get()).toBeInstanceOf(NoopTelemetry)
    expect(settings.get().onboarded).toBe(true)
  })
})

describe('events from the window', () => {
  it('reach the client before onboarding when the rules allow them', async () => {
    launch()
    await call(IPC_CHANNELS.TELEMETRY_TRACK, {
      event: TELEMETRY_EVENTS.ONBOARDING_STEP_COMPLETED,
      props: { step: 'welcome', rerun: false }
    })
    expect(sentEvents()).toEqual([TELEMETRY_EVENTS.ONBOARDING_STEP_COMPLETED])
    expect(events[0]!.properties).toMatchObject({ step: 'welcome', onboarded: false })
  })
})
