# Clip-Ranking ("Top 5 Jynxzi moments") – Schnitt-Vorlage (24.12.2026)

Baut aus fertigen Clip-Dateien ein 9:16-Ranking: Teaser von Platz 1 als Hook, Rang-Karten #5 → #1 mit Kanal-Stimme,
Liste links, die sich nach und nach füllt, Untertitel im Kanal-Stil, Zooms, Piepton über starken Schimpfwörtern, Schlussfrage.
Nur echtes Material (Unschärfe, Zuschnitt, Zoom, Text) – keine animierten Szenen (Aaron, 17.12.).
SEIT 30.12.2026: auch Clip-Videos nur noch 10 s (10-SEKUNDEN-REGEL in PIPELINE.md). Früher: Länge ist frei (Aaron, 24.12.: "mach keine 30-Sekunden-Begrenzung … so lange wie es halt dauert"). Das Skript lädt nichts herunter.

## Ablauf
1. `bash pipeline/setup.sh` und `pip install --break-system-packages -q faster-whisper`.
2. Arbeitsordner: `mkdir -p /home/claude/top5/clips`, Clips als `clips/1.mp4` … `clips/5.mp4` (1 = bester), dazu den Ordner `voice/` und
   `config_example.json` als `config.json` hineinkopieren.
3. `python3 build_top5.py prep config.json` → Text je Clip, lauteste Stellen, Kontaktbogen `tmp/sheet_*.jpg` (ansehen!).
   Clip weglassen, wenn: Beleidigungen/Slurs, Sexuelles, Vape/Drogen, fremde Musik oder Filmszenen im Bild, Kinder erkennbar.
4. `config.json` ausfüllen: `start`/`end` (nur der Kern des Moments), `title` (max. ~22 Zeichen, nur was im Clip wirklich passiert, nie abwertend),
   `layout`: `fit` = ganzes Bild · `focus` = Kamera groß (Seiten weg, `focus` = Mitte 0–1) · `split` = Gesicht oben, Spiel unten (`cam`/`game` = x, y, Zoom) ·
   Hochformat wird automatisch bildfüllend. `punch` = harter Zoom auf der Pointe (Sekunden im Original-Clip).
   `hook` = stärkste 2–3 s von Platz 1, Hook-Text max. 6 Wörter.
5. Untertitel in `captions/<clip>.json` gegen den Ton prüfen und Hörfehler dort verbessern (wird nicht überschrieben).
6. `python3 build_top5.py build config.json` (ca. 3 Min. Rechenzeit pro 45 s Video) → `final.mp4`; `… check config.json` → alle Bögen in `check/` ansehen (Maximale Bildprüfung).
7. Story-Teaser: `python3 build_top5.py teaser config.json 0 9` → `story.mp4`.
8. Upload nach TIKTOK.md (nur TikTok, Slot B, Datei `videos/JJJJ-MM-TT-jynxzi-top5-tiktok-b.mp4`, unter 100 MB), isAiGenerated false.
   Caption-Vorschlag: "Top 5 Jynxzi moments 😂 Which one was the best: 1, 2, 3, 4 or 5? 👇 clips: twitch.tv/jynxzi · Follow for more 🔔 #jynxzi #twitch #streamer #funnymoments"
   Danach Clips in `clips/used.csv` eintragen.

Ansager-Zeilen in `voice/` (Kanal-Stimme, 7 Sätze: hook, n5–n1, end). Neue Sätze: `voice/story.json` ändern und `pipeline/tts.py` in dem Ordner laufen lassen.
Getestet 24.12. mit eigenen Videos (alle Layouts, Hochformat, gedrehtes Handy-Video ohne Ton).
