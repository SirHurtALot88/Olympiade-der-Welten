# Transfer-Bilanz des Vorstands: Bau (07.12.)

Umsetzung des freigegebenen Mockups `public/mockups/transfer-bilanz-vorstand-07-12.html` (Entwurf `docs/design/transfer-bilanz-vorstand-07-12.md`,
PR #1998). Branch `claude/transfer-bilanz-bau-07-12`, Wertung der Disziplinen unberührt (Fingerabdruck gleich Soll, siehe Prüfungen).

## Freigabe (Chris, 07.12., wörtlich)

„bau das, 1 ja 2 ja schon buchen 3 ja 4 ja 5 ja. Du kannst das mockup umsetzen + review und ggf verbesserungen direkt umsetzen“

| Nr. | Frage im Entwurf | Entscheidung | Umsetzung |
|---|---|---|---|
| 1 | Wirkt die Bilanz aufs Vertrauen? | ja, klein, höchstens ±0,30 je Saison; nie Geldstrafe, nie Verkaufssperre, keine Kadergrößen-Bremse | `TRANSFER_BILANZ_SAISON_SUMME` (±0,30 / ±0,15 / 0), Wirkung nur als Vertrauens-Delta |
| 2 | Halbzeit nur ansagen oder schon buchen? | **schon buchen** (Abweichung von der Empfehlung) | Halbzeit bucht höchstens ±0,15, das Saisonende ersetzt das Urteil und bucht die Differenz bis zur Saison-Summe (siehe unten) |
| 3 | Gewichte je Vorstandscharakter | ja | Antreiber 55/15/10/20, Kaufmann 40/25/20/15, Kassenwart 30/30/30/10 (`TRANSFER_BILANZ_GEWICHTE`) |
| 4 | Saison 1: Draft als Transferphase | anzeigen ja, Vertrauen nein | `transferBilanzWirktFuer` ist in Saison 1 immer `false`; Bilanz, Seite, Meldung und Karte laufen trotzdem |
| 5 | Sehen andere den Rang? | ja, nur den Rang | Karte „Transferphase der Liga“ zeigt Rang und Kürzel aller Teams der eigenen Liga, nie ein Urteil oder eine Zahl |

## Was gebaut ist

| Teil | Datei |
|---|---|
| Rechenkern: Erwartung einfrieren, Teilwerte, Stufen, Rang, Buchung | `lib/board/transfer-bilanz.ts` |
| Datensatz lesen, Vertrauens-Zieleintrag, Wirkungstabellen | `lib/board/transfer-bilanz-ziel.ts` |
| Sätze des Vorstands je Charakter und Stufe (fest, ohne Würfel) | `lib/board/transfer-bilanz-texte.ts` |
| Regel-Stempel `seasonState.transferBilanzRegel` (Generator `scripts/neue-regel.mjs`) | `lib/resolve/transfer-bilanz-regel.ts`, `lib/resolve/regel-stempel-kern.ts` (neue Option `neuErstAbSaisonwechsel`) |
| Typen `TransferErwartungRecord`, `TransferBilanzRecord` | `lib/data/olyDataTypes.ts` |
| Buchung im Spieltagsweg (Spieltag 10 und 20) | `lib/resolve/legacy-matchday-result-apply-service.ts` |
| Erwartung beim Kauf einfrieren | `lib/market/transfermarkt-local-service.ts` (manueller Kauf), Rückfallregel im Spieltagsweg (alles andere) |
| Office-Reiter „Transfer-Bilanz“ (Halbzeit-/Schluss-Bilanz, Spieler im Detail) | `app/foundation/office/OfficeTransferBilanzTab.tsx`, `transfer-bilanz.css`, Reiter in `OfficeModern.tsx` |
| Inbox-Meldung | `lib/foundation/game-inbox-service.ts` (Quelle `transfer_bilanz`) |
| Karte auf „Nach dem Spieltag“ (Spieltag 10 und 20) | `app/foundation/nach-dem-spieltag/TransferBilanzKarte.tsx` |
| Sprung Meldung/Karte in den Reiter | `lib/foundation/office-reiter-anfrage.ts`, `navigateToInboxItem`, `onOeffneTransferBilanz` |
| Server-Variable | `deploy/hetzner/docker-compose.yml`, `.env.example` (`OLY_TRANSFER_BILANZ`) |
| Fachregel | `docs/regeln/wirtschaft.md` (Abschnitt „Vorstand: Transfer-Bilanz“), Einzeiler in `CLAUDE.md` |

## Regel-Stempel

`seasonState.transferBilanzRegel`, Abfrage nur über `transferBilanzRegelFuer(gameState, matchdayId)` bzw. `transferBilanzWirktFuer(...)`.

* **Neues Spiel:** Stempel „neu“ ab Saison 1. Die Wirkung bleibt in Saison 1 trotzdem 0 (Entscheidung 4).
* **Laufender Spielstand: erst ab dem nächsten Saisonwechsel.** Der gemeinsame Kern (`regel-stempel-kern.ts`) stempelt sonst „ab dem nächsten
  Spieltag“; für diese Regel gibt es die Option `neuErstAbSaisonwechsel`: die laufende Saison bleibt auf „alt“, die nächste beginnt mit „neu“.
  Der Rückweg und ein schon gesetzter Stempel wirken wie bei jeder Regel. Gilt in jedem Spielmodus (`nurBattle: false`), die Bilanz liest nur
  Ergebnisse und Kader.
* **Was der Stempel schaltet:** nur die **Wirkung aufs Vertrauen**. „alt“ heißt: Bilanz wird gerechnet, abgelegt und gezeigt, bucht aber nichts
  (Anzeige mit dem Hinweis „nur Anzeige“). So sieht ein laufender Spielstand die Halbzeit-Bilanz schon in dieser Saison.
* **Rückweg** `OLY_TRANSFER_BILANZ=aus` (ab dem nächsten gewerteten Spieltag keine Wirkung mehr, die Bilanz bleibt Anzeige; ist die Halbzeit schon gebucht, fällt ihre Wirkung mit dem Ende-Urteil ohne Wirkung wieder weg), **Notbremse** `=aus-sofort`
  (nichts mehr einfrieren, rechnen, buchen; ab dem nächsten Buchen; bereits abgelegte Bilanzen bleiben sichtbar). Nur Server (compose + `.env`).
* **Fingerabdruck:** die Regel berührt die Wertung der Disziplinen nicht; kein `rhoJeSpiel`, kein HUD-Wert, keine Soll-Datei.

## Datenmodell und „gezeigt = gebucht“

* `seasonState.transferErwartungen[<Saison>|<Team>|<Spieler>]`: beim Kauf eingefroren: OVR, OVR-Rang im Kader (der Neue eingerechnet), Kadergröße,
  Marktwert am Kauftag (vom Transfereintrag, exakt), Moral. Einträge anderer Saisons fallen beim nächsten Schreiben weg.
* `seasonState.transferBilanzen[]`: je Team, Saison und Anlass (`halbzeit`, `ende`) ein Datensatz mit Zeilen je Neuzugang, Teilwerten, Stufen,
  Gesamt, Rang der Transferphase, Vertrauens-Buchung. Seite, Meldung, Karte und Vertrauens-Zieleintrag lesen nur ihn. Aufbewahrt: laufende und
  vorige Saison. Menschen-Teams tragen zusätzlich das Einsatz-Raster, die Kader-PP und die Punktwolke der Liga (KI-Teams nicht, Speicher).
* PP, Einsätze, Teambeste, Top 10: aus dem Punkte-Ledger (`buildSeasonPointsLedger`, die Quelle der PP-Anzeige in den Spielerlisten), also dieselben
  normierten PP (C2-Skala, Tagesanker) wie überall, nicht `scoreContribution` roh. Einsätze zählen je Team (ein im Lauf der Saison gewechselter
  Spieler zählt bei jedem Team nur seine Einsätze dort).

### Rückfallregel für die Erwartung

Käufe, die keinen Schnappschuss haben, bekommen ihn **beim nächsten Spieltag, vor dessen Buchung** (`friereTransferErwartungenEin`, im Spieltagsweg
vor dem Schreiben des Ergebnisses): KI-Käufe, Draft, Käufe vor dem Bau (Chris' vier Käufe der Saison 2). Der Marktwert beim Kauf kommt auch dann exakt
vom Transfereintrag; OVR-Rang im Kader und Moral sind der Stand dieses Moments (höchstens ein Spieltag Training nach dem Kauf). Der manuelle Kauf
im Transfermarkt friert die Erwartung mit der Unterschrift ein (`friereKaufErwartungEin`). In Saison 1 (Draft, alle sind neu) wird die Moral nicht
mitgeschrieben (Massenlauf). Notbremse: nichts wird eingefroren.

## Rechnung (wie gebaut)

Neuzugang = Kadereintrag mit `joinedSeasonId` gleich der laufenden Saison (Kauf, Kauf aus der Liga, in Saison 1 der Draft) plus in dieser Saison
gekaufte und wieder verkaufte Spieler (Stand bis zum Verkauf, markiert „verkauft“).

| Teil | Rechnung | Hinweise |
|---|---|---|
| Leistung | `50 + 100 × (PP je Einsatz − Soll) / Soll`, 0 bis 100 | Soll = Median der PP je Einsatz (≥ 3 Einsätze) der Spieler mit Marktwert ±20 % um den Marktwert beim Kauf, mindestens 5 Vergleichsspieler, sonst ±40 %, sonst die ganze Liga; der Spieler selbst zählt nicht |
| Preis-Leistung | `50 × PP je C / Liga-Median`, 0 bis 100 | PP je C = PP / (Gehalt je Saison × Anteil der Saison im Team); Median über alle Neuzugänge der Liga mit PP |
| Wertentwicklung | `50 + 4 × Wertänderung in %`, 0 bis 100 | Marktwert jetzt gegen Ablöse |
| Einsatz | `50 × Einsätze / Soll-Einsätze`, 0 bis 100 | Soll = Kaderschnitt des Teams (Einsätze aller / Kadergröße), anteilig zur Zeit im Team und um Verletzungs-Spieltage gekürzt |

Bilanzwert = gewichtetes Mittel nach Charakter; fehlt ein Teil (zum Beispiel keine Ablöse beim Draft), werden die Gewichte der vorhandenen
Teile neu auf 100 gerechnet. Unter **3 Einsätzen kein Urteil** („Noch kein Urteil“, zählt nicht in die Transferphase). Stufen: Volltreffer ab 70,
Gut angelegt 58 bis 69, Solide 45 bis 57, Enttäuschend 30 bis 44, Fehlgriff unter 30. Transferphase gesamt = nach Ablöse gewichteter Schnitt der
bewerteten Neuzugänge; Rang der Transferphase in der eigenen Liga und unter allen 32 Teams (Rang 1 = bester).

## Vertrauen: Halbzeit buchen, Ende ersetzt (Entscheidung 2, Umsetzung)

| Stufe der Transferphase | Halbzeit gebucht (höchstens ±0,15) | Saison-Summe am Ende (höchstens ±0,30) |
|---|---|---|
| Volltreffer | +0,15 | +0,30 |
| Gut angelegt | +0,10 | +0,15 |
| Solide / noch kein Urteil | ±0 | ±0 |
| Enttäuschend | −0,10 | −0,15 |
| Fehlgriff | −0,15 | −0,30 |

Das Saisonende ersetzt das Halbzeit-Urteil und bucht die **Differenz** (`gebuchtNeu = Saison-Summe − Halbzeit gebucht`); wer zur Halbzeit
„Gut angelegt“ (+0,10) war und am Ende „Solide“ ist, bekommt am Ende −0,10 und steht bei ±0. Die Saison-Summe bleibt immer in ±0,30
(Test). Die Halbzeit-Werte sind bewusst nicht die halbe Saison-Summe, damit zwei volle Schritte sichtbar sind (+0,10 statt +0,075; das
Vertrauen wird auf eine Stelle gerundet).

**Wie die Wirkung ins Vertrauen kommt:** nicht durch einen eigenen Schreibweg in `boardConfidence`, sondern als Eintrag der Vorstandsziele
(`vorstand-transfer-bilanz`, Quelle `vorstand_transfer_bilanz`, `status: "open"`, nur `boardConfidenceDelta`, kein Geld). Das lebende Vertrauen
ist Basis plus Summe der Ziel-Deltas; so zählt die Halbzeit sofort im Wert und in der Freigabe-Stufe, die Abrechnung am Saisonende nimmt dasselbe
Delta (Sonderfall wie beim Gesprächs-Vertrauen) und es kann nicht doppelt gebucht werden. Der Eintrag ist **kein Ziel, das man verfehlt**: Status
bleibt „open“ (kein Druck, kein `board_objectives_failed`, keine Flow-Sperre), er steht nicht in der Ziele-Liste des Office (eigener Reiter),
löst keine „Board-Ziel verfehlt“-Meldung aus und fließt nicht in den KI-Bias der Käufe ein. Die KI-Teams bekommen dieselbe Wirkung (liga-weit
symmetrisch), nur über Freigabe-Stufe und Vertrauen.

## Anzeige

* **Office-Reiter „Transfer-Bilanz“** (im Kopf, mit dem Urteil als Wert) mit zwei Ansichten: **Halbzeit-Bilanz** (Vorstand mit Satz und Stempel,
  sortierbare Tabelle, Erwartung gegen Ergebnis, Preis-Leistung als Punktwolke, Rang der Liga, „So urteilt der Vorstand“ mit Gewichten, Stufen,
  Meter, Wirkung aufs Vertrauen) und **Spieler im Detail** (Raster der Einsätze, beste Disziplinen, Kaderrang nach PP, „Erwartung beim Kauf gegen
  heute“, Rechenweg, „Richtig eingesetzt?“, Knöpfe Spielerprofil, Einsatzliste, Verkaufen). Vor dem Termin: „Noch keine Bilanz“ mit Erklärung.
* **Inbox:** je Anlass eine Meldung vom Vorstand an den Besitzer des Teams (`ownerId`, Sichtbarkeit wie jede andere Meldung), Sprung in den Reiter.
* **Karte auf „Nach dem Spieltag“** an Spieltag 10 und 20 mit Stempel, Neuzugängen und Knopf „Bilanz ansehen“.
* **Mehrspieler:** aktives Team aus `activeManagerTeamId`, Besitz aus der bestehenden Sichtbarkeit der Meldungen, jedes Team hat seinen Datensatz;
  KI-Teams rechnen dasselbe ohne Meldung. Nichts wird delegiert (es wird nichts entschieden), kein Spieltag wartet auf die Bilanz. **Fog of War:**
  fremde Teams zeigen nur den Rang der Transferphase.

## Prüfungen

Ergebnisse siehe Abschnitt „Prüfergebnisse“ unten.
