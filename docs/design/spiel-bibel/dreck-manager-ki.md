# Spiel-Bibel: Dreck-System, Manager, KI, Zwischen den Spieltagen

Teil der Spiel-Bibel, am 14.12. aus `docs/design/spiel-bibel.md` aufgeteilt; Inhalt unverändert. Verzeichnis und Lesehinweis: `docs/design/spiel-bibel.md`. Im Zweifel gilt das Interview (`docs/design/spiel-bibel/interview/`).

## Dreck-System

- **Schiedsrichter überall**, auch beim Wettessen.
  - Sie sind Charaktere: streng, blind, bestechlich. Wer pfeift, steht vorher in der Einsatzliste.
  - Strafen: Verwarnung, Zeitstrafe, höchstens Platzverweis. Kein Punktabzug in der Disziplin, bisherige Leistung zählt weiter.
- **Liga-Strafen** sind etwas anderes als Vorstands-Strafen:
  - Die Liga darf Geldstrafen gegen Team oder Spieler und Sperren verhängen.
  - Punktabzug in der Tabelle höchstens bei Wiederholungstätern.
  - Der Vorstand straft nie mit Geld.
- **Doping** im Training (schneller entwickeln, mehr Verletzungen) und am Spieltag (Schub).
  - Kontrollen zufällig, Top-Teams etwas häufiger, aber kein Freifahrtschein für Schwache.
  - Aufgeflogene Fälle sind offizielle News mit Strafen.
- **Bestechung** von Schiedsrichtern ist denkbar, nicht jeder ist bestechlich, immer mit Risiko.
- **Stand 12.12.:** Schiedsrichter-Charaktere, Liga-Strafen, Doping und Bestechung gibt es noch nicht. Sie werden als Konzept ausgearbeitet.
- **Verletzungen:**
  - Angreifer und Verteidiger, auch der Angreifer kann sich verletzen.
  - Auch ohne Gegnereinwirkung möglich.
  - Ziel: ein Team etwa alle 3–5 Spieltage, Ausdauer-Verletzungen eingerechnet.
  - **+0,5 PP** für das Verletzen eines Gegners.
- **Revanche** je nach Charakter von Opfer und Täter: kontern, verzeihen oder nachlegen. Steht im Log und im Kommentar.
- **Fair ist eine echte Strategie:** saubere Teams haben Vorteile, Manieren stehen in den Team-Werten.

## Manager, Eingriffe, KI

- **Kein Mikromanagement:** Training gibt eine Richtung vor, der Rest passiert automatisch. Taktisches Tüfteln ist erwünscht (Formkarten, schonen, Einsatz abwägen), aber nie kleinteilig.
- **Während des Spiels 2–3 Eingriffe:** Zuruf, Taktikwechsel, Auswechseln, Auszeit. Sie ändern Verhalten, nie pauschal Werte. **Kein No-Brainer-Knopf**, mal klappt es, mal nicht.
- **Einsetzen macht man selbst.** Ein Assistent (optimiert einsetzen bzw. alle einsetzen) ist optional.
- **Schwierigkeitsgrade der KI** sind erwünscht, das Konzept ist offen. Leitplanke: Eine höhere Stufe trifft bessere Entscheidungen (Transfers, Training, Einsatz), bekommt aber nie bessere Zahlen und schummelt nie.
- **Die KI nutzt alle Features wie der Mensch** und sieht beim Scouting nur Bereiche. Upgrades machen auch sie besser.
  - GMs haben Investitionsvorlieben (Scouting, Training, Reha).
  - Ihre Entscheidungen erscheinen nachvollziehbar in den Liga-News (Transfers, Gerüchte, „warum geboostet“).
- **Kein Gummiband.** Sponsoren sichern die unteren Plätze so ab, dass man mit Sparen im Plus bleibt, auch in tieferen Ligen.

## Zwischen den Spieltagen

- **3–5 Minuten zu tun, mehr als heute, aber kein Zwang.** Gewollt:
  - Inbox-Ereignisse mit Entscheidung und Gedächtnis.
  - Trainingsereignisse.
  - Private Ereignisse: Urlaub, „Chef, kann ich an Spieltag X fehlen?“.
  - Liga-News: Gerüchte, Skandale, Dopingfälle.
  - Kleine Fan-Infos.
  - Ereignisse lassen sich an den GM delegieren.
- **Nicht gewollt:** Pressekonferenzen, Spielergespräche.
- **Gebäude:** wenige, mit Ausbaustufen.
- **Medien:** eine Liga-Zeitung mit schwarzem Humor, nur wenn sie sitzt (echtes Ereignis, passende Disziplin, keine Wiederholung).
- **Saisonende mit Transfers und Statistik ist das Highlight.** Saisonende-Feier ja. Derbys ja. Kein All-Star-Spiel, kein Pokal, kein Deadline Day vorerst.

