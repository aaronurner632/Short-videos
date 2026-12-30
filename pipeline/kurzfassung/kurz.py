#!/usr/bin/env python3
"""Fertiges Video auf 10 Sekunden schneiden (10-SEKUNDEN-REGEL, Aaron 30.12.2026).

  python3 kurz.py <in.mp4> <out.mp4> 0-3.1833,9.2-11.8667,17.3833-19.25 [--wusch] [--teaser 2.4 --y 1162]

Zeiten in Sekunden aus dem langen Video, bildgenau auf 1/60 s gerundet. Schnitte immer auf Shot-Grenze oder
Satzende legen (Wortzeiten: pipeline/kino/film_*/timeline.json).
--wusch     leises Wischgeraeusch auf jedem Schnitt (verdeckt Musik-Spruenge)
--teaser N  Story-Teaser: letzte N Sekunden mit "FULL VIDEO ON MY PROFILE" (Laenge wird dann nicht auf 10 s geprueft)
"""
import argparse, json, subprocess, sys, tempfile, os
import numpy as np
SR, FPS = 48000, 60
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('seg')
ap.add_argument('--wusch', action='store_true'); ap.add_argument('--teaser', type=float, default=0); ap.add_argument('--y', type=int, default=1162)
ap.add_argument('--crf', default='16'); a = ap.parse_args()
run = lambda c, **k: subprocess.run(c, check=True, **k)
seg = [tuple(round(float(v) * FPS) for v in q.split('-')) for q in a.seg.split(',')]
n = sum(e - s for s, e in seg); D = n / FPS
if not a.teaser and not 9.5 <= D <= 10.5: sys.exit(f'ABBRUCH: {D:.3f} s - erlaubt sind 9,5 bis 10,5 s')
tmp = tempfile.mkdtemp()
# --- Ton: exakt wie das Bild schneiden, winzige Blenden gegen Knackser
raw = run(['ffmpeg', '-nostdin', '-v', 'error', '-i', a.src, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2); out, cuts, pos = [], [], 0
for s, e in seg:
    y = x[s * SR // FPS:e * SR // FPS].copy(); i, o = int(.004 * SR), int(.012 * SR)
    y[:i] *= np.linspace(0, 1, i)[:, None]; y[-o:] *= np.linspace(1, 0, o)[:, None]; out.append(y); pos += len(y); cuts.append(pos)
y = np.concatenate(out)
if a.wusch:
    rng = np.random.default_rng(3); L = int(.34 * SR); t = np.linspace(0, 1, L); nz = np.fft.rfft(rng.standard_normal(L)); f = np.fft.rfftfreq(L, 1 / SR)
    w = np.fft.irfft(nz * np.exp(-((np.log2(np.maximum(f, 20) / 1500)) / .9) ** 2), L); w /= np.abs(w).max(); w *= np.where(t < .55, (t / .55) ** 2, ((1 - t) / .45) ** 1.5) * .10
    for c in cuts[:-1]: s = max(0, c - int(.55 * L)); e = min(len(y), s + L); y[s:e] += w[:e - s, None]
wav = f'{tmp}/a.wav'; run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'pcm_f32le', wav], input=y.astype(np.float32).tobytes())
def lufs(p):
    o = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-i', p, '-af', 'loudnorm=I=-14:TP=-1.2:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    j = json.loads(o[o.rindex('{'):o.rindex('}') + 1]); return float(j['input_i']), float(j['input_tp'])
g = -14 - lufs(wav)[0]
# --- Bild: bildgenau, 1080x1920, 60 fps
fc = ';'.join(f'[0:v]trim=start_frame={s}:end_frame={e},setpts=PTS-STARTPTS[v{k}]' for k, (s, e) in enumerate(seg))
fc += ';' + ''.join(f'[v{k}]' for k in range(len(seg))) + f'concat=n={len(seg)}:v=1:a=0,fps={FPS}[v]'; last, extra = '[v]', []
if a.teaser:
    from PIL import Image, ImageDraw, ImageFont
    A = '/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf'; im = Image.new('RGBA', (1080, 460)); d = ImageDraw.Draw(im)
    d.text((540, 130), 'FULL VIDEO', font=ImageFont.truetype(A, 168), fill='#fff', stroke_width=15, stroke_fill='#000', anchor='mm')
    f2 = ImageFont.truetype(A, 112); s2 = 'ON MY PROFILE'; w2 = d.textlength(s2, font=f2); x0 = 540 - (w2 + 130) / 2
    d.text((x0, 330), s2, font=f2, fill='#fff', stroke_width=13, stroke_fill='#000', anchor='lm')
    em = Image.new('RGBA', (136, 128)); ImageDraw.Draw(em).text((0, 0), '\U0001F446', font=ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 109), embedded_color=True)
    em = em.resize((106, 100)); im.alpha_composite(em, (int(x0 + w2 + 26), 282)); im.save(f'{tmp}/t.png'); extra = ['-i', f'{tmp}/t.png']
    fc += f";[v][2:v]overlay=0:{a.y - 230}:enable='gte(t,{D - a.teaser:.3f})'[o]"; last = '[o]'
run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', a.src, '-i', wav, *extra, '-filter_complex', fc + f';[1:a]volume={g:.2f}dB,alimiter=limit=0.86:attack=3:release=60:level=disabled[a]',
     '-map', last, '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-crf', a.crf, '-pix_fmt', 'yuv420p', '-r', str(FPS), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
     '-c:a', 'aac', '-b:a', '192k', '-ar', str(SR), '-t', f'{D:.5f}', '-movflags', '+faststart', a.dst])
o = json.loads(run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'format=duration,size:stream=width,height,r_frame_rate,nb_read_frames', '-of', 'json', a.dst], capture_output=True, text=True).stdout)
v = [s for s in o['streams'] if s.get('width')][0]; I, TP = lufs(a.dst)
print(f"{os.path.basename(a.dst)}: {float(o['format']['duration']):.3f} s, {v['nb_read_frames']} Bilder (soll {n}), {v['width']}x{v['height']} {v['r_frame_rate']}, {int(o['format']['size']) / 1e6:.1f} MB, {I:.1f} LUFS, Spitze {TP:.1f} dB, Schnitte bei {[round(c / SR, 2) for c in cuts[:-1]]}")
