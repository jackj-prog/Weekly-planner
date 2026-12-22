'use strict';
const assert = require('assert/strict');
const fs = require('fs');
const vm = require('vm');
const DB = require('../js/day-builder');
const source = fs.readFileSync(require.resolve('../js/app.js'), 'utf8');
// Execute the actual pure render helpers without booting the DOM/router.
const helper = name => {
  const match = source.match(new RegExp('  function ' + name + '\\([^]*?\\n  \\}'));
  assert.ok(match, name + ' must remain covered if moved');
  return vm.runInNewContext('(' + match[0] + ')', {DB});
};
const parseHalf = helper('parseHalf'), fmtPace = helper('fmtPace'), fmtClock = helper('fmtClock');
assert.equal(helper('loggedDistance')(9.999), '9.999');
assert.equal(helper('loggedDistance')(10), '10');
assert.equal(parseHalf('1:50'), 6600);
assert.equal(parseHalf('1:50:30'), 6630);
for (const bad of ['1:60', '1:99:00', '1:20:60', '1:20:99', '1:', '1:2', '1:20:']) assert.equal(parseHalf(bad), null, bad);
assert.equal(fmtPace(239.49), '3:59/km');
assert.equal(fmtPace(239.5), '4:00/km');
assert.equal(fmtPace(299.99), '5:00/km');
assert.equal(fmtClock(14387), '4:00');
/* The typed clock (v5.26): the number pad has no colon, so every separator
   stands for one and bare digits read from the right; never a silent guess. */
const { clock, typeClock, duration } = require('../js/run-import');
for (const [t, sec] of [['54:12', 3252], ['54.12', 3252], ['54,12', 3252], ['54;12', 3252], ['54 12', 3252], ['54: 12', 3252], ['5412', 3252], ['547', 347],
  ['13012', 5412], ['013012', 5412], ['1:30:12', 5412], ['1.30.12', 5412], ['1 30 12', 5412], ['54', 3240], ['5', 300], ['90:30', 5430], ['05:47', 347]])
  assert.equal(clock(t), sec, t);
for (const bad of ['', '5475', '54:75', '1:5', '1:60:00', '19930', '1234567', '0', '000', '-54:12', '1:2:3:4', '54:', ':54', '1:120:00', 'abc', '5e3']) assert.equal(clock(bad), null, bad);
assert.equal(duration('54.12'), 3252, 'a pasted 54.12 is a clock, not 54 seconds');
assert.equal(duration('54.12s'), 54.12);
assert.equal(duration('2880s'), 2880);
const type = (keys, max = 6) => { let v = '', c = 0; for (const k of keys) { const was = v;
  if (k === '<') { if (!c) continue; const t = typeClock(was, v.slice(0, c - 1) + v.slice(c), c - 1, 'back', max); v = t.value; c = t.caret; }
  else if (k === 'L') c = Math.max(0, c - 1);
  else { const t = typeClock(was, v.slice(0, c) + k + v.slice(c), c + 1, '', max); v = t.value; c = t.caret; } } return v + '@' + c; };
assert.equal(type('5412'), '54:12@5'); assert.equal(type('13012'), '1:30:12@7'); assert.equal(type('547', 4), '5:47@4');
assert.equal(type('54:12'), '54:12@5', 'a typed colon is simply taken'); assert.equal(type('1:30.12'), '1:30:12@7');
assert.equal(type('5412<'), '5:41@4'); assert.equal(type('5412<<<<'), '@0', 'backspace runs all the way out');
assert.equal(type('5412LL<'), '5:12@2', 'after the colon, backspace takes the digit behind it');
assert.equal(type('5412LLL<'), '5:12@2'); assert.equal(type('5412L9'), '5:41:92@6', 'mid-field typing keeps the digits to its right');
assert.equal(type('1234567'), '12:34:56@8', 'a digit too many is not taken'); assert.equal(type('54789', 4), '54:78@5');
{ const t = typeClock('54:12', '5412', 2, 'fwd', 6); assert.equal(t.value + '@' + t.caret, '5:42@3', 'forward delete over the colon takes the digit after it'); }
console.log('Time input: invalid clocks rejected; pace and hour rounding carry correctly');
