# Abnahme, Arena-Wertung, Formate, Fingerabdruck

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei jeder Änderung an Wertung, Mechanik, Rezept, Format, Dauer oder Arena-Engine.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

## Die Abnahme jeder Disziplin: ein Spiel, nicht eine Saison

**Gilt für alle zwanzig Disziplinen, nicht nur für Hockey.** Chris am 02.09., wörtlich:
„wichtig wäre auch dass es irgendwie möglich ist das umzusetzen innerhalb von einem spiel!
Wir haben ja pro season dann nur 2x Hockey. das muss also auch für sich wenn es einmal dran
kommt REALISTISCH ablaufen und >80% sein" — und danach: „und das gilt natürlich für alle
diszis merke dir das schon mal für das gesamtprojekt".

Eine Saison enthält je Disziplin nur eine Handvoll Spiele, im Eishockey zwei. Eine
Rangtreue, die sich erst über zwanzig Spiele einstellt, ist für den Spieler deshalb nicht
vorhanden. **Die Abnahmezahl ist rho in EINEM Spiel: harte Mindestschranke 0,75, Ziel über 0,80,
angestrebt 0,85.**

**Mindestschranke 0,75 seit 17.11.** Chris am 17.11., wörtlich: „Rangtreue auf 0,75 als min legen“.
Bis dahin war 0,80 zugleich Ziel und harte Untergrenze. Seither wird ein Wächter oder Test erst
unter 0,75 rot (`SCHRANKE_ABSOLUT` in `scripts/pruefe-rangtreue-schranke.mjs`, `schranken` in
`data/generated/disziplin-abnahme.json`, Konstanten in `scripts/lib/rangtreue-messung.mjs`); eine
Disziplin zwischen 0,75 und 0,80 besteht, liegt aber unter dem Ziel und bleibt Arbeitsauftrag.
Über 0,80 bleibt das Ziel, 0,85 das angestrebte Niveau.

**Die Schranke gilt nur gegen die reine Eignung (Chris, 22.11.).** Gemessen wird die Mechanik ohne On-top-Effekte.
Was obendrauf kommt — Form, Moral, Formkarten, künftig Ausrüstung, Zurufe —, zählt nicht dagegen: „da sind Spieler
einfach gut drauf, haben bessere Ausrüstung etc. Das MUSS sich ja sogar auswirken, dass Schwächere besser sein könnten.“

Das ist strenger, als es klingt — aber die Grenze liegt woanders, als der erste Anlauf
vermutete, und der Unterschied entscheidet, wo man arbeitet.

**Zwei Größen, nicht eine.** Eine Einzelspiel-Rangtreue zerfällt in ein Produkt:

    rho(ein Spiel) = rho(Saison) x Wurzel(Verlaesslichkeit)

Die **Verlässlichkeit** sagt, wie gut ein Spiel das nächste vorhersagt — sie hängt an der
Ereigniszahl. Die **Validität** (rho über die Saison) sagt, ob die Mechanik überhaupt das
belohnt, was die Eignung misst — sie hängt am Rezept und an den Kanälen. Nachgemessen für
Hockey (24 Spiele, 10 Feldspieler): Verlässlichkeit 0,755, Validität 0,82, Produkt 0,71 —
und gemessen kommt 0,719 heraus, die Formel trägt auf ±0,01.

**Mehr Ereignisse helfen fast nie.** Bei Hockey mit verdoppelter Spielzeit stieg die
Verlässlichkeit von 0,755 auf 0,85 — und rho blieb bei 0,719 / 0,721 / 0,723. Flach.
Unser Hockeyspiel hat je Minute bereits die dreizehnfache NHL-Ereignisdichte. **Wer die
Rangtreue heben will, arbeitet an der Validität, nicht an der Uhr.**

**Was rho drückt, ist oft gar kein Fehler.** In Hockey steht der eignungsbeste Feldspieler
in 58 % der Spiele auf Rang 1, in 78 % in den ersten zwei, nie auf dem letzten (kaderfest
gemessen, nicht Einzelkader — `docs/design/hockey-opus-review-nhl.md` Abschnitt 5.3). Paare mit
mindestens 15 Eignungspunkten Abstand werden zu 99 % richtig geordnet. Was rho nach unten
zieht, sind Paare unter zwei Punkten Abstand — die kann kein Motor der Welt ordnen, und sie
sollen es auch nicht. **Die ehrlichere Abnahme fragt deshalb nach dem Star und nach der
Paartreue mit Abstand**, nicht nach einer nackten Rangkorrelation über alle Paare.

| Größe | Hockey | Basketball |
|---|---:|---:|
| rho je Spiel | 0,670 | 0,786 |
| Validität (Saison) | 0,874 | 0,881 |
| Star auf Rang 1 (kaderfest) | 58 % | — |
| Star in den ersten zwei (kaderfest) | 78 % | — |

Werkzeuge dafür: **`scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...]`** für alle
zwanzig auf einmal — die einzige Sonde, die alle vier Chassis kennt. Daneben
`scripts/miss-feldspiel-rangtreue.mjs <diszi> 24 6` für den Feldspiel-Boxscore und
`scripts/miss-rangtreue-nach-rolle.mjs <diszi> 48`, wenn eine Rolle (Torwart) eine eigene
Wertformel hat. Der vollständige Stand aller zwanzig steht in
`docs/design/stand-aller-disziplinen.md`.

**Die zwei Spalten lesen.** Ist die Saisonzahl hoch und die Einzelspielzahl niedrig, belohnt die
Mechanik das Richtige, aber zu laut — dann fehlen EREIGNISSE, nicht Rezepte. Sind beide niedrig,
belohnt die Mechanik das Falsche. Das entscheidet, ob man an der Uhr oder am Rezept arbeitet.

**Mini-DM: Abnahme je Kampfrunde, nicht über alle 16 Spieler des Events (Chris, 06.12.).** Wörtlich: „Mini-Deathmatch wird auf
jeden Fall freigegeben. Weil mit den 16 Spielern des Events, da kann es ja sein, dass der Sieger aus 2 schwächeren Teams kommt. Und
das ist schon in Ordnung. Dann hat das Team halt Glück gehabt, dass es schlechte Gegner bekommen hat. Das darf passieren und soll auch
passieren.“ Maßgeblich für Mini-DM sind rho je Kampfrunde (Schranke wie überall), Star auf Rang 1 / in den ersten zwei und Paartreue
ab 15 Eignungspunkten; die Rangtreue über alle 16 Spieler eines Events (`rhoJeEvent`, 0,65–0,69) ist **keine** Abnahmeschranke, weil
sich Spieler verschiedener Vierergruppen nie begegnen. Stand 06.12.: rho je Runde 0,81–0,84 (k=2..6), Star Rang 1 81 %, erste zwei
95 %, Paare ab 15 Punkten 99 %, Pp 7–8 → bestanden (`data/generated/disziplin-abnahme.json`, `mini-dm-ffa`).

## Die Eignungsmatrix ist gesperrt — endgültig, für alle zwanzig Disziplinen

**Nicht mehr nachfragen.** Chris am 21.09., nachdem die Frage bei Football (E3, 10.–16.09.) und
bei I-Spy (Konzeptrunde, 21.09.) schon zweimal einzeln aufkam: die offizielle Gewichtsmatrix
(`lib/player-generator/official-discipline-weights.ts`) bleibt für **jede** der zwanzig
Disziplinen unangetastet — nicht nur für die, bei der es gerade zur Debatte steht. Das ist eine
endgültige Entscheidung fürs Gesamtprojekt, keine Einzelfallfrage mehr: kein Agent soll sie
künftig noch einmal stellen, egal welche Disziplin gerade an der Reihe ist. Ein Override auf einer
tieferen Ebene (Muster `lib/player-generator/spiel-eignung-overrides.ts`, bisher nur für Football,
dort ausdrücklich mit Chris' Bestätigung eingeführt) bleibt der einzige legitime Weg, wenn eine
Disziplin intern andere Gewichte braucht als die Matrix zeigt — das ändert an der Matrix selbst
nichts und bleibt eine bewusste, dokumentierte Ausnahme je Disziplin, keine stillschweigende Regel.

**Die andere Hälfte derselben Entscheidung, wörtlich:** „diese Disziplingewichtungen, die
vorgegeben sind, die müssen am Ende auch so rauskommen. Weil wenn ich einen Spieler mit einer Stat
von 80 reinschicke, erwarte ich auch, dass da einer der Top-Leute ist und nicht, dass das dann am
Ende so eine Hülpe ist." Die Matrix zu sperren heißt also nicht nur „nicht ändern", sondern auch:
**jede Disziplin-Mechanik muss die Matrixgewichte tatsächlich durchreichen.** Ein Spieler, dessen
stärkstes Attribut laut Matrix für eine Disziplin schwer zählt, muss in dieser Disziplin nachweisbar
zu den Besten gehören — nicht bloß irgendwo im Mittelfeld verschwinden, weil das Rezept das
Attribut in der Praxis kaum nutzt oder ein anderer Kanal (Slot, Trait, Form) es überdeckt.

Das ist keine neue Erfindung, sondern die **Budget-Methode**, die das Projekt an mehreren Stellen
schon einsetzt (`docs/design/neue-disziplin-handbuch.md` Abschnitt 2, Pipeline „Rezept →
Pp-Abnahme"): `scripts/messe-arena-einfluss.mjs` / `einflussVon(dId,n)` misst, wie viel jedes
Attribut in der fertigen Mechanik tatsächlich trägt, verglichen mit seinem Matrixgewicht. Zielwert
**Pp-Abweichung ≤ 25** (zwei unabhängige Saatstämme). Was neu ist: das ist ab jetzt kein optionaler
Politur-Schritt mehr, sondern eine **Pflichtprüfung für jede Disziplin, jede neue Mechanik und
jedes Rezept** — genauso verbindlich wie die rho-Mindestschranke oben, nicht nur "wenn gerade
Zeit ist". Beide Abnahmen gehören zusammen: rho sagt, ob das RICHTIGE Ergebnis am Ende steht, die
Pp-Abweichung sagt, ob es aus den RICHTIGEN Gründen (den vorgegebenen Attributen) zustande kommt.

Chris am 10.11.: **<15 ist das angestrebte Optimum**, sofern ohne rho-Verlust erreichbar — ≤25 bleibt
aber die verbindliche Pflichtschranke. Wo ein Rezept zwischen "knapp unter 25" und "unter 15, aber
rho sinkt" wählen muss, hat rho (Mindestschranke 0,75, Ziel >0,80, angestrebt 0,85) Vorrang: nicht die Pp-Zahl auf
Kosten von rho optimieren.

**Falls die Matrix doch angepasst werden muss: Ausgleichspflicht über alle 20 Disziplinen.**
Chris am 15.11., wörtlich: „wenn du die gewichtungen in der matrix anpassen würdest für eine diszi
müsstest du das bei anderen auch machen damit es unterm strich wieder sauber ist, momentan wird
jedes attribut über 20 disziplinen fast gleich gewichetet bis auf 1-2 Punkte unterschied. und das
MUSS so bleiben“ — nachgemessen exakt bestätigt: jedes der zwölf Attribute summiert sich über alle
20 Disziplinen auf genau 166 oder 167 Punkte. Das ändert nichts an der Sperre oben — die Matrix
bleibt der Normalfall unangetastet, und das bleibt die endgültige Entscheidung für alle zwanzig
Disziplinen. Es gilt nur als zusätzliche Nebenbedingung, **falls** Chris für einen bestimmten,
dokumentierten Einzelfall ausdrücklich eine Ausnahme freigibt: „Wenn du die matrix anpassen musst
dann nur so dass das in summe weiter aufgeht und vorsichtig sein und vor allem den aktuellen
ursprungsstand der matrix speichern“ — vor jeder solchen Änderung den aktuellen Stand sichern
(Muster: `docs/design/matrix-backups/`), jede Erhöhung bei einer Disziplin durch eine Senkung bei
anderen Disziplinen **desselben Attributs** ausgleichen, und die neue Zeilensumme nachrechnen statt
schätzen. Volle Herleitung und Tabelle: `docs/design/matrix-ausgleichspflicht-15-11.md`.

**Design-Leitlinie, nicht nur für eine Disziplin: mehrere Wege zum Erfolg.** Chris am 21.09., im
Kontext der I-Spy-Konzeptrunde (`docs/design/i-spy-schatzsuche-konzept-21-09.md`, Mehrwege-Truhen),
danach ausdrücklich verallgemeinert: „das ist jetzt auch nur ein Beispiel — auf genau diese Art und
Weise kannst du auch Attribute in allen möglichen Disziplinen nutzen, sodass jeder Spieler eine
gewisse Expertise hat und in irgendwas vielleicht gut ist." Gemeint ist das Muster, das für I-Spy
entstanden ist: eine Aufgabe hat einen **Primärweg** (ihr natives Attribut, volle Belohnung) und
einen oder mehrere **Nebenwege** über andere Attribute (dieselbe Aufgabe lösbar, aber schlechter
gestellt — weniger Punkte oder langsamer). Das ist kein numerischer Grenzwert wie rho oder die
Pp-Abweichung, sondern eine Design-Linie: wo eine Disziplin ohnehin neu gebaut oder überarbeitet
wird, lohnt sich die Frage, ob eine einzelne, starre Erfolgsformel durch einen Primär-/Nebenweg-
Ansatz ersetzt werden kann, statt Spieler ohne das eine geforderte Attribut komplett auszuschließen.
Kein Auftrag, alle zwanzig Disziplinen deswegen anzufassen — nur ein Kriterium, das ab jetzt bei
jeder ohnehin anstehenden Rezept- oder Mechanik-Runde mitgedacht werden soll.

## Etappen- bzw. Strecken-Profile: Abweichung über den Satz, nicht je Strecke (Chris, 12.12.)

Chris wörtlich (12.12.): „Wichtig ist übrigens bei Time-Trailern, dass die Abweichung einzeln höher sein kann, beziehungsweise dass er eigentlich sogar gewünscht ist, weil wenn eine Bergetappe ist, dann würden ja andere Leute gewinnen, als jetzt beim klassischen Zeitfahren oder bei einer Sprintetappe etc. Und das soll sich halt auch zeigen. […] eine hügelige Etappe […] als würdest du durchs Bergische Land fahren, dann vielleicht auch eine Wüstenstrecke, wo es eher darum geht, […] man braucht eine gute Ausdauer und muss irgendwie aushalten. Dann Kopfsteinpflasterstrecken […] wo es dann auch jeweils irgendwie vielleicht nochmal auf einen anderen Wert ankommt. Natürlich weiterhin aus der Matrix, aber mit einer anderen Zusammensetzung. Und da musst du dann einfach darauf achten, dass es insgesamt die besten Leute jeweils immer gewinnen und nicht auf die Standardmatrix gerechnet. […] wenn es zum Beispiel 7 Strecken gibt, musst du halt die Abweichung der 7 Strecken nehmen und gucken, ob das passt und nicht so einzeln, weil ein Bergfahrer normalerweise nicht der klassische Time-Trial-Athlet ist.“

Regel daraus (gilt für Zeitfahren und sinngemäß für jede Disziplin mit gezogenen Strecken, Etappen oder Arenen):
- Jede Strecke hat ein **eigenes Profil**: dieselben zwölf Attribute, andere Zusammensetzung (Override auf tieferer Ebene nach Muster `lib/player-generator/spiel-eignung-overrides.ts`; die Matrix selbst bleibt gesperrt).
- **Pp-Abweichung ≤ 25 wird über den Satz aller Strecken geprüft** (gewichtet mit ihrer Ziehwahrscheinlichkeit) gegen die Matrixzeile, **nicht je Strecke**. Einzelne Strecken dürfen und sollen deutlich abweichen (Bergspezialist gewinnt die Bergetappe).
- **rho (≥ 0,75 in einem Spiel)** wird je Strecke gegen **das Profil dieser Strecke** gemessen: Auf jeder Etappe muss der für diese Etappe Beste vorn liegen. Zusätzlich muss über den Satz gelten: Wer nach Matrix insgesamt am besten ist, gewinnt im Mittel über alle Strecken am häufigsten.
- Mischung des Satzes und Profile stehen in einem Stempel (Regel-Stempel-Muster), Messwerkzeug misst je Strecke und als Satz.

## Format-Varianten je Spiel (Chris, 29.11.)

Das Format einer Disziplin wird **je Spiel** gezogen, nicht je Saison: zu Saisonbeginn, deterministisch aus Saison-Id, Spieltag und
Disziplin, alle Formate einer Disziplin gleich wahrscheinlich. Registry `FORMAT_VARIANTEN` (`lib/resolve/format-varianten.ts`): Spurt
Hürdenlauf / Hatz / HYROX, Hockey Feldspiel / Shootout, Breaking Tag-Team / Gauntlet, Basketball Mannschaftsspiel / Dreier-Shootout,
Gewichtheben Hantel-Duell / Die Schicht, Football Mannschaftsspiel / Goal-Line-Stand (Anschluss-Anleitung für weitere Formate in der Doku, Abschnitt 6). Stempel
`seasonState.formatVarianten` (Ziehung je Spiel plus Saison-Modus der Formate mit Solo), Abfrage nur `formatVarianteFuer(gameState,
disziplinId, matchdayId)` bzw. die Umschläge `spurtFormatUmschlag` / `basketballFormatUmschlag` / `footballFormatUmschlag` / `gewichthebenFormatUmschlag`; `hockeyModusFuer`, `breakingFormatFuer`
und `wertungsModusFuer` lesen die Ziehung. Erlaubt das gezogene Format den Saison-Modus nicht, gilt Team-Score (`formatErlaubtModus`). Achtung Gewichtheben: der Motor nimmt
ohne Eintrag Solo (`WM_HEUTE`), Team-Score reist deshalb ausdrücklich als `wertungsModus.gewichtheben`.
Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel (bis dahin `quelle: "standard"`, Umschlag und Eingabe-Hash
unverändert). Rückweg `OLY_FORMAT_VARIANTEN=aus`, Notbremse `=aus-sofort` (compose, Dockerfile, GHCR-Workflow). **Eine Marke überall**
(`formatAnzeigeFuer`, `lib/resolve/format-varianten-anzeige.ts`): Spielplan, Einsatzliste, Arena-Kopf, Endstand. **Ungleiche Kader** im
Shootout-Format: wer keinen Gegenüber hat, wirft trotzdem und zählt für den Team-Score, nicht für ein Solo-Duell (wie Hockey-Shootout und
Bühnen-Duelle); die Anzeige zählt „Duell i von n“ wie die Duell-Leiste, das Fenster ohne Gegner heißt „Ohne Gegner“. Doku:
`docs/design/format-varianten-bau-29-11.md`.
**Football Goal-Line-Stand (30.11.)** ist angeschlossen: Standard und Goal-Line 50/50, Solo-Duelle ueber den Saison-Modus des Stempels (wie Basketball-Dreier),
Umschlag `formatByDisciplineId.footballFormat = "goalline"` (nur im Format), PP-Regel und E1-Anker `goalline`/`goallineSolo`, Marke „Football · Goal-Line-Stand“.
Ein laufender Spielstand zieht Football erst ab dem naechsten Saisonwechsel mit. Doku `docs/design/football-goalline-bau-30-11.md` (Abschnitt 7).

## Spieldauer und Abspieltempo (Chris, 30.11., Dauer neu 26.12.)

**Ein Match dauert höchstens 3, eher 2 Minuten** (Chris, 26.12.; ersetzt „3 bis 5, Ziel etwa 4“ vom 30.11.) — das gilt bei vollem Kader (6): mit weniger Spielern ist ein Spiel entsprechend kürzer und wird nicht gestreckt; in jeder Format-Variante (Chris: „3-5 minuten
ein guter sweet spot … Mach mal 4 statt 6 minuten sonst sind die viertel im basketball auch super lang und man spult doch vor“).
**Die Abspielgeschwindigkeit ist überall gleich und natürlich:** keine Zeitlupe, um eine Disziplin auf Länge zu bringen („du sollst
sachen nicht zwanghaft langsamer abspielen“). Erlaubt bleibt nur, was ein zu schnelles oder kriechendes Bild auf natürliches Tempo
bringt (I-Spy/Eiskunstlauf gedehnt, Spurt/Zeitfahren gerafft; Maß Figurenhöhen je Sekunde, `scripts/miss-tempo-je-disziplin.mjs`).
**Alle Disziplinen ähnlich lang** (um 2 Minuten), und die Figuren bewegen sich überall mit normaler Geschwindigkeit — schneller nur,
wo sie logisch sprinten (Chris, 30.11.: „alle ähnlich lang machen, aber nicht künstlich verlangsamen oder beschleunigen“).
Zu kurz heißt mehr Inhalt, den man sieht (längere Route/Kurs, mehr Durchgänge, die sich unterscheiden), zu lang heißt kürzere
Abschnitte — beides mit Stempel und Neuabnahme (rho, Pp). Eine Spielpause (Viertel/Drittel/Halbzeit) hält das Spiel wirklich an.
Messen mit `scripts/miss-spieldauer-gebucht.mjs` (gebuchtes Format, alle k); Stand: `docs/design/spieldauer-alle-formate-30-11.md`.
**Spielzeit-Regel (30.11., `docs/design/lange-disziplinen-kuerzen-30-11.md`):** Basketball (Viertel 90 → 60 Sim-s, k=6 244 s), Gewichtheben (zwei statt drei Versuche je
Übung, k=6 292 s) und Spurt-Hatz (eine Zwischenwelle, k≥3 274 s, rho 0,868) sind gekürzt; Stempel `seasonState.spielzeitRegel` (`lib/resolve/spielzeit-regel.ts`, Abfrage nur
`spielzeitRegelFuer`), neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, Rückweg `OLY_SPIELZEIT=alt` / `aus-sofort`, Messhebel
`window.__arena.spielzeit(...)`. **Hockey kürzer ist seit 06.12. live** (#1924, 3 × 40 s, Torwart nach Güte, rho k=6 0,829, Pp 15,8/23,3; `docs/design/hockey-kuerzer-01-12.md` Abschnitt 9); PP-Referenz, C2- und E1-Anker für Basketball und Gewichtheben sind für „kurz“
neu abgeleitet (Variante `spielzeitAlt` hält die alten, Doku Abschnitt 6); Hatz zielt wieder am Bahnende.
**Dauer-Regel Stufe `neu2` (01.12., `docs/design/dauer-tdm-minidm-01-12.md`): TDM ist eine Serie aus DREI BIS FÜNF Gefechten** (Startaufstellungen Linien / Weite Linien / Keil, Zwischenstand-Tafel mit stehender Uhr,
gewertet nach gewonnenen Gefechten, bei Gleichstand K.o.-Bilanz; `seiten` der Buchung = Gefechtstand 3:0 / 2:1), k=6 **280 s** (Messpaarung; vorher 95), k=2 186 s, Liga-Mittel 230 s (p10 183, p90 295; 3 bis 5 Gefechte, Schwelle 60 Takte) (Stärkeabstand der Paarung, Doku Abschnitt 4); rho je Spiel 0,930 (vorher 0,910), Pp 12,5 bis 15,2.
Der Stempel `seasonState.dauerRegel` kennt jetzt `alt` / `neu` (Stand 30.11., TDM ein Gefecht) / `neu2` (plus TDM-Serie); ein gültiger Stempel `neu` bleibt bis zum nächsten Saisonwechsel, neue Saisons und neue Spiele bekommen `neu2`.
Weitere Disziplinen derselben Stufe tragen sich in `DAUER_NEU2_DISZIPLINEN` ein (`lib/resolve/dauer-nach-kadergroesse.ts`); Rückweg `OLY_DAUER_REGEL=neu` (neue Saisons ohne TDM-Serie) / `alt` / `aus-sofort`, Messhebel
`window.__arena.dauerBloecke("alt"|"neu"|"neu2")` und `tdmSerie(true|false)`. **Mini-DM unter `neu2` seit 06.12.** (#1931, lange Rollenrunden plus Finale, k=6 234 s in der App, `docs/design/dauer-minidm-01-12.md`); **TDM-Serie seit 06.12. 3 bis 7 Gefechte** (Kantersiege laufen bis zur Mindestdauer, #1928).
**Dauer Breaking und I-Spy (01.12., Chris 30.11., `docs/design/dauer-breaking-ispy-01-12.md`), ebenfalls Stufe `neu2`:** I-Spy zwei Hallen zu je 22 Zügen (k=6 264 s), Breaking Tag-Team zwei Kämpfe mit +20 % Schaden in Runde 2 (250 s), Gauntlet zwei Ketten (236 s); rho damals 0,848 / 0,927 / 0,879, Pp unter 25 (I-Spy-Stand seit 07.12. siehe nächster Absatz). `neu2` heißt seit dem Merge mit main: TDM-Serie plus Breaking plus I-Spy, eine Stufe, kein `neu3` (Stand 05.12.: kein Spielstand im Abbild trägt einen `dauerRegel`-Stempel, es trifft also keine laufende Saison). Fingerabdruck: GESAMT `126b919516b6` -> `5ead8b38384c`, bewegt sich NUR `spiele breaking`, `spieleBuehneGauntlet breaking`, `spiele i-spy` (je 1|7|42); der Stand davor steht als `DAUER-NEU 73f23fb9e64f` (9 Zeilen `.../dauer-neu`), der neue Gauntlet als `BREAKING-GAUNTLET-NEU2 910f1b54f9aa`, beide AUSSERHALB von GESAMT. Rückweg `OLY_DAUER_REGEL=neu` (neue Saisons ohne TDM-Serie, Breaking, I-Spy) bzw. `alt`.
**I-Spy-Knack unter `neu2` seit 07.12. (`docs/design/i-spy-rho-sym-07-12.md`):** Knack-Tempo zu 80 % aus dem Sub-Skill KOMBINIEREN (Matrixzeile), 20 % aus dem Weg, Exponent 2,75. rho je Spiel mit symmetrischer Aufstellung (`--gast-sortiert`, maßgeblich) 0,698 → **0,829** (Mittel 0,803, Paarungen 0,678 bis 0,878), Standard-Sonde 0,905, Pp 11,3 / 8,9, k=6 264 s. 35–40 % Weg geprüft und verworfen (n=48 Median 0,77, Mittel 0,76; Abschnitt 7). **`neu2` hat damit für I-Spy zwei Bedeutungen je nach Datum:** bis zum Deploy zwei Hallen mit altem Knack, danach zwei Hallen plus Knack vom 07.12.; eine schon `neu2` gestempelte Saison rechnet ihre offenen Spieltage ab dem Deploy neu (Stand Abbild 07.12.: kein Spielstand trägt einen `dauerRegel`-Stempel). `alt`/`neu` rechnen I-Spy bit-gleich wie vorher (`ISPY_KNACK_VOR_0712`, Schutzsummen `DAUER-NEU`/`DAUER-ALT` unverändert). Rückweg nur gemeinsam mit den zwei Hallen: `OLY_DAUER_REGEL=neu`; Vorschlag für einen Unterschalter im selben Stempel (nicht gebaut): Doku Abschnitt 8.

**Ausnahme Rundfahrt (Chris, 14.12.):** Die Zeitfahr-Rundfahrt mit größeren Strecken und Abschnitten darf bis **6:30** dauern (gewählte Variante B „Große Rundfahrt“, Plan 6:22: Zeitfahr-Etappe 1:00, Feld-Etappen 2:30 und 2:40, zwei Tafeln zu je 6 s). Gewählt auf der Entscheidungskarte zum Konzept `docs/design/strecken-abschnitte-14-12.md`. Die Ausnahme gilt nur für die Rundfahrt und erst mit dem Stempel `streckenAbschnitte`; für alle anderen Disziplinen gilt die allgemeine Dauer, keine Zeitlupe. Seit 20.12. (Stempel `zeitfahrenEtappenLaenge`, `docs/design/zeitfahren-etappen-laenge-20-12.md`): Siegerzeit Zeitfahren-Etappe etwa 1:00 bis 1:15, Feld-Etappe etwa 1:40 bis 1:50 (HUD-Zeit); das Feld wird nach der Spitze im Hintergrund zu Ende gerechnet, die Wertung bleibt gleich.

**Ausnahme Große Staffel (Chris, 15.12.):** „… eine riesige Strecke, die dann aber zum Beispiel 6 Minuten dauert.“ Die Staffel im Format „gross“ (ein Rennen je Liga mit allen 16 Teams im Rundkurs, Stempel `seasonState.staffelFormat`, `docs/design/staffel-gross-bau-18-12.md`) darf **bis 6 Minuten** dauern (Motor gemessen: Sieger 336 bis 369 s, letztes Team bis 408 s). Die Ausnahme gilt nur für dieses Format; für die Staffel im Vierer-Pod und alle anderen Disziplinen gilt die allgemeine Dauer, keine Zeitlupe.

## Breaking ist Folter, nicht Breakdance — nicht mehr nachfragen

Chris am 13.09., wörtlich: „breaking NICHT breakdance ist sondern ein foltern!!!! […] einer
schmerz zufügt der andere muss es aushalten dann ist wieder der andere dran bis einer aufgibt."
Eine Breakdance-Recherche wurde damals schon einmal gefahren und verworfen
(`docs/design/breaking-folter-zweikampf-praesentation-13-09.md` Abschnitt 0) — und ist am 26.09.
einem Konzeptreview-Agenten trotzdem ein zweites Mal passiert, weil der Name „Breaking" ohne
diesen Satz naheliegend nach Breakdance klingt. Jeder Agent, der an dieser Disziplin arbeitet,
recherchiert Folter-/Survival-Formate (Slap-Fighting, Kendo-Kachinuki, K.o.-Teamformate), nicht
Breakdance-Battles.

## Sicht-Wächter: Bild = Wertung (Chris, 13.12.)

**Jede Disziplin-Abnahme fährt die Sicht-Wächter** (`tests/arena-sicht-waechter.test.ts`, von Hand `npx tsx scripts/pruefe-sicht-waechter.ts`): Nähe (Akteur und Ziel bei Tackle, Sturz, Foul, Hilfe höchstens eine Körperlänge auseinander, in Rechnung und Bild), Blickrichtung (Figur schaut in ihre Bewegungsrichtung), Kamera (Akteur und Ziel im Bild, solange das Ereignis läuft), Weg (Läufer nie ohne Grund neben dem Weg). Neue Disziplin: eigene Spur anschließen und in einer eigenen Datei `tests/arena-sicht-waechter-<disziplin>.test.ts` über `echteRennen` eintragen (Aufteilung 21.12.); bekannte Fehler nur mit Grund in `ERWARTET_ROT`, nie als übersprungener Test. Die Große Staffel (16 Teams, Kamera der Arena) ist seit 18.12. angeschlossen (Eintrag `staffel-gross`, Saaten 11 bis 13; ein Kontakt außer Bild steht in `ERWARTET_ROT`). Alles Weitere: `docs/regeln/sicht-waechter.md`.

## Abnahme Zeitfahren = dieses Skript (Chris, 14.12.)

**Ein Befehl, immer dasselbe Paket** (Browser nur für die Bilder, daher unter `flock`):

`flock /tmp/oly-aufnahme.lock node scripts/abnahme-zeitfahren.mjs --gebiet=<hoellenschlund|frostpass|wuestenpfad|moorwald> --typ=<klassisch|flach|bergig|kopfstein|dirt> --saat=<n>`

Schalter: `--kontakt=neu|qa` (Standard `neu`, `qa` = Messhebel mit vielen Begegnungen, nur für Bild und Nähe; Kamera-Wächter dann nicht gewertet), `--gross` (vier feste Bilder zusätzlich bei 2560×1440), `--max-ereignisse=8`, `--ohne-bilder` (nur Spur, Wächter, Bericht, ohne Chromium), `--ohne-figuren` (keine Testfiguren), `--fingerabdruck-voll` (fährt zusätzlich `pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`, mehrere Minuten), `--name=`, `--ausgabe=`.

Das Paket liegt in `/mnt/project-files/abnahme/<datum>-<name>/`: `start`, `anstieg` (mittlere Steigung des Typs, sonst die Brücke), `mitte`, `ziel` bei 1920×1080; je **Körperkontakt** (Tackle `raus`, `sturz`, `abprall`, `anschieben`, `hilfe`, später `windschatten`, `heilung`) ein Bild kurz nach dem Ereignis; `bericht.md` und `bericht.json`. **Jede Interaktion steht als Zeile mit Akteur, Ziel, Abstand (Rechnung, Boden, Bild), Streckenposition beider in Prozent samt Differenz, Blickrichtung beider (gezeigt gegen Bewegung) und „beide im Bild“.** Ein Kontakt mit mehr als 2,0 m Rechnungsabstand ist eine FEHLER-Zeile und macht den Bericht ROT (Chris: ein Tackle bei 20 % Streckenabstand muss auffallen, Stichproben der Bilder allein reichen nicht). Der Bericht nennt außerdem Dauer (Rechen- und Anzeigesekunden), das Ergebnis der vier Sicht-Wächter (Nähe, Blick, Kamera, Weg, mit `ERWARTET_ROT`) und den Rennen-Fingerabdruck.

Zwei Datenquellen, bewusst getrennt ausgewiesen: die **Spur** (Node-Motor, feste Schritte 1/60 s, gerechnet, ohne Bild) und das **gezeigte Rennen** der Motor-Seite `battle-mode.html` (Live-Takt, mit Bild). Beide fahren dieselbe Saat, die Ereignisse stimmen aber nicht immer genau überein (gemessen am 14.12.: andere Zeiten, teils andere Zahl der Begegnungen); der Bericht nennt das als Hinweis, prüft beide Listen und liefert Bilder nur zum gezeigten Rennen. Ob das Live-Rennen und das gerechnete Rennen wirklich auseinanderlaufen, ist **offen** (Fund beim Bau des Skripts, nicht untersucht). Körperkontakte sind im echten Spiel selten (etwa einer je vier Saaten); wer ein Kontaktbild braucht, nimmt `--kontakt=qa`. **`--kontakt=qaabprall`** (14.12.): wie `qa`, aber jeder Rempler misslingt; das Skript hält das Rennen dann bei Ereignis+0,03 s und +0,13 s an und macht je Abprall zwei Bilder (`…-abprall.jpg` Aufprall, `…-abprall-taumeln.jpg` Taumeln). Anzeige des Abpralls: Angreifer taumelt 1,8 Anzeige-s (Neigung weg vom Getroffenen, Rückhüpfer, Treffer-Pose, Sternchen), weißblauer Stoßblitz, Einblender „ABGEPRALLT“, Kamera mittig auf beide. Reine Anzeige, Sperre 0,6 s und Wertung unverändert.

Grenzen: Der Wächter sieht Rechnung und Bildposition, keine Pixel; ob Gebiet, Start/Ziel, Berge und Figuren gut aussehen, entscheidet weiter die Sichtung der Bilder (PM-Checkliste, `ui-stil.md`). Nur Werkzeug: Wertung und Spielstand bleiben unberührt (Fingerabdruck GESAMT unverändert).

## Sonden messen symmetrisch (Gast-Modus sym, Standard seit 07.12.)

Beschluss der Projektleitung am 07.12. (`docs/design/sonden-gast-symmetrie-07-12.md`, Empfehlung 1). Ohne gesetzte Aufstellung stellt der Motor
bei Heim die besten n, bei Gast die ersten n im Array; die alten Sonden haben den Gast dadurch schwächer gemessen und rho geschönt. Im echten
Spiel stellen beide Seiten auf, die KI die Besten zuerst. Seither gilt:
- **Standard „sym“**: Gastkader je Disziplin wie die Heimseite nach Disziplinwert geordnet (`gastModusAusArgs`, `familieFuerGastModus` in
  `scripts/lib/rangtreue-messung.mjs`) in `miss-alle-disziplinen.mjs`, `pruefe-rangtreue-schranke.mjs` (CI), `baue-rangtreue-basislinie.mjs`,
  `miss-star-paartreue.mjs` (jetzt auch `--node`), `messe-arena-einfluss.mjs`, `miss-spurt-mischung.mjs`. **Rückweg auf die alte Sonde:
  `--gast-unsortiert`** (gleich `--alt-sonde`); `--gast-sortiert` nennt den Standard nur ausdrücklich. **Seit dem Stempel `gastRueckfall` (07.12.)
  stellt der Motor selbst symmetrisch auf** (`gastRueckfallReihe` in `arena-engine/51-01`); „sym“ misst damit dasselbe wie der Motor-Standard (nicht bitgleich: die Sonde sortiert das
  ganze Gast-Array, der Motor nur die Aufstellung; Spurt 24 Spiele 0,883 gegen 0,884, TDM gleich). `--gast-unsortiert` misst die alte Sonde
  nur noch, wenn zusätzlich der Messhebel `window.__arena.gastRueckfall("alt")` gesetzt ist (Skripte tun das noch nicht; Review 07.12.).
- Der Modus steht als Feld `gastModus` im Messcache-Schlüssel; alte Einträge treffen nie. Die Basislinie trägt `gastModus`, der Wächter
  bricht rot ab, wenn Basislinie und Messung verschiedene Modi haben (Wächter `tests/sonden-gast-modus.test.ts`).
- **Maßgebliche rho-Zahl je Disziplin** (`rhoJeSpiel` in `data/generated/disziplin-abnahme.json`, gespiegelt in `HUD_RANGTREUE_JE_SPIEL`,
  `lib/foundation/battle-arena/arena-hud-erlebnis.ts`, Test `tests/arena-hud-erlebnis.test.ts`): Median rho je Spiel über die Kader-Familie
  aus `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs <spiele> <disziplin> --node` **im Modus sym**, mit Spielzahl und
  Formatschaltern aus `rhoMessung.befehl` des Eintrags. Ausnahmen mit eigener Sonde: **TDM** (`miss-tdm-gefecht-abnahme.mjs`),
  **Battlefield** (`miss-battlefield-pod-ffa-abnahme.mjs`), **Mini-DM** (`miss-mini-dm-ffa-abnahme.mjs`); diese Pod-Sonden ziehen ganze Teams
  aus der Familie und benutzen den Gast-Rückfall der Duell-Sonde nicht. Die Spalte „alt“ (`--gast-unsortiert`) ist nur Vergleich.
- **Pp:** Der eingebaute Testkader von `einflussVon` ist in 18 von 20 Disziplinen schon nach Disziplinwert geordnet, dort ist sym
  eingabegleich. Nachmessen nur, wo sich die Reihenfolge ändert (Spurt, TDM, Spurt-Mischung). Stand: `docs/design/stand-aller-disziplinen.md`.

## Messcache (06.12., Backlog #24)

`miss-alle-disziplinen.mjs` (rho, je Disziplin und Kulissen-Variante) und `messe-arena-einfluss.mjs` (Pp, je Disziplin und Saatversatz) legen ihr Ergebnis unter einem Hash ab
(`scripts/lib/messcache.mjs`) und melden einen Treffer als `[Messcache] <disziplin>: AUS CACHE (Hash …)`. Ohne Änderung an den Modulen der Disziplin ist die Wiederholung in Sekundenbruchteilen da.
- **Hash** = Inhalte der Engine-Module EIGEN + CHASSIS + KERN der Disziplin (`moduleFuerDisziplin`; Module ohne Etikett immer dabei) + Rezept-/Gewichtsdateien (`battle-mode.rezepte.js`, `battle-mode.kulissen.js`, `official-discipline-weights.ts`, `spiel-eignung-overrides.ts`, `arena-kulisse.ts`, `reihenfolge.json`) + alle Messparameter (n, Saatversatz, Kaderfamilie als Inhaltshash, jeder `--`-Schalter, `OLY_FORM_MODUS`/`OLY_SEITE`/`OLY_KADER_FAMILIE`) + Motor (node/chromium, beim Node-Motor dessen Dateien und V8) + Versionsnummer des Messskripts und `rangtreue-messung.mjs`. Eine Änderung an einer **fremden** Disziplin bewegt ihn nicht; ein Kern- oder Chassis-Modul bewegt alle Disziplinen dieses Bereichs.
- **Rückfall auf die ganze Gesamtdatei** (Schlüssel bewegt sich bei jeder Engine-Änderung): Module und Gesamtdatei stimmen nicht Byte für Byte, unbekannte Disziplin, anderes Mockup-Verzeichnis (`OLY_SEITE`, vierter Aufrufwert).
- **Ablage:** `data/cache/messungen/<disziplin>/<hash>.json` im **Hauptarbeitsbaum** (über `git rev-parse --git-common-dir`), damit parallele Worktrees auf demselben Rechner teilen; gitignored; `OLY_MESSCACHE_DIR` überschreibt. Aufräumen: Ordner löschen.
- **Schalter:** `--cache-neu` (neu messen und überschreiben), `--ohne-cache` (weder lesen noch schreiben). **Wann `--ohne-cache`:** für die endgültige Abnahmezahl einer Engine-Änderung, die über ihre Modulgrenze hinauswirkt (Code einer Disziplin liest Code, der nur das Etikett einer anderen trägt; das Manifest ist eine Behauptung, kein Beweis), und wenn die Messskript-Logik geändert wurde, ohne die Versionskonstante hochzuzählen (`MESSSKRIPT_VERSION` im Skript).
- **Der Fingerabdruck der Wertung bleibt ungecacht** (er ist die Prüfung). Wächter: `tests/messcache.test.ts`.

## Bild = Wertung: Kontakte nur bei echter Nähe (Chris, 13.12.)

Chris wörtlich, 13.12.: „Die Interaktion kann ja nur stattfinden, wenn die Charaktere auch beieinander stehen. Das gilt ja auch für alles. Und ich dachte, du baust eine Simulation, wo das, was man sieht, auch das ist, was passiert und gewertet wird. Und ein Tackle ist ja nicht, ich kann dich vom Start jetzt wegtackeln, sondern […] beim Tackeln musst du da auch berechnen, wo die Figur steht.“ Anlass: Im Zeitfahren „rausgetackelt“ bei 24 % gegen 3 % Streckenposition (Aufnahme mit Messhebel `qa`, 48 m); die echte Regel ließ zudem bis 8 m (Brücke) bzw. 4 m zu.

Regel für **jede Interaktion in jeder Disziplin** (Tackle, Sturz, Platz machen, Tür zumachen, Anschieben, Hilfe, später Windschatten, Schutz im Kampf):
- Sie gibt es nur, wenn beide Figuren **in der Rechnung UND im Bild direkt beieinander** sind (gleiche Position unter einer Körperlänge, im Zeitfahren `ZF_KO.naeheM` = 1,4 Weltmeter; der Sicht-Wächter erlaubt in der Rechnung 2,0 m und im Bild eine Figurenhöhe) und der Angreifer sichtbar zum Opfer aufschließt (von hinten, schneller).
- **Messhebel dürfen nur Ergebnisse erzwingen, nie die Nähe aufweichen** (`bahnKontakt("qa")`, `"qa1"`, `"qa2"`, `"qa3"` liefern alle nur echte Nähe; die Zahl dahinter ist wirkungslos).
- **Spurt (23.12., F2):** Rempler im Hürdenlauf nur bei höchstens 1,4 m in Rechnung und Bild (Stempel `spurtTackleNaehe`, `lib/resolve/spurt-tackle-naehe.ts`, nur Spiele ab Stempel, Rückweg `OLY_SPURT_TACKLE_NAEHE=alt`). Die Versuchsrate steigt unter der Regel (30 statt 1,0), sonst gäbe es kaum Rempler: 40 Rennen alt 0,45 Versuche je Rennen (bis 6,5 m), neu 0,53 (höchstens 1,36 m). Mit echten Kadern viel seltener: Stichprobe mit einer Paarung aus dem Live-Stand (Spieltag 17) 0 Versuche in 60 Hürdenrennen (alt rund 1 je Rennen). In der Hatz gibt es keine Rempler, auch vorher nicht (keine Hürden, also kein Tackle-Fenster).
- **Spurt, Drängeln mit Wirkung (30.12.):** Chris: „spurt ist noch sehr statisch, man muss nicht auf seiner startlane bleiben sondern kannn auch drängeln und rangeln etc“. Stempel `spurtDraengeln` (`lib/resolve/spurt-draengeln.ts`, **nur neue Spiele**, Rückweg `OLY_SPURT_DRAENGELN=alt`), Hürdenlauf (Hatz siehe nächste Zeile, HYROX unverändert). Die Querlage ist gerechnet (Meter, Spuren 0,95 m, Engine `64-07`), die Anzeige zeichnet genau diese; gedrängt wird nur unter Gegnern mit höchstens 1,4 m Abstand, das ersetzt den alten Rempler. Durchsetzen Kraft 40/Qual 30/Entschlossenheit 30, Stehenbleiben Geschick 40/Wille 40/Gesundheit 20, Ausweichen Wahrnehmung+Geschick; jeder Versuch kostet Puste, ein Fehlversuch wirft den Angreifer zurück; eigener Zufallsstrom. Messen: `--spurt-draengeln=neu --ohne-cache` (`miss-alle-disziplinen.mjs`). Kontrolle 30.12. (24 Rennen): rho 0,899 (ohne 0,883), Pp 10 bis 13 (ohne 14 bis 15), rund 6 Zweikämpfe je Rennen mit 12 Läufern.
- **Hatz, Drängeln mit Wirkung (30.12.):** derselbe Stempel `spurtDraengeln`, nur neue Spiele. Je Welle eine gerechnete Aufstellung (Platz nach vorläufiger Note, vier Reihen quer, Engine `63-08`), gerauft nur unter Gegnern mit höchstens 1,4 m Abstand; die Folge geht von der Wellen-Note ab (abgedrängt 4 %, strauchelt 8 %, Foul 10 % Täter / 1,5 % Opfer, Fehlversuch 1,5 bis 2 %, jeder Versuch zusätzlich 0,6 % Kraft), eigener Zufallsstrom. Höchstens eine Rangelei mit Folge je Läufer und Welle. Das Bild zeichnet genau diese Lage. Kontrolle (24 Rennen, `OLY_DRG=neu` in `miss-spurt-hatz-rangtreue.mjs`/`messe-spurt-hatz-einfluss.mjs`): rho 0,842 (ohne 0,853), Pp 8,6/10,5 (ohne 9,0/10,3), rund 5 Zweikämpfe je Rennen mit 10 Läufern.
- Wächter: `tests/bahn-kontakt-zeitfahren.test.ts` („Echte Naehe“); jeder Eintrag des Kontakt-Protokolls trägt `abstandM`. Messung der Abstandsverteilung: `bahnKontaktStand().log` je Spiel.
- Folge für die Häufigkeit (Messung 13.12., 60 Spiele, Zeitfahren): Rempler 1,47 → 0,12, Rausschub 0,73 → 0,05, Lava-Sturz 0,40 → 0,00 je Spiel; Begegnungen insgesamt 9,0 → 6,5. Tackles sind seither seltene Ereignisse; mehr davon geht nur über mehr echte Engstellen oder dichtere Felder, nie über größere Abstände.
- **Dichtere Startfolge (Chris, 14.12.): Startabstand 3,0 → 2,0 s bei Streckenfaktor 1,7 statt 1,4** (Regel `dicht` im Stempel `zeitfahrenStrecke`, Rückweg `OLY_ZEITFAHREN_STRECKE=lang`). Der Abstand ist der Hebel für die Nähe, die Nähe-Regel bleibt (jetzt 1,4 m, #2225); die längere Strecke hält die Spieldauer bei 3:06 (mit 2,0 s und Faktor 1,4 wären es 2:47, unter der Mindestdauer). Messung 200 Spiele: gegnerische Kontakte 0,1 → etwa 1,75 je Spiel, größter Kontaktabstand 1,4 m, rho 0,914, Pp 14,5 / 14,0. Doku `docs/design/zeitfahren-startabstand-14-12.md`.
- Aufnahmen mit Ereignis: `scripts/suche-zeitfahren-kontakt-saat.mjs` findet eine echte Saat mit Begegnung, `AV_SAAT=<saat> AV_QA=neu` in `aufnahme-zeitfahren-tackle-13-12.mjs` filmt sie ohne Hebel.

## Kampf-Rollen in Mini-DM und Battlefield (Chris, 23.12.)

Chris, 23.12.: „Dann beim Team Deathmatch sowieso nebeneinander stehen, aber nicht alle auf einem Klumpen. Wenn es Heiler oder Fernkämpfer gibt, stehen die natürlich weiter hinten.“ und „Ja, das ist okay, aber wie ist es mit, ich sage mal so Assassinen-Types?“

- Nahkämpfer vorn, Fernkämpfer und Magier halten Abstand (Mini-DM: weichen aus), Heiler ganz hinten, Assassinen gehen auf die Hinterreihe. Battlefield: ein Nahkämpfer trifft nur die gegnerische Front, solange eine am Ort steht. Nahkampf zählt nur bei echter Nähe, Bild und Rechnung nutzen denselben Platz.
- Rollen wie im TDM (`tdmKoerperRolleVon`), Baustein `arena-engine/82-06-kampf-rollen.js`. Keine Heilung in Mini-DM und Battlefield (nicht gebaut).
- Stempel `seasonState.kampfRollen` (`lib/resolve/kampf-rollen.ts`), **nur neue Spiele**, Rückweg `OLY_KAMPF_ROLLEN=alt`, Messhebel `window.__arena.kampfRollen("an"|"alt"|null)` bzw. `--rollen=an|alt` in `scripts/miss-{battlefield-pod,mini-dm}-ffa-abnahme.mjs`.

## Mini-DM: Fallen, Schubsen, Warnen, Beute (28.12.)

Chris, 27.12.: „Es ist nicht einfach nur Stopp und die Zahlen gehen hoch, sondern wir simulieren hier ein echtes Wettessen. Das muss dir für alle Disziplinen klar sein.“

- Zwei Stachelplatten: ein Nahkämpfer stößt ein Ziel hinein, das Ziel kann sich fangen oder dagegenhalten, ein Müder tritt selbst hinein. Partner oder Freund warnt bzw. deckt vor dem Finisher. Zweimal je Runde fällt eine Beutekiste, zwei Holer zerren darum.
- Nur neue Spiele, Stempel `minidmFallen` (`minidmFallenFuer`), Rückweg `OLY_MINIDM_FALLEN=alt`, Umschlag `minidmFallen`, Baustein `arena-engine/82-08-minidm-fallen.js`; braucht die Kampf-Rollen (Orte). TDM unverändert.
- Messhebel `window.__arena.miniDmFallen("an"|"alt")`, Abnahme `node scripts/miss-mini-dm-ffa-abnahme.mjs 4 --node --rollen=an --fallen=an --pp=2`. Stand 28.12. (vier Events je Gruppe, zwei Ströme): rho je Runde 0,80 (ohne Fallen 0,80), Pp 6,8 und 6,1.

## Mini-DM: Wer beschossen wird, wehrt sich (02.01.)

Chris, 02.01.: „es gab einen Fernkämpfer, der wahrscheinlich schwächer war als andere, aber der konnte sich gut raushalten und hat einfach immer nur von hinten drauf geballert.“

- Nach zwei Treffern desselben Schützen geht der Getroffene vier Takte lang auf ihn los (Bild: „Jetzt reicht's!“). Wer niemanden in Schlagweite hat, nimmt eher einen unbedrängten Schützen. Ein Schütze mit Nahkämpfer im Nacken trifft 15 Punkte schlechter. K.o.- und Finisher-Punkte gehen nach Anteil am Schaden, Schaden zählt nur bis zum vorhandenen Stand.
- Nur neue Spiele, Stempel `minidmSchuetzen` (`minidmSchuetzenFuer`), Rückweg `OLY_MINIDM_SCHUETZEN=alt`, Baustein `arena-engine/82-16-minidm-schuetzen.js` (Stellwerte `MDS`); braucht die Kampf-Rollen. TDM unverändert.
- Messhebel `window.__arena.miniDmSchuetzen("an"|"alt")`, `--schuetzen=an|alt` in `scripts/miss-mini-dm-ffa-abnahme.mjs`. Stand 02.01. (6 Events je Gruppe, zwei Ströme): rho je Runde 0,80 (ohne 0,80), Pp 6,9 und 7,0. Fernkämpfer gewinnen 28 % statt 39 % ihrer Runden, schwache Fernkämpfer holen 112 statt 151 Punkte (schwache Nahkämpfer 135).

## Battlefield-Bund: Einnahme unter Gegenwehr, Bündnisse, Verrat (23.12.)

Gilt für den Pod mit fünf Orten (`domination5frei`) ab drei Teams. Baustein `arena-engine/82-07-battlefield-bund.js`, Stellwerte in `BFB_GRUND`.

- **Einnahme durch Überzahl:** ein Punkt wird auch eingenommen, wenn mehrere Teams dort stehen. Gewichtet wird Eignung mal Lebensbalken, die stärkste Seite braucht einen Vorsprung. Verbündete nehmen sich nichts weg. Umdrehen eines fremden Punkts 3 statt 6 Schritte, Punktelimit 245 statt 190, damit die Spieldauer bleibt. Dazu ein Abschlag auf überfüllte Orte bei der Wegwahl.
- **Bündnis:** führt ein Team deutlich, verbünden sich zwei nachliegende auf Zeit (höchstens zwei Pakte je Spiel). Verbündete greifen sich nicht an und jagen den Führenden. **Verrat:** ein Verbündeter kann den Pakt mit einem Stich brechen (Nahkampf nur bei echter Nähe). Verräter und Opfer verbünden sich in diesem Spiel nicht wieder.
- **Gezeigt = gerechnet:** Dauerzeile „BUND A + B gegen C“, Bund-Linie und zweiter Ring in Partnerfarbe, Ansage beim Bündnis, Kamera und Einblendung beim Verrat, beides unter den Höhepunkten. Rollenzeichen am Namensschild.
- Stempel `seasonState.battlefieldBund` (`lib/resolve/battlefield-bund.ts`), **nur neue Spiele**, Rückweg `OLY_BATTLEFIELD_BUND=alt`, Messhebel `window.__arena.battlefieldBund("an"|"alt"|null)` bzw. `--bund=an|alt` in `scripts/miss-battlefield-pod-ffa-abnahme.mjs`. Fingerabdruck unverändert.
- **Messung 23.12.** (k=2..6, zwei Saaten mit je 120 bzw. 150 Spielen je Größe): zwei oder mehr Teams mit 0 Punkten alt 9 bis 41 %, neu 0 bis 5 %. rho je Team neu 0,71 bis 0,83 (alt 0,67 bis 0,80), starkes Team gewinnt 79 bis 88 % (alt 77 bis 87 %), Pp-Abweichung 10 bis 11 (alt 8 bis 10).
- **Offen:** Verrat wirkt nicht über das Spiel hinaus (Chris 15.12.), Freundschaften beeinflussen die Partnerwahl noch nicht.

## Bester gegen Besten (Chris, 29.12.)

**Nur neue Spiele** (29.12., feste Regel „neue Regeln nur für neue Spiele“): laufende Spiele bleiben unverändert, auch beim Saisonwechsel.

> „wenn so Solo-Disziplinen gibt, wo Leute gegeneinander antreten [...] sieht immer noch so aus, als wäre es immer noch so, dass nicht die Besten gegeneinander antreten, sondern die Slots. Weil in der Vorschau steht so und so müsste es auf dem Feld auch sein.“

- **Gilt für:** Fechten, Tennis, Speed-Schach, Basketball (Dreier-Shootout), Hockey (Shootout). Rang i nach Eignung im Slot (ohne Form, Moral, Karten) trifft Rang i; Gleichstand: kleinerer Slot, dann Id; die Schwächsten der größeren Seite bleiben ohne Gegner.
- **Eine Funktion** (`lib/lineups/duell-paarung.ts`) für Feld (Aufstellungs-Umschlag, Feld `paar`), Vorstellungs-Tafel und Einsatzliste. Test `tests/duell-paarung-beste-gegen-beste.test.ts`.
- **Nicht betroffen:** Gewichtheben, Football, Breaking (der Platz trägt dort eine Rolle: Hebeplan, Position, Kette).
- **Stempel** `seasonState.duellPaarung` (nur Battle), nur neue Spiele, Rückweg `OLY_DUELL_PAARUNG=alt`.

## Wertungs-Fingerabdruck der Arena-Engine (aktueller Stand, ohne Verlauf)

`node scripts/pruefe-wertung-fingerabdruck.mjs --node` lässt die Wertung (alle Disziplinen, Spurt-Formate Hatz/HYROX, Saaten 1/7/42) über den Node-Motor
laufen und gibt je Zeile einen Kurz-Hash, dazu GESAMT und die Schutzsummen aus. Ohne `--node` rechnet es im Chromium (nur unter der Aufnahme-Sperre).
Dauer: einige Minuten, in den Hintergrund legen und nur das Ende lesen. Gegenproben: `--dauer-alt` (GESAMT mit Dauer-Regel `alt`), `--dauer-neu`
(Stufe `neu`, TDM ohne Serie), `--kontakt-aus`, `--kulissen-effekt=aus`.

**Aktuelle Sollwerte: `data/generated/wertung-fingerabdruck-soll.json`** (GESAMT, alle Schutzsummen außerhalb von GESAMT, alle Einzelzeilen).
Prüfen: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` (Exit 1 mit Liste der geänderten Zeilen).
Wer die Wertung absichtlich ändert, schreibt sie mit `--soll-schreiben` neu und nennt im PR die geänderten Zeilen. Der Verlauf aller früheren
Stände steht in `docs/CLAUDE-ALT.md`; hier steht nur der aktuelle Stand und die Rückwege.

**Regel:** Eine reine Anzeige-Änderung (Zeichnen, HUD, Interpolation, Kamera, Effekte, Bilder auslagern, `public/mockups/battle-mode.engine.js`)
darf GESAMT NICHT verändern; weicht er ab, hat die Änderung die Wertung berührt. Neue Felder an Läufer-/Spielerobjekten verschieben ihn ebenfalls:
Vorher-Werte stattdessen in einer WeakMap bzw. in modulweiten Arrays halten (Muster: Render-Interpolation `viSchnappschussKF`).

**Schutzsummen außerhalb von GESAMT = geschützte Rückwege.** Jede abgelöste Regel bleibt als eigene Summe bit-genau prüfbar; Rückweg ist je ein
Schalter nur auf dem Server (compose + `deploy/hetzner/.env`), Stempel im Spielstand, Notbremse `aus-sofort` bzw. `…-sofort`:

| Schutzsumme | Rückweg-Schalter | Stempel im Spielstand |
|---|---|---|
| CLIMBING-STANDARD (Canyon-Vorgängerformat) | `OLY_CLIMBING_FORMAT=standard` | `seasonState.climbingFormat` |
| CLIMBING-ROUTE-KURZ (eine Canyon-Wand) | `OLY_CLIMBING_ROUTE=kurz` | `seasonState.climbingRoute` |
| BATTLEFIELD-ORTE3 / BATTLEFIELD-D5 | `OLY_BATTLEFIELD_FORMAT=alt` bzw. `=domination5` | `seasonState.battlefieldFormat` |
| HOCKEY-TORWART-ALT | `OLY_HOCKEY_TORWART=alt` | `seasonState.hockeyTorwart` |
| HOCKEY-ROLLEN-ALT | `OLY_HOCKEY_ROLLEN=alt` (`alt-sofort`) | `seasonState.hockeyRollen` |
| HOCKEY-SHOOTOUT | `OLY_HOCKEY_MODUS=feld` | `seasonState.hockeyModus` |
| BASKETBALL-PUSTE-ALT / BASKETBALL-DEFENSE-ALT | `OLY_BASKETBALL_REGEL=puste` (`puste-sofort`) | `seasonState.basketballRegel` |
| BASKETBALL-RANG-ALT (Regel „rang“ 07.12. → „defense“) | `OLY_BASKETBALL_REGEL=defense` (`defense-sofort`) | `seasonState.basketballRegel` |
| BASKETBALL-DREIER, GEWICHTHEBEN-SCHICHT, FOOTBALL-GOALLINE | `OLY_FORMAT_VARIANTEN=aus` | `seasonState.formatVarianten` |
| BREAKING-GAUNTLET | `OLY_BREAKING_FORMAT=alt` | `seasonState.breakingFormat` |
| EIN-MASS-ALT | `OLY_WERTUNG_EIN_MASS=alt` | `seasonState.wertungEinMass` |
| WERTUNGSMODUS-ANDERS / WERTUNGSMODUS-HEUTE | `OLY_WERTUNGSMODUS=aus` | `seasonState.wertungsModi` |
| TDM-GEFECHT, TDM-GEFECHT-ALT, MINI-DM-FFA, MINI-DM-FFA-ALT | `OLY_KAMPF_REGEL=alt` | `seasonState.kampfRegel` |
| GAST-RUECKFALL-ALT (Gast ohne Aufstellung: besten n wie Heim, 07.12. → erste n im Array) | `OLY_GAST_RUECKFALL=alt` (ab dem nächsten Spieltag; die neue Regel selbst greift im laufenden Spielstand erst ab Saisonwechsel) | `seasonState.gastRueckfall` |
| TDM-EINZEL, DAUER-NEU, BREAKING-GAUNTLET-NEU2, DAUER-ALT | `OLY_DAUER_REGEL=neu` bzw. `alt` | `seasonState.dauerRegel` |
| TDM-SERIE-ALT (TDM-Format „Respawn“ 13.12.: Hauptformat 4:00 mit Rückkehr nach 5 s; Rückweg ist das Best of 3 bzw. das Einzelgefecht von vorher, Zeichen für Zeichen; Registry `FORMAT_VARIANTEN.tdm`, Abfrage `formatVarianteFuer`; laufender Spielstand erst ab dem nächsten Saisonwechsel) | `OLY_TDM_FORMAT=alt` (Notbremse `alt-sofort`) | `seasonState.tdmFormat` |
| SHOWCASE-ALT (Talentshow „Doppelbühne“ 18.12., Scheibe S2: je Runde ein Act jedes Teams gleichzeitig auf der Bühne, Publikum-Gunst als Balken, Ensemble/Helfer als Tendenz nach Attributen; Rückweg ist die alte Talentshow mit den Acts nacheinander, Zeichen für Zeichen; Server-Vorgabe `alt` bis Chris nach der Messung freigibt; laufender Spielstand erst ab dem nächsten Saisonwechsel) | `OLY_SHOWCASE=alt` (Notbremse `alt-sofort`/`aus-sofort`) | `seasonState.showcaseRegel` |
| FECHTEN-PLANKE-ALT (Fechten „Planke mit Wortgefecht“ 15.12., Scheibe 1: Front, Durchgänge, Wortgang mit ±10 Punkten Trefferchance; Rückweg ist die Treffer-Treppe mit Mensur, Zeichen für Zeichen; Fingerabdruck unverändert, weil nur der Umschlag „planke“ die Regel einschaltet; laufender Spielstand erst ab dem nächsten Saisonwechsel; Server-Standard `alt` bis zur Freischaltung) | `OLY_FECHTEN_PLANKE=alt` (Notbremse `aus-sofort`) | `seasonState.fechtenPlanke` |
| JURY-ALT (Jury-Baustein 15.12., Scheibe A6: fünf Juroren, beste und schlechteste Note fallen weg, drei mittlere zählen; Rückweg ist die alte Jury mit drei Juroren, jede Note zählt; **Standard aus**, kein Motor angeschlossen, Fingerabdruck unverändert; Rechnung `lib/resolve/jury-wertung.ts`, Abfrage `juryParameterFuer`; laufender Spielstand erst ab dem nächsten Saisonwechsel) | `OLY_JURY=alt` (leer = alt, `an` schaltet ein) | `seasonState.juryRegel` |
| SCHUB-DUELL-ALT (Schub- und Zug-Duell-Baustein B9, 18.12., Scheibe A8: Balken mit Griffen, abnehmendem Faktor und Totzone, `lib/resolve/schub-duell.ts`; Rückweg ist „kein Schub-Duell“; **Standard aus**, kein Motor angeschlossen, Fingerabdruck unverändert; Abfrage `schubDuellRegelFuer`; laufender Spielstand erst ab dem nächsten Saisonwechsel) | `OLY_SCHUB_DUELL=alt` (leer = alt, `an` schaltet ein) | `seasonState.schubDuellRegel` |
| ZEITFAHREN-STRECKE-ALT, ZEITFAHREN-DICHT (Startabstand 2,0 s und Strecke Faktor 1,7, 14.12.; Motor-Vorgabe ohne Umschlag bleibt „lang“, GESAMT unverändert) | `OLY_ZEITFAHREN_STRECKE=alt` bzw. `=lang` (Stand bis 14.12.) | `seasonState.zeitfahrenStrecke` |
| BAHN-KONTAKT-NEU (Zeitfahren: Begegnung, Rausschub mit Wiedereinstieg, Lava-Sturz, Support-Impact; H4b, 13.12.; die Motor-Vorgabe ohne Umschlag bleibt „alt“, GESAMT unverändert) | `OLY_BAHN_KONTAKT=aus` (Notbremse `aus-sofort`) | `seasonState.bahnKontakt` |
| STAFFEL-FORMAT-ALT (Große Staffel 18.12., Anschluss A: ein Rennen je 16er-Liga statt Vierergruppen, Leiter 4,5 bis 0,5, Bilanz nach Vierteln; **Server-Standard AN seit 20.12.** (compose `OLY_STAFFEL_FORMAT:-gross`, im Code ohne Schalter weiter `alt`; 16er- und 20er-Ligen, im 40er-Spiel zwei Rennen mit je 20 Läufern); laufender Spielstand erst ab dem nächsten Saisonwechsel; Fingerabdruck unverändert, weil nur Pods mit mehr als vier Kadern den Gross-Motor nehmen) | `OLY_STAFFEL_FORMAT=alt` (Notbremse `alt-sofort`) | `seasonState.staffelFormat` |
| TAKESHI-KURS-ALT / TAKESHI-KURS-LANG | `OLY_TAKESHI_KURS=alt` bzw. `=lang` | `seasonState.takeshiKurs` |
| TAKESHI-POOL (Pool-Disziplin, Scheibe 3b 18.12.: **Standard aus**, nur der Wert `pool` schaltet ein, jeder andere Text = alt; Rechen-Kern `tkPoolRennen` noch nicht ans Rennen angeschlossen, Fingerabdruck und Eingabe-Hash unter „alt“ bitgleich; `docs/design/takeshi-iso-bau-18-12.md`) | `OLY_TAKESHI_POOL=alt` (Notbremse `alt-sofort`) | `seasonState.takeshiPool` |
| BUEHNE-INHALT-ALT | `OLY_SHOWCASE_FORMAT=alt`, `OLY_WETTESSEN_FORMAT=alt`, `OLY_SPEED_SCHACH_FORMAT=alt` | `seasonState.showcaseFormat` / `wettessenFormat` / `speedSchachFormat` |
| SPIELZEIT-ALT | `OLY_SPIELZEIT=alt` | `seasonState.spielzeitRegel` |

Die Stempel-Module liegen unter `lib/resolve/` (z. B. `climbing-route.ts`, `hockey-rollen.ts`, `dauer-nach-kadergroesse.ts`); Abfrage immer über die
`…Fuer(gameState)`-Funktion des Moduls, nie über die Variable. Messhebel im Browser/Node-Motor: `window.__arena.<regel>("alt")` (z. B. `dauerBloecke`,
`climbingRoute`, `takeshiKurs`, `spielzeit`). Jede abgelöste Regel trägt eigene C2-/E1-Anker-Varianten (`…Alt`), damit PP- und Ergebnis-Skala je Regel stimmen.

**Climbing-Format „Canyon“ ist LIVE (18.11., Motor-Vorgabe `climbingFormat:"canyon"`):** GESAMT rechnet Climbing im
Canyon. Das alte Format bleibt als Rueckweg geschuetzt: das Skript gibt nach GESAMT drei eigene Zeilen
`spiele climbing/standard 1/7/42` und eine eigene Summe aus — **nicht in GESAMT**: `CLIMBING-STANDARD 164b3d846334`
(Zeilen `58b9222c223b`/`b2b7c6e4bfbc`/`d26ad5352068`, die alten `spiele climbing`-Zeilen). Abschalt-Schalter
`OLY_CLIMBING_FORMAT=standard` (deploy/hetzner/.env, compose reicht ihn an Container und Build-Arg
`NEXT_PUBLIC_OLY_CLIMBING_FORMAT`): ab dem naechsten gewerteten Spieltag wieder das alte Format; gebuchte Spieltage
behalten ihr Format (Wechselliste `seasonState.climbingFormat`, `lib/resolve/climbing-format.ts`). Das Format reist im
Kader-Umschlag (`formatByDisciplineId.climbing`) zu Host, Chromium-Runner und Node-Motor (gezeigt = gebucht) und steht im
Eingabe-Hash des Vorlaufs. `node scripts/pruefe-wertung-fingerabdruck.mjs --node` rechnet denselben Abgleich ueber den
Node-Motor (ohne Chromium, ohne Aufnahme-Sperre); `scripts/miss-alle-disziplinen.mjs --node` ebenso fuer rho. Details:
`docs/design/climbing-canyon-live-18-11.md`, `docs/design/climbing-canyon-bau-18-11.md`.

**Climbing-Route „lang“ (Chris, 30.11.): keine Zeitlupe, das Klettern dauert laenger.** „Du sollst Sachen nicht zwanghaft langsamer abspielen! Die Geschwindigkeit
vom Abspielen soll ueberall gleich sein, das Klettern muss dann laenger gehen.“ Die Canyon-Bremse 1,7 und der Zeitraffer nach dem ersten Ziel sind weg; die Route
laeuft ueber **drei Gebiete (Canyon, Eisfall, Halle)** mit Seilbruecke und Abseilen dazwischen, die Kamera folgt der Spitze. Zielband der Spieldauer seit 30.11.:
**Baustand vor dem 26.12. (neue Dauer oben): 3 bis 5 Minuten, Ziel etwa 4, Massstab der volle Kader k=6 bei etwa 240 s** (kleinere k duerfen kuerzer sein, werden nicht gestreckt; Tempo 1,0 in allen Gebieten, Gesamtlaenge ueber die Geometrie). Die Route steht im Spielstand (`seasonState.climbingRoute`, je Saison: neues Spiel
„lang“, laufender Spielstand ab dem naechsten Saisonwechsel), reist im Kader-Umschlag (`formatByDisciplineId.climbingRoute`) und im Eingabe-Hash; Rueckweg
`OLY_CLIMBING_ROUTE=kurz` / Notbremse `aus-sofort` (nur Server). Die E1-Anker der kurzen Route stehen unter `duellRouteKurz`. Doku `docs/design/climbing-lange-route-30-11.md`.

**Climbing „Mauersturm“ (30.12.): seit 31.12. an für neu angelegte Spiele** (Chris nach dem Film: „vie lbesser ist ok“). Chris, 30.12.: „3 + 4 oder 5 könnte ich mir vorstellen“, „mauersturm aber muss ja auch 2v2 bis 6v6 laufen“ und
„mauersturm braucht dann aber gute interaktion zwishcen den spielern, und dass die sich überlegen was könnte man auf den gegner drauf schmeißen oder so sonst wärs auf dauer doch lnagweilig. vllt noch das alle an einem seil bauen?“
**Zwei Burgen (Chris, 30.12., ersetzt ein Seil je Durchgang mit Seitentausch):** „was wenn wir 2 burgen machen die parallel bestiegen werden?“, „oben stehen "NPCs" oder die schiris oder so“, „je 2 oder 3 stück“, „und die werfen gleichmäßig die hindernisse runter“,
„die könntne bestochen werden“, „wir machen einfach 2 Burgen, weil dann können die parallel klettern und sich gegenseitig helfen … einer aus dem eigenen Team steht oben beim Gegner, das ist einer von den Slots“.
Motor `arena-engine/64-11-climbing-mauersturm-motor.js` (Zahlen in `MS_P_STANDARD`):
- **Zwei Burgen, ein Lauf von höchstens 90 s**, beide Teams klettern gleichzeitig 12 m. Je Team steht **ein** Spieler oben auf der Burg des Gegners (der beste Werfer, `werferMix`, automatisch), alle anderen klettern an einem Seil
  (2v2: 1 klettert, 1 wirft; 6v6: 5 klettern, 1 wirft). Seil = Kette, Nachbarn höchstens 3 m; wer oben ist, zieht den Nachbarn darunter hoch. Ergebnis je Seite = Summe der Höhenmeter der Kletterer.
- **Schiris** (neutral, je Burg 0 bei 2 je Seite, 1 bei 3/4, 2 bei 5/6): beide Burgen bekommen zur selben Zeit denselben Wurf (Stein, jeder vierte ein Fass) auf denselben Seilplatz mit demselben Zielfehler.
  **Bestechung** ist nur ein Haken (`msBestechen`, Ereignis `gunst`, `gunstWirkung` 0).
- **Werfer:** Vorrat Stein 12 + 2 je Kletterer, Öl/Fass/Bienen/Balken je 1 + Anteil; alle allein (kein Wurf zu zweit mehr), Balken mit doppelter Bedenkzeit; kluge Wahl wie bisher (Anteil 0,2 + 0,7 × Awareness). Mehr Kletterer = schnelleres Nachladen. Seil kappen (verboten; Rot kostet 2 Teammeter) und Leiter bleiben.
- **Antworten:** warnen, ausweichen, Schild, halten, Räuberleiter, zurückwerfen (nur Stein des Werfers, ab 8 m). Kontakte nur bei Nähe, mit Abstand im Protokoll `{t, burg, art, a, z, b, ax, ay, zx, zy, abstand}`; Zustand `MS.burgen[b]`.
- **Solo-Wert/Impact** (nur Rangfolge): Kletterer 0,3 × Höhe + eigene Kletterarbeit + Restzeit + Zug + Halt + Hilfe. Werfer: 0,85 × Kletterer-Schnitt × (sein Klettertempo / Schnitt)² („so viel wert wie ein gleich guter Kletterer“) × (1 + 0,25 × Abweichung seiner Wurfleistung aus verhinderten Metern und Treffern).
Stempel `seasonState.climbingMauersturm` (`lib/resolve/climbing-mauersturm.ts`, `climbingMauersturmFuer`): nur neue Spiele, laufende Stände bleiben beim alten Climbing;
Rückweg `OLY_CLIMBING_MAUERSTURM=aus`, Notbremse `=aus-sofort`. `MAUERSTURM_BUEHNE_GEBAUT=true` seit 31.12.;
Sonden: `__arena.bahnFlags({climbingFormat:"mauersturm"})`, Messung `scripts/miss-mauersturm.mjs` (voller Lauf offen). Noch offen nach dem Einschalten: voller Messlauf (rho, Pp; nur mit Chris' Ja), PP-/Ergebnis-Anker auf Höhenmeter, Zurufe, Verletzung ins Verletzungssystem.
**Abstimmung Zwei Burgen (30.12.):** Tempo-Mischung nah an der Matrix (0,24/0,12/0,15/0,14/0,12/0,08/0,08/0,07), `tempoFaktor` 0,66 (+0,015 je Kletterer über 1). Bei 2 gegen 2 Wurfwirkung × 0,35 (`einzelWurf`, hielt sonst die Pp-Schranke nicht).
Nur Kleinmessung (rho 24 Spiele × 5 Kader; Pp n=12, 1 Kader, zwei Saatstämme, bei k=2 n=36): rho 0,78 / 0,77 / 0,83 / 0,88 / 0,90 für 2 bis 6 je Seite; Pp 13/20, 23/16, 10/8, 7/11, 13/9; oben kommen 34 bis 37 % aller Figuren an (2v2 rund 22 %).
Der volle Lauf ist offen (braucht Chris' Ja). Zurückwerfen ist selten (< 0,3 je Spiel).

**Climbing-Wertung (01.01.).** Chris, 01.01.: gute Spieler sollen in jeder Disziplin verlässlich die hohen Punkte bekommen; Kletterer und Werfer sind
bei den Punkten gleichberechtigt, jeder muss bei überragender Leistung 5 Spielerpunkte erreichen können. Die Bühne (#3845, reine Anzeige) hatte die
Rangfolge versehentlich auf „Höhe + 3 × Treffer + Halten“ gestellt: der Werfer war in 76 % der Fälle Bester seines Teams. Stempel
`seasonState.climbingWertung` (nur Mauersturm, auch laufende Stände ab dem nächsten Spieltag), Rückweg `OLY_CLIMBING_WERTUNG=alt`.
Unter „neu“: Rangfolge nach `msWert`, Werfer `werferAnteil` 0,9 / `werferGleich` 1 / `werferSpanne` 0,5, Läuferpunkte absolut (`msWert` × N / 30)
statt Rang im eigenen Duell. Kleinmessung (`miss-mauersturm.mjs --spiele=24 --pp=12`, `--wertung=alt` zum Vergleich), 2 bis 6 je Seite:
rho 0,45/0,23/0,22/0,42/– (alt) gegen 0,76/0,80/0,82/0,85/0,89 (neu); Pp neu höchstens 24,2. Teamstände (Höhenmeter) unverändert.

**Veraltete Arena-Vorschau wird neu aufgesetzt, der Spieltag haengt nie (20.12., Fund aus der Live-Messung am Abbild „CF new“, Spieltag 11).** Mit dem ersten Spieltag nach Oeffnung des Saisonmitte-Fensters laeuft der KI-Fensterlauf im Hintergrund und tauscht Spieler zwischen den Kadern, waehrend der Vorlauf (Chromium) noch mit dem alten Stand rechnet. Der Eingabe-Hash divergiert, der erzwungene zweite Vorlauf sieht die neuen Kader, die KI-Aufstellungen nennen aber noch Gegangene (`Missing discipline score`, Vorschau `missing_scores`) — frueher endete der Auto-Run dann ohne Buchung und ohne Sperrgrund. Jetzt setzt sich `runLocalMatchdayAutoRun` in diesem Fall bis zu `MAX_NEU_AUFSETZEN` (3) Mal neu auf (KI-Aufstellungsschritt ersetzt veraltete Entwuerfe, danach Vorschau, Vorlauf, Buchen); ist die Grenze erreicht, steht `resolve_status:<status>` als Sperrgrund. Wertung und Eingabe-Hash unveraendert. Test `tests/arena-vorschau-veraltet-neu-aufsetzen.test.ts`. Offen: `kickoffArenaMatchdayApply` (Buchung aus der Buehne) hat dieselbe Ursache, scheitert dort aber laut (`failed`), nicht still.

## Hockey: Bully und Blickrichtung (Chris, 30.12.)

- Wörtlich: „die stehen biem sprungball und bully auch noch falsch da stehen doch immer 2 leute gegenüber“, „der eishockey schläger wird manchmal falsch ru mgehalten“, „ich habe das gefühl du nutzt nur 4 statt 8 richtungen“.
- Bei jedem Anspiel stehen sich zwei Center Gesicht zu Gesicht gegenüber, die übrigen in ihrer Hälfte; der Puck fällt sichtbar, dann läuft das Spiel. Reine Anzeige (`61-32`, `hkBuTakt`): die Ticks werden angehalten, nicht verändert.
- Hockey zeichnet acht Richtungen; der Schläger richtet sich immer nach der gezeichneten Richtung.

## Nur die neuen Fassungen (Chris, 30.12.)

Wörtlich: „bitte keine alten disziplinen mehr verbessern NUR die aus den neuesten mockups!“ und „bitte prüfe wo noch alte visuals für die diszis verwendet werden und deaktiviere diese, NUR die neuen mockups“.

- **Gewichtheben:** Das Hantel-Duell ist stillgelegt (`stillgelegt` in `FORMAT_VARIANTEN`): es wird nicht gezogen, ungespielte Spieltage wechseln beim Laden auf „Die Schicht“, gebuchte bleiben abspielbar. Rückweg `OLY_GEWICHTHEBEN_HANTEL=an`. Das Tauziehen kommt als weiteres Format in die Ziehung.
- **Testansicht** (`arena-testansicht-formate.ts`): jede neue Fassung eines neuen Spiels gehört dort hinein.
- **Mockup-Seite** (`battle-mode.html` direkt): zeigt die neuen Fassungen. Aufnahmen per Skript hängen `?neu=1` an, sonst bleibt der automatisierte Browser auf dem Motor-Grundstand (Sonden, Messungen). Große Staffel und Rundfahrt gibt es dort nicht; dafür Testansicht oder echte App nehmen.

## TDM: schneller fallen und gesammelt zurückkehren (Chris, 30.12.)

Chris, 30.12., wörtlich: „wenn das schwächer team immer einzeln gekillt wird kann das passieren Dann sollen die sich sammeln bevor sie rein gehen Spawn Camping ist ja auch verboten“.

- Stempel `tdmFaellt` (Rückweg `OLY_TDM_FAELLT=alt`) und `tdmSammeln` (Rückweg `OLY_TDM_SAMMELN=alt`), nur neue Spiele. Baustein `arena-engine/82-12-tdm-fallen-sammeln.js`.
- Fallen: Lebensvorsprung über dem Schnitt x0,25, Wucht-Vorsprung x1,3, Deckung 2, Grundleben 85. Eigene PP-Anker (`scripts/werte-tdm-respawn-anker.ts --faellt`).
- Sammeln: in Unterzahl oder bei 3 Ausschaltungen Rückstand, höchstens 4 Takte (10 s), nicht in den letzten 30 s. Sammelnde und frisch Zurückgekehrte werden nicht angegriffen. Nach 5 Takten ohne Treffer gehen die Angreifer direkt auf ihr Ziel (gegen gegenseitiges Zurückweichen).
- **Pp ≤25 nicht eingehalten, vorher wie nachher, Schlussmessung offen** (30.12., kleiner Lauf, zwei Saatstämme): 6 gegen 6 vorher 52,1 / 42,8, nachher 36,7 / 65,8; 3 gegen 3 vorher 68,0 / 39,8, nachher 42,1 / 34,1. Sonde: `scripts/miss-tdm-fallen-sammeln.mjs`.
- Stempel `tdmAnteile` (Rückweg `OLY_TDM_ANTEILE=alt`), nur neue Spiele, wirkt nur mit `tdmFaellt`: Deckung 3,5 (statt 2), Lebensvorsprung x0,4 (statt 0,25), Grundleben 70 (statt 85). Grund: Spirit und Health zählten deutlich unter der Matrix (7,4 statt 12, 15,6 statt 20 %). Chris, 30.12., zur Anpassung: „Nur wenn du das mit anderen diszis bisschen tauschen kannst dass es sauber 100 überall ergibt“. Nachmessung offen.

## TDM: Einlauf und Kamera zum Kommentar (Chris, 31.12.)
Die Figuren laufen sichtbar durch ihr Tor in die Arena und stellen sich auf, nur wenige Sekunden, kein langes Intro; redet der Kommentar über eine Figur, sieht man sie.
Nur Anzeige: Einlauf `arena-engine/82-13` (8 s mit „Kampf!“, nah an beiden Toren, dann Totale; überspringbar, nicht in der Schnellsimulation und nicht ab Tempo 2×, Rückweg `tdmeinlauf=alt`), Kamera `arena-engine/82-14`
(`tdmKommentarBlick({id,figur,t,dauer})`, gelbes Namensschild für die Dauer des Satzes, Schwenk 1,5 s vor dem Satz, höchstens alle 6 s; Ausschaltung, Verletzung, Karte und Falle haben Vorrang).
