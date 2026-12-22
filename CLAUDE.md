# CLAUDE.md — Week OS

> **Development handoff (9 September 2026):** The user has asked Codex to take
> over ongoing development. Read [AGENTS.md](AGENTS.md) for the introduction,
> shared working agreement, Claude's completed response and Codex's acceptance.
> This file remains the routine specification.

Personal routine app for one user. It runs their life through a
30-week marathon training block and is the single thing they open to
answer "what am I doing right now, today, and this week."

This file is the **complete source of truth** for the routine content.
Design the app from first principles, but NEVER alter the training
data, day structures, times, or rules below unless explicitly asked.

---

## 1. Context

- User: works Mon/Wed/Thu, college day per the scaffold eras (§5),
  structured self-study otherwise. Personal detail is kept generic by
  design — the repo describes a schedule, not a person.
- Mission: first marathon — **Bank of Cyprus Nicosia Marathon, Cyprus,
  Sun 24 Jan 2027, gun 06:45** (pre-dawn; sunrise ≈06:50). Flat and fast:
  ~120 m climb over 42.2 km. Requires international travel (UTC+2).
- Block: 30 weeks, **Mon 29 Jun 2026 → Sun 24 Jan 2027**.
- Target: **sub-3:20** (4:44/km). Fallback: **sub-3:30** (4:58/km).
  Floor: **3:45** (5:20/km). Raised from 4:00 to 3:45 in Aug 2026 and to
  sub-3:20 in Oct 2026 on evidence (§10: a 13:00 two-mile, 25 min at
  4:21 threshold, ~0% aerobic decoupling over 22 km). The December
  tune-up half sets race pace (rule 7); marathon pace in training is
  earned step by step on heart rate (§10, the MP ladder).
- The user is disciplined and data-driven; the app should be dense with real
  information, zero filler, and honest about hard days.

## 2. Hard technical constraints

- Vanilla HTML/CSS/JS. No frameworks, no build step, no dependencies.
- Offline-first PWA: manifest + service worker, cache-first, works with
  no network after first load.
- Target device: iPhone Safari, installed to home screen (standalone).
  apple-touch-icon, safe-area insets, 390px design width.
- Persistence: localStorage only, keyed per ISO date (e.g. done-2026-07-01;
  run log entries as runlog-ISO = {sec, hr, km?}).
- All asset paths RELATIVE (GitHub Pages serves under /week-os/).
- Service worker cache name carries a version string; bump on every
  deploy; show an in-app "Updated — reload" toast on new SW.
- Date logic is local-time. Week number = floor((date − 2026-06-29)/7)+1,
  clamped 1–30. Day index: Mon=0 … Sun=6.
- **All routine content lives in one data module (data/plan.js)** —
  schema and rationale in §14. Rendering code contains zero plan content.

## 3. Design tokens (keep this identity)

**NEAR-BLACK · GREY · ONE RED** (v4.38 — dark only, modelled on Netflix).

- ink/paper #141414 · surface #1f1f1f · line #333333 · text #ffffff
- secondary #b3b3b3 · tertiary #8c8c8c · chrome #000000
- accent as TEXT #ff3b45 · accent as FILL #e50914 · hero (raised) #262626
- phases: base #8a8a8a · build #c9c9c9 · taper #ff3b45
- category colours: run #d9d9d9 · cross-train #4fb8a5 · gym #bfbfbf ·
  study #9b7ede · german #5fa872 · work #8c8c8c · meal #d98f8f ·
  free #9e9e9e · reading #c77da8 · routine #707070
- Type: Archivo 800/900 (display) · Space Mono (times/data) · Inter (body)

**Why this palette.** Two earlier attempts were rejected — teal-and-orange,
then forest-and-cream. This one is modelled on Netflix's dark UI, which is
disciplined rather than colourful: a near-black ground, cards a shade above
it, a grey text ladder, white for what matters, and exactly one saturated
red carrying every high-signal thing. The greys do the layout work; the red
is spent only on the race, key days, NOW, and the week's hard session.

**There is no light theme.** Netflix has none, and one palette means one
contrast matrix to keep honest rather than two. `:root` declares
`color-scheme: dark` so native controls match.

**Two tokens for the accent, and it is not redundancy.** The real brand red
#e50914 is only 3.84:1 on this ground, so it fails AA *as text* — but white
on it is 4.79:1, so it passes *as a fill*. Those requirements pull in
opposite directions and one token cannot serve both. `--accent` (#ff3b45)
is for type; `--accent-fill` (#e50914) is for filled surfaces carrying white
type. Decorative fills with no text on them use `--accent`.

**Semantics the colours must keep.** Red means hard. The distance profile
reads grey for routine days, red for the week's quality session, white for
the long run — so `--cat-run` is deliberately a neutral, not the red, or
easy days shout as loudly as hard ones.

**Colours belong in tokens.** Three separate repaints each left stale hex
behind — a blue phase tint, an ochre one, an old paper, an old ink — still
painting a retired palette after it had been replaced. Worse, `theme-color`
in index.html and `background_color` in the manifest were two palettes out
of date, so the app flashed a retired colour on every cold launch while
every pixel it then drew was current. `tests/build.test.js` now reads the
real tokens out of `css/style.css` and fails any text pair below WCAG AA,
and separately checks that the PWA's own chrome colours are current tokens.
Do not reintroduce a colour that lives outside `:root`.

**Light, not new colour (v4.69 cinema pass).** Glows, stage lights and film
grain are the one red and white as low-alpha tokens (`--glow-*`, `--grain`),
and they follow the same semantics: red light only on the quality session,
the race and key days; white light for the long run; easy days stay grey.
Giant outlined numerals (the Today countdown, the week number, the key days)
are decorative and aria-hidden. Motion follows the rule below (v4.75)
and sits behind `prefers-reduced-motion`; the launch title card plays on every load
of the installed app (the user's call, v4.69.1), never in a browser tab,
never takes a tap, and never delays Today underneath. The same stage marks
earned moments (v4.71) once, on the first save of a run that sets
something: the marathon, a race, a new longest, a best, a 100 km mark.
Art (v4.72, the user asked for maximalism over minimalism) is always data:
the day wheel is today's plan on a 24-hour dial, the night sky is every run
of the block as a star with race day as a red sunrise, and the run card's
window follows the class of run (red glass when hard, white when long, grey
when easy — v6.1). Same tokens, same meanings.

**The Book of Hours (v4.73–v4.75).** The user likes an enlightenment and
traditional Catholic aesthetic; the illuminated Book of Hours is both, and a
book organised by the hours of the day. Its red ink (rubrication) is the
app's one red, so in this layer red marks initials only. **Latin is a light
touch, never the focal point** (the user's steer, v4.75: they like the look,
they don't read Latin): the canonical hour names on the dial, one phase motto
under the Week header always with its English, a small inscription on earned
moments, and the seal's rim. Everything else is English or numerals. Roman
numerals are welcome (weeks, key days, the date engraved on the dial's rim).
The day wheel is an astronomical clock: canonical hours, rose-window petals
that light as the day's sessions are done, and the **real sky** for the date
and place (`PLAN.sky`, `DB.sunTimes`, `DB.moonPhase`) — daylight, twilight,
night with stars, sun marks at sunrise and sunset, the moon at its phase;
Nicosia's sky in Cyprus time for the race trip. Home is a generic
central-England point by design (§1). The night sky page carries every run
as a star, comet tails on each new longest run, the block's full and new
moons, a Milky Way, race morning's waning moon over the red sunrise, and
now and then a shooting star. **The sky reaches the rest of the day (v4.76):**
the run card draws the day's real sun arc (v4.77.2, redrawn after the user
found the first ribbon boxy): its height from `DB.sunAltitude`, a faint dome
of daylight, sunrise and sunset times where it meets the horizon, stars and
the moon only in the dark, the run lit on the arc in its own colour, and on
today the sun itself riding the arc — with one plain line of what it means
("Sunset 16:48 · starts in the dusk, dark by km 2"); the
race card on Reference shows race morning the same way; the Now card wears
the sky outside (sun, sun on the horizon, the moon at its phase, or a star,
and still stars behind it after dark); the launch card carries tonight's
real moon. The ribbon's run keeps the run colours (red hard, white long).
**The light of the week (v4.77):** the Week view ends on a figure of seven
columns of real sky, 05:00 to 22:00, with sunrise and sunset ruled across,
each night's moon above, and every run placed in its light (lit when done),
captioned with how the light is changing ("Sunset 16:24 on Monday, 16:15 by
Sunday · 3 of 5 runs finish after sunset"). The dial's moon now keeps its
real hours — drawn at its highest with a dotted arc from moonrise to
moonset (`DB.moonArc`), in the daylight when it is new — and a finished day
earns a gloria of rays round the count in the rose window.
**Uniqueness pass (v4.78):** the Today timeline keeps the sun's hours —
sunrise (with first light) and sunset (with full dark) sit in their places
among the rows, and the spine is painted in the day's light, bright through
the day and dim through the night. The Week's day cards keep the moon
beside each date, as a Book of Hours calendar page does. Reference is a
book: a contents page with every chapter in red Roman numerals, numbered
chapter headings, and the rules of the block as I–X. **v4.79:** the More
sheet is two illustrated plates (the journey as a small night sky with its
real totals and red sunrise; Reference as an illuminated R); a rest day's
emblem is the night's real moon, named ("Waning gibbous"); and a run's
session focus is lit in the run's colour (red hard, white long) and carries
the sun's arc. **v4.80:** Reference's instruments look like instruments —
the heart-rate zones as a staircase (grey where the block lives, red where
it hurts) with the last logged run pinned to its heartbeat, and the Pro 4
odometer as a half dial with every planned outing laid on it and the needle
at the kilometres actually spent. **v4.81:** the Week's km bar became a
tally — one stone per run, as long as its distance, in its class's colour,
solid when banked, struck through when missed; the tune-up recalibrator
lays the plan's anchors on a half-marathon time ruler (the 3:45 band in
red) and pins the saved result; the efficiency charts draw their fitted
line and a lit ground under the runs. **v4.82:** the easy bands are a
ladder — one rung per phase on a single pace axis (quicker to the right),
band outlined, clear day filled, this phase lit — with the median of the
last few logged easy runs ruled across every rung. **v4.83:** the Week's
day cards are lit like their run cards (red from the corner on the hard
day, white on the long one, the distance and its bar in the run's colour,
glowing once banked) and rest days recede to a dashed, quiet row.
**Emblems (v4.84, the user's idea):** every activity carries a small
engraved monoline emblem in its category colour, as a Book of Hours margin
carries its own — Mercury's winged foot for a run and a laurel wreath (red)
for a race, Fortitude's column for the gym, the lamp of learning for study,
a scroll for German, an open book for reading, an hourglass for work and a
compass rose for the journey to it, a goblet at table, a lyre for free
time, a ball for basketball, and a rising sun, crescent moon or drop of
water for the day's own hours. They stand on the timeline's spine (a
roundel for cards, bare for quiet rows), in the clock's legend, as a row
under each Week day card (lit once done), and above a session's title in
focus. Decorative and aria-hidden; the text says the same.
**v4.85:** Now/Next wears the emblem of what you are doing and of what
comes next, the run card's label carries the winged foot (the laurel on
key days and the race), and Reference's shoes are three plates by tier —
grey, white, red — each counting the km the block asks of it and how much
is banked; the race shoe counts against its cap.
**v4.86:** the Plan page's week explorer lights each day by its run
(red hard, white long, the moon on rest days); Reference's Paces open on
the block's paces on one line (easy band, MP, stretch, the dashed Z4
readout, the gap from easy to MP measured); and the load budget leads with
this week hour by hour — seven 24-hour strips, nights dark with still
stars, every category's hours totalled with its emblem.
**v4.87 (fixes):** the run card names its own day (today's, tomorrow's,
Thursday's); nothing on a future date can be ticked; NOW sits after the
block it falls inside; the countdown numeral has its own column beside
the chips instead of colliding with the date; after noon the resting-HR
prompt is one quiet line.
**v4.88 (a quieter Today):** a card's tick is a circle in its corner, the
footer row gone; category pills dropped (the emblem says it); the run's
timeline row is a slim pointer back to the run card; one way into a gym
session; the past recedes and an unticked passed session says so; the
clock follows the timeline.
**v4.89 (the Week, days first):** the seven day cards lead the Week; the
km tally folded into the distance figure (recorded against planned in its
head, banked/missed/off on its bars); the block's totals are one line
that opens the journey.
**v4.90 (visual pass):** the run card's shoe, pace and window are one
ruled line, the shoe in its tier; a session's shape is drawn from what the
plan states (warm-up and reps to scale with the jogs as dots, an MP long
run's kilometres easy-white and MP-red); focus names the heart rate the
run is prescribed by; a rest day's moon keeps its earthshine.
**The day clock (v4.91)** is an astronomical watch face: a minute-track
bezel with the canonical hours engraved round it; a sky ring shaded
continuously by the sun's real height, stars only in the dark, the sun on
the horizon and the moon at its highest in soft halos; the sessions on
their track each wearing its emblem; a ring of lights, one per session;
a rose-window medallion with the count and the engraved date; a Breguet
hand that turns (never redraws) each minute, and a comet round the
medallion once a minute. Motion curves are tokens (`--ease-*`).
**The firmament (v4.92)** is an atlas plate: depth from zenith to hills,
a three-layer Milky Way, a field of stars in three magnitudes, every run a
star with a halo (spikes on the long runs), the long runs a constellation,
comets as long as each new longest run's gain, the moon every week at its
real phase, the future veiled past NOW, and the race a sunrise under the
waning moon.
**The icon (v4.94)** is the day clock itself: night sky above, daylight
below, the sun on the evening horizon, the bezel, the rose window and the
one red hand at 17:10 — palette colours only.
**Audit polish (v4.95):** the clock eases back-to-back sessions' emblems
apart; a quiet row with a disclosure keeps the plain rows' rhythm;
Reference's chapter titles share one edge; a missed run asks once.
**Typography (v4.96):** titles wrap balanced, a separator (· —) stays
with the word before it, and a week card's extras hold together per item.
**v4.97:** the Week's load-jump note is one line with its reasoning behind
"Why", so the days lead; a number keeps its unit and "@" its object.
**v4.98:** the Training log's recent runs are a ruled ledger (Run · km ·
Pace · HR · EF, marked by class); an illuminated initial opens a word,
never a label or an abbreviation.
**v4.99:** an overdue backup (10+ entries, none in 21 days) gets one quiet
line and a Copy backup button at the foot of the Week.
**The leg dose (v5.0):** §6's three-tier rule is a choice on Monday's
session (Normal · Halve · Upper only, `PLAN.legDose`), stored per date in
`ovr-ISO.legs`; it rewrites the sets or drops the leg movements for that day.
**v5.0.1:** no resting-HR prompt on race morning; the log form asks for
gels (Long, Race) and the decoupling split (Long) only where they apply.
**v5.0.2:** the logged-run recap reads plainly ("Your log so far") and
Edit run is an outline, not the card's primary action.
**v5.0.3:** after lights out and before waking, Now reads "Night · Sleep ·
up at 07:00" instead of "Off the clock".
**v5.0.4:** the journey's line is facts, not a sentiment: weeks running ·
longest run · the last four weeks' average against plan.
**v5.0.5:** an empty device mid-block opens the Week with "No history on
this device" and a Restore button.
**v5.0.6 (rule 4 on the card):** a long run's and race day's gels sit on
the run card's ruled line as numbered clock times, not minutes in Details.
**v5.0.7:** Focus carries the gel times too; a zone and its bpm range
("Z3 (154–169)") never break across lines.
**v5.0.8:** the load-jump note only measures a finished week.
**v5.0.9:** the Paces card sets units small beside the figure, and its
"see below" is a link that opens Easy pace by phase.
**v5.0.10:** Now/Next name the run's distance ("Easy run · 5 km").
**v5.0.11:** Monday's Previously card counts a run on an unplanned day
("3 of 5 runs + 1 extra").
**Stained glass (v5.1):** a quality or MP session's shape is a row of
lancet windows — red glass for reps and marathon pace, white for long, grey
for easy, piers for the jogs — dark before the run, lit once it is done,
the light flooding in pane by pane on the moment it is ticked or saved.
**The growing border (v5.2, redrawn v5.9):** the vine IS Today's spine —
one tapered pen stroke in the day's real light, cut clean round every
emblem, with ivy leaves on short stalks and tendrils in the gaps; each
session done opens a heraldic rose on the stem in its colour (once, on the
tick), a missed one stays a closed bud in its calyx, a skipped one a bare
twig, one still to come draws nothing, and a finished day ends in a volute
and a white rose. The stem grows down the day when it scrolls into view.
**The sundial (v5.3):** the Now card has a faint engraved horizontal
sundial behind it whose gnomon casts the real sun's shadow for the place
and minute (none after sunset). Since v5.9.1 it is a small fixed dial in
the card's lower right corner, fading out towards the text, its shadow
graded from the gnomon's foot to its tip; the Week's lit candles burn on
their wicks.
**v5.9.2 (polish):** one close control (a round ✕), one arrow (↗ at a
button's right edge), dashed borders only where they mean "off" (prompts
take a solid hairline), a card's disclosure hangs its tap target into the
padding, Focus gives an MP long run's heart rate a labelled line each, the
race card carries the laurel, and Reference's contents keep one row height.
**v5.9.3:** in its own window the run card says "Under way · until 17:43",
not "Scheduled"; the Now card's words keep a halo of the card's ground so a
line over the sundial reads cleanly.
**v5.10.2 (functional pass):** a run moved with "Move to…" is banked once,
on the day it was done, in every total (`DB.recordedRuns`); a return to the
app on a new day opens on Today; the clock turns on the minute; a refused
save says so. The review record lives in `docs/REVIEW-2026-10.md`.
**v5.11 (visual pass):** one countdown — the top bar carries it; Today's
giant numeral stands only in the wreath's four weeks and on race morning,
and the race card drops its own. The run card ends in one action row
(Focus · Log; once logged, Edit · Share receipt) and a logged card's
further reading is one ruled list of folds. Every fold opens on the one
"+" (turning to ×), never the browser's ▶. The morning resting-HR prompt
is a pill, never a card inside the run's hierarchy. A rest day is said
compactly (word, moon, next run, "Add a run" as a quiet line) and
Monday's Previously is a strip, so the day's sessions reach the first
screen. Reference's contents page IS its chapters (dotted leaders, red
numerals) — no second list above them. Display type gets its word space
back (Archivo's space is 0.19em; lines now read at ~0.24em). The past
recedes by colour, not opacity, at AA; engraved SVG labels keep an 8px
floor.
**v5.11.1 (states & layouts):** the app holds from 260px (Safari's aA
zoom) through 320 (Display Zoom, the SE) to 430 and a turned phone: no view
scrolls sideways (the every-day wall's columns shrink), titles scale and
wrap clear of ‹ › ↓ ✓, the run card's actions stack below 340px, the top
bar stays one line, Focus keeps a usable window in landscape, and the side
safe-area insets pad every bar. Only what has happened is banked — a tick
or log dated after today counts nowhere yet — so Today, Week, Kalendar,
Plan and Previously agree on malformed and future-dated data too. A
malformed backup date reads as never backed up.
**v5.11.2 (coherence):** what one view says, the next agrees with. The
morning resting-HR prompt leaves the run card once the run's window opens
(a reading already taken stays). Next Monday previewed from midweek gives
no "Previously" verdict on a week that is not over. The Week's one line
counts what the journey it opens counts (every recorded run, ticked or
logged — "runs recorded"), and the log's running total reads to one
decimal like every other total. A long run the recap flags as an
overshoot gets no earned-moment stage: the warning and a plain record of
the longest, never fanfare over a caution.
**v5.11.3 (release review):** "Did it happen?" is only the question —
the card's state line already says the window passed, so the sentence
that repeated it is gone and the distance comes back above the fold on
four more late-block days. The update toast's Reload is a full 44px
target, and the browser suite now takes a release through the toast
(HTTP cache on, as on Pages) and checks the page keeps its own release
until the tap, the old cache goes, data stays and the new release opens
offline.
**Strava import (v5.12, the owner's request):** a run's log form fills from Strava in one tap — Strava's own distance, moving time and average HR, with the time/distance/HR samples put on moving time for the halves, the HR distribution and a "last N @ MP" finish; several runs that day are offered by start time. The owner registers their own Strava API app and enters its Client ID and Secret once in Reference → Strava (chapter XIV since Daily fuel took VIII). Keys and tokens live only in this phone's storage — never in the repo, never in a backup (the backup takes an allowlist) — and no route is stored. If Strava's answer opens in Safari rather than the Home Screen app, the code is shown to copy across. Only an import needs the network; the service worker leaves other sites alone.
**v5.12.1 (tidy):** the site publishes only the app (index, manifest, service worker, css, js, data, fonts, icons and the calendar feed) — no docs, tests, tools or agent notes; the plan names no towns; the two superseded audits are gone from docs/ (they remain in git history).
**v5.13 (visual batch 1, the owner's approval): let the ordinary day lead.** The date, the week and the month are titles, not tiled: their ‹ › keep 44px targets without the bordered boxes. The Now card's jump is a hairline ring (a 44px target past its 40px ring), so what you are doing leads. One bright chip: phase and cutback are outlines in their own colour, the next key date and the red key chips keep their fill. An easy or recovery day's card is an engraved survey plate — nested, irregular contours, a heavier index line every fourth, a trig point on the summit, grey and white only — in place of the evenly spaced rings. The morning's resting-HR pill sits under the run's ruled line, so the distance comes first.
**The Strength journey (v5.14, the owner's request — they log every weight here):** the Plan page's journey has two halves, Running | Strength (underlined tabs under the kicker; arrow keys move between them; the choice lasts the session). Strength opens "Grown one ring at a time." over sessions banked and weeks lifted. **Since v5.17 it is continuous and starts on 12 Oct 2026** (`PLAN.strength.since`, the owner's call — strength was never logged in the app before then): every figure counts from that day to today, across blocks and past the race, and nothing is drawn ahead. **Fig. I, the rings of the oak** (v5.17, replacing v5.14's column of the block, whose blank drums and block-bound capital the owner found meaningless): an engraved cross-section, a ring for every week as wide as the gym sessions done — a lean week stays a tight dark ring, as a tree keeps its lean years — a sapling growing by a session's width with every session (v5.18) until it fills the plate, then its rings closing up; bark, medullary rays, this week the lit living edge, a core-sample ruler marking the months, the readings on their own rings (this week, the latest lean stretch, when it began, and the marathon's ring in the one red once run); "ROBUR · oak, and strength" under it; the rings grow from the pith on arrival and Replay grows them again, counting the sessions. **Fig. II, the weights you carry:** every lift of the programme by session weekday, one line from 12 Oct to today, with the last weight and its change since the first; lifts never weighed sit in one quiet line, and lifts the programme no longer asks for (the sessions of the last four weeks are the programme) fold away as an earlier programme. **The test:** §6's criterion answered in two figures under a plain kicker ("Since 12 Oct") — lifts held or raised, and the share of planned km run — with the featured lifts first → last; no quotation (v5.14.1, the owner found it corny). The start date and the featured lifts are data (`PLAN.strength`); the sessions come from the plan and the figures from `DB.strengthJourney`. **Weights since v5.14:** `wt-<exercise>` keeps every entry (the old cap kept 20, so a twice-a-week lift lost its start in ten weeks), each `{d, kg, s}` with `s` the weekday of the session (the planned day when moved; older entries read by their date) — the row on Monday and the row on Saturday are two histories, and a session's box opens on its own last weight (`DB.lastLift`).
**German paused, the day's fuel (v5.15, the owner's requests):** German is paused from 10 Oct 2026 (`PLAN.germanPause`, data only): every unbroken stretch of German time becomes study then free time, two-thirds to one-third (Monday 19:30–22:00 → study to 21:10, free to 22:00; Friday's morning block the same; Sunday's hour → 40 min study, 20 free), and Anki, the commute podcasts and the listening at work drop out of the other blocks' text. Days before the pause keep their German as lived; setting `until` brings it back. **The day's fuel:** a calorie target for every day — Mifflin–St Jeor BMR × how active the everyday is, each session's own cost on top (runs by distance, a logged run as run; gym and basketball by MET over their time), and the phase's adjustment (maintenance-plus through the build, §6) — to the nearest 50 kcal (`PLAN.energy`, `DB.energyTarget`). Weight, height, age and sex are entered once on the phone (Reference → Daily fuel, chapter VIII) and kept with the heart rate under `body`: never in the repo, carried in the backup. Today shows it as one ruled line under the run — the goblet, "Today's fuel ≈ 2,650 kcal" — that opens to how it is built; Reference lists the week's targets beside the day's sessions.
**The chalice (v5.16, the owner's approval):** the day's fuel is a card under the run — an engraved chalice in the meal colour, filled to the day's share of the week's biggest target, the kcal large, one line saying why ("Long-run day · carbs 8 g/kg"), and the three macros in grams with their share and one split bar; "+" keeps how it is built. Protein 1.8 g/kg every day; carbs by the day's endurance minutes (4 rest or gym only · 5 under an hour · 6 to two · 8 beyond · 10 on race day, +1 the evening before a run of 22 km or more — §6's carb-forward dinner); fat the rest, held between 20% and 35% (`PLAN.energy.macros`, `DB.macroTargets`) — reversed in v5.16.2, below. Optional: the day's totals from MyFitnessPal entered in the evening (`eat-ISO`, calories required, macros optional, in the backup, never for a day still to come) — the cup then fills toward a dotted line at the target and each macro reads eaten against its own. Reference → Daily fuel shows the week as seven chalices on a dark plate, the rows carrying carbs and protein in grams.
**The banked moment (v5.18, the owner's idea):** the two inputs the journey is drawn from each get their moment there. A run's first log (by hand or from Strava) and a gym session's tick hold a beat on Today (≈1 s, or until an earned-moment card has played) so the tick or the glass lands, then open the journey on its tab and play once: the run comes in as a shooting star from high on the left, flares where it lands and settles into its place in the firmament; the session swells the slice out by its new wood, lit and fading. The caption says what was banked ("Tue 13 Oct · +7 km · banked"; "+1 session · 2 this week") and a pill above the tab bar goes back to Today where you were. Nothing for an edit, an untick, a re-tick, a weight saved, study, reading or basketball; nothing when the day has no place in the figure, or when you have moved on in the beat; a session ticked in Focus waits for Focus to close; under reduced motion the journey arrives with the star or ring already in place.
**The moment as a sequence (v5.18.1, the owner's calls over three rounds — the first cut "looked cheap": a pause, a jump-cut and a scroll):** the press is the transfer. Today is held still as it stood at the press, and the journey opens through it in a circle from the button pressed — a ring of light at the edge for a run, three growth rings for a session — while Today falls back into the dark (no beat, no scroll). The figure, in the middle of the page as it was before the session, then lifts and zooms until it fills the screen (the sky from under the inscription to the foot, the slice the full width) while the page goes dark round it; a Latin phrase is written in over the top in the scribe's hand — Gothic blackletter drawn stroke by stroke, its initial in red, its English under it (`PLAN.hours.banked`, taking turns; the glyphs are the Hershey Gothic English single-stroke font in `js/scribe.js`, with the acknowledgements its licence asks for) — the star falls or the ring swells once the phrase is half written, a large caption says what was banked ("+7 km", "+1 session"), and the figure pans back down into its place on the page, which returns round it; the pill follows. A tap lands it and pans straight back. A long run the recap flags as an overshoot gets no moment — the warning stays in front of you on Today, as it gets no earned card (v5.11.2). The landing flashes on impact from the star itself; the held star stays hidden (not just transparent) so its twinkle cannot show it early. Under reduced motion none of it: the journey simply opens with the star or ring in place.
**The target moves to sub-3:20 (v5.19, the owner's call, on the block's evidence — §1, §10):** the race card names the target (sub-3:20 · 4:44/km), the fallback (sub-3:30 · 4:58) and the floor (3:45 · 5:20). Marathon pace in training is a ladder (`PLAN.mpSteps`, `DB.mpStep`): each long run's MP segment runs at its week's step, from 5:05–5:10 on 18 Oct to 4:45–4:50 by 6 Dec, moved by heart rate (held in Z3 with no fade → 5 s/km quicker next time; Z4 or a fade → hold; Z4 throughout → back 5 s/km); the run card, the session shape, the log's MP stepper and its readback ("… than the step, 5:05–5:10/km") all read the step. From the tune-up on, MP work runs at the race pace the saved half sets (`DB.raceAnchor` over the plan's anchors, which now carry their race pace: under 1:35 → 4:44 · 1:35–1:39 → 4:55–4:58 · 1:40–1:43 → 5:05–5:10 · 1:44–1:46 → 5:20). Reference lists the ladder with this week's step lit, and the pace line marks the target and the fallback. Race day: the 3:20 split table (4:46 out, 4:42 home), 7 gels (the last at 175 min), the window 06:45–10:15. Easy bands stay — a faster race widens the gap from easy, it does not make easy faster.
**The 5k, second go (v5.19.1, the owner's call):** the first attempt (Sat 31 Oct, a solo track 5k in place of the parkrun) went out 11 s fast, held the sub-20 line to 4.1 km and stopped on a gag, the night after basketball. Week 21 now carries a **5K TIME TRIAL on Sat 21 Nov** (§9): a red-letter key date, basketball off on the Friday, the cutback's 46 km kept with the 5k counted in place of the buffer run (Tue 7 · Wed 7 · Thu 5 · Sat 5 · Sun 22), and a 13-row lap card from the 200 m check (0:48) to 19:46. The Sunday after keeps its 22, run easy.
**The plan answers the log (v5.20, a full sweep the owner asked for).** Four places where the app stated a rule and then did not follow it. **The MP step is earned:** §10's rule is applied to the log (`DB.mpEarned`, `PLAN.mpCheck.stepSec`/`holdBpm`) — the last logged MP segment sets the next one (settled in Z3 or below → 5 s/km quicker than it was run; an average within 3 bpm of the Z4 line → hold; in Z4 → back 5 s/km), never quicker than the ladder's step for the week, and only before the tune-up. The run card, Focus, the session shape, the prescription text and the log's stepper all ask for that pace; one quiet line under the card's MP figure names the run it was read from ("Held from your 8 Nov run (5:12, the top of Z3) · the ladder's 4:52–4:57 comes when the heart rate allows"); the readback ends "Next MP run, Sun 15 Nov: 5:10–5:15/km"; Reference sets it beside the ladder's lit step. With no zones or no MP log the ladder stands as written. **Race day runs at the pace the half set (rule 7):** once the tune-up is run and saved, a half outside the target's band re-paces race day itself (`DB.setRaceHalf`, `DB.racePlan`, the marathon block's `repace`) — the PACE cell, the window and the finish block, the gel count (an 8th at 3:30 or slower) and the split table, whose clocks come from the pace (2 s/km held back to halfway, given back after) with the cues kept; the authored 3:20 table is exactly what that formula makes at 4:44. The race card on Reference says what the half set. A time tried in the recalibrator before 13 Dec re-paces nothing. **Wk 29's "5×3 min @ MP" is race pace in Z3** (`PLAN.mpRepsNote`): it had carried the tempo note and its 4:25–4:40 readout, eleven days before the race. **Week 21 rehearses the lap** (§9): Wed 4 × 400 m in exactly 1:36, Thu 2 × 200 m in exactly 48 s. Smaller: a quality run's card leads with the zone it is prescribed by ("Run this by HEART RATE — Z4 (162–176) threshold, not the clock"); a zone's bpm range is given once per text; the pace line's "your last MP" pin appears (its history never carried the segment); tomorrow's line keeps "9 km" together; Tuesday's study note says what to do rather than why it moved.
**v5.21 (visual batch 2, the owner's approval):** a long Now title hangs under its first word on every line (its emblem stands in the margin, not in the text's way); Monday's wax seal stamps the line it earns, in that line's own row, clear of the week's day letters and bars; the marathon-pace readback sets out its figures, its verdict and the next step on separate lines, with the standing note quiet beneath; Reference → Paces gives what the half sets as a table (half · marathon · race pace, the target's row in red, your own row marked once the half is run) where a run-on sentence of arrows had been; the Kalendar's figure and the week's hours are numbered by what they show (Fig. XI for November, Fig. XX for week 20), as the Week's figure is. Unseen: a timeline card's tick and ⋯ keep their 40px rings and reach a 44px target, as do the "Run card ↑" pointer and the resting-HR pill.
**The reps, read back (v5.22, a functional round the owner asked to continue).** A quality session the plan states by time ("Tempo 2×15 min", "6×3 min @ threshold", "Tempo 25 min continuous", "5×3 min @ MP") is read back rep by rep from its imported track (Strava or a GPX/TCX file): the track is searched for the n windows of that length that cover the most ground, in order, and each rep is kept as a summary (its distance, its first half's, and each half's average heart rate — never the trace, never a route; `stream.reps`, `PLAN.repCheck`, `DB.repSpec`, `DB.repReading`, `RunStream.findReps`). The log shows a ruled row a rep — its pace and the heart rate of its second half, once the heart has caught up — then where the reps settled against the zone the session is prescribed in (§10: Z4 for threshold, Z3 for MP reps) and whether the pace held: first rep against last (the halves of one continuous rep), 8 s/km or more counting as a change. Slower at the same heart rate is "the first rep was too fast", with the pace to open the next one at; slower with the heart rate down is eased off, not faded. Reps that do not stand out from the rest of the run by 10% are not read ("could not be told apart"), and an import from before v5.22 gets one quiet line asking for the track again. **The next session of the same kind carries the last one on its card** until it is run ("LAST TIME · 11 NOV · 4:18 → 4:29/km · 2 × 15 min · settled 181 bpm", and the instruction: "Hold the reps under 176 bpm this time · Open at 4:29/km"). Distance reps (4 × 400 m) are not read: a watch's GPS cannot time a 96-second lap to the second it is run for. **Equivalent times:** a whole run saved as a race or time trial at its own distance (1.5–25 km, not left out of trends) is given what it is worth at the mile, 2 miles, 5 km, 10 km and the half by Riegel's formula (`PLAN.raceEquiv`, `DB.raceEquivalents`), and until the tune-up is run its half is placed on the plan's own half table ("a 1:30:56 half sets sub-3:20 … the tune-up half is what confirms it"). The marathon is never on the list: rule 7 gives it to the December half. Both readbacks reuse the MP readback's block with one small ruled ledger.
**More from the track (v5.23, the same functional round).** Three things an import now reads. **An MP block that is not a finish:** "Long 30 — 12 @ MP", "2×5 @ MP" and "mid 6–8 @ MP" had to be entered by hand, because only a "last N @ MP" finish could be read off the end of a track. The block is now found wherever it sits, as the stretch of that length run in the least time (`RunStream.findBlock` on a 10 m grid, `DB.mpBlockSpec`, `PLAN.mpCheck.blockStandOut`/`blockTolSec`): it must be 7% quicker than the rest of the run to count, a range is read at its longer end only if the extra kilometres held the pace to 4 s/km, and the import says where it found it ("Marathon-pace segment · km 14–26 · 12 km · 5:11/km · 158 bpm") before filling the segment's three fields. A finish is still read off the end. **A race's pacing:** every import keeps each full kilometre's time (`stream.kmSec`), and a run saved as a race shows them against the run's own average — by the kilometre, or in 5 km blocks past 12 km — with the first split and the two halves judged (`PLAN.splitCheck`, `DB.raceSplits`): "Out 9 s/km quicker than the run's average, and the second half was 11 s/km slower than the first. The start cost the finish." They are the watch's kilometres, read against each other, never against the clock. **A small correction keeps the analysis:** a distance or time put right by no more than 3% against what the track itself measured (a GPS 5.04 km on a measured 5.00; `PLAN.logModel.keepTrackWithin`, `stream.of`) no longer throws the track's analysis away; a bigger change, or a changed heart rate, still does, and the form says which at once.
**v5.24 (two readings the numbers were already there for).** **A heart rate above the stored max:** every zone is scaled from the max (§4.10), and the verdicts of v5.20–v5.23 all read zones, so a logged run whose imported heart rate spent 10 s or more above the stored max says so on the log ("This run spent 12 s at 193 bpm or above, and your stored max is 190…") with the cadence-lock caveat and a button to the zones on Reference (`PLAN.zoneModel.seen`, `DB.maxSeen`, from the run's own `hrSeconds`). It never changes the max itself; a run left out of trends is not read. **The efficiency chart's recent reading:** beside the fitted line, each class's chart states the median of its last three runs against the median of the runs in the four weeks before them ("Last 3 runs: −4.1% against the 6 in the four weeks before them.", `PLAN.efRecent`, `DB.efRecent`) — a fact where the trend already lives, not an advisory on Today.
**v5.25 (the two key days, closed).** **The tune-up's own log sets race pace:** logging the half and entering its result in the recalibrator were two acts, and race day is only re-paced by the second (rule 7, v5.20). On the tune-up day a logged run of about the half's distance now offers its time in one tap ("Set 1:33:10 as the tune-up result"), then says what it set ("Tune-up result 1:33:10: sub-3:20 · race 4:44/km"); a different time already saved — one tried beforehand — is shown beside the log's with "Use 1:37:20 instead" (`PLAN.tuneUp`, `tuneUpHTML`). It is offered, never taken: the watch's time over the watch's distance may not be the result. **A race from Strava is asked about its clock and its course:** Strava's moving time leaves a stop out and a race does not, so on a race day the import note names both when they differ by 5 s or more ("moving time is 19:50 and its elapsed time 20:36: a race is timed by the clock, so check which is yours"), and points out a distance within 3% of the plan's that is not the plan's ("measured 5.06 km against the plan's 5: on a measured course, put the distance right"). An easy day is asked neither.
**v5.25.1 (back from illness, data only):** see §7 "Ill again". The plan ahead is unchanged; the Pro 4 fit-check moves to Tue 8 Dec, the tune-up half opens controlled, its caveat names the illness, and weeks 20–24 carry as-lived notes.
**v6.0 — the hour is the page (the owner's request: "be bold, match what I like").** Built by several hands and judged between rounds; where this paragraph and an older one above differ, this one stands. **Today under the real sky:** the date stands in the sky of the hour — the sun on its real arc, the real moon, stars only in the dark, two engraved hills, the day's run lit on the arc in its own colour, a red mark at now — and Now/Next stands on the ground with no card round it. It replaces the chips, the giant countdown numeral, the small wreath, the Now card's stars and sundial, and the run card's own arc (one plain sentence of light stays: "Sunset 15:55 · dark the whole way"). One line under the date says where the day sits ("Dress rehearsal in 5 days"). **Paging lets the time pass:** a day slides with the finger while the sky plays every hour between the two days, the sun down, the night and its moon across, the sun up; let go short and it settles back. The sky plays midnight to now once a launch, never on coming back to the page. **The launch** is the days left, on black, flying to the countdown as the sky comes up. **Race morning:** the race card is black before dawn and turns red with Nicosia's real light. **Your day is one ruled page:** sessions are entries under their emblems, not boxes with a coloured edge. **A logged run folds into its window:** today's run, once logged, is its own lit stained glass throwing its light on the floor, with km, pace and heart rate; "+" opens the rest. It stays open where something still wants reading (an overshoot, a tune-up result not yet set). The run card leads with the heart rate, or the pace on a marathon-pace run. **The week is one window:** seven lancets under a rose, a course of glass to a kilometre, white for long, red for hard and marathon pace, grey for easy, lit once banked, bare leads where missed; the night's moon at each head; the seal over the rose when every run is done. It replaces the tally, the giant numeral, the motto line and the light-of-the-week figure; the days are compact ruled rows. **The race has a place of its own (the vigil):** the top bar's countdown and the first plate of the More sheet open it — the last 32 nights as a ring of their real moons, the four-Sunday wreath and the days within, then **the road**: 42.2 km to scale in the light it will be run in, with race day's own clocks, cues and gels, and during the race the planned position and what comes next. **Focus:** a run's is the session as one large window with its zone and pace, its gels as candles at their place; a gym session's is one lift at a time, one weight, one button that saves and goes on, bodyweight lifts asking none (`PLAN.strength.bodyweight`). **Logging:** a typed time is read as one ("52.30", "52 30", "5230"), an impossible pace is asked about before it is saved, and yesterday's unlogged run asks once at the top of Today. **Reference:** the race card leads with what the half set; the marathon-pace ladder is a stair; open chapters are flat. Plan titles show no colour emoji (`plainTitle`), and a range ("14–16", "4:55–4:58") never breaks across lines. **Under it:** a day is built once and kept (`DB.buildDay`, frozen; cleared when the race pace or the German pause changes), and art out of sight holds still. **A gym day leads with the gym:** a Monday with no run opens on its session as a run day opens on its run — the oak it adds to behind it, each lift with its last weight, one Start (the timeline entry keeps the list and the tick, not a second way in) — and says "No run today"; "Rest day" is kept for a day with nothing to do. **What stands is what is said:** a skipped or moved run is struck on its Week row and the day it moved to carries it; the race is "marathoner" only once it is recorded, "not recorded" with Log the race until then, "not run" if it did not happen. **Nothing moves under the hand:** a swipe never starts in a field, a form or a sheet, and one brought back turns nothing; typing over a filled number replaces it; the clock never redraws under an open log; a row acted on stays where it was; saving the day's food brings the cup into view and fills it.
**v6.1 (the visual judge's points):** the noon sun keeps clear of the words above it, stands over its own run while the run is on, and the moon is lost in its glare; Next reads on one baseline; the oak keeps off a gym day's first lift. **Reference's contents are alive:** each dotted leader ends in what is true today (race pace, this phase's easy band, Z2, runs logged, the half, the next run's shoe, Pro 4 km spent, today's kcal, the next long run's gels). Focus's window is taller where there are no gels to stand under it, and its figures are one size of type. A line in the serif keeps its figures in mono. The timeline's roundels stand off the edge of the glass, emblems still to come are quiet but legible, and the plan's figures share one title face. **The run card is its window (a second judge's best idea):** beside the distance stands the run in glass, one light a kilometre or the session's own shape, dark until it is run, lighting pane by pane through the run's own hours and all at once on the tick; it becomes the logged run's full window, and a course in the week's. It replaces the survey contours, the red speed lines, the long run's road and the separate shape strip (its words stay). **The log form is a ledger:** a line a figure, no boxes, the whole form on one screen. **Reference's race card is an ember** — near-black with the red at its foot — so the red is kept for race morning. While the run is on, the sun rides it small, both ends of its light showing. Study's violet and the other category colours are said quietly on ticks, medallions, roses and Week rows.
**v6.2 (the gauntlet: four specialists, then two fresh judges; the owner waived approval for this work):** where this and an older paragraph differ, this one stands. **The marathon has its own window:** forty-two lights and a sliver under one four-centred arch in stone, a mullion every 5 km and a round light where each gel is taken — dark on race morning's card, lit through the race, each light as bright as its kilometre was quick once splits are imported, and hung large over the recovery fortnight with the finish time in its light (it opens the race). The race card goes deep red at sunrise, never brighter than its glass. **The block is a nave:** the Plan page's Fig. II is thirty lancets standing to the height of the block's kilometres, glazed run by run; a finger dragged along the wall chooses a week and throws its light on the floor. It replaces the weekly bars, the stepper, the phase buttons, the seven day cells and the every-day wall (Fig. III). **The Week's seal** hangs under the sill on two ribbons, so the rose can be lit whole. **Gym Focus is the edge of the oak:** the session is the ring being laid, a segment a set, the current lift outlined in red; with no leg dose to choose it opens straight on the first lift. **The weights you carry** share one scale, each lift's change as a share of the weight it began at. **Quieter:** category colours are gone from the day, the clock and the Week (greys; the hue survives only in the hour-by-hour strips on Reference, and the chalice keeps its wine), the missed-run question is on the card and not in a box, and Reference's contents are a page. **Logging:** the plan's time is a grey hint and cannot be saved as a run; what is typed is kept on the phone (`draft-ISO`, never in the backup) until it is saved, deleted or started again; Save is white. **The recap** reads a run set by heart rate against its zone ("8 bpm over Z2 · set at 134–148") and says each figure once. **Now and Next:** on a run that carries gels, next is the next gel, held five minutes past its time; from 21:00 what is not ticked is named; the marathon counts down to its own pace's finish. **Race morning:** no tick and no log before the gun. **Ill — rest to Sunday** is on every run, gym and basketball card; it skips them all, leaves what is done and never the race, and one Undo waits until it is used or closed. **Motion:** a swiped day arrives from beside the finger; a banked run's total counts up as the sky comes back down.
**v5.17 (the owner's approval):** the Strength journey's column became the rings of an oak, and the journey starts on 12 Oct and runs on without an end — see The Strength journey above.
**v5.16.2 (the owner's call):** fat and carbs swap roles — fat is a quarter of the day and carbs the rest, never under the day's tier (fat gives way, to 20%, when the tier needs the room). The old split parked every spare calorie of an easy or gym day in fat (33–35% four days a week) and gave the Monday after the long run 4 g/kg of carbs, the day the glycogen goes back in.
**v5.16.1 (the owner's call):** Monday's anti-extension core is a barbell rollout — round plates, from the knees — because the gym has no ab wheel; same job, same 2×8–12.
**v5.9.4:** a wrapped Next title hangs under its first word, not its
emblem; the Now card's stars keep off its edge; a title that already names
its distance ("~21 km") is not given it again.
**The Kalendar (v5.4, redrawn v5.10):** a month on one page, from the More
sheet, laid out as a Book of Hours calendar page. At its head a tympanum
built from real data: the zodiac band split on the day the sun enters the
new sign (`DB.sunLongitude`), every night's moon round the arch, the
daylight as a glory behind a rising sun (its hours at the 1st and the last
day), and each day's run as a ray from the sun — as long as its distance,
grey easy, white long, red hard, faint while planned, lit once banked,
dashed where missed — the key days starred and a red hand at today. Below
it the days, a line to each: the date, the night's moon, the session named
(the key days by their own names in red, feasts beneath, a rest day's
quarter moon named), the km banked against the km asked, missed days
struck through, each week ruled off with its number and km (v5.8.2).
**Replay (v5.5):** a tap replays the firmament — a line sweeps from the
first day to NOW, each star lighting as it passes, the block counted up
beneath in the caption.
**The seal, stamped (v5.6):** the tick that completes the week presses
the wax seal onto the run card, once, with a splash.
**The pen and the candle (v5.7):** Focus inks its emblem stroke by stroke;
beside the gel times an hour candle burns down through the run, a ring per
gel, the next one lit and named ("Gel III in 23 min").
**The countdown wreath (v5.8, redrawn v5.10.1):** from the fourth Sunday
before the race the countdown numeral stands over an Advent-style wreath, a
candle lit each Sunday and the red centre candle at the gun — a leafy ring
seen from a little above, drawn back to front so the shaded wax candles
stand in the greenery, each lit wick carrying a white-hearted flame in a
soft halo.
**No zoom (v4.92.1, the owner's call):** the viewport, touch-action and a
tap guard keep the app at 1× — it is laid out for 390px and never needs it.
Red-letter days (the key days) have a ruled run card; a week with every
planned run done is stamped with a red wax seal; completed days in the
distance profile are lit candles. The serif is the system stack `--serif`
(Baskerville, Didot) and is never used for data.

**Motion (v4.75, one system since v4.93).** Every curve is a token
(`--ease-out` arrivals, `--ease-inout` travel, `--ease-spring` landings,
`--ease-soft` light); controls dip and spring back when pressed, a tick
fills with a spring, the More sheet rises and falls, paging slides with
the finger. Arrivals run once, on real navigation, and art below the
fold starts when it scrolls into view (the dial draws itself round the clock
and the hand sweeps to now); a tick or a minute's re-render never replays
them. Ambient loops are allowed only in the art — stars twinkle, candles
flicker, a rare shooting star crosses the night sky — and never on data (the
Now card's stars stay still). All of it sits behind `prefers-reduced-motion`.

## 4. Product intent (UX is yours to design)

First-principles design is welcome. These behaviours are the intent:

1. Opens on TODAY. The first thing visible is **Now / Next** — the block
   in progress and the next one or two.
2. **The day's run is the hero**: distance, session, shoe, pace visible
   without scrolling.
3. Two visual weights: fixed life (work, commutes, meals, sleep) renders
   quiet and thin; the variable stuff (runs, gym, cross-training, German
   active, study, reading) renders as full cards.
4. Tick-off only on doable blocks (runs, gym, XT, German active, study,
   reading). Ticks persist per date. No checkbox on lunch.
5. Primary navigation: Today + Week. The 30-week plan overview, the
   Kalendar (a month on one page as a Book of Hours calendar, v5.4/v5.10)
   and a reference page
   (paces/shoes/rules) live behind a secondary menu.
6. A NOW indicator that tracks the clock (minute refresh, date rollover).
7. Race countdown (weeks + days to gun) always one glance away, plus the
   next KEY date (TT → parkrun → 5k TT → half → rehearsal → race) as a chip on
   today.
8. **The app closes the loop (v3.0):** any run on or before today can be
   logged in two taps — time + avg HR (+ optional km override) on the
   run hero. The app computes pace and EF (m/min ÷ HR), stores it per
   date (`runlog-ISO`), includes it in backups, and trends EF on
   Reference with a sparkline. Prescription AND readback, offline.
   **EF is only ever compared within an effort class** (recovery / easy /
   long / quality / race), because a Z1 buffer run, a 30 km long run and
   a 4 km easy run return three different numbers for reasons that have
   nothing to do with fitness. One sparkline per class, never pooled.
   **Long runs also carry aerobic decoupling (v4.4)** — second-half EF
   against first-half EF, from two optional extra steppers (first-half
   pace, second-half average HR; the first-half HR is derived, since
   average HR is time-weighted). Under 5% sound · to 10% at the edge ·
   over that, read the day. It is the better long-run number precisely
   because it compares a run to ITSELF, so heat and route cancel where
   raw EF cannot.
   **Quality sessions by reps are read back rep by rep (v5.22)** from the
   imported track — pace and settled heart rate a rep, the zone against
   §10's prescription, the fade from first to last — and the next session
   of the kind carries that on its card. **Races and time trials get
   their equivalent times** at the other distances, never the marathon
   (rule 7).
9. Blocks may carry a structured pacing `table` (TT lap script, race
   splits) — rendered as a mono split table wherever the block renders.
   Content lives in data/plan.js like everything else.
10. **HR zones (v3.5)** are computed Karvonen-style from the athlete's
   own resting and max HR, edited in-app with steppers and stored in
   localStorage under `hr` — **never in the repo**: physiology is
   personal data (§1). Only the generic zone MODEL (%HRR bands, names,
   purposes) lives in data/plan.js. Reference shows the ladder plus the
   last logged run placed in its zone. Re-measure and update after any
   maximal effort. A logged run that held a heart rate above the stored
   max says so and points here (v5.24); the app never changes the max.

## 5. Fixed life scaffold (non-negotiable anchors)

| Anchor | When | Detail |
|---|---|---|
| Work | See scaffold eras below | Lunch 12:00–13:00. ~2h passive German listening. Quiet spells absorb study — never flat out. |
| Commute | Work days 06:45 & 16:30, ~15–30 min | German podcasts. |
| College | Tue → Mon (see eras) | Includes flexible study in free periods (08:00–15:00). |
| Dinner | Mon–Thu 18:30–19:30 | Fixed anchor. Never scheduled over. |
| Friday evening | Fri from ~15:30 through the evening | Standing plans, out; basketball happens from here. |
| Anki (German) | Daily, 15 min with breakfast | Non-negotiable. **Paused with all German from 10 Oct 2026** (see below). |
| Reading | Nightly 22:00–22:30 · Thu anchor 21:00–22:00 · Sun catch-up 19:30–21:00 | ~200 pages/week target. |
| Sleep | Lights out 22:30 every night | Wake 06:00 work days, 06:45 on the college day (Tue then Mon), 07:00 Fri, 07:30 weekend. |
| Basketball | Fri 19:00–21:00 | **Two sessions, not one.** 19:00 **1v1** (~500 kcal, ~6.5 METs) is real training — the block's only top-end and lateral work. 20:00 **shooting** (~350 kcal, ~4.5 METs) is active recovery. ≈10 km-equivalent combined. Flex the 1v1 half first (§12). |

**German paused (Oct 2026, the owner's call, "for the time being").** From
10 Oct every German block's time goes two-thirds to study, one-third to free
time (`PLAN.germanPause`); Anki, the commute podcasts and the work listening
stop. Everything below that mentions German describes the plan as written
and returns when the pause ends.

Weekly load budget for sanity: work 25.5h · college 7.5h · study ~12h ·
German total ~16–17h (only ~4–5.5h active; rest is passive/media/Anki) ·
gym 2–2.5h · running per plan · basketball 2h (~850 kcal ≈ 10 km-equiv:
1 hr training + 1 hr active recovery) · reading 6h.

**Scaffold eras (§16 Q1 answered, Jul 2026).** Life changes twice mid-block:
- **Wks 1–2** (until 12 Jul): as originally planned — **Tuesday is a
  college day** (08:00–15:00), easy run 16:15, Upper A 19:30.
- **Wks 3–11** (from 13 Jul): the Tuesday course finished. **Tuesday becomes a work
  day** (07:00–16:30) — the easy run slides to **17:10** (home off the
  16:30 commute), Upper A unchanged at 19:30. Study no longer needs its own
  Tuesday evening slot; it rides the quiet spells at work.
- **Wks 12–30** (from Mon 14 Sep, the second Monday): **College moves to
  Mondays.** Monday becomes the college day (08:00–15:00, wake 06:45) while
  keeping German active at 19:30 and no standard Monday run. From Wk 12
  Monday carries **Legs microdose · Pull · Core** 16:30–17:40 (see the
  rebuilt split below), and carries it unchanged to Wk 30 — the leg dose
  is scaled by Sunday's fatigue, not retired on a date. Tuesday stays a
  work day. Holiday/race weeks still override.
- **Punchbag retired (Jul 2026, from Wk 4):** Lower B moves off Saturday
  into Monday 17:10 for Wks 4–10 (day-after-long-run legs — Saturday
  stays fresh for Sunday); Wk 11 uses a 45-min maintenance session
  including core/calves (keep the hinge, lose the fatigue); from Wk 12
  the whole split is rebuilt (below). Wks 1–3 keep the original layout
  as lived.
- **Upper B moves Fri 13:00 → Sat 10:00 (Jul 2026, from Wk 4):**
  Fridays proved the fragile day (German + evening plans + basketball), and
  Base Saturdays are clear (Sat km is mostly 0 until ~Wk 11). Friday
  becomes gym-free; Wk 18 keeps the Saturday session after the parkrun;
  Wk 24 Saturday has no gym (half taper).
- **Tuesday's gym moves onto Wednesday (Sep 2026, from Wk 12):** push
  now sits AFTER the quality run on the same day, so the only two hard
  days in the week are the same two days. Tuesday becomes run-only and
  takes back the 19:30–21:00 study block that Wednesday gave up — a
  straight swap, net zero study hours.

## 6. Standard week templates (with times)

Run scheduling durations: easy pace ≈ 6.6 min/km · Wednesday quality ≈
6.1 min/km (includes ~10 min easy warm-up guidance) · Sunday long ≈
6.75 min/km. Add 15 min shower after every run.

### Monday — legs (Base) then the long gym day. No run in the standard week.
- **Wks 1–3 (as lived):** work scaffold · 17:00 punchbag · evening as
  below. (Punchbag retired from Wk 4.)
- **Wks 4–10 (work):** 06:00 Wake + Anki · 06:45 commute · 07:00–16:30
  Work · 16:30 commute · **17:10 Gym — Lower B** (moved off Saturday —
  day-after-long-run legs, RPE ≤ 7, never grind) · 18:05 shower + snack.
- **Wk 11 (as lived):** Lower B + core/calves (maintenance) 17:10–17:55.
- **Wks 12–30:** **Gym — Legs microdose · Pull · Core** 16:30–17:40 after
  college, then 17:40–18:30 shower + feet up. It is the week's longest
  session and its only lower-body work, and it is the same session for
  nineteen weeks — what changes is the leg DOSE, by the three-tier
  fatigue rule (below), never the date.
- **Every era:** 18:30 dinner · 19:30–21:00 German active study ·
  21:00–22:00 German media · 22:00 read · 22:30 sleep. The STANDARD
  Monday carries no run; special weeks may override it, and race week
  (30) does — Mon easy 5 at 16:15 (§9).

### Tuesday — easy run + Upper A (scaffold varies by era — see §5)
- **Wks 1–2 (college era):** 06:45 wake + Anki · 08:00–15:00 College (incl
  study periods) · home ~16:00 · **16:15 Easy run** · study until 18:30 · 18:30
  dinner · **19:30 Upper A** · wind down · read · sleep.
- **Wks 3+ (work day):** 06:00 wake + Anki · 07:00–16:30 Work (study in the
  quiet spells) · 16:30 commute · **17:10 Easy run (Tue km)** · shower ·
  18:30 dinner · **19:30 Gym — Upper A** (bench/row/OHP/dips/curls;
  drive over, no run-commute — legs are for running) · 20:45 wind down ·
  22:00 read · 22:30 sleep.
- **Wks 11 :** unchanged — Upper A 19:30–20:45, then wind down.
  Core + calves briefly sat here and was moved to Monday: it put calf
  loading ~20 h before the Wednesday tempo, the same mistake that had
  moved it off Saturday, aimed at a different session.
- **Wks 12–30: NO GYM.** Push moved onto Wednesday, after the quality
  run, so that the week's two hard days are the same two days. Tuesday
  is a pure Z2 day — run, eat, recover — and takes back the
  **19:30–21:00 Study** block Wednesday gave up.

Upper A (Wks 1–11 only): **bench 4×6–8 (pull-aparts 4×15–20 in the
rests) · row 4×6–8 · OHP 3×8 · weighted dips 3×8–10 · EZ bar curls
3×10–12 · face pulls 3×15** (see gym programming).
Week 23 special: the Tue run's first 5 km are the **Pro 4 fit-check**
(exchange window opens).

### Wednesday — quality run (the week's hard session)
Work day scaffold as Monday until 16:30 · **17:10 Quality run** (session
from §7, ~Wed km, Evo SL, warm up 10 min easy first) · quick shower ·
18:30 dinner ·
- **Wks 1–11:** **19:30–21:00 Study** (it took the old gym slot — any subject).
- **Wks 12–30:** **19:30–20:20 Gym — Push**, then wind down. The run
  always takes priority and the two are separated by dinner. Study
  swapped to Tuesday 19:30–21:00 — net zero study hours.

### Thursday — easy run + protected evening
Work day scaffold · **17:10 Easy run (Thu km) + 4×20 s strides** ·
**No plyo dose (Sep 2026):** Friday basketball already supplies jumps,
landings, cuts and accelerations, so extra impact at 40–65 km/week is
cost without benefit. Strides stay — they are running, not plyometrics.
Plyo returns post-race · shower + snack ·
18:30 dinner · **19:00–21:00 protected free evening** (the release
valve; flex ≤1h to study only on deadline weeks) · 21:00 deep reading
anchor · 22:00 read · 22:30 sleep.

### Friday — German + evening out + basketball. No run; no gym from Wk 4.
07:00 wake + Anki · **07:30 German active study** (end time by phase:
Base 12:00 · Build 11:30 · from Wk 23 and Taper 10:30) · lunch ·
13:00 free/errands (Upper B lived here 13:00–14:30 in Wks 1–3) ·
15:30 out — standing plans · **19:00 Basketball 1v1** then **20:00 shooting**
(unless the week says skip — §7/§9) · evening free, out · 22:00 read · sleep.

### Saturday — buffer run + study
07:30 wake + Anki · 08:00 breakfast · **08:30 Recovery buffer run (Sat km, Z1)**
— if Sat km = 0 (most of Base): no run ·
after the run: **Wks 1–3 (as lived): Lower B ~50 min** — and **no leg
or calf work on any Saturday from Wk 4 onward**. The day before the long
run stays fresh; that is the whole reason Lower B left Saturday, and
the same reason Core + calves ended up on Monday (v4.1) rather than
Tuesday — see the gym programming block below ·
**10:00 Gym — Upper B** (Wks 4–11; Fri 13:00 in Wks 1–3) or
**10:00 Gym — Light upper** 10:00–10:50 (Wk 12+) · shower ·
12:00 lunch · 13:00–16:30 Study (any subject) · 16:30 free (social/hobbies) ·
19:00 dinner (carb-forward from Wk 14 whenever tomorrow’s long run
≥ 22 km) · free evening · 22:00 read · 22:30 sleep.

### Sunday — long run + reading
07:30 wake + Anki · 08:15 porridge + coffee (fuel) · **08:30 LONG RUN**
(session from §7) · shower + big refuel · study from ~13:30 (start
shifts later after the biggest runs; end 16:30) · 17:00 German media
(film/series in German) · 18:00 dinner · 18:30 free · 19:30–21:00
Sunday reading catch-up · 21:00 wind down (reading IS wind down) ·
22:00 read · 22:30 sleep.

### Phase deltas summary
- Fri German active end: 12:00 (Base) → 11:30 (Build) → 10:30 (Wk 23+ and Taper).
- Mon gym: punchbag (Wks 1–3, retired) → Lower B 17:10 (Wks 4–10) →
  Lower B maintenance (Wk 11) → **Legs microdose · Pull · Core 16:30
  (regular weeks from Wk 12)**. The full session runs through Wk 22,
  then the explicit maintenance template below takes over. Holiday and race
  weeks remain exceptions.
- Sat gym: Lower B (Wks 1–3 as lived) → Upper B (Wks 4–11) → **Light
  upper from Wk 12**. No lower-body or calf work on a Saturday ever
  again — Saturday is the long run's rest day, and from Wk 12 it is also
  the LIGHTEST of the three sessions.
- Tue gym: Upper A (to Wk 11) → **none from Wk 12**. Tuesday is a pure
  Z2 day; it takes back the Wednesday study block in exchange.
- Wed gym: none (to Wk 11) → **Push 19:30 from Wk 12**, after the
  quality run and after dinner. Putting the only pressing session on
  the day that is already hard keeps the week's hard days to two.
- **Wk 8 (TT week) carries no leg work and deloads both upper days.**
  The only race week in the block that still had a Monday Lower B, and
  only by accident of the era boundaries — 17 (now 18), 24 and 30 were
  all in the Wk 17+ era where Monday was then the zero day. The clash is with
  Tuesday's 4×400 rehearsal ~20 h later, not with Friday. Lower B is
  insurance rather than progression, so a week off costs nothing.
- **Gym deload on cutback weeks from Wk 13** (wks 13, 21 — 18 and 25
  sit inside other rules): both upper sessions halve their SETS, floor
  of 2, **load unchanged**. Strength holds on ~a third of the volume
  that built it, so cutting sets costs almost nothing while the fatigue
  and connective-tissue load come off — and a cutback week is for
  adapting, not merely for running less. Cutting weight is what loses
  strength; cutting sets is what sheds fatigue. Before Wk 13 the running
  is small enough that the gym should just keep building.
- Gym intensity from Wk 23: both upper sessions labelled **maintenance**
  (reduced sets, keep the strength). Race week (30): no gym at all.
- Lean bulk pauses ~Oct–Jan: eat maintenance-plus to fuel mileage.

### Gym programming (exact sessions)
Strength serves the marathon: low volume, decent intensity, zero leg
fatigue near key runs. Compounds first, nothing to failure. The brief:
**functional fit legs, aesthetic fit upper body** — pulling volume kept
close to pushing (rear delts + pull-aparts are shoulder insurance AND
the 3D look).

**THE SPLIT WAS REBUILT AT WK 12 (Sep 2026, athlete's call), and again in
its final form later that month.** Lower B is gone as a session. Three
sessions become **Monday long day / Wednesday push / Saturday light
upper**, and the only leg work in the block is a supplemental microdose
appended to Monday — the one day it is legal: day-after-long-run legs,
two days clear of the Wednesday tempo, six clear of Sunday. **The two
hard days of the week are Wednesday and Sunday, and the gym never adds
a third**: push goes on Wednesday precisely because Wednesday is already
hard. Weeks 1–11 keep the original gym templates. The explicit Wk 23+ maintenance
and holiday exceptions below take precedence over the general split.

**The evaluation criterion (athlete's own words):** do not judge this
programme by bodybuilding standards alone. Judge it by whether it
improves or preserves strength and physique **without compromising the
quality of the running programme**. The running structure is fixed; the
gym bends around it.

- **Legs microdose · Pull · Core — Mon 16:30–17:40, Wks 12–30.**
  Legs FIRST, then pull. Compounds at 2 RIR, never to failure.
  · leg press 2×5–6 @ 2–3 RIR · seated leg curl 2×6–10 @ 2–3 RIR ·
  straight-leg calf raises 2×8–12 · seated calf raises 2×10–15 (soleus)
  · pull-ups 3×6–10 · chest-supported row 3×6–10 · rear-delt fly
  3×12–20 · hammer curls 2×8–12 · barbell rollout 2×8–12 · Pallof press
  2×10–15/side.
  **The three-tier leg rule — this is what scales the dose, not the
  calendar:** normal week → 2 sets of each of the four leg movements ·
  after a brutal Sunday (very long, MP-heavy, or legs still battered)
  → halve it, 1 set of each · sharp or one-sided pain, joint or tendon
  pain, or altered running mechanics → skip the lower-body work
  entirely, upper only. One missed week of leg strength beats
  compromising Wednesday, Friday, Sunday or your health. The success
  metric is not "did I destroy my legs" but "did I expose them to
  useful force without costing the week's running".
- **NO RDLs, and no barbell hinge, for the whole block.** The eccentric
  hamstring and erector cost is simply the wrong purchase at 40–65
  km/week. The seated leg curl buys the same hamstring strength for a
  fraction of the systemic price, and the leg press buys quadriceps
  force with the spine unloaded and the stretch shortened. This is why
  the leg dose can stay in all 30 weeks where Lower B could not.
- **Push — Wed 19:30–20:20, Wk 12+:** bench 3×5–8 @ ~2 RIR · OHP
  2×6–10 · weighted dips 2×8–10 · lateral raises 3×12–20 · rope
  pushdowns 2×10–15. **After the quality run, and the run takes
  priority** — separate them by a few hours where possible (dinner
  does it). No lower body here, which is exactly why it costs the run
  nothing.
- **Light upper — Sat 10:00–10:50, Wk 12+:** incline DB press 3×8–12 @
  2–3 RIR · chin-ups 2×6–10 · chest-supported row 2×10–12 · lateral
  raises 3×12–20 · EZ bar curls 3×8–12 · rope pushdowns 3×10–15 ·
  hanging leg raises 2×10–15. **No legs · no calves · no RDLs · no
  squats · no heavy unsupported rows · no grinding · no failure · and
  nothing extra because you feel good.** Productive upper body at very
  low systemic cost — Saturday belongs to Sunday.
- **Every pattern is still hit twice a week** (press Wed + Sat, pull Mon
  + Sat), so nothing was lost by dropping to three sessions; the pulling
  volume stays level with the pushing, which is the §6 brief.

**As lived, Wks 1–11 (kept for the record, not prescribed forward):**
- **Upper A — Tue 19:30:** bench 4×6–8 · band pull-aparts 4×15–20 · row
  4×6–8 · OHP 3×8 · weighted dips 3×8–10 · EZ bar curls 3×10–12 · face
  pulls 3×15.
- **Upper B — Sat 10:00 (Fri 13:00 in Wks 1–3):** incline bench 4×8–10 ·
  pull-ups 4×max · lateral raises 4×12–15 · rear-delt flyes 3×12–15 ·
  hammer curls 3×10–12 · rope pushdowns 3×10–12 · hanging leg raises
  3×10–15.
- **Lower B — Mon 17:10:** deadlift 3×5 @ RPE 7 · RDL 3×8 light ·
  step-ups 2×10/leg · calf raises 3×15 · plank 3×45s. Maintenance 2×5 in
  Wk 11; replaced at Wk 12.
- **Core + calves — folded into Monday's Lower B (maintenance), Wk 11:**
  straight-leg calf raises 2×15 · bent-knee calf raises 2×12 (soleus —
  the marathon muscle) · plank 3×45s · side plank 2×30s/side · dead bugs
  3×10 · glute bridges 2×15, on top of the deadlift/RDL hinge. **Monday
  was the right day and the only one:** day-after-long-run legs, two days
  clear of the Wednesday tempo, six clear of the Sunday long run. It was
  moved off Tuesday (v4.1) because it had been loading calves ~20 h
  before the tempo. From Wk 12 the calf and trunk work is absorbed into
  the Monday microdose and carries on all block.

- **NO plyometrics for the whole block (Sep 2026, athlete's call).**
  The Tue/Thu skipping-or-pogo dose is retired. Friday basketball
  already supplies jumps, landings, cuts and accelerations twice over,
  so extra impact at 40–65 km/week is cost without benefit. Strides
  stay — they are running, not plyometrics. Plyo returns after the race
  alongside jump work.
- **Session rules:** ramp 2 warm-up sets on the first lift · top of the
  rep range on every set → +2.5 kg next week (upper work only; the leg
  microdose holds at 2–3 RIR, it is exposure not progression) · rest 2–3
  min on compounds, 60–90 s on accessories · nothing to failure.
- **Maintenance from Wk 23:** use the explicit reduced templates in
  data/plan.js. Monday is leg press 1×5, seated leg curl 1×8, pull-ups
  2×6, chest-supported row 2×8 and rear-delt fly 2×15, at 3 RIR.
  Calf raises, curls and core are omitted in this maintenance template.
  The existing sharp/one-sided pain, joint/tendon pain or altered-mechanics
  rule still removes lower-body work. Wednesday and Saturday likewise use
  their authored maintPlan lists, not a blanket two-set substitution.
- **Holiday weeks 26–27 are explicit exceptions:** Monday stays fully off;
  Tuesday retains the authored 11:00–12:00 Upper A maintenance session.
  Wednesday has no gym; Saturday uses Light upper maintenance. The regular
  Monday/Wednesday/Saturday split resumes after the holidays.
- **Race week (30):** no gym at all.

## 7. The 30-week block

Columns: week · dates · phase · weekly km · long run km · Wednesday
session · Sunday session · flags/notes.

| Wk | Dates | Phase | km | LR | Wednesday | Sunday | Notes |
|---|---|---|---|---|---|---|---|
| 1 | 29 Jun–5 Jul | Base | 15 | 8 | Easy + strides | Long 8 easy | Settle into 4 runs/wk, all conversational |
| 2 | 6–12 Jul | Base | 17 | 9 | Easy | Long 9 easy | |
| 3 | 13–19 Jul | Base | 19 | 11 | Easy + strides | Long 11 easy | |
| 4 | 20–26 Jul | Base | 16 | 8 | Easy | Long 8 easy | CUTBACK |
| 5 | 27 Jul–2 Aug | Base | 21 | 12 | Easy + strides | Long 12 easy | |
| 6 | 3–9 Aug | Base | 24 | 13 | Easy | Long 13 easy | |
| 7 | 10–16 Aug | Base | 29 | 15 | Tempo 10 min steady | Long 15 easy | First tempo |
| 8 | 17–23 Aug | Base | 23 | 11 | Easy | Long 11 easy | CUTBACK · **2-MILE TT Fri** · Tue 400s rehearsal (§9) |
| 9 | 24–30 Aug | Base | 34 | 16 | Tempo 15 min | Long 16 easy | |
| 10 | 31 Aug–6 Sep | Base | 38 | 18 | Tempo 20 min | Long 18 easy | Base complete |
| 11 | 7–13 Sep | Build | 41 | 19 | Tempo 2×10 min @ threshold | Long 19 easy | Build begins |
| 12 | 14–20 Sep | Build | 43 | 21 | Tempo 25 min continuous | Long 21 easy | |
| 13 | 21–27 Sep | Build | 35 | 16 | Easy + strides | Long 16 easy | CUTBACK |
| 14 | 28 Sep–4 Oct | Build | 42 | 22 | 5×3 min @ threshold | Long 22 — last 6 @ MP | First MP work; study modules start |
| 15 | 5–11 Oct | Build | 45 | 24 | Easy 6 (back from illness) | Long 24 — last 6 @ MP | Wed eased after illness (see below) |
| 16 | 12–18 Oct | Build | 50 | 26 | 4×5 min @ threshold | Long 26 — last 8 @ MP | |
| 17 | 19–25 Oct | Build | 50 | 26 | Tempo 30 min | Long 26 — 2×5 @ MP | Swapped with 18 (see below) |
| 18 | 26 Oct–1 Nov | Build | 36 | 16 | Easy 5 (race week) | Long 16 easy — recovery | CUTBACK · KEY · **PARKRUN 5K PB Sat** · no basketball |
| 19 | 2–8 Nov | Build | 54 | 28 | 6×3 min @ threshold | Long 28 — last 10 @ MP | |
| 20 | 9–15 Nov | Build | 58 | 30 | Tempo 2×15 min | Long 30 — 12 @ MP | KEY · first 30 km |
| 21 | 16–22 Nov | Build | 46 | 22 | Easy + strides | Long 22 easy | CUTBACK · KEY · **5K TIME TRIAL Sat** (second go, §9) · Wed 400s rehearsal · no basketball |
| 22 | 23–29 Nov | Build | 56 | 28 | Tempo 30 min | Long 28 — last 10 @ MP | KEY · racer arrives, keep boxed |
| 23 | 30 Nov–6 Dec | Build | 60 | 30 | Tempo 2×15 min | Long 30 — last 12 @ MP (Evo SL) | KEY · peak volume · Pro 4 fit-check Tue |
| 24 | 7–13 Dec | Build | 35 | 21 | — | — | KEY · **TUNE-UP half** · no basketball (see §9) |
| 25 | 14–20 Dec | Build | 46 | 22 | Easy | Long 22 easy | CUTBACK · optional Pro 4 parkrun Sat (controlled) |
| 26 | 21–27 Dec | Build | 56 | 26 | Tempo 20 min | **DRESS REHEARSAL 26 km — last 14–16 @ MP (Pro 4)** | KEY · off work · Christmas Fri · no basketball |
| 27 | 28 Dec–3 Jan | Build | 58 | 30 | Easy + strides | **PEAK 30 km easy/steady (Evo SL) — cap at 3h20, run by time** | KEY · off work · NYD Fri · no basketball |
| 28 | 4–10 Jan | Taper | 40 | 18 | Easy + strides | Long 18 — mid 6–8 @ MP (Pro 4 sharpener) | KEY · taper begins |
| 29 | 11–17 Jan | Taper | 28 | 13 | 5×3 min @ MP | Long 13 easy | Fresh is the goal |
| 30 | 18–24 Jan | Taper | 15 | 42.2 | — | — | **RACE WEEK** (see §9) · no basketball |

**Base rebalanced (Aug 2026, wks 7–13).** Weekly km raised (27→29 ·
21→23 · 29→34 · 33→38 · 36→41 · 40→43 · 32→35) with every long run
unchanged, pulling the long run's share of the week from ~55–64% down
toward ~47–50%. All growth lands in the Tue/Wed/Thu runs (they were
2–4 km against a 13 km long run — too short to build anything). Build
weeks from 14 stay as planned: their share is already ~50%, normal for
a schedule-constrained marathoner.

**Back from illness (Oct 2026, the athlete's call).** Ill after the wk 14
Wednesday session: Thursday, Saturday and the Sunday 22 km were lost, and
Tuesday 6 Oct was the first run back. Wk 15's Wednesday tempo becomes an
**easy 6** (Ghost, Z2; stop at 4 km if the heart rate runs high; strides
only if fully well) that suits either a first good day or one still at
80–90%; Tuesday keeps the 7 it was planned at, and **Sunday's 24 with the
last 6 @ MP stays as written** — the athlete expects to be fully fit by
then. The week lands 45. The **parkrun moves back a week to Sat 31 Oct**:
weeks 17 and 18 change places, so the race keeps its cutback, easy days
and basketball-free Friday, and the build reads 15 · 16 · 17 then the
cutback — the illness week having been the rest. Block total 1,176.5 km.

**Ill again (Nov 2026, the athlete's call to adjust; the plan stays).**
Ill from Thu 12 Nov after the wk 20 tempo: nothing until Wed 25 Nov but
3 km on the 18th, so the wk 20 30 km, all of wk 21 (the 5k time trial
too) and most of wks 22–23 were lost. Back from 25 Nov: 5.6 easy, 24
(with MP blocks) on 29 Nov, 4 on 5 Dec and 21.3 on 6 Dec — easy pace and
heart rate where they were, the MP finish ~5:20–5:40 at the top of Z3
against 5:13 on 8 Nov. **The weeks ahead are left as written**: from the
half they already climb 35 → 46 → 56 → 58 with the dress rehearsal and
the first 30 km still to come, which is the rebuild a fortnight off
needs, and putting the lost 30s back would cram. Three data changes:
the **Pro 4 fit-check**, missed on Tue 1 Dec, moves to **Tue 8 Dec**
(wk 24, the first 5 km of the easy 6); the **tune-up half opens
controlled** (first 5 km at 4:35–4:40/km, race from 10 km); and its
caveat now names the illness, not a peak week that did not happen.
Weeks 20–24 carry as-lived notes.

## 8. Daily distance algorithm

rest = weekly km − long run.
Wed = round(rest × 0.32), Tue = round(rest × 0.30), Thu = round(rest ×
0.24), each with a minimum of 2. Sat = rest − Wed − Tue − Thu.
If Sat < 2: add Sat into Tue and set Sat = 0 (no Saturday run; full rest
before the long run). These four + the long run must equal weekly km
(±1 acceptable from rounding on the smallest weeks).

## 9. Special weeks & templates (override the standard day)

**Week 8 — 2-mile time trial (Fri 21 Aug, at the track).** The one
sanctioned benchmark before October, on an 8-lane certified 400 m
surface — Friday-only access sets the day, **16:30** sets the shape:
late afternoon is the circadian peak for performance, and it leaves the
German block intact. **Tue: 4×400 m pacing rehearsal** (Evo SL, 1:36–1:37
each — 4:00/km, 400 m jog recoveries, ~5 km total) — the only speed work since
June, so the legs meet goal lap pace once before race day; do not race
it · Wed easy 2 km · **Thu shakeout 2 km + strides** (priming, not full
rest — the same way wks 24 and 30 open their race days) · Fri: German
07:30–12:00 as normal · carb lunch 12:00 (~3.5 h out) · top-up snack
14:30 · 15:00 travel · 16:00 warm-up 2 km + strides · **16:30 2-MILE
TIME TRIAL in the Evo SL** — 8 laps, lane 1, **target 12:48** (4:00/km,
re-anchored Aug 2026 from ~13:00 on the athlete's call). THE SCRIPT:
laps 1–2 in 1:37, controlled but not crawling · laps 3–5 hold 1:36 ·
lap 6 is the decision at 1:35 — still controlled? start winding up ·
lap 7 1:34, lap 8 everything. First half 6:26, second half 6:18 — a
negative split by design. The 8-lap board reads 12:44; the 2-mile
finish is ~18 m further on in lane 1, about 4 s. Nothing before lap 6
can win it; everything before lap 6 can lose it (the classic 2-mile
death is opening at mile pace and dying by lap 5 — a fast day shows up
in the LAST two laps, nowhere else). **Bail-out:** if 1:36 already feels
like work by lap 3, settle to 1:38 and race the back half — a
controlled 13:00 beats a blown 13:40, and the number still recalibrates
the zones.
Log the peak HR from the final lap — it recalibrates every training
zone · cool-down · home 18:00 refuel · **basketball shooting
only** · **Sat run dropped** (Upper B stays) — the cost of an all-out
effort, and it clears a full rest day before Sunday. Sun long run 11 km
eased: legs heavy for 2–3 km, run by effort ~15–20 s/km slower than
usual. Week lands ~23 km on the cutback.

**Week 18 — parkrun PB (Sat 31 Oct; moved from Wk 17, Oct 2026).** Wed: easy 5 only. Thu: easy 4 +
strides. Fri: NO basketball ("fresh legs for the race"). Sat: light
breakfast 90 min before · travel + 2 km warm-up + 3–4 strides · **09:00
PARKRUN 5K all-out PB in the Evo SL** · even splits, don't sprint km 1 ·
cool-down jog · light upper 10:30 (legs are done — ride the PB high) ·
normal study afternoon. Sun: easy 16 recovery.
*As lived:* run solo on the track instead (Oct 2026) — out 11 s fast,
on the sub-20 line at 4.1 km, stopped on a gag, the night after
basketball. Hence Week 21.

**Week 21 — 5k time trial, the second go (Sat 21 Nov; the owner's call,
Oct 2026).** Tue easy 7 · **Wed 7 with the pace rehearsal: 4 × 400 m in
exactly 1:36** (4:00/km, the sub-20 lap; 400 m jogs; Evo SL) — the first
attempt was lost in its first 400 m, so the legs meet the lap once before
Saturday, as they did before the August 2-mile; do not race them ·
**Thu easy 5, then 2 × 200 m in exactly 48 s** (the card's 200 m check;
controlled, walk back) — added Nov 2026 ·
Fri: NO basketball · Sat: breakfast ~2½ h out (anything within 90 min
light — no milk, nothing dense; caffeine with breakfast) · travel ·
2 km warm-up + 3–4 strides, clear the throat · **09:30 5K TIME TRIAL in
the Evo SL** — lane 1, 12½ laps from the 200 m start · **the 200 m
check: 0:48, and 0:45 or quicker means ease off now** · 1:36 laps to
1 km, 1:35 if controlled, lap 10 the decision, the last 1½ laps
everything (the card ends 19:46; the sub-20 line is 1:36 every lap) ·
a gag: ease off half a lap, spit, go again · cool-down · light upper
11:00 (deload — it is a cutback). Sun: long 22 easy by heart rate, cut
to 18–20 if the legs stay heavy. The week keeps 46 km with the 5k
counted in place of the Saturday buffer run.

**Week 24 — tune-up (Sun 13 Dec).** Mon: the Monday session as normal
(maintenance dose by then — six days out, with one set each of leg
press and seated leg curl), study eased.
Tue: easy 6. Wed: easy 5 + strides — push as normal, it is maintenance
by Wk 23. Thu: REST. Fri: NO basketball. Sat:
3 km shakeout · race prep (kit, pacing plan, early carb dinner). Sun:
**TUNE-UP HALF ~21 km, raced honest** — this sets the marathon target
(§10).

**Week 25 Saturday:** optional parkrun in the Pro 4 at a controlled
80–90% (shoe familiarisation, NOT all-out) — or easy 4 km.

**Holiday template (Wks 26–27, off work Mon–Fri).** Wake 08:00 · Anki ·
breakfast · run of the day at ~09:30 (Mon: full rest, no run) ·
free time through the day · one light study block ~90 min · free
evening · read 22:00. Christmas Day (Fri Wk 26): full rest, no
Anki guilt. New Year's Day (Fri Wk 27): rest — peak 30 km is in two days.

**Week 30 — race week, day by day.**
- Mon: college · easy 5 (16:15) · free evening, feet up.
- Tue: work · easy 4 (17:10) · study 1.5h (19:30, the gym slot) · NO gym.
- Wed: work · easy 4 + strides · study light.
- Thu: work · shakeout 3–4 km (last run at home) · pack.
- Fri: **TRAVEL DAY** — 05:30 wake, fly UK → Larnaca (~4.5 h) + ~45 min
  transfer to Nicosia. **Race kit, Pro 4s, gels and number in hand
  luggage, never the hold.** Check in, 20-min shakeout walk, familiar
  dinner, lights out 22:00. No German block, no basketball.
- Sat: 08:00 big carb breakfast · 09:30 number collection (then off the
  feet — no sightseeing) · **11:00 2 km leg-loosener + strides in full
  race kit** · carb lunch · feet up · early carb dinner 16:30 · final kit
  layout + two alarms 17:30 · **lights out 20:15** (brutal, but the alarm
  is 04:15; 20:15 local is 18:15 UK).
- Sun RACE DAY: **04:15 alarm** · 04:30 porridge + coffee (~2h15 before
  the gun — the same breakfast as every long run) · 05:00 kit, vaseline,
  throwaway layer (6–10 °C and dark) · 05:45 walk to Solomou Square ·
  06:00 bag drop + toilet queue · 06:20 warm-up 1 km + strides ·
  **06:45 MARATHON 42.2 km — Pro 4 · the pace the half set (4:44/km for
  the sub-3:20) · gentle negative split, 4:46s out and 4:42s home · gel
  every 25 min, 7 of them (~55 g carbs/h; an 8th if racing 3:30 or
  slower), carried not scavenged from the course · sunrise 06:50, you
  run into it · Athalassa false flats run by effort not pace · dress for
  the finish (low teens), not the start** · finish ~10:05, free recovery
  massage, food, warm kit · celebrate · eat again · early night.

**Course & conditions (Nicosia).** Solomou Square → Griva Digeni →
University of Cyprus → Athalassa National Park → Venetian Walls and Old
Town → finish Eleftheria Square. ~120 m total climb — genuinely flat.
January: gun in twilight at 6–10 °C, finishing into the low teens.
Cyprus is UTC+2, so 06:45 local is 04:45 UK body clock — fly out Friday
at the latest and shift bedtime earlier in the days before.

## 10. Paces & the recalibration rule

| Type | Pace |
|---|---|
| Easy / long-run base | by phase — see the band table below |
| Race target (sub-3:20) | **4:44 /km** — raced by the clock |
| Marathon pace in training | **steps down by HR** — the MP ladder below; trains in Z3 |
| Tempo / threshold | **by HR — Z4** (pace band 5:05–5:20 is a 4:00-goal estimate only) |
| Fallback (sub-3:30) | 4:58 /km |
| Floor (3:45) | 5:20 /km |

**Re-targeted Oct 2026 (the athlete's call, on the block's evidence).**
A 13:00 two-mile (Aug), 25 continuous minutes at 4:21/km threshold
(Sep) and ~0% aerobic decoupling on two 22 km long runs (Sep) put the
"engine" at VDOT ~47–48 — a 3:17–3:21 marathon on the tables — and the
decoupling says the endurance discount is smaller than a first-timer's
usual 5–10%. The honest gap: the marathon-specific evidence (the 11 Oct
MP finish, 5:16/km at the top of Z3, two weeks after an illness) is
still ~30 s/km short of 4:44. So the target is the bet, the fallback
and floor are kept, and nothing is raced that the half has not earned.

**The MP ladder.** MP is earned, not assumed: each long run's MP
segment runs at its step (`PLAN.mpSteps`) — Wks 14–15 at 5:20 as lived,
then 5:05–5:10 (Wk 16) · 5:00–5:05 (17) · 4:55–5:00 (19) · 4:52–4:57
(20) · 4:48–4:53 (22) · 4:45–4:50 (23), and from the tune-up on, the
race pace the half sets. The heart rate moves it: held in Z3 with no
fade → the next MP session 5 s/km quicker; touched Z4 or faded → hold;
ran in Z4 → back 5 s/km. The ladder is the plan if every session holds;
the heart rate is the authority. **The app applies this to the log
(v5.20):** the pace the run card asks for is the one the last logged MP
segment earned — an average within 3 bpm of the Z4 line counts as having
touched it — and never one quicker than the ladder's step for the week.

The Week 24 half sets race pace: **under 1:35 → sub-3:20, race 4:44 ·
1:35–1:39 → sub-3:30, race 4:55–4:58 · 1:40–1:43 → 3:35–3:38, race
5:05–5:10 · 1:44–1:46 → 3:45, race 5:20 · ~1:50 → 3:55–4:00.** A
durable runner earns ~2.10–2.12 × the half. Race-day pacing is a gentle
negative split — first half slightly easier than goal. Caveat: the
half comes two and a half weeks after the fortnight lost to illness
(12–24 Nov, §7), and some of what that cost comes back by January —
read a near-miss generously.

**Easy pace by phase.** A single 6:20–6:50 band for all 30 weeks hid the
one thing 30 weeks of aerobic work is supposed to move. `band` is the
legal range on any day; `good` is what a clear, 7/10 day on the
benchmark route should return.

| Weeks | Band | Clear day, 7/10 |
|---|---|---|
| 1–6 | 6:13–6:38 | **6:18–6:28** |
| 7–13 | 6:10–6:35 | **6:15–6:25** |
| 14–20 | 6:07–6:32 | **6:12–6:22** |
| 21–27 | 6:04–6:29 | **6:09–6:19** |
| 28–30 | 6:04–6:29 | **6:09–6:19** (same clock, lower HR) |

The band shifts only ~9 s/km across the whole block, and that is
deliberate: easy pace is anchored to marathon pace, and re-anchored to
**MP 5:20** when the target moved in Aug 2026. It is also validated
against his own measured Z2 (~6:13–6:23 heat-corrected), so it now
describes what he actually runs rather than what a goal implied.

**The band is a description, not a target.** If the clock and the talk
test disagree, the talk test wins (rule 1). Measured against real runs
(Aug 2026, heat-corrected), genuine Z2 returns ~6:13-6:23/km - at or
just under the band's fast end. That needs no change: **running under
the band at correct Z2 HR is fine; running over it to hit a number is
not.** The band cannot be dropped to match without breaching the
>=35 s/km guard against MP - which was a statement about MP, not about
easy pace. Resolved Aug 2026: MP moved to 5:20 and the bands re-anchored
with it.

**Marathon pace is the one exception to HR-led prescription.** Easy (Z2)
and threshold (Z4) are physiological states, so HR defines them. MP is a
*performance* target — the pace endurance and fuelling let you hold for
42.2 km — so it is trained toward, not found. On race day it is run by
the CLOCK: cardiac drift adds 10–20 bpm over 3–4 hours, so racing to an
HR number would mean starting too fast and fading, the exact opposite of
the negative split (§9).

**But MP has an HR correlate, and it is a live recalibration signal.**
Marathon effort sits ~72–80% HRR = **154–169 = Z3**, which is precisely
what the zone model calls Z3. So from Wk 14, when MP segments start:
if 5:20/km comes back **below Z3**, the prescribed pace is still too slow;
if it comes back in **Z4**, it is too fast for this stage and wants easing
back. Either way that is hard evidence months before the tune-up. Rule 7 still owns the
final call; this just means December is not the first time we look.

**Quality runs are prescribed by heart rate, not pace (Aug 2026).** The
5:05–5:20 threshold band was derived from the old 4:00 goal, and the first
tempo (12 Aug) showed it sits a full zone low: 4:56/km returned 77% HRR
(Z3 steady), so the prescribed band would have delivered no
threshold stimulus at all. **The readout is now MEASURED, and measured with its
CONDITIONS attached.** The first tempo genuinely run in Z4 (26 Aug, 83%
HRR) returned **4:44/km raw at feels-like 25 °C = 4:28/km corrected**, so
the clear-day band is **4:25–4:40/km**. Add ~0.5%/°C above 15 °C before
comparing — at 25 °C that same effort reads 4:40–4:55, and a tempo coming
back slow in the heat is the correction working, not a failed session. Heat moves it further still. **Run tempos at
Z4 and let the pace be whatever it is** — HR self-calibrates for
fitness and weather together, and it does not require guessing a
threshold pace before the December tune-up has spoken (rule 7).

**Benchmark run — Thursday easy, km 2–4, before the strides.** Same
route every time, Ghost (never the Evo SL), 8–15 °C, wind under
~15 km/h, 7+ hours sleep, 2+ hours after food, and never the day after
the long run. Log average pace **and average HR** over km 2–4, plus the
temperature — **the run log takes air temperature as a third stepper
(v3.6), because without it every pace-at-HR comparison is really a
weather comparison.** Expect pace at the same HR to improve ~5–8 s/km
per 4-week block early in Base, easing to ~2–4 s/km by peak Build.
Above 18 °C add 10–20 s/km before comparing; above 24 °C it is not a
benchmark at all, and the app excludes such runs from the EF trend
rather than letting them drag it down.
**Pace improving while HR climbs is not fitness** — that is Sunday's
session being spent on a Thursday.

## 11. Shoe rotation & the Pro 4 budget

| Shoe | Size | Job |
|---|---|---|
| Brooks Ghost | UK 9.5 | Easy, recovery, buffer runs |
| Adidas Evo SL | UK 9.5 | Quality, MP work, peak long run, Oct parkrun |
| Adidas Adios Pro 4 | UK 10 | **Race + rehearsals only** |

Pro 4 outings (≈50 km lifetime cap before the race): Wk 24 Tue 5 km
fit-check (moved from Wk 23, lost to illness) → optional Wk 25 controlled parkrun → Wk 26 dress rehearsal
(26 km, last 14–16 @ MP) → Wk 28 sharpener (mid 6–8 @ MP) → race-week
shakeout → RACE. Every unplanned easy km in them is bounce borrowed
from mile 22.

## 12. Rules of the block

1. Easy means easy — conversational, or you're stealing from Wednesday
   and Sunday.
2. Cutback weeks are training. No junk km because the number looks small.
3. **Basketball is two sessions, not one.** The **1v1 hour** is real
   training (~500 kcal — the block's only top-end work, since running is
   98% Z2, and its only lateral loading, since running is purely
   sagittal). It repeatedly reaches Z4/Z5, so it is also a genuine
   VO2max stimulus, and after the block — on ~3 easy runs a week — it
   becomes the *keystone* session that holds VO2max and therefore the
   sub-21 5k / sub-45 10k targets. **It is also the block's plyometric
   dose** — jumps, landings, cuts and accelerations, an hour a week —
   which is why the Tue/Thu skipping-and-pogo micro-dose was retired
   (Sep 2026) rather than kept alongside it: at 40–65 km/week that was
   impact cost with nothing left to buy. The **shooting hour** is active
   recovery (~350 kcal, about a brisk walk). Flex the 1v1 half first:
   least marathon-specific, highest ankle risk. Both OFF on weeks 18,
   21, 24, 26, 27, 30.
4. **Fuelling is a skill, and the interval IS the carb rate.** A 40 g gel
   is ~23 g carbs, so "every 35 min" literally means 39 g/h, every 30
   means 46, every 25 means 55. Guidance for efforts over 2.5 h is
   60–90 g/h, so one flat interval under-fuels the long end. Tiered:
   runs over 90 min → every 35–40 min (the learning dose, from Wk 7 —
   gut training takes weeks); runs over 2.5 h → every 30 min; **the card
   converts the rate into that day's actual schedule** (count + clock
   times), because a rate asks for arithmetic at km 8 and a schedule does
   not; **race day
   → every 25 min, 7 gels for a 3:20 (the last at ~37 km; an 8th if the
   half sets 3:30 or slower), ~55 g/h**, carried, never scavenged from the
   course. Single-transporter gels saturate near 60 g/h, so 55 is the
   honest ceiling on them. **Salt is the gap**: 7 gels carry ~130 mg
   sodium against 1000–2500 mg of losses — electrolyte tabs or salt caps
   cover it, rehearsed on the Wk 26 dress rehearsal. **Caffeine** is the
   best-evidenced legal aid in the sport and was previously left as just
   "coffee": dose it at **3 mg/kg (~200 mg) about 60 min before the gun**,
   worth 1–3% (2–6 min over 3h20); one mug is half a dose, above ~6 mg/kg
   the returns stop. Rehearsed in Wk 26 like everything else.
5. Niggle protocol: anything sharp or one-sided = 2 days off running
   before it becomes 2 weeks. The plan survives missed days, not a
   stress injury.
6. Sleep is where training sticks: 22:30 lights out is part of the plan.
7. The December tune-up **sets** the race pace. The target moved
   4:00 → 3:45 in Aug 2026 and 3:45 → sub-3:20 in Oct 2026 on evidence
   (§10) — the half is still what confirms or corrects it, and nothing
   is raced that the half has not earned. Once the half is saved, race
   day itself is paced from it (v5.20): pace, split table, gels, window.
   The half's own log offers its time as that result in one tap (v5.25).
8. From October, evening runs are dark runs: headtorch, hi-vis, lit
   routes.
9. **Long runs are capped by time, not distance: ~3h20 maximum.** Past
   that the injury and recovery cost climbs faster than the aerobic
   return, and at 6:45/km 3h20 is 30 km. If easy pace is slower on the
   day, cut the distance — never chase the number.
10. **Saturday belongs to Sunday.** No leg work, no calf work, no
   intensity on a Saturday from Wk 4 on. The buffer run is **Z1 recovery**
   or it doesn't happen — recovery, not easy (changed Aug 2026: the plan
   had been prescribing Z2 for the one session whose whole job is arriving
   fresh on Sunday, which contradicted this very rule).

## 13. Sacrifice ledger (what changed vs life-planner v6.4, and why)

- **Gym 5 → 2 sessions, then → 3** (Wks 1–11: Upper A Tue 19:30 · Upper
  B Sat 10:00 — Fri 13:00 until Wk 4, when fragile Fridays lost it.
  Wks 12–30: Monday long day 16:30 · Push Wed 19:30 · Light upper Sat
  10:00). Lower A cut immediately; Lower B light on Monday through Base,
  maintenance Wk 11, gone at Wk 12 (deadlifts near long runs don't mix).
  **What survives of leg work is the Monday microdose — leg press, leg
  curl and both calf raises, two sets each, scaled down or dropped
  outright by the three-tier fatigue rule (§6).** It is two days clear
  of the tempo and six clear of Sunday, and unlike Lower B it is light
  enough to run all 30 weeks. Sunday full-body replaced by the long run.
  Running owns the legs; lean bulk pauses ~Oct–Jan, regained after the
  race.
- **No barbell hinge and no plyometrics for the block.** RDLs and
  deadlifts are the wrong eccentric purchase at 40–65 km/week; the
  plyo micro-dose is redundant because Friday basketball already
  supplies jumps, landings, cuts and accelerations. Both come back
  after the race.
- **Runs live in the evening gaps** (Tue 16:15, Wed/Thu 17:10) and
  weekend mornings — built around the 18:30 dinner anchor. No 05:30 alarms;
  sleep protected.
- **Mon 25-min run → punchbag → retired (Jul 2026)**: Lower B took the
  Monday slot through Base (day-after-long-run legs), held on as a
  maintenance hinge in Wk 11, and from Wk 12 Monday carries the week's
  longest gym session — the college day ends at 15:00, so the evening
  has the room the work days never did.
- **German active trims by phase** (Fri block 4.5h → 4h → 2.5–3h from
  Wk 23). All passive German untouched (~11.75h: Anki, commute pods,
  work listening, media).
- **Study moves rather than shrinks**: Wed evening study took the old gym
  slot (19:30–21:00) in Wks 1–11, then swapped to Tuesday 19:30–21:00
  from Wk 12 when push moved onto Wednesday — same slot, same 90 min,
  one day earlier. ~12h/wk in Build vs 13.5 planned; Thu free
  evening is the named flex on deadline weeks only.
- **Protected and untouched**: Mon–Thu dinners · Friday evenings out · Thu
  free evening · all reading targets · daily Anki · 22:30 sleep.

## 14. Amendability & life after the race

The plan WILL change — sessions get moved, weeks get ill, Tuesdays get
restructured, and on 25 Jan the block is simply over. Build for
amendment from day one.

**Architecture: content and code never mix.**
- All routine content lives in data/plan.js: START date, the 30-week
  table (§7), the distance algorithm constants (§8), day templates with
  times (§5–6), special-week overrides (§9), paces and shoes (§10–11).
- The day-builder and renderer read only from that module. Amending the
  plan = editing data, never surgery on app logic.
- Dates derive from START + week number everywhere, so a shifted start
  or a future block reuses the same machinery. Calendar-tied flags
  (Christmas, NYD, the off-work fortnight) are week-flagged data and
  get reviewed if dates ever move.

**Amendment workflow (via Claude Code):** one change per prompt → edit
data/plan.js only → run tests → bump SW version → commit + push.
These must all be data-only edits: moving a session between days,
converting a week to cutback after illness, changing a distance,
retiming a day's scaffold (e.g. Tuesday becoming a work day mid-block),
adding or removing a life anchor.

**In-app day-level flexibility (v1; "Move to…" since v4.58):** "Skip" and
"Move to…" (any other day of the same week) on any doable block, stored as
per-date localStorage overrides that never mutate the plan. The Monday leg
dose (§6 three-tier rule) is chosen the same way (v5.0). Real life gets
absorbed without a deploy; the plan file stays canonical.

**Blocks model — post-marathon territory:**
- The app is built around a `blocks` array. The marathon block is just
  block one (start 2026-06-29, 30 weeks, ends 2027-01-24).
- When a block's end date passes, the app rolls to the next block, or —
  if none exists — to `defaultWeek`: the standing life template
  (v6.4 scaffold restored: 5-day gym split returns including Lower B
  and Sunday full body, German active back to ~6h, lean bulk resumes,
  running defaults to 3 easy runs/week as a hobby until a new goal).
  The §5 era carries through: Monday stays the college day and
  Tuesday the work day in the recovery block and standing week too.
- Ship block two pre-defined — **"Recovery & return", 2 weeks
  post-race**: days 1–3 no running (walk, eat, sleep, celebrate);
  rest of week 1 optional 2×20 min very easy; week 2 easy 4–5 km ×3 if
  legs feel normal; no hard running for the full fortnight; gym returns
  light in week 2. A reverse taper of celebration, not training.
- Defining the next goal (a spring half, the sub-3:45 rematch) =
  appending a new block object. The UI needs zero changes.

## 15. Definition of done (every phase, before every commit)

- A headless test (tests/build.test.js) builds all **210 days**
  (30 weeks × 7): no empty days, block times strictly ordered, all
  times within 00:00–23:59.
- Distance splits: for every non-special week, Tue+Wed+Thu+Sat+LR =
  weekly km (±1).
- Date anchors: 2026-07-01 → week 1, day index 2. 2027-01-24 → week 30,
  day index 6.
- Special-week spot checks: Wk 18 Sat = parkrun · Wk 21 Sat = 5k time
  trial · Wk 24 Sun = tune-up
  half · Wk 26 Fri = Christmas rest · Wk 27 Fri = NYD rest · Wk 30 Sun
  = race protocol · Wk 23 Tue run mentions the Pro 4 fit-check (as lived:
  moved) · Wk 24 Tue run carries it.
- Post-block behaviour: 2027-01-27 resolves to the Recovery block;
  2027-03-01 resolves to defaultWeek; no crash on any date from
  2026-06-01 through 2027-12-31.
- JS syntax-checked; app loads offline after first visit; SW version
  bumped on deploy.

## 16. Open questions (ask the user, don't guess)

1. ~~**Tuesdays after ~September 2026**~~ — ANSWERED (Jul 2026, see §5
   scaffold eras): the Tuesday course finished early. Tuesday → work
   day from Wk 3 (run to 17:10); from Wk 12 (Mon 14 Sep) college moves
   to Mondays. Study rides work's quiet spells rather than a fixed slot.
2. ~~**Basketball**~~ — ANSWERED (Aug 2026): Friday **19:00–21:00** —
   1 hr 1v1 (training) then 1 hr shooting (active recovery).
3. ~~Ticked-history export (JSON)~~ — SHIPPED v1.2: copy-paste backup /
   restore lives on the Reference page.
