import { useEffect, useRef, useState } from 'react';
import { Howl, Howler } from 'howler';
import { asset } from './assets.js';
import { KING } from './engine.js';

export function useSoundtrack(prefs) {
  const [activated, setActivated] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(typeof document !== 'undefined' ? !document.hidden : true);
  const track = useRef(null);
  const wanted = activated && prefs.music && visible;
  const requested = useRef(false);
  requested.current = wanted;

  function activate() {
    if (!track.current) {
      track.current = new Howl({
        src: [asset('mountain-pass.ogg'), asset('mountain-pass.mp3')],
        format: ['ogg', 'mp3'],
        loop: true,
        preload: false,
        volume: 0,
        onplay: () => setPlaying(true),
        onpause: () => setPlaying(false),
        onplayerror() {
          setPlaying(false);
          this.once('unlock', () => {
            if (requested.current && !this.playing()) this.play();
          });
        },
      });
    }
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

  useEffect(() => {
    const music = track.current;
    if (!music) return;
    if (!wanted) {
      if (!music.playing()) {
        music.pause();
        return;
      }
      music.fade(music.volume(), 0, 220);
      const timer = setTimeout(() => music.pause(), 225);
      return () => clearTimeout(timer);
    }
    if (music.state() === 'unloaded') music.load();
    function begin() {
      if (!requested.current) return;
      if (!music.playing()) music.play();
      music.fade(music.volume(), prefs.volume / 100, 450);
    }
    if (music.state() === 'loaded') begin();
    else music.once('load', begin);
    return () => music.off('load', begin);
  }, [wanted, prefs.volume]);

  useEffect(() => () => {
    track.current?.unload();
    track.current = null;
  }, []);

  return { activate, playing, enabled: prefs.music && activated };
}

// Multi-layered procedural WebAudio synthesizer for stone, shield, and Nordic resonance
let ctx;
let noiseBuffer;
let lastTickAt = 0;

function ensureCtx() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx ??= Howler.ctx || new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
}

function sfxGain(sfxVolume = 65) {
  return Math.max(0, Math.min(1, sfxVolume / 100));
}

export function playPickup(piece, sfxVolume = 65) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || c.state !== 'running' || vol <= 0) return;

  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const pitch = piece === KING ? 310 : 370 + (Math.random() - 0.5) * 24;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitch, t);
  osc.frequency.exponentialRampToValueAtTime(175, t + 0.045);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.085 * vol, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.06);
}

export function playGlideTick(sfxVolume = 65) {
  const now = performance.now();
  if (now - lastTickAt < 58) return;
  lastTickAt = now;

  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || c.state !== 'running' || vol <= 0 || !noiseBuffer) return;

  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1650 + (Math.random() - 0.5) * 200, t);
  filter.Q.setValueAtTime(4.5, t);

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.04 * vol, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
  src.stop(t + 0.028);
}

export function playSettle(piece, sfxVolume = 65) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || c.state !== 'running' || vol <= 0) return;

  const t = c.currentTime;
  const detune = 1 + (Math.random() - 0.5) * 0.08;

  // Slate membrane thud
  const body = c.createOscillator();
  const bodyGain = c.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime((piece === KING ? 195 : 240) * detune, t);
  body.frequency.exponentialRampToValueAtTime(52, t + 0.085);
  bodyGain.gain.setValueAtTime(0.0001, t);
  bodyGain.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.003);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  body.connect(bodyGain).connect(c.destination);
  body.start(t);
  body.stop(t + 0.12);

  // Stone contact transient
  if (noiseBuffer) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920 * detune, t);
    bp.Q.setValueAtTime(2.2, t);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.14 * vol, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
    src.connect(bp).connect(ng).connect(c.destination);
    src.start(t);
    src.stop(t + 0.05);
  }

  // Subtle bronze crown resonance for the King
  if (piece === KING) {
    for (const freq of [293.66, 440]) {
      const bell = c.createOscillator();
      const bg = c.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, t);
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.032 * vol, t + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      bell.connect(bg).connect(c.destination);
      bell.start(t);
      bell.stop(t + 0.3);
    }
  }
}

export function playCapture(count = 1, sfxVolume = 65) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || c.state !== 'running' || vol <= 0) return;

  const hits = Math.min(3, Math.max(1, count));
  for (let i = 0; i < hits; i++) {
    const t = c.currentTime + i * 0.048;
    const drum = c.createOscillator();
    const dg = c.createGain();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(118 - i * 10, t);
    drum.frequency.exponentialRampToValueAtTime(36, t + 0.14);
    dg.gain.setValueAtTime(0.0001, t);
    dg.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.005);
    dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    drum.connect(dg).connect(c.destination);
    drum.start(t);
    drum.stop(t + 0.18);

    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = c.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1400 + i * 240, t);
      hp.Q.setValueAtTime(1.6, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(0.18 * vol, t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      src.connect(hp).connect(ng).connect(c.destination);
      src.start(t);
      src.stop(t + 0.075);
    }
  }
}

export function playHintChime(sfxVolume = 65) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || c.state !== 'running' || vol <= 0) return;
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
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}

export function playFanfare(outcome, sfxVolume = 65) {
  const c = ensureCtx();
  const vol = sfxGain(sfxVolume);
  if (!c || c.state !== 'running' || vol <= 0) return;
  const chord = outcome === 'win' ? [220, 293.66, 440, 587.33] : outcome === 'loss' ? [196, 233.08, 293.66] : [261.63, 392.0];
  chord.forEach((freq, i) => {
    const t = c.currentTime + i * 0.09;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075 * vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 1.0);
  });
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
