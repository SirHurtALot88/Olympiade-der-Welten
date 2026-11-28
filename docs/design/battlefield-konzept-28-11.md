# Battlefield: Punkte frei lassen, Mitte umkämpfen, sichtbar kämpfen (Konzept, 28.11.)

**Status: Konzept zur Abnahme durch Chris. Nichts davon ist gebaut.** Vorgeschichte: `battlefield-5punkte-22-11.md` (Fünf-Punkte-
Domination mit Respawn, live seit 22.11.), `vier-teams-staffel-battlefield-17-11.md`. Motor: `bfd5Gefecht()` und `BF_D5_GRUND` in
`public/mockups/battle-mode.engine.js`.

Chris am 27.11., wörtlich:

- „beim battlefield wird gar nicht gekämpft, spieler sollen sich aufteilen und um die punkte kämpfen auch mehrere teams an einem etc“
- „mitte wurde zb gar nicht besetzt und teilweise standen spieler auf eroberten puntken was gar nicht sein muss man kann sie frei
  lassen - wenn ein punkt einmal erobert ist geht das wie bei overwatch oder generell double domination in unreal tournament früher“

## 1. Befund: nachgemessen am heutigen Motor

Sonde am 28.11. im Node-Motor (Kader-Familie live-save, je Feldgröße 20 Vier-Team-Pods, Format `domination5`,
`OLY_FORM_MODUS=echt`; Sonde im Scratch, sie gehört als `scripts/miss-battlefield-verhalten.mjs` ins Repo, siehe Stufe 0).

| Größe | 2 je Team | 4 je Team | 6 je Team |
|---|---:|---:|---:|
| Kämpfer-Zeit im Kampf (Gegner am selben Ort) | 33 % | 46 % | 52 % |
| Kämpfer-Zeit **stehend auf eigenem, ruhigem Ort** | **31 %** | 14 % | 7 % |
| Kämpfer-Zeit ausgeschaltet (wartet auf Respawn) | 24 % | 26 % | 27 % |
| Kämpfer-Zeit unterwegs | 9 % | 13 % | 13 % |
| **Mitte besetzt** (Anteil der Spielzeit) | **0 %** | 93 % | 97 % |
| Mitte zum ersten Mal in Besitz | **nie (0 von 20 Spielen)** | nach rund 22 s (Takt 11) | nach rund 22 s |
| Ort-Zeit mit Kampf / mit drei oder mehr Teams | 24 % / 2 % | 48 % / 13 % | 62 % / 18 % |
| K.o. je Spiel / Besitzwechsel je Spiel | 29 / 7,5 | 54 / 9,5 | 83 / 7,5 |

**Chris' Beobachtung stimmt, und sie hat drei Ursachen im Code:**

1. **„Einer hält“ ist fest eingebaut.** In der Planung steht `if(halter===k)continue; // einer haelt`: an jedem eigenen Ort bleibt
   ein Kämpfer als Halter stehen. Bei zwei je Team sind damit beide gebunden (jedes Team nimmt seine zwei Nachbarorte und steht dort),
   bei vier je Team die Hälfte.
2. **Die Wertung belohnt das Stehen.** Die Halte-Gutschrift (`wertung.halten × Befehl`) bekommt nur, wer **am Ort steht**. Der Besitz
   selbst bleibt schon heute ohne Besatzung erhalten; die Spieler stehen dort, weil KI und Wertung es so wollen.
3. **Die Mitte ist für jeden der schlechteste erste Weg.** Von jeder Ecke sind zwei Nachbarorte einen Takt entfernt, die Mitte zwei,
   und sie zählt nicht mehr als jeder andere Ort (Planwert neutral 3,2 minus Weg 2 × 1,1 = 1,0 gegen 2,1 für den Nachbarort). Bei zwei
   je Team geht deshalb nie jemand hin, bei vier je Team erst nach einem Viertel der Spielzeit.

Dazu ein Anzeige-Thema: Gekämpft wird im Motor durchaus (bei vier je Team 54 K.o. je Spiel), aber als Schlagwechsel im Zwei-
Sekunden-Takt an Figuren, die am Ort stehen. Das liest sich in der Arena eher als „stehen“ denn als „kämpfen“.

## 2. Zielbild

Wie Double Domination und die Kontrollpunkte in Overwatch: **Ein eroberter Punkt gehört dem Team, bis ein Gegner ihn dreht.** Niemand
muss dort stehen. Die Teams teilen sich auf, laufen Punkte an, treffen sich an umkämpften Punkten (auch zu dritt und zu viert), und
die **Mitte ist der wertvollste und am härtesten umkämpfte Punkt**. Wer hinten nichts bewacht, verliert Punkte an den, der
hintenherum läuft; wer nur bewacht, gewinnt keine.

## 3. Bausteine

### B1 Besitz ohne Besatzung

| | |
|---|---|
| Regel | Ein Ort bleibt in Teamfarbe und zahlt weiter, bis ein Gegner **allein** dort steht und den Eroberungsbalken füllt (vorhandene Regel: erst gegen den Besitzer, dann für sich). Stehen zwei oder mehr Teams am Ort, ist er **umkämpft**: der Balken steht still bzw. wird zurückgedrängt, der Besitzer zahlt weiter |
| Änderung | Die Halter-Bindung entfällt. Ein ruhiger eigener Ort hat für die Planung den Wert 0 |
| Anzeige | Ort in Teamfarbe mit Fahne auch ohne Figur; umkämpft = zweifarbiger, pulsierender Ring; Eroberungsbalken über dem Ort; „Punkt in Gefahr“-Symbol in der Tafel oben |

### B2 Aufteilen nach Rollen

Die sechs Slots bekommen ein Verhalten (dieselbe Idee wie in `rollen-wirkung-hockey-28-11.md`: die Rolle setzt den Fokus, nicht ein Verbot).

| Fokus | Slots | Verhalten | Primärweg (Matrix) | Nebenweg |
|---|---|---|---|---|
| **Stoßtrupp** (Angriff) | Disruptor, Spotter | läuft fremde Orte an, zuerst unbewachte; dreht Punkte im Rücken des Gegners | Charisma (Erobern/Befehl, Matrix 20), Awareness (Treffer) | Power/Torment (kämpft sich den Ort frei, erobert langsamer) |
| **Mitte** (Kontrolle) | Siege Core, Field Control | geht in der Eröffnung direkt zur Mitte und kämpft dort | Health (Stand), Power/Torment/Charisma (Wucht) | Spirit (Deckung), Determination (zweiter Atem): hält durch statt auszuteilen |
| **Rückraum** (Abwehr) | Morale Anchor, Commander | steht **nicht** auf einem Punkt, sondern pendelt zwischen den eigenen Orten und läuft los, sobald einer angegriffen wird | Intelligenz (Position, Schwachstelle, Matrix 16), Charisma (Halten/Abwehr) | Stamina (kommt öfter rechtzeitig, kämpft müder) |

Dazu drei Planregeln:

- **Eröffnung:** ab drei je Team geht mindestens einer je Team sofort zur Mitte; bei zwei je Team geht einer zur Mitte und einer zum
  Nachbarort. Damit gibt es nach zwei Takten einen Kampf mit bis zu vier Teams in der Mitte.
- **Alarm:** wird ein eigener Ort angegriffen (Gegner kommt an oder Balken läuft), bekommt er für den Rückraum den höchsten Planwert.
  Der Spotter (Awareness) sieht den Angriff einen Takt früher, nämlich schon, wenn der Gegner losläuft.
- **Nicht stapeln, aber Kämpfe annehmen:** die vorhandene Regel „verstärken bis Gleichstand, Übermacht meiden“ bleibt; neu zählt ein
  umkämpfter Ort mit zwei fremden Teams als Gelegenheit (die beiden schwächen sich), nicht als Übermacht.

### B3 Die Mitte zählt

| | |
|---|---|
| Regel | Die Mitte zahlt **2 Punkte je Sekunde**, die vier Außenorte je 1 (zusammen 6 statt 5 je Sekunde). Das Punktelimit steigt entsprechend (heute 160; Vorschlag 190, in der Messung so einstellen, dass die Spieldauer bei 75 bis 90 s bleibt) |
| Warum | Die Mitte ist von jeder Ecke gleich weit und von dort ist jeder Außenort einen Takt entfernt: wer sie hält, kann überall helfen. Mit doppeltem Ertrag lohnt sich der längere Weg, und sie wird der Ort, an dem sich alle treffen |
| Anzeige | Mitte größer gezeichnet, „×2“ am Ort und in der Tafel (fünf Kästchen, das mittlere doppelt breit) |

### B4 Echte Kämpfe, auch mit mehreren Teams

- **Im Motor** bleibt der Schlagwechsel je Ort (alle neun Matrix-Kanäle, Zielwahl, Positionierung, zweiter Atem). Bei drei oder
  vier Teams am Ort wählt jeder sein Ziel unter allen Gegnern; wer Intelligenz hat, nimmt den Angeschlagenen. Neu: **Wer einen
  umkämpften Ort freikämpft, bekommt einen Vorsprung auf dem Eroberungsbalken** (der Kampf entscheidet den Punkt, nicht das Warten
  danach).
- **In der Anzeige** (reine Zeichnung, vorhandene Basis-Animationen walk/angriff/treffer/tod, keine neue Animation): Figuren
  stehen sich am Ort gegenüber statt nebeneinander, Angriffs- und Treffer-Posen laufen im Rhythmus der Ereignisse des Taktes,
  Schadenszahlen und K.o.-Marke in Teamfarbe, Laufwege zwischen den Orten mit Ziel-Linie. Die Kamera/der Ticker hebt den Ort mit
  den meisten Teams hervor („Dreikampf an der Mitte“).
- **Respawn** bleibt: 6 s an der Ecke, HP 100 → 75 → 50 %. Zu prüfen: heute verbringt jeder Kämpfer ein Viertel der Zeit
  ausgeschaltet; mit mehr Kampf steigt das. Gegenmittel in der Messung: Wucht (`schaden` 2,2) leicht senken, nicht die Wartezeit
  verlängern.

### B5 Wertung

**Team:** Punkte-Ticks je gehaltenem Ort und Sekunde (Mitte doppelt), Schluss bei Limit oder Zeit; Platz 1 bis 4 nach Punkten, dann
Stehende, dann Kampfrichterwertung (unverändert). Die Buchung bleibt (Platz 1 bis 4, E1 über „eigener Wert minus Mittel der Gegner“).

**Spieler (Kampfrichterwertung, daraus die PP):**

| Posten | heute | neu |
|---|---|---|
| Schaden, K.o. (15) | ja | unverändert |
| Erobern, Abwehren, Stören (12 je voller Balken) | ja | unverändert |
| **Halten** | 3 × Befehl je Takt, nur für den, der **dort steht** | **Besitz-Rente:** solange der Ort dem Team gehört, bekommen die, die ihn erobert haben, die Gutschrift (nach Eroberungsanteil × Befehl), auch wenn sie längst woanders sind |
| **Verteidigen** | – | Bonus auf Schaden und K.o. an einem **eigenen** angegriffenen Ort |
| Takt-Grundwert (stehen/leben) | 2 je Takt | unverändert |

Die Besitz-Rente ist wichtig für die Matrix: Charisma ist mit 20 das schwerste Attribut im Battlefield und läuft heute zu einem
guten Teil über das Halten am Ort. Fällt das Stehen weg, braucht Charisma einen gleich leisen Ersatzkanal, sonst sinkt sein Einfluss
(schon heute das schwächste Delta: 17 bis 20 gemessen gegen 20).

## 4. Rangtreue im Vierer-Pod: wie sie über 0,75 bleibt

Stand heute (30 Vierergruppen, zwei Saatströme): rho je Kampf 0,819/0,851 bei 2 je Team bis 0,939/0,929 bei 6; Pp 6 bis 13.

| Was sich ändert | Wirkung auf rho | Umgang |
|---|---|---|
| Niemand steht mehr untätig (bei 2 je Team heute 31 % der Zeit) | **positiv**: mehr Ereignisse je Kämpfer, vor allem bei kleinen Feldern, wo rho am schwächsten ist | |
| Halte-Gutschrift am Ort entfällt | **Risiko**: das war ein leiser, an Charisma hängender Kanal | Besitz-Rente als Ersatz, gleich leise |
| Kämpfe mit drei und vier Teams | Team-Ergebnis wird lauter (der Dritte räumt ab); der Spieler-Wert hängt aber an Schaden und Eroberung, nicht am Team-Platz | Paartreue ab 15 Punkten Eignungsabstand als zweite Abnahme (heute 99 %) |
| Mitte doppelt | der Stärkste gewinnt deutlicher; Gefahr des Schneeballs | Regel „alle gegen den Führenden“ (`plan.fuehrung`) bleibt; Abnahme: höchstens 15 % der Pods enden mit mehr als doppeltem Abstand Platz 1 zu Platz 2 |
| Rollen-Verhalten | Rückraum kämpft seltener als Stoßtrupp | Rollen-Parität messen (derselbe Kämpfer in jeder Rolle, Mittel des Werts ±10 %), wie im Rollenkonzept |

**Abnahme (Pflicht, unverändertes Werkzeug):**
`node scripts/miss-battlefield-pod-ffa-abnahme.mjs 4 --gruppen=30 --format=<neu> --je-seite=2..6 --pp=48 --pp-je-seite=2..6`, beide
Saatströme, `OLY_FORM_MODUS=echt`.

| Größe | Pflicht | Ziel |
|---|---|---|
| rho je Kampf, jede Feldgröße, jeder Strom | 0,75 | über 0,80; nicht mehr als 0,03 unter dem heutigen Wert |
| Pp-Abweichung | 25 | unter 15 |
| Mitte in Besitz bis Takt 5 | | mindestens 90 % der Pods, **auch bei 2 je Team** |
| stehend auf ruhigem eigenem Ort | | höchstens 5 % der Kämpfer-Zeit |
| Kämpfer-Zeit im Kampf | | mindestens 50 % bei jeder Feldgröße |
| Ort-Zeit mit drei oder mehr Teams (ab 4 je Team) | | mindestens 15 % |
| Besitzwechsel je Spiel | | mindestens 12 (heute 7,5 bis 9,5) |
| ausgeschaltet | | höchstens 30 % der Kämpfer-Zeit |

Fällt eine Fassung bei rho durch, wird die Fassung verworfen (Reihenfolge der Rücknahme: Mitte-Faktor, dann Rollen-Verhalten;
B1 und die Besitz-Rente sind der Kern).

## 5. Stempel, Rückweg, Fingerabdruck

- Der Stempel `seasonState.battlefieldFormat` (Wechselliste je Spieltag, `lib/resolve/battlefield-format.ts`) bekommt einen dritten
  Wert, Arbeitsname **`domination5frei`**. Umstellung ab dem nächsten gewerteten Spieltag, gebuchte Spieltage behalten ihr Format.
- Rückweg `OLY_BATTLEFIELD_FORMAT=domination5` (Stand 22.11.) bzw. `alt` (Gefecht je Ort), nur Server.
- Fingerabdruck: in GESAMT bewegt sich nur die Zeile `spieleBattlefieldPod`. Der heutige Stand wird als `BATTLEFIELD-D5` (drei Zeilen
  `spieleBattlefieldPod/domination5 <saat>`, erste = heutiger Wert) außerhalb von GESAMT geschützt, neben `BATTLEFIELD-ORTE3`.
- Je Format eigene E1-Pod-Anker, C2-PP-Anker und Pod-Referenz (`battlefield-pod-referenz.json`), Eingabe-Hash mit eigener Kennung;
  Host, Chromium-Runner und Node-Motor lesen `battlefieldFormatFuer(gameState, matchdayId)` (gezeigt = gebucht).
- Das Zweier-Duell wird in der Liga nicht gebucht und bleibt unverändert.

## 6. Bauplan in Stufen

| Stufe | Inhalt | Wertung berührt |
|---|---|---|
| **0** | Verhaltens-Sonde ins Repo (Tabelle aus Abschnitt 1 als Dauerwerkzeug); Varianten über den Messhebel `window.__arena.battlefieldD5({...})` vorsortieren (Planwerte, Mitte-Faktor) | nein |
| **M** | Mockup der Arena-Ansicht (Orte, umkämpfter Ring, Balken, Tafel mit Mitte ×2, Kampf am Ort) im Stil vom 17.11.; Chris sieht es vor dem Bau | nein |
| **1** | Motor: Halter-Bindung weg, Besitz-Rente, Rollen-Planung mit Eröffnung und Alarm, Mitte ×2, Limit neu; Abnahme rho/Pp und Verhaltenswerte für 2 bis 6 je Team | ja (neues Format, altes bitgleich) |
| **2** | Anzeige: Kämpfe sichtbar, umkämpfte Orte, Laufwege, Tafel, Ticker; nur vorhandene Animationen | nein |
| **3** | Anker und Referenz je Format, Stempel, Rückweg-Schalter, Fingerabdruck, Tests | ja |
| **4** | Aufnahmen aus der echten App bei 1920×1080 und 2560×1440 neben dem Mockup, Liste drin/angepasst/fehlt | nein |

## 7. Offene Fragen an Chris

1. **Mitte doppelt (2 Punkte je Sekunde)?** **Empfehlung: ja.** Alternative ohne Zahlenänderung: nur die Eröffnungsregel; dann wird
   die Mitte besetzt, ist aber kein Brennpunkt.
2. **Drehen wie Overwatch (Balken füllen, umkämpft = Stillstand) oder wie Double Domination (Berührung dreht sofort)?**
   **Empfehlung: Balken wie heute**, weil Erobern der Kanal ist, über den Charisma zählt; sofortiges Drehen macht die Punkte zum
   Laufspiel.
3. **Welche Feldgröße hattest du im Spiel, als nicht gekämpft wurde?** Bei zwei je Team ist der Befund am schärfsten (Mitte nie
   besetzt, ein Drittel der Zeit stehend). **Empfehlung: die Abnahme verlangt die Verhaltenswerte ausdrücklich auch bei 2 und 3 je Team.**
4. **Respawn einzeln (heute) oder in Wellen (alle Gefallenen eines Teams kommen gemeinsam alle 6 s)?** Wellen geben mehr
   Gruppenkämpfe. **Empfehlung: einzeln lassen, Wellen als Variante in Stufe 0 mitmessen.**
5. **Manager-Vorgabe „offensiv / ausgewogen / defensiv“** für die Aufteilung? **Empfehlung: später**, zuerst steuern die Slots
   (Stoßtrupp, Mitte, Rückraum); eine Vorgabe müsste auch KI, Delegation und Mehrspieler bedienen.
6. **Name des Formats** in der App: „Fünf Punkte“ bleibt? **Empfehlung: ja, der Name bleibt, nur die Regel-Erklärung ändert sich.**
