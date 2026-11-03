import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TELEMETRY_EVENTS } from '../../shared/telemetry'
import { createSettingsStore, type SettingsStore } from '../settings'
import {
  ipcErrorReporter,
  startLaunchTelemetry,
  type LaunchTelemetryOptions
} from './launch-telemetry'
import { PostHogTelemetry, type PostHogClientLike } from './posthog-telemetry'
import { NoopTelemetry } from './telemetry'

interface Fake {
  client: PostHogClientLike
  events: Array<{ event: string; properties: Record<string, unknown> }>
  exceptions: Array<{ properties: Record<string, unknown>; uuid: string | undefined }>
  shutdown: ReturnType<typeof vi.fn<() => Promise<void>>>
}

function fakeClient(): Fake {
  const events: Fake['events'] = []
  const exceptions: Fake['exceptions'] = []
  const shutdown = vi.fn<() => Promise<void>>(async () => {})
  return {
    events,
    exceptions,
    shutdown,
    client: {
      capture: ({ event, properties }) => void events.push({ event, properties: properties ?? {} }),
      captureException: (_error, _id, properties, uuid) =>
        void exceptions.push({ properties: properties ?? {}, uuid }),
      shutdown
    }
  }
}

let dir: string
let settings: SettingsStore
let fake: Fake

function start(over: Partial<LaunchTelemetryOptions> = {}) {
  return startLaunchTelemetry({
    settings,
    isProd: true,
    isTest: false,
    apiKey: 'phc_test',
    host: undefined,
    system: {
      appVersion: '0.1.0',
      osVersion: '26.2',
      cpuModel: 'Apple M3 Max',
      totalMemoryBytes: 36 * 1024 ** 3
    },
    librarySize: () => 3,
    client: fake.client,
    ...over
  })
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ds-launch-telemetry-'))
  settings = createSettingsStore(dir)
  fake = fakeClient()
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('a new install', () => {
  it('sends from the first launch, before onboarding, on by default', () => {
    expect(settings.get().onboarded).toBe(false)
    const telemetry = start()
    expect(telemetry.get()).toBeInstanceOf(PostHogTelemetry)
    expect(fake.events.map((e) => e.event)).toEqual([TELEMETRY_EVENTS.APP_OPENED])
    expect(fake.events[0]!.properties).toMatchObject({ first_launch: true, onboarded: false })
  })

  it('an exception goes out before onboarding too', () => {
    start().get().captureError(new Error('boom'), { source: 'main', handled: false })
    expect(fake.exceptions).toHaveLength(1)
  })

  it('holds back what the rules don’t allow before the privacy step', () => {
    const telemetry = start()
    telemetry.get().track(TELEMETRY_EVENTS.APP_CLOSED, { session_ms: 1 })
    telemetry.get().track(TELEMETRY_EVENTS.SETTING_CHANGED, { setting: 'ai_enabled' })
    expect(fake.events.map((e) => e.event)).toEqual([TELEMETRY_EVENTS.APP_OPENED])

    settings.update({ onboarded: true })
    telemetry.get().track(TELEMETRY_EVENTS.APP_CLOSED, { session_ms: 1 })
    expect(fake.events.map((e) => e.event)).toEqual([
      TELEMETRY_EVENTS.APP_OPENED,
      TELEMETRY_EVENTS.APP_CLOSED
    ])
  })

  it('the next launch is not a first launch', () => {
    settings.get()
    settings = createSettingsStore(dir)
    start()
    expect(fake.events[0]!.properties).toMatchObject({ first_launch: false })
  })
})

describe('an install with usage data off', () => {
  it('stays off: nothing at all goes out', () => {
    settings.update({ telemetryEnabled: false, onboarded: true })
    settings = createSettingsStore(dir)
    const telemetry = start()
    expect(telemetry.get()).toBeInstanceOf(NoopTelemetry)
    telemetry.get().track(TELEMETRY_EVENTS.IMPORT_STARTED)
    telemetry.get().captureError(new Error('boom'))
    expect(fake.events).toEqual([])
    expect(fake.exceptions).toEqual([])
    expect(telemetry.get().recentExceptionIds()).toEqual([])
  })
})

describe('builds that never send', () => {
  it.each([
    ['dev', { isProd: false }],
    ['tests', { isTest: true }],
    ['no key', { apiKey: undefined }]
  ])('%s is Noop', (_name, over) => {
    const telemetry = start(over)
    expect(telemetry.get()).toBeInstanceOf(NoopTelemetry)
    expect(fake.events).toEqual([])
  })
})

describe('common properties', () => {
  const COMMON = {
    $app_version: '0.1.0',
    os_version: '26.2',
    chip: 'M3 Max',
    ram_gb: 36,
    active_model: 'none',
    library_size_bucket: '1-9',
    channel: 'beta',
    onboarded: true
  }

  it('are on every event and exception, with one launch id', () => {
    settings.update({ onboarded: true })
    const telemetry = start()
    telemetry.get().track(TELEMETRY_EVENTS.IMPORT_STARTED, { paths: 2 })
    telemetry.get().captureError(new Error('boom'), { source: 'main', handled: false })

    const [opened, imported] = fake.events
    const exception = fake.exceptions[0]!
    expect(opened!.properties).toMatchObject(COMMON)
    expect(imported!.properties).toMatchObject({ ...COMMON, paths: 2 })
    expect(exception.properties).toMatchObject({ ...COMMON, source: 'main', handled: false })
    expect(opened!.properties.launch_id).toEqual(expect.any(String))
    expect(imported!.properties.launch_id).toBe(opened!.properties.launch_id)
    expect(exception.properties.launch_id).toBe(opened!.properties.launch_id)
  })

  it('a new launch gets a new launch id', () => {
    start()
    start()
    expect(fake.events[0]!.properties.launch_id).not.toBe(fake.events[1]!.properties.launch_id)
  })

  it('the active model is read when the event is sent', () => {
    settings.update({ onboarded: true })
    const telemetry = start()
    settings.update({ activeModelId: 'apple' })
    telemetry.get().track(TELEMETRY_EVENTS.IMPORT_STARTED)
    expect(fake.events[1]!.properties).toMatchObject({ active_model: 'apple' })
  })

  it('a client built after a rebuild keeps the launch id', () => {
    settings.update({ onboarded: true })
    const telemetry = start()
    telemetry.rebuild()
    telemetry.get().track(TELEMETRY_EVENTS.IMPORT_STARTED)
    expect(fake.events[1]!.properties.launch_id).toBe(fake.events[0]!.properties.launch_id)
  })
})

describe('rebuild and shutdown', () => {
  it('swaps at once, and the old client is flushed', () => {
    settings.update({ onboarded: true })
    const telemetry = start()
    const before = telemetry.get()
    settings.update({ telemetryEnabled: false })
    telemetry.rebuild()
    expect(telemetry.get()).toBeInstanceOf(NoopTelemetry)
    expect(telemetry.get()).not.toBe(before)
    expect(fake.shutdown).toHaveBeenCalledOnce()
  })

  it('shutdown waits for a client that is still flushing after being swapped out', async () => {
    settings.update({ onboarded: true })
    let flushed!: () => void
    fake.shutdown.mockImplementationOnce(() => new Promise<void>((resolve) => (flushed = resolve)))
    const telemetry = start()
    settings.update({ telemetryEnabled: false })
    telemetry.rebuild()

    let done = false
    const closing = telemetry.shutdown().then(() => {
      done = true
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(done).toBe(false)

    flushed()
    await closing
    expect(done).toBe(true)
  })

  it('a client that fails to flush doesn’t stop shutdown', async () => {
    settings.update({ onboarded: true })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    fake.shutdown.mockRejectedValueOnce(new Error('offline'))
    const telemetry = start()
    settings.update({ telemetryEnabled: false })
    telemetry.rebuild()
    await expect(telemetry.shutdown()).resolves.toBeUndefined()
    warn.mockRestore()
  })

  it('recent exception ids last the whole launch, across switching off and on', () => {
    const telemetry = start()
    telemetry.get().captureError(new Error('before'))
    const id = fake.exceptions[0]!.uuid

    settings.update({ telemetryEnabled: false })
    telemetry.rebuild()
    expect(telemetry.get().recentExceptionIds()).toEqual([])

    settings.update({ telemetryEnabled: true })
    telemetry.rebuild()
    expect(telemetry.get().recentExceptionIds()).toEqual([id])
  })
})

describe('ipcErrorReporter', () => {
  it('sends a failed handler as a handled exception, named for its channel', () => {
    const telemetry = start()
    const err = new Error('disk full')
    ipcErrorReporter(telemetry)(err, 'app:info')
    expect(fake.exceptions[0]!.properties).toMatchObject({
      source: 'ipc:app:info',
      handled: true
    })
  })

  it('goes to whichever client is current', () => {
    const telemetry = start()
    settings.update({ telemetryEnabled: false })
    telemetry.rebuild()
    ipcErrorReporter(telemetry)(new Error('disk full'), 'app:info')
    expect(fake.exceptions).toEqual([])
  })
})
