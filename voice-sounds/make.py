# Sounds for the voice agent (#4): the ringing heard during a live transfer (ring.mp3), the old hold music (hold.mp3), and
# two background loops, synthesized, no recordings: light ambient (room tone) and quiet office
# (room tone and distant typing; the faint murmur it had was taken out on Dec 14, the typing made softer and sparser
# on Dec 17, then brought back halfway on Dec 18). 60 s, seamless, mono, phone band.
# Vapi plays a background sound file at the loudness it has (there is no volume setting), so the levels below are the
# volume callers hear: light ambient about -42 dBFS, quiet office about -42 dBFS (-39 with the murmur it had), both well under the agent's voice.
# Run from the repo root: python3 voice-sounds/make.py voice-sounds   (needs numpy, scipy and ffmpeg with libmp3lame)
# The seed is fixed, so the same levels give the same files. Kept off the live site by .vercelignore.
import sys, subprocess, numpy as np
from scipy import signal
SR = 22050
LEN = 60.0
FADE = 3.0
rng = np.random.default_rng(20261103)
N = int(SR * (LEN + FADE))
t = np.arange(N) / SR

def band(x, lo, hi, order=4):
    sos = signal.butter(order, [lo, hi], btype='band', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def low(x, hz, order=4):
    sos = signal.butter(order, hz, btype='low', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def pink(n):
    w = rng.standard_normal(n); f = np.fft.rfft(w); k = np.arange(len(f)); k[0] = 1
    return np.fft.irfft(f / np.sqrt(k), n)
def norm_rms(x, db):
    return x * (10 ** (db / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-12))
def smooth_rand(n, rate_hz, depth):
    # a slow random drift around 1.0
    pts = int(LEN * rate_hz) + 4
    xp = np.linspace(0, N, pts); yp = 1 + depth * rng.uniform(-1, 1, pts)
    return np.interp(np.arange(n), xp, yp)

def room_tone():
    # Air handling and a quiet room: pink noise shaped into the band a phone carries, drifting slowly.
    x = band(pink(N), 280, 2400, 2)
    x = x * smooth_rand(N, 0.15, 0.12)
    return x

def reverb(x, secs=0.45, r=None):
    n = int(SR * secs); ir = (rng if r is None else r).standard_normal(n) * np.exp(-np.arange(n) / (SR * secs / 5)); ir[0] = 1.5
    ir = low(ir, 2500, 2); return signal.fftconvolve(x, ir)[:len(x)] / np.sqrt(np.sum(ir ** 2))

def typing():
    # Someone typing a few desks away: bursts of 2 to 6 s, keys 90 to 220 ms apart, a burst every 6 to 16 s.
    out = np.zeros(N); pos = rng.uniform(1.0, 4.0)
    while pos < LEN + FADE - 1:
        end = pos + rng.uniform(2.0, 6.0); k = pos
        while k < end and k < LEN + FADE - 0.1:
            i = int(k * SR); n = int(SR * rng.uniform(0.004, 0.009))
            click = rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * 0.0018))
            if i + n < N: out[i:i + n] += click * rng.uniform(0.5, 1.0) * (1.6 if rng.random() < 0.08 else 1.0)
            k += rng.uniform(0.09, 0.22) + (rng.uniform(0.2, 0.6) if rng.random() < 0.12 else 0)
        pos = end + rng.uniform(6.0, 16.0)
    return reverb(band(out, 900, 3300, 2), 0.3)

def typing_sparse(r):
    # Dec 17 (Kaeser): Vapi plays the loop under her voice too (it cannot follow who is talking), so there is less typing.
    # Dec 18 (Kaeser): with a burst only every 14 to 26 s, a pause while she thinks almost never had any (about 1 in 14),
    # so now short bursts (1 to 2.5 s) come 4 to 9 s apart: a 1.5 s pause catches some about 1 time in 3, and there is
    # typing about half as much of the time as before Dec 17. The same keys as typing(). Its own seed (r), so nothing
    # else changes.
    out = np.zeros(N); pos = r.uniform(2.0, 6.0)
    while pos < LEN + FADE - 1:
        end = pos + r.uniform(1.0, 2.5); k = pos
        while k < end and k < LEN + FADE - 0.1:
            i = int(k * SR); n = int(SR * r.uniform(0.004, 0.009))
            click = r.standard_normal(n) * np.exp(-np.arange(n) / (SR * 0.0018))
            if i + n < N: out[i:i + n] += click * r.uniform(0.5, 1.0) * (1.6 if r.random() < 0.08 else 1.0)
            k += r.uniform(0.09, 0.22) + (r.uniform(0.2, 0.6) if r.random() < 0.12 else 0)
        pos = end + r.uniform(4.0, 9.0)
    return reverb(band(out, 900, 3300, 2), 0.3, r)

def murmur():
    # Distant voices: a pitch pulse through two vowel resonances that change every syllable, in phrases with pauses,
    # low passed and blurred by the room so no word can be made out.
    out = np.zeros(N)
    for voice in range(3):
        f0base = rng.uniform(105, 210); pos = rng.uniform(0, 8)
        while pos < LEN + FADE - 1:
            phrase = rng.uniform(1.2, 3.5); s = int(pos * SR); e = min(N, int((pos + phrase) * SR)); n = e - s
            if n <= 0: break
            tt = np.arange(n) / SR
            f0 = f0base * (1 + 0.08 * np.sin(2 * np.pi * rng.uniform(0.3, 0.8) * tt + rng.uniform(0, 6))) * np.linspace(1.04, 0.94, n)
            ph = np.cumsum(f0 / SR); src = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
            src = low(src, 1800, 2) + 0.05 * rng.standard_normal(n)
            syl = int(SR / rng.uniform(3.5, 5.0)); y = np.zeros(n)
            for a in range(0, n, syl):
                b = min(n, a + syl); f1 = rng.uniform(320, 760); f2 = rng.uniform(900, 2000)
                seg = src[max(0, a - 400):b]
                v = sum(signal.lfilter(*signal.iirpeak(fc, 6, fs=SR), seg) for fc in (f1, f2))[-(b - a):]
                env = np.sin(np.linspace(0, np.pi, b - a)) ** 1.5
                y[a:b] += v * env * rng.uniform(0.5, 1.0)
            y *= np.sin(np.linspace(0, np.pi, n)) ** 0.3
            out[s:e] += y * rng.uniform(0.6, 1.0)
            pos += phrase + rng.uniform(0.6, 4.0)
    return reverb(band(out, 300, 1300, 3), 0.6)

def seamless(x):
    m = int(SR * LEN); f = int(SR * FADE); y = x[:m].copy()
    ramp = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
    y[:f] = x[:f] * ramp + x[m:m + f] * (1 - ramp)
    return y

def write(x, path):
    x = np.clip(x, -1, 1); pcm = (x * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-codec:a', 'libmp3lame', '-b:a', '48k', '-metadata', 'title=' + path.rsplit('/', 1)[-1], path], input=pcm, check=True)

def hold_music():
    # Hold music for live transfer (Dec 3): soft electric-piano chords, I vi IV V in C, 4 s each, with a slow arpeggio on
    # top, in the band a phone carries, 120 s (Vapi's transfer runs up to 60 s; plays once if it does not loop). Made
    # here, no recording, so there is nothing to license. About -24 dBFS, quieter than a voice, louder than room tone.
    L = 120.0; n = int(SR * L); tt = np.arange(n) / SR; y = np.zeros(n)
    chords = [(261.63, 329.63, 392.00), (220.00, 261.63, 329.63), (174.61, 220.00, 261.63), (196.00, 246.94, 293.66)]
    bar = 4.0
    def note(f, start, dur, amp):
        i = int(start * SR); m = min(n - i, int(dur * SR))
        if m <= 0: return
        k = np.arange(m) / SR
        env = (1 - np.exp(-k / 0.01)) * np.exp(-k / (dur * 0.45))
        tone = np.sin(2 * np.pi * f * k) + 0.35 * np.sin(2 * np.pi * 2 * f * k) * np.exp(-k / 0.4) + 0.12 * np.sin(2 * np.pi * 3 * f * k) * np.exp(-k / 0.2)
        y[i:i + m] += amp * env * tone
    b = 0
    while b * bar < L:
        ch = chords[b % 4]
        for f in ch: note(f, b * bar, bar * 1.1, 0.22)
        note(ch[0] / 2, b * bar, bar * 1.1, 0.25)
        for j, f in enumerate([ch[0] * 2, ch[1] * 2, ch[2] * 2, ch[1] * 2]):
            note(f, b * bar + j * 1.0, 1.4, 0.10)
        b += 1
    y = band(y, 250, 3000, 2)
    f = int(SR * 2.0); y[-f:] *= np.linspace(1, 0, f)
    return y

def ringback():
    # Ringing for live transfer (Dec 7, Kaeser: the caller should hear it ring while Ava puts them through): the US
    # ringback tone, 440 Hz and 480 Hz together, 2 s on and 4 s off, 120 s, starting on a ring. Soft edges (20 ms) so no
    # click. Played by Vapi as transferPlan.holdAudioUrl in place of the hold music.
    L = 120.0; n = int(SR * L); tt = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 440 * tt) + np.sin(2 * np.pi * 480 * tt)
    on = ((tt % 6.0) < 2.0).astype(float)
    k = int(SR * 0.02); on = np.convolve(on, np.ones(k) / k, mode='same')
    return tone * on

out_dir = sys.argv[1]
light = seamless(norm_rms(room_tone(), -42))
# Dec 14: no murmur in the office. On Alpine Ridge's calls (Erica, Dec 11) it read as a voice under Ava's. It is still
# made, and thrown away, so the seed's sequence and the other three files stay exactly as they were.
# Dec 17: the typing softer and sparser. The old typing is still made (and the murmur), so the seed's sequence and the
# other three files stay exactly as they were; its loudness per keystroke is the reference, and the new typing was 7 dB
# under it. Dec 18: 4 dB under it, so the keys are heard over a phone line again.
office_room, old_typing = room_tone(), typing(); murmur()
key_gain = 10 ** (-45 / 20) / (np.sqrt(np.mean(old_typing ** 2)) + 1e-12)
office = seamless(norm_rms(office_room, -44) + typing_sparse(np.random.default_rng(20261217)) * key_gain * 10 ** (-4 / 20))
write(light, out_dir + '/light-ambient.mp3'); write(office, out_dir + '/quiet-office.mp3')
hold = norm_rms(hold_music(), -24); write(hold, out_dir + '/hold.mp3')
ring = ringback(); ring = ring * (10 ** (-20 / 20) / np.sqrt(np.mean(ring[: SR * 2] ** 2))); write(ring, out_dir + '/ring.mp3')
for name, x in (('light', light), ('office', office), ('hold', hold), ('ring (whole loop)', ring)):
    rms = 20 * np.log10(np.sqrt(np.mean(x ** 2))); peak = 20 * np.log10(np.max(np.abs(x)))
    print(name, 'rms %.1f dBFS' % rms, 'peak %.1f dBFS' % peak)
