# Kennzahlen: eine Zahl, eine Definition

> Chris, 02.01.: „Wenn wir eine neue Zahl erfinden, brauchen wir eine einzigartige Definition dafür und die muss auf allen Seiten und in der ganzen App immer gleich sein.“

Jede gezeigte Kennzahl steht genau einmal in `lib/kennzahlen/verzeichnis.json` (Typ und Felder: `lib/kennzahlen/verzeichnis.ts`).

## Neue Kennzahl anlegen

1. Prüfen, ob es die Zahl schon gibt. Dann dieselbe Rechenstelle und denselben Namen benutzen, höchstens eine Beschriftung (Kürzel) ergänzen.
2. Sonst Eintrag anlegen: `id`, `name`, `ebene`, `bedeutung`, `warum` (was lässt sie steigen und fallen), `rechenstelle` (`datei.ts#funktion`, exportiert), `einheit`, `nachkommastellen`, `beschriftungen`.
3. Texte in einfachem Deutsch für Spieler, nur was Code oder Regeln belegen.
4. Meinen zwei Stellen mit demselben Wort Verschiedenes: zwei Einträge mit verschiedenen Namen, das Wort gehört nur zu einem; die andere Stelle umbenennen.

## Die zwei Wächter

- **Quelltext** (CI): `tests/kennzahlen-verzeichnis.test.ts`, von Hand `node scripts/kennzahlen-regeln.mjs`. Sammelt Spaltenköpfe, `<th>`, Sortierköpfe und Kacheln (`scripts/lib/kennzahlen-regeln.mjs`) und wird rot bei einer Beschriftung ohne Definition. Textspalten und Überschriften stehen dort in `KEINE_KENNZAHL`.
- **Echte Seiten** (Browser): `scripts/zahlen-waechter.mjs` vergleicht, was die Seiten zeigen. Bedienung im Kopf der Datei.

Grenzen des Quelltext-Wächters: Er sieht keine zusammengesetzten Beschriftungen (Variablen, Vorlagen), und er prüft nur das Wort, nicht ob dahinter wirklich dieselbe Rechnung steckt.

## Altlasten

`scripts/kennzahlen-altlasten.json`: Abschnitt `ohneDefinition` (Schlüssel `datei|beschriftung`), Abschnitt `abweichungen` gehört dem Browser-Wächter. Die Liste darf nur schrumpfen: Kennzahl definieren, dann `node scripts/kennzahlen-regeln.mjs --altlasten-schreiben`. Erledigte Einträge nennt der Test als Hinweis, dann mit demselben Befehl streichen. Nie neue Einträge von Hand dazuschreiben.
