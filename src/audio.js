import { useEffect, useRef, useState } from 'react';
import { Howl, Howler } from 'howler';
import { asset } from './assets.js';

export function useSoundtrack(prefs) {
  const [activated, setActivated] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const track = useRef(null);
  const wanted = activated && prefs.music && visible;
  const requested = useRef(false);
  requested.current = wanted;

  function activate() {
    if (!track.current) {
      track.current = new Howl({
        src: [asset('mountain-pass.ogg'), asset('mountain-pass.mp3')],
        format: ['ogg','mp3'], loop: true, preload: false, volume: 0,
        onplay: () => setPlaying(true), onpause: () => setPlaying(false),
        onplayerror() {
          setPlaying(false);
          this.once('unlock', () => { if (requested.current && !this.playing()) this.play(); });
        },
      });
    }
    Howler.ctx?.resume()?.catch(() => {});
    setActivated(true);
  }
  useEffect(() => {
    function firstGesture(e) {
      if (e.type === 'keydown' && !['Enter',' '].includes(e.key)) return;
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
      if (!music.playing()) { music.pause(); return; }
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
  useEffect(() => () => { track.current?.unload(); track.current = null; }, []);
  return { activate, playing, enabled: prefs.music && activated };
}

let sfx;
export function unlockEffects() {
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    sfx ??= Howler.ctx || new Context();
    if (sfx.state === 'suspended') sfx.resume().catch(() => {});
  } catch { /* sound is optional */ }
}
export function stoneSound(captured) {
  if (sfx?.state !== 'running') return;
  const osc = sfx.createOscillator(), gain = sfx.createGain(), t = sfx.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(captured ? 285 : 445, t);
  osc.frequency.exponentialRampToValueAtTime(80, t + .09);
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.exponentialRampToValueAtTime(.12, t + .004);
  gain.gain.exponentialRampToValueAtTime(.0001, t + .15);
  osc.connect(gain).connect(sfx.destination);
  osc.start(t); osc.stop(t + .16);
}
