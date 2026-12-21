# KI-Teams legen Angebote an (V3, 21.12.)

Chris, 21.12.: Spieler sollen **direkt von Team zu Team** wechseln, nicht über den freien Markt. Frühere Wunschlage (19.12.): „KI kann auch immer Angebote machen und erhalten und annehmen … GENAU wie der Spieler“.

## Ursache (Ein-Saison-Test, Messweg #2882)
- Im Test liefen alle KI-Wechsel über den freien Markt (Quelle `ai_roster_fill`, 277 + 249 Käufe, Verhandlungszähler 0). Die „direkten Wechsel unter Olympiade-Teams“ im Bericht sind aus der Teamzugehörigkeit abgeleitet (Abgabe an den Markt und Kauf im selben Abschnitt), keine gebuchten Angebote.
- Stempel waren an: `angebotVorgang`, `kaeuferGebot`, `kaeuferVerfuegbarkeit`, `verhandlungRegel`. Die KI-Teams **rechneten** ihre Gebote (`seasonState.kiGebote`, KB1a/KB1b), aber **nichts buchte sie**: der Plan V3 (`docs/regeln/angebote.md`, „Noch nicht gebaut“) war nie gebaut. Der Angebots-Vorgang V1 gab es nur für den Menschen als Käufer; eine Gegenforderung an einen KI-Käufer verfiel mit „keine Antwort“.

## Regel
Stempel `seasonState.kiAngebote` (`lib/resolve/ki-angebote.ts`, `kiAngeboteAktivFuer`), **nur neue Spiele** (Marke `ursprung: "neu"`, wie `abgabeAufloesung`), Rückweg `OLY_KI_ANGEBOTE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Wirkt nur zusammen mit `angebotVorgang`, `kaeuferGebot` und `OLY_VERHANDLUNG=neu`.
- **Anlegen** (`lib/ai/ki-angebote.ts`, Hook im Spieltagsabschluss in `matchday-progress-service.ts` direkt vor `fuehreAngeboteAus`): aus den im selben Abschluss gerechneten Geboten legt jedes KI-Team Angebote an (`legeAngebotAn`, `anbieterart: "ki"`, Feld `zahlungsbereitschaft` aus dem Gebot). Es gelten alle Deckel des Vorgangs (3 offene je Käufer, Vorstandsrahmen, Kasse minus Reserviertes, Verkaufssperre, kein letztes Vertragsjahr). Zusätzlich deckelt die **Liquiditätsreserve der KI** (`resolveSimulatedPlannerSpendableCash`, dieselbe Zahl wie beim Kauf im Fenster) den Betrag; liegt der Rest unter 85 % des Richtpreises, wird gar nicht erst geboten. „Nicht zu haben“ (KB1b) wird übersprungen; veraltete Gebote (anderer Abschluss) nie gebucht.
- **Antwort:** die Verkäufer-KI wie bisher (Richtpreis, Verhandlung), ein Mensch als Verkäufer im Postfach (Frist 2 Abschlüsse, delegiert beantwortet die KI).
- **KI als Käufer beantwortet die Gegenforderung selbst** (`beantworteKiGegenforderungen` in `angebot-vorgang.ts`): annehmen, solange `gegenBetrag ≤ zahlungsbereitschaft` und die Kasse reicht, sonst ablehnen. Angebote ohne Zahlungsbereitschaft (Mensch, delegiert) verfallen wie vorher.
- **Ausführung** unverändert im offenen Fenster, Höchstgebot zuerst, Mensch vor KI; zwei echte Buchungen, bei Scheitern Rückgabe (Snapshot).

## Probe am Abbild (21.12., Kopie von `live-save`, Spieltag 11, keine Messung)
`scripts/probe-ki-angebote.ts` (schreibt, nur auf eine Kopie unter /tmp): 11 Gebote von 11 Teams in 7,4 s, 11 Angebote angelegt, danach **8 ausgeführt** (direkt von Team zu Team, zu 7 bis 35 C), 2 gescheitert mit `vorstand_gehalt` (das Gehaltsbudget des Vorstands wird erst beim Wechsel geprüft, bekannte Lücke), 1 offen (Mensch als Verkäufer, wartet im Postfach). Kassensumme −36,5 C = Restgehalt-Abzug der Verkäufer wie bei jedem Verkauf (Senke), sonst bleibt das Geld im Kreislauf.

## Grenzen
- Die Menge der direkten Wechsel hängt an KB1a: höchstens **2 Gebote je Team und Abschluss**, nur im Mitte- und Wechsel-Abschluss, nur mit freiem Investitionstopf des Vorstands. Mehr Direkthandel ist ein Hebel an dieser Stelle (nicht hier), er braucht eine Messung (nur nach Chris' Ja).
- `vorstand_gehalt` kann ein angenommenes Angebot noch im Fenster kippen; ein Gehalts-Vorab-Check beim Anlegen fehlt weiter (siehe `angebote.md`).
- Nicht gebaut: Teamerfolg als Gleichstand bei mehreren Angeboten, Nachverhandeln der KI-Käufer (`bessereAngebotNach`), Postfach-Text „von einem KI-Team“.

Tests: `tests/ki-angebote.test.ts`, `tests/ki-angebote-stempel.test.ts`.
