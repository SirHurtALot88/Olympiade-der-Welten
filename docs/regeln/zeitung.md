# Der Arenabote (Liga-Zeitung)

Konzept: `docs/design/arenabote-dynamisch-23-12.md`. Code: `lib/zeitung/`, `app/foundation/zeitung/`, `/api/zeitung`. Reine Anzeige, kein Regel-Stempel.

## Chris, wörtlich (23.12.)

- „sollte nicht schon eine nach dem draft kommen und die highlights hervorheben?“ (24.12.)
- „das soll jetzt nicht auf jedes Team zugeschnitten sein, sondern das muss ja für alle gleichermaßen passen.“
- „Vielleicht dann auch nicht nur Fox pausiert wegen einer Depression, sondern wie war denn die Leistung? Ist das so ein Leistungsträger im Team, dass man so ein Gefühl für die Spieler bekommt“
- „Apropos Gesicht, da solltest du wahrscheinlich auch mal die Profilbilder dann von den Spielern zeigen, wenn es um die geht. Selbst wenn es erstmal nur klein ist oder so. Also bei der Zeitung.“
- „Können wir die Zeitung in so einem Paperwhite machen mit schwarzer Schrift? […] so ein gräuliches und dann schwarz drauf geschrieben, als wäre es so eine echte, richtige Zeitung. Das kann auch sogar am Rand noch quasi wirklich so aussehen wie eine Zeitung, die dann da vor dir liegt.“

## Regeln

- **Eine Zeitung für alle:** keine Zusatzpunkte, Pflichtplätze oder Markierungen für Klubs von Menschen; die Ausgabe hängt nicht vom Leser ab. Privat bleiben Pläne, Merklisten, Summen und Kassen. **Ausnahme (Chris, 28.12.: „ja ist erlaubt“):** ein abgegebenes Kaufangebot darf durchsickern, auch von Menschen, nie mit Summe (Presse P2, unten).
- **Gespielte Liga** = jede Liga mit mindestens einem Menschen. Eine Liga: Kasten „Aus Liga n“ unter der Tabelle. Beide: zwei kurze Tabellen, Meldungen wechseln sich ab.
- **Eingefroren** (`seasonState.zeitungsArchiv`, `lib/zeitung/archiv.ts`): beim Spieltagswechsel, nur laufende Saison, fährt nicht zum Browser. Halbzeit erst einen Spieltag später, Schlussausgabe nie. Bausteine dürfen für alte Ausgaben nie vom heutigen Kader ausgehen.
- **Wer ist das?** `einordneSpieler` (`lib/zeitung/einordnung.ts`) für jede Meldung über Spieler, auch im Ausland; nur gebuchte, öffentliche Werte.
- **Gesichter** setzt `mitPortraets` zentral: Aufmacher groß, sonst klein, Listenzeilen mini; Klick öffnet die Akte.
- **Ton bei Verletzungen:** ohne Witz.
- **Kein Zitat zweimal** in derselben Ausgabe, auch über beide Ligen.
- **Draft-Ausgabe** (`lib/zeitung/draft.ts`): Ausgabe 1 („Spieltag 0“), sobald `ligaDraft` fertig ist. Nur Picks, Ablösen und Kaderstärke-Ränge, keine Gehälter, keine Merklisten, kein Abschnitt für den Leser. Eingefroren mit dem ersten Spieltag; fehlt sie, wird sie bis zur Halbzeit nachgeholt, danach nicht mehr.
- **Aussehen:** graues Zeitungspapier mit schwarzer Schrift auf dem dunklen Tisch der App (Papierkorn, Falz, Schnittkante, zweiter Bogen darunter), Bilder schwarzweiß, Rubriken dunkelrot. Alles in `arenabote.css`, ohne Bilddateien.

## Auswahl und Fortsetzung (26.12., Gesamtkonzept Etappe 1, P9)

Gilt nur in Spielen mit Saisonkalender (`kalenderFuer(gameState)`). Alte Spielstände drucken wie bisher.

- **Nur was außergewöhnlich oder folgenreich ist.** Keine Auffüllung auf zwölf Meldungen; leere Spalten entfallen (`Ausgabe.knapp`). Kleinkram (`BEIWERK` in `ausgabe.ts`, `Kandidat.beiwerk`) fliegt raus.
- **Ereignis-Bausteine** (`lib/zeitung/bausteine-ereignisse.ts`): K01 Sensation, K02 Absturz, K03 Fortsetzung einer früheren Meldung derselben Saison, K04 öffentliche Antwort auf einen Brief, K05 Revanche, K06 gegen den alten Klub (mit Teil `wiedersehen` geht der größte Streit vor, sonst die Geste im Guten; `docs/regeln/menschen.md`), K07 Freunde auf zwei Seiten, K08 Serie eines Spielers, K10 Managerwechsel mitten in der Saison (`docs/regeln/manager-karussell.md`).
- **Sensation und Absturz** rechnet nur `lib/season/sensation.ts` (Platz gegen Rang nach Werten). Wer Heldentaten belohnt, fragt dieselbe Funktion.
- **Nebel:** nie den Rang nach Werten als Zahl drucken, nur die grobe Stufe (`papierStufe`).
- **Briefe:** Gedruckt werden nur Antworten, die der Brief selbst öffentlich nennt (L19 und T22 „sticheln“, T22 „protest“, T10 „stuetzen“). Verspricht ein Brief „morgen in allen Blättern“, muss jede solche Antwort vorkommen, und ohne Kalender darf der Satz nicht erscheinen.
- **Freunde** nur aus der öffentlichen Vorgeschichte; Interesse an einem Spieler nur von KI-Klubs (abgegebene Angebote ausgenommen, Presse P2).
- **Nichts doppelt** (`lib/zeitung/doppelt.ts`): kein Witz und keine Satzwendung zweimal in einer Ausgabe; dafür braucht ein Baustein, der zweimal vorkommen kann, mehrere Fassungen. Jede Korrektur nur einmal in der Saison.
- **„Wer ist das?“** (`loreKurzFuer`) steht nur im Aufmacher über einen Spieler.

## Das Warum (28.12., Konzept „Lebendige Welt“)

Chris, wörtlich (28.12.): „Die Karten haben gestochen. Das ist doch Kacke. […] als Spieler muss man wissen, dass die Formkarte dahinter steckt, aber im Text soll nicht Formkarte stehen.“

- **Formkarten heißen in der Zeitung „Vorbereitung“:** Plus = besonders gut vorbereitet und in Topform, Minus = schlecht vorbereitet, neben der Spur. Nie „Karte“ als Spielkarte, kein Kartenspiel-Wortwitz; rote und gelbe Karten vom Schiri dürfen so heißen. Wächter `tests/zeitung-warum.test.ts`.
- **Gründe nie erfinden:** nur aus `disciplineResults[].teile` (`lib/zeitung/warum.ts`); Form und Vorbereitung sind getrennte Posten. Ohne gespeicherte Anteile keine Meldung. Teamplay nur bei Climbing und TDM, Taktik gar nicht.
- **Privat:** Moral steckt mit Rolle und Rest in „Kleinigkeiten“, Stärken nie als Zahl, Balken in 5-Prozent-Schritten.
- **W01 „Warum eigentlich?“** (`bausteine-warum.ts`): das deutlichste Duell des Spieltags (Abstand ab 5 auf der Skala 0 bis 10, Außenseitersieg ab 2), steht mindestens in der Mitte. Gilt auch in laufenden Spielen für neue Ausgaben; eingefrorene bleiben.
- Sätze: `lib/zeitung/warum-saetze.ts`, kurze natürliche Sätze, je Ursache mehrere Fassungen.

## Seite 2, der Ausblick (28.12.)

Chris, wörtlich: „Worüber man auch schreiben könnte, sind ja sowas wie Prognosen. […] welche Teams sind wo wie stark, wer ist wo Favorit, wo denkt man, kriegt welches Team wie viele Punkte. […] wer hat denn noch positive Formkarten, wo könnte es noch eine Überraschung geben“. Er wählte: nach Spieltag 5, 10, 15, 17 und 19.

- Code `lib/zeitung/ausblick.ts` (`AUSBLICK_TAGE`). Gerechnet wie die Spalte „Ende“ im Spielplan (`erwartungDuell`/`erwartungPod`) mit den öffentlichen Rängen der Ansage. Gedruckt werden nur erwartete Punkte und „Favorit/offen“, nie ein Rang nach Werten.
- Reserven = offene Plus-Punkte wie im Saisonstand; in der Zeitung nie „Karte“, nur Pulver, Reserve, Tank, Hinterhand.
- **Nur nach vorn:** frisch nur für die jüngste Ausgabe, beim Spieltagswechsel in `seasonState.zeitungsAusblicke` eingefroren (auch zur Halbzeit). Nie für eine alte Ausgabe aus dem heutigen Kader bauen.
- **Erwartete Punkte (28.12., gilt auch für den Spielplan):** der Favorit gewinnt nicht sicher. Siegchance aus dem Rang-Abstand (`siegChance`), dazu die bisherige Ausbeute (`ausbeuteJeTag`). „Favorit/offen“ (`erwartungDuell`) bleibt unverändert, daran hängt die Ansage der KI.

## Abschiede (28.12.)

Ein Karriereende steht erst in der Zeitung, wenn der Spieler es selbst öffentlich gesagt hat (Ausgabe dieses Spieltags), wortlos Gegangene erst am Saisonende (`docs/regeln/karriere-ende.md`, Abschiedssaison). Wortlaut „Karriereende“, nie „hört auf“ als Überschrift.

## Er packt aus (28.12., Presse P1)

Chris, wörtlich (28.12.): „ja ist erlaubt“ (Gerüchte über Kaufangebote und Enten eingeschlossen, siehe „Gerüchte“). Baustein K15 (`presseKandidaten`), Sätze `lib/zeitung/presse-saetze.ts`, Regeln in `menschen.md`.

Chris, wörtlich (28.12.): „Bei siren packt aus ist die Frage was packt sie aus??? Das ist nichtssagend“. Deshalb:
- Die Überschrift trägt den Vorwurf selbst, nie nur „X packt aus“. Der Text nennt den belegten Kern (`lib/morale/presse-fakt.ts`): Zusage mit Fenster und Ergebnis, beide Einsatzzahlen samt Namen, beim Geld woran gemessen wird und wie viele mehr verdienen. Dazu eine Folge, die zum Fall passt.
- Ohne belegten Kern gibt es keine Geschichte. Brief und Zeitung lesen denselben gespeicherten Kern (`PresseBlatt.f`).
- Kein Fürwort, keine Summen, keine Moral, kein Potenzial, keine Verletzung.

- „sagt“ heißt wahr: der Grund (Einsätze, Gehalt, gebrochenes Wort) stimmt immer. Nie Moral, Potenzial, Summen, Verletzung oder Leiden.
- Höchstens zwei Presse-Meldungen je Ausgabe (die heißesten). Hitze 1 kurze Notiz, 2 eigener Artikel, 3 Aufmacher.
- Zwei Meldungen am selben Spieltag (auch in verschiedenen Ligen) bekommen nie dieselbe Überschrift oder denselben Schlusssatz (die Fassung zählt über den Rang beider Ligen).

## Gerüchte (31.12., Presse P2)

Baustein K17 („Gerüchteküche“) und K17k („Richtigstellung“), `lib/zeitung/bausteine-geruechte.ts`, Regeln in `menschen.md`. Die Überschrift sagt, worum es geht (Spieler und Interessent), der Text nennt die wahre Tatsache zum Spieler. „sagt“ = wahr, „heißt es“ = aufgebauscht, „gemunkelt wird“ = vielleicht Ente.

## Mehr Abwechslung, Preisschild, Heiß und kalt (30.12.)

Chris, wörtlich (30.12.): „davon bräuchten wir ne menge texte und auch die vom arenaboten müssten erweitert werden und überlegt werden was dort noch gezeigt werden könnte“.

- **Wiederholschutz:** neue Fassungen laufen über `frisch(lage, schluessel, fassungen)` (`baustein.ts`, Kern `lib/text/textbausteine.ts`, Gedächtnis `seasonState.textGedaechtnis.zeitung`). Listen nur hinten verlängern, die Kennung ist die Stelle.
- **Vorschau** (`lib/zeitung/vorschau.ts`): Titel und Text nach Lage (Start, gleich, Spitze, führt, knapp, Gefälle, Feld).
- **Das Preisschild** (Z91, nach Spieltag 6, 12, 17): Ablöse gegen geholte PP, nur Zukäufe der laufenden Saison mit genug Einsätzen. **Heiß und kalt** (Z92, nach 9, 13, 18): PP je Spieltag mit Einsatz, letzte vier gegen davor, sortiert nach Zuwachs bzw. Rückgang (heiß erst ab 1,5 PP).
- **Nie Gehälter, nie Punkte je Marktwert oder Gehalt:** beides ist bei fremden Klubs im Scouting-Nebel, die Zeitung ist für alle gleich. Die Ablöse ist öffentlich.
- Neue Fassungen gelten für neu gedruckte Ausgaben; eingefrorene bleiben, wie sie sind.

## Neuer Ton (31.12.)

Chris zu den sieben Proben: „deutlöich besser ja […] alles so übernehmen und rein bringen“. Für neue Texte: erst die Geschichte, dann warum sie zählt (Serie, Abstand, Einsatz), eine bis zwei Zahlen je Satz mit Vergleich, Fassungen je **Lage** (nicht nur andere Überschriften), Gerüchte zeigen, wie sicher sie sind, Witz nur, wenn er passt. Fassungen in `lib/zeitung/sport-saetze.ts` (Tabelle, Gerüchte, Serie, Auftritt, Verträge, Sensation), Auswahl über `frisch`.

## Neuer Aufbau (02.01., `docs/design/arenabote-neu-02-01.md`)

Chris, wörtlich (02.01.): „Ich würde quasi immer ein Bild dazu machen. Also entweder ein Bild von dem Spieler oder ein Bild von dem Team, um was es geht. Sonst fehlt dir da einfach der Bezug. Wenn es um Spieler geht, am besten auch noch dahinter schreiben, entweder wenigstens die Kürzel vom Team.“ — „Spiel des Tages. Könnte man vielleicht noch hinschreiben, warum ist es das Spiel des Tages?“ — „da will ich ja auch auf Last Ride und auf Thunder klicken können.“ — Ausland: „wenigstens ein kleines Logo […] und ein Plus, Minus. Also auch wieder diese Dreiecke“. — „solche Verknüpfungen brauchen wir.“

- **Seiten:** Titel, Sport, Markt und Welt (Ausblick und Extrablatt als eigene Reiter). Kein Scrollen.
- **Jede Meldung:** Bild (Spieler, sonst Wappen), Namen anklickbar (auch in Überschriften), Klubkürzel hinter Spielern (`lib/zeitung/verlinken.ts`, eine Stelle für alle).
- **Feste Wechsel** stehen sofort mit Ablöse drin, auch bei Menschen (`wechsel.ts`); Kassen, Kredite, Leihen, Gehälter und offene Verhandlungen bleiben geheim. Nach dem Fenster kommt ein Extrablatt.
- **Transfer-Geschichten** T01 (Einigung), T02 („Der Mann nach …“), T03 (Lage beim Auslandsklub); ohne Beleg fehlt der Satz.
- **Fakten je Meldung** (`Meldung.fakten`, `fakten.ts`): nur öffentliche Werte; Grundlage für den späteren Textschreiber, fährt nicht zum Browser.

### Titelseite nach Nachrichtenwert (02.01., Nachtrag)
- Chris: „die spielen gegeneinander. Ja, da kann ich auch in den Spieltag gucken. Hier sollen Sachen stehen, die nicht direkt auffallen. Fokus auf Spieler, auf Transfers …, Verletzungen. Wer hat wem in die Fresse gehauen?“
- Reihenfolge: Konflikte und Aussagen (`H0` für Herausforderungen reserviert), Transfers und Gerüchte, Verletzungen mit Folge, Spieler, Klubs. Reine Spiele nie; je Art höchstens zwei, Sensation einmal (`lib/zeitung/seiten.ts`).
- Vorschau nur mit Anlass (Wiedersehen, Rechnung, bester Mann fehlt oder kehrt zurück). Gestrichen: alle reinen Tabellen-Vorschauen, der Kasten „Nächster Spieltag“, „landet mitten im Feld“.
- Chris: Namen in Geschichten „muss unterstrichen sein, damit man die anklicken kann“, mit Teamkürzel. Eine Erkennung für Zeitung und Profil: `lib/namen/erkennen.ts`.
- Chris 02.01.: „Titelgeschichte ein bisschen kompakter … da ist ja noch so ein komplettes Feld frei … Überraschungsfeld“. Aufbau: Aufmacher neben Feld, drei Geschichten, Anreißer, schmale Tabelle. Feld: Spruch, Kleinanzeige, Zahl, Leserbrief, offene Rechnung, reihum (`lib/zeitung/ueberraschung.ts`).

## Texte von Claude (02.01., Teil 2)

Chris, wörtlich (02.01.): „Mach mal den Arena-Boten an die API dran. Das müsste dann über Sonnet laufen. Haiku schreibt zu schlechte Texte und Opus ist zu teuer.“

- **Das Spiel liefert Fakten, Claude (Sonnet) schreibt nur Überschrift und Text** (`lib/zeitung/redaktion.ts`, `redaktion-text.ts`). Listen, Tabellen, Bilder, Zitate, Ausblick und Innenseiten bleiben. Das Überraschungsfeld geht als weitere Meldung mit (Spruch und Zahl: nur der Text darunter). Alle Namen aus den Fakten, auch Manager, werden im neuen Text anklickbar.
- **Auftrag** (Chris, 02.01.: „Hier sollen Sachen stehen, die nicht direkt auffallen. Fokus auf Spieler, auf Transfers …, Verletzungen“): Mensch oder Konflikt vorn, Tabellenstand nur als Grund (sonst gar nicht mitgegeben), höchstens zwei Zahlen, nichts als Ursache und Folge verbinden, was die Fakten nicht verbinden. Bei Verletzungen gehen statt PP die Folgen mit (Disziplin, Ersatz).
- **Prüfung** vor dem Druck: jede Zahl (auch als Wort) und jeder Spieler- und Klubname muss in den Fakten der Meldung stehen, die Länge muss passen. Sonst Vorlage. Nicht prüfbar sind erfundene Namen, die es im Spiel nicht gibt, und erfundene Zusammenhänge ohne Zahl und Namen.
- **Einmal je Meldung**, ein Aufruf je Ausgabe, gespeichert in der Tabelle `zeitung_texte` der Spielstand-Datenbank; alle sehen dasselbe. Nur die jüngste Ausgabe wird geschrieben, beim ersten Aufschlagen, im Hintergrund.
- **Rückfall:** ohne Schlüssel, ohne Guthaben, bei Fehler oder Zeitlimit stehen die Vorlagen. Monatsdeckel und Ersteller-Sperre sind die des Claude-Drafts.
- **Schalter** `OLY_ZEITUNG_CLAUDE=an` (Standard AUS). Reine Anzeige, kein Regel-Stempel. Proben: `scripts/zeitung-redaktion-probe.ts`.
