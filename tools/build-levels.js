#!/usr/bin/env node
/* Turns the drawings in pictures.js into js/levels.js.
   Usage: node tools/build-levels.js [--air]     (--air also lists strings that run too close
   side by side, and ends that had to move far)

   For every stroke:
   1. an end that nearly touches another stroke is laid exactly on it (a junction, so it blocks that string)
   2. the stroke is cut into strings, leaving room for two ornaments side by side at every cut
   3. cuts and ends that sit badly slide along their string until every ornament is plainly on a string
      or plainly clear of it, the rule tools/check-levels.js tests
   Nothing random in here: same drawings, same file. */
const fs = require('fs'), path = require('path');
const R = require('../js/rules.js');
const PICTURES = require('./pictures.js');

const STEP = 14, SNAP = 46, SAME_COLOUR = 114;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---- a stroke as a line that can be measured ---- */
function measure(pts) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + R.dist(pts[i - 1], pts[i]));
  return { pts, at, len: at[at.length - 1] };
}
function pointAt(line, s) {
  s = clamp(s, 0, line.len);
  let lo = 0, hi = line.at.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line.at[m] <= s) lo = m; else hi = m; }
  const f = (s - line.at[lo]) / (line.at[hi] - line.at[lo] || 1), a = line.pts[lo], b = line.pts[hi];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
function nearest(line, q) {
  let best = { d: Infinity, s: 0 };
  for (let i = 1; i < line.pts.length; i++) {
    const a = line.pts[i - 1], b = line.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2, 0, 1) : 0;
    const d = Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
    if (d < best.d) best = { d, s: line.at[i - 1] + t * Math.sqrt(l2) };
  }
  return best;
}

/* ---- one picture, ready to be adjusted ---- */
function prepare(pic) {
  const pick = (v, k) => (Array.isArray(v) ? v[k % v.length] : v);
  const strokes = pic.strokes.map((s, i) => {
    const raw = measure(s.path), closed = R.dist(s.path[0], s.path[s.path.length - 1]) < 3;
    const cuts = (s.cut || (closed ? [0] : [])).map((c) => (Array.isArray(c) ? nearest(raw, c).s : c * raw.len)).sort((a, b) => a - b);
    const parts = Array.from({ length: cuts.length + (closed ? 0 : 1) }, (_, k) => ({ c: pick(s.c, k), r: pick(s.r || 26, k) }));
    return { i, raw, closed, cuts, parts, loose: s.loose, slide: cuts.map(() => 0), endSlide: [0, 0], snap: [null, null] };
  });
  for (const st of strokes) {
    if (st.closed || st.loose === true) continue;
    [0, 1].forEach((e) => {
      if (st.loose === (e ? 'end' : 'start')) return;
      const q = st.raw.pts[e ? st.raw.pts.length - 1 : 0];
      for (const o of strokes) {
        if (o === st) continue;
        const n = nearest(o.raw, q);
        if (n.d < SNAP && (!st.snap[e] || n.d < st.snap[e].d)) st.snap[e] = { d: n.d, share: n.s / o.raw.len, on: o.i };
      }
    });
  }
  return strokes;
}

/* The stroke with its ends laid on the strings they touch. The bend fades out over the last stretch. */
function shape(st, lines) {
  if (!st.snap[0] && !st.snap[1]) return st.raw;
  const { pts, at, len } = st.raw, out = pts.map((p) => p.slice()), reach = Math.min(130, len * 0.48);
  st.snap.forEach((sn, e) => {
    if (!sn) return;
    const want = pointAt(lines[sn.on], sn.share * lines[sn.on].len + st.endSlide[e]);
    const q = pts[e ? pts.length - 1 : 0], dx = want[0] - q[0], dy = want[1] - q[1];
    for (let i = 0; i < pts.length; i++) {
      const t = 1 - (e ? len - at[i] : at[i]) / reach;
      if (t > 0) { const w = t * t * (3 - 2 * t); out[i][0] += dx * w; out[i][1] += dy * w; }
    }
  });
  return measure(out);
}

function cutUp(st, line) {
  const P = (s) => pointAt(line, st.closed ? ((s % line.len) + line.len) % line.len : s);
  const n = st.cuts.length;
  const gaps = st.cuts.map((c, k) => {
    const s = c * line.len / st.raw.len + st.slide[k];
    const need = st.parts[st.closed ? (k + n - 1) % n : k].r + st.parts[st.closed ? k : k + 1].r + 3;
    let h = need / 2;
    for (; h < 200; h += 2) {
      const a = P(s - h), b = P(s + h);
      let ok = R.dist(a, b) >= need;
      for (let t = 0; ok && t < 120; t += 8) ok = R.dist(a, P(s + h + t)) >= need && R.dist(b, P(s - h - t)) >= need;
      if (ok) break;
    }
    return [s - h, s + h];
  });
  const spans = [];
  if (st.closed) gaps.forEach((g, k) => spans.push([g[1], k + 1 < n ? gaps[k + 1][0] : gaps[0][0] + line.len]));
  else {
    const trim = st.endSlide.map((v, e) => (st.snap[e] ? 0 : Math.abs(v))), at = [trim[0], ...gaps.flat(), line.len - trim[1]];
    for (let k = 0; k < at.length; k += 2) spans.push([at[k], at[k + 1]]);
  }
  return spans.map(([a, b], k) => {
    const m = Math.max(2, Math.round((b - a) / STEP));
    return { ...st.parts[k], stroke: st.i, short: b - a < 30, p: Array.from({ length: m + 1 }, (_, i) => P(a + (b - a) * i / m).map(Math.round)) };
  });
}

function assemble(strokes) {
  const raw = strokes.map((s) => s.raw), once = strokes.map((s) => shape(s, raw));
  return strokes.flatMap((s) => cutUp(s, shape(s, once)));
}

/* How far a set of strings is from fair, and which strokes are to blame. */
function faults(strings) {
  let sum = 0; const blame = new Set(), n = strings.length, blockers = strings.map(() => []);
  const hit = (v, a, b) => { sum += v + 12; blame.add(a.stroke); blame.add(b.stroke); };
  const box = strings.map((s) => { const xs = s.p.map((q) => q[0]), ys = s.p.map((q) => q[1]); return [Math.min(...xs) - 90, Math.min(...ys) - 90, Math.max(...xs) + 90, Math.max(...ys) + 90]; });
  for (let i = 0; i < n; i++) {
    const s = strings[i], E = R.ends(s), b = box[i];
    if (s.short || R.dist(...E) < 2 * s.r + 1) hit(60, s, s);
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const o = strings[j], need = s.r + o.r;
      for (const e of R.ends(o)) {
        if (e[0] < b[0] || e[0] > b[2] || e[1] < b[1] || e[1] > b[3]) continue;
        const d = R.distToPath(e, s.p);
        if (d < o.r * 0.5) blockers[i].push(j);
        else if (d < need) hit(need - d, s, o);
        if (i < j) for (const f of E) {
          const dd = R.dist(e, f);
          if (dd < need) hit(need - dd, s, o);
          else if (s.c === o.c && dd < SAME_COLOUR) hit((SAME_COLOUR - dd) / 2, s, o);
        }
      }
    }
  }
  const gone = strings.map(() => false);
  for (let go = true; go;) { go = false; for (let i = 0; i < n; i++) if (!gone[i] && blockers[i].every((j) => gone[j])) gone[i] = go = true; }
  strings.forEach((s, i) => { if (!gone[i]) { sum += 60; blame.add(s.stroke); } });
  return { sum, blame };
}

function settle(strokes) {
  const range = (step, to) => { const v = []; for (let k = step; k <= to; k += step) v.push(k, -k); return v; };
  let now = faults(assemble(strokes));
  for (let pass = 0, before = Infinity; pass < 8 && now.sum > 0 && now.sum < before; pass++) {
    before = now.sum;
    for (const i of [...now.blame].sort((a, b) => a - b)) {
      const st = strokes[i], knobs = st.cuts.map((_, k) => [st.slide, k, range(10, 170)]);
      if (!st.closed) [0, 1].forEach((e) => knobs.push([st.endSlide, e, st.snap[e] ? range(8, 48) : [8, 16, 24, 32, 40]]));
      for (const [arr, k, tries] of knobs) {
        let best = arr[k], low = Infinity;
        for (const v of [best, 0, ...tries]) {
          arr[k] = v;
          const cost = faults(assemble(strokes)).sum + Math.abs(v) * 0.02;
          if (cost < low - 1e-9) { low = cost; best = v; }
        }
        arr[k] = best;
      }
    }
    now = faults(assemble(strokes));
  }
  return assemble(strokes);
}

/* Strings that run side by side closer than an ornament needs. Fine at crossings, untidy elsewhere. */
function airReport(name, strings) {
  strings.forEach((s, i) => strings.forEach((o, j) => {
    if (i === j || s.stroke === o.stroke) return;
    let run = [], worst = [];
    for (const q of [...s.p, null]) {
      if (q && R.distToPath(q, o.p) < 38) { run.push(q); continue; }
      if (run.length > worst.length) worst = run;
      run = [];
    }
    if (worst.length * STEP > 125) console.log(`   ${name}: string ${i} runs along ${j} for ${worst.length * STEP} near ${worst[worst.length >> 1]}`);
  }));
}

const levels = PICTURES.map((pic) => {
  const strokes = prepare(pic), strings = settle(strokes);
  if (process.argv.includes('--air')) {
    airReport(pic.name, strings);
    strokes.forEach((st) => st.endSlide.forEach((v, e) => { if (Math.abs(v) > 20) console.log(`   ${pic.name}: end ${st.raw.pts[e ? st.raw.pts.length - 1 : 0].map(Math.round)} had to move ${v}`); }));
  }
  return { name: pic.name, strings };
});

/* Points are stored as steps of at most 20 either way, one letter for x and one for y ("D" is no step). */
const letter = (d) => String.fromCharCode(68 + d);
const pack = (s) => `[${s.c},${s.r},${s.p[0]},"${s.p.slice(1).map((q, i) => letter(q[0] - s.p[i][0]) + letter(q[1] - s.p[i][1])).join('')}"]`;
const file = `/* Written by tools/build-levels.js from tools/pictures.js. Do not edit by hand.
   Each string: [colour, ornament radius, first x, first y, "steps to the next points"]. */
(function () {
  const packed = [
${levels.map((l) => `["${l.name}",\n${l.strings.map(pack).join(',\n')}]`).join(',\n')}
];
  const open = ([c, r, x, y, steps]) => {
    const p = [[x, y]];
    for (let i = 0; i < steps.length; i += 2) p.push([x += steps.charCodeAt(i) - 68, y += steps.charCodeAt(i + 1) - 68]);
    return { p, c, r };
  };
  const levels = packed.map(([name, ...strings]) => ({ name, strings: strings.map(open) }));
  if (typeof module === 'object' && module.exports) module.exports = levels; else window.LEVELS = levels;
})();
`;
fs.writeFileSync(path.join(__dirname, '../js/levels.js'), file);
console.log(`${levels.length} levels, ${levels.reduce((n, l) => n + l.strings.length, 0)} strings, ${(file.length / 1024).toFixed(0)} KB -> js/levels.js`);
