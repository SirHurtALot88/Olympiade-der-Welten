# Klub-Plan: jeder KI-Klub führt einen Plan (Paket K2, 27.12.)

Stempel `seasonState.klubPlanRegel` (`lib/resolve/klub-plan.ts`), nur neue Spiele, Rückweg `OLY_KLUB_PLAN=alt`, Notbremse `alt-sofort`.
Die Pläne selbst stehen in `seasonState.klubPlan` (je KI-Klub). Konzept: `klugere-ki-27-12.md`, Abschnitte 3 und 4.

## Chris, wörtlich

- 27.12.: „Der Markt sollte viel reagieren, um Interaktion zu schaffen. Und die KI muss sinnvoll planen.“
- 27.12.: „Die Abschlusszahlungen für die Boni etc. werden ja am Ende der Saison verrechnet. Also sollte das eigentlich schon am Ende der Season in einem der Schritte passieren. [...] Da werden dann auch keine Cash-Puffer oder so berücksichtigt. Die werden dann wiederum erst berücksichtigt, wenn die neue Season beginnt und der Vorstand sagt, ja okay, ich gebe davon zum Beispiel noch was frei. Oder nee, wir müssen da doch noch mehr sparen.“
- 27.12. (Charakter): „Er weiß ja, dass er ein Draufgänger ist und seine Taktik eher ist, zu pushen. [...] ich baue vielleicht wirklich ein höheres Reha-Zentrum, damit ich öfter pushen kann.“

## Was im Plan steht

| Teil | Inhalt |
|---|---|
| Ziel | Titel, Aufstieg, Mitte, Klasse halten, Umbau (Vorstandsziel bzw. Stärke, ab einem Viertel der Saison mit Tabelle) |
| Töpfe | Gehalt, Kredit, Reserve, Verlängern, Kaufen, Bauen, gesperrt: zusammen genau Kasse plus sichere Einnahmen. Nur die Aufteilung steht im Spielstand, die Beträge werden live gerechnet (`klubPlanToepfeFuer`) |
| Schwächen | höchstens 3 Disziplinen nach erreichbaren Punkten der offenen Duelle |
| Kader | halten, verlängern, abgeben (mit Grund und Mindestpreis); alle anderen offen |
| Wünsche | höchstens 8 mit Höchstpreis, „seit“ und Weg: Kasse, Raten, erst verkaufen, Vertragsende, Sommer |

Am Saisonende zählt die neue Saison mit dem Satz des Vorstands und ohne Reserve; ab der neuen Saison greifen Reserve und Vorstandsfreigabe.

**Rücklage (Koordinator 27.12., leicht änderbar):** Gebäude-Unterhalt bis Saisonende plus Puffer nach Manager als Anteil eines Jahresgehalts
(Draufgänger 5 %, Hitzkopf 8 %, Taktiker 12 %, ruhig 20 %). Gehälter und Raten haben eigene Töpfe. Ein Sparer-GM (`bargain_hunter`) hält als Puffer
weiter seine volle GM-Rücklage. Was darüber liegt, ist frei für Verlängern, Kaufen und Bauen.

**Fehlbetrag:** während der Saison genau die Kassen-Vorschau von Saison-Kredit und Finanzseite (`kassenPrognose`), nicht eine eigene Rechnung. Reicht das Geld
bis Saisonende nicht, stehen Kaufen und Bauen auf 0, und die teuersten Nicht-Kernspieler kommen auf den Verkaufszettel. Ihr Erlös stopft zuerst das Loch; nur der Rest zählt als Kaufgeld.

## Stern-Plätze (Koordinator 27.12.)

Ein Teil der 8 Wünsche ist für die besten bezahlbaren Spieler reserviert, die den Klub insgesamt stärker machen, auch ohne Lücke (`star: true`, ohne Disziplin).

| Manager | Plätze |
|---|---|
| `star_chaser` | 3 |
| `elite_curator`, `risk_gambler`, `rivalry_hawk` | 2 |
| alle übrigen (auch ohne Manager) | 1 |
| Sparer (`bargain_hunter`) | 0 |
| Talentsucher (`talent_builder`) | 1, ein junger mit dem höchsten erwarteten Potenzial |

- Kandidat ist nur, wer stärker ist als der sechstbeste eigene Spieler. Unter diesen zählt der Marktwert, wie der Klub ihn sieht, leicht gefärbt vom Manager-Geschmack.
- Gebiet = Disziplin-Kategorie, in der der Kandidat am besten ist. Je Gebiet höchstens ein Stern; wer dort schon 2 mindestens so starke eigene Spieler hat, nimmt einen anderen.
- Bezahlbar heißt Kaufgeld und Gehaltsrahmen, auch über Raten oder einen eigenen Verkauf (Wege Kasse, Raten, erst verkaufen; nie Sommer oder Vertragsende).
- Ab 2 Plätzen stehen die Sterne oben auf der Liste, sonst nach den Lücken.

## Manager-Charakter

Charakter aus `lib/ai/manager-charakter.ts` (gemeinsam mit K1). `lib/ai/manager-planung.ts` legt Aufteilung, Reserve, Kaderbreite, Preisbereitschaft und
Bau-Schwerpunkt fest (Draufgänger: Reha, breitere Bank; ruhig: Training, mehr Rücklage; Taktiker: Scouting; Hitzkopf: Arena). Weitblick (Sommer- und
Vertragsende-Wege ab 0,5) und Sorgfalt (übersieht manchmal einen Spieler, fest je Spieltag) kommen aus der Manager-Güte.

## Wann neu gerechnet wird

Saisonende, neue Saison, Spieltag 5, Winterpause, Spieltag 16; dazwischen nur aus Anlass (Einnahmen über 5 % anders, Kernspieler verkauft oder verletzt,
Wunsch weggekauft, Kasse knapp, Geldnot vorbei, neuer Manager, Spieler nach einer Absage abgeschrieben). Ohne Anlass bleibt der Plan stehen.
Wie ein Klub nach einer Absage nachlegt und was lange Gewolltes vorzieht: `ki-beobachter.md` (Paket K3).

Geprüft wird an zwei Stellen (`aktualisiereKlubPlaene`): beim Spieltagsabschluss (vor Merkliste und Käufer-Geboten) und wenn eine Kalenderwoche ohne Spiel für
alle vorbei ist (`app/api/kalender/fertig`). Eine Störung hält beides nicht auf.

## Regeln

- Nur echte KI-Klubs; Menschen (auch mit delegierten Bereichen) bekommen keinen Plan.
- Der Plan erreicht keinen Browser (`lib/finance/nebel-kasse-filter.ts`), beim Speichern gilt der Serverstand.
- Fremde Spieler nur durch die Brille des Klubs (`klubWissenFuer`, KI-Nebel); im Plan stehen keine Werte und keine Gehälter fremder Spieler.
- Der Plan zahlt nichts selbst.

## Leser (`lib/ai/klub-plan-lesen.ts`)

- Merkliste: genau die Wünsche (`ki-merkliste.ts`).
- Verlängern in der Saison: „verlängern“ zuerst und nie als bloße Ergänzung angeboten, „abgeben“ wird nicht verlängert, „halten“ nie freigegeben.
- Käufer-Gebote (`kaeufer-gebot.ts`, auch Angebote außerhalb der Fenster): Wünsche mit Kasse, Raten oder erst verkaufen führen die Zielliste an
  (`planWunschFolge`; je Spieltag kommen nur etwa 80 % dran, die Reihenfolge ist gewürfelt). Bis zum Höchstpreis des Plans darf ein Wunsch die Kaufschwelle
  wie ein Gelegenheitskauf um 15 % senken. Geld, Vorstand, Gehaltsrahmen und „nicht zu haben“ gelten unverändert.
- Transferliste (`ki-markt-liste.ts`): „abgeben“ ist ein Grund („Platz schaffen“), ein Weg „erst verkaufen“ zählt wie ein Wunschspieler im Blick.
- Interesse („Wer will diesen Spieler?“): liest die Wünsche live.
- Fehlkauf: was der Plan hält, ist keiner; „abgeben“ zuerst; Geldnot-Abgaben zusätzlich (verletzt, unverkäuflich, frisch verlängert oder schon zugesagt zählt der heutige Stand); Ersatz bevorzugt aus den Wünschen.

## Käufe in der Preseason (Koordinator 27.12.: „ein Teil der Käufe wirklich in der Preseason“)

Nur neue Spiele mit diesem Stempel, Saisonkalender und Transfer-Wechsel; Rückweg wie oben (`OLY_KLUB_PLAN=alt`).

- **Warten:** Nach dem Fenster zur Saisonmitte kauft rund die Hälfte der KI-Klubs nicht mehr, sondern hebt ihre Käufe für die Preseason auf
  (`kaufWartetAufPreseason`, `KB_PRESEASON_ANTEIL` 0,5; je Stand, Saison und Klub gewürfelt).
- **Topf:** In der Preseason ab Saison 2 gibt der Vorstand einem KI-Klub die Kasse über der Plan-Reserve (`lib/ai/klub-plan-reserve.ts`) abzüglich
  Saison-Kredit frei, wie im Startdraft. Ein größerer normaler Topf bleibt. Menschen (auch delegiert) sind nicht betroffen.
- **Sicherheitsboden (28.12., mit Stempel `kiFensterPlan`):** die Zusatzfreigabe der Preseason endet am Boden des Vorstands (Rücklage und
  Gehaltspuffer), bzw. an der Plan-Reserve, wenn die höher ist. Chris: „Ich hoffe, damit ist jetzt nicht auch der Sicherheitspuffer gemeint.“
  Der normale Vorstandstopf bleibt wie an den Spieltagen, für Mensch und KI gleich; er kann einen Klub im Einzelfall unter den Boden führen.
  Wem Spieler zum Pflichtkader fehlen, der bekommt die Kaderpflicht-Freigabe wie bisher.
  Gemessen (eine Marktwoche, Kopie eines Testspielstands): Käufe 32 (432 C) → 18 (190 C), neu unter dem Boden 6 Klubs → 1. Die strenge Fassung,
  die auch den normalen Topf am Boden deckelt, ergab nur 5 Käufe (43 C) und wurde verworfen.

## Wintermarkt (Koordinator 27.12.: „die kleinere Reserve nehmen, je Klubtyp verschieden, kein Klub ins Minus“)

Nur KI, nur im Fenster zur Saisonmitte, nur neue Spiele mit diesem Stempel.

- Der Vorstand rechnet statt mit der großen Rücklage mit der Plan-Reserve. Sie hängt am Manager (Draufgänger 5 %, Hitzkopf 8 %, Taktiker 12 %,
  ruhig 20 % eines Jahresgehalts, Sparer die volle GM-Rücklage).
- Vorher abgezogen: was bis Saisonende laut den bisherigen Spieltagen noch netto abfließt, offene Ablöse-Raten und der Saison-Kredit. Preisgelder zählen nicht mit.
- Die Vertrauens-Quote gilt weiter. Ein größerer normaler Topf bleibt, aber nur so weit er gedeckt ist (Koordinator 28.12.): über das hinaus, was
  nach Restgehältern, Raten und Saison-Kredit von der Kasse bleibt, gibt ein Klub im Fenster nicht mehr aus, als er dort einnimmt. Käufe zum
  Pflichtkader bleiben erlaubt.
- Mit den Marktrunden (`ki-marktrunden.md`): kein zweiter Abzug der Gehälter, bei dringendem Bedarf kleinere Reserve.

## Offen

- Vertragslose Wünsche stehen auf der Merkliste; die Auffüll-Käufe (Winterpause, Sommer) folgen dem Plan noch nicht (Sommermarkt, K4).
- Bauen liest den Bau-Topf und den Bau-Schwerpunkt noch nicht.
- Kredit (PR #3391): nur die Lesestellen `geliehen` und `zinslast` in den Töpfen.

Ansehen: `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-klub-plan.ts H-T C-K` (nur gegen eine Kopie).
