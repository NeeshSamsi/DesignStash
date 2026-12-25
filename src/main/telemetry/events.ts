import { TELEMETRY_EVENTS, sizeBucket, type TelemetryProps } from '../../shared/telemetry'

type Track = (event: string, props?: TelemetryProps) => void

/** The haul figures `import_completed` needs. A subset of the copy queue's progress. */
interface HaulFigures {
  haulId: string
  state: 'running' | 'paused' | 'done' | 'cancelled'
  landed: number
  total: number
  skipped: Record<string, number>
  /** The file this progress is about, when it is about one. Only the zip it came from is read. */
  file?: { archiveName?: string | undefined } | null
}

/** The copy queue's names for the files it left out, and the names the event gives them. */
const SKIP_PROPS: Record<string, string> = {
  duplicate: 'skipped_duplicate',
  notPsd: 'skipped_not_psd',
  archiveUnsupported: 'skipped_needs_unzip',
  noPsdInArchive: 'skipped_no_psd',
  unreadable: 'skipped_unreadable'
}

/**
 * Sends `import_completed` once per haul, when it reaches `done`: how many files landed, how many
 * were left out and how long it took from the first progress we saw. Counts and a duration only.
 */
export function createImportCompletedReporter(
  track: Track,
  now: () => number = Date.now
): (progress: HaulFigures) => void {
  const started = new Map<string, number>()
  const reported = new Set<string>()
  /** The zips that gave PSDs, by name as dropped, counted as their files go by. */
  const zips = new Map<string, Set<string>>()
  return (progress) => {
    if (reported.has(progress.haulId)) return
    if (!started.has(progress.haulId)) started.set(progress.haulId, now())
    const name = progress.file?.archiveName
    if (name) zips.set(progress.haulId, (zips.get(progress.haulId) ?? new Set()).add(name))
    if (progress.state !== 'done') return
    reported.add(progress.haulId)
    const skipped = Object.values(progress.skipped).reduce((a, b) => a + b, 0)
    const reasons = Object.fromEntries(
      Object.entries(SKIP_PROPS)
        .filter(([key]) => (progress.skipped[key] ?? 0) > 0)
        .map(([key, prop]) => [prop, progress.skipped[key]!])
    )
    track(TELEMETRY_EVENTS.IMPORT_COMPLETED, {
      files: progress.landed,
      skipped,
      duration_ms: Math.max(0, now() - (started.get(progress.haulId) ?? now())),
      // Zips that gave PSDs, and zips with none inside.
      zips: (zips.get(progress.haulId)?.size ?? 0) + (progress.skipped.noPsdInArchive ?? 0),
      ...reasons
    })
    started.delete(progress.haulId)
    zips.delete(progress.haulId)
  }
}

export interface FirstSuggestionSettings {
  get(): { installedAt: string; firstSuggestionSentAt: string | null }
  update(patch: { firstSuggestionSentAt: string }): unknown
}

/**
 * Sends `first_suggestion` once per install, the first time the AI finishes a suggestion, with the
 * whole seconds since the install first ran. Safe to call on every status event.
 */
export function reportFirstSuggestion(
  settings: FirstSuggestionSettings,
  track: Track,
  now: () => Date = () => new Date()
): void {
  const { installedAt, firstSuggestionSentAt } = settings.get()
  if (firstSuggestionSentAt) return
  const at = now()
  settings.update({ firstSuggestionSentAt: at.toISOString() })
  const since = Date.parse(installedAt)
  track(TELEMETRY_EVENTS.FIRST_SUGGESTION, {
    seconds_since_install: Number.isFinite(since) ? Math.max(0, Math.round((at.getTime() - since) / 1000)) : 0
  })
}

/**
 * An undo entry's action as a stable word for telemetry: its name without numbers ("Import of 12
 * mockups" is `import_of_mockups`). Names are fixed phrases from the app, never the person's words.
 */
export function undoKind(label: string): string {
  return label
    .replace(/\d+\s+mockups?/gi, 'mockups')
    .toLowerCase()
    .replace(/[^a-z]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

/** A place in the search results as a range, so the exact position is never sent. */
export function positionBucket(n: number): string {
  if (n <= 1) return '1'
  if (n <= 3) return '2-3'
  if (n <= 10) return '4-10'
  return '11+'
}

/** How many results a search returned, as a range. */
export function resultsBucket(n: number): string {
  return sizeBucket(n)
}
