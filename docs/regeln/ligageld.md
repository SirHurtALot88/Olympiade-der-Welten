# Ligageld und Luxusabgabe-Linien 1,15/1,42 (Stempel `ligageld`, Chris 20.12., Bundesliga-Art 21.12.)

> **Seit 24.12. (Stempel `geldRest`):** In unseren zwei Ligen bestimmt die Geldregel die Summe des TV-Gelds je Liga; die Verteilung darin (Wertung, Platzgeld) bleibt wie hier. Siehe `docs/regeln/geld-rest.md`.

> **Seit 22.12. (Stempel `geldVerteilung`, nur neue Spiele):** Liga 2 bekommt von den festen Einnahmen mehr (unsere Liga, Brumeval und Vesperia 2:1,5), TV Aurelien 3,2. Siehe `docs/regeln/geld-verteilung.md`.

**Anlass:** Gehaltskonzept Schritt 1 und 1b (Papier `/mnt/project-files/transferwelt/gehalt-ligageld-fable-20-12.md`, Abschnitt 15.4/15.6/15.9, Speicher `gehalt-ligageld-konzept.md`). Das Geld einer Liga hängt an Weltwirtschaft und Kontinent, nicht an den Gehältern; die Gehälter stellen sich darauf ein (spätere Schritte). Chris 20.12. 22:04: „ich will das mal ingame testen“, deshalb **nur neue Spiele**.

## Vier Werte (Chris 21.12.: „dann macht das doch genauso wie in der Bundesliga und nicht wie in der Premier League“)

Der Stempel hat seit 21.12. **vier Werte**; die Entscheidung „Bundesliga pur“ steht im Papier Abschnitt 15.10, Speicher `ligageld-bundesliga-weg.md`.

- **`laufend` (Standard fuer neue Spiele, Chris 21.12. abends):** Frage „Wieso ist Saison 1 fuer alle gleich?“, Antwort „S1 nach Ergebnis von S1 und S2 dann nach S2+S1, also die aktuelle plus die 4 letzten“. Alles wie `wertung`, aber die **laufende Saison zaehlt mit Gewicht 5**, danach die vier letzten Vorjahre mit 4:3:2:1 (`ligageldWertungsZahl([jetzt, v1, v2, v3, v4])`, dieselben Gewichte, die Stelle 0 ist jetzt die laufende Saison).
  - **Je Spieltag nach der Tabelle von heute:** `ligageldWertungsRang` liest Punkte (dann Verhaeltnis) aus `seasonState.standings`, Gleichstand teilt den Mittelwert der Plaetze, Liga 2 zaehlt Groesse der Liga 1 plus Platz. Der Betrag je Spieltag (`ligageldLaufendJahr`, zu 1/N) aendert sich also mit der Tabelle; die Summe der Liga bleibt gleich (Summe der Raenge n(n+1)/2).
  - **Vor dem ersten gewerteten Spieltag** (kein Eintrag in `matchdayResults` der Saison) gibt es keine Tabelle: nur die Vorjahre zaehlen (4:3:2:1), in Saison 1 steht jeder auf der Ligamitte. Nach dem ersten Spieltag zaehlt in Saison 1 schon die Tabelle von Saison 1.
  - **Planung** (Vorstand, Kredit, KI-Kauf): Sockel plus Platzgeld nach den **Vorjahren allein** (`ligageldPlanungsJahr`, `ligageldVorjahreRang`), also ueber die ganze Saison stabil und vorsichtig (die Tabelle von heute taucht nur in der Auszahlung auf, nicht im Plan); Saison 1: Ligamitte fuer alle.
  - **Ausland:** Marke `schattenWelt.ligageldLaufend`; `ligageldWertungsPlaetzeVon(welt, saison, true)` nimmt die Schnell-Wertung der laufenden Saison (Gewicht 5) plus vier Vorjahre; gebucht wird dort weiter einmal im Jahresabschluss.
  - **Anzeige vor Spieltag 1 ohne Vorjahre** (01.01., Chris: „alles gleich, kann ja nicht stimmen“): keine Ligamitte als Betrag, sondern Sockel sicher und Leistung als Spanne (`TvGelderSeite.offen`, `TvGeldDerSaison.spanne`), Kopf „Noch keine Tabelle“. Reine Anzeige; die Planung rechnet weiter mit der Ligamitte.
  - **Anzeige:** TV-Gelder-Hover (`tvGeldNotiz`, Modus `laufend`): „Rang x in der Wertung aus laufender Saison und vier Vorjahren“.
  - **Messung (Modell, kein Spiel):** `node scripts/miss-ligageld-laufend.mjs` (20+20 Klubs, 3 Auf/Ab, 38 Spieltage, 200 Saaten): Klassenerhalt der Aufsteiger 39 bis 41 % (`wertung` 39 bis 41 %), sofort zurueck 50 bis 56 % (gleich), Einnahmen Bester : Letzter 2,95 (`wertung` 3,00). Die laufende Saison aendert den Fahrstuhl in diesem Modell also nicht; sie macht nur die Einnahmen schon in Saison 1 leistungsabhaengig. Messung am echten Spiel nur nach Chris' Ja.
  - **Seit 30.12. (Stempel `tvLeistung`, nur neue Spiele):** laufende Saison Gewicht 10 statt 5 (`geld-rest.md`, „Laufende Saison zählt zur Hälfte“).
- **`wertung` (Rueckweg `OLY_LIGAGELD=wertung`, Bundesliga pur nur mit Vorjahren, #2809):** Sockel 50 % gleich fuer alle Klubs der Liga; die andere Haelfte nach der **Fuenfjahreswertung ueber beide Ligen**, Gewichte **5:4:3:2:1, juengste Saison zuerst** (`LIGAGELD_WERTUNG_GEWICHTE`; die echte Bundesliga-Gewichtung ist nicht offiziell bestaetigt). Ein Platz in Liga 2 zaehlt als **Groesse der Liga 1 plus Platz** (`ligageldGesamtPlatz`), fehlende Saisons eines Klubs werden ausgelassen (Gewichte nach Alter der Saison, Mittelwert ueber die vorhandenen). Der **Rang gilt innerhalb der Liga, in der der Klub die laufende Saison spielt** (`ligageldWertungsRang`); gleiche Wertungszahl teilt sich den Mittelwert der Plaetze, ein Klub ohne Wertung zaehlt wie der Durchschnitt, die Summe der Raenge ist n(n+1)/2 (die Summe des Ligagelds der Liga bleibt). Gewicht des Platzgelds ist dieselbe Gerade wie beim Preisgeld (`preisgeldGewicht`, 2 bis 0): der Beste der Wertung bekommt mit dem Sockel das Dreifache des Letzten.
  - **Alles fliesst je Spieltag zu 1/N** (`ligageldLaufendJahr` in `topfGrundJahr`); **am Saisonende gibt es kein Preisgeld** (`ligageldPreisgeldZeile` liefert `null`). Der Klub kennt sein Ligageld vor dem ersten Spieltag.
  - **Erste Saison eines neuen Spiels: noch keine Plaetze, alle bekommen die Ligamitte.**
  - **Keine Sonderregel fuer Auf- und Absteiger** (Chris 21.12. 00:18): wer aufsteigt, steht mit 20 plus Platz unten in der neuen Liga, wer absteigt, oben in Liga 2. Die bekannte Folge (Modell: etwa 25 % der Aufsteiger halten die Klasse, 45 % der Absteiger sind sofort wieder oben, „Fahrstuhl“) wird in der Messung am Spiel geprueft.
  - **Planung** (Vorstand, Kredit, KI): liest den festen Betrag der Saison (`ligageldPlanung`); die Sonderregel „Aufsteiger plant mit Ligamitte“ gilt nur bei `neu`.
  - **Ablage:** keine zweite. Die Plaetze kommen aus der vorhandenen Saison-Historie (`seasonState.seasonSnapshots`, im Browser die Kurzfassung `foundationSeasonHistory`; je Team `rank` und die damals eingefrorene `leagueTier`), nur Saisons VOR der laufenden. Ausland: `schattenWelt.wertung.platzHistorie` (die letzten fuenf abgeschlossenen Saisons, Platz in der eigenen Liga, kein Auf-/Abstieg), Marke `schattenWelt.ligageldWertung`; dieselbe Rechnung (`ligageldWertungsPlaetzeVon`), ohne Historie Ligamitte. Gebucht wird dort weiter einmal im Jahresabschluss.
- **`neu` (Preisgeld, Rueckweg `OLY_LIGAGELD=neu`):** die Fassung von #2788, unten unter „Regel“ beschrieben.
- **`alt`:** der alte Sponsor-Topf (Rueckweg `OLY_LIGAGELD=alt`, Notbremse `alt-sofort`).

**Nur neue Spiele.** Ein Spiel mit Marke `ursprung: "neu"` (als Preisgeld-Spiel angelegt) bleibt beim Preisgeld und schaltet **nie** auf `wertung`/`laufend`; ein als `wertung` angelegtes Spiel schaltet nie auf `laufend`; ein `laufend`-Spiel kann per Schalter auf `wertung`, `neu` oder `alt` zurueck; ein `wertung`-Spiel kann per Schalter auf `neu` oder `alt` zurueck (ab dem naechsten gewerteten Spieltag; wechselt man mitten in der Saison von `wertung` auf `neu`, bekommt der Klub das Preisgeld am Ende voll, der Notfall-Weg rechnet nicht anteilig). `ligageldGilt(wert)` ist die eine Abfrage fuer Linien, Schutz- und Bagatellgrenze (`!== "alt"`).

**Schalter `OLY_LIGAGELD`:** leer, `laufend`, `an` oder Unbekanntes = `laufend`; `wertung`/`vorjahre` = nur Vorjahre; `neu`/`preisgeld` = Preisgeld; `alt`/`aus`/`0`/`false` = alt; `alt-sofort`/`aus-sofort` Notbremse.

## Regel (Fassung `neu`, Preisgeld am Saisonende; Sockel, Liga-2-Haelfte, Eichung und Linien gelten fuer beide Fassungen)

- Stempel `seasonState.ligageld` (`lib/resolve/ligageld.ts`, Abfrage nur `ligageldFuer(gameState, matchdayId?)`, Rückweg `OLY_LIGAGELD=alt`, Notbremse `alt-sofort`). **Nur der Weg „neues Spiel“ stempelt `neu`** (Marke `ursprung: "neu"` wandert in jede Saison); Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`. Ein laufender Spielstand bleibt für immer `alt` (mit heutigen Kadern und Startbudgets schrumpft Liga 2 unter dem neuen Geld auf ~10,7 Spieler, Konzept 15.9).
- **Ligageld** (`lib/sponsors/ligageld-modell.ts`, rein; Lesen aus dem Spielstand `ligageld-spielstand.ts`): Sockel 50 % gleich für alle Klubs der Liga, Preisgeld 50 % am **Saisonende** nach dem in dieser Saison und Liga erreichten Platz, linear gewichtet, **Platz 1 = 3 × Platz 20**. Liga 2 = 50 % von Liga 1. Höhe = Ligamitte × Weltfaktor (`einnahmenFaktorFuer`) × Geldkraft (unsere Liga 1, Ausland `GELDKRAFT[kontinent]`). Kein Fallschirm, keine Aufsteiger-Hilfe; ein Absteiger bekommt im Abstiegsjahr noch den vollen Liga-1-Sockel (Sockel hängt an der Liga, in der gespielt wird). Keine harten Deckel.
- **Eichung:** Ligageld = **zwei Drittel** des alten Sponsor-Topfs (`LIGAGELD.summeJeKlub = 36` C je Klub bei Faktor 1, Abbild 20.12.: Topf ~54 C je Klub). Der Rest bleibt als „eigene Sponsoren“ (Verträge, Farb-Partner, Ziel) über `sponsorFaktor × 1/3`. Summe Geld im Spiel bleibt wie heute (20/20: Liga 1 Mitte 48, Liga 2 Mitte 24 bei Faktor 1). Das Konzept-Modell rechnete 84/42 in einem anderen Modelluniversum; 1:1 reproduzierbar ist nur das Verhältnis 2:1.
- **Buchung:** Sockel je Spieltag zu 1/N in `topfGrundJahr`; Preisgeld am Saisonende als **eigene Zeile `ligageld`** der Sponsor-Abrechnung (`ligageldPreisgeldZeile`, Log `ligageld:<Saison>:preisgeld`). Es ist TV-Geld und steht **jedem Klub der Liga zu, auch ohne Sponsorvertrag** (Chris/Koordinator 20.12.); Rang-Abschläge und Schlussausgleich berühren es nicht. Planung (Vorstand, Kredit, KI): Sockel + Preisgeld beim Erwartungsrang, **Aufsteiger planen mit Ligamitte** (Konzept 15.7).
- **Ausland (Schattenwelt):** Marke `welt.ligageld`, gleiche Rechnung je Kontinent mit n1/n2 und Geldkraft; Plätze aus der Auslands-Tabelle der Saison, sonst Ligamitte.
- **Luxusabgabe (1b):** Linien Median × **1,15 / 1,42** (`apronLinienFaktoren`, Konstanten `APRON_LINE_*_MEDIAN_FACTOR_LIGAGELD`), nur mit `ligageld` neu. **Chris, 31.12.: „Mach mal den 2nd apron etwas höher? Nicht viel“** (vorher 1,35; alle Ligageld-Spiele, auch schon eingefrorene, noch nicht abgerechnete Saisons über `snapshotMitHeutigerLinie2`; nicht nachgemessen). Mit-geeicht: Schutzgrenze 0,25 × Referenzgehalt 75,5 statt 64,9 (`sponsorV3ReferenzGehalt`), Bagatellgrenze Abbau 3,1 % des Medians statt fest 2 C (`APRON_ABBAU_BAGATELLANTEIL_LIGAGELD`).

## Eigene Sponsoren: fester Topf (Stempel `eigeneSponsoren`, 21.12., nur neue Spiele)

**Befund (Mehrsaisons-Test am echten neuen Spiel, 21.12.):** Sponsoren brachten je Klub nur 3,2 C (Liga 1) und 2,3 C (Liga 2), geplant waren rund 18 C. **Ursache:** der "eigene" Topf wurde am Stichtag aus Kosten minus uebrige Einnahmen gerechnet (`berechneTopf`: T = F x (Gehaelter + Unterhalt + Zinsen - Plan-Einnahmen)). Ein frisch gedrafteter Kader von zehn Spielern hat unter Lohnklassen und Gehaltsmarkt nur etwa 32 C Gehalt (nach den Kaeufen 85 C): der Topf fror mit 131 C fuer 32 Klubs ein, nach Farb-Toepfen, Treuebonus und Ziel-Reserve blieb ein **negativer** Hauptsponsor-Topf. Das Ligageld war dabei richtig (48/24 C bei Faktor 1); die geplanten 132/64 C stammen aus dem Modelluniversum des Konzepts und sind am Spiel nicht 1:1 erreichbar (siehe oben, Eichung).

**Regel:** mit `eigeneSponsoren` = `neu` (und Ligageld aktiv) ist der Topf **fest**: `18 C x Klubzahl x Welt-Faktor` (`festerEigenerTopf` in `lib/sponsors/sponsor-topf-eingaben.ts`, 18 = `summeJeKlub x eigenAnteil / (1 - eigenAnteil)`, Eichung: 36 Ligageld + 18 eigene = der alte Topf von rund 54 C je Klub, "Weltgeld bleibt gleich"). Kader-Ersatz, Betriebsteil, Bremse, Uebertrag und Liga-Wert-Korrektur entfallen (`TopfEingabe.festerTopf` in `berechneTopf`). Vertragsarten, Sterne, Farb-Partner und Ziel bleiben wie sie sind.

**Verteilung je Klub nach Marke (S6, 21.12.; `lib/sponsors/eigene-sponsoren-marke.ts`, Test `tests/eigene-sponsoren-marke.test.ts`):** der feste Topf ist nur die Summe der Welt, wer wie viel bekommt, haengt an der Marke, nicht an Gehalt oder Kasse. Anteil = Liga-Sicht x (25 % Stadt-Sponsoren gleich + 75 % Markenindex). Markenindex = Summe der Zutaten (Verhaeltnis zum Weltschnitt)^0,8: **Ruf 45 %** (traege: Mittel der drei letzten Saisons 50/30/20, Verlauf in `sponsorRegel.rufVerlauf`), **Fans 25 %** (Fanbasis der Arena), **Stars 10 %** (Marktwert der zwei teuersten Spieler), **Beliebtheit 20 %** (zur Haelfte Teamidentitaet, zur Haelfte Marketing-Werbewert des Kaders gegen das Liga-Mittel, bis das Marketing angelaufen ist neutral). **Liga-Sicht Liga 2 = 0,5** (Konzept 0,65: in Saison 1 kennt der Ruf die Liga noch nicht, gemessen 1,57:1 statt etwa 2:1; Chris 21.12.). Gemessen Saison 1, Spieltag 3 (`miss-einnahmen-neues-spiel.ts --klubs`): Grundbetrag Liga 1 zu Liga 2 2,0:1, Platz 1 zu letztem 1,6 / 1,5.

**Stempel:** `seasonState.eigeneSponsoren` (`lib/resolve/eigene-sponsoren.ts`, Abfrage nur `eigeneSponsorenAktivFuer`/`eigeneSponsorenFuer`). **Nur der Weg "neues Spiel" stempelt `neu`** (Marke `ursprung`), Laden und Saisonwechsel schalten nie von `alt` auf `neu`. Rueckweg `OLY_EIGENE_SPONSOREN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Messung: `scripts/miss-einnahmen-neues-spiel.ts` (Saison 1 bis Spieltag N, Einnahmen je Liga zerlegt). Tests: `tests/eigene-sponsoren-stempel.test.ts`, `tests/eigene-sponsoren-topf.test.ts`.

## Sponsor ohne Rang-Prämien (Stempel `sponsorOhneRang`, 21.12., nur neue Spiele)

**Chris 21.12. 22:28:** „Das nach Rängen ist doch eigentlich nicht mehr aktuell, das macht doch jetzt das TV-Ding. Sponsoren haben einen Sockelbetrag und einige Sonderziele, die man erreichen kann, plus das Farb-Partner-Ding.“ Der Tabellenplatz wird über das Ligageld (TV-Gelder) bezahlt, im Sponsorvertrag gibt es kein Platzgeld und keine Prämien-Marken mehr.

**Regel** (mit `sponsorOhneRang` = `neu` **und** Ligageld aktiv, Abfrage nur `sponsorOhneRangGilt` in `lib/sponsors/sponsor-ohne-rang.ts`):
- Jede Marke bietet nur noch den **Sockel-Vertrag** (Vertragsart `fest`, jeder Rang zahlt gleich, je Spieltag gebucht). `artenFuer(…, ohneRang)`.
- Das bisherige Rang-Geld wandert **zur Hälfte in den Sockel** (er ist jetzt sicher) und **zur Hälfte in die Sonderziele**: Ziel-Höchstbetrag je Stern 0 / 7 / 10 / 13 / 16 C statt 0 / 4 / 6 / 8 / 10 C (`SPONSOR_OHNE_RANG.zielMax`, `zielMaxFuer`). Herleitung: Rang-Geld je Stern 6 / 9 / 12 / 14 % von G (Platzgeld ±4 Plätze × 3 %, Prämien-Marken 17 %), bei G um 44 C (Liga 1) 2,6 / 4,0 / 5,3 / 6,2 C; die Hälfte steckt bei Plan 50 % der Ziel-Erfüllung in +3 / +4 / +5 / +6 C Höchstbetrag.
- **Der Topf bleibt gleich groß:** die Ziel-Reserve (Plan 50 % des Höchstbetrags) nimmt `berechneTopf` vorab heraus wie bisher, der Sockel ist der Rest des Hauptsponsor-Topfs (Test `tests/sponsor-ohne-rang-spiel.test.ts`: Sockel + Treue + Ziel-Reserve + Farb-Töpfe = Topf, Reserve wächst um rund 5 % des Topfs).
- **Sonderziele heute:** das Marken-Ziel (Farbplatz, Werbewert, Entwicklung, Saisonergebnis, Termine je nach Blick) und die Sponsorentermine; Farb-Partner-Topf, Treuebonus und Termine unverändert. Ein drittes Sonderziel (z. B. Werbegeld im Kader, Mockup #2904) ist noch nicht gebaut.
- **KI:** wählt über `kiSterneWahl` weiter nach Risiko, Laufzeit, Hausfarbe und Ziel; mit nur einer Art entfällt nur die Artwahl, `kiAngebotWert` rechnet das höhere Ziel mit.
- **Anzeige:** `SterneUebersicht.ohneRang` blendet Art-Wahl, „Wenn du Rang … wirst“, Auszahlung je Endrang, Prämien-Karte und „Platzgeld“-Zeilen aus; statt der Prämien-Karte steht „Und der Tabellenplatz?“ mit dem TV-Geld des Klubs.

**Stempel:** `seasonState.sponsorOhneRang` (`lib/resolve/sponsor-ohne-rang.ts`, Muster `eigeneSponsoren`). **Nur der Weg „neues Spiel“ stempelt `neu`** (Marke `ursprung`), Laden und Saisonwechsel schalten nie von `alt` auf `neu`; laufende Spielstände und laufende Verträge behalten ihre Art. Rückweg `OLY_SPONSOR_OHNE_RANG=alt` (neues Spiel startet alt, Spieltage ab dem nächsten gewerteten), Notbremse `alt-sofort`. Server-Variable in `docker-compose.yml` und `.env.example`.

**Nicht gemessen:** keine Saisonmessung (nur auf Chris’ Ja). Die Ziel-Zuschläge sind eine Größenschätzung bei G um 44 C; Liga 2 (G etwa halb so groß) bekommt dieselben Höchstbeträge wie bisher auch.

## Kein Schein-Ziel beim Sponsor (Stempel `sponsorScheinZiel`, 22.12., nur neue Spiele)

Entscheid des PM aus Chris' Regel „Sponsor ohne Rang-Prämien“. Jeder Sterne-Vertrag trägt eine Komponente „Leistung nach Endrang“ mit Zielwert 1 und 0 C. Der Vorstand hat sie bisher als Ziel „Top 1“ gewertet: Platz 1 gab +0,35 Vertrauen, Platz 2 und 3 nichts, ab Platz 4 kostete es 0,35, auch bei KI-Teams.

**Regel** (`sponsorScheinZiel` = `neu`): Das Platzhalter-Ziel wird nicht angelegt (`lib/sponsors/sponsor-platzhalter-ziel.ts`). Es wirkt damit weder auf Vertrauen und Druck noch auf KI-Entscheidungen, Warnungen oder die Saisonabrechnung. Die Vertragskomponente und die Geldrechnung bleiben gleich.

**Wirkung am Modell** (jeder Platz gleich wahrscheinlich, kein Messlauf): Im Schnitt je Klub und Saisonwertung verlor das Ziel 0,35 × (N − 4) / N Vertrauen, also 0,26 bei 16er-Ligen und 0,28 bei 20er-Ligen. Dieser Abzug entfällt. Der Meister verliert dafür seine +0,35.

**Laufende Spiele** bleiben unverändert (eigener Stempel, nicht `sponsorOhneRang`). Rückweg `OLY_SPONSOR_SCHEIN_ZIEL=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`.

## Treue mehr wert, Liga 2 mehr sicher (Stempel `sponsorTreue`, 24.12., nur neue Spiele)

**Chris 24.12.:** „finde treue wird zu wenig belohnt und denkst du 10,7 sponsor für 2. liga passt? aber dann 13 bonus für erreichen des ziels? Und dann hat man ja noch farb partner (den ich immernoch genial finde) und sind die boni gestaffelt? also dass man wenn man es nicht ganz schafft dann x% davon erhält?“

**Regel** (`sponsorTreue` = `neu`, Werte in `lib/sponsors/sponsor-sterne-modell.ts`):
- **Treue** zählt die Saisons mit der Marke, auch über Verlängerungen (vorher begann jeder neue Vertrag wieder bei Jahr 1, mit Laufzeit 1 gab es praktisch nie etwas). `SPONSOR_TREUE_NEU`, 2./3. Saison je Stern: 1★ 2,5 / 4, 2★ und 3★ 2 / 3,5, 4★ 1,5 / 3, 5★ 1 / 2 C. Kommt aus dem festen Topf (Umverteilung, kein neues Geld).
- **Liga 2:** Sonderziel-Höchstbetrag `SPONSOR_LIGA2.zielMax` 0 / 4 / 5 / 7 / 8 C statt 0 / 7 / 10 / 13 / 16. Die halbe Kürzung (Planwert 50 %) steht fest im Sockel (`sockelPlus` +1,5 / +2,5 / +3 / +4 C). Halb erfüllt bringt gleich viel wie vorher, alles erfüllt weniger, verfehlt mehr. Gilt nur zusammen mit `sponsorOhneRang`; der Farb-Partner bleibt.
- Liga 1: Sockel und Sonderziele unverändert.
- **Staffel:** die Sonderziele waren schon anteilig (Höchstbetrag × Erfüllung, kein Abzug). Die Karte sagt das jetzt mit Beispielplätzen.
- Verträge behalten ihre Zahlen auch nach Auf- oder Abstieg.

**Stempel:** `seasonState.sponsorTreue` (`lib/resolve/sponsor-treue.ts`). Nur der Weg „neues Spiel“ stempelt `neu`; laufende Spielstände bleiben alt. Rückweg `OLY_SPONSOR_TREUE=alt`, Notbremse `alt-sofort`. Tests: `tests/sponsor-treue-spiel.test.ts`, `tests/sponsor-treue-stempel.test.ts`.

**Nicht gemessen:** keine Saisonmessung. Die Vorher/Nachher-Zahlen sind aus den Funktionen am Spielstand vom 24.12. gerechnet.

## Startbudget je Liga (Schritt 7, 20.12.)

- **Regel** (`lib/resolve/startbudget-ligageld.ts`): Beim Anlegen eines neuen Battle-Spiels mit `ligageld` = `neu` wird `team.budget` je Liga mit einem Faktor skaliert: Schnitt Liga 2 ÷ Schnitt Liga 1 = 170 ÷ 320, **Summe gleich** (kein zusätzliches Geld). Ergebnis im 40er-Spiel: Liga 1 etwa 321 (heute 266 bis 276), Liga 2 etwa 170 (heute 216 bis 225). Reihenfolge innerhalb einer Liga bleibt, kein Deckel. Die Faktoren stehen als `seasonState.startbudgetStaffel.ligageldStart` (nur Anzeige/Messung, kein Rechenweg liest sie später). Gleicher Schalter wie der Stempel (`OLY_LIGAGELD=alt` = altes Startbudget); laufende Spielstände bleiben unverändert.
- **Staffel** (Aufschlag nach Budget-Platz, `startbudget-staffel.ts`) rechnet mit den neuen Budgets, ihr Rang folgt dem Budget; Startkasse = Budget + Aufschlag wie vorher (Liga 1 etwa 439, Liga 2 etwa 250; vorher 389/300).
- **Draft-Stufen 200/260/300 und Kassendeckel 1,25 × Gehalt bleiben unverändert** (Probe `scripts/miss-startbudget-liga.ts`, zwei Läufe je Variante, 40 Teams): Kader nach dem Draft Liga 1 13,7–13,8 → 14,05–14,1, Liga 2 14,1–14,25 → 13,4–13,65 (Mittel über 12), Teams unter 12 Liga 2 3 → 2 bis 4 (die kleinen Kader sind schon heute da, Probe-Rauschen), Kasse nach Draft Liga 2 35 → 29, Liga 1 44–46 → 49–54. Die Stufen verschieben sich mit (Liga 1 fast ganz „top“, Liga 2 überwiegend „normal/low“); die Kader-Zahlen sprechen nicht für eine Anpassung. Messung am echten Spiel (Saisonlauf) erst nach Chris' Ja.
- **Schattenwelt:** Die **Startkasse** einer Auslands-Liga 2 folgt dem Ligageld (Faktor 170/320 statt 0,85; Geldkraft des Kontinents steckt wie immer drin, `einnahmenVon(stamm, 1, liga2Faktor)`). Das Start-Gehalt bleibt wie es ist: Probe mit gekürztem Start-Gehalt senkte die Kader der Liga 2 auf 9 bis 11 (Ziel 12 bis 14). Die Gehälter stellen sich über die Jahre auf das Ligageld ein.

## Noch offen (nächste Schritte)

Schritt 2 Geldkraft 1,7/1,35/1/0,9/0,75; 3 Namen und Anzeige (**TV-Gelder als eigener Posten gebaut, 20.12.**, siehe unten); 4 Lohnklassen (gebaut, `docs/regeln/lohn-klassen.md`); Verkaufsdruck 12 C und KI-Sparziel mit-eichen (Schritt 6). Anzeige des Sponsor-Faktors zeigt den auf ein Drittel skalierten Wert.

## Anzeige: TV-Gelder als eigener Posten (Chris 20.12., nur Anzeige, Summe gleich)

Das Ligageld steckt in der Sponsor-Einnahme (`getSeasonSponsorCashByTeam`); die Anzeige schneidet es als **„TV-Gelder“** heraus, nur wenn `ligageldAktiv`. `lib/sponsors/tv-geld.ts` (`tvGeldDerSaison`: Sockel, Preisgeld, Platz, gebucht oder Hochrechnung) → GuV-Posten `tvgeld` vor „Sponsor“ (`SeasonGuvParts.tvGeldCash`, `sponsorCash` bleibt die Gesamtsumme, „Sponsor“ zeigt den Rest). Der Sockel zählt nur mit Sponsorvertrag (nur dann steckt er in der Sponsor-Einnahme). Gezeigt in: GuV-Hover, Saisonstand (Spalte „TV-Gelder“, Sponsoren = Rest), Finanzen (GuV-Liste, Geldfluss-Grafik automatisch, Sponsor-Ansicht „Darin: TV-Gelder“), Sponsor-Seite (Sterne: Kennzahl „TV-Gelder“ im Kopf). Alte Spiele ohne Ligageld sehen aus wie vorher. Wächter: `tests/tv-geld-posten.test.ts`, `tests/tv-geld-anzeige.test.ts`. Der Sponsoren-Umbau (Marke statt Gehalt) steht in `/mnt/project-files/transferwelt/sponsoren-neu-fable-20-12.md`.

## TV-Geld je Spieltag mit Korrektur (Stempel `tvGeldSpieltag`, Chris 22.12., nur neue Spiele)

Chris wörtlich (22.12.): „ja tv geld pro spieltag! am letzten Spieltag gibt es dann nur eine Korrekturbuchung, die soll auch zum jeweliigen aktuellen Stand angezeigt werden, so haben die Teams cash aber sehen auch ob es ggf. zu viel oder zu wenig ist bzw da noch was abgebuhct wird“.

- **Gilt nur mit Ligageld nach der Wertung** (`ligageld` = `laufend` oder `wertung`), in neuen Spielen ab Saison 1. Rückweg `OLY_TV_GELD_SPIELTAG=alt`, Notbremse `alt-sofort`.
- **Je Spieltag:** Anspruch nach der Tabelle von heute / Spieltage. Er steckt wie bisher in der Sponsor-Basis (`sponsorBasis`), die Buchungszeile weist ihn als `tvGeld` aus (kein zusätzliches Geld).
- **Letzter Spieltag:** eine Buchung `tvKorrektur` = Anspruch nach Endtabelle minus Summe der `tvGeld` (plus oder minus, Summe der Liga gleich null bis auf Rundung). Damit ist jeder Coin genau einmal gebucht, auch beim Klub ohne Sponsorvertrag. Die Saisonabrechnung zieht Basis **und** Korrektur ab.
- **Danach eingefroren:** `ligageldLaufendJahr` liefert nach der Korrektur die gebuchte Summe (Auf- und Abstieg am Saisonende ändern sie nicht mehr).
- **Anzeige „Korrektur, Stand heute“:** Anspruch nach heutiger Tabelle × gebuchte Spieltage / Spieltage minus bisher gezahlt (`tvKorrekturStand`, `lib/sponsors/tv-geld.ts`). Sichtbar im Reiter „TV-Gelder“ der Sponsor-Seite, im GuV-Hover, auf der Finanzseite und im Kontoauszug. Der Kassensturz (Vorstand) rechnet die offene Korrektur mit.
- **Reiter „TV-Gelder“** (`lib/sponsors/tv-gelder-seite.ts`, `app/foundation/sponsors-v2/TvGelderAnsicht.tsx`): Weltwirtschaft, Topf der Liga, „Dein TV-Geld“, Platz für Platz, „So wird verteilt“; erscheint nur mit Ligageld nach der Wertung.
- **Ausland:** kein Spieltagsfluss, das Ligageld wird dort einmal je Saison zum Saisonabschluss gerechnet (`schatten-spielstand.ts`), eine Korrektur gibt es dort nicht.
- Wächter: `tests/tv-geld-spieltag-stempel.test.ts`, `tests/tv-geld-spieltag-buchung.test.ts`.

## Prüfen

`tests/ligageld-stempel.test.ts`, `tests/ligageld-modell.test.ts`, `tests/ligageld-wertung.test.ts` (Rechnung, Auf-/Absteiger, Ausland), `tests/ligageld-preisgeld-ohne-vertrag.test.ts`, `tests/tv-geld-posten.test.ts`, `tests/tv-geld-anzeige.test.ts`, `tests/apron-regel-stempel.test.ts`, `tests/apron-scharf-stempel.test.ts`; Messung am Spiel erst nach Chris' Ja (`scripts/wirtschafts-benchmark/lauf.ts`).
