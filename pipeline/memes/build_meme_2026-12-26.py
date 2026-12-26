# Builds the Dec-26 leftovers meme (TikTok Slot B 26.12.2026) from real Mixkit footage only (no animation).
# Sources (Mixkit Stock Video Free License / Sound Effects Free License): clip26098, clip51549, clip51531; sfx2252, 2244, 2364, 2358, 1490, 3181, 975, 530, 2836.
# Layout: white caption bar on top (1080x600, black Liberation Sans Bold), clip below (1080x1320), 60 fps.
# Usage: python3 -I build_meme_2026-12-26.py <src_dir> <src_dir> <out_dir>
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

SRC, MIX, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
ONLY = set(sys.argv[4:])
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
W, H, BAR = 1080, 1920, 600
VH = H - BAR
TMP = os.path.join(OUT, 'tmp')
os.makedirs(TMP, exist_ok=True)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(' '.join(cmd)); print(r.stderr[-3000:]); raise SystemExit(1)
    return r


def caption_png(text, path, size=70):
    img = Image.new('RGB', (W, BAR), 'white')
    d = ImageDraw.Draw(img)
    while True:
        f = ImageFont.truetype(FONT, size)
        lines, cur = [], ''
        for w in text.split():
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= 960:
                cur = t
            else:
                lines.append(cur); cur = w
        lines.append(cur)
        if len(lines) <= 3 or size <= 52:
            break
        size -= 4
    lh = int(size * 1.22)
    top = max(190, 400 - (lh * len(lines)) // 2)
    for i, l in enumerate(lines):
        tw = d.textlength(l, font=f)
        d.text(((W - tw) / 2, top + i * lh), l, font=f, fill='black')
    img.save(path)


def segment(i, name, s):
    src = os.path.join(SRC, s['src'])
    sw, sh = s.get('dims', (1920, 1080))
    pre = s.get('pre', '')
    sc = max(W / sw, VH / sh) * s.get('zoom', 1.0)
    tw, th = int(round(sw * sc / 2) * 2), int(round(sh * sc / 2) * 2)
    x = int((tw - W) * s.get('fx', 0.5)); y = int((th - VH) * s.get('fy', 0.5))
    cap = os.path.join(TMP, f'{name}_cap{i}.png'); caption_png(s['text'], cap)
    post = s.get('post', '')
    vf = (f"[0:v]{pre}scale={tw}:{th}:flags=lanczos,crop={W}:{VH}:{x}:{y},setsar=1,{post}fps=60,"
          f"pad={W}:{H}:0:{BAR}:white[v];[v][1:v]overlay=0:0,format=yuv420p[o]")
    out = os.path.join(TMP, f'{name}_seg{i}.mp4')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-ss', str(s['start']), '-t', str(s['dur']), '-i', src,
         '-loop', '1', '-i', cap, '-filter_complex', vf, '-map', '[o]', '-t', str(s['dur']), '-an',
         '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-r', '60', out])
    return out


def build_audio(name, total, layers):
    # layers: list of dict(src, ss, dur, at, vol, fin, fout)
    args, parts = [], []
    for k, L in enumerate(layers):
        src = os.path.join(SRC, L['src'])
        args += ['-ss', str(L.get('ss', 0)), '-t', str(L['dur']), '-i', src]
        f = f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo,volume={L.get('vol', 1.0)}"
        if L.get('fin'): f += f",afade=t=in:st=0:d={L['fin']}"
        if L.get('fout'): f += f",afade=t=out:st={max(0, L['dur'] - L['fout'])}:d={L['fout']}"
        f += f",adelay={int(L.get('at', 0) * 1000)}|{int(L.get('at', 0) * 1000)},apad=whole_dur={total}[a{k}]"
        parts.append(f)
    mix = ''.join(f'[a{k}]' for k in range(len(layers)))
    graph = ';'.join(parts) + f";{mix}amix=inputs={len(layers)}:normalize=0:duration=longest,atrim=0:{total}[m]"
    raw = os.path.join(TMP, f'{name}_raw.wav')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y'] + args + ['-filter_complex', graph, '-map', '[m]', '-t', str(total), raw])
    r = run(['ffmpeg', '-nostdin', '-hide_banner', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=20:print_format=json', '-f', 'null', '-'])
    js = json.loads(r.stderr[r.stderr.rfind('{'):r.stderr.rfind('}') + 1])
    out = os.path.join(TMP, f'{name}_norm.wav')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', raw, '-af',
         f"loudnorm=I=-14:TP=-1.5:LRA=20:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
         f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true,"
         f"aresample=48000", '-t', str(total), out])
    return out



MEMES = {
    'jeans-button': dict(
        segs=[dict(src='clip26098.mp4', start=0.45, dur=1.6, dims=(1080, 1920), fy=0.12, text='me on Dec 26 eating Christmas leftovers for breakfast'),
              dict(src='clip51549.mp4', start=4.1, dur=2.0, fx=0.45, text='the button on my jeans:'),
              dict(src='clip51531.mp4', start=3.0, dur=3.4, fx=0.55, text='my family hearing the pop:')],
        audio=[dict(src='sfx2252.mp3', ss=0, dur=1.35, at=0.05, vol=0.8),
               dict(src='sfx2244.mp3', ss=0, dur=0.95, at=0.9, vol=1.0),
               dict(src='sfx2252.mp3', ss=0.05, dur=1.0, at=1.3, vol=0.7, fout=0.2),
               dict(src='sfx1490.mp3', ss=0, dur=0.8, at=1.55, vol=0.4, fout=0.3),
               dict(src='sfx2364.mp3', ss=0, dur=0.6, at=2.37, vol=1.0),
               dict(src='sfx2358.mp3', ss=0, dur=0.5, at=2.37, vol=0.8),
               dict(src='sfx1490.mp3', ss=0, dur=1.2, at=2.38, vol=0.6, fout=0.4),
               dict(src='sfx3181.mp3', ss=0.5, dur=1.2, at=2.45, vol=1.6, fin=0.05, fout=0.4),
               dict(src='sfx530.mp3', ss=0.05, dur=1.95, at=3.6, vol=0.8, fout=0.3),
               dict(src='sfx975.mp3', ss=0.6, dur=3.4, at=3.6, vol=0.9, fin=0.1, fout=0.6),
               dict(src='sfx2836.mp3', ss=0, dur=1.0, at=4.5, vol=0.7)]),
}

for name, M in MEMES.items():
    if ONLY and name not in ONLY:
        continue
    segs = [segment(i, name, s) for i, s in enumerate(M['segs'])]
    total = round(sum(s['dur'] for s in M['segs']), 3)
    lst = os.path.join(TMP, f'{name}_list.txt')
    open(lst, 'w').write(''.join(f"file '{p}'\n" for p in segs))
    vid = os.path.join(TMP, f'{name}_v.mp4')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', vid])
    aud = build_audio(name, total, M['audio'])
    if M.get('mute_until'):
        a2 = os.path.join(TMP, f'{name}_mute.wav')
        mu = M['mute_until']
        run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', aud, '-af',
             f"volume=enable='lt(t,{mu})':volume=0,afade=t=in:st={mu}:d=0.08", a2])
        aud = a2
    out = os.path.join(OUT, f'meme-2026-12-26-{name}.mp4')
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', vid, '-i', aud, '-map', '0:v', '-map', '1:a',
         '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out])
    print('built', out, total)
