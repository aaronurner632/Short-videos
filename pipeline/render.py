import sys, json, base64, os, subprocess, time
from playwright.sync_api import sync_playwright

# usage: render.py stills t1 t2 ... | render.py all FPS
mode = sys.argv[1]
tl = json.load(open(os.environ.get("TLF","timeline.json")))
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765"], cwd="/home/claude/vid",
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome",
                              args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = b.new_page(viewport={"width": 1080, "height": 1920})
        pg.on("console", lambda m: print("console:", m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: print("pageerror:", e))
        pg.goto("http://localhost:8765/scene.html")
        pg.wait_for_function("window.ready === true", timeout=60000)
        pg.evaluate("tl => window.setTimeline(tl)", tl)
        if mode == "stills":
            for t in sys.argv[2:]:
                data = pg.evaluate(f"window.renderAt({float(t)})")
                open(f"still_{t}.jpg", "wb").write(base64.b64decode(data.split(",")[1]))
        else:  # all FPS  |  range FPS FIRST LAST  (re-render only frames FIRST..LAST after a fix)
            fps = int(sys.argv[2]); os.makedirs("frames", exist_ok=True)
            n = int((tl["total"] + 1.2) * fps); t0 = time.time()
            rng = range(int(sys.argv[3]), min(n, int(sys.argv[4]) + 1)) if mode == "range" else range(n)
            for i in rng:
                data = pg.evaluate(f"window.renderAt({i / fps})")
                open(f"frames/f{i:05d}.jpg", "wb").write(base64.b64decode(data.split(",")[1]))
                if i % 200 == 0: print(i, n, round(time.time() - t0), flush=True)
        b.close()
finally:
    srv.terminate()
