/* The rules of Twinkle Twine. No drawing in here, so Node tools and the page share it.

   A level is { name, strings: [{ p: [[x,y], ...], c, r }] }
     p  the string as evenly spaced points, in a 1000 x 1300 picture
     c  colour, an index into Art.COLORS
     r  radius of its two ornaments, which sit on the first and last point

   One rule decides everything: an ornament lying on top of a string blocks that string.
   Strings may cross each other freely. Clearing a string only ever frees others, so a
   level can never become unwinnable. The only thing to lose is hearts. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Rules = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const WIDTH = 1000, HEIGHT = 1300, HEARTS = 3, HINTS = 3;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  function distToSegment(q, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / len2)) : 0;
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
  }
  function distToPath(q, p) {
    let best = Infinity;
    for (let i = 1; i < p.length; i++) best = Math.min(best, distToSegment(q, p[i - 1], p[i]));
    return best;
  }
  const ends = (s) => [s.p[0], s.p[s.p.length - 1]];

  /* blockers[i] = the strings whose ornaments lie on string i. */
  function findBlockers(level) {
    return level.strings.map((s, i) => level.strings.flatMap((o, j) =>
      j !== i && ends(o).some((e) => distToPath(e, s.p) < o.r) ? [j] : []));
  }

  function newGame(level) {
    return {
      level, blockers: findBlockers(level), gone: level.strings.map(() => false),
      left: level.strings.length, hearts: HEARTS, hints: HINTS, misses: 0, status: 'playing',
    };
  }
  const blockersOf = (g, i) => g.blockers[i].filter((j) => !g.gone[j]);
  const freeStrings = (g) => g.gone.flatMap((gone, i) => (!gone && !blockersOf(g, i).length ? [i] : []));

  /* Where an ornament setting off from `end` (0 or 1) first touches something:
     { by, point } with point an index into the string's points counted from that end. */
  function firstContact(g, i, end) {
    const s = g.level.strings[i], p = end ? s.p.slice().reverse() : s.p;
    const block = blockersOf(g, i);
    for (let k = 0; k < p.length; k++) {
      for (const j of block) {
        const o = g.level.strings[j];
        if (ends(o).some((e) => dist(e, p[k]) < s.r + o.r)) return { by: j, point: k };
      }
    }
    return { by: block[0], point: p.length - 1 };
  }

  /* Play string i from one end. Returns what happened, or null if the tap means nothing. */
  function tap(g, i, end) {
    if (g.status !== 'playing' || g.gone[i]) return null;
    if (blockersOf(g, i).length) {
      g.hearts--; g.misses++;
      if (!g.hearts) g.status = 'lost';
      return { type: 'bump', string: i, end, ...firstContact(g, i, end) };
    }
    g.gone[i] = true; g.left--;
    if (!g.left) g.status = 'won';
    return { type: 'clear', string: i, end };
  }

  /* A string that can go now. Prefers the one that frees the most others. */
  function hint(g) {
    if (g.status !== 'playing' || !g.hints) return null;
    g.hints--;
    const frees = (i) => g.blockers.filter((b, k) => !g.gone[k] && b.includes(i)).length;
    return freeStrings(g).sort((a, b) => frees(b) - frees(a))[0];
  }

  /* Out of hearts: carry on from here with one more. */
  function revive(g) { if (g.status === 'lost') { g.hearts = 1; g.status = 'playing'; } }

  return { WIDTH, HEIGHT, HEARTS, HINTS, dist, distToPath, ends, findBlockers, newGame, blockersOf, freeStrings, tap, hint, revive };
});
