# Analytics, problem reports, logs and crashes

PostHog US cloud, on by default (opt-out), anonymous. Revisit EU opt-in at public release. Audit and reasoning: `design/research/analytics-audit.md`. Version 2, 2026-11-03.

## Rules

- **On by default.** A new install sends from its first launch. Welcome says anonymous usage data is on and can be switched off in a moment; the privacy step shows the switch, on, as easy to turn off as Settings › Privacy. An existing settings file keeps its choice.
- **Before the privacy step**, only these are sent: `app_opened`, `onboarding_step_completed`, the model events (`model_tier_chosen`, `model_download_*`), `$exception` and `app_crashed`.
- **Turning it off** (privacy step or Settings) sends one `usage_data_turned_off` with `where`, then nothing at all until it is turned back on, which sends `usage_data_turned_on`.
- **What events may carry:** counts, durations, enums, ranges and booleans. Never paths, file or folder names, titles, tags, descriptions, search text, images or free text. The person's own words (and an optional screenshot) appear only in `problem_reported`, which they send themselves after seeing it.
- **Anonymous:** `distinctId` is a random install id, no person profile (`$process_person_profile: false`), GeoIP off.
- **Builds:** dev, tests and builds made without a key are Noop. The key is baked in at build time (`POSTHOG_KEY`, `POSTHOG_HOST`, default `https://us.i.posthog.com`) by `electron.vite.config.ts`.
- **Collect decisions and outcomes, infer the rest.** No page views, clicks, hovers or keystrokes. Where something can be worked out from two events (time between steps, drop-off, conversion, cancels), it is worked out in PostHog. See "Inferred, not collected".

## Common properties (every event)

Set once per launch in main and merged into every event and exception:

| Property | Value |
|---|---|
| `$app_version` | `app.getVersion()` |
| `os_version` | macOS version, e.g. `26.2` |
| `chip` | `M1`, `M2 Pro`, `M3 Max`, ... (the CPU model without "Apple") |
| `ram_gb` | installed memory in whole GB |
| `active_model` | the active model id, `apple`, or `none` |
| `library_size_bucket` | `0`, `1-9`, `10-49`, `50-199`, `200-999`, `1000+`, or `unavailable` when no library is open; cached about 30 s |
| `launch_id` | a random id per launch, so one session's events can be read together |
| `channel` | `beta` (release builds; dev never sends) |
| `onboarded` | whether onboarding is done |

## Events

**Where it fires:** main = in the IPC handler or service where the action completes (with its outcome); window = in the renderer through `track()` from `src/renderer/src/telemetry.ts`, for moments only the screen knows. Context only the screen knows (where an action came from) travels to main as an optional request field.

| Event | Fires | Properties | When |
|---|---|---|---|
| `app_opened` | main | `first_launch` | each launch; `first_launch` is true on the run that created the settings file |
| `app_closed` | main | `session_ms` | before quit |
| `usage_data_turned_off` | main | `where` (`onboarding`, `settings`) | the switch goes off; sent before the client stops |
| `usage_data_turned_on` | main | `where` | the switch goes back on in Settings |
| `onboarding_step_completed` | window | `step` (`welcome`, `stash`, `ai`, `privacy`, `done`), `rerun` (started from the reset screen); for `stash`: `custom_location`, `existing_library`; for `ai`: `ai_on`, `model_id`, `meaning_search_on`, `download_started`, `apple_available` | each step's primary button; `done` means onboarding finished |
| `model_tier_chosen` | main | `tier` | the active model changes |
| `model_download_started` | main | `model_id`, `size_mb`, `from` (`onboarding`, `settings`) | a download begins |
| `model_download_finished` | main | `model_id`, `size_mb`, `duration_s` | a download completes |
| `model_download_failed` | main | `model_id`, `size_mb`, `duration_s`, `reason` | a download fails (not a cancel) |
| `import_started` | main | `paths`, `via` (`drop`, `add_files`, `add_folder`) | a drop or pick starts a haul |
| `import_completed` | main | `files`, `skipped`, `duration_ms`, `zips`, and one count per skip reason that occurred (`skipped_duplicate`, `skipped_not_psd`, `skipped_needs_unzip`, `skipped_no_psd`, `skipped_unreadable`, ...) | a haul reaches done, once |
| `sort_opened` | window | `mockups_bucket`, `suggested_piles`, `from` (`strip`, `to_sort`; those are the only ways in today) | Sort opens |
| `sort_finished_later` | window | `piles` | Finish later on Sort |
| `group_confirmed` | main | `groups`, `singletons`, `suggested_kept` (suggested piles confirmed unchanged), `suggested_changed` (changed, merged or taken apart; Sort can't tell those apart), `made_by_hand`, `partial` (Sort N) | Sort's board is confirmed |
| `look_over_opened` | window | `units_bucket`, `from` (`to_stash`, `after_sort`, `card`, `strip`) | Look it over opens |
| `look_over_finished_later` | window | `stashed`, `left` | Finish later in Look it over |
| `ai_item_approved` | main | `count`, `had_model`, `kind` (`mockup`, `pile`), `edited` (how many of the stashed mockups had AI words changed) | Stash on a mockup or a pile |
| `ai_item_skipped` | main | none | Skip for now |
| `suggestion_edited` | main | `field` (`title`, `description`, `tags`) | a look-over save changes that field |
| `fill_it_myself` | window | none | Fill it myself |
| `ai_suggestion_finished` | main | `model_id`, `duration_ms`, `ok`, `reason` (when not ok), `variant` | the AI finishes (or gives up on) one mockup |
| `first_suggestion` | main | `seconds_since_install` | the first suggestion ever, once per install |
| `search_performed` | main | `hasQuery`, `tagFilter`, `results_bucket`, `had_results`, `meaning_hit` | a search with text |
| `library_filtered` | window | `tags`, `categories`, `starred_only` | the tag filter or Starred changes the shown set without a query |
| `details_opened` | window | `from` (`card`, `keyboard`, `menu`), `search_active`, `result_position_bucket` (`1`, `2-3`, `4-10`, `11+`, when a search is active) | the details sidebar opens on a mockup |
| `photoshop_opened` | main | `from` (`card`, `details`, `menu`; nothing else opens Photoshop today), `ok`, `reason` (when not ok), `search_active`, `result_position_bucket` | Open in Photoshop, with its outcome |
| `mockup_starred` | main | `on`, `from` (`card`, `details`, `menu`) | the star is toggled |
| `library_pile_changed` | main | `action` (`created`, `added`, `removed`, `disbanded`) | a pile changes in the Library |
| `cover_replaced` | main | `source` (`file`, `drop`, `psd_preview`) | a cover is replaced or reset |
| `tag_created` | main | `from` (`look_over`, `details`, `settings`) | a new tag is made |
| `mockups_trashed` | main | `count_bucket`, `from` (`library`, `to_sort`, `to_stash`, `details`) | Move to Trash or Toss |
| `mockups_restored` | main | `count_bucket` | Restore |
| `trash_emptied` | main | `count_bucket`, `kind` (`empty`, `delete_selected`) | delete for good |
| `undo_used` | main | `kind` (the entry's label without numbers, e.g. `move_to_trash`), `via` (`toast`, `menu`; ⌘Z arrives as the menu command) | an undo runs |
| `setting_changed` | main | `setting` (`meaning_search`, `ai_enabled`, `stash_folder_moved`), `value` | one of those changes. There's no stored switch for the first two: `ai_enabled` is the active model going from none to one or back, and `meaning_search` is its model finishing a download (true) or being deleted (false) |
| `update_notice_shown` | main | `version` | a new version is announced |
| `update_download_clicked` | main | `version` | Download in the update notice or About |
| `app_crashed` | main | `process_type`, `version` | next launch after a crash dump appeared |
| `problem_reported` | main | `message`, `details`, `kind` (`problem`, `idea`, `other`), `has_screenshot`, `screenshot` (JPEG data URL, when attached), `related_exception_ids`, `from` (`menu`, `settings`, `error`) | Send in Send feedback; sent even with usage data off |
| `$exception` | main | PostHog's `$exception_list` (via `captureException`), `source` (`main`, `window`, `ipc:<channel>`), `handled` (true for render errors the crash screen caught and for IPC failures) | an error nobody caught, a window error, an IPC handler that threw or a reply that failed its contract (with a fixed message, so the reply's contents can't leak) |

**Errors and failures:** a bug (something threw that nobody expected) is an `$exception` through `captureException`, with paths scrubbed in `before_send`. An expected failure the screen explains ("Photoshop didn't open", a download that failed, a suggestion the model couldn't write) is the `ok: false` and `reason` on that flow's own event, which keeps Error Tracking to real bugs.

## Inferred, not collected

| Question | Worked out from |
|---|---|
| Where onboarding loses people, and how long each step takes | the sequence and timestamps of `onboarding_step_completed` after `app_opened` with `first_launch` |
| Dropped off vs turned off | `usage_data_turned_off` with `where: onboarding` |
| Downloads cancelled | `model_download_started` minus finished and failed |
| Sort or Look it over left without finishing | `sort_opened` / `look_over_opened` with no confirm, stash or finish-later before `app_closed` |
| Search conversion | `search_performed` followed by `details_opened` or `photoshop_opened` with `search_active` |
| How much of the AI's work people keep | `ai_item_approved.edited` over `count`, and `suggestion_edited` by field |
| Time to value | first `app_opened` to first `photoshop_opened` (funnel time to convert) |
| Active days, weeks and returning installs | `app_opened` per install |
| Stash rate | `ai_item_approved.count` over `import_completed.files` |

## Problem reports and feedback

Help › Send Feedback…, Settings › About › Send feedback, and "Report this" on error states open one dialog.

- **What the person chooses:** a type (Problem, Idea, Other), their message, and an optional screenshot of the window, off by default and previewed.
- **What they see before Send:** the exact text that goes with it: version, system, library counts, the crash line and the last 200 log lines, all path-scrubbed, expandable.
- **"Report this" appears** on `ErrorState`, error `Banner`s and error toasts with no action of their own, wherever the app shell is up (so not on the crash or boot screens). Anything the person can fix themselves, or an expected refusal, leaves it out: `report: false` on a toast, `showReport={false}` on a banner (`show-report` in Figma).
- **Opened from an error:** the error's title and screen are filled in, and the report carries the ids of that launch's recent exceptions (`related_exception_ids`), so a report and its error can be found together.
- **Limits:** message 4,000 characters, details 40,000, screenshot about 600 KB.
- **Offline or refused:** offline, the report is kept (up to 5) and sent next launch. If PostHog refuses it or no key is built in, the dialog offers Copy report.

## Logs and crashes

- `userData/logs/designstash.log`, rolling at 1 MB across 3 files, every line scrubbed of paths. Logs never leave the Mac except inside a report the person sends.
- Electron `crashReporter` runs with `uploadToServer: false`. The next launch sends `app_crashed` for each new dump (with consent) and adds a "Crashes" line to the next problem report.

## Setting up PostHog (Neesh)

1. Create a PostHog Cloud project in the US region. Copy the project API key (`phc_...`).
2. In the GitHub repo: Settings › Secrets and variables › Actions › New repository secret `POSTHOG_KEY`. Optionally `POSTHOG_HOST` (leave unset for the US default).
3. The release workflow passes both to the build step as environment variables. The key is baked into the app at build time.
4. In the project settings, turn off "Capture IP address" / discard client IP data, and set a data retention that suits a beta.
5. Build the dashboards from the message in the audit doc (events appear after the first release build sends them).
