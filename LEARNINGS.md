# Lern-Tagebuch

Vor jedem Video lesen und anwenden. Neue Erkenntnisse oben ergänzen (Datum + 1 Zeile).

## Technik / Optik
- 2026-12-15: Untertitel bei y=1260 lagen in Nahaufnahmen auf dem Mund -> jetzt \pos(540,1500) (pipeline/subs.py). Nahaufnahmen mit Abstand ≥ 3,3 und Blick 0,3 über Kopfmitte, sonst wird das Label/Haar abgeschnitten. Hund von der Seite = kein Gesicht -> Kamera vor/schräg vor den Hund. In 9:16 passen bei Kamera-Abstand 7 nur ~3,7 Einheiten Breite -> für 3 Figuren Abstand ≥ 10. Neue scene.html hat 10 Kulissen (room(), Straße, Park, Strand, Hügel …) + Labels "ME/DAD" über Köpfen + Tausch-Blitz.
- 2026-12-15: Windsor-Upload scheiterte am Tageslimit, obwohl videos.csv für heute nichts zeigte -> irgendein anderer Upload (andere Aufgabe/Test) lief nach 09:00. Jeder YouTube-Upload muss in videos.csv eingetragen werden, sonst kollidieren die Aufgaben.
- 2026-12-14: Kamera nie in die Südhäuser (z 11–17) fahren – sonst weißes Bild (Dach). Figuren nicht auf Veranden stellen (Kopf ragt ins Verandadach bei Höhe 3.1) – davor stellen. Sitz-Pose (Beine -90°) sieht kaputt aus – Figuren stehen lassen. headPos(c, -0.3) bei kleinen Figuren zielt auf den Hals -> Kamera landet im Körper; Standard headPos(c) nutzen, Abstand ≥ 2,5.
- 2026-12-14: Besitzer: Silhouetten-Schatten sahen komisch aus -> jetzt weicher runder Kontaktschatten (makeShadow). Besitzer: zu oft dieselbe Szene (Schnee, Nacht, Holzhaus) -> siehe PIPELINE.md "Abwechslung & Video-Review".
- Schauplätze 15.12. (sneeze swap): Schlafzimmer Tag/Nacht, Küche, Bushaltestelle Regen, Klassenzimmer, Supermarkt, Park, Strand, Büro, Straße Sonne, Hügel Sonnenuntergang, Wohnzimmer -> nächstes Video andere Orte (z. B. Weltall, Wald, Bahnhof, Labor, Unterwasser).
- Schauplätze der letzten Videos: 13.12. Schnee-Straße Nacht (liars), 13.12. Schnee-Straße Nacht (porch light), 13./14.12. Schnee-Straße + See Nacht (7 words), 14.12. Schnee-Straße Nacht (snow lonely). -> Nächste Videos: KEIN Schnee, keine Nacht-Holzhausstraße.
- 2026-12-13: TikTok-Upload über Buffer (Kanal ray.may09): direkter Datei-Upload (uploads.buffer.com) ist im Netz gesperrt -> Video ins Repo pushen und Buffer upload_asset mit raw.githubusercontent-URL (Short-videos, großes S) geben, dann create_post shareNow/customScheduled.
- 2026-12-13: Kamera nie auf Höhe/hinter einen Kopf stellen und nicht in Veranden der Südhäuser (z 9–14) fahren; Umarmungen als Frontansicht (beide Gesichter zur Kamera), sonst sieht man nur Hinterköpfe.
- 2026-12-13: Windsor (Gratis-Plan) erlaubt nur 1 YouTube-Upload pro Tag (Reset Mitternacht Pacific = 09:00 Berlin). Vor dem Upload sicherstellen, dass heute noch kein Upload lief; bei Limit-Fehler: Video per SendUserFile + Titel/Beschreibung an Aaron.
- 2026-12-13: Ton immer mit loudnorm auf -14 LUFS; eigene Musik mit Sidechain-Ducking (build.sh).
- 2026-12-13: Kamera nie durch Figurengruppen fahren lassen (Gruppe seitlich platzieren), sonst verdeckt eine Figur das Bild.
- 2026-12-13: Große Figuren (Mayor, Skalierung 1.2) passen nicht unter Veranda-Dächer (Höhe 3.1) – vor die Veranda stellen.
- 2026-12-13: Nahaufnahmen: Kamera mind. 1,5 Einheiten vor dem Kopf, sonst landet sie im Kopf (Bild nur Hautfarbe).
- 2026-12-13: Ohne warmes Fülllicht an der Kamera wirken Gesichter grau – Fülllicht bleibt drin.
- 2026-12-13: Kokoro am_michael bei 1,38x: ~207 Wörter = 53 s. Für > 60 s mind. ~240 Wörter einplanen.

## Inhalt / Zuschauer
- 2026-12-15 (Daten): Einziges Video mit Analytics = UXf5C3DJRFs ("12. Dezember 2026", ~84 s): 1.123 Aufrufe, 38 % angesehen (Ø 32 s), 7 Likes, 2 Abos. Absprung: Retention fällt von 106 % (5 % der Zeit) auf 40 % bei 30 % (= Sek. 7–25) -> nach dem Hook verlieren wir die Leute in der Erklär-Phase. Folgerung: nach dem Hook KEINE Erklärung, sondern sofort Eskalation; ab Sek. 5 alle ~5 s ein neues Ereignis (Liste/Kette). Zu lang (84 s) -> 61–70 s. Kommentare: nur 1 ("Hi").
- 2026-12-15 angewendet: Kette aus 5 Niesern, erstes Ereignis bei Sek. 5,6, danach alle ~5 s neuer Körper + neuer Ort; 66 s.
- Originalität geprüft 15.12.: "sneeze swap bodies with closest person" – keine Video-/Story-Treffer (nur allgemeines Body-Swap-Genre).
- 2026-12-14: Nach 2 Tagen: 1 Video 1.202 Aufrufe, alle anderen 0–6 (u. a. 2:15-min-Video nur 6). Folgerung: Titel immer neugierig, 61–75 s, Hook ab Frame 0 – Regeln stehen in PIPELINE.md "YouTube-Reichweite". Sobald Analytics-Daten da sind (2–3 Tage Verzögerung), Retention der Videos vergleichen und hier eintragen.
- 2026-12-13: Titel nur mit Datum ("12. Dezember 2026") sind schlecht – immer neugierigen Titel nutzen.
- (Kommentare und Zahlen hier eintragen, sobald vorhanden.)

## Selbstbewertung
- 2026-12-15 "Every sneeze swaps my body… and I caught a cold" (66 s, What-if-Kettenstory, 3D-Block, 11 Orte): Hook 8, Tempo 9, Twist 9 (Papa steckt seit Nieser 1 in Leos Körper, wird am Ende Hund), Optik 8 (nach 2 Still-Runden: Nahaufnahmen weiter, Hund von vorn, Verdeckungen weg), Untertitel 8 (nach Fix tiefer), Ton 9 (max -1,3 dB). Gesamt 8,5.
- 2026-12-15: Aaron fand die Stimme roboterhaft. Ursachen: 1,38x-Band verschiebt Formanten stark, Zeilen hart abgeschnitten, immer gleiche Pausen. Fix in tts.py (Tempo-Aufteilung 1,08×1,28, Ausklänge, variable Pausen, Klangkette). ~249 Wörter ≈ 66 s.
- 2026-12-15 (abends): Klang-Feintuning an Kokoro reichte Aaron nicht ("immer noch Roboter"). Neu: Chatterbox klont am_michael -> natürliche Betonung. Test: 12 Zeilen/~210 Wörter -> 60,7 s, alle 12 Zeilen Chatterbox. ffmpeg: atempo und asetrate NICHT in einer Filterkette (hängt) und immer -nostdin.
- 2026-12-15 (21 Uhr): Auch Chatterbox-Klon von am_michael + Band-Speedup war Aaron nicht flüssig/clean genug. Jetzt: Chatterbox-Eigenstimme, Satzpaare, nur atempo 1,25. ~210 Wörter -> 52 s.
