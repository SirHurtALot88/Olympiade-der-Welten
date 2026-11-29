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

Bilder (zusätzlich `paar-achievements-2560` und `paar-historie-teams-liga1-2560`): `docs/design/awards-historie-bau-29-11/` — je Ansicht `app-<name>-1920|2560|1710.png` aus der echten App und das Paar `paar-<name>.png`
(links Mockup, rechts App, 1920). Geprüft je Aufnahme per Skript: **kein Seitenscroll vertikal, keine JS-Fehler.** Horizontal meldet das Spielerprofil 66 bis
80 px Überlauf; er ist **vorbestehend** (derselbe Wert beim Reiter Karriere, 72 px bei 1920) und kommt aus dem Band, nicht aus diesem Bau.

| Ansicht | Bilder |
|---|---|
| Team-Historie Liga 1 / Liga 2 | `app-historie-teams-liga1-*`, `app-historie-teams-liga2-*`, `paar-historie-teams-liga1`, `paar-historie-teams-liga2` |
| Spieler-Historie | `app-historie-spieler-*`, `paar-historie-spieler` |
| Teamprofil (Platz mit Zählstreifen) | `app-team-profil-*` |
| Medaillen und Medaillenspiegel | `app-team-medaillen-*`, `paar-team-medaillen` |
| Disziplinen (Übersicht, Detail) | `app-team-disziplinen-*`, `app-team-disziplin-detail-*`, `paar-team-disziplinen`, `paar-team-disziplin-detail` |
| Awards im Spielerprofil (mit und ohne Awards) | `app-achievements-*`, `app-achievements-leer-*`, `paar-achievements` |

| Mockup-Feature | Stand | Anmerkung |
|---|---|---|
| Team-Historie: eine Tabelle je Liga, Umschalter Liga 1 / Liga 2, nur Saisons in dieser Liga | drin | `baueTeamHistorieJeLiga`; ein Auf-/Absteiger steht in beiden Tabellen, die andere Liga als gestrichelte Marke „L2×1“ |
| Spalten 1., 2., 3., Top 5, Top 10, Punkte je Saison, All-Time, Ø Punkte, Marktwert, Kasse, Vermögen | drin | Marktwert mit Änderung seit der ersten Saison |
| Standard-Sortierung Ø Punkte, alle Spalten sortierbar | drin | zweiter Klick dreht; kein Mindestwert an Saisons (Chris 24.11., Entscheidung 3) |
| „Letzte 5 / Alle“ ab mehr als fünf Saisons | drin | |
| Verlauf-Sparkline je Zeile | fehlt | ersetzt durch die Tafeln rechts; Platz je Saison steht in „Weg durch die Ligen“ |
| Vermögen als Stapel Kader / Kasse / Gebäude | angepasst | Balken breiter (bis 64 statt 34 Einheiten), nutzen die Tafel besser; ohne Gebäude: der Gebäudewert steht nicht im Archiv (Karte sagt es) |
| Punkte nach Farbe als Stapel je Saison | drin | aus `disciplinePointsByArea` des Archivs |
| Aufklappbare Zeile mit Farbpunkten je Saison | angepasst | Farbpunkte stehen im Tooltip jeder Saison-Zelle und als Stapel rechts für das gewählte Team (Klick auf die Zeile) |
| Zeiger-Tafel mit Balken und Anteilen | angepasst | schlichter Tooltip mit den vier Zahlen statt Balkentafel |
| Weg durch die Ligen | angepasst | Platz-Chips je Saison mit Liga statt Punktegrafik |
| Kennzahlen im Band, kein zweiter Seitentitel | drin | wie die Spieler-Seite: Titel, Reiter und Kennzahlen in der Shell-Kopfzeile |
| Spieler-Historie: Ø PP, All-Time, PP je Einsatz, Einsätze, Tag, Team, Awards G·S·B, OVR mit Änderung, Marktwert; „Mein Kader“ | drin | OVR ist das liga-relative OVR des Schnappschusses, Änderung seit der ersten archivierten Saison |
| Spieler-Historie: Filter Klassenfarbe, Zeiger-Tafel PP nach Farbe | fehlt | Klassenfarben-Filter und PP-nach-Farbe-Tafel nicht gebaut; Suchfeld statt Farbfilter |
| Reiter „Spieler“ als eigener Reiter der Historie | angepasst | Umschalter „Teams / Spieler“ in der Karte; ein neuer Shell-Reiter braucht ein neues View (zehn Stellen) und ist Folgeauftrag |
| Achievements: große Karten je Award und Stufe mit Emblem, Stufe, Saison, Begründung und Zähler ×N; nicht Gewonnenes klein und gedimmt als Katalog-Zeile | drin | Korrekturschleife 29.11.: vorher kleine Kacheln, graue Kacheln gleich groß |
| Achievements: Leiste unten (Tagesbester ×N, Teambester ×N, Mit dem Team Meisterschalen und Disziplin-Medaillen) | drin | |
| Achievements: Laufbahn je Saison (Saison, Team, Einsätze, PP, Tag · Team, OVR mit Änderung, Award-Icons) und Säulen „PP je Saison nach Farbe“ | drin | aus Spieler-Schnappschuss und Award-Archiv; die Ranglisten-Spalte „Liga“ und die hochgerechnete laufende Saison („≈53“) fehlen: kein Kurs im Browser; Stationen-Liste und „Gesamtwert seit Start“ des Mockups fehlen (nicht im Auftrag) |
| Achievements (alle Awards, Stufen-Zähler, Tagesbester, Teambester, Mit dem Team, Laufbahn) | drin | Reiter heißt **Awards** statt Achievements: der längere Name machte den vorbestehenden Band-Überlauf größer |
| Achievements: Kurs der laufenden Saison | fehlt | Awards zählen erst nach der Vergabe; ein Kurs bräuchte das Leaders-Modell im Browser |
| Medaillen je Disziplin: 20 feste Zeilen, Gold/Silber/Bronze, Summe, letzte fünf als Embleme, Streifen je Saison, sortierbar | drin | Kurs der laufenden Saison als Spalte fehlt (wie oben) |
| Medaillenspiegel je Liga mit Schalen und Spieler-Awards | drin | Zeit-Umschalter „Saison · Kurs / Alle Saisons“ fehlt, es zählen nur gebuchte Saisons |
| Medaillenspiegel je Disziplin: Übersicht, Rekordhalter (Gold L1, Gold L2, Gold-Serie, Punkte), Tabelle L1 und L2 getrennt, Siegerliste, Gewichte 10/6/2 und 5/3/1 | drin | Gold-Serie nur innerhalb einer Liga (Chris 24.11.), Liga-2-Marke „II“ als CSS auf dem Emblem |
| Spieler-Awards-Katalog und Team-Awards-Katalog (Leaders › Auszeichnungen) | fehlt | nicht im Auftrag dieses Baus; der Katalog steht in `awards-katalog.ts` und abgeblendet im Reiter Awards |
| Medaillen im Teamprofil | angepasst | Team-Seite reserviert nur einen Rasterplatz (`TeamProfilAwardsPlatz.tsx`): dort Zählstreifen und ein Knopf, der Medaillen und Spiegel in einem Blatt öffnet |

Korrekturschleife: erste Aufnahmen zeigten (1) die Taktik statt der Zielansicht (die Spielfluss-Weiche springt beim ersten Laden; das Skript ruft die URL ein
zweites Mal auf), (2) eine abgeschnittene Spalte Marktwert in der Spieler-Historie (Spalten verschmälert), (3) falsche OVR-Änderungen (siehe Abweichung 1 zu
Most Improved: Schnappschuss-OVR ist liga-relativ, nicht mit `Player.ovr` vergleichbar; die Spieler-Historie nimmt jetzt nur Schnappschuss-Werte).

## 5. Wegwerf-Kopie für die Aufnahmen

Der Live-Spielstand steht in Saison 2, es gibt kaum Historie. Alle Aufnahmen stammen deshalb von einer **Wegwerf-Kopie** (`/tmp`, nie in einen echten
Spielstand zurückgeschrieben): `scripts/baue-awards-historie-wegwerfkopie.ts` legt ein neues Spiel an, führt den Liga-Draft aus und lässt den Admin-
Simulationslauf Saisons spielen (Spieltage, Saisonende, Medaillen, Awards, Saisonwechsel, Auf- und Abstieg). Das Skript bricht ab, wenn
`OLY_APP_SQLITE_PATH` nicht unter `/tmp` liegt. **Alle Namen, Punkte, Awards und Medaillen in den Bildern sind Simulation**, keine Ergebnisse der Olympiade.
`scripts/screenshot-awards-historie.ts` nimmt die Ansichten aus der echten App auf (Dev-Server mit `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0`,
unter `flock /tmp/oly-aufnahme.lock`); `scripts/pruefe-awards-wegwerfkopie.ts` liest die Kopie und zählt Awards und Medaillen je Saison.

Stand der Kopie für die Bilder: **2 Saisons gespielt** (Saison 3, Spieltag 1), 54 Awards in Saison 1, 60 in Saison 2, je 120 Medaillen; die Saisonwechsel
(Medaillen, Awards, Archiv, Auf- und Abstieg, Stempel `wirkungVorsaison` für 39 Spieler) liefen durch. Die Kopie entstand **vor** der Umstellung des Most
Improved Player; er fehlt deshalb in den Bildern. Mehr als zwei Saisons waren in der Zeit nicht drin (je Saison rund 12 Minuten mit Chromium-Vorlauf), die
Bilder zeigen daher „Letzte 5“ nicht in Aktion. Gelaufen mit `PLAYWRIGHT_BROWSERS_PATH` auf eine Linkfarm, weil die vorinstallierte Chromium-Version
(1243) nicht zu der von Playwright erwarteten (1223) passt.

## 6. Was fehlt und warum

- **Kapitän der Saison, Sprung der Saison**: Datenquelle fehlt (siehe Abweichung 2). Im Katalog gelistet, nicht vergeben.
- **Moral +1 je Tagesbester sofort** und **Team-Moral aus Meisterschale**: nicht gebaut (Abweichungen 3 und 4).
- **Gebäudewert im Vermögen**: nicht im Archiv.
- **Leaders › Auszeichnungen** (Spieler-Awards-, Team-Awards-Katalog mit Kurs), **Kurs der laufenden Saison** in Medaillen und Awards: nicht im Auftrag.
- **Spieler-Historie**: Klassenfarben-Filter, PP-nach-Farbe-Tafel; eigener Shell-Reiter.
- **Eine Mess-Saison zur Größe der Wirkung** (Konzept 11.8 Frage 2): die Werte stehen wie vorgeschlagen, nachgestellt wird nach einer Mess-Saison.
- **Saisonwechsel am Live-Abbild** (`e2e-saisonende-am-save-abbild.ts`) wurde nicht gefahren; stattdessen liefen zwei volle Saisonwechsel auf der Wegwerf-Kopie durch.
- **Tests:** neu `tests/awards-vergabe-und-regel.test.ts` (16) und `tests/awards-historie-modell.test.tsx` (11); umgestellt `historie-ewige-tabelle-verlauf` und `historie-transfers-kaderaufbau`. Quelltext-Wächter: 179 von 180 Dateien grün, rot nur `arena-kulisse-motor` (kein passendes Chromium lokal). Wertungs-Fingerabdruck `GESAMT aaad43ff834a (93)`, Engine nicht angefasst.
