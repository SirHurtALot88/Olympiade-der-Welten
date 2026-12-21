# Schwere Verletzungen mit Folgeschäden (Stempel `verletzungsFolgen`, Chris 20./21.12.)

**Anlass (Chris 20./21.12.):** Verletzungen über die Ausdauerverletzung hinaus können Attribute kosten, passend zur Art. Keine Hardcaps. Der Wurf fällt im Bild, auch die Ausdauerverletzung innerhalb der Disziplin (heute zählt der Verletzte die ganze Disziplin 50 %, zu hart gerechnet). Konzept Fassung 3 (21.12.): `/mnt/project-files/transferwelt/verletzung-folgeschaeden-20-12.md`, Rechenmodell `verletzung-folgeschaeden-skripte/` (`mc2.py` Fassung 2, `mc4.py` Fassung 3).

## Stempel

`seasonState.verletzungsFolgen` (`lib/resolve/verletzungs-folgen.ts`, Abfrage nur `verletzungsFolgenFuer` bzw. `verletzungsFolgenAktivFuer`), **nur neue Spiele** (Marke `ursprung: "neu"`, Muster Karriereende). Rückweg `OLY_VERLETZUNG_FOLGEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort` (keine Einsatzverletzung mehr, sofort für jeden Spielstand). Unterstempel `schaden` (V4) und `moment` (V2) kommen mit ihren Schritten. **Keine Messung ohne Chris' Ja.**

## Stand der Schritte (Bauplan V1 bis V10, je eine PR)

| Schritt | Inhalt | Stand |
|---|---|---|
| V1 | Schwere, Dauer, Art, Moment (nur Rechnung) | gebaut |
| V2 | Moment in der Wertung (vor dem Moment voll, danach 50 % bzw. 0) | offen |
| V3 | Art und Anzeige (Inbox, Profil, Kommentar, Glossar) | offen |
| V4 | Folgeschaden buchen (Attribut-Konto, Erholung, Narbe) | offen |
| V5 bis V10 | Marktwert/Potenzial, Anfälligkeit, Reha/KI, Wächter, Zeitfahren und TDM im Bild | offen |

## V1: was gebaut ist

- **Zahlen an einer Stelle:** `lib/verletzung/verletzungs-tabelle.ts` (Gefahr je Disziplin, Schweren, Dauern, Faktoren, Schadensanteile für V4), Arten und Mischung `lib/verletzung/verletzungs-arten.ts`, Wurf `lib/verletzung/verletzungs-wurf.ts` (rein, deterministisch, keine Importe aus dem Fatigue-Dienst).
- **Einsatzverletzung neben der Ausdauerverletzung:** ein Wurf je Spieler und Disziplin-Seite in `applyFatigueAndInjuryAfterMatchday` (nur bei Stempel `neu`). Gefahr 1,56 / 0,59 / 0,10 % je Einsatz (hoch / mittel / niedrig, Faktor 1,3 auf 1,2 / 0,45 / 0,08 %), Erschöpfung ×0,7 bis ×1,3, Schonen ×0,85, Pushen ×1,15 (die höhere Seite des Spielers). Die Ausdauerverletzung bleibt unverändert daneben.
- **Eichung der Häufigkeit (PM-Prüfung 21.12.):** Der Faktor 2 aus dem Papier war an der Einsatzmischung des Abbilds (vier Spieltage, fünfmal wiederholt) gerechnet. Im echten Plan (20 Spieltage, jede Disziplin zweimal, viele Hochrisiko-Plätze) gab er 2,16 Einsatzverletzungen je Team und Saison (86 in 40 Teams, 69 in den 32 Teams des Testspiels) statt der 1,4 des Konzepts. Mit **1,3** sind es 1,40 je Team (56 in 40 Teams) bei neutraler Erschöpfung. Die 23 Verletzungen in vier Spieltagen des Testspiels waren 16 Einsatz- und 7 Ausdauerverletzungen; die 16 passen zur Rechnung (rund 15 erwartet, die ersten vier Spieltage hatten mit TDM, Breaking und Fechten drei Hochrisiko-Disziplinen). Nur Rechnung aus dem Spielplan, kein Messlauf.
- **Schwere:** leicht 40 % (1 Spieltag), mittel 33 % (2 bis 3), schwer 20 % (4 bis 8), sehr schwer 7 % (9 bis 16). „Schwer“ und „sehr schwer“ wandern mit schwacher Gesundheit (`exp((50−Health)/80)`), Erschöpfung (×0,85 bis ×1,15) und Alter (3 % je Jahr über 30). Keine Deckel, nur Verschiebung.
- **Dauer über `injuryUntilMatchday`:** Spieltag der Verletzung plus Dauer, am Saisonende abgeschnitten (`normalizeAvailabilityForNewSeason` stellt zum Saisonwechsel auf gesund); der Rest steht als `ueberhangSpieltage` am Ereignis, damit V4/V7 ihn fortführen können.
- **Felder am `InjuryEventRecord`** (nur unter Stempel `neu`): `ursache` (`einsatz`/`ausdauer`), `schwere`, `art`, `disziplinId`, `moment`, `ueberhangSpieltage`; `unavailableForMatchdays` ist jetzt eine Zahl. Eine Ausdauerverletzung trägt Schwere `leicht`, die letzte Disziplin-Seite und einen Moment mit Gewicht auf dem letzten Drittel.
- **Nicht in V1:** der Moment wirkt noch nicht auf die Wertung (V2), kein Attributschaden (V4), keine Anzeige außer dem Kommentartext des Highlights (V3). Die Einsatzverletzung steht deshalb **nicht** in der Roll-Map (`buildMatchdayInjuryRollMap`): sonst würde der alte 50-%-Abzug in der ganzen Disziplin plötzlich auch sie treffen (genau das „zu hart“, das V2 behebt). V2 hängt sie dort ein.
- **Der Fingerabdruck der Wertung bewegt sich in V1 nicht** (er läuft über die Arena-Engine, V1 ändert nur die Buchung nach dem Spieltag).

## Wächter

`tests/verletzungs-folgen-wurf.test.ts` (Modelltest gegen `mc2.py`: Häufigkeit, Schwereanteile, mittlere Dauer 3,3, Mischung der Arten, Faktoren), `tests/verletzungs-folgen-buchung.test.ts` (Buchung, Sperre folgt der Dauer, Replay, Notbremse), `tests/verletzungs-folgen-stempel.test.ts`, `tests/verletzungs-folgen-rundreise.test.ts`.
