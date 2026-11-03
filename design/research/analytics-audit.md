# Analytics, errors, logs and feedback: audit (2026-11-03)

What DesignStash sends to PostHog today, what it misses, what we could add in code (for Neesh to approve), and what to build in PostHog. Read with `design/specs/analytics.md`, the current spec.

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

See the copy in the reply to Neesh; it's kept here too.

```
I have a macOS desktop app, DesignStash (a local library for designers' Photoshop mockups). It sends anonymous events from its main process with posthog-node: distinct_id is a random install id, person profiles are off ($process_person_profile: false), GeoIP is off. Events carry only counts, durations, enums and ranges, never names or text. Some events may have little or no data yet; please build the insights anyway.

Events and their properties:
- app_opened: version, library_size_bucket ("0", "1-9", "10-49", "50-199", "200-999", "1000+", "unavailable")
- import_started: paths (number)
- import_completed: files (number landed), skipped (number), duration_ms
- group_confirmed: groups (number of piles), singletons (number)
- ai_item_approved: count (mockups stashed), had_model (boolean)
- ai_item_skipped: no properties
- suggestion_edited: field ("title", "description", "tags")
- first_suggestion: seconds_since_install
- search_performed: hasQuery (boolean), tagFilter (number), results_bucket (same ranges as above), had_results (boolean), meaning_hit (boolean)
- model_tier_chosen: tier
- model_download_finished: model_id, size_mb, duration_s
- model_download_failed: model_id, size_mb, duration_s, reason
- app_crashed: process_type ("main", "renderer", "GPU", ...), version
- problem_reported: message (the tester's words), details (system facts and log lines)
- $exception: $exception_message, $exception_type, $exception_stack, source

Please create a dashboard called "DesignStash beta" with these insights:
1. Activation funnel, ordered, 14-day conversion window, by unique distinct_id: app_opened → model_download_finished OR model_tier_chosen → import_completed where files > 0 → ai_item_approved → search_performed where had_results = true. Break down step 2 by model_id.
2. Weekly active installs: unique distinct_ids with app_opened, per week.
3. Weekly volume: sum of import_completed.files, sum of ai_item_approved.count, count of search_performed, per week.
4. Import health: import_completed, sum of skipped divided by sum of files, per week; and median duration_ms.
5. Search quality: share of search_performed where had_results = false, per week; breakdown of search_performed by results_bucket; share with meaning_hit = true.
6. AI edit rate: count of suggestion_edited broken down by field, divided by sum of ai_item_approved.count, per week. Plus count of ai_item_skipped per week.
7. Time to first AI suggestion: median and 90th percentile of first_suggestion.seconds_since_install.
8. Sort sizes: average of group_confirmed.groups and group_confirmed.singletons per week.
9. Model downloads: model_download_finished vs model_download_failed per week, failures broken down by reason and by model_id; median duration_s by model_id.
10. Stability: app_crashed per week broken down by process_type and version; $exception count per week broken down by source; app_opened broken down by version (release adoption).
11. Problem reports: a table of problem_reported events, newest first, showing time, message and details.

Also, in Data management, add a short description to each event above using the property notes I gave. Tell me if anything here won't work with personless events (especially retention or unique counts), and what you'd change.
```

## Sources

- [Anonymous vs identified events](https://posthog.com/docs/data/anonymous-vs-identified-events), PostHog docs (checked 2026-11-03)
- [Person processing](https://posthog.com/handbook/engineering/person-processing), PostHog handbook (checked 2026-11-03)
- [Capture exceptions for error tracking](https://posthog.com/docs/error-tracking/capture), PostHog docs (checked 2026-11-03)
- [Grouping exceptions into issues](https://posthog.com/docs/error-tracking/grouping-issues), PostHog docs (checked 2026-11-03)
- [Node.js Error Tracking installation](https://posthog.com/docs/error-tracking/installation/node), PostHog docs (checked 2026-11-03)
