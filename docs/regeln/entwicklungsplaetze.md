# Entwicklungsplätze (Chris, 20.12.)

Anlass: Chris wollte das Spielermaximum von 16 auf 18 anheben, den Schnitt aber bei etwa 14 halten. Die zwei letzten Plätze sind Entwicklungsplätze für junge, eher günstige Spieler. Keine harten Deckel: das Höchstalter ist eine Regel, kein Zahlendeckel.

## Regel

- Zu den normalen Plätzen (`getTeamPlayerMax`, 16 mit Kader-Regel) kommen **2 Entwicklungsplätze** für Spieler bis **23** (`ENTWICKLUNGS_ALTER_MAX`, Alter laut `alterVonSpieler`). Ohne bekanntes Alter nie.
- Wer auf einem Entwicklungsplatz steht, wird **aus dem Kader abgeleitet, nie gespeichert** (`lib/foundation/entwicklungsplaetze-kader.ts`, `entwicklungsKaderVon`): sind mehr Spieler im Kader als normale Plätze, sind die überzähligen die jungen (bis 23) mit dem niedrigsten Marktwert. Kaufsperre, Apron, Abgabedruck und Anzeige fragen dieselbe Funktion.
- **Kaufsperre** (`kaderVollFuerKauf`, beide `roster_limit_reached`-Stellen in `transfermarkt-local-service.ts`): ab dem Normalmaximum darf nur ein Spieler bis 23 dazu, höchstens bis normal + 2. Verkaufen bleibt immer erlaubt, keine Kadergrößen-Bremse. Wird ein Entwicklungsspieler 24, rutscht er auf einen normalen Platz; ist der Kader dann über dem Normalmaximum, zeigt `ueberMax` das an, ein Verkaufszwang entsteht nicht.
- **Apron:** das verhandelte Gehalt der Entwicklungsspieler zählt **nicht** zur Apron-Basis (`getTeamApronSalaryBase`), für das Vorstandsbudget zählt es voll.
- **Abgabedruck / Transferliste:** Entwicklungsspieler zählen nicht als „überzählig“ (`abgabedruckImKader`, `kiListenKandidaten`).
- **KI** (`lib/ai/ki-entwicklungsplaetze.ts`, eingehängt in `planeKiVormerkungen`): ein Team will einen Entwicklungsspieler, wenn sein Kaderziel (`playerOpt`) erreicht und Platz da ist und die Lust passt. Lust = 0,45 + 0,5 × Entwicklungsneigung des Teams (`getTeamDevelopmentTendency`), entschieden per festem Hash je Team und Saison (kein Zufall). Kandidaten: junge Freie nach Potenzial^1,5 / (MW + 5), je Team mit festem Versatz; Kasse prüft der übliche Preischeck; höchstens eine offene Entwicklungs-Vormerkung je Team (`zweck: "entwicklung"` in `seasonState.kaufVormerkungen`, bleibt auch ohne Merklisten-Eintrag bestehen, solange der Spieler frei und jung ist).
- **Anzeige:** Transfermarkt, Kaderzeile („2 Entwicklungsplätze (bis 23), x belegt“).

Mit dem Stempel `kiNachwuchs` (neue Spiele) ersetzt `ki-nachwuchs.md` diesen Vormerkweg.

## Stempel und Rückweg

`seasonState.entwicklungsplaetze`, `entwicklungsplaetzeFuer(gameState)` in `lib/resolve/entwicklungsplaetze.ts`. Neues Spiel ab Saison 1, laufender Spielstand erst ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`), nur Kampfmodus. Rückweg `OLY_ENTWICKLUNGSPLAETZE=alt` (nur Server, compose und `.env`); `=alt` setzt Plätze auf 0 und hebt die Ausnahme auf.

## Modellzahlen (Wirtschafts-Benchmark, 4 Saaten × 30 Saisons)

Bericht: `/mnt/project-files/wirtschafts-benchmark/entwicklungsplaetze-20-12/zusammenfassung.md`, Aufruf `npx tsx scripts/wirtschafts-benchmark/entwicklungsplaetze.ts`.
- Mit Kaderziel 14 nach dem Draft: etwa 2.800 vergeben, rund 183 Freie (alle MW < 20); mit zwei Entwicklungsplätzen ungefähr gleich, davon 99 unter MW 20.
- Etwa 85 % der 400 Entwicklungsplätze sind belegt, ihr Gehalt macht 8 bis 10,5 % der Gehaltssumme aus. Talente dort schließen 5,3 % der Lücke zum Potenzial je Saison (normal 5,4 %, ohne Klub 3,6 %). Spitze bleibt unverändert, keine Pleiten, Apron-Wirkung klein.
- Gehaltsniveau (Lohnindex) und Draft auf 14 sind **nicht** Teil dieser Regel (Koordinator entscheidet separat); der Schnitt 14 braucht im Modell ein um etwa 25 % tieferes Lohnniveau.

## Offen

- Die Anzeige im Spielerprofil und in der Kaderliste (Etikett „Entwicklung“) steht aus.
- Weitere Prüfstellen mit eigenem Kaderlimit (`transfermarkt-buy-service.ts`, `ai-pick-import-service.ts`) nutzen noch `team.rosterLimit` ohne Ausnahme.
