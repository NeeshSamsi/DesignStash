import { randomUUID } from 'node:crypto'
import { TELEMETRY_EVENTS } from '../../shared/telemetry'
import type { TelemetryRef } from '../ipc/context'
import type { SettingsStore } from '../settings'
import { createCommonProps, type CommonPropsSources } from './common-props'
import { createTelemetry } from './factory'
import type { PostHogClientLike } from './posthog-telemetry'
import { RecentExceptions } from './recent-exceptions'
import type { Telemetry } from './telemetry'

/** What launch holds. Handlers only need `TelemetryRef`; quitting also flushes. */
export interface LaunchTelemetry extends TelemetryRef {
  /** Flushes the current client, and any swapped out and still sending. */
  shutdown(): Promise<void>
}

export interface LaunchTelemetryOptions {
  settings: Pick<SettingsStore, 'get' | 'isFirstLaunch'>
  isProd: boolean
  isTest: boolean
  apiKey: string | undefined
  host: string | undefined
  system: Pick<CommonPropsSources, 'appVersion' | 'osVersion' | 'cpuModel' | 'totalMemoryBytes'>
  librarySize: CommonPropsSources['librarySize']
  /** Injectable for tests: no dynamic import, no network. */
  client?: PostHogClientLike | undefined
}

/**
 * Telemetry for one launch, and its `app_opened`. It sends from the first launch: a new install is
 * on until the person switches it off, and an install that turned it off stays off. Dev, tests and
 * builds without a key are Noop. Flipping the switch builds a new client; the launch id and the
 * recent exceptions carry over.
 */
export function startLaunchTelemetry(opts: LaunchTelemetryOptions): LaunchTelemetry {
  const { settings, isProd, isTest, apiKey, host, client } = opts
  const commonProps = createCommonProps({
    ...opts.system,
    launchId: randomUUID(),
    settings: () => settings.get(),
    librarySize: opts.librarySize
  })
  const recentExceptions = new RecentExceptions()
  const build = (): Telemetry =>
    createTelemetry({
      enabled: settings.get().telemetryEnabled,
      isProd,
      isTest,
      installId: settings.get().telemetryInstallId,
      apiKey,
      host,
      client,
      commonProps,
      privacyStepDone: () => settings.get().onboarded,
      recentExceptions
    })

  let current = build()
  const swappedOut = new Set<Promise<void>>()

  current.track(TELEMETRY_EVENTS.APP_OPENED, { first_launch: settings.isFirstLaunch() })

  return {
    get: () => current,
    rebuild() {
      const previous = current
      current = build()
      // The switch answers at once, so this can't wait on the network. Quitting waits for it.
      const flushed: Promise<void> = previous
        .shutdown()
        .catch(() => {})
        .finally(() => swappedOut.delete(flushed))
      swappedOut.add(flushed)
    },
    async shutdown() {
      await Promise.all([current.shutdown(), ...swappedOut])
    }
  }
}

/** Sends a failed IPC handler to whichever client is current, named for its channel. */
export function ipcErrorReporter(
  telemetry: Pick<TelemetryRef, 'get'>
): (err: unknown, channel: string) => void {
  return (err, channel) => {
    telemetry.get().captureError(err, { source: `ipc:${channel}`, handled: true })
  }
}
