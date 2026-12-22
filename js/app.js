/* ==========================================================================
   Week OS — js/app.js
   Rendering + interaction only. All routine content comes from PLAN via
   DayBuilder; this file contains zero plan content.
   ========================================================================== */
(function () {
  'use strict';

  const APP_VERSION = '6.2';
  const DB = window.DayBuilder;

  /* The emblem's shape names the activity, so on the day, the clock and the
     week it needs no colour of its own: sessions one grey, the day's fixed
     life a quieter one (v6.2). Only the hour-by-hour strips, which have no
     room for emblems, keep the category hues. */
  const CAT_VAR = {
    run: 'var(--cat-run)', xt: 'var(--cat-gym)', gym: 'var(--cat-gym)',
    study: 'var(--cat-gym)', german: 'var(--cat-gym)', work: 'var(--cat-work)',
    meal: 'var(--cat-work)', free: 'var(--cat-work)', reading: 'var(--cat-gym)',
    routine: 'var(--cat-routine)',
  };
  const CAT_HUE = {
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

  /* ---- illness mode: rule 5, one tap instead of N ----
     Everything still to be done on those days that the body would pay for:
     what is ticked or logged stays, a session moved in goes too, and the race
     is never skipped by a rule for a week (v6.2). */
  function skipDays(fromIso, days, cats) {
    const put = [];
    for (let i = 0; i < days; i++) {
      const d = DB.addDays(fromIso, i), got = getDone(d), ran = (getRunLogEntry(d) || {}).sec > 0;
      standingBlocks(DB.buildDay(d)).forEach((b) => {
        if (!b.doable || cats.indexOf(b.cat) < 0 || got[b.id] || (b.cat === 'run' && (ran || d === PLAN.race.date))) return;
        setSkip(d, b.id, true);
        if (getOvr(d).skip[b.id]) put.push([d, b.id, b.cat]);
      });
    }
    return put;
  }

  /* ---- tiny html helpers ---- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  /* plan titles carry a flag or a plane for the calendar feed; on screen
     they are words (the app has no colour pictographs) */
  /* the plan shouts its headlines ("DRESS REHEARSAL"); a page says them */
  const soft = (t) => { const x = String(t).toLowerCase().replace(/\b(5k|pb|tt|mp)\b/g, (m) => m.toUpperCase()); return x.charAt(0).toUpperCase() + x.slice(1); };
  const noEmoji = (s) => String(s == null ? '' : s).replace(/[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/ {2,}/g, ' ').trim();
  /* "last 14–16 @ MP" is kilometres, and a range without its unit reads as
     kilometres 14 to 16; the time a title repeats stands beside it already */
  const plainTitle = (s) => noEmoji(s).replace(/(\d)(?= @ MP)/g, '$1 km').replace(/^(Lights out) \d\d:\d\d$/, '$1').replace(/[0-9A-Z][0-9A-Z'’-]*(?: [0-9A-Z][0-9A-Z'’-]*)*/g, (m) => /[A-Z]{4,}/.test(m) ? soft(m) : m);
  /* a separator stays with the word before it, so a wrapped title never
     opens its second line on a bare "·" or "—" (v4.96) */
  function glue(html) {
    return String(html).replace(/ ([·—]) /g, '\u00a0$1 ')
      .replace(/(\d) (min|km|s|h|bpm)\b/g, '$1\u00a0$2')      // 5×3 min, 22 km: a number keeps its unit
      .replace(/(\d[\d:]*–\d[\d:]*)(?![^<]*>)/g, '<span class="nb">$1</span>')   // 14–16, 4:55–4:58: a range holds together
      .replace(/\bUpper A\b/g, 'Upper\u00a0A').replace(/\b5k time trial\b/gi, (m) => m.replace(' ', '\u00a0'))
      .replace(/ @ /g, ' @\u00a0');                           // @ MP, @ threshold: the mark keeps its object
  }
  function tt(s) { return glue(esc(s)); }
  /* a line in the book's serif keeps its figures in the app's own numerals */
  const figs = (html) => String(html).replace(/\d{1,2}:\d{2}|\d+h[ \u00a0]\d+m/g, '<b class="sf">$&</b>');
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
      wkEl.innerHTML = 'Week ' + day.week + '<span>/30</span>';
    } else if (day.blockId === 'recovery') {
      wkEl.textContent = 'Recovery, week ' + day.week;
    } else {
      wkEl.textContent = 'Standing week';
    }
    const cd = DB.raceCountdown(iso);
    const cdEl = document.getElementById('hdr-count'), raced = vigilState();
    if (raced.run) {
      cdEl.innerHTML = '<b>DONE</b> ' + PLAN.race.date.slice(0, 4) + '<small>marathoner</small>';
    } else if (cd.past) {
      cdEl.innerHTML = '<b>' + esc(fmtShort(PLAN.race.date).toUpperCase()) + '</b><small>' + (raced.skipped ? 'not run' : 'not recorded') + '</small>';
    } else if (cd.days === 0) {
      cdEl.innerHTML = '<b>RACE DAY</b><small>gun ' + esc(PLAN.race.gun) + '</small>';
    } else if (cd.weeks === 0) {
      cdEl.innerHTML = '<b>' + cd.rem + ' DAY' + (cd.rem === 1 ? '' : 'S') + '</b><small>to the gun</small>';
    } else {
      cdEl.innerHTML = '<b>' + cd.weeks + 'w ' + cd.rem + 'd</b><small>to the gun</small>';
    }
    cdEl.setAttribute('aria-label', (raced.run ? 'Race run' : cd.past ? 'The race, ' + (raced.skipped ? 'not run' : 'not recorded') : cd.days === 0 ? 'Race day, gun ' + PLAN.race.gun : cd.days + (cd.days === 1 ? ' day' : ' days') + ' to the gun') + '. Open the countdown and the road');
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

    /* -- day header: the date in the sky, and one line of where it sits in
       the block (v6.0: the chips said the phase, the word "key" and the
       event three times over). The countdown lives in the top bar. */
    const ev = isToday && day.blockId === 'marathon' ? DB.nextKeyEvent(iso) : null;
    const weekBit = day.blockId === 'marathon' ? 'Week ' + day.week : day.blockId === 'recovery' ? 'Recovery, week ' + day.week : 'Standing week';
    const longLabel = day.label && day.label.length > 44;
    const firstNote = day.label ? String(day.label).split(' · ')[0] : '';
    const place = ev ? '<b class="ev' + (ev.days === 0 ? ' now' : '') + '">' + esc(soft(ev.label)) + (ev.days === 0 ? ' today' : ev.days === 1 ? ' tomorrow' : ' in\u00a0' + ev.days + '\u00a0days') + '</b>'
      : firstNote && !longLabel ? '<b>' + esc(/^[^a-z]*$/.test(firstNote) ? soft(firstNote) : firstNote) + '</b>' : '';
    const cut = day.row && day.row.cutback && !/^cutback/i.test(firstNote);
    const where = [isToday ? '' : '<span>' + weekBit + '</span>', cut || (day.row && day.row.cutback && ev) ? '<span>Cutback week</span>' : '', place].filter(Boolean).join('<i> · </i>');
    const light = day.run ? DB.runClass(day.run) : 'rest';
    const head = el(
      '<div class="day-head light-' + esc(light) + '"><div class="day-nav">' +
      '<button class="nav" data-d="-1" aria-label="Previous day">‹</button>' +
      '<h1>' + esc(fmtDate(iso)) + '</h1>' +
      '<button class="nav" data-d="1" aria-label="Next day">›</button></div>' +
      (where ? '<p class="sub">' + where + '</p>' : '') + '</div>'
    );
    head.querySelectorAll('.nav').forEach((btn) => btn.addEventListener('click', () => {
      state.dateISO = DB.addDays(iso, Number(btn.getAttribute('data-d')));
      state.expanded = null;
      render();
    }));
    view.appendChild(head);
    /* on another day the way back stands where Now would */
    if (!isToday) {
      const back = el('<button class="notday" aria-label="Viewing ' + esc(fmtDate(iso)) + '. Back to today">Back to today</button>');
      back.addEventListener('click', () => { state.dateISO = real; state.expanded = null; render(); });
      view.appendChild(back);
    }

    /* -- now / next (real today only) -- */
    if (isToday) view.appendChild(buildNowNext(day));
    if (longLabel) view.appendChild(el('<p class="day-label">' + esc(day.label) + '</p>'));
    const asked = isToday && yesterdayLine(iso);
    if (asked) view.appendChild(asked);

    /* -- run hero -- */
    /* a run skipped or moved away is one quiet row, not the day's hero; one
       moved in takes the place it leaves (v6.0) */
    const ownAway = !!(day.run && runAway(iso, day.run, done));
    const inRun = day.run && !ownAway ? null : movedInRun(iso);
    const movedRun = inRun && !runAway(iso, inRun, done) ? inRun : null;
    if (ownAway) view.appendChild(runAwayRow(iso, day.run));
    if (inRun && !movedRun) view.appendChild(runAwayRow(iso, inRun));
    /* The week sealed just now (v5.6): the moment a tick or a saved run
       completes the week, the wax seal is stamped onto the run card — once.
       The first render of a week only learns its state; it stamps nothing. */
    const sealAnchor = mondayOf(iso), sealedNow = weekSealed(sealAnchor);
    const stampNow = sealSeen[sealAnchor] === false && sealedNow;
    sealSeen[sealAnchor] = sealedNow;
    if ((day.run && !ownAway) || movedRun) {
      const hero = buildHero(movedRun ? { ...day, run: movedRun } : day, done, iso, just);
      if (stampNow) {
        hero.insertAdjacentHTML('beforeend', sealHTML(day.week).replace('<span class="seal"', '<span class="seal stamp"') +
          '<span class="sr" role="status">Week ' + day.week + ' sealed: every planned run happened.</span>');
      }
      view.appendChild(hero);
    } else if (!ownAway && !inRun) {
      const gym = leadGym(iso, day);
      if (gym) view.appendChild(buildGymDay(iso, gym, done));
      const restBlock = day.blocks.find((b) => /no run|rest/i.test(b.title));
      let nextRun = null;
      for (let offset = 1; offset <= 14 && !nextRun; offset++) {
        const nextDay = DB.buildDay(DB.addDays(iso, offset));
        if (nextDay.run) nextRun = nextDay;
      }
      const hung = day.blockId === 'recovery' ? DB.buildDay(PLAN.race.date).run : null, ran = hung && bankedLog(PLAN.race.date);
      const rest = el('<section class="resthero" aria-label="No run scheduled">' +
        (isMarathon(hung) && (ran || bankedDone(PLAN.race.date)[hung.id]) ? '<button class="rest-window" data-race="top" aria-label="The marathon">' + marathonGlassHTML(hung, { iso: PLAN.race.date, kmSec: raceSplits(PLAN.race.date), tall: true }) +
          '<span class="rw-line">' + (ran && ran.sec > 0 ? '<b>' + esc(recordTime(ran.sec)) + '</b> ' : '') + '<small>Marathon · ' + esc(fmtShort(PLAN.race.date)) + '</small>' + '</span></button>' : '') +
        '<div class="rest-kicker"><h2>' + (gym ? 'No run ' + (isToday ? 'today' : 'this day') : 'Rest day') + '</h2>' + restMoonHTML(iso) + '</div>' +
        (restBlock ? detailHTML(plainTitle(restBlock.title).replace(/ · /g, ', ') + (restBlock.detail ? ' · ' + restBlock.detail : ''), iso + '|rest', false) : '') +
        (nextRun && isToday && nowMin() >= 21 * 60 && nextRun.iso === DB.addDays(iso, 1) ? '' : nextRun ? '<button class="rest-next"><span><small>Next planned run · ' + esc(fmtShort(nextRun.iso)) + '</small>' +
          '<strong>' + tt(plainTitle(nextRun.run.title)) + '</strong></span><span class="rest-distance">' +
          nextRun.run.run.km + '<small>km ↗</small></span></button>' :
          '<p class="rest-note">Your other activities are below.</p>') + '</section>');
      const rw = rest.querySelector('.rest-window');
      if (rw) {
        rw.addEventListener('click', () => openRace('top', rw));
        rest.classList.add('hung');                          // the week's note follows the window, not the other way round
        const wn = view.querySelector(':scope > .day-label'); if (wn) rw.after(wn);
      }
      const rn = rest.querySelector('.rest-next');
      if (rn) rn.addEventListener('click', () => {
        state.dateISO = nextRun.iso; state.expanded = null; render();
      });
      const recap = window.RunProgress.debrief(runLogHistory(), iso, todayISO());
      if (recap && state.runLogEdit !== iso) {
        const result = el('<section class="hero has-recap unplanned-recap" aria-label="Logged run"></section>');
        const planned = el('<details class="recap-plan"><summary>View rest-day plan</summary></details>');
        planned.appendChild(rest);
        result.append(buildRunRecap(day, iso, recap), planned, buildRunLogger(day, iso, true));
        if (isToday) bandRecap(result, day, iso, recap.current);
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
        past: isToday && timed && em <= nowMin(), skipped: !!ovr.skip[m.id], current: isToday && timed && !ovr.skip[m.id] && nowMin() >= sm && nowMin() < em });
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
          (openDetails.has(iso + '|' + b.id) ? ' open' : '') + '><summary>' + tt(plainTitle(b.title)) + '</summary>' +
          '<div class="detail-body">' + esc(noEmoji(withZones(b.detail))) + '</div></details>' : tt(plainTitle(b.title))) + '</div></div>'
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
    const vineFresh = { first: true, arriving: viewArriving }, litSky = skySt && skySt.rise != null ? skySt : null;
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
    const OX = 14, ax = (y) => OX + 4.5 + 1.1 * Math.sin(y / 17 + 0.6);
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
    const grow = fresh.first && fresh.arriving;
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
      (rise ? '<path class="r" d="' + rays + '"/>' : '') + '<path class="d" d="M4.6 9 A3.4 3.4 0 0 1 11.4 9 Z"/><path class="h" d="M0 9.5 L16 9.5"/></svg>' +
      '<span>' + figs(esc(text + placeTime(place))) + '</span></div>';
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
  /* bring a thing to the top of the screen, clear of the sticky bar */
  function scrollUnderBar(node, gap) {
    const bar = document.querySelector('.topbar').getBoundingClientRect().height + (gap == null ? 12 : gap);
    window.scrollTo({ top: Math.max(0, node.getBoundingClientRect().top + window.scrollY - bar), behavior: 'instant' });
  }
  function detailHTML(text, key, quiet) {
    if (!text) return '';
    /* each clause opens on a capital, whatever stood before it (rendering only) */
    const parts = withZones(text).split(' · ').map((x) => x.charAt(0).toUpperCase() + x.slice(1));
    const preview = parts[0].length <= 110 && !quiet ? parts.shift() : '';
    if (!parts.length) return '<p class="operative">' + esc(preview) + '</p>';
    return '<details class="session-detail" data-disclosure="' + esc(key) + '"' +
      (openDetails.has(key) ? ' open' : '') + '><summary>' +
      (preview ? '<span>' + tt(preview) + '</span>' : '') +
      '<small>' + (preview ? 'Details' : 'Session details') + '</small></summary>' +
      '<div class="detail-body">' + parts.map(p => '<p>' + esc(p) + '</p>').join('') + '</div></details>';
  }

  const nnKm = (k) => String(Math.round(k * 10) / 10);
  /* a title that already names its distance ("Long 22", "~21 km") is not
     given it again (v5.9.4) */
  const namesKm = (b) => new RegExp('\\b' + b.run.km + '\\b').test(b.title) || /\d\s*km\b/.test(b.title);
  /* The day as it stands (v6.0): its blocks less whatever was skipped or
     moved away, plus whatever was moved in at the hours it kept. */
  function standingBlocks(day) {
    const o = getOvr(day.iso);
    const inn = getMoveIn(day.iso).filter((m) => m.start && m.end && !o.skip[m.id]).map((m) => ({ id: m.id, title: m.title, cat: m.cat, run: m.run || null, moved: m,
      start: m.start, end: m.end, startMin: DB.parseHM(m.start), endMin: DB.parseHM(m.end), doable: true }));
    const own = day.blocks.filter((b) => !o.skip[b.id] && !o.moved[b.id]);
    return inn.length ? own.concat(inn).sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin) : own;
  }
  /* the run a date really has: its own unless skipped or moved away, else one moved in */
  function standingRun(iso, day) {
    const d = day || DB.buildDay(iso), o = getOvr(iso), own = d.run && !o.skip[d.run.id] && !o.moved[d.run.id] ? d.run : null;
    const inn = own ? null : movedInRun(iso);
    return own || (inn && !o.skip[inn.id] ? inn : null);
  }
  /* A day whose work is the gym (Mondays): the session leads, as a run does
     on its day (v6.0) — the oak it adds to behind it, each lift with the
     weight it was last done at, and one way in. */
  function leadGym(iso, day) {
    const o = getOvr(iso);
    if (day.run || movedInRun(iso)) return null;
    return day.blocks.find((b) => b.cat === 'gym' && b.doable && b.plan && !o.skip[b.id] && !o.moved[b.id]) || null;
  }
  function buildGymDay(iso, b, done) {
    const real = todayISO(), day = DB.dayIndex(iso), isDone = !!done[b.id], full = plainTitle(b.title).replace(/^Gym\s*[—-]\s*/, ''),
      aside = (full.match(/\s*\(([^)]*)\)\s*$/) || [])[1] || '', name = full.replace(/\s*\([^)]*\)\s*$/, '');
    const plan = dosedPlan(iso, b).filter((p) => !p.off), show = plan.length > 6 ? plan.slice(0, 5) : plan;
    const rows = show.map((p) => {
      const w = lastWeight(exKey(p.ex), day, iso);
      return '<li><span>' + esc(p.ex) + '</span><small>' + esc(String(p.sets)) + '</small>' + (w ? '<b>' + String(w.kg) + '<i>kg</i></b>' : bodyweightLift(p.ex) ? '<b class="bw">bodyweight</b>' : '<b class="bw">–</b>') + '</li>';
    }).join('') + (plan.length > show.length ? '<li class="gd-more">and ' + (plan.length - show.length) + ' more</li>' : '');
    const since = (PLAN.strength || {}).since, sj = since && real >= since ? DB.strengthJourney({ done: bankedDone, ovr: getOvr, moveIn: getMoveIn, lifts: () => [] }, real) : null;
    const card = el('<section class="hero gymday' + (isDone ? ' done' : '') + '" aria-label="The gym session">' +
      (sj && sj.banked ? '<div class="gd-oak" aria-hidden="true">' + ringsSVG(sj, real) + '</div>' : '') +
      '<div class="h-tag"><span class="h-mark">' + emblemSVG(emblemKind(b)) + '<span class="h-tagtxt">' + (iso === real ? 'TODAY’S SESSION' : 'THE GYM') + '</span></span>' +
      '<span class="h-state">' + (isDone ? 'Banked · ' : '') + b.start + '–' + b.end + (aside ? ' · ' + esc(aside.charAt(0).toUpperCase() + aside.slice(1)) : '') + '</span></div>' +
      '<h2 class="gd-name">' + tt(name) + '</h2><ul class="gd-lifts">' + rows + '</ul>' +
      '<button class="gd-go" data-focus-id="' + esc(b.id) + '">' + (isDone || iso !== real ? 'Open the session' : 'Start') + '<span aria-hidden="true">↗</span></button></section>');
    card.querySelector('.gd-go').addEventListener('click', (e) => openSessionFocus(b, iso, e.currentTarget, day));
    return card;
  }

  /* What is on now and what comes next: never a session that was skipped or
     moved away, and next is never one already done. One answer for the card
     and for the minute tick, which redraws the day when the key changes. A
     session moved in sits over the quiet hours it was given. */
  /* the marathon's finish is its pace's, not the end of the hours kept for it */
  const blockEnd = (b) => (isMarathon(b) ? Math.min(b.endMin, b.startMin + Math.round(DB.parsePace(raceNow().pace) * 42.195 / 60)) : b.endMin);
  const GEL_HOLD = 5;                                       // a gel due is still the one to take for five minutes
  const gelWhen = (at, nMin) => (at <= nMin ? 'now' : fmtIn(at - nMin));
  function nextGel(b, nMin) {
    const g = b && b.run && b.run.gelsAt, k = g ? g.findIndex((m) => b.startMin + m + GEL_HOLD > nMin) : -1;
    return k < 0 ? null : { k, n: g.length, at: b.startMin + g[k], t: DB.fmtHM((b.startMin + g[k]) % 1440) };
  }
  function nowAndNext(day, nMin) {
    const done = getDone(day.iso), list = standingBlocks(day);
    const on = list.filter((b) => nMin >= b.startMin && nMin < b.endMin);
    const cur = on.find((b) => b.doable) || on[0], next = list.filter((b) => b.startMin > nMin && !done[b.id]).slice(0, 2);
    return { cur, next, key: day.iso + '|' + (cur ? cur.id : '-') + '|' + (next[0] ? next[0].id : '-') +
      (nextGel(cur, nMin) ? '|gel' + nextGel(cur, nMin).k : '') + (day.run && nMin > day.run.endMin + MISSED_GRACE_MIN ? '|late' : '') + (nMin >= EAT_ASK_MIN ? '|eat' : '') + skyKey(day.iso, nMin) };
  }
  function buildNowNext(day) {
    const nMin = nowMin();
    const { cur, next, key } = nowAndNext(day, nMin);
    nowKey = key;
    const sky = skyNow(day.iso, nMin).light;
    let html = '<section class="nownext sky-' + sky + '" aria-label="Now and next">' + '<div class="nn-current">' +
      '<div class="nn-clock"><span>NOW</span><time class="live-clock">' + DB.fmtHM(nMin) + '</time></div><div class="nn-main">';
    if (cur) {
      const end = blockEnd(cur), pct = Math.min(100, Math.round(((nMin - cur.startMin) / (end - cur.startMin)) * 100));
      html += '<div class="nn-title"><span class="nn-emb" style="color:' + emblemTone(cur) + '">' + emblemSVG(emblemKind(cur)) + '</span>' + tt(plainTitle(cur.title)) + '</div>' +
        '<div class="nn-time">' + cur.start + '–' + DB.fmtHM(end % 1440) + (cur.run && !namesKm(cur) ? ' · ' + nnKm(cur.run.km) + '\u00a0km' : '') +
        ' · <span class="nn-left">' + (end > nMin ? fmtLeft(end - nMin) : 'about now') + '</span>' +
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
        html += '<div class="nn-title">Free</div><div class="nn-time">' + (next[0] ? 'Until ' + next[0].start : 'Nothing else today') + '</div></div>' +
          '<button class="nn-jump" aria-label="Go to current time">↓</button></div>' +
          '<div class="nn-bar" aria-hidden="true"><i style="width:0%"></i></div>';
      }
    }
    /* under way on a run that carries gels, next is the next gel: the finish
       is three hours off, and the block after it can wait (v6.2) */
    const gel = nextGel(cur, nMin);
    if (gel) {
      html += '<div class="nn-next nn-gel"><span class="nn-label">NEXT</span><span class="t">' + gel.t + '</span><span>Gel ' + roman(gel.k + 1) + ' of ' + gel.n +
        ' <span class="nn-in">' + gelWhen(gel.at, nMin) + '</span></span></div>';
    } else if (next.length) {
      html += '<div class="nn-next"><span class="nn-label">NEXT</span><span class="t">' + next[0].start + '</span><span>' +
        '<span class="nn-nemb" style="color:' + emblemTone(next[0]) + '">' + emblemSVG(emblemKind(next[0])) + '</span>' + tt(plainTitle(next[0].title)) +
        (next[0].run && !namesKm(next[0]) ? ' <span class="nn-km">· ' + nnKm(next[0].run.km) + '\u00a0km</span>' : '') +
        ' <span class="nn-in">' + fmtIn(next[0].startMin - nMin) + '</span></span></div>';
    } else if (!(day.blocks.length && nMin >= day.blocks[day.blocks.length - 1].endMin)) {
      html += '<div class="nn-next"><span class="nn-label">NEXT</span><span>Nothing else scheduled today.</span></div>';
    }
    /* what the day still has unticked, asked once it is nearly over (v6.2) */
    if (nMin >= 21 * 60) {
      const got = getDone(day.iso), left = standingBlocks(day).filter((b) => b.doable && b.cat !== 'run' && b.endMin <= nMin && !got[b.id]);
      if (left.length) html += '<button class="nn-undone" data-bid="' + esc(left[0].id) + '"><span>Not ticked</span><b>' + left.map((b) => esc(plainTitle(b.title).split(/ +[—·(]/)[0])).join(', ') + '</b><i aria-hidden="true">↓</i></button>';
    }
    /* evening onwards, look ahead — lay the kit out tonight */
    if (!next.length || nMin >= 21 * 60) {
      const tmr = { run: standingRun(DB.addDays(day.iso, 1)) };
      const line = tmr.run
        ? tmr.run.start + ' · ' + plainTitle(tmr.run.title) + (namesKm(tmr.run) ? '' : ' — ' +
          (tmr.run.run.km === Math.round(tmr.run.run.km) ? tmr.run.run.km : tmr.run.run.km.toFixed(1)) + '\u00a0km') +
          ' · ' + tmr.run.run.shoe
        : (() => { const g = standingBlocks(DB.buildDay(DB.addDays(day.iso, 1))).find((b) => b.cat === 'gym' || b.cat === 'xt'); return g ? g.start + ' · ' + plainTitle(g.title).replace(/^Gym — /, '') + ', no run' : 'No run, nothing to train'; })();
      html += '<div class="nn-tmrw"><span class="t">TOMORROW</span><span>' + esc(line) + '</span></div>';
    }
    const rail = el(html + '</section>');
    const un = rail.querySelector('.nn-undone');
    if (un) un.addEventListener('click', () => { const c = document.querySelector('.tl [data-bid="' + CSS.escape(un.dataset.bid) + '"]'); if (c) scrollUnderBar(c, 16); });
    rail.querySelector('.nn-jump').addEventListener('click', () => {
      /* the block you are in, whole; NOW stands after it (v6.0) */
      const target = document.querySelector('.tl > .current') || document.querySelector('.tl-now');
      if (target) scrollUnderBar(target, 16);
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
  const draftKey = (iso) => 'draft-' + iso;
  function readDraft(iso) {
    const d = readJSON(draftKey(iso), null);
    if (!d || typeof d !== 'object' || !(d.km > 0 || d.sec > 0)) return null;
    return Object.assign(d, { preview: null, stravaRuns: null, stravaBusy: false, error: '', kept: true, note: 'Picked up where you left it. Not saved yet.' });
  }
  function writeDraft(iso, d) { try { localStorage.setItem(draftKey(iso), JSON.stringify(Object.assign({}, d, { preview: null, stravaRuns: null, stravaBusy: false }))); } catch (e) { /* the form still holds it */ } }
  function dropDraft(iso) { try { localStorage.removeItem(draftKey(iso)); } catch (e) { /* nothing kept */ } }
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
      (day.run ? tt(/marathon/i.test(day.run.title) && DB.runClass(day.run) === 'race' ? 'Marathon' : plainTitle(day.run.title)) : 'Unplanned run') + '</h2><span>RUN ' + String(report.runCount).padStart(2, '0') + '</span></div>' +
      '<div class="recap-distance"><strong>' + fmt(r.km) + '</strong><span>km</span></div>' +
      (r.estimatedKm ? '<p class="recap-subtitle">Distance from the plan</p>' : '') +
      '<div class="recap-metrics"><div><span>TIME</span><b>' + recordTime(r.sec) + '</b></div><div><span>PACE / KM</span><b>' + pace + '</b></div><div><span>AVG HR</span><b>' + hrLabel(r.hr) + '</b></div></div>' + zoneGapHTML(day.run, r.hr) +
      /* the session's window, lit now that it is done — flooding in on the save itself (v5.1) */
      (isMarathon(day.run) ? '<figure class="sess-shape mw-fig"><div class="sg">' + bandGlassHTML(day.run, 42.2, { iso, lighting: lit }) + '</div></figure>' : day.run ? sessionShapeHTML(day.run, day.run.run.km, true, { lit: true, lighting: lit, iso: day.iso }) : '') +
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


  /* What a save should ask about first: any pace outside 2:30–12:00/km, as
     a plain question built from the numbers themselves (v6.0). */
  function oddPaces(d, mpDay) {
    const odd = (p) => p != null && (p < 150 || p > 720), out = [];
    if (d.sec > 0 && d.km > 0 && odd(d.sec / d.km)) out.push(loggedDistance(d.km) + '\u00a0km in ' + recordTime(d.sec) + '?');
    if (mpDay && odd(d.mpPaceSec)) out.push('Marathon-pace segment at ' + recordTime(d.mpPaceSec) + '/km?');
    if (!mpDay && odd(d.halfPaceSec)) out.push('First half at ' + recordTime(d.halfPaceSec) + '/km?');
    return out;
  }
  function buildRunLogger(day, iso, hasRecap) {
    const plannedKm = day.run ? day.run.run.km : 0;
    const saved = getRunLogEntry(iso);
    const editing = state.runLogEdit === iso && state.runLogDraft;
    const wrap = el('<section class="runlogger" aria-label="Run log"></section>');
    if (!editing) {
      if (iso > todayISO() || (isMarathon(day.run) && iso === todayISO() && nowMin() < day.run.startMin && !saved)) return wrap;   // nothing to log before the gun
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
        logHTML += hasRecap ? '<details class="recap-method recap-readback" data-more="' + esc(line.split(' · ').filter((x) => !/quicker|slower|^[+-]?\d+ bpm vs/.test(x) || /band/.test(x)).join(' · ')) + '"><summary>Against the plan</summary><p>' + esc(line) + '</p></details>' : '<div class="h-verdict' + (v.best ? ' best' : '') + '">' +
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
        const sec = e.sec || null, guess = !sec && km && estimate ? Math.round(km * estimate.paceSec) : null;
        const kept = readDraft(iso);
        state.runLogEdit = iso;
        state.runLogDraft = kept || {
          /* the plan's guess is shown grey, as a hint: only a time that was
             typed or imported can be saved (v6.2) */
          hint: guess ? { sec: guess, paceSec: guess / km } : null,
          km, sec, paceSec: sec && km ? sec / km : null, hr: e.hr || null,
          temp: e.temp == null ? null : e.temp, gels: e.gels == null ? null : e.gels,
          halfPaceSec: e.halfPaceSec || null, hr2: e.hr2 || null,
          cls: e.cls || (day.run ? DB.runClass(day.run) : 'unclassified'), stream: e.stream || null, x: e.x === true,
          streamOf: e.stream ? (e.stream.of || { km, sec }) : null,
          mpKm: e.mpKm || (day.run ? DB.mpSegmentKm(day.run.title) : null), mpPaceSec: e.mpPaceSec || null, mpHr: e.mpHr || null,
          paste: '', preview: null, note: saved ? 'Saved values. Change only what needs correcting.' :
            plannedKm ? 'The distance is the plan’s. Enter your time.' : 'Enter actual distance and time. HR and conditions are optional.',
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
      '<input data-log-field="' + key + '"' + (/sec$/i.test(key) ? ' data-clock="' + (key === 'sec' ? 6 : 4) + '" autocomplete="off"' : '') + ' aria-label="' + label + '" inputmode="' + inputmode + '" value="' + esc(value == null ? '' : value) + '" placeholder="' + esc((d.hint && d.hint[key] && clock(d.hint[key])) || '—') + '">' +
      '<small>' + unit + '</small>' + (step ? '<button type="button" data-log-step="' + key + '" data-dir="1" aria-label="Increase ' + label + '">+</button>' : '') + '</span></label>';
    const clock = n => n ? recordTime(n) : '';
    const has = (v) => v != null && v !== '' && v !== 0;
    const fuelled = !!(day.run && day.run.run.gelsAt && day.run.run.gelsAt.length), longish = (c) => fuelled || c === 'long' || c === 'race';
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
      '<p class="log-note" role="status">' + esc(d.note) + '</p>' + (d.kept ? '<button type="button" class="log-fresh">Start again</button>' : '') + svHTML +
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
      field('sec', d.stream && d.stream.source !== 'Strava' ? 'Track time' : 'Moving time', clock(d.sec), 'numeric', 'h:mm:ss', false) +
      field('paceSec', 'Pace', clock(d.paceSec), 'numeric', '/km', true) +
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
        field('mpPaceSec', 'MP pace', clock(d.mpPaceSec), 'numeric', '/km', true) +
        field('mpHr', 'MP average HR', d.mpHr, 'numeric', 'bpm', true) :
      '<div class="log-when-long" data-long-only' + (d.cls === 'long' || has(d.halfPaceSec) || has(d.hr2) ? '' : ' hidden') + '>' +
      '<p class="log-note">For a decoupling estimate, enter measured first-half pace and second-half HR. Leave blank if unavailable.</p>' +
      (d.stream ? '<p class="log-note">Half-run analysis uses the imported track when coverage permits. Gaps leave it unavailable.</p>' :
      field('halfPaceSec', 'First-half pace', clock(d.halfPaceSec), 'numeric', '/km', true) +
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
      const n = raw === '' ? null : /sec/i.test(key) ? window.RunImport.clock(raw) : Number(raw.replace(',', '.'));
      if (raw && (n == null || !Number.isFinite(n) || (key !== 'temp' && n <= 0 && key !== 'gels') || (key === 'gels' && (n < 0 || !Number.isInteger(n))))) {
        input.setCustomValidity('Check this value.');
        d.error = 'Check ' + input.getAttribute('aria-label').toLowerCase() + (/sec$/i.test(key) ? ': ' + (key === 'sec' ? 'hours, minutes and seconds, as 54:12 or 1:30:12.' : 'minutes and seconds, as 5:47.') : '.');
        return false;
      }
      input.setCustomValidity('');
      setField(key, n); return true;
    };
    /* the colons go in as the digits are typed: the number pad has none (v6.0).
       A paste is left as it came and read whole when the field is left. */
    wrap.querySelectorAll('[data-clock]').forEach(input => {
      let was = input.value;
      input.addEventListener('input', (ev) => {
        const kind = ev.inputType || '';
        if (kind && !ev.isComposing && !/paste|drop|replacement|undo|redo/i.test(kind)) {
          const t = window.RunImport.typeClock(was, input.value, input.selectionStart, /^delete/.test(kind) ? (/Forward/.test(kind) ? 'fwd' : 'back') : '', +input.dataset.clock);
          if (t.value !== input.value) { input.value = t.value; input.setSelectionRange(t.caret, t.caret); }
        }
        was = input.value;
      });
    });
    /* a filled field is replaced by typing, not typed into the middle of */
    wrap.querySelectorAll('[data-log-field]').forEach(input => {
      let fresh = false;
      const all = () => input.setSelectionRange(0, input.value.length);
      input.addEventListener('focus', () => { fresh = true; all(); });
      input.addEventListener('click', () => { if (fresh) all(); fresh = false; });   // the tap's own caret comes after the focus
      input.addEventListener('input', () => { fresh = false; });
    });
    wrap.querySelectorAll('[data-log-field]').forEach(input => input.addEventListener('change', () => {
      remember(); if (readField(input)) {
        if (input.dataset.clock) input.value = clock(d[input.dataset.logField]);   // read back as it was understood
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
        : key === 'paceSec' && d.hint ? Math.round(d.hint.paceSec)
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
    /* what has been typed outlives the form: ✕, a trip to Reference or iOS
       closing the app leaves it, and Log run picks it up (v6.2) */
    const keep = () => { if (state.runLogDraft === d && d.touched) writeDraft(iso, d); };
    wrap.addEventListener('change', () => { d.touched = true; keep(); });
    wrap.addEventListener('click', (e) => { if (e.target.closest('[data-log-step], .log-use')) { d.touched = true; keep(); } });
    if (d.touched) keep();
    const fresh = wrap.querySelector('.log-fresh');
    if (fresh) fresh.addEventListener('click', () => {
      dropDraft(iso); state.runLogEdit = null; state.runLogDraft = null; render();
      const again = document.querySelector('.runlogger button.h-log'); if (again) again.click();
    });
    wrap.querySelector('.rl-x').addEventListener('click', () => { state.runLogEdit = null; state.runLogDraft = null; backToRun(); });
    wrap.querySelector('.rl-save').addEventListener('click', () => {
      if (wrap.querySelector('input:invalid') || d.error || !(d.km > 0 && d.km <= 1000 && d.sec > 0 && d.sec <= 604800) ||
          (d.hr != null && (d.hr < 1 || d.hr > 300)) || (d.temp != null && (d.temp < -60 || d.temp > 65)) ||
          (d.mpHr != null && (d.mpHr < 1 || d.mpHr > 300)) || (d.mpPaceSec != null && (d.mpPaceSec < 120 || d.mpPaceSec > 900)) ||
          (d.mpKm != null && d.mpPaceSec != null && !(d.mpKm > 0 && d.mpKm < d.km))) {
        wrap.querySelector('.log-error').textContent = d.error || (d.km > 0 && !d.sec ? 'Enter the time you ran.' : 'Enter a valid distance and moving time; check HR and temperature if supplied.');
        if (d.km > 0 && !d.sec && !d.error) wrap.querySelector('[data-log-field="sec"]').focus();
        return;
      }
      /* a pace no run is run at is asked about once, in place: 54 seconds for
         9 km is a slip of the thumb far more often than a record (v6.0) */
      const odd = oddPaces(d, isMpDay), sig = odd.join('|');
      if (odd.length && !(d.oddAsked === sig && Date.now() - d.oddAt > 600)) {
        if (d.oddAsked !== sig) { d.oddAsked = sig; d.oddAt = Date.now(); }
        wrap.querySelector('.log-error').innerHTML = odd.map((q) => '<b>' + esc(q) + '</b>').join('') + 'If that is right, press Save again.';
        return;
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
      dropDraft(iso);
      state.runLogEdit = null; state.runLogDraft = null;
      recapOpen.add(iso);                                    // the recap stays open for this sitting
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
      dropDraft(iso);
      state.runLogEdit = null; state.runLogDraft = null; backToRun();
    });
    return wrap;
  }

  /* Session focus is a view of the authored block, never a workout tracker.
     The native dialog traps focus; its controls reuse existing storage keys. */
  let focusedSession = null;
  function focusWindow(b, iso, today, minute) {
    if (iso !== today) return iso < today ? 'Scheduled window ended' : 'Scheduled for ' + fmtShort(iso);
    if (minute < b.startMin) return 'Starts ' + fmtIn(b.startMin - minute);
    if (minute >= b.endMin) return 'Scheduled window ended';
    return fmtLeft(b.endMin - minute);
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
    dialog.querySelector('.focus-clock').textContent = block.run ? runClock(block, iso) : focusWindow(block, iso, todayISO(), nowMin());
    if (block.run) { refreshRunWindow(dialog, block, iso); focusedSession.repaint(); }          // the gun opens the button
  }
  /* ---- a run in Focus: the window ----
     Read in the minutes before the run and glanced at during it. The session
     is one big stained-glass window, a pane a kilometre where the plan counts
     kilometres, as tall as the running is hard; a candle stands on the ledge
     at each gel's own place along it, its clock time beneath. During the run's
     hours the glass lights to where the plan's own paces put you, and each gel
     that has come round lights its candle. It goes by the scheduled clock: the
     app cannot see the run. */
  const FW = 346, FW_H = 112, FW_TALL = 160, FW_LEDGE = 41;
  const runClock = (b, iso) => { const t = todayISO(), n = nowMin(), L = DAY_NAMES[DB.dayIndex(iso)] + ' ' + fmtShort(iso);
    return L + (iso !== t || n >= b.endMin ? '' : n < b.startMin ? ' · ' + fmtIn(b.startMin - n) : ' · ' + fmtLeft(b.endMin - n)); };
  function runWindow(block, iso) {
    const km = block.run.km, cls = DB.runClass(block), mp = DB.mpShape(block.title, km), step = mp ? mpPaceFor(iso) : null;
    const sh = sessionSegs(block, km, step ? step.pace : '') ||
      { segs: [{ k: cls === 'race' ? 'race' : cls === 'long' ? 'long' : cls === 'quality' ? 'hard' : cls === 'recovery' ? 'easy low' : 'easy', u: km }], unit: 'km', cap: '' };
    /* minutes into the run -> how far along the window: marathon pace against
       the easy band as the plan has them, stretched to the run's own hours */
    const band = (String((DB.easyBand(DB.weekNumber(iso) || 1) || {}).band).match(/\d+:\d{2}/g) || ['6:20']).map(DB.parsePace);
    const easy = band.reduce((x, y) => x + y, 0) / band.length;
    /* the marathon is run to its pace, not to the hours kept clear for it */
    const U = sh.segs.reduce((n, g) => n + (g.u || 0), 0), dur = isMarathon(block) ? DB.parsePace(raceNow().pace) * km / 60 : block.endMin - block.startMin;
    const raw = (g) => (/mp/.test(g.k) && step && step.sec ? step.sec : /race/.test(g.k) ? (dur * 60) / km : easy) / 60;
    const fit = dur / sh.segs.reduce((n, g) => n + (g.u || 0) * raw(g), 0), pace = (g) => raw(g) * fit;
    const at = (min) => {
      if (sh.unit === 'min') return Math.max(0, Math.min(1, min / U));
      let left = min, done = 0;
      for (const g of sh.segs) { const need = g.u * pace(g); if (left <= need) return (done + left / pace(g)) / U; left -= need; done += g.u; }
      return 1;
    };
    const gels = (block.run.gelsAt || []).map((m, k) => ({ m, k, f: at(m), t: DB.fmtHM((block.startMin + m) % 1440) }));
    return { sh, at, gels, U };
  }
  function votiveSVG(x, base, k) {
    const f = (v) => v.toFixed(2), w = 8.4, h = 19, top = base - h, e = 1.7, L = x - w / 2, R = x + w / 2;
    return '<g class="fv" data-k="' + k + '" style="--k:' + k + '">' +
      '<circle class="fv-halo" cx="' + f(x) + '" cy="' + f(top - 7) + '" r="15"/>' +
      '<path class="fv-dish" d="M' + f(L - 4.4) + ' ' + f(base - 1.2) + ' A' + f(w / 2 + 4.4) + ' 2.5 0 0 0 ' + f(R + 4.4) + ' ' + f(base - 1.2) + ' L' + f(R + 2.6) + ' ' + f(base + 2.2) + ' A' + f(w / 2 + 2.6) + ' 2 0 0 1 ' + f(L - 2.6) + ' ' + f(base + 2.2) + ' Z"/>' +
      '<ellipse class="fv-well" cx="' + f(x) + '" cy="' + f(base - 1.2) + '" rx="' + f(w / 2 + 4.4) + '" ry="2.1"/>' +
      '<path class="fv-wax" d="M' + f(L) + ' ' + f(top) + ' V' + f(base - 1) + ' A' + f(w / 2) + ' ' + e + ' 0 0 0 ' + f(R) + ' ' + f(base - 1) + ' V' + f(top) + ' Z"/>' +
      '<ellipse class="fv-top" cx="' + f(x) + '" cy="' + f(top) + '" rx="' + f(w / 2) + '" ry="' + e + '"/>' +
      '<path class="fv-drip" d="M' + f(R - .1) + ' ' + f(top) + ' V' + f(top + 5.4) + ' Q' + f(R - .9) + ' ' + f(top + 7.4) + ' ' + f(R - 1.8) + ' ' + f(top + 5) + ' V' + f(top + 1) + ' Z"/>' +
      '<path class="fv-wick" d="M' + f(x) + ' ' + f(top) + ' q.5 -1.4 .2 -3"/>' +
      '<g class="fv-flame"><path class="fv-fire" d="M' + f(x + .2) + ' ' + f(top - 14.4) + ' C' + f(x + 1.7) + ' ' + f(top - 10.6) + ' ' + f(x + 3.3) + ' ' + f(top - 7.8) + ' ' + f(x + 2.8) + ' ' + f(top - 4.8) +
        ' C' + f(x + 2.3) + ' ' + f(top - 1.9) + ' ' + f(x - 1.9) + ' ' + f(top - 1.9) + ' ' + f(x - 2.4) + ' ' + f(top - 4.8) + ' C' + f(x - 2.9) + ' ' + f(top - 7.8) + ' ' + f(x - 1.3) + ' ' + f(top - 10.6) + ' ' + f(x + .2) + ' ' + f(top - 14.4) + ' Z"/>' +
        '<path class="fv-core" d="M' + f(x + .2) + ' ' + f(top - 8.6) + ' C' + f(x + 1.7) + ' ' + f(top - 6.2) + ' ' + f(x + 1.6) + ' ' + f(top - 3.2) + ' ' + f(x + .2) + ' ' + f(top - 2.9) + ' C' + f(x - 1.2) + ' ' + f(top - 3.2) + ' ' + f(x - 1.3) + ' ' + f(top - 6.2) + ' ' + f(x + .2) + ' ' + f(top - 8.6) + ' Z"/></g></g>';
  }
  function runWindowHTML(block, iso) {
    const w = runWindow(block, iso), f = (v) => v.toFixed(2);
    /* how hard, as height: recovery low, easy, long, then marathon pace,
       threshold and the race to the full height of the window */
    const LEVEL = { 'easy low': .54, easy: .6, long: .72, 'mp soft': .88, mp: 1, hard: 1, race: 1 };
    const GAP = 1.6, JOG = 10, B = w.gels.length ? FW_H : FW_TALL, jogs = w.sh.segs.filter((g) => g.k === 'jog').length;
    const px = (FW - jogs * JOG) / w.U;
    const per = w.sh.unit === 'km' ? px < 10 ? .5 : Math.max(1, Math.round(px / 17)) : 0;     // panes to a kilometre (the marathon's hold two)
    /* the drawing starts where the tallest pane does: an easy run's window is
       a low one, not a tall one standing half empty */
    const TOP = B - (B - 2) * Math.max(...w.sh.segs.map((g) => LEVEL[g.k] || 0)) - 2;
    let x = 0, u = 0, k = 0, body = '', marks = [];
    w.sh.segs.forEach((g) => {
      if (g.k === 'jog') { body += '<circle class="fw-jog" cx="' + f(x + JOG / 2) + '" cy="' + f(B - 6) + '" r="1.8"/>'; x += JOG; return; }
      const n = Math.max(1, Math.round(per ? g.u * per : g.u * px / 12)), wide = g.u * px, pw = wide / n, top = B - (B - 2) * LEVEL[g.k];
      marks.push({ u0: u, u1: u + g.u, x0: x, x1: x + wide });
      for (let j = 0; j < n; j++) {
        const L = x + j * pw + GAP / 2, R = x + (j + 1) * pw - GAP / 2, W = R - L, s = top + .866 * W;
        const d = 'M' + f(L) + ' ' + B + ' V' + f(s) + ' A' + f(W) + ' ' + f(W) + ' 0 0 1 ' + f(L + W / 2) + ' ' + f(top) + ' A' + f(W) + ' ' + f(W) + ' 0 0 1 ' + f(R) + ' ' + f(s) + ' V' + B + ' Z';
        body += '<g class="fw-pane ' + g.k + '" data-f="' + ((u + (j + .5) / n * g.u) / w.U).toFixed(4) + '" style="--k:' + (k++) + '"><path class="fw-glass" d="' + d + '"/><path class="fw-shine" d="' + d + '"/><path class="fw-lead" d="' + d + '"/></g>';
      }
      x += wide; u += g.u;
    });
    /* a share of the session -> its place on the drawing (the jogs take room) */
    const X = (fr) => { const v = fr * w.U, m = marks.find((q) => v <= q.u1 + 1e-6) || marks[marks.length - 1]; return m.x0 + (v - m.u0) / (m.u1 - m.u0) * (m.x1 - m.x0); };
    const gelY = B + FW_LEDGE, H = w.gels.length ? gelY + 5 : B + 8;
    const strides = String(block.detail).split(' · ').filter((c) => /^(finish with|warm up|a few relaxed|dark out)/i.test(c)).map((c) => c.charAt(0).toUpperCase() + c.slice(1));
    const cap = [w.sh.cap].concat(w.sh.unit === 'min' ? strides.filter((c) => !/^warm up/i.test(c)) : strides).filter(Boolean);
    const words = w.sh.cap || nnKm(block.run.km) + ' km ' + (DB.runClass(block) === 'race' ? 'at race pace' : DB.runClass(block) === 'recovery' ? 'recovery' : 'easy');
    return '<figure class="fw"><svg viewBox="0 ' + f(TOP) + ' ' + FW + ' ' + f(H - TOP) + '" role="img" aria-label="' + esc('Session shape: ' + words) + '"><defs>' +
      '<linearGradient id="fw-shine-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="fs0"/><stop offset=".45" class="fs1"/><stop offset="1" class="fs2"/></linearGradient>' +
      '<pattern id="fw-lead-p" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 V9 M0 0 H9"/></pattern>' +
      '<linearGradient id="fv-wax-g" x1="0" x2="1"><stop offset="0" class="fx0"/><stop offset=".36" class="fx1"/><stop offset=".7" class="fx2"/><stop offset="1" class="fx3"/></linearGradient>' +
      '<radialGradient id="fv-halo-g"><stop offset="0" class="fh0"/><stop offset=".42" class="fh1"/><stop offset="1" class="fh2"/></radialGradient></defs>' +
      body + '<path class="fw-sill" d="M0 ' + (B + 2.5) + ' H' + FW + '"/>' +
      (w.gels.length ? '<path class="fw-ledge" d="M0 ' + (gelY + .5) + ' H' + FW + '"/>' + w.gels.map((g) => '<path class="fw-drop" d="M' + f(X(g.f)) + ' ' + (B + 4) + ' v3"/>' + votiveSVG(X(g.f), gelY, g.k)).join('') : '') +
      '<g class="fw-now" hidden><path d="M0 ' + f(TOP - 5) + ' V' + (B + 2.5) + '"/><path class="fw-head" d="M-3.4 ' + f(TOP - 7.5) + ' h6.8 L0 ' + f(TOP - 2) + ' Z"/></g></svg>' +
      (w.gels.length ? '<ol class="fw-gels" aria-label="Gels">' + w.gels.map((g) => '<li data-k="' + g.k + '" style="left:' + (X(g.f) / FW * 100).toFixed(2) + '%"><small>' + roman(g.k + 1) + '</small>' + g.t + '</li>').join('') + '</ol>' : '') +
      '<figcaption>' + (w.gels.length ? '<p class="fw-next" role="status"></p>' : '') + cap.map((c) => '<p>' + tt(c) + '</p>').join('') + '</figcaption></figure>';
  }
  function refreshRunWindow(root, block, iso) {
    const fig = root.querySelector('.fw');
    if (!fig) return;
    const w = runWindow(block, iso), today = todayISO(), n = nowMin();
    const banked = !!getDone(iso)[block.id] || (getRunLogEntry(iso) || {}).sec > 0;
    const live = iso === today && !banked && n >= block.startMin && n < block.endMin;
    const into = live ? n - block.startMin : 0, fr = live ? w.at(into) : 0;
    fig.classList.toggle('lit', banked); fig.classList.toggle('live', live);
    let edge = 0;
    fig.querySelectorAll('.fw-pane').forEach((p) => p.classList.toggle('on', banked || (live && Number(p.dataset.f) <= fr)));
    const now = fig.querySelector('.fw-now');
    if (live) {
      now.removeAttribute('hidden');
      const panes = Array.from(fig.querySelectorAll('.fw-pane')), i = panes.findIndex((p) => Number(p.dataset.f) > fr);
      const box = (p) => { const q = p.querySelector('.fw-glass').getAttribute('d').match(/^M([\d.]+)/); return Number(q[1]); };
      edge = i < 0 ? FW : box(panes[i]) - .8;
      now.setAttribute('transform', 'translate(' + edge.toFixed(2) + ' 0)');
    } else now.setAttribute('hidden', '');
    const nx = live ? w.gels.findIndex((g) => g.m + GEL_HOLD > into) : -1;
    fig.querySelectorAll('.fv, .fw-gels li').forEach((c) => {
      const k = Number(c.dataset.k);
      c.classList.toggle('on', banked || (live && w.gels[k].m <= into));
      c.classList.toggle('next', k === nx);
    });
    const line = fig.querySelector('.fw-next');
    if (line) line.textContent = !live ? '' : nx >= 0 ? 'Gel ' + roman(nx + 1) + (w.gels[nx].m > into ? ' in ' + (w.gels[nx].m - into) + ' min' : ' now') : 'No more gels';
  }
  /* the figures of the run, in one ruled row: the number it is run by first */
  function runFactsHTML(block, iso) {
    const cls = DB.runClass(block), said = String(runDetail(block, iso)), h = readJSON('hr', null);
    const zs = h && h.rest && h.max ? DB.hrZones(h.rest, h.max) : null;
    const zone = (n) => (zs ? zs[n - 1].lo + '–' + zs[n - 1].hi : '');
    const mp = DB.mpShape(block.title, block.run.km), step = mp ? mpPaceFor(iso) : null, reps = !mp && cls === 'quality' && DB.isMpSession(block.title);
    const pace = (said.match(/\d{1,2}:\d{2}(?:\s*–\s*\d{1,2}:\d{2})?(?=\s*\/\s*km)/) || [])[0];
    const cell = (cl, lab, val, unit, note) => '<div class="' + cl + '"><span>' + lab + '</span><strong>' + tt(val) + (unit ? '<small>' + unit + '</small>' : '') + '</strong>' + (note ? '<em>' + tt(note) + '</em>' : '') + '</div>';
    const hrOf = (n, cl, lab) => cell(cl + ' f-hr', lab || 'HEART RATE', zone(n) || 'Z' + n, zs ? 'bpm' : '', zs ? 'Z' + n : '');
    const beside = (n) => 'Z' + n + (zs ? ' · ' + zone(n) : '');
    let cells;
    if (mp) cells = [cell('gov f-mp', 'MARATHON PACE', step.pace, '/km', beside(3)), cell('f-easy', 'EASY', pace || '', '', beside(2))];
    else if (cls === 'race') { const sp = said.match(/(\d:\d{2})s out[^·]*?(\d:\d{2})s home/);
      cells = [cell('gov f-pace', 'RACE PACE', pace || String(PLAN.race.goalPace).replace(/\s*\/\s*km$/, ''), '/km', sp ? sp[1] + ' out · ' + sp[2] + ' home' : ''),
        block.run.km > 42 ? cell('', 'FINISH', String((DB.raceAnchor(savedHalfSec()) || { target: PLAN.race.goal || '' }).target).split(' · ')[0], '', 'gun ' + PLAN.race.gun) : '']; }
    else if (reps) cells = [cell('gov f-mp', 'MARATHON PACE', pace || mpPaceFor(iso).pace, '/km', beside(3))];
    else if (cls === 'quality') cells = [hrOf(4, 'gov'), pace ? cell('f-pace', 'PACE', pace, '/km', 'on a clear day') : ''];
    else cells = [hrOf(cls === 'recovery' ? 1 : 2, 'gov'), pace ? cell('f-pace', 'PACE', pace, '/km', '') : ''];
    const tier = shoeTier(block.run.shoe);
    return '<div class="focus-facts">' + cells.join('') + '<div class="focus-shoe t-' + tier + '"><span>SHOE</span><strong><i class="h-shoe-e">' + emblemSVG(tier === 'race' ? 'laurel' : 'foot') + '</i>' + esc(block.run.shoe) + '</strong></div></div>';
  }
  /* ---- a gym session, one lift a screen (v6.0) ----
     Made for one thumb between sets. The figure is the last weight, grey
     until it is today's; − and + move it by 2.5 (held, they keep going);
     one button saves it and brings the next lift, and on the last lift
     saves, marks the session done and closes. A figure moved or typed is
     kept as a draft whichever way you leave the screen. A bodyweight lift
     has nothing to enter, so it only says Next. */
  const liftDrafts = {};
  const bodyweightLift = (ex) => !!(PLAN.strength && PLAN.strength.bodyweight) && new RegExp(PLAN.strength.bodyweight, 'i').test(ex);
  /* The oak from its edge (v6.2): the last weeks' rings as they were laid
     down, and outside them today's, a segment for every set of the session,
     each lit as its lift is done. */
  function gymRingHTML(sj, sets) {
    const f = (v) => v.toFixed(1), W = 360, H = 184, cx = 180, cy = 330, R = 292, band = 14, wob = (t) => 1.6 * Math.sin(t * 4.2 + .6) + .7 * Math.sin(t * 11 + 2);
    const pt = (r, a) => { const rr = r + wob(a); return f(cx + rr * Math.sin(a)) + ' ' + f(cy - rr * Math.cos(a)); };
    const arc = (r, a, b, back) => { let d = ''; const n = Math.max(2, Math.ceil(Math.abs(b - a) / .035)); for (let i = 0; i <= n; i++) { const t = back ? b + (a - b) * i / n : a + (b - a) * i / n; d += (i || back ? 'L' : 'M') + pt(r, t); } return d; };
    const ring = (r1, r0, a, b) => arc(r1, a, b) + arc(r0, a, b, true) + 'Z', A = 1.05;
    const rough = (r, a, b) => { let d = ''; const n = 260; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; d += (i ? 'L' : 'M') + pt(r + 1.5 * artSeed('bk' + i) + 1.3 * Math.sin(t * 31) + .8 * Math.sin(t * 57 + 1), t); } return d; };
    let wood = '', r = R - band - 2.4;
    (sj ? sj.weeks.slice().reverse() : []).forEach((w, i) => {
      if (r < cy - H - 14) return;
      const t = i ? 3 + 5.2 * w.set : 0;                       // this week's own wood is the ring being laid
      if (!t) return;
      wood += '<path class="gr-w s' + Math.min(3, w.set) + '" d="' + ring(r, r - t + .8, -A, A) + '"/>'; r -= t;
    });
    const total = sets.reduce((n, s) => n + s, 0), gap = .006, big = .017, span = 2 * .615, u = (span - (total - sets.length) * gap - (sets.length - 1) * big) / total;
    let a = -.615, seg = '';
    sets.forEach((n, k) => { for (let j = 0; j < n; j++) { seg += '<path class="gr-s" data-lift="' + k + '" style="--j:' + j + '" d="' + ring(R, R - band, a, a + u) + '"/>'; a += u + (j < n - 1 ? gap : big); } });
    return '<svg class="gym-ring" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path class="gr-bark" d="' + rough(R + 7.5, -A, A) + arc(R + 2.4, -A, A, true) + 'Z"/>' + wood + seg + '</svg>';
  }
  function gymFocus(dialog, block, iso, liftDay, exercises, canComplete) {
    const $ = (q) => dialog.querySelector(q);
    const since = (PLAN.strength || {}).since, oak = since && todayISO() >= since ? DB.strengthJourney({ done: bankedDone, ovr: getOvr, moveIn: getMoveIn, lifts: () => [] }, todayISO()) : null;
    const passed = new Set();
    const drawRing = () => {
      const old = $('.gym-ring'), fresh = el(gymRingHTML(oak, exercises.map((p) => Math.max(1, Math.min(6, parseInt(p.sets, 10) || 1)))));
      if (old) old.replaceWith(fresh); else $('.focus-scroll').prepend(fresh);
    };
    const paintRing = () => {
      const all = !!getDone(iso)[block.id];
      $('.gym-ring').querySelectorAll('.gr-s').forEach((n) => { const k = Number(n.dataset.lift);
        n.classList.toggle('on', all || passed.has(k) || liftOf(exercises[k]).saved != null); n.classList.toggle('at', working() && k === focusedSession.index); });
    };
    const go = $('.focus-go'), nav = $('.focus-ex-nav'), prev = nav.querySelector('[data-step="-1"]'), skip = nav.querySelector('[data-step="1"]');
    const content = $('.focus-content'), notes = $('.focus-notes'), status = $('.focus-status');
    const future = iso > todayISO(), brief = focusBrief(block.detail);
    const kgText = (kg) => String(Math.round(kg * 100) / 100) + '\u00a0kg';
    const parse = (v) => { const t = String(v).trim().replace(',', '.'); return t === '' ? null : /^\d+(?:\.\d+)?$/.test(t) && Number(t) > 0 && Number(t) < 500 ? Number(t) : NaN; };
    /* a lift's own history: today's entry apart from the ones before it */
    const liftOf = (p) => {
      const key = exKey(p.ex), all = readJSON(key, []);
      const now = lastWeight(key, liftDay, iso), saved = now && now.d === iso ? now.kg : null;
      const own = DB.liftHistory(all).filter((e) => e.d < iso), mine = own.filter((e) => (e.s == null ? DB.dayIndex(e.d) : e.s) === liftDay);
      const past = mine.length ? mine : own;
      const id = iso + '|' + block.id + '|' + key, last = past[past.length - 1] || null;
      return { key, id, saved, last, past, body: bodyweightLift(p.ex) && !last && saved == null && liftDrafts[id] == null,
        text: liftDrafts[id] != null ? liftDrafts[id] : saved != null ? String(saved) : last ? String(last.kg) : '' };
    };
    let kgNow = null, L = null;
    const working = () => dialog.classList.contains('focus-working');
    const paintGo = () => {
      if (!$('.gym-ring')) drawRing();
      paintRing();
      const i = focusedSession.index, end = i === exercises.length - 1, wasDone = !!getDone(iso)[block.id];
      if (!working()) {
        const at = exercises.findIndex((p) => liftOf(p).saved != null), n = exercises.findIndex((p) => { const l = liftOf(p); return l.saved == null && !bodyweightLift(p.ex); });
        focusedSession.index = at >= 0 && !wasDone && n > 0 ? n : 0;
        go.textContent = (at >= 0 && !wasDone && n > 0 ? 'Resume · ' : 'Start · ') + exercises[focusedSession.index].ex;
        return;
      }
      kgNow = future || L.body ? null : parse(L.text);
      const toSave = kgNow != null && kgNow !== L.saved;
      const then = !end ? 'next' : canComplete() && !wasDone ? 'finish' : 'close';
      go.textContent = toSave ? (Number.isNaN(kgNow) ? 'Save · ' + then : 'Save ' + kgText(kgNow) + ' · ' + then) : then === 'next' ? 'Next' : then === 'finish' ? 'Finish session' : 'Close';
      go.classList.toggle('saves', toSave);
      prev.disabled = i === 0;
      skip.classList.toggle('gone', !toSave);
      skip.textContent = end ? (then === 'finish' ? 'Finish without saving' : 'Close without saving') : 'Skip';
    };
    /* the figure and the lines under it, without rebuilding the screen */
    const paintKg = () => {
      paintGo();
      const input = $('#focus-kg'), note = $('.focus-weight-note');
      if (!input) return;
      const live = kgNow != null && !Number.isNaN(kgNow), isSaved = live && kgNow === L.saved;
      const box = $('.focus-weight');
      box.classList.toggle('is-new', live && !isSaved && !(L.last && kgNow === L.last.kg));
      box.classList.toggle('is-saved', isSaved);
      input.classList.toggle('long', input.value.length > 3);
      input.classList.toggle('longer', input.value.length > 5);
      input.removeAttribute('aria-invalid');
      const move = live && L.last ? Math.round((kgNow - L.last.kg) * 100) / 100 : 0;
      note.innerHTML = (isSaved ? '<b>✓ Saved today</b>' : L.last ? 'Last time <b>' + kgText(L.last.kg) + '</b> · ' + esc(fmtShort(L.last.d)) : 'No weight logged yet') +
        (move && !isSaved ? ' · <b>' + (move > 0 ? '+' : '−') + kgText(Math.abs(move)) + '</b>' : '') +
        (isSaved ? '<button type="button" class="fw-remove">Remove</button>' : '');
      const rm = note.querySelector('.fw-remove');
      if (rm) rm.addEventListener('click', () => {
        writeJSON(L.key, readJSON(L.key, []).filter((e) => !(e && e.d === iso && (e.s == null ? DB.dayIndex(e.d) : e.s) === liftDay)));
        delete liftDrafts[L.id];
        paint(false);
      });
    };
    const setKg = (v) => { L.text = v; liftDrafts[L.id] = v; const input = $('#focus-kg'); if (input.value !== v) input.value = v; paintKg(); };
    const paint = (moveFocus) => {
      const i = focusedSession.index, p = exercises[i];
      L = liftOf(p);
      const past = L.past.slice(-4);
      content.innerHTML =
        /* the exercise's number, huge and outlined behind its name (v4.79.1) */
        '<span class="focus-ex-num" aria-hidden="true">' + roman(i + 1) + '</span>' +
        '<p class="focus-eyebrow">EXERCISE ' + (i + 1) + ' / ' + exercises.length + '</p>' +
        '<h2 class="focus-ex-name" tabindex="-1">' + esc(p.ex) + '</h2><p class="focus-sets">' + esc(p.sets) + (p.halved ? ' <em class="dose-tag">halved</em>' : '') + '</p>' +
        '<form class="focus-weight" id="focus-lift" novalidate>' + (L.body
          ? '<p class="fw-body">Bodyweight</p>' + (future ? '' : '<button type="button" class="fw-add">Add weight</button>')
          : '<div class="fw-kg"><button type="button" data-kg="-2.5" aria-label="2.5 kg less"' + (future ? ' disabled' : '') + '>−</button>' +
            '<label><input id="focus-kg" aria-label="Working weight in kilograms" inputmode="decimal" autocomplete="off" value="' + esc(L.text) + '" placeholder="–"' + (future ? ' disabled' : '') + '><span aria-hidden="true">kg</span></label>' +
            '<button type="button" data-kg="2.5" aria-label="2.5 kg more"' + (future ? ' disabled' : '') + '>+</button></div>' +
            '<p class="focus-weight-note" role="status"></p>') + '</form>' +
        (past.length > 1 ? '<ol class="fw-past" aria-label="Before today">' + past.map((e) => '<li><span>' + esc(fmtShort(e.d)) + '</span><b>' + Math.round(e.kg * 100) / 100 + '</b></li>').join('') + '</ol>' : '') +
        '<p class="focus-up-next">' + (i < exercises.length - 1 ? '<span>Then</span> ' + esc(exercises[i + 1].ex) : 'The last lift') + '</p>';
      paintKg();
      const add = $('.fw-add');
      if (add) add.addEventListener('click', () => { liftDrafts[L.id] = ''; paint(false); $('#focus-kg').focus({ preventScroll: true }); });
      const input = $('#focus-kg');
      if (input) {
        input.addEventListener('input', () => setKg(input.value));
        input.addEventListener('focus', () => input.select());
      }
      content.querySelectorAll('[data-kg]').forEach((b) => {
        const by = Number(b.dataset.kg);
        let t = 0, held = false;
        const step = () => { const n = parse(L.text), v = Math.min(497.5, Math.round(((Number.isNaN(n) ? 0 : n || 0) + by) * 100) / 100); setKg(v > 0 ? String(v) : ''); };
        const stop = () => { clearTimeout(t); t = 0; };
        const run = () => { held = true; step(); t = setTimeout(run, 110); };
        b.addEventListener('pointerdown', () => { held = false; stop(); t = setTimeout(run, 450); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, stop));
        b.addEventListener('contextmenu', (e) => e.preventDefault());
        b.addEventListener('click', () => { if (held) held = false; else step(); });
      });
      $('#focus-lift').addEventListener('submit', (e) => { e.preventDefault(); commit(); });
      if (moveFocus) { $('.focus-scroll').scrollTop = 0; $('.focus-ex-name').focus({ preventScroll: true }); }
    };
    const leaveLift = (without) => {
      if (!without) passed.add(focusedSession.index);
      if (focusedSession.index < exercises.length - 1) { focusedSession.index++; paint(true); return; }
      if (canComplete() && !getDone(iso)[block.id]) {
        toggleDone(iso, block.id);
        if (!getDone(iso)[block.id]) { status.textContent = 'Could not save. Check device storage and try again.'; return; }
        bankMoment('gym', iso, { id: block.id, title: block.title });
      }
      dialog.close();
    };
    const commit = () => {
      const kg = future || L.body ? null : parse(L.text);
      status.textContent = '';
      if (Number.isNaN(kg)) {
        $('.focus-weight-note').textContent = 'Enter a weight above 0 and below 500 kg.';
        $('#focus-kg').setAttribute('aria-invalid', 'true');
        return;
      }
      const p = exercises[focusedSession.index];
      if (kg != null && kg !== L.saved) {
        saveWeight(L.key, iso, kg, liftDay);
        const back = lastWeight(L.key, liftDay, iso);
        if (!(back && back.d === iso && back.kg === kg)) { $('.focus-weight-note').textContent = 'Could not save. Check device storage and try again.'; return; }
        delete liftDrafts[L.id];
        status.textContent = p.ex + ' · ' + kgText(kg) + ' saved';
      }
      leaveLift();
    };
    const enter = () => {
      dialog.classList.add('focus-working');
      $('.focus-back').hidden = false;
      go.classList.remove('focus-jump');
      paint(true);
    };
    dialog.gymBrief = () => { status.textContent = ''; go.classList.add('focus-jump'); paintGo(); go.focus({ preventScroll: true }); };
    go.addEventListener('click', (e) => { if (!working()) { e.preventDefault(); enter(); } });
    prev.addEventListener('click', () => { status.textContent = ''; focusedSession.index--; paint(true); });
    skip.addEventListener('click', () => { status.textContent = ''; leaveLift(true); });
    /* the phone's keyboard covers the foot of a dialog: keep the one button above it */
    const vv = window.visualViewport;
    const fit = () => {
      const up = vv.height < window.innerHeight - 120 && dialog.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
      dialog.classList.toggle('kb', up);
      dialog.style.height = up ? vv.height + 'px' : ''; dialog.style.top = up ? vv.offsetTop + 'px' : '';
    };
    if (vv) { ['resize', 'scroll'].forEach((n) => vv.addEventListener(n, fit)); dialog.addEventListener('close', () => ['resize', 'scroll'].forEach((n) => vv.removeEventListener(n, fit)), { once: true }); }

    /* a session with leg work offers the three-tier rule as a choice
       rather than three paragraphs to apply in your head (v5.0) */
    const tiers = legTiers(block), cur = legDose(iso, block);
    const intro = el('<div class="focus-brief"><p>' + esc(withZones(brief.intro)) + '</p>' +
      (tiers.length
        ? '<fieldset class="dose"><legend>Leg dose today</legend>' + tiers.map((t) =>
            '<label class="dose-opt d-' + t.id + '"><input type="radio" name="dose" value="' + t.id + '"' + (t.id === cur ? ' checked' : '') + '>' +
            '<span><b>' + esc(t.label) + '</b><small>' + tt(t.rule.split(': ')[0]) + '</small><small class="dose-why">' + esc((t.rule.split(': ')[1] || '').replace(/^./, (c) => c.toUpperCase())) + '</small></span></label>').join('') + '</fieldset>'
        : brief.rules.map((t) => '<p class="focus-rule">' + esc(withZones(t)) + '</p>').join('')) + '</div>');
    intro.querySelectorAll('input[name="dose"]').forEach((x) => x.addEventListener('change', () => {
      setLegDose(iso, block.id, x.value);
      exercises = dosedPlan(iso, block).filter((p) => !p.off);
      passed.clear(); drawRing();
      paintGo(); paint(false);
    }));
    content.before(intro, notes);
    notes.querySelector('summary').textContent = 'Full session instructions';
    go.classList.add('focus-jump');
    paintGo(); paint(false);
    /* nothing to choose first: today's session opens on its first lift */
    if (!tiers.length && iso === todayISO() && canComplete() && !getDone(iso)[block.id]) enter();
  }

  function openSessionFocus(block, iso, trigger, liftDay) {
    if (liftDay == null) liftDay = DB.dayIndex(iso);
    if (focusedSession) return;
    let inkN = 0;
    let exercises = block.cat === 'gym' && block.plan ? dosedPlan(iso, block).filter((p) => !p.off) : [];
    const focusEmb = (block.run ? '<div class="focus-when">' : '') + '<span class="focus-emb ink' + (emblemKind(block) === 'laurel' ? ' race' : '') + '" style="--cat:' + (CAT_VAR[block.cat] || CAT_VAR.routine) + '">' +
      emblemSVG(emblemKind(block)).replace(/<path /g, () => '<path pathLength="1" style="--p:' + (inkN++) + '" ') + '</span>' +
      (block.run ? '<div><b>' + esc(block.start + '–' + block.end) + '</b><p class="focus-clock"></p></div></div>' : '');
    const dialog = el('<dialog class="session-focus' + (exercises.length ? ' is-gym' : '') + (block.run ? ' is-run focus-' + skyKind(block) : '') + '" aria-labelledby="focus-title">' +
      '<div class="focus-shell"><header class="focus-header">' + (block.run ? focusEmb : '<span>SESSION FOCUS</span>') + '<button class="focus-back" hidden>← Session brief</button>' +
      '<button class="focus-close" aria-label="Close session focus" autofocus>✕</button></header>' +
      /* the emblem is drawn by the pen as focus opens (v5.7): each stroke
         inks in order, then the roundel's light comes up */
      '<div class="focus-scroll">' + (block.run ? '' : focusEmb +
      '<p class="focus-date">' + esc(DAY_NAMES[DB.dayIndex(iso)] + ' · ' + fmtShort(iso)) + '</p>') +
      (block.run ? '<div class="focus-distance">' + esc(nnKm(block.run.km)) + '<span>km</span></div>' : '') +
      '<h1 id="focus-title">' + tt(plainTitle(block.title)) + '</h1>' +
      (block.run ? '' : '<div class="focus-window"><span>' + esc(block.start + '–' + block.end) + '</span><p class="focus-clock"></p></div>') +
      '<div class="focus-content"></div>' +
      '<details class="focus-notes"><summary>Session instructions</summary><p>' + esc(withZones(block.detail)) + '</p>' + paceTableHTML(block.table) + '</details>' +
      '</div><footer class="focus-footer"><p class="focus-status" role="status"></p>' +
      (exercises.length ? '<button class="focus-go" type="submit" form="focus-lift"></button><nav class="focus-ex-nav" aria-label="Exercises"><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Skip</button></nav>' : '') +
      (block.run ? '<div class="focus-acts"><button class="focus-done"></button><button class="focus-log">' + ((getRunLogEntry(iso) || {}).sec > 0 ? 'Edit log' : 'Log run') + ' <span aria-hidden="true">↗</span></button></div>' : '<button class="focus-done"></button>') + '</footer></div></dialog>');
    const scrollY = window.scrollY;
    const oldStyle = document.body.getAttribute('style');
    focusedSession = { dialog, block, iso, index: 0, repaint: () => { if (doneBtn.disabled === canComplete()) paintDone(); } };
    document.body.appendChild(dialog);
    // Fixed-body locking also covers standalone Safari; restore the exact scroll.
    Object.assign(document.body.style, { position: 'fixed', top: -scrollY + 'px', width: '100%' });
    const status = dialog.querySelector('.focus-status');
    const doneBtn = dialog.querySelector('.focus-done');
    const beforeGun = () => emblemKind(block) === 'laurel' && iso === PLAN.race.date && iso === todayISO() && nowMin() < block.startMin;
    const canComplete = () => iso <= todayISO() && !beforeGun() && !getOvr(iso).skip[block.id] && !getOvr(iso).moved[block.id];
    const paintDone = () => {
      const done = !!getDone(iso)[block.id];
      dialog.classList.toggle('is-banked', done);
      doneBtn.textContent = block.run ? (done ? '✓ Done · Undo' : 'Mark run done') : done ? '✓ Session banked · Undo' : 'Mark session done';
      if (block.run) refreshRunWindow(dialog, block, iso);
      doneBtn.setAttribute('aria-pressed', String(done));
      doneBtn.disabled = !canComplete();
      if (exercises.length) status.textContent = '';
      else status.textContent = block.run ? (canComplete() || iso > todayISO() ? '' : beforeGun() ? 'The gun is at ' + block.start + '.' : 'This session is skipped or moved.') : done ? 'Saved to your day.' : iso > todayISO() ? 'Preview your upcoming session.' : !canComplete() ? 'This session is skipped or moved.' : 'Mark done when you have finished.';
    };
    if (exercises.length) gymFocus(dialog, block, iso, liftDay, exercises, canComplete);
    else if (block.run) {
      const prefix = block.run.km + ' km · ' + block.run.shoe + ' · ', bDetail = runDetail(block, iso);
      let detail = bDetail.startsWith(prefix) ? bDetail.slice(prefix.length) : bDetail;
      if (detail.startsWith(block.run.shoe + ' · ')) detail = detail.slice(block.run.shoe.length + 3);
      dialog.querySelector('.focus-notes').remove();
      dialog.querySelector('.focus-content').innerHTML = runWindowHTML(block, iso) + runFactsHTML(block, iso) +
        runSkyHTML(iso, block, skyKind(block), 'f', iso === todayISO() ? nowMin() : null) +
        '<div class="focus-run-brief">' + (isRaceRoad(block, iso) ? raceRoadButton(block) : paceTableHTML(block.table)) + detailHTML(detail, iso + '|focus', true) + '</div>';
      wireRaceRoad(dialog);
      if (iso > todayISO()) dialog.querySelector('.focus-footer').hidden = true;   // nothing to record yet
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
      if (dialog.gymBrief) dialog.gymBrief();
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
      const opener = Array.from(document.querySelectorAll('[data-focus-id]')).find(n => n.dataset.focusId === block.id && n.offsetParent);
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
    if (!node || countedUp.size || !(km > 0)) return;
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

  /* ---- a run that is not today's any more (v6.0) ----
     Skipped or moved away, and neither done nor logged: the day's hero
     becomes one quiet row that says where it went, with the way back. */
  function runAway(iso, r, done) {
    const o = getOvr(iso);
    if (done[r.id] || (getRunLogEntry(iso) || {}).sec > 0) return '';
    return o.moved[r.id] ? 'moved' : o.skip[r.id] ? 'skipped' : '';
  }
  const runNameKm = (r, sep) => tt(r.title.replace(/\s+[—-]\s+.*$/, '')) + (new RegExp('\\b' + r.run.km + '\\b').test(r.title.replace(/\s+[—-]\s+.*$/, '')) ? '' : sep + nnKm(r.run.km) + '\u00a0km');
  function runAwayRow(iso, r) {
    const moved = !!getOvr(iso).moved[r.id], to = moved ? movedTarget(iso, getOvr(iso), r.id) : null;
    const ran = moved && plannedRunRecorded(iso) > 0;
    const row = el('<section class="run-away' + (moved ? '' : ' is-skipped') + '" aria-label="' + (moved ? 'Run moved' : 'Run skipped') + '">' +
      '<span class="ra-emb">' + emblemSVG(emblemKind(r)) + '</span>' +
      '<p><b>' + runNameKm(r, ' · ') + '</b>, ' + (moved ? (ran ? 'run on ' : 'moved to ') + '<button class="ra-go">' + DAY_NAMES[DB.dayIndex(to)] + '</button>'
        : 'skipped' + (PLAN.missedRun ? '<small>' + esc(PLAN.missedRun.note.split(/(?<=\.)\s/)[0]) + '</small>' : '')) + '</p>' +
      (ran ? '' : '<button class="ra-undo">Undo</button>') + '</section>');
    const go = row.querySelector('.ra-go'), undo = row.querySelector('.ra-undo');
    if (go) go.addEventListener('click', () => { state.dateISO = to; state.expanded = null; render(); });
    if (undo) undo.addEventListener('click', () => { if (moved) undoMove(iso, r.id); else setSkip(iso, r.id, false); render(); });
    return row;
  }
  /* Yesterday's run, if nobody has said what became of it (v6.0): the run
     card's own question, asked once more where it will be seen, for one day.
     Answered on either page, it is gone from both. */
  function yesterdayLine(today) {
    const iso = DB.addDays(today, -1), day = DB.buildDay(iso), o = getOvr(iso);
    if (!day.run && !movedInRun(iso)) return null;
    const just = state.ydSkipped === iso ? [day.run, movedInRun(iso)].find((x) => x && o.skip[x.id]) : null;
    const r = just || standingRun(iso, day);
    if (!r || getDone(iso)[r.id] || (getRunLogEntry(iso) || {}).sec > 0) return null;
    const row = el('<section class="yd-line" aria-label="Yesterday’s run"><p><span>Yesterday</span> · ' + runNameKm(r, ', ') + (just ? ', skipped' : '') + '</p><div>' +
      (just ? '<button data-yd="undo">Undo</button>' : '<button data-yd="log">Log it</button><button data-yd="skip">Didn’t happen</button>') + '</div></section>');
    row.querySelectorAll('[data-yd]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.yd;
      if (act === 'log') { openRunLog(iso); return; }
      setSkip(iso, r.id, act === 'skip');
      state.ydSkipped = act === 'skip' ? iso : null;
      render();
    }));
    return row;
  }
  function openRunLog(iso) {
    state.view = 'today'; state.dateISO = iso; state.expanded = null;
    render();
    const b = document.querySelector('.runlogger button.h-log');
    if (b) b.click();
    const form = document.querySelector('.runlogger .h-log.form');
    if (form) scrollUnderBar(form);
  }

  /* ---- the logged run's band (v6.0) ----
     Once today's run is in, its card turns the page: the session's own
     window, lit, across the full width, its light falling on one ruled line
     of what was run. A tap opens the whole recap under it, a tap folds it.
     The sitting that saved it keeps the recap open — it is the reward — and
     so does a card with something still to say: a long run past its plan, or
     a tune-up half whose time is waiting to be set. */
  const recapOpen = new Set(), recapShut = new Set();
  /* A run set by heart rate is read against it: easy, recovery and long runs
     without marathon pace, whole-run average against their zone (v6.2). */
  function zoneGapHTML(r, hr) {
    if (!r || !(hr > 0) || !/^(easy|recovery|long)$/.test(DB.runClass(r)) || DB.isMpSession(r.title)) return '';
    const z = runZone(r), b = zoneBpm(z).split('–').map(Number);
    if (!(b[1] > 0)) return '';
    const over = Math.round(hr) - b[1];
    return '<p class="zone-gap' + (over > 0 ? ' over' : '') + '">' + (over > 0
      ? '<b>' + over + ' bpm over Z' + z + '</b> · set at ' + b.join('–')
      : '<b>Held in Z' + z + '</b> · ' + (over === 0 ? 'right at its top, ' + b[1] : -over + ' bpm under its top of ' + b[1])) + '</p>';
  }
  function bandRecap(hero, day, iso, e) {
    const r = day.run, pace = DB.paceOf(e.km, e.sec), title = r ? plainTitle(r.title) : 'Unplanned run';
    const says = !!hero.querySelector('.h-tuneup, .recap-flag'), lit = !!hero.querySelector('.sg.lighting');
    const open = recapOpen.has(iso) || (says && !recapShut.has(iso));
    const band = el('<button class="rb" aria-expanded="' + open + '" aria-label="' + esc(title + ', logged: ' + loggedDistance(e.km) + ' km, ' + pace + ' per km' + (e.hr ? ', ' + e.hr + ' beats a minute' : '') + '. Full recap') + '">' +
      bandGlassHTML(r, e.km, { iso, lighting: lit }) +
      '<span class="rb-line"><span class="rb-figs"><b>' + loggedDistance(e.km) + '</b> km<i>·</i><b>' + pace + '</b>/km' + (e.hr ? '<i>·</i><b>' + e.hr + '</b> bpm' : '') + '</span>' +
      '<span class="rb-name">' + tt(title) + '</span></span></button>');
    hero.classList.add('banded');
    hero.classList.toggle('folded', !open);
    hero.insertBefore(band, hero.firstChild);
    band.addEventListener('click', () => {
      const shut = hero.classList.toggle('folded');
      band.setAttribute('aria-expanded', String(!shut));
      recapOpen[shut ? 'delete' : 'add'](iso); recapShut[shut ? 'add' : 'delete'](iso);
      hero.classList.toggle('unfolding', !shut);
    });
    /* the evening's gym session comes up to the first screen with it */
    const gym = standingBlocks(day).find((b) => b.cat === 'gym' && b.plan && !b.moved && b.endMin > nowMin() && !getDone(iso)[b.id]);
    if (!gym) return;
    const next = el('<button class="rb-next" data-focus-id="' + esc(gym.id) + '"><span class="t">' + gym.start + '</span><span class="q-emb">' + emblemSVG(emblemKind(gym)) + '</span><b>' + tt(gym.title) + '</b><span aria-hidden="true">↗</span></button>');
    next.addEventListener('click', () => openSessionFocus(gym, iso, next));
    band.after(next);
  }
  /* put away and picked up again is a later open: the recap folds, and what
     you were reading below it stays where it was */
  function foldRecapOnReturn() {
    if (!recapOpen.size || state.runLogEdit || focusedSession) return;
    recapOpen.clear();
    if (state.view !== 'today') return;
    const at = (q) => { const n = document.querySelector(q); return n ? n.getBoundingClientRect().top : 0; };
    const was = at('#view .timeline-head'), past = at('#view .hero') < 0;
    render();
    if (past) window.scrollTo({ top: Math.max(0, window.scrollY + at('#view .timeline-head') - was), behavior: 'instant' });
  }

  /* The zone a run is held in, as the plan prescribes it: 0 where the clock
     or the course governs (a race, a rehearsal of exact laps). */
  function runZone(r) {
    const c = DB.runClass(r), rep = c === 'quality' ? DB.repSpec(r.title) : null;
    return c === 'race' ? 0 : c === 'recovery' ? 1 : c !== 'quality' ? 2 : rep ? rep.zone : DB.isMpSession(r.title) ? 2 : 0;
  }
  function zoneBpm(z) {
    const h = readJSON('hr', null), zs = z && h && h.rest && h.max ? DB.hrZones(h.rest, h.max) : null;
    return zs && zs[z - 1] ? zs[z - 1].lo + '–' + zs[z - 1].hi : '';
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
    const mp = DB.mpShape(r.title, km), mpStepNow = mp ? mpPaceFor(iso) : null;
    const paceCell = !paceTxt ? '' : (mp ? '<span><b>EASY PACE</b>' : '<span><b>PACE</b>') + esc(paceTxt.replace(/\s*\/\s*km/, '')) + '<small>/km</small></span>';
    /* A long run with marathon-pace work has two paces, and the second one
       comes with a place: "last 6" of 22 is km 17 onward. Worked out from
       the title so the switch point is on the card, not arithmetic at km 15. */
    if (mp) mp.pace = mpStepNow.pace;
    const mpWhere = !mp ? ''
      : mp.kind === 'reps' ? mp.reps + ' × ' + mp.repKm + ' km'
      : mp.kind === 'tail' ? (mp.from === mp.fromLate ? 'km ' + mp.from + '–' + kmTxt : 'the last ' + mp.lo + '–' + mp.hi + ' km')
      : (mp.lo === mp.hi ? mp.lo : mp.lo + '–' + mp.hi) + ' km';
    /* when the log, not the ladder, set that pace, the card says which run (v5.20) */
    const mpWhyTxt = mp ? mpWhy(mpStepNow) : '';
    const mpCell = mp ? '<span class="h-mp"><b>MARATHON PACE</b>' + esc(mp.pace + '/km · ' + mpWhere) + (zoneBpm(3) ? '<small class="h-mp-hr">Z3 · ' + zoneBpm(3) + ' bpm</small>' : '') +
      (mpWhyTxt ? '<small class="h-mp-why">' + esc(mpWhyTxt.charAt(0).toUpperCase() + mpWhyTxt.slice(1)) + '</small>' : '') + '</span>' : '';
    /* a session by reps carries the last one of its kind until it is run (v5.22) */
    const lastCell = !(e.sec > 0) && iso >= todayISO() ? lastRepsCellHTML(iso, repSpecFor(day)) : '';
    /* rule 4: the rate as today's schedule, in clock times (v5.0.6) */
    const gAt = r.run.gelsAt;
    const gelCell = gAt && gAt.length ? '<span class="h-mp h-gels"><b>GELS · ' + gAt.length + '</b><span class="g-times">' +
      gAt.map((m, k) => '<i data-at="' + (r.startMin + m) + '"><small>' + roman(k + 1) + '</small>' + DB.fmtHM((r.startMin + m) % 1440) + '</i>').join('') + '</span></span>' : '';

    /* The ruled line leads with the number the run is held to (v6.0): the
       heart rate for easy, long and threshold running, the pace for marathon
       pace and races. The start and end stand in the state line above; with
       no zones on this phone, or no zone to hold, WINDOW keeps its cell. */
    const raceBy = isRace ? DB.parsePace(raceNow().pace) : 0, raceSec = raceBy ? Math.round(raceBy * 42.195) : 0;
    const zone = runZone(r), bpm = zoneBpm(zone), byPace = zone === 3;
    const hrCell = bpm ? '<span class="h-hr"><b>' + (mp ? 'EASY HR' : 'HEART RATE') + ' · Z' + zone + '</b>' + bpm + '<small>bpm</small></span>' : '';
    const shoeCell = '<span class="h-shoe t-' + shoeTier(r.run.shoe) + '"><b>SHOE</b><i class="h-shoe-e">' + emblemSVG(shoeTier(r.run.shoe) === 'race' ? 'laurel' : 'foot') + '</i>' + esc(r.run.shoe) + '</span>';
    const factCells = mpCell + (byPace ? paceCell + hrCell : hrCell + paceCell) + shoeCell + (raceSec ? '<span><b>FINISH</b>' + DB.fmtHM(Math.round(r.startMin + raceSec / 60)) + '</span>' : hrCell ? '' : '<span><b>WINDOW</b>' + r.start + '–' + r.end + '</span>');
    const when = hrCell ? r.start + '–' + r.end : r.start;

    /* Zones are the plan's whole prescription mechanism, and on a fresh
       install — which includes every Home Screen install, since those get
       their own storage container — the hero can only say a bare "Z2". Route
       there from the one screen where the number is missed. */
    /* A run whose window has passed with nothing recorded is a question, not
       a schedule. Left alone, the card said "Scheduled · 08:30" at 18:00 and
       offered only "Mark done", so the honest answer (it did not happen) took
       a trip to the timeline's ⋯ menu. Ask directly, and make "skipped" a
       visible state with the plan's own reason why the km are not owed. */
    const today = todayISO();
    const windowPassed = iso < today || (iso === today && nowMin() > r.endMin + MISSED_GRACE_MIN);
    const unresolved = !isDone && !(e.sec > 0) && windowPassed;
    /* during its own window the run is not "Scheduled" any more (v5.9.3) */
    const nm = nowMin(), live = iso === today && !isDone && !(e.sec > 0) && !unresolved && nm >= r.startMin;
    const liveLabel = live ? (nm < r.endMin ? (raceSec ? 'Under way · finish about ' + DB.fmtHM(Math.round(r.startMin + raceSec / 60)) : 'Under way · until ' + r.end) : 'Window ended ' + r.end) : '';
    /* the card's state line already says "Window passed · not recorded", so
       the question is only the question — the sentence after it said the
       same thing twice and pushed the distance under the fold (v5.11.3) */
    const missedHTML = unresolved
      ? '<div class="h-missed" role="group" aria-label="Did this run happen?"><p><b>Did it happen?</b></p>' +
        '<div class="h-missed-acts"><button data-missed="log">Log it</button>' +
        '<button data-missed="done">Ran as planned</button><button data-missed="skip">Didn’t happen</button></div></div>' : '';

    const hrSet = (() => { const h = readJSON('hr', null); return !!(h && h.rest && h.max); })();
    const zonePrompt = (!hrSet && /\bZ[1-5]\b/.test(r.detail))
      ? '<button class="h-zoneset" data-goto="ref">Zones not set — add your resting and max HR</button>'
      : '';

    /* Red-letter days: a Book of Hours printed its feasts in red, which is
       where the phrase comes from. The block's key days are its feasts. */
    const redLetter = !isRace && !r.movedFrom && (PLAN.keyEvents || []).some((k) =>
      DB.addDays(PLAN.blocks[0].start, (k.wk - 1) * 7 + k.di) === iso);
    const hero = el(
      '<section class="hero cls-' + esc(DB.runClass(r)) + (isRace ? ' race' : '') + (redLetter ? ' red-letter' : '') + (isDone ? ' done' : '') + (just === r.id ? ' just' : '') + '">' +
      '<i class="h-art" aria-hidden="true"></i>' +
      '<div class="h-top"><div class="h-tag"><span class="h-mark">' + emblemSVG(emblemKind(r)) +
      '<span class="h-tagtxt">' + (isRace ? 'RACE DAY' : redLetter ? 'RED-LETTER DAY' : runDayLabel(iso)) + '</span></span>' +
      '<span class="h-state">' + (isDone ? 'Completed' : logged ? 'Run logged' : unresolved ? (iso < today ? 'Not recorded' : 'Window passed · not recorded') : live ? liveLabel :
        (r.movedFrom ? 'Moved from ' + fmtShort(r.movedFrom) + ' · ' : 'Scheduled · ') + '<span class="nb">' + when + '</span>') + '</span></div>' +
      /* A saved log already counts as done everywhere else (week status,
         totals, the wall), so a logged run shows that instead of offering a
         tick that would change nothing. */
      (e.sec > 0 && !isDone ? '<span class="h-tick on is-logged" role="status"><span aria-hidden="true">✓</span> Logged</span>'
        /* an unresolved run asks "did it happen?" with its own "ran as
           planned" — a second Mark done in the corner said the same (v4.95) */
        /* and the marathon cannot be done before its gun (v6.2) */
        : (iso > today || unresolved || (isRace && iso === today && nm < r.startMin)) && !isDone ? ''
        : '<button class="h-tick' + (isDone ? ' on' : '') + '" aria-pressed="' + isDone + '" aria-label="' +
      (isDone ? 'Mark run not done' : 'Mark run done') + '"><span aria-hidden="true">✓</span> ' + (isDone ? 'Done' : 'Mark done') + '</button>') + '</div>' +
      (just === r.id && isDone ? '<i class="h-sweep" aria-hidden="true"></i><div class="completion-note" role="status">✓ Run banked</div>' : '') +
      missedHTML +
      '<div class="h-row' + (isRace ? '' : ' glazed') + '"><div class="h-km">' + kmTxt + '<small>km</small></div>' +
      (isRace ? '' : bandGlassHTML(r, km, { iso, card: km < 9.95 ? 226 : 176, lit: isDone || e.sec > 0, lighting: just === r.id && isDone })) +
      '<div class="h-session">' + tt(isRace ? 'Marathon' : plainTitle(r.title)) + '</div></div>' +
      (isRace && isMarathon(r) ? marathonGlassHTML(r, { iso, card: true, lit: isDone || e.sec > 0, lighting: just === r.id && isDone, kmSec: raceSplits(iso) }) : '') +
      '<div class="h-meta">' + factCells + lastCell + gelCell + '</div>' +
      /* the run first, then the morning's question: under the ruled line, not
         between the card's state and its distance (v5.13). Not on race
         morning: nerves lift the reading and the call is made (v5.0.1) */
      (iso === today && !isRace && !isDone && !(e.sec > 0) ? readinessHTML(iso, r.startMin) : '') +
      sessionShapeHTML(r, km, true, { words: !isRace, lit: isDone || e.sec > 0, iso }) +
      runSkyLineHTML(iso, r) +
      (isRaceRoad(r, iso) ? raceRoadButton(r) : '') +
      '<div class="h-detail">' + detailHTML(hrCell ? detail.replace(/^Z[1-5] · /, '') : detail, iso + '|hero', false) + '</div>' +
      zonePrompt +
      (longRunGuard(iso, day) || '') +
      '<button class="session-focus-open" data-focus-id="' + esc(r.id) + '">Focus session <span aria-hidden="true">↗</span></button>' +
      (isRaceRoad(r, iso) ? '' : paceTableHTML(r.table)) +
      '</section>'
    );
    const tickBtn = hero.querySelector('button.h-tick');
    if (tickBtn) tickBtn.addEventListener('click', () => {
      const ticking = !done[r.id];
      if (ticking) state.justTicked = r.id;   // animate on tick-on only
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
      render();
    }));
    const zoneBtn = hero.querySelector('[data-goto="ref"]');
    if (zoneBtn) zoneBtn.addEventListener('click', gotoZones);
    hero.querySelector('.session-focus-open').addEventListener('click', e => openSessionFocus(r, iso, e.currentTarget));
    wireRaceRoad(hero);
    countUp(hero.querySelector('.h-km'), km, iso);
    refreshCardGlass(hero, r, iso);
    const recap = window.RunProgress.debrief(runLogHistory(), iso, todayISO());
    if (recap && !editing) {
      hero.classList.add('has-recap');
      const dark = hero.querySelector('.hg'); if (dark) dark.remove();      // the recap has its own window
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
      /* one comparison, not two: the readback's own words join it (v6.2) */
      const cmp = list.querySelector('.recap-compare'), rb = list.querySelector('.recap-readback');
      if (cmp && rb) { if (rb.dataset.more) cmp.appendChild(el('<p>' + esc(rb.dataset.more) + '</p>')); rb.remove(); }
      rl.append(list, row);
      if (iso === today) bandRecap(hero, day, iso, recap.current);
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
    const size = romanSize(roman(week), 21, 40);   // XXVIII stays inside its ring
    return '<span class="seal" role="img" aria-label="Week ' + week + ' sealed: every planned run happened">' +
      '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="sl-splash" cx="50" cy="50" r="46"/><path class="sl-wax" d="' + edge + ' Z"/>' +
      '<circle class="sl-ring" cx="50" cy="50" r="35"/><circle class="sl-ring" cx="50" cy="50" r="24"/>' +
      '<path id="sl-arc-' + week + '" d="M50 20 A30 30 0 1 1 49.9 20" fill="none"/>' +
      '<text class="sl-legend"><textPath href="#sl-arc-' + week + '" textLength="186" lengthAdjust="spacing">' + esc(legend.toUpperCase().replace(/U/g, 'V')) + ' · ' + roman(week) + ' ·</textPath></text>' +
      '<text class="sl-num" x="50" y="' + (50 + size * 0.34).toFixed(1) + '" style="font-size:' + size.toFixed(1) + 'px">' + roman(week) + '</text></svg></span>';
  }

  /* ================= THE VIGIL: one place for the race ================
     Opened from the top bar's countdown. Above, the last moon: the 32
     nights to the race are one whole lunation and two nights over, so the
     nights themselves stand in a ring at their real phases. Below, the
     road: 42.2 km to scale in the light it will be run in. Everything is
     read from the plan, the log and the almanac; nothing is stored. */
  const VIGIL_NIGHTS = 32;
  function vigilState() {
    const today = todayISO(), race = PLAN.race.date, cd = DB.raceCountdown(today);
    const log = bankedLog(race), day = DB.buildDay(race);
    const sec = log && log.sec > 0 ? log.sec : null, km = log && log.km > 0 ? log.km : day.run ? day.run.run.km : 42.2;
    const run = !!sec || !!(day.run && bankedDone(race)[day.run.id]);
    const first = DB.addDays(race, 1 - VIGIL_NIGHTS);
    const skipped = !run && !!(day.run && getOvr(race).skip[day.run.id]);
    return { today, race, cd, sec, km, run, skipped, first, over: cd.past || run,
      mode: cd.past || run ? 'after' : cd.days === 0 ? 'day' : today < first ? 'wait' : 'ring' };
  }
  /* What is still to be run before the race: the plan's runs from today on
     that are neither recorded, skipped nor moved away, and the runs moved
     onto those days. A moved run counts where it now stands. */
  function vigilLeft(s) {
    let km = 0, runs = 0;
    for (let d = s.today; d < s.race; d = DB.addDays(d, 1)) {
      const o = getOvr(d);
      recordedRunsOn(d).forEach((r) => { if (!r.extra && !(r.recorded > 0) && !o.skip[r.id]) { km += r.km; runs++; } });
    }
    return { km: Math.round(km * 10) / 10, runs };
  }
  /* the gun by the clock at home, from the race city's own offset */
  function gunAtHome() {
    const [y, m, d] = PLAN.race.date.split('-').map(Number), pl = DB.skyPlace(PLAN.race.date);
    const utc = Date.UTC(y, m - 1, d) + (DB.parseHM(String(PLAN.race.gun)) - (pl ? pl.offsetMin : 0)) * 6e4;
    try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' }).format(utc); } catch (e) { return ''; }
  }
  /* The Advent wreath at the size of a drawing rather than a mark: laurel
     leaves with a lit and a shaded side, berries, candles that have burnt
     down by the days since their Sunday, and the leaves near a flame
     catching its light. The same rule as the small one on Today. */
  function vigilWreathSVG(s) {
    const days = s.over ? 0 : s.cd.days, f = (v) => v.toFixed(1);
    const lit = [1, 2, 3, 4].map((k) => days <= 7 * (5 - k));
    const centre = s.run || (!s.over && days === 0 && nowMin() >= DB.parseHM(String(PLAN.race.gun)));
    const cx = 110, cy = 96, rx = 82, ry = 25, items = [];
    /* the flames are their own drawing over the wreath, so their flicker
       repaints five small shapes and never two hundred leaves */
    let fires = '';
    const at = (deg) => { const a = deg * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a), (Math.sin(a) + 1) / 2]; };
    const stands = [112, 204, 292, 24].map((d, k) => { const [x, y, depth] = at(d); return { x, y: y - 2, depth, on: lit[k], burnt: lit[k] ? 7 * (4 - k) - days : 0 }; });
    items.push({ z: -99, svg: '<ellipse class="vw-shade" cx="' + cx + '" cy="' + (cy + 9) + '" rx="' + (rx + 17) + '" ry="' + (ry + 5) + '"/>' });
    items.push({ z: -98, svg: '<path class="vw-body" fill-rule="evenodd" d="M' + (cx - rx - 9) + ' ' + cy + ' a' + (rx + 9) + ' ' + (ry + 6) + ' 0 1 0 ' + 2 * (rx + 9) + ' 0 a' + (rx + 9) + ' ' + (ry + 6) + ' 0 1 0 ' + -2 * (rx + 9) + ' 0 Z M' + (cx - rx + 10) + ' ' + cy +
      ' a' + (rx - 10) + ' ' + (ry - 5) + ' 0 1 0 ' + 2 * (rx - 10) + ' 0 a' + (rx - 10) + ' ' + (ry - 5) + ' 0 1 0 ' + -2 * (rx - 10) + ' 0 Z"/>' });
    /* five rows of leaves round the ring, inner to outer; the crown row
       rides highest and catches most light */
    [[-9.5, 34, -34, 0], [-4.5, 40, -20, 2], [0.5, 44, 4, 4], [5.5, 46, 22, 2], [10.5, 46, 38, -1]].forEach(([off, n, lean, lift], ri) => {
      for (let i = 0; i < n; i++) {
        const sd = (k) => artSeed('vw:' + ri + ':' + i + ':' + k);
        const a = ((i + ri * 0.37) / n) * Math.PI * 2 + (sd('a') - 0.5) * 0.09, sn = Math.sin(a), depth = (sn + 1) / 2;
        const o = off + (sd('r') - 0.5) * 3, persp = 0.7 + depth * 0.36;
        const x = cx + (rx + o) * Math.cos(a), y = cy + (ry + o * 0.42) * sn - lift * persp;
        const tan = Math.atan2(ry * Math.cos(a), -rx * sn) * 180 / Math.PI;
        const turn = tan - lean * (0.6 + sd('t') * 0.8);
        const warm = stands.reduce((g, c) => g + (c.on ? Math.max(0, 1 - Math.hypot(x - c.x, (y - c.y) * 1.8) / 30) : 0), 0);
        const tone = Math.max(0, Math.min(5, Math.round(depth * 1.9 + lift * 0.3 + (sd('c') - 0.5) * 1.5 + warm * 2.1)));
        items.push({ z: y + lift * 0.6, svg: '<use href="#vw-leaf" class="vw-l' + tone + '" transform="translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(turn) + ') scale(' + (persp * (0.74 + sd('s') * 0.3)).toFixed(2) + ')"/>' });
      }
    });
    for (let i = 0; i < 9; i++) {
      const [x, y, depth] = at(i * 40 + 6 + artSeed('vwb' + i) * 16), r = 1.25 + depth * 0.7;
      items.push({ z: y + 4, svg: [[-1.5, 0.6], [1.5, 0.2], [0, -1.7]].map(([dx, dy]) => '<circle class="vw-berry" cx="' + f(x + dx * r) + '" cy="' + f(y - 4 + dy * r) + '" r="' + r.toFixed(2) + '"/><circle class="vw-glint" cx="' + f(x + dx * r - r * 0.3) + '" cy="' + f(y - 4 + dy * r - r * 0.35) + '" r="' + (r * 0.3).toFixed(2) + '"/>').join('') });
    }
    const candle = (x, base, h, w, on, red, k) => {
      const top = base - h, e = w * 0.17, L = x - w / 2, R = x + w / 2;
      let g = '<path class="vw-wax" fill="url(#vw-' + (red ? 'red' : 'wax') + ')" d="M' + f(L) + ' ' + f(top) + ' L' + f(L) + ' ' + f(base) + ' A' + f(w / 2) + ' ' + f(e) + ' 0 0 0 ' + f(R) + ' ' + f(base) + ' L' + f(R) + ' ' + f(top) + ' Z"/>';
      if (!on) g += '<path class="vw-dim" d="M' + f(L) + ' ' + f(top) + ' L' + f(L) + ' ' + f(base) + ' A' + f(w / 2) + ' ' + f(e) + ' 0 0 0 ' + f(R) + ' ' + f(base) + ' L' + f(R) + ' ' + f(top) + ' Z"/>';
      if (on) g += '<path fill="url(#vw-thru)" d="M' + f(L) + ' ' + f(top) + ' L' + f(L) + ' ' + f(top + h * 0.55) + ' L' + f(R) + ' ' + f(top + h * 0.55) + ' L' + f(R) + ' ' + f(top) + ' Z"/>' +
        '<path class="vw-drip" d="M' + f(R - 0.1) + ' ' + f(top) + ' V' + f(top + 8) + ' q-.3 2 -1.3 2 q-1 0 -1.1 -2.2 L' + f(R - 2.8) + ' ' + f(top + 1.4) + ' Z M' + f(L + 0.1) + ' ' + f(top) + ' V' + f(top + 4) + ' q.2 1.5 1 1.5 q.8 0 .9 -1.7 L' + f(L + 2.3) + ' ' + f(top + 1.2) + ' Z"/>';
      g += '<ellipse class="vw-rim" cx="' + f(x) + '" cy="' + f(top) + '" rx="' + f(w / 2) + '" ry="' + f(e) + '"/><ellipse class="vw-pool" cx="' + f(x) + '" cy="' + f(top + 0.2) + '" rx="' + f(w * 0.34) + '" ry="' + f(e * 0.62) + '"/>' +
        '<path class="vw-wick" d="M' + f(x) + ' ' + f(top) + ' q.1 -1.8 .5 -3.4"/>';
      if (on) {
        const y = top - 2;
        fires += '<g class="wr-flame" style="--k:' + k + '"><circle class="wr-halo" fill="url(#vw-halo)" cx="' + f(x + 0.4) + '" cy="' + f(y - 6) + '" r="25"/>' +
          '<path class="wr-fire" fill="url(#vw-fire)" d="M' + f(x + 0.4) + ' ' + f(y - 17) + ' c1.2 4 3.9 7.4 3.9 11.6 c0 3.4 -1.7 5.4 -3.9 5.4 c-2.2 0 -3.9 -2 -3.9 -5.4 c0 -4.2 2.7 -7.6 3.9 -11.6 Z"/>' +
          '<path class="wr-core" d="M' + f(x + 0.4) + ' ' + f(y - 10.5) + ' c.7 2.4 1.9 4.2 1.9 6.4 c0 1.7 -.8 2.6 -1.9 2.6 c-1.1 0 -1.9 -.9 -1.9 -2.6 c0 -2.2 1.2 -4 1.9 -6.4 Z"/></g>';
      }
      return '<g class="vw-candle' + (red ? ' centre' : '') + (on ? ' on' : '') + '">' + g + '</g>';
    };
    stands.forEach((c, k) => items.push({ z: c.y + 1, svg: candle(c.x, c.y, 34 + c.depth * 6 - Math.max(0, c.burnt) * 0.55, 8.4 + c.depth * 2.4, c.on, false, k) }));
    items.push({ z: cy - 1, svg: '<ellipse class="vw-dish" cx="' + cx + '" cy="' + (cy + 1) + '" rx="13" ry="4.2"/><ellipse class="vw-dish in" cx="' + cx + '" cy="' + cy + '" rx="9.4" ry="2.8"/>' + candle(cx, cy, 50, 11.5, centre, true, 4) });
    items.sort((p, q) => p.z - q.z);
    return { wreath: items.map((it) => it.svg).join(''), fires };
  }
  const VIGIL_DEFS = (() => {
    const g = (id, dir, st) => '<linearGradient id="' + id + '" ' + dir + '>' + st.map(([o, c]) => '<stop offset="' + o + '" class="' + c + '"/>').join('') + '</linearGradient>';
    const r = (id, st) => '<radialGradient id="' + id + '">' + st.map(([o, c]) => '<stop offset="' + o + '" class="' + c + '"/>').join('') + '</radialGradient>';
    return '<svg class="vg-defs" width="0" height="0" aria-hidden="true"><defs>' +
      g('vw-wax', 'x1="0" x2="1"', [[0, 'ww0'], [.34, 'ww1'], [.7, 'ww2'], [1, 'ww3']]) + g('vw-red', 'x1="0" x2="1"', [[0, 'wr0'], [.3, 'wr1'], [.66, 'wr2'], [1, 'wr3']]) +
      g('vw-thru', 'x1="0" x2="0" y1="0" y2="1"', [[0, 'vt0'], [1, 'vt1']]) + g('vw-fire', 'x1="0" x2="0" y1="0" y2="1"', [[0, 'vf0'], [.45, 'vf1'], [1, 'vf2']]) +
      r('vw-halo', [[0, 'va0'], [.36, 'va1'], [1, 'va2']]) + r('vg-limb', [[.45, 'vm0'], [.82, 'vm1'], [1, 'vm2']]) + r('vg-glow', [[0, 'vh0'], [.5, 'vh1'], [1, 'vh2']]) + r('vg-red', [[0, 'vr0'], [.45, 'vr1'], [1, 'vr2']]) +
      '<g id="vw-leaf"><path class="lf-a" d="M0 0 C2.4 -4.4 8.6 -4.6 14 0 Z"/><path class="lf-b" d="M0 0 C2.4 4.4 8.6 4.6 14 0 Z"/><path class="lf-r" d="M.6 0 L12.6 0"/></g>' +
      /* the seas, on a disc of radius ten: what makes a white circle the moon */
      '<g id="vg-seas">' + [[-2.9, -4.6, 2.9, 2.7], [-6.1, -.6, 2.2, 3.9], [-3.6, .2, 1.9, 1.5], [1.4, -4.4, 1.9, 1.7], [3.7, -1.7, 2.4, 1.9], [5.9, 1.4, 1.4, 2.1], [3.5, 1.9, 1, .9], [-2.6, 3.4, 2.2, 1.5], [-5.6, 4, 1.2, 1.1], [7.1, -3.5, .8, 1.1]]
        .map(([x, y, a, b]) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '"/>').join('') + '</g>' +
      '</defs></svg>';
  })();
  /* the ring: the first night a step past the top, the race night at the
     top, so tonight's mark goes round once like a hand and arrives */
  function vigilRingSVG(s) {
    const C = 180, R = 156, f = (v) => v.toFixed(1);
    const pos = (i, r) => { const a = ((i + 1) / VIGIL_NIGHTS) * Math.PI * 2 - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
    let bezel = '', glows = '', moons = '', marks = '';
    const tonight = s.mode === 'after' ? -1 : DB.daysBetween(s.first, s.today);
    for (let i = 0; i < VIGIL_NIGHTS; i++) {
      const iso = DB.addDays(s.first, i), mp = DB.moonPhase(iso), race = i === VIGIL_NIGHTS - 1, sunday = DB.dayIndex(iso) === 6;
      const [x1, y1] = pos(i, 136), [x2, y2] = pos(i, 132.5);
      /* the rule stops short of a Sunday's figure, as a watch's track does */
      const [ax, ay] = pos(i - (!i || DB.dayIndex(iso) === 0 ? 0.38 : 1), 136), [bx, by] = pos(i - (sunday ? 0.62 : 0), 136);
      bezel += '<path class="vg-rule" d="M' + f(ax) + ' ' + f(ay) + ' A136 136 0 0 1 ' + f(bx) + ' ' + f(by) + '"/>';
      if (!sunday) bezel += '<path class="vg-tick" d="M' + f(x1) + ' ' + f(y1) + ' L' + f(x2) + ' ' + f(y2) + '"/>';
      /* the Sundays carry their date: one candle of the wreath each */
      if (sunday && i !== tonight) { const [tx, ty] = pos(i, 132); bezel += '<text class="vg-num' + (race ? ' race' : '') + '" x="' + f(tx) + '" y="' + f(ty + 4.4) + '">' + Number(iso.slice(8)) + '</text>'; }
      const now = i === tonight, spent = s.mode === 'after' ? !race : i < tonight, wait = s.mode === 'wait';
      const [x, y] = pos(i, R), r = now ? 14.5 : 10.4;
      const cls = 'vg-moon' + (now ? ' tonight' : spent ? ' spent' : wait ? ' wait' : ' to-come') + (race ? ' race' : '');
      if (race && !wait) glows += '<circle class="vg-raceglow" cx="' + f(x) + '" cy="' + f(y) + '" r="30" fill="url(#vg-red)"/>';
      else if (now) glows += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(16 + 14 * mp.lit) + '" fill="url(#vg-glow)"/>';
      moons += '<g class="' + cls + '" style="--i:' + i + '">' + moonSVG(x, y, r, mp, 'vg-mo') +
        '<use href="#vg-seas" transform="translate(' + f(x) + ' ' + f(y) + ') scale(' + (r / 10).toFixed(2) + ')"/><circle fill="url(#vg-limb)" cx="' + f(x) + '" cy="' + f(y) + '" r="' + r + '"/></g>';
      if (now) marks = '<circle class="vg-mark" style="--n:' + i + '" cx="' + f(x) + '" cy="' + f(y) + '" r="19"/>';
    }
    /* the middle: the days, or on the day itself the clock to the gun */
    const gun = DB.parseHM(String(PLAN.race.gun)), n = nowMin();
    const hm = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
    let big, cap;
    if (s.mode === 'after' && !s.run) { big = fmtShort(s.race); cap = s.skipped ? 'not run' : 'not recorded'; }
    else if (s.mode === 'after') { big = s.sec ? recordTime(s.sec) : '42.2'; cap = s.sec ? loggedDistance(s.km) + ' km' : 'km'; }
    else if (s.mode === 'day') { big = hm(Math.abs(gun - n)); cap = n < gun ? 'to the gun' : 'since the gun'; }
    else { big = String(s.cd.days); cap = s.cd.days === 1 ? 'day to the gun' : 'days to the gun'; }
    const size = big.length <= 2 ? 112 : big.length === 3 ? 88 : big.length <= 5 ? 74 : 56;
    const w = vigilWreathSVG(s), at = '<g transform="translate(' + f(C - 110 * 0.76) + ' 190) scale(.76)">', layer = (cls, g) => '<svg class="' + cls + '" viewBox="0 0 360 360">' + g + '</svg>';
    return { big, cap, svg: '<div class="vg-dial" aria-hidden="true">' + layer('vg-ring',
      '<circle class="vg-pool" cx="' + C + '" cy="' + C + '" r="150" fill="url(#vg-glow)"/>' + bezel + glows + moons + marks +
      '<text class="vg-big" x="' + C + '" y="' + f(115 + size * 0.35) + '" font-size="' + size + '">' + esc(big) + '</text>' +
      '<text class="vg-cap" x="' + C + '" y="' + f(115 + size * 0.35 + 22) + '">' + esc(cap) + '</text>') +
      layer('vg-wreath', at + w.wreath + '</g>') + layer('vg-fires', at + w.fires + '</g>') + '</div>' };
  }
  function vigilTopHTML(s) {
    const ring = vigilRingSVG(s), left = vigilLeft(s);
    let full = '';                         // the next full moon before the race
    for (let d = DB.addDays(s.today, 1); d < s.race && !full; d = DB.addDays(d, 1)) if (Math.abs(DB.moonPhase(d).phase - 0.5) <= 0.5 / 29.53) full = d;
    const fig = (v, l, cls) => '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + l + '</dt><dd>' + esc(v) + '</dd></div>';
    const date = fmtShort(s.race).replace(/ .*/, '') + ' ' + MONTH_NAMES[Number(s.race.slice(5, 7)) - 1] + ' ' + s.race.slice(0, 4);
    const long = (iso) => Number(iso.slice(8)) + ' ' + MONTH_NAMES[Number(iso.slice(5, 7)) - 1];
    let line, figs;
    if (s.mode === 'after') {
      const j = DB.trainingJourney(getDone, getRunLogEntry, s.today, runMoves);
      line = s.run ? 'Run on ' + date + '.' : s.skipped ? 'The race was on ' + date + '.' : 'The race was on ' + date + '.';
      figs = fig(Math.round(j.recorded).toLocaleString('en-GB'), 'km in the block') + fig(String(j.runs), 'runs in the block') +
        (s.sec ? fig(DB.paceOf(s.km, s.sec), 'per km, the race', 'gun') : fig(PLAN.race.gun, 'the gun', 'gun'));
    } else {
      line = s.mode === 'wait' ? 'The first of the last ' + VIGIL_NIGHTS + ' moons lights on ' + long(s.first) + '.'
        : s.mode === 'day' ? 'Tonight’s moon was the last of ' + VIGIL_NIGHTS + '.'
        : 'Tonight: ' + moonName(DB.moonPhase(s.today)).toLowerCase() + '.' + (full ? ' Full ' + (moonName(DB.moonPhase(s.today)) === 'Full moon' ? 'again ' : '') + 'on ' + long(full) + '.' : '');
      const rr = DB.buildDay(s.race).run;
      figs = (s.mode === 'day' ? fig(String(rr.run.km), 'km to run today') + fig(String((rr.run.gelsAt || []).length), 'gels to carry')
        : fig(String(left.km), 'km to race day') + fig(String(left.runs), left.runs === 1 ? 'run to race day' : 'runs to race day')) +
        fig(PLAN.race.gun, 'the gun, ' + gunAtHome() + ' UK', 'gun');
    }
    if (s.mode === 'day') line = '';
    return '<h2 class="vg-sr" id="vg-title">' + esc(s.mode === 'after' ? line + (s.sec ? ' Time ' + ring.big + '.' : '') : ring.big + ' ' + ring.cap) + '</h2>' + ring.svg +
      '<div class="vg-under">' + (line ? '<p class="vg-line"' + (s.mode === 'after' ? ' aria-hidden="true"' : '') + '>' + esc(line) + '</p>' : '') + '<dl class="vg-figs">' + figs + '</dl>' + (s.mode === 'after' && !s.run && !s.skipped ? '<button class="vg-log">Log the race<span aria-hidden="true">↗</span></button>' : '') + '</div>';
  }

  /* ---- the road ----
     One source with the run card: the pace, the gels and the table are race
     day's own block (re-paced by the half when it has set another pace), and
     the kilometre at any minute is raceClock turned round. */
  const ROAD_K = 34, ROAD_TOP = 104;
  function raceRoad() {
    const iso = PLAN.race.date, r = DB.buildDay(iso).run;
    if (!r || !r.table || !r.run.gelsAt) return null;
    const wk = DB.weekNumber(iso), sp = (PLAN.blocks[0].specialWeeks || {})[wk], src = sp && sp.days[DB.dayIndex(iso)];
    const entry = src && src.blocks.find((b) => b.repace);
    if (!entry) return null;
    const LEN = 42.195, HALF = 21.0975, pace = DB.parsePace(r.run.estPace), sw = entry.repace.swing;
    const clock = (km) => DB.raceClock(pace, sw, km), half = clock(HALF), finish = clock(LEN);
    const kmAt = (sec) => sec <= half ? Math.max(0, sec / (pace + sw)) : Math.min(LEN, HALF + (sec - half) / (pace - sw));
    const secs = (t) => t.split(':').map(Number).reduce((n, x) => n * 60 + x, 0);
    const place = DB.skyPlace(iso), st = DB.sunTimes(iso, place.lat, place.lon, place.offsetMin);
    const tod = (sec) => DB.fmtHM(Math.floor(r.startMin + sec / 60) % 1440);
    return { iso, r, start: r.startMin, finish, kmAt, clock, place, st, tod, LEN,
      splits: r.table.rows.map(([label, t, cue]) => ({ label, t, cue, sec: secs(t), km: /half/i.test(label) ? HALF : Math.min(LEN, parseFloat(label) >= 42 ? LEN : parseFloat(label)), at: tod(secs(t)) })),
      gels: r.run.gelsAt.map((m, k) => ({ k, sec: m * 60, km: kmAt(m * 60), at: DB.fmtHM((r.startMin + m) % 1440) })),
      sunrise: { sec: (st.rise - r.startMin) * 60, km: kmAt((st.rise - r.startMin) * 60) } };
  }
  const roadY = (km) => ROAD_TOP + km * ROAD_K;
  /* a slow bend that is only the drawing's: distance is measured straight down */
  const roadX = (y) => 6 * Math.sin(y / 88) + 3.4 * Math.sin(y / 37 + 1.3);
  function roadArtSVG(rd, H, light) {
    const f = (v) => v.toFixed(1), yF = roadY(rd.LEN), y0 = roadY(0), W = 7, GEL = -35, STONE = 22;
    const edge = (dx, a, b) => { let d = ''; for (let y = a; ; y += 6) { const t = Math.min(y, b); d += (d ? ' L' : 'M') + f(roadX(t) + dx) + ' ' + f(t); if (t >= b) break; } return d; };
    let stars = '', verge = '', ticks = '', rays = '', stones = '';
    for (let i = 0; i < 46; i++) stars += '<circle class="vr-star" cx="' + f(artSeed('vr' + i) * 100) + '%" cy="' + f(artSeed('vry' + i) * (y0 + 10)) + '" r="' + (0.4 + artSeed('vrr' + i) * 0.75).toFixed(2) + '" style="opacity:' + ((1 - artSeed('vry' + i) * 0.8) * 0.85).toFixed(2) + '"/>';
    /* hachures off both verges, as a road was cut on a copper plate: long
       and close on the shaded side, short on the lit one */
    for (let y = y0 + 3, i = 0; y < yF - 2; y += 3, i++) {
      const x = roadX(y), l = 1.5 + artSeed('vv' + i) * 2.5, m = 3.5 + artSeed('vw' + i) * 5 + 2 * Math.sin(y / 23);
      if (i % 2) verge += 'M' + f(x - W - 4.5) + ' ' + f(y) + ' l' + f(-l) + ' ' + f(l * 0.35);
      verge += 'M' + f(x + W + 4.5) + ' ' + f(y) + ' l' + f(m) + ' ' + f(m * 0.35);
    }
    for (let k = 1; k <= 42; k++) { const y = roadY(k), x = roadX(y); ticks += 'M' + f(x - W) + ' ' + f(y) + ' h3.5 M' + f(x + W - 3.5) + ' ' + f(y) + ' h3.5'; }
    /* the sun on the horizon at the metre it rises, in an engraved glory */
    const sy = roadY(rd.sunrise.km), sx = roadX(sy), SR = 25;
    for (let i = 0; i < 120; i++) {
      const a = ((i + 0.5) / 120) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), l = i % 4 === 0 ? 150 : i % 2 ? 26 : 74;
      rays += 'M' + f(sx + (SR + 6) * c) + ' ' + f(sy + (SR + 6) * n) + ' L' + f(sx + (SR + 6 + l) * c) + ' ' + f(sy + (SR + 6 + l) * n);
    }
    /* milestones stand on the right and gels on the left, in line with one
       another, each tied across the road at its own metre */
    rd.splits.forEach((p) => {
      const y = roadY(p.km), x = roadX(y), fin = p.km >= rd.LEN, X = STONE;
      if (fin) return;
      stones += '<path class="vr-tie" d="M' + f(x + W) + ' ' + f(y) + ' H' + X + '"/><path class="vr-tie on" d="M' + f(x - W) + ' ' + f(y) + ' h' + 2 * W + '"/>';
      const lab = /half/i.test(p.label) ? '½' : String(parseFloat(p.label));
      stones += '<g class="vr-stone"><path class="gr" d="M' + (X - 5) + ' ' + f(y + 15.6) + ' h39 M' + (X - 1) + ' ' + f(y + 18) + ' h30 M' + (X + 6) + ' ' + f(y + 20.4) + ' h19"/><path class="bk" d="M' + X + ' ' + f(y + 15) + ' V' + f(y - 4) + ' a14 13.4 0 0 1 28 0 V' + f(y + 15) + ' Z"/>' +
        '<path class="sh" d="M' + (X + 22.4) + ' ' + f(y - 12) + ' V' + f(y + 14.4) + ' M' + (X + 24.2) + ' ' + f(y - 10) + ' V' + f(y + 14.4) + ' M' + (X + 26) + ' ' + f(y - 7) + ' V' + f(y + 14.4) + '"/><path class="in" d="M' + (X + 2.4) + ' ' + f(y + 14.6) + ' V' + f(y - 4) + ' a11.6 11 0 0 1 9 -10.6"/>' +
        '<text x="' + (X + 13) + '" y="' + f(y + 6.6) + '">' + lab + '</text></g>';
    });
    rd.gels.forEach((g) => {
      const y = roadY(g.km), x = roadX(y), X = GEL;
      stones += '<path class="vr-tie" d="M' + f(x - W) + ' ' + f(y) + ' H' + (X + 12) + '"/><path class="vr-tie on" d="M' + f(x - W) + ' ' + f(y) + ' h' + 2 * W + '"/><g class="vr-gel"><path d="M' + (X - 12.5) + ' ' + f(y + 1) + ' c-.6 -7 5 -11.4 12 -11.6 c7.6 -.2 13.4 4 13.2 10.8 c-.2 6.8 -5.4 10.2 -12.8 10.2 c-7 0 -11.8 -3 -12.4 -9.4 Z"/>' +
        '<text x="' + X + '" y="' + f(y + 4) + '">' + roman(g.k + 1) + '</text></g>';
    });
    const xF = roadX(yF), x0 = roadX(y0);
    /* the road itself brightens as the day does */
    const bed = light.filter((q, i) => q.y >= y0 - 16 && i % 2 === 0).map((q) => '<stop offset="' + ((q.y - y0) / (yF - y0)).toFixed(3) + '" style="stop-color:color-mix(in srgb, var(--text) ' + Math.min(94, 34 + q.g * 210).toFixed(0) + '%, var(--chrome-bg))"/>').join('');
    return '<svg class="vr-art" aria-hidden="true" width="100%" height="' + H + '"><defs><linearGradient id="vr-bed" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + f(y0) + '" y2="' + f(yF) + '">' + bed + '</linearGradient>' +
      '<radialGradient id="vr-ray" gradientUnits="userSpaceOnUse" cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + (SR + 156) + '"><stop offset=".17" class="vy0"/><stop offset=".5" class="vy1"/><stop offset="1" class="vy2"/></radialGradient></defs>' +
      '<g>' + stars + '</g><g class="vr-at"><circle cx="' + f(sx) + '" cy="' + f(sy) + '" r="150" fill="url(#vg-red)"/><path class="vr-rays" d="' + rays + '"/></g>' +
      '<path class="vr-hz" d="M0 ' + f(sy) + ' H2000"/>' +
      '<g class="vr-at"><circle class="vr-sun" cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + SR + '"/><circle class="vr-sunrim" cx="' + f(sx) + '" cy="' + f(sy) + '" r="' + (SR + 3) + '"/>' +
      '<path class="vr-verge" d="' + verge + '"/><path class="vr-cut" d="' + edge(0, y0, yF - 1) + '"/><path class="vr-bed" stroke="url(#vr-bed)" d="' + edge(0, y0, yF) + '"/>' +
      '<path class="vr-edge" d="' + edge(-W - 3.2, y0, yF) + ' ' + edge(W + 3.2, y0, yF) + '"/><path class="vr-km" d="' + ticks + '"/><g class="vr-you"></g>' +
      '<path class="vr-line" d="M' + f(x0 - W - 7) + ' ' + f(y0) + ' h' + 2 * (W + 7) + '"/><path class="vr-line" d="M' + f(xF - W - 7) + ' ' + f(yF) + ' h' + 2 * (W + 7) + '"/>' +
      stones + '<g class="vr-here"></g></g></svg>';
  }
  function raceRoadHTML(rd) {
    if (!rd) return '';
    const H = Math.ceil(roadY(rd.LEN)) + 96;
    /* the ground is the sky: its light at the minute each half kilometre is reached */
    let stops = '';
    const light = [];
    for (let y = 0; y <= H; y += 16) {
      const km = (y - ROAD_TOP) / ROAD_K, sec = km <= 0 ? km * (rd.clock(1)) : km <= rd.LEN ? rd.clock(km) : rd.finish + (km - rd.LEN) * rd.clock(1);
      const g = Math.max(0, skyGlow(rd.st, rd.start + sec / 60) - 0.02);
      light.push({ y, g });
      stops += ', color-mix(in srgb, var(--text) ' + (g * 100).toFixed(1) + '%, var(--chrome-bg)) ' + y + 'px';
    }
    const [name, pace] = String(rd.r.table.title).split(' — '), title = name.charAt(0) + name.slice(1).toLowerCase();
    const mp = DB.moonPhase(rd.iso), up = DB.moonUp(rd.iso, rd.start, rd.place);
    const f = rd.r.run.fromHalf;
    return '<header class="vr-head"><h2>' + esc(title) + '</h2><p class="vr-pace">' + tt(pace || '') + '</p>' +
      '<p class="vr-sub">' + (f && savedHalfSec() ? 'Paced from your ' + esc(recordTime(savedHalfSec())) + ' half. ' : '') + rd.gels.length + ' gels, one every ' + PLAN.gels.raceInterval + '\u00a0min. Drawn to scale, in race morning’s light.</p>' +
      (up ? '<svg class="vr-moon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="url(#vg-glow)"/><g class="vg-moon">' + moonSVG(24, 24, 11, mp, 'vg-mo') + '<use href="#vg-seas" transform="translate(24 24) scale(1.1)"/><circle fill="url(#vg-limb)" cx="24" cy="24" r="11"/></g></svg>' : '') + '</header>' +
      '<div class="vr-now" hidden></div>' +
      '<div class="vr-plate" style="height:' + H + 'px;background:linear-gradient(180deg' + stops + ')">' + roadArtSVG(rd, H, light) +
      '<p class="vr-row start" style="top:' + roadY(0) + 'px"><span class="vr-place">Solomou Square</span><b>' + esc(PLAN.race.gun) + '</b> <span>the gun</span></p>' +
      '<p class="vr-row rise" style="top:' + roadY(rd.sunrise.km).toFixed(1) + 'px"><b>' + DB.fmtHM(rd.st.rise) + '</b> <span>sunrise, km ' + rd.sunrise.km.toFixed(1) + '</span></p>' +
      '<ol class="vr-splits" aria-label="Splits">' + rd.splits.map((p) =>
        '<li class="vr-row' + (p.km >= rd.LEN ? ' fin' : '') + '" data-sec="' + p.sec + '" style="top:' + roadY(p.km).toFixed(1) + 'px">' + (p.km >= rd.LEN ? '<i class="vr-laurel" aria-hidden="true">' + emblemSVG('laurel') + '</i>' : '') +
        '<span class="vg-sr">' + esc(/^[\d.]+$/.test(p.label) ? p.label + ' km' : p.label) + ' </span><b>' + esc(p.t) + '</b> <span class="vr-tod">at ' + p.at + '</span><p>' + tt(p.cue) + '</p></li>').join('') + '</ol>' +
      '<ol class="vr-gels" aria-label="Gels">' + rd.gels.map((g) =>
        '<li data-sec="' + g.sec + '" style="top:' + roadY(g.km).toFixed(1) + 'px"><span class="vg-sr">Gel ' + (g.k + 1) + ' </span><b>' + g.at + '</b><small>km ' + g.km.toFixed(1) + '</small></li>').join('') + '</ol></div>';
  }
  /* during the race, where the plan has you this minute */
  function paintRoadNow(dlg, rd) {
    if (!rd) return null;
    const s = vigilState(), n = nowMin(), sec = (n - rd.start) * 60;
    const live = s.mode === 'day' && sec >= 0 && sec < rd.finish, bar = dlg.querySelector('.vr-now'), you = dlg.querySelector('.vr-you'), here = dlg.querySelector('.vr-here');
    dlg.querySelectorAll('.vr-plate li').forEach((li) => { li.classList.toggle('past', live && Number(li.dataset.sec) <= sec); li.classList.remove('next'); });
    bar.hidden = !live; you.innerHTML = here.innerHTML = '';
    if (!live) return null;
    const km = rd.kmAt(sec), y = roadY(km), x = roadX(y);
    const sp = rd.splits.find((q) => q.sec > sec), g = rd.gels.find((q) => q.sec + GEL_HOLD * 60 > sec);
    [['.vr-splits', sp], ['.vr-gels', g]].forEach(([q, it]) => { const li = it && dlg.querySelector(q + ' li[data-sec="' + it.sec + '"]'); if (li) li.classList.add('next'); });
    you.innerHTML = '<path class="run" d="M' + roadX(roadY(0)).toFixed(1) + ' ' + roadY(0) + (() => { let d = ''; for (let t = roadY(0); t < y; t += 6) d += ' L' + roadX(t).toFixed(1) + ' ' + t.toFixed(1); return d; })() + ' L' + x.toFixed(1) + ' ' + y.toFixed(1) + '"/>';
    here.innerHTML = '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="40" fill="url(#vg-red)"/><circle class="dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7"/>';
    bar.innerHTML = '<b>km ' + km.toFixed(1) + '</b><span>by the plan at ' + DB.fmtHM(n) + '</span><small>' +
      [g ? { s: g.sec, h: '<span class="nb">Gel ' + roman(g.k + 1) + ' <b>' + g.at + '</b></span>' } : 0, sp ? { s: sp.sec, h: '<span class="nb">' + (sp.km >= rd.LEN ? 'Finish' : /half/i.test(sp.label) ? 'Half' : esc(sp.label)) + ' <b>' + sp.at + '</b></span>' } : 0]
        .filter(Boolean).sort((a, b) => a.s - b.s).map((q) => q.h).join(' ') + '</small>';
    return y;
  }
  /* The countdown screen. `section` 'road' opens it at the road. In race
     week the countdown itself opens there too: by then the splits are what
     is wanted, and the ring is one scroll or one tap above. */
  function openRace(section, trigger) {
    if (document.querySelector('.vigil')) return;
    const rd = raceRoad(), first = vigilState();
    let painted = first.today;
    const dlg = el('<dialog class="vigil" aria-label="The race">' + VIGIL_DEFS +
      '<header class="vg-bar"><nav aria-label="The race">' + '<button data-to="top">Countdown</button>' + (rd ? '<button data-to="road">The road</button>' : '') + '</nav>' +
      '<button class="focus-close" aria-label="Close" autofocus>✕</button></header>' +
      '<div class="vg-scroll"><section class="vg-top" aria-labelledby="vg-title">' + vigilTopHTML(first) + '</section>' +
      (rd ? '<section class="vg-road" aria-label="The road">' + raceRoadHTML(rd) + '</section>' : '') + '</div></dialog>');
    const scroller = dlg.querySelector('.vg-scroll'), road = dlg.querySelector('.vg-road'), tabs = [...dlg.querySelectorAll('.vg-bar nav button')];
    /* lock the page where it is; Focus underneath has already done so */
    const owned = !focusedSession, y0 = window.scrollY, style0 = document.body.getAttribute('style');
    if (owned) Object.assign(document.body.style, { position: 'fixed', top: -y0 + 'px', width: '100%' });
    document.body.appendChild(dlg);
    dlg.showModal();
    const jump = (to, smooth) => scroller.scrollTo({ top: to === 'road' && road ? road.offsetTop : 0, behavior: smooth && motionOK() ? 'smooth' : 'instant' });
    const onScroll = () => {
      const at = road && scroller.scrollTop > road.offsetTop - scroller.clientHeight * 0.45 ? 'road' : 'top';
      tabs.forEach((b) => { if (b.dataset.to === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      /* the nights are lit once, when the ring is first seen */
      if (at === 'top' && scroller.scrollTop < 120) dlg.classList.add('lit');
    };
    const here = paintRoadNow(dlg, rd);
    if (section === 'road') { if (here != null) scroller.scrollTo({ top: road.offsetTop + dlg.querySelector('.vr-plate').offsetTop + here - scroller.clientHeight * 0.45, behavior: 'instant' }); else jump('road'); }
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    tabs.forEach((b) => b.addEventListener('click', () => jump(b.dataset.to, true)));
    /* the minute: the day's own clock and the runner's place; a new date redraws the ring */
    let timer = 0;
    const tick = () => {
      const s = vigilState();
      if (s.today !== painted || s.mode === 'day') { painted = s.today; dlg.classList.add('still'); dlg.querySelector('.vg-top').innerHTML = vigilTopHTML(s); }
      paintRoadNow(dlg, rd);
    };
    (function next() { timer = setTimeout(() => { if (!document.hidden) tick(); next(); }, 60000 - (Date.now() % 60000) + 60); })();
    const wake = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', wake);
    let closing = false;
    const close = () => { if (closing) return; closing = true; if (motionOK()) { dlg.classList.add('closing'); setTimeout(() => dlg.close(), 180); } else dlg.close(); };
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.querySelector('.focus-close').addEventListener('click', close);
    let toLog = false;
    dlg.querySelector('.vg-top').addEventListener('click', (e) => { if (e.target.closest('.vg-log')) { toLog = true; close(); } });
    /* pulled down from the top, it goes back down */
    let tx = 0, ty = null;
    scroller.addEventListener('touchstart', (e) => { ty = e.touches.length === 1 && scroller.scrollTop <= 0 ? e.touches[0].clientY : null; tx = e.touches[0].clientX; }, { passive: true });
    scroller.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (ty !== null && scroller.scrollTop <= 0 && t.clientY - ty > 110 && Math.abs(t.clientX - tx) < 70) close(); ty = null; }, { passive: true });
    dlg.addEventListener('close', () => {
      clearTimeout(timer); document.removeEventListener('visibilitychange', wake);
      dlg.remove();
      if (owned) { if (style0 === null) document.body.removeAttribute('style'); else document.body.setAttribute('style', style0); window.scrollTo({ top: y0, behavior: 'instant' }); }
      if (toLog) { openRunLog(PLAN.race.date); return; }
      /* a minute's re-render may have replaced the button it came from */
      const back = trigger && trigger.isConnected ? trigger : document.querySelector('.session-focus .race-road-open, #view .race-road-open') || document.getElementById('hdr-count');
      if (back) back.focus({ preventScroll: true });
    }, { once: true });
  }
  /* The race's table is read on the road; what stays on the card is the way
     in, and the same rows for a screen reader. */
  function raceRoadButton(block) {
    return '<button class="race-road-open">Splits and gels <span aria-hidden="true">↗</span></button><div class="vg-sr">' + paceTableHTML(block.table) + '</div>';
  }
  const isRaceRoad = (block, iso) => iso === PLAN.race.date && !!block.table && !!(block.run && block.run.gelsAt);
  function wireRaceRoad(root) {
    const b = root.querySelector('.race-road-open');
    if (b) b.addEventListener('click', (e) => openRace('road', e.currentTarget));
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
  function sessionSegs(r, kmTotal, pace) {
    const t = String(r.title || ''), d = String(r.detail || '');
    const fmt = (n) => (n === Math.round(n) ? String(n) : n.toFixed(1));
    const segs = [], range = (x, y) => (x === y ? String(x) : x + '–' + y);
    /* the title decides before the class does: the dress rehearsal is a hard
       day by class, and still a long run that finishes at marathon pace */
    const mp = DB.mpShape(t, kmTotal);
    if (mp) {
      const at = ' at MP ' + (pace || mp.pace);
      if (mp.kind === 'tail') {
        const firm = kmTotal - mp.fromLate + 1, soft = mp.fromLate - mp.from;
        segs.push({ k: 'long', u: mp.from - 1 });
        if (soft) segs.push({ k: 'mp soft', u: soft });
        segs.push({ k: 'mp', u: firm });
        return { segs, unit: 'km', kind: 'l', cap: 'km ' + range(1, mp.from - 1) + ' easy · ' + (soft ? 'from km ' + range(mp.from, mp.fromLate) : 'km ' + range(mp.from, fmt(kmTotal))) + at };
      }
      if (mp.kind === 'block') {
        const side = (kmTotal - mp.hi) / 2, soft = mp.hi - mp.lo;
        segs.push({ k: 'long', u: side });
        if (soft) segs.push({ k: 'mp soft', u: soft / 2 });
        segs.push({ k: 'mp', u: mp.lo });
        if (soft) segs.push({ k: 'mp soft', u: soft / 2 });
        segs.push({ k: 'long', u: side });
        return { segs, unit: 'km', kind: 'l', cap: range(mp.lo, mp.hi) + ' km' + at + ', mid-run' };
      }
      const easy = (kmTotal - mp.reps * mp.repKm) / (mp.reps + 1);
      if (!(easy > 0)) return null;
      for (let j = 0; j < mp.reps; j++) segs.push({ k: 'long', u: easy }, { k: 'mp', u: mp.repKm });
      segs.push({ k: 'long', u: easy });
      return { segs, unit: 'km', kind: 'l', cap: mp.reps + ' × ' + mp.repKm + ' km' + at + ' within ' + fmt(kmTotal) + ', spacing yours' };
    }
    const rep = DB.runClass(r) === 'quality' ? DB.repSpec(t) : null;
    if (!rep) return null;
    const n = rep.n, min = rep.min;
    const wuM = d.match(/warm up (\d+) min/i), wu = wuM ? Number(wuM[1]) : 0;
    const zone = rep.zone === 3 ? 'MP' : 'Z4';
    const rest = Math.max(0, (r.endMin - r.startMin) - wu - n * min);
    if (wu) segs.push({ k: 'easy', u: wu });
    for (let j = 0; j < n; j++) { if (j) segs.push({ k: 'jog' }); segs.push({ k: 'hard', u: min }); }
    if (rest > 0) segs.push({ k: 'easy', u: rest });
    return { segs, unit: 'min', kind: 'q', cap: (wu ? wu + '′ easy · ' : '') + (n > 1 ? n + ' × ' + min + '′ ' + zone + ', jog between' : min + '′ ' + zone) + ' · easy to ' + fmt(kmTotal) + '\u00a0km' };
  }
  function sessionShapeHTML(r, kmTotal, quiet, opts) {
    opts = opts || {};
    const sh = sessionSegs(r, kmTotal, opts.iso && DB.mpShape(r.title, kmTotal) ? mpPaceFor(opts.iso).pace : '');
    if (!sh) return '';
    if (opts.segs) return sh.segs;
    /* on the run card the MP line above already says a long run's shape in words */
    const wordless = quiet && sh.kind === 'l' && !opts.caption;
    /* the run card's window stands beside its distance; here, only the words */
    if (opts.words) return wordless ? '' : '<p class="sess-shape words">' + tt(sh.cap) + '</p>';
    return '<figure class="sess-shape ' + sh.kind + '" role="img" aria-label="' + esc('Session shape: ' + sh.cap) + '">' +
      glassWindowHTML(sh.segs, opts) + (wordless ? '' : '<figcaption>' + tt(sh.cap) + '</figcaption>') + '</figure>';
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

  /* The logged run's window (v6.0), the whole width of its card: one light a
     kilometre, or the session's own shape when it has one — grisaille for an
     easy run, white for a long one, red for the hard work. Wide lights carry
     two lancets under an oculus, as real tracery does, the heads step up to
     the middle, and what comes through falls on the ruled line beneath.
     Gradients only: nothing here is blurred. */
  /* The marathon's own window (v6.2): forty-two lights and a sliver, a light
     a kilometre, in five-kilometre bays under one arch, with a small round
     light over each kilometre a gel is taken at. Dark until the gun; lit by
     the plan's pace through the morning; once it is run, each light is as
     bright as its kilometre was quick, where the watch's splits are kept. */
  function marathonGlassHTML(r, o) {
    /* the wide window of a Perpendicular church: a four-centred arch, its
       shoulder and its crown struck from two centres on one line, so there
       is no kink where they meet; moulded jambs down to the sill */
    const id = 'mw' + (++glassSeq), f = (v) => v.toFixed(1), W = 360, B = o.tall ? 238 : 196, N = 42.195, PIER = 3.6, GAP = 0.9, L = 13, R0 = 347;
    const spring = B - (o.tall ? 94 : 52), r1 = 80, r2 = 520, th = 55 * Math.PI / 180, kx = r1 * (1 - Math.cos(th)), c2x = r1 + (r2 - r1) * Math.cos(th), c2y = (r2 - r1) * Math.sin(th);
    const rise = (v) => (v <= 0 ? 0 : v < kx ? Math.sqrt(r1 * r1 - (r1 - v) * (r1 - v)) : Math.sqrt(r2 * r2 - (v - c2x) * (v - c2x)) - c2y);
    const arch = (x) => spring - rise(x < W / 2 ? x - L : R0 - x);
    const u = (R0 - L - 6 - 8 * PIER - 34 * GAP) / N, at = [];
    let x = L + 3, glass = '', floor = '', rosettes = '', piers = '', nums = '';
    const secs = (o.kmSec || []).filter((v) => v > 0), lo = Math.min(...secs), hi = Math.max(...secs);
    for (let k = 0; k < 43; k++) {
      const part = Math.min(1, N - k), w = part * u;
      if (k && k % 5 === 0) { piers += 'M' + f(x + PIER / 2) + ' ' + B + 'V' + f(arch(x + PIER / 2) + 3); x += PIER; } else if (k) x += GAP;
      at[k] = x;
      const top = arch(x + w / 2) + 24, h = Math.min(w * 1.1, 8), c = x + w / 2;
      const d = 'M' + f(x) + ' ' + B + 'V' + f(top + h) + 'Q' + f(x) + ' ' + f(top + h * .35) + ' ' + f(c) + ' ' + f(top) + 'Q' + f(x + w) + ' ' + f(top + h * .35) + ' ' + f(x + w) + ' ' + f(top + h) + 'V' + B + 'Z';
      const q = secs.length > 20 && o.kmSec[k] > 0 ? 1 - 0.6 * Math.min(1, (o.kmSec[k] - lo) / Math.max(20, hi - lo)) : 1;
      glass += '<g class="bg-l race" data-f="' + ((k + part / 2) / N).toFixed(4) + '" style="--k:' + k + ';--o:' + q.toFixed(2) + '"><path class="bg-pane" d="' + d + '"/><path d="' + d + '" fill="url(#' + id + 'q)"/><path d="' + d + '" fill="url(#' + id + 's)"/><path class="bg-lead" d="' + d + '"/></g>';
      floor += '<path class="bg-ray race" style="--k:' + k + '" d="M' + f(x) + ' 0H' + f(x + w) + 'L' + f(x + w - 26) + ' 60H' + f(x - 26 - w * .12) + 'Z" fill="url(#' + id + 'h)"/>';
      if ((k + 1) % 10 === 0) nums += '<text x="' + f(x + w / 2) + '" y="' + (B + 20) + '">' + (k + 1) + '</text>';
      x += w;
    }
    const win = runWindow(r, o.iso);
    win.gels.forEach((g) => { const km = g.f * N, k = Math.min(42, Math.floor(km)), near = Math.round(km / 5) * 5, gx = Math.abs(km - near) < .2 ? at[near] - PIER / 2 : at[k] + (km - k) * u, y = arch(gx) + 13;
      rosettes += '<g class="bg-l gel" data-f="' + g.f.toFixed(4) + '" style="--k:' + k + '"><circle class="bg-pane" cx="' + f(gx) + '" cy="' + f(y) + '" r="5"/><circle class="bg-lead" cx="' + f(gx) + '" cy="' + f(y) + '" r="5"/></g>'; });
    let head = '';
    const frame = (g) => { let d = 'M' + f(L - g) + ' ' + B + 'V' + f(spring); for (let k = 1; k < 96; k++) { const x = L + (R0 - L) * k / 96; d += 'L' + f(x + (x - W / 2) / (R0 - W / 2) * g) + ' ' + f(arch(x) - g); } return d + 'L' + f(R0 + g) + ' ' + f(spring) + 'V' + B; };
    head = frame(0);
    const body = head + 'Z', big = Math.round(r.run.km * 10) / 10;
    return '<span class="rb-glass mw t-hard' + (o.card ? ' hg' + (o.lit ? ' lit' : '') : '') + (o.lighting ? ' lighting' : '') + '"' +
      (o.card ? ' role="img" aria-label="' + big + ' km, a light a kilometre, and a small round light where each of the ' + win.gels.length + ' gels is taken"' : ' aria-hidden="true"') + '><svg viewBox="0 0 ' + W + ' ' + (B + (o.card ? 24 : 8)) + '" focusable="false"><defs>' +
      '<pattern id="' + id + 'q" width="6.4" height="9.6" patternUnits="userSpaceOnUse"><path class="bg-q" d="M0 0L6.4 9.6M6.4 0L0 9.6"/></pattern>' +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="bg-s0"/><stop offset=".45" class="bg-s1"/><stop offset="1" class="bg-s2"/></linearGradient>' +
      '<linearGradient id="' + id + 't" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ws-mid"/><stop offset="1" class="ws-black"/></linearGradient></defs>' +
      '<path class="mw-stone" d="' + body + '" fill="url(#' + id + 't)"/><path class="mw-jamb" d="' + frame(3.5) + '"/><path class="mw-rim" d="' + frame(7) + '"/><path class="mw-rim in" d="' + frame(1.6) + '"/><path class="mw-pier" d="' + piers + '"/>' + glass + rosettes +
      '<path class="mw-sill" d="M2 ' + B + 'H358L360 ' + (B + 4) + 'H0Z"/><path class="mw-sillf" d="M0 ' + (B + 4) + 'H360V' + (B + 8) + 'H0Z"/>' + (o.card ? '<g class="mw-num">' + nums + '</g>' : '') + '</svg>' +
      (o.card ? '</span>' : '<svg class="rb-floor" viewBox="0 0 ' + W + ' 60" preserveAspectRatio="none" focusable="false"><defs><linearGradient id="' + id + 'h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="bg-ch" stop-opacity=".42"/><stop offset="1" class="bg-ch" stop-opacity="0"/></linearGradient></defs>' + floor + '</svg></span>');
  }
  const isMarathon = (r) => !!(r && r.run && DB.runClass(r) === 'race' && r.run.km > 40);
  const raceSplits = (iso) => { const e = getRunLogEntry(iso); return e && e.stream && Array.isArray(e.stream.kmSec) ? e.stream.kmSec : []; };
  function bandGlassHTML(r, km, o) {
    if (isMarathon(r) && km > 40) return marathonGlassHTML(r, Object.assign({ kmSec: raceSplits(o.iso) }, o));
    const cls = r ? DB.runClass(r) : 'easy', id = 'bg' + (++glassSeq);
    const shape = r ? sessionShapeHTML(r, r.run.km, true, { segs: true, iso: o.iso }) : '';
    const tone = cls === 'race' || cls === 'quality' ? 'hard' : cls === 'long' ? 'long' : 'easy';
    let segs = shape || [];
    if (!shape) for (let k = 0; k < Math.ceil(km - 0.05); k++) segs.push({ k: tone, u: Math.min(1, km - k), one: 1 });
    const W = o.card || 360, B = 104, M = o.card ? 1 : 14, GAP = o.card ? 2 : 3, JOG = o.card ? 6 : 11, f = (v) => v.toFixed(1);
    const jogs = segs.filter((g) => g.k === 'jog').length, U = segs.reduce((n, g) => n + (g.u || 0), 0);
    if (!(U > 0)) return '';
    segs.forEach((g) => { if (g.k !== 'jog') g.n = g.one || Math.max(1, Math.round(g.u * (W - 2 * M - jogs * JOG) / U / (o.card ? 9 : 26))); });
    const lights = segs.reduce((n, g) => n + (g.n || 0), 0);
    const scale = (W - 2 * M - jogs * JOG - (lights - 1 - jogs) * GAP) / U;
    const twin = (!o.card || U <= 5.05) && segs.every((g) => g.k === 'jog' || (g.one && g.u < 1) || g.u * scale / g.n >= 25);
    // a lancet: straight jambs, a pointed head
    const lancet = (x, w, top, b) => { const h = Math.min(w * 0.9, 26), c = x + w / 2;
      return 'M' + f(x) + ' ' + f(b) + 'V' + f(top + h) + 'Q' + f(x) + ' ' + f(top + h * 0.38) + ' ' + f(c) + ' ' + f(top) + 'Q' + f(x + w) + ' ' + f(top + h * 0.38) + ' ' + f(x + w) + ' ' + f(top + h) + 'V' + f(b) + 'Z'; };
    let x = M, k = 0, u = 0, glass = '', floor = '', prev = true;
    segs.forEach((g) => {
      if (g.k === 'jog') { glass += '<rect class="bg-pier" x="' + f(x + 3) + '" y="58" width="' + (JOG - 6) + '" height="' + (B - 58) + '"/><circle class="bg-oc" cx="' + f(x + JOG / 2) + '" cy="50" r="3.4"/>'; x += JOG; prev = true; return; }
      if (!prev) x += GAP;
      const w = g.u * scale / g.n;
      for (let j = 0; j < g.n; j++) {
        if (j) x += GAP;
        const mid = (x + w / 2 - W / 2) / (W / 2), top = 12 + 16 * mid * mid, c = x + w / 2;
        let d = '';
        if (twin && w >= 25) {                                     // two lancets and an oculus
          const s = Math.min(w, 60), sub = (w - 2.4) / 2, R = Math.min(s * 0.17, 8.5), t2 = top + s * 0.52;
          d = lancet(x + 0.6, sub - 0.6, t2, B) + lancet(x + sub + 2.4, sub - 0.6, t2, B) +
            'M' + f(c - R) + ' ' + f(top + s * 0.3) + 'a' + f(R) + ' ' + f(R) + ' 0 1 0 ' + f(2 * R) + ' 0a' + f(R) + ' ' + f(R) + ' 0 1 0 ' + f(-2 * R) + ' 0Z';
        } else d = lancet(x, w, top, B);
        const n = 'style="--k:' + (k++) + '"';
        glass += '<g class="bg-l ' + g.k + '" data-f="' + ((u + (j + .5) / g.n * g.u) / U).toFixed(4) + '" ' + n + '>' + (twin && w >= 25 ? '<path class="bg-arch" d="' + lancet(x - 0.6, w + 1.2, top - 1, B) + '"/>' : '') +
          '<path class="bg-pane" d="' + d + '"/><path d="' + d + '" fill="url(#' + id + 'q)"/><path d="' + d + '" fill="url(#' + id + 's)"/><path class="bg-lead" d="' + d + '"/></g>';
        floor += '<path class="bg-ray ' + g.k + '" ' + n + ' d="M' + f(x) + ' 0H' + f(x + w) + 'L' + f(x + w - 26) + ' 60H' + f(x - 26 - w * 0.12) + 'Z" fill="url(#' + id + (/hard|mp/.test(g.k) ? 'h' : g.k === 'long' ? 'l' : 'e') + ')"/>';
        x += w;
      }
      u += g.u;
      prev = false;
    });
    const stop = (c, a, b) => '<linearGradient id="' + id + c + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="bg-c' + c + '" stop-opacity="' + a + '"/><stop offset="1" class="bg-c' + c + '" stop-opacity="' + b + '"/></linearGradient>';
    /* on the run card, before the run: the same window, unlit. It lights a
       pane at a time through the run's own hours, and all of it once done */
    return '<span class="rb-glass t-' + tone + (o.card ? ' hg' + (o.lit ? ' lit' : '') : '') + (o.lighting ? ' lighting' : '') + '"' +
      (o.card ? ' role="img" aria-label="' + esc('Session shape: ' + ((r && (sessionSegs(r, r.run.km, '') || {}).cap) || nnKm(km) + ' km, a light a kilometre')) + '"' : ' aria-hidden="true"') + '><svg viewBox="0 0 ' + W + ' ' + B + '" focusable="false"><defs>' +
      '<pattern id="' + id + 'q" width="6.4" height="9.6" patternUnits="userSpaceOnUse"><path class="bg-q" d="M0 0L6.4 9.6M6.4 0L0 9.6"/><path class="bg-q2" d="M3.2 3.3L4.2 4.8L3.2 6.3L2.2 4.8Z"/></pattern>' +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="bg-s0"/><stop offset=".45" class="bg-s1"/><stop offset="1" class="bg-s2"/></linearGradient></defs>' +
      glass + '</svg>' + (o.card ? '</span>' : '<svg class="rb-floor" viewBox="0 0 ' + W + ' 60" preserveAspectRatio="none" focusable="false"><defs>' + stop('h', 0.42, 0) + stop('l', 0.26, 0) + stop('e', 0.18, 0) + '</defs>' + floor + '</svg></span>');
  }
  /* the card's window by the scheduled clock, as Focus keeps it */
  function refreshCardGlass(root, r, iso) {
    const g = root.querySelector('.hg'), run = r && r.run && iso === todayISO() && nowMin() >= r.startMin && nowMin() < r.endMin;
    let due = null;
    root.querySelectorAll('.g-times i').forEach((x) => { const past = run && Number(x.dataset.at) + GEL_HOLD <= nowMin(); x.classList.toggle('past', !!past); x.classList.toggle('next', !!run && !past && !due); if (run && !past && !due) due = x; });
    if (!g || !r || !r.run) return;
    const n = nowMin(), live = iso === todayISO() && !g.classList.contains('lit') && n >= r.startMin && n < r.endMin;
    const fr = live ? runWindow(r, iso).at(n - r.startMin) : 0;
    g.querySelectorAll('.bg-l').forEach((p) => p.classList.toggle('on', live && Number(p.dataset.f) <= fr));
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
  /* the run card keeps the sentence; the sky above the page draws it (v6.0) */
  function runSkyLineHTML(iso, r) {
    const rs = r && r.startMin != null && r.endMin > r.startMin ? DB.runSky(iso, r.startMin, r.endMin, r.run ? r.run.km : 0) : null;
    return rs ? '<p class="rs-line">' + esc(runSkyLine(rs)) + '</p>' : '';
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
  /* ---- the hour is the page (v6.0) ----
     Today opens under the real sky of the minute, edge to edge, scrolling
     with the page: time runs across it, midnight to midnight, the sun on
     its own arc for the date and place, the moon on its own at its phase,
     the stars only in the dark, and the day's run a stroke on the arc at
     its hour — white or red as the run is (§3), lit once done, dashed when
     missed, and lying on the hills when it is run in the dark. The ground
     is engraved hills, and Now stands on them. A day you page to is shown
     in the light its run is run in (a rest day under its moon). It is the
     one telling of the sky on Today: the sundial, the Now card's stars and
     glyph and the run card's arc are gone into it. Race morning's dawn is
     red: the only coloured sunrise the app draws.
     The element is persistent and outside the view, so it stays put while a
     day slides across it. Art: aria-hidden, the facts are in the text. */
  const DS = { head: 158, band: 30, arc: 68 };
  let dsMotion = 0;
  function skyModel(iso) {
    const place = DB.skyPlace(iso);
    const st = place && DB.sunTimes(iso, place.lat, place.lon, place.offsetMin);
    if (!st || st.rise == null || st.set == null) return null;
    const day = DB.buildDay(iso), ovr = getOvr(iso), done = getDone(iso), isToday = iso === todayISO();
    const run = day.run && !ovr.moved[day.run.id] ? day.run : movedInRun(iso);
    const log = readJSON(logKey(iso), null);
    let state = 'ahead';
    if (run) {
      if (done[run.id] || (log && log.sec > 0)) state = 'done';
      else if (ovr.skip[run.id]) state = 'off';
      else if (iso < todayISO() || (isToday && nowMin() > run.endMin + MISSED_GRACE_MIN)) state = 'missed';
    }
    const W = Math.max(260, document.documentElement.clientWidth), top = document.querySelector('.topbar').offsetHeight;
    const HZ = top + DS.head, H = HZ + DS.band + 40;
    const noon = (st.rise + st.set) / 2, alt = (m) => DB.sunAltitude(iso, place.lat, st, m), k = DS.arc / Math.max(alt(noon), 19);
    const X = (m) => m / 1440 * W, ma = DB.moonArc(iso, place);
    /* the hills: a low ridge, still for a place, never above the sun's foot
       where it rises and sets by more than a few pixels */
    const sd = (key) => artSeed((place.away ? 'nic' : 'home') + ':hill:' + key);
    const wave = (x, n, a, f0) => { let y = 0; for (let i = 0; i < n; i++) y += a / (i + 1) * Math.sin(x * f0 * (i + 1) * (0.8 + sd(n + 'f' + i) * .5) + sd(n + 'p' + i) * 6.28); return y; };
    const ridge = (x) => HZ + 3 + wave(x, 4, 3.2, .013), far = (x) => HZ - 2 + wave(x, 5, 4.2, .021);
    const kind = run ? skyKind(run) : 'rest';
    return { iso, isToday, place, st, run, state, kind, W, HZ, H, top, noon, alt, k, X, ma, mp: DB.moonPhase(iso), ridge, far,
      Y: (m) => { const h = alt(m); return h >= 0 ? HZ - h * k : HZ; },
      moonAt: (m) => {
        const u = ((((m - ma.transit) % 1440) + 1440 + 720) % 1440) - 720;
        if (!ma.semi || Math.abs(u) >= ma.semi) return null;
        return { x: X(m), y: HZ - 6 - (DS.arc - 14) * Math.cos(u / ma.semi * Math.PI / 2) };
      } };
  }
  /* the minute a sky is drawn for: now, or on another day the start of its
     run; a rest day shows the moon at its highest in the dark */
  function skyMinute(g) {
    if (g.isToday) return nowMin();
    if (g.run) return g.run.startMin;
    let best = 1290, by = 1e9;
    for (let m = 0; m < 1440; m += 10) { const p = DB.lightLevel(g.st, m) < .05 && g.moonAt(m); if (p && p.y < by) { by = p.y; best = m; } }
    return best;
  }
  function skyLive(g, n) {
    const f = (v) => v.toFixed(1), L = DB.lightLevel(g.st, n), a = g.alt(n), up = a > -.3;
    const race = g.kind === 'race' && g.iso === PLAN.race.date;
    /* the glow sits where the sun is, or where it will come up or went down */
    const near = up ? n : n < g.noon ? g.st.rise : g.st.set;
    const gx = g.X(near), gy = up ? Math.min(g.HZ, g.Y(n)) : g.HZ + 4;
    const dusk = 1 - Math.min(1, Math.abs(L - .5) * 2);                 // strongest at the horizon hour
    /* first light begins a while before civil dawn, faintly */
    const pre = up ? 1 : Math.max(0, 1 - Math.max(0, -a - 1) / 9);
    const glow = (race ? .95 : .34 + .34 * dusk) * (up ? 1 : pre);
    const mix = (d, nn, t) => 'color-mix(in srgb, var(--' + d + ') ' + Math.round(t * 100) + '%, var(--' + nn + '))';
    const T = race ? L * .55 : L;
    let s = '<defs><linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".22" style="stop-color:' + mix('sky-day-top', 'sky-night-top', T) + '"/>' +
      '<stop offset=".7" style="stop-color:' + mix('sky-day-mid', 'sky-night-mid', T) + '"/><stop offset="1" style="stop-color:' + mix('sky-day-low', 'sky-night-low', T) + '"/></linearGradient>' +
      '<radialGradient id="ds-glow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(' + f(gx) + ' ' + f(gy) + ') scale(' + (race ? '230 150' : '190 118') + ')">' +
      '<stop offset="0" class="ds-g0"/><stop offset=".35" class="ds-g1"/><stop offset="1" class="ds-g2"/></radialGradient>' +
      '<linearGradient id="ds-rim" gradientUnits="userSpaceOnUse" x1="' + f(gx - 170) + '" x2="' + f(gx + 170) + '" y1="0" y2="0"><stop offset="0" class="ds-r0"/><stop offset=".5" class="ds-r1"/><stop offset="1" class="ds-r0"/></linearGradient></defs>' +
      '<rect width="' + g.W + '" height="' + (g.HZ + 14) + '" fill="url(#ds-sky)"/>';
    if (glow > .02) s += '<rect width="' + g.W + '" height="' + (g.HZ + 14) + '" fill="url(#ds-glow)" opacity="' + glow.toFixed(2) + '"/>';
    /* the moon, dim by day and full in the dark, behind everything; it is
       lost in the glare where it stands close by the sun, as the real one is */
    const mo = g.moonAt(n);
    const glare = mo && up ? Math.max(0, Math.min(1, (Math.hypot(g.X(n) - mo.x, g.HZ - a * g.k - mo.y) - 34) / 26)) : 1;
    if (mo && !g.sweeping) mo.x = Math.max(20, Math.min(g.W - 20, mo.x));
    let moon = '';
    if (mo && (L < .98 || g.mp.lit > .25)) {
      const o = ((.24 + .76 * (1 - L)) * glare).toFixed(2);
      moon = '<g opacity="' + o + '">' + (L < .6 && g.mp.lit > .1 ? '<circle cx="' + f(mo.x) + '" cy="' + f(mo.y) + '" r="' + f(22 + 16 * g.mp.lit) + '" fill="url(#ds-halo)"/>' : '') + moonSVG(mo.x, mo.y, 9, g.mp, 'ds-moon' + (L > .3 ? ' by-day' : '')) + '</g>';
    }
    /* the sun: a disc in a glory of fine engraved rays */
    let sun = '', over = '';
    {
      if (a > -1.4) {
        const sx = f(g.X(n)), sy = g.HZ - a * g.k;
        let rays = '';
        for (let i = 0; i < 32; i++) {
          const t = i * Math.PI / 16, r0 = 12.5, r1 = i % 2 ? 16 : i % 4 ? 19 : 22;
          rays += 'M' + f(r0 * Math.cos(t)) + ' ' + f(r0 * Math.sin(t)) + 'L' + f(r1 * Math.cos(t)) + ' ' + f(r1 * Math.sin(t));
        }
        const on = g.run && a * g.k > 6 && n >= g.run.startMin && n <= g.run.endMin && !g.sweeping;
        sun = '<g transform="translate(' + sx + ' ' + f(sy) + ')"><path class="ds-rays"' + (on ? ' opacity="0"' : '') + ' d="' + rays + '"/><circle class="ds-sun" r="' + (on ? 5 : 8.5) + '"/></g>';
        /* while the run is on, the sun rides over its light, never struck through by it */
        if (on) over = '<circle class="ds-over" r="5.5" cx="' + sx + '" cy="' + f(sy) + '"/>';
      }
    }
    return { back: s, moon, sun, over, L, a };
  }
  function skyRunHTML(g) {
    if (!g.run) return '';
    const f = (v) => v.toFixed(1), s0 = g.run.startMin, s1 = g.run.endMin;
    /* in daylight on the arc; in the dark, a light along the hills */
    const at = (m) => f(g.X(m)) + ' ' + f(g.alt(m) >= 0 ? g.Y(m) : g.ridge(g.X(m)) - 1);
    let d = '';
    for (let m = s0; m <= s1; m += 2) d += (d ? 'L' : 'M') + at(m);
    d += 'L' + at(s1);
    const mid = (s0 + s1) / 2, lamp = g.alt(s0) < 0 && g.alt(s1) < 0 && g.state !== 'missed' && g.state !== 'off';
    return '<g class="ds-run k-' + g.kind + ' ' + g.state + (lamp ? ' lamp' : '') + '">' +
      (lamp ? '<ellipse cx="' + f(g.X(mid)) + '" cy="' + f(g.ridge(g.X(mid)) - 2) + '" rx="30" ry="19" fill="url(#ds-halo)"/>' : '') + (g.state === 'missed' || g.state === 'off' ? '' : '<path class="ds-run-glow" d="' + d + '"/>') +
      '<path class="ds-run-line" pathLength="100" d="' + d + '"/></g>';
  }
  function skySVG(g, n) {
    const f = (v) => v.toFixed(1), live = skyLive(g, n);
    let arc = '', ridge = '', far = '', hatch = '', stars = '';
    for (let m = Math.ceil(g.st.rise); m <= g.st.set; m += 6) arc += (arc ? 'L' : 'M') + f(g.X(m)) + ' ' + f(g.Y(m));
    arc += 'L' + f(g.X(g.st.set)) + ' ' + g.HZ;
    for (let x = -4; x <= g.W + 6; x += 6) { ridge += (ridge ? 'L' : 'M') + x + ' ' + f(g.ridge(x)); far += (far ? 'L' : 'M') + x + ' ' + f(g.far(x)); }
    /* the engraver's hills: contour strokes following the slope, longer and
       sparser towards the reader, each broken where the burin lifted */
    for (let r = 1; r <= 7; r++) {
      let x = -8 + artSeed('hh' + r) * 26;
      while (x < g.W) {
        const len = 16 + artSeed('hl' + r + Math.round(x)) * (30 + r * 9), y = (q) => g.ridge(q) * (1 - r * .045) + (g.HZ + 3) * r * .045 + r * (1.5 + r * .3) + 1.6 * Math.sin(q * .03 + r);
        hatch += 'M' + f(x) + ' ' + f(y(x)) + 'Q' + f(x + len / 2) + ' ' + f(y(x + len / 2) - 1.4) + ' ' + f(x + len) + ' ' + f(y(x + len));
        x += len + 5 + artSeed('hg' + r + Math.round(x)) * (8 + r * 7);
      }
    }
    for (let i = 0; i < Math.round(g.W / 4.2); i++) {
      const y = artSeed(g.iso + 'sy' + i), big = artSeed(g.iso + 'sb' + i);
      if (4 + y * (g.HZ - 14) < 52) continue;                 // the top bar's words keep their own punctuation
      stars += '<circle cx="' + f(artSeed(g.iso + 'sx' + i) * g.W) + '" cy="' + f(4 + y * (g.HZ - 14)) + '" r="' + (big > .93 ? 1.15 : big > .7 ? .8 : .5) + '" opacity="' + (.35 + .6 * artSeed(g.iso + 'so' + i)).toFixed(2) + '"' +
        (big > .86 ? ' class="tw" style="--d:' + (y * 5).toFixed(1) + 's"' : '') + '/>';
    }
    const lbl = (m, sd) => { const side = sd > 0 && g.X(m) + 48 > g.W ? -1 : sd < 0 && g.X(m) < 48 ? 1 : sd; return '<text class="ds-hour" data-x="' + f(g.X(m) + side * 26) + '" x="' + f(g.X(m) + (side < 0 ? -9 : 9)) + '" y="' + f(g.HZ - 7) + '" text-anchor="' + (side < 0 ? 'end' : 'start') + '">' + DB.fmtHM(m) + '</text>'; };
    return '<svg width="' + g.W + '" height="' + g.H + '" viewBox="0 0 ' + g.W + ' ' + g.H + '" class="ds-svg' + (g.kind === 'race' && g.iso === PLAN.race.date ? ' red' : '') + '" focusable="false">' +
      '<defs><radialGradient id="ds-halo"><stop offset="0" class="ds-h0"/><stop offset=".28" class="ds-h1"/><stop offset="1" class="ds-h2"/></radialGradient>' +
      '<linearGradient id="ds-gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ds-e0"/><stop offset=".55" class="ds-e1"/><stop offset="1" class="ds-e1"/></linearGradient>' +
      '<linearGradient id="ds-hf" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + g.HZ + '" y2="' + (g.HZ + DS.band + 4) + '"><stop offset="0" class="ds-x0"/><stop offset="1" class="ds-x1"/></linearGradient></defs>' +
      '<g class="ds-back">' + live.back + '</g><g class="ds-stars" style="opacity:' + Math.max(0, 1 - live.L * 1.9).toFixed(2) + '">' + stars + '</g>' +
      '<path class="ds-arc" d="' + arc + '"/><g class="ds-moonl">' + live.moon + '</g><g class="ds-sunl">' + live.sun + '</g>' +
      '<path class="ds-far" d="' + far + 'V' + g.H + 'H-4Z"/>' +
      '<path class="ds-near" d="' + ridge + 'V' + g.H + 'H-4Z" fill="url(#ds-gnd)"/><path class="ds-hatch" d="' + hatch + '" stroke="url(#ds-hf)"/>' +
      '<path class="ds-ridge" d="' + ridge + '"/><path class="ds-ridge rim" d="' + ridge + '" stroke="url(#ds-rim)"/>' +
      lbl(g.st.rise, -1) + lbl(g.st.set, 1) + skyRunHTML(g) + '<g class="ds-overl">' + live.over + '</g>' +
      (g.isToday ? '<path class="ds-now" d="M0 0l3.4 7.5h-6.8Z" transform="translate(' + f(g.X(n)) + ' ' + f(g.ridge(g.X(n)) - 1) + ')"/>' : '') + '</svg>';
  }
  /* a time steps aside while the sun or the moon stands on it */
  function skyLabels(root, g, n) {
    const mo = g.moonAt(n), a = g.alt(n);
    root.querySelectorAll('.ds-hour').forEach((t) => {
      const x = Number(t.dataset.x);
      const hit = (a > -1.4 && a * g.k < 34 && Math.abs(g.X(n) - x) < 46) || (mo && g.HZ - mo.y < 32 && Math.abs(mo.x - x) < 34);
      t.style.opacity = hit ? 0 : 1;
    });
  }
  /* race day's card takes the light of the morning: black before dawn, an
     ember at its foot, all red once the sun is up */
  function raceDawn() {
    const card = document.querySelector('#view .hero.race');
    const g = card && skyModel(state.dateISO);
    if (!g) return;
    const L = DB.lightLevel(g.st, g.isToday ? nowMin() : g.st.rise);
    card.style.setProperty('--dawn-top', Math.round(6 + 36 * Math.max(0, L * 1.6 - .6)) + '%');
    card.style.setProperty('--dawn-foot', Math.round(34 + 28 * Math.min(1, L * 1.5)) + '%');
  }
  function skyApply(root, g, n) {
    const live = skyLive(g, n), q = (c) => root.querySelector(c);
    q('.ds-back').innerHTML = live.back;
    q('.ds-moonl').innerHTML = live.moon;
    q('.ds-sunl').innerHTML = live.sun;
    q('.ds-overl').innerHTML = live.over;
    q('.ds-stars').style.opacity = Math.max(0, 1 - live.L * 1.9).toFixed(2);
    const now = q('.ds-now');
    skyLabels(root, g, n);
    if (now) now.setAttribute('transform', 'translate(' + g.X(n).toFixed(1) + ' ' + (g.ridge(g.X(n)) - 1).toFixed(1) + ')');
  }
  /* Draws the sky for the page on screen: Today's day, or none elsewhere.
     On arriving at today the day so far plays once, midnight to now, in a
     little over a second. */
  function paintSky(arrive, wait) {
    let root = document.getElementById('daysky');
    const on = state.view === 'today', g = on ? skyModel(state.dateISO) : null;
    document.body.classList.toggle('under-sky', !!g);
    cancelAnimationFrame(dsMotion); dsMotion = 0;
    if (!g) { if (root) root.remove(); return; }
    if (!root) { root = el('<div id="daysky" class="daysky" aria-hidden="true"></div>'); document.body.insertBefore(root, document.body.firstChild); }
    const was = root.dataset.iso, n = skyMinute(g);
    if (arrive && was && was !== g.iso && motionOK() && root.firstChild) {
      const from = skyAt || { iso: was, n: skyMinute(skyModel(was)) };
      if (Math.abs(DB.daysBetween(from.iso, g.iso)) <= 1) { skyTravel(root, from, { iso: g.iso, n }, skyAt ? 520 : 780, null, !!skyAt); raceDawn(); return; }
    }
    skyAt = null;
    root.innerHTML = skySVG(g, n);
    root.dataset.iso = g.iso;
    skyLabels(root, g, n);
    raceDawn();
    /* once a launch: coming back from another page the sky is simply there */
    if (!arrive || !g.isToday || skyPlayed || !motionOK()) return;
    skyPlayed = true;
    const t0 = performance.now() + (wait || 0), T = 1300, from = Math.max(0, Math.min(n - 60, g.st.rise - 150));
    g.sweeping = true;
    const step = (t) => {
      const p = Math.max(0, Math.min(1, (t - t0) / T)), e = 1 - Math.pow(1 - p, 3);
      if (!root.isConnected || root.dataset.iso !== g.iso) return;
      g.sweeping = p < 1;
      skyApply(root, g, p < 1 ? from + (n - from) * e : nowMin());
      dsMotion = p < 1 ? requestAnimationFrame(step) : 0;
    };
    skyApply(root, g, from);
    dsMotion = requestAnimationFrame(step);
  }
  /* ---- the time between two days ----
     Paging a day on is letting it pass: from the light of the day you leave
     to the light of the day you reach, the sky plays every hour between —
     the sun goes down, the night and its real moon cross, the sun comes up —
     and backwards on the way back. Under a finger it follows the finger. */
  let skyPlayed = false;
  let skyAt = null;                    // where a drag left the sky, if it did
  const skyModels = new Map();
  function skyFrame(root, from, to, p) {
    const span = DB.daysBetween(from.iso, to.iso) * 1440 + to.n - from.n, abs = from.n + span * p;
    const off = Math.floor(abs / 1440), iso = DB.addDays(from.iso, off), n = abs - off * 1440;
    if (!skyModels.has(iso)) skyModels.set(iso, skyModel(iso));
    const g = skyModels.get(iso);
    if (!g) return null;
    g.sweeping = p < 1;
    if (root.dataset.iso !== iso) { root.innerHTML = skySVG(g, n); root.dataset.iso = iso; }
    skyApply(root, g, n);
    return { iso, n };
  }
  /* `on`: the sky is already moving under a finger, so it goes on from there
     and slows, rather than starting again from rest */
  function skyTravel(root, from, to, dur, done, on) {
    skyModels.clear();
    const t0 = performance.now();
    const step = (t) => {
      const x = Math.max(0, Math.min(1, (t - t0) / dur)), p = on ? 1 - Math.pow(1 - x, 3) : x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      if (!root.isConnected) return;
      if (x < 1) { skyFrame(root, from, to, p); dsMotion = requestAnimationFrame(step); return; }
      const g = skyModel(to.iso);
      dsMotion = 0; skyAt = null;
      if (g) { root.innerHTML = skySVG(g, to.n); root.dataset.iso = to.iso; skyLabels(root, g, to.n); }
      if (done) done();
    };
    dsMotion = requestAnimationFrame(step);
  }
  function refreshSky(iso, n) {
    const root = document.getElementById('daysky');
    if (!root || dsMotion || root.dataset.iso !== iso) return;
    const g = skyModel(iso);
    if (g) { skyApply(root, g, n); raceDawn(); }
  }
  /* the top bar is clear over the sky and black once the page moves */
  const skyBar = () => document.body.classList.toggle('sky-scrolled', window.scrollY > 6);
  window.addEventListener('scroll', skyBar, { passive: true });
  let dsWidth = 0;
  window.addEventListener('resize', () => {
    if (document.documentElement.clientWidth === dsWidth) return;
    dsWidth = document.documentElement.clientWidth;
    if (state.view === 'today') paintSky(false);
  });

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
      const [x, y] = xy(h * 60, h % 12 === 6 ? 137.5 : 140.5);      // clear of the long quarter ticks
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
      '<div class="c-title">' + tt(plainTitle(b.title)) + '</div>' +
      /* the day's run lives on the run card above; its row here is a slim
         pointer that keeps the run's ⋯ actions (move, niggle, ill) (v4.88) */
      (opts.slim
        ? '<div class="c-runref">' + esc((b.run ? b.run.km + ' km · ' + b.run.shoe : '')) + '' + (opts.skipped ? '' : '<button class="c-up" aria-label="Go to the run card">Run card ↑</button>') + '</div>'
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
      (b.cat === 'gym' && !opts.skipped && (opts.moved || leadGym(iso, DB.buildDay(iso)) !== b) ? '<button class="session-focus-open compact" data-focus-id="' + esc(b.id) + '">Focus <span aria-hidden="true">↗</span></button>' : '') + '</div>' : '') +
      (opts.just && isDone && (b.cat !== 'run' || opts.moved) ? '<span class="sr" role="status">Session banked</span>' : '') +
      (expanded ? '<div class="c-actions">' +
        (opts.skipped ? '<button data-act="unskip">Unskip</button>' : '<button data-act="skip">Skip</button>') +
        (opts.moved ? '<button data-act="return">Return to ' + esc(fmtShort(opts.moved.fromIso)) + '</button>'
                    : '<button data-act="movepick" aria-expanded="' + (state.movePick === b.id) + '">Move to…</button>') +
        (b.cat === 'run' && !opts.moved ? '<button data-act="niggle">Niggle — rest 2 days</button>' : '') +
        (/^(run|gym|xt)$/.test(b.cat) && !opts.moved && !opts.skipped ? '<button data-act="illweek">Ill — rest to Sunday</button>' : '') +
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
      if (hero.classList.contains('folded')) hero.querySelector('.rb').click();
      scrollUnderBar(hero);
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
    card.dataset.bid = b.id;
    card.querySelectorAll('[data-move-to]').forEach((btn) => btn.addEventListener('click', () => {
      moveBlock(iso, b, btn.getAttribute('data-move-to'));
      state.expanded = null; state.movePick = null;
      renderHolding(b.id);
    }));
    card.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-act');
      if (act === 'skip') setSkip(iso, b.id, true);
      if (act === 'unskip') setSkip(iso, b.id, false);
      if (act === 'movepick') { state.movePick = state.movePick === b.id ? null : b.id; render(); return; }
      if (act === 'return') returnMoved(iso, b.id);
      const put = act === 'niggle' ? skipDays(iso, 2, ['run']) : act === 'illweek' ? skipDays(iso, 7 - DB.dayIndex(iso), ['run', 'gym', 'xt']) : [];
      state.expanded = null; state.movePick = null;
      renderHolding(b.id);
      if (put.length) showUndoPill(put);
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
    return t === DB.addDays(todayISO(), 1) ? 'tomorrow' : DAY_SHORT[di].charAt(0) + DAY_SHORT[di].slice(1).toLowerCase() + ' ' + fmtShort(t);
  }
  /* The page above a row can grow or shrink with what was done to it (a
     skipped run folds the card at the top): the row stays under the finger. */
  function renderHolding(id) {
    const at = () => { const n = document.querySelector('#view .tl-card[data-bid="' + CSS.escape(id) + '"]'); return n && n.getBoundingClientRect().top; };
    const was = at();
    render();
    const now = at();
    if (was != null && now != null) window.scrollTo({ top: Math.max(0, window.scrollY + now - was), behavior: 'instant' });
  }
  /* leaving the log form: back to the run it belongs to, if that went out of sight */
  function backToRun() {
    render();
    const h = document.querySelector('#view .hero, #view .resthero, #view .run-away'), bar = document.querySelector('.topbar').offsetHeight;
    if (h && h.getBoundingClientRect().top < bar) scrollUnderBar(h);
  }
  function attachUndoMove(iso, b) {
    const cat = CAT_VAR[b.cat] || CAT_VAR.routine;
    const card = el(
      '<div class="tl-card skipped" style="--cat:' + cat + '">' +
      '<div class="c-main"><div class="c-time">' + b.start + '–' + b.end + '</div>' +
      '<div class="c-title">' + tt(plainTitle(b.title)) + '</div>' +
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
      (ran ? '<button class="sk-play" aria-label="Replay the block, run by run">Replay</button>' : '') + '</figcaption></figure>';
  }

  /* the journey in two facts (v5.0.4): the longest run, and how the last
     four finished weeks compare with what they asked for */
  function journeyStory(journey, today) {
    const f1 = (n) => String(Math.round(n * 10) / 10);
    const longest = Math.max(0, ...journey.weeks.flatMap((w) => w.days.map((d) => d.recorded)));
    const done = journey.weeks.filter((w) => w.end < today).slice(-4);
    const bits = ['Longest <b>' + f1(longest) + '</b> km'];
    if (done.length >= 2) {
      const rec = done.reduce((n, w) => n + w.recorded, 0) / done.length, plan = done.reduce((n, w) => n + w.planned, 0) / done.length;
      bits.push('Last ' + done.length + ' weeks <b>' + f1(rec) + '</b> of ' + f1(plan) + ' km a week');
    }
    return bits.map(glue).join('<br>');
  }

  function buildTrainingJourney(journey) {
    const weeks = journey.weeks, block = PLAN.blocks[0], today = todayISO();
    const current = weeks.find(w=>w.start<=today && today<=w.end);
    const initial = state.journeyWeek || (current ? current.wk : today<block.start ? 1 : weeks.length);
    const fmt = n => Number(n.toFixed(1));
    const root=el('<section class="training-journey"><div class="journey-intro"><div class="journey-kicker">YOUR TRAINING JOURNEY</div>'+journeySwitchHTML()+
      '<h1>Built one run<br>at a time.</h1><div class="journey-totals"><div><b>'+fmt(journey.recorded).toLocaleString('en-GB')+'</b><span>km recorded</span></div><div><b>'+journey.runs+'</b><span>runs recorded</span></div></div>'+
      '<p class="journey-story">'+(journey.runs ? journeyStory(journey, today) : 'Your first recorded run starts the story. The road ahead is already here.')+'</p>'+
      skyHTML(journey)+
      '<div class="journey-calendar"><span>'+journey.elapsedWeeks+' of '+weeks.length+' weeks done</span><span>'+esc(fmtShort(PLAN.race.date))+' · '+esc(PLAN.race.city||'Race day')+'</span></div></div>'+
      fitnessHTML()+
      naveHTML(journey, initial, today) +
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
    const range=root.querySelector('.nave input[type="range"]');
    function paint(value) {
      const week=weeks[Math.max(0,Math.min(weeks.length-1,Number(value)-1))]; state.journeyWeek=week.wk;
      range.value=week.wk; range.setAttribute('aria-valuetext','Week '+week.wk+', '+week.phase+', '+fmt(week.planned)+' km scheduled, '+fmt(week.recorded)+' km recorded');
      root.querySelectorAll('.nv-l').forEach(g=>g.classList.toggle('sel',Number(g.dataset.wk)===week.wk));
      root.querySelector('.nv-cast').innerHTML=naveCast(week);
      const key=(PLAN.keyEvents||[]).filter(e=>e.wk===week.wk).map(e=>soft(plainTitle(e.label)))[0], ahead=week.start>today;
      root.querySelector('.journey-selected').innerHTML='<div class="journey-week-head"><h2>Week '+week.wk+'</h2><p class="nv-km"><b>'+fmt(ahead?week.planned:week.recorded)+'</b>'+(ahead?' km planned':' of '+fmt(week.planned)+' km')+'</p></div>'+
        '<p class="nv-sub">'+[current&&current.wk===week.wk?'This week':esc(fmtShort(week.start)+' – '+fmtShort(week.end)),esc(week.phase.charAt(0).toUpperCase()+week.phase.slice(1))+(week.cutback?', cutback':''),'longest run '+fmt(week.longest)+' km'].join(' · ')+(key?' · <b>'+esc(key)+'</b>':'')+'</p>'+
        '<button class="journey-open" data-journey-open="'+week.start+'">Open week '+week.wk+' <span aria-hidden="true">↗</span></button>';
    }
    range.addEventListener('input',()=>paint(range.value));
    root.addEventListener('click',event=>{
      const button=event.target.closest('button'); if(!button)return;
      if(button.dataset.journeyDay || button.dataset.journeyOpen) {
        if(button.dataset.journeyDay) {state.dateISO=button.dataset.journeyDay;state.view='today';}
        else {state.weekAnchor=button.dataset.journeyOpen;state.view='week';}
        window.scrollTo(0,0);render();
      }
    });
    wireJourneySwitch(root);
    const more = root.querySelector('.fit-more');
    if (more) more.addEventListener('click', () => openRefChapter('ref-log'));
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
     at the last weight; nothing drawn ahead. Every lift is on ONE scale, its
     change as a share of the weight it began at (the dotted line), so a line
     twice as high has risen twice as much (v6.2). */
  const liftSpan = (sj) => Math.max(0.1, ...sj.groups.flatMap((g) => g.rows).concat(sj.retired).flatMap((r) => r.entries.map((e) => Math.abs(e.kg / r.entries[0].kg - 1) || 0)).filter(isFinite));
  function liftSpark(r, sj, today) {
    const W = 112, H = 42, A = DB.parseLocalDate(sj.since), Z = DB.parseLocalDate(today > DB.addDays(sj.since, 6) ? today : DB.addDays(sj.since, 6));
    const x = (iso) => 3 + (W - 6) * Math.min(1, Math.max(0, (DB.parseLocalDate(iso) - A) / (Z - A)));
    const f1 = (v) => (Math.round(v * 10) / 10).toString(), xn = x(today);
    const k0 = r.entries[0].kg || 1, span = liftSpan(sj), y = (kg) => H / 2 - (H / 2 - 3.5) * (kg / k0 - 1) / span;
    let d = 'M' + f1(x(r.entries[0].d)) + ' ' + f1(y(r.entries[0].kg));
    r.entries.slice(1).forEach((e) => { d += 'H' + f1(x(e.d)) + 'V' + f1(y(e.kg)); });
    d += 'H' + f1(Math.max(xn, x(r.last.d)));
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="lf-sp" aria-hidden="true"><path class="lf-base" d="M3 ' + (H / 2) + 'H' + (W - 3) + '"/>' +
      '<path class="lf-fill" d="' + d + 'V' + (H / 2) + 'H' + f1(x(r.entries[0].d)) + 'Z"/><path class="lf-line" d="' + d + '"/><circle class="lf-end" cx="' + f1(Math.max(xn, x(r.last.d))) + '" cy="' + f1(y(r.last.kg)) + '" r="2.1"/></svg>';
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
    const story = sj.banked && bits.length ? glue(bits.join(' · ').replace(/^./, (c) => c.toUpperCase()))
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
        (sj.banked ? '<button class="sk-play rg-play" aria-label="Replay the rings, week by week">Replay</button>' : '') + '</figcaption>' +
        '<p class="rg-key"><span><i class="k r3"></i>3 sessions</span><span><i class="k r1"></i>1</span><span><i class="k r0"></i>none</span></p>' +
        '<p class="rg-note">One ring a week since ' + esc(since) + ', as wide as the sessions you did.</p></figure>'
        : '<p class="rg-note">The rings begin on ' + esc(since) + '.</p>') + '</div>' +
      '<section class="lf"><div class="journey-section-title"><h2><span class="fig">Fig. II</span> The weights you carry</h2></div>' +
      (anyLift ? '<p class="lf-cap">Every lift you log, one line from ' + esc(since) + ' to today. The dotted line is where each began, and all are on one scale.</p>'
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

  function planCount(journey, today) {
    let ran = 0, due = 0;
    journey.weeks.forEach((w) => w.days.forEach((d) => {
      /* a run moved within its week is due, and lit, on the day it moved to;
         the day it left reads as moved, never as missed (v5.10.2) */
      const planned = d.movedOut ? 0 : d.planned || (d.movedIn ? d.movedIn.km : 0);
      if (planned && d.iso < today) { due++; if (d.recorded > 0) ran++; }
    }));
    return { ran, due };
  }
  /* The block as one wall of glass (v6.2): a lancet a week, as tall as the
     kilometres it asks for, filled from the sill with the ones that were run,
     day by day — grey easy, red hard and marathon pace, white long — and
     bare lead where a run was missed. The stone rises with the training. */
  const NV = { SLOT: 12, W: 360, SILL: 184, U: 2.45, G: 9.2 };
  function naveHTML(journey, initial, today) {
    const f = (v) => v.toFixed(1), { SLOT, SILL, U, G } = NV, weeks = journey.weeks, cnt = planCount(journey, today);
    const keys = {};
    (PLAN.keyEvents || []).forEach((e) => { keys[e.wk] = DB.addDays(PLAN.blocks[0].start, (e.wk - 1) * 7 + e.di); });
    const hgt = weeks.map((w) => Math.max(w.planned, Math.min(w.recorded, w.planned + 6)));
    const ridge = hgt.map((h, i) => SILL - Math.max(hgt[i - 1] || 0, h, hgt[i + 1] || 0) * U - 24);
    const lancet = (x, top) => 'M' + f(x) + ' ' + SILL + 'V' + f(top + 7) + 'Q' + f(x) + ' ' + f(top + 2.4) + ' ' + f(x + G / 2) + ' ' + f(top) + 'Q' + f(x + G) + ' ' + f(top + 2.4) + ' ' + f(x + G) + ' ' + f(top + 7) + 'V' + SILL + 'Z';
    let stone = 'M0 ' + SILL, cope = '', defs = '', body = '';
    ridge.forEach((y, i) => { stone += 'V' + f(y) + 'H' + (i + 1) * SLOT; cope += (i ? 'V' : 'M0 ') + f(y) + 'H' + (i + 1) * SLOT; });
    stone += 'V' + SILL + 'Z';
    weeks.forEach((w, i) => {
      const x = i * SLOT + (SLOT - G) / 2, top = SILL - hgt[i] * U - 6, d = lancet(x, top), now = w.start <= today && today <= w.end;
      defs += '<clipPath id="nv' + i + '"><path d="' + d + '"/></clipPath>';
      let y = SILL, panes = '', leads = '';
      w.days.forEach((dd) => weekLight(DB.buildDay(dd.iso), today).runs.forEach((r) => {
        /* a run's kilometres, one block of glass for each colour in it */
        const cs = runCourses(r), blocks = [];
        cs.forEach((c) => { const l = blocks[blocks.length - 1]; if (l && l.c === c.c && l.s === c.state) l.n++; else blocks.push({ c: c.c, s: c.state, n: 1 }); });
        const px = (r.state === 'lit' ? Math.max(r.got, r.plan || 0) : r.plan) * U / Math.max(1, cs.length);
        blocks.forEach((q) => { const h = q.n * px; y -= h; if (q.s !== 'off') panes += '<rect class="nv-p ' + q.c + ' ' + q.s + '" x="' + f(x) + '" y="' + f(y) + '" width="' + G + '" height="' + f(h) + '"/>'; });
        leads += 'M' + f(x) + ' ' + f(y) + 'h' + G;
      }));
      const k = keys[w.wk], kd = k && w.days.find((q) => q.iso === k);
      body += '<g class="nv-l' + (now ? ' now' : '') + (w.start > today ? ' ahead' : '') + '" data-wk="' + w.wk + '" style="--c:' + i + '"><path class="nv-hole" d="' + d + '"/><g class="nv-fill" clip-path="url(#nv' + i + ')">' + panes +
        '<path class="nv-lead" d="' + leads + '"/><rect x="' + f(x) + '" y="' + f(top) + '" width="' + G + '" height="' + f(SILL - top) + '" fill="url(#nvq)"/><rect x="' + f(x) + '" y="' + f(top) + '" width="' + G + '" height="' + f(SILL - top) + '" fill="url(#nvs)"/></g><path class="nv-rim" d="' + d + '"/>' +
        (k ? '<circle class="nv-key ' + (kd && (kd.recorded > 0 || (kd.movedOut)) ? 'lit' : k < today ? 'miss' : '') + '" cx="' + f(x + G / 2) + '" cy="' + f(top - 7.5) + '" r="3"/>' : '') + '</g>';
    });
    const phases = Object.entries(PLAN.blocks[0].phases).map(([name, rg]) => '<text x="' + ((rg[0] - 1) * SLOT + 1.4) + '" y="' + (SILL + 17) + '">' + esc(name.charAt(0).toUpperCase() + name.slice(1)) + '</text>' + (rg[0] > 1 ? '<path class="nv-ph" d="M' + ((rg[0] - 1) * SLOT) + ' ' + (SILL + 4) + 'v6"/>' : '')).join('');
    const ni = weeks.findIndex((w) => w.start <= today && today <= w.end), nx = (ni + 0.5) * SLOT;
    return '<div class="journey-landscape nave"><div class="journey-chart-label"><b><span class="fig">Fig. II</span> The block, week by week</b><span>' + cnt.ran + ' of ' + cnt.due + ' planned runs so far</span></div>' +
      '<div class="nv-wall"><svg viewBox="0 0 ' + NV.W + ' ' + (SILL + 22) + '" role="img" aria-label="A window for each of the ' + weeks.length + ' weeks, as tall as its planned kilometres and filled with the ones run"><defs>' + defs +
      '<linearGradient id="nvt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ws-hi"/><stop offset=".5" class="ws-mid"/><stop offset="1" class="ws-lo"/></linearGradient>' +
      '<linearGradient id="nvs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="ws-black" stop-opacity=".5"/><stop offset=".3" class="ws-black" stop-opacity="0"/><stop offset="1" class="ws-black" stop-opacity=".22"/></linearGradient>' +
      '<pattern id="nvq" width="4.6" height="6.4" patternUnits="userSpaceOnUse" x="1.4"><path class="nv-q" d="M0 0L4.6 6.4M4.6 0L0 6.4"/></pattern></defs>' +
      '<path d="' + stone + '" fill="url(#nvt)"/><path class="nv-cope" d="' + cope + '"/>' + body +
      '<path class="ww-silltop" d="M0 ' + SILL + 'H360V' + (SILL + 3) + 'H0Z"/>' + (ni >= 0 ? '<path class="ww-now" d="M' + f(nx) + ' ' + (SILL + 1.5) + 'l4.6 4.6l-4.6 4.6l-4.6 -4.6Z"/>' : '') + '<g class="nv-phase">' + phases + '</g></svg>' +
      '<input type="range" min="1" max="' + weeks.length + '" step="1" value="' + initial + '" aria-label="Explore training week"></div><div class="nv-cast" aria-hidden="true"></div>' +
      '';
  }
  /* the chosen week's light on the floor, a ray for each run in its colour */
  function naveCast(week) {
    const f = (v) => v.toFixed(1), x0 = (week.wk - 1) * NV.SLOT + (NV.SLOT - NV.G) / 2, today = todayISO();
    const runs = [].concat(...week.days.map((d) => weekLight(DB.buildDay(d.iso), today).runs)).filter((r) => r.state !== 'off');
    const km = (r) => (r.state === 'lit' ? r.got : r.plan), all = runs.reduce((n, r) => n + km(r), 0) || 1;
    let u = 0, rays = '';
    const lean = (180 - x0) * 0.16, X = (v) => Math.max(-20, x0 - 58 + lean) + v * 150;
    runs.forEach((r) => { const v = u + km(r) / all, c = r.cls === 'race' || r.cls === 'quality' ? 'hard' : r.cls === 'long' ? 'long' : 'easy';
      rays += '<path class="' + c + ' ' + r.state + '" fill="url(#nvc-' + c + ')" d="M' + f(x0 + u * NV.G) + ' 0H' + f(x0 + v * NV.G) + 'L' + f(X(v)) + ' 92H' + f(X(u)) + 'Z"/>'; u = v; });
    return '<svg viewBox="0 0 360 92" preserveAspectRatio="none"><defs>' + ['easy', 'long', 'hard'].map((c) => '<linearGradient id="nvc-' + c + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ws-' + c + '" stop-opacity="' + (c === 'hard' ? .7 : .5) + '"/><stop offset="1" class="ws-' + c + '" stop-opacity="0"/></linearGradient>').join('') + '</defs>' + rays + '</svg>';
  }

  function buildLandmarks(journey) {
    const today=todayISO();
    let nextMarked=false;   // the first key day still ahead is lit; the rest stay outlined
    const root=el('<section class="journey-landmarks"><div class="journey-section-title"><h2>The days that count</h2><span>RED-LETTER DAYS</span></div>'+ (PLAN.keyEvents||[]).map((e,i)=>{
      const week=journey.weeks[e.wk-1], day=week.days[e.di], delta=DB.daysBetween(today,day.iso);
      const status=day.recorded>0?'Recorded':delta<0?'Not recorded':delta===0?'Today':delta+' days away';
      const next=delta>=0&&!(day.recorded>0)&&!nextMarked; if(next)nextMarked=true;
      return '<button class="journey-event'+(day.recorded>0?' done':delta>=0?' ahead':' missed')+(next&&!(day.recorded>0)?' next':'')+'" data-event-day="'+day.iso+'"><span class="journey-event-index" aria-hidden="true">'+roman(i+1)+'</span><span><small>WEEK '+e.wk+' · '+esc(fmtShort(day.iso))+'</small><b>'+esc(e.label)+'</b><em>'+status+'</em></span><span aria-hidden="true">↗</span></button>';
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
    /* each day against what that day asks for, so a race week or a time
       trial is not measured against the standard split it overrides */
    const slots = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Long'].map((name, di) => {
      const d = DB.buildDay(DB.addDays(anchor, di));
      return { di, name, key: name.toLowerCase(), plan: d.run ? d.run.run.km : 0 };
    }).filter((s) => s.plan > 0);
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
    const lrPlan = (slots.find((s) => s.di === 6) || { plan: 0 }).plan, sharePlan = (lrPlan / planTotal) * 100;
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
    const fmt = (n) => Math.round(n * 10) / 10, key = anchor + '|shape';
    return el(
      '<details class="wk-jump wk-shape' + (held ? ' held' : '') + '" data-disclosure="' + esc(key) + '"' + (openDetails.has(key) ? ' open' : '') + '><summary><b>' +
      fmt(ranTotal) + ' of ' + fmt(planTotal) + ' km banked' +
      (skewed ? ', but the long run took ' + Math.round(shareRan) +
          '% of the week against a planned ' + Math.round(sharePlan) + '%'
        : lrShort ? '; the long run came in at ' + fmt(lr.ran) + ' of ' + lr.plan + ' km'
        : held ? '; the long run took ' + Math.round(shareRan) + '% against a planned ' + Math.round(sharePlan) + '%' : '') + '</b><small>Why</small></summary><div class="detail-body">' +
      '<div class="shp-row">' + chips + '</div>' +
      '<div class="shp-note">' + esc(lrShort ? r.lrShortNote : held ? r.offNote : r.note) + '</div>' +
      (r.caveat ? '<div class="shp-note shp-caveat">' + esc(r.caveat) + '</div>' : '') +
      '</div></details>'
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

  /* ---- the window of the week ----
     The week's seven days as the seven lights of one Perpendicular window:
     a four-centred arch, heads stepping up to the middle, stone mullions
     moulded on the lit side, roundels and a rose in the tracery. Every
     kilometre is one course of diamond quarries, the same height every week,
     so the taper is seen shrinking (only a run past 30 km is glazed in a
     finer course, to fit its light). Glass is the class of the run: grey
     easy, white long, red hard, and a long run's marathon-pace kilometres
     red at the height they are run. Planned glass is dim; banked glass is
     lit and throws its colour, sheared by the low sun, on the floor. A
     missed run is its leads with no glass in them, a skipped one dashed
     leads. Over the glass, and on a rest day, clear lattice looks out on
     that night's sky with its real moon. An iron saddle bar crosses each
     light every ten kilometres. The rose has a petal for each planned run,
     lit as it is banked; with all of them done it is the week's wax seal. */
  const WW = { W: 362, H: 290, SILL: 244, X0: 14, GW: 43, M: 5.5, PX: 5, Q: 8.6,
    TOPS: [88, 84, 80, 76, 80, 84, 88], RX: 181, RY: 40, RR: 34 };
  const weeksGlazed = new Set(), runsGlazed = new Set();   // what this session has already seen lit

  /* The runs that stand in a day's light: its own, any moved onto it, an
     unplanned one that was logged. A run skipped or moved away leaves its
     dashed leads only while nothing else is run that day. */
  function weekLight(d, real) {
    const rr = recordedRunsOn(d.iso, d), ov = getOvr(d.iso), log = bankedLog(d.iso);
    const past = d.iso < real, runs = [];
    rr.forEach((r) => {
      const cls = r.run ? DB.runClass({ title: r.title, run: r.run }) : 'easy';
      const off = r.id && !r.moved && !(r.recorded > 0) && ov.skip[r.id];
      runs.push({ title: r.title || 'Unplanned run', cls, plan: r.km, got: r.recorded, fromIso: r.fromIso,
        mpKm: r.logged && log ? log.mpKm || null : null,
        state: r.recorded > 0 ? 'lit' : off ? 'off' : past ? 'miss' : 'plan' });
    });
    const on = runs.filter((r) => r.state !== 'off');
    let show = on.length ? on : runs;
    if (!show.length && d.run && ov.moved[d.run.id]) {
      show = [{ title: d.run.title, cls: DB.runClass(d.run), plan: d.run.run.km, got: 0, state: 'off', to: movedLabel(d.iso, d.run.id) }];
    }
    const km = show.reduce((n, r) => n + (r.state === 'lit' ? r.got : r.plan), 0);
    const state = !show.length ? 'rest' : show.some((r) => r.state === 'lit') ? 'lit' : show[0].state;
    const lead = show.slice().sort((a, b) => b.plan - a.plan)[0];
    const kind = !lead ? 'rest' : lead.cls === 'race' || lead.cls === 'quality' ? 'hard' : lead.cls === 'long' ? 'long' : 'easy';
    return { iso: d.iso, runs: show, km: Math.round(km * 10) / 10, state, kind };
  }
  /* One run's courses, bottom to top: the colour each kilometre is glazed. */
  function runCourses(r) {
    const n = Math.max(1, Math.round(r.state === 'lit' ? r.got : r.plan));
    const mp = DB.mpShape(r.title, r.plan);
    const base = mp || r.cls === 'long' ? 'long' : r.cls === 'race' || r.cls === 'quality' ? 'hard' : 'easy';
    const out = [];
    for (let k = 1; k <= n; k++) {
      let c = base;
      if (mp && mp.kind === 'tail') {
        const lo = r.mpKm || mp.lo, hi = r.mpKm || mp.hi;
        c = k > n - lo ? 'hard' : k > n - hi ? 'hard soft' : base;
      } else if (mp && mp.kind === 'block') {
        const L = r.mpKm || mp.hi, a = (n - L) / 2;
        c = k > a && k <= a + L ? 'hard' : base;
      } else if (mp) {
        const gap = (n - mp.reps * mp.repKm) / (mp.reps + 1), at = (k - 0.5) % (gap + mp.repKm);
        c = gap > 0 && at > gap && k - 0.5 < n - gap ? 'hard' : base;
      }
      out.push({ c, state: r.state });
    }
    /* a run cut short: the leads it was planned to fill, without the glass */
    if (r.state === 'lit') for (let k = n; k < Math.round(r.plan); k++) out.push({ c: base, state: 'miss' });
    return out;
  }
  /* The arch, four-centred: a tight curve off the springing, then a long
     one to the point. `i` insets it, for the mouldings. */
  function weekArch(i) {
    const r1 = 74 - i, th = 58 * Math.PI / 180, ax = WW.RX, ay = 3 + i * 1.12, ys = 116;
    const u = [Math.cos(th), Math.sin(th)], px = 5 + 74 - r1 * u[0], py = ys - r1 * u[1];
    const dx = px - ax, dy = py - ay, r2 = -(dx * dx + dy * dy) / (2 * (dx * u[0] + dy * u[1]));
    const f = (v) => v.toFixed(2), L = 5 + i, R = WW.W - L;
    return 'M' + f(L) + ' ' + WW.SILL + ' V' + ys + ' A' + f(r1) + ' ' + f(r1) + ' 0 0 1 ' + f(px) + ' ' + f(py) + ' A' + f(r2) + ' ' + f(r2) + ' 0 0 1 ' + ax + ' ' + f(ay) +
      ' A' + f(r2) + ' ' + f(r2) + ' 0 0 1 ' + f(WW.W - px) + ' ' + f(py) + ' A' + f(r1) + ' ' + f(r1) + ' 0 0 1 ' + f(R) + ' ' + ys + ' V' + WW.SILL + ' Z';
  }
  /* A light of the window: an equilateral head, cusped once each side. */
  function weekLancet(x, top) {
    const w = WW.GW, s = top + 0.866 * w, f = (v) => v.toFixed(2), a = 0.36 * w, b = 0.43 * w;
    const cy = f(s - 0.45 * w);
    return 'M' + f(x) + ' ' + WW.SILL + ' V' + f(s) + ' A' + f(a) + ' ' + f(a) + ' 0 0 1 ' + f(x + 0.225 * w) + ' ' + cy +
      ' A' + f(b) + ' ' + f(b) + ' 0 0 1 ' + f(x + w / 2) + ' ' + f(top) + ' A' + f(b) + ' ' + f(b) + ' 0 0 1 ' + f(x + 0.775 * w) + ' ' + cy +
      ' A' + f(a) + ' ' + f(a) + ' 0 0 1 ' + f(x + w) + ' ' + f(s) + ' V' + WW.SILL + ' Z';
  }
  /* n foils in a circle, the roundels of the tracery: lobes struck from
     centres round the middle, meeting in cusps. The second path is the
     leading: a small ring and a line out to every cusp. */
  function foilPath(cx, cy, r, n) {
    const f = (v) => v.toFixed(2), q = Math.PI / n, d = r * (n === 3 ? 0.46 : 0.6), lr = r - d;
    const cusp = d * Math.cos(q) + Math.sqrt(lr * lr - (d * Math.sin(q)) ** 2), big = cusp * Math.cos(q) < d ? 1 : 0, ring = r * 0.34;
    const at = (rr, k) => { const a = -Math.PI / 2 + (2 * k - 1) * q; return f(cx + rr * Math.cos(a)) + ' ' + f(cy + rr * Math.sin(a)); };
    let out = 'M' + at(cusp, 0), lead = 'M' + f(cx - ring) + ' ' + f(cy) + 'a' + f(ring) + ' ' + f(ring) + ' 0 1 0 ' + f(2 * ring) + ' 0a' + f(ring) + ' ' + f(ring) + ' 0 1 0 ' + f(-2 * ring) + ' 0';
    for (let k = 1; k <= n; k++) { out += ' A' + f(lr) + ' ' + f(lr) + ' 0 ' + big + ' 1 ' + at(cusp, k); lead += 'M' + at(ring, k) + 'L' + at(cusp, k); }
    return [out + 'Z', lead];
  }
  function weekWindowHTML(week7, day0, lights, sealed, glaze) {
    const f = (v) => v.toFixed(2), S = WW.SILL, Q = WW.Q, id = 'ww' + (++glassSeq);
    const today = todayISO();
    const grad = (name, stops, attrs) => '<linearGradient id="' + id + name + '" ' + (attrs || 'x1="0" y1="0" x2="0" y2="1"') + '>' +
      stops.map(([o, c, a]) => '<stop offset="' + o + '" class="' + c + '"' + (a != null ? ' stop-opacity="' + a + '"' : '') + '/>').join('') + '</linearGradient>';
    let defs = grad('st', [[0, 'ws-hi'], [0.42, 'ws-mid'], [1, 'ws-lo']]) +
      grad('sk', [[0, 'ws-night'], [0.55, 'ws-night'], [1, 'ws-low']]) +
      grad('rv', [[0, 'ws-black', 0.62], [0.2, 'ws-black', 0], [0.84, 'ws-black', 0], [1, 'ws-black', 0.4]], 'x1="0" y1="0" x2="1" y2="0"') +
      ['long', 'hard'].map((c) => '<radialGradient id="' + id + 'h' + c + '"><stop offset="0" class="ws-' + c + '" stop-opacity="' + (c === 'hard' ? 0.75 : 0.5) + '"/><stop offset="1" class="ws-' + c + '" stop-opacity="0"/></radialGradient>').join('') +
      '<radialGradient id="' + id + 'eye"><stop offset="0" class="ws-long" stop-opacity=".95"/><stop offset=".55" class="ws-long" stop-opacity=".6"/><stop offset="1" class="ws-long" stop-opacity=".34"/></radialGradient>' +
      '<clipPath id="' + id + 'w"><path d="' + weekArch(0) + '"/></clipPath>';
    let halos = '', body = '', pools = '', reveal = '', seq = 0;
    lights.forEach((L, i) => {
      const x = WW.X0 + i * (WW.GW + WW.M), cx = x + WW.GW / 2, top = WW.TOPS[i], w = WW.GW, d = weekLancet(x, top);
      const cid = id + 'c' + i, courses = [];
      L.runs.forEach((r) => runCourses(r).forEach((c) => courses.push(c)));
      const room = S - top - 6, px = Math.min(WW.PX, room / Math.max(courses.length, 1));
      const glassTop = S - courses.length * px - px;
      defs += '<clipPath id="' + cid + '"><path d="' + d + '"/></clipPath>';
      /* the lattice, in this light's own course height */
      const diamond = (k, j) => {
        const xc = x + (j + (k % 2 ? 0.5 : 0)) * Q, yc = S - k * px - px / 2;
        return 'M' + f(xc) + ' ' + f(yc - px) + 'L' + f(xc + Q / 2) + ' ' + f(yc) + 'L' + f(xc) + ' ' + f(yc + px) + 'L' + f(xc - Q / 2) + ' ' + f(yc) + 'Z';
      };
      /* night outside: stars, then the moon where there is clear glass for it */
      let sky = '';
      for (let k = 0; k < 7; k++) {
        const sy = top + 12 + artSeed(L.iso + ':ww:' + k) * (S - top - 40);
        if (sy > glassTop - 4) continue;
        sky += '<circle class="ww-star" cx="' + f(x + 4 + artSeed(L.iso + ':ww:x' + k) * (w - 8)) + '" cy="' + f(sy) + '" r="' + f(0.45 + artSeed(L.iso + ':ww:r' + k) * 0.5) + '"/>';
      }
      const place = DB.skyPlace(L.iso), semi = place ? DB.moonArc(L.iso, place).semi : 360;
      const my = Math.min(top + 36 + (500 - Math.max(220, Math.min(500, semi))) * 0.09, glassTop - 11);
      if (my > top + 24) sky += '<circle class="ww-moonglow" cx="' + f(cx) + '" cy="' + f(my) + '" r="17" fill="url(#' + id + 'hlong)"/>' + moonSVG(cx, my, 6.4, DB.moonPhase(L.iso), 'ww-moon');
      let clear = '';
      const rows = Math.ceil((S - top) / WW.PX) + 1;
      for (let k = -1; k < rows; k += 1) if (k % 2) for (let j = 0; j <= 5; j++) {
        const xc = x + (j + 0.5) * Q, yc = S - k * WW.PX - WW.PX / 2;
        clear += 'M' + f(xc - Q / 2) + ' ' + f(yc) + 'L' + f(xc) + ' ' + f(yc - WW.PX) + 'L' + f(xc + Q / 2) + ' ' + f(yc) + 'M' + f(xc - Q / 2) + ' ' + f(yc) + 'L' + f(xc) + ' ' + f(yc + WW.PX) + 'L' + f(xc + Q / 2) + ' ' + f(yc);
      }
      /* the glass, a course at a time; five cuts of the same sheet */
      let glass = '', leads = '', bare = '', dash = '', glint = '';
      const lit = L.state === 'lit', fresh = lit && glaze.has(L.iso);
      courses.forEach((c, k) => {
        const tones = ['', '', '', '', ''];
        for (let j = 0; j <= 5; j++) {
          const p = diamond(k, j), xc = x + (j + (k % 2 ? 0.5 : 0)) * Q, yc = S - k * px - px / 2;
          if (c.state === 'miss') { bare += p; continue; }
          if (c.state === 'off') { dash += p; continue; }
          tones[Math.floor(artSeed(L.iso + ':q:' + k + ':' + j) * 5)] += p;
          leads += p;
          glint += 'M' + f(xc - Q / 2 + 1.3) + ' ' + f(yc) + 'L' + f(xc) + ' ' + f(yc - px + 0.9);
        }
        if (tones.join('')) glass += '<g class="ww-course ' + c.c + (c.state === 'lit' ? ' lit' : '') + (fresh ? ' fresh' : '') + '"' + (fresh ? ' style="--k:' + (seq + k) + '"' : '') + '>' +
          tones.map((p, t) => (p ? '<path class="t' + t + '" d="' + p + '"/>' : '')).join('') + '</g>';
      });
      if (fresh) seq += Math.min(8, courses.length);
      let bars = '';
      for (let km = 10; km * px < S - top - 16; km += 10) bars += 'M' + f(x) + ' ' + f(S - km * px) + 'h' + w;
      if (lit) {
        const gh = courses.length * px;
        halos += '<ellipse class="ww-halo' + (fresh ? ' fresh' : '') + '"' + (fresh ? ' style="--k:' + seq + '"' : '') + ' cx="' + f(cx) + '" cy="' + f(S - gh * 0.5) + '" rx="' + (w * 0.95) + '" ry="' + f(gh * 0.62 + 16) + '" fill="url(#' + id + 'h' + (L.kind === 'hard' ? 'hard' : 'long') + ')"' + (L.kind === 'easy' ? ' opacity=".6"' : '') + '/>';
        pools += weekPool(courses.filter((c) => c.state === 'lit').map((c) => c.c.split(' ')[0]), x, id, fresh, i);
      }
      body += '<path class="ww-shade" d="' + d + '" transform="translate(.8 1)"/><path class="ww-edge" d="' + d + '" transform="translate(-.5 -.6)"/>' +
        '<path d="' + d + '" fill="url(#' + id + 'sk)"/><g clip-path="url(#' + cid + ')">' + sky + '<path class="ww-clear" d="' + clear + '"/>' + glass +
        (glint ? '<path class="ww-glint' + (lit ? ' lit' : '') + '" d="' + glint + '"/>' : '') + (leads ? '<path class="ww-lead" d="' + leads + '"/>' : '') +
        (lit ? '<ellipse class="ww-core' + (fresh ? ' fresh' : '') + '"' + (fresh ? ' style="--k:' + seq + '"' : '') + ' cx="' + f(cx) + '" cy="' + f(S - courses.length * px * 0.42) + '" rx="' + f(w * 0.5) + '" ry="' + f(courses.length * px * 0.6 + 4) + '" fill="url(#' + id + 'hlong)"/>' : '') +
        (bare ? '<path class="ww-bare" d="' + bare + '"/>' : '') + (dash ? '<path class="ww-dash" d="' + dash + '"/>' : '') +
        (bars ? '<path class="ww-bar" d="' + bars + '"/>' : '') + '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + (S - top) + '" fill="url(#' + id + 'rv)"/></g>' +
        '<path class="ww-rim" d="' + d + '"/>';
    });
    /* the mullions' shafts, one lit fillet down the middle of each */
    let shafts = '';
    for (let i = 0; i < 6; i++) {
      const mx = WW.X0 + (i + 1) * WW.GW + i * WW.M + WW.M / 2, y0 = Math.max(WW.TOPS[i], WW.TOPS[i + 1]) + 0.866 * WW.GW - 6;
      shafts += 'M' + f(mx) + ' ' + S + 'V' + f(y0);
    }
    /* the tracery */
    let tracery = '';
    [[107, 57, 25, 5], [53, 74, 18.5, 3], [143, 24, 9, 3], [152, 72, 8, 3], [77, 42, 6.5, 3]].forEach(([x, y, r, n], k) => {
      [x, WW.W - x].forEach((xx) => {
        const [p, lead] = foilPath(xx, y, r * (k < 2 ? 0.86 : 1), n);
        tracery += (k < 2 ? '<circle class="ww-shade" cx="' + (xx + 0.7) + '" cy="' + (y + 0.9) + '" r="' + r + '"/><circle class="ww-edge" cx="' + (xx - 0.4) + '" cy="' + (y - 0.5) + '" r="' + r + '"/><circle class="ww-disc" cx="' + xx + '" cy="' + y + '" r="' + r + '"/>' : '') +
          '<path class="ww-shade thin" d="' + p + '" transform="translate(.6 .8)"/><path class="ww-edge thin" d="' + p + '" transform="translate(-.4 -.5)"/><path class="ww-hole" d="' + p + '"/>' +
          (sealed ? '<path class="ww-eye" d="' + p + '" fill="url(#' + id + 'eye)"/>' : '') + (k < 2 ? '<path class="ww-eyelead' + (sealed ? ' lit' : '') + '" d="' + lead + '"/>' : '');
      });
    });
    tracery += weekRose(week7, day0);
    const labels = lights.map((L, i) => {
      const r0 = L.runs[0], now = L.iso === today;
      const what = !r0 ? 'no run' : L.runs.map((r) => {
        const k = Math.round((r.state === 'lit' ? r.got : r.plan) * 10) / 10;
        return k + ' km, ' + plainTitle(r.title) + (r.fromIso ? ', moved from ' + fmtShort(r.fromIso) : '') + (r.to ? ', moved to ' + r.to : '') +
          (r.state === 'lit' ? ', done' : r.state === 'miss' ? ', not recorded' : r.state === 'off' && !r.to ? ', skipped' : '');
      }).join('; ');
      return '<button class="ww-day ' + L.kind + ' ' + L.state + '" data-date="' + L.iso + '"' + (now ? ' aria-current="date"' : '') +
        ' aria-label="' + esc(fmtDate(L.iso) + (now ? ', today' : '') + ': ' + what) + '"><b>' + (L.km || '') + '</b><span>' + DAY_SHORT[i].charAt(0) + '</span></button>';
    }).join('');
    const ti = lights.findIndex((L) => L.iso === today);
    const mark = ti < 0 ? '' : (() => { const mx = WW.X0 + ti * (WW.GW + WW.M) + WW.GW / 2, my = S + 5; return '<path class="ww-now" d="M' + f(mx) + ' ' + f(my - 4.6) + 'L' + f(mx + 6) + ' ' + f(my) + 'L' + f(mx) + ' ' + f(my + 4.6) + 'L' + f(mx - 6) + ' ' + f(my) + 'Z"/>'; })();
    return '<svg viewBox="0 0 ' + WW.W + ' ' + WW.H + '" aria-hidden="true"><defs>' + defs + '</defs>' +
      '<g class="ww-pools">' + pools + '</g>' +
      '<path class="ww-hood" d="' + weekArch(-3) + '"/><path class="ww-hoodlit" d="' + weekArch(-4) + '"/>' +
      '<path d="' + weekArch(0) + '" fill="url(#' + id + 'st)"/><path class="ww-shade" d="' + weekArch(3) + '"/><path class="ww-inner" d="' + weekArch(4.2) + '"/>' +
      '<g clip-path="url(#' + id + 'w)">' + halos + '</g><path class="ww-shaft" d="' + shafts + '"/>' + tracery + body +
      '<path class="ww-silltop" d="M3 ' + S + 'H' + (WW.W - 3) + 'L' + WW.W + ' ' + (S + 4) + 'H0Z"/><path class="ww-sill" d="M0 ' + (S + 4) + 'H' + WW.W + 'V' + (S + 8) + 'L' + (WW.W - 3) + ' ' + (S + 10) + 'H3L0 ' + (S + 8) + 'Z"/>' + mark + '</svg>' +
      '<div class="ww-days">' + labels + '</div>' + (sealed ? sealHTML(day0.week) : '');
  }
  /* The light a banked run throws on the floor: its own courses, the lowest
     nearest the wall, sheared by the sun, with the leads still in it. */
  function weekPool(cols, x, id, fresh, i) {
    const f = (v) => v.toFixed(2), y0 = WW.SILL + 9, len = 26 + Math.min(30, cols.length), SK = 0.7;
    const at = (t) => y0 + len * t, X = (xx, y) => xx - (y - y0) * SK;
    let out = '', k = 0;
    const defs = [...new Set(cols)].map((c) => '<linearGradient id="' + id + 'p' + i + c + '" gradientUnits="userSpaceOnUse" x1="0" y1="' + y0 + '" x2="0" y2="' + f(at(1)) + '">' +
      [[0, 1], [0.32, 0.6], [0.62, 0.18], [1, 0]].map(([o, a]) => '<stop offset="' + o + '" class="ws-' + c + '" stop-opacity="' + a + '"/>').join('') + '</linearGradient>').join('');
    while (k < cols.length) {
      let e = k; while (e < cols.length && cols[e] === cols[k]) e++;
      const a = at(k / cols.length), b = at(e / cols.length);
      /* a soft edge without a blur: three widths, laid over each other */
      [[2.6, 0.22], [1, 0.34], [-0.8, 0.6]].forEach(([g, o]) => {
        out += '<path d="M' + f(X(x - g, a)) + ' ' + f(a) + 'H' + f(X(x + WW.GW + g, a)) + 'L' + f(X(x + WW.GW + g, b)) + ' ' + f(b) + 'H' + f(X(x - g, b)) + 'Z" fill="url(#' + id + 'p' + i + cols[k] + ')" opacity="' + o + '"/>';
      });
      k = e;
    }
    let net = '';
    for (let j = -5; j <= 9; j++) {
      const a = x + j * WW.Q, b = at(1);
      [-1, 1].forEach((s) => {
        const run = s * WW.Q * 2.6;
        const p0 = Math.max(x, Math.min(x + WW.GW, a)), p1 = Math.max(x, Math.min(x + WW.GW, a + run));
        if (p0 === p1) return;
        const t0 = (p0 - a) / run, t1 = (p1 - a) / run;
        net += 'M' + f(X(p0, at(t0))) + ' ' + f(at(t0)) + 'L' + f(X(p1, at(t1))) + ' ' + f(at(t1));
      });
    }
    return '<g class="ww-pool ' + cols[0] + (fresh ? ' fresh' : '') + '"><defs>' + defs + '</defs>' + out + '<path class="ww-poolnet" d="' + net + '"/></g>';
  }
  /* The rose: lights raying from the week's numeral, a pair for each
     planned run (more in a short week), lit in the run's own colour once it
     is banked. */
  function weekRose(week7, day0) {
    const f = (v) => v.toFixed(2), { RX: cx, RY: cy, RR: R } = WW;
    const own = week7.filter((d) => d.run).map((d) => {
      const c = DB.runClass(d.run);
      return { on: plannedRunRecorded(d.iso, d) > 0, c: c === 'race' || c === 'quality' ? 'hard' : c === 'long' ? 'long' : 'easy' };
    });
    const each = !own.length ? 0 : own.length >= 5 ? 2 : Math.max(2, Math.round(11 / own.length));
    const rays = own.length ? own.flatMap((r) => Array(each).fill(r)) : Array(12).fill({ on: false, c: 'easy' });
    const n = rays.length, q = Math.PI / n, r0 = 17.6, r1 = 25.5, r2 = 31.4;
    const at = (r, a) => f(cx + r * Math.cos(a)) + ' ' + f(cy + r * Math.sin(a));
    let out = '<circle class="ww-shade" cx="' + (cx + 0.8) + '" cy="' + (cy + 1) + '" r="' + R + '"/><circle class="ww-edge" cx="' + (cx - 0.4) + '" cy="' + (cy - 0.6) + '" r="' + R + '"/><circle class="ww-disc" cx="' + cx + '" cy="' + cy + '" r="' + R + '"/>';
    rays.forEach((p, k) => {
      const a = -Math.PI / 2 + q + k * 2 * q, w0 = q - 1.1 / r0, w1 = q - 1.1 / r1, hr = f(r1 * w1 * 1.5);
      const d = 'M' + at(r0, a - w0) + ' L' + at(r1, a - w1) + ' A' + hr + ' ' + hr + ' 0 0 1 ' + at(r2, a) + ' A' + hr + ' ' + hr + ' 0 0 1 ' + at(r1, a + w1) +
        ' L' + at(r0, a + w0) + ' A' + f(r0) + ' ' + f(r0) + ' 0 0 0 ' + at(r0, a - w0) + ' Z';
      const ex = f(cx + 31 * Math.cos(a + q)), ey = f(cy + 31 * Math.sin(a + q));
      out += '<path class="ww-shade thin" d="' + d + '" transform="translate(.5 .7)"/><path class="ww-edge thin" d="' + d + '" transform="translate(-.4 -.4)"/>' +
        '<path class="ww-hole" d="' + d + '"/><path class="ww-petal ' + p.c + (p.on ? ' lit' : '') + '" d="' + d + '"/><circle class="ww-hole" cx="' + ex + '" cy="' + ey + '" r="1.3"/>';
    });
    const num = day0.blockId === 'marathon' ? roman(day0.week) : '', size = num ? romanSize(num, 11.5, 25) : 0;
    return out + '<circle class="ww-shade thin" cx="' + (cx + 0.5) + '" cy="' + (cy + 0.6) + '" r="15.4"/><circle class="ww-boss" cx="' + cx + '" cy="' + cy + '" r="15.4"/>' +
      (num ? '<text class="ww-num" x="' + cx + '" y="' + f(cy + size * 0.34) + '" style="font-size:' + size.toFixed(1) + 'px">' + num + '</text>' : '');
  }
  /* The size a Roman numeral must be set at to stay inside a width: capitals
     in the serif run about .8 em, an I less than half that. */
  function romanSize(num, max, width) {
    const em = num.split('').reduce((n, ch) => n + (ch === 'I' ? 0.42 : ch === 'V' ? 0.76 : 0.8), 0);
    return Math.min(max, width / em);
  }

  /* One line under the window: what is banked, and what the light does. */
  function weekCaption(anchor, week7, real) {
    const fmt = (n) => String(Math.round(n * 10) / 10);
    const plan = week7.reduce((n, d) => n + (d.run ? d.run.run.km : 0), 0);
    const runs = week7.map((d) => ({ iso: d.iso, run: standingRun(d.iso, d) })).filter((d) => d.run);   // as they stand, not as planned
    const dark = runs.filter((d) => {
      const place = DB.skyPlace(d.iso), st = place && DB.sunTimes(d.iso, place.lat, place.lon, place.offsetMin);
      return st && st.set != null && d.run.startMin > 720 && d.run.endMin > st.set;
    }).length;
    const off = week7.reduce((n, d) => n + (d.run && getOvr(d.iso).skip[d.run.id] && !getOvr(d.iso).moved[d.run.id] ? d.run.run.km : 0), 0);
    const km = anchor <= real ? fmt(DB.weekKm(bankedDone, anchor, bankedLog, runMoves).done) + ' of ' + fmt(plan) + ' km banked' + (off >= 0.05 ? ', ' + fmt(off) + ' skipped' : '') : fmt(plan) + ' km planned';
    const light = !runs.length ? 'no runs this week' : dark ? dark + ' of ' + runs.length + (dark === 1 ? ' finishes' : ' finish') + ' after sunset' : 'every run finishes in daylight';
    return { km, light };
  }
  function buildWeekWindow(anchor, day0, week7, lights, sealed) {
    /* The glass lights course by course the first time this week is opened;
       after that only a run banked since comes in (momentsPlayed knows the
       runs banked in this session, runsGlazed the ones already seen lit). */
    const lit = lights.filter((L) => L.state === 'lit').map((L) => L.iso);
    const isNew = lit.filter((iso) => !runsGlazed.has(iso)), seen = weeksGlazed.has(anchor);
    const banked = isNew.filter((iso) => momentsPlayed.has('run|' + iso + '|'));
    const glaze = new Set(seen ? isNew : banked.length ? banked : lit);
    weeksGlazed.add(anchor); lit.forEach((iso) => runsGlazed.add(iso));
    const cap = weekCaption(anchor, week7, todayISO());
    const fig = el('<figure class="wk-window' + (glaze.size ? ' glazing' : '') + '" role="group" aria-label="' + esc('The week\u2019s runs as a window of seven lights. ' + cap.km + ', ' + cap.light + '.') + '">' +
      weekWindowHTML(week7, day0, lights, sealed, glaze) +
      '<figcaption aria-hidden="true"><b>' + esc(cap.km) + '</b> <span>' + esc(cap.light) + '</span></figcaption></figure>');
    fig.querySelectorAll('[data-date]').forEach((b) => b.addEventListener('click', () => {
      state.view = 'today'; state.dateISO = b.dataset.date; state.expanded = null;
      window.scrollTo(0, 0); render();
    }));
    return fig;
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

    const last = DB.addDays(anchor, 6), a0 = fmtShort(anchor), a1 = fmtShort(last);
    const span = a0.split(' ')[1] === a1.split(' ')[1] ? a0.split(' ')[0] + '\u2060–\u2060' + a1 : a0 + ' – ' + a1;
    let title, sub = '', note = '';
    if (day0.blockId === 'marathon') {
      title = 'Week ' + day0.week;
      /* one line, as Today's: when, which part of the block, what it is for */
      const first = String(day0.label || '').split(' · ')[0], say = /^[^a-z]*$/.test(first) ? soft(first) : first;
      const word = say && say.length <= 26 && !/^cutback/i.test(say);
      sub = [span, soft(day0.phase) + (day0.row.cutback ? ', cutback' : ''), word ? '<b>' + esc(plainTitle(say)) + '</b>' : ''].filter(Boolean).join('<i> · </i>');
      note = word || /^cutback$/i.test(first) ? '' : day0.label || '';
    } else if (day0.blockId === 'recovery') {
      title = 'Recovery — week ' + day0.week;
      sub = span;
      note = day0.row && day0.row.notes ? day0.row.notes : '';
    } else {
      title = 'Standing week';
      sub = span;
      note = PLAN.defaultWeek.note;
    }

    const head = el(
      '<div class="wk-head">' +
      '<button class="nav" data-d="-7" aria-label="Previous week">‹</button>' +
      '<h1>' + tt(title) + '</h1>' +
      '<button class="nav" data-d="7" aria-label="Next week">›</button></div>'
    );
    head.querySelectorAll('.nav').forEach((btn) => btn.addEventListener('click', () => {
      state.weekAnchor = DB.addDays(anchor, Number(btn.getAttribute('data-d')));
      render();
    }));
    view.appendChild(head);
    view.appendChild(el('<div class="wk-sub">' + sub + '</div>'));
    if (note && !/^cutback$/i.test(note)) view.appendChild(el('<div class="wk-note">' + tt(plainTitle(note)) + '</div>'));

    const real = todayISO();
    const week7 = [];
    for (let i = 0; i < 7; i++) week7.push(DB.buildDay(DB.addDays(anchor, i)));
    const lights = week7.map((d) => weekLight(d, real)), sealed = weekSealed(anchor);
    view.appendChild(buildWeekWindow(anchor, day0, week7, lights, sealed));
    [loadJumpNote(anchor, day0), weekShapeNote(anchor, day0)].forEach((n) => { if (n) view.appendChild(n); });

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
      const inRun = movedInRun(iso), ownRun = day.run && rr.find((r) => r.id === day.run.id);
      const away = !!(day.run && !(ownRun && ownRun.recorded > 0) && (ovr.skip[day.run.id] || ovr.moved[day.run.id]));
      const shown = day.run && !(away && inRun) ? day.run : inRun, isIn = !!shown && shown === inRun;
      const okSt = (r) => '<span class="d-st ok">✓ ' + fmtKmS(r.recorded) + '\u00a0km' + (r.logged ? '' : ' · ticked') + '</span>';
      if (day.run) {
        const rid = day.run.id, own = rr.find((r) => r.id === rid);
        if (own && own.recorded > 0) st.push(okSt(own));
        else if (ovr.skip[rid]) st.push('<span class="d-st off">Run skipped</span>');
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
        const lead = isIn && m.id === shown.id;       // it is the row's own title
        st.push('<span class="d-st mv">' + (lead ? '' : '+ ' + esc(m.title.replace(/ *[—·(].*$/, '').trim()) + ' ') + 'from ' + DAY_SHORT[from].charAt(0) + DAY_SHORT[from].slice(1).toLowerCase() + '</span>');
        if (got && got.recorded > 0) st.push(okSt(got));
      });
      const statusHtml = st.length ? '<span class="d-status">' + st.join('') + '</span>' : '';
      /* the day's sessions as a row of emblems in their own colours, lit once done */
      const embs = doables.map((b) => {
        const colour = b.cat === 'run' ? (skyKind(b) === 'hard' || skyKind(b) === 'race' ? 'var(--accent)' : skyKind(b) === 'long' ? 'var(--text)' : CAT_VAR.run) : (CAT_VAR[b.cat] || CAT_VAR.routine);
        return '<i class="d-emb' + (isDoneBlock(b) ? ' on' : '') + '" style="color:' + colour + '">' + emblemSVG(emblemKind(b)) + '</i>';
      }).join('');
      const embRow = embs ? '<span class="d-embs" aria-hidden="true">' + embs + '</span>' : '';

      let cls = 'wk-day' + (iso === real ? ' today' : iso < real ? ' past' : ''), title, extras, km;
      if (shown) {
        const gone = away && !isIn, rc = gone ? 'easy' : DB.runClass(shown);
        cls += ' has-run' + (gone ? ' away' : '') + ' k-' + (rc === 'quality' || rc === 'race' ? 'hard' : rc === 'long' ? 'long' : 'easy') +
          (done[shown.id] || (runLogged && !gone) ? ' banked' : '');
        title = '<span class="d-run">' + tt(plainTitle(shown.title)) + '</span>';
        extras = esc(shown.run.shoe) + extraBits(day, ovr);
        km = fmtKmS(shown.run.km) + '<small>km</small>';
      } else {
        cls += ' no-run';
        title = '<span class="d-run rest">No run</span>';
        extras = extraBits(day, ovr).replace(/^ · /, '') || esc(((h) => /^[^a-z]*$/.test(h) ? soft(h) : h.charAt(0).toUpperCase() + h.slice(1))(plainTitle(dayHeadline(day))));
        km = '';
      }

      const row = el(
        '<button class="' + cls + '"' + (iso === real ? ' aria-current="date"' : '') + '>' +
        '<span class="d-date"><b>' + DAY_SHORT[i] + '</b><span>' + d.getDate() + '</span></span>' +
        '<span class="d-main"><span class="d-top">' + title + (km ? '<span class="d-km">' + km + '</span>' : '') + '</span>' +
        '<span class="d-foot"><span class="d-line"><span class="d-extras">' + glue(extras) + '</span>' + statusHtml + '</span>' + embRow + '</span></span>' +
        (iso <= real && dueCount ? '<span class="sr">' + doneCount + ' of ' + dueCount + ' sessions done</span>' : '') +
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
    if (restore) view.insertBefore(restore, view.querySelector('.wk-window'));
    view.appendChild(days);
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
      const turn = iLo > 0 && iLo < days - 1 ? 'shortest day ' + (iLo + 1) + ' ' + MONTHS[m - 1] + ', ' + dur(lo)
        : iHi > 0 && iHi < days - 1 ? 'longest day ' + (iHi + 1) + ' ' + MONTHS[m - 1] + ', ' + dur(hi) : '';
      light = 'Sunset ' + DB.fmtHM(st0.set) + ' on 1 ' + MONTHS[m - 1] + ', ' + DB.fmtHM(st1.set) + ' on ' + days + ' ' + MONTHS[m - 1] + ' · ' +
        (turn || 'days ' + (dl < 0 ? 'shorten' : 'lengthen') + ' by ' + dur(Math.abs(dl)));
    }
    const wks = rows.map((r) => DB.resolveBlock(r.iso)).filter((c) => c.block && c.block.id === 'marathon').map((c) => c.week);
    const wkLine = wks.length ? 'Weeks ' + roman(Math.min(...wks)) + '–' + roman(Math.max(...wks)) + ' of the block' : '';
    const isFuture = ym + '-01' > today;
    const tally = !runsPlanned ? 'No runs planned this month'
      : isFuture ? '<b>' + fmt(planned) + '</b> km planned · ' + runsPlanned + ' runs'
      : '<b>' + fmt(got) + '</b> of ' + fmt(planned) + ' km recorded · ' + runsGot + ' of ' + runsPlanned + ' runs' + '';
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
    const enters = ty.enter ? 'The sun enters ' + signName(ty.enter.s) + ' on ' + ty.enter.day + ' ' + MONTHS[m - 1] : '';
    view.appendChild(el('<figure class="kl-tymp" role="img" aria-label="' + esc(ty.said) + '">' + ty.svg +
      '<figcaption><span class="kt-key-row" aria-hidden="true"><span><i class="k got"></i>banked</span><span><i class="k plan"></i>planned</span>' +
      '<span><i class="k miss"></i>missed</span><span><i class="k glory"></i>daylight</span></span>' +
      '<span class="kl-light">' + figs(tt([enters, light].filter(Boolean).join(' · '))) + '</span></figcaption></figure>'));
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
      const nm = r.key ? esc(r.key) : r.name ? tt(r.name) : r.feast ? '' : r.quarter ? '<em>' + esc(r.quarter) + '</em>' : '<em>rest</em>';
      const feast = r.feast ? '<i class="kl-note">' + esc(r.feast) + '</i>' : '';
      const km = r.rec ? fmt(r.rec) : r.plan ? fmt(r.plan) : '';
      const offTag = r.skipped ? ' <small>skipped</small>' : r.moved ? ' <small>moved</small>' : '';
      const label = DAY_NAMES[r.di] + ' ' + r.d + ' ' + name + (r.plan ? ', ' + (r.key || r.name) + ', ' + fmt(r.plan) + ' km planned' : r.rec ? ', extra run' : ', no run') +
        (r.rec ? ', ' + fmt(r.rec) + ' km recorded' : r.miss ? ', not recorded' : r.skipped ? ', skipped' : r.moved ? ', moved' : '') +
        (r.feast ? ', ' + r.feast : '') + (r.quarter ? ', ' + r.quarter : '');
      const row = el('<button class="kl-row ' + (r.plan || r.rec ? r.tone : 'rest') + state2 + (r.iso === today ? ' today' : '') + (r.di === 0 ? ' mon' : '') +
        (r.iso < today ? ' past' : '') + (red ? ' red' : '') + (r.key ? ' key' : '') + '" role="listitem" aria-label="' + esc(label) + '">' +
        '<span class="kl-d" aria-hidden="true">' + r.d + '</span><span class="kl-w" aria-hidden="true">' + DAY_SHORT[r.di][0] + '</span>' +
        '<span class="kl-m" aria-hidden="true"><svg viewBox="0 0 12 12">' + moonSVG(6, 6, 4.4, r.mp, 'klmo') + '</svg></span>' +
        '<span class="kl-n" aria-hidden="true">' + nm + (nm && feast ? ' ' : '') + feast + offTag + '</span>' +
        '<span class="kl-km" aria-hidden="true">' + km + '</span></button>');
      row.addEventListener('click', () => { state.view = 'today'; state.dateISO = r.iso; state.expanded = null; window.scrollTo(0, 0); render(); });
      list.appendChild(row);
    });
    view.appendChild(list);
    view.appendChild(el('<p class="fig-cap kl-cap"><span class="fig">Fig. ' + roman(m) + '</span> The Kalendar of ' + esc(name) + '</p>'));
  }

  /* ================= reference view ================= */
  /* The race as it will be run (rule 7): once the half is saved its pace
     leads everywhere on Reference, and the marks the block set out with
     become one quiet line. Before that, the target is the race. */
  function raceNow() {
    const hs = savedHalfSec(), a = hs ? DB.raceAnchor(hs) : null, bare = (p) => String(p || '').replace(/\s*\/km$/, '');
    if (!a) return { name: PLAN.race.goal, pace: bare(PLAN.race.goalPace), band: bare(PLAN.race.goalPace), half: null };
    const rd = DB.buildDay(PLAN.race.date);
    return { name: String(a.target).split(' · ')[0], pace: bare((rd.run && rd.run.run.estPace) || a.pace), band: a.pace, half: hs };
  }
  function raceGoalHTML() {
    const R = raceNow(), P = PLAN.race;
    const marks = [['first goal', P.goal, P.goalPace], ['fallback', P.fallback, P.fallbackPace], ['floor', P.floor, P.floorPace]]
      .filter(([k, name]) => name && name !== R.name && !(R.half && k === 'fallback'))
      .map(([k, name, pace]) => k + ' <span class="nb">' + esc(name) + ' (' + esc(String(pace).replace(/\/km$/, '')) + '/km)</span>');
    const line = marks.join(' · ');
    return '<div class="rc-goal">' + esc(R.name) + '<small>' + esc(R.pace) + '/km</small></div>' +
      (R.half ? '<div class="rc-set">Your ' + esc(recordTime(R.half)) + ' half set it</div>' : '') +
      '<div class="rc-meta">' + line.charAt(0).toUpperCase() + line.slice(1) + '</div>';
  }

  function renderRef() {
    const view = document.getElementById('view');
    view.innerHTML = '';
    /* a pace reads as a figure with its unit beside it, small; "see below"
       becomes a way to get there (v5.0.9) */
    const refRow = (k, v) => {
      const num = v.match(/^(\d+:\d+)\s*(\/km)$/);
      const val = num ? esc(num[1]) + '<small class="u">' + esc(num[2]) + '</small>'
        : /\bsee below\b/.test(v) ? esc((DB.easyBand(DB.weekNumber(todayISO())) || {}).band || v.replace(/\s*—?\s*see below\b/, '')) + ' <button class="ref-jump" data-ref-jump="ref-easy-pace-by-phase">By phase ↓</button>'
        : esc(v);
      return '<div class="ref-row pace-row' + (num ? ' numeric' : '') + '"><span>' + esc(k) + '</span><span class="v">' + val + '</span></div>';
    };
    const section = (id, node) => { node.id = id; node.tabIndex = -1; return node; };
    /* the race gets a statement card, not a table — and no third countdown:
       the top bar carries it on every screen (v5.11) */
    view.appendChild(el('<div class="ref ref-heading" id="ref-top"><h1>Reference</h1></div>'));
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
      raceGoalHTML() +
      (() => { const rd = DB.buildDay(PLAN.race.date); return rd.run ? runSkyHTML(PLAN.race.date, rd.run, 'race', 'rc', null) : ''; })() +
      '<button class="rc-road race-road-open">Splits and gels <span aria-hidden="true">↗</span></button>' +
      '</div>'
    ));
    wireRaceRoad(view);
    if (PLAN.race.course || PLAN.race.conditions) {
      view.appendChild(el(
        '<details class="ref ref-course"><summary>Course & conditions</summary>' +
        (PLAN.race.course ? '<div class="ref-note">' + esc(PLAN.race.course) + '</div>' : '') +
        (PLAN.race.conditions ? '<div class="ref-note">' + esc(PLAN.race.conditions) + '</div>' : '') +
        '</details>'
      ));
    }
    const clear = /CLEAR day expect (\d:\d\d)\s*[–-]\s*(\d:\d\d)/.exec(PLAN.tempoPaceNote);
    const paces = el(
      '<div class="ref" id="ref-paces" tabindex="-1">' +
      '<h2>Paces</h2>' + paceSpectrumHTML() + '<div class="ref-card pace-card">' +
      /* the staircase draws marathon pace in training and the race card
         names the fallback and the floor, so the list keeps the rest */
      PLAN.paces.filter((p) => !/^(Marathon pace in training|Fallback|Floor)/.test(p.type))
        .map((p) => { const R = raceNow(); return R.half && /^Race target/.test(p.type) ? refRow('Race day (' + R.name + ')', R.pace + ' /km') : refRow(p.type, withZones(p.pace) + (/threshold/i.test(p.type) && clear ? ', about ' + clear[1].replace(/\s/g, '') + '–' + clear[2] + ' /km on a clear day' : '')); }).join('') + '</div>' +
      mpStairsHTML() +
      (() => { const A = PLAN.recalibrationAnchors || [], txt = String(PLAN.recalibration || ''), cut = txt.indexOf('Race-day');
        if (!A.length || cut < 0) return '<div class="ref-note">' + esc(txt) + '</div>';
        const hs = savedHalfSec(), hit = hs ? DB.raceAnchor(hs) : null;
        return '<div class="ref-note no-init"><b>The Week 24 half sets race pace</b> · rule 7</div>' +
          '<div class="ref-card rc-anchors" role="table" aria-label="What the half sets"><div class="rca-h" role="row"><span role="columnheader">Half</span><span role="columnheader">Marathon</span><span role="columnheader">Race pace /km</span></div>' +
          A.map((a, i) => { const [target, race] = String(a.target).split(' · ');
            return '<div class="rca-r' + (i === 0 ? ' is-target' : '') + (a === hit ? ' is-yours' : '') + '" role="row"><span role="cell">' + esc(i === 0 ? 'under ' + String(A[1].half).split(/[–-]/)[0] : a.half) + '</span><span role="cell">' + esc(target) + '</span><span role="cell">' + esc(String(race || '').replace(/^race\s*/, '').replace(/\/km$/, '')) + (a === hit ? '<i>your half</i>' : '') + '</span></div>'; }).join('') + '</div>' +
          '<div class="ref-note no-init">' + esc(txt.slice(cut)) + '</div>'; })() +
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
      weekHoursHTML() +
      (() => { const open = PLAN.openQuestions.filter((q) => !/ANSWERED|SHIPPED/.test(q));
        return open.length ? '<h2>Open questions</h2><ul class="ref-list qs">' + open.map((q) => '<li>' + esc(q) + '</li>').join('') + '</ul>' : ''; })() +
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
    const live = chapterReadings();
    Array.from(view.children).filter(node => node.matches('div.ref:not(.ref-heading)')).forEach(node => {
      const heading = node.querySelector('h2'); if (!heading) return;
      const title = heading.textContent;
      const id = node.id || 'ref-' + title.toLowerCase().replace(/[^a-z0-9]+/g,'-');
      const chapter = roman(++chapters);
      const fold = el('<details class="ref-fold" id="' + esc(id) + '" data-disclosure="' + esc(id) +
        '"><summary><b class="chap" aria-hidden="true">' + chapter + '</b><h2>' + esc(title) + '</h2>' + (live[title] ? '<em class="ch-v">' + tt(live[title]) + '</em>' : '') + '<span aria-hidden="true">+</span></summary></details>');
      fold.open = openDetails.has(id);
      node.removeAttribute('id'); node.removeAttribute('tabindex'); heading.remove();
      if (!book.isConnected) node.before(book);
      book.appendChild(fold); fold.appendChild(node);
    });
  }

  /* What each chapter would say if it could say one thing today: the figure
     at the end of its dotted leader (v6.1). An unset one says so. */
  function chapterReadings() {
    const today = todayISO(), wk = DB.weekNumber(today), race = DB.buildDay(PLAN.race.date).run, h = readJSON('hr', null);
    const zs = h && h.rest && h.max ? DB.hrZones(h.rest, h.max) : null, half = savedHalfSec(), p4 = DB.pro4Status(getDone, today);
    const fuel = fuelDay(today), SV = window.Strava, n1 = (n) => String(Math.round(n * 10) / 10), logged = logEntries().length, kept = backupState().count;
    let gels = '', shoe = '';
    for (let i = 0; i < 7 && !gels; i++) {
      const iso = DB.addDays(today, i), r = standingRun(iso), when = i ? DAY_NAMES[DB.dayIndex(iso)].slice(0, 3) : 'today';
      if (r && !shoe) shoe = r.run.shoe + ' ' + when;
      if (r && (r.run.gelsAt || []).length) gels = r.run.gelsAt.length + ' gels ' + when;
    }
    return {
      'Paces': race && race.run.estPace ? 'race ' + String(race.run.estPace).replace(/\s*\/\s*km.*$/, '') : '',
      'Easy pace by phase': (DB.easyBand(wk) || {}).band || '',
      'Heart-rate zones': zs ? 'Z2 ' + zs[1].lo + '–' + zs[1].hi : 'not set',
      'Training log': logged ? logged + (logged === 1 ? ' run' : ' runs') : 'empty',
      'Tune-up recalibrator': half ? recordTime(half) : 'no half yet',
      'Shoes': shoe,
      'Pro 4 odometer': n1(p4.used) + ' of ' + p4.cap + ' km',
      'Daily fuel': fuel ? fuel.t.kcal.toLocaleString('en-GB') + ' kcal' : 'not set',
      'Fuelling': gels,
      'Rules of the block': String(PLAN.rules.length),
      'App': 'v' + APP_VERSION,
      'Reminders': 'calendar',
      'Data': kept + (kept === 1 ? ' entry' : ' entries'),
      'Strava': SV && SV.connected() ? 'connected' : 'off',
    };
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
    const riegel = halfSec * Math.pow(2, 1.06), a = DB.raceAnchor(halfSec);   // T×(42.195/21.0975)^1.06
    const [target, race] = a ? String(a.target).split(' · ') : [];
    return (a ? '<div class="ref-row recal-row is-yours"><span>' + esc(recordTime(halfSec)) + '</span><span class="v"><b>' + esc(target) + '</b> · ' + esc(race || '') + '</span></div>'
      : '<p>' + esc(recordTime(halfSec)) + ' is outside the plan’s table, so it sets no race pace.</p>') +
      '<p>By formula alone (Riegel): ' + esc(fmtClock(riegel)) + ', ' + esc(fmtPace(riegel / 42.195)) + '. The plan’s table allows for a first marathon.</p>';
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
      return '<rect class="rr-band' + (a.first ? ' goal' : '') + (halfSec >= a.lo && halfSec <= a.hi ? ' hit' : '') + '" x="' + x0.toFixed(1) + '" y="' + (Y - 12) + '" width="' + Math.max(4, x1 - x0).toFixed(1) + '" height="12" rx="3"/>' +
        '<text class="rr-l' + (a.first ? ' goal' : '') + (halfSec >= a.lo && halfSec <= a.hi ? ' hit' : '') + '" x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + (Y - 18) + '">' + esc(a.target) + '</text>';
    }).join('');
    const pin = halfSec ? '<path class="rr-pin" d="M' + X(halfSec).toFixed(1) + ' ' + (Y - 15) + ' L' + X(halfSec).toFixed(1) + ' ' + (Y + 2) + '"/>' +
      '<circle class="rr-dot" cx="' + X(halfSec).toFixed(1) + '" cy="' + (Y - 6) + '" r="4"/>' : '';
    return '<figure class="recal-ruler" role="img" aria-label="' + esc('The tune-up anchors on a half-marathon time scale: ' +
      (PLAN.recalibrationAnchors || []).map((a) => a.half + ' means ' + a.target).join('; ') + (halfSec ? '; your time ' + fmtClock(halfSec) : '')) + '">' +
      '<svg' + (anchors.some((a) => halfSec >= a.lo && halfSec <= a.hi) ? ' class="has-hit"' : '') + ' viewBox="0 0 ' + W + ' ' + (Y + 22) + '" aria-hidden="true"><path class="rr-base" d="M12 ' + Y + ' L' + (W - 12) + ' ' + Y + '"/>' +
      ticks + bands + pin + '</svg><figcaption class="fig-cap"><span class="fig">Half</span> → the marathon it earns</figcaption></figure>';
  }

  function buildRecalSection() {
    const saved = readJSONSafeString('recal');
    const wrap = el(
      '<div class="ref"><h2>Tune-up recalibrator</h2><div class="ref-card data-card">' +
      '<div class="recal-fig">' + recalRulerHTML(parseHalf(saved)) + '</div>' +
      (saved ? '' : '<div class="ref-note">After the half on Sun 13 Dec, enter your time. It sets race pace (rule 7).</div>') +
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
          '" width="' + Math.max(0.8, X(e) - X(s) - 0.8).toFixed(1) + '" height="' + RH + '" style="--c:' + (CAT_HUE[b.cat] || CAT_HUE.routine) + '"/>';
      });
      svg += '<text class="wh-d' + (iso === today ? ' now' : '') + '" x="' + (L - 7) + '" y="' + (y + RH - 3) + '">' + DAY_SHORT[i].slice(0, 1) + '</text>';
      if (iso === today) svg += '<rect class="wh-today" x="' + (L - 1.5) + '" y="' + (y - 1.5) + '" width="' + (R - L + 3) + '" height="' + (RH + 3) + '" rx="2"/>';
      days.push(iso);
    }
    const hrs = (m) => { const h = Math.round(m / 30) / 2; return (h === Math.round(h) ? h : h.toFixed(1)) + 'h'; };
    const cats = Object.keys(tot).sort((a, b) => tot[b] - tot[a]);
    const legend = cats.map((c) => '<span><i class="wh-e" style="color:' + (CAT_HUE[c] || CAT_HUE.routine) + '">' + emblemSVG(emblemKind({ cat: c, title: '' })) + '</i>' +
      esc(HOUR_NAMES[c] || c) + ' <b>' + hrs(tot[c]) + '</b></span>').join('') +
      '<span><i class="wh-e wh-night">' + emblemSVG('moon') + '</i>sleep <b>' + hrs(sleep) + '</b></span>';
    const H = TOP + 7 * (RH + GAP) - GAP + 4;
    return '<figure class="week-hours" role="img" aria-label="' + esc('This week as planned, hour by hour: ' +
      cats.map((c) => (HOUR_NAMES[c] || c) + ' ' + hrs(tot[c])).join(', ') + ', sleep ' + hrs(sleep) + '.') + '">' +
      '<figcaption class="wh-head"><span class="fig">Fig.' + (DB.buildDay(days[0]).week ? ' ' + roman(DB.buildDay(days[0]).week) : '') + '</span> This week, hour by hour <small>' + esc(fmtShort(days[0]) + ' – ' + fmtShort(days[6])) + ' · as planned</small></figcaption>' +
      '<svg viewBox="0 0 320 ' + H + '" aria-hidden="true">' + svg + '</svg>' +
      '<div class="wh-legend">' + legend + '</div></figure>';
  }

  /* Marathon pace as a descent (v6.0): a stair from week 14 to the race,
     its treads PLAN.mpSteps, lower as the pace gets quicker, the last tread
     the pace the half set. Every logged marathon-pace segment is a bead at
     the pace it was run, white where the heart rate held Z3 and red where
     it went to Z4, on a thread to the tread it was asked for. */
  function mpStairsHTML() {
    const steps = PLAN.mpSteps || [];
    if (!steps.length) return '';
    const wk = DB.weekNumber(todayISO()), last = DB.weekNumber(PLAN.race.date), first = steps[0].fromWk;
    const R = raceNow(), goal = DB.parsePace(String(PLAN.race.goalPace).replace(/\/km$/, ''));
    const mid = (p) => { const v = String(p).split(/[–-]/).map(DB.parsePace); return (v[0] + (v[1] || v[0])) / 2; };
    const treads = steps.map((s, i) => ({ from: s.fromWk, to: i + 1 < steps.length ? steps[i + 1].fromWk - 1 : last, race: !!s.race,
      say: s.race ? R.band : s.pace, sec: mid(s.race ? R.pace : s.pace) }));
    const hr = getHR();
    const beads = runLogHistory().filter((e) => e.mpPaceSec > 0 && e.iso <= todayISO() && e.iso >= DB.addDays(PLAN.blocks[0].start, (first - 1) * 7) && e.iso <= PLAN.race.date)
      .map((e) => { const w = DB.weekNumber(e.iso), t = treads.find((x) => w >= x.from && w <= x.to), v = hr && e.mpHr ? DB.zoneOf(e.mpHr, hr.rest, hr.max) : null;
        return { e, t, wx: w + DB.dayIndex(e.iso) / 7, z: v && v.z ? v.z : null }; });
    const all = treads.map((t) => t.sec).concat(beads.map((b) => b.e.mpPaceSec), goal);
    const slow = Math.max(...all) + 8, fast = Math.min(...all) - 4;
    const W = 340, L = 34, RT = 334, TOP = 14, FOOT = 208, LOW = 186;
    const X = (w) => L + ((w - first) / (last + 1 - first)) * (RT - L), Y = (sec) => TOP + ((slow - sec) / (slow - fast)) * (LOW - TOP), n = (v) => v.toFixed(1);
    let svg = '<defs><linearGradient id="mst" gradientUnits="userSpaceOnUse" x1="0" y1="' + TOP + '" x2="0" y2="' + FOOT + '"><stop offset="0" class="ms-g0"/><stop offset="1" class="ms-g1"/></linearGradient></defs>';
    /* the pace scale, every twenty seconds */
    for (let t = Math.ceil(fast / 20) * 20; t <= slow; t += 20) {
      if (Math.abs(Y(t) - Y(goal)) < 17) continue;
      svg += '<path class="ms-grid" d="M' + L + ' ' + n(Y(t)) + ' H' + RT + '"/><text class="ms-t" x="' + (L - 6) + '" y="' + n(Y(t) + 3.5) + '">' + DB.fmtPaceSec(t) + '</text>';
    }
    /* the stone of the stair, lit from the left: each block with its top
       face, and the riser it drops by shaded with hatching */
    const DX = 7, DY = 5;
    treads.forEach((t, i) => {
      const a = X(t.from), b = X(t.to + 1), y = Y(t.sec), next = treads[i + 1], now = wk >= t.from && wk <= t.to;
      const drop = next ? Math.max(0, Y(next.sec) - y) : FOOT - y, wide = next ? DX : 0;
      svg += '<rect class="ms-stone' + (now ? ' now' : '') + '" x="' + n(a) + '" y="' + n(y) + '" width="' + n(b - a) + '" height="' + n(FOOT - y) + '"/>' +
        '<path class="ms-top" d="M' + n(a) + ' ' + n(y) + ' l' + DX + ' -' + DY + ' H' + n(b + wide) + ' L' + n(b) + ' ' + n(y) + ' Z"/>';
      if (next && drop > 1) {
        let h = '';
        for (let k = 1.5; k < drop; k += 2.2) h += 'M' + n(b) + ' ' + n(y + k) + ' l' + DX + ' -' + DY;
        svg += '<path class="ms-side" d="M' + n(b) + ' ' + n(y) + ' l' + DX + ' -' + DY + ' v' + n(drop) + ' l-' + DX + ' ' + DY + ' Z"/><path class="ms-hatch" d="' + h + '"/>';
      }
      if (i) svg += '<path class="ms-joint" d="M' + n(a) + ' ' + n(Math.max(y, Y(treads[i - 1].sec))) + ' V' + FOOT + '"/>';
    });
    svg += '<path class="ms-goal" d="M' + L + ' ' + n(Y(goal)) + ' H' + RT + '"/><text class="ms-t" x="' + (L - 6) + '" y="' + n(Y(goal) + 3.5) + '">' + DB.fmtPaceSec(goal) + '</text>';
    treads.forEach((t) => {
      const now = wk >= t.from && wk <= t.to;
      svg += '<path class="ms-tread' + (t.race ? ' race' : '') + (now ? ' now' : '') + '" d="M' + n(X(t.from)) + ' ' + n(Y(t.sec)) + ' H' + n(X(t.to + 1)) + '"/>';
      if (t.race) svg += '<text class="ms-race" x="' + RT + '" y="' + n(Y(t.sec) - 10) + '">RACE ' + esc(R.pace) + '</text>' +
        '<circle class="ms-gun" cx="' + n(X(last + 6.5 / 7)) + '" cy="' + n(Y(t.sec)) + '" r="4"/>';
    });
    beads.forEach((b) => {
      const x = n(X(b.wx)), y = Y(b.e.mpPaceSec);
      if (b.t && Math.abs(Y(b.t.sec) - y) > 6) svg += '<path class="ms-thread" d="M' + x + ' ' + n(y) + ' V' + n(Y(b.t.sec)) + '"/>';
      svg += '<circle class="ms-bead' + (b.z == null ? ' plain' : b.z >= 4 ? ' hot' : '') + '" cx="' + x + '" cy="' + n(y) + '" r="4.2"><title>' + esc(fmtShort(b.e.iso) + ': ' + DB.fmtPaceSec(Math.round(b.e.mpPaceSec)) + '/km' + (b.e.mpHr ? ' at ' + b.e.mpHr + ' bpm' : '')) + '</title></circle>';
    });
    if (wk >= first && wk <= last) svg += '<path class="ms-now" d="M' + n(X(wk) + 1) + ' ' + (FOOT + 1) + ' H' + n(X(wk + 1) - 1) + '"/>';
    const marks = [first, 18, 22, 26, last].filter((w) => Math.abs(w - wk) > 1 || w === wk);
    (wk >= first && wk <= last && !marks.includes(wk) ? marks.concat(wk) : marks).forEach((w) => {
      svg += '<text class="ms-w' + (w === wk ? ' now' : '') + '" x="' + n(X(w + 0.5)) + '" y="' + (FOOT + 15) + '">' + w + '</text>'; });
    /* this week, in words */
    const here = treads.find((t) => wk >= t.from && wk <= t.to);
    let say = '';
    if (here) say = '<p class="is-now"><b>Week ' + wk + ': ' + esc(here.say) + '/km</b>' + (here.race ? (R.half ? ', the pace your half set.' : ', the target until the half sets it.') : (here.to > here.from ? ', the step for weeks ' + here.from + '–' + here.to + '.' : ', this week’s step.')) + '</p>';
    else if (wk < first) say = '<p class="is-now">Starts in week ' + first + ' at ' + esc(treads[0].say) + '/km.</p>';
    const lb = beads[beads.length - 1];
    if (lb) say += '<p>Last run at it: ' + DB.fmtPaceSec(Math.round(lb.e.mpPaceSec)) + '/km' + (lb.e.mpHr ? ' at ' + lb.e.mpHr + ' bpm' : '') + ' on ' + esc(fmtShort(lb.e.iso)).replace(' ', '\u00a0') + (lb.z ? ', <span class="nb">in Z' + lb.z + '</span>' : '') + '.</p>';
    /* the log against the stair (v5.20): the pace the next MP run will be
       asked for, when the heart rate has not yet let it step down */
    for (let i = 0; i <= 70; i++) {
      const d = DB.addDays(todayISO(), i), day = DB.buildDay(d);
      if (!day.run || !DB.isMpSession(day.run.title) || !DB.mpSegmentKm(day.run.title)) continue;
      if (i === 0 && (getRunLogEntry(d) || {}).sec > 0) continue;      // today's is run: the next one
      const step = mpPaceFor(d), why = mpWhy(step);
      if (step.earned && why) say += '<p class="mp-earned"><b>Your next MP run · ' + esc(fmtShort(d)) + ' ' + esc(step.say) + '</b><br>' + esc(why.charAt(0).toUpperCase() + why.slice(1)) + '.</p>';
      break;
    }
    const label = 'Marathon pace by week: ' + treads.map((t) => 'week ' + t.from + (t.to > t.from ? ' to ' + t.to : '') + ', ' + t.say).join('; ') +
      (beads.length ? '. Run: ' + beads.map((b) => fmtShort(b.e.iso) + ' ' + DB.fmtPaceSec(Math.round(b.e.mpPaceSec)) + (b.z ? ' in Z' + b.z : '')).join(', ') : '');
    const hot = beads.some((b) => b.z >= 4), cool = beads.some((b) => b.z && b.z < 4);
    return '<figure class="mp-ladder"><figcaption>Marathon pace, week by week</figcaption>' +
      '<svg viewBox="0 0 ' + W + ' ' + (FOOT + 20) + '" role="img" aria-label="' + esc(label) + '">' + svg + '</svg>' +
      (beads.length ? '<div class="ms-key">' + (cool ? '<span><i class="k"></i>Z3 or easier</span>' : '') + (hot ? '<span><i class="k hot"></i>into Z4</span>' : '') + '<span><i class="k line"></i>' + (R.half ? 'first target' : 'target') + '</span></div>' : '') +
      '<div class="ms-say">' + glue(say) + '</div>' +
      '<details class="journey-method ms-rule"><summary>How the pace moves</summary><p>' + esc(PLAN.mpStepRule || '') + '</p></details></figure>';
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
    /* the race as the half set it, and the first target faint behind it;
       before the half, the target and its fallback */
    const R = raceNow(), pace = (p) => DB.parsePace(String(p || '').replace(/\/km$/, '')), goal = pace(PLAN.race.goalPace);
    const mp = pace(R.pace), st = R.half ? (goal !== mp ? goal : null) : pace(PLAN.race.fallbackPace);
    const tm = String(PLAN.tempoPaceNote || '').match(/CLEAR day expect (\d:\d\d)\s*[–-]\s*(\d:\d\d)/);
    const [tl, th] = tm ? [DB.parsePace(tm[1]), DB.parsePace(tm[2])] : [null, null];
    if (!bl || !bh || !mp) return '';
    const lastMp = runLogHistory().filter((e) => e.mpPaceSec > 0 && e.iso <= todayISO()).pop();
    const pts = [bl, bh, mp, st, tl, th, lastMp && lastMp.mpPaceSec].filter(Boolean);
    const slow = Math.ceil((Math.max(...pts) + 8) / 15) * 15, fast = Math.floor((Math.min(...pts) - 8) / 15) * 15;
    const L = 12, RT = 308, AX = 62, X = (sec) => L + ((slow - sec) / (slow - fast)) * (RT - L);
    let svg = '';
    for (let t = Math.ceil(fast / 30) * 30; t <= slow; t += 30) {
      svg += '<path class="ps-tick" d="M' + X(t).toFixed(1) + ' ' + (AX - 3) + ' V' + (AX + 3) + '"/>' +
        '<text class="ps-t" x="' + X(t).toFixed(1) + '" y="' + (AX + 14) + '">' + DB.fmtPaceSec(t) + '</text>';
    }
    svg = '<path class="ps-axis" d="M' + L + ' ' + AX + ' H' + RT + '"/>' + svg;
    /* easy: the band on the axis, lit grey */
    svg += '<rect class="ps-easy" x="' + X(bh).toFixed(1) + '" y="' + (AX - 5) + '" width="' + (X(bl) - X(bh)).toFixed(1) + '" height="10" rx="5"/>' +
      '<text class="ps-l" x="' + ((X(bh) + X(bl)) / 2).toFixed(1) + '" y="' + (AX - 13) + '">EASY</text>';
    /* threshold readout: dashed, red, as a readout */
    if (tl && th) svg += '<rect class="ps-tempo" x="' + X(th).toFixed(1) + '" y="' + (AX - 5) + '" width="' + (X(tl) - X(th)).toFixed(1) + '" height="10" rx="5"/>' +
      '<text class="ps-l hard" x="' + ((X(th) + X(tl)) / 2).toFixed(1) + '" y="' + (AX - 13) + '">' + 'Z4</text>';
    /* the race target's own mark, and the fallback beside it */
    svg += '<path class="ps-mp" d="M' + X(mp).toFixed(1) + ' ' + (AX - 27) + ' V' + (AX + 5) + '"/>' +
      '<text class="ps-race" x="' + X(mp).toFixed(1) + '" y="' + (AX - 33) + '">' + DB.fmtPaceSec(mp) + '</text>' +
      '<text class="ps-l mp" x="' + X(mp).toFixed(1) + '" y="' + (AX - 54) + '">' + (R.half ? 'RACE' : 'TARGET') + '</text>';
    if (st) svg += '<path class="ps-st' + (R.half ? ' was' : '') + '" d="M' + X(st).toFixed(1) + ' ' + (AX - 10) + ' V' + (AX + 5) + '"/>' +
      '<circle class="ps-stdot' + (R.half ? ' was' : '') + '" cx="' + X(st).toFixed(1) + '" cy="' + (AX - 10) + '" r="2.6"/>';
    /* the distance between easy and marathon pace, bracketed under the line */
    const gap = bl - mp, gy = AX + 26;
    if (gap > 0) svg += '<path class="ps-gap" d="M' + X(bl).toFixed(1) + ' ' + (gy - 4) + ' V' + gy + ' H' + X(mp).toFixed(1) + ' V' + (gy - 4) + '"/>' +
      '<text class="ps-g" x="' + ((X(bl) + X(mp)) / 2).toFixed(1) + '" y="' + (gy + 11) + '">' + gap + ' s/km easy → ' + (R.half ? 'race' : 'target') + '</text>';
    if (lastMp) {
      const x = X(lastMp.mpPaceSec);
      svg += '<path class="ps-you" d="M' + x.toFixed(1) + ' ' + (AX - 8) + ' V' + (AX + 8) + '"/><circle class="ps-youdot" cx="' + x.toFixed(1) + '" cy="' + (AX + 8) + '" r="2.4"/>';
    }
    const label = 'Paces, slower to the left: easy ' + band.band + ', race ' + (R.half ? 'pace ' : 'target ') + DB.fmtPaceSec(mp) +
      (st ? (R.half ? ', first target ' : ', fallback ') + DB.fmtPaceSec(st) : '') + (tl ? ', threshold readout ' + tm[1] + '–' + tm[2] : '') +
      (lastMp ? '; your last marathon-pace segment ' + DB.fmtPaceSec(Math.round(lastMp.mpPaceSec)) : '');
    return '<figure class="pace-spectrum" role="img" aria-label="' + esc(label) + '"><svg viewBox="0 0 320 ' + (gy + 16) + '" aria-hidden="true">' + svg + '</svg>' +
      '<figcaption class="pl-cap"><span><i class="k ps-ke"></i>easy · Wk ' + DB.weekNumber(todayISO()) + '</span><span><i class="k ps-kmp"></i>' + (R.half ? 'race' : 'target') + '</span>' +
      (st ? '<span><i class="k ps-kst' + (R.half ? ' was' : '') + '"></i>' + (R.half ? 'first target ' : 'fallback ') + DB.fmtPaceSec(st) + '</span>' : '') +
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
  function openRefChapter(id) {
    state.view = 'ref'; openDetails.add(id); render();
    const s = document.getElementById(id);
    if (s) { s.scrollIntoView({ block: 'start' }); const f = s.querySelector('summary'); if (f) f.focus({ preventScroll: true }); }
  }
  const openFuelChapter = () => openRefChapter('ref-daily-fuel');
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
     Redrawn in v6.0 as an engraved plate: a wide shallow bowl cut away to
     show the wine, a calyx of gadroon petals under it, a solid stem with a
     faceted knop, and a six-lobed foot, shaded in greys from one side light.
     Decorative: the figures say it. */
  let cupN = 0;
  function chaliceSVG(frac, lit, line) {
    const n = (v) => String(Math.round(v * 10) / 10), u = 'cup' + (cupN++), C = 40;
    const top = 13, bot = 53, rx = 34, lev = bot - (bot - top) * Math.max(0.08, Math.min(1, frac));
    /* the bowl's half-width at a height: wide and shallow, a full curve */
    const half = (y) => rx * Math.pow(Math.max(0, 1 - Math.pow((y - top) / (bot - top), 2.5)), 0.52);
    const side = (from, to, k) => { let d = ''; for (let i = 0; i <= 14; i++) { const y = from + (to - from) * i / 14; d += (i ? ' L' : '') + n(C + k * half(y)) + ' ' + n(y); } return d; };
    const bowl = 'M' + side(top, bot, -1) + ' L' + side(bot, top, 1) + ' Z';
    /* the calyx: gadroon petals closed round the foot of the bowl, narrower
       as they turn away */
    const px = (a) => Math.sin(a), petals = [-3, 3, -2, 2, -1, 1, 0].map((k) => {
      const a0 = (k - 0.5) * 0.43, a1 = (k + 0.5) * 0.43, am = k * 0.43, tip = 37 + 5.5 * (1 - Math.cos(am)), w = half(tip + 5);
      const x0 = C + w * px(a0), x1 = C + w * px(a1), xm = C + (w + 1) * px(am), b0 = C + 6 * px(a0), b1 = C + 6 * px(a1);
      const d = 'M' + n(b0) + ' 53.5 C' + n(C + w * 0.62 * px(a0)) + ' 51 ' + n(x0) + ' 47 ' + n(x0) + ' ' + n(tip + 5) +
        ' Q' + n(x0 + (xm - x0) * 0.25) + ' ' + n(tip + 0.6) + ' ' + n(xm) + ' ' + n(tip) + ' Q' + n(x1 - (x1 - xm) * 0.25) + ' ' + n(tip + 0.6) + ' ' + n(x1) + ' ' + n(tip + 5) +
        ' C' + n(x1) + ' 47 ' + n(C + w * 0.62 * px(a1)) + ' 51 ' + n(b1) + ' 53.5 Z';
      let h = '';      /* the side of each petal turned from the light */
      for (let q = 1; q <= 3; q++) { const f = q / 4.2, xa = x1 - (x1 - xm) * f; h += 'M' + n(xa) + ' ' + n(tip + 4.5 - f * 2.6) + ' Q' + n(xa - (xa - C) * 0.1) + ' 47.5 ' + n(C + (xa - C) * 0.42) + ' 51.6'; }
      return '<path class="cup-m" fill="url(#' + u + 'm)" d="' + d + '"/><path class="cup-h" d="' + h + '"/>';
    }).join('');
    /* the foot: six lobes seen from a little above, four of them in front */
    const edge = [9, 17.5, 31, 49, 62.5, 71], base = [101, 106.5, 109.5, 109.5, 106.5, 101];
    let lobe = '', rib = '';
    edge.slice(1).forEach((x, i) => { const x0 = edge[i], y0 = base[i], y1 = base[i + 1], mx = (x0 + x) / 2, dip = 3 + (x - x0) * 0.24;
      lobe += ' Q' + n(mx + (i - 2) * 2.4) + ' ' + n(Math.max(y0, y1) + dip) + ' ' + x + ' ' + y1; });
    [1, 2, 3, 4].forEach((i) => { rib += 'M' + edge[i] + ' ' + base[i] + ' Q' + n(C + (edge[i] - C) * 0.42) + ' ' + n(base[i] - 8) + ' ' + n(C + (edge[i] - C) * 0.13) + ' 84'; });
    const foot = 'M36 80 C35.4 90 26 95.5 9 101' + lobe + ' C54 95.5 44.6 90 44 80 Z';
    let fh = '';
    for (let k = 0; k < 7; k++) fh += 'M' + n(46 + k * 2.9) + ' ' + n(90.5 + k * 1.35) + ' q' + n(3 + k * 0.5) + ' ' + n(6 + k * 0.4) + ' ' + n(2.6 + k * 0.35) + ' ' + n(13.5 - k * 0.9);
    let bh = '';       /* the bowl's shadowed side, hatched along its curve */
    for (let k = 0; k < 5; k++) { const f = 0.97 - k * 0.055; bh += 'M'; for (let i = 0; i <= 8; i++) { const y = top + 3 + k * 1.6 + i * (22 - k * 2.4) / 8; bh += (i ? ' L' : '') + n(C + f * half(y)) + ' ' + n(y); } }
    const knop = 'M29 66 L33.5 60.6 H46.5 L51 66 L46.5 71.4 H33.5 Z';
    return '<svg class="cup' + (lit ? ' lit' : '') + '" viewBox="0 0 80 122" aria-hidden="true" focusable="false"><defs><clipPath id="' + u + '"><path d="' + bowl + '"/></clipPath>' +
      '<linearGradient id="' + u + 'w" gradientUnits="userSpaceOnUse" x1="6" y1="0" x2="74" y2="0"><stop offset="0" class="cup-w1"/><stop offset=".34" class="cup-w0"/><stop offset="1" class="cup-w1"/></linearGradient>' +
      '<linearGradient id="' + u + 'm" gradientUnits="userSpaceOnUse" x1="8" y1="0" x2="72" y2="0"><stop offset="0" class="cup-m1"/><stop offset=".36" class="cup-m0"/><stop offset=".66" class="cup-m1"/><stop offset="1" class="cup-m2"/></linearGradient>' +
      '<linearGradient id="' + u + 's" gradientUnits="userSpaceOnUse" x1="33" y1="0" x2="48" y2="0"><stop offset="0" class="cup-m1"/><stop offset=".36" class="cup-m0"/><stop offset="1" class="cup-m2"/></linearGradient></defs>' +
      '<path class="cup-in" d="' + bowl + '"/>' +
      '<g clip-path="url(#' + u + ')"><rect class="cup-w" fill="url(#' + u + 'w)" x="0" y="' + n(lev) + '" width="80" height="' + n(bot - lev + 1) + '"/><path class="cup-h" d="' + bh + '"/></g>' +
      '<ellipse class="cup-men" cx="40" cy="' + n(lev) + '" rx="' + n(half(lev)) + '" ry="' + n(3.6 * half(lev) / rx) + '"/>' +
      (line != null ? '<path class="cup-target" d="M2 ' + n(bot - (bot - top) * line) + 'H78"/>' : '') +
      petals +
      '<path class="cup-line" d="M' + side(top, bot, -1) + ' L' + side(bot, top, 1) + '"/><ellipse class="cup-rim" cx="40" cy="' + top + '" rx="34" ry="4.4"/>' +
      '<path class="cup-m" fill="url(#' + u + 's)" d="M35 53 H45 L42.8 61 H37.2 Z M37.2 71 H42.8 L44 81 H36 Z"/>' +
      '<path class="cup-m" fill="url(#' + u + 'm)" d="M33 52 H47 L46 55.4 H34 Z"/>' +
      '<path class="cup-edge" d="' + foot + '" transform="translate(0 4)"/><path class="cup-m" fill="url(#' + u + 'm)" d="' + foot + '"/><path class="cup-rib" d="' + rib + '"/><path class="cup-h" d="' + fh + '"/>' +
      '<path class="cup-m" fill="url(#' + u + 's)" d="' + knop + '"/><path class="cup-rib" d="M29 66 H33 M47 66 H51 M33.5 60.6 L36 66 L33.5 71.4 M46.5 60.6 L44 66 L46.5 71.4"/><path class="cup-gem" d="M40 61.8 L43 66 L40 70.2 L37 66 Z"/></svg>';
  }
  const EAT_ASK_MIN = 19 * 60;   // from the evening on, today's card asks for the day's totals (v6.0)
  const EAT_LINE = 0.82;   // with the day's totals in, the target sits here in the cup
  function buildFuelCard(iso, day) {
    const f = fuelDay(iso, day), today = iso === todayISO(), name = today ? 'Today’s fuel' : 'The day’s fuel';
    if (!f) {
      const b = el('<button class="fuel-set"><i class="fd-emb">' + emblemSVG('goblet') + '</i><span><b>' + name +
        '</b> · set your weight, height and age once for a daily calorie target</span><span class="fs-go" aria-hidden="true">↗</span></button>');
      b.addEventListener('click', openFuelChapter);
      return b;
    }
    const eatFirst = state.eatEdit === iso || (today && nowMin() >= EAT_ASK_MIN && !bankedEaten(iso));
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
      '</summary><div class="fx-more">' + (eatFirst ? eatHTML(iso, E) : '') + '<div class="fd-rows">' + fuelRowsHTML(t) + '</div>' + (iso <= todayISO() && !eatFirst ? eatHTML(iso, E) : '') +
      '<p class="fd-note">Protein ' + PLAN.energy.macros.proteinGPerKg + ' g/kg every day, spread over the meals · fat about a quarter of the day · carbs the rest, never under what the training asks. ' +
      'An estimate to aim at, built from your body (Reference → Daily fuel), the day’s sessions and the phase.</p></div></details>' +
      (eatFirst && state.eatEdit !== iso ? '<button class="fx-ask" data-eat="edit">Enter today’s totals<span aria-hidden="true">↗</span></button>' : '') + '</section>');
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
      if (a === 'edit') { state.eatEdit = iso; state.eatDraft = null; card.querySelector('.fx').open = true; }
      else {
        if (a === 'clear') { try { localStorage.removeItem(eatKey(iso)); } catch (e) { /* storage blocked: nothing kept to remove */ } }
        state.eatEdit = null; state.eatDraft = null;
      }
      render();
      const form = a === 'edit' && document.querySelector('.fx-eat-form');
      if (form) { scrollUnderBar(form, 4); form.querySelector('input').focus({ preventScroll: true }); }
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
      /* the cup is what the evening's numbers were for: it is brought into view and filled */
      const cup = document.querySelector('#view .fx-wrap');
      if (cup) { cup.classList.add('poured'); scrollUnderBar(cup); }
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
          '<figcaption class="fxw-key">Each cup shows its day against the week’s biggest</figcaption></figure>' +
        '<div class="fw" aria-label="This week’s targets">' + week.map((w) => '<div class="fw-row' + (w.iso === now ? ' today' : '') + (w.iso < now ? ' past' : '') + '">' +
          '<span class="fw-d">' + esc(DAY_SHORT[DB.dayIndex(w.iso)].slice(0, 3)) + '</span><span class="fw-w">' + esc(plainTitle(what(w))) + '</span>' +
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
  function logEntries() {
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
    return entries;
  }
  /* EF is only comparable WITHIN an effort class. A Z1 buffer run and a
     30 km long run and a 4 km easy run produce three different numbers
     for reasons that have nothing to do with fitness, so one pooled
     line would read as noise — or worse, as a collapse on any week
     that happened to end with a shakeout. One trend per class. */
  /* EF translated into the unit a runner thinks in: pace at the heart rate
     these runs are usually done at (the median of the window), at the
     start and end of the fitted line. Same data, same fit, no new claim. */
  function paceAtHr(chart) {
    const pts = chart.points;
    if (pts.length < 4) return null;
    const hrs = pts.map(p => p.hr).filter(h => Number.isFinite(h) && h > 0).sort((a, b) => a - b);
    if (hrs.length < 4) return null;
    const hr = Math.round(hrs[Math.floor(hrs.length / 2)]);
    const mx = pts.reduce((a, p) => a + p.t, 0) / pts.length, my = pts.reduce((a, p) => a + p.pct, 0) / pts.length;
    const at = t => Math.round(60000 / (chart.reference.ef * (1 + (my + chart.change * (t - mx)) / 100) * hr));
    return { hr, from: at(0), to: at(1) };
  }
  function paceAtHrHTML(chart) {
    const r = paceAtHr(chart);
    return r ? '<p class="ef-pace">At your usual <b>' + r.hr + ' bpm</b>: about <b>' + DB.fmtPaceSec(r.from) + '</b> → <b>' + DB.fmtPaceSec(r.to) +
      '/km</b> across these runs, read off the fitted line.</p>' : '';
  }
  /* the last few runs against the four weeks before them (v5.24): a fact */
  function recentHTML(list, signed) {
    const r = DB.efRecent(list), c = PLAN.efRecent;
    if (!r || !c) return '';
    const parts = String(c.text).replace('{n}', r.n).replace('{m}', r.m).split('{pct}');
    return '<p class="ef-pace ef-recent">' + esc(parts[0]) + '<b>' + signed(r.pct) + '</b>' + esc(parts[1] || '') + '</p>';
  }
  function efChartHTML(entries, cls, label, brief) {
    const eligible = entries.filter(e => e.cls === cls && !e.tooHot && !e.x && e.iso <= todayISO() && e.efTrend != null)
      .map(e => ({ ...e, ef: e.efTrend }));
    const chart = window.EFChart.chart(eligible);
    if (!chart) return '';
    const signed = n => (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    const date = iso => Number(iso.slice(8)) + ' ' + MONTHS[Number(iso.slice(5,7))-1];
    const pts = chart.points;
    const status = pts.length < 4 ? 'Building a picture' : Math.abs(chart.change) < 2
      ? 'Holding steady' : chart.change > 0 ? 'Efficiency trending up' : 'Efficiency trending down';
    /* the journey's short chart stops at the last line it needs */
    const low = brief ? Math.min(...chart.ticks.map(t => t.y).filter(y => y >= Math.max(...pts.map(p => p.y)) - .5)) : 158;
    const ticks = chart.ticks.filter(t => t.y <= low + .5).map(t => '<line x1="48" x2="326" y1="' + t.y + '" y2="' + t.y + '" class="' +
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
    const svg = '<svg viewBox="0 0 340 ' + (low + 36) + '" width="340" height="' + (low + 36) + '" role="img" aria-label="' +
      esc(label + ' run EF relative to ' + chart.reference.iso + '. Scale minus ' + chart.extent +
      ' to plus ' + chart.extent + ' percent. ' + pts.length + ' runs. Fitted change ' + signed(chart.change)) + '">' +
      ticks + art + '<polyline points="' + pts.map(p => p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ') + '"/>' + dots +
      '<text x="48" y="' + (low + 26) + '">' + date(pts[0].iso) + '</text><text x="326" y="' + (low + 26) + '" text-anchor="end">' +
      date(pts[pts.length-1].iso) + '</text></svg>';
    if (brief) return { n, svg, chart };
    return '<figure class="ef-chart ef-' + esc(cls) + '"><figcaption><span class="ef-kind">' + esc(label.charAt(0).toUpperCase() + label.slice(1)) +
      ' run efficiency</span><strong>' + status + '</strong></figcaption>' +
      svg +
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
  /* Fitness on the journey (v6.0): the easy runs' efficiency, its verdict
     in one line in the unit a runner thinks in, and the long runs' in a
     second. The full reading stays in the Training log. */
  function fitnessHTML() {
    const entries = logEntries(), easy = efChartHTML(entries, 'easy', 'easy', true), long = efChartHTML(entries, 'long', 'long', true);
    const lead = easy || long;
    if (!lead) return '';
    const say = (c, kind) => {
      const r = c && paceAtHr(c.chart);
      if (!r) return '';
      const d = r.from - r.to, since = fmtShort(c.chart.points[0].iso);
      return '<b>' + kind + ' at ' + r.hr + ' bpm: ' + DB.fmtPaceSec(r.to) + '/km</b>, ' +
        (Math.abs(d) < 2 ? 'the same as on ' : Math.abs(d) + ' s/km ' + (d > 0 ? 'quicker' : 'slower') + ' than on ') + esc(since) + '.';
    };
    const lines = [say(easy, 'Easy runs'), say(long, 'Long runs')].filter(Boolean);
    return '<section class="fitness"><div class="journey-section-title"><h2>Fitness</h2></div>' +
      (lines.length ? lines.map((l) => '<p class="fit-say">' + l + '</p>').join('') : '<p class="fit-say">' + lead.n + ' runs so far, too few to call a trend.</p>') +
      '<figure class="ef-chart ef-' + (easy ? 'easy' : 'long') + '">' + lead.svg +
      '<figcaption>Speed per heartbeat, ' + (easy ? 'easy' : 'long') + ' runs, against the first one logged</figcaption></figure>' +
      '<button class="fit-more">Every run, in the Training log <span aria-hidden="true">↗</span></button></section>';
  }
  function buildTrainingLogSection() {
    const entries = logEntries();
    if (!entries.length) {
      return el(
        '<div class="ref"><h2>Training log</h2>' +
        '<div class="ref-note">Nothing logged yet. After a run, tap <b>Log this run</b> on ' +
        'the run card — the app computes pace and EF (metres per minute ÷ heart rate) and ' +
        'trends it here. EF rising while easy runs stay easy is the block working.</div></div>'
      );
    }
    let spark = recordsHTML(savedProgress()) + efChartHTML(entries, 'easy', 'easy') + efChartHTML(entries, 'long', 'long');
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
        const tone = ['var(--cat-routine)','var(--t2)','var(--text)','var(--accent)','var(--accent-fill)'];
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
       the race shoe's red — solid once run, faint while to come, dashed
       if optional — and a pointer on the rim at the kilometres spent. */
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
    /* the reading is a pointer on the rim, so it never crosses the figure */
    const [px, py] = at(p4.used, R - 10), rot = (-90 + Math.min(1, p4.used / cap) * 180).toFixed(1);
    const gauge = '<figure class="odo-gauge" role="img" aria-label="' + fmt(p4.used) + ' km used, ' + fmt(p4.toCome) +
      ' to come, of about ' + cap + '"><svg viewBox="0 0 320 146" aria-hidden="true">' +
      '<path class="od-track" d="' + arcD(0, cap, R) + '"/>' + segs + ticks +
      '<path class="od-ptr" transform="translate(' + px.toFixed(1) + ' ' + py.toFixed(1) + ') rotate(' + rot + ')" d="M0 -3 L5.5 9 L0 6.5 L-5.5 9 Z"/>' +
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
    if (state.view !== 'plan' && typeof hideMomentPill === 'function' && !(momentPill && momentPill.classList.contains('stays'))) hideMomentPill();
    document.querySelectorAll('details[data-disclosure]').forEach(node => {
      if (node.open) openDetails.add(node.dataset.disclosure);
      else openDetails.delete(node.dataset.disclosure);
    });
    const held = focusMark();
    renderHeader();
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('active', t.getAttribute('data-nav') === state.view ||
        (t.getAttribute('data-nav') === 'more' && (state.view === 'plan' || state.view === 'ref' || state.view === 'kal')));
    });
    viewArriving = viewKeyOf() !== lastViewKey;
    if (state.view === 'today') renderToday();
    else if (state.view === 'week') renderWeek();
    else if (state.view === 'plan') renderPlan();
    else if (state.view === 'kal') renderKal();
    else renderRef();

    /* stagger the view's sections so arrival cascades everywhere */
    const vc = document.getElementById('view');
    Array.prototype.forEach.call(vc.children, (c, i) => c.style.setProperty('--i', i));

    /* fade content in on real navigation only — never on tick re-renders */
    const viewKey = viewKeyOf();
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
      /* a new page is read from its top, in the frame it arrives in (v6.0) */
      if (dir) window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
      /* a tick or a minute's re-render is not an arrival: nothing replays */
      document.getElementById('view').classList.remove('anim', 'slide-next', 'slide-prev');
    }
    paintSky(viewKey !== skyKeyPainted);
    skyKeyPainted = viewKey;
    revealArt();
    refocus(held);
  }
  /* A redraw replaces the button that asked for it: its new counterpart
     takes the focus, so a keyboard or VoiceOver keeps its place. Fields are
     left alone (focusing one would raise the keyboard). */
  function focusMark() {
    const a = document.activeElement, v = document.getElementById('view');
    if (!a || !v.contains(a) || !/^(BUTTON|SUMMARY|A)$/.test(a.tagName)) return null;
    const same = (n) => n.tagName === a.tagName && n.classList[0] === a.classList[0] && ['act', 'd', 'm', 'bid', 'jt', 'date'].every((k) => n.dataset[k] === a.dataset[k]);
    const card = a.closest('[data-bid]'), bid = card && card.dataset.bid, all = [...v.querySelectorAll(a.tagName)].filter(same);
    return { same, bid, i: all.indexOf(a) };
  }
  function refocus(m) {
    if (!m || (document.activeElement && document.activeElement !== document.body)) return;
    const v = document.getElementById('view'), card = m.bid && v.querySelector('[data-bid="' + CSS.escape(m.bid) + '"]');
    const n = (card && ([...card.querySelectorAll('button, summary, a')].find(m.same) || card.querySelector('.more-btn, button'))) || (!m.bid && [...v.querySelectorAll('button, summary, a')].filter(m.same)[m.i]);
    if (n) n.focus({ preventScroll: true });
  }
  let skyKeyPainted = '';
  /* The art below the fold (the clock, the wall, the key days) starts its
     arrival when it scrolls into view, not while it is still off screen. */
  const viewKeyOf = () => state.view + '|' + (state.view === 'today' ? state.dateISO : state.view === 'week' ? state.weekAnchor : state.view === 'kal' ? state.kalMonth : state.view === 'plan' ? state.journeyTab : '');
  let viewArriving = true;
  let artObserver = null, restObserver = null;
  function revealArt() {
    const nodes = document.querySelectorAll('#view .daywheel, #view .nave, #view .journey-landmarks, #view .tl, #view .kl-tymp');
    if (!('IntersectionObserver' in window)) { nodes.forEach((n) => n.classList.add('in')); return; }
    /* a quarter in view, or (for the tall timeline) a good stretch of it */
    if (!artObserver) artObserver = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting && (e.intersectionRatio >= 0.25 || e.intersectionRect.height > 140)) { e.target.classList.add('in'); artObserver.unobserve(e.target); }
    }), { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25] });
    nodes.forEach((n) => artObserver.observe(n));
    /* and its loops rest while it is out of sight (v6.0) */
    if (!restObserver) restObserver = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('resting', !e.isIntersecting)), { rootMargin: '80px' });
    restObserver.disconnect();
    document.querySelectorAll('#daysky, #view .daywheel, #view .sky, #view .rg-fig, #view .wk-window').forEach((n) => restObserver.observe(n));
  }

  /* ---- navigation ---- */
  /* The sheet's open state has to be announced, not just drawn: aria-haspopup
     says a menu exists, only aria-expanded says whether it is currently open. */
  /* The More sheet as illustrated plates (v4.79; the race since v6.0): the journey as a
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
    const race = document.querySelector('.sheet-item[data-nav="race"]'), v = vigilState();
    if (race) {
      let ring = '';
      for (let k = 0; k < 32; k++) { const a = (k / 32) * 2 * Math.PI - Math.PI / 2, gone = v.over || 32 - k > v.cd.days; ring += '<circle cx="' + (48 + 21 * Math.cos(a)).toFixed(1) + '" cy="' + (26 + 21 * Math.sin(a)).toFixed(1) + '" r="' + (k ? 1.3 : 2.6) + '" class="' + (k ? (gone ? 'gone' : '') : 'gun') + '"/>'; }
      race.innerHTML = '<svg class="sp-art sp-ring" viewBox="0 0 96 52" aria-hidden="true">' + ring + (v.over ? '' : '<text x="48" y="31.5" text-anchor="middle">' + v.cd.days + '</text>') + '</svg>' +
        '<span class="sp-t"><b>The race</b><small>' + esc(v.run ? 'Run on ' + fmtShort(v.race) : v.over ? fmtShort(v.race) + (v.skipped ? ' · not run' : ' · not recorded') : v.cd.days === 0 ? 'Today · gun ' + PLAN.race.gun : v.cd.days + (v.cd.days === 1 ? ' day' : ' days') + ' · the road to run') + '</small></span>';
    }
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
    ['view', 'daysky'].forEach((id) => { const n = document.getElementById(id); if (n) n.inert = open; });
    document.querySelector('.topbar').inert = open;
    if (open) { const first = bd.querySelector('.sheet-item'); if (first) first.focus({ preventScroll: true }); }
  }
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nav = btn.getAttribute('data-nav');
      if (nav === 'more') { setSheet(true); return; }
      setSheet(false);
      if (nav === 'close') return;
      if (nav === 'race') { raceFrom(document.querySelector('[data-nav="more"]')); return; }
      if (nav === 'today') { state.dateISO = todayISO(); state.expanded = null; }
      if (nav === 'week') state.weekAnchor = mondayOf(state.dateISO || todayISO());
      if (nav === 'kal') state.kalMonth = todayISO().slice(0, 7);
      state.view = nav;
      window.scrollTo(0, 0);
      render();
    });
  });
  const raceFrom = (from) => { const cd = DB.raceCountdown(todayISO()); openRace(!cd.past && cd.days < 7 && !vigilState().run ? 'road' : 'top', from); };
  document.getElementById('hdr-count').addEventListener('click', (e) => raceFrom(e.currentTarget));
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
    const typing = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.fx-eat-form, .h-log.form, .xw-in'));
    if (iso !== lastISO && typing) return;                   // midnight waits for the hand to finish
    if (iso !== lastISO) {           // midnight rollover
      const y = window.scrollY, turns = state.dateISO === lastISO;
      if (turns) state.dateISO = iso;
      lastISO = iso;
      render();
      if (turns) window.scrollTo({ top: y, behavior: 'instant' });   // midnight never moves the page under you
      return;
    }
    if (state.view !== 'today' || state.dateISO !== iso) return;
    const day = DB.buildDay(iso);
    const n = nowMin();
    const { cur, next, key } = nowAndNext(day, n), nxt = next[0];
    /* a new block redraws the day — but never under a hand typing the
       day's totals or a run; it waits for the next minute (v5.16) */
    if (key !== nowKey) { if (!typing) render(); return; }
    /* same block — just move the needle */
    const bar = document.querySelector('.nn-bar i');
    if (bar && cur) {
      bar.style.width = Math.min(100, Math.round(((n - cur.startMin) / (blockEnd(cur) - cur.startMin)) * 100)) + '%';
    }
    const left = document.querySelector('.nn-left');
    if (left && cur) left.textContent = blockEnd(cur) > n ? fmtLeft(blockEnd(cur) - n) : 'about now';
    const soon = document.querySelector('.nn-in');
    const gel = nextGel(cur, n);
    if (soon && (gel || nxt)) soon.textContent = gel ? gelWhen(gel.at, n) : fmtIn(nxt.startMin - n);
    const clock = document.querySelector('.live-clock');
    if (clock) clock.textContent = DB.fmtHM(n);
    const hg = document.querySelector('.dw-handg');
    if (hg) hg.style.transform = 'rotate(' + handAngle(n).toFixed(2) + 'deg)';
    refreshRunSky(n);
    refreshSky(iso, n);
    const card = document.querySelector('#view .hero');
    if (card) refreshCardGlass(card, standingRun(iso), iso);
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
  let hiddenOn = null, hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      /* figures still under the thumb are put down first, so they are kept */
      const a = document.activeElement; if (a && a.closest && a.closest('.h-log.form')) a.blur();
      hiddenOn = todayISO(); hiddenAt = Date.now(); return;
    }
    if (hiddenOn === todayISO() && Date.now() - hiddenAt > 5 * 60000) foldRecapOnReturn();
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
  let swipeX = null, swipeY = null, swipeT = 0, swipePeak = 0;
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
    /* a drag in a field, a form or a sheet is not a page turn (v6.0) */
    if (e.target.closest && e.target.closest('input, textarea, select, .h-log.form, .fx-eat-form, .fuel-form, .sheet-backdrop, dialog')) { swipeX = swipeY = null; return; }
    swipeX = e.touches[0].clientX;
    swipeY = e.touches[0].clientY;
    swipeT = e.timeStamp; swipePeak = 0;
  }, { passive: false });
  /* the page goes with the finger (v6.0): a day or a week slides under it,
     and on Today the sky plays the hours between the two days as it goes.
     Let go short of the turn and everything settles back. */
  let drag = null;
  const dragEnd = (turned) => {
    if (!drag) return;
    const v = document.getElementById('view'), d = drag;
    drag = null;
    if (turned) { v.style.transform = v.style.opacity = ''; return; }
    skyAt = null;
    if (d.root && d.root.isConnected && d.at) skyTravel(d.root, d.at, d.from, 320);
    v.style.transition = 'transform .32s var(--ease-out), opacity .32s var(--ease-out)';
    v.style.transform = v.style.opacity = '';
    setTimeout(() => { v.style.transition = ''; }, 340);
  };
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1) { dragEnd(false); stopScale(e); return; }
    if (swipeX !== null) { const m = e.touches[0].clientX - swipeX; if (Math.abs(m) > Math.abs(swipePeak)) swipePeak = m; }
    if (swipeX === null || !motionOK() || (state.view !== 'today' && state.view !== 'week')) return;
    if (focusedSession || document.querySelector('.card-ov[open], dialog[open]') || !e.target.closest || !e.target.closest('#view')) return;
    const dx = e.touches[0].clientX - swipeX, dy = e.touches[0].clientY - swipeY;
    if (!drag) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
      const root = state.view === 'today' ? document.getElementById('daysky') : null, g = root && skyModel(state.dateISO);
      cancelAnimationFrame(dsMotion); dsMotion = 0;
      drag = { root: g && root, from: g && { iso: g.iso, n: skyMinute(g) }, at: null };
      skyModels.clear();
    }
    if (e.cancelable) e.preventDefault();
    const W = document.documentElement.clientWidth, p = Math.min(1, Math.abs(dx) / W), v = document.getElementById('view');
    v.style.transform = 'translateX(' + (dx * .86).toFixed(1) + 'px)';
    v.style.opacity = (1 - .55 * p).toFixed(2);
    if (drag.root) {
      const iso = DB.addDays(drag.from.iso, dx < 0 ? 1 : -1);
      if (!drag.to || drag.to.iso !== iso) { const g = skyModel(iso); drag.to = g && { iso, n: skyMinute(g) }; }
      if (drag.to) drag.at = skyAt = skyFrame(drag.root, drag.from, drag.to, p * .92);
    }
  }, { passive: false });
  document.addEventListener('touchcancel', () => { swipeX = swipeY = null; dragEnd(false); }, { passive: true });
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
    if (focusedSession || document.querySelector('.card-ov[open], .vigil[open]')) { swipeX = swipeY = null; dragEnd(false); return; }
    if (e.touches.length || !e.changedTouches.length) { swipeX = swipeY = null; dragEnd(false); return; }
    if (swipeX === null) { dragEnd(false); return; }
    const dx = e.changedTouches[0].clientX - swipeX;
    const dy = e.changedTouches[0].clientY - swipeY;
    swipeX = swipeY = null;
    /* a turn is a good part of the width or a flick, and never a finger that
       has changed its mind and come back */
    const far = Math.abs(dx) >= .28 * document.documentElement.clientWidth, flick = Math.abs(dx) >= 48 && Math.abs(dx) / Math.max(1, e.timeStamp - swipeT) > .35;
    const back = swipePeak && (swipePeak * dx < 0 || Math.abs(dx) < .7 * Math.abs(swipePeak));
    if (!(far || flick) || back || (Math.abs(dy) > 48 && !drag)) { dragEnd(false); return; }
    const swiped = !!drag, W = document.documentElement.clientWidth;
    dragEnd(true);
    const dir = dx < 0 ? 1 : -1, v = document.getElementById('view');
    if (swiped) { v.style.setProperty('--from', (dir * (W - Math.abs(dx) * .86)).toFixed(0) + 'px'); setTimeout(() => v.style.removeProperty('--from'), 460); }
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
    /* eyes adjusting to the dark (v6.0): the days left stand alone on black,
       then the page's own sky comes up through it as the number goes to its
       place in the top bar */
    const line = day.blockId === 'marathon'
      ? 'WEEK ' + roman(day.week) + ' · ' + (cd.days === 0 ? 'RACE DAY' : cd.days + (cd.days === 1 ? ' DAY' : ' DAYS') + ' TO THE GUN')
      : day.blockId === 'recovery' ? 'RECOVERY · WEEK ' + roman(day.week) : 'STANDING WEEK';
    const open = !cd.past && day.blockId === 'marathon';
    const card = el('<div class="titlecard opening" aria-hidden="true"><i class="op-black"></i><div class="op-mark">' +
      (open ? (cd.days === 0 ? '<b class="gun">' + esc(PLAN.race.gun) + '</b>' : '<b>' + cd.days + '</b>') +
        '<span>' + (cd.days === 0 ? 'Race day' : cd.days === 1 ? 'day to the gun' : 'days to the gun') + '</span>'
        : '<svg viewBox="0 0 40 40">' + moonSVG(20, 20, 14, DB.moonPhase(today), 'tc-moong') + '</svg><span>' + esc(line.charAt(0) + line.slice(1).toLowerCase()) + '</span>') + '</div></div>');
    document.body.appendChild(card);
    skyPlayed = false;
    paintSky(true, 550);          // the day plays up to now as the light comes in
    const bye = () => card.remove();
    card.querySelector('.op-black').addEventListener('animationend', bye);
    setTimeout(bye, 2600);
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
    const sky0 = document.getElementById('daysky');
    if (sky0) {                          // the sky it stood under is held with it
      const s2 = sky0.cloneNode(true), sr = sky0.getBoundingClientRect();
      s2.removeAttribute('id'); s2.style.cssText = 'top:' + sr.top + 'px;left:' + sr.left + 'px;width:' + sr.width + 'px;right:auto';
      c.insertBefore(s2, c.firstChild); c.classList.add('under-sky');
    }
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
  /* the page's own total waits without the run, and takes it as the sky comes
     back down (v6.2). Returns what puts the figures right. */
  function holdTotal(m) {
    const tot = document.querySelectorAll('.journey-totals b');
    if (m.kind !== 'run' || tot.length < 2 || !(m.info.km > 0)) return null;
    const km = parseFloat(tot[0].textContent.replace(/,/g, '')), n = parseInt(tot[1].textContent, 10), full = [tot[0].textContent, tot[1].textContent];
    tot[0].textContent = String(Math.round((km - m.info.km) * 10) / 10); tot[1].textContent = String(n - 1);
    let begun = false;
    return (now) => {
      if (now) { tot[0].textContent = full[0]; tot[1].textContent = full[1]; begun = true; return; }
      if (begun) return;
      begun = true;
      const t0 = performance.now() + 800, step = (t) => {
        const p = Math.max(0, Math.min(1, (t - t0) / 420)), e = 1 - Math.pow(1 - p, 3);
        if (p >= 1 || !tot[0].isConnected) { tot[0].textContent = full[0]; tot[1].textContent = full[1]; return; }
        if (p > 0) tot[0].textContent = (km - m.info.km * (1 - e)).toFixed(1);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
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
      showMomentPill(say.what, m);
      return;
    }
    m.total = holdTotal(m);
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
      else if (m.total) m.total(true);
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
    if (!svg || !svg.viewBox || !svg.viewBox.baseVal) { if (m.total) m.total(true); momentCaption(fig, m, say.line); showMomentPill(say.what, m); return; }
    const r = svg.getBoundingClientRect(), Wv = document.documentElement.clientWidth, Hv = window.innerHeight;
    const u = svg.clientWidth / svg.viewBox.baseVal.width, ox = svg.clientLeft, oy = svg.clientTop;
    const stage = el('<div class="mo-stage" aria-hidden="true"></div>');
    const words = el('<div class="mo-say" aria-hidden="true"><span class="mo-k">' + esc(say.kicker) + '</span><b>' + esc(say.big) + '<small>' + esc(say.unit) + '</small></b><span class="mo-sub">' + esc(say.sub) + '</span></div>');
    /* the inscription over the top: the Latin written out, its English under it */
    const hand = say.latin && typeof Scribe !== 'undefined' ? Scribe.write(say.latin[0], { maxUnits: 200 }) : null;
    let latin = null;
    if (hand) {
      const k = Math.min(1.7, Math.min(Wv - 48, 340) / hand.w, Hv * 0.13 / hand.h);
      latin = el('<div class="mo-latin" aria-hidden="true" style="--en:' + Math.round(hand.ms * 0.75) + 'ms">' + hand.svg + '<i>' + esc(say.latin[1]) + '</i></div>');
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
      s = (foot - top) / (r.height * 158 / 190);                // its horizon stands above the caption (v6.2)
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
    if (m.total) { live.total = m.total; m.total = null; }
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
          later(() => momentBack(live), 2000);
        });
      } else {
        const slice = svg.querySelector('.rg-slice.pre');
        if (slice) { slice.classList.remove('pre'); slice.classList.add('fresh'); }
        later(() => words.classList.add('on'), 1250);
        later(() => momentBack(live), 3300);
      }
    }, hand ? 550 + Math.round(hand.ms * (m.kind === 'run' ? 0.9 : 0.55)) : 1000);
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
    if (live.total) live.total();
    setTimeout(() => {
      svg.classList.remove('mo-zoom');
      stage.remove(); words.remove();
      if (latin) latin.remove();
      if (momentLive === live) momentLive = null;
      if (!fig.isConnected || state.view !== 'plan') return;
      momentCaption(fig, m, say.line);
      showMomentPill(say.what, m);
    }, 1000);
  }
  /* anything that redraws the page under a moment ends it where it stands */
  function momentAbort() {
    const live = momentLive;
    if (!live) return;
    momentLive = null;
    live.back = true;
    live.timers.forEach(clearTimeout);
    if (live.total) live.total(true);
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
  function showMomentPill(what, m) {
    const from = m.from, run = m.kind === 'run';
    hideMomentPill();
    momentPill = el('<div class="mo-back" role="status"><span class="mo-what">' + esc(what) + '</span><button type="button">‹ ' + (run ? 'See the run' : 'Back to Today') + '</button></div>');
    momentPill.querySelector('button').addEventListener('click', () => {
      hideMomentPill();
      state.view = 'today'; state.dateISO = from.dateISO;
      render();
      /* a run comes back to its card, the recap from the top; a session to
         where it was ticked (v6.0) */
      const card = run && document.querySelector('#view .hero');
      if (!card) { window.scrollTo(0, from.y); return; }
      scrollUnderBar(card);
      const h = card.querySelector('.run-recap h2');
      if (h) h.focus({ preventScroll: true });
    });
    document.body.appendChild(momentPill);
    clearTimeout(momentPillTimer);
    momentPillTimer = setTimeout(hideMomentPill, 12000);
  }
  /* a tap that skipped several days is taken back by one (v6.2) */
  function showUndoPill(put) {
    hideMomentPill();
const runs = put.filter((x) => x[2] === 'run').length, rest = put.length - runs, last = put[put.length - 1][0];
    const what = [runs ? runs + (runs === 1 ? ' run' : ' runs') : '', rest ? rest + (rest === 1 ? ' session' : ' sessions') : ''].filter(Boolean).join(' and ');
    momentPill = el('<div class="mo-back stays" role="status"><span class="mo-what">' + what + ' skipped, up to ' + DAY_NAMES[DB.dayIndex(last)].slice(0, 3) + ' ' + esc(fmtShort(last)) + '</span><button type="button">Undo</button><button type="button" class="mo-x" aria-label="Close">✕</button></div>');
    momentPill.querySelector('.mo-x').addEventListener('click', hideMomentPill);
    momentPill.querySelector('button').addEventListener('click', () => { put.forEach(([d, id]) => setSkip(d, id, false)); hideMomentPill(); render(); });
    document.body.appendChild(momentPill);
  }
  function hideMomentPill() {
    clearTimeout(momentPillTimer);
    if (momentPill) { momentPill.remove(); momentPill = null; }
  }

  stravaReturn();
  render();
  requestAnimationFrame(() => document.body.classList.add('ready'));
  if (openDetails.has('ref-strava') && state.view === 'ref') { const s = document.getElementById('ref-strava'); if (s) s.scrollIntoView({ block: 'start' }); }
  titleCard();
  /* This phone holds the only copy: ask the browser to keep it rather than
     clear it under storage pressure (granted silently where it is). */
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist(); }).catch(() => {}); } catch (e) { /* fine */ }
})();
