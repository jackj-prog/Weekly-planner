/* Local run input. No network, prescription, or athlete-specific defaults. */
(function (root) {
  'use strict';
  function duration(value) {
    const s = String(value).trim();
    /* "54.12" with no unit is a clock written with a full stop, never 54.12
       seconds: nobody pastes a run's hundredths (v5.26) */
    if (/^\d{1,3}\.[0-5]\d$/.test(s)) return clock(s);
    if (/^\d+(?:\.\d+)?\s*s?$/i.test(s)) return Number(s.replace(/s/i, '')) || null;
    if (!/^\d+:\d{2}(?::\d{2})?$/.test(s)) return null;
    const p = s.split(':').map(Number);
    if (p.length < 2 || p.length > 3 || p.some(n => !Number.isFinite(n) || n < 0) ||
        p.slice(1).some(n => n >= 60)) return null;
    return p.reduce((a, n) => a * 60 + n, 0) || null;
  }
  /* A clock typed into a field (v5.26). The phone's number pad has no colon,
     so . , ; and a space all stand for one, and bare digits are read from
     the right as every stopwatch shows them: 547 is 5:47, 5412 is 54:12,
     13012 is 1:30:12. One or two digits alone are minutes. Anything that is
     not a time (54:75, 1:5) is null, never a guess. */
  function clock(value) {
    let s = String(value == null ? '' : value).trim().replace(/\s*[:.,;\s]\s*/g, ':');
    if (/^\d+$/.test(s)) {
      if (s.length > 6) return null;
      s = s.length <= 2 ? s + ':00' : groups(s);
    }
    const m = /^(?:(\d{1,2}):(?=\d{2}:))?(\d{1,3}):(\d{2})$/.exec(s);
    if (!m || +m[3] > 59 || (m[1] != null && (m[2].length > 2 || +m[2] > 59))) return null;
    return (+(m[1] || 0) * 60 + +m[2]) * 60 + +m[3] || null;
  }
  const groups = (d) => d.length <= 2 ? d : groups(d.slice(0, -2)) + ':' + d.slice(-2);
  /* The colons put in as the digits are typed. It never fights the hand: the
     caret keeps the same digits to its right, a backspace that meets a colon
     takes the digit behind it, and a digit too many is not taken. was is the
     field before the key, erase 'back' | 'fwd' | ''. */
  function typeClock(was, value, caret, erase, max) {
    let d = value.replace(/\D/g, ''), right = value.slice(caret).replace(/\D/g, '').length;
    const before = String(was || '').replace(/\D/g, '').length;
    if (erase && d.length === before) {                 // only a colon went: take the digit it hid
      const at = d.length - right - (erase === 'back' ? 1 : 0);
      if (at >= 0 && at < d.length) { d = d.slice(0, at) + d.slice(at + 1); if (erase === 'fwd') right--; }
    }
    if (d.length > max) {
      const over = d.length - max, at = d.length - right;
      d = d.slice(0, Math.max(0, at - over)) + d.slice(Math.max(over, at));
    }
    const out = groups(d);
    let i = out.length;
    for (let n = right; n > 0 && i > 0; i--) if (/\d/.test(out[i - 1])) n--;
    return { value: out, caret: i };
  }
  function parseText(raw) {
    const text = String(raw).replace(/\r/g, '').replace(/−/g, '-').replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
    const result = {}, warnings = [];
    const find = pattern => (text.match(pattern) || [])[1];
    const distance = text.match(/\b(?:distance|dist)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|m|met(?:er|re)s?|mi|miles?)\b/i) ||
      text.match(/(?:^|[\s(=])([+-]?\d+(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|miles?|mi)\b(?!\s*\/)/i);
    if (distance) result.km = +distance[1] * (/^mi/i.test(distance[2]) ? 1.609344 : /^m(?:$|et)/i.test(distance[2]) ? .001 : 1);
    // Prefer an explicitly moving duration, regardless of pasted field order.
    // Capture the entire clock so malformed suffixes cannot become valid times.
    const moving = find(/\bmoving(?:[ _-]*(?:time|duration))?\s*[:=]?\s*([+-]?\d[\d:.]*(?:\s*s\b)?)(?![\w:.])/i);
    const fallback = text.match(/\b((?:elapsed[ _-]*)?(?:duration|time)|elapsed)\s*[:=]?\s*([+-]?\d[\d:.]*(?:\s*s\b)?)(?![\w:.])/i);
    const time = moving || (fallback && fallback[2]);
    if (time) result.sec = duration(time);
    if (!moving && fallback && /elapsed/i.test(fallback[1])) warnings.push('Only elapsed time was found; it may include stops. Check moving time before saving.');
    const pace = text.match(/\b(?:avg[ _-]*pace|average[ _-]*pace|pace)\s*[:=]?\s*([+-]?\d[\d:.]*:[\d:.]*)(?:\s*(?:min(?:utes?)?\s*)?(?:\/|per\s+)\s*([a-z]+))?/i);
    if (pace) {
      const unit = (pace[2] || 'km').toLowerCase();
      if (!/^(km|kilomet(?:er|re)s?|mi|miles?)$/.test(unit)) warnings.push('Pace unit not recognised; enter pace per kilometre.');
      else {
        result.paceSec = /^\d+:\d{2}$/.test(pace[1]) ? duration(pace[1]) : null;
        if (result.paceSec && /^(mi|miles?)$/.test(unit)) {
          result.paceSec /= 1.609344;
          warnings.push('Mile pace converted to pace per kilometre.');
        }
      }
    }
    const hr = find(/\b(?:HR[ _-]*avg|avg[ _-]*HR|average[ _-]*(?:HR|heart[ _-]*rate)|avg[ _-]*heart[ _-]*rate|HR)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    if (hr) result.hr = Math.round(+hr);
    const temp = text.match(/\b(?:feels[ _-]*like|temperature|temp)\s*[:=]?\s*(-?\d+(?:\.\d+)?)\s*°?\s*([CF])?\b/i);
    if (temp) result.temp = temp[2] && temp[2].toUpperCase() === 'F' ? Math.round((+temp[1] - 32) * 5 / 9 * 10) / 10 : +temp[1];
    // Reject observations before deriving another number from them.
    const invalid = new Set();
    for (const [key, max, label] of [['km',1000,'distance'], ['sec',604800,'time'], ['paceSec',Infinity,'pace']]) {
      if (key in result && !(Number.isFinite(result[key]) && result[key] > 0 && result[key] <= max)) {
        invalid.add(key); delete result[key]; warnings.push('Pasted ' + label + ' is invalid; enter it manually.');
      }
    }
    if (result.km && result.sec) {
      const computed = result.sec / result.km;
      if (result.paceSec && Math.abs(computed - result.paceSec) > 2) warnings.push('Time and distance disagree with the pasted pace; using time ÷ distance.');
      result.paceSec = computed;
    } else if (result.km && result.paceSec && !invalid.has('sec')) result.sec = Math.round(result.km * result.paceSec);
    else if (result.sec && result.paceSec && !invalid.has('km')) { result.km = result.sec / result.paceSec; warnings.push('Distance calculated from time and pace.'); }
    if (!(result.km > 0) || result.km > 1000) delete result.km;
    if (!(result.sec > 0) || result.sec > 604800) delete result.sec;
    if (!(result.paceSec > 0)) delete result.paceSec;
    if (!(result.hr > 0) || result.hr > 300) delete result.hr;
    if (result.temp != null && (result.temp < -60 || result.temp > 65)) delete result.temp;
    if (!Object.keys(result).length) warnings.push('No run values found. Try labelled distance, moving time, average HR or temperature.');
    return { values: result, warnings };
  }
  const api = { duration, clock, typeClock, parseText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RunImport = api;
}(typeof window !== 'undefined' ? window : globalThis));
