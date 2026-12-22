/* ==========================================================================
   Week OS — js/day-builder.js
   Pure functions: date + PLAN → a fully resolved day. No plan content
   lives here; no DOM. Shared by the app (browser) and tests (Node).
   ========================================================================== */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../data/plan.js'));
  } else {
    /* top-level `const PLAN` lives in the global lexical scope, not on window */
    root.DayBuilder = factory(typeof PLAN !== 'undefined' ? PLAN : root.PLAN);
  }
})(typeof self !== 'undefined' ? self : this, function (PLAN) {
  'use strict';

  const DAY_MS = 86400000;

  /* ---- date helpers (all local-time) ---- */
  function parseLocalDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);           // local midnight
  }
  function toISO(date) {
    const p = (n) => String(n).padStart(2, '0');
    return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate());
  }
  function addDays(iso, n) {
    const d = parseLocalDate(iso);
    d.setDate(d.getDate() + n);
    return toISO(d);
  }
  /* Whole days between two local midnights; Math.round absorbs DST hours. */
  function daysBetween(fromISO, toISOStr) {
    return Math.round((parseLocalDate(toISOStr) - parseLocalDate(fromISO)) / DAY_MS);
  }
  function dayIndex(iso) {                    // Mon=0 … Sun=6
    return (parseLocalDate(iso).getDay() + 6) % 7;
  }
  function parseHM(t) {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }
  function fmtHM(mins) {
    const p = (n) => String(n).padStart(2, '0');
    return p(Math.floor(mins / 60)) + ':' + p(mins % 60);
  }

  /* ---- block resolution (§14) ----
     Dates before block one and after the last block resolve to defaultWeek. */
  function resolveBlock(iso) {
    for (const block of PLAN.blocks) {
      const d = daysBetween(block.start, iso);
      if (d >= 0 && d < block.weeks * 7) {
        return { block, week: Math.min(block.weeks, Math.floor(d / 7) + 1) };
      }
    }
    return { block: null, week: null };
  }

  /* Week number in block one for an arbitrary date (clamped 1–30, §2). */
  function weekNumber(iso) {
    const b = PLAN.blocks[0];
    return Math.max(1, Math.min(b.weeks, Math.floor(daysBetween(b.start, iso) / 7) + 1));
  }

  function weekRow(block, week) {
    return (block.weekTable && block.weekTable[week - 1]) || null;
  }
  function weekDates(block, week) {
    const start = addDays(block.start, (week - 1) * 7);
    return { start, end: addDays(start, 6) };
  }

  /* ---- daily distance algorithm (§8) ---- */
  function distancesForWeek(row) {
    const s = PLAN.split;
    const rest = row.km - row.lr;
    let wed = Math.max(s.minKm, Math.round(rest * s.wed));
    let tue = Math.max(s.minKm, Math.round(rest * s.tue));
    let thu = Math.max(s.minKm, Math.round(rest * s.thu));
    let sat = rest - wed - tue - thu;
    if (sat < s.minKm) { tue += Math.max(0, sat); sat = 0; }
    return { tue, wed, thu, sat, long: row.lr };
  }

  /* ---- rule lookups keyed on "fromWk" lists ---- */
  function fromWkPick(list, week) {
    let hit = list[0];
    for (const item of list) if (week >= item.fromWk) hit = item;
    return hit;
  }

  /* ---- run block construction ---- */
  /* Easy pace is phase-dependent (§10) — the band tightens and shifts as
     the aerobic base builds. Content lives in PLAN.easyBands, never here. */
  function easyBand(week) {
    return fromWkPick(PLAN.easyBands, week);
  }
  /* Easy runs are prescribed by EFFORT too (§10 rule 1). The band
     describes what Z2 usually produces; the HR and the talk test decide
     it. Running under the band at genuine Z2 is fine — running over it
     to hit a number is not. */
  function easyPaceText(week) {
    return 'Z2 · conversational — ' + easyBand(week).band +
      '/km describes it, HR and the talk test decide it';
  }
  /* Quality runs are prescribed by EFFORT, not the clock. The 5:05–5:20
     band is derived from the 4:00 goal and can sit a full zone below
     true threshold; heat moves it further still. HR self-calibrates for
     both. Personal bpm values live in storage and are substituted into
     this text by the renderer, never written into the plan file (§4.10). */
  const TEMPO_PACE_TEXT = PLAN.tempoPaceNote;

  function isQuality(session) {
    return /tempo|threshold|mp|×/i.test(session || '');
  }

  function runSpec(slot, row, km, week, iso) {
    const pace = PLAN.pacing;
    if (slot === 'long') {
      const spec = {
        km, title: row.sun || 'Long run', shoe: row.lrShoe || 'Ghost',
        paceMin: pace.long,
        detail: isMpSession(row.sun) && PLAN.mpLongText ?
          PLAN.mpLongText.replace('{band}', easyBand(week).band)
            .replace('{mp}', mpStep(week).say) : easyPaceText(week),
        hard: true,
      };
      if (PLAN.longRunNote) spec.detail += ' · ' + PLAN.longRunNote;
      if (PLAN.dressRehearsalNote && /REHEARSAL/i.test(row.sun || '')) {
        spec.detail += ' · ' + PLAN.dressRehearsalNote;
      }
      const durMin = Math.ceil(km * pace.long);
      const g = PLAN.gels;
      if (iso >= g.fromDate && durMin > g.minRunMin) {
        const isLong = g.longRunMin && durMin > g.longRunMin;
        spec.detail += ' · ' + (isLong ? g.longText : g.text);
        /* Turn the rate into today's actual schedule. The last gel lands
           inside the run, never on the finish line. */
        const iv = isLong ? g.longInterval : g.interval;
        const n = iv ? Math.floor(durMin / iv) : 0;
        if (n > 0) {
          const at = [];
          for (let i = 1; i <= n; i++) at.push(i * iv);
          spec.gelsAt = at;
          spec.detail += ' · TODAY: ' + n + (n === 1 ? ' gel' : ' gels') +
            ', at ' + at.slice(0, -1).join(', ') + (n > 1 ? ' and ' : '') +
            at[at.length - 1] + ' min';
        }
      }
      return spec;
    }
    if (slot === 'wed') {
      const quality = isQuality(row.wed);
      return {
        km, title: quality ? 'Quality run — ' + row.wed : (row.wed || 'Easy run'),
        shoe: row.wedShoe || 'Evo SL',
        paceMin: pace.quality,
        /* MP reps are race pace in Z3, not a Z4 tempo (v5.20) */
        detail: (quality ? (isMpSession(row.wed) && PLAN.mpRepsNote ? PLAN.mpRepsNote.replace('{mp}', mpStep(week).say) : TEMPO_PACE_TEXT)
          : easyPaceText(week)) + ' · warm up 10 min easy first',
        hard: quality,
      };
    }
    const names = { tue: 'Easy run', thu: 'Easy run', sat: 'Recovery buffer run' };
    const cue = PLAN.runCues && PLAN.runCues[slot];   // strides live in the data (§14)
    /* Saturday is prescribed as recovery, so it must NOT carry the easy
       band — judging a Z1 run against a Z2 band is the same category error
       as pooling their EF. */
    const base = slot === 'sat' && PLAN.recoveryNote ? PLAN.recoveryNote : easyPaceText(week);
    return {
      km, title: names[slot], shoe: 'Ghost', paceMin: pace.easy,
      detail: base + (cue ? ' · ' + cue : ''),
      hard: false,
    };
  }

  /* ---- run-log maths (pure — the app stores, this computes) ----
     EF = metres per minute ÷ average HR. The single cleanest submaximal
     fitness signal: rising EF at easy effort = aerobic gain. */
  function ef(km, sec, hr) {
    if (!(km > 0) || !(sec > 0) || !(hr > 0)) return null;
    return (km * 60000 / sec) / hr;
  }
  function paceOf(km, sec) {
    if (!(km > 0) || !(sec > 0)) return null;
    return fmtPaceSec(Math.round(sec / km));
  }
  /* Heat-corrected pace: what this run would have been at the benchmark
     temperature. An estimate for comparison only — never stored. */
  function adjustPace(paceSec, temp) {
    const b = PLAN.benchmark;
    if (!b || !(paceSec > 0) || temp == null || temp <= b.tempBaseline) return null;
    return Math.round(paceSec * (1 - (temp - b.tempBaseline) * b.tempPenaltyPerC));
  }
  function fmtPaceSec(s) {
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function parsePace(str) {                  // '6:34' → 394 s/km
    const m = String(str).match(/^(\d+):(\d{2})$/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  /* Run classification for the log: which runs are comparable.
     'easy' + 'long' are the aerobic trend; 'quality' and 'race' read
     high on EF by design and are excluded from it. */
  function runClass(runBlock) {
    const t = runBlock.title || '';
    // The tune-up half is raced (§9, rule 7), so it is a race effort, not a
    // long run: pooled with long runs its EF would read as a fitness jump.
    if (/TIME TRIAL|PARKRUN|MARATHON|all-out|TUNE-UP|raced/i.test(t)) return 'race';
    if (/tempo|threshold|×|rehearsal/i.test(t)) return 'quality';
    if (runBlock.run.slot === 'long' || runBlock.run.km >= 14) return 'long';
    /* Buffer and shakeout runs are their own effort class, not short easy
       runs. They are meant to be Z1, and EF at Z1 always reads low — the
       fixed cost of being upright is a bigger share of a small heart rate.
       Pooled with easy runs they look like a fitness collapse that never
       happened. Tested AFTER `long`, so wk 17's "Long 16 — recovery"
       stays a long run. */
    if (/buffer|shakeout|loosener/i.test(t)) return 'recovery';
    return 'easy';
  }

  /* Pre-filled estimate for the log steppers: centred on the runner's own
     recent history (last 3 logged runs of the same class), falling back to
     the phase band / plan paces. Ranges and steps come from PLAN.logModel
     so one data edit retunes the whole control. */
  function logEstimate(day, history) {
    if (!day.run) return null;
    const model = PLAN.logModel;
    const cls = runClass(day.run);
    const like = (history || []).filter((h) => h.cls === cls && h.paceSec > 0).slice(-3);
    const med = (arr) => {
      if (!arr.length) return null;
      const s = arr.slice().sort((a, b) => a - b);
      return s[Math.floor(s.length / 2)];
    };
    let paceSec = day.run.run.estPace ? parsePace(day.run.run.estPace) : med(like.map((h) => h.paceSec));
    if (!paceSec) {
      if (cls === 'quality') {
        const tempo = (PLAN.paces.find((p) => /tempo/i.test(p.type)) || {}).pace || '';
        const mm = tempo.match(/(\d+:\d{2})–(\d+:\d{2})/);
        paceSec = mm ? Math.round((parsePace(mm[1]) + parsePace(mm[2])) / 2) : 315;
      } else {
        const band = easyBand(day.week || 1).band.split('–');
        paceSec = Math.round((parsePace(band[0]) + parsePace(band[1])) / 2);
        /* A recovery run is not a slow easy run by accident — it is
           slower on purpose, and the stepper should open somewhere
           plausible rather than 90 s/km fast. */
        if (cls === 'recovery') paceSec += model.recoveryPaceAdd || 0;
      }
      /* Snap ONLY this synthetic fallback to the step grid. The stepper moves
         in fixed increments FROM the centre, so an unrounded centre makes half
         the plausible values unreachable — from 6:23 at 5 s/km you can land on
         5:53 or 5:48 but never on 5:50, which is what was actually run on
         10 Sep. A rounded centre means every reachable value is a round number,
         which is also what a watch shows.
         A declared target pace and a median of real logged runs are NOT
         rounded: the first is prescribed content and the second is measured
         data, and snapping either would be inventing a number. */
      const step = model.paceStep || 1;
      paceSec = Math.round(paceSec / step) * step;
    }
    const hr = med(like.filter((h) => h.hr).map((h) => h.hr)) || model.fallbackHr[cls];
    return {
      cls, km: day.run.run.km, paceSec, hr,
      paceMin: paceSec - model.paceSpan, paceMax: paceSec + model.paceSpan,
      hrMin: hr - model.hrSpan, hrMax: hr + model.hrSpan,
      paceStep: model.paceStep, hrStep: model.hrStep,
    };
  }

  /* Where a logged easy pace sits against the phase band (§10). The band
     is a DESCRIPTION, not a target — the whole point of §10 is that
     running under it at genuine Z2 is fine and running over it to hit a
     number is not. So the fast side asks a question about heart rate
     rather than congratulating, and the slow side states a fact rather
     than complaining. Pass the heat-corrected pace where a temperature
     is known: 6:19 at 27 °C is not the same run as 6:19 at 15 °C. */
  function bandPlace(paceSec, week) {
    const b = easyBand(week);
    if (!b || !(paceSec > 0)) return null;
    const band = String(b.band).split('–').map(parsePace);
    const good = String(b.good).split('–').map(parsePace);
    if (!band[0] || !band[1] || !good[0] || !good[1]) return null;
    if (paceSec < band[0]) return { where: 'under', text: 'under the band — fine if the HR was Z2' };
    if (paceSec > band[1]) return { where: 'over', text: 'over the band for the phase' };
    if (paceSec >= good[0] && paceSec <= good[1]) return { where: 'good', text: 'clear-day pace' };
    /* Inside the band splits two ways, and they mean opposite things. A
       flat "in band" on the quick side reads as neutral when it is in fact
       better than a clear day — which is exactly the run worth noticing. */
    if (paceSec < good[0]) return { where: 'sharp', text: 'quicker than a clear day' };
    return { where: 'band', text: 'in band' };
  }

  /* Carbohydrate actually taken in, against the tier the run's duration
     asks for. The one rule in the block with a lead time measured in
     months (rule 4) had no readback at all — pace, HR, EF, decoupling and
     zones all report back, and the gut heard nothing. Counting gels is
     not the point; the RATE is, because the interval is the rate. */
  function carbRate(gels, durMin) {
    const g = PLAN.gels;
    if (!g || gels == null || !(durMin > 0)) return null;
    const taken = gels * g.carbG;
    const rate = (taken * 60) / durMin;
    const iv = durMin > g.longRunMin ? g.longInterval : g.interval;
    const target = (60 * g.carbG) / iv;
    const want = Math.floor(durMin / iv);
    return {
      gels, taken, rate, target, want, interval: iv,
      pct: target > 0 ? (rate / target) * 100 : 0,
    };
  }

  /* Percentage change across a series, taken from the least-squares line
     rather than from its two endpoints. First-to-last is the least robust
     estimator available: it throws away every point in between and lets a
     single flat opener or warm closer set the headline. Returns the fitted
     rise from the first x to the last, as a percentage of the fitted start.
     Not outlier-proof — least squares still gives the ends leverage — but
     it reads every point instead of two. */
  function trendPct(vals) {
    const n = vals.length;
    if (!n || n < 2) return 0;
    const xbar = (n - 1) / 2;
    const ybar = vals.reduce((a, b) => a + b, 0) / n;
    let num = 0, den = 0;
    vals.forEach((y, x) => { num += (x - xbar) * (y - ybar); den += (x - xbar) * (x - xbar); });
    if (!den) return 0;
    const slope = num / den;
    const first = ybar - xbar * slope;
    const last = ybar + xbar * slope;
    if (!(first > 0)) return 0;
    return ((last - first) / first) * 100;
  }

  /* Aerobic decoupling from four numbers the log already has or can ask
     for: total distance, total time, total average HR, the first half's
     pace and the second half's average HR.

     The first-half HR is not asked for because it is not free to choose —
     average HR is time-weighted, so hr×sec = hr1×t1 + hr2×t2 pins it
     exactly. One fewer stepper for the same answer. */
  function decoupling(km, sec, hr, halfPaceSec, hr2) {
    if (!(km > 0) || !(sec > 0) || !(hr > 0) || !(halfPaceSec > 0) || !(hr2 > 0)) return null;
    const halfKm = km / 2;
    const t1 = halfPaceSec * halfKm;
    const t2 = sec - t1;
    if (!(t1 > 0) || !(t2 > 0)) return null;             // first half longer than the run
    const hr1 = (hr * sec - hr2 * t2) / t1;
    if (!(hr1 > 0)) return null;
    const ef1 = (halfKm * 1000 / (t1 / 60)) / hr1;
    const ef2 = (halfKm * 1000 / (t2 / 60)) / hr2;
    return { hr1: Math.round(hr1 * 10) / 10, ef1, ef2, pct: ((ef1 - ef2) / ef1) * 100 };
  }

  /* ---- marathon-pace segments (§10, PLAN.mpCheck) ---- */
  function isMpSession(title) {
    return !!(PLAN.mpCheck && new RegExp(PLAN.mpCheck.runPattern).test(String(title || '')));
  }
  /* Prescribed MP km from the session title: reps first ("2×5" is 10 km),
     then a single segment ("last 6", "12", "14–16" → 14). Minute-based reps
     ("5×3 min @ MP") carry no km and return null. */
  function mpSegmentKm(title) {
    const m = PLAN.mpCheck, t = String(title || '');
    if (!m || !isMpSession(t)) return null;
    const reps = t.match(new RegExp(m.repsPattern));
    if (reps) return Number(reps[1]) * Number(reps[2]);
    const one = t.match(new RegExp(m.kmPattern));
    return one ? Number(one[1]) : null;
  }
  /* Only a finish ("last N @ MP") can be measured off the end of a track. */
  function mpTailKm(title) {
    const m = PLAN.mpCheck;
    const hit = m && String(title || '').match(new RegExp(m.tailPattern));
    return hit ? Number(hit[1]) : null;
  }

  /* An MP block that is not a finish (v5.23): what an import should look
     for in the track. "12 @ MP" → one stretch of 12 km, "2×5 @ MP" → two of
     5, "mid 6–8 @ MP" → 6, up to 8 if the pace held. A "last N" finish is
     read off the end of the track instead (mpTailKm), so it has none. */
  function mpBlockSpec(title, km) {
    const m = PLAN.mpCheck, shape = mpShape(title, km);
    if (!m || !shape || shape.kind === 'tail') return null;
    const base = { standOut: m.blockStandOut, tolSec: m.blockTolSec };
    return shape.kind === 'reps'
      ? (shape.reps * shape.repKm < km ? Object.assign({ n: shape.reps, km: shape.repKm }, base) : null)
      : Object.assign({ n: 1, km: shape.lo, kmMax: shape.hi }, base);
  }

  /* ---- the reps of a quality session (PLAN.repCheck, v5.22) ----
     What the title states by time: "Tempo 2×15 min" → 2 × 900 s in Z4,
     "Tempo 25 min continuous" → one rep, "5×3 min @ MP" → Z3. Anything
     else (distance reps, an easy run) has no reps to read. */
  function repSpec(title) {
    const c = PLAN.repCheck, t = String(title || '');
    if (!c) return null;
    const m = t.match(new RegExp(c.repsPattern)), one = m ? null : t.match(new RegExp(c.onePattern));
    if (!m && !one) return null;
    const n = m ? Number(m[1]) : 1, min = Number(m ? m[2] : one[1]);
    if (!(n > 0 && n <= 20 && min > 0 && min <= 120)) return null;
    return { n, min, sec: min * 60, zone: isMpSession(t) ? 3 : 4, standOut: c.standOut };
  }
  /* The reps an imported track gave ({ n, sec, list: [{ km, km1, hr1, hr2 }] },
     from RunStream), read against the session: each rep's pace and the
     heart rate it settled at, the zone that puts the session in, and
     whether the pace held. Zones are optional: without them the paces and
     the fade still read. */
  function repReading(spec, got, rest, max) {
    const c = PLAN.repCheck;
    if (!c || !spec || !got || got.n !== spec.n || got.sec !== spec.sec || !Array.isArray(got.list)) return null;
    const what = (spec.n > 1 ? spec.n + ' × ' : '') + spec.min + ' min';
    if (got.list.length !== spec.n) return { found: false, what };
    const rows = got.list.map((r) => ({
      paceSec: r.km > 0 ? Math.round(spec.sec / r.km) : null,
      hr: r.hr2 > 0 ? Math.round(r.hr2) : r.hr1 > 0 ? Math.round(r.hr1) : null,
    }));
    if (rows.some((r) => !(r.paceSec > 0))) return { found: false, what };
    const hrs = rows.map((r) => r.hr), allHr = hrs.every((h) => h > 0);
    const hr = allHr ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null;
    const z = hr ? zoneOf(hr, rest, max) : null;
    const zs = z ? hrZones(rest, max) : null, target = zs ? zs.find((x) => x.z === spec.zone) : null;
    const zKey = !z ? null : z.z < spec.zone ? 'below' : z.z === spec.zone ? 'on' : 'above';
    const zText = zKey && c.zone[spec.zone] ? String(c.zone[spec.zone][zKey]).replace('{hi}', target ? target.hi : '') : '';
    /* the fade: first rep against last, or the halves of one continuous rep */
    let a = null, b = null, dHr = null;
    if (rows.length > 1) {
      a = rows[0].paceSec; b = rows[rows.length - 1].paceSec;
      dHr = allHr ? hrs[hrs.length - 1] - hrs[0] : null;
    } else {
      const r = got.list[0], half = spec.sec / 2;
      if (r.km1 > 0 && r.km - r.km1 > 0) { a = Math.round(half / r.km1); b = Math.round(half / (r.km - r.km1)); }
      dHr = r.hr1 > 0 && r.hr2 > 0 ? r.hr2 - r.hr1 : null;
    }
    let fKey = null, d = null;
    if (a != null && b != null) {
      d = b - a;
      fKey = d >= c.fadeSec ? (dHr != null && dHr < -c.sameBpm ? 'eased' : 'faded') : d <= -c.fadeSec ? 'built' : 'even';
    }
    const texts = rows.length > 1 ? c.fade : c.fadeOne;
    return { found: true, what, rows, hr, z: z ? z.z : null, zKey, zText, hi: target ? target.hi : null,
      fKey, fText: fKey ? String(texts[fKey]).replace('{d}', Math.abs(d)) : '',
      openSec: fKey === 'faded' ? b : null };
  }

  /* ---- a race's pacing (PLAN.splitCheck, v5.23) ----
     kmSec = the track's full kilometres in seconds. Rows are single
     kilometres, or 5 km blocks for a long race; each is set against the
     average of the rows, and the halves against each other (the middle
     row of an odd count belongs to neither). */
  function raceSplits(kmSec) {
    const c = PLAN.splitCheck;
    if (!c || !Array.isArray(kmSec) || kmSec.length < c.minKm || kmSec.some((x) => !(x > 60 && x < 1200))) return null;
    const by = kmSec.length > c.blockFromKm ? 5 : 1, rows = [];
    for (let i = 0; i + by <= kmSec.length; i += by) {
      const sec = kmSec.slice(i, i + by).reduce((a, b) => a + b, 0);
      rows.push({ label: by === 1 ? String(i + 1) : (i + 1) + '–' + (i + by), paceSec: sec / by });
    }
    if (rows.length < 2) return null;
    const mean = rows.reduce((a, r) => a + r.paceSec, 0) / rows.length;
    rows.forEach((r) => { r.delta = Math.round(r.paceSec - mean); r.paceSec = Math.round(r.paceSec); });
    const h = Math.floor(rows.length / 2), avg = (list) => list.reduce((a, r) => a + r.paceSec, 0) / list.length;
    const half = Math.round(avg(rows.slice(rows.length - h)) - avg(rows.slice(0, h)));   // + = slower home
    const first = -rows[0].delta;                                                       // + = quicker than average
    const key = half >= c.halfSec ? (first >= c.hotSec ? 'hot' : 'fade') : half <= -c.halfSec ? 'negative' : 'even';
    return { rows, by, key, first, half,
      text: String(c.verdicts[key]).replace('{first}', Math.abs(first)).replace('{half}', key === 'even' ? Math.max(1, Math.abs(half)) : Math.abs(half)) };
  }

  /* ---- what a race is worth elsewhere (PLAN.raceEquiv, v5.22) ----
     Riegel from one whole-run race or time trial to the listed distances,
     the one raced left out. The half's equivalent is also placed on the
     plan's own half table (rule 7), so the marathon is never extrapolated
     here. */
  function raceEquivalents(km, sec) {
    const q = PLAN.raceEquiv;
    if (!q || !(km >= q.minKm && km <= q.maxKm) || !(sec > 0)) return null;
    const list = q.to.filter((t) => Math.abs(t.km - km) / km > 0.05)
      .map((t) => ({ label: t.label, km: t.km, sec: Math.round(sec * Math.pow(t.km / km, q.exponent)) }));
    if (!list.length) return null;
    const half = list.find((t) => Math.abs(t.km - 21.0975) < 0.01);
    return { list, half: half ? { sec: half.sec, anchor: raceAnchor(half.sec) } : null };
  }
  /* The marathon pace a week's MP work runs at (v5.19): a step on the
     ladder (PLAN.mpSteps), which heart rate moves; from the tune-up on,
     the race pace the half sets — `race` says so, and the app reads the
     saved half to name it. Without a ladder, the race goal pace. `pace`
     is short ("5:05–5:10"), `say` reads in a sentence, `sec` is the
     middle of the step for comparisons and steppers. */
  function mpStep(week) {
    const goal = String(PLAN.race.goalPace).replace(/\s*\/\s*km$/, '');
    let s = null;
    (PLAN.mpSteps || []).forEach((x) => { if (week >= x.fromWk) s = x; });
    if (!s) return { pace: goal, say: goal + '/km', sec: parsePace(goal), race: false };
    if (s.race) return { pace: s.short, say: s.text, sec: null, race: true };
    const [a, b = a] = String(s.pace).split(/\s*[–-]\s*/).map(parsePace);
    return { pace: s.pace, say: s.pace + '/km', sec: Math.round((a + b) / 2), race: false };
  }
  /* The race pace a half earns, from the plan's anchors: the band it lands
     in, or the nearest one beyond either end. */
  function raceAnchor(halfSec) {
    if (!(halfSec > 0)) return null;
    const bands = (PLAN.recalibrationAnchors || []).map((a) => {
      const t = String(a.half).replace(/[~≈]/g, '').split(/\s*[–-]\s*/).map((x) => { const p = x.split(':').map(Number); return p[0] * 3600 + (p[1] || 0) * 60 + (p[2] || 0); });
      return { a, lo: t[1] ? t[0] : t[0] - 45, hi: t[1] ? t[1] + 59 : t[0] + 45 };
    });
    if (!bands.length) return null;
    const hit = bands.find((b) => halfSec >= b.lo && halfSec <= b.hi);
    if (hit) return hit.a;
    return halfSec < bands[0].lo ? bands[0].a : bands.reduce((n, b) => Math.abs(halfSec - (b.lo + b.hi) / 2) < Math.abs(halfSec - (n.lo + n.hi) / 2) ? b : n).a;
  }
  /* ---- race day from the half (rule 7, v5.20) ----
     The one piece of the athlete's own data the builder is told: the saved
     tune-up half, in seconds (the app sets it from storage; tests leave it
     unset, so the plan builds as written). When it lands in a band other
     than the target's, race day is re-paced by repaceRace(). */
  let raceHalfSec = null;
  function setRaceHalf(sec) { const v = sec > 0 ? sec : null; if (v !== raceHalfSec) { raceHalfSec = v; built.clear(); } }
  /* The race at a pace: gun-to-line seconds at each mark, `swing` s/km
     held back to halfway and given back after. */
  function raceClock(paceSec, swing, km) {
    const half = 21.0975;
    return Math.min(km, half) * (paceSec + swing) + Math.max(0, km - half) * (paceSec - swing);
  }
  const fmtClock = (sec) => { const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0'); };
  /* The plan for a race block at the pace the half set, or null when the
     half is unsaved or lands in the target's own band. Paces a band names
     as a range race at its slower end: that is the one that earns the
     band's finish. */
  function racePlan(entry) {
    const rp = entry && entry.repace, anchors = PLAN.recalibrationAnchors || [];
    const a = rp && raceHalfSec ? raceAnchor(raceHalfSec) : null;
    if (!a || a === anchors[0] || !a.pace) return null;
    const pace = Math.max.apply(null, String(a.pace).split(/\s*[–-]\s*/).map(parsePace));
    if (!(pace > 0)) return null;
    const g = PLAN.gels, km = entry.runKm >= 42 ? 42.195 : entry.runKm, finish = raceClock(pace, rp.swing, km);
    const marks = { half: 21.0975 };
    const at = (label) => /half/i.test(label) ? marks.half : parseFloat(label) >= 42 ? km : parseFloat(label);
    const goal = parsePace(String(PLAN.race.goalPace).replace(/\s*\/\s*km$/, ''));
    const swap = (t) => String(t).split(fmtPaceSec(goal + rp.swing)).join(fmtPaceSec(pace + rp.swing)).split(fmtPaceSec(goal - rp.swing)).join(fmtPaceSec(pace - rp.swing));
    const fill = (t, n) => String(t).replace('{pace}', fmtPaceSec(pace)).replace('{target}', String(a.target).split(' · ')[0])
      .replace('{short}', a.short || '').replace('{out}', fmtPaceSec(pace + rp.swing)).replace('{home}', fmtPaceSec(pace - rp.swing))
      .replace('{every}', g.raceInterval).replace('{n}', n);
    const gels = [];
    for (let m = g.raceInterval; m <= finish / 60 - rp.gelRoom; m += g.raceInterval) gels.push(m);
    return {
      paceSec: pace, pace: fmtPaceSec(pace), finishSec: Math.round(finish), anchor: a, gelsAt: gels,
      endMin: parseHM(entry.t) + Math.ceil((finish / 60 + rp.room) / 5) * 5,
      detail: String(entry.detail).split(' · ').map((c) => /^the pace your/i.test(c) ? fill(rp.lead, gels.length)
        : /^GEL EVERY/i.test(c) ? fill(rp.gels, gels.length) : swap(c)).join(' · '),
      table: entry.table ? { title: fill(rp.title, gels.length), cols: entry.table.cols,
        rows: entry.table.rows.map((r) => [r[0], fmtClock(raceClock(pace, rp.swing, at(r[0]))), swap(r[2])]) } : null,
    };
  }

  /* Where the MP work sits in a long run, for the run card: a finish
     ("last 6" of 22 starts at km 17; "last 14–16" of 26 at km 11–13),
     reps ("2×5"), or a block with no fixed place ("12", "mid 6–8").
     The pace is the week's MP step (the race goal pace without a week);
     the rest is read from the title. */
  function mpShape(title, km, week) {
    const m = PLAN.mpCheck, t = String(title || '');
    if (!m || !isMpSession(t) || !(km > 0)) return null;
    const pace = week ? mpStep(week).pace : String(PLAN.race.goalPace).replace(/\s*\/\s*km$/, '');
    const reps = t.match(new RegExp(m.repsPattern));
    if (reps) return { pace, kind: 'reps', reps: Number(reps[1]), repKm: Number(reps[2]) };
    const seg = t.match(new RegExp(m.kmPattern));
    if (!seg) return null;
    const [lo, hi = lo] = seg[0].match(/\d+/g).map(Number);
    if (!(hi < km)) return null;
    const tail = new RegExp(m.tailPattern).test(t);
    return tail
      ? { pace, kind: 'tail', lo, hi, from: km - hi + 1, fromLate: km - lo + 1 }
      : { pace, kind: 'block', lo, hi };
  }
  function mpVerdict(hr, rest, max) {
    const z = zoneOf(hr, rest, max), m = PLAN.mpCheck;
    if (!z || !m) return null;
    /* an average within holdBpm of the Z4 line touched Z4 by the end (v5.20) */
    const edge = z.z === 3 && m.holdBpm > 0 && m.verdicts.edge && hr >= z.hi - m.holdBpm;
    const key = z.z < 3 ? 'below' : z.z === 3 ? (edge ? 'edge' : 'on') : 'above';
    return { z: z.z, name: z.name, key, text: m.verdicts[key] };
  }
  /* The step the heart rate has earned (v5.20) — §10's rule applied to the
     log. last = the latest logged MP segment before the day in question
     ({iso, paceSec, hr}); rest/max the athlete's own. Below Z3 or settled in
     it: stepSec quicker than it was run. The top of Z3: hold. In Z4: stepSec
     back. The ladder is the ceiling — never quicker than the week's step —
     so a session that holds simply returns the ladder (with `from` saying
     what was read). Race-pace weeks belong to the half, and without a log
     or zones the ladder stands as written. */
  function mpEarned(week, last, rest, max) {
    const planned = mpStep(week), m = PLAN.mpCheck;
    if (planned.race || !m || !last || !(last.paceSec > 0)) return planned;
    const v = mpVerdict(last.hr, rest, max);
    if (!v) return planned;
    const by = m.stepSec || 5;
    const move = v.key === 'above' ? 'back' : v.key === 'edge' ? 'hold' : 'quicker';
    const sec = Math.round(last.paceSec) + (move === 'back' ? by : move === 'hold' ? 0 : -by);
    const from = { iso: last.iso, paceSec: Math.round(last.paceSec), hr: last.hr, z: v.z, move };
    if (sec <= planned.sec) return Object.assign({}, planned, { from });
    const lo = Math.floor(sec / 5) * 5, pace = fmtPaceSec(lo) + '–' + fmtPaceSec(lo + 5);
    return { pace, say: pace + '/km', sec, race: false, earned: true, ladder: planned.pace, from };
  }
  /* EF of the run without its MP segment: the part that is still an easy
     long run and so still comparable with other long runs (§4.8). Average
     HR is time-weighted, so the remainder's HR is recovered from the totals. */
  function easyPartEf(km, sec, hr, mpKm, mpSec, mpHr) {
    if (![km, sec, hr, mpKm, mpSec, mpHr].every((n) => n > 0)) return null;
    const restKm = km - mpKm, restSec = sec - mpSec;
    if (!(restKm > 0.5) || !(restSec > 0)) return null;
    const restHr = (hr * sec - mpHr * mpSec) / restSec;
    if (!(restHr > 40) || !(restHr < 230)) return null;
    return ef(restKm, restSec, restHr);
  }

  /* Where a decoupling figure sits against the model's thresholds. */
  function decoupleVerdict(pct) {
    const m = PLAN.decoupleModel;
    if (pct == null || !m) return null;
    const band = pct <= m.good ? 'good' : pct <= m.ok ? 'ok' : 'poor';
    return { band, text: m.verdicts[band] };
  }

  /* Next key date (§7 flags as data) — the block's decisive moments,
     always one glance away. Returns { label, iso, days } or null. */
  function nextKeyEvent(iso) {
    if (!PLAN.keyEvents) return null;
    const b = PLAN.blocks[0];
    for (const ev of PLAN.keyEvents) {
      const evIso = addDays(b.start, (ev.wk - 1) * 7 + ev.di);
      const d = daysBetween(iso, evIso);
      if (d >= 0) return { label: ev.label, iso: evIso, days: d };
    }
    return null;
  }

  /* ---- heart-rate zones (§4.10) ----
     Karvonen: bpm = rest + (max − rest) × %HRR. The model lives in
     PLAN.zoneModel; rest/max are the athlete's own and come from
     storage, never from the repo. */
  function hrZones(rest, max) {
    if (!PLAN.zoneModel || !(rest > 20) || !(max > rest + 60)) return null;
    const r = max - rest;
    return PLAN.zoneModel.zones.map((z) => ({
      z: z.z, name: z.name, use: z.use,
      lo: Math.round(rest + r * z.lo),
      hi: Math.round(rest + r * z.hi),
    }));
  }
  /* The highest heart rate a run held, when it is over the stored max
     (PLAN.zoneModel.seen, v5.24): the largest bpm with at least holdSec
     seconds at or above it in the run's own distribution. */
  function maxSeen(hrSeconds, max, holdSec) {
    if (!Array.isArray(hrSeconds) || !(max > 0) || !(holdSec > 0)) return null;
    const pairs = hrSeconds.filter((p) => Array.isArray(p) && p[0] > 0 && p[0] <= 250 && p[1] > 0).sort((a, b) => b[0] - a[0]);
    let acc = 0;
    for (const [bpm, sec] of pairs) {
      if (bpm <= max) return null;
      acc += sec;
      if (acc >= holdSec) return { bpm, sec: Math.round(acc) };
    }
    return null;
  }
  /* The last few runs of a class against the four weeks before them
     (PLAN.efRecent, v5.24): medians, so one odd day moves neither. */
  function efRecent(list) {
    const c = PLAN.efRecent;
    if (!c || !Array.isArray(list)) return null;
    const pts = list.filter((p) => p && p.ef > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.iso)).slice().sort((a, b) => (a.iso < b.iso ? -1 : 1));
    if (pts.length < c.last + c.min) return null;
    const recent = pts.slice(-c.last), from = addDays(recent[0].iso, -c.days);
    const prior = pts.slice(0, -c.last).filter((p) => p.iso >= from);
    if (prior.length < c.min) return null;
    const med = (a) => { const v = a.map((p) => p.ef).sort((x, y) => x - y), n = v.length; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; };
    return { n: recent.length, m: prior.length, pct: (med(recent) / med(prior) - 1) * 100 };
  }
  /* Which zone a given average HR fell in — null if zones aren't set. */
  function zoneOf(hr, rest, max) {
    const zs = hrZones(rest, max);
    if (!zs || !(hr > 0)) return null;
    if (hr < zs[0].lo) return { z: 0, name: 'Below Z1' };
    for (const z of zs) if (hr < z.hi) return z;
    return zs[zs.length - 1];
  }

  /* The whole block as one shape — drives the Plan-view skyline.
     banked = ticked run km per week (same source as the Plan stats). */
  function seasonShape(getDone, getLog, getMoves) {
    const block = PLAN.blocks[0];
    const keyWks = new Set((PLAN.keyEvents || []).map((e) => e.wk));
    return block.weekTable.map((row, i) => {
      const anchor = addDays(block.start, i * 7);
      let banked = 0;
      for (let d = 0; d < 7; d++) {
        const iso = addDays(anchor, d);
        const day = buildDay(iso);
        banked += recordedKm(day, getDone(iso), getLog && getLog(iso), getMoves && getMoves(iso, day));
      }
      return {
        wk: row.wk, km: row.km, lr: row.lr, phase: row.phase,
        cutback: !!row.cutback, key: keyWks.has(row.wk) || !!row.key,
        race: row.wk === block.weeks, banked: Math.round(banked * 10) / 10,
      };
    });
  }

  // A journey is resolved sessions, not the headline week-table totals.
  // This matters in special weeks, whose totals may exclude the race itself.
  function trainingJourney(getDone, getLog, today, getMoves) {
    const block = PLAN.blocks[0];
    const weeks = block.weekTable.map(row => {
      const dates = weekDates(block, row.wk);
      const days = Array.from({length:7}, (_,i) => {
        const iso = addDays(dates.start,i), day = buildDay(iso);
        const done = iso <= today ? getDone(iso) : {};
        const log = iso <= today ? getLog(iso) : null;
        const moves = getMoves ? getMoves(iso, day) : null;
        const recorded = recordedKm(day,done,log,moves || undefined);
        /* a run moved onto this day is this day's planned run in the
           picture of the block; the day it left is marked moved, not missed */
        const inRun = moves && moves.in && moves.in[0];
        return {iso, planned:day.run ? day.run.run.km : 0, recorded,
          title:day.run ? day.run.title : '', cls:day.run ? runClass(day.run) : null,
          movedOut:!!(moves && moves.out), movedIn:inRun ? {km:inRun.km, cls:inRun.run ? runClass({title:inRun.title || '', run:inRun.run}) : 'easy'} : null,
          estimated:recorded > 0 && !(log && Number.isFinite(log.km) && log.km > 0)};
      });
      return {wk:row.wk, phase:row.phase, cutback:!!row.cutback, ...dates, days,
        planned:days.reduce((n,d)=>n+d.planned,0), recorded:days.reduce((n,d)=>n+d.recorded,0),
        longest:Math.max(...days.map(d=>d.planned)), runs:days.filter(d=>d.recorded>0).length};
    });
    return {weeks, recorded:weeks.reduce((n,w)=>n+w.recorded,0), runs:weeks.reduce((n,w)=>n+w.runs,0),
      activeWeeks:weeks.filter(w=>w.runs>0).length, elapsedWeeks:weeks.filter(w=>w.end<today).length};
  }

  /* ---- the weights you carry (v5.14) ----
     A lift's history is one list per exercise, [{d, kg, s}], where s is the
     weekday of the session it was lifted in — the planned day, when the
     session was moved. Entries saved before v5.14 carry no s and read as
     their own date's weekday. The same lift on two days (a row on Monday
     and on Saturday) is two rep schemes and two loads, so two histories. */
  function liftDay(e) {
    return Number.isInteger(e.s) && e.s >= 0 && e.s <= 6 ? e.s : dayIndex(e.d);
  }
  function liftHistory(entries) {
    return (Array.isArray(entries) ? entries : [])
      .filter((e) => e && typeof e.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.d) && Number.isFinite(e.kg) && e.kg > 0)
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }
  /* The weight to start from: the last one lifted in this session on or
     before the day, else the last lifted in any — so a lift's first week on
     a new day starts from where it last was. */
  function lastLift(entries, s, upto) {
    const h = liftHistory(entries).filter((e) => !upto || e.d <= upto);
    const own = h.filter((e) => liftDay(e) === s);
    const pick = own.length ? own : h;
    return pick.length ? pick[pick.length - 1] : null;
  }
  /* A save replaces that session's entry for the day and keeps every other:
     no cap, so a lift's line runs the whole block (until v5.14 only the last
     20 were kept, and a lift done twice a week lost its start in ten). */
  function withLift(entries, iso, kg, s) {
    return liftHistory(entries).filter((e) => !(e.d === iso && liftDay(e) === s))
      .concat([{ d: iso, kg, s }]).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }

  /* The Strength journey (v5.14; continuous since v5.17): the gym work as
     the Plan page's second tab. It starts on PLAN.strength.since — the day
     strength began to be logged here — and runs a week at a time to today,
     across blocks and past the race, with nothing drawn ahead. Every figure
     is read from what is already stored — the gym ticks (and sessions moved
     within their week), the weights logged — and from the sessions the plan
     sets. io = {done(iso), ovr(iso), moveIn(iso), lifts(exercise)}; only
     what has happened by today, and since the start, counts. */
  function strengthJourney(io, today) {
    const cfg = PLAN.strength || {}, since = cfg.since || PLAN.blocks[0].start;
    const isGym = (b) => b.cat === 'gym' && b.doable, monday = (iso) => addDays(iso, -dayIndex(iso));
    const weeks = [];
    if (today >= since) {
      for (let w = monday(since); w <= today; w = addDays(w, 7)) {
        let planned = 0, set = 0;
        for (let i = 0; i < 7; i++) {
          const iso = addDays(w, i);
          if (iso < since) continue;
          const gym = buildDay(iso).blocks.filter(isGym);
          planned += gym.length;
          if (iso > today) continue;
          const done = io.done(iso) || {}, moved = (io.ovr(iso) || {}).moved || {};
          set += gym.filter((b) => done[b.id] && !moved[b.id]).length +
            (io.moveIn(iso) || []).filter((m) => m.cat === 'gym' && done[m.id]).length;
        }
        const end = addDays(w, 6);
        weeks.push({ start: w, end, planned, set: Math.min(set, planned), state: end < today ? 'past' : 'now' });
      }
    }
    const clean = (t) => String(t || '').replace(/^Gym\s*[—-]\s*/, '').replace(/\s*\(.*\)\s*$/, '');
    const scheme = (s) => String(s || '').replace(/\s*@.*$/, '').replace(/\s+—.*$/, '').trim();
    const lifted = (ex) => liftHistory(io.lifts(ex)).filter((e) => e.d >= since && e.d <= today);
    const row = (ex, sets, entries) => {
      const first = entries.length ? entries[0] : null, last = entries.length ? entries[entries.length - 1] : null;
      return { ex, scheme: scheme(sets), entries, first, last,
        change: last ? Math.round((last.kg - first.kg) * 100) / 100 : null,
        heaviest: last ? Math.max(...entries.map((e) => e.kg)) : null };
    };
    /* the programme as it stands: each weekday's latest session over the
       last four weeks to the end of this one (so a holiday fortnight keeps
       the split, and a session the plan has dropped falls away), its lifts
       in the plan's order; every lift asked for since the start is known */
    const byDay = new Map(), everEx = new Map();
    if (weeks.length) {
      const recentFrom = addDays(monday(today), -21);
      for (let iso = since, last = addDays(monday(today), 6); iso <= last; iso = addDays(iso, 1)) {
        const g = buildDay(iso).blocks.find((b) => isGym(b) && b.plan);
        if (!g) continue;
        if (iso >= recentFrom) byDay.set(dayIndex(iso), { title: clean(g.title), plan: g.plan });
        g.plan.forEach((p) => { if (!everEx.has(p.ex)) everEx.set(p.ex, p.sets); });
      }
    }
    const current = new Set();
    const groups = [...byDay].sort((x, y) => x[0] - y[0]).map(([di, g]) => {
      const rows = g.plan.map((p) => { current.add(p.ex); return row(p.ex, p.sets, lifted(p.ex).filter((e) => liftDay(e) === di)); });
      return { day: di, title: g.title, rows: rows.filter((r) => r.entries.length), unlogged: rows.filter((r) => !r.entries.length).map((r) => r.ex) };
    });
    /* lifts logged since the start that the programme no longer asks for */
    const retired = [...everEx].filter(([ex]) => !current.has(ex)).map(([ex, sets]) => row(ex, sets, lifted(ex))).filter((r) => r.entries.length);
    const tested = groups.flatMap((g) => g.rows);
    const featured = (cfg.featured || []).map((ex) => {
      for (const g of groups) for (const r of g.rows) if (r.ex === ex) return r;
      return null;
    }).filter(Boolean);
    const past = weeks.filter((w) => w.state === 'past').slice(-4);
    return {
      since, weeks, groups, retired, featured,
      banked: weeks.reduce((n, w) => n + w.set, 0),
      weeksLifted: weeks.filter((w) => w.set > 0).length,
      recent: past.length ? { weeks: past.length, set: past.reduce((n, w) => n + w.set, 0) / past.length, planned: past.reduce((n, w) => n + w.planned, 0) / past.length } : null,
      held: tested.filter((r) => r.change >= 0).length, tested: tested.length,
    };
  }
  /* The running side of the test: the share of the planned kilometres
     recorded since a date, today's run counting once it is recorded. */
  function plannedShare(journey, from, today) {
    let plan = 0, got = 0;
    journey.weeks.forEach((w) => w.days.forEach((d) => {
      if (d.iso < from || d.iso > today) return;
      got += d.recorded;
      if (d.iso < today || d.recorded > 0) plan += d.planned;
    }));
    return plan > 0 ? got / plan : null;
  }

  /* ---- the day's energy target (v5.15, PLAN.energy) ----
     body = {kg, cm, age, sex: 'm'|'f', act} — entered on the phone, never
     in the repo. s = {skip, moved, moveIn, log}: what became of the day's
     sessions — skipped and moved-away sessions cost nothing here, sessions
     moved in do, and a logged run counts as run (its km and time). */
  function validBody(b) {
    return !!b && b.kg >= 30 && b.kg <= 250 && b.cm >= 120 && b.cm <= 230 && b.age >= 13 && b.age <= 100 && (b.sex === 'm' || b.sex === 'f');
  }
  function bmrOf(b) {
    return 10 * b.kg + 6.25 * b.cm - 5 * b.age + (b.sex === 'f' ? -161 : 5);
  }
  function energyTarget(day, body, s) {
    const E = PLAN.energy;
    if (!E || !validBody(body)) return null;
    s = s || {};
    const kg = body.kg, act = E.activity.find((a) => a.id === body.act) || E.activity[0], pal = act.pal;
    const bmr = bmrOf(body), base = bmr * pal;
    const skip = s.skip || {}, moved = s.moved || {}, log = s.log && s.log.km > 0 ? s.log : null;
    const hours = (b) => Math.max(0, (b.endMin - b.startMin) / 60);
    const runKcal = (km, h) => Math.max(0, E.runKcalPerKgKm * kg * km - pal * kg * h);
    const items = [];
    let ran = false;
    day.blocks.filter((b) => b.doable && !skip[b.id] && !moved[b.id]).concat(s.moveIn || []).forEach((b) => {
      if (b.cat === 'run' && b.run && b.run.km > 0) {
        const own = log && b === day.run;
        if (own) ran = true;
        const km = own ? log.km : b.run.km, h = own && log.sec > 0 ? log.sec / 3600 : hours(b) * km / b.run.km;
        items.push({ kind: 'run', title: b.title, km, min: Math.round(h * 60), race: b === day.run && runClass(b) === 'race', long: runClass(b) === 'long', kcal: runKcal(km, h) });
        return;
      }
      const m = (E.mets || []).find((x) => x.cat === b.cat && (!x.match || new RegExp(x.match, 'i').test(b.title)));
      if (m) items.push({ kind: b.cat, title: b.title, min: Math.round(hours(b) * 60), kcal: Math.max(0, (m.met - pal) * kg * hours(b)) });
    });
    /* a run logged on a day with no run of its own (or whose run moved away) */
    if (log && !ran) {
      const h = log.sec > 0 ? log.sec / 3600 : log.km * PLAN.pacing.easy / 60;
      items.push({ kind: 'run', title: 'Logged run', km: log.km, min: Math.round(h * 60), long: !!day.run && runClass(day.run) === 'long', kcal: runKcal(log.km, h) });
    }
    const adj = (E.adjust || []).find((a) => (!a.from || day.iso >= a.from) && (!a.to || day.iso <= a.to)) || null;
    const total = base + items.reduce((n, it) => n + it.kcal, 0) + (adj ? adj.kcal : 0), r = E.round || 50;
    return { kcal: Math.round(total / r) * r, bmr: Math.round(bmr), base: Math.round(base), pal, activity: act,
      items: items.map((it) => Object.assign(it, { kcal: Math.round(it.kcal) })), adjust: adj };
  }

  /* The day's macros (v5.16, PLAN.energy.macros; v5.16.2): protein by
     weight, fat a quarter of the day, carbs the rest — never under the
     tier the day's endurance minutes ask for, fat giving way (to its
     floor) when the tier needs the room. t = energyTarget's
     result; nextKm = tomorrow's run as it stands (0 when skipped or moved
     away), for the carb-forward evening. A logged race counts by its own
     class: a logged marathon is still race day. */
  function macroTargets(day, t, body, nextKm) {
    const M = PLAN.energy && PLAN.energy.macros;
    if (!M || !t || !validBody(body)) return null;
    const kg = body.kg, kcal = t.kcal, r = M.round || 5;
    const mins = t.items.filter((it) => it.kind === 'run' || it.kind === 'xt').reduce((n, it) => n + (it.min || 0), 0);
    const tier = M.carbTiers.find((x) => x.upToMin == null || mins <= x.upToMin);
    let g = tier.g, label = tier.label, eve = null;
    /* two easy hours of moved runs and basketball are not a long run (v6.0) */
    if (tier.otherwise && !t.items.some((it) => it.long || (it.kind === 'run' && it.min >= 120))) label = tier.otherwise;
    const race = !!M.race && t.items.some((it) => it.race && it.km >= M.race.minKm);
    if (race) { g = M.race.g; label = M.race.label; }
    const topG = Math.max(...M.carbTiers.map((x) => x.g));
    if (!race && M.eve && nextKm >= M.eve.minKm && g < topG) { g += M.eve.g; eve = nextKm; }
    const p = M.proteinGPerKg * kg, floor = g * kg;
    let fk = M.fatPct * kcal;
    if ((kcal - p * 4 - fk) / 4 < floor) fk = Math.max(M.fatMinPct * kcal, kcal - p * 4 - floor * 4);
    const c = Math.max(0, (kcal - p * 4 - fk) / 4);
    const rd = (x) => Math.round(x / r) * r;
    return { protein: rd(p), carbs: rd(c), fat: rd(fk / 9), carbsPerKg: Math.round(c / kg * 10) / 10, tierG: g, label, eve, mins,
      share: { c: c * 4 / kcal, p: p * 4 / kcal, f: fk / kcal } };
  }
  /* The day's totals entered from a food diary (v5.16, eat-ISO): calories
     required, each macro optional. */
  function validEaten(e) {
    const g = (x) => x == null || (typeof x === 'number' && x >= 0 && x <= 2000);
    return !!e && typeof e.kcal === 'number' && e.kcal > 0 && e.kcal <= 15000 && g(e.c) && g(e.p) && g(e.f);
  }

  /* Verdict after a log: this run against the previous of its class, and
     whether it set the block's best EF for that class. list = chronological
     [{iso, cls, paceSec, hr, ef}]. */
  function logVerdict(list, iso) {
    const idx = list.findIndex((e) => e.iso === iso);
    if (idx < 0) return null;
    const cur = list[idx];
    const prev = list.slice(0, idx).reverse().find((e) => e.cls === cur.cls);
    const best = cur.ef != null &&
      list.every((e) => e.iso === iso || e.cls !== cur.cls || e.ef == null || e.ef <= cur.ef);
    if (!prev) return { first: true, best };
    return {
      first: false, best,
      dPace: prev.paceSec - cur.paceSec,             // + = quicker than last time
      dHr: cur.hr && prev.hr ? cur.hr - prev.hr : null,  // − = cheaper
    };
  }

  /* Evening runs are dark runs once the light goes (§12 rule 8). */
  function darkKitText(iso, startMin) {
    if (!PLAN.darkKit) return null;
    for (const tier of PLAN.darkKit.tiers) {
      if (iso >= tier.fromDate && startMin >= tier.afterMin) return PLAN.darkKit.text;
    }
    return null;
  }

  /* ==================================================================
     buildDay(iso) → {
       iso, dayIndex, blockId, blockName, week, phase, row, label,
       blocks: [{ id, start, end, startMin, endMin, title, detail, cat,
                  doable, quiet, run:{km,shoe}, hero }],
       run: hero run block or null
     }
     ================================================================== */
  /* A day is asked for hundreds of times a page; it depends only on its date
     and the race pace the half set, so it is built once and frozen (v6.0). */
  const built = new Map();
  let builtFor;
  const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
  function buildDay(iso) {
    if (builtFor !== PLAN.germanPause) { builtFor = PLAN.germanPause; built.clear(); }
    let d = built.get(iso);
    if (!d) { d = freeze(makeDay(iso)); if (built.size > 1200) built.clear(); built.set(iso, d); }
    return d;
  }
  function makeDay(iso) {
    const di = dayIndex(iso);
    const { block, week } = resolveBlock(iso);

    if (!block) return assemble(iso, di, PLAN.defaultWeek, null, null, PLAN.defaultWeek.templates[di], null);

    const row = weekRow(block, week);
    const special = (block.specialWeeks || {})[week] || null;
    const dayOverride = special && special.days ? special.days[di] : null;

    /* Scaffold era (§16): the day's base template swaps once life changes
       (college→work Tuesdays, college→Mondays). Latest matching era
       wins; special weeks
       still override on top of whichever scaffold is live. */
    let template = block.templates[di];
    if (block.scaffolds) {
      for (const era of block.scaffolds) {
        if (week >= era.fromWk && era.days && era.days[di]) template = era.days[di];
      }
    }
    if (dayOverride && dayOverride.blocks) {
      template = typeof dayOverride.blocks === 'string'
        ? block.namedTemplates[dayOverride.blocks]
        : dayOverride.blocks;
    }
    return assemble(iso, di, block, week, row, template, dayOverride, special);
  }

  function assemble(iso, di, block, week, row, template, dayOverride, special) {
    const pace = PLAN.pacing;
    const dist = row ? distancesForWeek(row) : null;
    const out = [];
    let prevEnd = 0, raceShift = null;

    for (const entry of template) {
      /* recovery-block "week 2 only" blocks */
      if ((entry.recoveryWk2Run || entry.recoveryWk2Gym) && week !== 2) continue;
      /* basketball drops out on flagged weeks */
      if (entry.basketball && row && row.noBasketball) continue;

      if (entry.run) {                       /* computed run slot */
        if (dayOverride && dayOverride.noRun) {
          out.push(mk(parseHM(entry.t), parseHM(entry.t) + 30,
            { title: 'REST — no run today', detail: dayOverride.note || 'Planned rest', cat: 'free', quiet: true }));
          prevEnd = out[out.length - 1].endMin;
          continue;
        }
        const slotKm = dist ? dist[entry.run] : 0;
        const patch = (dayOverride && dayOverride.run) || {};
        const spec = runSpec(entry.run, row, patch.km != null ? patch.km : slotKm, week, iso);
        if (patch.title) spec.title = patch.title;
        if (patch.shoe) spec.shoe = patch.shoe;
        if (patch.detail) spec.detail = patch.detail;
        if (patch.detailExtra) spec.detail += ' · ' + patch.detailExtra;

        if (spec.km <= 0) {                  /* Sat = 0 → full rest before LR */
          out.push(mk(parseHM(entry.t), parseHM(entry.t) + 30,
            { title: 'No run — full rest before the long run', cat: 'free', quiet: true }));
          prevEnd = out[out.length - 1].endMin;
          continue;
        }
        const start = parseHM(entry.t);
        const dur = Math.ceil(spec.km * spec.paceMin);
        const dark = darkKitText(iso, start);
        const runBlock = mk(start, start + dur, {
          title: spec.title,
          detail: spec.km + ' km · ' + spec.shoe + ' · ' + spec.detail + (dark ? ' · ' + dark : ''),
          cat: 'run', doable: true,
        });
        runBlock.run = { km: spec.km, shoe: spec.shoe, slot: entry.run, hard: spec.hard, gelsAt: spec.gelsAt || null };
        out.push(runBlock);
        out.push(mk(start + dur, start + dur + pace.showerMin, { title: 'Shower', cat: 'routine', quiet: true }));
        prevEnd = start + dur + pace.showerMin;
        continue;
      }

      if (entry.satGym) {                    /* Saturday gym variant (§6 deltas) */
        if (dayOverride && dayOverride.noGym) continue;
        const rule = fromWkPick(block.satGym, week);
        if (rule.none) continue;             /* era with no Saturday gym at all */
        out.push(mk(prevEnd, prevEnd + rule.mins,
          { title: rule.title, detail: rule.detail, plan: rule.plan, cat: 'gym', doable: true }));
        prevEnd = out[out.length - 1].endMin;
        continue;
      }

      let start = entry.after ? prevEnd : parseHM(entry.t);
      let end = entry.end ? parseHM(entry.end) : (entry.mins ? start + entry.mins : start + 30);
      /* race day at the pace the half set (rule 7): the race runs to its own
         finish, and what was planned for the line starts there */
      const rp = entry.repace ? racePlan(entry) : null;
      if (rp) { raceShift = { from: end, to: rp.endMin }; end = rp.endMin; }
      else if (raceShift && start === raceShift.from) start = raceShift.to;

      /* Friday German block end time is a phase delta */
      if (entry.friGerman && block.friGermanEnd) {
        end = parseHM(fromWkPick(block.friGermanEnd, week).end);
      }
      if (end <= start) continue;            /* squeezed out — drop it */

      const b = mk(start, end, rp ? Object.assign({}, entry, { detail: rp.detail, table: rp.table }) : entry);
      /* Saturday dinner goes carb-forward before the big MP long runs */
      if (entry.carbEve && row && week >= 14 && row.lr >= 22) {
        b.detail = (b.detail ? b.detail + ' · ' : '') + 'Carb-forward — ' + row.lr + ' km tomorrow';
      }
      /* gym → maintenance from Wk 23 (§6 deltas): swap in the reduced session */
      if (entry.gym === 'upper' && block.gymMaintenanceFromWk && week >= block.gymMaintenanceFromWk
          && !/maintenance/i.test(b.title)) {
        b.title += ' (maintenance)';
        b.detail = entry.maintDetail ||
          ((b.detail ? b.detail + ' · ' : '') + 'Reduced sets — keep the strength');
        if (entry.maintPlan) b.plan = entry.maintPlan;
      }
      /* gym deload on running cutback weeks (§6): halve the SETS, never
         the load. Skipped once the Wk 23 maintenance block already applies. */
      const dl = block.gymDeload;
      const dlWeek = dl && (week >= dl.fromWk || (dl.alsoWeeks || []).indexOf(week) >= 0);
      if (entry.gym === 'upper' && dl && row && row.cutback && dlWeek
          && !/maintenance|deload/i.test(b.title)) {
        b.title += ' (deload)';
        b.detail = (b.detail ? b.detail + ' · ' : '') + dl.note;
        if (b.plan) b.plan = b.plan.map((p) => ({
          ex: p.ex,
          sets: String(p.sets).replace(/^(\d+)/, (m0, n) =>
            String(Math.max(dl.minSets, Math.round(Number(n) * dl.setFactor)))),
        }));
      }
      /* fixed-time run blocks defined directly in data (specials, default week) */
      if (entry.runKm) {
        b.run = {
          km: entry.runKm, shoe: entry.shoe || 'Ghost', slot: 'fixed',
          hard: entry.runKm > 20 || /parkrun|marathon|all-out|time trial/i.test(b.title),
          estPace: rp ? rp.pace : entry.estPace || null,
          /* race day's gels as a schedule, from the same numbers as its text */
          gelsAt: rp ? rp.gelsAt : /marathon/i.test(b.title) && PLAN.gels && PLAN.gels.raceInterval
            ? Array.from({ length: PLAN.gels.raceCount }, (_, i) => (i + 1) * PLAN.gels.raceInterval) : null,
        };
        if (rp) b.run.fromHalf = { target: String(rp.anchor.target).split(' · ')[0], finishSec: rp.finishSec };
      }
      out.push(b);
      prevEnd = end;
    }

    out.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
    const gp = PLAN.germanPause;
    if (gp && iso >= gp.from && (!gp.until || iso < gp.until)) pauseGerman(out, gp);
    /* ids key the per-date ticks in localStorage. Start times are unique
       within a day (block times are strictly ordered), so time+category
       survives renames and block insertions — §14 says the plan WILL change. */
    out.forEach((b) => { b.id = 't' + b.start.replace(':', '') + '-' + b.cat; });

    const runHero = out.find((b) => b.run && b.cat === 'run') || null;

    return {
      iso, dayIndex: di,
      blockId: block.id, blockName: block.name,
      week, phase: row ? row.phase : null, row,
      label: special ? special.label : (row && row.notes ? row.notes : (block.note || '')),
      dist, blocks: out, run: runHero,
    };
  }

  /* German paused (PLAN.germanPause, Oct 2026): each unbroken stretch of
     German time becomes study, then free time, in the plan's proportion
     (to the nearest 5 min), and the parts of other blocks' titles and
     notes that name German are dropped ("Wake · Anki · breakfast" reads
     "Wake · breakfast"). Runs on a built day, so every view agrees. */
  function pauseGerman(out, gp) {
    const re = new RegExp(gp.mentions, 'i');
    const strip = (t) => String(t || '').split(' · ').filter((seg) => !re.test(seg)).join(' · ');
    for (let i = 0; i < out.length; i++) {
      const b = out[i];
      if (b.cat !== 'german') { b.title = strip(b.title) || b.title; b.detail = strip(b.detail); continue; }
      let j = i;
      while (j + 1 < out.length && out[j + 1].cat === 'german' && out[j + 1].startMin === out[j].endMin) j++;
      const s0 = b.startMin, e0 = out[j].endMin, cut = s0 + Math.round((e0 - s0) * gp.studyShare / 5) * 5;
      const parts = [mk(s0, cut, gp.study)];
      if (e0 - cut >= 5) parts.push(mk(cut, e0, gp.free));
      out.splice(i, j - i + 1, ...parts);
      i += parts.length - 1;
    }
  }

  function mk(startMin, endMin, entry) {
    return {
      startMin, endMin,
      start: fmtHM(startMin), end: fmtHM(Math.min(endMin, 1439)),
      title: entry.title, detail: entry.detail || '',
      plan: entry.plan || null,            /* structured session (gym) */
      table: entry.table || null,          /* structured pacing table (race/TT) */
      cat: entry.cat || 'routine',
      doable: !!entry.doable, quiet: !!entry.quiet,
    };
  }

  /* ---- countdown to the gun (weeks + days) ---- */
  function raceCountdown(iso) {
    const d = daysBetween(iso, PLAN.race.date);
    return { days: d, weeks: Math.floor(Math.max(0, d) / 7), rem: Math.max(0, d) % 7, past: d < 0 };
  }

  /* ==================================================================
     Adherence (pure — storage access is injected so tests can fake it).

     Counting rules, chosen for honest-but-forgiving feedback:
     · past days: every non-skipped doable counts as due; ticked = done.
     · today: only ticked items count (pending blocks neither inflate
       the denominator nor break anything — the day isn't over).
     · explicit skips are excluded entirely and never reset the run
       streak: deliberately resting per the niggle protocol is
       compliance, not failure. A silently missed past run resets it.
     ================================================================== */
  function adherence(getDone, getSkips, todayIso) {
    const b = PLAN.blocks[0];
    const total = b.weeks * 7;
    const s = {
      day: Math.max(0, Math.min(total, daysBetween(b.start, todayIso) + 1)),
      days: total,
      kmDone: 0, kmDue: 0, runsDone: 0, runsDue: 0,
      sessDone: 0, sessDue: 0, streak: 0, bestStreak: 0,
      weekKmDone: {},
    };
    if (todayIso < b.start) return s;
    let cur = 0;
    for (let i = 0; i < total; i++) {
      const iso = addDays(b.start, i);
      if (iso > todayIso) break;
      const day = buildDay(iso);
      const done = getDone(iso) || {};
      const skips = (getSkips && getSkips(iso)) || {};
      const isPast = iso < todayIso;
      for (const blk of day.blocks) {
        if (!blk.doable || skips[blk.id]) continue;
        if (done[blk.id]) { s.sessDone++; s.sessDue++; }
        else if (isPast) s.sessDue++;
      }
      const r = day.run;
      if (!r || skips[r.id]) continue;
      if (done[r.id]) {
        s.runsDone++; s.runsDue++;
        s.kmDone += r.run.km; s.kmDue += r.run.km;
        s.weekKmDone[day.week] = (s.weekKmDone[day.week] || 0) + r.run.km;
        cur++;
        if (cur > s.bestStreak) s.bestStreak = cur;
      } else if (isPast) {
        s.runsDue++; s.kmDue += r.run.km;
        cur = 0;
      }
    }
    s.streak = cur;
    return s;
  }

  /* ==================================================================
     .ics export — every doable training block (run / gym / xt) from
     fromISO to the end of the last block, as calendar events with a
     15-minute alert. Floating local times (wall-clock — right for one
     person in one timezone, DST-proof). UIDs are stable per date+block
     so re-importing updates events in place instead of duplicating.
     ================================================================== */
  function icsEscape(s) {
    return String(s)
      .replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function utf8Len(ch) {
    const cp = ch.codePointAt(0);
    return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  /* RFC 5545 folding: lines ≤ 75 octets, continuations start with a space.
     Counted in UTF-8 bytes — em-dashes and × are multi-byte. */
  function icsFold(line) {
    const out = [];
    let cur = '', bytes = 0;
    for (const ch of line) {
      const l = utf8Len(ch);
      if (bytes + l > 74) { out.push(cur); cur = ' '; bytes = 1; }
      cur += ch;
      bytes += l;
    }
    out.push(cur);
    return out.join('\r\n');
  }

  function buildICS(fromISO) {
    const first = PLAN.blocks[0];
    const last = PLAN.blocks[PLAN.blocks.length - 1];
    const start = fromISO < first.start ? first.start : fromISO;
    const endISO = addDays(last.start, last.weeks * 7 - 1);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Week OS//Training//EN',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:Week OS training',
    ];
    for (let iso = start; iso <= endISO; iso = addDays(iso, 1)) {
      const day = buildDay(iso);
      for (const b of day.blocks) {
        if (!b.doable || (b.cat !== 'run' && b.cat !== 'gym' && b.cat !== 'xt')) continue;
        const d = iso.replace(/-/g, '');
        const km = b.run && (b.run.km === Math.round(b.run.km) ? b.run.km : b.run.km.toFixed(1));
        const summary = b.run && !/\d\s*km/i.test(b.title) ? b.title + ' — ' + km + ' km' : b.title;
        let desc = b.detail || '';
        if (b.plan) desc += (desc ? '\n' : '') + b.plan.map((p) => p.ex + ' ' + p.sets).join('\n');
        lines.push(
          'BEGIN:VEVENT',
          icsFold('UID:' + iso + '-' + b.id + '@week-os'),
          'DTSTAMP:' + stamp,
          'DTSTART:' + d + 'T' + b.start.replace(':', '') + '00',
          'DTEND:' + d + 'T' + b.end.replace(':', '') + '00',
          icsFold('SUMMARY:' + icsEscape(summary))
        );
        if (desc) lines.push(icsFold('DESCRIPTION:' + icsEscape(desc)));
        lines.push(
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          icsFold('DESCRIPTION:' + icsEscape(b.title)),
          'TRIGGER:-PT15M',
          'END:VALARM',
          'END:VEVENT'
        );
      }
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  /* ---- Pro 4 odometer (§11): planned outings vs the ≈50 km cap ---- */
  function pro4Status(getDone, todayIso) {
    const b = PLAN.blocks[0];
    const out = { cap: PLAN.pro4Cap, used: 0, toCome: 0, optional: 0, outings: [] };
    for (const o of PLAN.pro4Outings) {
      const iso = addDays(b.start, (o.wk - 1) * 7 + o.di);
      const day = buildDay(iso);
      const done = !!(day.run && (getDone(iso) || {})[day.run.id]);
      out.outings.push({ wk: o.wk, km: o.km, label: o.label, optional: !!o.optional, iso, done });
      if (done) out.used += o.km;
      else if (iso >= todayIso) {
        if (o.optional) out.optional += o.km;
        else out.toCome += o.km;
      }
      /* past + unticked = outing missed; it costs no bounce */
    }
    return out;
  }

  /* ---- every planned run in block one, with its outcome ---- */
  function runLog(getDone, getSkips, todayIso) {
    const b = PLAN.blocks[0];
    const log = [];
    for (let i = 0; i < b.weeks * 7; i++) {
      const iso = addDays(b.start, i);
      const day = buildDay(iso);
      if (!day.run) continue;
      const done = (getDone(iso) || {})[day.run.id];
      const skipped = getSkips && (getSkips(iso) || {})[day.run.id];
      const state = done ? 'done'
        : skipped ? 'skipped'
        : iso < todayIso ? 'missed'
        : iso === todayIso ? 'today' : 'future';
      log.push({ iso, wk: day.week, phase: day.phase, state, km: day.run.run.km });
    }
    return log;
  }

  /* Run km banked vs planned across the 7 days from anchor (any block). */
  /* What a date actually banked, run by run (v5.10.2). The day's own run
     counts unless it was moved away; a run moved onto the day (the app's
     "Move to…", passed in as `moves`) counts there instead, so a moved run
     is banked once, on the day it was done. A saved log is the record of
     the day's first run (its distance, or the planned one for a log saved
     without a distance); otherwise a tick banks a run's planned km. A log
     on a day with no run at all is an unplanned run. `moves` is optional:
     { out: own run moved away, in: [{ id, km, title, run }] }. */
  function recordedRuns(day, done, log, moves) {
    const tick = done || {};
    const own = day.run && !(moves && moves.out) ? day.run : null;
    const list = [];
    if (own) list.push({ id: own.id, km: own.run.km, title: own.title, run: own.run, moved: false });
    ((moves && moves.in) || []).forEach((m) => list.push({ id: m.id, km: m.km, title: m.title || '', run: m.run || null, moved: true, fromIso: m.fromIso || null }));
    const logged = !!(log && Number.isFinite(log.sec) && log.sec > 0 && ((Number.isFinite(log.km) && log.km > 0) || log.km == null));
    const logKm = logged && Number.isFinite(log.km) && log.km > 0 ? log.km : null;
    list.forEach((r, i) => {
      if (i === 0 && logged) { r.recorded = logKm != null ? logKm : r.km; r.logged = true; }
      else r.recorded = tick[r.id] ? r.km : 0;
    });
    if (!list.length && logKm != null) list.push({ id: null, km: 0, title: '', run: null, extra: true, logged: true, recorded: logKm });
    return list;
  }
  function recordedKm(day, done, log, moves) {
    return recordedRuns(day, done, log, moves).reduce((n, r) => n + r.recorded, 0);
  }
  function weekKm(getDone, anchorIso, getLog, getMoves) {
    const out = { done: 0, planned: 0 };
    for (let i = 0; i < 7; i++) {
      const iso = addDays(anchorIso, i);
      const day = buildDay(iso);
      if (day.run) out.planned += day.run.run.km;
      out.done += recordedKm(day, getDone(iso), getLog && getLog(iso), getMoves && getMoves(iso, day));
    }
    return out;
  }

  /* ---- the real sky (v4.75) — pure, offline ----
     Sunrise, sunset and civil twilight by the sunrise equation (the
     "Almanac for Computers" method, good to a couple of minutes), and the
     moon's phase as the fraction of the synodic month since a known new
     moon (6 Jan 2000, 18:14 UTC). Minutes are local to offsetMin. */
  function sunEvent(iso, lat, lon, offsetMin, zenith, rising) {
    const [y, m, d] = iso.split('-').map(Number);
    const N = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
    const rad = Math.PI / 180, lngHour = lon / 15;
    const t = N + ((rising ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
    RA = ((RA % 360) + 360) % 360;
    RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
    const sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(zenith * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
    if (cosH > 1 || cosH < -1) return null;
    const H = (rising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15;
    const T = H + RA - 0.06571 * t - 6.622;
    const UT = ((T - lngHour) % 24 + 24) % 24;
    return Math.round((UT * 60 + offsetMin + 1440) % 1440);
  }
  function sunTimes(iso, lat, lon, offsetMin) {
    const ev = (z, r) => sunEvent(iso, lat, lon, offsetMin, z, r);
    return { dawn: ev(96, true), rise: ev(90.833, true), set: ev(90.833, false), dusk: ev(96, false) };
  }
  function moonPhase(iso) {
    const t = Date.parse(iso + 'T12:00:00Z'), ref = Date.UTC(2000, 0, 6, 18, 14);
    const p = ((((t - ref) / 864e5) / 29.530588853) % 1 + 1) % 1;
    return { phase: p, lit: (1 - Math.cos(2 * Math.PI * p)) / 2, waxing: p < 0.5 };
  }
  /* Where the sky is drawn from on a date: the plan's generic home, or the
     race city for the days spent there, with its own UTC offset. */
  function skyPlace(iso) {
    const s = PLAN.sky;
    if (!s) return null;
    const away = (s.away || []).find((a) => iso >= a.from && iso <= a.to);
    if (away) return { lat: away.lat, lon: away.lon, offsetMin: away.utcOffsetMin, away: true, name: away.name || '' };
    const [y, m, d] = iso.split('-').map(Number);
    return { lat: s.home.lat, lon: s.home.lon, offsetMin: -new Date(y, m - 1, d, 12).getTimezoneOffset(), away: false };
  }
  /* The light at a minute (v4.76): 'day' between sunrise and sunset,
     'twi' in civil twilight either side, 'night' otherwise — and as a
     level, 0 at night rising through the twilight to 1 forty minutes
     after sunrise, and back down again through the evening. */
  function lightAt(st, m) {
    if (!st || st.rise == null || st.set == null) return 'day';
    const dawn = st.dawn != null ? st.dawn : st.rise, dusk = st.dusk != null ? st.dusk : st.set;
    if (m >= st.rise && m < st.set) return 'day';
    return (m >= dawn && m < st.rise) || (m >= st.set && m < dusk) ? 'twi' : 'night';
  }
  function lightLevel(st, m) {
    if (!st || st.rise == null || st.set == null) return 1;
    const dawn = st.dawn != null ? st.dawn : st.rise - 40, dusk = st.dusk != null ? st.dusk : st.set + 40;
    const ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
    if (m < (st.rise + st.set) / 2) return m < st.rise ? 0.5 * ramp(m, dawn, st.rise) : 0.5 + 0.5 * ramp(m, st.rise, st.rise + 40);
    return m > st.set ? 0.5 * (1 - ramp(m, st.set, dusk)) : 0.5 + 0.5 * (1 - ramp(m, st.set - 40, st.set));
  }
  /* Whether the moon is up, roughly: it crosses the meridian about
     phase × 24 h after noon, and stays up for a semi-arc set by its
     declination (its ecliptic longitude is the sun's plus the phase).
     Good to half an hour or so — enough to draw it, never to time by. */
  /* The sun's height above the horizon, in degrees, at a local minute:
     declination from the day of the year, hour angle from solar noon (the
     midpoint of sunrise and sunset), levelled so it reads 0 exactly at the
     almanac's sunrise and sunset. Good to a degree or so — it draws the
     sun's path, it does not navigate by it. */
  function sunAltitude(iso, lat, st, m) {
    if (!st || st.rise == null || st.set == null) return null;
    const [y, mo, d] = iso.split('-').map(Number);
    const N = Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
    const rad = Math.PI / 180, noon = (st.rise + st.set) / 2;
    const dec = -23.44 * Math.cos((2 * Math.PI / 365) * (N + 10)) * rad;
    const raw = (t) => Math.asin(Math.sin(lat * rad) * Math.sin(dec) +
      Math.cos(lat * rad) * Math.cos(dec) * Math.cos(((t - noon) / 4) * rad)) / rad;
    return raw(m) - raw(st.rise);
  }
  /* The sun's ecliptic longitude in degrees (0 = the first point of
     Aries) at an hour UT on a date (noon if none), from the low-precision
     almanac formula — good to a hundredth of a degree, so the day the sun
     enters a sign comes out right (v5.10: the Kalendar's zodiac band). */
  function sunLongitude(iso, hourUT) {
    const n = (Date.parse(iso + 'T00:00:00Z') + (hourUT == null ? 12 : hourUT) * 36e5 - Date.UTC(2000, 0, 1, 12)) / 864e5, rad = Math.PI / 180;
    const L = 280.460 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * rad;
    return (((L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) % 360) + 360) % 360;
  }
  function moonArc(iso, place) {
    const mp = moonPhase(iso), rad = Math.PI / 180;
    const n = (Date.parse(iso + 'T12:00:00Z') - Date.UTC(2000, 0, 1, 12)) / 864e5;
    const dec = Math.asin(0.3978 * Math.sin((280.46 + 0.9856474 * n + mp.phase * 360) * rad));
    const cosH = -Math.tan(place.lat * rad) * Math.tan(dec);
    const semi = cosH <= -1 ? 720 : cosH >= 1 ? 0 : (Math.acos(cosH) / rad) * 4;
    const transit = ((720 + mp.phase * 1440 + (place.offsetMin - place.lon * 4)) % 1440 + 1440) % 1440;
    return { transit: Math.round(transit), semi: Math.round(semi),
      rise: Math.round(((transit - semi) % 1440 + 1440) % 1440), set: Math.round((transit + semi) % 1440) };
  }
  function moonUp(iso, m, place) {
    const arc = moonArc(iso, place);
    return Math.abs(((((m - arc.transit) % 1440) + 1440 + 720) % 1440) - 720) < arc.semi;
  }
  /* A run against the sky (v4.76): the sun event that matters (sunrise for
     a morning run, sunset otherwise) and where the run sits against it —
     the kilometre the sun comes up in, or the one it goes dark in. */
  function runSky(iso, startMin, endMin, km) {
    const place = skyPlace(iso);
    if (!place) return null;
    const st = sunTimes(iso, place.lat, place.lon, place.offsetMin);
    if (st.rise == null || st.set == null) return null;
    const dawn = st.dawn != null ? st.dawn : st.rise, dusk = st.dusk != null ? st.dusk : st.set;
    const morning = startMin < (st.rise + st.set) / 2;
    const perKm = km > 0 && endMin > startMin ? (endMin - startMin) / km : null;
    const kmAt = (m) => perKm ? Math.min(Math.ceil(km), Math.max(1, Math.ceil((m - startMin) / perKm))) : null;
    let state;
    if (morning) state = endMin <= dawn ? 'dark' : startMin >= st.rise ? 'light' : 'dawn';
    else state = startMin >= dusk ? 'dark' : endMin <= st.set ? 'light' : 'dusk';
    return {
      place, st, morning, state,
      event: morning ? st.rise : st.set,
      startLight: lightAt(st, startMin), endLight: lightAt(st, endMin),
      lightKm: morning && state === 'dawn' && endMin > st.rise ? kmAt(st.rise) : null,
      darkKm: !morning && state === 'dusk' && endMin > dusk ? kmAt(dusk) : null,
      margin: morning ? startMin - st.rise : st.set - endMin,
    };
  }

  return {
    buildDay, resolveBlock, weekNumber, dayIndex, distancesForWeek,
    weekRow, weekDates, raceCountdown, adherence, weekKm, recordedKm, recordedRuns, buildICS,
    pro4Status, runLog, easyBand, ef, paceOf, nextKeyEvent,
    fmtPaceSec, parsePace, runClass, logEstimate, seasonShape, trainingJourney, logVerdict, adjustPace,
    hrZones, zoneOf, decoupling, decoupleVerdict, trendPct, bandPlace, carbRate,
    liftDay, liftHistory, lastLift, withLift, strengthJourney, plannedShare, validBody, bmrOf, energyTarget, macroTargets, validEaten,
    isMpSession, mpSegmentKm, mpTailKm, mpBlockSpec, repSpec, repReading, raceSplits, raceEquivalents, maxSeen, efRecent, mpShape, mpStep, mpEarned, raceAnchor, setRaceHalf, racePlan, raceClock, sunTimes, moonPhase, skyPlace, lightAt, lightLevel, sunAltitude, sunLongitude, moonArc, moonUp, runSky, mpVerdict, easyPartEf,
    parseLocalDate, toISO, addDays, daysBetween, parseHM, fmtHM,
  };
});
