# Sponsoren mit Sternen: Bau (07.12.)

Freigabe Chris, 07.12., wörtlich: „sponsorkonzept bitte bauen“. Konzept `docs/design/sponsoren-sterne-konzept-07-12.md`, Mockup
`public/mockups/sponsoren-sterne-07-12.html`. Chris hat die 15 offenen Fragen nicht einzeln beantwortet: **es gelten die Empfehlungen des Konzepts**
(Abschnitt 9), Tabelle unten. Regeltext: `docs/regeln/wirtschaft.md`, Abschnitt „Sponsoren mit Sternen“.

## 1. Entscheidungen (Empfehlungen des Konzepts, so gebaut)

| Nr. | Frage | gebaut |
|---|---|---|
| 1 | Sterne trotz „keine Seltenheitsstufen“ | ja, als feste Markeneigenschaft (Tabelle, kein Wurf), verdient über den Ruf; ersetzen Passung und Marktgrößen-Term |
| 2 | Marketing darf auf den Sponsor wirken | ja, offen über den Ruf (Werbewert 25 %) und als Zieltyp „Aushängeschild“; Marketing-Kasse unberührt |
| 3 | Spanne der Sterne | ±6 % am Grundbetrag (−6 / −3 / 0 / +3 / +6) |
| 4 | Fest wirklich fest | 0,98 × G ohne Rangwirkung |
| 5 | Prämien-Marken, Rest in den Übertrag | ja, Übertrag-Deckel 4 % (statt 3 %) unter „sterne“ |
| 6 | Wagniszuschlag 0,98 / 1,00 / 1,02 | ja, topfneutral normiert je Liga |
| 7 | Ziel als reiner Bonus | ja, Bonus = Höchstbetrag × Erfüllung, Plan 50 % vorab aus dem Topf (`zielReserve`) |
| 8 | Hausfarbe = erster Farb-Partner | ja, die zweite Farbe ist frei |
| 9 | Farb-Stärke 100 % Philosophie ohne Kader, danach 40 / 60 | ja (Kader zählt ab 6 Spielern im Kader) |
| 10 | Vorstand plant nur mit der Garantie | ja: Vorstands-Freigabe, Kreditprüfung und KI-Kaufplanung lesen `topfPlanungSponsor` = Garantie + Treue |
| 11 | Ruf-Gewichte | so: S1 70/30, ab S2 30/25/20/15/10; Finanzwert nur als Blick einzelner Marken |
| 12 | Saison 1: Zielrang und Marken am Stichtag | ja: vor dem Stichtag vorläufig (Vorab-Zusage × Sternfaktor), der Stichtag friert Zielrang, Marken und Ziel-Latte ein |
| 13 | Abschlag je Spieltag nur die Garantie | ja; Platzgeld, Prämien, Ziel und Farben am Saisonende |
| 14 | Solidität und Frische neu messen | Solidität = Ergebnis der Spieltage gegen die Hochrechnung; Frische nicht gebaut (siehe 8., Folgeauftrag) |
| 15 | Weltmarken ohne Treuebonus, 2 bis 3 Saisons | ja, wie im Konzept |

## 2. Was gebaut ist

| Teil | Ort |
|---|---|
| Marken-Katalog (200 Dachmarken: Sterne 50/50/50/30/20, je Farbe 50, Blick) | `lib/sponsors/sponsor-marken-sterne.ts`, erzeugt von `scripts/erzeuge-sponsor-sterne-tabellen.ts` |
| Feste Rangverteilung P(Endrang ≤ k \| Erwartungsrang) für 16 Teams, ab S2 Rückfall 0,7, S1 0,45 | `lib/sponsors/sponsor-rang-verteilung.ts` (gleiches Modell wie `scripts/sponsor-vertragsarten-tabelle.mjs`, 200.000 Läufe) |
| Reine Rechenschicht: Sterne, Ruf, Stufen, Konditionen Fest/Leistung/Prämie, Marken, Ziel-Bonus, Farb-Stärke, KI-Bewertung | `lib/sponsors/sponsor-sterne-modell.ts` |
| Eingaben: Ruf (S1 Philosophie nach GM, ab S2 Erfolg/Werbewert/Beliebtheit/Ruhm/Verlässlichkeit), Farb-Stärke je Liga, Risiko | `lib/sponsors/sponsor-sterne-eingaben.ts` |
| Drei Angebote je Team (sicher / eigen / oben), KI-Wahl | `lib/sponsors/sponsor-sterne-angebote.ts` |
| Ziele als Aufgabe mit Messgröße | `lib/sponsors/sponsor-sterne-ziele.ts` |
| Verlauf des Ziels je Spieltag (Stempel `zielVerlauf`) | `lib/sponsors/sponsor-sterne-verlauf.ts`, Aufruf in `lib/season/matchday-progress-service.ts` |
| View-Modell der Seite, Kurzstand für Postfach (gezeigt = gebucht) | `lib/sponsors/sponsor-sterne-uebersicht.ts` |
| Topf: Sternfaktor statt Passung, ohne Marktgröße, Wagnis-Normierung, Ziel-Reserve | `berechneTopf` (`sponsor-topf-modell.ts`), Eingaben `sponsor-topf-eingaben.ts` |
| Buchung: je Spieltag nur die Garantie; Saisonende Garantie-Rest, Platzgeld/Prämien-Marken, Farbe, Ziel | `sponsor-topf-buchung.ts` (`sterneVariabel`, `sterneZielStand`, `topfSaisonendeZeilen`) |
| Vorstand/Kredit/KI-Planung mit der Garantie | `sponsor-topf-planung.ts` |
| Termine je Marke (0 bis 2) | `sponsor-topf-termine.ts` |
| Seite (drei Ansichten nach Mockup) | `app/foundation/sponsors-v2/SponsorenSterne.tsx`, `sponsoren-sterne.css`; Weiche in `FoundationSponsorsPanel.tsx` |
| Postfach: Sponsorziel bei 50 %, erfüllt, in Gefahr; Auto-Unterschrift-Text | `lib/foundation/game-inbox-service.ts` |
| Mess-Sonde und Auswertung | `scripts/miss-teamfinanzen-saison.ts` (schreibt Ruf, Verträge, Ziele), `scripts/auswerte-sponsor-sterne.ts` |
| Vorschau auf einer Kopie (Sichtprüfung) | `scripts/sponsor-sterne-vorschau-kopie.ts`, Aufnahmen `scripts/aufnahme-sponsoren-sterne.mjs` |

## 3. Regel-Stempel

- Version `"sterne"` im bestehenden Stempel `seasonState.sponsorRegel` (Konzept Abschnitt 8); Abfrage nur über `sponsorRegelFuer` /
  `sponsorSterneAktiv` (`lib/resolve/sponsor-regel.ts`). Jede Topf-Rechnung gilt weiter (`sponsorTopfAktiv` und `sponsorLeistungAktiv` sind auch
  unter „sterne“ wahr), deshalb kein zweiter Stempel und kein Generator-Resolver: die Regel hat eine eigene Notbremse und hängt an der Saison
  (wie die Topf-Regel), nicht am Spieltag (`docs/regeln/regel-stempel-vorlage.md`: Regeln mit eigener Notbremse bleiben beim eigenen Resolver).
- Neues Spiel ab Saison 1; laufender Spielstand ab dem nächsten Saisonwechsel (die Lade-Migration und `stempleSponsorRegelNachLaden` ändern einen
  gestempelten Saisonstand nie). Chris' Spiel (Saison 1, vor Spieltag 1, Verträge unter „topf“ unterschrieben) bekommt die Sterne zu Saison 2;
  Mehrjahresverträge aus Saison 1 (D-P: Thürsen Stahl, 2 Saisons) rechnen bis zu ihrem Ende nach „topf“, neue Angebote mit Sternen kommen, wenn
  sie auslaufen.
- Schalter `OLY_SPONSOR_STERNE` (nur Server: `deploy/hetzner/docker-compose.yml`, `.env.example`): leer = „sterne“; `alt` / `aus` / `topf` =
  Rückweg (neue Saisons „topf“, eine laufende Sterne-Saison rechnet zu Ende); `aus-sofort` = Notbremse: `spiegleSponsorNotbremse` setzt
  `notbremse` im Stempel, danach zahlt nur noch die Garantie (Platzgeld, Prämien-Marken, Farb-Partner, Ziel-Bonus 0). `OLY_SPONSOR_REGEL=aus`
  schaltet weiterhin alles auf „alt“.
- Der Ruf wird vor den Angeboten eingefroren (`stempleRuf` in `ensureSeasonSponsorOffers`, `regenerateSponsorOffersForSeason`,
  `stempleVorlaeufig`); die Verlässlichkeit der Vorsaison (zugesagte Termine) schreibt `sponsorRegelFuerNeueSaison` aus dem alten Stempel mit.

## 4. Liga-Faktor für alle Einnahmen (Chris, 07.12., nur neue Spiele)

Während des Baus entschied Chris zur Liga-GuV (am live-save lagen 31 von 32 Teams im Plus, Mittel +25,4 C bei Faktor 0,99; Ursache war der
Kader-Ersatz von 17 % des Kaderwerts in Saison 1 = 47,6 C je Team): „Kader Ersatz aufheben! …“ und präzisiert „du kannst marketing/arena ein wenig
anders schwanken lassen als sponsoren … Medaillen geben immer den gleichen wert und sind konstant!“ (wörtlich in `docs/regeln/wirtschaft.md`).

- Stempel `sponsorRegel.einnahmenFaktor = "alle"` und `einnahmenElastizitaet` (Arena 0,6, Marketing 0,8), `kaderErsatz: 0`; nur beim Anlegen eines
  neuen Spiels gesetzt und über den Saisonwechsel weitergetragen. Abfrage `einnahmenFaktorFuer(gameState, "sponsor" | "arena" | "marketing")`.
  Rückweg `OLY_LIGA_FAKTOR=alt` (compose, `.env.example`).
- Topf `= F × Σ (Kosten − übrige Plan-Einnahmen)` ohne Bremse und ohne Liga-Wert-Korrektur. Tickets und Marketing stehen im Topf ohne Faktor (sie
  tragen ihren eigenen), sonst zählte er doppelt. Vorab-Zusage vor dem Draft mit dem Richtwert 76 C Kosten je Team (`richtwertKostenLigaFaktor`).
- Saison 1 bekommt eine eigene Steigung je Erwartungsrang (`steigungLigaFaktorSaison1` 2,5 / 2,3): gemessen verloren ohne sie die Starken in S1
  1,36 C je Platz (Schere −10,5 C).
- Eingebaut in: `lib/arena/arena-modell.ts` (`faktor` der Tageskasse), `arena-stand.ts` (Buchung, Dauerkarten), `arena-guv.ts` (Erwartung),
  `lib/marketing/marketing-team.ts` (`ansKasse`), Medaillen bewusst nicht. Info-Text am Liga-Topf der Sponsorenseite.

## 5. Messung

`scripts/miss-teamfinanzen-saison.ts`, 32 KI-Teams von Anfang an, Battle 2×16, Arena quick-sim, Faktor-Muster fest; Läufe nacheinander mit `nice`
(Speicherregel 07.12.). Auswertung `scripts/zerlege-liga-guv.ts --lauf`, `scripts/auswerte-sponsor-sterne.ts`, `scripts/auswerte-sponsor-topf.ts`.
GuV p.a. ist dieselbe Rechnung wie die Spalte der Liga-Finanzseite (`resolveSeasonGuvByTeam`).

### 5.1 GuV der Liga (C je Team und Saison, ohne Transfers)

Nachmessung 12.12. nach dem Merge von `origin/main`: ein Saatstamm, **eine Saison (S1)**, 32 KI-Teams von Anfang an, Faktor fest über `OLY_LONG_RUN_SALARY_FACTOR_PATTERN`
(1,0 bzw. 0,8), Läufe nacheinander unter dem Schwer-Lock (`zerlege-liga-guv.ts --lauf`). Je Team und Saison in C, Mittel über 32 Teams:

| Posten | Faktor 1,0 | Faktor 0,8 | Änderung |
|---|---:|---:|---:|
| **GuV (Mittel)** | **−0,3** | **−13,3** | |
| GuV Median / Spanne | 1,8 / −21,0 bis +19,1 | −14,8 / −36,8 bis +18,2 | |
| Sponsor | 52,3 | 41,0 | −21,6 % (Faktor voll, Soll −20 %) |
| Marketing | 6,5 | 5,3 | −18 % (Elastizität 0,8: Soll −16 %) |
| Tickets (Arena) | 8,5 | 7,2 | −15 % (Elastizität 0,6: Soll −12 %) |
| Medaillen | 1,0 | 1,0 | 0 % (konstant, wie verlangt) |
| Vorstandsziele | 6,0 | 6,3 | |
| Gehälter / Gebäude-Unterhalt | −74,4 / −0,5 | −74,1 / −0,4 | gleich (Kader nach Draft) |
| Kader-Ersatz je Team | 0,0 | 0,0 | entfallen |

**Bei Faktor 1,0 liegt die Liga-GuV bei −0,3 C je Team (Ziel ≈ 0 erreicht)**; vorher (Kader-Ersatz, Faktor 0,99) +25,4 C. Bei Faktor 0,8 verliert das Durchschnittsteam 13,3 C je
Saison: die Zurückhaltung ist deutlich spürbar, ohne dass die Liga abstürzt (Arena und Marketing dämpfen, Medaillen stehen). Abweichungen der Arena (−15 statt −12 %) und des Marketings
(−18 statt −16 %) liegen leicht über der reinen Elastizität, weil die Posten auch von Kader und Rang abhängen; nicht nachkalibriert. Nur Saison 1 und ein Stamm: Saison 2 und 3 stehen aus
den Messreihen LF-S1/LF-S2/LF-08 vom 07.12. (Tabelle unten, 5.2); eine erneute Mehrsaisonmessung ist Sache der Gesamtabnahme.

### 5.2 Sterne

| Messgröße | Saat 1 S1 / S2 / S3 |
|---|---|
| Ruf-Stufen 5/4/3/2/1 | 4 / 6 / 12 / 6 / 4 in jeder Saison (wie geplant) |
| Sterne der Verträge 5/4/3/2/1 | 9/12/6/5/0 · 10/14/5/3/0 · 11/10/9/2/0 |
| Angebotsstufe der KI | oben 25 / 24 / 22, eigen 7 / 8 / 10, sicher 0 |
| Vertragsarten Fest / Leistung / Prämie | 2/17/13 · 2/15/15 · 2/16/14 |
| Σ Erwartungen + Treue + Ziel-Reserve + Farb-Töpfe gegen Topf | −1,1 / 0,0 / 0,0 C |
| gebucht gegen Topf (in den Übertrag, Deckel 4 %) | +1,5 / +2,3 / −1,0 % |
| Endrang gegen Erwartungsrang, Steigung | 0,55 / 0,54 / 0,40 (Tabelle: 0,45 in S1, 0,70 ab S2) |
| Ziel Farb-Platz, mittlere Erfüllung | 63 / 64 / 34 % |
| Ziel Saisonergebnis | 59 / 59 / 63 % |
| Ziel Aushängeschild (PP-Platz) | 34 / 15 / 11 % mit Latte 0,6 / 1,4; nachgestellt auf 0,8 / 1,8 (+2): auf denselben Daten 44 / 30 / 23 % |
| Ziel Entwicklung | 22 / 50 / 73 % (Latte 85 % / 45 % des Kaders) |
| Schere reich gegen arm (Budget-Viertel, bei Erwartung) | −10,5 / +4,2 / +1,5 C vor der S1-Steigung, siehe 5.1 |

Vertragsarten aus echten Endrängen (Saat 1, alle Saisons, ohne Ziel, Farbe, Treue, Termine; „heute“ = Topf-Formel 3 / 2,5 C je Platz × Hebel):

| Art | Teams | heute Mittel | neu Mittel | heute min / max | neu min / max |
|---|---:|---:|---:|---:|---:|
| Fest | 6 | 36,4 | 32,6 | 32,6 / 40,2 | 25,8 / 38,8 |
| Leistung | 48 | 42,3 | 41,0 | 13,0 / 64,2 | 27,0 / 55,7 |
| Prämie | 42 | 40,0 | 45,2 | −5,8 / 71,4 | 30,2 / 80,7 |

Die Prämie fällt neu nie unter die Garantie (heute bis −5,8 C), hat oben mehr Chance (80,7 gegen 71,4), Fest ist der feste Betrag.

Fingerabdruck der Wertung: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` → gleich Soll (GESAMT f9631712c6ab).

## 5.3 Sichtprüfung und Mockup-Abgleich

Aufnahmen am echten Spielstand (Abbild `live-save`, Spiel CF1, Team D-P Death Peaches, Saison 1, Spieltag 6), 1920×1080 und 2560×1440, Ordner
`docs/design/sponsoren-sterne-bau-07-12/` (`neu-angebote|vertrag|saison-<breite>.png`, `neu-liga-topf-hover-1920.png`, `neu-finanzen-1920.png`). Chris' Spielstand läuft unter „topf“, die
Sterne-Regel wurde dafür auf einer **Kopie** vorgezogen (`scripts/sponsor-sterne-vorschau-kopie.ts`, Stichtag + Unterschrift); der echte Stand bleibt unberührt. Aufnahmeskript meldet auf
allen sechs Bildern: kein Seitenscroll, kein Innenscroll, kein abgeschnittener Text.

- **Drin:** drei Ansichten nach Mockup (Angebote / Vertrag im Detail / Ziele und Prämien), Sponsor-Ruf mit Sternen und Kopfzeile, Farb-Partner, Prämien-Marken, Hochrechnung, Tabelle um das Team, Vergleichsbalken, drei Stellen „dieselbe Rechnung“.
- **Angepasst:** Liga-Faktor-Info steht als Hinweis (Tooltip) am Kennzahlfeld „Liga-Topf“; sie erscheint nur in Spielen mit dem Stempel `einnahmenFaktor` (neue Spiele). Chris' Spielstand zeigt daher den Kurztext ohne Faktor (Aufnahme `neu-liga-topf-hover-1920.png`).
- **Fehlt / offen:** (1) Im Sponsorziel-Kasten der Ansicht „Ziele und Prämien“ ist der Verlauf je Spieltag auf der Kopie leer (kein `zielVerlauf`, weil die Kopie nicht gespielt wurde) und die Beschriftung „Ziel Platz 2“ überlappt über dem Balken („Platz 2Platz“, 2560er Bild). (2) Die Finanz-Seite hat keine eigene Liga-Faktor-Anzeige; die Faktor-Info lebt nur an der Sponsorenseite. Beides Folgeauftrag, nicht in diesem Bau.

## 6. Tests und Prüfungen

- Gezielte Tests grün (12.12., nach dem Merge): `tests/sponsor-sterne.test.ts`, `sponsor-topf-modell`, `sponsor-topf-regel`, `sponsor-topf-review`, `sponsor-ziel-klartext`, `sponsor-zielachse-im-board`, `marketing-bau`, `claude-md-groesse` (8 Dateien, 147 Tests).
- Fingerabdruck der Wertung am 07.12. gleich Soll (siehe 5.2); der Merge ändert die Wertung der Sponsoren nicht, ein neuer Lauf steht für den PM aus.
- Stempel-Muster: Regel in `seasonState.sponsorRegel` (`einnahmenFaktor`, `einnahmenElastizitaet`, `kaderErsatz`), Abfrage nur `einnahmenFaktorFuer`/`einnahmenFaktorAktiv`; `OLY_LIGA_FAKTOR` wird nur beim Stempeln eines neuen Spiels/einer neuen Saison gelesen, nie im Rechenweg. Rückweg `alt`/`aus`, nur Server (compose, `.env.example`). Eine eigene Notbremse `aus-sofort` gibt es nicht: der Faktor gilt nur in neuen Spielen und trifft die Einnahmen, `OLY_SPONSOR_REGEL=aus-sofort` und `OLY_SPONSOR_STERNE=aus-sofort` bleiben die Notbremsen.

## 7. Abweichungen vom Konzept

- Der Liga-Faktor ersetzt die Bremse ±15 %, den Übertrag-Anker und die Liga-Wert-Korrektur des Topfs (Chris 07.12.); „Kader-Ersatz“ entfällt, die Abnahme „±3 % Liga-Wert“ der 24.11.-Regel gilt für neue Spiele nicht mehr, an ihre Stelle tritt „GuV ≈ 0 bei Faktor 1“.
- Frische der Marke ist nicht gebaut (Konzept Frage 14).
- Aushängeschild-Latte nach Messung gelockert (voll bei 80 % des erwarteten Platzes, nichts ab dem 1,8-fachen +2) statt 0,6 / 1,4 des Konzepts.

## 8. Folgeaufträge

- Verlauf-Diagramm und überlappende Ziel-Beschriftung der Ansicht „Ziele und Prämien“ prüfen (Abschnitt 5, Sichtprüfung).
- Mehrsaison-Nachmessung des Liga-Faktors (S2, S3, zwei Saatstämme) in der Gesamtabnahme, auch Faktor 1,2.
- Liga-Faktor-Anzeige auf der Finanz-Seite (Arena und Marketing getrennt ausweisen).
- Frische der Marke.
