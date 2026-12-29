# film_no_floor – "No floor for 5 seconds" (10,0 s Loop, 29.12.2026)
Auftrag (Aaron 28.12. 23:58): 10-Sekunden-Video, bei dem die Leute dranbleiben ("Follow the ball" war gut, aber die Hälfte wischte weg).

**Bauen:** `npm`/KINO wie im README eine Ebene höher, Ordner neben `kino/` legen (Pfade `../kino/…`), dann
1. `python3 cb_takes.py; python3 cb_takes2.py` (Chatterbox-Takes) → `python3 proc.py` (Kanal-Stimme) → `python3 voice.py` (setzt `segs.json` auf die Zeitachse, schreibt voice.wav + mouth.json)
2. `node beats.mjs` (Zeitpunkte aus der Szene) → `python3 audio.py` (Musik 120 bpm + Geräusche, alles synthetisch) → `./mix.sh` (−14 LUFS; mit pic.mp4 auch final.mp4)
3. `node --expose-gc render.mjs still 300 0,1.9,5` (Proben) · `anim 270 20 all` (kleine Bewegungsvorschau) · `shot all` (1080p60, ~75 Min.)
4. `node post.mjs video` (Texte, Countdown) → `./mix.sh` → final.mp4 · `python3 strip.py`, `sheet.py`, `seam.py`, `hear.py` zum Prüfen

**Aufbau (Sekunden):** 0–1,3 Fall durch 40 Stockwerke von oben (Frame 0 = Schrei + "NO FLOOR FOR 5.00 SECONDS") · 1,3 Kakteenladen, Ballon platzt am Kaktus · 2,3 Seitenansicht: Party 34, er selbst auf 33, Oma 32, Papa in der Wanne 31 · 3,9 von unten, Böden schließen hinter ihm · 5,0 Boden zurück, er steckt fest · 6,3 Beine über dem Kaktus · 6,75 Ouch · 7,5 Boden wieder weg · 8,0 Kaktus · 8,25 Rakete nach oben · 9,5 oben, Popcorn, "Not again!" → Frame 0.

**Technik-Tricks:** ein Fall-Pfeifton läuft 5,5 s über die Loop-Naht (9,5 → 5,0) · jede Sekunde = Taktschlag, Slam/Hit auf der 1 · `halves()` schiebt Bodenplatten zu · alle Räume kommen aus `ROOMS` in assets.mjs (wiederverwendbar für andere Hochhaus-Videos) · Decken pro Stockwerk eigene Farbe, sonst wirkt der Blick von unten leer.
