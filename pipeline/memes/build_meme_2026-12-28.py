# Builds the "Monday Dec 28 alarm" meme (TikTok Slot B Mo 28.12.2026) from real public-domain footage only (no animation).
# Video source: "Sleep for Health" (1950, Encyclopaedia Britannica Films), archive.org/details/Sleepfor1950,
#   licenseurl http://creativecommons.org/licenses/publicdomain/ (Prelinger Archives). File: Sleepfor1950.mp4 (640x480).
# Audio: all sound effects synthesized here with numpy (no third-party audio, film narration not used).
# Layout: white caption bar on top (1080x600, black Liberation Sans Bold), clip below (1080x1320), 60 fps.
# Usage: python3 -I build_meme_2026-12-28.py <Sleepfor1950.mp4> <out_dir>
import json, os, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC, OUT = sys.argv[1], sys.argv[2]
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
W, H, BAR = 1080, 1920, 600
VH = H - BAR
TMP = os.path.join(OUT, 'tmp'); os.makedirs(TMP, exist_ok=True)
SR = 48000


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(' '.join(cmd)); print(r.stderr[-3000:]); raise SystemExit(1)
    return r


def caption_png(text, path, size=72):
    img = Image.new('RGB', (W, BAR), 'white'); d = ImageDraw.Draw(img)
    while True:
        f = ImageFont.truetype(FONT, size); lines, cur = [], ''
        for w in text.split(' '):
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= 960: cur = t
            else: lines.append(cur); cur = w
        lines.append(cur)
        if len(lines) <= 3 or size <= 52: break
        size -= 4
    lh = int(size * 1.22); top = max(190, 400 - (lh * len(lines)) // 2)
    for i, l in enumerate(lines):
        tw = d.textlength(l, font=f); d.text(((W - tw) / 2, top + i * lh), l, font=f, fill='black')
    img.save(path)


SEGS = [
    dict(start=508.0, dur=1.3, fx=0.55, fy=0.5, text='me after sleeping until noon every day since Christmas:'),
    dict(start=356.3, dur=1.2, fx=0.45, fy=0.5, text='my alarm on Monday, Dec\u00a028:'),
    dict(start=357.7, dur=1.7, fx=0.5, fy=0.5, text='me:'),
    dict(start=511.8, dur=2.8, fx=0.5, fy=0.6, text='my mom when I say "it\'s still the holidays":'),
]


def segment(i, s):
    sw, sh = 640, 480
    sc = max(W / sw, VH / sh) * s.get('zoom', 1.0)
    tw, th = int(round(sw * sc / 2) * 2), int(round(sh * sc / 2) * 2)
    x = int((tw - W) * s['fx']); y = int((th - VH) * s['fy'])
    cap = os.path.join(TMP, f'cap{i}.png'); caption_png(s['text'], cap)
    vf = (f"[0:v]scale={tw}:{th}:flags=lanczos,crop={W}:{VH}:{x}:{y},unsharp=5:5:0.6,setsar=1,fps=60,"
          f"pad={W}:{H}:0:{BAR}:white[v];[v][1:v]overlay=0:0,format=yuv420p[o]")
    out = os.path.join(TMP, f'seg{i}.mp4')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-ss', str(s['start']), '-t', str(s['dur']), '-i', SRC,
         '-loop', '1', '-i', cap, '-filter_complex', vf, '-map', '[o]', '-t', str(s['dur']), '-an',
         '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-r', '60', out])
    return out


# ---------- synthesized audio ----------
rng = np.random.default_rng(28)


def t_(d): return np.arange(int(d * SR)) / SR


def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc; y[i] = acc
    return y


def snore(d):
    t = t_(d); n = rng.standard_normal(len(t))
    body = lowpass(n, 260) * 6
    buzz = np.sign(np.sin(2 * np.pi * 38 * t)) * 0.25
    env = np.clip(np.sin(np.pi * np.clip((t - 0.05) / 1.0, 0, 1)), 0, 1) ** 1.5
    return (body + lowpass(buzz, 400)) * env * 0.55


def bell(d):
    t = t_(d); strike = (np.sin(2 * np.pi * 18 * t) > 0).astype(float)
    hits = np.zeros_like(t); period = int(SR / 18)
    for k in range(0, len(t), period):
        seg = np.arange(len(t) - k); hits[k:] += np.exp(-seg / (0.03 * SR))[:len(t) - k] * 0
    env = np.zeros_like(t)
    for k in range(0, len(t), period):
        n = len(t) - k; env[k:] = np.maximum(env[k:], np.exp(-np.arange(n) / (0.05 * SR)))
    sig = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in [(2093, 1.0, 0), (2961, 0.6, 1), (3920, 0.45, 2), (5230, 0.3, 3), (1046, 0.25, 0.5)])
    clank = lowpass(rng.standard_normal(len(t)), 3000) * 0.6
    return (sig * (0.55 + 0.45 * env) + clank * env) * 0.42


def slap(d):
    t = t_(d); n = rng.standard_normal(len(t))
    crack = n * np.exp(-t / 0.018) * 1.0
    thump = np.sin(2 * np.pi * (140 * np.exp(-t / 0.05) + 55) * t) * np.exp(-t / 0.09) * 1.2
    ring = sum(a * np.sin(2 * np.pi * f * t) for f, a in [(2093, 0.5), (2961, 0.3), (3920, 0.2)]) * np.exp(-t / 0.12) * 0.35
    return (crack + thump + ring) * 0.7


def brass(f, d, vol):
    t = t_(d); sig = np.zeros_like(t)
    for h, fm in [(1, 1.0), (2, 2.0), (0.5, 0.5)]:
        ph = 2 * np.pi * f * fm * t + 0.004 * np.sin(2 * np.pi * 5.5 * t) * (t > 0.3)
        saw = 2 * ((ph / (2 * np.pi)) % 1) - 1
        sig += saw * (1.0 if h == 1 else 0.5)
    sig = lowpass(sig, 1400)
    att = np.clip(t / 0.03, 0, 1); rel = np.clip((d - t) / 0.25, 0, 1)
    return sig * att * rel * vol


def timpani(f, d, vol):
    t = t_(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.35) + lowpass(rng.standard_normal(len(t)), 300) * np.exp(-t / 0.05) * 2) * vol


def sting():
    out = np.zeros(int(2.9 * SR))
    def put(sig, at):
        i = int(at * SR); n = min(len(sig), len(out) - i); out[i:i + n] += sig[:n]
    put(brass(196.0, 0.22, 0.35), 0.00); put(timpani(98, 0.5, 0.5), 0.00)
    put(brass(196.0, 0.22, 0.35), 0.30); put(timpani(98, 0.5, 0.5), 0.30)
    put(brass(155.56, 2.3, 0.42), 0.62); put(timpani(77.8, 1.2, 0.7), 0.62)
    put(brass(233.08, 2.3, 0.22), 0.62)
    return out


def build_audio(total):
    mix = np.zeros(int(total * SR) + SR)
    def put(sig, at):
        i = int(at * SR); n = min(len(sig), len(mix) - i); mix[i:i + n] += sig[:n]
    put(snore(1.25), 0.0)
    put(bell(1.66), 1.30)                    # alarm rings from the cut to the clock until the slap
    put(slap(0.6), 2.95)                     # hand slams down on the clock (source ~358.15)
    put(lowpass(rng.standard_normal(int(1.6 * SR)), 800) * 0.04, 2.6)   # quiet room tone
    put(sting(), 4.2)                        # dun dun DUNNN on the cut to mom
    mix = mix[:int(total * SR)]
    st = np.stack([mix, mix], 1); st = st / max(1e-9, np.abs(st).max()) * 0.8
    raw = os.path.join(TMP, 'raw.wav')
    with wave.open(raw, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
    r = run(['ffmpeg', '-nostdin', '-hide_banner', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=20:print_format=json', '-f', 'null', '-'])
    js = json.loads(r.stderr[r.stderr.rfind('{'):r.stderr.rfind('}') + 1])
    out = os.path.join(TMP, 'norm.wav')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', raw, '-af',
         f"loudnorm=I=-14:TP=-1.5:LRA=20:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
         f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true,aresample=48000",
         '-t', str(total), out])
    return out


segs = [segment(i, s) for i, s in enumerate(SEGS)]
total = round(sum(s['dur'] for s in SEGS), 3)
lst = os.path.join(TMP, 'list.txt'); open(lst, 'w').write(''.join(f"file '{p}'\n" for p in segs))
vid = os.path.join(TMP, 'v.mp4')
run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', vid])
aud = build_audio(total)
out = os.path.join(OUT, 'meme-2026-12-28-monday-alarm.mp4')
run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', vid, '-i', aud, '-map', '0:v', '-map', '1:a',
     '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out])
print('built', out, total)
