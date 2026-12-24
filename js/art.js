/* Everything drawn on a canvas: ornaments, twine, fairy lights, scenery, the house, the icon.
   Pure drawing. Nothing in here knows about screens, progress or input. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const COLORS = ['#D7263D', '#1E8F5A', '#F2A900', '#2D9CDB', '#7B3FA0', '#F26DAA', '#F26B21', '#24407A'];
  /* The same eight as light at night, where plum and midnight would drown. */
  const LIGHTS = ['#FF5D5F', '#52E092', '#FFC63A', '#6FD0FF', '#C98CFF', '#FF9FD0', '#FF9548', '#86A8FF'];
  const FONT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", "Varela Round", Nunito, Quicksand, "Baloo 2", system-ui, sans-serif';

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const alpha = (h, a) => 'rgba(' + rgb(h).join(',') + ',' + a + ')';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function random(seed) {
    return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  function box(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function starPath(c, x, y, r, inner, points, turn) {
    c.beginPath();
    for (let i = 0; i < points * 2; i++) { const a = (turn || 0) - Math.PI / 2 + (i * Math.PI) / points, q = i % 2 ? r * inner : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath();
  }
  function heartPath(c, x, y, r) {
    c.beginPath(); c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.85, y - r * 1.15, x, y - r * 0.38);
    c.bezierCurveTo(x + r * 0.85, y - r * 1.15, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); c.closePath();
  }

  /* ------------------------------------------------------------------ ornaments */

  /* One mark per colour, r is the ornament radius. Bold enough to read at 9 px, with
     finer extras only from 15 px on. */
  const MARKS = [
    (c, r, big) => { c.fillRect(-r, -r * 0.27, r * 2, r * 0.54); if (big) { c.fillStyle = COLORS[0]; for (let i = -2; i <= 2; i++) { disc(c, i * r * 0.42, 0, r * 0.13); c.fill(); } } },
    (c, r) => { c.lineWidth = r * 0.3; c.rotate(-0.7); for (const x of [-0.66, 0, 0.66]) { c.beginPath(); c.moveTo(x * r, -r * 1.2); c.lineTo(x * r, r * 1.2); c.stroke(); } },
    (c, r) => { starPath(c, 0, r * 0.04, r * 0.74, 0.46, 5); c.fill(); },
    (c, r, big) => {
      c.lineWidth = r * (big ? 0.13 : 0.2);
      for (let i = 0; i < 6; i++) {
        c.save(); c.rotate((i * Math.PI) / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.72);
        if (big) { c.moveTo(-r * 0.19, -r * 0.62); c.lineTo(0, -r * 0.42); c.lineTo(r * 0.19, -r * 0.62); }
        c.stroke(); c.restore();
      }
    },
    (c, r, big) => {
      c.lineWidth = r * 0.24; c.lineJoin = 'miter';
      for (const y of big ? [-0.42, 0.3] : [0]) { c.beginPath(); for (let i = -3; i <= 3; i++) c[i === -3 ? 'moveTo' : 'lineTo'](i * r * 0.36, y * r + (i % 2 ? -1 : 1) * r * (big ? 0.2 : 0.27)); c.stroke(); }
    },
    (c, r) => { heartPath(c, 0, r * 0.04, r * 0.62); c.fill(); },
    (c, r, big) => { c.lineWidth = r * (big ? 0.15 : 0.2); disc(c, 0, 0, r * 0.6); c.stroke(); disc(c, 0, 0, r * 0.22); c.fill(); if (big) { disc(c, 0, 0, r * 0.86); c.lineWidth = r * 0.06; c.stroke(); } },
    (c, r) => { for (const [x, y] of [[-0.42, -0.42], [0.42, -0.42], [0, 0], [-0.42, 0.42], [0.42, 0.42]]) { disc(c, x * r, y * r, r * 0.17); c.fill(); } },
  ];
  const MARK_COLOR = ['#FFF4EC', '#F3FFF4', '#8A2F0A', '#FFFFFF', '#FBE9FF', '#A00F4B', '#FFF6E6', '#FFE9A8'];

  function ornament(c, x, y, r, color) {
    const base = COLORS[color], big = r >= 15, dark = color === 2 ? '#8F3D00' : '#1B0714', veil = color === 2 ? '120,48,0' : '30,6,20';
    c.save(); c.translate(x, y);
    const shade = c.createRadialGradient(r * 0.16, r * 0.34, r * 0.5, r * 0.16, r * 0.34, r * 1.36);
    shade.addColorStop(0, 'rgba(52,34,48,.5)'); shade.addColorStop(1, 'rgba(52,34,48,0)');
    c.fillStyle = shade; disc(c, r * 0.16, r * 0.34, r * 1.36); c.fill();
    const rim = Math.max(1.1, r * 0.1), capW = r * 0.62, capH = r * 0.34;
    c.fillStyle = 'rgba(255,255,255,.95)';
    box(c, -capW / 2 - rim, -r - capH * 0.75 - rim, capW + rim * 2, capH + rim * 2, rim * 1.5); c.fill();
    disc(c, 0, 0, r + rim); c.fill();
    const cap = c.createLinearGradient(-capW / 2, 0, capW / 2, 0);
    cap.addColorStop(0, '#B87A12'); cap.addColorStop(0.4, '#FFE08A'); cap.addColorStop(1, '#A86A0C');
    c.fillStyle = cap; box(c, -capW / 2, -r - capH * 0.75, capW, capH + 1, r * 0.08); c.fill();
    const glass = c.createRadialGradient(-r * 0.36, -r * 0.42, r * 0.08, 0, 0, r * 1.04);
    glass.addColorStop(0, mix(base, '#FFFFFF', 0.42)); glass.addColorStop(0.42, base); glass.addColorStop(1, mix(base, dark, 0.4));
    c.fillStyle = glass; disc(c, 0, 0, r); c.fill();
    c.save(); disc(c, 0, 0, r * 0.98); c.clip();
    c.fillStyle = c.strokeStyle = MARK_COLOR[color]; c.lineCap = 'butt';
    MARKS[color](c, r, big);
    c.restore();
    const depth = c.createRadialGradient(-r * 0.28, -r * 0.34, r * 0.45, 0, 0, r);
    depth.addColorStop(0, 'rgba(' + veil + ',0)'); depth.addColorStop(0.75, 'rgba(' + veil + ',.08)'); depth.addColorStop(1, 'rgba(' + veil + ',.4)');
    c.fillStyle = depth; disc(c, 0, 0, r); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = r * 0.09; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, r * 0.82, 0.35, 1.25); c.stroke();
    c.save(); c.translate(-r * 0.4, -r * 0.46); c.rotate(-0.72); c.scale(1, 0.56);
    c.fillStyle = 'rgba(255,255,255,.88)'; disc(c, 0, 0, r * 0.28); c.fill(); c.restore();
    c.restore();
  }

  const sprites = new Map();
  /* Pre-rendered things, keyed by what they look like. `draw` gets a context centred in the sprite. */
  function sprite(key, half, draw) {
    let s = sprites.get(key);
    if (!s) {
      if (sprites.size > 160) sprites.clear();
      s = canvas(half * 2, half * 2); const c = s.getContext('2d'); c.translate(s.width / 2, s.height / 2); draw(c); sprites.set(key, s);
    }
    return s;
  }
  /* r in device pixels */
  function ornamentSprite(color, r) { r = Math.round(r * 2) / 2; return sprite('o' + color + '|' + r, Math.ceil(r * 1.7) + 2, (c) => ornament(c, 0, 0, r, color)); }
  function glowSprite(hex, r) {
    r = Math.ceil(r);
    return sprite('g' + hex + '|' + r, r, (c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, alpha(hex, 0.85)); g.addColorStop(0.22, alpha(hex, 0.42)); g.addColorStop(0.55, alpha(hex, 0.12)); g.addColorStop(1, alpha(hex, 0));
      c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
    });
  }

  /* ------------------------------------------------------------------ twine */

  /* Where a string is at float index k, and the piece of it from a to b as a path. */
  function pointAt(p, k) {
    k = clamp(k, 0, p.length - 1); const i = Math.min(p.length - 2, Math.floor(k)), t = k - i;
    return [lerp(p[i][0], p[i + 1][0], t), lerp(p[i][1], p[i + 1][1], t)];
  }
  function trace(c, p, a, b) {
    const s = pointAt(p, a), e = pointAt(p, b);
    c.beginPath(); c.moveTo(s[0], s[1]);
    for (let i = Math.floor(a) + 1; i < b; i++) { const q = i + 1 < b ? p[i + 1] : e; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); }
    c.lineTo(e[0], e[1]);
  }
  /* Strokes whatever path `draw` lays down as twine. w is the width in the current units. */
  function twineStroke(c, draw, hex, w, plain) {
    c.lineCap = c.lineJoin = 'round';
    draw(); c.strokeStyle = 'rgba(255,255,255,.93)'; c.lineWidth = w * 1.75; c.stroke();
    c.strokeStyle = mix(hex, '#200A18', 0.32); c.lineWidth = w * 1.12; c.stroke();
    c.strokeStyle = hex; c.lineWidth = w * 0.82; c.stroke();
    if (plain) return;
    c.lineCap = 'butt'; c.setLineDash([w * 0.5, w * 0.85]);
    c.strokeStyle = alpha(mix(hex, '#FFFFFF', 0.62), 0.62); c.lineWidth = w * 0.6; c.stroke();
    c.setLineDash([]); c.lineCap = 'round';
    c.save(); c.translate(-w * 0.2, -w * 0.24); draw(); c.strokeStyle = alpha('#FFFFFF', 0.38); c.lineWidth = w * 0.2; c.stroke(); c.restore();
  }
  const twine = (c, s, a, b, plain) => twineStroke(c, () => trace(c, s.p, a, b), COLORS[s.c], 9.5, plain);

  function bounds(level) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (q, r) => { x0 = Math.min(x0, q[0] - r); y0 = Math.min(y0, q[1] - r); x1 = Math.max(x1, q[0] + r); y1 = Math.max(y1, q[1] + r); };
    for (const s of level.strings) { for (const q of s.p) grow(q, 8); grow(s.p[0], s.r * 1.3); grow(s.p[s.p.length - 1], s.r * 1.3); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  /* A level as a little picture in a w x h box, for the finished windows. */
  function mini(c, level, x, y, w, h) {
    const b = bounds(level), s = Math.min(w / b.w, h / b.h);
    c.save(); c.translate(x + (w - b.w * s) / 2 - b.x * s, y + (h - b.h * s) / 2 - b.y * s); c.scale(s, s);
    c.lineCap = c.lineJoin = 'round';
    for (const t of level.strings) {
      trace(c, t.p, 0, t.p.length - 1); c.strokeStyle = mix(COLORS[t.c], '#3A0A18', 0.12); c.lineWidth = 1.9 / s; c.stroke();
      c.fillStyle = COLORS[t.c]; for (const q of [t.p[0], t.p[t.p.length - 1]]) { disc(c, q[0], q[1], Math.max(t.r * 0.9, 1.7 / s)); c.fill(); }
    }
    c.restore();
  }

  /* ------------------------------------------------------------------ fairy lights */

  /* Bulbs along a string: position, twinkle group, and whether it is one of the two big end bulbs. */
  function bulbs(s, seed) {
    const n = s.p.length - 1, step = Rules.dist(s.p[0], s.p[1]) || 14, every = 38 / step, count = Math.max(2, Math.round(n / every)), rnd = random(seed + 11);
    return Array.from({ length: count + 1 }, (_, i) => { const k = (n * i) / count; return { k, at: pointAt(s.p, k), group: rnd() < 0.5 ? 0 : 1, end: i === 0 || i === count }; });
  }
  function wire(c, s, a, b) {
    const hex = LIGHTS[s.c]; c.lineCap = c.lineJoin = 'round'; trace(c, s.p, a, b);
    c.strokeStyle = alpha(hex, 0.09); c.lineWidth = 36; c.stroke();
    c.strokeStyle = alpha(mix(hex, '#0F3238', 0.5), 0.95); c.lineWidth = 4.5; c.stroke();
  }
  function bulb(c, s, b, power, px) {
    const hex = LIGHTS[s.c], r = b.end ? Math.max(16, s.r * 0.62) : 10, g = r * (b.end ? 3.6 : 4.4), spr = glowSprite(hex, Math.min(96, g * px));
    c.globalAlpha = power; c.drawImage(spr, b.at[0] - g, b.at[1] - g, g * 2, g * 2);
    c.globalAlpha = Math.min(1, power * 1.15);
    c.fillStyle = hex; disc(c, b.at[0], b.at[1], r); c.fill();
    c.fillStyle = '#FFF8E2'; disc(c, b.at[0], b.at[1], r * 0.58); c.fill();
    c.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ scenery */

  const MOODS = {
    day: { sky: ['#C9E0EA', '#E3EEF2', '#F9F3EC'], hills: ['#DAE8EE', '#E7F0F4', '#F5F9FB'], pine: '#C3D8DB', snow: '#EEF5F8', stars: 0 },
    dusk: { sky: ['#3C5A70', '#B07C86', '#F6BC90'], hills: ['#A3A6BB', '#8896AF', '#71879F'], pine: '#55708A', snow: '#A6B2C6', stars: 0.25 },
    night: { sky: ['#0B252C', '#133E47', '#2A6469'], hills: ['#215059', '#276069', '#2F6D75'], pine: '#123B43', snow: '#5F939A', stars: 1 },
  };
  function hill(c, w, h, y, amp, seed) {
    const rnd = random(seed), a = rnd() * 6, b = rnd() * 6, f = Math.max(1, w / 700);
    const at = (x) => y + Math.sin((x / w) * 4.1 * f + a) * amp + Math.sin((x / w) * 9.3 * f + b) * amp * 0.35;
    c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, at(x)); c.lineTo(w + 8, h); c.closePath(); return at;
  }
  function pine(c, x, y, h, green, snow) {
    c.fillStyle = mix(green, '#2B1A12', 0.45); c.fillRect(x - h * 0.03, y - h * 0.1, h * 0.06, h * 0.12);
    for (let i = 3; i >= 0; i--) {
      const top = y - h + i * h * 0.19, half = h * (0.13 + i * 0.062), low = top + h * 0.34;
      c.fillStyle = mix(green, '#000000', 0.05 * (3 - i));
      c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + half * 0.4, low - h * 0.12, x + half, low);
      c.quadraticCurveTo(x + half * 0.5, low + h * 0.035, x, low + h * 0.01); c.quadraticCurveTo(x - half * 0.5, low + h * 0.035, x - half, low);
      c.quadraticCurveTo(x - half * 0.4, low - h * 0.12, x, top); c.fill();
      if (snow) {
        c.fillStyle = snow; c.beginPath(); c.moveTo(x, top - h * 0.01); c.quadraticCurveTo(x + half * 0.36, low - h * 0.15, x + half * 0.7, low - h * 0.045);
        c.quadraticCurveTo(x + half * 0.42, low - h * 0.09, x + half * 0.22, low - h * 0.1); c.quadraticCurveTo(x, low - h * 0.2, x - half * 0.2, low - h * 0.13);
        c.quadraticCurveTo(x - half * 0.42, low - h * 0.08, x - half * 0.66, low - h * 0.05); c.quadraticCurveTo(x - half * 0.34, low - h * 0.16, x, top - h * 0.01); c.fill();
      }
    }
  }
  function scenery(c, w, h, mood, moon) {
    const m = MOODS[mood], sky = c.createLinearGradient(0, 0, 0, h * 0.86), rnd = random(5);
    m.sky.forEach((k, i) => sky.addColorStop(i / 2, k)); c.fillStyle = sky; c.fillRect(0, 0, w, h);
    if (m.stars) for (let i = 0; i < Math.round((w * h) / 5200); i++) {
      const x = rnd() * w, y = rnd() ** 1.4 * h * 0.68, r = 0.5 + rnd() ** 3 * 1.5; c.fillStyle = alpha('#FFF3D6', m.stars * (0.35 + rnd() * 0.6)); disc(c, x, y, r); c.fill();
    }
    if (moon) {
      const g = c.createRadialGradient(moon.x, moon.y, moon.r * 0.6, moon.x, moon.y, moon.r * 4.2); g.addColorStop(0, 'rgba(255,240,200,.34)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = g; disc(c, moon.x, moon.y, moon.r * 4.2); c.fill(); c.fillStyle = '#FFF1CC'; disc(c, moon.x, moon.y, moon.r); c.fill();
      c.fillStyle = 'rgba(226,196,140,.38)'; for (const [x, y, r] of [[-0.3, -0.2, 0.24], [0.28, 0.24, 0.17], [0.1, -0.5, 0.11]]) { disc(c, moon.x + x * moon.r, moon.y + y * moon.r, moon.r * r); c.fill(); }
    }
    [[0.7, 0.035, 21], [0.79, 0.03, 34], [0.9, 0.022, 55]].forEach(([y, amp, seed], i) => {
      const at = hill(c, w, h, h * y, h * amp, seed); c.fillStyle = m.hills[i]; c.fill();
      if (i === 2) return;
      const trees = Math.round(w / (i ? 74 : 46));
      for (let t = 0; t < trees; t++) { const x = rnd() * w, tall = h * (i ? 0.055 : 0.034) * (0.7 + rnd() * 0.7); if (Math.sin(x * 0.013 + i * 2) > -0.15) pine(c, x, at(x) + 3, tall, m.pine, i ? m.snow : null); }
    });
  }

  /* ------------------------------------------------------------------ the title, one long piece of twine */

  const LETTERS = {
    Twinkle: { w: 306, ends: [2, -60], dot: [127, -60], d: [
      'M2,-60 C16,-73 36,-65 66,-71', 'M35,-68 C36,-48 36,-30 35,-14 C34,-3 29,0 22,-2',
      'M56,-38 C55,-14 58,0 70,0 C82,0 84,-16 84,-38 C84,-14 87,0 99,0 C111,0 113,-20 112,-38 C114,-28 120,-29 127,-38 C126,-14 127,0 138,0 C148,0 152,-18 153,-38 L153,0 C153,-22 159,-39 169,-39 C181,-39 181,-26 181,-14 C181,-4 185,0 192,0 C206,0 212,-34 212,-74 L212,0 C212,-22 218,-38 229,-38 C240,-37 238,-21 219,-19 C231,-19 230,0 243,0 C258,0 270,-34 270,-57 C270,-74 256,-75 255,-56 L255,-15 C255,-4 260,0 267,0 C282,0 299,-16 298,-28 C297,-39 287,-41 281,-37 C271,-31 270,-12 278,-5 C286,2 298,0 306,-9'] },
    Twine: { w: 292, ends: [286, -22], dot: [127, -60], d: [
      'M2,-64 C16,-73 36,-65 66,-71', 'M35,-68 C36,-48 36,-30 35,-14 C34,-3 29,0 22,-2',
      'M56,-38 C55,-14 58,0 70,0 C82,0 84,-16 84,-38 C84,-14 87,0 99,0 C111,0 113,-20 112,-38 C114,-28 120,-29 127,-38 C126,-14 127,0 138,0 C148,0 152,-18 153,-38 L153,0 C153,-22 159,-39 169,-39 C181,-39 181,-26 181,-14 C181,-4 185,0 192,0 C207,0 224,-16 223,-28 C222,-39 212,-41 206,-37 C196,-31 195,-12 203,-5 C213,3 228,-1 238,-10 C250,-21 260,-2 270,-6 C279,-9 281,-15 286,-22'] },
  };
  function word(c, name, x, y, s) {
    const L = LETTERS[name], hex = '#B8142F'; c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = c.lineJoin = 'round';
    const paths = L.d.map((d) => new Path2D(d)), all = (f) => paths.forEach(f);
    c.save(); c.translate(1.5, 4.5); c.strokeStyle = 'rgba(120,152,172,.45)'; c.lineWidth = 11; all((p) => c.stroke(p)); c.restore();
    c.strokeStyle = '#7A0B1F'; c.lineWidth = 10.5; all((p) => c.stroke(p));
    c.strokeStyle = hex; c.lineWidth = 8.4; all((p) => c.stroke(p));
    c.lineCap = 'butt'; c.setLineDash([3.6, 5.4]); c.strokeStyle = 'rgba(255,190,190,.55)'; c.lineWidth = 5.4; all((p) => c.stroke(p)); c.setLineDash([]);
    c.lineCap = 'round'; c.translate(-1.5, -1.9); c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 1.8; all((p) => c.stroke(p)); c.translate(1.5, 1.9);
    ornament(c, L.dot[0], L.dot[1], 7.5, 2);
    c.restore();
    return [x + L.ends[0] * s, y + L.ends[1] * s, 10.5 * s];
  }

  /* ------------------------------------------------------------------ the advent house */

  /* Where everything on the house goes for a given screen. Drawing and buttons both use it. */
  function houseLayout(W, H, safe, named) {
    const wide = W >= 620 && W / H > 1.12, tablet = !wide && W >= 620;
    const plan = wide ? { cols: 9, door: 3, tall: 1 } : tablet ? { cols: 5, door: 1, tall: 1 } : { cols: 4, door: 2, tall: 2 };
    const rows = (24 + plan.door * plan.tall) / plan.cols, short = H < 480;
    const edge = wide ? Math.max(18 + Math.max(safe.left, safe.right), (W - Math.min(W * 0.8, 1320)) / 2) : tablet ? Math.max(34, W * 0.07) : 13;
    const fx = edge, fw = W - edge * 2, pad = wide ? 16 : tablet ? 18 : 8, cell = (fw - pad * 2) / plan.cols;
    const sky = safe.top + (short ? 34 : clamp(H * 0.075, 44, 96)), bank = (short ? 74 : 104) + safe.bottom * 0.6, eave = short ? 22 : 30;
    const twoLines = plan.cols === 4, nameRoom = !named ? 0 : twoLines ? 32 : 20, roof = (twoLines ? 158 : short ? 92 : clamp(H * 0.19, 120, 200)) + nameRoom;
    const foot = 12, spare = (H - sky - roof - eave - foot - bank) / rows;
    const row = clamp(spare, Math.max(short ? 82 : 88, Math.min(cell * 1.04, 104)), cell * 1.28);
    const top = sky + roof + eave, bottom = top + row * rows + foot;
    const winH = row - (row > 110 ? 32 : 24), winW = Math.min(cell - (cell > 100 ? 30 : 19), winH * 0.86);
    const windows = [], start = Math.floor((plan.cols - plan.door) / 2);
    for (let r = 0; r < rows; r++) for (let k = 0; k < plan.cols; k++) {
      if (r >= rows - plan.tall && k >= start && k < start + plan.door) continue;
      const x = fx + pad + k * cell, y = top + r * row;
      windows.push({ x: x + (cell - winW) / 2, y: y + (row - winH) / 2, w: winW, h: winH, cell: { x: x + 2, y: y + 2, w: cell - 4, h: row - 4 } });
    }
    return {
      W, H, sky, roof: { y0: sky, y1: sky + roof, over: wide || tablet ? 26 : 10, top: twoLines ? 0.17 : wide ? 0.12 : 0.15 }, eave, facade: { x: fx, y: sky + roof, w: fw, h: bottom - sky - roof },
      floor: top + row * (rows - plan.tall), door: { x: fx + pad + start * cell, y: top + row * (rows - plan.tall), w: plan.door * cell, h: row * plan.tall + foot },
      windows, bottom, bank, height: Math.max(H, bottom + bank), twoLines, nameRoom,
      chimney: { x: fx + fw * (twoLines ? 0.7 : 0.76), y: sky - (short ? 18 : 30), w: short ? 30 : clamp(W * 0.05, 36, 58) },
      forAt: { x: W / 2, y: sky + roof - (short ? 12 : 17) },
    };
  }

  /* A thick lip of snow from x0 to x1 with its top around y, bumpy above and dripping below. */
  function snowCap(c, x0, x1, y, thick, seed, shade) {
    const rnd = random(seed), n = Math.max(2, Math.round((x1 - x0) / (thick * 2.1))), step = (x1 - x0) / n;
    c.beginPath(); c.moveTo(x0, y + thick * 0.5); c.quadraticCurveTo(x0, y - thick * 0.3, x0 + step * 0.4, y - thick * 0.25);
    for (let i = 0; i < n; i++) { const a = x0 + step * (i + 0.4), b = i === n - 1 ? x1 : a + step; c.quadraticCurveTo((a + b) / 2, y - thick * (0.3 + rnd() * 0.4), i === n - 1 ? x1 - step * 0.1 : b, y - thick * 0.2); }
    c.quadraticCurveTo(x1 + thick * 0.2, y, x1, y + thick * 0.55);
    for (let i = n - 1; i >= 0; i--) { const a = x0 + step * i, drop = thick * (0.45 + rnd() * 0.75); c.quadraticCurveTo(a + step * 0.75, y + thick * 0.4 + drop, a + step * 0.45, y + thick * 0.55); c.quadraticCurveTo(a + step * 0.2, y + thick * 0.35 + drop * 0.5, a, y + thick * 0.5); }
    c.closePath();
    const g = c.createLinearGradient(0, y - thick * 0.6, 0, y + thick * 1.3); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, shade || '#C6DAE6'); c.fillStyle = g; c.fill();
  }
  /* A swag of spruce between two points, with berries and lit bulbs. */
  function garland(c, x0, y0, x1, y1, sag, thick, seed) {
    const rnd = random(seed), len = Math.hypot(x1 - x0, y1 - y0), at = (t) => [lerp(x0, x1, t), lerp(y0, y1, t) + Math.sin(Math.PI * t) * sag];
    const n = Math.round(len / (thick * 0.13)); c.lineCap = 'round';
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i / n), a = rnd() * TAU, l = thick * (0.45 + rnd() * 0.35);
      c.strokeStyle = ['#123F33', '#1D5B45', '#2C7A58', '#174D3C'][Math.floor(rnd() * 4)]; c.lineWidth = Math.max(1, thick * 0.13);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.9); c.stroke();
    }
    const m = Math.max(3, Math.round(len / (thick * 1.9)));
    for (let i = 0; i < m; i++) {
      const [x, y] = at((i + 0.5) / m), hex = ['#FFC63A', '#FF6A5E', '#FFE9A8', '#7FE0A6'][i % 4], dy = (rnd() - 0.4) * thick * 0.4, g = thick * 0.95;
      c.drawImage(glowSprite(hex, 40), x - g, y + dy - g, g * 2, g * 2); c.fillStyle = '#FFF7DC'; disc(c, x, y + dy, Math.max(1.5, thick * 0.13)); c.fill();
    }
  }

  function drawRoof(c, L) {
    const { y0, y1, over, top } = L.roof, f = L.facade, a = f.x - over, b = f.x + f.w + over, t0 = f.x + f.w * top, t1 = f.x + f.w * (1 - top), h = y1 - y0;
    const slope = (dy, grow) => {
      c.beginPath(); c.moveTo(a - grow, y1 + dy); c.bezierCurveTo(lerp(a, t0, 0.42), lerp(y1, y0, 0.24) + dy, lerp(a, t0, 0.78), lerp(y1, y0, 0.66) + dy, t0 + 4, y0 + dy + 8);
      c.quadraticCurveTo(t0 + 10, y0 + dy - 2, t0 + 26, y0 + dy - 3); c.quadraticCurveTo((t0 + t1) / 2, y0 + dy + 9, t1 - 26, y0 + dy - 3); c.quadraticCurveTo(t1 - 10, y0 + dy - 2, t1 - 4, y0 + dy + 8);
      c.bezierCurveTo(lerp(b, t1, 0.78), lerp(y1, y0, 0.66) + dy, lerp(b, t1, 0.42), lerp(y1, y0, 0.24) + dy, b + grow, y1 + dy);
    };
    const ch = L.chimney, cw = ch.w, chimneyBottom = y0 + h * 0.5;
    c.fillStyle = '#8E2A2C'; c.fillRect(ch.x, ch.y, cw, chimneyBottom - ch.y); c.strokeStyle = 'rgba(255,214,190,.28)'; c.lineWidth = 1;
    for (let y = ch.y + 6, k = 0; y < chimneyBottom; y += 8, k++) { c.beginPath(); c.moveTo(ch.x, y); c.lineTo(ch.x + cw, y); for (let x = ch.x + (k % 2 ? 6 : 13); x < ch.x + cw; x += 14) { c.moveTo(x, y); c.lineTo(x, y + 8); } c.stroke(); }
    c.fillStyle = 'rgba(30,6,20,.3)'; c.fillRect(ch.x + cw * 0.7, ch.y, cw * 0.3, chimneyBottom - ch.y);
    c.fillStyle = '#A8383A'; c.fillRect(ch.x - 4, ch.y - 5, cw + 8, 8); snowCap(c, ch.x - 6, ch.x + cw + 6, ch.y - 8, 9, 3);
    slope(9, 2); c.lineTo(b, y1 + 15); c.lineTo(a, y1 + 15); c.closePath(); c.fillStyle = '#4C1420'; c.fill();
    slope(0, 0);
    const rnd = random(8), n = Math.max(7, Math.round((b - a) / 44)), step = (b - a) / n;
    for (let i = n - 1; i >= 0; i--) { const x = a + step * i, d = 7 + rnd() * 13; c.quadraticCurveTo(x + step * 0.78, y1 + d + 4, x + step * 0.5, y1 + d * 0.55); c.quadraticCurveTo(x + step * 0.2, y1 + d * 0.1 + 5, x, y1 + (i ? 3 + rnd() * 4 : 0)); }
    c.closePath(); const g = c.createLinearGradient(0, y0, 0, y1 + 14); g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.62, '#F3F8FB'); g.addColorStop(1, '#CFE0EA'); c.fillStyle = g; c.fill();
    c.save(); c.clip();
    const side = c.createLinearGradient(a, 0, b, 0); side.addColorStop(0, 'rgba(142,178,198,.5)'); side.addColorStop(0.2, 'rgba(142,178,198,0)'); side.addColorStop(0.8, 'rgba(142,178,198,0)'); side.addColorStop(1, 'rgba(142,178,198,.55)');
    c.fillStyle = side; c.fillRect(a, y0 - 10, b - a, h + 40);
    c.lineCap = 'round'; c.strokeStyle = 'rgba(160,192,210,.34)'; c.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const x = lerp(a, b, 0.1 + rnd() * 0.8), y = lerp(y0, y1, 0.3 + rnd() * 0.6), l = 14 + rnd() * 34; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y + 7, x + l, y + 1); c.stroke(); }
    c.restore();
    return { mid: L.W / 2, a, b };
  }

  function drawTitle(c, L) {
    const { y0, y1 } = L.roof, h = y1 - y0 - L.nameRoom, twin = 5;
    if (L.twoLines) {
      const s = Math.min((L.facade.w * 0.66) / 306, h / 200), mid = L.W / 2, y = y0 + h * 0.475;
      const a = word(c, 'Twinkle', mid - 153 * s, y, s), b = word(c, 'Twine', mid - 138 * s, y + 86 * s, s);
      ornament(c, a[0], a[1], a[2], twin); ornament(c, b[0], b[1], b[2], twin);
    } else {
      const s = Math.min((L.facade.w * (L.W < 1000 && L.windows[5].y > L.windows[0].y ? 0.76 : 0.66)) / 636, h / 118), x = L.W / 2 - 318 * s, y = y0 + h * 0.52 + 34 * s;
      const a = word(c, 'Twinkle', x, y, s), b = word(c, 'Twine', x + 344 * s, y, s);
      ornament(c, a[0], a[1], a[2], twin); ornament(c, b[0], b[1], b[2], twin);
    }
  }

  function drawFacade(c, L) {
    const f = L.facade, g = c.createLinearGradient(0, f.y, 0, f.y + f.h); g.addColorStop(0, '#8F1229'); g.addColorStop(0.12, '#AE1B35'); g.addColorStop(1, '#9B152D');
    c.fillStyle = g; c.fillRect(f.x, f.y, f.w, f.h + L.bank);
    for (let y = f.y + 12; y < f.y + f.h + L.bank; y += 12) { c.fillStyle = 'rgba(58,4,20,.3)'; c.fillRect(f.x, y, f.w, 1.5); c.fillStyle = 'rgba(255,190,180,.09)'; c.fillRect(f.x, y + 1.5, f.w, 1.5); }
    const post = L.twoLines ? 6 : 11;
    for (const x of [f.x, f.x + f.w - post]) { c.fillStyle = '#F3E9E2'; c.fillRect(x, f.y, post, f.h + L.bank); c.fillStyle = 'rgba(90,30,44,.2)'; c.fillRect(x + post * 0.68, f.y, post * 0.32, f.h + L.bank); }
    const shade = c.createLinearGradient(0, f.y, 0, f.y + 46); shade.addColorStop(0, 'rgba(40,2,16,.62)'); shade.addColorStop(1, 'rgba(40,2,16,0)'); c.fillStyle = shade; c.fillRect(f.x, f.y, f.w, 46);
    c.fillStyle = '#F3E9E2'; c.fillRect(f.x - 3, L.floor - 5, f.w + 6, 6); c.fillStyle = 'rgba(60,4,20,.28)'; c.fillRect(f.x, L.floor + 1, f.w, 3); snowCap(c, f.x - 4, f.x + f.w + 4, L.floor - 7, 6, 17);
  }

  function drawDoor(c, L) {
    const d = L.door, single = d.w < 200 && d.h < 170, h = Math.min(d.h * 0.78, 176), w = Math.min(h * 0.6, d.w * 0.56), x = d.x + (d.w - w) / 2, base = d.y + d.h, y = base - h - 8;
    const glow = Math.min(d.w * 0.52, h * 1.05), light = c.createRadialGradient(d.x + d.w / 2, y + h * 0.45, 8, d.x + d.w / 2, y + h * 0.45, glow); light.addColorStop(0, 'rgba(255,204,110,.5)'); light.addColorStop(1, 'rgba(255,204,110,0)');
    c.fillStyle = light; disc(c, d.x + d.w / 2, y + h * 0.45, glow); c.fill();
    c.fillStyle = '#D9E6ED'; box(c, x - 20, base - 10, w + 40, 12, 4); c.fill(); c.fillStyle = '#F6FAFC'; box(c, x - 28, base - 2, w + 56, 30, 5); c.fill();
    const arch = (g, r) => { c.beginPath(); c.moveTo(x - g, base - 9); c.lineTo(x - g, y + r); c.quadraticCurveTo(x - g, y - g, x + w / 2, y - g); c.quadraticCurveTo(x + w + g, y - g, x + w + g, y + r); c.lineTo(x + w + g, base - 9); c.closePath(); };
    arch(7, w * 0.4); c.fillStyle = '#F3E9E2'; c.fill(); arch(0, w * 0.4);
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#2A7A5B'); g.addColorStop(1, '#17503C'); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(6,36,26,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, y + 4); c.lineTo(x + w / 2, base - 10); c.stroke();
    for (const k of [0.1, 0.58]) { box(c, x + w * k, y + h * 0.56, w * 0.32, h * 0.3, 4); c.strokeStyle = 'rgba(6,36,26,.5)'; c.stroke(); box(c, x + w * k + 1.5, y + h * 0.56 + 1.5, w * 0.32, h * 0.3, 4); c.strokeStyle = 'rgba(190,240,214,.22)'; c.stroke(); }
    const wx = x + w / 2, wy = y + h * 0.3, wr = w * 0.27, rnd = random(4); c.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const a = rnd() * TAU, r = wr * (0.72 + rnd() * 0.42), b = a + (rnd() - 0.5) * 2.4; c.strokeStyle = ['#0F3A2C', '#3A9468', '#226B4C'][i % 3]; c.lineWidth = 1.8; c.beginPath(); c.moveTo(wx + Math.cos(a) * r, wy + Math.sin(a) * r); c.lineTo(wx + Math.cos(a) * r + Math.cos(b) * wr * 0.3, wy + Math.sin(a) * r + Math.sin(b) * wr * 0.3); c.stroke(); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3; c.fillStyle = i % 2 ? '#FFD05A' : '#F0394E'; disc(c, wx + Math.cos(a) * wr * 0.94, wy + Math.sin(a) * wr * 0.94, Math.max(2, wr * 0.13)); c.fill(); }
    c.fillStyle = '#E02A43'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(wx, wy + wr); c.quadraticCurveTo(wx + s * wr * 0.75, wy + wr * 0.55, wx + s * wr * 0.66, wy + wr * 1.14); c.quadraticCurveTo(wx + s * wr * 0.3, wy + wr * 1.3, wx, wy + wr); c.fill(); } disc(c, wx, wy + wr, wr * 0.15); c.fillStyle = '#A9122B'; c.fill();
    c.fillStyle = '#FFD46B'; disc(c, x + w * 0.88, y + h * 0.52, Math.max(2.4, w * 0.04)); c.fill();
    snowCap(c, x - 15, x + w + 15, y - 9, 11, 6);
    for (const s of single ? [] : [-1, 1]) {
      const px = wx + s * (w / 2 + Math.min(34, d.w * 0.15)), ly = y + h * 0.3;
      c.drawImage(glowSprite('#FFC95C', 60), px - 30, ly - 30, 60, 60); c.fillStyle = '#3B1A16'; box(c, px - 6, ly - 10, 12, 18, 3); c.fill(); c.fillStyle = '#FFEBAE'; box(c, px - 4, ly - 7, 8, 12, 2); c.fill(); snowCap(c, px - 8, px + 8, ly - 12, 4, 9 + s);
      const ph = h * 0.52; pine(c, px + s * 3, base - 9, ph, '#1F6A4B', '#F4FAFD'); c.fillStyle = '#6E1A22'; box(c, px + s * 3 - 9, base - 12, 18, 14, 3); c.fill();
      for (let i = 0; i < 7; i++) { const t = i / 6, gx = px + s * 3 + Math.sin(i * 2.4) * ph * 0.16 * (0.3 + t), gy = base - 9 - ph * (0.86 - t * 0.66); c.drawImage(glowSprite(LIGHTS[[2, 0, 3, 5][i % 4]], 24), gx - 7, gy - 7, 14, 14); c.fillStyle = '#FFF7DC'; disc(c, gx, gy, 1.5); c.fill(); }
    }
    if (d.w > 260) for (const s of [-1, 1]) garland(c, wx + s * (w / 2 + 12), y + 4, wx + s * (d.w / 2 - 6), d.y + 14, 16, 12, 30 + s);
  }

  /* status: 'locked' | 'next' | 'done' */
  function drawWindow(c, r, number, status, level, perfect) {
    const { x, y, w, h } = r, frame = Math.max(3, w * 0.055), leaf = Math.max(5, w * 0.1);
    if (status !== 'locked') {
      const g = c.createRadialGradient(x + w / 2, y + h / 2, w * 0.3, x + w / 2, y + h / 2, w * 1.02); g.addColorStop(0, status === 'next' ? 'rgba(255,196,92,.7)' : 'rgba(255,196,92,.42)'); g.addColorStop(1, 'rgba(255,196,92,0)'); c.fillStyle = g; c.fillRect(x - w * 0.55, y - h * 0.4, w * 2.1, h * 1.8);
    }
    c.fillStyle = 'rgba(40,2,16,.35)'; box(c, x - frame, y - frame + 3, w + frame * 2, h + frame * 2 + 2, 4); c.fill();
    c.fillStyle = '#F3E9E2'; box(c, x - frame, y - frame, w + frame * 2, h + frame * 2, 4); c.fill();
    if (status === 'locked') {
      for (const s of [0, 1]) {
        const lx = x + (s * w) / 2, lw = w / 2; const g = c.createLinearGradient(lx, 0, lx + lw, 0); g.addColorStop(0, '#1C5344'); g.addColorStop(1, '#13392F'); c.fillStyle = g; c.fillRect(lx + 0.5, y, lw - 1, h);
        c.fillStyle = 'rgba(4,26,20,.42)'; for (let k = y + h * 0.1; k < y + h * 0.92; k += 5) c.fillRect(lx + lw * 0.16, k, lw * 0.68, 1.6);
        c.strokeStyle = 'rgba(150,214,190,.16)'; c.lineWidth = 1; c.strokeRect(lx + lw * 0.12, y + h * 0.06, lw * 0.76, h * 0.88);
      }
      const frost = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]; for (const [px, py] of frost) { const g = c.createRadialGradient(px, py, 0, px, py, w * 0.42); g.addColorStop(0, 'rgba(226,242,248,.5)'); g.addColorStop(1, 'rgba(226,242,248,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); }
      c.fillStyle = '#123A30'; disc(c, x + w / 2, y + h * 0.5, w * 0.27); c.fill(); c.strokeStyle = 'rgba(214,236,226,.35)'; c.lineWidth = 1.2; c.stroke();
      text(c, number, x + w / 2, y + h * 0.5, w * 0.3, '#DDEBE6');
    } else {
      const g = c.createRadialGradient(x + w / 2, y + h * 0.46, 2, x + w / 2, y + h * 0.5, h * 0.72);
      if (status === 'next') { g.addColorStop(0, '#FFF6D2'); g.addColorStop(0.55, '#FFD063'); g.addColorStop(1, '#F09A2A'); } else { g.addColorStop(0, '#FFFBEA'); g.addColorStop(0.6, '#FFEDB4'); g.addColorStop(1, '#FFC95E'); }
      c.fillStyle = g; c.fillRect(x, y, w, h);
      if (status === 'next') {
        c.fillStyle = 'rgba(243,233,226,.75)'; c.fillRect(x + w / 2 - 1.2, y, 2.4, h * 0.2); c.fillRect(x + w / 2 - 1.2, y + h * 0.8, 2.4, h * 0.2); c.fillRect(x, y + h / 2 - 1.2, w * 0.14, 2.4); c.fillRect(x + w * 0.86, y + h / 2 - 1.2, w * 0.14, 2.4);
        text(c, number, x + w / 2, y + h * 0.51, w * 0.5, '#A3122C');
      } else mini(c, level, x + w * 0.09, y + h * 0.05, w * 0.82, h * 0.88);
      for (const s of [-1, 1]) {
        const hinge = s < 0 ? x - frame : x + w + frame, tip = hinge + s * leaf; const sg = c.createLinearGradient(hinge, 0, tip, 0); sg.addColorStop(0, '#1C5344'); sg.addColorStop(1, '#2F8264'); c.fillStyle = sg;
        c.beginPath(); c.moveTo(hinge, y - 1); c.lineTo(tip, y - 4); c.lineTo(tip, y + h + 5); c.lineTo(hinge, y + h + 1); c.closePath(); c.fill();
      }
    }
    c.fillStyle = '#F3E9E2'; box(c, x - frame - 3, y + h + frame - 1, w + frame * 2 + 6, 5, 2); c.fill();
    snowCap(c, x - frame - 3, x + w + frame + 3, y + h + frame - 1, Math.max(6, h * 0.085), number * 7 + 1); snowCap(c, x - frame - 1, x + w + frame + 1, y - frame - 1, Math.max(4, h * 0.055), number * 5 + 2);
    if (perfect) goldStar(c, x + w - 1, y + 1, Math.max(10, w * 0.17));
  }
  function text(c, value, x, y, size, color) { c.fillStyle = color; c.font = '800 ' + size.toFixed(1) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(String(value), x, y + size * 0.355); }
  function goldStar(c, x, y, r) {
    c.save(); c.lineJoin = 'round'; starPath(c, x, y, r, 0.52, 5, 0.16); c.strokeStyle = '#7A3A05'; c.lineWidth = r * 0.42; c.stroke(); c.strokeStyle = '#FFF6D8'; c.lineWidth = r * 0.24; c.stroke();
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#FFE994'); g.addColorStop(1, '#F2A200'); c.fillStyle = g; c.fill(); c.restore();
  }

  /* windows[i] = { status, perfect } */
  function house(c, L, windows, levels) {
    const f = L.facade, rnd = random(2), side = f.x;
    if (side > 60) for (const s of [-1, 1]) for (const [k, tall] of [[0.86, 0.56], [0.3, 0.72], [0.62, 0.42]]) { const x = s < 0 ? side * k * 0.92 : L.W - side * k * 0.92; pine(c, x, L.bottom + 26, Math.min(L.H * tall, L.bottom * 0.8) * (0.94 + rnd() * 0.12), mix('#1B5645', '#123F40', k), '#E3EFF4'); }
    drawFacade(c, L); drawRoof(c, L);
    const swags = L.twoLines ? 4 : L.W > 620 && L.windows.length && L.W / L.H > 1.12 ? 9 : 5, gy = L.roof.y1 + (L.eave > 24 ? 13 : 9);
    for (let i = 0; i < swags; i++) garland(c, f.x + (f.w * i) / swags, gy, f.x + (f.w * (i + 1)) / swags, gy, L.eave > 24 ? 10 : 6, L.eave > 24 ? 13 : 10, 40 + i);
    drawTitle(c, L); drawDoor(c, L);
    L.windows.forEach((r, i) => drawWindow(c, r, i + 1, windows[i].status, levels[i], windows[i].perfect));
    const at = L.bottom; c.fillStyle = '#EAF3F7'; c.beginPath(); c.moveTo(0, at + 14); for (let x = 0; x <= L.W; x += 10) c.lineTo(x, at + 9 + Math.sin(x / 47) * 5 + Math.sin(x / 19) * 2); c.lineTo(L.W, L.height); c.lineTo(0, L.height); c.fill();
  }

  /* ------------------------------------------------------------------ the home-screen icon */

  function icon(c, size) {
    c.save(); c.scale(size / 512, size / 512);
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#C41C3A'); g.addColorStop(1, '#8C0F28'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    const rnd = random(12); c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 26; i++) { disc(c, rnd() * 512, rnd() * 380, 3 + rnd() * 6); c.fill(); }
    c.fillStyle = '#F4FAFD'; c.beginPath(); c.moveTo(0, 430); c.quadraticCurveTo(120, 372, 262, 414); c.quadraticCurveTo(400, 452, 512, 396); c.lineTo(512, 512); c.lineTo(0, 512); c.fill();
    c.lineCap = 'round'; const loop = new Path2D('M-20,120 C90,30 190,60 250,132 C300,196 330,60 420,64 C470,66 500,96 540,90');
    c.strokeStyle = '#8A5B00'; c.lineWidth = 27; c.stroke(loop); c.strokeStyle = '#F6B92E'; c.lineWidth = 20; c.stroke(loop); c.lineCap = 'butt'; c.setLineDash([9, 14]); c.strokeStyle = 'rgba(255,246,208,.75)'; c.lineWidth = 13; c.stroke(loop); c.setLineDash([]);
    ornament(c, 256, 290, 132, 1); goldStar(c, 256, 290, 74);
    c.restore();
  }

  window.Art = { COLORS, LIGHTS, FONT, TAU, mix, alpha, clamp, lerp, random, canvas, disc, starPath, goldStar, ornament, ornamentSprite, glowSprite, pointAt, trace, twine, bounds, mini, bulbs, wire, bulb, scenery, pine, garland, houseLayout, house, icon };
})();
