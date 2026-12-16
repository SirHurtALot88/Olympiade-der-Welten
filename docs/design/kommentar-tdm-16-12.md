# Kommentar im TDM (16.12.)

Der Kommentar-Abspieler (Modul `arena-engine/70-02-kommentar-abspieler.js`, Doku `kommentar-abspieler-13-12.md`) ist jetzt auch im TDM (Format Respawn) angeschlossen. Nur Ton: kein `rr()`, nichts an Figuren oder Protokoll, Fingerabdruck der Wertung gleich Soll (GESAMT 77c1b8dc47e0). Keine neuen Vertonungen: es gibt noch keine TDM-eigenen Sätze, darum lesen die TDM-Meldungen passende Sätze der allgemeinen Arten (neues Feld `art` und Liste `nur` in der Tabelle `KOM_EV`).

| Meldung | Wann (Quelle im Replay, 82-02) | Sätze (Art, Auswahl) |
|---|---|---|
| `tdm_ansage` | Beginn des Gefechts | `allg_vor_start` |
| `tdm_first_blood` | erste Ausschaltung | `allg_wow` (Ausschalter als Ruf) |
| `tdm_ausschaltung` | weitere Ausschaltung (22 s Abstand) | `allg_verletzung` (Gefallener ohne Namen) |
| `tdm_ko_liegt` | Fall in den letzten 30 s, keine Rückkehr | `allg_verletzung` (Gefallener als Ruf, passt zu „bleibt liegen“) |
| `tdm_comeback` | Seite lag ≥ 3 zurück und führt jetzt | `allg_comeback` |
| `tdm_heilen` / `tdm_abfang` | Heilen / Abfangen (60 s / 40 s Abstand) | Silas (Sanitätsdienst, Heiltrank Express) / `allg_wow` |
| `tdm_dreck` / `tdm_falle_stoss` | Spawn-Camping, Heiler von hinten / Stoß in die Falle | `allg_foul` / `allg_aufreger` |
| `tdm_pfiff` / `tdm_pfiff_streng` / `tdm_frei` | Gelb / Zeitstrafe, Platzverweis / Schiri hat es nicht gesehen | `allg_pfiff` / `allg_schiri_entscheidung` / `allg_aufreger` |
| `tdm_verlaengerung` | Gleichstand, nächste Ausschaltung entscheidet | `allg_wow` |
| `tdm_ende` / `tdm_ende_knapp` | Ende; knapp = höchstens 1 Ausschaltung Unterschied oder Verlängerung | `allg_ergebnis` (nur Sätze ohne Sieger-/Verlierer-Bezug), danach Verabschiedung und Silas wie im Zeitfahren |

Spott bleibt deadpan: es sind die Vex-Zeilen der Arten. Namensrufe nur für die 439 Kaderspieler (sonst Sätze ohne Namen). Im Schnelldurchlauf (`still`) und ab Tempo über 2× (nur noch Stufe 1) schweigt der Abspieler wie im Zeitfahren.

**Messung (drei ganze Spiele bei 1×, Familie 0 und 1):** 13 bis 18 Sätze in 4 Minuten, keine Überlappung, Konsole ohne Fehler. Skript `scripts/aufnahme-tdm-kommentar.mjs` (Bild bei jeder neuen Meldung und bei jedem Satzbeginn, Zeitleiste als JSON; `AV_ERZWINGE=1` lässt Dreck und Pfiffe sicher vorkommen). Belegbilder (Beschriftung nachträglich eingefügt, nicht im Spiel): `kommentar-tdm-16-12/`.

**Grenzen (nicht gebaut):** Es fehlen TDM-eigene Zeilen für Respawn („schon wieder da“), Schlussphase („letzte 30 Sekunden“), Pappwand bricht, Spawn-Camping, Fallen-Stoß mit Namen; dafür bräuchte es neue Vertonungen (Chris fragen). Keine Füller und kein Hallensprecher-Wechsel im TDM (die Lage-Funktion `komFuellerLage` kennt nur das Zeitfahren). Eine Meldung, die in der Warteschlange verfällt (2,5 bis 6 s), wird nicht nachgeholt: bei vielen gleichzeitigen Ereignissen gewinnt die ältere gleicher Stufe.
