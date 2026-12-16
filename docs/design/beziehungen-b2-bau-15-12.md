# Spieler-Beziehungen, Scheibe B2 Ereignisse buchen (Bau, 15.12.)

Konzept: `docs/design/beziehungen-15-12.md` (PR #2329), Datenkern: `docs/design/beziehungen-b1-bau-15-12.md` (PR #2339). B2 **bucht** die Ereignisse des Spieltags in `seasonState.spielerBeziehungen`. Es ändert **keine Wertung** und hat keine Wirkung auf Entscheidungen, Moral, Punkte, PP oder Rang (das kommt erst mit B4 bis B7).

## Was gebucht wird (Stand B2)

Gebucht wird, was die Engine ohnehin rechnet und zeigt. Heute liefert nur das **Zeitfahren** ein Kontakt-Protokoll mit Abstand in Metern; daran hängt B2 voll angeschlossen:

| Protokoll (Zeitfahren) | Art in der Tabelle | Ziel / Akteur |
|---|---|---|
| `raus` (Tackle trifft, Rausschub) | `rempler` | Opfer −4 / Täter −1 |
| `sturz` (Lava-Sturz) | `sturz` | Opfer −6 / Täter −1 |
| `anschieben`, `hilfe` (Anschieben, Hochziehen) | `hilfe` | Empfänger +4 / Helfer +2 |
| `platz`, `tuer`, `ueberholt`, `abprall` | keine (kein Kontakt bzw. kein Opfer) | – |

Die volle Tabelle aus Abschnitt 4 des Konzepts steht im Code (`BEGEGNUNGS_TABELLE` in `lib/beziehungen/begegnungen.ts`): Rempler, Sturz, Foul, Foul mit Verletzung (Narbe −10), Schlag, Weggeschnappt, Verrat (Narbe −30), Ausgeschaltet, Hilfe, Rettung (Narbe +5 beim Geretteten), Zweierakt, Respekt. Andere Disziplinen hängen sich an, indem ihr Motor dieselbe Begegnungsliste (Akteur, Ziel, Abstand) liefert; die Buchung selbst braucht dann keine Änderung.

**Noch nicht angeschlossen** (kein Protokoll mit Abstand im Motor, deshalb nicht erfunden): TDM (Ausschalten, Heilung, Rempler; wartet auf P8b/P8c), Windschatten (Rundfahrt-Feld-Etappe), Hockey, Basketball, Football, Battlefield-Verrat, Staffel, Takeshi. „Gemeinsame Saison“ und „Titel zusammen“ sind keine Arena-Begegnungen und kommen beim Saisonwechsel bzw. mit der Titelvergabe.

## Die Regeln der Buchung (`lib/beziehungen/ereignis-buchung.ts`)

1. **Nur bei echter Nähe:** Zeitfahren höchstens **1,4 m**, alle anderen Disziplinen höchstens **2,0 m** (eine Körperlänge, `SICHT_GRENZEN.koerperlaengeM`). **Ohne Abstandsangabe zählt nichts** („nicht belegt = nicht passiert“). Die Engine prüft die Nähe schon beim Würfeln (`naeheM` 1,4); die Buchung prüft sie ein zweites Mal, damit ein künftiger Hebel keine Fernereignisse buchen kann.
2. **Gewicht aus der Team-Matrix** (`getTeamRelationship`, gerichtet): ein Ereignis zählt ×(1 + 0,1·|m|), wenn das Vorzeichen der Änderung zum Vorzeichen der Matrix passt. Beispiel Derby −5: der Ärger des Opfers zählt ×1,5, die Hilfe nicht. Gebucht wird je Sicht: das Opfer schaut mit seinem Team auf das Team des Täters, der Täter umgekehrt. Gleiches Team oder unbekanntes Team: ×1.
3. **Tagesdeckel:** gewöhnliche Ereignisse zählen je gerichtetem Paar und Spieltag höchstens ±12 (der letzte Eintrag wird auf den Rest gekürzt). **Große** Ereignisse (Verrat, Verletzungsfoul, Rettung) zählen voll, aber höchstens eines je gerichtetem Paar.
4. **Narbe abbauen:** Rettung und Zweierakt bauen eine bestehende **negative** Narbe um 5 ab. Eine positive Narbe (Geschwister-Bund Kiti und Kati) bleibt. Rettung: die Narbe +5 beim Geretteten ist schon der Abbau.
5. **Nicht in B2:** Gewicht aus der Persönlichkeit (Beschützer, Duellant …, Konzept Abschnitt 4); jede Wirkung (B4 bis B7).

## Wie die Daten laufen (nur Nachlese)

1. **Motor:** `spieleBahnMitSupport` (Modul `arena-engine/90-03`, derselbe eigene Einstieg wie Support; `spieleBahn` selbst bleibt unberührt, deshalb bewegt sich der Fingerabdruck nicht) hängt dem Zeitfahren-Ergebnis ein Feld `begegnungen` an: die Kontakt-Einträge des eben gelaufenen Rennens (`zfKontaktStand().log`, mit Namen und `abstandM`). Nur Zeitfahren, nur wenn der Kontakt an war (sonst stünde das Protokoll eines früheren Rennens da; ein Test sichert das). Kein neuer Zufallswurf, kein Feld an Läufer-Objekten.
2. **Headless-Runner:** `baueArenaFixtureErgebnisse` löst Namen zu Spieler-IDs und Teams auf (nur eindeutig zuordenbare Namen, sonst fällt die Begegnung weg, nie geraten) → `ArenaFixtureResult.begegnungen`.
3. **Vorlauf:** `runBattleModeArenaMatchday` sammelt alle Duelle → `arenaBegegnungenByDisciplineId` → `LegacyResolvePreviewOptions` → `DisciplineResolvePreview.begegnungen` (nur gesetzt, wenn es Kontakte gab).
4. **Buchen:** in der Apply-Kette (`legacy-matchday-result-apply-service.ts`, nach `bucheKapitaensSpieltag`) liest `bucheBeziehungenNachSpieltag` die `begegnungen` der **neu geschriebenen Seiten** und bucht sie. **Regel aus (Server-Standard) oder Notbremse: derselbe Spielstand, nichts gebucht.** Laufender Spielstand: ab dem nächsten Saisonwechsel (Stempel aus B1).
5. **Doppelt buchen verhindert:** `seasonState.spielerBeziehungen.gebucht` merkt sich `Spieltag:Disziplin`; Wiederholen oder Ersetzen eines Spieltags bucht nichts doppelt. Das Verblassen am Saisonwechsel leert die Liste.

## Geprüft

- Neue Tests: `tests/spieler-beziehungen-ereignisse.test.ts` (Tabelle, Nähe an der Grenze, ohne Abstand, Matrix-Gewicht in beide Richtungen, Tagesdeckel, große Ereignisse, Narbe, Idempotenz, Regel aus) und `tests/arena-begegnungen-durchreichen.test.ts` (Namen → IDs, nicht eindeutige Namen, echter Node-Motor: Seiten und Boxscore unverändert, alle gemeldeten Abstände in der Grenze, kein altes Protokoll bei anderer Bahn-Disziplin).
- Fingerabdruck der Wertung: siehe PR-Beschreibung.
- **Keine Messläufe** (Auftrag). Zahlen der Tabelle sind Vorschlag, nicht gemessen.

## Weiter

B3 Anzeige (Spielerakte, Bänder), B3b Arena-Baustein. Weitere Motoren anschließen (TDM nach P8b/P8c, Windschatten, Hockey/Basketball), jede mit eigenem Protokoll samt Abstand.
