import { describe, it, expect } from 'vitest'
import { scrubText, scrubEvent } from './scrub'

describe('scrubText', () => {
  it('redacts /Users/<name>/… absolute paths', () => {
    const out = scrubText('failed reading /Users/neesh/repos/designstash/file.psd now')
    expect(out).not.toContain('/Users/neesh')
    expect(out).not.toContain('designstash')
    expect(out).toContain('<path>')
  })

  it('redacts file:// URLs', () => {
    const out = scrubText('module file:///Users/neesh/app/main.js failed')
    expect(out).not.toContain('file://')
    expect(out).not.toContain('/Users/neesh')
    expect(out).toContain('<path>')
  })

  it('leaves non-path text untouched', () => {
    expect(scrubText('import failed: timeout after 3000ms')).toBe(
      'import failed: timeout after 3000ms'
    )
  })

  it('takes the whole path when a folder has a space, as the default stash folder does', () => {
    expect(
      scrubText(
        'Library at /Users/sam/Library/Application Support/DesignStash/Library/Acme/Hero shot.psd'
      )
    ).toBe('Library at <path>')
  })

  it('takes a quoted path up to its closing quote and keeps what follows', () => {
    expect(
      scrubText(`ENOENT: no such file, open '/Users/sam/Client Work/Bob's hero final.psd' again`)
    ).toBe(`ENOENT: no such file, open '<path>' again`)
    expect(scrubText('{"file":"/Users/sam/Client Work/a b.psd","n":1}')).toBe(
      '{"file":"<path>","n":1}'
    )
  })

  it('takes a stack frame up to its closing bracket', () => {
    expect(scrubText('    at load (/Users/sam/Client (2024)/out/main.js:10:5)')).toBe(
      '    at load (<path>)'
    )
    expect(scrubText('    at /Users/sam/Client Work/out/main.js:10:5')).toBe('    at <path>')
  })

  it('takes a mockup file name that has spaces, without a slash near it', () => {
    expect(scrubText('/Users/sam/Client Name Hero Final v2.psd failed')).toBe('<path> failed')
  })

  it('keeps the words after a path that ends cleanly', () => {
    expect(scrubText('Couldn’t open /Users/sam/a.psd when I pressed Stash')).toBe(
      'Couldn’t open <path> when I pressed Stash'
    )
  })

  it('works line by line', () => {
    expect(scrubText('open /Users/sam/a b/c\nnext /Users/sam/d line')).toBe(
      'open <path>\nnext <path> line'
    )
  })

  it.each([
    '/Volumes/Work Drive/Client/a.psd',
    '/System/Volumes/Data/Client/a.psd',
    '/private/var/folders/ab/T/ds-zip/a.psd',
    '/var/folders/ab/T/ds-zip/a.psd',
    '/tmp/ds-zip/a.psd',
    '~/Desktop/a.psd'
  ])('redacts %s, somewhere a stash or an unzipped haul can be', (path) => {
    expect(scrubText(`read ${path}`)).toBe('read <path>')
  })

  it('keeps the app’s own files and relative paths, so a stack still reads', () => {
    const own = 'at /Applications/DesignStash.app/Contents/Resources/app.asar/out/main/index.js:1:2'
    expect(scrubText(own)).toBe(own)
    expect(scrubText('see out/tmp/chunk.js and node_modules/var/x.js')).toBe(
      'see out/tmp/chunk.js and node_modules/var/x.js'
    )
  })
})

describe('scrubEvent', () => {
  it('scrubs every string at any depth and leaves everything else alone', () => {
    const event = {
      distinctId: 'install-1',
      event: '$exception',
      disableGeoip: true,
      properties: {
        source: 'ipc:app:info',
        handled: true,
        ram_gb: 16,
        $exception_list: [
          {
            type: 'Error',
            value: "open '/Users/sam/Client Work/a.psd'",
            stacktrace: {
              frames: [
                {
                  filename: '/Users/sam/Client Work/out/main.js',
                  lineno: 3,
                  pre_context: ['/Users/sam/secret']
                }
              ]
            }
          }
        ]
      }
    }

    const scrubbed = scrubEvent(event)

    expect(scrubbed).toEqual({
      distinctId: 'install-1',
      event: '$exception',
      disableGeoip: true,
      properties: {
        source: 'ipc:app:info',
        handled: true,
        ram_gb: 16,
        $exception_list: [
          {
            type: 'Error',
            value: "open '<path>'",
            stacktrace: {
              frames: [{ filename: '<path>', lineno: 3, pre_context: ['<path>'] }]
            }
          }
        ]
      }
    })
  })

  describe('stack frames, whose file names PostHog has already made relative', () => {
    const frameAfter = (frame: Record<string, unknown>): Record<string, unknown> => {
      const scrubbed = scrubEvent({
        event: '$exception',
        properties: { $exception_list: [{ stacktrace: { frames: [frame] } }] }
      })!
      const [exception] = scrubbed.properties!.$exception_list as Array<{
        stacktrace: { frames: Array<Record<string, unknown>> }
      }>
      return exception!.stacktrace.frames[0]!
    }

    it.each([
      // Relative to the working directory, which is / for an app opened from Finder.
      'Users/sam/Client Work/out/main.js',
      '../../../sam/Client Work/out/main.js',
      'Volumes/Work Drive/Client/main.js',
      '/Users/sam/Client Work/out/main.js'
    ])('redacts %s, and the module named after it', (filename) => {
      expect(frameAfter({ filename, module: 'main', function: 'load', lineno: 1 })).toEqual({
        filename: '<path>',
        function: 'load',
        lineno: 1
      })
    })

    it.each([
      'Applications/DesignStash.app/Contents/Resources/app.asar/out/main/index.js',
      '/Applications/DesignStash.app/Contents/Resources/app.asar/out/main/index.js',
      'Users/sam/Downloads/DesignStash.app/Contents/Resources/app.asar/out/main/index.js'
    ])('keeps only the app’s own part of %s, the same wherever it was installed', (filename) => {
      expect(frameAfter({ filename, module: 'index', lineno: 1 })).toEqual({
        filename: 'app.asar/out/main/index.js',
        module: 'index',
        lineno: 1
      })
    })

    it.each(['node:internal/fs/promises', 'Card', '<anonymous>'])('keeps %s', (filename) => {
      expect(frameAfter({ filename, lineno: 1 })).toEqual({ filename, lineno: 1 })
    })

    it('scrubs a function name that is really a path', () => {
      expect(frameAfter({ filename: '2024)/x.js', function: '/Users/sam/Client' })).toEqual({
        filename: '<path>',
        function: '<path>'
      })
    })
  })

  it('keeps an event with no properties, and a dropped event stays dropped', () => {
    expect(scrubEvent({ event: 'app_opened' })).toEqual({ event: 'app_opened' })
    expect(scrubEvent(null)).toBeNull()
  })
})
