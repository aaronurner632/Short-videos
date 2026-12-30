# KINO – eigene Render-Engine für 3D-Shorts im Kino-Look (seit 24.12.2026)

Warum: Aaron, 24.12.2026 18:15: „Gib dir bei den Videos mühe es gibt keine zeitliche Begrenzung außer die Uhrzeit wo man es hochlädt
die videos müssen perfekt animiert sein gut aussehen so viele frames wie möglich“. Der alte Weg (three.js im Browser, 1 Bild = 1 Moment) sah
steif und flach aus. KINO ist ein Raytracer auf der CPU (ISPC + Embree, Entrauschen mit OIDN), gesteuert aus Node; three.js dient nur
zum Bauen der Szenen, kein Browser, kein WebGL. **KINO ist der Standard für alle 3D-Videos.** Fertiges Beispiel mit 20 Shots: `vorlage_schneekugel/`.

Kann: echte Bewegungsunschärfe (Verschluss 1/120 s bei 60 fps), weiche Sonnen-/Lampen-Schatten, indirektes Licht, Tiefenunschärfe, Glas mit
Spiegelung, Haut/Stoff/Lack/Metall, Millionen Dreiecke, Schnee-Partikel, Figuren mit biegsamen Armen/Beinen, Fingern, gemaltem Gesicht
(Blinzeln, Blick, Brauen, Mund), Haar- und Schal-Physik.

## Einrichten
`bash pipeline/kino/setup.sh` → `/home/claude/kino` (Engine) + `/home/claude/film` (Projekt = Kopie der Vorlage). Ca. 3 Min. Stimme wie immer über `pipeline/setup.sh`.

## Zeitplan (2 Kerne, 1080x1920, 60 fps) – vorher rechnen!
- 1 Bild = 6–11 s (Straße mit Glas/Unschärfe langsam, Himmel schnell). **10-s-Video (Pflicht seit 30.12.2026) = 600 Bilder ≈ 45–65 Min. Render**, dazu 1–2 Std. Bauen/Prüfen. (Früher: 30 s = 1.800 Bilder ≈ 4–5 Std.) Vorlagen: `film_race/`, `film_follow_ball/`, `film_no_floor/`.
- Deshalb VORBAUEN (PIPELINE.md „KEINE ZEITGRENZE“): das Video für morgen/übermorgen bauen, nicht das für heute Abend.
- Muss es am selben Tag fertig sein: `T1=0.06 T2=0.16` (–15 %) und Shots mit `spp: 4` statt 8 (≈ –40 %, Unterschied nur in feinen Schneeflocken sichtbar).
  Reicht auch das nicht: fertiges längeres Video auf 10 s schneiden (`pipeline/kurzfassung/`) – nie weniger als 60 fps oder 1080p.
- Der Render läuft Shot für Shot in eigene Dateien (`plates/<shot>.mp4`), fertige Shots werden übersprungen: nach Abbruch einfach neu starten.
- Hintergrund-Programme sterben ein paar Minuten nach der letzten Antwort → **im selben Lauf warten** (`sleep 580` in Schleife), nicht vorher fertig melden.
- Nie parallel zur Stimme (Chatterbox) rendern: 8 GB RAM reichen nicht, die Stimme bricht ab. Ton (audio.py/mix.sh) und Whisper `small` gehen nebenher.

## Ablauf für ein neues Video (Ordner /home/claude/film)
1. `story.json` (Sätze, optional `"gap"` = exakte Pause in Sekunden, `yellow`/`red` = farbige Wörter, `"captions"` = Untertitel-Häppchen pro Satz mit `|` getrennt; fehlt das Feld, wird alle 2 Wörter und immer am Satzende getrennt) → `python3 tts.py` → `timeline.json`, `voice.wav`.
2. `story.mjs`: Liste `SHOTS`. Jeder Shot: `t0`/`t1` (aus Wortzeiten `w(satz, wort)`), `build(st)` baut Kulisse/Licht/Figuren und gibt
   `(T, slot) => {…}` zurück. Diese Funktion stellt ALLES für die Zeit T ein und wird pro Bild 2× gerufen (slot 0 = Verschluss auf, 1 = zu) –
   daraus entsteht die Bewegungsunschärfe. Nur von T abhängig machen (kein Zufall, kein Zähler), sonst flackert es.
3. `node --expose-gc render.mjs stills 360 shot:0.05,0.5,0.95 …` → `stills/`; `OUT=_x.jpg python3 sheet.py 8 shot_0.05 …` = Kontaktbogen (≈ 1 s pro Bild).
4. `node --expose-gc render.mjs anim 270 20 all` → kleine Bewegungsprobe aller Shots (≈ 5 Min.), `python3 strips.py stills/_a.jpg 10 216 shot1 shot2 …`
   = Bewegungsstreifen. Hier sieht man steife Posen, Hände im Gesicht, leere Anfänge, Dinge vor der Kamera.
5. `stills 1080` von jedem Shot in voller Größe ansehen (Hände, Haare, Schilder lesbar?). Erst wenn alles stimmt: `bash alle.sh` (Render).
6. `node post.mjs stills 0,2.9,… anim` = Texte prüfen (Zähler-Pille, Hook-Text, Untertitel). Während des Renders jeden fertigen Shot ansehen: `python3 streifen.py _s.jpg 6 250 hook fly …`; ein Shot neu: `FORCE=1 node --expose-gc render.mjs shot <name>`. Nach dem Render `node post.mjs video` → `pic.mp4` (veryfast, CRF 19 ≈ 55 MB für 31 s; „slow“ stellt die Umgebung selbst auf veryfast um).
7. `python3 audio.py` (eigene Musik + Geräusche, an Wortzeiten gehängt, exakt loopend) → `bash mix.sh` → `final.mp4` (−14 LUFS).
8. „Maximale Bildprüfung“ aus PIPELINE.md: `python3 pruefen.py final.mp4` → `check/bogen_XX.jpg` (1 Bild/s, Hook alle 0,5 s, nach jedem Schnitt), dazu die Bilder 0–20 jedes Shots einzeln (Türen, Schilder, Schals gehen dort gern durch Figuren); Ton gegenhören: `HF_HUB_OFFLINE=1 python3 hoeren.py final.mp4 w`.
9. Story-Teaser: `bash teaser.sh 0-2.6,9.75-16.1667` (Sekunden aus dem Film, bei 10-s-Videos 5–7 s, endet VOR der Auflösung) → `story.mp4` mit „FULL VIDEO ON MY PROFILE 👆“ in den letzten 3 s.

## Bausteine
- Figuren `char.mjs`: `new Char({hair, hairStyle:'messy|long|pigtails|bun|short|bald', skin, sweater:{base,light,dark,style:'nordic|stripes|plaid|heart|star'}, pants, scarf, face:{lashes,eye}})`.
  Pose: `pose({x,y,z,yaw,pitch,roll,bend,twist,headY,headP,headR, aL:{out,fwd,bend,tw}|{ik:V,pole:V,thumb:V,stretch}, hL:{curl,sp}, air, lL:{fwd,out,bend}, fL, face})`,
  `walk(p, takt, {stride,arm,run})`, `blendObj(poseA, poseB, k)`. Gesicht: `open, openL/R, wink, lx, ly, pupil, squint, browY, browA, smile, mOpen, mWide, mRound, blush, sweat, tear`.
  `c.gravity = 0` = Haare/Schal schweben. Neuer Shot: Figur steht in `c.group.position`, `pose.y` hebt sie an, `air: 1` = Beine frei statt am Boden.
- Kurven `geo.mjs`: `key, spr (Feder mit Überschwingen), hit (Nachwackeln), pulse, smooth, wob (ruhiges Rauschen), blink`. Leben = `spr`+`hit`, nie lineares Verschieben.
- Kulissen `sets.mjs` (Haus, Tanne, Laterne, Auto, Geschenk, Uhrturm, Schneemann, Bank, Wolke, snowCap, snowOn …), `town.mjs` (ganze Stadt, ~1,4 Mio. Dreiecke, 1× gebaut),
  `props.mjs` (Hund/Katze `Pet`, Vogel, Seil, Schild, Sofa, Kamin, Garten, Pool, Kinderzimmer, Schreibtisch, Schneekugel, Riesenauge, Flur, `floaty`).
- Statisches immer `bake(gruppe)` (ein Netz, schnell). `Mat({color, rough, metal, coat, sheen, sss, emit, emitK, tex, bumpTex, type:'glass|card|refr|unlit'})`.
- Licht: `new Env({sunDir, sunK, zenith, horizon, ground, lights:[{pos, radius, color, k}], fogDen …})`, Farben: `new GradeP({exposure, contrast, saturation, vignette, bloom})`.
- Kamera: `st.cam.pos/target/fov/roll/lens/focus` (lens = Blendenradius in m, 0.005–0.02; focus = Punkt).

- `film_follow_ball/` (27.12., 10,5 s ohne Schnitt, Loop): `assets.mjs` = Jahrmarktstand, Becher, Tennisball, Lichterketten, Regal, Schilder, `DogHead` (Hundekopf mit Kiefer, Zunge, Lidern, Schlappohren mit Physik) und `PAW` (Pfoten statt Hände) für Leos Körper; `story.mjs` = eine Zeitachse für alles; `render.mjs chunk 0,1,… 48` rendert in 48-Bilder-Teilen weiter, wo es aufgehört hat; `post.mjs` = Text-Einblendungen (`stills`, `video`, `teaser`).
- `film_no_floor/` (29.12., 10,0 s, 6 Einstellungen, Loop): `assets.mjs` = Hochhaus-Baukasten mit 13 fertigen Zimmern (`ROOMS`: Party, Kinderzimmer, Oma, Bad mit Wanne, Küche, Musik, Kakteenladen …), Bodenloch, Bodenplatten, die zufahren (`halfGeo`), Riesenkaktus, Popcorn, Ballon, `Cloud` = weiche Wölkchen; `story.mjs` = Fall von oben / Seitenansicht durch die Stockwerke / Blick von unten; `audio.py` = Musik auf 120 bpm, jede Countdown-Sekunde liegt auf dem Schlag, ein Fall-Pfeifton läuft über die Loop-Naht. ~6 s pro Bild (600 Bilder = 60 Min.).
- `film_race/` (29.12., 10,0 s, 10 Einstellungen, Loop): `assets.mjs` = Leichtathletik-Stadion mit ~3.800 jubelnden Zuschauern (`stadium()`), Schnecke `Snail` (Augen auf Stielen, Muskelwellen, Schweiß, Haus), Gepard `Cheetah` (Galopp-Zyklus, gemaltes Gesicht), `Dragster` (Flammen, Räder), Läufer `RUNNER` + `sprint()`, `MEDAL`, `CONFETTI`, `macroTrack()` (Zielstrich mit cm-Lineal); Makro-Aufnahmen im Maßstab 8:1 (Faktor K). `post.mjs` = Renn-Anzeige mit Emoji-Positionen, Live-Abstände über 3D-Punkten (`proj()`), Fotofinish-Look; `audio.py` = 150 bpm, Motor, Zuschauer, Kamera-Auslöser. ~3–6 s pro Bild (45 Min.).

## Gelernt (Fehler nicht wiederholen)
- Hände nie auf Kinn-/Mundhöhe vor dem Gesicht (sieht aus wie Daumenlutschen); beim Greifen Hand VOR die Stange setzen, sonst stecken Finger darin; Schilder an eine Stange, nicht frei über dem Kopf.
- Erstes Bild jedes Shots muss die Figur schon zeigen (kein leerer Himmel). Kamera bei schnellen Bewegungen mitführen, sonst ist das Gesicht nur Unschärfe.
- Beine beim Sitzen auf dem Sofa ausstrecken (`fwd 1.56, bend 0.2`), sonst gehen die Unterschenkel durchs Polster. Klammern/Festhalten von der Seite zeigen („Fahne an der Laterne“, Körper quer zur Kamera), nicht von vorn – sonst sieht man nur den Kopf.
- Kein großer Mast/Pfosten quer vor der Figur, auch nicht nur in den letzten 0,3 s (Laternen stehen bei z = 14,6 / 7 / −0,8 / −8,6 / −16,4, x = ±3,85).
- Jede Einstellung braucht mind. 2 Aktionen (z. B. Klopfen → nochmal klopfen → Blick nach vorn). Über 0,5 s ohne neue Bewegung wirkt eingefroren. Schilder erst beim gesprochenen Wort umdrehen, nicht von Anfang an lesbar.
- Jeden fertigen Shot in groß ansehen (nicht nur als Streifen) – so gefunden: dünne Linie, wo das Riesenauge die Glaskugel schnitt; Füße 3 cm über dem Schnee; Schal ging durch das Schild (`char.scarfZ` = Grenze nach vorn); Hand reichte nicht bis zum Glas (Körper kippen statt Arm strecken, Kontaktpunkt = Ringmitte).
- Wolken/Deko, die sich nicht im Glas spiegeln sollen: `mesh.userData.mask = 1`.
- Weltrand: Kamera nie außerhalb der Bodenscheibe starten (graue Fläche unten). Horizont, Nebel- und Bodenfarbe gleich setzen, dann verschwindet der Rand im Dunst.
- Autos von unten sind schwarze Kästen → kopfüber drehen (Dach zur Kamera). Sterne/Karten zur Kamera drehen, sonst sind es Striche.
- Gemeinsame Requisiten behalten die Drehung des letzten Shots → `resetAssets()` in render.mjs (ist eingebaut). Schal/Haare: `gravity` pro Shot setzen.
- Schnee-Haufen mit `snowCap`/`snowOn`, nicht `snowPad` (kantiger Kasten). Schneeflocken-Material braucht `flags: MF.flake`, sonst krisselig.
- Texturen (Schilder!) sind scharf, weil die Detailstufe pro Material berechnet wird; Schrift trotzdem mind. 1024 px breit malen.
- Embree: COHERENT-Pakete nur für den ersten Strahl, sonst schwarze Blöcke hinter Glas. ISPC: `float a = 1, b = a` geht nicht → `src/split.py` zerlegt das.
- 20 Bilder/s reichen zum Prüfen der Bewegung, aber Nachwackeln erst bei 60 fps beurteilen.
- Loop ohne Schnitt: letztes Bild = gleiche Kamera, gleiche Pose, gleiche Ball-Lage wie Bild 0; Physik (Haare, Ohren) immer ab T=0 vorlaufen lassen, sonst springen Teil-Nahtstellen. Schlappohren brauchen eine Knick-Grenze (max. ~0,5 rad pro Glied), sonst falten sie sich.
- Eingeblendeter Text nicht ausblenden (Deckkraft macht dunkle Geister-Kanten), sondern klein ziehen. Große Schrift max. ~146 px bei 15 Zeichen, sonst klebt sie am Rand.
