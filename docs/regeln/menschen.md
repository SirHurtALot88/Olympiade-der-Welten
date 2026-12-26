# Spur Menschen (Fundament M1, 26.12.)

Chris, 26.12.: alle acht Lücken „Ja, so bauen“, Lücke 7 „Bewährung ohne Rauswurf“.

## Regeln für jedes Paket

- **Nur neue Spiele, ein Stempel:** `seasonState.menschenRegel` mit `teile`. Ein Paket trägt seinen Namen in `MENSCHEN_TEILE`
  (`lib/resolve/menschen-regel.ts`) ein, sobald es fertig ist; laufende Spiele bekommen ihn nicht.
- **Abfrage nur über `menschenTeilAktiv(gameState, "<teil>")`.** Rückweg `OLY_MENSCHEN=alt` (Notbremse `aus-sofort`),
  einzelne Teile `OLY_MENSCHEN_AUS=derby,kabine`. M10 (Stärke) bekommt einen eigenen Stempel.
- **Nach dem Spieltag** nur im eigenen Schritt unter `lib/season/menschen/` (Reihenfolge in
  `lib/season/menschen-nach-spieltag.ts`). Die Felder für M3 bis M13 stehen schon in `lib/data/olyDataTypes.ts`.
- **Prüffrage in jeder PR:** Auslöser, Entscheidung, Folge, Echo in einem anderen System, KI spielt mit.
- **Vor der Wahl** nur Tat, Versprechen und ein Charakterhinweis in Worten; Folgen erst nach der Wahl.
- **Nichts wird Pflicht:** wer nichts tut, bekommt den normalen Verlauf. Neue Anzeigen erst nach Skizze und Chris' Ja.
- Private Vorgänge nie in den Arenaboten, verdeckte Werte (Karriereende, Potenzial, fremde Moral) nie verraten.

## Teil `karriere` (M11 Teil b, 26.12.)

Code: `lib/alter/karriere-vorzeichen.ts` (Brief, Meldung), `karriere-vorzeichen-lesen.ts` (Abfragen), Schritt `lib/season/menschen/karriere-vorzeichen.ts`.
Briefe laufen als Katalognummer `KV1` im Postfach.

- **Das Zeichen hängt nur am sichtbaren Alter** (ab 33) und liest nie `karriereEnde` oder die Chance. Es kommt also auch bei Spielern,
  die noch lange weitermachen; wer jünger ist, bekommt keins. Kein Text und kein Bericht verrät vorab, wer geht.
- **Höchstens zwei einzelne Briefe je Team und Saison** (die wichtigsten nach Rolle und Stärke), alle weiteren in einer Sammelmeldung
  ohne Wahl. Auch diese Auswahl kennt das Karriereende nicht.
- **Wahl** (Frist 2 Spieltage, ohne Antwort „Abwarten“): große Saison versprechen (Einsatz-Zusage bis zur Mitte, gehalten +0,10 Chance
  auf ein Zusatzjahr, Moral), Ersatz suchen (neues Suchprofil: gleiche Klasse, unter 28; Moral sinkt je nach Wichtigkeit) oder abwarten.
- **Saisonmitte:** je menschlichem Team eine Meldung mit allen Karriereenden im Kader; Gemeldete ohne Karriereende „machen weiter“.
  Mit Porträt und Satz des wichtigsten Betroffenen; bei Karriereenden ein Knopf „Nachfolger suchen“ (Scouting).
- **KI:** dieselbe Wahl nach denselben Fristen; Klubs mit Ersatzwunsch planen Käufe ohne den Spieler (`nachfolgerGesuchtFuer`).
- Zahlen (`VORZEICHEN_ZAHLEN`, `KARRIERE_ZAHLEN.grosseSaison`) sind Vorschläge und ungemessen.
