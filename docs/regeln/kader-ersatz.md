# KI ersetzt Abgänge rechtzeitig (Stempel `kaderErsatz`, 29.12.)

**Chris 29.12.:** „selbst die starken Teams müssen sich einen Puffer aufbauen, beziehungsweise dann frühzeitiger alternde Stars auch mal verkaufen und durch jüngere ersetzen.“

**Befund** (`abnahme-mit-wochen`, fünf Saisons): Vertrags- und Karriereende ohne Erlös kosten M-M 194, V-V 190, W-D 296 C (P-I 16). Beim größten Endjahr hängen im Median 38 bis 43 % des Kaderwerts, bei 29 bis 35 von 40 Klubs mehr als ein Drittel.

Nur neue Spiele. Rückweg `OLY_KADER_ERSATZ=alt` (Notbremse `alt-sofort`). Abfrage `kaderErsatzAktivFuer`.

| Was | Regel | Wo |
|---|---|---|
| Staffeln | Ein Endjahr mit über 30 % des Kaderwerts kostet in der Laufzeitwahl (weich, kein Deckel). Draft, Verlängern, Kauf. | `laufzeit-plan.ts`, `laufzeit-plan-spielstand.ts`, `draft-laufzeit-nachlauf.ts` |
| Früh absichern | Bis Kaderrang 9, läuft nächste Saison aus, noch nicht alt: jetzt verlängern (Kassen-Tor und Gehaltsbudget wie immer). | `ki-frueh-verlaengerung.ts` |
| Alte Stars | Rang 1 bis 6 mit hohem Alters-Risiko und sicherem Ersatzgeld: anbieten statt verlängern. Nur bis zur Saisonmitte (danach normal prüfen), höchstens zwei je Klub, Ersatzgeld aus eigener Kasse ohne Kredite und abzüglich schon eingeplanter Abgänge. | `verkaufStattVerlaengern` |
| Notverkauf | KI-Klub mit offenen Schulden oder ohne eigene Kasse: Wen er zur Mitte nicht verlängert und nicht halten kann (außer Ergänzung und Verkauf alter Stars, die prüft die Nachlese), geht auch ohne gesichertes Ersatzgeld zum Vermittler, ab 75 % des Verkaufswerts, höchstens zwei je Klub. Unter 12 Spieler nur mit bezahlbarem Vertragslosen. | `inVerkaufsNot` |
| Notverkauf ins Ausland | Nur verschuldete Klubs (Kredite oder Kasse darunter), letztes Vertragsjahr, nach gescheiterter Verlängerung, erst wenn kein Klub unserer Ligen den Mindestpreis zahlt. | `kiNotAusland` |
| Nicht auslaufen lassen | Zur Saisonmitte geht auch ohne passenden Vertragslosen an den Vermittler, wenn Kasse plus Erlös den Ersatz trägt. Höchstens 2 je Klub. | `vertrags-mitte.ts` |
| Vorstand | Kader plus Kasse minus Schulden 20 % unter der Vorsaison: eine Saison Sparkurs (90 % Gehaltsbudget, kein Bau, keine Star-Frühverlängerung, Ältere außerhalb des Kerns werden angeboten). Nur KI. | `kader-ersatz.ts`, Buch `seasonState.kaderWertBuch` |
| Geld | Ersatzbedarf füllt den Topf „Verjüngen“ im Geldplan. | `klub-geldplan.ts` |

Die Rechnung „wer kann in zwei Saisons gehen“ ist `kaderAusblick` (`lib/contracts/kader-ausblick.ts`), gemeinsam mit dem Kader-Ausblick der Menschen. Sie liest nie das verdeckte Karriereende. Alters-Risiko relativ zum Volk: ab 31 mittel, ab 34 hoch.

Alle Zahlen sind Startwerte (`KADER_ERSATZ_ZAHLEN`), nicht über Saisons gemessen. Am Draft-Stand nachgerechnet (`scripts/miss-kader-ersatz-abbild.ts`): größtes Endjahr Median 38 auf 35 %, Spitze 57 auf 44 %, über 45 % von 5 auf 0 Klubs.
