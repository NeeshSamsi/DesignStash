# Storyboard: "From download to stash" (clip 1)

Draft 4, 2026-10-30: adds storyboard C (paths and centred lifts), a motion mockup of one lift, and round 3 of the end-card line. For Neesh to mark up. Once the shots are agreed, this becomes the data file the composition reads (`from-download-to-stash.json`).

**Frames:** Figma, page "Marketing · Demo videos". Three iterations of the same story sit side by side:

- **A** ("Clip 1 · From download to stash · storyboard"): close crops, and two components lifted alone onto the ground. https://www.figma.com/design/fB8PHTrzz89lAQOhXbsHMK/DesignStash?node-id=1275-66
- **B** ("… storyboard B · in context"): the whole window stays in view and the part that matters lifts out of it. Also holds the six end-card lines at full size. https://www.figma.com/design/fB8PHTrzz89lAQOhXbsHMK/DesignStash?node-id=1288-8789
- **C** ("… storyboard C · paths and centred lifts"): B with the motion paths drawn in, and parts inside the page travelling to the centre of the frame. Opens with a motion mockup of shot 4 and holds round 3 of the end-card lines. https://www.figma.com/design/fB8PHTrzz89lAQOhXbsHMK/DesignStash?node-id=1311-15542

The on-screen elements are local components in "Kit · video overlays" on the same page (`video/Ground`, `video/Caption`, `video/AILabel`, `video/Cursor`, `video/FileChip`, `video/EndCard`).

**The story in one line:** drop a mockup zip, and DesignStash copies it in, reads each file, piles the variants together and tucks the pile into your library.

**Length:** 31.0 s at 16:9, in 10 shots. The cut-downs (9:16, a 12 s teaser, onboarding loops) are at the end.

The rule numbers (R1 to R18) refer to `design/research/demo-video-references.md`. Anton principle IDs are in brackets.

## How every shot works

- **Readable text.** Any text the viewer must read is at least 3% of frame height (32 px at 1080p) (R2). Only shots 1, 2A, 8B and 9 show the whole window, and they're scenery.
- **Framing.** A reading shot shows 35 to 55% of the window's width (R3), as a crop with rounded corners on the ground. Two shots lift one component alone onto the ground instead: the copy panel (3) and the action bar (7B). The camera never follows the cursor.
- **Camera moves** take 0.8 s with a strong ease-out (GSAP `power3.out`). Pull-backs take 0.6 s, since closing is faster than opening [10.3]. Every move finishes before the click it sets up (R5, R6). At most one move per shot.
- **Cuts.** Hard cuts inside the flow; a 0.3 s dissolve where time passes, such as the AI working (R9, R10). There's one match cut, into the library (shot 8).
- **The cursor** (`video/Cursor`) is a drawn macOS arrow, 49 px tall (4.5% of frame height). It only appears for the drag and two clicks, and hides after 1 s idle (R13). A click is a 120 ms press to the pressed variant (scale 0.9) plus the button's own pressed state, with no rings (R14).
- **Captions** (`video/Caption`): Funnel Sans Medium 43 px (4% of frame height) in a bark-900 pill, bottom centre, 48 px from the edge. 3 to 6 words, about 2 words per second, each written for its own shot (R11). They enter with the shot and leave 0.2 s before the cut.
- **The AI label** (`video/AILabel`): Funnel Sans Medium 32 px, maple-200 on maple-950 with a maple-800 rim and the app's AI sparkle, top right. In a shot with the label, the crop starts lower so the label has its own band.
- **The end card** (`video/EndCard`): the line in Unbounded SemiBold 112 px (`site/hero/xl`, about 10% of frame height), the wordmark at 2×, and "Free beta for Apple Silicon Macs" in bark-300 (R15).
- **The ground** (`video/Ground`) is the app's own bark-950 with a faint maple-800 glow behind the window, so the dark UI separates from it (R12). Crops get a soft shadow and a 2 px white-alpha-10 rim.
- **The AI is honest.** The demo replays answers that the real on-device model wrote for these exact files. Where the AI's work is sped up or its wait is cut, the label says so (R9).
- **The memorable detail** [12.8] is the match cut in shot 8: the cover from Look it over starts exactly where it was in shot 6A and flies into its card in the library, so the viewer watches it go into the stash [10.1, 10.2].

## Shot list

Times are in seconds from the start. A and B are the Figma frames for where a camera move starts and where it settles, or the two halves of a jump cut.

| # | Time | What happens in the app | Framing and camera | Cursor | On screen | Out |
|---|---|---|---|---|---|---|
| 1 | 0.0 to 2.0 (2.0) | My Stash › All, the library at rest. The zip ("Cup kit.zip") slides in from the bottom right toward the window. | Whole window at 68% of frame width. Still. | Carries the zip | Caption: "Drop in a mockup zip" | Continuous |
| 2 | 2.0 to 4.4 (2.4) | The zip crosses the window edge and the drop overlay dims the library ("Drop PSDs or zips to add them"). The zip glides to the centre and drops at 3.4 s, shrinking into the window over 0.2 s. | 2A: whole window. Push 2.0 to 2.8 s to 2B, the overlay's centre block (46% of the window width). Settled before the zip reaches the centre. | Drag, release | Caption continues | Hard cut |
| 3 | 4.4 to 6.8 (2.4) | The copy panel: "0 of 4 copied", its rows ticking to done as the zip unpacks. | The panel alone on the ground, 48% of frame width. Still. | Hidden | Caption: "Copied into your stash folder" | Hard cut |
| 4 | 6.8 to 10.0 (3.2) | To sort with the four new cards. "Sniffing…" clears card by card as the AI reads each file. At 9.0 s the cursor glides to Sort, and clicks at 9.6 s. | The three newest cards and the Sort button, 54% of the window width. Still. | Enters at 8.6 s | Caption: "The AI reads each one". Label: "On-device AI · about 10 s each, sped up" | 0.3 s dissolve |
| 5 | 10.0 to 12.8 (2.8) | Sort into piles proposes the pile: "Paper coffee cup · 4 mockups", its four tiles with "Top" on the first. | The pile row, 44% of the window width. Still. | None | Caption: "Variants land in one pile" | Hard cut |
| 6 | 12.8 to 18.0 (5.2) | Look it over on the pile's top mockup: the cover, the AI's title, description and tags, two of them suggestions. | 6A: the cover and Title (56%). At 14.6 s it pans 0.8 s to 6B: Title, Description and Tags (47%), held 2.6 s (R7). | Hidden | Caption: "Check the title and tags". Label: "Written by on-device AI" | Hard cut |
| 7 | 18.0 to 20.4 (2.4) | 7A: the pile rail ticks Top, side, back and above to done, then Review & stash pile (a jump cut of real Next clicks). 7B: the cursor clicks "Stash pile (4)" at 19.8 s. | 7A: the rail and the last card (37%). Jump cut to 7B: the action bar lifted alone onto the ground. Both still. | Enters at 19.2 s | Caption: "Stash the whole pile" | Match cut |
| 8 | 20.4 to 24.0 (3.6) | Back in My Stash. The new pile takes the first slot, and the toast reads "All tucked away · 4 mockups stashed". | 8A: the cover from 6A, in the same place, flies 0.7 s into its card's slot while the frame pulls back 0.6 s to 8B, the whole window. | Hidden | Caption: "Tucked away in your library" | Continuous |
| 9 | 24.0 to 28.0 (4.0) | The library at rest: the demo brand's piles and covers. | From 8B, a slow 4 s push in and to the right (scale 0.86 to 1.0), linear with soft ends. | Hidden | Caption: "Ready when you need it" | 0.4 s dissolve |
| 10 | 28.0 to 31.0 (3.0) | End card. | The ground alone. The line fades up 0.4 s with a 12 px rise, the wordmark 0.15 s after. | None | Line A "Every mockup, findable." or line B "Drop a zip. Get a pile." (frames 10A and 10B) | End |

### What changed from draft 1

- **31.0 s, down from 32.2 s.** Shot 5 no longer pans across an empty board to Look them over. It holds the pile and cuts, since that click isn't the story (R13).
- **Shot 4's caption** is "The AI reads each one". To sort shows file names while the AI reads; its names and tags first appear in shots 5 and 6.
- **Shot 6** carries "Written by on-device AI", since the wait for it is cut (R9).
- **Shot 7's click** happens on the action bar lifted onto the ground, like the copy panel in shot 3. In context, that frame was mostly empty panel.
- **The zip has four mockups** (Top plus three variants), matching the pile in the flow screens.

## Storyboard B: in context

Same story, timings, captions and labels as the shot list above (31.0 s). The difference is framing. A cuts close into the window. B keeps the whole window (68% of frame width) in every shot: the window dims, and the part that matters grows out of its own place, big enough to read. The viewer always sees where in the app they are.

**How a lift moves** (shown step by step at the top of section B):

1. The cut lands on the whole window at rest.
2. +0.3 s: a bark-950 scrim fades the window to 55%. If the part needs room, the window slides aside at the same time (shots 4, 6 and 7).
3. +0.5 s: the part grows from its place to 2 to 2.4× (power3.out), its shadow growing with it [10.2].
4. Settled: what the part contains moves next, the most important last [10.5], then the caption. It drops back in 0.3 s [10.3], or the shot cuts.

**The trade-off:** at 2 to 2.2× the app's 13 px text lands at 26 to 29 px, a little under the 32 px rule (R2), so more of the window shows around it. Parts read word for word (copy panel, rail, toast) lift at 2.4×.

| # | What lifts | Scale | Window |
|---|---|---|---|
| 1, 2, 9 | Nothing: same frames as A. Shot 2 keeps A's push, since lifting the drop message would bring the dimmed cards behind it along | | |
| 3 | The copy panel, from its corner at the bottom right | 2.4× | centred, dimmed |
| 4 | The last two new cards and the Sort button, together; the cursor clicks Sort inside the lifted layer | 2× | slides 190 px left |
| 5 | The "Paper coffee cup" pile; "On its own" stays visible below | 2× | centred, dimmed |
| 6 | Title, description and tags beside the cover; title, then description, then the tags pop in 80 ms apart. Replaces A's pan from 6A to 6B | 2.2× | slides left so the cover stays in view |
| 7 | The pile rail, then the action bar as a second layer at 19.2 s; click at 19.8 s | 2.4× | slides 190 px left |
| 8A | The reverse of a lift: the cover from shot 6 shrinks 0.7 s into its slot in My Stash | | centred, not dimmed |
| 8B | The new pile card (1.8×), then the toast (2.4×). No caption: the toast says it | 1.8×, 2.4× | centred, 40% |
| 10 | End card with "Stash and seek." | | |

## Storyboard C: paths and centred lifts

B, with two changes Neesh asked for on 2026-10-30.

**Lifts go to the centre.** In B every lifted part settled right of centre. In C, parts that live inside the page grow out of their place and travel to the centre of the frame (the window's centre, x 960, y 478). Panels that belong to a window corner, the copy panel and the toast, still grow out of their corner and stay there, since that is where the app shows them. The window no longer slides aside, so it sits in the same place from shot 1 to shot 9.

| # | What lifts | Scale | Where it lands |
|---|---|---|---|
| 3 | The copy panel | 2.4× | its corner, bottom right (unchanged) |
| 4 | The last two cards and Sort | 2× | the centre |
| 5 | The pile | 2× | the centre |
| 6 | The cover, then the form 80 ms later, the form over the cover's edge | 1.2×, 2× | the pair centred |
| 7 | The rail, then the action bar below it | 2.4× | stacked in the centre |
| 8B | The card in its slot, then the toast | 1.8×, 2.4× | in place (unchanged) |

Shot 6's form drops from 2.2× to 2× so the cover fits beside it; its text lands at 26 px.

**The paths are drawn in.** Blue dashed box: where the part sits in the window when it starts. Thin lines: how its corners travel. Arrow: the path of its centre. Shot 1 draws the zip's whole route (in at the bottom right, across the window edge at 2.0 s, lets go at 2.8 s), with ghosts along it. Shot 2A draws the camera push as rays from the frame's corners. Shot 8A draws the cover shrinking into its slot. Every path layer is named "(not in the video)".

**Motion mockup, shot 4** (the first frame in section C; it plays in Figma, and `tmp/demo-motion/shot4-lift-v1.mp4` has a render, with a half-speed copy beside it):

| Time | What moves |
|---|---|
| 0.0 to 0.4 s | The window at rest (shot time 6.8 s is 0.4 s here) |
| 0.4 to 0.7 s | The window dims to 55%, ease out |
| 0.6 to 1.1 s | The cards and Sort grow from their place to the centre, 0.43× to 1×, power3.out [10.2]; the shadow grows with them |
| 1.2 to 1.4 s | The AI label drops in 8 px |
| 1.3 to 1.6 s | The caption fades up with a 12 px rise |
| 2.2 to 3.0 s | The cursor glides in from the bottom right |
| 3.2 s | It presses Sort (a 0.1 s squeeze) |
| 3.3 to 3.6 s | The layer drops back into its place as the window brightens, ease in and out [10.3] |

Left out of the mockup: "Sniffing…" clearing card by card, which the real capture shows inside the lifted cards.

## End-card lines

Six candidates, set at full size at the bottom of section B. Each plays on the squirrel and the stash and covers both halves of the app: putting mockups away and finding them again. The landing directions already use dig and bury ("Dig up any mockup you've stashed", "Know where every mockup is buried"), so these avoid them.

1. **"Stash and seek."** Hide-and-seek with your stash. Three words, both halves of the app. My pick.
2. **"Go nuts. We'll remember where."** The squirrel joke (they forget where they buried things). "Go nuts" is permission to hoard; "we'll remember where" is the search. It splits across the clips: clip 1 ends "Go nuts.", clip 2 ends "We'll remember where.", and the teaser carries the whole line.
3. **"Stash it now. Sniff it out later."** Uses the app's own word: the AI shows "Sniffing…" while it reads.
4. **"Hoard freely. Forage fast."** Foraging is the squirrel's word for looking. Maybe too clipped.
5. **"Every mockup, a paw's reach away."** "Within arm's reach", squirrelled. The closest to cute.
6. **"Tucked away. Never out of reach."** Echoes the toast's "All tucked away". The least squirrel of the six.

### Round 2 (2026-10-30)

Neesh liked "Go nuts" and "hoarding" together, so the first half stays "Go nuts hoarding." and only the search half changes.

- **Sniff.** Squirrels find their nuts by smell, and the app already says "Sniffing…".
  - Go nuts hoarding. Sniff it out instantly.
  - Go nuts hoarding. We'll sniff it out.
  - Go nuts hoarding. One sniff finds it.
  - Go nuts hoarding. Every nut, one sniff away.
- **Whiff.** Search by meaning: a vague memory is enough, like typing "jumper" and getting the sweatshirt.
  - Go nuts hoarding. A whiff is all it takes.
  - Go nuts hoarding. Find it from a whiff.
  - Go nuts hoarding. Describe it, we'll sniff it out.
  - Go nuts hoarding. Sniff out the one you mean.
- **The forgetful squirrel.** Squirrels famously lose track of their nuts.
  - Go nuts hoarding. Unlike squirrels, you'll find yours.
  - Go nuts hoarding. Never lose a nut.
  - Go nuts hoarding. We'll remember where.
- **Speed.**
  - Go nuts hoarding. Forage in a flash.
  - Go nuts hoarding. Snatch it back in seconds.

My pick is "A whiff is all it takes." It promises that a vague idea of a mockup is enough to find it, which is the thing search by meaning does. Runner-up: "We'll sniff it out." The line splits across the clips: clip 1 ends on "Go nuts hoarding.", clip 2 on the search half, and the teaser carries both.

### Round 3 (2026-10-30)

Neesh liked "Stash it now. Sniff it out later." for its length, but "now" and "later" only say when. Round 3 keeps the shape and puts how the app helps in those two slots. All six are set at full size at the bottom of section C, and all fit on two lines.

1. **"Stash it messy. Sniff it out by vibe."** "Messy" says you can drop things in unsorted and the app sorts them. "By vibe" says you find a mockup by how it looks or feels, which is search by meaning (the AI even tags the mood). My pick. If it wins, clip 2's search should be a vibe search too, something like "warm paper cup".
2. **"Stash it messy. Sniff it out fast."** The plainest promise for search; close to "sniff it out instantly", and shorter.
3. **"Stash it messy. Sniff it out in a word."** One word finds it, like "jumper" finding the sweatshirt.
4. **"Drop it in. Sniff it out."** The shortest, though it loses the word "stash".
5. **"We sort the stash. You sniff it out."** Says plainly that the app sorts; the search half says less.
6. **"Stash it now. Sniff it out later."** The round 2 favourite, kept for comparison.

"Toss" stays out of the lines, because the app's "Toss this haul" button means discard.

## Cut-downs from the same takes

- **9:16 (1080×1920), 31.0 s.** The same shots, stacked: the caption moves into a title band in the top 18%, the crop in the middle, the label below it. At phone width, readable UI means about 400 window pixels across, so each vertical shot needs its own crop on one field or card. These get their own Figma frames once the 16:9 frames are agreed.
- **Website teaser, 12 s.** Shots 2, 4, 5 and 8, each trimmed to about 2.4 s, then the end card. No cursor except the drop.
- **Onboarding loops,** silent, with no caption or cursor, 4 to 6 s each. Each ends on its first frame by dissolving back to the resting state (R16, R17). Under 600 KB.

| Onboarding step | Loop | From shot |
|---|---|---|
| Your stash is ready ("drop PSDs or zips anywhere") | Empty To sort, a zip drops, four cards land | 1 to 4 |
| Where should your stash live? | The copy panel ticking to done | 3 |
| Set up on-device AI | The cards' "Sniffing…" clearing in turn | 4 |
| Welcome ("find them by what's in them") | Comes from clip 2's search | Clip 2 |

## Clip 2 ("Find it again") ending

Clip 2 ends on clicking Open in Photoshop inside DesignStash, then the end card. Photoshop's window never appears: Adobe treats screenshots of its products as its property, and showing them needs its written permission.

## What has to be ready before the take

- **The demo brand and its mockups.** 8 to 12 real layered PSDs: one zip of four (a top mockup and three variants) for the drop, and the rest already stashed, so the library in shots 1, 8 and 9 looks full and cohesive. In the Figma frames, the drawn covers from the landing kit (`site/MockupArt`) and a paper cup pile stand in.
- **A demo mode with replayed AI answers.** First, a real 9B run over the demo set, recorded once. The demo then plays those answers back on cue, so every word on screen came from the real model. This is app work, built test-first.
- **Sharper crops.** The take runs with the app at 125% zoom, so a reading crop needs no upscaling at 1080p and its text comes out a little larger than in the Figma frames.
- **Fixed dates and names,** so takes match (from the earlier research).

## For you to decide

1. **The demo brand.** I'd suggest a small coffee roaster, since its range of pouches, cups, a menu, a poster, a tote, a shirt and a sign makes a cohesive library, and the cup pile in the frames already fits it. The other options are a skincare line or a design studio's own identity. Any preference, or a name?
2. **The end-card line.** One from round 3 (my pick is "Stash it messy. Sniff it out by vibe."), or a "Go nuts hoarding." line from round 2.
3. **A, B or C,** or a mix shot by shot.
4. **The ground.** The frames use the dark ground, which matches the app. Say if you want a light version to compare.
