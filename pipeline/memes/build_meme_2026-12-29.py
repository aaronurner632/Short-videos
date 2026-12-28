# Builds the "3 extra screws" meme (TikTok Slot B Di 29.12.2026) from real public-domain footage only (no animation).
# Video source: "Snap Out of It! (Emotional Balance)" (1951, Coronet Instructional Films), archive.org/details/SnapOuto1951,
#   licenseurl http://creativecommons.org/licenses/publicdomain/ (Prelinger Archives). File: SnapOuto1951.mp4 (640x480).
# Audio: all sound effects synthesized here with numpy (no third-party audio, film narration not used).
# Layout: white caption bar on top (1080x600, black Liberation Sans Bold), clip below (1080x1320), 60 fps.
# Usage: python3 -I build_meme_2026-12-29.py <SnapOuto1951.mp4> <out_dir>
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
    dict(start=286.7, dur=1.2, fx=0.5, fy=0.5, zoom=1.0, text='me after building my Christmas gift all by myself:'),
    dict(start=295.2, dur=3.0, fx=0.9, fy=0.3, zoom=1.15, text='the 3 extra screws I just found on the floor:'),
    dict(start=289.3, dur=1.7, fx=0.5, fy=0.4, zoom=1.0, text="me: they're probably just spares\u2026 right?"),
    dict(start=299.0, dur=2.2, fx=0.82, fy=0.45, zoom=1.3, text="me: they're probably just spares\u2026 right?"),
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


def brass(f, d, vol):
    t = t_(d); sig = np.zeros_like(t)
    for h, fm in [(1, 1.0), (2, 2.0), (0.5, 0.5)]:
        ph = 2 * np.pi * f * fm * t + 0.004 * np.sin(2 * np.pi * 5.5 * t) * (t > 0.3)
        saw = 2 * ((ph / (2 * np.pi)) % 1) - 1
        sig += saw * (1.0 if h == 1 else 0.5)
    sig = lowpass(sig, 1400)
    att = np.clip(t / 0.03, 0, 1); rel = np.clip((d - t) / 0.25, 0, 1)
    return sig * att * rel * vol




def knock(vol=0.5):
    t = t_(0.18); n = lowpass(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.012)
    tone = np.sin(2 * np.pi * 820 * t) * np.exp(-t / 0.04) + 0.5 * np.sin(2 * np.pi * 1340 * t) * np.exp(-t / 0.025)
    return (n * 1.5 + tone) * vol


def chime():
    out = np.zeros(int(1.2 * SR))
    for at, f in [(0.0, 1046.5), (0.12, 1568.0)]:
        t = t_(1.2 - at)
        s = sum(a * np.sin(2 * np.pi * f * m * t) for m, a in [(1, 1.0), (2.01, 0.35), (3.02, 0.15)]) * np.exp(-t / 0.35)
        i = int(at * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out * 0.35


def whoosh(d=0.45):
    t = t_(d); n = rng.standard_normal(len(t)); env = np.sin(np.pi * t / d) ** 2
    return lowpass(n, 1800) * env * 1.2


def thud():
    t = t_(0.7)
    body = np.sin(2 * np.pi * (110 * np.exp(-t / 0.06) + 48) * t) * np.exp(-t / 0.16) * 1.4
    crack = lowpass(rng.standard_normal(len(t)), 1200) * np.exp(-t / 0.02) * 1.6
    return (body + crack) * 0.8


def trombone():
    out = np.zeros(int(2.5 * SR))
    for at, f, d in [(0.0, 293.66, 0.38), (0.42, 277.18, 0.38), (0.84, 261.63, 0.38), (1.26, 246.94, 1.2)]:
        s = brass(f, d, 0.4)
        if d > 1:
            t = t_(d); s = brass(f, d, 0.4) * (1 + 0.0 * t)
            ph = 2 * np.pi * f * t + 3.0 * np.sin(2 * np.pi * 6 * t) * np.clip((t - 0.2) / 0.3, 0, 1) / 6
            saw = lowpass(2 * ((ph / (2 * np.pi)) % 1) - 1, 1200)
            s = saw * np.clip(t / 0.03, 0, 1) * np.clip((d - t) / 0.35, 0, 1) * 0.4
        i = int(at * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out


def crickets(d):
    t = t_(d); out = np.zeros_like(t)
    for start in np.arange(0.0, d - 0.3, 0.62):                       # chirp triplets = awkward silence
        for k in range(3):
            a = start + k * 0.055; i = int(a * SR); n = int(0.035 * SR)
            if i + n > len(t): break
            tt = np.arange(n) / SR
            out[i:i + n] += np.sin(2 * np.pi * 4300 * tt) * np.sin(np.pi * tt / 0.035) ** 2
    return out * 0.22


def build_audio(total):
    mix = np.zeros(int(total * SR) + SR)
    def put(sig, at):
        i = int(at * SR); n = min(len(sig), len(mix) - i); mix[i:i + n] += sig[:n]
    put(lowpass(rng.standard_normal(int(total * SR)), 500) * 0.03, 0.0)   # quiet workshop room tone
    put(knock(0.45), 0.08); put(knock(0.35), 0.36)                            # last little taps on the finished piece
    put(chime(), 0.80)                                                         # ta-da: hands let go, piece stands
    put(whoosh(0.5), 1.2)                                                      # cut to the floor-screw reveal
    put(thud(), 1.75)                                                          # head hits the workbench (source ~295.75)
    put(trombone(), 2.05)                                                      # sad trombone
    put(knock(0.25), 4.2 + 0.0)                                                # small hesitant tap on the cut to the face
    put(crickets(2.8), 4.35)                                                   # crickets while he doubts
    put(knock(0.5), 7.12); put(knock(0.3), 7.55)                             # back to work: the visible strike (source ~300.2) + table tap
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
out = os.path.join(OUT, 'meme-2026-12-29-extra-screws.mp4')
run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', vid, '-i', aud, '-map', '0:v', '-map', '1:a',
     '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out])
print('built', out, total)
