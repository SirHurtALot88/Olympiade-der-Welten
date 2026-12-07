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

## Review-Nachträge (07.12.)

* **Schreibweg:** `uebernehmeServerKassen` übernimmt `transferBilanzen` und `transferErwartungen` beim PUT immer vom Server (alle Teams, auch Solo und
  ohne Nebel). Geschrieben werden sie nur im Spieltagsweg und im Kaufweg.
* **Lieferweg:** `nebelKasseFuerBrowser` kürzt fremde Bilanzen auf Rang und Gesamt-Stufe (`kuerzeFremdeTransferBilanz`) und lässt fremde Erwartungen weg.
* **Rückweg nach der Halbzeit:** gibt es einen Datensatz, steht der Zieleintrag immer da, ohne Wirkung mit Delta 0 (kein veraltetes Ziel mit altem Delta).
* **Notbremse `aus-sofort`:** Office-Reiter, Karte und Meldung verschwinden (`transferBilanzenDesTeams` liefert nichts), die Wirkung fällt auf 0.
* **Notbremse im Browser:** `NEXT_PUBLIC_OLY_TRANSFER_BILANZ` ist kein Build-Arg, die Browser-Lesestelle sieht sie also nicht. Deshalb liefert der Server
  unter `aus-sofort` keine `transferBilanzen` aus (auch nicht die des eigenen Teams, auch nicht bei ausgeschaltetem Nebel).
* **Nebel aus** (`scoutingNebelAus`): fremde Bilanzen gehen ungekürzt raus, gewollt („Nebel aus heißt alles exakt“).
* **Menschen-Team erkennen:** ein Team zählt als Mensch, wenn `humanControlled` gesetzt ist oder sein `ownerId` nicht „ai“ ist. Ein komplett an die KI
  delegiertes Menschenteam bleibt über `humanControlled` erkannt (das Team-Flag wird von der Delegation nicht angefasst); einen weiteren kanonischen
  Weg gibt es nicht, `canOwnerManageTeam` wäre für delegierte Teams falsch.
* **Neubuchung (`forceReplace`) von Spieltag 10 oder 20:** lässt die alte Bilanz stehen (gewollte Idempotenz, Test im echten Buchungsweg).
* **Raster und Kader-PP** bekommen alle Teams mit menschlichem Besitzer (`ownerId` ungleich „ai“), unabhängig vom Steuermodus.

## Abgleich gegen das Mockup (Bilder 1920×1080, 2560×1440, 1710×1112)

Aufnahmen der echten App: `docs/design/transfer-bilanz-bau-07-12/` (`app-01-bilanz-*`, `app-02-detail-*`, `app-03-detail-letzter-*`, `app-04-karte-*`,
`app-05-postfach-*`), daneben die Mockup-Bilder in `docs/design/transfer-bilanz-vorstand-07-12/`. Keine Seitenscroll, keine Überlappung, kein
gekappter Text in den beiden Reiter-Ansichten (Messung im Browser: `scrollHeight`/`scrollWidth` der Wurzel gleich der Sichtfläche, keine
Ellipsis-Funde in `.tbl`). Auf „Nach dem Spieltag“ scrollen die schon vorhandenen Listen in sich (wie vorher), die Karte kostet dort eine Zeile Höhe.

| Mockup-Element | Stand |
|---|---|
| Kopf: Vorstand, Satz, Stempel „Transferphase“, Rang, vier Kacheln | drin |
| Tabelle der Neuzugänge, 15 Spalten, sortierbar, Zeilenklick öffnet das Detail | drin (Plus grün, Minus rot, Null grau; langer Name bricht um statt zu überlappen) |
| Erwartung gegen Ergebnis, Preis-Leistung als Punktwolke | drin (Punktwolke aus den echten Neuzugängen der Liga, Liga-Median aus den Daten) |
| Karte „Gegenprobe: wer ging, wer kam“ (im Mockup als „Idee“ markiert) | **angepasst**: ersetzt durch „Transferphase der Liga“ (Rang und Kürzel aller Teams der Liga). Das erfüllt Entscheidung 5 sichtbar; die Gegenprobe braucht die Abgänge mit ihren Vorjahres-Zahlen und bleibt eine Idee |
| „So urteilt der Vorstand“: Gewichte, Stufen, Meter, Wirkung aufs Vertrauen | drin; „Vorschlag“ ist jetzt „gebucht“ bzw. „nur Anzeige“; Halbzeit und Saison-Wert stehen in der Stufenzeile (+0,30 … −0,30 als Saison-Summe) |
| Detail: Auswahl, Bild, Kaufdaten, Vorstandssatz | drin |
| Detail: Raster der Einsätze, Teambeste gold, nicht aufgestellt gestrichelt, verletzt schraffiert | drin (verletzt aus den Verletzungsereignissen, `ausfallTage`) |
| Detail: Beste Disziplinen, Kaderrang nach PP mit Linie „die besten 6“, Erwartung gegen heute, Rechenweg, „Richtig eingesetzt?“, Knöpfe | drin; die Knöpfe öffnen Spielerprofil, Einsatzliste, Verkaufen-Dialog des aktiven Teams |
| Ansicht „Meldung und Karte“ | nicht als Reiter (war Erklärung): die **Inbox-Meldung** (Absender Vorstand) und die **Karte auf „Nach dem Spieltag“** sind drin |
| Hero-Band mit Slots (Vertrauen, Freigabe, Neuzugänge, Transferphase) | **angepasst**: der Kopf ist der des Office; der Reiter „Bilanz“ zeigt das Urteil als Wert, Vertrauen und Freigabe stehen im Reiter „Vorstand“. Bis 2100 px zeigen alle Office-Reiter ohne Symbol und Zusatzzeile (sonst kappte der sechste Reiter die Titel) |
| „Form- und Moral-Verlauf“ | fehlt bewusst (steht auch im Entwurf: nur „Kauf gegen heute“) |
| Moral am Kauftag (Spalte, Detail) | drin, bei Käufen ohne Schnappschuss der Stand beim nächsten Spieltag (Rückfallregel) |

Korrekturschleife: erste Aufnahme zeigte (1) abgeschnittene Reiter-Titel im Kopf, (2) zusammengequetschte Umschalter, (3) Plus/Minus der Tabelle weiß,
(4) langen Namen über dem Stempel, (5) „Rang 1 von 1“ (Rang nur über das ausgegebene Team), (6) Absender „Liga & Spielplan“ statt „Vorstand“;
alle behoben und neu aufgenommen.

## Review und Verbesserungen gegenüber dem Mockup

* Wirkung als Vorstandsziel statt eigener Schreibweg (kein Doppelbuchen, Halbzeit sofort im Wert und in der Freigabe); Eintrag zählt nicht als
  verfehltes Ziel (kein Druck, kein Flow-Blocker) und fließt nicht in den KI-Bias.
* PP aus dem Ledger (normiert), nicht aus `scoreContribution`; Einsätze je Team getrennt.
* Rang über alle 32 Teams, auch wenn nur ein Team ausgegeben wird; Teile ohne Daten (Draft ohne Ablöse) werden aus den Gewichten herausgenommen statt
  als 0 gezählt.
* Erwartung wird beim manuellen Kauf mit der Unterschrift eingefroren, überall sonst vor dem nächsten Spieltag (Rückfallregel).
* Postfach-Absender „Vorstand“, Titel „dein Neuzugang“/„deine 4 Neuzugänge“, kompakter Meldungstext.
* Moral-Gesicht in Farbe plus Zahl, Klassen in Klassenfarbe mit Icon, Zahlen ohne Notenstufe daneben (Stil-Regeln).

## Prüfergebnisse

* Fingerabdruck der Wertung: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` → **gleich Soll** (GESAMT 7149de1b9551).
* Tests (`npx vitest run … --pool=forks --maxWorkers=2`): `tests/transfer-bilanz.test.ts` (Stufen, Gewichte, Mindestprobe, Ledger-Gleichheit,
  Draft Saison 1 ohne Vertrauen, Saisongrenze ±0,30, Halbzeit plus Ende, Buchung bei Spieltag 10 und 20, Idempotenz, Notbremse, Mehrspieler, Postfach,
  lebendes Vertrauen, Verletzung), `tests/transfer-bilanz-regel-stempel.test.ts` (Stempel, Rückweg, Notbremse, nur ab Saisonwechsel),
  `tests/transfer-bilanz-ansicht.test.tsx` (Ansichten, Fog), dazu die bestehenden Suiten zu Zielen, Office, Postfach, Stempeln und Buchungsweg (alle grün).
* `tsc --noEmit -p tsconfig.next.json` ohne Fehler, ESLint auf allen neuen und geänderten Dateien ohne Meldung.
* `scripts/pruefe-saisonwechsel-stempel.ts stempel <save>` am Live-Abbild: roh „–“, geladen „S2 alt“, Abfrage „alt wirkt=false“, 0 Fehler.
* **Messung an drei echten Spielständen auf Spieltag 10** (Abbild-Kopien `swnjlk`, `hwz8fk`, `1hf25q`, je 32 KI-Teams, Rechnung 50 bis 75 ms):
  Team-Gesamtstufen (kein Urteil / Fehlgriff / Enttäuschend / Solide / Gut / Volltreffer) 5/2/10/7/5/3, 1/3/6/11/6/5, 2/2/7/11/4/6; Liga-Schnitt der
  Saison-Wirkung −0,014 / +0,019 / +0,023 (nahe 0, symmetrisch), mittlerer Betrag 0,12 bis 0,13. Je Spieler liegen Fehlgriff und Volltreffer bei
  14 bis 22 %, also über den im Entwurf angepeilten rund 10 %; die Schwellen sind Chris' freigegebene Startwerte und bleiben, ein Nachziehen
  (flachere Leistungs-Steigung) wäre eine eigene Entscheidung.

## Sichtprüfung (wie gemacht)

Abbild aus `live-save` (frisch, `pruefe-spiegel-frische`), Kopie in `/tmp`. Chris' Spielstand steht in Saison 2, Spieltag 2: die Kopie wurde mit dem
Auto-Run der App bis Spieltag 10 gespielt (Menschen-Team für den Lauf auf KI gestellt, danach zurück; die Bilanz von Death Peaches wurde danach mit dem
Menschen-Flag neu gerechnet, damit das Raster und die Moral im Bild stehen). Prod-Build, ein Server, Browser unter `flock -w 1800 /tmp/oly-aufnahme.lock`,
nie Escape. Variante A ist der Zustand wie am Live-Spielstand (Stempel „alt“, nur Anzeige), Variante C ein von Hand auf „Gut angelegt“ gesetzter Stand,
nur um die gebuchte Wirkung (+0,10, Vertrauen 8,2) zu sehen. Schluss-Bilanz (Spieltag 20, 20 Spieltage im Raster) ist nur durch Tests und den
kompakten Raster-Stil abgedeckt, nicht im Bild.

## Offene Punkte

* Karte „Gegenprobe“ (Idee im Mockup) nicht gebaut.
* Schluss-Bilanz nicht im Bild geprüft (Raster mit 20 Spieltagen im kompakten Stil).
* Verteilung der Stufen je Spieler etwas breiter als „jeder Zehnte“ (siehe Messung); Entscheidung bei Chris, ob die Steigung flacher werden soll.
* Moral-Verlauf und Form je Spieltag werden nicht gespeichert (nur Kauf gegen heute).
