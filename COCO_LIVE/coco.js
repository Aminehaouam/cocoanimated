/* Coco live player. Plays Coco from his own artwork, cut into layers. No dependencies.
 *   const coco = await Coco.create(element, { size: 160 });
 *   coco.mood = 'listening'; coco.talking = true; coco.mouthOpen = 60; coco.trigger('correct');
 * coco.js is built from this file; edit coco.src.js. */
(function (root) {
'use strict';
const ATLAS = {"scale":3,"size":[1024,1364],"parts":{"body":[0,0,226,364,34.0,54.0],"F_up":[229,0,218,363,-12.31,-94.16],"N_spread":[450,0,291,312,-81.59,-61.26],"N_wave":[744,0,269,292,-68.36,-44.35],"N_down":[0,367,176,272,-42.0,-18.25],"backpack":[179,367,220,259,-43.46,-28.74],"F_ear":[402,367,140,253,-16.38,-64.69],"head":[545,367,226,248,26.75,8.0],"book":[774,367,227,237,-36.88,-40.62],"F_down":[0,642,130,221,-18.25,-12.75],"N_hold":[133,642,141,216,-20.62,-20.31],"N_puff":[277,642,180,207,-34.2,-20.24],"F_chin":[460,642,117,202,-23.65,-56.14],"F_thumb":[580,642,155,192,-13.63,-41.69],"F_puff":[738,642,89,189,-12.54,-26.5],"wingF_rest":[830,642,74,185,90.25,85.0],"heart":[0,866,181,175,-28.35,-30.04],"N_hug":[184,866,146,173,-21.08,-16.32],"F_point":[333,866,213,171,-13.63,-32.43],"wingN_long":[549,866,176,167,15.25,104.25],"tail2":[728,866,97,161,19.0,134.0],"wingN_up":[828,866,169,158,17.5,81.25],"tail1":[0,1044,124,154,6.75,135.5],"F_hug":[127,1044,118,151,-27.2,-17.68],"tail3":[248,1044,57,144,33.0,134.25],"ruff_l":[308,1044,86,141,-13.2,-22.55],"sbook":[397,1044,260,128,-36.72,-22.1],"beak_up":[660,1044,90,123,82.75,26.75],"shades":[753,1044,195,101,-26.44,-19.78],"footF":[0,1201,109,96,67.0,158.75],"footN":[112,1201,104,95,39.75,162.0],"fx_blue":[219,1201,81,92,-6.05,-27.22],"fx_green":[303,1201,81,89,-26.13,-33.0],"fx_yellow":[387,1201,82,88,0.0,-30.6],"eye_white":[472,1201,76,87,52.5,32.75],"foot_dn":[551,1201,65,87,-12.6,-5.51],"foot_grip":[619,1201,87,87,-4.4,-22.55],"ruff_r":[709,1201,50,84,-5.78,-13.75],"fx_lines":[762,1201,75,83,1.38,-26.4],"jaw":[840,1201,62,76,81.5,44.75],"pupil":[905,1201,50,62,59.5,36.75],"page":[0,1300,94,61,-1.25,-16.88],"eye_happy":[97,1300,67,48,-11.77,-6.96],"stamp":[167,1300,80,47,-12.68,-7.8],"eye_sleep":[250,1300,73,37,-12.14,-6.84],"tongue":[326,1300,29,24,1.12,1.4],"brow":[358,1300,32,22,93.75,25.25]}};
const STAGE = { w: 280, h: 276, x: 72, y: 62 };   // rig units; Coco himself is 185 units tall
const TALL = 185, FLOOR = 190;
const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const out = t => 1 - Math.pow(1 - t, 3);                       // fast start, soft stop
const io = t => t * t * (3 - 2 * t);
const over = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2); // small overshoot
const sin = (t, period, phase) => Math.sin(TAU * (t / period + (phase || 0)));
/** Keyframes [time, value, ease]. The ease belongs to the move that arrives at the key. */
function K(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) {
    const a = k[i - 1], b = k[i];
    return lerp(a[1], b[1], (b[2] || out)((t - a[0]) / (b[0] - a[0])));
  }
  return k[k.length - 1][1];
}
/** Bird move: jump to each value in d seconds, then hold still until the next. */
function snap(t, k, d) {
  d = d || .1; let v = k[0][1];
  for (let i = 1; i < k.length; i++) if (t >= k[i][0]) v = lerp(v, k[i][1], out(clamp((t - k[i][0]) / d, 0, 1)));
  return v;
}
/** 0..1..0 bump between a and b */
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(PI * (t - a) / (b - a));

// ---------------------------------------------------------------- pose
const REST = {
  x: 0, y: 0, rot: 0, sx: 1, sy: 1, turn: 1,        // whole bird (turn: 1 faces right, -1 left)
  by: 0, brot: 0, bsx: 1, bsy: 1,                   // body, feet stay planted
  hx: 0, hy: 0, hrot: 0,                            // head
  nr: 0, ns: 1, fr: 0, fs: 1, spread: 0,            // near wing, far wing, long feathers
  tail: 0, fan: 0,
  nfx: 0, nfy: 0, nfr: 0, ffx: 0, ffy: 0, ffr: 0,   // near foot, far foot
  eye: 1, px: 0, py: 0, ps: 1, jaw: 0, tongue: 1, brow: 0, puff: 0, tuck: 0, shiver: 0,
  book: 0, page: -1, heart: 0, hearty: 0, sbook: 0, stamp: 0, stampy: 0,
  fxy: 0, fxb: 0, fxg: 0, fxl: 0, love: 0
};
const KEYS = Object.keys(REST);
const pose = o => Object.assign({}, REST, { N: 'rest', F: 'rest', ink: 'sleep' }, o);

// where each wing drawing points, in degrees; used to swing one into the next
const DIR = {
  N: { rest: 118, spread: 205, wave: 215, hold: 92, hug: 90, puff: 118, down: 112 },
  F: { rest: 90, up: -58, ear: -72, chin: -105, thumb: -25, point: -14, hug: 120, down: 95, puff: 88 }
};
const BIG = { spread: 1, wave: 1, up: 1, point: 1, thumb: 1, ear: 1, down: 1 };
const ALEN = { // where the shoulder of each wing drawing sits on Coco
  N: { spread: [58, 101], wave: [57, 98], hold: [44, 100], hug: [47, 101], puff: [55, 101], down: [60, 95] },
  F: { up: [104, 104], ear: [102, 112], chin: [103, 122], thumb: [102, 108], point: [102, 107], hug: [100, 104], down: [102, 98], puff: [102, 112] }
};

// ---------------------------------------------------------------- moods (loops)
const breathe = (t, p) => .5 - .5 * Math.cos(TAU * t / p);
const MOODS = {
  idle: { d: 4, f(t) {
    const b = breathe(t, 4);
    return pose({ bsy: 1 + .014 * b, bsx: 1 + .008 * b, hy: -1.5 * b, nr: 1.2 * b, tail: 2.4 * sin(t, 4, .1), fan: .15 * b,
      hrot: snap(t, [[0, 0], [1.5, -2.5], [2.9, 0]], .12), hx: snap(t, [[0, 0], [1.5, .8], [2.9, 0]], .12) });
  } },
  listening: { d: 2, f(t) {
    const b = breathe(t, 2);
    return pose({ brot: 5, bsy: 1 + .01 * b, hrot: snap(t, [[0, -11], [.9, -14], [1.5, -11]], .1), hx: 3.5, hy: 1 - b, F: 'ear',
      fr: -4 + 3 * bump(t, .9, 1.4), px: 1.5, py: -1.2, brow: 1.2, nr: 2 + b, tail: 2 * sin(t, 2) });
  } },
  thinking: { d: 3, f(t) {
    const tap = Math.max(bump(t, .3, .55), bump(t, .65, .9), bump(t, 1.9, 2.15));
    return pose({ brot: -2, hrot: snap(t, [[0, -9], [1.2, -5], [2.5, -9]], .11), hx: snap(t, [[0, -1], [1.2, 0], [2.5, -1]], .11), F: 'chin',
      fr: 3 * sin(t, 1.5), px: snap(t, [[0, 3.2], [1.2, -2.6], [2.5, 3.2]], .09), py: -4.2, brow: 1.8,
      bsy: 1 + .01 * breathe(t, 3), tail: -11 * tap, fan: .5 * tap });
  } },
  happy: { d: 1.6, f(t) {
    const h = Math.abs(sin(t, 1.6)), s = sin(t, 1.6);
    return pose({ by: -2.2 * h, bsy: .985 + .03 * h, bsx: 1.012 - .02 * h, brot: 1.6 * s, hrot: snap(t, [[0, -5], [.8, 4]], .13) * (t > 1.5 ? 1 - (t - 1.5) * 10 : 1) - (t > 1.5 ? (t - 1.5) * 50 : 0),
      eye: 0, ink: 'happy', jaw: .35, nr: 5 + 5 * h, tail: 7 * s, fan: .5, brow: .8 });
  } },
  oops: { d: 3, f(t) {
    return pose({ by: 1.5, bsy: .985 + .01 * breathe(t, 3), brot: 1, hrot: snap(t, [[0, 6], [1.3, 2], [2.4, 6]], .13), hy: 2, py: snap(t, [[0, 3], [1.3, -1], [2.4, 3]], .1),
      px: snap(t, [[0, -1], [1.3, 2], [2.4, -1]], .1), eye: .86, tail: -5, nr: -2, brow: 1.4 });
  } },
  sleepy: { d: 4, f(t) {
    const b = breathe(t, 4);                         // sinks, then a tiny catch, and round again
    const s = K(t, [[0, 0], [2.7, 1, io], [2.95, .35], [4, 0, io]]);
    return pose({ hrot: 9 + 8 * s, hx: 2 + s, hy: 4 + 5 * s, bsy: .97 + .012 * b, bsx: 1.012, by: 1, nr: -1.5 + b, tail: -5 + b,
      eye: K(t, [[0, .62], [1.5, .5, io], [2.1, 0, io], [2.72, 0], [2.95, .66], [4, .62, io]]), py: 3 });
  } },
  reading: { d: 3, f(t) {
    const line = t < 2.1 ? (t % .7) / .7 : 0, row = t < 2.1 ? Math.floor(t / .7) : 0;
    const turn = clamp((t - 2.2) / .45, 0, 1);
    return pose({ N: 'hold', book: 1, hrot: 5 + snap(t, [[0, 0], [.7, 1.2], [1.4, 2.4], [2.15, -2], [2.8, 0]], .1), hy: 1, hx: 1 + 1.2 * (line - .5),
      px: t < 2.1 ? lerp(-3.2, 3.6, line) : K(t, [[2.1, 3.6], [2.25, -1], [2.8, -3.2]]), py: 3 + .7 * row - (t > 2.1 ? 1.4 * K(t, [[2.1, 1], [2.9, 0]]) : 0),
      page: t > 2.2 && t < 2.65 ? io(turn) : -1, nr: 3 * bump(t, 2.15, 2.6), bsy: 1 + .01 * breathe(t, 3), tail: 2 * sin(t, 3) });
  } },
  flying: { d: .5, f: t => fly(t / .5) }
};
/** One wingbeat. Down in the first 40 % (strong), up in the rest (softer). */
function fly(p) {
  p = ((p % 1) + 1) % 1;
  const up = p < .4 ? 1 - out(p / .4) : io((p - .4) / .6);       // 1 wings high, 0 wings low
  return pose({ y: -30 + 7 * (p < .4 ? 1 - io(p / .4) * 2 : -1 + 2 * io((p - .4) / .6)) - 0, rot: 30, hrot: -24 + 3 * up, hx: 3, hy: 3,
    N: 'spread', nr: lerp(-74, 32, up), ns: lerp(.84, .96, bump(up, -.6, 1.6)), F: 'up', fr: lerp(82, -6, up), fs: lerp(.74, .9, up),
    bsx: 1 + .02 * (1 - up), bsy: 1 - .015 * (1 - up), tuck: 1, tail: 22 + 7 * up, fan: .5, jaw: .3, brow: .6 });
}
const flap = (t, n, d) => fly(((t % d) / d) * n);

// ---------------------------------------------------------------- one-shot actions
const CLIPS = {
  // 6 right answer
  correct: { d: .8, f(t) {
    const y = K(t, [[0, 0], [.13, 0], [.32, -24], [.52, 0, a => a * a], [.8, 0]]), open = t > .12 && t < .6;
    return pose({ y, by: K(t, [[0, 0], [.12, 7], [.2, 0], [.52, 0], [.59, 6], [.76, 0]]), bsy: K(t, [[0, 1], [.12, .92], [.22, 1.05], [.5, 1], [.59, .93], [.76, 1]]),
      bsx: K(t, [[0, 1], [.12, 1.05], [.22, .97], [.5, 1], [.59, 1.05], [.76, 1]]), N: open ? 'spread' : 'rest', F: open ? 'up' : 'rest',
      nr: K(t, [[0, 0], [.12, -8], [.28, 14], [.45, -2], [.6, 6], [.8, 0]]), fr: K(t, [[.12, 0], [.28, -10], [.45, 4], [.8, 0]]), eye: t > .07 && t < .7 ? 0 : 1, ink: 'happy',
      jaw: K(t, [[.05, 0], [.18, 1], [.55, .8], [.74, 0]]), hrot: K(t, [[0, 0], [.1, 6], [.26, -9], [.55, 3], [.75, 0]]), tuck: bump(t, .16, .5) > .3 ? 1 : 0, fan: K(t, [[0, 0], [.3, 1], [.7, 0]]),
      tail: K(t, [[.1, 0], [.3, -12], [.55, 8], [.8, 0]]), fxy: K(t, [[.14, 0], [.3, 1], [.5, 1], [.66, 0]]) });
  } },
  // 7 three in a row: one full spin, a dance, wings up
  combo: { d: 1.5, f(t) {
    const spin = K(t, [[.1, 0], [.52, 1, io]]), up = t > 1.1 && t < 1.4, dance = t > .52 && t < 1.12;
    const side = K(t, [[.52, 0], [.62, -7], [.72, -7], [.82, 7], [.92, 7], [1.02, -3], [1.12, 0], [1.5, 0]]);
    return pose({ turn: Math.cos(TAU * spin), x: side, y: Math.min(-13 * bump(t, .1, .52), -5 * bump(t, .54, .72), -5 * bump(t, .74, .92), -14 * bump(t, 1.06, 1.34)),
      by: K(t, [[0, 0], [.09, 6], [.18, 0], [1.03, 0], [1.08, 5], [1.16, 0], [1.33, 0], [1.38, 5], [1.5, 0]]), brot: side * -.55, hrot: -side * 1.3 + K(t, [[1.08, 0], [1.2, -8], [1.4, 0]]),
      N: up || (t > .12 && t < .5) || (dance && side < 0) ? 'spread' : 'rest', F: up || (t > .12 && t < .5) || (dance && side > 0) ? 'up' : 'rest',
      nr: up ? K(t, [[1.1, -8], [1.22, 24], [1.32, 12], [1.4, 0]]) : dance ? 6 * side / 7 : -10 * bump(t, .1, .52), fr: up ? K(t, [[1.1, 20], [1.22, -10], [1.35, 0]]) : 0,
      nfy: dance && side > 3 ? -8 : 0, nfr: dance && side > 3 ? 14 : 0, ffy: dance && side < -3 ? -8 : 0, ffr: dance && side < -3 ? -14 : 0,
      eye: t > .06 && t < 1.38 && !(dance && side > 2) ? 0 : 1, ink: 'happy', jaw: K(t, [[.05, 0], [.2, .9], [1.3, 1], [1.46, 0]]), fan: K(t, [[0, 0], [.3, 1], [1.3, 1], [1.5, 0]]), tail: -side * 1.4,
      fxy: K(t, [[1.12, 0], [1.24, 1], [1.34, 1], [1.45, 0]]) });
  } },
  // 8 wrong answer: flinch, puff, warm smile, nod
  wrong: { d: 1, f(t) {
    const p = K(t, [[0, 0], [.1, 1], [.3, .9], [.44, 0]]), smile = t > .42 && t < .92;
    return pose({ x: 0, brot: K(t, [[0, 0], [.09, -5], [.3, -4], [.45, 1], [.8, 0]]), by: K(t, [[0, 0], [.09, 4], [.3, 3], [.45, 0]]), puff: p, shiver: p * .8, N: p > .4 ? 'puff' : 'rest',
      F: p > .4 ? 'puff' : t > .44 && t < .9 ? 'thumb' : 'rest', fr: t > .44 ? K(t, [[.44, 24], [.56, -5], [.66, 0]]) : 0, hrot: K(t, [[0, 0], [.08, -8], [.32, -6], [.42, -3], [.52, 9], [.62, -3], [.72, 8], [.82, 0], [1, 0]]), hx: K(t, [[0, 0], [.08, -4], [.32, -3], [.45, 0]]),
      hy: K(t, [[.42, 0], [.52, 3], [.62, 0], [.72, 2.5], [.82, 0]]), eye: smile ? 0 : K(t, [[0, 1], [.05, .55], [.12, 1.06], [.4, 1]]), ink: 'happy', ps: K(t, [[0, 1], [.1, .88], [.38, 1]]), brow: K(t, [[0, 0], [.1, 2.2], [.4, 0], [.5, 1], [.9, 0]]),
      jaw: K(t, [[.02, 0], [.1, .45], [.34, .1], [.5, .4], [.85, .3], [1, 0]]), tail: K(t, [[0, 0], [.1, 8], [.45, 0]]), fxb: K(t, [[.02, 0], [.12, 1], [.26, 1], [.36, 0]]) });
  } },
  // 9 hello: three waves
  hello: { d: 1.2, f(t) {
    const on = t > .1 && t < 1.04, w = clamp((t - .22) / .72, 0, 1);
    return pose({ N: on ? 'wave' : 'rest', nr: on ? K(t, [[.1, -34], [.22, -5]]) + (t > .22 ? 16 * Math.sin(TAU * 3 * w) * (1 - .25 * w) : 0) : 0, hrot: K(t, [[0, 0], [.08, 4], [.2, -11], [.95, -10], [1.1, 0]]), hx: K(t, [[.05, 0], [.2, 2], [.95, 2], [1.12, 0]]),
      brot: K(t, [[.05, 0], [.24, 3], [.95, 3], [1.14, 0]]), by: -1.2 * Math.abs(Math.sin(PI * 3 * w)), jaw: K(t, [[.1, 0], [.25, .75], [.5, .3], [.65, .7], [.95, .25], [1.1, 0]]), brow: K(t, [[.1, 0], [.2, 2], [.95, 1], [1.1, 0]]), tail: 5 * Math.sin(TAU * 1.5 * w),
      eye: bump(t, .55, .72) > .2 ? 0 : 1, ink: 'happy', fxg: K(t, [[.2, 0], [.32, 1], [.85, 1], [1, 0]]) });
  } },
  // 10 pointing: .6 s in, then held until release()
  point: { d: .6, hold: true, f(t, h) {
    const j = h > 0 ? bump(h % 2.4, 1.2, 1.5) : 0;
    return pose({ F: t > .14 ? 'point' : 'rest', fr: K(t, [[0, 0], [.13, 8], [.15, 46], [.36, -9], [.5, 2], [.6, 0]]) - 5 * j, fs: K(t, [[.14, .8], [.34, 1.06], [.5, 1]]) + .04 * j, brot: K(t, [[0, 0], [.13, -4], [.34, 6], [.6, 4]]),
      hrot: K(t, [[0, 0], [.08, 5], [.22, -7], [.6, -5]]) - 3 * j, hx: K(t, [[0, 0], [.08, -2], [.24, 4], [.6, 3]]), px: K(t, [[.05, 0], [.12, 3.6]]), jaw: K(t, [[.1, 0], [.26, .8], [.6, .3]]), brow: K(t, [[.1, 0], [.25, 2.2], [.6, 1]]), tail: K(t, [[.1, 0], [.35, 9], [.6, 4]]), bsy: 1 + .01 * breathe(h || 0, 3),
      fxl: K(t, [[.26, 0], [.4, 1], [.6, .9]]) });
  } },
  // 12 take-off, landing
  takeoff: { d: .7, f(t) {
    if (t < .3) return pose({ by: K(t, [[0, 0], [.2, 13], [.3, 2]]), bsy: K(t, [[0, 1], [.2, .88], [.3, 1.08]]), bsx: K(t, [[0, 1], [.2, 1.07], [.3, .95]]), brot: K(t, [[0, 0], [.2, 9], [.3, 6]]), hrot: K(t, [[0, 0], [.08, 5], [.2, -11]]), y: K(t, [[.24, 0], [.3, -7]]),
      N: t > .15 ? 'spread' : 'rest', F: t > .15 ? 'up' : 'rest', nr: K(t, [[0, 0], [.15, 14], [.16, 0], [.26, 26]]), fr: K(t, [[.15, 24], [.27, -4]]), tail: K(t, [[0, 0], [.2, -8], [.3, 5]]), eye: 1, brow: 1 });
    const q = fly((t - .3) / .2), k = io(clamp((t - .3) / .4, 0, 1)); q.y = lerp(-7, q.y, k); q.rot *= k; q.hrot *= k; q.tail *= k; return q;
  } },
  landing: { d: .7, f(t) {
    if (t < .36) { const q = fly(t / .18), k = 1 - io(clamp(t / .34, 0, 1)); q.y *= k; q.rot = lerp(-9, q.rot, k); q.hrot *= k; q.tail = lerp(-14, q.tail, k); q.fan = 1; q.tuck = t < .24 ? 1 : 0;
      if (t > .18) { q.N = 'spread'; q.F = 'up'; q.nr = K(t, [[.18, 0], [.28, 20], [.36, 8]]); q.fr = K(t, [[.18, 0], [.28, -4], [.36, 8]]); q.ns = q.fs = 1; } return q; }
    return pose({ rot: 0, by: K(t, [[.36, 3], [.43, 11], [.56, -1], [.66, 0]]), bsy: K(t, [[.36, 1], [.43, .9], [.55, 1.03], [.67, 1]]), bsx: K(t, [[.36, 1], [.43, 1.06], [.55, .98], [.67, 1]]), hy: K(t, [[.36, 0], [.45, 4], [.58, 0]]), hrot: K(t, [[.36, 0], [.44, 7], [.58, -2], [.68, 0]]),
      nr: K(t, [[.36, 14], [.5, -4], [.62, 2], [.7, 0]]), puff: K(t, [[.36, 0], [.46, .5], [.68, 0]]), eye: t < .56 ? 0 : 1, ink: 'happy', fan: K(t, [[.36, 1], [.6, 0]]), tail: K(t, [[.36, -14], [.5, 6], [.68, 0]]) });
  } },
  // 14 new stamp
  stamp: { d: 1.2, f(t) {
    const y = K(t, [[.16, 0], [.34, -28], [.5, -5, a => a * a], [.56, -5], [1, -5], [1.12, 0]]), hit = t > .5;
    return pose({ y, by: K(t, [[0, 0], [.15, 8], [.24, 0], [.5, 0], [.56, 7], [.7, 0]]), bsy: K(t, [[0, 1], [.15, .92], [.24, 1.05], [.5, 1], [.56, .92], [.7, 1.02], [.85, 1]]), bsx: K(t, [[0, 1], [.15, 1.05], [.24, .97], [.5, 1], [.56, 1.05], [.7, 1]]), brot: K(t, [[.16, 0], [.34, -6], [.5, 5], [.75, -3], [1.05, -2], [1.15, 0]]),
      ffx: K(t, [[.2, 0], [.34, 4], [.5, 6], [.6, 6], [.75, 0]]), ffy: K(t, [[.2, 0], [.36, -18], [.5, 2, a => a * a], [.62, 2], [.72, -6], [.82, 0]]), ffr: K(t, [[.2, 0], [.36, -24], [.5, 0], [.72, -10], [.82, 0]]),
      N: t > .2 && t < .52 ? 'spread' : 'rest', F: t > .2 && t < .52 ? 'up' : 'rest', nr: K(t, [[.2, 0], [.34, 18], [.5, -6], [.62, 5], [.8, 3], [1.1, 0]]), hrot: K(t, [[0, 0], [.1, 7], [.32, -4], [.5, 13], [.66, 12], [.78, -10], [1.05, -9], [1.17, 0]]), hy: K(t, [[.5, 0], [.56, 3], [.78, -2], [1.05, -2], [1.17, 0]]),
      py: t > .3 && t < .7 ? 3.5 : 0, eye: t > .78 && t < 1.08 ? 0 : 1, ink: 'happy', jaw: K(t, [[.3, 0], [.5, .8], [.7, .2], [.85, .6], [1.05, .5], [1.17, 0]]), puff: K(t, [[.7, 0], [.85, .35], [1.05, .3], [1.16, 0]]),
      tail: K(t, [[.2, 0], [.34, -10], [.55, 8], [.8, 0]]), sbook: K(t, [[0, 0], [.14, 1], [1.04, 1], [1.18, 0]]), stamp: hit ? K(t, [[.5, 1.5], [.62, 1]]) : 0, stampy: 0, fxy: K(t, [[.52, 0], [.62, 1], [.8, 1], [.92, 0]]) });
  } },
  // 15 lesson finished: big flap, small circle, land, hug the heart
  finish: { d: 2.5, f(t) {
    if (t < .32) { const q = CLIPS.takeoff.f(t * .3 / .32); q.jaw = .5; return q; }
    if (t < 1.42) { const u = (t - .32) / 1.1, a = TAU * io(u), q = fly((t - .32) / .22), k = Math.min(clamp((t - .32) / .16, 0, 1), clamp((1.42 - t) / .2, 0, 1));
      q.y = -7 * (1 - u) + k * (q.y * .45 - 5) - 21 * (1 - Math.cos(a)) * .75; q.x = 20 * Math.sin(a); q.fs *= .92; q.turn = Math.cos(a) > 0 ? clamp(Math.cos(a) * 5, .12, 1) : clamp(Math.cos(a) * 5, -1, -.12);
      q.rot = q.rot * k * .8 ; q.hrot *= k * .8; q.tail *= k; q.jaw = .7; if (u > .85) q.tuck = 0; return q; }
    const h = t - 1.42, hug = t > 1.6 && t < 2.36, s = t > 1.7 && t < 2.3 ? Math.sin(TAU * (t - 1.7) / .6) : 0;
    return pose({ by: K(h, [[0, 3], [.08, 10], [.2, 0], [.8, 0]]), bsy: K(h, [[0, 1], [.08, .9], [.2, 1.02], [.34, 1]]), bsx: K(h, [[0, 1], [.08, 1.06], [.2, .99], [.34, 1]]), N: hug ? 'hug' : 'rest', F: hug ? 'hug' : 'rest', nr: hug ? K(t, [[1.6, 22], [1.74, -5], [1.85, 0]]) : K(h, [[0, 14], [.16, 0]]), fr: hug ? K(t, [[1.6, -22], [1.74, 5], [1.85, 0]]) : 0,
      heart: K(t, [[1.52, 0], [1.68, 1.12], [1.78, 1], [2.32, 1], [2.45, 0]]) + .03 * Math.max(0, s), hearty: K(t, [[1.52, -16], [1.68, 0]]), eye: t > 1.58 && t < 2.38 ? 0 : 1, ink: 'happy', hrot: K(t, [[1.5, 0], [1.66, 8], [1.9, 6], [2.3, 6], [2.45, 0]]) + 2.5 * s, hy: K(t, [[1.5, 0], [1.68, 2], [2.3, 2], [2.45, 0]]), brot: 2 * s,
      jaw: K(t, [[1.42, .6], [1.7, .25], [2.3, .25], [2.45, 0]]), tail: 7 * s, love: clamp((t - 1.72) / .66, 0, 1), fan: K(h, [[0, 1], [.3, .2], [1, 0]]) });
  } },
  // 16b woken from sleep
  wake: { d: 1.1, f(t) {
    const b = t > .1 && t < .82, q = b ? flap(t - .1, 1, .18) : pose();
    return pose({ y: K(t, [[.06, 0], [.28, -26], [.5, -18, io], [.78, 0, a => a * a]]), by: K(t, [[0, 0], [.06, 5], [.14, 0], [.78, 0], [.85, 8], [1, 0]]), bsy: K(t, [[0, 1], [.06, .94], [.16, 1.05], [.78, 1], [.85, .92], [1, 1]]), bsx: K(t, [[.78, 1], [.85, 1.05], [1, 1]]),
      N: b ? q.N : 'rest', F: b ? q.F : 'rest', nr: b ? q.nr : 0, fr: b ? q.fr : 0, ns: b ? q.ns : 1, fs: b ? q.fs : 1, tuck: t > .16 && t < .7 ? 1 : 0, eye: t > .52 && t < .98 ? 0 : K(t, [[0, .4], [.07, 1.08], [.3, 1]]), ink: 'happy', ps: K(t, [[0, .85], [.4, 1]]),
      hrot: K(t, [[0, 8], [.1, -10], [.7, -5], [.85, 5], [1, 0]]), jaw: K(t, [[.04, 0], [.14, 1], [.75, .8], [1, 0]]), brow: K(t, [[0, 0], [.1, 3], [.6, 0]]), tail: K(t, [[.1, 0], [.3, -12], [.85, 8], [1.05, 0]]), fan: bump(t, .1, .95), fxb: K(t, [[.08, 0], [.18, 1], [.4, 1], [.55, 0]]) });
  } },
  // 17 tapped
  tapped: { d: .4, f(t) {
    const p = K(t, [[.05, 0], [.14, 1], [.26, .8], [.38, 0]]), g = t > .12 ? Math.sin(TAU * (t - .12) / .11) * clamp((.4 - t) / .1, 0, 1) : 0;
    return pose({ y: -5 * bump(t, .02, .2), by: K(t, [[0, 0], [.05, 3], [.12, 0]]) + 1.2 * Math.abs(g), puff: p, shiver: p, N: p > .45 ? 'puff' : 'rest', F: p > .45 ? 'puff' : 'rest', eye: t < .05 ? .35 : t < .13 ? 1.1 : t < .36 ? 0 : 1, ink: 'happy', ps: t < .13 ? .85 : 1,
      hrot: K(t, [[0, 0], [.06, -8], [.16, 3], [.36, 0]]) + 3.5 * g, jaw: K(t, [[.02, 0], [.1, .8], [.3, .5], [.4, 0]]), brow: K(t, [[0, 0], [.06, 3], [.3, 0]]), tail: 6 * g, fxy: K(t, [[.02, 0], [.1, 1], [.26, 1], [.38, 0]]) });
  } },
  // 2 idle extras
  tilt: { d: 1.5, extra: true, f: t => pose({ hrot: snap(t, [[0, 0], [.05, -15], [.62, 9], [1.2, 0]], .11), hx: snap(t, [[0, 0], [.05, -2], [.62, 3], [1.2, 0]], .11), px: snap(t, [[0, 0], [.02, 2], [.58, 3], [1.18, 0]], .07), brow: snap(t, [[0, 0], [.05, 1.6], [1.2, 0]], .1), brot: snap(t, [[0, 0], [.12, -1.5], [.7, 1.5], [1.25, 0]], .16) }) },
  ruffle: { d: 1.1, extra: true, f(t) { const p = K(t, [[.05, 0], [.25, 1], [.72, 1], [.95, 0]]), w = Math.sin(TAU * t / .13) * p;
    return pose({ puff: p, shiver: p, N: p > .45 ? 'puff' : 'rest', F: p > .45 ? 'puff' : 'rest', hrot: 5 * w, brot: 1.6 * w, by: K(t, [[0, 0], [.2, 3], [.8, 2], [.95, -1], [1.08, 0]]), eye: t > .12 && t < .82 ? 0 : 1, tail: 8 * w, fan: p }); } },
  scratch: { d: 1.9, extra: true, f(t) { const u = K(t, [[.1, 0], [.36, 1], [1.45, 1], [1.72, 0, io]]), s = u > .95 ? Math.sin(TAU * (t - .36) / .17) : 0;
    return pose({ grip: u, ffx: 0, ffy: 0, brot: -5 * u, bsx: 1, hrot: 17 * u + 2.5 * s, hx: -2 * u, hy: 4 * u, by: 1.5 * u, scr: s, eye: t > .34 && t < 1.5 ? 0 : 1, nr: 5 * u, tail: -9 * u + 2 * s, x: -4 * u, jaw: .2 * u }); } },
  look: { d: 2.3, extra: true, f: t => pose({ hrot: snap(t, [[0, 0], [.05, -4], [.7, 3], [1.3, -9], [1.95, 0]], .1), hx: snap(t, [[0, 0], [.05, -4.5], [.7, 4.5], [1.3, 1], [1.95, 0]], .1), px: snap(t, [[0, 0], [.02, -4.5], [.66, 4], [1.26, 1.5], [1.9, 0]], .06), py: snap(t, [[0, 0], [1.26, -4.5], [1.9, 0]], .06), brow: snap(t, [[0, 0], [1.3, 1.5], [1.95, 0]], .1), brot: snap(t, [[0, 0], [.12, -1.5], [.78, 2], [1.4, -1], [2, 0]], .18) }) }
};
KEYS.push('grip', 'scr'); REST.grip = 0; REST.scr = 0;
const EXTRAS = ['tilt', 'look', 'tilt', 'ruffle', 'look', 'scratch'];
// built-in mouth beats for when no sound level is given: uneven on purpose, loops in 1 s
const beats = t => K(t, [[0, .05], [.07, .75], [.15, .2], [.21, .5], [.29, .1], [.38, 1], [.52, .35], [.57, .6], [.66, .08], [.73, .08], [.8, .55], [.9, .15], [1, .05]]);

// ---------------------------------------------------------------- player
class Coco {
  static async create(el, opts) {
    opts = opts || {};
    const c = new Coco(el, opts), img = new Image();
    img.decoding = 'async'; if (opts.crossOrigin) img.crossOrigin = opts.crossOrigin;
    const src = opts.src || Coco.src;
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('Coco: could not load ' + src)); img.src = src; });
    c._mips(img); c._ready = true; c._start(); return c;
  }
  constructor(el, o) {
    this.el = el; this.size = o.size || 160; this.autoplay = o.autoplay !== false;
    const cv = this.canvas = document.createElement('canvas'); this.ctx = cv.getContext('2d');
    cv.style.display = 'block'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', o.label || 'Coco the parrot');
    el.appendChild(cv);
    this._listeners = {}; this._mood = 'idle'; this._prev = null; this._mt = 0; this._mw = 1; this._clip = null; this._out = null;
    this._talk = false; this._tw = 0; this._tt = 0; this.mouthOpen = null; this._jaw = 0; this._env = 0; this.lookX = 0; this.lookY = 0;
    this._look = { px: 0, py: 0, hx: 0, hy: 0, tx: 0, ty: 0 }; this._nextBlink = 1.8; this._blink = -1; this._nextExtra = 5; this._xi = 0;
    this._extras = o.idleExtras !== false; this._wear = { backpack: false, sunglasses: false }; this.facing = o.facing === 'left' ? -1 : 1;
    this._spr = { tail: [0, 0], wn: [0, 0], wf: [0, 0], head: [0, 0] }; this._last = null; this._wing = { N: { v: 'rest', p: null, t: 1 }, F: { v: 'rest', p: null, t: 1 } }; this.time = 0;
    this._flight = null; this._rand = o.random || Math.random; this.pose = pose();
    const mq = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
    this._calm = o.calm != null ? !!o.calm : !!(mq && mq.matches);
    if (o.calm == null && mq && mq.addEventListener) { this._mq = mq; this._mqf = e => { this.calm = e.matches; }; mq.addEventListener('change', this._mqf); }
    if (o.tap !== false) { this._tapf = () => this.trigger('tapped'); cv.addEventListener('click', this._tapf); cv.style.cursor = 'pointer'; }
    if (o.mood) this.mood = o.mood; this.resize(this.size);
  }
  // ---- controls
  get mood() { return this._mood; }
  set mood(m) {
    if (!MOODS[m]) throw new Error('Coco: unknown mood "' + m + '"');
    if (m === this._mood) return;
    this._prev = { m: this._mood, t: this._mt, w: 1 }; this._from = this._raw || null; this._mood = m; this._mt = 0; this._mw = 0; this._nextExtra = 5; this._emit('mood', m);
  }
  get talking() { return this._talk; }
  set talking(v) { v = !!v; if (v && !this._talk) this._tt = 0; this._talk = v; }
  get calm() { return this._calm; }
  set calm(v) { v = !!v; if (v && !this._calm) { this._finish('stopped'); this._flight = null; } this._calm = v; }
  /** Play an action. Resolves when Coco is back in his mood ('done') or something else took over ('stopped'). */
  trigger(name, o) {
    o = o || {};
    if (name === 'tapped' && this._mood === 'sleepy') { this.mood = 'idle'; name = 'wake'; }
    if (name === 'fly') { return this._play('takeoff', { flight: o.hold ? Infinity : o.seconds != null ? o.seconds : 2 }); }
    if (name === 'land') { return this._flight ? this._play('landing', {}) : Promise.resolve('done'); }
    if (!CLIPS[name]) return Promise.reject(new Error('Coco: unknown trigger "' + name + '"'));
    return this._play(name, o);
  }
  /** Lower the pointing wing and return to the current mood. */
  release() { if (this._clip && this._clip.c.hold) this._finish('done'); }
  /** Accessories he can wear: 'backpack', 'sunglasses'. */
  wear(item, on) { if (!(item in this._wear)) throw new Error('Coco: unknown accessory "' + item + '"'); this._wear[item] = on !== false; }
  on(ev, f) { (this._listeners[ev] = this._listeners[ev] || []).push(f); return () => { this._listeners[ev] = this._listeners[ev].filter(g => g !== f); }; }
  _emit(ev, d) { (this._listeners[ev] || []).slice().forEach(f => f(d)); }
  /** Let the beak follow a Web Audio node (his voice). Sets talking and mouthOpen; returns a function that stops it. */
  follow(node) {
    const a = node.context.createAnalyser(); a.fftSize = 1024; node.connect(a); const buf = new Float32Array(a.fftSize); let quiet = 0;
    const read = dt => { a.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v; const rms = Math.sqrt(e / buf.length);
      quiet = rms > .01 ? 0 : quiet + dt; this.talking = quiet < .35; this.mouthOpen = clamp((rms - .01) * 480, 0, 100); };
    if (this._read) this._read.stop(); const stop = () => { if (this._read !== read) return; this._read = null; node.disconnect(a); this.talking = false; this.mouthOpen = null; };
    read.stop = stop; this._read = read; return stop;
  }
  resize(size) {
    this.size = size; const s = size / TALL, dpr = Math.min(root.devicePixelRatio || 1, 3), cv = this.canvas;
    cv.width = Math.round(STAGE.w * s * dpr); cv.height = Math.round(STAGE.h * s * dpr); cv.style.width = STAGE.w * s + 'px'; cv.style.height = STAGE.h * s + 'px'; this._s = cv.width / STAGE.w;
    if (this._ready) this.draw();
  }
  destroy() {
    this._dead = true; if (this._read) this._read.stop(); root.cancelAnimationFrame(this._raf); this._finish('stopped'); if (this._mq) this._mq.removeEventListener('change', this._mqf); if (this._io) this._io.disconnect();
    if (this._tapf) this.canvas.removeEventListener('click', this._tapf); this.canvas.remove(); this._listeners = {};
  }
  _play(name, o) {
    this._finish('stopped'); if (this._calm) return Promise.resolve('done');
    const c = CLIPS[name], prev = this._raw;
    return new Promise(res => { this._clip = { name, c, t: 0, h: 0, o, res, from: prev, turn: o.side ? (o.side === 'left' ? -1 : 1) : 0 }; if (name !== 'landing') this._flight = null; this._emit('start', name); });
  }
  _finish(why) {
    const k = this._clip; if (!k) return; this._clip = null; this._out = { from: this._raw, t: 0 }; this._nextExtra = Math.max(this._nextExtra, 4); k.res(why); this._emit('end', k.name);
  }
  // ---- time
  _start() {
    const step = now => { if (this._dead) return; this._raf = root.requestAnimationFrame(step); const dt = Math.min((now - (this._then || now)) / 1000, .05); this._then = now; if (this._hidden) return; this.update(dt); this.draw(); };
    this.update(0); this.draw(); if (this.autoplay) this._raf = root.requestAnimationFrame(step);
    if (root.IntersectionObserver) { this._io = new IntersectionObserver(e => { this._hidden = !e[e.length - 1].isIntersecting; }); this._io.observe(this.canvas); }
  }
  /** Advance by dt seconds. Called for you unless autoplay is false. */
  update(dt) {
    if (this._read && dt > 0) this._read(dt);
    while (dt > .017) { this._tick(1 / 60); dt -= 1 / 60; } if (dt > 1e-4 || !this._raw) this._tick(dt);
  }
  _tick(dt) {
    this.time += dt; this._tt += dt; const calm = this._calm;
    // mood loop, blended over .18 s
    const M = MOODS[calm ? 'idle' : this._mood]; this._mt = (this._mt + dt); let P = M.f(calm ? 0 : this._mt % M.d);
    if (this._mw < 1) { this._mw = Math.min(1, this._mw + dt / .18); if (this._from && !calm) P = this._mix(this._from, P, io(this._mw), this._mw < .3); }
    // one-shot on top: .15 s in, .18 s out
    if (this._flight != null && !this._clip) { this._flight -= dt; const f = fly(this._ft = (this._ft || 0) + dt / .5); P = f; if (this._flight <= 0) { this._play('landing', {}); } }
    const k = this._clip;
    if (k) {
      k.t += dt; const over = k.t - k.c.d; let t = Math.min(k.t, k.c.d); if (over > 0) k.h = over;
      let q = k.c.f(t, k.h); if (k.t < .15 && k.from) q = this._mix(k.from, q, io(clamp(k.t / .15, 0, 1)), k.t < .04);
      this._raw = P = q;
      if (over >= 0 && !(k.c.hold && !(k.o.seconds != null && k.h > k.o.seconds))) {
        if (k.name === 'takeoff') { this._flight = k.o.flight; this._ft = 0; this._clip = null; this._landres = k.res; }
        else { this._clip = null; this._out = { from: P, t: 0 }; this._mt = 0; const r = k.name === 'landing' && this._landres; if (k.name === 'landing') { this._flight = null; this._landres = null; } if (r) r('done'); k.res('done'); this._emit('end', k.name); }
      }
    } else if (this._out) { this._out.t += dt; const w = clamp(this._out.t / .18, 0, 1); P = this._mix(this._out.from, P, io(w), w < .25); if (w >= 1) this._out = null; }
    this._raw = P; P = Object.assign({}, P);
    if (this._landres && !this._clip && this._flight == null) { this._landres('stopped'); this._landres = null; }
    // idle extras
    if (!calm && this._extras && this._mood === 'idle' && !this._talk && !this._clip && !this._out && this._flight == null) {
      if ((this._nextExtra -= dt) <= 0) { this._play(EXTRAS[this._xi++ % EXTRAS.length], {}); this._nextExtra = 6 + 6 * this._rand(); }
    }
    // talking
    const want = this._talk ? this.mouthOpen == null ? beats(this._tt % 1) : clamp(this.mouthOpen, 0, 100) / 100 : 0;
    this._tw += clamp((this._talk ? 1 : 0) - this._tw, -dt / .15, dt / .15);
    this._jaw += (want - this._jaw) * (1 - Math.exp(-dt / .022)); this._env += (want - this._env) * (1 - Math.exp(-dt / .09));
    P.jaw = lerp(P.jaw, this._jaw, this._tw); if (this._jaw > .02 && !this._talk) P.jaw = Math.max(P.jaw, this._jaw);
    if (!calm) { const e = this._env * this._tw; P.hrot += e * -5 + this._tw * 1.6 * sin(this._tt, 1, .1); P.hy += e * -1.6; P.brow += e > .5 ? (e - .5) * 7 : 0; P.nr += e * 2.5; }
    // look: eyes at once, head follows in quick steps
    const L = this._look, lx = calm ? 0 : clamp(this.lookX, -100, 100) / 100, ly = calm ? 0 : clamp(this.lookY, -100, 100) / 100, a = 1 - Math.exp(-dt / .035), b = 1 - Math.exp(-dt / .05);
    L.px += (lx - L.px) * a; L.py += (ly - L.py) * a; if (Math.hypot(lx - L.tx, ly - L.ty) > .14 || (!lx && !ly)) { L.tx = lx; L.ty = ly; } L.hx += (L.tx - L.hx) * b; L.hy += (L.ty - L.hy) * b;
    P.px = clamp(P.px + 4.6 * L.px, -5.4, 4.8); P.py = clamp(P.py - 5 * L.py, -5.4, 5.4); P.hx += 4 * L.hx; P.hrot += -11 * L.hy + 2.5 * L.hx * (L.hy >= 0 ? -1 : 1); P.hy -= 1.5 * L.hy;
    // blinking every 3 to 5 s
    if (this._blink >= 0) { this._blink += dt; if (this._blink > .17) { this._blink = -1; this._nextBlink = 3 + 2 * this._rand(); } } else if ((this._nextBlink -= dt) <= 0) this._blink = 0;
    if (this._blink >= 0 && P.eye > 0) { const u = this._blink; P.eye *= u < .05 ? 1 - u / .05 : u < .1 ? 0 : (u - .1) / .07; P.ink = 'sleep'; }
    // wings and tail settle last: springs driven by the body's movement
    const now = { x: P.x, y: P.y + P.by, r: P.brot + P.rot, h: P.hrot }, was = this._last || now; this._last = now;
    if (dt > 0 && !calm) {
      const vx = clamp((now.x - was.x) / dt, -300, 300), vy = clamp((now.y - was.y) / dt, -300, 300), vr = clamp((now.r - was.r) / dt, -300, 300), vh = clamp((now.h - was.h) / dt, -200, 200);
      this._spring('tail', clamp(-vy * .07 - vr * .05 - vh * .012, -16, 16), 260, 15, dt); this._spring('wn', clamp(vy * .05 - vr * .035 + vx * .02, -11, 11), 300, 17, dt); this._spring('wf', clamp(-vy * .04 - vr * .03, -9, 9), 300, 17, dt);
    } else for (const s in this._spr) this._spr[s] = [0, 0];
    P.tail += this._spr.tail[0]; P.nr += this._spr.wn[0]; P.fr += this._spr.wf[0]; P.spread += this._spr.wn[0] * .7;
    for (const s of ['N', 'F']) { const w = this._wing[s]; if (P[s] !== w.v) { w.p = w.v; w.v = P[s]; w.t = 0; } w.t = Math.min(1, w.t + dt / .11); }
    this.pose = P;
  }
  _spring(n, target, k, c, dt) { const s = this._spr[n]; s[1] += (k * (target - s[0]) - c * s[1]) * dt; s[0] += s[1] * dt; }
  _mix(a, b, w, early) {
    const o = {}; for (const n of KEYS) o[n] = lerp(a[n] == null ? REST[n] : a[n], b[n] == null ? REST[n] : b[n], w);
    const s = early ? a : b; o.N = s.N; o.F = s.F; o.ink = b.eye < a.eye ? b.ink : a.eye < .3 ? a.ink : b.ink;
    // turning wing drawings: their angles are not comparable, so only blend within one drawing
    if (a.N !== b.N) o.nr = s.nr; if (a.F !== b.F) o.fr = s.fr; if (Math.sign(a.turn) !== Math.sign(b.turn)) o.turn = Math.abs(o.turn) < .12 ? .12 * Math.sign(o.turn || 1) : o.turn;
    o.page = b.page; return o;
  }
  // ---- drawing
  _mips(img) {
    this._img = [img]; let w = img.width, h = img.height, src = img;
    for (let i = 1; i < 4; i++) { w /= 2; h /= 2; const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); this._img.push(c); src = c; }
  }
  _p(n, x, y, alpha) { // draw one part; position is that of its anchor
    const p = ATLAS.parts[n], R = ATLAS.scale, m = this._lv, f = 1 / (1 << m), c = this.ctx; if (alpha != null) { if (alpha <= .01) return; c.globalAlpha = alpha; }
    c.drawImage(this._img[m], p[0] * f, p[1] * f, p[2] * f, p[3] * f, (x || 0) + p[4], (y || 0) + p[5], p[2] / R, p[3] / R); if (alpha != null) c.globalAlpha = 1;
  }
  _at(x, y, rot, sx, sy, f) { const c = this.ctx; c.save(); c.translate(x, y); if (rot) c.rotate(rot * DEG); if (sx !== 1 || sy !== 1) c.scale(sx, sy); c.translate(-x, -y); f(); c.restore(); }
  _wingOne(s, v, r, sc, alpha, P) {
    if (alpha <= .01) return; const c = this.ctx;
    if (v === 'rest') {
      if (s === 'N') this._at(57, 97, r, sc, sc, () => { this._at(50, 122, -P.spread * .6, 1, 1, () => this._p('wingN_long', 0, 0, alpha)); this._p('wingN_up', 0, 0, alpha); });
      else this._at(104, 98, r, sc, sc, () => this._p('wingF_rest', 0, 0, alpha)); return;
    }
    const a = ALEN[s][v]; this._at(a[0], a[1], r, sc, sc, () => this._p(s + '_' + v, a[0], a[1], alpha));
  }
  _wings(s, P, layer) {
    const w = this._wing[s], r = s === 'N' ? P.nr : P.fr, sc = s === 'N' ? P.ns : P.fs, front = v => s === 'N' ? 'front' : v === 'chin' ? 'chest' : v === 'hug' ? 'front' : 'back';
    const e = out(w.t); let d = 0; if (w.p) { d = DIR[s][w.v] - DIR[s][w.p]; d = clamp(d, -70, 70); }
    if (w.p && w.t < 1) { // wings fold shut and pop open; nothing fades, so there are no ghosts
      const open = BIG[w.v] && !BIG[w.p], shut = BIG[w.p] && !BIG[w.v];
      if (w.t < (shut ? .6 : .3) && front(w.p) === layer) this._wingOne(s, w.p, d * .8 * e, sc * (shut ? 1 - .75 * e : 1), 1, P);
      if (front(w.v) === layer) this._wingOne(s, w.v, r - d * .5 * (1 - e), sc * (open ? .5 + .5 * e : .9 + .1 * e), 1, P);
    }
    else if (front(w.v) === layer) this._wingOne(s, w.v, r, sc, 1, P);
  }
  draw() {
    const c = this.ctx, P = this.pose, s = this._s; if (!this._img) return;
    const den = s / ATLAS.scale; this._lv = den > .62 ? 0 : den > .31 ? 1 : den > .155 ? 2 : 3;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.setTransform(s, 0, 0, s, STAGE.x * s, STAGE.y * s);
    const face = this.facing * (this._clip && this._clip.turn || 1), turn = P.turn * face, cx = 68, jit = P.shiver ? Math.sin(this.time * 95) * .7 * P.shiver : 0;
    // the page he stamps lies on the floor, so it does not move with him
    if (P.sbook > .01) { c.save(); c.translate(cx, 0); c.scale(face, 1); c.translate(-cx, 0); const k = lerp(.7, 1, P.sbook); this._at(88, 187, 0, k, k, () => { this._p('sbook', 86, 188, P.sbook); if (P.stamp > 0) this._at(109, 178, 0, 1.3 * P.stamp, 1.3 * P.stamp, () => this._p('stamp', 109, 178, P.sbook)); }); c.restore(); }
    c.save(); c.translate(cx + P.x * face, P.y); c.scale(Math.abs(turn) < .3 ? .3 * (turn < 0 ? -1 : 1) : turn, 1); c.translate(-cx, 0);
    if (P.rot) { c.translate(68, 118); c.rotate(P.rot * DEG); c.translate(-68, -118); }
    if (P.sx !== 1 || P.sy !== 1) { c.translate(68, FLOOR); c.scale(P.sx, P.sy); c.translate(-68, -FLOOR); }
    const puff = P.puff, bsx = P.bsx + .045 * puff, bsy = P.bsy + .012 * puff;
    const torso = f => { c.save(); c.translate(66 + jit, 168 + P.by); c.rotate(P.brot * DEG); c.scale(bsx, bsy); c.translate(-66, -168); f(); c.restore(); };
    const head = f => { c.save(); c.translate(70 + P.hx, 80 + P.hy); c.rotate((P.hrot + jit * 1.5) * DEG); c.translate(-70, -80); f(); c.restore(); };
    torso(() => {
      if (this._wear.backpack) this._at(40, 100, 0, .96, .96, () => this._p('backpack', 48, 100));
      const f = P.fan; for (const [n, k] of [['tail1', 5], ['tail3', -5], ['tail2', 0]]) this._at(46, 148, P.tail + k * f, 1, 1, () => this._p(n));
      this._wings('F', P, 'back');
      if (puff > .05) { head(() => { this._at(64, 60, 0, .82 + .18 * puff, .82 + .18 * puff, () => { this._p('ruff_l', 32, 70); this._p('ruff_r', 99, 78); }); }); }
    });
    if (P.tuck > .5) torso(() => { this._at(80, 166, 24, 1, 1, () => this._p('foot_dn', 78, 160)); this._at(56, 168, 24, 1, 1, () => this._p('foot_dn', 54, 163)); });
    else { if (!(P.grip > .05)) this._at(78 + P.ffx, 165 + P.ffy, P.ffr, 1, 1, () => this._p('footF', P.ffx, P.ffy)); this._at(55 + P.nfx, 167 + P.nfy, P.nfr, 1, 1, () => this._p('footN', P.nfx, P.nfy)); }
    torso(() => {
      this._p('body');
      this._wings('F', P, 'chest');
      head(() => this._face(P));
      if (P.grip > .05) { const u = P.grip, x = lerp(80, 86, u) + P.scr * 1.2, y = lerp(168, 98, u) + P.scr * 2; this._at(x, y, lerp(70, -8, u) + P.scr * 9, 1.15, 1.15, () => this._p('foot_grip', x, y)); }
      if (P.book > .01) this._at(78, 135, 0, lerp(.8, 1, P.book), lerp(.8, 1, P.book), () => { this._p('book', 82, 124, P.book);
        if (P.page >= 0) { const a = PI * P.page, w = Math.cos(a); c.save(); c.translate(85.2, 100.2); c.transform(Math.abs(w) < .08 ? .08 : w, 0, 0, 1 + 1.5 * Math.sin(a), 0, -3 * Math.sin(a)); this._p('page', 0, 0); c.restore(); } });
      if (P.heart > .01) this._at(82, 112 + P.hearty, 0, P.heart, P.heart, () => this._p('heart', 82, 112 + P.hearty, clamp(P.heart * 2, 0, 1)));
      this._wings('F', P, 'front'); this._wings('N', P, 'front');
      const fx = (n, v, x, y) => { if (v > .01) this._at(x, y, 0, lerp(.5, 1, v), lerp(.5, 1, v), () => this._p(n, x, y, clamp(v, 0, 1))); };
      fx('fx_yellow', P.fxy, 112, 26); fx('fx_blue', P.fxb, 108, 26); fx('fx_green', P.fxg, 22, 40); fx('fx_lines', P.fxl, 150, 78);
      if (P.love > 0 && P.love < 1) for (const [x, d, k] of [[98, 0, .26], [120, .22, .32]]) { const u = clamp((P.love - d) / .72, 0, 1); if (u > 0 && u < 1) this._at(x, 22 - 24 * out(u), 0, 1, 1, () => { c.translate(x + 3 * Math.sin(u * 6), 22 - 24 * out(u)); c.scale(k, k); this._p('heart', 0, 0, clamp(Math.min(u * 6, (1 - u) * 3), 0, 1)); }); }
    });
    c.restore();
  }
  _face(P) {
    const c = this.ctx; this._p('head');
    if (P.eye > .3) {
      const o = Math.min(P.eye, 1), lid = lerp(62, 33, o), s = P.eye > 1 ? P.eye : 1;
      c.save(); if (o < .995) { c.beginPath(); const q = clamp((1 - o) * 8, 0, 1) * (4 + Math.max(0, P.hrot) * .32); c.moveTo(48, lid + 2 + q); c.quadraticCurveTo(65, lid - 3.5, 82, lid + 2 - q); c.lineTo(82, 64); c.lineTo(48, 64); c.closePath(); c.clip(); }
      if (s !== 1) { c.translate(65.3, 47); c.scale(s, s); c.translate(-65.3, -47); }
      this._p('eye_white'); c.save(); c.beginPath(); c.ellipse(65.2, 47.1, 11.4, 13.1, 0, 0, TAU); c.clip(); c.translate(P.px + 67.7, P.py + 47); c.scale(P.ps, P.ps); c.translate(-67.7, -47); this._p('pupil'); c.restore(); c.restore();
    } else this._p(P.ink === 'happy' ? 'eye_happy' : 'eye_sleep', 65.5, P.ink === 'happy' ? 47 : 51);
    if (this._wear.sunglasses) this._p('shades', 66, 47);
    const j = clamp(P.jaw, 0, 1.1);
    this._at(85, 53, 17 * j, 1, 1, () => { this._p('jaw', -.8 * j, 5.5 * j); if (j > .15) this._p('tongue', 88 - .8 * j, 56 + 4 * j, clamp((j - .15) * 5, 0, 1)); });
    this._at(85, 53, -6 * j, 1, 1, () => { this._p('brow', 0, -Math.min(P.brow, 2.6)); this._p('beak_up'); });
  }
}
Coco.src = (root.document && document.currentScript && document.currentScript.src ? new URL('coco.webp', document.currentScript.src).href : 'coco.webp');
Coco.moods = Object.keys(MOODS);
Coco.triggers = Object.keys(CLIPS).filter(n => n !== 'takeoff' && n !== 'landing' && n !== 'wake').concat('fly', 'land');
Coco._ = { MOODS, CLIPS, KEYS };
if (typeof module === 'object' && module.exports) module.exports = Coco; else root.Coco = Coco;
})(typeof window !== 'undefined' ? window : globalThis);
