# Langzeit-Leiden der Spieler (Stempel `spielerLeiden`)

Konzept: `spieler-leiden/konzept-21-12.md` (Projektordner). Erste Scheibe gebaut am 23.12.

## Chris (23.12.), wörtlich

„Und chronische Leiden gehören ja auch mit dazu. Du hattest ja schon im Mockup, war ja schon vorbereitet, dass so chronische Leiden und Depressionen aus
anderen Sachen entstehen können. Weiß nicht, ob wir da auch so einen Random-Faktor reinbauen, dass die auch so mal passieren, aber die sind ja teilweise
schon heftig. Daher ist es cool, wenn die so einen Trigger haben und nur in sehr seltenen Fällen einfach so in Anführungszeichen auftreten. Aber ich würde
sie schon gerne auch in-game mit drin haben, wenn ich jetzt spiele.“

## Regel

- Stempel `seasonState.spielerLeiden`, nur neue Spiele; Frage immer über `spielerLeidenAktivFuer`. Rückweg `OLY_SPIELER_LEIDEN=aus` (nächster Spieltag
  gibt alle Abzüge zurück), Notbremse `aus-sofort`.
- Gebucht wird nach dem vollständig gewerteten Spieltag (`bucheLeidenNachSpieltag`), einmal je Spieltag, saatfest, für Liga und Auslandsklubs.
- **Häufigkeit:** Soll 25 neue Fälle je Saison bei 40 Teams, Ausland anteilig. Keine Obergrenze: eine weiche Bremse multipliziert die Anlass-Chancen mit
  ((Soll+3)/(Ist+3))², Grenzen 0,1 bis 4. Etwa 5 % der Soll-Fälle entstehen ohne Anlass („Ohne erkennbaren Anlass.“; nur Depression, Sehschwäche,
  Kreislaufschwäche, Angststörung). Das sind Rechenzahlen aus simulierten Ligen, kein Saisonlauf.
- **Anlässe** (`leiden-ausloeser.ts`): schwere und sehr schwere Verletzung (mittlere nur, wenn die Diagnose ein Leiden nennt), dritte Verletzung der Saison,
  Folter im Breaking, Wettessen mit schwacher Gesundheit, hartes Training trotz Erschöpfung, 6 Spieltage ohne Einsatz, 4 Niederlagen in Folge, Moral unter
  35, neu aus einem anderen Klub, Eigenschaften (Sucht), Alter ab 32. Veranlagung und Rückfall erhöhen die Chance.
- **Nicht im Spiel, deshalb weggelassen:** Mobbing, Kapitänswechsel, Doping, Verlust von Freunden.
- **Wirkung:** Stufe 1 bis 3 kosten 5 / 12 / 25 % des Hauptattributs, das Zweitattribut halb; Training −10 / −25 / −45 %; Moral. Leidende bleiben einsetzbar.
- **Abzug-Konto** (`player.attributAbzuege`): der gespeicherte Attributbogen ist der wirksame Wert, das Konto gibt genau das Abgezogene zurück. Ein Leiden,
  ein Abzug. Verletzungsfolgen (V4) nutzen später dasselbe Konto mit `quelle: "verletzung"`.
- **Behandlung (einfach):** Plätze nach Reha-Zentrum (0/1/1/2/3/4), schwerste zuerst, Seelisches erst ab Stufe 3. Ohne Platz heilen mittlere und schwere
  Fälle nur zur Hälfte. Schonen (Training „leicht“) heilt schneller. Schwere Fälle mancher Leiden bleiben teilweise, ein Teil der chronischen heilt nie.
  Auslandsklubs heilen mit fester Reha-Stufe 3.
- **Anzeige:** `leidenAnsichtFuer` ist die einzige Quelle. Eigener Kader: alles. Fremde nach Scouting-Stufe: 0 nichts, 1 bis 3 „Auffälligkeit“, 4 der Name,
  5 mit Stufe. Ton ernst und knapp.

## Noch offen (Folge-PRs)

Behandlungskosten (15 % Tagesgehalt, braucht Wirtschafts-Benchmark), Spezialtrakt, seltene Verweigerung bei Stufe 3, Sonderwirkungen (Abschottung friert
Beziehungen, Müdigkeit, Schwindel erhöht Verletzungsgefahr), Linderung durch Freunde und Kapitän, KI schont Leidende, Ereigniskarten, Schübe bei
Chronischem, Gesundheits-Kachel auf der Teamseite.
