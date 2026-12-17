# Shared helpers for the Shorts batch: cairo drawing, emoji, text, encoder, synth audio, voice assembly, final mix.
import os, io, json, math, random, re, subprocess
import numpy as np
import cairocffi as cairo

W, H, FPS = 1080, 1920, 60
SR = 48000
FONT_DIR = "/usr/share/fonts/truetype/google-fonts/ofl/anton"


# ---------------------------------------------------------------- drawing
def new_frame():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    return s, cairo.Context(s)


def ease_out(x):
    x = min(max(x, 0.0), 1.0)
    return 1 - (1 - x) ** 3


def ease_in_out(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def back_out(x, k=1.70158):
    x = min(max(x, 0.0), 1.0) - 1
    return 1 + (k + 1) * x ** 3 + k * x ** 2


def clamp01(x):
    return min(max(x, 0.0), 1.0)


def lerp(a, b, x):
    return a + (b - a) * x


def hexc(h, a=None):
    h = h.lstrip("#")
    c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return c if a is None else c + (a,)


def rrect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()


def vgrad(ctx, x0, y0, x1, y1, stops):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for off, col in stops:
        g.add_color_stop_rgba(off, *(col if len(col) == 4 else col + (1,)))
    return g


def rgrad(ctx, cx, cy, r0, r1, stops):
    g = cairo.RadialGradient(cx, cy, r0, cx, cy, r1)
    for off, col in stops:
        g.add_color_stop_rgba(off, *(col if len(col) == 4 else col + (1,)))
    return g


def text(ctx, s, x, y, size, font="Anton", fill=(1, 1, 1), stroke=(0, 0, 0), sw=0.0, alpha=1.0,
         align="center", bold=False, max_w=None, shadow=0.0):
    """Draw text with optional outline. (x, y) = horizontal anchor + vertical middle of caps."""
    ctx.save()
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)
    ext = ctx.text_extents(s)
    if max_w and ext[4] > max_w:
        size *= max_w / ext[4]
        ctx.set_font_size(size)
        ext = ctx.text_extents(s)
    asc, desc = ctx.font_extents()[:2]
    wdt = ext[4]
    px = x - wdt / 2 if align == "center" else (x - wdt if align == "right" else x)
    py = y + (asc - desc) / 2 * 0.86
    if shadow:
        ctx.move_to(px + shadow * 0.5, py + shadow)
        ctx.text_path(s)
        ctx.set_source_rgba(0, 0, 0, 0.45 * alpha)
        if sw:
            ctx.set_line_width(sw)
            ctx.set_line_join(cairo.LINE_JOIN_ROUND)
            ctx.stroke_preserve()
        ctx.fill()
    ctx.move_to(px, py)
    ctx.text_path(s)
    if sw:
        ctx.set_source_rgba(*stroke[:3], alpha)
        ctx.set_line_width(sw)
        ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        ctx.stroke_preserve()
    ctx.set_source_rgba(*fill[:3], alpha * (fill[3] if len(fill) > 3 else 1))
    ctx.fill()
    ctx.restore()
    return wdt, size


def text_width(ctx, s, size, font="Anton", bold=False):
    ctx.save()
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)
    w = ctx.text_extents(s)[4]
    ctx.restore()
    return w


def wrap_lines(ctx, s, size, max_w, font="Anton", bold=False):
    words, lines, cur = s.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if text_width(ctx, t, size, font, bold) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


# ---------------------------------------------------------------- emoji (Noto, Apache-2.0, via @iconify-json/noto)
_ICONS = None
_ECACHE = {}


def _icons():
    global _ICONS
    if _ICONS is None:
        _ICONS = json.load(open(os.environ.get("NOTO_ICONS", "/home/claude/emoji/node_modules/@iconify-json/noto/icons.json")))
    return _ICONS


def emoji_surface(name, px=512):
    key = (name, px)
    if key in _ECACHE:
        return _ECACHE[key]
    import cairosvg
    d = _icons()
    nm = name
    while nm not in d["icons"]:  # alias -> parent icon
        nm = d["aliases"][nm]["parent"]
    ic = d["icons"][nm]
    l, t = ic.get("left", d.get("left", 0)), ic.get("top", d.get("top", 0))
    w, h = ic.get("width", d.get("width", 128)), ic.get("height", d.get("height", 128))
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="{l} {t} {w} {h}" width="{px}" height="{px}">{ic["body"]}</svg>'
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=px, output_height=px)
    s = cairo.ImageSurface.create_from_png(io.BytesIO(png))
    _ECACHE[key] = s
    return s


def has_emoji(name):
    d = _icons()
    return name in d["icons"] or name in d.get("aliases", {})


def emoji(ctx, name, cx, cy, size, angle=0.0, alpha=1.0, px=None, sx=1.0, sy=1.0):
    if size < 1.0 or alpha <= 0.0 or abs(sx) < 1e-3 or abs(sy) < 1e-3:
        return
    if px is None:
        px = 256 if size <= 200 else 512 if size <= 520 else 1024
    s = emoji_surface(name, px)
    ctx.save()
    ctx.translate(cx, cy)
    if angle:
        ctx.rotate(angle)
    k = size / px
    ctx.scale(k * sx, k * sy)
    ctx.set_source_surface(s, -px / 2, -px / 2)
    ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint_with_alpha(alpha) if alpha < 1 else ctx.paint()
    ctx.restore()


# ---------------------------------------------------------------- encoder
class Encoder:
    """Raw BGRA frames -> H.264 1080x1920 (60 fps). Writes to a temp .mp4 and renames on success."""

    def __init__(self, path, fps=FPS, crf=18, vf=None):
        self.path, self.tmp = path, path[:-4] + ".part.mp4"
        filt = (vf + "," if vf else "") + "format=yuv420p"
        cmd = ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra",
               "-s", f"{W}x{H}", "-r", str(fps), "-i", "-", "-vf", filt, "-c:v", "libx264", "-preset", "veryfast",
               "-crf", str(crf), "-r", str(fps), "-pix_fmt", "yuv420p", self.tmp]
        self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    def write(self, surf):
        surf.flush()
        self.p.stdin.write(surf.get_data())

    def write_array(self, arr):
        self.p.stdin.write(np.ascontiguousarray(arr).data)

    def close(self):
        self.p.stdin.close()
        rc = self.p.wait()
        if rc != 0:
            raise RuntimeError("ffmpeg failed")
        os.replace(self.tmp, self.path)


def surf_array(surf):
    surf.flush()
    return np.ndarray((H, W, 4), np.uint8, buffer=surf.get_data())


def save_png(surf, path):
    surf.write_to_png(path)


# ---------------------------------------------------------------- audio synth (48 kHz)
class Track:
    def __init__(self, dur):
        self.n = int(dur * SR) + SR
        self.L = np.zeros(self.n, np.float64)
        self.R = np.zeros(self.n, np.float64)

    def add(self, sig, t, gain=1.0, pan=0.0):
        s = int(t * SR)
        if s >= self.n or s < 0:
            return
        e = min(self.n, s + len(sig))
        sig = sig[: e - s] * gain
        self.L[s:e] += sig * (1 - max(pan, 0))
        self.R[s:e] += sig * (1 + min(pan, 0))

    def write(self, path, peak=0.85):
        st = np.stack([self.L, self.R], 1)
        m = np.max(np.abs(st)) + 1e-9
        import soundfile as sf
        sf.write(path, (st / m * peak).astype(np.float32), SR)


def _t(d):
    return np.arange(int(d * SR)) / SR


def env_ad(d, a=0.005, k=6.0):
    t = _t(d)
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * k)


def piano(f, d=1.6, bright=1.0):
    t = _t(d)
    sig = np.zeros_like(t)
    for h, amp in ((1, 1.0), (2, 0.55 * bright), (3, 0.25 * bright), (4, 0.12 * bright), (5, 0.06 * bright)):
        fh = f * h * (1 + 0.0004 * h * h)
        sig += amp * np.sin(2 * np.pi * fh * t) * np.exp(-t * (2.2 + 1.3 * h))
    sig *= np.minimum(1, t / 0.004)
    return sig * 0.5


def bell(f, d=1.2):
    t = _t(d)
    sig = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 3), (2.76, .5, 5), (5.4, .25, 8), (8.93, .12, 12)))
    return sig * np.minimum(1, t / 0.002) * 0.45


def pop(f0=900, f1=300, d=0.12):
    t = _t(d)
    f = f1 + (f0 - f1) * np.exp(-t * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30) * 0.8


def click(d=0.03, f=2500):
    t = _t(d)
    return (np.sin(2 * np.pi * f * t) * 0.6 + np.random.RandomState(3).randn(len(t)) * 0.3) * np.exp(-t * 180)


def noise(d, seed=0):
    return np.random.RandomState(seed).randn(int(d * SR))


def lowpass(x, fc):
    a = math.exp(-2 * math.pi * fc / SR)
    from scipy.signal import lfilter
    return lfilter([1 - a], [1, -a], x)


def highpass(x, fc):
    return x - lowpass(x, fc)


def whoosh(d=0.45, up=True, seed=1):
    t = _t(d)
    n = noise(d, seed)
    from scipy.signal import lfilter
    out = np.zeros_like(n)
    # sweeping one-pole bandpass approximation in blocks
    blk = 256
    for i in range(0, len(n), blk):
        x = i / len(n)
        fc = 300 + (5000 if up else 3000) * (x if up else 1 - x)
        seg = n[i:i + blk]
        out[i:i + blk] = highpass(lowpass(seg, fc * 1.6), fc * 0.4)
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    return out * env * 0.9


def kick(d=0.45, f0=150, f1=45):
    t = _t(d)
    f = f1 + (f0 - f1) * np.exp(-t * 28)
    return np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7))


def snare(d=0.25, seed=5):
    t = _t(d)
    n = highpass(noise(d, seed), 1500) * np.exp(-t * 18)
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
    return 0.7 * n + 0.5 * body


def clap(d=0.25, seed=6):
    t = _t(d)
    n = highpass(lowpass(noise(d, seed), 6000), 900)
    env = np.zeros_like(t)
    for o in (0, 0.012, 0.024):
        env += (t >= o) * np.exp(-np.maximum(t - o, 0) * (60 if o < 0.02 else 16))
    return n * env * 0.8


def hat(d=0.06, seed=7, open_=False):
    t = _t(d)
    return highpass(noise(d, seed), 7000) * np.exp(-t * (18 if open_ else 70)) * 0.5


def cowbell(f=540, d=0.35):
    t = _t(d)
    sq = lambda ff: np.sign(np.sin(2 * np.pi * ff * t))
    sig = lowpass(sq(f) * 0.5 + sq(f * 1.48) * 0.5, 2600)
    return sig * np.exp(-t * 12) * 0.5


def bass808(f=55, d=0.6, drive=2.0):
    t = _t(d)
    ff = f * (1 + 0.6 * np.exp(-t * 30))
    return np.tanh(drive * np.sin(2 * np.pi * np.cumsum(ff) / SR)) * np.minimum(1, t / 0.003) * np.exp(-t * 2.2)


def square_beep(f=2000, d=0.12):
    t = _t(d)
    return np.sign(np.sin(2 * np.pi * f * t)) * 0.25 * np.minimum(1, t / 0.002) * np.minimum(1, (d - t) / 0.004)


def chirp(f0=3000, f1=5200, d=0.09):
    t = _t(d)
    f = f0 + (f1 - f0) * (t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * 0.5


def buzz(d=0.35, f=170):
    t = _t(d)
    sig = np.sign(np.sin(2 * np.pi * f * t)) * 0.4 + np.sin(2 * np.pi * f * 2 * t) * 0.3
    am = (np.sin(2 * np.pi * 22 * t) > -0.2).astype(float)
    return lowpass(sig, 900) * am * np.minimum(1, t / 0.01) * np.minimum(1, (d - t) / 0.02) * 0.9


def heartbeat(d=0.55):
    t = _t(d)
    s = np.zeros_like(t)
    for o, a in ((0, 1.0), (0.16, 0.7)):
        tt = np.maximum(t - o, 0)
        s += a * (t >= o) * np.sin(2 * np.pi * (48 + 30 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 22)
    return np.tanh(2 * s)


def note_freq(name):
    names = {"C": -9, "C#": -8, "Db": -8, "D": -7, "D#": -6, "Eb": -6, "E": -5, "F": -4, "F#": -3, "Gb": -3,
             "G": -2, "G#": -1, "Ab": -1, "A": 0, "A#": 1, "Bb": 1, "B": 2}
    m = re.match(r"([A-G][#b]?)(\d)", name)
    n = names[m.group(1)] + (int(m.group(2)) - 4) * 12
    return 440.0 * 2 ** (n / 12)


# ---------------------------------------------------------------- voice ("Stimme 1") assembly
ATEMPO, TAPE = 1.265, 1.23   # same as pipeline/tts.py (Aaron 16.12.2026: Stimme 1, 1.1x faster)
SPEED = ATEMPO * TAPE
VSR = 24000


def assemble_voice(d):
    """Builds d/voice.wav + d/timeline.json from d/cb_XX.wav (Chatterbox), like pipeline/tts.py, with per-line gaps."""
    import soundfile as sf
    story = json.load(open(f"{d}/story.json"))
    rnd = random.Random(7)
    parts, t, tl, used = [], 0.0, [], []
    n = len(story["lines"])
    for i, line in enumerate(story["lines"]):
        f = f"{d}/cb_{i:02d}.wav"
        if os.path.exists(f):
            samples, sr = sf.read(f, dtype="float32")
            if sr != VSR:
                subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", f, "-ar", str(VSR), f"{d}/tmp_rs.wav"], check=True)
                samples, sr = sf.read(f"{d}/tmp_rs.wav", dtype="float32")
            used.append("cb")
        else:
            from kokoro_onnx import Kokoro
            k = Kokoro("/home/claude/tts/kokoro-v1.0.onnx", "/home/claude/tts/voices-v1.0.bin")
            samples, sr = k.create(line["text"], voice="am_michael", speed=1.15, lang="en-us")
            samples = samples.astype(np.float32)
            used.append("kokoro")
        if samples.ndim > 1:
            samples = samples.mean(axis=1)
        samples = samples / (np.sqrt(np.mean(samples ** 2)) + 1e-9) * 0.09
        idx = np.where(np.abs(samples) > 0.01)[0]
        samples = samples[max(idx[0] - 900, 0): min(idx[-1] + int(0.14 * VSR), len(samples))].copy()
        fi, fo = int(0.008 * VSR), int(0.06 * VSR)
        samples[:fi] *= np.linspace(0, 1, fi)
        samples[-fo:] *= np.linspace(1, 0, fo)
        dur = len(samples) / VSR
        words = line["text"].split()
        w = [len(re.sub(r"[^A-Za-z0-9']", "", x)) + 2 + (4 if re.search(r"[.,!?…]$", x) else 0) for x in words]
        tot = sum(w)
        acc = 0.0
        wt = []
        for word, ww in zip(words, w):
            s = t + dur * acc / tot
            acc += ww
            e = t + dur * acc / tot
            wt.append([word, s / SPEED, e / SPEED])
        tl.append({"shot": line["shot"], "start": t / SPEED, "end": (t + dur) / SPEED, "words": wt})
        parts.append(samples)
        t += dur
        if "gap" in line:
            gap = line["gap"] * SPEED
        else:
            tx = line["text"].rstrip()
            base = 0.55 if tx.endswith(("...", "…")) else 0.42 if tx.endswith("?") else 0.34 if tx.endswith("!") else 0.30
            gap = 0.0 if i == n - 1 else base * rnd.uniform(0.85, 1.2)
        parts.append(np.zeros(int(gap * VSR), np.float32))
        t += gap
    sf.write(f"{d}/voice_raw.wav", np.clip(np.concatenate(parts), -0.99, 0.99), VSR)
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", f"{d}/voice_raw.wav", "-af",
                    f"asetrate={VSR}*{TAPE},aresample=48000:resampler=soxr:precision=28", f"{d}/voice_tape.wav"], check=True)
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", f"{d}/voice_tape.wav", "-af",
                    f"atempo={ATEMPO},highpass=f=75,equalizer=f=180:t=q:w=1.0:g=2,deesser=i=0.3,"
                    "acompressor=threshold=0.12:ratio=2.5:attack=8:release=120:makeup=1.6", f"{d}/voice.wav"], check=True)
    total = t / SPEED
    json.dump({"total": total, "lines": tl}, open(f"{d}/timeline.json", "w"), indent=1)
    return total, used


def write_subs(d, y=1500, size=150, skip_shots=()):
    """Channel caption style (from pipeline/subs.py): Anton, caps, 2 words, white + black outline, yellow/red keywords."""
    tl = json.load(open(f"{d}/timeline.json"))
    st = json.load(open(f"{d}/story.json"))
    Y, R = set(st["yellow"]), set(st["red"])

    def ts(x):
        h = int(x // 3600)
        m = int(x % 3600 // 60)
        s = x % 60
        return f"{h}:{m:02d}:{s:05.2f}"

    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Anton,{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,2,0,1,11,5,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    L = tl["lines"]
    for li, line in enumerate(L):
        if line["shot"] in skip_shots:
            continue
        w = line["words"]
        nxt = L[li + 1]["words"][0][1] if li + 1 < len(L) else 1e9
        chunks = [w[i:i + 2] for i in range(0, len(w), 2)]
        for j, ch in enumerate(chunks):
            s = ch[0][1]
            e = chunks[j + 1][0][1] if j + 1 < len(chunks) else min(line["end"] + 0.1, nxt)
            parts = []
            for word, _, _ in ch:
                up = word.upper()
                key = re.sub(r"[^A-Z']", "", up).replace("'S", "")
                col = "&H002020FF&" if key in R else "&H0000E5FF&" if key in Y else "&H00FFFFFF&"
                parts.append(f"{{\\c{col}}}{up}")
            tx = f"{{\\an5\\pos(540,{y})\\fscx80\\fscy80\\t(0,90,\\fscx108\\fscy108)\\t(90,160,\\fscx100\\fscy100)}}" + " ".join(parts)
            ev.append(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{tx}")
    open(f"{d}/subs.ass", "w").write(head + "\n".join(ev) + "\n")
    return len(ev)


def mix_final(d, video, out, dur, voice=None, music=None, sfx=None, music_gain=0.13, sfx_gain=1.0, subs=None):
    """video (+ optional burnt-in ASS subs) + voice + ducked music + sfx -> out (-14 LUFS)."""
    ins = ["-i", video]
    fc = []
    idx = 1
    labels = []
    if voice:
        ins += ["-i", voice]
        fc.append(f"[{idx}]aformat=channel_layouts=stereo,aresample=48000,apad,asplit=2[vo][sc]")
        vi = idx
        idx += 1
    if music:
        ins += ["-i", music]
        if voice:
            fc.append(f"[{idx}]volume={music_gain}[mu];[mu][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[duck]")
            labels.append("[duck]")
        else:
            fc.append(f"[{idx}]volume={music_gain}[mu]")
            labels.append("[mu]")
        idx += 1
    if voice:
        labels.insert(0, "[vo]")
        if not music:
            fc.append("[sc]anullsink")
    if sfx:
        ins += ["-i", sfx]
        fc.append(f"[{idx}]volume={sfx_gain}[fx]")
        labels.append("[fx]")
        idx += 1
    fc.append("".join(labels) + f"amix=inputs={len(labels)}:normalize=0:duration=longest,atrim=0:{dur:.3f},"
              "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
    cmd = ["ffmpeg", "-nostdin", "-y", "-loglevel", "error"] + ins + ["-filter_complex", ";".join(fc), "-map", "0:v", "-map", "[a]"]
    if subs:
        cmd += ["-vf", f"ass={subs}:fontsdir={FONT_DIR}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"]
    else:
        cmd += ["-c:v", "copy"]
    tmp = out[:-4] + ".part.mp4"
    cmd += ["-t", f"{dur:.3f}", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", tmp]
    subprocess.run(cmd, check=True)
    os.replace(tmp, out)


def contact_sheet(video, out, times, cols=4, w=360):
    """Stills at the given times -> one labelled contact sheet (JPEG)."""
    import cv2
    ims = []
    for t in times:
        p = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1",
                            "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True)
        a = cv2.imdecode(np.frombuffer(p.stdout, np.uint8), cv2.IMREAD_COLOR)
        if a is None:
            a = np.zeros((1920, 1080, 3), np.uint8)
        a = cv2.resize(a, (w, int(w * 1920 / 1080)), interpolation=cv2.INTER_AREA)
        cv2.putText(a, f"{t:.1f}s", (8, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 4)
        cv2.putText(a, f"{t:.1f}s", (8, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)
        ims.append(a)
    while len(ims) % cols:
        ims.append(np.zeros_like(ims[0]))
    rows = [np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]
    cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 85])
