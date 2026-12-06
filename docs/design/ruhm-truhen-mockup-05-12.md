# Ruhm und Truhen, Regel 2: Mockup und Erklärung (05.12.)

Mockup: `public/mockups/ruhm-truhen-modern-05-12.html` (im Browser unter `/mockups/ruhm-truhen-modern-05-12.html`).
Grundlage: `docs/design/ruhm-truhen-rework-konzept-02-12.md` mit deinen Entscheidungen vom 02.12.
Es ist nichts am Spiel geändert. Gebaut wird erst nach deinem „bau das“.

## Was du siehst

Die Seite ist die heutige Ausrüstungsseite, weitergebaut: derselbe Kopf mit Reitern, dieselbe Schiene, dieselben Truhen und Familien. Neu ist der erste Reiter „Ruhm und Truhen“, der alles auf einen Bildschirm bringt.

| Bereich | Was er zeigt |
|---|---|
| **Ruhm-Konto** (links oben) | Dein Ruhm groß, darunter woher er kommt: Antritt, Duellpunkte, Favoritensieg. Ein Balken zeigt die Anteile. |
| **Ruhm je Spieltag** (links) | Jeder Spieltag als Zeile mit Namen („Saison 1, Spieltag 16“), den zwei Disziplinen samt Ergebnis und dem Ruhm je Quelle. Sortierbar. Oben steht der nächste Spieltag mit „mindestens 3“. |
| **Truhen** (Mitte) | Holz 10, Eisen 20, Gold 45 Ruhm. Jede Truhe zeigt die Chance je Fund und sagt, ob dein Ruhm reicht oder wie viele Spieltage noch fehlen. Kein Geldpreis, nirgends. |
| **Teile: Truhe aufwerten** (Mitte) | 8 Teile machen aus Holz Eisen, 16 aus Eisen Gold. Zwei Balken zeigen, wie weit du bist. Das Häkchen dafür sitzt direkt an der Truhe. |
| **Lager** (Mitte unten) | Die 16 Plätze als Leiste, mit Sprung zum Reiter „Lager“. |
| **Gutscheine** (rechts oben) | Was du schon hast und wofür es welche gibt: Halbzeit und Saisonende je Liga, Überflieger, Award, Sponsorentermin, Tagesbester. Bei den Überfliegern steht dein Stand. |
| **Verlauf** (rechts) | Alles in zeitlicher Folge, mit lesbaren Spieltagen statt `matchday-16`. |
| **Drei Teams** (rechts unten) | Schwaches, dein und starkes Team im selben Zeitraum, heute gegen Regel 2. |

Die Reiter „Lager“ und „Familien“ bleiben wie heute. Der Reiter „Ausrüsten“ ist ein Ausblick auf Phase 2 und klar so beschriftet.

**Zum Ausprobieren** (Leiste ganz oben, gehört nicht zur Seite):
- „Regel 2“ und „Heute“ schalten dieselbe Seite zwischen neuer und alter Regel um. So siehst du 48 gegen 18 Ruhm an denselben Spielen.
- Eine Truhe öffnen: drei Funde erscheinen, einen nimmst du, zwei werden zu Teilen.
- „+8 Teile“, dann das Häkchen „Aufwerten zu Eisen“ an der Holztruhe.
- „Spieltag buchen“ lässt drei erfundene Spieltage laufen, damit man Antritt und Favoritensieg ticken sieht.

## Was sich gegenüber heute ändert

| Thema | Heute | Regel 2 |
|---|---|---|
| Ruhm | nur aus Punkten: Sieg 2, Remis 1 | dazu 3 je Spieltag fürs Antreten und 1 für einen geschlagenen Favoriten |
| Truhe für Ruhm | praktisch nur Holz erreichbar | alle drei erreichbar: Eisen etwa alle vier Spieltage |
| Gutscheine | Gold für die besten drei von allen 32 Teams | je Liga: Platz 1 Gold, Platz 2 und 3 Eisen, dazu 3 Überflieger mit Eisen |
| Teile | ein Zähler ohne Zweck | werten Truhen auf (8 und 16) |
| Award, Sponsorentermin | bringen keine Truhe | je eine Eisentruhe; beim Sponsor als Wahl statt 1,5 C |
| Episches | fällt nicht | fällt ab sofort (Holz 2 %, Eisen 12 %, Gold 28 % je Fund) |
| Verlauf | „Spieltag matchday-16: +2 Ruhm“ | „Saison 1 · Spieltag 16: Antritt 3, Punkte 4“ |
| Kopf | drei Kacheln Ruhm, Teile, Gutscheine | entfallen, die Zahlen stehen groß in ihren Tafeln und im Reiter |

Gilt im laufenden Spielstand ab dem nächsten Spieltag. Gebuchte Spieltage bleiben, wie sie sind.

## Beispielrechnung an deinem Spielstand

Abbild vom 05.12., die zehn gewerteten Spieltage seit Start der Ausrüstung (Saison 1 Spieltag 12 bis 20, Saison 2 Spieltag 1).

| Team | Lage | Ruhm heute | Antritt | Punkte | Favorit | Ruhm neu | reicht für |
|---|---|---:|---:|---:|---:|---:|---|
| Black Panthers | schwach, Letzter der Liga 1 | 14 | 30 | 14 | 5 | **49** | 2 Eisentruhen oder 1 Gold |
| **Death Peaches** | dein Team, Platz 3 der Liga 2 | 18 | 30 | 18 | 0 | **48** | 2 Eisentruhen oder 1 Gold |
| Golden Gladiators | stark, Meister der Liga 1 | 25 | 30 | 25 | 0 | **55** | 1 Gold und 1 Holz |

- Der Abstand stark zu schwach schrumpft von 1,8 auf 1,1. Das starke Team bleibt vorn.
- Death Peaches hätte zusätzlich einen Eisen-Gutschein für Platz 3 am Saisonende; den Holz-Gutschein (Tagesbester Takeshi) gibt es wie heute.
- Ganze Saison 1 nachgerechnet: Black Panthers 26 wird 95, Death Peaches 45 wird 105, Golden Gladiators 48 wird 108.
- Aktuell in Saison 2: Death Peaches ist als Aufsteiger auf Platz 15 erwartet und steht auf 13. Das ist derzeit der dritte Überflieger der Liga 1, also eine Eisentruhe zur Halbzeit, wenn es so bleibt. Fast jeder Gegner zählt für dich als Favorit.

**Woher die Zahlen kommen:** Punkte, Spieltage, Gegner, Ruhm heute, Gutschein und Tabellenplatz stammen aus dem Abbild. Antritt und Punkte habe ich selbst nachgerechnet. Die Favoritensiege (Black Panthers 5, die anderen 0) übernehme ich aus der Messung des Konzepts, weil der eingefrorene Erwartungsrang der Saison 1 im Abbild nicht mehr steht. Erfunden sind die Funde in den Truhen, die drei Demo-Spieltage und der Reiter „Ausrüsten“.

## Ausblick Phase 2

Der Reiter „Ausrüsten“ zeigt die Richtung: Gegenstände an einen Spieler anlegen, die Wirkung zählt obendrauf wie Form und Formkarte. Die Rangtreue wird weiter ohne diese Zugaben gemessen. Plätze, Obergrenze und KI-Verhalten sind dort bewusst offen gelassen; dafür kommt ein eigenes Mockup.

## Aufnahmen

`docs/design/ruhm-truhen-mockup-05-12/`, je bei 1920×1080 und 2560×1440: `ruhm`, `ruhm-heute`, `truhe-offen`, `aufwerten`, `lager`, `familien`, `phase2`. Alle selbst angesehen: kein Seitenscroll, kein abgeschnittener Text. Nur der Verlauf rollt in seiner Tafel, weil er wächst.

## Offene Fragen

1. **Gold-Sperre:** Bleibt „Goldtruhe für Ruhm höchstens alle 5 Spieltage“? Mit 5 Ruhm je Spieltag dauert Gold ohnehin etwa 9 Spieltage. Empfehlung: streichen, eine Regel weniger.
2. **Sponsorentermin:** Die Eisentruhe statt 1,5 C ist kein Kauf, aber es wird Geld gegen Truhe getauscht. Passt das zu „nie für Geld“? Empfehlung: ja, weil es höchstens zweimal je Saison geht und für alle Teams gleich ist.
3. **Kacheln im Kopf:** Ruhm, Teile und Gutscheine stehen im Mockup nicht mehr rechts oben, damit die vier Reiter lesbar bleiben. Einverstanden, oder sollen sie zurück und „Familien“ wandert dafür in den Reiter „Lager“?
