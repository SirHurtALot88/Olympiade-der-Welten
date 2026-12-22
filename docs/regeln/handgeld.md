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
