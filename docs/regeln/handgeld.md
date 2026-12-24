# Handgeld und Wunschlaufzeit je Stärke (Scheibe H1, 19.12.)

Quelle: `transferwelt/gesamtkonzept.md` Abschnitt 6 (Handgeld, Wunschlaufzeit), 6a (Apron), 18 Zeile 15 und Beschluss Frage 20.

## Regel in Chris' Worten (18.12.)

- Handgeld ist **einmalig, sofort fällig bei Unterschrift aus der Kasse**, nie in Raten, nie über die freie Kasse hinaus (kein Kredit-Zwang, sonst keine Zusage).
- Anteil am Jahresgehalt nach Marktklasse: Reserve, Backup, Depth **0 %**, Core **20 %**, Star **40 %**, Superstar **60 %**.
- Es ist **versunken** (nicht Teil der Ablöse), läuft durch die normale Vorstands-Freigabe, ist keine Strafe.
- **Frage 20 (Beschluss):** Das Handgeld wird **über die Vertragslaufzeit verteilt zur Apron-Basis** gerechnet (Handgeld ÷ Laufzeit je Saison), damit niemand Gehalt in Handgeld verschiebt.
- **Wunschlaufzeit** gibt es schon (Laufzeit-Forderung 28.11.). Neu: sie hängt auch an der Stärke.

## Nur bei ablösefreien Wechseln (Chris 21.12., Stempel `handgeldNurFrei`)

Chris: „Keine Ablöse, kein Handgeld“ (und umgekehrt: wer ablösefrei kommt, bekommt Handgeld). Wer einen Spieler von einem Team **kauft**, zahlt die Ablöse und nichts obendrauf. Bis 21.12. buchte H1 das Handgeld auch bei Käufen mit Ablöse (Vorschau, Menschen-Kauf, KI-Schnellkauf). Jetzt gibt `handgeldFuerKauf` (`lib/contracts/handgeld-spielstand.ts`) `null` für jeden Spieler, der noch in einem Kader steht; Vertragslose zahlen es weiter. Stempel `seasonState.handgeldNurFrei` (`lib/resolve/handgeld-nur-frei.ts`), **nur neue Spiele**, Rückweg `OLY_HANDGELD_NUR_FREI=alt` (Handgeld auch bei Ablöse-Käufen wie bisher), Notbremse `alt-sofort`. Der Angebotskasten zeigt die Handgeld-Zeile nur noch, wenn es welches gibt. Test `tests/verhandlung-interessen.test.ts`.

## Jeder Ablösefreie kostet Handgeld (Chris 24.12., Stempel `handgeldMarktwert`)

Chris: „Ja ablösefreie sollen immer handgeld kosten. Je mehr sie normal an mw hätten desto mehr handgeld. Spieler wo vertrag in vertrag übergeht haben das nicht.“

Anlass (Saisonlauf 24.12.): KI-Klubs verkauften Draft-Spieler zur Saisonmitte ans Ausland (69 Verkäufe, 1147 C) und holten 82 Ablösefreie für zusammen 19 C Handgeld nach.

- **Wer zahlt:** jeder ablösefreie Neuzugang (Vertragslose, freier Markt, auch junger „Nachwuchs“ aus dem Markt, ausgelaufene Verträge anderer Klubs, Vorvertrag), Mensch und KI gleich.
- **Wer nicht:** Verlängerung im eigenen Klub, Wechsel mit laufendem Vertrag (Ablöse), Picks im Startdraft (dort bleibt nur das freiwillige Extra).
- **Höhe:** Anteil am **Marktwert**, linear zwischen den Stützpunkten (`HANDGELD_MARKTWERT_KURVE`), darunter 10 %, darüber 55 %.

| Marktwert | 5 | 10 | 15 | 25 | ab 40 |
|---|---|---|---|---|---|
| Anteil | 10 % | 25 % | 35 % | 45 % | 55 % |
| Handgeld | 0,5 | 2,5 | 5,25 | 11,25 | 22 und mehr |

- Sofort aus Kasse und Transferbudget, wie bisher über die Laufzeit zur Apron-Basis (Frage 20). Extra-Handgeld kommt obendrauf.
- **Mindestkader:** liegt ein Kader darunter, blockiert fehlendes Geld fürs Handgeld einen Vertragslosen bis 15 C Marktwert nicht (die Kasse kann dann leicht ins Minus gehen).
- **KI beim Verkaufen** (Auslandsangebot, Spielervermittler): wer im Minus ist, über seinem Kaderziel liegt oder den Spieler sonst ablösefrei verlöre, verkauft wie bisher. Sonst nur, wenn das Handgeld eines gleich teuren Ersatzes höchstens die Hälfte des Erlöses ist (`KI_ERSATZ_HANDGELD_ANTEIL_MAX`). Verkäufe zwischen unseren Klubs bleiben, wie sie sind (dort fließt eine echte Ablöse und hebt sich auf).
- **Stempel:** `seasonState.handgeldMarktwert` (`lib/resolve/handgeld-marktwert.ts`), **nur neue Spiele ab Saison 1**, setzt die Handgeld-Regel voraus. Rückweg `OLY_HANDGELD_MARKTWERT=alt`, Notbremse `alt-sofort`. Kein Saisonlauf in dieser Scheibe. Test `tests/handgeld-marktwert.test.ts`.

## Stempel und Rückweg

- Unterstempel `seasonState.handgeldRegel` (`lib/resolve/handgeld-regel.ts`), Abfrage nur `handgeldAktivFuer(gameState)`: wahr nur, wenn der Oberschalter `verhandlungNeuFuer` wahr ist **und** dieser Stempel auf neu steht.
- Server-Schalter `OLY_HANDGELD`: `alt`, `aus`, `0` = **alt** (Rückweg, kein Handgeld); leer, `neu`, `an` = **neu (Standard seit 19.12.)**. Notbremse: `OLY_VERHANDLUNG=alt-sofort` (Oberschalter).
- Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten gewerteten Spieltag. Gebuchte Verträge behalten ihr Handgeld.
- Kein Wertungsbezug (Arena unberührt, Fingerabdruck unverändert, keine Messläufe).

## Eine Rechenstelle

- Rein: `lib/contracts/handgeld.ts` (`berechneHandgeld`, `handgeldKlasseFuer`, `wunschlaufzeitNachStaerke`, `WUNSCH_NACH_KLASSE`).
- Am Spielstand: `lib/contracts/handgeld-spielstand.ts` (`handgeldFuerKauf`, `marktwertPerzentilListe`).
- **Marktklasse** = Perzentil des Marktwerts in der **ganzen Spielerliste** (wie die Gehaltskurve), mit den Schwellen von `MARKET_BRACKET_DEFINITIONS` (Superstar ab 0,97, Star ab 0,87, Core ab 0,64). Am Abbild entspricht das Marktwert ≥ 65 / ≥ 45 / ≥ 30, also den festen Schwellen der KI-Marktklassen. (Nur über die Spieler unter Vertrag gerechnet läge „Superstar" bei etwa 47, weil die Kader oberlastig sind.)
- Grundlage ist das **verhandelte Jahresgehalt** des neuen Vertrags (mit Werbeklausel), dasselbe Gehalt, das als Apron-Basis gebucht wird.

## Wo es wirkt

- **Verhandlungsvorschau** (`buildLocalTransfermarktBuyPreviewFromContext`): `preview.handgeld`, `cashAfter` abzüglich Handgeld, Blocker `insufficient_cash_handgeld` (Ablöse passt, Ablöse plus Handgeld nicht), Vorstands-Freigabe mit Ablöse plus Handgeld.
- **Buchung** (Mensch `executeLocalTransfermarktBuy` und KI-Schnellkauf `executeFastLocalTransfermarktBatchBuy`, beide gleich): Kasse minus Ablöse minus Handgeld, `RosterEntry.handgeld {betrag, proJahr, laufzeit}`, `TransferHistoryEntry.handgeld`, Budget-Verbrauch der KI-Reservierung.
- **Apron-Basis**: `getTeamNegotiatedSalaryTotal` addiert `handgeld.proJahr` je Kadereintrag, solange der Vertrag läuft. Eine Verlängerung unterschreibt neu und setzt `handgeld` auf `null`.
- **Anzeige**: Zeile „Handgeld bei Unterschrift" mit Hover im Verhandlungstisch (Block „Was der Deal mit meinem Geld macht"); Kontoauszug-Art `handgeld`; Team-GuV (Reiter Transfers) Zeile „Handgeld" bei den Ausgaben.
- **Vorstand und Prüfung**: `vorstand-budgetfreigabe.ts` zählt Handgeld als Ausgabe der Saison, `transfer-finance-audit.ts` rechnet es in die Kassenabstimmung.
- **Nicht** betroffen: Liga-Draft (Festkonditionen), Verlängerungen (kein Handgeld), Verkauf.

## Extra-Handgeld (Stempel `handgeldAufschlag`, 22.12.)

Chris: „müsste man in Verhandlungen nicht das Handgeld auch anpassen können, um sich abzusetzen von Konkurrenten?“

- **Wo:** überall, wo es Handgeld gibt (Vertragslose kaufen, Vorvertrag). Nie auf eine Ablöse, nie bei Verlängerungen, nie im Liga-Draft.
- **Wirkung:** zählt für die Zusage wie etwas mehr Gehalt, abnehmend: `8 % × (1 − e^(−Extra / (0,3 × Jahresgehalt)))` (`lib/market/handgeld-aufschlag.ts`, ungemessener Vorschlag). Ersetzt Gehalt, Rolle und Ansehen nicht.
- **Geld:** kommt auf das normale Handgeld oben drauf, muss gedeckt sein, fließt bei Unterschrift (Vorvertrag: reserviert, gezahlt beim Wechsel) und läuft wie jedes Handgeld in die Apron-Basis.
- **Nachbessern:** ein offenes Vorvertrag-Angebot kann durch ein neues ersetzt werden (Bedenkzeit läuft weiter; wird das neue abgelehnt, bleibt das alte).
- **KI:** nach denselben Regeln, in Maßen (`KI_HANDGELD`): beim Ansprechen nur, wenn schon andere werben, und höchstens einmal nachlegen, wenn sie hinten liegt; immer mit dreifacher Deckung.
- **Stempel:** `seasonState.handgeldAufschlag` (`lib/resolve/handgeld-aufschlag.ts`), nur neue Spiele, setzt die Handgeld-Regel voraus. Rückweg `OLY_HANDGELD_AUFSCHLAG=alt`, Notbremse `alt-sofort`. Keine Messung.

## Konkurrenz sichtbar (alle Spielstände, reine Anzeige)

`lib/market/konkurrenz.ts`: nur echte Interessenten (offene Vorverträge, offene Angebote, KI-Gebote der Saison, Kauf-Vormerkungen). Klubnamen, wo der Spielstand sie nennt, sonst „zwei weitere Klubs sind dran“; Beträge bleiben verdeckt, es gibt nur eine Tendenz. Gezeigt im Vorvertrag-Kasten, beim Angebot an einen Klub, am freien Spieler im Markt und als Aufgabe im Postfach (gelb unter „Handeln“).

## Wunschlaufzeit je Stärke

`laufzeitFensterFuer` verschiebt das Wunschprofil nach Marktklasse, bevor das Fenster (Wunsch, Mindest, Höchst) entsteht (nur mit Stempel):

| Klasse | Wunsch | Mindestlaufzeit | Höchstlaufzeit |
|---|---|---|---|
| Superstar, Star | mindestens 3 | mindestens 3 | mindestens 5 |
| Core | Profil bleibt | Profil bleibt | Profil bleibt |
| Rotation (darunter) | höchstens 2 | Profil | höchstens 3 |

Richtung laut Konzept Abschnitt 6 („Stars wollen 3 bis 5 Jahre, schwache kurz"). **Die Richtung ist eine Tabelle** (`WUNSCH_NACH_KLASSE`); sie umzudrehen ist eine Änderung an einer Stelle plus dem Test `tests/handgeld.test.ts`.

## Tabelle am Abbild (19.12., nur Rechnung, kein Messlauf)

`npx tsx scripts/handgeld-tabelle.ts --abbild /tmp/abbild.sqlite` (40er-Spiel, 3 Saisons Laufzeit):

| Klasse | Anzahl | MW von–bis | Ø Gehalt | Ø Handgeld | Handgeld/MW | Apron-Zuschlag je Saison |
|---|---|---|---|---|---|---|
| Superstar | 90 | 65,0–113,5 | 19,02 | 11,41 | 0,152 | 3,80 |
| Star | 298 | 44,9–64,8 | 13,81 | 5,53 | 0,105 | 1,84 |
| Core | 686 | 30,3–44,9 | 10,08 | 2,02 | 0,055 | 0,67 |
| Rotation | 1.910 | 2,6–30,3 | 5,70 | 0,00 | 0 | 0,00 |

Kassen der 40 Teams: kleinste 24,4, Median 54,9, größte 123,5. Ein Star-Handgeld ist im Mittel 10 %, ein Superstar-Handgeld 21 % der Median-Kasse, **zusätzlich** zur Ablöse (Marktwert).

## Offen (nicht in dieser Scheibe)

- **KI-Planer** (Kaufplanung, Kassenreserve) kennen das Handgeld nicht in der Planung; sie stoßen erst beim Kauf an `insufficient_cash_handgeld`. Vor dem Einschalten Gegenprobe an einer Kopie (KI-Kassen, Kaderfüllung).
- **Verlängerungen** zahlen kein Handgeld (eigene Entscheidung, Konzept nennt „bei Unterschrift"; heute nur Kauf).
- **Draft-Vorrecht** (E1b) und **Ablösefreie** (E1a) bekommen ihr Handgeld, wenn sie gebaut sind (gleiche Rechenstelle).
- Einschalten (`OLY_VERHANDLUNG=neu` und `OLY_HANDGELD=neu` auf dem Server) braucht Chris' Ja und die Gegenprobe Apron/Sponsor-Topf.
- Tests: `tests/handgeld.test.ts`, `tests/handgeld-regel-stempel.test.ts`, `tests/handgeld-kauf.test.ts`.
