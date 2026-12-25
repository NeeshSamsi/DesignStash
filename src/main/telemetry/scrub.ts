import { homedir } from 'node:os'

/**
 * Privacy scrubbing (design/specs/analytics.md). Absolute paths can leak file names, usernames and
 * library locations, none of which may ever be sent. The log file, problem reports and every
 * telemetry event go through here. When a path's end is unclear this takes too much: losing a few
 * words of a message costs less than sending a client's folder name.
 */

const REDACTED = '<path>'

const QUOTES = new Set(["'", '"', '`'])

/**
 * One word of an unquoted path, with the spaces before it. A quote or a closing bracket ends the
 * word, unless the path clearly goes on ("Bob's", "(2024)/hero.psd").
 */
const PATH_WORD = /[^\S\n]*(?:[^\s'"`)]|'(?=\w)|\)(?=[/\w]))+/y

/** The files people keep in a stash, so "Hero Final v2.psd" is read as one name. */
const DESIGN_FILE = /\.(?:psd|psb|zip|png|jpe?g|tiff?|webp)[.,;:!?]*$/i

/**
 * Where a path can begin: the home folder, any user's folder, a drive, and the temp folders an
 * unzipped haul passes through. The app's own files (/Applications/...) stay, so a stack still
 * reads. The last group only counts at the start of a path, since `out/tmp/x.js` is the app's own.
 */
function pathStarts(): RegExp {
  const home = homedir()
  const escapedHome = home ? `${home.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|` : ''
  return new RegExp(
    `file://|${escapedHome}/Users/|(?:/System)?/Volumes/|(?<![\\w./-])(?:/private/|/tmp/|/var/|~/)`,
    'g'
  )
}

/**
 * A path with no quote around it. Spaces don't end one ("Application Support"), so it runs to the
 * last word on the line with a slash or a design file's name in it. The words after that stay.
 */
function unquotedPathEnd(text: string, start: number): number {
  let end = start
  let first = true
  PATH_WORD.lastIndex = start
  for (let word = PATH_WORD.exec(text); word; word = PATH_WORD.exec(text)) {
    if (first || word[0].includes('/') || DESIGN_FILE.test(word[0])) end = PATH_WORD.lastIndex
    first = false
  }
  return end
}

/** Where the path starting at `start` ends, going by what comes right before it. */
function pathEnd(text: string, start: number): number {
  const newline = text.indexOf('\n', start)
  const lineEnd = newline === -1 ? text.length : newline
  const opener = text[start - 1]

  if (opener === '(') {
    // A stack frame. The last bracket, since a folder can have its own: "Client (2024)".
    const close = text.lastIndexOf(')', lineEnd - 1)
    if (close > start) return close
  } else if (opener !== undefined && QUOTES.has(opener)) {
    // Up to the matching quote. The one in "Bob's" has a letter right after it.
    let close = text.indexOf(opener, start)
    while (close !== -1 && close < lineEnd) {
      if (!/\w/.test(text[close + 1] ?? '')) return close
      close = text.indexOf(opener, close + 1)
    }
  }
  return unquotedPathEnd(text, start)
}

/** Replaces every absolute path in a string with the `<path>` token. */
export function scrubText(text: string): string {
  const starts = pathStarts()
  let out = ''
  let copied = 0
  for (let match = starts.exec(text); match; match = starts.exec(text)) {
    const end = pathEnd(text, match.index)
    out += text.slice(copied, match.index) + REDACTED
    copied = end
    starts.lastIndex = Math.max(end, match.index + 1)
  }
  return out + text.slice(copied)
}

/** Where a packaged app's own files begin, wherever it was installed. */
const APP_RESOURCES = '.app/Contents/Resources/'

/**
 * A stack frame. PostHog has already made its file relative to the working directory, so
 * `/Users/sam/x.js` arrives as `Users/sam/x.js` or `../sam/x.js`, which `scrubText` can't recognise.
 * So a frame keeps only what is known to be safe: the app's own part, Node's internals, or a bare
 * name with no folders. The module is named after the file, so it goes with it.
 */
function scrubFrame(
  frame: Record<string, unknown> & { filename: string }
): Record<string, unknown> {
  const { filename } = frame
  if (filename.startsWith('node:') || !filename.includes('/')) return frame
  const own = filename.indexOf(APP_RESOURCES)
  if (own !== -1) return { ...frame, filename: filename.slice(own + APP_RESOURCES.length) }
  const scrubbed: Record<string, unknown> = { ...frame, filename: REDACTED }
  delete scrubbed.module
  return scrubbed
}

function isFrame(
  value: Record<string, unknown>
): value is Record<string, unknown> & { filename: string } {
  return typeof value.filename === 'string'
}

function scrubDeep(value: unknown): unknown {
  if (typeof value === 'string') return scrubText(value)
  if (Array.isArray(value)) return value.map(scrubDeep)
  if (typeof value === 'object' && value !== null) {
    const proto: unknown = Object.getPrototypeOf(value)
    if (proto === Object.prototype || proto === null) {
      const record = value as Record<string, unknown>
      const safe = isFrame(record) ? scrubFrame(record) : record
      return Object.fromEntries(Object.entries(safe).map(([k, v]) => [k, scrubDeep(v)]))
    }
  }
  return value
}

/**
 * PostHog's `before_send`: the last stop before an event leaves. Every string in its properties,
 * at any depth, is scrubbed: an exception's message, its stack frames and their source lines.
 */
export function scrubEvent<E extends { event: string; properties?: Record<string, unknown> }>(
  event: E | null
): E | null {
  if (!event?.properties) return event
  return { ...event, properties: scrubDeep(event.properties) as Record<string, unknown> }
}
