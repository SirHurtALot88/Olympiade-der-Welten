# Takeshi als Iso-Arena: Bauplan (18.12.)

Verbindlich für alle Scheiben dieses Baus. Quellen (nur diese lesen): `takeshi-hindernis-pool-15-12.md` (Karteiblatt, Entscheidungen Abschnitt 0, Arena Abschnitt 6.1), `takeshi-varianten-15-12.md` (Mauer, Gabelung, Takt), Mockups `public/mockups/takeshi-hindernis-pool-15-12.html` und `takeshi-varianten-15-12.html` (Bauquellen `/mnt/project-files/takeshi-varianten/bauquellen/`: `welt.js`, `objekte.js`, `var_*.js`), Assets `/mnt/project-files/takeshi-assets/` (Iso-Rohbilder) und `/mnt/project-files/anim-assets/` (Bildfolgen), Iso-Kern `arena-engine/61-00`, Muster Zeitfahren-Iso `arena-engine/61-09`.

## Entscheidungen (Chris, 15.12.)

Pool-Prinzip (jedes Hindernis verlangt andere Werte), drei Stationen zuerst (Mauer, dann Gabelung, dann Takt), danach der ganze Pool. **Kein Ausscheiden:** wer fällt, wiederholt das Hindernis, bis er es schafft; die Brücke lässt keinen Wegwechsel mehr zu. Helfen bringt immer Helferpunkte (Support-Spalte). Nähe: Kontakt nur bis 2 m, Zeitfahren-Regel „Bild = Wertung“.

## Aufbau in drei Schichten

1. **Karteiblatt (Daten):** die zwölf Hindernisse O01 bis O12 als Tabelle (Familie, Werte in %, Spanne min/max, Rückfall allein). Eigenes Modul, keine Logik, keine Zeichnung.
2. **Iso-Welt und Stationen (Anzeige, eigene Module):** Kurs aus Stationsfeldern (je etwa 18 × 14 m) und gemalten Wegen (8 bis 12 m), Start (Tor, Wellenboxen) und Ziel (Torbogen, Zielband), Regie-Kamera. Zeichnet über den Iso-Kern (61-00, `kernProjekt`); Figuren aus dem Bestand mit 8 Richtungen; Bewegung gehört dem Requisit (Zustandsbilder, Drehung), keine neuen Figurenposen.
3. **Mechanik (Rechnung, eigene Module, hinter Stempel `takeshiPool`):** Zeit je Station aus Werten gegen Spanne, Fehlversuch = von vorn, Helfer, Nerven nur als Anzeige, Wellen aus den vorhandenen Slots. Rückweg `OLY_TAKESHI_POOL=alt` (heutiger Kurs, Fingerabdruck unverändert).

## Grenzen dieses Baus

- Eigene Module nur für `takeshis-castle` (Manifest `arena-engine/reihenfolge.json`, `disziplinen: ["takeshis-castle"]`). **Chassis- und Kern-Dateien (62-07, 62-09, 63-02, 64-02, 65-02, 61-05, 60-01, 71-*) nur in der letzten Anschluss-Scheibe**, mit einzeiligen Haken `if(tkPoolAn())…`.
- Nicht selbst bauen: Pool-Zusammensteller, Puste/Ausdauer, bewegliche Requisiten (B5), Besetzung 2 bis 6, Schub-Duell, halbe Punkte (macht der Thread „Gemeinsame Disziplin-Bausteine“). Bis sie auf main liegen: Takeshi-eigene Minimalfassung hinter derselben Schnittstelle, klar benannt, später ersetzbar.
- Keine Messläufe (rho, Pp, Dauer) ohne Chris' Ja. Wertung nur hinter dem Stempel; `--soll-pruefen` muss ohne Stempel unverändert grün sein.
- PixelLab: nur Probe (höchstens 5 Generationen je Schritt, ein POST je Name, `flock /tmp/pixellab-bestell.lock`), Iso, freigestellt, ohne Sockel; sonst vorhandene Bilder.

## Scheiben

| # | Inhalt | Dateien |
|---|---|---|
| 1 | Karteiblatt, Iso-Welt, Start/Ziel, Station Mauer (Probe), Vorschau-Hebel `__arena.tkIsoVorschau` | nur Takeshi-Module |
| 2 | Stationen Gabelung und Takt (Fegearm, Kanone), Kamera-Regie über die Stationen | nur Takeshi-Module |
| 3 | Mechanik: Zeit je Station, Wiederholung, Helfer, KI-Wahl | nur Takeshi-Module, Node-Sonden |
| 4 | Wille-Familie (Schlamm, Dornen, Band), danach Kopf und Leute (Rätseltor, Leuchtpfad, Torwächter, Wippe, Kurbel) je als Scheibe | nur Takeshi-Module |
| 5 | Anschluss: Stempel, Haken im Chassis, Wellen, HUD, Wertung, Abnahme-Skript, Fingerabdruck | Chassis (einzeilig), `lib/`, Tests |

Jede Scheibe endet mit zwei bis vier Aufnahmen (1920 × 1080), Dateiliste und Abgleich gegen die Kontaktregeln der Spiel-Bibel.
