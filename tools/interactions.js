/* ==========================================================================
   Week OS — tools/interactions.js  (development only, never shipped)
   Drives the real app in headless Chromium and checks what the buttons
   actually store: the missed-run question, skips, moves to any day, the
   morning resting-HR check, "leave out of trends", backup round trips, the
   marathon-pace check (manual and from a TCX finish), moved runs taking a
   rest day's run card, the resting-HR trend, a render sweep over every day
   of the block, and an offline reload.

   Unit tests (tests/*.js) cover the pure modules. This covers the wiring
   between them and localStorage, which only a browser can. It is NOT iPhone
   verification: it is Chromium at 390×844 (see docs/device-checklist.md).

   Every number in the fixture below is INVENTED. Real physiology never
   enters this repo (CLAUDE.md §4.10); resting/max HR here are 50/190 and
   53/190, which are fixtures, not a person.

   Needs playwright-core outside the repo, like tools/shoot.js:
       NODE_PATH=<dir>/node_modules node tools/interactions.js
       node tools/interactions.js --quick       (skip the 234-day sweep)
       node tools/interactions.js --only=moments,fuel   (just those runners)
   A browser is found automatically, or set WEEKOS_CHROME=/path/to/chrome.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const ROOT = path.join(__dirname, '..');
const TZ = 'Europe/London';
const QUICK = process.argv.includes('--quick');
const DB = require('../js/day-builder.js');

/* ---- static server: the same allowlist rules as tools/shoot.js ---- */
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ics': 'text/calendar',
};
const DENY = /(^|[/\\])\.git([/\\]|$)|(^|[/\\])private([/\\]|$)/i;
const RELEASE = { ver: null, mark: null };
function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/') rel = '/index.html';
      const safe = path.normalize(rel).replace(/^([/\\])+/, '');
      const file = path.join(ROOT, safe);
      if (DENY.test(safe) || !Object.prototype.hasOwnProperty.call(MIME, path.extname(file)) ||
          !file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404); return res.end('not found');
      }
      /* the update check deploys a "new release" by rewriting the service
         worker's version and marking app.js; HTTP caching is on, as on Pages */
      if (RELEASE.ver && (safe === 'sw.js' || safe === 'js/app.js')) {
        let body = fs.readFileSync(file, 'utf8');
        if (safe === 'sw.js') body = body.replace(/const CACHE_VERSION = '[^']+'/, "const CACHE_VERSION = '" + RELEASE.ver + "'");
        else body += '\n;window.__build = ' + JSON.stringify(RELEASE.mark) + ';';
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)], 'Cache-Control': 'max-age=600' }); return res.end(body);
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function findBrowser() {
  if (process.env.WEEKOS_CHROME) return process.env.WEEKOS_CHROME;
  const found = [];
  const pw = '/opt/pw-browsers';
  if (fs.existsSync(pw)) {
    for (const d of fs.readdirSync(pw).filter((n) => n.startsWith('chromium')).sort().reverse()) {
      found.push(path.join(pw, d, 'chrome-linux/chrome'), path.join(pw, d, 'chrome-linux/headless_shell'));
    }
  }
  found.push('/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  return found.find((p) => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }) || null;
}

/* ---- the instant, in the app's timezone (same maths as shoot.js) ---- */
function zoneOffset(ms) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour12: false, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms))
    .reduce((o, x) => (o[x.type] = x.value, o), {});
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms;
}
function epochFor(iso, hhmm) {
  const [Y, M, D] = iso.split('-').map(Number), [h, m, sec] = hhmm.split(':').map(Number);
  const naive = Date.UTC(Y, M - 1, D, h, m, sec || 0);
  let ms = naive - zoneOffset(naive);
  const o = zoneOffset(ms);
  if (naive - o !== ms) ms = naive - o;
  return ms;
}

/* ---- invented fixture ---- */
const SEED = {
  hr: { rest: 50, max: 190, at: '2026-09-01' },
  'runlog-2026-09-15': { sec: 2800, hr: 145, km: 7 },
  'runlog-2026-09-17': { sec: 2050, hr: 140, km: 5 },
  'runlog-2026-09-20': { sec: 7700, hr: 150, km: 21 },
  'runlog-2026-09-22': { sec: 2330, hr: 146, km: 6 },
  'runlog-2026-09-23': { sec: 2380, hr: 147, km: 6 },
  'runlog-2026-09-24': { sec: 1950, hr: 144, km: 5 },
};

let browser, server, passes = 0, fails = 0;
function check(cond, msg) { if (cond) passes++; else { fails++; console.log('  FAIL: ' + msg); } }
async function open(date, time, seed, view, opts) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: TZ, locale: 'en-GB', reducedMotion: (opts && opts.reduce) ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(({ epoch, seed }) => {
    /* window.__skew lets a check move the clock on (time away from the app) */
    const Real = Date;
    window.__skew = epoch - Real.now();
    function Fake(...a) {
      if (!new.target) return new Real(Real.now() + window.__skew).toString();
      return a.length === 0 ? new Real(Real.now() + window.__skew) : new Real(...a);
    }
    Fake.prototype = Real.prototype; Fake.now = () => Real.now() + window.__skew; Fake.parse = Real.parse; Fake.UTC = Real.UTC;
    window.Date = Fake;
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    window.__away = (ms) => { hidden = true; document.dispatchEvent(new Event('visibilitychange')); window.__skew += ms; hidden = false; document.dispatchEvent(new Event('visibilitychange')); };
    if (!sessionStorage.getItem('seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
    window.confirm = () => true;
  }, { epoch: epochFor(date, time), seed });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', { waitUntil: 'networkidle' });
  if (view === 'week') await page.click('[data-nav="week"]');
  if (view === 'ref') { await page.click('[data-nav="more"]'); await page.click('[data-nav="ref"]'); }
  if (view === 'plan') { await page.click('[data-nav="more"]'); await page.click('[data-nav="plan"]'); }
  await page.waitForTimeout(200);
  const ls = (k) => page.evaluate((key) => localStorage.getItem(key), k);
  const json = async (k) => JSON.parse(await ls(k) || 'null');
  return { page, ctx, errors, ls, json };
}
const text = async (page, sel) => ((await page.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ');
const noErrors = (t, what) => check(t.errors.length === 0, what + ' — console errors: ' + t.errors.join(' | '));

async function missedRun() {
  console.log('· missed-run question and skips');
  let t = await open('2026-09-27', '18:00', SEED);
  check(await t.page.isVisible('.h-missed [data-missed="skip"]'), 'question shown after the window');
  check(!(await t.page.$('.hero button.h-tick')), 'v4.95: no second Mark done beside “Ran as planned”');
  check(await text(t.page, '.hero .h-missed p') === 'Did it happen?' && /Window passed · not recorded/.test(await text(t.page, '.hero .h-state')),
    'v5.11.3: the state line says the window passed; the question does not say it again');
  await t.page.click('[data-missed="skip"]');
  check((await t.json('ovr-2026-09-27')).skip['t0830-run'] === true, 'Didn’t happen stores a skip');
  check(await t.page.isVisible('.hero.skipped'), 'hero shows the skipped state');
  await t.page.click('[data-missed="unskip"]');
  check(!(await t.json('ovr-2026-09-27')).skip['t0830-run'], 'Undo clears the skip');
  await t.page.click('[data-missed="done"]');
  check((await t.json('done-2026-09-27'))['t0830-run'] === true, 'Ran as planned ticks the run');
  check(await t.page.isVisible('.hero button.h-tick.on'), 'once answered, the corner tick returns as Done');
  noErrors(t, 'missed-run');
  await t.ctx.close();
  t = await open('2026-09-27', '09:00', SEED);
  check(!(await t.page.isVisible('.h-missed')), 'no question inside the window');
  await t.ctx.close();
}

async function moves() {
  console.log('· move to any day');
  const t = await open('2026-09-28', '12:00', SEED);
  const gym = '.tl-card:has-text("Legs microdose")';
  await t.page.click(gym + ' .more-btn'); await t.page.click('[data-act="movepick"]');
  const targets = await t.page.$$eval('[data-move-to]', (bs) => bs.map((b) => b.dataset.moveTo));
  check(targets.length === 6 && !targets.includes('2026-09-28'), 'six other days offered');
  check(/upper \+ core only/.test(await text(t.page, '[data-move-to="2026-10-01"]')), 'Thursday warns legs drop');
  await t.page.click('[data-move-to="2026-10-01"]');
  check((await t.json('ovr-2026-09-28')).moved['t1630-gym'] === '2026-10-01', 'target date stored');
  check((await t.json('movein-2026-10-01')).length === 1, 'moved-in item written');
  check(/moved to Thu 1 Oct/.test(await text(t.page, '.moved-tag')), 'source names the day');
  await t.page.click('.tl-card.skipped .more-btn');
  check(!(await t.json('ovr-2026-09-28')).moved['t1630-gym'] && (await t.json('movein-2026-10-01')).length === 0, 'undo clears both days');
  noErrors(t, 'moves');
  await t.ctx.close();

  /* today is the target day: from v4.87 a session on a future date cannot be ticked */
  const r = await open('2026-10-02', '07:00', SEED);
  await r.page.click('.day-nav [data-d="1"]');
  await r.page.click('.tl-card:has-text("Recovery buffer run") .more-btn'); await r.page.click('[data-act="movepick"]');
  check(/has Easy run/.test(await text(r.page, '[data-move-to="2026-10-01"]')) && /one run log/.test(await text(r.page, '.c-move .mv-runlog')),
    'run-on-run move names the clash and warns once');
  await r.page.click('[data-move-to="2026-10-02"]');
  await r.page.click('.day-nav [data-d="-1"]');
  check(/Moved from 3 Oct/.test(await text(r.page, '.hero .h-state')), 'moved run takes the rest day’s hero');
  await r.page.click('.hero .h-tick');
  check((await r.json('done-2026-10-02'))['mv-2026-10-03-t0830-run'] === true, 'hero tick marks the moved item');
  noErrors(r, 'moved run');
  await r.ctx.close();
}

async function restingHr() {
  console.log('· morning resting HR and trend');
  let t = await open('2026-09-29', '12:00', SEED);
  await t.page.click('.h-rhr.add'); await t.page.click('[data-rhr="1"]'); await t.page.click('[data-rhr="1"]'); await t.page.click('[data-rhr="save"]');
  check((await t.json('rhr-2026-09-29')).bpm === 52, 'reading saved from the zones’ resting HR + 2');
  await t.ctx.close();
  const seed = { ...SEED, hr: { rest: 53, max: 190, at: '2026-09-01' } };
  [52, 51, 52, 50, 50, 49, 49, 48, 48, 47, 48, 47, 46, 47].forEach((v, i) => {
    seed['rhr-' + DB.addDays('2026-09-16', i)] = { bpm: v };
  });
  t = await open('2026-09-29', '12:00', seed, 'ref');
  await t.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  check(/Your usual now: 49/.test(await text(t.page, '.rhr-trend')), 'usual is the 14-day median');
  await t.page.click('[data-hz="rhr"]');
  const hr = await t.json('hr');
  check(hr.rest === 49 && hr.max === 190, 'update rewrites resting HR only');
  noErrors(t, 'resting HR');
  await t.ctx.close();
  t = await open('2026-09-29', '12:00', { ...seed, hr: { rest: 50, max: 190, at: '2026-09-01' } }, 'ref');
  await t.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  check(!(await t.page.isVisible('[data-hz="rhr"]')), 'no offer within 1 bpm');
  await t.ctx.close();
}

async function trendsAndBackup() {
  console.log('· leave out of trends, backup round trip');
  let t = await open('2026-09-20', '19:00', SEED);
  await t.page.click('.runlogger .h-log');
  if (!(await t.page.$eval('.log-extra', (e) => e.open))) await t.page.click('.log-extra summary');
  await t.page.check('.log-x'); await t.page.click('.rl-save');
  check((await t.json('runlog-2026-09-20')).x === true, 'flag stored');
  await t.page.click('.runlogger .h-log');
  if (!(await t.page.$eval('.log-extra', (e) => e.open))) await t.page.click('.log-extra summary');
  await t.page.uncheck('.log-x'); await t.page.click('.rl-save');
  check(!('x' in (await t.json('runlog-2026-09-20'))), 'flag removed');
  noErrors(t, 'trends flag');
  await t.ctx.close();
  t = await open('2026-09-29', '12:00', { ...SEED, 'rhr-2026-09-28': { bpm: 51 } }, 'ref');
  await t.page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); try { Object.defineProperty(navigator, 'clipboard', { value: undefined }); } catch (e) { /* fine */ } });
  await t.page.click('[data-io="export"]');
  const blob = await t.page.$eval('textarea', (x) => x.value).catch(() => '');
  check(/rhr-2026-09-28/.test(blob), 'backup includes resting-HR readings');
  await t.page.evaluate(() => localStorage.removeItem('rhr-2026-09-28'));
  await t.page.click('[data-io="restore"]');
  const box = await t.page.$('textarea:not(.hidden)');
  if (box) { await box.fill(blob); await t.page.click('[data-io="restore"]'); }
  check((await t.json('rhr-2026-09-28') || {}).bpm === 51, 'restore brings them back');
  await t.ctx.close();
}

function tcx() {
  const pts = [];
  let t = Date.parse('2026-10-04T07:30:00Z'), dist = 0;
  const push = (hr) => pts.push('<Trackpoint><Time>' + new Date(t).toISOString() + '</Time><DistanceMeters>' +
    dist.toFixed(1) + '</DistanceMeters><HeartRateBpm><Value>' + hr + '</Value></HeartRateBpm></Trackpoint>');
  push(145);
  while (dist < 16000) { t += 10000; dist += 10000 / 355; push(145); }
  while (dist < 22000) { t += 10000; dist += 10000 / 280; push(158); }
  return '<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">' +
    '<Activities><Activity Sport="Running"><Lap><Track>' + pts.join('') + '</Track></Lap></Activity></Activities></TrainingCenterDatabase>';
}
async function marathonPace() {
  console.log('· marathon-pace check');
  let t = await open('2026-10-04', '13:00', SEED);
  check(/5:20 · km 17–22/.test(await text(t.page, '.hero .h-mp')), 'run card shows where the MP finish starts');
  check(await t.page.evaluate(() => { const r = document.querySelector('.hero .h-acts'); if (!r) return false; const [a, b] = r.children;
    return r.children.length === 2 && a.matches('.session-focus-open') && b.matches('.h-log') && Math.abs(a.getBoundingClientRect().top - b.getBoundingClientRect().top) < 1; }),
    'before the log, Focus and Log stand side by side at the card’s foot');
  await t.page.click('.runlogger .h-log');
  check(!!(await t.page.$('.runlogger > .h-log.form')) && !(await t.page.$('.h-acts .h-log.form')), 'the log form opens full width, never inside the action row');
  check(await t.page.isVisible('[data-log-field="mpPaceSec"]'), 'MP fields on an MP day');
  check((await t.page.inputValue('[data-log-field="mpKm"]')) === '6', 'MP km from the session title');
  const fill = async (k, v) => { await t.page.fill('[data-log-field="' + k + '"]', v); await t.page.dispatchEvent('[data-log-field="' + k + '"]', 'change'); };
  await fill('km', '22'); await fill('sec', '2:08:00'); await fill('hr', '147'); await fill('mpPaceSec', '4:45'); await fill('mpHr', '156');
  await t.page.click('.rl-save');
  const e = await t.json('runlog-2026-10-04');
  check(e.mpKm === 6 && e.mpPaceSec === 285 && e.mpHr === 156, 'MP fields saved');
  check(/NEW LONGEST RUN/.test(await text(t.page, '.titlecard.earned')), 'a new longest run earns its moment on first save');
  check(/Z3/.test(await text(t.page, '.h-dc.mp')), 'readback places MP HR in Z3');
  check(!(await t.page.isVisible('.h-dc:has-text("decoupling")')), 'no decoupling on an MP run');
  noErrors(t, 'MP manual');
  await t.ctx.close();
  t = await open('2026-10-04', '13:00', SEED);
  await t.page.click('.runlogger .h-log');
  await t.page.setInputFiles('.log-file', { name: 'run.tcx', mimeType: 'application/xml', buffer: Buffer.from(tcx()) });
  await t.page.waitForTimeout(300);
  check(/Marathon-pace finish · 6 km · 4:40\/km · 158 bpm/.test(await text(t.page, '.log-preview')), 'TCX finish read');
  await t.page.click('.log-use'); await t.page.click('.rl-save');
  check((await t.json('runlog-2026-10-04')).mpHr === 158, 'imported MP saved');
  noErrors(t, 'MP import');
  await t.ctx.close();
  /* v5.19: sub-3:20 the target, and marathon pace earned step by step */
  t = await open('2026-10-18', '07:00', SEED);
  check(/5:05–5:10 · km 19–26/.test(await text(t.page, '.hero .h-mp')), 'Sunday 18 Oct runs its last 8 at the ladder\u2019s first step: ' + await text(t.page, '.hero .h-mp'));
  noErrors(t, 'MP step');
  await t.ctx.close();
  t = await open('2026-10-18', '13:00', { ...SEED, 'runlog-2026-10-18': { sec: 9600, hr: 150, km: 26, mpKm: 8, mpPaceSec: 300, mpHr: 158, cls: 'long' } });
  check(/than the step, 5:05–5:10\/km/.test(await text(t.page, '.h-dc.mp')), 'the readback measures the MP finish against its step, not the race target: ' + await text(t.page, '.h-dc.mp'));
  noErrors(t, 'MP step readback');
  await t.ctx.close();
  t = await open('2026-12-27', '07:00', { ...SEED, recal: '1:37:20' });
  check(/4:55–4:58 · /.test(await text(t.page, '.hero .h-mp')), 'after a 1:37 half the dress rehearsal runs its MP at the pace the half set: ' + await text(t.page, '.hero .h-mp'));
  await t.ctx.close();
  t = await open('2026-12-27', '07:00', SEED);
  check(/4:44 · /.test(await text(t.page, '.hero .h-mp')), 'with no half saved, race-pace work names the target');
  await t.ctx.close();
  t = await open('2026-10-16', '12:00', SEED, 'ref');
  await t.page.evaluate(() => { document.getElementById('ref-paces').open = true; });
  const rc = (await text(t.page, '.race-card')).replace(/\s+/g, ' ');
  check(/sub-3:20\s*4:44\/km/.test(rc) && /Fallback sub-3:30 · 4:58\/km/.test(rc) && /Floor 3:45 · 5:20\/km/.test(rc), 'the race card names the target, the fallback and the floor: ' + rc.slice(0, 160));
  check(/Wk 16 · now/.test(await text(t.page, '.mp-ladder .is-now')) && /5:05–5:10\/km/.test(await text(t.page, '.mp-ladder .is-now')), 'the ladder lights this week\u2019s step');
  check((await t.page.$$('.mp-ladder .pace-row')).length === 8 && /race pace · set by the half/.test(await text(t.page, '.mp-ladder')), 'every step is listed, the last waiting for the half');
  check(/TARGET 4:44/.test(await t.page.$eval('.pace-spectrum svg', (n) => n.textContent)), 'the pace line marks the target');
  noErrors(t, 'targets');
  await t.ctx.close();

  /* v5.20: the step the log has earned. On the fixture zones (rest 50,
     max 190: Z3 148–162) an invented finish at 5:12 is Z4 at 168 bpm and
     the top of Z3 at 160. */
  const mp8 = { 'runlog-2026-11-08': { sec: 10084, hr: 156, km: 28, mpKm: 10, mpPaceSec: 312, mpHr: 168, cls: 'long' } };
  const mp8top = { 'runlog-2026-11-08': { sec: 10084, hr: 154, km: 28, mpKm: 10, mpPaceSec: 312, mpHr: 160, cls: 'long' } };
  t = await open('2026-11-15', '07:00', { ...SEED, ...mp8 });
  let cell = await text(t.page, '.hero .h-mp');
  check(/5:15–5:20 · 12 km/.test(cell) && /Back 5 s\/km from your 8 Nov run \(5:12 in Z4\)/.test(cell) && /ladder’s 4:52–4:57/.test(cell),
    'a Z4 finish steps the next MP run back 5 s/km, and the card says which run and what the ladder holds: ' + cell);
  check(/MP segments 5:15–5:20\/km/.test(await text(t.page, '.hero .h-detail')), 'the prescription text names the same pace');
  check(await t.page.evaluate(() => (document.querySelector('.hero .h-detail').textContent.match(/\(148.?–.?162\)/g) || []).length) === 1, 'a zone’s range is given once in a text, not at every mention');
  noErrors(t, 'earned step, back');
  await t.ctx.close();
  t = await open('2026-11-15', '07:00', { ...SEED, ...mp8top });
  cell = await text(t.page, '.hero .h-mp');
  check(/5:10–5:15 · 12 km/.test(cell) && /Held from your 8 Nov run \(5:12, the top of Z3\)/.test(cell), 'the top of Z3 holds the pace it was run at: ' + cell);
  await t.ctx.close();
  t = await open('2026-11-15', '07:00', { ...SEED, ...mp8, hr: null });
  cell = await text(t.page, '.hero .h-mp');
  check(/4:52–4:57 · 12 km/.test(cell) && !/your 8 Nov run/.test(cell), 'with no zones set the ladder stands as written: ' + cell);
  await t.ctx.close();
  t = await open('2026-11-08', '15:00', { ...SEED, ...mp8top });
  const rb = await text(t.page, '.h-dc.mp');
  check(/top of Z3/.test(rb) && /Next MP run, Sun 15 Nov: 5:10–5:15\/km/.test(rb), 'the readback names the next MP run and the pace this one earned: ' + rb.slice(-90));
  noErrors(t, 'earned step, readback');
  await t.ctx.close();
  t = await open('2026-11-10', '12:00', { ...SEED, ...mp8 }, 'ref');
  await t.page.evaluate(() => { document.getElementById('ref-paces').open = true; });
  const ear = await text(t.page, '.mp-ladder');
  check(/Your next MP run · 15 Nov\s*5:15–5:20\/km/.test(ear) && /Back 5 s\/km from your 8 Nov run/.test(ear) && /Wk 20–21 · now/.test(await text(t.page, '.mp-ladder .is-now')),
    'Reference sets the earned pace beside the ladder’s lit step: ' + ear.slice(-150));
  check(/your last MP · 5:12/.test(await text(t.page, '.pace-spectrum figcaption')) && !!(await t.page.$('.pace-spectrum .ps-you')), 'the pace line pins the last MP segment');
  noErrors(t, 'earned step, Reference');
  await t.ctx.close();

  /* v5.20: the taper’s MP reps are race pace, not a tempo */
  t = await open('2027-01-13', '12:00', SEED);
  let meta = await text(t.page, '.hero .h-meta');
  check(/PACE\s*4:44/.test(meta) && !/4:25/.test(meta) && /Race pace, not threshold/.test(await text(t.page, '.hero .h-detail')), 'Wk 29’s 5×3 min @ MP is paced at the target, not the tempo readout: ' + meta);
  await t.ctx.close();
  t = await open('2027-01-13', '12:00', { ...SEED, recal: '1:37:20' });
  meta = await text(t.page, '.hero .h-meta');
  check(/PACE\s*4:55–4:58/.test(meta) && /the pace your half set/.test(await text(t.page, '.hero .h-detail')), 'after a 1:37 half the reps run at the pace it set: ' + meta);
  await t.ctx.close();

  /* v5.20: rule 7 on race day */
  t = await open('2027-01-24', '05:10', { ...SEED, recal: '1:37:20' });
  meta = await text(t.page, '.hero .h-meta');
  check(/PACE\s*4:58/.test(meta) && /06:45–10:25/.test(meta) && /GELS · 8/.test(meta), 'a 1:37 half re-paces race day: 4:58, to 10:25, eight gels: ' + meta.slice(0, 90));
  check(/THE 3:30 PLAN — 4:58\/km, 5:00 out and 4:56 home/.test(await text(t.page, '.hero .pace-table, .hero table')) || /THE 3:30 PLAN/.test(await text(t.page, '.hero')), 'the split table is the 3:30 plan');
  check(/10:25/.test(await text(t.page, '.timeline, .tl')) || /10:25–11:45/.test(await t.page.evaluate(() => document.getElementById('view').textContent)), 'the finish moves with it on the timeline');
  noErrors(t, 'race day from the half');
  await t.ctx.close();
  t = await open('2027-01-24', '05:10', SEED);
  meta = await text(t.page, '.hero .h-meta');
  check(/PACE\s*4:44/.test(meta) && /06:45–10:15/.test(meta) && /GELS · 7/.test(meta) && /THE 3:20 PLAN/.test(await text(t.page, '.hero')), 'with no half saved race day is the plan as written');
  await t.ctx.close();
  t = await open('2026-12-20', '12:00', { ...SEED, recal: '1:37:20' }, 'ref');
  check(/Your 1:37:20 half set it\s*sub-3:30 · race 4:58\/km/.test(await text(t.page, '.race-card .rc-set')), 'the race card says what the half set: ' + await text(t.page, '.race-card .rc-set'));
  await t.ctx.close();
  t = await open('2026-12-01', '12:00', { ...SEED, recal: '1:37:20' }, 'ref');
  check(!(await t.page.$('.race-card .rc-set')), 'a time tried before the half is run re-paces nothing');
  await t.ctx.close();
  t = await open('2026-12-06', '07:00', { ...SEED, recal: '1:37:20' });
  check(/4:45–4:50 · /.test(await text(t.page, '.hero .h-mp')), 'nor does it move an MP session before the half: ' + await text(t.page, '.hero .h-mp'));
  await t.ctx.close();

  /* v5.20: Week 21’s pace rehearsal */
  t = await open('2026-11-18', '12:00', SEED);
  check(/TT rehearsal — 4 × 400 m/.test(await text(t.page, '.hero .h-session')) && /PACE\s*4:00/.test(await text(t.page, '.hero .h-meta')) && /4 × 400 m in EXACTLY 1:36/.test(await text(t.page, '.hero .h-detail')),
    'Wed 18 Nov rehearses the lap: ' + await text(t.page, '.hero .h-detail'));
  noErrors(t, 'rehearsal');
  await t.ctx.close();
}

async function weekShape() {
  console.log('· week shape panel');
  // Wk 12 (14–20 Sep, 43 km: Tue 7 · Wed 7 · Thu 5 · Sat 3 · Long 21), invented logs.
  const wk = (extra) => Object.assign({}, SEED, { 'runlog-2026-09-16': { sec: 2300, hr: 160, km: 7 } }, extra);
  const openWk12 = async (seed) => {
    const t = await open('2026-09-21', '12:00', seed, 'week');
    await t.page.click('[aria-label*="revious week"]'); await t.page.waitForTimeout(150);
    return t;
  };
  let t = await openWk12(wk({ 'runlog-2026-09-19': { sec: 700, hr: 130, km: 1.5 } }));
  check(!(await t.page.$('.wk-shape')), 'a short Saturday buffer alone raises no shape panel (rule 10)');
  await t.ctx.close();
  t = await openWk12(wk({ 'runlog-2026-09-17': { sec: 800, hr: 140, km: 2 } }));
  check(/held/.test(await t.page.getAttribute('.wk-shape', 'class')) && /held its planned share/.test(await text(t.page, '.wk-shape')),
    'one short weekday with the long run on share → quiet panel, no skew story');
  await t.ctx.close();
  t = await openWk12(wk({ 'runlog-2026-09-15': { sec: 600, hr: 140, km: 1.5 }, 'runlog-2026-09-16': { sec: 600, hr: 150, km: 2 }, 'runlog-2026-09-20': { sec: 9000, hr: 150, km: 26 } }));
  check(!/held/.test(await t.page.getAttribute('.wk-shape', 'class')) && /but the long run took/.test(await text(t.page, '.wk-shape')),
    'a long run carrying the week keeps the skew panel');
  noErrors(t, 'week shape');
  await t.ctx.close();
  const noLong = wk({});
  delete noLong['runlog-2026-09-20'];
  t = await openWk12(noLong);
  const lrText = await text(t.page, '.wk-shape');
  check(!/held/.test(await t.page.getAttribute('.wk-shape', 'class')) && /long run came in at 0 of 21 km/.test(lrText) && !/held its planned share/.test(lrText),
    'a missing long run gets its own note, never "held its share"');
  await t.ctx.close();
}

async function cinema() {
  console.log('· billboard, key days, title card gate');
  let t = await open('2026-10-04', '07:40', SEED);
  check(!(await t.page.$('.bb')), 'one countdown: no Today numeral 112 days out — the top bar carries it');
  check(/16w 0d/.test(await text(t.page, '#hdr-count')), 'the top bar keeps the countdown');
  check(/light-long/.test(await t.page.getAttribute('.day-head', 'class')) && /cls-long/.test(await t.page.getAttribute('.hero', 'class')), 'long run lights the head and the card white');
  check(!(await t.page.$('.titlecard')), 'no title card in a browser tab');
  await t.ctx.close();
  t = await open('2026-12-27', '12:00', SEED);
  check((await text(t.page, '.bb-num')) === '28' && !!(await t.page.$('.bb .bb-wreath')), 'the numeral stands over the wreath from 28 days out');
  check((await t.page.getAttribute('.bb', 'aria-hidden')) === 'true', 'billboard is decorative');
  check(await t.page.evaluate(() => { const a = document.querySelector('.day-head h1').getBoundingClientRect(), b = document.querySelector('.day-head .bb').getBoundingClientRect(), c = document.querySelector('.day-head .sub').getBoundingClientRect();
    const hit = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom; return !hit(a, b) && !hit(c, b); }), 'the countdown numeral touches neither the date nor the chips');
  await t.ctx.close();
  t = await open('2026-10-01', '07:20', SEED);
  check(/^\+ This morning’s resting HR/.test(await text(t.page, '.hero .h-rhr.add.mini.am')), 'before noon the resting-HR prompt is a pill, never a card in the run’s hierarchy');
  await t.ctx.close();
  t = await open('2027-01-24', '05:10', SEED);
  check((await text(t.page, '.bb-num')) === '42.2', 'race morning billboard is the distance');
  await t.ctx.close();
  t = await open('2027-02-10', '12:00', SEED);
  check(!(await t.page.$('.bb')), 'no countdown once the race is past');
  await t.ctx.close();
  t = await open('2026-09-29', '12:00', SEED);
  await t.page.click('[data-nav="more"]'); await t.page.click('[data-nav="plan"]'); await t.page.waitForTimeout(150);
  check((await t.page.$$('.wall .wl-cols .wl')).length === 210, 'the wall draws all 210 days');
  check((await t.page.$$('.sky .sk-star')).length >= 6 && !!(await t.page.$('.sky .sk-sun')), 'the night sky draws recorded runs as stars and the race as a sunrise');
  check(/RUNS SO FAR/.test(await text(t.page, '.wall-head')), 'the wall counts runs so far');
  check((await text(t.page, '.journey-event.next .journey-event-index')) === 'II', 'key days are numbered in Roman numerals');
  const next = await t.page.$$('.journey-event.next');
  check(next.length === 1 && /PARKRUN/.test(await next[0].textContent()), 'exactly one key day lit: the next one');
  noErrors(t, 'cinema');
  await t.ctx.close();
  // v4.70: NEXT counts down; Monday opens with last week; the poster renders
  t = await open('2026-09-29', '16:50', SEED);
  check((await text(t.page, '.nn-in')) === 'in 20 min', 'NEXT line counts down to the run');
  check(/sessions, 0 done; run at 17:10/.test(await t.page.getAttribute('.daywheel', 'aria-label')) && !!(await t.page.$('.daywheel .dw-hand')),
    'the day wheel summarises the day and points at now');
  check((await t.page.$$('.daywheel .dw-canon')).length === 8 && /XXIX · IX · MMXXVI/.test((await t.page.textContent('.daywheel .dw-motto')) || ''),
    'the dial carries the canonical hours and the date in numerals');
  check(/sunrise 07:0\d · sunset 18:[45]\d/.test(await text(t.page, '.dw-sunline')) && (await t.page.$$('.daywheel .dw-sun')).length === 2 &&
    !!(await t.page.$('.daywheel .dw-moon')) && (await t.page.$$('.daywheel .dw-star')).length > 8, 'the dial draws the real sky: sun, moon, stars');
  // v4.76: the run against its sky, and the Now card wearing the light outside
  check(/^Sunset 18:[45]\d\s· /.test(await text(t.page, '.hero .runsky .rs-line')) && !!(await t.page.$('.hero .runsky .rs-dome')) &&
    (await t.page.$$('.hero .runsky .rs-hour')).length === 2 && !!(await t.page.$('.hero .rs-sunnow:not(.below)')),
    'the run card draws the day\u2019s sun arc, sunrise and sunset, and the sun riding it now');
  check(!!(await t.page.$('.nownext.sky-day .nn-sky.day')) && !(await t.page.$('.nownext .nn-stars')), 'by day the Now card shows the sun and no stars');
  check(!!(await t.page.$('.daywheel .dw-moonarc')) && !(await t.page.$('.daywheel .dw-gloria')), 'the dial draws the moon\u2019s arc; an unfinished day has no gloria');
  await t.ctx.close();
  // v4.77: a finished day earns the gloria; the Week view carries the light of the week
  t = await open('2026-10-06', '22:10', Object.assign({}, SEED, { 'done-2026-10-06': { 't1710-run': true, 't1930-study': true, 't2200-reading': true } }));
  check(/complete/.test(await t.page.getAttribute('.daywheel', 'class')) && !!(await t.page.$('.daywheel .dw-gloria')), 'a finished day earns the gloria');
  await t.ctx.close();
  // v4.78: the timeline keeps the sun's hours; the week keeps the moon; Reference is a book
  t = await open('2026-10-01', '12:00', SEED);
  const sunRows = await t.page.$$eval('.tl .tl-sun', (ns) => ns.map((n) => n.textContent));
  check(sunRows.length === 2 && /^Sunrise 07:0\d\s· first light 06:3\d$/.test(sunRows[0]) && /^Sunset 18:4\d\s· dark by 19:1\d$/.test(sunRows[1]),
    'the timeline carries sunrise and sunset in their places: ' + sunRows.join(' | '));
  check(/linear-gradient/.test(await t.page.$eval('.tl', (n) => n.style.getPropertyValue('--spine'))), 'the timeline spine is painted in the day\u2019s light');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'week');
  check((await t.page.$$('.wk-days .wk-day .d-moon')).length === 7, 'every day of the week keeps its moon');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  const contents = await t.page.$$eval('.ref-book > .ref-fold > summary', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, '')));
  check(contents.length === (await t.page.$$('.ref-fold')).length && contents.length >= 10 && /^IPaces\+$/.test(contents[0]) && /^XII/.test(contents[11] || ''),
    'Reference opens on a contents page, one numbered entry per chapter: ' + contents[0]);
  check(!(await t.page.$('.ref-index')) && /^Contents$/.test(await text(t.page, '.ref-book > .rc-h')), 'one list of chapters, headed Contents — no second copy above it');
  await t.page.click('#ref-fuel > summary');
  check(await t.page.$eval('#ref-fuel', (n) => n.open) && /^IX$/.test(await text(t.page, '#ref-fuel > summary .chap')), 'a contents entry opens its numbered chapter');
  await t.page.click('#ref-fuel .ref-back');
  check(await t.page.evaluate(() => Math.abs(document.getElementById('ref-contents').getBoundingClientRect().top) < 140), 'a chapter’s "↑ Contents" returns to the contents page');
  const nativeMarks = async (pg) => pg.evaluate(() => [...document.querySelectorAll('details > summary')].filter((s) => {
    const cs = getComputedStyle(s); return cs.display === 'list-item' && cs.listStyleType !== 'none'; }).map((s) => s.parentElement.className));
  const marks = [...await nativeMarks(t.page)];
  for (const v of ['plan', 'week']) { if (v === 'plan') { await t.page.click('[data-nav="more"]'); await t.page.click('.sheet-item[data-nav="plan"]'); } else await t.page.click('[data-nav="week"]');
    await t.page.waitForTimeout(150); marks.push(...await nativeMarks(t.page)); }
  check(!marks.length, 'every fold opens on the one "+" mark, none on the browser’s ▶: ' + marks.join(', '));
  noErrors(t, 'reference book');
  await t.ctx.close();
  // v4.79: the More sheet's plates, a rest day's moon, the focus stage
  t = await open('2026-10-02', '12:00', SEED);
  check(/^(New moon|Waxing crescent|First quarter|Waxing gibbous|Full moon|Waning gibbous|Last quarter|Waning crescent)$/.test(await text(t.page, '.resthero .rest-moon small')),
    'a rest day carries the night\u2019s moon, named: ' + await text(t.page, '.resthero .rest-moon small'));
  await t.page.click('[data-nav="more"]');
  check(/Your training journey\s*[\d.]+ km · \d+ runs recorded/.test(await text(t.page, '.sheet-item[data-nav="plan"]')) && !!(await t.page.$('.sheet-item[data-nav="ref"] .sp-init')),
    'the More sheet opens on two illustrated plates with the real totals');
  await t.page.click('.sheet-item[data-nav="ref"]');
  check(!!(await t.page.$('.ref-book')), 'the Reference plate still opens Reference');
  noErrors(t, 'plates');
  await t.ctx.close();
  t = await open('2026-09-30', '16:55', SEED);
  await t.page.click('.hero .session-focus-open');
  check(/focus-hard/.test(await t.page.getAttribute('.session-focus', 'class')) && !!(await t.page.$('.session-focus .runsky .rs-sunnow')),
    'a hard session\u2019s focus is lit red and carries the sun\u2019s arc');
  await t.ctx.close();
  t = await open('2026-10-05', '16:40', SEED);
  await t.page.click('.tl-card .session-focus-open'); await t.page.click('.focus-jump'); await t.page.click('.focus-ex-nav [data-step="1"]');
  check((await text(t.page, '.focus-ex-num')) === 'II' && (await t.page.$$('.focus-ex-progress i.past')).length === 1, 'gym focus numbers each exercise in numerals and lights the ones behind it');
  await t.ctx.close();
  // v4.80: Reference instruments
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  check((await t.page.$$('#ref-zones .zscale .zs')).length === 5 && /^\d+ bpm · \d+ \w+$/.test(await text(t.page, '#ref-zones .zs-pt')),
    'the zones are drawn as a staircase with the last run pinned to its heartbeat');
  check((await t.page.$$('#ref-pro-4-odometer .od-seg')).length === 5 && !!(await t.page.$('#ref-pro-4-odometer .od-needle')) && !(await t.page.$('#ref-pro-4-odometer .odo')),
    'the Pro 4 odometer is a dial with every outing laid on it');
  await t.ctx.close();
  // v4.81: the week's tally, the tune-up ruler, the efficiency charts
  t = await open('2026-10-01', '12:00', SEED, 'week');
  const bars = await t.page.$$eval('.week-profile .profile-day:not(.rest)', (ns) => ns.map((n) => n.className));
  check(bars.length === 5 && bars.some((c) => /\bhard\b/.test(c)) && bars.some((c) => /\blong\b/.test(c)) && /\/ \d+ km recorded/.test(await text(t.page, '.week-profile h2')),
    'one distance figure carries the week: each run in its class, recorded against planned (v4.89)');
  await t.ctx.close();
  t = await open('2026-12-14', '12:00', Object.assign({}, SEED, { recal: '1:48:30' }), 'ref');
  check((await t.page.$$('.recal-ruler .rr-band')).length === 5 && !!(await t.page.$('.recal-ruler .rr-band.goal')) && !!(await t.page.$('.recal-ruler .rr-dot')),
    'the tune-up ruler lays the plan\u2019s anchors on a time scale and pins the saved result');
  check(!!(await t.page.$('#ref-log .ef-chart .ef-fit')) && !!(await t.page.$('#ref-log .ef-chart .ef-area')), 'the efficiency charts draw their fitted line and the ground beneath');
  noErrors(t, 'polish pass');
  await t.ctx.close();
  // v4.82: the easy-pace ladder
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  check((await t.page.$$('#ref-easy-pace-by-phase .pl-band')).length === 5 && (await t.page.$$('#ref-easy-pace-by-phase .pl-good.now')).length === 1 &&
    /your last \d easy · \d:\d\d/.test(await text(t.page, '#ref-easy-pace-by-phase .pl-cap')), 'the easy bands are a ladder with this phase lit and your recent easy runs ruled across');
  await t.ctx.close();
  // v4.83: the week's days lit by their run
  t = await open('2026-10-01', '12:00', SEED, 'week');
  check((await t.page.$$('.wk-days .wk-day.k-hard')).length === 1 && (await t.page.$$('.wk-days .wk-day.k-long')).length === 1 &&
    (await t.page.$$('.wk-days .wk-day.no-run')).length === 2, 'the week\u2019s day cards carry their run\u2019s class, and rest days recede');
  await t.ctx.close();
  // v4.84: emblems
  t = await open('2026-10-05', '12:00', SEED);
  check((await t.page.$$('.tl .tl-card')).length === (await t.page.$$('.tl .tl-card .c-emb svg')).length &&
    (await t.page.$$('.tl .tl-quiet')).length === (await t.page.$$('.tl .tl-quiet .q-emb svg')).length &&
    (await t.page.$$('.daywheel figcaption .lg-e svg')).length >= 2, 'every timeline row and the clock\u2019s legend carry an emblem');
  await t.ctx.close();
  t = await open('2027-01-24', '05:30', SEED);
  check(!!(await t.page.$('.tl-card .c-emb.race')), 'race day\u2019s marathon carries the red laurel');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'week');
  check((await t.page.$$('.wk-days .wk-day .d-embs')).length === 7, 'every day card carries its sessions as emblems');
  await t.ctx.close();
  // v4.85: now and next by emblem, the run card's mark, the shoes as plates
  t = await open('2026-09-30', '17:30', SEED);
  check(!!(await t.page.$('.nownext .nn-title .nn-emb svg')) && !!(await t.page.$('.nownext .nn-next .nn-nemb svg')), 'Now and Next carry their activities’ emblems');
  check(!!(await t.page.$('.hero .h-tag .h-mark svg')) && /TODAY’S RUN/.test(await text(t.page, '.hero .h-tagtxt')), 'the run card’s label carries its emblem');
  await t.ctx.close();
  t = await open('2026-09-24', '20:00', SEED);
  check((await text(t.page, '.hero .h-tagtxt')) === 'RUN LOGGED' && !!(await t.page.$('.hero .h-mark svg')), 'a logged run relabels its card and keeps the emblem');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  const plates = await t.page.$$eval('#ref-shoes .shoe-plate', (ns) => ns.map((n) => ({ cls: n.className, num: n.querySelector('.sp-num').textContent })));
  check(plates.length === 3 && plates.filter((p) => /t-race/.test(p.cls)).length === 1 && /^\d+ of \d+ km banked · \d+ runs$/.test(plates[0].num) &&
    /km before the gun/.test(plates[2].num), 'the shoes are plates, each counting what the block asks of it: ' + plates.map((p) => p.num).join(' | '));
  noErrors(t, 'shoe plates');
  await t.ctx.close();
  // v4.87: the run card names its day, the future cannot be ticked, NOW follows its block, the header never collides
  t = await open('2026-10-07', '16:40', SEED);
  check((await text(t.page, '.hero .h-tagtxt')) === 'TODAY’S RUN', 'today\u2019s run is today\u2019s');
  check(await t.page.evaluate(() => { const n = document.querySelector('.tl-now'); const p = n && n.previousElementSibling; return !!(p && p.classList.contains('current')); }),
    'NOW sits after the block it falls inside');
  check(!!(await t.page.$('.hero .h-rhr.add.mini')), 'an unanswered resting-HR prompt is one quiet line after noon');
  check(/this week/.test(await text(t.page, '.timeline-head .wkring')), 'the ring beside Your day says it is the week\u2019s km');
  check(/^\+ Morning resting HR/.test(await text(t.page, '.hero .h-rhr.add')), 'after noon the pill asks for the morning’s reading by name');
  await t.page.click('.day-nav .nav[data-d="1"]');
  check((await text(t.page, '.hero .h-tagtxt')) === 'TOMORROW’S RUN' && !(await t.page.$('.hero button.h-tick')) && (await t.page.$$('.tl-card .tick')).length === 0,
    'tomorrow\u2019s run is named for tomorrow and cannot be ticked yet');
  await t.page.click('.day-nav .nav[data-d="-1"]'); await t.page.click('.day-nav .nav[data-d="-1"]');
  check((await text(t.page, '.hero .h-tagtxt')) === 'YESTERDAY’S RUN' && (await t.page.$$('.tl-card .tick')).length > 0, 'yesterday\u2019s run is named and can still be ticked');
  noErrors(t, 'v4.87 fixes');
  await t.ctx.close();
  t = await open('2027-01-24', '05:00', SEED);
  check(await t.page.evaluate(() => { const a = document.querySelector('.day-head h1').getBoundingClientRect(), b = document.querySelector('.day-head .bb').getBoundingClientRect(), l = document.querySelector('.day-head .day-label');
    const hit = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom; return !hit(a, b) && !(l && hit(l.getBoundingClientRect(), b)); }), 'race day\u2019s 42.2 clears the date and the week\u2019s label');
  await t.ctx.close();
  // v4.88: a quieter Today
  t = await open('2026-10-21', '19:45', SEED);
  const run = await t.page.$('.tl-card.slim');
  check(!!run && !(await run.$('.tick')) && !!(await run.$('.more-btn')) && /Tempo 30\smin/.test(await run.textContent()), 'the day\u2019s run is a slim row that keeps its ⋯ and leaves the tick to the run card');
  await t.page.click('.tl-card.slim .c-up');
  check(await t.page.evaluate(() => Math.abs(document.querySelector('.hero').getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().height) < 30), 'the slim row\u2019s button returns to the run card');
  check((await t.page.$$('.tl-card .c-cat')).length === 0, 'no category labels where the emblem and colour already say it');
  const gym = await t.page.$('.tl-card:has-text("Gym — Push")');
  check((await gym.$$('.session-focus-open')).length === 1 && !/View session/.test(await gym.textContent()), 'one way into the gym session, beside its list');
  check(await t.page.evaluate(() => { const c = document.querySelector('.tl-card:not(.slim)'), k = c.querySelector('.tick'); return k.getBoundingClientRect().top - c.getBoundingClientRect().top < 30; }), 'the tick sits in the card\u2019s corner');
  check(/past/.test(await t.page.getAttribute('.tl-quiet:has-text("Dinner")', 'class')) && !/past/.test(await t.page.getAttribute('.tl-quiet:has-text("Wind down")', 'class')), 'what has passed recedes; what is to come does not');
  check(await t.page.evaluate(() => { const tl = document.querySelector('.tl'); return !!(tl.nextElementSibling && tl.nextElementSibling.classList.contains('daywheel')); }), 'the clock follows the timeline');
  noErrors(t, 'quieter Today');
  await t.ctx.close();
  t = await open('2026-10-09', '13:00', SEED);
  check(/not ticked/.test(await text(t.page, '.tl-card:has-text("German active study") .c-time')), 'a passed session that was not ticked says so');
  await t.ctx.close();
  // v4.89: the week, days first
  t = await open('2026-10-09', '12:00', SEED, 'week');
  check(await t.page.evaluate(() => { const d = document.querySelector('.wk-days'), p = document.querySelector('.week-profile'); return !!(d && p && (d.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)); }),
    'the seven days come before the distance figure');
  check(!(await t.page.$('.wkp-tally')) && (await t.page.$$('.week-profile .profile-day.miss')).length >= 1, 'the tally\u2019s states live on the distance bars; a passed unrecorded run reads missed');
  check(!!(await t.page.$('.journey.line .journey-link')) && !(await t.page.$('.journey h2')) && /weeks · .* km · \d+ runs recorded/.test(await text(t.page, '.journey.line')), 'the block\u2019s totals are one line');
  await t.page.click('.journey.line .journey-link');
  check(!!(await t.page.$('.training-journey')), 'that line opens the training journey');
  noErrors(t, 'week days first');
  await t.ctx.close();
  // v4.90: the session's shape, the shoe's tier, the prescribed heart rate
  t = await open('2026-09-30', '16:00', SEED);
  check((await t.page.$$('.hero .sess-shape.q .ss-seg.hard')).length === 5 && (await t.page.$$('.hero .sess-shape.q .ss-jog')).length === 4 &&
    /^10′ easy · 5 × 3′ Z4, jog between · easy to 6\skm$/.test(await text(t.page, '.hero .sess-shape figcaption')), 'a quality run shows its shape: warm-up, five reps, jogs between, the rest easy');
  check(!!(await t.page.$('.hero .h-shoe.t-quality .h-shoe-e svg')), 'the shoe wears its tier on the run card');
  await t.ctx.close();
  t = await open('2026-10-11', '07:00', SEED);
  check(!!(await t.page.$('.hero .sess-shape.l .ss-seg.mp')) && !(await t.page.$('.hero .sess-shape figcaption')), 'an MP long run shows its kilometres, its words left to the MP line');
  await t.page.click('.hero .session-focus-open');
  check(/km 1–18 easy · km 19–24 at MP 5:20/.test(await text(t.page, '.session-focus .sess-shape figcaption')) && /^Easy Z2.*MP Z3/.test((await t.page.$$eval('.session-focus .focus-hr strong', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, ' ')))).join(' ')),
    'focus carries the shape in words and the heart rate the run is prescribed by');
  noErrors(t, 'session shape');
  await t.ctx.close();
  t = await open('2026-10-08', '12:00', SEED);
  check(!(await t.page.$('.hero .sess-shape')), 'an easy run has no shape to draw');
  await t.ctx.close();
  // v4.91: the day clock as a statement piece
  t = await open('2026-10-07', '16:40', SEED);
  const dial = await t.page.evaluate(() => {
    const w = document.querySelector('.daywheel'), hg = w.querySelector('.dw-handg');
    const sky = w.querySelector('.dw-skyring');
    return { emb: w.querySelectorAll('.dw-emb').length, arcs: w.querySelectorAll('.dw-s:not(.off)').length, lights: w.querySelectorAll('.dw-light').length,
      rot: hg && hg.style.transform, sky: sky && getComputedStyle(sky).backgroundImage, live: w.classList.contains('live'), sec: !!w.querySelector('.dw-sec'),
      ticks: w.querySelectorAll('.dw-tick').length, count: (w.querySelector('.dw-count') || {}).textContent };
  });
  check(dial.emb === 3 && dial.arcs === 3 && dial.lights === 3 && dial.count === '0/3', 'every session is on the track with its emblem, and has its own light: ' + JSON.stringify(dial));
  check(/^rotate\(250(\.00)?deg\)$/.test(dial.rot) && dial.live && dial.sec, 'the hand is turned to now (16:40 = 250°), and the live dial carries the minute\u2019s comet');
  check(/conic-gradient/.test(dial.sky) && dial.ticks === 96, 'the sky is shaded round the dial by the sun, inside a quarter-hour minute track');
  await t.page.evaluate(() => { window.__mins = 1; });
  noErrors(t, 'day clock');
  await t.ctx.close();
  t = await open('2026-10-06', '22:10', Object.assign({}, SEED, { 'done-2026-10-06': { 't1710-run': true, 't1930-study': true, 't2200-reading': true } }));
  check((await t.page.$$('.daywheel .dw-light.lit')).length === 3 && (await t.page.$$('.daywheel .dw-emb.done')).length === 3, 'a finished day lights every light and fills every emblem');
  await t.ctx.close();
  t = await open('2026-10-07', '12:00', SEED); await t.page.click('.day-nav .nav[data-d="1"]');
  check(!(await t.page.$('.daywheel .dw-handg')) && !(await t.page.$('.daywheel.live')), 'another day\u2019s dial has no hand and is not live');
  await t.ctx.close();
  // v4.92: the firmament of the block
  t = await open('2026-10-01', '12:00', Object.assign({}, SEED, { 'runlog-2026-09-13': { sec: 7400, hr: 148, km: 19 }, 'runlog-2026-09-06': { sec: 7000, hr: 147, km: 18 } }), 'plan');
  const fm = await t.page.evaluate(() => { const q = (s) => document.querySelectorAll('.sky ' + s).length;
    return { moons: q('.sk-mo'), stars: q('.sk-star'), long: q('.sk-star.long'), spikes: q('.sk-spike'), lines: q('.sk-line'), veil: q('.sk-veil'), field: q('.sk-f'), way: q('.sk-wd'), ahead: q('.sk-ahead') }; });
  check(fm.moons === 30 && fm.field >= 100 && fm.way >= 200, 'the sky carries a moon for every week and a Milky Way of its own stars: ' + JSON.stringify(fm));
  check(fm.long >= 2 && fm.spikes >= fm.long && fm.lines >= 1, 'the long runs shine with diffraction spikes and are joined as a constellation');
  check(fm.veil === 1 && fm.ahead > 0, 'the future beyond NOW is veiled, its planned runs faint');
  noErrors(t, 'firmament');
  await t.ctx.close();
  // v4.93: the sheet opens and closes cleanly
  t = await open('2026-10-01', '12:00', SEED);
  await t.page.click('[data-nav="more"]');
  check(!(await t.page.$eval('#sheet-backdrop', (n) => n.classList.contains('hidden'))), 'the More sheet opens');
  await t.page.click('.sheet-cancel'); await t.page.waitForTimeout(320);
  check(await t.page.$eval('#sheet-backdrop', (n) => n.classList.contains('hidden') && !n.classList.contains('closing')), 'the More sheet closes fully after its animation');
  noErrors(t, 'sheet motion');
  await t.ctx.close();
  // v4.86: the journey's week explorer, the pace spectrum, the week in hours
  t = await open('2026-10-01', '12:00', SEED, 'plan');
  const jd = await t.page.$$eval('.journey-days button', (ns) => ns.map((n) => n.className));
  check(jd.length === 7 && jd.filter((c) => /jd-hard/.test(c)).length === 1 && jd.filter((c) => /jd-long/.test(c)).length === 1 && jd.some((c) => /jd-rest/.test(c)),
    'the journey’s week explorer lights the hard day red, the long run white, and rests the rest: ' + jd.join(' | '));
  check((await t.page.$$('.journey-days .jd-emb svg')).length + (await t.page.$$('.journey-days .jd-moon')).length === 7, 'every explorer day carries an emblem or the night’s moon');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  check(!!(await t.page.$('#ref-paces .pace-spectrum .ps-easy')) && !!(await t.page.$('#ref-paces .pace-spectrum .ps-mp')) && /easy → target/.test(await text(t.page, '#ref-paces .pace-spectrum')),
    'the paces sit on one line, easy to threshold, with the gap to marathon pace measured');
  const wh = await t.page.$$eval('.week-hours .wh-sleep', (ns) => ns.length);
  check(wh >= 7 && (await t.page.$$('.week-hours .wh-d.now')).length === 1 && /sleep \d+(\.5)?h/.test(await text(t.page, '.week-hours .wh-legend')),
    'this week, hour by hour: seven days of blocks, nights dark, today marked, the hours totalled');
  noErrors(t, 'v4.86 figures');
  await t.ctx.close();
  t = await open('2026-12-25', '12:00', SEED);
  check((await text(t.page, '.daywheel .dw-count')) === 'REST' && !/0\/0/.test(await text(t.page, '.daywheel')), 'a day with nothing to tick reads REST, not 0/0');
  await t.ctx.close();
  t = await open('2026-11-11', '12:00', SEED, 'week');
  check((await t.page.$$('.weeklight .wl-col')).length === 7 && (await t.page.$$('.weeklight .wl-moon')).length === 7 &&
    (await t.page.$$('.weeklight .wl-run')).length === (await t.page.$$('.profile-day:not(.rest)')).length, 'the light of the week: seven skies, seven moons, every run placed');
  check(/^Sunset 16:\d\d on Monday, 16:\d\d by Sunday · \d of \d runs finish after sunset$/.test(await text(t.page, '.weeklight .wl-line')),
    'the week says how its light is changing: ' + await text(t.page, '.weeklight .wl-line'));
  check(!!(await t.page.$('.weeklight .wl-frame.today')) && !!(await t.page.$('.weeklight .wl-now')), 'today\u2019s column is ringed, with now on it');
  noErrors(t, 'week light');
  await t.ctx.close();
  t = await open('2026-10-27', '17:00', SEED);
  check(/^Sunset 16:4\d\s· starts in the dusk, dark by km\s\d/.test(await text(t.page, '.hero .runsky .rs-line')),
    'after the clocks change the run starts in the dusk: ' + await text(t.page, '.hero .runsky .rs-line'));
  check(!!(await t.page.$('.nownext.sky-twi .nn-sky.twi')), 'in the twilight the Now card shows the sun on the horizon');
  await t.ctx.close();
  t = await open('2026-09-29', '12:00', SEED, 'ref');
  check(/^Sunrise 06:5\d\s· starts in the twilight, sun up by km\s2\s· Nicosia time$/.test(await text(t.page, '.race-card .rs-line')),
    'the race card shows race morning against its sunrise, in Nicosia time');
  noErrors(t, 'race card sky');
  await t.ctx.close();
  t = await open('2026-09-21', '12:00', SEED);
  const prev = await text(t.page, '.previously');
  check(/PREVIOUSLY · WEEK 12/.test(prev) && /3 of 5 runs · long run banked/.test(prev), 'Monday shows last week: ' + prev.slice(0, 80));
  await t.page.click('.pv-open'); await t.page.waitForTimeout(150);
  check(/Week 12/.test(await text(t.page, '.wk-head h1')), 'Previously opens that week');
  await t.ctx.close();
  t = await open('2026-09-22', '12:00', SEED);
  check(!(await t.page.$('.previously')), 'Previously is a Monday card only');
  await t.ctx.close();
  // v4.74–75: feasts, the rose window, the seal, red-letter days, the race-morning sky
  t = await open('2026-10-07', '12:00', SEED);
  check(!(await t.page.$('.hodie')), 'an ordinary day carries no feast line');
  await t.ctx.close();
  t = await open('2027-01-20', '12:00', SEED);
  check(/Red-letter day · St Sebastian/.test(await text(t.page, '.hodie .feast')), 'race-week Wednesday: St Sebastian, in English');
  await t.ctx.close();
  t = await open('2027-01-24', '05:30', SEED);
  check(/sunrise 06:5\d .* Nicosia time/.test(await text(t.page, '.dw-sunline')), 'race morning is drawn in Nicosia time, sunrise just after the gun');
  check(!(await t.page.$('.hero .h-rhr')), 'race morning does not ask for a resting HR');
  check(/sun up by km\s2/.test(await text(t.page, '.hero .runsky .rs-line')) && !!(await t.page.$('.hero .runsky .rs-moon')),
    'race morning: the gun in the twilight under the waning moon, the sun up in km 2');
  check(!!(await t.page.$('.nownext.sky-night .nn-sky.night .g-moon')) && (await t.page.$$('.nownext .nn-stars circle')).length >= 10,
    'before dawn the Now card is night: the moon and stars');
  await t.ctx.close();
  t = await open('2026-09-21', '12:00', SEED);
  check(!(await t.page.$('.previously .seal')), 'a week with a missed run is not sealed');
  await t.ctx.close();
  t = await open('2026-09-21', '12:00', Object.assign({}, SEED, { 'runlog-2026-09-16': { sec: 2300, hr: 160, km: 7 } }));
  check(!!(await t.page.$('.previously .seal')) && /sealed/.test(await t.page.getAttribute('.previously .seal', 'aria-label')), 'a week with every run done is sealed');
  await t.ctx.close();
  t = await open('2026-10-31', '07:00', SEED);
  check(/red-letter/.test(await t.page.getAttribute('.hero', 'class')) && /RED-LETTER DAY/.test(await text(t.page, '.hero .h-tag')), 'the parkrun is a red-letter day');
  await t.ctx.close();
  t = await open('2026-09-20', '20:00', SEED);
  await t.page.click('.recap-share');
  await t.page.waitForSelector('.card-ov[open] img', { timeout: 5000 });
  check(((await t.page.getAttribute('.card-ov img', 'src')) || '').length > 50000, 'run poster renders on the device');
  noErrors(t, 'poster');
  await t.ctx.close();
  // v4.95: audit polish
  t = await open('2026-10-01', '17:40', SEED);
  const gaps = await t.page.$$eval('.daywheel .dw-emb circle', (cs) => {
    const p = cs.map((c) => [+c.getAttribute('cx'), +c.getAttribute('cy')]), out = [];
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) out.push(Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]));
    return out;
  });
  check(gaps.length >= 3 && Math.min(...gaps) >= 19, 'back-to-back sessions keep their roundels apart on the clock: min ' + Math.min(...gaps).toFixed(1));
  const rows = await t.page.$$eval('.tl-quiet', (ns) => ns.map((n) => ({ h: n.getBoundingClientRect().height, d: !!n.querySelector('.anchor-detail') })));
  const hd = rows.filter((r) => r.d).map((r) => r.h), hp = rows.filter((r) => !r.d).map((r) => r.h);
  check(hd.length && hp.length && Math.max(...hd) - Math.min(...hp) <= 2, 'a quiet row with a disclosure is no taller than one without: ' + hd.join(',') + ' vs ' + hp.join(','));
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  const xs = await t.page.$$eval('.ref-fold > summary h2', (ns) => ns.map((n) => Math.round(n.getBoundingClientRect().left)));
  check(xs.length >= 10 && new Set(xs).size === 1, 'Reference’s chapter titles share one left edge: ' + [...new Set(xs)].join(','));
  await t.ctx.close();
  // v4.96: typography — separators stay with the word before, items hold together
  t = await open('2026-10-05', '15:30', SEED);
  const gt = await t.page.$eval('.tl-card .c-title', (n) => n.textContent).catch(() => '');
  check(/Gym — Legs microdose · Pull · Core/.test(gt), 'a title’s separators are glued to the word before: ' + JSON.stringify(gt));
  check(await t.page.$eval('.tl-card .c-title', (n) => getComputedStyle(n).textWrap === 'balance' || getComputedStyle(n).textWrapStyle === 'balance'), 'card titles wrap in balanced lines');
  await t.ctx.close();
  t = await open('2026-10-02', '12:00', SEED, 'week');
  check(/Basketball 1v1 \+ shooting/.test(await text(t.page, '.wk-day.today .d-extras .xb:last-child')), 'a week card’s extras hold together item by item');
  check(/5×3 min @ threshold/.test(await t.page.$eval('.wk-day:nth-of-type(3) .d-run', (n) => n.textContent)), 'a number keeps its unit and @ keeps its object');
  // v4.97: last week's shortfall is one line above the days, its reasoning behind Why
  const jump = await t.page.$eval('.wk-jump', (n) => ({ tag: n.tagName, open: n.open, sum: n.querySelector('summary').textContent }));
  check(jump.tag === 'DETAILS' && !jump.open && /^Week 13 recorded 17 of 35 km \(49%\) · this week plans 42, 2\.5× thatWhy$/.test(jump.sum.replace(/\s+/g, ' ')),
    'the load-jump note is a closed one-liner: ' + jump.sum);
  await t.page.click('.wk-jump summary'); await t.page.click('.wk-day.today');
  await t.page.click('[data-nav="week"]');
  check(await t.page.$eval('.wk-jump', (n) => n.open), 'its Why stays open across a re-render');
  await t.ctx.close();
  // v4.98: the Training log's runs are a ledger, one ruled line each
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  const lg = await t.page.$$eval('#ref-log .ledger tbody tr', (rs) => rs.map((r) => ({ c: r.className, cells: r.children.length, mark: !!r.querySelector('.lg-mark svg') })));
  check(lg.length === 6 && lg.every((r) => r.cells === 5 && r.mark) && lg.filter((r) => r.c === 'lg-long').length === 1,
    'recent runs sit in a five-column ledger, each marked by class: ' + lg.map((r) => r.c).join(' '));
  check(/^RUN ?KM ?PACE ?HR ?EF$/i.test((await text(t.page, '#ref-log .ledger thead')).trim()), 'the ledger is headed Run · km · Pace · HR · EF');
  check(!(await t.page.$('.run-entry')), 'the old stacked run cards are gone');
  await t.page.evaluate(() => document.querySelectorAll('details.ref-fold').forEach((d) => { d.open = true; }));
  const inits = await t.page.$$eval('.ref-card + .ref-note:not(.no-init), .shoe-plates + .ref-note:not(.no-init)', (ns) =>
    ns.map((n) => { const f = n.firstChild; return f && f.nodeType === 3 ? f.textContent.trim().slice(0, 12) : '<' + (f && f.nodeName) + '>'; }));
  const bad = inits.filter((x) => !/^[A-Z][a-z]/.test(x));
  check(inits.length >= 3 && bad.length === 0, 'an illuminated initial only ever opens a word, never a label or an abbreviation: ' + inits.join(' | '));
  await t.ctx.close();
  // v5.0: the three-tier leg rule as a choice on Monday's session
  t = await open('2026-10-05', '16:35', SEED);
  await t.page.click('.tl-card .session-focus-open');
  const tiers = await t.page.$$eval('.session-focus .dose-opt input', (ns) => ns.map((n) => n.value + (n.checked ? '*' : '')));
  check(tiers.join(',') === 'full*,half,skip', 'Monday offers Normal · Halve · Upper only, Normal chosen: ' + tiers.join(','));
  await t.page.click('.dose-opt.d-half');
  const ovrH = await t.json('ovr-2026-10-05');
  check(Object.values(ovrH.legs || {})[0] === 'half' && /^1 × 5–6/.test(await text(t.page, '.session-focus .focus-sets')), 'Halve is stored for the date and takes the leg press to one set');
  await t.page.click('.dose-opt.d-skip');
  check(/^EXERCISE 1 \/ 6$/.test(await text(t.page, '.session-focus .focus-eyebrow')) && /Pull-ups/.test(await text(t.page, '.session-focus .focus-ex-name')),
    'Upper only leaves six exercises, starting with pull-ups');
  await t.page.click('.focus-close'); await t.page.waitForTimeout(100);
  check(/upper only/.test(await text(t.page, '.tl-card .session-plan summary')) && (await t.page.$$('.tl-card .c-plan .xr.drop')).length === 4,
    'the card says upper only and marks the four leg movements not today');
  await t.page.click('.tl-card .session-focus-open'); await t.page.click('.dose-opt.d-full');
  check(!Object.keys((await t.json('ovr-2026-10-05')).legs || {}).length, 'Normal clears the choice');
  noErrors(t, 'leg dose');
  await t.ctx.close();
  t = await open('2026-11-30', '16:35', SEED);
  await t.page.click('.tl-card .session-focus-open');
  check((await t.page.$$eval('.session-focus .dose-opt input', (ns) => ns.map((n) => n.value))).join(',') === 'full,skip', 'maintenance legs (one set already) offer Normal · Upper only');
  await t.ctx.close();
  t = await open('2026-10-07', '19:35', SEED);
  await t.page.click('.tl-card:has-text("Push") .session-focus-open');
  check(!(await t.page.$('.session-focus .dose')), 'a session without leg work has no dose to choose');
  await t.ctx.close();
  // v5.7: Focus opens with its emblem drawn by the pen, stroke by stroke
  t = await open('2026-10-04', '07:45', SEED);
  await t.page.click('.hero .session-focus-open');
  const ink = await t.page.$$eval('.session-focus .focus-emb.ink .emb path', (ns) => ns.map((n) => n.getAttribute('pathLength') + n.getAttribute('style')));
  check(ink.length === 3 && ink.every((x, k) => x === '1--p:' + k), 'each stroke of the emblem is numbered for the pen: ' + ink.join(' | '));
  await t.ctx.close();
  // v5.8.3: a session moved in keeps its hours and its place in the day
  t = await open('2026-10-01', '12:00', SEED);
  await t.page.click('.day-nav [data-d="-1"]');
  await t.page.click('.tl-card:has-text("Push") .more-btn'); await t.page.click('[data-act="movepick"]'); await t.page.click('[data-move-to="2026-10-01"]');
  await t.page.click('.day-nav [data-d="1"]');
  const order = await t.page.$$eval('.tl > *', (ns) => ns.map((n) => (n.querySelector('.c-time, .t') || {}).textContent || '').filter(Boolean).map((x) => x.slice(0, 5)));
  const pi = order.indexOf('19:30');
  check(pi > 0 && order.slice(0, pi).every((x) => x <= '19:30') && /^19:30–20:20/.test(await text(t.page, '.tl-card:has-text("Push") .c-time')),
    'the moved Push sits at 19:30 in the day\u2019s order, not at the head of the timeline: ' + order.join(' '));
  check((await t.page.$$('.daywheel .dw-emb')).length === 4 && /\/4/.test(await text(t.page, '.daywheel .dw-count')), 'the clock counts the moved session among the day\u2019s four');
  noErrors(t, 'moved in order');
  await t.ctx.close();
  // v5.8.1: narrow screens, and the Kalendar's light at a solstice
  t = await open('2026-10-04', '07:45', SEED);
  await t.page.setViewportSize({ width: 320, height: 700 }); await t.page.waitForTimeout(150);
  const clip = await t.page.$$eval('.hero .h-meta > span', (ns) => ns.filter((n) => n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > document.documentElement.clientWidth).length);
  check(clip === 0, 'at 320px the run card\u2019s ruled line wraps instead of clipping its figures');
  await t.ctx.close();
  t = await open('2026-12-01', '12:00', SEED);
  await t.page.click('[data-nav="more"]'); await t.page.click('.sheet-item[data-nav="kal"]');
  check(/shortest day the 21st, 7h\s\d\dm/.test(await text(t.page, '.kl-light')), 'December names the shortest day: ' + await text(t.page, '.kl-light'));
  await t.page.click('.kl-head .nav[data-m="1"]');
  check(/days lengthen by (\d+h\s\d\dm|\d+\smin)$/.test(await text(t.page, '.kl-light')), 'January says the days lengthen');
  await t.ctx.close();
  // v5.8: the countdown wreath — a candle each Sunday for four, the red one at the gun
  const wreath = async (date, time) => { const tt = await open(date, time, SEED);
    const r = await tt.page.evaluate(() => { const w = document.querySelector('.day-head .bb-wreath'); return w && { on: w.querySelectorAll('.wr-candle.on:not(.centre)').length, centre: !!w.querySelector('.wr-candle.centre.on') }; });
    await tt.ctx.close(); return r; };
  const w0 = await wreath('2026-12-26', '12:00'), w1 = await wreath('2026-12-27', '12:00'), w3 = await wreath('2027-01-12', '12:00'),
    w4 = await wreath('2027-01-24', '06:00'), w5 = await wreath('2027-01-24', '07:30');
  check(w0 === null && w1.on === 1 && w3.on === 3 && !w3.centre, 'the wreath appears on the first of the four Sundays and lights a candle each Sunday: ' + JSON.stringify([w0, w1, w3]));
  check(w4.on === 4 && !w4.centre && w5.centre, 'on race morning the red centre candle is lit at the gun');
  // v5.7: the gel candle burns down through the run
  const candle = async (time) => { const tt = await open('2026-10-04', time, SEED); await tt.page.click('.hero .session-focus-open');
    const r = await tt.page.evaluate(() => { const c = document.querySelector('.session-focus .gel-candle');
      return { cls: c.getAttribute('class'), past: c.querySelectorAll('.gc-ring.past').length, next: (c.querySelector('.gc-ring.next') || {}).dataset ? c.querySelector('.gc-ring.next').dataset.k : null,
        line: document.querySelector('.session-focus .gc-next').textContent, spent: Number(c.querySelector('.gc-spent').getAttribute('height')) }; });
    await tt.ctx.close(); return r; };
  const cb = await candle('08:00'), cd = await candle('09:52'), ca = await candle('11:30');
  check(/before/.test(cb.cls) && cb.past === 0 && cb.spent <= 1, 'before the run the candle stands whole and unlit');
  check(/during/.test(cd.cls) && cd.past === 2 && cd.next === '2' && cd.line === 'Gel III in 23 min' && cd.spent > 50, 'mid-run it has burnt past two rings and names the next gel: ' + JSON.stringify(cd));
  check(/after/.test(ca.cls) && ca.past === 4 && ca.line === '', 'after the run it is burnt down');
  // v5.6: the seal is stamped onto the run card the moment the week is sealed
  const wk12 = Object.assign({}, SEED, { 'runlog-2026-09-16': { sec: 2300, hr: 160, km: 7 } });
  delete wk12['runlog-2026-09-20'];
  t = await open('2026-09-20', '22:00', wk12);
  check(!(await t.page.$('.hero .seal')), 'no seal while the long run is outstanding');
  await t.page.click('[data-missed="done"]');
  check(!!(await t.page.$('.hero .seal.stamp')) && /Week 12 sealed/.test(await text(t.page, '.hero [role="status"].sr')), 'banking the long run seals the week and stamps the card');
  await t.page.click('.day-nav [data-d="-1"]'); await t.page.click('.day-nav [data-d="1"]');
  check(!(await t.page.$('.hero .seal.stamp')), 'the stamp is a moment, not a fixture: coming back, the card is clean');
  noErrors(t, 'seal stamp');
  await t.ctx.close();
  // v5.5: replay the block — the sky's arrival on a slow clock, counted beneath it
  t = await open('2026-10-01', '12:00', SEED, 'plan');
  await t.page.click('.sky .sk-play');
  await t.page.waitForTimeout(1500);
  const rp = await t.page.evaluate(() => { const f = document.querySelector('.sky'), st = f.querySelectorAll('.sk-star');
    const late = Array.from(st).find((s) => parseFloat(s.style.getPropertyValue('--t')) > 0.35);
    return { on: f.classList.contains('replay'), cap: f.querySelector('.sk-capt').textContent, lateName: late && getComputedStyle(late).animationName, nowf: f.style.getPropertyValue('--nowf') }; });
  check(rp.on && /^\d+ \w{3} · [\d.]+ km · \d+ runs$/.test(rp.cap) && rp.lateName === 'rp-pop' && Number(rp.nowf) > 0.3,
    'Replay re-runs the sky on its own keyframes and counts the block up beneath it: ' + JSON.stringify(rp));
  await t.page.waitForTimeout(6200);
  check(/^1 Oct · [\d.]+ km · \d+ runs$/.test(await text(t.page, '.sky .sk-capt')), 'the count ends on today');
  noErrors(t, 'replay');
  await t.ctx.close();
  // v5.4: the Kalendar — the month on one page
  t = await open('2026-10-01', '12:00', SEED);
  await t.page.click('[data-nav="more"]'); await t.page.click('.sheet-item[data-nav="kal"]');
  const kal = await t.page.evaluate(() => ({ rows: document.querySelectorAll('.kl-row').length, today: (document.querySelector('.kl-row.today .kl-d') || {}).textContent,
    red: Array.from(document.querySelectorAll('.kl-row.red')).map((r) => r.querySelector('.kl-d').textContent + ' ' + r.querySelector('.kl-n').textContent),
    moons: document.querySelectorAll('.kl-m svg').length, quarters: document.querySelectorAll('.kl-tymp .kt-moon.q').length, arch: document.querySelectorAll('.kl-tymp .kt-moon').length,
    sign: (document.querySelector('.kt-sign.enter') || {}).textContent, light: (document.querySelector('.kl-light') || {}).textContent,
    rays: document.querySelectorAll('.kl-tymp .kt-ray').length, key: document.querySelectorAll('.kl-tymp .kt-key').length, hand: !!document.querySelector('.kl-tymp .kt-hand'),
    names: Array.from(document.querySelectorAll('.kl-row .kl-n')).slice(0, 7).map((n) => n.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ')), title: document.querySelector('.kl-title .sr').textContent }));
  check(kal.rows === 31 && kal.today === '1' && kal.title === 'October 2026' && /Scorpio/.test(kal.sign) && /^The sun enters Scorpio on the 23rd · /.test(kal.light), 'October on one page, today ringed, the sun entering Scorpio on the 23rd: ' + JSON.stringify(kal));
  check(kal.red.join() === '31 PARKRUN 5K PB' && kal.moons === 31 && kal.arch === 31 && kal.quarters >= 3 && kal.quarters <= 5, 'the parkrun is the month\u2019s red-letter day, and every night has its moon, the quarters marked on the arch');
  check(kal.rays === 22 && kal.key === 1 && kal.hand && kal.names.join('|') === 'Easy||Recovery|Long 22 — last 6 @ MP||Easy|Easy', 'each run is a ray from the sun, the key day starred, the hand at today, and each day named: ' + kal.names.join('|'));
  await t.page.click('.kl-head .nav[data-m="-1"]');
  const sep = await t.page.evaluate(() => ({ rows: document.querySelectorAll('.kl-row').length, got: document.querySelectorAll('.kl-row.got').length, miss: document.querySelectorAll('.kl-row.miss').length,
    lit: document.querySelectorAll('.kl-tymp .kt-ray.got').length, dashed: document.querySelectorAll('.kl-tymp .kt-ray.miss').length, tally: document.querySelector('.kl-tally').textContent }));
  check(sep.rows === 30 && sep.got >= 5 && sep.lit === sep.got && sep.dashed === sep.miss && /km recorded · \d+ of \d+ runs$/.test(sep.tally), 'September shows what was banked against what was asked, in the rays and the rows alike: ' + JSON.stringify(sep));
  const wks = await t.page.$$eval('.kl-wk', (ns) => ns.map((n) => n.textContent));
  check(wks.length === 5 && /^Week X[\d.]+ of 38 km$/.test(wks[0]) && /^Week XIV/.test(wks[4]), 'each week of the month is ruled off with its number and km: ' + wks.join(' | '));
  await t.page.click('.kl-row[aria-label^="Sunday 20 September"]');
  check(/Sunday 20 Sep/.test(await text(t.page, '.day-head h1')), 'a day opens on a tap');
  await t.page.click('[data-nav="more"]'); await t.page.click('.sheet-item[data-nav="kal"]');
  for (let k = 0; k < 4; k++) await t.page.click('.kl-head .nav[data-m="-1"]');
  const seen = [];
  for (let k = 0; k < 9; k++) { seen.push(await t.page.$eval('.kl-title .sr', (n) => n.textContent)); await t.page.click('.kl-head .nav[data-m="1"]'); }
  check(seen[0] === 'June 2026' && seen[8] === 'February 2027', 'every month from June to February renders: ' + seen.join(', '));
  noErrors(t, 'kalendar');
  await t.ctx.close();
  // v5.3: the sundial behind the Now card — the shadow where the real sun puts it
  const dialAt = async (time) => { const tt = await open('2026-10-01', time, SEED);
    const r = await tt.page.evaluate(() => { const d = document.querySelector('.nownext .nn-dial'); if (!d) return null;
      const sh = d.querySelector('.nd-shadow'), m = (sh.getAttribute('transform') || '').match(/rotate\((-?[\d.]+)/);
      return { lit: d.classList.contains('sunlit'), ang: m ? Number(m[1]) : null, lines: d.querySelectorAll('.nd-nums text').length }; });
    await tt.ctx.close(); return r; };
  const am = await dialAt('08:30'), pm = await dialAt('16:55'), nt = await dialAt('21:30');
  check(am && am.lit && am.ang < -40 && pm.lit && pm.ang > 40 && am.lines === 3, 'morning shadow falls west, afternoon east: ' + JSON.stringify([am, pm]));
  check(nt && !nt.lit && nt.ang == null, 'after sunset the dial casts no shadow');
  // v5.9.3: in its own window the run is under way, not scheduled
  { const lv = await open('2026-10-01', '17:20', SEED);
    check((await text(lv.page, '.hero .h-state')) === 'Under way · until 17:43', 'during its window the run card says it is under way: ' + await text(lv.page, '.hero .h-state'));
    await lv.ctx.close(); }
  // v5.10.2: a run moved within its week is banked once, where it was done, in every view
  { const MV = { 'ovr-2026-09-29': { skip: {}, moved: { 't1710-run': '2026-10-02' } },
      'movein-2026-10-02': [{ id: 'mv-2026-09-29-t1710-run', srcId: 't1710-run', fromIso: '2026-09-29', title: 'Easy run', detail: '', cat: 'run', run: { km: 6, shoe: 'Ghost' }, start: '17:10', end: '17:50' }],
      'done-2026-09-30': { 't1710-run': true }, 'done-2026-10-01': { 't1710-run': true }, 'done-2026-10-03': { 't0830-run': true }, 'done-2026-10-04': { 't0830-run': true } };
    const mv = await open('2026-10-02', '17:30', MV);
    await mv.page.click('.hero .h-tick');
    await mv.page.click('[data-nav="week"]');
    const wkv = await mv.page.evaluate(() => ({ head: document.querySelector('.profile-head h2').textContent.replace(/\s+/g, ' '),
      tue: document.querySelector('.profile-day[data-date="2026-09-29"]').className, fri: document.querySelector('.profile-day[data-date="2026-10-02"]').className,
      friSt: document.querySelectorAll('.wk-day')[4].querySelector('.d-status').textContent }));
    /* 17 = Wed 6 + Thu 5 + the moved run 6; Saturday's and Sunday's ticks in
       the seed are dated after this "today" and are banked nowhere yet (v5.11.1) */
    check(/^17 \/ 42 km recorded$/.test(wkv.head) && /\boff\b/.test(wkv.tue) && !/miss/.test(wkv.tue) && /\blit\b/.test(wkv.fri) && /✓ 6 km · ticked/.test(wkv.friSt),
      'a moved run ticked on its new day is banked there: the week, the bars and the day card agree: ' + JSON.stringify(wkv));
    await mv.page.click('[data-nav="more"]'); await mv.page.click('.sheet-item[data-nav="kal"]');
    check(/\bgot\b/.test(await mv.page.$eval('.kl-row[aria-label^="Friday 2 October"]', (n) => n.className)) && /Easy · from Tue/.test(await text(mv.page, '.kl-row[aria-label^="Friday 2 October"] .kl-n')),
      'the Kalendar shows the moved run on the day it was run');
    await mv.ctx.close();
    /* the next Monday: the week is sealed and Previously counts five of five, no extra, no miss */
    const mon = await open('2026-10-05', '09:00', Object.assign({}, MV, { 'done-2026-10-02': { 'mv-2026-09-29-t1710-run': true } }));
    const pv = await text(mon.page, '.previously');
    check(/5 of 5 runs/.test(pv) && !/extra/.test(pv) && (await mon.page.$$('.previously .pv-day.miss')).length === 0, 'Previously counts the moved run as one of the week\u2019s runs: ' + pv.slice(0, 120));
    await mon.page.click('.pv-open');
    check(!!(await mon.page.$('.week-profile .seal')), 'a week whose moved run was done elsewhere in the week is still sealed');
    await mon.page.click('[data-nav="more"]'); await mon.page.click('.sheet-item[data-nav="plan"]');
    const wall = await mon.page.$$eval('.wall-grid .wl-col', (cols) => [cols[13].children[1].className, cols[13].children[4].className]);
    check(/drop/.test(wall[0]) && /ran easy/.test(wall[1]), 'the block wall reads the old day as moved and the new day as run: ' + wall.join(' | '));
    await mon.page.click('.journey-open');
    check(/^Week 15/.test(await text(mon.page, '#view h1')) && /week/i.test(await text(mon.page, '.tab.active')), 'Open week from the journey lands on that week');
    noErrors(mon, 'moved runs banked');
    await mon.ctx.close(); }
  // v5.10.2: the clock turns on the minute, and a refused save says so
  { const ck = await open('2026-10-01', '12:00:57', SEED);
    check((await text(ck.page, '.live-clock')) === '12:00', 'the clock opens on the minute it is');
    await ck.page.waitForTimeout(4500);
    check((await text(ck.page, '.live-clock')) === '12:01' && /NOW 12:01/.test(await text(ck.page, '.tl-now')), 'NOW turns over on the minute, not a minute after launch: ' + await text(ck.page, '.live-clock'));
    await ck.page.evaluate(() => { Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); }; });
    await ck.page.click('.tl-card:has-text("Read") .tick').catch(() => {});
    await ck.page.click('.hero .h-tick').catch(() => {});
    check(/refused to save/.test(await text(ck.page, '.store-warn')), 'a save the phone refuses is announced, not silently lost');
    await ck.ctx.close(); }
  // v5.10.2: coming back on a new day opens on that day's Today; a day turning in front of you moves nothing
  { const rt = await open('2026-10-01', '23:59', SEED);
    await rt.page.evaluate(() => { window.__skew += 90000; document.dispatchEvent(new Event('visibilitychange')); });
    check(/Friday 2 Oct/.test(await text(rt.page, '.day-head h1')), 'Today follows midnight while the app is open on today');
    await rt.page.click('.day-nav [data-d="-2"], .day-nav [data-d="-1"]'); await rt.page.click('.day-nav [data-d="-1"]');
    await rt.page.click('[data-nav="week"]');
    await rt.page.evaluate(() => window.__away(3 * 86400000));
    check(/Monday 5 Oct/.test(await text(rt.page, '.day-head h1')) && /today/i.test(await text(rt.page, '.tab.active')), 'back on a new day, the app opens on Today, not the page it was left on');
    noErrors(rt, 'return on a new day');
    await rt.ctx.close(); }
  // v5.2: the growing border — flowers for done sessions, buds for missed
  t = await open('2026-09-29', '22:40', Object.assign({}, SEED, { 'done-2026-09-29': { 't1930-study': true }, 'runlog-2026-09-29': { sec: 2665, hr: 145, km: 7.32 } }));
  const vn = await t.page.evaluate(() => { const v = document.querySelector('.tl > .vine'); return v && { flowers: v.querySelectorAll('.vn-flower').length, buds: v.querySelectorAll('.vn-bud').length, fin: !!v.querySelector('.vn-fin'), bloom: v.querySelectorAll('.bloom').length }; });
  check(vn && vn.flowers === 2 && vn.buds === 1 && !vn.fin && vn.bloom === 0, 'the vine flowers for the run and study, keeps a bud for the unticked read, no flourish yet: ' + JSON.stringify(vn));
  // v5.9: the vine is the spine — lit by the day, cut round every emblem, nothing drawn for what is still to come
  const vs = await t.page.evaluate(() => { const tl = document.querySelector('.tl'), v = tl.querySelector(':scope > .vine');
    const holes = v.querySelectorAll('mask circle, mask rect').length - 1, embs = tl.querySelectorAll('.c-emb, .q-emb, .tl-sunglyph').length;
    return { vined: tl.classList.contains('vined') && getComputedStyle(tl, '::before').display === 'none', lit: /url\(#vn\d+g\)/.test(v.getAttribute('style') || ''),
      masked: !!v.querySelector('g[mask] > .vn-stem'), holes, embs, leaves: v.querySelectorAll('.vn-leaf').length }; });
  check(vs.vined && vs.lit && vs.masked && vs.holes >= vs.embs + 2 && vs.leaves > 2, 'the vine replaces the spine, carries the day’s light and is cut round every emblem and rose: ' + JSON.stringify(vs));
  const ahead = await open('2026-09-29', '09:00', SEED);
  check((await ahead.page.$$('.tl > .vine .vn-bud, .tl > .vine .vn-flower, .tl > .vine .vn-twig')).length === 0 && !!(await ahead.page.$('.tl > .vine .vn-stem')), 'a morning with nothing done or missed draws the stem alone');
  await ahead.ctx.close();
  await t.page.click('.tl-card:has-text("Read") .tick');
  const vn2 = await t.page.evaluate(() => { const v = document.querySelector('.tl > .vine'); return { flowers: v.querySelectorAll('.vn-flower').length, bloom: v.querySelectorAll('.vn-flower.bloom').length, fin: !!v.querySelector('.vn-fin.new') }; });
  check(vn2.flowers === 3 && vn2.bloom === 1 && vn2.fin, 'ticking the last session opens its flower and ends the vine in a flourish: ' + JSON.stringify(vn2));
  await t.page.click('.day-nav [data-d="1"]'); await t.page.click('.day-nav [data-d="-1"]');
  check((await t.page.$$('.tl > .vine .vn-flower')).length === 3 && (await t.page.$$('.tl > .vine .bloom, .tl > .vine .vn-fin.new')).length === 0, 'coming back to the day shows the flowers open, without opening them again');
  noErrors(t, 'growing border');
  await t.ctx.close();
  // v5.1: the session as a stained-glass window — dark before, lit when done
  t = await open('2026-10-21', '17:50', SEED);
  check(!!(await t.page.$('.hero .sess-shape svg.sg')) && !(await t.page.$('.hero .sess-shape svg.sg.lit')) && (await t.page.$$('.hero .sg .sg-pane')).length >= 20,
    'before the run the window is glazed but dark');
  await t.page.click('.hero button.h-tick');
  check(!!(await t.page.$('.hero .sess-shape svg.sg.lit.lighting')), 'ticking the run done floods the window with light');
  await t.page.click('.tl-card:has-text("Read") .tick').catch(() => {});
  check(!(await t.page.$('#view .hero .sg.lighting')), 'the light floods in once, not on the next re-render');
  noErrors(t, 'stained glass');
  await t.ctx.close();
  t = await open('2026-09-30', '20:00', Object.assign({}, SEED, { 'runlog-2026-09-30': { sec: 2700, hr: 150, km: 7 } }));
  check(!!(await t.page.$('.run-recap .sess-shape svg.sg.lit')) && !(await t.page.$('.run-recap .sg.lighting')), 'a logged run\u2019s recap carries its window, lit');
  await t.ctx.close();
  // v5.0.11: Previously counts a run on an unplanned day
  t = await open('2026-09-28', '12:00', Object.assign({}, SEED, { 'runlog-2026-09-25': { sec: 1200, hr: 140, km: 3 } }));
  check(/\d of 5 runs \+ 1 extra ·/.test(await text(t.page, '.previously .pv-line')), 'an unplanned Friday run is counted as extra: ' + await text(t.page, '.previously .pv-line'));
  await t.ctx.close();
  // v5.0.10: Now and Next say how far the run is
  t = await open('2026-10-01', '16:55', SEED);
  check(/Easy run · 5\u00a0km/.test(await t.page.$eval('.nownext .nn-next', (n) => n.textContent)), 'Next names the run’s distance');
  await t.ctx.close();
  t = await open('2026-10-01', '17:20', SEED);
  check(/17:10–17:43 · 5\u00a0km · 23 min left/.test(await t.page.$eval('.nownext .nn-time', (n) => n.textContent)), 'Now, mid-run, reads window · distance · time left');
  await t.ctx.close();
  t = await open('2026-10-04', '08:20', SEED);
  check(!/km/.test(await t.page.$eval('.nownext .nn-next', (n) => n.textContent)), 'a title that already says 22 is not told again');
  await t.ctx.close();
  // v5.0.9: the Paces card — units small, "see below" a way there
  t = await open('2026-10-01', '12:00', SEED, 'ref');
  await t.page.evaluate(() => { document.getElementById('ref-paces').open = true; });
  check(/^4:44\/km$/.test((await text(t.page, '#ref-paces .pace-row.numeric .v')).trim()) && !!(await t.page.$('#ref-paces .pace-row.numeric .v small.u')), 'a pace reads 4:44 with its unit set small');
  await t.page.click('#ref-paces .ref-jump'); await t.page.waitForTimeout(150);
  check(await t.page.evaluate(() => { const d = document.getElementById('ref-easy-pace-by-phase'); return !!(d && d.open); }), '"Easy pace by phase ↓" opens that chapter');
  noErrors(t, 'paces card');
  await t.ctx.close();
  // v5.0.8: the load-jump note waits for last week to finish
  t = await open('2026-10-01', '12:00', SEED, 'week');
  await t.page.click('.wk-head .nav[data-d="7"]');
  check(/Week 15/.test(await text(t.page, '.wk-head h1')) && !(await t.page.$('.wk-jump')), 'next week, viewed mid-week, is not measured against an unfinished week');
  await t.ctx.close();
  // v5.0.6: the gel schedule is on the run card, in clock times
  t = await open('2026-10-04', '07:45', SEED);
  check((await text(t.page, '.hero .h-gels')).replace(/\s+/g, '') === 'GELS·4I09:05II09:40III10:15IV10:50', 'Sunday’s card lists four gels at their clock times: ' + await text(t.page, '.hero .h-gels'));
  await t.ctx.close();
  t = await open('2027-01-24', '05:10', SEED);
  check((await t.page.$$('.hero .h-gels .g-times i')).length === 7 && /VII\s*09:40/.test(await text(t.page, '.hero .h-gels')), 'race morning lists seven gels, the last at 09:40');
  await t.ctx.close();
  t = await open('2026-10-04', '07:45', SEED);
  await t.page.click('.hero .session-focus-open');
  check((await t.page.$$('.session-focus .focus-gels .g-times i')).length === 4, 'Focus carries the same four gel times');
  check(/Z3\u00a0\(\d+\u2060–\u2060\d+\)/.test((await t.page.$$eval('.session-focus .focus-hr strong', (ns) => ns.map((n) => n.textContent))).join(' ')), 'a zone and its range are joined so they never break apart');
  await t.ctx.close();
  // v5.0.5: an empty device mid-block says why and offers the restore
  t = await open('2026-10-01', '12:00', {}, 'week');
  check(/No history on this device/.test(await text(t.page, '.bk-nudge.restore')), 'an empty device explains its blank week');
  await t.page.click('.bk-nudge.restore button'); await t.page.waitForTimeout(200);
  check(await t.page.evaluate(() => { const d = document.getElementById('ref-data'); return !!(d && d.open && !d.querySelector('.data-box').classList.contains('hidden')); }),
    'Restore opens Reference → Data with the paste box ready');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'week');
  check(!(await t.page.$('.bk-nudge.restore')), 'a device with history is not asked to restore');
  await t.ctx.close();
  // v5.0.4: the journey opens on facts, not a sentiment
  t = await open('2026-10-01', '12:00', SEED, 'plan');
  const story = await text(t.page, '.journey-story');
  check(/^\d+ weeks? running · longest 21 km · last 4 weeks [\d.]+ of [\d.]+ km a week$/.test(story.trim()) && !/leaves a mark/.test(story), 'the journey says weeks run, longest, and the last four weeks against plan: ' + story);
  await t.ctx.close();
  // v5.0.3: after lights out and before the day starts, Now says night
  t = await open('2026-10-01', '23:30', SEED);
  check(/^Night$/.test((await text(t.page, '.nownext .nn-title')).trim()) && /Sleep · up at 07:00/.test(await text(t.page, '.nownext .nn-time')) &&
    !/Nothing else scheduled/.test(await text(t.page, '.nownext')), 'late evening reads Night, up at Friday’s 07:00');
  await t.ctx.close();
  t = await open('2026-10-02', '00:40', SEED);
  check(/Sleep · up at 07:00/.test(await text(t.page, '.nownext .nn-time')) && /Wake/.test(await text(t.page, '.nownext .nn-next')), 'small hours read Night, next the wake-up');
  await t.ctx.close();
  // v5.0.2: the recap reads plainly and editing is secondary
  t = await open('2026-09-24', '20:00', SEED);
  check(!/logged distance/.test(await text(t.page, '.recap-subtitle')) && /Your log so far/.test(await text(t.page, '.recap-total')), 'the recap says what it means: ' + await text(t.page, '.recap-total'));
  check(await t.page.$eval('.hero.has-recap .runlogger .h-acts > .h-log.logged', (n) => getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)'), 'Edit run is an outline once the run is in');
  check(await t.page.evaluate(() => { const h = document.querySelector('.hero.has-recap'); const list = h.querySelectorAll('.recap-list'); const acts = h.querySelector('.runlogger .h-acts');
    return list.length === 1 && [...list[0].children].every((n) => n.tagName === 'DETAILS') && list[0].children.length >= 2 && !!acts.querySelector('.recap-share') &&
      !h.querySelector(':scope > .recap-plan') && [...h.querySelectorAll('details > summary')].every((s) => getComputedStyle(s).listStyleType === 'none' || getComputedStyle(s).display !== 'list-item'); }),
    'a logged card reads as one ruled list of folds and one action row, every fold on the same mark');
  await t.ctx.close();
  // v5.0.1: the log form asks for gels and the half split only on long runs
  t = await open('2026-10-01', '18:10', SEED);
  await t.page.click('button.h-log'); await t.page.click('.log-extra > summary');
  const vis = async () => t.page.evaluate(() => ({ gels: !!document.querySelector('[data-log-field="gels"]').offsetParent, half: !!(document.querySelector('[data-log-field="hr2"]') || {}).offsetParent }));
  let v = await vis();
  check(!v.gels && !v.half, 'an easy run is not asked for gels or a half-by-half split');
  await t.page.selectOption('.log-class', 'long'); v = await vis();
  check(v.gels && v.half, 'choosing Long brings both back');
  await t.page.selectOption('.log-class', 'race'); v = await vis();
  check(v.gels && !v.half, 'a race asks for gels, not decoupling');
  await t.ctx.close();
  // v4.99: an overdue backup gets one quiet line at the foot of the Week
  t = await open('2026-10-01', '12:00', SEED, 'week');
  check(!(await t.page.$('.bk-nudge')), 'no backup nudge while there is little to lose');
  await t.ctx.close();
  const many = Object.assign({}, SEED, { 'done-2026-09-21': { a: true }, 'done-2026-09-22': { a: true }, 'done-2026-09-23': { a: true }, 'done-2026-09-24': { a: true } });
  t = await open('2026-10-01', '12:00', many, 'week');
  check(/Never backed up\. This phone holds the only copy of 11 entries/.test(await text(t.page, '.bk-nudge')), 'an unbacked phone is told what it holds: ' + await text(t.page, '.bk-nudge'));
  await t.page.click('.bk-nudge button'); await t.page.waitForTimeout(250);
  const copied = await t.page.evaluate(() => ({ at: localStorage.getItem('backup-at'), done: !!document.querySelector('.bk-nudge.done'),
    box: (document.querySelector('#ref-data .data-box:not(.hidden)') || {}).value || '' }));
  check(copied.at === '2026-10-01' && (copied.done || /"app":"week-os"/.test(copied.box)), 'Copy backup copies (or falls back to the Data chapter’s text box) and records the date');
  noErrors(t, 'backup nudge');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', Object.assign({}, many, { 'backup-at': '2026-09-28' }), 'week');
  check(!(await t.page.$('.bk-nudge')), 'a recent backup quiets the nudge');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'plan');
  check(!/data\/plan\.js/.test(await text(t.page, '#view')) && !!(await t.page.$('.journey-all .journey-coda')), 'the Plan’s coda sits with the recovery rows and names no file');
  await t.ctx.close();
}

/* v5.11.1: the layouts and states the app supports beyond the 390px design
   width — Display Zoom and the SE (320), Safari's aA page zoom (260), a
   turned phone (844×390), malformed or future-dated data. */
async function layouts() {
  console.log('· layouts: 320 / 260 / landscape, odd data');
  const noSideways = async (pg) => pg.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1);
  for (const [w, h] of [[320, 568], [260, 562]]) {
    const t = await open('2026-10-01', '07:20', SEED);
    await t.page.setViewportSize({ width: w, height: h }); await t.page.waitForTimeout(150);
    const bad = [];
    if (!(await noSideways(t.page))) bad.push('today');
    const clear = await t.page.evaluate(() => { const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      return !hit(r('.day-head h1'), r('.day-nav .nav[data-d="1"]')) && !hit(r('.day-head h1'), r('.day-nav .nav[data-d="-1"]')) && !hit(r('.nownext .nn-title'), r('.nownext .nn-jump')); });
    check(clear, w + 'px: the date and the Now title never run under ‹ › or ↓');
    await t.page.click('[data-nav="week"]'); await t.page.waitForTimeout(150);
    if (!(await noSideways(t.page))) bad.push('week');
    check(await t.page.evaluate(() => { const d = [...document.querySelectorAll('.profile-day')].map((x) => x.getBoundingClientRect()); return d.every((r, i) => i === 0 || r.left >= d[i - 1].right - 1); }),
      w + 'px: the profile’s seven days never overlap a neighbour');
    for (const v of ['plan', 'kal', 'ref']) {
      await t.page.click('[data-nav="more"]'); await t.page.waitForTimeout(250); await t.page.click('.sheet-item[data-nav="' + v + '"]'); await t.page.waitForTimeout(150);
      if (v === 'ref') await t.page.evaluate(() => document.querySelectorAll('.ref-fold').forEach((d) => { d.open = true; }));
      if (v === 'plan') await t.page.click('.journey-all > summary');
      if (!(await noSideways(t.page))) bad.push(v);
    }
    check(!bad.length, w + 'px: no view scrolls sideways (Today, Week, Plan with the archive open, Kalendar, Reference with every chapter open) ' + bad.join(' '));
    await t.ctx.close();
  }
  let t = await open('2027-01-23', '20:30', SEED);
  await t.page.setViewportSize({ width: 320, height: 568 }); await t.page.waitForTimeout(150);
  check(await t.page.evaluate(() => [...document.querySelectorAll('.tl-sun span')].every((s) => s.scrollWidth <= s.clientWidth + 1 && getComputedStyle(s).textOverflow !== 'ellipsis')),
    'the sun’s line wraps at 320px rather than cutting "· Nicosia time"');
  const tm = await text(t.page, '.nn-tmrw');
  check((tm.match(/42\.2/g) || []).length === 1 && /Pro 4/.test(tm), 'race eve: tomorrow’s line names the distance once: ' + tm);
  await t.ctx.close();
  t = await open('2026-10-03', '21:30', SEED);
  const tl = await text(t.page, '.nn-tmrw');
  check((tl.match(/\b22\b/g) || []).length === 1 && /Evo SL/.test(tl), 'Saturday night: "Long 22 — last 6 @ MP" is not given its 22 km twice: ' + tl);
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'plan');
  await t.page.click('.journey-all > summary');
  check(await t.page.evaluate(() => [...document.querySelectorAll('.plan-row .p-sess')].every((s) => s.scrollWidth <= s.clientWidth + 1)), 'the 30-week archive shows every session in full');
  await t.ctx.close();
  t = await open('2026-10-05', '16:45', SEED);
  check(await t.page.evaluate(() => { const s = document.querySelector('.c-sess .session-plan > summary').getBoundingClientRect(), b = document.querySelector('.c-sess .session-focus-open').getBoundingClientRect(); return s.right <= b.left + 1; }),
    'the gym card’s list and its Focus button never share a tap');
  // landscape: the session keeps a usable window between Focus's header and footer
  await t.page.setViewportSize({ width: 844, height: 390 }); await t.page.waitForTimeout(150);
  await t.page.click('.tl-card .session-focus-open'); await t.page.waitForTimeout(300);
  check(await t.page.evaluate(() => document.querySelector('.focus-scroll').getBoundingClientRect().height >= 200), 'turned to landscape, Focus leaves the session at least 200px');
  await t.page.click('.focus-close');
  // the notch: safe-area insets reach every bar (wired through --sal/--sar; the real insets need a device)
  check(await t.page.evaluate(() => { document.documentElement.style.setProperty('--sal', '47px'); document.documentElement.style.setProperty('--sar', '47px');
    const px = (s, p) => parseFloat(getComputedStyle(document.querySelector(s))[p]);
    return px('.topbar', 'paddingLeft') >= 47 && px('.tabbar', 'paddingRight') >= 47 && px('.view', 'paddingLeft') >= 47; }), 'side safe-area insets pad the top bar, tab bar and page');
  await t.ctx.close();
  // malformed and future-dated data
  t = await open('2026-10-01', '12:00', { ...SEED, 'backup-at': '"not a date"', 'runlog-2026-10-03': { sec: 1800, hr: 140, km: 5 } }, 'week');
  const wkHead = parseFloat((await text(t.page, '.week-profile h2')).split('/')[0]);
  const ring = async () => { await t.page.click('[data-nav="today"]'); await t.page.waitForTimeout(100); return (await text(t.page, '.timeline-head .rg-t')).split('/')[0]; };
  const r = await ring();
  await t.page.click('[data-nav="more"]'); await t.page.waitForTimeout(250); await t.page.click('.sheet-item[data-nav="plan"]'); await t.page.waitForTimeout(200);
  const planned = await t.page.$$eval('.journey-week-numbers b', (n) => n[1].textContent);
  check(parseFloat(r) === parseFloat(planned) && wkHead === parseFloat(r) && parseFloat(r) === 0, 'a log dated after today is banked nowhere yet: Today ' + r + ' = Week ' + wkHead + ' = Plan ' + planned);
  await t.page.click('[data-nav="more"]'); await t.page.waitForTimeout(250); await t.page.click('.sheet-item[data-nav="ref"]'); await t.page.waitForTimeout(150);
  await t.page.evaluate(() => document.querySelectorAll('.ref-fold').forEach((d) => { d.open = true; }));
  const note = await text(t.page, '.backup-note');
  check(!/NaN/.test(note) && /Never backed up/.test(note), 'a malformed backup date reads as never backed up: ' + note);
  noErrors(t, 'layouts');
  await t.ctx.close();
}

/* v5.11.2: the app as one piece — what one view says, the next agrees with */
async function coherence() {
  console.log('· coherence: run card, look-back, totals, earned moments');
  let t = await open('2026-10-01', '17:20', SEED);
  check(!(await t.page.$('.hero .h-rhr')), 'once the run is under way the card carries no morning prompt');
  await t.ctx.close();
  t = await open('2026-10-01', '20:00', SEED);
  check(!!(await t.page.$('.hero .h-missed')) && !(await t.page.$('.hero .h-rhr')), '"Did it happen?" stands alone, without the resting-HR pill beside it');
  await t.ctx.close();
  t = await open('2026-10-01', '17:20', { ...SEED, 'rhr-2026-10-01': { bpm: 52 } });
  check(!!(await t.page.$('.hero .h-rhr-read')), 'a reading already taken still shows during the run');
  for (let k = 0; k < 4; k++) { await t.page.click('.day-nav .nav[data-d="1"]'); await t.page.waitForTimeout(80); }
  check(/Monday 5 Oct/.test(await text(t.page, '.day-head h1')) && !(await t.page.$('.previously')), 'previewing next Monday gives no verdict on a week that is not over');
  await t.ctx.close();
  t = await open('2026-10-05', '09:00', SEED);
  check(!!(await t.page.$('.previously')), 'on the Monday itself, the week is looked back on');
  await t.ctx.close();
  // the Week's one line and the journey it opens give the same totals, ticked runs included
  t = await open('2026-10-01', '12:00', { ...SEED, 'done-2026-09-29': { 't1710-run': true } }, 'week');
  const line = (await text(t.page, '.journey.line')).replace(/\s+/g, ' ');
  await t.page.click('.journey.line .journey-link'); await t.page.waitForTimeout(200);
  const tot = await t.page.$$eval('.journey-totals b', (b) => b.map((x) => x.textContent));
  check(line.includes(tot[0] + ' km') && line.includes(tot[1] + ' runs recorded'), 'the Week’s line says what the journey says: ' + line + ' | ' + tot.join(' / '));
  await t.ctx.close();
  // an overshot long run is flagged, never celebrated; the longest is still recorded, plainly
  t = await open('2026-10-04', '13:00', SEED);
  await t.page.click('.runlogger .h-log');
  for (const [k, v] of [['km', '27'], ['sec', '3:02:00'], ['hr', '148']]) { await t.page.fill('[data-log-field="' + k + '"]', v); await t.page.dispatchEvent('[data-log-field="' + k + '"]', 'change'); }
  await t.page.click('.rl-save'); await t.page.waitForTimeout(300);
  check(!(await t.page.$('.titlecard.earned')) && !!(await t.page.$('.recap-flag')) && /Longest logged run/.test(await text(t.page, '.run-recap')),
    'a long run 23% over plan gets the warning and the record, not the fanfare');
  check(!(await t.page.$('.mo-curtain, .mo-stage')) && !!(await t.page.$('#view .hero')), 'nor the banked moment: the warning stays in front of you on Today');
  check(/^\d+(\.\d)?$/.test((await text(t.page, '.recap-total b')).replace(/,/g, '')), 'the log’s total reads to one decimal, as every other total does');
  noErrors(t, 'coherence');
  await t.ctx.close();
}

/* v5.13 (visual batch 1): the ordinary day leads — titles without tiles, a
   hairline jump that still takes a 44px finger, one bright chip, the easy
   day's engraved plate, and the run before the morning's question. */
async function batchOne() {
  console.log('· visual batch 1: running heads, jump, chips, plate, run first');
  let t = await open('2026-10-01', '07:40', SEED);
  const v = await t.page.evaluate(() => {
    const cs = (s) => getComputedStyle(document.querySelector(s)), box = (s) => document.querySelector(s).getBoundingClientRect();
    const nav = box('.day-nav .nav[data-d="1"]'), j = box('.nownext .nn-jump');
    /* a point just outside the 40px ring, still inside the 44px target */
    const edge = document.elementFromPoint(j.right + 1.5, j.top + j.height / 2);
    const hero = document.querySelector('.hero'), kids = [...hero.children];
    return { navBg: cs('.day-nav .nav').backgroundColor, navBd: cs('.day-nav .nav').borderTopColor, navW: Math.round(nav.width), navH: Math.round(nav.height),
      jumpEdge: !!(edge && edge.closest('.nn-jump')), phaseBg: cs('.day-head .chip.build').backgroundColor, evBg: cs('.day-head .chip.ev').backgroundColor,
      plate: !!hero.querySelector('.h-art svg.h-plate'), rhrAfterMeta: kids.indexOf(hero.querySelector('.h-rhr')) > kids.indexOf(hero.querySelector('.h-meta')),
      kmAboveRhr: box('.hero .h-km').bottom < box('.hero .h-rhr').top };
  });
  check(/rgba\(0, 0, 0, 0\)|transparent/.test(v.navBg) && /rgba\(0, 0, 0, 0\)|transparent/.test(v.navBd) && v.navW >= 44 && v.navH >= 44, 'the day’s chevrons have no tile and keep a 44px target: ' + JSON.stringify([v.navBg, v.navW, v.navH]));
  check(v.jumpEdge, 'the Now card’s hairline jump still answers a finger just outside its ring');
  check(/rgba\(0, 0, 0, 0\)/.test(v.phaseBg) && !/rgba\(0, 0, 0, 0\)/.test(v.evBg), 'the phase chip is an outline; the key-date chip keeps its fill');
  check(v.plate, 'an easy day’s card carries the engraved plate');
  check(v.rhrAfterMeta && v.kmAboveRhr, 'the run comes first: the morning’s resting-HR pill sits under the ruled line');
  noErrors(t, 'batch one (easy day)');
  await t.ctx.close();
  t = await open('2026-09-30', '12:00', SEED);
  check(!(await t.page.$('.hero .h-art svg.h-plate')), 'a quality day keeps its own art, not the plate');
  await t.ctx.close();
  t = await open('2026-10-01', '12:00', SEED, 'week');
  check(await t.page.evaluate(() => /rgba\(0, 0, 0, 0\)/.test(getComputedStyle(document.querySelector('.wk-head .nav')).backgroundColor)), 'the Week’s chevrons have no tile either');
  noErrors(t, 'batch one (week)');
  await t.ctx.close();
}

/* v5.14: the Strength journey and per-session weights. Invented round
   loads: Monday's row and Saturday's row are two histories, Saturday's box
   opens on Saturday's weight, a save keeps every entry, and the Plan
   page's two tabs switch by tap and by arrow key at every width. */
async function batchTwo() {
  console.log('· visual batch 2: hanging title, the seal’s line, the MP readback, the half’s table, figure numbers, 44px rings');
  /* Monday 21 Sep, in the long gym session, the week before sealed */
  let t = await open('2026-09-21', '16:40', Object.assign({}, SEED, { 'runlog-2026-09-16': { sec: 2300, hr: 160, km: 7 } }));
  const m = await t.page.evaluate(() => {
    const title = document.querySelector('.nownext .nn-title'), emb = title.querySelector('.nn-emb');
    const tn = [...title.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    const r = document.createRange(); r.selectNodeContents(tn);
    const lines = [...r.getClientRects()].filter((x) => x.width > 2);
    const lefts = lines.map((x) => Math.round(x.left)), tops = [...new Set(lines.map((x) => Math.round(x.top)))];
    const box = (n) => n.getBoundingClientRect(), hit = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    /* the seal is a 48px disc turned 14°: its box is wider than its wax, so measure the disc */
    const sb = box(document.querySelector('.previously > .seal')), sr = document.querySelector('.previously > .seal').offsetWidth / 2, sx = sb.left + sb.width / 2, sy = sb.top + sb.height / 2;
    const seal = { left: sx - sr, right: sx + sr, top: sy - sr, bottom: sy + sr }, line = box(document.querySelector('.previously > .pv-line'));
    return { text: title.textContent, rows: tops.length, spread: Math.max(...lefts) - Math.min(...lefts), embRight: Math.round(box(emb).right), left: Math.min(...lefts),
      overLetters: [...document.querySelectorAll('.previously .pv-day b')].some((b) => hit(seal, box(b))), overBars: [...document.querySelectorAll('.previously .pv-track')].some((b) => hit(seal, box(b))),
      overOpen: hit(seal, box(document.querySelector('.previously .pv-open'))), inLine: seal.top >= line.top - 2 && seal.bottom <= line.bottom + 2,
      lineText: document.querySelector('.previously .pv-line').textContent };
  });
  check(/Legs microdose/.test(m.text) && m.rows >= 2 && m.spread <= 1 && m.left > m.embRight, 'a long Now title hangs under its first word on every line: ' + JSON.stringify({ rows: m.rows, spread: m.spread }));
  check(!m.overLetters && !m.overBars && !m.overOpen && m.inLine, 'the seal stamps its own line, clear of the day letters, the bars and the way in: ' + JSON.stringify(m));
  check(/^\d of \d runs · \S/.test(m.lineText), 'the line keeps its words and their spaces: ' + m.lineText);
  /* the timeline's 40px rings reach 44 */
  const ring = await t.page.evaluate(() => { const n = document.querySelector('.tl-card .tick'); n.scrollIntoView({ block: 'center' });
    const r = n.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, at = (dx, dy) => document.elementFromPoint(cx + dx, cy + dy) === n;
    return { w: Math.round(r.width), up: at(0, -21), down: at(0, 21), left: at(-21, 0) }; });
  check(ring.w === 40 && ring.up && ring.down && ring.left, 'a card’s tick is a 40px ring with a 44px target: ' + JSON.stringify(ring));
  noErrors(t, 'batch 2, Monday');
  await t.ctx.close();
  /* the MP readback: figures, verdict, next step */
  const mp = { 'runlog-2026-11-08': { sec: 10084, hr: 154, km: 28, mpKm: 10, mpPaceSec: 312, mpHr: 160, cls: 'long' } };
  t = await open('2026-11-08', '15:00', { ...SEED, ...mp });
  const rb = await t.page.evaluate(() => { const q = (s) => { const n = document.querySelector('.h-dc.mpx ' + s); return n ? n.textContent.replace(/\s+/g, ' ').trim() : null; };
    return { head: q('.mpx-h'), figs: q('.mpx-figs'), verdict: q('.mpx-v'), next: q('.mpx-next'), note: q('.mpx-note'), nextRows: (() => { const n = document.querySelector('.h-dc.mpx .mpx-next'); const a = n.children[0].getBoundingClientRect(), b = n.children[1].getBoundingClientRect(); return Math.abs(a.bottom - b.bottom) < 8; })() }; });
  check(/Marathon pace · 10 km\s*Z3/.test(rb.head) && /^5:12\/km 160 bpm/.test(rb.figs) && /top of Z3/.test(rb.verdict) && !/Rule 7/.test(rb.verdict) && /Rule 7/.test(rb.note),
    'the readback sets out its figures, its verdict and its standing note apart: ' + JSON.stringify(rb).slice(0, 200));
  check(/^Next MP run, Sun 15 Nov: 5:10–5:15\/km$/.test(rb.next) && rb.nextRows, 'and the next step on one line: ' + rb.next);
  noErrors(t, 'batch 2, readback');
  await t.ctx.close();
  /* what the half sets, as a table; the figures numbered */
  t = await open('2026-11-10', '12:00', SEED, 'ref');
  await t.page.evaluate(() => { document.getElementById('ref-paces').open = true; });
  const tb = await t.page.evaluate(() => [...document.querySelectorAll('.rc-anchors .rca-r')].map((r) => (r.classList.contains('is-target') ? '*' : '') + [...r.children].map((c) => c.textContent.trim()).join('|')));
  check(tb.length === 5 && tb[0] === '*under 1:35|sub-3:20|4:44' && tb[1] === '1:35–1:39|sub-3:30|4:55–4:58', 'the half’s anchors read as a table, the target’s row marked: ' + tb.join(' / '));
  check(!(await t.page.$('.rc-anchors .is-yours')) && /Race-day pacing is a gentle negative split/.test(await text(t.page, '#ref-paces')) && !/under 1:35 → sub-3:20/.test(await text(t.page, '#ref-paces')),
    'the caveat stays as prose and the run-on sentence is gone; no row is yours before the half');
  await t.page.evaluate(() => { const f = document.querySelector('.week-hours'); let d = f; while (d) { if (d.tagName === 'DETAILS') d.open = true; d = d.parentElement; } });
  check((await text(t.page, '.week-hours .wh-head .fig')) === 'Fig. XX', 'the week’s hours are Fig. XX in week 20: ' + await text(t.page, '.week-hours .wh-head .fig'));
  noErrors(t, 'batch 2, Reference');
  await t.ctx.close();
  t = await open('2026-12-20', '12:00', { ...SEED, recal: '1:37:20' }, 'ref');
  await t.page.evaluate(() => { document.getElementById('ref-paces').open = true; });
  check(/1:35–1:39/.test(await text(t.page, '.rc-anchors .is-yours')) && /your half/.test(await text(t.page, '.rc-anchors .is-yours')), 'once the half is run its row is marked as yours');
  await t.ctx.close();
  t = await open('2026-11-10', '12:00', SEED);
  await t.page.click('[data-nav="more"]'); await t.page.click('.sheet-item[data-nav="kal"]'); await t.page.waitForTimeout(300);
  check((await text(t.page, '.kl-cap .fig')) === 'Fig. XI', 'November’s Kalendar is Fig. XI: ' + await text(t.page, '.kl-cap .fig'));
  await t.ctx.close();
}

/* v5.22: a session by reps is read back rep by rep from its imported
   track, the next session of its kind carries the last one on its card, and
   a race is given its equivalents. Invented figures; fixture zones 50/190
   (Z4 162–176). */
async function repsReadback() {
  console.log('· the reps read back · the last session on the next card · race equivalents');
  const stream = (reps) => Object.assign({ source: 'Strava', hrSeconds: [], coveredSec: 3300, sec: 3300, decPct: null, splitSec: 12, halves: [] }, reps ? { reps } : {});
  const two = { n: 2, sec: 900, list: [{ at: 600, km: 3.488, km1: 1.75, hr1: 172, hr2: 180 }, { at: 1680, km: 3.346, km1: 1.68, hr1: 174, hr2: 181 }] };
  const tempo = (reps, more) => ({ 'runlog-2026-11-11': Object.assign({ sec: 3300, hr: 158, km: 10, cls: 'quality', temp: 8, stream: stream(reps) }, more || {}) });
  const block = async (t) => t.page.evaluate(() => { const b = [...document.querySelectorAll('.runlogger .h-dc.mpx')].find((x) => /Threshold|Marathon pace ·.*min/.test(x.querySelector('.mpx-h').textContent));
    return b ? { head: b.querySelector('.mpx-h').textContent.replace(/\s+/g, ' ').trim(), cols: [...b.querySelectorAll('.mpx-rh span')].map((x) => x.textContent), rows: [...b.querySelectorAll('.mpx-rr')].map((r) => [...r.children].map((x) => x.textContent.trim()).join(' ')),
      said: b.querySelector('.mpx-v').textContent, next: (b.querySelector('.mpx-next') || {}).textContent || '', note: b.querySelector('.mpx-note').textContent, cls: b.className } : null; });
  /* Wed 11 Nov, "Tempo 2×15 min", logged from a track */
  let t = await open('2026-11-11', '19:10', Object.assign({}, SEED, tempo(two)));
  let b = await block(t);
  check(b && /^Threshold · 2 × 15 min Z5$/.test(b.head), 'the readback is headed by the session and the zone the reps settled in: ' + (b && b.head));
  check(b && b.cols.join('|') === 'Rep|Pace|HR, 2nd half' && b.rows.length === 2 && /^I 4:18\/km 180 bpm$/.test(b.rows[0]) && /^II 4:29\/km 181 bpm$/.test(b.rows[1]), 'each rep on its own ruled row: ' + JSON.stringify(b && b.rows));
  check(b && /Settled above Z4/.test(b.said) && /under 176 bpm/.test(b.said) && /fell 11 s\/km/.test(b.said) && /first rep was too fast/.test(b.said), 'it says where the reps settled and that the pace fell: ' + (b && b.said));
  check(b && /Open the next one at\s*4:29\/km/.test(b.next) && /fastest 2 × 15 min/.test(b.note) && /\bpoor\b/.test(b.cls), 'the next step is the pace the last rep held: ' + (b && b.next));
  check(!(await t.page.$('.runlogger .rep-hint')), 'a run with its reps read is not asked to import again');
  check(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the readback does not widen the page');
  noErrors(t, 'reps, logged');
  await t.ctx.close();
  /* even reps in Z4: nothing to change */
  const even = { n: 2, sec: 900, list: [{ at: 600, km: 3.435, km1: 1.72, hr1: 164, hr2: 170 }, { at: 1680, km: 3.41, km1: 1.7, hr1: 166, hr2: 172 }] };
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, tempo(even)));
  b = await block(t);
  check(b && /Z4$/.test(b.head) && /Settled in Z4/.test(b.said) && /Even reps/.test(b.said) && b.next === '' && /\bgood\b/.test(b.cls), 'even reps in Z4 are told so, with nothing to change: ' + (b && b.said));
  await t.ctx.close();
  /* imported before the reps were read: one quiet line; found nothing: said; logged by hand with no Strava: silence */
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, tempo(null)));
  check(!(await block(t)) && /Import this run’s track again/.test(await text(t.page, '.runlogger .rep-hint')), 'an older import is asked for once more, quietly: ' + await text(t.page, '.runlogger .rep-hint'));
  await t.ctx.close();
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, tempo({ n: 2, sec: 900, list: [] })));
  check(!(await block(t)) && /2 × 15 min could not be told apart/.test(await text(t.page, '.runlogger .rep-hint')), 'reps that were looked for and not found are said, not invented: ' + await text(t.page, '.runlogger .rep-hint'));
  await t.ctx.close();
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, { 'runlog-2026-11-11': { sec: 3300, hr: 158, km: 10, cls: 'quality' } }));
  check(!(await block(t)) && !(await t.page.$('.runlogger .rep-hint')), 'a run logged by hand, with no Strava on the phone, is asked for nothing');
  await t.ctx.close();
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, tempo(two, { cls: 'easy' })));
  check(!(await block(t)) && !(await t.page.$('.runlogger .rep-hint')), 'a session re-classed as easy has no reps to read');
  await t.ctx.close();
  /* the next threshold session carries it until it is run */
  t = await open('2026-11-25', '12:10', Object.assign({}, SEED, tempo(two)));
  const last = await text(t.page, '.hero .h-last');
  check(/^LAST TIME · 11 NOV/.test(last.trim()) && /4:18 → 4:29\/km · 2 × 15 min · settled 181 bpm/.test(last), 'the next tempo’s card carries the last one: ' + last);
  check(/Hold the reps under 176 bpm this time · Open at 4:29\/km: the first rep was too fast/.test(last), 'as an instruction, not the reasoning: ' + last);
  check(await t.page.evaluate(() => { const c = document.querySelector('.hero .h-last'), k = document.querySelector('.hero .h-km'); return c.getBoundingClientRect().top > k.getBoundingClientRect().bottom; }), 'under the distance, with the card’s other figures');
  noErrors(t, 'reps, next card');
  await t.ctx.close();
  t = await open('2026-11-25', '19:30', Object.assign({}, SEED, tempo(two), { 'runlog-2026-11-25': { sec: 3000, hr: 160, km: 9, cls: 'quality' } }));
  check(!(await t.page.$('.hero .h-last')), 'once the session is logged the card stops quoting the last one');
  await t.ctx.close();
  t = await open('2026-11-12', '12:10', Object.assign({}, SEED, tempo(two)));
  check(!(await t.page.$('.hero .h-last')), 'an easy day carries no last session');
  await t.ctx.close();
  /* a race: its equivalents, the half placed on the plan's table, never a marathon */
  const race = { 'runlog-2026-11-21': { sec: 1186, hr: 178, km: 5, cls: 'race', temp: 7 } };
  const equiv = async (t) => t.page.evaluate(() => { const b = [...document.querySelectorAll('.runlogger .h-dc.mpx')].find((x) => /Equivalent times/.test(x.querySelector('.mpx-h').textContent));
    return b ? { head: b.querySelector('.mpx-h').textContent.replace(/\s+/g, ' ').trim(), rows: [...b.querySelectorAll('.mpx-rr')].map((r) => [...r.children].map((x) => x.textContent.trim()).join(' ')), said: (b.querySelector('.mpx-v') || {}).textContent || '', note: b.querySelector('.mpx-note').textContent } : null; });
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, race));
  let q = await equiv(t);
  check(q && /Equivalent times 5 km · 19:46/.test(q.head) && q.rows.length === 4 && /^Mile 5:57 /.test(q.rows[0]) && /^10 km 41:13 4:07\/km$/.test(q.rows[2]) && /^Half 1:30:56 4:19\/km$/.test(q.rows[3]), 'a 5 km time trial is given its equivalents: ' + JSON.stringify(q && q.rows));
  check(q && q.rows.map((r) => r.split(' ')[0]).join() === 'Mile,2,10,Half' && /marathon is not on this list/.test(q.note), 'the marathon is never on the list');
  check(q && /1:30:56 half sets sub.3:20/.test(q.said) && /tune-up half is what confirms it \(rule 7\)/.test(q.said), 'its half is placed on the plan’s table, for the tune-up to confirm: ' + (q && q.said));
  check(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the equivalents do not widen the page');
  noErrors(t, 'race equivalents');
  await t.ctx.close();
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, { 'runlog-2026-11-21': Object.assign({}, race['runlog-2026-11-21'], { x: true }) }));
  check(!(await equiv(t)), 'a race left out of trends is given no equivalents');
  await t.ctx.close();
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, { 'runlog-2026-11-21': { sec: 1186, hr: 178, cls: 'race' } }));
  check(!(await equiv(t)), 'a distance taken from the plan establishes nothing');
  await t.ctx.close();
  t = await open('2026-11-12', '19:30', Object.assign({}, SEED, { 'runlog-2026-11-12': { sec: 3060, hr: 146, km: 8, cls: 'easy' } }));
  check(!(await equiv(t)), 'an easy run is not a performance (rule 1)');
  await t.ctx.close();
  /* once the tune-up is run, the half itself speaks: no "would set" line */
  t = await open('2026-12-19', '12:10', Object.assign({}, SEED, { recal: '1:33:10', 'runlog-2026-12-19': { sec: 1180, hr: 178, km: 5, cls: 'race' } }));
  q = await equiv(t);
  check(q && q.rows.length === 4 && q.said === '', 'after the tune-up half the equivalents stop pointing at it');
  await t.ctx.close();
  /* at the narrowest width the app holds, the ledger wraps and nothing scrolls sideways */
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, tempo(two)));
  await t.page.setViewportSize({ width: 260, height: 640 }); await t.page.waitForTimeout(200);
  check(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'at 260px the readback still fits');
  await t.ctx.close();
  /* end to end: a tempo imported from (a fake) Strava keeps its reps and reads them back */
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST' };
  const tt = [0], dd = [0], hh = [120];
  let c = 0, m = 0;
  for (const [sec, pace, h0, h1] of [[600, 360, 120, 140], [900, 260, 140, 181], [180, 420, 178, 150], [900, 270, 150, 182], [480, 370, 177, 145]]) for (let i = 1; i <= sec; i++) { c++; m += 1000 / pace; tt.push(c); dd.push(Math.round(m * 10) / 10); hh.push(Math.round(h0 + (h1 - h0) * Math.min(1, i / 120))); }
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, { strava: { id: '12345', secret: 'a1'.repeat(20), access: 'acc', refresh: 'ref', expires: 4102444800, scope: 'read,activity:read_all', since: '2026-10-01' } }));
  await t.ctx.route('https://www.strava.com/**', (r) => { const u = new URL(r.request().url());
    const json = (body) => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (u.pathname === '/api/v3/athlete/activities') return json([{ id: 21, name: 'Tempo', sport_type: 'Run', start_date_local: '2026-11-11T17:12:00Z', distance: m, moving_time: c, has_heartrate: true, average_heartrate: 158 }]);
    if (/\/activities\/21\/streams$/.test(u.pathname)) return json({ time: { data: tt }, distance: { data: dd }, heartrate: { data: hh }, moving: { data: tt.map(() => true) } });
    return r.fulfill({ status: 404, headers: cors, body: '{}' }); });
  await t.page.click('.hero .h-log'); await t.page.click('.log-sv-go');
  await t.page.waitForFunction(() => /Imported from Strava/.test((document.querySelector('.runlogger .log-note') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  await t.page.click('.rl-save');
  const kept = await t.json('runlog-2026-11-11');
  check(kept && kept.stream && kept.stream.reps && kept.stream.reps.n === 2 && kept.stream.reps.list.length === 2 && Object.keys(kept.stream.reps.list[0]).sort().join() === 'at,hr1,hr2,km,km1',
    'an imported tempo keeps its two reps as a summary, never the trace: ' + JSON.stringify(kept && kept.stream && kept.stream.reps));
  await t.page.waitForSelector('.mo-back button', { timeout: 9000 }).catch(() => {});
  if (await t.page.$('.mo-back button')) { await t.page.click('.mo-back button'); await t.page.waitForTimeout(300); }
  b = await block(t);
  check(b && b.rows.length === 2 && /^I 4:20\/km 18\d bpm$/.test(b.rows[0]) && /^II 4:30\/km 18\d bpm$/.test(b.rows[1]) && /first rep was too fast/.test(b.said), 'and reads them back on the run: ' + JSON.stringify(b && b.rows));
  noErrors(t, 'reps, imported');
  await t.ctx.close();
}

/* v5.23: a long run whose MP is a block mid-run ("Long 30 — 12 @ MP") is
   imported with the block found in the track. Invented figures. */
async function mpBlockImport() {
  console.log('· an MP block mid-run is found on import');
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST' };
  const track = (parts) => { const tt = [0], dd = [0], hh = [120]; let c = 0, m = 0;
    for (const [km, pace, h] of parts) { const sec = km * pace; for (let i = 0; i < sec; i++) { c++; m += 1000 / pace; tt.push(c); dd.push(Math.round(m * 10) / 10); hh.push(h); } }
    return { c, m, streams: { time: { data: tt }, distance: { data: dd }, heartrate: { data: hh }, moving: { data: tt.map(() => true) } } }; };
  const connected = { strava: { id: '12345', secret: 'a1'.repeat(20), access: 'acc', refresh: 'ref', expires: 4102444800, scope: 'read,activity:read_all', since: '2026-10-01' } };
  const serve = async (t, run) => t.ctx.route('https://www.strava.com/**', (r) => { const u = new URL(r.request().url());
    const json = (body) => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (u.pathname === '/api/v3/athlete/activities') return json([{ id: 31, name: 'Long Run', sport_type: 'Run', start_date_local: '2026-11-15T08:31:00Z', distance: run.m, moving_time: run.c, has_heartrate: true, average_heartrate: 151 }]);
    if (/\/activities\/31\/streams$/.test(u.pathname)) return json(run.streams);
    return r.fulfill({ status: 404, headers: cors, body: '{}' }); });
  const importIt = async (t) => { await t.page.click('.hero .h-log'); await t.page.click('.log-sv-go');
    await t.page.waitForFunction(() => /Imported from Strava/.test((document.querySelector('.runlogger .log-note') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {}); };
  /* Sun 15 Nov, "Long 30 — 12 @ MP": 14 easy, 12 at 5:11 in Z3, 4 easy */
  let t = await open('2026-11-15', '12:30', Object.assign({}, SEED, connected));
  await serve(t, track([[14, 380, 145], [12, 311, 158], [4, 390, 150]]));
  await importIt(t);
  const note = await text(t.page, '.runlogger .log-note');
  check(/Marathon-pace segment · km 14–26 · 12 km · 5:11\/km · 158 bpm/.test(note), 'the import says where it found the block: ' + note);
  const mpv = await t.page.evaluate(() => ['mpKm', 'mpPaceSec', 'mpHr'].map((k) => document.querySelector('[data-log-field="' + k + '"]').value));
  check(mpv.join('|') === '12|5:11|158', 'and fills the segment’s distance, pace and heart rate: ' + mpv.join(' · '));
  check(/A track import finds the segment for you/.test(await text(t.page, '.runlogger')), 'the form says an import finds it');
  await t.page.click('.rl-save');
  const kept = await t.json('runlog-2026-11-15');
  check(kept && kept.mpKm === 12 && kept.mpPaceSec === 311 && kept.mpHr === 158 && !('mpFromKm' in kept), 'the log keeps the segment, as a hand entry would: ' + JSON.stringify(kept && { mpKm: kept.mpKm, mpPaceSec: kept.mpPaceSec, mpHr: kept.mpHr }));
  /* a first 30 km is also a new longest run: its earned card plays before the journey opens */
  await t.page.waitForSelector('.mo-back button', { timeout: 20000 }).catch(() => {});
  if (await t.page.$('.mo-back button')) { await t.page.click('.mo-back button'); await t.page.waitForTimeout(300); }
  else { await t.page.click('[data-nav="today"]').catch(() => {}); await t.page.waitForTimeout(300); }
  const back = await text(t.page, '.runlogger .h-dc.mp');
  check(/Marathon pace · 12 km/.test(back) && /Z3/.test(back) && /Next MP run, Sun 29 Nov/.test(back), 'and it is read back like any MP segment, with the next step: ' + back.slice(0, 200));
  noErrors(t, 'MP block, imported');
  await t.ctx.close();
  /* the same day run all easy: nothing is invented, the fields stay for the hand */
  t = await open('2026-11-15', '12:30', Object.assign({}, SEED, connected));
  await serve(t, track([[30, 378, 146]]));
  await importIt(t);
  const none = await text(t.page, '.runlogger .log-note');
  check(/12 km at marathon pace could not be told apart/.test(none) && !/Marathon-pace segment ·/.test(none), 'a run with no block in it is said so: ' + none.slice(-160));
  check(await t.page.$eval('[data-log-field="mpPaceSec"]', (i) => i.value) === '', 'and its MP fields are left empty');
  noErrors(t, 'MP block, absent');
  await t.ctx.close();
}

/* v5.23: a race's pacing from its kilometres; a small correction to the
   imported distance or time keeps the track's analysis. Invented figures. */
async function racePacing() {
  console.log('· a race’s pacing from its track · a small correction keeps the analysis');
  const stream = (kmSec) => ({ source: 'Strava', hrSeconds: [], coveredSec: 1190, sec: 1190, decPct: null, splitSec: 20, halves: [], kmSec });
  const tt = (kmSec, more) => ({ 'runlog-2026-11-21': Object.assign({ sec: 1190, hr: 178, km: 5.04, cls: 'race', temp: 7, stream: stream(kmSec) }, more || {}) });
  const pacing = async (t) => t.page.evaluate(() => { const b = [...document.querySelectorAll('.runlogger .h-dc.mpx')].find((x) => /^Pacing/.test(x.querySelector('.mpx-h').textContent.trim()));
    return b ? { head: b.querySelector('.mpx-h').textContent.replace(/\s+/g, ' ').trim(), rows: [...b.querySelectorAll('.mpx-rr')].map((r) => [...r.children].map((x) => x.textContent.trim()).join(' ')), said: b.querySelector('.mpx-v').textContent, note: b.querySelector('.mpx-note').textContent, cls: b.className } : null; });
  let t = await open('2026-11-21', '12:10', Object.assign({}, SEED, tt([229, 236, 238, 243, 244])));
  let p = await pacing(t);
  check(p && /^Pacing · 5 km Out fast$/.test(p.head) && p.rows.length === 5 && p.rows[0] === '1 3:49/km −9 s' && p.rows[2] === '3 3:58/km ±0 s' && p.rows[4] === '5 4:04/km +6 s', 'each kilometre against the run’s average: ' + JSON.stringify(p && p.rows));
  check(p && /Out 9 s\/km quicker than the run’s average/.test(p.said) && /start cost the finish/.test(p.said) && /\bpoor\b/.test(p.cls) && /against each other/.test(p.note), 'a fast start the finish paid for is said on the log: ' + (p && p.said));
  const order = await t.page.$$eval('.runlogger .h-dc.mpx .mpx-h span', (hs) => hs.map((h) => h.textContent.trim().split(' ·')[0]));
  check(order.join('|') === 'Pacing|Equivalent times', 'pacing first, then what the time is worth: ' + order.join(' | '));
  check(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the pacing block does not widen the page');
  noErrors(t, 'race pacing');
  await t.ctx.close();
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, tt([238, 237, 238, 236, 237])));
  p = await pacing(t);
  check(p && /Even$/.test(p.head) && /\bgood\b/.test(p.cls), 'an even race is told so');
  await t.ctx.close();
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, tt([229, 236, 238, 243, 244], { cls: 'easy' })));
  check(!(await pacing(t)), 'only a race is read for pacing');
  await t.ctx.close();
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, { 'runlog-2026-11-21': { sec: 1190, hr: 178, km: 5, cls: 'race' } }));
  check(!(await pacing(t)), 'a race logged by hand has no splits to read');
  await t.ctx.close();
  /* the GPS said 5.04 km; the track is 5.00 and the watch was stopped late */
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, tt([229, 236, 238, 243, 244])));
  await t.page.click('.runlogger .h-log');
  const setField = async (k, v) => { await t.page.fill('[data-log-field="' + k + '"]', v); await t.page.dispatchEvent('[data-log-field="' + k + '"]', 'change'); };
  await setField('km', '5');
  check(/small correction: the track’s analysis is kept/.test(await text(t.page, '.runlogger .log-note')), 'putting a GPS 5.04 km right to 5.00 keeps the analysis: ' + await text(t.page, '.runlogger .log-note'));
  await setField('sec', '19:46');
  await t.page.click('.rl-save'); await t.page.waitForTimeout(300);
  let kept = await t.json('runlog-2026-11-21');
  check(kept && kept.km === 5 && kept.sec === 1186 && kept.stream && kept.stream.kmSec.length === 5 && kept.stream.of && kept.stream.of.km === 5.04 && kept.stream.of.sec === 1190,
    'the corrected run keeps its splits, and what the track itself measured: ' + JSON.stringify(kept && { km: kept.km, sec: kept.sec, of: kept.stream && kept.stream.of }));
  check(!!(await pacing(t)), 'and the pacing is still read back');
  /* a second small step is measured against the track, not the last edit */
  await t.page.click('.runlogger .h-log');
  await setField('km', '4.9');
  check(/small correction/.test(await text(t.page, '.runlogger .log-note')), '4.90 is still within a few per cent of the track’s 5.04');
  await setField('km', '4.8');
  check(/Measurements edited/.test(await text(t.page, '.runlogger .log-note')), '4.80 is not: step by step never drifts past the track');
  await t.page.click('.rl-save'); await t.page.waitForTimeout(300);
  kept = await t.json('runlog-2026-11-21');
  check(kept && kept.km === 4.8 && kept.stream === null && !(await pacing(t)), 'a different distance is a different run: the analysis goes');
  noErrors(t, 'small corrections');
  await t.ctx.close();
  /* a changed heart rate always drops it: the trace is no longer trusted */
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, tt([229, 236, 238, 243, 244])));
  await t.page.click('.runlogger .h-log');
  await t.page.fill('[data-log-field="hr"]', '177'); await t.page.dispatchEvent('[data-log-field="hr"]', 'change');
  check(/Measurements edited/.test(await text(t.page, '.runlogger .log-note')), 'a corrected heart rate drops the track’s analysis, as before');
  await t.ctx.close();
}

/* v5.24: a run whose heart rate sat above the stored max is said on the
   log, with the way to the zones; the efficiency chart states the last
   three runs against the four weeks before. Fixture zones 50/190. */
async function maxAndRecent() {
  console.log('· a heart rate above the stored max · the recent efficiency reading');
  const run = (hrSeconds, more) => ({ 'runlog-2026-11-11': Object.assign({ sec: 3300, hr: 158, km: 10, cls: 'quality', stream: { source: 'Strava', hrSeconds, coveredSec: 3300, sec: 3300, decPct: null, splitSec: 12, halves: [], reps: { n: 2, sec: 900, list: [] } } }, more || {}) });
  let t = await open('2026-11-11', '19:10', Object.assign({}, SEED, run([[150, 3000], [185, 270], [192, 20], [194, 10]])));
  const said = await text(t.page, '.runlogger .max-seen');
  check(/spent 10 s at 194 bpm or above, and your stored max is 190/.test(said) && /counting footsteps/.test(said), 'a run above the stored max says what it held, and the caveat: ' + said);
  check((await t.json('hr')).max === 190, 'the max itself is left alone');
  await t.page.click('.runlogger .h-maxseen'); await t.page.waitForTimeout(300);
  check(await t.page.evaluate(() => { const z = document.getElementById('ref-zones'); return !!z && z.open; }), 'its button opens the heart-rate zones on Reference');
  noErrors(t, 'max seen');
  await t.ctx.close();
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, run([[150, 3000], [185, 290], [192, 6]])));
  check(!(await t.page.$('.runlogger .max-seen')), 'six seconds over is a spike: nothing is said');
  await t.ctx.close();
  t = await open('2026-11-11', '19:10', Object.assign({}, SEED, run([[150, 3000], [185, 270], [194, 30]], { x: true })));
  check(!(await t.page.$('.runlogger .max-seen')), 'nor on a run left out of trends');
  await t.ctx.close();
  /* six easy runs: three in late October, three in November a little less efficient */
  const easy = { 'runlog-2026-10-20': { sec: 2520, hr: 145, km: 7 }, 'runlog-2026-10-22': { sec: 1800, hr: 145, km: 5 }, 'runlog-2026-10-27': { sec: 2520, hr: 145, km: 7 },
    'runlog-2026-11-03': { sec: 2640, hr: 146, km: 7 }, 'runlog-2026-11-05': { sec: 1890, hr: 146, km: 5 }, 'runlog-2026-11-10': { sec: 3020, hr: 146, km: 8 } };
  t = await open('2026-11-11', '12:10', { hr: SEED.hr, ...easy }, 'ref');
  await t.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  const recent = await text(t.page, '.ef-chart.ef-easy .ef-recent');
  check(/^Last 3 runs: [−-]\d+\.\d% against the 3 in the four weeks before them\.$/.test(recent.trim()), 'the easy chart states the last three against the four weeks before: ' + recent);
  check(/[−-]5\.\d%/.test(recent), 'by the medians of the two sets: ' + recent);
  noErrors(t, 'recent efficiency');
  await t.ctx.close();
  t = await open('2026-11-11', '12:10', SEED, 'ref');
  await t.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  check(!(await t.page.$('.ef-recent')), 'with nothing in the four weeks before, the line is not drawn');
  await t.ctx.close();
}

/* v5.25: the tune-up half's log offers its time as the result that sets
   race pace; a race imported from Strava is asked about its clock and its
   course. Invented figures. */
async function raceLoop() {
  console.log('· the tune-up log sets race pace · a race import asks about the clock');
  const half = (sec, more) => ({ 'runlog-2026-12-13': Object.assign({ sec, hr: 172, km: 21.1, cls: 'race' }, more || {}) });
  /* Sun 13 Dec, the half logged, nothing in the recalibrator */
  let t = await open('2026-12-13', '12:30', Object.assign({}, SEED, half(5590)));
  check(/This is the tune-up half: its time sets race pace \(rule 7\)/.test(await text(t.page, '.runlogger .tune-up')), 'the tune-up’s log says what its time does: ' + await text(t.page, '.runlogger .tune-up'));
  check(/^Set 1:33:10 as the tune-up result/.test((await text(t.page, '.runlogger .h-tuneup')).trim()) && !(await t.ls('recal')), 'and offers it; nothing is set until the tap');
  await t.page.click('.runlogger .h-tuneup'); await t.page.waitForTimeout(300);
  check(await t.ls('recal') === '1:33:10', 'one tap sets the result: ' + await t.ls('recal'));
  const done = await text(t.page, '.runlogger .tune-up');
  check(/Tune-up result 1:33:10: sub.3:20 · race 4:44\/km\. Change it on Reference/.test(done) && !(await t.page.$('.runlogger .h-tuneup')), 'the log then says what it set: ' + done);
  await t.page.click('[data-nav="more"]'); await t.page.click('[data-nav="ref"]'); await t.page.waitForTimeout(300);
  check(/Your 1:33:10 half set it/.test(await text(t.page, '.race-card .rc-set')), 'and race day reads it (rule 7): ' + await text(t.page, '.race-card .rc-set'));
  noErrors(t, 'tune-up result');
  await t.ctx.close();
  /* a time tried in the recalibrator beforehand is not the result */
  t = await open('2026-12-13', '12:30', Object.assign({}, SEED, half(5840), { recal: '1:34:00' }));
  const diff = await text(t.page, '.runlogger .tune-up');
  check(/The saved tune-up result is 1:34:00; this log reads 1:37:20/.test(diff) && /^Use 1:37:20 instead/.test((await text(t.page, '.runlogger .h-tuneup')).trim()), 'a different saved time is shown beside the log’s: ' + diff);
  await t.page.click('.runlogger .h-tuneup'); await t.page.waitForTimeout(300);
  check(await t.ls('recal') === '1:37:20' && /sub.3:30/.test(await text(t.page, '.runlogger .tune-up')), 'using the log’s time re-reads the target: ' + await text(t.page, '.runlogger .tune-up'));
  await t.ctx.close();
  /* not the half's distance, left out of trends, or another day: no offer */
  t = await open('2026-12-13', '12:30', Object.assign({}, SEED, half(5590, { km: 18 })));
  check(!(await t.page.$('.runlogger .tune-up')), 'a run cut short is not offered as a half');
  await t.ctx.close();
  t = await open('2026-12-13', '12:30', Object.assign({}, SEED, half(5590, { x: true })));
  check(!(await t.page.$('.runlogger .tune-up')), 'nor one left out of trends');
  await t.ctx.close();
  t = await open('2026-09-20', '12:30', Object.assign({}, SEED, { 'runlog-2026-09-20': { sec: 7700, hr: 150, km: 21.1 } }));
  check(!(await t.page.$('.runlogger .tune-up')), 'a 21 km long run on another day is not the tune-up');
  await t.ctx.close();
  /* the time trial comes in from Strava with a stop in it, measured long */
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST' };
  const connected = { strava: { id: '12345', secret: 'a1'.repeat(20), access: 'acc', refresh: 'ref', expires: 4102444800, scope: 'read,activity:read_all', since: '2026-10-01' } };
  const serve = (t, act) => t.ctx.route('https://www.strava.com/**', (r) => { const u = new URL(r.request().url());
    const json = (body) => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (u.pathname === '/api/v3/athlete/activities') return json([act]);
    if (/\/streams$/.test(u.pathname)) { const n = act.moving_time, tt = [], dd = [], hh = []; for (let i = 0; i <= n; i++) { tt.push(i); dd.push(Math.round(act.distance * i / n * 10) / 10); hh.push(176); }
      return json({ time: { data: tt }, distance: { data: dd }, heartrate: { data: hh }, moving: { data: tt.map(() => true) } }); }
    return r.fulfill({ status: 404, headers: cors, body: '{}' }); });
  const importIt = async (t) => { await t.page.click('.hero .h-log'); await t.page.click('.log-sv-go');
    await t.page.waitForFunction(() => /Imported from Strava/.test((document.querySelector('.runlogger .log-note') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {}); };
  t = await open('2026-11-21', '12:10', Object.assign({}, SEED, connected));
  await serve(t, { id: 41, name: 'Track TT', sport_type: 'Run', start_date_local: '2026-11-21T09:31:00Z', distance: 5060, moving_time: 1190, elapsed_time: 1236, has_heartrate: true, average_heartrate: 176 });
  await importIt(t);
  let note = await text(t.page, '.runlogger .log-note');
  check(/moving time is 19:50 and its elapsed time 20:36: a race is timed by the clock/.test(note), 'a race with a stop in it is asked which clock is its own: ' + note);
  check(/watch measured 5\.06 km against the plan’s 5: on a measured course, put the distance right/.test(note), 'and a distance a little off the plan’s is pointed out: ' + note);
  noErrors(t, 'race import');
  await t.ctx.close();
  /* an easy day's stop at a crossing is nobody's business */
  t = await open('2026-11-17', '19:30', Object.assign({}, SEED, connected));
  await serve(t, { id: 42, name: 'Easy', sport_type: 'Run', start_date_local: '2026-11-17T17:12:00Z', distance: 7040, moving_time: 2760, elapsed_time: 2850, has_heartrate: true, average_heartrate: 146 });
  await importIt(t);
  note = await text(t.page, '.runlogger .log-note');
  check(/Imported from Strava/.test(note) && !/timed by the clock/.test(note) && !/measured course/.test(note), 'an easy run is asked neither: ' + note);
  await t.ctx.close();
}

async function strength() {
  console.log('· the Strength journey and per-session weights');
  const lateral = [];
  for (let i = 0; i < 25; i++) lateral.push({ d: new Date(Date.UTC(2026, 6, 1 + i * 3)).toISOString().slice(0, 10), kg: 6 + Math.floor(i / 5) });
  const seed = Object.assign({}, SEED, {
    'done-2026-09-14': { 't1630-gym': true }, 'done-2026-09-16': { 't1930-gym': true }, 'done-2026-09-19': { 't1000-gym': true }, 'done-2026-09-21': { 't1630-gym': true },
    'wt-chest-supported-row': [{ d: '2026-09-14', kg: 50 }, { d: '2026-09-19', kg: 40 }, { d: '2026-09-21', kg: 52.5 }],
    'wt-bench-press': [{ d: '2026-07-07', kg: 60 }, { d: '2026-09-16', kg: 70 }],
    'wt-lateral-raises': lateral,
  });
  let t = await open('2026-09-26', '12:00', seed);
  /* Saturday's light upper: the row opens on Saturday's 40, not Monday's 52.5 */
  await t.page.click('.tl-card:has-text("Light upper") .session-plan summary');
  check(/^40\s*kg$/.test(await text(t.page, '.tl-card:has-text("Light upper") .xw[data-ex="wt-chest-supported-row"]')), 'Saturday’s row opens on Saturday’s weight, not Monday’s heavier one');
  await t.page.click('.tl-card:has-text("Light upper") .xw[data-ex="wt-chest-supported-row"]');
  await t.page.fill('.xw-in', '42.5'); await t.page.press('.xw-in', 'Enter');
  const row = await t.json('wt-chest-supported-row');
  check(row.length === 4 && row.some((e) => e.d === '2026-09-26' && e.kg === 42.5 && e.s === 5) && row.some((e) => e.d === '2026-09-21' && e.kg === 52.5), 'a Saturday save is stored for Saturday and Monday’s history is untouched');
  check(await t.page.evaluate((h) => window.DayBuilder.lastLift(h, 0).kg, row) === 52.5, 'Monday still opens on Monday’s weight');
  await t.page.click('.tl-card:has-text("Light upper") .xw[data-ex="wt-lateral-raises"]');
  await t.page.fill('.xw-in', '9'); await t.page.press('.xw-in', 'Enter');
  check((await t.json('wt-lateral-raises')).length === 26, 'nothing is trimmed: 25 entries and a save make 26 (the old cap kept 20)');
  noErrors(t, 'per-session weights');
  await t.ctx.close();

  /* the journey: continuous from 12 Oct (v5.17), a ring a week */
  const jseed = Object.assign({}, SEED, {
    'done-2026-09-14': { 't1630-gym': true },                                   // before the start: never drawn
    'done-2026-10-12': { 't1630-gym': true }, 'done-2026-10-14': { 't1930-gym': true }, 'done-2026-10-17': { 't1000-gym': true }, 'done-2026-10-19': { 't1630-gym': true },
    'wt-chest-supported-row': [{ d: '2026-10-12', kg: 50 }, { d: '2026-10-17', kg: 40 }, { d: '2026-10-19', kg: 52.5 }],
    'wt-bench-press': [{ d: '2026-09-16', kg: 70 }, { d: '2026-10-14', kg: 72.5 }],
  });
  t = await open('2026-10-24', '12:00', jseed, 'plan');
  check(await text(t.page, '.jr-switch [aria-selected="true"]') === 'Running' && !!(await t.page.$('.sky')), 'the journey opens on Running with its firmament');
  await t.page.click('[data-journey-tab="strength"]');
  await t.page.waitForTimeout(150);
  const v = await t.page.evaluate(() => {
    const q = (s) => document.querySelector(s), ring = (i) => q('.rg-r[style*="--w:' + i + '"] .rg-early');
    const grp = (day) => [...document.querySelectorAll('.lf-group')].find((g) => g.querySelector('h3 span').textContent === day);
    const kg = (g, ex) => { const r = [...g.querySelectorAll('.lf-row')].find((x) => x.querySelector('.lf-n').firstChild.textContent === ex); return r ? r.querySelector('.lf-kg').firstChild.textContent : null; };
    return { strength: !!q('.training-journey.strength'), sky: !!q('.sky'), column: !!q('.cl-d, .cl-fig'), rings: document.querySelectorAll('.rg-r').length,
      r0: ring(0) && ring(0).getAttribute('class'), r1: ring(1) && ring(1).getAttribute('class'), now: q('.rg-cl.now') && q('.rg-cl.now').textContent,
      banked: q('.journey-totals b').textContent, h1: q('.training-journey.strength h1').innerText.replace(/\s+/g, ' '),
      mon: kg(grp('MONDAY'), 'Chest-supported row'), sat: kg(grp('SATURDAY'), 'Chest-supported row'), bench: kg(grp('WEDNESDAY'), 'Bench press'),
      quote: !!q('.stj-q'), kicker: q('.stj-k') ? q('.stj-k').textContent : '', note: q('.rg-note') ? q('.rg-note').textContent : '', focused: document.activeElement && document.activeElement.dataset.journeyTab };
  });
  check(v.strength && !v.sky && !v.column && v.rings === 2 && v.h1 === 'Grown one ring at a time.', 'Strength is the rings of the oak, not the column: two rings since 12 Oct, nothing ahead: ' + JSON.stringify([v.rings, v.h1]));
  check(/\bs3\b/.test(v.r0) && /\bs1\b/.test(v.r1) && v.banked === '4' && v.now === 'THIS WEEK', 'the first week every session (wide), the second one (narrow), this week the living edge; four banked: ' + JSON.stringify([v.r0, v.r1, v.banked]));
  check(v.mon === '52.5' && v.sat === '40' && v.bench === '72.5', 'the ledger keeps Monday’s and Saturday’s row apart and starts bench on 12 Oct: ' + JSON.stringify([v.mon, v.sat, v.bench]));
  check(!v.quote && /^Since 12 Oct$/.test(v.kicker) && /since 12 Oct/.test(v.note), 'the test and the figure count from 12 Oct: ' + v.kicker);
  check(v.focused === 'strength', 'the chosen tab keeps the focus after the switch');
  await t.page.click('.rg-play');
  await t.page.waitForTimeout(300);
  check(await t.page.evaluate(() => document.querySelector('.rg-fig').classList.contains('replay') && /^Week of \d+ \w+ · \d+ sessions$/.test(document.querySelector('.rg-capt').textContent)), 'Replay grows the rings again, counting the sessions by week');
  await t.page.press('[data-journey-tab="strength"]', 'ArrowLeft');
  await t.page.waitForTimeout(150);
  check(await text(t.page, '.jr-switch [aria-selected="true"]') === 'Running' && !!(await t.page.$('.sky')), 'the arrow keys move between the tabs');
  await t.page.click('[data-journey-tab="strength"]');
  for (const w of [320, 260]) {
    await t.page.setViewportSize({ width: w, height: 700 });
    await t.page.waitForTimeout(120);
    check(await t.page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth), 'Strength never scrolls sideways at ' + w + 'px');
  }
  noErrors(t, 'strength journey');
  await t.ctx.close();
  /* the first morning: a seed of a slice, and the line that says how it grows */
  t = await open('2026-10-12', '09:00', SEED, 'plan');
  await t.page.click('[data-journey-tab="strength"]');
  await t.page.waitForTimeout(150);
  check(await t.page.evaluate(() => document.querySelectorAll('.rg-r').length === 1 && !document.querySelector('.rg-play') && /first session lays the first ring/.test(document.querySelector('.journey-story').textContent)),
    'on the first day: one ring growing, no Replay, the story says how it starts');
  noErrors(t, 'strength journey (first day)');
  await t.ctx.close();
}

/* v5.18: the banked moment. A run's first log and a gym session's tick
   open the journey and play once (a shooting star; the ring's new wood);
   a pill goes back. Since v5.18.1 the press is the transfer — Today held
   still and the journey opening through it from the button, no beat, no
   scroll — then the figure fills the screen under a Latin phrase written
   in, plays, and pans back into its place. Nothing for an edit, an untick,
   a re-tick, a reading tick, or a session before the strength start; a tap
   lands it and pans back; reduced motion arrives without any of it. */
async function moments() {
  console.log('· the banked moment: a star, a ring');
  const view = (t) => t.page.evaluate(() => ({ plan: !!document.querySelector('#view .training-journey'), tab: (document.querySelector('.jr-switch [aria-selected="true"]') || {}).textContent || '',
    today: !!document.querySelector('#view .hero, #view .tl'), pill: (document.querySelector('.mo-back .mo-what') || {}).textContent || '',
    curtain: !!document.querySelector('.mo-curtain'), stage: !!document.querySelector('.mo-stage') }));
  const logRun = async (t) => {
    await t.page.click('.runlogger .h-log');
    const fill = async (k, v) => { await t.page.fill('[data-log-field="' + k + '"]', v); await t.page.dispatchEvent('[data-log-field="' + k + '"]', 'change'); };
    await fill('km', '7'); await fill('sec', '45:30'); await fill('hr', '143');
    await t.page.click('.rl-save');
  };
  let t = await open('2026-10-13', '18:30', SEED);
  await logRun(t);
  await t.page.waitForTimeout(120);
  let v = await view(t);
  check(v.plan && v.curtain && v.tab === 'Running' && await t.page.evaluate(() => !!document.querySelector('.mo-iris-ring.run') && /circle\(/.test(document.getElementById('view').style.clipPath)),
    'the press is the transfer: the journey opens through Today from the button at once: ' + JSON.stringify(v));
  check(await t.page.evaluate(() => { const c = document.querySelector('.mo-curtain .view'); return !!c && !c.id && !!c.querySelector('.rl-save'); }), 'Today is held as it stood at the press, the form and its Save still there');
  await t.page.waitForSelector('.mo-stage', { timeout: 2500 });
  await t.page.waitForTimeout(150);
  check(await t.page.evaluate(() => !document.querySelector('.mo-curtain') && !document.querySelector('.mo-iris-ring') && !document.getElementById('view').style.clipPath &&
    document.querySelector('#view .sky svg').classList.contains('mo-zoom')), 'the iris gone, the sky itself lifts and fills the screen');
  check(await t.page.evaluate(() => { const s = document.querySelector('.sky .sk-star[data-iso="2026-10-13"]'); return !!s && s.hasAttribute('data-hold') && getComputedStyle(s).visibility === 'hidden'; }), 'the day’s star waits unseen');
  await t.page.waitForSelector('.mo-latin.on', { timeout: 1500 });
  check(await t.page.evaluate(() => { const L = document.querySelector('.mo-latin'), en = L.querySelector('i').textContent; return L.querySelectorAll('.sc-s').length > 20 && L.querySelectorAll('.sc-s.rub').length > 0 && PLAN.hours.banked.run.some((x) => x[1] === en); }),
    'the Latin is written in stroke by stroke over the top, its initial red, its English under it');
  await t.page.waitForSelector('.mo-meteor', { timeout: 2500 });
  check(await t.page.evaluate(() => { const r = document.querySelector('#view .sky svg').getBoundingClientRect(); return r.height > window.innerHeight * 0.6 && r.left <= 0.5 && r.right >= window.innerWidth - 0.5; }), 'it fills the screen edge to edge');
  await t.page.waitForSelector('.mo-flare', { timeout: 2500 });
  check(await t.page.evaluate(() => { const f = document.querySelector('.mo-flare').getBBox(), s = document.querySelector('.sky .sk-star[data-iso="2026-10-13"]');
    return Math.abs(f.x + f.width / 2 - +s.getAttribute('cx')) < 0.5 && Math.abs(f.y + f.height / 2 - +s.getAttribute('cy')) < 0.5 && s.classList.contains('mo-landed') && getComputedStyle(s).visibility === 'visible'; }),
    'it lands: the flare bursts from the star itself and the star is lit');
  await t.page.waitForSelector('.mo-say.on', { timeout: 1500 });
  check(/^\+7\s*km$/.test(await text(t.page, '.mo-say b')) && /BANKED/.test(await text(t.page, '.mo-k')), 'the caption says what was banked, large: ' + await text(t.page, '.mo-say b'));
  await t.page.waitForSelector('.mo-back', { timeout: 5000 });
  v = await view(t);
  check(v.plan && !v.stage && v.pill === 'Easy run · 7 km banked' && await t.page.evaluate(() => !document.querySelector('.mo-zoom') && !document.querySelector('.mo-latin') && !document.querySelector('.mo-say')),
    'then it pans back into its place on the page, the way back offered: ' + JSON.stringify(v));
  check(/^Tue 13 Oct · \+7 km · banked$/.test(await text(t.page, '.sk-capt')), 'the figure’s caption keeps the record a while');
  await t.page.click('.mo-back button');
  await t.page.waitForTimeout(200);
  v = await view(t);
  check(v.today && !v.plan && !v.pill && /13 Oct|Tuesday/.test(await text(t.page, '.day-nav h1')), 'Back to Today returns to the day it came from, the pill gone');
  /* an edit is not a new star */
  await t.page.click('.runlogger .h-log');
  await t.page.fill('[data-log-field="hr"]', '144'); await t.page.dispatchEvent('[data-log-field="hr"]', 'change');
  await t.page.click('.rl-save');
  await t.page.waitForTimeout(600);
  v = await view(t);
  check(v.today && !v.curtain, 'editing a saved run stays on Today');
  noErrors(t, 'run moment');
  await t.ctx.close();

  t = await open('2026-10-14', '20:30', SEED);
  await t.page.click('.tl-card:has-text("Push") .tick');
  await t.page.waitForTimeout(120);
  v = await view(t);
  check(v.plan && v.tab === 'Strength' && v.curtain && await t.page.evaluate(() => document.querySelectorAll('.mo-iris-ring.gym i').length === 3), 'a gym tick opens Strength through Today at once, three growth rings at the edge');
  check(await t.page.evaluate(() => !!document.querySelector('.rg-slice.pre')), 'the slice arrives as it was before the session');
  await t.page.waitForSelector('.rg-slice.fresh .rg-fresh', { timeout: 4000 });
  check(await t.page.evaluate(() => { const r = document.querySelector('.rg-fig svg .rg-bark').getBoundingClientRect(); return r.width > window.innerWidth * 0.6; }), 'zoomed, the slice fills the width as its ring swells out by the new wood');
  await t.page.waitForSelector('.mo-back', { timeout: 6000 });
  v = await view(t);
  check(v.plan && !v.stage && v.pill === 'Push · session banked', 'it pans back into its place, the way back offered: ' + JSON.stringify(v));
  check(/^Wed 14 Oct · \+1 session · 1 this week$/.test(await text(t.page, '.rg-capt')), 'the caption counts the session into its week: ' + await text(t.page, '.rg-capt'));
  await t.page.click('.mo-back button');
  await t.page.waitForTimeout(200);
  await t.page.click('.tl-card:has-text("Push") .tick');            // untick
  await t.page.waitForTimeout(600);
  check((await view(t)).today && !(await view(t)).curtain, 'an untick stays on Today');
  await t.page.click('.tl-card:has-text("Push") .tick');            // re-tick: once is enough
  await t.page.waitForTimeout(600);
  v = await view(t);
  check(v.today && !v.curtain, 'a re-tick does not replay the moment, and leaves nothing over Today');
  await t.page.click('.tl-card:has-text("Read") .tick');
  await t.page.waitForTimeout(600);
  check((await view(t)).today, 'reading is not an input to the journey: no moment');
  noErrors(t, 'gym moment');
  await t.ctx.close();

  /* a tap lands it and pans back; before the strength start there is no ring */
  t = await open('2026-10-17', '12:00', SEED);
  await t.page.click('.tl-card:has-text("Light upper") .tick');
  await t.page.waitForSelector('.mo-stage.on', { timeout: 2500 });
  await t.page.mouse.click(195, 300);
  await t.page.waitForTimeout(1200);
  v = await view(t);
  check(v.plan && !v.stage && !!v.pill && await t.page.evaluate(() => !document.querySelector('.rg-slice.pre') && !document.querySelector('.mo-zoom')), 'a tap lands it and pans straight back: ' + JSON.stringify(v));
  noErrors(t, 'skipped moment');
  await t.ctx.close();
  t = await open('2026-10-10', '12:00', SEED);
  await t.page.click('.tl-card:has-text("Light upper") .tick');
  await t.page.waitForTimeout(600);
  v = await view(t);
  check(v.today && !v.curtain, 'a session before the strength journey starts has no ring to grow: no moment');
  await t.ctx.close();

  /* a session ticked in Focus waits for Focus to close */
  t = await open('2026-10-14', '20:30', SEED);
  await t.page.click('.tl-card:has-text("Push") .session-focus-open');
  await t.page.waitForTimeout(200);
  await t.page.click('.focus-done');
  await t.page.waitForTimeout(1500);
  check(!!(await t.page.$('dialog.session-focus[open], dialog[open]')) && !(await view(t)).plan, 'ticked in Focus: nothing moves while Focus is open');
  await t.page.click('.focus-close');
  await t.page.waitForTimeout(600);
  check((await view(t)).tab === 'Strength', 'closing Focus lets the moment play');
  await t.page.waitForSelector('.mo-back', { timeout: 7000 });
  noErrors(t, 'focus moment');
  await t.ctx.close();

  /* reduced motion: the journey arrives with the ring already in place */
  t = await open('2026-10-14', '20:30', SEED, null, { reduce: true });
  await t.page.click('.tl-card:has-text("Push") .tick');
  await t.page.waitForTimeout(300);
  v = await view(t);
  check(v.plan && v.tab === 'Strength' && !!v.pill && !v.curtain && !v.stage && !(await t.page.$('.rg-slice.fresh, .rg-slice.pre, .mo-latin, .mo-iris-ring')), 'reduced motion: the journey opens at once, no iris, no zoom, no swell');
  for (const w of [320, 260]) {
    await t.page.setViewportSize({ width: w, height: 700 });
    await t.page.waitForTimeout(100);
    check(await t.page.evaluate(() => { const p = document.querySelector('.mo-back'), r = p.getBoundingClientRect(); return document.scrollingElement.scrollWidth <= window.innerWidth && r.left >= 0 && r.right <= window.innerWidth; }), 'the pill fits at ' + w + 'px');
  }
  noErrors(t, 'reduced moment');
  await t.ctx.close();

  /* a small phone: the inscription, the figure and the caption share the screen */
  t = await open('2026-10-14', '20:30', SEED);
  await t.page.setViewportSize({ width: 320, height: 568 });
  await t.page.click('.tl-card:has-text("Push") .tick');
  await t.page.waitForSelector('.mo-say.on', { timeout: 6000 });
  check(await t.page.evaluate(() => { const L = document.querySelector('.mo-latin').getBoundingClientRect(), S = document.querySelector('.mo-say').getBoundingClientRect(), B = document.querySelector('.rg-fig svg .rg-bark').getBoundingClientRect();
    return L.left >= 0 && L.right <= window.innerWidth && L.bottom <= B.top + 2 && B.bottom <= S.top + 2 && S.bottom <= window.innerHeight; }), 'at 320×568 the Latin, the slice and the caption stack without touching');
  noErrors(t, 'small moment');
  await t.ctx.close();
}

/* v5.15: the day's fuel and German paused. Invented round body figures.
   Without body stats Today offers one quiet line that opens Reference →
   Daily fuel; the form refuses nonsense and keeps a valid body on the
   phone; Today then shows the target with how it is built; the week's
   targets list seven days; German's evening is study then free time. */
async function fuel() {
  console.log('· the day’s fuel, German paused');
  let t = await open('2026-10-12', '12:00', SEED);
  check(/set your weight, height and age/.test(await text(t.page, '.fuel-set')) && !(await t.page.$('.fx')), 'without body stats Today offers one line to set them, no invented number');
  const tl = await text(t.page, '.tl');
  check(!/German|Anki/.test(tl) && /Wake · breakfast/.test(tl) && !!(await t.page.$('.tl-card:has-text("Study") >> text=19:30–21:10')), 'German’s evening is study to 21:10, then free; breakfast loses Anki: ' + tl.slice(0, 80));
  await t.page.click('.fuel-set');
  await t.page.waitForTimeout(200);
  check(await t.page.$eval('#ref-daily-fuel', (n) => n.open) && /^VIII$/.test(await text(t.page, '#ref-daily-fuel > summary .chap')), 'the line opens Reference → Daily fuel, chapter VIII');
  await t.page.click('[data-fuel="edit"]');
  await t.page.fill('[data-ff="kg"]', '70'); await t.page.fill('[data-ff="cm"]', '175'); await t.page.fill('[data-ff="age"]', '5');
  await t.page.click('[data-ffp="sex"][data-v="m"]');
  await t.page.click('.fuel-form .rl-save');
  check(/Check the numbers/.test(await text(t.page, '.ff-err')) && !(await t.ls('body')), 'an impossible age is refused and nothing is saved');
  await t.page.fill('[data-ff="age"]', '30');
  await t.page.click('.fuel-form .rl-save');
  const body = await t.json('body');
  check(body && body.kg === 70 && body.cm === 175 && body.age === 30 && body.sex === 'm' && body.act === 'desk', 'a valid body is kept on the phone: ' + JSON.stringify(body));
  const wk = await t.page.$$eval('#ref-daily-fuel .fw-row', (r) => r.map((x) => x.querySelector('.fw-k').textContent));
  check(wk.length === 7 && wk.every((k) => /^\d,\d{3}$/.test(k)) && !!(await t.page.$('#ref-daily-fuel .fw-row.today')), 'the week’s targets, seven days, today marked: ' + wk.join(' '));
  const g = await t.page.$$eval('#ref-daily-fuel .fw-g', (r) => r.map((x) => x.textContent.replace(/\s+/g, ' ')));
  check(g.length === 7 && g.every((x) => /^C \d+ · P \d+$/.test(x)), 'each day’s carbs and protein in grams beside its target: ' + g[0]);
  const cups = await t.page.$$eval('#ref-daily-fuel .fxw', (r) => r.map((x) => x.className + '|' + x.querySelector('b').textContent));
  check(cups.length === 7 && cups.filter((c) => /today/.test(c)).length === 1 && cups.map((c) => c.split('|')[1]).join(' ') === wk.join(' '), 'seven chalices, today’s lit, each with its day’s target');
  await t.page.click('[data-nav="today"]');
  await t.page.waitForTimeout(200);
  check(/^2,650\s*kcal$/.test(await text(t.page, '.fx .fx-v')), 'Today shows the target: ' + await text(t.page, '.fx .fx-v'));
  check(/^Rest or gym only · carbs 5\.3 g\/kg$/.test(await text(t.page, '.fx-why')), 'one line says why — a gym Monday, fat a quarter, carbs the rest: ' + await text(t.page, '.fx-why'));
  const ms = await t.page.$$eval('.fx-m', (r) => r.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check(ms.length === 3 && /^Carbs 370g 56%$/.test(ms[0]) && /^Protein 125g 19%$/.test(ms[1]) && /^Fat 75g 25%$/.test(ms[2]), 'the three macros in grams with their share: ' + ms.join(' | '));
  check(!!(await t.page.$('.fx-cup svg.cup')) && !!(await t.page.$('.fx-bar')), 'the chalice, and the split as one bar');
  await t.page.click('.fx > summary');
  const rows = await t.page.$$eval('.fx .fd-row span', (r) => r.map((x) => x.textContent));
  check(rows[0] === 'Your body at rest' && rows.some((r) => /Legs microdose/.test(r)) && rows.some((r) => /Maintenance-plus/.test(r)), 'and how it is built: ' + rows.join(' | '));
  for (const w of [320, 260]) {
    await t.page.setViewportSize({ width: w, height: 700 });
    await t.page.waitForTimeout(100);
    check(await t.page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth), 'Today with its fuel card never scrolls sideways at ' + w + 'px');
  }
  await t.page.setViewportSize({ width: 390, height: 844 });
  /* the day's totals from the food diary: optional, entered in the fold */
  await t.page.click('.fx [data-eat="edit"]');
  await t.page.waitForTimeout(150);
  await t.page.fill('[data-eat-f="kcal"]', 'lots');
  await t.page.click('.fx-eat-form .rl-save');
  check(/Check the numbers/.test(await text(t.page, '.fx-eat-form .ff-err')) && !(await t.ls('eat-2026-10-12')), 'totals that are not numbers are refused and nothing is saved');
  await t.page.fill('[data-eat-f="kcal"]', '2,400'); await t.page.fill('[data-eat-f="c"]', '300');
  await t.page.click('.fx-eat-form .rl-save');
  const eat = await t.json('eat-2026-10-12');
  check(eat && eat.kcal === 2400 && eat.c === 300 && eat.p === null && eat.f === null && /^\d\d:\d\d$/.test(eat.at) && eat.on === '2026-10-12', 'the totals are kept for the day, a blank macro left blank: ' + JSON.stringify(eat));
  check(/^2,400\s*of 2,650 kcal$/.test(await text(t.page, '.fx .fx-v')) && /^250 kcal to go · entered \d\d:\d\d from MyFitnessPal$/.test(await text(t.page, '.fx-why')), 'the card reads what was eaten against the target: ' + await text(t.page, '.fx .fx-v') + ' — ' + await text(t.page, '.fx-why'));
  const ate = await t.page.$$eval('.fx-m', (r) => r.map((x) => x.className + '|' + x.textContent.replace(/\s+/g, ' ').trim()));
  check(/ate\|Carbs 300 \/ 370 g$/.test(ate[0]) && !/ate/.test(ate[1]) && /Protein 125g 19%$/.test(ate[1]) && !(await t.page.$('.fx-bar')) && !!(await t.page.$('.fx-cup .cup-target')), 'each macro against its own; a blank one keeps its target; the cup fills toward a dotted line');
  for (const w of [320, 260]) {
    await t.page.setViewportSize({ width: w, height: 700 });
    await t.page.waitForTimeout(100);
    check(await t.page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth), 'the entered card never scrolls sideways at ' + w + 'px');
  }
  await t.page.setViewportSize({ width: 390, height: 844 });
  check(await t.page.$eval('.fx', (n) => n.open), 'the fold stays open through the save');
  await t.page.click('.fx [data-eat="edit"]');
  await t.page.waitForTimeout(150);
  check(await t.page.inputValue('[data-eat-f="kcal"]') === '2400', 'Edit opens on the saved totals');
  await t.page.click('.fx-eat-form [data-eat="clear"]');
  check(!(await t.ls('eat-2026-10-12')) && /^2,650\s*kcal$/.test(await text(t.page, '.fx .fx-v')), 'Remove takes the totals away and the card is targets again');
  await t.page.click('.nav[data-d="1"]');
  await t.page.waitForTimeout(250);
  check(!!(await t.page.$('.fx')) && !(await t.page.$('.fx [data-eat]')), 'a day still to come takes no totals');
  noErrors(t, 'fuel');
  await t.ctx.close();
  t = await open('2026-10-11', '12:00', Object.assign({}, SEED, { body: { kg: 70, cm: 175, age: 30, sex: 'm', act: 'desk', at: '2026-10-11' }, 'runlog-2026-10-11': { sec: 7200, hr: 150, km: 20 } }));
  check(/^3,650\s*kcal$/.test(await text(t.page, '.fx .fx-v')), 'a logged run counts as run (20 km logged against 24 planned): ' + await text(t.page, '.fx .fx-v'));
  check(/^Up to two hours · carbs 8 g\/kg$/.test(await text(t.page, '.fx-why')), 'the run as logged, 2:00 → up to two hours; carbs the rest at 8 g/kg: ' + await text(t.page, '.fx-why'));
  await t.page.click('.nav[data-d="-1"]');
  await t.page.waitForTimeout(250);
  check(/carb-forward for tomorrow’s 24 km/.test(await text(t.page, '.fx-why')), 'the evening before carries the carb-forward dinner: ' + await text(t.page, '.fx-why'));
  noErrors(t, 'fuel (logged)');
  await t.ctx.close();
}

/* v5.12: Strava, against a fake strava.com (invented runs, invented keys):
   connect through the approval round trip, import a day's run into the form
   and save it, choose between two runs, say so when Strava can't be reached,
   hand a code across when another copy of the app started the round trip,
   keep the keys out of backups, and disconnect. */
async function strava() {
  console.log('· Strava import (fake Strava)');
  const SECRET = 'a1'.repeat(20), fake = { calls: [], fail: false, token: null, auth: null };
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST' };
  const json = (r, body) => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  const run = (id, iso, hm, km, sec, hr, name) => ({ id, name, sport_type: 'Run', start_date_local: iso + 'T' + hm + ':00Z', distance: km * 1000, moving_time: sec, has_heartrate: true, average_heartrate: hr });
  const runs = [run(7, '2026-10-01', '17:12', 5.21, 1980, 143.4, 'Evening Run'), run(8, '2026-09-30', '06:40', 3.1, 1200, 139, 'Morning shakeout'),
    run(9, '2026-09-30', '17:15', 7.42, 2460, 151, 'Threshold'), { id: 10, name: 'Ride', sport_type: 'Ride', start_date_local: '2026-10-01T08:00:00Z', distance: 20000, moving_time: 3600 }];
  const streams = (id) => { const r = runs.find((x) => x.id === id), n = Math.round(r.moving_time / 5), t = [], d = [], h = [];
    for (let i = 0; i <= n; i++) { t.push(i * 5); d.push(Math.round(r.distance * i / n * 10) / 10); h.push(i < n / 2 ? 140 : 146); }
    return { time: { data: t }, distance: { data: d }, heartrate: { data: h }, moving: { data: t.map(() => true) } }; };
  const route = async (r) => {
    const req = r.request(), u = new URL(req.url());
    fake.calls.push(req.method() + ' ' + u.pathname);
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (fake.fail && u.pathname.startsWith('/api/')) return r.abort('internetdisconnected');
    if (u.pathname === '/oauth/authorize') {
      const back = new URL(u.searchParams.get('redirect_uri'));
      back.search = new URLSearchParams({ state: u.searchParams.get('state'), code: 'fakecode123', scope: 'read,activity:read_all' }).toString();
      return r.fulfill({ status: 302, headers: { Location: back.href } });
    }
    if (u.pathname === '/oauth/token') { fake.token = new URLSearchParams(req.postData() || ''); return json(r, { access_token: 'acc', refresh_token: 'ref', expires_at: 4102444800 }); }
    if (u.pathname === '/oauth/deauthorize') return json(r, {});
    if (u.pathname === '/api/v3/athlete/activities') { fake.auth = req.headers().authorization; return json(r, runs); }
    const m = u.pathname.match(/^\/api\/v3\/activities\/(\d+)\/streams$/);
    if (m) return json(r, streams(+m[1]));
    return r.fulfill({ status: 404, headers: cors, body: '{}' });
  };
  let t = await open('2026-10-01', '20:00', SEED, 'ref');
  await t.ctx.route('https://www.strava.com/**', route);
  await t.page.click('#ref-strava > summary');
  check(/callback domain 127\.0\.0\.1/.test(await text(t.page, '#ref-strava')), 'setup names this site as the callback domain');
  check(await t.page.isVisible('[data-sv-in="id"]') && await t.page.$eval('[data-sv-in="secret"]', (i) => i.type === 'password'),
    'before connecting: the app’s ID, and its secret in a password field');
  await t.page.fill('[data-sv-in="id"]', '12345');
  await t.page.fill('[data-sv-in="secret"]', SECRET);
  await Promise.all([t.page.waitForNavigation({ waitUntil: 'networkidle' }), t.page.click('[data-sv="connect"]')]);
  await t.page.waitForFunction(() => (JSON.parse(localStorage.getItem('strava') || '{}').access === 'acc'), null, { timeout: 5000 }).catch(() => {});
  const kept = await t.json('strava');
  check(kept && kept.access === 'acc' && kept.refresh === 'ref' && kept.scope === 'read,activity:read_all' && !kept.athlete,
    'the round trip ends connected, with the tokens kept on this phone and nothing about the athlete');
  check(fake.token && fake.token.get('grant_type') === 'authorization_code' && fake.token.get('code') === 'fakecode123' && fake.token.get('client_secret') === SECRET,
    'the code is exchanged with the owner’s own keys');
  check(await t.page.evaluate(() => location.search === '' && !/code=/.test(location.href)), 'the code is taken out of the address at once');
  await t.page.waitForTimeout(200);
  check(await t.page.evaluate(() => document.getElementById('ref-strava').open) && /Connected/.test(await text(t.page, '#ref-strava')), 'it lands on the Strava chapter, saying Connected');
  // the keys never travel in a backup
  await t.page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); try { Object.defineProperty(navigator, 'clipboard', { value: undefined }); } catch (e) { /* fine */ } });
  await t.page.click('[data-io="export"]');
  const blob = await t.page.$eval('.data-box', (b) => b.value).catch(() => '');
  check(/runlog-/.test(blob) && !blob.includes(SECRET) && !/"strava/.test(blob) && !/"acc"/.test(blob), 'a backup carries the runs but never the Strava keys or tokens');
  // import the day's run
  await t.page.click('[data-nav="today"]'); await t.page.waitForTimeout(200);
  check(/Import from Strava or enter the numbers/.test(await text(t.page, '.hero .h-log')), 'once connected, the run card says it can import from Strava');
  await t.page.click('.hero .h-log');
  await t.page.click('.log-sv-go');
  await t.page.waitForFunction(() => /Imported from Strava/.test((document.querySelector('.runlogger .log-note') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  const vals = await t.page.evaluate(() => ['km', 'sec', 'hr'].map((k) => document.querySelector('[data-log-field="' + k + '"]').value));
  check(vals.join('|') === '5.21|33:00|143', 'Strava’s distance, moving time and average HR fill the form: ' + vals.join(' · '));
  check(fake.auth === 'Bearer acc' && fake.calls.includes('GET /api/v3/activities/7/streams') && !fake.calls.some((c) => /\/activities\/10\//.test(c)),
    'the day’s run is read with the token; the ride beside it is not');
  check(/Moving time/.test(await text(t.page, '.runlogger')), 'the time field says moving time, not track time');
  await t.page.click('.rl-save');
  const saved = await t.json('runlog-2026-10-01');
  check(saved && saved.km === 5.21 && saved.sec === 1980 && saved.hr === 143 && saved.stream && saved.stream.source === 'Strava' && Number.isFinite(saved.stream.decPct),
    'saving keeps Strava’s numbers and the samples’ analysis: ' + JSON.stringify(saved && { km: saved.km, sec: saved.sec, hr: saved.hr, src: saved.stream && saved.stream.source }));
  check(!JSON.stringify(saved).includes('latlng') && !('lat' in (saved || {})), 'no route is stored');
  // the first save banks the run: the journey opens; the way back returns to the day
  await t.page.waitForSelector('.mo-back button', { timeout: 9000 });
  check((await text(t.page, '.mo-back .mo-what')).includes('5.21 km banked'), 'an imported run is banked like any other: ' + await text(t.page, '.mo-back .mo-what'));
  await t.page.click('.mo-back button'); await t.page.waitForTimeout(200);
  // two runs on one day: choose
  await t.page.click('.day-nav .nav[data-d="-1"]'); await t.page.waitForTimeout(200);
  await t.page.click('.hero .h-log'); await t.page.click('.log-sv-go');
  await t.page.waitForSelector('.log-sv-pick', { timeout: 5000 }).catch(() => {});
  const picks = await t.page.$$eval('.log-sv-pick', (bs) => bs.map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  check(picks.length === 2 && /^06:40 · Morning shakeout/.test(picks[0]) && /^17:15 · Threshold/.test(picks[1]), 'two runs that day are offered by start time: ' + picks.join(' | '));
  await t.page.click('.log-sv-pick[data-i="1"]');
  await t.page.waitForFunction(() => /Imported from Strava · Threshold/.test((document.querySelector('.runlogger .log-note') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  check(await t.page.$eval('[data-log-field="km"]', (i) => i.value) === '7.42', 'the chosen run fills the form');
  await t.page.click('.rl-x');
  // Strava out of reach: said plainly, nothing changed
  fake.fail = true;
  await t.page.click('.hero .h-log'); await t.page.click('.log-sv-go');
  await t.page.waitForFunction(() => /Couldn’t reach Strava/.test((document.querySelector('.runlogger .log-note') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
  check(/Couldn’t reach Strava/.test(await text(t.page, '.runlogger .log-note')) && !(await t.json('runlog-2026-09-30')), 'an unreachable Strava is said plainly and nothing is saved');
  await t.page.click('.rl-x'); fake.fail = false;
  // disconnect
  await t.page.click('[data-nav="more"]'); await t.page.click('[data-nav="ref"]');
  await t.page.evaluate(() => { const s = document.getElementById('ref-strava'); s.open = true; s.scrollIntoView(); });
  await t.page.click('[data-sv="forget"]'); await t.page.waitForTimeout(200);
  check(!(await t.ls('strava')) && fake.calls.includes('POST /oauth/deauthorize') && /Disconnected/.test(await text(t.page, '#ref-strava')), 'Disconnect removes the keys and tokens and tells Strava');
  noErrors(t, 'strava');
  await t.ctx.close();
  // Strava's answer opened in a copy of the app that didn't start it (Safari, not the Home Screen app)
  t = await open('2026-10-01', '12:00', SEED);
  await t.page.goto('http://127.0.0.1:' + server.address().port + '/index.html?state=elsewhere&code=handoff99&scope=read,activity:read_all', { waitUntil: 'networkidle' });
  check(await t.page.evaluate(() => location.search === '' && document.getElementById('ref-strava').open) && /handoff99/.test(await text(t.page, '.sv-code')) &&
    !(await t.page.$('[data-sv="here"]')), 'a code this copy cannot finish is shown to copy across, and taken out of the address');
  await t.page.goto('http://127.0.0.1:' + server.address().port + '/index.html?state=x&error=access_denied', { waitUntil: 'networkidle' });
  check(/cancelled/.test(await text(t.page, '#ref-strava')) && !(await t.ls('strava')), 'a refusal on Strava changes nothing');
  check(/^IPaces\+$/.test((await t.page.$$eval('.ref-fold > summary', (s) => s.map((x) => x.textContent.trim())))[0]) &&
    /^XIVStrava/.test((await t.page.$$eval('.ref-fold > summary', (s) => s.map((x) => x.textContent.trim()))).pop()), 'Strava is chapter XIV');
  noErrors(t, 'strava hand-off');
  await t.ctx.close();
}

/* v5.11.3: a release arrives — the toast offers it, the page keeps its
   release until the tap, then reloads into the new one; the old cache goes,
   ticks and logs stay, and the new release opens offline. Pages caches
   app.js for ten minutes; the new worker must precache past that (F5). */
async function update() {
  console.log('· update flow');
  RELEASE.ver = 'week-os-vTEST-A'; RELEASE.mark = 'A';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: TZ, locale: 'en-GB' });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  try {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(600);
    check(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type === 'navigate'), 'the first install never reloads the page under the user');
    await page.evaluate(() => { localStorage.setItem('done-2026-10-01', JSON.stringify({ 't1710-run': true })); localStorage.setItem('runlog-2026-09-30', JSON.stringify({ sec: 2700, hr: 150, km: 7 })); });
    await page.reload({ waitUntil: 'networkidle' });
    check(await page.evaluate(() => !!navigator.serviceWorker.controller) && await page.evaluate(() => document.getElementById('toast').classList.contains('hidden')), 'controlled on the second visit, and no toast without a release');
    RELEASE.ver = 'week-os-vTEST-B'; RELEASE.mark = 'B';
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
    await page.waitForFunction(() => !document.getElementById('toast').classList.contains('hidden'), null, { timeout: 15000 }).catch(() => {});
    check(/Updated/.test(await text(page, '#toast')) && await page.evaluate(() => window.__build === 'A'), 'a new release offers "Updated · Reload" and the page keeps its own release until the tap');
    await page.waitForTimeout(700);   // the toast rises in at 96% scale
    const rh = await page.$eval('#toast-reload', (b) => Math.round(b.getBoundingClientRect().height));
    check(rh >= 44, 'Reload is a full-height target: ' + rh + 'px');
    const nav = page.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }).catch(() => null);
    await page.click('#toast-reload'); await nav; await page.waitForTimeout(500);
    check(await page.evaluate(() => window.__build === 'B'), 'Reload brings in the new release, though the old app.js sat in the HTTP cache');
    check(JSON.stringify(await page.evaluate(() => caches.keys())) === '["week-os-vTEST-B"]', 'the old release’s cache is deleted');
    check(await page.evaluate(() => !!localStorage.getItem('done-2026-10-01') && JSON.parse(localStorage.getItem('runlog-2026-09-30')).km === 7), 'ticks and logs survive the update');
    await ctx.setOffline(true); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
    check(await page.isVisible('.nownext') && await page.evaluate(() => window.__build === 'B'), 'offline, the new release opens from its cache');
    check(!errors.length, 'no page errors in the update flow ' + errors.join(' | '));
  } finally { RELEASE.ver = null; await ctx.close(); }
}

async function sweep() {
  if (QUICK) { console.log('· render sweep skipped (--quick)'); return; }
  console.log('· render sweep: 234 days, 34 weeks, Plan, Reference');
  const t = await open('2026-06-22', '17:30', SEED);
  for (let i = 0; i < 234; i++) await t.page.click('.day-nav [data-d="1"]');
  await t.page.click('[data-nav="week"]');
  for (let i = 0; i < 34; i++) await t.page.click('[data-d="7"]');
  await t.page.click('[data-nav="more"]'); await t.page.click('[data-nav="plan"]');
  await t.page.click('[data-nav="more"]'); await t.page.click('[data-nav="ref"]');
  await t.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  noErrors(t, 'sweep');
  await t.ctx.close();
}

async function offline() {
  console.log('· offline reload');
  const t = await open('2026-10-04', '09:00', {});
  check(await t.page.evaluate(async () => !!(await navigator.serviceWorker.ready).active), 'service worker active');
  await t.page.waitForTimeout(800);
  await t.ctx.setOffline(true);
  await t.page.reload({ waitUntil: 'load' });
  check(await t.page.isVisible('.hero'), 'Today renders offline');
  await t.ctx.close();
}

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright-core')); } catch (e) {
    console.error('interactions: playwright-core is not installed (see the header).'); process.exit(1);
  }
  const exe = findBrowser();
  if (!exe) { console.error('interactions: no Chromium found; set WEEKOS_CHROME.'); process.exit(1); }
  browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  server = await serve();
  try {
    /* --only=name[,name] runs just those (a quicker loop while working on one) */
    const only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
    for (const run of [missedRun, moves, restingHr, trendsAndBackup, marathonPace, weekShape, cinema, layouts, coherence, batchOne, batchTwo, repsReadback, mpBlockImport, racePacing, maxAndRecent, raceLoop, strength, moments, fuel, strava, update, sweep, offline]) if (!only.length || only.includes(run.name)) await run();
  } catch (e) { fails++; console.error(e); }
  await browser.close(); server.close();
  console.log('\n' + passes + ' passed, ' + fails + ' failed · Chromium mobile viewport, not a physical iPhone');
  process.exitCode = fails ? 1 : 0;
})();
