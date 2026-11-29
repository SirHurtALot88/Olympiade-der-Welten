# Awards, Medaillen und Historie: Bau (29.11.)

Bau nach dem Mockup `public/mockups/awards-historie-24-11.html` und dem Konzept `docs/design/awards-historie-24-11.md` (Abschnitte 11 und 12 sind
der gültige Stand, Freigabe in 12.8). Dieses Dokument sagt, was gebaut ist, wie Mockup und App abweichen, welche Stempel es gibt und was fehlt.

## 1. Was gebaut ist

| Teil | Wo | Quelle der Zahlen |
|---|---|---|
| **Award-Katalog** (16 Spieler-Awards, 3 Team-Auszeichnungen, Embleme, Wirkung je Stufe) | `lib/awards/awards-katalog.ts` | Konzept 11.3 und 11.4, Embleme `public/sprites/awards/` (alle 57 Dateien da, nichts neu bestellt) |
| **Regel-Stempel** `seasonState.awardsRegel` | `lib/awards/awards-regel.ts` | wie `medaillenRegel`: neues Spiel ab Saison 1, bestehender Spielstand ab dem nächsten Saisonwechsel |
| **Vergabe am Saisonende** (eine Rechenstelle) | `lib/awards/awards-vergabe.ts`, gebucht in der Sponsor-Abrechnung direkt nach den Medaillen (`sponsor-settlement-service.ts`) | `baueSaisonModell` (dasselbe Leaders-Modell wie die Medaillen), Vorsaison-Schnappschüsse, Verletzungshistorie, Marketing-Übersicht |
| **Archiv** | `SeasonSnapshotRecord.awardsVergabe` und `.medaillenVergabe` (additiv), kopiert in `season-snapshot-service.ts`; Kurzfassung für den Browser in `foundation-season-history-projection.ts` | Altstände tragen die Felder nicht (fehlt = nicht vergeben, nie „null“) |
| **Wirkung** auf Moral und Werbewert | `lib/awards/awards-wirkung.ts`, gelesen in `player-morale-service.ts` (Moral) und `marketing-kontext.ts` (Werbewert als `schub`) | Konzept 11.4 mit Deckel Moral +12 und Werbewert +15 je Spieler und Saison |
| **Ansichts-Modelle** (Achievements, Medaillenspiegel je Liga, Medaillen je Disziplin, Team- und Spieler-Historie) | `lib/awards/awards-historie.ts` | Archiv und `buildAllTimeTableModel`, keine zweite Zählung |
| **Spielerprofil › Achievements** | `app/foundation/spielerprofil/TabAchievements.tsx`, Reiter in `player-profile-service.ts` | `baueAchievements` |
| **Teamprofil › Medaillen** (Team und Spiegel, Disziplinen) | `components/foundation/awards/TeamMedaillen.tsx`, Reiter in `app/foundation/team-modern/TeamModern.tsx` | `baueTeamMedaillen`, `baueMedaillenSpiegel`, `baueDisziplinSpiegel` |
| **Team-Historie je Liga und Spieler-Historie** | `components/foundation/historie/HistorieTeamHistorie.tsx` (ersetzt `HistorieEwigeTabelle.tsx`, die alte Fassung ist gelöscht) | `baueTeamHistorieJeLiga`, `baueSpielerHistorie` |

Der Reiter der Historie heißt jetzt **Team-Historie** (vorher Ewige Tabelle); die Sicht „Spieler“ steht als Umschalter im Kopf der Karte.

## 2. Stempel und Wirkungen

| Stempel | Gilt | Rückweg |
|---|---|---|
| `seasonState.awardsRegel = { seasonId, regel, katalog: "v1", wirkung, wirkungVorsaison? }` | neues Spiel ab Saison 1 an; bestehender Spielstand ohne Stempel wird beim Laden auf `aus` gestempelt (`stempleAwardsNachLaden`) und bekommt beim nächsten Saisonwechsel `an`; gesetzt beim Anlegen (`new-game-setup-service.ts`) und beim Saisonwechsel (`preseason-workflow-service.ts`) | `OLY_AWARDS=aus` (neue Saisons), `OLY_AWARDS=aus-sofort` (Notbremse auch in der laufenden Saison) |
| `wirkung: "an" \| "aus"` | Moral und Werbewert der Awards der Vorsaison wirken nur mit `an` | `OLY_AWARDS_WIRKUNG=aus` (neue Saisons), `aus-sofort` (Notbremse) |

Abfrage nur über `awardsAktiv(gameState)` und `awardsWirkungAktiv(gameState)`, nie über die Variable. Die Variablen gelten nur auf dem Server und sind
nicht in compose eingetragen (wie `OLY_SPONSOR_REGEL`).

**Was die Awards verändern:** nichts an Wertung, PP, Marktwert oder Rangtreue. Der Wertungs-Fingerabdruck bleibt unberührt (Engine nicht angefasst).
Mit `wirkung: "an"` heben Awards in der **Folgesaison**:

- die **Moral** des Gewinners (Zeile „Awards: MVP der Saison Gold, …“ in der Moral-Begründung, gezeigt = gebucht), nach der Tabelle in Konzept 11.4,
  höchstens +12 je Spieler und Saison;
- den **Werbewert**, technisch den vorhandenen Eingang `schub` der Marketing-Reichweite (0 bis 20, bisher immer 0), höchstens +15 je Spieler. Das
  Marketing rechnet damit weiter wie bisher; es gibt keine zweite Geldquelle.

Es gibt kein Geld aus Awards (Konzept 11.2). Disziplin-Medaillen geben Geld und Moral unverändert wie vorher.

**Mehrspieler:** Awards sind ligaweit und für alle Manager gleich. Es gibt keinen Zustand je Manager, nichts zu delegieren, nichts im Scouting-Nebel:
Punkte, PP und Awards sind offiziell öffentlich (Chris 24.11., Entscheidung 8).

## 3. Die Vergabe im Detail

Alle PP-Awards rechnen auf den **gebuchten** PP (Skala C2, Tagesanker), nicht neu. Je Award Gold, Silber, Bronze = Platz 1, 2, 3.

| Award | Kriterium wie gebaut |
|---|---|
| MVP | höchste PP-Summe, Gleichstand PP je Einsatz |
| Bester in Power/Speed/Mental/Social | PP-Summe in den Disziplinen der Farbe, Klasse egal |
| All-Star-Team | je Spieler nur ein Platz, in seiner stärksten Farbe; je Farbe sechs Plätze (First = Gold, Second = Silber, Third = Bronze), 24 Spieler |
| Allrounder | PP-Summe in der schwächsten der vier Farben |
| Spieler des Spieltags | Spieltage als Tagesbester (Gleiche zählen alle), Zweitwertung Tage als Bester des eigenen Teams; die zwei Zähler stehen in Achievements und Spieler-Historie |
| Rookie, Neuzugang | ab Saison 2: erste Saison in der Liga bzw. neu zum Team (Vorsaison-Archiv) |
| Schnäppchen | PP je 1 C Saisongehalt, mindestens die Hälfte der gespielten Spieltage im Einsatz |
| Eisernes Herz | meiste Einsätze (höchstens 20) ohne Verletzung in der Saison |
| Comeback | beste PP je Einsatz nach einer Verletzung von mindestens 3 Spieltagen, mindestens 5 Einsätze danach |
| Fan-Liebling | höchstes Werbegeld der Saison (Marketing-Übersicht; nur mit Marketing-Regel) |
| Most Improved Player | OVR jetzt minus OVR am Ende der Vorsaison, ab Saison 2 (siehe Abweichung unten) |
| Meisterschale (Team) | Platz 1, 2, 3 der Abschlusstabelle je Liga, gelesen aus dem Archiv, nicht doppelt gebucht |
| Disziplin-Medaille (Team) | `medaillenVergabe` des Archivs |

### Abweichungen vom Konzept

1. **Most Improved Player ohne Stempel „OVR-Start der Saison“.** Das Konzept wollte den OVR zu Saisonbeginn stempeln. Nachgemessen (Wegwerf-Kopie, Saison 2,
   nach zehn Spieltagen): **0 von 2984 Spielern** haben ein anderes `ovr` als zu Saisonbeginn. Training je Spieltag ändert die Attribute, das gebuchte OVR
   bewegt sich nur in der Saisonende-Entwicklung, die **nach** der Vergabe läuft. Ein Stempel hätte jede Saison denselben Befund geliefert: keinen Sieger.
   Gebaut ist deshalb der Zuwachs gegenüber dem Ende der Vorsaison (die Entwicklung, die der Spieler in die Saison mitbringt), ab Saison 2. Öffentlich.
2. **Kapitän der Saison, Sprung der Saison (Team): nicht vergeben.** Es gibt im Spielstand keine Zuordnung Kapitän ↔ Startplatz und keinen Kaderstärke-Rang
   am Saisonstart. Beide stehen im Katalog (Spielerprofil zeigt sie abgeblendet mit dem Hinweis „Datenquelle fehlt“), werden aber nicht vergeben.
3. **Moral +1 je Tag als Tagesbester sofort** (Konzept 11.4, Zeile Spieler des Spieltags): nicht gebaut. Der Saison-Award wirkt, der Tageseffekt braucht
   einen eigenen Spieltags-Hook und eine eigene Messung.
4. **Team-Moral aus Meisterschale und Sprung** (Konzept 11.4, letzte Zeile): nicht gebaut. Die Meisterschale ehrt, wirkt aber nicht auf die Teammoral.
5. **Gebäudewert im Vermögen:** `buildingValueEnd` steht nicht im Team-Schnappschuss (Konzept Abschnitt 3, Punkt 7 war ein Vorschlag, nicht beschlossen
   im Bau). Das Vermögen ist Kasse + Kaderwert; die Karte sagt es.

## 4. Abgleich mit dem Mockup (drin / angepasst / fehlt)

ABGLEICH_PLATZHALTER

## 5. Wegwerf-Kopie für die Aufnahmen

Der Live-Spielstand steht in Saison 2, es gibt kaum Historie. Alle Aufnahmen stammen deshalb von einer **Wegwerf-Kopie** (`/tmp`, nie in einen echten
Spielstand zurückgeschrieben): `scripts/baue-awards-historie-wegwerfkopie.ts` legt ein neues Spiel an, führt den Liga-Draft aus und lässt den Admin-
Simulationslauf Saisons spielen (Spieltage, Saisonende, Medaillen, Awards, Saisonwechsel, Auf- und Abstieg). Das Skript bricht ab, wenn
`OLY_APP_SQLITE_PATH` nicht unter `/tmp` liegt. **Alle Namen, Punkte, Awards und Medaillen in den Bildern sind Simulation**, keine Ergebnisse der Olympiade.
`scripts/screenshot-awards-historie.ts` nimmt die Ansichten aus der echten App auf (Dev-Server mit `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0`,
unter `flock /tmp/oly-aufnahme.lock`); `scripts/pruefe-awards-wegwerfkopie.ts` liest die Kopie und zählt Awards und Medaillen je Saison.

KOPIE_PLATZHALTER

## 6. Was fehlt und warum

FEHLT_PLATZHALTER
