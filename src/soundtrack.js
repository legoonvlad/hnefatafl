// Calm procedural Nordic ambient melodies using Web Audio API.
// Designed to be non-distracting, warm, organic, and smoothly crossfaded.

export const PROC_TRACK_IDS = [
  'fjord-mist',
  'quiet-hearth',
  'winter-barrow',
  'amber-hall',
  'northern-drift',
];

export const SOUNDTRACK_COUNT = 1 + PROC_TRACK_IDS.length; // mountain-pass + 5 procedural melodies

/**
 * Picks a random track index from a shuffle bag, never repeating currentIdx consecutively.
 */
export function pickNextTrackIndex(total, currentIdx, bag) {
  if (total <= 1) return 0;
  if (!bag.length) {
    for (let i = 0; i < total; i++) {
      if (i !== currentIdx) bag.push(i);
    }
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  const next = bag.pop();
  return next === currentIdx ? (currentIdx + 1) % total : next;
}

const NOTE_HZ = {
  C2: 65.41, D2: 73.42, E2: 82.41, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
};

const COMPOSITIONS = {
  // 1. D Dorian: calm mist over still fjords (58 BPM)
  'fjord-mist': {
    bpm: 58,
    durationSec: 58,
    drones: [
      { time: 0, note: 'D2', dur: 16, fifth: 'A2', gain: 0.14 },
      { time: 16, note: 'C2', dur: 14, fifth: 'G2', gain: 0.13 },
      { time: 30, note: 'G2', dur: 12, fifth: 'D3', gain: 0.12 },
      { time: 42, note: 'D2', dur: 15, fifth: 'A2', gain: 0.14 },
    ],
    lyre: [
      [1.5, 'D4', 0.11], [3.5, 'A4', 0.1], [6.0, 'F4', 0.09], [8.5, 'E4', 0.08],
      [11.0, 'D4', 0.1], [14.0, 'A3', 0.08],
      [17.5, 'C4', 0.1], [20.0, 'G4', 0.09], [22.5, 'E4', 0.08], [25.0, 'D4', 0.09],
      [28.0, 'C4', 0.08],
      [31.5, 'G3', 0.1], [34.0, 'D4', 0.1], [36.5, 'B4', 0.08], [39.0, 'A4', 0.09],
      [43.5, 'D4', 0.1], [46.0, 'F4', 0.09], [48.5, 'E4', 0.08], [51.0, 'D4', 0.09],
      [54.0, 'A3', 0.07],
    ],
    flute: [
      [9.0, 'A4', 4.5, 0.045],
      [23.0, 'G4', 4.2, 0.042],
      [37.0, 'A4', 4.0, 0.04],
      [49.5, 'D4', 5.0, 0.045],
    ],
  },

  // 2. A Aeolian: warm timber hearth at dusk (54 BPM)
  'quiet-hearth': {
    bpm: 54,
    durationSec: 60,
    drones: [
      { time: 0, note: 'A2', dur: 16, fifth: 'E3', gain: 0.13 },
      { time: 16, note: 'G2', dur: 14, fifth: 'D3', gain: 0.12 },
      { time: 30, note: 'E2', dur: 14, fifth: 'B2', gain: 0.12 },
      { time: 44, note: 'A2', dur: 15, fifth: 'E3', gain: 0.13 },
    ],
    lyre: [
      [2.0, 'A3', 0.1], [4.5, 'E4', 0.1], [7.0, 'C4', 0.09], [9.5, 'B3', 0.08],
      [12.5, 'A3', 0.09],
      [17.5, 'G3', 0.1], [20.5, 'D4', 0.09], [23.0, 'B3', 0.08], [26.0, 'G4', 0.08],
      [31.5, 'E4', 0.09], [34.5, 'B3', 0.08], [37.5, 'C4', 0.09], [40.5, 'D4', 0.08],
      [45.5, 'A3', 0.1], [48.5, 'E4', 0.1], [51.5, 'C4', 0.08], [54.5, 'A3', 0.08],
    ],
    flute: [
      [8.0, 'E4', 4.8, 0.042],
      [24.0, 'D4', 4.5, 0.04],
      [39.0, 'E4', 4.2, 0.042],
      [52.0, 'A4', 5.0, 0.036],
    ],
  },

  // 3. E Minor Pentatonic: quiet winter barrow (52 BPM)
  'winter-barrow': {
    bpm: 52,
    durationSec: 62,
    drones: [
      { time: 0, note: 'E2', dur: 18, fifth: 'B2', gain: 0.14 },
      { time: 18, note: 'D2', dur: 14, fifth: 'A2', gain: 0.13 },
      { time: 32, note: 'B2', dur: 14, fifth: 'E3', gain: 0.12 },
      { time: 46, note: 'E2', dur: 15, fifth: 'B2', gain: 0.14 },
    ],
    lyre: [
      [2.0, 'E4', 0.1], [5.0, 'B4', 0.09], [8.0, 'A4', 0.08], [11.5, 'G4', 0.09],
      [14.5, 'E4', 0.08],
      [19.5, 'D4', 0.1], [22.5, 'A4', 0.09], [25.5, 'G4', 0.08], [28.5, 'D4', 0.08],
      [33.5, 'B3', 0.09], [36.5, 'E4', 0.1], [39.5, 'G4', 0.09], [42.5, 'A4', 0.08],
      [47.5, 'B4', 0.09], [50.5, 'G4', 0.08], [53.5, 'E4', 0.1], [56.5, 'B3', 0.08],
    ],
    flute: [
      [10.0, 'B4', 4.8, 0.038],
      [26.0, 'A4', 4.5, 0.038],
      [41.0, 'E4', 5.0, 0.042],
      [54.5, 'E4', 4.5, 0.036],
    ],
  },

  // 4. G Mixolydian: amber light in the longhall (60 BPM)
  'amber-hall': {
    bpm: 60,
    durationSec: 56,
    drones: [
      { time: 0, note: 'G2', dur: 14, fifth: 'D3', gain: 0.13 },
      { time: 14, note: 'C2', dur: 14, fifth: 'G2', gain: 0.12 },
      { time: 28, note: 'D2', dur: 14, fifth: 'A2', gain: 0.12 },
      { time: 42, note: 'G2', dur: 13, fifth: 'D3', gain: 0.13 },
    ],
    lyre: [
      [1.5, 'G3', 0.1], [4.0, 'D4', 0.1], [6.5, 'B4', 0.08], [9.0, 'A4', 0.09],
      [11.5, 'G4', 0.09],
      [15.5, 'C4', 0.1], [18.0, 'G4', 0.09], [20.5, 'F4', 0.08], [23.0, 'E4', 0.08],
      [25.5, 'C4', 0.08],
      [29.5, 'D4', 0.1], [32.0, 'A4', 0.09], [34.5, 'G4', 0.09], [37.0, 'F4', 0.08],
      [39.5, 'D4', 0.08],
      [43.5, 'G3', 0.1], [46.0, 'D4', 0.1], [48.5, 'B4', 0.08], [51.0, 'G4', 0.09],
    ],
    flute: [
      [7.5, 'D4', 4.2, 0.042],
      [21.0, 'E4', 4.2, 0.04],
      [35.0, 'A4', 4.0, 0.038],
      [49.0, 'G4', 4.5, 0.042],
    ],
  },

  // 5. C Dorian: northern starlight drift (56 BPM)
  'northern-drift': {
    bpm: 56,
    durationSec: 60,
    drones: [
      { time: 0, note: 'C2', dur: 16, fifth: 'G2', gain: 0.14 },
      { time: 16, note: 'G2', dur: 14, fifth: 'D3', gain: 0.12 },
      { time: 30, note: 'A2', dur: 14, fifth: 'E3', gain: 0.11 },
      { time: 44, note: 'C2', dur: 15, fifth: 'G2', gain: 0.14 },
    ],
    lyre: [
      [2.0, 'C4', 0.1], [4.5, 'G4', 0.1], [7.5, 'Bb4', 0.08], [10.0, 'A4', 0.08],
      [13.0, 'G4', 0.09],
      [17.5, 'G3', 0.1], [20.5, 'D4', 0.09], [23.5, 'F4', 0.09], [26.5, 'C4', 0.08],
      [31.5, 'A3', 0.09], [34.5, 'E4', 0.09], [37.5, 'G4', 0.09], [40.5, 'D4', 0.08],
      [45.5, 'C4', 0.1], [48.5, 'G4', 0.09], [51.5, 'Bb4', 0.08], [54.5, 'G4', 0.08],
    ],
    flute: [
      [8.5, 'G4', 4.6, 0.04],
      [24.0, 'C4', 4.5, 0.042],
      [38.0, 'G4', 4.4, 0.038],
      [52.0, 'C5', 4.8, 0.034],
    ],
  },
};

const impulseCache = new WeakMap();

function getWarmHallImpulse(ctx) {
  let cached = impulseCache.get(ctx);
  if (cached) return cached;
  const seconds = 3.6;
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.7);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env * 0.42;
    }
  }
  impulseCache.set(ctx, buf);
  return buf;
}

function scheduleDrone(ctx, bus, startAt, { time, note, dur, fifth, gain }) {
  const t = startAt + time;
  const f1 = NOTE_HZ[note];
  const f2 = fifth ? NOTE_HZ[fifth] : null;
  if (!f1) return;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420, t);
  filter.Q.setValueAtTime(0.6, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(gain, t + 2.4);
  env.gain.setValueAtTime(gain * 0.92, t + Math.max(2.6, dur - 3.2));
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  filter.connect(env).connect(bus);

  for (const [freq, detune] of [
    [f1, -4],
    [f1, 4],
    ...(f2 ? [[f2, 2]] : []),
  ]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime(detune, t);
    osc.connect(filter);
    osc.start(t);
    osc.stop(t + dur + 0.1);
  }
}

function scheduleLyre(ctx, bus, startAt, time, note, level) {
  const t = startAt + time;
  const freq = NOTE_HZ[note];
  if (!freq) return;

  const osc1 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, t);

  const overGain = ctx.createGain();
  overGain.gain.setValueAtTime(0.22, t);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(2200, freq * 4.5), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.4), t + 2.6);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(level, t + 0.028);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 4.4);

  osc1.connect(lp);
  osc2.connect(overGain).connect(lp);
  lp.connect(env).connect(bus);

  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + 4.5);
  osc2.stop(t + 4.5);
}

function scheduleFlute(ctx, bus, startAt, time, note, dur, level) {
  const t = startAt + time;
  const freq = NOTE_HZ[note];
  if (!freq) return;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t);

  const vib = ctx.createOscillator();
  vib.frequency.setValueAtTime(4.2, t);
  const vibGain = ctx.createGain();
  vibGain.gain.setValueAtTime(2.5, t);
  vib.connect(vibGain).connect(osc.frequency);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(level, t + 0.9);
  env.gain.setValueAtTime(level * 0.85, t + Math.max(1.0, dur - 1.4));
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(env).connect(bus);
  osc.start(t);
  vib.start(t);
  osc.stop(t + dur + 0.1);
  vib.stop(t + dur + 0.1);
}

/**
 * Creates a playable, smoothly-gainable procedural Nordic ambient track.
 */
export function createProceduralTrack(ctx, trackId, { onEnded } = {}) {
  const comp = COMPOSITIONS[trackId] || COMPOSITIONS[PROC_TRACK_IDS[0]];
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);

  const warmth = ctx.createBiquadFilter();
  warmth.type = 'lowpass';
  warmth.frequency.setValueAtTime(2600, ctx.currentTime);
  warmth.Q.setValueAtTime(0.5, ctx.currentTime);

  const dry = ctx.createGain();
  dry.gain.setValueAtTime(0.65, ctx.currentTime);

  const wet = ctx.createGain();
  wet.gain.setValueAtTime(0.35, ctx.currentTime);

  const convolver = ctx.createConvolver();
  convolver.buffer = getWarmHallImpulse(ctx);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);

  bus.connect(warmth);
  warmth.connect(dry).connect(master);
  warmth.connect(convolver).connect(wet).connect(master);
  master.connect(ctx.destination);

  let started = false;
  let stopped = false;
  let endTimer = null;

  return {
    start(targetVol, fadeMs = 2400) {
      if (started || stopped) return;
      started = true;
      const now = ctx.currentTime;
      bus.gain.setValueAtTime(1.0, now);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(Math.max(0.0001, targetVol), now + fadeMs / 1000);

      for (const d of comp.drones) scheduleDrone(ctx, bus, now, d);
      for (const [t, n, lvl] of comp.lyre) scheduleLyre(ctx, bus, now, t, n, lvl);
      for (const [t, n, dur, lvl] of comp.flute) scheduleFlute(ctx, bus, now, t, n, dur, lvl);

      // Gentle end fadeout
      const fadeOutStart = Math.max(4, comp.durationSec - 3.5);
      master.gain.setValueAtTime(Math.max(0.0001, targetVol), now + fadeOutStart);
      master.gain.linearRampToValueAtTime(0.0001, now + comp.durationSec);

      endTimer = window.setTimeout(() => {
        if (!stopped) onEnded?.();
      }, comp.durationSec * 1000);
    },
    setVolume(targetVol, fadeMs = 60) {
      if (stopped || !started) return;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(Math.max(0.0001, targetVol), now + fadeMs / 1000);
    },
    stop(fadeMs = 400) {
      if (stopped) return;
      stopped = true;
      if (endTimer) {
        clearTimeout(endTimer);
        endTimer = null;
      }
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
      window.setTimeout(() => {
        try {
          master.disconnect();
          bus.disconnect();
          convolver.disconnect();
        } catch {
          // ignore cleanup
        }
      }, fadeMs + 80);
    },
  };
}
