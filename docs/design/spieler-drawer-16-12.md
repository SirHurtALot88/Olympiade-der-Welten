# Spielerkarte im Spiel (Konzept 16.12.)

Nur Konzept und Mockup, kein Spielcode. Mockup: `public/mockups/spieler-drawer-16-12.html`
(`?kontext=live|ende`, `?rang=echt|silber|gold|diamant`, `?hover=moral|feld|herkunft|verlauf3|dis1|wert7|rivale|rahmen|…`, `?still=1`).
Bilder bei 1920×1080 und 2560×1440: `/mnt/project-files/spieler-drawer/` (`vorher-nachher-*.png`, `heute-*.png`, `neu-*.png`, `rahmen-vier-stufen.png`).

**Chris, 16.12. 08:38:** Der Entwurf gefällt. Der Rahmen der Top-Spieler (Holo, Diamant usw.) bleibt in der neuen Karte erhalten.

## 1. Auftrag (Chris, 16.12.)

Die Karte, die aufgeht, wenn man im laufenden Spiel oder auf dem Spielende-Bildschirm einen Spieler anklickt, soll sauberer aussehen
und mehr über den Spieler sagen: Wie läuft sein Spieltag, wie seine Saison, wo ist er gut, warum hat er so viele Punkte, ist er in
dieser Disziplin ein Starker. Das Impact Rating braucht die Karte nicht, das sieht man schon. Dazu alles, was sein Verhalten lenkt
(Charakter, Traits, Freunde, Rivalen). Keine Sätze neben den Werten, sondern Skala und Stand wie bei den Attributen, Veränderung als
+1, +2, −5 daneben, Aufteilung und Anlass per Hover.

## 2. Befund: die Karte heute

Komponente `app/foundation/discipline-stage/DisciplineStageDrawer.tsx` (`PlayerBody`), geöffnet aus `DisciplineStageArena.tsx`
(`openDrawerPinned`). Aufnahme der echten Komponente mit dem Live-Abbild (Bubblegrim, Death Peaches): `heute-arena-drawer-1920.png`.

| Punkt | Heute |
|---|---|
| Inhalt | Kopf, Wert der aktuellen Disziplin mit Rang, Stärke/PP/MVS, vier Kernwerte, drei beste Disziplinen, Traits |
| Spieltag | fehlt ganz (keine Form, keine Karte, keine Leistung im laufenden Spiel, keine zweite Disziplin des Tages) |
| Saison | nur die Summe PP mit Rang; nicht, woher die Punkte kommen und wie die Auftritte liefen |
| Charakter, Beziehungen, Support, Verwarnungen | fehlen |
| Hover | keiner |
| Größe | fest 440 px; bei 2560×1440 wächst das HUD, die Karte nicht (17 % der Breite, kleine Schrift) |
| Platz | bei 1920×1080 bleibt das untere Drittel leer |
| Arena | wird beim Öffnen komplett abgedunkelt, obwohl das Spiel weiterläuft |

## 3. Leitgedanke

Die Karte beantwortet von oben nach unten vier Fragen, ohne Reiter und ohne Scrollen:

1. **Wie ist er heute drauf?** (Zustandsleiste)
2. **Ist er hier ein Starker, und wie läuft es gerade?** (Dieses Spiel)
3. **Warum hat er so viele Punkte?** (Saison)
4. **Wo ist er sonst gut, und wie tickt er?** (Stärken, Charakter und Umfeld)

Auf der Karte stehen nur Zahl, Skala und Veränderung. Jede eingerahmte Zahl hat eine Hover-Karte mit der Aufschlüsselung.
Die Karte ist 35 rem breit (560 px bei 1920, 747 px bei 2560, also rund 29 % der Breite) und wächst mit dem HUD.
Die Arena bleibt hell: nur ein weicher Schatten an der Kartenkante, kein Schleier über dem Bild.

## 4. Aufbau

**Kopf.** Bild mit dem Rahmen der Top-Spieler (siehe Regeln), Name, Team, Klasse in Klassenfarbe, Rasse, Schild mit Persönlichkeits-Begriff und Beiwort, Gesamtstärke
mit Liga-Rang. Pfeile blättern durch die Spieler dieses Spiels (Tasten ← →), damit man nicht jeden einzeln anklicken muss.

**Zustandsleiste.** Fünf Kacheln: Form heute, Moral (Gesicht in Farbe plus Zahl, Veränderung seit dem letzten Spieltag),
Belastung, gelegte Formkarte, Verwarnungen (Gelbe Karten bis zur Sperre). Hover zeigt jeweils die Gründe mit Plus und Minus.

**Dieses Spiel.** Große Eignung in dieser Disziplin mit Liga-Rang. Daneben die Skala: graue Säulen zeigen, wie die ganze Liga
verteilt ist, der gestrichelte Strich den Liga-Schnitt, kurze Striche alle Spieler dieses Spiels (eigenes Team und Gegner in
Teamfarbe), der goldene Strich den Spieler selbst. Zwei Marken sagen es in Worten: „2. von 12 im Feld“, „beste 8 % der Liga“.
Darunter vier Kacheln: erwartete PP, bisher geholte PP mit Abstand zur Erwartung, Rang im Spiel, eine disziplintypische Zahl
(Zeitfahren: Zwischenzeit). Die Kette „Eignung + Form + Rennen = Wertung“ zeigt, woraus die Wertung besteht. Fußzeile: Laufbahn in
dieser Disziplin und die zweite Disziplin des Spieltags. Auf dem Spielende-Bildschirm stehen dort die Endwerte („Geholt“, Zeit).

**Saison.** Sechs Zahlen (PP mit Rang, Einsätze, Schnitt, bester Rang, Top 10 und MVP, Support). „Woher die Punkte kommen“ als
gestapelter Balken je Disziplin in Achsenfarbe. „Verlauf je Spieltag“ als Säulen: grün, wenn die Wertung über der Eignung lag,
rot, wenn darunter; gestrichelte Lücken, wenn nicht aufgestellt.

**Stärken.** Alle 20 Disziplinen als Säulen, nach Wert sortiert, in Achsenfarbe. Strich = Liga-Schnitt, Ring = dort schon
Saisonpunkte geholt, Goldrahmen = die laufende Disziplin. Darunter die vier Kernwerte mit Liga-Rang.

**Charakter und Umfeld.** Die neun Persönlichkeitswerte als kleine Skalen (Mittelstrich bei 50, heller Strich = Veranlagung zu
Saisonbeginn, Veränderung der Saison als +1, −1 darunter, die zwei auffälligsten in Gold). Rechts Freunde und Rivalen mit Wert;
wer heute im selben Spiel steht, ist markiert. Unten alle Traits.

**Fußzeile.** Tasten. „Zur Akte“ gibt es nur auf dem Spielende-Bildschirm, im laufenden Spiel wirft die Karte niemanden aus der Arena.

## 5. Die Hover-Karte (ein Muster für alle Zahlen)

Immer gleich gebaut, damit man sie nach dem ersten Mal lesen kann:

1. Titel, große Zahl, Veränderung in Grün oder Rot.
2. Lage auf der Skala (Marke für den Wert, Strich für Mitte oder Liga-Schnitt, Enden beschriftet).
3. Aufschlüsselung als Zeilen mit Plus und Minus, unten die Summe.
4. Höchstens ein kurzer Hinweis, was der Wert bewirkt.

Die Hover-Karte steht links neben der Karte auf Höhe der Zahl und verdeckt die Karte selbst nie. Vorschlag: dieses Muster wird
Standard für die ganze App und kommt zuerst hier.

## 6. Regeln

- **Wissen über fremde Spieler.** Leistung, Stärken und Saison sind im Spiel bei jedem Spieler offen (wie heute, das Spiel zeigt sie
  ohnehin). Persönlichkeit folgt dem Profil-Konzept `docs/design/persoenlichkeit-profil-16-12.md` (PR #2376): Zahlen nur bei eigenen Spielern, bei fremden nur der
  Begriff nach Wissensstufe, sonst „unbekannt“. Traits und Beziehungen fremder, nicht gesichteter Spieler bleiben verdeckt.
- **Rahmen der Top-Spieler bleibt (Chris, 16.12.).** Das Bild trägt denselben Rahmen wie überall in der App, aus
  `getPlayerStarTier` (`lib/foundation/player-star-tier.ts`) nach dem Liga-Rang der Gesamtstärke: Diamant bis Rang 3, Gold bis
  Rang 10, Silber bis Rang 25, Bronze bis Rang 50, ab den besten 10 zusätzlich der Holo-Schimmer. Die Karte erfindet keine
  eigene Stufe und keine eigenen Farben (`--nl-diamond`, `--nl-gold`, `--nl-silver`, `--nl-bronze`). Unter dem Bild steht die
  Stufe als kleine Marke („Top 3“), der Hover nennt die Grenzen. Ohne Stufe bleibt ein schlichter Ring.
- **Mehrspieler.** „Eigen“ heißt: Team des aktiven Managers (`activeManagerTeamId`, `canOwnerManageTeam`), nie fest ein Team.
- **Gezeigt = gebucht.** Jede Zahl liest dieselbe Funktion wie die Wertung (Form über `formkartenZerlegungFuerSpieler`, Erwartung
  wie das HUD, Persönlichkeit über `persoenlichkeitVon`, Beziehungen über `beziehungenAnzeigeFuer`). Die Karte rechnet nichts selbst.
- **Ohne Stempel keine Zeile.** Ist eine Regel im Spielstand nicht aktiv (Persönlichkeit, Beziehungen, Schiri), fehlt ihr Teil,
  statt leer dazustehen. Ein Anlass erscheint erst, wenn er im Spielstand protokolliert ist; es wird nichts erfunden.
- **Texte.** Keine Fürwörter und keine geschlechtlichen Formen (befreundet, Rivalität), Zahlen statt Notenstufen.
- **Reine Anzeige.** Der Fingerabdruck der Wertung bewegt sich nicht.

## 7. Was es im Code schon gibt und was fehlt

| Teil | Stand |
|---|---|
| Stärke, PP, Ränge, Kernwerte, 20 Disziplinwerte, Saisonpunkte je Disziplin, Laufbahn, Moral mit Gründen, Belastung | vorhanden (`buildPlayerDrawerDataFromGameState`) |
| Auftritte je Spieltag (Eignung, Wertung, Rang, PP, Support) | vorhanden (`playerDisciplinePerformances`) |
| Liga-Verteilung und Feld dieses Spiels | aus den Spielerwerten und der Aufstellung des Spiels ableitbar |
| Erwartete und geholte PP im Spiel, Form, Formkarte | im HUD vorhanden, für die Karte durchreichen |
| Persönlichkeitswerte, Begriff | Kern vorhanden (PR #2375), Anzeige-Regeln aus PR #2376 |
| Freunde, Rivalen | vorhanden, sobald der Spielstand einen Beziehungs-Stand hat (heute im Live-Stand noch nicht) |
| Verwarnungen | Kartenkonto im Spielstand vorhanden |
| Anlass einer Veränderung (Persönlichkeit, Beziehung), Moral-Veränderung seit letztem Spieltag | fehlt, braucht ein kleines Protokoll im Spielstand |

## 8. Bau in drei Scheiben (erst nach Chris' „bau das“)

- **D1 Gerüst:** neue Komponente mit eigenem CSS im rem-Maß des HUD statt `PlayerBody`, Kopf mit dem Rahmen der Top-Spieler, Zustandsleiste (Moral, Belastung),
  Saison, Stärken, gemeinsame Hover-Karte. Blättern mit ← →. Arena bleibt hell.
- **D2 Dieses Spiel:** Skala mit Liga und Feld, erwartete und geholte PP, Wertungskette, Form und Formkarte, Fassung für das Spielende.
- **D3 Charakter und Umfeld:** neun Werte, Traits, Freunde und Rivalen mit den Wissensregeln; Anlass-Zeilen, sobald das Protokoll steht.

Jede Scheibe endet mit Aufnahmen aus der echten App bei 1920×1080 und 2560×1440 neben dem Mockup. Die Team-Karte (`TeamBody`)
bleibt zunächst, wie sie ist, und wird danach im selben Stil nachgezogen.

## 9. Offene Fragen an Chris

1. Die neue Karte ist etwa ein Viertel breiter als heute (29 % statt 23 % des Bildschirms), dafür steht alles ohne Scrollen und
   ohne Reiter drauf. In Ordnung, oder lieber schmal mit zwei Reitern?
2. Beim Klick auf einen Gegner: Leistung und Stärken offen wie heute, Charakter-Zahlen aber nur bei eigenen Spielern. Passt das?
3. Soll die Hover-Karte (Zahl, Skala, Plus und Minus) als Standard für die ganze App gelten und Seite für Seite nachgezogen werden?

## 10. Echt und Beispiel im Mockup

Echt aus dem Live-Abbild vom 16.12. (Spielstand „CF1“, Saison 1, nach Spieltag 6): alle Werte, Ränge, der Bronze-Rahmen (Liga-Rang 42), Saisonpunkte, die vier
Auftritte, Moral mit acht Gründen, Belastung, die neun Persönlichkeitswerte, Liga-Verteilung im Zeitfahren (439 Spieler) und die
Eignung der zwölf Läufer. Beispiel: die Rahmenstufen Silber, Gold und Diamant über `?rang=` (nur zum Ansehen), alles vom laufenden Spiel, Formkarte, Verwarnungen, Support, Veränderungen mit Anlass, Freunde
und Rivalen, Wirkungstexte der Traits.
