/* ==========================================================================
   Week OS — data/plan.js
   THE single source of routine content. Rendering code contains zero plan
   content; the day-builder reads only from this module.

   Amending the plan = editing this file, never surgery on app logic.
   (One change per prompt → edit here → run tests → bump SW version → ship.)
   ========================================================================== */

/* Shared gym sessions — one definition, referenced by every scaffold
   that carries them, so the protocol can never diverge between eras. */
const UPPER_A = {
  title: 'Gym — Upper A', cat: 'gym', doable: true, gym: 'upper',
  detail: 'Ramp 2 warm-up sets on bench · top of the range → +2.5 kg next week · pull-aparts ride the bench rests · superset curls + face pulls to finish · drive over, no run-commute',
  plan: [
    { ex: 'Bench press',      sets: '4 × 6–8' },
    { ex: 'Band pull-aparts', sets: '4 × 15–20' },
    { ex: 'Barbell row',      sets: '4 × 6–8' },
    { ex: 'Overhead press',   sets: '3 × 8' },
    { ex: 'Weighted dips',    sets: '3 × 8–10' },
    { ex: 'EZ bar curls',     sets: '3 × 10–12' },
    { ex: 'Face pulls',       sets: '3 × 15' },
  ],
  maintDetail: '2 hard sets each, 3 reps in reserve — keep the look through the taper',
  maintPlan: [
    { ex: 'Bench press',      sets: '2 × 6–8' },
    { ex: 'Band pull-aparts', sets: '2 × 15' },
    { ex: 'Barbell row',      sets: '2 × 8' },
    { ex: 'Weighted dips',    sets: '2 × 8' },
    { ex: 'EZ bar curls',     sets: '2 × 10' },
  ],
};

/* Trunk and calves — the tissue that carries km 30+. Lives on TUESDAY from
   Wk 11 (after Upper A, already at the gym), five days clear of the Sunday
   long run. Deliberately not Saturday: calf loading the day before a 30 km
   run is exactly what moving Lower B off Saturday was meant to prevent. */
const CORE_CALVES = {
  title: 'Core + calves', cat: 'gym', doable: true,
  detail: '~25 min after Upper A — the soleus and the trunk carry km 30+. Light loads, this is insurance not training',
  plan: [
    { ex: 'Straight-leg calf raises', sets: '2 × 15' },
    { ex: 'Bent-knee calf raises',    sets: '2 × 12 — soleus, the marathon muscle' },
    { ex: 'Plank',                    sets: '3 × 45s' },
    { ex: 'Side plank',               sets: '2 × 30s/side' },
    { ex: 'Dead bugs',                sets: '3 × 10' },
    { ex: 'Glute bridges',            sets: '2 × 15' },
    { ex: 'Calves + hips stretch',    sets: '~5 min' },
  ],
};

const UPPER_B = {
  title: 'Gym — Upper B', cat: 'gym', doable: true, gym: 'upper',
  detail: 'Ramp 2 warm-up sets on incline · same rule: top of the range → +2.5 kg · add weight to pull-ups past 10 reps · superset curls + pushdowns to hold the slot',
  plan: [
    { ex: 'Incline bench',      sets: '4 × 8–10' },
    { ex: 'Pull-ups',           sets: '4 × max' },
    { ex: 'Lateral raises',     sets: '4 × 12–15' },
    { ex: 'Rear-delt flyes',    sets: '3 × 12–15' },
    { ex: 'Hammer curls',       sets: '3 × 10–12' },
    { ex: 'Rope pushdowns',     sets: '3 × 10–12' },
    { ex: 'Hanging leg raises', sets: '3 × 10–15' },
  ],
  maintDetail: 'In and out — the race is the priority, the look keeps ticking',
  maintPlan: [
    { ex: 'Incline bench',   sets: '2 × 8' },
    { ex: 'Pull-ups',        sets: '2 × max−3' },
    { ex: 'Lateral raises',  sets: '2 × 12' },
    { ex: 'Rear-delt flyes', sets: '2 × 12' },
    { ex: 'Arms superset',   sets: '1 × 12 + 12' },
  ],
};

/* ---- The split rebuilt from Wk 12 (Sep 2026, athlete's programme) --------
   A marathon programme first and a gym programme second. Three sessions:
   Monday long (legs microdose + pull + core), Wednesday push AFTER the
   quality run, Saturday light upper.

   Monday takes the leg work because every alternative is worse: Tuesday is
   too close to Wednesday quality, Thursday sits directly before basketball,
   Friday IS the basketball load, Saturday precedes the long run, and Sunday
   is the long run. Monday's only flaw — it follows the long run — is handled
   by keeping the dose tiny and by legFatigue below.

   Push moved OFF Tuesday to polarise the week: Tue easy / Wed hard / Thu
   easy, rather than moderate stress smeared across all three. Lifting after
   the quality run costs the run little because the run goes first and none
   of it is lower body. Study and gym simply swapped evenings.

   RDLs are deliberately excluded for the block — eccentric hamstring and
   erector fatigue is the wrong cost to pay at 40–65 km/week. A seated leg
   curl buys the same hamstring strength far cheaper. They return after the
   race. Plyometrics are excluded for the same class of reason: Friday
   basketball already supplies jumps, landings, cuts and accelerations.

   The anti-extension core work is a barbell rollout (Oct 2026, the owner's
   call): the gym has no ab wheel, and a bar loaded with round plates rolls
   out from the knees the same way — the same job, the same sets.

   UPPER_A / UPPER_B / CORE_CALVES above are left untouched: weeks 1–11 are
   as lived, and rewriting them would misreport sessions already done. */
const MON_LONG = {
  title: 'Gym — Legs microdose · Pull · Core', cat: 'gym', doable: true, gym: 'upper',
  detail: 'Legs FIRST, then pull · compounds at 2 RIR, never to failure · the leg dose is the smallest useful one: high force, no DOMS' +
    ' · NORMAL WEEK: 2 leg press, 2 leg curl, 2 straight-leg calf, 2 seated calf' +
    ' · AFTER A BRUTAL SUNDAY (very long, MP-heavy, or legs still battered): halve it — 1 set of each' +
    ' · SHARP OR ONE-SIDED PAIN, joint or tendon pain, or altered running mechanics: skip the lower-body work entirely, upper only. One missed week of leg strength beats compromising Wednesday, Friday, Sunday or your health' +
    ' · the success metric is not "did I destroy my legs" but "did I expose them to useful force without costing the week\'s running"',
  plan: [
    { ex: 'Leg press',                sets: '2 × 5–6 @ 2–3 RIR' },
    { ex: 'Seated leg curl',          sets: '2 × 6–10 @ 2–3 RIR' },
    { ex: 'Straight-leg calf raises', sets: '2 × 8–12 @ ~2 RIR' },
    { ex: 'Seated calf raises',       sets: '2 × 10–15 @ ~2 RIR — soleus' },
    { ex: 'Pull-ups',                 sets: '3 × 6–10 @ ~2 RIR' },
    { ex: 'Chest-supported row',      sets: '3 × 6–10 @ ~2 RIR' },
    { ex: 'Rear-delt fly',            sets: '3 × 12–20 @ 1–2 RIR' },
    { ex: 'Hammer curls',             sets: '2 × 8–12 @ 1–2 RIR' },
    { ex: 'Barbell rollout',          sets: '2 × 8–12 — round plates, from the knees' },
    { ex: 'Pallof press',             sets: '2 × 10–15/side' },
  ],
  maintDetail: 'Leg press and leg curl: 1 set each; pull work: 2 sets each · 3 reps in reserve — the race is the priority now · SHARP OR ONE-SIDED PAIN, joint or tendon pain, or altered running mechanics: skip the lower-body work entirely, upper only',
  maintPlan: [
    { ex: 'Leg press',           sets: '1 × 5 @ 3 RIR' },
    { ex: 'Seated leg curl',     sets: '1 × 8 @ 3 RIR' },
    { ex: 'Pull-ups',            sets: '2 × 6' },
    { ex: 'Chest-supported row', sets: '2 × 8' },
    { ex: 'Rear-delt fly',       sets: '2 × 15' },
  ],
};

const WED_PUSH = {
  title: 'Gym — Push', cat: 'gym', doable: true, gym: 'upper',
  detail: 'AFTER the quality run and the run takes priority — separate them by a few hours if you can · 2 RIR, never to failure · no lower body here, which is exactly why it does not cost the run',
  plan: [
    { ex: 'Bench press',    sets: '3 × 5–8 @ ~2 RIR' },
    { ex: 'Overhead press', sets: '2 × 6–10 @ ~2 RIR' },
    { ex: 'Weighted dips',  sets: '2 × 8–10 @ ~2 RIR' },
    { ex: 'Lateral raises', sets: '3 × 12–20 @ 1–2 RIR' },
    { ex: 'Rope pushdowns', sets: '2 × 10–15 @ 1–2 RIR' },
  ],
  maintDetail: '2 hard sets each, 3 reps in reserve — keep the look through the taper',
  maintPlan: [
    { ex: 'Bench press',    sets: '2 × 5–8' },
    { ex: 'Overhead press', sets: '2 × 8' },
    { ex: 'Lateral raises', sets: '2 × 15' },
  ],
};

const SAT_LIGHT = {
  title: 'Gym — Light upper', cat: 'gym', doable: true, gym: 'upper',
  detail: 'No legs · no calves · no RDLs · no squats · no heavy unsupported rows · no grinding · no failure · and nothing extra because you feel good. Productive upper body at very low systemic cost — Sunday belongs to the long run',
  plan: [
    { ex: 'Incline DB press',    sets: '3 × 8–12 @ 2–3 RIR' },
    { ex: 'Chin-ups',            sets: '2 × 6–10 @ 2–3 RIR' },
    { ex: 'Chest-supported row', sets: '2 × 10–12 @ 2–3 RIR' },
    { ex: 'Lateral raises',      sets: '3 × 12–20 @ 1–2 RIR' },
    { ex: 'EZ bar curls',        sets: '3 × 8–12 @ 1–2 RIR' },
    { ex: 'Rope pushdowns',      sets: '3 × 10–15 @ 1–2 RIR' },
    { ex: 'Hanging leg raises',  sets: '2 × 10–15' },
  ],
  maintDetail: 'In and out — the race is the priority, the look keeps ticking',
  maintPlan: [
    { ex: 'Incline DB press', sets: '2 × 10' },
    { ex: 'Chin-ups',         sets: '2 × 6' },
    { ex: 'Lateral raises',   sets: '2 × 15' },
    { ex: 'Arms superset',    sets: '1 × 12 + 12' },
  ],
};

const PLAN = {

  /* ---- Race & targets (§1, §10) ------------------------------------- */
  race: {
    name: 'Bank of Cyprus Nicosia Marathon',
    city: 'Nicosia, Cyprus',
    date: '2027-01-24',          // Sun 24 Jan 2027
    gun: '06:45',                // pre-dawn start — sunrise ≈ 06:50
    sunrise: '06:50',
    /* Re-targeted Oct 2026 (the athlete's call, on the evidence of the
       block: a 13:00 two-mile, 25 min at 4:21 threshold and ~0% aerobic
       decoupling over 22 km). The target is the bet; the fallback and the
       floor are what the December half can still settle on (rule 7). */
    goal: 'sub-3:20',
    goalPace: '4:44/km',
    fallback: 'sub-3:30',
    fallbackPace: '4:58/km',
    floor: '3:45',
    floorPace: '5:20/km',
    course:
      'Solomou Square → Griva Digeni → University of Cyprus → Athalassa ' +
      'National Park → Venetian Walls and Old Town → Eleftheria Square. ' +
      '~120 m total climb over 42.2 km — genuinely flat and fast. Watch the ' +
      'gentle false flats out at Athalassa: run them by effort, not pace.',
    conditions:
      'Gun in twilight at 6–10 °C, sunrise ≈06:50, finishing into the low ' +
      'teens. Cool start, warming second half — dress for the finish, not ' +
      'the start line. Cyprus is UTC+2: 06:45 local is 04:45 UK body clock.',
  },

  /* ---- Paces (§10) --------------------------------------------------- */
  paces: [
    { type: 'Easy / long-run base',        pace: 'by phase — see below' },
    { type: 'Race target (sub-3:20)',      pace: '4:44 /km' },
    { type: 'Marathon pace in training',   pace: 'steps down by HR — see the ladder' },
    { type: 'Tempo / threshold',           pace: 'by HR — Z4' },
    { type: 'Fallback (sub-3:30)',         pace: '4:58 /km' },
    { type: 'Floor (3:45)',                pace: '5:20 /km' },
  ],

  /* ---- Easy pace, by phase (§10) --------------------------------------
     A single 6:20–6:50 band for all 30 weeks was wrong: 30 weeks of
     aerobic work on 15 → 60 km/wk moves easy pace, and a static band
     hides the improvement. `band` is the legal range on any given day;
     `good` is what a clear, 7/10 day on the benchmark route should
     return. The band shifts ~15 s/km across the block — deliberately
     conservative, because easy pace must stay well clear of MP.
     THE BAND IS A DESCRIPTION, NOT A TARGET. If the talk test and the
     clock disagree, the talk test wins every time (rule 1). */
  easyBands: [
    { fromWk: 1,  band: '6:13–6:38', good: '6:18–6:28', note: 'Settling in. Four runs a week IS the adaptation — pace is not.' },
    { fromWk: 7,  band: '6:10–6:35', good: '6:15–6:25', note: 'First tempos land. Easy days should feel easier, not get quicker.' },
    { fromWk: 14, band: '6:07–6:32', good: '6:12–6:22', note: 'MP work starts. The honest gain here is HR, not the clock.' },
    { fromWk: 21, band: '6:04–6:29', good: '6:09–6:19', note: 'Peak volume. If this band costs effort you are tired, not slow — take the slow end.' },
    { fromWk: 28, band: '6:04–6:29', good: '6:09–6:19', note: 'Taper shows up as a lower HR at the same pace. The clock barely moves; you feel dangerous.' },
  ],
  /* The band only shifts ~9 s/km across 30 weeks, and that is deliberate:
     it was anchored to MP 5:20 (Aug 2026) and to the measured Z2. The
     target moved to sub-3:20 (4:44) in Oct 2026 and the bands stay where
     they are: a faster target widens the gap from easy, it does not make
     easy faster. Chasing easy pace down toward MP is how easy runs
     quietly become steady runs. */
  easyBandUnlock:
    'These bands describe your measured Z2 (~6:13–6:23 heat-corrected). ' +
    'The target moved to sub-3:20 in Oct 2026 and they stay put: a faster ' +
    'race widens the gap from easy, it does not make easy faster. Easy pace ' +
    'getting quicker at the SAME heart rate is evidence your MP has moved; ' +
    'easy pace getting quicker because you pushed is just Sunday’s session ' +
    'spent early.',

  /* ---- Marathon pace in training (§10, Oct 2026) ----------------------
     The target is 4:44, but MP is EARNED in training, not assumed: each
     long run's MP segment runs at its step, and the step moves by heart
     rate. Held in Z3 with no fade → the next MP session 5 s/km quicker;
     touched Z4 or faded → hold the step; ran in Z4 → back 5 s/km. The
     ladder below is the plan if every session holds; the heart rate is
     the authority. Wks 14–15 ran at 5:20, as lived. From the tune-up on,
     MP sessions run at the race pace the half sets (the anchors below). */
  mpSteps: [
    { fromWk: 14, pace: '5:20' },
    { fromWk: 16, pace: '5:05–5:10' },
    { fromWk: 17, pace: '5:00–5:05' },
    { fromWk: 19, pace: '4:55–5:00' },
    { fromWk: 20, pace: '4:52–4:57' },
    { fromWk: 22, pace: '4:48–4:53' },
    { fromWk: 23, pace: '4:45–4:50' },
    { fromWk: 24, race: true, short: 'race pace', text: 'at the race pace your 13 Dec half sets' },
  ],
  mpStepRule:
    'Marathon pace steps down by heart rate, not by the date. Held in Z3 ' +
    'with no fade → the next MP session 5 s/km quicker. Touched Z4 or faded ' +
    '→ hold the step. Ran in Z4 → back 5 s/km. The ladder is the plan if ' +
    'every session holds; your heart rate is the authority. The app applies ' +
    'this to your log: once an MP segment is logged, the run card asks for ' +
    'the pace it earned, and never one quicker than the ladder.',

  /* The controlled test. Same day, same route, same shoes — otherwise
     you are measuring the weather, not your fitness. */
  benchmark: {
    slot: 'Thursday easy run — km 2–4, before the strides',
    conditions: [
      '8–15 °C, wind under ~15 km/h, dry',
      'The same flat-ish route every time',
      'Ghost, never the Evo SL — carbon flatters the number',
      '7+ hours sleep, 2+ hours after a meal',
      'Not the day after the long run (Mon/Tue read slow — that is fatigue, not fitness)',
    ],
    log: 'Average pace AND average HR over km 2–4, plus the temperature.',
    /* Thresholds the app enforces on the EF trend, not just prose. */
    tempWarn: 18,      // above this, add 10–20 s/km before comparing
    tempInvalid: 24,   // above this it is not a benchmark at all
    /* Heat correction so two runs in different weather are comparable.
       ~0.55%/°C above 15 °C (≈2.75% per 5 °C) — the standard endurance
       rule of thumb. Log the FEELS-LIKE number, not the air temperature:
       sun, humidity and wind are what your thermoregulation actually
       fights. Shown as an estimate beside the raw pace, never instead
       of it — the logged data stays exactly what happened. */
    tempBaseline: 15, tempPenaltyPerC: 0.0055,
    expect:
      'Pace at the same HR should improve ~5–8 s/km per 4-week block early ' +
      'in Base, easing to ~2–4 s/km by peak Build. Pace improving while HR ' +
      'climbs is not fitness — that is you pushing, and it gets paid for on ' +
      'Wednesday and Sunday. Above 18 °C add 10–20 s/km before comparing; ' +
      'above 24 °C the run is not a benchmark at all.',
  },
  /* The half sets race pace (rule 7). `half` is a range of minutes the
     ruler can read; `short` labels the ruler; `pace` is the race pace it
     earns, which the MP sessions from the tune-up on also run at. The
     first anchor is the target and is drawn in red. A durable runner
     (decoupling ~0% on 22 km) earns ~2.10–2.12 × the half. */
  recalibrationAnchors: [
    { half: '1:31–1:34', target: 'sub-3:20 · race 4:44/km', short: '3:20', pace: '4:44' },
    { half: '1:35–1:39', target: 'sub-3:30 · race 4:55–4:58/km', short: '3:30', pace: '4:55–4:58' },
    { half: '1:40–1:43', target: '3:35–3:38 · race 5:05–5:10/km', short: '3:35', pace: '5:05–5:10' },
    { half: '1:44–1:46', target: '3:45 · race 5:20/km', short: '3:45', pace: '5:20' },
    { half: '~1:50', target: '3:55–4:00 · race 5:35/km', short: '3:55', pace: '5:35' },
  ],
  recalibration:
    'The Week 24 half sets race pace: under 1:35 → sub-3:20, race ' +
    '4:44/km · 1:35–1:39 → sub-3:30, race 4:55–4:58 · 1:40–1:43 → 3:35–3:38, ' +
    'race 5:05–5:10 · 1:44–1:46 → 3:45, race 5:20 · ~1:50 → 3:55–4:00. ' +
    'Race-day pacing is a gentle negative split — first half slightly easier ' +
    'than goal. Caveat: the half comes two and a half weeks after the ' +
    'fortnight lost to illness (12–24 Nov), and some of what that cost comes ' +
    'back by January — read a near-miss generously.',

  /* ---- Shoes (§11) ---------------------------------------------------- */
  shoes: [
    { shoe: 'Brooks Ghost',       size: 'UK 9.5', job: 'Easy, recovery, buffer runs' },
    { shoe: 'Adidas Evo SL',      size: 'UK 9.5', job: 'Quality, MP work, peak long run, Oct parkrun' },
    { shoe: 'Adidas Adios Pro 4', size: 'UK 10',  job: 'Race + rehearsals only' },
  ],
  pro4Budget:
    'Pro 4 outings (≈50 km lifetime cap before the race): Wk 24 Tue 5 km ' +
    'fit-check (moved from Wk 23, lost to illness) → optional Wk 25 controlled parkrun → Wk 26 dress rehearsal ' +
    '(26 km, last 14–16 @ MP) → Wk 28 sharpener (mid 6–8 @ MP) → race-week ' +
    'shakeout → RACE. Every unplanned easy km in them is bounce borrowed ' +
    'from mile 22.',
  /* The §11 outings as data — drives the odometer. km = Pro 4 kilometres
     within that run (fit-check and sharpener are partial-shoe runs). */
  pro4Cap: 50,
  /* The block's decisive moments (§7 KEY flags as data) — drives the
     "next key date" chip. Ordered; di is day index Mon=0. */
  keyEvents: [
    { wk: 8,  di: 4, label: '2-MILE TT' },
    { wk: 18, di: 5, label: 'PARKRUN 5K PB' },
    { wk: 21, di: 5, label: '5K TIME TRIAL' },
    { wk: 24, di: 6, label: 'TUNE-UP HALF' },
    { wk: 26, di: 6, label: 'DRESS REHEARSAL' },
    { wk: 30, di: 6, label: 'MARATHON' },
  ],

  pro4Outings: [
    { wk: 24, di: 1, km: 5,  label: 'Fit-check (first 5 km of Tue run · moved from Wk 23)' },
    { wk: 25, di: 5, km: 5,  label: 'Controlled parkrun', optional: true },
    { wk: 26, di: 6, km: 26, label: 'Dress rehearsal' },
    { wk: 28, di: 6, km: 7,  label: 'Sharpener (mid 6–8 @ MP)' },
    { wk: 30, di: 3, km: 4,  label: 'Race-week shakeout' },
  ],

  /* ---- Rules of the block (§12) --------------------------------------- */
  rules: [
    'Easy means easy — conversational, or you’re stealing from Wednesday and Sunday.',
    'Cutback weeks are training. No junk km because the number looks small.',
    'Basketball is two sessions, not one: the 1v1 hour is real training (~500 kcal — the block’s only top-end and lateral work), the shooting hour is active recovery (~350 kcal, about a brisk walk). Flex the 1v1 half first: least marathon-specific, highest ankle risk. OFF entirely on weeks 18, 21, 24, 26, 27, 30.',
    'Fuelling is a skill, and the interval IS the carb rate. Runs over 90 min: a gel every 35–40 min (~39 g/h — learning the gut). Over 2.5 h: every 30 min (~46 g/h). Race day: every 25 min, 7 gels for a 3:20 (an 8th if the half sets 3:30 or slower), ~55 g/h. Carry your own salt — gels barely have any.',
    'Niggle protocol: anything sharp or one-sided = 2 days off running before it becomes 2 weeks. The plan survives missed days, not a stress injury.',
    'Sleep is where training sticks: 22:30 lights out is part of the plan.',
    'The December tune-up sets the race pace. The target moved 4:00 → 3:45 in Aug 2026 and 3:45 → sub-3:20 in Oct 2026 on evidence (§10) — the half is still what confirms or corrects it, and nothing is raced that the half has not earned.',
    'From October, evening runs are dark runs: headtorch, hi-vis, lit routes.',
    'Long runs are capped by time, not distance: ~3h20 maximum. Past that the injury and recovery cost climbs faster than the aerobic return, and at 6:45/km 3h20 is 30 km. If easy pace is slower on the day, cut the distance — never chase the number.',
    'Saturday belongs to Sunday. No leg work, no calf work, no intensity on a Saturday from Wk 4 on. The buffer run is Z1 recovery or it doesn\u2019t happen.',
  ],

  /* ---- Weekly load budget (§5) ---------------------------------------- */
  loadBudget:
    'Work 25.5h · college 7.5h · study ~12h · German ~16–17h total (only ' +
    '~4–5.5h active; rest is passive/media/Anki) · gym 2–2.5h · running ' +
    'per plan · basketball 2h (~850 kcal ≈ 10 km-equivalent: 1 hr training ' +
    '+ 1 hr active recovery) · ' +
    'reading 6h (~200 pages/week). German paused from 10 Oct 2026: its ' +
    '~7.5h of timed blocks a week now go two-thirds to study (~+5h) and a ' +
    'third to free time (~+2.5h).',

  /* ---- Open questions (§16 — surfaced in Reference, never guessed) ---- */
  openQuestions: [
    'Basketball: ANSWERED (Aug 2026) — Friday 19:00–21:00: 1 hr 1v1 (training) then 1 hr shooting (active recovery).',
  ],

  /* ---- Scheduling constants (§6, §8) ----------------------------------
     paceMinPerKm: run duration = km × pace, then +15 min shower after
     every run. split: Wed/Tue/Thu shares of (weekly − LR), min 2 km each;
     Sat takes the remainder; Sat < 2 → folded into Tue, Sat = 0 (full
     rest before the long run). */
  pacing: { easy: 6.6, quality: 6.1, long: 6.75, showerMin: 15 },

  /* Quality runs are prescribed by HR, but the readout matters: an
     expectation set wrong in EITHER direction invites a bad session.

     MEASURED, not derived — and measured WITH ITS CONDITIONS ATTACHED,
     which is the part that kept going wrong. 26 Aug 2026, the first tempo
     genuinely run in Z4 (83% HRR across the two clean kilometres):
     4:44/km raw at feels-like 25 °C, which is 4:28/km corrected. The band
     brackets that corrected figure.

     Three revisions to get here, and the last one was self-inflicted:
     4:30–4:50 from the old 4:00 goal (too slow — 12 Aug came back Z3),
     then 4:20–4:30 from Daniels at VDOT 47.6, then briefly 4:35–4:50 after
     reading a warm-day RAW pace as if it were a clear-day one. It wasn't
     the estimate that was broken that time, it was forgetting the weather.
     Hence the heat line below: a tempo run in the heat SHOULD come back
     slow, and that is not a failed session. */
  tempoPaceNote:
    'Run this by HEART RATE — Z4 threshold, not the clock · ' +
    'On a CLEAR day expect 4:25–4:40/km — measured off your own first true ' +
    'Z4 tempo, not off a table. Add ~0.5%/°C above 15 °C before comparing: ' +
    'at feels-like 25 °C that same effort is 4:40–4:55, and coming back slow ' +
    'in the heat is the correction working, not a bad session. It is a ' +
    'readout, not a target: if the pace is there and the HR is not, it was ' +
    'not a tempo',

  /* Marathon-pace REPS on a Wednesday (Wk 29's "5×3 min @ MP") are not a
     tempo: until v5.20 they carried the threshold note above and its
     4:25–4:40 readout, eleven days before the race. {mp} is the week's MP
     (the race pace the half set, by then). */
  mpRepsNote:
    'Race pace, not threshold — each rep {mp}, in Z3 · Jog easy between the ' +
    'reps · This is rhythm, not fitness: this close to the race nothing here ' +
    'can make you fitter, it can only leave you tired, so it should feel ' +
    'almost too easy · If the heart rate reaches Z4 you are running too fast',

  /* The dress rehearsal is the only run in the block that rehearses the
     things that are not running: the shoes, the gel interval, the salt,
     and the caffeine dose. Anything untested by the end of Wk 26 is
     something you will be meeting for the first time at 06:45 in Nicosia. */
  dressRehearsalNote:
    'REHEARSE THE WHOLE RACE MORNING, not just the legs: Pro 4s, the exact ' +
    'breakfast, the caffeine dose and its timing, a gel every 25 min, and the ' +
    'electrolyte plan. Whatever is untested today is untested on race day',

  /* The §10 bands are EASY-run bands — measured on a 4 km Thursday, on
     the benchmark route. Shown unqualified on a long run they read as a
     target the long run is failing, when holding the same Z2 for 90+
     minutes legitimately costs pace. Stated, not silently re-based: the
     band values are unchanged, HR is still the arbiter. */
  longRunNote:
    'Expect the slow end of that band or a touch past it — the band is ' +
    'measured on a 4 km Thursday, and holding Z2 for 90+ min costs ' +
    '10–20 s/km. HR decides, not the clock',
  split:  { wed: 0.32, tue: 0.30, thu: 0.24, minKm: 2 },

  /* Gels rule (§12 rule 4). Gut training takes weeks, so the rule starts
     with the first ~100-min long runs (Wk 7) — race day then rehearses
     something practised.

     Tiered by run duration, because a 40 g gel is ~23 g carbs and so the
     INTERVAL IS THE CARB RATE: every 35 min = 39 g/h, every 30 = 46,
     every 25 = 55. Endurance guidance for efforts over 2.5 h is
     60–90 g/h, so one flat "every 35–40 min" rule under-fuels anything
     long — right for learning the skill on a 100-min run, wrong for a
     3h20 race. */
  gels: {
    fromDate: '2026-08-10',
    /* interval doubles as the planning number: count = floor(duration /
       interval) on a long run. Race day names its own count so the last
       gel lands inside the race, not on the line (7 over ~200 min). A rate
       asks you to do arithmetic at km 8 with a heart rate of 150; a
       schedule does not. */
    minRunMin: 90,  interval: 35, text: 'Gel every 35–40 min (~39 g carbs/h) — learning the skill',
    longRunMin: 150, longInterval: 30, longText: 'Gel every 30 min (~46 g carbs/h) — practise the race rate',
    /* sub-3:20 is ~200 min: gels at 25…175, the last at ~37 km — an 8th
       would land on the finish line. A slower race the half sets adds one. */
    raceText: 'Gel every 25 min · 7 gels · ~55 g carbs/h',
    raceInterval: 25, raceCount: 7,   // the same two numbers, for race day's schedule
    /* Reference-page maths. Figures are per 40 g gel at 57 g carbs /
       100 g — re-derive these if the brand changes. */
    gelG: 40, carbG: 23, kcal: 91, sodiumMg: 19,
    ladder: [
      { every: 40, rate: 34, note: 'below the useful range on anything long' },
      { every: 35, rate: 39, note: 'the learning dose — gut training, Wk 7+' },
      { every: 30, rate: 46, note: 'long runs over 2.5 h — practise this' },
      { every: 25, rate: 55, note: 'RACE DAY — 7 gels for 3h20' },
      { every: 20, rate: 68, note: 'needs a 2:1 glucose:fructose gel to absorb' },
    ],
    targetNote:
      'Evidence-based intake for efforts over 2.5 h is 60–90 g carbs/h. ' +
      'A single-transporter (glucose/maltodextrin) gel saturates around ' +
      '60 g/h no matter how many you take, so ~55 g/h is the honest ceiling ' +
      'on these — the top of that band needs a 2:1 glucose:fructose product.',
    /* Caffeine is the best-evidenced legal ergogenic aid there is —
       1–3% on endurance performance, which over 3h20 is 2–6 minutes for
       nothing. The plan said "coffee" and left it there: a single mug is
       ~1.3 mg/kg, well under the effective band. Dose it, and REHEARSE it
       on the Wk 26 dress rehearsal, because it is also the intervention
       most likely to hand you a GI problem you have never met before. */
    caffeine:
      '3 mg/kg about 60 min before the gun — roughly 200 mg, or ' +
      'two strong coffees, or one coffee plus a caffeinated gel. Worth 1–3% ' +
      '(2–6 min over 3h20). One mug is half a dose. Above ~6 mg/kg the ' +
      'returns stop and the jitters and gut trouble start. Rehearse the exact ' +
      'dose and timing on the Wk 26 dress rehearsal — never meet it first on ' +
      'race morning.',
    sodiumNote:
      'Seven gels carry only ~130 mg sodium. A 3h20 marathon at 6–12 °C ' +
      'still costs roughly 1000–2500 mg. Sodium comes from somewhere else: ' +
      'electrolyte tabs in the bottles, or salt capsules. Rehearse it on the ' +
      'Wk 26 dress rehearsal, never first on race day.',
  },

  /* A week's TOTAL can be right while its composition is wrong, and the
     composition is what trains you. Wk 10 (Sep 2026) banked 38.4 of 38 km
     — 101%, which the app reported as a completed week — while the long
     run took 71% of it against a planned 47%, Thursday went unrun and the
     tempo came in at 54% of its distance. §7's whole "Base rebalanced"
     rationale was to pull the long run's share DOWN toward 47-50%,
     precisely because a week that is mostly one long run builds less and
     costs more than the same kilometres spread across five days.

     Fires only once the week's Sunday has passed, so it reports rather
     than nags. Advisory — it never edits the plan (§14). */
  shapeRule: {
    lrShareOverPts: 8,   // percentage points of LR share over plan
    shortPct: 0.6,       // a session logged under 60% of its planned km
    overPct: 1.4,        // or over 140%
    note:
      'A correct weekly total can hide a badly shaped week. The long run ' +
      'carrying far more than its planned share means the easy days that ' +
      'build the aerobic base did not happen — and the single session most ' +
      'likely to injure you got bigger instead.',
    /* A short session is not automatically a failed one. Rule 5 says stop
       when something is sharp, so a truncated Wednesday and a blank
       Thursday may be the niggle protocol working exactly as written. The
       panel reports composition; it does not know why, and must not
       pretend to. */
    caveat:
      'Short sessions are not automatically missed ones — stopping a run ' +
      'for a niggle is rule 5 working, not adherence failing. What this ' +
      'panel measures is where the kilometres went, not whether the ' +
      'decisions were right.',
    /* Saturday's buffer is Z1 recovery or it does not happen (rule 10), and
       it is the first thing the plan says to drop. A short Saturday is the
       rule working, so only an over-long one is flagged — that is Sunday's
       legs spent a day early. A full-volume week with every weekday run
       done had been reported as badly shaped over a short Saturday. */
    shortExempt: ['sat'],
    /* When the long run held its share, the week kept its shape; the
       skew note above would then describe something that did not happen. */
    offNote:
      'The long run held its planned share, so the week kept its shape. ' +
      'The flagged session is worth a look on its own: one short run is ' +
      'noise, the same session short week after week is a pattern.',
    /* The long run itself short or missing is its own case: the share is
       under plan, not over, and neither note above describes it. */
    lrShortNote:
      'The long run is the session the week is built around, and it is the ' +
      'one that came in short. Its kilometres are gone, not owed: next ' +
      'Sunday runs the plan’s number, not that number plus the gap.',
  },

  /* The moment of decision is the long-run morning, not the following
     week's review. A week that is already short creates the urge to make
     the difference up in one session — which converts a well-managed
     interruption into the single biggest load jump available. This is the
     v4.13 return rule moved to where it can actually change something. */
  longRunGuard: {
    shortPct: 0.75,      // week-to-date under 75% of what was planned by now
    note:
      'Run today\u2019s number, not the week\u2019s shortfall. Missed ' +
      'kilometres are gone, and the long run is the worst place to look ' +
      'for them: it is already the week\u2019s biggest single load and the ' +
      'one most likely to injure you. A short week stays short.',
  },

  /* A long run logged well past its planned distance, or past rule 9's
     time cap. Wk 10 (Sep 2026) planned 18 km and logged 27.3 (a wrong turn
     and trail walking), 71% of the week; the next two long runs were 17% and
     6% over. The week-shape panel reports that once the week is over; this
     says it on the run itself, the day it happens. Advisory only. */
  longRunOver: {
    overPct: 1.10,       // more than 10% over the planned distance
    capMin: 200,         // rule 9: ~3h20
    note:
      'The long run is already the week\u2019s biggest single load, and the ' +
      'session most likely to injure you. Extra distance there is the ' +
      'costliest kind. Next Sunday runs the plan\u2019s number, not this one.',
    capNote: 'Past rule 9\u2019s 3h20 cap: beyond that the recovery cost climbs faster than the aerobic return.',
  },

  /* The real sky on the day wheel and the night sky (v4.75). Home is a
     generic central-England point on purpose — the repo describes a
     schedule, not a person (§1) — so sunrise and sunset read to within a
     few minutes anywhere in the south of the UK. The race trip draws
     Nicosia's sky in Cyprus time: there the sun rises five minutes after
     the gun. */
  sky: {
    home: { lat: 52.0, lon: -1.5 },
    away: [{ from: '2027-01-22', to: '2027-01-24', name: 'Nicosia', lat: 35.17, lon: 33.36, utcOffsetMin: 120 }],
  },

  /* The Book of Hours (v4.73). The user asked for an enlightenment and
     traditional Catholic aesthetic; a medieval Book of Hours is both, and it
     is literally a book organised by the hours of the day, rubricated in red
     ink, which is what the app's one red already is. All genuine Latin.
     The user's steer (v4.75): a little Latin where it adds something, never
     the focal point. What remains: the canonical hours on the dial, one
     motto per phase under the Week header (always with its English), a
     small inscription on earned moments, and the seal's rim. */
  hours: {
    mottos: {
      base: ['Festina lente', 'make haste slowly'],
      build: ['Per aspera ad astra', 'through hardship to the stars'],
      taper: ['In omnia paratus', 'ready for anything'],
      race: ['Alea iacta est', 'the die is cast'],
      recovery: ['Solvitur ambulando', 'it is solved by walking'],
      standing: ['Ora et labora', 'pray and work'],
    },
    /* The canonical hours, as the day wheel's dial marks (every 3 hours). */
    canonical: [
      [0, 'Matins'], [3, 'Lauds'], [6, 'Prime'], [9, 'Terce'],
      [12, 'Sext'], [15, 'None'], [18, 'Vespers'], [21, 'Compline'],
    ],
    /* Inscriptions on earned moments. The marathon's is St Paul's: bonum
       certamen certavi, cursum consummavi, fidem servavi. */
    earned: {
      marathon: ['Cursum consummavi', 'I have finished my course'],   // 2 Tim 4:7
      race: ['Veni, vidi, vici', 'I came, I saw, I conquered'],
      longest: ['Plus ultra', 'further beyond'],
      best: ['Citius', 'faster'],
      milestone: ['Nulla dies sine linea', 'no day without a line'],
    },
    /* Written out in the scribe's hand over a banked moment (v5.18.1, the
       owner's call), in turn: the star coming to its place in the sky, the
       oak putting on its ring. */
    banked: {
      run: [
        ['Sic itur ad astra', 'thus one goes to the stars'],        // Virgil, Aeneid 9.641
        ['Gutta cavat lapidem', 'the drop hollows the stone'],      // Ovid
        ['Vires acquirit eundo', 'it gathers strength as it goes'], // Virgil, Aeneid 4.175
      ],
      gym: [
        ['Crescit eundo', 'it grows as it goes'],                   // Lucretius
        ['Labor omnia vincit', 'work conquers all'],                // after Virgil, Georgics 1.145
        ['Paulatim ergo certe', 'slowly, and so surely'],
      ],
    },
    /* Red-letter feasts that fall inside the block, by MM-DD. St Sebastian,
       patron of athletes, keeps the Wednesday of race week. */
    feasts: {
      '11-01': 'All Saints',
      '12-25': 'Christmas Day',
      '01-06': 'Epiphany',
      '01-20': 'St Sebastian, patron of athletes',
    },
    /* The Kalendar's sign for each month (v5.4), as a Book of Hours calendar
       page shows the sign the sun enters that month: January is Aquarius. */
    zodiac: ['Aquarius', 'Pisces', 'Aries', 'Taurus', 'Gemini', 'Cancer',
             'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn'],
    /* A week is sealed when every planned run happened at a real share of
       its distance (shapeRule.shortPct), a dropped Saturday buffer excepted
       (rule 10). The seal's legend reads round its rim. */
    seal: 'Sigillum hebdomadis',
  },

  /* The prescription on a long run that carries marathon-pace work (\u00a710).
     {band} is the phase's easy band, {mp} the race goal pace. Only titles
     with an "@ MP" segment get it: the Wk 27 peak is easy/steady and is
     prescribed like any other easy long run. */
  mpLongText:
    'Long-run base {band}/km \u00b7 MP segments {mp} \u2014 these should sit in Z3. ' +
    'Below Z3 the step is too slow; held in Z3 with no fade → the next MP ' +
    'session 5 s/km quicker; touched Z4 or faded → hold; ran in Z4 → back ' +
    '5 s/km. The heart rate is the authority',

  /* §10: "MP has an HR correlate, and it is a live recalibration signal."
     From Wk 14 the MP segment of a long run is logged on its own (pace, HR,
     km) and placed in the zones: below Z3 the prescribed pace is still too
     slow, Z3 fits, Z4 is too fast for this stage. The patterns read the
     segment length out of the session titles in this file; nothing here is
     a new prescription. The easy part of the run stays comparable with
     other long runs because its EF is worked out without the MP segment. */
  mpCheck: {
    runPattern: '@ MP',
    repsPattern: '(\\d+)×(\\d+)\\s*@ MP',              // "2×5 @ MP" → 10 km
    kmPattern: '(\\d+)(?:[–-]\\d+)?\\s*@ MP',          // "last 6 @ MP" → 6, "12 @ MP" → 12, "14–16" → 14
    tailPattern: 'last (\\d+)(?:[–-]\\d+)?\\s*@ MP',   // only a finish can be read off the end of a track
    /* The rule applied to the log (v5.20): the last MP segment moves the
       next one by stepSec. An AVERAGE within holdBpm of the Z4 line means
       the end of the segment was over it (heart rate drifts up through a
       finish), which is §10's "touched Z4": hold. */
    stepSec: 5,
    holdBpm: 3,
    /* An MP block that is not a finish ("12 @ MP", "2×5 @ MP", "mid 6–8")
       is found in an imported track as its fastest stretch of that length
       (v5.23): it must be this much quicker than the rest of the run to
       count, and a range is read at its longer end only if the extra
       kilometres held the pace to within tolSec. */
    blockStandOut: 0.07,
    blockTolSec: 4,
    verdicts: {
      below: 'Below Z3 at marathon pace: this step is too slow for you (§10). Next MP session, 5 s/km quicker.',
      on: 'Z3, where marathon effort belongs (§10). Held with no fade? Next MP session, 5 s/km quicker; faded, hold the step.',
      edge: 'The top of Z3: an average this close to Z4 means the end of it was in Z4 (§10). Hold this pace next time.',
      above: 'Z4 at marathon pace: too fast for this stage (§10). Next MP session, back 5 s/km.',
    },
    /* what the run card says when the log, not the ladder, sets the pace */
    earned: {
      quicker: '5 s/km quicker than your {date} run ({pace} in Z{z})',
      hold: 'held from your {date} run ({pace}, the top of Z3)',
      back: 'back 5 s/km from your {date} run ({pace} in Z{z})',
      ladder: 'the ladder’s {ladder} comes when the heart rate allows',
    },
    note:
      'Rule 7: the December half still sets race pace. Read this across ' +
      'several MP runs, not one: heat, hills and a hard week all push HR up.',
  },

  /* The reps of a quality session, read back from an imported track (v5.22).
     A session stated by time ("Tempo 2×15 min", "6×3 min @ threshold",
     "Tempo 25 min continuous") is found as the n windows of that length
     that cover the most ground, in order. Each rep is given its pace and
     the heart rate of its SECOND HALF: a rep's first minutes are the heart
     catching up, so its whole-rep average reads low. §10 prescribes these
     sessions by heart rate, so the zone is read from where the reps
     settled; the fade is the first rep against the last (the two halves of
     one continuous rep). Distance reps (4 × 400 m) are not read: a watch's
     GPS cannot time a 96-second lap to the second it is run for. */
  repCheck: {
    repsPattern: '(\\d+)\\s*[×x]\\s*(\\d+)\\s*min',   // "2×15 min" · "6×3 min @ threshold"
    onePattern: 'Tempo\\s+(\\d+)\\s*min',              // "Tempo 25 min continuous"
    standOut: 0.1,   // the reps must be this much quicker than the rest of the run to count as found
    fadeSec: 8,      // s/km, first rep to last, that counts as a change of pace (about 3%: inside it is GPS and terrain)
    sameBpm: 2,      // the heart rate "held" if it fell by no more than this
    names: { 3: 'Marathon pace', 4: 'Threshold' },
    /* where the reps settled, against the zone the session is prescribed in */
    zone: {
      4: {
        below: 'Settled below Z4: steady running, not threshold (§10). The session is prescribed by heart rate; next time take the reps up into Z4.',
        on: 'Settled in Z4, where a tempo belongs (§10).',
        above: 'Settled above Z4: harder than threshold (§10). Next time hold the reps under {hi} bpm and let the pace be what it is.',
      },
      3: {
        below: 'Below Z3 by the end of each rep. Short reps finish before the heart rate arrives, and this session is rhythm, not fitness.',
        on: 'In Z3, where race pace belongs (§10).',
        above: 'Into Z4 at race pace: too fast for this session. Ease the reps back.',
      },
    },
    /* first rep against last */
    fade: {
      faded: 'The pace fell {d} s/km from the first rep to the last with the heart rate no lower: the first rep was too fast.',
      eased: 'The last rep was {d} s/km slower and the heart rate came down with it: eased off, not faded.',
      even: 'Even reps: the pace held from the first to the last.',
      built: 'The last rep was {d} s/km quicker than the first: finished stronger than it started.',
    },
    /* one continuous rep: its first half against its second */
    fadeOne: {
      faded: 'The second half was {d} s/km slower than the first with the heart rate no lower: it went out too fast.',
      eased: 'The second half was {d} s/km slower and the heart rate came down with it: eased off, not faded.',
      even: 'Even: the second half matched the first.',
      built: 'The second half was {d} s/km quicker than the first: a negative split.',
    },
    open: 'Open the next one at',          // + the pace the last rep (or second half) held
    cols: ['Rep', 'Pace', 'HR, 2nd half'],
    note:
      'Read from the imported track as the fastest {what} of the run. The ' +
      'heart rate is each rep’s second half, once it has caught up. GPS ' +
      'pace over a rep is good to a few seconds per km.',
    missed: 'The track was read, but {what} could not be told apart from the rest of the run.',
    hint: 'Import this run’s track again (Edit run) to read each rep.',
    /* the next session of the same kind carries the last one on its card */
    lastLabel: 'LAST TIME',
    settled: 'settled {hr} bpm',
    lastWhy: {
      above: { 4: 'Hold the reps under {hi} bpm this time', 3: 'Ease the reps back this time' },
      below: { 4: 'Take the reps up into Z4 this time' },
      faded: 'Open at {pace}/km: the first rep was too fast',
    },
  },

  /* The tune-up half's own log sets race pace (rule 7, v5.25). Logging the
     run and entering the result in the recalibrator were two acts, and
     race day is only re-paced by the second; the log now offers its time
     in one tap. It is offered, never taken: the watch's time over the
     watch's distance may not be the result. */
  tuneUp: {
    minKm: 20.5, maxKm: 22,
    ask: 'This is the tune-up half: its time sets race pace (rule 7).',
    set: 'Set {time} as the tune-up result',
    done: 'Tune-up result {time}: {target}.',
    differs: 'The saved tune-up result is {saved}; this log reads {time}.',
    use: 'Use {time} instead',
    where: 'Change it on Reference, in the recalibrator.',
  },

  /* The efficiency chart's recent reading (v5.24): the median of the last
     few runs of a class against the median of the runs in the four weeks
     before them. A fact beside the fitted line, not an instruction: heat,
     route and a hard week all move it. */
  efRecent: {
    last: 3, days: 28, min: 3,
    text: 'Last {n} runs: {pct} against the {m} in the four weeks before them.',
  },

  /* A race's pacing, read from its imported track (v5.23). Each full
     kilometre's time, or 5 km blocks beyond blockFromKm, set against the
     run's own average: the watch's kilometres are not the course's, but
     they are good against each other. The verdict is the first split
     against the average and the second half against the first. The 31 Oct
     5k was lost in its first 400 m; this is that, said by the log. */
  splitCheck: {
    minKm: 3,          // fewer full kilometres than this is not a pacing story
    blockFromKm: 12,   // longer races read in 5 km blocks
    hotSec: 5,         // s/km the first split is quicker than the average to count as a fast start
    halfSec: 3,        // s/km between the halves to count as a positive or negative split
    title: 'Pacing',
    cols: ['Km', 'Pace', '± average'],
    badge: { hot: 'Out fast', fade: 'Faded', even: 'Even', negative: 'Negative' },
    verdicts: {
      hot: 'Out {first} s/km quicker than the run’s average, and the second half was {half} s/km slower than the first. The start cost the finish.',
      fade: 'A positive split: the second half {half} s/km slower than the first.',
      even: 'Even: the two halves within {half} s/km of each other.',
      negative: 'A negative split: the second half {half} s/km quicker than the first.',
    },
    note:
      'The track’s own kilometres, so read them against each other, not ' +
      'against the clock: a watch’s kilometre is not the course’s.',
  },

  /* What a race or time trial is worth at the other distances (v5.22).
     Riegel: time × (distance ratio)^1.06. It assumes the training for the
     other distance is there, so it flatters going up and is harsh going
     down. The marathon is deliberately not on the list: rule 7 gives it to
     the December half, and the half's own table (recalibrationAnchors)
     already carries the durability discount a first marathon needs. */
  raceEquiv: {
    exponent: 1.06,
    minKm: 1.5, maxKm: 25,
    to: [
      { km: 1.609344, label: 'Mile' },
      { km: 3.218688, label: '2 miles' },
      { km: 5, label: '5 km' },
      { km: 10, label: '10 km' },
      { km: 21.0975, label: 'Half' },
    ],
    title: 'Equivalent times',
    half: 'On the plan’s table a {half} half sets {target}. The tune-up half is what confirms it (rule 7).',
    note:
      'Riegel’s formula: the same fitness at another distance, if the ' +
      'training for it is there. It flatters going up in distance and is ' +
      'harsh going down. The marathon is not on this list: the December ' +
      'half sets it.',
  },

  /* Moving a session to another day this week (in-app). A gym session that
     carries leg work and lands on Thursday or later keeps its upper-body and
     core work but drops the legs: §6 keeps leg work away from the long run
     (Saturday belongs to Sunday, rule 10), and Friday is basketball. The
     regular Monday placement is two days clear of the tempo and six of
     Sunday; a late move keeps neither margin. */
  moveRules: {
    legDropFromDay: 3,   // Thursday (Mon = 0)
    legPattern: 'leg press|leg curl|calf raise|deadlift|\\brdl\\b|step-up',
    legNote:
      'Moved late in the week: do the upper-body and core work and drop ' +
      'the leg exercises. Leg work this close to the long run costs Sunday ' +
      'more than it gives.',
  },

  /* The three-tier leg rule (§6), as choices on the session (in-app,
     v5.0). The leg dose is scaled by how Sunday went, never by the date;
     the choice is stored per date in ovr-ISO like a skip, and the leg
     movements are the ones moveRules.legPattern names. 'half' takes each
     leg movement to one set; 'skip' leaves upper body and core only. */
  legDose: {
    tiers: [
      { id: 'full', label: 'Normal',     rule: 'Normal week: the leg work as written.' },
      { id: 'half', label: 'Halve',      rule: 'After a brutal Sunday (very long, MP-heavy, or legs still battered): halve it, 1 set of each.' },
      { id: 'skip', label: 'Upper only', rule: 'Sharp or one-sided pain, joint or tendon pain, or altered running mechanics: skip the lower-body work entirely. One missed week of leg strength beats compromising Wednesday, Friday, Sunday or your health.' },
    ],
  },

  /* The Strength journey (v5.14, the owner's request; continuous since
     v5.17): the Plan page's second tab. It starts on `since` — the day the
     owner began logging strength in the app (12 Oct 2026; the gym ticks
     before it were never kept here, so earlier weeks would read as lean
     ones that were not) — and runs to today with no end: past the race,
     across blocks, nothing drawn ahead. The test follows the featured
     lifts (§6's criterion, in two figures). */
  strength: {
    since: '2026-10-12',
    featured: ['Bench press', 'Leg press', 'Pull-ups'],
    /* lifts with nothing on the bar: Focus asks no weight of them until one is added (UI only) */
    bodyweight: '^((easy )?pull-ups|chin-ups|hanging leg raises|barbell rollout|(side )?plank|dead bugs|glute bridges)',
  },

  /* German paused (Oct 2026, the owner's call — "for the time being").
     From `from`, every unbroken stretch of German time becomes study, then
     free time, in the proportion below (Monday 19:30–22:00 → study
     19:30–21:10, free to 22:00; Friday's morning block likewise). Mentions
     of German in other blocks (Anki at breakfast, podcasts on the commute,
     listening at work) are taken out: they shared their time with
     something else, so there is none to hand on. Dates before `from` keep
     their German as lived. To bring German back, set `until` to the first
     day it returns. */
  germanPause: {
    from: '2026-10-10',
    until: null,
    studyShare: 2 / 3,
    mentions: 'Anki|German',
    study: { title: 'Study', detail: 'Any subject — the slot is the commitment', cat: 'study', doable: true },
    free: { title: 'Free', cat: 'free', quiet: true },
  },

  /* The day's energy target (v5.15, the owner's request). The model is
     generic and lives here; what makes it personal — weight, height, age,
     sex and how active the everyday is — is entered on the phone
     (Reference → Daily fuel) and never leaves it, like the heart rate.
       base   = Mifflin–St Jeor BMR × the everyday factor (digestion and
                daily life included; training is added on top)
       run    = runKcalPerKgKm × kg × km (the logged distance and time once
                saved), less the baseline already counted for its time
       gym/xt = (MET − everyday factor) × kg × hours, by the first match
       adjust = the phase: lean bulk to Sep, maintenance-plus through the
                build to the race (§6 "lean bulk pauses ~Oct–Jan"), lean
                bulk again after it
     Rounded to 50 kcal. An estimate to aim at, not a measurement.
     The macros (v5.16; fat and carbs swapped roles in v5.16.2, the
     owner's call) split that target three ways:
       protein = proteinGPerKg × kg, every day, spread over the meals
       fat     = fatPct of the day — a quarter
       carbs   = the rest, and never less than the day's tier: by its
                 endurance minutes (runs and basketball; the gym is not
                 endurance), the first tier that holds them; race day (the
                 marathon) its own; the evening before a long run of
                 eve.minKm or more one gram more (§6's carb-forward Saturday
                 dinner). When the tier needs more than the rest, fat gives
                 way, down to fatMinPct.
     v5.16 had it the other way round — carbs at the tier, fat the rest up
     to 35% — and that parked every spare calorie of an easy or gym day in
     fat: 33–35% four days a week, and 4 g/kg of carbs on the Monday after
     the long run, the day the glycogen goes back in.
     Grams to the nearest 5. */
  energy: {
    activity: [
      { id: 'desk',   label: 'Mostly sitting',            pal: 1.4 },
      { id: 'mixed',  label: 'On your feet some of the day', pal: 1.55 },
      { id: 'active', label: 'On your feet most of the day', pal: 1.7 },
    ],
    runKcalPerKgKm: 1.0,
    mets: [
      { cat: 'gym', met: 3.5 },
      { cat: 'xt', match: '1v1', met: 6.5 },
      { cat: 'xt', match: 'shooting', met: 4.5 },
      { cat: 'xt', match: 'punchbag', met: 5.5 },
    ],
    adjust: [
      { to: '2026-09-30',                     kcal: 300, label: 'Lean bulk' },
      { from: '2026-10-01', to: '2027-01-24', kcal: 150, label: 'Maintenance-plus — fuel the mileage' },
      { from: '2027-01-25',                   kcal: 300, label: 'Lean bulk resumes' },
    ],
    round: 50,
    macros: {
      proteinGPerKg: 1.8,
      carbTiers: [
        { upToMin: 0,   g: 4, label: 'Rest or gym only' },
        { upToMin: 60,  g: 5, label: 'A short session' },
        { upToMin: 120, g: 6, label: 'Up to two hours' },
        {               g: 8, label: 'Long-run day', otherwise: 'Over two hours' },
      ],
      race: { g: 10, minKm: 30, label: 'Race day' },
      eve: { g: 1, minKm: 22 },
      fatPct: 0.25,
      fatMinPct: 0.2,
      round: 5,
    },
    note:'An estimate to aim at, not a measurement: your body at rest (Mifflin–St Jeor) times how active your everyday is, each session’s own cost on top (a logged run counts as run), and the phase — maintenance-plus through the build, as the plan says. Weigh in every couple of weeks and update it here; if your weight drifts more than ~0.5 kg a fortnight from where you want it, the target is off for you, not the other way round.',
  },

  /* Optional morning resting HR on the run card (in-app, v4.63). The
     reading is personal physiology and lives only in localStorage
     (`rhr-ISO`), never here; only the generic rule is data. Well above your
     own recent usual means the body has not recovered from something: poor
     sleep, illness, alcohol or stress. Agreed with the owner in chat after a
     long run abandoned at a heart rate far above normal for the pace. */
  readiness: {
    skipDelta: 10,       // bpm above your recent usual
    baselineDays: 14,    // the usual = median of readings in this window
    minReadings: 3,      // before that, no comparison is made
    note:
      'Resting heart rate this far above your usual means you have not ' +
      'recovered from something: poor sleep, illness, alcohol or stress. ' +
      'Run it easy and short, or skip it; the km are not owed. If the ' +
      'first easy km still shows a heart rate well above normal for the ' +
      'pace, walk home.',
  },

  /* Shown on the run card once a run is marked as not having happened. It
     restates the long-run guard and return rule at the moment of the
     decision; it adds no new rule. */
  missedRun: {
    note:
      'Its kilometres are gone, not owed. Do not add them to another ' +
      'day, least of all the long run. A short week stays short.',
  },

  /* One lost week is not the problem. The week AFTER is: the plan's number
     is unchanged while the body's recent history is not, so a 23 km week
     run as 9 km is followed by a 34 km week the legs have no basis for.
     Advisory only — the plan file stays canonical (§14) and the long run
     is always the session to protect, because it is the one the marathon
     is actually made of. */
  returnRule: {
    shortfall: 0.7,        // last week under 70% of plan counts as lost
    jumpRatio: 1.5,        // and this week plans more than 1.5× what was run
    note:
      'The long run is the session to protect — it is what the marathon is ' +
      'made of. Take the easy days at the slow end of the band, and drop the ' +
      'Saturday buffer before you touch anything else. Do not make up the ' +
      'missing kilometres; they are gone and chasing them is how a lost week ' +
      'becomes a lost month (rule 5).',
  },

  /* Where the running actually SITS, which is the only real audit of rule
     1. The failure mode it exists to catch is the classic one: every run
     drifting into the Z3 grey zone, hard enough to cost recovery, easy
     enough to build nothing. Benchmark is ~80% of running TIME at Z2 or
     easier — a floor, not an aim; Base should be well past it. */
  intensityTarget: {
    easyPct: 80,
    note:
      'Computed from each run’s AVERAGE heart rate, so it reads steady runs ' +
      'fairly and understates the hard end on interval days — a tempo’s ten ' +
      'hard minutes average in with its warm-up. Directionally honest, not a ' +
      'substitute for true time-in-zone.',
    good: 'Rule 1 is holding — the easy days are genuinely easy.',
    warn: 'Too much of this is landing in the grey zone. Easy means easy, or you are stealing from Wednesday and Sunday.',
  },

  /* Aerobic decoupling — efficiency over the second half of a long run
     against the first. The metric this block actually cares about, and
     the one EF cannot be: because it compares a run to ITSELF, heat,
     route, sleep and week-to-week noise largely cancel out. A hot day
     makes both halves slow, so the ratio survives what the raw number
     cannot. Only meaningful on long runs held at even effort. */
  decoupleModel: {
    good: 5, ok: 10,
    verdicts: {
      good: 'aerobically sound — the base held the pace',
      ok: 'at the edge of current fitness — normal on a step-up long run',
      poor: 'too fast, too long, too hot, or under-fuelled — read the day, not the fitness',
    },
    note:
      'Second-half EF against first-half EF. Under 5% the aerobic base is ' +
      'carrying the run; 5–10% is a long run at the edge of what fitness ' +
      'currently supports; over 10% something was wrong with the day. ' +
      'Because it measures a run against itself, it is the one long-run ' +
      'number that survives bad weather. Read it to about ±1% — the ' +
      'steppers are coarser than a stopwatch, so 4.8 and 5.2 are the ' +
      'same reading.',
  },

  /* Heart-rate zone MODEL only — generic training science, safe in the
     repo. The athlete's own resting/max HR are personal health data and
     live in localStorage (`hr` key), never here (§1 privacy). Karvonen
     %HRR rather than %max: with a low resting HR, %max badly
     overstates true intensity at the easy end. */
  zoneModel: {
    method: '% of heart-rate reserve (Karvonen) — max minus rest, not % of max',
    /* A logged run whose imported heart rate sat above the stored max
       (v5.24): every zone is scaled from that number, so the log says so
       and points at the place to change it. It never changes it itself:
       `measure` below is why (a wrist sensor can lock onto cadence). */
    seen: {
      holdSec: 10,   // seconds at or above a heart rate for it to count as held
      text:
        'This run spent {sec} s at {bpm} bpm or above, and your stored max ' +
        'is {max}. If the trace climbed smoothly into it, raise your max: ' +
        'every zone is scaled from it. If it jumped there and held, the ' +
        'watch was counting footsteps.',
      button: 'Review your max HR',
    },
    note: 'A low resting HR makes %max flatter the easy end. HRR is the honest one.',
    /* How to know a max reading is real. This number scales every zone in
       the app, so a bad one poisons months of prescription — and the two
       ways it goes wrong are opposite: age formulas read LOW, optical
       watches read HIGH. Worth more caution than any other input here. */
    measure:
      'Measure it, never estimate it — age formulas carry ±10–12 bpm, which is most of a zone. ' +
      'The honest test is the last minute of an all-out effort over 5 minutes: short reps stop ' +
      'before HR catches up, so they always read low. ' +
      'TRUST A PEAK ONLY IF the trace climbs smoothly into it and holds a few seconds. A spike ' +
      'that jumps 15 bpm and falls straight back is an artefact — and optical wrist sensors ' +
      'cadence-lock at high turnover, so a "max" within a few beats of DOUBLE your cadence is the ' +
      'watch counting footsteps, not heartbeats. Wear a chest strap for anything that sets a zone. ' +
      'A max that comes in ABOVE the stored one is normal and usually real; the zones simply widen.',
    zones: [
      { z: 1, name: 'Recovery',  lo: 0.50, hi: 0.60, use: 'Shakeouts and the day after something hard. Genuinely gentle.' },
      { z: 2, name: 'Easy',      lo: 0.60, hi: 0.70, use: 'Where 80%+ of this block lives. The §10 pace bands should land here — if they do not, the band is wrong, not you.' },
      { z: 3, name: 'Steady',    lo: 0.70, hi: 0.80, use: 'Marathon-pace work. Useful on purpose; corrosive by accident — this is the grey zone easy runs drift into.' },
      { z: 4, name: 'Threshold', lo: 0.80, hi: 0.90, use: 'Wednesday tempos. The most trainable quality between here and January.' },
      { z: 5, name: 'VO2max',    lo: 0.90, hi: 1.00, use: 'The 2-mile TT, the parkrun, the last two laps of anything. Rarely, and never by accident.' },
    ],
  },

  /* Run-log stepper model (§4.8): estimates centre on the runner's own
     last 3 similar runs; these are the bounds and steps of the ± controls
     and the neutral fallbacks before any history exists. */
  logModel: {
    /* paceSpan was ±30 s/km, which was exactly the problem: with no history
       for a class the estimate falls back to the plan's band midpoint, and
       this athlete runs about 30 s/km faster than the band — so the true
       value sat ON the edge and, on 10 Sep 2026, outside it. 5:50/km could
       not be entered against a 6:23 estimate at all. Every class cold-starts
       once, so widening this is the difference between logging the run and
       logging a rounded guess. */
    paceStep: 5,  paceSpan: 60,     // ± seconds/km around the estimate
    /* A distance or time corrected by no more than this against the
       imported track (a GPS 5.04 km put right to the track's 5.00) keeps
       the track's analysis; a bigger change is a different run (v5.23). */
    keepTrackWithin: 0.03,
    /* hrStep was 2, which meant ODD heart rates did not exist: from an even
       centre only even values are reachable, so a run averaging an odd bpm was
       unloggable. Not merely imprecise — EF is (m/min) ÷ HR, so 2 bpm of
       quantisation on ~150 injects up to ~1.3% error into a number whose
       real signal across a four-week block is a few percent. */
    hrStep: 1,    hrSpan: 20,       // ± bpm around the estimate
    fallbackHr: { recovery: 140, easy: 150, long: 152, quality: 170, race: 182 },
    /* Long runs can optionally carry two more numbers — first-half pace
       and second-half average HR — which is everything needed to compute
       aerobic decoupling (see decoupleModel). Same steps and spans as the
       headline pair — but a finer pace step, because 5 s/km of the first
       half moves the decoupling reading by over a point, and the
       thresholds sit at 5 and 10. */
    halfPaceStep: 2, halfPaceSpan: 20, halfHrSpan: 20,
    /* Recovery runs sit ~60–90 s/km slower than easy — a deliberate gap,
       not a bad day, so the stepper opens there rather than at easy pace. */
    recoveryPaceAdd: 75,
    /* Temperature is logged because without it every pace-at-HR
       comparison is really a weather comparison (§10 benchmark). */
    tempStep: 1, tempMin: -5, tempMax: 40, tempDefault: 16,
  },

  /* Saturday is a RECOVERY run, not an easy one (Aug 2026, athlete's
     call). Rule 10 already said Saturday belongs to Sunday, so prescribing
     Z2 for the one session whose entire purpose is arriving fresh the next
     morning was the plan disagreeing with its own rule. He had run it at
     Z1 twice on instinct before the plan caught up — 15 Aug at 59.6% HRR,
     29 Aug at 60.5% — and both Sundays that followed were the best long
     runs of the block. The zone token is expanded to real bpm by the
     renderer (§4.10). */
  recoveryNote:
    'Z1 recovery — HR decides, not the clock. Expect 60–90 s/km slower ' +
    'than easy, and slower still is fine. Saturday belongs to Sunday ' +
    '(rule 10): this run is blood flow, not fitness',

  /* Run cues (§6): micro-doses stapled onto the easy runs — the plyo dose
     for tendon stiffness and running economy, Thursday strides to stay
     sharp. Keyed by run slot; special-week fixed runs carry their own
     details.

     ROPE, NOT HOPS, WHERE THERE IS A CHOICE (Aug 2026). The athlete skipped
     from 9–13 in boxing and reactivated it at 22, which is where the
     unusually high cadence comes from — 86 easy, 92–97 racing, no decay at
     100 minutes. The stimulus is identical to a pogo hop (stiff ankle,
     quiet landing, short ground contact) but the motor pattern is already
     owned, so the quality is higher and the adherence is better. 60 s of
     rope is roughly the 2×15 dose. */
  runCues: {
    /* Plyo micro-dose removed for the block (Sep 2026): Friday basketball
       already supplies jumps, landings, cuts and accelerations, and extra
       impact at 40–65 km/week is cost without benefit. Strides stay — they
       are running, not plyometrics. Plyo returns post-race with jump work. */
    tue: null,
    thu: 'finish with 4×20 s relaxed strides',
  },

  /* Dark-runs rule (§12 rule 8): evening runs need kit once the light goes.
     Oct: 17:10 runs are dusk/dark · Nov onwards: even 16:15 is dark. */
  darkKit: {
    text: 'Dark out — headtorch + hi-vis',
    tiers: [
      { fromDate: '2026-10-01', afterMin: 1020 },   // ≥17:00 starts
      { fromDate: '2026-11-01', afterMin: 960 },    // ≥16:00 starts
    ],
  },

  /* ====================================================================
     BLOCKS — the app is built around this array (§14). Block one is the
     marathon block; block two ships pre-defined (Recovery & return).
     After the last block, dates resolve to defaultWeek.
     ==================================================================== */
  blocks: [

  /* ---------------------- BLOCK 1 · MARATHON --------------------------- */
  {
    id: 'marathon',
    name: 'Marathon block',
    start: '2026-06-29',         // Mon
    weeks: 30,
    phases: { base: [1, 10], build: [11, 27], taper: [28, 30] },

    /* ---- The 30-week table (§7) ----
       wk · phase · weekly km · long-run km · Wednesday session · Sunday
       session · flags/notes. Dates derive from start + wk everywhere.
       wedShoe/lrShoe assign §11 jobs per week (design, not new training
       data). wed/sun = null → fully special week (§9 owns the days). */
    weekTable: [
      { wk: 1,  phase: 'base',  km: 15, lr: 8,  wed: 'Easy + strides', sun: 'Long 8 easy',  wedShoe: 'Evo SL', lrShoe: 'Ghost', notes: 'Settle into 4 runs/wk, all conversational' },
      { wk: 2,  phase: 'base',  km: 17, lr: 9,  wed: 'Easy',           sun: 'Long 9 easy',  wedShoe: 'Ghost',  lrShoe: 'Ghost' },
      { wk: 3,  phase: 'base',  km: 19, lr: 11, wed: 'Easy + strides', sun: 'Long 11 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost' },
      { wk: 4,  phase: 'base',  km: 16, lr: 8,  wed: 'Easy',           sun: 'Long 8 easy',  wedShoe: 'Ghost',  lrShoe: 'Ghost', cutback: true },
      { wk: 5,  phase: 'base',  km: 21, lr: 12, wed: 'Easy + strides', sun: 'Long 12 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost' },
      { wk: 6,  phase: 'base',  km: 24, lr: 13, wed: 'Easy',           sun: 'Long 13 easy', wedShoe: 'Ghost',  lrShoe: 'Ghost' },
      /* Wks 7–13 rebalanced (Aug 2026, Strava audit): weekly km raised with
         the long runs UNCHANGED, pulling the long run's share of the week
         from ~55–64% down toward ~47–50%. All growth lands midweek — the
         Tue/Wed/Thu runs were 2–4 km against a demonstrated 13 km long run,
         too short to build anything. Build weeks from 14 stay as planned
         (their share is already ~50%, normal for a constrained schedule). */
      { wk: 7,  phase: 'base',  km: 29, lr: 15, wed: 'Tempo 10 min steady', sun: 'Long 15 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost', notes: 'First tempo' },
      { wk: 8,  phase: 'base',  km: 23, lr: 11, wed: 'Easy',           sun: 'Long 11 easy', wedShoe: 'Ghost',  lrShoe: 'Ghost', cutback: true, notes: '2-MILE TT Fri · Tue 400s rehearsal' },
      { wk: 9,  phase: 'base',  km: 34, lr: 16, wed: 'Tempo 15 min',   sun: 'Long 16 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost' },
      { wk: 10, phase: 'base',  km: 38, lr: 18, wed: 'Tempo 20 min',   sun: 'Long 18 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost', notes: 'Base complete' },
      { wk: 11, phase: 'build', km: 41, lr: 19, wed: 'Tempo 2×10 min @ threshold', sun: 'Long 19 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost', notes: 'Build begins' },
      { wk: 12, phase: 'build', km: 43, lr: 21, wed: 'Tempo 25 min continuous',    sun: 'Long 21 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost' },
      { wk: 13, phase: 'build', km: 35, lr: 16, wed: 'Easy + strides', sun: 'Long 16 easy', wedShoe: 'Evo SL', lrShoe: 'Ghost', cutback: true },
      { wk: 14, phase: 'build', km: 42, lr: 22, wed: '5×3 min @ threshold', sun: 'Long 22 — last 6 @ MP', wedShoe: 'Evo SL', lrShoe: 'Evo SL', notes: 'First MP work; study modules start' },
      { wk: 15, phase: 'build', km: 45, lr: 24, wed: 'Easy 6 (back from illness)', sun: 'Long 24 — last 6 @ MP',  wedShoe: 'Ghost', lrShoe: 'Evo SL', notes: 'Back from illness: Wed eased, Sun as planned' },
      { wk: 16, phase: 'build', km: 50, lr: 26, wed: '4×5 min @ threshold', sun: 'Long 26 — last 8 @ MP', wedShoe: 'Evo SL', lrShoe: 'Evo SL' },
      /* Oct 2026, the athlete's call after a week lost to illness (wk 14):
         the parkrun moves back a week, so weeks 17 and 18 change places —
         the race keeps its cutback and its easy days, and the build reads
         15 · 16 · 17 then the cutback, the illness having been the rest. */
      { wk: 17, phase: 'build', km: 50, lr: 26, wed: 'Tempo 30 min',   sun: 'Long 26 — 2×5 @ MP',     wedShoe: 'Evo SL', lrShoe: 'Evo SL', notes: 'Swapped with wk 18 — parkrun moved back a week' },
      { wk: 18, phase: 'build', km: 36, lr: 16, wed: 'Easy 5 (race week)', sun: 'Long 16 easy — recovery', wedShoe: 'Ghost', lrShoe: 'Ghost', cutback: true, key: true, noBasketball: true, notes: 'PARKRUN 5K PB Sat' },
      { wk: 19, phase: 'build', km: 54, lr: 28, wed: '6×3 min @ threshold', sun: 'Long 28 — last 10 @ MP', wedShoe: 'Evo SL', lrShoe: 'Evo SL' },
      { wk: 20, phase: 'build', km: 58, lr: 30, wed: 'Tempo 2×15 min', sun: 'Long 30 — 12 @ MP',      wedShoe: 'Evo SL', lrShoe: 'Evo SL', key: true, notes: 'First 30 km · as lived: illness from Thu 12 Nov' },
      { wk: 21, phase: 'build', km: 46, lr: 22, wed: 'Easy + strides', sun: 'Long 22 easy',           wedShoe: 'Evo SL', lrShoe: 'Ghost', cutback: true, key: true, noBasketball: true, notes: '5K TIME TRIAL Sat (the second go) · as lived: lost to illness' },
      { wk: 22, phase: 'build', km: 56, lr: 28, wed: 'Tempo 30 min',   sun: 'Long 28 — last 10 @ MP', wedShoe: 'Evo SL', lrShoe: 'Evo SL', key: true, notes: 'Racer arrives, keep boxed · as lived: back from illness Wed 25 Nov' },
      { wk: 23, phase: 'build', km: 60, lr: 30, wed: 'Tempo 2×15 min', sun: 'Long 30 — last 12 @ MP (Evo SL)', wedShoe: 'Evo SL', lrShoe: 'Evo SL', key: true, notes: 'Peak volume · Pro 4 fit-check Tue · as lived: rebuilding after illness, fit-check moved to Wk 24' },
      { wk: 24, phase: 'build', km: 35, lr: 21, wed: null, sun: null,  key: true, noBasketball: true, notes: 'TUNE-UP half (see §9) · reads where you are after the illness' },
      { wk: 25, phase: 'build', km: 46, lr: 22, wed: 'Easy',           sun: 'Long 22 easy',           wedShoe: 'Ghost',  lrShoe: 'Ghost', cutback: true, notes: 'Optional Pro 4 parkrun Sat (controlled)' },
      { wk: 26, phase: 'build', km: 56, lr: 26, wed: 'Tempo 20 min',   sun: 'DRESS REHEARSAL 26 km — last 14–16 @ MP (Pro 4)', wedShoe: 'Evo SL', lrShoe: 'Pro 4', key: true, offWork: true, noBasketball: true, notes: 'Off work · Christmas Fri' },
      { wk: 27, phase: 'build', km: 58, lr: 30, wed: 'Easy + strides', sun: 'PEAK 30 km easy/steady (Evo SL) — cap at 3h20, run by time', wedShoe: 'Evo SL', lrShoe: 'Evo SL', key: true, offWork: true, noBasketball: true, notes: 'Off work · NYD Fri' },
      { wk: 28, phase: 'taper', km: 40, lr: 18, wed: 'Easy + strides', sun: 'Long 18 — mid 6–8 @ MP (Pro 4 sharpener)', wedShoe: 'Evo SL', lrShoe: 'Pro 4', key: true, notes: 'Taper begins' },
      { wk: 29, phase: 'taper', km: 28, lr: 13, wed: '5×3 min @ MP',   sun: 'Long 13 easy',           wedShoe: 'Evo SL', lrShoe: 'Ghost', notes: 'Fresh is the goal' },
      { wk: 30, phase: 'taper', km: 15, lr: 42.2, wed: null, sun: null, race: true, key: true, noBasketball: true, notes: 'RACE WEEK (see §9)' },
    ],

    /* Weeks whose run distances are hand-set by §9, excluded from the
       algorithm split test. (26–27 keep algorithmic distances — only the
       day scaffold goes on holiday.) */
    specialDistanceWeeks: [8, 15, 18, 24, 30],

    /* ---- Phase deltas (§6) ---- */
    friGermanEnd: [
      { fromWk: 1,  end: '12:00' },   // Base
      { fromWk: 11, end: '11:30' },   // Build
      { fromWk: 23, end: '10:30' },   // Wk 23+ and Taper
    ],
    satGym: [
      { fromWk: 1,  mins: 50, title: 'Gym — Lower B (light–moderate)',
        detail: 'Base only · RPE cap, no progression chasing — the long run owns tomorrow',
        plan: [
          { ex: 'Deadlift',          sets: '3 × 5 @ RPE 7' },
          { ex: 'Romanian deadlift', sets: '3 × 8 light' },
          { ex: 'Step-ups',          sets: '2 × 10/leg' },
          { ex: 'Calf raises',       sets: '3 × 15' },
          { ex: 'Plank finisher',    sets: '3 × 45s' },
        ] },
      /* Wk 4+: Lower B moves to Monday (day AFTER the long run) — Saturday
         legs stay fresh. Wks 1–3 keep the old slot so history stays true. */
      /* Nothing on Saturday from Wk 4 onward. Core + calves used to sit
         here from Wk 11, which put calf loading ~20 h before a 26–32 km
         long run and contradicted the reason Lower B was moved off in the
         first place. It now lives on Tuesday (see the Wk 11 scaffold),
         five days clear of Sunday. */
      { fromWk: 4, none: true },
    ],
    gymMaintenanceFromWk: 23,   // both upper sessions → maintenance (reduced sets, keep the strength)
    /* Gym deload on running cutback weeks, from Wk 13 (§6). Strength is
       maintained on roughly a third of the volume that built it, so
       halving sets costs almost nothing — while the fatigue, and the
       connective-tissue load that stacks on top of 40–60 km weeks, does
       come off. LOAD NEVER DROPS: cutting weight is what loses strength;
       cutting sets is what sheds fatigue. Before Wk 13 the running is
       small enough that the gym should just keep building. */
    gymDeload: {
      fromWk: 13, setFactor: 0.5, minSets: 2,
      /* alsoWeeks overrides fromWk. The "before Wk 13 the gym just keeps
         building" rule is about RUNNING volume being small — it says
         nothing about a week that contains a maximal effort. Wk 8 has the
         2-mile TT in it, so freshness outranks the build. */
      alsoWeeks: [8],
      note: 'Deload — SAME weights, half the sets. The cutback is for adapting, not just for running less',
    },
    bulkNote: 'Lean bulk pauses ~Oct–Jan: eat maintenance-plus to fuel mileage.',

    /* ---- Standard week templates with times (§5–6) ----
       Entry schema:
         t/end        fixed times "HH:MM"
         run          run slot: 'tue' | 'wed' | 'thu' | 'sat' | 'long'
                      (builder computes distance, duration, shoe, pace and
                      injects a 15-min shower block after)
         after: true  starts when the previous block ends (needs end/mins)
         cat          category token (§3)
         doable       tick-off block (runs, gym, XT, German active, study,
                      reading only — never lunch)
         quiet        fixed-life rendering hint (thin row, not a card)   */
    templates: {

      /* Monday — recovery, no run */
      0: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating — non-negotiable', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening across the day', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', detail: 'German podcasts', cat: 'work', quiet: true },
        { t: '17:00', end: '17:30', title: 'Punchbag', detail: '6 × 3 min rounds, 1 min rest — Monday has no run', cat: 'xt', doable: true },
        { t: '17:30', end: '18:30', title: 'Shower + snack', cat: 'routine', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Fixed anchor — never scheduled over', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'German active study', detail: 'Grammar / writing', cat: 'german', doable: true },
        { t: '21:00', end: '22:00', title: 'German media', detail: 'TV / film in German (passive)', cat: 'german', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],

      /* Tuesday — easy run + Upper A */
      1: [
        { t: '06:45', end: '07:45', title: 'Wake · Anki · breakfast', detail: 'Lie-in vs work days · 15 min Anki', cat: 'routine', quiet: true },
        { t: '07:45', end: '08:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
        { t: '08:00', end: '15:00', title: 'College', detail: 'Incl ~3h flexible study periods', cat: 'study', quiet: true },
        { t: '15:00', end: '16:00', title: 'Commute + snack', detail: 'Home ~16:00', cat: 'work', quiet: true },
        { t: '16:15', run: 'tue' },
        { after: true, end: '18:30', title: 'Study', detail: 'Until dinner — any subject, interchangeable', cat: 'study', doable: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        Object.assign({ t: '19:30', end: '20:45' }, UPPER_A),
        { t: '20:45', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],

      /* Wednesday — quality run (the week's hard session) */
      2: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:10', run: 'wed' },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Study', detail: 'Moved into the old gym slot — any subject, interchangeable', cat: 'study', doable: true },
        { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],

      /* Thursday — easy run + protected evening */
      3: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:10', run: 'thu' },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Protected free evening', detail: 'The release valve — flex ≤1h to study only on deadline weeks', cat: 'free', quiet: true },
        { t: '21:00', end: '22:00', title: 'Deep reading anchor', cat: 'reading', doable: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],

      /* Friday — German + Upper B + evening out + basketball. No run. */
      4: [
        { t: '07:00', end: '07:30', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '07:30', end: '12:00', title: 'German active study', detail: 'The deep German block — end time set by phase', cat: 'german', doable: true, friGerman: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        Object.assign({ t: '13:00', end: '14:30' }, UPPER_B),
        { t: '15:30', end: '19:00', title: 'Afternoon — out', detail: 'Standing Friday plans through the evening', cat: 'free', quiet: true },
        { t: '19:00', end: '20:00', title: 'Basketball — 1v1', detail: 'THE TRAINING HALF. ~500 kcal at ~6.5 METs: continuous, no subs, repeated accelerations, cuts and jumps. This is the block’s only genuine top-end work (running is 98% Z2) and its only lateral loading (running is purely sagittal) — hips, adductors, reactive strength. Also its highest acute injury risk: ankles. Flex THIS half first when legs are cooked', cat: 'xt', doable: true, basketball: true },
        { t: '20:00', end: '21:00', title: 'Basketball — shooting', detail: '~350 kcal at ~4.5 METs — jogging for rebounds, about a brisk walk. Active recovery, not training. Keep this half on tired legs; drop it first when time is short', cat: 'xt', doable: true, basketball: true },
        { t: '21:00', end: '22:00', title: 'Evening — out', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],

      /* Saturday — buffer run + study */
      5: [
        { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
        { t: '08:00', end: '08:30', title: 'Breakfast', cat: 'meal', quiet: true },
        { t: '08:30', run: 'sat' },
        { after: true, satGym: true, cat: 'gym', doable: true, gym: 'lower' },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Study', cat: 'study', doable: true },
        { t: '16:30', end: '19:00', title: 'Free — social / hobbies', cat: 'free', quiet: true },
        { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true, carbEve: true },
        { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],

      /* Sunday — long run + reading */
      6: [
        { t: '07:30', end: '08:15', title: 'Wake · Anki', cat: 'routine', quiet: true },
        { t: '08:15', end: '08:30', title: 'Porridge + coffee', detail: 'Fuel the long run', cat: 'meal', quiet: true },
        { t: '08:30', run: 'long' },
        { after: true, mins: 30, title: 'Big refuel', cat: 'meal', quiet: true },
        { t: '13:30', end: '16:30', title: 'Study', detail: 'Start shifts later after the biggest runs · end 16:30', cat: 'study', doable: true },
        { t: '17:00', end: '18:00', title: 'German media', detail: 'Film / series in German (passive)', cat: 'german', quiet: true },
        { t: '18:00', end: '18:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '18:30', end: '19:30', title: 'Free', cat: 'free', quiet: true },
        { t: '19:30', end: '21:00', title: 'Sunday reading catch-up', cat: 'reading', doable: true },
        { t: '21:00', end: '22:00', title: 'Wind down', detail: 'Reading IS wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
    },

    /* ---- Scaffold eras (§16 answered, Jul 2026) ----
       The Tuesday course finished early: from Wk 3 Tuesday is a work day (run
       moves 16:15 → 17:10; study rides the quiet spells at work — never
       flat out). From Wk 12 (Mon 14 Sep, second Monday) college lands
       on Mondays: Monday becomes the college day, evening unchanged.
       Weeks 1–2 keep the original templates so history stays true. */
    scaffolds: [
      { fromWk: 3, days: {
        1: [
          { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating', cat: 'routine', quiet: true },
          { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '07:00', end: '12:00', title: 'Work', detail: 'Quiet spells = study — never flat out', cat: 'work', quiet: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Work', detail: 'More study in the gaps', cat: 'work', quiet: true },
          { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
          { t: '17:10', run: 'tue' },
          { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
          Object.assign({ t: '19:30', end: '20:45' }, UPPER_A),
          { t: '20:45', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
      } },
      /* Wks 4–10: punchbag retired (Jul 2026) — Lower B moves to Monday,
         the day AFTER the long run, so Saturday's legs stay fresh for it. */
      { fromWk: 4, days: {
        0: [
          { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating — non-negotiable', cat: 'routine', quiet: true },
          { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening across the day', cat: 'work', quiet: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
          { t: '16:30', end: '17:00', title: 'Commute home', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '17:10', end: '18:05', title: 'Gym — Lower B (light–moderate)', cat: 'gym', doable: true,
            detail: 'Day-after-long-run legs · RPE cap 7, insurance not progression — never grind, Wednesday quality is two days off',
            plan: [
              { ex: 'Deadlift',          sets: '3 × 5 @ RPE 7' },
              { ex: 'Romanian deadlift', sets: '3 × 8 light' },
              { ex: 'Step-ups',          sets: '2 × 10/leg' },
              { ex: 'Calf raises',       sets: '3 × 15' },
              { ex: 'Plank finisher',    sets: '3 × 45s' },
            ] },
          { t: '18:05', end: '18:30', title: 'Shower + snack', cat: 'routine', quiet: true },
          { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Fixed anchor — never scheduled over', cat: 'meal', quiet: true },
          { t: '19:30', end: '21:00', title: 'German active study', detail: 'Grammar / writing', cat: 'german', doable: true },
          { t: '21:00', end: '22:00', title: 'German media', detail: 'TV / film in German (passive)', cat: 'german', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
        /* Upper B also moves Fri → Sat from Wk 4: Fridays proved the
           fragile day, and Base Saturdays are clear (Sat km mostly 0). */
        4: [
          { t: '07:00', end: '07:30', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
          { t: '07:30', end: '12:00', title: 'German active study', detail: 'The deep German block — end time set by phase', cat: 'german', doable: true, friGerman: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '15:30', title: 'Free / errands', detail: 'Upper B lives on Saturday now — Friday breathes', cat: 'free', quiet: true },
          { t: '15:30', end: '19:00', title: 'Afternoon — out', detail: 'Standing Friday plans through the evening', cat: 'free', quiet: true },
          { t: '19:00', end: '20:00', title: 'Basketball — 1v1', detail: 'THE TRAINING HALF. ~500 kcal at ~6.5 METs: continuous, no subs, repeated accelerations, cuts and jumps. This is the block’s only genuine top-end work (running is 98% Z2) and its only lateral loading (running is purely sagittal) — hips, adductors, reactive strength. Also its highest acute injury risk: ankles. Flex THIS half first when legs are cooked', cat: 'xt', doable: true, basketball: true },
        { t: '20:00', end: '21:00', title: 'Basketball — shooting', detail: '~350 kcal at ~4.5 METs — jogging for rebounds, about a brisk walk. Active recovery, not training. Keep this half on tired legs; drop it first when time is short', cat: 'xt', doable: true, basketball: true },
          { t: '21:00', end: '22:00', title: 'Evening — out', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
        5: [
          { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
          { t: '08:00', end: '08:30', title: 'Breakfast', cat: 'meal', quiet: true },
          { t: '08:30', run: 'sat' },
          { after: true, satGym: true, cat: 'gym', doable: true, gym: 'lower' },
          Object.assign({ t: '10:00', end: '11:30' }, UPPER_B),
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Study', cat: 'study', doable: true },
          { t: '16:30', end: '19:00', title: 'Free — social / hobbies', cat: 'free', quiet: true },
          { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true, carbEve: true },
          { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
      } },
      /* Wks 11–16: Lower B drops to maintenance — the hinge and the legs
         stay through the first half of Build at a cost Wednesday won't
         notice. (Wk 11 is still a work Monday; college takes over Wk 12.) */
      { fromWk: 11, days: {
        /* Tuesday is the plain work-day shape. Core + calves used to sit
           here after Upper A, which put calf loading ~20 h before the
           Wednesday tempo — the same mistake that moved it off Saturday,
           aimed at a different session. It lives on Monday now. */
        1: [
          { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating', cat: 'routine', quiet: true },
          { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '07:00', end: '12:00', title: 'Work', detail: 'Quiet spells = study — never flat out', cat: 'work', quiet: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Work', detail: 'More study in the gaps', cat: 'work', quiet: true },
          { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
          { t: '17:10', run: 'tue' },
          { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
          Object.assign({ t: '19:30', end: '20:45' }, UPPER_A),
          { t: '20:45', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
        0: [
          { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating — non-negotiable', cat: 'routine', quiet: true },
          { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening across the day', cat: 'work', quiet: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
          { t: '16:30', end: '17:00', title: 'Commute home', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '17:10', end: '17:55', title: 'Gym — Lower B + core/calves (maintenance)', cat: 'gym', doable: true,
            detail: 'Keep the hinge, lose the fatigue · RPE ≤ 7, in and out · absorbs the trunk and calf work: day-after-long-run legs, two days clear of Wednesday, six clear of Sunday',
            plan: [
              { ex: 'Deadlift',              sets: '2 × 5 @ RPE 6–7' },
              { ex: 'Romanian deadlift',     sets: '2 × 8 light' },
              { ex: 'Straight-leg calf raises', sets: '2 × 15' },
              { ex: 'Bent-knee calf raises', sets: '2 × 12 — soleus, the marathon muscle' },
              { ex: 'Plank',                 sets: '3 × 45s' },
              { ex: 'Side plank',            sets: '2 × 30s/side' },
              { ex: 'Dead bugs',             sets: '3 × 10' },
              { ex: 'Glute bridges',         sets: '2 × 15' },
            ] },
          { t: '17:55', end: '18:30', title: 'Shower + snack', cat: 'routine', quiet: true },
          { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Fixed anchor — never scheduled over', cat: 'meal', quiet: true },
          { t: '19:30', end: '21:00', title: 'German active study', detail: 'Grammar / writing', cat: 'german', doable: true },
          { t: '21:00', end: '22:00', title: 'German media', detail: 'TV / film in German (passive)', cat: 'german', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
      } },
      { fromWk: 12, days: {
        0: [
          { t: '06:45', end: '07:45', title: 'Wake · Anki · breakfast', detail: 'College lie-in vs work days · 15 min Anki', cat: 'routine', quiet: true },
          { t: '07:45', end: '08:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '08:00', end: '15:00', title: 'College', detail: 'College day (Mondays from 14 Sep) · free periods = study', cat: 'study', quiet: true },
          { t: '15:00', end: '16:00', title: 'Commute + snack', detail: 'Home ~16:00', cat: 'work', quiet: true },
          Object.assign({ t: '16:30', end: '17:40' }, MON_LONG),
          { t: '17:40', end: '18:30', title: 'Shower · feet up', cat: 'routine', quiet: true },
          { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Fixed anchor — never scheduled over', cat: 'meal', quiet: true },
          { t: '19:30', end: '21:00', title: 'German active study', detail: 'Grammar / writing', cat: 'german', doable: true },
          { t: '21:00', end: '22:00', title: 'German media', detail: 'TV / film in German (passive)', cat: 'german', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
        1: [
          { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating', cat: 'routine', quiet: true },
          { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '07:00', end: '12:00', title: 'Work', detail: 'Quiet spells = study — never flat out', cat: 'work', quiet: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Work', detail: 'More study in the gaps', cat: 'work', quiet: true },
          { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
          { t: '17:10', run: 'tue' },
          { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
          { t: '19:30', end: '21:00', title: 'Study', detail: 'Any subject — the slot is the commitment', cat: 'study', doable: true },
          { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
        2: [
          { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating', cat: 'routine', quiet: true },
          { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening', cat: 'work', quiet: true },
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
          { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
          { t: '17:10', run: 'wed' },
          { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
          Object.assign({ t: '19:30', end: '20:20' }, WED_PUSH),
          { t: '20:20', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
        5: [
          { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
          { t: '08:00', end: '08:30', title: 'Breakfast', cat: 'meal', quiet: true },
          { t: '08:30', run: 'sat' },
          Object.assign({ t: '10:00', end: '10:50' }, SAT_LIGHT),
          { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
          { t: '13:00', end: '16:30', title: 'Study', cat: 'study', doable: true },
          { t: '16:30', end: '19:00', title: 'Free — social / hobbies', cat: 'free', quiet: true },
          { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true, carbEve: true },
          { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
      } },
      /* Wk 17+: Lower B retired for real — Monday becomes the true zero
         day exactly as the 50–60 km weeks arrive (18–23) and stays zero
         through taper. Race week (30) overrides with its own Monday. */
      { fromWk: 17, days: {
        0: [
          { t: '06:45', end: '07:45', title: 'Wake · Anki · breakfast', detail: 'College lie-in vs work days · 15 min Anki', cat: 'routine', quiet: true },
          { t: '07:45', end: '08:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
          { t: '08:00', end: '15:00', title: 'College', detail: 'College day (Mondays from 14 Sep) · free periods = study', cat: 'study', quiet: true },
          { t: '15:00', end: '16:00', title: 'Commute + snack', detail: 'Home ~16:00', cat: 'work', quiet: true },
          Object.assign({ t: '16:30', end: '17:40' }, MON_LONG),
          { t: '17:40', end: '18:30', title: 'Shower · feet up', cat: 'routine', quiet: true },
          { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Fixed anchor — never scheduled over', cat: 'meal', quiet: true },
          { t: '19:30', end: '21:00', title: 'German active study', detail: 'Grammar / writing', cat: 'german', doable: true },
          { t: '21:00', end: '22:00', title: 'German media', detail: 'TV / film in German (passive)', cat: 'german', quiet: true },
          { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
          { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
        ],
      } },
    ],

    /* ---- Special weeks & templates (§9) — override the standard day ----
       Per week: days[dayIndex] with either
         run: {...}   patch the day's run (km/title/detail/shoe/pace)
         noRun: true  remove run + shower
         noGym: true  remove gym blocks
         blocks: []   full replacement day                                 */
    specialWeeks: {

      /* Week 8 — the one sanctioned benchmark before October (Fri 21 Aug),
         on the track: 8 lanes, IAAF/UKA-certified surface, so the
         number is properly comparable to October's parkrun. Friday-only
         access sets the day; 16:30 sets the shape (circadian peak, German
         block intact). Tue is a 4×400 pacing rehearsal — the only speed
         work since June, so the legs must meet goal lap pace once before
         race day. Wed trims to 2 km · Thu shakeout primes · Sat run
         dropped as the deliberate cost of an all-out effort (Upper B
         stays). Week lands ~23 km; 8 sits in specialDistanceWeeks. */
      8: {
        label: 'Cutback · 2-MILE TT',
        days: {
          /* Monday: Lower B dropped for the week. Every OTHER race week in
             the block carries only the Monday microdose, which the
             three-tier fatigue rule already scales (and Wks 26, 27 and 30
             drop entirely). Wk 8 is the one race week that still had a
             full Lower B, purely because it falls in the Wks 4–10 era.
             The clash is with TUESDAY, not Friday: deadlifts, step-ups and
             calf raises land ~20 h before the 4 × 400 rehearsal, which is
             the only speed work since June and the session that actually
             decides whether the TT opens at 1:39. Lower B is explicitly
             insurance rather than progression (RPE ≤ 7, §6), so a week off
             costs nothing it was ever buying. */
          0: { blocks: [
            { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', detail: '15 min Anki while eating — non-negotiable', cat: 'routine', quiet: true },
            { t: '06:45', end: '07:00', title: 'Commute', detail: 'German podcasts', cat: 'work', quiet: true },
            { t: '07:00', end: '12:00', title: 'Work', detail: '~2h passive German listening across the day', cat: 'work', quiet: true },
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
            { t: '16:30', end: '17:00', title: 'Commute home', detail: 'German podcasts', cat: 'work', quiet: true },
            { t: '17:00', end: '18:30', title: 'Full rest — no legs this week', detail: 'Lower B is OFF for TT week. It is insurance, not progression — one week off costs nothing it was buying, and deadlifts, step-ups and calf raises 20 h before tomorrow’s 4 × 400 would cost the session that matters most', cat: 'free', quiet: true },
            { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Fixed anchor — never scheduled over', cat: 'meal', quiet: true },
            { t: '19:30', end: '21:00', title: 'German active study', detail: 'Grammar / writing', cat: 'german', doable: true },
            { t: '21:00', end: '22:00', title: 'German media', detail: 'TV / film in German (passive)', cat: 'german', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          1: { run: { km: 5, title: 'TT rehearsal — 4 × 400 m', shoe: 'Evo SL', detail: 'Evo SL · 1.5 km easy warm-up · 4 × 400 m at goal lap pace — 1:36–1:37 each (4:00/km), watch-measured on a flat stretch — with 400 m jog recoveries · 1 km cool-down. The ONLY job is to teach the legs what 1:36 feels like so Friday’s open is automatic. Do not race these — leave the fitness in them' } },
          2: { run: { km: 2, title: 'Easy 2', detail: 'Short and genuinely easy — the time trial is Friday' } },
          /* The 200s are a pace CALIBRATION, not a workout. Tuesday's job
             was to teach the legs 1:36, and reps with full recoveries
             almost always drift quicker than that — which leaves the body
             calibrated to a pace that would blow the TT up by lap 5. Two
             controlled 200s at 48 s cost nothing and reset the number.
             Reset it here or open on Friday guessing. */
          3: { run: { km: 2, title: 'Shakeout + goal-pace 200s', detail: 'Very easy 2 km, then 2 × 200 m in EXACTLY 48 s — that is 1:36 per 400, Friday’s opening lap. If Tuesday’s reps came out quicker than 1:36 (they usually do — full recoveries flatter you), the legs are calibrated to the wrong number and this is the last chance to reset it. CONTROLLED, not hard: 96 seconds of work total, walk back between. A full rest day before a race leaves the legs flat — this primes them at no fatigue cost, the same way wks 24 and 30 open their race days' } },
          4: { blocks: [
            { t: '07:00', end: '07:30', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
            { t: '07:30', end: '12:00', title: 'German active study', detail: 'The deep German block — the 16:30 gun means today keeps it in full', cat: 'german', doable: true, friGerman: true },
            { t: '12:00', end: '13:00', title: 'Lunch', detail: 'Carb-forward, ~3.5 h before the gun — normal food, nothing new', cat: 'meal', quiet: true },
            { t: '13:00', end: '14:30', title: 'Free — legs up', cat: 'free', quiet: true },
            { t: '14:30', end: '14:45', title: 'Top-up snack', detail: 'Small and simple ~2 h out — banana or toast, or practise a gel', cat: 'meal', quiet: true },
            { t: '15:00', end: '16:00', title: 'Travel to the track', detail: '~1 h — 8-lane certified track, worth the drive', cat: 'routine', quiet: true },
            { t: '16:00', end: '16:25', title: 'Warm-up', detail: '2 km easy + 3–4 build-up strides — never hit a hard effort cold', cat: 'run', quiet: true },
            { t: '16:30', end: '16:45', title: '2-MILE TIME TRIAL', detail: 'Evo SL · 8 laps, LANE 1 — the 2-mile finish is ~18 m PAST the 8-lap mark, about 4 s, so the table clock is the lap board not the result · THE SCRIPT — laps 1–2: 1:37, controlled but not crawling · laps 3–5: 1:36 · lap 6: THE DECISION — still controlled? start winding up · laps 7–8: 1:34 then everything. Nothing before lap 6 can win this; everything before lap 6 can lose it — the classic 2-mile death is opening at mile pace and dying by lap 5. A fast day shows up in the LAST two laps, nowhere else · THE TWO BRANCHES — through 5 laps in 8:02 and still CONTROLLED: 1:32, 1:30, 1:28 home and you finish ~12:36. Through in 8:02 and already HANGING ON: hold 1:36 to the line for 12:54. Both are a huge PB; only one is available on the day, and lap 6 is where you find out which — not lap 1 · THE BAIL-OUT: if 1:36 already feels like work by lap 3, settle to 1:38 and race the back half — a controlled 13:00 beats a blown 13:40, and the number still recalibrates the zones · afterwards log the peak HR from the final lap — it recalibrates every training zone for the next 22 weeks', cat: 'run', doable: true, runKm: 3.2, shoe: 'Evo SL', estPace: '3:59',
              /* Re-anchored Aug 2026 to a 12:48 target (4:00/km) at the
                 athlete's own call — the previous script opened at 1:39,
                 which was built for ~13:00 and would have left the whole
                 job to laps 7–8. Negative split by design: first half
                 6:26, second half 6:18. The old table's final row was also
                 arithmetically wrong (9:54 + 2×1:33 is 13:00, not 12:54);
                 every row now carries its own cumulative and the test
                 walks all of them. */
              table: { title: 'THE SCRIPT — 8 laps, lane 1 · target 12:48', cols: ['Lap', 'Target', 'Clock'], rows: [
                ['1', '1:37 — controlled, not crawling', '1:37'],
                ['2', '1:37', '3:14'],
                ['3', '1:36', '4:50'],
                ['4', '1:36', '6:26'],
                ['5', '1:36', '8:02'],
                ['6', '1:35 — THE DECISION', '9:37'],
                ['7', '1:34', '11:11'],
                ['8', '1:33 — everything', '12:44'],
              ] } },
            { t: '16:45', end: '17:00', title: 'Cool-down jog', detail: 'Never just stop', cat: 'run', quiet: true },
            { t: '17:00', end: '18:00', title: 'Travel home', cat: 'routine', quiet: true },
            { t: '18:00', end: '19:00', title: 'Refuel', detail: 'Proper meal within the hour — carbs and protein', cat: 'meal', quiet: true },
            { t: '19:00', end: '20:00', title: 'Basketball — shooting only', detail: 'Shots and light movement only — no full-court games two hours after a maximal effort', cat: 'xt', doable: true, basketball: true },
            { t: '20:00', end: '22:00', title: 'Evening — feet up', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          5: { noRun: true, note: 'REST — Saturday run dropped, the cost of Friday’s all-out effort' },
          6: { run: { detailExtra: 'Legs heavy for the first 2–3 km, 40 h after the TT — run by effort and let the pace sit 15–20 s/km slower than usual. Do not chase last week’s numbers' } },
        },
      },

      /* Week 15 — back from illness (Oct 2026). The week-14 runs after
         Wednesday were lost to illness; Tuesday was the first one back.
         Wednesday's tempo is dropped for an easy 6 that suits either a
         first good day or one still at 80–90%; Tuesday keeps the 7 it was
         planned at; Sunday's long run stays as written (the athlete's call).
         The week lands 45. */
      15: {
        label: 'Back from illness',
        days: {
          1: { run: { km: 7 } },
          2: { run: { km: 6, title: 'Easy 6 — back from illness', shoe: 'Ghost',
            detail: 'The tempo is dropped this week. Easy Z2, conversational, no watch-chasing — if the heart rate sits well above your usual for the pace, stop at 4 km. 4 × 20 s relaxed strides at the end only if you feel fully well. Sunday’s long run stays as planned' } },
        },
      },

      /* Week 18 — parkrun PB (Sat 31 Oct; moved from wk 17 in Oct 2026).
         Wed easy 5 · Thu easy 4 + strides · Fri no basketball (flag) ·
         Sun easy 16 recovery (table). Tue 6 keeps the 36 km week honest
         around the hand-set days. */
      18: {
        label: 'PARKRUN 5K PB',
        days: {
          1: { run: { km: 6, title: 'Easy run', detail: 'Race week — keep it genuinely easy' } },
          2: { run: { km: 5, title: 'Easy 5', detail: 'Race week — nothing hard' } },
          3: { run: { km: 4, title: 'Easy 4 + strides', detail: '3–4 relaxed strides to stay sharp' } },
          5: { blocks: [
            { t: '07:30', end: '08:00', title: 'Wake · Anki · light breakfast', detail: '90 min before the race', cat: 'routine', quiet: true },
            { t: '08:15', end: '08:50', title: 'Travel + warm-up', detail: '2 km easy jog + 3–4 strides', cat: 'run', quiet: true },
            { t: '09:00', end: '09:25', title: 'PARKRUN 5K — all-out PB', detail: 'Evo SL · even splits, don’t sprint km 1', cat: 'run', doable: true, runKm: 5, shoe: 'Evo SL', estPace: '4:10' },
            { t: '09:25', end: '09:45', title: 'Cool-down jog', cat: 'run', quiet: true },
            { t: '10:00', end: '10:30', title: 'Shower + refuel', cat: 'routine', quiet: true },
            Object.assign({ t: '10:30', end: '11:20' }, SAT_LIGHT),
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Study', detail: 'Normal study afternoon — any subject, the slot is the commitment', cat: 'study', doable: true },
            { t: '16:30', end: '19:00', title: 'Free — social / hobbies', cat: 'free', quiet: true },
            { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true },
            { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
        },
      },

      /* Week 21 — the 5k, second go (Sat 21 Nov; the owner's call, Oct 2026).
         Wk 18's attempt on the track went out 11 s fast, held the sub-20
         line to 4.1 km and stopped on a gag, the night after basketball.
         The cutback keeps its 46 km counting the 5k itself, as Wk 18 did:
         Tue 7 · Wed 7 · Thu 5 · Sat 5 · Sun 22 — the Saturday buffer run
         is the time trial, warm-up and cool-down on top. Fri no basketball
         (flag); the light upper still deloads (row.cutback). */
      21: {
        label: '5K TIME TRIAL',
        days: {
          /* The pace rehearsal that worked before the August 2-mile (Wk 8),
             added Nov 2026 on the owner's ask for recommendations: the first
             attempt was lost in its first 400 m (1:25 against 1:36), so the
             legs meet 1:36 on Wednesday and 48 s on Thursday. 1.6 km of work
             at 5k pace with full jogs, then 400 m — neither costs Saturday. */
          2: { run: { km: 7, title: 'TT rehearsal — 4 × 400 m', shoe: 'Evo SL', detail: 'Evo SL · 4 × 400 m in EXACTLY 1:36 (4:00/km, the sub-20 lap), 400 m easy jogs between · 2 km easy warm-up first, then easy to 7 km · The ONLY job is to teach the legs what 1:36 feels like so Saturday’s first lap is automatic — the last attempt opened in 1:25 · Do not race these: a 1:32 here is the same mistake, rehearsed' } },
          3: { run: { km: 5, title: 'Easy 5 + goal-pace 200s', detail: 'Easy 5 km in Z2, then 2 × 200 m in EXACTLY 48 s · That is Saturday’s 200 m check · CONTROLLED, not hard: 96 seconds of work, walk back between · If Wednesday’s laps drifted quicker than 1:36 this resets the number' } },
          5: { blocks: [
            { t: '07:00', end: '07:30', title: 'Wake · Anki · breakfast', detail: '~2½ h before the start — porridge is fine this early. Anything within 90 min stays light (toast and jam, a banana): no milk, nothing dense. Caffeine with breakfast, not an extra dose later', cat: 'routine', quiet: true },
            { t: '07:30', end: '08:30', title: 'Easy morning', detail: 'Kit out: Evo SL, watch on Track Run, the lap card', cat: 'free', quiet: true },
            { t: '08:30', end: '09:00', title: 'Travel to the track', cat: 'routine', quiet: true },
            { t: '09:00', end: '09:25', title: 'Warm-up', detail: '2 km easy jog + 3–4 strides to 5k pace, no faster · clear the throat — blow the nose, cough, spit, sip water', cat: 'run', quiet: true },
            { t: '09:30', end: '09:50', title: '5K TIME TRIAL — the PB attempt', detail: 'Evo SL · lane 1, 12½ laps from the 200 m start · THE 200 M CHECK: 0:48 — 0:45 or quicker means ease off now; the last attempt opened 11 s fast · 1:36 laps to 1 km, then 1:35 if controlled · lap 10 is THE DECISION · the last 1½ laps everything · the sub-20 line is 1:36 every lap: 4:00 at 1 km, 12:00 at 3 km, 16:48 at lap 10 · if you gag, ease off for half a lap, spit, go again — it passes in 20–30 s · stop the watch on the line: the clock at 12½ laps is the result', cat: 'run', doable: true, runKm: 5, shoe: 'Evo SL', estPace: '3:57',
              /* Every row carries its own cumulative; the test walks them. */
              table: { title: 'THE LAP CARD — 12½ laps, lane 1 · target 19:46', cols: ['Lap', 'Target', 'Clock'], rows: [
                ['200 m', '0:48 — the check', '0:48'],
                ['1', '1:36', '2:24'],
                ['2 · 1 km', '1:36', '4:00'],
                ['3', '1:35', '5:35'],
                ['4', '1:35', '7:10'],
                ['5', '1:35', '8:45'],
                ['6', '1:35', '10:20'],
                ['7 · 3 km', '1:35', '11:55'],
                ['8', '1:35', '13:30'],
                ['9', '1:35', '15:05'],
                ['10', '1:35 — THE DECISION', '16:40'],
                ['11', '1:34', '18:14'],
                ['12 · 5 km', '1:32 — everything', '19:46'],
              ] } },
            { t: '09:50', end: '10:05', title: 'Cool-down jog', detail: 'Never just stop', cat: 'run', quiet: true },
            { t: '10:05', end: '10:45', title: 'Travel home · shower · refuel', cat: 'routine', quiet: true },
            Object.assign({ t: '11:00', end: '11:50' }, SAT_LIGHT),
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Study', cat: 'study', doable: true },
            { t: '16:30', end: '19:00', title: 'Free — social / hobbies', cat: 'free', quiet: true },
            { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true, carbEve: true },
            { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          6: { run: { detailExtra: 'The day after the 5k — run it by heart rate and keep it genuinely easy. Heavy legs for the first few km are normal; if they stay heavy, cut it to 18–20 km. Next Sunday’s 28 with 10 @ MP matters more' } },
        },
      },

      /* Week 23 — Tue run was to open the Pro 4 exchange window. As lived
         (Dec 2026): lost to illness, so the fit-check moved to Wk 24 Tue. */
      23: {
        label: 'Peak volume',
        days: {
          1: { run: { detailExtra: 'As lived: lost to illness — the Pro 4 fit-check moved to Tue 8 Dec (Wk 24)' } },
        },
      },

      /* Week 24 — tune-up half (Sun). */
      24: {
        label: 'TUNE-UP HALF',
        days: {
          1: { run: { km: 6, title: 'Easy 6 — first 5 km the Pro 4 fit-check', shoe: 'Pro 4 (first 5 km) → Ghost',
            detail: 'Tune-up week — easy only · The first 5 km are the Pro 4 fit-check missed in Wk 23: easy, on a loop past home, then change into the Ghost for the last km · You are checking fit and feel before the dress rehearsal, not testing speed' } },
          2: { run: { km: 5, title: 'Easy 5 + strides', detail: 'A few relaxed strides' } },
          3: { noRun: true, note: 'REST — no run today (race Sunday)' },
          5: { blocks: [
            { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
            { t: '08:00', end: '08:30', title: 'Breakfast', cat: 'meal', quiet: true },
            { t: '08:30', end: '09:00', title: 'Shakeout 3 km', detail: 'Ghost · very easy legs-loosener', cat: 'run', doable: true, runKm: 3, shoe: 'Ghost' },
            { t: '09:00', end: '09:15', title: 'Shower', cat: 'routine', quiet: true },
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '14:30', title: 'Race prep', detail: 'Kit, pacing plan, logistics for tomorrow', cat: 'routine', doable: true },
            { t: '14:30', end: '17:00', title: 'Feet up', cat: 'free', quiet: true },
            { t: '17:00', end: '18:00', title: 'Early carb dinner', cat: 'meal', quiet: true },
            { t: '18:00', end: '22:00', title: 'Quiet evening', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          6: { blocks: [
            { t: '07:00', end: '07:30', title: 'Wake · Anki · light breakfast', detail: '~90 min before the gun', cat: 'routine', quiet: true },
            { t: '08:00', end: '08:50', title: 'Travel + warm-up', detail: '2 km easy + strides', cat: 'run', quiet: true },
            { t: '09:00', end: '11:00', title: 'TUNE-UP HALF — ~21 km, raced honest', detail: 'Evo SL · this sets race pace: under 1:35 → sub-3:20 (4:44/km) · 1:35–1:39 → sub-3:30 (4:55–4:58) · 1:40–1:43 → 3:35–3:38 (5:05–5:10) · 1:44–1:46 → 3:45 (5:20) · Back from illness: open the first 5 km at 4:35–4:40/km, settle, and race from 10 km — a blown first half tells you nothing about January · log it and tap the time as the tune-up result', cat: 'run', doable: true, runKm: 21.1, shoe: 'Evo SL' },
            { t: '11:00', end: '11:45', title: 'Refuel + shower', cat: 'routine', quiet: true },
            { t: '12:00', end: '17:00', title: 'Easy afternoon', detail: 'Recover — the number is in the bank', cat: 'free', quiet: true },
            { t: '17:00', end: '18:00', title: 'Dinner', cat: 'meal', quiet: true },
            { t: '19:30', end: '21:00', title: 'Sunday reading catch-up', cat: 'reading', doable: true },
            { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
        },
      },

      /* Week 25 Saturday — optional controlled Pro 4 parkrun. */
      25: {
        label: 'Cutback',
        days: {
          5: { run: { title: 'Optional Pro 4 parkrun — or easy buffer', detail: 'Controlled 80–90% for shoe familiarisation, NOT all-out — or just run it easy', shoe: 'Pro 4 (controlled) or Ghost' } },
        },
      },

      /* Weeks 26–27 — holiday template (off work Mon–Fri). Wake 08:00 ·
         run of the day ~09:30 (Mon: full rest, no run) · one light study
         block ~90 min · free evenings. The 18:30 dinner anchor stays.
         Upper A slides
         to late morning; Upper B falls on the rest-day Fridays. */
      26: {
        label: 'DRESS REHEARSAL',
        days: {
          0: { blocks: 'holidayMon' },
          1: { blocks: 'holidayTue' },
          2: { blocks: 'holidayWed' },
          3: { blocks: 'holidayThu' },
          4: { blocks: [
            { t: '08:30', end: '09:30', title: 'Christmas Day — wake easy', detail: 'No Anki guilt', cat: 'routine', quiet: true },
            { t: '09:30', end: '21:30', title: 'CHRISTMAS — full rest', detail: 'No run, no gym, no study. Eat well — the dress rehearsal is Sunday.', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read (if you fancy it)', cat: 'reading', quiet: true },
            { t: '22:30', end: '23:00', title: 'Lights out', cat: 'routine', quiet: true },
          ] },
        },
      },
      27: {
        label: 'PEAK LONG RUN',
        days: {
          0: { blocks: 'holidayMon' },
          1: { blocks: 'holidayTue' },
          2: { blocks: 'holidayWed' },
          3: { blocks: 'holidayThu' },
          4: { blocks: [
            { t: '08:00', end: '08:30', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
            { t: '08:30', end: '21:30', title: 'New Year’s Day — REST', detail: 'Feet up. The peak 30 km is in two days.', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
        },
      },

      /* Week 30 — race week, day by day (§9). */
      30: {
        label: 'RACE WEEK',
        days: {
          0: { blocks: [
            { t: '06:45', end: '07:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
            { t: '08:00', end: '15:00', title: 'College', cat: 'study', quiet: true },
            { t: '15:00', end: '16:00', title: 'Home + snack', cat: 'work', quiet: true },
            { t: '16:15', end: '16:50', title: 'Easy 5', detail: 'Ghost · 6:20–6:50/km · race week — float', cat: 'run', doable: true, runKm: 5, shoe: 'Ghost' },
            { t: '16:50', end: '17:05', title: 'Shower', cat: 'routine', quiet: true },
            { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
            { t: '19:30', end: '22:00', title: 'Free evening — feet up', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          1: { blocks: [
            { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
            { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
            { t: '07:00', end: '12:00', title: 'Work', detail: 'Study rides the quiet spells', cat: 'work', quiet: true },
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
            { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
            { t: '17:10', end: '17:40', title: 'Easy 4', detail: 'Ghost · easy — NO gym tonight', cat: 'run', doable: true, runKm: 4, shoe: 'Ghost' },
            { t: '17:40', end: '17:55', title: 'Shower', cat: 'routine', quiet: true },
            { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
            { t: '19:30', end: '21:00', title: 'Study — 1.5h', detail: 'The gym slot goes to study this week — NO gym', cat: 'study', doable: true },
            { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          2: { blocks: [
            { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
            { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
            { t: '07:00', end: '12:00', title: 'Work', cat: 'work', quiet: true },
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
            { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
            { t: '17:10', end: '17:40', title: 'Easy 4 + strides', detail: 'Ghost · a few relaxed strides', cat: 'run', doable: true, runKm: 4, shoe: 'Ghost' },
            { t: '17:40', end: '17:55', title: 'Shower', cat: 'routine', quiet: true },
            { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
            { t: '19:30', end: '20:30', title: 'Study — light', cat: 'study', doable: true },
            { t: '20:30', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          3: { blocks: [
            { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
            { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
            { t: '07:00', end: '12:00', title: 'Work', cat: 'work', quiet: true },
            { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
            { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
            { t: '17:10', end: '17:40', title: 'Shakeout 3–4 km — last run', detail: 'Pro 4 · easy, smile, done — last outing before the gun (§11)', cat: 'run', doable: true, runKm: 4, shoe: 'Pro 4' },
            { t: '17:40', end: '17:55', title: 'Shower', cat: 'routine', quiet: true },
            { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
            { t: '19:30', end: '21:00', title: 'Protected free evening', cat: 'free', quiet: true },
            { t: '21:00', end: '22:00', title: 'Deep reading anchor', cat: 'reading', doable: true },
            { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
            { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
          ] },
          4: { blocks: [
            { t: '05:30', end: '06:30', title: 'Wake · Anki · final pack', detail: 'Pro 4s, race kit, gels and number in HAND LUGGAGE — never in the hold', cat: 'routine', doable: true },
            { t: '06:30', end: '15:30', title: 'Fly to Cyprus ✈️', detail: 'UK → Larnaca (~4.5 h) then ~45 min transfer to Nicosia · Cyprus is UTC+2 · sip water the whole way, flying dehydrates', cat: 'routine', quiet: true },
            { t: '15:30', end: '17:00', title: 'Check in · legs up', detail: 'Unpack, hang the kit, find breakfast for Sunday', cat: 'free', quiet: true },
            { t: '17:00', end: '17:30', title: 'Shakeout walk', detail: '20 min easy on the legs — flush the flight out, see some daylight to shift the body clock', cat: 'free', quiet: true },
            { t: '18:30', end: '19:30', title: 'Dinner', detail: 'Familiar food — nothing adventurous from here', cat: 'meal', quiet: true },
            { t: '19:30', end: '21:30', title: 'Quiet evening', cat: 'free', quiet: true },
            { t: '21:30', end: '22:00', title: 'Read', cat: 'reading', doable: true },
            { t: '22:00', end: '23:00', title: 'Lights out — bank this one', detail: 'Two nights out matters more than the night before', cat: 'routine', quiet: true },
          ] },
          5: { blocks: [
            { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
            { t: '08:00', end: '09:00', title: 'Big carb breakfast', cat: 'meal', quiet: true },
            { t: '09:30', end: '11:00', title: 'Number collection', detail: 'Expo and bib — then straight out. Do not spend the day on your feet sightseeing', cat: 'routine', doable: true },
            { t: '11:00', end: '11:25', title: '2 km leg-loosener + strides', detail: 'In full race kit — shoes, socks, shorts, watch. Last chance to find a problem', cat: 'run', doable: true, runKm: 2, shoe: 'Pro 4' },
            { t: '12:00', end: '13:00', title: 'Carb lunch', cat: 'meal', quiet: true },
            { t: '13:00', end: '16:30', title: 'Feet up', detail: 'Horizontal. Recce the start on a map, not on foot', cat: 'free', quiet: true },
            { t: '16:30', end: '17:30', title: 'Early carb dinner', detail: 'Eat early — you are up at 04:15', cat: 'meal', quiet: true },
            { t: '17:30', end: '18:30', title: 'Final kit layout', detail: 'Pro 4s, race socks, gels taped to the belt, vaseline, number pinned, TWO alarms (04:15) · lay it all out tonight', cat: 'routine', doable: true },
            { t: '18:30', end: '19:45', title: 'Wind down', cat: 'free', quiet: true },
            { t: '19:45', end: '20:15', title: 'Read', cat: 'reading', doable: true },
            { t: '20:15', end: '23:00', title: 'Lights out 20:15', detail: 'Brutally early — 20:15 here is 18:15 at home. If sleep will not come, lying still in the dark still counts', cat: 'routine', quiet: true },
          ] },
          6: { blocks: [
            { t: '04:15', end: '04:30', title: 'Alarm · first sips', detail: 'RACE DAY 🇨🇾 · water and a coffee, no rush', cat: 'routine', quiet: true },
            { t: '04:30', end: '05:00', title: 'Porridge + coffee', detail: '~2 h 15 before the gun · exactly what you have eaten before every long run · keep sipping water · CAFFEINE ~3 mg/kg (about 200 mg — two strong coffees, or one plus a caffeinated gel), the same dose you rehearsed in Wk 26', cat: 'meal', quiet: true },
            { t: '05:00', end: '05:45', title: 'Kit on · toilet · gels', detail: 'Vaseline everywhere that rubs. Throwaway layer for the start — it is 6–10 °C and dark', cat: 'routine', quiet: true },
            { t: '05:45', end: '06:00', title: 'To Solomou Square', detail: 'Central start — walk it, it doubles as a warm-up', cat: 'routine', quiet: true },
            { t: '06:00', end: '06:20', title: 'Bag drop · toilet queue', detail: 'Queue early, queue twice', cat: 'routine', quiet: true },
            { t: '06:20', end: '06:40', title: 'Warm-up', detail: '1 km jog + 3–4 strides · you do not need much for a marathon', cat: 'run', quiet: true },
            { t: '06:45', end: '10:15', title: 'MARATHON — 42.2 km 🇨🇾', detail: 'Pro 4 · the pace your 13 Dec half set — 4:44/km for the sub-3:20 (4:55–4:58 if it set sub-3:30, 5:20 for 3:45) · GENTLE NEGATIVE SPLIT — 4:46s out, 4:42s home, and the first half feels too easy · GEL EVERY 25 MIN, 7 of them (~55 g carbs/h; an 8th if you are racing 3:30 or slower) — carry them all, do not rely on the course · sunrise at 06:50, you run into it · flat course, but the Athalassa false flats are run by effort not pace · dress for the finish (low teens), not the start', cat: 'run', doable: true, runKm: 42.2, shoe: 'Pro 4', estPace: '4:44',
              /* Rule 7 on race day itself (v5.20): when the saved half sets a
                 race pace other than the target's, the day is re-paced from
                 it — the window, the split table (clocks from the pace, the
                 cues kept), the gel count and these three clauses. `swing`
                 is the s/km held back to halfway and given back after;
                 `room` the minutes of window left after the finish. The
                 table above is exactly what this makes at the target pace. */
              repace: { swing: 2, room: 10, gelRoom: 8,
                lead: 'the pace your half set — {pace}/km for {target}',
                gels: 'GEL EVERY {every} MIN, {n} of them (~55 g carbs/h) — carry them all, do not rely on the course',
                title: 'THE {short} PLAN — {pace}/km, {out} out and {home} home' },
              table: { title: 'THE 3:20 PLAN — 4:44/km, 4:46 out and 4:42 home', cols: ['At', 'Clock', 'Cue'], rows: [
                ['5 km',  '23:50',   'settle — this MUST feel too easy'],
                ['10 km', '47:40',   'rhythm · first gel done, keep drinking'],
                ['Half',  '1:40:34', 'still holding back — the race has not started'],
                ['25 km', '1:58:54', 'now it starts · 4:42s, smooth'],
                ['30 km', '2:22:24', 'the real race · Athalassa by effort, not pace'],
                ['35 km', '2:45:54', 'spend everything you saved'],
                ['40 km', '3:09:24', 'count people down, one at a time'],
                ['42.2',  '3:19:43', 'Eleftheria Square — into the sunrise'],
              ] } },
            { t: '10:15', end: '11:45', title: 'Finish — food, warm kit, massage', detail: 'Free recovery massage at the finish — take it', cat: 'meal', quiet: true },
            { t: '11:45', end: '17:00', title: 'CELEBRATE ☀️', detail: 'You are a marathoner. In Cyprus. In January.', cat: 'free', quiet: true },
            { t: '17:00', end: '18:00', title: 'Eat again', cat: 'meal', quiet: true },
            { t: '18:00', end: '21:00', title: 'Evening — feet up', cat: 'free', quiet: true },
            { t: '21:00', end: '22:30', title: 'Lights out — you earned it', cat: 'routine', quiet: true },
          ] },
        },
      },
    },

    /* ---- Holiday day templates (Wks 26–27, referenced by name) ---- */
    namedTemplates: {
      holidayMon: [
        { t: '08:00', end: '08:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '09:00', end: '13:00', title: 'Free', detail: 'No run, no gym — holiday Monday is a full rest day', cat: 'free', quiet: true },
        { t: '13:00', end: '14:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '14:00', end: '15:30', title: 'Study — one light block', detail: '~90 min, that’s the lot', cat: 'study', doable: true },
        { t: '15:30', end: '18:30', title: 'Free', cat: 'free', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      holidayTue: [
        { t: '08:00', end: '08:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '09:30', run: 'tue' },
        { after: true, end: '11:00', title: 'Free', cat: 'free', quiet: true },
        { t: '11:00', end: '12:00', title: 'Gym — Upper A (maintenance)', cat: 'gym', doable: true, gym: 'upper',
          detail: '3 reps in reserve — save the evening',
          plan: [
            { ex: 'Bench press',   sets: '2 × 6–8' },
            { ex: 'Barbell row',   sets: '2 × 8' },
            { ex: 'Weighted dips', sets: '2 × 8' },
            { ex: 'EZ bar curls',  sets: '2 × 10' },
          ] },
        { t: '13:00', end: '14:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '14:00', end: '15:30', title: 'Study — one light block', cat: 'study', doable: true },
        { t: '15:30', end: '18:30', title: 'Free', cat: 'free', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      holidayWed: [
        { t: '08:00', end: '08:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '09:30', run: 'wed' },
        { after: true, end: '13:00', title: 'Free', cat: 'free', quiet: true },
        { t: '13:00', end: '14:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '14:00', end: '15:30', title: 'Study — one light block', cat: 'study', doable: true },
        { t: '15:30', end: '18:30', title: 'Free', cat: 'free', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      holidayThu: [
        { t: '08:00', end: '08:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '09:30', run: 'thu' },
        { after: true, end: '13:00', title: 'Free', cat: 'free', quiet: true },
        { t: '13:00', end: '14:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '14:00', end: '15:30', title: 'Study — one light block', cat: 'study', doable: true },
        { t: '15:30', end: '18:30', title: 'Free', cat: 'free', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Protected free evening', cat: 'free', quiet: true },
        { t: '21:00', end: '22:00', title: 'Deep reading anchor', cat: 'reading', doable: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
    },
  },

  /* ------------------ BLOCK 2 · RECOVERY & RETURN ----------------------
     2 weeks post-race. A reverse taper of celebration, not training:
     days 1–3 no running (walk, eat, sleep, celebrate) · rest of week 1
     optional 2×20 min very easy · week 2 easy 4–5 km ×3 if legs feel
     normal · no hard running the full fortnight · gym returns light wk 2. */
  {
    id: 'recovery',
    name: 'Recovery & return',
    start: '2027-01-25',
    weeks: 2,
    phases: { taper: [1, 2] },   // rendered in taper tones
    weekTable: [
      { wk: 1, phase: 'taper', km: 0, lr: 0, wed: null, sun: null, notes: 'Days 1–3 nothing. Then optional 2×20 min very easy. Celebrate.' },
      { wk: 2, phase: 'taper', km: 14, lr: 0, wed: null, sun: null, notes: 'Easy 4–5 km ×3 if legs feel normal · gym returns light' },
    ],
    specialDistanceWeeks: [1, 2],
    templates: {
      0: [
        { t: '06:45', end: '07:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '08:00', end: '15:00', title: 'College', detail: 'Yes, the day after. Walk gently, tell everyone.', cat: 'study', quiet: true },
        { t: '15:00', end: '16:00', title: 'Home + snack', cat: 'work', quiet: true },
        { t: '16:00', end: '18:30', title: 'Walk · eat · rest', detail: 'No running. No guilt.', cat: 'free', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner — eat big', cat: 'meal', quiet: true },
        { t: '19:30', end: '22:00', title: 'Celebrate / feet up', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      1: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', detail: 'Study / life admin rides the quiet spells — gently', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:10', end: '17:50', title: 'Wk 2 only: easy 4–5 km', detail: 'Ghost · truly easy — skip freely in week 1', cat: 'run', doable: true, runKm: 4, shoe: 'Ghost', recoveryWk2Run: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '20:30', title: 'Wk 2 only: Gym — Upper A (light)', cat: 'gym', doable: true, recoveryWk2Gym: true,
          detail: '~60% loads — just moving again',
          plan: [
            { ex: 'Bench press',    sets: '2 × 10' },
            { ex: 'Barbell row',    sets: '2 × 10' },
            { ex: 'Overhead press', sets: '2 × 10' },
          ] },
        { t: '20:30', end: '22:00', title: 'Free', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      2: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:00', end: '18:30', title: 'Walk · rest', detail: 'Still no running in days 1–3', cat: 'free', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      3: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:10', end: '17:35', title: 'Optional 20 min very easy — or walk', detail: 'Ghost · week 1: optional only · week 2: easy 4–5 km', cat: 'run', doable: true, runKm: 3, shoe: 'Ghost' },
        { t: '17:35', end: '17:50', title: 'Shower', cat: 'routine', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Protected free evening', cat: 'free', quiet: true },
        { t: '21:00', end: '22:00', title: 'Deep reading anchor', cat: 'reading', doable: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      4: [
        { t: '07:00', end: '07:30', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '07:30', end: '10:30', title: 'German active study — gentle return', cat: 'german', doable: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '14:00', title: 'Wk 2 only: Gym — Upper B (light)', cat: 'gym', doable: true, recoveryWk2Gym: true,
          detail: 'Light — a reverse taper, not training',
          plan: [
            { ex: 'Incline bench',  sets: '2 × 10' },
            { ex: 'Easy pull-ups',  sets: '2 sets' },
            { ex: 'Arms',           sets: '2 × 12' },
          ] },
        { t: '15:30', end: '19:00', title: 'Afternoon — out', cat: 'free', quiet: true },
        { t: '19:00', end: '22:00', title: 'Evening — out', detail: 'Basketball only if legs genuinely feel normal', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      5: [
        { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
        { t: '08:00', end: '08:30', title: 'Breakfast', cat: 'meal', quiet: true },
        { t: '08:30', end: '09:00', title: 'Optional very easy 20 min — or walk', detail: 'Ghost · week 2: easy 4–5 km if legs feel normal', cat: 'run', doable: true, runKm: 3, shoe: 'Ghost' },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Free — social / hobbies', cat: 'free', quiet: true },
        { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      6: [
        { t: '08:00', end: '08:45', title: 'Wake · Anki · breakfast', detail: 'Proper lie-in — no long run to fuel', cat: 'routine', quiet: true },
        { t: '09:00', end: '12:00', title: 'Long walk', detail: 'The Sunday slot, reclaimed', cat: 'free', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:30', end: '15:30', title: 'Study — light', cat: 'study', doable: true },
        { t: '17:00', end: '18:00', title: 'German media', cat: 'german', quiet: true },
        { t: '18:00', end: '18:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Sunday reading catch-up', cat: 'reading', doable: true },
        { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
    },
    specialWeeks: {},
    namedTemplates: {},
  },
  ],

  /* ====================================================================
     DEFAULT WEEK — the standing life template after the last block
     (v6.4 scaffold restored): 5-day gym split returns incl Lower B and
     Sunday full body · German active back to ~6h · lean bulk resumes ·
     running defaults to 3 easy runs/week as a hobby until a new goal.
     Defining the next goal = appending a new block object above.
     ==================================================================== */
  defaultWeek: {
    id: 'default',
    name: 'Standing week',
    note: 'No active block — v6.4 scaffold. 3 easy hobby runs · 5 gym sessions · lean bulk resumes. Next goal = a new block in data/plan.js.',
    templates: {
      0: [
        { t: '06:45', end: '07:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '08:00', end: '15:00', title: 'College', detail: 'Mondays — free periods = study', cat: 'study', quiet: true },
        { t: '15:00', end: '16:00', title: 'Home + snack', cat: 'work', quiet: true },
        { t: '17:00', end: '18:00', title: 'Gym — Lower A', cat: 'gym', doable: true,
          detail: 'The split is back',
          plan: [
            { ex: 'Squat',       sets: '4 × 6–8' },
            { ex: 'Leg press',   sets: '3 × 10' },
            { ex: 'Leg curl',    sets: '3 × 10' },
            { ex: 'Calf raises', sets: '4 × 12' },
          ] },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'German active study', cat: 'german', doable: true },
        { t: '21:00', end: '22:00', title: 'German media', cat: 'german', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      1: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', detail: 'Study rides the quiet spells', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:10', end: '17:45', title: 'Easy run — 5 km (hobby)', detail: 'Ghost · conversational', cat: 'run', doable: true, runKm: 5, shoe: 'Ghost' },
        { t: '17:45', end: '18:00', title: 'Shower', cat: 'routine', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '20:45', title: 'Gym — Upper A', cat: 'gym', doable: true,
          detail: 'Lean bulk pace',
          plan: [
            { ex: 'Bench press',    sets: '4 × 6–8' },
            { ex: 'Barbell row',    sets: '4 × 6–8' },
            { ex: 'Overhead press', sets: '3 × 8' },
            { ex: 'Weighted dips',  sets: '3 × 8–10' },
            { ex: 'EZ bar curls',   sets: '3 × 10–12' },
            { ex: 'Face pulls',     sets: '3 × 15' },
          ] },
        { t: '20:45', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      2: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '17:10', end: '17:50', title: 'Easy run — 6 km (hobby)', detail: 'Ghost · conversational', cat: 'run', doable: true, runKm: 6, shoe: 'Ghost' },
        { t: '17:50', end: '18:05', title: 'Shower', cat: 'routine', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Study', cat: 'study', doable: true },
        { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      3: [
        { t: '06:00', end: '06:45', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '06:45', end: '07:00', title: 'Commute', cat: 'work', quiet: true },
        { t: '07:00', end: '12:00', title: 'Work', cat: 'work', quiet: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Work', cat: 'work', quiet: true },
        { t: '16:30', end: '17:00', title: 'Commute home', cat: 'work', quiet: true },
        { t: '18:30', end: '19:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Protected free evening', cat: 'free', quiet: true },
        { t: '21:00', end: '22:00', title: 'Deep reading anchor', cat: 'reading', doable: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      4: [
        { t: '07:00', end: '07:30', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '07:30', end: '12:00', title: 'German active study', detail: 'Back to the full ~4.5h block (~6h/wk active)', cat: 'german', doable: true },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '14:30', title: 'Gym — Upper B', cat: 'gym', doable: true,
          plan: [
            { ex: 'Incline bench',      sets: '4 × 8–10' },
            { ex: 'Pull-ups',           sets: '4 × max' },
            { ex: 'Lateral raises',     sets: '4 × 12–15' },
            { ex: 'Hammer curls',       sets: '3 × 10–12' },
            { ex: 'Rope pushdowns',     sets: '3 × 10–12' },
            { ex: 'Hanging leg raises', sets: '3 × 10–15' },
          ] },
        { t: '15:30', end: '19:00', title: 'Afternoon — out', cat: 'free', quiet: true },
        { t: '19:00', end: '20:00', title: 'Basketball — 1v1', detail: 'THE KEYSTONE now the block is over. With running down to ~3 easy runs a week this is the only session still hitting Z4/Z5, so it is what holds VO2max — and therefore the sub-21 5k and sub-45 10k. Drop it and the times go, however much you lift', cat: 'xt', doable: true },
        { t: '20:00', end: '21:00', title: 'Basketball — shooting', detail: 'Active recovery — the easy half', cat: 'xt', doable: true },
        { t: '21:00', end: '22:00', title: 'Evening — out', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      5: [
        { t: '07:30', end: '08:00', title: 'Wake · Anki', cat: 'routine', quiet: true },
        { t: '08:00', end: '08:30', title: 'Breakfast', cat: 'meal', quiet: true },
        { t: '09:00', end: '10:00', title: 'Gym — Lower B', cat: 'gym', doable: true,
          detail: 'Deadlifts are back',
          plan: [
            { ex: 'Deadlift',          sets: '4 × 5' },
            { ex: 'Romanian deadlift', sets: '3 × 8' },
            { ex: 'Walking lunges',    sets: '3 × 10/leg' },
            { ex: 'Calf raises',       sets: '4 × 15' },
          ] },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:00', end: '16:30', title: 'Study / projects', cat: 'study', doable: true },
        { t: '16:30', end: '19:00', title: 'Free — social / hobbies', cat: 'free', quiet: true },
        { t: '19:00', end: '20:00', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '20:00', end: '22:00', title: 'Free evening', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
      6: [
        { t: '07:30', end: '08:15', title: 'Wake · Anki · breakfast', cat: 'routine', quiet: true },
        { t: '09:00', end: '09:50', title: 'Easy run — 8 km (hobby)', detail: 'Ghost · conversational', cat: 'run', doable: true, runKm: 8, shoe: 'Ghost' },
        { t: '09:50', end: '10:05', title: 'Shower', cat: 'routine', quiet: true },
        { t: '10:30', end: '11:30', title: 'Gym — Full body', cat: 'gym', doable: true,
          plan: [
            { ex: 'Squat',        sets: '3 × 8' },
            { ex: 'Bench press',  sets: '3 × 8' },
            { ex: 'Barbell row',  sets: '3 × 8' },
            { ex: 'Press + arms', sets: 'to finish' },
          ] },
        { t: '12:00', end: '13:00', title: 'Lunch', cat: 'meal', quiet: true },
        { t: '13:30', end: '16:00', title: 'Free / projects', cat: 'free', quiet: true },
        { t: '17:00', end: '18:00', title: 'German media', cat: 'german', quiet: true },
        { t: '18:00', end: '18:30', title: 'Dinner', cat: 'meal', quiet: true },
        { t: '19:30', end: '21:00', title: 'Sunday reading catch-up', cat: 'reading', doable: true },
        { t: '21:00', end: '22:00', title: 'Wind down', cat: 'free', quiet: true },
        { t: '22:00', end: '22:30', title: 'Read', cat: 'reading', doable: true },
        { t: '22:30', end: '23:00', title: 'Lights out 22:30', cat: 'routine', quiet: true },
      ],
    },
  },
};

/* Node (tests) + browser (script tag) */
if (typeof module !== 'undefined' && module.exports) module.exports = PLAN;
