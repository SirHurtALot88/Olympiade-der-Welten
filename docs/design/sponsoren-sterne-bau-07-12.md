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

## 4. Messung

MESSUNG_PLATZHALTER

## 5. Sichtprüfung und Mockup-Abgleich

SICHT_PLATZHALTER

## 6. Tests und Prüfungen

PRUEF_PLATZHALTER

## 7. Abweichungen vom Konzept

ABWEICH_PLATZHALTER

## 8. Folgeaufträge

FOLGE_PLATZHALTER
