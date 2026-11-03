import { IPC_CHANNELS } from '@shared/ipc'
import { TELEMETRY_EVENTS } from '@shared/telemetry'
import type { HandlerContext } from './context'
import { registerIpcHandler } from './register'

export function registerTelemetryHandlers({ settings, telemetry }: HandlerContext): void {
  registerIpcHandler(IPC_CHANNELS.TELEMETRY_GET_CONSENT, () => ({
    enabled: settings.get().telemetryEnabled
  }))

  registerIpcHandler(IPC_CHANNELS.TELEMETRY_SET_CONSENT, ({ enabled, where = 'settings' }) => {
    const wasEnabled = settings.get().telemetryEnabled
    // Setting consent also marks onboarding complete (first-run disclosure, spec §13.3a) —
    // the smallest clean way to record the disclosure was shown without a separate channel.
    settings.update({ telemetryEnabled: enabled, onboarded: true })
    if (enabled === wasEnabled) return { enabled }

    // Off: the last event goes on the live client, which is flushed as it is swapped for the Noop.
    // On: the new client sends the first event. Keeping it on sends nothing.
    if (!enabled) telemetry.get().track(TELEMETRY_EVENTS.USAGE_DATA_TURNED_OFF, { where })
    telemetry.rebuild()
    if (enabled) telemetry.get().track(TELEMETRY_EVENTS.USAGE_DATA_TURNED_ON, { where })
    return { enabled }
  })

  // Fire-and-forget forward from the renderer. No-op-safe when consent is off.
  registerIpcHandler(IPC_CHANNELS.TELEMETRY_TRACK, (args) => {
    telemetry.get().track(args.event, args.props)
  })
}
