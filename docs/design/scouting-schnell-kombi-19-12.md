# Scouting-Aufträge: schneller, kombinierbar, Zahlen statt Sterne (19.12.)

Auftrag von Chris (19.12.): „Filter müssen wirklich besser werden, kann nicht 7 Seasons dauern, nen Auftrag fertig zu bekommen, und besser kann ich gerade nicht filtern“; „mehrere Filter setzen können, nicht nur Achse ODER Klasse ODER Rasse, und dann bräuchte man den Standardfilter ALLE“; „Sterne durch CA PO in Zahlen ersetzen“; „nach dem 1. Spieltag hat sich beim Scouting nichts geändert“.

## 1. „Nach Spieltag 1 hat sich nichts geändert“ (Befund, kein Codefehler)

Der Screenshot zeigt Saison 1, **Spieltag 1 von 20**: der Spieltag war noch nicht abgeschlossen, der Scouting-Lauf (`advanceScoutIntelTick`, Aufträge über `fuehreScoutAuftraegeMitChefscout`) läuft erst beim Abschluss. Gegengeprüft am Live-Abbild vom 19.12. (Spielstand „CF new“, Team W-D, Spieltag 4): Sprocket steht nach 3 Abschlüssen bei 60 % (`ticksCompleted` 3, +20 je Fokus-Tick), die zwei Aufträge von Hand haben je 9 Spieler gesichtet, das ist 3 je Spieltag. Der Tick ist mit einem Test am reinen Dienst bestätigt: Office Stufe 1 gibt +20, **Stufe 0 gibt nie etwas** (gewollt, „kein Office, kein Intel-Tick“; die Aufträge laufen auch ohne Office).
Fehler im Scouting-Lauf (Hinweis aus `fehlerklassen-19-12.md`) werden nicht mehr still geschluckt: `scoutAuftraegeNachSpieltag` schreibt den letzten Fehler nach `seasonState.scoutLetzterFehler` (Spieltag, Meldung, Zeit; nur Anzeige, keine Wertung), ein gelungener Lauf löscht ihn wieder. Die Aufträge-Seite zeigt ihn als Hinweis (`sau-lauf-fehler`), `console.warn` bleibt zusätzlich.

## 2. Tempo: Stempel `scoutTempo`, dritte Fassung „schnell“

Der Stempel `seasonState.scoutTempo` (Rückweg `OLY_SCOUT_TEMPO=alt`) bekommt den Wert **„schnell“** (neuer Standard). Ein Spielstand mit dem Stempel „neu“ (18.12.) wechselt über die Lade-Migration des Kerns ab dem nächsten gewerteten Spieltag auf „schnell“; gebuchte Spieltage bleiben. Alle Zahlen stehen in `lib/scouting/scout-auftrag-tabelle.ts`.

| Office-Stufe | alt (Spieler je Spieltag) | neu (18.12.) | **schnell (19.12.)** | Sichtung gibt (Sicherheit) | Wissensstufe sofort | nach 5 Spieltagen gesichtet |
|---|---|---|---|---|---|---|
| 0 | 1 | 2 | **4** | 40 (vorher 25) | 1 | 20 |
| 1 | 1 | 3 | **5** | 40 | 2 | 25 |
| 2 | 2 | 4 | **6** | 40 | 3 | 30 |
| 3 | 2 | 5 | **7** | 40 | 4 | 35 |
| 4 | 3 | 6 | **8** | 40 | 5 | 40 |
| 5 | 3 | 8 | **9** | 40 | 5 | 45 |

Abweichung vom Vorschlag der Koordination („je Stufe +10 % Wissen“): Die Office-Stufe zählt bei der Wissensstufe schon direkt mit (Stufe + Sicherheit/25). Würde die Sichtung zusätzlich mit der Stufe steigen, zählte die Stufe doppelt und der Nebel wäre ab Stufe 3 weg. Darum bleibt die Sichtung bei 40 für alle, das Tempo steigt je Stufe um 1. Plätze, Gebühren und Reifen sind unverändert. Der Auftrag sichtet die vielversprechendsten Spieler zuerst (Reihenfolge nach der vernebelten Sicht, `suchzielWert`), brauchbare Funde kommen also in den ersten 3 bis 6 Spieltagen.
Nebenwirkungen: KI-Teams nutzen dasselbe Tempo (mehr Wissen im Nebel der KI). Die Kurzbericht-Obergrenze bleibt 100 je Team (Spielstand wächst nicht weiter). Keine Wertungsänderung, kein Fingerabdruck.

## 3. „143 Spieltage“

`scoutDauer` (in `scout-auftraege-ansicht.ts`): dauert das ganze Suchfeld länger als eine Saison (20 Spieltage), zeigen Formular und Auftragskarte nicht mehr die Zahl, sondern **„Nach 5 Spieltagen: N gesichtet, die vielversprechendsten zuerst“**. Kürzere Aufträge zeigen weiter „Suchfeld durch in etwa N Spieltagen“.

## 4. Kombinierbarer Suchbereich, „Alle“ als Standard

`ScoutAuftragFilter.suche` (`ScoutAuftragSuche`): Achsen (alle gewählten müssen erreicht sein), Klassen (eine davon), Rassen (eine davon), Disziplinen mit gemeinsamer Stufe (eine davon, im Nebel). Zwischen den Arten gilt UND. Nichts gewählt = „Alle“ (Bereich „offen“). Genau **ein** Kriterium bleibt der klassische Bereich (Titel, Gerüchte, alte Aufträge ändern sich nicht), mehrere stehen in `filter.suche`. Das Suchfeld zählt weiter nur öffentliche Kriterien (Achse, Klasse, Rasse), die Disziplinen prüft der Scout beim Sichten (eine Gruppe zählt als EIN Ziel, das beste Mitglied entscheidet; `bewerte`, `suchzielWert`). Kein Stempel nötig: alte Aufträge haben kein `suche`, Verhalten unverändert.

## 5. CA und PO als Zahlen

`lib/scouting/scout-ca-po-zahlen.ts`: CA = heutige Stärke aus den vier Achsen (`computeCurrentAbilityScore`), gestuft nach Wissensstufe (Stufe 0: 10er-Bereich, 1 bis 4: 5er-Bereich, ab 5 genau); PO = Potenzial-Spanne wie auf der Aufträge-Seite (`potenzialSpanneFuerSpieler`, 30 Punkte breit bei 0 bis 25 % Wissen, genau ab 95 %). Eingebaut in `buildScoutingWatchTargetStarFields` (Felder `caDisplay`, `poDisplay`), damit Merkliste, Kurzprofil und Report-Panel dieselbe Quelle haben. Ohne Potenzialwert im Spielstand bleibt die alte Anzeige.
Beispiel Sprocket (Intel 60 %): vorher „POW ★½ · SPE ★★½ · MEN ★★★★ · SOC ★★★★ / Pot 3–3.5★“, jetzt „45–49 / 50–65“; bei Intel 100 % genau „47 / 53“.

## Prüfung

Tests: `tests/scout-tempo-stempel.test.ts`, `tests/scout-tempo-potenzial.test.ts`, `tests/scout-auftraege-ansicht.test.tsx` (Kombi-Block), `tests/scout-ca-po-zahlen.test.ts`. Aufnahmen: `scripts/aufnahme-scout-auftraege-13-12.mjs` (Fundliste, Neuer Auftrag mit Kombi, Ändern), Spielstand mit `scripts/scout-auftraege-vorbereiten.ts <ordner> <team> <saveId>`.
