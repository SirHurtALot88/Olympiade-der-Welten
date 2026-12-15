# Freundschaften und Rivalitäten für alle 20 Disziplinen (Konzept, 15.12.)

Auftrag (Chris, 15.12.): Rivalitäten **und** Freundschaften zwischen Spielern als gemeinsames System für alle Disziplinen, nicht als Einzelfall je Disziplin. Nur Konzept und Mockup, kein Spielcode, keine Messläufe.
Mockup: `public/mockups/beziehungen-15-12.html` (drei Reiter: Spielerakte, Aufstellung, Arena; gestellte Szenen, nichts gerechnet; Namen, Klassen, Teams echt aus dem Bestand, Beziehungen erfunden; das Standbild im Reiter Arena ist aus dem Hockey-Mockup). Aufruf `?ansicht=akte|aufstellung|arena&still=1`. Aufnahmen bei 1920×1080 in `/mnt/project-files/beziehungen/`.

Gelesen wurde gezielt: `lib/rivalries/*`, `lib/foundation/team-relationship.ts`, Bibel Abschnitt 6 und Interview-Frage „Beziehungen im Kader“, `kampfsystem-leicht-15-12.md` (Nutzen-Formel), `battlefield-varianten-15-12.md`, `takeshi-varianten-15-12.md`, `persoenlichkeits-taxonomie-konzept-08-11.md` (Züge), `lib/season/player-support.ts`. Dazu die Stände aus den offenen Varianten-PRs (Hockey #2317, Basketball #2315, Disziplin-Übersicht #2289), soweit sie Groll und Revanche nennen.

## 0. Kurzfassung

1. **Zwei Ebenen, sauber getrennt.** Die **Team-Ebene** gibt es schon (Matrix −5 bis +5, `lib/rivalries/team-rivalries.ts`) und bleibt, wie sie ist. Neu ist die **Spieler-Ebene**: eine Beziehung je Spielerpaar. Die Team-Matrix ist der **Wind** (Derbys machen Ereignisse zwischen den Teams gewichtiger), die Spieler-Beziehung ist das **Wetter** (wer wem was angetan oder geholfen hat).
2. **Beziehungen entstehen nur aus dem, was passiert**, und nur bei **echter Nähe** (Chris 13.12.: Akteur und Ziel in Rechnung **und** Bild direkt beieinander). Es gibt keine ausgewürfelten Freundschaften. Große Dinge (Verrat, Verletzungsfoul, Rettung) hinterlassen eine **Narbe**, die nie von selbst verblasst und nur durch viele große Gegenereignisse mit demselben Spieler langsam abgebaut wird (Chris 15.12.: „theoretisch ja, aber schwer“).
3. **Wirkung ist Verhalten, keine Punkte.** Eine Beziehung schiebt die Entscheidung einer Figur um höchstens ±0,3 (derselbe Deckel wie in `kampfsystem-leicht-15-12.md`): Freund schützen, Rivalen angreifen, Freund schonen, Rivalen im eigenen Team zögerlich helfen. Niemand wird dadurch stärker oder schwächer. Dazu ein kleiner Stimmungsposten in der Moral (Vorschlag ±1 je Beziehung, gesamt ±3).
4. **Jede Wirkung ist sichtbar:** ein kurzer Faden zwischen den beiden Figuren (grün Freund, rot Rivale), Einblender („eilt zu Hilfe“, „hat noch eine Rechnung offen“), Kamera hält kurz drauf, Kommentar nennt die Beziehung. Ohne Bild gibt es keine Wirkung.
5. **Der Manager steuert über Aufstellung und Transfers**, nie über einen Knopf. Freunde zusammen aufstellen bringt mehr Hilfe (Support-Spalte), Rivalen im selben Team bringen Reibung. Ein Hinweis, nie ein Zwang.
6. **Gebaut wird in acht Scheiben**, die ersten drei ohne jede Wertungsänderung. Wertungswirksam sind erst die Verhaltens-Scheiben, mit Stempel und Rückweg, Messung nur nach Chris' Ja.

## 1. Was es schon gibt (Bestand)

| Was | Wo | Stand |
|---|---|---|
| Team-Matrix −5 bis +5, **gerichtet** (A findet B −3, B findet A +3), 32 Teams, mit Ereignissen, die sie über die Saison verschieben (`rivalry_win`, `rivalry_close_finish`, `ally_shared_success` u. a.) | `lib/rivalries/team-rivalries.ts`, `lib/rivalries/team-relationship-dynamics.ts`, Typ `TeamRelationshipEventRecord` | läuft |
| Wirkt heute auf: Zielwahl der Team-Kraft (`single_rival`), Leihe, Arena-Derby (Zuschauer), Saisonziel „Rivale schlagen“, Spielplan-Anzeige, Kapitäns-Rivalitätsdruck, Freund/Feind-Farben in der Arena (blau/grün/rot) | `legacy-matchday-resolve-engine.ts`, `loan-service.ts`, `arena-stand.ts`, `team-season-objectives-service.ts`, `team-relationship.ts` | läuft |
| **Nicht** vorhanden: Verhalten auf dem Feld (Bibel Abschnitt 6: „noch nicht im Verhalten auf dem Feld“) und **jede Beziehung zwischen einzelnen Spielern** | – | Lücke |
| Hilfen werden schon je Spieler gezählt (`hilfen`, `hilfenBekommen`, `hochgezogen`, `angeschoben`, `opferSek`) und stehen in der Spielerakte als „Support“ | `lib/season/player-support.ts`, Disziplin-Laufbahn | läuft, **das ist die Quelle für Freundschaften** |
| Persönlichkeit in der Engine (`leitePers`: Bollwerk, Beschützer, Duellant, Draufgänger, Opportunist, Schleicher); die Neun-Züge-Taxonomie (Temperament, Fairness, Loyalität, Teamgeist …) ist ein Konzept vom 08.11. | `arena-engine/50-01…`, `docs/design/persoenlichkeits-taxonomie-konzept-08-11.md` | Engine ja, Taxonomie nur Konzept |
| Anknüpfungen der Disziplin-Konzepte: Hockey **Groll** und Faustkampf, Basketball **Groll/Revanche**, Battlefield **Verrat bleibt in Erinnerung** (Chris 15.12.: dauerhaft, über Saisons), TDM-Zielwahl (Beziehung höchstens ±0,3), Takeshi **Helfer der Saison** | siehe oben | gedacht, jeweils ohne gemeinsame Grundlage |
| Name im Code, der **nicht** dasselbe ist: `playerRelationshipEvents` ist das Verhältnis Spieler ↔ Verein (versprochene Rolle, Moral). Verwechslungsgefahr | `olyDataTypes.ts` (`PlayerRelationshipEventRecord`) | neues Feld deshalb `spielerBeziehungen` |

Die Bibel nennt zusätzlich das Verhältnis zu GM und Kapitän (Spielerwohl). Das bleibt **außerhalb** dieses Systems (Moral-Dienst, Kapitäns-Profil) und wird nur gelesen, nie vermischt.

## 2. Die zwei Ebenen

| | Team-Ebene (bleibt) | Spieler-Ebene (neu) |
|---|---|---|
| Wer | Team ↔ Team, gerichtet | Spieler ↔ Spieler, gerichtet gespeichert |
| Wert | −5 bis +5, Startblatt von Chris, verschiebt sich langsam | −100 bis +100, startet **bei null** |
| Woher | Startblatt, Ergebnisse, Derbys | Ereignisse in Disziplinen, gemeinsame Saisons, Transfers |
| Wirkung | Zuschauer, Saisonziele, Leihe, Team-Kraft, Farben | Entscheidung auf dem Feld, kleine Stimmung, Anzeige |
| Verbindung | **gibt Gewicht:** Ereignis zwischen Spielern aus Teams mit Matrixwert m zählt ×(1 + 0,1·\|m\|) in Richtung des Vorzeichens (Derby −5: Ärger ×1,5; Freundesteams +5: Hilfe ×1,5), sonst ×1 | **gibt später zurück** (Folge, nur nach Chris' Ja, Abschnitt 9): viele Fehden zwischen zwei Teams verschieben deren Matrixwert um höchstens ±0,5 je Saison über das bestehende `TeamRelationshipEventRecord` |

Es gibt **keine** Umrechnung von Matrixwert in Spielerpaare (das wären 196 Paare je Teampaar). Spielerpaare entstehen sparsam, nur wo etwas passiert ist.

## 3. Die Beziehung selbst

- **Wert −100 bis +100** je Spielerpaar (Anzeige nie als Zahl, nur als Stufe, siehe 6).
- **Stufen (Vorschlag):** Erzfeind ≤ −60, Rivale −59 bis −30, Reibung −29 bis −10, neutral (unsichtbar) −9 bis +9, Bekannter +10 bis +29, Freund +30 bis +59, Bund ≥ +60. **Farben:** Bund in unserem hellen Blau (`#4da3ff`, die oberste Stufenfarbe `sf-blau`, Chris 15.12.: „nicht gelb“), Freund grün, Bekannter hellgrün, Reibung orange, Rivale rot, Erzfeind dunkelrot. **Wirkung auf dem Feld erst ab Rivale und Freund**; darunter nur Anzeige und Kommentar.
- Der Wert besteht aus zwei Teilen: **laufender Anteil** (verblasst) und **Narbe** (bleibt). Wert = laufend + Narbe, Narbe höchstens ±40. **Narbe abbauen** (nie durch Zeit allein): jedes große Gegenereignis mit demselben Spieler (Rettung, gemeinsamer Titel, Zweierakt nach Verrat) baut 5 Narbe ab, ein Verrat (−30) braucht also sechs solcher Ereignisse. Zwischen Spielern verfeindeter Teams kommen die selten vor; deshalb ist Versöhnung möglich, aber schwer.
- **Gespeichert** wird nur, was |Wert| ≥ 10 hat, je Spieler höchstens **8** Beziehungen (die schwächste ohne Narbe fliegt raus). Größenordnung: etwa 450 Spieler × 8 / 2 ≈ 1.800 Paare, geschätzt 50 KB; Messung in Scheibe 1 (Spielstand-Größe ist ein bekanntes Thema, `spielstand-groesse`).
- **Gerichtet** wie die Team-Matrix: Der Verletzte trägt mehr nach als der Täter. Verrat und Verletzungsfoul schreiben auf beiden Seiten unterschiedlich viel (Tabelle 4).
- **Eine Wahrheit je Welt.** Der Wert liegt einmal im Spielstand (`seasonState.spielerBeziehungen`), nicht je Manager. **Sichtbar** ist je Manager nur, was er kennt (Abschnitt 6, Scouting-Nebel). Wechselt ein Spieler zwischen zwei Menschen-Teams, bleibt seine Beziehung dieselbe.

## 4. Wie Beziehungen entstehen

**Nur bei echter Nähe** (beide Figuren in Rechnung **und** Bild direkt beieinander, Zeitfahren höchstens 1,4 m, sonst höchstens 2 m, wie im Sicht-Wächter). Ein Ereignis, das nicht sichtbar passiert ist, zählt nicht.

| Ereignis | Beispiel-Disziplinen | Opfer / Empfänger | Täter / Helfer | Narbe |
|---|---|---|---|---|
| **Rempler, Tackle trifft** | Zeitfahren, Spurt, Hockey, Football, Basketball | −4 | −1 | – |
| **Sturz durch Tackle** | Zeitfahren, Takeshi, Spurt | −6 | −1 | – |
| **Foul mit Pfiff** | Hockey, Basketball, Football, Fechten | −8 | −2 | – |
| **Foul mit Verletzung** (Verletzung wiegt schwerer) | alle mit Schiri | −20 | −5 | −10 beim Opfer |
| **Stockschlag, Faustkampf** | Hockey | −12 | −12 | – |
| **Weggeschnappt** (Beute, Stab, Sieg-Moment, Seil gekappt) | Wettessen, Climbing, Staffel, Gewichtheben | −5 | −1 | – |
| **Verrat** (Bündnis gebrochen) | Battlefield, Mini-DM | −30 | −10 | −30 beim Verratenen |
| **Ausgeschaltet** (TDM, kommt zurück, deshalb klein) | TDM | −2 | 0 | – |
| **Hilfe** (heilen, abfangen, Räuberleiter, anschieben, Windschatten geben, Löser schützen) | TDM, Takeshi, Zeitfahren, Climbing, I-Spy | +4 | +2 | – |
| **Rettung in Not** (aus Gefahr geholt, Verletzung abgewendet) | alle Team-Disziplinen | +10 | +4 | +5 beim Geretteten |
| **Zweierakt gelungen** (Rammbock zu zweit, Tandem, Duett, Tauziehen als Paar) | Battlefield, Gewichtheben, Schach, Showcase | +3 | +3 | – |
| **Respekt** (knappes Duell, Abstand unter 2 %, fair) | alle mit Direktvergleich | +2 | +2 | – |
| **Gemeinsame Saison im selben Team** | alle | +3 je Saison, bis +25 | | – |
| **Titel zusammen** | alle | +5 | +5 | – |

Zahlen sind **Vorschlag** (Startwerte für spätere Abstimmung, nicht gemessen).

Regeln dazu:
- **Gewicht aus der Team-Matrix** wie in Abschnitt 2, **Gewicht aus der Persönlichkeit** zwischen ×0,75 und ×1,5: Beschützer: Freundschaft wirkt ×1,5; Duellant: Rivalität ×1,5; Draufgänger: Ärger ×1,25; Bollwerk: alles ×0,75; Opportunist: Freundschaft wächst ×0,5; Schleicher: Groll wächst normal, wirkt später (Rachezug, siehe 5). Die Taxonomie-Züge (Temperament, Fairness, Loyalität) können später dieselbe Rolle übernehmen, sobald sie gebaut sind.
- **Deckel je Spieltag:** gewöhnliche Ereignisse zählen je Paar höchstens ±12, große (Verrat, Verletzungsfoul, Rettung) zählen voll, aber höchstens eines je Paar und Spieltag. Eine wilde Partie kippt also keine Welt.
- **Verblassen** bei jedem Saisonwechsel: laufender Anteil ×0,85, ohne Begegnung in der Saison ×0,7. **Versöhnung** kommt von selbst: gemeinsame Saison im selben Team +3, Zweierakt +3. Die **Narbe bleibt**. So wird aus einem Verrat (−60, Erzfeind) mit den Jahren ein **Rivale** (−30), in der Regel auf Dauer (Chris 15.12.: Verrat bleibt in Erinnerung, Versöhnung nur „theoretisch, aber schwer“, Abbau siehe Abschnitt 3).
- **Transfers:** Beziehungen wandern mit dem Spieler. Wechselt ein Freund weg, bleibt er Freund (Ex-Teamkollege), nur ohne gemeinsame Saison-Zugabe. Kommt ein Erzfeind ins eigene Team, gibt es eine Meldung und die Stimmung (Abschnitt 5, Posten 2) wirkt.
- **Legenden-Nachrichten** (Bibel) können Beziehungen erzählen („hat X nie verziehen“); Folge, kein Teil der ersten Scheiben.
- **Start (Chris 15.12.):** alles bei null, **außer** der Story-Text sagt etwas anderes. Gesucht wurde in den Story-Texten aller 2.984 Spieler (`flavorDe`, `flavorEn` in `oly-player-stats.json`): Gefunden ist **Kiti und Kati**, die Messingflut-Zwillinge („jüngere Schwester“, „ältere Hälfte der Messingflut-Zwillinge“). Sie **starten als Bund** (laufend +25, Narbe +40, die Geschwister-Narbe baut sich nur durch große Gegenereignisse ab). Sonst nennt kein Text zwei Spieler beim Namen als verwandt oder verfeindet; Beziehungen ohne Namen („sein Vater“) ließen sich nicht zuordnen. Weitere Paare trägt Chris bei Bedarf nach, in einer kleinen Datei `data/source/spieler-startbeziehungen.json` (Name, Name, Stufe, Anlass).

## 5. Was Beziehungen bewirken

Es gibt **vier Wege**, und nur zwei davon berühren die Wertung.

**Weg 1, Entscheidung (Verhalten, wertungswirksam).** In die bestehende Nutzen-Formel der Kampf-Entscheidung (`Nutzen = Lage × Neigung + Beziehung + Dranbleiben − Risiko`, `kampfsystem-leicht-15-12.md`) geht der Posten „Beziehung“ mit **−0,3 bis +0,3**. Die Stärke wächst mit der Stufe: Rivale/Freund 0,1, Erzfeind/Bund 0,3, dazwischen gleitend (0,1 + 0,2 × (|Wert| − 30) / 30). Vier Grundwirkungen:

| Grundwirkung | Auslöser | Was die Figur tut | Was man sieht |
|---|---|---|---|
| **Schützen und Helfen** | Freund in Gefahr oder Hilfe nötig | dreht um, hilft eher und früher | grüner Faden, „eilt zu Hilfe“ |
| **Revanche** | Rivale als mögliches Ziel, offene Rechnung | nimmt ihn eher aufs Korn, bleibt länger dran | roter Faden, „hat noch eine Rechnung offen“ |
| **Schonen** | Freund als Gegner im Weg | weniger Kontakt (Rempler-Schwelle höher), Zweikampf fair | Handschlag-Moment nur wo es ihn schon als Bild gibt; sonst Einblender „lässt ihn ziehen“ |
| **Zögern** | Rivale im **eigenen** Team braucht Hilfe oder Pass | hilft später, schaut weg, **nie** ganz verweigern | Einblender „schaut weg“, Kommentar |

**Weg 2, Stimmung (wertungswirksam, klein).** Freund im Kader +1, Rivale im Kader −1, Erzfeind −2, Bund +2, Summe je Spieler höchstens **±3** Moralpunkte. Läuft über den bestehenden Moral-Dienst (`lib/morale/player-morale-service.ts`, neuer Grund-Text „Freund im Team“ / „Erzfeind im Team“) und damit über den vorhandenen Moral-Kanal in die Eignung (Schalter `OLY_FORM_MORAL`). Das ist der **einzige** Weg, auf dem ein Manager Beziehungen in Punkte übersetzt, und er ist klein.

**Weg 3, Anzeige und Kommentar (wertungsneutral).** Spielerakte, Einsatzliste, Vorstellungstafel („2. Aufeinandertreffen“), Inbox, Liga-News, Rekordbuch, Kommentarzeilen (Abschnitt 6).

**Weg 4, Manager-Entscheidung (kein Mechanismus, nur Information).** Aufstellung (Freunde zusammen, Rivalen trennen), Transfers (Erzfeind im Zielteam, Freund geht), Verkauf. Der Preis ist sichtbar und klein; es gibt **keinen Knopf**, der Beziehungen kauft oder löscht.

**Sieben Grenzen, damit es nicht dominiert:**
1. Deckel ±0,3 auf der Entscheidung, keine Wertänderung an Attributen oder Eignung.
2. Je Figur wirken höchstens **ein Freund und ein Rivale** gleichzeitig (der stärkste in Reichweite).
3. Wirkt nur bei **echter Nähe**; eine Beziehung **erzeugt nie Nähe** (Messhebel erzwingen nie Kontakt). Rivalen suchen sich nur unter den ohnehin erreichbaren Zielen aus.
4. Stimmung höchstens ±3, Deckel je Spieltag und Paar (Abschnitt 4).
5. Verletzungsrisiko steigt durch Rivalität **nicht**; Verletzungen entstehen nur aus der bestehenden Foul-Regel.
6. Die Jury wird **nie** beeinflusst (Showcase, Eiskunstlauf: Wertung bleibt Attribut und Auftritt).
7. Kein Zwang in der Aufstellung, keine Strafe des Vorstands für Beziehungen.

### Wirkung je Disziplin-Typ

| Typ | Disziplinen | Entstehen aus | Wirkt als | Sichtbar |
|---|---|---|---|---|
| **Kampf im Feld** | TDM, Mini-DM, Battlefield, Fechten | Treffer und Ausschaltungen (klein), Rettung durch Heiler/Abfangen, **Verrat und Bündnis** (Battlefield) | Zielwahl: Freund schützen, Rivale aufs Korn (TDM-Formel), Battlefield: Bündnis eher mit Freunden, Verrat prägt die Saison darauf | Faden, Einblender, Kamera auf beide; Vorstellungstafel „offene Rechnung“ |
| **Bahn und Rennen** | Zeitfahren, Spurt, Staffel, Takeshi, Climbing | Rempler und Sturz, Windschatten und Anschieben, Räuberleiter, Seil gekappt | Freund bekommt eher Windschatten oder Hilfe, Rivale eher Kontakt und **Zögern** bei Hilfe; das Opfer für den Teamkollegen (Chris-Bild: langsamer Fahrer tackelt für den schnellen Kollegen) wird für einen Freund wahrscheinlicher | Faden bei Überholmoment, „bietet Windschatten“, „lässt ihn hängen“ |
| **Ballspiel** | Hockey, Basketball, Football, Tennis | Foul, Stockschlag, Faustkampf, Block, Pass | Revanche-Check und Revanche-Block (Groll), Pass eher zum Freund, **Faustkampf: Freunde eilen zu Hilfe** (nur die Nächsten, nie die ganze Bank) | Groll-Einblender, Faden Pass-Linie, Kommentar „Rechnung beglichen“ |
| **Tisch und Aufgabe** | Schach, Wettessen, Gewichtheben, Breaking, I-Spy | Weggeschnappt (Klauen, Tauziehen, Störung), Zweierakt, Löser schützen | Rivale stört eher, Freund schützt den Löser eher (I-Spy), Tauziehen und Seil als Paar mit Freund | Faden zwischen Störer und Ziel, „schützt den Löser“ |
| **Jury und Bühne** | Showcase, Eiskunstlauf | Zweierakt (Duett), Sabotage-Versuche | **Nur Verhalten der Konkurrenten und Optik** (Anfeuern, Buh-Ruf, Kufe im Anlauf), Wertung der Jury nie | Einblender, Kommentar |

**Wichtig:** Das sind Neigungen in der bestehenden Entscheidung jeder Disziplin. Jede Disziplin bekommt die Wirkung erst, wenn ihre eigene Entscheidungs-Logik (TDM P8, Zeitfahren-Feld, Hockey/Basketball-Varianten) dafür bereit ist. Das System liefert **Beziehungswert und Stufe**, die Disziplin fragt `beziehungFuer(a, b)` und rechnet ihren Posten selbst. Dadurch bleibt jede Disziplin ihr eigener Herr.

## 6. Wie man es sieht

**Spielerakte:** Block „Beziehungen“. Bis zu drei Freunde und drei Rivalen, je Zeile Porträt in Klassenfarbe, Name, **Stufe als Wort** (keine Zahl neben der Stufe, Chris' Regel), eine Stufenleiste (drei Stufen Feindschaft, Mitte, drei Stufen Freundschaft), **Anlass in einem Satz** („Verrat in Battlefield, Saison 2“, „Räuberleiter im Takeshi, Saison 3“), Zeile „Narbe“ wenn vorhanden. Darunter eine kurze **Zeitleiste der großen Ereignisse** (nur große, nicht jeder Rempler). Passt zur Bibel: „Spielerakte mit großen Ereignissen, Spieler erinnern sich“. Mockup Reiter 1.

**Aufstellung und Kader:** Zwischen zwei Slots ein kleines Band („Freund“, „Reibung“), Tooltip mit Anlass; Kader-Seite eine Zeile „Zusammenhalt: 4 Freundespaare, 1 Reibung“. Nie Zwang, nur Hinweis. Mockup Reiter 2.

**Transfermarkt:** Hinweis-Zeile am Spieler („Erzfeind von Camille im Kader“, „Freund von Elyssa im Zielteam“).

**Arena:** Wenn eine Beziehung wirkt (Weg 1): kurzer **Faden** zwischen beiden Figuren (grün Freund, rot Rivale, gestrichelt, 2 bis 3 Sekunden), Einblender im bestehenden Stil der Groll-Chips („Groll: Revanche“, „eilt zu Hilfe“), die Regie-Kamera hält beide im Bild. **Akteur und Ziel stehen zusammen im Bild**, sonst gibt es die Wirkung nicht. Vor dem Spiel in der Vorstellungstafel: „Revanche, 2. Aufeinandertreffen“ (Quelle ist heute `arena-vorstellung-tafel.ts` mit der Team-Rivalität). Mockup Reiter 3.

**Kommentar und Inbox:** Zeilen mit Beziehung („Der kennt er noch vom letzten Jahr“, „Camille hat Issyria nicht verziehen“). Inbox-Meldung bei Stufenwechsel („X und Y sind jetzt Freunde“, „Y hat X den Verrat nicht verziehen“). Rekordbuch: „Größte Fehde der Liga“, „Treuester Freund“.

**Scouting-Nebel und Mehrspieler:** Beziehungen **eigener** Spieler sind voll sichtbar. Fremde Beziehungen deckt das **Scouting** auf (Chris 15.12.: „beim Scouting“): Scouting-Bericht und Scouting-Auftrag zeigen sie wie andere verdeckte Dinge, mit Stufe als Wort, nie „~Zahl“. Was im Spiel als Faden und Einblender gezeigt wird, ist natürlich sichtbar (Bild = Wertung); ob es danach in der Akte des fremden Spielers stehen bleibt, ist ein Detail für Scheibe B3 (Vorschlag: ja, als „im Spiel gesehen“). Sichtbarkeit wird je Manager gespeichert (Chris, Franky, Ramona getrennt), der Wert selbst liegt einmal in der Welt. KI-Teams nutzen dieselben Regeln und dieselben Informationen wie Menschen.

## 7. Wertung, Stempel, Rückweg

- **Scheiben 1 bis 3 sind wertungsneutral** (Daten, Buchung, Anzeige): neue Felder liegen in einer **Seitentabelle** (`seasonState.spielerBeziehungen`), nicht an Läufer- oder Spielerobjekten; der **Fingerabdruck** der Wertung darf sich nicht bewegen (`pruefe-wertung-fingerabdruck.mjs --soll-pruefen`).
- **Scheiben 4 bis 6 und 8 verändern die Wertung** (Verhalten, Moral): Stempel `seasonState.spielerBeziehungenRegel` mit Funktion `spielerBeziehungenFuer(gameState)` in `lib/resolve/`, nie `process.env`; neues Spiel ab Saison 1, laufender Spielstand ab nächstem Saisonwechsel; Rückweg `OLY_SPIELER_BEZIEHUNGEN=aus`, Notbremse `aus-sofort`; angelegt mit `node scripts/neue-regel.mjs spielerBeziehungen --env OLY_SPIELER_BEZIEHUNGEN --umschlag`. Bei „aus“ wird weiter **gebucht** (die Geschichte entsteht), nur das Verhalten bleibt unverändert; dadurch lässt sich jederzeit wieder einschalten.
- **Absichtliche Wertungsänderung:** Soll-Datei des Fingerabdrucks mit `--soll-schreiben` neu, geänderte Zeilen im PR nennen.
- **Messung:** keine jetzt. Wenn Chris „ja“ sagt: je Verhaltens-Scheibe eine Kontrollmessung „an gegen aus“ mit **rho ≥ 0,75** (Schranke) und möglichst unverändert, **Pp-Abweichung ≤ 25**, plus der Sicht-Wächter (Nähe, Blick, Kamera). Erwartung: kleiner als ein Prozentpunkt rho, weil nur knappe Entscheidungen kippen.
- **Mehrspieler:** nie `teams[0]` oder „Chris“ fest; Schreibweg über `authorizeServerRoomWrite`; Sichtbarkeit je Manager; delegierte Bereiche bekommen die Hinweise nicht, aber die Wirkung (sie ist Welt, nicht Menü).

## 8. Bauplan in Scheiben

Jede Scheibe ist **eine** kleine Sonnet-Aufgabe mit **einem** PR. Opus macht den Abgleich gegen Bibel und Kontakt-Check und das Review. Keine neuen PixelLab-Figuren in Stufe 1.

| # | Scheibe | Inhalt | Liest nur | Wertung |
|---|---|---|---|---|
| **B1** | Kern | Typ und Seitentabelle `spielerBeziehungen`, Funktion `beziehungFuer(a, b)` mit Stufe, Verblassen und Narbe am Saisonwechsel, Obergrenze 8 je Spieler, Persistenz gepackt, Größenmessung, Stempel angelegt (noch ohne Wirkung) | `olyDataTypes.ts` (Typ), `save-repository.ts`, `season-completion-service.ts`, `docs/regeln/regel-stempel-vorlage.md` | neutral |
| **B2** | Ereignisse buchen | Engine und Headless melden „Begegnungen“ (Paar, Art, Abstand) im Ergebnis; Buchung mit Tabelle aus 4, Deckel, Matrix-Gewicht, Persönlichkeit; zuerst Zeitfahren und TDM (haben Support- und Kontakt-Zählung); Sonde `beziehungen` | `player-support.ts`, Laufbahn-Zähler, `arena-headless-runner.ts`, Sicht-Wächter-Doku | neutral |
| **B3** | Anzeige | Spielerakte-Block, Einsatzliste-Bänder, Kader-Zeile, Transfer-Hinweis, Inbox-Zeilen; Nebel je Manager; Abgleich mit Mockup bei 1920 und 2560 | Mockup, `docs/regeln/ui-stil.md` | neutral |
| **B3b** | Arena-Baustein | Faden, Einblender, Kamera-Halt, Kommentarzeile als **ein** wiederverwendbarer Baustein (Modul unter `arena-engine/`, danach `engine-zusammensetzen.mjs`); eine Probeszene im Zeitfahren | `arena-engine/CLAUDE.md`, Kommentar-Abspieler (Modul 70-02) | neutral |
| **B4** | Wirkung Kampf | TDM-Nutzen-Formel (Posten Beziehung ±0,3), Mini-DM, Battlefield-Zielwahl und Verrat-Buchung; Stempel an, Soll neu | `kampfsystem-leicht-15-12.md`, `battlefield-varianten-15-12.md`, TDM P8-Dateien | **ja** |
| **B5** | Wirkung Bahn | Windschatten anbieten, Hilfe geben oder verweigern, Opfer-Tackle für Freund, Takeshi-Räuberleiter, Climbing-Seil | `zeitfahren-feld-windschatten`, `takeshi-varianten-15-12.md` | **ja** |
| **B6** | Wirkung Ball und Tisch | Groll und Revanche (Hockey, Basketball), Pass zum Freund, Faustkampf mit Eilen zu Hilfe, Tisch-Disziplinen (Störung, Schutz des Lösers) | Hockey-/Basketball-/I-Spy-Varianten-Docs | **ja** |
| **B7** | Stimmung und Transfer (Chris 15.12.: ja) | Moral-Posten ±1 (gesamt ±3), Hinweise bei Kauf und Verkauf, Vorstellungstafel „Revanche“ | `player-morale-service.ts`, `arena-vorstellung-tafel.ts` | **ja** (klein) |
| **B8** | Folgen (Chris 15.12.: „ist möglich ja“, Bau später) | Rückkopplung ins Team-Derby (±0,5 je Saison), Legenden-Nachrichten, Rekordbuch „Größte Fehde“ | `team-relationship-dynamics.ts` | Team-Ebene |

Reihenfolge: B1, B2, B3, B3b, dann B4 bis B7 je nach Reife der Disziplinen (TDM zuerst), B8 zuletzt. Höchstens ein Thread gleichzeitig an derselben Disziplin; B4 wartet auf TDM P8b (#2323) und P8c.

**Assets und Posen:** Stufe 1 braucht **nichts Neues aus PixelLab** (Faden und Einblender sind Oberfläche). Wunschliste für später, nur mit Chris' Freigabe und in die Animationsbedarf-Sammlung (#2320): Handschlag, Schulterklopfen, Drohgeste, Faust zeigen, „schaut weg“.

## 9. Kontakt-Check der Bibel

1 Bild = Wertung: Wirkung nur bei Nähe in Rechnung und Bild. 2 Kontakt passend: Rache dort, wo die Disziplin Kontakt hat, nie neuer Kontakt. 3 Rollen sichtbar: Beschützer, Heiler schützen Freunde. 4 **Persönlichkeit sichtbar:** das ist der Kern (wen angreifen, wen schützen). 5 Dreck mit Folgen: Foul mit Pfiff und Verletzung schreibt Narbe. 6 Spannung: Revanche, Wiedersehen, Verrat. 7 Dauer unverändert, keine Zeitlupe. 8 Team- und Solo-Wertung unberührt. 9 Mehrere Wege: Freunde zusammen oder gemischt aufstellen, beides vertretbar; Matrix gesperrt, keine Eignung berührt.
Chris-Regel „Jeder Kader hat 2 bis 6 Personen“: die Beziehungen hängen am Spielerpaar, nicht am Slot, und funktionieren bei jeder Besetzung (bei zwei Slots gibt es höchstens ein Paar).

## 10. Fragen an Chris und seine Antworten (15.12.)

1. **Startbeziehungen:** **Entschieden:** alles bei null, außer die Story-Texte sagen etwas anderes (Geschwister wie Kiti und Kati starten als Bund). Siehe Abschnitt 4, Start.
2. **Stimmung** (Freund oder Rivale im Kader bewegt die Moral um +1 / −1, gesamt höchstens ±3; das ist der einzige Weg, auf dem ein Manager Beziehungen in Punkte verwandelt, Alternative: nur Hinweise): **Entschieden: ja** (Chris 15.12.: „beziehung ja ist ok“). Freund oder Rivale im Kader bewegt die Moral um +1 / −1 (Erzfeind −2, Bund +2), gesamt höchstens ±3. Scheibe B7 ist damit freigegeben (nach B4 bis B6, Stempel und Rückweg wie in Abschnitt 7).
3. **Versöhnung:** **Entschieden:** theoretisch ja, aber schwer. Narbe baut sich nur durch viele große Gegenereignisse ab (Abschnitt 3).
4. **Nebel:** **Entschieden:** fremde Beziehungen deckt das Scouting auf (Abschnitt 6).
5. **Folgen für die Teams** (Fehden verschieben Derbys um höchstens ±0,5 je Saison): **Entschieden:** möglich, ja. Gebaut wird es in Scheibe B8 nach den Verhaltens-Scheiben.

## 11. Verbrauch dieses Threads

Nur Lesen, Schreiben, ein Mockup, keine Messläufe, keine Subagenten. Grobe Selbstschätzung siehe PR-Bericht; die echten Zahlen sieht Chris in der App (Selbstschätzungen liegen erfahrungsgemäß zu tief).
