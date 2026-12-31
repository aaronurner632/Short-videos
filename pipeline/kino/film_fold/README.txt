So 3.1.2027 "What if you folded paper 42 times?" (What if, 10,0 s Loop). Frame 0 = Papiersaeule trifft den Mond = letztes Bild.
Shots: moon0, desk (Leo faltet, Stapel verdoppelt sich), house (17 = 13 m), city (23 = 839 m > 828 m Turm), plane (27 = 13,4 km), iss (32 = 429 km > ISS 413-421 km), moon (42 = 439.805 km).
Neu: Sternen-Himmel als Env.skyTex (equirect Canvas), Erde/Mond als Kugeln mit Canvas-Textur, Papier-Saeule = Box mit Streifen-Textur, Dust-Partikel, fit.py (Stimme per atempo auf 10 s + timeline skaliert).
post.mjs: Zahlwoerter in Untertiteln als Ziffern (NUM), Untertitel enden am Schnitt, Shot-Grenzen = f0/60 (sonst 1 Bild HUD vom alten Shot).
Render: node --expose-gc render.mjs shot all (~25 Min., 2-7 s/Bild), PRESET=veryfast CRF=17 node post.mjs video, bash mix.sh, bash teaser.sh 0.85-6.6.
