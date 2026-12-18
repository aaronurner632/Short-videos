# "Will the ball escape?" - growing ball in a rotating ring with a gap. Every bounce = next note of Für Elise
# (Beethoven, public domain melody; our own synth rendition). 1080x1920, 60 fps.
import sys, os, math, json, colorsys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

CX, CY, R = 540.0, 1060.0, 400.0
HALF_GAP = 0.32          # rad
OMEGA = 0.85             # gap rotation rad/s
G = 1500.0
V0 = 1350.0
R0, GROW = 24.0, float(os.environ.get("GROW", "2.0"))  # 18.12.: GROW=1.6 für längere Videos (~30 s)
DT = 1 / 600


def simulate(seeds, tmax=42.0, record=False):
    n = len(seeds)
    rng = [np.random.RandomState(int(s)) for s in seeds]
    ang = np.array([r.uniform(0, 2 * np.pi) for r in rng])
    pert = np.array([r.uniform(-0.16, 0.16, 400) for r in rng])
    px = np.full(n, CX); py = np.full(n, CY - 60.0)
    vx = V0 * np.cos(ang); vy = V0 * np.sin(ang)
    E0 = 0.5 * V0 ** 2 - G * py
    r = np.full(n, R0); nb = np.zeros(n, int)
    esc_t = np.full(n, np.inf); esc_r = np.zeros(n); active = np.ones(n, bool)
    phi0 = -np.pi / 2  # gap starts at the top
    rec, events = [], []
    steps = int(tmax / DT)
    for k in range(steps):
        t = k * DT
        vy = vy + G * DT * active
        px = px + vx * DT; py = py + vy * DT
        dx = px - CX; dy = py - CY
        d = np.hypot(dx, dy)
        hit = active & (d + r >= R) & ~np.isfinite(esc_t)
        if hit.any():
            th = np.arctan2(dy, dx)
            phi = phi0 + OMEGA * t
            rel = (th - phi + np.pi) % (2 * np.pi) - np.pi
            alpha = np.arcsin(np.minimum(1, r / R))
            passing = hit & (np.abs(rel) + alpha <= HALF_GAP)
            esc_t[passing] = t; esc_r[passing] = r[passing]
            bounce = hit & ~passing
            if bounce.any():
                nx = dx / d; ny = dy / d
                vn = vx * nx + vy * ny
                b = bounce & (vn > 0)
                vx = np.where(b, vx - 2 * vn * nx, vx); vy = np.where(b, vy - 2 * vn * ny, vy)
                p = pert[np.arange(n), np.minimum(nb, 399)]
                c, s = np.cos(p), np.sin(p)
                vx2 = np.where(b, vx * c - vy * s, vx); vy2 = np.where(b, vx * s + vy * c, vy)
                vx, vy = vx2, vy2
                # push inside
                px = np.where(bounce, CX + nx * (R - r - 0.5), px); py = np.where(bounce, CY + ny * (R - r - 0.5), py)
                # keep total energy constant (no drift)
                sp = np.sqrt(np.maximum(2 * (E0 + G * py), 200.0 ** 2))
                cur = np.hypot(vx, vy) + 1e-9
                vx = np.where(b, vx / cur * sp, vx); vy = np.where(b, vy / cur * sp, vy)
                if record:
                    for i in np.where(b)[0]:
                        events.append({"t": t, "x": float(CX + nx[i] * R), "y": float(CY + ny[i] * R), "n": int(nb[i]) + 1})
                nb = nb + b
                r = r + GROW * b
        if record:
            rec.append((t, float(px[0]), float(py[0]), float(r[0]), int(nb[0]), float(phi0 + OMEGA * t)))
            if np.isfinite(esc_t[0]) and t > esc_t[0] + 1.2:
                break
        elif k % 600 == 0 and np.all(np.isfinite(esc_t) | (r > R * math.sin(HALF_GAP) + 1)):
            break
    return esc_t, esc_r, nb, rec, events


if __name__ == "__main__" and sys.argv[1] == "search":
    seeds = np.arange(int(sys.argv[2]), int(sys.argv[3]))
    et, er, nb, _, _ = simulate(seeds)
    lim = R * math.sin(HALF_GAP)
    ok = [(float(et[i]), int(nb[i]), float(er[i]), int(s)) for i, s in enumerate(seeds) if 27 <= et[i] <= 33]
    ok.sort(key=lambda x: -x[2])
    print("limit r", round(lim, 1), "escaped:", int(np.isfinite(et).sum()), "/", len(seeds))
    for o in ok[:12]:
        print(o)


# ------------------------------------------------------------------ render
def hsv(h, s=0.85, v=1.0):
    return colorsys.hsv_to_rgb(h % 1.0, s, v)


def make_bg():
    s, c = new_frame()
    c.set_source(rgrad(c, CX, CY, 50, 1300, [(0, hexc("#1a1440")), (0.55, hexc("#0b0b1e")), (1, hexc("#04040a"))]))
    c.paint()
    rs = np.random.RandomState(11)
    for _ in range(140):
        x, y, a = rs.uniform(0, W), rs.uniform(0, H), rs.uniform(0.08, 0.35)
        c.arc(x, y, rs.uniform(1, 2.6), 0, 2 * math.pi)
        c.set_source_rgba(1, 1, 1, a); c.fill()
    return s


def draw_ring(c, phi, hue, alpha=1.0, flash=0.0, scale=1.0):
    a0, a1 = phi + HALF_GAP, phi - HALF_GAP + 2 * math.pi
    col = hsv(hue, 0.75, 1.0)
    for w, a in ((64, 0.06), (40, 0.12), (26, 0.25)):
        c.set_line_width(w * scale); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.arc(CX, CY, R + 9, a0, a1); c.set_source_rgba(*col, a * alpha * (1 + flash)); c.stroke()
    c.set_line_width(18 * scale)
    c.arc(CX, CY, R + 9, a0, a1)
    w = lerp(0, 0.85, flash)
    c.set_source_rgba(lerp(col[0], 1, w), lerp(col[1], 1, w), lerp(col[2], 1, w), alpha); c.stroke()


def draw_ball(c, x, y, r, hue, alpha=1.0):
    col = hsv(hue, 0.8, 1.0)
    c.set_source(rgrad(c, x, y, r * 0.6, r * 2.2, [(0, col + (0.35 * alpha,)), (1, col + (0.0,))]))
    c.arc(x, y, r * 2.2, 0, 2 * math.pi); c.fill()
    c.set_source(rgrad(c, x - r * 0.35, y - r * 0.4, r * 0.05, r * 1.15,
                       [(0, (1, 1, 1, alpha)), (0.35, hsv(hue, 0.45, 1.0) + (alpha,)), (1, hsv(hue, 0.95, 0.75) + (alpha,))]))
    c.arc(x, y, r, 0, 2 * math.pi); c.fill()


def render(seed=4314, out="ball_video.mp4"):
    et, er, nb, rec, events = simulate([seed], tmax=40, record=True)
    te = float(et[0]); n_esc = int(nb[0])
    rec = np.array(rec)              # t, x, y, r, nb, phi
    # time warp: slow motion around the escape
    def rate(s):
        if te - 0.45 <= s <= te + 0.5:
            return 0.32
        if te - 0.9 <= s < te - 0.45:
            return lerp(1.0, 0.32, (s - (te - 0.9)) / 0.45)
        return 1.0
    sims = []; s = 0.0
    s_end = min(rec[-1, 0], te + 0.75)
    while s <= s_end:
        sims.append(s); s += rate(s) / FPS
    n_sim = len(sims)
    sim_arr = np.array(sims)
    def v_of_s(t):   # video time of a sim time
        return float(np.searchsorted(sim_arr, t)) / FPS
    OUT1, OUT2 = 2.7, 0.55
    nframes = n_sim + int((OUT1 + OUT2) * FPS)
    total = nframes / FPS
    vesc = n_sim / FPS
    # last sim state for extrapolation
    lx, ly, lr = rec[-1, 1], rec[-1, 2], rec[-1, 3]
    pvx = (rec[-1, 1] - rec[-2, 1]) / DT; pvy = (rec[-1, 2] - rec[-2, 2]) / DT
    ev_v = [dict(e, v=v_of_s(e["t"])) for e in events]
    # shatter fragments
    rs = np.random.RandomState(5)
    frags = []
    for k in range(70):
        a = rs.uniform(0, 2 * math.pi)
        frags.append((a, rs.uniform(0.05, 0.14), rs.uniform(500, 1300), rs.uniform(-6, 6), rs.uniform(-300, 200)))
    confetti = [(rs.uniform(0, W), rs.uniform(-400, -20), rs.uniform(-120, 120), rs.uniform(500, 900), rs.uniform(0, 1), rs.uniform(-8, 8)) for _ in range(120)]
    bg = make_bg()
    enc = Encoder(out)
    trail = []
    sparks = []
    sfx = Track(total + 0.5)
    melody = ("E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4").split()
    for i, e in enumerate(ev_v):
        f = note_freq(melody[i % len(melody)])
        sfx.add(piano(f, 1.8), e["v"], 0.55, pan=(e["x"] - CX) / R * 0.35)
        sfx.add(kick(0.18, 120, 60), e["v"], 0.10)
    sfx.add(whoosh(0.9, True, 3), vesc - 0.9, 0.35)
    for f in ("A3", "C4", "E4", "A4", "C5", "E5"):
        sfx.add(piano(note_freq(f), 3.0, 1.2), vesc, 0.32)
    sfx.add(lowpass(noise(1.2, 9), 3500) * env_ad(1.2, 0.002, 4.0), vesc, 0.5)
    sfx.add(kick(0.8, 90, 35), vesc, 0.6)
    for k in range(14):
        sfx.add(pop(1400 + 90 * k, 500, 0.1), vesc + 0.25 + k * 0.09, 0.12, pan=((k % 5) - 2) / 3)
    sfx.write("sfx.wav")
    for fi in range(nframes):
        vt = fi / FPS
        surf, c = new_frame()
        c.set_source_surface(bg, 0, 0); c.paint()
        tl = (fi - n_sim - OUT1 * FPS) / (OUT2 * FPS)
        slow_start = v_of_s(te - 0.9)
        title_a = 1.0 - 0.75 * clamp01((vt - slow_start) / 0.4)
        if tl > 0:
            title_a = max(title_a, ease_in_out(tl))
        text(c, "WILL THE BALL", W / 2, 250, 132, fill=(1, 1, 1), sw=12, alpha=title_a, shadow=8)
        text(c, "ESCAPE?", W / 2, 400, 170, fill=hexc("#FFE500"), sw=13, alpha=title_a, shadow=8)
        text(c, "IT GROWS EVERY BOUNCE", W / 2, 520, 50, font="Montserrat", bold=True, fill=(0.8, 0.82, 0.95), alpha=0.9 * title_a)
        # --- state
        if fi < n_sim:
            st = sims[fi]
            k = min(int(round(st / DT)), len(rec) - 1)
            _, x, y, r, nbn, phi = rec[k]
        else:
            tt = (fi - n_sim) / FPS
            x = lx + pvx * tt; y = ly + pvy * tt + 0.5 * G * tt * tt; r = lr; nbn = n_esc; phi = rec[-1, 5]
        hue_ring = 0.58 + vt * 0.012
        hue_ball = (nbn * 0.618 + 0.05) % 1
        # loop transition (last OUT2 s): fade everything back to the start state
        tl = (fi - n_sim - OUT1 * FPS) / (OUT2 * FPS)
        # bounce flashes
        flash = 0.0
        for e in ev_v:
            dtv = vt - e["v"]
            if 0 <= dtv < 0.25:
                flash = max(flash, 1 - dtv / 0.25)
            if 0 <= dtv < 1 / FPS + 1e-6 and fi < n_sim:
                for j in range(9):
                    a = math.atan2(e["y"] - CY, e["x"] - CX) + math.pi + (j - 4) * 0.22
                    sp = 380 + 90 * (j % 3)
                    sparks.append([e["x"], e["y"], math.cos(a) * sp, math.sin(a) * sp, vt, hue_ball])
        # --- ring
        if fi < n_sim:
            draw_ring(c, phi, hue_ring, 1.0, flash * 0.8)
        else:
            tt = (fi - n_sim) / FPS
            col = hsv(hue_ring, 0.75, 1.0)
            c.set_line_cap(cairo.LINE_CAP_ROUND)
            for a, ln, sp, rot, up in frags:
                if not (phi + HALF_GAP <= a % (2 * math.pi) + (2 * math.pi if a % (2 * math.pi) < phi % (2 * math.pi) else 0) or True):
                    continue
                rr = R + 9 + sp * tt
                fx = CX + math.cos(a) * rr; fy = CY + math.sin(a) * rr + 0.5 * 900 * tt * tt + up * tt
                al = max(0.0, 1 - tt / 1.6)
                if al <= 0:
                    continue
                c.save(); c.translate(fx, fy); c.rotate(rot * tt)
                c.set_line_width(16); c.set_source_rgba(*col, al)
                c.move_to(-ln * R / 2, 0); c.line_to(ln * R / 2, 0); c.stroke(); c.restore()
            if tl > 0:
                draw_ring(c, -math.pi / 2, 0.58, ease_in_out(tl))
        # --- trail
        if fi < n_sim + 40:
            trail.append((x, y, r, hue_ball))
        trail = trail[-26:]
        for j, (tx, ty, tr, th) in enumerate(trail[:-1] if fi < n_sim + 30 else []):
            k2 = (j + 1) / len(trail)
            c.arc(tx, ty, tr * (0.35 + 0.6 * k2), 0, 2 * math.pi)
            c.set_source_rgba(*hsv(th, 0.8, 1.0), 0.28 * k2 ** 2); c.fill()
        # --- sparks
        alive = []
        for sp in sparks:
            age = vt - sp[4]
            if age < 0.6:
                px_ = sp[0] + sp[2] * age; py_ = sp[1] + sp[3] * age + 0.5 * 1200 * age * age
                c.arc(px_, py_, 5 * (1 - age / 0.6) + 1, 0, 2 * math.pi)
                c.set_source_rgba(*hsv(sp[5], 0.5, 1.0), 1 - age / 0.6); c.fill(); alive.append(sp)
        sparks = alive
        # --- ball
        if -300 < y < H + 300:
            draw_ball(c, x, y, r, hue_ball)
        if tl > 0:
            draw_ball(c, CX, CY - 60, R0, 0.05, ease_in_out(tl))
        # --- texts
        slow_start = v_of_s(te - 0.9)
        title_a = 1.0 - 0.75 * clamp01((vt - slow_start) / 0.4)
        if tl > 0:
            title_a = max(title_a, ease_in_out(tl))
        cnt = nbn if fi < n_sim else n_esc
        if tl > 0:
            cnt = 0 if tl > 0.5 else cnt
        pulse = 0.0
        for e in ev_v:
            if 0 <= vt - e["v"] < 0.18:
                pulse = 1 - (vt - e["v"]) / 0.18
        text(c, "BOUNCES", W / 2, 1600, 46, font="Montserrat", bold=True, fill=(0.75, 0.78, 0.9))
        text(c, str(int(cnt)), W / 2, 1715, 120 * (1 + 0.18 * pulse), fill=(1, 1, 1), sw=10)
        # --- escape celebration
        if fi >= n_sim and tl <= 0.6:
            tt = (fi - n_sim) / FPS
            fl = max(0.0, 1 - tt / 0.25)
            if fl > 0:
                c.set_source_rgba(1, 1, 1, 0.55 * fl); c.paint()
            a = 1.0 if tl <= 0 else max(0.0, 1 - tl / 0.6)
            sc = back_out(min(1, tt / 0.35))
            c.save(); c.translate(W / 2, 1040); c.scale(sc, sc)
            text(c, "IT ESCAPED!", 0, 0, 175, fill=hexc("#FFE500"), sw=14, alpha=a, shadow=10)
            c.restore()
            if tt > 0.35:
                text(c, f"AFTER {n_esc} BOUNCES", W / 2, 1200, 70, fill=(1, 1, 1), sw=8, alpha=a * min(1, (tt - 0.35) / 0.2))
            for (cx0, cy0, vx0, vy0, h0, rot) in confetti:
                cxp = cx0 + vx0 * tt; cyp = cy0 + vy0 * tt
                if cyp > H + 20:
                    continue
                c.save(); c.translate(cxp, cyp); c.rotate(rot * tt)
                c.rectangle(-9, -5, 18, 10); c.set_source_rgba(*hsv(h0, 0.8, 1.0), a); c.fill(); c.restore()
        enc.write(surf)
    enc.close()
    json.dump({"total": total, "escape_v": vesc, "bounces": n_esc, "escape_r": float(er[0])}, open("info.json", "w"))
    print("frames", nframes, "total", round(total, 2), "escape at", round(vesc, 2), "bounces", n_esc)


if __name__ == "__main__" and sys.argv[1] == "render":
    render()
