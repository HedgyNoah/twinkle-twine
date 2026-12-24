/* Screens, input and animation. The rules live in rules.js, the drawing in art.js.

   One state machine (`go`) decides which screen is on. Everything that moves is an entry in `acts`,
   and one loop draws them and sleeps as soon as nothing moves. */
(function () {
  'use strict';
  const { clamp, lerp, alpha, mix, COLORS } = Art;
  const $ = (id) => document.getElementById(id);
  const TEST = /[#&]test\b/.test(location.hash);
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)'), calm = () => calmQuery.matches;
  const GIFT = Object.assign({ herName: '', greeting: '', from: '', letter: ['Merry Christmas.'] }, window.GIFT);
  const LAST = LEVELS.length - 1;
  /* The usual rounded face lacks letters like ư or ỳ on some computers, and a mixed name looks broken. */
  const personal = (el) => el.classList.toggle('accents', /[^\u0000-\u00ff\u2010-\u2026]/.test(el.textContent));

  /* ------------------------------------------------------------------ progress */

  const KEY = 'twinkle-twine';
  const save = (function load() {
    const clean = { done: {}, sound: true, seen: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(KEY)) || {};
      LEVELS.forEach((_, i) => { const d = raw.done && raw.done[i]; if (d) clean.done[i] = { perfect: d.perfect === true }; });
      clean.sound = raw.sound !== false;
      if (raw.seen && raw.seen.blocked) clean.seen.blocked = true;
    } catch (e) { /* no storage, or damaged: start fresh */ }
    return clean;
  })();
  function store() { if (TEST) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* plays on without saving */ } }
  const nextWindow = () => LEVELS.findIndex((_, i) => !save.done[i]);
  const isOpen = (i) => TEST || !!save.done[i] || i === nextWindow();

  /* ------------------------------------------------------------------ the screens */

  const FLOW = {
    boot: ['home', 'intro'], home: ['intro', 'letter'], intro: ['playing', 'intro', 'home'], playing: ['lost', 'won', 'intro', 'home'],
    lost: ['playing', 'intro', 'home'], won: ['intro', 'home', 'letter'], letter: ['home', 'intro'],
  };
  const VISIBLE = { home: ['home'], game: ['intro', 'playing', 'won'], lost: ['lost'], letter: ['letter'] };
  let state = 'boot', timers = [];
  /* A delayed step that dies with the screen it belongs to. */
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  function go(to, arg) {
    if (!FLOW[state].includes(to)) return;
    const from = state; timers.forEach(clearTimeout); timers = [];
    if (LEAVE[from]) LEAVE[from](to);
    state = to; document.body.dataset.state = to;
    for (const id in VISIBLE) $(id).inert = !VISIBLE[id].includes(to);
    ENTER[to](arg, from); wake();
  }
  const ENTER = {
    home(just) { stopBoard(); showHouse(just); },
    intro(i) { openLevel(i); drawIn(); },
    playing(_, from) { stop('intro'); hearts(); if (from === 'intro') coach(); else $('board').focus({ preventScroll: true }); },
    lost() { press = null; Sound.out(); $('keepGoing').focus({ preventScroll: true }); },
    won() {
      const perfect = !game.misses;
      $('wonTitle').textContent = level.name; $('wonStar').hidden = !perfect; if (perfect) drawStar();
      $('next').textContent = index === LAST ? 'Open your letter' : 'Next window';
      press = cursor = null; lightUp(false);
    },
    letter(_, from) { if (from !== 'home') { stopBoard(); showHouse(null); } writeLetter(); later(900, () => Sound.carol(1)); $('letter').querySelector('.paper').focus({ preventScroll: true }); },
  };
  const LEAVE = {
    won(to) { document.body.classList.remove('lit'); if (to !== 'letter') Sound.hush(); },
    letter() { Sound.hush(); },
    playing() { say(''); disarm(); },
  };

  /* ------------------------------------------------------------------ the loop */

  /* An act draws one moving thing: draw(under, over, now). `under` lies between the strings and the
     ornaments, `over` on top of everything. It returns false when finished, 'rest' when nothing about
     it changes until something else does. */
  let acts = [], raf = 0, painted = false;
  function act(kind, z, draw) { const a = { kind, z, draw, over: false }; acts.push(a); acts.sort((p, q) => p.z - q.z); wake(); return a; }
  const stop = (kind) => { for (const a of acts) if (a.kind === kind) a.over = true; };
  const running = (kind) => acts.some((a) => a.kind === kind && !a.over);
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; let busy = false;
    if (acts.length || painted) {
      for (const c of [under, over]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); picture(c); }
      painted = acts.length > 0;
      for (const a of acts.slice()) { if (a.over) continue; const r = a.draw(under, over, now); if (r === false) a.over = true; else if (r !== 'rest') busy = true; }
      acts = acts.filter((a) => !a.over); if (painted && !acts.length) busy = true;
    }
    if (drawWeather(now)) busy = true;
    if (busy) wake();
  }

  /* ------------------------------------------------------------------ the board */

  const BLEED = 28;
  const stage = $('stage'), board = $('board'), layers = ['strings', 'under', 'baubles', 'fx'].map((id) => $(id));
  const [strings, under, baubles, over] = layers.map((c) => c.getContext('2d'));
  const view = { w: 0, h: 0, dpr: 1, s: 1, ox: 0, oy: 0 };
  let index = -1, level = null, game = null, box = null, arrived = 0;
  const lifted = new Map(); // ornaments that some act is drawing right now: 'string:end' -> how many acts
  const bumps = new Map(); // strings whose ornament is rolling into a blocker and back
  let press = null, cursor = null, hinted = null;

  const key = (i, end) => i + ':' + end;
  const lift = (k) => lifted.set(k, (lifted.get(k) || 0) + 1);
  const drop = (k) => { const n = (lifted.get(k) || 0) - 1; if (n > 0) lifted.set(k, n); else lifted.delete(k); };
  const picture = (c) => { const k = view.s * view.dpr; c.setTransform(k, 0, 0, k, (view.ox + BLEED) * view.dpr, (view.oy + BLEED) * view.dpr); };

  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!level || !w || !h) return;
    const fw = w + BLEED * 2, fh = h + BLEED * 2, dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(4.4e6 / (fw * fh)));
    const pad = Math.min(12, h * 0.02), s = Math.min((w - pad * 2) / box.w, (h - pad * 2) / box.h, 1.35 * Math.min(w / Rules.WIDTH, h / Rules.HEIGHT));
    Object.assign(view, { w, h, dpr, s, ox: w / 2 - (box.x + box.w / 2) * s, oy: h / 2 - (box.y + box.h / 2) * s });
    for (const c of layers) { c.width = Math.round(fw * dpr); c.height = Math.round(fh * dpr); c.style.cssText = 'left:' + -BLEED + 'px;top:' + -BLEED + 'px;width:' + fw + 'px;height:' + fh + 'px'; }
    painted = false;
  }
  function wipe(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); picture(c); }
  const still = () => state === 'playing' || state === 'lost';
  function paintStrings() { wipe(strings); if (still()) level.strings.forEach((s, i) => { if (!game.gone[i]) Art.twine(strings, s, 0, s.p.length - 1); }); }
  function paintBaubles() { wipe(baubles); if (still()) level.strings.forEach((s, i) => { if (!game.gone[i]) for (const end of [0, 1]) if (!lifted.has(key(i, end))) bauble(baubles, s, Rules.ends(s)[end], 1); }); }
  function paintBoard() { paintStrings(); paintBaubles(); }
  function bauble(c, s, at, grow) {
    const k = view.s * view.dpr, spr = Art.ornamentSprite(s.c, s.r * k), size = (spr.width / k) * grow; let x = at[0] - size / 2, y = at[1] - size / 2;
    if (grow === 1) { const ox = (view.ox + BLEED) * view.dpr, oy = (view.oy + BLEED) * view.dpr; x = (Math.round(x * k + ox) - ox) / k; y = (Math.round(y * k + oy) - oy) / k; }
    c.drawImage(spr, x, y, size, size);
  }
  function stopBoard() { acts = []; painted = true; lifted.clear(); bumps.clear(); press = cursor = hinted = null; choosing(); }

  function openLevel(i) {
    const resume = resumable && i === index && game.status === 'playing' && game.left < level.strings.length;
    stopBoard();
    if (!resume) { index = i; level = LEVELS[i]; game = Rules.newGame(level); box = Art.bounds(level); }
    arrived = level.strings.length - game.left;
    resumable = false;
    $('number').textContent = i + 1; $('name').textContent = level.name;
    hearts(); hints(); fit(); garland(); wipe(strings); wipe(baubles);
  }
  let resumable = false; // she went home in the middle of this picture, so it waits as she left it

  function drawIn() {
    const t0 = performance.now(), list = level.strings.flatMap((s, i) => (game.gone[i] ? [] : [s])), n = list.length, quick = calm();
    act('intro', 1, (u, c, now) => {
      const t = now - t0; if (quick ? t > 180 : t > 1240) { go('playing'); return false; }
      if (quick) { u.globalAlpha = c.globalAlpha = clamp(t / 160, 0, 1); }
      list.forEach((s, i) => { const f = quick ? 1 : clamp((t - (340 * i) / n) / 460, 0, 1); if (f > 0) Art.twine(u, s, 0, (s.p.length - 1) * (1 - Math.pow(1 - f, 2)), f < 1); });
      list.forEach((s, i) => { for (const end of [0, 1]) { const f = quick ? 1 : clamp((t - 760 - (230 * i) / n - end * 40) / 200, 0, 1); if (f > 0) bauble(c, s, Rules.ends(s)[end], f === 1 ? 1 : 1 + 2.4 * Math.pow(f - 1, 3) + 1.4 * Math.pow(f - 1, 2)); } });
      u.globalAlpha = c.globalAlpha = 1;
    });
  }
  function coach() {
    paintBoard();
    if (index !== 0 || game.left < level.strings.length) return;
    say('Tap an ornament to send it to its twin.', true);
    const i = Rules.freeStrings(game)[0], s = level.strings[i];
    act('coach', 0, (u, c, now) => {
      if (game.left < level.strings.length) return false;
      const e = Rules.ends(s)[0], t = calm() ? 0.35 : (now % 1500) / 1500;
      c.strokeStyle = alpha('#B8142F', 0.85 * (1 - t)); c.lineWidth = 7; Art.disc(c, e[0], e[1], s.r * (1.25 + t * 0.95)); c.stroke();
      return calm() ? 'rest' : true;
    });
  }

  /* ------------------------------------------------------------------ playing a string */

  function play(i, end) {
    if (bumps.has(i) && Rules.blockersOf(game, i).length) return; // still rolling back: a double tap costs nothing extra
    const event = Rules.tap(game, i, end); if (!event) return;
    if (game.status === 'won') finished();
    if (event.type === 'clear') { if (bumps.has(i)) bumps.get(i)(); run(event); } else bump(event);
  }
  /* Counted the moment the last string is played, so leaving during the last run loses nothing. */
  function finished() { const before = save.done[index]; save.done[index] = { perfect: !game.misses || !!(before && before.perfect) }; store(); }
  const wayOf = (s, end) => (end ? s.p.slice().reverse() : s.p);
  const lengthOf = (p, upTo) => { let l = 0; for (let k = 1; k <= upTo; k++) l += Rules.dist(p[k - 1], p[k]); return l; };

  function run({ string: i, end }) {
    const s = level.strings[i], p = wayOf(s, end), n = p.length - 1, way = { p, c: s.c, r: s.r }, ms = clamp(200 + lengthOf(p, n) * 0.46, 250, 900), t0 = performance.now(), hex = COLORS[s.c];
    if (hinted === i) hinted = null;
    if (cursor && cursor.string === i) cursor = null;
    if (index === 0) say('');
    paintBoard(); hints(); Sound.go();
    act('run', 3, (u, c, now) => {
      const t = clamp((now - t0) / ms, 0, 1), k = n * (0.45 * t * t * (3 - 2 * t) + 0.55 * Math.pow(t, 1.5)), at = Art.pointAt(p, k);
      if (t >= 1) { arrive(s, p[n]); return false; }
      if (k < n) Art.twine(u, way, k, n);
      bauble(c, s, p[n], 1);
      const tail = Math.min(k, 13 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.1)));
      c.lineCap = 'round';
      for (let q = 0; q < 9; q++) { const a = k - tail * (1 - q / 9), b = k - tail * (1 - (q + 1) / 9); if (b - a < 0.02) continue; Art.trace(c, p, Math.max(0, a), b); c.strokeStyle = q % 2 ? alpha('#FFD25E', 0.12 + q * 0.08) : alpha(mix(hex, '#FFFFFF', 0.35), 0.1 + q * 0.08); c.lineWidth = s.r * (0.25 + q * 0.16); c.stroke(); }
      for (let q = 0; q < 5; q++) { const b = k - 3 - q * 3.1; if (b < 0) break; const d = Art.pointAt(p, b), j = Math.sin(b * 2.3 + q) * s.r * 0.7; c.fillStyle = q % 2 ? '#F2A900' : hex; Art.starPath(c, d[0] + j, d[1] - j * 0.7, s.r * (0.34 - q * 0.05), 0.35, 4); c.fill(); }
      bauble(c, s, at, 1.0001);
    });
  }
  function arrive(s, at) {
    Sound.note(index, arrived++); garland(); glitter(s, at);
    if (game.status === 'won') { const wait = calm() ? 60 : 420; later(wait, () => { if (!running('run')) go('won'); }); }
  }
  function glitter(s, at) {
    const t0 = performance.now(), hex = COLORS[s.c], rnd = Art.random(Math.round(at[0] * 7 + at[1])), unit = 1 / view.s, few = calm();
    const bits = Array.from({ length: few ? 0 : 26 }, (_, i) => { const a = rnd() * Art.TAU, v = (70 + rnd() * 190) * unit * (0.55 + s.r / 70); return { x: Math.cos(a) * v, y: Math.sin(a) * v - 60 * unit, r: (2.2 + rnd() * 3.6) * unit, c: [hex, '#F2A900', mix(hex, '#FFFFFF', 0.45), '#FFD25E'][i % 4], spin: rnd() * 6, star: i % 3 > 0 }; });
    act('glitter', 5, (u, c, now) => {
      const t = Math.max(0, (now - t0) / (few ? 260 : 720)); if (t >= 1) return false;
      const f = Math.min(1, t * 2.4); if (f < 1) { c.strokeStyle = alpha(hex, 0.8 * (1 - f)); c.lineWidth = s.r * 0.5 * (1 - f) + 1; Art.disc(c, at[0], at[1], s.r * (1 + f * 1.5)); c.stroke(); c.fillStyle = 'rgba(255,240,190,' + 0.9 * (1 - f) + ')'; Art.disc(c, at[0], at[1], s.r * (1.1 - f * 0.5)); c.fill(); }
      const d = 1 - Math.pow(1 - t, 2.2); c.globalAlpha = Math.min(1, (1 - t) * 2.2);
      for (const b of bits) { const x = at[0] + b.x * d * 0.62, y = at[1] + b.y * d * 0.62 + 90 * unit * t * t; c.fillStyle = b.c; if (b.star) Art.starPath(c, x, y, b.r * 1.5, 0.36, 4, b.spin + t * 3); else Art.disc(c, x, y, b.r * 0.7); c.fill(); }
      c.globalAlpha = 1;
    });
  }

  function bump({ string: i, end, by, point }) {
    const s = level.strings[i], p = wayOf(s, end), hit = Art.pointAt(p, point), o = level.strings[by], ends = Rules.ends(o);
    const near = Rules.dist(ends[0], hit) <= Rules.dist(ends[1], hit) ? 0 : 1, target = ends[near], gap = Rules.dist(target, hit) || 1, toward = [(target[0] - hit[0]) / gap, (target[1] - hit[1]) / gap];
    const out = clamp(150 + lengthOf(p, point) * 0.5, 170, 640), back = clamp(out * 1.15, 280, 620), lean = 7, mine = key(i, end), theirs = key(by, near), t0 = performance.now();
    let knocked = false, shaking = false, released = false;
    const release = () => { if (!released) { released = true; bumps.delete(i); drop(mine); paintBaubles(); } };
    lift(mine); paintBaubles();
    const me = act('bump', 4, (u, c, now) => {
      const t = Math.max(0, now - t0), after = t - out;
      if (after >= 0 && !knocked) {
        knocked = true; hearts(true); Sound.knock(); try { if (navigator.vibrate) navigator.vibrate(35); } catch (e) { /* not allowed here */ }
        if (!save.seen.blocked) { save.seen.blocked = true; store(); say('An ornament is in the way. Clear it first.'); }
        if (!lifted.has(theirs) && !game.gone[by] && !calm()) { shaking = true; lift(theirs); paintBaubles(); }
      }
      if (shaking && (after > 460 || game.gone[by])) { shaking = false; drop(theirs); paintBaubles(); }
      if (!released) {
        const f = after < 0 ? Math.pow(t / out, 1.6) : 1 - (1 - Math.pow(1 - clamp(after / back, 0, 1), 3)), q = Art.pointAt(p, point * f);
        bauble(c, s, [q[0] + toward[0] * lean * f, q[1] + toward[1] * lean * f], 1.0001);
        if (after >= back) release();
      }
      if (after >= 0 && !game.gone[by]) {
        const a = Math.min(1, (1150 - after) / 350), w = shaking ? Math.sin(after / 21) * 7 * (1 - after / 460) : 0;
        if (shaking) bauble(c, o, [target[0] + toward[0] * w, target[1] + toward[1] * w], 1.0001);
        if (a > 0) { const pop = 1.34 + 0.5 * Math.pow(1 - Math.min(1, after / 220), 2); c.strokeStyle = 'rgba(255,255,255,' + a * 0.95 + ')'; c.lineWidth = 13; Art.disc(c, target[0], target[1], o.r * pop); c.stroke(); c.strokeStyle = alpha('#B8142F', a); c.lineWidth = 7; c.stroke(); }
      }
      if (after > 1150) { if (game.status === 'lost' && state === 'playing') go('lost'); return false; }
      if (game.status === 'lost' && state === 'playing' && after > back + 180 && bumps.size === 0) go('lost');
    });
    bumps.set(i, () => { if (shaking) { shaking = false; drop(theirs); } release(); me.over = true; });
  }

  /* ------------------------------------------------------------------ choosing with a finger, a mouse or the keyboard */

  function pick(px, py) {
    const at = [(px - view.ox) / view.s, (py - view.oy) / view.s]; let best = null, score = Infinity;
    level.strings.forEach((s, i) => { if (!game.gone[i]) Rules.ends(s).forEach((e, end) => { const d = Rules.dist(e, at); if (d <= Math.max(34 / view.s, s.r * 1.15) && d - s.r < score) { score = d - s.r; best = { string: i, end }; } }); });
    if (best) return best;
    level.strings.forEach((s, i) => {
      if (game.gone[i]) return; const d = Rules.distToPath(at, s.p); if (d > 20 / view.s || d >= score) return;
      let k = 0; s.p.forEach((q, j) => { if (Rules.dist(q, at) < Rules.dist(s.p[k], at)) k = j; });
      score = d; best = { string: i, end: k * 2 < s.p.length - 1 ? 0 : 1 };
    });
    return best;
  }
  function choosing() {
    const c = (press && press.choice) || cursor; stage.classList.toggle('choosing', !!c);
    if (c && !running('choice')) act('choice', 2, (u, o) => {
      const now = (press && press.choice) || cursor; if (!now || state !== 'playing' || game.gone[now.string]) return false;
      light(u, o, now.string, 1, 1.17, now.end); return 'rest';
    });
    wake();
  }
  /* A whole string lit up with both its ornaments, and whatever sits on it kept visible. */
  function light(u, o, i, power, grow) {
    const s = level.strings[i], n = s.p.length - 1; u.lineCap = u.lineJoin = 'round';
    Art.trace(u, s.p, 0, n); u.strokeStyle = 'rgba(255,190,60,' + 0.4 * power + ')'; u.lineWidth = 46; u.stroke(); u.strokeStyle = 'rgba(255,250,232,' + 0.95 * power + ')'; u.lineWidth = 27; u.stroke();
    Art.twine(u, s, 0, n);
    for (const j of Rules.blockersOf(game, i)) Rules.ends(level.strings[j]).forEach((e, end) => { if (!lifted.has(key(j, end)) && Rules.distToPath(e, s.p) < level.strings[j].r) bauble(o, level.strings[j], e, 1); });
    Rules.ends(s).forEach((e, end) => { if (lifted.has(key(i, end))) return; o.fillStyle = 'rgba(255,198,58,' + 0.55 * power + ')'; Art.disc(o, e[0], e[1], s.r * grow + 13); o.fill(); bauble(o, s, e, grow); });
  }
  const local = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  board.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (press || (e.pointerType === 'mouse' && e.button)) return;
    if (state === 'intro') go('playing');
    if (state !== 'playing') return;
    const [x, y] = local(e); cursor = null; press = { id: e.pointerId, x, y, moved: false, choice: pick(x, y) };
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ }
    choosing();
  });
  board.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const [x, y] = local(e); if (!press.moved && Math.hypot(x - press.x, y - press.y) < 9) return; // a finger always rolls a little
    press.moved = true; press.choice = pick(x, y); choosing();
  });
  const letGo = (playIt) => (e) => { if (!press || e.pointerId !== press.id) return; const c = press.choice; press = null; choosing(); if (playIt && c && state === 'playing') play(c.string, c.end); };
  board.addEventListener('pointerup', letGo(true)); board.addEventListener('pointercancel', letGo(false)); board.addEventListener('lostpointercapture', letGo(false));
  board.addEventListener('keydown', (e) => {
    if (state !== 'playing' || !game.left) return; const left = level.strings.flatMap((_, i) => (game.gone[i] ? [] : [i])), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { const at = cursor ? left.indexOf(cursor.string) : step > 0 ? -1 : 0; cursor = { string: left[(at + step + left.length) % left.length], end: 0 }; choosing(); } else if ((e.key === 'Enter' || e.key === ' ') && cursor) { const c = cursor; play(c.string, c.end); choosing(); } else if (e.key === 'Escape') { cursor = null; choosing(); } else return;
    e.preventDefault();
  });
  board.addEventListener('blur', () => { cursor = null; if (state === 'playing') choosing(); });
  for (const type of ['touchstart', 'touchmove', 'contextmenu', 'dblclick']) board.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  /* ------------------------------------------------------------------ the bars */

  let shownHearts = 0;
  function hearts(hit) {
    const el = $('hearts'); shownHearts = hit ? Math.max(0, shownHearts - 1) : game.hearts;
    if (!el.children.length) el.innerHTML = '<span><svg><use href="#i-heart"/></svg></span>'.repeat(Rules.HEARTS);
    [...el.children].forEach((h, i) => { h.classList.toggle('out', i >= shownHearts); h.classList.toggle('hit', !!hit && i === shownHearts); });
    el.setAttribute('aria-label', shownHearts + (shownHearts === 1 ? ' heart' : ' hearts') + ' left');
  }
  function hints() { $('hints').textContent = game.hints; $('hint').disabled = !game.hints && hinted === null; $('hint').setAttribute('aria-label', 'Hint, ' + game.hints + ' left'); }
  function garland() {
    const el = $('garland'), w = el.clientWidth, h = el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 3), total = level.strings.length, done = arrived; if (!w) return;
    el.setAttribute('aria-valuemax', total); el.setAttribute('aria-valuenow', done);
    el.width = w * dpr; el.height = h * dpr; const c = el.getContext('2d'); c.scale(dpr, dpr);
    const count = Math.min(total, Math.floor((w - 12) / 8.6)), swags = Math.max(2, Math.round(w / 90)), at = (t) => { const u = (t * swags) % 1; return [6 + t * (w - 12), h * 0.3 + Math.sin(Math.PI * (t === 1 ? 0 : u)) * h * 0.26]; };
    c.lineCap = 'round'; c.strokeStyle = '#2C7A58'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 120; i++) { const q = at(i / 120); c[i ? 'lineTo' : 'moveTo'](q[0], q[1]); } c.stroke();
    for (let i = 0; i < count; i++) {
      const [x, y] = at((i + 0.5) / count), lit = i < Math.floor((done / total) * count + 1e-6), r = Math.min(4.4, ((w - 12) / count) * 0.36);
      if (lit) { const hex = COLORS[[2, 0, 1, 3][i % 4]]; c.drawImage(Art.glowSprite(hex, 30), x - r * 3, y + r - r * 3, r * 6, r * 6); c.fillStyle = hex; } else c.fillStyle = '#B9CCD6';
      Art.disc(c, x, y + r, r); c.fill(); if (lit) { c.fillStyle = 'rgba(255,255,255,.85)'; Art.disc(c, x - r * 0.3, y + r * 0.7, r * 0.33); c.fill(); }
    }
  }
  let hush = 0;
  function say(words, stay) { clearTimeout(hush); const t = $('tip'); if (words) t.textContent = words; t.classList.toggle('on', !!words); if (words && !stay) hush = setTimeout(() => t.classList.remove('on'), 4200); }

  function hint() {
    if (state === 'intro') go('playing');
    if (state !== 'playing' || hinted !== null) return;
    const i = Rules.hint(game); if (i === null || i === undefined) return;
    hinted = i; hints(); const t0 = performance.now();
    act('hint', 1, (u, c, now) => { if (hinted !== i || game.gone[i]) return false; const wave = calm() ? 0.8 : 0.5 - 0.5 * Math.cos((now - t0) / 260); light(u, c, i, 0.25 + 0.75 * wave, 1 + 0.15 * wave); return calm() ? 'rest' : true; });
  }
  /* Starting over throws work away, so with work done it asks for a second tap. */
  const armed = () => $('again').classList.contains('sure');
  function disarm() { $('again').classList.remove('sure'); }
  function startOver() {
    if (state === 'playing' && game.left < level.strings.length && !armed()) { $('again').classList.add('sure'); say('Tap again to start this picture over.'); later(3200, disarm); return; }
    if (state !== 'playing' && state !== 'lost') return;
    resumable = false; go('intro', index);
  }

  /* ------------------------------------------------------------------ the lights come on */

  function lightUp(atOnce) {
    stop('lights'); lifted.clear(); bumps.clear(); wipe(strings); wipe(baubles);
    const px = view.s * view.dpr, sheets = [0, 1, 2].map(() => { const c = Art.canvas(over.canvas.width, over.canvas.height).getContext('2d'); picture(c); return c; });
    const parts = level.strings.map((s, i) => ({ s, bulbs: Art.bulbs(s, i), low: Math.max(...s.p.map((q) => q[1])), baked: false })).sort((a, b) => b.low - a.low);
    const each = 620, spread = clamp(500 + parts.length * 55, 700, 2100), t0 = performance.now() + (atOnce || calm() ? -1e5 : 520); let shown = atOnce;
    const bake = (p) => { p.baked = true; Art.wire(sheets[0], p.s, 0, p.s.p.length - 1); for (const b of p.bulbs) { Art.bulb(sheets[0], p.s, b, 0.6, px); Art.bulb(sheets[1 + b.group], p.s, b, 0.85, px); } };
    if (!atOnce) later(calm() ? 100 : 700, () => Sound.carol(index));
    act('lights', 0, (u, c, now) => {
      const t = now - t0, twinkle = !calm(); let all = true;
      parts.forEach((p, i) => { if (!p.baked && t - (spread * i) / parts.length >= each) bake(p); });
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(sheets[0].canvas, 0, 0);
      [1, 2].forEach((k) => { c.globalAlpha = twinkle ? 0.52 + 0.48 * Math.sin(now / (k === 1 ? 620 : 830) + k * 2) : 0.8; c.drawImage(sheets[k].canvas, 0, 0); }); c.globalAlpha = 1; picture(c);
      parts.forEach((p, i) => {
        if (p.baked) return; all = false; const f = clamp((t - (spread * i) / parts.length) / each, 0, 1); if (!f) return;
        const n = p.s.p.length - 1, k = n * (1 - Math.pow(1 - f, 1.7)); Art.wire(c, p.s, 0, k); for (const b of p.bulbs) if (b.k <= k) Art.bulb(c, p.s, b, 1, px);
        const q = Art.pointAt(p.s.p, k); c.fillStyle = '#FFF6D8'; Art.starPath(c, q[0], q[1], 30, 0.22, 4, now / 300); c.fill();
      });
      if (all && !shown) { shown = true; showWon(); }
      return twinkle || !all ? true : 'rest';
    });
    if (atOnce) showWon();
  }
  function showWon() {
    document.body.classList.add('lit'); $('next').focus({ preventScroll: true });
    if (index === LAST) later(5200, () => go('letter'));
  }
  function drawStar() { const el = $('starArt'); el.width = el.height = 72; const c = el.getContext('2d'); Art.goldStar(c, 36, 37, 25); }
  function onward() { if (state === 'won') { if (index === LAST) go('letter'); else go('intro', index + 1); } }

  /* ------------------------------------------------------------------ the house */

  let plan = null;
  const inset = () => { const s = getComputedStyle(document.documentElement), v = (n) => parseFloat(s.getPropertyValue(n)) || 0; return { top: v('--t'), right: v('--r'), bottom: v('--b'), left: v('--l') }; };
  function showHouse(just) {
    const W = document.body.clientWidth, H = document.body.clientHeight, name = String(GIFT.herName || '').trim(), el = $('houseArt'), next = nextWindow();
    plan = Art.houseLayout(W, H, inset(), !!name);
    const dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(7e6 / (W * plan.height))), looks = plan.windows.map((_, i) => ({ status: save.done[i] ? 'done' : LEVELS[i] && isOpen(i) ? 'next' : 'locked', perfect: !!(save.done[i] && save.done[i].perfect) }));
    el.width = Math.round(W * dpr); el.height = Math.round(plan.height * dpr); el.style.width = W + 'px'; el.style.height = plan.height + 'px'; $('house').style.height = plan.height + 'px';
    const c = el.getContext('2d'); c.scale(dpr, dpr); Art.house(c, plan, looks, LEVELS);
    const her = $('forHer'); her.hidden = !name; her.textContent = 'for ' + name; personal(her); her.style.left = plan.forAt.x + 'px'; her.style.top = plan.forAt.y + 'px';
    const holder = $('windows'); if (!holder.children.length) looks.forEach((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.addEventListener('click', () => { Sound.button(); go('intro', i); }); holder.append(b); });
    [...holder.children].forEach((b, i) => {
      const r = plan.windows[i].cell, k = looks[i]; b.style.cssText = 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
      b.className = 'window ' + (i === next ? 'next' : k.status === 'done' ? 'done' : k.status) + (i === just ? ' just' : ''); b.disabled = k.status === 'locked';
      b.setAttribute('aria-label', 'Window ' + (i + 1) + (k.status === 'done' ? ', ' + LEVELS[i].name + ', finished' + (k.perfect ? ' with a gold star' : '') : k.status === 'next' ? ', open' : ', still closed'));
    });
    const some = Object.keys(save.done).length; $('playWord').textContent = next < 0 ? 'Open your letter' : some ? 'Continue' : 'Play'; $('playWhere').textContent = next < 0 ? '' : 'Window ' + (next + 1); $('playWhere').hidden = next < 0;
    const look = plan.windows[next < 0 ? 0 : next].cell, scroller = $('scroller'), low = look.y + look.h + plan.bank + 12; // keep the next window in sight
    if (just !== 'keep') scroller.scrollTop = next < 0 || low < H ? 0 : low - H;
  }
  function onPlay() { Sound.button(); const next = nextWindow(); if (next < 0) go('letter'); else go('intro', next); }

  function writeLetter() {
    const el = $('letterText'), her = String(GIFT.herName || '').trim(), hello = String(GIFT.greeting || '').trim() || (her && 'Dear ' + her + ','), from = String(GIFT.from || '').trim(), lines = [].concat(GIFT.letter || []).map(String).filter(Boolean); el.textContent = '';
    const add = (words, kind) => { const p = document.createElement('p'); p.textContent = words; if (kind) p.className = kind; p.style.animationDelay = 0.5 + el.children.length * 0.55 + 's'; el.append(p); };
    if (hello) add(hello, 'dear'); lines.forEach((l) => add(l)); if (from) add(from, 'from'); personal(el);
    $('letter').querySelector('.paper').scrollTop = 0;
  }

  /* ------------------------------------------------------------------ sky, snow and chimney smoke */

  const snow = $('snow').getContext('2d'); let flakes = [], flake = null, snowFrom = 0, cleared = true, lastSnow = 0;
  function paintSky() {
    const W = document.body.clientWidth, H = document.body.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const moon = W / H > 1.12 ? { x: W * 0.115 + 22, y: H * 0.17, r: clamp(H * 0.045, 17, 38) } : null; // upright, the roof and the bars need that corner
    for (const mood of ['day', 'dusk', 'night']) { const el = $(mood); el.width = W * dpr; el.height = H * dpr; const c = el.getContext('2d'); c.scale(dpr, dpr); Art.scenery(c, W, H, mood, mood === 'night' ? moon : null); }
    snow.canvas.width = W; snow.canvas.height = H; cleared = true;
    flake = Art.canvas(24, 24); const f = flake.getContext('2d'), g = f.createRadialGradient(12, 12, 0, 12, 12, 12); g.addColorStop(0, '#fff'); g.addColorStop(0.55, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); f.fillStyle = g; f.fillRect(0, 0, 24, 24);
    const rnd = Art.random(9); flakes = Array.from({ length: clamp(Math.round((W * H) / 7000), 30, 110) }, () => { const d = rnd(); return { x: rnd() * W, y: rnd() * H, r: 1.4 + d * 3, v: 16 + d * 34, sway: 8 + rnd() * 18, turn: rnd() * 6, a: 0.45 + d * 0.5 }; });
  }
  function drawWeather(now) {
    const falling = !calm() && (state === 'home' || state === 'letter' || state === 'won'), W = snow.canvas.width, H = snow.canvas.height;
    if (!falling) { if (!cleared) { snow.clearRect(0, 0, W, H); cleared = true; } snowFrom = 0; return false; }
    if (!snowFrom) { snowFrom = now; lastSnow = now; }
    const dt = Math.min(0.05, (now - lastSnow) / 1000), fade = clamp((now - snowFrom) / 1200, 0, 1); lastSnow = now; cleared = false; snow.clearRect(0, 0, W, H);
    if (state === 'home') {
      const top = plan.chimney.y - $('scroller').scrollTop; if (top > -40) for (let i = 0; i < 6; i++) { const t = (now / 5200 + i / 6) % 1, r = 5 + t * 20; snow.globalAlpha = 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.04)); snow.drawImage(flake, plan.chimney.x + plan.chimney.w / 2 + Math.sin(t * 5 + i) * 7 + t * 26 - r, top - 12 - t * 74 - r, r * 2, r * 2); }
    }
    for (const f of flakes) { f.y += f.v * dt; f.turn += dt; if (f.y > H + 8) f.y = -8; const x = f.x + Math.sin(f.turn * 0.8) * f.sway; snow.globalAlpha = f.a * fade; snow.drawImage(flake, x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
    snow.globalAlpha = 1; return true;
  }

  /* ------------------------------------------------------------------ wiring */

  function sound() { for (const id of ['homeSound', 'gameSound']) { $(id).setAttribute('aria-pressed', Sound.on); $(id).querySelector('use').setAttribute('href', Sound.on ? '#i-sound' : '#i-mute'); } }
  function toggleSound() { Sound.on = !Sound.on; Sound.unlock(); save.sound = Sound.on; store(); sound(); Sound.button(); }
  const tap = (id, f) => $(id).addEventListener('click', f), withTinkle = (f) => () => { Sound.button(); f(); };
  tap('homeSound', toggleSound); tap('gameSound', toggleSound); tap('play', onPlay);
  tap('back', withTinkle(() => { resumable = state === 'playing'; go('home', state === 'won' ? index : null); }));
  tap('hint', withTinkle(hint)); tap('again', withTinkle(startOver)); tap('startOver', withTinkle(startOver)); tap('next', withTinkle(onward));
  tap('keepGoing', withTinkle(() => { Rules.revive(game); go('playing'); })); tap('closeLetter', withTinkle(() => go('home')));
  document.addEventListener('keydown', (e) => { Sound.unlock(); if (e.key === 'Escape' && state === 'letter') go('home'); });
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(type, () => Sound.unlock(), { capture: true, passive: true });

  let size = '', due = 0;
  function layout() {
    due = 0; const now = [document.body.clientWidth, document.body.clientHeight, window.devicePixelRatio].join('x'), fresh = now !== size; size = now;
    if (fresh) { paintSky(); if (state === 'home' || state === 'letter') showHouse('keep'); }
    if (level && VISIBLE.game.concat('lost').includes(state) && (fresh || stage.clientWidth !== view.w || stage.clientHeight !== view.h)) { fit(); garland(); if (state === 'won') lightUp(document.body.classList.contains('lit')); else paintBoard(); }
    wake();
  }
  const relayout = () => { if (!due) due = requestAnimationFrame(layout); };
  window.addEventListener('resize', relayout); window.addEventListener('orientationchange', relayout); if (window.ResizeObserver) new ResizeObserver(relayout).observe(stage);
  calmQuery.addEventListener && calmQuery.addEventListener('change', wake);

  Sound.on = save.sound; sound(); layout(); go('home');

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {}); // offline play

  if (TEST) window.TT = {
    get game() { return game; }, get state() { return state; }, view,
    start(i) { if (state === 'letter' || state === 'playing' || state === 'lost') resumable = false; go('intro', i); },
    /* Clears one free string after another until the picture is won. */
    autoplay(pause) { return new Promise((done) => { const step = () => { if (state === 'playing') { const i = Rules.freeStrings(game)[0]; if (i !== undefined) play(i, i % 2); } else if (state !== 'intro') return done(state); setTimeout(step, pause || 110); }; step(); }); },
  };
})();
