// Synthesises the soundtrack in code (no samples, no downloads) → public/soundtrack.wav.
// Style: warm, polished "SaaS launch" chill-house. 120 BPM, one beat = 0.5 s = 15 frames at 30 fps.
// Soft sidechained pads in lush reverb, round kick, sub bass, plucky arps, airy shakers.
// SFX are gentle UI sounds: bloops, soft bells, air swishes and sub drops, all sent to the reverb.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SR = 44100;
const DUR = 40.6;
const N = Math.ceil(SR * DUR);
const BEAT = 0.5;
const DROP = 4.0; // groove starts at the twist
const STOP = 37.0; // groove stops at the end card

const bus = () => ({ L: new Float32Array(N), R: new Float32Array(N) });
const drums = bus(); // not ducked
const music = bus(); // ducked by the kick
const sfx = bus();
const send = bus(); // reverb send

let seed = 987654321;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

function put(b, i, l, r = l) {
  if (i >= 0 && i < N) { b.L[i] += l; b.R[i] += r; }
}
function putSend(i, l, r, amt) {
  if (amt > 0) put(send, i, l * amt, r * amt);
}

// ---------- voices ----------
/** Warm pad note: 3 detuned saws through a 2-pole lowpass, slow attack and release. */
function padNote(b, t, dur, f, g, { cutoff = 1400, pan = 0, rev = 0.5, attack = 0.35, release = 0.6 } = {}) {
  const s0 = Math.floor(t * SR), len = Math.floor((dur + release) * SR);
  const det = [-0.006, 0, 0.0065];
  const ph = det.map(() => Math.random());
  let a1 = 0, a2 = 0;
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    let v = 0;
    for (let d = 0; d < 3; d++) {
      ph[d] += (f * (1 + det[d])) / SR;
      ph[d] -= Math.floor(ph[d]);
      v += ph[d] * 2 - 1;
    }
    v /= 3;
    const fc = Math.min(0.95, (2 * Math.PI * (cutoff * (0.8 + 0.2 * Math.sin(x * 1.3)))) / SR);
    a1 += (v - a1) * fc;
    a2 += (a1 - a2) * fc;
    const env = Math.min(1, x / attack) * (x > dur ? Math.max(0, 1 - (x - dur) / release) : 1);
    const o = a2 * env * g;
    put(b, s0 + k, o * (1 - pan), o * (1 + pan));
    putSend(s0 + k, o * (1 - pan), o * (1 + pan), rev);
  }
}
/** Soft pluck: sine + quiet 2nd/3rd partials, fast decay, into the reverb. */
function pluck(b, t, f, g, { decay = 7, pan = 0, rev = 0.55, dur = 0.7 } = {}) {
  const s0 = Math.floor(t * SR), len = Math.floor(dur * SR);
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    const env = Math.min(1, x / 0.004) * Math.exp(-x * decay);
    const v = (Math.sin(2 * Math.PI * f * x) + 0.28 * Math.sin(4 * Math.PI * f * x) * Math.exp(-x * 14) + 0.1 * Math.sin(6 * Math.PI * f * x) * Math.exp(-x * 22)) * env * g;
    put(b, s0 + k, v * (1 - pan), v * (1 + pan));
    putSend(s0 + k, v * (1 - pan), v * (1 + pan), rev);
  }
}
/** Round kick: sine pitch drop, no harsh click. */
function kick(t, g = 0.8) {
  const s0 = Math.floor(t * SR), len = Math.floor(0.38 * SR);
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    ph += (2 * Math.PI * (48 + 70 * Math.exp(-x * 32))) / SR;
    const env = Math.exp(-x * 8) * Math.min(1, x / 0.002);
    put(drums, s0 + k, Math.sin(ph) * env * g);
  }
}
/** Shaker: lowpassed + highpassed noise, very soft. */
function shaker(t, g = 0.05, pan = 0) {
  const s0 = Math.floor(t * SR), len = Math.floor(0.07 * SR);
  let lp = 0, prev = 0;
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    const n = rnd();
    lp += (n - lp) * 0.5;
    const hp = lp - prev; prev = lp;
    const env = Math.sin(Math.PI * Math.min(1, x / 0.07)) ** 2;
    put(drums, s0 + k, hp * env * g * (1 - pan), hp * env * g * (1 + pan));
  }
}
/** Soft snap/rim on 2 and 4: short filtered noise + body, into the reverb. */
function softSnap(t, g = 0.12) {
  const s0 = Math.floor(t * SR), len = Math.floor(0.12 * SR);
  let lp = 0, lp2 = 0;
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    const n = rnd();
    lp += (n - lp) * 0.3; lp2 += (lp - lp2) * 0.3;
    const bp = lp - lp2;
    const v = (bp * 1.6 + Math.sin(2 * Math.PI * 330 * x) * 0.25 * Math.exp(-x * 60)) * Math.exp(-x * 38) * g;
    put(drums, s0 + k, v);
    putSend(s0 + k, v, v, 0.5);
  }
}
/** Sub bass: sine + soft 2nd harmonic, gentle envelope. */
function sub(t, f, dur, g = 0.35) {
  const s0 = Math.floor(t * SR), len = Math.floor(dur * SR);
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    const env = Math.min(1, x / 0.01) * Math.min(1, (dur - x) / 0.06);
    put(music, s0 + k, (Math.sin(2 * Math.PI * f * x) + 0.18 * Math.sin(4 * Math.PI * f * x)) * env * g);
  }
}

// ---------- SFX ----------
/** UI bloop: short sine with a downward glide. */
function bloop(t, g = 0.1, f = 880, rev = 0.45, pan = 0) {
  const s0 = Math.floor(t * SR), len = Math.floor(0.16 * SR);
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    ph += (2 * Math.PI * f * (0.72 + 0.28 * Math.exp(-x * 40))) / SR;
    const env = Math.min(1, x / 0.003) * Math.exp(-x * 30);
    const v = Math.sin(ph) * env * g;
    put(sfx, s0 + k, v * (1 - pan), v * (1 + pan));
    putSend(s0 + k, v, v, rev);
  }
}
/** Soft bell / chime. */
function chime(t, f, g = 0.07, pan = 0) {
  pluck(sfx, t, f, g, { decay: 3.2, pan, rev: 0.8, dur: 1.6 });
  pluck(sfx, t + 0.002, f * 2, g * 0.25, { decay: 5, pan: -pan, rev: 0.8, dur: 1.0 });
}
/** Airy swish: band of lowpassed noise that sweeps, smooth envelope, wide pan move. */
function swish(t, dur = 0.8, g = 0.09, dir = 1) {
  const s0 = Math.floor(t * SR), len = Math.floor(dur * SR);
  let a = 0, b2 = 0;
  for (let k = 0; k < len; k++) {
    const p = k / len;
    const cut = 400 + 2600 * Math.sin(Math.PI * p);
    const fc = Math.min(0.9, (2 * Math.PI * cut) / SR);
    a += (rnd() - a) * fc; b2 += (a - b2) * fc;
    const env = Math.sin(Math.PI * p) ** 3;
    const pan = dir * (p * 2 - 1) * 0.8;
    const v = b2 * env * g * 3;
    put(sfx, s0 + k, v * (1 - pan), v * (1 + pan));
    putSend(s0 + k, v * (1 - pan), v * (1 + pan), 0.4);
  }
}
/** Sub drop: deep, soft boom. */
function subDrop(t, g = 0.45) {
  const s0 = Math.floor(t * SR), len = Math.floor(1.4 * SR);
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const x = k / SR;
    ph += (2 * Math.PI * (34 + 40 * Math.exp(-x * 5))) / SR;
    const env = Math.min(1, x / 0.01) * Math.exp(-x * 2.6);
    put(sfx, s0 + k, Math.sin(ph) * env * g);
  }
}
/** Soft riser: noise swell + rising filtered pad tone. */
function riser(t, dur = 1.2, g = 0.07) {
  const s0 = Math.floor(t * SR), len = Math.floor(dur * SR);
  let a = 0, b2 = 0;
  for (let k = 0; k < len; k++) {
    const p = k / len;
    const cut = 300 + 4000 * p * p;
    const fc = Math.min(0.9, (2 * Math.PI * cut) / SR);
    a += (rnd() - a) * fc; b2 += (a - b2) * fc;
    const v = b2 * p * p * g * 3;
    put(sfx, s0 + k, v, v);
    putSend(s0 + k, v, v, 0.6);
  }
}

// ---------- music ----------
// Fmaj7 · Am7 · Dm9 · Bbmaj7, one chord per 2 s bar
const CHORDS = [
  [174.6, 220.0, 261.6, 329.6],
  [220.0, 261.6, 329.6, 392.0],
  [146.8, 220.0, 261.6, 329.6],
  [233.1, 293.7, 349.2, 440.0],
];
const ROOTS = [43.65, 55.0, 73.4, 58.27];
// pluck pattern per bar (indices into chord tones raised an octave), on 8ths
const ARP = [0, 2, 3, 1, 2, 3, 0, 2];

const bars = Math.ceil(STOP / 2);
for (let bar = 0; bar < bars; bar++) {
  const t = bar * 2;
  const ci = bar % 4;
  const chord = CHORDS[ci];
  const intro = t < DROP;
  // pads: intro opens the filter up toward the drop
  chord.forEach((f, i) =>
    padNote(music, t, 2.0, f, intro ? 0.13 : 0.06, { cutoff: intro ? 500 + 400 * bar : 1500, pan: (i - 1.5) * 0.35, attack: intro && bar === 0 ? 1.2 : 0.25, release: 0.5 }),
  );
  // plucks
  for (let s = 0; s < 8; s++) {
    const at = t + s * 0.25;
    if (at >= STOP) break;
    if (intro && s % 2) continue;
    pluck(music, at, chord[ARP[s]] * 2, intro ? 0.1 : 0.05, { decay: 9, pan: s % 2 ? 0.45 : -0.45, rev: 0.6 });
  }
  if (intro) continue;
  // drums + bass
  for (let b = 0; b < 4; b++) {
    const bt = t + b * BEAT;
    if (bt >= STOP) break;
    kick(bt, 0.62);
    if (b % 2 === 1) softSnap(bt, 0.11);
    for (let q = 0; q < 4; q++) shaker(bt + (q * BEAT) / 4, q === 2 ? 0.06 : 0.03, q % 2 ? 0.3 : -0.3);
    sub(bt + BEAT / 2, ROOTS[ci], 0.42, 0.3);
    if (b === 0) sub(bt, ROOTS[ci], 0.22, 0.22);
  }
}
// intro shaker from 2 s, building
for (let i = 0; i < 8; i++) shaker(2 + i * 0.25, 0.015 + i * 0.004);
// outro: big open chord with long tail
[87.3, 174.6, 220.0, 261.6, 329.6, 392.0].forEach((f, i) => padNote(music, STOP, 2.2, f, 0.05, { cutoff: 1800, pan: (i - 2.5) * 0.25, attack: 0.05, release: 1.4, rev: 0.8 }));
sub(STOP, 43.65, 2.2, 0.3);

// ---------- SFX timeline (seconds), matched to the scenes in src/Video.tsx ----------
// 1 hook
swish(0.2, 1.0, 0.08, 1);
chime(2.5, 1046.5, 0.06); // "100 m away"
riser(2.8, 1.2, 0.07);
// 2 twist
subDrop(4.0, 0.4);
[4.6, 5.0, 5.4].forEach((t, i) => bloop(t, 0.08, 660 + i * 120, 0.5, (i - 1) * 0.4)); // cameras pop up
swish(7.4, 0.8, 0.08, 1);
// 3 hero phone
[698, 784, 880, 1046, 1175, 1397, 1568, 1760].forEach((fq, i) => bloop(9.5 + i * (5 / 30), 0.06, fq, 0.5, (i - 3.5) * 0.12)); // bays snap on
chime(12.5, 1396.9, 0.06);
swish(14.4, 0.8, 0.08, -1);
// 4 privacy: data blips up the F pentatonic while the JSON types
[698, 784, 880, 1046, 1175, 1397].forEach((f, i) => bloop(15.7 + i * 0.28, 0.05, f, 0.6, i % 2 ? 0.3 : -0.3));
chime(17.5, 1760, 0.07); // 72 bytes
subDrop(18.5, 0.25);
swish(20.4, 0.8, 0.08, 1);
// 5 driver
[22.0, 22.25, 22.5].forEach((t, i) => bloop(t, 0.05, 1046 + i * 130, 0.4));
chime(23.5, 1318.5, 0.05);
[24.5, 25.5, 26.5].forEach((t, i) => bloop(t, 0.07, [784, 880, 1046][i], 0.5)); // language switches
swish(27.4, 0.8, 0.08, -1);
// 6 city
subDrop(28.0, 0.3);
chime(29.0, 1046.5, 0.05, -0.3);
chime(30.5, 1318.5, 0.05, 0);
chime(31.5, 1568, 0.05, 0.3);
swish(33.4, 0.8, 0.08, 1);
// 7 scale
[34.5, 35.0, 35.5, 36.0].forEach((t, i) => bloop(t, 0.045, 880 + i * 110, 0.6, (i - 1.5) * 0.3));
riser(35.8, 1.2, 0.08);
// 8 end card
subDrop(37.0, 0.5);
chime(37.4, 1396.9, 0.07, -0.2);
chime(37.9, 2093, 0.05, 0.2);

// ---------- sidechain: duck pads/bass under each kick ----------
const duck = new Float32Array(N).fill(1);
for (let t = DROP; t < STOP; t += BEAT) {
  const s0 = Math.floor(t * SR), len = Math.floor(0.42 * SR);
  for (let k = 0; k < len; k++) if (s0 + k < N) duck[s0 + k] = Math.min(duck[s0 + k], 0.3 + 0.7 * Math.pow(k / len, 0.6));
}

// ---------- reverb (Schroeder: 4 damped combs + 2 allpasses per side) ----------
function reverb(input, combs, aps) {
  const out = new Float32Array(N);
  for (const d of combs) {
    const buf = new Float32Array(d);
    let idx = 0, lp = 0;
    for (let i = 0; i < N; i++) {
      const y = buf[idx];
      lp = y * 0.65 + lp * 0.35;
      buf[idx] = input[i] + lp * 0.84;
      out[i] += y * 0.25;
      if (++idx >= d) idx = 0;
    }
  }
  for (const d of aps) {
    const buf = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < N; i++) {
      const b = buf[idx];
      const y = -out[i] * 0.5 + b;
      buf[idx] = out[i] + b * 0.5;
      out[i] = y;
      if (++idx >= d) idx = 0;
    }
  }
  return out;
}
const revL = reverb(send.L, [1557, 1617, 1491, 1422], [225, 556]);
const revR = reverb(send.R, [1580, 1640, 1514, 1445], [248, 579]);

// ---------- mix + master ----------
const outL = new Float32Array(N), outR = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const d = i / SR >= DROP && i / SR < STOP ? duck[i] : 1;
  outL[i] = drums.L[i] * 0.9 + music.L[i] * d + sfx.L[i] + revL[i] * 0.55;
  outR[i] = drums.R[i] * 0.9 + music.R[i] * d + sfx.R[i] + revR[i] * 0.55;
}
// gentle fade in and fade out
const fi = Math.floor(0.25 * SR), fo = Math.floor(1.8 * SR);
for (let k = 0; k < fi; k++) { outL[k] *= k / fi; outR[k] *= k / fi; }
for (let k = 0; k < fo; k++) { const g = 1 - k / fo; outL[N - fo + k] *= g; outR[N - fo + k] *= g; }
// soft limiter + normalise
let peak = 0;
for (let i = 0; i < N; i++) { outL[i] = Math.tanh(outL[i] * 1.1); outR[i] = Math.tanh(outR[i] * 1.1); peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i])); }
const norm = 0.89 / peak;

const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVE", 8);
buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outL[i] * norm)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outR[i] * norm)) * 32767), 46 + i * 4);
}
const out = join(here, "..", "public", "soundtrack.wav");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, buf);
console.log("wrote", out, (buf.length / 1e6).toFixed(1), "MB");
