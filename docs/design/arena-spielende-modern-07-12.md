# Spielende der Arena im neuen Stil (Mockup 07.12.)

Anlass, Chris am 07.12. zum Ergebnis-Screen nach Disziplin 1 (Football, Goal-Line-Stand, Spieltag 1): „der screen muss auch
direkt neu gemacht werden im mockup!“

Mockup (klickbar): `public/mockups/arena-spielende-modern-07-12.html`
Aufnahmen: `docs/design/arena-spielende-modern-07-12/` (1920×1080, 2560×1440, dazu 1710×1112)

Das Mockup ist ein Entwurf zum Anschauen und Durchklicken, kein App-Code. Gebaut wird erst nach Chris' „bau das“.
0 PixelLab-Generationen, Schriften lokal (RaniraSeason, Barlow Condensed), Entwurfsmaß 120 × 67,5 rem wie die Mockups vom 17./18.11.

| Aufruf | Zeigt |
|---|---|
| `?d=football` | Feldspiel, Duell: Armageddon Aftermath 3 : 5 Death Peaches (Spieltag 1, Disziplin 1) |
| `?d=staffel` | Bahn, Vierergruppe: Staffel an Spieltag 2, vier Teams, Zeiten und Plätze |
| `&ansicht=arena` | Ergebnis ausgeblendet: stehende Arena mit Stand und kompakter Impact-Leiste |
| `&ich=A-A` (oder `T-G`, `B-B`, `V-V`) | dieselbe Ansicht aus Sicht eines anderen gesteuerten Teams |
| `&tab=alle`, `&filter=alles\|punkte\|ich`, `&still=1` | alle Spieler in einer Liste, Filter der Zeitleiste, ohne Mockup-Leiste |

Tasten: Leertaste Weiter · `E` Ergebnis/Arena · `1` Höhepunkte · `2` Alles.

## 1. Entscheidung: Ergebnisansicht über der stehenden Arena, keine eigene Seite

Das Spielende ist der letzte Zustand der Arena, nicht die erste Seite danach. Gründe:

1. **Gezeigt = gebucht.** Der Endstand steht dort, wo während des Spiels der Stand stand (oben Mitte). Er wird größer, springt
   aber nicht. Die Spielerleistung ist die aufgeklappte Impact-Leiste, die im Spiel unten liegt.
2. **Ein Knopf, eine Taste, ein Ort.** Die Steuerleiste sitzt (paralleler Bau) in der Kopfleiste neben „Du steuerst …“. Dort,
   wo im Spiel Start/Pause auf der Leertaste liegt, liegt am Ende „Weiter: Disziplin 2 spielen“ auf der Leertaste.
3. **Kein Ladebruch und kein altes Seitengerüst.** Die eigene Seite hätte wieder Kopf, Auswahlfeld und Kasten gebraucht, also
   genau das, was heute den Platz frisst.
4. **Die Arena bleibt erreichbar.** `E` blendet die Tafeln aus: das stehende Bild, der Stand und die Impact-Leiste bleiben,
   Kamera und Zoom der Feldspiel-Kamera sind dort weiter bedienbar, „Szene des Spiels“ springt zur Schlüsselszene.

Die Tafeln sind halbtransparent (Glas), die Kulisse der Disziplin bleibt dahinter sichtbar.

## 2. Aufbau

```
Kopfleiste   Arena · Ort | Weg: Disziplin 1 ✓ → Disziplin 2 → Spieltagswertung | Mitspieler · Du steuerst + Steuerleiste · WEITER
Ergebnisband Team · Stand | Disziplin, Format, Wertungsmaß, Mutator | Stand · Team        (Vierergruppe: vier Rangfelder)
             Urteil für das gesteuerte Team + Punkte | Verlauf (Serien bzw. Führung) | ★ Spieler des Spiels
Spielerleistung (66 Teile)            | Spielverlauf (26)                  | Für den Spieltag (25)
je Team oder alle, sortierbar         | Szene des Spiels, eine Zeitleiste  | Punkte, Live-Tabelle, Als Nächstes
```

| Baustein | Inhalt |
|---|---|
| **Kopfleiste** | „Arena“, Saison/Spieltag/Liga, der Weg durch den Spieltag (erledigt = grüner Haken, als Nächstes = Gold), Mitspieler-Marken, „Du steuerst“, Steuerleiste (`E` Arena ansehen, Ton; in der Arena-Ansicht zusätzlich Kamera und „Szene des Spiels“), Hauptknopf |
| **Ergebnisband** | Endstand einmal groß in Teamfarbe des Führenden, Marken „Dein Team“, „Sieger“, „KI“, Liga. Mitte: Disziplin, Format, Wertungsmaß-Marke („Σ Team-Summe · Touchdowns“), Mutatoren, Spieldauer |
| **Urteil** | „Sieg“ / „Niederlage“ / „Unentschieden“ bzw. „Platz 2 von 4“ aus Sicht des gesteuerten Teams, daneben die gebuchten Liga-Punkte |
| **Verlauf** | Football: die zehn Serien (wer griff an, Touchdown oder gehalten, Stand danach). Staffel: wer an jeder Übergabe führte. Die Szene des Spiels ist golden umrandet |
| **Spielerleistung** | Je Team ein Block (Vierergruppe: 2 × 2), Kopf mit Team-Impact und Abstand zur Erwartung. Je Spieler Porträt, Name, Klasse in Klassenfarbe mit Klassen-Icon, die Werte der Disziplin, **Imp**, **Erw.**, **± Erw.** mit Balken um die Null, **Eig**. Bestwert je Spalte in Gold, ★ am Spieler des Spiels. Jede Spalte sortiert; Umschalter „Je Team / Alle 12“ |
| **Spielverlauf** | Szene des Spiels als Karte, darunter **eine** Zeitleiste mit Filtern „Höhepunkte / Alles / Touchdowns / Dein Team“. Höhepunkte tragen Art (Touchdown, Goal-Line-Stand, Wende, Patzer) und den Stand danach |
| **Für den Spieltag** | Drei Kennzahlen (dieses Spiel, Spieltag, heute noch möglich bzw. Saison), Live-Tabelle der eigenen Liga (16 Teams, sortierbar, eigene Zeile golden, Rangbewegung seit Spieltagsbeginn), „Als Nächstes“ |

## 3. Was wohin wandert und was wegfällt

| Heute | Neu | Warum |
|---|---|---|
| Kopf rechts: Kasse „44,0 C“, Suche | entfällt in der Arena | Beides hat mit dem Spielende nichts zu tun; Kasse und Suche stehen auf den Büro-Seiten |
| „Saisonstand öffnen“ | Live-Tabelle rechts und Schritt 3 „Spieltagswertung“ im Weg | Die Frage „was heißt das für die Tabelle“ wird sofort beantwortet, nicht hinter einem Knopf |
| Gelber Knopf „WEITER DISZIPLIN 2 SPIELEN“ + „Bereit zum Weiter · Leertaste“ + orangefarbener „SCHLIESSEN“ | **ein** Hauptknopf „Weiter: Disziplin 2 spielen · Leertaste“ in der Kopfleiste | Zwei Knöpfe für dasselbe. Wer das Ergebnis nur wegblenden will, nimmt `E` (Arena ansehen) |
| „ARENA Football“ + Mutator-Chips + Auswahlfeld „1. Football · ✓ gewertet“ | Weg in der Kopfleiste (klickbar), Mutatoren im Ergebnisband | Das Auswahlfeld zeigte dasselbe wie der Weg, nur versteckt |
| Graue Leiste „Battle Arena · Football – … gegen …“, „Spiel zu Ende“, „Vollfläche“ | entfällt | Teams und Disziplin stehen im Band; die Ansicht füllt immer das Fenster |
| „ARENA · FOOTBALL · 6 GEGEN 6“, „Spielaufbau 6 gegen 6“ | eine Zeile „Goal-Line-Stand · 6 gegen 6“ im Band | doppelt |
| Teamnamen + „3 : 5“ + Balken orange/türkis | Ergebnisband | Der Balken wird durch den Serien-Verlauf ersetzt, der dieselbe Fläche mit Inhalt füllt |
| Banner „DEATH PEACHES SIEGER — 3 : 5 TOUCHDOWNS · TEAM-SCORE“ | Marke „Sieger“ am Team, Urteil „Sieg · +2 Punkte“, Wertungsmaß-Marke | Der Endstand stand dreimal da; jetzt einmal |
| Zwei Statistiktabellen (Spieler, TD, LF, YD, BL, ST, BI, GÜTE, IMP, EIG) | Spielerleistung, dieselben Spalten plus **Erw.** und **± Erw.** | Impact gegen Erwartung war nur im Kopf auszurechnen |
| „SZENE DES SPIELS“ | Karte über der Zeitleiste, zusätzlich markiert im Serien-Verlauf und in der Zeitleiste | bleibt, bekommt Zeit und einen Satz zur Bedeutung |
| „Höhepunkte“-Chips mit „+2 weitere Momente“ **und** „TICKER / PROTOKOLL“ rechts | eine Zeitleiste mit Filtern | zwei Listen desselben Spiels |
| „WERTUNG Endstand“ (winzige, abgeschnittene Doppeltabelle rechts) | entfällt | war die dritte Fassung der Statistiktabelle |
| Kursive Kleinschrift, gemischte Schriften | RaniraSeason für Namen und Überschriften, Barlow Condensed für alles andere | Schriftregel vom 18.11. |

## 4. Disziplinarten

Das Gerüst bleibt gleich; je Art ändern sich nur Ergebnisband, Verlauf und Spalten.

| Art | Ergebnisband | Verlauf | Spalten (aus den Motor-Tabellen) |
|---|---|---|---|
| Feldspiel im Duell (Football, Basketball, Hockey) | Team · Stand : Stand · Team | Serien, Viertel bzw. Drittel | Football TD/Lf/Yd/Bl/St/Bi/Güte; Basketball und Hockey ihre Boxscores |
| Bahn im Duell (Time Trial, Spurt, Climbing) | Team · Zeit : Zeit · Team, Abstand | Zwischenzeiten | Zeit, Zwischenzeiten, Sturz, Puste |
| Bahn oder Kampf in der Vierergruppe (Staffel, Takeshi, Mini-DM, Battlefield) | **vier Rangfelder** Platz 1–4 mit Wert, Abstand und Liga-Punkten 2-1-0-0 | Führung je Abschnitt bzw. Runde | 2 × 2 Blöcke mit den wichtigsten Spalten; „Alle 24“ zeigt alle Spalten in einer Liste |
| Bühne (Showcase, Eiskunstlauf, Wettessen, Gewichtheben) | Team · Punkte : Punkte · Team | Auftritte in Startreihenfolge | Wertung je Auftritt, Abzüge |
| Duell für Duell (Tennis, Fechten, Schach, Breaking) | Team · gewonnene Duelle · Team | ein Feld je Einzel mit beiden Namen und Stand | Einzelstand, Punkte, Fehler |

Im Mockup ausgeführt: Football (ausführlich) und Staffel (Bahn **und** Vierergruppe in einem).
Seitenwahl: Die Teams stehen dort, wo sie in der Arena standen (Heim links, Gast rechts, Farben der Arena). Das eigene Team
erkennt man an der goldenen Marke „Dein Team“, am goldenen Rahmen und an der goldenen Tabellenzeile.

## 5. Mehrspieler

Nichts ist auf ein Team oder einen Menschen verdrahtet. Urteil, Punkte, Marke „Dein Team“, Tabellenzeile, Filter „Dein Team“ und
die Kennzahlen hängen am gesteuerten Team (`activeManagerTeamId`); im Mockup mit „Du steuerst“ in der Demo-Leiste umschaltbar
(`?ich=A-A` zeigt dasselbe Spiel als „Niederlage · 0 Punkte“). Die Mitspieler-Marken neben „Du steuerst“ erscheinen nur, wenn
mehrere Menschen im Raum sind; „Weiter“ heißt dann „ich bin bereit“.

## 6. Echt und Beispiel

**Echt (Live-Abbild 07.12., Spielstand „CF1“):** Teams, Wappen, Liga 2 mit Startplätzen, Kader, Klassen, Porträts, die Paarung
Armageddon Aftermath gegen Death Peaches, die Disziplinen von Spieltag 1 (Football, Basketball) und Spieltag 2 (Fechten, Staffel),
Endstand 3 : 5, die Zeilen von Waechterbot und Seraphene, „Vision bricht durch — Touchdown!“, „0:24 Goal-Line-Stand! Seraphene hält
die Linie.“, die Mutatoren Diligent und Healthy, die Spalten der Motor-Tabellen, Punkteschema 2/1/0 und 2-1-0-0.

**Beispiel:** die Zahlen der übrigen zehn Football-Spieler, die Erwartung je Spieler, die Reihenfolge der Serien, die übrigen
Einträge der Zeitleiste, die Ergebnisse der anderen Spiele, die Zusammensetzung der Staffel-Gruppe und ihr Ausgang, die
Mitspieler-Marken, die Mutatoren der Staffel.

## 7. Was für den Bau fehlt

1. **Erwartung je Spieler** („Erw.“): Kennlinie Eignung → erwarteter Impact je Disziplin auf der reinen Eignung. Steht schon als
   Punkt 2 im HUD-Konzept vom 28.11.; ohne sie gibt es kein „± Erw.“. Reine Anzeige, darf den Wertungs-Fingerabdruck nicht bewegen.
2. **Ereignisse mit Zeit, Team, Art und Stand danach** aus dem Motor, damit Höhepunkte und Protokoll aus einer Quelle kommen.
3. **Live-Tabelle der eigenen Liga** nach dieser Disziplin (dieselbe Frage wie im HUD-Konzept, Punkt 4).
4. Der Endstand-Baustein des Motors (`renderEndstand…`, Modul `arena-engine/71-08-ui-kader-endstand-alternativ.js` und die
   Tabellen je Chassis) wird durch diese Ansicht ersetzt, nicht ergänzt; die alte Fassung fliegt raus.

## 8. Offene Fragen an Chris

1. **Seiten:** Teams wie in der Arena (Heim links, Gast rechts; eigenes Team golden markiert) wie im Mockup, oder das eigene
   Team immer links und orange?
2. **Mitspieler:** Soll „Weiter“ bei mehreren Menschen auf alle warten („bereit“), oder geht jeder für sich weiter?
3. **Arena-Ansicht nach dem Abpfiff:** Reicht das stehende Bild mit Kamera und Zoom, oder soll „Szene des Spiels“ die
   Schlüsselszene noch einmal abspielen?
