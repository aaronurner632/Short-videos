# "1 ball vs 10,000 rings" (Aaron 17.12.2026: "mehrere Ringe im 10000 Bereich").
# Balls bounce inside the innermost of 10,000 rotating neon rings. Slip through a gap -> ring shatters + 2 new balls.
# Counter RINGS LEFT 10,000 -> 0, milestone popups, finale explosion, seamless loop back to frame 0.
# Music: breaks play Für Elise (Beethoven, public domain, own piano synth) + shatter crackle + riser.
import sys, os, math, json, subprocess
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import rings_sim as RS
from ball2 import hsv, grad_text, piano2, saw_pad, reverb, MEL, CHORDS, make_bg, stars

SEED = int(os.environ.get("SEED", "12"))
RS.HG = 0.45; RS.NMAX = 1500; RS.TAU = 0.02; RS.S = 12.0
RS.speed = lambda n: 850.0 + 350.0 * min(1.0, n / 800.0)
CX, CY, R0, S, HG = RS.CX, RS.CY, RS.R0, RS.S, RS.HG
FIN, LOOP = 2.9, 0.6
MILES = [(100, "100!"), (1000, "1,000!"), (5000, "5,000!"), (9000, "9,000!")]


def fmt(n):
    return f"{n:,}"


def build():
    sim = RS.simulate(SEED, tmax=60)
    return sim


def ball_cols(n):
    i = np.arange(n)
    return [hsv((k * 0.618) % 1.0, 0.7, 1.0) for k in i]


# ------------------------------------------------------------------ audio
def make_audio(total, t_done, breaks, frames, path):
    tr = Track(total + 1)
    # melody: every break plays the next note, but at most 13 notes/s (then the melody runs on its own at 13/s)
    last = -1.0; i = 0
    times = [b[0] for b in breaks]
    nb = 0
    t = 0.0
    bi = 0
    while bi < len(times):
        tb = times[bi]
        if tb - last >= 1 / 13:
            note, ch = MEL[i % len(MEL)]
            f = note_freq(note) * (2 if (i // len(MEL)) % 2 == 1 else 1)
            tr.add(piano2(f, 1.6, 0.9, i), tb, 0.42, pan=0.2 * math.sin(i * 1.7))
            if ch and tb - (last if last > 0 else -9) > 0.05:
                for j, cn in enumerate(CHORDS[ch]):
                    tr.add(piano2(note_freq(cn), 2.0, 0.6, 100 + i * 3 + j), tb + 0.02 * j, 0.22, pan=-0.2 + 0.2 * j)
            last = tb; i += 1
        bi += 1
    # shatter crackle: per frame, tick loudness ~ log(breaks in frame)
    prev = 0
    for f, fr in enumerate(frames):
        k = fr[0] - prev; prev = fr[0]
        if k <= 0:
            continue
        g = min(0.32, 0.09 + 0.05 * math.log1p(k))
        tick = highpass(noise(0.05, 300 + f), 3500 + 1500 * ((f * 7) % 3)) * np.exp(-np.arange(int(0.05 * SR)) / SR * 90)
        tr.add(tick, f / FPS, g, pan=((f % 7) - 3) / 6)
        if k <= 3:
            tr.add(bell(note_freq("E6") * (1 + 0.06 * (f % 5)), 0.5), f / FPS, 0.06)
    # riser pad with progress
    n = int(t_done * SR)
    tt = np.arange(n) / SR
    prog = np.interp(tt, [fr_i / FPS for fr_i in range(len(frames))], [fr[0] / RS.NRINGS for fr in frames])
    for base in ("A2", "E3", "A3"):
        f0 = note_freq(base)
        ph = 2 * np.pi * np.cumsum(f0 * (1 + 1.0 * prog ** 1.5)) / SR
        sig = (2 * ((ph / (2 * np.pi)) % 1.0) - 1)
        sig = lowpass(lowpass(sig, 700 + 2500 * prog.mean()), 900)
        env = (0.05 + 0.4 * prog ** 1.2)
        tr.L[:n] += sig * env * 0.18; tr.R[:n] += sig * env * 0.18
    rise_d = 2.2
    t_ = np.arange(int(rise_d * SR)) / SR
    rise = highpass(noise(rise_d, 77), 1500) * (t_ / rise_d) ** 2.2 * 0.5
    tr.add(rise, t_done - rise_d, 0.6)
    for (m, _) in MILES:
        tm = next((b[0] for b in breaks if b[1] + 1 >= m), None)
        if tm is not None:
            for k_, nn in enumerate(("E5", "A5", "C#6")):
                tr.add(bell(note_freq(nn), 1.0), tm + 0.05 * k_, 0.16)
            tr.add(kick(0.5, 120, 45), tm, 0.5)
    # finale
    v = t_done
    for j, nn in enumerate(("A1", "A2", "E3", "A3", "C#4", "E4", "A4", "C#5", "E5", "A5")):
        tr.add(piano2(note_freq(nn), 4.5, 1.0, 300 + j), v + 0.01 * j, 0.42)
    for nn in ("A3", "C#4", "E4", "A4"):
        seg = saw_pad(note_freq(nn), 3.0, 1800)
        e_ = np.minimum(1, np.arange(len(seg)) / SR / 0.15) * np.exp(-np.arange(len(seg)) / SR * 0.9)
        tr.add(seg * e_, v, 0.14)
    tr.add(kick(1.4, 80, 30), v, 1.0)
    tr.add(lowpass(noise(2.2, 5), 7000) * np.exp(-np.arange(int(2.2 * SR)) / SR * 2.2), v, 0.45)
    for k, nn in enumerate(("A5", "C#6", "E6", "A6", "C#7")):
        tr.add(bell(note_freq(nn), 1.4), v + 0.35 + k * 0.08, 0.16)
    for k in range(16):
        tr.add(pop(1200 + 110 * k, 450, 0.09), v + 0.5 + k * 0.07, 0.1, pan=((k % 5) - 2) / 3)
    L, Rr = reverb(tr.L, tr.R, wet=0.2)
    fade = np.ones(len(L)); n0 = int((total - 0.5) * SR)
    fade[n0:] = np.linspace(1, 0, len(fade) - n0)
    tr.L, tr.R = L * fade, Rr * fade
    tr.write(path, 0.9)


# ------------------------------------------------------------------ render
def main(stills=None):
    sim = build()
    frames, breaks, ph, om = sim["frames"], sim["breaks"], sim["ph"], sim["om"]
    n_main = len(frames)
    t_done = n_main / FPS
    nframes = n_main + int((FIN + LOOP) * FPS)
    total = nframes / FPS
    print("main", round(t_done, 2), "total", round(total, 2))
    if stills is None:
        make_audio(total, t_done, breaks, frames, "rings_sfx.wav")
    bg = make_bg()
    rs = np.random.RandomState(5)
    COLS = ball_cols(RS.NMAX)
    COLS_BGR = [tuple(int(v * 255) for v in c[::-1]) for c in COLS]
    # break events per frame
    bpf = [[] for _ in range(n_main + 1)]
    for b in breaks:
        bpf[min(n_main, int(b[0] * FPS))].append(b)
    mile_v = []
    for m, lab in MILES:
        tm = next((b[0] for b in breaks if b[1] + 1 >= m), None)
        if tm is not None:
            mile_v.append((tm, lab))
    shards = []
    trail = np.zeros((H // 2, W // 2, 3), np.float32)
    burst = [(rs.uniform(0, 2 * math.pi), rs.uniform(300, 1700), rs.uniform(0, 1), rs.uniform(2, 6)) for _ in range(320)]
    confetti = [(rs.uniform(-50, W + 50), rs.uniform(-700, -30), rs.uniform(-140, 140), rs.uniform(450, 900), rs.uniform(0, 1), rs.uniform(-9, 9)) for _ in range(170)]
    times = None if stills is None else sorted(int(round(s * FPS)) for s in stills)
    enc = None
    if stills is None:
        enc = subprocess.Popen(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}",
                                "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p",
                                "rings_video.part.mp4"], stdin=subprocess.PIPE)
    start_img = None
    last_fr = frames[-1]
    fpx0, fpy0 = last_fr[2], last_fr[3]
    ang_out = np.arctan2(fpy0 - CY, fpx0 - CX) + rs.uniform(-0.3, 0.3, len(fpx0))
    sp_out = rs.uniform(900, 2600, len(fpx0))
    upto = nframes if stills is None else max(times) + 1

    def render(fi, draw=True):
        nonlocal shards
        vt = fi / FPS
        fin = fi >= n_main
        tt = (fi - n_main) / FPS
        if not fin:
            broken, bdisp, px, py = frames[fi]
            t = (fi + 1) / FPS
        else:
            broken, bdisp = RS.NRINGS, float(RS.NRINGS)
            t = t_done
            px = fpx0 + np.cos(ang_out) * sp_out * tt
            py = fpy0 + np.sin(ang_out) * sp_out * tt + 600 * tt * tt
        n = len(px)
        r = RS.ball_r(n)
        # new shards
        if not fin:
            for b in bpf[fi]:
                if len(shards) > 650:
                    break
                k = b[1]
                Rk = R0 + S * (k - bdisp) + S
                col = hsv(k * 0.0137, 0.7, 1.0)
                for _ in range(5 if len(bpf[fi]) < 20 else 2):
                    a = rs.uniform(0, 2 * math.pi)
                    shards.append([a, Rk, rs.uniform(250, 900), vt, rs.uniform(0.3, 0.55), col, rs.uniform(0.08, 0.2)])
        if not draw:
            shards = [s_ for s_ in shards if 0 <= vt - s_[3] < s_[4]]
            return None, px, py, r, n
        # shake on breaks
        nbf = len(bpf[fi]) if not fin else 0
        shake = min(9.0, 2.5 + 2 * math.log1p(nbf)) if nbf else 0.0
        if fin:
            shake = 28 * math.exp(-tt * 5)
        shx, shy = shake * math.sin(vt * 93), shake * math.cos(vt * 79)
        surf, c = new_frame()
        c.set_source_surface(bg, -100 + 30 * math.sin(vt * 0.11), -100 - 20 * math.sin(vt * 0.07)); c.paint()
        stars(c, vt)
        c.save(); c.translate(shx, shy)
        # rings
        c.set_line_cap(cairo.LINE_CAP_ROUND)
        if not fin:
            k = broken
            while k < RS.NRINGS:
                Rk = R0 + S * (k - bdisp)
                if Rk > 1150:
                    break
                gap = ph[k] + om[k] * t
                col = hsv(k * 0.0137, 0.75, 1.0)
                inner = (k == broken)
                fade = 1.0 - 0.55 * clamp01((Rk - 420) / 700)
                c.set_line_width(9 if inner else 5)
                c.arc(CX, CY, Rk, gap + HG, gap - HG + 2 * math.pi)
                c.set_source_rgba(*col, fade); c.stroke()
                if inner:
                    c.set_line_width(3); c.arc(CX, CY, Rk, gap + HG, gap - HG + 2 * math.pi)
                    c.set_source_rgba(1, 1, 1, 0.75); c.stroke()
                    for a in (gap + HG, gap - HG):
                        c.arc(CX + math.cos(a) * Rk, CY + math.sin(a) * Rk, 7, 0, 2 * math.pi); c.set_source_rgb(1, 1, 1); c.fill()
                k += 1
        # shards
        c.set_operator(cairo.OPERATOR_ADD)
        alive = []
        for s_ in shards:
            age = vt - s_[3]
            if age >= s_[4] or age < 0:
                continue
            rr = s_[1] + s_[2] * age
            a0 = s_[0] + 0.6 * age
            c.set_line_width(5); c.arc(CX, CY, rr, a0, a0 + s_[6])
            c.set_source_rgba(*s_[5], 1 - age / s_[4]); c.stroke()
            alive.append(s_)
        shards = alive
        # finale burst
        if fin:
            for a, sp, hh, sz in burst:
                rr = R0 + sp * tt * (1 - 0.3 * tt)
                al = max(0.0, 1 - tt / 1.4)
                if al > 0:
                    c.arc(CX + math.cos(a) * rr, CY + math.sin(a) * rr + 300 * tt * tt, sz, 0, 2 * math.pi)
                    c.set_source_rgba(*hsv(hh, 0.6, 1.0), al); c.fill()
            for k_ in range(3):
                d_ = tt - 0.12 * k_
                if 0 <= d_ < 0.7:
                    c.arc(CX, CY, R0 + 1500 * d_, 0, 2 * math.pi); c.set_line_width(10 - 3 * k_)
                    c.set_source_rgba(1, 1, 1, 0.7 * (1 - d_ / 0.7)); c.stroke()
        c.set_operator(cairo.OPERATOR_OVER)
        # balls
        ba = 1.0 if not fin else max(0.0, 1 - tt / 1.2)
        if ba > 0:
            for i in range(n):
                x, y = float(px[i]), float(py[i])
                if -30 < x < W + 30 and -30 < y < H + 30:
                    c.arc(x, y, r, 0, 2 * math.pi); c.set_source_rgba(*COLS[i], ba); c.fill()
            if r >= 9:
                c.set_source_rgba(1, 1, 1, 0.6 * ba)
                for i in range(n):
                    c.arc(float(px[i]) - r * 0.35, float(py[i]) - r * 0.35, r * 0.28, 0, 2 * math.pi); c.fill()
        c.restore()
        # top / bottom darkening for text
        c.set_source(vgrad(c, 0, 0, 0, 600, [(0, (0, 0, 0, 0.82)), (0.7, (0, 0, 0, 0.45)), (1, (0, 0, 0, 0))])); c.rectangle(0, 0, W, 600); c.fill()
        c.set_source(vgrad(c, 0, 1380, 0, H, [(0, (0, 0, 0, 0)), (0.35, (0, 0, 0, 0.6)), (1, (0, 0, 0, 0.85))])); c.rectangle(0, 1380, W, H - 1380); c.fill()
        c.set_source(rgrad(c, W / 2, CY, 520, 1250, [(0, (0, 0, 0, 0)), (1, (0, 0, 0, 0.55))])); c.paint()
        # title
        pulse = min(1.0, nbf / 3) if nbf else 0.0
        ta = 1.0 if not fin else max(0.0, 1 - tt / 0.25)
        text(c, "1 BALL VS", W / 2, 215, 112, fill=(1, 1, 1), sw=11, shadow=7, alpha=ta)
        grad_text(c, "10,000 RINGS", W / 2, 355, 158, (1, 0.96, 0.45), (1, 0.55, 0.1), sw=13, alpha=ta, scale=1 + 0.02 * pulse)
        text(c, "EVERY ESCAPE = 2 NEW BALLS", W / 2, 470, 40, font="Montserrat", bold=True, fill=(0.82, 0.85, 0.98), alpha=0.95 * ta)
        # counters
        left = RS.NRINGS - broken
        ca = 1.0 if not fin else max(0.0, 1 - tt / 0.3)
        if ca > 0.01:
            urgent = left <= 1000
            text(c, "RINGS LEFT", W / 2, 1500, 40, font="Montserrat", bold=True, fill=(0.78, 0.8, 0.95), alpha=ca)
            colc = (1, 1, 1) if not urgent else (1, 0.35 + 0.3 * (0.5 + 0.5 * math.sin(vt * 16)), 0.3)
            text(c, fmt(left), W / 2, 1590, 128 * (1 + 0.06 * pulse), fill=colc, sw=10, alpha=ca)
            text(c, f"BALLS: {fmt(n)}", W / 2, 1688, 40, font="Montserrat", bold=True, fill=(0.6, 0.95, 1.0), alpha=ca)
        # milestones
        for (tm, lab) in mile_v:
            d_ = vt - tm
            if 0 <= d_ < 0.85:
                q = back_out(clamp01(d_ / 0.2)); a = 1 - clamp01((d_ - 0.6) / 0.25)
                c.save(); c.translate(W / 2, 700); c.scale(max(q, 0.01), max(q, 0.01)); c.rotate(-0.05)
                grad_text(c, lab, 0, 0, 150, (1, 1, 1), (0.6, 0.95, 1.0), sw=13, alpha=a)
                c.restore()
        # finale text
        if fin:
            fl = max(0.0, 1 - tt / 0.3)
            if fl > 0:
                c.set_source_rgba(1, 1, 1, 0.8 * fl ** 1.5); c.paint()
            sc = back_out(min(1, tt / 0.4))
            a = 1.0
            grad_text(c, "ALL 10,000", W / 2, 860, 170, (1, 0.97, 0.5), (1, 0.55, 0.1), sw=14, alpha=a, scale=max(sc, 0.01))
            grad_text(c, "DESTROYED!", W / 2, 1040, 170, (1, 0.97, 0.5), (1, 0.55, 0.1), sw=14, alpha=a, scale=max(sc, 0.01))
            if tt > 0.4:
                text(c, f"{fmt(n)} BALLS \u00b7 {t_done:.0f} SECONDS", W / 2, 1190, 52, font="Montserrat", bold=True, fill=(1, 1, 1),
                     alpha=a * min(1, (tt - 0.4) / 0.25))
            for (cx_, cy_, vx_, vy_, h0, rot) in confetti:
                x_ = cx_ + vx_ * tt; y_ = cy_ + vy_ * tt
                if y_ > H + 30:
                    continue
                c.save(); c.translate(x_, y_); c.rotate(rot * tt)
                c.rectangle(-10, -5, 20, 10); c.set_source_rgba(*hsv(h0, 0.8, 1.0), a); c.fill(); c.restore()
        surf.flush()
        arr = np.ndarray((H, W, 4), np.uint8, buffer=surf.get_data())
        bgr = cv2.cvtColor(arr, cv2.COLOR_BGRA2BGR)
        return bgr, px, py, r, n

    for fi in range(upto):
        bgr, px, py, r, n = render(fi, times is None or fi in times or fi == 0)
        vt = fi / FPS
        # trails (half res)
        if times is not None and not any(0 <= tf - fi < 12 for tf in times):
            continue
        trail *= 0.72
        if fi < n_main + int(1.2 * FPS):
            hr = max(1, int(r * 0.45))
            tg = 0.5 * min(1.0, (40.0 / max(n, 1)) ** 0.5)
            for i in range(n):
                x, y = int(px[i] / 2), int(py[i] / 2)
                if 0 <= x < W // 2 and 0 <= y < H // 2:
                    cv2.circle(trail, (x, y), hr, tuple(v * tg for v in COLS_BGR[i]), -1)
        if times is not None and fi not in times:
            continue
        bgr = cv2.add(bgr, cv2.resize(np.clip(trail, 0, 255).astype(np.uint8), (W, H), interpolation=cv2.INTER_LINEAR))
        small = cv2.resize(bgr, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
        small = cv2.subtract(small, (60, 60, 60, 0))
        b1 = cv2.GaussianBlur(small, (0, 0), 5)
        b2 = cv2.GaussianBlur(cv2.resize(small, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 6)
        bloom = cv2.resize(cv2.add(b1, cv2.resize(b2, (W // 4, H // 4))), (W, H), interpolation=cv2.INTER_LINEAR)
        bgr = cv2.addWeighted(bgr, 1.0, bloom, 0.85 - 0.4 * min(1.0, n / 1000.0), 0)
        if fi == 0:
            start_img = bgr.copy()
        if fi >= nframes - LOOP * FPS and start_img is not None:
            p = ease_in_out((fi - (nframes - LOOP * FPS)) / (LOOP * FPS))
            bgr = cv2.addWeighted(bgr, 1 - p, start_img, p, 0)
        if enc is not None:
            enc.stdin.write(bgr.tobytes())
        else:
            cv2.imwrite(f"rstill_{vt:05.2f}.jpg", bgr, [cv2.IMWRITE_JPEG_QUALITY, 90])
    if enc is not None:
        enc.stdin.close()
        if enc.wait() != 0:
            raise RuntimeError("ffmpeg failed")
        os.replace("rings_video.part.mp4", "rings_video.mp4")
        json.dump({"total": total, "done": t_done, "seed": SEED, "miles": mile_v}, open("rings_info.json", "w"))


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "stills":
        main([float(x) for x in sys.argv[2:]])
    else:
        main()
