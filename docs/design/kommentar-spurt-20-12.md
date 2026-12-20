# Kommentar im Spurt (20.12., Vision Spurt 3)

Der Kommentar-Abspieler (Modul `arena-engine/70-02-kommentar-abspieler.js`, Doku `kommentar-abspieler-13-12.md`) ist jetzt auch im Spurt angeschlossen, wie vorher Zeitfahren, TDM und Große Staffel. Nur Ton: kein `rr()`, nichts am Läufer, Wertung und Fingerabdruck unverändert (GESAMT e66607abe917 gleich Soll). Keine neuen Vertonungen: es gibt keine Spurt-eigenen Sätze, darum lesen die Spurt-Meldungen passende Sätze der Zeitfahren- und allgemeinen Arten (Feld `art` und Liste `nur` in `KOM_EV`; Sätze mit „Lava“, „Schotter“, „Zeitfahren“ oder Zehn-Sekunden-Abständen sind ausgenommen).

**Anschluss.** `stepSpurt()` (64-02) ist jetzt eine dünne Hülle: `stepSpurtRumpf(dt)` (der bisherige Rumpf) und danach `kommentarSpurtBeobachten()`. Außerhalb des Spurts, ohne Ton, stumm oder im Schnelldurchlauf kehrt der Beobachter sofort zurück. `KOM_DISZIPLINEN` enthält jetzt `spurt`.

**Nur was im Bild steht.** Jeder Akteur wird vor der Meldung gegen die Kamera geprüft (`komSpurtImBild`: `camX(pos)` innerhalb der Leinwand; HYROX: in der Gruppe der Nahkamera). Ein Rempler am Bildrand außerhalb der Kamera bleibt stumm. Bei der Führung müssen beide beteiligten Läufer im Bild sein.

| Meldung | Wann (Quelle, nur Lesen) | Sätze |
|---|---|---|
| `spurt_ansage` | Beginn des Rennens | `allg_vor_start` |
| `spurt_rempler` | `u.getackelt` des Opfers steigt (Rempler trifft), Satz verfällt nach 1 s | `allg_foul` |
| `spurt_durchbruch` | `u.durchbruch` steigt („bricht durch“), 45 s Abstand, Satz verfällt nach 1 s | `allg_wow` |
| `spurt_fuehrung` | neuer Spitzenreiter mit Abstand 0,012, beide im Bild, Fuehrung zwischen 8 % und 90 % | `zf_einholen` (ohne Zehn-Sekunden-Zeile) |
| `spurt_sprint_finale` | Spitzenreiter erreicht 90 % der Strecke (einmal je Läufer, 22 s Abstand) | `zf_sprint_finale` |
| `spurt_sieger` | erster im Ziel, im Bild | `zf_bestzeit` (ohne Zeit-Satz) |
| `spurt_ziel_knapp` | zweiter im Ziel weniger als 0,6 s hinter dem ersten | `zf_ziel_knapp` |
| Ende | `done` | `allg_ergebnis` (neutrale Sätze), Verabschiedung, Silas |

**Formate.** Rempler, Durchbruch, Führung, Zielgerade und Sieger nur im klassischen Format (Hürden, gemeinsame Bahn). Hatz und HYROX bekommen Ansage und Ende; für Ausscheiden (Hatz) und Stationen (HYROX) fehlen passende Sätze, dafür bräuchte es neue Vertonungen (Chris fragen). Keine Füller und kein Hallensprecher-Wechsel im Spurt (die Lage-Funktion `komFuellerLage` kennt nur das Zeitfahren).

**Messung (ein Rennen bei 1×):** klassisch 13 Sätze in 231 s (nach der Sichtung ohne Sturz-Sätze, Rempler und Durchbruch nur binnen 1 s); Hatz und HYROX je 4 Sätze (Ansage, Ende, Verabschiedung, Silas; dazwischen 3 bis 4 Minuten still), keine Überlappung, kein Satz doppelt, Konsole ohne Fehler. Skript `scripts/probe-kommentar-spurt.mjs <Ordner> [--format=klassisch|hatz|hyrox]` (Bild der Leinwand bei jedem Satzbeginn, Protokoll als JSON, Aufruf unter `flock /tmp/oly-aufnahme.lock`). Belegbilder: `kommentar-spurt-20-12/` (Bild kurz nach Satzbeginn: Zieleinlauf-Banner zum Sieger-Satz, Zielgerade mit dem Führenden rechts im Bild).

**Grenzen.** Ein Stolpern an der Hürde bleibt stumm: der Satz „Abflug! Voll auf die Fresse.“ wäre zu deftig, eine mildere Zeile gibt es nicht (neue Vertonung nur mit Chris' Ja). Kurzlebige Ereignisse (Rempler, Durchbruch) verfallen nach 1 s in der Warteschlange: ein Satz, der erst kommt, wenn das Ereignis im Bild vorbei ist, entfällt (PM-Sichtung 20.12.). Meldungen, die verfallen, werden nicht nachgeholt.
