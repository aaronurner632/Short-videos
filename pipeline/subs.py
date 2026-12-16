import json, re
tl = json.load(open("timeline.json")); st = json.load(open("story.json"))
Y = set(st["yellow"]); R = set(st["red"])

def ts(x):
    h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h}:{m:02d}:{s:05.2f}"

head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Anton,150,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,2,0,1,11,5,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
ev = []
L = tl["lines"]
for li, line in enumerate(L):
    w = line["words"]
    nxt = L[li + 1]["words"][0][1] if li + 1 < len(L) else 1e9  # 16.12.: never overlap the next line's first caption
    chunks = [w[i:i + 2] for i in range(0, len(w), 2)]
    for j, ch in enumerate(chunks):
        s = ch[0][1]; e = chunks[j + 1][0][1] if j + 1 < len(chunks) else min(line["end"] + 0.1, nxt)
        parts = []
        for word, _, _ in ch:
            up = word.upper(); key = re.sub(r"[^A-Z']", "", up).replace("'S", "")
            col = "&H002020FF&" if key in R else "&H0000E5FF&" if key in Y else "&H00FFFFFF&"
            parts.append(f"{{\\c{col}}}{up}")
        text = "{\\an5\\pos(540,1500)\\fscx80\\fscy80\\t(0,90,\\fscx108\\fscy108)\\t(90,160,\\fscx100\\fscy100)}" + " ".join(parts)
        ev.append(f"Dialogue: 0,{ts(s)},{ts(e)},Cap,,0,0,0,,{text}")
open("subs.ass", "w").write(head + "\n".join(ev) + "\n")
print(len(ev), "events")
