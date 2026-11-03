import { z } from 'zod'

/**
 * Telemetry event taxonomy + payload types (spec §13 / §13.3 / §13.3a).
 *
 * PRIVACY RULE — telemetry is pseudonymous and counts-only. The following must
 * NEVER be sent in any event or prop:
 *   - absolute paths or filenames
 *   - PSD imagery / thumbnails / any pixel data
 *   - AI-generated titles or tags
 *   - search query text
 *   - file, folder or library names, and the user's own words
 * ONLY non-PII primitives are permitted: counts, durations (ms), enums, and
 * hardware tiers. Error payloads must additionally be scrubbed of absolute paths.
 */

/**
 * Canonical analytics events. Add new names here only. The properties, and what is inferred instead
 * of collected, are in design/specs/analytics.md (the single list). Every event also carries the
 * common properties (app version, macOS version, chip, memory, active model, library size range,
 * launch id, channel, onboarded).
 */
export const TELEMETRY_EVENTS = {
  // Launch and consent. These and the onboarding events are sent from the first launch, before
  // the privacy step; turning usage data off sends USAGE_DATA_TURNED_OFF and then nothing more.
  APP_OPENED: 'app_opened',
  APP_CLOSED: 'app_closed',
  USAGE_DATA_TURNED_OFF: 'usage_data_turned_off',
  USAGE_DATA_TURNED_ON: 'usage_data_turned_on',
  ONBOARDING_STEP_COMPLETED: 'onboarding_step_completed',
  // Models.
  MODEL_TIER_CHOSEN: 'model_tier_chosen',
  MODEL_DOWNLOAD_STARTED: 'model_download_started',
  MODEL_DOWNLOAD_FINISHED: 'model_download_finished',
  MODEL_DOWNLOAD_FAILED: 'model_download_failed',
  // Adding mockups.
  IMPORT_STARTED: 'import_started',
  IMPORT_COMPLETED: 'import_completed',
  // Sort into piles.
  SORT_OPENED: 'sort_opened',
  SORT_FINISHED_LATER: 'sort_finished_later',
  GROUP_CONFIRMED: 'group_confirmed',
  // Look it over and the AI's suggestions.
  LOOK_OVER_OPENED: 'look_over_opened',
  LOOK_OVER_FINISHED_LATER: 'look_over_finished_later',
  AI_ITEM_APPROVED: 'ai_item_approved',
  AI_ITEM_SKIPPED: 'ai_item_skipped',
  SUGGESTION_EDITED: 'suggestion_edited',
  FILL_IT_MYSELF: 'fill_it_myself',
  AI_SUGGESTION_FINISHED: 'ai_suggestion_finished',
  FIRST_SUGGESTION: 'first_suggestion',
  // Finding and using mockups.
  SEARCH_PERFORMED: 'search_performed',
  LIBRARY_FILTERED: 'library_filtered',
  DETAILS_OPENED: 'details_opened',
  PHOTOSHOP_OPENED: 'photoshop_opened',
  MOCKUP_STARRED: 'mockup_starred',
  // Keeping the library.
  LIBRARY_PILE_CHANGED: 'library_pile_changed',
  COVER_REPLACED: 'cover_replaced',
  TAG_CREATED: 'tag_created',
  MOCKUPS_TRASHED: 'mockups_trashed',
  MOCKUPS_RESTORED: 'mockups_restored',
  TRASH_EMPTIED: 'trash_emptied',
  UNDO_USED: 'undo_used',
  SETTING_CHANGED: 'setting_changed',
  UPDATE_NOTICE_SHOWN: 'update_notice_shown',
  UPDATE_DOWNLOAD_CLICKED: 'update_download_clicked',
  // Health and feedback.
  APP_CRASHED: 'app_crashed',
  PROBLEM_REPORTED: 'problem_reported'
} as const
export type TelemetryEventName = (typeof TELEMETRY_EVENTS)[keyof typeof TELEMETRY_EVENTS]

/** A count as a range, so the library's exact size is never sent. */
export function sizeBucket(n: number): string {
  if (n <= 0) return '0'
  if (n < 10) return '1-9'
  if (n < 50) return '10-49'
  if (n < 200) return '50-199'
  if (n < 1000) return '200-999'
  return '1000+'
}

/** Which field of a suggestion the person changed. */
export type SuggestionField = 'title' | 'description' | 'tags'

/** Event props are restricted to non-PII primitives. NEVER include paths, filenames, titles, tags, or imagery. */
export const TelemetryPropsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean()])
)
export type TelemetryProps = z.infer<typeof TelemetryPropsSchema>

export const TelemetryEventSchema = z.object({
  event: z.string(), // should be a TelemetryEventName; kept string for forward-compat
  props: TelemetryPropsSchema.optional()
})
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>

export const TelemetryConsentSchema = z.object({ enabled: z.boolean() })
export type TelemetryConsent = z.infer<typeof TelemetryConsentSchema>

/** Where usage data was switched, so turning it off can be told apart from dropping off. */
export const TelemetryConsentRequestSchema = TelemetryConsentSchema.extend({
  where: z.enum(['onboarding', 'settings']).optional()
})
export type TelemetryConsentRequest = z.infer<typeof TelemetryConsentRequestSchema>
