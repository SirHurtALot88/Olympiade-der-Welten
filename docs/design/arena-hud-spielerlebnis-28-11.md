# Arena-HUD „Spielerlebnis“ (Mockup 28.11.)

Mockup: `public/mockups/arena-hud-spielerlebnis-28-11.html` · Aufnahmen: `docs/design/mockups-28-11/hud-*.jpg`
(1920×1080 und 2560×1440, dazu eine MacBook-Probe 1710×1112).

Anlass, Chris am 27.11.:

- „wir wollen ja ein ganzes spielerlebnis drumherum bauen – TT ist schon eins der besseren aber da geht noch mehr! es muss auch
  klarer werden wer gerade gut performt und wer nicht das kommt zb bei vielen diszis noch nicht richtig raus ohne dass ich mir die
  alte kleine tabelle angucke mit dem impact rating und das ganze muss ja im HUD integriert werden“
- „Man muss ja jederzeit den stand sehen können, und einblendbar spieltag, tabelle, leistung der spieler was aktuell noch oft unten
  drunter ist“ und „der start button bzw auch tempo usw sind manchmal ÜBER und manchmal UNTER dem screen“
- „es muss bei den diszis klar sein ob spieler im 1v1 gegeneinander antreten oder ob es eine gemeinsam gewertete team diszi ist“

Das Mockup ist ein Entwurf zum Anschauen und Durchklicken. Gebaut wird erst nach Chris' „bau das“.

## 1. Was neu ist

Die Arena füllt das ganze Fenster. Nichts steht mehr über oder unter dem Bild; alles liegt als HUD darauf.

| # | Baustein | Wo | Was er zeigt |
|---|---|---|---|
| 1 | **Stand (Scorebug)** | oben Mitte, immer sichtbar | Wappen, Teamnamen, Stand groß, führende Seite in Teamfarbe, Disziplin, Phase |
| 2 | **Wertungsmaß-Band** | direkt unter dem Stand | Marke „Σ Team-Summe“, „1v1 Duell für Duell“ oder „1v1 Σ Duelle · Team-Summe“, dazu ein Satz, wie gewertet wird, und der Stand als Ergebnis (E1, z. B. 7 : 4) |
| 3 | **Wertungsbild** | unter dem Band | Team-Summe: ein Balken je Team, ein Abschnitt je Spieler (wer trägt wie viel bei). Duell: ein Feld je Matchup mit beiden Porträts, Stand und Zustand (gewonnen / läuft / kommt) |
| 4 | **Spielerkarten** | linker und rechter Rand | Porträt, Name, Live-Wert der Disziplin (Zeit, Duellstand), **Impact groß**, Abstand zur Erwartung, Balken mit Erwartungsstrich, Verlaufslinie, Zustand |
| 5 | **„On Fire“ / „läuft nicht“** | an der Karte, an der Figur, im Wertungsbild, in der Tabelle | Orange mit Flamme bzw. kaltes Blau mit entsättigtem Porträt; dazwischen „stark“, „wie erwartet“, „unter Wert“ |
| 6 | **Einblender** | unter dem Stand | „On Fire!“ bzw. „Läuft nicht“ in dem Moment, in dem ein Spieler den Zustand wechselt |
| 7 | **Top-3-Leiste** | unten links | die drei besten Impact-Werte beider Teams, dazu der Spieler mit dem größten Rückstand auf seine Erwartung |
| 8 | **Blatt** (Spieltag, Tabelle, Leistung) | fährt über der Bedienleiste hoch, zwischen den Kartenspalten | ersetzt alles, was heute unter dem Bild steht; Stand und Karten bleiben dabei sichtbar |
| 9 | **EINE Bedienleiste** | unten rechts, immer an derselben Stelle | Start/Pause, Tempo, Kamera, Ton · Spieltag, Tabelle, Leistung · HUD klein, Vollbild – je mit Taste |
| 10 | **Ecken** | oben links und rechts | „Spieltag 12“, „Disziplin 1 von 2 · danach …“ und der Live-Tabellenplatz als Knopf zur Tabelle |

Tasten: Leertaste Start/Pause · `T` Tempo · `1` Spieltag · `2` Tabelle · `3` Leistung · `H` HUD klein · `F` Vollbild · `Esc` schließt das Blatt.

### 1v1 oder gemeinsam gewertet – an vier Stellen zugleich

1. **Marke und Satz** im Wertungsmaß-Band.
2. **Wertungsbild:** Balken mit Anteilen (Team-Summe) gegen Matchup-Felder (Duell).
3. **Reihenfolge der Karten:** bei Team-Summe nach Impact sortiert; bei Duellen stehen die Gegner links und rechts auf gleicher Höhe,
   die Karte trägt „Einzel 2 · läuft“, wer noch nicht dran ist, ist abgedimmt und heißt „wartet“.
4. **Der Stand selbst:** Summe (Zeit) gegen gewonnene Duelle gegen laufende Treffersumme.

Gezeigt an drei Fällen: Time Trial (Team-Summe), Tennis (Duell für Duell), Fechten als Beispiel für ein gemischtes Format (Duelle
nacheinander, Treffer laufen als Summe durch).

## 2. Impact-Rating: Vorschlag für die Definition

Heute gibt es den Wert schon, aber nur in der kleinen Tabelle unter dem Bild: `impactVon()` in `public/mockups/battle-mode.engine.js`
(dieselbe Zahl, die die Rangtreue-Messung benutzt) und daraus die PP („die PPs hängen vom Impact Rating der Spieler ab“,
`lib/resolve/battle-mode-pps-duell.ts`, `lib/foundation/season-points-ledger.ts`).

Vorschlag für das HUD:

- **Impact = Hochrechnung der PP dieses Spielers in dieser Disziplin**, auf der PP-Skala (C2, Top-Spieler um 5). Am Ende des Spiels
  ist die Zahl im HUD die Zahl, die gebucht wird (gezeigt = gebucht; der PP-Tagesanker verteilt erst nach dem Spieltag über beide Ligen
  und bleibt davon getrennt).
- **Erwartung = der Impact, den seine Eignung im Mittel bringt.** Sie steht als weißer Strich im Balken und als gestrichelte Linie im
  Verlauf. Der Spieler startet auf seiner Erwartung und bewegt sich mit jedem Ereignis.
- **Zustand** aus dem Abstand zur Erwartung:

| Zustand | Regel im Mockup |
|---|---|
| On Fire | mindestens +0,8 über Erwartung, nicht fallend, und in der oberen Hälfte des Spiels |
| stark | ab +0,35 |
| wie erwartet | dazwischen |
| unter Wert | ab −0,35 |
| läuft nicht | −0,8 und schlechter |

Damit beantwortet das HUD zwei Fragen getrennt: „Wer ist der Beste?“ (Impact, Top 3) und „Wer liefert mehr oder weniger als er
sollte?“ (± Erwartung, On Fire / läuft nicht). Das passt zu Form und Moral: Ein schwächerer Spieler mit guter Form kann „stark“ sein,
ohne dass er die Top 3 erreicht.

## 3. Was es heute schon gibt

| Baustein | Stand heute |
|---|---|
| Scorebug, Momentum, Dock, Spielerkarte, Einblender, Bedienleiste mit Tasten | Baukasten `HUD_PROFIL` aus `docs/design/hud-system-17-11.md`; voll angeschlossen ist nur Basketball |
| Eine Bedienleiste unten rechts als Overlay | `#hudBedien`, gerade vereinheitlicht |
| Impact je Spieler | `impactVon()` und die Boxscores im Motor, heute als Tabelle unter dem Bild |
| Eignung je Spieler und Disziplin | vorhanden (`eig` der vier Chassis) |
| Ergebnis 0–10 je Seite | E1, die Arena zeigt schon „87 : 79 → 7 : 4“ |
| Spieltag und Tabelle | vorhanden, aber als eigene Seiten bzw. unter dem Bild |
| Porträts, Figuren, Wappen | vorhanden |

## 4. Was neu gerechnet oder gebaut werden müsste

1. **Live-Impact je Spieler in allen 20 Disziplinen.** Der Wert muss während des Spiels abrufbar sein, nicht erst am Ende. Für
   Disziplinen ohne laufenden Boxscore (Bühne, Bahn) braucht es je Chassis eine Zwischenwertung. Reine Anzeige: keine neuen Felder an
   Spieler- oder Läuferobjekten (Wertungs-Fingerabdruck), Werte in einer WeakMap halten.
2. **Erwartung aus der Eignung.** Eine Kennlinie „Eignung → erwarteter Impact“ je Disziplin, aus den vorhandenen PP-Referenzdaten
   (`data/generated/*-pps-referenz.json`) abgeleitet. Sie muss auf der reinen Eignung stehen, damit Form, Moral und Formkarte als
   „über Erwartung“ sichtbar werden.
3. **Wertungsmaß je Disziplin** als Feld im HUD-Profil (`summe`, `duell`, `misch`), einschließlich der Formate, die je Spieltag
   wechseln können (Battlefield, Breaking, Climbing). Das Format reist ohnehin im Kader-Umschlag mit.
4. **Live-Tabelle.** Der Stand der eigenen Begegnung als E1-Ergebnis plus die schon gebuchten oder vorgerechneten Ergebnisse der
   anderen Spiele. Offen ist, ob die anderen Spiele „live“ mitlaufen oder erst mit ihrem Endstand erscheinen.
5. **Blatt-Bauteil** mit drei Reitern und der Regel „Stand und Karten bleiben sichtbar“.
6. **Vierer-Pods** (Mini-DM, Battlefield, Staffel, Takeshi): vier Teams brauchen eine eigene Anordnung; das Mockup zeigt nur
   Zweier-Begegnungen.

Im Mockup sind Spielverlauf, Impact-Werte, Zeiten, Duellstände und die Ergebnisse der anderen Spiele Beispielwerte. Teams, Kader,
Eignung, Porträts, Figuren und Tabelle kommen aus dem Live-Abbild vom 24.11. Das Arena-Bild ist ein Platzhalter (vorhandene Kulisse,
stehende Figuren); 0 PixelLab-Generationen.

## 5. Offene Fragen an Chris

1. **Skala des Impact:** PP-Skala (Top um 5, Endwert = gebuchte PP) wie im Mockup, oder eine eigene Note 0–10?
2. **On Fire gegen die eigene Erwartung oder absolut?** Im Mockup zählt die Erwartung, aber nur für Spieler in der oberen Hälfte.
   Soll auch ein schwacher Spieler, der weit über sich hinauswächst, „On Fire“ heißen?
3. **Live-Tabelle:** dürfen die anderen Spiele des Spieltags schon während der eigenen Disziplin sichtbar sein, oder verrät das zu viel?
4. **Erwartung des Gegners:** sie verrät seine Eignung. Soll sie beim Gegner dem Scouting-Nebel folgen (nur Zustand, kein Strich)?
5. **Kartenzahl:** bei sechs Spielern je Seite (Basketball, Climbing) werden die Karten flacher. Reicht dann eine Zeile je Spieler,
   oder lieber nur die drei auffälligsten groß?
