# Wechselsperre nach der Vertragsverlängerung (Chris, 23.12.)

Stempel `seasonState.verlaengertSperre` (`lib/resolve/verlaengert-sperre.ts`, `verlaengertSperreFuer(gameState)`). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Spieltag. Rückweg `OLY_VERLAENGERT_SPERRE=alt` (ab dem nächsten Spieltag), Notbremse `=aus-sofort` (sofort, auch für schon gesetzte Sperren). Nur Server (compose + `deploy/hetzner/.env`). Gilt in jedem Spielmodus.

**Chris, 23.12., wörtlich:** „Ach so, was als Regel übrigens auch nicht gilt. Wenn ich an Spieltag 6 oder ich sag mal in der ersten Saisonhälfte zum Beispiel den Vertrag von einem Spieler verlängere, dann darf er nicht im selben Fenster zu einem anderen Team wechseln. Ja, er dürfte dann zum Saisonende wieder wechseln, aber nicht sofort. Man verlängert den Vertrag. Und damit es nicht sowas gibt wie, ja, ich verlängere den Vertrag, weil er gerade viel wert ist und möchte ihn dann sofort verkaufen. Das geht nicht.“

## Regel

| Verlängert | Gesperrt | Wieder frei |
|---|---|---|
| vor Ende des Winterfensters (auch vor Spieltag 1) | bis das Winterfenster zu ist | zum Saisonende |
| nach dem Winterfenster, auch am Saisonende | Fenster zum Saisonwechsel samt Saisonstart | zur Saisonmitte der nächsten Saison |

Die erste Zeile ist Chris' Vorgabe. Die zweite ist eine Auslegung und steht an **einer** Stelle: `SPERRE_NACH_DEM_WINTERFENSTER` in `lib/market/verlaengert-sperre.ts` (`null` = nach dem Winterfenster keine Sperre).

- Gleich für Mensch und KI, für alle Wege zu einem anderen Klub: Verkauf an einen Klub, Vormerkung, Spielervermittler, Transferliste, Angebote anderer Teams, Tausch, Ausland, Ereignisse.
- **Nicht** gesperrt: Vertrag auflösen (auch die Abgabe ohne Käufer unter `abgabeAufloesung`) und Karriereende.
- Die Sperre steht am Kader-Eintrag (`RosterEntry.wechselSperre`) und entsteht nur bei einer Verlängerung. Kommt die Regel in ein laufendes Spiel, sind frühere Verlängerungen nicht betroffen.
- Mit der Unterschrift enden vorgemerkte Verkäufe, Listeneintrag und offene Angebote. **Schon angenommene** Angebote sind vorher vereinbart und laufen weiter.

## Bauorte

- Frage „sperrt gerade?“: `frischVerlaengertGrund(gameState, playerId)`; Text dazu: `frischVerlaengertText(grund)`. Jeder neue Weg, auf dem ein Spieler den Klub wechselt, fragt das serverseitig.
- Gesetzt wird in `lib/contracts/contract-renewal-service.ts` (Knopf und Saisonende-Lauf der KI) über `mitWechselSperre`.
- Vor der Unterschrift warnt die Verhandlung (`wechselSperreHinweis` aus der Vorschau).
- Tests: `tests/verlaengerung-in-saison.test.ts` (Abschnitt „Wechselsperre“), `tests/verlaengert-sperre-stempel.test.ts`.
