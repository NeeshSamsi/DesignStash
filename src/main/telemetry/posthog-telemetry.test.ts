import { describe, it, expect, vi } from 'vitest'
import { PostHogTelemetry, posthogClientOptions, type PostHogClientLike } from './posthog-telemetry'
import { RecentExceptions } from './recent-exceptions'

interface CaptureCall {
  distinctId: string
  event: string
  properties?: Record<string, unknown>
  disableGeoip?: boolean
}

interface ExceptionCall {
  error: unknown
  distinctId: string | undefined
  properties: Record<string, unknown> | undefined
  uuid: string | undefined
}

function makeFakeClient(): {
  client: PostHogClientLike
  calls: CaptureCall[]
  exceptions: ExceptionCall[]
  shutdown: ReturnType<typeof vi.fn>
} {
  const calls: CaptureCall[] = []
  const exceptions: ExceptionCall[] = []
  const shutdown = vi.fn(async () => {})
  const client: PostHogClientLike = {
    capture: (args) => {
      calls.push(args)
    },
    captureException: (error, distinctId, properties, uuid) => {
      exceptions.push({ error, distinctId, properties, uuid })
    },
    shutdown
  }
  return { client, calls, exceptions, shutdown }
}

describe('PostHogTelemetry with an injected fake client (no network)', () => {
  it('track sends distinctId=installId, event name, and props', () => {
    const { client, calls } = makeFakeClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    t.track('import_started', { count: 3 })

    expect(calls).toHaveLength(1)
    const call = calls[0]!
    expect(call.distinctId).toBe('install-123')
    expect(call.event).toBe('import_started')
    expect(call.properties).toMatchObject({ count: 3 })
    expect(call.disableGeoip).toBe(true)
    // Anonymous / personless capture.
    expect(call.properties?.$process_person_profile).toBe(false)
  })

  it('every event carries the common properties, read when it is sent', () => {
    const { client, calls } = makeFakeClient()
    let onboarded = false
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      client,
      commonProps: () => ({ launch_id: 'launch-1', onboarded })
    })
    t.track('app_opened', { first_launch: true })
    onboarded = true
    t.track('app_opened')

    expect(calls[0]!.properties).toMatchObject({
      launch_id: 'launch-1',
      onboarded: false,
      first_launch: true
    })
    expect(calls[1]!.properties).toMatchObject({ onboarded: true })
  })

  it('captureError goes through captureException with its context and the common properties', () => {
    const { client, calls, exceptions } = makeFakeClient()
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      client,
      commonProps: () => ({ launch_id: 'launch-1' })
    })
    const err = new Error('boom')
    t.captureError(err, { source: 'main', handled: false })

    expect(calls).toHaveLength(0)
    expect(exceptions).toHaveLength(1)
    const sent = exceptions[0]!
    expect(sent.error).toBe(err)
    expect(sent.distinctId).toBe('install-123')
    expect(sent.properties).toMatchObject({
      launch_id: 'launch-1',
      source: 'main',
      handled: false,
      $process_person_profile: false
    })
  })

  it('gives each exception its own id and keeps the ids', () => {
    const { client, exceptions } = makeFakeClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    expect(t.recentExceptionIds()).toEqual([])

    t.captureError(new Error('one'))
    t.captureError(new Error('two'))

    const ids = exceptions.map((e) => e.uuid)
    expect(new Set(ids).size).toBe(2)
    expect(t.recentExceptionIds()).toEqual(ids)
  })

  it('uses the launch’s list of recent exceptions when given one', () => {
    const { client, exceptions } = makeFakeClient()
    const recentExceptions = new RecentExceptions()
    recentExceptions.add('earlier')
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      client,
      recentExceptions
    })
    t.captureError(new Error('now'))
    expect(t.recentExceptionIds()).toEqual(['earlier', exceptions[0]!.uuid])
  })

  describe('before the privacy step', () => {
    function beforePrivacy(): ReturnType<typeof makeFakeClient> & { t: PostHogTelemetry } {
      const fake = makeFakeClient()
      const t = new PostHogTelemetry({
        apiKey: 'phc_test',
        installId: 'install-123',
        client: fake.client,
        privacyStepDone: () => false
      })
      return { ...fake, t }
    }

    it.each([
      'app_opened',
      'onboarding_step_completed',
      'model_tier_chosen',
      'model_download_started',
      'model_download_finished',
      'model_download_failed',
      'app_crashed'
    ])('%s goes out', (event) => {
      const { t, calls } = beforePrivacy()
      t.track(event)
      expect(calls.map((c) => c.event)).toEqual([event])
    })

    it('an exception goes out', () => {
      const { t, exceptions } = beforePrivacy()
      t.captureError(new Error('boom'))
      expect(exceptions).toHaveLength(1)
    })

    it.each(['app_closed', 'setting_changed', 'update_notice_shown', 'import_started'])(
      '%s waits for the switch to have been seen, and is not sent',
      (event) => {
        const { t, calls } = beforePrivacy()
        t.track(event)
        expect(calls).toEqual([])
      }
    )
  })

  it('once the privacy step is done, everything goes out', () => {
    const { client, calls } = makeFakeClient()
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      client,
      privacyStepDone: () => true
    })
    t.track('app_closed', { session_ms: 5 })
    expect(calls.map((c) => c.event)).toEqual(['app_closed'])
  })

  it('a broken common-properties source never reaches the caller', () => {
    const { client, calls } = makeFakeClient()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      client,
      commonProps: () => {
        throw new Error('settings gone')
      }
    })
    expect(() => t.track('app_opened')).not.toThrow()
    expect(() => t.captureError(new Error('boom'))).not.toThrow()
    expect(calls).toEqual([])
    warn.mockRestore()
  })

  it('shutdown flushes the client', async () => {
    const { client, shutdown } = makeFakeClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    await t.shutdown()
    expect(shutdown).toHaveBeenCalledOnce()
  })

  it('an event sent right before shutdown is on the client when it flushes', async () => {
    const order: string[] = []
    const client: PostHogClientLike = {
      capture: (args) => void order.push(args.event),
      captureException: () => void order.push('$exception'),
      shutdown: async () => void order.push('flush')
    }
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    t.track('usage_data_turned_off')
    await t.shutdown()
    expect(order).toEqual(['usage_data_turned_off', 'flush'])
  })

  it('shutdown waits for events still waiting on the client to load', async () => {
    const { client, calls, shutdown } = makeFakeClient()
    let loaded!: (c: PostHogClientLike) => void
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      loadClient: () => new Promise((resolve) => (loaded = resolve))
    })

    t.track('app_opened')
    t.track('usage_data_turned_off')
    const closing = t.shutdown()
    expect(calls).toEqual([])
    expect(shutdown).not.toHaveBeenCalled()

    loaded(client)
    await closing

    expect(calls.map((c) => c.event)).toEqual(['app_opened', 'usage_data_turned_off'])
    expect(shutdown).toHaveBeenCalledOnce()
  })

  it('nothing goes out after shutdown', async () => {
    const { client, calls, exceptions } = makeFakeClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    await t.shutdown()
    t.track('app_opened')
    t.captureError(new Error('boom'))
    expect(calls).toEqual([])
    expect(exceptions).toEqual([])
    expect(t.recentExceptionIds()).toEqual([])
  })
})

describe('the real posthog-node client, on a fake fetch (no network)', () => {
  async function realClient(): Promise<{
    client: PostHogClientLike
    sent: () => Array<{ event: string; uuid?: string; properties: Record<string, unknown> }>
  }> {
    const { PostHog } = await import('posthog-node')
    const bodies: string[] = []
    const fakeFetch = async (_url: string, init: { body?: unknown }): Promise<unknown> => {
      bodies.push(String(init.body))
      return { status: 200, text: async () => '{}', json: async () => ({}) }
    }
    const client = new PostHog('phc_test', {
      ...posthogClientOptions('https://posthog.invalid'),
      fetch: fakeFetch as never,
      flushAt: 1,
      flushInterval: 0,
      disableCompression: true
    })
    return {
      client: client as unknown as PostHogClientLike,
      sent: () => bodies.flatMap((body) => (JSON.parse(body) as { batch: never[] }).batch)
    }
  }

  function leakyError(): Error {
    const err = new Error("ENOENT: open '/Users/sam/Client Work/Acme hero.psd'")
    err.stack = [
      "Error: ENOENT: open '/Users/sam/Client Work/Acme hero.psd'",
      '    at load (/Users/sam/Client Work/out/main.js:10:5)',
      '    at /Users/sam/Client Work/out/other.js:1:2'
    ].join('\n')
    return err
  }

  it('before_send scrubs a home path from the message and the frames, and keeps it anonymous', async () => {
    const { client, sent } = await realClient()
    const t = new PostHogTelemetry({
      apiKey: 'phc_test',
      installId: 'install-123',
      client,
      commonProps: () => ({ launch_id: 'launch-1' })
    })

    t.captureError(leakyError(), {
      source: 'ipc:app:info',
      handled: true,
      note: '/Users/sam/Client Work/note.psd'
    })
    await t.shutdown()

    const events = sent()
    expect(events).toHaveLength(1)
    const event = events[0]!
    expect(event.event).toBe('$exception')
    expect(JSON.stringify(event)).not.toMatch(/\/Users\/sam|Client Work|Acme/)

    const [exception] = event.properties.$exception_list as Array<{
      value: string
      stacktrace: { frames: Array<{ filename: string }> }
    }>
    expect(exception!.value).toContain('<path>')
    expect(exception!.stacktrace.frames.map((f) => f.filename)).toEqual(['<path>', '<path>'])

    expect(event.properties).toMatchObject({
      source: 'ipc:app:info',
      handled: true,
      note: '<path>',
      launch_id: 'launch-1',
      $process_person_profile: false,
      $geoip_disable: true
    })
  })

  it('a frame in the app itself keeps its own part, and not where the app was installed', async () => {
    const { client, sent } = await realClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    const err = new Error('boom')
    err.stack = [
      'Error: boom',
      '    at load (/Users/sam/Downloads/DesignStash.app/Contents/Resources/app.asar/out/main/index.js:5:1)',
      '    at node:internal/process/task_queues:95:5'
    ].join('\n')

    t.captureError(err)
    await t.shutdown()

    const event = sent()[0]!
    expect(JSON.stringify(event)).not.toMatch(/sam|Downloads/)
    const [exception] = event.properties.$exception_list as Array<{
      stacktrace: { frames: Array<{ filename: string; function: string }> }
    }>
    expect(exception!.stacktrace.frames.map((f) => f.filename).sort()).toEqual([
      'app.asar/out/main/index.js',
      'node:internal/process/task_queues'
    ])
  })

  it('the exception goes out under the id recentExceptionIds gives', async () => {
    const { client, sent } = await realClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    t.captureError(new Error('boom'))
    await t.shutdown()
    expect(sent()[0]!.uuid).toBe(t.recentExceptionIds()[0])
  })

  it('an event’s string properties go through the same scrub', async () => {
    const { client, sent } = await realClient()
    const t = new PostHogTelemetry({ apiKey: 'phc_test', installId: 'install-123', client })
    t.track('app_opened', { oops: '/Users/sam/Client Work/a.psd', first_launch: true })
    await t.shutdown()
    expect(sent()[0]!.properties).toMatchObject({
      oops: '<path>',
      first_launch: true,
      $process_person_profile: false,
      $geoip_disable: true
    })
  })
})
