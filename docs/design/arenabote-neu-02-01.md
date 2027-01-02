# Der neue Arenabote (Konzept, 02.01.)

Stand: **Gebaut (02.01., Teil 1). Offen: Textschreiber über die API (Teil 2).** Mockup: `public/mockups/arenabote-neu-02-01.html` (`?seite=titel|sport|markt`).
Alle Zahlen und Namen im Mockup stammen aus dem Live-Stand vom 02.01.: Titelseite nach Spieltag 4, Innenseiten nach Spieltag 8. Nur die Texte sind neu geschrieben.

## Auftrag

Chris, wörtlich (02.01.): „im Arenaboten fehlt auch noch da, dass wenn fette Transfers passieren oder so, das ist auch noch nicht da. Das braucht auch noch mal so 'n gesamtes Rework und ich glaube, du kannst auch den Platz auf dem Arenaboten noch deutlich besser nutzen, anstatt so 'n fettes Zitat hinzumachen, was einfach kacke klingt.“

## Was heute fehlt (gemessen)

- **Live-Stand, 8 Spieltage:** 55 Wechsel sind fest vereinbart (410,7 C, 38 davon ins Ausland). Keine Ausgabe meldet einen davon. Der größte: Xavier, 41,7 C, Golden Gladiators zu den Platinum Pythons, einig an Spieltag 4. Aufmacher dieses Tages war „Royal Court ist nicht zu bremsen“.
- **Testlauf 4, dritte Saison:** 170 Wechsel ab 5 C, davon 38 ab 20 C. In allen 20 Ausgaben steht genau einer (Mortred, 30,5 C). Nicht gemeldet wurde Faxtar für 90,5 C.
- **Warum:** Z30 „Transfer“ sieht nur Zugänge in die gespielte Liga und nur in zwei Ausgaben (Saisonstart, Halbzeit). Verkäufe ins Ausland (`auslandsangebot`, `toTeamId` leer) fallen heraus. Den Tag der Einigung kennt die Zeitung nicht.
- **Falsche Ausgabe:** Wechsel zur Halbzeit landen nachträglich in der Ausgabe von Spieltag 10, die dann schon gelesen ist.
- **Platz:** Im Aufmacher nach Spieltag 4 ist rechts mehr als ein Viertel der Fläche leer, das Zitat ist größer als der Bericht.
- **Fehler, unabhängig vom Umbau:** Brogdans Karriereende (Koma) stand nur als „Brogdan fällt aus“ in der Zeitung. `zeitungBeimSpieltagswechsel` (`lib/zeitung/archiv.ts`) übernimmt aus dem Stand nach dem Wechsel nur `managerWechsel` und `presse`, nicht `karriereBuch`. Ohne Archiv gebaut erscheint Z25 richtig. Zusätzlich muss K12 schweigen, wenn Z25 denselben Spieler meldet.

## Aufbau: vier Seiten in drei Ansichten

|Ansicht|Inhalt|
|---|---|
|**1 Titel**|Eine große Geschichte, zwei mittlere, vier Hinweise auf die Innenseiten, volle Tabelle der gespielten Liga, Spitze der anderen|
|**2 Sport**|Sensation oder Serie, alle Ergebnisse beider Ligen, beide Tabellen, die Besten, Vorschau. Nach Spieltag 5, 10, 15, 17 und 19 zusätzlich der Ausblick|
|**3 Markt · 4 Welt**|Links: Liste der festen Wechsel, Fortsetzungen, Gerüchte, wer am meisten abgibt, neue Gebäude. Rechts: Auslandsligen, was aus unseren Abgängen wird, die Besten dort, Verletzte, Trainerbank|

- Jede Seite füllt einen Bildschirm, kein Scrollen. Fehlt Stoff, rückt die nächste Meldung nach; Leerraum bleibt nicht stehen. Listen dürfen länger werden, Texte nicht.
- Papierlook, Schrift und Schwarzweißbilder bleiben wie heute.
- Spielen Menschen in beiden Ligen, stehen auf der Titelseite zwei gleich große Tabellen (je zehn Zeilen), die vollen auf Seite 2.

## Rangfolge: was verdrängt was

Jede Meldung bekommt **Anlass × Gewicht der Beteiligten**. Kein Platz ist für eine Sorte reserviert. Die Reihenfolge der Anlässe ist ein ungemessener Vorschlag und wird an echten Ausgaben abgestimmt:

1. Meister, Aufstieg, Abstieg stehen fest
2. Teuerster Wechsel der Saison; Karriereende eines Leistungsträgers
3. Großer Wechsel (gemessen an den bisherigen Ablösen dieser Saison, keine feste C-Grenze); jedes andere Karriereende
4. Spitzenreiter gestürzt, Sensation, Derby
5. Lange Serie, Trainerwechsel, schwere Verletzung, „Er packt aus“
6. Normales Spiel des Tages, Fortsetzungen, Gerüchte

Gewicht: Tabellenplatz der Klubs und Rang des Spielers nach öffentlichen PP. Wem ein Klub gehört, zählt nicht. Was auf dem Titel verliert, steht groß auf seiner Innenseite.
Ist an einem Tag nichts los, macht das Spiel des Tages auf. Ein Karriereende schließt Witze auf derselben Meldung aus.

## Der große Transfer als eigene Geschichte

- **Drei Zeitpunkte:** die Einigung (am selben Spieltag), der Vollzug (Extrablatt), der erste Auftritt bzw. das erste Wiedersehen.
- **Feste Bausteine:** von wem zu wem, Ablöse, Vergleich mit den teuersten Wechseln der Saison, was er vorher gekostet hat, seine Leistungen, was der Klub sonst getan hat.
- **Nur wenn belegt:** warum er ging (öffentliche Klage, Transferliste, auslaufender Vertrag), wer noch geboten hat (abgegebene Angebote, ohne Summe), wer ihn ersetzt. Ohne Beleg fehlt der Satz.
- **Extrablatt:** nach jedem Fenster, vor dem nächsten Spieltag: alle Wechsel, Gewinner und Verlierer des Fensters, Rekorde. Es ersetzt Z30 und Z33 in der Halbzeit-Ausgabe.

## Zitate

Eine kleine kursive Zeile am Ende der Meldung. Nur, wenn es zu genau diesem Ereignis gehört: aus einer Presse-Geschichte oder aus einer passenden Lage. Allgemeine Sprüche („Das war Handwerk“) entfallen auf der Titelseite ganz.

## Woher die Daten kommen

|Inhalt|Quelle|Aufwand|
|---|---|---|
|Feste Wechsel|`angebote` und `auslandsAngebotListe` mit Status angenommen|klein|
|Vollzogene Wechsel|`transferHistory`, Käufer im Ausland aus `auslandsAngebotListe`|klein|
|Auslandstabellen, beste Spieler|`schattenWelt.wertung`, `lib/schatten/schatten-anzeige.ts`|klein; nur der letzte Stand liegt vor, also beim Einfrieren mitschreiben|
|Frühere Spieler im Ausland|`transferHistory` plus `weltSpielerStand`|klein|
|Gebäude|`facilityEvents`, nur fertige Bauten, keine Kosten|klein|
|Wechsel zwischen zwei Auslandsklubs|wird heute nicht gespeichert|eigene Scheibe|

**Geheim bleiben** Kassen, Kredite, Leihen, Gehälter, Bestechung, Moral, Stärken als Zahl und offene Verhandlungen. Die Ablöse ist öffentlich.

## Bau in Scheiben (nach dem Ja)

0. Fehler Karriereende beheben (sofort möglich).
1. Transfer-Bausteine: Einigung, Liste der festen Wechsel, neue Rangfolge.
2. Neue Titelseite, alte Fassung raus.
3. Innenseiten Sport, Markt und Welt.
4. Extrablatt nach dem Fenster, Fortsetzungen zu Wechseln.

Eingefrorene Ausgaben bleiben, wie sie sind. Jede Scheibe wird am aktuellen Spielstand angesehen.

## Offen bei Chris

1. So bauen, mit vier Seiten statt einer? Empfehlung: ja.
2. Darf ein fest vereinbarter Wechsel sofort mit Ablöse in der Zeitung stehen, auch wenn ein Mensch beteiligt ist? Empfehlung: ja, für alle gleich.
3. Extrablatt nach jedem Transferfenster? Empfehlung: ja.
