# "1 ball vs 10,000 rings" - simulation. Balls bounce (no gravity) inside the innermost of 10,000 concentric
# rotating rings, each ring with one gap. A ball that slips through a gap breaks that ring and spawns 2 new balls.
import math
import numpy as np

CX, CY = 540.0, 1040.0
R0 = 230.0            # radius where the innermost ring settles
S = 17.0              # spacing between rings (px)
NRINGS = 10000
HG = 0.36             # half gap (rad)
NMAX = 1400           # ball cap
SPAWN = 2
FPS = 60
SUB = 6
DT = 1 / (FPS * SUB)
TAU = 0.06            # display smoothing of ring index


def ball_r(n):
    return float(np.clip(26.0 / (1 + 0.11 * (n - 1)) ** 0.5, 6.0, 26.0))


def speed(n):
    return 820.0 + 260.0 * min(1.0, n / 300.0)


def ring_rot(k, t, seed):
    rs = np.random.RandomState((seed * 7919 + k) % (2 ** 31))
    ph = rs.uniform(0, 2 * np.pi)
    om = rs.uniform(1.4, 2.6) * (1 if k % 2 == 0 else -1)
    return ph + om * t


def make_ring_table(seed):
    rs = np.random.RandomState(seed)
    ph = rs.uniform(0, 2 * np.pi, NRINGS + 50)
    om = rs.uniform(1.4, 2.6, NRINGS + 50) * np.where(np.arange(NRINGS + 50) % 2 == 0, 1, -1)
    ph[0] = -np.pi / 2 + 1.6  # first gap: away from the start direction, escape after a few bounces
    return ph, om


def simulate(seed=1, tmax=60.0, record=True):
    rs = np.random.RandomState(seed + 1000)
    ph, om = make_ring_table(seed)
    px = np.array([CX]); py = np.array([CY])
    a0 = -np.pi / 2 + 0.35
    vx = np.array([math.cos(a0)]); vy = np.array([math.sin(a0)])
    broken = 0
    bdisp = 0.0
    frames = []       # per frame: (broken, bdisp, px copy, py copy, n)
    breaks = []       # (t, ring index, angle, x, y)
    t = 0.0
    nfr = int(tmax * FPS)
    done_t = None
    for f in range(nfr):
        for _ in range(SUB):
            n = len(px)
            r = ball_r(n); v = speed(n)
            px += vx * v * DT; py += vy * v * DT
            # display smoothing (ring slides in)
            bdisp += (broken - bdisp) * (1 - math.exp(-DT / TAU))
            if broken - bdisp < 1e-3:
                bdisp = float(broken)
            Rb_old = None
            dx = px - CX; dy = py - CY
            d = np.hypot(dx, dy)
            Rb = R0 + S * (broken - bdisp)
            out = d + r >= Rb
            if out.any() and broken < NRINGS:
                idx = np.nonzero(out)[0]
                th = np.arctan2(dy[idx], dx[idx])
                gap = ph[broken] + om[broken] * t
                rel = (th - gap + np.pi) % (2 * np.pi) - np.pi
                through = np.abs(rel) < HG - r / Rb
                esc = idx[through]
                bounce = idx[~through]
                if len(esc):
                    # first escaping ball breaks the ring; others in the same substep break the following rings
                    for j in esc:
                        if broken >= NRINGS:
                            break
                        breaks.append((t, broken, float(math.atan2(dy[j], dx[j])), float(px[j]), float(py[j])))
                        broken += 1
                    room = NMAX - len(px)
                    k = min(room, SPAWN * len(esc))
                    if k > 0:
                        a = rs.uniform(0, 2 * np.pi, k)
                        px = np.concatenate([px, np.full(k, CX) + rs.uniform(-8, 8, k)])
                        py = np.concatenate([py, np.full(k, CY) + rs.uniform(-8, 8, k)])
                        vx = np.concatenate([vx, np.cos(a)]); vy = np.concatenate([vy, np.sin(a)])
                    Rb = R0 + S * (broken - bdisp)
                if len(bounce):
                    nx = dx[bounce] / d[bounce]; ny = dy[bounce] / d[bounce]
                    dot = vx[bounce] * nx + vy[bounce] * ny
                    m = dot > 0
                    b = bounce[m]; nx = nx[m]; ny = ny[m]; dot = dot[m]
                    vx[b] -= 2 * dot * nx; vy[b] -= 2 * dot * ny
                    # tiny angle jitter avoids periodic orbits
                    j = rs.uniform(-0.12, 0.12, len(b))
                    c, s_ = np.cos(j), np.sin(j)
                    vx[b], vy[b] = vx[b] * c - vy[b] * s_, vx[b] * s_ + vy[b] * c
                    # push back inside
                    dd = d[b]; lim = Rb - r - 0.5
                    sc = np.minimum(1.0, lim / dd)
                    px[b] = CX + dx[b] * sc; py[b] = CY + dy[b] * sc
            # boundary moving inward (ring slides in) -> keep balls inside
            dx = px - CX; dy = py - CY; d = np.hypot(dx, dy)
            Rb = R0 + S * (broken - bdisp)
            far = d > Rb - r
            if far.any() and broken < NRINGS:
                sc = (Rb - r - 0.5) / d[far]
                px[far] = CX + dx[far] * sc; py[far] = CY + dy[far] * sc
            t += DT
        if record:
            frames.append((broken, bdisp, px.copy(), py.copy()))
        if broken >= NRINGS and done_t is None:
            done_t = t
            break
    return dict(frames=frames, breaks=breaks, done_t=done_t, ph=ph, om=om)


if __name__ == "__main__":
    import sys, time
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    t0 = time.time()
    res = simulate(seed)
    fr = res["frames"]
    print("done_t", res["done_t"], "frames", len(fr), "sim secs", round(time.time() - t0, 1))
    for s in (1, 2, 3, 5, 8, 10, 15, 20, 25, 30, 35, 40):
        i = min(len(fr) - 1, s * FPS)
        print(s, "broken", fr[i][0], "balls", len(fr[i][2]))
    print("first breaks", [round(b[0], 2) for b in res["breaks"][:8]])
