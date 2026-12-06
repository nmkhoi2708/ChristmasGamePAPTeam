/**
 * Tiny synthesized Christmas sound kit (Web Audio, no files).
 * Sleigh bells, a glockenspiel jingle, gym clanks and wafer snaps.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

function ac(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

/** A glockenspiel-ish bell: sine + inharmonic partials. */
function bell(freq: number, when = 0, vol = 0.25, decay = 0.9) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + when;
  for (const [mult, v] of [[1, 1], [2.76, 0.35], [5.4, 0.15]] as const) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    env(g, t, vol * v, 0.005, decay / mult ** 0.5);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

function noise(when: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q = 1) {
  const a = ac();
  if (!a || !master || !noiseBuf) return;
  const t = a.currentTime + when;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.createGain();
  env(g, t, vol, 0.003, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

function tone(freq: number, when: number, dur: number, vol: number, type: OscillatorType, slideTo?: number) {
  const a = ac();
  if (!a || !master) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, vol, 0.01, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** One shake of sleigh bells. */
function sleigh(when = 0, vol = 0.18) {
  for (let i = 0; i < 4; i++) noise(when + i * 0.035, 0.12, vol, 'bandpass', 6500 + Math.random() * 2500, 6);
}

const N = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, G4: 392 };

export const sfx = {
  /** Unlocks audio on the first user gesture. */
  unlock: () => void ac(),
  tick: () => bell(2093, 0, 0.04, 0.08),
  talk: () => bell(N.G5 + Math.random() * 60, 0, 0.05, 0.12),
  /** A heavy door: latch click, then the thud. */
  door: () => { noise(0, 0.04, 0.25, 'highpass', 2500); noise(0.07, 0.2, 0.4, 'lowpass', 350); tone(130, 0.07, 0.16, 0.18, 'triangle', 70); },
  repStart: () => { sleigh(0, 0.1); },
  clank: () => {
    noise(0, 0.25, 0.5, 'lowpass', 500);
    tone(180, 0, 0.18, 0.25, 'triangle', 90);
    bell(1400, 0.01, 0.08, 0.3);
  },
  /** Jingle-bells motif (public-domain tune). */
  excellent: () => {
    [N.E5, N.E5, N.E5].forEach((f, i) => bell(f, i * 0.09, 0.22, 0.5));
    sleigh(0, 0.16);
  },
  good: () => { bell(N.C5, 0, 0.2, 0.5); bell(N.G5, 0.08, 0.2, 0.6); sleigh(0.05, 0.1); },
  normal: () => { bell(N.C5, 0, 0.18, 0.45); },
  bad: () => {
    tone(330, 0, 0.35, 0.18, 'square', 160);
    tone(247, 0.18, 0.45, 0.16, 'square', 110);
    noise(0.1, 0.3, 0.3, 'lowpass', 300);
  },
  matcha: () => { [N.C6, N.G5, N.C6 * 1.5].forEach((f, i) => bell(f, i * 0.05, 0.14, 0.35)); noise(0, 0.05, 0.3, 'highpass', 3000); },
  choco: () => { noise(0, 0.06, 0.35, 'highpass', 2500); tone(500, 0.02, 0.25, 0.12, 'sawtooth', 200); },
  combo: (n: number) => bell(N.C6 * 2 ** (Math.min(n, 6) / 12), 0, 0.12, 0.4),
  /** Full "Jingle Bells" chorus opening for the results screen. */
  fanfare: () => {
    const notes: [number, number][] = [
      [N.E5, 0], [N.E5, 0.18], [N.E5, 0.36], [N.E5, 0.72], [N.E5, 0.9], [N.E5, 1.08],
      [N.E5, 1.44], [N.G5, 1.62], [N.C5, 1.8], [N.D5, 2.0], [N.E5, 2.2],
    ];
    notes.forEach(([f, t]) => bell(f, t, 0.2, 0.7));
    sleigh(0, 0.12); sleigh(0.72, 0.12); sleigh(1.44, 0.12); sleigh(2.2, 0.16);
  },
  /** 6-7 button mash: a short bright blip per key, 6 lower than 7. */
  six: () => { tone(660, 0, 0.07, 0.12, 'square'); bell(N.E5 * 2, 0, 0.05, 0.12); },
  seven: () => { tone(880, 0, 0.07, 0.12, 'square'); bell(N.G5 * 2, 0, 0.05, 0.12); },
  wrong: () => { tone(160, 0, 0.12, 0.16, 'sawtooth', 90); },
  countdown: (go = false) => go ? (bell(N.C6, 0, 0.25, 0.6), sleigh(0, 0.14)) : bell(N.G5, 0, 0.2, 0.35),
  /** The 67 sting: "six" low, "SEVEN" up high, then a bell shower. */
  sixSeven: () => {
    tone(392, 0, 0.18, 0.2, 'square', 523); tone(784, 0.2, 0.35, 0.22, 'square', 1046);
    [N.C6, N.E5 * 2, N.G5 * 2, N.C6 * 2].forEach((f, i) => bell(f, 0.3 + i * 0.07, 0.16, 0.6));
    sleigh(0.3, 0.2);
  },
  /** Bird photo: mechanical shutter click + film wind. */
  shutter: () => {
    noise(0, 0.03, 0.5, 'highpass', 3000); noise(0.06, 0.04, 0.4, 'bandpass', 1800, 2);
    tone(90, 0.12, 0.12, 0.08, 'sawtooth', 140); noise(0.12, 0.14, 0.12, 'bandpass', 900, 3);
  },
  /** A small bird chirp; pitch varies so a flock doesn't sound like one bird. */
  chirp: (p = 1) => { tone(2600 * p, 0, 0.05, 0.06, 'sine', 3400 * p); tone(3000 * p, 0.07, 0.05, 0.05, 'sine', 2400 * p); },
  /** Snowman Dash: lane switch whoosh, jump, crash into snow, pickup blip rising with the streak. */
  dashStep: () => { noise(0, 0.06, 0.18, 'bandpass', 1400, 2); },
  dashJump: () => { tone(300, 0, 0.14, 0.1, 'square', 620); },
  dashCrash: () => { noise(0, 0.3, 0.55, 'lowpass', 700); tone(200, 0, 0.25, 0.18, 'triangle', 70); sleigh(0.05, 0.08); },
  dashCoin: (n = 0) => bell(N.C6 * 2 ** ((n % 8) / 12), 0, 0.09, 0.18),
  sad: () => { [N.E5, N.D5, N.C5, N.G4].forEach((f, i) => bell(f, i * 0.22, 0.18, 0.8)); },
  /** Aura Farm: an orb absorbed (a soft whoosh + a bell climbing a pentatonic scale with the combo). */
  auraHit: (n = 0) => {
    const scale = [0, 2, 4, 7, 9];
    const step = n % 10;
    bell(N.C5 * 2 ** ((scale[step % 5] + 12 * Math.floor(step / 5)) / 12), 0, 0.12, 0.35);
    noise(0, 0.08, 0.1, 'highpass', 4000);
  },
  /** An orb faded away before you got it. */
  auraFade: () => { tone(220, 0, 0.18, 0.08, 'sine', 140); },
  /** Clicked a yap bubble: a deflating blat. */
  yap: () => { tone(420, 0, 0.09, 0.14, 'square', 300); tone(300, 0.1, 0.16, 0.14, 'square', 160); },
  /** The aura reached a new tier: a rising shimmer, bigger for higher tiers. */
  auraTier: (t = 1) => {
    [N.C5, N.E5, N.G5, N.C6, N.E5 * 2].slice(0, 2 + t).forEach((f, i) => bell(f, i * 0.06, 0.16, 0.7));
    noise(0, 0.4, 0.12, 'highpass', 5000);
  },
  /** Hype Night: a hit note (the melody only plays when you hit it), the backing band, a miss and the crowd. */
  hypeNote: (freq: number, perfect = true) => { bell(freq, 0, perfect ? 0.22 : 0.16, 0.6); tone(freq, 0, 0.16, 0.05, 'triangle'); },
  hypeMiss: () => { tone(150, 0, 0.16, 0.12, 'sawtooth', 95); },
  kick: () => { tone(140, 0, 0.14, 0.32, 'sine', 45); },
  hat: (vol = 0.05) => { noise(0, 0.035, vol, 'highpass', 7500); },
  snare: () => { noise(0, 0.14, 0.16, 'bandpass', 1900, 0.8); tone(220, 0, 0.06, 0.06, 'triangle', 160); },
  bass: (freq: number) => { tone(freq, 0, 0.32, 0.14, 'triangle'); },
  bells: (vol = 0.08) => sleigh(0, vol),
  cheer: (level = 1) => { noise(0, 0.9, 0.04 + level * 0.04, 'bandpass', 1100, 0.5); noise(0.05, 0.7, 0.02 + level * 0.03, 'bandpass', 2600, 0.7); },
  firework: () => { tone(300, 0, 0.35, 0.05, 'sine', 1400); noise(0.35, 0.6, 0.28, 'lowpass', 900); noise(0.4, 0.5, 0.08, 'highpass', 6000); },
  /** Block Exam: a block clunks into place (pitch varies by block type). */
  blockPlace: (k = 0) => { noise(0, 0.05, 0.22, 'lowpass', 900 + k * 160); tone(220 + k * 40, 0, 0.06, 0.08, 'triangle', 150 + k * 30); },
  blockErase: () => { noise(0, 0.08, 0.12, 'highpass', 2500); },
  /** A grade stamped on the blueprint: thump, then a jingle that brightens with the grade (0 = F .. 5 = A+). */
  stamp: (g = 3) => {
    noise(0, 0.12, 0.4, 'lowpass', 500); tone(120, 0, 0.12, 0.25, 'sine', 60);
    [N.C5, N.E5, N.G5, N.C6, N.E5 * 2, N.G5 * 2].slice(0, 1 + g).forEach((f, i) => bell(f, 0.12 + i * 0.06, 0.14, 0.5));
  },
  /** The blueprint card flips face down (closed-book question). */
  rip: (p = 0) => { noise(0, 0.07, 0.16, 'bandpass', 1800 + p * 2400, 1.4); },
  tear: () => { noise(0, 0.22, 0.3, 'highpass', 2200); tone(900, 0, 0.12, 0.05, 'sawtooth', 300); },
  flip: () => { noise(0, 0.15, 0.18, 'bandpass', 1800, 0.7); },
};
