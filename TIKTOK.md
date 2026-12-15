# TikTok-Notizen

LÄNGE (15.12.2026): WACHSTUMSPHASE in PIPELINE.md gilt – Ziel 30–45 s, max. 50 s, Asset-Prüfung durationMs > 25000 statt > 60000. Grund: Ø Zuschauzeit nur ~14 s bei 67-s-Videos. Ab 5.000 Followern wieder > 60 s testen.
UHRZEIT: Nie nach 22:00 posten (14.12. lief 23:13 = 0 Reichweite).

## Ausfälle
- 2026-12-14: Tägliche Aufgabe (9:23) und Nachhol-Aufgabe (20:18) endeten beide ohne Video, ohne Upload, ohne Meldung (Ursache nicht sichtbar). Video im Chat von Hand gebaut und 23:13 veröffentlicht. Seit 15.12. kontrolliert "TikTok-Upload-Kontrolle" (11:10) jeden Tag und holt fehlende Videos nach.
- 2026-12-15: Netzwerktest nach Freigabe "vollständig": Proxy lässt alle Hosts durch (keine Proxy-403 mehr). YouTube-Download ❌ ("Sign in to confirm you're not a bot", braucht Cookies), Twitch/TikTok/Pexels Startseiten 403 von CDN bzw. Cloudflare-Bot-Schutz, nicht vom Proxy.
- 2026-12-15: Twitch-Download ✅ (yt-dlp, Top-Clip 720p, 34 MB). YouTube ❌ auch mit anonymen Browser-Cookies (erst ok, dann 429 + Bot-Sperre) – braucht Cookies eines eingeloggten Kontos + JS-Runtime (deno). Pexels: API-Schlüssel von Aaron nötig.
- 2026-12-15: deno installiert, YouTube erneut mit anonymen Cookies ❌ – YouTube sperrt die Cloud-IP jetzt komplett (403). Nur mit Login-Cookies (Zweitkonto) eventuell möglich.

## Selbstbewertung
- 2026-12-14 "Snow only falls on lonely people" (68 s, In this town, 3D-Block): Hook 8, Tempo 8, Twist 9, Optik 8, Untertitel 9, Ton 9 (max -1 dB). Originalität per Websuche geprüft: kein bekanntes Video mit dieser Idee.
- Gefundene Fehler: Kamera in Dach der Südhäuser (z 11–17 meiden), Figuren auf Veranda ragen ins Verandadach (Figuren VOR die Veranda stellen), Sitz-Pose funktioniert nicht (stehen lassen), headPos(c, -0.3) bei kleinen Figuren = Hals -> Kamera im Körper.
