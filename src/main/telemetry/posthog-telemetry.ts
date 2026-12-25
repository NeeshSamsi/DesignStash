import { randomUUID } from 'node:crypto'
import type { PostHogOptions } from 'posthog-node'
import {
  TELEMETRY_EVENTS,
  type TelemetryEventName,
  type TelemetryProps
} from '../../shared/telemetry'
import { logger } from '../logger'
import { RecentExceptions } from './recent-exceptions'
import { scrubEvent } from './scrub'
import type { Telemetry } from './telemetry'

/**
 * Minimal slice of the posthog-node client we depend on. Declaring it locally
 * lets tests inject a fake (so NO network happens) and keeps posthog-node out of
 * the static module graph — the real client is built via dynamic import on first use.
 */
export interface PostHogClientLike {
  capture(args: {
    distinctId: string
    event: string
    properties?: Record<string, unknown>
    disableGeoip?: boolean
  }): void
  captureException(
    error: unknown,
    distinctId?: string,
    properties?: Record<string, unknown>,
    uuid?: string
  ): void
  shutdown(): Promise<void>
}

export interface PostHogTelemetryOptions {
  apiKey: string
  host?: string | undefined
  installId: string
  /** Injectable for tests — when provided, NO dynamic import / network occurs. */
  client?: PostHogClientLike | undefined
  /** How the client is loaded when none was injected. Tests use it to hold the load open. */
  loadClient?: (() => Promise<PostHogClientLike>) | undefined
  /** Merged into every event and exception, read when each is sent. */
  commonProps?: (() => TelemetryProps) | undefined
  /** False until the person has been through the privacy step. Undefined counts as done. */
  privacyStepDone?: (() => boolean) | undefined
  /** The launch's list, so it outlives this client. */
  recentExceptions?: RecentExceptions | undefined
}

// Personless capture: pseudonymous events, no PostHog "person" profile created.
const ANON_PROPS = { $process_person_profile: false } as const

/**
 * All that goes out before the privacy step, besides exceptions (design/specs/analytics.md, Rules).
 * Held here so a screen or a service that fires early can't get past the rule by accident.
 */
const BEFORE_PRIVACY_STEP: ReadonlySet<string> = new Set([
  TELEMETRY_EVENTS.APP_OPENED,
  TELEMETRY_EVENTS.ONBOARDING_STEP_COMPLETED,
  TELEMETRY_EVENTS.MODEL_TIER_CHOSEN,
  TELEMETRY_EVENTS.MODEL_DOWNLOAD_STARTED,
  TELEMETRY_EVENTS.MODEL_DOWNLOAD_FINISHED,
  TELEMETRY_EVENTS.MODEL_DOWNLOAD_FAILED,
  TELEMETRY_EVENTS.APP_CRASHED
])

/** The client's options: GeoIP off, and every event scrubbed of paths on its way out. */
export function posthogClientOptions(host: string | undefined): PostHogOptions {
  return {
    ...(host !== undefined && { host }),
    disableGeoip: true,
    before_send: scrubEvent
  }
}

/**
 * PostHog-backed telemetry. Events are pseudonymous (distinctId = installId),
 * GeoIP is disabled, and person profiles are suppressed. posthog-node is loaded
 * lazily via dynamic import() so it never enters the test/CI module graph.
 * Telemetry must never break the app, so nothing here throws at its caller.
 */
export class PostHogTelemetry implements Telemetry {
  readonly kind = 'posthog' as const
  private readonly installId: string
  private readonly load: () => Promise<PostHogClientLike>
  private readonly commonProps: () => TelemetryProps
  private readonly privacyStepDone: () => boolean
  private readonly recent: RecentExceptions
  private client: PostHogClientLike | null
  /** Sends that came in while the client was loading, in order. */
  private waiting: Array<(client: PostHogClientLike) => void> = []
  private loading: Promise<void> | null = null
  private closing: Promise<void> | null = null

  constructor(opts: PostHogTelemetryOptions) {
    this.installId = opts.installId
    this.client = opts.client ?? null
    this.load = opts.loadClient ?? (() => loadPostHog(opts.apiKey, opts.host))
    this.commonProps = opts.commonProps ?? (() => ({}))
    this.privacyStepDone = opts.privacyStepDone ?? (() => true)
    this.recent = opts.recentExceptions ?? new RecentExceptions()
  }

  track(event: TelemetryEventName | string, props?: TelemetryProps): void {
    if (this.closing) return
    this.safely(() => {
      if (!this.privacyStepDone() && !BEFORE_PRIVACY_STEP.has(event)) return
      const properties = { ...this.commonProps(), ...props, ...ANON_PROPS }
      this.send((client) => {
        client.capture({ distinctId: this.installId, event, properties, disableGeoip: true })
      })
    })
  }

  captureError(err: unknown, context?: TelemetryProps): void {
    if (this.closing) return
    this.safely(() => {
      const properties = { ...this.commonProps(), ...context, ...ANON_PROPS }
      const id = randomUUID()
      this.recent.add(id)
      // Paths come out in before_send, which sees the message and frames PostHog builds from `err`.
      this.send((client) => client.captureException(err, this.installId, properties, id))
    })
  }

  recentExceptionIds(): string[] {
    return this.recent.ids()
  }

  /** Sends what it holds. From here on this client takes nothing more. */
  shutdown(): Promise<void> {
    this.closing ??= this.close()
    return this.closing
  }

  private async close(): Promise<void> {
    if (!this.client) await this.loading
    if (!this.client) return
    try {
      await this.client.shutdown()
    } catch (err) {
      logger.warn('Telemetry shutdown failed', err)
    }
  }

  /** At once with a client, so an event sent just before a flush is part of it. */
  private send(fn: (client: PostHogClientLike) => void): void {
    if (this.client) {
      fn(this.client)
      return
    }
    this.waiting.push(fn)
    this.loading ??= this.loadThenSend()
  }

  private async loadThenSend(): Promise<void> {
    try {
      const client = await this.load()
      this.client = client
      for (const fn of this.waiting.splice(0)) this.safely(() => fn(client))
    } catch (err) {
      logger.warn('Telemetry dispatch failed', err)
      this.waiting = []
      this.loading = null
    }
  }

  private safely(fn: () => void): void {
    try {
      fn()
    } catch (err) {
      logger.warn('Telemetry dispatch failed', err)
    }
  }
}

/** Dynamic import keeps posthog-node out of the test/CI module graph. */
async function loadPostHog(apiKey: string, host: string | undefined): Promise<PostHogClientLike> {
  const { PostHog } = await import('posthog-node')
  return new PostHog(apiKey, posthogClientOptions(host)) as unknown as PostHogClientLike
}
