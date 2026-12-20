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
- Entwicklung des freien Pools ist neu (vorher wuchs und fiel dort nichts).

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

## Offen (Folge-Scheiben)

Angebote aus dem Ausland an unsere Teams (T5 bis T7), Anzeige Saisonstand/Teamprofil (S1, Mockup), Schnell-Wertung PP/MVS je Spieltag (T4), Cup (T9), Spielstandgröße
(`verlauf` ist klein, die Kader ~2.000 Verträge × 3 Zahlen), Messlauf mehrere Saisons nach Chris' Ja (`scripts/schatten/probe-welt.ts <Saisons>`).
