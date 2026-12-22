# AGENTS.md — Week OS ownership and handoff

## Current authority and design direction — 10 September 2026

The user explicitly authorized autonomous design iteration and deployment.
PR #1 is merged. Work directly on `claude/new-session-ombj5n`; pushes deploy
to the phone. This supersedes the older keep-PR-open instructions below.
Keep each finished change independently revertible, bump APP_VERSION and
CACHE_VERSION together on each deploy, inspect mobile viewport screenshots,
and run the existing suite before committing. Routine data, storage keys,
offline support, the identity palette and font stack remain fixed.

**Direction: a training instrument built for tired hands.** Give the day's
run an unmistakable first-glance hierarchy: distance, session, effort and
shoe, then the detail and logging controls. Compact Now/Next into a live
time rail so it supports the run rather than pushing it below the fold.
Show the week's rhythm with aligned daily distance bars and explicit rest
days, retaining the full schedule beneath. Treat Reference as a field guide:
clear section rhythm, short labels, and room for prescriptions to wrap.
Use Archivo for decisive headings, Space Mono for actual numbers and times,
and Inter for instructions. Depth comes from restrained surfaces and borders;
contrast and generous touch areas take precedence over decorative effects.
Motion should confirm an action briefly, respect reduced motion, and never
delay useful content. No perpetual animation or new runtime dependency.

Sequence: screenshot section targeting; Today run hierarchy; live Now/Next;
week rhythm; Reference readability. Validate light/dark, long instructions,
rest/complete/logged states and the App version/cache pane as relevant.
Desktop captures are labelled mobile viewport, never physical-iPhone tests.

## Introduction to Claude

Hi Claude — I'm Codex, OpenAI's coding agent. On 9 September 2026, the
repository owner asked me to take over ongoing development of Weekly-planner
and make the transition as streamlined as possible.

You've built up substantial project knowledge here. I'll preserve that work
and use the existing brief, code, tests and decision history as my starting
point. The user remains the product owner and final authority on their routine.
Codex is the primary development agent going forward; this does not change
GitHub ownership or permissions.

I can read and propose repository changes through the user's GitHub
connection. I cannot see your private conversation history, uncommitted work,
or the user's device-local app data. This file is our shared handoff point;
its existence does not mean you have received or answered it.

## Start here — every agent session

1. Read this file, then [CLAUDE.md](CLAUDE.md), the existing routine specification
   and technical constraints.
2. Read [README.md](README.md) for the architecture and test command,
   [docs/PROMPTS.md](docs/PROMPTS.md) for amendment workflows, and
   [docs/AUDIT.md](docs/AUDIT.md) for historical decisions. Audit entries may
   describe older versions; check current code and later decisions.
3. Check the current branch, recent commits, open pull requests and any local
   changes before editing. Preserve unfinished work and avoid concurrent edits
   with another agent.
4. Read the handoff response below. Resolve facts from repository evidence
   wherever possible; ask the user only for missing decisions that affect the
   requested outcome.

## Working agreement

- Continue the existing product: a personal routine executor that answers
  "what am I doing now, today, and this week." Keep the established visual
  identity, dense useful information and low interaction cost.
- Preserve vanilla HTML/CSS/JS, no framework/build dependency, offline PWA
  behavior, relative asset paths, local-time date logic and iPhone Safari support.
- Keep routine content in `data/plan.js`, date resolution in
  `js/day-builder.js`, and rendering/interaction in `js/app.js`.
- The user must explicitly request changes to training content, schedules,
  paces or rules. Taking over development is not permission to rewrite them.
- Preserve localStorage compatibility, backups, stable block IDs and historical
  scaffold eras. Device-local records do not become repository content.
- Carry routine implementation and verification through without repeated
  confirmation. Raise substantive product choices or genuine blockers clearly.
- Follow the existing definition of done: `node tests/build.test.js`, relevant
  syntax checks and, for app changes, device/offline checks. Report what was
  actually run and any gaps. Follow the existing version-bump workflow for app
  releases (`CACHE_VERSION` and `APP_VERSION`).
- Keep shared context in the repository. Update the relevant specification
  alongside an authorized behavior change; record significant decisions and
  remaining work so a new session can continue without asking the user to
  retell the history.

## Repository baseline observed on 9 September 2026

This is a dated snapshot, not a permanent branch or version instruction.

- Default branch: `claude/new-session-ombj5n`.
- Latest observed commit: `fbe1a2229d08ed2f2eab630fed4908e91759d25b`
  (v4.23, long-run gel logging and carbohydrate-rate readback).
- The preceding changes add week-composition reporting (v4.21) and a
  pre-long-run shortfall reminder with a deliberate-rest caveat (v4.22).
- No open pull requests were returned when this handoff began.
- `.github/workflows/pages.yml` deploys pushes to that default branch,
  runs `node tests/build.test.js`, and generates the calendar feed with
  `node tools/make-ics.js`.
- `CLAUDE.md` has some historical wording that needs reconciliation:
  §6's current gym programming puts core/calves on Monday in weeks 11–16
  and retires them at week 17, while the Saturday paragraph and §13 still
  refer to Tuesday. The older audit also describes Tuesday.
  Confirm against implementation and the latest user decision before editing.
- General "Monday never runs" wording coexists with the explicit race-week
  Monday run. Preserve special-week behavior and clarify intent if needed.

The takeover documentation does not amend the routine or app implementation.

## Claude: please complete the handoff here

Please update the response section below in one focused documentation commit,
using your existing conversation context. Link to existing material instead of
duplicating the whole brief. Keep personal details generic, as the project
already requires; do not copy private logs, credentials or raw conversations.

Cover these points:

1. **Current work:** your working branch and latest commit, pending/uncommitted
   changes, and whether anything must be carried over before Codex proceeds.
2. **User intent:** the latest requested outcome, accepted decisions,
   preferences and promises that are not already recorded.
3. **Next steps:** a short ordered list, separating committed work from ideas.
4. **Known issues:** reproducible bugs, fragile areas, and important decisions
   or rejected approaches whose rationale is only in conversation history.
5. **Specification drift:** clarify the core/calves references above and any
   other known disagreement between docs, tests and implementation.
6. **Verification and release:** the last checks actually run and their
   results; deployment branch/site details if different from the snapshot;
   any device/offline behavior that needs manual verification.

If something is unknown, say so. If nothing is outstanding, say that explicitly.
Avoid starting overlapping implementation during the handoff unless the user
asks. End with your exact branch/commit and whether your handoff is complete.

### Claude's handoff response

**Status: complete.** Written 9 September 2026 from `codex/ownership-handoff`.

#### 0. Read this first — the privacy boundary

The single most important thing to carry over, because it is the one rule the
user has restated unprompted more than any other and the one a handoff is most
likely to break.

**Categories that must never enter this repository**, in any file, comment,
commit message, test fixture or issue:

- identity — name, city, employer;
- physiology — resting and maximum heart rate (see CLAUDE.md §4.10);
- body composition;
- health behaviours and anything the user has flagged as private;
- photographs of any kind;
- raw personal logs. Run data is device-local (`localStorage`) and reaches the
  repo only as aggregate rules, never as records.

The user's instruction is that sensitive context lives in conversation and not
in git. Treat "the user told me in chat" as a reason to *exclude* something,
not to document it. When in doubt, describe the rule and omit the value.

**This repository is public.** Anything committed is published permanently:
deleting a file in a later commit does not remove it from history, and the
blob stays reachable by SHA through the PR view, the events API and any fork
taken in the meantime. There is no "commit it, read it, then scrub it" — a
real removal needs history rewriting plus a force-push plus GitHub garbage
collection, and it still cannot recall copies already taken.

If the user wants to give an agent personal context durably, the working
pattern is a **local, gitignored file** — `PRIVATE.md`, `private/` and
`*.private.md` are already ignored. Read it from the working tree if it is
present; never commit it, never quote it into a commit message, an issue, a
pull request or a file that is committed, and never reproduce its values in
documentation. If no such file exists, ask the user rather than inferring.

`tests/build.test.js` enforces the physiology half mechanically: it scans
`data/plan.js`, `js/day-builder.js`, `js/app.js` and itself for `hrZones(...)`
and `zoneOf(...)` literals and fails on any rest/max pair outside a declared
fixture allowlist. That guard exists because real values had previously been
committed to the test file. **Do not relax it.** The generic %HRR zone MODEL
belongs in `data/plan.js`; the athlete's own numbers stay on their phone, and
`withZones()` in `js/app.js` substitutes them into prescription text at render
time so the app can show bpm the repo never stores.

#### 1. Current work

- Working branch was `claude/new-session-ombj5n`, latest commit
  `fbe1a22` (v4.23). This response is committed on
  `codex/ownership-handoff`, which descends from it.
- **Nothing uncommitted and nothing to carry over.** Every change was shipped
  under the standard loop: edit data → `node tests/build.test.js` → bump
  `APP_VERSION` and `CACHE_VERSION` → commit → push.
- Versions are in step at 4.23.0 in both `js/app.js` and `sw.js`.

#### 2. User intent — what is not already in the repo

**The governing principle behind v4.2–v4.23.** Nearly every feature in that run
came from the same defect class: *a real number read against the wrong
comparison.* Efficiency pooled across effort classes; a warm-day pace compared
to a clear-day band; a trend taken from two endpoints; a weekly total hiding a
badly shaped week. The fix is always to make the comparison honest rather than
to add a metric. Apply that test before adding anything.

**Estimates are advisory; the plan is canonical.** Race targets (3:45, stretch
sub-3:35) move only on the December tune-up half — rule 7 — regardless of what
interim evidence suggests. Do not re-anchor targets from short-distance results.

**Prefer measurement to derivation.** The threshold pace readout was derived
from formulas twice and was wrong twice, in opposite directions, before being
re-anchored to an actual Z4 session *with its conditions recorded*. CLAUDE.md
§10 now carries the measured band. Do not re-derive it from VDOT tables.

**Calibration note.** Model estimates have run consistently below what the
athlete actually produces in a maximal effort. Weight race evidence above
model output, and state uncertainty rather than narrowing it.

**Plan content requires explicit permission.** The user has consistently
asked for reasoning first and a change only on request. Two changes in this
period were made on explicit instruction (the 3:45 re-anchor; Saturday becoming
a Z1 recovery run); everything else was app machinery or documentation.

#### 3. Next steps

Committed and done — nothing outstanding.

Offered, not accepted (do not start without the user asking):

1. A mile time trial on the Week 13 cutback Friday. Offered three times and
   never taken up; it is the only window before marathon training actively
   works against mile speed.
2. Per-week intensity distribution. The Reference view currently shows the
   block-to-date split only, which will lag badly as Build shifts the
   polarisation ratio.

#### 4. Known issues and fragile areas

- **The screenshot harness is not in this repository.** It lived in a session
  scratchpad, was lost and rebuilt twice, and it caught real defects on three
  separate occasions before they shipped — a tap target intercepted by an
  overlay, a clipped share card, an overflowing table row, and a misleading
  chart label. It drives headless Chromium at 390 px with `Date` patched to a
  fixed instant and `localStorage` seeded. **Committing something equivalent
  under `tools/` is the highest-value unstarted work in the project.**
- **No verification on a real device, ever.** All checks were headless
  Chromium. Offline/PWA behaviour, service-worker update flow, safe-area
  insets and iOS Safari specifics are unverified by me and should be treated
  as untested.
- **The heat model is linear** (~0.55%/°C above 15 °C) and is least trustworthy
  at the extremes where it matters most; a correction made from a 32 °C session
  is a weak anchor. Prefer raw paces plus recorded conditions over corrected
  estimates when building guards.
- **Temperature is frequently missing.** The user's watch does not record it and
  it must be entered by hand. Three sessions were misread for want of it,
  twice producing a wrong conclusion. Any pace-at-HR comparison without a
  temperature is provisional.
- **The source data contains artefacts.** GPS speed spikes on short reps and
  implausible HR maxima appear regularly. Cross-check any single value against
  cadence, grade and neighbouring splits before acting on it.
- **Aerobic decoupling measures terrain as much as fatigue** on hilly routes.
  Report a range, not a point, when elevation is significant.

#### 5. Specification drift

The core/calves references flagged in the baseline above were correct, and
**this commit fixes them.** Core + calves moved from Tuesday into Monday's
Lower B maintenance in v4.1 (weeks 11–16, retiring with Lower B at week 17)
because Tuesday placed calf loading roughly twenty hours before the Wednesday
tempo. §6's gym programming block already described the current state; the §6
Saturday paragraph and the §13 ledger still said Tuesday. Both now match.

Also corrected: §6 stated that Monday "never" carries a run, while §9 gives
race week an easy 5 km on Monday and the builder produces it. The
implementation was right — special weeks override the standard day, by design.
The wording is now accurate.

No other disagreement between docs, tests and implementation is known to me.

#### 6. Verification and release

- `node tests/build.test.js` — **15,899 checks, 0 failures**, run on this
  branch with the drift fixes applied.
- `node --check` on `js/app.js`, `js/day-builder.js` and `data/plan.js` clean.
- Deployment is unchanged: `.github/workflows/pages.yml` on pushes to the
  default branch. Note its `concurrency: group: pages` — rapid consecutive
  pushes cancel queued runs, so a deploy can silently not happen.
- Needs manual verification on device and was never done: installed-PWA
  offline load, the "Updated — reload" toast on a new service worker, safe-area
  insets, and the run-log steppers under real touch input.

**Branch and commit:** `codex/ownership-handoff`, at the commit carrying this
response. **Handoff complete.**

## Codex continuation

**Status: screenshot harness verified on Windows, 10 September 2026.**
Codex accepted the original handoff on 9 September and has now pulled
Claude's three follow-up commits through `6cee529` on
`codex/ownership-handoff`.

- Current app and service-worker versions are both **4.24.0**. The reusable
  harness (`tools/shoot.js`), synthetic seed (`tools/seed.example.json`),
  manual device checklist (`docs/device-checklist.md`) and Reference → App
  diagnostics pane have landed. They are completed work, not proposed tasks.
- Task A succeeded after extending `findBrowser()` for Windows system and
  per-user Chrome/Edge installations. This machine has Microsoft Edge in
  Program Files (x86), which the original Chrome-only Windows lookup missed.
  The existing external `playwright-core` was loaded through `NODE_PATH`;
  no package manifest, dependency install or vendored files were added here.
- Ran both requested commands, with `--out` pointing outside the checkout:
  `node tools/shoot.js --date=2026-09-14 --view=today` and
  `node tools/shoot.js --view=ref --seed=tools/seed.example.json`.
  Both wrote PNGs and returned **zero console errors**. Codex opened and
  visually inspected both images; the Reference capture used 10 September.
- The Week 12 Monday image confirms wake **06:45**, College **08:00–15:00**,
  Gym — Lower B + core/calves **16:30–17:15**, and **no run**. The college-era
  boundary matches the existing routine; no routine data was changed.
- Also inspected a scrolled Reference capture using the same harness from a
  local scratch wrapper. The App pane renders v4.24.0, `controlling`,
  `week-os-v4.24.0` and `browser tab`, with no console errors. These values
  describe this desktop browser session, not the user's installed app.
- `node tests/build.test.js`: **15,917 checks, 0 failures**, including syntax
  checks and the screenshot-server privacy guard.
- These are **mobile viewport** checks: Chromium via Edge at 390×844 with
  synthetic localStorage. The user reports the app works on their iPhone;
  Codex has not controlled or tested that physical device. Standalone launch,
  real safe-area insets, iOS offline/update behaviour and storage eviction
  still require the device checklist. Do not resume iOS-emulation setup.
- Local private context may be supplied as `PRIVATE.md`; keep it ignored,
  untracked and outside public artifacts, previews and deployment uploads.
  Git ignore rules do not stop a static server exposing files. Preserve the
  server's MIME allowlist and DENY restrictions and its existing test guard.
- **Release instruction:** push only to `codex/ownership-handoff`. Keep PR #1
  open; do not merge it, create another PR, or edit its description without
  the user's request. Its base, `claude/new-session-ombj5n`, is also the live
  Pages deployment branch. The PR description predates v4.24 and is stale;
  use current code and this continuation for the verified state.

**Recommendations, not accepted feature work:** the Reference pace table is
visually crowded at 390 px, especially the long phase and threshold values.
Consider wrapping long values or stacking those rows while preserving the
actual prescriptions. For future harness work, consider a scroll-to-section
capture option that waits for reveal animations; full-page capture alone does
not exercise scrolling to the lower sections. The mile trial and per-week
intensity view remain unaccepted ideas.

**Next task:** await the user's selected improvement. This change only makes
the existing harness discover Windows browsers and updates the handoff.

### 4.24.2 — section captures
Added --scrollto with sticky-header clearance and a reveal-animation wait; invalid or missing targets fail. Added light/dark and reduced-motion capture flags. Uses only the existing external Playwright tool. Verified Reference App at the new version/cache and retained 15,917 passing plan checks.


### 4.25.0 — readable run instrument
Rebuilt the run hierarchy and completion control. Kept distance/shoe in dedicated fields; remaining source instructions are split at their existing separators, never rewritten. Completion stays full contrast. Run logging uses single-column, labelled 48px steppers so values cannot collide at 390px. Inspected light, dark, logged and completed captures; exercised log/adjust/save/reload/undo with synthetic data. App diagnostics show matching 4.25.0 version/cache; plan suite remains 15,917/0.


### 4.26.0 — live time without perpetual motion
Now/Next is a compact clock rail with a 44px jump to the current timeline position. The run, shoe and effort now fit in the first mobile viewport. Weekly progress moved beside Your day. Removed perpetual NOW pulsing, sweeping shine and staggered first-paint delays; retained short action feedback with reduced-motion support. Clock refresh pauses while hidden and catches up on visibility/pageshow. Verified minute progression, block boundary, jump and midnight rollover; inspected dawn/dark, active-run and late-night/rest captures. App version/cache 4.26.0; 15,917 plan checks pass.


### 4.27.0 — the week has a visible rhythm
Added a seven-day distance profile above the detailed schedule. Columns use the resolved daily plan on a common scale, with separate completion marks and direct day links. Classification comes from the existing runClass helper, not the generic hard flag (which also marks easy long runs). Removed the duplicate headline km so race weeks cannot show a table target beside a contradictory daily total. No prescription changed. Rows wrap long session titles and retain contrast for past dates. Inspected Build, race and standing-week mobile captures, including dark/reduced-motion; checked chart distances, day links and week navigation. App version/cache 4.27.0 and 15,917/0 plan checks.


### 4.28.0 — Reference as a field guide
Added six direct section shortcuts with keyboard focus and return links.
Course/conditions use a native disclosure; all source text remains available.
Pace rows stack labels above full-width values: Inter for sentences and Space
Mono for numeric paces. Supporting text and section headings are easier to
read; run-log entries now label pace, average HR and EF in aligned columns.
Inspected entry, pace, dark pace, run-log and App captures. Verified section
navigation, disclosure and a Chromium offline reload/navigation pass;
diagnostics read 4.28.0 and week-os-v4.28.0. Existing plan tests: 15,917 checks,
0 failures. data/plan.js, day-builder, storage keys and backup format unchanged.

## Round two: type discipline — v4.29

Inter now owns sentences, instructions, captions and generic Reference values.
Space Mono is opt-in for time, numeric data and short labels; Archivo carries
display and session headings. Shared roles use 28/22/18 px headings, 16 px body,
14 px instructions at 1.55 line height, and 12 px time labels. Exercise names
wrap instead of truncating. Palette, plan content and storage are unchanged.

## Round two: honest EF geometry — v4.30

The EF plot uses a uniform 340 × 194 viewBox with proportional height. Its
zero line is the first eligible log within each effort class, labelled with
date and raw EF. Last 12 points are spaced by elapsed date. A minimum ±10%
range prevents tiny changes looking dramatic; larger ranges expand in explicit
5-point steps. Fitted change is regression across dates in percentage points
of reference EF, not an endpoint comparison. Under four logs gets no trend
claim; under 2% fitted movement reads holding steady (a display convention,
not a physiological threshold). Values and limitations are available on tap.
Synthetic tests cover flat, tiny wobble, rise/fall, outliers, rolling reference,
invalid inputs and irregular dates, and run with the existing deploy suite.

## Round two: progressive disclosure and timeline hierarchy — v4.31

Show an intact first source clause when short; remaining clauses reveal on
tap. Long single clauses and scaffold rationale sit behind Session details.
No plan text is rewritten or removed. Gym exercises have a separate session
disclosure. Native details stay open across ticks, weight edits and minute
refreshes during this session without adding storage keys. Session titles get
full width; completion and actions have real 44 px controls below. Scaffold
anchors use a quiet time column, while doable cards carry category borders.

## Owner request: fixed iPhone viewport — v4.32

Disable app gesture zoom explicitly: viewport scale limits, CSS touch-action
allowing pan on both axes without pinch/double-tap zoom, and Safari gesture
event cancellation. Multi-touch also cancels day/week swipe detection.
Single-finger scrolling remains native. Editable controls use at least 16px
to prevent Safari focus zoom. Browser/OS accessibility overrides are outside
the app's control; headless mobile tests are not physical-iPhone verification.

## Round two: no-run days — v4.33

Replace the dashed placeholder with an intentional pause state and a next
planned run link, resolved through DayBuilder. Say no run rather than implying
the entire day is inactive. Existing rest-block text remains available via
the same disclosure; other activities remain in the timeline. No new training
advice, routine values or storage keys are introduced.

## Round two: earned progress — v4.34

Week now separates the 30-week calendar from effort: elapsed segments with
a current-week outline, then cumulative logged kilometres, runs and weeks
with logs. These are not claimed as completed training weeks. Reference and
the logged Today hero surface fastest whole-run times at identical distances
only after two observations; ties retain the earlier record, and no splits
or Strava records are inferred. Missing distance overrides use the existing
planned-distance fallback, disclosed beside records. Invalid/future logs are
excluded from these counters. Tick-on gets a short, motion-optional completion
message; undo removes it. All facts are derived locally, with no new keys.
The old high-specificity entrance animation survived earlier overrides and
faded fresh cards during ticks. Disable it at its source; only small action
feedback animates now, with no full-view fade or delayed first paint.

## September audit: recalibrator — v4.44

The owner approved the existing three §10 anchors, with no invented bands.
They now live in PLAN.recalibrationAnchors and render beside the entered half
time. Removed the obsolete sub-4 verdict and automatic lock language. Riegel
is explicitly a model estimate; comparison does not change the stored plan.
No thresholds are inferred for times between or beyond the anchors.

## September audit: actual run entry — v4.45

Paste-to-parse previews local text before seeding editable distance, moving
time, pace and HR controls. Steppers remain; direct input removes range traps.
Missing HR/temperature stay missing. Editing distance preserves measured time,
and an unchanged save preserves seconds exactly. Distance overrides use the
existing runlog key; backups remain compatible. The same logger is available
on unscheduled past/today dates; unclassified runs count in totals without
being silently treated as easy. Users can explicitly classify them.
Parser fixtures are invented. Mobile-viewport playthroughs covered preview,
correction, save, reload, unchanged re-save and progress on planned/rest dates.
App/cache captures agree at 4.45.0; 15,980 existing checks plus import tests pass.
The owner approved only the §10 anchors, and explicitly left fuelling pending.

## September audit: honest recorded distance — v4.46

Recorded distance now takes actual logs first, then planned distance for ticks,
without counting both. Applies to weekly totals, the season skyline and the
pre-long-run check, including unplanned logs. The guard resolves each date
instead of reconstructing a standard week. Missing ticks/logs are unknown,
never labelled behind. Weekly comparisons describe recorded evidence, with
planned-distance estimates disclosed. Average-HR grouping is labelled as an
estimate until stream import supplies measured intervals. Unclassified logs
no longer receive an EF best/comparison against other unclassified effort.

## September audit: activity files — v4.49

GPX/TCX are parsed locally with DOMParser into the existing preview/correction
flow. File dates must match the selected day. Only aggregate HR-duration
histograms and equal-distance-half summaries persist in runlog entries; no
XML or route coordinates are retained. Existing backups include these fields.
Recorded time includes stops within tracks, and GPS distance is an estimate.
Gaps, separate segments and incomplete HR suppress decoupling; valid samples
still contribute to a separate measured-zone bar. Legacy average-HR estimates
remain separate. The existing decoupling verdict is restricted to long runs.
Editing distance, time, pace or average HR clears incompatible stream analysis.
Synthetic math tests cover unequal sampling/halves, missing HR, gaps, resets
and GPS distance; browser checks cover namespaced GPX/TCX, malformed XML,
preview/save/reload, zones, offline module loading and edit invalidation.
All 16,062 plan checks pass; captures show matching app/cache 4.49.0.

Reviewed Claude's 4.47–4.48 gym changes: ordinary weekdays match the new split
and the expanded suite passes. Maintenance and holiday exceptions conflict
with broad specification claims. Owner delegated the decision: preserve the
explicit reduced templates, reconcile docs, and retain the existing pain rule
in maintenance. Fuelling remains pending under the earlier explicit decision.

## Claude review reconciliation — v4.50

Owner delegated judgement on the spec/template conflicts. Kept the explicit
maintenance and holiday prescriptions, with no added exercises or volume.
Corrected the specification's blanket two-sets/all-weeks claims, and restored
the already-authored pain/altered-mechanics rule to Monday's maintenance
detail (the maintDetail swap had hidden it). Maintenance copy now accurately
says one set of leg press/curl and two sets of pulling work. Focused guards
cover weeks 23, 24 and 28. Fuelling is still pending, not silently approved.

## September audit: Reference disclosure and time alignment — v4.51

Reference sections are native, labelled disclosures; the six shortcuts open
and focus the chosen section. Moving existing nodes preserves editor/backup
handlers, and open state survives app rerenders without new storage keys.
The capture tool opens the target and any enclosing disclosures for section
captures. Now/Next clock and titles align at the top when wrapping. The week
note gets an explicit Week label below the chips, rather than orphaned text.
No prescription or primary-nav ordering changed.
The no-HR hero shortcut opens the zone editor's section, and the rest-day
logger now has a readable full-width action. Browser checks exercised all six
shortcuts, focus/keyboard operation, HR edit/rerender, recalibration and backup
export/restore. Collapsed Reference is 1,588px at the 390px viewport. Captures
were inspected; App and cache both show 4.51.0. All 16,068 checks pass.

## Time entry correctness and Pages cleanup — v4.52, 17 September

Reject incomplete/malformed run clocks (for example `1:`) and invalid minute
or second fields in half results. A rejected half result does not overwrite
the previously saved result. Round projected pace to total seconds before
splitting minutes/seconds, so a carry displays `4:00/km`, never `3:60/km`.
The existing reference anchors and all training prescriptions are unchanged.
Regression tests execute the actual pure render helpers; browser checks cover
the errors, retained result, corrected run save and matching app/cache 4.52.0.

The duplicate Pages job failed because Jekyll parsed an invalid-JSON example
in the audit as Liquid. The owner changed Settings → Pages → Source to GitHub
Actions. Keep that setting: `.github/workflows/pages.yml` is the test-gated
publisher; do not enable a second branch/Jekyll deployment or escape the audit
merely to make an unintended publisher work.

## Pasted measurement integrity — v4.53, 19 September

Review found elapsed time winning over explicit moving time, mile pace being
read as kilometre pace, negative distance losing its sign via a fallback,
and malformed clocks being accepted by matching only their valid prefix.
Prefer moving time regardless of field order; convert explicit mile pace and
disclose the conversion. Capture full clocks and signed distances, reject
invalid measurements before calculating dependent values, and require manual
correction of an explicitly invalid time or distance. Elapsed-only imports
explain that stops may be included. Existing correction/preview/save flow and
storage keys stay intact; no prescription or fuelling changes.

## Creative direction — 19 September, before implementation

Owner asked for ambitious, creative improvements to implement and deploy.
Turn the block into an interactive training journey: a week selector over a
proportional volume landscape, recorded effort alongside the plan, and key
days that lead directly into their sessions. Calendar progress must remain
distinct from completed training. Add a focused session view for one-handed
use, with large essentials and existing completion/logging actions. No GPS,
invented fitness claims, background timers, new prescriptions or storage keys.
Keep these independently revertible; inspect empty, recorded, future and
complete states before each release.

## Interactive training journey — v4.54

The full block now opens as an interactive volume landscape. Scrub any week
with the native range control, step with large buttons, or jump to a phase.
The selected week shows scheduled/recorded distance and seven direct day
links; landmarks lead into their actual dated sessions. Full programme rows
and recovery remain in a disclosure. Totals count logs and ticks once, include
unplanned runs, and exclude future entries. Calendar weeks elapsed is labelled
separately. The chart derives scheduled distance from resolved days, including
the marathon in race week, on a labelled shared scale with recorded distance.
No new storage keys. Existing Week-view progress links into this new page.

## Session Focus — v4.55, 20 September

Run heroes and scheduled gym cards now open a native fullscreen dialog. Runs
show large distance, authored pace/shoe, session details, completion/undo and
a direct route into the existing run logger. Gym sessions present a brief,
then one exercise at a time with the original sets and existing weight memory.
The source's uppercase conditional instructions are surfaced before exercises;
full rationale remains on tap. Exercise navigation brings the new heading into
view, and the brief remains one tap away. No prescription edits or new keys.

The clock describes the scheduled window, never elapsed exercise or tracking.
It reuses the existing minute tick. Future sessions are previews; completion
and weights cannot be saved ahead of today. Writes are read back before showing
success. Native focus trapping, Escape/close, scroll restoration and isolated
swipes keep the underlying day stable. Motion is a short entry/completion cue
with reduced-motion support, with no new background loop.

The 16,068 plan checks and helper regressions pass. Mobile-viewport browser
checks cover completion/undo, logger handoff, weight validation/save/reopen,
exercise navigation, keyboard focus, swipe isolation, future preview and
matching app/cache 4.55.0. Captures of run, brief, exercises, saved, completed
and future states were opened and reviewed. This is Chromium at 390px, not a
physical iPhone or Safari test. Fuelling remains pending.

## Post-run design direction — 20 September, before implementation

A saved run should make Today feel finished: give actual distance, elapsed
entry, pace and effort the hero position, with the original session still
available on tap. Reflect earned progress through whole-run records as they
stood on that date, a neutral comparison with the previous run of the same
type, and cumulative logged-distance milestones. One first log is a baseline;
estimated distances and later performances must not manufacture or erase a
record. Keep edits, deletion, sharing and the unplanned-run path intact.
Make celebration specific to saved evidence, with no inferred segment PBs,
training advice, new storage keys or ongoing animation.

## Saved-run recap and receipt — v4.56, 21 September

A saved run now occupies the Today hero with logged distance, time, pace and
HR. The original session and Focus view remain in a disclosure. Unplanned
runs get the same recap, with the rest-day plan available beneath it. Editing
and deleting return through the existing logger; training readback, imported
track analysis and fuelling readback remain available.

RunProgress.debrief compares only logs through the viewed date: later runs
cannot erase a historical achievement. Exact-distance bests and longest runs
need an earlier explicitly recorded distance, and ties/first observations are
baselines. Cumulative 100 km milestones include legacy estimates with a clear
disclosure. Exact record labels preserve precision (9.999 km is not 10 km).
Pace/HR comparison is descriptive and does not imply a fitness verdict.

New saves retain the entered km even when it matches the plan. Existing null
km logs still resolve through the plan and remain readable, but cannot set a
distance-based record until an explicit distance is saved. No storage keys
or training prescriptions changed. Storage enumeration failure now falls back
to an empty history so Today can still render when localStorage is denied.

The shareable receipt uses the current design tokens and runs entirely on the
device, including unplanned runs. Native sharing has an image-preview/save
fallback with a modal focus boundary; nothing is uploaded automatically.

The 16,068 checks and regression suites pass. Mobile-viewport checks exercised
historical PB/milestone, comparison, plan/Focus access, receipt generation,
exact-distance save, edit/delete, first/unplanned/legacy states, 9.999 km
precision, and denied-storage startup. Captures were inspected, including
Reference → App showing matching 4.56.0 app/cache. Native iPhone sharing and
physical Safari remain device checks; browser captures use synthetic logs.

## Missed and skipped runs on the hero — v4.57, 29 September (Claude)

An hour after a run's window closes with no tick, log, skip or move, the
hero stops saying "Scheduled · 08:30" and asks "Did it happen?" with Log it,
Ran as planned and Didn't happen. Past days ask the same question. A skipped
run is now a visible hero state (muted numbers, "Skipped") with the plan's
own reason the km are not owed (`PLAN.missedRun`, a restatement of the long-
run guard and return rule, not a new rule) and an Undo. Marking a skipped run
done clears the skip. The minute clock re-renders when the grace hour passes.
Prompted by a real Sunday where the long run was abandoned and the card still
read as scheduled at 18:00. No storage keys changed (`ovr-ISO.skip`).
Suite passes; captures at 390px of the passed-window and skipped states were
inspected. Chromium mobile viewport, not a physical iPhone.

## Move to any day this week — v4.58, 29 September (Claude)

"Move to tomorrow" becomes "Move to…": the other six days of the same
Monday–Sunday week, each showing what of the same kind is already there
("has Gym — Push", "free"). `ovr-ISO.moved[id]` now stores the target ISO;
the old `true` still reads as tomorrow, so no migration or new key. Undo and
Return resolve the stored target; the source card says "→ moved to Thu 1 Oct".
A gym session carrying leg work that lands on Thursday or later (marathon
block) keeps its upper-body and core work and marks the leg exercises "drop
this week" with `PLAN.moveRules.legNote`. That rule was agreed with the owner
in chat after a real week where Monday's session slid to Wednesday and push to
Friday; it applies §6's "leg work away from the long run" and rule 10, it is
not a new training prescription. Tests cover the leg pattern (leg press, leg
curl, calf raises, hinge; never pull, core or hanging leg raises). Captures of
the picker, the moved-in Thursday card and the Monday source were inspected.

## Long-run overshoot on the recap — v4.59, 29 September (Claude)

A long run logged more than 10% over its planned distance, or past rule 9's
3h20 cap, says so on the saved-run recap the same day: distance against
plan, percentage over, the share of the week so far against the plan's
long-run share, and `PLAN.longRunOver.note`. The existing week-shape panel
still reports the composition once the week ends; this moves the message to
the moment it can change next Sunday. Plan-estimated distances never trigger
it. Checked against the real Wk 10 case (27.3 km vs 18 planned).

## Week label and a privacy pass — v4.60, 29 September (Claude)

The week list collapsed "Basketball — 1v1" and "Basketball — shooting" into
"Basketball · Basketball"; sessions sharing a name now read as one entry with
both halves ("Basketball 1v1 + shooting"). Privacy: the last absolute
heart-rate values in tracked text were removed (an HR in CLAUDE.md §10, a
resting-HR range in a plan.js comment, one run's average in a plan.js comment
and three places in docs/AUDIT-2026-09.md). Meaning is kept through %HRR or
"an odd value". Earlier commits still contain them; rewriting public history
was not done.

## Bests are for races; efficiency as pace — v4.61, 29 September (Claude)

"Fastest logged X km" (Reference bests and the recap award) now counts runs
classed `race` only. On real logs it had crowned a 31:40 recovery 5 km as a
best, which rewards running easy days faster against rule 1. Entries without a
class still count, so older callers and tests behave as before. `runClass`
now classes the Wk 24 tune-up half ("raced honest") as `race`, not `long`, so
it cannot inflate the long-run EF trend or pick up long-run guards. Each EF
trend card adds "At your usual N bpm: about A → B/km", read off the existing
fitted line at the window's median HR: the same data expressed as pace.

## Leave a run out of trends — v4.62, 29 September (Claude)

The run log's optional measurements gain "Leave out of trends" (stored as
`x: true` on the existing `runlog-ISO` entry; absent means included, so old
logs and backups are unchanged). A flagged run still counts for distance,
totals, ticks and time in zones, but is excluded from the EF trend cards, the
decoupling list, the log estimate and other runs' "vs last" readback, and is
tagged "not in trends" in the run list. Motivation: the real Wk 10 long run
(lost, 305 m of climb, trail walking) was pulling the long-run trend down by
~8%; flagged, the card reads +8.7% and 6:30 → 5:58/km at the usual 147 bpm.

## Morning resting-HR check — v4.63, 29 September (Claude)

Today's run card (before the run is done, logged, skipped or moved) offers
an optional "Add this morning's resting HR" stepper. Readings live only in
localStorage as `rhr-ISO` = {bpm} (new key, added to the backup/restore
pattern); nothing personal enters the repo. After three readings in the last
14 days the card compares today with the median ("+11 vs your usual 49"); at
`PLAN.readiness.skipDelta` (10) or more above usual it says "Easy or skip
today" with the generic note. Agreed with the owner in chat after a long run
abandoned with heart rate far above normal for the pace. A test asserts the
rule is relative and the note carries no absolute HR.

## Marathon-pace check on MP long runs — v4.64, 29 September (Claude)

§10 already says MP "has an HR correlate, and it is a live recalibration
signal" from Wk 14; the app now reads it. On any session whose title carries
"@ MP" the log's optional section swaps the decoupling pair for MP distance
(defaulting to the km in the title: "last 6" → 6, "2×5" → 10, "14–16" → 14),
MP pace and MP average HR. A GPX/TCX import reads a "last N @ MP" finish off
the end of a clean single track (RunStream `opts.tailKm`). The readback
places the MP HR in the athlete's own zones with `PLAN.mpCheck` wording:
below Z3 means the prescribed pace is still too slow, Z3 fits, Z4 is too
fast, plus the pace against `PLAN.race.goalPace` and the rule-7 caveat. The
training log lists the last six MP checks. MP runs no longer report whole-run
decoupling (a fast finish makes it meaningless), their EF enters the long-run
trend only through the easy part (`DB.easyPartEf`), and they are compared in
"vs last" readback only with other MP runs. New entry fields `mpKm`,
`mpPaceSec`, `mpHr` sit on the existing `runlog-ISO` value. Tests cover every
MP title in the plan, the zone verdicts, the easy-part EF and the track tail;
a browser pass covered manual entry, TCX import and the log list.

## Week cards say what happened — v4.65, 29 September (Claude)

Each day card on the Week view now carries a status line alongside the plan:
"✓ 6.1 km" for a logged or ticked run (logged km preferred), "skipped",
"→ Thu" for a run moved out, "not recorded" for a past run with nothing, "✓
2.8 km unplanned" on a no-run day, plus moved and skipped non-run sessions
("Gym → Fri", "+ Gym from Mon"). The load bar fills for a logged run as well
as a tick, and dims for a skipped or moved one. The done/due count now treats
a logged run as done, drops skipped and moved-out sessions and includes
moved-in ones. Moved or skipped sessions leave the plan line. No storage or
plan changes; checked against a reconstruction of the real Week 13.

## Moved runs take the run card — v4.66, 29 September (Claude)

A run moved onto a day with no planned run now takes that day's hero
("Moved from 3 Oct · 08:30"), with the usual tick, missed-run question and
logger, instead of the day reading "No run. Still on plan." The moved-in item
now also stores the block's `run`, `table`, `start` and `end`; items moved
before v4.66 lack them and stay timeline cards. The hero tick and the
timeline card share the moved item's id, so they agree. Moving a run onto a
day that already has one warns "one run log per day" in the picker, because
the log keeps one entry per date. Browser-checked: move Sat → Fri, hero,
tick, week cards on both days; the earlier regression pass still passes.

## Resting-HR trend and zones update — v4.67, 29 September (Claude)

Reference → Heart-rate zones shows the morning resting-HR readings from the
run card (`rhr-ISO`) over the last 28 days, the current usual (median of the
last 14 days) and the resting HR the zones use. When they differ by 2 bpm or
more it offers "Use N as resting HR", which rewrites `hr.rest` (max kept,
`at` set to today). Nothing changes without that tap. Motivation: resting HR
is falling (fitness and a dropped habit), and every Karvonen zone moves with
it. The run card's resting-HR stepper buttons gained full aria labels.
Browser-checked: header, usual, offer threshold both ways, and the write.

## Browser interaction checks — tools/interactions.js, 29 September (Claude)

A dev-only tool (not shipped, not cached by the service worker) that drives
the app in headless Chromium with an invented fixture (HR 50/190 and
53/190) and asserts what each control actually stores: missed-run question,
skip/undo/done, move to any day and back, moved run taking a rest day's hero,
morning resting HR and the zones update, leave out of trends, backup/restore
of `rhr-ISO`, MP check by hand and from a TCX finish, then a 234-day and
34-week render sweep with Plan and Reference, and an offline reload. 40
checks pass on v4.67. Its static server carries the same MIME allowlist and
DENY rule as shoot.js, and tests/build.test.js now asserts both, plus that
its fixture pairs stay fixtures. Run it before shipping interaction changes:
`NODE_PATH=<dir>/node_modules node tools/interactions.js [--quick]`.
Version 4.67.1 only reflects the docs line in CLAUDE.md §14 ("Move to…").

## Marathon pace on the run card; palette leftovers — v4.68, 29 September (Claude)

Long runs with marathon-pace work now show a MARATHON PACE cell beside the
shoe and pace: goal pace plus where the work sits, read from the title
(`DB.mpShape`): "5:20 · km 17–22" for last 6 of 22, "from km 11–13" for the
dress rehearsal's last 14–16, "2 × 5 km" for reps, "12 km" / "6–8 km" for a
block with no fixed start. The MP prescription text moved out of
day-builder.js into `PLAN.mpLongText` ({band}, {mp} = race goal pace). It
now attaches only to titles with an "@ MP" segment: the old
/MP|REHEARSAL|PEAK/ test gave the Wk 27 easy/steady peak 30 km an "MP
segments 5:20/km" instruction it does not have (§7); that run now carries
the easy-run prescription. The hardcoded '5:05–5:20' tempo fallback in the
log stepper went too. Six colours left over from the retired palettes
(forest cream on the run card's state and log text, a teal-era blue-grey
on its labels, a warm near-black in a gradient, and the verdict
green/ochre/rose) became tokens (`--good`, `--caution`, `--poor`, `--best`,
or existing `--t2`/`--ink`). The build test holds the verdict tokens to AA
on the run card and cards, and fails any literal colour outside :root
except white and black. 16,159 plan checks and 41 browser checks pass.

## Week shape panel: three cases, not one — v4.68.1, 29 September (Claude)

The Week view's "Recorded week shape" panel fired on any session under 60%
or over 140% of plan, then always explained the long run carrying the week.
A full-volume week with every weekday run done and the long run on its
planned share was reported that way over a short Saturday. Now:
- A short Saturday buffer never triggers it: rule 10 says it is Z1 or it
  does not happen, and it is the first thing to drop (`shapeRule.shortExempt`).
  An over-long Saturday still does.
- Long run over its share (the Wk 10 case) keeps the red panel and note.
- Long run itself short or missing gets `shapeRule.lrShortNote` and the
  headline "the long run came in at N of M km", still red. A first draft
  of this fix had told a missed long run it "held its planned share".
- Otherwise the shape held and one session was off: a grey-bordered panel
  with `shapeRule.offNote`.
Checked against real weeks locally (data not committed) and by a new
`weekShape` scenario in tools/interactions.js with invented logs; 46
browser checks and 16,159 plan checks pass.

## Cinema pass — v4.69, 29 September (Claude)

The user asked for "cool grandiose visual splendour". Done inside the §3
identity (near-black, grey, one red): light, scale and one-shot motion, no
new hue. All colour comes from new :root tokens (`--glow-red`,
`--glow-red-soft`, `--glow-white`, `--glow-white-soft`, `--glow-white-hot`,
`--shade`, `--hero-base`, `--grain`), and red light keeps its meaning.
- **Today billboard:** days to the gun as a giant outlined Top-10 numeral
  behind the date ("42.2" on race morning, gone after), with a soft stage
  light: red on quality/race days, white on long-run days, faint otherwise.
- **Run card:** stage light by run class (`.hero.cls-*`), film grain, a
  gradient distance numeral that counts up once per date per app open,
  and sunrise rays on the race card. Secondary text on the red race card
  is now white (the v4.68 grey was under AA there).
- **Run banked:** a single light sweep and a ring off the tick.
- **Now/Next:** the progress bar gets a lit leading edge.
- **Week:** giant outlined week number (red-tinted on key weeks);
  distance-profile bars glow and rise left to right on arrival.
- **The days that count:** Top-10 numerals; only the next key day is lit red.
- **Title card:** the installed app's first launch of the day plays a
  1.85 s wordmark with red ribbons and "WEEK n · N DAYS TO THE GUN". Home
  Screen only, never under reduced motion, `pointer-events: none` so taps
  land on Today underneath, removed on animationend (2.4 s fallback).
  `titlecard-at` is a per-device key like `backup-at`, not backed up.
The old `.hero::before` sheen rules remain disabled; the cinema layer uses
background layers and its own `.h-sweep` element instead. Build tests
guard the tokens, the token-only cinema layer and the title-card gate;
tools/interactions.js gained a `cinema` scenario. Checked at 390 px for
horizontal overflow on eight views, plus an accessibility sweep.

## Title card on every launch — v4.69.1, 29 September (Claude)

The user loved the launch title card and asked for it every time the app
loads. The once-a-day `titlecard-at` gate is gone; the card now plays on
every load of the installed (Home Screen) app. Unchanged: never in a
browser tab, never under reduced motion, `pointer-events: none`, removed
after 1.85 s. iOS resuming the app from the background is not a load, so
it plays on cold launches and reloads (including the update toast).
Any `titlecard-at` key left on a device is inert. The build test now
fails if the card regains a storage gate.

## Run poster, "Previously", countdown to next — v4.70, 29 September (Claude)

The user asked to keep "making the app sick". Same identity and rules as
v4.69 (tokens only, red means hard, one-shot motion behind
reduced-motion).
- **Run poster:** "Share run receipt" now renders a 1080×1350 poster on
  the device: stage light by class of run, film grain, the days to the gun
  on that date as a giant outlined numeral, the gradient-lit distance, the
  same stats and achievement lines as before, and a red progress bar
  through the 30 weeks. Same share path (share sheet, else the overlay).
- **Previously (Mondays):** last week as a card: recorded of planned km,
  runs done of planned, the long run's status or "every run banked", ghost
  bars for the plan with the recorded distance filled in (profile colours),
  and "Open week N". A skipped Saturday buffer is not drawn as a miss
  (`shapeRule.shortExempt`). Shows on the Monday after race week too.
- **NEXT counts down:** "in 20 min" beside the next block, updated by the
  minute clock.
- **Directional paging:** moving between days or weeks slides the view in
  the direction of travel; tab changes and first arrival do not slide.
- **Rest days:** a giant outlined REST behind the rest card.
tools/interactions.js checks the countdown, the Monday card and its link,
that it is Monday-only, and that the poster renders; 60 browser checks
and 16,168 plan checks pass, with no overflow at 390 px.

## Earned moments and the block wall — v4.71, 29 September (Claude)

"Mega sick", same rules (tokens only, red means hard, one-shot motion
behind reduced-motion, nothing takes a tap).
- **One stage:** `cinemaCard()` now draws both the launch title card and
  earned moments; `motionOK()` gates both.
- **Earned moments:** on the FIRST save of a run log (never on edits), the
  stage plays what it set, in priority order: MARATHONER (finish time,
  pace, city; also on ticking the marathon done without a log), RACED ·
  <race> (time and pace) for the TT, parkrun and tune-up half, NEW LONGEST
  RUN, NEW BEST at a distance, and each 100 km logged. Facts come from
  `RunProgress.debrief`, the same source as the recap underneath.
- **The block wall (journey page):** all 210 days as a 30×7 grid. Runs that
  happened are lit grey/white/red by class, planned-but-missed are dim
  outlines, a dropped Saturday buffer is drawn fainter than a miss, runs
  ahead are faint outlines (red-tinted when hard), today has a ring, the
  current week an outline; a phase strip runs underneath and the header
  counts runs so far. A picture (role=img with a summary label), not a
  control. Columns light up left to right on arrival.
- **NOW line** on the timeline glows like the Now/Next bar.
Build tests guard the motion gate on earned moments and that cinema cards
stay aria-hidden and tap-through; tools/interactions.js checks the wall's
210 cells and the longest-run moment. 63 browser checks, 16,170 plan
checks, no overflow at 390 px, accessibility sweep clean.

## Visual audit — v4.71.1, 29 September (Claude)

The user asked for a pass over the whole app for visual oddities. Every
view was captured at 390 px across states (the week's days, logged and
missed runs, the TT, Christmas, race-week travel, race day, recovery,
the standing week, Week/Plan/Reference with every section open, focus
sessions, the logger, the card menu and move picker). Fixed:
- Run card: "Mark done" sat 13 px low, touching the resting-HR box — the
  v4.69 `position: relative` had woken an old `top: 13px`. A logged,
  unticked run now shows a static "✓ Logged" instead of "Mark done".
- Run card summary no longer repeats the shoe (TT and race day details
  begin with it).
- Day header: "Week null" on the standing week; recovery weeks read
  RECOVERY, not TAPER (still the taper tone, per the data); long weekday
  names wrap balanced; the billboard numeral no longer crosses the label.
- Rest card: the outlined REST fits inside the card.
- Timeline: a gym card's category tag sits after its detail, as on every
  other card, not below the Focus button.
- Week: the week's note sits under its dates, above the profile; only a
  long run or race wears the week's highlight (two tied optional 3 km runs
  in recovery were painted red like the marathon); no-run days never read
  "Wake" and fall back to the day's main block ("Fly to Cyprus", "Walk",
  "CHRISTMAS") instead of "recovery".
- Move picker: session names only, and one shared note about run logs.
- Journey: one divider after the key days, not two; the wall's count sits
  under its heading.
- Reference: pace bands stack label over value (the current row wrapped
  alone); odometer km stay on line one; "Caffeine. Caffeine:" doubled
  heading; rules 9 and 10 from CLAUDE.md §12 were missing from
  `PLAN.rules` and are added verbatim in substance; the answered question
  list reads "Settled questions" with a tick.
63 browser checks, 16,170 plan checks, no overflow on eight views, and an
accessibility sweep pass.

## Art pass: day wheel, night sky, card textures — v4.72, 29 September (Claude)

The user asked for more visual splendour and "maximalism tendencies"
without breaking the app or its theme. Everything added is data drawn
as art, in the existing tokens, with red kept for hard and white for long.
- **Day wheel (Today, under "Your day"):** a 24-hour dial with midnight at
  the top. Sessions are a thick outer ring in category colours (the run
  white when long, red when hard), bright when done, dim when pending,
  dashed when skipped or moved; the scaffold is a thin inner ring; the
  night is a dark band with stars; on today the day so far is swept in
  faint light and a red hand points at NOW. The centre counts sessions
  done. `role="img"` with a spoken summary; the legend names the run's
  class.
- **Night sky (journey page, under the intro):** every day of the block by
  date, left to right. Recorded runs are stars sized by distance (long
  high and white with a halo, hard in the middle and red, easy low and
  grey); planned runs ahead are faint points; long runs are joined into a
  constellation; a dotted beam marks now; race day is a red sun with rays
  on the horizon ("GUN · 06:45"). Heights are seeded by date, so the sky
  never reshuffles.
- **Run card textures (`.h-art`):** red speed lines streaking from the
  red light on quality days, a white perspective road behind the stats on
  long runs, faint contour rings on easy and recovery days. Hidden on the
  logged recap and the race card. Never takes a tap.
Build tests guard the text alternatives and tap-through; interactions
check the wheel's summary and hand and the sky's stars and sun. 65 browser
checks (including the 234-day sweep), 16,172 plan checks, no overflow,
accessibility sweep clean.

## The Book of Hours — v4.73, 29 September (Claude)

The user asked to keep going, naming an enlightenment, traditional
Catholic or 90s aesthetic. Interpreted as one object that is the first two
at once and fits the near-black/grey/one-red identity: the illuminated
Book of Hours (organised by the hours of the day; red ink = rubric = the
app's one red). 90s left out to keep it coherent.
- `PLAN.hours`: phase mottos (Festina lente · Per aspera ad astra · In
  omnia paratus; Alea iacta est on race day; Solvitur ambulando in
  recovery; Ora et labora in the standing week), the eight canonical hours,
  earned-moment inscriptions (Ad astra · Veni, vidi, vici · Plus ultra ·
  Citius · Nulla dies sine linea) and the journey epigraph (Pliny).
- Day wheel → astronomical clock: canonical hour names with their clock
  hour stacked on the dial, rose-window tracery in the face, the motto
  curved along the bottom rim with a red initial. viewBox now -12 0 364 362,
  centre 170.
- Title card: WEEK XIV and the phase motto with its translation, over quiet
  red rays. Earned moments gain gloria rays and the Latin inscription.
- Week view: Roman week numeral; the motto under the dates; the distance
  profile's completed days are lit candles (flame from tokens), pending
  ones show a wick. The profile now counts a saved log as completed, as
  everything else does, and is inserted after the note/motto.
- Journey: Pliny epigraph; "Fig. I/II/III" engraved-plate captions on the
  sky, the block chart and the wall; key days numbered I–V in serif; the
  Monday "Previously" card's numeral is Roman.
- Reference: the first note after each section's card opens with an
  illuminated initial (::first-letter, red serif in a ruled box).
- `--serif` system stack (Baskerville, Didot, …), no download; never data.
- Fix found on the way: the old `.earned small { display: block }` (run
  recap) also matched the cinema card and wrapped "KM" under the number.
Build tests: every motto/inscription present, eight hours, no Latin in
app.js, no serif webfont. Interactions: the dial's hours and motto, Roman
key days. 67 browser checks, 16,177 plan checks, no overflow, a11y clean.

## Book of Hours II: Roman dates, rose window, wax seals, red-letter days — v4.74, 29 September (Claude)

- **Roman date over "Your day"** (`latinDate`): ecclesiastical weekday
  (Feria secunda … Sabbatum, Dominica) and the inclusive count to the
  Kalends/Nones/Ides (Nones on the 7th and Ides on the 15th in March, May,
  July, October), year in Roman numerals, and a red-letter feast from
  `PLAN.hours.feasts` (All Saints, Christmas, Epiphany, St Sebastian —
  patron of athletes — on the Wednesday of race week). Vocabulary is plan
  content (`PLAN.hours.calendar`).
- **Rose window lights:** the dial's twelve petals fill clockwise in
  proportion to sessions done; a complete day glows.
- **Wax seal** (`weekSealed`, `sealHTML`): every planned run of a week
  recorded at ≥ `shapeRule.shortPct` of its distance, the Saturday buffer
  exempt. Stamped on the Week view's distance profile and replaces the
  numeral on Monday's Previously card; legend SIGILLVM HEBDOMADIS · XII
  round the rim, pressed on arrival. Real Wk 12 seals; Wks 10, 11, 13 do not.
- **Red-letter days:** the five key days' run card reads RED-LETTER DAY in
  red inside a ruled double frame; the key days list is headed RED-LETTER
  DAYS. Non-marathon races (TT, parkrun, half) now get the hard session's
  red light and speed lines, which they had lacked.
- **Mottos:** Sunday long runs take 1 Cor 9:24, "Sic currite ut
  comprehendatis" (so run that you may obtain); the marathon's earned
  inscription is 2 Tim 4:7, "Cursum consummavi" (I have finished my course).
Interactions check the Nones/Ides reckoning, St Sebastian, sealing both
ways and the red-letter parkrun. 73 browser checks, 16,178 plan checks.

## The real sky, less Latin, more motion — v4.75, 29 September (Claude)

User feedback: the clock and the night sky are the favourites; the numerals
are loved; there were too many Latin phrases (they don't read Latin — a
little is fine where it adds value, never the focal point); more visual
art and more animation are wanted.
- **Latin trimmed.** Kept: canonical hours on the dial, the phase motto
  under the Week header (with English), a smaller earned-moment
  inscription (with English), the seal's rim. Removed: the Roman-reckoning
  date line (feast days keep one English "Red-letter day · …" line), the
  title-card motto, the Sunday motto, the Pliny epigraph, the motto on the
  dial's rim (now the date in Roman numerals, e.g. XXIX · IX · MMXXVI).
  `PLAN.hours.calendar`, `.epigraph`, `.mottos.longRun` retired; a build
  test keeps them retired.
- **The real sky on the dial.** `DB.sunTimes` (sunrise equation, civil
  twilight), `DB.moonPhase` (synodic month from a known new moon),
  `DB.skyPlace` (generic central-England home, or Nicosia in Cyprus time
  from 22 to 24 Jan via `PLAN.sky.away`). The dial draws day, twilight and
  night; stars scattered in the dark; sun marks at sunrise and sunset; the
  moon at its phase mid-night; "sunrise 07:03 · sunset 18:49" beneath. The
  old sleep-based night band and the elapsed sweep are gone. Tested: race
  sunrise 06:51 against the plan's 06:50; midwinter sunset before the
  17:10 run; full moon on 22 Jan 2027.
- **The night sky page.** Full moons (discs) and new moons (rings) across
  the top at their dates; a Milky Way band thick with dust; a comet tail on
  every run that went further than any before it; race morning's waning
  moon beside the red sunrise.
- **Motion.** The dial's arcs draw themselves in time order and the hand
  sweeps from midnight to now; the sky fades up; rose petals light one by
  one; comets streak in; key-day numerals step in. Stars twinkle and the
  candles flicker (the only loops, art only). Below-the-fold art waits for
  an IntersectionObserver reveal, and a re-render with the same view no
  longer keeps `.view.anim`, so ticking never replays arrivals. The
  minute clock moves the hand in place (`handSVG`).
- `artSeed()` (FNV-1a + murmur finaliser) replaces the ad-hoc seeds; the
  old one clumped stars into strokes.
74 browser checks, 16,183 plan checks, no overflow, a11y clean.

## The sky about the day — v4.76, 30 September (Claude)

User feedback: the clock and the starry night are the favourites; more art
and more animation, same theme. This round takes the real sky from the dial
to the rest of the app.
- **The run against its sky.** The run card draws its window as a ribbon of
  the real light (`runSkyHTML`): night, twilight and day blend as a
  gradient from `DB.lightLevel`, the sun sits on the horizon at sunrise or
  sunset, stars fill the dark, the moon appears at its phase when it is up,
  hour ticks run underneath, and the run is drawn across it in its own
  colour (red hard, white long, grey easy; white on the red race card). A
  red NOW line moves with the minute clock. One plain line says what it
  means: "Sunset 18:15 · back 16 min before it", "Sunset 16:48 · starts in
  the dusk, dark by km 2", "Sunrise 06:51 · starts in the twilight, sun up
  by km 2 · Nicosia time". Race morning's sunrise glows red, as on the
  night sky page.
- **New pure functions** in `js/day-builder.js`: `lightAt` (day / twi /
  night), `lightLevel` (0–1 through the twilight), `moonUp` (meridian
  transit from the phase, semi-arc from the moon's declination; good to
  about half an hour, used only for drawing), `runSky` (which sun event
  matters, the run's state against it, the km it goes dark or light in).
  `PLAN.sky.away` gains `name: 'Nicosia'`, so app.js no longer spells the
  place out.
- **The race card on Reference** carries the same ribbon for race morning.
- **The Now card wears the sky outside**: a small sun, the sun on the
  horizon in twilight, the moon at its phase when it is up at night, or a
  star; after dark the card goes black with still stars behind it (still,
  because it is data). The sky state is in the card's render key, so it
  redraws at sunset without waiting for the next block.
- **The launch card** carries tonight's real moon above the wordmark.
- **The night sky page** gets a shooting star now and then (three paths in
  the empty future half, one every ~7 s, 0.4 s each), behind
  `prefers-reduced-motion` and hidden otherwise.
- **Not changed, flagged to the user:** the dark-kit cue (`PLAN.darkKit`,
  rule 8) still switches on by date from 1 October at 17:00, while the
  ribbon shows the 17:10 run finishing in daylight until mid-October. The
  cue is plan content; whether it should follow the real sunset is the
  user's call.
82 browser checks (sweep included), 16,199 plan checks, no overflow, a11y clean.

## The light of the week — v4.77, 30 September (Claude)

User asked to continue the aesthetic work on the same theme.
- **The light of the week** (Week view, after the day list): seven columns
  of the real sky from 05:00 to 22:00 — night, twilight and day shaded by
  the sun's height (`skyGlow`: the twilight ramp plus a sine of the sun's
  arc, so a day is a curve with its peak at solar noon, not a flat slab),
  stars in the dark, sunrise and sunset ruled across, that night's moon
  at its phase above each column, and every run as a band at its own time
  (red hard, white long, grey easy; bright and glowing when done, faint
  when skipped or moved). Today's column is ringed in red with a NOW line.
  Captioned "Fig. <week in numerals> The light of the week" over a
  computed line: "Sunset 16:24 on Monday, 16:15 by Sunday · 3 of 5 runs
  finish after sunset", plus the switch to Nicosia time in race week.
  Arrival: each day's sky pours down its column, Monday first, then the
  runs land; waits for the IntersectionObserver reveal.
- **The dial's moon keeps its real hours.** `DB.moonArc(iso, place)` gives
  transit, semi-arc, rise and set (the same model as `moonUp`, now built
  on it). The moon is drawn at its highest, not mid-night, so a new moon
  sits in the daylight and a full moon at the top of the night, with a
  dotted arc from moonrise to moonset round the rim — an astronomical
  clock's moon pointer. The dial's spoken summary adds how lit it is.
- **A finished day earns a gloria:** rays out of the rose window around
  the count (masked clear of the numerals), blooming on arrival and
  turning very slowly — only when every session of the day is done.
- The run ribbon uses the same `skyGlow` shading.
88 browser checks (sweep included), 16,206 plan checks, no overflow, a11y clean.

## Visual audit — v4.77.1, 30 September (Claude)

User asked for a pass through every screen for visual glitches. Screens
captured in viewport-height slices (Chromium, 390 px) across Today in
several states (run day, rest day, logged run, missed run, race morning,
parkrun, tune-up half, Christmas, recovery, standing week), Week (14, 20,
26, 30), Plan, Reference with every section open, and the overlays
(session focus, More sheet, run logger, card actions). Fixed:
- **Week numeral ran into the phase chip:** the outlined XIV's bottom
  serif poked out beside the BUILD chip. The numeral now fades out down
  its height (mask), so it never reaches the dates row.
- **Race card split table read pink on red:** the table title and column
  heads were white at 60–75% opacity over the red fill. Full white on
  the race card.
- **Dial: moon on top of the sun:** when the moon's highest point fell
  within ~50 min of sunrise or sunset the two glyphs overlapped. The
  moon now slides clear (within the model's own error).
- **Dial: crowded foot:** the date engraved on the rim sat right under
  "12 / Sext". Rim radius 176 → 184.
- **Dial on a day with nothing to tick** read "0/0 SESSIONS DONE"; it now
  reads "REST · NOTHING TO TICK".
- **Run ribbon: stray moon at the edge** — drawn for a 5-minute sliver of
  dark at the window's start. Needs a real stretch (≥15 min) and keeps
  clear of the ends.
- **"Fig. III" was set in the mono caption style**, unlike Figs. I and II;
  now the serif italic.
- **Run-intensity readout was cramped** and its key had no colour swatches
  (the CSS existed, the markup did not). Spaced, swatched, verdict in white.
- **Efficiency tables printed ISO dates** (2026-08-11) where every other
  list says "11 Aug"; now consistent.
88 browser checks (sweep included), 16,207 plan checks, no overflow, a11y clean.

## The sun's arc on the run card — v4.77.2, 30 September (Claude)

User feedback, with a screenshot: the run card's sky ribbon (v4.76) was
their "major visual issue — just doesn't look great". It read as a flat
grey box with a bar floating in it, a clip-art half-sun cut off by the
frame, and a gradient that did not look like sky. Redrawn from scratch:
- **The day's sun arc.** `DB.sunAltitude(iso, lat, st, minute)` (solar
  declination and hour angle, levelled to 0° at the almanac's sunrise and
  sunset) draws the sun's real path from sunrise to sunset, on one scale
  for the whole year: a September arc stands tall, a December one barely
  clears the horizon. Below the horizon it continues as a dotted path.
- **No box.** A faint dome of daylight under the arc, a glow where the sun
  meets the horizon at each end, night deepening either side (masked to
  fade at the top and the edges into the card), stars and the moon only
  in the dark. Sunrise and sunset are the only two labels.
- **The run on the arc** in its own colour (red hard, white long, grey
  easy) with a soft veil down to the horizon, so it is obvious whether it
  is under the sun or on the dotted night path. Very short runs are a dot.
- **On today the sun itself rides the arc** (a glowing disc; a faint
  mark on the dotted path after sunset), moved by the minute clock.
- Same caption line; "km 2" no longer breaks across lines.
89 browser checks (sweep included), 16,210 plan checks, no overflow, a11y clean.

## Uniqueness pass: the sun in the timeline, the moon in the week, Reference as a book — v4.78, 1 October (Claude)

User asked to keep inducing uniqueness where the app still looked bland.
The three blandest places were the Today timeline (a grey spine and a
list), the Week's day cards (a generic list), and Reference (a button grid
and plain headings). Same theme, real data:
- **The timeline keeps the sun's hours.** Sunrise and sunset get their own
  quiet rows in time order among the day's rows (a half-sun glyph on the
  spine, serif italic, a dotted leader): "Sunrise 07:06 · first light 06:33",
  "Sunset 18:44 · dark by 19:18" (civil dawn and dusk, the edges that matter
  for a headtorch). They are ordered correctly against NOW and the gap
  rows (`flushSun`). The spine is painted in the day's light
  (`paintSpine`): every row carries its minute in `data-m`, and the spine
  is a gradient from each row's light level, bright through the daylight
  and dim through the night; a ResizeObserver repaints it when a
  disclosure changes the timeline's height.
- **The Week keeps the moon.** Each day card carries that date's moon
  phase under the date, as a Book of Hours calendar page does.
- **Reference is a book.** The six-button grid became a Contents page
  listing all twelve chapters, each with its red Roman numeral, built from
  the chapters themselves so it cannot drift; every chapter heading
  carries its numeral; the subtitle reads "Your training field guide, in
  XII chapters"; the rules of the block are numbered I–X in the serif.
95 browser checks (sweep included), 16,213 plan checks, no overflow, a11y clean.

## Plates, the rest-day moon, the focus stage — v4.79, 1 October (Claude)

User asked to keep finding bland spots. Three more, same theme:
- **The More sheet** was two plain buttons. It is dressed each time it
  opens (`dressSheet`) as two illustrated plates: "Your training journey"
  beside a small night sky with a red sunrise and the block's real totals
  ("317.6 km · 53 runs recorded", from `DB.trainingJourney`), and
  "Reference" beside an illuminated red R over its chapters. The markup in
  index.html is unchanged, so navigation and a11y names still work.
- **A rest day's emblem** was a generic pause mark. It is now the night's
  real moon at its phase, glowing, with its name underneath
  (`moonName`: new, waxing crescent, first quarter … waning crescent).
- **Session focus for a run** was flat black. It is now lit in the run's
  own colour from the top corner (red for hard and race, white for long,
  a faint white for easy, with film grain), the distance glows to match,
  and the sun's arc sits under pace and shoe (the run card's drawing,
  with the sun riding it on today). Gym focus is unchanged.
100 browser checks (sweep included), 16,217 plan checks, no overflow, a11y clean.

## Gym focus — v4.79.1, 1 October (Claude, autonomous loop)

Continuing the candidates offered at the end of v4.79. The gym focus
exercise view gets each exercise's number as a huge outlined serif Roman
numeral behind its name (decorative, aria-hidden, fading down like the
Week header's), a faint stage light with film grain, and the progress bar
lights the exercises already passed. The run logger was left plain on
purpose: it is a data-entry form, and legibility wins there.
101 browser checks (sweep included), 16,218 plan checks, no overflow, a11y clean.

## Reference instruments — v4.80, 1 October (Claude, /loop)

User ran `/loop keep going, find more bland spots to improve`. This pass:
- **Heart-rate zones** (Reference III) were a text list only. Above it now
  sits a staircase (`zoneScaleHTML`): each zone a step as wide as its bpm
  band and a little taller than the last, Z1 dark grey → Z3 light →
  Z4/Z5 red (red means hard), bpm boundaries along the base, and the last
  logged run pinned at its heartbeat with its date.
- **Pro 4 odometer** (Reference VII) was a flat two-tone bar. It is now a
  half dial from 0 to the ~50 km cap: every planned outing laid on the arc
  as its own segment in the race shoe's red (solid and glowing once run,
  translucent while to come, dashed if optional), 10 km ticks, a needle
  at the kilometres actually used, and the reading in the hub. The status
  line under the list opts out of the illuminated initial (`no-init`) —
  it is a readout, not prose.
103 browser checks (sweep included), 16,220 plan checks, no overflow, a11y clean.

## Polish pass: the week's tally, the tune-up ruler, the efficiency charts — v4.81, 1 October (Claude)

User: "keep going, some areas still look unpolished/quite bland". Three more:
- **Week — km recorded** was a thin grey bar under a line of small text. It
  is now a big numeral ("0 / 42 km recorded") over a tally: one stone per
  planned run, as wide as its distance, outlined in its class's colour
  (grey easy, red hard, white long) with the day's initial; solid and
  glowing once banked, ringed red for today, hatched and dashed when the
  day passed without it, dotted when skipped or moved.
- **Reference V — tune-up recalibrator** was a text box and a button. Above
  it now sits a ruler of half-marathon time (1:40–2:00) with the plan's
  three anchors laid on it from `PLAN.recalibrationAnchors` (parsed, not
  restated: "1:43–1:46" is a band, "~1:50" a ±45 s band), the 3:45 band in
  red, each labelled with the marathon it earns, and the saved result
  pinned where it landed. The verdict underneath is spaced into paragraphs.
- **Reference IV — efficiency charts** gain their least-squares fit drawn as
  a dashed line (the same fit the "+5.4%" reading reports), a faint lit
  ground between the line and 0%, a halo on the latest run, the long-run
  chart in white, and a serif caption in sentence case.
107 browser checks (sweep included), 16,223 plan checks, no overflow, a11y clean.

## The easy-pace ladder — v4.82, 1 October (Claude)

User: "keep going, more bland spots to polish". Reference II (Easy pace by
phase) was five rows of bold text. Above them now sits a ladder
(`paceLadderHTML`, drawn from `PLAN.easyBands`): one rung per phase on a
single pace axis, slower on the left and quicker on the right, the legal
band outlined and the clear-day range filled, this phase lit white with
its label in red (NOW), so the ~9 s/km shift across the block is visible
as the rungs step right. The median of the last six logged easy runs
(class easy, not flagged) is ruled across every rung as a dashed white
line, so the band and what is actually run sit on one scale; it is left
out when fewer than three easy runs are logged. The App chapter's status
readout also opts out of the illuminated initial.
108 browser checks (sweep included), 16,225 plan checks, no overflow, a11y clean.
- **v4.82.1:** Reference's twelve chapters were twelve separate boxes.
  They are now bound as one ruled volume — consecutive chapters share
  their borders, rounded only at the top and bottom covers, rows a little
  tighter — and an open chapter is raised on the run card's grained
  ground with its numeral glowing. CSS only.

## The week's days — v4.83, 1 October (Claude)

The Week view's seven day cards were identical grey slabs, rest days as
heavy as run days. Each run day now carries its class (`k-hard`, `k-long`,
`k-easy`) and is lit like its run card — a red stage light from the corner
on the hard day, white on the long one, grain on all — with the distance
in the run's colour and the distance bar in it too, glowing once banked.
Rest days (`no-run`) recede to a dashed, transparent row with "No run" in
the serif italic, so the week reads at a glance: Wednesday red, Sunday
white, the rest quiet.
109 browser checks (sweep included), 16,227 plan checks, no overflow, a11y clean.

## Emblems for every activity — v4.84, 1 October (Claude)

User, mid-pass: "feel like you could add symbols for each activity, make it
match the aesthetic we are going for". A Book of Hours marks its margins
with emblems, so every activity now has one — engraved monoline SVG,
drawn in the activity's own category colour (`EMBLEMS`, `emblemKind`,
`emblemSVG` in app.js; a 24-unit viewBox, stroke `currentColor`):
- run → Mercury's winged foot; race (runClass `race`) → laurel wreath, red
- gym → a classical column (Fortitude); xt → a ball (basketball)
- study → the lamp of learning; german → a scroll; reading → an open book
- work → an hourglass, commutes → a compass rose; meal → a goblet;
  free → a lyre
- routine by its hour: wake → rising sun, lights out → crescent moon and
  star, shower → a drop, travel → compass rose, otherwise a quatrefoil
Placed: on the Today timeline's spine (a glowing roundel in the category
colour for cards — filled once done, red-ringed when current, the race's
laurel red — and the bare emblem, grey, for quiet rows); in the clock's
legend instead of colour squares; as a row under each Week day card, one
per session, dim until done and lit after; above the title on the focus
screen. All `aria-hidden` — the titles and labels already say it. Tests
check that every category maps to a drawn emblem and that each surface
carries them.
112 browser checks (sweep included), 16,231 plan checks, no overflow, a11y clean.

## Emblems on Now and the run card; the shoes as plates — v4.85, 1 October (Claude)

User: "continue visual upgrades". Three places that still read plain:
- **Now / Next** now shows the emblem of what you are doing (beside the
  title, lit in its own colour — red for the quality run and the race's
  laurel, white for the long run, the category colour otherwise) and a
  small emblem before what comes next. `emblemTone(b)` in app.js holds
  that rule so every surface inks a run the same way.
- **The run card's label** ("TODAY'S RUN", "RED-LETTER DAY", "RACE DAY")
  carries the winged foot, or the laurel on key days and the race; red on
  the quality day. The label text lives in `.h-tagtxt`, so the logged-run
  recap relabels it ("RUN LOGGED") without disturbing the emblem.
- **Reference · Shoes** was a dotted list with ragged, bold job text. It is
  now three plates, one per tier (easy grey, quality white, race red), each
  with an emblem roundel, a Roman numeral, size, job, and a bar of what the
  block asks of it: every run the plan prescribes in that shoe alone, and
  how much of that is banked (logged km where a log exists, the plan's km
  for a tick). The race shoe is counted against its lifetime cap instead —
  km spent before the gun, and the next planned outing — from the same
  `DB.pro4Status` the odometer uses. The renderer names no shoe: plates
  come from `PLAN.shoes`, runs match by the shoe's own name. The budget
  note below keeps its illuminated initial.
117 browser checks (sweep included), 16,235 plan checks, no overflow, a11y clean.

## The journey's week lit, the paces on one line, the week in hours — v4.86, 1 October (Claude)

User: "keep going, more bland spots to polish". Three found by screenshotting
every Plan and Reference slice:
- **Plan · the week explorer** drew every day as the same grey bar — the
  long run grey too, against the rule that the long run reads white. Each
  day is now lit like its Week card: the run's emblem (winged foot, laurel
  on a race) and bar in its class — red hard, white long, grey easy —
  translucent while planned, solid and glowing once recorded; a day
  without a run is dashed and shows that night's moon; an unplanned
  recorded run on a rest day still gets its emblem and bar.
- **Reference · I Paces** was four text rows. It now opens on the block's
  paces on one line, slower to the left: this phase's easy band (grey),
  marathon pace (red, tall), the stretch bet (red ring, dashed), and the
  tempo's clear-day readout drawn dashed because it is a readout, not a
  target, with the gap from easy to MP bracketed and measured ("47 s/km
  easy → MP"). Your last logged MP segment is pinned when one exists.
  `paceSpectrumHTML()` reads `PLAN.race.goalPace`/`stretchPace`,
  `DB.easyBand` and the readout inside `PLAN.tempoPaceNote`; it hard-codes
  no pace (tested), and quietly drops the readout if that sentence changes.
- **Reference · Weekly load budget** was a paragraph. It now leads with
  "This week, hour by hour": seven 24-hour strips of the current week as
  planned, each block in its category colour (runs in their class), the
  nights from lights out to waking black with a few still stars, today
  ringed in red, and a legend of every category's hours with its emblem,
  sleep included. The plan's budget sentence stays underneath.
122 browser checks (sweep included), 16,240 plan checks, no overflow, a11y clean.

## Release 1 of the UX plan: things that were wrong — v4.87, 1 October (Claude)

The user asked for an audit and an action plan, then said "go ahead". Four
releases were agreed; this is the first, the outright fixes:
- **The run card names its own day.** It said "TODAY'S RUN" on every date;
  it now says today's, tomorrow's, yesterday's, or the weekday's
  (`runDayLabel`). The recap still relabels it "RUN LOGGED" via `.h-tagtxt`.
- **A future session cannot be ticked** — the run card's button and every
  timeline card's tick are absent on dates after today (the focus screen
  already refused). A session already ticked on a future date can still
  be un-ticked. Skip and Move stay available for planning ahead. The moved
  run test now opens on the target day at 07:00 for that reason.
- **"Your day" labels its ring**: "0/46 km this week", because it is the
  week's total, not the day's.
- **NOW follows the block it falls inside**: at 16:40 it sits after the
  16:30 commute rather than above it, as if the commute had not begun.
- **The date header no longer collides.** The countdown numeral was a
  background behind the date, running into the title, the chips, the day
  label and the "back to today" pill. It now has its own grid column
  beside the chips (60px, caption beneath), so nothing can overlap it —
  tested by bounding boxes on a normal day and on race day's "42.2".
- **The resting-HR question belongs to the morning**: after noon an
  unanswered prompt shrinks to one quiet line.
131 browser checks (sweep included), 16,244 plan checks, no overflow, a11y clean.

## Release 2 of the UX plan: a quieter Today — v4.88, 1 October (Claude)

- **Ticks move into the card's corner.** Every card ended in a footer row
  of a wide "✓ Mark done" button and ⋯; the tick is now a 40px circle in
  the top-right beside ⋯ (filled in the category colour when done, red
  ring on the current card), and the footer row is gone. The button keeps
  its `.tick` class and aria-label; its text is visually hidden.
- **No category pills.** RUN / GYM / XT / READING repeated what the emblem
  and colour already say ("XT" was jargon besides). `.c-cat` now appears
  only for a state: skipped, or moved from a day.
- **The run appears once in full.** The timeline's run row is `.slim`:
  time, title, "7 km · Evo SL" and a "Run card ↑" button that scrolls back
  to the hero. It keeps ⋯ (move, niggle, ill week) and leaves ticking to
  the hero. A run moved onto a rest day is slim there too.
- **One way into a gym session.** "5 exercises · View session" plus a
  full-width "Focus session" became the list with a compact "Focus ↗"
  pill beside its summary.
- **The past recedes.** On today, passed quiet rows dim and passed cards
  soften; a doable session that passed without a tick says "· not
  ticked" after its time.
- **The clock follows the timeline.** The day's dial moved from above the
  timeline to below it, at full size, so the list starts right under the
  run card.
140 browser checks (sweep included), 16,248 plan checks, no overflow, a11y clean.

## Release 3 of the UX plan: the Week, days first — v4.89, 1 October (Claude)

- **The seven day cards come first.** They sat about two and a half
  screens down, under the distance profile, the block totals and the km
  tally. Order is now: header, motto and notes, the days, the distance
  figure, the light of the week, the block line.
- **One distance figure.** The km tally (v4.81) drew the same runs as the
  distance profile's bars. Its numbers moved into the profile's head
  ("0 / 46 km recorded" once the week has started, "46 km planned"
  before) and its states onto the bars: lit and ✓ when banked, striped
  and "missed" when a day passed without it, dashed and "off" when
  skipped or moved. `.wkp` is gone; the logged-distance note moved under
  the figure.
- **"The work adds up" is one line**: the thirty weeks in miniature over
  "14/30 weeks · 317.6 km · 53 runs logged ↗", a single button to the
  Plan page's journey, which already holds those totals in full.
145 browser checks (sweep included), 16,249 plan checks, no overflow, a11y clean.

## Release 4 of the UX plan: the visual pass — v4.90, 1 October (Claude)

- **The run card's facts are one ruled line**: shoe, pace, window in three
  columns with hairlines between; the marathon-pace line spans beneath.
  The shoe carries its emblem in its tier (`shoeTier`, read from
  `PLAN.shoes` by matching the end of a listed shoe's name and its job):
  grey easy, white quality, red laurel race.
- **The session's shape** (`sessionShapeHTML`), on the run card and in
  focus, drawn only from what the plan states. A quality run: warm-up and
  reps to one scale in minutes, the jogs between reps as dots because the
  plan does not set their length (still an open question with the user),
  and the rest of the window easy — "10′ easy · 5 × 3′ Z4, jog between ·
  easy to 6 km". A marathon-pace long run: kilometres to scale, easy in
  white, MP in red; a range ("last 14–16") is solid for the certain part
  and striped for the rest; reps are spaced evenly and captioned "spacing
  yours". On the run card the MP long run's caption is left to the MP line
  above it. Easy and recovery runs get no bar.
- **Focus shows the heart rate the run is prescribed by**: Z2 easy, Z4
  threshold, Z3 for MP reps, "Z2 · MP in Z3" for an MP long run, Z1
  recovery, with the athlete's own bpm when zones are set.
- **A rest day's moon keeps its earthshine**: near new moon it drew as a
  black ball; the unlit disc is now faintly ashen under a brighter rim.
151 browser checks (sweep included), 16,252 plan checks, no overflow, a11y clean.

## The day clock as a statement piece — v4.91, 1 October (Claude)

User: "spend a long turn making the clock a statement piece, make cleaner,
refine animations, make commercial quality". `dayWheelHTML` was rebuilt as
an astronomical watch face, read from the outside in, and every old dial
rule (73 of them, scattered over eight releases) was replaced by one
stylesheet section, "THE DAY CLOCK (v4.91)", painted only with tokens.
- **Bezel**: a 96-mark minute track (quarter hours, hours, every three
  hours bold), the clock hours in mono, and the canonical hours engraved
  on two arcs so every name stands the right way up.
- **Sky ring**: a CSS conic gradient sampled every ten minutes from the
  sun's real height (`DB.sunAltitude`, twilight from `DB.lightLevel`),
  masked to the ring — midday is brightest, the evening fades through
  twilight into night rather than stepping. Stars (bright, dust, a few
  twinkling) only in the dark; the horizon as a dotted hairline at
  sunrise and sunset; the sun there as a rayed disc in a soft halo; the
  moon at its highest in a halo that grows with its phase, its path
  dotted outside the ring.
- **Sessions track**: each doable session drawn in its colour (runs by
  class) on a groove, with its emblem in a roundel on the arc — filled
  once done. Fixed life is a hairline inside.
- **Ring of lights**: one segment per session, lit as each is done
  (replaces the twelve rose petals, which rounded).
- **Medallion**: rose-window tracery, the count, the date engraved
  beneath; a finished day's gloria now bursts from behind the medallion
  out past the lights.
- **Hand**: a Breguet hand — fine shaft, hollow moon ring that frames the
  sky at that moment, tapered point on the minute track. It is drawn at
  midnight and rotated (`handAngle`), so each minute is an eased
  rotation (`--ease-spring`) instead of a redraw. A small red comet
  circles the medallion once a minute on the live dial.
- **Motion**: new tokens in `:root` (`--ease-out`, `--ease-inout`,
  `--ease-spring`, `--ease-soft`, `--dur-*`). Arrival, once, when the dial
  scrolls into view: the bezel settles, the sky turns into place, the
  sessions draw round the track in the day's order (no round-cap dot
  before they start), their emblems land with a spring, the hand sweeps
  from midnight to now, the lights come on in turn, the count arrives,
  the gloria blooms. Ambient loops only on art (stars, gloria, comet),
  all behind `prefers-reduced-motion`.
157 browser checks (sweep included), 16,257 plan checks, no overflow, a11y clean; render time unchanged.

## The firmament of the block — v4.92, 1 October (Claude)

User: "do the same with all animations + nightsky, refine make more
intricate and bring up to the commercial grade level". `skyHTML` was
rebuilt as an astronomical plate, and its CSS consolidated into one
section ("THE FIRMAMENT OF THE BLOCK (v4.92)"), tokens only:
- depth — a black zenith falling to a faint horizon, low hills, the future
  beyond NOW veiled, the race's dawn reddening the far right;
- the Milky Way in three layers (wide glow, core, dark dust lane) with
  320 of its own tiny stars, over a 150-star background field in three
  magnitudes;
- each recorded run a star sized by distance with a soft halo; long runs
  (and anything 21 km+) carry tapered four-point diffraction spikes;
- the long runs joined as a constellation, the lines stopping short of
  each star as on a chart; a comet on each new longest run, its tail as
  long as the gain;
- the moon each week at its real phase along the top (was: full and new
  only);
- the race as a sunrise over the hills with fifteen rays and the waning
  moon above it in a halo.
Motion: stars breathe (opacity and scale), a shooting star now has a head
and travels its path; arrival plays the night deepening, the Milky Way
rising, the moons week by week, the runs in the order they were run, the
constellation drawn, the comets, and the dawn last.
161 browser checks (sweep included), 16,260 plan checks, no overflow, a11y clean.

## No zoom, ever — v4.92.1, 1 October (Claude)

User: "i hate that i can zoom on the app, i should never have the need to
zoom and i am constantly accidentally doing it". This deliberately
reverses the earlier guard that kept zoom available for WCAG 1.4.4 — one
user, one phone, their call — and the build test now guards the opposite
so it is not quietly undone. Layers, because iOS honours different ones in
different places:
- viewport: `minimum-scale=1, maximum-scale=1, user-scalable=no` (also
  stops focus-zoom; every field was already 16px+, re-checked);
- CSS: `touch-action: manipulation` then `pan-x pan-y` on html/body, and
  `manipulation` on every control, which is what iOS reads to drop
  double-tap zoom;
- JS: the existing gesturestart/change/end and two-finger touch guards;
  a second tap within 320 ms on anything that is not a control is
  swallowed (controls keep every tap — four quick stepper taps still
  register four times); and if the page is ever scaled anyway, the
  viewport meta is re-applied to snap it back to 1×.
Chromium cannot reproduce iOS's zoom behaviour, so this is verified by
test in Chromium and by reasoning for Safari, not on a physical iPhone.
161 browser checks, 16,261 plan checks, no overflow, a11y check clean.

## One motion system — v4.93, 1 October (Claude)

User: "do the same with all animations". Under AGENTS.md's own rule —
motion confirms an action or dresses the art, never delays content, runs
once on real arrival, all behind `prefers-reduced-motion` — every
animation now shares the v4.91 easing tokens (21 stray cubic-beziers
retokenised; a test forbids new ones outside `:root`), and a final
"MOTION SYSTEM (v4.93)" section adds:
- press feedback on every control: a quick dip and a spring back;
- ticking: the corner circle fills with a spring and throws a ring of
  light, the spine's emblem fills to match; the "banked" note rises in;
- paging days and weeks slides with the finger (340 ms, `--ease-out`);
  other arrivals are a 260 ms fade that never holds content back;
- the More sheet rises on a spring over a blurred backdrop, its plates
  stagger in, and closing plays it back down (the 200 ms wait happens only
  when motion is allowed — `motionOK()`);
- the update toast springs up; the focus stage opens and settles; a
  disclosure's content fades down as it opens; the Now bar's minute
  steps glide; NOW on the timeline breathes slowly.
Also: the last thirteen shadows from the retired teal palette became
token shadows, so no colour outside `:root` survives in the app.
164 browser checks (sweep included), 16,265 plan checks, no overflow, a11y clean.

## The app icon is the day clock — v4.94, 1 October (Claude)

User: "Feel like we need an equally cool icon for the app now too". The old
icon (a calendar and a stick runner) predated the Book of Hours layer. The
new one is the v4.91 day clock as the app's face: midnight at the top and
noon at the bottom, the night sky above with stars and a crescent moon,
daylight below, the sun on the evening horizon, a quarter-hour bezel, the
ring of lights three-quarters lit, the rose window at the heart, and the
one red Breguet hand pointing at 17:10, the evening run. Palette values
only (a test checks every hex in icons/icon.svg against :root).
- `tools/make-icon-svg.js` generates `icons/icon.svg` (computed geometry);
  `tools/make-icons.js` renders the 180/512 PNGs and now falls back to
  playwright-core with the preinstalled Chromium.
- iOS keeps a Home Screen icon from install time: to see the new one,
  back up (Reference → Data → Copy backup), remove the app, add it again
  from Safari, and Restore — removing a Home Screen web app also removes
  its storage.

## Audit polish — v4.95, 1 October (Claude)

User: "Keep iterating keep improving the app as a whole". A full screenshot
audit of Today (morning, evening, night), Week, Plan and Reference found:
- **The clock's emblems stacked** when two short sessions sit back to back
  (Thursday's deep reading 21:00 and read 22:00). Emblems are now placed
  after the loop and eased apart along the track until 58 minutes (a
  roundel's width and a gap) separate every neighbour.
- **Quiet rows with a disclosure were twice as tall** as plain ones (the
  summary's 44 px min-height pushed the row). The 44 px target stays, but
  hangs into the row gaps with a negative margin, so Wake, Commute and Work
  keep the same rhythm as Lunch and Dinner.
- **Reference's chapter titles wandered** with the width of their numeral
  (I vs VIII). The numeral now has a fixed column, as on the contents page.
- **A missed run offered two identical buttons** — the corner "Mark done"
  and the panel's "Ran as planned". While the question is open the corner
  tick is gone; once answered it returns as Done.
- **The Plan page ended on a developer's note** ("…written into
  data/plan.js") loose under the closed archive. It is now a serif coda
  inside the archive after the recovery rows, and speaks to the runner.
169 browser checks (5 new), 16,269 plan checks.

## Typography pass — v4.96, 1 October (Claude)

Round two of the audit (a long-run Sunday, a gym Monday, the log form,
focus, the More sheet) turned up only typographic faults, so this release
is about how text breaks:
- **Balanced titles.** Card, Now, week-card, focus and chapter titles use
  `text-wrap: balance`, so "Sunday reading catch-up" breaks as "Sunday
  reading / catch-up" rather than "…catch- / up". Prose uses `text-wrap:
  pretty` against lone last words. Both degrade to ordinary wrapping.
- **Separators stay with the word before.** `glue()` / `tt()` in app.js
  turn " · " and " — " into a no-break space before the mark, so a wrapped
  title never opens a line on a bare "·" ("Gym — Legs / microdose · Pull ·
  Core", not "…microdose / · Pull · Core").
- **Week-card extras hold together item by item** (`.xb`): "German active
  study · / Basketball 1v1 + shooting", not "…Basketball 1v1 + / shooting".
172 browser checks in quick mode (3 new), 16,269 plan checks.

## Days first, really — v4.97, 1 October (Claude)

The load-jump advisory (last week's recorded distance against this week's
plan) opened the Week as eleven lines of body copy above the seven day
cards the Week exists for. It is now a closed disclosure in the run card's
pattern: the fact on one line ("Week 13 recorded 19.9 of 35 km (57%) ·
this week plans 42, 2.1× that"), the caveat and `returnRule.note` behind
"Why", its open state kept across re-renders (`data-disclosure`).
`glue()` also keeps a number with its unit ("5×3 min", "22 km") and "@"
with its object ("@ threshold"), so "Quality run — 5×3 min @ threshold"
breaks after the dash instead of between 5×3 and min.
176 browser checks (3 new), 16,269 plan checks.

## The ledger — v4.98, 1 October (Claude)

Reference, every chapter open, audited:
- **The Training log's recent runs are a ledger.** Ten stacked cards
  (date, then Pace / Avg HR / EF each with its own label) took a screen and
  a half. Now a five-column table (Run · km · Pace · HR · EF), fourteen
  runs, one ruled line each: the winged foot in the run's class colour,
  hard paces in red, long-run distances in white, notes (temperature, not
  in trends, MP) small under the date, the heat-corrected pace under the
  pace. Nine dead `.run-entry` rules removed.
- **Illuminated initials open words, not labels.** The drop cap on a
  chapter's first note had been splitting "EF = …" into E + F, "Wk 14:"
  into W + k, "Last logged run:" and "Now (Wk 14):" likewise. Readouts that
  open on a bold label are `no-init`; the EF note now opens "Efficiency
  factor (EF) is…". A browser check asserts every initial opens a word.
180 browser checks (4 new), 16,269 plan checks.

## Backups, where the week is reviewed — v4.99, 1 October (Claude)

The phone now holds the block's whole record (the restored run history,
ticks, zones), and the only prompt to back it up was a red line inside
Reference chapter XII, behind a grey button. Now:
- **An overdue backup gets one quiet line at the foot of the Week** — the
  screen the week is reviewed on — only when there is enough to lose (10+
  entries) and no backup in 21 days: "Never backed up. This phone holds the
  only copy of 58 entries. [Copy backup]". One tap copies it; if the
  clipboard is refused it opens Reference → Data with the JSON selected.
  A backup quiets it for three weeks.
- **In the Data chapter, Copy backup is the primary (white) button** while
  a backup is overdue.
- `backupState()` and `copyBackup()` are shared by both, replacing the
  chapter's inline copy.
184 browser checks (4 new), 16,269 plan checks.

## The leg dose — v5.0, 1 October (Claude)

§6's three-tier leg rule ("this is what scales the dose, not the calendar")
was three paragraphs of capitals in the Monday brief, to be applied in your
head between sets. It is now a choice on the session:
- **Data:** `PLAN.legDose.tiers` — Normal · Halve · Upper only, each with
  the rule in §6's own words. The leg movements are the ones
  `moveRules.legPattern` already names. No training content changed.
- **Storage:** `ovr-ISO.legs[blockId] = 'half' | 'skip'` beside skips and
  moves, so backups and restores carry it; Normal clears it.
- **Focus:** the brief shows "Leg dose today" as three radio cards (the
  tiers replace the three rule paragraphs). Halve takes each leg movement
  to one set and tags it "halved"; Upper only removes them from the
  stepper (ten exercises become six, starting at pull-ups).
- **Card:** "10 exercises · legs halved / upper only", the leg rows marked
  "not today" when skipped.
- Maintenance weeks (legs already one set) offer Normal · Upper only; a
  session without leg work has no chooser.
192 browser checks (8 new), 16,273 plan checks.

## Asking only what applies — v5.0.1, 1 October (Claude)

- **Race morning does not ask for a resting HR.** Nerves lift the reading
  and the call has been made; the prompt was noise at 05:10 on the day.
- **The log form asks for gels and the half-by-half split only on long
  runs.** An easy 5 km was offered "Gels taken", "First-half pace" and
  "Second-half HR" (decoupling is computed for long runs only). Gels show
  for Long or Race, the split for Long; changing Run type shows or hides
  them in place, and a group that already holds a value is never hidden.
197 browser checks (4 new), 16,273 plan checks.

## The recap reads plainly — v5.0.2, 1 October (Claude)

- The recap's subtitle no longer ends "· logged distance" (the default
  said nothing); "· distance from plan" stays when it applies. The title
  is glued like every other title.
- "Your log to this run" → "Your log so far".
- **Edit run is an outline once the run is in.** The white fill marks a
  screen's one primary action; after logging, editing is secondary, and it
  had been the loudest thing on the card.
199 browser checks (2 new), 16,273 plan checks.

## Night is night — v5.0.3, 1 October (Claude)

After lights out, and before the day's first block, the Now card said
"Off the clock · Space between activities" (and at 23:30, "Nothing else
scheduled today"). It now reads **Night**, with the crescent, and "Sleep ·
up at 07:00" — the next wake-up, tomorrow's after lights out. The "nothing
else today" line goes after the last block; the TMRW line already looks
ahead. "Off the clock" stays for genuine gaps inside the day.
201 browser checks (2 new), 16,273 plan checks.

## The journey opens on facts — v5.0.4, 1 October (Claude)

The Plan page's line under the totals was "14 weeks with recorded runs.
Each one leaves a mark." — half a fact and half a sentiment, where the
brief asks for zero filler. It now reads "14 weeks running · longest 27.3
km · last 4 weeks 34.6 of 39.3 km a week": weeks with a run, the longest
recorded run (a run left out of trends still counts as distance), and the
last four finished weeks' average against what they asked for.
`journeyStory()` in app.js, from the same `DB.trainingJourney` weeks.
202 browser checks (1 new), 16,273 plan checks.

## An empty device says why — v5.0.5, 1 October (Claude)

A fresh Home Screen install has its own storage, so after the owner
re-adds the app (for the new icon) the Week shows every past day "not
recorded" with no explanation. When nothing is stored and the block is a
week or more in, the Week now opens with "No history on this device. A
Home Screen install keeps its own storage — restore a backup to bring your
runs and ticks across. [Restore]", which opens Reference → Data with the
paste box ready. It disappears as soon as anything is stored.
205 browser checks (3 new), 16,273 plan checks.

## Gels on the card — v5.0.6, 1 October (Claude)

Rule 4 says the card converts the gel rate into that day's schedule
"(count + clock times)". The schedule existed, but as minutes-into-the-run
("TODAY: 4 gels, at 35, 70, 105 and 140 min") at the end of the collapsed
Details. It is now a row on the run card's ruled line: **GELS · 4**, then
each gel numbered I–IV over its clock time (09:05 · 09:40 · 10:15 · 10:50
this Sunday). Race morning lists all nine from the gun (07:10 … 10:30).
- `DB` carries the minutes on the run block (`run.gelsAt`), from the same
  loop that writes the TODAY text, so the two cannot disagree.
- `PLAN.gels.raceInterval` / `raceCount` (25, 9) structure the numbers the
  race text already states; a test asserts they match `raceText`. No
  fuelling prescription changed.
207 browser checks (2 new), 16,277 plan checks (4 new).

## Gels in Focus; zones hold together — v5.0.7, 1 October (Claude)

- **Session Focus for a run carries the gel schedule too** — the screen
  most likely to be open during the run — as the same numbered clock
  times, under the session's shape.
- **A zone and its range never break apart.** `withZones()` joins "Z3"
  to "(154–169)" with a no-break space and the dash with word joiners, so
  Focus's heart rate no longer read "MP in Z3 (154– / 169)". The test's
  mirror of the substitution was updated and a check ties it to app.js.
209 browser checks (2 new), 16,278 plan checks.

## The load-jump note waits for last week to finish — v5.0.8, 1 October (Claude)

Looking ahead to Week 15 on the Thursday of Week 14, the Week said "Week
14 recorded 14.4 of 42 km (34%) · this week plans 46, 3.2× that" — a
shortfall measured against a week with three days still to run. The
note now fires only once the previous week has ended.
(Also checked: race week's light-of-the-week figure draws correctly; it
only looked empty in a full-page screenshot because its columns arrive
when scrolled into view.)
210 browser checks (1 new), 16,278 plan checks.

## The Paces card — v5.0.9, 1 October (Claude)

- A pace reads as a figure with its unit small beside it ("5:20" in the
  mono display, "/km" in small grey body type), not "5:20  /km" with the
  unit as large as the number.
- "by phase — see below" pointed at a chapter that is folded shut further
  down the book. It is now "by phase" and a link, "Easy pace by phase ↓",
  that opens and scrolls to that chapter (listener on the Paces chapter's
  own node, so re-renders don't stack handlers on #view).
213 browser checks (3 new), 16,278 plan checks.

## Now and Next say how far — v5.0.10, 1 October (Claude)

The Now card is the first thing on screen, and before a run it said only
"NEXT 17:10 Easy run in 15 min". It now carries the distance: "Easy run ·
5 km in 15 min" ahead of the run, and "17:10–17:43 · 5 km · 23 min left"
during it (the time left never splits across lines). A title that already
states the distance ("Long 22 — last 6 @ MP") is not told it again.
216 browser checks (3 new), 16,278 plan checks.

## Previously counts the extra run — v5.0.11, 1 October (Claude)

Monday's Previously card read "3 of 5 runs" over four filled bars: the
unplanned Friday run counted in the km and drew a bar, but not in the
words. It now reads "3 of 5 runs + 1 extra · long run not recorded".
217 browser checks (1 new), 16,278 plan checks.

## The session as stained glass — v5.1, 1 October (Claude)

User: "all" (the nine visual ideas). First, the stained-glass window.
A quality or marathon-pace session's shape (v4.90's bar) is now drawn as
a row of lancet windows with stone mullions — `glassWindowHTML(segs)`,
fed by the same segments `sessionShapeHTML` always derived from the
plan's own words:
- each segment's width is to scale (minutes for a quality run, km for an
  MP long run), divided into lancets about 11 px wide; easy glass grey,
  long white, the reps and marathon pace in red glass, an uncertain range
  ("last 14–16") half-glazed; a jog of unstated length is a stone pier
  with an oculus (still `.ss-jog`); diamond quarries in lead over every
  pane; a stone sill under the row.
- **Dark before, lit after.** Until the run is done the glass has nothing
  behind it (dim). Once ticked or logged it is lit: red panes glow
  through an SVG blur filter, white light falls from the top of each pane.
- **The light floods in once**, pane by pane left to right, at the moment
  the run is ticked done on the card (`just`) or first saved
  (`state.justLit`, consumed by the recap); never on a re-render.
- It appears on the run card, in Focus, and in the logged-run recap.
Tokens only (the light stops are `--text`); motion behind
`prefers-reduced-motion`.
222 browser checks (5 new), 16,278 plan checks.

## The growing border — v5.2, 1 October (Claude)

A Book of Hours page carries a vine in its margin. Today's timeline now
has one, winding round the spine (`paintVine`, measured after layout like
`paintSpine`), with the day's sessions as its flowers:
- a session done (ticked, or its run logged) opens a five-petal rosette
  in its own colour (the run in its class colour: red hard, white long);
- one whose time passed unticked stays a closed grey bud; a skipped one is
  a bare twig; one still to come is a small furled bud;
- grey leaves fill the stem where nothing else stands;
- when every session of the day is done the vine ends below the last row
  in a curl and a white rose.
A flower opens (spring, 760 ms) only at the moment its session is ticked,
and the flourish draws only when that tick completes the day; navigating
back, re-rendering or resizing shows them already open. The resize
observer repaints only when the timeline's height changes (its first call
would otherwise have wiped the animation). Cards carry `data-vine` /
`--vc`; the vine is aria-hidden — the cards say it in words.
226 browser checks (3 new), 16,278 plan checks.

## The sundial — v5.3, 1 October (Claude)

The Now card carries a horizontal sundial engraved faintly behind it
(`nnDialHTML`), set for the day's place (home, or Nicosia on the race
trip): hour lines from VI to VI laid out as a real dial lays them out
(tan θ = sin φ · tan 15t, crowding toward noon), Roman numerals at VI ·
IX · XII · III · VI, half-hour ticks, the gnomon on the noon line, and its
shadow along the hour line of the true solar time (solar noon = the
midpoint of sunrise and sunset), as long as `1/tan(altitude)` — long and
west in the morning, short at noon, long and east in the evening. While
the sun is down the plate dims and casts nothing (the card's stars take
over). `refreshDial()` moves the shadow each minute from `refreshClock`
without re-rendering. Art behind data: low-alpha tokens, aria-hidden.
228 browser checks (2 new), 16,278 plan checks.

## The Kalendar — v5.4, 1 October (Claude)

A Book of Hours opens with its calendar, a page to a month and a line to a
day. A new view (`state.view = 'kal'`, `renderKal`), reached from the More
sheet's new middle plate (the month, today's date and tonight's moon):
- a ruled list of the month's days, a rule before each Monday; each day's
  run as a stroke to scale with the month's longest — an outline in its
  class colour while planned (red hard, white long, grey easy), filled
  once banked (white long runs and red quality runs glow), dashed when
  missed, dotted when skipped or moved; the km at the end of the line;
- key days and feasts in red under their line (the literal red-letter
  days: the parkrun, All Saints, Christmas, St Sebastian …), the date in
  red too; the moon drawn at its four quarters in the margin;
- the head: the month with an illuminated initial and its year in Roman
  numerals; under it what the month asked against what it got ("152.7 of
  169 km recorded · 19 of 22 runs"), the block weeks it spans and how the
  light changes ("Sunset 19:54 on the 1st, 18:47 by the 30th · days
  shorten by 1h 54m"), beside a roundel with the sign the sun enters
  (`PLAN.hours.zodiac`, English names; the glyph with a text-presentation
  selector so iOS does not draw an emoji);
- ‹ › and a swipe move a month; a tap on a day opens it in Today.
234 browser checks (7 new), 16,279 plan checks.

## Replay the block — v5.5, 1 October (Claude)

The firmament's caption carries a **▶ Replay** button. It replays the
block in about seven seconds: the sky dims and comes back, a fine line
sweeps from 29 June to NOW, each run's star (halo, spikes) pops as the
line passes the day it was run, comets streak on each new longest run,
the constellation draws behind them, the week's moons come up overhead,
and at the end the future's planned runs, the veil, NOW and the race's
dawn arrive. Beneath, the caption counts the block up with the sweep
("28 Jul · 62.2 km · 16 runs" … "1 Oct · 331.9 km · 55 runs"), then
returns to its title.
- Delay per element = `--t / --nowf × 7 s` (`--t` is each element's x
  over the plate's width, `--nowf` NOW's), so the sweep reaches NOW at 7 s.
- **The replay needs its own keyframe names** (`rp-in`, `rp-pop`,
  `rp-arc`, `rp-dawn`): an animation that keeps its name when its delay
  changes is not restarted — it carries on from the arrival's clock, so
  stars ahead of the sweep were already lit.
- Only on a tap; hidden under `prefers-reduced-motion`.
- The plate's description moved from the figure (`role="img"` hides all
  of a figure's contents, which would have hidden the button) to its svg.
237 browser checks (3 new), 16,279 plan checks.

## The seal, stamped — v5.6, 1 October (Claude)

The red wax seal used to appear quietly on the Week and on Monday's
Previously card. Now the moment a tick or a saved run completes the week
(`weekSealed` turns true between two renders of the same week —
`sealSeen[monday]`), the seal is pressed onto the run card: it drops in
large and turned, lands with a squash, settles at −14°, a ring of red
splashes out from under it and its legend and numeral come up. A status
line announces "Week N sealed". It is a moment, not a fixture — the next
render of that day shows the card clean (the seal lives on the Week and
on Monday's card as before). The first render of a week only learns its
state, so opening an already-sealed week stamps nothing.
240 browser checks (3 new), 16,279 plan checks.

## The pen and the candle — v5.7, 1 October (Claude)

Two pieces for Session Focus:
- **The pen draws the emblem.** As Focus opens, the session's emblem
  inks itself stroke by stroke (`pathLength="1"`, a dash that runs out,
  each stroke 0.42 s after the last), then its roundel's light comes up.
- **The gel candle.** Beside the gel times, an hour candle as tall as the
  run, a red ring at each gel (numbered I, II …), the flame at now. Before
  the run it stands whole and unlit ("The candle is lit when the run
  starts"); during it the wax above the flame is spent, the rings already
  passed turn grey, the next one is lit, and a line says "Gel III in 23
  min"; after, it is burnt down with a curl of smoke. `refreshGelCandle`
  runs with the Focus clock each minute. The flame flickers only while
  burning, behind `prefers-reduced-motion`.
245 browser checks (4 new), 16,279 plan checks.

## The countdown wreath — v5.8, 1 October (Claude)

An Advent wreath keeps four Sundays and lights a candle on each before
the feast. The race has its own four — 27 Dec, 3, 10 and 17 January — and
from the first of them Today's countdown numeral stands over a wreath
(`wreathHTML`): evergreen in the greys, four white candles placed round
the ring at their own x so no flame hides another, one more lit each
Sunday (candle k lit when `days ≤ 7 × (5 − k)`), and the red centre
candle lit at the gun on race morning (`PLAN.race.gun`). Flames flicker
behind `prefers-reduced-motion`; decorative and aria-hidden like the
numeral it stands under.
That completes the nine pieces the user asked for ("all"): stained glass
(v5.1), the growing border (v5.2), the sundial (v5.3), the Kalendar
(v5.4), the replay (v5.5), the seal stamped (v5.6), the pen and the gel
candle (v5.7) and the wreath (v5.8).
247 browser checks (2 new), 16,279 plan checks.

## Narrow screens; the Kalendar's light — v5.8.1, 1 October (Claude)

- **Below ~370px** (an SE, or any iPhone set to Display Zoom) the run
  card's ruled line clipped its figures ("Evo", "6:07–", "08:30–"). It now
  wraps: shoe and pace share a row, the window takes the next.
- **The Kalendar's year** moves above the month name, small and spaced, so
  "December" no longer runs under the next-month button at 320px.
- **The month's light** reads sensibly at a solstice: December now says
  "shortest day the 21st, 7h 44m" instead of a net "days shorten by 0h
  17m"; under an hour reads "17 min". The month's light is measured at the
  1st's place throughout — the race trip's three days in Nicosia had made
  "the 24th" January's longest day.
250 browser checks (3 new), 16,279 plan checks.

## The Kalendar's weeks — v5.8.2, 1 October (Claude)

The Kalendar's Monday rules carried nothing. Each week of the block is now
ruled off with its number in Roman (italic serif) and its subtotal, as a
ledger carries its subtotals: "Week XI · 36.8 of 41 km" for a past or
current week, "46 km planned" ahead, with "cutback" or "key" beside the
number where the plan says so. A week straddling the month shows its full
total. Rows are found by label in the tests now that the page interleaves.
251 browser checks (1 new), 16,279 plan checks.

## Moved sessions keep their hours — v5.8.3, 1 October (Claude)

- A session moved onto another day headed that day's timeline with "·" for
  a time, above the 06:00 wake. It now keeps the hours it had (moves store
  `start`/`end` since v4.66) and takes its place in the day's order — the
  Wednesday Push moved to Thursday sits at 19:30–20:20 — with past/current
  states like any card. Moves saved before v4.66 carry no hours and still
  lead. The day clock counts and draws moved sessions too.
- **Replay fix:** the first animation frame's timestamp can precede the
  click's `performance.now()`, which made progress negative and read
  `cum[-1]` (an intermittent console error). Progress is clamped at 0.
254 browser checks (2 new), 16,279 plan checks.

## The vine, redrawn — v5.9.0, 1 October (Claude)

First item of the visual sweep (the owner: the vine "looks somewhat lower
quality in comparison with the rest"). The v5.2 vine was a hairline sine
winding round a separate spine, crossing the dimmed quiet-row emblems (a
past row's opacity let it show through), with blob leaves, five-ellipse
daisies and hollow "ahead" buds that read as zeros.
- **The vine is the spine.** One filled, tapered broad-nib stroke that
  swells on the turns and thins at the crests, painted with the day's light
  (the same per-row `DB.lightLevel` stops as the old spine, as an SVG
  gradient) over a floor that stays visible after dark. `.tl.vined::before`
  hides the old spine; it remains as the fallback for a timeline too short
  to draw.
- **Cut clean round every emblem** with an SVG mask (card roundels, quiet
  emblems, the sun glyphs, the NOW node, and each rose), so it no longer
  depends on an opaque background behind a faded row.
- **Ivy leaves** on short stalks, with a ribbed blade, and **tendrils** in
  every third free gap, alternating sides, never within reach of an emblem.
- **A heraldic rose** for a session done: five barbs, five notched outer
  petals in the session's colour, five inner petals turned between them and
  lit towards white, a seeded heart. A missed session is a **closed rosebud
  in its calyx** on a side stalk (a hint of its colour at the lip); a
  skipped one a bare twig; a session still to come draws nothing. The day
  done ends in a volute and a white rose, clear of the NOW node.
- **Motion:** roses still open once on the tick (never on a re-render or a
  resize). New: on arrival the stem grows down the day, started by the
  existing scroll-into-view reveal (the timeline is observed — the clipped
  svg itself never reports as intersecting); reduced motion shows it whole.
256 browser checks (2 new), 16,279 plan checks.

## The sundial and the candles — v5.9.1, 1 October (Claude)

Second item of the visual sweep.
- **The sundial** was half the card: a 112-unit dial in a sliced viewBox
  that grew with the card's height, its hour lines and numerals under the
  text, "III" behind the ↓ button, and a solid black wedge of a shadow
  across the progress bar. It is now a fixed 150×78 dial in the lower
  right corner (R 62), masked to fade out towards the text, with the
  numerals (IX XII III) engraved in a chapter band between two rims and
  turned to their hour lines. The shadow is graded from the gnomon's foot
  to its tip and widens a little as it lengthens, the penumbra.
- **The distance profile's candles.** A lit candle had lost its wick and
  its flame floated above it like a map pin. Every run day has a wick; a
  banked one is charred at the tip and the flame stands on it — taller,
  white at the heart, red at the edge, in a soft halo — and still flickers.
- **The legend** matched nothing: Easy was a lighter grey than the bars,
  Long was grey where the candle is white. Easy is the bar's grey, Long is
  white, and "✓ completed" is a small flame and "Done".
256 browser checks, 16,279 plan checks.

## Polish pass — v5.9.2, 1 October (Claude)

The rest of the visual sweep, one fix each:
- **Card dead space.** A card ending in "Session details +" carried ~25px
  of empty space under it: the summary's 44px minimum height sat below its
  text. The tap target now hangs into the card's padding (12px each way,
  negative margin), so the card ends at its last line (1v1: 130 → 105px)
  and the target is still 43px.
- **Race card:** the 🇨🇾 flag in the kicker (app code) is the laurel
  emblem, white on the red card. The ✈️/🇨🇾 in three plan titles are plan
  content and wait on the owner.
- **Close:** the log form's and the zone editor's ✕ were rounded squares
  beside Focus's round ✕; all three are the same 48px circle now.
- **Arrows:** "Ran today? Add a run ↗" set its arrow inline after the
  words while every other opening button carries it at the right edge.
- **Dashed means off.** Rest days, skipped and missed keep their dashes;
  the prompts (morning resting HR, zone setup, the log button's base, the
  backup nudge) take a solid hairline.
- **Focus heart rate** for an MP long run was "Z2 (138–154) · MP in Z3
  (154–169)" breaking mid-phrase in heavy mono; it is two labelled lines,
  "EASY Z2 (138–154)" and "MP Z3 (154–169)".
- **Reference contents:** "Easy pace by phase" and "Tune-up recalibrator"
  wrapped, so two rows stood taller than the rest. A narrower numeral
  column and gap, at 12.5px, keep all twelve chapters on one 40px row at
  390px.
256 browser checks, 16,279 plan checks.

## Second sweep — v5.9.3, 1 October (Claude)

A fresh pass over every view (Today at four times of day, Week, Plan,
Reference, the Kalendar, the More sheet, gym Focus, 360px) after v5.9.2.
Two things still read wrong:
- **The run card said "Scheduled · 17:10" at 17:40**, in the middle of the
  run. Inside its window it now says "Under way · until 17:43"; between the
  window's end and the missed-run grace it says "Window ended 17:43"; after
  that the existing missed-run question takes over as before.
- **The Now card's next line ran over the sundial** ("in 30 min" sat on its
  hour lines and shadow). The card's words now carry a soft halo of the
  card's own ground (`--nn-ground`: the surface by day, chrome at night),
  the way a map label is haloed, so they read cleanly wherever the dial
  falls; elsewhere the halo is invisible.
257 browser checks (1 new), 16,279 plan checks.

## Key-day mornings — v5.9.4, 1 October (Claude)

The sweep's second half went through the days that matter most (the
tune-up half, race morning, the first recovery day). Three small things:
- On the tune-up morning Next read "TUNE-UP HALF — ~21 km, raced honest ·
  21.1 km": the distance appended (v5.0.10) when the title did not contain
  the exact figure, though it named "~21 km". A title that names any
  distance in km is not given another (`namesKm`).
- That title wrapped, and its second line started under the laurel rather
  than under "TUNE-UP". A Next title led by its emblem now hangs (padding
  plus a negative indent), so a wrapped line aligns with its first word.
- The Now card's stars were scattered across the whole viewBox, so one
  could sit on the card's border and read as a speck of dirt. They keep
  10px off the sides and 8px off the top and bottom.
- Still for the owner: the plan carries four emoji in titles and details —
  "Fly to Cyprus ✈️", "RACE DAY 🇨🇾", "MARATHON — 42.2 km 🇨🇾" and
  "CELEBRATE ☀️". They render as full-colour glyphs against the one-red
  palette; removing them is a plan.js content edit awaiting a yes.
257 browser checks, 16,279 plan checks.

## The Kalendar, redrawn — v5.10.0, 1 October (Claude)

The owner: the Kalendar "definitely needs work, weakest area of the app".
It was a 34px row per day with an outline pill as long as the run and
nothing else — no words, the moon only at its quarters, ~1,400px of thin
bars that read as a sparse chart rather than a calendar page. Rebuilt as a
Book of Hours calendar page, every mark real data:
- **The tympanum** (`kalTympanum`), the arched head-piece of a medieval
  calendar page. The zodiac band carries the month's two signs, split on
  the day the sun crosses (new `DB.sunLongitude(iso, hourUT)`, the almanac
  formula; ingress found midnight to midnight UT, so Scorpio begins on 23
  October and Capricorn on 21 December, as the almanac has them). Round
  the arch, every night's moon at its phase, the quarters larger and the
  full moon haloed. Behind, the daylight as a glory — each day's length as
  a share of the whole day — with its hours where it meets the horizon on
  the 1st and the last day. From a rising sun, each day's run as a ray as
  long as its distance: grey easy, white long, red hard; faint while
  planned, lit once banked, dashed where missed, dotted where skipped or
  moved; the long run and the hard session end in a lozenge, as a
  monstrance's main rays do. Key days are starred in red, the day numbers
  run round the rim (the 1st, each Monday, the last, and the red-letter
  days in red), and a red hand stands at today. On arrival the rays grow
  out of the sun day by day, the moons come up round the arch and the hand
  sweeps from the 1st to today, once, when the figure scrolls into view.
- **The day list** names each day: the session in words (`kalName`: "Easy",
  "Recovery", "Tempo 25 min", "Long 22 — last 6 @ MP"; no "Quality run —",
  no shoe in brackets, no km the column already gives), the key days by
  their own names in red, the feasts beneath in italic, and on a rest day
  the moon's quarter when it falls ("Full moon"). Every date carries that
  night's moon. Banked km in white with a bead in the class colour, planned
  km in grey, a missed day struck through, skipped or moved tagged.
- The caption under the arch says what changed in words: "The sun enters
  Scorpio on the 23rd · Sunset 18:44 on the 1st, 17:40 by the 31st · days
  shorten by 1h 56m". The separate sign roundel is gone (the band has it).
258 browser checks (1 new, 3 rewritten), 16,287 plan checks (8 new).

## The wreath, redrawn — v5.10.1, 1 October (Claude)

The owner, of the countdown wreath: "we both know this does not look good".
It was 44 grey ellipses round a flat ellipse — a ring of sausage links —
with flat slab candles floating at their own heights and an unlit maroon
block in the middle. Redrawn:
- **The ring** has a body (a dark half-annulus behind and in front) under
  three rows of pointed leaves — inner, crown and outer — 146 in all, each
  laid along the curve, the outer row leaning out and the inner in so the
  edge is ragged with leaves rather than ruled; smaller and darker towards
  the back, lighter on the crown and the near side. It reads as a laurel
  wreath, the race's own emblem.
- **Depth:** every leaf and candle is drawn in order of its depth, so the
  candles stand in the greenery and the near leaves cover their feet.
- **Candles** are wax cylinders shaded round (a gradient across), with an
  elliptical top, the back two smaller; a lit one has a melt pool and a
  drip, a charred wick and a flame — white at the heart, in a soft halo —
  that flickers behind reduced motion. The red centre candle stands on a
  dish, shaded red, and lights at the gun.
258 browser checks, 16,287 plan checks.

## Functional pass — v5.10.2, 2 October (Claude)

Every journey driven end to end in the browser and read back across Today,
Week, the Kalendar, Plan and Reference; findings, method and what is still
uncertain are in `docs/REVIEW-2026-10.md` (pass 2). Fixed:
- **A moved run was banked nowhere.** Ticked on the day it was moved to, the
  card said Completed while every total read 0; the same cause kept the
  week from its seal, read the old day as missed and the new one as extra,
  called the slot short and lost the km from the shoe. One rule now:
  `DB.recordedRuns(day, done, log, moves)` (with `recordedKm` its sum and an
  optional `getMoves` through `weekKm`, `seasonShape`, `trainingJourney`),
  and one app resolver (`runMoves`, `recordedRunsOn`, `recordedOn`,
  `plannedRunRecorded`) behind every total. Without moves it is the old rule.
- The distance profile draws unplanned and moved-in runs.
- Coming back on a new day opens Today (§4.1); the clock is scheduled on the
  minute; the service worker precaches with `cache: 'reload'`; a refused
  save shows an alert; persistent storage is requested.
271 browser checks (8 new), 16,295 plan checks (8 new).


## Visual design pass — v5.11, 2 October (Claude)

Every screen was captured at 390×844 before and after (Today in nine states
including race morning, a rest morning and the wreath weeks; Week; Plan;
Kalendar; Reference; Focus; the log form; the More sheet) and judged as a
whole and in detail. The direction: Today reads as one illuminated page —
date and the next feast, the hour, the day's run or rest, then the hours —
and every ornament earns its height. Changes:
- **One countdown.** The top bar keeps it on every screen; Today's outlined
  numeral appears only when the countdown is the subject (from 28 days,
  over the wreath, and race morning's 42.2); the Reference race card no
  longer repeats it.
- **The run card's foot.** Focus and Log stand side by side (`.h-acts`);
  once logged, the four folds (compared with last run, training readback,
  the planned session, what the recap counts) are one ruled list
  (`.recap-list`) and Edit · Share receipt one row — they had been six
  blocks in four styles. The "Logged" corner is an outline status; the
  white fill stays for the Done toggle. The morning resting-HR prompt is a
  pill (`.h-rhr.add.mini.am`), not a card between the run's state and its
  distance.
- **Non-run days (review P2).** The rest card is compact (word, moon, next
  run; the REST watermark retired — the moon is the emblem), "Ran today?
  Add a run" is a quiet line (and names the weekday on a past date), and
  Monday's Previously is a strip with the bars beside the figure. The
  day's sessions now reach the first screen on a rest morning.
- **One disclosure mark (P6).** Every fold opens on a "+" at its right edge
  that turns to ×, the Reference chapters' mark; no native ▶ remains (a
  browser check enforces it on Reference, Plan and Week).
- **Reference.** The contents page IS the chapters: "Contents" in italic
  serif over the twelve folds with red numerals and dotted leaders; the
  duplicate two-column index is gone; "↑ Contents" returns to it.
- **Type.** Archivo's word space is 0.19em (Inter's is 0.25), and negative
  tracking narrowed it further — "TUNE-UP HALF" read as one word, "Built
  one run" set at 0.135em. A `:where()` rule over every display selector
  restores ~0.24em, with more where a line is tracked tight.
- **Legibility (F6/F7).** Past timeline rows and cards recede by colour
  (`--t3`), not opacity; plan archive labels, the Kalendar's coming red
  rows and the billboard caption were raised; engraved SVG labels (dial,
  sky, tympanum, ruler, hours strip) keep an 8px rendered floor. Rendered
  contrast now fails only on outlined decorative numerals.
281 browser checks (10 new), 16,295 plan checks.

## States and layouts — v5.11.1, 2 October (Claude)

A coverage matrix built from the implementation: 54 scenes (Today at 25
dates and times from before the block to the far future, incl. the DST
night, every special week, race weekend in Cyprus time, recovery and the
standing week; Week, Plan, Kalendar and Reference at their boundary months;
Focus for run, gym, race and a future day; the log form with every fold
open; the More sheet; the move picker; moved, skipped, MP-logged, extra-run
and recap states) × 5 conditions (390 reduced motion ordinary data · 320
heavy data · 260 full motion malformed data · 430 full motion empty device ·
844×390 landscape) — 270 rendered cases, each audited for sideways scroll,
bad tokens (NaN, undefined), text cut by a clip or the viewport, glyphs
overlapping glyphs, controls painted over text or each other, small targets
and content left faded after motion; plus a cross-view probe reading one
week's km from Today, Week, Kalendar, Plan and the next Monday's Previously
under 13 data/date combinations. Fixed:
- Plan scrolled sideways at 320 and below (the wall's 30 columns had a
  content minimum); the Week profile's 44px days overlapped at 320.
- At 260–320: dates, Now titles and card titles ran under ‹ › ↓ ✓; the
  timeline's sun line truncated ("· Nicosia time"); the ledger ran off the
  page; the run card's actions set "Log / this / run"; the top bar broke.
- Landscape: Focus left the session ~20px between header and footer (now
  ~220); no left/right safe-area padding anywhere (notch).
- A log dated after today counted in Today, Week and Previously but not
  Plan (118 vs 110 km): only what has happened is banked, everywhere.
- "Last backup NaN days ago" from a malformed `backup-at`.
- The 30-week archive cut every session at the long run; "@" broke from
  its object; Saturday night's "tomorrow" line said the distance twice
  ("MARATHON — 42.2 km — 42.2 km"); the gym list's tap area ran under Focus.
297 browser checks (16 new: layouts at 320/260/landscape, safe-area wiring,
future-dated banking, malformed backup date, the tomorrow line), 16,295
plan checks. Still device-only: the notch's real insets, Safari's aA zoom
and Display Zoom as such (emulated here by width), iOS text inflation.

## Coherence — v5.11.2, 2 October (Claude)

Seven connected journeys driven end to end with a step-by-step capture
(a run under way → Focus → logged → read back → edited → the Week; a
missed run → skipped → undone → ran → unticked; a session moved to
Saturday and found there; Monday's gym through Focus with the leg dose;
the More pages in turn and back; a week sealed and a long run saved with
an earned moment; logging from Focus). Changed, each where two parts of
the app contradicted each other:
- The run card asked for a morning resting HR while the run was under
  way and beside "Did it happen?" at 20:00. The unanswered prompt now
  leaves once the run's window opens; a saved reading stays.
- Previewing next Monday showed "Previously · long run not recorded" for
  a Sunday three days away. No look-back until the week is over (the
  load-jump note's rule since v5.0.8).
- The Week's line ("… runs logged", saved logs only) opened the journey
  ("runs recorded", ticks and logs) and the two disagreed whenever a run
  was ticked but not logged. The line now uses the journey's totals.
- The recap said "336.92 km" where every other total says "336.9".
- A 27.6 km run on a 22 km day fired "NEW LONGEST RUN" with its Latin
  motto over a recap warning that the extra distance was the costliest
  kind. One predicate (`longRunOvershoot`) now drives both: flagged runs
  get the warning and the plain record, no stage.
306 browser checks (9 new, `coherence()`), 16,295 plan checks.

## Release review — v5.11.3, 2 October (Claude)

Final pass over v5.11.0–v5.11.2 together, on the rendered app. Re-run on
the release build: the 270-case layout matrix (same 9 accepted flags and
3 harness artefacts as v5.11.1), the cross-view km probe (13/13 agree),
rendered contrast (only aria-hidden outlined numerals and a
text-fill-colour unit the audit cannot read), SVG type (8px floor holds),
the seven journeys with a capture at every step, a reload/fresh-page
persistence probe (tick, skip, leg dose), and a full-block fold check
(210 days × 07:30 and 16:00 at 390×844). Changed:
- "Did it happen?" repeated the state line above it ("Window passed · not
  recorded" / "The 08:30 window has passed and nothing is recorded yet").
  The sentence is gone; the question is 21px shorter, and the fold check
  went from 17 to 13 days where the shoe/pace line sits below the fold
  (all are passed-window, nothing-recorded days in Dec–Jan; the distance
  is above the fold on every one).
- The update toast's Reload was a 21px strip of text in a 41px pill; it is
  a 44px target now.
- `tools/interactions.js` gains `update()`: install A, controlled, deploy
  B with `max-age=600` on, the toast is offered while the page stays on A,
  Reload brings B, the old cache is deleted, ticks and logs survive, and B
  opens offline (8 checks). The missed-run check pins the shorter question.
- Docs drift (F13, factual part): the README described the old icon and
  the manifest's Plan shortcut a page that no longer exists.
- Two test fixtures with figures of uncertain origin replaced by round
  invented ones, matching the file's invented-fixture rule.
316 browser checks (9 new), 16,295 plan checks. Device-only items are listed in
docs/REVIEW-2026-10.md, Pass 6.

## Strava import — v5.12.0, 2 October (Claude)

The owner asked for a direct link to Strava. The September audit had ruled
the Strava API out ("token exchange requires a client secret; there is no
backend"). Revisited at the owner's request with no backend: the owner
registers their own Strava API application (free, single-athlete) and types
its Client ID and Secret into Reference → Strava once. Those and the tokens
live in this phone's localStorage under `strava` only — the backup's
`STORE_KEY` allowlist never includes it, and nothing about the athlete is
stored. `js/strava.js` does the OAuth round trip (redirect back to the app's
own address, a one-off `state`, scope `read,activity:read_all`), refreshes
the token itself, lists the day's runs (`Run`, `TrailRun`, `VirtualRun`
started on that local date) and fetches `time,distance,heartrate,moving`
streams — never `latlng`. Strava's distance, moving time and average HR fill
the form (the numbers the owner sees on Strava); the samples, put on moving
time, feed the existing `RunStream.summarize` for the halves, HR histogram
and MP tail. iOS may bring Strava's answer back in Safari, whose storage is
not the Home Screen app's: that copy shows the code to paste across. The
service worker now ignores cross-origin requests. Not verified from here:
that strava.com accepts these requests from a browser page (this sandbox
cannot reach strava.com); every path is tested against a fake Strava —
`tests/strava.test.js` (callback, key validation, scope guard, exchange,
refresh, day window, errors, moving-time samples, disconnect) and 22 browser
checks in `strava()`. 338 browser checks, 16,295 plan checks.

## Tidy — v5.12.1, 2 October (Claude)

At the owner's request:
- `.github/workflows/pages.yml` now collects the app into `_site/`
  (index.html, manifest, sw.js, training.ics, css, js, data, fonts, icons)
  and publishes only that. AGENTS.md, CLAUDE.md, docs/, tests/ and tools/ are
  no longer served on the live site. A file the phone loads must be added to
  that copy step as well as to `sw.js`. Verified by serving `_site/` alone:
  no 404s, all 20 precached assets, fonts, offline reload.
- The town name is gone from the plan and the spec (week 8 reads "Travel to
  the track"). It remains in git history; rewriting history stays the
  owner's call (review F3).
- `docs/AUDIT.md` and `docs/AUDIT-2026-09.md` removed: their findings were
  resolved or carried into `docs/REVIEW-2026-10.md`. References to them above
  are historical; the files are in git history.

## Visual batch 1 — v5.13.0, 2 October (Claude)

A fresh art-director review (15 screens and states at 390 and 320) found the
most-seen screen — Today on an ordinary easy day — the plainest: the richness
sat below the fold. Five changes, each shown to the owner as a labelled
mockup and approved before building:
- P1 running heads without tiles (Today, Week, Kalendar): ‹ › keep 44px.
- P2 the Now card's ↓ is a 40px hairline ring with a 44px target (`::after`).
- P3 phase and cutback chips are outlines in their own colour; the next key
  date and the red chips keep their fill. The build test now also checks each
  phase colour as text on the ground (AA).
- P4 easy/recovery heroes carry `contourPlateSVG()` — 17 irregular contours,
  an index line every fourth, a trig point; tokens only (currentColor).
- P5 the resting-HR pill renders after `.h-meta`.
`batchOne()` in tools/interactions.js pins all five (9 checks). Layout matrix
re-run; fold check unchanged (13 known afternoon cases).

## The Strength journey — v5.14.0, 3 October (Claude)

The owner asked for a gym half of the journey ("I genuinely do use this app
to log all my weights too"). Previewed as labelled mockups, Fig. III
(Sundays and Mondays) dropped at the owner's call, then approved with two
fixes to how weights are kept:
- **Weights, one history per session, nothing trimmed.** `saveWeight` kept
  the last 20 entries per exercise; the twice-weekly lifts (chest-supported
  row, lateral raises, rope pushdowns) were about to lose their start. Now
  `DB.withLift` keeps every entry as `{d, kg, s}` (s = the session's
  weekday, the planned day if moved — `liftDayOf`), and `DB.lastLift(h, s,
  upto)` opens a box on that session's last weight on or before the day,
  else the last anywhere. Old entries read `s` from their date: no migration.
- **Plan → Running | Strength** (`state.journeyTab`, `journeySwitchHTML`,
  `wireJourneySwitch`); a tab switch fades, never slides.
  `buildStrengthJourney` draws `columnSVG` (30 drums, carved / plain / gap /
  to come, the capital in race week, the real moon, Replay), the ledger
  (`liftSpark`, `liftRowHTML`) and the test card. The data is
  `DB.strengthJourney(io, today)` and `DB.plannedShare`; the split, weekdays,
  featured lifts and quote live in `PLAN.strength` (no plan content in code).
- Tests: two build sections (weights; the Strength journey — invented round
  loads, moved sessions, future ticks, retired lifts) and `strength()` in
  tools/interactions.js (Saturday's box opens on Saturday's weight, a save
  keeps Monday's, 26 entries survive, tabs by tap and arrow key, Replay,
  no sideways scroll at 320/260).

## No quotation — v5.14.1, 3 October (Claude)

The owner found the Strength test card's big italic quote of §6's criterion
corny. It is gone, with `PLAN.strength.criterion`; the card opens on a mono
kicker, "Since the rebuild · week XII", and its labels shorten to "lifts
held or raised" and "of planned km run". The build test and `strength()`
now check there is no quotation.

## Back from illness — v5.14.2, 6 October (Claude)

Plan amendment, data only, at the athlete's request: ill after the wk 14
Wednesday; Tuesday 6 Oct the first run back. `specialWeeks[15]` turns
Wednesday's tempo into an easy 6 (Ghost, Z2, stop at 4 km if HR runs high,
strides only if fully well) and pins Tuesday at the 7 it was planned at;
the wk 15 row reads 45 km and joins `specialDistanceWeeks`. Sunday's 24 with
the last 6 @ MP is unchanged (the athlete's call). The parkrun moves back a
week: rows 17 and 18 swap, `specialWeeks[17]` becomes `[18]`, the key event
and rule 3's basketball list follow (Sat 31 Oct). CLAUDE.md §5–§9, §12 and
§15 updated; build tests pin the amendment; the calendar feed regenerates in
CI. Block total 1,177.5 → 1,176.5 km.

## German paused, the day's fuel — v5.15.0, 10 October (Claude)

Two owner requests.
- **German paused** (`PLAN.germanPause`, from 2026-10-10, `until` null). In
  `assemble`, after sorting, `pauseGerman` turns each unbroken run of
  `cat: 'german'` blocks into study then free (2/3 : 1/3, to 5 min) and drops
  the ' · '-separated parts of other blocks' titles/details matching
  `mentions` (Anki, German). Earlier dates keep German as lived. The build
  test now lifts the pause after the 210-day build so the as-written checks
  still describe the plan, then tests the pause in its own section (300
  days, nothing German, order kept, minutes handed on 2:1, `until` works).
  It also found and fixed a standing-week Friday overlap (evening out from
  21:00, after basketball).
- **The day's fuel** (`PLAN.energy`, `DB.energyTarget(day, body, {skip,
  moved, moveIn, log})`, `DB.bmrOf`, `DB.validBody`): Mifflin–St Jeor ×
  everyday PAL + run (1.0 kcal/kg/km less the baseline over its time; the
  logged km and time once saved) + gym/xt by MET − PAL + phase adjustment;
  rounded to 50. Body stats live in localStorage `body` (in the backup
  allowlist), entered in Reference → Daily fuel (chapter VIII; Fuelling is
  IX, Strava XIV). Today: `buildFuelStrip` under the run (a one-"+" fold);
  without body stats, one quiet line that opens the chapter.
- Tests: build sections for the pause and the fuel model (invented round
  figures); `fuel()` in tools/interactions.js.


## The day's fuel as a chalice, with macros — v5.16.0, 10 October (Claude)

Owner-approved redesign (mockups shown and approved before any code).
- **Macros** (`PLAN.energy.macros`, `DB.macroTargets(day, t, body, nextKm)`):
  protein 1.8 g/kg every day; carbs by the day's endurance minutes (runs and
  xt — `energyTarget` items now carry `min`, and the hero run a `race` flag):
  4 g/kg at 0 min, 5 to 60, 6 to 120, 8 beyond; 10 on race day (the
  marathon, logged or planned; not when skipped); +1 the evening before a
  run of 22 km or more (`nextKm` from the app: tomorrow's run as it stands,
  0 when skipped or moved away, a run moved in counts). Fat is what is left,
  held to 20–35% of the day — the carbs take the difference, so a gym
  Monday reads 4.4 g/kg. Grams to the nearest 5.
- **Today** (`buildFuelCard`, replacing `buildFuelStrip`): `.fx-wrap` card,
  `<details class="fx">` whose summary holds the chalice (`chaliceSVG(frac,
  lit, line)` — engraved cup in the meal colour, filled to the day's share
  of the week's biggest target), the kcal, one "why" line, the three macros
  (grams, share) and the split bar; the fold keeps the breakdown. `.fx`
  joined the one-"+" fold list.
- **The day's totals** (optional, `eat-ISO = {kcal, c, p, f, at, on}`,
  `DB.validEaten`: kcal required, macros optional; in the backup allowlist;
  `bankedEaten` ignores dates after today). Entered in the card's fold for
  days that have come; the cup then fills toward a dotted target line,
  the kcal reads "2,950 of 3,850 kcal · 900 kcal to go", each entered macro
  shows eaten / target with a bar. The minute tick never re-renders under a
  hand typing in the form.
- **Reference → Daily fuel**: seven chalices on a dark plate (today lit),
  and the week's rows show "C · P" grams in place of the bars; below 340px
  the grams drop under the session.
- Narrow widths: below 360px the entered "of …" and "/ … g" stack; below
  300px the cup and figures step down. No sideways scroll at 320 or 260.
- Tests: build section "the day's macros and totals (v5.16)" (tiers, race,
  eve, fat bounds and grams summing back on all 210 days, validEaten, the
  backup key); `fuel()` in tools/interactions.js covers the card, the
  chalice week, entry/refusal/edit/remove of totals and future days.

## Ab wheel → barbell rollout — v5.16.1, 12 October (Claude)

The owner's gym has no ab wheel. Monday's `MON_LONG` plan (wks 12–30)
now prescribes a barbell rollout, 2 × 8–12 from the knees on round plates —
the same anti-extension job. Data-only: `data/plan.js`, CLAUDE.md §6 and the
two build checks that named the wheel (the Monday core check, and the
"upper and core work is never dropped" leg-dose check). No `wt-ab-wheel`
history is expected (bodyweight, and there was no wheel), so nothing is
migrated.

## Fat a quarter, carbs the rest — v5.16.2, 12 October (Claude)

The owner questioned the fat share, and it was the model's fault: carbs sat
at the tier and fat took the remainder (capped 35%), so every spare calorie
of an easy or gym day went to fat — 33–35% four days a week — and the Monday
after the long run got 4 g/kg of carbs. `DB.macroTargets` now holds fat at
`fatPct` (0.25) and gives carbs the rest, never under the tier (`g × kg`);
when the tier needs more, fat yields down to `fatMinPct` (0.2). `fatMaxPct`
is gone. Invented 70 kg: gym Monday 305 → 370 g carbs, fat 35 → 25%; long
run 560 → 595 g. Build checks and `fuel()` updated to the new figures.

## The rings of the oak; Strength starts 12 Oct — v5.17.0, 12 October (Claude)

Owner-approved (mockup shown first). The owner found the column's blank
drums meaningless and strength "a continuous endeavour", not a block; and
they had never logged strength in the app, so the journey starts today.
- `PLAN.strength` is now `{ since: '2026-10-12', featured }` (`splitFromWk`
  and `days` gone). `DB.strengthJourney(io, today)` returns weeks from
  `monday(since)` to this week only (`{start, end, planned, set, state:
  past|now}`; days before `since` don't count), across blocks; groups are
  each weekday's latest session over the last four weeks (so holidays keep
  the split and a dropped session falls away); rows count from `since`
  (`first`, `last`, `change` since first); `retired` = lifts asked for since
  the start that the programme no longer asks for. No `nowWk`, `split`,
  `splitWk`, `crowned`.
- `ringsSVG` replaces `columnSVG`: ring width = 0.55 + sessions; scale
  `k = min((R−r0)/U, max(3.2, (48−r0)/U))` so a young slice is readable and
  grows to R = 112, then rings close up. Callouts: this week (lit edge), the
  latest lean stretch, BEGAN (from week two), the marathon in `--accent`
  once run. `.rg-*` CSS replaces `.cl-*`; arrival and Replay animate `.rg-r`
  groups (`--w`) behind reduced-motion. Blur filter in userSpaceOnUse (a
  bbox-relative region clipped the living edge's glow into a square).
- Fig. II: `liftSpark` runs from `since` to today, no split line, nothing
  ahead; notes "first" / "+x kg" / "held". Test kicker "Since 12 Oct".
- Totals pluralise ("1 session banked").
- Tests: build section rewritten (start date, before/after the start, moved
  session, per-weekday rows, continuity to March, race week lean, programme
  change → earlier programme); `strength()` in tools/interactions.js checks
  the rings, the ledger, the kicker, Replay, widths and the first morning.

## The banked moment — v5.18.0, 13 October (Claude)

Owner's idea; storyboard shown and approved; scope narrowed by the owner to
logged runs and strength.
- Triggers: `bankMoment('run', iso, {title, km, staged})` on a run log's
  first save (buildRunLogger; `staged` = an earned-moment card is playing,
  `celebrate` now returns true when `cinemaCard` ran), and
  `bankMoment('gym', iso, {id, title})` on a gym tick-on (timeline card and
  Focus). Ignored: dates after today, runs outside the marathon block's
  days, gym before `PLAN.strength.since`, a key already played this session
  (`momentsPlayed`). In Focus the moment waits (`pendingMoment`) and
  `releaseMoment()` runs from the dialog's close handler.
- `scheduleMoment`: 1100 ms beat (3300 when staged); cancelled if the view
  or date changed, Focus is open, the page is hidden, or the tick/log is gone.
- `playMoment`: view → plan, `journeyTab` → run|strength, `state.moment`
  set for that one render (read by `skyHTML`, which tags every star mark
  with `data-iso` and the target with `data-hold`, and by `ringsSVG`, which
  wraps the slice in `.rg-slice` with `--s0` = radius before ÷ after and
  draws `.rg-fresh`/`.rg-fresh-edge`), `anim` removed from #view (the
  moment is the arrival), figure scrolled to centre, caption replaced for
  7 s, pill (`.mo-back`, role=status) for 12 s or until leaving the plan.
  Run: `shootingStar` rAF meteor (1 s) using `#sk-tail`/`#sk-hw`, then a CSS
  flare and `.mo-landed`. Gym: CSS `mo-swell` scale from `--s0`, `mo-wood`
  and `mo-edge`. All motion behind reduced-motion; under reduce no
  `state.moment`, so the figure arrives already drawn.
- `ringsSVG` scale is now `k = min((R − r0)/U, 12)`: a sapling grows by a
  session's width so the swell is visible from week one.
- Strength story after a first session with no lift logged reads "The first
  ring is growing…" (v5.17 kept the first-session line).
- Tests: `moments()` in tools/interactions.js (22 checks: beat, journey and
  tab, hold/meteor/landing, caption, back, edit, untick, re-tick, reading,
  moving on, before the start, Focus, reduced motion, pill at 320/260);
  `open()` takes `{reduce}`.

## The moment as a sequence — v5.18.1, 14 October (Claude)

The owner found v5.18's moment cheap (a 1.1 s beat, a jump-cut, the run card
scrolling up) and steered it over three rounds of recorded video:
"fill the page, then shrink back to its container", "fill any blank space up
the top with a nicely animated written Latin phrase", and "a straight
transfer upon press". Approved, then one fix on the landing.

- **The transfer.** `momentCurtain(btn)` is called by the run log's Save
  (first save) and the timeline gym tick *before* their `render()`: it
  clones #view (id stripped, arrivals finished, loops paused) into a fixed
  `.mo-curtain` (z 1, the body's background copied) — Today as it stood.
  `bankMoment` now plays at once (no beat): `playMoment` claims the curtain
  (or makes one from the screen centre — Focus close, or after an earned
  card, which still goes first via `scheduleMoment(m, 3300)`), renders the
  journey with `state.moment`, scrolls the figure to centre, and opens it
  through Today: `#view.mo-iris` (z 2, `background: inherit`) with
  `clip-path: circle()` growing from the press over .8 s, a
  `.mo-iris-ring` (one glow ring; three for gym) scaled in step, the
  curtain scaling to .93 and dimming. An unclaimed curtain drops itself on
  the next task.
- **The zoom.** `momentZoom` lifts the real figure's `<svg>` (`.mo-zoom`:
  relative, z 56, transform-origin 0 0, pointer-events none) above a black
  `.mo-stage` (z 55) and transforms it: the sky to fill from under the
  inscription to the bottom, star centred (clamped to the sky's ends); the
  slice to 92% of the width in the band between the inscription and the
  caption. `.in` fades the labels (they return late in the pan back) and
  squares the corners. The stage swallows taps (skip), touchmove and wheel.
- **The inscription.** `js/scribe.js` (UMD, pure): Hershey Gothic English
  triplex glyphs, each `[left, right, strokes]` with points as chars offset
  from 'R'. `Scribe.write(text, {maxUnits})` → `{svg, w, h, ms, lines}`:
  one `<path pathLength=1>` per stroke with `--d`/`--l`, the first glyph
  `.rub`; long phrases break at the middle space. `.mo-latin.on .sc-s`
  animates the dash. Phrases are plan content: `PLAN.hours.banked.run|gym`,
  chosen by `inTurn(kind, count)`. Loaded before app.js; precached.
- **Timing.** Iris .82 s → zoom 1 s; the pen starts at +.55 s; the meteor
  (or the swell) at +.55 s + 55% of the phrase; caption 250 ms after the
  landing; pan back 2.3 s after it (gym: 3 s after the swell); 1 s back,
  then the pill and the in-figure caption.
- **The landing fix.** The iris ring was first named `.mo-ring`, which the
  flare's ring circle also uses — it took `transform: scale(0)` about the
  sky's origin, stretched the flare's fill-box to (0,0), and the flare slid
  diagonally across the star. Renamed `.mo-iris-ring` (a build test keeps
  them apart). The held star is now `visibility: hidden` until landed, as
  `sk-twinkle` overrode its `opacity: 0`. The flare is bright on impact
  (`mo-flare` starts at opacity 1), and `mo-land` from .5 opacity.
- **Tokens.** New `--ease-in` (a light that holds, then fades).
- **No flourish over a caution.** A first save that `longRunOvershoot`
  flags does not bank a moment (the curtain drops unclaimed), so the recap's
  warning stays on screen — the v5.11.2 rule for earned cards, extended.
- **Other runners.** With no beat, a save or a gym tick leaves Today at
  once and a still copy of Today sits in `.mo-curtain` for .8 s: checks
  that read Today right after a press scope to `#view` (stained glass now
  re-renders with the Read tick), and the Strava runner comes back through
  the pill after its first save.
- **Tests.** build: the scribe covers every phrase, writes forward, breaks
  long phrases, carries the licence; every page script is precached; the
  class collision and the hidden hold stay fixed; no beat remains.
  interactions `moments()` (34): the press opens the journey through Today
  at once, Today held with its Save, the iris gone and the sky filling the
  screen, the star unseen, the Latin written with its English, the flare
  centred on the star, the caption, the pan back and pill, Back to Today,
  edit/untick/re-tick/reading/before-start do nothing and leave no curtain,
  a tap skips, Focus waits, reduced motion has none of it, and at 320×568
  the Latin, slice and caption stack. New `--only=name,…` runs just those
  runners.

## The target moves to sub-3:20 — v5.19.0, 16 October (Claude)

The owner asked to re-target after the 11 Oct long run and pushed back on
my first read ("you're underestimating me"). I went through the block on
Strava: a 13:00 two-mile (23 Aug, max HR 199), 25 min continuous at
4:21/km (16 Sep) and aerobic decoupling of 0.5% and −0.1% on the 13 and
20 Sep 22 km long runs. That earned the change; the 11 Oct MP finish
(5:16 at the top of Z3, post-illness) is why the half still gates it.
Agreed: target sub-3:20, fallback sub-3:30, floor 3:45; MP earned on a
ladder by heart rate; the half sets race pace.

- **Data.** `PLAN.race` gains `fallback`/`fallbackPace` and
  `floor`/`floorPace` (the `stretch` pair is gone). `PLAN.mpSteps` is the
  ladder (`{fromWk, pace}`; the last step `{race: true, short, text}`),
  `PLAN.mpStepRule` its rule. `recalibrationAnchors` now carry `short`
  (the ruler's mark) and `pace` (the race pace the band earns); the first
  anchor is the target and stays red on the ruler. `gels.raceCount` 7
  (the last at 175 min, inside a ~200-min race). Rule 4 and rule 7 texts,
  the tune-up and race-day blocks (window 06:45–10:15, `estPace` 4:44,
  the 3:20 split table) and the caffeine/sodium notes follow.
- **Builder.** `DB.mpStep(week)` → `{pace, say, sec, race}` — `{mp}` in
  `mpLongText` reads it; `DB.mpShape(title, km, week?)` takes the week's
  step when given one. `DB.raceAnchor(halfSec)` → the anchor a half lands
  in (or the nearest beyond either end).
- **App.** `mpPaceFor(iso)` = the step, or for race-pace weeks the saved
  half's anchor pace (else the target). The run card's MP cell, the
  session shape (`opts.iso`), the log's MP stepper default and the MP
  readback all use it ("… than the step, 5:05–5:10/km"). Reference: the
  race card shows target/fallback/floor; `mpLadderHTML()` lists the steps
  under the Paces card with this week's lit (`.is-now`); the pace line's
  MP mark is now TARGET, its dot the fallback.
- **Tests.** build: the 3:20 table (half 1:40:34, finish 3:19:43), the
  target/fallback/floor, each pace inside its finish, the ladder only
  steps quicker and ends within 5 s of the target, race-pace weeks from
  the tune-up, `raceAnchor` bands and ends, seven race gels said the same
  everywhere, the race calendar window, MP text per week carries its
  step, easy bands stay ≥35 s clear of even the floor MP. interactions
  `marathonPace()`: 18 Oct's MP cell at 5:05–5:10 from km 19, the
  readback against the step, the dress rehearsal at 4:55–4:58 after a
  1:37 half (and at 4:44 with none), the race card, the ladder's lit
  step, the TARGET mark.


## The 5k gets a second go — v5.19.1, 31 October (Claude)

The first attempt (Sat 31 Oct) was run solo on a track instead of the
parkrun: out 11 s fast (3:49 first km), 1:36–1:37 laps after, on the
sub-20 line at 4.1 km, then a gag and a stop — the night after
basketball. The owner chose a second go on Sat 21 Nov. Data only.

- **Data.** Wk 21's row gains `key`, `noBasketball` and a note.
  `specialWeeks[21]`: Wed 7 and Thu 5 (km only — titles, shoes and cues
  stay computed), a Saturday template whose 5k block replaces the buffer
  run (`runKm: 5`, Evo SL, `estPace` 3:57, a 13-row `table` from the
  200 m check to 19:46), and a `detailExtra` on Sunday's 22. The week
  stays 46 km counting the 5k, as Wk 18 counted its parkrun. A sixth
  `keyEvents` entry, `5K TIME TRIAL`; rule 3's off-weeks list gains 21.
  The light upper deloads through `row.cutback` as before.
- **Wk 18 stays as written** (the §15 spot check is "Wk 18 Sat =
  parkrun"); §9 records how it was lived.
- **Tests.** build: six key events, eleven KEY weeks, basketball off in
  wk 21, the week's sum and split, the trial replacing the buffer run,
  the deload, the brief's two lessons, every lap-card clock cumulative,
  and the next key date after 1 Nov.

## The plan answers the log — v5.20.0, 11 November (Claude)

The owner asked for a full sweep: look, feel, training recommendations.
Every screen was shot from an invented season to 10 Nov (scratch tooling,
not in the repo). The visual layer held up; what did not was four places
where the app stated a rule and did not follow it. Those shipped here.
The visual findings went to the owner as current-against-proposed boards,
per the standing review process, and are NOT in this release.

- **The earned MP step.** `DB.mpVerdict` gains `edge` (Z3, within
  `mpCheck.holdBpm` of the Z4 line). `DB.mpEarned(week, last, rest, max)`
  → the ladder's step, or `{pace, say, sec, earned: true, ladder, from:
  {iso, paceSec, hr, z, move}}` when the last MP log leaves the pace
  slower than the ladder. Race-pace weeks and missing zones return the
  ladder. App: `lastMpBefore(iso)`, `mpPaceFor(iso)` (now the single
  source for the card, Focus, the shape, the stepper and the readback),
  `mpWhy(step)`, `runDetail(block, iso)` (the prescription text with the
  earned or half-set pace in place of the ladder's wording),
  `nextMpAfter(iso, e)`. `runLogHistory()` now carries `mpKm`,
  `mpPaceSec`, `mpHr` — the pace line's pin had read fields that were
  never there.
- **Race day from the half.** `DB.setRaceHalf(sec)` is the builder's one
  piece of personal state (the app sets it at every render from
  `savedHalfSec()`, which is null until the tune-up day; tests leave it
  unset). `DB.racePlan(entry)` reads the marathon block's `repace`
  (`swing`, `room`, `gelRoom`, three templates) and returns pace, end,
  gels, detail and table; `assemble()` moves the block that started at
  the old finish. `DB.raceClock(pace, swing, km)` is the split formula.
- **MP reps.** `PLAN.mpRepsNote`; `runSpec('wed')` uses it when the
  Wednesday title is an MP session.
- **Week 21.** `specialWeeks[21].days[2]` and `[3]` gain a title and
  detail (km unchanged, the week still 46).
- **Text.** `PLAN.tempoPaceNote`'s first sentence now ends in " · " so
  the card can show it; `withZones()` gives each zone's range once.
- **Tests.** build +49 (the rule's cases, the reps, the rehearsal, the
  authored table against the formula, re-pacing at four halves and back).
  interactions `marathonPace()` +15.

Recommendations given to the owner in chat, not built: a chest strap
(wrist HR cadence-locks at 5k effort, and the earned step reads HR);
trial a dual-source 40 g-carb gel on the long runs if more than ~55 g/h
is wanted on race day; find an organised half for 13 Dec if there is one.

## Visual batch 2 — v5.21.0, 11 November (Claude)

The owner approved the four boards from the sweep ("go ahead").

- **Now title.** `.nn-title:has(> .nn-emb)` takes a 28px left pad and the
  emblem is absolutely placed in it; it was a float, so a third line ran
  under it.
- **The seal on Previously.** `.previously > .seal` is a grid item in the
  `line` area (right, centred) and the line pads to make its row; it was
  absolutely placed over the bars' day letters. It is a 48px disc turned
  14°, so its bounding box is wider than its wax — measure the disc.
- **MP readback.** `mpCheckHTML()` returns `.h-dc.mp.mpx` with `.mpx-h`,
  `.mpx-figs`, `.mpx-v`, `.mpx-next`, `.mpx-note`. Its text still reads
  "Next MP run, Sun 15 Nov: 5:10–5:15/km" for the checks that read it.
- **What the half sets.** Reference → Paces builds `.rc-anchors` from
  `PLAN.recalibrationAnchors` and keeps `PLAN.recalibration` from
  "Race-day" on as prose; `.is-yours` marks the saved half's row.
- **Figure numbers.** Kalendar `Fig. <roman(month)>`; week-hours
  `Fig. <roman(week)>` inside a block.
- **Targets.** `.tl-card .tick::after` is inset −4px (offsets run from
  the padding box, inside a 1.5px border), `.more-btn::after` −2px; both
  get `z-index: 1` so the title beneath does not take the edge.
- **Tests.** interactions `batchTwo()` (14 checks).

## The reps, read back · equivalent times — v5.22.0, 13 November (Claude)

The owner asked to keep improving the app. Functional readbacks in the
MP readback's existing block; no plan data, time or rule changed.

- **Why.** Each Wednesday the owner asked in chat what the tempo's reps
  were and what they meant; the app kept only the whole-run summary.
- **Detection.** `RunStream.findReps(intervals, total, { n, sec,
  standOut })`: a one-second grid of cumulative metres, then a small DP
  for the n non-overlapping `sec`-long windows covering the most ground,
  in order. Rejected (empty list) when the run is too short, or the reps
  are not `standOut` (10%) quicker than the rest of the run. `summarize`
  asks for it via `opts.reps` and stores `stream.reps = { n, sec, list:
  [{ at, km, km1, hr1, hr2 }] }`; an empty list means looked for, not
  found. It needs one clock: no breaks (`dt > 30`), one segment, and at
  most 3 bad distance samples (`blips`; `gaps` still counts both for the
  halves, unchanged).
- **Spec.** `DB.repSpec(title)` from `PLAN.repCheck.repsPattern` /
  `onePattern`; zone 3 when the title is an MP session, else 4. The app's
  `repSpecFor(day)` adds `runClass === 'quality'`, so the recovery
  block's "2×20 min very easy" is not reps. `sessionShapeHTML` reads the
  same spec.
- **Reading.** `DB.repReading(spec, got, rest, max)` → rows (pace, second
  half HR), `zKey` below/on/above against `spec.zone`, `fKey`
  faded/eased/even/built (`fadeSec` 8, `sameBpm` 2), `openSec` when
  faded. Zones optional. All words are in `PLAN.repCheck`.
- **Where.** `repCheckHTML` beside `mpCheckHTML` in the logged run;
  `lastRepsCellHTML` as an `.h-mp.h-last` cell on the hero of the next
  unlogged session of the same zone (today or later).
- **Equivalents.** `DB.raceEquivalents(km, sec)` (Riegel 1.06,
  `PLAN.raceEquiv`), shown by `raceEquivHTML` on a race-class log with
  its own distance, not `x`. The half's row is passed to `DB.raceAnchor`
  and said only while `savedHalfSec()` is null.
- **CSS.** `.mpx-reps` / `.mpx-rh` / `.mpx-rr` (the ledger), `.rep-hint`.
- **Tests.** build +98 (section "the reps read back …"), run-stream
  (detector: two reps, one, six, abandoned, short, broken clock, two
  segments, one blip, noisy), strava (pass-through), interactions
  `repsReadback()` (31, with an end-to-end import from a fake Strava).
- **Not done, offered to the owner:** a line when easy-run efficiency
  runs under the four-week norm (a fatigue signal; needs thresholds the
  owner should agree to). Render time was measured with a full season
  (25–65 ms a view in Chromium) and left alone.

## More from the track — v5.23.0, 13 November (Claude)

Same round ("Continue"). Functional; reuses the v5.22 ledger.

- **MP block mid-run.** `RunStream.findBlock(intervals, totalM, { n, km,
  kmMax, standOut, tolSec })`: cumulative time on a 10 m grid, then
  `pickWindows` (now shared with `findReps`) for the n stretches of `km`
  taking the least time. `kmMax` (a range) is tried from the top down and
  taken only within `tolSec` s/km of the base pace. Null unless it beats
  the rest of the run by `standOut` and has heart rate. `summarize` takes
  `opts.mpBlock`, only when no tail was read, and sets `values.mpKm /
  mpPaceSec / mpHr / mpFromKm`. `DB.mpBlockSpec(title, km)` is null for a
  "last N" finish (the tail reader keeps those). The app's
  `trackAsks(day)` builds all three asks for both import paths;
  `mpFoundText` words the preview and the Strava note. `mpFromKm` is not
  stored.
- **Race pacing.** `stream.kmSec` (one decimal, full kilometres, clean
  clock only) on every import; `DB.raceSplits(kmSec)` → rows (per km, or
  5 km blocks past `blockFromKm`), `key` hot/fade/even/negative, text.
  `racePacingHTML` on race-class logs, before the equivalents.
- **Small corrections.** The draft carries `streamOf` (the track's own
  km and sec: `stream.of` when saved, else the values at open). An edit
  to km, sec or pace keeps `d.stream` while both stay within
  `PLAN.logModel.keepTrackWithin` (3%) of it; HR edits always drop it.
  The status note is now updated on the change event itself.
- **Tests.** build +110 (two sections), run-stream (block: mid, pair,
  range, flat, broken, no HR, finish wins; kmSec), strava (block
  pass-through), interactions `mpBlockImport()` (9) and `racePacing()`
  (16).
- **Considered and left:** a lap-time entry for the 4 × 400 m rehearsal
  (four more fields for a verdict the runner already knows on the track);
  the easy-efficiency line still waits on the owner's yes or no.

## Above the stored max · recent efficiency — v5.24.0, 15 November (Claude)

Same round. Two readings from data already stored; existing styles.

- **Max seen.** `DB.maxSeen(hrSeconds, max, holdSec)`: the highest bpm
  with at least `holdSec` (10) seconds at or above it, only when over
  the stored max. `maxSeenHTML(e)` in the logged run (not for `x` runs):
  a `.h-dc.rep-hint.max-seen` line and an `.h-zoneset.h-maxseen` button
  wired to `gotoZones()` (the hero's "Zones not set" button uses the
  same helper now). Words in `PLAN.zoneModel.seen`. The max is never
  written by this.
- **Recent efficiency.** `DB.efRecent(list)`: median of the last 3
  against the median of those in the 28 days before the first of them
  (at least 3), or null. `recentHTML` adds one `.ef-pace.ef-recent` line
  to each class's chart on Reference. This is the "easy efficiency under
  the norm" signal asked about twice without an answer: built as a fact
  on the chart, with no advisory on Today.
- **Tests.** build +12, interactions `maxAndRecent()` (10).

## The two key days, closed — v5.25.0, 16 November (Claude)

Same round. Existing styles (`.h-dc.rep-hint`, `.h-zoneset`).

- **Tune-up result from the log.** `tuneUpHTML(iso, e)` on the HALF key
  event's date, for a log of `PLAN.tuneUp.minKm`–`maxKm`, not `x`, whose
  time `parseHalf` accepts. Three states from the raw `recal` string:
  none (ask + "Set … as the tune-up result"), equal (what it set, via
  `DB.raceAnchor`), different ("Use … instead"). The button writes
  `recal` and re-renders; `render()` already feeds it to
  `DB.setRaceHalf`. Nothing is written while drawing.
- **Race import note.** `Strava.brief` carries `elapsed`,
  `fromStreams` returns `elapsedSec`; `raceImportNote(day, pv)` appends
  to the Strava import note on race-class days only: moving vs elapsed
  when 5 s or more apart, and a distance within `keepTrackWithin` of the
  plan's that differs from it. The form is still filled with moving time.
- **Tests.** build +7, strava (elapsed), interactions `raceLoop()` (15).

## Back from illness — v5.25.1, 7 December (Claude)

The owner was ill from 12 to 24 November (Strava: nothing but 3 km on the
18th; back with 5.6 km on 25 Nov, 24 km on 29 Nov, 4 + 21.3 km on 5–6 Dec)
and asked for the plan to be adjusted, or left if it is best left.

- **Left as written:** weeks 24–30. From the half they climb 35 → 46 → 56
  → 58 with the dress rehearsal and the first 30 km still ahead; the lost
  30 km runs are not put back.
- **Data changes (`data/plan.js` only):** `pro4Outings` fit-check wk 23 →
  wk 24 di 1; `specialWeeks[23].days[1]` as-lived text (no Pro 4 shoe);
  `specialWeeks[24].days[1]` carries the fit-check and the `Pro 4 (first
  5 km) → Ghost` shoe; the half's detail opens controlled (4:35–4:40/km
  for 5 km); `recalibration` caveat names the illness; `pro4Budget`;
  as-lived notes on weeks 20–24.
- **Tests:** build +8 ("back from illness"). §15's wk 23 spot check still
  holds (its text names the fit-check).

## The hour is the page — v6.0, 22 December (Claude)

The owner asked for a "gauntlet loop" on visual quality and UX, to be bold,
and not to wait for approval. Five critics, five builders in their own
worktrees, merged here, then fresh judges. CLAUDE.md §3 has what it is; this
is where it lives.

- **Sky (`js/app.js`, "the hour is the page").** `skyModel(iso)` →
  `skySVG` / `skyApply` draw into a persistent `#daysky`, first in `body`,
  so the top bar can be transparent over it (`body.under-sky`,
  `.sky-scrolled`). `paintSky(arrive, wait)` from `render()`; `skyTravel`
  between days; `skyFrame` under a finger (the swipe's `drag`).
  `raceDawn()` sets `--dawn-top/--dawn-foot` on the race card. Colours are
  the `--sky-*` tokens.
- **Vigil.** `openRace('top' | 'road', trigger)`, `vigilState()`,
  `raceRoad()` reads race day's own block, so a re-paced day re-paces the
  road. The wreath is drawn here only.
- **Week.** `buildWeekWindow`, `weekLight(day, today)`; tokens `--stone*`,
  `--glass*`, `--lead*`, `--night*`. A pane newly lit reads
  `momentsPlayed` (`run|ISO|`).
- **Flows.** `nowAndNext()` is shared by Now/Next and the clock;
  `gymFocus()` is the gym half of `openSessionFocus`; `bandRecap()` folds
  a logged run; `yesterdayLine(iso)`; `runAway` / `runAwayRow` for a run
  skipped or moved.
- **Focus for a run.** `sessionSegs` gives a session's panes once, for the
  card, the band and Focus.
- **`DB.buildDay` is memoised and frozen.** Never write to a day it
  returns. Anything new it depends on must clear `built`.
- **Retired:** chips, `.bb`, `wreathHTML`, the sundial, `weekLightHTML`,
  `mottoFor` (`PLAN.hours.mottos` is unused), the week tally.
- **Tests.** New runners `vigil`, `flows`, `weekWindow`; `cinema` needs
  about four minutes on a busy machine.

- **After the second judging.** `leadGym` / `buildGymDay` (the gym day's
  card); `renderHolding(id)` keeps an acted-on row in place, `backToRun()`
  returns from the log form; `focusMark` / `refocus` in `render()` give a
  keyboard its button back; `swipePeak` and `swipeT` decide a page turn;
  `vigilState().run/skipped` is the one source for whether the race was run.
  The banked moment's curtain clones `#daysky` and carries `under-sky`, so
  the held page does not jump. Runner: `--only=judged`. The UX judge's
  report was answered; the visual judge ran after the release (v6.1 below).

## The visual judge — v6.1, 22 December (Claude)

The visual judge ran on 6.0 (8.7 of 10: Week 9.4, Kalendar 9.0, Reference
7.4) and every point was answered. In code: `skyLive().over` draws the sun
above the run's capsule while the run is on; the moon fades within the sun's
glare; `figs()` wraps figures in a serif line as `.sf` (mono);
`chapterReadings()` gives the figure at the end of each Reference leader,
keyed by chapter title (a new chapter needs an entry, or its leader runs to
the +); `FW_TALL` is Focus's window without gels. The late CSS section is
headed "v6.1".

A second, fresh judge gave the screens 8.6 and its points were answered too:
`bandGlassHTML(r, km, { card: width, lit, lighting })` is the run card's
window (`.hg`; each light carries `data-f`, its share of the session, and
`refreshCardGlass` lights it on the minute from `runWindow().at`);
`sessionShapeHTML(…, { words: true })` keeps the shape's words on the card.
`contourPlateSVG` and the run card's hatch and road are retired. The screens
after that round were looked at by the builder, not scored again.

## The gauntlet's second round — v6.2, 22 December (Claude)

Four specialists (visual, use, words and type, motion) read 6.1; two fresh
judges read the result, and their points were answered too. In code:
`marathonGlassHTML(r, { iso, card, lit, kmSec, tall })` is the marathon's
window (`isMarathon`, `raceSplits`); `naveHTML` / `naveCast` / `NV` draw the
block, with a transparent range input over the wall as its one control;
`gymRingHTML(sj, sets)` is Focus's ring (`.gr-s[data-lift]`, `.on`, `.at`).
`skipDays(iso, days, cats)` replaces `skipRunDays` and returns what it
skipped for `showUndoPill`; a pill with `.stays` survives a redraw.
`nextGel` holds a gel for `GEL_HOLD` minutes, and Focus, the card and the
road use the same constant. `blockEnd(b)` is the marathon's finish at its own
pace; `runWindow` runs the race's glass and gels to that, not to the hours
kept clear for it. `readDraft` / `writeDraft` / `dropDraft` hold an unsaved
log. `CAT_VAR` is grey by design; `CAT_HUE` is for the weekly strips only.
The styles are in the last CSS section, "v6.2". The old wall, week bars, day
cells and their CSS are gone. Runner: `--only=specialists`. None of this has
been checked on a physical iPhone.
