"""Render the original score 'Через перевал'. Build-time only: numpy, soundfile, lameenc."""
from pathlib import Path
import numpy as np
import soundfile as sf
import lameenc

RATE = 32000
BEAT = 60 / 68
BAR = 3 * BEAT
BARS = 24
FRAMES = round(BAR * BARS * RATE)
mix = np.zeros((FRAMES, 2), dtype=np.float64)
rng = np.random.default_rng(17011)


def freq(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def put(start, wave, pan):
    """Wrap note tails and early reflections across the seam."""
    stereo = wave[:, None] * np.array([np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)])
    ix = round(start * RATE) % FRAMES
    n = min(len(wave), FRAMES - ix)
    mix[ix:ix+n] += stereo[:n]
    if n < len(wave):
        mix[:len(wave)-n] += stereo[n:]


def lyre(note, start, strength):
    t = np.arange(round(4.4 * RATE)) / RATE
    f = freq(note)
    attack = 1 - np.exp(-t * 190)
    wave = np.zeros_like(t)
    for n in range(1, 11):
        # Pick position attenuates selected harmonics as on a plucked string.
        amp = np.sin(n * .23 * np.pi) / n ** 1.35
        wave += amp * np.exp(-t * (.99 + n * .27)) * np.sin(2*np.pi*f*n*(1 + n*n*.000021)*t)
    put(start, wave * attack * strength, .34 + rng.uniform(-.09,.09))


def bow(note, start, seconds, strength):
    t = np.arange(round(seconds * RATE)) / RATE
    envelope = np.minimum(1, t / .65) * np.minimum(1, (seconds - t) / .88)
    phase = 2 * np.pi * freq(note) * t + .035 * np.sin(2*np.pi*4.2*t)
    wave = sum(np.sin(h*phase + .14*h)*v for h,v in enumerate([0,1,.32,.26,.10,.09,.032]))
    put(start, wave * envelope * strength * (1 + .07*np.sin(2*np.pi*.37*t)), .59)


def whistle(note, start, beats):
    seconds = BEAT*beats
    t = np.arange(round(seconds*RATE))/RATE
    env = np.minimum(1, t/.15) * np.minimum(1, (seconds-t)/.33)
    phase = 2*np.pi*freq(note)*t + .049*np.sin(2*np.pi*4.7*t)
    put(start, (.92*np.sin(phase)+.115*np.sin(2*phase)+.05*np.sin(3*phase))*env*.044, .64)


# An original call and response in D Dorian. Tuple values are beat, pitch and duration.
phrases = {
    0: [(0,62,1.3),(1.6,65,.8)], 1: [(0,67,1.7),(2,65,.8)],
    2: [(0,64,1.1),(1.5,62,1.3)], 4: [(.5,57,1),(2,60,.9)],
    5: [(0,62,2.3)], 7: [(1,64,1.5)], 8: [(0,65,1.5),(2,69,.8)],
    9: [(0,71,1.2),(1.5,69,1.3)], 10: [(0,67,2.2)], 12: [(.4,65,1.4),(2,64,.8)],
    13: [(0,62,2.4)], 15: [(1.6,60,1.1)], 16: [(0,62,1.2),(1.5,65,1.2)],
    17: [(0,69,2.1)], 18: [(.25,67,1.3),(2,64,.8)], 20: [(0,65,1.4),(1.6,62,1.1)],
    21: [(.5,60,1.5)], 22: [(0,57,1.5),(1.75,62,1.1)],
}
roots = [50,50,48,48,43,45,50,45,50,55,48,48,43,45,50,48,50,50,55,48,43,45,50,50]
for bar, root in enumerate(roots):
    start = bar * BAR
    bow(root-12, start-.35, BAR+.78, .052)
    bow(root-5, start-.21, BAR+.58, .020)
    lyre(root, start+.018, .16)
    if bar % 4 != 3:
        lyre(root+7, start+BEAT*(1.52 if bar%2 else 1.0), .085)
    if bar%4 in [0,2]:
        lyre(root+12, start+BEAT*2.45, .049)
    for beat, note, length in phrases.get(bar, []):
        whistle(note, start + BEAT*beat, length)
    if bar % 4 == 0:
        t = np.arange(round(.65*RATE))/RATE
        drum = np.sin(2*np.pi*(58*t + 7*(1-np.exp(-12*t)))) * np.exp(-t*11) * (1-np.exp(-200*t))
        put(start, drum*.066, .52)

dry = mix.copy()
for delay, gain in [(0.061,.14),(0.137,.11),(.223,.075),(.349,.052),(.481,.038),(.669,.025),(.839,.016)]:
    mix += np.roll(dry[:,::-1], round(delay*RATE), axis=0) * gain
mix *= .65 / np.max(np.abs(mix))
out = Path(__file__).resolve().parents[1] / 'public' / 'assets'
with sf.SoundFile(out/'mountain-pass.ogg', 'w', RATE, 2, format='OGG', subtype='VORBIS') as stream:
    for offset in range(0, len(mix), 8192):
        stream.write(mix[offset:offset+8192])
enc = lameenc.Encoder()
enc.set_in_sample_rate(RATE)
enc.set_channels(2)
enc.set_bit_rate(112)
enc.set_quality(2)
pcm = np.asarray(mix*32767, dtype='<i2')
(out/'mountain-pass.mp3').write_bytes(enc.encode(pcm.tobytes()) + enc.flush())
print(f'{FRAMES/RATE:.3f} seconds, stereo, RMS {np.sqrt(np.mean(mix**2)):.4f}, seam delta {np.max(np.abs(mix[0]-mix[-1])):.5f}')
