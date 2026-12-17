# TikTok-Notizen

LÄNGE (15.12.2026): WACHSTUMSPHASE in PIPELINE.md gilt – Ziel 30–45 s, max. 50 s, Asset-Prüfung durationMs > 25000 statt > 60000. Grund: Ø Zuschauzeit nur ~14 s bei 67-s-Videos. Ab 5.000 Followern wieder > 60 s testen.
UHRZEIT: Nie nach 22:00 posten (14.12. lief 23:13 = 0 Reichweite).

ECHTE-CLIP-MEMES (Aaron, 16.12.2026): Aaron will auf TikTok auch Memes aus echten Clips statt KI-Animation (nur TikTok, nicht YouTube). Nur legale Quellen: NASA-Mediathek (images-api.nasa.gov, gemeinfrei, Download klappt) und Aarons eigene Clips (clips/). KEINE Film-/Serien-Clips (z. B. Disney/Marvel/Captain America) herunterladen – auch nicht, wenn Aaron sagt, es muss nicht legal sein. Format: weißer Textbalken oben (Liberation Sans Bold, schwarz), Clip darunter, 8–12 s, Pointe auf einem Schnitt mit Sound (Kratzer, Knall, traurige Posaune). Für Memes gilt die 30–45-s-Regel nicht; Asset-Prüfung dann durationMs > 5000. Beispiel: videos/meme-2026-12-16-day-ruined.mp4 (Saturn V + Orion AA-2, NASA).
EXTRA-POST: meme-2026-12-16-day-ruined.mp4 wird am 17.12.2026 ca. 20:40 aus dem Chat gepostet (erst nach der 20-Uhr-Kontrolle, damit sie Slot A nicht mit dem Meme verwechselt). Nicht als Slot-A-Video verwenden.

## Läufe
Jede TikTok-Aufgabe hängt hier beim Start eine Zeile an und ergänzt sie nach jedem Hauptschritt (Idee, Stimme, Render, Prüfung, Upload, fertig ✅ / abgebrochen ❌ + Grund).
SEIT 17.12.2026 (Aaron): Es gibt kein separates TikTok-Video und keine TikTok-Kontrolle mehr. "Tägliches Video (YouTube + TikTok)" (9:23) postet DASSELBE Video auf beiden Plattformen; die 0-Uhr-Aufgabe kontrolliert. NIE DOPPELT POSTEN: vor jedem create_post list_posts prüfen.
- 2026-12-17 07:54 Chat-Session: Ball-Video "Will it escape?" (von Aaron freigegeben) für 19:00 geplant (Buffer-Post 6b23871cb22d0a9fb252508f) ✅ – heute KEIN weiteres Slot-A-Video bauen oder posten (PIPELINE.md Schritt 0). Das Meme um 20:40 bleibt ein Extra-Post.

## Upload (TikTok)
- Buffer, Organisation "6b1eb2ac77cc36a7485b8ed5", Kanal "6b1eb453ce80d47a499db64f" (ray.may09). Direkter Upload an uploads.buffer.com ist gesperrt – nicht versuchen.
- upload_asset mit url "https://raw.githubusercontent.com/aaronurner632/Short-videos/main/videos/<datei>" und name "<datei>"; list_assets bis "ready"; durationMs > 25000 (Memes > 5000) und 1080x1920 prüfen.
- create_post: schedulingType "automatic", mode "customScheduled", dueAt = heutige TikTok-Uhrzeit (UHRZEITEN SLOT A unten, sonst Mo–Do 19:00, Fr 20:00, Sa 20:00, So 10:00; ISO mit Offset). Liegt sie < 30 Min in der Zukunft oder ist vorbei: mode "shareNow" (nie nach 22:00 – dann morgen 19:00 planen und melden). assets [{video:{id, metadata:{thumbnailOffset}}}], metadata.tiktok {title, isAiGenerated false bei stilisiertem Look, true nur bei realistischen Menschen/Szenen}.
- Caption: kurz, englisch, 1–2 Suchbegriffe, echte Frage, "Follow for a new story every day 🔔", 3–5 Hashtags. Bei Fehler einmal neu versuchen, sonst Aaron melden + Datei per SendUserFile.

## Ausfälle
- 2026-12-16: Tägliche Aufgabe (9:23) endete erneut still ohne Post. Slot-A-Video kam erst 20:10 (shareNow, "Our Christmas tree grows every time someone lies", dasselbe Video wie YouTube) statt 19:00. Aufgaben wurden am 16.12. ~20:20 mit MELDEPFLICHT neu angelegt; ab 17.12. muss hier unter "## Läufe" jeder Lauf sichtbar sein.
- 2026-12-14: Tägliche Aufgabe (9:23) und Nachhol-Aufgabe (20:18) endeten beide ohne Video, ohne Upload, ohne Meldung (Ursache nicht sichtbar). Video im Chat von Hand gebaut und 23:13 veröffentlicht. Seit 15.12. kontrolliert "TikTok-Upload-Kontrolle" (11:10) jeden Tag und holt fehlende Videos nach.
- 2026-12-15: Netzwerktest nach Freigabe "vollständig": Proxy lässt alle Hosts durch (keine Proxy-403 mehr). YouTube-Download ❌ ("Sign in to confirm you're not a bot", braucht Cookies), Twitch/TikTok/Pexels Startseiten 403 von CDN bzw. Cloudflare-Bot-Schutz, nicht vom Proxy.
- 2026-12-15: Twitch-Download ✅ (yt-dlp, Top-Clip 720p, 34 MB). YouTube ❌ auch mit anonymen Browser-Cookies (erst ok, dann 429 + Bot-Sperre) – braucht Cookies eines eingeloggten Kontos + JS-Runtime (deno). Pexels: API-Schlüssel von Aaron nötig.
- 2026-12-15: deno installiert, YouTube erneut mit anonymen Cookies ❌ – YouTube sperrt die Cloud-IP jetzt komplett (403). Nur mit Login-Cookies (Zweitkonto) eventuell möglich.

## Selbstbewertung
- 2026-12-17 (Nacht-Check, Windsor): Unsere animierten TikToks seit 14.12. zeigen 0 Aufrufe (Snow 14.12. 23:11, Motivation 15.12. 19:05, Christmas-Tree 16.12. 20:10); nur Porch-Light (13.12.) hat 508. Retention Christmas-Tree: alle Zuschauer nach Sek. 1–2 weg (sehr kleine Stichprobe). Ursache unklar (Daten-Fehler, Prüfung durch TikTok oder schwacher Hook) – Aaron soll in der App nachsehen. Folgerung: Frame 0 braucht Bewegung + großen Hook-Text, keine ruhige Totale.
- 2026-12-17: Aarons eigener Meme-Post (in der App, 16.12. 21:13, Film-Clip, 24 s) holte in ~3 Std. 215 Aufrufe, 31 Likes, 2 Follower (die ersten Follower des Kontos) – aber 47 % weg bei Sek. 4, 84 % bei Sek. 8. Folgerung: kurze Memes ziehen auf diesem Konto mehr als unsere animierten Storys; ECHTE-CLIP-MEMES (nur legale Quellen) bleiben Test-Richtung, Memes 8–12 s halten (Pointe vor Sek. 8). Film-Clips machen wir trotzdem NICHT (Regel oben).
- 2026-12-14 "Snow only falls on lonely people" (68 s, In this town, 3D-Block): Hook 8, Tempo 8, Twist 9, Optik 8, Untertitel 9, Ton 9 (max -1 dB). Originalität per Websuche geprüft: kein bekanntes Video mit dieser Idee.
- Gefundene Fehler: Kamera in Dach der Südhäuser (z 11–17 meiden), Figuren auf Veranda ragen ins Verandadach (Figuren VOR die Veranda stellen), Sitz-Pose funktioniert nicht (stehen lassen), headPos(c, -0.3) bei kleinen Figuren = Hals -> Kamera im Körper.
