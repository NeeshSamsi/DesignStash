import { sizeBucket, type TelemetryProps } from '../../shared/telemetry'

/** Counting the library is a query, so it runs at most this often, however many events go out. */
const LIBRARY_SIZE_TTL_MS = 30_000

const BYTES_PER_GB = 1024 ** 3

/** Only release builds send, and they are all the beta for now. */
const CHANNEL = 'beta'

/** No open library has no size. Kept apart from `0`, an open library that is empty. */
const NO_LIBRARY = 'unavailable'

export interface CommonPropsSources {
  appVersion: string
  osVersion: string
  /** The CPU's model as the system names it, e.g. "Apple M2 Pro". */
  cpuModel: string
  totalMemoryBytes: number
  launchId: string
  settings: () => { activeModelId: string | null; onboarded: boolean }
  /** How many mockups the library holds, or null when no library is open. */
  librarySize: () => number | null
  now?: () => number
}

/** "Apple M2 Pro" reads as "M2 Pro". */
export function chipName(cpuModel: string): string {
  return cpuModel.replace(/^Apple\s+/, '').trim() || 'unknown'
}

/** The properties on every event and exception (design/specs/analytics.md, "Common properties"). */
export function createCommonProps(sources: CommonPropsSources): () => TelemetryProps {
  const now = sources.now ?? Date.now
  const fixed = {
    $app_version: sources.appVersion,
    os_version: sources.osVersion,
    chip: chipName(sources.cpuModel),
    ram_gb: Math.round(sources.totalMemoryBytes / BYTES_PER_GB),
    launch_id: sources.launchId,
    channel: CHANNEL
  }

  let bucket = NO_LIBRARY
  let countedAt: number | null = null
  function libraryBucket(): string {
    const at = now()
    if (countedAt !== null && at - countedAt < LIBRARY_SIZE_TTL_MS) return bucket
    countedAt = at
    try {
      const size = sources.librarySize()
      bucket = size === null ? NO_LIBRARY : sizeBucket(size)
    } catch {
      // The database closed while quitting, or it failed: the last size stands.
    }
    return bucket
  }

  return () => {
    const { activeModelId, onboarded } = sources.settings()
    return {
      ...fixed,
      active_model: activeModelId ?? 'none',
      library_size_bucket: libraryBucket(),
      onboarded
    }
  }
}
