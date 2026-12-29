# KI-Klubs: ein großes Ziel (29.12.)

Regel `seasonState.kiGrossesZiel` (`lib/resolve/ki-grosses-ziel.ts`): neue Spiele ab Start, laufende ab der nächsten Saison. Rückweg
`OLY_KI_GROSSES_ZIEL=alt`. Rechnung: `lib/ai/ki-grosses-ziel.ts`, Einbau in `lib/ai/kaeufer-gebot.ts`. Nur die Kaufseite.

## Anlass

Fünf-Saisons-Lauf (29.12.): nur 4 bis 6 % der Käufe waren Topspieler, das Budget ging in viele kleine Käufe.

## Regel

- **Groß** ist, wer beim Klub unter die besten drei käme, gemessen auf der Hauptachse seiner Linie (`klub-philosophie.md`), ohne Linie auf der Summe der vier Achsen.
- **Zuerst** bietet der Klub auf den stärksten großen Kandidaten, den er bezahlen kann. Er darf die Kaufschwelle überspringen und geht bis 15 % über die Forderung.
- **Höchstens einer je Fenster.** Offene und in diesem Fenster gebuchte Käufe zählen, danach wird nur günstig aufgefüllt.
- **Mindestkader geht vor.** Unter dem Mindestkader gibt es weder großes Ziel noch Sparen.
- **Keine neuen Schulden:** Ablöse aus Kasse und Vorschau, Gehalt darf der laufende Überschuss tragen. Schulden über den festen Jahreseinnahmen:
  kein Topkauf (gleiche Bedingung wie `schulden-lage.ts`; auf deren Funktion umstellen, sobald sie auf `main` ist).
- **Vorstand:** schuldenfreie KI-Klubs, deren feste Einnahmen die Gehälter decken, dürfen ab Saison 2 bis auf die Plan-Reserve an die Kasse (auch
  über das Sommergeld hinaus). Sparer-Manager behalten ihre volle Rücklage. Fenster zur Saisonmitte unverändert.
- **Ansparen** (`seasonState.kiSparziel`): liegt ein großer Spieler in Reichweite (heutiges Geld, Abgaben, zwei Jahre Überschuss), sind Zugänge ohne
  großen Rang nur noch bis 15 % des freien Geldes erlaubt. Höchstens zwei Saisons, dann eine Saison Pause.
- **Umschichten** (`lib/ai/ki-grosses-ziel-umschichten.ts`, Preseason-Auftakt): voller Kader oder knappes Geld: je Saison höchstens ein mittlerer
  Spieler (nicht unter den besten sechs, nicht groß) geht über den Vermittler. Mit dem Rückspieler beim Kauf sind es höchstens zwei. Der Verkauf
  geschieht vor dem Gebot; scheitert der Kauf, bleibt der Erlös über das Sparziel liegen.
- Vertragslose sind nicht Teil der Regel (Auffüll-Wege unverändert).

## Messung (29.12., Kopien der Stände aus dem Fünf-Saisons-Lauf, vier Marktrunden, echte Kassen, kein Saisonlauf)

| Stand | Käufe alt → neu | unter die besten drei | Geld darauf |
|---|---|---|---|
| Start Saison 6 | 24 → 15 | 0 → 4 | 0 → 159 C |
| Preseason Saison 2 (kaum Geld) | 15 → 5 | 0 → 0 | 0 |

Schulden gleich, kleinster Kader 12 bzw. 13. Rechenzeit S6 rund 32 → 45 s.
