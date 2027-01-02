# Schatten-Welt: Ausland mit 160 Klubs (T1, 19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitt 11/11a, Wirtschaftsrechnung `/mnt/project-files/analyse-19-12/bericht.md`.
Chris 18.12./19.12.: vier Auslands-Kontinente mit je 40 Klubs (2 Ligen zu 20), die nur mit Zahlen mitlaufen; Spieler aus dem freien Pool;
ungleich stark; unsere Ligen dürfen nicht ausbluten. **Standard AN** (Chris will testen). Diese Scheibe hat **keine Angebote ans Ausland**
(nächste Scheibe) und **keine Anzeige** (Mockup `public/mockups/schatten-ligen-teamprofil-19-12.html`).

## Was passiert wann (nur am Saisonwechsel, nie beim Klick)

`lib/progression/season-end-progression-batch.ts` ruft nach den Team-Entwicklungen:
1. `entwickleNichtGefuehrteSpieler`: alle Spieler **ohne Kader** (Ausland und freier Pool, ~2.450) entwickeln sich mit `buildOrganicSeasonProgression`
   (Potenzial, Klasse, Regression; Training und Leistung gibt es für sie nicht). Die Engine liefert dafür im Mittel −1,2 bis −1,6 Attributpunkte;
   das wird gleichmäßig auf die zwölf Attribute zurückgerechnet (Liga-Mittel 0, Decke aus dem Potenzial-Record bleibt). Spitze etwa +8 statt +15.
2. Marktwerte der ganzen Liga werden danach wie immer neu gerangt (`finalizeSeasonEndProgressionLeagueEconomy`).
3. `schattenSaisonende`: ohne Welt → **anlegen** (Erstverteilung); mit Welt → **Jahresabschluss**; Schalter `alt` → Welt **auflösen**.

Rechenzeit am Abbild (40 Teams, 2.984 Spieler): Entwicklung ~1,0 s, Schatten-Schritt 0,05 bis 0,3 s.

## Daten und Speicherort

- Statische Teams: `data/source/schatten-teams.json` (160 Klubs, Ruf, Farben, Mini-Story), Lesen über `SCHATTEN_STAMM` / `SCHATTEN_KONTINENTE`.
- Spielstand: `gameState.schattenWelt` (oberste Ebene, wie `merkliste`; persistiert in `save-repository.ts`, 3 Stellen). Je Klub `{id, k, liga, kasse, spieler:[{p, g, e}]}`
  (Spieler-Kennung, Jahresgehalt, letzte Vertragssaison), dazu `verlauf` (eine Zeile je Kontinent und Saison, letzte 5 Saisons).
- Stempel `seasonState.schattenWelt` (`lib/resolve/schatten-welt.ts`, `nurBattle`, `neuErstAbSaisonwechsel`), Rückweg `OLY_SCHATTEN_WELT=alt`.
  Am Saisonwechsel gibt es den Stempel der kommenden Saison noch nicht; der Schritt fragt deshalb den Schalter (`schattenSaisonwechselAktiv`).

## Wirkung auf unser Spiel

- **Auslands-Spieler sind für uns nicht frei:** `transfermarkt-local-service.ts` zählt sie zu `rosterPlayerIds` (Markt, KI-Käufe, Kaufprüfung). Cache-Schlüssel trägt den Abschluss.
- Der freie Pool schrumpft von ~2.450 auf **~400 bis 850** (je nach Saison). Wer im Ausland ausläuft, geht ablösefrei zurück in den Pool, ihn kaufen dann auch wir.
- Entwicklung des freien Pools ist neu (vorher wuchs und fiel dort nichts). Seit 21.12. mit Alterskurve, siehe Abschnitt „Entwicklung der Auslandsspieler und des Pools“.

## Leitplanken (Konzept 11a) und Zahlen (`lib/schatten/schatten-parameter.ts`)

- **Kappe auf die Top-6-Marktwertsumme** je Klub, gemessen am besten eigenen Team: AUR/SOL 1,1, BRU/VES 0,8, × Liga-2 0,8, × (0,7 + 0,3 × Ruf/100). Wirkt auf Erstverteilung und jeden Zugang;
  bei Überschreiten um mehr als 10 % gibt der Klub seinen teuersten Spieler an den Pool ab (Rückfederung).
- **Einnahmen** je Klub: 110 × Geldkraft (1,9 / 1,6 / 0,8 / 0,65) × (0,7 + 0,6 × Ruf/100) × (Liga 2: 0,85) × Ligafaktor der Saison. **Gehalt** 0,22 × Marktwert × Geldkraft (höchstens ×2).
  Grundwert 110 statt 76 (sonst gehen arme Kontinente pleite, Analyse 19.12.).
- **Pool-Käufe kosten Handgeld** (50 % des Jahresgehalts), Verkäufe bringen 36 % des Marktwerts (Befund P1a). Der Konzeptwert Ablöse 1,05 × MW trieb 34 von 40 schwachen Klubs in die Schulden.
- Kader: AUR/SOL 14, BRU/VES 12 (Erstverteilung = Ziel). Verträge 1 bis 4 Saisons; die besten acht werden zu 75 % verlängert, der Rest läuft ablösefrei aus.
- 5 % des Pools bleiben bei der Erstverteilung bewusst frei, dazu alles, was unter keine Kappe passt (die Allerbesten, Marktwert über ~90, bleiben also in unserem Markt).

## Probe am Abbild (Spielstand „CF new“, 40 Teams, Saison 1; Skript `scripts/schatten/probe-welt.ts`)

Anlegen + fünf Jahresabschlüsse (unsere Teams entwickeln sich in der Probe nicht mit, deshalb steigen die Auslands-Marktwerte relativ etwas):
Spieler im Ausland 1.605 → ~2.040, frei 843 → ~410; Top-6 des besten Klubs im Verhältnis zu unserem besten Team: AUR 1,08, SOL 1,07, BRU 0,75, VES 0,74;
**kein Klub im Minus** in allen Jahren; Kasse je Klub AUR 150 bis 180, BRU/VES 100 bis 220; Gehalt/Einnahmen 0,8 bis 0,96.
Bekannte Schwäche: BRU/VES haben im 1. bis 3. Jahr nur 8 bis 12 Spieler (die Kappe lässt die teureren Pool-Spieler nicht zu). Für den Cup später mindestens 6.

## Angebote aus dem Ausland und Handel (T5 bis T7, 19.12.)

Stempel `seasonState.auslandsAngebote` (`lib/resolve/auslands-angebote.ts`, `nurBattle`, `neuErstAbSaisonwechsel`), Rückweg `OLY_AUSLANDS_ANGEBOTE=alt`/`aus`, Standard an.
Wirkt nur mit Welt, Stempel `schattenWelt` und Fenster zur Saisonmitte (`transferMitte`). Code: `lib/schatten/auslands-kern.ts` (Käuferprüfung, Buchung, Handel),
`auslands-angebote.ts` (Welle, Antwort, Frist, Vollzug), `auslands-moral.ts`, `auslands-lesen.ts` (Anzeige, auch im Browser); Postfach `PostfachModern.tsx`, Route `app/api/market/auslands-angebot/route.ts`.

- **Nur echte Käufer** (`pruefeKauf`): Top-6-Kappe (ein Klub an der Kappe gibt einen gleich guten oder schwächeren Spieler ab), Passung (starke Kontinente mind. 0,9 × Mittel ihrer Top-6-Plätze, schwache höchstens 1,25 ×),
  Gehalt höchstens 97 % der Einnahmen, Kasse nach dem Kauf mindestens 25 % der Gehaltssumme und Preis höchstens 50 % der freien Kasse. Beim Annehmen und beim Vollzug wird am Stand von JETZT neu geprüft; sonst „entfallen“.
- **Preis** (Rückweg `OLY_AUSLANDS_PREIS=alt`) = unser Verkaufswert × Kontinent-Aufschlag (AUR 1,25, SOL 1,15, BRU/VES 1,0), siehe Abschnitt „Auslandspreis dynamisch“ für den neuen Preis. Schwache Kontinente nehmen so nur schwächere Spieler; Geld entsteht nur durch die gedeckelten Verkäufe.
- **Deckel (unsere Ligen bluten nicht aus):** höchstens 1 Verkauf je Team und Saison, 2 offene Angebote je Team, 6 Verkäufe je Liga und Jahr, Volumen höchstens 3 % der Kader-Marktwerte aller Teams, Kader danach mindestens 12 (mit Stempel `abgangsRegeln` nur noch für KI- und delegierte Teams; ein Mensch darf immer verkaufen, `docs/regeln/abgangs-regeln.md`).
- **Mutige Auslandsklubs** (Stempel `kiDirektAusland`, neue Spiele): andere Zahlen und Nachlegen, siehe `ausland-direktkauf.md`; die Deckel oben gelten dort nicht (Liga, Volumen) bzw. sind höher.
  Angeboten wird nur den besten 35 % (nach Marktwert), gewichtet gezogen. Wellen: nach 3 gebuchten Spieltagen und beim Öffnen des Fensters (je höchstens 4 Angebote).
- **Mensch:** Meldung im Postfach (Quelle `auslands_angebot`) mit Annehmen/Ablehnen und Hover-Erklärungen; Annehmen ist eine Vormerkung und läuft im Fenster (ist es offen, sofort) über den normalen Verkaufsweg
  (`executeLocalTransfermarktSell`), Ausgleich auf `betrag − Restgehalt`. KI-Teams und an die KI delegierte Teams antworten sofort (annehmen bei Rang über 6, Vertrag ≤ 1 Jahr, Kasse im Minus oder ≥ 1,4 × MW).
  Ohne Antwort bis zum Ende des Fensters gilt es als abgelehnt.
- **Moral** (`auslands-moral.ts`, als Gründe in der Moral-Aufstellung): solange ein Angebot offen ist, lockt es (bis −4), ein abgelehntes oder verfallenes kostet −2 bis −8 und baut sich über 6 gebuchte Spieltage ab, ×1,25 je weitere
  Verweigerung. Nur wenn das Gehalt dort mindestens das 1,25-Fache beträgt (AUR/SOL zahlen etwa das 1,9- bzw. 1,6-Fache; BRU/VES kosten nichts). Ehrgeiz und Rampenlicht verstärken, Treue dämpft.
- **Handel unter den Klubs** (`schattenHandelsrunde`): zum Saisonende und zur Saisonmitte kaufen die kassenstärksten Klubs (höchstens 12,5 % der Klubs) je einen Spieler eines anderen Klubs; Geld wandert nur zwischen Kassen
  (Preis 1,2 / 1,1 / 0,9 / 0,8 × MW je Käufer-Kontinent), ein ersetzter Spieler geht gegen 36 % MW in den Pool. Je Kennung genau einmal.
- Nicht gebaut: Rückfluss von Geld aus unserer Liga ins Ausland (nur der Deckel begrenzt den Zufluss), Angebote nach Saisonende, Gerüchte/Anfragen vorab, Anzeige in Saisonstand und Teamprofil.

Probe am Abbild (`scripts/schatten/probe-angebote.ts`, eine Saison, 40 Teams): 4 Angebote in Welle 1, 3 in Welle 2, 6 Verkäufe vollzogen (Liga-Deckel erreicht), Volumen 258 von 336 C, kein Doppelbesitz, kein Klub im Minus,
Auslands-Kassen 14.354 → 14.418 (neutral), Handel 20 Käufe je Runde. **Kosten:** alle angenommenen Angebote laufen in einem gemeinsamen Laufkontext und werden mit EINEM Schreibvorgang gespeichert (vorher je Verkauf zwei, ~1,3 s). Messung am Abbild: Welle 2 samt 6 Verkäufen und Handel 9,5 s → 3,0 s, gleiches Ergebnis.
Wertungs-Fingerabdruck bewegt sich nicht (nur Moral-Gründe und Transfers).

## Handschrift der Auslandsklubs (20.12.2026, Stempel `schattenHandschrift`)

Chris 20.12.: Die 160 Klubs sollen mehr Identität haben (Power/Speed/Mental/Social, ein Satz „was wir wollen“, wen sie gern und ungern nehmen),
aber ohne Vorgaben, die das Spiel brechen: passt ein Spieler nirgends, wird der Fit einfach schlechter, es bleibt trotzdem eine Richtung.
Kein Stadion und kein Budget (Startbudget bleibt Chris' Sache). Code `lib/schatten/schatten-profil.ts`, Test `tests/schatten-profil.test.ts`.

- **Säulen aus dem Schwerpunkt, nichts erfunden:** Schwerpunkt 9, die verwandte Säule 5 (Power–Speed, Mental–Social), die beiden übrigen je 3, Summe 20 wie bei unseren
  40 Teams (`team-identities.json`). `schattenSaeulen(schwerpunkt)`.
- **Motiv je Klub** (20 Motive, von Hand aus der Mini-Story gelesen, Tabelle `MOTIVE_TABELLE`, eine Zeile je Liga): Händler, Adel, Arbeiter, Krieger, Seefahrer, Gelehrte,
  Tüftler, Künstler, Feierbiester, Landvolk, Raubtiere, Wasserwesen, Schleicher, Hitzköpfe, Rebellen, Mauern, Nachtvolk, Gelassene, Außenseiter, Traditionalisten.
  Je Motiv Gern-/Meiden-Listen für Rasse, Klasse, Unterklasse, Eigenschaft, Gesinnung (Muster wie `TEAM_STORY` in `draft-story.ts`), dazu eine kleine Rassen-Färbung je Kontinent.
  `schattenProfil(stamm)` liefert `saeulen`, `saeulenText`, `wille` (Ziel nach Ruf und Liga plus Satz des Motivs), `gern`, `meiden` (für die Anzeige S1 im Teamprofil).
- **Passung** (`passungVon`, -2 bis +1,4): Rasse +0,30/−0,50, Klasse +0,25/−0,40, Unterklasse und Eigenschaft je +0,25/−0,40 (höchstens +0,5/−0,8), Gesinnung +0,30/−0,40,
  Säule des Spielers (stärkster Kernwert `coreStats`) gegen die Säulen des Klubs (Anteil − 0,25) × 2. **Nie eine Sperre.**
- **Wo sie wirkt, nur im Einkauf der Schatten-Welt am Saisonwechsel:** Erstverteilung (Gewicht des Klubs × e^Passung), Auffüllen (ab Mindestkader zählt Passung 1 wie 6 Marktwert-Punkte
  Abstand zum 20er-Schnäppchen, darunter Marktwert × e^(0,35 × Passung)), Aufrüsten (der Schwächste nach Passung geht, der Stärkste nach Passung kommt). Preis, Kappe, Kasse und Gehaltsgrenze
  entscheiden zuerst. Zahlen in `schatten-parameter.ts` (`PASSUNG_*`). Verlängerungen, Notverkauf, Angebote an unsere Teams sind unverändert.
- **Stempel** `seasonState.schattenHandschrift` (`lib/resolve/schatten-handschrift.ts`, `nurBattle`, `neuErstAbSaisonwechsel`), Standard AN, Rückweg `OLY_SCHATTEN_HANDSCHRIFT=alt` (ab dem nächsten
  Saisonwechsel, dann rechnet der Einkauf bit-gleich wie vorher). Wie bei der Welt fragt der Saisonwechsel den Schalter (`schattenHandschriftSaisonwechselAktiv`), weil der Stempel der kommenden
  Saison dort noch fehlt; der Stempel selbst steht für die Anzeige (gezeigt = gebucht).
- **Probe** (`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-handschrift.ts 3`, Abbild „CF new“, 4 Saisonenden, gleicher Start, einmal alt, einmal neu):
  Ø Passung der Auslandsspieler zu ihrem Klub AUR 0,26 → 0,94, SOL 0,23 → 0,86, BRU 0,21 → 0,75, VES 0,13 → 0,43; Fehlgriffe (Passung ≤ −0,5) von 8 bis 12 % auf 1 bis 5 %;
  Spieler, deren stärkster Kernwert die Hauptsaeule des Klubs ist, von 23 bis 28 % auf 53 bis 69 %. Jede Rasse (auch Alien, Voidborn, Mutant, Goblin) findet Klubs, die sie gern nehmen
  (61 bis 100 % Treffer). Wirtschaft unverändert: kein Klub im Minus, Kader Ø 14,0/13,9/11,8/11,0, Top-6 gegen unser bestes Team AUR 1,08, SOL 1,06, BRU 0,75, VES 0,74, freier Pool 414 → 420.
  VES bleibt am schwächsten, weil dort viele Wasserwesen-Klubs auf ~105 Wasserspieler kommen und die Kappe den Rest bestimmt (weich, gewollt).
- **Nicht gebaut:** Anzeige im Teamprofil (S1), Unterschiede der Vorliebe je Saison (Handschrift wandelt sich nicht), eigene Vorlieben für unsere 40 Teams (die haben `team-fit-matrix.json` und `TEAM_STORY`).

## Bilanz und Wächter (20.12.2026)

Chris 20.12.: Das Ausland muss getrackt werden (keine 40er-Kader, nicht alle Stars in einem Kontinent), aber dynamisch bleiben (mehrere hundert Wechsel, Stars brauchen ein Zuhause,
begrenzt durch Wirtschaft statt feste Kappe). `lib/schatten/schatten-bilanz.ts` MISST nur (liest die Welt, schreibt nichts); Test `tests/schatten-bilanz.test.ts`, Skript
`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/bilanz.ts [--saison] [--top=100,300] [--json]` (Code 1 bei hartem Verstoß; `--saison` rechnet EIN Saisonende im Speicher).
- **Hart:** Spieler doppelt oder zugleich bei uns, Klub über dem Höchstkader unserer Teams (16 mit „plus2“, `WAECHTER_KADER_MAX`), Gehalt über Einnahmen, Kasse unter −0,6 × Einnahmen.
- **Hinweise:** Top-6-Kappe, Deckel der Angebote an uns (6/3 %), Kader unter Pflichtkader 12, ein Kontinent über 50 % der Top 100/300, unser Anteil an der Spitze unter der Hälfte des Platzanteils, Spitzenspieler ohne Verein.
- Bestandsaufnahme, Messwerte und Vorschlag dynamische Leitplanken: `/mnt/project-files/transferwelt/ausland-wirtschaftssystem-konzept-20-12.md`. Die Zahlen KADER_ZIEL 14/12, Kappe und Deckel sind NICHT geändert.

## Kontobuch und Wächter „Geld bleibt erhalten“ (W0, 20.12.2026)

Scheibe W0 des Wirtschaftssystems (Konzept `/mnt/project-files/transferwelt/wirtschaftssystem-fable-20-12.md` Abschnitt 4 und 12). **Reine Messung:** ändert keine Wertung, keinen Spielablauf, keinen Zufall; der Wertungs-Fingerabdruck bleibt gleich.
- `lib/schatten/kontobuch.ts` (Ausland, 160 Klubs): Buchungen mit Betrag (Wirkung auf die Kasse), Klasse Quelle/Senke/Umlauf, Kennzeichen LOCH (Geld aus dem Nichts). Die Rechenwege (`schatten-kern.ts`, `auslands-kern.ts`, `auslands-angebote.ts`) rufen nur `bucheKonto(...)`; ohne `mitKontobuch(buch, () => ...)` tut das nichts. Im Spiel ist es nie eingeschaltet, es wird nichts im Spielstand gespeichert (Anzeige im Teamprofil ist Scheibe W6).
- `lib/schatten/kontobuch-uns.ts` (unsere 40 Teams): liest nur `buildKontoauszuege`, ordnet jede Art einer Klasse zu und teilt Transfers nach Gegenseite auf (unter uns, ins Ausland, freier Markt).
- **Hart** (Skript Code 1, Test): Kasse nach = Kasse vor + Summe der Buchungen je Klub (Ausland) bzw. Kasse = Startkasse + alle Zeilen je Team (bei uns); jede Umlauf-Gruppe mit beiden Seiten in der Welt hebt sich auf. **Hinweise:** Löcher, Quellen minus Senken (Ampel ±2 %/±4 % der Einnahmen), Restgehalt, Ablösen an den Markt.
- Löcher heute: Verkauf an den Pool zu 36 % Marktwert (Rückfederung, Notverkauf, „Ersetzen“ beim Kauf und im Handel); bei uns Notfall-Kasse der KI, Verkäufe an den freien Markt und Vertragsende-Ablöse (Geld von niemandem).
- Messung am Abbild: `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/kontobuch.ts [--saisons=2] [--klub=AUR-1-01,...] [--json]`; Test `tests/kontobuch.test.ts`. Ohne Welt im Spielstand legt der erste Schritt sie an (Startkasse), der zweite rechnet Jahresabschluss und Handel.
- Neue Geldbewegung im Ausland: `bucheKonto(klub, art, betrag, {gegenpartei, gruppe})` direkt neben die Kassenänderung setzen, sonst schlägt der Wächter an. Ablösen immer mit beiden Seiten und gleicher Gruppe.

## Schnell-Wertung: die Auslandsligen spielen jeden Spieltag mit (T4, 20.12.2026, Stempel `schattenWertung`)

Chris 20.12.: „Die Schattenligen haben ja auch eine Saison 1: sie spielen die 20 Disziplinen durch, holen Punkte, simuliert und nicht in der Arena. Schon an Spieltag 6 will ich ein anderes Team ansehen und von einem externen Team ein Angebot bekommen.“
Seit #2710 entsteht die Welt direkt nach dem Startdraft; diese Scheibe liefert die Ergebnisse dazu. Code `lib/schatten/schatten-wertung.ts` (reiner Kern), `schatten-wertung-spielstand.ts` (Spielstand-Anbindung und **Lesefunktionen**), Stempel `lib/resolve/schatten-wertung.ts`
(`seasonState.schattenWertung`, nur Battle, neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, **Rückweg `OLY_SCHATTEN_WERTUNG=alt`**), Zahlen `schatten-parameter.ts` (`WERTUNG_*`), Probe `scripts/schatten/probe-wertung.ts`, Test `tests/schatten-wertung.test.ts`.

- **Wann:** im Spieltagsabschluss (`matchday-progress-service.ts`), IM Speicher und im selben Schreibvorgang wie der Spieltag (`schattenWertungNachSpieltag`), also ohne zusätzliches Speichern. Rechenzeit **etwa 15 bis 20 ms je Spieltag** für 160 Klubs (Ziel unter 1 s), 20 Spieltage zusammen etwa 0,3 s. Ein Fehler kippt den Spieltagswechsel nie, ohne Welt/Stempel/Plan-Eintrag ist es dieselbe Referenz. Idempotent je Spieltag.
- **Paarungen:** derselbe Rundenplan wie bei unseren Ligen (`buildSeasonFixtureSchedule`, je Kontinent zwei Ligen zu 20, 20 Spieltage = Doppel-Rundenplan), beide Disziplinen des Spieltags gegen denselben Gegner. Dieselbe Disziplinfolge und Platzzahl wie unser Spielplan (`seasonState.disciplineSchedule`).
- **Aufstellung:** je Disziplin die besten Spieler nach Eignung (`disciplineRatings`), ein Spieler nur in einer der beiden Disziplinen des Tages (größere zuerst). Keine Form, Moral, Verletzung, Formkarten.
- **Duell:** Leistung = Eignung × (1 + 0,23 × z), Teamwert = Summe der Plätze. Verhältnis = gerundet 13 × (A − B) / Mittel, höchstens ±10; über null siegt A, null ist Remis. Punkte wie bei uns über `siegPunkteFuer` (3 bei 5 oder 6 Plätzen, sonst 2; Remis 1), Bilanz **3P-2P-U-N**.
- **PP je Spieler auf UNSERER Skala:** Kurve `PP = 5 × (L / L0)^γ`, festgemacht an zwei Punkten der Verteilung **unserer** Liga (Median-Einsatz 1,1, oberes Zehntel ab 4,2; gemessen an 1160 gebuchten Einsätzen im Abbild). Die Anker ziehen wir je Spieltag aus den Aufstellungen unserer eigenen Teams (`referenzUnsererLiga`), nicht aus den Auslandsklubs: ein schwacher Kontinent hat also niedrigere PP, ein starker höhere.
- **Eichung** (Probe, unsere Liga durch dieselbe Rechnung): Stärkere gewinnt 84 % (echt 83 bis 86 %), Remis 9,5 % (echt etwa 9 %), Median |Verhältnis| 3 (echt 3), PP je Einsatz Mittel 1,58 / p10 0,23 / Median 1,09 / p90 4,11 / Max 5,00 (echt 1,60 / 0,19 / 1,09 / 4,19 / 4,96), r(Eignung, PP) 0,65 (echt 0,55 bis 0,80 je Disziplin).
- **Speicher** (`gameState.schattenWelt.wertung`, klein gehalten, Klubs über ihren Index in `SCHATTEN_STAMM`): Tabelle je Klub (6 Zahlen), alle Duelle der Saison flach (5 Zahlen je Duell, 3.200 je Saison), PP je Spieler (Kennung, Summe, Einsätze, bester Einsatz). **Etwa 120 KB je Saison**; mit der neuen Saison beginnt die Tabelle bei null, von der alten bleiben nur die Plätze (`vorsaison`, 160 Zahlen).
- **Lesen (eine Quelle für jede Anzeige):** `schattenTabelle(gameState, kontinent, ligaStufe)` (Platz, Spiele, Punkte, 3P-2P-U-N, Verhältnis, Platz der Vorsaison), `schattenErgebnisse(gameState, klubId)` (alle Duelle eines Klubs), `schattenSpielerPp(gameState, spielerId)` (Summe, Einsätze, Schnitt, bester Einsatz), `schattenPlaetze(gameState)`.
- **Anzeige Auslandsligen (20.12., nur Anzeige, kein Stempel):** eine Welt-Auswahl (Olympiade | Aurelien | Solmara | Brumeval | Vesperia, bei einem Kontinent dazu seine zwei Ligen) in Saisonstand (Tabelle, Bestenliste), Spielplan (Saison: Weg eines Klubs plus alle Paarungen des Spieltags mit Ergebnis je Disziplin; kein Kalender) und Bestenliste/Leaders (PP-Liste plus Tabelle der Liga). EINE Wahl für alle drei Seiten (`lib/foundation/welt-wahl.ts`, sessionStorage). Lesemodul `lib/schatten/schatten-anzeige.ts` (rechnet nichts, liest nur `schattenTabelle`, `schattenPaarungen` und die Rohzahlen der Wertung); Bausteine `app/foundation/welt-ansicht/`. Die Auswahl erscheint nur mit `gameState.schattenWelt`; ohne Wertung steht die Tabelle nach Ruf mit Nullen und einem Hinweis. Nebel: nur Ergebnisse, nie OVR, Potenzial oder Marktwert. Auslandsklubs haben kein Wappenbild, die Marke ist Kürzel auf Klubfarben. Klick auf einen Auslandsspieler öffnet noch kein Profil.
- **Nicht gebaut:** Teamprofil und Spielerprofil der Auslandsklubs (lesen dieselben Funktionen), Kalender-Ansicht im Spielplan für Auslandsligen, MVS der Auslandsspieler, Wirkung der PP auf Marktwerte oder Auslandsangebote (die Angebote lesen weiter Marktwert und Lücke), Cup (T9).

## Logos der Auslandsklubs (21.12., Chris: „für alle 160 ein Logo, damit es nicht wie ein Platzhalter aussieht“)

- 160 PixelLab-Bilder (`/v2/create-image-pixflux`, 400x400, freigestellt, auf die Bildmitte zugeschnitten) unter `public/sprites/ausland-logos/<klubId>.png`, Herkunft und Prompt je Datei in der `quellen.json` daneben. Stil wie die Team-Logos (Maskottchen im Wappen, dicke Kontur), **ohne Schrift** (der Name steht in der App daneben).
- Sinnbilder von Hand aus Name und Geschichte: `scripts/daten/ausland-logo-motive.json`; Bestellskript `scripts/pixellab-ausland-logos-21-12.py` (`bestelle` / `ersetze`, höchstens 10 Klubs je Aufruf, ein POST je Logo). Verbrauch rund 205 Generationen für 160 Logos (37 Ausreißer neu, 6 davon zweimal).
- Anzeige: `KlubMarke` (`app/foundation/welt-ansicht/WeltTeile.tsx`) zeigt das Logo (`lib/schatten/ausland-logo.ts`); fehlt die Datei, bleibt wie vorher das Kürzel auf den Klubfarben. Nur Anzeige, keine Wertung, kein Stempel.
- Noch Text-anfällig: Prompts mit Banner, Zunft oder Schild lassen PixelLab Schrift malen; bei Neubestellung das Maskottchen als Nahaufnahme beschreiben, die Fläche füllend.

- **neu8 (21.12.):** bei `entwicklungsRegel` „neu8“ gibt `entwickleOhneKaderNeu` Ausland und Pool zusätzlich die Grundentwicklung der Kader (`WELT_GRUND_NEU8`), der Pool wächst voll (nicht mehr 2/3), der Abbau nimmt den Kopf mit (Gewichte `ABBAU_GEWICHT_JE_ATTRIBUT_NEU8`); `docs/design/entwicklung-neu8-21-12.md`.

## Auf- und Abstieg im Ausland (29.12., Stempel `auslandAufAbstieg`, nur neue Spiele)

Chris 29.12.: „bitte bauen dafür hat man dort 2 ligen“, „noch mal 0,05 bis 0,1 jeweils von aurelien und solmara umverteilen?“, zum Übergangsgeld: „haben wri doch auch nicht?“

- **Wer wechselt:** wie bei uns. Mit Playoff (`aufstiegPlayoff`) je zwei feste Auf- und Absteiger plus zwei Duelle (Liga 1 Platz 17 und 18 gegen Liga 2 Platz 4 und 3, Best of 3, ausgeloste Disziplinen, Stärke = Ø der besten sechs); sonst je drei. Grundlage ist die Abschlusstabelle der Schnell-Wertung; ohne sie wechselt niemand.
- **Wann:** im Jahresabschluss. Die alte Saison wird noch in der alten Liga gebucht (Einnahmen, Gehalt, Apron), danach gilt die neue: Verträge +33 % beim Aufstieg, −25 % beim Abstieg (auch eben verlängerte), Zielkader und Plan-Einnahmen der neuen Liga. **Kein Übergangsgeld**; Leihspieler zahlt weiter ihr Verleiher.
- **Speicher:** `welt.teams[].liga` ist die heutige Liga, `welt.aufAbstieg` die Liste je Saisonende. Alle Rechen- und Anzeigestellen lesen den Stamm über `stammDerWelt(SCHATTEN_STAMM, welt, saison?)` (`lib/schatten/ausland-liga.ts`), nie `ligaStufe` aus dem Stamm allein.
- **Anzeige:** Tabelle mit „Aufsteiger“, „Absteiger“, „steigt auf“, „steigt ab“; alte Saisons bleiben mit den Ligen von damals. Die Mehrjahreswertung des Ligagelds zählt nach einem Wechsel den Gesamtplatz (Liga 2 hinter Liga 1).
- **TV-Umschichtung** (gleicher Stempel): je 0,1 TV-Vielfaches von Aurelien und Solmara an Brumeval und Vesperia. Mit vollen Kadern: Aurelien 4,4 → 4,3, Solmara 2,75 → 2,65, Brumeval 0,8 → 0,9, Vesperia 0,6 → 0,7; Summe unverändert.
- **Rückweg** `OLY_AUSLAND_AUF_ABSTIEG=alt`: kein weiterer Wechsel, altes TV-Geld; schon gewechselte Klubs bleiben, wo sie sind.
- Test `tests/ausland-auf-abstieg.test.ts`.

## Offen (Folge-Scheiben)

Teamprofil und Spielerprofil der Auslandsklubs (S1, Mockup; Saisonstand, Spielplan und Bestenliste sind gebaut), MVS der Auslandsspieler, Cup (T9), Spielstandgröße
(`verlauf` ist klein, die Kader ~2.000 Verträge × 3 Zahlen), Messlauf mehrere Saisons nach Chris' Ja (`scripts/schatten/probe-welt.ts <Saisons>`).

## Auslandspreis dynamisch (20.12., Stempel `auslandsPreis`)

Chris 20.12.: Auslandsangebote sollen nicht pauschal mehr zahlen, sondern realistisch und je nach Spieler. Ein billiger Spieler darf prozentual mehr bringen als ein teurer (12 → deutlich über Marktwert, 100 → nicht 165); mehr nur in Ausnahmen, wenn er eine Lücke im Kader des Käufers perfekt füllt. Die Höchstfaktoren sind die der alten Bracket-Tabelle (`SALE_FACTOR_BRACKET_RANGES`, billig 1,5 bis teuer 1,2), eher darunter, weil heute mehr Geld in die Liga kommt.
Vorher: VK (bis 1,65 × MW) × Kontinent-Aufschlag, also bis 2,06 × MW (AUR). Code `lib/schatten/auslands-preis.ts`, Zahlen `schatten-parameter.ts` (`AUSLAND_*`), Stempel `lib/resolve/auslands-preis.ts`.

- **Preis** = MW × (1 + Spanne(MW) × Anteil). Spanne = (Bracket-Höchstfaktor − 1) × 0,8 (MW unter 12,5: 0,40; 30 bis 37,5: 0,26; 70 und mehr: 0,16). Anteil = Grundanteil des Kontinents (AUR 0,4, SOL 0,3, BRU/VES 0,15), bei einer fast perfekten Lücke bis 1.
- **Lücke** = Anteil des Spieler-MW, der in die Top-6-Summe des Käuferklubs geht (`lueckenNutzen`, nach dem Abgang, den die Kappe verlangt). Ab 0,8 steigt der Anteil weich, bei 1,0 ist er voll. Ein Klub mit weniger als sechs Spielern oder mit einem sehr schwachen Platz hat eine Lücke; ein voller Kader fast nie.
- **Prüfung:** erst mit dem Grundpreis (wer geht für ihn?), dann mit dem vollen Preis; kann der Klub den vollen nicht zahlen, bleibt der Grundpreis.
- **Tabelle** (C, AUR/SOL/BRU im Grundfall, dann Lücke mit AUR; alt = Höchstwert AUR):

| MW | AUR | SOL | BRU/VES | Lücke (AUR) | alt max |
|---|---|---|---|---|---|
| 5 | 5,8 | 5,6 | 5,3 | 7,0 | 10,3 |
| 12 | 13,9 | 13,4 | 12,7 | 16,8 | 24,7 |
| 30 | 33,2 | 32,4 | 31,2 | 37,9 | 61,9 |
| 50 | 54,0 | 53,0 | 51,5 | 60,0 | 103,1 |
| 100 | 106,4 | 104,8 | 102,4 | 116,0 | 206,3 |

- **KI** nimmt an ab MW × (1 + 0,6 × Spanne) (alt fest 1,4 × MW). Hover und Postfach nennen Marktwert, Aufschlag und bei einer Lücke den Grund.
- **Stempel:** `seasonState.auslandsPreis`, nur Battle, laufender Spielstand ab dem nächsten Saisonwechsel, bereits gemachte Angebote behalten ihren Betrag (`preisRegel`/`luecke` im Angebot). Rückweg `OLY_AUSLANDS_PREIS=alt`. Wirkt nicht auf die Wertung.
- **Probe** (`scripts/schatten/probe-angebote.ts`, CF1-Abbild, eine Saison, kein Messlauf): 5 Verkäufe, Preise 1,07 bis 1,09 × MW (kein Fall mit Lücke), Aufschlag über MW zusammen 18 C gegen etwa 33 C bei derselben Auswahl mit der alten Regel. Geld insgesamt, das ins Spiel kommt: die Ablöse (hier 218 C, Deckel 3 % der Kader-MW), also etwa 5 bis 6 C je Team und Saison, davon nur der Aufschlag ist „zusätzlich“ (etwa 0,5 C je Team).
- **Offen:** Vertragsende zahlt weiter den Verkaufswert (eigene Regel, Chris 07.12.; Entscheidung 18.12.: ablösefrei geplant).

## Ausland zahlt höchstens den Marktwert (Chris 24.12., Stempel `auslandsMarktpreis`)

Chris: „Zahlt Ausland immer so viel? Für alle? Das wäre zu stark“.

- **Normal höchstens der Marktwert** (der echte, den wir sehen). Mehr nur bei echter Kaderlücke des Käufers (`lueckenNutzen`, Schwellen wie oben), dann höchstens **+20 %** (`AUSLAND_LUECKE_AUFSCHLAG_MAX`). Der Abschlag der Vertragslage (auslaufender Vertrag, rund 68 %) wirkt weiter darauf.
- **Stammspieler (Chris 28.12., Entscheidungskarte „Ja, bis zum 1,6-Fachen“, Stempel `auslandPreisGleich`):** für unsere Stammkräfte, Leistungsträger und die besten sechs bietet ein Klub, in dessen beste sechs der Spieler käme, bis zum **1,6-Fachen** des Marktwerts (mal Vertragslage). Geboten wird nach Bedarf und Kasse, nicht automatisch das Maximum: nach einer Absage der KI legt der Klub höchstens auf ihre Forderung. Alle anderen Spieler, gelistete, freigegebene und der Vermittler bleiben beim Alten. Rückweg `OLY_AUSLAND_PREIS_GLEICH=alt`.
- Gilt für jeden Weg: Welle, Bedarfsrunde, Nachlegen, Transferliste, Spielervermittler. Ausnahme: ein gefragter Star auf der Transferliste darf weiter bis 110 % vom Verkaufswert bringen.
- **Woher die 147 % kamen** (Moonveil, 60,1 C bei 41 C Marktwert): zwei Aufschläge hintereinander. Erst das Gebot (Spanne bis +26 %, Untergrenze 1,1 × Marktwert, GM-Mut), dann legte derselbe Klub nach der Absage der KI noch einmal je 15 % nach (`AUSLAND_MUT.nachlegenSchritt`, bis zu zweimal). Nachlegen gibt es weiter, aber nur bis zum Höchstgebot.
- **Stempel:** `seasonState.auslandsMarktpreis` (`lib/resolve/auslands-marktpreis.ts`), nur neue Spiele ab Saison 1. Rückweg `OLY_AUSLANDS_MARKTPREIS=alt`, Notbremse `alt-sofort`. Test `tests/auslands-marktpreis.test.ts`.

## Welt ab Spielstart und Geld als Bremse (20.12.2026, Stempel `schattenBremse`)

Chris 20.12.: „Die Schattenligen duerfen nicht erst am Ende von Saison 1 beginnen; ich will an Spieltag 6 ein anderes Team ansehen und Angebote von aussen bekommen.“ Dazu: **keine harten Deckel**, das Geld bremst; ein guter Spieler bleibt nicht eine Saison arbeitslos; die Freien sind eher die Schwaecheren.

- **Zeitpunkt:** `legeSchattenWeltBeiStart` (`schatten-spielstand.ts`) legt die Welt an, sobald der Startdraft FERTIG ist (KI und Menschen; Einzelschritt-Draft `setzeDraftImKontext`, Blocklauf `schreibeLigaSetupStatus`) und sonst vor dem ersten gebuchten Spieltag von Saison 1 (`legacy-matchday-result-apply-service.ts`). Rein, idempotent, nur Battle, nur mit Stempel `schattenWelt` = neu, nie bei laufendem Draft (`ligaDraft.status` nicht `fertig`, `leagueSetupStatus` `in_progress`), nie nach einem gebuchten Spieltag. Sie pickt nie vor dem Draft, sie nimmt den Pool, der uebrig ist. Vertraege laufen ab Saison 1 (`saison: 0`, `letzterAbschluss: 0`); der erste Jahresabschluss kommt am Ende von Saison 1. Laufende Spielstaende ohne gebuchten Spieltag bekommen sie ebenfalls, alle anderen wie bisher am naechsten Saisonwechsel.
- **Stempel `schattenBremse`** (`lib/resolve/schatten-bremse.ts`, `nurBattle`, `neuErstAbSaisonwechsel`, Rueckweg `OLY_SCHATTEN_BREMSE=alt`, Standard an). `neu`: **keine Top-6-Kappe** (`kappeVon(..., "neu")` ist unendlich; Rueckfederung, Kappen-Pruefung bei Angeboten und Handel entfallen); `alt` rechnet bit-gleich wie vorher.
- **Zielkader** `KADER_ZIEL_NEU`: AUR 14, SOL 14, BRU 13, VES 12 (Chris: 13 bis 14 im Schnitt, Hoechstkader 16 als Puffer fuer spontane Kaeufe, `KADER_MAX_NEU`). Kaeufe (Angebote, Handel, gute Freie) duerfen bis 16 aufstocken. Das Geld bremst: Gehalt unter 0,9 × Einnahmen beim Auffuellen und Aufruesten (`GEHALT_ANTEIL_FUELLEN`), Handgeld aus Kasse, in der Erstverteilung legt jeder Klub Gehalt fuer die offenen Plaetze zurueck (`FUELL_MW`), sonst verbrauchen die Stars das ganze Budget.
- **Rahmen der besten sechs in der Erstverteilung** statt Kappe: `TOP6_GEHALT_ANTEIL` (0,75) des Gehaltsrahmens; ein Spieler darf nur ein Vielfaches des Rests je offenem Platz kosten.
- **Gute Spieler (MW ab `GUT_MW` = 40) bleiben nicht frei:** Verlaengerung am Vertragsende nach `verlaengernWahrscheinlichkeit`: gut 0,95, zu teuer (Gehalt ueber 1,25 × Ziel) 0,3, Kern 0,8, Rest 0,3. Wird einer doch frei, holt ihn der kassenstaerkste Klub, der ihn bezahlen kann und Platz hat (`verpflichteGuteFreie`), sonst tauscht ein Klub seinen Schwaechsten (mindestens 1,5-mal schlechter) gegen ihn. Das laeuft im Jahresabschluss, danach noch einmal nach Handel zum Saisonende und zur Saisonmitte (`schattenGuteFreieAmFenster`), also im selben Fenster.
- **Probe** (`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-brackets.ts 3 neu`, Abbild „CF new“, 40 Teams; `alt` zum Vergleich): Freie vorher 2.448; **beim Start 412 (13,8 %)**, davon 336 mit MW 10–20, 51 mit 20–30, 20 mit 30–40, keine ueber 40; nach Saison 1 348 (11,7 %), Saison 2 355, Saison 3 374, **gute Freie (MW 40+) nach jedem Fenster 0**; Kader Ø AUR 13,4 bis 13,8, SOL 13,3 bis 13,8, BRU 12,3 bis 13,0, VES 11,8 bis 12,0; kein Klub im Minus in drei Jahren. Die Zahl der Freien ist ein grober Richtwert (Chris), kein Ziel.
- **Benchmark:** `scripts/wirtschafts-benchmark/modell.ts` kennt `schattenBremse` (Standard neu, `--schatten-bremse alt`); der Benchmark hat eigene Kaeufe, dort entfaellt nur die Rueckfederung.

## Spielplan: Gruppen-Disziplinen sichtbar (Chris, 20.12.)

Nur Anzeige. Vierergruppe (Mini DM, Battlefield, Takeshi's Castle, Staffel) und große Staffel (ganze Liga in einem Pod, 16 oder 20 Teams) tragen im Spielplan überall dieselbe Marke: cremefarbenes Schild mit vier Punkten und „4ER“ bzw. Ring und „ALLE“ (`PodMarke`, `podArt` in `app/foundation/spielplan-modern/spielplan-teile.tsx`; Gruppengröße `SpSlot.podGroesse` aus den Pods des Tages). Keine Stufenfarbe und kein Gold (Farbkonzept: Gold heißt „mein Team“), die Form trägt die Unterscheidung. Die Auslandsligen zeigen dieselbe Marke im Kopf des Spieltags und einen cremefarbenen Rahmen an den Ergebnis-Kästchen, werten diese Disziplinen aber weiter im Schnellverfahren als Duell.
## Auslandsstärke nach Kontinent abstufen (20.12.2026, Stempel `auslandNiveau`)

> **21.12.2026 ENTFERNT (Chris, Scheibe S1 der freien Stars, `transferwelt/freie-stars-21-12/konzept-freie-stars-fassung-2.md`): Standard ist jetzt `alt` (ohne Zielband).** Chris: „Das Ausland soll ja gar nicht gebremst werden“; die reichen Länder kaufen nach dem Draft die Stars weg, übrig bleibt die Resterampe, die Stärke steuert das Geld (Scheibe S2), nicht ein Band im Pool. Schalter: leer = neue Spiele `alt`, **ein schon mit `neu` gestempelter Spielstand behält `neu`** (nur neue Spiele); `OLY_AUSLAND_NIVEAU=neu` = Rückweg (Zielband wieder an), `=alt` = auch alte `neu`-Stände ab dem nächsten gewerteten Spieltag ohne Band. Unbekannte Wörter bedeuten `alt`. Messung am Abbild „CF new“, Welt nach dem Draft (Probe `scripts/schatten/probe-niveau.ts 0 --niveau=alt|neu`): **Freie mit MW 40+ 0 (vorher 450), Top 100 ohne Klub 0 (vorher 46), frei mit bester Eignung 70+ 36 (vorher 485), 80+ 3 (vorher 273); Top-6 Liga 1 zu unserer oberen Hälfte 1,50 / 1,37 / 1,36 / 1,25 (vorher 1,29 / 1,14 / 0,92 / 0,69).** Die Ausland-Stärke danach über Geld ist Scheibe S2 und nicht Teil dieser Änderung; der Text unten beschreibt die Regel, wie sie mit `neu` weiter rechnet.

Chris 20.12.: Die Auslandsklubs waren zu stark (Top-6-Marktwert AUR 326, SOL 296, BRU 294, VES 270 gegen unsere Teams 173, obere Hälfte 217). Gewollt ist die Rangfolge AUR > SOL > unsere Liga > BRU > VES, Kader 14/14/13/12 bleiben, keine harten Deckel, der Pool fürs Ausland soll schwächer sein.
- **Ursache:** Der freie Pool hat Median-Marktwert 27, unsere Kader 17,5; ein Auslandsklub mit 12 bis 14 Pool-Spielern ist darum zwangsläufig stärker. Der Marktwert kommt aus dem Rang über ALLE Spieler (`applyRankTableMarketValuesToGameState`), die Disziplinwerte aus der Normierung über die ganze Liga. **Auslandsspieler einfach abzuwerten verschiebt darum Marktwert und Eignung unserer eigenen Spieler mit** (am Abbild getestet: Disziplinwert bei allen 536 eigenen Spielern geändert, Marktwert +35 %); dieser Weg ist verworfen.
- **Regel:** Jeder Kontinent hat ein weiches **Zielband in der Rangfolge der Spieler ohne Kader** (freier Pool und Ausland zusammen, 0 = der Stärkste, 1 = der Schwächste): `NIVEAU_MITTE` AUR 0,40, SOL 0,44, BRU 0,54, VES 0,66; Liga 2 um 0,16 weiter unten, hoher Ruf etwas weiter oben. Passung = e^-(Abstand/Breite)², nach oben steil (Breite 0,12), nach unten flach (0,6). **Zu starke** Spieler werden nur mit sinkender Wahrscheinlichkeit genommen und bleiben dann frei (auch für unsere Teams); wer schwächer als das Band ist, wird immer genommen (die Bänke müssen voll werden). Nie hart null, Ausreißer sind möglich. Code `lib/schatten/schatten-kern.ts` (`niveauMitteVon`, `niveauPassung`, `niveauAnnahme`, `niveauLageMitSpitze`), Zahlen `schatten-parameter.ts` (`NIVEAU_*`), Rangfolge aus dem Spielstand `niveauVon` in `schatten-spielstand.ts`.
- **Ultra-Stars haben immer einen Klub** (Chris 20.12.: „Die Ultra-Top-Stars dürfen nicht ohne Team bleiben“): die stärksten 2 % der Spieler ohne Kader (`NIVEAU_SPITZE`, etwa die besten 50) zählen für das Band als Spieler der Mitte der reichen Kontinente (`NIVEAU_SPITZE_LAGE` 0,41); AUR und SOL nehmen sie ohne Bremse, Geld und Kader entscheiden. Dazu nimmt ein Klub unter dem Pflichtkader 10 bei der Erstverteilung notfalls die schwächsten der Abgelehnten. Messung: Top 20 und Top 50 ohne Klub = **0** am Start und nach 1, 2, 3 Jahresabschlüssen (Probe-Zeile „Top-Stars ohne Klub“). Nur die nächste Stufe (Rang 50 bis 100) bleibt zum Teil frei und ist für uns und die KI kaufbar.
- **Wo sie wirkt:** Erstverteilung (Gewicht des Klubs mal Passung; passt der Spieler zu keinem Klub, bleibt er mit der Gegenwahrscheinlichkeit frei; die 5 % Zufall-Freie entfallen), Auffüllen und Aufrüsten am Saisonende, gute Freie (ab Marktwert 40). Preise, Kasse, Gehalt, Kader-Ziel, Angebote an uns und Handel sind unverändert.
- **Stempel** `seasonState.auslandNiveau` (`lib/resolve/ausland-niveau.ts`, `nurBattle`, `neuErstAbSaisonwechsel`), (bis 20.12. Standard AN, seit 21.12. Standard `alt`, s. o.) Rückweg `OLY_AUSLAND_NIVEAU=alt` (ab dem nächsten Saisonwechsel, dann rechnet der Kern bit-gleich wie vorher). Kein Wertungscode berührt (Fingerabdruck nicht neu gemessen, nur die Verteilung der Spieler auf Klubs ändert sich).
- **Messung** (Abbild „CF new“, 40 Teams, Welt wie beim Spielstart nach dem Draft, `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-niveau.ts 3 --niveau=alt|neu`, 6 bis 14 s je Lauf). Top-6-Marktwert Ø Liga 1 (in Klammern alle Klubs), unsere Teams Ø 173, obere Hälfte 217 bis 222:
  | | AUR | SOL | BRU | VES |
  |---|---|---|---|---|
  | Start alt | 326 (291) | 296 (270) | 294 (264) | 270 (241) |
  | Start neu | 279 (228) | 247 (202) | 200 (166) | 150 (139) |
  | nach 3 Saisons alt | 324 (285) | 300 (267) | 265 (244) | 249 (227) |
  | nach 3 Saisons neu | 314 (246) | 271 (216) | 203 (191) | 166 (171) |
  Verhältnis Liga 1 zu unserer oberen Hälfte (neu): Start 1,29 / 1,14 / 0,92 / 0,69, nach 3 Saisons 1,41 / 1,22 / 0,91 / 0,75 (alt: 1,50 / 1,37 / 1,36 / 1,25). Rangfolge AUR > SOL > unsere Liga > BRU > VES hält in Liga 1 und am Start auch über alle Klubs; **offen:** die Liga 2 von BRU und VES holt in 3 Saisons die Liga 1 ein (über alle Klubs dann BRU 1,09, VES 0,97 gegen unseren Schnitt). Kader Start 12,9 / 12,8 / 11,7 / 10,8 (alt 13,4 / 13,3 / 12,3 / 11,8, alle ab dem Pflichtkader 10), nach 3 Saisons 13,3 / 14,0 / 13,1 / 12,0; Kasse, kein Klub im Minus unverändert.
- **Warum nicht einfach Auslandsspieler abwerten:** Der Marktwert kommt aus dem Rang über ALLE Spieler (`applyRankTableMarketValuesToGameState`), die Disziplinwerte aus der Normierung über die ganze Liga. Ein Abschlag auf die Attribute der Auslandsspieler verschiebt darum Marktwert (+35 %) und Eignung unserer 536 Spieler mit (am Abbild gemessen, Disziplinwert bei allen geändert); dieser Weg ist verworfen. Weil die Gesamtmenge der Spieler fest ist, kann das Ausland nur schwächer werden, wenn die Spieler über dem Band frei bleiben: das sind am Start rund 550 statt 405 Freie (Ø-Marktwert 48), davon etwa 45 der Top 100. Die Bilanz meldet dazu den Hinweis „Spitzenspieler ohne Verein“.
- **Nicht gebaut:** Anzeige des Zielbands im Teamprofil, eigene Bänder für den Handel unter den Klubs, Eichung im Wirtschaftsmodell (`scripts/wirtschafts-benchmark/modell.ts` bildet die Käufe der Auslandsklubs nicht über den Kern ab; der Beweis läuft am Abbild mit dem echten Kern).

## Gleiche Buchung für alle 200 Klubs (20.12.2026, Stempel `auslandBuchung`)

Chris 20.12.: „Das Wirtschaftssystem soll für alle Teams möglichst gleich sein, mit einer Eingangs- und einer Ausgangsbuchung. Einfacher berechnet sind nur die Spieltage.“ Anlass war die Messung der Notkredite im Rechenmodell (`/mnt/project-files/wirtschafts-benchmark/auslands-notkredite-20-12/bericht.md`): schwache Auslandsligen nahmen 4,7 Notkredite je Saison, nicht wegen zu geringer Einnahmen, sondern weil ein Auslandsklub beim Aufrüsten den Ersetzten in den freien Pool warf (Abfindung 0,5 × Restgehalt, Geld weg), während unsere Teams ihn verkaufen.
- **Stempel** `seasonState.auslandBuchung` (`lib/resolve/ausland-buchung.ts`, `nurBattle`, `neuErstAbSaisonwechsel`), Standard AN, Rückweg `OLY_AUSLAND_BUCHUNG=alt` (ab dem nächsten Saisonwechsel). Abfrage nur `auslandBuchungFuer(gameState)`.
- **Ersetzte verkaufen** (`vermittleErsetzten`, `schatten-kern.ts`): Der Ersetzte geht an den kassenstärksten Klub, der ihn bezahlen kann (Kaderplatz bis `KADER_MAX_NEU`, Gehalt unter `GEHALT_ANTEIL_FUELLEN` × Plan-Einnahmen, Ablöse aus freier Kasse nach Rücklage und höchstens `AUSLAND_KASSE_ANTEIL_MAX`, Passung wie beim Handel). Preis `HANDEL_PREIS_FAKTOR` × Marktwert, der Käufer übernimmt den Vertrag zum Ziel-Gehalt (Kontobuch: `abloese_gezahlt`/`abloese_erhalten`, Gruppe `…:ersetzt:…`). Nur ohne Käufer bleibt der Pool mit Abfindung. Wirkt an allen Stellen, an denen ein Auslandsklub ersetzt: Aufrüsten und gute Freie im Jahresabschluss, Handel (`bucheKauf`, Parameter `ersetzenWeiter`), Angebote von uns (`auslands-angebote.ts`, auf einer Kopie der Welt). Nur mit Stempel `schattenBremse` = neu (ohne Kappe).
- **Sponsor-Topf auch im Ausland** (`auslandsEinnahmen`): Topf je Liga = `AUSLAND_TOPF_SATZ` (1) × Summe der Ligagehälter, je Saison höchstens ±`AUSLAND_TOPF_BREMSE` (6 %) gegen den Vorjahrestopf (`welt.topf`), verteilt nach Ruf-Gewicht 0,8 bis 1,2; dazu ein fester Überschuss je Klub (`AUSLAND_TOPF_UEBERSCHUSS` 0,18 × Grundwert × Geldkraft × Liga-2-Faktor × Ruf-Gewicht). Der Topf folgt dem Weltfaktor voll, der Überschuss mit 0,7. Plan-Einnahmen (Gehaltsrahmen, Käufer-Sicht) lesen dieselbe Funktion. Unsere Ligen rechnen weiter ihren echten Topf (`lib/sponsors/`), der Auslands-Topf ist die einfachere Fassung derselben Idee (Eingang folgt Ausgang).
- **Nicht angefasst:** Geldkraft-Werte (`GELDKRAFT` 1,9/1,6/0,8/0,65, Chris' Ja zu 1,45/1,22/0,86/0,68 steht aus), Notverkauf (nur Ausland), Apron (nur unsere Ligen), Startkasse.
- **Messung** am Abbild (`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/kontobuch.ts --saisons=7 --ausland-buchung=alt|neu`, je Lauf etwa 30 s; Wächter „Geld bleibt erhalten“ grün, kein Klub im Minus in beiden Fassungen): Ersetzte verkauft 140 bis 300 je Saison statt Abfindung (Pool-Abgaben 147/126/105/110 → 0/44/49/64); Gehaltsquote 0,80 bis 0,89 → 0,82 bis 0,85; Marge der Ligen (nach Gehalt, Handgeld, Abfindung, Verwaltung) −2,7 bis +11 % → +3,6 bis +12 % (reiche Ligen waren im Minus, schwache dünn); Einnahmen +8 bis +11 % (Reihenfolge AUR > SOL > BRU > VES bleibt). Offen: reiche Ligen horten jetzt etwa +17 % Kasse je Jahr (Ausbau-Senke gibt es im echten Spiel nicht); Eichung des Überschusses nach Chris' Entscheid zur Geldkraft. Rechenmodell: Notkredite im Ausland 4,7 → 0,32 (Ersetzte verkaufen), 0,17 mit Topf.

## Gehalt überall gleich, Ausland bietet mehr (21.12.2026, Stempel `auslandGehaltWelt`, Scheibe S2)

Chris 21.12.: „Gehälter sind überall gleich. Reiche Länder zahlen für einen normalen Spieler höchstens ein paar Prozent mehr; sie können mehr zahlen und gehen im Wettbieten eher drüber.“ Die Kopplung `0,22 × MW × Geldkraft` im Ausland (Rechenkrücke vom 19.12.) fällt weg. Konzept `transferwelt/freie-stars-21-12/konzept-freie-stars-fassung-2.md`.

- **Weltpreis:** Gehalt = `0,22 × MW × Aufschlag`, Aufschlag AUR 1,05, SOL 1,03, BRU 1,00, VES 1,00 (`GEHALT_WELT_AUFSCHLAG`). Die Geldkraft (1,9/1,6/0,8/0,65) wirkt nur noch auf die **Einnahmen**.
- **Spielraum im Wettbieten** (`BIET_SPIELRAUM` AUR +30 %, SOL +20 %, BRU +8 %, VES +4 %): nur für Stars ab `GUT_MW` und mit mindestens zwei Bietern; voll bei Passung ab 1,0, sonst (und ohne Handschrift) die Hälfte. Er ist ein **Gewicht** (Erstverteilung: `(1+Spielraum)^BIET_GEWICHT_EXPONENT`, Fenster: höchster Spielraum zuerst, Gleichstand nach Kasse), kein harter Deckel. Der Gewinner zahlt nur so viel Aufschlag, wie er braucht, um den zweiten zu schlagen (`bietAufschlag`), höchstens seinen Spielraum, und nur wenn es in Gehaltsrahmen und Kasse passt. Unsere Teams: +0 %, Vorstandsrahmen und Handgeld wie bisher.
- **Billige Füller:** Im Pool gibt es unter MW 12 kaum Spieler (10 von 500), der Median der Freien liegt bei 19. Mit Weltpreis legt ein Klub deshalb für offene Plätze Gehalt bei `FUELL_MW_WELT` = 18 zurück, und nach der Erstverteilung füllt ein Klub unter `NIVEAU_PFLICHTKADER` (10) mit den billigsten Spielern ohne Klub auf. Ohne das hatten BRU/VES 10,8 und 9,8 Spieler, mit 12,9 und 11,8.
- **Stempel** `seasonState.auslandGehaltWelt` (`lib/resolve/ausland-gehalt-welt.ts`, **nur neue Spiele**: nur `stempleAuslandGehaltWeltNeuesSpiel` stempelt `neu`, Laden/Saisonwechsel/Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`). Rückweg `OLY_AUSLAND_GEHALT_WELT=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Der Kern liest nie den Spielstand: `mitLohnKlassen` (`schatten-lohn.ts`) reicht den Modus für die Dauer eines Kern-Aufrufs herein (wie die Lohnkurve).
- **Arme Kontinente schwächer, reiche dürfen stärker sein (Chris 21.12., zweite Runde):** Chris vermutete, die schwächeren Ligen holten zu gute Leute. Nachgemessen: Sie holen keine Stars (Top 100: BRU 12, VES 8 von 100), ihre Liga-1-Stärke kommt aus Spielern um MW 35 bis 45, die ihr Gehaltsrahmen hergibt; auch ohne einen einzigen Top-100-Star lag Brumeval bei 1,07 und Vesperia bei 0,89. Hebel sind deshalb das Geld und die Verteilung der Stars, nicht ein Pool-Band: (1) `BIET_GEWICHT_EXPONENT` 6 statt 1 (die Stars gehen eher an die Bieter mit dem größeren Spielraum, keiner bleibt frei), (2) `GELDKRAFT_WELT` für die Einnahmen mit Weltpreis: BRU 0,70 statt 0,80, VES 0,58 statt 0,65, AUR/SOL unverändert (`geldkraftVon` im Kern, nur im Weltpreis-Modus; Anzeigen außerhalb von `mitLohnKlassen` rechnen noch mit der alten Tabelle, Abweichung höchstens 12 % bei den armen Kontinenten). Weniger als 0,70/0,58 lässt die Kader zu dünn werden (Vesperia 10,0 Spieler, 20 Klubs unter 10), weil die billigen Füller im Pool begrenzt sind.
- **Messung** am Abbild „CF new“ (`scripts/schatten/probe-niveau.ts 2 --niveau=alt --gehalt=alt|neu`), Liga 1 zu unserer oberen Hälfte (frühere Ziele 1,29 / 1,14 / 0,92 / 0,69, Chris 21.12.: reiche dürfen darüber, arme sollen darunter):

  | | AUR | SOL | BRU | VES | Kader AUR/SOL/BRU/VES | frei Eignung 70+ | frei MW 40+ |
  |---|---|---|---|---|---|---|---|
  | Gehalt × Geldkraft (Standard davor), Start | 1,50 | 1,37 | 1,36 | 1,25 | 13,4 / 13,3 / 12,3 / 11,8 | 36 | 0 |
  | Weltpreis, erste Fassung, Start | 1,58 | 1,45 | 1,16 | 0,92 | 14,0 / 14,0 / 12,9 / 11,8 | 48 | 0 |
  | Weltpreis mit Umverteilung, Start | 1,66 | 1,49 | 0,98 | 0,77 | 14,0 / 14,0 / 12,9 / 11,1 | 56 | 0 |
  | nach Jahresabschluss 1 | 1,72 | 1,42 | 1,01 | 0,83 | 14,2 / 13,9 / 13,0 / 11,5 | 30 | 0 |
  | nach Jahresabschluss 2 | 1,56 | 1,43 | 1,01 | 0,84 | 14,1 / 14,1 / 12,7 / 11,3 | 36 | 0 |

## Ausland-Geld: dieselben Geldregeln wie unsere Liga (21.12.2026, Stempel `auslandGeld`)

Chris 21.12.: „Das Ausland soll nach den Sätzen, die wir konfiguriert haben, einfach TV-Gelder bekommen. Sponsoren und Fan-Einnahmen bekommen die ganz normal, nur dass die TV-Gelder in den zwei Top-Gebieten ein Vielfaches sind und in den anderen zwei niedriger. Da dürfen die keine Ausnahmeregelung bekommen.“ Anlass: Gesamtreview Lücke 3 (`/mnt/project-files/gehalt-analyse/gesamtreview-21-12.md`): Einnahmen der 160 Auslandsklubs = Gehaltssumme der Liga + 18 %, Geld bremste dort nie.

- **Einnahmen mit `neu`** (`lib/schatten/auslands-geld.ts`, Zahlen `schatten-parameter.ts`, Block „AUSLAND_GELD“): **TV-Geld** = Ligageld wie bei uns (Sockel 50 % + Preisgeld nach Platz, Liga 2 halb, `ligageldMitte`) mal `AUSLAND_TV_VIELFACHES` je Kontinent (unsere Liga = 1). **Sponsoren** = fester Topf wie unser `festerEigenerTopf` (`AUSLAND_SPONSOR_MITTE` 18 C je Klub, Liga 2 halb, Verteilung nach Ruf-Gewicht), für alle Kontinente gleich. **Fans/Marketing** = Puffer `AUSLAND_PUFFER_JE_KLUB` 16, für alle gleich, zählt **nicht** zum Rahmen. Weltfaktor wirkt auf TV und Sponsoren voll, auf den Puffer mit 0,7. Der alte Gehälter-Topf (±6 %-Bremse, +18 %) entfällt.
- **Gehaltsrahmen wie bei uns:** 100 % der **festen** Einnahmen (TV + Sponsoren, `AUSLAND_GEHALT_ZIELQUOTE`). Technisch ist `plan` in `auslandsEinnahmen` jetzt die Rahmenbasis (`GEHALT_ANTEIL_FUELLEN × plan` = feste Einnahmen, `GEHALT_ANTEIL_MAX × plan` ≈ 108 % ≈ unsere harte Sperre 110 %), alle bisherigen Prüfungen (Auffüllen, gute Freie, Aufrüsten, Ersetzten verkaufen, Angebote, Handel) lesen unverändert diese Basis. Erstverteilung: `gehaltMax` = feste Einnahmen, Startkasse = 0,25 × Gehalt + 0,5 × alle Einnahmen.
- **Verlängern braucht Platz im Rahmen** (wie bei uns: Verlängerung geht über den Vorstand): ein Klub über der Sperre lässt auslaufen. **Kaderpflicht geht vor** (wie unsere Kaderpflicht-Freigabe): bis zehn Spieler füllt ein Klub notfalls über den Rahmen, dann mit dem **billigsten** Spieler. **Füll-Reserve:** wer einen Star kauft (Erstverteilung, gute Freie, Auffüllen), legt für die offenen Plätze Gehalt bei MW `AUSLAND_GELD_FUELL_MW` (20) zurück, sonst frisst der Star den Rahmen.
- **Stempel** `seasonState.auslandGeld` (`lib/resolve/ausland-geld.ts`, **nur neue Spiele**: nur `stempleAuslandGeldNeuesSpiel` stempelt `neu`, Laden/Saisonwechsel/Spieltag führen den Wert fort), Rückweg `OLY_AUSLAND_GELD=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Wirkt nur mit Welt-Marke `ligageld` (Stempel `ligageld`) und Stempel `auslandBuchung` = neu; ohne sie rechnet alles wie vorher (bit-gleich, Test). Der Kern liest nie den Spielstand: `mitLohnKlassen` reicht den Modus herein (4. Parameter von `mitLohnKurve`).
- **Probe:** `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-niveau.ts 3 --niveau=alt --gehalt=neu --geld=neu [--tv=AUR,SOL,BRU,VES]` (legt `ligageld`, `auslandBuchung`, `auslandGeld` selbst; `--tv` überschreibt die Vielfachen zum Eichen; ~12 s). Neu in der Ausgabe: Ø Gehalt je Klub (Liga 1), Kasse-Summe, Gehaltsquote.
- **Messung** (Abbild „CF new“, Welt nach dem Draft, Liga 1 zu unserer oberen Hälfte, Kader AUR/SOL/BRU/VES; unsere obere Hälfte ist im Abbild noch die Fassung mit Gehalt 143 % der festen Einnahmen):

  | | Stärke AUR / SOL / BRU / VES | Kader | Kasse Σ (Klubs im Minus) | freie Stars MW 40+ |
  |---|---|---|---|---|
  | vorher (Einnahmen = Formel), Start | 1,66 / 1,49 / 0,98 / 0,77 | 14,0 / 14,0 / 12,9 / 11,1 | 14.199 (0) | 0 |
  | neu, TV 1,6/1,3/0,9/0,5 (nahe am Zielverhältnis), nach 3 Abschlüssen | 1,50 / 1,37 / 0,93 / 0,82 | 10,6 / 10,3 / 10,8 / 7,7 (34 Klubs unter 10) | 10.474 (32 im Minus) | 0 |
  | **neu, TV 2,1/1,8/1,3/1,1 (Standard)**, Start | 1,62 / 1,49 / 1,25 / 1,13 | 12,1 / 11,6 / 11,2 / 10,7 | 10.221 (0) | 0 |
  | dieselbe, nach 3 Abschlüssen | 1,55 / 1,48 / 1,17 / 1,10 | 11,7 / 11,0 / 11,8 / 11,5 | 15.741 (1) | 0 |

  Rangfolge AUR > SOL > BRU > VES hält, keine Pleiten (1 von 160), keine freien Stars, Kasse folgt dem Rahmen statt den Gehältern.
- **Befund (bitte lesen):** Bei Weltpreis 0,22 × MW reicht festes Geld im Zielverhältnis (TV um 1,6/1,3/0,9/0,5) nur für Kader um zehn Spieler; 30 bis 40 arme Klubs gehen unter zehn Spieler und ins Minus (Liga 2 von Brumeval und Vesperia hat nur 25 bis 30 C fest, zehn Spieler kosten dort 40 bis 55 C). Das ist dasselbe Missverhältnis wie bei uns (Gesamtreview Problem 1: Löhne ein Drittel zu hoch fürs feste Geld). Die Standardwerte (2,1/1,8/1,3/1,1) sind das kleinste Niveau, bei dem das Ausland solvent bleibt; dafür liegt die **Stärke über dem Ziel 1,29/1,14/0,92/0,69** (1,55/1,48/1,17/1,10) und die Kader bei 11 bis 12 statt 13 bis 14. Hebel zum Senken der Stärke bei gleicher Solvenz: Weltlohn runter (Chris 21.12.: erst nicht) oder Plätze begrenzen (kein Deckel gewollt). Die Kasse der reichen Klubs wächst etwa 15 % je Jahr (Rahmen kleiner als Einnahmen mit Puffer, Kader am Limit); eine Senke gibt es dort nicht (Apron nur mit eigenem Stempel).
- **Nicht gebaut:** Vorstand/Vertrauen für Auslandsklubs (Rahmen fest 100 %), Aufsteiger-Hilfe, Anzeige der Auslands-Einnahmen nach TV/Sponsor/Fans, Eichung im Rechenmodell (`scripts/wirtschafts-benchmark/modell.ts`).

## Entwicklung der Auslandsspieler und des Pools (21.12.2026, Stempel `weltEntwicklung`)

**Anlass:** Der Mehrsaisons-Messlauf (PR #2836, Admin-Simulator) zeigte: Auslandsspieler (~1.800) verändern sich zu 0 %, der freie Pool nur zu 18 bis 25 %; nur die eigenen Kader entwickeln sich.
**Zwei Ursachen:** (1) Der Admin-Simulator entwickelt unsere Teams in der Phase `xp_development` selbst; der Batch am Saisonende (`runSeasonEndProgressionBatch`) findet dann keine Team-Arbeit mehr (`teamApplies` leer) und überspringt den ganzen Schatten-Teil (Entwicklung ohne Kader, Neu-Rangen, Jahresabschluss). Im echten Spiel (Schritt „Spielerentwicklung“ im Saisonende-Assistenten) läuft der Batch ganz. Der Simulator ruft den Schatten-Teil jetzt selbst (`wendeSchattenSaisonendeAn`). (2) Die alte Rechnung (`entwickleNichtGefuehrteSpieler`, Stempel `alt`) ließ die Engine ohne Training und Leistung laufen (im Mittel nur Abbau) und rechnete den Schnitt auf 0 zurück: keine Alterskurve, kein Potenzial.
- **Stempel** `seasonState.weltEntwicklung` (`lib/resolve/welt-entwicklung.ts`, `nurBattle`, `neuErstAbSaisonwechsel`: neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel), Rückweg `OLY_WELT_ENTWICKLUNG=alt`. Braucht den Stempel `entwicklungsRegel` neu6/neu7 und den Lebenslauf (Stempel `alterRegel`); sonst rechnet die alte Regel.
- **Rechnung** (`lib/schatten/welt-entwicklung-rechnung.ts`, einmal je Saisonende, vor dem Neu-Rangen): Entfaltung und Altersabbau der Saison aus `alterSaisonFuer` (Alterskurve, Verlaufstyp, Potenzial, Lebenslauf), verteilt wie bei unseren Spielern (`verteileEntfaltung` nach Luft zur Potenzial-Decke, `verteileAltersAbbau` nach Körper-Gewicht); Stufe neu7: dieselbe weiche Bremse (`bremseWeichNeu7`), kein harter Deckel. **Kein Nachregeln auf Schnitt 0** mehr: die Welt wächst und schrumpft, wie die Alterskurve es ergibt. Kein Training, keine PP-Leistung (die gibt es für sie nicht).
- **Ausland:** Einsatzfaktor aus der Einsatzquote seiner Auslandsliga (Schnell-Wertung der Saison, Einsätze / gewertete Spieltage mit dem Liga-Mittel 0,57 als Vorwissen, `auslandsEinsatzQuoten`; Stempel `entfaltungEinsatz` = neu). Ohne Wertung dieser Saison Faktor 1.
- **Freier Pool (ohne Klub):** Entfaltung nur zu 2/3 (`POOL_ENTFALTUNG_ANTEIL` = 3,6 / 5,4: Talente ohne Klub schließen etwa 3,6 statt 5,4 % ihrer Potenzial-Lücke je Saison); der Altersabbau gilt voll.
- **Probe** (`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-welt-entwicklung.ts --regel=alt|neu --saisons=2`, Abbild „CF new“, Stempel neu7/alterRegel gesetzt): Ø Änderung des Gesamtwerts je Saisonende Ausland jung +0,40 / mittel +0,07 / alt −0,83, Pool jung +0,28 / mittel +0,07 / alt −0,85 (alt: +0,45/−0,02/−0,17 und +0,34/+0,07/−0,08); Ø alle Ausland −0,11, Pool −0,24 (alt +0,08 / +0,07). Der Schnitt ist damit leicht negativ, aber im Korridor (Gesamtwert ×7 ≈ −0,7 Attributpunkte).
- Wertungs-Fingerabdruck: bewegt sich nicht (nur Saisonende, kein Spieltag).

## Ausland-Reichtum: die Stars in die reichsten Ligen (21.12.2026, Stempel `auslandReichtum`)

Chris 21.12.: Bei uns ist ein 50er schon ein Star (die Besten um 60), im Gebiet auf Platz 4 liegen die Topstars um 50, in den 2. Ligen ist kaum jemand über 40, in reichen Gebieten etwas mehr. Stärke-Verhältnis Aurelien 1,6 / Solmara 1,3 / Olympiade 1,0 / Brumeval 0,85 / Vesperia 0,65.

- **Befund (Messung vor der Änderung, Startdraft mit 32 KI-Teams):** Von 53 Spielern ab MW 70 standen 52 im Ausland, Vesperia Liga 1 hatte acht davon, die 2. Ligen bis MW 80/90, und die Stars lagen fast gleich verteilt (Top 50: AUR 16, SOL 13, BRU 12, VES 8). Ursache: Die Erstverteilung (`erzeugeSchattenWelt`) wählt je Spieler unter allen Klubs mit Platz, Gehaltsrahmen und Kader nach einem Gewicht aus Ruf und Passung; der Reichtum eines Klubs wirkt dort nur über das Gehalt, nicht auf die Frage, WER welche Stars bekommt. **Der MW-Unterschied „Ausland 90 bis 108 bei Stärke 75 bis 80, wir 58 bei Stärke 70“ ist keine Sonderrechnung:** der Marktwert hängt nur am Spieler (Rang über alle Spieler), nicht am Klub. Unser Draft kann die Besten des Pools (Stärke 75 bis 80) nicht bezahlen, sie bleiben im Pool und gehen dann ins Ausland.
- **Regel mit `neu`** (`lib/schatten/schatten-kern.ts`: `reichtumVon`, `reichtumZiele`, `reichtumGewicht`; Zahlen `schatten-parameter.ts`, Block „AUSLAND_REICHTUM“): Die Auslandsklubs werden nach Reichtum geordnet (Verhältnis 1,6/1,3/0,85/0,65, Liga 2 × 0,4, Ruf ± 10 %). Jeder Klub bekommt eine Zielstärke im Pool (so, wie sie bei einer reinen Reihenfolge nach Reichtum herauskäme), und die Erstverteilung gewichtet jeden Klub für einen Spieler mit `exp(-(Abstand/0,1)²)`, nie unter 0,00001. **Kein Deckel:** jeder Klub bleibt Kandidat, ein Spieler findet immer einen Klub, und sind die Passenden voll (Kader, Gehaltsrahmen), rutscht er nach unten durch. Es gibt keine Zufallszahl mehr oder weniger (Reihenfolge der Würfel bleibt).
- **Stempel** `seasonState.auslandReichtum` (`lib/resolve/ausland-reichtum.ts`, **nur neue Spiele**: nur `stempleAuslandReichtumNeuesSpiel` (in `new-game-setup-service.ts`) stempelt `neu`, Laden, Saisonwechsel und Spieltag führen den Wert fort). Gelesen wird er nur beim Anlegen der Welt (`legeSchattenWeltBeiStart` und der Fall „noch keine Welt“ am Saisonende), nie über `process.env`. **Rückweg `OLY_AUSLAND_REICHTUM=alt`** (neue Spiele ohne), Notbremse `alt-sofort`. Der Startdraft unserer Teams läuft VOR der Welt und ändert sich nicht.
- **Messung** (`OLY_REICHTUM_DB=/tmp/startdraft.sqlite npx tsx scripts/schatten/messe-startdraft-mw.ts --draft`, dann `--welt=alt|neu [--param=liga2:0.4,breite:0.1]` legt die Welt auf demselben Draft neu an, ein Lauf ca. 4 s; Draft selbst ca. 3,5 Minuten). Zwei echte Startdrafts, vorher `alt`, nachher `neu`:

  | | Spieler ab MW 70 (Ausland / bei uns) | Top 50 AUR / SOL / BRU / VES | Top-3 MW Liga 2: AUR / SOL / BRU / VES | Top-3 MW VES Liga 1 | Kader AUR/SOL/BRU/VES |
  |---|---|---|---|---|---|
  | vorher | 52 / 1 | 16 / 13 / 12 / 8 | 83 / 90 / 83 / 80 | 90, 77, 76 | 14,0 / 14,0 / 13,0 / 12,0 |
  | **nachher** | 57 (AUR 46, SOL 11) / 1 | 39 / 10 / 0 / 0 | 42 / 34 / 31 / 26 | 49, 49, 48 | 14,0 / 14,0 / 13,0 / 12,0 |

  Das Gefälle nach Gebiet stimmt jetzt am oberen Ende (Platz 4 um 50, 2. Ligen höchstens 42), die Kader sind gleich groß, kein Spieler bleibt wegen der Regel frei (Freier Pool: bester MW 40 wie vorher).
- **Stärke-Verhältnis (Top-6-Marktwert Liga 1 zu unserer Liga 1):** nachher 1,81 / 1,61 / 1,29 / 1,08 (AUR/SOL/BRU/VES; unsere Liga 1 in diesem Draft Ø 219), vorher 1,62 / 1,60 / 1,53 / 1,31 bei unserer Liga 1 Ø 194 (anderer Draft). **Chris' Zielverhältnis 1,6 / 1,3 / 0,85 / 0,65 wird nicht erreicht**, und das hat einen Grund im Angebot, nicht in der Verteilung: Es gibt in der Welt 263 Spieler ab MW 50, aber unsere Draft-Kader (Top-6 Ø 150 bis 220) bekommen nur wenige. Liegen die Stars bei den reichen Klubs, ist deren Top-6-Summe so hoch wie die Stars; streut man sie auf arme Klubs, sind die Verhältnisse zwar kleiner, aber die Stars liegen dort (das war der Zustand vorher). Beides zugleich geht nur, wenn mehr Stars bei uns oder frei bleiben (die alte Variante `auslandNiveau` ließ rund 450 Stars frei, von Chris am 21.12. verworfen).
- **Stempel-Fehler behoben (21.12., Chris: „das Ausland hat dieselben Regeln wie wir“):** `mitNeuStempeln` in `new-game-setup-service.ts` stempelt bei neuen Spielen jetzt auch `auslandGeld` und `auslandGehaltWelt` auf `neu` (vorher blieben beide `alt`, nur die Probe setzte sie). **Folge, die man sehen muss:** Mit allen drei Stempeln liegen die Auslandskader nach dem Startdraft bei 10,4 / 10,6 / 11,6 / 11,1 (AUR/SOL/BRU/VES, vorher 14 / 14 / 13 / 12) und der freie Pool bei 850 Spielern (vorher 470): festes Geld bei Weltpreis 0,22 × MW trägt keine 14er-Kader (siehe „Befund“ unter Ausland-Geld). Die Reichtums-Verteilung bleibt dabei erhalten (Top 50 AUR/SOL/BRU/VES 40 / 8 / 0 / 0, Top-3 der 2. Ligen höchstens 47, Vesperia Liga 1 54; Stärke-Verhältnis Liga 1 1,73 / 1,63 / 1,38 / 1,26 zu unserer Liga 1 Ø 212).

## Geld je Gebiet: TV-Geld und Start-Höhe (21.12.2026, Stempel `geldGebiet`)

TV-Vielfache Aurelien 3,3, Solmara 2,0, Brumeval 0,55, Vesperia 0,3 (`AUSLAND_TV_GEBIET`), Aufschlag der Löhne nach festem Geld, Start-Höhe des Lohnreglers je Gebiet (`LOHN_GEBIET.start`). Nur neue Spiele, Rückweg `OLY_GELD_GEBIET=alt`. Zahlen, Messung am Startdraft und offene Punkte: `docs/regeln/lohn-klassen.md`, Abschnitt „Geld je Gebiet“.

## Auslandskader je Gebiet und Liga (21.12.2026, Stempel `auslandKader`)

Zielkader inklusive Entwicklungsplätze Aurelien/Solmara 16,5 / 14,5, Brumeval 12,5 / 12,5, Vesperia 12,5 / 13, Höchstkader 18 (`KADER_ZIEL_GEBIET`, `KADER_MAX_GEBIET`); dazu Draft-Geld für unsere Ligen (Stempel `draftGeld`) und `REICHTUM.liga2` 0,55. Nur neue Spiele, Rückweg `OLY_AUSLAND_KADER=alt`. Zahlen, Eichung und Messbefund: `docs/regeln/draft-geld.md`.

## Ausland entwickelt wie unsere Kader (28.12.2026, Stempel `auslandEntwicklung`)

**Chris, 28.12.2026:** „Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland.“
**Befund** (5-Saisons-Lauf, `abnahme/topspieler-28-12`): gleich alte Spieler gewannen im Ausland rund 5 Attributpunkte je Saison mehr. Bei gleichem Alter **und** gleichem Potenzial waren es noch etwa +2 (Rest: die Auslandsspieler sind begabter).
- **Nur Auslandsklubs**, unsere Kader und der freie Pool bleiben unverändert. Gerechnet einmal je Saisonende, mit denselben Bausteinen wie im Kader, ohne neuen Speicher.
- **Sockel und Training** aus der Verteilung des Kaders (`WACHSTUMS_FORMEL.trainingAuslandVerteilung`, gemessen am 5-Saisons-Lauf: leicht, mittel, hart, Gebäude, Vorlieben), je Spieler und Saison fest gezogen, mal Wesenszüge. Ersetzt die Pauschale 7,5 plus Zufall.
- **Leistung** mit derselben Güte wie im Kader (`gueteFaktor`), Rang nach den PPs der Auslandswertung in der Marktwert-Klasse.
- **Alter, Potenzial, Entwicklungstyp, Bremse, Altersabbau**: dieselben Funktionen. **Grundabbau wie im Kader** (`grundAbbauSaison`, mit Stempel `kaderSymmetrie` im selben Alters-Fenster).
- Probe mit **denselben Kaderspielern** durch beide Rechnungen (Stände des 5-Saisons-Laufs, 2.901 Spieler-Saisons; Attributpunkte je Saison): Schnitt Kader 5,7 / Ausland 5,8, unteres Zehntel -14,0 / -15,0, oberes 26,2 / 27,3, über +36: 2,8 % / 3,3 %, unter -24: 7,1 % / 7,3 %.
- Noch vereinfacht: Verletzungen wirken im Ausland nur über die Einsätze, nicht auf das Training.
- **Wächter** `tests/ausland-entwicklung-verteilung.test.ts`: dieselben Spieler durch Kader-Buchung und Auslandsrechnung; wird rot, wenn nur eine Seite geändert wird.
- Stempel `seasonState.auslandEntwicklung` (`lib/resolve/ausland-entwicklung.ts`), nur Battle; laufende Spiele ab dem nächsten Saisonwechsel (gerechnet wird nur dort). Rückweg `OLY_AUSLAND_ENTWICKLUNG=alt`.

**Jeder Teil der Saison zählt einmal (29.12., Fehlerbehebung ohne Schalter):** wer in der Saison den Kader verlässt oder dazukommt, bekommt Zuwachs und Abbau nicht doppelt und nicht halb (`saisonAnteile` in `lib/schatten/welt-entwicklung-rechnung.ts`).

## Schwache Länder: keine Ablöse für Aussortierte der Reichen (01.01., Stempel `auslandSchutz`)

Chris 01.01.: „ok das ist ein Problem auf dauer sterben die so“ und „das sind dicke bugs zum fixen die musst du direkt angehen“ (Brumeval und Vesperia verloren in 11 Saisons mehr als die Hälfte ihrer Kasse).

- **Ursache (Langlauf-Stand S11):** Rüstet ein reicher Klub auf, verkauft er den Ersetzten weiter, oft an ein schwaches Land. Je Saisonwechsel flossen so netto rund 900 bis 1.200 C von arm nach reich.
- **Regel:** Ein Klub aus Brumeval/Vesperia zahlt einem Klub aus Aurelien/Solmara dafür keine Ablöse (`AUSLAND_SCHUTZ_ABLOESE_ANTEIL` = 0). Der Spieler wechselt wie bisher, der reiche Klub spart Gehalt und Abfindung. Alle anderen Ablösen bleiben.
- **Gilt** auch in laufenden Spielen ab dem nächsten gewerteten Spieltag. Rückweg `OLY_AUSLAND_SCHUTZ=alt`.
- **Nachrechnung** (S11-Stand, 6 Saisonabschlüsse ohne gespielte Saison, Liga 1, alt → neu): Kasse BRU 26 → 56, VES 22 → 43; Kader VES 12,8 → 13,8. Mit zusätzlich 144 Spielern im Pool: Kader VES 15.
- **Noch offen:** Die vollen Kader (`auslandVolleKader`) füllen nur, solange mehr als 70 Spieler frei sind; bei knappem Pool bleiben die schwachen Länder unter ihrem Wunschkader.


## Chronik für die Teamseite (2.1.)

`schattenWelt.chronik` (`lib/schatten/auslands-chronik.ts`) schreibt in beiden Fenstern die Wechsel zwischen Auslandsklubs und aus dem bzw. in den freien
Markt mit und beim Saisonende je Klub Kaderwert, Gehälter, Kasse und Einnahmen (höchstens fünf Saisons, rund 35 KB je Saison). Reine Mitschrift: keine
Rechenstelle liest sie, deshalb ohne Stempel. Reiter „Finanzen“ und „Transfers“ der Auslandsklubs zeigen sie; vorher Geschehenes wird nicht nachgebaut.
