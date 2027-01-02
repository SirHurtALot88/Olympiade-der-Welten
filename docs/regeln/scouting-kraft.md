# Scout-Kraft: Punkte, Vergessen, Duelle (22.12.)

Chris, 22.12., wörtlich: „ich möchte schon dass es recht fix geht mit dem scouting damit man auswahl hat“, „dass nach längerer zeit ohne scouting ein spieler langsam wieder ‚vergessen‘ wird“, „wenn er nicht mehr bei 100% ist rutscht er quasi bie ner suche auch wieder in den nicht 100% pool und kann gescoutet werden“, „gegner gegen die man direkt spielt werden mit jedem duell etwas mehr aufgedeckt“, „so muss man auch nicht einzelne scouts zuweisen sondern scouting punkte die man verteilt“, „weltstars kennt jeder zu 25-30%“.

Konzept (abgenommen): `docs/design/scouting-neu-konzept-22-12.md`. Stempel `scoutKraft`, nur neue Spiele, Rückweg `OLY_SCOUT_KRAFT=alt`, Notbremse `alt-sofort`.

## Wo was liegt
- Zahlen (alle Stellschrauben): `lib/scouting/scout-kraft-zahlen.ts`
- Rechnung und Speicher: `lib/scouting/scout-kraft.ts`
- Spieltag (Profile = Aufträge): `lib/scouting/scout-auftraege.ts` (`laufeScoutKraft`), Duelle: `lib/scouting/scout-duell-wissen.ts`
- Leser: `scouting-reveal-state.ts` (Stufe aus Prozent), `lib/ai/ki-nebel.ts`, `scout-sicht.ts` (Spannen). Keine zweite Wissens-Rechnung anlegen.

## Regeln
- 1 Punkt = 1 % Wissen bei einem Spieler. Punkte je Spieltag nach Büro-Stufe 0 bis 5: 500/600/750/900/1100/1300.
- Höchstens 3 Profile (Aufträge); Anteil wenig/normal/viel; Regler tief (0) bis breit (1), Standard 2/3. Ohne Profil sucht der Chefscout allgemein.
- Je Profil: 0,9 × Regler für neue Spieler (auf 25 %), der Rest je zur Hälfte auf „halb“ (bis 50 %) und „ganz“ (bis 100 %, Favoriten zuerst). Standard = 60/20/20.
- **Weniger Profile gehen tiefer** (Chris 22.12., `scoutKraftNeuPunkte`): In Standardstellung sieht auch ein einzelnes Profil nur etwa so viele neue Spieler an wie eines von dreien, der Rest vertieft; Regler Richtung breit holt bis zum vollen Anteil dazu. Ohne Profil bleibt der Blick breit. Vor dem Draft (8.000, ein Team): 1 Profil 118 leicht / 85 halb / 85 ganz, 3 Profile 242 / 64 / 30, breit 338 / 16 / 8 (je mit 50 Weltstars).
- Vergessen: über 50 % nach 10 Spieltagen ohne Kontakt −2 % je Spieltag, aber nur bis 50 %. Unter 50 % je Saisonpause −3 Punkte. Halbes Wissen bleibt.
- Duell: jeder eingesetzte Gegner +15 %, zuerst die Attribute der gespielten Disziplin.
- Die 50 größten Namen (Marktwert) kennt jeder mindestens zu 30 %.
- Keine Scout-Zuteilung, keine Gebühr je Auftrag, kein Büro-Zuschlag auf die Wissensstufe (Stufe 5 nur bei 100 %).
- Mensch und KI gleich.
- Ziel je Profil: „halb“ (50 %) oder „ganz“ (Standard). Ist alles Passende so weit oder passt niemand, kommt EINMAL je Profil eine rote Pflicht-Meldung (Chris 22.12.: „inbox benachrichtigung als blocker“). Je Spieltag eine Meldung, gelesen = weiter. Nur eigene Aufträge auf manuell geführten Teams; KI-Aufträge nicht. Modul `lib/foundation/inbox-scout-fertig.ts`.

## Wie schnell die Welt bekannt wird (Rechnung 22.12.)
Chris, 22.12.: „ich will ja dass spieler immer mehr bekannt werden, nach 20 seasons würde es mich auch gar nicht stören wenn man alle halb oder genau kennt“.
Von rund 2970 fremden Spielern kennt man mindestens halb (Suchprofile wechseln je Saison; mit immer gleichen Profilen langsamer):

| Büro-Stufe | Saison 1 | 3 | 5 | 10 | 20 |
|---|---|---|---|---|---|
| 0 | 140 | 300 | 470 | 910 | 2420 |
| 1 | 160 | 360 | 560 | 1090 | 2590 |
| 2 | 180 | 430 | 680 | 1800 | 2600 |
| 3 | 210 | 500 | 800 | 2370 | 2600 |
| 4 | 240 | 590 | 1200 | 2460 | 2600 |
| 5 | 270 | 690 | 1790 | 2480 | 2600 |

## Oberfläche Scout-Plan (erste Scheibe)

- Seite Scouting in Spielen mit `scoutKraft`: `app/foundation/scouting-plan/` (Suchprofile und Scout-Mappe). Alles über fremde Spieler rechnet der Server (`app/api/scouting/plan`, `lib/scouting/scout-plan-ansicht.ts`), der Browser zeigt nur an.
- Suchprofil (`filter.profil`, `lib/scouting/scout-profil.ts`): sucht nur nach dem ersten Eindruck; Seite und Spieltagslauf nutzen dieselben Funktionen.
- **Einmalig 8.000 Punkte vor dem Draft** (`SCOUT_KRAFT_VOR_DRAFT`), derselbe Stempel `scoutKraft`: läuft mit „Scouts losschicken“ (eigenes Team und alle KI-Teams) oder spätestens, wenn alle Menschen die Startwahl im Draft getroffen haben. Je Team einmal (`scoutWissen.vorDraft`).
- Offen: Scouting-Büro, Draft-Reise, Fragerunde, Probetraining, Tutorial (eigene Aufträge).

## KI-Scouts suchen vor dem Draft gezielt (Chris, 23.12.; Stempel `kiScoutZiel`, nur neue Spiele, Rückweg `OLY_KI_SCOUT_ZIEL=alt`)

„da muss die KI auch smart genug sein, die Erwartungen, die sie auch wirklich hat, kompakt in 3 Scout-Bereiche zu kriegen, damit sie auch besser
picken kann und nicht sagt, ja, ich pick einfach dann auf gut Glück und 97% der Picks sind random.“ „die Wizards in den Mental-Bereich scouten und
vielleicht auch nochmal genauer ein zweites Scouting [...] nur auf die 5 Disziplinen. Und als drittes vielleicht nochmal ein etwas breiteres, aber
schwächeres“. „Die würden wahrscheinlich eher mal ein Risiko eingehen als so ein Team wie Mortal Sin“, „70 finde ich auch ein guter Benchmark.“

- Jedes KI-gesteuerte Team (auch „Voll KI“) ohne eigenes Profil bekommt drei echte Suchprofile (`lib/scouting/scout-ki-draft-ziel.ts`, Regler in
  `KI_SCOUT_PROFILE`): Hauptbereich mit Kartenfarbe in der oberen Preisklasse, die Disziplinen des Hauptbereichs in der mittleren, breit und flach
  darunter. Nur Kriterien, die auch ein Mensch wählen kann; dieselben 8.000 Punkte. Bei „Voll KI“ läuft der Lauf beim Draftstart (`starteLigaDraft`).
- Kleine Vorliebe für Bekannte im Startdraft (`scout-ki-bekannt.ts`): vorsichtige Manager mehr, risikofreudige weniger (`bias.riskTolerance`).
- Gemessen (4 Probedrafts, gleiche Saat, 40 Klubs): 60 % der KI-Picks gescoutet (vorher 4 %), die ersten drei Picks rund 95 %; vorsichtige Teams
  65 %, mutige 55 %; alle 16 Spieler, niemand im Minus. Ungescoutet bleiben vor allem die billigen Füller unter 10 C (3 %). Ziel 70 % noch nicht erreicht.

## Offen
- Duelle machen über die Prozentzahl auch Potenzial und Preis etwas klarer; das Konzept sah nur Attribute vor.
- Draft-Reise, Probetraining, die übrigen Vorschläge des Konzepts.

Tutorial: Der Satz „Der erste Auftrag ist gratis, jeder weitere kostet je Spieltag etwas“ (`lib/tutorial/touren-markt.ts`) gilt in neuen Spielen nicht mehr; er wird mit der neuen Oberfläche ersetzt.

## Scout-Note und „nichts über 100“ (Chris, 22.12.)

„fehlt hier nicht noch die Scout Note von 1+ bis 6? wo aber natürlcih auch preis leistung etc berücksichtigt werden?“ und „stats >100 zu zeigen
ist auch unseriös weil mehr als 100 ja nicht geht in einer diszi“.

- **Note** (`lib/scouting/scout-plan-note.ts`, Spalte in der Mappe, groß im Spielerbericht, Draft-Brett), seit 02.01. **Nutzen für DIESES Team**.
  Chris, 02.01. 19:01: „nicht ist der Spieler insgesamt geil, sondern wie gut passt der in dein Team. […] der kann irgendwas besonders gut, hat ein
  krasses Potenzial oder hat wirklich eine gute Breite, in der er uns in mehreren Disziplinen hilft. […] Nicht so ein absolutes Scoring, dass dann
  plötzlich immer nur die teuersten Spieler da oben sind. […] Preis-Leistung, auch ein Faktor […] Und dann soll es auch wirklich mal ein paar Leute
  geben, die eine 1 haben. Und je stärker dein Team ja schon ist, desto weniger wird es wahrscheinlich geben.“
  - Vier Wege, gemessen am eigenen Kader: **Lücke** (hebt uns in schwachen Disziplinen um Ligaplätze), **Spitze** (weit besser als unsere Nummer 1),
    **Breite** (über unserem Startplatz in vielen Disziplinen), **Zukunft** (Potenzial über unseren Leistungsträgern, bis 25 Jahre). Der stärkste
    Weg zählt bis rund 78 Punkte, die anderen zusammen höchstens 16: ein Weg allein reicht für eine 1.
  - **Preis** ±10 nach Preis-Leistung (Gehalt und Ablöse, ablösefrei zählt als 0), dazu bis −30, wenn Gehalt oder Ablöse mehr als 10 % unseres
    Gehaltsrahmens bzw. Kaderwerts ist. Kabine ±5, Abzug ab 32 Jahren. „Bezahlbar“ (reicht das Geld heute?) bleibt eine eigene Spalte.
  - Messlatten nie unter dem Niveau der eigenen Liga; im Draft (unter 8 Spielern) ein ordentlicher Spieler der Welt. Feste Schwellen, kein
    Kontingent, nie ein Rang innerhalb der Mappe (Chris, 02.01.: „es gibt natürlich nur wenig Spieler, die wirklich mal eine 1 haben […] Das muss
    ja dann auch begründet sein“). 1+ nur ab 50 % Wissen und Fit ab 0. Gemiedene Rasse höchstens eine 5, unter 20 % Wissen keine Note.
  - Filter „Transferliste“ und „Schnäppchen“ in der Mappe (Chris, 02.01.: „kann man noch nach schnäppchen suchen wo leute auf der TL stehen“):
    Schnäppchen = jetzt zu haben (gelistet oder vereinslos), Note 1 bis 3 und günstig für die Leistung (`mappe-filter.ts`).
  - Unter der Note steht der Grund (stärkster Weg, dazu das Geld, wenn es auffällt), im Hover die Punkte je Teil.
  - Gemessen am Live-Stand 02.01. (Einser unter den benoteten Spielern der Mappe): Late Bloomers 8 von 233, Pitch Invaders (schwach) 35 von 410,
    Golden Gladiators (bestes Team) 2 von 427; von den 40 teuersten bekommt bei Late Bloomers keiner eine 1. Draft mit leerem Kader: 10 von 242.
  - Nur Anzeige: keine KI-Entscheidung liest die Note, darum kein Stempel.
- **Genau eine Note** (Chris, 22.12.: „ich will ne eindeutige note nciht 1-3^^ da muss der scout sich schon festlegen ich erwarte ja nichts
  perfektes“): nie ein Bereich, auf keiner Seite. Gerechnet aus dem, was der Scout zeigt, plus seinem persönlichen Irrtum
  (`lib/scouting/scout-irrtum.ts`: je Klub und Spieler fest, bis ±16 Notenpunkte, mit dem Wissen kleiner, bei 100 % null); daneben steht
  „erster Eindruck“, „recht sicher“ oder „sicher“. Werte wie Stärke, Marktwert und Gehalt bleiben Spannen.
- **Wort und Note aus einer Rechnung:** das Wort nennt die Rolle (Talent, Stammspieler, Spezialist, Ergänzung, Kaderfüller), der Satz den Grund,
  die Farbe des Worts folgt der Note (ab 4 nie grün). Bei 100 % Wissen ist die Stärke eine genaue Zahl.
- **Farbe des Potenzials** (24.12.): feste Grenzen auf der Mitte der gezeigten Spanne (ab 88 blau, ab 80 grün, ab 65 gelb, ab 50 orange,
  darunter rot), nicht die 10/20/40/20/10-Verteilung. Eine Stelle: `lib/scouting/potenzial-farbe.ts` (Mappe, Bericht, Draft-Brett, Steckbrief, Markt, Vergleich, Aufträge).
- **Farbe der Note** (Chris, 24.12.: „note ist im falschen farbformat“): Heat-Skala Blau > Grün > Gelb > Orange > Rot (`--stufe-*`): 1 blau, 2 grün,
  3 gelb, 4 orange, 5 und 6 rot; kein Gold. Eine Stelle: `scoutNoteFarbe` (`scout-plan-note.ts`), für Mappe, Spielerbericht, Draft und Scout-Ring.
- **Gehalt und Fit in der Mappe farbig** (Chris, 24.12.: „gehalt und fit sollte besser farblich markiert werden“): Gehalt nach günstig/teuer **für
  die Leistung** (`ScoutNote.preis`, dieselben Schwellen wie der Satz daneben, nur aus Gezeigtem); Fit ab 12 blau, ab 6 grün, um 0 gelb, ab −6
  orange, ab −12 rot; Söldner neutral.
- **Mappe** (Chris, 24.12.): Name und Porträt öffnen das Profil, dazu „Zum Profil“ am Bericht; „Zurück“ stellt Filter, Seite, Sortierung und
  Auswahl wieder her. Spaltenbreiten ziehbar (`shared/spalten-layout.ts`, Spalten in `scouting-plan/mappe-spalten.ts`).
- **Alter und Potenzial im Draft-Brett** (Chris, 24.12.: „vor dem OVR müsste noch das alter stehen jetzt wo das so wichtig ist!“ und „es
  fehlt nicht nur alter sondern auch das potential!“): sortierbare Spalten Alter, Eignung/OVR, Potenzial, dazu Alter, OVR, Potenzial in der
  Spielerkarte rechts. Potenzial ist dieselbe Spanne wie im Profil (Stärke-Skala, der Server rechnet sie im Feed), Alter immer sichtbar.
- **Nichts über 100:** Spannen für Disziplinen, Stärke, Potenzial und POW/SPE/MEN/SOC enden bei 100, auch die groben 10er- und 5er-Körbe
  alter Spielstände (`lib/foundation/nebel-korb.ts`: „90–100“). Gemessen 22.12. (Testspiel und Live-Abbild): höchstes echtes Attribut 99,
  Attribut-Obergrenze 99, Disziplin 100, Stärke 98, Potenzial 100.

## Scout-Bericht im Profil und Scout-Meinung (Chris, 24.12.)

- Chris 24.12. 01:23: „sollte es … nicht wenigstens wie beim FM einen reiter für berichte geben im spielerprofil? … ne begründung warum der
  spieler die note hat die er hat und warum er so gut ins team passt?“ Chris 02:58: die Texte sollen zum Spieler und seiner Persönlichkeit
  passen, „ne wirklich gute fundierte scout meinung“.
- Reiter „Bericht“ (nur fremde Spieler, nur mit `scoutKraft`): aus Scout-Mappe und Scouting öffnet das Profil direkt dort. Reine Anzeige,
  die Notenrechnung ist unverändert (`lib/scouting/scout-meinung.ts`, `scout-begruendung.ts`, `app/foundation/spielerprofil/bericht/`).
- Der Server liefert nichts, was der Scout nicht weiß: Charakter-Begriff erst ab 40 % Wissen, Beiwort und Gesinnung erst bei 100 %
  (Test `tests/scout-begruendung.test.ts`). Restgehalt: eine Stelle in `lib/scouting/scout-bericht-budget.ts`.
