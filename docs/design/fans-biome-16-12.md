# Animierte Fans Teil 2: böse Fans und weitere Biome (16.12.)

Fortsetzung von PR #2464 (17 Fans in Hölle, Himmel, Orbital, Frostpass). Nichts im Spiel verdrahtet.

- **Skript:** `scripts/pixellab-fans-biome-16-12.py` (nutzt Weg und Protokoll von `pixellab-fans-16-12.py`; `stand`, `anim <name> <jubel|buhen>`, `bauen`, `summe`). Grenze dieses Auftrags 70 Generationen über den 51 aus Teil 1.
- **Neu (21 Fans):** böse Fans Hölle (Brutalo, Kultist, Wasserspeier) und Orbital (Cyborg); Wald (Baumwächter, Fuchs, Pilz, Eule, Igel); Wüste (Kaktus, Skorpion, Schakal, Mumie); Moor (Frosch, Irrlicht, Moorleiche, Krokodil); Dschungel (Affe, Papagei, Chamäleon, Tiki-Geist).
- **Kosten:** 64 Generationen (je Fan 3: Standfigur, Jubel, Buhen). Eine verworfene Standfigur: Sumpfschnecke (stand auf einer Grasplatte, Krokodil ersetzt sie).
- **Bauen:** lose Pixelgruppen (schwebende Spritzer) und Bodenflecken (Gras, Erde, Sand) werden im Skript per Farbe/Zusammenhang entfernt (`ohne_lose`, `BODEN`).
- **Ausgabe:** `/mnt/project-files/fans/<typ>/`, Kontaktbogen `/mnt/project-files/fans/kontaktbogen-fans-biome-16-12.png`.
- **Als schwach markiert: Skorpion** (wirkt wie Krabbe/Spinne, Koordinator 17.12.).
- **Weitere Schwächen:** Kaktus behält einen hellbraunen Fleck unter dem Topf; Skorpion sieht eher wie Krabbe/Spinne aus; Fuchs buhen läuft mehr, als dass er buht; Buhen der Dämonen ist grummeliger Blick statt Daumen runter; kleine rote Spritzer am Brutalo-Horn in einem Bild.
- **Fehlt:** Animation „mitfiebern“, Staffel-Finish-Fans, Einbau als Randfiguren (Biom-Zuordnung zu den Arena-Kulissen).
