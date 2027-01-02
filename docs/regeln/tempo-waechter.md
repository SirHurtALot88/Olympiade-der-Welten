# Tempo-Wächter

Chris, 28.12.: „Dass wir gar nicht erst wieder da reinrutschen und irgendwie, weiß nicht, wir programmieren ein paar neue Sachen ein und dann ist alles wieder langsam. Das will ich nicht.“

## Was er tut
`scripts/tempo/waechter/waechter.mjs` spielt an zwei festen Spielständen nach, was ein Mensch klickt, ohne Browser und ohne Build
(dieselben API-Funktionen wie der Server):
- **Spieltag** (Stand Spieltag 13): Startseite, Kader, Transfermarkt, Postfach, Aufstellung, Abgeben, Quick-Sim 1 und 2, Abschließen.
- **Saisonwechsel** (Stand Saisonende, Verträge entschieden): Station `wechsel` aus `station-rechnen.ts`, mit 1000 MB Heap. Mit viel
  Platz räumt Node erst spät auf, und die Spitze zeigt Müll statt Bedarf. Kommt ein Stand mit 1000 MB nicht durch, ist das auch rot.
  Aus demselben Grund läuft beim Spieltag der Rechenprozess im Hintergrund mit 400 MB.

Die Ausrüstungs-Saat steht im Spielstand, beide Seiten würfeln also gleich. Läuft in der CI nur mit Label `volle-ci`
(Job `tempo-waechter`), main und PR abwechselnd auf derselben Maschine.

    node scripts/tempo/waechter/waechter.mjs --basis <Ordner mit main>

## Wann er rot wird
| Was | Grenze | Warum diese Grenze |
|---|---|---|
| Ganzen Spielstand lesen / speichern, je Klick | keinmal mehr | reine Zählung, in jedem Lauf gleich |
| Geschriebene Zeilen und Daten, Antwortgröße je Klick | +10 % | Streuung unter 0,001 %, Luft für kleine neue Felder |
| Spielstandgröße (vorher, nach Spieltag, nach Wechsel) | +5 % (mind. 200 KB) | in jedem Lauf gleich |
| Belegter Speicher nach dem Spieltag | +15 % (mind. 40 MB) | Streuung 2 % |
| Speicherspitzen (Server, Rechenprozess, Wechsel) | +20 % (mind. 150 bis 200 MB) | Streuung 6 %, Saisonwechsel 10 % |
| Ein Klick schlägt fehl | immer | |
| Wartezeit je Klick gegen main | mehr als 1,5-mal UND 1,5 s länger | Zeiten streuen 10 %, einzelne Ausreißer bis +1,6 s bei kurzen Klicks |

Ab 1,25-mal und 0,5 s gibt es nur eine **Warnung**. Die Zahlen stehen in `bewerten.mjs`.

## Sollwerte
`data/generated/tempo-waechter-soll.json`. Nur bewusst ändern, mit Begründung, und im PR nennen:

    node scripts/tempo/waechter/waechter.mjs --soll-schreiben --grund "…"

## Grenzen
- Er misst den Server, nicht das Zeichnen im Browser. Fragt die Oberfläche neuerdings öfter nach, merkt er das nicht:
  die Klickfolge ist eine Aufzeichnung.
- Neue oder umbenannte API-Aufrufe im Spieltag: Klickfolge neu aufzeichnen
  (`miss-stationen.mjs … --anfragen <datei>`), Sollwerte neu schreiben.
- Lässt sich ein fester Spielstand nicht mehr laden, muss er neu erzeugt werden (`stand-*.sqlite.gz`).
