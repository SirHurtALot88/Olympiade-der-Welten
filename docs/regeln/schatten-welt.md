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

## Offen (Folge-Scheiben)

Angebote aus dem Ausland an unsere Teams (T5 bis T7), Anzeige Saisonstand/Teamprofil (S1, Mockup), Schnell-Wertung PP/MVS je Spieltag (T4), Cup (T9), Spielstandgröße
(`verlauf` ist klein, die Kader ~2.000 Verträge × 3 Zahlen), Messlauf mehrere Saisons nach Chris' Ja (`scripts/schatten/probe-welt.ts <Saisons>`).
