/* ==========================================================================
   Week OS — js/app.js
   Rendering + interaction only. All routine content comes from PLAN via
   DayBuilder; this file contains zero plan content.
   ========================================================================== */
(function () {
  'use strict';

  const APP_VERSION = '5.25.0';
  const DB = window.DayBuilder;

  const CAT_VAR = {
    run: 'var(--cat-run)', xt: 'var(--cat-xt)', gym: 'var(--cat-gym)',
    study: 'var(--cat-study)', german: 'var(--cat-german)', work: 'var(--cat-work)',
    meal: 'var(--cat-meal)', free: 'var(--cat-free)', reading: 'var(--cat-reading)',
    routine: 'var(--cat-routine)',
  };
  const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const DAY_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* Home-screen shortcuts land on a view directly (manifest `shortcuts`,
     ?view=week|plan|ref). Anything else falls through to today. */
  function startView() {
    const m = /[?&]view=(week|plan|ref)\b/.exec(location.search || '');
    return m ? m[1] : 'today';
  }

  /* ---- state ---- */
  const state = {
    view: startView(),
    dateISO: todayISO(),
    weekAnchor: null,          // Monday ISO shown in week view
    expanded: null,            // block id with actions open
    wtEdit: null,              // { block, ex } — weight input open on that row
    runLogEdit: null,          // ISO date with the run-log form open
    runLogDraft: null,         // { paceSec, hr, bounds } while the steppers are open
    hrEdit: false, hrDraft: null,  // resting/max HR steppers on Reference
    movePick: null,            // block id with the move-to-day picker open
    rhrDraft: null,            // morning resting HR being entered on the hero
    stravaMsg: '',             // Reference → Strava: the last thing that happened
    stravaCode: null,          // a code from Strava this copy cannot finish with
    stravaScope: null,
    journeyTab: 'run',         // Plan → the journey's half: 'run' | 'strength' (v5.14)
    fuelEdit: false, fuelDraft: null,  // Reference → Daily fuel: the body form (v5.15)
    eatEdit: null, eatDraft: null,     // Today's fuel: the day's totals form, by date (v5.16)
    moment: null,                      // the banked moment being drawn on the journey (v5.18)
  };
  let nowKey = '';             // today's current|next block ids — minute tick
                               // re-renders only when this changes
  let lastViewKey = '';        // view identity — fade only on real navigation

  function fmtLeft(mins) {
    if (mins >= 60) return Math.floor(mins / 60) + 'h ' + String(mins % 60).padStart(2, '0') + 'm left';
    return mins + ' min left';
  }
  function fmtIn(mins) {
    if (mins >= 60) return 'in ' + Math.floor(mins / 60) + 'h ' + String(mins % 60).padStart(2, '0') + 'm';
    return 'in ' + mins + ' min';
  }
  function fmtGap(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return (h ? h + 'h' + (m ? ' ' + m + 'm' : '') : m + 'm') + ' open';
  }

  /* Minutes after a run's window closes before the hero stops calling it
     scheduled and asks whether it happened. */
  const MISSED_GRACE_MIN = 60;
  function todayISO() { return DB.toISO(new Date()); }
  function nowMin() { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function mondayOf(iso) { return DB.addDays(iso, -DB.dayIndex(iso)); }

  /* ---- storage (localStorage, keyed per ISO date) ---- */
  function readJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(fallback)) return Array.isArray(v) ? v : fallback;
      return v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
    } catch (e) { return fallback; }
  }
  /* A save the phone refuses must not look like a tap that did nothing:
     the tick would vanish on the next render with no word why (v5.10.2). */
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { storageRefused(); return false; }
  }
  let storeWarned = false;
  function storageRefused() {
    if (storeWarned || !document.body) return;
    storeWarned = true;
    const n = document.createElement('div');
    n.className = 'store-warn';
    n.setAttribute('role', 'alert');
    n.textContent = 'This phone refused to save that. Free some storage, then try again.';
    document.body.appendChild(n);
    setTimeout(() => { n.remove(); storeWarned = false; }, 7000);
  }
  const doneKey = (iso) => 'done-' + iso;
  const ovrKey = (iso) => 'ovr-' + iso;
  const moveKey = (iso) => 'movein-' + iso;
  const getDone = (iso) => readJSON(doneKey(iso), {});
  const getMoveIn = (iso) => readJSON(moveKey(iso), []);
  function getOvr(iso) {
    const o = readJSON(ovrKey(iso), {});
    if (!o.skip || typeof o.skip !== 'object') o.skip = {};
    if (!o.moved || typeof o.moved !== 'object') o.moved = {};
    if (!o.legs || typeof o.legs !== 'object' || Array.isArray(o.legs)) o.legs = {};
    return o;
  }

  function toggleDone(iso, id) {
    const d = getDone(iso);
    if (d[id]) delete d[id]; else d[id] = true;
    writeJSON(doneKey(iso), d);
  }
  function setSkip(iso, id, on) {
    const o = getOvr(iso);
    if (on) o.skip[id] = true; else delete o.skip[id];
    writeJSON(ovrKey(iso), o);
  }
  /* A move records its target date in ovr-ISO.moved[id]. Moves made before
     v4.58 stored `true` and always meant tomorrow, so that still reads as
     tomorrow: no migration, no change to the storage keys. */
  function movedTarget(iso, o, id) {
    const t = o.moved[id];
    return typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : DB.addDays(iso, 1);
  }
  function moveBlock(iso, block, target) {
    const o = getOvr(iso);
    if (o.moved[block.id]) undoMove(iso, block.id);
    const fresh = getOvr(iso);
    fresh.moved[block.id] = target;
    writeJSON(ovrKey(iso), fresh);
    const list = getMoveIn(target).filter((m) => !(m.srcId === block.id && m.fromIso === iso));
    list.push({ id: 'mv-' + iso + '-' + block.id, srcId: block.id, fromIso: iso, title: block.title, detail: block.detail, plan: block.plan || null, cat: block.cat,
      run: block.run || null, table: block.table || null, start: block.start || null, end: block.end || null });
    writeJSON(moveKey(target), list);
  }
  /* A run moved onto a day with no planned run takes that day's hero, so the
     day reads as a run day rather than "No run". Built only from the moved
     item's own facts; items moved before v4.66 carry no run facts and stay
     timeline cards. */
  function movedInRun(iso) {
    const m = getMoveIn(iso).find((x) => x.cat === 'run' && x.run && x.run.km > 0 && x.start && x.end);
    if (!m) return null;
    return { id: m.id, title: m.title, detail: m.detail || '', cat: 'run', doable: true, run: m.run, table: m.table || null,
      start: m.start, end: m.end, startMin: DB.parseHM(m.start), endMin: DB.parseHM(m.end), movedFrom: m.fromIso };
  }
  function undoMove(iso, id) {
    const o = getOvr(iso);
    const target = movedTarget(iso, o, id);
    delete o.moved[id];
    writeJSON(ovrKey(iso), o);
    writeJSON(moveKey(target), getMoveIn(target).filter((m) => !(m.srcId === id && m.fromIso === iso)));
  }
  /* The day's run moves, for the banked-km rule (DB.recordedRuns, v5.10.2):
     whether its own run was moved away, and the runs moved onto it. Every
     total in the app goes through these, so a moved run is banked once, on
     the day it was done, in every view. */
  function runMoves(iso, day) {
    const d = day || DB.buildDay(iso), o = getOvr(iso);
    return { out: !!(d.run && o.moved[d.run.id]),
      in: getMoveIn(iso).filter((m) => m.cat === 'run' && m.run && m.run.km > 0)
        .map((m) => ({ id: m.id, km: m.run.km, title: m.title, run: m.run, fromIso: m.fromIso })) };
  }
  /* Only what has happened is banked: a tick or log dated after today (a
     restore from a phone whose clock ran ahead, the trip home turning the
     clock back) counts nowhere until its day comes — the rule the journey
     already kept, now kept by every total so the views agree (v5.11.1). */
  const bankedDone = (iso) => (iso > todayISO() ? {} : getDone(iso));
  const bankedLog = (iso) => (iso > todayISO() ? null : getRunLogEntry(iso));
  function recordedRunsOn(iso, day) {
    const d = day || DB.buildDay(iso);
    return DB.recordedRuns(d, bankedDone(iso), bankedLog(iso), runMoves(iso, d));
  }
  const recordedOn = (iso, day) => recordedRunsOn(iso, day).reduce((n, r) => n + r.recorded, 0);
  /* what became of a date's planned run, wherever it was done */
  function plannedRunRecorded(iso, day) {
    const d = day || DB.buildDay(iso);
    if (!d.run) return 0;
    const o = getOvr(iso);
    const at = o.moved[d.run.id] ? movedTarget(iso, o, d.run.id) : iso;
    const id = at === iso ? d.run.id : 'mv-' + iso + '-' + d.run.id;
    const e = recordedRunsOn(at).find((r) => r.id === id);
    return e ? e.recorded : 0;
  }
  /* Leg work that lands too close to the long run is dropped, not moved
     with the session (PLAN.moveRules). Only inside the marathon block, where
     there is a Sunday long run to protect. */
  function legDropFor(block, targetIso) {
    const r = PLAN.moveRules;
    if (!r || block.cat !== 'gym' || !block.plan) return false;
    const day = DB.buildDay(targetIso);
    if (day.blockId !== 'marathon' || day.dayIndex < r.legDropFromDay) return false;
    const re = new RegExp(r.legPattern, 'i');
    return block.plan.some((p) => re.test(p.ex));
  }
  /* The three-tier leg rule (PLAN.legDose, §6): which tiers a session can
     take, the one chosen for this date, and the exercise list it leaves.
     'half' takes each leg movement to one set; 'skip' drops them. */
  function legTiers(block) {
    const r = PLAN.moveRules, d = PLAN.legDose;
    if (!r || !d || block.cat !== 'gym' || !block.plan) return [];
    const re = new RegExp(r.legPattern, 'i');
    const legs = block.plan.filter((p) => re.test(p.ex));
    if (!legs.length) return [];
    const halvable = legs.some((p) => { const m = String(p.sets).match(/^(\d+)\s*×/); return m && +m[1] > 1; });
    return d.tiers.filter((t) => t.id !== 'half' || halvable);
  }
  function legDose(iso, block) {
    const v = getOvr(iso).legs[block.id];
    return legTiers(block).some((t) => t.id === v) ? v : 'full';
  }
  function setLegDose(iso, id, v) {
    const o = getOvr(iso);
    if (v === 'full') delete o.legs[id]; else o.legs[id] = v;
    writeJSON(ovrKey(iso), o);
  }
  function dosedPlan(iso, block) {
    const dose = legDose(iso, block);
    if (dose === 'full') return block.plan.map((p) => Object.assign({}, p));
    const re = new RegExp(PLAN.moveRules.legPattern, 'i');
    return block.plan.map((p) => {
      if (!re.test(p.ex)) return Object.assign({}, p);
      if (dose === 'skip') return Object.assign({}, p, { off: true });
      return Object.assign({}, p, { sets: String(p.sets).replace(/^\d+\s*×/, '1 ×'), halved: true });
    });
  }

  /* The other six days of this block's Monday–Sunday week, each with what
     is already there of the same kind, so a move shows its clash first. */
  function moveTargets(iso, block) {
    const monday = mondayOf(iso), out = [];
    for (let i = 0; i < 7; i++) {
      const d = DB.addDays(monday, i);
      if (d === iso) continue;
      const day = DB.buildDay(d), ovr = getOvr(d);
      const head = (t) => String(t).replace(/ +[—·(].*$/, '').trim();
      const same = day.blocks.filter((x) => x.doable && x.cat === block.cat && !ovr.skip[x.id] && !ovr.moved[x.id]).map((x) => head(x.title))
        .concat(getMoveIn(d).filter((m) => m.cat === block.cat && m.srcId !== block.id).map((m) => head(m.title)));
      out.push({ iso: d, label: DAY_SHORT[i].charAt(0) + DAY_SHORT[i].slice(1).toLowerCase() + ' ' + Number(d.slice(8)),
        clash: same.length ? 'has ' + same.join(' + ') : '', legDrop: legDropFor(block, d) });
    }
    return out;
  }
  function returnMoved(iso, movedId) {
    const item = getMoveIn(iso).find((m) => m.id === movedId);
    if (item) undoMove(item.fromIso, item.srcId);
  }

  /* ---- gym weight memory: the +2.5 kg rule needs to know last week ---- */
  function exKey(ex) {
    return 'wt-' + String(ex).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  /* Since v5.14 a lift keeps one history per session (DB.lastLift): the
     row on Monday and the row on Saturday are two loads, so Saturday's box
     no longer opens on Monday's weight. s is the weekday of the session —
     the planned day, when it was moved — and nothing is trimmed. */
  const lastWeight = (key, s, upto) => DB.lastLift(readJSON(key, []), s, upto);
  function saveWeight(key, iso, kg, s) {
    writeJSON(key, DB.withLift(readJSON(key, []), iso, kg, s));
  }
  /* the weekday a gym session belongs to: its own, or the one it moved from */
  const liftDayOf = (iso, moved) => DB.dayIndex(moved && moved.fromIso ? moved.fromIso : iso);
  function fmtKg(kg) {
    return (kg === Math.round(kg) ? kg : kg.toFixed(1)) + 'kg';
  }

  /* ---- id migration: v2.6 moved tick ids from 'b{i}-{title-slug}' to
     't{HHMM}-{cat}' so plan amendments stop orphaning history. Remaps
     every stored entry once (and again after restoring an old backup —
     it's idempotent: already-new ids pass through untouched). ---- */
  function migrateIds() {
    const legacySlug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
    const maps = {};
    const mapFor = (iso) => {
      if (!maps[iso]) {
        const m = {};
        DB.buildDay(iso).blocks.forEach((b, i) => { m['b' + i + '-' + legacySlug(b.title)] = b.id; });
        maps[iso] = m;
      }
      return maps[iso];
    };
    const remapId = (id) => {
      const mv = id.match(/^mv-(\d{4}-\d{2}-\d{2})-(.+)$/);   // ticks on moved-in blocks
      if (mv) return 'mv-' + mv[1] + '-' + (mapFor(mv[1])[mv[2]] || mv[2]);
      return id;
    };
    const remapObj = (obj, m) => {
      const out = {};
      for (const k of Object.keys(obj)) out[m[remapId(k)] || remapId(k)] = obj[k];
      return out;
    };
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    for (const k of keys) {
      const m = k.match(/^(done|ovr|movein)-(\d{4}-\d{2}-\d{2})$/);
      if (!m) continue;
      try {
        if (m[1] === 'done') {
          writeJSON(k, remapObj(getDone(m[2]), mapFor(m[2])));
        } else if (m[1] === 'ovr') {
          const o = getOvr(m[2]);
          o.skip = remapObj(o.skip, mapFor(m[2]));
          o.moved = remapObj(o.moved, mapFor(m[2]));
          writeJSON(k, o);
        } else {
          const list = getMoveIn(m[2]);
          list.forEach((it) => {
            if (!it || !it.fromIso || !it.srcId) return;
            const nid = mapFor(it.fromIso)[it.srcId];
            if (nid) { it.srcId = nid; it.id = 'mv-' + it.fromIso + '-' + nid; }
          });
          writeJSON(k, list);
        }
      } catch (e) { /* leave that entry as it was */ }
    }
  }
  try {
    if (localStorage.getItem('schema-v') !== '2') {
      migrateIds();
      localStorage.setItem('schema-v', '2');
    }
  } catch (e) { /* storage blocked — nothing to migrate */ }

  /* ---- illness mode: rule 5, one tap instead of N ---- */
  function skipRunDays(fromIso, days) {
    for (let i = 0; i < days; i++) {
      const d = DB.addDays(fromIso, i);
      const day = DB.buildDay(d);
      if (day.run) setSkip(d, day.run.id, true);
    }
  }

  /* ---- tiny html helpers ---- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  /* a separator stays with the word before it, so a wrapped title never
     opens its second line on a bare "·" or "—" (v4.96) */
  function glue(html) {
    return String(html).replace(/ ([·—]) /g, '\u00a0$1 ')
      .replace(/(\d) (min|km|s|h|bpm)\b/g, '$1\u00a0$2')      // 5×3 min, 22 km: a number keeps its unit
      .replace(/ @ /g, ' @\u00a0');                           // @ MP, @ threshold: the mark keeps its object
  }
  function tt(s) { return glue(esc(s)); }
  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function fmtDate(iso) {
    const d = DB.parseLocalDate(iso);
    return DAY_NAMES[DB.dayIndex(iso)] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  /* Zone NAMES are prescription and live in the plan file; the bpm behind
     them are personal health data and live only on this phone (§4.10). So
     the data says "Z4" and the renderer fills in "Z4 169–184" at paint
     time — the numbers are everywhere in the app and nowhere in the repo.
     Any future plan text mentioning a zone gets this for free. */
  function withZones(text) {
    const hr = readJSON('hr', null);
    if (!hr || !hr.rest || !hr.max) return String(text);
    const zs = DB.hrZones(hr.rest, hr.max);
    if (!zs) return String(text);
    /* the range once per text: "Z3 (154–169) … Z3 … Z3", not three times (v5.20) */
    const seen = {};
    return String(text).replace(/\bZ([1-5])\b/g, (m0, n) => {
      const z = zs[Number(n) - 1];
      if (!z || seen[n]) return m0;
      seen[n] = true;
      /* a zone and its range never break apart ("Z3 (154– / 169)") (v5.0.7) */
      return 'Z' + n + '\u00a0(' + z.lo + '\u2060–\u2060' + z.hi + ')';
    });
  }

  function fmtShort(iso) {
    const d = DB.parseLocalDate(iso);
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }

  /* ================= header ================= */
  const PHASE_TONE = { base: 'var(--phase-base)', build: 'var(--phase-build)', taper: 'var(--phase-taper)' };
  function renderHeader() {
    const iso = todayISO();
    const day = DB.buildDay(iso);
    /* the whole app takes on the current phase's colour (§3 tokens) */
    document.documentElement.style.setProperty('--phase-accent', PHASE_TONE[day.phase] || 'var(--accent)');
    document.body.dataset.phase = day.phase || 'none';
    const wkEl = document.getElementById('hdr-week');
    if (day.blockId === 'marathon') {
      wkEl.innerHTML = 'WK <span class="ph-' + esc(day.phase) + '">' + day.week + '/30</span>';
    } else if (day.blockId === 'recovery') {
      wkEl.textContent = 'RECOVERY W' + day.week;
    } else {
      wkEl.textContent = 'STANDING WEEK';
    }
    const cd = DB.raceCountdown(iso);
    const cdEl = document.getElementById('hdr-count');
    if (cd.past) {
      cdEl.innerHTML = '<b>DONE</b> ' + PLAN.race.date.slice(0, 4) + '<small>marathoner</small>';
    } else if (cd.days === 0) {
      cdEl.innerHTML = '<b>RACE DAY</b><small>gun ' + esc(PLAN.race.gun) + '</small>';
    } else if (cd.weeks === 0) {
      cdEl.innerHTML = '<b>' + cd.rem + ' DAY' + (cd.rem === 1 ? '' : 'S') + '</b><small>to the gun</small>';
    } else {
      cdEl.innerHTML = '<b>' + cd.weeks + 'w ' + cd.rem + 'd</b><small>to the gun</small>';
    }
  }

  /* ================= today (day) view ================= */
  function renderToday() {
    const iso = state.dateISO;
    const real = todayISO();
    const isToday = iso === real;
    const day = DB.buildDay(iso);
    const done = getDone(iso);
    const ovr = getOvr(iso);
    const movedIn = getMoveIn(iso);
    const just = state.justTicked;         // animate only the block just ticked
    state.justTicked = null;
    const view = document.getElementById('view');
    view.innerHTML = '';

    if (!isToday) {
      const back = el('<button class="notday">Viewing <b>' + esc(fmtDate(iso)) + '</b> · back to today</button>');
      back.addEventListener('click', () => { state.dateISO = real; render(); });
      view.appendChild(back);
    }

    /* -- day header -- */
    const chips = [];
    if (day.phase) chips.push('<span class="chip ' + esc(day.phase) + '">' + esc(day.blockId === 'recovery' ? 'recovery' : day.phase) + '</span>');
    if (day.row && day.row.cutback) chips.push('<span class="chip mut">cutback</span>');
    if (day.row && day.row.key) chips.push('<span class="chip hot">key</span>');
    /* next decisive moment, always one glance away (§4.7 extended) */
    if (isToday) {
      const ev = DB.nextKeyEvent(iso);
      if (ev && ev.days > 0 && day.blockId === 'marathon') {
        chips.push('<span class="chip ev">' + esc(ev.label) + ' · ' + ev.days + 'd</span>');
      } else if (ev && ev.days === 0) {
        chips.push('<span class="chip hot">' + esc(ev.label) + ' — TODAY</span>');
      }
    }
    const weekBit = day.blockId === 'marathon' ? 'WK ' + day.week + ' · DAY ' + (day.dayIndex + 1) + '/7'
      : day.blockId === 'recovery' ? 'RECOVERY · WK ' + day.week : 'STANDING WEEK';
    /* The billboard: the countdown as a Top-10 numeral behind the date, and
       a stage light that follows the day's run (red only on a hard one, §3).
       Decorative: the top bar already carries the countdown for everyone. */
    const cd = day.blockId === 'marathon' ? DB.raceCountdown(iso) : null;
    const raceDay = cd && cd.days === 0 && day.run;
    /* One countdown (v5.11): the top bar carries it on every screen, so the
       giant numeral beside it only said the same thing twice. It stands on
       Today when the countdown becomes the subject — the four Advent weeks,
       over the wreath (v5.8), and race morning's 42.2. */
    const bb = !cd || cd.past || cd.days > 28 ? ''
      : '<span class="bb" aria-hidden="true"><span class="bb-num">' + (raceDay ? esc(String(day.run.run.km)) : cd.days) +
        '</span>' + wreathHTML(cd, iso) + '<span class="bb-cap">' + (raceDay ? 'KM · TODAY' : cd.days === 1 ? 'DAY TO THE GUN' : 'DAYS TO THE GUN') + '</span></span>';
    const light = day.run ? DB.runClass(day.run) : 'rest';
    const head = el(
      '<div class="day-head light-' + esc(light) + '">' + bb + '<div class="day-nav">' +
      '<button class="nav" data-d="-1" aria-label="Previous day">‹</button>' +
      '<h1>' + esc(fmtDate(iso)) + '</h1>' +
      '<button class="nav" data-d="1" aria-label="Next day">›</button></div>' +
      '<div class="sub"><span>' + weekBit + '</span>' + chips.join('') +
      '</div>' + (day.label ? '<p class="day-label">' + (day.week != null ? '<span>Week ' + day.week + '</span> ' : '') + esc(day.label) + '</p>' : '') + '</div>'
    );
    head.querySelectorAll('.nav').forEach((btn) => btn.addEventListener('click', () => {
      state.dateISO = DB.addDays(iso, Number(btn.getAttribute('data-d')));
      state.expanded = null;
      render();
    }));
    view.appendChild(head);

    /* -- now / next (real today only) -- */
    if (isToday) view.appendChild(buildNowNext(day));

    /* -- run hero -- */
    const movedRun = day.run ? null : movedInRun(iso);
    /* The week sealed just now (v5.6): the moment a tick or a saved run
       completes the week, the wax seal is stamped onto the run card — once.
       The first render of a week only learns its state; it stamps nothing. */
    const sealAnchor = mondayOf(iso), sealedNow = weekSealed(sealAnchor);
    const stampNow = sealSeen[sealAnchor] === false && sealedNow;
    sealSeen[sealAnchor] = sealedNow;
    if (day.run || movedRun) {
      const hero = buildHero(movedRun ? { ...day, run: movedRun } : day, done, iso, just);
      if (stampNow) {
        hero.insertAdjacentHTML('beforeend', sealHTML(day.week).replace('<span class="seal"', '<span class="seal stamp"') +
          '<span class="sr" role="status">Week ' + day.week + ' sealed: every planned run happened.</span>');
      }
      view.appendChild(hero);
    } else {
      const restBlock = day.blocks.find((b) => /no run|rest/i.test(b.title));
      let nextRun = null;
      for (let offset = 1; offset <= 14 && !nextRun; offset++) {
        const nextDay = DB.buildDay(DB.addDays(iso, offset));
        if (nextDay.run) nextRun = nextDay;
      }
      const rest = el('<section class="resthero" aria-label="No run scheduled">' +
        '<span class="rest-wm" aria-hidden="true">REST</span>' +
        '<div class="rest-kicker"><span>OFF THE RUN</span>' + restMoonHTML(iso) + '</div>' +
        '<h2>No run.<br>Still on plan.</h2>' +
        (restBlock ? detailHTML(restBlock.title + (restBlock.detail ? ' · ' + restBlock.detail : ''), iso + '|rest', false) : '') +
        (nextRun ? '<button class="rest-next"><span><small>Next planned run · ' + esc(fmtShort(nextRun.iso)) + '</small>' +
          '<strong>' + esc(nextRun.run.title) + '</strong></span><span class="rest-distance">' +
          nextRun.run.run.km + '<small>km ↗</small></span></button>' :
          '<p class="rest-note">Your other activities are below.</p>') + '</section>');
      if (nextRun) rest.querySelector('.rest-next').addEventListener('click', () => {
        state.dateISO = nextRun.iso; state.expanded = null; render();
      });
      const recap = window.RunProgress.debrief(runLogHistory(), iso, todayISO());
      if (recap && state.runLogEdit !== iso) {
        const result = el('<section class="hero has-recap unplanned-recap" aria-label="Logged run"></section>');
        const planned = el('<details class="recap-plan"><summary>View rest-day plan</summary></details>');
        planned.appendChild(rest);
        result.append(buildRunRecap(day, iso, recap), planned, buildRunLogger(day, iso, true));
        view.appendChild(result);
      } else {
        view.appendChild(rest);
        if (iso <= todayISO()) view.appendChild(buildRunLogger(day, iso));
      }
    }

    const previously = buildPreviously(iso, day);
    if (previously) view.appendChild(previously);
    view.appendChild(buildFuelCard(iso, day));

    const feast = feastOn(iso);
    if (feast) view.appendChild(el('<p class="hodie"><span class="feast">Red-letter day · ' + esc(feast) + '</span></p>'));

    view.appendChild(el('<div class="timeline-head"><h2>Your day</h2>' +
      (day.blockId === 'marathon' ? weekRingHTML(iso) : '') + '</div>'));
    /* -- timeline -- (the clock follows it, v4.88) */
    const tl = el('<div class="tl"></div>');
    const nMin = nowMin();
    let nowPlaced = !isToday;

    /* A session moved in keeps the hours it had (v5.8.3): it takes its place
       in the day's order instead of heading the timeline with a "·" for a
       time. Moves saved before v4.66 carry no hours and still lead. */
    const movedCard = (m) => {
      const timed = !!(m.start && m.end);
      const sm = timed ? DB.parseHM(m.start) : -1, em = timed ? DB.parseHM(m.end) : -1;
      const card = buildCard({
        id: m.id, title: m.title, detail: m.detail, plan: m.plan || null, cat: m.cat, run: m.run || null,
        start: timed ? m.start : '·', end: timed ? m.end : '', doable: true,
      }, done, iso, { moved: m, just: just === m.id, slim: !!(movedRun && m.id === movedRun.id),
        past: isToday && timed && em <= nowMin(), current: isToday && timed && nowMin() >= sm && nowMin() < em });
      if (timed) card.dataset.m = sm;
      return { sm, card };
    };
    const movedQueue = movedIn.map(movedCard).sort((a, b) => a.sm - b.sm);
    while (movedQueue.length && movedQueue[0].sm < 0) tl.appendChild(movedQueue.shift().card);
    const flushMoved = (limit) => { while (movedQueue.length && movedQueue[0].sm < limit) tl.appendChild(movedQueue.shift().card); };

    /* The sun keeps its own hours in the timeline (v4.78): sunrise and
       sunset sit in their places among the day's rows, and the spine takes
       the real light — bright through the day, dim through the night. */
    const skyPl = DB.skyPlace(iso), skySt = skyPl ? DB.sunTimes(iso, skyPl.lat, skyPl.lon, skyPl.offsetMin) : null;
    const sunRows = skySt && skySt.rise != null && skySt.set != null
      ? [{ m: skySt.rise, kind: 'rise' }, { m: skySt.set, kind: 'set' }] : [];
    const flushSun = (limit) => {
      while (sunRows.length && sunRows[0].m < limit) {
        const r = sunRows.shift();
        tl.appendChild(el(sunRowHTML(r.kind, skySt, skyPl, r.m))); }
    };
    const nowRow = () => el('<div class="tl-now" data-m="' + nMin + '">NOW ' + DB.fmtHM(nMin) + '</div>');
    let prevEnd = null;
    for (const b of day.blocks) {
      if (prevEnd !== null && b.startMin - prevEnd >= 40) {
        flushSun(prevEnd + 1);
        tl.appendChild(el('<div class="tl-gap" data-m="' + prevEnd + '">' + fmtGap(b.startMin - prevEnd) + '</div>'));
      }
      prevEnd = b.endMin;
      if (!nowPlaced && nMin < b.startMin) {
        flushSun(nMin + 1);
        tl.appendChild(nowRow());
        nowPlaced = true;
      }
      flushSun(b.startMin);
      flushMoved(b.startMin + (b.quiet ? 0 : 1));
      const isCurrent = isToday && nMin >= b.startMin && nMin < b.endMin;

      const isPast = isToday && b.endMin <= nMin;
      if (b.quiet && !b.doable) {
        const q = el(
          '<div class="tl-quiet' + (isCurrent ? ' current' : '') + (isPast ? ' past' : '') + '" style="--cat:' + (CAT_VAR[b.cat] || CAT_VAR.routine) + '">' +
          '<span class="q-emb">' + emblemSVG(emblemKind(b)) + '</span>' +
          '<span class="t">' + b.start + '–' + b.end + '</span>' +
          '<div class="quiet-main">' + (b.detail ? '<details class="anchor-detail" data-disclosure="' + esc(iso + '|' + b.id) + '"' +
          (openDetails.has(iso + '|' + b.id) ? ' open' : '') + '><summary>' + tt(b.title) + '</summary>' +
          '<div class="detail-body">' + esc(withZones(b.detail)) + '</div></details>' : tt(b.title)) + '</div></div>'
        );
        q.dataset.m = b.startMin;
        tl.appendChild(q);
      } else {
        const card = buildCard(b, done, iso, { current: isCurrent, past: isPast, skipped: !!ovr.skip[b.id], moved: null, movedOut: !!ovr.moved[b.id], just: just === b.id,
          slim: !!(day.run && b.id === day.run.id) });
        card.dataset.m = b.startMin;
        tl.appendChild(card);
      }
      /* NOW falls inside the current block, so it follows that block's
         start rather than sitting above it as if it had not begun (v4.87) */
      if (isCurrent) {
        flushSun(nMin + 1);
        tl.appendChild(nowRow());
        nowPlaced = true;
      }
    }
    if (!nowPlaced) { flushMoved(nMin + 1); flushSun(nMin + 1); tl.appendChild(nowRow()); }
    flushMoved(Infinity);
    flushSun(Infinity);
    /* stagger index → cascading entrance (CSS, motion-gated) */
    Array.prototype.forEach.call(tl.children, (c, i) => c.style.setProperty('--i', i));
    view.appendChild(tl);
    view.appendChild(el(dayWheelHTML(day, done, iso, isToday, ovr)));
    const vineFresh = { first: true }, litSky = skySt && skySt.rise != null ? skySt : null;
    paintVine(tl, vineFresh, litSky);
    if (litSky) paintSpine(tl, litSky);
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (litSky) paintSpine(tl, litSky); paintVine(tl, vineFresh, litSky); }).observe(tl);

    /* weight input just opened — put the cursor in it */
    const wi = view.querySelector('.xw-in');
    if (wi) { wi.focus(); wi.select(); }
  }

  /* The growing border (v5.2, redrawn v5.9). A Book of Hours page carries
     a vine in its margin; here the vine IS the timeline's spine: one
     tapered pen stroke in the day's real light, cut cleanly round every
     emblem it passes, with ivy leaves on short stalks and tendrils in the
     gaps. A session done opens a heraldic rose on the stem in its own
     colour (two rows of petals, barbs between them, a seeded heart); one
     whose time passed unticked stays a closed bud in its calyx; a skipped
     one is a bare twig; one still to come is not drawn at all. When every
     session of the day is done the stem curls into a volute and ends in a
     white rose. A rose opens (once) at the moment its session is ticked —
     never on a re-render or a resize. Purely decorative; the cards say it
     in words. */
  let vineSeq = 0;
  const vf = (v) => v.toFixed(1);
  /* a heraldic rose of radius r at the origin: five barbs, five outer
     petals with a notch at the lip, five inner petals turned between them,
     and a seeded heart */
  function roseSVG(r) {
    const g = (v) => (v * r).toFixed(2);
    const petal = (k) => 'M0 0 C' + g(-.64 * k) + ' ' + g(-.2 * k) + ' ' + g(-.72 * k) + ' ' + g(-.93 * k) + ' ' + g(-.25 * k) + ' ' + g(-.99 * k) +
      ' Q0 ' + g(-.85 * k) + ' ' + g(.25 * k) + ' ' + g(-.99 * k) + ' C' + g(.72 * k) + ' ' + g(-.93 * k) + ' ' + g(.64 * k) + ' ' + g(-.2 * k) + ' 0 0Z';
    const barb = 'M' + g(-.17) + ' ' + g(-.5) + ' Q' + g(-.2) + ' ' + g(-.86) + ' 0 ' + g(-1.16) + ' Q' + g(.2) + ' ' + g(-.86) + ' ' + g(.17) + ' ' + g(-.5) + 'Z';
    let s = '';
    for (let k = 0; k < 5; k++) s += '<path class="vr-barb" transform="rotate(' + (36 + k * 72) + ')" d="' + barb + '"/>';
    for (let k = 0; k < 5; k++) s += '<path class="vr-outer" transform="rotate(' + (k * 72) + ')" d="' + petal(1) + '"/>';
    for (let k = 0; k < 5; k++) s += '<path class="vr-inner" transform="rotate(' + (36 + k * 72) + ')" d="' + petal(.6) + '"/>';
    s += '<circle class="vr-heart" r="' + g(.27) + '"/>';
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, d = k ? .15 : 0;
      s += '<circle class="vr-seed" cx="' + g(Math.cos(a) * d) + '" cy="' + g(Math.sin(a) * d) + '" r="' + g(.05) + '"/>';
    }
    return s;
  }
  /* an ivy leaf on a short stalk, pointing along +x from the stem */
  const VINE_LEAF = '<path class="vl-stalk" d="M0 0 L3.2 0"/>' +
    '<path class="vl-blade" d="M2.6 0 C1.6 -2.9 4.6 -4.6 6.4 -2.7 C7.7 -1.5 9.2 -.6 10.8 0 C9.2 .6 7.7 1.5 6.4 2.7 C4.6 4.6 1.6 2.9 2.6 0Z"/>' +
    '<path class="vl-rib" d="M3.4 0 L8.6 0"/>';
  /* a tendril: out from the stem and round in a spiral */
  const VINE_TENDRIL = '<path class="vn-tendril" d="M0 0 C2.6 -1.4 6.2 -1.2 7.4 1.4 C8.4 3.7 6.4 5.6 4.6 4.6 C3.3 3.9 3.8 2.3 5 2.6"/>';
  function paintVine(tl, fresh, st) {
    const H = tl.offsetHeight;
    if (!H || H < 60) return;
    if (!fresh.first && fresh.h === H) return;     // a resize observer's first call, or nothing moved
    fresh.h = H;
    const old = tl.querySelector(':scope > .vine');
    if (old) old.remove();
    const id = 'vn' + (++vineSeq);
    /* the svg starts 14px left of the timeline; the stem winds about the
       spine's axis (4.5px into the timeline) */
    const OX = 14, ax = (y) => OX + 4.5 + 1.6 * Math.sin(y / 17 + 0.6);
    const kids = Array.prototype.filter.call(tl.children, (c) => !c.classList.contains('vine'));
    const holes = [], busy = [], nodes = [];
    /* where an emblem sits, relative to its row (rows arrive with a
       transform; the row's own offset does not) */
    const within = (e, row) => {
      const a = e.getBoundingClientRect(), b = row.getBoundingClientRect();
      return { x: OX + row.offsetLeft + a.left - b.left, y: row.offsetTop + a.top - b.top, w: a.width, h: a.height };
    };
    kids.forEach((c) => {
      const emb = c.querySelector(':scope > .c-emb, :scope > .q-emb, .c-emb');
      if (emb && emb.offsetWidth) {
        const p = within(emb, c), r = emb.offsetWidth / 2;
        holes.push({ cx: p.x + p.w / 2, cy: p.y + p.h / 2, r: r + (emb.classList.contains('c-emb') ? 2.5 : 0.5) });
      }
      const sun = c.querySelector('.tl-sunglyph');
      if (sun) { const p = within(sun, c); holes.push({ x: p.x - 1, y: p.y - 1.5, w: p.w + 2, h: p.h + 3 }); }
      if (c.classList.contains('tl-now')) {
        const cs = getComputedStyle(c, '::before'), w = parseFloat(cs.width) || 11;
        holes.push({ cx: OX + c.offsetLeft + (parseFloat(cs.left) || 0) + w / 2, cy: c.offsetTop + (parseFloat(cs.top) || 0) + w / 2, r: w / 2 + 2.5 });
      }
      if (!c.dataset.vine) return;
      const top = c.offsetTop, h = c.offsetHeight;
      const y = Math.max(top + 55, Math.min(top + h - 11, top + Math.max(62, h / 2 + 6)));
      nodes.push({ y, state: c.dataset.vine, tone: c.style.getPropertyValue('--vc') || 'var(--t2)', bloom: fresh.first && c.dataset.bloom === '1' });
    });
    holes.forEach((o) => busy.push(o.r ? [o.cy - o.r - 3, o.cy + o.r + 3] : [o.y - 3, o.y + o.h + 3]));
    const counted = nodes.filter((n) => n.state !== 'skip');
    const complete = counted.length > 0 && counted.every((n) => n.state === 'done');
    const yTop = 4, yEnd = complete ? H + 10 : H - 10;
    /* the stem: a broad-nib stroke that swells on the turns and thins at
       the crests, tapering to a fine point where it is still growing */
    const wAt = (y) => {
      const pen = 1.1 + 0.9 * Math.abs(Math.cos(y / 17 + 0.6));
      const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
      return pen * (0.3 + 0.7 * ease((y - yTop) / 20)) * (complete ? 1 : 0.22 + 0.78 * ease((yEnd - y) / 48));
    };
    const lft = [], rgt = [];
    for (let y = yTop; ; y = Math.min(y + 3, yEnd)) {
      const x = ax(y), d = (1.6 / 17) * Math.cos(y / 17 + 0.6), n = Math.sqrt(1 + d * d), w = wAt(y) / 2;
      lft.push(vf(x - w / n) + ' ' + vf(y + (w * d) / n));
      rgt.push(vf(x + w / n) + ' ' + vf(y - (w * d) / n));
      if (y >= yEnd) break;
    }
    const stem = 'M' + lft.join(' L') + ' L' + rgt.reverse().join(' L') + 'Z';
    /* the sessions: roses on the stem, buds and twigs on side stalks */
    let marks = '', roses = '';
    nodes.forEach((n, i) => {
      const x = ax(n.y), side = i % 2 ? -1 : 1;
      if (n.state === 'done') {
        const r = 9.5;
        holes.push({ cx: x, cy: n.y, r: r + 1.2 });
        busy.push([n.y - r - 5, n.y + r + 5]);
        roses += '<g class="vn-flower' + (n.bloom ? ' bloom' : '') + '" style="--vc:' + n.tone + '" transform="translate(' + vf(x) + ' ' + vf(n.y) + ') rotate(' + Math.round((n.y * 7) % 72) + ')">' +
          '<g class="vn-petals">' + roseSVG(r) + '</g></g>';
      } else if (n.state === 'bud') {
        busy.push([n.y - 18, n.y + 6]);
        marks += '<g class="vn-bud" style="--vc:' + n.tone + '" transform="translate(' + vf(x) + ' ' + vf(n.y) + ') scale(' + side + ' 1)">' +
          '<path class="vb-stalk" d="M0 0 C2.2 -.6 4.4 -2.6 5.4 -5.6"/><g transform="translate(5.4 -5.6) rotate(24)">' +
          '<path class="vb-body" d="M0 0 C-3.7 -1.6 -3.9 -7.2 0 -10.8 C3.9 -7.2 3.7 -1.6 0 0Z"/>' +
          '<path class="vb-seam" d="M0 -10.8 C1.4 -7.4 1.1 -3.2 -.8 -.9"/>' +
          '<path class="vb-calyx" d="M0 .6 C-3.5 -.6 -4.5 -4.2 -3.7 -7.6 C-2.5 -4.8 -1.4 -2.7 0 .6Z M0 .6 C3.5 -.6 4.5 -4.2 3.7 -7.6 C2.5 -4.8 1.4 -2.7 0 .6Z"/>' +
          '<circle class="vb-hip" cy=".9" r="1.3"/></g></g>';
      } else if (n.state === 'skip') {
        busy.push([n.y - 10, n.y + 5]);
        marks += '<g class="vn-twig" transform="translate(' + vf(x) + ' ' + vf(n.y) + ') rotate(' + (side > 0 ? -28 : 208) + ')">' +
          '<path d="M0 0 L11 0 M6 0 L9.4 -3.8 M3.4 0 L5 2.2 M11 -1.4 L11 1.4"/></g>';
      }
    });
    /* leaves and tendrils where nothing else stands, alternating sides */
    let leaves = '', side = 1, k = 0;
    const free = (y) => !busy.some((b) => y > b[0] - 6 && y < b[1] + 6);
    for (let y = 16; y < yEnd - (complete ? 10 : 30); ) {
      if (!free(y)) { y += 3; continue; }
      const x = ax(y), tendril = k % 3 === 2;
      const rot = side > 0 ? (tendril ? -24 : 28) : (tendril ? 204 : 152);
      leaves += '<g transform="translate(' + vf(x) + ' ' + y + ') rotate(' + rot + ')' + (tendril ? (side < 0 ? ' scale(1 -1)' : '') : ' scale(1.18)') + '">' +
        (tendril ? VINE_TENDRIL : '<g class="vn-leaf">' + VINE_LEAF + '</g>') + '</g>';
      side = -side; k++; y += tendril ? 20 : 17;
    }
    /* the growing tip: a fine curl past the stem's point */
    const ex = ax(yEnd);
    const tip = complete ? '' : '<path class="vn-tendril" d="M' + vf(ex) + ' ' + (yEnd - 1) + ' c.2 3.6 2.6 6.2 5 5.4 c1.8-.6 1.6-3 .2-3.2 c-1 -.1 -1.3 1 -.6 1.5"/>';
    /* the day finished: a volute off the stem and a white rose at its end */
    const fin = complete ? '<g class="vn-fin' + (fresh.first && nodes.some((n) => n.bloom) ? ' new' : '') + '" transform="translate(' + vf(ex) + ' ' + yEnd + ')">' +
      '<path class="vn-curl" pathLength="1" d="M0 -12 C0 -6.5 4.6 -5.2 7.6 -6.8 C10.6 -8.4 10 -12.6 7 -12.2 C5 -11.9 5.2 -9.6 7 -9.9"/>' +
      '<g class="vn-rose" transform="translate(0 8) rotate(18)">' + roseSVG(8.5) + '</g></g>' : '';
    /* the light: each row's own minute sets the stem's brightness there */
    let paint = '', ink = '';
    if (st) {
      const stops = [];
      kids.forEach((c) => {
        const m = Number(c.dataset.m);
        if (c.dataset.m == null || !Number.isFinite(m)) return;
        const off = Math.max(0, Math.min(1, (c.offsetTop + 12) / H)), last = stops[stops.length - 1];
        stops.push({ off: last ? Math.max(last.off, off) : off, p: Math.round(DB.lightLevel(st, m) * 82) });
      });
      if (stops.length > 1) {
        paint = '<linearGradient id="' + id + 'g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="' + H + '">' +
          stops.map((s) => '<stop offset="' + s.off.toFixed(4) + '" style="stop-color:color-mix(in srgb, var(--t2) ' + s.p + '%, var(--vine-dark))"/>').join('') + '</linearGradient>';
        ink = ' style="--vine-ink:url(#' + id + 'g)"';
      }
    }
    const mask = '<mask id="' + id + 'm" maskUnits="userSpaceOnUse" x="-20" y="-20" width="80" height="' + (H + 80) + '">' +
      '<rect x="-20" y="-20" width="80" height="' + (H + 80) + '" fill="white"/>' +
      holes.map((o) => o.r ? '<circle cx="' + vf(o.cx) + '" cy="' + vf(o.cy) + '" r="' + vf(o.r) + '" fill="black"/>'
        : '<rect x="' + vf(o.x) + '" y="' + vf(o.y) + '" width="' + vf(o.w) + '" height="' + vf(o.h) + '" rx="3" fill="black"/>').join('') + '</mask>';
    const grow = fresh.first && !!tl.closest('.view.anim');
    tl.classList.add('vined');
    tl.insertAdjacentHTML('afterbegin', '<svg class="vine' + (grow ? ' grow' : '') + '" aria-hidden="true" width="40" height="' + H + '" viewBox="0 0 40 ' + H + '"' + ink + '>' +
      '<defs>' + paint + mask + '</defs><g mask="url(#' + id + 'm)"><path class="vn-stem" d="' + stem + '"/>' + leaves + tip + marks + '</g>' + roses + fin + '</svg>');
    fresh.first = false;
  }

  /* the moon's phase by name, from DB.moonPhase */
  function moonName(mp) {
    const p = mp.phase;
    return p < 0.03 || p > 0.97 ? 'New moon' : p < 0.22 ? 'Waxing crescent' : p < 0.28 ? 'First quarter'
      : p < 0.47 ? 'Waxing gibbous' : p < 0.53 ? 'Full moon' : p < 0.72 ? 'Waning gibbous' : p < 0.78 ? 'Last quarter' : 'Waning crescent';
  }
  /* A rest day's emblem (v4.79): the night's real moon, named, where a
     generic pause mark used to sit. Rest is what the night is for. */
  function restMoonHTML(iso) {
    const mp = DB.moonPhase(iso);
    return '<span class="rest-moon"><svg viewBox="0 0 48 48" aria-hidden="true">' + moonSVG(24, 24, 15, mp, 'rm') + '</svg>' +
      '<small>' + esc(moonName(mp)) + '</small></span>';
  }
  /* a sunrise or sunset row for the timeline: the sun on the spine, the
     time, and the edge of the light that matters (first light, full dark) */
  function sunRowHTML(kind, st, place, m) {
    const rise = kind === 'rise';
    const text = rise ? 'Sunrise ' + DB.fmtHM(st.rise) + (st.dawn != null ? '\u00a0· first light ' + DB.fmtHM(st.dawn) : '')
      : 'Sunset ' + DB.fmtHM(st.set) + (st.dusk != null ? '\u00a0· dark by ' + DB.fmtHM(st.dusk) : '');
    let rays = '';
    for (let k = 1; k < 6; k++) {
      const t = Math.PI + k * Math.PI / 6;
      rays += 'M' + (8 + 5.2 * Math.cos(t)).toFixed(1) + ' ' + (9 + 5.2 * Math.sin(t)).toFixed(1) + ' L' + (8 + 7.6 * Math.cos(t)).toFixed(1) + ' ' + (9 + 7.6 * Math.sin(t)).toFixed(1) + ' ';
    }
    return '<div class="tl-sun ' + kind + '" data-m="' + m + '"><svg class="tl-sunglyph" viewBox="0 0 16 12" aria-hidden="true">' +
      '<path class="r" d="' + rays + '"/><path class="d" d="M4.6 9 A3.4 3.4 0 0 1 11.4 9 Z"/><path class="h" d="M0 9.5 L16 9.5"/></svg>' +
      '<span>' + esc(text + placeTime(place)) + '</span></div>';
  }
  /* the timeline's spine in the real light: each row's own minute sets
     its brightness, and the gradient runs between them */
  function paintSpine(tl, st) {
    const H = tl.offsetHeight;
    if (!H || H < 40) return;
    const stops = [];
    Array.prototype.forEach.call(tl.children, (c) => {
      const m = Number(c.dataset.m);
      if (c.dataset.m == null || !Number.isFinite(m)) return;
      const y = c.offsetTop + 12, L = DB.lightLevel(st, m);
      stops.push('color-mix(in srgb, var(--t2) ' + Math.round(L * 78) + '%, var(--line)) ' + Math.max(0, Math.min(100, (y - 10) / (H - 20) * 100)).toFixed(1) + '%');
    });
    if (stops.length > 1) tl.style.setProperty('--spine', 'linear-gradient(180deg, ' + stops.join(', ') + ')');
  }

  // Show one intact source clause; keep the remaining source text on tap.
  function detailHTML(text, key, quiet) {
    if (!text) return '';
    const parts = withZones(text).split(' · ');
    const preview = parts[0].length <= 110 && !quiet ? parts.shift() : '';
    if (!parts.length) return '<p class="operative">' + esc(preview) + '</p>';
    return '<details class="session-detail" data-disclosure="' + esc(key) + '"' +
      (openDetails.has(key) ? ' open' : '') + '><summary>' +
      (preview ? '<span>' + esc(preview) + '</span>' : '') +
      '<small>' + (preview ? 'Details' : 'Session details') + '</small></summary>' +
      '<div class="detail-body">' + parts.map(p => '<p>' + esc(p) + '</p>').join('') + '</div></details>';
  }

  const nnKm = (k) => String(Math.round(k * 10) / 10);
  /* a title that already names its distance ("Long 22", "~21 km") is not
     given it again (v5.9.4) */
  const namesKm = (b) => new RegExp('\\b' + b.run.km + '\\b').test(b.title) || /\d\s*km\b/.test(b.title);
  function buildNowNext(day) {
    const nMin = nowMin();
    const cur = day.blocks.find((b) => nMin >= b.startMin && nMin < b.endMin);
    const next = day.blocks.filter((b) => b.startMin > nMin).slice(0, 2);
    nowKey = day.iso + '|' + (cur ? cur.id : '-') + '|' + (next[0] ? next[0].id : '-') +
      (day.run && nMin > day.run.endMin + MISSED_GRACE_MIN ? '|late' : '') + skyKey(day.iso, nMin);
    const sky = skyNow(day.iso, nMin).light;
    let html = '<section class="nownext sky-' + sky + '" aria-label="Now and next">' + nnStarsHTML(day.iso, nMin) + nnDialHTML(day.iso, nMin) + '<div class="nn-current">' +
      '<div class="nn-clock"><span>NOW' + skyGlyph(day.iso, nMin) + '</span><time class="live-clock">' + DB.fmtHM(nMin) + '</time></div><div class="nn-main">';
    if (cur) {
      const pct = Math.round(((nMin - cur.startMin) / (cur.endMin - cur.startMin)) * 100);
      html += '<div class="nn-title"><span class="nn-emb" style="color:' + emblemTone(cur) + '">' + emblemSVG(emblemKind(cur)) + '</span>' + tt(cur.title) + '</div>' +
        '<div class="nn-time">' + cur.start + '–' + cur.end + (cur.run && !namesKm(cur) ? ' · ' + nnKm(cur.run.km) + '\u00a0km' : '') +
        ' · <span class="nn-left">' + fmtLeft(cur.endMin - nMin) + '</span>' +
        '</div></div><button class="nn-jump" aria-label="Go to current activity">↓</button></div>' +
        '<div class="nn-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>';
    } else {
      /* after lights out, or before the day's first block, it is night — not
         "space between activities" (v5.0.3): say so, and when the day starts */
      const first = day.blocks[0], last = day.blocks[day.blocks.length - 1];
      const before = first && nMin < first.startMin, after = last && nMin >= last.endMin;
      if (before || after) {
        const wake = before ? first : DB.buildDay(DB.addDays(day.iso, 1)).blocks[0];
        html += '<div class="nn-title"><span class="nn-emb" style="color:var(--t2)">' + emblemSVG('moon') + '</span>Night</div>' +
          '<div class="nn-time">' + (wake ? 'Sleep · up at ' + wake.start : 'Sleep') + '</div></div>' +
          '<button class="nn-jump" aria-label="Go to current time">↓</button></div>';
      } else {
        html += '<div class="nn-title">Off the clock</div><div class="nn-time">Space between activities</div></div>' +
          '<button class="nn-jump" aria-label="Go to current time">↓</button></div>' +
          '<div class="nn-bar" aria-hidden="true"><i style="width:0%"></i></div>';
      }
    }
    if (next.length) {
      html += '<div class="nn-next"><span class="nn-label">NEXT</span><span class="t">' + next[0].start + '</span><span>' +
        '<span class="nn-nemb" style="color:' + emblemTone(next[0]) + '">' + emblemSVG(emblemKind(next[0])) + '</span>' + tt(next[0].title) +
        (next[0].run && !namesKm(next[0]) ? ' <span class="nn-km">· ' + nnKm(next[0].run.km) + '\u00a0km</span>' : '') +
        ' <span class="nn-in">' + fmtIn(next[0].startMin - nMin) + '</span></span></div>';
    } else if (!(day.blocks.length && nMin >= day.blocks[day.blocks.length - 1].endMin)) {
      html += '<div class="nn-next"><span class="nn-label">NEXT</span><span>Nothing else scheduled today.</span></div>';
    }
    /* evening onwards, look ahead — lay the kit out tonight */
    if (!next.length || nMin >= 21 * 60) {
      const tmr = DB.buildDay(DB.addDays(day.iso, 1));
      const line = tmr.run
        ? tmr.run.start + ' · ' + tmr.run.title + (namesKm(tmr.run) ? '' : ' — ' +
          (tmr.run.run.km === Math.round(tmr.run.run.km) ? tmr.run.run.km : tmr.run.run.km.toFixed(1)) + '\u00a0km') +
          ' · ' + tmr.run.run.shoe
        : 'No run — recovery day';
      html += '<div class="nn-tmrw"><span class="t">TMRW</span><span>' + esc(line) + '</span></div>';
    }
    const rail = el(html + '</section>');
    rail.querySelector('.nn-jump').addEventListener('click', () => {
      const target = document.querySelector('.tl-now');
      if (!target) return;
      const inset = document.querySelector('.topbar').getBoundingClientRect().height + 16;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - inset, behavior: 'auto' });
    });
    return rail;
  }

  /* Structured pacing table (TT lap script, race splits) — renders on any
     block carrying `table` data. Content stays in plan.js. */
  function paceTableHTML(t) {
    if (!t || !t.rows) return '';
    return '<div class="ptable">' +
      (t.title ? '<div class="pt-title">' + esc(t.title) + '</div>' : '') +
      '<table>' +
      (t.cols ? '<thead><tr>' + t.cols.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead>' : '') +
      '<tbody>' + t.rows.map((row) =>
        '<tr>' + row.map((c, i) => '<td' + (i === 0 ? ' class="pt-k"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>'
      ).join('') + '</tbody></table></div>';
  }

  /* ---- run log: time + HR in two taps; the app does the maths ---- */
  const logKey = (iso) => 'runlog-' + iso;
  const getRunLogEntry = (iso) => readJSON(logKey(iso), null);
  function saveRunLogEntry(iso, entry) { writeJSON(logKey(iso), entry); }
  /* EF that is comparable across a class. A long run with an MP segment
     (PLAN.mpCheck) is only comparable through its easy part; without the
     segment logged its whole-run EF is not, so it is left out (null). */
  function trendEf(day, km, e) {
    if (!e.hr) return null;
    if (!(day.run && DB.isMpSession(day.run.title))) return DB.ef(km, e.sec, e.hr);
    const mpKm = e.mpKm || DB.mpSegmentKm(day.run.title);
    return e.mpPaceSec && e.mpHr && mpKm ? DB.easyPartEf(km, e.sec, e.hr, mpKm, e.mpPaceSec * mpKm, e.mpHr) : null;
  }
  /* The marathon pace a day's MP work asks for (v5.19): the ladder's step
     for its week, or from the tune-up on the race pace the saved half sets
     (the target's pace until a half is saved). */
  /* The tune-up half, once it has been run (rule 7). A time tried in the
     recalibrator beforehand re-paces nothing. */
  function savedHalfSec() {
    const ev = (PLAN.keyEvents || []).find((k) => /HALF/i.test(k.label));
    if (ev && todayISO() < DB.addDays(PLAN.blocks[0].start, (ev.wk - 1) * 7 + ev.di)) return null;
    return parseHalf(readJSONSafeString('recal'));
  }
  /* the latest logged MP segment before a day: what §10's rule reads */
  function lastMpBefore(iso) {
    const today = todayISO();
    const e = runLogHistory().filter((x) => x.mp && x.mpPaceSec > 0 && x.mpHr > 0 && x.iso < iso && x.iso <= today).pop();
    return e ? { iso: e.iso, paceSec: e.mpPaceSec, hr: e.mpHr } : null;
  }
  function mpPaceFor(iso) {
    const wk = DB.weekNumber(iso), h = readJSON('hr', null);
    /* v5.20: before the half, the step is the one the log has earned */
    const s = h && h.rest && h.max ? DB.mpEarned(wk, lastMpBefore(iso), h.rest, h.max) : DB.mpStep(wk);
    if (!s.race) return s;
    const a = DB.raceAnchor(savedHalfSec());
    const pace = a ? a.pace : String(PLAN.race.goalPace).replace(/\/km$/, '');
    const [lo, hi = lo] = String(pace).split(/\s*[–-]\s*/).map(DB.parsePace);
    return { pace, say: pace + '/km', sec: Math.round((lo + hi) / 2), race: true, fromHalf: !!a };
  }
  /* Why the card asks for a pace the ladder does not (v5.20): the run it
     was read from, and that the ladder waits on the heart rate. */
  function mpWhy(step) {
    const t = PLAN.mpCheck && PLAN.mpCheck.earned, f = step && step.from;
    if (!t || !f || !step.earned || !t[f.move]) return '';
    const fill = (x) => String(x).replace('{date}', fmtShort(f.iso)).replace('{pace}', DB.fmtPaceSec(f.paceSec)).replace('{z}', f.z).replace('{ladder}', step.ladder);
    return fill(t[f.move]) + ' · ' + fill(t.ladder);
  }
  /* a run's prescription with the earned step in place of the ladder's */
  function runDetail(block, iso) {
    if (!block.run || !DB.isMpSession(block.title)) return block.detail;
    const step = mpPaceFor(iso), said = DB.mpStep(DB.weekNumber(iso)).say;
    if (step.race) return String(block.detail).replace(said, step.say + (step.fromHalf ? ', the pace your half set' : ', the target until the half is run'));
    return step.earned ? String(block.detail).replace(said, step.say) : block.detail;
  }
  /* the next planned MP session after a day, and the pace this log earns it */
  function nextMpAfter(iso, e) {
    const h = readJSON('hr', null);
    if (!h || !h.rest || !h.max) return null;
    for (let i = 1; i <= 70; i++) {
      const d = DB.addDays(iso, i), day = DB.buildDay(d);
      if (!day.run || !DB.isMpSession(day.run.title) || !DB.mpSegmentKm(day.run.title)) continue;
      const step = DB.mpEarned(day.week, { iso, paceSec: e.mpPaceSec, hr: e.mpHr }, h.rest, h.max);
      return step.race ? null : { iso: d, step };
    }
    return null;
  }
  function mpCheckHTML(day, e) {
    if (!day.run || !DB.isMpSession(day.run.title) || !(e.mpHr > 0) || !(e.mpPaceSec > 0)) return '';
    const h = readJSON('hr', null);
    const v = h ? DB.mpVerdict(e.mpHr, h.rest, h.max) : null;
    const step = mpPaceFor(day.iso), goal = step.sec;
    const diff = goal ? Math.round(e.mpPaceSec - goal) : null;
    const km = e.mpKm || DB.mpSegmentKm(day.run.title);
    const band = !v ? 'mpb' : v.key === 'on' ? 'good' : v.key === 'below' ? 'mpb' : v.key === 'edge' ? 'ok' : 'poor';
    const next = v ? nextMpAfter(day.iso, e) : null;
    /* the figures, the verdict, the next step — each on its own line (v5.21) */
    return '<div class="h-dc mp mpx ' + band + '"><div class="mpx-h"><span>Marathon pace' + (km ? ' · ' + km + ' km' : '') + '</span> <b>' + (v ? 'Z' + v.z : 'MP') + '</b></div>' +
      '<div class="mpx-figs"><span><b>' + DB.fmtPaceSec(Math.round(e.mpPaceSec)) + '</b><small>/km</small></span> <span><b>' + e.mpHr + '</b><small> bpm</small></span>' +
      (diff != null && Math.abs(diff) >= 3 ? ' <span class="mpx-d">' + Math.abs(diff) + ' s/km ' + (diff < 0 ? 'faster' : 'slower') + ' than the step, ' + esc(step.say) + '</span>' : '') + '</div>' +
      '<p class="mpx-v">' + esc(v ? v.text : 'Set your HR zones on Reference to place this in a zone.') + '</p>' +
      (next ? '<div class="mpx-next"><span>Next MP run, ' + esc(DAY_NAMES[DB.dayIndex(next.iso)].slice(0, 3) + ' ' + fmtShort(next.iso)) + ':</span> <b>' + esc(next.step.say) + '</b></div>' : '') +
      '<p class="mpx-note">' + esc(PLAN.mpCheck.note) + '</p></div>';
  }
  /* ---- the reps, read back (v5.22, PLAN.repCheck) ----
     Only a session the plan classes as quality has reps: the recovery
     block's "2×20 min very easy" is not one. */
  function repSpecFor(day) {
    return day && day.run && DB.runClass(day.run) === 'quality' ? DB.repSpec(day.run.title) : null;
  }
  /* what an import asks the track for, by the day's session: an MP finish
     off its end, an MP block wherever it sits (v5.23), a session's reps */
  function trackAsks(day) {
    const r = day && day.run;
    return { tailKm: r ? DB.mpTailKm(r.title) : null, mpBlock: r ? DB.mpBlockSpec(r.title, r.run.km) : null, reps: repSpecFor(day) };
  }
  /* where an imported MP segment sat: a finish, or a block from a kilometre */
  function mpFoundText(v) {
    const km = (n) => (Math.round(n * 10) / 10).toLocaleString('en-GB');
    return (v.mpFromKm != null ? 'Marathon-pace segment · km ' + km(v.mpFromKm) + '–' + km(v.mpFromKm + v.mpKm) + ' · ' : 'Marathon-pace finish · ') +
      v.mpKm + ' km · ' + DB.fmtPaceSec(v.mpPaceSec) + '/km · ' + v.mpHr + ' bpm';
  }
  function repReadingFor(day, e) {
    const spec = repSpecFor(day);
    if (!spec || !e || (e.cls && e.cls !== 'quality') || !(e.stream && e.stream.reps)) return null;
    const h = readJSON('hr', null);
    return DB.repReading(spec, e.stream.reps, h && h.rest, h && h.max);
  }
  /* a small ruled ledger inside a readback: a head row and its rows */
  function ledgerHTML(cols, rows) {
    return '<div class="mpx-reps" role="table"><div class="mpx-rh" role="row">' + cols.map((c) => '<span role="columnheader">' + esc(c) + '</span>').join('') + '</div>' +
      rows.map((r) => '<div class="mpx-rr" role="row">' + r.map((c) => '<span role="cell">' + c + '</span>').join('') + '</div>').join('') + '</div>';
  }
  function repCheckHTML(day, e) {
    const spec = repSpecFor(day), c = PLAN.repCheck;
    if (!spec || !c || (e.cls && e.cls !== 'quality')) return '';
    const rd = repReadingFor(day, e);
    /* never read (logged by hand, or imported before the reps were): one
       quiet line, and only where a track can be had */
    if (!rd) return e.stream || (window.Strava && window.Strava.connected()) ? '<div class="h-dc rep-hint">' + esc(c.hint) + '</div>' : '';
    if (!rd.found) return '<div class="h-dc rep-hint">' + esc(String(c.missed).replace('{what}', rd.what)) + '</div>';
    const band = !rd.zKey ? 'mpb' : rd.zKey === 'on' ? (rd.fKey === 'faded' ? 'ok' : 'good') : rd.zKey === 'below' ? 'mpb' : 'poor';
    const rows = rd.rows.map((r, i) => [rd.rows.length > 1 ? roman(i + 1) : '—', '<b>' + DB.fmtPaceSec(r.paceSec) + '</b><small>/km</small>', r.hr ? '<b>' + r.hr + '</b><small> bpm</small>' : '—']);
    const said = [rd.zText, rd.fText].filter(Boolean).join(' ');
    return '<div class="h-dc mp mpx ' + band + '"><div class="mpx-h"><span>' + esc((c.names[spec.zone] || 'Reps') + ' · ' + rd.what) + '</span> <b>' + (rd.z ? 'Z' + rd.z : '') + '</b></div>' +
      ledgerHTML(c.cols, rows) +
      (said ? '<p class="mpx-v">' + esc(said) + '</p>' : '<p class="mpx-v">' + esc('Set your HR zones on Reference to place this in a zone.') + '</p>') +
      (rd.openSec ? '<div class="mpx-next"><span>' + esc(c.open) + '</span> <b>' + DB.fmtPaceSec(rd.openSec) + '/km</b></div>' : '') +
      '<p class="mpx-note">' + esc(String(c.note).replace('{what}', rd.what)) + '</p></div>';
  }
  /* the last session of the same kind before a day, with its reps read:
     what the next one's card carries (v5.22) */
  function lastRepsBefore(iso, zone) {
    const today = todayISO();
    const list = runLogHistory().filter((x) => x.cls === 'quality' && !x.x && x.iso < iso && x.iso <= today);
    for (let i = list.length - 1; i >= 0; i--) {
      const d = DB.buildDay(list[i].iso), spec = repSpecFor(d);
      if (!spec || spec.zone !== zone) continue;
      const rd = repReadingFor(d, getRunLogEntry(list[i].iso));
      if (rd && rd.found) return { iso: list[i].iso, rd };
    }
    return null;
  }
  function lastRepsCellHTML(iso, spec) {
    const c = PLAN.repCheck, last = spec && c ? lastRepsBefore(iso, spec.zone) : null;
    if (!last) return '';
    const rows = last.rd.rows, p = (r) => DB.fmtPaceSec(r.paceSec);
    const paces = rows.length > 1 ? p(rows[0]) + ' → ' + p(rows[rows.length - 1]) : p(rows[0]);
    /* the card gets the instruction, not the reasoning: that is on the log */
    const w = c.lastWhy || {}, zw = w[last.rd.zKey] && w[last.rd.zKey][spec.zone];
    const why = [zw ? String(zw).replace('{hi}', last.rd.hi) : '',
      last.rd.openSec && w.faded ? String(w.faded).replace('{pace}', DB.fmtPaceSec(last.rd.openSec)) : ''].filter(Boolean).join(' · ');
    return '<span class="h-mp h-last"><b>' + esc(c.lastLabel + ' · ' + fmtShort(last.iso).toUpperCase()) + '</b>' + esc(paces + '/km · ' + last.rd.what) +
      (last.rd.hr ? ' · ' + esc(String(c.settled).replace('{hr}', last.rd.hr)) : '') +
      (why ? '<small class="h-mp-why">' + esc(why) + '</small>' : '') + '</span>';
  }
  /* Reference, open at the heart-rate zones */
  function gotoZones() {
    state.view = 'ref';
    window.scrollTo(0, 0);
    render();
    const zones = view.querySelector('#ref-zones');
    if (zones) { zones.open = true; zones.querySelector('summary').focus({ preventScroll: true }); zones.scrollIntoView({ block: 'start' }); }
  }
  /* A run whose imported heart rate sat above the stored max (v5.24): said
     on the log, with the way to the number every zone is scaled from */
  function maxSeenHTML(e) {
    const m = PLAN.zoneModel && PLAN.zoneModel.seen, h = readJSON('hr', null);
    if (!m || !h || !(h.max > 0) || e.x || !(e.stream && Array.isArray(e.stream.hrSeconds))) return '';
    const seen = DB.maxSeen(e.stream.hrSeconds, h.max, m.holdSec);
    if (!seen) return '';
    return '<div class="h-dc rep-hint max-seen">' + esc(String(m.text).replace('{sec}', seen.sec).replace('{bpm}', seen.bpm).replace('{max}', h.max)) + '</div>' +
      '<button class="h-zoneset h-maxseen">' + esc(m.button) + ' <span aria-hidden="true">↗</span></button>';
  }
  /* The tune-up half's log offers its time as the result that sets race
     pace (rule 7, v5.25, PLAN.tuneUp): one tap, never taken unasked. */
  function tuneUpISO() {
    const ev = (PLAN.keyEvents || []).find((k) => /HALF/i.test(k.label));
    return ev ? DB.addDays(PLAN.blocks[0].start, (ev.wk - 1) * 7 + ev.di) : null;
  }
  function tuneUpHTML(iso, e) {
    const c = PLAN.tuneUp;
    if (!c || iso !== tuneUpISO() || e.x || !(e.km >= c.minKm && e.km <= c.maxKm)) return '';
    const time = recordTime(e.sec);
    if (!parseHalf(time)) return '';
    const saved = readJSONSafeString('recal'), savedSec = parseHalf(saved), a = DB.raceAnchor(savedSec);
    const line = (t) => '<div class="h-dc rep-hint tune-up">' + esc(t) + '</div>';
    const btn = (t) => '<button class="h-zoneset h-tuneup" data-half="' + esc(time) + '">' + esc(String(t).replace('{time}', time)) + ' <span aria-hidden="true">↗</span></button>';
    if (!savedSec) return line(c.ask) + btn(c.set);
    if (savedSec === Math.round(e.sec)) return line(String(c.done).replace('{time}', time).replace('{target}', a ? String(a.target).replace(/-/g, '\u2011') : '') + ' ' + c.where);
    return line(String(c.differs).replace('{saved}', recordTime(savedSec)).replace('{time}', time) + ' ' + c.where) + btn(c.use);
  }
  /* What to check when a race comes in from Strava (v5.25): the clock, and
     the course. Moving time leaves a stop out; a race does not. */
  function raceImportNote(day, pv) {
    const r = day.run, v = pv.values;
    if (!r || DB.runClass(r) !== 'race') return '';
    let note = '';
    if (pv.elapsedSec > 0 && v.sec > 0 && pv.elapsedSec - v.sec >= 5) {
      note += ' Strava’s moving time is ' + recordTime(v.sec) + ' and its elapsed time ' + recordTime(pv.elapsedSec) +
        ': a race is timed by the clock, so check which is yours.';
    }
    const plan = r.run.km, within = PLAN.logModel.keepTrackWithin || 0;
    if (plan > 0 && v.km > 0 && v.km !== plan && Math.abs(v.km / plan - 1) <= within) {
      note += ' The watch measured ' + loggedDistance(v.km) + ' km against the plan’s ' + loggedDistance(plan) +
        ': on a measured course, put the distance right (the analysis is kept).';
    }
    return note;
  }
  /* A race's pacing from its imported track (v5.23, PLAN.splitCheck) */
  function racePacingHTML(day, e) {
    const c = PLAN.splitCheck, r = day.run;
    if (!c || e.x || (e.cls || (r ? DB.runClass(r) : 'unclassified')) !== 'race' || !(e.stream && e.stream.kmSec)) return '';
    const rd = DB.raceSplits(e.stream.kmSec);
    if (!rd) return '';
    const sign = (n) => (n === 0 ? '±0' : (n > 0 ? '+' : '−') + Math.abs(n)) + '<small> s</small>';
    const band = rd.key === 'hot' ? 'poor' : rd.key === 'fade' ? 'ok' : 'good';
    return '<div class="h-dc mp mpx ' + band + '"><div class="mpx-h"><span>' + esc(c.title + ' · ' + rd.rows.length + (rd.by === 1 ? ' km' : ' × 5 km')) + '</span> <b>' + esc(c.badge[rd.key]) + '</b></div>' +
      ledgerHTML(c.cols, rd.rows.map((x) => [esc(x.label), '<b>' + DB.fmtPaceSec(x.paceSec) + '</b><small>/km</small>', sign(x.delta)])) +
      '<p class="mpx-v">' + esc(rd.text) + '</p><p class="mpx-note">' + esc(c.note) + '</p></div>';
  }
  /* What a race or time trial is worth at other distances (v5.22,
     PLAN.raceEquiv): only a whole run saved as a race at its own distance. */
  function raceEquivHTML(day, e) {
    const q = PLAN.raceEquiv, r = day.run;
    if (!q || e.x || !(Number.isFinite(e.km) && e.km > 0) || (e.cls || (r ? DB.runClass(r) : 'unclassified')) !== 'race') return '';
    const eq = DB.raceEquivalents(e.km, e.sec);
    if (!eq) return '';
    const rows = eq.list.map((t) => [esc(t.label), '<b>' + recordTime(t.sec) + '</b>', DB.fmtPaceSec(Math.round(t.sec / t.km)) + '<small>/km</small>']);
    const half = eq.half && eq.half.anchor && savedHalfSec() == null
      ? String(q.half).replace('{half}', recordTime(eq.half.sec)).replace('{target}', String(eq.half.anchor.target).replace(/-/g, '\u2011')) : '';
    return '<div class="h-dc mp mpx mpb"><div class="mpx-h"><span>' + esc(q.title) + '</span> <b>' + esc(loggedDistance(e.km) + ' km · ' + recordTime(e.sec)) + '</b></div>' +
      ledgerHTML(['Distance', 'Time', 'Pace'], rows) +
      (half ? '<p class="mpx-v">' + esc(half) + '</p>' : '') +
      '<p class="mpx-note">' + esc(q.note) + '</p></div>';
  }
  /* History feed for the estimate model: every logged run, classified. */
  function runLogHistory() {
    const out = [];
    try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = k && k.match(/^runlog-(\d{4}-\d{2}-\d{2})$/);
      if (!m) continue;
      const e = readJSON(k, null);
      if (!e || !e.sec) continue;
      const day = DB.buildDay(m[1]);
      const km = e.km || (day.run ? day.run.run.km : 0);
      if (!(km > 0)) continue;
      out.push({
        iso: m[1], km, sec: e.sec, estimatedKm: !(Number.isFinite(e.km) && e.km > 0), cls: e.cls || (day.run ? DB.runClass(day.run) : 'unclassified'), paceSec: Math.round(e.sec / km),
        hr: e.hr || null, ef: trendEf(day, km, e),
        mp: !!(day.run && DB.isMpSession(day.run.title)),
        mpKm: e.mpKm || null, mpPaceSec: e.mpPaceSec || null, mpHr: e.mpHr || null,
        temp: e.temp == null ? null : e.temp, x: e.x === true,
      });
    }
    } catch (e) { return []; } // Storage can be denied even while enumerating.
    out.sort((a, b) => (a.iso < b.iso ? -1 : 1));
    return out;
  }
  function savedProgress() {
    return window.RunProgress.summarize(runLogHistory(), todayISO());
  }
  function recordTime(seconds) {
    const s = Math.round(seconds), h = Math.floor(s / 3600);
    return (h ? h + ':' : '') + String(Math.floor(s / 60) % (h ? 60 : 100000)).padStart(h ? 2 : 1, '0') +
      ':' + String(s % 60).padStart(2, '0');
  }
  function loggedDistance(km) {
    // Exact whole-run records must not round 9.999 km into a 10 km claim.
    return km.toLocaleString('en-GB', { maximumFractionDigits: 20 });
  }
  function earnedHTML(iso) {
    const p = savedProgress();
    const best = p.bests.find(e => e.iso === iso);
    const longest = p.longest && p.longest.iso === iso ? p.longest : null;
    if (!best && !longest) return '';
    return '<div class="earned"><span class="earned-star" aria-hidden="true">★</span><div><small>' +
      (best ? 'Fastest logged ' + best.km + ' km' : 'Longest logged run') + '</small><strong>' +
      (best ? recordTime(best.sec) : longest.km + ' km') + '</strong>' +
      (best ? '<span>Best of ' + best.compared + ' runs at this distance</span>' : '') + '</div></div>';
  }
  function recordsHTML(progress) {
    if (!progress.bests.length) return '';
    return '<section class="records"><h3>Your logged bests</h3>' + progress.bests.slice(0,3).map(r =>
      '<article class="record"><div><span>Fastest logged ' + r.km + ' km</span><small>' + esc(r.iso) +
      ' · ' + r.compared + ' runs compared</small></div><b>' + recordTime(r.sec) + '</b></article>').join('') +
      '<details class="record-method"><summary>What counts as a best?</summary><p>Races and time trials only, as whole runs at the exact same explicitly saved distance. Easy, long and quality runs are never ranked by time: an easy run is not a performance (rule 1). ' +
      'Logs using a planned-distance fallback do not establish records. At least two logs are needed. Ties keep the earlier record. ' +
      'These are bests in this log; no splits or Strava records are inferred.</p></details></section>';
  }
  function buildJourney() {
    const block = PLAN.blocks[0], today = todayISO();
    let elapsed = 0;
    const segments = block.weekTable.map(row => {
      const dates = DB.weekDates(block, row.wk);
      const past = dates.end < today, current = dates.start <= today && today <= dates.end;
      if (past) elapsed++;
      return '<i class="journey-week' + (past ? ' elapsed' : '') + (current ? ' current' : '') +
        '" style="--phase:var(--phase-' + esc(row.phase) + ')" title="Week ' + row.wk +
        (current ? ' · current' : past ? ' · elapsed' : ' · ahead') + '"></i>';
    }).join('');
    /* The block's totals live on the Plan page's journey; here they are one
       line that leads there (v4.89), over the thirty weeks in miniature — and
       since v5.11.2 the same totals: every recorded run, ticked or logged, as
       the journey and the More sheet count them, not the saved logs alone. */
    const jt = DB.trainingJourney(getDone, getRunLogEntry, today, runMoves);
    const p = { km: Math.round(jt.recorded * 10) / 10, runs: jt.runs };
    const wrap = el('<section class="journey line"><button class="journey-link" aria-label="Open your training journey: ' + elapsed + ' of ' + block.weeks +
      ' weeks elapsed, ' + p.km.toLocaleString('en-GB',{maximumFractionDigits:1}) + ' km and ' + p.runs + ' runs recorded">' +
      '<span class="journey-track" aria-hidden="true">' + segments + '</span>' +
      '<span class="jl-text"><b>' + elapsed + '</b>/' + block.weeks + ' weeks · <b>' + p.km.toLocaleString('en-GB',{maximumFractionDigits:1}) +
      '</b> km · <b>' + p.runs + '</b> runs recorded</span><span class="jl-go" aria-hidden="true">↗</span></button></section>');
    wrap.querySelector('.journey-link').addEventListener('click', () => {
      state.view = 'plan'; window.scrollTo(0,0); render();
    });
    return wrap;
  }

  function fmtEf(v) { return v == null ? '—' : v.toFixed(3); }
  function loggedLineHTML(iso, plannedKm) {
    const e = getRunLogEntry(iso);
    if (!e) return null;
    const km = e.km || plannedKm;
    const pace = DB.paceOf(km, e.sec);
    const efv = e.hr ? DB.ef(km, e.sec, e.hr) : null;
    return '<span class="lg-pace">' + esc(pace || '—') + '/km</span>' +
      (e.hr ? ' · ' + e.hr + ' bpm · <b>EF ' + fmtEf(efv) + '</b>' : '') +
      (e.km && e.km !== plannedKm ? ' · ' + e.km + ' km' : '');
  }

  function streamReadingHTML(stream) {
    const split = stream.splitSec;
    return '<details class="record-method"><summary>Imported track analysis</summary><p>' + esc(stream.source) +
      ' · ' + Math.round(stream.coveredSec/60) + ' min with HR samples.</p>' +
      (Number.isFinite(split) ? '<p>Equal-distance halves: second half ' + (Math.abs(split)<1 ? 'matched the first.' : recordTime(Math.abs(split)) + (split<0 ? ' faster (negative split).' : ' slower.')) + '</p>' : '<p>Half-run comparison unavailable for this track.</p>') +
      '<p>' + (stream.source === 'Strava' ? 'Moving time only: stops and pauses are left out, as on Strava.' : 'Track time includes recorded stops.') +
      ' GPS, terrain and missing samples affect comparisons. Only summaries are saved; the route stays out of storage.</p></details>';
  }
  /* Said on the run itself, the day it happens: a long run well past its
     planned distance or rule 9's time cap, and the share of the week it has
     taken so far (PLAN.longRunOver). */
  /* A long run that went past the plan (or the time cap, rule 9): the one
     test behind both the recap's warning and the stage's silence. */
  function longRunOvershoot(day, r) {
    const g = PLAN.longRunOver;
    if (!g || !r || !day.run || day.blockId !== 'marathon' || !day.row || r.estimatedKm) return null;
    if (DB.runClass(day.run) !== 'long') return null;
    const plan = day.run.run.km, over = r.km > plan * g.overPct, capped = r.sec > g.capMin * 60;
    return over || capped ? { g, plan, over, capped } : null;
  }
  function longRunOverHTML(day, iso, r) {
    const o = longRunOvershoot(day, r);
    if (!o) return '';
    const { g, plan, over, capped } = o;
    const monday = DB.addDays(iso, -day.dayIndex);
    let week = 0;
    for (let i = 0; i < 7; i++) {
      const d = DB.addDays(monday, i);
      if (d > iso) break;
      week += recordedOn(d);
    }
    const split = DB.distancesForWeek(day.row);
    const planShare = Math.round((split.long / day.row.km) * 100);
    const share = week > 0 ? Math.round((r.km / week) * 100) : null;
    const pct = Math.round((r.km / plan - 1) * 100);
    return '<div class="recap-flag" role="note"><p><b>' + loggedDistance(r.km) + ' km against ' + plan + ' planned' +
      (over ? ' · +' + pct + '%' : '') + '.</b> ' +
      (share != null ? 'It carried ' + share + '% of the week so far; the plan gives the long run ' + planShare + '%. ' : '') +
      '</p><p>' + esc(g.note) + (capped ? ' ' + esc(g.capNote) : '') + '</p></div>';
  }

  function buildRunRecap(day, iso, report) {
    const r = report.current;
    const lit = state.justLit === iso; state.justLit = null;
    const hrLabel = value => Number.isFinite(value) && value > 0 ? String(value) : '—';
    const fmt = loggedDistance;
    const pace = DB.paceOf(r.km, r.sec);
    const awards = [];
    if (report.best) awards.push({ label: 'Fastest logged ' + fmt(r.km) + ' km', value: recordTime(r.sec),
      detail: recordTime(report.best.gainSec) + ' quicker than your previous best on ' + fmtShort(report.best.previous.iso) + '.' });
    if (report.longest) awards.push({ label: 'Longest logged run', value: fmt(r.km) + ' km',
      detail: fmt(Number(report.longest.gainKm.toPrecision(12))) + ' km beyond your previous longest on ' + fmtShort(report.longest.previous.iso) + '.' });
    if (report.milestone) awards.push({ label: 'Distance milestone', value: fmt(report.milestone) + ' km',
      detail: 'This run reached a new mark in your log.' });
    let comparison = '';
    if (report.previous) {
      const prev = report.previous;
      const delta = Math.round(Math.abs(report.deltaPaceSec));
      const paceText = delta === 0 ? 'Same pace to the second' : delta + ' s/km ' + (report.deltaPaceSec > 0 ? 'quicker' : 'slower');
      const hrText = report.deltaHr == null ? 'HR comparison unavailable' : report.deltaHr === 0 ? 'Same average HR' : Math.abs(report.deltaHr) + ' bpm ' + (report.deltaHr > 0 ? 'higher' : 'lower');
      comparison = '<details class="recap-compare"><summary><span>Compared with your last ' + esc(r.cls) + ' run</span></summary>' +
        '<div class="recap-deltas"><div><b>' + esc(paceText) + '</b><span>' + esc(hrText) + '</span></div></div>' +
        '<table><caption>' + esc(fmtShort(prev.iso)) + ' → ' + esc(fmtShort(iso)) + '</caption><thead><tr><th>Saved values</th><th>Previous</th><th>This run</th></tr></thead><tbody>' +
        '<tr><th>Distance</th><td>' + fmt(prev.km) + ' km</td><td>' + fmt(r.km) + ' km</td></tr>' +
        '<tr><th>Pace</th><td>' + DB.paceOf(prev.km, prev.sec) + '</td><td>' + pace + '</td></tr>' +
        '<tr><th>Average HR</th><td>' + hrLabel(prev.hr) + '</td><td>' + hrLabel(r.hr) + '</td></tr></tbody></table>' +
        '<p>Pace is per km; HR is bpm. Distance, route, effort and weather can differ. This comparison is not a fitness verdict.' +
        (r.estimatedKm || prev.estimatedKm ? ' At least one distance comes from the plan.' : '') + '</p></details>';
    }
    const wrap = el('<section class="run-recap" aria-label="Saved run recap"><div class="recap-intro"><h2 tabindex="-1">' +
      (report.runCount === 1 ? 'The first one, saved.' : 'That’s in the bank.') + '</h2><span>RUN ' + String(report.runCount).padStart(2, '0') + '</span></div>' +
      '<div class="recap-distance"><strong>' + fmt(r.km) + '</strong><span>km</span></div>' +
      '<p class="recap-subtitle">' + tt(day.run ? day.run.title : 'Unplanned run') +
      (r.estimatedKm ? ' · distance from plan' : '') + '</p>' +
      '<div class="recap-metrics"><div><span>TIME</span><b>' + recordTime(r.sec) + '</b></div><div><span>PACE / KM</span><b>' + pace + '</b></div><div><span>AVG HR</span><b>' + hrLabel(r.hr) + '</b></div></div>' +
      /* the session's window, lit now that it is done — flooding in on the save itself (v5.1) */
      (day.run ? sessionShapeHTML(day.run, day.run.run.km, true, { lit: true, lighting: lit, iso: day.iso }) : '') +
      longRunOverHTML(day, iso, r) +
      awards.map(a => '<article class="recap-award"><span class="recap-seal" aria-hidden="true">✦</span><div><h3>' + esc(a.label) + '</h3><strong>' + esc(a.value) + '</strong><p>' + esc(a.detail) + '</p></div></article>').join('') +
      (report.runCount === 1 ? '<p class="recap-baseline">Your history starts here. Future runs build the comparison.</p>' : '') +
      '<div class="recap-total"><span>Your log so far</span><p><b>' + report.totalKm.toLocaleString('en-GB', { maximumFractionDigits: 1 }) + '</b> km <span>across ' + report.runCount + (report.runCount === 1 ? ' run' : ' runs') + '</span></p>' +
      (report.estimatedCount ? '<small>Includes ' + report.estimatedCount + ' ' + (report.estimatedCount === 1 ? 'distance' : 'distances') + ' from the plan.</small>' : '') + '</div>' +
      comparison + '<details class="recap-method"><summary>What this recap counts</summary><p>Saved whole runs through ' + esc(fmtShort(iso)) +
      '. Records use explicitly saved distances and earlier logs only. First observations and ties do not earn a new best; segment times are never inferred.' +
      (report.estimatedCount ? ' Totals include ' + report.estimatedCount + ' ' + (report.estimatedCount === 1 ? 'log' : 'logs') + ' whose distance comes from the plan.' : '') +
      ' Editing or deleting a log updates these figures.</p></details></section>');
    return wrap;
  }


  function buildRunLogger(day, iso, hasRecap) {
    const plannedKm = day.run ? day.run.run.km : 0;
    const saved = getRunLogEntry(iso);
    const editing = state.runLogEdit === iso && state.runLogDraft;
    const wrap = el('<section class="runlogger" aria-label="Run log"></section>');
    if (!editing) {
      if (iso > todayISO()) return wrap;
      wrap.innerHTML = '<button class="h-log' + (saved ? ' logged' : '') + '">' +
        (saved ? (hasRecap ? 'Edit run <span aria-hidden="true">↗</span>' : loggedLineHTML(iso, plannedKm)) : day.run
          ? 'Log this run <span aria-hidden="true">↗</span><small>' + (window.Strava && window.Strava.connected() ? 'Import from Strava or enter the numbers' : 'Paste your run or enter the numbers') + '</small>'
          : (iso === todayISO() ? 'Ran today?' : 'Ran on ' + esc(fmtDate(iso).split(' ')[0]) + '?') + ' <b>Add a run</b> <span aria-hidden="true">↗</span>') + '</button>' +
        (saved && !hasRecap ? earnedHTML(iso) : '');
      if (saved) {
        const e = saved, km = plannedKm, r = day.run;
        let logHTML = '';
      /* Decoupling is the long run's headline, not EF — it is the number
         that says whether the base carried the distance. */
      const cr = DB.carbRate(e.gels, e.sec / 60);
      if (cr) {
        const band = cr.pct >= 90 ? 'good' : cr.pct >= 60 ? 'ok' : 'poor';
        logHTML += '<div class="h-dc ' + band + '"><b>' + cr.rate.toFixed(0) +
          ' g/h</b> carbs · ' + cr.gels + ' of ' + cr.want + ' gels for ' +
          Math.round(e.sec / 60) + ' min · target ' + cr.target.toFixed(0) + ' g/h</div>';
      }
      const dec = e.stream ? (Number.isFinite(e.stream.decPct) ? {pct:e.stream.decPct} : null) : DB.decoupling(e.km || km, e.sec, e.hr, e.halfPaceSec, e.hr2);
      const dv = dec ? DB.decoupleVerdict(dec.pct) : null;
      logHTML += tuneUpHTML(iso, e) + mpCheckHTML(day, e) + repCheckHTML(day, e) + racePacingHTML(day, e) + raceEquivHTML(day, e) + maxSeenHTML(e);
      if (dv && (e.cls || (r ? DB.runClass(r) : 'unclassified')) === 'long' && !(r && DB.isMpSession(r.title))) {
        logHTML += '<div class="h-dc ' + dv.band + '"><b>' + dec.pct.toFixed(1) +
          '%</b> decoupling · ' + esc(dv.text) + '</div>';
      }
      const v = (e.cls || (r ? DB.runClass(r) : 'unclassified')) === 'unclassified' ? null : DB.logVerdict(runLogHistory().filter(run => run.iso <= iso && (!run.x || run.iso === iso) &&
        (run.iso === iso || run.mp === !!(r && DB.isMpSession(r.title)))), iso);
      if (v) {
        const cls = e.cls || (r ? DB.runClass(r) : 'unclassified');
        let line;
        if (v.first) {
          line = 'First logged ' + cls + ' run of the block';
        } else {
          const q = v.dPace >= 0;
          line = (q ? '▲ ' : '▼ ') + Math.abs(v.dPace) + ' s/km ' + (q ? 'quicker' : 'slower') +
            (v.dHr != null ? ' · ' + (v.dHr <= 0 ? '' : '+') + v.dHr + ' bpm' : '') +
            ' vs last ' + cls;
        }
        if (v.best) line += ' · ★ block-best EF';
        /* Read the run back against the band the card prescribed. Uses the
           heat-corrected pace when a temperature was logged — comparing a
           warm run to the band is really comparing the weather to it. */
        if (cls === 'easy' && e.sec) {
          const raw = Math.round(e.sec / (e.km || km));
          const bp = DB.bandPlace(DB.adjustPace(raw, e.temp) || raw, day.week);
          if (bp) line += ' · ' + bp.text;
        }
        logHTML += hasRecap ? '<details class="recap-method recap-readback"><summary>Training readback</summary><p>' + esc(line) + '</p></details>' : '<div class="h-verdict' + (v.best ? ' best' : '') + '">' +
          '<span>' + esc(line) + '</span>' +
          '<button class="h-share" aria-label="Share run card">⤴</button></div>';
      }

        if (e.stream) logHTML += streamReadingHTML(e.stream);
        wrap.insertAdjacentHTML('beforeend', logHTML);
        const mz = wrap.querySelector('.h-maxseen');
        if (mz) mz.addEventListener('click', gotoZones);
        const tu = wrap.querySelector('.h-tuneup');
        if (tu) tu.addEventListener('click', () => {
          try { localStorage.setItem('recal', tu.dataset.half); } catch (err) { return; }
          render();
        });
        const share = wrap.querySelector('.h-share');
        if (share && day.run) share.addEventListener('click', () => shareRunCard(day, iso));
        else if (share) share.remove();
        if (hasRecap) {
          const receipt = el('<button class="recap-share" aria-label="Share run receipt">Share receipt <span aria-hidden="true">↗</span></button>');
          receipt.addEventListener('click', () => shareRunCard(day, iso));
          wrap.appendChild(receipt);
        }
      }
      wrap.querySelector('button').addEventListener('click', () => {
        const e = saved || {}, estimate = DB.logEstimate(day, runLogHistory().filter(run => !run.x));
        const km = e.km || plannedKm || null;
        const sec = e.sec || (km && estimate ? Math.round(km * estimate.paceSec) : null);
        state.runLogEdit = iso;
        state.runLogDraft = {
          km, sec, paceSec: sec && km ? sec / km : null, hr: e.hr || null,
          temp: e.temp == null ? null : e.temp, gels: e.gels == null ? null : e.gels,
          halfPaceSec: e.halfPaceSec || null, hr2: e.hr2 || null,
          cls: e.cls || (day.run ? DB.runClass(day.run) : 'unclassified'), stream: e.stream || null, x: e.x === true,
          streamOf: e.stream ? (e.stream.of || { km, sec }) : null,
          mpKm: e.mpKm || (day.run ? DB.mpSegmentKm(day.run.title) : null), mpPaceSec: e.mpPaceSec || null, mpHr: e.mpHr || null,
          paste: '', preview: null, note: saved ? 'Saved values. Change only what needs correcting.' :
            plannedKm ? 'Distance and time start from the plan. Replace them with your actual run.' : 'Enter actual distance and time. HR and conditions are optional.',
        };
        render();
        const editor = view.querySelector('.runlogger .h-log.form');
        if (editor) editor.scrollIntoView({ block: 'start' });
      });
      return wrap;
    }
    const d = state.runLogDraft;
    const field = (key, label, value, inputmode, unit, step) => '<label class="log-field"><span>' + label + '</span>' +
      '<span class="log-control">' + (step ? '<button type="button" data-log-step="' + key + '" data-dir="-1" aria-label="Decrease ' + label + '">−</button>' : '') +
      '<input data-log-field="' + key + '" aria-label="' + label + '" inputmode="' + inputmode + '" value="' + esc(value == null ? '' : value) + '" placeholder="—">' +
      '<small>' + unit + '</small>' + (step ? '<button type="button" data-log-step="' + key + '" data-dir="1" aria-label="Increase ' + label + '">+</button>' : '') + '</span></label>';
    const clock = n => n ? recordTime(n) : '';
    const has = (v) => v != null && v !== '' && v !== 0;
    const longish = (c) => c === 'long' || c === 'race';
    const classes = ['unclassified', 'recovery', 'easy', 'long', 'quality', 'race'];
    const isMpDay = !!(day.run && DB.isMpSession(day.run.title));
    const p = d.preview;
    const found = p && p.values;
    /* Strava (v5.12): one tap fills the form with Strava's own numbers once
       the owner's API app is connected on this phone; several runs on the
       day are offered by start time. Not connected: one quiet way there. */
    const SV = window.Strava, svOn = !!(SV && SV.connected());
    const svHTML = !svOn ? '' : '<div class="log-strava">' + (d.stravaRuns
      ? d.stravaRuns.map((r, i) => '<button class="log-sv-pick" data-i="' + i + '"' + (d.stravaBusy ? ' disabled' : '') + '><b>' + esc(r.start + ' · ' + r.name) + '</b><small>' +
          esc(loggedDistance(Math.round(r.km * 100) / 100) + ' km · ' + recordTime(r.sec) + (r.hr ? ' · ' + Math.round(r.hr) + ' bpm' : '')) + '</small></button>').join('')
      : '<button class="log-sv-go"' + (d.stravaBusy ? ' disabled aria-busy="true"' : '') + '>' + (d.stravaBusy ? 'Asking Strava…' : 'Import from Strava') + ' <span aria-hidden="true">↗</span></button>') + '</div>';
    wrap.innerHTML = '<div class="h-log form"><div class="log-heading"><h3>Log your run</h3><button class="rl-x" aria-label="Cancel run edit">✕</button></div>' +
      '<p class="log-note" role="status">' + esc(d.note) + '</p>' + svHTML +
      '<details class="log-import"' + (d.paste || p ? ' open' : '') + '><summary>Paste or import a run</summary>' +
      '<label for="run-paste">Distance, moving time, average HR and conditions</label>' +
      '<textarea id="run-paste" rows="3" placeholder="distance=8km moving=48:00 HR_avg=140">' + esc(d.paste) + '</textarea>' +
      '<button class="log-parse">Preview values</button>' +
      '<label class="log-file-label">Or import a GPX / TCX activity<input class="log-file" type="file" accept=".gpx,.tcx,application/gpx+xml,application/xml,text/xml"></label>' +
      (SV && !svOn ? '<button class="log-sv-setup">Import from Strava instead — connect it once in Reference <span aria-hidden="true">↗</span></button>' : '') +
      (p ? '<div class="log-preview" role="status"><b>Found' + (p.date ? ' · ' + esc(p.date) : '') + '</b><p>' +
        [found.km ? Number(found.km.toFixed(3)) + ' km' : 'No distance', found.sec ? clock(found.sec) : 'No time',
          found.hr ? found.hr + ' bpm' : 'No HR', found.temp != null ? found.temp + '°C' : 'No temperature'].map(esc).join(' · ') +
        '</p>' + (found.mpPaceSec ? '<p>' + esc(mpFoundText(found)) + '</p>' : '') + p.warnings.map(w => '<p>' + esc(w) + '</p>').join('') +
        (p.date && p.date !== iso ? '<p>Open ' + esc(p.date) + ' before importing this activity. No values have been saved.</p>' : Object.keys(found).length ? '<button class="log-use">Use these values</button>' : '') + '</div>' : '') + '</details>' +
      field('km', 'Distance', d.km, 'decimal', 'km', true) +
      field('sec', d.stream && d.stream.source !== 'Strava' ? 'Track time' : 'Moving time', clock(d.sec), 'text', 'h:mm:ss', false) +
      field('paceSec', 'Pace', clock(d.paceSec), 'text', '/km', true) +
      field('hr', 'Average HR', d.hr, 'numeric', 'bpm', true) +
      '<label class="log-field">Run type<select class="log-class" aria-label="Run type">' + classes.map(c =>
        '<option value="' + c + '"' + (c === d.cls ? ' selected' : '') + '>' + (c === 'unclassified' ? 'Not classified' : c[0].toUpperCase() + c.slice(1)) + '</option>').join('') + '</select></label>' +
      '<details class="log-extra"' + (d.extraOpen || (isMpDay && d.extraOpen !== false) ? ' open' : '') + '><summary>' + (isMpDay ? 'Marathon-pace segment, conditions &amp; more' : 'Conditions &amp; optional measurements') + '</summary>' +
      field('temp', 'Feels like', d.temp, 'decimal', '°C', true) +
      /* gels and the half-by-half split only mean something on a long run:
         a 5 km easy run is not asked for them (v5.0.1). They show for Long
         or Race, or whenever they already hold a value */
      '<div class="log-when-long"' + (longish(d.cls) || has(d.gels) ? '' : ' hidden') + '>' + field('gels', 'Gels taken', d.gels, 'numeric', 'gels', true) + '</div>' +
      (isMpDay ? '<p class="log-note">Marathon-pace segment: its distance, pace and average HR only. The app places the HR in your zones (§10). A track import finds the segment for you.</p>' +
        field('mpKm', 'MP distance', d.mpKm, 'decimal', 'km', true) +
        field('mpPaceSec', 'MP pace', clock(d.mpPaceSec), 'text', '/km', true) +
        field('mpHr', 'MP average HR', d.mpHr, 'numeric', 'bpm', true) :
      '<div class="log-when-long" data-long-only' + (d.cls === 'long' || has(d.halfPaceSec) || has(d.hr2) ? '' : ' hidden') + '>' +
      '<p class="log-note">For a decoupling estimate, enter measured first-half pace and second-half HR. Leave blank if unavailable.</p>' +
      (d.stream ? '<p class="log-note">Half-run analysis uses the imported track when coverage permits. Gaps leave it unavailable.</p>' :
      field('halfPaceSec', 'First-half pace', clock(d.halfPaceSec), 'text', '/km', true) +
      field('hr2', 'Second-half HR', d.hr2, 'numeric', 'bpm', true)) + '</div>') +
      '<label class="log-exclude"><input type="checkbox" class="log-x"' + (d.x ? ' checked' : '') + '>' +
      '<span><b>Leave out of trends</b><small>Lost, hilly, ill, hungover or a different route. The run still counts for distance; it just isn\u2019t compared.</small></span></label>' +
      '</details>' +
      '<p class="log-error" role="alert">' + esc(d.error || '') + '</p>' +
      '<button class="rl-save">Save run</button>' +
      (saved ? '<button class="log-delete">Delete this log</button>' : '') + '</div>';
    const remember = () => {
      d.paste = wrap.querySelector('#run-paste').value;
      d.extraOpen = wrap.querySelector('.log-extra').open;
    };
    wrap.querySelector('#run-paste').addEventListener('input', remember);
    wrap.querySelector('.log-extra').addEventListener('toggle', remember);
    const setField = (key, value) => {
      if (d[key] !== value && ['km','sec','paceSec','hr'].includes(key) && d.stream) {
        /* a distance or time put right by a few per cent against the track
           (a GPS 5.04 km on a measured 5.00) keeps its analysis; a bigger
           change, or a different heart rate, is no longer that track (v5.23) */
        const base = d.streamOf, within = PLAN.logModel.keepTrackWithin || 0;
        const km = key === 'km' ? value : d.km, sec = key === 'sec' ? value : key === 'paceSec' ? value * d.km : d.sec;
        const near = (a, b) => a > 0 && b > 0 && Math.abs(a / b - 1) <= within;
        if (key !== 'hr' && base && near(km, base.km) && near(sec, base.sec)) d.note = 'A small correction: the track’s analysis is kept.';
        else { d.stream = null; d.streamOf = null; d.note = 'Measurements edited. Import the file again to restore stream analysis.'; }
      }
      d[key] = value;
      if (key === 'paceSec' && d.km && value) d.sec = Math.round(value * d.km);
      else if ((key === 'sec' || key === 'km') && d.sec && d.km) d.paceSec = d.sec / d.km;
      d.error = '';
    };
    const readField = (input) => {
      const key = input.dataset.logField, raw = input.value.trim();
      const n = raw === '' ? null : /sec/i.test(key) ? window.RunImport.duration(raw) : Number(raw.replace(',', '.'));
      if (raw && (n == null || !Number.isFinite(n) || (key !== 'temp' && n <= 0 && key !== 'gels') || (key === 'gels' && (n < 0 || !Number.isInteger(n))))) {
        input.setCustomValidity('Check this value.');
        d.error = 'Check ' + input.getAttribute('aria-label').toLowerCase() + '.';
        return false;
      }
      input.setCustomValidity('');
      setField(key, n); return true;
    };
    wrap.querySelectorAll('[data-log-field]').forEach(input => input.addEventListener('change', () => {
      remember(); if (readField(input)) {
        // Refresh dependent numbers without removing the control under the finger.
        for (const key of ['sec', 'paceSec']) if (input.dataset.logField !== key) wrap.querySelector('[data-log-field="' + key + '"]').value = clock(d[key]);
      }
      wrap.querySelector('.log-error').textContent = d.error;
      /* what the edit did to the track's analysis is said at once, not on the next redraw */
      wrap.querySelector('.log-note[role="status"]').textContent = d.note;
    }));
    wrap.querySelectorAll('[data-log-step]').forEach(btn => btn.addEventListener('click', () => {
      remember();
      const key = btn.dataset.logStep, dir = +btn.dataset.dir;
      const steps = { km: .1, paceSec: PLAN.logModel.paceStep, hr: PLAN.logModel.hrStep,
        halfPaceSec: PLAN.logModel.halfPaceStep, hr2: PLAN.logModel.hrStep, temp: PLAN.logModel.tempStep, gels: 1,
        mpKm: .5, mpPaceSec: PLAN.logModel.halfPaceStep, mpHr: PLAN.logModel.hrStep };
      /* An empty stepper starts from something sensible, never from zero:
         a pace field from the run's own pace (MP from the prescribed MP),
         an HR field from the run's HR or the estimate. */
      const goalPace = mpPaceFor(iso).sec;
      const estHr = () => d.hr || (DB.logEstimate(day, runLogHistory().filter(run => !run.x)) || {}).hr || 1;
      const current = d[key] != null ? d[key] : key === 'temp' ? PLAN.logModel.tempDefault
        : key === 'hr' || key === 'hr2' || key === 'mpHr' ? estHr()
        : key === 'halfPaceSec' ? Math.round(d.paceSec || 0)
        : key === 'mpPaceSec' ? goalPace || Math.round(d.paceSec || 0)
        : key === 'mpKm' ? (day.run ? DB.mpSegmentKm(day.run.title) : 0) || 0 : 0;
      const value = Math.round((current + dir * steps[key]) * 1000) / 1000;
      setField(key, Math.max(key === 'temp' ? -60 : key === 'gels' ? 0 : steps[key], value));
      render();
    }));
    wrap.querySelector('.log-class').addEventListener('change', e => {
      d.cls = e.target.value;
      wrap.querySelectorAll('.log-when-long').forEach((g) => {
        const filled = Array.from(g.querySelectorAll('input')).some((i) => i.value.trim() !== '');
        g.hidden = !(filled || (g.hasAttribute('data-long-only') ? d.cls === 'long' : longish(d.cls)));
      });
    });
    wrap.querySelector('.log-x').addEventListener('change', e => { d.x = e.target.checked; remember(); });
    wrap.querySelector('.log-parse').addEventListener('click', () => { remember(); d.preview = window.RunImport.parseText(d.paste); render(); });
    wrap.querySelector('.log-file').addEventListener('change', async event => {
      const file = event.target.files[0]; if (!file) return;
      remember(); d.note = 'Reading activity on this device…';
      wrap.querySelector('.log-note').textContent = d.note;
      try {
        if (file.size > 20*1024*1024) throw new Error('Choose an activity file smaller than 20 MB.');
        const parsed = window.RunStream.parseXML(await file.text(), trackAsks(day));
        if (state.runLogDraft !== d || state.runLogEdit !== iso) return;
        d.preview = parsed;
        d.note = 'File read locally. Review the date and measurements before using them.';
      } catch (error) {
        if (state.runLogDraft !== d || state.runLogEdit !== iso) return;
        d.preview = { values: {}, warnings: [error.message] };
      }
      d.paste = ''; render();
    });
    const applyPreview = (pv, note) => {
      const v = pv.values;
      // Missing observations must not become the plan or an earlier run's weather.
      d.km = v.km || null; d.sec = v.sec || null; d.paceSec = v.paceSec || null;
      d.hr = v.hr || null; d.temp = v.temp == null ? (pv.source === 'Strava' ? d.temp : null) : v.temp;
      d.halfPaceSec = d.hr2 = null; d.stream = pv.stream || null;
      d.streamOf = pv.stream && v.km > 0 && v.sec > 0 ? { km: v.km, sec: v.sec } : null;   // what the track itself measured
      if (v.mpPaceSec) { d.mpKm = v.mpKm; d.mpPaceSec = v.mpPaceSec; d.mpHr = v.mpHr; }
      d.preview = null; d.paste = ''; d.note = note;
      render();
    };
    const use = wrap.querySelector('.log-use');
    if (use) use.addEventListener('click', () => applyPreview(d.preview, 'Imported into the form. Check the numbers, then Save run.'));
    const stale = () => state.runLogDraft !== d || state.runLogEdit !== iso;
    const svFail = (error) => { if (stale()) return; d.stravaBusy = false; d.note = error && error.message ? error.message : 'Strava import failed.'; render(); };
    const svUse = (run) => {
      d.stravaBusy = true; render();
      SV.importRun(run, trackAsks(day)).then((pv) => {
        if (stale()) return;
        d.stravaBusy = false; d.stravaRuns = null;
        /* the feels-like temperature is the owner's to add: a watch's own
           sensor reads the wrist, not the air (§10) */
        applyPreview(pv, 'Imported from Strava · ' + pv.name + '. Check the numbers, add the feels-like temperature, then Save run.' +
          (pv.values.mpPaceSec ? ' ' + mpFoundText(pv.values) + '.' : '') + raceImportNote(day, pv) +
          (pv.warnings.length ? ' ' + pv.warnings.join(' ') : ''));
      }, svFail);
    };
    const svGo = wrap.querySelector('.log-sv-go');
    if (svGo) svGo.addEventListener('click', () => {
      remember(); d.stravaBusy = true; d.note = 'Asking Strava for ' + fmtDate(iso) + '…'; render();
      SV.runsOn(iso).then((runs) => {
        if (stale()) return;
        d.stravaBusy = false;
        if (!runs.length) { d.note = 'No run on Strava for ' + fmtDate(iso) + ' yet. If it is still uploading, try again in a minute.'; return render(); }
        if (runs.length > 1) { d.stravaRuns = runs; d.note = 'Strava has ' + runs.length + ' runs on ' + fmtDate(iso) + '. Choose the one to log.'; return render(); }
        svUse(runs[0]);
      }, svFail);
    });
    wrap.querySelectorAll('.log-sv-pick').forEach((b) => b.addEventListener('click', () => { remember(); svUse(d.stravaRuns[+b.dataset.i]); }));
    const svSetup = wrap.querySelector('.log-sv-setup');
    if (svSetup) svSetup.addEventListener('click', () => openStravaChapter());
    wrap.querySelector('.rl-x').addEventListener('click', () => { state.runLogEdit = null; state.runLogDraft = null; render(); });
    wrap.querySelector('.rl-save').addEventListener('click', () => {
      if (wrap.querySelector('input:invalid') || d.error || !(d.km > 0 && d.km <= 1000 && d.sec > 0 && d.sec <= 604800) ||
          (d.hr != null && (d.hr < 1 || d.hr > 300)) || (d.temp != null && (d.temp < -60 || d.temp > 65)) ||
          (d.mpHr != null && (d.mpHr < 1 || d.mpHr > 300)) || (d.mpPaceSec != null && (d.mpPaceSec < 120 || d.mpPaceSec > 900)) ||
          (d.mpKm != null && d.mpPaceSec != null && !(d.mpKm > 0 && d.mpKm < d.km))) {
        wrap.querySelector('.log-error').textContent = d.error || 'Enter a valid distance and moving time; check HR and temperature if supplied.'; return;
      }
      const entry = { ...(saved || {}), sec: d.sec, hr: d.hr == null ? null : Math.round(d.hr),
        km: d.km, temp: d.temp, cls: d.cls,
        halfPaceSec: d.halfPaceSec, hr2: d.hr2, gels: d.gels,
        /* the track's own distance and time travel with its analysis, so a
           second small correction is still measured against the track */
        stream: d.stream ? Object.assign({}, d.stream, d.streamOf ? { of: d.streamOf } : {}) : null };
      if (d.x) entry.x = true; else delete entry.x;
      if (isMpDay && d.mpPaceSec && d.mpHr) { entry.mpKm = d.mpKm; entry.mpPaceSec = Math.round(d.mpPaceSec); entry.mpHr = Math.round(d.mpHr); }
      else { delete entry.mpKm; delete entry.mpPaceSec; delete entry.mpHr; }
      try { localStorage.setItem(logKey(iso), JSON.stringify(entry)); }
      catch (e) { wrap.querySelector('.log-error').textContent = 'Could not save on this device. Keep this form open and free some storage, then try again.'; return; }
      state.runLogEdit = null; state.runLogDraft = null;
      if (!saved || !(saved.sec > 0)) {
        state.justLit = iso;                                 // the window floods with light on the first save
        momentCurtain(wrap.querySelector('.rl-save'));       // Today as it stood, for the journey to open through
      }
      render();
      if (!saved || !(saved.sec > 0)) {                       // first save only, never on edits
        const staged = celebrate(iso, day);
        /* a long run the recap flags as an overshoot keeps its warning in
           front of you: no flourish over a caution (v5.11.2) */
        if (!longRunOvershoot(day, entry)) bankMoment('run', iso, { title: (day.run && day.run.title) || 'Run', km: entry.km, staged });
      }
      const recapHeading = view.querySelector('.run-recap h2');
      if (recapHeading) { recapHeading.focus({ preventScroll: true }); recapHeading.scrollIntoView({ block: 'start' }); }
    });
    const del = wrap.querySelector('.log-delete');
    if (del) del.addEventListener('click', () => {
      if (!window.confirm('Delete this run log? The planned session and completion tick stay unchanged.')) return;
      try { localStorage.removeItem(logKey(iso)); } catch (e) { return; }
      state.runLogEdit = null; state.runLogDraft = null; render();
    });
    return wrap;
  }

  /* Session focus is a view of the authored block, never a workout tracker.
     The native dialog traps focus; its controls reuse existing storage keys. */
  let focusedSession = null;
  function focusWindow(b, iso, today, minute) {
    if (iso !== today) return iso < today ? 'Scheduled window ended' : 'Scheduled for ' + fmtShort(iso);
    if (minute < b.startMin) return 'Starts in ' + (b.startMin - minute) + ' min';
    if (minute >= b.endMin) return 'Scheduled window ended';
    return fmtLeft(b.endMin - minute) + ' in scheduled window';
  }
  function focusBrief(text) {
    const clauses = String(text || '').split(' · ');
    // The source marks conditional instructions with uppercase headings.
    // Preserve their first complete sentence; leave rationale in disclosure.
    const rules = clauses.filter((s, i) => i > 0 && /^[A-Z][A-Z -]{4,}[^:]*:/.test(s));
    return { intro: clauses[0], rules: rules.map(s => s.split(/\.\s/)[0]) };
  }
  function refreshFocusClock() {
    if (!focusedSession) return;
    const { dialog, block, iso } = focusedSession;
    dialog.querySelector('.focus-clock').textContent = focusWindow(block, iso, todayISO(), nowMin());
    refreshGelCandle(dialog, block, iso);
  }
  /* The gel candle (v5.7). An hour candle, the kind marked in rings to
     tell the time as it burned: as tall as the run, a ring at each gel,
     the flame at now. During the run it burns down — the wax above the
     flame is spent, the ring it is about to reach is lit, and the line
     under the times says how long until it. Before the run it stands
     whole and unlit; after, it is burnt down with a curl of smoke. */
  function gelCandleState(block, iso) {
    const today = todayISO(), n = nowMin(), dur = block.endMin - block.startMin;
    const phase = iso < today ? 'after' : iso > today ? 'before' : n < block.startMin ? 'before' : n >= block.endMin ? 'after' : 'during';
    const into = phase === 'during' ? n - block.startMin : phase === 'after' ? dur : 0;
    const gels = block.run.gelsAt || [];
    const next = phase === 'during' ? gels.findIndex((m) => m > into) : -1;
    return { phase, into, dur, gels, next };
  }
  function gelCandleHTML(block, iso) {
    const st = gelCandleState(block, iso);
    const TOP = 22, BOT = 156, X = 30, W = 16, H = BOT - TOP;
    const y = (m) => TOP + (m / st.dur) * H;
    const rings = st.gels.map((m, k) => '<g class="gc-ring" data-k="' + k + '"><path d="M' + (X - W / 2 - 2) + ' ' + y(m).toFixed(1) + ' L' + (X + W / 2 + 2) + ' ' + y(m).toFixed(1) + '"/>' +
      '<text x="' + (X + W / 2 + 6) + '" y="' + (y(m) + 3).toFixed(1) + '">' + roman(k + 1) + '</text></g>').join('');
    return '<svg class="gel-candle" viewBox="0 0 60 176" aria-hidden="true" data-top="' + TOP + '" data-h="' + H + '">' +
      '<rect class="gc-wax" x="' + (X - W / 2) + '" y="' + TOP + '" width="' + W + '" height="' + H + '" rx="2"/>' +
      '<rect class="gc-spent" x="' + (X - W / 2 - 1) + '" y="' + (TOP - 1) + '" width="' + (W + 2) + '" height="0"/>' +
      rings + '<path class="gc-dish" d="M' + (X - 18) + ' ' + (BOT + 2) + ' Q' + X + ' ' + (BOT + 12) + ' ' + (X + 18) + ' ' + (BOT + 2) + ' Z"/>' +
      '<g class="gc-flame"><path class="gc-wick" d="M' + X + ' 0 L' + X + ' -5"/><path class="gc-fire" d="M' + X + ' -21 C' + (X + 6) + ' -13 ' + (X + 5) + ' -6 ' + X + ' -4 C' + (X - 5) + ' -6 ' + (X - 6) + ' -13 ' + X + ' -21 Z"/>' +
      '<circle class="gc-glow" cx="' + X + '" cy="-12" r="10"/></g>' +
      '<path class="gc-smoke" d="M' + X + ' 0 C' + (X - 6) + ' -8 ' + (X + 6) + ' -14 ' + X + ' -24"/></svg>';
  }
  function refreshGelCandle(root, block, iso) {
    const svg = root.querySelector('.gel-candle');
    if (!svg || !block.run || !block.run.gelsAt) return;
    const st = gelCandleState(block, iso), top = Number(svg.dataset.top), H = Number(svg.dataset.h);
    const burnt = (st.into / st.dur) * H, fy = top + burnt;
    svg.classList.remove('before', 'during', 'after'); svg.classList.add(st.phase);
    svg.querySelector('.gc-spent').setAttribute('height', Math.max(0, burnt + 1).toFixed(1));
    const fl = svg.querySelector('.gc-flame'), sm = svg.querySelector('.gc-smoke');
    fl.setAttribute('transform', 'translate(0 ' + (st.phase === 'before' ? top : fy).toFixed(1) + ')');
    sm.setAttribute('transform', 'translate(0 ' + fy.toFixed(1) + ')');
    svg.querySelectorAll('.gc-ring').forEach((r) => {
      const k = Number(r.dataset.k), m = st.gels[k];
      r.classList.toggle('past', st.into >= m && st.phase !== 'before');
      r.classList.toggle('next', k === st.next);
    });
    const line = root.querySelector('.gc-next');
    if (line) line.textContent = st.phase === 'during'
      ? (st.next >= 0 ? 'Gel ' + roman(st.next + 1) + ' in ' + (st.gels[st.next] - st.into) + ' min' : 'Last gel taken — bring it home')
      : st.phase === 'before' ? 'The candle is lit when the run starts' : '';
  }
  function openSessionFocus(block, iso, trigger, liftDay) {
    if (liftDay == null) liftDay = DB.dayIndex(iso);
    if (focusedSession) return;
    let inkN = 0;
    let exercises = block.cat === 'gym' && block.plan ? dosedPlan(iso, block).filter((p) => !p.off) : [];
    const dialog = el('<dialog class="session-focus' + (exercises.length ? ' is-gym' : '') + (block.run ? ' focus-' + skyKind(block) : '') + '" aria-labelledby="focus-title">' +
      '<div class="focus-shell"><header class="focus-header"><span>SESSION FOCUS</span><button class="focus-back" hidden>← Session brief</button>' +
      '<button class="focus-close" aria-label="Close session focus" autofocus>✕</button></header>' +
      /* the emblem is drawn by the pen as focus opens (v5.7): each stroke
         inks in order, then the roundel's light comes up */
      '<div class="focus-scroll"><span class="focus-emb ink' + (emblemKind(block) === 'laurel' ? ' race' : '') + '" style="--cat:' + (CAT_VAR[block.cat] || CAT_VAR.routine) + '">' +
        emblemSVG(emblemKind(block)).replace(/<path /g, () => '<path pathLength="1" style="--p:' + (inkN++) + '" ') + '</span>' +
      '<p class="focus-date">' + esc(DAY_NAMES[DB.dayIndex(iso)] + ' · ' + fmtShort(iso)) + '</p>' +
      '<h1 id="focus-title">' + tt(block.title) + '</h1>' +
      '<div class="focus-window"><span>' + esc(block.start + '–' + block.end) + '</span><p class="focus-clock"></p></div>' +
      '<div class="focus-content"></div>' +
      '<details class="focus-notes"><summary>Session instructions</summary><p>' + esc(withZones(block.detail)) + '</p>' + paceTableHTML(block.table) + '</details>' +
      '</div><footer class="focus-footer"><p class="focus-status" role="status"></p>' +
      '<button class="focus-done"></button>' + (block.run && iso <= todayISO() ? '<button class="focus-log">Log run →</button>' : '') + '</footer></div></dialog>');
    const scrollY = window.scrollY;
    const oldStyle = document.body.getAttribute('style');
    focusedSession = { dialog, block, iso, index: 0 };
    document.body.appendChild(dialog);
    // Fixed-body locking also covers standalone Safari; restore the exact scroll.
    Object.assign(document.body.style, { position: 'fixed', top: -scrollY + 'px', width: '100%' });
    const status = dialog.querySelector('.focus-status');
    const doneBtn = dialog.querySelector('.focus-done');
    const canComplete = () => iso <= todayISO() && !getOvr(iso).skip[block.id] && !getOvr(iso).moved[block.id];
    const paintDone = () => {
      const done = !!getDone(iso)[block.id];
      dialog.classList.toggle('is-banked', done);
      doneBtn.textContent = done ? '✓ Session banked · Undo' : 'Mark session done';
      doneBtn.setAttribute('aria-pressed', String(done));
      doneBtn.disabled = !canComplete();
      status.textContent = done ? 'Saved to your day.' : iso > todayISO() ? 'Preview your upcoming session.' : !canComplete() ? 'This session is skipped or moved.' : 'Mark done when you have finished.';
    };
    const paintExercise = (moveFocus) => {
      const i = focusedSession.index, p = exercises[i], key = exKey(p.ex), last = lastWeight(key, liftDay, iso);
      const content = dialog.querySelector('.focus-content');
      content.innerHTML = '<div class="focus-ex-progress" aria-hidden="true">' + exercises.map((_, n) => '<i class="' + (n === i ? 'selected' : n < i ? 'past' : '') + '"></i>').join('') + '</div>' +
        /* the exercise's number, huge and outlined behind its name (v4.79.1) */
        '<span class="focus-ex-num" aria-hidden="true">' + roman(i + 1) + '</span>' +
        '<p class="focus-eyebrow">EXERCISE ' + (i + 1) + ' / ' + exercises.length + '</p>' +
        '<h2 class="focus-ex-name" tabindex="-1">' + esc(p.ex) + '</h2><p class="focus-sets">' + esc(p.sets) + (p.halved ? ' <em class="dose-tag">halved</em>' : '') + '</p>' +
        '<form class="focus-weight"><label for="focus-kg">Working weight <span>kg</span></label>' +
        '<div><input id="focus-kg" inputmode="decimal" autocomplete="off" value="' + (last ? esc(String(last.kg)) : '') + '" placeholder="—"' + (iso > todayISO() ? ' disabled' : '') + '>' +
        '<button type="submit"' + (iso > todayISO() ? ' disabled' : '') + '>Save</button></div>' +
        '<p class="focus-weight-note" role="status">' + (last ? 'Last saved: ' + esc(fmtKg(last.kg) + ' · ' + fmtShort(last.d)) : 'No weight saved for this exercise yet.') + '</p></form>' +
        '<nav class="focus-ex-nav" aria-label="Exercises"><button data-step="-1"' + (i === 0 ? ' disabled' : '') + '>← Previous</button><button data-step="1"' + (i === exercises.length - 1 ? ' disabled' : '') + '>Next →</button></nav>' +
        (i < exercises.length - 1 ? '<p class="focus-up-next"><span>UP NEXT</span>' + esc(exercises[i + 1].ex) + '</p>' : '<p class="focus-up-next">Last exercise in this session.</p>');
      content.querySelectorAll('[data-step]').forEach(btn => btn.addEventListener('click', () => {
        dialog.classList.add('focus-working');
        dialog.querySelector('.focus-back').hidden = false;
        focusedSession.index += Number(btn.dataset.step);
        paintExercise(true);
      }));
      content.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        if (iso > todayISO()) return;
        const raw = content.querySelector('input').value.trim().replace(',', '.');
        const kg = /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN;
        const note = content.querySelector('.focus-weight-note');
        if (!Number.isFinite(kg) || kg <= 0 || kg >= 500) {
          note.textContent = 'Enter a weight above 0 and below 500 kg.';
          content.querySelector('input').setAttribute('aria-invalid', 'true');
          return;
        }
        saveWeight(key, iso, kg, liftDay);
        const saved = lastWeight(key, liftDay, iso);
        note.textContent = saved && saved.d === iso && saved.kg === kg ? 'Saved · ' + fmtKg(kg) : 'Could not save. Check device storage and try again.';
        content.querySelector('input').removeAttribute('aria-invalid');
        content.querySelector('input').blur();
      });
      if (moveFocus) {
        const heading = content.querySelector('h2');
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    };
    if (exercises.length) {
      const notes = dialog.querySelector('.focus-notes');
      const brief = focusBrief(block.detail);
      /* a session with leg work offers the three-tier rule as a choice
         rather than three paragraphs to apply in your head (v5.0) */
      const tiers = legTiers(block), cur = legDose(iso, block);
      const intro = el('<div class="focus-brief"><p>' + esc(withZones(brief.intro)) + '</p>' +
        (tiers.length
          ? '<fieldset class="dose"><legend>Leg dose today</legend>' + tiers.map((t) =>
              '<label class="dose-opt d-' + t.id + '"><input type="radio" name="dose" value="' + t.id + '"' + (t.id === cur ? ' checked' : '') + '>' +
              '<span><b>' + esc(t.label) + '</b><small>' + esc(t.rule) + '</small></span></label>').join('') + '</fieldset>'
          : brief.rules.map(s => '<p class="focus-rule">' + esc(withZones(s)) + '</p>').join('')) +
        '<button class="focus-jump">Go to exercises ↓</button></div>');
      intro.querySelectorAll('input[name="dose"]').forEach((r) => r.addEventListener('change', () => {
        setLegDose(iso, block.id, r.value);
        exercises = dosedPlan(iso, block).filter((p) => !p.off);
        focusedSession.index = 0;
        paintExercise(false);
      }));
      const content = dialog.querySelector('.focus-content');
      content.before(intro, notes);
      notes.querySelector('summary').textContent = 'Full session instructions';
      intro.querySelector('button').addEventListener('click', () => {
        dialog.classList.add('focus-working');
        dialog.querySelector('.focus-back').hidden = false;
        const heading = content.querySelector('h2');
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
      paintExercise(false);
    }
    else if (block.run) {
      const pace = (block.detail.match(/\d{1,2}:\d{2}(?:\s*–\s*\d{1,2}:\d{2})?\s*\/\s*km/) || [])[0];
      const prefix = block.run.km + ' km · ' + block.run.shoe + ' · ', bDetail = runDetail(block, iso);
      let detail = bDetail.startsWith(prefix) ? bDetail.slice(prefix.length) : bDetail;
      if (detail.startsWith(block.run.shoe + ' · ')) detail = detail.slice(block.run.shoe.length + 3);
      dialog.querySelector('.focus-notes').remove();
      dialog.querySelector('.focus-content').innerHTML = '<div class="focus-distance">' + esc(String(block.run.km)) + '<span>km</span></div>' +
        '<div class="focus-run-facts">' + (pace ? '<div class="focus-pace"><span>PACE</span><strong>' + esc(pace) + '</strong></div>' : '') +
        '<div class="focus-shoe t-' + shoeTier(block.run.shoe) + '"><span>SHOE</span><strong><i class="h-shoe-e">' + emblemSVG(shoeTier(block.run.shoe) === 'race' ? 'laurel' : 'foot') + '</i>' + esc(block.run.shoe) + '</strong></div>' +
        /* the heart rate the run is prescribed by, from the zone model and
           the athlete's own zones when set (v4.90) */
        (() => { const c = DB.runClass(block), mp = /@\s*MP/.test(block.title);
          /* an MP long run has two: a labelled line each, never one line
             broken mid-phrase (v5.9.2) */
          const lines = c === 'race' ? [] : c === 'long' ? (mp ? [['Easy', 'Z2'], ['MP', 'Z3']] : [['', 'Z2']])
            : c === 'quality' ? [['', mp ? 'Z3' : 'Z4']] : [['', c === 'recovery' ? 'Z1' : 'Z2']];
          return lines.length ? '<div class="focus-hr"><span>HEART RATE</span>' + lines.map(([lab, z]) =>
            '<strong>' + (lab ? '<em>' + lab + '</em> ' : '') + esc(withZones(z)) + '</strong>').join('') + '</div>' : ''; })() +
        '</div>' + sessionShapeHTML(block, block.run.km, false, { lit: !!getDone(iso)[block.id] || (getRunLogEntry(iso) || {}).sec > 0, iso }) +
        (block.run.gelsAt && block.run.gelsAt.length ? '<div class="focus-gels">' + gelCandleHTML(block, iso) + '<div><span>GELS · ' + block.run.gelsAt.length + '</span><div class="g-times">' +
          block.run.gelsAt.map((m, k) => '<i><small>' + roman(k + 1) + '</small>' + DB.fmtHM((block.startMin + m) % 1440) + '</i>').join('') + '</div><p class="gc-next" role="status"></p></div></div>' : '') +
        runSkyHTML(iso, block, skyKind(block), 'f', iso === todayISO() ? nowMin() : null) +
        '<div class="focus-run-brief">' + detailHTML(detail, iso + '|focus', false) + paceTableHTML(block.table) + '</div>';
    }
    doneBtn.addEventListener('click', () => {
      if (!canComplete()) return;
      const before = !!getDone(iso)[block.id];
      toggleDone(iso, block.id);
      paintDone();
      if (!!getDone(iso)[block.id] === before) status.textContent = 'Could not save. Check device storage and try again.';
      else if (!before && block.cat === 'gym') bankMoment('gym', iso, { id: block.id, title: block.title });
    });
    let logAfterClose = false;
    dialog.querySelector('.focus-back').addEventListener('click', () => {
      dialog.classList.remove('focus-working');
      dialog.querySelector('.focus-back').hidden = true;
      dialog.querySelector('.focus-scroll').scrollTop = 0;
      dialog.querySelector('.focus-jump').focus({ preventScroll: true });
    });
    const logBtn = dialog.querySelector('.focus-log');
    if (logBtn) logBtn.addEventListener('click', () => { logAfterClose = true; dialog.close(); });
    dialog.querySelector('.focus-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      focusedSession = null;
      dialog.remove();
      if (oldStyle === null) document.body.removeAttribute('style'); else document.body.setAttribute('style', oldStyle);
      render();
      window.scrollTo(0, scrollY);
      // Rendering replaces the opener. Restore its new counterpart by block id.
      const opener = Array.from(document.querySelectorAll('[data-focus-id]')).find(n => n.dataset.focusId === block.id);
      if (opener) opener.focus({ preventScroll: true }); else if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
      releaseMoment();
      if (logAfterClose) {
        state.view = 'today'; state.dateISO = iso;
        render();
        const edit = document.querySelector('.runlogger button.h-log');
        if (edit) edit.click();
        const form = document.querySelector('.runlogger .h-log.form');
        if (form) { form.scrollIntoView({ block: 'start' }); const input = form.querySelector('input'); if (input) input.focus({ preventScroll: true }); }
      }
    }, { once: true });
    paintDone();
    refreshFocusClock();
    dialog.showModal();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }


  /* ---- morning resting HR (PLAN.readiness) — personal, localStorage only ---- */
  const rhrKey = (iso) => 'rhr-' + iso;
  function rhrReading(iso) { const v = readJSON(rhrKey(iso), null); return v && Number.isFinite(v.bpm) ? v.bpm : null; }
  function rhrUsual(iso) {
    const g = PLAN.readiness, vals = [];
    for (let i = 1; i <= g.baselineDays; i++) { const v = rhrReading(DB.addDays(iso, -i)); if (v != null) vals.push(v); }
    if (vals.length < g.minReadings) return null;
    vals.sort((a, b) => a - b);
    return vals[Math.floor(vals.length / 2)];
  }
  /* The easy day's plate (v5.13): an engraved survey map, the ground covered —
     nested, irregular contours round a summit, a heavier index line every
     fourth and a trig point on the top. Grey and white only: easy days stay
     grey. Computed once, as a smooth closed curve per contour. */
  let plateSVG = '';
  function contourPlateSVG() {
    if (plateSVG) return plateSVG;
    const cx = 300, cy = 110, N = 40, f = (n) => Math.round(n * 10) / 10;
    let paths = '';
    for (let k = 1; k <= 17; k++) {
      const base = 10 + k * 15.5 + Math.pow(k, 1.35), pts = [];
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        const r = base * (1 + 0.13 * Math.sin(2 * t + 0.6 + k * 0.11) + 0.07 * Math.sin(3 * t + 1.9 - k * 0.07) +
          0.035 * Math.sin(5 * t + k * 0.23) + 0.02 * Math.sin(7 * t + 2.2));
        pts.push([cx + r * Math.cos(t) * 1.18, cy + r * Math.sin(t)]);
      }
      let d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
      for (let i = 0; i < N; i++) {
        const a = pts[(i + N - 1) % N], b = pts[i], c = pts[(i + 1) % N], e = pts[(i + 2) % N];
        d += 'C' + f(b[0] + (c[0] - a[0]) / 6) + ' ' + f(b[1] + (c[1] - a[1]) / 6) + ' ' + f(c[0] - (e[0] - b[0]) / 6) + ' ' + f(c[1] - (e[1] - b[1]) / 6) + ' ' + f(c[0]) + ' ' + f(c[1]);
      }
      paths += '<path class="pc' + (k % 4 ? '' : ' ix') + '" d="' + d + 'Z"/>';
    }
    plateSVG = '<svg class="h-plate" viewBox="0 0 420 420" focusable="false">' + paths +
      '<path class="pt" d="M' + cx + ' ' + (cy - 5) + 'l4.5 8h-9z"/><circle class="pt-c" cx="' + cx + '" cy="' + (cy + 0.5) + '" r="1"/></svg>';
    return plateSVG;
  }
  function readinessHTML(iso, runStartMin) {
    const g = PLAN.readiness;
    if (!g) return '';
    const bpm = rhrReading(iso), usual = rhrUsual(iso);
    /* the question is for before the run: once its window opens, the card is
       about the run (under way, or "did it happen?"), and an unanswered
       morning prompt beside it only competes (v5.11.2). A reading already
       taken stays — it is information, and its advice may still apply. */
    if (bpm == null && state.rhrDraft == null && runStartMin != null && nowMin() >= runStartMin) return '';
    if (state.rhrDraft != null) {
      return '<div class="h-rhr editing" role="group" aria-label="Morning resting heart rate"><span class="h-rhr-l">Morning resting HR</span>' +
        '<span class="h-rhr-ctl"><button data-rhr="-1" aria-label="Lower resting HR">−</button><b>' + state.rhrDraft + '</b><small>bpm</small>' +
        '<button data-rhr="1" aria-label="Higher resting HR">+</button></span><button class="h-rhr-save" data-rhr="save">Save</button></div>';
    }
    /* The morning's question belongs to the morning (v4.87), and even then it
       is optional: one pill under the run's ruled line (v5.13), never a card
       between the run's name and its distance (v5.11). Brighter before noon,
       when the reading is worth taking. */
    if (bpm == null) return '<button class="h-rhr add mini' + (nowMin() < 12 * 60 && iso === todayISO() ? ' am' : '') +
      '" data-rhr="open">+ ' + (nowMin() < 12 * 60 ? 'This morning’s' : 'Morning') + ' resting HR <small>optional</small></button>';
    const delta = usual == null ? null : bpm - usual;
    const high = delta != null && delta >= g.skipDelta;
    return '<div class="h-rhr' + (high ? ' high' : '') + '"><button class="h-rhr-read" data-rhr="open" aria-label="Edit morning resting HR">' +
      '<span>Morning resting HR <b>' + bpm + '</b></span><small>' +
      (delta == null ? 'Your usual appears after ' + g.minReadings + ' mornings' : (delta > 0 ? '+' : delta < 0 ? '−' : '±') + Math.abs(delta) + ' vs your usual ' + usual) +
      '</small></button>' + (high ? '<p><b>Easy or skip today.</b> ' + esc(g.note) + '</p>' : '') + '</div>';
  }

  /* The distance arrives rather than appears: a half-second count on the
     first showing of each date's run per app open, never on re-renders.
     Only when the system allows motion; the markup holds the final figure. */
  const countedUp = new Set();
  function countUp(node, km, iso) {
    if (!node || countedUp.has(iso) || !(km > 0)) return;
    countedUp.add(iso);
    if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const txt = node.firstChild;
    if (!txt || txt.nodeType !== 3) return;
    const final = txt.nodeValue, dec = final.includes('.') ? 1 : 0, t0 = performance.now(), dur = 520;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      txt.nodeValue = p < 1 ? (km * (1 - Math.pow(1 - p, 3))).toFixed(dec) : final;
      if (p < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* The run card names its own day (v4.87): it said "TODAY'S RUN" on
     every date, including tomorrow's and last Tuesday's. */
  function runDayLabel(iso) {
    const t = todayISO();
    if (iso === t) return 'TODAY’S RUN';
    if (iso === DB.addDays(t, 1)) return 'TOMORROW’S RUN';
    if (iso === DB.addDays(t, -1)) return 'YESTERDAY’S RUN';
    return DAY_NAMES[DB.dayIndex(iso)].toUpperCase() + '’S RUN';
  }

  function buildHero(day, done, iso, just) {
    const r = day.run;
    const isRace = /marathon/i.test(r.title) || (day.row && day.row.race && day.dayIndex === 6);
    const km = r.run.km;
    const kmTxt = km === Math.round(km) ? String(km) : km.toFixed(1);
    const isDone = !!done[r.id];
    const canLog = iso <= todayISO();
    const logged = loggedLineHTML(iso, km);
    const editing = state.runLogEdit === iso;
    const e = getRunLogEntry(iso) || {};
    // Distance and shoe already have dedicated fields. Split the remaining
    // source text at its own separators without rewriting any prescription.
    const prefix = kmTxt + ' km · ' + r.run.shoe + ' · ';
    const rDetail = runDetail(r, iso);
    let detail = rDetail.startsWith(prefix) ? rDetail.slice(prefix.length) : rDetail;
    if (detail.startsWith(r.run.shoe + ' · ')) detail = detail.slice(r.run.shoe.length + 3);

    /* §4.2 wants distance, session, shoe AND pace without scrolling. Pace had
       slipped behind the Details tap. The band is already authored per run in
       data/plan.js, so lift it out of the prescription rather than restating
       it here — render code carries no plan content (§2). A recovery run
       genuinely has no pace target (rule 10: Z1, HR decides), so it simply
       gets no cell rather than an invented one. */
    const paceTxt = (rDetail.match(/\d{1,2}:\d{2}\s*–\s*\d{1,2}:\d{2}\s*\/\s*km/) ||
                     rDetail.match(/\d{1,2}:\d{2}\s*\/\s*km/) || [])[0];
    const paceCell = paceTxt
      ? '<span><b>PACE</b>' + esc(paceTxt.replace(/\s*\/\s*km/, '')) + '</span>' : '';
    /* A long run with marathon-pace work has two paces, and the second one
       comes with a place: "last 6" of 22 is km 17 onward. Worked out from
       the title so the switch point is on the card, not arithmetic at km 15. */
    const mp = DB.mpShape(r.title, km), mpStepNow = mp ? mpPaceFor(iso) : null;
    if (mp) mp.pace = mpStepNow.pace;
    const mpWhere = !mp ? ''
      : mp.kind === 'reps' ? mp.reps + ' × ' + mp.repKm + ' km'
      : mp.kind === 'tail' ? (mp.from === mp.fromLate ? 'km ' + mp.from + '–' + kmTxt : 'from km ' + mp.from + '–' + mp.fromLate)
      : (mp.lo === mp.hi ? mp.lo : mp.lo + '–' + mp.hi) + ' km';
    /* when the log, not the ladder, set that pace, the card says which run (v5.20) */
    const mpWhyTxt = mp ? mpWhy(mpStepNow) : '';
    const mpCell = mp ? '<span class="h-mp"><b>MARATHON PACE</b>' + esc(mp.pace + ' · ' + mpWhere) +
      (mpWhyTxt ? '<small class="h-mp-why">' + esc(mpWhyTxt.charAt(0).toUpperCase() + mpWhyTxt.slice(1)) + '</small>' : '') + '</span>' : '';
    /* a session by reps carries the last one of its kind until it is run (v5.22) */
    const lastCell = !(e.sec > 0) && iso >= todayISO() ? lastRepsCellHTML(iso, repSpecFor(day)) : '';
    /* rule 4: the rate as today's schedule, in clock times (v5.0.6) */
    const gAt = r.run.gelsAt;
    const gelCell = gAt && gAt.length ? '<span class="h-mp h-gels"><b>GELS · ' + gAt.length + '</b><span class="g-times">' +
      gAt.map((m, k) => '<i><small>' + roman(k + 1) + '</small>' + DB.fmtHM((r.startMin + m) % 1440) + '</i>').join('') + '</span></span>' : '';

    /* Zones are the plan's whole prescription mechanism, and on a fresh
       install — which includes every Home Screen install, since those get
       their own storage container — the hero can only say a bare "Z2". Route
       there from the one screen where the number is missed. */
    /* A run whose window has passed with nothing recorded is a question, not
       a schedule. Left alone, the card said "Scheduled · 08:30" at 18:00 and
       offered only "Mark done", so the honest answer (it did not happen) took
       a trip to the timeline's ⋯ menu. Ask directly, and make "skipped" a
       visible state with the plan's own reason why the km are not owed. */
    const ovrHero = getOvr(iso);
    const isSkipped = !!ovrHero.skip[r.id];
    const isMovedOut = !!ovrHero.moved[r.id];
    const today = todayISO();
    const windowPassed = iso < today || (iso === today && nowMin() > r.endMin + MISSED_GRACE_MIN);
    const unresolved = !isDone && !(e.sec > 0) && !isSkipped && !isMovedOut && windowPassed;
    /* during its own window the run is not "Scheduled" any more (v5.9.3) */
    const nm = nowMin(), live = iso === today && !isDone && !(e.sec > 0) && !isSkipped && !isMovedOut && !unresolved && nm >= r.startMin;
    const liveLabel = live ? (nm < r.endMin ? 'Under way · until ' + r.end : 'Window ended ' + r.end) : '';
    const missedNote = (PLAN.missedRun && PLAN.missedRun.note) || '';
    /* the card's state line already says "Window passed · not recorded", so
       the question is only the question — the sentence after it said the
       same thing twice and pushed the distance under the fold (v5.11.3) */
    const missedHTML = unresolved
      ? '<div class="h-missed" role="group" aria-label="Did this run happen?"><p><b>Did it happen?</b></p>' +
        '<div class="h-missed-acts"><button data-missed="log">Log it</button>' +
        '<button data-missed="done">Ran as planned</button><button data-missed="skip">Didn’t happen</button></div></div>'
      : isSkipped
        ? '<div class="h-missed is-skipped" role="status"><p><b>Skipped.</b> ' + esc(missedNote) + '</p>' +
          '<div class="h-missed-acts"><button data-missed="unskip">Undo skip</button></div></div>'
        : '';

    const hrSet = (() => { const h = readJSON('hr', null); return !!(h && h.rest && h.max); })();
    const zonePrompt = (!hrSet && /\bZ[1-5]\b/.test(r.detail))
      ? '<button class="h-zoneset" data-goto="ref">Zones not set — add your resting and max HR</button>'
      : '';

    /* Red-letter days: a Book of Hours printed its feasts in red, which is
       where the phrase comes from. The block's key days are its feasts. */
    const redLetter = !isRace && !r.movedFrom && (PLAN.keyEvents || []).some((k) =>
      DB.addDays(PLAN.blocks[0].start, (k.wk - 1) * 7 + k.di) === iso);
    const hero = el(
      '<section class="hero cls-' + esc(DB.runClass(r)) + (isRace ? ' race' : '') + (redLetter ? ' red-letter' : '') + (isDone ? ' done' : '') + (isSkipped ? ' skipped' : '') + (just === r.id ? ' just' : '') + '">' +
      '<i class="h-art" aria-hidden="true">' + (/^(easy|recovery)$/.test(DB.runClass(r)) ? contourPlateSVG() : '') + '</i>' +
      '<div class="h-top"><div class="h-tag"><span class="h-mark">' + emblemSVG(emblemKind(r)) +
      '<span class="h-tagtxt">' + (isRace ? 'RACE DAY' : redLetter ? 'RED-LETTER DAY' : runDayLabel(iso)) + '</span></span>' +
      '<span class="h-state">' + (isDone ? 'Completed' : logged ? 'Run logged' : isSkipped ? 'Skipped' : isMovedOut ? 'Moved to ' + movedLabel(iso, r.id) :
        unresolved ? (iso < today ? 'Not recorded' : 'Window passed · not recorded') : live ? liveLabel :
        (r.movedFrom ? 'Moved from ' + fmtShort(r.movedFrom) + ' · ' : 'Scheduled · ') + r.start) + '</span></div>' +
      /* A saved log already counts as done everywhere else (week status,
         totals, the wall), so a logged run shows that instead of offering a
         tick that would change nothing. */
      (e.sec > 0 && !isDone ? '<span class="h-tick on is-logged" role="status"><span aria-hidden="true">✓</span> Logged</span>'
        /* an unresolved run asks "did it happen?" with its own "ran as
           planned" — a second Mark done in the corner said the same (v4.95) */
        : (iso > today || unresolved) && !isDone ? ''
        : '<button class="h-tick' + (isDone ? ' on' : '') + '" aria-pressed="' + isDone + '" aria-label="' +
      (isDone ? 'Mark run not done' : 'Mark run done') + '"><span aria-hidden="true">✓</span> ' + (isDone ? 'Done' : 'Mark done') + '</button>') + '</div>' +
      (just === r.id && isDone ? '<i class="h-sweep" aria-hidden="true"></i><div class="completion-note" role="status">✓ Run banked</div>' : '') +
      missedHTML +
      '<div class="h-row"><div class="h-km">' + kmTxt + '<small>km</small></div>' +
      '<div class="h-session">' + tt(r.title) + '</div></div>' +
      '<div class="h-meta"><span class="h-shoe t-' + shoeTier(r.run.shoe) + '"><b>SHOE</b><i class="h-shoe-e">' + emblemSVG(shoeTier(r.run.shoe) === 'race' ? 'laurel' : 'foot') + '</i>' + esc(r.run.shoe) + '</span>' + paceCell +
      '<span><b>WINDOW</b>' + r.start + '–' + r.end + '</span>' + mpCell + lastCell + gelCell + '</div>' +
      /* the run first, then the morning's question: under the ruled line, not
         between the card's state and its distance (v5.13). Not on race
         morning: nerves lift the reading and the call is made (v5.0.1) */
      (iso === today && !isRace && !isDone && !(e.sec > 0) && !isSkipped && !isMovedOut ? readinessHTML(iso, r.startMin) : '') +
      sessionShapeHTML(r, km, true, { lit: isDone || e.sec > 0, lighting: just === r.id && isDone, iso }) +
      runSkyHTML(iso, r, skyKind(r), 'h', iso === today ? nowMin() : null) +
      '<div class="h-detail">' + detailHTML(detail, iso + '|hero', false) + '</div>' +
      zonePrompt +
      (longRunGuard(iso, day) || '') +
      '<button class="session-focus-open" data-focus-id="' + esc(r.id) + '">Focus session <span aria-hidden="true">↗</span></button>' +
      paceTableHTML(r.table) +
      '</section>'
    );
    const tickBtn = hero.querySelector('button.h-tick');
    if (tickBtn) tickBtn.addEventListener('click', () => {
      const ticking = !done[r.id];
      if (ticking) state.justTicked = r.id;   // animate on tick-on only
      if (ticking && isSkipped) setSkip(iso, r.id, false);   // done wins over skipped
      toggleDone(iso, r.id);
      render();
      if (ticking && isRace && /MARATHON/.test(r.title) && !(e.sec > 0)) celebrate(iso, day);
    });
    hero.querySelectorAll('[data-rhr]').forEach((btn) => btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-rhr');
      if (act === 'open') {
        const h = readJSON('hr', null);
        state.rhrDraft = rhrReading(iso) || rhrUsual(iso) || (h && h.rest) || 50;
      } else if (act === 'save') {
        writeJSON(rhrKey(iso), { bpm: state.rhrDraft });
        state.rhrDraft = null;
      } else {
        state.rhrDraft = Math.max(25, Math.min(120, state.rhrDraft + Number(act)));
      }
      render();
    }));
    hero.querySelectorAll('[data-missed]').forEach((btn) => btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-missed');
      if (act === 'log') { const logBtn = hero.querySelector('.runlogger .h-log'); if (logBtn) logBtn.click(); return; }
      if (act === 'done') { state.justTicked = r.id; toggleDone(iso, r.id); }
      if (act === 'skip') setSkip(iso, r.id, true);
      if (act === 'unskip') setSkip(iso, r.id, false);
      render();
    }));
    const zoneBtn = hero.querySelector('[data-goto="ref"]');
    if (zoneBtn) zoneBtn.addEventListener('click', gotoZones);
    hero.querySelector('.session-focus-open').addEventListener('click', e => openSessionFocus(r, iso, e.currentTarget));
    countUp(hero.querySelector('.h-km'), km, iso);
    const recap = window.RunProgress.debrief(runLogHistory(), iso, todayISO());
    if (recap && !editing) {
      hero.classList.add('has-recap');
      const top = hero.querySelector('.h-top');
      top.querySelector('.h-tagtxt').textContent = 'RUN LOGGED';
      top.querySelector('.h-state').textContent = fmtShort(iso);
      const planned = el('<details class="recap-plan" data-disclosure="' + iso + '|recap-plan"' + (openDetails.has(iso + '|recap-plan') ? ' open' : '') + '><summary>View planned session <span>' + kmTxt + ' km</span></summary><div></div></details>');
      Array.from(hero.children).filter(n => n !== top).forEach(n => planned.querySelector('div').appendChild(n));
      hero.append(buildRunRecap(day, iso, recap), planned);
    }
    const rl = hero.appendChild(buildRunLogger(day, iso, !!recap));
    /* One foot to the card (v5.11). Before the run its two actions stand side
       by side — Focus for the doing, Log for the record — instead of two
       full-width slabs; once it is logged, the card's further reading is one
       ruled list of disclosures and its two actions one row, where they had
       been six blocks in four styles. Nodes move; listeners move with them. */
    const fo = hero.querySelector(':scope > .session-focus-open'), lg = rl.querySelector(':scope > .h-log:not(.logged):not(.form)');
    if (fo && lg) { const row = el('<div class="h-acts"></div>'); lg.before(row); row.append(fo, lg); fo.firstChild.textContent = 'Focus '; }
    if (recap && !editing) {
      const list = el('<div class="recap-list"></div>');
      [hero.querySelector('.recap-compare'), rl.querySelector('.recap-readback'), hero.querySelector(':scope > .recap-plan'),
        hero.querySelector('.run-recap .recap-method:not(.recap-readback)')].forEach((n) => { if (n) list.appendChild(n); });
      const edit = rl.querySelector(':scope > .h-log.logged'), share = rl.querySelector('.recap-share');
      const row = el('<div class="h-acts"></div>');
      [edit, share].forEach((n) => { if (n) row.appendChild(n); });
      rl.append(list, row);
    }
    return hero;
  }
  function fmtDur(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
  }

  /* A shareable poster rendered entirely on this device, from live tokens,
     in the run card's own light (v4.70): a stage light by class of run (red
     only when it was hard, §3), the days to the gun on that date as a giant
     outlined numeral, the distance as the headline, the block as a progress
     bar, and film grain over the lot. */
  function shareRunCard(day, iso) {
    const report = window.RunProgress.debrief(runLogHistory(), iso, todayISO());
    if (!report) return;
    const e = report.current;
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(() => {
      const styles = getComputedStyle(document.documentElement);
      const token = name => styles.getPropertyValue(name).trim();
      const rgba = (hex, a) => {
        const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
        return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
      };
      const ink = token('--paper'), text = token('--text'), muted = token('--t2'), faint = token('--t3');
      const line = token('--line'), red = token('--accent'), redFill = token('--accent-fill');
      const W = 1080, H = 1350, L = 72, R = 1008;
      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
      const x = canvas.getContext('2d');
      const display = '"Archivo", sans-serif', mono = '"Space Mono", monospace', body = '"Inter", sans-serif';
      const write = (value, px, family, weight, left, top, color) => {
        x.font = weight + ' ' + px + 'px ' + family; x.fillStyle = color || text; x.fillText(String(value), left, top);
      };
      const cls = day.run ? DB.runClass(day.run) : 'easy';
      const hard = cls === 'quality' || cls === 'race';
      const glow = hard ? redFill : text;

      // ground and stage light
      x.fillStyle = ink; x.fillRect(0, 0, W, H);
      const light = (cx, cy, r, color) => {
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, color); g.addColorStop(1, rgba(ink, 0));
        x.fillStyle = g; x.fillRect(0, 0, W, H);
      };
      light(W, 0, 950, hard ? rgba(redFill, .5) : cls === 'long' ? rgba(text, .17) : rgba(text, .08));
      if (hard) light(0, H, 760, rgba(redFill, .2));

      // the countdown on the day of the run, huge and outlined
      const cd = DB.raceCountdown(iso);
      if (day.blockId === 'marathon' && cd.days > 0) {
        x.font = '900 430px ' + display; x.textAlign = 'right'; x.lineWidth = 3.5;
        x.strokeStyle = hard ? rgba(red, .32) : rgba(text, .11);
        x.strokeText(String(cd.days), W + 24, 530);
        x.textAlign = 'left';
      }

      write('WEEK', 52, display, 900, L, 125);
      write('OS', 52, display, 900, L + x.measureText('WEEK').width, 125, red);
      x.textAlign = 'right'; write('RUN ' + String(report.runCount).padStart(2, '0'), 28, mono, 400, R, 118, muted); x.textAlign = 'left';
      write(fmtDate(iso), 30, body, 400, L, 200, muted);

      // the distance: gradient-lit, with its own glow
      const km = loggedDistance(e.km);
      let size = 290;
      while (measure(x, '900 ' + size + 'px ' + display, km) > 800 && size > 100) size -= 4;
      const shade = x.createLinearGradient(0, 500 - size * 0.72, 0, 500);
      shade.addColorStop(0, text); shade.addColorStop(1, rgba(text, .7));
      x.save(); x.shadowColor = rgba(glow, hard ? .5 : .2); x.shadowBlur = 70;
      x.font = '900 ' + size + 'px ' + display; x.fillStyle = shade; x.fillText(km, L - 10, 500);
      x.restore();
      x.font = '900 ' + size + 'px ' + display;
      const numberWidth = x.measureText(km).width;
      write('km', 58, mono, 400, L + 8 + numberWidth, 500, muted);
      write(e.estimatedKm ? 'Distance from plan' : 'Logged distance', 25, body, 400, L, 556, muted);
      x.font = '800 50px ' + display; x.fillStyle = text;
      wrapText(x, day.run ? day.run.title : 'Unplanned run', L, 640, 900, 58);

      x.strokeStyle = line; x.lineWidth = 2; x.beginPath(); x.moveTo(L, 790); x.lineTo(R, 790); x.stroke();
      const values = [['TIME', recordTime(e.sec)], ['PACE / KM', DB.paceOf(e.km, e.sec)], ['AVG HR', e.hr || '—']];
      values.forEach((v, i) => { write(v[0], 22, mono, 400, L + i * 320, 845, muted); write(v[1], 44, mono, 400, L + i * 320, 914); });

      const label = report.best ? 'Fastest logged ' + km + ' km' : report.longest ? 'Longest logged run' : report.milestone ? report.milestone + ' km milestone' : 'Your log, to this run';
      const detail = report.best ? recordTime(report.best.gainSec) + ' quicker than your previous best' : report.longest ? '+' + loggedDistance(Number(report.longest.gainKm.toPrecision(12))) + ' km beyond your previous longest' : loggedDistance(report.totalKm) + ' km across ' + report.runCount + ' saved runs';
      write(label, 38, display, 800, L, 1012);
      write(detail, 27, body, 400, L, 1060, muted);

      // the block as a progress bar, lit at the leading edge
      if (day.blockId === 'marathon') {
        const weeks = (PLAN.blocks[0] && PLAN.blocks[0].weeks) || 30, frac = Math.min(1, day.week / weeks);
        write('WEEK ' + day.week + ' OF ' + weeks, 22, mono, 400, L, 1150, muted);
        x.textAlign = 'right';
        write(cd.days > 0 ? cd.days + (cd.days === 1 ? ' DAY' : ' DAYS') + ' TO THE GUN' : 'RACE DAY', 22, mono, 400, R, 1150, cd.days > 0 ? muted : red);
        x.textAlign = 'left';
        const bx = L, by = 1178, bw = R - L, end = bx + bw * frac;
        x.fillStyle = line; x.beginPath(); x.roundRect(bx, by, bw, 6, 3); x.fill();
        x.save(); x.shadowColor = rgba(redFill, .7); x.shadowBlur = 18;
        x.fillStyle = red; x.beginPath(); x.roundRect(bx, by, Math.max(6, end - bx), 6, 3); x.fill();
        x.beginPath(); x.arc(end, by + 3, 12, 0, Math.PI * 2); x.fill();
        x.restore();
      }

      write('THAT’S IN THE BANK.', 36, display, 900, L, 1262);
      x.textAlign = 'right';
      write((String(PLAN.race.city).split(',')[0] + ' · ' + fmtShort(PLAN.race.date)).toUpperCase(), 22, mono, 400, R, 1258, faint);
      x.textAlign = 'left';
      write('Whole-run log · ' + iso + (report.estimatedCount ? ' · includes plan-distance estimates' : ''), 20, body, 400, L, 1308, faint);

      // film grain over everything, as on the card
      const grain = document.createElement('canvas'); grain.width = grain.height = 180;
      const gx = grain.getContext('2d'), img = gx.createImageData(180, 180);
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.random() * 20;
      }
      gx.putImageData(img, 0, 0);
      x.fillStyle = x.createPattern(grain, 'repeat'); x.fillRect(0, 0, W, H);

      canvas.toBlob(blob => {
        if (!blob) return;
        const file = new File([blob], 'week-os-run-' + iso + '.png', {type:'image/png'});
        if (navigator.canShare && navigator.canShare({files:[file]}) && navigator.share) {
          navigator.share({files:[file]}).catch(() => showCardOverlay(canvas));
        } else showCardOverlay(canvas);
      }, 'image/png');
    });
  }

  function measure(x, font, text) {
    const prev = x.font; x.font = font;
    const w = x.measureText(text).width; x.font = prev;
    return w;
  }
  function wrapText(x, text, left, top, maxW, lineH) {
    const words = String(text).split(' ');
    let line = '', y = top;
    for (const w of words) {
      const probe = line ? line + ' ' + w : w;
      if (x.measureText(probe).width > maxW && line) {
        x.fillText(line, left, y); line = w; y += lineH;
      } else line = probe;
    }
    if (line) x.fillText(line, left, y);
  }
  function showCardOverlay(canvas) {
    const ov = el(
      '<dialog class="card-ov" aria-label="Run receipt">' +
      '<img alt="Run card — long-press to save">' +
      '<div class="card-note">Long-press the card to save or share it</div>' +
      '<div class="card-actions"><a class="card-save" download="week-os-run.png">Save image</a><button class="card-x" autofocus>Close</button></div></dialog>'
    );
    ov.querySelector('img').src = canvas.toDataURL('image/png');
    ov.querySelector('.card-save').href = ov.querySelector('img').src;
    ov.querySelector('.card-x').addEventListener('click', () => ov.close());
    ov.addEventListener('close', () => ov.remove(), {once:true});
    document.body.appendChild(ov);
    ov.showModal();
  }

  /* ---- the wax seal (v4.74): a week where every planned run happened ----
     Each planned run recorded at a real share of its distance
     (shapeRule.shortPct); a dropped Saturday buffer is rule 10, not a miss.
     Only for weeks that have ended or whose runs are all done. */
  const sealSeen = {};
  function weekSealed(anchor) {
    const d0 = DB.buildDay(anchor);
    if (d0.blockId !== 'marathon') return false;
    const r = PLAN.shapeRule || {}, exempt = r.shortExempt || [], today = todayISO();
    let runs = 0;
    for (let i = 0; i < 7; i++) {
      const iso = DB.addDays(anchor, i), day = DB.buildDay(iso);
      if (!day.run) continue;
      if (i === 5 && exempt.includes('sat')) continue;
      /* a run moved within the week counts where it was done (v5.10.2) */
      const plan = day.run.run.km, got = plannedRunRecorded(iso, day);
      if (!(got >= plan * (r.shortPct || 0.6))) return false;
      runs++;
    }
    return runs > 0;
  }
  function sealHTML(week) {
    const legend = (PLAN.hours && PLAN.hours.seal) || '';
    // a wax edge: a circle pushed in and out a little, the same way every time
    let edge = '';
    for (let k = 0; k <= 36; k++) {
      const a = (k / 36) * Math.PI * 2, rr = 44 + (k % 3 === 0 ? 2.4 : k % 2 ? -1.2 : 0.6);
      edge += (k ? ' L' : 'M') + (50 + rr * Math.cos(a)).toFixed(1) + ' ' + (50 + rr * Math.sin(a)).toFixed(1);
    }
    return '<span class="seal" role="img" aria-label="Week ' + week + ' sealed: every planned run happened">' +
      '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="sl-splash" cx="50" cy="50" r="46"/><path class="sl-wax" d="' + edge + ' Z"/>' +
      '<circle class="sl-ring" cx="50" cy="50" r="35"/><circle class="sl-ring" cx="50" cy="50" r="24"/>' +
      '<path id="sl-arc-' + week + '" d="M50 20 A30 30 0 1 1 49.9 20" fill="none"/>' +
      '<text class="sl-legend"><textPath href="#sl-arc-' + week + '" textLength="186" lengthAdjust="spacing">' + esc(legend.toUpperCase().replace(/U/g, 'V')) + ' · ' + roman(week) + ' ·</textPath></text>' +
      '<text class="sl-num" x="50" y="58">' + roman(week) + '</text></svg></span>';
  }

  /* The countdown wreath (v5.8). An Advent wreath keeps four Sundays and
     lights a candle on each; the race has its own four — 27 Dec, 3, 10 and
     17 January — and its centre candle, red, is lit at the gun on the
     fifth. From the first of those Sundays the countdown numeral on Today
     stands over the wreath: evergreen in the greys, white candles lit one
     a week, the red one waiting in the middle. Decorative, like the
     numeral above it. */
  function wreathHTML(cd, iso) {
    if (!cd || cd.past || cd.days > 28) return '';
    const lit = [1, 2, 3, 4].map((k) => cd.days <= 7 * (5 - k));
    const gun = DB.parseHM(String(PLAN.race.gun));
    const centre = cd.days === 0 && (iso < todayISO() || nowMin() >= gun);
    /* v5.10.1, redrawn: an evergreen ring seen from a little above, drawn
       back to front so the candles stand in the greenery rather than float
       over it; wax cylinders shaded round, the back two smaller; a flame
       on each lit wick, white at the heart, in a soft halo */
    const cx = 60, cy = 48, rx = 45, ry = 13.5, f = (v) => v.toFixed(2);
    const items = [];
    const ring = (dx, dy) => (a) => [cx + (rx + dx) * Math.cos(a), cy + (ry + dy) * Math.sin(a)];
    const outer = ring(7, 3.6), inner = ring(-7, -3.2);
    const half = (front) => {
      const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : 2 * Math.PI;
      const p = (fn, a) => f(fn(a)[0]) + ' ' + f(fn(a)[1]);
      return 'M' + p(outer, a0) + ' A' + (rx + 7) + ' ' + (ry + 3.6) + ' 0 0 1 ' + p(outer, a1) +
        ' L' + p(inner, a1) + ' A' + (rx - 7) + ' ' + (ry - 3.2) + ' 0 0 0 ' + p(inner, a0) + ' Z';
    };
    items.push({ z: -1e3, svg: '<path class="wr-body" d="' + half(false) + '"/>' });
    items.push({ z: cy, svg: '<path class="wr-body front" d="' + half(true) + '"/>' });
    /* the leaves: two rows round the ring, each laid along the curve and
       tipped in or out, smaller and darker towards the back */
    const rows = [[-5.2, 44, -1], [0, 52, 0], [5.2, 50, 1]];   // inner, crown, outer: offset, count, lean
    rows.forEach(([off, n, lean], ri) => {
      for (let i = 0; i < n; i++) {
        const sd = (k) => artSeed('wr:' + ri + ':' + i + ':' + k);
        const a = ((i + (ri % 2) * 0.5) / n) * Math.PI * 2 + (sd('a') - 0.5) * 0.1;
        const o = off + (sd('r') - 0.5) * 2.4;
        const x = cx + (rx + o) * Math.cos(a), y = cy + (ry + o * ry / rx) * Math.sin(a) - (ri === 1 ? 1.4 : 0);
        const depth = (Math.sin(a) + 1) / 2, sc = (0.8 + depth * 0.32) * (0.85 + sd('s') * 0.35);
        const tan = Math.atan2(ry * Math.cos(a), -rx * Math.sin(a)) * 180 / Math.PI;
        /* the outer row leans out and the inner in, so the ring's edge is
           ragged with leaves rather than ruled; the crown lies along it */
        const tilt = lean ? lean * (22 + sd('t') * 26) * (Math.sin(a) >= 0 ? 1 : -1) : (sd('t') - 0.5) * 30;
        const lift = ri === 1 ? 1 : 0;
        const tone = Math.min(3, Math.max(0, Math.round(depth * 2.2 + lift * 0.8 + (sd('c') - 0.5) * 1.4)));
        items.push({ z: y + 0.01 + ri * 0.003, svg: '<path class="wr-leaf t' + tone + '" transform="translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(tan + tilt) + ') scale(' + f(sc) + ')" d="M-1 0 C.8 -2.3 5 -2.6 8 0 C5 2.6 .8 2.3 -1 0 Z"/>' });
      }
    });
    /* the candles */
    const flame = (x, top, k) => {
      const fy = top - 2.2;
      return '<g class="wr-flame" style="--k:' + k + '"><circle class="wr-halo" cx="' + f(x) + '" cy="' + f(fy - 3.6) + '" r="7.5"/>' +
        '<path class="wr-fire" d="M' + f(x) + ' ' + f(fy - 8) + ' C' + f(x + 1.1) + ' ' + f(fy - 5.6) + ' ' + f(x + 2) + ' ' + f(fy - 3.4) + ' ' + f(x + 1.7) + ' ' + f(fy - 1.6) +
        ' C' + f(x + 1.4) + ' ' + f(fy - 0.2) + ' ' + f(x - 1.4) + ' ' + f(fy - 0.2) + ' ' + f(x - 1.7) + ' ' + f(fy - 1.6) +
        ' C' + f(x - 2) + ' ' + f(fy - 3.4) + ' ' + f(x - 1.1) + ' ' + f(fy - 5.6) + ' ' + f(x) + ' ' + f(fy - 8) + ' Z"/>' +
        '<path class="wr-core" d="M' + f(x) + ' ' + f(fy - 4.4) + ' C' + f(x + 0.9) + ' ' + f(fy - 3) + ' ' + f(x + 0.9) + ' ' + f(fy - 1.2) + ' ' + f(x) + ' ' + f(fy - 0.9) +
        ' C' + f(x - 0.9) + ' ' + f(fy - 1.2) + ' ' + f(x - 0.9) + ' ' + f(fy - 3) + ' ' + f(x) + ' ' + f(fy - 4.4) + ' Z"/></g>';
    };
    const candle = (x, base, h, w, on, red, k) => {
      const top = base - h, e = w * 0.2;
      return '<g class="wr-candle' + (red ? ' centre' : '') + (on ? ' on' : '') + '">' +
        '<path class="wr-wax" d="M' + f(x - w / 2) + ' ' + f(top) + ' L' + f(x - w / 2) + ' ' + f(base) + ' A' + f(w / 2) + ' ' + f(e) + ' 0 0 0 ' + f(x + w / 2) + ' ' + f(base) +
        ' L' + f(x + w / 2) + ' ' + f(top) + ' Z"/>' +
        '<ellipse class="wr-top" cx="' + f(x) + '" cy="' + f(top) + '" rx="' + f(w / 2) + '" ry="' + f(e) + '"/>' +
        (on ? '<path class="wr-drip" d="M' + f(x + w / 2 - 0.15) + ' ' + f(top) + ' L' + f(x + w / 2 - 0.15) + ' ' + f(top + 3.4) +
          ' Q' + f(x + w / 2 - 0.85) + ' ' + f(top + 4.8) + ' ' + f(x + w / 2 - 1.5) + ' ' + f(top + 3.2) + ' L' + f(x + w / 2 - 1.5) + ' ' + f(top + 0.6) + ' Z"/>' : '') +
        '<path class="wr-wick" d="M' + f(x) + ' ' + f(top) + ' L' + f(x + 0.3) + ' ' + f(top - 2.2) + '"/>' +
        (on ? flame(x + 0.3, top, k) : '') + '</g>';
    };
    /* four places round the ring, each at its own x so no flame stands in
       front of another; lit in turn, front-left, left, back-right, right */
    [110, 200, 290, 20].forEach((d, k) => {
      const a = d * Math.PI / 180, x = cx + rx * Math.cos(a), y = cy + ry * Math.sin(a), depth = (Math.sin(a) + 1) / 2;
      items.push({ z: y + 0.5, svg: candle(x, y - 0.6, 15 + depth * 4, 4.9 + depth * 1.1, lit[k], false, k) });
    });
    items.push({ z: cy - 0.5, svg: '<ellipse class="wr-dish" cx="' + cx + '" cy="' + (cy + 0.6) + '" rx="6.4" ry="2.1"/>' + candle(cx, cy, 25, 6.6, centre, true, 4) });
    items.sort((p, q) => p.z - q.z);
    return '<svg class="bb-wreath" viewBox="0 0 124 70" aria-hidden="true"><defs>' +
      '<linearGradient id="wr-wax-g" x1="0" x2="1"><stop offset="0" class="ww0"/><stop offset=".38" class="ww1"/><stop offset=".72" class="ww2"/><stop offset="1" class="ww3"/></linearGradient>' +
      '<linearGradient id="wr-red-g" x1="0" x2="1"><stop offset="0" class="wr0"/><stop offset=".38" class="wr1"/><stop offset=".72" class="wr2"/><stop offset="1" class="wr3"/></linearGradient>' +
      '<radialGradient id="wr-halo-g"><stop offset="0" class="wh0"/><stop offset=".45" class="wh1"/><stop offset="1" class="wh2"/></radialGradient></defs>' +
      items.map((it) => it.svg).join('') + '</svg>';
  }

  /* ---- "Previously": Monday opens with last week in one card ----
     Planned against recorded, day by day, drawn as ghost bars (the plan)
     with the recorded distance filled in, in the distance profile's
     colours (red hard, white long, grey easy). Honest both ways: a full
     week says so, a missed long run says so. Mondays only, marathon weeks
     only, plus the Monday after race week. */
  function buildPreviously(iso, day) {
    /* a look back needs a week that is over: previewing next Monday from
       Thursday must not call Sunday's long run "not recorded" (v5.11.2) */
    if (day.dayIndex !== 0 || iso > todayISO()) return null;
    const anchor = DB.addDays(iso, -7), d0 = DB.buildDay(anchor);
    if (d0.blockId !== 'marathon') return null;
    const fmt = (n) => String(Math.round(n * 10) / 10);
    let planned = 0, recorded = 0, runs = 0, ran = 0, extra = 0, top = 1;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const di = DB.addDays(anchor, i), dd = DB.buildDay(di);
      const plan = dd.run ? dd.run.run.km : 0;
      /* runs are counted where they were done: a moved run is one of the
         week's planned runs, not an extra, and its old day is not a miss */
      const rr = recordedRunsOn(di, dd), mv = runMoves(di, dd);
      const got = rr.reduce((n, r) => n + r.recorded, 0);
      planned += plan; recorded += got; top = Math.max(top, plan, got);
      if (plan) runs++;
      rr.forEach((r) => { if (r.recorded > 0) { if (r.extra) extra++; else ran++; } });
      const lead = dd.run && !mv.out ? dd.run : rr[0] && rr[0].run ? { title: rr[0].title, run: rr[0].run } : null;
      const cls = lead ? DB.runClass(lead) : 'rest';
      days.push({ plan, got, moved: mv.out, kind: cls === 'quality' || cls === 'race' ? 'hard' : cls === 'long' ? 'long' : 'easy', cls });
    }
    const last = days[6];
    const lrName = last.cls === 'race' ? 'the race' : 'long run';
    const lrLine = !last.plan ? '' : last.got >= last.plan * 0.9 ? lrName + ' banked'
      : last.got > 0 ? lrName + ' ' + fmt(last.got) + ' of ' + last.plan + ' km' : lrName + ' not recorded';
    const all = runs && ran === runs && recorded >= planned * 0.9;
    // A dropped Saturday buffer is rule 10 working, not a miss (PLAN.shapeRule).
    const exempt = ((PLAN.shapeRule && PLAN.shapeRule.shortExempt) || []).includes('sat');
    const bars = days.map((d, i) =>
      '<span class="pv-day ' + d.kind + (d.plan && !d.got && !d.moved && !(exempt && i === 5) ? ' miss' : '') + '"><span class="pv-track">' +
      (d.plan ? '<i class="pv-plan" style="height:' + (d.plan / top * 100).toFixed(1) + '%"></i>' : '') +
      (d.got ? '<i class="pv-got" style="height:' + (Math.min(d.got, top) / top * 100).toFixed(1) + '%"></i>' : '') +
      '</span><b>' + DAY_SHORT[i].slice(0, 1) + '</b></span>').join('');
    const card = el('<section class="previously' + (all ? ' full' : '') + '" aria-label="Last week">' +
      (weekSealed(anchor) ? sealHTML(d0.week) : '<span class="pv-num" aria-hidden="true">' + roman(d0.week) + '</span>') +
      '<div class="pv-kicker">PREVIOUSLY · WEEK ' + d0.week + '</div>' +
      '<div class="pv-km"><b>' + fmt(recorded) + '</b> of ' + fmt(planned) + ' km</div>' +
      /* a run on an unplanned day counts in the km, so the tally says so (v5.0.11) */
      '<div class="pv-line">' + ran + ' of ' + runs + ' runs' + (extra ? ' + ' + extra + ' extra' : '') + ' · ' +
      (all ? '<em>every run banked</em>' : esc(lrLine)) + '</div>' +
      '<div class="pv-bars" aria-hidden="true">' + bars + '</div>' +
      '<button class="pv-open">Open week ' + d0.week + ' <span aria-hidden="true">↗</span></button></section>');
    card.querySelector('.pv-open').addEventListener('click', () => {
      state.view = 'week'; state.weekAnchor = anchor; window.scrollTo(0, 0); render();
    });
    return card;
  }

  /* ---- the day wheel (v4.72): today as a 24-hour dial ----
     Midnight at the top. The scaffold (quiet blocks) is a thin inner ring;
     the sessions are the thick outer ring in their category colours, the run
     lit white when it is the long run and red when it is hard (§3). What is
     done burns bright, what is pending sits dim, what is skipped or moved is
     dashed. The night between lights out and waking is a dark band with a
     few stars, and on today a red hand points at NOW. The centre counts the
     day's sessions done. A picture with a spoken summary, not a control. */
  function roman(n) {
    let out = '', v = Math.floor(n);
    [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
      .forEach(([k, r]) => { while (v >= k) { out += r; v -= k; } });
    return out;
  }
  /* The day's motto from PLAN.hours: the marathon and the two post-race
     blocks are their own thing, otherwise the phase's. */
  function mottoFor(day) {
    const m = PLAN.hours && PLAN.hours.mottos;
    if (!m) return null;
    if (day.run && DB.runClass(day.run) === 'race' && /MARATHON/.test(day.run.title)) return m.race;
    if (day.blockId === 'recovery') return m.recovery;
    if (day.blockId !== 'marathon') return m.standing;
    return m[day.phase] || null;
  }
  /* A red-letter feast that falls on this date (PLAN.hours.feasts). */
  function feastOn(iso) {
    return ((PLAN.hours && PLAN.hours.feasts) || {})[iso.slice(5)] || '';
  }
  /* The moon at a phase (DB.moonPhase): the lit limb and the terminator
     ellipse, over a dark disc. */
  function moonSVG(cx, cy, r, mp, cls) {
    const p = mp.phase, rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
    const limb = mp.waxing ? 1 : 0, term = mp.waxing ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1);
    const top = cx.toFixed(1) + ' ' + (cy - r).toFixed(1), bot = cx.toFixed(1) + ' ' + (cy + r).toFixed(1);
    return '<g class="' + cls + '"><circle class="mo-dark" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r + '"/>' +
      (mp.lit > 0.02 ? '<path class="mo-lit" d="M' + top + ' A' + r + ' ' + r + ' 0 0 ' + limb + ' ' + bot + ' A' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + term + ' ' + top + ' Z"/>' : '') + '</g>';
  }
  /* A deterministic 0–1 value per key for the art: FNV-1a, then a murmur
     finaliser, because keys that differ only in their last character must
     still land far apart (stars clumped into strokes without it). */
  function artSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  }
  /* The clock's geometry (v4.91): a 360-unit square, midnight at the top. */
  const WHEEL_C = 180;
  function wheelPt(m, r) {
    const a = (m / 1440) * 2 * Math.PI - Math.PI / 2;
    return [WHEEL_C + r * Math.cos(a), WHEEL_C + r * Math.sin(a)];
  }
  /* The hand is drawn pointing at midnight and turned to the minute, so a
     new minute is a rotation the browser can ease, not a redraw. Its form
     is Breguet's: a fine shaft, a hollow moon ring that frames the sky at
     this moment, and a tapered point on the minute track. */
  function handAngle(n) { return (n / 1440) * 360; }
  function handSVG() {
    const C = WHEEL_C;
    return '<path class="dw-hand" d="M' + C + ' ' + (C - 60) + ' L' + C + ' ' + (C - 112.5) + ' M' + C + ' ' + (C - 125.5) + ' L' + C + ' ' + (C - 128) + '"/>' +
      '<circle class="dw-pomme" cx="' + C + '" cy="' + (C - 119) + '" r="6.5"/>' +
      '<path class="dw-point" d="M' + (C - 1.6) + ' ' + (C - 128) + ' L' + C + ' ' + (C - 156) + ' L' + (C + 1.6) + ' ' + (C - 128) + ' Z"/>';
  }
  /* ' · <place> time' while the sky is drawn from the race trip (PLAN.sky.away) */
  function placeTime(place) {
    return place && place.away && place.name ? '\u00a0· ' + place.name + ' time' : '';
  }

  /* ---- the run against the sky (v4.76) ----
     A ribbon of the real sky across the run's window, from the same almanac
     as the clock: night, twilight and day for the date and place, the sun
     on the horizon where it rises or sets, stars in the dark, the moon when
     it is up, and the run drawn across it in its own colour. The line
     underneath says what the light means for the run. */
  function runSkyLine(rs) {
    let s;
    if (rs.state === 'dark') s = 'dark the whole way';
    else if (rs.morning) {
      s = rs.state === 'light'
        ? (rs.margin <= 2 ? 'out as it rises' : rs.margin < 30 ? 'out ' + rs.margin + ' min after it' : 'daylight all the way')
        : (rs.startLight === 'twi' ? 'starts in the twilight' : 'starts in the dark') + (rs.lightKm ? ', sun up by km\u00a0' + rs.lightKm : '');
    } else {
      s = rs.state === 'light'
        ? (rs.margin <= 2 ? 'back as it sets' : rs.margin < 60 ? 'back ' + rs.margin + ' min before it' : 'daylight all the way')
        : (rs.startLight === 'day' ? 'into the dusk' : 'starts in the dusk') + (rs.darkKm ? ', dark by km\u00a0' + rs.darkKm : '');
    }
    return (rs.morning ? 'Sunrise ' : 'Sunset ') + DB.fmtHM(rs.event) + '\u00a0· ' + s + placeTime(rs.place);
  }
  /* how bright to paint the sky at a minute: the twilight ramp, plus the
     sun's height — brightest at solar noon, so a day is a curve, not a slab */
  function skyGlow(st, m) {
    const L = DB.lightLevel(st, m);
    const h = st && st.rise != null && st.set != null && m > st.rise && m < st.set ? Math.sin(Math.PI * (m - st.rise) / (st.set - st.rise)) : 0;
    return 0.02 + 0.15 * L + 0.17 * h;
  }
  /* ---- the sun's arc over the run (v4.77.2) ----
     Redrawn after the user's note that the ribbon "just doesn't look
     great": a flat grey box with a bar floating in it read as a progress
     bar, not a sky. Now it is the day's real sun: its arc from sunrise to
     sunset (height from DB.sunAltitude, on one scale for the whole year,
     so a December sun barely clears the horizon), a faint dome of daylight
     under it, the times where it meets the horizon, stars and the moon only
     in the dark. The run is lit on the arc at its own time and in its own
     colour (red hard, white long); a run in the dark sits on the dotted
     part below the horizon. On today, the sun itself rides the arc. */
  const RS_W = 320, RS_TOP = 6, RS_HZ = 44, RS_FLOOR = 8;
  /* the run's colour on the ribbon: red when hard, white when long (§3) */
  function skyKind(run) {
    const c = DB.runClass(run);
    return c === 'race' ? 'race' : c === 'quality' ? 'hard' : c === 'long' ? 'long' : 'easy';
  }
  function runSkyGeom(iso, rs, a, b) {
    const X = (m) => ((m - a) / (b - a)) * RS_W;
    const alt = (m) => DB.sunAltitude(iso, rs.place.lat, rs.st, m);
    const noonAlt = alt((rs.st.rise + rs.st.set) / 2);
    const kY = (RS_HZ - RS_TOP - 4) / Math.max(noonAlt, 40);
    const Y = (m) => { const h = alt(m); return h >= 0 ? RS_HZ - h * kY : Math.min(RS_HZ + RS_FLOOR, RS_HZ - h * kY * 0.6); };
    return { X, Y, alt, kY };
  }
  /* A shoe's tier, from the plan's own shoe list (v4.90): the run's shoe
     is matched by the end of a listed shoe's name ("Evo SL" of "Adidas Evo
     SL"), and its job says the tier — race red, quality white, easy grey. */
  function shoeTier(name) {
    const str = String(name || '');
    const s = PLAN.shoes.find((x) => { const w = x.shoe.split(' '); for (let k = 1; k <= w.length; k++) if (str.startsWith(w.slice(-k).join(' '))) return true; return false; });
    return !s ? 'easy' : /race/i.test(s.job) ? 'race' : /quality|MP/i.test(s.job) ? 'quality' : 'easy';
  }

  /* The session's shape (v4.90), drawn only from what the plan states.
     A quality run: the warm-up and every rep to one scale in minutes, the
     jogs between reps as dots because the plan does not set their length,
     and the rest of the window easy. A long run with marathon pace: its
     kilometres to scale, easy in white and the MP stretch in red, a range
     ("last 14–16") drawn solid for the certain part and faint for the
     rest. Anything the title does not describe gets no bar at all. */
  function sessionShapeHTML(r, kmTotal, quiet, opts) {
    opts = opts || {};
    const t = String(r.title || ''), d = String(r.detail || '');
    const cls = DB.runClass(r);
    const fmt = (n) => (n === Math.round(n) ? String(n) : n.toFixed(1));
    const segs = [];
    let cap = '', kind = '';
    if (cls === 'quality') {
      const rep = DB.repSpec(t);
      if (!rep) return '';
      const n = rep.n, min = rep.min;
      const wuM = d.match(/warm up (\d+) min/i), wu = wuM ? Number(wuM[1]) : 0;
      const zone = rep.zone === 3 ? 'MP' : 'Z4';
      const rest = Math.max(0, (r.endMin - r.startMin) - wu - n * min);
      if (wu) segs.push({ k: 'easy', u: wu });
      for (let j = 0; j < n; j++) { if (j) segs.push({ k: 'jog' }); segs.push({ k: 'hard', u: min }); }
      if (rest > 0) segs.push({ k: 'easy', u: rest });
      cap = (wu ? wu + '′ easy · ' : '') + (n > 1 ? n + ' × ' + min + '′ ' + zone + ', jog between' : min + '′ ' + zone) + ' · easy to ' + fmt(kmTotal) + '\u00a0km';
      kind = 'q';
    } else {
      const mp = DB.mpShape(t, kmTotal);
      if (!mp) return '';
      if (opts.iso) mp.pace = mpPaceFor(opts.iso).pace;
      if (mp.kind === 'tail') {
        const firm = kmTotal - mp.fromLate + 1, soft = mp.fromLate - mp.from;
        segs.push({ k: 'long', u: mp.from - 1 });
        if (soft) segs.push({ k: 'mp soft', u: soft });
        segs.push({ k: 'mp', u: firm });
        cap = 'km 1–' + (mp.from - 1) + ' easy · ' + (soft ? 'MP from km ' + mp.from + '–' + mp.fromLate : 'km ' + mp.from + '–' + fmt(kmTotal) + ' at MP') + ' ' + mp.pace;
      } else if (mp.kind === 'block') {
        const side = (kmTotal - mp.hi) / 2, soft = mp.hi - mp.lo;
        segs.push({ k: 'long', u: side });
        if (soft) segs.push({ k: 'mp soft', u: soft / 2 });
        segs.push({ k: 'mp', u: mp.lo });
        if (soft) segs.push({ k: 'mp soft', u: soft / 2 });
        segs.push({ k: 'long', u: side });
        cap = (mp.lo === mp.hi ? mp.lo : mp.lo + '–' + mp.hi) + ' km at MP ' + mp.pace + ', mid-run';
      } else {
        const easy = (kmTotal - mp.reps * mp.repKm) / (mp.reps + 1);
        if (!(easy > 0)) return '';
        for (let j = 0; j < mp.reps; j++) segs.push({ k: 'long', u: easy }, { k: 'mp', u: mp.repKm });
        segs.push({ k: 'long', u: easy });
        cap = mp.reps + ' × ' + mp.repKm + ' km at MP ' + mp.pace + ' within ' + fmt(kmTotal) + ', spacing yours';
      }
      kind = 'l';
      quiet = quiet && !opts.caption;   // on the run card the MP line above already says this in words
    }
    return '<figure class="sess-shape ' + kind + '" role="img" aria-label="' + esc('Session shape: ' + cap) + '">' +
      glassWindowHTML(segs, opts) + (quiet && kind === 'l' ? '' : '<figcaption>' + esc(cap) + '</figcaption>') + '</figure>';
  }

  /* The session as a stained-glass window (v5.1): a row of lancets with
     stone mullions, each segment glazed in its class — easy grey, long
     white, the hard reps and marathon pace in red glass, an uncertain
     range ("last 14–16") half-glazed. A jog of unstated length is a stone
     pier with an oculus. Before the run the glass is dark, with nothing
     behind it; once the run is done the light comes through, and on the
     moment it is done it floods in pane by pane, left to right, once. */
  let glassSeq = 0;
  function glassWindowHTML(segs, opts) {
    const id = 'sg' + (++glassSeq);
    const W = 320, H = 62, TOP = 3, B = H - 8, GAP = 2.2, JOG = 9;
    const jogs = segs.filter((g) => g.k === 'jog').length;
    const U = segs.reduce((n, g) => n + (g.u || 0), 0);
    if (!(U > 0)) return '';
    const scale0 = (W - jogs * JOG) / U;
    segs.forEach((g) => { if (g.k !== 'jog') g.n = Math.max(1, Math.round(g.u * scale0 / 11)); });
    const panes = segs.reduce((n, g) => n + (g.n || 0), 0);
    const scale = (W - jogs * JOG - (panes - 1 - jogs) * GAP) / U;
    const f = (v) => v.toFixed(2);
    let x = 0, k = 0, body = '', prevJog = true;
    segs.forEach((g) => {
      if (g.k === 'jog') {
        body += '<g class="ss-jog"><rect class="sg-pier" x="' + f(x + 1.5) + '" y="' + (TOP + 10) + '" width="' + f(JOG - 3) + '" height="' + (B - TOP - 10) + '" rx="1"/>' +
          '<circle class="sg-oculus" cx="' + f(x + JOG / 2) + '" cy="' + (TOP + 5) + '" r="2.6"/></g>';
        x += JOG; prevJog = true; return;
      }
      if (!prevJog) x += GAP;
      const w = g.u * scale / g.n;
      let glass = '';
      for (let j = 0; j < g.n; j++) {
        if (j) x += GAP;
        const s = TOP + 0.866 * w;
        const dd = 'M' + f(x) + ' ' + B + ' L' + f(x) + ' ' + f(s) + ' A' + f(w) + ' ' + f(w) + ' 0 0 1 ' + f(x + w / 2) + ' ' + TOP +
          ' A' + f(w) + ' ' + f(w) + ' 0 0 1 ' + f(x + w) + ' ' + f(s) + ' L' + f(x + w) + ' ' + B + ' Z';
        glass += '<path class="sg-pane" style="--k:' + (k++) + '" d="' + dd + '"/><path class="sg-quarry" d="' + dd + '" fill="url(#' + id + 'q)"/>' +
          '<path class="sg-light" d="' + dd + '" fill="url(#' + id + 'l)"/>';
        x += w;
      }
      body += '<g class="ss-seg ' + g.k + '"' + (/hard|mp/.test(g.k) && !/soft/.test(g.k) && opts.lit ? ' filter="url(#' + id + 'g)"' : '') + '>' + glass + '</g>';
      prevJog = false;
    });
    return '<svg class="sg' + (opts.lit ? ' lit' : '') + (opts.lit && opts.lighting ? ' lighting' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      '<defs><pattern id="' + id + 'q" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 V5 M0 0 H5"/></pattern>' +
      '<linearGradient id="' + id + 'l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sg-l0"/><stop offset=".55" class="sg-l1"/></linearGradient>' +
      '<filter id="' + id + 'g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      body + '<rect class="sg-sill" x="0" y="' + (B + 1.5) + '" width="' + W + '" height="3" rx="1.5"/></svg>';
  }

  function runSkyHTML(iso, run, cls, key, nowAt) {
    if (!run || run.startMin == null || !(run.endMin > run.startMin)) return '';
    const rs = DB.runSky(iso, run.startMin, run.endMin, run.run ? run.run.km : 0);
    if (!rs) return '';
    // the whole day of light, and the run, with a margin of night either side
    const a = Math.max(0, Math.min(rs.st.rise, run.startMin) - 90), b = Math.min(1439, Math.max(rs.st.set, run.endMin) + 90);
    const { X, Y, kY } = runSkyGeom(iso, rs, a, b);
    const f1 = (v) => v.toFixed(1);
    const uid = 'rs' + key + iso.replace(/-/g, '');
    const seedOf = (k) => artSeed(iso + ':rs:' + k);
    const pathOf = (from, to, step) => {
      let d = '';
      for (let m = from; ; m += step) { const t = Math.min(m, to); d += (d ? ' L' : 'M') + f1(X(t)) + ' ' + f1(Y(t)); if (t >= to) break; }
      return d;
    };
    const rx = X(rs.st.rise), sxs = X(rs.st.set);
    // night deepens either side of the day, strongest at the horizon
    let stops = '';
    for (let k = 0; k <= 40; k++) {
      const L = DB.lightLevel(rs.st, a + (b - a) * k / 40);
      stops += '<stop offset="' + (k / 40).toFixed(3) + '" class="rs-n" style="stop-opacity:' + (0.45 * (1 - L)).toFixed(3) + '"/>';
    }
    let sky = '<rect x="0" y="0" width="' + RS_W + '" height="' + RS_HZ + '" fill="url(#' + uid + 'g)"/>' +
      '<ellipse class="rs-glow" cx="' + f1(rx) + '" cy="' + RS_HZ + '" rx="46" ry="26" fill="url(#' + uid + 'h)"/>' +
      '<ellipse class="rs-glow" cx="' + f1(sxs) + '" cy="' + RS_HZ + '" rx="46" ry="26" fill="url(#' + uid + 'h)"/>';
    let night = '';
    for (let k = 0; k < 36; k++) {
      const m = a + (b - a) * seedOf(k);
      if (DB.lightLevel(rs.st, m) > 0.12) continue;
      night += '<circle class="rs-star' + (seedOf(k + 't') > 0.6 ? ' tw' : '') + '" style="--d:' + (seedOf(k + 'd') * 4).toFixed(2) +
        's" cx="' + f1(X(m)) + '" cy="' + f1(RS_TOP - 2 + seedOf(k + 'y') * (RS_HZ - RS_TOP - 8)) + '" r="' + (0.45 + seedOf(k + 's') * 0.6).toFixed(2) + '"/>';
    }
    // the moon, at its phase, over the darkest stretch it is up for
    const up = [];
    for (let m = a; m <= b; m += 5) if (DB.lightLevel(rs.st, m) < 0.2 && DB.moonUp(iso, m, rs.place)) up.push(m);
    if (up.length >= 4) night += moonSVG(Math.max(10, Math.min(RS_W - 10, X(up[Math.floor(up.length / 2)]))), RS_TOP + 4, 3.8, DB.moonPhase(iso), 'rs-moon');
    // the dome of daylight under the sun's arc
    const dome = pathOf(rs.st.rise, rs.st.set, 4) + ' Z';
    const arc = pathOf(a, b, 4);
    // where the arc meets the horizon: a tick and the time
    const edge = (x, m) => '<path class="rs-tick" d="M' + f1(x) + ' ' + (RS_HZ - 2) + ' L' + f1(x) + ' ' + (RS_HZ + 3) + '"/>' +
      '<text class="rs-hour" x="' + f1(Math.max(14, Math.min(RS_W - 14, x))) + '" y="' + (RS_HZ + RS_FLOOR + 9) + '">' + DB.fmtHM(m) + '</text>';
    // the run, lit on the arc, with its span marked on the horizon beneath
    const s0 = run.startMin, s1 = run.endMin;
    const runD = pathOf(s0, s1, 2);
    const runX0 = X(s0), runX1 = Math.max(X(s1), X(s0) + 3);
    const short = runX1 - runX0 < 8, mid = (s0 + s1) / 2;
    const runPath = '<path class="rs-curtain" d="' + runD + ' L' + f1(runX1) + ' ' + RS_HZ + ' L' + f1(runX0) + ' ' + RS_HZ + ' Z"/>' +
      (short ? '' : '<path class="rs-run" pathLength="1" d="' + runD + '"/>') +
      (short ? '<circle class="rs-cap end dot" cx="' + f1(X(mid)) + '" cy="' + f1(Y(mid)) + '" r="3.2"/>'
        : '<circle class="rs-cap" cx="' + f1(X(s0)) + '" cy="' + f1(Y(s0)) + '" r="2.3"/>' +
          '<circle class="rs-cap end" cx="' + f1(X(s1)) + '" cy="' + f1(Y(s1)) + '" r="2.3"/>');
    const nowOn = nowAt != null, nowIn = nowOn && nowAt >= a && nowAt <= b;
    const nowMark = nowOn ? '<g class="rs-nowg"' + (nowIn ? '' : ' style="display:none"') + '>' + runSkyNow(nowIn ? nowAt : a, X, Y, iso, rs) + '</g>' : '';
    const H = RS_HZ + RS_FLOOR + 12;
    return '<figure class="runsky rs-' + cls + (rs.morning ? ' rise' : ' set') + '" data-iso="' + iso + '" data-a="' + a + '" data-b="' + b + '"' + (nowOn ? ' data-now' : '') + '>' +
      '<svg viewBox="0 0 ' + RS_W + ' ' + H + '" aria-hidden="true"><defs>' +
      '<linearGradient id="' + uid + 'g">' + stops + '</linearGradient>' +
      '<radialGradient id="' + uid + 'h"><stop offset="0" class="rs-glow-a"/><stop offset="1" class="rs-glow-b"/></radialGradient>' +
      '<linearGradient id="' + uid + 'd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="rs-dome-a"/><stop offset="1" class="rs-dome-b"/></linearGradient>' +
      '<linearGradient id="' + uid + 'v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff"/></linearGradient>' +
      '<linearGradient id="' + uid + 'e"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".12" stop-color="#fff"/><stop offset=".88" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<mask id="' + uid + 'm" maskUnits="userSpaceOnUse" x="0" y="0" width="' + RS_W + '" height="' + RS_HZ + '"><rect x="0" y="0" width="' + RS_W + '" height="' + RS_HZ + '" fill="url(#' + uid + 'v)"/></mask>' +
      '<mask id="' + uid + 'x" maskUnits="userSpaceOnUse" x="0" y="-10" width="' + RS_W + '" height="' + (H + 10) + '"><rect x="0" y="-10" width="' + RS_W + '" height="' + (H + 10) + '" fill="url(#' + uid + 'e)"/></mask>' +
      '<clipPath id="' + uid + 'a"><rect x="0" y="-10" width="' + RS_W + '" height="' + (RS_HZ + 10) + '"/></clipPath>' +
      '<clipPath id="' + uid + 'b"><rect x="0" y="' + RS_HZ + '" width="' + RS_W + '" height="' + (RS_FLOOR + 4) + '"/></clipPath></defs>' +
      '<g mask="url(#' + uid + 'x)"><g class="rs-sky" mask="url(#' + uid + 'm)">' + sky + '</g>' + night +
      '<path class="rs-dome" d="' + dome + '" fill="url(#' + uid + 'd)"/>' +
      '<path class="rs-hz" d="M0 ' + RS_HZ + ' L' + RS_W + ' ' + RS_HZ + '"/>' +
      '<path class="rs-path" clip-path="url(#' + uid + 'a)" d="' + arc + '"/>' +
      '<path class="rs-path below" clip-path="url(#' + uid + 'b)" d="' + arc + '"/></g>' +
      edge(rx, rs.st.rise) + edge(sxs, rs.st.set) + runPath + nowMark + '</svg>' +
      '<figcaption class="rs-line">' + esc(runSkyLine(rs)) + '</figcaption></figure>';
  }
  /* on today the sun itself rides the arc; after dark, a faint mark on
     the dotted path below the horizon */
  function runSkyNow(n, X, Y, iso, rs) {
    const up = DB.sunAltitude(iso, rs.place.lat, rs.st, n) >= 0;
    return '<circle class="rs-sunnow' + (up ? '' : ' below') + '" cx="' + X(n).toFixed(1) + '" cy="' + Y(n).toFixed(1) + '" r="' + (up ? 4.6 : 2.4) + '"/>';
  }
  function refreshRunSky(n) {
    document.querySelectorAll('.runsky[data-now]').forEach((f) => {
      const g = f.querySelector('.rs-nowg');
      if (!g) return;
      const iso = f.dataset.iso, a = Number(f.dataset.a), b = Number(f.dataset.b);
      const place = DB.skyPlace(iso), st = place && DB.sunTimes(iso, place.lat, place.lon, place.offsetMin);
      if (!st || st.rise == null) return;
      const rs = { place, st };
      const { X, Y } = runSkyGeom(iso, rs, a, b);
      const on = n >= a && n <= b;
      g.style.display = on ? '' : 'none';
      if (on) g.innerHTML = runSkyNow(n, X, Y, iso, rs);
    });
  }

  /* The sky at a minute, for the Now card: the light, and whether the
     moon is up. */
  function skyNow(iso, n) {
    const place = DB.skyPlace(iso);
    const st = place ? DB.sunTimes(iso, place.lat, place.lon, place.offsetMin) : null;
    const light = st ? DB.lightAt(st, n) : 'day';
    return { light, moon: light !== 'day' && !!place && DB.moonUp(iso, n, place) };
  }
  /* part of the Now card's render key, so it redraws as the light changes */
  function skyKey(iso, n) { const s = skyNow(iso, n); return '|' + s.light + (s.moon ? 'm' : ''); }
  /* …as a glyph: the sun by day, the sun on the horizon in twilight, the
     moon at its phase when it is up at night, otherwise a star. */
  function skyGlyph(iso, n) {
    const s = skyNow(iso, n);
    let g = '';
    if (s.light === 'day') {
      for (let k = 0; k < 8; k++) {
        const t = k * Math.PI / 4;
        g += 'M' + (12 + 6.5 * Math.cos(t)).toFixed(1) + ' ' + (12 + 6.5 * Math.sin(t)).toFixed(1) + ' L' + (12 + 9.5 * Math.cos(t)).toFixed(1) + ' ' + (12 + 9.5 * Math.sin(t)).toFixed(1) + ' ';
      }
      g = '<path class="g-ray" d="' + g + '"/><circle class="g-sun" cx="12" cy="12" r="4.2"/>';
    } else if (s.light === 'twi') {
      for (let k = 1; k < 6; k++) {
        const t = Math.PI + k * Math.PI / 6;
        g += 'M' + (12 + 7 * Math.cos(t)).toFixed(1) + ' ' + (16 + 7 * Math.sin(t)).toFixed(1) + ' L' + (12 + 10 * Math.cos(t)).toFixed(1) + ' ' + (16 + 10 * Math.sin(t)).toFixed(1) + ' ';
      }
      g = '<path class="g-ray" d="' + g + '"/><path class="g-sun" d="M7 16 A5 5 0 0 1 17 16 Z"/><path class="g-hz" d="M2 16.5 L22 16.5"/>';
    } else if (s.moon) {
      g = moonSVG(12, 12, 7.5, DB.moonPhase(iso), 'g-moon');
    } else {
      g = '<path class="g-star" d="M12 3 L13.6 10.4 L21 12 L13.6 13.6 L12 21 L10.4 13.6 L3 12 L10.4 10.4 Z"/>';
    }
    return '<svg class="nn-sky ' + s.light + '" viewBox="0 0 24 24" aria-hidden="true">' + g + '</svg>';
  }
  /* a few fixed stars behind the Now card after dark — still, not twinkling:
     the card is data, and only the art moves */
  function nnStarsHTML(iso, n) {
    const light = skyNow(iso, n).light;
    if (light === 'day') return '';
    let s = '';
    for (let k = 0; k < (light === 'night' ? 22 : 8); k++) {
      const x = 10 + artSeed(iso + ':nn:' + k) * 340, y = 8 + artSeed(iso + ':nn:' + k + 'y') * 114;   // kept off the card's edge
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.5 + artSeed(iso + ':nn:' + k + 'r') * 0.8).toFixed(2) + '"/>';
    }
    return '<svg class="nn-stars" viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + s + '</svg>';
  }
  /* The sundial (v5.3). The Now card carries a horizontal sundial engraved
     faintly behind it, set for the place (home, or Nicosia for the race
     trip): hour lines from VI to VI laid out as a real dial lays them out
     (tan θ = sin φ · tan 15t, so they crowd toward noon), the gnomon on the
     noon line, and the gnomon's shadow where the real sun puts it — along
     the hour line of the true solar time, as long as the sun is low. While
     the sun is down the dial is dark and casts nothing. Art behind data:
     faint, aria-hidden, and moved each minute without a re-render. */
  /* a small dial in the card's lower right corner (v5.9.1: it was half the
     card, under the text and the button) — fixed size, whatever the card's
     height */
  const DIAL = { w: 150, h: 78, cx: 84, cy: 74, R: 62, g: 20 };
  function dialShadow(iso, n) {
    const pl = DB.skyPlace(iso);
    if (!pl) return null;
    const st = DB.sunTimes(iso, pl.lat, pl.lon, pl.offsetMin);
    if (st.rise == null || st.set == null) return null;
    const alt = DB.sunAltitude(iso, pl.lat, st, n);
    if (alt == null || alt < 0.6) return null;
    const rad = Math.PI / 180, t = (n - (st.rise + st.set) / 2) / 60;
    const ang = Math.atan2(Math.sin(pl.lat * rad) * Math.sin(15 * t * rad), Math.cos(15 * t * rad)) / rad;
    return { ang, len: Math.min(DIAL.R - 14, DIAL.g / Math.tan(alt * rad)) };
  }
  /* the shadow widens a little as it lengthens (the penumbra), and fades
     from the gnomon's foot to its tip */
  function dialShadowPath(sh) {
    const { cx, cy } = DIAL, w = Math.max(1.8, Math.min(4.6, 1.6 + sh.len / 15));
    return 'M' + (cx - 1.4) + ' ' + cy + ' L' + (cx - w).toFixed(1) + ' ' + (cy - sh.len).toFixed(1) + ' Q' + cx + ' ' + (cy - sh.len - w).toFixed(1) + ' ' + (cx + w).toFixed(1) + ' ' + (cy - sh.len).toFixed(1) + ' L' + (cx + 1.4) + ' ' + cy + ' Z';
  }
  function nnDialHTML(iso, n) {
    const pl = DB.skyPlace(iso), lat = pl ? pl.lat : 52;
    const { w, h, cx, cy, R } = DIAL, rad = Math.PI / 180, sl = Math.sin(lat * rad), band = R - 13;
    const ha = (hr) => Math.atan2(sl * Math.sin(15 * (hr - 12) * rad), Math.cos(15 * (hr - 12) * rad)) / rad;
    const pt = (a, r) => (cx + r * Math.sin(a * rad)).toFixed(1) + ' ' + (cy - r * Math.cos(a * rad)).toFixed(1);
    let lines = '', ticks = '', nums = '';
    for (let hr = 6; hr <= 18; hr += 0.5) {
      const a = ha(hr);
      if (hr % 1 === 0) lines += 'M' + pt(a, 9) + ' L' + pt(a, band) + ' ';
      ticks += 'M' + pt(a, band) + ' L' + pt(a, band - (hr % 1 ? 2.5 : 4.5)) + ' ';
    }
    [[9, 'IX'], [12, 'XII'], [15, 'III']].forEach(([hr, r]) => {
      const [x, y] = pt(ha(hr), R - 6.5).split(' ');
      nums += '<text x="' + x + '" y="' + (Number(y) + 2.6) + '" transform="rotate(' + ha(hr).toFixed(1) + ' ' + x + ' ' + y + ')">' + r + '</text>';
    });
    const sh = dialShadow(iso, n);
    const arc = (r) => 'M' + (cx - r) + ' ' + cy + ' A' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + cy;
    return '<svg class="nn-dial' + (sh ? ' sunlit' : '') + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<defs><linearGradient id="nd-shade" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="nd-s0"/><stop offset="1" class="nd-s1"/></linearGradient></defs>' +
      '<path class="nd-face" d="' + arc(R) + ' Z"/>' +
      '<path class="nd-rim" d="' + arc(R) + ' ' + arc(band) + '"/>' +
      '<path class="nd-lines" d="' + lines + '"/><path class="nd-ticks" d="' + ticks + '"/><g class="nd-nums">' + nums + '</g>' +
      '<path class="nd-shadow" d="' + (sh ? dialShadowPath(sh) + '" transform="rotate(' + sh.ang.toFixed(2) + ' ' + cx + ' ' + cy + ')' : '') + '"/>' +
      '<path class="nd-gnomon" d="M' + (cx - 1.8) + ' ' + cy + ' L' + cx + ' ' + (cy - 16) + ' L' + (cx + 1.8) + ' ' + cy + ' Z"/></svg>';
  }
  function refreshDial(iso, n) {
    const svg = document.querySelector('.nownext .nn-dial'), path = svg && svg.querySelector('.nd-shadow');
    if (!path) return;
    const sh = dialShadow(iso, n);
    svg.classList.toggle('sunlit', !!sh);
    if (!sh) { path.setAttribute('d', ''); path.removeAttribute('transform'); return; }
    path.setAttribute('d', dialShadowPath(sh));
    path.setAttribute('transform', 'rotate(' + sh.ang.toFixed(2) + ' ' + DIAL.cx + ' ' + DIAL.cy + ')');
  }

  /* ---- the day clock (v4.91): a statement piece ----
     An astronomical watch face for one day, read from the outside in:
       · the canonical hours engraved round the rim, the clock hours and a
         quarter-hour minute track on the bezel;
       · the real sky as a ring, shaded continuously by the sun's actual
         height (DB.sunAltitude), with twilight, stars in the dark, the sun
         at its rising and setting and the moon at its highest, its path
         from moonrise to moonset dotted outside;
       · the day's sessions on their own track, each wearing its emblem,
         and the fixed life of the day as a hairline inside it;
       · a ring of lights, one per session, lit as each is done;
       · a medallion of rose-window tracery holding the count, the date
         engraved beneath it, a gloria when the day is complete.
     Today, a Breguet hand points at now and a small comet circles the
     medallion once a minute. Every mark is data or its frame. */
  function dayWheelHTML(day, done, iso, isToday, ovr) {
    /* a session moved in is on the clock at its own hours too (v5.8.3) */
    const moved = getMoveIn(iso).filter((m) => m.start && m.end).map((m) => ({ id: m.id, title: m.title, cat: m.cat, run: m.run || null, doable: true,
      start: m.start, end: m.end, startMin: DB.parseHM(m.start), endMin: DB.parseHM(m.end) }));
    const blocks = day.blocks.concat(moved).filter((b) => b.endMin > b.startMin).sort((a, b) => a.startMin - b.startMin);
    if (!blocks.length) return '<span hidden></span>';
    const C = WHEEL_C, RN = 119, RS_IN = 107, RS_OUT = 131, R_S = 94, R_Q = 81, R_P = 71, R_M = 62;
    const ang = (m) => (m / 1440) * 2 * Math.PI - Math.PI / 2;
    const pt = (m, r) => (C + r * Math.cos(ang(m))).toFixed(2) + ' ' + (C + r * Math.sin(ang(m))).toFixed(2);
    const xy = (m, r) => pt(m, r).split(' ').map(Number);
    const arc = (a, b, r, sweep) => {
      if (b <= a) b += 1440;
      return 'M' + pt(a, r) + ' A' + r + ' ' + r + ' 0 ' + (b - a > 720 ? 1 : 0) + ' ' + (sweep === 0 ? 0 : 1) + ' ' + pt(b, r);
    };
    const off = (b) => !!(ovr && (ovr.skip[b.id] || ovr.moved[b.id]));
    const n = isToday ? nowMin() : null;

    /* the bezel: the minute track, quarter hours to the hour to every three */
    let bezel = '<circle class="dw-bez" cx="' + C + '" cy="' + C + '" r="157"/><circle class="dw-bez in" cx="' + C + '" cy="' + C + '" r="143.5"/>';
    for (let q = 0; q < 96; q++) {
      const m = q * 15, hr = q % 4 === 0, major = q % 12 === 0;
      bezel += '<path class="dw-tick' + (major ? ' major' : hr ? ' hr' : '') + '" d="M' + pt(m, major ? 147.5 : hr ? 150 : 152.8) + ' L' + pt(m, 157) + '"/>';
    }
    for (let h = 0; h < 24; h += 3) {
      const [x, y] = xy(h * 60, 140.5);
      bezel += '<text class="dw-hour" x="' + x.toFixed(1) + '" y="' + (y + 2.6).toFixed(1) + '">' + String(h).padStart(2, '0') + '</text>';
    }
    /* the canonical hours engraved round the rim: the upper names ride an
       arc over the top, the lower ones an arc under the bottom, so every
       name stands the right way up */
    const canon = ((PLAN.hours && PLAN.hours.canonical) || []).reduce((o, [h, nm]) => (o[h] = nm, o), {});
    const upA = 16.5 * 60, upB = 7.5 * 60 + 1440, loA = 7.5 * 60, loB = 16.5 * 60;
    let labels = '<path id="dw-up" d="' + arc(upA, upB % 1440, 165) + '" fill="none"/>' +
      '<path id="dw-lo" d="M' + pt(loB, 172.5) + ' A172.5 172.5 0 0 0 ' + pt(loA, 172.5) + '" fill="none"/>';
    Object.keys(canon).forEach((h) => {
      const m = Number(h) * 60;
      const upper = m >= upA || m <= loA;
      const frac = upper ? (((m - upA) + 1440) % 1440) / (upB - upA) : (loB - m) / (loB - loA);
      labels += '<text class="dw-canon"><textPath href="#dw-' + (upper ? 'up' : 'lo') + '" startOffset="' + (frac * 100).toFixed(2) + '%">' + esc(canon[h]) + '</textPath></text>';
    });

    /* the sky ring: a conic gradient sampled from the sun's height every
       ten minutes, masked to the ring behind the drawing */
    let sky = '', skyBg = '', sunLine = '', moonLit = null;
    const place = DB.skyPlace(iso);
    const st = place ? DB.sunTimes(iso, place.lat, place.lon, place.offsetMin) : null;
    if (st && st.rise != null && st.set != null) {
      const noonAlt = DB.sunAltitude(iso, place.lat, st, (st.rise + st.set) / 2) || 1;
      const level = (m) => {
        const alt = DB.sunAltitude(iso, place.lat, st, m);
        if (alt != null && alt >= 0) return 0.45 + 0.55 * Math.min(1, alt / noonAlt);
        return 0.9 * DB.lightLevel(st, m);
      };
      const stops = [];
      let last = -1;
      for (let m = 0; m <= 1440; m += 10) {
        const L = Math.round(level(m % 1440) * 50) / 50;
        if (L !== last || m === 1440) { stops.push('color-mix(in srgb, var(--sky-d) ' + Math.round(L * 100) + '%, var(--chrome-bg)) ' + (m / 4).toFixed(1) + 'deg'); last = L; }
      }
      skyBg = '<div class="dw-skyring" aria-hidden="true" style="background: conic-gradient(' + stops.join(', ') + ')"></div>';
      const dawn = st.dawn != null ? st.dawn : st.rise, dusk = st.dusk != null ? st.dusk : st.set;
      const nightLen = ((dawn - dusk) + 1440) % 1440;
      const seedOf = (k) => artSeed(iso + ':' + k);
      /* the stars, in the dark only: bright ones, faint dust, a few that twinkle */
      const nStars = Math.round(nightLen / 22);
      for (let k = 0; k < nStars; k++) {
        const m = (dusk + nightLen * (0.03 + 0.94 * seedOf(k))) % 1440, r = RS_IN + 3 + (RS_OUT - RS_IN - 6) * seedOf(k + 'r');
        const [x, y] = xy(m, r), big = seedOf(k + 's');
        sky += '<circle class="dw-star' + (big > 0.62 ? ' tw' : '') + (big < 0.35 ? ' dust' : '') + '" style="--d:' + (seedOf(k + 'd') * 5).toFixed(2) + 's" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) +
          '" r="' + (big < 0.35 ? 0.45 : 0.6 + big * 0.9).toFixed(2) + '"/>';
      }
      /* the horizon, where the sun meets it: a hairline across the ring */
      [st.rise, st.set].forEach((m) => { sky += '<path class="dw-horizon" d="M' + pt(m, RS_IN) + ' L' + pt(m, RS_OUT) + '"/>'; });
      /* the moon where it really is, its path dotted outside the ring */
      const mp = DB.moonPhase(iso), ma = DB.moonArc(iso, place);
      if (ma.semi > 20 && ma.semi < 700) sky += '<path class="dw-moonarc" pathLength="1" d="' + arc(ma.rise, ma.set, 133.8) + '"/>';
      let mAt = ma.transit;
      [st.rise, st.set].forEach((sm) => {
        const d = ((((mAt - sm) % 1440) + 1440 + 720) % 1440) - 720;
        if (Math.abs(d) < 50) mAt = (sm + (d < 0 ? -50 : 50) + 1440) % 1440;
      });
      const [mx, my] = pt(mAt, RN).split(' ').map(Number);
      sky += '<g class="dw-moonwrap"><circle class="dw-moonhalo" fill="url(#dw-halo)" cx="' + mx + '" cy="' + my + '" r="' + (13 + 6 * mp.lit).toFixed(1) + '"/>' + moonSVG(mx, my, 6.8, mp, 'dw-moon') + '</g>';
      moonLit = Math.round(mp.lit * 100);
      /* the sun at its rising and its setting, a half disc on the horizon */
      [st.rise, st.set].forEach((m) => {
        const [sx, sy] = xy(m, RN);
        let rays = '';
        for (let k = 0; k < 12; k++) {
          const a = k * Math.PI / 6, r0 = k % 2 ? 5.4 : 5.2, r1 = k % 2 ? 7.4 : 9;
          rays += 'M' + (sx + r0 * Math.cos(a)).toFixed(2) + ' ' + (sy + r0 * Math.sin(a)).toFixed(2) + ' L' + (sx + r1 * Math.cos(a)).toFixed(2) + ' ' + (sy + r1 * Math.sin(a)).toFixed(2) + ' ';
        }
        sky += '<g class="dw-sun"><circle class="dw-sunglow" fill="url(#dw-halo)" cx="' + sx + '" cy="' + sy + '" r="15"/><path d="' + rays + '"/><circle cx="' + sx + '" cy="' + sy + '" r="3.4"/></g>';
      });
      sunLine = 'sunrise ' + DB.fmtHM(st.rise) + ' · sunset ' + DB.fmtHM(st.set) + placeTime(place);
    } else {
      skyBg = '<div class="dw-skyring" aria-hidden="true" style="background: color-mix(in srgb, var(--sky-d) 60%, var(--chrome-bg))"></div>';
    }

    /* the sessions on their track, each with its emblem; the fixed life of
       the day as a hairline inside */
    let track = '<circle class="dw-groove" cx="' + C + '" cy="' + C + '" r="' + R_S + '"/>', fixed = '', embs = '';
    let total = 0, got = 0, runAt = '';
    const sessions = [], emb = [];
    blocks.forEach((b) => {
      const a = b.startMin + 2, z = Math.max(a + 3, b.endMin - 2);
      if (b.doable) {
        const isRun = day.run && b.id === day.run.id;
        const rc = isRun ? DB.runClass(day.run) : '';
        const colour = isRun ? (rc === 'quality' || rc === 'race' ? 'var(--accent)' : rc === 'long' ? 'var(--text)' : 'var(--cat-run)') : (CAT_VAR[b.cat] || 'var(--t2)');
        const isDone = !!done[b.id] || (isRun && (getRunLogEntry(iso) || {}).sec > 0);
        if (!off(b)) { total++; if (isDone) got++; sessions.push({ colour, isDone }); }
        if (isRun) runAt = b.start;
        const k = (b.startMin / 1440).toFixed(3);
        track += '<path class="dw-s' + (isDone ? ' done' : '') + (off(b) ? ' off' : '') + (isRun ? ' run' : '') + (isToday && n >= b.startMin && n < b.endMin ? ' now' : '') +
          '" d="' + arc(a, z, R_S) + '"' + (off(b) ? '' : ' pathLength="1"') + ' style="stroke:' + colour + ';--k:' + k + '"/>';
        emb.push({ m: (b.startMin + b.endMin) / 2, kind: isRun && rc === 'race' ? 'laurel' : emblemKind(b),
          cls: (isDone ? ' done' : '') + (off(b) ? ' off' : ''), style: '--c:' + colour + ';--k:' + k });
      } else if (!/lights out|sleep/i.test(b.title)) {
        fixed += '<path class="dw-q" d="' + arc(a, z, R_Q) + '" pathLength="1" style="stroke:' + (CAT_VAR[b.cat] || 'var(--t3)') + ';--k:' + (b.startMin / 1440).toFixed(3) + '"/>';
      }
    });
    /* each emblem sits at the middle of its session, but two short sessions
       back to back (reading at 21:00 and 22:00) would stack their roundels:
       ease neighbours apart along the track until a roundel's width clears */
    const SEP = 58;
    emb.sort((x, y) => x.m - y.m);
    for (let pass = 0; pass < 24; pass++) {
      let moved = false;
      for (let k = 0; k + 1 < emb.length; k++) {
        const gap = emb[k + 1].m - emb[k].m;
        if (gap < SEP - 0.01) { const d = (SEP - gap) / 2; emb[k].m -= d; emb[k + 1].m += d; moved = true; }
      }
      if (!moved) break;
    }
    emb.forEach((e) => {
      const [ex, ey] = xy(e.m, R_S);
      embs += '<g class="dw-emb' + e.cls + '" style="' + e.style + '">' +
        '<circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="8.6"/>' +
        '<g class="dw-e" transform="translate(' + (ex - 5.6).toFixed(2) + ' ' + (ey - 5.6).toFixed(2) + ') scale(.4667)">' + (EMBLEMS[e.kind] || EMBLEMS.fleuron) + '</g></g>';
    });

    /* a ring of lights, one per session, lit as each is done */
    let lights = '';
    if (total) {
      const gap = total > 1 ? 7 : 0, span = 360 / total;
      sessions.sort((x, y) => (y.isDone ? 1 : 0) - (x.isDone ? 1 : 0)).forEach((sx, k) => {
        const a = (k * span + gap / 2) * 4, z = ((k + 1) * span - gap / 2) * 4;
        lights += total > 1
          ? '<path class="dw-light' + (sx.isDone ? ' lit' : '') + '" style="--p:' + k + '" d="' + arc(a, z, R_P) + '"/>'
          : '<circle class="dw-light' + (sx.isDone ? ' lit' : '') + '" style="--p:0" cx="' + C + '" cy="' + C + '" r="' + R_P + '"/>';
      });
    } else lights = '<circle class="dw-light" cx="' + C + '" cy="' + C + '" r="' + R_P + '"/>';

    /* the medallion: rose-window tracery, the count, the date engraved */
    let rose = '<circle class="dw-med" cx="' + C + '" cy="' + C + '" r="' + R_M + '"/>';
    let tracery = '<circle cx="' + C + '" cy="' + C + '" r="' + (R_M - 4) + '"/><circle cx="' + C + '" cy="' + C + '" r="21"/>';
    for (let k = 0; k < 12; k++) {
      const [px, py] = xy(k * 120, 39);
      tracery += '<circle cx="' + px.toFixed(2) + '" cy="' + py.toFixed(2) + '" r="17"/>';
      tracery += '<path d="M' + pt(k * 120 + 60, 21) + ' L' + pt(k * 120 + 60, R_M - 4) + '"/>';
    }
    rose += '<g class="dw-tracery">' + tracery + '</g>';
    /* a finished day earns a gloria: a burst of fine rays from behind the
       medallion, out past the lights, turning very slowly */
    let gloria = '';
    if (total && got === total) {
      let rays = '';
      for (let k = 0; k < 72; k++) rays += 'M' + pt(k * 20, 63) + ' L' + pt(k * 20, k % 3 === 0 ? 86 : k % 3 === 1 ? 70 : 76) + ' ';
      gloria = '<g class="dw-gloria"><circle class="dw-glow" fill="url(#dw-halo)" cx="' + C + '" cy="' + C + '" r="92"/><path d="' + rays + '"/></g>';
    }
    const [yy, mo, dd] = iso.split('-').map(Number);
    const engraved = roman(dd) + ' · ' + roman(mo) + ' · ' + roman(yy);
    const motto = '<path id="dw-arc" d="M' + pt(1440 * 0.667, 54) + ' A54 54 0 0 0 ' + pt(1440 * 0.333, 54) + '" fill="none"/>' +
      '<text class="dw-motto"><textPath href="#dw-arc" startOffset="50%">' + engraved + '</textPath></text>';

    let hand = '', sec = '';
    if (isToday) {
      hand = '<g class="dw-handg" style="transform: rotate(' + handAngle(n).toFixed(2) + 'deg)">' + handSVG() + '</g>';
      const secs = new Date().getSeconds();
      sec = '<g class="dw-sec" style="--s:' + secs + '"><path class="dw-sectrail" d="' + arc(1440 - 70, 1440 - 1, R_M + 0.5) + '"/>' +
        '<circle class="dw-secdot" cx="' + C + '" cy="' + (C - R_M - 0.5) + '" r="1.7"/></g>';
    }

    const cats = [];
    blocks.forEach((b) => { if (b.doable && !cats.includes(b.cat)) cats.push(b.cat); });
    const rcl = day.run ? DB.runClass(day.run) : '';
    const runSwatch = rcl === 'quality' || rcl === 'race' ? 'var(--accent)' : rcl === 'long' ? 'var(--text)' : CAT_VAR.run;
    const legend = cats.map((c) => '<span><i class="lg-e" style="color:' + (c === 'run' ? runSwatch : CAT_VAR[c] || 'var(--t2)') + '">' +
      emblemSVG(c === 'run' && rcl === 'race' ? 'laurel' : emblemKind({ cat: c, title: '' }), 'lg') + '</i>' +
      esc(c === 'xt' ? 'cross-train' : c === 'run' && rcl === 'race' ? 'race' : c === 'run' && rcl === 'long' ? 'long run' : c === 'run' && rcl === 'quality' ? 'quality run' : c) + '</span>').join('');
    const label = 'Your day as a 24-hour clock: ' + total + ' sessions, ' + got + ' done' + (runAt ? '; run at ' + runAt : '') +
      (sunLine ? '; ' + sunLine : '') + (moonLit != null ? '; the moon ' + moonLit + '% lit' : '') + '.';
    return '<figure class="daywheel' + (total && got === total ? ' complete' : '') + (isToday ? ' live' : '') + '" role="img" aria-label="' + esc(label) + '">' +
      '<div class="dw-dial">' + skyBg +
      '<svg viewBox="0 0 360 360" aria-hidden="true"><defs><radialGradient id="dw-halo"><stop offset="0" class="dw-h0"/><stop offset=".45" class="dw-h1"/><stop offset="1" class="dw-h2"/></radialGradient></defs>' +
      '<g class="dw-bezel">' + bezel + '</g><g class="dw-labels">' + labels + '</g>' +
      '<g class="dw-skyart"><circle class="dw-skyedge" cx="' + C + '" cy="' + C + '" r="' + RS_OUT + '"/><circle class="dw-skyedge" cx="' + C + '" cy="' + C + '" r="' + RS_IN + '"/>' + sky + '</g>' +
      '<g class="dw-fixed">' + fixed + '</g><g class="dw-track">' + track + '</g><g class="dw-lights">' + lights + '</g>' +
      gloria + '<g class="dw-embs">' + embs + '</g>' + hand + rose + sec + motto +
      (total
        ? '<text class="dw-count" x="' + C + '" y="' + (C + 8) + '">' + got + '<tspan class="dw-of">/' + total + '</tspan></text>' +
          '<text class="dw-cap" x="' + C + '" y="' + (C + 24) + '">SESSIONS DONE</text>'
        : '<text class="dw-count rest" x="' + C + '" y="' + (C + 6) + '">REST</text>' +
          '<text class="dw-cap" x="' + C + '" y="' + (C + 24) + '">NOTHING TO TICK</text>') + '</svg></div>' +
      (sunLine ? '<p class="dw-sunline" aria-hidden="true">' + sunLine + '</p>' : '') +
      (legend ? '<figcaption aria-hidden="true">' + legend + '</figcaption>' : '') + '</figure>';
  }

  /* ---- week-progress ring: banked vs planned run km this week ---- */
  function weekRingHTML(iso) {
    const wk = DB.weekKm(bankedDone, mondayOf(iso), bankedLog, runMoves);
    if (!wk.planned) return '';
    const pct = Math.min(1, wk.done / wk.planned);
    const C = 2 * Math.PI * 13;
    const fmt = (n) => (n === Math.round(n) ? n : n.toFixed(1));
    return '<span class="wkring" role="img" aria-label="' + fmt(wk.done) + ' of ' +
      fmt(wk.planned) + ' km run this week">' +
      '<svg viewBox="0 0 32 32"><circle class="rg-bg" cx="16" cy="16" r="13"/>' +
      '<circle class="rg-fg" cx="16" cy="16" r="13" stroke-dasharray="' + C.toFixed(1) +
      '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '"/></svg>' +
      '<span class="rg-t"><b>' + fmt(wk.done) + '</b>/' + fmt(wk.planned) + ' km <small>this week</small></span></span>';
  }

  /* ---- emblems (v4.84) ----
     Every activity carries a small engraved emblem, as the margins of a
     Book of Hours carry theirs: the winged foot of Mercury for a run and
     a laurel wreath for a race, Fortitude's column for the gym, the lamp
     of learning for study, a speech scroll for German, an open book for
     reading, an hourglass for work and a compass rose for the journey to
     it, a goblet at table, a lyre for free time, a ball for basketball,
     and for the day's own hours a rising sun, a crescent moon, a drop of
     water. Monoline, drawn in the activity's own category colour. */
  const EMBLEMS = {
    foot: '<path d="M5.5 20H15.8C18.2 20 19.9 18.9 19.9 17.5 19.9 16.6 19.2 16.1 18.2 15.9L13.2 14.9 12 11.6H8.6V15.4C6.8 15.7 5.5 17.3 5.5 20Z"/><path d="M9 12.3C8.7 8.4 6.6 5.6 2.8 4.1 3.2 6.1 4.1 7.5 5.4 8.4 4.2 8.5 3.1 8.2 2.2 7.6 2.9 9.9 4.6 11.1 6.5 11.5 5.6 12 4.4 12.2 3.3 12 4.6 13.5 6.8 14 9 13.4"/><path d="M8.6 16.8H12.8"/>',
    laurel: '<path d="M12 20.5C6.5 19.5 3.8 14.5 5.2 8.5M12 20.5C17.5 19.5 20.2 14.5 18.8 8.5"/><path d="M5.2 8.5c-1.6-.6-2.2-2.2-1.6-3.6 1.4.6 2 2.2 1.6 3.6zM4.7 13c-1.7-.3-2.6-1.8-2.3-3.3 1.5.4 2.4 1.9 2.3 3.3zM7 17c-1.7.1-3-1.1-3.1-2.6 1.6-.1 2.9 1.1 3.1 2.6zM18.8 8.5c1.6-.6 2.2-2.2 1.6-3.6-1.4.6-2 2.2-1.6 3.6zM19.3 13c1.7-.3 2.6-1.8 2.3-3.3-1.5.4-2.4 1.9-2.3 3.3zM17 17c1.7.1 3-1.1 3.1-2.6-1.6-.1-2.9 1.1-3.1 2.6z"/><path d="M10 21.5L12 20 14 21.5"/>',
    column: '<path d="M5 3.5H19V5.8H5Z"/><path d="M6.5 5.8C6.5 7 7 7.6 7.8 7.6H16.2C17 7.6 17.5 7 17.5 5.8M8 7.6V18M10.7 7.6V18M13.3 7.6V18M16 7.6V18M6.5 18H17.5M5 20.5H19"/>',
    lamp: '<path d="M3.5 14.5C3.5 12 7 11 11 11H14.5L20.2 8.6C21 8.3 21.6 9.1 21 9.7L16 14.5Z"/><path d="M20.9 7.3C19.9 6.1 20.1 4.7 21 3.1 22 4.7 22.2 6.1 21.3 7.3M3.8 13C1.8 12.6 1.6 10.2 3.5 10M8.2 14.5L7.2 17.5H13.2L12.2 14.5M9.5 11C9.5 9.8 11.5 9.8 11.5 11"/>',
    scroll: '<path d="M6.5 3.5H18.5C19.9 3.5 19.9 6.5 18.5 6.5H6.5M6.5 3.5C5.1 3.5 5.1 6.5 6.5 6.5M5.5 20.5H17.5C18.9 20.5 18.9 17.5 17.5 17.5H5.5M5.5 20.5C4.1 20.5 4.1 17.5 5.5 17.5M7.5 6.5V17.5M17 6.5V17.5"/><path d="M9.8 9.5H14.8M9.8 12H14.8M9.8 14.5H13.2"/>',
    book: '<path d="M12 6.5C9.5 5 6 4.8 3 5.6V18.6C6 17.8 9.5 18 12 19.5 14.5 18 18 17.8 21 18.6V5.6C18 4.8 14.5 5 12 6.5ZM12 6.5V19.5"/><path d="M5.5 9C7.2 8.7 8.8 8.9 10 9.5M5.5 12C7.2 11.7 8.8 11.9 10 12.5M14 9.5C15.2 8.9 16.8 8.7 18.5 9M14 12.5C15.2 11.9 16.8 11.7 18.5 12"/>',
    hourglass: '<path d="M6 3H18M6 21H18M7.5 3C7.5 8.5 11 9.5 11 12 11 14.5 7.5 15.5 7.5 21M16.5 3C16.5 8.5 13 9.5 13 12 13 14.5 16.5 15.5 16.5 21"/><path d="M9.3 19.6C10.3 17.9 13.7 17.9 14.7 19.6ZM12 13V16.5"/>',
    goblet: '<path d="M6.5 3.5H17.5C17.5 8.5 15.5 11 12 11 8.5 11 6.5 8.5 6.5 3.5Z"/><path d="M7.1 6.2H16.9M12 11V18M9.5 18H14.5M8 20.5H16"/>',
    lyre: '<path d="M8 20C4.2 16.5 4 10.5 6.2 6.8 6.9 5.6 6.2 4.2 5 4.4M16 20C19.8 16.5 20 10.5 17.8 6.8 17.1 5.6 17.8 4.2 19 4.4M5.8 9.5H18.2M7 20H17M10 9.5V20M12 9.5V20M14 9.5V20"/>',
    ball: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12H20.5M12 3.5V20.5M6.2 5.8C9.2 8.8 9.2 15.2 6.2 18.2M17.8 5.8C14.8 8.8 14.8 15.2 17.8 18.2"/>',
    sunrise: '<path d="M2.5 17.5H21.5M7 17.5A5 5 0 0 1 17 17.5M12 8.8V6.3M6.4 11.6 4.7 9.9M17.6 11.6 19.3 9.9M4.3 15H2.6M19.7 15H21.4M7.5 20.5H16.5"/>',
    moon: '<path d="M16 20.2A8.5 8.5 0 1 1 16 3.8 6.6 6.6 0 1 0 16 20.2Z"/><path d="M19.3 6.2 19.8 7.7 21.3 8.2 19.8 8.7 19.3 10.2 18.8 8.7 17.3 8.2 18.8 7.7Z"/>',
    compass: '<path d="M12 2.5 13.6 10.4 21.5 12 13.6 13.6 12 21.5 10.4 13.6 2.5 12 10.4 10.4Z"/><path d="M8.3 8.3 12 12 15.7 8.3M8.3 15.7 12 12 15.7 15.7" opacity=".55"/>',
    drop: '<path d="M12 3C12 3 5.5 10.5 5.5 14.5 5.5 18 8.5 21 12 21S18.5 18 18.5 14.5C18.5 10.5 12 3 12 3Z"/><path d="M8.9 15C8.9 16.8 10.2 18.1 12 18.1"/>',
    fleuron: '<path d="M12 12C9 9 9 5 12 3.5 15 5 15 9 12 12 15 9 19 9 20.5 12 19 15 15 15 12 12 15 15 15 19 12 20.5 9 19 9 15 12 12 9 15 5 15 3.5 12 5 9 9 9 12 12Z"/>',
  };
  function emblemKind(b) {
    const t = String(b.title || '');
    switch (b.cat) {
      case 'run': return b.run && DB.runClass(b) === 'race' ? 'laurel' : 'foot';
      case 'gym': return 'column';
      case 'xt': return 'ball';
      case 'study': return 'lamp';
      case 'german': return 'scroll';
      case 'reading': return 'book';
      case 'meal': return 'goblet';
      case 'free': return 'lyre';
      case 'work': return /commute|home/i.test(t) ? 'compass' : 'hourglass';
      default:
        return /wake|alarm/i.test(t) ? 'sunrise' : /lights out|sleep/i.test(t) ? 'moon' : /shower/i.test(t) ? 'drop'
          : /travel|fly|walk|^to /i.test(t) ? 'compass' : 'fleuron';
    }
  }
  function emblemSVG(kind, cls) {
    return '<svg class="emb ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (EMBLEMS[kind] || EMBLEMS.fleuron) + '</svg>';
  }
  /* an emblem's ink: a run keeps its class (red hard, white long), every
     other activity its category colour */
  function emblemTone(b) {
    if (b.run) {
      const c = DB.runClass(b);
      if (c === 'race' || c === 'quality') return 'var(--accent)';
      if (c === 'long') return 'var(--text)';
    }
    return CAT_VAR[b.cat] || CAT_VAR.routine;
  }

  function buildCard(b, done, iso, opts) {
    opts = opts || {};
    const isDone = !!done[b.id];
    const cat = CAT_VAR[b.cat] || CAT_VAR.routine;
    if (opts.movedOut) return attachUndoMove(iso, b);
    const expanded = state.expanded === b.id;
    const legDrop = !!(opts.moved && legDropFor(b, iso));
    const legRe = legDrop ? new RegExp(PLAN.moveRules.legPattern, 'i') : null;
    const dose = b.plan && !opts.moved ? legDose(iso, b) : 'full';
    const liftDay = liftDayOf(iso, opts.moved);
    /* the border's sprig for this session (v5.2): a flower once done, a
       closed bud if its time passed unticked, a bare twig if skipped */
    const bloomed = isDone || !!(b.run && (getRunLogEntry(iso) || {}).sec > 0);
    const vine = opts.skipped ? 'skip' : bloomed ? 'done' : opts.past ? 'bud' : 'ahead';
    const vineTone = b.run ? emblemTone(b) : cat;
    const card = el(
      '<div class="tl-card' + (isDone ? ' done' : '') + (opts.skipped ? ' skipped' : '') + (opts.current ? ' current' : '') + (opts.just ? ' just' : '') +
        (opts.past ? ' past' : '') + (opts.slim ? ' slim' : '') + '" style="--cat:' + cat + '">' +
      '<span class="c-emb' + (emblemKind(b) === 'laurel' ? ' race' : '') + '">' + emblemSVG(emblemKind(b)) + '</span>' +
      '<div class="c-main">' +
      '<div class="c-time">' + b.start + (b.end && b.end !== b.start ? '–' + b.end : '') +
      (opts.current ? ' <span class="nowflag">· NOW</span>' : '') +
      (opts.past && !isDone && !opts.skipped && !opts.slim ? ' <span class="c-late">· not ticked</span>' : '') + '</div>' +
      '<div class="c-title">' + tt(b.title) + '</div>' +
      /* the day's run lives on the run card above; its row here is a slim
         pointer that keeps the run's ⋯ actions (move, niggle, ill) (v4.88) */
      (opts.slim
        ? '<div class="c-runref">' + esc((b.run ? b.run.km + ' km · ' + b.run.shoe : '')) + '<button class="c-up" aria-label="Go to the run card">Run card ↑</button></div>'
        : '<div class="c-detail">' + detailHTML(b.detail, iso + '|' + b.id, false) + '</div>') +
      /* the category is said by the emblem and the colour; only a state
         (skipped, moved) earns a label now (v4.88) */
      (opts.skipped || opts.moved ? '<div class="c-cat">' + (opts.skipped ? 'skipped' : '') + (opts.skipped && opts.moved ? ' · ' : '') +
        (opts.moved ? 'moved from ' + esc(fmtShort(opts.moved.fromIso)) : '') + '</div>' : '') +
      (legDrop ? '<div class="mv-note">' + esc(PLAN.moveRules.legNote) + '</div>' : '') +
      (b.table && !opts.slim ? paceTableHTML(b.table) : '') +
      (b.plan ? '<div class="c-sess"><details class="session-plan" data-disclosure="' + esc(iso + '|' + b.id + '|plan') + '"' + (openDetails.has(iso + '|' + b.id + '|plan') ? ' open' : '') + '><summary>' + b.plan.length + ' exercises' +
        (dose !== 'full' ? ' <em class="dose-tag">' + (dose === 'half' ? 'legs halved' : 'upper only') + '</em>' : '') +
        '</summary><div class="c-plan">' + (opts.moved ? b.plan : dosedPlan(iso, b)).map((p) => {
        let w = '';
        if (b.cat === 'gym') {
          const key = exKey(p.ex);
          const last = lastWeight(key, liftDay, iso);
          const editing = state.wtEdit && state.wtEdit.block === b.id && state.wtEdit.ex === key;
          w = editing
            ? '<input class="xw-in" inputmode="decimal" data-ex="' + key + '" value="' +
              (last ? last.kg : '') + '" aria-label="Weight for ' + esc(p.ex) + '">'
            : '<button class="xw' + (last && last.d === iso && DB.liftDay(last) === liftDay ? ' logged' : '') + '" data-ex="' + key +
              '" title="' + (last ? 'last logged ' + last.d : 'log weight') + '">' +
              (last ? fmtKg(last.kg) : '· kg') + '</button>';
        }
        if (legRe && legRe.test(p.ex)) {
          return '<div class="xr drop"><span class="xn">' + esc(p.ex) + '</span><span class="xs">drop this week</span></div>';
        }
        if (p.off) return '<div class="xr drop"><span class="xn">' + esc(p.ex) + '</span><span class="xs">not today</span></div>';
        return '<div class="xr"><span class="xn">' + esc(p.ex) + '</span>' +
          '<span class="xs">' + esc(p.sets) + '</span>' + w + '</div>';
      }).join('') + '</div></details>' +
      /* one way in: the list for a glance, Focus for the session (v4.88) */
      (b.cat === 'gym' && !opts.moved && !opts.skipped ? '<button class="session-focus-open compact" data-focus-id="' + esc(b.id) + '">Focus <span aria-hidden="true">↗</span></button>' : '') + '</div>' : '') +
      (opts.just && isDone && (b.cat !== 'run' || opts.moved) ? '<div class="completion-note" role="status">✓ Session banked</div>' : '') +
      (expanded ? '<div class="c-actions">' +
        (opts.skipped ? '<button data-act="unskip">Unskip</button>' : '<button data-act="skip">Skip</button>') +
        (opts.moved ? '<button data-act="return">Return to ' + esc(fmtShort(opts.moved.fromIso)) + '</button>'
                    : '<button data-act="movepick" aria-expanded="' + (state.movePick === b.id) + '">Move to…</button>') +
        (b.cat === 'run' && !opts.moved
          ? '<button data-act="niggle">Niggle — rest 2 days</button>' +
            '<button data-act="illweek">Ill — rest to Sunday</button>'
          : '') +
        '</div>' +
        (state.movePick === b.id && !opts.moved ? '<div class="c-move" role="group" aria-label="Move ' + esc(b.title) + ' to">' +
          moveTargets(iso, b).map((t) => '<button data-move-to="' + t.iso + '"><b>' + esc(t.label) + '</b>' +
            (t.clash ? '<small>' + esc(t.clash) + '</small>' : '<small>free</small>') +
            (t.legDrop ? '<small class="mv-warn">upper + core only</small>' : '') + '</button>').join('') +
          (b.cat === 'run' ? '<p class="mv-runlog">A day that already has a run keeps one run log between them.</p>' : '') + '</div>' : '') : '') +
      '</div>' +
      '<div class="c-side">' +
      (iso > todayISO() && !isDone || opts.slim ? '' : '<button class="tick' + (isDone ? ' on' : '') + '" aria-pressed="' + isDone + '" aria-label="' + (isDone ? 'Mark not done: ' : 'Mark done: ') + esc(b.title) + '">✓ <span>' + (isDone ? 'Done' : 'Mark done') + '</span></button>') +
      '<button class="more-btn" aria-label="Actions">⋯</button>' +
      '</div></div>'
    );
    const focusBtn = card.querySelector('.session-focus-open');
    if (focusBtn) focusBtn.addEventListener('click', () => openSessionFocus(b, iso, focusBtn, liftDay));
    const upBtn = card.querySelector('.c-up');
    if (upBtn) upBtn.addEventListener('click', () => {
      const hero = document.querySelector('.hero');
      if (!hero) return;
      const inset = document.querySelector('.topbar').getBoundingClientRect().height + 12;
      window.scrollTo({ top: hero.getBoundingClientRect().top + window.scrollY - inset, behavior: 'auto' });
    });
    const tickEl = card.querySelector('.tick');
    if (tickEl) tickEl.addEventListener('click', () => {
      if (!isDone) state.justTicked = b.id;       // animate on tick-on only
      if (!isDone && b.cat === 'gym') momentCurtain(tickEl);
      toggleDone(iso, b.id);
      render();
      if (!isDone && b.cat === 'gym' && getDone(iso)[b.id]) bankMoment('gym', iso, { id: b.id, title: b.title });
    });
    card.querySelector('.more-btn').addEventListener('click', () => {
      state.expanded = expanded ? null : b.id;
      state.movePick = null;
      render();
    });
    card.querySelectorAll('[data-move-to]').forEach((btn) => btn.addEventListener('click', () => {
      moveBlock(iso, b, btn.getAttribute('data-move-to'));
      state.expanded = null; state.movePick = null;
      render();
    }));
    card.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-act');
      if (act === 'skip') setSkip(iso, b.id, true);
      if (act === 'unskip') setSkip(iso, b.id, false);
      if (act === 'movepick') { state.movePick = state.movePick === b.id ? null : b.id; render(); return; }
      if (act === 'return') returnMoved(iso, b.id);
      if (act === 'niggle') skipRunDays(iso, 2);
      if (act === 'illweek') skipRunDays(iso, 7 - DB.dayIndex(iso));
      state.expanded = null; state.movePick = null;
      render();
    }));
    card.querySelectorAll('.xw').forEach((btn) => btn.addEventListener('click', () => {
      state.wtEdit = { block: b.id, ex: btn.getAttribute('data-ex') };
      render();
    }));
    card.querySelectorAll('.xw-in').forEach((inp) => {
      let doneWith = false;
      const commit = () => {
        if (doneWith) return;
        doneWith = true;
        const v = parseFloat(String(inp.value).replace(',', '.'));
        if (isFinite(v) && v > 0 && v < 500) saveWeight(inp.getAttribute('data-ex'), iso, v, liftDay);
        state.wtEdit = null;
        render();
      };
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); }
        if (e.key === 'Escape') { doneWith = true; state.wtEdit = null; render(); }
      });
      inp.addEventListener('blur', commit);
    });
    card.dataset.vine = vine;
    card.style.setProperty('--vc', vineTone);
    if (opts.just && bloomed) card.dataset.bloom = '1';
    return card;
  }

  function movedLabel(iso, id) {
    const t = movedTarget(iso, getOvr(iso), id);
    const di = DB.dayIndex(t);
    return t === DB.addDays(iso, 1) ? 'tomorrow' : DAY_SHORT[di].charAt(0) + DAY_SHORT[di].slice(1).toLowerCase() + ' ' + fmtShort(t);
  }
  function attachUndoMove(iso, b) {
    const cat = CAT_VAR[b.cat] || CAT_VAR.routine;
    const card = el(
      '<div class="tl-card skipped" style="--cat:' + cat + '">' +
      '<div class="c-main"><div class="c-time">' + b.start + '–' + b.end + '</div>' +
      '<div class="c-title">' + tt(b.title) + '</div>' +
      '<div class="moved-tag">→ moved to ' + esc(movedLabel(iso, b.id)) + '</div></div>' +
      '<div class="c-side"><button class="more-btn" aria-label="Undo move">↩</button></div></div>'
    );
    card.querySelector('.more-btn').addEventListener('click', () => { undoMove(iso, b.id); render(); });
    return card;
  }

  /* The skyline: all 30 weeks as one shape — planned km as phase-coloured
     bars, banked km filled inside them, key days flagged, race starred. */
  /* ---- the night sky (v4.72): every run of the block as a star ----
     "Built one run at a time. Each one leaves a mark" — drawn literally. Left
     to right is the calendar; each day's height is fixed by its date, so the
     sky never reshuffles. A run that happened is a star sized by its
     distance: easy runs grey, long runs white with a halo, hard ones red
     (§3). Planned runs still ahead are faint points, so the sky fills in as
     the block does. The recorded long runs are joined into one constellation,
     a thin beam marks today, and the race is a red sun on the horizon —
     Nicosia's sunrise comes five minutes after the gun. */
  /* ---- the firmament of the block (v4.92) ----
     The thirty weeks as one night sky, left to right, drawn like a plate
     from an astronomical atlas:
       · depth: a black zenith falling to a faint horizon, the future
         veiled beyond NOW, and the race's dawn reddening the far right;
       · the Milky Way in three layers — a wide glow, a brighter core and a
         dark dust lane — thick with its own tiny stars;
       · a field of background stars in three magnitudes;
       · every recorded run as a star: size from its distance, a soft
         halo, diffraction spikes on the long runs, red for the hard ones;
       · the long runs joined as a constellation, the lines stopping
         short of each star as on a star chart;
       · a comet on each new longest run, its tail as long as the gain;
       · the moon each week at its real phase along the top;
       · the race: a sunrise over low hills at the gun, the waning moon
         still up above it.
     Every mark is data or ground. */
  function skyHTML(journey) {
    const W = 360, H = 190, HZ = 158, today = todayISO();
    const days = journey.weeks.reduce((all, w) => all.concat(w.days), []);
    if (!days.length) return '';
    const n = days.length;
    const X = (i) => 14 + (i / (n - 1)) * (W - 50);
    const seed = artSeed;
    const f1 = (v) => v.toFixed(1);
    let field = '', way = '', halos = '', spikes = '', stars = '', comets = '', lines = '', moons = '', ahead = '';
    let todayX = null, maxKm = 0;
    /* background field: three magnitudes, denser near the Milky Way */
    for (let k = 0; k < 150; k++) {
      const x = seed('f' + k) * W, y = 22 + Math.pow(seed('fy' + k), 1.25) * (HZ - 26), m = seed('fm' + k);
      field += '<circle class="sk-f' + (m > 0.93 ? ' b' : m > 0.6 ? ' m' : '') + '" cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + (m > 0.93 ? 0.85 : m > 0.6 ? 0.55 : 0.35) + '"/>';
    }
    /* the Milky Way rising across the block: glow, core, dust lane, and its stars */
    const wy = (t) => HZ - 30 - t * (HZ - 64) + Math.sin(t * Math.PI * 1.6 + 0.4) * 11;
    let wp = '', lane = '';
    for (let k = 0; k <= 30; k++) {
      const t = k / 30, x = t * W;
      wp += (k ? ' L' : 'M') + f1(x) + ' ' + f1(wy(t));
      lane += (k ? ' L' : 'M') + f1(x) + ' ' + f1(wy(t) + 3 + Math.sin(t * 9) * 2.2);
    }
    way = '<path class="sk-way wide" d="' + wp + '" filter="url(#sk-blur-l)"/><path class="sk-way core" d="' + wp + '" filter="url(#sk-blur-m)"/>';
    for (let k = 0; k < 320; k++) {
      const t = seed('w' + k), g = (seed('wg' + k) + seed('wh' + k) + seed('wi' + k) - 1.5) * 20;
      way += '<circle class="sk-wd" cx="' + f1(t * W) + '" cy="' + f1(wy(t) + g) + '" r="' + (0.25 + seed('wr' + k) * 0.4).toFixed(2) + '"/>';
    }
    way += '<path class="sk-lane" d="' + lane + '" filter="url(#sk-blur-s)"/>';
    /* the moon each week, at its real phase, along the top */
    journey.weeks.forEach((w, k) => {
      const iso = DB.addDays(w.start, 3), mp = DB.moonPhase(iso), x = X(k * 7 + 3);
      const full = mp.lit > 0.93, nw = mp.lit < 0.07;
      moons += '<g class="sk-mo' + (full ? ' full' : nw ? ' new' : '') + '" style="--i:' + k + ';--t:' + (x / W).toFixed(3) + '">' +
        (full ? '<circle class="sk-mohalo" fill="url(#sk-hw)" cx="' + f1(x) + '" cy="10" r="8"/>' : '') + moonSVG(x, 10, 3, mp, 'sk-moon') + '</g>';
    });
    /* the runs */
    const spine = [];
    days.forEach((d, i) => {
      const x = X(i);
      if (d.iso === today) todayX = x;
      if (!d.planned && !d.recorded) return;
      const kind = d.cls === 'quality' || d.cls === 'race' ? 'hard' : d.cls === 'long' ? 'long' : 'easy';
      const band = kind === 'long' ? [30, 66] : kind === 'hard' ? [58, 98] : [88, HZ - 16];
      const y = band[0] + seed(d.iso) * (band[1] - band[0]);
      const t = (x / W).toFixed(3);
      if (d.recorded > 0) {
        const r = Math.max(0.8, Math.min(3.2, Math.sqrt(d.recorded) * 0.66));
        /* every mark of a day's star carries its date; the one a banked
           moment is bringing in waits, unlit, for the meteor (v5.18) */
        const mark = ' data-iso="' + d.iso + '"' + (state.moment && state.moment.kind === 'run' && state.moment.iso === d.iso ? ' data-hold' : '');
        halos += '<circle class="sk-halo ' + kind + '"' + mark + ' style="--t:' + t + '" cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r * (kind === 'easy' ? 3 : 4.6)) + '" fill="url(#sk-h' + (kind === 'hard' ? 'r' : 'w') + ')"/>';
        /* the brightest carry diffraction spikes: four tapered needles */
        if (kind === 'long' || d.recorded >= 21) {
          const L = r * 2.8 + 2.5, w = 0.32;
          const needle = (x0, y0, x1, y1, px, py) => 'M' + f1(x0) + ' ' + f1(y0) + ' L' + (x + px).toFixed(2) + ' ' + (y + py).toFixed(2) + ' L' + f1(x1) + ' ' + f1(y1) + ' L' + (x - px).toFixed(2) + ' ' + (y - py).toFixed(2) + ' Z';
          spikes += '<path class="sk-spike"' + mark + ' style="--t:' + t + '" d="' + needle(x - L, y, x + L, y, 0, w) + ' ' + needle(x, y - L, x, y + L, w, 0) + '"/>';
        }
        stars += '<circle class="sk-star ' + kind + (seed(d.iso + 't') > 0.62 ? ' tw' : '') + '"' + mark + ' style="--t:' + t + ';--d:' + (seed(d.iso + 'd') * 6).toFixed(2) + 's" cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '"/>';
        if (kind === 'long') spine.push([x, y, r]);
        if (d.recorded > maxKm) {
          if (maxKm > 0) {
            const gain = d.recorded - maxKm, len = 8 + Math.min(30, gain * 3.2);
            comets += '<path class="sk-comet" pathLength="1"' + mark + ' style="--t:' + t + '" d="M' + f1(x - len * 0.93) + ' ' + f1(y - len * 0.37) + ' L' + f1(x - r) + ' ' + f1(y - r * 0.4) + '"/>';
          }
          maxKm = d.recorded;
        }
      } else if (d.iso > today) {
        ahead += '<circle class="sk-ahead' + (kind === 'hard' ? ' hard' : kind === 'long' ? ' long' : '') + '" cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + (kind === 'long' ? 1.1 : 0.8) + '"/>';
      }
    });
    /* the constellation: segments that stop short of each star */
    for (let k = 1; k < spine.length; k++) {
      const [ax, ay, ar] = spine[k - 1], [bx, by, br] = spine[k], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
      if (L < ar + br + 6) continue;
      const ux = dx / L, uy = dy / L, ga = ar + 3.5, gb = br + 3.5;
      lines += '<path class="sk-line" pathLength="1" style="--t:' + (ax / W).toFixed(3) + '" d="M' + f1(ax + ux * ga) + ' ' + f1(ay + uy * ga) + ' L' + f1(bx - ux * gb) + ' ' + f1(by - uy * gb) + '"/>';
    }
    /* the race: the sun rising over low hills at the gun, rays like a window */
    const sunX = X(n - 1) + 4;
    let rays = '';
    for (let k = 0; k < 15; k++) {
      const a = Math.PI + (k + 0.5) * (Math.PI / 15), r0 = 20, r1 = k % 2 ? 34 : 46;
      rays += 'M' + f1(sunX + r0 * Math.cos(a)) + ' ' + f1(HZ + r0 * Math.sin(a)) + ' L' + f1(sunX + r1 * Math.cos(a)) + ' ' + f1(HZ + r1 * Math.sin(a)) + ' ';
    }
    let hills = 'M0 ' + (HZ + 2);
    for (let k = 0; k <= 36; k++) {
      const x = k * 10, h = 2.5 + Math.sin(k * 0.55) * 1.6 + Math.sin(k * 1.7 + 1) * 1 + (k > 28 ? (k - 28) * 0.5 : 0);
      hills += ' L' + x + ' ' + f1(HZ - h + 2);
    }
    hills += ' L' + W + ' ' + H + ' L0 ' + H + ' Z';
    const ran = days.filter((d) => d.recorded > 0).length;
    const shooting = [[228, 40, 0], [176, 82, 9], [276, 26, 17]].map(([x, y, s]) =>
      '<g class="sk-shoot" style="--s:' + s + 's"><path d="M' + x + ' ' + y + ' L' + (x + 46) + ' ' + (y + 18) + '"/><circle cx="' + (x + 46) + '" cy="' + (y + 18) + '" r=".9"/></g>').join('');
    const raceMoon = '<g class="sk-racemoon"><circle fill="url(#sk-hw)" cx="' + f1(sunX - 56) + '" cy="' + (HZ - 84) + '" r="13"/>' + moonSVG(sunX - 56, HZ - 84, 4.4, DB.moonPhase(days[n - 1].iso), 'sk-moon race') + '</g>';
    const veil = todayX != null ? '<rect class="sk-veil" x="' + f1(todayX) + '" y="0" width="' + f1(W - todayX) + '" height="' + HZ + '" fill="url(#sk-veil)"/>' : '';
    /* the replay (v5.5): a line sweeps the sky from the first day
       to NOW, and each star appears as the line passes the day it was run */
    const nowf = todayX != null ? Math.max(0.05, todayX / W) : 1;
    const sweep = '<g class="sk-sweep" style="--sx:' + f1(todayX != null ? todayX : W - 20) + '"><path d="M0 18 L0 ' + HZ + '"/></g>';
    /* the picture carries its own description, so the figure's Replay
       button stays reachable (a role="img" figure hides its contents) */
    return '<figure class="sky" style="--nowf:' + nowf.toFixed(3) + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The block as a night sky: ' + ran + ' runs recorded as stars, ' +
      'long runs joined as a constellation, comet tails on each new longest run, the moon each week at its phase along the top, ' +
      'and the race as a sunrise at the far right under a waning moon.">' +
      '<defs><linearGradient id="sk-depth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sk-z0"/><stop offset=".75" class="sk-z1"/><stop offset="1" class="sk-z2"/></linearGradient>' +
      '<radialGradient id="sk-dawn" cx="1" cy="1" r="0.62"><stop offset="0" class="sk-dawn-a"/><stop offset=".5" class="sk-dawn-m"/><stop offset="1" class="sk-dawn-b"/></radialGradient>' +
      '<radialGradient id="sk-glow"><stop offset="0" class="sk-glow-a"/><stop offset="1" class="sk-glow-b"/></radialGradient>' +
      '<radialGradient id="sk-hw"><stop offset="0" class="sk-hw-a"/><stop offset=".35" class="sk-hw-m"/><stop offset="1" class="sk-hw-b"/></radialGradient>' +
      '<radialGradient id="sk-hr"><stop offset="0" class="sk-hr-a"/><stop offset=".35" class="sk-hr-m"/><stop offset="1" class="sk-hr-b"/></radialGradient>' +
      '<linearGradient id="sk-tail" x1="1" y1="1" x2="0" y2="0"><stop offset="0" class="sk-tail-a"/><stop offset="1" class="sk-tail-b"/></linearGradient>' +
      '<linearGradient id="sk-veil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="sk-veil-a"/><stop offset=".08" class="sk-veil-b"/><stop offset="1" class="sk-veil-b"/></linearGradient>' +
      '<filter id="sk-blur-l" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="11"/></filter>' +
      '<filter id="sk-blur-m" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="4.5"/></filter>' +
      '<filter id="sk-blur-s" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="1.8"/></filter>' +
      '<clipPath id="sk-above"><rect x="0" y="0" width="' + W + '" height="' + HZ + '"/></clipPath></defs>' +
      '<rect class="sk-ground" x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#sk-depth)"/>' +
      '<rect x="0" y="0" width="' + W + '" height="' + HZ + '" fill="url(#sk-dawn)" class="sk-dawnfill"/>' +
      '<g class="sk-fieldg">' + field + '</g><g class="sk-wayg">' + way + '</g>' + veil +
      '<g class="sk-moons">' + moons + '</g>' +
      '<g class="sk-runs">' + halos + spikes + lines + comets + stars + ahead + '</g>' + raceMoon + shooting +
      (todayX != null ? '<path class="sk-now" d="M' + f1(todayX) + ' 22 L' + f1(todayX) + ' ' + HZ + '"/>' +
        '<text class="sk-now-t" x="' + f1(todayX + 4) + '" y="29">NOW</text>' : '') +
      '<g clip-path="url(#sk-above)" class="sk-dawng"><circle class="sk-sunglow" cx="' + f1(sunX) + '" cy="' + HZ + '" r="64" fill="url(#sk-glow)"/>' +
      '<path class="sk-ray" d="' + rays + '"/><circle class="sk-sun" cx="' + f1(sunX) + '" cy="' + HZ + '" r="15"/></g>' +
      sweep + '<path class="sk-hills" d="' + hills + '"/><path class="sk-horizon" d="M0 ' + HZ + ' L' + W + ' ' + HZ + '"/>' +
      '<text class="sk-lab" x="14" y="' + (HZ + 20) + '">' + esc(fmtShort(days[0].iso)).toUpperCase() + '</text>' +
      '<text class="sk-lab end" x="' + (W - 14) + '" y="' + (HZ + 20) + '">GUN · ' + esc(String(PLAN.race.gun)) + '</text>' +
      '</svg><figcaption class="fig-cap"><span class="fig">Fig. I</span> <span class="sk-capt">The firmament of the block</span>' +
      (ran ? '<button class="sk-play" aria-label="Replay the block, run by run">▶ Replay</button>' : '') + '</figcaption></figure>';
  }

  /* the journey in three facts rather than a sentiment (v5.0.4): weeks
     run, the longest run, and how the last four finished weeks compare
     with what they asked for */
  function journeyStory(journey, today) {
    const f1 = (n) => String(Math.round(n * 10) / 10);
    const longest = Math.max(0, ...journey.weeks.flatMap((w) => w.days.map((d) => d.recorded)));
    const done = journey.weeks.filter((w) => w.end < today).slice(-4);
    const bits = [journey.activeWeeks + ' week' + (journey.activeWeeks === 1 ? '' : 's') + ' running', 'longest <b>' + f1(longest) + '</b> km'];
    if (done.length >= 2) {
      const rec = done.reduce((n, w) => n + w.recorded, 0) / done.length, plan = done.reduce((n, w) => n + w.planned, 0) / done.length;
      bits.push('last ' + done.length + ' weeks <b>' + f1(rec) + '</b> of ' + f1(plan) + ' km a week');
    }
    return bits.join(' · ');
  }

  function buildTrainingJourney(journey) {
    const weeks = journey.weeks, block = PLAN.blocks[0], today = todayISO();
    const current = weeks.find(w=>w.start<=today && today<=w.end);
    const initial = state.journeyWeek || (current ? current.wk : today<block.start ? 1 : weeks.length);
    const fmt = n => Number(n.toFixed(1));
    const max = Math.ceil(Math.max(...weeks.map(w=>Math.max(w.planned,w.recorded)))/10)*10;
    const W=360, left=28, right=352, base=160, top=24, slot=(right-left)/weeks.length;
    const x = i => left+(i+.5)*slot, y = km => base-km/max*(base-top);
    let chart='';
    for(const n of [0,max/2,max]) chart+='<line x1="'+left+'" x2="'+right+'" y1="'+y(n)+'" y2="'+y(n)+'" class="journey-grid"/><text x="20" y="'+(y(n)+3)+'" text-anchor="end">'+n+'</text>';
    weeks.forEach((w,i)=>{
      chart+='<rect x="'+(x(i)-3.8)+'" y="'+y(w.planned)+'" width="7.6" height="'+(base-y(w.planned))+'" rx="2" class="journey-plan-bar"/>';
      if(w.recorded>0) chart+='<rect x="'+(x(i)-2.1)+'" y="'+y(w.recorded)+'" width="4.2" height="'+(base-y(w.recorded))+'" rx="1.5" class="journey-record-bar"/>';
      if((PLAN.keyEvents||[]).some(e=>e.wk===w.wk)) chart+='<circle cx="'+x(i)+'" cy="'+(y(Math.max(w.planned,w.recorded))-7)+'" r="2.5" class="journey-key-dot"/>';
    });
    chart+='<g class="journey-cursor"><line x1="0" x2="0" y1="12" y2="170"/><path d="M-4 7 L4 7 L0 12 Z"/></g>';
    const root=el('<section class="training-journey"><div class="journey-intro"><div class="journey-kicker">YOUR TRAINING JOURNEY</div>'+journeySwitchHTML()+
      '<h1>Built one run<br>at a time.</h1><div class="journey-totals"><div><b>'+fmt(journey.recorded)+'</b><span>km recorded</span></div><div><b>'+journey.runs+'</b><span>runs recorded</span></div></div>'+
      '<p class="journey-story">'+(journey.runs ? journeyStory(journey, today) : 'Your first recorded run starts the story. The road ahead is already here.')+'</p>'+
      skyHTML(journey)+
      '<div class="journey-calendar"><span>'+journey.elapsedWeeks+' / '+weeks.length+' weeks elapsed</span><span>'+esc(fmtShort(PLAN.race.date))+' · '+esc(PLAN.race.city||'Race day')+'</span></div></div>'+
      '<div class="journey-landscape"><div class="journey-chart-label"><b><span class="fig">Fig. II</span> The shape of the block</b><span>km / week</span></div>'+
      '<svg viewBox="0 0 '+W+' 180" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Scheduled and recorded weekly kilometres on a shared scale">'+chart+'</svg>'+
      '<div class="journey-legend"><span><i></i>Scheduled</span><span><i></i>Recorded</span><span><i></i>Key day</span></div>'+
      '<div class="journey-phases">'+Object.entries(block.phases).map(([name,range])=>'<button data-journey-week="'+range[0]+'">'+esc(name)+'</button>').join('')+'</div>'+
      '<div class="journey-scrub"><button data-journey-step="-1" aria-label="Previous journey week">‹</button><label><span class="journey-range-label">Explore the weeks</span><input type="range" min="1" max="'+weeks.length+'" step="1" value="'+initial+'" aria-label="Explore training week"></label><button data-journey-step="1" aria-label="Next journey week">›</button></div>'+
      '<div class="journey-selected"></div></div><details class="journey-method"><summary>Where these numbers come from</summary><p>Scheduled kilometres come from the resolved daily sessions, including race day. Recorded kilometres use saved run distance, or scheduled distance for a completion tick or older log without a distance. Future entries are excluded. Weeks elapsed measures calendar time, not completed training.</p></details></section>');
    /* the replay: restart the sky's arrival on its own slow clock, and count
       the block up beneath it — the date the sweep has reached, the km and
       runs banked by then */
    const play = root.querySelector('.sk-play');
    if (play) {
      const fig = root.querySelector('.sky'), capt = fig.querySelector('.sk-capt'), D = 7000;
      const allDays = weeks.reduce((a, w) => a.concat(w.days), []);
      const upto = allDays.filter((d) => d.iso <= today);
      const cum = []; let km = 0, n = 0;
      upto.forEach((d) => { if (d.recorded > 0) { km += d.recorded; n++; } cum.push([d.iso, km, n]); });
      let raf = 0;
      play.addEventListener('click', () => {
        if (!cum.length) return;
        cancelAnimationFrame(raf);
        fig.classList.remove('replay'); void fig.offsetWidth; fig.classList.add('replay');
        const t0 = performance.now();
        const step = (now) => {
          /* a frame's timestamp can precede the click's own clock by a
             moment, so progress is clamped below as well as above */
          const p = Math.max(0, Math.min(1, (now - t0) / D)), c = cum[Math.min(cum.length - 1, Math.floor(p * (cum.length - 1)))];
          capt.textContent = fmtShort(c[0]) + ' · ' + fmt(c[1]) + ' km · ' + c[2] + ' runs';
          if (p < 1) raf = requestAnimationFrame(step);
          else setTimeout(() => { capt.textContent = 'The firmament of the block'; }, 2600);
        };
        raf = requestAnimationFrame(step);
      });
    }
    const range=root.querySelector('input[type="range"]');
    function paint(value) {
      const week=weeks[Math.max(0,Math.min(weeks.length-1,Number(value)-1))]; state.journeyWeek=week.wk;
      range.value=week.wk; range.setAttribute('aria-valuetext','Week '+week.wk+', '+week.phase+', '+fmt(week.planned)+' km scheduled, '+fmt(week.recorded)+' km recorded');
      root.querySelector('.journey-cursor').setAttribute('transform','translate('+x(week.wk-1)+' 0)');
      root.querySelectorAll('[data-journey-step]').forEach(b=>b.disabled=Number(b.dataset.journeyStep)<0?week.wk===1:week.wk===weeks.length);
      root.querySelectorAll('[data-journey-week]').forEach(b=>b.classList.toggle('active',block.weekTable[Number(b.dataset.journeyWeek)-1].phase===week.phase));
      const dailyMax=Math.max(...week.days.map(d=>Math.max(d.planned,d.recorded)),1);
      root.querySelector('.journey-selected').innerHTML='<div class="journey-week-head"><div><span>WEEK</span><h2>'+String(week.wk).padStart(2,'0')+'</h2></div><div><b>'+esc(week.phase)+(week.cutback?' · cutback':'')+'</b><span>'+esc(fmtShort(week.start))+' – '+esc(fmtShort(week.end))+'</span>'+(current&&current.wk===week.wk?'<strong>You are here</strong>':'')+'</div></div>'+
        '<div class="journey-week-numbers"><div><b>'+fmt(week.planned)+'</b><span>km scheduled</span></div><div><b>'+fmt(week.recorded)+'</b><span>km recorded</span></div><div><b>'+fmt(week.longest)+'</b><span>longest run · km</span></div></div>'+
        /* each day lit like its Week card (v4.86): the run's emblem and bar
           in its class — red hard, white long, grey easy — glowing once
           recorded; a day without a run shows that night's moon */
        '<div class="journey-days" aria-label="Open a day">'+week.days.map((d,i)=>{
          const kind=!d.planned?(d.recorded?'easy':'rest'):d.cls==='quality'||d.cls==='race'?'hard':d.cls==='long'?'long':'easy';
          return '<button class="jd-'+kind+(d.recorded?' lit':'')+'" data-journey-day="'+d.iso+'" aria-label="'+DAY_NAMES[i]+', '+(d.title?esc(d.title)+', '+fmt(d.planned)+' km':'no run scheduled')+', '+fmt(d.recorded)+' km recorded"><span>'+DAY_SHORT[i].slice(0,1)+'</span>'+
            (kind!=='rest'?'<span class="jd-emb">'+emblemSVG(d.cls==='race'?'laurel':'foot')+'</span>':'<svg class="jd-moon" viewBox="0 0 12 12" aria-hidden="true">'+moonSVG(6,6,4.4,DB.moonPhase(d.iso),'dm')+'</svg>')+
            '<span class="journey-day-plot"><i style="height:'+d.planned/dailyMax*100+'%" class="'+(kind==='hard'||kind==='long'?kind:'')+'"></i>'+(d.recorded?'<em style="height:'+Math.min(100,d.recorded/dailyMax*100)+'%"></em>':'')+'</span><b>'+ (d.planned?fmt(d.planned):'–')+'</b></button>';
        }).join('')+'</div>'+
        '<button class="journey-open" data-journey-open="'+week.start+'">Open week '+week.wk+' <span aria-hidden="true">↗</span></button>';
    }
    range.addEventListener('input',()=>paint(range.value));
    root.addEventListener('click',event=>{
      const button=event.target.closest('button'); if(!button)return;
      if(button.dataset.journeyStep) paint(state.journeyWeek+Number(button.dataset.journeyStep));
      if(button.dataset.journeyWeek) paint(button.dataset.journeyWeek);
      if(button.dataset.journeyDay || button.dataset.journeyOpen) {
        if(button.dataset.journeyDay) {state.dateISO=button.dataset.journeyDay;state.view='today';}
        else {state.weekAnchor=button.dataset.journeyOpen;state.view='week';}
        window.scrollTo(0,0);render();
      }
    });
    wireJourneySwitch(root);
    paint(initial); return root;
  }

  /* ---- the journey's two halves (v5.14): Running | Strength ----
     The owner logs every weight here too, so the journey has a gym half.
     The switch sits under the kicker on both; the choice lasts the session. */
  function journeySwitchHTML() {
    const tab = (id, label) => '<button role="tab" id="jt-' + id + '" data-journey-tab="' + id + '" aria-selected="' + (state.journeyTab === id) +
      '" tabindex="' + (state.journeyTab === id ? 0 : -1) + '">' + label + '</button>';
    return '<div class="jr-switch" role="tablist" aria-label="Training journey">' + tab('run', 'Running') + tab('strength', 'Strength') + '</div>';
  }
  function wireJourneySwitch(root) {
    const tabs = Array.from(root.querySelectorAll('[data-journey-tab]'));
    const go = (id) => { if (state.journeyTab === id) return; state.journeyTab = id; render(); const t = document.getElementById('jt-' + id); if (t) t.focus({ preventScroll: true }); };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => go(t.dataset.journeyTab));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        go(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].dataset.journeyTab);
      });
    });
  }

  /* ---- the Strength journey (v5.14; the rings since v5.17) ----
     Fig. I is the rings of an oak: a ring for every week since strength
     began to be logged (PLAN.strength.since), as wide as the gym sessions
     done that week — a lean week stays a tight ring, the way a tree keeps
     its lean years — and nothing drawn ahead: no end date, the slice grows
     from a seedling and keeps growing past the race, whose ring is marked
     in the one red once it is run. This week is the living edge, lit; a
     core-sample ruler marks the months. Replay grows the rings again from
     the pith. Fig. II is the weights: every lift of the programme, a line
     from the start to today. Then the programme's own test (§6). */
  const kgNum = (kg) => String(Math.round(kg * 10) / 10);
  function ringsSVG(sj, today) {
    const W = 360, H = 372, cx = 176, cy = 176, R = 112, r0 = 3.2, f1 = (v) => (Math.round(v * 10) / 10).toString();
    const weeks = sj.weeks, widths = weeks.map((w) => 0.55 + w.set), U = widths.reduce((a, b) => a + b, 0);
    /* a sapling grows by a session's width with every session (v5.18, so
       a banked session visibly adds wood) until it fills the plate; then
       its rings close up */
    const k = Math.min((R - r0) / U, 12), bounds = [];
    let acc = r0;
    widths.forEach((w) => { acc += w * k; bounds.push(acc); });
    const RA = acc, barkW = 3 + 6 * Math.min(1, RA / R);
    /* a banked moment: the session's week, and the slice as it was before it */
    const fresh = state.moment && state.moment.kind === 'gym' ? state.moment.iso : null;
    const fi = fresh ? weeks.findIndex((w) => w.start <= fresh && fresh <= w.end && w.set > 0) : -1;
    const U1 = U - 1, RA1 = fi >= 0 ? r0 + Math.min((R - r0) / U1, 12) * U1 : RA;
    const wob = (t) => 0.034 * Math.sin(3 * t + 1.1) + 0.021 * Math.sin(5 * t + 2.3) + 0.011 * Math.sin(8 * t + 0.4);
    const pt = (r, t) => { const g = r / R, rr = r * (1 + wob(t) * g); return [cx + 7 * g + rr * Math.cos(t), cy - 4 * g + rr * 0.95 * Math.sin(t)]; };
    const loop = (r, jag) => { let d = ''; for (let i = 0; i <= 144; i++) { const t = i / 144 * Math.PI * 2, [x, y] = pt(r + (jag ? jag(t) : 0), t); d += (i ? 'L' : 'M') + f1(x) + ' ' + f1(y); } return d + 'Z'; };
    const rough = (t) => (2.4 * (artSeed('rg:' + Math.floor(t * 40)) - 0.5) + 1.2 * Math.sin(t * 23)) * Math.min(1, RA / R + .2);
    const total = sj.banked;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="rg-svg" role="img" aria-label="The rings of the oak: a ring for each of ' + weeks.length + ' week' + (weeks.length === 1 ? '' : 's') +
      ' since ' + esc(fmtShort(sj.since)) + ', as wide as the gym sessions done — ' + total + ' banked">' +
      '<defs><radialGradient id="rg-v" cx=".48" cy=".46" r=".7"><stop offset="0" class="rg-v0"/><stop offset="1" class="rg-v1"/></radialGradient>' +
      '<radialGradient id="rg-wood" cx=".5" cy=".5" r=".5"><stop offset="0" class="rg-w0"/><stop offset="1" class="rg-w1"/></radialGradient>' +
      '<filter id="rg-blur" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="2.4"/></filter></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#rg-v)"/>' +
      '<g class="rg-slice' + (fi >= 0 ? ' pre' : '') + '" style="transform-origin:' + f1(cx + 7 * RA / R) + 'px ' + f1(cy - 4 * RA / R) + 'px;--s0:' + (RA1 / RA).toFixed(4) + '">';
    // the slice's shadow on the plate, the bark and its fissures
    s += '<path class="rg-shadow" transform="translate(5 7)" d="' + loop(RA + barkW, rough) + '" filter="url(#rg-blur)"/><path class="rg-bark" d="' + loop(RA + barkW, rough) + '"/>';
    let fis = '';
    for (let i = 0; i < 64; i++) {
      const t = (i + artSeed('rgf:' + i) * .8) / 64 * Math.PI * 2, a = pt(RA + 1 + artSeed('rgf:' + i + 'a') * barkW * .4, t), b = pt(RA + barkW - 1.5 + rough(t) * .6, t);
      fis += 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'L' + f1(b[0]) + ' ' + f1(b[1]);
    }
    s += '<path class="rg-fis" d="' + fis + '"/><path class="rg-disc" d="' + loop(RA) + '" fill="url(#rg-wood)"/>';
    // the rings, outermost first: the early wood, the late wood's line at its edge
    let rings = '';
    for (let i = weeks.length - 1; i >= 0; i--) {
      const w = weeks[i], rw = widths[i] * k, lw = w.set ? Math.max(.5, Math.min(1.3, .13 * rw)) : Math.max(.9, rw * .7);
      rings += '<g class="rg-r" style="--w:' + i + '"><path class="rg-early s' + Math.min(3, w.set) + '" d="' + loop(bounds[i]) + '"/>' +
        '<path class="rg-late' + (w.set ? '' : ' lean') + '" stroke-width="' + f1(lw) + '" d="' + loop(bounds[i] - lw / 2) + '"/></g>';
    }
    s += rings;
    // the medullary rays, faint
    if (RA > 24) {
      let rays = '';
      for (let i = 0; i < 46; i++) {
        const t = artSeed('rgr:' + i) * Math.PI * 2, r1 = 10 + artSeed('rgr:' + i + 'a') * Math.min(30, RA * .3), r2 = Math.min(RA - 2, r1 + 20 + artSeed('rgr:' + i + 'b') * (RA - r1 - 24));
        if (r2 <= r1) continue;
        const a = pt(r1, t), b = pt(r2, t);
        rays += 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'L' + f1(b[0]) + ' ' + f1(b[1]);
      }
      s += '<path class="rg-rays" d="' + rays + '"/>';
    }
    // this week: the living edge, lit
    const nowI = weeks.findIndex((w) => w.state === 'now');
    if (nowI >= 0) s += '<path class="rg-now-glow" d="' + loop(bounds[nowI] - widths[nowI] * k / 2) + '" stroke-width="' + f1(widths[nowI] * k) + '" filter="url(#rg-blur)"/>' +
      '<path class="rg-now" d="' + loop(bounds[nowI] - .4) + '"/>';
    // the new wood a banked session adds, lit while it swells out
    if (fi >= 0) s += '<path class="rg-fresh" fill-rule="evenodd" d="' + loop(bounds[fi]) + loop(Math.max(r0, bounds[fi] - k)) + '"/><path class="rg-fresh-edge" d="' + loop(bounds[fi] - .4) + '"/>';
    s += '<ellipse class="rg-pith" cx="' + cx + '" cy="' + cy + '" rx="2.6" ry="2.2"/></g>';
    /* the core sample: a ruler from the pith out through the bark, the first
       ring of each month marked — a crowded month gives way to the last */
    const tr = -Math.PI * 0.62, end = pt(RA + barkW + 6, tr), nx = Math.cos(tr + Math.PI / 2), ny = Math.sin(tr + Math.PI / 2);
    let ruler = '<path class="rg-core" d="M' + cx + ' ' + cy + 'L' + f1(end[0]) + ' ' + f1(end[1]) + '"/>', lastM = weeks.length ? weeks[0].start.slice(0, 7) : null, lastR = -99;
    weeks.forEach((w, i) => {
      const m = w.start.slice(0, 7);
      if (m === lastM) return;
      lastM = m;
      const r = bounds[i - 1];
      if (r - lastR < 12) return;
      lastR = r;
      const [x, y] = pt(r, tr), mo = +m.slice(5, 7);
      ruler += '<path class="rg-tick" d="M' + f1(x - nx * 4) + ' ' + f1(y - ny * 4) + 'L' + f1(x + nx * 4) + ' ' + f1(y + ny * 4) + '"/>' +
        '<text class="rg-mon" x="' + f1(x - nx * 7) + '" y="' + f1(y - ny * 7 + 3) + '">' + MONTHS[mo - 1].toUpperCase() + (mo === 1 ? ' ’' + m.slice(2, 4) : '') + '</text>';
    });
    s += ruler;
    /* the readings, each on its own ring, leaders out past the bark */
    const call = (i, t, lx, ly, anchor, l1, l2, cls) => {
      const r = i >= 0 ? bounds[i] - widths[i] * k / 2 : r0, [x, y] = pt(r, t), [ox, oy] = pt(RA + barkW + 10, t);
      const ex = anchor === 'end' ? lx - 30 : lx + 30, ey = ly > cy ? ly - 13 : ly + 18;
      return '<path class="rg-lead" d="M' + f1(x) + ' ' + f1(y) + 'L' + f1(ox) + ' ' + f1(oy) + 'L' + f1(ex) + ' ' + f1(ey) + '"/>' +
        '<circle class="rg-dot' + (cls ? ' ' + cls : '') + '" cx="' + f1(x) + '" cy="' + f1(y) + '" r="1.7"/>' +
        '<text class="rg-cl' + (cls ? ' ' + cls : '') + '" text-anchor="' + anchor + '" x="' + lx + '" y="' + ly + '">' + l1 + '</text>' +
        '<text class="rg-cl2" text-anchor="' + anchor + '" x="' + lx + '" y="' + (ly + 12) + '">' + l2 + '</text>';
    };
    const up = (iso) => esc(fmtShort(iso)).toUpperCase();
    if (nowI >= 0) s += call(nowI, -0.35, W - 12, 30, 'end', 'THIS WEEK', weeks[nowI].set + ' so far · still growing', 'now');
    let lean = null, run = null;
    weeks.forEach((w, i) => { if (!w.set && w.state !== 'now') { run = run ? { a: run.a, b: i } : { a: i, b: i }; lean = Object.assign({}, run); } else run = null; });
    if (lean) s += call(lean.b, 0.55, W - 12, H - 40, 'end', 'LEAN WEEK' + (lean.a === lean.b ? '' : 'S'), esc(fmtShort(weeks[lean.a].start)) + ' – ' + esc(fmtShort(weeks[lean.b].end)));
    if (weeks.length > 1) s += call(-1, 2.45, 12, H - 40, 'start', 'BEGAN', esc(fmtShort(sj.since)));
    const race = PLAN.race && PLAN.race.date, ri = race ? weeks.findIndex((w) => w.start <= race && race <= w.end) : -1;
    if (ri >= 0 && race <= today) s += call(ri, -2.35, 12, 30, 'start', up(race), 'the marathon', 'race');
    return s + '<text class="rg-insc" x="' + cx + '" y="' + (H - 12) + '">ROBUR · OAK, AND STRENGTH</text></svg>';
  }
  /* a lift's line from the start to today: a step at every change, a dot
     at the last weight; nothing drawn ahead */
  function liftSpark(r, sj, today) {
    const W = 112, H = 28, A = DB.parseLocalDate(sj.since), Z = DB.parseLocalDate(today > DB.addDays(sj.since, 6) ? today : DB.addDays(sj.since, 6));
    const x = (iso) => 3 + (W - 6) * Math.min(1, Math.max(0, (DB.parseLocalDate(iso) - A) / (Z - A)));
    const f1 = (v) => (Math.round(v * 10) / 10).toString(), xn = x(today);
    const v = r.entries.map((e) => e.kg), lo = Math.min(...v), hi = Math.max(...v, lo + 5), y = (kg) => H - 5 - (H - 11) * (kg - lo) / (hi - lo);
    let d = 'M' + f1(x(r.entries[0].d)) + ' ' + f1(y(r.entries[0].kg));
    r.entries.slice(1).forEach((e) => { d += 'H' + f1(x(e.d)) + 'V' + f1(y(e.kg)); });
    d += 'H' + f1(Math.max(xn, x(r.last.d)));
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="lf-sp" aria-hidden="true"><path class="lf-base" d="M3 ' + (H - 2) + 'H' + f1(xn) + '"/>' +
      '<path class="lf-line" d="' + d + '"/><circle class="lf-end" cx="' + f1(Math.max(xn, x(r.last.d))) + '" cy="' + f1(y(r.last.kg)) + '" r="2.1"/></svg>';
  }
  function liftRowHTML(r, sj, today) {
    const ch = r.change, note = r.entries.length === 1 ? 'first' : ch > 0 ? '+' + kgNum(ch) + ' kg' : ch < 0 ? '−' + kgNum(-ch) + ' kg' : 'held';
    return '<div class="lf-row"><span class="lf-n">' + esc(r.ex) + '<small>' + esc(r.scheme) + '</small></span>' + liftSpark(r, sj, today) +
      '<span class="lf-kg">' + kgNum(r.last.kg) + '<small>kg</small><small>' + note + '</small></span></div>';
  }
  function buildStrengthJourney(sj, journey) {
    const today = todayISO(), since = fmtShort(sj.since), lead = sj.featured[0];
    const bits = [];
    if (sj.recent && sj.recent.weeks >= 2) bits.push('Last ' + sj.recent.weeks + ' weeks <b>' + kgNum(sj.recent.set) + '</b> of ' + kgNum(sj.recent.planned) + ' sessions a week');
    if (lead) bits.push(esc(lead.ex.toLowerCase()) + ' <b>' + kgNum(lead.last.kg) + ' kg</b>' + (lead.last.kg >= lead.heaviest && lead.entries.length > 1 ? ', your heaviest' : ''));
    const story = sj.banked && bits.length ? bits.join(' · ').replace(/^./, (c) => c.toUpperCase())
      : sj.banked ? 'The first ring is growing. Log a weight on a session’s card and its line starts below.'
        : 'Your first session lays the first ring. The oak grows a ring a week.';
    const groups = sj.groups.map((g) => (g.rows.length || g.unlogged.length) ? '<div class="lf-group"><h3><span>' + esc(DAY_NAMES[g.day].toUpperCase()) + '</span>' + esc(g.title) + '</h3>' +
      g.rows.map((r) => liftRowHTML(r, sj, today)).join('') +
      (g.unlogged.length ? '<p class="lf-quiet">No weight logged: ' + g.unlogged.map(esc).join(' · ') + '</p>' : '') + '</div>' : '').join('');
    const share = DB.plannedShare(journey, sj.since, today);
    /* the programme's own test (§6) in two figures, no quotation (v5.14.1) */
    const test = '<section class="stj-test"><p class="stj-k">Since ' + esc(since) + '</p>' +
      (sj.tested
        ? '<div class="stj-two"><div><b>' + sj.held + '<small>/' + sj.tested + '</small></b><span>lifts held or raised</span></div>' +
          '<div><b>' + (share != null ? Math.round(share * 100) : '–') + '<small>%</small></b><span>of planned km run</span></div></div>'
        : '<p class="stj-wait">The test fills in as the weeks are logged.</p>') +
      (sj.featured.length ? '<div class="stj-lifts">' + sj.featured.map((r) => '<div><span>' + esc(r.ex) + '<small>since ' + esc(fmtShort(r.first.d)) + '</small></span><b>' +
        kgNum(r.first.kg) + ' → ' + kgNum(r.last.kg) + '<small> kg</small></b></div>').join('') + '</div>' : '') +
      '</section>';
    const retired = sj.retired.length
      ? '<details class="lf-earlier" data-disclosure="strength|earlier"' + (openDetails.has('strength|earlier') ? ' open' : '') + '><summary>From an earlier programme <small>' + sj.retired.length + ' lift' + (sj.retired.length === 1 ? '' : 's') + ' no longer asked for</small></summary>' +
        sj.retired.map((r) => liftRowHTML(r, sj, today)).join('') + '</details>' : '';
    const anyLift = sj.groups.some((g) => g.rows.length);
    const root = el('<section class="training-journey strength"><div class="journey-intro"><div class="journey-kicker">YOUR TRAINING JOURNEY</div>' + journeySwitchHTML() +
      '<h1>Grown one ring<br>at a time.</h1><div class="journey-totals"><div><b>' + sj.banked + '</b><span>session' + (sj.banked === 1 ? '' : 's') + ' banked</span></div><div><b>' + sj.weeksLifted + '</b><span>week' + (sj.weeksLifted === 1 ? '' : 's') + ' lifted</span></div></div>' +
      '<p class="journey-story">' + story + '</p>' +
      (sj.weeks.length ? '<figure class="rg-fig">' + ringsSVG(sj, today) + '<figcaption class="fig-cap"><span class="fig">Fig. I</span> <span class="rg-capt">The rings of the oak</span>' +
        (sj.banked ? '<button class="sk-play rg-play" aria-label="Replay the rings, week by week">▶ Replay</button>' : '') + '</figcaption>' +
        '<p class="rg-key"><span><i class="k r3"></i>3 sessions</span><span><i class="k r1"></i>1</span><span><i class="k r0"></i>none</span></p>' +
        '<p class="rg-note">A ring for every week since ' + esc(since) + ' — as wide as the sessions you did. The lean weeks stay in the wood; nothing is drawn ahead.</p></figure>'
        : '<p class="rg-note">The rings begin on ' + esc(since) + '.</p>') + '</div>' +
      '<section class="lf"><div class="journey-section-title"><h2><span class="fig">Fig. II</span> The weights you carry</h2></div>' +
      (anyLift ? '<p class="lf-cap">Every lift you log, one line from ' + esc(since) + ' to today. On the right, the last weight lifted and its change since the first.</p>'
        : '<p class="lf-cap">Log a weight on a session’s card or in Focus and its line starts here.</p>') +
      groups + retired + '</section>' + test + '</section>');
    wireJourneySwitch(root);
    /* the replay: the rings fall away and grow again from the pith, a week
       at a time, the caption counting the sessions banked by each week */
    const play = root.querySelector('.rg-play');
    if (play) {
      const fig = root.querySelector('.rg-fig'), capt = fig.querySelector('.rg-capt'), D = 4200;
      let raf = 0;
      fig.style.setProperty('--n', sj.weeks.length);
      play.addEventListener('click', () => {
        cancelAnimationFrame(raf);
        fig.classList.remove('replay'); void fig.offsetWidth; fig.classList.add('replay');
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.max(0, Math.min(1, (now - t0) / D)), i = Math.min(sj.weeks.length - 1, Math.floor(p * sj.weeks.length));
          capt.textContent = 'Week of ' + fmtShort(sj.weeks[i].start) + ' · ' + sj.weeks.slice(0, i + 1).reduce((a, w) => a + w.set, 0) + ' sessions';
          if (p < 1) raf = requestAnimationFrame(step);
          else setTimeout(() => { capt.textContent = 'The rings of the oak'; }, 2600);
        };
        raf = requestAnimationFrame(step);
      });
    }
    return root;
  }

  /* ---- the block wall (v4.71): all 210 days on one grid ----
     Columns are weeks, rows run Monday to Sunday. A run that happened is
     lit in the distance profile's colours (grey easy, white long, red hard,
     §3); a planned run that did not is a dim outline, one still ahead a
     faint one; rest days sit dark; today wears a ring. A dropped Saturday
     buffer is rule 10 working and is not drawn as a miss. It is a picture
     of the block, not a control: the explorer above opens weeks. */
  function buildWall(journey) {
    const today = todayISO();
    const exempt = ((PLAN.shapeRule && PLAN.shapeRule.shortExempt) || []).includes('sat');
    let ran = 0, due = 0;
    const cols = journey.weeks.map((w, c) => '<span class="wl-col' + (w.start <= today && today <= w.end ? ' now' : '') +
      '" style="--c:' + c + '">' + w.days.map((d, i) => {
        /* a run moved within its week is due, and lit, on the day it moved
           to; the day it left reads as moved, never as missed (v5.10.2) */
        const planned = d.movedOut ? 0 : d.planned || (d.movedIn ? d.movedIn.km : 0);
        const dcls = d.movedOut || !d.planned ? (d.movedIn ? d.movedIn.cls : d.cls) : d.cls;
        const kind = dcls === 'quality' || dcls === 'race' ? 'hard' : dcls === 'long' ? 'long' : 'easy';
        const past = d.iso < today;
        if (planned && past) { due++; if (d.recorded > 0) ran++; }
        const st = d.recorded > 0 ? 'ran ' + (planned ? kind : 'extra')
          : d.movedOut ? 'drop'
          : !planned ? 'rest'
          : past ? (exempt && i === 5 ? 'drop' : 'miss')
          : 'ahead ' + kind;
        return '<i class="wl ' + st + (d.iso === today ? ' today' : '') + '"></i>';
      }).join('') + '</span>').join('');
    const phases = journey.weeks.map((w) => '<i style="background:var(--phase-' + esc(w.phase) + ')"></i>').join('');
    return el('<section class="wall"><div class="wall-head"><h2><span class="fig">Fig. III</span> Every day of the block</h2><span>' +
      ran + ' OF ' + due + ' PLANNED RUNS SO FAR</span></div>' +
      '<div class="wall-grid" role="img" aria-label="' + ran + ' of ' + due + ' planned runs so far recorded, across ' +
      journey.weeks.length + ' weeks">' +
      '<span class="wl-days" aria-hidden="true">' + DAY_SHORT.map((n) => '<b>' + n.slice(0, 1) + '</b>').join('') + '</span>' +
      '<span class="wl-cols">' + cols + '</span><span></span><span class="wl-phases">' + phases + '</span></div>' +
      '<div class="wall-key"><span><i class="wl ran easy"></i>Easy</span><span><i class="wl ran long"></i>Long</span>' +
      '<span><i class="wl ran hard"></i>Hard</span><span><i class="wl miss"></i>Missed</span><span><i class="wl ahead easy"></i>Ahead</span></div></section>');
  }

  function buildLandmarks(journey) {
    const today=todayISO();
    let nextMarked=false;   // the first key day still ahead is lit; the rest stay outlined
    const root=el('<section class="journey-landmarks"><div class="journey-section-title"><h2>The days that count</h2><span>RED-LETTER DAYS</span></div>'+ (PLAN.keyEvents||[]).map((e,i)=>{
      const week=journey.weeks[e.wk-1], day=week.days[e.di], delta=DB.daysBetween(today,day.iso);
      const status=day.recorded>0?'Recorded':delta<0?'Past · not recorded':delta===0?'Today':delta+' days away';
      const next=delta>=0&&!nextMarked; if(next)nextMarked=true;
      return '<button class="journey-event'+(delta>=0?' ahead':'')+(next?' next':'')+'" data-event-day="'+day.iso+'"><span class="journey-event-index" aria-hidden="true">'+roman(i+1)+'</span><span><small>WEEK '+e.wk+' · '+esc(fmtShort(day.iso))+'</small><b>'+esc(e.label)+'</b><em>'+status+'</em></span><span aria-hidden="true">↗</span></button>';
    }).join('')+'</section>');
    root.addEventListener('click',event=>{const b=event.target.closest('[data-event-day]');if(!b)return;state.dateISO=b.dataset.eventDay;state.view='today';window.scrollTo(0,0);render();});return root;
  }


  /* ================= week view ================= */
  /* The long-run morning is where a short week becomes a big jump. Shown
     BEFORE the run, on the card, only when the week to date is genuinely
     behind and the run has not been logged yet — advice has to arrive
     while it can still change something. */
  function longRunGuard(iso, day) {
    const g = PLAN.longRunGuard;
    if (!g || !day.row || day.blockId !== 'marathon') return null;
    if (!day.run || DB.runClass(day.run) !== 'long') return null;
    if (getRunLogEntry(iso)) return null;                 // already run
    if (iso > todayISO() || getDone(iso)[day.run.id]) return null;
    const monday = DB.addDays(iso, -day.dayIndex);
    let plannedSoFar = 0, ranSoFar = 0, estimated = 0, unknown = 0;
    for (let i = 0; i < day.dayIndex; i++) {
      const d = DB.addDays(monday, i), built = DB.buildDay(d), e = getRunLogEntry(d), done = getDone(d);
      const plan = built.run ? built.run.run.km : 0;
      plannedSoFar += plan;
      ranSoFar += recordedOn(d, built);
      if (plan && !(e && e.sec > 0) && !getOvr(d).moved[built.run.id]) {
        if (done[built.run.id]) estimated++;
        else unknown++;
      }
    }
    if (!(plannedSoFar > 0) || ranSoFar >= plannedSoFar * g.shortPct) return null;
    const headline = ranSoFar === 0
      ? 'Earlier runs this week are not recorded yet.'
      : (Math.round(ranSoFar * 10) / 10) + ' km recorded against ' + plannedSoFar + ' km scheduled before today.';
    /* The headline is the fact; the reasoning goes behind the same disclosure
       everything else uses. Rendered open it is seven lines of body copy in
       the hero, on the morning of the longest run of the week, and it pushed
       the log form below the fold. */
    const key = iso + '|guard';
    return '<details class="h-guard" data-disclosure="' + esc(key) + '"' +
      (openDetails.has(key) ? ' open' : '') + '><summary><b>' +
      esc(headline) + '</b><small>Why</small></summary>' +
      '<div class="detail-body"><p>' + (unknown ? unknown + ' scheduled runs have neither a log nor a completion tick. Not recorded does not mean not done. ' : '') +
      (estimated ? 'Planned distance used for ' + estimated + ' completed runs without logs. ' : '') + '</p><p>' + esc(g.note) + '</p></div></details>';
  }

  /* Week SHAPE, not week total. The banked figure answers "did I run the
     kilometres"; this answers "did I run the week". They can disagree
     completely — see PLAN.shapeRule. Reports only once the week is done. */
  function weekShapeNote(anchor, day0) {
    const r = PLAN.shapeRule;
    if (!r || day0.blockId !== 'marathon' || !day0.row) return null;
    if (DB.addDays(anchor, 6) > todayISO()) return null;      // week still running
    const split = DB.distancesForWeek(day0.row);
    const slots = [
      { di: 1, key: 'tue', name: 'Tue', plan: split.tue },
      { di: 2, key: 'wed', name: 'Wed', plan: split.wed },
      { di: 3, key: 'thu', name: 'Thu', plan: split.thu },
      { di: 5, key: 'sat', name: 'Sat', plan: split.sat },
      { di: 6, key: 'long', name: 'Long', plan: split.long },
    ].filter((s) => s.plan > 0);
    const exempt = r.shortExempt || [];
    const isShort = (s) => s.pct < r.shortPct && !exempt.includes(s.key);
    let ranTotal = 0, planTotal = 0, lrRan = 0;
    slots.forEach((s) => {
      const iso = DB.addDays(anchor, s.di);
      s.ran = plannedRunRecorded(iso);
      s.pct = s.plan ? s.ran / s.plan : 0;
      ranTotal += s.ran; planTotal += s.plan;
      if (s.di === 6) lrRan = s.ran;
    });
    if (!(ranTotal > 0)) return null;
    const shareRan = (lrRan / ranTotal) * 100;
    const sharePlan = (split.long / planTotal) * 100;
    const skewed = shareRan - sharePlan >= r.lrShareOverPts;
    const off = slots.filter((s) => isShort(s) || s.pct > r.overPct);
    if (!skewed && !off.length) return null;

    const chips = slots.map((s) => {
      const cls = isShort(s) ? ' short' : s.pct > r.overPct ? ' over' : '';
      return '<span class="shp' + cls + '"><i>' + s.name + '</i>' +
        (Math.round(s.ran * 10) / 10) + '<small>/' + s.plan + '</small></span>';
    }).join('');
    /* Three different weeks: the long run carried it (skewed), the long run
       itself came in short, or the shape held and one session was off.
       Red is for the first two; the third is a quieter note. */
    const lr = slots.find((s) => s.key === 'long');
    const lrShort = !skewed && lr && isShort(lr) && r.lrShortNote;
    const held = !skewed && !lrShort && r.offNote;
    const fmt = (n) => Math.round(n * 10) / 10;
    return el(
      '<div class="wk-shape' + (held ? ' held' : '') + '"><b>Recorded week shape.</b> ' +
      fmt(ranTotal) + ' of ' + planTotal + ' km banked' +
      (skewed ? ', but the long run took <b>' + Math.round(shareRan) +
          '%</b> of the week against a planned ' + Math.round(sharePlan) + '%'
        : lrShort ? '; the long run came in at <b>' + fmt(lr.ran) + ' of ' + lr.plan + ' km</b>'
        : held ? '; the long run took ' + Math.round(shareRan) + '% against a planned ' + Math.round(sharePlan) + '%' : '') + '.' +
      '<div class="shp-row">' + chips + '</div>' +
      '<div class="shp-note">' + esc(lrShort ? r.lrShortNote : held ? r.offNote : r.note) + '</div>' +
      (r.caveat ? '<div class="shp-note shp-caveat">' + esc(r.caveat) + '</div>' : '') +
      '</div>'
    );
  }

  /* Kilometres actually logged in the seven days from `from`. */
  function loggedKm(from) {
    let km = 0;
    for (let i = 0; i < 7; i++) {
      const iso = DB.addDays(from, i);
      const e = getRunLogEntry(iso);
      if (!e || !e.sec) continue;
      const day = DB.buildDay(iso);
      km += e.km || (day.run ? day.run.run.km : 0);
    }
    return km;
  }

  /* Advisory: this week's plan against last week's REALITY, not last
     week's plan. Fires only inside the marathon block, only once there is
     a previous week to compare, and never mutates anything. */
  function loadJumpNote(anchor, day0) {
    const r = PLAN.returnRule;
    if (!r || day0.blockId !== 'marathon' || day0.week < 2) return null;
    const prev = DB.addDays(anchor, -7);
    const prevRow = DB.weekRow(PLAN.blocks[0], day0.week - 1);
    if (!prevRow) return null;
    /* only a finished week is a shortfall: looking ahead from mid-week, the
       current week's first days are not "what was run" (v5.0.8) */
    if (DB.addDays(anchor, -1) >= todayISO()) return null;
    const ran = DB.weekKm(bankedDone, prev, bankedLog, runMoves).done;
    if (!(ran > 0)) return null;                 // nothing logged ≠ nothing run
    if (ran >= prevRow.km * r.shortfall) return null;
    if (day0.row.km < ran * r.jumpRatio) return null;
    const pct = Math.round((ran / prevRow.km) * 100);
    const ratio = Math.round((day0.row.km / ran) * 10) / 10;
    /* The fact is one line; the reasoning waits behind "Why", as on the run
       card. Open, it was eleven lines above the seven days the Week is for
       (v4.97). */
    const key = anchor + '|jump';
    return el(
      '<details class="wk-jump" data-disclosure="' + esc(key) + '"' + (openDetails.has(key) ? ' open' : '') + '><summary><b>' +
      'Week ' + (day0.week - 1) + ' recorded ' + (Math.round(ran * 10) / 10) + ' of ' + prevRow.km + ' km (' + pct + '%) · this week plans ' +
      day0.row.km + ', ' + ratio + '× that</b><small>Why</small></summary>' +
      '<div class="detail-body"><p>Missing logs or ticks may understate last week.</p><p>' + esc(r.note) + '</p></div></details>'
    );
  }

  /* ---- the light of the week (v4.77) ----
     Seven columns of the real sky, 05:00 at the top to 22:00 at the foot:
     night, twilight and day for each date and place, stars in the dark,
     sunrise and sunset ruled across, that night's moon at its phase above,
     and each day's run set in its own light — red when hard, white when
     long, lit when done. Through the autumn the weekday runs slide into
     the dark while the long run keeps the morning. */
  function weekLightHTML(week7, weekNo) {
    const T0 = 300, T1 = 1320, W = 360, TOP = 24, H = 204, CW = 34, X0 = 30;
    const GAP = (W - X0 - 4 - 7 * CW) / 6;
    const Y = (m) => TOP + ((Math.max(T0, Math.min(T1, m)) - T0) / (T1 - T0)) * H;
    const f1 = (v) => v.toFixed(1);
    const today = todayISO(), n = nowMin();
    let defs = '', cols = '', over = '', sets = [], runs = 0, dark = 0, awayFrom = -1, awayName = '';
    week7.forEach((d, i) => {
      const iso = d.iso, x = X0 + i * (CW + GAP), cx = x + CW / 2;
      const place = DB.skyPlace(iso);
      const st = place ? DB.sunTimes(iso, place.lat, place.lon, place.offsetMin) : null;
      if (place && place.away && awayFrom < 0) { awayFrom = i; awayName = place.name || ''; }
      const gid = 'wl' + iso.replace(/-/g, '');
      let stops = '';
      for (let k = 0; k <= 34; k++) {
        stops += '<stop offset="' + (k / 34).toFixed(3) + '" style="stop-opacity:' +
          skyGlow(st, T0 + (T1 - T0) * k / 34).toFixed(3) + '"/>';
      }
      defs += '<linearGradient id="' + gid + '" class="rs-sky" x1="0" y1="0" x2="0" y2="1">' + stops + '</linearGradient>';
      let art = '';
      for (let k = 0; k < 14; k++) {
        const m = T0 + (T1 - T0) * artSeed(iso + ':wl:' + k);
        if (DB.lightLevel(st, m) > 0.12) continue;
        art += '<circle class="wl-star' + (artSeed(iso + ':wl:' + k + 't') > 0.6 ? ' tw' : '') + '" style="--d:' + (artSeed(iso + ':wl:' + k + 'd') * 4).toFixed(2) +
          's" cx="' + f1(x + 3 + artSeed(iso + ':wl:' + k + 'x') * (CW - 6)) + '" cy="' + f1(Y(m)) + '" r="' + (0.45 + artSeed(iso + ':wl:' + k + 's') * 0.55).toFixed(2) + '"/>';
      }
      if (st && st.rise != null && st.set != null) {
        sets.push(st.set);
        [st.rise, st.set].forEach((m) => { if (m > T0 && m < T1) art += '<path class="wl-sunline" d="M' + f1(x) + ' ' + f1(Y(m)) + ' L' + f1(x + CW) + ' ' + f1(Y(m)) + '"/>'; });
      }
      let run = '';
      if (d.run) {
        const r = d.run, c = DB.runClass(r), lg = getRunLogEntry(iso);
        const kind = c === 'race' || c === 'quality' ? 'hard' : c === 'long' ? 'long' : 'easy';
        const ovr = getOvr(iso), off = !!(ovr.skip[r.id] || ovr.moved[r.id]);
        const banked = !off && (!!getDone(iso)[r.id] || !!(lg && lg.sec > 0));
        const y0 = Y(r.startMin), y1 = Math.max(y0 + 5, Y(r.endMin));
        runs++;
        if (st && st.set != null && r.startMin > 720 && r.endMin > st.set) dark++;
        run = '<rect class="wl-run ' + kind + (banked ? ' done' : '') + (off ? ' off' : '') + '" x="' + f1(x + 5) + '" y="' + f1(y0) + '" width="' + (CW - 10) + '" height="' + f1(y1 - y0) + '" rx="2.5"/>';
      }
      const isToday = iso === today;
      cols += '<g class="wl-col" style="--i:' + i + '"><rect class="wl-base" x="' + f1(x) + '" y="' + TOP + '" width="' + CW + '" height="' + H + '" rx="8"/>' +
        '<rect x="' + f1(x) + '" y="' + TOP + '" width="' + CW + '" height="' + H + '" rx="8" fill="url(#' + gid + ')"/>' + art +
        '<rect class="wl-frame' + (isToday ? ' today' : '') + '" x="' + f1(x + 0.5) + '" y="' + (TOP + 0.5) + '" width="' + (CW - 1) + '" height="' + (H - 1) + '" rx="7.5"/></g>' +
        (run ? '<g class="wl-rung" style="--i:' + i + '">' + run + '</g>' : '');
      over += moonSVG(cx, 10, 5.5, DB.moonPhase(iso), 'wl-moon') +
        '<text class="wl-day' + (isToday ? ' today' : '') + '" x="' + f1(cx) + '" y="' + (TOP + H + 14) + '">' + DAY_SHORT[i] + '</text>' +
        '<text class="wl-date' + (isToday ? ' today' : '') + '" x="' + f1(cx) + '" y="' + (TOP + H + 27) + '">' + Number(iso.slice(8)) + '</text>';
      if (isToday && n > T0 && n < T1) over += '<path class="wl-now" d="M' + f1(x - 3) + ' ' + f1(Y(n)) + ' L' + f1(x + CW + 3) + ' ' + f1(Y(n)) + '"/>';
    });
    let grid = '';
    [360, 720, 1080].forEach((m) => {
      grid += '<path class="wl-grid" d="M' + (X0 - 4) + ' ' + f1(Y(m)) + ' L' + (W - 2) + ' ' + f1(Y(m)) + '"/>' +
        '<text class="wl-hour" x="' + (X0 - 7) + '" y="' + f1(Y(m) + 3) + '">' + String(m / 60).padStart(2, '0') + '</text>';
    });
    const setLine = sets.length > 1 ? 'Sunset ' + DB.fmtHM(sets[0]) + ' on Monday, ' + DB.fmtHM(sets[sets.length - 1]) + ' by Sunday' : '';
    const darkLine = runs ? (dark ? dark + ' of ' + runs + ' runs finish after sunset' : 'every run finishes in daylight') : 'no runs this week';
    const line = [setLine, darkLine].filter(Boolean).join(' · ') + (awayFrom >= 0 && awayName ? ' · from ' + ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][awayFrom] + ' in ' + awayName + ' time' : '');
    return '<figure class="weeklight" role="img" aria-label="' + esc('The light of the week: each day as a column of sky from 05:00 to 22:00, with its run placed in it. ' + line + '.') + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + (TOP + H + 32) + '" aria-hidden="true"><defs>' + defs + '</defs>' + grid + cols + over + '</svg>' +
      '<p class="wl-line" aria-hidden="true">' + esc(line) + '</p>' +
      '<figcaption class="fig-cap" aria-hidden="true">' + (weekNo ? '<span class="fig">Fig. ' + roman(weekNo) + '</span> ' : '') + 'The light of the week</figcaption></figure>';
  }

  function renderWeek() {
    const anchor = state.weekAnchor || mondayOf(todayISO());
    state.weekAnchor = anchor;
    const day0 = DB.buildDay(anchor);
    /* the aura follows the week being browsed — page into Build, the app turns blue */
    document.documentElement.style.setProperty('--phase-accent', PHASE_TONE[day0.phase] || 'var(--accent)');
    document.body.dataset.phase = day0.phase || 'none';
    const view = document.getElementById('view');
    view.innerHTML = '';

    let title, sub = '', note = '';
    if (day0.blockId === 'marathon') {
      title = 'Week ' + day0.week;
      const chips = ['<span class="chip ' + esc(day0.phase) + '">' + esc(day0.phase) + '</span>'];
      if (day0.row.cutback) chips.push('<span class="chip mut">cutback</span>');
      if (day0.row.key) chips.push('<span class="chip hot">key</span>');
      sub = fmtShort(anchor) + ' – ' + fmtShort(DB.addDays(anchor, 6)) + ' ' + chips.join('');
      note = day0.label || '';
    } else if (day0.blockId === 'recovery') {
      title = 'Recovery — week ' + day0.week;
      sub = fmtShort(anchor) + ' – ' + fmtShort(DB.addDays(anchor, 6));
      note = day0.row && day0.row.notes ? day0.row.notes : '';
    } else {
      title = 'Standing week';
      sub = fmtShort(anchor) + ' – ' + fmtShort(DB.addDays(anchor, 6));
      note = PLAN.defaultWeek.note;
    }

    const head = el(
      '<div class="wk-head' + (day0.row && day0.row.key ? ' key' : '') + '">' +
      (day0.blockId === 'marathon' ? '<span class="wk-num' + (roman(day0.week).length > 3 ? ' long' : '') + '" aria-hidden="true">' + roman(day0.week) + '</span>' : '') +
      '<button class="nav" data-d="-7" aria-label="Previous week">‹</button>' +
      '<h1>' + esc(title) + '</h1>' +
      '<button class="nav" data-d="7" aria-label="Next week">›</button></div>'
    );
    head.querySelectorAll('.nav').forEach((btn) => btn.addEventListener('click', () => {
      state.weekAnchor = DB.addDays(anchor, Number(btn.getAttribute('data-d')));
      render();
    }));
    view.appendChild(head);
    view.appendChild(el('<div class="wk-sub">' + sub + '</div>'));
    const wm = mottoFor(day0);
    if (wm) view.appendChild(el('<p class="wk-motto"><span class="rub">' + esc(wm[0].charAt(0)) + '</span>' + esc(wm[0].slice(1)) +
      ' <span class="tr">— ' + esc(wm[1]) + '</span></p>'));
    if (note) view.appendChild(el('<div class="wk-note">' + esc(note) + '</div>'));
    const jump = loadJumpNote(anchor, day0);
    if (jump) view.appendChild(jump);
    const shape = weekShapeNote(anchor, day0);
    if (shape) view.appendChild(shape);

    /* seven days, run distances as the anchors — rows double as a bar chart */
    const real = todayISO();
    const week7 = [];
    for (let i = 0; i < 7; i++) week7.push(DB.buildDay(DB.addDays(anchor, i)));
    const maxKm = Math.max(1, ...week7.map((dd) => (dd.run ? dd.run.run.km : 0)));

    // The existing daily plan, drawn on one common scale. Completion marks
    // are separate from bar height: ticking a run does not change its plan.
    const totalKm = week7.reduce((n, d) => n + (d.run ? d.run.run.km : 0), 0);
    /* One figure for the week's distance (v4.89): the km tally that sat
       beside it drew the same runs a second time, so its numbers and its
       states (banked, missed, skipped, today) moved onto these bars. */
    const started = anchor <= real;
    const wkKm = started ? DB.weekKm(bankedDone, anchor, bankedLog, runMoves) : null;
    const fmtW = (n) => (n === Math.round(n) ? n : n.toFixed(1));
    const profile = el('<section class="week-profile" aria-label="' + (wkKm ? fmtW(wkKm.done) + ' of ' + fmtW(totalKm) + ' km recorded' : 'Planned daily distances') + '">' +
      '<div class="profile-head"><div><span class="profile-label">DISTANCE PROFILE</span>' +
      (wkKm ? '<h2>' + fmtW(wkKm.done) + '<small> / ' + fmtW(Math.round(totalKm * 10) / 10) + ' km recorded</small></h2>'
        : '<h2>' + (Math.round(totalKm * 10) / 10) + '<small> km planned</small></h2>') + '</div>' +
      '<span class="profile-count">' + week7.filter((d) => d.run).length + ' run days</span></div>' +
      '<div class="profile-bars">' + week7.map((d, i) => {
        /* the bar is the run that belongs to the day: its own, one moved
           onto it, or an unplanned run that was logged (v5.10.2) */
        const rr = recordedRunsOn(d.iso, d), mv = runMoves(d.iso, d);
        const inRun = !d.run && mv.in[0] ? mv.in[0] : null, extra = rr.find((r) => r.extra);
        const lead = d.run || (inRun ? { title: inRun.title, run: inRun.run } : null);
        const km = d.run ? d.run.run.km : inRun ? inRun.km : extra ? Math.round(extra.recorded * 10) / 10 : 0;
        const own = rr.find((r) => r.id === (d.run ? d.run.id : inRun ? inRun.id : null));
        const banked = !!(own && own.recorded > 0) || !!extra;
        const cls = lead ? DB.runClass(lead) : extra ? 'easy' : 'rest';
        const kind = cls === 'race' || cls === 'quality' ? 'hard' : cls === 'long' ? 'long' : cls === 'rest' ? 'rest' : 'easy';
        const ov = getOvr(d.iso);
        const off = d.run && !banked && (ov.skip[d.run.id] || ov.moved[d.run.id]);
        const miss = (d.run || inRun) && !banked && !off && d.iso < real;
        const what = d.run ? km + ' km, ' + d.run.title : inRun ? km + ' km, ' + inRun.title + ', moved from ' + fmtShort(inRun.fromIso) : extra ? km + ' km, unplanned run' : 'No run';
        return '<button class="profile-day ' + kind + (banked ? ' lit' : off ? ' off' : miss ? ' miss' : '') + '" data-date="' + d.iso + '"' +
          (d.iso === real ? ' aria-current="date"' : '') + ' aria-label="' + esc(fmtDate(d.iso) +
          ': ' + what + (banked ? ', completed' : '')) + '">' +
          '<span class="profile-track"><i style="height:' + (Math.min(1, km / maxKm) * 100).toFixed(1) + '%"></i></span>' +
          '<b class="profile-km">' + (km || '—') + '</b><span class="profile-date">' + DAY_SHORT[i] + '</span>' +
          '<span class="profile-state">' + (banked ? '✓' : off ? 'off' : miss ? 'missed' : km ? '' : 'rest') + '</span></button>';
      }).join('') + '</div><div class="profile-legend"><span>Easy / recovery</span><span>Quality / race</span><span>Long</span>' +
      '<span>Done</span></div>' +
      (wkKm ? '<p class="log-note">Logged distance, or planned distance for runs ticked done.</p>' : '') + '</section>');
    profile.querySelectorAll('[data-date]').forEach((button) => button.addEventListener('click', () => {
      state.view = 'today'; state.dateISO = button.dataset.date; state.expanded = null;
      window.scrollTo(0, 0); render();
    }));
    if (weekSealed(anchor)) profile.insertAdjacentHTML('afterbegin', sealHTML(day0.week));

    const days = el('<div class="wk-days"></div>');
    for (let i = 0; i < 7; i++) {
      const iso = DB.addDays(anchor, i);
      const day = week7[i];
      const done = getDone(iso);
      /* What actually happened, not just the plan: a logged run counts as
         done, skipped and moved-out sessions leave the count, moved-in ones
         join it. */
      const ovr = getOvr(iso), log = getRunLogEntry(iso), movedIn = getMoveIn(iso);
      const runLogged = !!(log && log.sec > 0);
      const doables = day.blocks.filter((b) => b.doable && !ovr.skip[b.id] && !ovr.moved[b.id]);
      const isDoneBlock = (b) => !!done[b.id] || (day.run && b.id === day.run.id && runLogged);
      const doneCount = doables.filter(isDoneBlock).length + movedIn.filter((m) => done[m.id]).length;
      const dueCount = doables.length + movedIn.length;
      const d = DB.parseLocalDate(iso);
      const fmtKmS = (k) => (Math.round(k * 10) / 10).toString();
      const st = [];
      /* banked run by run, so a run moved onto this day says what it
         banked here, and its old day says where it went (v5.10.2) */
      const rr = recordedRunsOn(iso, day);
      const okSt = (r) => '<span class="d-st ok">✓ ' + fmtKmS(r.recorded) + ' km' + (r.logged ? '' : ' · ticked') + '</span>';
      if (day.run) {
        const rid = day.run.id, own = rr.find((r) => r.id === rid);
        if (own && own.recorded > 0) st.push(okSt(own));
        else if (ovr.skip[rid]) st.push('<span class="d-st off">skipped</span>');
        else if (ovr.moved[rid]) st.push('<span class="d-st mv">→ ' + esc(movedLabel(iso, rid)) + '</span>');
        else if (iso < real) st.push('<span class="d-st off">not recorded</span>');
      }
      rr.filter((r) => r.extra).forEach((r) => st.push('<span class="d-st ok">✓ ' + fmtKmS(r.recorded) + ' km unplanned</span>'));
      day.blocks.filter((b) => b.doable && b.cat !== 'run' && (ovr.skip[b.id] || ovr.moved[b.id])).forEach((b) => {
        const head = esc(b.title.replace(/ *[—·(].*$/, '').trim());
        st.push(ovr.moved[b.id] ? '<span class="d-st mv">' + head + ' → ' + esc(movedLabel(iso, b.id).replace(/ \d+ \w+$/, '')) + '</span>'
          : '<span class="d-st off">' + head + ' skipped</span>');
      });
      movedIn.forEach((m) => {
        const from = DB.dayIndex(m.fromIso), got = rr.find((r) => r.id === m.id);
        st.push('<span class="d-st mv">+ ' + esc(m.title.replace(/ *[—·(].*$/, '').trim()) + ' from ' + DAY_SHORT[from].charAt(0) + DAY_SHORT[from].slice(1).toLowerCase() + '</span>');
        if (got && got.recorded > 0) st.push(okSt(got));
      });
      const statusHtml = st.length ? '<div class="d-status">' + st.join('') + '</div>' : '';
      /* the day's sessions as a row of emblems in their own colours, lit once done */
      const embs = doables.map((b) => {
        const colour = b.cat === 'run' ? (skyKind(b) === 'hard' || skyKind(b) === 'race' ? 'var(--accent)' : skyKind(b) === 'long' ? 'var(--text)' : CAT_VAR.run) : (CAT_VAR[b.cat] || CAT_VAR.routine);
        return '<i class="d-emb' + (isDoneBlock(b) ? ' on' : '') + '" style="color:' + colour + '">' + emblemSVG(emblemKind(b)) + '</i>';
      }).join('');
      const embRow = embs ? '<div class="d-embs" aria-hidden="true">' + embs + '</div>' : '';

      let cls = 'wk-day' + (iso === real ? ' today' : iso < real ? ' past' : '');
      let runHtml, barHtml = '';
      if (day.run) {
        const km = day.run.run.km;
        const rc = DB.runClass(day.run);
        cls += ' has-run' + (km === maxKm && (rc === 'long' || rc === 'race') ? ' lr' : '') +
          ' k-' + (rc === 'quality' || rc === 'race' ? 'hard' : rc === 'long' ? 'long' : 'easy') +
          (done[day.run.id] || runLogged ? ' banked' : '');
        barHtml = '<i class="d-bar' + (done[day.run.id] || runLogged ? ' done' : ovr.skip[day.run.id] || ovr.moved[day.run.id] ? ' off' : '') +
          '" style="width:' + ((km / maxKm) * 100).toFixed(1) + '%"></i>';
        runHtml = {
          run: '<div class="d-run">' + tt(day.run.title) + '</div>' +
            '<div class="d-extras">' + glue(esc(day.run.run.shoe) + extraBits(day, ovr)) + '</div>' + statusHtml + embRow,
          km: (km === Math.round(km) ? km : km.toFixed(1)) + '<small>km</small>',
        };
      } else {
        cls += ' no-run';
        runHtml = {
          run: '<div class="d-run rest">No run</div><div class="d-extras">' + glue(extraBits(day, ovr).replace(/^ · /, '') || esc(dayHeadline(day))) + '</div>' + statusHtml + embRow,
          km: '—',
        };
      }

      const row = el(
        '<button class="' + cls + '"' + (iso === real ? ' aria-current="date"' : '') + '>' +
        /* a Book of Hours calendar page keeps the moon beside each date */
        '<span class="d-date"><b>' + DAY_SHORT[i] + '</b><span>' + d.getDate() + '</span>' +
        '<svg class="d-moon" viewBox="0 0 12 12" aria-hidden="true">' + moonSVG(6, 6, 4.4, DB.moonPhase(iso), 'dm') + '</svg></span>' +
        '<span class="d-main">' + runHtml.run + '</span>' +
        '<span class="d-right"><span class="d-km">' + runHtml.km + '</span>' +
        '<span class="d-done' + (dueCount && doneCount === dueCount ? ' all' : '') + '">' +
        (iso <= real && dueCount ? '<br>' + doneCount + '/' + dueCount : '') + '</span></span>' +
        barHtml +
        '</button>'
      );
      row.addEventListener('click', () => { state.view = 'today'; state.dateISO = iso; window.scrollTo(0, 0); render(); });
      days.appendChild(row);
    }
    Array.prototype.forEach.call(days.children, (c, i) => c.style.setProperty('--i', i));
    /* the days come first (v4.89): they are what this tab is opened for */
    /* an empty device mid-block — a fresh Home Screen install has its own
       storage — shows every past day "not recorded"; say why first (v5.0.5) */
    const restore = restoreNudge();
    if (restore) view.appendChild(restore);
    view.appendChild(days);
    view.appendChild(profile);
    view.appendChild(el(weekLightHTML(week7, day0.week)));
    if (day0.blockId === 'marathon') view.appendChild(buildJourney());
    const nudge = backupNudge();
    if (nudge) view.appendChild(nudge);
  }

  /* What a day with no run and no sessions is about: its longest free or
     routine block that is not waking, sleeping or an open evening ("Fly to
     Cyprus", "CHRISTMAS", "Walk"), else simply rest. */
  function dayHeadline(day) {
    const b = day.blocks.filter((x) => (x.cat === 'routine' || x.cat === 'free') && !/wake|lights out|sleep|wind down|evening|free/i.test(x.title))
      .sort((a, c) => (c.endMin - c.startMin) - (a.endMin - a.startMin))[0];
    return b ? b.title.replace(/ +[—·(].*$/, '').trim() : 'rest';
  }
  function extraBits(day, ovr) {
    const bits = day.blocks
      .filter((b) => b.doable && b.cat !== 'run' && b.cat !== 'reading' && b.cat !== 'study' && b.cat !== 'routine' &&
        !(ovr && (ovr.skip[b.id] || ovr.moved[b.id])))
      .map((b) => ({ head: b.title.replace(/ *[—·(].*$/, '').trim(), tail: (b.title.match(/—\s*(.+)$/) || [])[1] || '' }));
    /* Two sessions that share a name (Basketball — 1v1, Basketball —
       shooting) read as one line with both halves, not a duplicate. */
    const out = [];
    bits.forEach((x) => {
      const same = bits.filter((y) => y.head === x.head);
      if (same.length < 2) { out.push(x.head); return; }
      if (same[0] !== x) return;
      out.push((x.head + ' ' + same.map((y) => y.tail).filter(Boolean).join(' + ')).trim());
    });
    /* each item holds together on its line where it fits (v4.96) */
    return out.length ? ' · ' + out.map((x) => '<span class="xb">' + esc(x) + '</span>').join(' · ') : '';
  }

  /* ================= plan view ================= */
  function renderPlan() {
    const view = document.getElementById('view');
    view.innerHTML = '';
    const block = PLAN.blocks[0];
    const today = todayISO();
    const cur = DB.resolveBlock(today);

    const journey = DB.trainingJourney(getDone,getRunLogEntry,today,runMoves);
    const adh = {weekKmDone:Object.fromEntries(journey.weeks.map(w=>[w.wk,w.recorded]))};
    const fmt = n => Number(n.toFixed(1));
    if (state.journeyTab === 'strength') {
      view.appendChild(buildStrengthJourney(DB.strengthJourney({ done: bankedDone, ovr: getOvr, moveIn: getMoveIn, lifts: (ex) => readJSON(exKey(ex), []) }, today), journey));
    } else {
      view.appendChild(buildTrainingJourney(journey));
      view.appendChild(buildWall(journey));
      view.appendChild(buildLandmarks(journey));
    }

    const rows = el('<div class="plan-rows"></div>');
    const PHASE = { base: 'var(--phase-base)', build: 'var(--phase-build)', taper: 'var(--phase-taper)' };
    const maxKm = Math.max(...block.weekTable.map((r) => r.km));
    let lastPhase = '';
    for (const row of block.weekTable) {
      /* phase headers turn the list into a season board */
      if (row.phase !== lastPhase) {
        lastPhase = row.phase;
        const span = block.weekTable.filter((r) => r.phase === row.phase);
        rows.appendChild(el(
          '<div class="p-phasehead" style="--pc:' + PHASE[row.phase] + '"><b>' + esc(row.phase) + '</b>' +
          '<span>wks ' + span[0].wk + '–' + span[span.length - 1].wk + '</span></div>'
        ));
      }
      const dates = DB.weekDates(block, row.wk);
      const isNow = cur.block && cur.block.id === 'marathon' && cur.week === row.wk;
      const isPast = dates.end < today;
      const flags = [
        row.cutback ? 'CUTBACK' : '', row.key ? 'KEY' : '', row.race ? 'RACE' : '',
        row.noBasketball && !row.race ? 'NO BBALL' : '', row.offWork ? 'OFF WORK' : '',
      ].filter(Boolean).join(' · ');
      const sess = row.race ? 'Race week — see the day plans'
        : (row.wed || row.sun) ? tt((row.wed || '—') + ' / ' + (row.sun || '—'))
        : tt(row.notes || '');
      /* per-week load bar: stacked, the rows read as the block's mountain profile */
      const banked = adh.weekKmDone[row.wk] || 0;
      const loadHtml = '<span class="p-load" style="width:' + ((row.km / maxKm) * 100).toFixed(1) +
        '%;--pc:' + PHASE[row.phase] + '"><i style="width:' +
        (row.km ? Math.min(100, (banked / row.km) * 100).toFixed(1) : 0) + '%"></i></span>';
      const r = el(
        '<button class="plan-row' + (isNow ? ' now' : isPast ? ' past' : '') + (row.race ? ' race' : '') + '">' +
        '<span class="p-wk">' + row.wk + '</span>' +
        '<span class="p-bar" style="background:' + PHASE[row.phase] + '"></span>' +
        '<span class="p-main"><span class="p-dates">' + fmtShort(dates.start) + '–' + fmtShort(dates.end) + '</span>' +
        '<span class="p-sess">' + sess + '</span>' +
        (flags ? '<span class="p-flags">' + flags + '</span>' : '') +
        (row.notes && !row.race ? '<span class="p-dates">' + esc(row.notes) + '</span>' : '') + '</span>' +
        '<span class="p-km"><b>' + row.km + '</b>km<small>LR ' + row.lr + '</small>' +
        (adh.weekKmDone[row.wk] ? '<small class="p-done">✓ ' + fmt(adh.weekKmDone[row.wk]) + '</small>' : '') +
        '</span>' + loadHtml + '</button>'
      );
      r.addEventListener('click', () => {
        state.view = 'week';
        state.weekAnchor = dates.start;
        window.scrollTo(0, 0);
        render();
      });
      rows.appendChild(r);
    }

    /* the recovery fortnight rides at the bottom of the board */
    const rec = PLAN.blocks.find((b) => b.id === 'recovery');
    if (rec) {
      rows.appendChild(el(
        '<div class="p-phasehead" style="--pc:' + PHASE.taper + '"><b>' + esc(rec.name) + '</b>' +
        '<span>' + rec.weeks + ' wks post-race</span></div>'
      ));
      for (const row of rec.weekTable) {
        const dates = DB.weekDates(rec, row.wk);
        const isNow = cur.block && cur.block.id === 'recovery' && cur.week === row.wk;
        const r = el(
          '<button class="plan-row rec' + (isNow ? ' now' : dates.end < today ? ' past' : '') + '">' +
          '<span class="p-wk">R' + row.wk + '</span>' +
          '<span class="p-bar" style="background:' + PHASE.taper + '"></span>' +
          '<span class="p-main"><span class="p-dates">' + fmtShort(dates.start) + '–' + fmtShort(dates.end) + '</span>' +
          '<span class="p-sess">' + esc(row.notes || '') + '</span></span>' +
          '<span class="p-km"><b>' + row.km + '</b>km</span>' +
          '<span class="p-load" style="width:' + ((row.km / maxKm) * 100).toFixed(1) + '%;--pc:' + PHASE.taper + '"></span>' +
          '</button>'
        );
        r.addEventListener('click', () => {
          state.view = 'week';
          state.weekAnchor = dates.start;
          window.scrollTo(0, 0);
          render();
        });
        rows.appendChild(r);
      }
    }

    Array.prototype.forEach.call(rows.children, (c, i) => c.style.setProperty('--i', i));
    const archive = el('<details class="journey-all"><summary>All weeks & recovery <span>View the full programme</span></summary></details>');
    /* the coda belongs with the recovery rows it follows, not loose under the
       closed archive, and it speaks to the runner, not the developer (v4.95) */
    archive.appendChild(rows);
    archive.appendChild(el('<p class="journey-coda">After the recovery fortnight the standing week takes over: three easy runs, the full gym split, until the next goal is set.</p>'));
    view.appendChild(archive);
  }

  /* ================= the Kalendar (v5.4, redrawn v5.10) =================
     A Book of Hours opens with its calendar: a page to a month, with a
     tympanum at its head (the lunette where the Très Riches Heures paints
     the sun's chariot under the month's two signs) and below it the days,
     a line to each, the feasts written in red. This is that page for the
     block, every mark of it real data:
       · the tympanum: the zodiac band split on the day the sun enters the
         new sign; the moon every night at its phase round the arch; the
         daylight as a glory behind the sun, its edge drawn in by the
         shortening days (or out by the lengthening ones); and the month's
         runs as rays from the rising sun, each as long as its distance, in
         its class's colour, lit once banked, an outline while still to
         come, dashed where it was missed; the key days starred in red and
         a red hand at today;
       · the list: each day named — the session in words, the key days by
         their own names in red, the feasts beneath — with that night's moon
         beside every date, the km banked against the km asked, and each
         week ruled off with its number and subtotal.
     A day opens on a tap. */
  function shiftMonth(ym, d) {
    let [y, m] = ym.split('-').map(Number);
    m += d;
    while (m < 1) { m += 12; y--; }
    while (m > 12) { m -= 12; y++; }
    return y + '-' + String(m).padStart(2, '0');
  }
  const ZODIAC_GLYPH = ['♒', '♓', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑'];
  /* a sign by its ecliptic index (0 = Aries), from the plan's month list
     (January = Aquarius, so Aries is the third) */
  const signName = (s) => (((PLAN.hours && PLAN.hours.zodiac) || [])[(s + 2) % 12] || '');
  const signGlyph = (s) => ZODIAC_GLYPH[(s + 2) % 12] + '︎';
  const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  /* a session's name for the page: the words that tell one day from
     another, without the shoe in brackets or the generic "Quality run" */
  function kalName(title) {
    let t = String(title).replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*\((?:Evo SL|Pro 4)\)/g, '');
    const parts = t.split(' — ');
    if (parts.length > 1) t = /^Quality run$/.test(parts[0]) ? parts.slice(1).join(' — ') : /^Long \d+$/.test(parts[0]) ? t : parts[0];
    /* the km column carries the distance, so "Easy 5" is just Easy */
    return t.replace(/^Recovery buffer run$/, 'Recovery').replace(/^Easy run$/, 'Easy').replace(/^Easy \d+(?=\s|$)/, 'Easy');
  }
  /* the tympanum: an arch of the month, days running left to right over
     the top as the sun runs across the sky */
  function kalTympanum(ym, rows, lens, today) {
    const N = rows.length, W = 360, cx = 180, cy = 180, Ro = 166, Ri = 149, Rm = 140, Rr = 128, r0 = 15;
    const f = (v) => v.toFixed(1), ang = (t) => Math.PI * (1 - t / N);          // t in days from the 1st's start
    const at = (r, a) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    const pt = (r, a) => { const p = at(r, a); return f(p[0]) + ' ' + f(p[1]); };
    const arc = (r, a1, a2, rev) => 'A' + r + ' ' + r + ' 0 0 ' + (rev ? 0 : 1) + ' ' + pt(r, rev ? a1 : a2);
    let out = '<defs><radialGradient id="kt-glory" cx="' + cx + '" cy="' + cy + '" r="' + Rr + '" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0" class="kt-g0"/><stop offset="1" class="kt-g1"/></radialGradient>' +
      '<radialGradient id="kt-sun"><stop offset="0" class="kt-s0"/><stop offset="1" class="kt-s1"/></radialGradient></defs>';
    /* the lunette's night, and a few fixed stars */
    out += '<path class="kt-sky" d="M' + (cx - Ro) + ' ' + cy + ' A' + Ro + ' ' + Ro + ' 0 0 1 ' + (cx + Ro) + ' ' + cy + ' Z"/>';
    let stars = '';
    for (let k = 0; k < 46; k++) {
      const r = 34 + artSeed(ym + ':kt:' + k) * (Rm - 44), a = 0.04 + artSeed(ym + ':kt:' + k + 'a') * (Math.PI - 0.08);
      stars += '<circle cx="' + f(at(r, a)[0]) + '" cy="' + f(at(r, a)[1]) + '" r="' + (0.35 + artSeed(ym + ':kt:' + k + 'r') * 0.75).toFixed(2) + '"/>';
    }
    out += '<g class="kt-stars">' + stars + '</g>';
    /* the glory: the day's light, as a share of the whole day */
    const okL = lens.filter((v) => v != null);
    if (okL.length) {
      const rl = (len) => r0 + (len / 1440) * (Rr - r0) * 1.35;
      let edge = '';
      rows.forEach((r, i) => { const len = lens[i] != null ? lens[i] : okL[0]; edge += (i ? ' L' : 'M') + pt(rl(len), ang(i + 0.5)); });
      const first = lens[0] != null ? lens[0] : okL[0], last = lens[N - 1] != null ? lens[N - 1] : okL[okL.length - 1];
      const ends = 'M' + pt(rl(first), Math.PI) + ' L' + edge.slice(1) + ' L' + pt(rl(last), 0);
      out += '<path class="kt-glory" d="' + ends + ' L' + cx + ' ' + cy + ' Z"/><path class="kt-glory-edge" d="' + ends + '"/>';
      /* the day's length where the glory meets the horizon, 1st and last */
      const hm = (n) => Math.floor(n / 60) + 'h' + String(Math.round(n % 60)).padStart(2, '0');
      out += '<path class="kt-ticks" d="M' + f(cx - rl(first)) + ' ' + cy + ' L' + f(cx - rl(first)) + ' ' + (cy + 3) + ' M' + f(cx + rl(last)) + ' ' + cy + ' L' + f(cx + rl(last)) + ' ' + (cy + 3) + '"/>' +
        '<text class="kt-len" x="' + f(cx - rl(first)) + '" y="' + (cy + 11) + '">' + hm(first) + '</text>' +
        '<text class="kt-len" x="' + f(cx + rl(last)) + '" y="' + (cy + 11) + '">' + hm(last) + '</text>';
    }
    /* the zodiac band: the month's two signs, split where the sun crosses */
    const clean = [];
    let from = 0, sign = Math.floor(DB.sunLongitude(rows[0].iso, 0) / 30), enteredOn = null;
    rows.forEach((r, i) => {
      const l0 = DB.sunLongitude(r.iso, 0), l24 = DB.sunLongitude(r.iso, 24), l1 = l24 + (l24 < l0 ? 360 : 0);
      const b = (Math.floor(l0 / 30) + 1) * 30;
      if (l1 >= b) {
        const t = i + (b - l0) / (l1 - l0);
        clean.push({ s: sign, t0: from, t1: t, day: enteredOn });
        from = t; sign = (sign + 1) % 12; enteredOn = i + 1;
      }
    });
    clean.push({ s: sign, t0: from, t1: N, day: enteredOn });
    let band = '', labels = '', paths = '';
    clean.forEach((g, k) => {
      const a1 = ang(g.t0), a2 = ang(g.t1), span = a1 - a2;
      if (span <= 0.001) return;
      band += '<path class="kt-band' + (g.day != null ? ' enter' : '') + '" d="M' + pt(Ro, a1) + ' ' + arc(Ro, a1, a2) + ' L' + pt(Ri, a2) + ' ' + arc(Ri, a1, a2, true) + ' Z"/>';
      const rt = (Ro + Ri) / 2 - 3.2, id = 'kt-arc-' + ym + '-' + k;
      paths += '<path id="' + id + '" d="M' + pt(rt, a1) + ' ' + arc(rt, a1, a2) + '"/>';
      const long = span * rt > 66;
      labels += '<text class="kt-sign' + (g.day != null ? ' enter' : '') + '"><textPath href="#' + id + '" startOffset="50%" text-anchor="middle">' +
        '<tspan class="g">' + signGlyph(g.s) + '</tspan>' + (long ? ' ' + esc(signName(g.s)) : '') + '</textPath></text>';
      if (g.day != null) band += '<path class="kt-ingress" d="M' + pt(Ri - 1, a1) + ' L' + pt(Ro + 1, a1) + '"/>';
    });
    out += band + '<path class="kt-rim" d="M' + (cx - Ro) + ' ' + cy + ' A' + Ro + ' ' + Ro + ' 0 0 1 ' + (cx + Ro) + ' ' + cy +
      ' M' + (cx - Ri) + ' ' + cy + ' A' + Ri + ' ' + Ri + ' 0 0 1 ' + (cx + Ri) + ' ' + cy + '"/>' +
      '<defs>' + paths + '</defs>' + labels;
    /* the days round the rim, numbered at the 1st, each Monday and the
       last, and in red at the key days and feasts */
    let ticks = '', nums = '', moons = '';
    const fmtKm = (n) => String(Math.round(n * 10) / 10);
    rows.forEach((r, i) => {
      const a = ang(i + 0.5);
      ticks += 'M' + pt(Ro, a) + ' L' + pt(Ro + (r.di === 0 ? 5 : 3), a) + ' ';
      if (i === 0 || r.di === 0 || i === N - 1 || r.key || r.feast) {
        const p = at(Ro + 10, a);
        nums += '<text class="kt-num' + (r.key || r.feast ? ' red' : '') + '" x="' + f(p[0]) + '" y="' + f(p[1] + 2.5) + '">' + r.d + '</text>';
      }
      const q = r.quarter, mr = q ? 4.1 : 2.9, mp = at(Rm, a);
      moons += moonSVG(mp[0], mp[1], mr, r.mp, 'kt-moon' + (q ? ' q' : '') + (q === 'Full moon' ? ' full' : '') + '" style="--d:' + i);
    });
    out += '<path class="kt-ticks" d="' + ticks + '"/>' + nums + '<g class="kt-moons">' + moons + '</g>';
    /* the rays: each day's run from the sun, as long as its distance */
    const top = Math.max(10, ...rows.map((r) => Math.max(r.plan, r.rec)));
    const len = (km) => r0 + 6 + (km / top) * (Rr - r0 - 6);
    /* a slender ray, widening a little towards its point; the long run and
       the hard session end in a lozenge, as a monstrance's main rays do */
    const ray = (a, rTip, cls, d, tone) => {
      const tw = Math.min(1.5, rTip * Math.PI / N * 0.16), bw = 0.35, rb = r0 + 2.5;
      const P = (r, w) => f(cx + r * Math.cos(a) + w * Math.sin(a)) + ' ' + f(cy - r * Math.sin(a) + w * Math.cos(a));
      let d2 = 'M' + P(rb, -bw) + ' L' + P(rTip, -tw) + ' L' + P(rTip + 2.4, 0) + ' L' + P(rTip, tw) + ' L' + P(rb, bw) + ' Z';
      if (tone !== 'easy') { const lw = tone === 'long' ? 3.1 : 2.6, ll = tone === 'long' ? 5.2 : 4.4, c = rTip + 1;
        d2 += ' M' + P(c - ll, 0) + ' L' + P(c, -lw) + ' L' + P(c + ll, 0) + ' L' + P(c, lw) + ' Z'; }
      return '<path class="kt-ray ' + cls + '" style="--d:' + d + '" d="' + d2 + '"/>';
    };
    let rays = '', stars2 = '';
    rows.forEach((r, i) => {
      const a = ang(i + 0.5);
      if (!r.plan && !r.rec) { rays += '<path class="kt-rest" d="M' + pt(r0 + 3, a) + ' L' + pt(r0 + 8, a) + '"/>'; return; }
      if (r.plan && (!r.rec || r.rec < r.plan)) rays += ray(a, len(r.plan), r.tone + (r.off ? ' off' : r.miss ? ' miss' : ' plan'), i, r.tone);
      if (r.rec) rays += ray(a, len(Math.min(r.rec, top)), r.tone + ' got', i, r.tone);
      if (r.key) {
        const p = at(len(Math.max(r.plan, r.rec)) + 9, a), s = 3.4;
        stars2 += '<path class="kt-key" d="M' + f(p[0]) + ' ' + f(p[1] - s) + ' L' + f(p[0] + s * 0.32) + ' ' + f(p[1] - s * 0.32) + ' L' + f(p[0] + s) + ' ' + f(p[1]) +
          ' L' + f(p[0] + s * 0.32) + ' ' + f(p[1] + s * 0.32) + ' L' + f(p[0]) + ' ' + f(p[1] + s) + ' L' + f(p[0] - s * 0.32) + ' ' + f(p[1] + s * 0.32) +
          ' L' + f(p[0] - s) + ' ' + f(p[1]) + ' L' + f(p[0] - s * 0.32) + ' ' + f(p[1] - s * 0.32) + ' Z"/>';
      }
    });
    out += '<g class="kt-rays">' + rays + '</g>' + stars2;
    /* the sun on the horizon, and the hand at today */
    let corona = '';
    for (let k = 1; k < 12; k++) { const a = Math.PI * k / 12; corona += 'M' + pt(r0 + 2.5, a) + ' L' + pt(r0 + 5.5, a) + ' '; }
    out += '<path class="kt-corona" d="' + corona + '"/><path class="kt-sun" d="M' + (cx - r0) + ' ' + cy + ' A' + r0 + ' ' + r0 + ' 0 0 1 ' + (cx + r0) + ' ' + cy + ' Z"/>' +
      '<path class="kt-horizon" d="M' + (cx - Ro - 6) + ' ' + cy + ' L' + (cx + Ro + 6) + ' ' + cy + '"/>';
    const ti = rows.findIndex((r) => r.iso === today);
    if (ti >= 0) {
      const a = ang(ti + 0.5), tip = at(Ro + 3, a);
      out += '<g class="kt-hand" style="--sweep:' + f(180 - a * 180 / Math.PI) + '"><path d="M' + pt(r0 + 1, a) + ' L' + pt(Ro + 1, a) + '"/>' +
        '<circle cx="' + f(tip[0]) + '" cy="' + f(tip[1]) + '" r="2.6"/></g>';
    }
    /* what it says, in words */
    const enter = clean.find((g) => g.day != null);
    const full = rows.find((r) => r.quarter === 'Full moon'), nw = rows.find((r) => r.quarter === 'New moon');
    const planned = rows.reduce((t, r) => t + r.ownPlan, 0), got = rows.reduce((t, r) => t + r.rec, 0);
    const said = MONTH_NAMES[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4) + ': ' + rows.filter((r) => r.plan).length + ' runs, ' + fmtKm(planned) + ' km planned' +
      (got ? ', ' + fmtKm(got) + ' recorded' : '') + '. ' + (enter ? 'The sun enters ' + signName(enter.s) + ' on the ' + ordinal(enter.day) + '. ' : '') +
      (full ? 'Full moon on the ' + ordinal(full.d) + '. ' : '') + (nw ? 'New moon on the ' + ordinal(nw.d) + '.' : '');
    return { svg: '<svg viewBox="0 0 ' + W + ' ' + (cy + 14) + '" aria-hidden="true">' + out + '</svg>', said: said.trim(), enter };
  }
  function renderKal() {
    const view = document.getElementById('view');
    view.innerHTML = '';
    const ym = state.kalMonth || todayISO().slice(0, 7);
    state.kalMonth = ym;
    const [y, m] = ym.split('-').map(Number);
    const days = new Date(y, m, 0).getDate(), today = todayISO();
    const block = PLAN.blocks[0];
    const keyAt = {};
    (PLAN.keyEvents || []).forEach((k) => { keyAt[DB.addDays(block.start, (k.wk - 1) * 7 + k.di)] = k.label; });
    const feasts = (PLAN.hours && PLAN.hours.feasts) || {};
    const fmt = (n) => String(Math.round(n * 10) / 10);
    let planned = 0, got = 0, runsPlanned = 0, runsGot = 0;
    const rows = [];
    let prevPhase = DB.moonPhase(DB.addDays(ym + '-01', -1)).phase;
    for (let d = 1; d <= days; d++) {
      const iso = ym + '-' + String(d).padStart(2, '0');
      const day = DB.buildDay(iso), plan = day.run ? day.run.run.km : 0;
      const past = iso <= today;
      /* banked where it was done: a run moved onto this day is this day's
         run on the page, and counts once (v5.10.2) */
      const rec = past ? recordedOn(iso, day) : 0;
      const ovr = getOvr(iso), skipped = !!(day.run && ovr.skip[day.run.id]), moved = !!(day.run && ovr.moved[day.run.id]);
      const inRun = !day.run ? runMoves(iso, day).in[0] || null : null;
      const off = skipped || moved;
      const cls = day.run ? DB.runClass(day.run) : inRun ? DB.runClass({ title: inRun.title, run: inRun.run }) : rec > 0 ? 'easy' : '';
      const tone = cls === 'quality' || cls === 'race' ? 'hard' : cls === 'long' ? 'long' : 'easy';
      const mp = DB.moonPhase(iso);
      let quarter = '';
      [[0, 'New moon'], [0.25, 'First quarter'], [0.5, 'Full moon'], [0.75, 'Last quarter']].forEach(([q, name]) => {
        if (q === 0 ? mp.phase < prevPhase : prevPhase < q && mp.phase >= q) quarter = name;
      });
      prevPhase = mp.phase;
      planned += plan; got += rec;
      if (plan) { runsPlanned++; if ((past ? plannedRunRecorded(iso, day) : 0) > 0) runsGot++; }
      const rowPlan = plan || (inRun ? inRun.km : 0);
      const miss = !!(rowPlan && iso < today && !rec && !off);
      const from = inRun ? DAY_SHORT[DB.dayIndex(inRun.fromIso)] : '';
      rows.push({ iso, d, di: DB.dayIndex(iso), plan: rowPlan, ownPlan: plan, rec, past, off, skipped, moved, miss, tone, mp, quarter,
        key: keyAt[iso] || '', feast: feasts[iso.slice(5)] || '',
        name: day.run ? kalName(day.run.title) : inRun ? kalName(inRun.title) + ' · from ' + from.charAt(0) + from.slice(1).toLowerCase() : rec ? 'Extra run' : '' });
    }
    /* the light across the month, measured at one place (the 1st's), or
       the race trip's three days in Nicosia read as January's longest */
    const pl = DB.skyPlace(ym + '-01');
    const lens = rows.map((r) => {
      const t = pl && DB.sunTimes(r.iso, pl.lat, pl.lon, pl.offsetMin);
      return t && t.rise != null && t.set != null ? t.set - t.rise : null;
    });
    const st0 = pl ? DB.sunTimes(ym + '-01', pl.lat, pl.lon, pl.offsetMin) : null;
    const st1 = pl ? DB.sunTimes(ym + '-' + days, pl.lat, pl.lon, pl.offsetMin) : null;
    let light = '';
    if (st0 && st1 && st0.set != null && st1.set != null && lens.some((v) => v != null)) {
      const dur = (n) => n >= 60 ? Math.floor(n / 60) + 'h ' + String(n % 60).padStart(2, '0') + 'm' : n + ' min';
      const ok = lens.filter((v) => v != null), lo = Math.min(...ok), hi = Math.max(...ok);
      const iLo = lens.indexOf(lo), iHi = lens.indexOf(hi), dl = lens[days - 1] - lens[0];
      /* a month that turns at a solstice says so; otherwise the net change */
      const turn = iLo > 0 && iLo < days - 1 ? 'shortest day the ' + ordinal(iLo + 1) + ', ' + dur(lo)
        : iHi > 0 && iHi < days - 1 ? 'longest day the ' + ordinal(iHi + 1) + ', ' + dur(hi) : '';
      light = 'Sunset ' + DB.fmtHM(st0.set) + ' on the 1st, ' + DB.fmtHM(st1.set) + ' by the ' + ordinal(days) + ' · ' +
        (turn || 'days ' + (dl < 0 ? 'shorten' : 'lengthen') + ' by ' + dur(Math.abs(dl)));
    }
    const wks = rows.map((r) => DB.resolveBlock(r.iso)).filter((c) => c.block && c.block.id === 'marathon').map((c) => c.week);
    const wkLine = wks.length ? 'Weeks ' + roman(Math.min(...wks)) + '–' + roman(Math.max(...wks)) + ' of the block' : '';
    const isPastMonth = ym + '-' + days < today, isFuture = ym + '-01' > today;
    const tally = !runsPlanned ? 'No runs planned this month'
      : isFuture ? '<b>' + fmt(planned) + '</b> km planned · ' + runsPlanned + ' runs'
      : '<b>' + fmt(got) + '</b> of ' + fmt(planned) + ' km recorded · ' + runsGot + ' of ' + runsPlanned + ' runs' + (isPastMonth ? '' : ' so far');
    const name = MONTH_NAMES[m - 1];
    const head = el('<header class="kl-head">' +
      '<button class="nav" data-m="-1" aria-label="Previous month">‹</button>' +
      '<div class="kl-title"><span class="kl-year" aria-hidden="true">' + roman(y) + '</span><h1><span class="kl-init" aria-hidden="true">' + name[0] + '</span><span class="kl-rest" aria-hidden="true">' + name.slice(1) + '</span>' +
      '<span class="sr">' + name + ' ' + y + '</span></h1></div>' +
      '<button class="nav" data-m="1" aria-label="Next month">›</button></header>');
    head.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
      state.kalMonth = shiftMonth(ym, Number(b.dataset.m)); window.scrollTo(0, 0); render();
    }));
    view.appendChild(head);
    view.appendChild(el('<div class="kl-sub"><p class="kl-tally">' + tally + '</p>' + (wkLine ? '<p class="kl-wks">' + esc(wkLine) + '</p>' : '') + '</div>'));
    /* the tympanum */
    const ty = kalTympanum(ym, rows, lens, today);
    const enters = ty.enter ? 'The sun enters ' + signName(ty.enter.s) + ' on the ' + ordinal(ty.enter.day) : '';
    view.appendChild(el('<figure class="kl-tymp" role="img" aria-label="' + esc(ty.said) + '">' + ty.svg +
      '<figcaption><span class="kt-key-row" aria-hidden="true"><span><i class="k got"></i>banked</span><span><i class="k plan"></i>planned</span>' +
      '<span><i class="k miss"></i>missed</span><span><i class="k glory"></i>daylight</span></span>' +
      '<span class="kl-light">' + esc([enters, light].filter(Boolean).join(' · ')) + '</span></figcaption></figure>'));
    const list = el('<div class="kl-page" role="list"></div>');
    /* each week of the block is ruled off with its number and its km, as a
       ledger would carry its subtotals (v5.8.2) */
    const weekLine = (iso) => {
      const c = DB.resolveBlock(iso);
      if (!c.block || c.block.id !== 'marathon') return '';
      let pk = 0, rk = 0;
      for (let i = 0; i < 7; i++) {
        const di = DB.addDays(iso, i), dd = DB.buildDay(di);
        pk += dd.run ? dd.run.run.km : 0;
        if (di <= today) rk += recordedOn(di, dd);
      }
      const w = c.week, row = c.block.weekTable[w - 1];
      const tag = row && row.cutback ? ' · cutback' : row && row.key ? ' · key' : '';
      const km = iso > today ? fmt(pk) + ' km planned' : '<b>' + fmt(rk) + '</b> of ' + fmt(pk) + ' km';
      return '<div class="kl-wk" role="presentation"><span>Week ' + roman(w) + tag + '</span><span>' + km + '</span></div>';
    };
    rows.forEach((r, i) => {
      if (r.di === 0 || i === 0) {
        const line = weekLine(DB.addDays(r.iso, -r.di));
        if (line) list.appendChild(el(line));
      }
      const red = !!(r.key || r.feast);
      const state2 = r.rec ? ' got' : r.off ? ' off' : r.miss ? ' miss' : r.plan && r.iso > today ? ' ahead' : '';
      const nm = r.key ? esc(r.key) : r.name ? tt(r.name) : r.quarter ? '<em>' + esc(r.quarter) + '</em>' : '';
      const km = r.rec ? fmt(r.rec) : r.plan ? fmt(r.plan) : '';
      const offTag = r.skipped ? ' <small>skipped</small>' : r.moved ? ' <small>moved</small>' : '';
      const label = DAY_NAMES[r.di] + ' ' + r.d + ' ' + name + (r.plan ? ', ' + (r.key || r.name) + ', ' + fmt(r.plan) + ' km planned' : r.rec ? ', extra run' : ', no run') +
        (r.rec ? ', ' + fmt(r.rec) + ' km recorded' : r.miss ? ', not recorded' : r.skipped ? ', skipped' : r.moved ? ', moved' : '') +
        (r.feast ? ', ' + r.feast : '') + (r.quarter ? ', ' + r.quarter : '');
      const row = el('<button class="kl-row ' + (r.plan || r.rec ? r.tone : 'rest') + state2 + (r.iso === today ? ' today' : '') + (r.di === 0 ? ' mon' : '') +
        (r.iso < today ? ' past' : '') + (red ? ' red' : '') + (r.key ? ' key' : '') + '" role="listitem" aria-label="' + esc(label) + '">' +
        '<span class="kl-d" aria-hidden="true">' + r.d + '</span><span class="kl-w" aria-hidden="true">' + DAY_SHORT[r.di][0] + '</span>' +
        '<span class="kl-m" aria-hidden="true"><svg viewBox="0 0 12 12">' + moonSVG(6, 6, 4.4, r.mp, 'klmo') + '</svg></span>' +
        '<span class="kl-n" aria-hidden="true">' + nm + offTag + '</span>' +
        '<span class="kl-km" aria-hidden="true">' + km + '</span>' +
        (r.feast ? '<span class="kl-note" aria-hidden="true">' + esc(r.feast) + '</span>' : '') + '</button>');
      row.addEventListener('click', () => { state.view = 'today'; state.dateISO = r.iso; state.expanded = null; window.scrollTo(0, 0); render(); });
      list.appendChild(row);
    });
    view.appendChild(list);
    view.appendChild(el('<p class="fig-cap kl-cap"><span class="fig">Fig. ' + roman(m) + '</span> The Kalendar of ' + esc(name) + '</p>'));
  }

  /* ================= reference view ================= */
  function renderRef() {
    const view = document.getElementById('view');
    view.innerHTML = '';
    /* a pace reads as a figure with its unit beside it, small; "see below"
       becomes a way to get there (v5.0.9) */
    const refRow = (k, v) => {
      const num = v.match(/^(\d+:\d+)\s*(\/km)$/);
      const val = num ? esc(num[1]) + '<small class="u">' + esc(num[2]) + '</small>'
        : /\bsee below\b/.test(v) ? esc(v.replace(/\s*—?\s*see below\b/, '')) + ' <button class="ref-jump" data-ref-jump="ref-easy-pace-by-phase">Easy pace by phase ↓</button>'
        : esc(v);
      return '<div class="ref-row pace-row' + (num ? ' numeric' : '') + '"><span>' + esc(k) + '</span><span class="v">' + val + '</span></div>';
    };
    const section = (id, node) => { node.id = id; node.tabIndex = -1; return node; };
    /* the race gets a statement card, not a table — and no third countdown:
       the top bar carries it on every screen (v5.11) */
    view.appendChild(el('<div class="ref ref-heading" id="ref-top"><h1>Reference</h1><p>Your training field guide</p></div>'));
    /* The field guide is a book (v4.78): a frontispiece (the race), then a
       contents page with every chapter numbered in red. Since v5.11 the
       contents page IS the chapters: each entry opens in place, where a
       second list of the same twelve titles had sat above the first. */
    const book = el('<section class="ref-book" id="ref-contents" aria-label="Reference chapters"><h2 class="rc-h">Contents</h2></section>');
    view.appendChild(el(
      '<div class="race-card">' +
      '<div class="rc-kicker"><i class="rc-laurel">' + emblemSVG('laurel') + '</i>' + esc(PLAN.race.name) + '</div>' +
      '<div class="rc-where">' + esc(fmtDate(PLAN.race.date)) + ' · gun ' + esc(PLAN.race.gun) +
      (PLAN.race.city ? ' · ' + esc(PLAN.race.city) : '') + '</div>' +
      '<div class="rc-goal">' + esc(PLAN.race.goal) + '<small>' + esc(PLAN.race.goalPace) + '</small></div>' +
      '<div class="rc-meta"><span>Fallback ' + esc(PLAN.race.fallback) + ' · ' + esc(PLAN.race.fallbackPace) + '</span><span>Floor ' + esc(PLAN.race.floor) + ' · ' + esc(PLAN.race.floorPace) + '</span></div>' +
      /* once the half is run, what it set (rule 7): race day is paced from it */
      (() => { const hs = savedHalfSec(), a = hs ? DB.raceAnchor(hs) : null; if (!a) return '';
        const rd = DB.buildDay(PLAN.race.date), pace = rd.run && rd.run.run.estPace ? rd.run.run.estPace : a.pace;
        return '<div class="rc-set"><b>Your ' + esc(recordTime(hs)) + ' half set it</b> ' + esc(String(a.target).split(' · ')[0]) + ' · race ' + esc(pace) + '/km</div>'; })() +
      (() => { const rd = DB.buildDay(PLAN.race.date); return rd.run ? runSkyHTML(PLAN.race.date, rd.run, 'race', 'rc', null) : ''; })() +
      '</div>'
    ));
    if (PLAN.race.course || PLAN.race.conditions) {
      view.appendChild(el(
        '<details class="ref ref-course"><summary>Course & conditions</summary>' +
        (PLAN.race.course ? '<div class="ref-note">' + esc(PLAN.race.course) + '</div>' : '') +
        (PLAN.race.conditions ? '<div class="ref-note">' + esc(PLAN.race.conditions) + '</div>' : '') +
        '</details>'
      ));
    }
    const paces = el(
      '<div class="ref" id="ref-paces" tabindex="-1">' +
      '<h2>Paces</h2>' + paceSpectrumHTML() + '<div class="ref-card pace-card">' +
      PLAN.paces.map((p) => refRow(p.type, withZones(p.pace))).join('') + '</div>' +
      (() => { const A = PLAN.recalibrationAnchors || [], txt = String(PLAN.recalibration || ''), cut = txt.indexOf('Race-day');
        if (!A.length || cut < 0) return '<div class="ref-note">' + esc(txt) + '</div>';
        const hs = savedHalfSec(), hit = hs ? DB.raceAnchor(hs) : null;
        return '<div class="ref-note no-init"><b>The Week 24 half sets race pace</b> · rule 7</div>' +
          '<div class="ref-card rc-anchors" role="table" aria-label="What the half sets"><div class="rca-h" role="row"><span role="columnheader">Half</span><span role="columnheader">Marathon</span><span role="columnheader">Race pace /km</span></div>' +
          A.map((a, i) => { const [target, race] = String(a.target).split(' · ');
            return '<div class="rca-r' + (i === 0 ? ' is-target' : '') + (a === hit ? ' is-yours' : '') + '" role="row"><span role="cell">' + esc(i === 0 ? 'under ' + String(A[1].half).split(/[–-]/)[0] : a.half) + '</span><span role="cell">' + esc(target) + '</span><span role="cell">' + esc(String(race || '').replace(/^race\s*/, '').replace(/\/km$/, '')) + (a === hit ? '<i>your half</i>' : '') + '</span></div>'; }).join('') + '</div>' +
          '<div class="ref-note no-init">' + esc(txt.slice(cut)) + '</div>'; })() +
      mpLadderHTML() +
      '</div>'
    );
    paces.querySelectorAll('[data-ref-jump]').forEach((j) => j.addEventListener('click', () => {
      const target = document.getElementById(j.dataset.refJump);
      if (!target) return;
      if (target.tagName === 'DETAILS') target.open = true;
      (target.querySelector('summary') || target).focus({ preventScroll: true }); target.scrollIntoView({ block: 'start' });
    }));
    view.appendChild(paces);
    view.appendChild(buildEasyBandSection());
    view.appendChild(section('ref-zones', buildZoneSection()));
    view.appendChild(section('ref-log', buildTrainingLogSection()));
    view.appendChild(buildRecalSection());
    view.appendChild(buildShoeSection());
    view.appendChild(buildOdoSection());
    view.appendChild(section('ref-daily-fuel', buildDailyFuelSection()));
    view.appendChild(section('ref-fuel', buildFuelSection()));
    view.appendChild(el(
      '<div class="ref">' +
      '<h2>Rules of the block</h2><ol class="ref-list">' +
      PLAN.rules.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ol>' +
      '<h2>Weekly load budget</h2>' + weekHoursHTML() + '<div class="ref-note">' + esc(PLAN.loadBudget) + '</div>' +
      (PLAN.openQuestions.some((q) => !/ANSWERED|SHIPPED/.test(q)) ? '<h2>Open questions</h2><ul class="ref-list qs">' : '<h2>Settled questions</h2><ul class="ref-list qs settled">') +
      PLAN.openQuestions.map((q) => '<li>' + esc(q) + '</li>').join('') + '</ul>' +
      '</div>'
    ));
    view.appendChild(section('ref-app', buildDiagSection()));
    view.appendChild(buildCalendarSection());
    view.appendChild(section('ref-data', buildDataSection()));
    if (window.Strava) view.appendChild(section('ref-strava', buildStravaSection()));
    view.querySelectorAll('[id^="ref-"]:not(#ref-top)').forEach((target) => {
      const back = el('<button class="ref-back">↑ Contents</button>');
      back.addEventListener('click', () => { book.scrollIntoView({ block: 'start' }); const f = book.querySelector('.ref-fold > summary'); if (f) f.focus({ preventScroll: true }); });
      target.appendChild(back);
    });
    // Move live nodes into native disclosures so their existing controls keep
    // their event handlers. Every section remains reachable from the index.
    let chapters = 0;
    Array.from(view.children).filter(node => node.matches('div.ref:not(.ref-heading)')).forEach(node => {
      const heading = node.querySelector('h2'); if (!heading) return;
      const title = heading.textContent;
      const id = node.id || 'ref-' + title.toLowerCase().replace(/[^a-z0-9]+/g,'-');
      const chapter = roman(++chapters);
      const fold = el('<details class="ref-fold" id="' + esc(id) + '" data-disclosure="' + esc(id) +
        '"><summary><b class="chap" aria-hidden="true">' + chapter + '</b><h2>' + esc(title) + '</h2><span aria-hidden="true">+</span></summary></details>');
      fold.open = openDetails.has(id);
      node.removeAttribute('id'); node.removeAttribute('tabindex'); heading.remove();
      if (!book.isConnected) node.before(book);
      book.appendChild(fold); fold.appendChild(node);
    });
    view.querySelector('.ref-heading p').textContent = 'Your training field guide, in ' + roman(chapters) + ' chapters';
  }

  /* ---- tune-up recalibrator (§10, advisory — the plan file stays canonical) ---- */
  function parseHalf(s) {
    const m = String(s).trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m || +m[2] >= 60 || +(m[3] || 0) >= 60) return null;
    const sec = (+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0));
    return sec >= 4200 && sec <= 12000 ? sec : null;      // 1:10–3:20 sanity band
  }
  function fmtClock(sec) {
    /* Round to whole minutes FIRST, then split. Rounding the remainder on
       its own lets it reach 60 and print an hour that does not exist: a 1:55
       half projected 3:59:47, which came out as "3:60". */
    const mins = Math.round(sec / 60);
    return Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
  }
  function fmtPace(secPerKm) {
    return DB.fmtPaceSec(Math.round(secPerKm)) + '/km';
  }
  function recalVerdict(halfSec) {
    const riegel = halfSec * Math.pow(2, 1.06);           // T×(42.195/21.0975)^1.06
    return '<p>Compare your result with the plan’s reference anchors:</p>' +
      '<div class="recal-anchors">' + PLAN.recalibrationAnchors.map(a =>
        '<div class="ref-row"><span>' + esc(a.half) + '</span><span class="v">' + esc(a.target) + '</span></div>').join('') + '</div>' +
      '<p>' + esc(PLAN.recalibration) + '</p>' +
      '<p>Riegel model projection: <b>' + esc(fmtClock(riegel)) + '</b> (' + esc(fmtPace(riegel / 42.195)) + '). ' +
      'A model estimate, not an automatic race target.</p>' +
      '<p>No additional bands are defined between or beyond these anchors. Your training plan has not changed.</p>';
  }

  /* The tune-up as a ruler (v4.81): half-marathon time along the bottom,
     the plan's anchors (PLAN.recalibrationAnchors) laid on it as bands with
     their marathon targets, and the saved result pinned where it landed. */
  function recalRulerHTML(halfSec) {
    const anchors = (PLAN.recalibrationAnchors || []).map((a) => {
      const t = String(a.half).replace(/[~≈]/g, '').split(/\s*[–-]\s*/).map((x) => parseHalf(x.length <= 4 ? x + ':00' : x));
      if (!t[0]) return null;
      const lo = t[0], hi = t[1] || t[0];
      return { lo: lo - (t[1] ? 0 : 45), hi: hi + (t[1] ? 59 : 45), target: a.short || a.target, first: false };
    }).filter(Boolean);
    if (!anchors.length) return '';
    anchors[0].first = true;
    const W = 320, Y = 40, lo = Math.floor((Math.min(...anchors.map((a) => a.lo)) - 150) / 300) * 300, hi = Math.ceil((Math.max(...anchors.map((a) => a.hi)) + 150) / 300) * 300;
    const X = (sec) => 12 + ((Math.max(lo, Math.min(hi, sec)) - lo) / (hi - lo)) * (W - 24);
    const hm = (sec) => Math.floor(sec / 3600) + ':' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    let ticks = '';
    for (let t = lo; t <= hi; t += 60) {
      const x = X(t), major = t % 300 === 0;
      ticks += '<path class="rr-tick' + (major ? ' major' : '') + '" d="M' + x.toFixed(1) + ' ' + Y + ' L' + x.toFixed(1) + ' ' + (Y + (major ? 6 : 3)) + '"/>' +
        (major ? '<text class="rr-t" x="' + x.toFixed(1) + '" y="' + (Y + 17) + '">' + hm(t) + '</text>' : '');
    }
    const bands = anchors.map((a) => {
      const x0 = X(a.lo), x1 = X(a.hi);
      return '<rect class="rr-band' + (a.first ? ' goal' : '') + '" x="' + x0.toFixed(1) + '" y="' + (Y - 12) + '" width="' + Math.max(4, x1 - x0).toFixed(1) + '" height="12" rx="3"/>' +
        '<text class="rr-l' + (a.first ? ' goal' : '') + '" x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + (Y - 18) + '">' + esc(a.target) + '</text>';
    }).join('');
    const pin = halfSec ? '<path class="rr-pin" d="M' + X(halfSec).toFixed(1) + ' ' + (Y - 15) + ' L' + X(halfSec).toFixed(1) + ' ' + (Y + 2) + '"/>' +
      '<circle class="rr-dot" cx="' + X(halfSec).toFixed(1) + '" cy="' + (Y - 6) + '" r="4"/>' : '';
    return '<figure class="recal-ruler" role="img" aria-label="' + esc('The tune-up anchors on a half-marathon time scale: ' +
      (PLAN.recalibrationAnchors || []).map((a) => a.half + ' means ' + a.target).join('; ') + (halfSec ? '; your time ' + fmtClock(halfSec) : '')) + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + (Y + 22) + '" aria-hidden="true"><path class="rr-base" d="M12 ' + Y + ' L' + (W - 12) + ' ' + Y + '"/>' +
      ticks + bands + pin + '</svg><figcaption class="fig-cap"><span class="fig">Half</span> → the marathon it earns</figcaption></figure>';
  }

  function buildRecalSection() {
    const saved = readJSONSafeString('recal');
    const wrap = el(
      '<div class="ref"><h2>Tune-up recalibrator</h2><div class="ref-card data-card">' +
      '<div class="recal-fig">' + recalRulerHTML(parseHalf(saved)) + '</div>' +
      '<div class="ref-note">After the Week-24 half (Sun 13 Dec), enter your time. §10 sets the target — ambition doesn’t.</div>' +
      '<div class="data-actions"><input class="recal-in" inputmode="numeric" ' +
      'placeholder="1:35:00" value="' + esc(saved) + '" aria-label="Half marathon time"> ' +
      '<button data-io="recal">Compare time</button></div>' +
      '<div class="data-msg recal-out" role="status"></div></div></div>'
    );
    const input = wrap.querySelector('.recal-in');
    const out = wrap.querySelector('.recal-out');
    const show = (raw) => {
      const sec = parseHalf(raw);
      wrap.querySelector('.recal-fig').innerHTML = recalRulerHTML(sec);
      if (!sec) { out.textContent = raw ? 'Time reads as h:mm or h:mm:ss — e.g. 1:35:00.' : ''; return; }
      out.innerHTML = recalVerdict(sec);
    };
    wrap.querySelector('[data-io="recal"]').addEventListener('click', () => {
      const raw = input.value.trim();
      if (!raw || parseHalf(raw)) {
        try { localStorage.setItem('recal', raw); } catch (e) { /* fine */ }
      }
      show(raw);
    });
    if (saved) show(saved);
    return wrap;
  }
  function readJSONSafeString(key) {
    try { return localStorage.getItem(key) || ''; } catch (e) { return ''; }
  }

  /* ---- Pro 4 odometer (§11) ---- */
  /* Easy pace is the block's slowest-moving progress signal — a static
     band would hide it. Marks the live phase and names the benchmark. */
  /* The easy bands as a ladder (v4.82): one rung per phase on a single pace
     axis, slower on the left and quicker on the right, the legal band
     outlined and the clear-day range filled, this phase lit — and the median
     of your last few logged easy runs ruled across every rung, so the band
     and what you actually run sit on the same scale. */
  function paceLadderHTML(bands, live) {
    const span = (str) => String(str).split(/\s*[–-]\s*/).map(DB.parsePace);
    const rungs = bands.map((b, i) => {
      const [bl, bh] = span(b.band), [gl, gh] = span(b.good);
      const to = i + 1 < bands.length ? bands[i + 1].fromWk - 1 : 30;
      return { bl, bh, gl, gh, now: b === live, label: b.fromWk === to ? 'Wk ' + b.fromWk : 'Wk ' + b.fromWk + '–' + to };
    }).filter((r) => r.bl && r.bh && r.gl && r.gh);
    if (!rungs.length) return '';
    const easy = runLogHistory().filter((e) => e.cls === 'easy' && !e.x && e.iso <= todayISO()).slice(-6);
    const med = easy.length >= 3 ? easy.map((e) => e.paceSec).sort((a, b) => a - b)[Math.floor(easy.length / 2)] : null;
    const slow = Math.ceil((Math.max(...rungs.map((r) => r.bh), med || 0) + 4) / 10) * 10;
    const fast = Math.floor((Math.min(...rungs.map((r) => r.bl), med || 9999) - 4) / 10) * 10;
    const L = 64, R = 300, X = (sec) => L + ((slow - sec) / (slow - fast)) * (R - L), RH = 20, TOP = 8;
    let svg = '';
    for (let t = fast; t <= slow; t += 10) {
      const x = X(t);
      svg += '<path class="pl-grid" d="M' + x.toFixed(1) + ' ' + TOP + ' L' + x.toFixed(1) + ' ' + (TOP + rungs.length * RH) + '"/>' +
        '<text class="pl-t" x="' + x.toFixed(1) + '" y="' + (TOP + rungs.length * RH + 12) + '">' + DB.fmtPaceSec(t) + '</text>';
    }
    rungs.forEach((r, i) => {
      const y = TOP + i * RH + 4, h = RH - 8;
      svg += '<text class="pl-l' + (r.now ? ' now' : '') + '" x="' + (L - 8) + '" y="' + (y + h - 2) + '">' + esc(r.label) + '</text>' +
        '<rect class="pl-band' + (r.now ? ' now' : '') + '" x="' + X(r.bh).toFixed(1) + '" y="' + y + '" width="' + (X(r.bl) - X(r.bh)).toFixed(1) + '" height="' + h + '" rx="3"/>' +
        '<rect class="pl-good' + (r.now ? ' now' : '') + '" x="' + X(r.gh).toFixed(1) + '" y="' + (y + 2) + '" width="' + (X(r.gl) - X(r.gh)).toFixed(1) + '" height="' + (h - 4) + '" rx="2"/>';
    });
    if (med) {
      const x = X(med);
      svg += '<path class="pl-you" d="M' + x.toFixed(1) + ' ' + (TOP - 4) + ' L' + x.toFixed(1) + ' ' + (TOP + rungs.length * RH) + '"/>' +
        '<circle class="pl-youdot" cx="' + x.toFixed(1) + '" cy="' + (TOP - 4) + '" r="2.6"/>';
    }
    return '<figure class="pace-ladder" role="img" aria-label="' + esc('Easy pace bands by phase, quicker to the right' +
      (med ? '; your last ' + easy.length + ' easy runs have a median of ' + DB.fmtPaceSec(med) + ' per km' : '')) + '">' +
      '<svg viewBox="0 0 320 ' + (TOP + rungs.length * RH + 18) + '" aria-hidden="true">' + svg + '</svg>' +
      '<figcaption class="pl-cap"><span><i class="k band"></i>band</span><span><i class="k good"></i>clear day</span>' +
      (med ? '<span><i class="k you"></i>your last ' + easy.length + ' easy · ' + DB.fmtPaceSec(med) + '</span>' : '') +
      '<span class="dir">slower ← → quicker</span></figcaption></figure>';
  }

  /* This week, hour by hour (v4.86): a Book of Hours laid flat. Seven
     strips of twenty-four hours, each block painted in its category's
     colour (a run in its class: red hard, white long), the nights from
     lights out to waking dark, and every category's hours totalled from
     the week as planned. It sits over the plan's own load budget. */
  const HOUR_NAMES = { run: 'running', xt: 'basketball', gym: 'gym', study: 'study', german: 'German', work: 'work & commute',
    meal: 'meals', free: 'free', reading: 'reading', routine: 'routine' };
  function weekHoursHTML() {
    const today = todayISO(), mon = mondayOf(today);
    const L = 22, R = 312, RH = 13, GAP = 5, TOP = 14, X = (m) => L + (m / 1440) * (R - L);
    const tot = {}, days = [];
    let sleep = 0, svg = '';
    for (const h of [0, 6, 12, 18, 24]) {
      svg += '<path class="wh-grid" d="M' + X(h * 60).toFixed(1) + ' ' + (TOP - 3) + ' V' + (TOP + 7 * (RH + GAP) - GAP + 2) + '"/>' +
        '<text class="wh-t" x="' + X(h * 60).toFixed(1) + '" y="' + (TOP - 6) + '">' + String(h % 24).padStart(2, '0') + '</text>';
    }
    for (let i = 0; i < 7; i++) {
      const iso = DB.addDays(mon, i), day = DB.buildDay(iso), y = TOP + i * (RH + GAP);
      const wake = day.blocks.find((b) => /wake|alarm/i.test(b.title));
      const out = day.blocks.find((b) => /lights out/i.test(b.title));
      const night = [[0, wake ? wake.startMin : 0], [out ? out.startMin : 1440, 1440]];
      night.forEach(([a, b], k) => {
        if (b <= a) return;
        sleep += b - a;
        svg += '<rect class="wh-sleep" x="' + X(a).toFixed(1) + '" y="' + y + '" width="' + (X(b) - X(a)).toFixed(1) + '" height="' + RH + '"/>';
        /* a few still stars in each night, placed the same way every time */
        for (let s = 0; s < Math.floor((b - a) / 150); s++) {
          const f = ((i * 7 + s * 13 + k * 5) % 17) / 17, g = ((i * 11 + s * 7 + k * 3) % 13) / 13;
          svg += '<circle class="wh-star" cx="' + (X(a + 20 + f * (b - a - 40))).toFixed(1) + '" cy="' + (y + 3 + g * (RH - 6)).toFixed(1) + '" r="' + (s % 3 ? 0.5 : 0.8) + '"/>';
        }
      });
      day.blocks.forEach((b) => {
        if (b === out) return;
        const s = Math.max(0, b.startMin), e = Math.min(1440, b.endMin);
        if (e <= s) return;
        tot[b.cat] = (tot[b.cat] || 0) + (e - s);
        const rc = b.run ? DB.runClass(b) : '';
        svg += '<rect class="wh-b' + (rc === 'quality' || rc === 'race' ? ' hard' : rc === 'long' ? ' long' : '') + '" x="' + (X(s) + 0.4).toFixed(1) + '" y="' + y +
          '" width="' + Math.max(0.8, X(e) - X(s) - 0.8).toFixed(1) + '" height="' + RH + '" style="--c:' + (CAT_VAR[b.cat] || CAT_VAR.routine) + '"/>';
      });
      svg += '<text class="wh-d' + (iso === today ? ' now' : '') + '" x="' + (L - 7) + '" y="' + (y + RH - 3) + '">' + DAY_SHORT[i].slice(0, 1) + '</text>';
      if (iso === today) svg += '<rect class="wh-today" x="' + (L - 1.5) + '" y="' + (y - 1.5) + '" width="' + (R - L + 3) + '" height="' + (RH + 3) + '" rx="2"/>';
      days.push(iso);
    }
    const hrs = (m) => { const h = Math.round(m / 30) / 2; return (h === Math.round(h) ? h : h.toFixed(1)) + 'h'; };
    const cats = Object.keys(tot).sort((a, b) => tot[b] - tot[a]);
    const legend = cats.map((c) => '<span><i class="wh-e" style="color:' + (CAT_VAR[c] || CAT_VAR.routine) + '">' + emblemSVG(emblemKind({ cat: c, title: '' })) + '</i>' +
      esc(HOUR_NAMES[c] || c) + ' <b>' + hrs(tot[c]) + '</b></span>').join('') +
      '<span><i class="wh-e wh-night">' + emblemSVG('moon') + '</i>sleep <b>' + hrs(sleep) + '</b></span>';
    const H = TOP + 7 * (RH + GAP) - GAP + 4;
    return '<figure class="week-hours" role="img" aria-label="' + esc('This week as planned, hour by hour: ' +
      cats.map((c) => (HOUR_NAMES[c] || c) + ' ' + hrs(tot[c])).join(', ') + ', sleep ' + hrs(sleep) + '.') + '">' +
      '<figcaption class="wh-head"><span class="fig">Fig.' + (DB.buildDay(days[0]).week ? ' ' + roman(DB.buildDay(days[0]).week) : '') + '</span> This week, hour by hour <small>' + esc(fmtShort(days[0]) + ' – ' + fmtShort(days[6])) + ' · as planned</small></figcaption>' +
      '<svg viewBox="0 0 320 ' + H + '" aria-hidden="true">' + svg + '</svg>' +
      '<div class="wh-legend">' + legend + '</div></figure>';
  }

  /* The marathon-pace ladder (v5.19): each step from its week, this week's
     lit, the race-pace steps naming what the saved half set. */
  function mpLadderHTML() {
    const steps = PLAN.mpSteps || [];
    if (!steps.length) return '';
    const wk = DB.weekNumber(todayISO()), last = DB.weekNumber(PLAN.race.date);
    const rows = steps.map((s, i) => {
      const to = i + 1 < steps.length ? steps[i + 1].fromWk - 1 : last;
      const now = wk >= s.fromWk && wk <= to;
      const half = s.race ? DB.raceAnchor(savedHalfSec()) : null;
      const v = s.race ? (half ? half.pace + '/km · from your half' : 'race pace · set by the half') : s.pace + '/km';
      return '<div class="ref-row pace-row' + (now ? ' is-now' : '') + '"><span>Wk ' + s.fromWk + (to > s.fromWk ? '–' + to : '') + (now ? ' · now' : '') +
        '</span><span class="v">' + (now ? '<b>' + esc(v) + '</b>' : esc(v)) + '</span></div>';
    }).join('');
    /* the log against the ladder (v5.20): the pace the next MP run will be
       asked for, when the heart rate has not yet let the ladder step */
    let earned = '';
    for (let i = 0; i <= 70 && !earned; i++) {
      const d = DB.addDays(todayISO(), i), day = DB.buildDay(d);
      if (!day.run || !DB.isMpSession(day.run.title) || !DB.mpSegmentKm(day.run.title)) continue;
      if (i === 0 && (getRunLogEntry(d) || {}).sec > 0) continue;      // today's is run: the next one
      const step = mpPaceFor(d), why = mpWhy(step);
      if (step.earned && why) earned = '<div class="ref-row pace-row mp-earned"><span>Your next MP run · ' + esc(fmtShort(d)) + '</span><span class="v"><b>' + esc(step.say) + '</b></span></div>' +
        '<p class="mp-earned-why">' + esc(why.charAt(0).toUpperCase() + why.slice(1)) + '.</p>';
      break;
    }
    return '<div class="ref-note"><b>Marathon pace in training</b> · steps down by heart rate</div><div class="ref-card pace-card mp-ladder">' + rows + earned + '</div>' +
      '<div class="ref-note">' + esc(PLAN.mpStepRule || '') + '</div>';
  }

  /* The block's paces on one line (v4.86), slower to the left: this
     phase's easy band, the race target and its fallback (v5.19), and the tempo's
     clear-day readout drawn dashed because it is a readout, not a target.
     The gap from easy to MP is measured, and your last logged MP segment
     is pinned where it landed. Every number is read from the plan. */
  function paceSpectrumHTML() {
    const span = (str) => String(str || '').split(/\s*[–-]\s*/).map(DB.parsePace);
    const band = DB.easyBand(DB.weekNumber(todayISO()));
    const [bl, bh] = band ? span(band.band) : [null, null];
    const mp = DB.parsePace(String(PLAN.race.goalPace).replace(/\/km$/, ''));
    const st = DB.parsePace(String(PLAN.race.fallbackPace || '').replace(/\/km$/, ''));
    const tm = String(PLAN.tempoPaceNote || '').match(/CLEAR day expect (\d:\d\d)\s*[–-]\s*(\d:\d\d)/);
    const [tl, th] = tm ? [DB.parsePace(tm[1]), DB.parsePace(tm[2])] : [null, null];
    if (!bl || !bh || !mp) return '';
    const lastMp = runLogHistory().filter((e) => e.mpPaceSec > 0 && e.iso <= todayISO()).pop();
    const pts = [bl, bh, mp, st, tl, th, lastMp && lastMp.mpPaceSec].filter(Boolean);
    const slow = Math.ceil((Math.max(...pts) + 8) / 15) * 15, fast = Math.floor((Math.min(...pts) - 8) / 15) * 15;
    const L = 12, R = 308, AX = 46, X = (sec) => L + ((slow - sec) / (slow - fast)) * (R - L);
    let svg = '';
    for (let t = Math.ceil(fast / 30) * 30; t <= slow; t += 30) {
      svg += '<path class="ps-tick" d="M' + X(t).toFixed(1) + ' ' + (AX - 3) + ' V' + (AX + 3) + '"/>' +
        '<text class="ps-t" x="' + X(t).toFixed(1) + '" y="' + (AX + 14) + '">' + DB.fmtPaceSec(t) + '</text>';
    }
    svg = '<path class="ps-axis" d="M' + L + ' ' + AX + ' H' + R + '"/>' + svg;
    /* easy: the band on the axis, lit grey */
    svg += '<rect class="ps-easy" x="' + X(bh).toFixed(1) + '" y="' + (AX - 5) + '" width="' + (X(bl) - X(bh)).toFixed(1) + '" height="10" rx="5"/>' +
      '<text class="ps-l" x="' + ((X(bh) + X(bl)) / 2).toFixed(1) + '" y="' + (AX - 13) + '">EASY</text>';
    /* threshold readout: dashed, red, as a readout */
    if (tl && th) svg += '<rect class="ps-tempo" x="' + X(th).toFixed(1) + '" y="' + (AX - 5) + '" width="' + (X(tl) - X(th)).toFixed(1) + '" height="10" rx="5"/>' +
      '<text class="ps-l hard" x="' + ((X(th) + X(tl)) / 2).toFixed(1) + '" y="' + (AX - 13) + '">' + (Math.abs((X(th) + X(tl)) / 2 - X(mp)) < 44 ? 'Z4' : 'Z4 READOUT') + '</text>';   /* a target beside the readout leaves room for its zone only */
    /* the race target's own mark, and the fallback beside it */
    svg += '<path class="ps-mp" d="M' + X(mp).toFixed(1) + ' ' + (AX - 30) + ' V' + (AX + 5) + '"/>' +
      '<circle class="ps-mpdot" cx="' + X(mp).toFixed(1) + '" cy="' + (AX - 30) + '" r="3.2"/>' +
      '<text class="ps-l mp" x="' + X(mp).toFixed(1) + '" y="' + (AX - 37) + '">TARGET ' + DB.fmtPaceSec(mp) + '</text>';
    if (st) svg += '<path class="ps-st" d="M' + X(st).toFixed(1) + ' ' + (AX - 16) + ' V' + (AX + 5) + '"/>' +
      '<circle class="ps-stdot" cx="' + X(st).toFixed(1) + '" cy="' + (AX - 16) + '" r="2.6"/>';
    /* the distance between easy and marathon pace, bracketed under the line */
    const gap = bl - mp, gy = AX + 26;
    if (gap > 0) svg += '<path class="ps-gap" d="M' + X(bl).toFixed(1) + ' ' + (gy - 4) + ' V' + gy + ' H' + X(mp).toFixed(1) + ' V' + (gy - 4) + '"/>' +
      '<text class="ps-g" x="' + ((X(bl) + X(mp)) / 2).toFixed(1) + '" y="' + (gy + 11) + '">' + gap + ' s/km easy → target</text>';
    if (lastMp) {
      const x = X(lastMp.mpPaceSec);
      svg += '<path class="ps-you" d="M' + x.toFixed(1) + ' ' + (AX - 8) + ' V' + (AX + 8) + '"/><circle class="ps-youdot" cx="' + x.toFixed(1) + '" cy="' + (AX + 8) + '" r="2.4"/>';
    }
    const label = 'Paces, slower to the left: easy ' + band.band + ', race target ' + DB.fmtPaceSec(mp) +
      (st ? ', fallback ' + DB.fmtPaceSec(st) : '') + (tl ? ', threshold readout ' + tm[1] + '–' + tm[2] : '') +
      (lastMp ? '; your last marathon-pace segment ' + DB.fmtPaceSec(Math.round(lastMp.mpPaceSec)) : '');
    return '<figure class="pace-spectrum" role="img" aria-label="' + esc(label) + '"><svg viewBox="0 0 320 ' + (gy + 16) + '" aria-hidden="true">' + svg + '</svg>' +
      '<figcaption class="pl-cap"><span><i class="k ps-ke"></i>easy · Wk ' + DB.weekNumber(todayISO()) + '</span><span><i class="k ps-kmp"></i>target</span>' +
      (st ? '<span><i class="k ps-kst"></i>fallback ' + DB.fmtPaceSec(st) + '</span>' : '') +
      (lastMp ? '<span><i class="k you"></i>your last MP · ' + DB.fmtPaceSec(Math.round(lastMp.mpPaceSec)) + '</span>' : '') +
      '<span class="dir">slower ← → quicker</span></figcaption></figure>';
  }

  function buildEasyBandSection() {
    const wk = DB.weekNumber(todayISO());
    const live = DB.easyBand(wk);
    const bands = PLAN.easyBands;
    const rows = bands.map((b, i) => {
      const to = i + 1 < bands.length ? bands[i + 1].fromWk - 1 : 30;
      const span = b.fromWk === to ? 'Wk ' + b.fromWk : 'Wk ' + b.fromWk + '–' + to;
      const now = b === live;
      return '<div class="ref-row stack' + (now ? ' is-now' : '') + '">' +
        '<span>' + (now ? '<i class="dot" style="background:var(--accent)"></i>' : '') +
        esc(span) + '</span>' +
        '<span class="v">' + esc(b.band) + ' · good day <b>' + esc(b.good) + '</b></span></div>';
    }).join('');
    const bm = PLAN.benchmark;
    return el(
      '<div class="ref"><h2>Easy pace by phase</h2>' + paceLadderHTML(bands, live) + '<div class="ref-card">' + rows + '</div>' +
      '<div class="ref-note no-init"><b>Now (Wk ' + wk + '):</b> band ' + esc(live.band) +
      '/km · a clear, 7/10 day should return <b>' + esc(live.good) + '</b>. ' + esc(live.note) + '</div>' +
      '<div class="ref-note"><b>Benchmark:</b> ' + esc(bm.slot) + '. ' + esc(bm.log) + '<br>' +
      bm.conditions.map((c) => '· ' + esc(c)).join('<br>') + '</div>' +
      '<div class="ref-note">' + esc(bm.expect) + '</div></div>'
    );
  }

  /* Fuelling maths (§12 rule 4). The gel interval IS the carb rate, and
     that arithmetic is the whole point — "every 35–40 min" sounds like a
     rule but is really a number, and that number is too small for a
     3h45 race. Shown as a ladder with this week's long run placed on it. */
  function buildFuelSection() {
    const g = PLAN.gels;
    const wk = DB.weekNumber(todayISO());
    const row = DB.weekRow(PLAN.blocks[0], wk);
    const lrMin = row && row.lr ? Math.round(row.lr * PLAN.pacing.long) : 0;
    /* which tier this week's long run falls in — the one to rehearse */
    const liveEvery = lrMin > g.longRunMin ? 30 : lrMin > g.minRunMin ? 35 : 0;
    /* Widest rate in the ladder sets the bar scale, so the rows read as a
       ladder at a glance rather than as five numbers. */
    const maxRate = Math.max.apply(null, g.ladder.map((l) => l.rate));
    const rows = g.ladder.map((l) => {
      const now = l.every === liveEvery;
      const race = /RACE/.test(l.note);
      return '<div class="frow' + (now ? ' is-now' : '') + (race ? ' is-race' : '') + '">' +
        '<span class="fi">every ' + l.every + ' min</span>' +
        '<span class="fr">' + l.rate + ' g/h</span>' +
        '<span class="fbar"><i style="width:' + Math.round((l.rate / maxRate) * 100) + '%"></i></span>' +
        '<span class="fn">' + esc(l.note) + '</span></div>';
    }).join('');
    const live = lrMin
      ? '<b>Wk ' + wk + ':</b> the long run is ~' + lrMin + ' min, so ' +
        (liveEvery ? 'take a gel every ' + (liveEvery === 35 ? '35–40' : '30') + ' min.'
                   : 'it is under 90 min — no gels needed, but drink.')
      : '<b>Wk ' + wk + ':</b> no long run this week.';
    return el(
      '<div class="ref"><h2>Fuelling</h2>' +
      '<div class="ref-note">One ' + g.gelG + ' g gel = <b>' + g.carbG + ' g carbs</b> · ' +
      g.kcal + ' kcal · ' + g.sodiumMg + ' mg sodium. So the interval you choose ' +
      '<i>is</i> the carb rate:</div>' +
      '<div class="ref-card fuel">' + rows + '</div>' +
      '<div class="ref-note no-init">' + live + '</div>' +
      '<div class="ref-note">' + esc(g.targetNote) + '</div>' +
      '<div class="ref-note"><b>Salt is the gap.</b> ' + esc(g.sodiumNote) + '</div>' +
      (g.caffeine ? '<div class="ref-note"><b>Caffeine.</b> ' + esc(g.caffeine) + '</div>' : '') +
      '</div>'
    );
  }

  /* ---- the day's fuel (v5.15, the owner's request; the chalice v5.16) ----
     A calorie target for each day from PLAN.energy and the body stats the
     owner enters once on this phone (`body`, never in the repo; in the
     backup beside `hr`). What became of the day counts: a skipped or
     moved-away session costs nothing, one moved in does, a logged run
     counts as run. Since v5.16 the target splits into macros
     (DB.macroTargets), and the day's totals can be entered from a food
     diary in the evening (`eat-ISO`, optional): the cup then fills toward
     a dotted line at the target. */
  const getBody = () => readJSON('body', null);
  const fmtKcal = (n) => Math.round(n).toLocaleString('en-GB');
  const eatKey = (iso) => 'eat-' + iso;
  /* only a day that has come carries its totals, like every other record */
  const bankedEaten = (iso) => { if (iso > todayISO()) return null; const e = readJSON(eatKey(iso), null); return DB.validEaten(e) ? e : null; };
  function fuelFor(iso, day) {
    const body = getBody();
    if (!DB.validBody(body)) return null;
    const d = day || DB.buildDay(iso), o = getOvr(iso);
    const moveIn = getMoveIn(iso).filter((m) => m.start && m.end).map((m) => ({ id: m.id, title: m.title, cat: m.cat, run: m.run || null, doable: true,
      startMin: DB.parseHM(m.start), endMin: DB.parseHM(m.end) }));
    return DB.energyTarget(d, body, { skip: o.skip, moved: o.moved, moveIn, log: bankedLog(iso) });
  }
  /* tomorrow's run as it stands, for the carb-forward evening (§6) */
  function nextRunKm(iso) {
    const n = DB.addDays(iso, 1), d = DB.buildDay(n), o = getOvr(n);
    let km = d.run && !o.skip[d.run.id] && !o.moved[d.run.id] ? d.run.run.km : 0;
    getMoveIn(n).forEach((m) => { if (m.cat === 'run' && m.run && m.run.km > km) km = m.run.km; });
    return km;
  }
  function fuelDay(iso, day) {
    const d = day || DB.buildDay(iso), t = fuelFor(iso, d);
    return t ? { iso, day: d, t, m: DB.macroTargets(d, t, getBody(), nextRunKm(iso)) } : null;
  }
  const fuelWeek = (iso) => Array.from({ length: 7 }, (_, i) => fuelDay(DB.addDays(mondayOf(iso), i)));
  function openFuelChapter() {
    state.view = 'ref'; openDetails.add('ref-daily-fuel'); render();
    const s = document.getElementById('ref-daily-fuel');
    if (s) { s.scrollIntoView({ block: 'start' }); const f = s.querySelector('summary'); if (f) f.focus({ preventScroll: true }); }
  }
  function fuelRowsHTML(t) {
    const row = (k, v, cls) => '<div class="fd-row' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b></div>';
    return row('Your body at rest', fmtKcal(t.bmr)) +
      row('Everyday life · ×' + t.pal, '+' + fmtKcal(t.base - t.bmr)) +
      t.items.map((it) => row(esc(it.title) + (it.kind === 'run' && it.km ? ' <small>' + (Math.round(it.km * 10) / 10) + ' km</small>' : ''), '+' + fmtKcal(it.kcal), 'k-' + esc(it.kind))).join('') +
      (t.adjust ? row(esc(t.adjust.label), (t.adjust.kcal < 0 ? '−' : '+') + fmtKcal(Math.abs(t.adjust.kcal)), 'k-adj') : '');
  }
  /* The chalice (v5.16): an engraved cup, the meal's colour for its wine,
     filled to a fraction — the day's share of the week's biggest table, or,
     with the day's totals entered, toward a dotted line at the target.
     The empty part is hatched like an engraving; gadroons at the foot of
     the bowl, a knop with its gem on the stem. Decorative: the figures say it. */
  let cupN = 0;
  function chaliceSVG(frac, lit, line) {
    const f1 = (n) => String(Math.round(n * 10) / 10);
    const u = 'cup' + (cupN++), top = 9, bot = 33, lev = bot - (bot - top) * Math.max(0.08, Math.min(1, frac));
    const bowl = 'M6 ' + top + ' C6 24 12.5 ' + bot + ' 20 ' + bot + ' C27.5 ' + bot + ' 34 24 34 ' + top + ' Z';
    /* the bowl's half-width at a height, for the wine's surface */
    const half = (y) => 14 * Math.sqrt(Math.max(0, 1 - Math.pow((y - top) / (bot - top), 2.2)));
    let hatch = '';
    for (let x = -10; x < 40; x += 2) hatch += 'M' + x + ' ' + top + 'l' + f1(lev - top) + ' ' + f1(lev - top);
    let lobes = '';
    for (let k = -2; k <= 2; k++) lobes += 'M' + f1(20 + k * 4.4) + ' ' + f1(bot - 1.2 - Math.abs(k) * 1.6) + 'q' + f1(k * 0.6) + ' -4.5 0 -8';
    return '<svg class="cup' + (lit ? ' lit' : '') + '" viewBox="0 0 40 62" aria-hidden="true" focusable="false"><defs><clipPath id="' + u + '"><path d="' + bowl + '"/></clipPath>' +
      '<linearGradient id="' + u + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cup-w0"/><stop offset="1" class="cup-w1"/></linearGradient>' +
      (lit ? '<radialGradient id="' + u + 'g"><stop offset="0" class="cup-g0"/><stop offset="1" class="cup-g1"/></radialGradient>' : '') + '</defs>' +
      (lit ? '<circle cx="20" cy="24" r="21" fill="url(#' + u + 'g)"/>' : '') +
      '<g clip-path="url(#' + u + ')"><path class="cup-hatch" d="' + hatch + '"/>' +
      '<rect fill="url(#' + u + 'w)" x="0" y="' + f1(lev) + '" width="40" height="' + f1(bot - lev + 1) + '"/>' +
      '<path class="cup-lobe" d="' + lobes + '"/></g>' +
      (line != null ? '<path class="cup-target" d="M2 ' + f1(bot - (bot - top) * line) + 'H38"/>' : '') +
      '<ellipse class="cup-men" cx="20" cy="' + f1(lev) + '" rx="' + f1(half(lev)) + '" ry="1.4"/>' +
      '<path class="cup-line" d="' + bowl + '"/><ellipse class="cup-rim" cx="20" cy="' + top + '" rx="14" ry="2.4"/>' +
      '<path class="cup-line" d="M18.5 ' + bot + 'V47M21.5 ' + bot + 'V47"/><path class="cup-band" d="M16.5 ' + (bot + 1.6) + 'H23.5"/>' +
      '<ellipse class="cup-knop" cx="20" cy="40" rx="4.2" ry="2.4"/><circle class="cup-gem" cx="20" cy="40" r=".9"/>' +
      '<path class="cup-foot" d="M9.5 54.5 Q12 49.5 18.5 47.5 H21.5 Q28 49.5 30.5 54.5 Z"/><path class="cup-line" d="M8.5 55 H31.5"/>' +
      '<path class="cup-band" d="M12.5 52.5 Q20 50 27.5 52.5"/></svg>';
  }
  const EAT_LINE = 0.82;   // with the day's totals in, the target sits here in the cup
  function buildFuelCard(iso, day) {
    const f = fuelDay(iso, day), today = iso === todayISO(), name = today ? 'Today’s fuel' : 'The day’s fuel';
    if (!f) {
      const b = el('<button class="fuel-set"><i class="fd-emb">' + emblemSVG('goblet') + '</i><span><b>' + name +
        '</b> · set your weight, height and age once for a daily calorie target</span><span class="fs-go" aria-hidden="true">↗</span></button>');
      b.addEventListener('click', openFuelChapter);
      return b;
    }
    const { t, m } = f, E = bankedEaten(iso), K = fmtKcal, key = iso + '|fuel';
    const top = Math.max(...fuelWeek(iso).map((w) => w.t.kcal));
    const col = (label, cls, g, share, ate) => '<span class="fx-m ' + cls + (ate != null ? ' ate' : '') + '"><span class="fx-ml"><i></i>' + label + '</span> ' + (ate != null
      ? '<b>' + K(ate) + ' <small>/\u00a0' + K(g) + '\u00a0g</small></b> <em class="fx-mb"><i style="width:' + Math.min(100, Math.round(ate / Math.max(1, g) * 100)) + '%"></i></em>'
      : '<b>' + K(g) + '<small>g</small></b> <em>' + Math.round(share * 100) + '%</em>') + '</span>';
    let head;
    if (E) {
      const diff = t.kcal - E.kcal, r = (PLAN.energy.round || 50);
      const gap = Math.abs(diff) < r ? 'On target' : K(Math.abs(diff)) + ' kcal ' + (diff > 0 ? (today ? 'to go' : 'under') : 'over');
      const when = E.at ? ' · entered ' + (E.on && E.on !== iso ? fmtShort(E.on) + ' ' : '') + E.at : '';
      head = '<b class="fx-v of">' + K(E.kcal) + ' <small>of ' + K(t.kcal) + ' kcal</small></b><span class="fx-why">' + esc(gap + when) + ' from MyFitnessPal</span>';
    } else {
      head = '<b class="fx-v">' + K(t.kcal) + ' <small>kcal</small></b><span class="fx-why">' + esc(m.label) +
        (m.eve ? ' · carb-forward for tomorrow’s ' + (Math.round(m.eve * 10) / 10) + '\u00a0km' : '') + ' · carbs ' + m.carbsPerKg + '\u00a0g/kg</span>';
    }
    const card = el('<section class="fx-wrap" aria-label="' + name + '"><details class="fx" data-disclosure="' + esc(key) + '"' + (openDetails.has(key) ? ' open' : '') + '><summary>' +
      '<span class="fx-cup">' + (E ? chaliceSVG(EAT_LINE * E.kcal / t.kcal, true, EAT_LINE) : chaliceSVG(t.kcal / top, true)) + '</span>' +
      '<span class="fx-main"><span class="fx-k">' + name + '</span>' + head + '</span>' +
      '<span class="fx-ms">' + col('Carbs', 'c', m.carbs, m.share.c, E && E.c) + col('Protein', 'p', m.protein, m.share.p, E && E.p) + col('Fat', 'f', m.fat, m.share.f, E && E.f) + '</span>' +
      (E ? '' : '<span class="fx-bar" aria-hidden="true"><i class="c" style="flex:' + m.share.c.toFixed(3) + '"></i><i class="p" style="flex:' + m.share.p.toFixed(3) + '"></i><i class="f" style="flex:' + m.share.f.toFixed(3) + '"></i></span>') +
      '</summary><div class="fx-more"><div class="fd-rows">' + fuelRowsHTML(t) + '</div>' + (iso <= todayISO() ? eatHTML(iso, E) : '') +
      '<p class="fd-note">Protein ' + PLAN.energy.macros.proteinGPerKg + ' g/kg every day, spread over the meals · fat about a quarter of the day · carbs the rest, never under what the training asks. ' +
      'An estimate to aim at, built from your body (Reference → Daily fuel), the day’s sessions and the phase.</p></div></details></section>');
    wireEat(card, iso, E);
    return card;
  }
  /* The day's totals, entered from MyFitnessPal (or any food diary) — four
     numbers, the calories required, each macro optional. Never a food log:
     the app keeps no foods, only what the diary added up to. */
  function eatHTML(iso, E) {
    if (state.eatEdit !== iso) {
      return E ? '<div class="fx-eat"><span>Entered: ' + esc(fmtKcal(E.kcal) + ' kcal' + ['c', 'p', 'f'].map((k) => E[k] != null ? ' · ' + k.toUpperCase() + ' ' + fmtKcal(E[k]) : '').join('')) +
          '</span><button class="zedit" data-eat="edit">Edit</button></div>'
        : '<button class="fx-eat-go" data-eat="edit"><b>Enter the day’s totals</b><small>From MyFitnessPal, in the evening — the cup fills toward the target</small></button>';
    }
    const d = state.eatDraft || (state.eatDraft = E ? { kcal: E.kcal, c: E.c, p: E.p, f: E.f } : { kcal: '', c: '', p: '', f: '' });
    const num = (k, label, unit) => '<label class="ff-n"><span>' + label + '</span><input data-eat-f="' + k + '" inputmode="numeric" autocomplete="off" value="' + esc(d[k] == null ? '' : String(d[k])) + '"><small>' + unit + '</small></label>';
    return '<form class="fuel-form fx-eat-form" aria-label="The day’s totals"><p class="fx-ef-h">The day’s totals from MyFitnessPal</p>' +
      num('kcal', 'Calories', 'kcal') + num('c', 'Carbs', 'g') + num('p', 'Protein', 'g') + num('f', 'Fat', 'g') +
      '<p class="ff-err" role="alert"></p><div class="st-act"><button type="submit" class="rl-save">Save</button>' +
      (E ? '<button type="button" class="zedit" data-eat="clear">Remove</button>' : '') +
      '<button type="button" class="rl-x" data-eat="cancel" aria-label="Cancel">✕</button></div></form>';
  }
  function wireEat(card, iso, E) {
    card.querySelectorAll('[data-eat]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.eat;
      if (a === 'edit') { state.eatEdit = iso; state.eatDraft = null; openDetails.add(iso + '|fuel'); }
      else {
        if (a === 'clear') { try { localStorage.removeItem(eatKey(iso)); } catch (e) { /* storage blocked: nothing kept to remove */ } }
        state.eatEdit = null; state.eatDraft = null;
      }
      render();
      if (a === 'edit') { const i = document.querySelector('.fx-eat-form input'); if (i) i.focus({ preventScroll: true }); }
    }));
    const form = card.querySelector('.fx-eat-form');
    if (!form) return;
    form.querySelectorAll('[data-eat-f]').forEach((inp) => inp.addEventListener('input', () => { state.eatDraft[inp.dataset.eatF] = inp.value; }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = state.eatDraft, n = (v) => { const s = String(v == null ? '' : v).trim().replace(/[\s,]/g, ''); return s === '' ? null : Number(s); };
      const next = { kcal: n(d.kcal), c: n(d.c), p: n(d.p), f: n(d.f) };
      ['kcal', 'c', 'p', 'f'].forEach((k) => { if (next[k] != null) next[k] = Math.round(next[k]); });
      if (!DB.validEaten(next)) {
        form.querySelector('.ff-err').textContent = 'Check the numbers: calories up to 15,000, each macro up to 2,000 g — leave a macro blank if you don’t have it.';
        return;
      }
      const now = new Date();
      next.at = DB.fmtHM(now.getHours() * 60 + now.getMinutes()); next.on = todayISO();
      if (!writeJSON(eatKey(iso), next)) return;
      state.eatEdit = null; state.eatDraft = null; render();
    });
  }
  function buildDailyFuelSection() {
    const E = PLAN.energy, body = getBody(), set = DB.validBody(body), editing = state.fuelEdit;
    if (!set && !editing) {
      const wrap = el('<div class="ref"><h2>Daily fuel</h2><div class="ref-note">A calorie target for every day — your body at rest, how active your everyday is, each session on top, and the phase of the block. ' +
        'It needs your weight, height, age and sex, which stay on this phone: body data never goes in the repo.</div>' +
        '<div class="data-actions"><button data-fuel="edit">Set up daily fuel</button></div></div>');
      wrap.querySelector('[data-fuel="edit"]').addEventListener('click', () => { state.fuelEdit = true; state.fuelDraft = null; render(); });
      return wrap;
    }
    let inner;
    if (editing) {
      const d = state.fuelDraft || Object.assign({ kg: '', cm: '', age: '', sex: '', act: 'desk' }, set ? body : {});
      state.fuelDraft = d;
      const num = (k, label, unit, mode) => '<label class="ff-n"><span>' + label + '</span><input data-ff="' + k + '" inputmode="' + mode + '" autocomplete="off" value="' + esc(String(d[k] == null ? '' : d[k])) + '"><small>' + unit + '</small></label>';
      const pick = (k, opts) => '<div class="ff-pick" role="radiogroup">' + opts.map(([v, l]) => '<button type="button" role="radio" data-ffp="' + k + '" data-v="' + v + '" aria-checked="' + (d[k] === v) + '">' + esc(l) + '</button>').join('') + '</div>';
      inner = '<form class="fuel-form">' + num('kg', 'Weight', 'kg', 'decimal') + num('cm', 'Height', 'cm', 'numeric') + num('age', 'Age', 'years', 'numeric') +
        '<div class="ff-g"><span>Sex <small>(for the formula)</small></span>' + pick('sex', [['m', 'Male'], ['f', 'Female']]) + '</div>' +
        '<div class="ff-g"><span>Your everyday</span>' + pick('act', E.activity.map((a) => [a.id, a.label])) + '</div>' +
        '<p class="ff-err" role="alert"></p><div class="st-act"><button type="submit" class="rl-save">Save</button><button type="button" class="rl-x" data-fuel="cancel">✕</button></div></form>';
    } else {
      const act = E.activity.find((a) => a.id === body.act) || E.activity[0];
      /* the week's targets, Monday to Sunday, the day's sessions beside them */
      /* the week at table: seven cups, each filled to its day's share of
         the week's biggest, today's lit; then the days with their sessions,
         carbs and protein in grams beside the target (v5.16) */
      const week = fuelWeek(todayISO()), now = todayISO();
      const top = Math.max(...week.map((w) => w.t.kcal));
      const what = (w) => { const r = w.day.run; const gym = w.day.blocks.some((b) => b.cat === 'gym' && b.doable); const xt = w.day.blocks.some((b) => b.cat === 'xt' && b.doable);
        return [r ? r.title : '', gym ? 'Gym' : '', xt ? 'Basketball' : ''].filter(Boolean).join(' · ') || 'Rest'; };
      inner = '<div class="ref-row"><span>' + esc(kgNum(body.kg) + ' kg · ' + body.cm + ' cm · ' + body.age + ' · ' + (body.sex === 'f' ? 'female' : 'male') + ' · ' + act.label.toLowerCase()) + '</span>' +
        '<span class="v"><button class="zedit" data-fuel="edit">Edit</button></span></div>' +
        '<figure class="fx-week" aria-hidden="true"><div class="fxw-cups">' + week.map((w) => '<div class="fxw' + (w.iso === now ? ' today' : '') + '">' + chaliceSVG(w.t.kcal / top, w.iso === now) +
          '<b>' + fmtKcal(w.t.kcal) + '</b><span>' + esc(DAY_SHORT[DB.dayIndex(w.iso)].slice(0, 1)) + '</span></div>').join('') + '</div>' +
          '<figcaption class="fxw-key">Each cup filled to its day’s share of the week’s biggest table</figcaption></figure>' +
        '<div class="fw" aria-label="This week’s targets">' + week.map((w) => '<div class="fw-row' + (w.iso === now ? ' today' : '') + (w.iso < now ? ' past' : '') + '">' +
          '<span class="fw-d">' + esc(DAY_SHORT[DB.dayIndex(w.iso)].slice(0, 3)) + '</span><span class="fw-w">' + esc(what(w)) + '</span>' +
          '<span class="fw-g">C\u00a0' + fmtKcal(w.m.carbs) + ' · P\u00a0' + fmtKcal(w.m.protein) + '</span><b class="fw-k">' + fmtKcal(w.t.kcal) + '</b></div>').join('') + '</div>' +
        (body.at ? '<div class="ref-note no-init">Body stats set ' + esc(fmtShort(body.at)) + '. Weigh in every couple of weeks and update them.</div>' : '');
    }
    const wrap = el('<div class="ref"><h2>Daily fuel</h2>' + inner + '<div class="ref-note">' + esc(E.note) + '</div></div>');
    wrap.querySelectorAll('[data-fuel]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.fuel === 'edit') { state.fuelEdit = true; state.fuelDraft = null; } else { state.fuelEdit = false; state.fuelDraft = null; }
      render();
    }));
    const form = wrap.querySelector('.fuel-form');
    if (form) {
      form.querySelectorAll('[data-ff]').forEach((inp) => inp.addEventListener('input', () => { state.fuelDraft[inp.dataset.ff] = inp.value; }));
      form.querySelectorAll('[data-ffp]').forEach((b) => b.addEventListener('click', () => {
        state.fuelDraft[b.dataset.ffp] = b.dataset.v;
        form.querySelectorAll('[data-ffp="' + b.dataset.ffp + '"]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      }));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = state.fuelDraft, n = (v) => Number(String(v).trim().replace(',', '.'));
        const next = { kg: Math.round(n(d.kg) * 10) / 10, cm: Math.round(n(d.cm)), age: Math.round(n(d.age)), sex: d.sex, act: d.act, at: todayISO() };
        if (!DB.validBody(next)) {
          form.querySelector('.ff-err').textContent = 'Check the numbers: weight 30–250 kg, height 120–230 cm, age 13–100, and choose one for the formula.';
          return;
        }
        writeJSON('body', next);
        state.fuelEdit = false; state.fuelDraft = null; render();
      });
    }
    return wrap;
  }

  /* The app closes the loop: it prescribes the runs AND reads them back.
     EF (m/min ÷ HR) rising at easy effort = the aerobic base building —
     the one number the whole block is trying to move. */
  function buildTrainingLogSection() {
    const entries = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = k && k.match(/^runlog-(\d{4}-\d{2}-\d{2})$/);
      if (!m) continue;
      const e = readJSON(k, null);
      if (!e || !e.sec) continue;
      const day = DB.buildDay(m[1]);
      const km = e.km || (day.run ? day.run.run.km : 0);
      if (!(km > 0)) continue;
      const cls = e.cls || (day.run ? DB.runClass(day.run) : 'unclassified');
      const isMp = !!(day.run && DB.isMpSession(day.run.title));
      /* A fast finish makes second-half EF meaningless, so MP runs report
         the MP check instead of decoupling (PLAN.mpCheck). */
      const dec = isMp ? null : e.stream ? (Number.isFinite(e.stream.decPct) ? {pct:e.stream.decPct} : null) : DB.decoupling(km, e.sec, e.hr, e.halfPaceSec, e.hr2);
      entries.push({
        iso: m[1], km, cls, sec: e.sec, dec: dec ? dec.pct : null, stream: e.stream || null,
        pace: DB.paceOf(km, e.sec),
        hr: e.hr || null,
        ef: e.hr ? DB.ef(km, e.sec, e.hr) : null,
        efTrend: trendEf(day, km, e), mp: isMp, day,
        mpKm: e.mpKm || null, mpPaceSec: e.mpPaceSec || null, mpHr: e.mpHr || null,
        hard: cls === 'quality' || cls === 'race',
        temp: e.temp == null ? null : e.temp,
        tooHot: e.temp != null && e.temp >= PLAN.benchmark.tempInvalid,
        x: e.x === true,
        adj: (function () {
          const a = DB.adjustPace(Math.round(e.sec / km), e.temp);
          return a ? DB.fmtPaceSec(a) : null;
        }()),
      });
    }
    entries.sort((a, b) => (a.iso < b.iso ? -1 : 1));
    if (!entries.length) {
      return el(
        '<div class="ref"><h2>Training log</h2>' +
        '<div class="ref-note">Nothing logged yet. After a run, tap <b>Log this run</b> on ' +
        'the run card — the app computes pace and EF (metres per minute ÷ heart rate) and ' +
        'trends it here. EF rising while easy runs stay easy is the block working.</div></div>'
      );
    }
    /* EF is only comparable WITHIN an effort class. A Z1 buffer run and a
       30 km long run and a 4 km easy run produce three different numbers
       for reasons that have nothing to do with fitness, so one pooled
       line would read as noise — or worse, as a collapse on any week
       that happened to end with a shakeout. One trend per class. */
    /* EF translated into the unit a runner thinks in: pace at the heart rate
       these runs are usually done at (the median of the window), at the
       start and end of the fitted line. Same data, same fit, no new claim. */
    function paceAtHrHTML(chart) {
      const pts = chart.points;
      if (pts.length < 4) return '';
      const hrs = pts.map(p => p.hr).filter(h => Number.isFinite(h) && h > 0).sort((a, b) => a - b);
      if (hrs.length < 4) return '';
      const hr = Math.round(hrs[Math.floor(hrs.length / 2)]);
      const mx = pts.reduce((a, p) => a + p.t, 0) / pts.length, my = pts.reduce((a, p) => a + p.pct, 0) / pts.length;
      const efAt = t => chart.reference.ef * (1 + (my + chart.change * (t - mx)) / 100);
      const paceAt = ef => DB.fmtPaceSec(Math.round(60000 / (ef * hr)));
      return '<p class="ef-pace">At your usual <b>' + hr + ' bpm</b>: about <b>' + paceAt(efAt(0)) + '</b> → <b>' + paceAt(efAt(1)) +
        '/km</b> across these runs, read off the fitted line.</p>';
    }
    /* the last few runs against the four weeks before them (v5.24): a fact */
    function recentHTML(list, signed) {
      const r = DB.efRecent(list), c = PLAN.efRecent;
      if (!r || !c) return '';
      const parts = String(c.text).replace('{n}', r.n).replace('{m}', r.m).split('{pct}');
      return '<p class="ef-pace ef-recent">' + esc(parts[0]) + '<b>' + signed(r.pct) + '</b>' + esc(parts[1] || '') + '</p>';
    }
    function sparkFor(cls, label) {
      const eligible = entries.filter(e => e.cls === cls && !e.tooHot && !e.x && e.iso <= todayISO() && e.efTrend != null)
        .map(e => ({ ...e, ef: e.efTrend }));
      const chart = window.EFChart.chart(eligible);
      if (!chart) return '';
      const signed = n => (n > 0 ? '+' : '') + n.toFixed(1) + '%';
      const date = iso => Number(iso.slice(8)) + ' ' + MONTHS[Number(iso.slice(5,7))-1];
      const pts = chart.points;
      const status = pts.length < 4 ? 'Building a picture' : Math.abs(chart.change) < 2
        ? 'Holding steady' : chart.change > 0 ? 'Efficiency trending up' : 'Efficiency trending down';
      const ticks = chart.ticks.map(t => '<line x1="48" x2="326" y1="' + t.y + '" y2="' + t.y + '" class="' +
        (t.value === 0 ? 'ef-reference' : 'ef-grid') + '"/><text x="40" y="' + (t.y+4) +
        '" text-anchor="end">' + (t.value > 0 ? '+' : '') + t.value + '%</text>').join('');
      const dots = pts.map(p => '<circle cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) +
        '" r="3"><title>' + p.iso + ': EF ' + p.ef.toFixed(3) + ', ' + signed(p.pct) + '</title></circle>').join('');
      const rows = pts.map(p => '<tr><td>' + esc(fmtShort(p.iso)) + '</td><td>' + p.ef.toFixed(3) +
        '</td><td>' + signed(p.pct) + '</td></tr>').join('');
      /* the fitted line, drawn (least squares in the chart's own space — the
         same fit the reading reports), and the ground under the runs */
      const n = pts.length, mxp = pts.reduce((a, p) => a + p.x, 0) / n, myp = pts.reduce((a, p) => a + p.y, 0) / n;
      const sxx = pts.reduce((a, p) => a + (p.x - mxp) * (p.x - mxp), 0), sxy = pts.reduce((a, p) => a + (p.x - mxp) * (p.y - myp), 0);
      const slope = sxx ? sxy / sxx : 0, fy = (x) => myp + slope * (x - mxp);
      const zeroY = (chart.ticks.find((t) => t.value === 0) || { y: 100 }).y;
      const area = 'M' + pts[0].x.toFixed(2) + ' ' + zeroY + ' ' + pts.map((p) => 'L' + p.x.toFixed(2) + ' ' + p.y.toFixed(2)).join(' ') +
        ' L' + pts[n - 1].x.toFixed(2) + ' ' + zeroY + ' Z';
      const gid = 'efg-' + cls;
      const art = '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ef-ga"/><stop offset="1" class="ef-gb"/></linearGradient></defs>' +
        '<path class="ef-area" d="' + area + '" fill="url(#' + gid + ')"/>' +
        (n >= 4 ? '<path class="ef-fit" d="M' + pts[0].x.toFixed(2) + ' ' + fy(pts[0].x).toFixed(2) + ' L' + pts[n - 1].x.toFixed(2) + ' ' + fy(pts[n - 1].x).toFixed(2) + '"/>' : '') +
        '<circle class="ef-halo" cx="' + pts[n - 1].x.toFixed(2) + '" cy="' + pts[n - 1].y.toFixed(2) + '" r="9"/>';
      return '<figure class="ef-chart ef-' + esc(cls) + '"><figcaption><span class="ef-kind">' + esc(label.charAt(0).toUpperCase() + label.slice(1)) +
        ' run efficiency</span><strong>' + status + '</strong></figcaption>' +
        '<svg viewBox="0 0 340 194" width="340" height="194" role="img" aria-label="' +
        esc(label + ' run EF relative to ' + chart.reference.iso + '. Scale minus ' + chart.extent +
        ' to plus ' + chart.extent + ' percent. ' + pts.length + ' runs. Fitted change ' + signed(chart.change)) + '">' +
        ticks + art + '<polyline points="' + pts.map(p => p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ') + '"/>' + dots +
        '<text x="48" y="184">' + date(pts[0].iso) + '</text><text x="326" y="184" text-anchor="end">' +
        date(pts[pts.length-1].iso) + '</text></svg>' +
        '<div class="ef-reading"><b>' + signed(chart.change) + '</b><span>Fitted change · last ' + pts.length +
        ' runs' + (pts.length < 4 ? '<br>Too few runs to call a trend' : '') + '</span></div>' +
        paceAtHrHTML(chart) + recentHTML(eligible, signed) +
        '<p class="ef-explain">Reference: EF ' + chart.reference.ef.toFixed(3) + ' on ' + esc(fmtShort(chart.reference.iso)) +
        '. Higher means more speed per heartbeat.</p>' +
        '<details class="ef-data"><summary>Values &amp; comparison</summary><p>The line joins recorded runs, spaced by date. ' +
        'Fitted change uses every point across this period, relative to the reference. The scale stays at least ±10% and expands in 5-point steps. ' +
        'The first eligible log is the reference; editing or deleting it changes the comparison. ' +
        'Heat-flagged runs are excluded. Temperature, terrain and effort still affect EF; missing temperatures are unverified. ' +
        'This is an efficiency signal, not proof of a fitness change.</p>' +
        '<table><thead><tr><th>Date</th><th>EF</th><th>vs reference</th></tr></thead><tbody>' + rows + '</tbody></table></details></figure>';
    }
    let spark = recordsHTML(savedProgress()) + sparkFor('easy', 'easy') + sparkFor('long', 'long');
    /* Measured samples and whole-run estimates never share a denominator. */
    spark += (function () {
      const hr = readJSON('hr', null);
      if (!hr || !DB.hrZones(hr.rest, hr.max)) return '';
      const measured = [0,0,0,0,0], estimated = [0,0,0,0,0];
      let uncovered = 0;
      entries.forEach(e => {
        if (e.iso > todayISO()) return;
        if (e.stream && Array.isArray(e.stream.hrSeconds)) {
          let covered = 0;
          e.stream.hrSeconds.forEach(pair => {
            if (!Array.isArray(pair) || !Number.isFinite(pair[0]) || pair[0] <= 0 || pair[0] > 300 || !Number.isFinite(pair[1]) || pair[1] <= 0) return;
            const z = DB.zoneOf(pair[0], hr.rest, hr.max);
            measured[z && z.z ? z.z-1 : 0] += pair[1]; covered += pair[1];
          });
          uncovered += Math.max(0,e.sec-covered);
        } else if (e.hr && e.sec) {
          const z = DB.zoneOf(e.hr,hr.rest,hr.max);
          estimated[z && z.z ? z.z-1 : 0] += e.sec;
        }
      });
      const bar = (secs, title, note) => {
        const total = secs.reduce((a,b)=>a+b,0); if (!total) return '';
        const tone = ['var(--phase-base)','var(--phase-build)','var(--phase-taper)','var(--accent)','var(--accent)'];
        const easy = (secs[0]+secs[1])/total*100;
        return '<div class="dist"><div class="dc-h">' + title + '</div><div class="dist-bar">' +
          secs.map((v,i)=>v ? '<i style="width:'+(v/total*100).toFixed(2)+'%;background:'+tone[i]+'"></i>' : '').join('') +
          '</div><div class="dist-key">' + secs.map((v,i)=>v ? '<span><i style="background:'+tone[i]+'"></i>Z'+(i+1)+' '+Math.round(v/total*100)+'% · '+Math.round(v/60)+' min</span>' : '').join('') +
          '</div><p class="log-note dist-sum">'+Math.round(easy)+'% at Z2 or easier · plan target '+PLAN.intensityTarget.easyPct+'%+</p><p class="log-note">'+note+'</p></div>';
      };
      return bar(measured,'Time in zones · imported HR samples',
        'Time-weighted recorded samples, using your current zones. Each reading holds until the next sample (at most 30 seconds). '+Math.round(uncovered/60)+' min without usable HR excluded.') +
        bar(estimated,'Run intensity · average-HR estimate',
          'Each whole run is grouped by average HR. This cannot detect harder segments inside a run and is separate from measured time in zones.');
    }());    /* Decoupling gets a ladder rather than a sparkline: the threshold is
       the point, not the shape. Falling numbers are the base arriving. */
    const decPts = entries.filter((e) => e.dec != null && e.cls === 'long' && !e.x && e.iso <= todayISO()).slice(-6);
    if (decPts.length) {
      const m = PLAN.decoupleModel;
      spark += '<div class="dc-list"><div class="dc-h">Aerobic decoupling · long runs</div>' +
        decPts.reverse().map((p) => {
          const v = DB.decoupleVerdict(p.dec);
          return '<div class="dc-r"><span>' + fmtShort(p.iso) + ' · ' + p.km + ' km</span>' +
            '<b class="dc ' + v.band + '">' + p.dec.toFixed(1) + '%</b></div>';
        }).join('') +
        '<div class="dc-k">under ' + m.good + '% sound · to ' + m.ok + '% at the edge · over that, read the day</div></div>';
    }
    const mpPts = entries.filter((e) => e.mp && e.mpHr && e.mpPaceSec && e.iso <= todayISO()).slice(-6);
    if (mpPts.length) {
      const h = readJSON('hr', null);
      spark += '<div class="dc-list mp-list"><div class="dc-h">Marathon-pace checks · §10</div>' +
        mpPts.slice().reverse().map((p) => {
          const v = h ? DB.mpVerdict(p.mpHr, h.rest, h.max) : null;
          const band = !v ? 'mpb' : v.key === 'on' ? 'good' : v.key === 'below' ? 'mpb' : v.key === 'edge' ? 'ok' : 'poor';
          return '<div class="dc-r"><span>' + fmtShort(p.iso) + ' · ' + (p.mpKm || '') + (p.mpKm ? ' km · ' : '') +
            DB.fmtPaceSec(Math.round(p.mpPaceSec)) + '/km · ' + p.mpHr + ' bpm</span>' +
            '<b class="dc ' + band + '">' + (v ? 'Z' + v.z : '—') + '</b></div>';
        }).join('') +
        '<div class="dc-k">below Z3: the prescribed pace is too slow · Z3: it fits · Z4: too fast for this stage</div></div>';
    }
    /* The recent runs as a ledger, one ruled line each (v4.98): ten cards
       of three stacked figures took a screen and a half to say what a
       column of fourteen rows says at a glance. The mark is the run's class
       in its colour (red hard, white long, grey easy), as everywhere else. */
    const markTone = (c) => c === 'quality' || c === 'race' ? 'var(--accent)' : c === 'long' ? 'var(--text)' : c === 'recovery' ? 'var(--t3)' : 'var(--cat-run)';
    const kmTxt = (k) => String(Math.round(k * 100) / 100);
    const rows = '<table class="ledger"><thead><tr><th scope="col">Run</th><th scope="col">km</th><th scope="col">Pace</th>' +
      '<th scope="col">HR</th><th scope="col">EF</th></tr></thead><tbody>' +
      entries.filter((e) => e.iso <= todayISO()).slice(-14).reverse().map((e) => {
        const notes = [
          e.temp != null ? '<i class="tmp' + (e.tooHot ? ' hot' : '') + '">' + e.temp + '°</i>' : '',
          e.x ? '<i class="xout">not in trends</i>' : '',
          e.mp ? '<i class="xout">MP' + (e.mpHr ? ' logged' : ' · easy part not logged') + '</i>' : '',
        ].filter(Boolean).join(' · ');
        return '<tr class="lg-' + (e.hard ? 'hard' : e.cls === 'long' ? 'long' : 'easy') + '"><th scope="row">' +
          '<i class="lg-mark" style="color:' + markTone(e.cls) + '">' + emblemSVG(e.cls === 'race' ? 'laurel' : 'foot') + '</i>' +
          esc(fmtShort(e.iso)) + (notes ? '<small>' + notes + '</small>' : '') + '</th>' +
          '<td>' + kmTxt(e.km) + '</td><td>' + esc(e.pace || '—') + (e.adj ? '<small class="adj">→ ' + esc(e.adj) + '</small>' : '') + '</td>' +
          '<td>' + (e.hr || '—') + '</td><td><b>' + fmtEf(e.ef) + '</b></td></tr>';
      }).join('') + '</tbody></table>';
    return el(
      '<div class="ref"><h2>Training log</h2>' + spark +
      '<div class="ref-card">' + rows + '</div>' +
      '<div class="ref-note">Efficiency factor (EF) is metres per minute ÷ average HR — the bold figure; higher is fitter. ' +
      'Compare like with like: easy runs against easy runs (hard days are marked red), and mind ' +
      'heat — EF reads low above ~18 °C. Rising EF at the same easy effort is exactly what ' +
      'the §10 bands are waiting for.</div>' +
      '<div class="ref-note">The <b>→ pace</b> beside a warm run is what it would have been at ' +
      PLAN.benchmark.tempBaseline + ' °C (~0.55%/°C). An estimate for comparing like with like — ' +
      'the logged number is always what you actually ran.</div>' +
      '<div class="ref-note"><b>Where the running sits</b> is the audit of rule 1. ' +
      esc(PLAN.intensityTarget.note) + '</div>' +
      '<div class="ref-note"><b>Decoupling</b> is the better long-run number, and the reason ' +
      'the log asks for a first-half pace and a second-half HR. ' + esc(PLAN.decoupleModel.note) +
      '</div></div>'
    );
  }

  /* ---- HR zones: personal numbers stay on the phone, never in the repo.
     Two steppers (rest, max) recompute the whole table live. ---- */
  const getHR = () => readJSON('hr', null);
  /* The zones as a staircase (v4.80): each zone a step as wide as its bpm
     band and a little higher than the last, grey where the block lives and
     red where it hurts, with the last logged run pinned to its heartbeat. */
  function zoneScaleHTML(zones, last) {
    const W = 320, BASE = 58, x0 = 14, x1 = W - 14, lo = zones[0].lo, hi = zones[zones.length - 1].hi;
    const X = (b) => x0 + ((b - lo) / (hi - lo)) * (x1 - x0);
    let steps = '', labels = '';
    zones.forEach((z, k) => {
      const h = 10 + k * 8, a = X(z.lo), b = X(z.hi);
      steps += '<rect class="zs z' + z.z + '" x="' + (a + 0.8).toFixed(1) + '" y="' + (BASE - h) + '" width="' + (b - a - 1.6).toFixed(1) + '" height="' + h + '" rx="2"/>' +
        '<text class="zs-k" x="' + ((a + b) / 2).toFixed(1) + '" y="' + (BASE - h - 4) + '">Z' + z.z + '</text>';
      labels += '<text class="zs-b" x="' + a.toFixed(1) + '" y="' + (BASE + 12) + '">' + z.lo + '</text>';
    });
    labels += '<text class="zs-b" x="' + X(hi).toFixed(1) + '" y="' + (BASE + 12) + '">' + hi + '</text>';
    let pin = '';
    if (last && last.hr) {
      const px = X(Math.max(lo, Math.min(hi, last.hr)));
      pin = '<path class="zs-pin" d="M' + px.toFixed(1) + ' ' + (BASE + 1) + ' L' + px.toFixed(1) + ' 6"/>' +
        '<circle class="zs-dot" cx="' + px.toFixed(1) + '" cy="6" r="3.2"/>' +
        '<text class="zs-pt' + (px > W - 90 ? ' end' : '') + '" x="' + (px + (px > W - 90 ? -7 : 7)).toFixed(1) + '" y="9">' + last.hr + ' bpm · ' + esc(fmtShort(last.iso)) + '</text>';
    }
    return '<figure class="zscale" role="img" aria-label="' + esc('Heart-rate zones from ' + lo + ' to ' + hi + ' bpm' +
      (last && last.hr ? '; last logged run at ' + last.hr + ' bpm' : '')) + '"><svg viewBox="0 0 ' + W + ' ' + (BASE + 16) + '" aria-hidden="true">' +
      steps + '<path class="zs-base" d="M' + x0 + ' ' + BASE + ' L' + x1 + ' ' + BASE + '"/>' + labels + pin + '</svg></figure>';
  }

  function buildZoneSection() {
    const hr = getHR();
    const editing = state.hrEdit;
    const rest = editing ? state.hrDraft.rest : (hr && hr.rest);
    const max = editing ? state.hrDraft.max : (hr && hr.max);
    const zones = DB.hrZones(rest, max);

    if (!zones && !editing) {
      const wrap = el(
        '<div class="ref"><h2>Heart-rate zones</h2>' +
        '<div class="ref-note">Not set. Zones need two numbers: your resting HR ' +
        'and your true max. They stay on this phone — health data never goes in the repo.</div>' +
        '<div class="data-actions"><button data-hr="edit">Set zones</button></div></div>'
      );
      wrap.querySelector('[data-hr="edit"]').addEventListener('click', () => {
        state.hrEdit = true; state.hrDraft = { rest: 50, max: 195 }; render();
      });
      return wrap;
    }

    const st = (kind, val, unit) =>
      '<div class="st"><button class="st-b" data-hz="' + kind + '" data-d="-1" aria-label="Decrease ' + kind + '">−</button>' +
      '<span class="st-v">' + val + '<small>' + unit + '</small></span>' +
      '<button class="st-b" data-hz="' + kind + '" data-d="1" aria-label="Increase ' + kind + '">+</button></div>';

    const rows = (zones || []).map((z) =>
      '<div class="zrow"><span class="zk">Z' + z.z + '</span>' +
      '<span class="zn">' + esc(z.name) + '</span>' +
      '<span class="zb">' + z.lo + '–' + z.hi + '</span></div>' +
      '<div class="zuse">' + esc(z.use) + '</div>').join('');

    /* the most recent logged run, placed in its zone — the loop, closed */
    let recent = '';
    const hist = runLogHistory().filter((e) => e.hr);
    if (zones && hist.length) {
      const last = hist[hist.length - 1];
      const z = DB.zoneOf(last.hr, rest, max);
      if (z) {
        recent = '<div class="ref-note no-init"><b>Last logged run:</b> ' + esc(fmtShort(last.iso)) +
          ' at ' + last.hr + ' bpm → <b>' + esc(z.name) + '</b> (' +
          Math.round(((last.hr - rest) / (max - rest)) * 100) + '% HRR).</div>';
      }
    }

    /* Morning resting HR trend (rhr-ISO, from the run card). Zones are only
       as current as the resting HR they use, and a falling resting HR (more
       fitness, a habit dropped) quietly shifts every zone. Offer the update;
       never make it silently. */
    let rhrBlock = '';
    const series = [];
    for (let i = 27; i >= 0; i--) { const d = DB.addDays(todayISO(), -i), v = rhrReading(d); if (v != null) series.push({ i: 27 - i, iso: d, bpm: v }); }
    const recentVals = series.filter((p) => p.i >= 14).map((p) => p.bpm).sort((a, b) => a - b);
    if (series.length >= PLAN.readiness.minReadings && !editing) {
      const usual = recentVals.length >= PLAN.readiness.minReadings ? recentVals[Math.floor(recentVals.length / 2)] : null;
      const lo = Math.min(...series.map((p) => p.bpm)) - 2, hi = Math.max(...series.map((p) => p.bpm)) + 2;
      const X = (i) => 8 + i * (284 / 27), Y = (b) => 52 - (b - lo) / (hi - lo) * 44;
      rhrBlock = '<div class="rhr-trend"><div class="rhr-h"><b>Morning resting HR</b><span>last 28 days · ' + series.length + ' readings · ' + Math.min(...series.map((p) => p.bpm)) + '–' + Math.max(...series.map((p) => p.bpm)) + ' bpm</span></div>' +
        '<svg viewBox="0 0 300 60" role="img" aria-label="Morning resting heart rate, ' + series.length + ' readings from ' + series[0].bpm + ' to ' + series[series.length - 1].bpm + ' bpm">' +
        '<polyline points="' + series.map((p) => X(p.i).toFixed(1) + ',' + Y(p.bpm).toFixed(1)).join(' ') + '"/>' +
        series.map((p) => '<circle cx="' + X(p.i).toFixed(1) + '" cy="' + Y(p.bpm).toFixed(1) + '" r="3"><title>' + p.iso + ': ' + p.bpm + ' bpm</title></circle>').join('') +
        '</svg>' +
        (usual != null ? '<p>Your usual now: <b>' + usual + '</b> (median of the last 14 days). Zones use <b>' + (hr ? hr.rest : '—') + '</b>.</p>' : '') +
        (usual != null && hr && hr.max && Math.abs(usual - hr.rest) >= 2
          ? '<button class="zedit" data-hz="rhr" data-v="' + usual + '">Use ' + usual + ' as resting HR</button>' : '') + '</div>';
    }

    const wrap = el(
      '<div class="ref"><h2>Heart-rate zones</h2>' +
      (editing
        ? '<div class="hz-form">' + st('rest', rest, 'rest') + st('max', max, 'max') +
          '<div class="st-act"><button class="rl-save" data-hz="save">Save</button>' +
          '<button class="rl-x" data-hz="cancel">✕</button></div></div>'
        : '<div class="ref-row"><span>Resting ' + rest + ' · Max ' + max +
          ' · HRR ' + (max - rest) + '</span>' +
          '<span class="v"><button class="zedit" data-hz="edit">Edit</button></span></div>') +
      (zones ? zoneScaleHTML(zones, hist.length ? hist[hist.length - 1] : null) : '') +
      '<div class="ref-card ztable">' + rows + '</div>' +
      recent + rhrBlock +
      '<div class="ref-note">' + esc(PLAN.zoneModel.method) + '. ' +
      esc(PLAN.zoneModel.note) + (hr && hr.at ? ' Set ' + esc(fmtShort(hr.at)) + '.' : '') +
      '</div>' +
      '<div class="ref-note"><b>Setting max HR.</b> ' + esc(PLAN.zoneModel.measure) + '</div></div>'
    );
    wrap.querySelectorAll('[data-hz]').forEach((btn) => btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-hz');
      if (k === 'edit') { state.hrEdit = true; state.hrDraft = { rest: rest || 50, max: max || 195 }; }
      else if (k === 'cancel') { state.hrEdit = false; state.hrDraft = null; }
      else if (k === 'rhr') { writeJSON('hr', { rest: Number(btn.getAttribute('data-v')), max: hr.max, at: todayISO() }); }
      else if (k === 'save') {
        writeJSON('hr', { rest: state.hrDraft.rest, max: state.hrDraft.max, at: todayISO() });
        state.hrEdit = false; state.hrDraft = null;
      } else {
        const d = Number(btn.getAttribute('data-d'));
        if (k === 'rest') state.hrDraft.rest = Math.min(90, Math.max(30, state.hrDraft.rest + d));
        if (k === 'max') state.hrDraft.max = Math.min(230, Math.max(150, state.hrDraft.max + d));
      }
      render();
    }));
    return wrap;
  }

  /* The shoes as plates (v4.85): each wears its tier (easy grey, quality
     light, race red), its emblem and a count of what the block asks of
     it — every run prescribed in that shoe alone, and how much of it is
     banked. The race shoe is counted against its lifetime cap instead,
     because for that shoe the budget is the whole point. */
  function buildShoeSection() {
    const today = todayISO(), b = PLAN.blocks[0];
    const fmt = (n) => (n === Math.round(n) ? String(n) : n.toFixed(1));
    const tally = {};
    for (let i = 0; i < b.weeks * 7; i++) {
      const iso = DB.addDays(b.start, i), day = DB.buildDay(iso);
      if (!day.run) continue;
      const t = tally[day.run.run.shoe] || (tally[day.run.run.shoe] = { runs: 0, km: 0, banked: 0 });
      t.runs++; t.km += day.run.run.km;
      if (iso <= today) t.banked += plannedRunRecorded(iso, day);
    }
    const p4 = DB.pro4Status(getDone, today);
    const plates = PLAN.shoes.map((s, i) => {
      const tier = /race/i.test(s.job) ? 'race' : /quality|MP/i.test(s.job) ? 'quality' : 'easy';
      const key = Object.keys(tally).find((k) => s.shoe.endsWith(k));
      const t = key ? tally[key] : { runs: 0, km: 0, banked: 0 };
      let bar, line;
      if (tier === 'race') {
        const next = p4.outings.find((o) => !o.done && !o.optional && o.iso >= today);
        bar = Math.min(1, p4.used / p4.cap);
        line = '<b>' + fmt(p4.used) + '</b> of ≈' + p4.cap + ' km before the gun' +
          (next ? '<br>Next · Wk ' + next.wk + ' ' + esc(next.label.replace(/\s*\(.*\)$/, '').toLowerCase()) + ', ' + esc(fmtShort(next.iso)) : '');
      } else {
        bar = t.km ? Math.min(1, t.banked / t.km) : 0;
        line = '<b>' + Math.round(t.banked) + '</b> of ' + Math.round(t.km) + ' km banked · ' + t.runs + ' runs';
      }
      return '<div class="shoe-plate t-' + tier + '">' +
        '<span class="sp-emb">' + emblemSVG(tier === 'race' ? 'laurel' : 'foot') + '</span>' +
        '<div class="sp-body"><div class="sp-head"><b class="sp-name">' + esc(s.shoe) + '</b><span class="sp-size">' + esc(s.size) + '</span></div>' +
        '<div class="sp-job">' + esc(s.job) + '</div>' +
        '<div class="sp-bar" aria-hidden="true"><i style="width:' + (bar * 100).toFixed(1) + '%"></i></div>' +
        '<div class="sp-num">' + line + '</div></div>' +
        '<b class="sp-no" aria-hidden="true">' + roman(i + 1) + '</b></div>';
    }).join('');
    return el('<div class="ref"><h2>Shoes</h2><div class="shoe-plates">' + plates + '</div>' +
      '<div class="ref-note">' + esc(PLAN.pro4Budget) + '</div></div>');
  }

  function buildOdoSection() {
    const p4 = DB.pro4Status(getDone, todayISO());
    const fmt = (n) => (n === Math.round(n) ? n : n.toFixed(1));
    const rows = p4.outings.map((o) =>
      '<div class="ref-row tight"><span>Wk ' + o.wk + ' · ' + esc(o.label) +
      (o.optional ? ' (optional)' : '') + '</span>' +
      '<span class="v">' + (o.done ? '✓ ' : '') + o.km + ' km</span></div>').join('');
    /* An odometer should look like one (v4.80): a half dial from 0 to the
       cap, every planned outing already laid on it as its own segment in
       the race shoe's red — solid once run, outlined while to come, dashed
       if optional — and the needle at the kilometres actually spent. */
    const C = 160, CY = 134, R = 96, cap = p4.cap;
    const at = (km, r) => { const a = Math.PI + Math.min(1, km / cap) * Math.PI; return [C + r * Math.cos(a), CY + r * Math.sin(a)]; };
    const arcD = (k0, k1, r) => { const [ax, ay] = at(k0, r), [bx, by] = at(k1, r); return 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + bx.toFixed(1) + ' ' + by.toFixed(1); };
    let segs = '', acc = 0;
    p4.outings.forEach((o) => {
      if (acc >= cap) return;
      const k0 = acc + 0.35, k1 = Math.min(cap, acc + o.km) - 0.35;
      segs += '<path class="od-seg' + (o.done ? ' done' : o.optional ? ' opt' : '') + '" d="' + arcD(k0, k1, R) + '"/>';
      acc += o.km;
    });
    let ticks = '';
    for (let k = 0; k <= cap; k += 10) {
      const [ax, ay] = at(k, R + 11), [bx, by] = at(k, R + 17), [tx, ty] = at(k, R + 29);
      ticks += '<path class="od-tick" d="M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' L' + bx.toFixed(1) + ' ' + by.toFixed(1) + '"/>' +
        '<text class="od-num" x="' + tx.toFixed(1) + '" y="' + (ty + 3).toFixed(1) + '">' + k + '</text>';
    }
    const [nx, ny] = at(p4.used, R - 22);
    const gauge = '<figure class="odo-gauge" role="img" aria-label="' + fmt(p4.used) + ' km used, ' + fmt(p4.toCome) +
      ' to come, of about ' + cap + '"><svg viewBox="0 0 320 146" aria-hidden="true">' +
      '<path class="od-track" d="' + arcD(0, cap, R) + '"/>' + segs + ticks +
      '<path class="od-needle" d="M' + C + ' ' + CY + ' L' + nx.toFixed(1) + ' ' + ny.toFixed(1) + '"/><circle class="od-hub" cx="' + C + '" cy="' + CY + '" r="5"/>' +
      '<text class="od-read" x="' + C + '" y="' + (CY - 30) + '">' + fmt(p4.used) + '<tspan class="od-of"> / ' + cap + '</tspan></text>' +
      '<text class="od-cap" x="' + C + '" y="' + (CY - 14) + '">KM USED</text></svg></figure>';
    return el(
      '<div class="ref"><h2>Pro 4 odometer</h2>' + gauge + '<div class="ref-card">' + rows + '</div>' +
      '<div class="ref-note no-init">Used ' + fmt(p4.used) + ' km · to come ' + fmt(p4.toCome) +
      (p4.optional ? ' (+' + p4.optional + ' optional)' : '') + ' · cap ≈' + p4.cap +
      ' km. Every unplanned km is bounce borrowed from mile 22.</div></div>'
    );
  }

  /* ---- .ics reminders: native calendar with zero backend ----
     iOS reliably offers "Add to Calendar" when you OPEN a real .ics URL;
     it mishandles blob: URLs (shows raw text) and often hides Calendar
     from the Web Share sheet. So on the hosted site the primary action
     is a plain link to the CI-generated training.ics. The blob export
     is only the offline / file:// fallback. */
  function buildCalendarSection() {
    const hosted = /^https?:/.test(location.protocol);
    const base = location.href.replace(/[^/]*(?:[?#].*)?$/, '');
    const webcal = hosted ? base.replace(/^https?:/, 'webcal:') + 'training.ics' : null;
    const wrap = el(
      '<div class="ref"><h2>Reminders</h2><div class="ref-card data-card">' +
      (hosted
        ? '<a class="cta cta-primary" href="' + esc(webcal) + '">Subscribe — auto-updating</a>' +
          '<div class="ref-note">Best option: the calendar refreshes itself whenever the plan changes. ' +
          'iPhone → “Subscribe”.</div>' +
          '<a class="cta cta-ghost" href="training.ics" target="_blank" rel="noopener" download="week-os-training.ics">Add once (import .ics)</a>' +
          '<div class="ref-note">A one-off snapshot — the whole block with 15-minute alerts.</div>'
        : '<div class="ref-note">Every run, gym session and cross-training block with 15-minute ' +
          'alerts. Open Week OS online to subscribe to a live, auto-updating calendar.</div>' +
          '<div class="data-actions"><button data-io="ics">Download .ics</button></div>') +
      '<div class="data-msg" role="status"></div></div></div>'
    );
    const btn = wrap.querySelector('[data-io="ics"]');
    if (btn) {
      const msg = wrap.querySelector('.data-msg');
      btn.addEventListener('click', () => {
        const ics = DB.buildICS(todayISO());
        const n = (ics.match(/BEGIN:VEVENT/g) || []).length;
        if (!n) { msg.textContent = 'No upcoming sessions — the block is over.'; return; }
        downloadICS(ics, n, msg);
      });
    }
    return wrap;
  }

  function downloadICS(ics, n, msg) {
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'week-os-training.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    msg.textContent = n + ' sessions exported — open week-os-training.ics to add them.';
  }

  /* ---- diagnostics: the app says what it knows, because nothing else can ----
     Remote Web Inspector needs Safari on macOS. From Windows the phone can be
     watched but not debugged, so docs/device-checklist.md leans on these five
     rows to tell an install apart from an update, and a cached shell apart
     from a lucky network. Every value is read defensively: this pane must
     render on the first offline launch, in private mode, and in any browser
     that supports none of these APIs. */
  function buildDiagSection() {
    const wrap = el(
      '<div class="ref"><h2>App</h2><div class="ref-card">' +
      '<div class="ref-row"><span>Version</span><span class="v">v' + APP_VERSION + '</span></div>' +
      '<div class="ref-row"><span>Service worker</span><span class="v" data-diag="sw">checking…</span></div>' +
      '<div class="ref-row"><span>Cache</span><span class="v" data-diag="cache">checking…</span></div>' +
      '<div class="ref-row"><span>Display</span><span class="v" data-diag="mode">—</span></div>' +
      '<div class="ref-row"><span>Storage used</span><span class="v" data-diag="store">—</span></div>' +
      '</div><div class="ref-note no-init">Offline-first · plan lives in data/plan.js · ' +
      'after a deploy this should read the new version and <b>controlling</b>.</div></div>'
    );
    const set = (k, txt) => {
      const n = wrap.querySelector('[data-diag="' + k + '"]');
      if (n) n.textContent = txt;
    };

    /* standalone: iOS uses a non-standard flag, everyone else the media query */
    let mode = 'browser tab';
    try {
      if (navigator.standalone === true) mode = 'standalone';
      else if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) mode = 'standalone';
    } catch (e) { mode = 'unknown'; }
    set('mode', mode);

    if (!('serviceWorker' in navigator)) {
      set('sw', 'unsupported');
      set('cache', 'unsupported');
    } else {
      /* controller present = this page is being served by a worker, which is
         the only state that means the app will open offline. */
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return set('sw', 'not registered');
        if (reg.waiting) return set('sw', 'update waiting');
        if (reg.installing) return set('sw', 'installing');
        set('sw', navigator.serviceWorker.controller ? 'controlling' : 'registered');
      }).catch(() => set('sw', 'unknown'));
    }

    if (window.caches && caches.keys) {
      caches.keys()
        .then((keys) => {
          const mine = keys.filter((k) => k.indexOf('week-os') === 0);
          set('cache', mine.length ? mine.join(' · ') : 'none yet');
        })
        .catch(() => set('cache', 'unknown'));
    } else if ('serviceWorker' in navigator) {
      set('cache', 'unavailable');
    }

    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate()
        .then((e) => set('store', e && e.usage ? (e.usage / 1048576).toFixed(1) + ' MB' : '—'))
        .catch(() => set('store', '—'));
    } else {
      set('store', 'unreported');
    }
    return wrap;
  }

  /* ---- backup / restore (ticks, skips, moves, gym weights, tune-up time) ---- */
  const STORE_KEY = /^(?:(?:done|ovr|movein|runlog|rhr|eat)-\d{4}-\d{2}-\d{2}|wt-[a-z0-9-]+|recal|hr|body)$/;

  /* freshness: this phone holds the only copy of the ticks */
  function backupState() {
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      if (STORE_KEY.test(localStorage.key(i))) count++;
    }
    /* only a date this app wrote counts: anything else (a hand-edited or
       foreign value) read as "Last backup NaN days ago" and never stale */
    const raw = readJSONSafeString('backup-at');
    const bAt = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !isNaN(DB.parseLocalDate(raw)) ? raw : '';
    let note = 'Never backed up.', stale = count > 0;
    if (bAt) {
      const days = Math.max(0, Math.round(
        (DB.parseLocalDate(todayISO()) - DB.parseLocalDate(bAt)) / 86400000));
      note = days === 0 ? 'Backed up today.'
        : 'Last backup ' + days + ' day' + (days === 1 ? '' : 's') + ' ago.';
      stale = days > 21;
    }
    return { count, note, stale };
  }
  /* the backup as a JSON blob on the clipboard; resolves with the entry
     count, or rejects with the blob when the clipboard is refused */
  function copyBackup() {
    const entries = {};
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (STORE_KEY.test(k)) { entries[k] = localStorage.getItem(k); n++; }
    }
    const blob = JSON.stringify({ app: 'week-os', exportedAt: new Date().toISOString(), entries });
    try { localStorage.setItem('backup-at', todayISO()); } catch (e) { /* fine */ }
    if (!(navigator.clipboard && navigator.clipboard.writeText)) return Promise.reject(blob);
    return navigator.clipboard.writeText(blob).then(() => n, () => { throw blob; });
  }
  /* The Week is where the week gets reviewed, so an overdue backup gets one
     quiet line at its foot — only when there is enough to lose (v4.99). */
  function backupNudge() {
    const b = backupState();
    if (!b.stale || b.count < 10) return null;
    const row = el('<div class="bk-nudge" role="status"><p><b>' + esc(b.note) + '</b> This phone holds the only copy of ' + b.count +
      ' entries.</p><button data-io="nudge">Copy backup</button></div>');
    row.querySelector('button').addEventListener('click', () => {
      copyBackup().then((n) => {
        row.classList.add('done');
        row.innerHTML = '<p><b>Backup copied</b> — ' + n + ' entries. Paste it somewhere safe.</p>';
      }, () => {
        state.view = 'ref'; openDetails.add('ref-data'); render();
        const d = document.getElementById('ref-data');
        if (d) { d.scrollIntoView({ block: 'start' }); const x = d.querySelector('[data-io="export"]'); if (x) x.click(); }
      });
    });
    return row;
  }

  function restoreNudge() {
    if (backupState().count > 0 || todayISO() < DB.addDays(PLAN.blocks[0].start, 7)) return null;
    const row = el('<div class="bk-nudge restore" role="note"><p><b>No history on this device.</b> A Home Screen install keeps its own storage — restore a backup to bring your runs and ticks across.</p>' +
      '<button data-io="to-restore">Restore</button></div>');
    row.querySelector('button').addEventListener('click', () => {
      state.view = 'ref'; openDetails.add('ref-data'); render();
      const d = document.getElementById('ref-data');
      if (d) { d.scrollIntoView({ block: 'start' }); const r = d.querySelector('[data-io="restore"]'); if (r) r.click(); }
    });
    return row;
  }

  function buildDataSection() {
    const { count, note: bNote, stale } = backupState();
    const wrap = el(
      '<div class="ref"><h2>Data</h2><div class="ref-card data-card">' +
      '<div class="ref-note">' + count + ' entr' + (count === 1 ? 'y' : 'ies') +
      ' stored on this phone (ticks, skips, gym weights, run log, HR zones, tune-up time). Backups are a JSON blob — paste one into Notes now and again.</div>' +
      '<div class="ref-note backup-note' + (stale ? ' stale' : '') + '">' + bNote +
      (stale ? ' This phone holds the only copy.' : '') + '</div>' +
      '<div class="data-actions">' +
      '<button data-io="export"' + (stale ? ' class="go"' : '') + '>Copy backup</button>' +
      '<button data-io="restore">Restore…</button></div>' +
      '<textarea class="data-box hidden" rows="4" aria-label="Backup JSON" ' +
      'placeholder="Paste a backup here, then tap Restore again"></textarea>' +
      '<div class="data-msg" role="status"></div></div></div>'
    );
    const box = wrap.querySelector('.data-box');
    const msg = wrap.querySelector('.data-msg');

    wrap.querySelector('[data-io="export"]').addEventListener('click', () => {
      copyBackup().then((n) => { msg.textContent = 'Backup copied — ' + n + ' entries. Paste it somewhere safe.'; }, (blob) => {
        box.classList.remove('hidden');
        box.value = blob;
        box.select();
        msg.textContent = 'Clipboard blocked — copy the text above by hand.';
      });
    });

    wrap.querySelector('[data-io="restore"]').addEventListener('click', () => {
      if (box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        box.value = '';
        box.focus();
        msg.textContent = 'Paste a backup, then tap Restore again.';
        return;
      }
      try {
        const parsed = JSON.parse(box.value);
        const entries = parsed && parsed.entries;
        if (!entries || typeof entries !== 'object') throw new Error('no entries');
        let n = 0;
        for (const k of Object.keys(entries)) {
          if (!STORE_KEY.test(k) || typeof entries[k] !== 'string') continue;
          if (k === 'recal') {               // stored as a raw h:mm:ss string, not JSON
            if (parseHalf(entries[k])) { localStorage.setItem(k, entries[k]); n++; }
            continue;
          }
          try {
            JSON.parse(entries[k]);          // each entry must be valid JSON
            localStorage.setItem(k, entries[k]);
            n++;
          } catch (bad) { /* skip the corrupt entry, keep the rest */ }
        }
        migrateIds();                      // old backups carry pre-v2.6 ids
        msg.textContent = 'Restored ' + n + ' entr' + (n === 1 ? 'y' : 'ies') + '.';
        box.classList.add('hidden');
      } catch (e) {
        msg.textContent = 'That doesn’t look like a Week OS backup — nothing changed.';
      }
    });
    return wrap;
  }

  /* ---- Strava (v5.12): the owner's own API application, on this phone ----
     Three states: not set up (the app's ID and secret, then Connect); a code
     came back to a copy of the app that did not start the round trip (copy it
     across — an iPhone may open Strava's answer in Safari, whose storage is
     not the Home Screen app's); connected (import from a run's log form). */
  function openStravaChapter() {
    state.view = 'ref'; state.runLogEdit = null; state.runLogDraft = null;
    openDetails.add('ref-strava'); render();
    const s = document.getElementById('ref-strava');
    if (s) { s.scrollIntoView({ block: 'start' }); const f = s.querySelector('summary'); if (f) f.focus({ preventScroll: true }); }
  }
  function buildStravaSection() {
    const S = window.Strava, c = S.config(), on = S.connected();
    const host = location.hostname || 'this site';
    let body;
    if (state.stravaCode) {
      body = '<div class="ref-note"><b>Strava sent a one-time code.</b> This copy of Week OS did not start the connection: on an iPhone, Strava’s answer can open in Safari instead of the Home Screen app. Copy the code, open Week OS from the Home Screen, then Reference → Strava → “Have a code from Strava?”. A code works once, for a few minutes.</div>' +
        '<div class="sv-code"><code>' + esc(state.stravaCode) + '</code></div>' +
        '<div class="data-actions"><button data-sv="copy" class="go">Copy code</button>' + (c ? '<button data-sv="here">Finish here instead</button>' : '') + '</div>';
    } else if (on) {
      body = '<div class="ref-row"><span>Status</span><span class="v">Connected' + (c.since ? ' · since ' + esc(fmtShort(c.since)) : '') + '</span></div>' +
        '<div class="ref-note">To import a run, open its card, tap <b>Log this run</b>, then <b>Import from Strava</b>. Strava’s distance, moving time and average HR fill the form; check them, add the feels-like temperature, and Save.</div>' +
        (c.scope && !/activity:read_all/.test(c.scope) ? '<div class="ref-note">Only runs others can see are shared. For private runs too, disconnect and connect again with every box ticked.</div>' : '') +
        '<div class="data-actions"><button data-sv="forget">Disconnect Strava</button></div>';
    } else {
      body = '<div class="ref-note">Import a day’s run from your own Strava account. Create a free API application at <b>strava.com/settings/api</b> with the callback domain <b>' + esc(host) +
        '</b>, then enter its Client ID and Client Secret here once. They stay on this phone: never in a backup, never sent anywhere but Strava.</div>' +
        '<label class="sv-field"><span>Client ID</span><input data-sv-in="id" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(c ? c.id : '') + '" placeholder="12345"></label>' +
        '<label class="sv-field"><span>Client Secret</span><input data-sv-in="secret" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + (c ? 'Saved — enter to change' : 'Tap “show” on Strava') + '"></label>' +
        '<div class="data-actions"><button data-sv="connect" class="go">Connect to Strava <span aria-hidden="true">↗</span></button></div>' +
        '<details class="sv-paste"><summary>Have a code from Strava?</summary>' +
        '<label class="sv-field"><span>Code</span><input data-sv-in="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the code"></label>' +
        '<div class="data-actions"><button data-sv="paste">Finish connecting</button></div></details>';
    }
    const wrap = el('<div class="ref"><h2>Strava</h2><div class="ref-card data-card sv-card">' + body +
      '<div class="data-msg sv-msg" role="status">' + esc(state.stravaMsg || '') + '</div></div></div>');
    const msg = wrap.querySelector('.sv-msg');
    const say = (t) => { state.stravaMsg = t; msg.textContent = t; };
    const val = (k) => { const n = wrap.querySelector('[data-sv-in="' + k + '"]'); return n ? n.value.trim() : ''; };
    /* the status row says Connected; a message saying it again is noise */
    const done = () => { state.stravaCode = null; state.stravaScope = null; state.stravaMsg = ''; render(); };
    const act = (k, fn) => { const b = wrap.querySelector('[data-sv="' + k + '"]'); if (b) b.addEventListener('click', fn); };
    act('connect', () => {
      try {
        S.saveApp(val('id'), val('secret') || (c && c.id === val('id') ? c.secret : ''));
        say('Opening Strava…');
        location.assign(S.authorizeUrl());
      } catch (e) { say(e.message); }
    });
    act('paste', () => {
      try { if (val('id') || val('secret')) S.saveApp(val('id'), val('secret') || (c ? c.secret : '')); } catch (e) { return say(e.message); }
      say('Finishing the connection…');
      S.exchange(val('code'), null).then(done, (e) => say(e.message));
    });
    act('here', () => { say('Finishing the connection…'); S.exchange(state.stravaCode, state.stravaScope).then(done, (e) => say(e.message)); });
    act('copy', () => {
      const code = state.stravaCode;
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(code) : Promise.reject())
        .then(() => say('Code copied. Now open Week OS from the Home Screen.'), () => say('Copy the code above by hand.'));
    });
    act('forget', () => {
      if (!window.confirm('Disconnect Strava? The app keys and the connection are removed from this phone. Runs already logged stay.')) return;
      S.forget(); state.stravaMsg = 'Disconnected. You can also remove the app at strava.com/settings/apps.'; render();
    });
    return wrap;
  }
  /* Back from Strava's approval page: the address carries a code (or an
     error). Take it out of the address at once, open the Strava chapter, and
     finish there if this copy of the app started the round trip. */
  function stravaReturn() {
    const S = window.Strava; if (!S) return;
    const cb = S.callback(location.search); if (!cb) return;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* fine */ }
    state.view = 'ref'; openDetails.add('ref-strava');
    if (cb.error) { state.stravaMsg = 'Strava connection cancelled — nothing changed.'; return; }
    if (!S.ownsCallback(cb)) { state.stravaCode = cb.code; state.stravaScope = cb.scope; return; }
    state.stravaMsg = 'Finishing the connection…';
    S.exchange(cb.code, cb.scope).then(() => { state.stravaMsg = ''; },
      (e) => { state.stravaMsg = e.message; }).then(() => { if (state.view === 'ref') render(); });
  }

  /* ================= router ================= */
  const openDetails = new Set();

  function render() {
    DB.setRaceHalf(savedHalfSec());          // race day runs at the pace the half set (rule 7)
    if (typeof momentAbort === 'function') momentAbort();
    if (state.view !== 'plan' && typeof hideMomentPill === 'function') hideMomentPill();
    document.querySelectorAll('details[data-disclosure]').forEach(node => {
      if (node.open) openDetails.add(node.dataset.disclosure);
      else openDetails.delete(node.dataset.disclosure);
    });
    renderHeader();
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('active', t.getAttribute('data-nav') === state.view ||
        (t.getAttribute('data-nav') === 'more' && (state.view === 'plan' || state.view === 'ref' || state.view === 'kal')));
    });
    if (state.view === 'today') renderToday();
    else if (state.view === 'week') renderWeek();
    else if (state.view === 'plan') renderPlan();
    else if (state.view === 'kal') renderKal();
    else renderRef();

    /* stagger the view's sections so arrival cascades everywhere */
    const vc = document.getElementById('view');
    Array.prototype.forEach.call(vc.children, (c, i) => c.style.setProperty('--i', i));

    /* fade content in on real navigation only — never on tick re-renders */
    const viewKey = state.view + '|' +
      (state.view === 'today' ? state.dateISO : state.view === 'week' ? state.weekAnchor : state.view === 'kal' ? state.kalMonth : state.view === 'plan' ? state.journeyTab : '');
    if (viewKey !== lastViewKey) {
      /* Paging through days or weeks slides in the direction of travel, so
         the gesture and the screen agree; any other arrival just fades. */
      const [lastView, lastDate] = lastViewKey.split('|');
      const [, date] = viewKey.split('|');
      /* a journey tab is not a page of a sequence: it fades, never slides */
      const dir = lastView === state.view && state.view !== 'plan' && lastDate && date ? (date > lastDate ? 'slide-next' : 'slide-prev') : '';
      lastViewKey = viewKey;
      const v = document.getElementById('view');
      v.classList.remove('anim', 'slide-next', 'slide-prev');
      void v.offsetWidth;                          // restart the animation
      v.classList.add('anim');
      if (dir) v.classList.add(dir);
    } else {
      /* a tick or a minute's re-render is not an arrival: nothing replays */
      document.getElementById('view').classList.remove('anim', 'slide-next', 'slide-prev');
    }
    revealArt();
  }
  /* The art below the fold (the clock, the wall, the key days) starts its
     arrival when it scrolls into view, not while it is still off screen. */
  let artObserver = null;
  function revealArt() {
    const nodes = document.querySelectorAll('#view .daywheel, #view .wall, #view .journey-landmarks, #view .weeklight, #view .tl, #view .kl-tymp');
    if (!('IntersectionObserver' in window)) { nodes.forEach((n) => n.classList.add('in')); return; }
    /* a quarter in view, or (for the tall timeline) a good stretch of it */
    if (!artObserver) artObserver = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting && (e.intersectionRatio >= 0.25 || e.intersectionRect.height > 140)) { e.target.classList.add('in'); artObserver.unobserve(e.target); }
    }), { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25] });
    nodes.forEach((n) => artObserver.observe(n));
  }

  /* ---- navigation ---- */
  /* The sheet's open state has to be announced, not just drawn: aria-haspopup
     says a menu exists, only aria-expanded says whether it is currently open. */
  /* The More sheet as two illustrated plates (v4.79): the journey as a
     small night sky with the block's real totals and its red sunrise, and
     Reference as an illuminated initial over its chapters. */
  function dressSheet() {
    const plan = document.querySelector('.sheet-item[data-nav="plan"]'), ref = document.querySelector('.sheet-item[data-nav="ref"]');
    if (!plan || !ref) return;
    const j = DB.trainingJourney(getDone, getRunLogEntry, todayISO(), runMoves);
    let sky = '';
    for (let k = 0; k < 30; k++) {
      const x = 4 + artSeed('sheet:' + k) * 84, y = 4 + artSeed('sheet:' + k + 'y') * 34;
      sky += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.4 + artSeed('sheet:' + k + 'r') * 0.9).toFixed(2) + '"/>';
    }
    plan.innerHTML = '<svg class="sp-art" viewBox="0 0 96 52" aria-hidden="true"><g class="sp-stars">' + sky + '</g>' +
      '<circle class="sp-sunglow" cx="84" cy="46" r="20"/><circle class="sp-sun" cx="84" cy="46" r="7"/><path class="sp-hz" d="M0 46 L96 46"/></svg>' +
      '<span class="sp-t"><b>Your training journey</b><small>' + (Math.round(j.recorded * 10) / 10) + ' km · ' + j.runs + ' runs recorded</small></span>';
    ref.innerHTML = '<span class="sp-init" aria-hidden="true">R</span>' +
      '<span class="sp-t"><b>Reference</b><small>Paces to rules · XIV chapters</small></span>';
    const kal = document.querySelector('.sheet-item[data-nav="kal"]');
    if (kal) {
      const t = todayISO(), [y, m] = t.split('-').map(Number);
      kal.innerHTML = '<span class="sp-kal" aria-hidden="true"><b>' + esc(MONTH_NAMES[m - 1].slice(0, 3)) + '</b><i>' + Number(t.slice(8)) + '</i>' +
        '<svg viewBox="0 0 12 12">' + moonSVG(6, 6, 4.6, DB.moonPhase(t), 'sp-moon') + '</svg></span>' +
        '<span class="sp-t"><b>The Kalendar</b><small>' + esc(MONTH_NAMES[m - 1]) + ' on one page</small></span>';
    }
  }
  let sheetTimer = null;
  function setSheet(open) {
    if (open) dressSheet();
    const bd = document.getElementById('sheet-backdrop');
    clearTimeout(sheetTimer);
    bd.classList.remove('closing');
    /* closing plays the sheet back down first, when motion is welcome */
    if (!open && !bd.classList.contains('hidden') && motionOK()) {
      bd.classList.add('closing');
      sheetTimer = setTimeout(() => { bd.classList.add('hidden'); bd.classList.remove('closing'); }, 200);
    } else bd.classList.toggle('hidden', !open);
    const more = document.querySelector('[data-nav="more"]');
    if (more) more.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nav = btn.getAttribute('data-nav');
      if (nav === 'more') { setSheet(true); return; }
      setSheet(false);
      if (nav === 'close') return;
      if (nav === 'today') { state.dateISO = todayISO(); state.expanded = null; }
      if (nav === 'week') state.weekAnchor = mondayOf(state.dateISO || todayISO());
      if (nav === 'kal') state.kalMonth = todayISO().slice(0, 7);
      state.view = nav;
      window.scrollTo(0, 0);
      render();
    });
  });
  document.getElementById('sheet-backdrop').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) setSheet(false);
  });
  /* Escape closes it, which a menu is expected to do and a keyboard user
     will reach for before hunting the Close item. */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const backdrop = document.getElementById('sheet-backdrop');
    if (backdrop && !backdrop.classList.contains('hidden')) {
      setSheet(false);
      const more = document.querySelector('[data-nav="more"]');
      if (more) more.focus();
    }
  });

  /* ---- minute tick: full render only when the NOW block changes ---- */
  let lastISO = todayISO();
  function refreshClock() {
    if (document.hidden) return;
    refreshFocusClock();
    const iso = todayISO();
    if (iso !== lastISO) {           // midnight rollover
      if (state.dateISO === lastISO) state.dateISO = iso;
      lastISO = iso;
      render();
      return;
    }
    if (state.view !== 'today' || state.dateISO !== iso) return;
    const day = DB.buildDay(iso);
    const n = nowMin();
    const cur = day.blocks.find((b) => n >= b.startMin && n < b.endMin);
    const nxt = day.blocks.find((b) => b.startMin > n);
    const late = day.run && n > day.run.endMin + MISSED_GRACE_MIN ? '|late' : '';
    const key = iso + '|' + (cur ? cur.id : '-') + '|' + (nxt ? nxt.id : '-') + late + skyKey(iso, n);
    /* a new block redraws the day — but never under a hand typing the
       day's totals; it waits for the next minute (v5.16) */
    if (key !== nowKey) { if (!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.fx-eat-form'))) render(); return; }
    /* same block — just move the needle */
    const bar = document.querySelector('.nn-bar i');
    if (bar && cur) {
      bar.style.width = Math.round(((n - cur.startMin) / (cur.endMin - cur.startMin)) * 100) + '%';
    }
    const left = document.querySelector('.nn-left');
    if (left && cur) left.textContent = fmtLeft(cur.endMin - n);
    const soon = document.querySelector('.nn-in');
    if (soon && nxt) soon.textContent = fmtIn(nxt.startMin - n);
    const clock = document.querySelector('.live-clock');
    if (clock) clock.textContent = DB.fmtHM(n);
    const hg = document.querySelector('.dw-handg');
    if (hg) hg.style.transform = 'rotate(' + handAngle(n).toFixed(2) + 'deg)';
    refreshRunSky(n);
    refreshDial(iso, n);
    const line = document.querySelector('.tl-now');
    if (line) line.textContent = 'NOW ' + DB.fmtHM(n);
  }
  /* on the minute, not a minute after launch: NOW and the countdowns used
     to lag the real minute by up to 59 s (v5.10.2) */
  (function tickOnTheMinute() {
    setTimeout(() => { refreshClock(); tickOnTheMinute(); }, 60000 - (Date.now() % 60000) + 40);
  })();
  /* Coming back on a new day is opening the app (§4.1 opens on Today):
     a phone put away on Tuesday's page and picked up on Friday shows
     Friday, not Tuesday. A day that turns while the app is in front of you
     never moves the page (v5.10.2). Registered before the clock, whose
     rollover then draws it. */
  let hiddenOn = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenOn = todayISO(); return; }
    if (hiddenOn && hiddenOn !== todayISO()) {
      state.view = 'today'; state.dateISO = todayISO(); state.expanded = null;
      if (focusedSession && focusedSession.dialog) { try { focusedSession.dialog.close(); } catch (e) { /* fine */ } }
      window.scrollTo(0, 0);
    }
    hiddenOn = null;
  });
  document.addEventListener('visibilitychange', refreshClock);
  window.addEventListener('pageshow', refreshClock);

  /* ---- swipe: left/right moves a day (Today) or a week (Week) ---- */
  let swipeX = null, swipeY = null;
  // The owner wants an app-sized viewport, including Safari's gesture path.
  // A pinch must neither scale the page nor turn into a day/week swipe.
  const stopScale = e => {
    swipeX = swipeY = null;
    if (e.cancelable) e.preventDefault();
  };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(type => {
    document.addEventListener(type, stopScale, { passive: false });
  });
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { stopScale(e); return; }
    swipeX = e.touches[0].clientX;
    swipeY = e.touches[0].clientY;
  }, { passive: false });
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1) stopScale(e);
  }, { passive: false });
  document.addEventListener('touchcancel', () => { swipeX = swipeY = null; }, { passive: true });
  /* No zoom, ever (v4.92.1, the owner's call: "I should never have the need
     to zoom and I am constantly accidentally doing it"). Beyond the viewport
     and touch-action: a second quick tap on anything that is not a control
     is swallowed, because iOS reads that as double-tap zoom; controls keep
     every tap (touch-action: manipulation covers them). And if the page is
     ever scaled regardless, the viewport is re-applied to snap it back. */
  let lastTapEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp;
    const onControl = e.target.closest && e.target.closest('button, a, input, select, textarea, label, summary, [role="button"], [data-nav]');
    if (!onControl && now - lastTapEnd < 320 && e.cancelable) e.preventDefault();
    lastTapEnd = now;
  }, { passive: false });
  const vpMeta = document.querySelector('meta[name="viewport"]');
  if (window.visualViewport && vpMeta) {
    const vpBase = vpMeta.getAttribute('content');
    window.visualViewport.addEventListener('resize', () => {
      if (window.visualViewport.scale <= 1.01) return;
      vpMeta.setAttribute('content', vpBase.replace('initial-scale=1', 'initial-scale=1.0001'));
      requestAnimationFrame(() => vpMeta.setAttribute('content', vpBase));
    });
  }
  document.addEventListener('touchend', (e) => {
    if (focusedSession || document.querySelector('.card-ov[open]')) { swipeX = swipeY = null; return; }
    if (e.touches.length || !e.changedTouches.length) { swipeX = swipeY = null; return; }
    if (swipeX === null) return;
    const dx = e.changedTouches[0].clientX - swipeX;
    const dy = e.changedTouches[0].clientY - swipeY;
    swipeX = swipeY = null;
    if (Math.abs(dx) < 64 || Math.abs(dy) > 48) return;
    const dir = dx < 0 ? 1 : -1;
    if (state.view === 'today') {
      state.dateISO = DB.addDays(state.dateISO, dir);
      state.expanded = null;
      render();
    } else if (state.view === 'week') {
      state.weekAnchor = DB.addDays(state.weekAnchor || mondayOf(todayISO()), dir * 7);
      render();
    } else if (state.view === 'kal') {
      state.kalMonth = shiftMonth(state.kalMonth || todayISO().slice(0, 7), dir);
      render();
    }
  }, { passive: true });

  /* ---- service worker + update toast ---- */
  if ('serviceWorker' in navigator) {
    let updateAccepted = false;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const offer = (worker) => {
        document.getElementById('toast').classList.remove('hidden');
        document.getElementById('toast-reload').onclick = () => {
          updateAccepted = true;
          worker.postMessage({ type: 'SKIP_WAITING' });
        };
      };
      /* update already downloaded on a previous visit */
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) offer(nw);
        });
      });
    }).catch(() => { /* offline first load — fine */ });
    /* Reload only when an UPDATE takes over. The first-ever visit also
       fires controllerchange (clients.claim()) — reloading then would
       yank the app out from under the user seconds after install. */
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading || !(hadController || updateAccepted)) return;
      reloading = true;
      location.reload();
    });
  }

  /* ---- cinema cards: one stage for the launch title and earned moments ----
     Black, red ribbons, a line of type. Never takes a tap (pointer-events:
     none), removes itself on animationend with a fallback timer, and is
     aria-hidden because the same facts are on the page underneath. */
  const motionOK = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches);
  function cinemaCard(kicker, markHTML, line, extra, latin, sky) {
    const card = el('<div class="titlecard' + (extra ? ' ' + extra : '') + '" aria-hidden="true"><div class="tc-ribbons">' + '<i></i>'.repeat(9) +
      '</div><div class="tc-gloria"></div>' + (sky || '') + (kicker ? '<div class="tc-kicker">' + esc(kicker) + '</div>' : '') +
      '<div class="tc-mark">' + markHTML + '</div><div class="tc-line">' + esc(line) + '</div>' +
      (latin ? '<div class="tc-latin">❦ ' + esc(latin[0]) + ' ❦<small>' + esc(latin[1]) + '</small></div>' : '') + '</div>');
    document.body.appendChild(card);
    const bye = () => card.remove();
    card.addEventListener('animationend', (e) => { if (e.target === card) bye(); });
    setTimeout(bye, 3400);   // in case the animation never runs
    return true;
  }

  /* ---- title card: every launch of the installed app ----
     A second of cinema each time the Home Screen app loads (the user's
     call, v4.69.1 — it had been once a day): the wordmark, the week, the
     days to the gun. Taps pass straight through to Today underneath, which
     is already drawn; skipped in a browser tab and under reduced motion. */
  function titleCard() {
    const standalone = navigator.standalone === true ||
      !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (!standalone || !motionOK()) return;
    const today = todayISO();
    const day = DB.buildDay(today), cd = DB.raceCountdown(today);
    const line = day.blockId === 'marathon'
      ? 'WEEK ' + roman(day.week) + ' · ' + (cd.days === 0 ? 'RACE DAY' : cd.days + (cd.days === 1 ? ' DAY' : ' DAYS') + ' TO THE GUN')
      : day.blockId === 'recovery' ? 'RECOVERY · WEEK ' + roman(day.week) : 'STANDING WEEK';
    /* tonight's moon, at its real phase, rises over the wordmark */
    const moon = '<svg class="tc-moon" viewBox="0 0 40 40">' + moonSVG(20, 20, 12, DB.moonPhase(today), 'tc-moong') + '</svg>';
    cinemaCard('', 'WEEK<b>OS</b>', line, '', null, moon);
  }

  /* ---- earned moments (v4.71) ----
     When a newly saved run sets something — the marathon, a race, the
     longest run, a best at a distance, a 100 km milestone — the stage says
     so, once, at the moment of saving. The recap underneath carries the
     same facts for anyone who skips motion. */
  function celebrate(iso, day) {
    if (!motionOK()) return;
    const r = day.run;
    const report = window.RunProgress.debrief(runLogHistory(), iso, todayISO());
    const e = report && report.current;
    const km = (n) => esc(loggedDistance(n)) + '<small>KM</small>';
    if (r && DB.runClass(r) === 'race' && /MARATHON/.test(r.title)) {
      return cinemaCard('MARATHONER', e ? esc(recordTime(e.sec)) : km(r.run.km),
        (e ? loggedDistance(e.km) + ' km · ' + DB.paceOf(e.km, e.sec) + '/km · ' : '') + String(PLAN.race.city).split(',')[0], 'earned race', (PLAN.hours && PLAN.hours.earned || {}).marathon);
    }
    if (!e) return;
    if (r && DB.runClass(r) === 'race') {
      return cinemaCard('RACED · ' + String(r.title).split(/\s+[—-]\s+|\s+all-out/)[0], esc(recordTime(e.sec)),
        loggedDistance(e.km) + ' km · ' + DB.paceOf(e.km, e.sec) + '/km', 'earned', (PLAN.hours && PLAN.hours.earned || {}).race);
    }
    /* A run the recap is about to flag as an overshoot is not a feat: no
       stage, no motto of going further over a warning that next Sunday should run the
       plan's number (v5.11.2). The recap still records the longest, plainly. */
    if (longRunOvershoot(day, e)) return;
    if (report.longest) {
      return cinemaCard('NEW LONGEST RUN', km(e.km),
        '+' + loggedDistance(Number(report.longest.gainKm.toPrecision(3))) + ' km beyond your previous longest', 'earned', (PLAN.hours && PLAN.hours.earned || {}).longest);
    }
    if (report.best) {
      return cinemaCard('NEW BEST · ' + loggedDistance(e.km) + ' KM', esc(recordTime(e.sec)),
        recordTime(report.best.gainSec) + ' quicker than your previous best', 'earned', (PLAN.hours && PLAN.hours.earned || {}).best);
    }
    if (report.milestone) {
      return cinemaCard(report.milestone + ' KM LOGGED', esc(String(report.milestone)) + '<small>KM</small>',
        'across ' + report.runCount + ' saved runs', 'earned', (PLAN.hours && PLAN.hours.earned || {}).milestone);
    }
  }

  /* ---- the banked moment (v5.18, the owner's idea) ----
     A run's first log (by hand or from Strava) and a gym session's tick are
     the two inputs the journey is drawn from, so each gets its moment there:
     the journey opens on its tab and plays once — the run comes in as a
     shooting star and settles into its place in the firmament; the session
     swells this week's ring out by its new wood. A pill at the foot takes
     you back to Today where you were. Only once per session (a re-tick
     never replays); nothing for an untick, an edit, a weight saved, study
     or reading; nothing when the day has no place in the figure; under
     reduced motion the figure arrives with the new star or ring already in
     place.
     The sequence (v5.18.1, the owner's calls — the first cut a pause, a
     jump-cut and a scroll): the press itself is the transfer. Today is held
     as it stood at the press, a still copy, and the journey opens through
     it in a circle from the button you pressed, a ring of light at its edge
     (three growth rings for a session), while Today falls back into the
     dark. The figure, already in the middle of the screen as it was before
     the session, then lifts and zooms until it fills the screen; the Latin
     is written in over the top, the animation plays at that size under a
     caption, and the figure pans back down into its place on the page. A
     tap at any point lands it and pans back. A run that also earns a card
     waits for the card; a session ticked in Focus, for Focus to close. */
  const momentsPlayed = new Set();
  let momentTimer = 0, pendingMoment = null, momentPill = null, momentPillTimer = 0, curtain = null;
  /* Today as it stood at the press: called before the press redraws it,
     claimed by the moment it starts, gone otherwise */
  function momentCurtain(fromEl) {
    dropCurtain();
    if (!motionOK()) return null;
    const v = document.getElementById('view'), vr = v.getBoundingClientRect(), r = fromEl && fromEl.getBoundingClientRect();
    const copy = v.cloneNode(true), bs = getComputedStyle(document.body);
    copy.removeAttribute('id');
    copy.classList.remove('anim', 'slide-next', 'slide-prev');
    copy.style.cssText = 'position:absolute;margin:0;left:' + vr.left + 'px;top:' + vr.top + 'px;width:' + vr.width + 'px';
    const c = el('<div class="mo-curtain" aria-hidden="true"><div class="mo-dim"></div></div>');
    ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat'].forEach((k) => { c.style[k] = bs[k]; });
    c.insertBefore(copy, c.firstChild);
    c.inert = true;
    document.body.appendChild(c);
    /* a still: arrivals at their end, loops held */
    if (copy.getAnimations) copy.getAnimations({ subtree: true }).forEach((a) => { try { if (a.effect && a.effect.getTiming().iterations === Infinity) a.pause(); else a.finish(); } catch (e) { a.cancel(); } });
    const me = curtain = { el: c, x: r ? r.left + r.width / 2 : window.innerWidth / 2, y: r ? r.top + r.height / 2 : window.innerHeight / 2, claimed: false };
    setTimeout(() => { if (curtain === me && !me.claimed) dropCurtain(); }, 0);
    return me;
  }
  function dropCurtain() {
    if (curtain) { curtain.el.remove(); curtain = null; }
  }
  function bankMoment(kind, iso, info) {
    const key = kind + '|' + iso + '|' + (info.id || '');
    if (momentsPlayed.has(key) || iso > todayISO()) return;
    if (kind === 'run' && (iso < PLAN.blocks[0].start || iso > DB.addDays(PLAN.blocks[0].start, PLAN.blocks[0].weekTable.length * 7 - 1))) return;
    if (kind === 'gym' && iso < ((PLAN.strength || {}).since || PLAN.blocks[0].start)) return;
    momentsPlayed.add(key);
    const m = { kind, iso, info, from: { view: state.view, dateISO: state.dateISO, y: window.scrollY } };
    if (focusedSession) { pendingMoment = m; return; }   // a session in Focus: after it closes
    if (info.staged) { dropCurtain(); scheduleMoment(m, 3300); return; }   // the earned card first
    playMoment(m);
  }
  function releaseMoment() {
    if (!pendingMoment) return;
    const m = pendingMoment;
    pendingMoment = null;
    m.from = { view: state.view, dateISO: state.dateISO, y: window.scrollY };
    scheduleMoment(m, 120);
  }
  function scheduleMoment(m, ms) {
    clearTimeout(momentTimer);
    momentTimer = setTimeout(() => {
      /* moved on, or changed their mind meanwhile: nothing to show */
      if (state.view !== m.from.view || state.dateISO !== m.from.dateISO || focusedSession || document.hidden) return;
      if (m.kind === 'gym' && !getDone(m.iso)[m.info.id]) return;
      if (m.kind === 'run' && !((getRunLogEntry(m.iso) || {}).sec > 0)) return;
      m.from.y = window.scrollY;
      playMoment(m);
    }, ms);
  }
  let momentLive = null;
  function momentWords(m) {
    const di = DB.dayIndex(m.iso), day = fmtShort(m.iso), wd = DAY_SHORT[di].charAt(0) + DAY_SHORT[di].slice(1).toLowerCase();
    const kicker = DAY_SHORT[di] + ' ' + day.toUpperCase() + ' · BANKED';
    if (m.kind === 'run') {
      const km = loggedDistance(m.info.km), title = m.info.title.replace(/\s+[—-]\s+.*$/, '');
      const j = DB.trainingJourney(getDone, getRunLogEntry, todayISO(), runMoves);
      return { kicker, big: '+' + km, unit: 'km', sub: title + ' · ' + Number(j.recorded.toFixed(1)) + ' km recorded', latin: inTurn('run', j.runs),
        line: wd + ' ' + day + ' · +' + km + ' km · banked', what: title + ' · ' + km + ' km banked' };
    }
    const sj = DB.strengthJourney({ done: bankedDone, ovr: getOvr, moveIn: getMoveIn, lifts: () => [] }, todayISO());
    const w = sj.weeks.find((x) => x.start <= m.iso && m.iso <= x.end), title = m.info.title.replace(/^Gym\s*[—-]\s*/, '');
    const count = w ? w.set + (w.state === 'now' ? ' this week' : ' that week') : '';
    return { kicker, big: '+1', unit: 'session', sub: title + (count ? ' · ' + count : ''), latin: inTurn('gym', sj.banked),
      line: wd + ' ' + day + ' · +1 session' + (count ? ' · ' + count : ''), what: title + ' · session banked' };
  }
  /* the phrases take turns, so the next moment is written differently */
  function inTurn(kind, n) {
    const all = (PLAN.hours && PLAN.hours.banked && PLAN.hours.banked[kind]) || [];
    return all.length ? all[(Math.max(1, n) - 1) % all.length] : null;
  }
  function playMoment(m) {
    const motion = motionOK(), v = document.getElementById('view'), say = momentWords(m);
    const cur = motion ? (curtain || momentCurtain(null)) : null;
    if (cur) cur.claimed = true;
    curtain = null;
    state.view = 'plan';
    state.journeyTab = m.kind === 'run' ? 'run' : 'strength';
    state.moment = motion ? { kind: m.kind, iso: m.iso } : null;
    render();
    state.moment = null;
    /* the moment is its own arrival: no cascade under it */
    v.classList.remove('anim', 'slide-next', 'slide-prev');
    const fig = document.querySelector(m.kind === 'run' ? '#view .sky' : '#view .rg-fig');
    if (fig) {
      const fr = fig.getBoundingClientRect();
      window.scrollTo(0, Math.max(0, fr.top + window.scrollY - (window.innerHeight - fr.height) / 2));
    }
    if (!motion || !fig) {
      if (cur) cur.el.remove();
      if (fig) momentCaption(fig, m, say.line);
      showMomentPill(say.what, m.from);
      return;
    }
    /* the iris: the journey opens through Today from the press */
    const Wv = window.innerWidth, Hv = window.innerHeight, R = Math.ceil(Math.max(Math.hypot(cur.x, cur.y), Math.hypot(Wv - cur.x, cur.y), Math.hypot(cur.x, Hv - cur.y), Math.hypot(Wv - cur.x, Hv - cur.y))) + 24;
    const vr = v.getBoundingClientRect(), at = ' at ' + (cur.x - vr.left).toFixed(1) + 'px ' + (cur.y - vr.top).toFixed(1) + 'px)';
    const ring = el('<div class="mo-iris-ring ' + m.kind + '" aria-hidden="true"><i></i><i></i><i></i></div>');
    ring.style.cssText = 'left:' + cur.x.toFixed(1) + 'px;top:' + cur.y.toFixed(1) + 'px;width:' + 2 * R + 'px;height:' + 2 * R + 'px;margin:' + -R + 'px 0 0 ' + -R + 'px';
    cur.el.style.transformOrigin = cur.x.toFixed(1) + 'px ' + cur.y.toFixed(1) + 'px';
    document.body.appendChild(ring);
    v.classList.add('mo-iris');
    v.style.clipPath = 'circle(0px' + at;
    void v.offsetWidth;
    v.style.clipPath = 'circle(' + R + 'px' + at;
    cur.el.classList.add('away');
    ring.classList.add('go');
    setTimeout(() => {
      v.classList.remove('mo-iris');
      v.style.clipPath = '';
      cur.el.remove();
      ring.remove();
      if (fig.isConnected && state.view === 'plan') momentZoom(fig, m, say);
    }, 820);
  }
  function momentCaption(fig, m, line) {
    const capt = fig.querySelector(m.kind === 'run' ? '.sk-capt' : '.rg-capt');
    if (!capt) return;
    const was = capt.textContent;
    capt.textContent = line;
    setTimeout(() => { if (capt.isConnected) capt.textContent = was; }, 7000);
  }
  function momentZoom(fig, m, say) {
    const svg = fig.querySelector('svg');
    if (!svg || !svg.viewBox || !svg.viewBox.baseVal) { momentCaption(fig, m, say.line); showMomentPill(say.what, m.from); return; }
    const r = svg.getBoundingClientRect(), Wv = document.documentElement.clientWidth, Hv = window.innerHeight;
    const u = svg.clientWidth / svg.viewBox.baseVal.width, ox = svg.clientLeft, oy = svg.clientTop;
    const stage = el('<div class="mo-stage" aria-hidden="true"></div>');
    const words = el('<div class="mo-say" aria-hidden="true"><span class="mo-k">' + esc(say.kicker) + '</span><b>' + esc(say.big) + '<small>' + esc(say.unit) + '</small></b><span class="mo-sub">' + esc(say.sub) + '</span></div>');
    /* the inscription over the top: the Latin written out, its English under it */
    const hand = say.latin && typeof Scribe !== 'undefined' ? Scribe.write(say.latin[0], { maxUnits: 200 }) : null;
    let latin = null;
    if (hand) {
      const k = Math.min(1.7, Math.min(Wv - 48, 340) / hand.w, Hv * 0.13 / hand.h);
      latin = el('<div class="mo-latin" aria-hidden="true" style="--en:' + Math.round(hand.ms * 0.8) + 'ms">' + hand.svg + '<i>' + esc(say.latin[1]) + '</i></div>');
      latin.firstChild.style.width = (hand.w * k).toFixed(1) + 'px';
    }
    document.body.append(stage, words);
    if (latin) document.body.appendChild(latin);
    /* the figure's room: below the inscription, above the caption */
    const top = latin ? latin.getBoundingClientRect().bottom + 12 : 0, foot = words.getBoundingClientRect().top - 14 - 16;
    let s, tx, ty;
    if (m.kind === 'run') {
      /* the sky fills the screen from under the inscription to the foot
         (its zenith is the stage's own black), the new star in the
         middle, the sky's own ends permitting */
      const star = svg.querySelector('.sk-star[data-iso="' + m.iso + '"]'), px = ox + (star ? +star.getAttribute('cx') : svg.viewBox.baseVal.width / 2) * u;
      s = (Hv - top) / r.height;
      tx = Math.min(-r.left, Math.max(Wv - r.left - s * r.width, Wv / 2 - r.left - s * px));
      ty = top - r.top;
    } else {
      /* the slice, at its full new size, fills the width */
      const b = svg.querySelector('.rg-bark').getBBox(), rad = Math.max(b.width, b.height) / 2 * u;
      const px = ox + (b.x + b.width / 2) * u, py = oy + (b.y + b.height / 2) * u, band = Math.max(120, foot - top);
      s = Math.max(1, Math.min(8, 0.92 * Wv / (2 * rad), 0.96 * band / (2 * rad)));
      tx = Wv / 2 - r.left - s * px;
      ty = top + band / 2 - r.top - s * py;
    }
    const live = momentLive = { stage, words, latin, svg, fig, m, say, timers: [], land: null, back: false };
    const later = (fn, ms) => live.timers.push(setTimeout(fn, ms));
    stage.addEventListener('click', () => momentSkip(live));
    stage.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    stage.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    svg.classList.add('mo-zoom');
    void stage.offsetWidth;
    stage.classList.add('on');
    svg.classList.add('in');
    svg.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
    /* the pen starts as the figure arrives; the star falls (or the ring
       swells) once the phrase is half written */
    if (latin) later(() => latin.classList.add('on'), 550);
    later(() => {
      if (m.kind === 'run') {
        live.land = shootingStar(svg, m.iso, u * s, () => {
          later(() => words.classList.add('on'), 250);
          later(() => momentBack(live), 2300);
        });
      } else {
        const slice = svg.querySelector('.rg-slice.pre');
        if (slice) { slice.classList.remove('pre'); slice.classList.add('fresh'); }
        later(() => words.classList.add('on'), 700);
        later(() => momentBack(live), 3000);
      }
    }, hand ? 550 + Math.round(hand.ms * 0.55) : 1000);
  }
  /* a tap: land it now and go back */
  function momentSkip(live) {
    if (live.back) return;
    live.timers.forEach(clearTimeout);
    if (live.land) live.land(true);
    else {
      live.svg.querySelectorAll('[data-hold]').forEach((n) => n.classList.add('mo-landed'));
      const slice = live.svg.querySelector('.rg-slice.pre');
      if (slice) slice.classList.remove('pre');
    }
    momentBack(live);
  }
  function momentBack(live) {
    if (live.back) return;
    live.back = true;
    live.timers.forEach(clearTimeout);
    const { stage, words, latin, svg, fig, m, say } = live;
    if (latin) latin.classList.add('off');
    stage.classList.remove('on');
    words.classList.remove('on');
    words.classList.add('off');
    svg.classList.remove('in');
    svg.style.transform = '';
    setTimeout(() => {
      svg.classList.remove('mo-zoom');
      stage.remove(); words.remove();
      if (latin) latin.remove();
      if (momentLive === live) momentLive = null;
      if (!fig.isConnected || state.view !== 'plan') return;
      momentCaption(fig, m, say.line);
      showMomentPill(say.what, m.from);
    }, 1000);
  }
  /* anything that redraws the page under a moment ends it where it stands */
  function momentAbort() {
    const live = momentLive;
    if (!live) return;
    momentLive = null;
    live.back = true;
    live.timers.forEach(clearTimeout);
    if (live.land) live.land(true);
    live.stage.remove(); live.words.remove();
    if (live.latin) live.latin.remove();
  }
  /* the run's star: hidden, a meteor falls to it from beyond the screen's
     left edge, flares where it lands and settles in its halo. Sizes are
     set in screen pixels (pxPer: screen px per sky unit), so the streak
     reads the same at any zoom. Returns a function that lands it at once. */
  function shootingStar(svg, iso, pxPer, onLand) {
    const star = svg.querySelector('.sk-star[data-iso="' + iso + '"]');
    if (!star) { onLand(); return null; }
    const parts = svg.querySelectorAll('[data-iso="' + iso + '"]'), k = 1 / pxPer, f2 = (v) => v.toFixed(2);
    const reach = (document.documentElement.clientWidth / 2 + 70) * k;
    const sx = +star.getAttribute('cx'), sy = +star.getAttribute('cy'), ax = sx - reach, ay = sy - reach * 0.5, NS = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'mo-meteor');
    g.innerHTML = '<path class="mo-tail" stroke="url(#sk-tail)" style="stroke-width:' + f2(3.4 * k) + '"/><circle class="mo-glow" r="' + f2(30 * k) + '" fill="url(#sk-hw)"/><circle class="mo-glow" r="' + f2(12 * k) + '" fill="url(#sk-hw)"/><circle class="mo-head" r="' + f2(3.2 * k) + '"/>';
    svg.appendChild(g);
    const tail = g.querySelector('.mo-tail'), heads = g.querySelectorAll('circle'), D = 1150, t0 = performance.now();
    const ease = (p) => p * p * (1.6 - 0.6 * p);   // falling: gathering pace, settling at the end
    const at = (p) => [ax + (sx - ax) * p, ay + (sy - ay) * p];
    let raf = 0, landed = false;
    const land = (quiet) => {
      if (landed) return;
      landed = true;
      cancelAnimationFrame(raf);
      g.remove();
      parts.forEach((n) => n.classList.add('mo-landed'));
      if (quiet) return;
      const flare = document.createElementNS(NS, 'g');
      flare.setAttribute('class', 'mo-flare');
      flare.innerHTML = '<circle cx="' + sx + '" cy="' + sy + '" r="' + f2(70 * k) + '" fill="url(#sk-hw)"/><circle class="mo-ring" cx="' + sx + '" cy="' + sy + '" r="' + f2(26 * k) + '" style="stroke-width:' + f2(1.4 * k) + '"/>' +
        '<path class="mo-cross" style="stroke-width:' + f2(1.2 * k) + '" d="M' + f2(sx - 42 * k) + ' ' + sy + 'H' + f2(sx + 42 * k) + 'M' + sx + ' ' + f2(sy - 42 * k) + 'V' + f2(sy + 42 * k) + '"/>';
      svg.appendChild(flare);
      setTimeout(() => flare.remove(), 1400);
      onLand();
    };
    const step = (now) => {
      if (!svg.isConnected) return;
      const p = Math.max(0, Math.min(1, (now - t0) / D)), q = ease(p), [hx, hy] = at(q), [tx, ty] = at(Math.max(0, q - 0.42));
      tail.setAttribute('d', 'M' + f2(tx) + ' ' + f2(ty) + ' L' + f2(hx) + ' ' + f2(hy));
      heads.forEach((c) => { c.setAttribute('cx', f2(hx)); c.setAttribute('cy', f2(hy)); });
      if (p < 1) raf = requestAnimationFrame(step);
      else land(false);
    };
    raf = requestAnimationFrame(step);
    return land;
  }
  function showMomentPill(what, from) {
    hideMomentPill();
    momentPill = el('<div class="mo-back" role="status"><span class="mo-what">' + esc(what) + '</span><button type="button">‹ Back to Today</button></div>');
    momentPill.querySelector('button').addEventListener('click', () => {
      hideMomentPill();
      state.view = 'today'; state.dateISO = from.dateISO;
      render();
      window.scrollTo(0, from.y);
    });
    document.body.appendChild(momentPill);
    clearTimeout(momentPillTimer);
    momentPillTimer = setTimeout(hideMomentPill, 12000);
  }
  function hideMomentPill() {
    clearTimeout(momentPillTimer);
    if (momentPill) { momentPill.remove(); momentPill = null; }
  }

  stravaReturn();
  render();
  if (openDetails.has('ref-strava') && state.view === 'ref') { const s = document.getElementById('ref-strava'); if (s) s.scrollIntoView({ block: 'start' }); }
  titleCard();
  /* This phone holds the only copy: ask the browser to keep it rather than
     clear it under storage pressure (granted silently where it is). */
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist(); }).catch(() => {}); } catch (e) { /* fine */ }
})();
