# film_race – "This snail started 10 hours ago" (10,0 s Loop, 29.12.2026)
Auftrag Aaron 28.12. 23:58: 10-Sekunden-Video, bei dem die Leute dranbleiben; 29.12. 02:09 nach "No floor for 5 seconds": "Nein was anderes".

**Idee:** 100-m-Rennen in ECHTZEIT. Alle starten so, dass sie in derselben Sekunde ankommen: Schnecke (Start vor 10 Std.), Mensch (9,58 s), Gepard (5,95 s), Dragster (2,05 s). Frage "WHO WINS?" ab Sek. 1,5 dauerhaft im Bild, Auflösung erst im Fotofinish bei 8,8 s: Die Schnecke streckt die Augen über die Linie = "SNAIL WINS BY AN EYE!". Schluss "Rematch!" -> die Schnecke erschrickt -> Loop zurück zum Start.

**Zahlen (belegt):** schnellste Rennschnecke Archie 33 cm in 2:00 Min. (1995, Guinness) = 2,75 mm/s -> 100 m in ~10 Std. 6 Min.; Weltrekord 100 m 9,58 s; Gepardin Sarah 100 m in 5,95 s (2012, Guinness); Top-Fuel-Dragster 330 ft (100,6 m) in ~2,05 s.

**Ablauf (150 bpm, Schnitte auf dem Beat):** 0,0 Schnecke nah, Überschrift · 1,6 Mensch "I just started!" · 2,4 Gepard · 3,6 Lineal "1.24 CM TO GO" (läuft live runter) · 4,8 Teleobjektiv, Gepard holt auf ("32 M BEHIND") · 6,2 Dragster-Start · 7,2 alle vier mit Live-Metern · 8,0 letzter Millimeter, Augen strecken sich · 8,4 Blitz + Fotofinish mit roter Linie · 8,8 Nahaufnahme, Zwinkern · 9,4 Medaille, "Rematch!".

**Dateien:** `assets.mjs` = Stadion (`stadium()`: Tribünen mit jubelnden Zuschauern, Banden, Start-/Zielbogen), `Snail` (Schlauch-Körper mit Muskelwellen, Augen auf Stielen: `reach` streckt sie, `turn` dreht sie zur Kamera, `lid/brow/blink`), `Cheetah` (Galopp-Zyklus mit ruhigem Kopf, `crouch`, gemaltes Gesicht), `Dragster` (Flammen, drehende Räder, `up` = Vorderräder hoch), `RUNNER` + `sprint()` (Leo als Läufer), `MEDAL`, `CONFETTI`, `macroTrack()` (Zielstrich mit Lineal und Schleimspur). `story.mjs` = 10 Einstellungen + echte Weg-Zeit-Formeln (`dH/dC/dD/cmLeft`). `post.mjs` = Renn-Anzeige mit Uhr und Emoji-Positionen, Live-Abstände, Fotofinish-Look, Untertitel. `audio.py` = Musik + alle Geräusche synthetisch. `mix.sh` = -14 LUFS.

**Technik-Lehren:**
- Winzige Figuren in einer Welt mit Faktor K = 8 bauen (1 Einheit = 12,5 cm); Strahlen-Versatz ist 2 mm, sonst Flecken. Stadion und Läufer dann einfach mit 8 skalieren.
- `type: 'card'` ist unbeleuchtet: ohne `emit` + `emitK` wird die Fläche schwarz; nach `bake()` geht die Transparenz verloren -> Karten einzeln in die Szene hängen.
- Tiere im Galopp: Kopf-Höhe stabilisieren (Körper pumpt, Kopf bleibt ruhig), sonst verwischt das Gesicht in jedem zweiten Bild.
- Reifenrauch: viele Haufen aus je 11 kleinen Kugeln statt einzelner großer Kugeln (sonst sieht es wie Schneebälle aus).
- Teleobjektiv (4° Bildwinkel, 35 m Abstand) holt Verfolger groß ins Hochformat.
- Rendern: `node --expose-gc render.mjs shot all` (~45 Min.), dann `PRESET=veryfast CRF=17 node post.mjs video`, `./mix.sh`.
