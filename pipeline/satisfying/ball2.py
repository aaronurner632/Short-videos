# "Will it escape?" v2 - premium version: light-painting trails, bloom, jelly neon ring, impact sparks + shockwaves,
# squash & stretch, fit meter, near-miss popups, slow-motion camera finale, ring shatter, confetti.
# Music: every bounce = next note of Für Elise (Beethoven, public domain) + harmony, own piano synth + reverb.
import sys, math, json, colorsys, subprocess, os
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import ball as B

SEED = int(os.environ.get("SEED", "4314"))   # 4314 = Video vom 17.12.2026; für neue Videos neuen Seed suchen (python3 ball2.py search)
CX, CY, R, HG, OM, G = B.CX, B.CY, B.R, B.HALF_GAP, B.OMEGA, B.G
LIMIT = R * math.sin(HG)
GAPW = 2 * R * math.sin(HG)
YEL = hexc("#FFE500")


def hsv(h, s=0.85, v=1.0):
    return colorsys.hsv_to_rgb(h % 1.0, s, v)


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


# ------------------------------------------------------------------ simulation + timeline
def build_timeline():
    et, er, nb, rec, ev = B.simulate([SEED], tmax=40, record=True)
    te = float(et[0])
    rec = np.array(rec)  # t, x, y, r, nb, phi
    vel = np.gradient(rec[:, 1:3], B.DT, axis=0)
    hits = []
    for e in ev:
        k = min(int(round(e["t"] / B.DT)), len(rec) - 1)
        phi = rec[k, 5]
        th = math.atan2(e["y"] - CY, e["x"] - CX)
        rel = wrap(th - phi)
        r_before = rec[max(k - 2, 0), 3]
        alpha = math.asin(min(1, r_before / R))
        kb = max(k - 3, 0)
        vn = abs(vel[kb, 0] * math.cos(th) + vel[kb, 1] * math.sin(th))
        vt = -vel[kb, 0] * math.sin(th) + vel[kb, 1] * math.cos(th)
        miss = abs(rel) + alpha - HG
        hits.append(dict(t=e["t"], x=e["x"], y=e["y"], n=e["n"], th=th, vn=vn, vt=vt, r=r_before, near=(0 < miss < 0.06 and e["t"] > 6)))
    # time warp: slow motion into the escape
    def rate(s):
        if te - 0.8 <= s <= te + 0.1:
            return 0.3
        if te - 1.25 <= s < te - 0.8:
            return lerp(1.0, 0.3, (s - (te - 1.25)) / 0.45)
        return 1.0
    sims = []
    s = 0.0
    s_end = min(rec[-1, 0], te + 0.12)
    while s <= s_end:
        sims.append(s)
        s += rate(s) / FPS
    return te, float(er[0]), int(nb[0]), rec, hits, np.array(sims)


# ------------------------------------------------------------------ static art
def make_bg():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W + 200, H + 200)
    c = cairo.Context(s)
    c.set_source(vgrad(c, 0, 0, 0, H + 200, [(0, hexc("#04030c")), (0.5, hexc("#0b0824")), (1, hexc("#160b33"))]))
    c.paint()
    for (x, y, rr, col, a) in ((250, 500, 700, "#3b1d8f", 0.35), (900, 1300, 800, "#0d4a7a", 0.30), (500, 1900, 700, "#7a1d6b", 0.22),
                               (800, 300, 500, "#1d5b8f", 0.18)):
        c.set_source(rgrad(c, x, y, 10, rr, [(0, hexc(col, a)), (1, hexc(col, 0))]))
        c.paint()
    rs = np.random.RandomState(3)
    for _ in range(260):
        c.arc(rs.uniform(0, W + 200), rs.uniform(0, H + 200), rs.uniform(0.6, 2.0), 0, 2 * math.pi)
        c.set_source_rgba(1, 1, 1, rs.uniform(0.05, 0.3)); c.fill()
    return s


STARS = None


def stars(c, t):
    global STARS
    if STARS is None:
        rs = np.random.RandomState(9)
        STARS = [(rs.uniform(0, W), rs.uniform(0, H), rs.uniform(1.2, 3.0), rs.uniform(0, 6.3), rs.uniform(0.6, 2.2)) for _ in range(70)]
    for x, y, r, ph, sp in STARS:
        a = 0.25 + 0.35 * (0.5 + 0.5 * math.sin(t * sp + ph))
        c.arc(x, y, r, 0, 2 * math.pi); c.set_source_rgba(0.85, 0.9, 1.0, a); c.fill()


# ------------------------------------------------------------------ drawing helpers
def ring_points(phi, t, impacts, extra=0.0):
    a0, a1 = phi + HG, phi - HG + 2 * math.pi
    n = 520
    pts = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        d = 0.0
        for (ti, thi, A) in impacts:
            dt = t - ti
            if 0 <= dt < 0.9:
                th_now = thi + OM * dt
                da = wrap(a - th_now)
                if abs(da) < 0.9:
                    d += A * math.exp(-(da / 0.26) ** 2) * math.sin(2 * math.pi * 6.0 * dt) * math.exp(-5.5 * dt)
        rr = R + 9 + d + extra
        pts.append((CX + math.cos(a) * rr, CY + math.sin(a) * rr))
    return pts


def draw_ring(c, pts, col, alpha=1.0, flash=0.0):
    c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    def path():
        c.move_to(*pts[0])
        for p in pts[1:]:
            c.line_to(*p)
    dark = tuple(v * 0.55 for v in col)
    for w_, cc, a in ((30, dark, 0.55), (17, col, 1.0), (6, tuple(lerp(v, 1, 0.75) for v in col), 1.0)):
        path(); c.set_line_width(w_)
        mix = tuple(lerp(cc[i], 1, 0.7 * flash) for i in range(3))
        c.set_source_rgba(*mix, a * alpha); c.stroke()
    for p in (pts[0], pts[-1]):  # gap posts
        c.arc(p[0], p[1], 13, 0, 2 * math.pi); c.set_source_rgba(1, 1, 1, alpha); c.fill()


def draw_ball(c, x, y, r, hue, spin, sq=0.0, sq_ang=0.0, alpha=1.0):
    col = hsv(hue, 0.75, 1.0)
    dark = hsv(hue, 0.95, 0.55)
    c.save(); c.translate(x, y)
    if sq > 0.001:
        c.rotate(sq_ang); c.scale(1 - sq, 1 + 0.6 * sq); c.rotate(-sq_ang)
    c.set_source(rgrad(c, 0, 0, r * 0.7, r * 2.0, [(0, col + (0.35 * alpha,)), (1, col + (0,))]))
    c.arc(0, 0, r * 2.0, 0, 2 * math.pi); c.fill()
    c.set_source(rgrad(c, -r * 0.35, -r * 0.4, r * 0.05, r * 1.25, [(0, (1, 1, 1, alpha)), (0.3, hsv(hue, 0.45, 1.0) + (alpha,)),
                                                                     (0.75, col + (alpha,)), (1, dark + (alpha,))]))
    c.arc(0, 0, r, 0, 2 * math.pi); c.fill()
    # spin bands
    c.save(); c.arc(0, 0, r, 0, 2 * math.pi); c.clip()
    c.rotate(spin)
    c.set_line_width(max(2.0, r * 0.12))
    for k in (-0.45, 0.45):
        c.save(); c.translate(0, k * r); c.scale(1.0, 0.35); c.arc(0, 0, r * 1.05, 0, 2 * math.pi); c.restore()
        c.set_source_rgba(1, 1, 1, 0.13 * alpha); c.stroke()
    c.restore()
    c.set_line_width(max(1.5, r * 0.06))
    c.arc(0, 0, r * 0.93, 0.1 * math.pi, 0.6 * math.pi); c.set_source_rgba(*hsv(hue, 0.3, 1.0), 0.55 * alpha); c.stroke()
    c.save(); c.translate(-r * 0.38, -r * 0.44); c.rotate(-0.6); c.scale(r * 0.26, r * 0.15)
    c.arc(0, 0, 1, 0, 2 * math.pi); c.set_source_rgba(1, 1, 1, 0.85 * alpha); c.fill(); c.restore()
    c.restore()


def grad_text(c, s, x, y, size, top, bot, sw=12, alpha=1.0, scale=1.0):
    c.save(); c.translate(x, y); c.scale(scale, scale)
    c.select_font_face("Anton"); c.set_font_size(size)
    ext = c.text_extents(s); asc, desc = c.font_extents()[:2]
    px, py = -ext[4] / 2, (asc - desc) / 2 * 0.86
    c.move_to(px + 4, py + 8); c.text_path(s); c.set_source_rgba(0, 0, 0, 0.45 * alpha)
    c.set_line_width(sw); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke_preserve(); c.fill()
    c.move_to(px, py); c.text_path(s)
    c.set_source_rgba(0, 0, 0, alpha); c.set_line_width(sw); c.stroke_preserve()
    g = cairo.LinearGradient(0, py - size * 0.75, 0, py)
    g.add_color_stop_rgba(0, *top, alpha); g.add_color_stop_rgba(1, *bot, alpha)
    c.set_source(g); c.fill()
    c.restore()


def fit_meter(c, frac, t, alpha=1.0):
    x0, y0, w, h = 140, 1588, 800, 34
    col = (0.3, 0.95, 0.45) if frac < 0.7 else ((1.0, 0.85, 0.15) if frac < 0.9 else (1.0, 0.22, 0.22))
    pulse = 0.5 + 0.5 * math.sin(t * 14) if frac >= 0.9 else 0.0
    if frac >= 0.9:
        text(c, "ALMOST TOO BIG!", x0, y0 - 46, 40, font="Montserrat", bold=True, fill=(1, 0.3, 0.3), align="left", alpha=alpha * (0.6 + 0.4 * pulse))
    else:
        text(c, "BALL SIZE", x0, y0 - 46, 40, font="Montserrat", bold=True, fill=(0.8, 0.82, 0.95), align="left", alpha=alpha)
    lab = f"{int(round(frac * 100))}% OF THE GAP"
    text(c, lab, x0 + w, y0 - 46, 40, font="Montserrat", bold=True, fill=col, align="right", alpha=alpha)
    rrect(c, x0, y0, w, h, h / 2); c.set_source_rgba(1, 1, 1, 0.12 * alpha); c.fill()
    fw = max(h, w * min(frac, 1.0))
    rrect(c, x0, y0, fw, h, h / 2); c.set_source_rgba(*col, (0.85 + 0.15 * pulse) * alpha); c.fill()
    c.set_line_width(5); c.set_source_rgba(1, 1, 1, 0.9 * alpha)
    for xx in (x0 - 6, x0 + w + 6):
        c.move_to(xx, y0 - 10); c.line_to(xx, y0 + h + 10); c.stroke()


# ------------------------------------------------------------------ audio
def piano2(f, d=2.2, vel=1.0, seed=0):
    t = np.arange(int(d * SR)) / SR
    rs = np.random.RandomState(seed)
    sig = np.zeros_like(t)
    for h in range(1, 9):
        fh = f * h * math.sqrt(1 + 0.00035 * h * h)
        if fh > 16000:
            break
        amp = (1.0 / h ** 1.15) * (0.6 + 0.4 * vel)
        dec = 1.4 + 0.75 * h
        for det in (-0.0012, 0.0, 0.0012):
            sig += amp * np.sin(2 * np.pi * fh * (1 + det) * t + rs.uniform(0, 6.28)) * np.exp(-t * dec)
    ham = lowpass(rs.randn(len(t)), 3000) * np.exp(-t * 300) * 0.4
    sig = (sig / 3 + ham) * np.minimum(1, t / 0.0025)
    return sig * 0.28 * vel


def saw_pad(f, d, cutoff=1200):
    t = np.arange(int(d * SR)) / SR
    s = np.zeros_like(t)
    for k in (-0.006, 0.0, 0.006):
        s += 2 * ((f * (1 + k) * t) % 1.0) - 1
    return lowpass(lowpass(s / 3, cutoff), cutoff)


def reverb(L, Rr, wet=0.24, sec=2.4):
    from scipy.signal import fftconvolve
    n = int(sec * SR)
    t = np.arange(n) / SR
    out = []
    for k, x in enumerate((L, Rr)):
        ir = np.random.RandomState(40 + k).randn(n) * np.exp(-t * 2.9)
        ir = lowpass(ir, 5500)
        for dly, g in ((0.011, 0.5), (0.019, 0.35), (0.027, 0.3), (0.041, 0.22)):
            ir[int((dly + 0.002 * k) * SR)] += g * 8
        ir /= np.sqrt(np.sum(ir ** 2))
        out.append(x + wet * fftconvolve(x, ir)[:len(x)])
    return out


MEL = [("E5", None), ("D#5", None), ("E5", None), ("D#5", None), ("E5", None), ("B4", None), ("D5", None), ("C5", None),
       ("A4", "Am"), ("C4", None), ("E4", None), ("A4", None), ("B4", "E"), ("E4", None), ("G#4", None), ("B4", None),
       ("C5", "Am"), ("E4", None), ("E5", None), ("D#5", None), ("E5", None), ("D#5", None), ("E5", None), ("B4", None),
       ("D5", None), ("C5", None), ("A4", "Am"), ("C4", None), ("E4", None), ("A4", None), ("B4", "E"), ("E4", None),
       ("C5", None), ("B4", None), ("A4", "Am")]
CHORDS = {"Am": ["A2", "E3", "A3"], "E": ["E2", "E3", "G#3"], "C": ["C3", "G3", "C4"], "Dm": ["D3", "A3", "D4"]}
# 18.12.2026: MELODY=mountain -> "In der Halle des Bergkönigs" (Grieg, 1875, gemeinfrei), in a-Moll
if os.environ.get("MELODY") == "mountain":
    MEL = [("A4", "Am"), ("B4", None), ("C5", None), ("D5", None), ("E5", None), ("C5", None), ("E5", None),
           ("D#5", "E"), ("B4", None), ("D#5", None), ("D5", "Dm"), ("A#4", None), ("D5", None),
           ("A4", "Am"), ("B4", None), ("C5", None), ("D5", None), ("E5", None), ("C5", None), ("E5", None), ("A5", None),
           ("G5", "C"), ("E5", None), ("C5", None), ("E5", None), ("G5", None)]


def make_audio(total, bounce_v, v_slow0, v_esc, near_v, path):
    tr = Track(total + 1)
    for i, (v, vn, rr, slow) in enumerate(bounce_v):
        note, ch = MEL[i % len(MEL)]
        f = note_freq(note)
        vel = 0.75 + 0.25 * min(1, vn / 1500)
        if slow:
            tr.add(piano2(f / 2, 3.0, vel, i), v, 0.55, pan=0.0)
        else:
            tr.add(piano2(f, 2.2, vel, i), v, 0.5, pan=0.18 * math.sin(i * 1.7))
        if ch:
            for j, cn in enumerate(CHORDS[ch]):
                tr.add(piano2(note_freq(cn), 2.6, 0.7, 100 + i * 3 + j), v + 0.03 * j, 0.32, pan=-0.2 + 0.2 * j)
        thump = lowpass(noise(0.12, i), 900) * np.exp(-np.arange(int(0.12 * SR)) / SR * 45)
        tr.add(thump, v, 0.18 + 0.25 * rr / LIMIT)
        tr.add(highpass(noise(0.05, 500 + i), 6000) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80), v, 0.05)
    # pad rising with tension
    pad_t = np.arange(tr.n) / SR
    pad = np.zeros(tr.n)
    for nn in ("A2", "C3", "E3", "A3"):
        seg = saw_pad(note_freq(nn), tr.n / SR, 900)
        pad[:len(seg)] += seg[:tr.n] * 0.25
    env = np.clip(pad_t / v_slow0, 0, 1) ** 1.6 * 0.5
    env[pad_t >= v_esc] *= np.exp(-(pad_t[pad_t >= v_esc] - v_esc) * 4)
    tr.L += pad * env * 0.9; tr.R += pad * env * 0.9
    # heartbeat before / during slow motion
    tt = v_slow0 - 4.0
    while tt < v_esc - 0.15:
        rate = 1.6 if tt < v_slow0 else 1.0
        tr.add(heartbeat(0.5), tt, 0.55)
        tt += 1 / rate
    # riser into escape
    d = v_esc - v_slow0
    t_ = np.arange(int(d * SR)) / SR
    rise = highpass(noise(d, 77), 1500) * (t_ / d) ** 2.2 * 0.5 + np.sin(2 * np.pi * np.cumsum(200 + 900 * (t_ / d) ** 2) / SR) * (t_ / d) ** 2 * 0.12
    tr.add(rise, v_slow0, 0.8)
    for v in near_v:
        tr.add(whoosh(0.35, False, 13), v + 0.02, 0.35)
        tr.add(piano2(note_freq("A#2"), 1.2, 0.8, 900) + piano2(note_freq("E3"), 1.2, 0.8, 901), v + 0.05, 0.25)
    # escape: big A major + boom + crash + sparkles + pops
    for j, nn in enumerate(("A1", "A2", "E3", "A3", "C#4", "E4", "A4", "C#5", "E5", "A5")):
        tr.add(piano2(note_freq(nn), 4.5, 1.0, 300 + j), v_esc + 0.01 * j, 0.42)
    for nn in ("A3", "C#4", "E4", "A4"):
        seg = saw_pad(note_freq(nn), 3.5, 1800)
        e_ = np.minimum(1, np.arange(len(seg)) / SR / 0.15) * np.exp(-np.arange(len(seg)) / SR * 0.9)
        tr.add(seg * e_, v_esc, 0.14)
    tr.add(kick(1.4, 80, 30), v_esc, 1.0)
    tr.add(lowpass(noise(2.2, 5), 7000) * np.exp(-np.arange(int(2.2 * SR)) / SR * 2.2), v_esc, 0.45)
    for k, nn in enumerate(("A5", "C#6", "E6", "A6", "C#7")):
        tr.add(bell(note_freq(nn), 1.4), v_esc + 0.35 + k * 0.08, 0.16)
    for k in range(16):
        tr.add(pop(1200 + 110 * k, 450, 0.09), v_esc + 0.5 + k * 0.07, 0.1, pan=((k % 5) - 2) / 3)
    L, Rr = reverb(tr.L, tr.R)
    fade = np.ones(len(L)); n0 = int((total - 0.45) * SR)
    fade[n0:] = np.linspace(1, 0, len(fade) - n0)
    tr.L, tr.R = L * fade, Rr * fade
    tr.write(path, 0.9)


# ------------------------------------------------------------------ main render
def main(stills=None):
    te, er_, nbounce, rec, hits, sims = build_timeline()
    n_sim = len(sims)
    v_of = lambda s: float(np.searchsorted(sims, s)) / FPS
    OUT1, OUT2 = 2.9, 0.6
    nframes = n_sim + int((OUT1 + OUT2) * FPS)
    total = nframes / FPS
    v_esc = n_sim / FPS
    v_slow0 = v_of(te - 1.25)
    for h_ in hits:
        h_["v"] = v_of(h_["t"])
    near_v = [h_["v"] for h_ in hits if h_["near"]]
    last, prev = rec[-1], rec[-2]
    pv = ((last[1] - prev[1]) / B.DT, (last[2] - prev[2]) / B.DT)
    if stills is None:
        bounce_v = [(h_["v"], h_["vn"], h_["r"], h_["t"] >= te - 1.25) for h_ in hits]
        make_audio(total, bounce_v, v_slow0, v_esc, near_v, "sfx.wav")
    bg = make_bg()
    rs = np.random.RandomState(21)
    shards = [(rs.uniform(0, 2 * math.pi), rs.uniform(0.04, 0.1), rs.uniform(500, 1300), rs.uniform(-7, 7), rs.uniform(-350, 150)) for _ in range(110)]
    burst = [(rs.uniform(0, 2 * math.pi), rs.uniform(300, 1600), rs.uniform(0, 1), rs.uniform(2, 5)) for _ in range(260)]
    confetti = [(rs.uniform(-50, W + 50), rs.uniform(-700, -30), rs.uniform(-140, 140), rs.uniform(450, 900), rs.uniform(0, 1), rs.uniform(-9, 9)) for _ in range(170)]
    trail = np.zeros((H // 2, W // 2, 3), np.float32)
    sparks = []
    marks = []
    spin, spin_v = 0.0, 0.0
    prev_xy = None
    times = list(range(nframes)) if stills is None else sorted(int(round(s * FPS)) for s in stills)
    enc = None
    if stills is None:
        tmp = "ball2_video.part.mp4"
        enc = subprocess.Popen(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
                                "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", tmp],
                               stdin=subprocess.PIPE)
    hit_idx = 0
    fi_iter = range(nframes) if stills is None else range(max(times) + 1)
    for fi in fi_iter:
        vt = fi / FPS
        out_phase = fi >= n_sim
        tl = (fi - n_sim - OUT1 * FPS) / (OUT2 * FPS)
        # ---- physics state
        if not out_phase:
            st = sims[fi]
            k = min(int(round(st / B.DT)), len(rec) - 1)
            _, x, y, r, nb_, phi = rec[k]
            k0 = min(int(round(sims[fi - 1] / B.DT)), len(rec) - 1) if fi > 0 else k
            path = rec[k0:k + 1:2, 1:3] if k > k0 else rec[k:k + 1, 1:3]
        else:
            st = sims[-1]
            tt = (fi - n_sim) / FPS
            x = last[1] + pv[0] * tt; y = last[2] + pv[1] * tt + 0.5 * G * tt * tt
            r, nb_, phi = last[3], nbounce, last[5]
            path = np.array([[x - pv[0] / FPS, y - (pv[1] + G * tt) / FPS], [x, y]])
        hue = 0.55 + nb_ * 0.045
        # new hits this frame
        new_hits = [h_ for h_ in hits if (vt - 1 / FPS) < h_["v"] <= vt + 1e-9] if not out_phase else []
        for h_ in new_hits:
            col = hsv(0.55 + h_["n"] * 0.045, 0.6, 1.0)
            for j in range(18):
                a = h_["th"] + math.pi + rs.uniform(-1.1, 1.1)
                sp = rs.uniform(250, 950)
                sparks.append([h_["x"], h_["y"], math.cos(a) * sp, math.sin(a) * sp, vt, rs.uniform(0.45, 0.85), col])
            marks.append((h_["th"] - OM * h_["t"], h_["t"], hsv(0.55 + h_["n"] * 0.045, 0.7, 1.0)))
            spin_v = h_["vt"] / max(h_["r"], 10) * 0.9
        spin += spin_v / FPS
        spin_v *= 0.995
        # ---- trail buffer (world coords, half res)
        trail *= 0.952 if not out_phase else 0.93
        tc = tuple(float(v) * 255 for v in hsv(hue, 0.65, 1.0)[::-1])
        if prev_xy is not None and (not out_phase or fi < n_sim + 40):
            pts = np.vstack([prev_xy[None, :], path]) / 2.0
            thick = max(2, int(r * 0.32))
            for a_, b_ in zip(pts[:-1], pts[1:]):
                cv2.line(trail, (int(a_[0] * 16), int(a_[1] * 16)), (int(b_[0] * 16), int(b_[1] * 16)), tuple(v * 0.55 for v in tc), thick, cv2.LINE_AA, 4)
        prev_xy = np.array([x, y])
        if stills is not None and fi not in times:
            # advance particle state cheaply
            sparks = [s_ for s_ in sparks if vt - s_[4] < s_[5]]
            continue
        # ---- camera
        z = 1.0 + 0.05 * min(1.0, vt / max(v_esc, 1))
        cx0, cy0 = CX, CY
        if v_slow0 <= vt < v_esc:
            p = ease_in_out((vt - v_slow0) / (v_esc - v_slow0))
            z *= 1 + 0.32 * p
            cx0, cy0 = lerp(CX, x, 0.55 * p), lerp(CY, y, 0.55 * p)
        elif out_phase:
            tt = (fi - n_sim) / FPS
            p = 1 - ease_out(min(1, tt / 0.5))
            z *= 1 + 0.32 * p
            cx0, cy0 = lerp(CX, last[1], 0.55 * p), lerp(CY, last[2], 0.55 * p)
        shx = shy = 0.0
        for h_ in hits:
            d_ = vt - h_["v"]
            if 0 <= d_ < 0.25:
                A = (2 + 0.07 * h_["r"]) * math.exp(-d_ * 18)
                shx += A * math.sin(vt * 93 + h_["n"]); shy += A * math.cos(vt * 79 + h_["n"])
        if out_phase:
            tt = (fi - n_sim) / FPS
            A = 26 * math.exp(-tt * 6)
            shx += A * math.sin(vt * 90); shy += A * math.cos(vt * 71)
        M = (z, cx0, cy0, W / 2 + shx, CY + shy)   # screen = z*(world - c0) + (W/2, CY) + shake

        surf, c = new_frame()
        c.set_source_surface(bg, -100 + 30 * math.sin(vt * 0.11), -100 - 20 * math.sin(vt * 0.07)); c.paint()
        stars(c, vt)
        # title under the world
        slow_a = 1.0 - 0.75 * clamp01((vt - v_slow0) / 0.5)
        if tl > 0:
            slow_a = max(slow_a, ease_in_out(tl))
        pulse = 0.0
        for h_ in hits:
            if 0 <= vt - h_["v"] < 0.15:
                pulse = max(pulse, 1 - (vt - h_["v"]) / 0.15)
        text(c, "WILL IT", W / 2, 205, 118, fill=(1, 1, 1), sw=11, shadow=7, alpha=slow_a)
        grad_text(c, "ESCAPE?", W / 2, 352, 190, (1, 0.96, 0.45), (1, 0.62, 0.1), sw=13, alpha=slow_a, scale=1 + 0.03 * pulse)
        sub2 = os.environ.get("SUB2", "")
        if sub2:  # 18.12.: ab ~3,5 s Mitmach-Zeile (Retention + Kommentare)
            k2 = clamp01((vt - 3.5) / 0.3)
            text(c, "EVERY BOUNCE IT GETS BIGGER", W / 2, 482, 42, font="Montserrat", bold=True, fill=(0.8, 0.83, 0.97), alpha=0.95 * slow_a * (1 - k2))
            if k2 > 0:
                text(c, sub2, W / 2, 482, 46, font="Montserrat", bold=True, fill=(1, 0.9, 0.3), alpha=0.95 * slow_a * k2)
        else:
            text(c, "EVERY BOUNCE IT GETS BIGGER", W / 2, 482, 42, font="Montserrat", bold=True, fill=(0.8, 0.83, 0.97), alpha=0.95 * slow_a)
        # ---- world
        c.save()
        c.translate(M[3], M[4]); c.scale(z, z); c.translate(-M[1], -M[2])
        ring_col = hsv(0.58 + vt * 0.01, 0.7, 1.0)
        imp = [(h_["t"], h_["th"], min(46.0, 8 + 0.2 * h_["r"] + 0.012 * h_["vn"])) for h_ in hits if 0 <= st - h_["t"] < 0.9] if not out_phase else []
        if not out_phase:
            fl = 0.0
            for h_ in hits:
                d_ = vt - h_["v"]
                if 0 <= d_ < 0.18:
                    fl = max(fl, 1 - d_ / 0.18)
            pts = ring_points(phi, st, imp)
            draw_ring(c, pts, ring_col, 1.0, fl)
            # near-miss: gap edges flash red
            for nv in near_v:
                d_ = vt - nv
                if 0 <= d_ < 0.6:
                    for p_ in (pts[0], pts[-1]):
                        c.arc(p_[0], p_[1], 22 + 30 * d_, 0, 2 * math.pi); c.set_source_rgba(1, 0.15, 0.15, 0.9 * (1 - d_ / 0.6)); c.fill()
            # impact marks riding on the ring
            for (th0, ti, mc) in marks[-60:]:
                age = st - ti
                if age < 0 or age > 7:
                    continue
                a = th0 + OM * st
                if abs(wrap(a - phi)) < HG + 0.04:
                    continue
                c.arc(CX + math.cos(a) * (R + 9), CY + math.sin(a) * (R + 9), 5.5, 0, 2 * math.pi)
                c.set_source_rgba(*mc, 0.9 * (1 - age / 7)); c.fill()
        else:
            tt = (fi - n_sim) / FPS
            c.set_line_cap(cairo.LINE_CAP_ROUND)
            for a, ln, sp, rot, up in shards:
                rr = R + 9 + sp * tt
                fx = CX + math.cos(a) * rr; fy = CY + math.sin(a) * rr + 0.5 * 950 * tt * tt + up * tt
                al = max(0.0, 1 - tt / 1.7)
                if al <= 0:
                    continue
                c.save(); c.translate(fx, fy); c.rotate(rot * tt + a + math.pi / 2)
                c.set_line_width(15); c.set_source_rgba(*ring_col, al)
                c.move_to(-ln * R / 2, 0); c.line_to(ln * R / 2, 0); c.stroke(); c.restore()
            c.set_operator(cairo.OPERATOR_ADD)
            for a, sp, hh, sz in burst:
                rr = R + sp * tt * (1 - 0.35 * tt)
                al = max(0.0, 1 - tt / 1.3)
                if al <= 0:
                    continue
                c.arc(CX + math.cos(a) * rr, CY + math.sin(a) * rr + 300 * tt * tt, sz, 0, 2 * math.pi)
                c.set_source_rgba(*hsv(hh, 0.6, 1.0), al); c.fill()
            c.set_operator(cairo.OPERATOR_OVER)
            if tl > 0:
                draw_ring(c, ring_points(-math.pi / 2, 0, []), hsv(0.58, 0.7, 1.0), ease_in_out(tl))
        # shockwaves
        for h_ in hits:
            d_ = vt - h_["v"]
            if 0 <= d_ < 0.35:
                c.arc(h_["x"], h_["y"], 18 + 520 * d_ * (0.6 + h_["r"] / 200), 0, 2 * math.pi)
                c.set_line_width(5); c.set_source_rgba(1, 1, 1, 0.55 * (1 - d_ / 0.35)); c.stroke()
        # sparks (additive streaks)
        c.set_operator(cairo.OPERATOR_ADD); c.set_line_cap(cairo.LINE_CAP_ROUND)
        alive = []
        for s_ in sparks:
            age = vt - s_[4]
            if age >= s_[5]:
                continue
            px_ = s_[0] + s_[2] * age; py_ = s_[1] + s_[3] * age + 450 * age * age
            vx_, vy_ = s_[2], s_[3] + 900 * age
            c.move_to(px_, py_); c.line_to(px_ - vx_ * 0.022, py_ - vy_ * 0.022)
            c.set_line_width(3.2); c.set_source_rgba(*s_[6], 1 - age / s_[5]); c.stroke()
            alive.append(s_)
        sparks = alive
        c.set_operator(cairo.OPERATOR_OVER)
        # ball (squash & stretch)
        sq, sq_ang = 0.0, 0.0
        for h_ in hits:
            d_ = vt - h_["v"]
            if 0 <= d_ < 0.12:
                sq = max(sq, 0.2 * math.exp(-d_ * 30)); sq_ang = h_["th"]
        if -300 < y < H + 300 and not (tl > 0.3):
            draw_ball(c, x, y, r, hue, spin, sq, sq_ang, 1.0 if tl <= 0 else max(0.0, 1 - tl * 3))
        if tl > 0:
            draw_ball(c, CX, CY - 60, B.R0, 0.55, 0.0, 0, 0, ease_in_out(tl))
        c.restore()
        # vignette
        c.set_source(rgrad(c, W / 2, H * 0.52, 420, 1250, [(0, (0, 0, 0, 0)), (1, (0, 0, 0, 0.7))])); c.paint()
        # near-miss popup
        for nv in near_v:
            d_ = vt - nv
            if 0 <= d_ < 0.9:
                q = back_out(clamp01(d_ / 0.2)); a = 1 - clamp01((d_ - 0.6) / 0.3)
                c.save(); c.translate(W / 2, 640); c.scale(max(q, 0.01), max(q, 0.01)); c.rotate(-0.06)
                text(c, "SO CLOSE!", 0, 0, 112, fill=(1, 0.25, 0.25), stroke=(1, 1, 1), sw=10, alpha=a, shadow=8)
                c.restore()
        # HUD
        hud_a = 1.0 if not out_phase else max(0.0, 1 - (fi - n_sim) / FPS / 0.3)
        if tl > 0:
            hud_a = ease_in_out(tl)
        frac = (2 * r) / GAPW if not (tl > 0) else (2 * B.R0) / GAPW
        if hud_a > 0.01:
            if os.environ.get("HUD_PANEL", "1") == "1" and vt >= v_slow0:  # 18.12.: Ring ragt im Zoom in die Anzeige -> dunkle Platte dahinter
                pp = clamp01((vt - v_slow0) / 0.4) * hud_a
                rrect(c, 110, 1490, 860, 150, 28); c.set_source_rgba(0.02, 0.01, 0.06, 0.78 * pp); c.fill()
            fit_meter(c, frac, vt, hud_a)
            cnt = int(nb_) if not (tl > 0) else 0
            text(c, "BOUNCES", W / 2, 1712, 38, font="Montserrat", bold=True, fill=(0.75, 0.78, 0.92), alpha=hud_a)
            text(c, str(cnt), W / 2, 1800, 104 * (1 + 0.2 * pulse), fill=(1, 1, 1), sw=9, alpha=hud_a)
        # escape celebration
        if out_phase and tl <= 0.7:
            tt = (fi - n_sim) / FPS
            fl = max(0.0, 1 - tt / 0.3)
            if fl > 0:
                c.set_source_rgba(1, 1, 1, 0.75 * fl ** 1.5); c.paint()
            a = 1.0 if tl <= 0 else max(0.0, 1 - tl / 0.7)
            sc = back_out(min(1, tt / 0.4))
            grad_text(c, "IT ESCAPED!", W / 2, 960, 196, (1, 0.97, 0.5), (1, 0.55, 0.1), sw=15, alpha=a, scale=max(sc, 0.01))
            if tt > 0.4:
                text(c, f"{nbounce} BOUNCES \u00b7 {int(round(2 * er_ / GAPW * 100))}% OF THE GAP", W / 2, 1120, 54, font="Montserrat", bold=True,
                     fill=(1, 1, 1), alpha=a * min(1, (tt - 0.4) / 0.25))
            for (cx_, cy_, vx_, vy_, h0, rot) in confetti:
                px_ = cx_ + vx_ * tt; py_ = cy_ + vy_ * tt
                if py_ > H + 30:
                    continue
                c.save(); c.translate(px_, py_); c.rotate(rot * tt)
                c.rectangle(-10, -5, 20, 10); c.set_source_rgba(*hsv(h0, 0.8, 1.0), a); c.fill(); c.restore()
        # ---- post: trail (camera-warped) + bloom
        surf.flush()
        arr = np.ndarray((H, W, 4), np.uint8, buffer=surf.get_data())
        bgr = cv2.cvtColor(arr, cv2.COLOR_BGRA2BGR)
        Mt = np.float32([[z, 0, (M[3] - z * M[1]) / 2], [0, z, (M[4] - z * M[2]) / 2]])
        tw = cv2.warpAffine(np.clip(trail, 0, 255).astype(np.uint8), Mt, (W // 2, H // 2), flags=cv2.INTER_LINEAR)
        tw = cv2.resize(tw, (W, H), interpolation=cv2.INTER_LINEAR)
        bgr = cv2.add(bgr, tw)
        small = cv2.resize(bgr, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
        small = cv2.subtract(small, (55, 55, 55, 0))
        b1 = cv2.GaussianBlur(small, (0, 0), 5)
        b2 = cv2.GaussianBlur(cv2.resize(small, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 6)
        bloom = cv2.add(b1, cv2.resize(b2, (W // 4, H // 4), interpolation=cv2.INTER_LINEAR))
        bloom = cv2.resize(bloom, (W, H), interpolation=cv2.INTER_LINEAR)
        bgr = cv2.addWeighted(bgr, 1.0, bloom, 0.95, 0)
        if out_phase and (fi - n_sim) / FPS < 0.25:
            kk = int(14 * (1 - (fi - n_sim) / FPS / 0.25)) + 1
            bgr[:, kk:, 2] = bgr[:, :-kk, 2].copy(); bgr[:, :-kk, 0] = bgr[:, kk:, 0].copy()
        if enc is not None:
            enc.stdin.write(bgr.tobytes())
        else:
            cv2.imwrite(f"still_{vt:05.2f}.jpg", bgr, [cv2.IMWRITE_JPEG_QUALITY, 90])
    if enc is not None:
        enc.stdin.close()
        if enc.wait() != 0:
            raise RuntimeError("ffmpeg failed")
        os.replace("ball2_video.part.mp4", "ball2_video.mp4")
        json.dump({"total": total, "escape_v": v_esc, "slow_v": v_slow0, "near_v": near_v, "bounces": nbounce, "fit": 2 * er_ / GAPW,
                   "hits_v": [h_["v"] for h_ in hits]}, open("info.json", "w"))
        print("frames", nframes, "total", round(total, 2), "escape", round(v_esc, 2), "slow from", round(v_slow0, 2), "near", [round(v, 2) for v in near_v])


def search(a=0, b=20000):
    """Seeds mit spätem, knappem Ausbruch + Beinahe-Treffern (gut für Spannung)."""
    best = []
    for s0 in range(a, b, 1500):
        seeds = np.arange(s0, min(s0 + 1500, b))
        et, er, nb, _, _ = B.simulate(seeds)
        for i, sd in enumerate(seeds):
            if np.isfinite(et[i]) and et[i] > 19.0 and er[i] / LIMIT > 0.9:
                best.append((round(float(et[i]), 2), round(float(er[i] / LIMIT), 3), int(sd)))
    best.sort(key=lambda x: -(x[0] / 25 + x[1]))
    for x in best[:15]:
        print(x)


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "search":
        search(*(int(v) for v in sys.argv[2:4]))
    elif len(sys.argv) > 1 and sys.argv[1] == "stills":
        main([float(x) for x in sys.argv[2:]])
    else:
        main()
