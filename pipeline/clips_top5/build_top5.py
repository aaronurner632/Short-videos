#!/usr/bin/env python3
"""Ranking video ("Top 5 ... moments") from clip files that already lie in clips/ (supplied by Aaron).

  python3 build_top5.py prep   config.json          transcript + loudest moments + contact sheet per clip
  python3 build_top5.py build  config.json          -> final.mp4 (1080x1920, 60 fps, -14 LUFS)
  python3 build_top5.py check  config.json          contact sheets of final.mp4 (1/s + hook + after every cut) + audio check
  python3 build_top5.py teaser config.json A LEN    -> story.mp4 (cut from final.mp4, last 3 s "FULL VIDEO ON MY PROFILE")

This script never downloads anything. All paths in config.json are relative to the config file.
Real footage only: blur, crop, zoom, text. No animated scenes (Aaron, 17.12.2026).
"""
import json, math, os, re, subprocess, sys
import numpy as np
import soundfile as sf

W, H, FPS, SR = 1080, 1920, 60, 48000
HERE = os.path.dirname(os.path.abspath(__file__))
YEL, RED, WHITE = "&H0000E5FF&", "&H002020FF&", "&H00FFFFFF&"
RANKCOL = {1: "&H0000D7FF&", 2: "&H00D8D8D8&", 3: "&H003C82D2&"}          # gold, silver, bronze (BGR)
# strong swear words: masked in the captions and bleeped in the sound (config "bleep_swears": false turns it off)
SWEAR = {"fuck": "F**K", "fucking": "F**KING", "fucked": "F**KED", "fucker": "F**KER", "motherfucker": "MOTHERF**KER",
         "shit": "SH*T", "bullshit": "BULLSH*T", "bitch": "B*TCH", "bitches": "B*TCHES", "pussy": "P***Y", "dick": "D**K"}


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        print(" ".join(map(str, cmd))[:1500]); print(r.stderr[-3000:]); raise SystemExit(1)
    return r


def ff(*a): return run(["ffmpeg", "-nostdin", "-hide_banner", "-v", "error", "-y", *map(str, a)])


def probe(path):
    j = json.loads(run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height:stream_side_data=rotation",
                        "-of", "json", path]).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    turned = any(abs(int(d.get("rotation", 0))) % 180 == 90 for d in v.get("side_data_list", []))   # phone recordings
    return dict(w=v["height" if turned else "width"], h=v["width" if turned else "height"], dur=float(j["format"]["duration"]),
                audio=any(s["codec_type"] == "audio" for s in j["streams"]))


def load(cfgfile):
    c = json.load(open(cfgfile)); os.chdir(os.path.dirname(os.path.abspath(cfgfile)))
    os.makedirs("tmp", exist_ok=True); os.makedirs("captions", exist_ok=True)
    return c


def stem(p): return os.path.splitext(os.path.basename(p))[0]


def wav(path, start=None, dur=None):
    a = []
    if start is not None: a += ["-ss", start]
    if dur is not None: a += ["-t", dur]
    out = f"tmp/{stem(path)}_{start}_{dur}.wav"
    ff(*a, "-i", path, "-vn", "-ac", 2, "-ar", SR, out)
    x, _ = sf.read(out, dtype="float32", always_2d=True)
    return x


# ---------------------------------------------------------------- prep
def audio16(path):
    """decode with ffmpeg: faster-whisper's own loader breaks with newer PyAV versions ("metadata_errors", 24.12.2026)"""
    r = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32)


def prep(c):
    from faster_whisper import WhisperModel
    model = WhisperModel(c.get("whisper", "small.en"), device="cpu", compute_type="int8")
    for f in dict.fromkeys([r["file"] for r in c["ranks"]]):
        p = probe(f); s = stem(f)
        print(f"\n== {f}: {p['w']}x{p['h']}, {p['dur']:.1f} s, Ton: {p['audio']}")
        cap = f"captions/{s}.json"
        if not os.path.exists(cap):      # never overwrite corrected captions
            segs, _ = model.transcribe(audio16(f), word_timestamps=True, vad_filter=False, beam_size=5)
            json.dump([[w.word.strip(), round(w.start, 2), round(w.end, 2)] for g in segs for w in g.words],
                      open(cap, "w"), ensure_ascii=False)
        words = json.load(open(cap)); line, t0 = [], 0
        for w, a, b in words:            # readable transcript with times
            if not line: t0 = a
            line.append(w)
            if len(line) >= 10 or w[-1:] in ".?!": print(f"  {t0:6.1f}  {' '.join(line)}"); line = []
        if line: print(f"  {t0:6.1f}  {' '.join(line)}")
        x = wav(f).mean(1); n = SR // 2; e = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, n // 2)])
        top = []
        for i in np.argsort(-e):
            if all(abs(i - j) > 8 for j in top): top.append(i)
            if len(top) == 4: break
        print("  lauteste Stellen (s):", ", ".join(f"{i * 0.25:.1f}" for i in top), "-> Hook/Zoom-Kandidaten")
        step = max(1.0, p["dur"] / 24)
        ff("-i", f, "-vf", f"fps=1/{step},scale=480:-2,drawtext=text='%{{pts\\:hms}}':x=6:y=6:fontsize=26:fontcolor=yellow:box=1:boxcolor=black,tile=4x6",
           "-frames:v", 1, f"tmp/sheet_{s}.jpg")
        print(f"  Kontaktbogen: tmp/sheet_{s}.jpg · Untertitel zum Korrigieren: {cap}")


# ---------------------------------------------------------------- picture
def crop_rect(sw, sh, bw, bh, x, y, z):
    """largest source rectangle with the aspect of the box, centred on (x, y) 0..1, zoomed by z"""
    k = min(sw / bw, sh / bh) / max(z, 1.0); cw, ch = bw * k, bh * k
    cx = min(max(x * sw - cw / 2, 0), sw - cw); cy = min(max(y * sh - ch / 2, 0), sh - ch)
    return [int(v // 2 * 2) for v in (cw, ch, cx, cy)]


def boxes(r, p):
    lay = r.get("layout") or ("full" if p["h"] > p["w"] else "fit")
    if lay == "full": return lay, [((0, 0, W, H), r.get("focus", [0.5, 0.5]) + [1.0])]
    if lay == "fit":                                    # whole 16:9 picture
        z = r.get("zoom", 1.0); h = int(W * p["h"] / p["w"] * z // 2 * 2)
        return lay, [((0, 1000 - h // 2, W, h), r.get("focus", [0.5, 0.5]) + [1.0])]
    if lay == "focus":                                  # camera fills the screen: big picture, sides cropped
        return lay, [((0, 640, W, 900), r.get("focus", [0.5, 0.5]) + [r.get("zoom", 1.0)])]
    if lay == "split":                                  # face cam on top, game below; cam/game = [x, y, zoom]
        return lay, [((0, 640, W, 480), r["cam"]), ((0, 1120, W, 608), r.get("game", [0.5, 0.5, 1.0]))]
    raise SystemExit("unknown layout " + lay)


def segment(r, out, start, dur):
    p = probe(r["file"]); lay, bx = boxes(r, p); g = []
    n = 1 + len(bx) + len(r.get("punch", []))
    g.append(f"[0:v]fps={FPS},setsar=1,split={n}" + "".join(f"[s{i}]" for i in range(n)))
    g.append("[s0]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=10:2,"
             f"eq=brightness=-0.22:saturation=1.15,scale={W}:{H}:flags=bilinear[c0]")
    cur = "c0"; k = 1
    for (X, Y, bw, bh), (x, y, z) in bx:
        cw, ch, cx, cy = crop_rect(p["w"], p["h"], bw, bh, x, y, z)
        g.append(f"[s{k}]crop={cw}:{ch}:{cx}:{cy},scale={bw}:{bh}:flags=lanczos[b{k}];[{cur}][b{k}]overlay={X}:{Y}[c{k}]"); cur = f"c{k}"; k += 1
    X, Y, bw, bh = bx[0][0]
    for q in r.get("punch", []):                        # hard zoom cuts on the punch line, times inside the source clip
        cw, ch, cx, cy = crop_rect(p["w"], p["h"], bw, bh, q["x"], q["y"], q["z"]); a = q["t"] - start
        g.append(f"[s{k}]crop={cw}:{ch}:{cx}:{cy},scale={bw}:{bh}:flags=lanczos[b{k}];"
                 f"[{cur}][b{k}]overlay={X}:{Y}:enable='between(t,{a:.3f},{a + q['dur']:.3f})'[c{k}]"); cur = f"c{k}"; k += 1
    ff("-ss", start, "-t", dur, "-i", r["file"], "-filter_complex", ";".join(g) + f";[{cur}]format=yuv420p[v]", "-map", "[v]", "-an",
       "-t", dur, "-r", FPS, "-c:v", "libx264", "-preset", "veryfast", "-crf", 16, out)
    return bx


def still_card(src, at, dur, out, dark=0.30):
    """blurred, darkened, slowly zooming freeze frame as background for rank cards and the end card"""
    ff("-ss", max(at, 0), "-i", src, "-frames:v", 1, "tmp/freeze.png")
    ff("-loop", 1, "-framerate", FPS, "-t", dur, "-i", "tmp/freeze.png", "-vf",
       f"scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=6:2,eq=brightness=-{dark}:saturation=1.2,"
       f"scale=w='2*trunc({W}*(1.18-0.14*t/{dur})/2)':h='2*trunc({H}*(1.18-0.14*t/{dur})/2)':eval=frame:flags=bilinear,"
       f"crop={W}:{H},setsar=1,format=yuv420p", "-r", FPS, "-c:v", "libx264", "-preset", "veryfast", "-crf", 16, out)


# ---------------------------------------------------------------- text
def ts(x): x = max(x, 0); return f"{int(x // 3600)}:{int(x % 3600 // 60):02d}:{x % 60:05.2f}"


ASS = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: T,Anton,100,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,1,0,1,9,4,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


class Text:
    def __init__(s): s.ev = []
    def add(s, a, b, tags, text, layer=1): s.ev.append(f"Dialogue: {layer},{ts(a)},{ts(b)},T,,0,0,0,,{{{tags}}}{text}")
    def save(s, path): open(path, "w").write(ASS + "\n".join(s.ev) + "\n")


def width(text, size):
    from PIL import ImageFont
    return ImageFont.truetype(font_file(), 200).getlength(text) * size / 200 * 0.61     # libass sizes by line height; factor measured for Anton (24.12.2026)


def font_file():
    for f in (os.path.join(HERE, "..", "fonts", "Anton_400Regular.ttf"), "/home/claude/vid/fonts/Anton_400Regular.ttf",
              "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf"):
        if os.path.exists(f): return f
    raise SystemExit("Anton font missing: run pipeline/setup.sh first")


def fit_size(text, size, maxw):
    while size > 30 and width(text, size) > maxw: size -= 2
    return size


def captions(c, r, t0, start, end, tx, y):
    f = f"captions/{stem(r['file'])}.json"
    if not r.get("captions", True) or not os.path.exists(f): return []
    Y, R = set(c.get("yellow", [])), set(c.get("red", []))
    w = [x for x in json.load(open(f)) if x[1] >= start - 0.05 and x[1] < end - 0.05 and re.search(r"\w", x[0])]
    bleeps, chunks, i = [], [], 0
    while i < len(w):                                   # 2 words per caption, new caption after a pause or sentence end
        ch = [w[i]]
        if i + 1 < len(w) and w[i + 1][1] - w[i][2] < 0.45 and w[i][0][-1] not in ".?!": ch.append(w[i + 1])
        chunks.append(ch); i += len(ch)
    for j, ch in enumerate(chunks):
        a = ch[0][1]; b = min(ch[-1][2] + 0.35, chunks[j + 1][0][1] if j + 1 < len(chunks) else 1e9, end)
        parts = []
        for word, wa, wb in ch:
            key = re.sub(r"[^a-z']", "", word.lower())
            if key in SWEAR:
                parts.append(f"{{\\c{RED}}}{SWEAR[key]}")
                if c.get("bleep_swears", True): bleeps.append((wa - start, wb - start))
                continue
            up = word.upper(); k = re.sub(r"[^A-Z0-9']", "", up)
            parts.append(f"{{\\c{RED if k in R else YEL if k in Y else WHITE}}}{up}")
        plain = re.sub(r"{[^}]*}", "", " ".join(parts)); size = fit_size(plain, 175, 900)
        tx.add(t0 + a - start, t0 + max(b, a + 0.12) - start,
               f"\\an5\\pos(540,{y})\\fs{size}\\bord11\\fscx82\\fscy82\\t(0,80,\\fscx106\\fscy106)\\t(80,150,\\fscx100\\fscy100)", " ".join(parts), 3)
    return bleeps


def board(c, tx, a, b, shown, cur=None, rows=True):
    """heading + rank list; ranks not shown yet stay empty (#1 shows ???) so people wait for them"""
    n = len(c["ranks"]); head = c["heading"]
    tx.add(a, b, f"\\an5\\pos(540,140)\\fs{fit_size(' '.join(head), 190, 960)}\\bord12", f"{head[0]} {{\\c{YEL}}}{head[1]}")
    if not rows: return
    for q in range(1, n + 1):
        y = 252 + (q - 1) * 82; r = next(x for x in c["ranks"] if x["n"] == q); col = RANKCOL.get(q, WHITE)
        name = r["title"] if q in shown else ("???" if q == 1 else "")
        size = fit_size(name or "?", 104, 860); hot = q == cur
        pop = "\\fscx130\\fscy130\\t(0,160,\\fscx100\\fscy100)" if hot else ""
        tx.add(a, b, f"\\an4\\pos(50,{y})\\fs112\\bord8\\c{col}", f"{q}.")
        if name: tx.add(a, b, f"\\an4\\pos(134,{y})\\fs{size}\\bord8\\c{YEL if hot else WHITE}{pop}", name)


# ---------------------------------------------------------------- sound
def sfx_impact():
    t = np.arange(int(0.45 * SR)) / SR; rng = np.random.default_rng(3)
    x = 0.9 * np.sin(2 * np.pi * (48 * t + 70 * (1 - np.exp(-t * 22)) / 22)) * np.exp(-t * 9)
    x += 0.35 * rng.standard_normal(len(t)) * np.exp(-t * 55)
    return np.stack([x, x], 1).astype(np.float32) * 0.55


def sfx_whoosh():
    n = int(0.32 * SR); t = np.arange(n) / n; rng = np.random.default_rng(5); x = rng.standard_normal(n); y = np.zeros(n); lo = 0.0
    for i in range(n):                                  # one-pole low-pass with rising cut-off
        k = 0.02 + 0.30 * t[i] ** 2; lo += k * (x[i] - lo); y[i] = lo
    y *= np.sin(np.pi * t) ** 1.5; y /= np.abs(y).max() + 1e-9
    return np.stack([y * (1 - t * 0.6), y * (0.4 + t * 0.6)], 1).astype(np.float32) * 0.30


def voice(c, key):
    """announcer lines (channel voice): voice/voice.wav + voice/timeline.json, made with pipeline/tts.py"""
    d = c.get("voice_dir", "voice")
    if not os.path.exists(f"{d}/timeline.json"): return None
    L = next((l for l in json.load(open(f"{d}/timeline.json"))["lines"] if l["shot"] == key), None)
    if L is None: return None
    x, sr = sf.read(f"{d}/voice.wav", dtype="float32", always_2d=True)
    if sr != SR: raise SystemExit("voice.wav must be 48 kHz")
    x = x[int(max(L["start"] - 0.02, 0) * SR): int((L["end"] + 0.06) * SR)]
    x = np.repeat(x[:, :1], 2, 1).copy(); n = int(0.02 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None]
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.14


def clip_audio(r, start, dur, bleeps):
    if not probe(r["file"])["audio"]: return np.zeros((int(dur * SR), 2), np.float32)
    ff("-ss", start, "-t", dur, "-i", r["file"], "-vn", "-af", f"loudnorm=I=-16:TP=-2:LRA=9,aresample={SR}", "-ac", 2, "tmp/seg.wav")
    x, _ = sf.read("tmp/seg.wav", dtype="float32", always_2d=True); x = x.copy()
    for a, b in list(bleeps) + [(p - start, q - start) for p, q in r.get("bleep", [])]:
        i, j = int(max(a - 0.03, 0) * SR), int(min(b + 0.03, dur) * SR)
        if j > i: x[i:j] = (0.09 * np.sin(2 * np.pi * 1000 * np.arange(j - i) / SR))[:, None]
    n = int(0.03 * SR); x[:n] *= np.linspace(0, 1, n)[:, None]; x[-n:] *= np.linspace(1, 0, n)[:, None]
    return x


# ---------------------------------------------------------------- build
def build(c):
    ranks = sorted(c["ranks"], key=lambda r: -r["n"]); tx = Text(); parts, tracks, cuts, t = [], [], [], 0.0
    def put(x, at, g=1.0): tracks.append((x, at, g))
    imp, who = sfx_impact(), sfx_whoosh()
    # hook: strongest moment of number 1 as a teaser, announcer on top
    h = c["hook"]; hr = {**next(r for r in ranks if r["n"] == 1), **{k: v for k, v in h.items() if k in ("file", "layout", "focus", "zoom", "cam", "game")}}
    hr["punch"] = h.get("punch", []); hv = voice(c, "hook"); hd = round(max(h["dur"], len(hv) / SR + 0.35 if hv is not None else 0) * FPS) / FPS
    segment(hr, "tmp/p_hook.mp4", h["start"], hd); parts.append("tmp/p_hook.mp4"); a = clip_audio(hr, h["start"], hd, [])
    if hv is not None:
        g = np.ones(len(a), np.float32); m = min(len(hv), len(a)); g[:m] = 0.30; k = int(0.12 * SR)
        g = np.convolve(np.pad(g, k, mode="edge"), np.ones(k) / k, "same")[k:-k][:len(a)]; a = a * g[:, None]; put(hv, 0.0, 1.15)
    put(a, 0.0); board(c, tx, 0, hd, set(), rows=False)
    for i, l in enumerate(h["text"]):
        s = fit_size(l, 340, 960)
        tx.add(0, hd, f"\\an5\\pos(540,{338 + i * 192})\\fs{s}\\bord17\\c{YEL if i else WHITE}\\frz2\\t(0,120,\\fscx112\\fscy112)\\t(120,240,\\fscx100\\fscy100)", l, 4)
    t = hd; shown = set()
    for r in ranks:
        n = r["n"]; p = probe(r["file"]); st = r.get("start", 0.0); en = min(r.get("end") or p["dur"], p["dur"]); d = round((en - st) * FPS) / FPS
        v = voice(c, f"n{n}"); cd = round(max(0.85, len(v) / SR + 0.12 if v is not None else 0) * FPS) / FPS
        cuts.append(t); still_card(r["file"], st, cd, f"tmp/p_card{n}.mp4"); parts.append(f"tmp/p_card{n}.mp4")
        board(c, tx, t, t + cd, shown)
        tx.add(t, t + cd, f"\\an5\\pos(540,930)\\fs900\\bord30\\c{RANKCOL.get(n, YEL)}\\fscx210\\fscy210\\frz-9\\t(0,130,\\fscx94\\fscy94\\frz3)\\t(130,210,\\fscx100\\fscy100\\frz0)", f"#{n}", 5)
        tx.add(t + 0.15, t + cd, f"\\an5\\pos(540,1300)\\fs{fit_size(r['title'], 250, 960)}\\bord15\\fscx70\\fscy70\\t(0,110,\\fscx104\\fscy104)\\t(110,180,\\fscx100\\fscy100)", r["title"], 5)
        put(who, max(t - 0.20, 0)); put(imp, t + 0.09)
        if v is not None: put(v, t + 0.10, 1.1)
        t += cd; shown = shown | {n}; cuts.append(t)
        bx = segment(r, f"tmp/p_{n}.mp4", st, d); parts.append(f"tmp/p_{n}.mp4")
        X, Y, bw, bh = bx[-1][0]; lay = r.get("layout") or ("full" if p["h"] > p["w"] else "fit")
        cy = r.get("cap_y") or {"fit": min(Y + bh + 145, 1500), "focus": 1400, "split": 1120, "full": 1400}[lay]
        bl = captions(c, r, t, st, en, tx, cy); put(clip_audio(r, st, d, bl), t)
        board(c, tx, t, t + d, shown, n)
        tx.add(t, t + d, f"\\an5\\pos(540,{min(Y + bh + 36, 1590) if lay == 'fit' else 1535})\\fs62\\bord5\\shad0\\alpha&H20&", c["credit"], 2)
        cuts += [t + q["t"] - st for q in r.get("punch", [])]; t += d
    e = c["end"]; v = voice(c, "end"); ed = round(max(e.get("dur", 2.2), len(v) / SR + 0.45 if v is not None else 0) * FPS) / FPS
    last = ranks[-1]; still_card(last["file"], (last.get("end") or probe(last["file"])["dur"]) - 0.15, ed, "tmp/p_end.mp4"); parts.append("tmp/p_end.mp4"); cuts.append(t)
    board(c, tx, t, t + ed, shown); put(imp, t, 0.8)
    if v is not None: put(v, t + 0.10, 1.1)
    for i, l in enumerate(e["text"]):
        tx.add(t, t + ed, f"\\an5\\pos(540,{900 + i * 230})\\fs{fit_size(l, 340, 960)}\\bord17\\c{YEL if i else WHITE}\\fscx75\\fscy75\\t(0,120,\\fscx105\\fscy105)\\t(120,200,\\fscx100\\fscy100)", l, 5)
    t += ed; tx.save("tmp/text.ass"); json.dump({"total": t, "cuts": cuts}, open("tmp/cuts.json", "w"))
    mix = np.zeros((int(t * SR) + SR, 2), np.float32)
    for x, at, g in tracks: i = int(at * SR); mix[i:i + len(x)] += x[:len(mix) - i] * g
    mix = np.tanh(mix[:int(t * SR)] * 1.0); sf.write("tmp/mix.wav", mix, SR)
    j = json.loads(re.search(r"\{[^{}]*\}\s*$", run(["ffmpeg", "-nostdin", "-hide_banner", "-i", "tmp/mix.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]).stderr).group(0))
    ln = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']},aresample={SR}"
    open("tmp/list.txt", "w").write("".join(f"file '{os.path.abspath(p)}'\n" for p in parts))
    ff("-f", "concat", "-safe", 0, "-i", "tmp/list.txt", "-i", "tmp/mix.wav", "-filter_complex",
       f"[0:v]ass=tmp/text.ass:fontsdir={os.path.dirname(font_file())},format=yuv420p[v];[1:a]{ln}[a]", "-map", "[v]", "-map", "[a]", "-t", f"{t:.3f}",
       "-r", FPS, "-c:v", "libx264", "-preset", "veryfast", "-crf", c.get("crf", 20), "-maxrate", "9M", "-bufsize", "18M",
       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "final.mp4")
    print(f"final.mp4 {t:.1f} s, {os.path.getsize('final.mp4') / 1e6:.1f} MB (Limit GitHub/Buffer 100 MB)")


# ---------------------------------------------------------------- check
def check(c):
    k = json.load(open("tmp/cuts.json")); T = k["total"]
    times = sorted(set([i * 0.5 for i in range(6)] + [float(i) for i in range(3, int(T))] + [round(x + 0.05, 2) for x in k["cuts"]]))
    os.makedirs("check", exist_ok=True)
    for f in os.listdir("check"): os.remove(f"check/{f}")
    from PIL import Image, ImageDraw, ImageFont
    fnt = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", 26)
    for s in range(0, len(times), 12):
        sheet = Image.new("RGB", (4 * 360, 3 * 640))
        for i, x in enumerate(times[s:s + 12]):
            ff("-ss", x, "-i", "final.mp4", "-frames:v", 1, "-vf", "scale=360:640", "tmp/c.png"); im = Image.open("tmp/c.png").convert("RGB")
            d = ImageDraw.Draw(im); d.rectangle((0, 0, 92, 32), fill="black"); d.text((6, 2), f"{x:.2f}", font=fnt, fill="yellow"); sheet.paste(im, (i % 4 * 360, i // 4 * 640))
        sheet.save(f"check/sheet_{s // 12 + 1:02d}.jpg", quality=88)
    e = run(["ffmpeg", "-nostdin", "-hide_banner", "-i", "final.mp4", "-vn", "-af", "volumedetect,silencedetect=n=-45dB:d=0.7", "-f", "null", "-"]).stderr
    print(len(times), "Bilder in check/ ·", " · ".join(re.findall(r"(?:max|mean)_volume: [^\n]+", e)), "· Stille-Lücken > 0,7 s:", len(re.findall("silence_start", e)))
    print(probe("final.mp4"))


def teaser(c, a, length):
    a, length = float(a), float(length); tx = Text()
    for i, l in enumerate(["FULL VIDEO", "ON MY PROFILE"]):
        tx.add(length - 3, length, f"\\an5\\pos(540,{870 + i * 220})\\fs{fit_size(l, 320, 960)}\\bord17\\fscx80\\fscy80\\t(0,140,\\fscx100\\fscy100)", l, 9)
    tx.save("tmp/teaser.ass")
    ff("-ss", a, "-t", length, "-i", "final.mp4", "-vf", f"ass=tmp/teaser.ass:fontsdir={os.path.dirname(font_file())}", "-r", FPS, "-c:v", "libx264",
       "-preset", "veryfast", "-crf", 20, "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "story.mp4")
    print("story.mp4", probe("story.mp4"))


if __name__ == "__main__":
    if len(sys.argv) < 3: raise SystemExit(__doc__)
    cfg = load(sys.argv[2]); {"prep": prep, "build": build, "check": check}.get(sys.argv[1], lambda c: teaser(c, *sys.argv[3:5]))(cfg)
