# Analytics, errors, logs and feedback: audit (2026-11-03)

What DesignStash sends to PostHog today, what it misses, what we could add in code (for Neesh to approve), and what to build in PostHog. Read with `design/specs/analytics.md`, the current spec.

**Status, later on 2026-11-03:** Neesh approved A, B, C and D, with sending from the first launch and an opt-out event. They're built; `design/specs/analytics.md` v2 is the list as shipped, and this doc's "today" sections describe the app before that work.

## The short answers

**Do errors and logs reach PostHog?** Partly.

- Crashes reach PostHog as `app_crashed`, sent at the next launch.
- Errors nothing catches reach it as `$exception`, from both the main process and the window.
- Errors the app handles reach only the log file. That covers a handler that throws, a stash that fails, a Photoshop that won't open, a suggestion that fails.
- The log file stays on the Mac. Its last 200 lines leave only inside a problem report the person sends.
- Our `$exception` events are built by hand in an older shape. PostHog asks for `captureException`, whose `$exception_list` format its Error Tracking uses to group issues, so ours probably don't group into issues.

**Do feedback and bug reports exist?** Yes: Help › Report a Problem… and Settings › About › Report a problem.

- **What's sent:** the person's words plus the facts: version, system, library counts, a crash line and the last 200 log lines, all path-scrubbed and shown before Send.
- **How it arrives:** as a `problem_reported` event, even with usage data off.
- **Offline:** it queues up to 5 reports for the next launch, and offers Copy report when it can't send.
- **What's missing:** a way in from the places things go wrong, a link to the error that prompted it, a type (bug or idea), and a screenshot.

## What's there today

| Piece | Where | What it does |
|---|---|---|
| Events | `src/shared/telemetry.ts` (14 names), sent from main-process handlers | Counts, durations and enums only, to PostHog US, from the main process (`posthog-node` 5.38) |
| Identity | `telemetryInstallId` | A random install id. No person profile (`$process_person_profile: false`), GeoIP off |
| Consent | Settings › Privacy, onboarding's privacy step | On by default; nothing is sent until onboarding is done; dev, tests and keyless builds send nothing |
| Errors | `create-app.ts`, `ErrorBoundary.tsx`, `ipc/app.ts` | Uncaught main errors and window errors become a scrubbed `$exception` |
| Crashes | Electron `crashReporter`, local only | The next launch sends `app_crashed` with the process type |
| Logs | `userData/logs/designstash.log` | Rolling 1 MB × 3, every line path-scrubbed, local only |
| Problem reports | `ProblemReporter` | `problem_reported`, sent by the person, regardless of the switch |
| Renderer helper | `src/renderer/src/telemetry.ts` (`track()`) | Exists and works, but **nothing calls it** |

**Events sent today:**
- **Launch and health:** `app_opened` (version, library size range), `app_crashed`, `problem_reported`.
- **Adding mockups:** `import_started`, `import_completed` (files, skipped, duration).
- **Sort and stash:** `group_confirmed` (piles, singles), `ai_item_approved` (count, had a model), `ai_item_skipped`, `suggestion_edited` (field).
- **AI:** `first_suggestion` (seconds since install).
- **Search:** `search_performed` (results range, any results, meaning hit, tag filters).
- **Models:** `model_tier_chosen`, `model_download_finished`, `model_download_failed` (reason).

## What's broken or blind today

1. **Onboarding can't be measured at all.** Telemetry stays off until the person finishes the privacy step, so we can't see where people drop off between Welcome, Library location, AI setup and Privacy. That rule is a deliberate privacy choice (spec §13.3a); changing it is a decision below.
2. **First sessions lose their first events.** `app_opened` fires at launch, while telemetry is still off on a first run, so a new install's first `app_opened` never arrives. The documented activation funnel starts at `app_opened`, so first sessions only show up after a relaunch.
3. **Model setup during onboarding is lost.** The AI step comes before the privacy step, so the model picked there (`model_tier_chosen`) and any download that finishes before Privacy (`model_download_finished` or `_failed`) are dropped. That's the very step the funnel needs.
4. **No screen-level events.** The renderer's `track()` has no callers, so Sort, Look it over, the Library, the details sidebar and Open in Photoshop send nothing of their own. The main value moment, opening a mockup in Photoshop, isn't counted.
5. **Handled failures are silent.** A failed IPC handler (`UNEXPECTED_ERROR`), "Couldn't stash that", "Photoshop didn't open", a failed AI suggestion and import skips by reason all stay in the log. Only the total skipped count and download failures reach PostHog.
6. **Errors probably won't group into issues** (see the short answers). Each error also lacks the version and OS, so it can't be split by release.
7. **No shared context on events.** Only some events carry the version. None carry the macOS version, the chip, a RAM tier, the active model or a launch id, so no breakdown by hardware or release works across events.
8. **Retention, cohorts and Lifecycle are limited.** Personless events work in trends and funnels but are excluded from cohorts and Lifecycle insights. PostHog's docs don't say how retention treats them.

## What we could add in code (for approval)

Every proposal keeps the privacy rule: counts, durations, enums, buckets. No paths, names, titles, tags, search text or images.

**A. Fix the gaps (no policy change)**

| # | Change | Answers |
|---|---|---|
| A1 | Hold events fired before onboarding ends, then send them when onboarding finishes with usage data on (drop them if it's off). Add `onboarding_completed` with `duration_ms`, `ai_on`, `model_id`, `meaning_search_on`, `custom_library_location` | First-session `app_opened`, onboarding's model choice and downloads stop disappearing |
| A2 | Common properties on every event: `$app_version`, `os_version`, `chip` (M1 to M5 family), `ram_tier`, `active_model`, `library_size_bucket`, `launch_id`, `channel` (dev, beta, release) | Breakdowns by release and hardware everywhere |
| A3 | Errors through `captureException` (structured `$exception_list`), with path scrubbing in `before_send`, the `source` (main, window, ipc:<channel>) and the version on each | Errors grouped into issues in Error Tracking, per release |
| A4 | Handled failures as errors too: IPC `UNEXPECTED_ERROR` with its channel, plus the failures the screen shows ("Couldn't stash", "Couldn't save", Photoshop didn't open, a suggestion failed), as exceptions marked handled | The errors people actually see, counted |

**B. Onboarding funnel (needs the decision below)**

| # | Event | Properties |
|---|---|---|
| B1 | `onboarding_step_viewed` | `step` (welcome, stash, ai, privacy, done) |
| B2 | `onboarding_step_completed` | `step`, `duration_ms`, plus the AI step's `ai_on`, `model_id`, `download_started`, `apple_available` |

**C. Key flows**

| # | Event | Properties | Answers |
|---|---|---|---|
| C1 | `photoshop_opened` | `from` (card, details, pile), `ok`, `reason` when not ok | The north-star action, and how often it fails |
| C2 | `sort_opened`, `sort_finished_later` | `mockups_bucket`, `suggested_piles`; later: `piles_done` | Where Sort is left |
| C3 | extend `group_confirmed` | `suggested_kept`, `suggested_changed`, `made_by_hand` | How good the pile suggestions are |
| C4 | `look_over_opened`, `look_over_finished_later` | `units_bucket`; later: `done`, `left` | Where Look it over is left |
| C5 | `fill_it_myself` | `field_count` | How often people opt out of the AI |
| C6 | extend `ai_item_approved` | `ai_fields_kept` (0 to 3), `edited_fields` | How much of the AI's work is kept |
| C7 | `search_result_opened` | `position_bucket`, `meaning_hit` | Whether search finds the right thing (conversion) |
| C8 | `details_opened`, `mockup_starred`, `cover_replaced`, `tag_created` | counts, `from` | Library feature use |
| C9 | `mockups_trashed`, `mockups_restored`, `trash_emptied`, `undo_used` | `count_bucket`, `kind` | Mistakes and recovery |
| C10 | `ai_suggestion_finished` | `model_id`, `duration_ms`, `ok`, `reason` | AI speed and failure rate by model and hardware |
| C11 | `app_closed` | `session_ms` | Time in the app per launch |
| C12 | `update_notice_shown`, `update_download_clicked` | `version` | Release adoption |

**D. Feedback**

| # | Change |
|---|---|
| D1 | A "Report this" action on error states and failure toasts, opening Report a problem with what failed filled in (the error's code and the screen) |
| D2 | Link a report to the last error: the report carries that `$exception` id, so the two can be found together |
| D3 | A type in the dialog: Bug, Idea, Other |
| D4 | Optional screenshot of the window, off by default and previewed before Send (needs care: covers show the person's mockups) |

## Decisions for Neesh

1. **Onboarding before consent.** Seeing drop-off means sending from the first screen.
   - **Option a:** say so on Welcome ("DesignStash sends anonymous usage counts. You can turn this off in step 4 or in Settings").
   - **Option b:** keep today's rule and only learn about people who finish, or who come back later.
   - Recommendation: a, since the data is anonymous counts and the switch is two screens away.
2. **Person profiles.** Turning them on keeps the random install id and adds no personal data, but unlocks cohorts and Lifecycle (and retention, if personless events don't count there). PostHog bills anonymous and identified events differently. Recommendation: turn them on with only the common properties from A2 as person properties.
3. **Order of work.** Suggested: A1 to A4 first (fixes and errors), then C1, C7, C3 and C6 (the value questions), then B (after decision 1), then D1 and D2.

## What to build in PostHog

**Now, from today's events:**

1. **Activation funnel:** `app_opened` → `model_download_finished` (or `model_tier_chosen`) → `import_completed` (files > 0) → `ai_item_approved` → `search_performed` (had_results). Note that today it misses first sessions and onboarding downloads (gaps 2 and 3).
2. **Weekly use:** weekly active installs, files imported, mockups stashed, searches.
3. **Search quality:** share of searches with no results per week, results range, meaning-hit share.
4. **AI:** median `first_suggestion` seconds, `suggestion_edited` by field over `ai_item_approved` (edit rate), skips.
5. **Health:** crashes by process and version, exceptions by version, download failures by reason, the problem report list.
6. **Releases:** launches by version.

**After the code changes:** onboarding funnel (B), core loop funnel (`import_completed` → `group_confirmed` → `look_over_opened` → `ai_item_approved` → `photoshop_opened`), search conversion (`search_performed` → `search_result_opened`), AI speed by model and chip, Error Tracking issues per release, time in app.

## The message for PostHog's assistant

Version 2, for the events in `design/specs/analytics.md` v2. It replaces the first draft; send it once a build with these events is out, though it asks for insights to be built ahead of the data.

```
I have a macOS desktop app, DesignStash (a local library for designers' Photoshop mockups). Each install sends anonymous events from the app's main process with posthog-node: distinct_id is a random install id, person profiles are off ($process_person_profile: false), GeoIP is off. Events carry only counts, durations, enums and ranges. Most of these events have little or no data yet, so please build the insights anyway.

Every event also has: $app_version, os_version, chip (e.g. "M3 Max"), ram_gb, active_model, library_size_bucket ("0", "1-9", "10-49", "50-199", "200-999", "1000+", "unavailable"), launch_id (one per launch), channel, onboarded (boolean).

Events and their own properties:

Launch and consent
- app_opened: first_launch (boolean; true on an install's first run)
- app_closed: session_ms
- usage_data_turned_off: where ("onboarding", "settings"). After this event that install sends nothing more.
- usage_data_turned_on: where

Onboarding (sent from the first launch)
- onboarding_step_completed: step ("welcome", "stash", "ai", "privacy", "done"), rerun (boolean). For step "stash": custom_location, existing_library. For step "ai": ai_on, model_id, meaning_search_on, download_started, apple_available. Step "done" means onboarding finished.

Models
- model_tier_chosen: tier
- model_download_started: model_id, size_mb, from ("onboarding", "settings")
- model_download_finished: model_id, size_mb, duration_s
- model_download_failed: model_id, size_mb, duration_s, reason

Adding and sorting
- import_started: paths, via ("drop", "add_files", "add_folder")
- import_completed: files, skipped, duration_ms, zips, plus a count per skip reason that occurred (skipped_duplicate, skipped_not_psd, skipped_needs_unzip, skipped_no_psd, skipped_unreadable, ...)
- sort_opened: mockups_bucket, suggested_piles, from ("strip", "to_sort")
- sort_finished_later: piles
- group_confirmed: groups, singletons, suggested_kept, suggested_changed, made_by_hand, partial

Look it over and the AI
- look_over_opened: units_bucket, from
- look_over_finished_later: stashed, left
- ai_item_approved: count, had_model, kind ("mockup", "pile"), edited (how many of the stashed mockups had AI words changed)
- ai_item_skipped
- suggestion_edited: field ("title", "description", "tags")
- fill_it_myself
- ai_suggestion_finished: model_id, duration_ms, ok, reason, variant
- first_suggestion: seconds_since_install

Finding and using
- search_performed: hasQuery, tagFilter, results_bucket, had_results, meaning_hit
- library_filtered: tags, categories, starred_only
- details_opened: from ("card", "keyboard", "menu"), search_active, result_position_bucket ("1", "2-3", "4-10", "11+")
- photoshop_opened: from ("card", "details", "menu"), ok, reason, search_active, result_position_bucket
- mockup_starred: on, from

Keeping the library
- library_pile_changed: action ("created", "added", "removed", "disbanded")
- cover_replaced: source ("file", "drop", "psd_preview")
- tag_created: from
- mockups_trashed: count_bucket, from
- mockups_restored: count_bucket
- trash_emptied: count_bucket, kind
- undo_used: kind, via ("toast", "menu")
- setting_changed: setting ("meaning_search", "ai_enabled", "stash_folder_moved"), value
- update_notice_shown: version
- update_download_clicked: version

Health and feedback
- app_crashed: process_type, version
- problem_reported: message, details, kind ("problem", "idea", "other"), from ("menu", "settings", "error"), has_screenshot, related_exception_ids. Sent even by installs with usage data off, because the person presses Send. May include screenshot (a JPEG data URL).
- $exception: captured with captureException, with source ("main", "window", "ipc:<channel>") and handled.

Please create these dashboards:

Dashboard "Onboarding"
1. Funnel, ordered, 7-day window: app_opened where first_launch = true, then onboarding_step_completed for step welcome, stash, ai, privacy, done, in that order. Show drop-off and median time between steps.
2. Installs that turned usage data off during onboarding: unique distinct_ids with usage_data_turned_off where where = "onboarding", per week, next to the count that reached step "done". These people didn't drop off, and I want them kept apart from those who did.
3. AI choices at the ai step: share of ai_on, share of meaning_search_on, share of apple_available, breakdown by model_id, and by chip and ram_gb.
4. New installs per week: unique distinct_ids with app_opened where first_launch = true, by $app_version.

Dashboard "Activation and core loop"
5. Funnel, 14-day window: onboarding_step_completed (step done) → import_completed where files > 0 → group_confirmed → ai_item_approved → photoshop_opened where ok = true. Show time to convert; the last step is time to first value.
6. Sort: sort_opened vs group_confirmed vs sort_finished_later per week. Share of suggested piles kept: sum(suggested_kept) / (sum(suggested_kept) + sum(suggested_changed)).
7. Look it over: look_over_opened vs look_over_finished_later vs ai_item_approved per week; average of left on look_over_finished_later.
8. Stash rate: sum(ai_item_approved.count) / sum(import_completed.files) per week.

Dashboard "AI quality"
9. Share of AI work kept: 1 - sum(ai_item_approved.edited) / sum(ai_item_approved.count), per week. suggestion_edited by field. fill_it_myself and ai_item_skipped per week.
10. ai_suggestion_finished: median and 90th percentile duration_ms by model_id and by chip; share with ok = false, broken down by reason.
11. first_suggestion.seconds_since_install: median and 90th percentile.

Dashboard "Search and use"
12. Search conversion, within 5 minutes: search_performed → details_opened or photoshop_opened where search_active = true. Breakdown of the opened result by result_position_bucket.
13. Share of search_performed where had_results = false, per week; share with meaning_hit = true.
14. photoshop_opened per week, per active install, and share with ok = false broken down by reason.
15. Feature use per week as a table: library_filtered, details_opened, mockup_starred, library_pile_changed by action, cover_replaced by source, tag_created, mockups_trashed, mockups_restored, trash_emptied, undo_used by kind, setting_changed by setting.
16. Time in the app: median app_closed.session_ms; weekly active installs from app_opened; share of installs with app_opened on 2 or more days.

Dashboard "Health and releases"
17. Import skips: sum of each skipped_* property per week; sum(skipped) / sum(files).
18. Model downloads: started vs finished vs failed per week by model_id (started minus the other two is cancels); failures by reason; median duration_s.
19. Stability: app_crashed by process_type and $app_version; $exception by source and $app_version; crash-free installs per version.
20. Releases: app_opened by $app_version; update_notice_shown vs update_download_clicked by version.
21. Feedback: a table of problem_reported, newest first, with time, kind, from, message, has_screenshot and related_exception_ids; a count per week by kind.

Also: in Data management, add a short description to each event and property above from these notes. Tell me which of these won't work with personless events (especially retention, unique counts or "2 or more days"), and what you'd do in each case. Tell me too whether my $exception events are grouping into Error Tracking issues.
```

## Sources

- [Anonymous vs identified events](https://posthog.com/docs/data/anonymous-vs-identified-events), PostHog docs (checked 2026-11-03)
- [Person processing](https://posthog.com/handbook/engineering/person-processing), PostHog handbook (checked 2026-11-03)
- [Capture exceptions for error tracking](https://posthog.com/docs/error-tracking/capture), PostHog docs (checked 2026-11-03)
- [Grouping exceptions into issues](https://posthog.com/docs/error-tracking/grouping-issues), PostHog docs (checked 2026-11-03)
- [Node.js Error Tracking installation](https://posthog.com/docs/error-tracking/installation/node), PostHog docs (checked 2026-11-03)
