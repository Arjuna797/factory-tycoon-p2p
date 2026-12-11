"""Synthesises the game's sound effects (our own CC0 work) into public/audio/*.wav.
Pure standard library — run with: python scripts/make-audio.py"""
import math, random, struct, wave, os

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio')
os.makedirs(OUT, exist_ok=True)
random.seed(7)

def write(name, samples):
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s)) * 32000)) for s in samples))

def env(i, n, a=0.005, r=0.3):
    t = i / SR; dur = n / SR
    att = min(1, t / a) if a > 0 else 1
    rel = min(1, (dur - t) / r) if r > 0 else 1
    return max(0, att * rel)

def tone(freq, dur, vol=0.5, a=0.005, r=None, harm=(1, 0.25, 0.08)):
    n = int(SR * dur); r = dur * 0.8 if r is None else r
    out = []
    for i in range(n):
        t = i / SR
        s = sum(h * math.sin(2 * math.pi * freq * (k + 1) * t) for k, h in enumerate(harm))
        out.append(vol * s * env(i, n, a, r))
    return out

def silence(d): return [0.0] * int(SR * d)
def mix(*tracks):
    n = max(len(t) for t in tracks); return [sum(t[i] if i < len(t) else 0 for t in tracks) for i in range(n)]

write('click.wav', tone(1800, 0.03, 0.25, 0.001, 0.025, (1,)))
write('success.wav', tone(659.3, 0.16, 0.32) + tone(987.8, 0.38, 0.32))
write('warning.wav', tone(523.3, 0.14, 0.3) + tone(415.3, 0.3, 0.3))
write('alarm.wav', sum([tone(880, 0.14, 0.35, 0.004, 0.04, (1, 0.4, 0.15)) + silence(0.09) for _ in range(3)], []))
write('reverse.wav', sum([tone(1046, 0.32, 0.28, 0.004, 0.02, (1, 0.2)) + silence(0.3) for _ in range(2)], []))
write('fail.wav', tone(196, 0.45, 0.35, 0.005, 0.2, (1, 0.5, 0.33, 0.2)))
write('payment.wav', mix(tone(784, 0.5, 0.22), silence(0.08) + tone(988, 0.5, 0.22), silence(0.16) + tone(1175, 0.7, 0.22)))
# Scanner sweep: gliding sine with shimmer
n = int(SR * 0.9); scan = []
ph = 0.0
for i in range(n):
    f = 300 + 900 * (i / n) ** 1.5; ph += 2 * math.pi * f / SR
    scan.append(0.22 * math.sin(ph) * (0.6 + 0.4 * math.sin(2 * math.pi * 30 * i / SR)) * env(i, n, 0.05, 0.25))
write('scan.wav', scan)
# Whoosh: low-passed noise with a rising/falling envelope
n = int(SR * 0.6); wh = []; y = 0.0
for i in range(n):
    a = 0.02 + 0.25 * math.sin(math.pi * i / n); y += a * (random.uniform(-1, 1) - y)
    wh.append(0.6 * y * math.sin(math.pi * i / n))
write('whoosh.wav', wh)
# Ambient factory hum — seamless 4 s loop (integer cycles of every component)
n = SR * 4; hum = []; y = 0.0; y2 = 0.0
for i in range(n):
    t = i / SR
    s = 0.10 * math.sin(2 * math.pi * 50 * t) + 0.05 * math.sin(2 * math.pi * 100 * t) + 0.025 * math.sin(2 * math.pi * 150 * t)
    s += 0.03 * math.sin(2 * math.pi * 0.5 * t) * math.sin(2 * math.pi * 220 * t)
    y += 0.02 * (random.uniform(-1, 1) - y); y2 += 0.3 * (y - y2)
    s += 0.35 * y2
    hum.append(s * (0.9 + 0.1 * math.sin(2 * math.pi * 0.25 * t)))
fade = int(SR * 0.05)
for i in range(fade):
    k = i / fade; hum[i] *= k; hum[-1 - i] *= k
write('hum.wav', hum)
print('wrote', sorted(os.listdir(OUT)))
