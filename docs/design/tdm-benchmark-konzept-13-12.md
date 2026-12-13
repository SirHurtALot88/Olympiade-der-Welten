# TDM als Benchmark für alle Kampf-Disziplinen (Konzept, 13.12.)

Stand: Konzept und Mockup. Nichts davon ist gebaut. Alle Zahlen sind Startwerte fürs End-Balancing. Es wurde nichts gemessen und nichts bestellt.

- Mockup: `public/mockups/tdm-benchmark-13-12.html` (Tasten 1 bis 7, `?s=3&still=1` für ein Standbild ohne Demo-Leiste)
- Bilder: `docs/design/tdm-benchmark-13-12/` (sieben Szenen in 1920×1080, Anpfiff und Support auch in 2560×1440)
- Aufnahme: `scripts/aufnahme-tdm-benchmark-mockup.mjs`
- Grundlagen: `docs/design/spiel-bibel.md`, `kern-konzept-12-12.md`, `iso-alle-20-konzept-12-12.md`, `welten-und-hindernisse-12-12.md`, `arena-hud-spielerlebnis-28-11.md`

---

## 0 Kurzfassung für Chris

**Was du bekommst**

- Ein Teamdeathmatch, das man gern vier Minuten ansieht. Sechs gegen sechs in einer gemalten Arena mit Tribüne, Säulen und Barrikaden.
- Jede Figur hat eine Rolle, die man sofort sieht: am Bodensymbol und an der Waffe. Nahkämpfer stehen vorn, Schützen dahinter, die Heilerin hinter der Front, der Assassine kommt außen herum.
- Die Figuren berühren sich. Sie rempeln, taumeln, decken einander und treten auch mal nach. Der Schiri pfeift, es gibt Verwarnung, Zeitstrafe und Verletzung.
- Helfen zählt. Wer einen Schlag für die Heilerin abfängt oder heilt, bekommt dafür Impact. In der Tabelle steht dafür eine eigene Spalte „Support“.
- Du kannst eingreifen: Zuruf, Taktik, Auswechseln, Auszeit. Jeder Eingriff hat einen Preis. Und er kann an einer sturen Figur abprallen.
- Die Kamera führt Regie und sagt eine Sekunde vorher an, wohin sie schneidet und warum.
- Zwei Formate: „Respawn“ (vier Minuten, Punkt je Ausschaltung, die letzten 30 Sekunden ohne Rückkehr) und „Last Team Standing“ (bis zu drei Runden ohne Rückkehr).
- Alles, was hier gebaut wird, nutzen danach Mini-DM und Battlefield mit. Teile davon auch Fechten, Breaking und Heben.

**Was es kostet**

- Bau: elf kleine Schritte für Sonnet (Abschnitt 7). Sieben davon ändern nur das Bild. Vier ändern die Wertung und brauchen danach eine neue Abnahme.
- Bilder aus PixelLab: rund 100 bis 170 Generationen für Arena, Requisiten, Effekte und zwei weitere Schiris. Das ist ohne neue Figuren-Animationen gerechnet.
- Neue Animationen (Rempeln, Abwehr, Zaubern, Niederschlag) wären extra: rund 20 bis 40 Generationen je Figur. Die erste Fassung kommt ohne sie aus.

**Was ich von dir brauche** (Einzelheiten in Abschnitt 9)

1. Respawn ja oder nein. Du hast am 21.11. „keine Respawns“ gesagt, die Spiel-Bibel vom 12.12. sagt „TDM-Tote respawnen“. Mein Vorschlag: beides, als zwei Formate.
2. Ein Ja zur Support-Zählung (vier Arten zu helfen, Abschnitt 4).
3. Ob es eine dritte Variante geben soll. Mein Vorschlag: jetzt nicht.
4. Ob neue Animationen bestellt werden dürfen. Mein Vorschlag: erst ohne bauen, dann am Bild entscheiden.

---

## 1 Kontakt-Check: neun Fragen

Gemeint ist das Zielbild aus diesem Konzept. In Klammern der Stand von heute.

| # | Frage | Ziel | Grund |
|---|---|---|---|
| 1 | Zeigt das Bild, was gewertet wird? | Ja (heute: teils) | Jede Ausschaltung, jede Heilung und jeder abgefangene Schlag ist ein Ereignis mit Figur, Ort und Zeit. Bild, Tabelle und Kommentar lesen denselben Strom. Heute wird ein vorab gerechnetes Gefecht abgespielt, Rempler und Deckung kommen darin nicht vor. |
| 2 | Gibt es Körperkontakt? | Ja (heute: nein) | Rempler, Taumeln, Block und Abfangen sind eigene Aktionen. Heute stehen Figuren nebeneinander und tauschen Schaden. |
| 3 | Sind Rollen sichtbar? | Ja (heute: nein) | Fünf Rollen als festes Feld an der Figur, mit Bodensymbol, Waffe und eigenem Platz in der Aufstellung. Heute rät der Code, wer Heiler ist. |
| 4 | Ist Persönlichkeit sichtbar? | Ja (heute: kaum) | Sturkopf hört nicht auf Zurufe, Nachtragender jagt den, der ihn gefällt hat, Beschützer deckt. Das steht als Wort an der Figur und in der Fokuskarte. |
| 5 | Hat Dreck Folgen? | Ja (heute: nein) | Nachtreten bringt einen Vorteil und kann Verwarnung, Zeitstrafe oder eine Verletzung beim Opfer kosten. Je nach Schiri wird mehr oder weniger gesehen. |
| 6 | Bleibt es spannend? | Ja (heute: teils) | Der Stand steht groß oben, die letzten 30 Sekunden ohne Rückkehr drehen Spiele, bei Gleichstand entscheidet die nächste Ausschaltung. |
| 7 | Dauer 3 bis 5 Minuten? | Ja (heute: ja, rund 260 s) | Respawn: feste 4:00 plus Einlauf. Last Team Standing: höchstens drei Runden zu je 75 Sekunden. Keine Zeitlupe. |
| 8 | Gibt es Varianten? | Ja (heute: eine) | Zwei Formate, je Spiel gezogen. Dazu später Arenen mit anderer Deckung. |
| 9 | Mehrere Wege zum Erfolg? | Ja (heute: fast nur Schaden) | Schaden, Aushalten, Helfen, Führen. Ein Team mit Heilerin und standfester Front kann ein stärkeres Schlägerteam schlagen. |

---

## 2 Ist-Stand gegen Ziel

Beleg ist der Code auf `main` (f2c5a4a2), vom Auftraggeber geprüft. Dateien unter `arena-engine/`, Kurzform „82-02:170“ heißt Datei 82-02, Zeile 170.

| Punkt | Ziel | Heute | Lücke | Aufwand |
|---|---|---|---|---|
| Wie das Spiel entsteht | Was man sieht, ist das Gefecht selbst | Vorab-Gefecht `tdmGefecht()`, danach Abspielen mit `tdmReplayStarten` (82-02:170-172, 386, 557; 51-01:505-521; 52-01:1771) | Abspielen bleibt. Das Gefecht muss aber Rempler, Deckung, Fouls als Ereignisse liefern | mittel |
| Respawn | 5 s Wartezeit, 1,5 s Schutz, letzte 30 s keine Rückkehr | Echtes Duell mit `reviveUnit`, `TDM_RESPAWN_SEK=5`, `TDM_SPAWN_SCHUTZ_SEK=1,5` ist toter Pfad. „Letzte 30 s“ gibt es nicht | Respawn ins Gefecht holen, Schlussphase neu | mittel |
| Format | Zwei Formate, je Spiel gezogen | Best of 3 `TDM_SERIE` (82-02:212-260). Kein TDM-Eintrag in `FORMAT_VARIANTEN`. Chris-Zitat 21.11. im Code: „keine Respawns, EIN Kampf bis zum Ende“ (82-02:5-7) | Eintrag in `FORMAT_VARIANTEN`. Die heutige Serie wird Variante 2 | klein |
| Bühne (B1) | Gemalte Arena 28×18, Tribüne, Tore | Iso-Bühne gebaut (61-00), Kachelkarte 28×18 | Boden und Requisiten aus PixelLab, Tribüne, Tore | mittel |
| Kamera (B2) | Regie mit Ansage und Begründung | Nur feste Totale | Regie-Modul fehlt | mittel |
| HUD (B3) | Scorebug, Karten mit Impact, Blatt, eine Leiste | Altes Kampf-HUD | HUD-Profil „Kampf“ nach Spielerlebnis-Muster | mittel |
| Rollen | Festes Feld Rolle + Waffe | `istHeiler(p)` rät (20-01:833) | Feld fehlt, Bildsichtung nötig | klein |
| Verhalten | Slot, Rolle, Persönlichkeit, Lage | `kzwWahl` (82-01:141-182) mit Gewicht 0,6. Zielansage (71-07) wirkungslos | Zielwahl nach Rolle und Groll, Ansage muss wirken | mittel |
| Körper | Rempler, Taumeln, Block, Abfangen | fehlt (B4 bis B8) | Kontakt-Tabelle aus dem Kern-Konzept | groß |
| Ereignisse | Strom mit Wichtigkeit und Etiketten | `takte[].ereignisse` ohne Wichtigkeit | Wichtigkeit 1 bis 10, Etiketten | klein |
| Wertung | Schaden plus Support | Schaden, K.o.-Bonus 15, 0,5 je Takt | Support-Kanäle | mittel |
| Tabelle | Spalte Support und ihre vier Teile | Schd, Heil, Verh, Tank, KO, Leist, Eig | Spalten umbauen, Fußzeile mit Erklärung | klein |
| Schiri, Dreck | Foul, Pfiff, Strafe, Verletzung | fehlt | ganz neu | groß |
| Eingriffe | Zuruf, Taktik, Wechsel, Auszeit | fehlt | ganz neu, Mehrspieler-fähig | groß |
| Blickrichtung | Fünf gezeichnete Richtungen plus Spiegel | Vier Richtungen (`kernBlickWahl`) | Diagonalen nutzen, wo vorhanden | klein |
| Abnahme | rho über 0,80, Pp unter 25 | rho 0,929, Pp 12,5/12,6 | Muss nach jedem Wertungs-Schritt gehalten werden | (Prüfung) |

Die heutigen Abnahmezahlen sind gut. Das ist die größte Gefahr des Umbaus: jeder Schritt an der Wertung kann sie senken. Darum sind Bild und Wertung in Abschnitt 7 streng getrennt.

---

## 3 Das Spiel in vier Minuten

### Ablauf (Format „Respawn“)

| Uhr | Was passiert | Was die Regie zeigt |
|---|---|---|
| Einlauf, 10 s | Teams kommen aus ihren Toren. Der Schiri wird mit Namen und Art vorgestellt. Aufstellung nach Slot | Totale, Einsatzliste, Rollen-Legende (Szene 1) |
| 4:00 bis 3:30 | Die Fronten treffen sich in der Mitte. Schützen suchen Deckung, Magier legen den ersten Kreis | Totale, dann Nahaufnahme Mitte |
| 3:30 bis 1:00 | Wellen. Wer fällt, kommt nach 5 s am eigenen Tor zurück und läuft neu an. Groll entsteht, Flanken öffnen sich, Heiler werden gejagt | Wechsel zwischen Mitte und Flanken, zweites Geschehen im kleinen Fenster (Szenen 2 bis 5) |
| 1:00 bis 0:30 | Letzte Gelegenheit für Wechsel und Auszeit. Wer jetzt fällt, kommt noch einmal zurück | mittlere Nähe |
| 0:30 bis 0:00 | Tore zu. Wer fällt, bleibt liegen. Banner „Letzte 30 Sekunden“ | Totale, ruhig, Stand groß (Szene 6) |
| Ende | Mehr Ausschaltungen gewinnt. Bei Gleichstand läuft es weiter, die nächste Ausschaltung entscheidet. Nach 30 s ohne Entscheidung gewinnt der höhere Team-Impact | kein Schnitt mehr vor der Entscheidung |

Regeln als Startwerte: Wartezeit 5 s, Schutz nach Rückkehr 1,5 s (wer schützt ist, richtet auch keinen Schaden an), Rückkehr immer am eigenen Tor.

### Rollen

| Rolle | Symbol | Platz | Tut | Schwäche |
|---|---|---|---|---|
| Nahkampf | Schwert, rot | vorn | rempelt, blockt, hält die Linie, fängt Schläge ab | langsam gegen Flankenläufer |
| Fernkampf | Pfeil, grün | zweite Reihe, hinter Deckung | Schuss mit sichtbarer Spur, sucht freie Sicht | im Nahkampf fast wehrlos |
| Magie | Stern, violett | zweite Reihe | Zauberkreis am Boden, der sich 1,5 s ankündigt | steht beim Wirken still |
| Heiler | Kreuz, gold | hinter der Front | Heilstrahl auf einen, Heilpuls auf alle im Umkreis, schlägt schwach selbst zu | erstes Ziel aller Assassinen |
| Assassine | Dolch, weiß | außen herum | sticht von hinten (mehr Schaden), flieht danach | fällt schnell, wenn er gestellt wird |

Rolle und Waffe sind feste Felder an der Figur, kein Raten mehr. Die Zuordnung im Mockup ist ein Vorschlag nach dem Aussehen der Sprites. Die echte Liste entsteht in einer Bildsichtung (Schritt P2).

### Persönlichkeit

Verhalten kommt aus vier Quellen, in dieser Reihenfolge: Slot, Rolle, Persönlichkeit, Lage. Beispiele aus dem Mockup:

- **Amber (Renegade, Draufgängerin):** geht als Erste rein, bleibt auch angeschlagen drin, sucht den Stärksten, hört schlecht auf Zurufe, tritt nach.
- **Krolach (nachtragend):** merkt sich, wer ihn gefällt hat, und nimmt sich den nach der Rückkehr vor. Im Bild: roter Ring und das Wort „Revanche“.
- **Runo (Beschützer):** stellt sich zwischen Gegner und Heilerin. Im Bild: Schutzbogen und „hält die Linie“.
- **Devlish (Shotcaller):** ihre Zielansage wird befolgt, so gut es ihr Charisma hergibt.

Jede Eigenart steht als Wort an der Figur, im Einblender oder in der Fokuskarte. Kein Verhalten ohne lesbaren Grund.

### Dreck

Ein Foul ist eine Aktion wie jede andere: Nachtreten gegen Liegende, Schlag nach dem Pfiff, Angriff auf Geschützte. Der Täter bekommt etwas dafür (im Mockup +0,5 für Amber), sonst würde es keiner tun.

- Der Schiri hat einen Blickkegel. Was er sieht, pfeift er. Er steht auf dem Feld und kann verdeckt sein.
- Drei Schiri-Arten (schon freigegeben): streng, blind, bestechlich. Der Name steht in der Einsatzliste, damit man vorher weiß, was heute durchgeht.
- Folgen: erstes Mal Verwarnung, zweites Mal Zeitstrafe (10 s draußen, Team in Unterzahl), grobes Foul sofort Zeitstrafe.
- Das Opfer kann sich verletzen. Verletzt heißt wie überall: raus, nicht einsetzbar, ein Wechsler kommt. Die Chance ist ein kleiner Startwert (2 % je grobem Foul).

Szene 4 zeigt das: Amber tritt nach, der Schiri pfeift, Jorund bleibt liegen, Krolach bekommt Groll auf Amber.

### Support

Kurz: Helfen ist sichtbar und zählt. Genaue Regeln in Abschnitt 4. Szene 3 zeigt Runo, der einen Hieb für Lulu abfängt, während Lulu dahinter Amber heilt.

### Eingriffe des Managers

Zwei Eingriffe je Spiel, dazu eine Auszeit. Sie wirken sofort und ändern nur Verhalten, nie Werte.

| Eingriff | Beispiel | Preis |
|---|---|---|
| Zuruf (ein Ziel oder eine Haltung) | „Auf die Heilerin!“, „Schützt Lulu!“, „Haltet die Linie!“ | Wer vorn stand, läuft mit. Die Front öffnet sich |
| Taktik (gilt bis zum Widerruf) | „Zurückfallen“, „Alles nach vorn“ | Zurückfallen gibt Raum her. Alles nach vorn bringt mehr Fehlschläge und Fouls |
| Auswechseln (beim nächsten Respawn) | Rahel für Alyssa | Die Ausgewechselte sitzt bis zum Schluss. Die Neue kommt kalt aufs Feld |
| Auszeit (einmal) | Formation neu stellen | Groll kühlt ab, aber der Gegner sortiert sich auch |

Ob ein Zuruf ankommt, hängt an der Figur. Das Feld zeigt es vorher: „Kommt an bei 4 von 5“ und „Klappt nicht bei Amber“ (Szene 5). Wer delegiert hat, lässt die KI eingreifen. Das Spiel wartet nie auf einen Menschen. Bei drei Menschen im selben Spiel greift jeder nur in sein eigenes Team ein.

### Kommentar

Zwei Stimmen: Gorrak (laut, parteiisch) und Vex (trocken). Sie reden nur über Ereignisse mit Etikett. Beispiele: Revanche, Schutz, Heilung, Foul, Comeback, kein Respawn. Neben dem Kommentar läuft der Spielverlauf mit Uhrzeit, damit man nachlesen kann, was der Spruch meint.

### Regie

Es gelten die Regeln aus `iso-alle-20-konzept-12-12.md` 1.8. Für TDM heißt das:

- Jedes Ereignis hat eine Wichtigkeit von 1 bis 10. Die Kamera geht zum wichtigsten.
- Sie ist vorher da und sagt eine Sekunde vorher an: „in 1,0 s: Schnitt auf die rechte Flanke, weil Alyssa hinter der Heilerin zusticht“.
- Mindestens 2 s je Einstellung, 3 s zwischen harten Schnitten. Drei feste Nähen: weit, mittel, nah.
- Das zweitwichtigste Geschehen kommt ins kleine Fenster.
- Ein knappes Ende bleibt in der Totale. Kein Schnitt vor der Entscheidung.
- Freier Modus: Klick auf Figur oder Karte, die Kamera folgt. Die Regie meldet sich dann im kleinen Fenster.

---

## 4 Support-Statistik

### Was Support ist

**Support ist der Teil des Impacts, der aus Helfen kommt.** Er ist keine zweite Wertung neben dem Impact, sondern ein Stück davon. In der Karte ist er der schraffierte Teil des Balkens, in der Tabelle eine eigene Spalte.

Vier Arten zu helfen:

| Art | Was zählt | Startwert |
|---|---|---|
| **Abgefangen** | Schaden, den ein Mitspieler bekommen hätte und den der Helfer nimmt (er steht dazwischen oder blockt) | 0,5 je Schadenspunkt |
| **Heilung** | Geheiltes Leben, das wirklich fehlte. Überheilung zählt nicht | 0,5 je Lebenspunkt |
| **Linie halten** | Sekunden, in denen der Helfer einen Gegner im Nahkampf bindet, während hinter ihm (bis 4 m) ein Schütze, Magier oder Heiler steht | 2 je Sekunde |
| **Vorlage** | Schaden an einem Gegner in den 3 s, bevor ein Mitspieler ihn ausschaltet | 8 je Vorlage (halber K.o.-Bonus) |

Die Punkte werden wie Schaden auf die Impact-Skala umgerechnet. Die Zahlen im Mockup sind Beispielwerte.

**Der Preis:** Wer deckt oder heilt, schlägt in der Zeit nicht selbst zu und verbraucht Puste. Das ist dieselbe Logik wie beim Klettern („der Helfer zahlt mit Stillstand und Puste“). So wird Support nicht zum Gratis-Impact.

### Welches Matrix-Gewicht in welche Aktion fließt

Die Matrix wird nur gelesen. Die Gewichte sind die geltenden für TDM.

| Attribut | Gewicht | Eigene Leistung | Support |
|---|---|---|---|
| Power | 28 | Schaden, Wucht beim Rempler | Vorlage (Schaden vor fremder Ausschaltung) |
| Health | 20 | Leben, Standfestigkeit | Abfangen: wie viel fremden Schaden man schlucken kann |
| Stamina | 14 | Puste für Sprints und Schläge | Linie halten: wie lange man bindet |
| Spirit | 12 | Elan nach Rückkehr, Aufbäumen | Stärke von Heilstrahl und Heilpuls |
| Charisma | 10 | Zielansage wird befolgt | Zurufe kommen an, Mitspieler folgen in die Deckung |
| Determination | 6 | Taumeln endet früher | steht nach dem Abfangen schneller wieder |
| Intelligence | 6 | Flächenzauber, Kreis sitzt | Heilpuls trifft mehr Mitspieler, Schutz zur rechten Zeit |
| Awareness | 2 | läuft aus dem Zauberkreis | sieht den Assassinen kommen und stellt sich davor |
| Torment | 2 | Finisher | (keiner) |

### So bleibt die Matrix geschont

- `official-discipline-weights.ts` wird nicht angefasst.
- **Die Rolle bestimmt nur die Form der Leistung, nicht ihre Höhe.** Eine Heilerin mit schwacher TDM-Eignung heilt schwach. Sonst würde die Rolle die Eignung aushebeln und rho fiele.
- Support wird aus denselben Attributen gespeist wie die eigene Leistung, im selben Verhältnis. Er ist ein anderer Weg zu denselben Punkten, kein zusätzlicher Topf.
- Pflichtprüfung nach dem Bau: rho in einem Spiel und Pp-Abweichung höchstens 25, auf zwei Saatstämmen. Bei Konflikt hat rho Vorrang. Fällt rho unter die Schranke, werden zuerst die vier Startwerte gesenkt.
- Reihenfolge: Support zuerst nur anzeigen (Wertung unberührt), dann messen, dann erst in die Wertung nehmen.

---

## 5 Varianten und Wertung

| | Variante 1: Respawn | Variante 2: Last Team Standing | Variante 3: Champion-Duell |
|---|---|---|---|
| Stand | Empfehlung als Hauptformat | Empfehlung als zweites Format | vorerst nicht (im Kern-Konzept so entschieden) |
| Regel | 4:00, Rückkehr nach 5 s, letzte 30 s ohne Rückkehr | Keine Rückkehr. Bis zu drei Runden, Runde höchstens 75 s | Je Team ein Champion im Einzelkampf, der Rest feuert an |
| Teamwertung | Ausschaltungen | Gewonnene Runden. Läuft die Uhr ab, gewinnt, wer mehr stehen hat | (offen) |
| Spannung | Wellen, Comeback, Schlussphase | Jede Ausschaltung wiegt schwer, Überzahl | (offen) |
| Im Mockup | Szenen 1 bis 6 | Szene 7 | nicht gezeigt |

Variante 2 ist im Kern das, was heute als Best of 3 läuft. Sie hat keinen schrumpfenden Ring. Wer in einer Runde fällt, steht bis zur nächsten sichtbar am Tor.

**Wertung für beide Formate**

- Teamwertung wie oben. Sie steht groß im Scorebug.
- Einzelwertung (Impact) bleibt, was sie ist: Schaden, K.o.-Bonus 15, Präsenz 0,5 je Takt. Neu dazu kommt Support nach Abschnitt 4.
- Die Karte zeigt Impact, Abstand zur Erwartung und den Support-Anteil. „On Fire“ ab +0,8 über Erwartung.
- Das Format wird je Spiel gezogen (`FORMAT_VARIANTEN`, Abfrage nur über `formatVarianteFuer`). Jedes Format hat Rückweg-Schalter, Stempel und Schutzsumme.

---

## 6 Gemeinsamer Kampf-Kern

Ziel: einmal bauen, viermal nutzen. „voll“ heißt, der Baustein wird ohne Änderung genutzt. „Teil“ heißt, nur ein Ausschnitt.

| Baustein | TDM | Mini-DM | Battlefield | Fechten, Breaking, Heben (Kontakt) | Anmerkung |
|---|---|---|---|---|---|
| Gemalte Arena-Bühne und Prop-Katalog | voll | voll, kleinere Arena | voll, größere Karte | Teil (Bühne ja, Deckung nein) | Arena als Datensatz: Umriss, Deckung niedrig/hoch, Tore, Wege |
| Rollen- und Waffen-Felder | voll | voll | voll | Teil (Waffe ja, Rolle nein) | Ein Feld je Figur, aus der Bildsichtung |
| Verhalten (Kopf): Slot, Rolle, Persönlichkeit, Lage | voll | voll, ohne Teamrollen | voll, plus Ziel „Punkt halten“ | Teil (Persönlichkeit ja) | Baut auf `kzwWahl`, `kzwBewegen`, `kzwKlugheit`, `leitePers` auf |
| Körper: Kollision, Rempler, Taumeln, Block | voll | voll | voll | voll | Die Kontakt-Tabelle aus dem Kern-Konzept. Größter gemeinsamer Nutzen |
| Aktionen-Baukasten (Hieb, Schuss, Kreis, Heilung, Stich) | voll | voll | voll | Teil (Hieb, Stoß, Griff) | Jede Aktion: Ankündigung, Wirkung, Erholung |
| Ereignisstrom mit Wichtigkeit und Etiketten | voll | voll | voll | voll | Eine Quelle für Bild, Tabelle, Kommentar, Regie |
| Regie und Kamera | voll | voll | voll, plus Übersichtskarte | voll, meist nah | Regeln sind gleich, nur die Wichtigkeiten je Disziplin anders |
| Schiri, Dreck, Verletzung | voll | voll | Teil (kein Schiri auf dem Feld, Fouls über Meldung) | voll | Schiri-Art als Stempel des Spiels |
| Support-Statistik | voll | entfällt (jeder gegen jeden) | voll, plus „Punkt gehalten“ | entfällt | Kanäle sind je Disziplin wählbar |
| Eingriffe | voll | Teil (nur Zuruf an die eigene Figur) | voll | Teil (Zuruf, Auszeit) | Preise je Disziplin |
| Kommentar-Etiketten | voll | voll | voll | voll | Etiketten gemeinsam, Sprüche je Disziplin |
| HUD-Profil „Kampf“ | voll | voll, eine Rangliste statt zwei Seiten | voll, plus Punkte-Anzeige | Teil (Duell-Profil) | Scorebug, Karten, Blatt, Leiste |

**Was nur TDM gehört**

- Respawn-Regel, Spawnschutz und die Schlussphase ohne Rückkehr.
- Team-Zählung nach Ausschaltungen und die Entscheidung bei Gleichstand.
- Die Runden-Logik von Last Team Standing.
- Die Arena 28×18 mit zwei Toren und ihrer Deckung.
- Die Startwerte der vier Support-Kanäle.

---

## 7 Bau-Reihenfolge für Sonnet

Grundsätze für alle Schritte:

- Engine-Module unter `arena-engine/` ändern, dann `node scripts/engine-zusammensetzen.mjs`. Nie die zusammengesetzte Datei bearbeiten.
- Neue Regeln stehen im Spielstand, nie in einer Prozess-Variable. Anlegen mit `node scripts/neue-regel.mjs`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Regel.
- Schritte „nur Bild“ dürfen den Fingerabdruck nicht bewegen: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`. Neue Felder an Figuren in eine WeakMap, nicht ans Objekt.
- Schritte „Wertung“ brauchen ein unabhängiges Opus-Review, neue Soll-Datei (`--soll-schreiben`), die geänderten Zeilen im PR und eine neue Abnahme (rho, Pp, Dauer).
- Jeder sichtbare Schritt endet mit Aufnahmen aus der echten App in 1920×1080 und 2560×1440 neben dem Mockup.

| PR | Inhalt | Wertung | Stempel und Rückweg | Fertig wenn |
|---|---|---|---|---|
| P1 | Ereignisstrom: Wichtigkeit 1 bis 10 und Etiketten an `takte[].ereignisse` | nein | `seasonState.arenaKern` (`arenaKernAktivFuer`), Rückweg `OLY_ARENA_KERN=alt` / `alt-sofort` | Jedes TDM-Ereignis trägt beides, Fingerabdruck unverändert |
| P2 | Rollen- und Waffen-Feld je Figur (Datei aus Bildsichtung), `istHeiler` liest das Feld | nein, solange der Heiler-Kreis gleich bleibt. Sonst ja | `arenaKern` | Liste von Chris bestätigt, Bodensymbol und Rolle stehen in Karte und Blatt |
| P3 | HUD-Profil „Kampf“: Scorebug, Karten, Blatt mit Support-Spalten (noch leer), eine Leiste | nein | `arenaKern` | Abgleich gegen Szene 1 und 3, kein Seitenscroll |
| P4 | Bühne: gemalter Boden, Tore, Säulen, Barrikaden, Tribüne aus bestellten Bildern | nein, wenn Deckung wie heute wirkt | `arenaKern` | Abgleich gegen Szene 1 in beiden Größen, keine Kachelfugen |
| P5 | Regie: Schnittwahl, Ansage, Begründung, kleines Fenster, freier Modus | nein | `arenaKern` | Regeln 1.8 als Tests, Abgleich gegen Szene 2 |
| P6 | Support nur zählen und anzeigen (vier Kanäle aus dem Strom) | nein | `arenaKern` | Spalten gefüllt, Fingerabdruck unverändert |
| P7 | Format: `FORMAT_VARIANTEN`-Eintrag für TDM (Respawn, Last Team Standing), Respawn mit Schutz und Schlussphase im Gefecht | **ja** | Format-Stempel mit Schutzsumme, Rückweg `OLY_TDM_FORMAT=alt` / `alt-sofort` | Beide Formate laufen, Dauer 3 bis 5 min, rho und Pp gehalten, Soll neu |
| P8 | Körper: Kollision, Rempler, Taumeln, Block, Abfangen. Verhalten nach Rolle, Groll, wirksame Zielansage | **ja** | `arenaKern` (Version hochzählen) | Kontakt-Tabelle als Tests, Abnahme gehalten, Soll neu |
| P9 | Support in die Wertung (Startwerte aus Abschnitt 4) | **ja** | `seasonState.tdmSupport`, Rückweg `OLY_TDM_SUPPORT=aus` / `aus-sofort` | rho über 0,80 und Pp höchstens 25 auf zwei Saatstämmen, Soll neu |
| P10 | Schiri, Fouls, Verwarnung, Zeitstrafe, Verletzung | **ja** | `seasonState.arenaDreck`, Rückweg `OLY_ARENA_DRECK=aus` / `aus-sofort` | Abgleich gegen Szene 4, Verletzte sind danach nicht einsetzbar, Abnahme gehalten |
| P11 | Eingriffe: Zuruf, Taktik, Wechsel, Auszeit. Mehrspieler und Delegation | **ja** (Verhalten ändert Ergebnisse) | `seasonState.arenaEingriffe`, Rückweg `OLY_ARENA_EINGRIFFE=aus` / `aus-sofort` | Schreibweg über `authorizeServerRoomWrite`, KI greift für delegierte Teams ein, Abgleich gegen Szene 5 |

Die Abnahme misst gegen die reine Eignung, also ohne Eingriffe. P11 braucht darum zusätzlich den Nachweis, dass ein Spiel ohne Eingriff genauso läuft wie vorher.

Die Namen der neuen Stempel und Schalter sind Vorschläge. Das Regel-Werkzeug legt sie an.

### PixelLab-Bedarf (nur Vorschlag, nichts bestellt)

Preise nach `iso-alle-20-konzept-12-12.md` 5.1. Rahmen im Dezember: 5000 Generationen im Monat.

| Was | Stücke | Generationen (grob) | Freigabe |
|---|---|---|---|
| Bodenset Sand-Arena (zertreten, Kreide, Blut alt) | 1 Set | 10 bis 20 | frei |
| Säule heil und zerbrochen, Barrikade, je zwei Varianten | 6 | 6 bis 10 | frei |
| Spawntor Heim (Bogen mit Gitter) und Gast (Fahnenpfosten), offen und zu | 4 | 8 bis 12 | frei |
| Arenamauer als Segmente, gerade und Ecke | 4 | 4 bis 8 | frei |
| Tribüne als großes Bild, zwei Seiten | 2 | 25 bis 50 | frei |
| Publikum: Gruppen sitzend und jubelnd | 6 | 6 bis 10 | frei (Kulisse) |
| Kommentatoren-Kabine | 1 | 2 bis 4 | frei |
| Effekte: Zauberkreis, Heilstrahl, Heilpuls, Schutzbogen, Respawn-Licht, Pfeil, Lavakugel, Zauberkugel | 8 | 8 bis 12 | frei |
| Kommentatoren-Porträts Gorrak und Vex | 2 | 2 bis 4 | frei |
| Schiri „blind“ und „bestechlich“ mit Grundanimationen und Pfiff | 2 Figuren | 44 bis 76 | freigegeben, Kostenschätzung vorab |
| **Summe ohne neue Animationen** | | **rund 115 bis 205**, nach Abzug dessen, was schon da ist, eher 100 bis 170 | |
| Neue Animationen Rempeln, Abwehr, Wirken, Niederschlag | je Figur 4 | 20 bis 40 je Figur | **nur mit Chris-Freigabe** |

Schon vorhanden und im Mockup genutzt: alle Figuren mit Lauf, Angriff, Treffer, Tod; der Schiri mit Pfiff; Blut-, Hieb- und Staub-Effekte; Fackel, Feuerkessel, Schädelpfeiler, Knochenhaufen und zwei Zuschauer aus der Höllen-Welt.

Ohne neue Animationen geht die erste Fassung so: Rempler ist die Angriffs-Animation mit Ruck nach vorn, Taumeln ist die Treffer-Animation mit Versatz, Wirken ist die Angriffs-Animation plus Kreis am Boden, Block ist der Stand plus Schutzbogen.

---

## 8 Mockup-Abgleich

Das Mockup ist ein Standbild je Szene. Es bewegt sich nichts.

**Drin**

- Iso-Raute 2:1, gemalter Boden ohne Kachelfugen, Arena 28×18 m mit runden Ecken, Tribüne mit Publikum, zwei Tore, Säulen, Barrikaden, Kabine.
- Sieben Szenen: Anpfiff, Mittelphase, Support, Dreck, Eingriff, Schlussphase, Last Team Standing.
- Rollen an Bodensymbol und Waffe, Rollen-Legende, Einsatzliste mit Schiri-Name.
- Rempler mit Taumeln, Revanche-Ring, Zauberkreis, Schuss mit Spur, Heilstrahl und Heilpuls, Stich von hinten, Schutzbogen.
- Foul, Pfiff, Zeitstrafe, Verletzung. Eingriff-Feld mit Preis und „klappt nicht“. Fokuskarte in Worten.
- Regie-Feld mit Ansage und Grund, kleines Fenster, Karte mit Bildausschnitt, Kommentar mit Etiketten, Spielverlauf, Top 3, „läuft nicht“.
- Tabelle mit Spalte Support und ihren vier Teilen, Support-Anteil im Balken der Karte.

**Angepasst**

- Sprites stehen 1:1 in der Welt. In der Totale sind die Figuren darum klein. Die Nähe kommt über die Zoomstufen.
- Die Rollen-Legende steht in der linken Spalte statt über der Arena, damit sie nichts verdeckt.
- In Szene 3 und 5 stehen die Figuren weiter auseinander als im echten Gefecht, damit Namen und Hinweise lesbar bleiben.
- Das Gast-Team ist eine Schaufenster-Auswahl von Figuren mit Diagonal-Sprites, kein echter Kader.
- Der knappe Spielstand ist gestellt. Nach echter Eignung wären die Death Peaches im TDM klar unterlegen.

**Fehlt**

- Bewegung und Ton. Übergänge der Kamera.
- Eigene Animationen für Rempeln, Abwehr und Wirken (im Bild sind es Angriff und Treffer).
- Variante 3 und andere Arenen.
- Porträts der Kommentatoren (im Bild nur Buchstaben G und V).

**Echte Sprites oder nur gemalt**

| Aus echten Sprites | Nur im Mockup gemalt (zu bestellen) |
|---|---|
| Alle 12 Figuren samt Wechsler-Porträts, Schiri mit Pfiff | Sandboden, Kreidelinien, Spawnzonen |
| Angriff, Treffer, Tod, Lauf in fünf Richtungen plus Spiegel | Tribüne und das Publikum auf den Rängen, Mauer |
| Blut (Spritzer, Lache, Fontäne), Hieb, Bodenstaub | Beide Tore, Kabine |
| Fackel, Feuerkessel, Schädelpfeiler, Knochenhaufen, zwei Zuschauer-Gruppen | Säulen (heil, zerbrochen), Barrikaden |
| Team-Logos, Porträts, TDM-Icon | Zauberkreis, Heilstrahl, Heilpuls, Schutzbogen, Geschosse mit Spur, Schiri-Blickkegel, Verletzt-Kreuz, Zuruf-Blasen |

---

## 9 Offene Entscheidungen an Chris

| # | Frage | Empfehlung | Warum |
|---|---|---|---|
| 1 | **Respawn-Widerspruch.** 21.11.: „keine Respawns, EIN Kampf bis zum Ende“. Spiel-Bibel 12.12.: „TDM-Tote respawnen“. Was gilt? | Beides als Formate. Respawn (4:00, letzte 30 s ohne Rückkehr) ist das Hauptformat. Der heutige Kampf ohne Rückkehr bleibt als „Last Team Standing“ | Respawn gibt Wellen, Groll und Comebacks. Die Schlussphase ohne Rückkehr holt „ein Kampf bis zum Ende“ in jedes Spiel |
| 2 | **Support-Definition.** Vier Arten: Abgefangen, Heilung, Linie halten, Vorlage. Teil des Impacts, kein eigener Wert | Ja. Erst nur anzeigen, dann messen, dann werten | So sieht man die Zahlen, bevor sie etwas entscheiden |
| 3 | **Variante 3** (Champion-Duell oder Arena mit Umweltgefahr) | Jetzt nicht. Nach dem Bau von 1 und 2 neu ansehen | Zwei Formate reichen für den Benchmark. Eine Umweltgefahr ist später als Arena-Variante billig |
| 4 | **Neue Animationen** für Rempeln, Abwehr, Wirken, Niederschlag | Erst ohne bauen. Danach an echten Aufnahmen entscheiden, zuerst nur für die Kader der Menschen | 20 bis 40 Generationen je Figur. Das summiert sich schnell |
| 5 | **Rollen-Liste.** Wer ist Nahkampf, Fernkampf, Magie, Heiler, Assassine? | Sonnet macht einen Vorschlag je Figur mit Bild, du gehst einmal drüber | Die Rolle muss zum Aussehen passen, sonst wirkt sie falsch |
| 6 | **Eingriffe: wie viele?** | Zwei je Spiel plus eine Auszeit | Genug, um ein Spiel zu drehen. Zu wenig, um dauernd zu klicken |
| 7 | **Foul lohnt sich.** Darf Nachtreten dem Täter Impact bringen? | Ja, klein (+0,5), mit Risiko Zeitstrafe | Ohne Lohn gibt es keinen Dreck. Mit zu viel Lohn wird er Pflicht |
| 8 | **Gleichstand.** Nächste Ausschaltung entscheidet, nach 30 s der höhere Team-Impact | Ja | Kein Unentschieden, kein Würfel |
