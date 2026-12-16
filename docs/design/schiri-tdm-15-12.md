# Schiris im TDM (Baustein P10, 15.12.; Umbau „nur echter Dreck“ am Abend)

Baut auf dem Schiri-Kern (PR #2344), den Schiri-Figuren (PR #2350) und den Beziehungen (PR #2348) auf. Server-Standard seit 16.12. an (Stempel `schiriRegel`, Server `OLY_SCHIRI`, siehe `einschalten-zeitfahren-tdm-15-12.md`).

## Chris' Anlass (15.12., 21:15)

„Wenn Leute wirklich cheaten und es einen Platzverweis gibt … in Team Deathmatch geht es ja darum, andere zu killen. Da wird man ja nicht bestraft fürs Killen.“ Die erste Fassung pfiff Rempler, Blocks und harte Treffer mit kleiner Chance; das bestrafte genau das, worum es im TDM geht. Chris fand Spawn-Camping und „Gegner in Fallen stoßen“ lustig, und: **der KI muss bewusst sein, dass es ein Regelverstoß ist, aber einen Vorteil bringt.**

## Was jetzt im TDM gepfiffen wird

**Normale Rempler, Blocks und Treffer werden nie gepfiffen.** Gepfiffen wird nur Dreck, nur im Format Respawn mit Körper, nur bei echter Nähe (beide in Rechnung UND Bild, höchstens 2,0 m = 88 Punkte, Nahkämpfer):

| Art | Was passiert | Vorteil des Täters | Schwere (vor Neigung) |
|---|---|---|---|
| **camp** (Spawn-Camping) | Ein Nahkämpfer schlägt einen Gegner, der gerade am Tor zurückgekehrt ist | Der Rückkehrschutz (−60 % Schaden) gilt nicht, voller Schaden | 0,42 (Gelb) |
| **heiler** (von hinten) | Ein Nahkämpfer schlägt einen Heiler mitten im Heilen von der Seite oder von hinten (Winkel zum Patienten über etwa 45°) | Der Schlag trifft sicher, die Deckung des Heilers zählt nicht, Schwachstelle | 0,40 (Gelb) |
| **falle** (Stoß) | Im Auslöse-Takt der Stachelfalle stößt ein Nahkämpfer seinen Gegner (höchstens 1 m weit) in die Ellipse, statt zu schlagen | Der Gestoßene kann nicht über die Stacheln springen; Falle-Schaden und ein K.o. dadurch gehen auf das Konto des Stoßers | 0,60 (Zeitstrafe) |

Strafen ohne Punktabzug: Gelb ist die Verwarnung, Zeitstrafe 15 s (der Bestrafte verlässt das Feld, kehrt am Tor zurück, ohne Schutz), Rot (Platzverweis) nur bei Wiederholung, weil die Schwere allein nie über 0,92 kommt. Heilen und Abfangen sind nie ein Foul, Schüsse aus der Ferne auch nicht. „Schiri anrempeln oder bestechen“ gibt es noch nicht (kein Spielzug dafür).

## Die KI entscheidet bewusst (`tdmDreckVersuch` in 82-05)

Bei jeder Gelegenheit rechnet die KI: `Punktzahl = Nutzen + Neigung + Rückstand + Spätphase − Risiko + kleiner fester Würfel`, sie wagt ab 0,5.

- **Nutzen** = Grundwert der Art + 2,5 × der Anteil am Startleben des Opfers, den sie mehr macht als sauber, plus Sondernutzen (K.o. möglich, Patient fast tot, Opfer schon angeschlagen).
- **Risiko** = Wahrnehmung des Schiris (Sehschärfe × Abstand × freie Sicht, die KI kennt den Typ) × Gewicht der Strafe, die sie träfe (Verwarnung 0,28, Zeit 0,6, Rot 1,0, bei Vorstrafen eine Stufe höher) × 1,25.
- **Neigung** = Persönlichkeit (Draufgänger +0,10 … Bollwerk −0,06), Regler Disziplin (±0,06), Rivale bis +0,08, Freund bis −0,03, mal 1,5.
- **Spielstand:** wer zurückliegt (je Punkt 0,08, höchstens 3), wagt mehr; wer vorn liegt, weniger; in der zweiten Spielhälfte bis +0,1.
- Je Kämpfer höchstens ein Versuch alle 8 Takte (20 s). Jede Entscheidung (auch Verzicht) steht mit Nutzen, Risiko und Punktzahl in `gefecht.schiri.dreck`.
- Der blinde Okto Binde (Sehschärfe 0,4) lässt mehr Dreck zu als der aufmerksame Brando Bizeps (0,75); Test `tdm-schiri-p10.test.ts` prüft, dass das Risiko bei Okto kleiner ist.

## Bild

Die Tat selbst (Ereignis `dreck`): rote Linie vom Täter zum Opfer, ein Wort am Täter („Spawn-Camping!“, „Von hinten!“, „Schubser!“), eine Zeile im Feed; der Stoß in die Falle läuft vor dem Auslösen der Falle, das Opfer wird in die Ellipse gesetzt (Ereignis `falle` trägt `von`: „X wird von Y in die Stachelfalle gestoßen“). Danach der Pfiff wie gehabt (Schiri läuft zur Szene, Pfiff-Animation, Karte, Ring am Bestraften, heller Ring am Opfer, Geist über Wand und Säulen, Einblender). **Übersehener Dreck:** Ereignis `foul-frei`, kurzer Einblender „NICHT GESEHEN: Schiri X hat nichts gesehen: Y kommt davon“, grauer Ring, keine Karte, keine Strafe; der Dreck wirkt trotzdem. Regie: `dreck` Wichtigkeit 4, `foul-frei` 3, Pfiffe wie vorher; die Kamera nimmt Täter, Opfer und den Schiri ins Bild. Der Schiri stellt sich beim Stoß so, dass er nicht auf dem Ort steht, an dem das Opfer landet. **PM-Nachbesserung 15.12. abends:** Der Schiri wird im Bild nie hinter ein HUD-Fenster gezeichnet (Spielerlisten samt Rollen-Fenster, Karte und Kleines Fenster, Mannschaftsleiste; `tdmSchSichtPunkt`, reine Anzeige, Protokoll unverändert). Zwei Urteile im selben Moment (z. B. zwei Pfiffe oder ein Pfiff und „nicht gesehen“) laufen nacheinander: das zweite beginnt erst, wenn Karte und Pfiff des ersten beendet sind (`tdmSchTermin`, 1,8 s), samt Karte, Ring und dem Verlassen des Feldes.

## Zahlen (Probe, keine Messung)

40 Gefechte der Kaderfamilie: Gelegenheiten Falle 75, Camping 25, Heiler 2; gewagt Falle 35, Camping 7, Heiler 2 (rund 1,1 Stöße, 0,2 Camping, 0,05 Heiler je Spiel). Pfiffe je Spiel etwa 0,35, übersehen etwa 0,75. Heiler von hinten ist von Natur aus selten (Heiler stehen hinter ihrem Patienten). Alle Härten und Gewichte stehen in `TDM_SCHIRI.dreck` (82-05).

## Fallen und Regeln

- Anzeige-Zustand der bestraften Figur in `tdmStrafeAus` (WeakSet), nie am Kämpfer; ohne Umschlag ist `SCH = null` und das Gefecht rechnet Zeichen für Zeichen wie vorher (Fingerabdruck unverändert, Soll `data/generated/wertung-fingerabdruck-soll.json`).
- Der Stoß wirkt erst nach den Schlägen des Taktes (Bild = Wertung: danach schlägt keiner mehr aus der alten Nähe). Der Stoßer schlägt in dem Takt nicht.
- Der Dreck ist Schiri-gebunden: ohne Schiri gibt es weder Dreck noch Foul. Nähe und Heilen-nie-Foul bleiben aus der ersten Fassung.
- Port und Kern haben dieselben Texte (`ART_TEXTE` im Kern, `TDM_SCH_DRECK_TEXT` im Port, der Test vergleicht ohne Umlaute).
- Aufnahme-Hebel: `window.__arena.tdmSchiriErzwinge(true)` (die KI wagt jeden möglichen Dreck, der Schiri sieht ihn), `tdmSchiri("an"|"aus"|null)`; Sonden `tdmSchiri`, `tdmSchiriStand` (mit `letzt`, `frei`, `dreck`), `tdmSchiriKern`.

## Nicht in diesem Baustein

Beziehungs-Buchung der Fouls (Revanche), Kommentar, Einsatzlisten-Anzeige (wer pfeift), Zeitfahren und Mini-DM, Schiris ohne Figur, Bestechung und Schiri-Anrempeln als Zug, Nachtreten gegen Liegende (wer am Boden liegt, ist im Spiel kein Ziel; Spawn-Camping deckt den Fall ab), Messung. Zahlen wollen eine Messung nach Chris' Ja.
