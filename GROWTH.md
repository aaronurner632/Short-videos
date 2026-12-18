# Wachstums-Handbuch: mehr Aufrufe mit Shorts (Recherche 13.12.2026)

Vor jedem Video lesen. Ca. alle 4 Wochen neu recherchieren (Websuche: "YouTube Shorts algorithm", "TikTok algorithm", "Shorts retention benchmark") und diese Datei aktualisieren.

## Wie der Algorithmus entscheidet
- YouTube testet jedes Short erst bei einer kleinen Gruppe und misst vor allem: schauen sie oder wischen sie weg (Viewed vs. Swiped Away) und wie lange sie bleiben (Average View Duration / % angesehen). Gute Werte -> größeres Publikum, schwache -> Verbreitung stoppt. (vidIQ)
- Shorts werden gewischt, nicht geklickt: Klickrate/Thumbnail ist bei Shorts kein Ranking-Faktor. Der Hook ist alles. (CoSchedule)
- Richtwerte (von Creatorn, nicht offiziell von YouTube): Viewed vs. Swiped Away 70–80 %+, durchschnittlich angesehen ~70–80 %+. vidIQ-Shorts liegen bei ~74 % angesehen.
- Teilen > Kommentare > Likes. Wiederholtes Anschauen (Loop) ist ein starkes Signal. (dev.to Clamper)
- TikTok: Watch Time + Abschlussrate am stärksten, dann Shares und Saves, dann Likes. Ziel ~70 % Abschlussrate. Zuerst wird das Video bestehenden Followern gezeigt; deren Reaktion entscheidet über die Ausweitung. (Hootsuite, Toptal, SocialPilot)
- Viele Shorts posten zahlt sich aus: Kanäle mit 200+ Shorts wachsen laut einer Analyse von 35 Mrd. Shorts-Aufrufen konstanter. (vidIQ/Fliki)

## Regeln für jedes Video (daraus abgeleitet)
1. Erste 1–2 Sekunden: sofort Spannung. Erster Satz = die seltsame Regel / die Frage / die Behauptung. Erstes Bild = Nahaufnahme mit Bewegung, nie ein ruhiges Startbild, kein Intro, kein Logo.
2. Tempo: alle 3–5 s neuer Schnitt oder neue Information, keine Pausen ohne Inhalt.
3. Payoff: Höhepunkt bei ~70 %, Twist der Sinn ergibt, Ende führt zum Anfang zurück (Loop -> Rewatches).
4. Teilbarkeit: Ideen wählen, die man einem Freund schicken will ("das musst du sehen"), überraschend/unerwartet, emotional.
5. Kommentare anstoßen: am Ende eine echte Frage ("Would you use your 7 words?").
6. Länge: siehe WACHSTUMSPHASE in PIPELINE.md (30–45 s, max. 50 s; 60+ s erst wieder ab 5.000 TikTok-Followern).

## Gegen Monetarisierungs-Verlust (WICHTIG)
- YouTube monetarisiert keine "generic or repetitive content": Videos, die wie aus einer Vorlage aussehen oder sich beim Durchschauen mehrerer Videos des Kanals gleich anfühlen – ausdrücklich auch CGI-/KI-/Template-Videos mit wenig Abwechslung. (Tubefilter, TechCrunch, Juli 2026)
- Deshalb: jedes Video mit eigener Erzählung, eigenem Schauplatz/Licht/Requisiten, eigener Musik-Stimmung, eigenem Kamera-Rhythmus. Nicht dieselben Shots/Struktur wiederverwenden. Formate rotieren. Lieber weniger, aber bessere Videos.
- KI ist erlaubt, solange jedes Video echten, eigenständigen Unterhaltungswert hat.
- Keine fremden Clips, keine Wasserzeichen anderer Plattformen.

## Musik
- KEINE bekannten/viralen Songs einbauen (Urheberrecht -> Content-ID-Ansprüche, Einnahmen gehen an Rechteinhaber oder Sperre).
- Stattdessen eigene, mit pipeline/music.py komponierte Musik (gehört dem Kanal), leise und automatisch unter der Stimme abgesenkt (Ducking). Pro Video Tempo/Tonart/Stimmung variieren.
- Hinweis an Aaron: Trend-Sounds kann man nur in der TikTok-/YouTube-App selbst lizenzfrei hinzufügen.

## Titel, Beschreibung, Hashtags, Tags
- Titel: kurz, neugierig, mit Suchbegriff (z. B. "In my world…", "What if…"), max. ~60 Zeichen + " #shorts".
- Beschreibung: 2 Sätze mit Suchbegriffen + Frage an Zuschauer + 3–6 passende Hashtags (#shorts, Format-Hashtag, Genre). Nie mehr als 15 Hashtags (YouTube ignoriert dann alle).
- Tags: 8–12 passende Begriffe (Format, Genre, Thema).
- Kategorie 24 (Entertainment).

## Kanal-Profil (Aaron muss das in YouTube Studio selbst setzen, per API nicht möglich)
- Stand 19.12.2026: Kanalname "MrPooper", keine Kanalbeschreibung.
- Klarer Name, Profilbild und Banner im Block-Stil, Beschreibung mit Suchbegriffen: was der Kanal bietet + wie oft neue Videos kommen.
