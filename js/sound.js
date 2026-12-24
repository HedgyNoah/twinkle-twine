/* A small music box made with WebAudio. Silent until Sound.unlock() is called from a touch or key. */
(function () {
  'use strict';
  /* Carols, all in the public domain. notes: pitch and beats. chords: how the opening phrase
     (the first `phrase` notes) is accompanied, as chord and beats, starting after `pickup` beats. */
  const CAROLS = [
    { name: 'Jingle Bells', bpm: 184, shift: 2, phrase: 11, pickup: 0, chords: 'C 4 C 4 C 4 C 4',
      notes: 'E5 1 E5 1 E5 2 E5 1 E5 1 E5 2 E5 1 G5 1 C5 1.5 D5 .5 E5 4 F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5 E5 1 D5 1 D5 1 E5 1 D5 2 G5 2 ' +
        'E5 1 E5 1 E5 2 E5 1 E5 1 E5 2 E5 1 G5 1 C5 1.5 D5 .5 E5 4 F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5 G5 1 G5 1 F5 1 D5 1 C5 4' },
    { name: 'Silent Night', bpm: 104, shift: 10, phrase: 8, pickup: 0, chords: 'C 3 C 3 C 3 C 3',
      notes: 'G4 1.5 A4 .5 G4 1 E4 3 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 B4 3 C5 2 C5 1 G4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 ' +
        'A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 F5 1.5 D5 .5 B4 1 C5 3 E5 3 C5 1 G4 1 E4 1 G4 1.5 F4 .5 D4 1 C4 3' },
    { name: 'We Wish You a Merry Christmas', bpm: 176, shift: 5, phrase: 30, pickup: 1, chords: 'C 3 F 3 D 3 G 3 E 3 Am 3 Dm 2 G 1 C 3',
      notes: 'G4 1 C5 1 C5 .5 D5 .5 C5 .5 B4 .5 A4 1 A4 1 A4 1 D5 1 D5 .5 E5 .5 D5 .5 C5 .5 B4 1 G4 1 G4 1 E5 1 E5 .5 F5 .5 E5 .5 D5 .5 C5 1 A4 1 G4 .5 G4 .5 A4 1 D5 1 B4 1 C5 2 ' +
        'G4 1 C5 1 C5 1 C5 1 B4 2 B4 1 C5 1 B4 1 A4 1 G4 2 D5 1 E5 1 D5 1 C5 1 G5 1 G4 1 G4 .5 G4 .5 A4 1 D5 1 B4 1 C5 2' },
    { name: 'Deck the Halls', bpm: 168, shift: 0, phrase: 17, pickup: 0, chords: 'C 4 C 4 G 2 C 2 G 2 C 2',
      notes: 'G5 1.5 F5 .5 E5 1 D5 1 C5 1 D5 1 E5 1 C5 1 D5 .5 E5 .5 F5 .5 D5 .5 E5 1.5 D5 .5 C5 1 B4 1 C5 2 ' +
        'G5 1.5 F5 .5 E5 1 D5 1 C5 1 D5 1 E5 1 C5 1 D5 .5 E5 .5 F5 .5 D5 .5 E5 1.5 D5 .5 C5 1 B4 1 C5 2 ' +
        'D5 1.5 E5 .5 F5 1 D5 1 E5 1.5 F5 .5 G5 1 D5 1 E5 .5 F#5 .5 G5 1 A5 .5 B5 .5 C6 1 B5 1 A5 1 G5 2 ' +
        'G5 1.5 F5 .5 E5 1 D5 1 C5 1 D5 1 E5 1 C5 1 A5 .5 A5 .5 A5 .5 A5 .5 G5 1.5 F5 .5 E5 1 D5 1 C5 2' },
    { name: 'O Christmas Tree', bpm: 104, shift: 10, phrase: 15, pickup: 0.5, chords: 'F 3 F 3 Gm 1 C 2 C 1 F 2',
      notes: 'C4 .5 F4 .75 F4 .25 F4 1.5 G4 .5 A4 .75 A4 .25 A4 1.5 A4 .5 G4 .5 A4 .5 A#4 1 E4 1 G4 1 F4 1.5 C5 .5 C5 .5 A4 .5 D5 1.5 C5 .5 C5 .5 A#4 .5 A#4 1.5 A#4 .5 A#4 .5 G4 .5 C5 1.5 A#4 .5 A#4 .5 A4 .5 A4 1.5 ' +
        'C4 .5 F4 .75 F4 .25 F4 1.5 G4 .5 A4 .75 A4 .25 A4 1.5 A4 .5 G4 .5 A4 .5 A#4 1 E4 1 G4 1 F4 1.5' },
    { name: 'Joy to the World', bpm: 100, shift: 10, phrase: 8, pickup: 0, chords: 'C 1 G 1 C 2 C 1 G 1 C 2',
      notes: 'C5 1 B4 .75 A4 .25 G4 1.5 F4 .5 E4 1 D4 1 C4 1.5 G4 .5 A4 1.5 A4 .5 B4 1.5 B4 .5 C5 1.5 C5 .5 C5 .5 B4 .5 A4 .5 G4 .5 G4 .75 F4 .25 E4 .5 C5 .5 C5 .5 B4 .5 A4 .5 G4 .5 G4 .75 F4 .25 E4 .5 ' +
        'E4 .5 E4 .5 E4 .5 E4 .5 E4 .25 F4 .25 G4 1.5 F4 .25 E4 .25 D4 .5 D4 .5 D4 .5 D4 .25 E4 .25 F4 1.5 E4 .25 D4 .25 C4 .5 C5 1 A4 .5 G4 .75 F4 .25 E4 .5 F4 .5 E4 1 D4 1 C4 2' },
  ];
  const STEP = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const pairs = (s) => { const t = s.trim().split(/\s+/), out = []; for (let i = 0; i < t.length; i += 2) out.push([t[i], +t[i + 1]]); return out; };
  const TUNES = CAROLS.map((c) => ({
    ...c, notes: pairs(c.notes).map(([n, beats]) => ({ midi: STEP[n.slice(0, -1)] + 12 * (+n.slice(-1) + 1) + c.shift, beats })),
    chords: pairs(c.chords).map(([n, beats]) => { const minor = n.endsWith('m'), root = 48 + ((STEP[minor ? n.slice(0, -1) : n] + c.shift) % 12); return { tones: [root, root + (minor ? 15 : 16), root + 19], beats }; }),
  }));
  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  let ctx = null, out = null, on = true, stamp = null, playing = [];
  const Context = window.AudioContext || window.webkitAudioContext;

  function build() {
    try {
      ctx = new Context(); out = ctx.createGain(); out.gain.value = on ? 0.85 : 0;
      const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; out.connect(limit); limit.connect(ctx.destination);
      const rate = ctx.sampleRate, room = ctx.createBuffer(2, Math.floor(rate * 1.5), rate);
      for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); let low = 0; for (let i = 0; i < d.length; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * Math.pow(1 - i / d.length, 3.2); } }
      const hall = ctx.createConvolver(), wet = ctx.createGain(); hall.buffer = room; wet.gain.value = 0.32; hall.connect(wet); wet.connect(out); out.hall = hall;
      stamp = null;
    } catch (e) { ctx = null; }
  }
  /* Call from every touch and key. Starts the sound, and brings it back after a phone call, a lock
     screen or iOS losing the audio session: resumed if it can be, rebuilt if its clock has stopped. */
  function unlock() {
    if (!Context || !on) return;
    if (!ctx || ctx.state === 'closed') build();
    if (!ctx) return;
    const wall = performance.now();
    if (ctx.state === 'running') {
      if (stamp && wall - stamp.wall > 1500 && ctx.currentTime === stamp.time) { try { ctx.close(); } catch (e) { /* already gone */ } build(); if (!ctx) return; }
      stamp = { wall, time: ctx.currentTime };
    } else stamp = null;
    if (ctx.state !== 'running') { try { const p = ctx.resume(); if (p) p.catch(() => {}); } catch (e) { /* the next touch tries again */ } }
  }
  const ready = () => on && ctx && ctx.state !== 'closed';

  function tone(freq, when, level, decay, type, wet) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(level, when + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    o.connect(g); g.connect(out); if (wet) g.connect(out.hall); o.start(when); o.stop(when + decay + 0.03); return o;
  }
  /* A tine of the music box: a pure tone, its octave, and a short bright ping on top. */
  function tine(midi, when, level) {
    const f = hz(midi); return [tone(f, when, level, 1.7, 'sine', true), tone(f * 2.01, when, level * 0.3, 0.9, 'sine', true), tone(f * 5.4, when, level * 0.1, 0.16, 'sine')];
  }
  function hiss(when, level, length, from, to) {
    const n = Math.floor(ctx.sampleRate * length), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(from, when); f.frequency.exponentialRampToValueAtTime(to, when + length); g.gain.value = level; s.connect(f); f.connect(g); g.connect(out); s.start(when);
  }

  const tuneOf = (level) => TUNES[level % TUNES.length];
  const Sound = {
    CAROLS: TUNES, unlock,
    get on() { return on; },
    set on(v) { on = !!v; if (out && ctx) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on ? 0.85 : 0, ctx.currentTime, 0.03); } },
    /* The n-th cleared string of a level plays the n-th note of its carol. */
    note(level, n) {
      if (!ready()) return; const notes = tuneOf(level).notes, t = ctx.currentTime + 0.005;
      tine(notes[n % notes.length].midi, t, 0.34); for (let i = 0; i < 4; i++) tone(2600 + Math.random() * 3200, t + 0.02 + i * 0.035, 0.018, 0.14);
    },
    /* The opening phrase with a simple accompaniment. Returns its length in seconds. */
    carol(level) {
      const tune = tuneOf(level), beat = 60 / tune.bpm, notes = tune.notes.slice(0, tune.phrase), length = notes.reduce((s, n) => s + n.beats, 0) * beat;
      if (!ready()) return length;
      Sound.hush(); let t = ctx.currentTime + 0.08;
      for (const n of notes) { playing.push(...tine(n.midi, t, 0.36)); t += n.beats * beat; }
      t = ctx.currentTime + 0.08 + tune.pickup * beat;
      for (const c of tune.chords) {
        const [low, third, fifth] = c.tones; playing.push(...tine(low, t, 0.2));
        for (let b = 1; b < c.beats; b++) playing.push(...tine(b % 2 ? fifth : third, t + b * beat, 0.1));
        if (c.beats < 2) playing.push(...tine(third, t + beat / 2, 0.08));
        t += c.beats * beat;
      }
      return length;
    },
    hush() { if (ctx) for (const o of playing) { try { o.stop(); } catch (e) { /* ended by itself */ } } playing = []; },
    go() { if (ready()) hiss(ctx.currentTime, 0.05, 0.16, 900, 2600); },
    knock() { if (!ready()) return; const t = ctx.currentTime; tone(196, t, 0.42, 0.13, 'triangle'); tone(311, t, 0.2, 0.07); tone(147, t + 0.085, 0.16, 0.12, 'triangle'); hiss(t, 0.16, 0.035, 1400, 500); },
    button() { if (!ready()) return; const t = ctx.currentTime; tone(1568, t, 0.07, 0.22, 'sine', true); tone(2349, t + 0.045, 0.05, 0.28, 'sine', true); },
    out() { if (!ready()) return; const t = ctx.currentTime; tine(67, t, 0.16); tine(63, t + 0.2, 0.15); tine(60, t + 0.42, 0.15); },
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; try { if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); } catch (e) { /* the next touch tries again */ } });
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* older Safari */ }
  window.Sound = Sound;
})();
