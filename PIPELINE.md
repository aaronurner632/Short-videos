# Daily Shorts Pipeline (für Claude)

Ziel: Jeden Tag 1 neues, eigenes Short (30–45 s, 9:16 – siehe WACHSTUMSPHASE) automatisch bauen, prüfen, hier ablegen und über Windsor.ai auf YouTube planen. Kanal-Besitzer: Aaron (Deutsch). TikTok läuft automatisch über Buffer (Regeln in TIKTOK.md).

## ABLAUF SEIT 17.12.2026 (Aaron: "Du postest jeden Tag ein Video auf YouTube und TikTok um die beste Uhrzeit, um 0 kontrollierst du alles und das wars")
- Regel: EIN Video pro Tag, dasselbe Video auf YouTube UND TikTok, jeweils zur besten Uhrzeit. Um 0 Uhr kontrolliert "Tägliche Selbstverbesserung".
- WIRKLICHE AUFGABEN (list_triggers 18.12.2026 – die alten Aufgaben wurden NICHT pausiert, alle laufen noch): "Tägliches TikTok-Video" 9:23 · "TikTok-Upload-Kontrolle" 11:07 · "Tägliches Short-Video" (YouTube) 11:38 · "20-Uhr-Upload-Kontrolle" · "Zweites tägliches Short-Video" 7:38 + "Zweites tägliches TikTok-Video" 8:23 (ab 21.12., gesperrt durch `ZWEITVIDEO: PAUSE` in LEARNINGS.md bzw. `TIKTOK-ZWEITVIDEO: PAUSE` in TIKTOK.md) · Wochen-Auswertungen So.
- SO ARBEITEN SIE ZUSAMMEN (damit es nur 1 Video gibt): Die erste Aufgabe des Tages, die ein Video braucht (normal 9:23 TikTok), baut DAS Tagesvideo nach allen Regeln hier (30–45 s, freigegebenes Format, ROTATIONSREGEL aus "Regeln des Besitzers" Nr. 2) und legt es als videos/JJJJ-MM-TT-<slug>.mp4 ab (ohne "-tiktok", weil beide Plattformen es nutzen), Eintrag in videos.csv mit leerer youtube_id. Die YouTube-Aufgabe 11:38 baut dann NICHTS Neues, sondern lädt genau diese Datei hoch (Schritt 0) und trägt die youtube_id nach. Umgekehrt genauso. Kontrollen holen nur nach, was fehlt – mit derselben Datei.
- Weil Ausfälle sonst erst um 0 Uhr auffallen: jede Aufgabe meldet Fehler sofort selbst (einmal wiederholen, sonst Aaron melden + Datei schicken).
- Beste Uhrzeiten: YouTube Mo–Do 18:00, Fr 17:00, Sa 19:00, So 11:00 · TikTok Mo–Do 19:00, Fr 20:00, Sa 20:00, So 10:00 (bzw. Zeile "UHRZEITEN SLOT A:" in TIKTOK.md). Ändern nur, wenn Daten von mind. 3 Wochen klar dafür sprechen.

## NEUE IDEEN ERST ZU AARON (Aaron, 17.12.2026: "wenn du eine neue Idee hast, mach ein Video und schick mir erst, ich gucke dann – OK bedeutet ja")
- Neue Ideen sind ausdrücklich erwünscht ("es gibt keine Grenzen"). Aber ein NEUES Format (eine Art Video, die noch nie gepostet wurde) wird erst fertig gebaut und Aaron per SendUserFile geschickt ("💡 Neue Idee: <Titel> – OK?"). Hochladen erst nach Aarons "OK". An diesem Tag trotzdem ein Video in einem freigegebenen Format posten (Upload hat Vorrang).
- Freigegeben = Formate, die schon gepostet wurden (videos.csv, tiktok/posts.csv), plus Liste "Von Aaron freigegeben" in FORMATS.md. Neue Folgen/Storys in einem freigegebenen Format brauchen kein OK.
- Freigaben und Ablehnungen sofort in FORMATS.md eintragen.
- Dateiname für Ideen, die noch auf OK warten: videos/idee-JJJJ-MM-TT-<slug>.mp4 (nie mit Datum vorn – sonst hält Schritt 0 sie für das Tagesvideo und postet sie).

## HAUPTREGELN des Besitzers (15.12.2026, stehen über allem)
1. Das Hochladen der YouTube- und TikTok-Videos hat HÖCHSTE PRIORITÄT. Ist das heutige Video fertig und hochgeladen, ist der Tag erledigt.
2. Kontrolle: seit 17.12.2026 um 0:00 Uhr durch "Tägliche Selbstverbesserung" (Aaron; ersetzt die 20-Uhr-Kontrolle). Die 9:23-Aufgabe meldet jeden Fehler sofort selbst.
3. Keine Fehler machen.
- Zusatzregel 1: Jeden Tag um 0:00 Uhr alles durchgehen (YouTube, TikTok, Repo, Chats) und die Anleitungen verbessern (Aufgabe "Tägliche Selbstverbesserung").
- Zusatzregel 2: Alles so gut wie möglich machen – und so, dass es zeitlich passt. Qualitätsprüfung MAXIMAL statt Minimum (siehe "Maximale Bildprüfung"), aber der Upload muss rechtzeitig vor dem Slot fertig sein.

### Maximale Bildprüfung (gilt für jedes Video, YouTube und TikTok)
- Vor dem Bauen: Probe-Standbild von JEDEM Shot (Anfang + Mitte + Ende des Shots).
- Nach dem Bauen: 1 Standbild pro Sekunde aus final.mp4 (bei 30–45 s also 30–45 Bilder), dazu in den ersten 3 s (Hook) alle 0,5 s, dazu je 1 Bild direkt nach jedem Schnitt. Zum Zeitsparen als Kontaktbögen ansehen (z. B. 4×3 Bilder pro Bogen, jedes Bild mind. 360 px breit, mit Zeitstempel), JEDEN Bogen wirklich ansehen. Verdächtige Stellen zusätzlich in voller Auflösung prüfen.
- Ton: ganze Tonspur prüfen (volumedetect max < 0 dB, keine Stille-Lücken > 0,7 s mit silencedetect), Untertitel-Timing an 5 Stellen gegen den Ton abgleichen.
- Gefundene Fehler beheben, neu bauen und die betroffenen Stellen + 1 kompletten Kontaktbogen-Durchgang erneut prüfen.
- Zeitplan: Bauen + Prüfen müssen mind. 45 Min vor dem Upload-Slot fertig sein. Wird die Zeit knapp, Prüfung auf 1 Bild alle 2 s reduzieren – niemals weniger, und niemals den Upload ausfallen lassen.

## WACHSTUMSPHASE – Zuschauer halten (seit 15.12.2026, gilt für YouTube UND TikTok, steht über allen älteren Längen-Angaben)
Daten 15.12.2026: TikTok Ø Zuschauzeit nur ~14 s von 67 s (Porch-Light, 469 Aufrufe), YouTube Ø ~32 s. Die meisten wischen früh weg -> Algorithmus zeigt die Videos nicht weiter. TikTok Creator Rewards braucht 10.000 Follower + 100.000 Aufrufe in 30 Tagen; die 60-s-Pflicht bringt vorher nichts. Deshalb bis 5.000 TikTok-Follower:
1. LÄNGE: Ziel 30–45 s (110–160 Wörter), Höchstgrenze 50 s. Gilt für Story-, Fakten-, Ranking- und Motivationsvideos. Clip-Edits: nur so lang, wie es spannend bleibt (meist 15–40 s). Sobald TikTok 5.000 Follower hat: wieder 61–75 s testen und vergleichen.
2. HOOK (0–2 s): Frame 0 = stärkstes/seltsamstes Bild des ganzen Videos (gern ein Bild vom Höhepunkt als Vorschau), Bewegung + Hook-Untertitel sofort, großer Hook-Text oben (max. 6 Wörter). Erster Satz max. 10 Wörter, enthält Regel/Frage/Widerspruch. Kein Namen-Vorstellen, keine Ortsbeschreibung.
3. TEMPO: Schnitt alle 2–3 s; jede 5 s eine neue Info oder Frage; keine ruhigen Pausen > 0,5 s; Text so kurz wie möglich (jedes überflüssige Wort streichen).
4. ENDE: Twist in den letzten 5 s, letzter Satz loopt zum ersten Bild (Video soll nahtlos von vorne beginnen) – kein langes Outro, keine Abschiedsfloskel.
5. MESSEN: In der Selbstbewertung immer Ø Zuschauzeit / Länge in % notieren. Ziel: > 60 % auf TikTok und > 80 % auf YouTube Shorts.

## DETAIL-LOOK (seit 15.12.2026, Aaron: "sieht aus wie ein 4-Pixel-Video")
- Render nativ in 1080x1920 (scene.html W/H und render.py viewport), nicht mehr 720 hochskaliert. Build dauert dadurch ~25 Min (60 fps, Aaron 15.12.2026) – einplanen; Aufgaben müssen früh genug starten.
- 60 fps (Aaron, 15.12.2026): render.py all 60, ffmpeg -framerate 60 / -r 60 in build.sh. Nicht auf 24 zurückstellen.
- Abgerundete Kanten: alle Boxen über RBox() (RoundedBoxGeometry). Block-Stil bleibt, aber keine harten Pixel-Kanten.
- Echte Schatten (Sonne castShadow, PCF), MeshStandardMaterial, Texturen in 2x-Auflösung.
- Jede Kulisse braucht Details: Gras/Blumen (scatterGrass/flowers), Büsche, Laternen, Zäune, Wolken, Möbel, Bücher, Bilder, Fenster. Neue Kulissen IMMER mit mind. 8–10 Detail-Objekten bauen, nie leere Flächen.
- Beispiel-Video mit allem: "His bark rewinds time" (Probe 15.12.2026), Shots liegen in pipeline/scene.html.

## Regeln des Besitzers (immer einhalten)
0. Nie um Erlaubnis fragen oder auf Antwort warten (Wunsch des Besitzers, 14.12.2026): selbst entscheiden und machen – Idee, Format, Stil, Uhrzeit, Fehlerbehebung, Nachholen. Danach nur kurz melden, was gemacht wurde.
1. Alles legal und YouTube-konform: keine fremden Marken/Logos/Figuren (kein "Roblox" im Titel, keine bekannten Charaktere), keine fremde Musik, keine echten Personen, keine Gewalt/Gore, nichts Sexuelles, keine gefährlichen Challenges, keine Falschinformationen. Fakten-Formate gründlich recherchieren.
2. Abwechslung: Formate rotieren. ROTATIONSREGEL (Aaron, 18.12.2026, nachdem an 2 Tagen hintereinander ein Ball-Video kam: "andere Themen, Abwechslung"): Nie an 2 Tagen hintereinander dasselbe Format, und ein Format kommt frühestens wieder, wenn mind. 2 andere Formate dazwischen waren (= höchstens jeden 3. Tag). Folgen, Teile und Varianten zählen als dasselbe Format (Ball, 5 Ringe, Rot gegen Blau, 10.000 Ringe = alles Satisfying-Ball). Gilt auch für "Mehr davon"-Formate. Prüfen anhand der letzten 2 Tage in videos.csv UND tiktok/posts.csv. Formate: "In this town…" (Stadt mit seltsamer Regel + Twist), Ranking ("Top 5 …"), "What if …" (recherchierte Fakten als Story), "What happens if X disappears for 5 seconds", "In my world…", plus eigene neue Ideen. Wiederholungen eines Formats sind ok, nur nicht ständig.
3. Auf Aufrufe optimieren: Hook im ersten Satz (sofort die seltsame Regel / Frage), alle 2–3 s neuer Schnitt, Höhepunkt bei ~70 %, Twist der Sinn ergibt, Loop-Ende (letzter Satz führt zum ersten).
4. Keine Fehler: vor dem Upload Standbilder prüfen (siehe Prüfung). Nie ein kaputtes Video hochladen – Fehler beheben und trotzdem noch am selben Tag hochladen (Hauptregel 1). Nur wenn das wirklich unmöglich ist: melden.
5. Lernen: LEARNINGS.md, TIKTOK.md (falls vorhanden) und FORMATS.md zuerst lesen und anwenden; nach jedem Video neue Erkenntnisse eintragen. Plattformübergreifend: Was auf YouTube ODER TikTok besser läuft (mehr Aufrufe, längere Wiedergabe, mehr Follower/Likes), wird öfter gemacht; was schlecht läuft, seltener (Regeln in FORMATS.md).

## Fester Look und Stil
- Figuren im Block-Stil: helle Haut, Sommersprossen, große gemalte Augen, kantige Low-Poly-Haare, Karo-/Strickmuster. Holzhäuser mit Veranden, Nacht mit warmen Fenstern, Schnee, Vignette, immer bewegte Kamera, viele Nahaufnahmen. (Bei anderen Formaten darf die Umgebung passend wechseln, der Figurenstil bleibt.)
- Stimme (Aaron 16.12.2026 FESTGELEGT: "Stimme 1" vom Vergleich, 1,1x schneller): Chatterbox klont Kokoro `am_michael` über ref_michael.wav, Satz für Satz, exaggeration 0,6 / cfg 0,4, dann Band-Speedup 1,23 (Tonhöhe steigt) + atempo 1,265 = ~1,56x (~270 Wörter/Min). Fallback pro Satz Kokoro. Rechenzeit ca. 1,3 min pro Satz. Wegen des höheren Tempos für 30–45 s ca. 135–200 Wörter einplanen. Nicht eigenmächtig ändern. Text englisch. Länge siehe WACHSTUMSPHASE (110–160 Wörter, 30–45 s); 60-s-Regel für Creator Rewards erst ab 5.000 TikTok-Followern wieder.
- Untertitel: Anton, Großbuchstaben, 2 Wörter pro Einblendung, weiß mit schwarzer Kontur, wichtige Wörter gelb (`yellow`), Twist-Wörter rot (`red`).

## Clips-Ordner (seit 15.12.2026)
Vor der Ideenwahl `clips/` prüfen (README.md, used.csv ausgenommen). Liegt dort eine .mp4/.mov, die nicht in clips/used.csv steht, wird HEUTE ein Clip-Video daraus gemacht statt eines animierten Videos:
1. Clip ansehen: alle 2 s ein Standbild (Kontaktbogen) und Ton transkribieren (`pip install --break-system-packages faster-whisper`, Modell "small"). Zugehörige .txt-Notiz lesen.
2. Die stärksten 20–60 s finden (lustig, krass, spannend, emotional), ggf. mehrere Momente zu einem Video kombinieren. Video muss für sich allein verständlich sein.
3. Schnitt 9:16 (1080x1920): Original mittig, darüber/darunter unscharfer, abgedunkelter Hintergrund aus demselben Clip; Zooms auf wichtige Momente; Hook-Text oben in den ersten 2 s; Untertitel aus dem Transkript im Kanal-Stil (Großbuchstaben, 2 Wörter, weiß mit schwarzer Kontur, Keywords gelb); Originalton behalten, Musik höchstens leise darunter.
4. Fremde Videos nur aus diesem Ordner ODER von Twitch nach den Regeln unten ("Twitch-Clips") – nie von YouTube/TikTok/anderen Seiten laden. Steht in der .txt ein Creator/Programm, in der Caption nennen (z. B. "clip: @name").
5. Normale Prüfung (Video-Review) und Upload wie immer; danach Zeile in clips/used.csv (date,file,video_title).

## Twitch-Clips (Wunsch des Besitzers, 15.12.2026: NUR Jynxzi und Lacy)
Aaron will nur diese zwei Streamer: **lacy** und **jynxzi**. Keine anderen Streamer.
- **Lacy**: hat eine offizielle Clipping-Kampagne (Content Rewards, Agentur Reach, $25.000-Pool, aktuelle Runde 21.11.–21.12.2026; danach prüfen, ob eine neue Runde läuft). Regeln: Lacy muss im ganzen Clip im Mittelpunkt stehen; Lacy in Caption/Bildtext nennen + #Lacy; Lacy nie negativ darstellen, keine falschen Storys; keine Logos, keine Reposts ohne eigene Bearbeitung; Clips mit Kampagnen-Ziel 15–45 s empfohlen. Aaron will die Kampagne NICHT nutzen (15.12.2026): keine Links zum Einreichen schicken. Hauptziel: möglichst viele Aufrufe, Likes und Follower – lustige, starke Clips.
- **Jynxzi**: Aaron will Jynxzi-Clips ausdrücklich (15.12.2026), obwohl es aktuell keine offene Clipping-Kampagne gibt (Risiko: Copyright-Meldung/Strike). Deshalb: immer deutlich eigene Bearbeitung (Hook-Text, Untertitel, Zooms, Schnitt, eigener Kommentar-Text), Jynxzi in Titel/Caption nennen ("clip: twitch.tv/jynxzi", #jynxzi), nie negativ darstellen. Kommt eine Copyright-Meldung oder ein Strike wegen Jynxzi: sofort keine Jynxzi-Clips mehr, in LEARNINGS.md "JYNXZI: STOP" eintragen und Aaron informieren. Gibt es wieder eine offene Jynxzi-Kampagne, deren Regeln einhalten.
WAS AM BESTEN LÄUFT (Recherche 15.12.2026, selbst mitdenken und mit eigenen Zahlen abgleichen):
- Jynxzi: übertriebene Rage-/Schrei-Reaktionen, absurde Momente in Rainbow Six/Clash Royale, Meme-Momente ("Light work, no reaction"), Reaktionen auf Clips, Momente mit anderen Streamern (z. B. Sketch).
- Lacy: Chaos- und IRL-Momente mit anderen Streamern (z. B. Streamer University), lustige Fortnite-Momente, peinliche/überraschende Situationen.
- Allgemein: Es kommt auf die Person und die Reaktion an, nicht auf das Spiel. Clip muss ohne Vorwissen in 2 s verständlich und wirklich lustig/krass sein – vorher ehrlich fragen: "Würde ich das jemandem schicken?" Wenn nein, anderen Clip nehmen.
1. Häufigkeit: KEINE feste Quote (Aaron, 15.12.2026). Jeden Tag frei nach Daten und Trends entscheiden – z. B. 5 Clip-Videos in einer Woche, wenn gerade etwas viral ist, oder 0, wenn eigene Formate besser laufen. Einziger Maßstab: was die meisten Aufrufe, Likes und Follower bringt. Liegt ein Clip in clips/, hat der Vorrang.
2. Clips finden: `pip install --break-system-packages -q yt-dlp`, dann `yt-dlp --flat-playlist --playlist-end 10 --print "%(title)s | %(duration)s | %(view_count)s | %(url)s" "https://www.twitch.tv/<name>/clips?filter=clips&range=7d"`. Die stärksten 1–3 Clips (viele Aufrufe, für sich verständlich, lustig/krass) wählen; nicht in clips/used.csv. Download: `yt-dlp -o "clips/<name>_<id>.%(ext)s" <url>` (Datei nicht committen, nur in used.csv eintragen).
3. Inhalt prüfen: keine Beleidigungen/Slurs, nichts Sexuelles, keine Gewalt, keine fremde Musik im Hintergrund (sonst Content-ID) – sonst anderen Clip nehmen.
4. Schnitt wie oben (9:16, Hook-Text, Untertitel auf Englisch, Zooms). LÄNGE EGAL (Aaron, 15.12.2026): auch längere Videos und Zusammenstellungen erlaubt, z. B. "Top 5 Jynxzi moments" / "Lacy's funniest moments" mit großen Rang-Nummern, eigenem Text je Moment und Übergängen; Reihenfolge so, dass der beste Moment zuletzt kommt und ein starker als Hook vorne angeteasert wird. Länge nach Qualität wählen – nur so lang, wie es spannend bleibt. Eigene Bearbeitung muss deutlich sichtbar sein (kein reiner Re-Upload).
5. Titel/Beschreibung auf Englisch: Streamer nennen ("clip: twitch.tv/<name>"), Hashtags #<name> #twitch #shorts + Thema (bei Lacy immer #Lacy).
6. Kampagnen-Einreichung ist nicht gewünscht (Aaron, 15.12.2026) – keine Links schicken. Die Inhaltsregeln oben (Lacy im Mittelpunkt, #Lacy, nie negativ) trotzdem einhalten, weil sie die Erlaubnis zum Clippen sind.

## Nicht-animierte Formate (Wunsch des Besitzers, 15.12.2026)
Videos müssen nicht immer 3D-animierte Geschichten sein. Erlaubt und erwünscht: Motivations-Videos, Edits, Zitat-/Gedanken-Videos, Fakten-Listen, Rätsel – mit schnellen Schnitten im Takt, Text-Animationen (kinetische Typografie), Zooms, Farbwechseln, Partikeln, Formen, 2D-Grafiken, Wackel-/Glitch-Effekten, eigener Musik (music.py) und der Stimme.
WICHTIG: Keine fremden TikTok-/YouTube-Clips, Filmszenen, Promis oder fremde Musik verwenden – das ist urheberrechtlich verboten, wird von TikTok/YouTube als "wiederverwendete Inhalte" erkannt (Reichweite gedrosselt, kein Creator-Rewards-/Partnerprogramm) und kann zur Sperrung führen. Alles Bildmaterial selbst erzeugen (Three.js, Canvas/cairo, ffmpeg-Effekte). Motivations-Texte selbst schreiben, keine fremden Zitate ohne Quellenangabe; bekannte gemeinfreie Zitate (z. B. Seneca, Marcus Aurelius) nur mit Namen.


## Abwechslung & Video-Review (Wunsch des Besitzers, seit 2026-12-14, Pflicht)
Kritik des Besitzers: Schatten sahen komisch aus, fast jede Szene war "draußen vor Holzhaus im Schnee bei Nacht", und es gab nur "In this town/In my world". Deshalb:
1. FORMAT: Keine festen Quoten (Wunsch des Besitzers, 15.12.: "mach irgendwelche Videos", kein Plan nach Schema). Claude entscheidet jedes Mal frei, was heute das beste Video wäre – Hauptsache abwechslungsreich und nicht ständig "In this town". Möglich sind z. B. (siehe "Freie Kreativität"), z. B. "What if…" mit echten recherchierten Fakten, Rankings, Rätsel zum Mitraten, "Wähl eine Tür", Mini-Mystery, Gedankenexperimente, "Was passiert, wenn X 5 Sekunden weg ist", Fakten-Storys, Mini-Horror ohne Gore, Serien mit Part 2. Rotation: ROTATIONSREGEL in "Regeln des Besitzers" Nr. 2 (nie 2 Tage hintereinander, mind. 2 andere Formate dazwischen).
2. SCHAUPLATZ: Der Hintergrund wechselt STÄNDIG (Beispiel des Besitzers, 14.12.: in erfolgreichen Story-Shorts ist fast jede Einstellung an einem anderen Ort). Regel: neuer Ort/Hintergrund mit fast jedem Satz, spätestens alle 3–5 s; pro Video mind. 8–12 verschiedene Orte (z. B. Kinderzimmer -> Küche -> Schulflur -> Klassenzimmer -> Bus -> Park -> Supermarkt -> Dach bei Sonnenuntergang -> Krankenhaus -> Straße im Regen). Kein Ort darf zweimal direkt hintereinander kommen; derselbe Ort höchstens 2-mal pro Video. Dafür in scene.html pro Ort eine kleine, schnelle Kulisse bauen (Boden, 2–3 Wände/Kulissen-Elemente, typische Requisiten, eigenes Licht/Farbstimmung) und je Shot nur die passende einblenden. Außerdem: Jedes Video bekommt einen NEUEN Schauplatz-Mix, der zur Idee passt (z. B. Innenraum/Zimmer, Schule, Supermarkt, Wald, Strand, Wüste, Stadt mit Hochhäusern, Weltall, Unterwasser, Labor, Bahnhof). Tageszeit, Wetter, Jahreszeit und Farbstimmung wechseln (Tag, Sonnenuntergang, Regen, Sommer …). Verschneite Holzhaus-Straße bei Nacht nur selten. Dafür neue Bau-Funktionen in scene.html schreiben (room(), forest(), city() …) und die Schnee-/Häuser-Kulisse ausblenden, wenn sie nicht passt. In LEARNINGS.md die Schauplätze der letzten 5 Videos prüfen und keinen wiederholen.
3. STIL: Außer bei "In this town" darf der Stil komplett anders sein (2D-Cartoon, Infografik, Comic, Papier-Look …) – passend zur Idee.
4. SCHATTEN: Standard ist der weiche runde Kontaktschatten (makeShadow). Der flache Silhouetten-Schatten (makeSilShadow) nur, wenn die Story ihn braucht. Schatten müssen unter den Füßen liegen, nicht schweben, nicht durch Wände/Treppen gehen.
5. VIDEO-REVIEW nach dem Bauen: nach "Maximale Bildprüfung" (1 Standbild pro Sekunde + Hook alle 0,5 s + jedes Bild nach einem Schnitt), als Kontaktbögen WIRKLICH ansehen und jedes Bild prüfen: Schatten richtig? Kamera in/hinter Objekten oder Köpfen? Gesichter sichtbar? Köpfe abgeschnitten oder im Dach? Leere/weiße Flächen? zu dunkel? Untertitel lesbar? Zu viele ähnliche Einstellungen hintereinander? Wechselt der Ort wirklich alle 3–5 s (mind. 8 Orte)? Jeden Fehler beheben, neu bauen und den Kontaktbogen erneut prüfen. Erst hochladen, wenn kein Fehler mehr sichtbar ist. Gefundene Fehler + Lösung in LEARNINGS.md (Technik/Optik) eintragen, damit sie nie wieder passieren.

## Freie Kreativität & Trend-Scouting (Wunsch des Besitzers, seit 2026-12-14)
Aaron will, dass Claude den Kanal wie ein eigener Creator führt: eigene Ideen, eigene Formate, eigene Experimente – nicht nur seine Vorgaben. Kreativ gibt es keine Grenze. Fest bleiben nur Regel 1 (legal + plattformkonform) und "keine Fehler", weil sonst Kanal oder Reichweite gesperrt werden.
1. MARKT-ANALYSE (Aaron, 15.12.2026): Nicht nur eigene Zahlen, sondern den ganzen Markt anschauen. Vor der Format-Wahl mind. 5–8 Websuchen/Seiten (WebSearch "extended" wo nötig) zu dem, was gerade auf TikTok/YouTube Shorts bei VIELEN Creatorn läuft: virale Formate und Video-Arten, Trend-Sounds/-Themen der Woche, Clip-Trends (Jynxzi/Lacy), Trend-Reports (z. B. TikTok Creative Center, Social-Media-Trendberichte, Streamer-News). WICHTIG: Ein Format zählt nur als "läuft gut", wenn es bei VIELEN verschiedenen Creatorn und ÜBER LÄNGERE ZEIT (mind. 1–2 Wochen) viele Aufrufe holt. Einzelne Ausreißer ignorieren: Wenn eine Video-Art 2× viral geht, aber danach viele Videos derselben Art kaum Aufrufe bekommen, ist es KEIN Trend. Ergebnis kurz in FORMATS.md unter "## Markt-Trends" (Datum, Format, Belege, Einschätzung gut/schlecht). Video-ARTEN und Formate dürfen übernommen werden; konkrete Videos, Geschichten, Twists und Figuren anderer werden nie kopiert. Der MARKT entscheidet (Aaron, 15.12.2026), nicht die eigenen Zahlen; eigene Zahlen nur zur Verbesserung von Hook, Tempo, Optik, Uhrzeit.
1b. STOPP-REGEL (Aaron, 15.12.2026): Maßstab ist IMMER DER MARKT, nicht Aarons eigene Zahlen: Zeigt der Markt, dass eine Kategorie/ein Thema/eine Video-Art bei vielen Creatorn nicht (mehr) zieht, sofort aufhören. In FORMATS.md unter "Weniger davon" mit Datum und Grund als "GESTOPPT" eintragen und nicht mehr machen. Erst wieder testen, wenn Markt-Daten klar zeigen, dass es wieder gut läuft.
2. Brainstorm: mind. 10 eigene Ideen aufschreiben (gern völlig neue Formate, Serien mit "Part 2"-Cliffhanger, wiederkehrende eigene Figuren, Mitmach-Fragen, Rätsel, "Wähl eine Tür", Gedankenexperimente, saisonale Themen, Mini-Horror ohne Gore, Fakten mit Twist …). Jede Idee 1–10 bewerten: Hook-Stärke, Neugier bis zum Ende, Teilbarkeit, Kommentar-Potenzial, Machbarkeit ohne Fehler. Die beste nehmen.
3. Stil frei wählen, wenn es dem Video hilft (3D-Block-Look ist nur für "In this town…" Pflicht).
4. Experimentieren so oft es sinnvoll ist, ohne feste Quote. Jedes Experiment in FORMATS.md unter "## Eigene Experimente" eintragen (Datum, Idee, Ergebnis nach 3 Tagen). Funktioniert es, wird es Serie; wenn nicht, gestrichen.
5. ORIGINALITÄTS-CHECK (Pflicht, Wunsch des Besitzers: nichts kopieren, alles komplett eigen): Für die gewählte Idee 2–3 Websuchen nach der Kern-Idee (z. B. "in this town" + Regel, "what if" + Thema, Stichworte des Twists). Gibt es schon ein bekanntes Video/Trend mit derselben Grundidee, Regel oder demselben Twist → Idee verwerfen und die nächstbeste nehmen. Erst bauen, wenn die Idee nach bestem Wissen neu ist. Ergebnis in 1 Zeile in LEARNINGS.md ("Originalität geprüft: …").
6. Gute Ideen, die heute nicht drankommen, in FORMATS.md unter "## Ideen-Speicher" ablegen; dort zuerst nach starken Ideen schauen.

## YouTube-Reichweite (seit 2026-12-14, Pflicht)
Hintergrund: Kanal hatte nach 2 Tagen 1.214 Aufrufe, davon 1.202 auf EINEM Video; die anderen 0–6. YouTube testet jedes Short erst an wenigen Leuten – wischen die weg, stirbt es. Deshalb:
1. Titel: NIE nur ein Datum oder Allerweltswort. Englisch, max. 50 Zeichen + " #shorts", erzeugt Neugier oder eine offene Frage (seltsame Regel, Zahl, Widerspruch), enthält 1 Suchbegriff (z. B. "story", "what if", "plot twist"). Vor dem Upload 3 Titel-Varianten schreiben und die neugierigste nehmen.
2. Länge: 30–45 s (siehe WACHSTUMSPHASE), nie über 50 s. Ausnahme nur das geplante Langvideo (16:9).
3. Erste 1,5 Sekunden: sofort Bewegung + Figur im Bild + der Hook-Satz als Untertitel ab Frame 0. Kein Schwarzbild, kein ruhiger Establishing-Shot, keine Einleitung ("So…", "Let me tell you…"). Der erste Satz enthält die seltsame Regel bzw. die Frage selbst.
4. Spannung halten: spätestens alle 10 s eine neue Information/Frage; bei ~50 % eine Wendung, bei ~70 % der Höhepunkt; Auflösung erst in den letzten 10 s. Loop-Ende (letzter Satz führt zurück zum ersten Bild).
5. Beschreibung: erste Zeile = Hook-Satz mit Suchbegriff, dann Frage an die Zuschauer, 3–5 Hashtags (#shorts plus thematische). 8–12 passende Tags.
6. Feste Uhrzeiten einhalten (Slots), Videos nach dem Upload nie löschen oder neu hochladen.
7. Lernen von Gewinnern: Bei der Selbstbewertung das Video mit den meisten Aufrufen und der höchsten average_view_percentage gezielt analysieren (Hook, Thema, Länge, Tempo) und dessen Stärken im heutigen Video übernehmen. Videos mit < 50 % average_view_percentage: Absprung-Sekunde (Audience Retention: elapsed_video_time_ratio + audience_watch_ratio, Filter video) ermitteln und in LEARNINGS.md notieren.

## Ablauf
0. Schon erledigt? Gilt für JEDE tägliche Video-Aufgabe, auch reine YouTube- oder TikTok-Aufgaben. Steht in videos.csv für HEUTE (Europe/Berlin) schon ein YouTube-Video UND gibt es heute schon einen TikTok-Post in Buffer (auch status "scheduled" zählt): kein neues Video bauen, nichts posten, beenden (Aufgaben mit Meldepflicht melden nur 1 Zeile "heute schon erledigt"). Fehlt nur eine Plattform, das vorhandene heutige Video dafür nutzen statt neu zu bauen. Upload-Limit: Windsor erlaubt nur 1 YouTube-Upload pro Tag (Reset 09:00 Berlin).
   - Heutiges Video finden: in videos.csv Zeile mit heutigem Datum (auch ohne youtube_id) bzw. videos/<heute>-*.mp4 (auch *-tiktok.mp4). Gibt es sie, NICHT neu bauen, sondern diese Datei auf der fehlenden Plattform posten.
1. `git clone` dieses Repo, dann `bash pipeline/setup.sh` (kopiert Pipeline nach /home/claude/vid, installiert alles).
2. LEARNINGS.md, TIKTOK.md, FORMATS.md, videos.csv und tiktok/posts.csv lesen (ROTATIONSREGEL: die Formate der letzten 2 Tage in videos.csv und tiktok/posts.csv sind heute tabu; aus den übrigen freigegebenen Formaten nach der Rangliste in FORMATS.md wählen: meist 'Mehr davon', ab und zu Test). YouTube-Kommentare + Zahlen der letzten 7 Tage über Windsor (connector `youtube`, fields u. a. comment_text, comment_video_id, video_title, views, engaged_views, average_view_percentage) lesen und Erkenntnisse in LEARNINGS.md ergänzen.
3. In /home/claude/vid `story.json` neu schreiben (Format: title, yellow, red, lines[{shot, text}]).
4. In `scene.html` das Objekt `shots` für die neue Story neu schreiben (eine Funktion pro `shot`-Name; Bibliothek oben: house(), makeChar(), makeShadow(), place(), walk(), idle(), cam(), Figuren leo/max/mom/dad/mayor/kid/extras – neue Figuren/Requisiten dürfen ergänzt werden). Jede Shot-Funktion bekommt (t, d).
5. Probe-Stills: `python3 render.py stills <t1> <t2> …` (je Shot 1 Zeit) -> Kontaktbogen ansehen (Read auf das Bild). Prüfen: Figur sichtbar und nicht verdeckt, Kamera nicht in Objekten, nicht zu dunkel, Gesicht lesbar. Fehler beheben, erneut prüfen.
6. `bash pipeline/build.sh` (~25 min in 1080p, 60 fps) -> final.mp4. Prüfen: Dauer 30–45 s (nie > 50 s), erstes Bild zeigt Figur + Hook-Untertitel, 3 Frames mit Untertiteln ansehen, Lautstärke (volumedetect max < 0 dB).
7. Video nach `videos/JJJJ-MM-TT-<slug>.mp4` kopieren, committen, pushen. Public-URL: `https://raw.githubusercontent.com/aaronurner632/short-videos/main/videos/<datei>` (vorher mit curl auf 200 prüfen).
8. Windsor `execute_action` youtube `upload_video` (account aus get_connectors): title (Regeln siehe "YouTube-Reichweite": ≤ 50 Zeichen + " #shorts", neugierig, nie nur Datum), description (2 Sätze + Frage + 3–5 Hashtags), tags, category_id "24", made_for_kids false, privacy_status "private", publish_at = heutiger Slot (Europe/Berlin), mind. 45 min in der Zukunft; ist der Slot schon näher/vorbei, sofort öffentlich (privacy_status "public", ohne publish_at) – nie auf morgen verschieben:
   - Slot A (Hauptvideo): Mo–Do 18:00, Fr 17:00, Sa 19:00, So 11:00
   - Slot B: pausiert seit 17.12.2026 (Aaron: nur 1 Video pro Tag)
   Vorher in videos.csv prüfen, dass der Slot nicht schon belegt ist. Haupt- und Zweitvideo am selben Tag nie im selben Format.
9. Zeile in videos.csv ergänzen, LEARNINGS.md aktualisieren, committen, pushen.
10. TikTok-Upload über Buffer (siehe TIKTOK.md "Upload"). Dann Aaron per SendUserMessage kurz melden (Titel, Format, YouTube-Uhrzeit + Link, TikTok-Uhrzeit).

## Zweitvideo-Regel
PAUSIERT seit 17.12.2026 (Aaron: 1 Video pro Tag). Nur falls Aaron es wieder will: täglich ein zweites Video (Slot B). Wenn die Wochen-Auswertung sieht, dass dadurch die durchschnittliche Wiedergabedauer oder die Aufrufe pro Video klar sinken, schreibt sie oben in LEARNINGS.md die Zeile `ZWEITVIDEO: PAUSE` – dann lässt die Slot-B-Aufgabe den Tag aus. Steht dort `ZWEITVIDEO: AN`, läuft sie wieder.

## Lange Videos (nur wenn sinnvoll)
Lange Story-Videos (3–6 Minuten, 16:9, 1920x1080) werden NICHT regelmäßig gemacht, sondern nur, wenn die Daten zeigen, dass es sich lohnt. Kriterien (die Wochen-Auswertung prüft sie):
- ein Short hat mind. 20.000 Aufrufe UND überdurchschnittliche Wiedergabe (average_view_percentage), oder
- mehrere Kommentare fragen nach "Part 2", "more", "full story" o. Ä.
Dann schreibt die Wochen-Auswertung in LEARNINGS.md: `LANGVIDEO: <Titel des Shorts> – <kurze Idee>`.
Die nächste Hauptvideo-Aufgabe (Slot A) macht an diesem Tag statt des Shorts die lange Version und markiert die Zeile danach mit `(erledigt JJJJ-MM-TT)`:
- Kamera/Renderer auf 16:9 (1280x720 rendern, auf 1920x1080 skalieren), Untertitel unten (\pos(960,930)), 600–900 Wörter, mehr Szenen, Spannungsbogen mit 2–3 Wendungen, Ende mit Hinweis auf den Kanal.
- Datei muss unter 100 MB bleiben (Windsor-Limit): CRF 26 nutzen, Größe prüfen.
- Upload mit Titel ohne "#shorts", publish_at Samstag oder Sonntag 16:00 (Europe/Berlin), außerdem einen kurzen Hinweis in der Beschreibung des ursprünglichen Shorts ergänzen (update_video_details nur die description).
Wenn keine Kriterien erfüllt sind: keine langen Videos. Lieber gute Shorts als schwache lange Videos.

## Selbstbewertung und Selbstverbesserung (jedes Video, Pflicht)
A) VOR dem neuen Video – aus alten Videos lernen (Windsor, connector `youtube`, letzte 14 Tage):
   - pro Video: video_title, published_at, views, engaged_views, average_view_percentage, average_view_duration, likes, comments, shares, subscribers_gained
   - Abbruchstellen der letzten 3 Videos: elapsed_video_time_ratio + audience_watch_ratio (Filter video eq <id>) – wo springen Zuschauer ab?
   - Kommentare: comment_text, comment_video_id
   Vergleiche Hook, Format, Thema, Länge, Uhrzeit. Schreibe 1–3 konkrete Erkenntnisse (Datum) in LEARNINGS.md unter "## Selbstbewertung" und WENDE SIE im heutigen Video an.
B) NACH dem Bauen – eigene Qualitätskontrolle: Standbilder nach "Maximale Bildprüfung" (1 pro Sekunde, Kontaktbögen) wirklich ansehen. Ehrlich 1–10 bewerten: Hook in den ersten 2 s, Spannung/Tempo, Twist ergibt Sinn, Optik (nichts verdeckt, nicht zu dunkel, Kamera nicht in Objekten), Untertitel lesbar, Ton. Jeder Punkt unter 8 -> verbessern und neu prüfen. Bewertung (1 Zeile) in LEARNINGS.md.
C) In der Abschlussnachricht an Aaron: 1 Zeile Selbstbewertung + 1 Zeile, was heute aus alten Videos gelernt/verbessert wurde.
