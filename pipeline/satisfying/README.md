# Satisfying-Physik: "Will it escape?" (von Aaron freigegeben am 17.12.2026)

PAUSIERT seit 18.12.2026 (Aaron: "Mach den Ball nicht oft, teste erstmal alle Themen"): kein Ball-Video, bis die Testliste in FORMATS.md durch ist; danach höchstens 1× pro Woche.

Wachsender Ball in einem rotierenden Neon-Ring mit Lücke. Jeder Aufprall spielt den nächsten Ton von "Für Elise"
(Beethoven, gemeinfrei; eigener Klavier-Synth + Hall). Licht-Spuren, Bloom, wackelnder Ring, Funken, "SO CLOSE!"-Beinahe-
Treffer, Größen-Anzeige ("% OF THE GAP"), Zeitlupen-Finale, Ring zerspringt, Konfetti, nahtloser Loop. 1080x1920, 60 fps, ~28 s.

Aaron: "Der Ball ist OK" (= freigegeben) – Qualität mindestens wie ball2.py (die alte ball.py-Optik reicht nicht mehr).

## Neues Video bauen (ca. 5 Min.)
```
pip install --break-system-packages -q cairocffi
cd pipeline/satisfying
python3 ball2.py search 20000 60000         # Seeds: (Ausbruch-Zeit s, Ballgröße/Lücke, seed)
SEED=<seed> python3 ball2.py stills 0 10 20 # Probe-Bilder still_*.jpg ansehen
SEED=<seed> python3 ball2.py                # -> ball2_video.mp4 + sfx.wav + info.json
ffmpeg -i ball2_video.mp4 -i sfx.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k \
  -af loudnorm=I=-14:TP=-1.5:LRA=11 -shortest final.mp4
```
- Jedes Video braucht einen NEUEN Seed (nie dieselbe Bahn zweimal posten). Guter Seed: Ausbruch > 20 s, Ball > 90 % der Lücke,
  1–2 "SO CLOSE!"-Momente (werden automatisch erkannt).
- Abwechslung (ab und zu): andere gemeinfreie Melodie (Ode an die Freude, In der Halle des Bergkönigs, Mozart Rondo alla Turca),
  andere Mechanik (5 Ringe nacheinander, Rot gegen Blau mit schrumpfenden Bällen) – immer in dieser Optik-Qualität.
- HOOK (Daten 18.12.: 27 % weg nach 1 s, 45 % nach 3 s; Frame 0 war ein ruhender Ball): Frame 0 muss Bewegung zeigen – erster Aufprall spätestens bei 0,5 s. Sonst den Anfang abschneiden (`-ss <s>` vor BEIDEN Eingängen im ffmpeg-Befehl) und Frame 0 + Ton-Sync per Standbild/Anhören prüfen.
- Danach normale Prüfung aus PIPELINE.md (Standbilder, Ton) und normaler Upload.
- Story-Teaser: ca. 9–10 s vor dem Ausbruch ausschneiden (endet kurz vor der Auflösung), letzte 3 s "FULL VIDEO ON MY PROFILE 👆".

## Upload-Texte (17.12.2026, Seed 4314 – für neue Folgen abwandeln)
- YouTube-Titel: This ball grows every bounce… will it escape? #shorts
- YouTube-Beschreibung: This ball gets bigger every time it bounces – can it still squeeze through the gap before it's too big? 😳 Every bounce plays the next note of Für Elise (Beethoven). Did you think it would make it? 👇
  #shorts #satisfying #oddlysatisfying #physics #simulation
- YouTube-Tags: satisfying, oddly satisfying, physics simulation, ball escape, bouncing ball, growing ball, satisfying video, simulation, fur elise, shorts · Kategorie 24 · made_for_kids false
- TikTok-Caption: This ball grows with every bounce… can it still escape? 😳 Satisfying physics simulation. Did you think it would make it? 👇 Follow for a new video every day 🔔 #satisfying #oddlysatisfying #physics #simulation #fyp
- TikTok: title "Will it escape?", isAiGenerated false, thumbnailOffset 19600 (Bild mit "SO CLOSE!")

## Variante "1 BALL VS 10,000 RINGS" (17.12.2026, Aarons Wunsch "mehrere Ringe im 10000 Bereich") – ABGELEHNT 28.12.2026 (Aaron: "nicht hochladen, lösch die einfach"), nicht bauen, nicht posten
`SEED=12 python3 rings.py` (Simulation rings_sim.py, ~3,5 Min Render) -> rings_video.mp4 + rings_sfx.wav; dann
`ffmpeg -i rings_video.mp4 -i rings_sfx.wav -map 0:v -map 1:a -c:v libx264 -preset veryfast -crf 21 -maxrate 18M -bufsize 36M -pix_fmt yuv420p -c:a aac -b:a 192k -af loudnorm=I=-14:TP=-1.5:LRA=11 -shortest -movflags +faststart rings_final.mp4` (CRF 17 ergibt 265 MB).
Neuer Seed pro Folge (Seeds mit 1. Ausbruch < 1 s und Ende ~28–31 s suchen). Videodatei am 28.12.2026 gelöscht.

## Folge 2 (18.12.2026): "Will it fit at 99%?"
`GROW=1.6 SEED=301286 MELODY=mountain SUB2="GUESS NOW: YES OR NO?" python3 ball2.py` -> 31,9 s, Ausbruch bei 99 % der Lücke, 4× "SO CLOSE!".
- GROW (Env, Standard 2.0): 1.6 ergibt Ausbrüche bei 24–27 s -> Videos ~30–33 s (Regel 30–45 s). Mit 2.0 kommen kaum Ausbrüche > 22 s vor.
- MELODY=mountain = Grieg "Halle des Bergkönigs" (gemeinfrei). SUB2 = Mitmach-Zeile ab 3,5 s. HUD_PANEL (Standard an): dunkle Platte hinter der Anzeige im Zoom-Finale (Ring ragte sonst in die Schrift).
- Teaser: -ss 16.5 -t 11, Einblendung ab Sek. 8.
