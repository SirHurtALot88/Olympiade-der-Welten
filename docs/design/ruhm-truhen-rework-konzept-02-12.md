# Ruhm und Truhen: Rework-Konzept (02.12.)

Anlass: Chris, 02.12. („belohnt nur starke Teams, Death Peaches hat 18 Ruhm, Crafting wird nie benutzt“). Dieses Papier ist die Entscheidungsvorlage; Mockup und Bau folgen erst nach Chris' „bau das“. Nichts am Spiel wurde geändert.

**Empfehlung in einem Satz:** Ruhm bekommt einen festen Grundertrag je Spieltag (3), die Duellpunkte bleiben (1 je Punkt), dazu +1 für einen geschlagenen Favoriten; Truhen-Gutscheine gibt es je Liga für Platzierung **und** für Leistung über dem Erwartungsrang, für Saison-Awards, als Sachleistung beim Sponsorentermin und gedeckelt für Geld; Teile bekommen endlich einen Zweck (Truhe aufwerten). Preise 10/20/45 bleiben.

## 1. Ist-Stand im Code

| Thema | Wie es heute ist | Fundstelle |
|---|---|---|
| Ruhm | 1 je Duellpunkt (`teamPoints`: Sieg 2, Remis 1; Pod 2/1/0/0), einmal je Wertungsseite | `lib/ausruestung/ausruestung-ruhm.ts` `bucheRuhmFuerSpieltag` |
| Holz-Gutschein | „erster Disziplinsieg“, geprüft wird aber `rank === 1` | ebenda |
| Gold-Gutschein | Platz 1 bis 3 zur Halbzeit und am Ende, über `raengeNachPunkten(punkteJeTeam)` | `buchePlatzierungsGold` |
| Truhen | Holz 10, Eisen 20, Gold 45 Ruhm; Gold für Ruhm höchstens alle 5 Spieltage; drei Funde, einer wird gewählt, zwei zerfallen zu Teilen | `ausruestung-truhen.ts`, `ausruestung-katalog.ts` |
| Lager | 16 Plätze, Material als Stapel bis 10, Zerlegen 1/2/4/8 Teile | `ausruestung-lager.ts` |
| Familien | 8 Familien, je 2 bevorzugte Attribute, Affixe gewürfelt (normal, zweischneidig, eingeschränkt, Pflege) | `ausruestung-katalog.ts`, `ausruestung-wuerfel.ts` |
| KI | Gutscheine, dann die teuerste bezahlbare Truhe, höchstens 3 je Runde, Lager bei 12 halten | `ausruestung-ki.ts` |
| Stempel | `seasonState.ausruestungRegel` (Wechselliste je Spieltag: `besitz`, `wirkung`, `schmiede`, `effekte`), Schalter `OLY_AUSRUESTUNG` | `ausruestung-regel.ts` |
| Buchung | nach dem Spieltag, hinter den Siegprämien | `ausruestung-spieltag.ts`, Aufruf in `lib/resolve/legacy-matchday-result-apply-service.ts` |

Vier Befunde, die über „zu wenig Ruhm“ hinausgehen:

1. **Es gibt kein Crafting und kein Ausrüsten.** Gebaut ist nur Phase 1a (Besitz). `wirkung` ist immer `"keine"`, Gegenstände wirken nirgends auf die Wertung, es gibt keine Schmiede und keinen Platz am Spieler. „Teile“ aus dem Zerlegen sind ein Zähler ohne Verwendung. Dass niemand craftet, liegt also nicht am Ruhm, sondern daran, dass der Weg fehlt.
2. **Der Holz-Gutschein hängt am falschen Rang.** `rank` ist der Rang in der Liga-Tageswertung der Disziplin (1 bis 16), nicht der Duellsieg. Death Peaches hat neunmal +2 Ruhm für Siege im Verlauf, aber nur einen Holz-Gutschein. Ligaweit entstehen so höchstens 4 Holz-Gutscheine je Spieltag (80 je Saison), der Text der Seite verspricht etwas anderes.
3. **Das Platzierungs-Gold mischt beide Ligen.** Gewertet werden die besten drei von 32 nach Punktsumme, nicht je Liga: 6 Goldtruhen je Saison für die ganze Welt.
4. **Die KI kann Eisen und Gold für Ruhm nie erreichen.** Sie öffnet, was gerade geht; mit höchstens 4 Ruhm je Spieltag ist bei 10 immer die Holztruhe dran. Im Abbild: 0 Eisentruhen, 0 Gold für Ruhm.

Dazu, nur in Phase 1a: Truhen droppen nichts Episches, also sind **zwei Holztruhen besser als eine Eisentruhe** (Chance auf mindestens ein seltenes Teil: Holz 39 %, Eisen 80 %, Gold 98 %; je 20 Ruhm also 0,77 gegen 0,80 seltene Teile, aber zwei Funde statt einem). Eisen und Gold lohnen erst, wenn Episches fällt.

## 2. Messung am Abbild

Abbild `origin/live-save` vom 02.12. 08:20, Spielstand „19.11.2026, 19:51“ (Saison 2, ein Spieltag gebucht), nur gelesen. Die Ausrüstung läuft dort seit Spieltag 12 der Saison 1: **10 gewertete Spieltage**.

**Summe Liga (32 Teams, 10 Spieltage):** 608 Ruhm verdient (1,9 je Team und Spieltag), 90 Kisten geöffnet, 64 Ausrüstungsteile im Lager (33 Standard, 31 Selten, 60 aus Holz, 4 aus Gold, 0 aus Eisen), 54 Material, 199 Teile ohne Verwendung, 0 benutzt, 0 gecraftet.

| Gruppe | Ruhm in 10 Spieltagen | Kisten | Ausrüstung im Lager |
|---|---:|---:|---:|
| Liga 1, Rang 1–4 | 23,3 | 3,8 | 2,5 |
| Liga 1, Rang 5–8 | 19,3 | 3,0 | 1,8 |
| Liga 1, Rang 9–12 | 18,8 | 3,0 | 2,3 |
| Liga 1, Rang 13–16 | 16,3 | 2,0 | 1,3 |
| Liga 2, Rang 1–4 | 19,8 | 2,5 | 1,8 |
| Liga 2, Rang 5–8 | 19,8 | 3,3 | 3,3 |
| Liga 2, Rang 9–12 | 19,3 | 2,8 | 2,0 |
| Liga 2, Rang 13–16 | 15,8 | 2,3 | 1,3 |

Einzelwerte: Kisten 0 bis 7 (Median 3); Golden Gladiators (Liga 1, Rang 1) 7 Kisten, Black Panthers (Rang 16) 1, The Chantry und Zero Heroes 1, **Death Peaches 0** (18 Ruhm, ein Holz-Gutschein, beides nicht eingelöst; möglich wären zwei Holztruhen gewesen).

**Ganze Saison 1 nachgerechnet** (alle 1 280 Ergebniszeilen, heutige Regeln; „Gegenwert“ = Ruhm + 10 je Holz + 45 je Gold):

| | Ruhm je Saison | Gegenwert je Saison |
|---|---:|---:|
| Liga gesamt | 1 216 | 2 286 |
| kleinster / Median / größter Wert | 26 / 40 / 49 | 26 / 67 / 163 |
| Verhältnis größter zu kleinster | 1,9 | **6,3** |

**Lesart:** Das Gefälle beim Ruhm selbst ist mäßig (1,9). Das eigentliche Problem ist zweierlei. Erstens das **Niveau**: 2 Ruhm je Spieltag heißen eine Holztruhe alle fünf Spieltage, eine Eisentruhe alle zehn, Gold nach 23 Spieltagen, also nie. Zweitens die **Gutscheine**, die allein an Spitzenplätzen hängen und das Gefälle von 1,9 auf 6,3 treiben. Death Peaches ist dabei kein schwaches Team (Liga 2, Rang 3): es trifft alle.

## 3. Das Modell: „Ruhm-Regel 2“

### 3.1 Kern (Baustein A)

| Quelle | Regel | Liga je Saison |
|---|---|---:|
| **Antritt** | +3 Ruhm je gewertetem Spieltag für jedes Team | 1 920 (fest) |
| **Duellpunkte** | 1 Ruhm je Punkt, unverändert | etwa 1 220 (durch das Format fest) |
| **Favorit geschlagen** | +1 Ruhm, wenn das Team einen Gegner schlägt (Duell: Sieg; Pod: bessere Platzierung), dessen eingefrorener Erwartungsrang mindestens 4 Plätze besser ist; höchstens einmal je Disziplin | etwa 220 (gemessen an Saison 1) |
| **Tagesbester** | Holz-Gutschein für den Liga-Tagesbesten einer Disziplin (wie heute gebucht, aber ehrlich benannt), höchstens einer je Team und Spieltag | 80 Holz |
| **Halbserie und Saisonende, je Liga** | Platz 1 Gold, Platz 2 und 3 Eisen; dazu die drei **Überflieger** (größtes Plus gegenüber dem Erwartungsrang, ohne Platz 1–3) je eine Eisentruhe | 4 Gold, bis 20 Eisen |
| **Truhe aufwerten** (erste Verwendung der Teile) | beim Öffnen 8 Teile zuzahlen: Holz wird Eisen; 16 Teile: Eisen wird Gold (zählt gegen den Gold-Abstand von 5 Spieltagen) | Senke für etwa 30 Teile je Team und Saison |

Preise bleiben **Holz 10, Eisen 20, Gold 45**. Der Erwartungsrang ist derselbe eingefrorene Anker wie bei Sponsor und Vorstand (`berechneErwartungsraenge`, `lib/sponsors/sponsor-topf-eingaben.ts`), keine zweite Rechnung.

**Kein Mitleidszähler, kein eigener Underdog-Bonus, keine Saison-Aufgaben.** Der Antritt garantiert schon jedem Team eine Holztruhe spätestens alle vier Spieltage, auch mit null Punkten; der Favoriten-Ruhm und die Überflieger-Truhen sind der Underdog-Bonus. Mehr Wege würden nur die Summe unübersichtlich machen.

### 3.2 Die drei Wege von Chris (Baustein B, je einzeln abschaltbar)

| Weg | Regel | Deckel |
|---|---|---|
| **Awards** | Jeder der 12 Saison-Awards (`seasonAwards`: Player of the Season, MVP, All-Stars, Most Improved, Training, Best Transfer …) bringt dem Team des Gewinners eine Eisentruhe für die neue Saison | höchstens eine je Team und Saison (in Saison 1 gewann ein Spieler drei Awards) |
| **Sponsor** | Der Sponsorentermin (`lib/sponsors/sponsor-topf-termine.ts`, zwei je Saison und Team) bekommt eine dritte Antwort: **Sachleistung, eine Eisentruhe statt 1,5 C**, gleiche Formkosten | 2 je Team und Saison, für alle Teams gleich; der Sponsor-Topf bleibt unberührt (der Planwert ist schon eingerechnet) |
| **Kauf** | Eine Eisentruhe für **3 C** aus dem Investitionstopf, harte Vorstands-Freigabe (dieselbe Prüfung wie Gebäude, in der Sparauflage gesperrt) | **eine je Halbserie**, keine Goldtruhe für Geld |

Ein Sachsponsor als vierte **Vertragsart** wird nicht empfohlen: er griffe in die Topf-Abnahme (Liga-Wert ±3 %) ein. Der Termin leistet dasselbe mit einem Zehntel des Aufwands.

Geld wird damit höchstens zu **4 Eisentruhen je Saison** (2 Termin für entgangene 3 C, 2 Kauf für 6 C), das sind 80 Ruhm Gegenwert bei einem Median von rund 140. Nur die zwei gekauften trennen Reich von Arm.

### 3.3 Durchgerechnet (Saison 1 des Abbilds, 20 Spieltage)

| Teamtyp (Mittel je Gruppe, beide Ligen) | Ruhm je Spieltag heute | neu | Ruhm je Saison heute | neu | Gegenwert heute | neu (nur Kern) |
|---|---:|---:|---:|---:|---:|---:|
| stark (Rang 1–4) | 2,3 | 5,5 | 46 | 109 | 97 | 169 |
| mittel (Rang 5–12) | 1,9 | 5,4 | 38 | 107 | 66 | 150 |
| schwach (Rang 13–16) | 1,5 | 4,8 | 30 | 96 | 56 | 123 |
| Liga gesamt | | | 1 216 | 3 357 | 2 286 | 4 737 |
| größter zu kleinster Wert | | | 1,9 | 1,3 | 6,3 | 2,6 |

Truhen je Team und Saison, grob: aus Ruhm 10 Holz oder 5 Eisen oder 2 Gold plus 1 Holz (echte Wahl zwischen Menge und Güte), dazu Gutscheine im Mittel 2,5 Holz, 0,6 Eisen, 0,1 Gold; mit Baustein B bis zu 3 Eisen aus Award und Termin und 2 gekaufte. Ein schwaches Team ohne jeden Gutschein kommt allein aus dem Kern auf **9 bis 10 Holztruhen** und rund 22 Teile, also zwei bis drei Aufwertungen. Bei 0,7 Ausrüstungsteilen je Kiste (gemessen) landen 8 bis 12 Teile je Saison im Lager: genau das Ziel aus dem Konzept vom 22.11. (§26).

**Drei Teams, vorher und nachher:**

| Team | Lage | 10 Spieltage real: Ruhm heute → neu | Saison 1: Ruhm heute → neu | Gutscheine heute → neu |
|---|---|---:|---:|---|
| **Death Peaches** | Liga 2, Rang 3, Erwartung 2 | 18 → 48 | 45 → 105 | 4 Holz, 1 Gold → 4 Holz, 2 Eisen |
| Golden Gladiators | Liga 1, Rang 1, Erwartung 4 | 25 → 55 | 48 → 108 | 7 Holz, 1 Gold → 7 Holz, 1 Eisen, 1 Gold |
| Black Panthers | Liga 1, Rang 16, Erwartung 11 | 14 → 49 | 26 → 95 | nichts → nichts (95 Ruhm reichen für 9 Holz oder 4 Eisen) |
| Vicious & Delicious | Liga 1, Rang 7, Erwartung 16 | 25 → 64 | 41 → 117 | 4 Holz → 4 Holz, 2 Eisen (Überflieger) |

Death Peaches hätte nach denselben zehn Spieltagen statt 18 Ruhm 48 gehabt: zwei Eisentruhen plus die Holztruhe aus dem Gutschein, oder eine Goldtruhe.

**Stärke bleibt belohnt:** der Erste hat rund doppelt so viel Gegenwert wie der Letzte (243 gegen 95), aber nicht mehr das Sechsfache. **Summe bewusst gesetzt:** der Ruhm steigt um den Faktor 2,8, weil das heutige Niveau unter dem Ziel von 8 bis 12 Teilen liegt (heute 4 je Saison); fest sind Antritt und Punkte, nach oben begrenzt sind Favoriten-Ruhm (höchstens 2 je Team und Spieltag) und alle Gutscheine.

## 4. Umsetzungsplan

**Vorweg:** Nach der Projektregel kommt zuerst ein Mockup der geänderten Ausrüstungsseite plus kurze Erklärung, dann Chris' Freigabe, dann der Bau.

| Schritt | Dateien und Funktionen | Aufwand |
|---|---|---|
| Stempel | neu `lib/resolve/ruhm-regel.ts` (Muster `sponsor-regel.ts`): `seasonState.ruhmRegel = { seasonId, version: "regel2" \| "alt", awards, sponsor, kauf }`, Abfrage nur über `ruhmRegelFuer(gameState)`; gesetzt beim Anlegen und in `preseason-workflow-service.ts` neben `ausruestungRegel` | S |
| Schalter | `OLY_RUHM_REGEL=aus` (neue Saisons wieder alt), `=aus-sofort` (Notbremse: sofort alte Quellen, Besitz bleibt); nur Server, `docker-compose.yml` und `.env.example` | S |
| Ruhm-Quellen | `ausruestung-ruhm.ts`: `bucheRuhmFuerSpieltag` um Antritt und Favorit erweitern (eine Zerlegung `ruhmZerlegungFuerTeam`, die Buchung **und** Anzeige lesen); `buchePlatzierungsGold` je Liga, mit Eisen und Überfliegern; Konstanten nach `ausruestung-katalog.ts` | M |
| Aufwerten | `ausruestung-truhen.ts`: `oeffneKiste(..., { aufwerten })`, `truhenStatus` meldet „aufwertbar“; Aktion `kiste_oeffnen` in `ausruestung-aktionen.ts` bekommt das Feld | S |
| Kauf | neue Aktion `truhe_kaufen` in `ausruestung-aktionen.ts`, Prüfung `pruefeGebaeudeGegenVorstandFreigabe` (`lib/finance/vorstand-budgetfreigabe.ts`), Zähler je Halbserie in `TeamAusruestung`, Finanzposten „Ausrüstung“; Route `app/api/ausruestung/route.ts` bleibt hinter `authorizeServerRoomWrite` | M |
| Sponsor | `sponsor-topf-termine.ts`: `entscheideTermin` mit Antwort `sachleistung`, bucht einen Eisen-Gutschein statt Kasse | S |
| Awards | beim Saisonwechsel (dort, wo `seasonAwards` in den Schnappschuss geht, `lib/season/season-snapshot-service.ts`): Gutscheine für die neue Saison, idempotent je Saison | S |
| Verlauf | Texte mit Spieltag-Nummer statt roher ID (offener Backlog-Punkt, gleiche Stelle) | S |

**KI (dieselben Funktionen wie der Mensch, `ausruestung-ki.ts`):** Gutscheine sofort öffnen. Für Ruhm keine Holztruhe mehr, sobald vier Ausrüstungsteile im Lager liegen; dann sparen auf Eisen (öffnen ab 20), Teams mit hoher Risikobereitschaft sparen auf Gold, wenn der Abstand es erlaubt. Aufwerten, sobald 8 Teile und ein Holz-Gutschein oder eine Holztruhe anstehen. Kauf nur, wenn der Finanzwert mindestens 6 ist, der freie Investitionsbetrag nach der Kaufplanung das Vierfache des Preises deckt und keine Sparauflage gilt. Sponsorentermin: Sachleistung, wenn die Kasse über der Rücklage liegt, sonst Geld. Delegation läuft über den vorhandenen Bereich `ausruestung`; „Mensch überschreibt, KI respektiert das“ bleibt.

**Anzeige** (`app/foundation/ausruestung/AusruestungModern.tsx`, `ausruestung-modern.css`; Stil nach `docs/design/oly-seiten-modern-17-11.md`, Tokens `--schrift-haus` und `--schrift-zahl`, keine neuen Bilder):
- **Ruhm-Bilanz** statt der Textzeile „So kommt Ruhm“: Tabelle des letzten Spieltags (Antritt, Punkte, Favorit, Summe), darunter die Saisonsumme und klein der Rang in der eigenen Liga. Gelesen aus derselben Zerlegung wie die Buchung.
- **Nächste Truhe:** Balken je Truhe („noch 2 Ruhm bis Eisen, in 1 Spieltag sicher“).
- **Truhen-Leiste:** Knöpfe „Aufwerten (8 Teile)“ und „Kaufen 3 C“ mit Sperrgrund vom Vorstand und Zähler „1 von 1 in dieser Halbserie“.
- **Truhen-Kalender:** was in dieser Saison noch kommt (Halbserie, Saisonende, Sponsorentermine, Awards), mit dem eigenen Stand („Überflieger: derzeit +3 Plätze, Rang 2 der Wertung“).

**Tests:** `tests/ausruestung-ruhm-regel2.test.ts` (Antritt auch bei null Punkten; Favorit nur bei Abstand 4 und nur einmal je Disziplin; Pod; Idempotenz bei `forceReplace`), Platzierung je Liga mit Überfliegern ohne Doppelvergabe, Aufwerten (Teile, Gold-Abstand), Kauf (Deckel, Sparauflage, zwei Manager getrennt, KI gleiche Sperre), Sponsor-Sachleistung, Awards einmal je Saison, Stempel (neues Spiel, Saisonwechsel, `aus`, `aus-sofort`), gezeigt = gebucht (Bilanz gleich Buchung). Fingerabdruck der Wertung muss unverändert bleiben.

**Messung, dass es wirkt:** neues Skript `scripts/miss-ruhm-truhen-saison.ts` auf einer Kopie des Abbilds bzw. einer Liga aus 32 KI-Teams, eine Saison alt gegen neu. Abnahme: (1) jedes Team mindestens 8 Truhen je Saison, (2) größter zu kleinster Gegenwert höchstens 3, (3) Rangkorrelation Gegenwert gegen Tabellenrang zwischen 0,3 und 0,7 (belohnt, dominiert nicht), (4) 8 bis 12 Ausrüstungsteile je Team am Saisonende, (5) Teile-Bestand wächst nicht mehr unbegrenzt, (6) gekaufte Truhen höchstens 2 je Team, kein Team in Sparauflage hat gekauft, (7) Liga-Wert der Sponsor-Abnahme weiter innerhalb ±3 %.

**Aufwand gesamt:** Kern (Baustein A) **M**, Baustein B **M**, Anzeige mit Mockup-Abgleich **M**; zusammen ein voller Tag mit zwei Bau-Agenten. Der Kern allein ist an einem halben Tag machbar und behebt das Hauptproblem.

## 5. Offene Fragen an Chris

1. **Ab wann im laufenden Spielstand?** Nach Regel erst zum Saisonwechsel, das wären für Death Peaches noch 19 Spieltage mit der alten Regel. *Empfehlung:* Ausnahme wie bei der PP-Skala C2: höchstens drei gebuchte Spieltage in der Saison, dann ab dem nächsten Spieltag. Ruhm berührt die Wertung nicht.
2. **Kauf für Geld wirklich?** Das Konzept vom 22.11. sagte „Kisten nie für Geld“. *Empfehlung:* ja, aber nur Eisen, eine je Halbserie, 3 C, hinter der Vorstands-Freigabe; die Sponsor-Sachleistung zuerst, der Direktkauf lässt sich über den Stempel getrennt abschalten.
3. **Episches schon jetzt in die Truhen?** Solange nur Standard und Selten fallen, sind Eisen und Gold je Ruhm schlechter als Holz. *Empfehlung:* Episch mit dieser Regel freigeben (Eisen 12 %, Gold 28 % je Fund), Legendär bleibt an den Effekten hängen. Ohne Wirkung auf die Wertung ist das gefahrlos.
4. **Reihenfolge danach:** Gegenstände wirken heute nicht und lassen sich nicht anlegen. *Empfehlung:* direkt nach diesem Rework Phase 2 (Ausrüsten und Wirkung auf die Attribute), erst dann die Schmiede; sonst sammelt man weiter für die Vitrine.
5. **Höhe des Antritts:** 3 Ruhm je Spieltag (eine Holztruhe alle zwei bis drei Spieltage, mit Punkten). *Empfehlung:* 3; die Alternative 2 hielte die Summe kleiner (rund 85 statt 105 Ruhm je Saison), verfehlt aber das Ziel von 8 bis 12 Teilen für die schwachen Teams.

## Entscheidungen Chris (02.12.)

1. **Laufender Spielstand:** Die Regel gilt schon ab dem nächsten Spieltag, nicht erst zum Saisonwechsel (wie C2, gebuchte Spieltage bleiben).
2. **Kaufen heißt: mit Ruhm kaufen, nicht mit Geld.** Der Kauf für C aus dem Investitionstopf entfällt. Stattdessen ist jede Truhenart mit Ruhm kaufbar, auch Holz (heute nur per Gutschein): Holz 10, Eisen 20, Gold 45 Ruhm. Die Regel „Kisten nie für Geld“ vom 22.11. bleibt bestehen.
3. **Epische Funde** gibt es schon jetzt.
4. **Phase 2** (Ausrüsten und Wirkung als On-top-Effekt) folgt direkt nach dem Ruhm-Rework.
5. **Antritt:** 3 Ruhm je Spieltag.
