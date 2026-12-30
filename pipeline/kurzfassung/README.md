# Kurzfassung – fertiges längeres Video auf 10 Sekunden schneiden (30.12.2026)

Für die 10-SEKUNDEN-REGEL (Aaron, 30.12.2026: "Ab jetzt nur noch 10 Sek Videos"). Dauert ~5 Minuten statt eines neuen Renders.

1. Geschichte wählen: Hook + EINE Folge + Pointe. Kontaktbogen des langen Videos ansehen (2 Bilder/s mit Zeitstempel).
2. Echte Wortzeiten holen: `HF_HUB_OFFLINE=1 python3 hoeren.py lang.mp4 7.0-7.7` (Whisper + Lautstärke-Täler). NICHT nur auf timeline.json verlassen: dort sind die Zeiten innerhalb eines Satzes geschätzt, die Stimme kommt bis zu 0,4 s später. (Modell zuerst einmal ohne HF_HUB_OFFLINE laden; bei Fehler 429 eine Minute warten.)
3. Schneiden, am besten genau auf den Shot-Grenzen (`select='gt(scene,0.25)'`): `python3 kurz.py lang.mp4 kurz.mp4 0-3.18333,9.2-11.86667,17.38333-19.25,23.08333-25.75` – bricht ab, wenn das Ergebnis nicht 9,5–10,5 s lang ist. `--wusch` = leises Wischen auf jedem Schnitt, wenn die Musik springt.
4. Story-Teaser: `python3 kurz.py lang.mp4 story.mp4 0-3.18333,9.2-11.86667 --teaser 2.4 --y 700` (`--y` = Höhe der Schrift, nicht über das Gesicht legen).
5. Prüfen: alle 0,25 s ein Bild + die 6 Bilder nach jedem Schnitt + `hoeren.py` auf dem Ergebnis (kein Wort abgeschnitten).

Falle: Die Untertitel sind eingebrannt und laufen der Stimme teils voraus. Mitten im Shot schneiden zeigt dann schon das nächste Wort ("clap snow": "SUDDENLY THE" und "GRANDPA JUST" blitzten auf -> nicht verwendet). Darum nur Shots nehmen, die bis zu ihrer Grenze durchlaufen.

Fertig damit gemacht: "sound 5 seconds" (Oma + Hörgerät, 10,4 s), "Samoa deleted a day" (10,5 s).
