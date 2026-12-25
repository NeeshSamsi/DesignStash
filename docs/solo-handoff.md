# DesignStash · Solo handoff

Solo project 11 (DesignStash) was closed on 2026-12-25. This file keeps what was worth keeping from it, so the project can be picked up again, in Solo or out of it:

- the **Roadmap** (scratchpad 46): open items, decisions, design explorations, the "Done, awaiting approval" list and ideas for later;
- the **Changelog** (scratchpad 47), which was still empty: nothing had been signed off yet;
- the five task briefs still open in Solo (64, 65, 67, 71, 72);
- how the work was run with Solo agents.

The **Technical guide** (scratchpad 62) is kept whole in [`technical-guide.md`](technical-guide.md). Read it before changing code: stack, repo map, IPC, data, every core flow, the design-system pipeline, testing, working agreements and gotchas.

Solo had no todos, no timers and no prompt templates of its own for this project. Its processes were `Dev` and `Drizzle Studio` (both in `solo.yml`), plus idle agents and terminals with nothing to keep.

## Contents

1. [Bringing it back into Solo](#1-bringing-it-back-into-solo)
2. [Where things stand](#2-where-things-stand)
3. [Open items](#3-open-items)
4. [Decided, don't reopen](#4-decided-dont-reopen)
5. [Done, awaiting approval](#5-done-awaiting-approval)
6. [Ideas for later](#6-ideas-for-later)
7. [Where everything lives](#7-where-everything-lives)
8. [How the work ran in Solo](#8-how-the-work-ran-in-solo)
9. [The last task briefs](#9-the-last-task-briefs)

## 1. Bringing it back into Solo

1. Add the repo folder as a project. `solo.yml` brings back the `Dev` (`pnpm dev`) and `Drizzle Studio` (`pnpm db:studio`) processes.
2. Recreate the three permanent scratchpads. Each carried a banner: never delete or archive it without Neesh confirming twice, and update it in the same session as the work.
   - **Technical guide:** `scratchpad_load_from_file` on `docs/technical-guide.md`. Refresh its "Last checked" line after a first read against the code (milestone 8 is missing from it).
   - **Roadmap:** sections 3 to 6 of this file. Its sections were Build (decided, being built), Design (explorations; nothing is built until Neesh picks), Done awaiting approval, and Features (later). Section 8's "Rules for agents" sat at its foot.
   - **Changelog:** empty. Work moves into it, dated, with its codes and commits, only once Neesh approves it from "Done, awaiting approval".
3. Point `CLAUDE.md`'s "Source of truth" line at the new scratchpads. It still names the long-dead `solo://proj/6/...` spec links; the code has been the source of truth since September.
4. The orchestrator's own memory notes still refer to scratchpads 46, 47 and 62 in project 11. Repoint them at the new numbers.
5. Old scratchpad numbers quoted in commits and docs (31, 48 to 72) belong to the closed project and can't be opened any more. Their gist is here or in `design/`.

## 2. Where things stand

As of 2026-12-25, after milestone 8 was merged:

- **`main` holds everything.** The work since October was built on `feat/shadcn-ui` and merged in eight milestone PRs (#1 to #7, and milestone 8). Their PR bodies say what each one carried, and the bodies are also in `tmp/milestones/` (local only). From here on, each request gets its own branch from `main` (`feat/<topic>`, `fix/<topic>`), merged with a merge commit once Neesh approves.
- **Release:** release-please keeps release PR #8 ("release designstash 0.1.0") open. Merging it tags `v0.1.0`, creates the GitHub Release, and the `xcode-27` job builds and attaches the DMG, which the app's update notice reads. Nothing has been released yet. The last local build is `dist/DesignStash-0.1.0-rc.1-arm64.dmg`, ad-hoc signed.
- **PR #9** (`fix/ci`: Node 24, timeouts for slower machines, no run pile-ups) is open and isn't merged. Its checks were green on 2026-11-03, but CI can't start any more (section 3, Known issues).
- **Last full check, on `074629f`** (2026-11-03): typecheck, lint and `ds:check` clean; 4,644 unit tests pass (4 skipped); e2e 52 of 52 on dev and on the package; `codesign --verify --deep --strict` passes.
- **Nothing is approved yet.** Everything built is in section 5, waiting for Neesh to try it.

## 3. Open items

### Waiting on Neesh

- **Try the app and approve** the "Done, awaiting approval" list (section 5), so the Changelog can start. Especially ⌘Z in fields, flows and the app, and the confirms that became instant actions with Undo.
- **Business model.** Subscription or one-time payment is still open. If people download an open model and run it on their own Mac, what would justify a subscription? Brainstorm which features could be paid, then build a gate for the chosen model where it shows in the product (ProGate and the entitlements plumbing were deleted in the audit, F-059). Likely path for a paid one-time app: a store (Lemon Squeezy, Paddle or Gumroad) for payment and delivery, an update feed (JSON) on his site, a light licence-key check, and Developer ID signing with notarization. A private repo would hide releases from the app's unauthenticated update check (404) and bill macOS CI minutes.
- **GitHub setup for releases:** tick Actions › General › "Allow GitHub Actions to create and approve pull requests", create the PostHog project and add the `POSTHOG_KEY` secret (the release workflow passes it to the build), then merge the release PR when it's time to ship.
- **Branch protection on `main`:** recommended, not answered. release-please's PRs use the default Actions token, so `build` and `e2e` never run on them; requiring those checks needs an admin bypass, or release PRs can't merge. No required approvals: GitHub doesn't let Neesh approve his own PR.
- **PostHog person profiles:** undecided, so they stay off.
- **Welcome note copy** ("Anonymous usage data is on to help improve DesignStash. You can switch it off in a moment.") awaits approval in Figma.
- **Card cover corners (B5):** the cover is a plain 14 radius with no squircle, a deliberate fix (130f9b1) after the clip-path squircle looked wrong. Should the cover get `corner-shape` too?
- **AI gold set:** should the gold drop placeholder colours (37 of 90 entries have them)? Should apparel and print mockups, where the print is the whole product, get no colour?
- **Demo videos** (`demo/storyboards/from-download-to-stash.md`, Figma page "Marketing · Demo videos"): storyboard A, B or C (or a mix), the end-card line, the demo brand (a coffee roaster was suggested), 9:16 crops, the replay demo mode and 125% zoom capture. Liked: "Go nuts hoarding." and the shape of "Stash it now. Sniff it out later.", with each half saying how the app helps. Rejected: "Every mockup, findable." and "Drop a zip. Get a pile." Avoid dig, bury and toss.
- **Notice layers (parked):** hiding "Delete this layer" overlays from the AI and the covers waits until Neesh runs into it in use (31 of 78 PSDs have one, only #9 partially).

### Before sharing a build widely

- A Developer ID signature and notarization. Ad-hoc builds need macOS's Open Anyway. `pnpm package:mac:signed` and `scripts/packaging/README.md` list the secrets it needs.
- Vision and Foundation Models under the hardened runtime are unchecked until a signed build exists, as are any Mac App Store sandbox entitlements.
- `electron-updater` for in-place updates is planned (`technical-guide.md` section 12). Today the app only points at the release page.

### Not verified yet

- Nothing has reached a real PostHog project: event receipt and Error Tracking grouping are untested.
- The Send feedback dialog over Sort and Look it over, and `details_opened` from the keyboard.
- Possible Error Tracking noise: plain thrown errors such as "No image size" (`cover-service.ts`) and "A pile needs a name" (`pile-titles.ts`) would arrive as handled exceptions. Look once real data arrives.
- Sort's drag preview at a real "More Space" display scaling (only checked in a 2560-wide window).
- If Apple Intelligence is turned off while `apple` is the active model, the app now waits and shows a notice (H-1). Worth a real try.

### Known issues and small follow-ups

- **CI can't start (found 2026-12-25):** GitHub no longer runs `macos-14` ("The configuration 'macos-14-arm64-us-default' is not supported"), so `build` and `e2e` in `.github/workflows/ci.yml` are cancelled before any step on every PR. PR #9 (`fix/ci`) keeps `macos-14` too. Move both jobs to a supported Apple Silicon image (for example `macos-15`, or `xcode-27` as the release job uses) and fold that into #9. Milestone 8 (#10) was merged on its local gate for this reason.
- **Flaky e2e:** `e2e/layout.spec.ts:106` at 1440×900 (the copy summary's auto-dismiss ran past the 12 s wait under load; give the wait more room or read the widget's own dismiss time) and `e2e/specs/my-stash.spec.ts:99` (the tag filter timed out once on the package, then passed 12 of 12).
- **Meaning search cold start:** the 300 ms wait sits at the model's cold start (about 0.3 s on a quiet Mac). On a busy Mac a first search shows keyword results first and the meaning hits about 0.7 s later. Fine as it is; if it bothers Neesh, wait longer or keep the model warm longer.
- **Zip import limits:** moving the stash folder mid-import doesn't carry the staging folder for zips inside zips (a paused import needing one stops as "drive unplugged"). Names sharing only a download-site word ("Free_Leggings", "Free_Top") stay one pile; colour words ("Phone Back Dark") aren't stripped from stems.
- **AI limits:** the long-scroll MacBooks get read as "flexible" or "curved" laptops; the 9B still describes the placeholder in about one answer in six; Apple's bad "also called" names fell from 30% to 18% (the rule that halves them costs recall). If printed text keeps slipping through, OCR the cover with the macOS text recognizer and remove those words (`design/research/vlm-prompting-2.md`, item 11).
- **Help › DesignStash Guide** stays out of the menu until `GUIDE_URL` in `src/main/menu.ts` is set.
- **A3 in Figma:** the AI setup screens' Download button should read the total ("Download 5.6 GB"). It's an instance text property the plugin can't write, so it needs Figma desktop.
- **The dev-library backup** `tmp/dev-move-library-2026-10-27T04-40-35-336Z/` can go once the dev library looks right.

## 4. Decided, don't reopen

The settled UX list (details sidebar, no sidebar Add button, hairline search and sort, card sizes, motion, minimum window, dark only, intake names and the rest) is in `technical-guide.md` section 9. Also decided:

**AI**
- **Models:** Qwen3-VL 4B Instruct is the default (Apache 2.0, `Qwen/Qwen3-VL-4B-Instruct-GGUF`, Q4_K_M with a Q8 mmproj, about 3 GB; 5.1% of answers hallucinated against 16.2% before, same 3.6 s). Qwen3.5 9B (`unsloth/Qwen3.5-9B-GGUF`, `--reasoning off`) is the large tier, and Apple's on-device model is built in. Qwen 2.5 VL 3B was dropped because its licence is non-commercial only. Neesh is fine with Apache 2.0.
- **Every pile variant is analysed alone** (2e703bc): any form of the top's words made the models copy its scene onto variants that differ.
- **Pile edits:** the 9B judges whether an edit to the top applies to each variant; the 4B and Apple judge nothing, and the edit is offered with a preview wherever it didn't reach. Accepting rewrites only the change. A copy, marked so, is the fallback when the rewrite fails. Accepting drops the variant's own suggestions in each category the edit added a tag to.
- **"Taking a while"** shows at 2.5 times the median of the Mac's last 20 runs of that model, within a floor and ceiling per model.
- **Placeholder covers:** the design slot is found at import and masked or labelled for the model; the kit's own preview image replaces a placeholder cover.

**Search**
- **Meaning search:** nomic-embed-text v1.5 (146 MB, Apache 2.0) with a rank rule: keyword hits first, then up to six meaning hits at a cosine of 0.55 or more. Six is Neesh's call: a few wrong results beat a buried mockup. Not shipped: image embeddings (SigLIP), Apple's built-in embeddings, Qwen3-Embedding, porter stemming and compact vectors, each measured and found worse.
- **Hidden search words:** a mockup thesaurus of synonyms and the file and folder name words go in a hidden `keywords` column, ranked below direct hits.
- ⌘F is Search, with ⌘K kept as an alias. The pages have no shortcuts.

**Product**
- **Undo:** Toss, Delete model and Discard changes are instant with Undo. Only Empty Trash, Delete for good and Delete entry stay permanent, each with a red confirm and "This can't be undone."
- **PSB** files are supported fully and kept as `original.psb`.
- **Zips** of different products split into piles by name stem; a zip stays whole when every name shares a start.
- **Report this** appears only on failures the person can't fix themselves.
- **Telemetry** sends from the first launch (an allow-list until onboarding is done); turning it off sends one event saying where.
- **Sort:** a plain "Suggested" badge on piles the app proposed, until the person changes the pile.
- **Cards:** To sort cards have no hover button; a starred card's star sits in the corner at rest and slides left as ⋯ grows in on hover (D5, option A).
- **Design system:** every screen goes through its `components/*` wrapper, never the raw `ui/*` primitive, guarded by a lint rule (H-13).
- **Versions:** release-please on `main`. A `feat` bumps the middle number, a fix the last; 1.0.0 is Neesh's call (likely the paid launch), forced with a `Release-As: x.y.z` footer. Neesh says "minor" for the last number and "mid" for the middle one. A build for him to try before approval gets a prerelease version (`0.3.0-rc.1`) and isn't published.
- **Demo clip 2** shows no Photoshop window: it ends on clicking Open in Photoshop, then the end card (Adobe screenshots need written permission).

## 5. Done, awaiting approval

Built, tested and committed, waiting for Neesh's sign-off before each goes into the Changelog. Grouped by the milestone PR that took it to `main`; each PR body has the detail and the checks.

**Milestone 1 · shadcn design system and the Figma-to-code pipeline (#1).** The Figma snapshot in `design/figma/`, `pnpm ds` and `ds:check`, typed component stubs, the DEV catalog.

**Milestone 2 · the first full build of every flow (#2, to 2026-10-20)**
- The Phase 0 to 9 build: every flow ported from Figma (My Stash, Detail, the inboxes, Trash, Settings, Sort, Look it over, Gather, Start, the stash check and errors), the vision AI runtime and the e2e suite.
- QA fixes F1 to F11 and the visual pass.
- B1 no sidebar Add button; B2 the live "waiting to be sorted" strip; B3 one overlay scrollbar for the whole app.
- B4 to B7: the details sidebar in place of the Detail modal, the pile page, card corners R2, the hairline toolbar, panel and card-hover motion; padding one step tighter; minimum window 1088×680.

**Milestone 3 · audit fixes, zip import, AI prompt tuning and Figma sync (#3, 2026-10-21)**
- The audit fix build: 102 commits of bug fixes, simplifications (migration 0010), the production CSP and the Anton design pass with new motion, shadow and icon tokens.
- Figma full sync: every flow page and component set checked against the code; 83 screens added, 23 retired.
- Zip import: drop `.zip` downloads straight in; PSDs stream into the stash, one level of nested zips, cleaned zip names, one pile per zip. The test set and its `MANIFEST.md`.
- The vision prompt tuned for search on the real test set, with the eval harness in `scripts/ai-eval/` (review page linked in section 7). Hyphenated and plural searches fixed.

**Milestone 4 · search, the Swift helper, privacy and beta releases (#4, 2026-10-22)**
- The model switch to Qwen3-VL 4B, Qwen3.5 9B and Apple's built-in model, with a prompt profile per model.
- The Swift helper (`native/designstash-helper/`) for OCR, people, classify, feature prints and Apple's on-device model.
- Synonyms and name words as hidden search words; meaning search built in, measured on blind searches against every alternative.
- Placeholder covers give way to the kit's preview; Workstream A (the tuned prompts, scene-thing checks, dropped folder names, Apple Intelligence off notice).
- The real macOS menu; meaning search as its own card in onboarding (D6 M2).
- Unsigned beta builds, the release workflow and the update notice; telemetry (Workstream E: PostHog opt-out, Report a problem, the rotating log, crash dumps).

**Milestone 5 · pile titles and AI rounds 3 and 4 (#5, 2026-10-23 to 25)**
- Fonts: Unbounded and Funnel Sans bundled, Inter removed; menus at the pointer flip left near the window edge.
- Pile variants get their own AI suggestion in Look it over (`look-over:draft` push).
- AI round 3: A (the placeholder and invented surfaces), B (variants analysed alone), C (the judged edit carry-over), D (when "taking a while" shows); AI round 4 (`design/research/ai-round4.md`).
- Zips of different products split into piles by stem.
- The dev seed tool (`pnpm seed:dev`).

**Milestone 6 · whole-app audit fixes, undo everywhere and housekeeping (#6, 2026-10-26 to 28)**
- L6 and L7: AI writing and edit offers in Look it over. L8: pile titles as a base and a variation (TitlePair).
- The read-only whole-app audit: 80 findings, 76 fixed in eleven batches (B1 bootstrap, B2 stash folder and models, B3 data, B4 search, B5 import and PSD, B6 AI runtime, B7 flows, B8 details and Settings, B9 grid and crashes, B10 cleanup, B11 CI and e2e) plus the F-071 to F-080 addendum.
- Undo, contextual and app-wide (`design/specs/undo.md`): ⌘Z acts on the innermost thing, ⇧⌘Z redoes, Edit › Undo names the action, toasts' Undo works out of order when nothing newer touched the same things.
- Packaging fixes (relative llama-server links, the installed app ignores the dev URL, ad-hoc signing).
- Housekeeping H-1 to H-17: Apple Intelligence off mid-session, suggestions once a model can run, a second ask for a cold meaning search, lookalike letters, PSB support, every component through its wrapper, Figma forms matching the code, re-timing on a 5,040-mockup library (first paint 0.38 s, was 2.16 s).
- A real 9B run on the package: 90 of 90 suggestions written, 12 of 12 piles named, no errors.

**Milestone 7 · demo video pipeline and research (#7, 2026-10-29 to 30).** Capture from the real app, the Figma video kit, measured reference rules R1 to R18 (`design/research/demo-video-references.md`), and storyboards A to C for clip 1.

**Milestone 8 · tester fixes, analytics v2 and Send feedback (2026-11-03)**
- Tester fixes: Sort's Suggested badge, drops into On its own, the drag preview following the pointer; "Written by AI" marks in Look it over; full-screen controls clickable over the title bar; a mockup restored by a re-import shows at once; sort first in the toolbar; the tag pill's X animates; deleted models remove their files after the Undo window; counts in copy agree at 1, 2 and many; To sort cards without a hover button; the starred card's star at rest.
- Analytics v2 (`design/specs/analytics.md`, reasoning in `design/research/analytics-audit.md`): 39 events, common properties on every event, `captureException` with path scrubbing, consent events and copy.
- Send feedback: one dialog from Help, Settings and Report this, with a type, an optional screenshot and the ids of this launch's recent errors.

## 6. Ideas for later

- **Bring-your-own-PSD mockup editor** (research done 2026-10-22). 68% of the 40 test-set PSDs re-render exactly from the file's own data, 10% approximately, 22% need the undocumented Liquify filter. Phase 0 spike 1 to 2 weeks (it would also re-render covers with "REMOVE THIS LAYER" overlays hidden), MVP 6 to 8 weeks. `design/research/mockup-editor-feasibility.md`.
- **Your own mockup from an image** (far future): drag an image in to fill a custom PSD mockup, with a simple editor.
- **Sort against the existing library** (Neesh, 2026-10-21): when a new haul is sorted, also look at what's already stashed, so a new `phone_side.psd` can join a stashed "Clay iPhone 15 Pro" pile. Suggest "Add to <existing pile>" on the Sort board using today's signals plus similarity to stashed mockups (the helper's feature prints could serve). Open: joining as a variant or making a new pile, how the board shows a stashed pile, on-device embeddings only or the AI suggestions too.
- **Tone presets for AI titles and tags:** Descriptive, Short, Client-ready or Playful, plus tagging density, set in Settings › AI model with an override per haul.
- **Custom titling presets:** named rules people write, chosen per haul, with a length cap, wording only (never the tag list), and the default when the output is empty.
- **Guess ahead for variants:** while the top is open in Look it over, start its variants' suggestions from its suggested title and tags; redo them only if it's edited.
- **Pro features, designed and dormant:** semantic search, unlimited mockups, batch export, 3D previews. The Pro gate and Upgrade screens are kept in Figma as future designs.
- **The error palette:** holly (error) is still saturated next to the muted info, warning and success ramps. Muting it with a slightly higher chroma cap was offered and not done.

## 7. Where everything lives

**In the repo**
- `docs/technical-guide.md`: the engineer's reference.
- `design/README.md` (Figma to code), `design/specs/*.md` (behaviour specs: ai, analytics, cover, detail, inboxes, library, look-over, pile-titles, piles, settings, tags, undo), `design/research/*.md` (every research round), `design/figma-sync-*.md`, `design/plans/`.
- `demo/storyboards/from-download-to-stash.md`: clip 1's shot list.
- `scripts/ai-eval/`: the AI eval harness, `gold.json` and the blind set `gold-blind.json` (`pnpm ai-eval:covers`, `ai-eval:run`, `ai-eval:score`).

**Figma**
- Design file `fB8PHTrzz89lAQOhXbsHMK`: Components, the `↳` flow pages (Start, Gather, Sort, Look it over, Library, Inboxes & Trash, Settings, Integrity & errors), Archive (retired screens and decided explorations, never deleted), and "Marketing · Demo videos". Design explorations sit on the Archive page, row y=12966 (D5 is on ↳ Library, section "D5 · The star at rest"). The Education plan caps the Figma MCP at 200 calls a day and 10 a minute.
- FigJam flow board `RJ7VwVbHDQP83mEDOTGQXn`.

**claude.ai pages (private to Neesh)**
- How DesignStash works, the plain-language walk-through with diagrams: https://claude.ai/artifact/AiRo21UABDe7SJbtu6qLpj
- DesignStash Research hub (AI quality, native app, mockup editor, demo video, analytics): https://claude.ai/artifact/REMmqdj2JDt7RSBLN5quLb. Its source is `tmp/research-hub/index.html`; content is in the page's database, collection `sections`.
- AI prompt tuning review (every stage, version, score and answer): https://claude.ai/artifact/49CAgBduzsuKVAg9g66hLH
- Audit board: https://claude.ai/artifact/SqWAGJT7nWD855NW8YxoMo
- Build board (the Phase 0 to 9 build): https://claude.ai/artifact/NxkqMhU1N9gHLgtWxDUet7

**On this Mac only** (`tmp/` is gitignored)
- `tmp/audit/`: the audit's `report.md`, `findings.jsonl`, `fixes.jsonl` (every F-, U- and H- fix with its commit), `decisions.md`, `explainer.md` and `evidence/timings-final.md`.
- `tmp/milestones/`: the milestone PR bodies and `plan.tsv`.
- `tmp/dev-seed/` (seed runs and reports), `tmp/dev-backup-*` (library backups), `tmp/packaged-run-2/report.md` (the real 9B run on the package).
- The test set: `~/Downloads/DesignStash Test Set/` with `MANIFEST.md`. Never write into it, never import all of it (5.6 GB), and keep `sign-off/` unread until sign-off.
- Dev data: `~/Library/Application Support/DesignStash-dev` (models, the helper, llama-server and the eval runs under `ai-eval/runs/`). The installed app uses `~/Library/Application Support/DesignStash`.

## 8. How the work ran in Solo

**Roles.** The top-level Claude session orchestrated: it planned, wrote briefs, ran the checks and made few code changes itself. Builders were Solo Claude agents on Sonnet (`--model claude-sonnet-5-5`), with Opus only for hard or large work, named by kind of work (`main-import`, `ui`, `platform`, `data`, `flows`, `figma`, `ai-eval`, `research`, `sort`, `library`, `look-over`, `models`, `telemetry-core`, `telemetry-flows`). The orchestrator reused an idle agent with useful context before spawning a new one, and audited every agent's diff and re-ran the tests before counting its work done.

**Briefs.** Every assignment went into a scratchpad: a "Common rules" section, then one section per agent with its files. The agent got a one-line pointer: "You are <role>. Read scratchpad N: Common rules and the <role> section. Do it now, without asking first." Long `send_input` messages get cut off, and an agent without its role named or the "do it now" line tends to restate the brief and wait. Agents appended their report under their own heading in the brief's scratchpad, then went idle. Check each agent's output a minute after sending.

**Rules for agents** (the Roadmap's list, repeated in every brief):
- Work only on your assigned items and files; read the related `design/specs/` file and the Figma frames first.
- Don't spawn sub-agents, set timers or delegate; escalate to the orchestrator instead.
- Never run e2e (`pnpm test:e2e`, `playwright`): it maxes out the Mac's CPU. Update specs and say they weren't run. Leave a running `pnpm dev` alone.
- Run the tests you touch with `npx vitest run <paths>`; run the full `pnpm test:unit` only while holding the Solo lock `better-sqlite3`, since its pre-script rebuilds the native module and parallel rebuilds break each other.
- Gate by exit code, never by grepping the output: `NO_COLOR=1 FORCE_COLOR=0 pnpm typecheck; echo $?`, and the same for lint, `ds:check` and the tests.
- Test first for main-process code. Tailwind tokens only; a new value needs approval, then a named token.
- Commit small and scoped with explicit paths, `git commit -m "<msg>" -- <paths>`. Never a bare commit, `--amend`, `git stash`, `git reset` or `git restore` on files you don't own. No AI attribution lines. Format only the files you change.
- Copy in plain words: no em dashes, no "X, not Y" contrasts, counts through `src/shared/plural.ts`.
- When done, reply with commits, tests, gate exit codes and anything unverified.

**Checks.** The orchestrator ran the full gate and e2e once per batch, as a named Solo process Neesh could watch, in a clean worktree of the commit under test (`git worktree add --detach tmp/gate-wt HEAD`, the repo's `node_modules` symlinked in; typecheck, lint, vitest, then `electron-vite build`, `scripts/rebuild-better-sqlite3.mjs electron` and Playwright, and back to the Node build after). After major changes it also ran `pnpm package`, `codesign --verify --deep --strict dist/mac-arm64/DesignStash.app`, then the suite against the package with `DESIGNSTASH_E2E_APP=$PWD/dist/mac-arm64/DesignStash.app npx playwright test`, and offered a real-model run through the package (`pnpm seed:dev`).

**Solo mechanics that bit.**
- Wait on agents with `timer_fire_when_idle_all` right after sending, plus a `timer_set` fallback (the idle timer can return `already_satisfied`). Keep timer bodies to one line, since long ones arrive clipped.
- Keypresses go in `bytes` (`[27]` Esc, `[13]` Enter). An agent can stop at a "We recommend compacting" dialog that eats typed messages until Enter confirms.
- The plan capped a project at about 14 processes, so at most 8 agents at once next to the standing processes. Close harvested agents before the next batch.
- Run long commands (gate, e2e, builds, test-set runs) as Solo processes, never hidden background shells: Neesh watches Solo to see what's running.
- The session scratchpad under `/private/tmp` is wiped overnight. Keep scripts and briefs that must last in a Solo scratchpad or the repo's `tmp/`.
- Neesh QAs after a batch; the orchestrator makes the small UX calls itself (responsiveness, minimum sizes, overflow) and asks only real product choices, with the Figma frame link for each question.

## 9. The last task briefs

The five briefs still open in Solo, and where their results ended up:

- **64 · AI prompt tuning: eval harness** (main-import, 2026-10-21). Built `scripts/ai-eval/` (`ai-eval:covers`, `ai-eval:run`, `ai-eval:score`), which runs the app's own import, cover, tag and search code over the test set's 39 unique real mockups (`qubus-us` duplicates `qubus-eu`). Item ids are frozen so the gold can key on them. The prompt rounds that followed are on the AI tuning review page; how the harness works is in `technical-guide.md` 6.2.
- **65 · AI prompt tuning: research** gave `design/research/vlm-prompting.md`.
- **67 · AI quality research, round 3** gave `design/research/vlm-models.md` (which models to test), `vlm-hallucination-methods.md` (inference-time techniques) and `vlm-pipeline-helpers.md` (OCR, contrastive tagging, embeddings). Its premise still holds: the app's value is that the AI's title, description and tags are right, so people almost never edit them, and hallucination is the top problem.
- **71 · Tester fixes, 2026-11-03** shipped in milestone 8 (section 5).
- **72 · Analytics v2** shipped in milestone 8; the event list is `design/specs/analytics.md` version 2. The privacy rule from it: events carry counts, durations, enums, ranges and booleans, and never paths, file or folder names, titles, tags, descriptions, search text, images or free text (only `problem_reported`, which the person sees before sending, carries their words).
