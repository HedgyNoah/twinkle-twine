#!/usr/bin/env node
/* Proves every level is fair and winnable, and prints how hard it is. Exits 1 on any failure.
   Usage: node tools/check-levels.js

   Fair means what you see is what you get: an ornament is either plainly on a string or
   plainly clear of it, with nothing in between. */
const R = require('../js/rules.js');
const LEVELS = require('../js/levels.js');
const COLORS = 8, MIN_R = 24, STEP_MAX = 20;
let bad = 0;

const depthOf = (blockers) => {
  const memo = [], busy = [];
  const d = (i) => {
    if (busy[i]) return Infinity;
    if (memo[i]) return memo[i];
    busy[i] = true;
    const v = 1 + Math.max(0, ...blockers[i].map(d));
    busy[i] = false;
    return (memo[i] = v);
  };
  return Math.max(...blockers.map((_, i) => d(i)));
};

LEVELS.forEach((level, n) => {
  const S = level.strings, errs = [];
  S.forEach((s, i) => {
    const at = `string ${i} (colour ${s.c}, from ${s.p[0]} to ${s.p[s.p.length - 1]})`;
    if (!(s.c >= 0 && s.c < COLORS)) errs.push(`${at}: bad colour`);
    if (s.r < MIN_R) errs.push(`${at}: ornament smaller than ${MIN_R}`);
    if (s.p.length < 3) errs.push(`${at}: too few points`);
    if (s.p.some((q) => q[0] < 30 || q[0] > R.WIDTH - 30 || q[1] < 30 || q[1] > R.HEIGHT - 30)) errs.push(`${at}: leaves the picture`);
    for (let k = 1; k < s.p.length; k++) if (R.dist(s.p[k - 1], s.p[k]) > STEP_MAX) { errs.push(`${at}: points too far apart`); break; }
    if (R.dist(...R.ends(s)) < 2 * s.r) errs.push(`${at}: its own two ornaments overlap`);
    S.forEach((o, j) => {
      if (i === j) return;
      for (const e of R.ends(o)) {
        const d = R.distToPath(e, s.p);
        if (d >= 0.6 * o.r && d < 0.97 * (s.r + o.r)) errs.push(`${at}: ornament of string ${j} at ${e} is ${d.toFixed(0)} away, neither on it (<${(0.6 * o.r).toFixed(0)}) nor clear of it (>=${(0.97 * (s.r + o.r)).toFixed(0)})`);
        if (i < j) for (const f of R.ends(s)) {
          const dd = R.dist(e, f);
          if (dd < 0.97 * (s.r + o.r)) errs.push(`${at}: ornament overlaps one of string ${j} at ${e}`);
          else if (s.c === o.c && dd < 110) errs.push(`${at}: same colour as neighbour string ${j} at ${e}`);
        }
      }
    });
  });
  const blockers = R.findBlockers(level), depth = depthOf(blockers);
  const g = R.newGame(level);
  const free = R.freeStrings(g).length;
  for (let f; g.status === 'playing' && (f = R.freeStrings(g)).length;) R.tap(g, f[0], 0);
  if (g.status !== 'won') errs.push(`cannot be won: ${g.left} strings block each other in a ring: ${g.gone.flatMap((x, i) => (x ? [] : [i]))}`);
  bad += errs.length;
  console.log(`${String(n + 1).padStart(2)} ${level.name.padEnd(18)} strings ${String(S.length).padStart(2)}  chain ${depth}  free at start ${String(free).padStart(2)} (${Math.round(100 * free / S.length)}%)${errs.length ? `  ${errs.length} PROBLEMS` : ''}`);
  errs.slice(0, 12).forEach((e) => console.log('     ' + e));
});
console.log(bad ? `\n${bad} problems` : `\nAll ${LEVELS.length} levels are fair and winnable.`);
process.exit(bad ? 1 : 0);
