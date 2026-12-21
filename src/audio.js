import { useEffect, useRef, useState } from 'react';
import { Howl, Howler } from 'howler';
import { asset } from './assets.js';
import { KING } from './engine.js';
import {
  PROC_TRACK_IDS,
  SOUNDTRACK_COUNT,
  createProceduralTrack,
  pickNextTrackIndex,
} from './soundtrack.js';

export function useSoundtrack(prefs) {
  const [activated, setActivated] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(typeof document !== 'undefined' ? !document.hidden : true);
  const howlRef = useRef(null);
  const procRef = useRef(null);
  const activeKindRef = useRef(null); // 'howl' | 'proc' | null
  const trackIdxRef = useRef(-1);
  const bagRef = useRef([]);
  const pauseTimerRef = useRef(null);
  const nextTimerRef = useRef(null);
  const fadeOutTimerRef = useRef(null);
  const wanted = activated && prefs.music && visible;
  const requested = useRef(false);
  requested.current = wanted;
  const volRef = useRef(prefs.volume / 100);
  volRef.current = Math.max(0, Math.min(1, prefs.volume / 100));

  function clearTimers() {
    if (pauseTimerRef.current) {
      clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (fadeOutTimerRef.current) {
      clearTimeout(fadeOutTimerRef.current);
      fadeOutTimerRef.current = null;
    }
  }

  function stopCurrent(fadeMs = 260) {
    if (procRef.current) {
      procRef.current.stop(fadeMs);
      procRef.current = null;
    }
    if (howlRef.current && howlRef.current.playing()) {
      const h = howlRef.current;
      h.fade(h.volume(), 0, fadeMs);
      pauseTimerRef.current = setTimeout(() => {
        if (!requested.current || activeKindRef.current !== 'howl') h.pause();
      }, fadeMs + 25);
    }
    activeKindRef.current = null;
    setPlaying(false);
  }

  function startTrackAt(idx, fadeMs = 2400) {
    if (!requested.current) return;
    clearTimers();
    trackIdxRef.current = idx;

    if (idx === 0) {
      if (!howlRef.current) {
        howlRef.current = new Howl({
          src: [asset('mountain-pass.ogg'), asset('mountain-pass.mp3')],
          format: ['ogg', 'mp3'],
          loop: false,
          preload: false,
          volume: 0,
          onplay: () => setPlaying(true),
          onpause: () => setPlaying(false),
          onend: () => {
            setPlaying(false);
            if (!requested.current) return;
            nextTimerRef.current = setTimeout(() => {
              if (!requested.current) return;
              const next = pickNextTrackIndex(SOUNDTRACK_COUNT, trackIdxRef.current, bagRef.current);
              startTrackAt(next, 2600);
            }, 1200);
          },
          onplayerror() {
            setPlaying(false);
            this.once('unlock', () => {
              if (requested.current && activeKindRef.current === 'howl' && !this.playing()) {
                this.play();
              }
            });
          },
        });
      }
      const h = howlRef.current;
      activeKindRef.current = 'howl';
      const begin = () => {
        if (!requested.current || activeKindRef.current !== 'howl') return;
        if (!h.playing()) h.play();
        h.fade(0, volRef.current, fadeMs);
      };
      if (h.state() === 'unloaded') {
        h.once('load', begin);
        h.load();
      } else if (h.state() === 'loaded') {
        begin();
      } else {
        h.once('load', begin);
      }
      return;
    }

    const c = ensureCtx();
    if (!c) return;
    const procId = PROC_TRACK_IDS[idx - 1];
    activeKindRef.current = 'proc';
    const track = createProceduralTrack(c, procId, {
      onEnded: () => {
        procRef.current = null;
        setPlaying(false);
        if (!requested.current) return;
        nextTimerRef.current = setTimeout(() => {
          if (!requested.current) return;
          const next = pickNextTrackIndex(SOUNDTRACK_COUNT, trackIdxRef.current, bagRef.current);
          startTrackAt(next, 2600);
        }, 1200);
      },
    });
    procRef.current = track;
    track.start(volRef.current, fadeMs);
    setPlaying(true);
  }

  function activate() {
    ensureCtx();
    Howler.ctx?.resume()?.catch(() => {});
    setActivated(true);
  }

  useEffect(() => {
    function firstGesture(e) {
      if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
      if (e.target?.closest?.('[data-audio-control]')) return;
      if (prefs.music) activate();
    }
    if (activated) return;
    document.addEventListener('click', firstGesture);
    document.addEventListener('keydown', firstGesture);
    return () => {
      document.removeEventListener('click', firstGesture);
      document.removeEventListener('keydown', firstGesture);
    };
  }, [activated, prefs.music]);

  useEffect(() => {
    const visibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);

  // Start / stop / pause transitions
  useEffect(() => {
    if (!wanted) {
      clearTimers();
      stopCurrent(240);
      return;
    }
    if (!activeKindRef.current) {
      const next = pickNextTrackIndex(SOUNDTRACK_COUNT, trackIdxRef.current, bagRef.current);
      startTrackAt(next, 2200);
    }
  }, [wanted]);

  // Smooth instant live volume response without restarting tracks
  useEffect(() => {
    if (!wanted) return;
    const target = Math.max(0, Math.min(1, prefs.volume / 100));
    if (activeKindRef.current === 'proc' && procRef.current) {
      procRef.current.setVolume(target, 45);
    } else if (activeKindRef.current === 'howl' && howlRef.current) {
      howlRef.current.volume(target);
    }
  }, [prefs.volume, wanted]);

  useEffect(() => () => {
    clearTimers();
    stopCurrent(0);
    howlRef.current?.unload();
    howlRef.current = null;
  }, []);

  return { activate, playing, enabled: prefs.music && activated };
}

// Multi-layered procedural WebAudio synthesizer + CC0 sword-clash pool
let ctx;
let sfxBus = null;
let noiseBuffer;
let lastTickAt = 0;

const SWORD_CLASH_FILES = [
  'sword-clash-1.ogg',
  'sword-clash-2.ogg',
  'sword-clash-3.ogg',
  'sword-clash-4.ogg',
  'sword-clash-5.ogg',
];
let clashPool = null;
let lastClashIdx = -1;

function ensureClashPool() {
  if (!clashPool) {
    clashPool = SWORD_CLASH_FILES.map(
      (file) =>
        new Howl({
          src: [asset(file)],
          format: ['ogg'],
          preload: true,
          volume: 0.25,
        })
    );
  }
  return clashPool;
}

function ensureCtx() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx ??= Howler.ctx || new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!sfxBus && ctx) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-6, ctx.currentTime);
      comp.knee.setValueAtTime(8, ctx.currentTime);
      comp.ratio.setValueAtTime(3.5, ctx.currentTime);
      comp.attack.setValueAtTime(0.002, ctx.currentTime);
      comp.release.setValueAtTime(0.09, ctx.currentTime);
      comp.connect(ctx.destination);
      sfxBus = comp;
    }
    if (!noiseBuffer && ctx) {
      const len = Math.floor(ctx.sampleRate * 0.4);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
      }
    }
    return ctx;
  } catch {
    return null;
  }
}

export function unlockEffects() {
  ensureCtx();
  ensureClashPool();
}

function sfxGain(sfxVolume = 65) {
  return Math.max(0, Math.min(1, sfxVolume / 100));
}

function withSfxBus(sfxVolume, fn) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || vol <= 0) return;
  const out = sfxBus || c.destination;
  if (c.state === 'suspended') {
    c.resume().then(() => fn(c, out, vol)).catch(() => {});
  } else {
    fn(c, out, vol);
  }
}

export function playPickup(piece, sfxVolume = 65) {
  withSfxBus(sfxVolume, (c, out, vol) => {
    const t = c.currentTime;
    const detune = 1 + (Math.random() - 0.5) * 0.05;

    // Tactile upward carved-wood lift
    const osc = c.createOscillator();
    const lp = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((piece === KING ? 330 : 390) * detune, t);
    osc.frequency.exponentialRampToValueAtTime((piece === KING ? 470 : 540) * detune, t + 0.04);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1550, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.24 * vol, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(lp).connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.058);

    // Subtle finger-on-wood grain brush
    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 * detune, t);
      bp.Q.setValueAtTime(1.6, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.55 * vol, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      src.connect(bp).connect(ng).connect(out);
      src.start(t);
      src.stop(t + 0.034);
    }
  });
}

export function playGlideTick(sfxVolume = 65) {
  const now = performance.now();
  if (now - lastTickAt < 58) return;
  lastTickAt = now;

  withSfxBus(sfxVolume, (c, out, vol) => {
    if (!noiseBuffer) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1280 + (Math.random() - 0.5) * 180, t);
    filter.Q.setValueAtTime(2.0, t);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.42 * vol, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
    src.connect(filter).connect(gain).connect(out);
    src.start(t);
    src.stop(t + 0.032);
  });
}

export function playSettle(piece, sfxVolume = 65) {
  withSfxBus(sfxVolume, (c, out, vol) => {
    const t = c.currentTime;
    const detune = 1 + (Math.random() - 0.5) * 0.06;

    // 1. Controlled warm sub-bass foundation (<115 Hz) - stays balanced on subwoofers
    const sub = c.createOscillator();
    const subGain = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime((piece === KING ? 92 : 108) * detune, t);
    sub.frequency.exponentialRampToValueAtTime(piece === KING ? 40 : 46, t + 0.115);
    subGain.gain.setValueAtTime(0.0001, t);
    subGain.gain.linearRampToValueAtTime(0.21 * vol, t + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    sub.connect(subGain).connect(out);
    sub.start(t);
    sub.stop(t + 0.155);

    // 2. Upper-bass & low-mid carved wood body (170-950 Hz) - warm weight on phones & laptops
    const body = c.createOscillator();
    const bodyLp = c.createBiquadFilter();
    const bodyGain = c.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime((piece === KING ? 245 : 290) * detune, t);
    body.frequency.exponentialRampToValueAtTime((piece === KING ? 132 : 156) * detune, t + 0.085);
    bodyLp.type = 'lowpass';
    bodyLp.frequency.setValueAtTime(1150, t);
    bodyLp.Q.setValueAtTime(0.85, t);
    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.linearRampToValueAtTime(0.46 * vol, t + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
    body.connect(bodyLp).connect(bodyGain).connect(out);
    body.start(t);
    body.stop(t + 0.115);

    // 3. Tactile carved wood-on-slate knock transient (450-1850 Hz)
    const knock = c.createOscillator();
    const knockLp = c.createBiquadFilter();
    const knockGain = c.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime((piece === KING ? 580 : 690) * detune, t);
    knock.frequency.exponentialRampToValueAtTime((piece === KING ? 250 : 300) * detune, t + 0.03);
    knockLp.type = 'lowpass';
    knockLp.frequency.setValueAtTime(1750, t);
    knockGain.gain.setValueAtTime(0.0001, t);
    knockGain.gain.linearRampToValueAtTime(0.30 * vol, t + 0.002);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
    knock.connect(knockLp).connect(knockGain).connect(out);
    knock.start(t);
    knock.stop(t + 0.045);

    // 4. Broadband wood/stone contact thud (bandpass 550-1700 Hz)
    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((piece === KING ? 860 : 1020) * detune, t);
      bp.Q.setValueAtTime(1.1, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(1.35 * vol, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);
      src.connect(bp).connect(ng).connect(out);
      src.start(t);
      src.stop(t + 0.06);
    }

    // 5. King subtle royal wood/bronze fifth (audible on both phone & desktop)
    if (piece === KING) {
      for (const freq of [220, 329.63]) {
        const bell = c.createOscillator();
        const bg = c.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq, t);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.055 * vol, t + 0.012);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
        bell.connect(bg).connect(out);
        bell.start(t);
        bell.stop(t + 0.23);
      }
    }
  });
}

export function playCapture(count = 1, sfxVolume = 65) {
  const vol = sfxGain(sfxVolume) * 0.35; // 65% quieter
  if (vol <= 0) return;

  Howler.ctx?.resume()?.catch(() => {});
  const pool = ensureClashPool();
  const hits = Math.min(3, Math.max(1, count));

  for (let i = 0; i < hits; i++) {
    let idx = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && idx === lastClashIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    }
    lastClashIdx = idx;

    const fire = () => {
      const h = pool[idx];
      if (!h) return;
      h.volume(Math.min(1, vol * (i === 0 ? 1 : 0.85)));
      h.play();
    };
    if (i === 0) fire();
    else setTimeout(fire, i * 95);
  }
}

export function playHintChime(sfxVolume = 65) {
  withSfxBus(sfxVolume, (c, out, vol) => {
    const notes = [293.66, 440, 587.33]; // D4, A4, D5
    notes.forEach((freq, i) => {
      const t = c.currentTime + i * 0.065;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.055 * vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  });
}

function triggerWarDrum(c, t, vol, freqStart = 112, freqEnd = 42, decay = 0.42) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, t + 0.14);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.32 * vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + decay + 0.03);

  if (noiseBuffer) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(0.16 * vol, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(lp).connect(ng).connect(c.destination);
    src.start(t);
    src.stop(t + 0.18);
  }
}

function triggerNordicHorn(c, startTime, freq, duration, vol, brightness = 1150) {
  // Rich bronze Viking lur / war-horn: dual detuned sawtooth + brassy resonant filter + breath noise
  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, startTime);
  master.gain.linearRampToValueAtTime(vol, startTime + Math.min(0.18, duration * 0.25));
  master.gain.setValueAtTime(vol * 0.92, startTime + duration * 0.68);
  master.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(brightness * 0.55, startTime);
  lp.frequency.exponentialRampToValueAtTime(brightness, startTime + 0.22);
  lp.frequency.exponentialRampToValueAtTime(brightness * 0.45, startTime + duration);
  lp.Q.setValueAtTime(1.8, startTime);

  const formant = c.createBiquadFilter();
  formant.type = 'peaking';
  formant.frequency.setValueAtTime(520, startTime);
  formant.Q.setValueAtTime(2.2, startTime);
  formant.gain.setValueAtTime(5.5, startTime);

  lp.connect(formant).connect(master).connect(c.destination);

  // Subtle brass lip-vibrato
  const vib = c.createOscillator();
  const vibGain = c.createGain();
  vib.frequency.setValueAtTime(4.6, startTime);
  vibGain.gain.setValueAtTime(freq * 0.008, startTime);
  vib.connect(vibGain);

  for (const detuneCents of [-7, 0, 7]) {
    const osc = c.createOscillator();
    osc.type = detuneCents === 0 ? 'sawtooth' : 'triangle';
    // Slight brass scoop into pitch
    osc.frequency.setValueAtTime(freq * 0.975, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.09);
    osc.detune.setValueAtTime(detuneCents, startTime);
    vibGain.connect(osc.frequency);

    const og = c.createGain();
    og.gain.value = detuneCents === 0 ? 0.5 : 0.28;
    osc.connect(og).connect(lp);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  // Sub-octave bronze body resonance
  const sub = c.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq * 0.5, startTime);
  const subGain = c.createGain();
  subGain.gain.value = 0.26;
  sub.connect(subGain).connect(master);
  sub.start(startTime);
  sub.stop(startTime + duration + 0.05);

  vib.start(startTime);
  vib.stop(startTime + duration + 0.05);

  if (noiseBuffer) {
    const breath = c.createBufferSource();
    breath.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, startTime);
    bp.Q.setValueAtTime(2.5, startTime);
    const bg = c.createGain();
    bg.gain.setValueAtTime(0.0001, startTime);
    bg.gain.linearRampToValueAtTime(vol * 0.14, startTime + 0.08);
    bg.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.4, duration * 0.5));
    breath.connect(bp).connect(bg).connect(c.destination);
    breath.start(startTime);
    breath.stop(startTime + Math.min(0.45, duration));
  }
}

export function playFanfare(outcome, sfxVolume = 65) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || vol <= 0) return;

  const fire = () => {
    const now = c.currentTime + 0.02;
    if (outcome === 'win') {
      // Heroic Viking war-drum double strike + triumphant bronze lur fanfare (D3 -> A3 -> D4 + fifth)
      triggerWarDrum(c, now, vol, 118, 42, 0.45);
      triggerWarDrum(c, now + 0.28, vol * 0.85, 108, 40, 0.52);
      triggerNordicHorn(c, now + 0.05, 146.83, 0.72, 0.14 * vol, 1050); // D3
      triggerNordicHorn(c, now + 0.42, 220.0, 0.65, 0.15 * vol, 1280); // A3
      triggerNordicHorn(c, now + 0.82, 293.66, 1.85, 0.17 * vol, 1480); // D4 triumphant sustain
      triggerNordicHorn(c, now + 0.86, 220.0, 1.75, 0.11 * vol, 1120); // A3 warm fifth harmony
      triggerNordicHorn(c, now + 0.90, 146.83, 1.70, 0.10 * vol, 920); // D3 deep drone
    } else if (outcome === 'loss') {
      // Solemn low war-drum toll + brooding descending Nordic horn (D3 -> C3 -> A2)
      triggerWarDrum(c, now, vol * 0.95, 92, 34, 0.68);
      triggerNordicHorn(c, now + 0.08, 146.83, 0.78, 0.13 * vol, 720); // D3
      triggerNordicHorn(c, now + 0.62, 130.81, 0.76, 0.12 * vol, 620); // C3
      triggerNordicHorn(c, now + 1.15, 110.0, 1.85, 0.14 * vol, 540); // A2 sombre fall
      triggerNordicHorn(c, now + 1.22, 164.81, 1.65, 0.06 * vol, 480); // E3 hollow fifth
    } else {
      // Draw: ceremonial twin horn fifth
      triggerWarDrum(c, now, vol * 0.75, 102, 38, 0.5);
      triggerNordicHorn(c, now + 0.06, 146.83, 1.45, 0.12 * vol, 880);
      triggerNordicHorn(c, now + 0.24, 220.0, 1.35, 0.10 * vol, 920);
    }
  };

  if (c.state === 'suspended') {
    c.resume().then(fire).catch(() => {});
  } else if (c.state === 'running') {
    fire();
  }
}

export function useAmbientSound(prefs) {
  const [visible, setVisible] = useState(typeof document !== 'undefined' ? !document.hidden : true);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (unlocked) return;
    const unlock = () => {
      ensureCtx();
      setUnlocked(true);
    };
    document.addEventListener('pointerdown', unlock, { once: true });
    document.addEventListener('keydown', unlock, { once: true });
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked || !prefs.sound || !prefs.ambient || !visible) return;
    const c = ensureCtx();
    if (!c) return;

    // Gentle pine-wind pink noise loop
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
    }

    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain).connect(filter.frequency);

    const master = c.createGain();
    const targetGain = 0.032 * sfxGain(prefs.sfxVolume);
    master.gain.setValueAtTime(0.0001, c.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), c.currentTime + 0.8);

    src.connect(filter).connect(master).connect(c.destination);
    src.start();
    lfo.start();

    return () => {
      try {
        master.gain.setTargetAtTime(0.0001, c.currentTime, 0.12);
        setTimeout(() => {
          try {
            src.stop();
            lfo.stop();
            src.disconnect();
            master.disconnect();
          } catch { /* ignore cleanup */ }
        }, 260);
      } catch { /* ignore cleanup */ }
    };
  }, [unlocked, prefs.sound, prefs.ambient, prefs.sfxVolume, visible]);
}
