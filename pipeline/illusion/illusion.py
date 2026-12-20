# 2D illusion video renderer (Test "Optische Täuschung", 20.12.2026). Reads timeline.json, writes frames to stdout (rgb24) or stills.
# usage: python3 illusion.py video | ffmpeg ... ;  python3 illusion.py stills t1 t2 ...
import json, sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 60
FONT = "fonts/Anton_400Regular.ttf"
tl = json.load(open("timeline.json"))
TOTAL = tl["total"] + 1.2
L = tl["lines"]
shots = [(l["shot"], l["start"]) for l in L]
def seg(t):
    cur = shots[0]
    for i, (s, st) in enumerate(shots):
        if t >= st - 0.05: cur = (s, st, shots[i + 1][1] if i + 1 < len(shots) else TOTAL)
    return cur
def line_start(name): return next(st for s, st in shots if s == name)
def word_time(name, idx): return next(l for l in L if l["shot"] == name)["words"][idx][1]

f_cache = {}
def font(sz):
    if sz not in f_cache: f_cache[sz] = ImageFont.truetype(FONT, sz)
    return f_cache[sz]
def text(d, xy, s, sz, fill=(255, 255, 255), stroke=10, sfill=(0, 0, 0), anchor="mm"):
    d.text(xy, s, font=font(sz), fill=fill, stroke_width=stroke, stroke_fill=sfill, anchor=anchor)

BG = (255, 241, 214)          # warm bright background (day look)
CX, CY = 540, 860             # card centre
CW, CH = 960, 1040
X0, Y0 = CX - CW // 2, CY - CH // 2

# ---------- beach picture (own drawing) ----------
def beach():
    yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)
    img = np.zeros((CH, CW, 3), np.float32)
    sky = np.clip(yy / 560, 0, 1)[..., None]
    img[:] = (1 - sky) * np.array([20, 110, 235]) + sky * np.array([120, 200, 255])
    sea = (yy > 560) & (yy < 760)
    img[sea] = [0, 150, 170]
    sand = yy >= 760
    img[sand] = [250, 200, 40]
    # sun
    r = np.hypot(xx - 700, yy - 210)
    img[r < 120] = [255, 225, 0]
    glow = np.clip(1 - (r - 120) / 90, 0, 1)[..., None] * (r >= 120)[..., None]
    img = img * (1 - 0.5 * glow) + np.array([255, 210, 40]) * 0.5 * glow
    # umbrella (red/white segments) + pole
    pole = (np.abs(xx - 300) < 9) & (yy > 640) & (yy < 900)
    img[pole] = [90, 60, 30]
    dome = (np.hypot((xx - 300) / 190, (yy - 650) / 110) < 1) & (yy < 650)
    stripe = ((np.arctan2(yy - 650, xx - 300) * 6 / math.pi) % 2 < 1)
    img[dome & stripe] = [230, 30, 40]; img[dome & ~stripe] = [255, 255, 255]
    # palm: trunk + leaves
    trunk = (np.abs(xx - (130 + (760 - yy) * 0.12)) < 16) & (yy > 300) & (yy < 800)
    img[trunk] = [130, 80, 30]
    for a in range(6):
        ang = a * math.pi / 3 + 0.3
        lx, ly = 130 + 59 + math.cos(ang) * 120, 300 + math.sin(ang) * 60
        leaf = np.hypot((xx - lx) / 140, (yy - ly) / 34) < 1
        img[leaf] = [30, 170, 50]
    # ball on sand
    rb = np.hypot(xx - 690, yy - 900)
    img[rb < 60] = [255, 120, 0]; img[(rb < 60) & (np.abs(yy - 900) < 14)] = [255, 255, 255]
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))
    return np.asarray(im).astype(np.float32)
BEACH = beach()
NEG = 255 - BEACH
GRAY = (BEACH @ np.array([0.299, 0.587, 0.114], np.float32))[..., None].repeat(3, 2)

def rounded_mask(w, h, r=46):
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255)
    return np.asarray(m).astype(np.float32)[..., None] / 255
MASK = rounded_mask(CW, CH)
BM_CACHE = {}

def paste_card(frame, card, scale=1.0, border=(0, 0, 0)):
    c = card
    if abs(scale - 1) > 1e-3:
        c = np.asarray(Image.fromarray(card.astype(np.uint8)).resize((max(1, int(CW * scale)), max(1, int(CH * scale))))).astype(np.float32)
        m = np.asarray(Image.fromarray((MASK[..., 0] * 255).astype(np.uint8)).resize((c.shape[1], c.shape[0]))).astype(np.float32)[..., None] / 255
    else:
        m = MASK
    h, w = c.shape[:2]; x, y = CX - w // 2, CY - h // 2
    # dark border/shadow
    pass
    sub = frame[y - 8:y + h + 8, x - 8:x + w + 8]
    key = (w, h)
    if key not in BM_CACHE:
        BM_CACHE[key] = np.asarray(Image.fromarray(np.pad((m[..., 0] * 255).astype(np.uint8), 8, constant_values=0)).filter(ImageFilter.MaxFilter(17))).astype(np.float32)[..., None] / 255
    bm = BM_CACHE[key]
    sub[:] = sub * (1 - bm) + np.array(border, np.float32) * bm
    frame[y:y + h, x:x + w] = frame[y:y + h, x:x + w] * (1 - m) + c * m

# ---------- spiral ----------
yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)
RR = np.hypot(xx - CW / 2, yy - CH / 2); TH = np.arctan2(yy - CH / 2, xx - CW / 2)
def spiral(phase, colors=((15, 15, 15), (255, 255, 255))):
    v = np.sin(4 * TH + RR / 22 - phase)            # 4 arms; phase up -> arms move outward (expanding)
    a = np.clip(v * 3 + 0.5, 0, 1)[..., None]
    img = a * np.array(colors[1], np.float32) + (1 - a) * np.array(colors[0], np.float32)
    c = RR < 26
    img[c] = [230, 30, 40]
    return img

# ---------- squares (simultaneous contrast) ----------
def squares(flat):
    g = np.linspace(18, 245, CH, dtype=np.float32)[:, None, None].repeat(CW, 1).repeat(3, 2)
    img = g * (1 - flat) + 228 * flat
    for cy in (230, CH - 230):
        img[cy - 120:cy + 120, CW // 2 - 120:CW // 2 + 120] = 130
    if flat > 0.5:   # bridge in the same gray proves both squares are one colour
        img[230:CH - 230, CW // 2 - 40:CW // 2 + 40] = 130
    return img

def dot(img, t, pulse=True):
    img = img.copy(); r = 16
    m = RR < r + 7; img[m] = 255
    img[RR < r] = 0
    return img

def ease(x): x = min(max(x, 0), 1); return 1 - (1 - x) ** 3

def chip(d, s, y=150, bg=(20, 20, 20), fg=(255, 214, 0)):
    tw = d.textlength(s, font=font(70))
    d.rounded_rectangle((540 - tw / 2 - 34, y - 52, 540 + tw / 2 + 34, y + 52), 30, fill=bg)
    d.text((540, y + 2), s, font=font(70), fill=fg, anchor="mm")

def countdown_bar(d, t, t0, t1):
    p = min(max((t - t0) / (t1 - t0), 0), 1)
    x0, x1, y = 120, 960, CY + CH // 2 + 48
    d.rounded_rectangle((x0, y - 14, x1, y + 14), 14, fill=(60, 60, 60))
    d.rounded_rectangle((x0, y - 14, x0 + (x1 - x0) * (1 - p) + 1, y + 14), 14, fill=(230, 40, 50))

def frame(t):
    s, st, en = seg(t)
    F = np.empty((H, W, 3), np.float32); F[:] = BG
    lt = t - st
    pop = 0.9 + 0.1 * ease(lt / 0.18)
    overlay = []
    if s == "hook":
        paste_card(F, spiral(t * 7.0), 1.0 if t > 0 else 1.0)
        overlay.append(("hook", None))
    elif s == "squares":
        paste_card(F, squares(0), pop)
        overlay.append(("chip", "ILLUSION 1 / 3"))
        overlay.append(("ab", None))
    elif s == "sq_reveal":
        k = ease((t - st) / 0.5)
        paste_card(F, squares(k))
        overlay.append(("chip", "ILLUSION 1 / 3")); overlay.append(("same", k))
    elif s in ("dot", "dot_hold", "dot_count"):
        paste_card(F, dot(NEG, t), pop if s == "dot" else 1.0)
        overlay.append(("chip", "ILLUSION 2 / 3")); overlay.append(("bar", ("dot", "dot_reveal")))
    elif s == "dot_reveal":
        paste_card(F, dot(GRAY, t))
        overlay.append(("chip", "ILLUSION 2 / 3")); overlay.append(("bw", None))
    elif s in ("spiral", "spiral_hold", "spiral_count"):
        sp0 = line_start("spiral")
        paste_card(F, spiral((t - sp0) * 7.0), pop if s == "spiral" else 1.0)
        overlay.append(("chip", "ILLUSION 3 / 3")); overlay.append(("bar", ("spiral", "sp_reveal")))
    elif s == "sp_reveal":
        paste_card(F, dot(BEACH, t))
        overlay.append(("chip", "ILLUSION 3 / 3"))
    elif s == "end":
        paste_card(F, spiral(t * 7.0))
        overlay.append(("end", lt))
    im = Image.fromarray(np.clip(F, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for kind, arg in overlay:
        if kind == "hook":
            text(d, (540, 168), "YOUR EYES WILL", 98, stroke=11)
            text(d, (540, 272), "LIE 3 TIMES", 118, fill=(255, 214, 0), stroke=12)
        elif kind == "chip": chip(d, arg)
        elif kind == "ab":
            text(d, (540, 280), "WHICH ONE IS DARKER?", 78, stroke=9)
        elif kind == "same" and arg > 0.05:
            # bar joining both squares proves same gray
            a = int(255 * arg)
            text(d, (CX, CY), "SAME GRAY!", 120, fill=(255, 214, 0), stroke=12)
        elif kind == "bar":
            countdown_bar(d, t, line_start(arg[0]), line_start(arg[1]))
            text(d, (540, 300 - 20), "STARE AT THE DOT" if arg[0] == "dot" else "STARE AT THE CENTER", 74, stroke=9)
        elif kind == "bw":
            text(d, (540, 280), "KEEP LOOKING AT THE DOT", 70, stroke=9)
        elif kind == "end":
            text(d, (540, 168), "WHICH ONE", 98, stroke=11)
            text(d, (540, 272), "GOT YOU?", 118, fill=(255, 214, 0), stroke=12)
    return im

if __name__ == "__main__":
    if sys.argv[1] == "video":
        n = int(TOTAL * FPS)
        out = sys.stdout.buffer
        for i in range(n):
            out.write(frame(i / FPS).tobytes())
    else:
        for a in sys.argv[2:]:
            frame(float(a)).save(f"still_{float(a):06.2f}.png")
