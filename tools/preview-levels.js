#!/usr/bin/env node
/* Draws the levels on one sheet, to judge the pictures by eye.
   Usage: node tools/preview-levels.js <out.svg> [--only 3,7] [--cols 6] [--labels] */
const fs = require('fs');
const LEVELS = require('../js/levels.js');
const R = require('../js/rules.js');
const COLORS = ['#D7263D', '#1E8F5A', '#F2A900', '#2D9CDB', '#7B3FA0', '#F26DAA', '#F26B21', '#24407A'];

const out = process.argv[2];
if (!out || out.startsWith('--')) { console.error('Usage: node tools/preview-levels.js <out.svg> [--only 3,7] [--cols 6] [--labels]'); process.exit(1); }
const opt = (name) => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const labels = process.argv.includes('--labels');
const only = opt('--only') && opt('--only').split(',').map(Number);
const shown = LEVELS.map((l, i) => ({ ...l, n: i + 1 })).filter((l) => !only || only.includes(l.n));
const cols = Math.min(shown.length, Number(opt('--cols')) || 6), rows = Math.ceil(shown.length / cols);
const W = 1060, H = 1440;

const shade = (hex, k) => '#' + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
const defs = COLORS.map((c, i) => `<radialGradient id="g${i}" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="${shade(c, 0.75)}"/><stop offset=".3" stop-color="${shade(c, 0.15)}"/><stop offset="1" stop-color="${shade(c, -0.35)}"/></radialGradient>`).join('');

function draw(level) {
  const d = (p) => 'M' + p.map((q) => q.join(' ')).join('L');
  let s = '';
  for (const t of level.strings) s += `<path d="${d(t.p)}" stroke="${shade(COLORS[t.c], -0.35)}" stroke-width="11"/><path d="${d(t.p)}" stroke="${COLORS[t.c]}" stroke-width="8"/>`;
  level.strings.forEach((t) => R.ends(t).forEach((e) => { s += `<circle cx="${e[0]}" cy="${e[1]}" r="${t.r}" fill="url(#g${t.c})"/>`; }));
  if (labels) level.strings.forEach((t, i) => {
    for (const q of [...R.ends(t), t.p[t.p.length >> 1]]) s += `<text x="${q[0]}" y="${q[1] + 9}" font-size="26" font-weight="700" text-anchor="middle" fill="#111" stroke="#fff" stroke-width="5" paint-order="stroke">${i}</text>`;
  });
  return s;
}

const cells = shown.map((l, k) => `<g transform="translate(${(k % cols) * W + 30} ${Math.floor(k / cols) * H + 100})">
<rect width="1000" height="1300" rx="36" fill="#F4F8FC"/><text x="500" y="-28" font-size="52" text-anchor="middle" fill="#334">${l.n}. ${l.name} (${l.strings.length})</text>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">${draw(l)}</g></g>`).join('\n');
fs.writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * W} ${rows * H}" width="${cols * W}" height="${rows * H}" font-family="Helvetica"><defs>${defs}</defs><rect width="100%" height="100%" fill="#DCE6F0"/>${cells}</svg>\n`);
console.log(`${shown.length} levels -> ${out}`);
