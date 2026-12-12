# Kommentar-Bausteine: Stilregeln für Gorrak und Vex (Fable, 12.12.)

Stand: **Stilprobe, erste Lieferung, noch nicht von Chris abgenommen und noch nicht vertont.** Bezug: `docs/design/spiel-bibel.md` (Kern, Ton, Kommentatoren). Daten: `data/kommentar/bausteine-zeitfahren.json` (27 Ereignisse, 144 Zeilen, 10 Wechselreden) und `data/kommentar/bausteine-allgemein.json` (13 Ereignisse, 53 Zeilen). Wer neue Zeilen schreibt, hält sich an diese Seite.

## Die eine Prüfung

**Laut sprechen. Würde ein deutscher Sportkommentator das genau so ins Mikro sagen?** Wenn man beim Sprechen stolpert oder der Satz nach Untertitel klingt, wird er umgeschrieben. Der Witz kommt danach, nie davor.

## Länge und Form

- **2 bis 8 Wörter sind der Normalfall, 14 die harte Grenze.** Ein Platzhalter zählt als ein Wort. `max_dauer_s` ist die Obergrenze für die Tondatei; ist die Aufnahme länger, wird der Text gekürzt, nicht das Tempo erhöht.
- **Ganze, sprechbare Sätze.** Kurze Ausrufe sind erlaubt, wenn man sie wirklich ruft („Bestzeit!“, „Die Tür ist zu!“). Telegrammstil ist es nicht.
- **Ein Gedanke je Zeile.** Erst die Sache, dann höchstens eine Pointe. Die Pointe steht am Ende.
- **Die Zeile muss ohne Bild stimmen und zum Ereignis passen.** Keine Zahlen, die die Simulation nicht liefert („zwölf Sekunden zurück“), kein „er“ oder „sie“ für Spieler (der Kader ist gemischt): Imperativ, „da“, „jemand“, „wer“ oder der Namensruf.
- **Platzhalter nur als eigener Ruf am Satzrand:** `{name}!`, `{team}!`, `{etappe}.`, `{zeit}!`. Der Ruf ist eine eigene Tondatei, der Rest ein fertiger Satz (Bibel: Namen nie Wort für Wort zusammensetzen). Deshalb nie gebeugt, nie mit Artikel, nie mitten im Satz. `{zeit}` nur sparsam: Zahlen gehören in die Einblendung.
- **Emotionsmarke** (`excited`, `angry`, `sarcastic`, `sad`, `theatrical` oder keine) steht im Feld `emotion` und wird beim Vertonen als `(marke) ` vor den Text gesetzt. Nur setzen, wenn der Satz sie trägt; die Hälfte der Zeilen kommt ohne aus.
- **Fachsprache des Sports benutzen**, sie ist der halbe Ton: „Jetzt geht's in den Berg“, „der Mann mit dem Hammer“, „die Tür zumachen“, „auf dem Zettel haben“, „die Zeit, die es zu schlagen gilt“.

## Die beiden Stimmen

| | Gorrak Schädelspalter | Vex Nightshade |
|---|---|---|
| Wer | Ork, Mitte 50, früher selbst in der Arena, verbittert | Dunkelelfe, zynisch, hellwach |
| Redet wie | laut, kurz, Befehle und Urteile; duzt alle („Aufstehen!“, „Bringt Verbandszeug mit“) | ruhig, trocken, höflich im Ton und gemein im Inhalt; siezt das Publikum |
| Liebt | Härte, Risiko, saubere Fouls, den Berg | fremdes Scheitern, Geld, Wetten, den Blick hinter die Kulisse (Verträge, Schiri, Doping, Manager) |
| Witz | meint alles ernst; komisch ist, wie ernst | Understatement, Nachsatz, wörtlich genommene Redensart |
| Marke | „'87 …“, immer eine absurd brutale Erinnerung, höchstens eine je Spiel | „Schön.“, „Widerlich.“, „Oh.“ als trockener Schluss |
| Emotion | `excited`, `angry`, selten ohne | `sarcastic` oder ohne, selten `sad` |

**Reibung:** Gorrak liefert die Vorlage, Vex den Konter. Vex gewinnt die Wechselrede, Gorrak merkt es nicht. Vex macht sich über Gorraks Geschichten lustig, nie über sein Alter an sich.

## Gut und schlecht

| Schlecht | Warum | Gut |
|---|---|---|
| „Amber trifft. Facecloak fällt. Überraschung: niemand.“ (von Chris abgelehnt) | übersetztes Englisch („Surprise: no one“), Telegramm | „Das war der Favorit. Betonung auf war.“ |
| „Er ist am Berg zusammengebrochen wie ein Kartenhaus im Sturm.“ | schiefes Bild, zu lang, „er“ | „Da war er, der Mann mit dem Hammer.“ |
| „Das macht keinen Sinn, aber am Ende des Tages zählt die Zeit.“ | Anglizismen als Füllsel | „Angekommen ist angekommen. Mehr Gutes fällt mir dazu nicht ein.“ |
| „Sturz. Schmerz. Ende.“ | sagt niemand so | „Gestürzt. Der Boden war heute einfach schneller.“ |
| „Früher war mehr Lametta, da gab es noch echte Kerle.“ | Altherrenspruch, passt zu jedem Ereignis | „Tot wär besser gewesen. Tote stehen nächste Woche wieder auf.“ |
| „{name} hat den Lauf von {team} gerettet.“ | Name mitten im Satz, lässt sich nicht aus Rufen bauen | „{name}! Bestzeit. Ab jetzt wird gezittert.“ |
| „Haha, voll auf die Nase, der Tollpatsch!“ | flach, Kommentator lacht über den eigenen Witz | „Mit dem Gesicht gebremst. Auch eine Technik.“ |

## Ton und Tabus

- **Schwarzer Humor aus der Welt des Spiels:** Verletzungen, Fouls, Bestechung, Doping, Verträge, Sanitäter, Tote, die wieder aufstehen. Vorbilder Blood Bowl, Deadpool, South Park.
- **Kein Rassismus, kein Sexismus, keine Witze über Herkunft, Körper oder Behinderung.** Auch nicht „unter Fantasy-Völkern“: Gorrak darf über Orks reden („bei uns zu Hause“), aber kein Volk wird als dumm, faul oder minderwertig vorgeführt.
- **Kein Boomer-Humor:** keine Ehefrau-, Schwiegermutter- oder Großmutter-Sprüche, kein „früher war alles besser“ ohne eigene Pointe. Gorraks „'87“ ist eine Figur, kein Freibrief.
- **Kein Denglisch, keine Lehnübersetzung** („macht Sinn“, „am Ende des Tages“, „nicht wirklich“, „Überraschung: niemand“). Sportwörter, die jeder Kommentator benutzt, bleiben (Derby, Comeback, Sprint, Foul).
- **Kein Breakdance beim Breaking** (das ist Folter), keine Zeitlupen-Sprüche (es gibt keine Zeitlupe).
- **Keine Emojis, keine Lautmalerei-Ketten, kein Lachen im Text.** Ein „Platsch!“ ist die Ausnahme.
- **Nichts doppelt:** jede Pointe einmal in der ganzen Bibliothek, auch über Disziplinen hinweg. Die Wiederholungssperre im Spiel ersetzt das nicht.

## Für die nächste Lieferung

- Je Ereignis 4 bis 6 Varianten, etwa hälftig auf beide Figuren. IDs: `<ereignis>__<sprecher>_<nr>`, Ereignisse je Disziplin mit Kürzel (`zf_…`), übergreifend `allg_…`.
- Wechselreden: zwei Zeilen mit gleichem `paar`, `folge` 1 und 2, nur in ruhigen Phasen, nie getrennt abspielen.
- Offen: Spezialzeilen aus der Bibel (dritter Titel), die übrigen 19 Disziplinen, Sprechtexte für `{etappe}`- und `{team}`-Rufe (`docs/design/aussprache-regeln.md`), sprachliche Abnahme durch Chris vor dem Vertonen.
