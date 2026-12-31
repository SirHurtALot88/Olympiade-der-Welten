    climbing:{
      // MATRIX: stamina 26, determination 16, speed 12, dexterity 12, health 10,
      // power 8, awareness 8, will 8.
      //
      // Ausdauer mit 26 ist der hoechste Einzelwert aller fuenf Bahn-Disziplinen. Eine
      // Wand ist kein Rennen, sondern ein Haushalt: die Reserve ist knapp, und die Wand
      // wird nach oben steiler. Deshalb zieht `steigung` den Verbrauch mit der Hoehe an —
      // wer oben noch etwas hat, kommt an. Wer unten alles gibt, haengt auf halber Hoehe.
      //
      // Zehn Griffe statt sieben Huerden: an jedem entscheidet erst der GRIFF (Dexterity,
      // Awareness), dann der KRAFTZUG (Power, Determination). Ein Fehlgriff wirft nicht
      // um, er kostet Zeit und Kraft — das ist der Unterschied zur Huerde.
      // Der Griff entscheidet die Wand. Misslingt er, hilft der KRAFTZUG — das kostet
      // Reserve, die hier ohnehin knapp ist. Der Haushalt liegt hoeher als im Sprint, weil
      // die Steigung ihn oben zusaetzlich zusammenzieht; mit dem Sprint-Wert war nach
      // zwoelf Laeufen jeder Einzelne leer.
      // BASISWERTE FUER DEN PR-2-GRIFF-BLOCK NACHGEZOGEN (26.09.): die alten Werte
      // (0,25/0,14) stammten aus der Zeit, in der Climbing kein `hindernisTypen` fuehrte
      // und `koennen`/`durch` deshalb IMMER die volle Eignung lasen (kein Mix auf eine
      // schwache Einzelfaehigkeit). Mit fuenf spezialisierten Griffarten trifft ein
      // Kletterer an zwei bis drei Griffen genau die Faehigkeit, in der er schwach ist —
      // kaderfest gemessen lag die Abrutschquote bei den alten Basiswerten bei 3,7 je
      // Rennen (Ziel 0,6-1,2, Gegencheck-Korridor 6.6). Angehoben auf ein Niveau, das den
      // PRIMAERWEG zur Regel macht und Nebenwege/Abrutschen zur Ausnahme.
      technikBasis:0.55, technikSpanne:0.0075, wuchtBasis:0.42, wuchtSpanne:0.0095,
      wendigErholt:0.0045,
      wuchtKraft:18, wuchtZeit:0.18, stolperGrund:0.42, stolperSpanne:0.5, stolperKraft:8,
      kraftBasis:310, kraftSpanne:3.1,
      // ====================================================================================
      // PR 2 (26.09., climbing-opus-gegencheck-24-09.md Abschnitt 5): GRIFFARTEN, ZONEN,
      // ABRUTSCHEN, BALANCE, DUELLDRUCK, ZEITLIMIT, RAST. Alle Felder unten sind NEU und
      // existieren nur bei Climbing — jede andere Bahn (Spurt/Staffel/Time-Trial/Takeshi)
      // liest sie nicht und bleibt bit-identisch (Bahn-Konvention, s. CLAUDE.md).
      //
      // GRIFFARTEN (Gegencheck 3.7): fuenf Arten wie Takeshis `hindernisTypen`, aber
      // Sloper/Volumen statt Tritt. `fallenKoennen` mischt das Koennen JEDER Griffart in
      // den Primaerwurf (dasselbe Muster, das bei Takeshi rho hob, 0,861 -> 0,883) — der
      // Wurf wird dadurch nicht lauter, sondern breiter: derselbe Mix aus fuenf Sub-Skills,
      // die auch die Stoppzeit tragen. `fallenDurchbruch` bleibt UNGESETZT (Takeshi
      // gemessen: 0,874 gegen 0,883 mit reiner WUCHT — kein Gewinn), der Kraftzug bleibt
      // darum reine WUCHT.
      fallenKoennen:0.50,
      // DREI ROUTEN-LAYOUTS (Gegencheck 3.8): "Überhang"/"Platte"/"Dach" statt "Kante",
      // dieselbe Multimenge an Griffarten (2 Leiste, 2 Sloper, 3 Henkel, 2 Zange, 1 Dyno)
      // in anderer Reihenfolge, je Saat gewaehlt (Takeshis `kurse[]`-Muster, `bauSpurt()`
      // liest es bereits generisch). Die drei Henkel-Slots (Index 2/5/8 = die `zonen`
      // unten) bleiben in ALLEN drei Layouts STEHEN — nur die uebrigen sieben Slots werden
      // gemischt. Die CRUX (Dyno/Zange) liegt in allen drei in der oberen Haelfte (Index
      // 6/7/9, Position >=0,62): das sind genau die drei nicht-Henkel-Slots der oberen
      // Haelfte, WUCHT x2 + ANTRITT x1 fuellt sie exakt, TECHNIK/WENDIGKEIT bleiben unten.
      kurse:[
        {name:"Überhang", typen:["TECHNIK","WENDIGKEIT","STEHEN","TECHNIK","WENDIGKEIT","STEHEN","WUCHT","ANTRITT","STEHEN","WUCHT"]},
        {name:"Platte",   typen:["WENDIGKEIT","TECHNIK","STEHEN","WENDIGKEIT","TECHNIK","STEHEN","ANTRITT","WUCHT","STEHEN","WUCHT"]},
        {name:"Dach",     typen:["TECHNIK","TECHNIK","STEHEN","WENDIGKEIT","WENDIGKEIT","STEHEN","WUCHT","WUCHT","STEHEN","ANTRITT"]}
      ],
      // Fallback/Default, falls `kurse` je uebersprungen wird (Sonden, die nicht ueber
      // `bauSpurt()` laufen) — identisch zu "Dach", einem der drei Kurse oben.
      hindernisTypen:["TECHNIK","TECHNIK","STEHEN","WENDIGKEIT","WENDIGKEIT","STEHEN","WUCHT","WUCHT","STEHEN","ANTRITT"],
      // JEDER GRIFF KOSTET ZEIT (P6-Fix, Gegencheck 2.3/Konzept 0.1): bisher kostete ein
      // gelungener Griff bei Climbing NICHTS (kein `hindernisTypen` gesetzt) — jetzt zahlt
      // die Griffart-Skill-Mischung tatsaechlich Zeit, gedaempft durchs Koennen wie ueberall
      // sonst (`1-0,8*Skill/100`).
      huerdePreis:0.42,
      // `pusteHindernis` FUER CLIMBING AKTIVIEREN (Gegencheck 3.3/Auftrag): das Feld
      // existiert im Motor bereits (Takeshi nutzt es, `engine.js` Puste-Ausdauer-Runde,
      // s. Griff-Block unten), war fuer Climbing aber nie gesetzt — Chris' eigener Massstab
      // ("haengt von Art UND Schwierigkeit ab") gilt hier genauso: an einer Zange oder
      // einem Sloper zahlt Muedigkeit voll (Kraft/Koerperspannung fehlt, wenn die Pumpe
      // leer ist), an einem Henkel NULL (dort haelt man sich, Kraft ist nicht das Limit).
      // Pump wird damit zur Hauptursache fuer Fehlgriffe/Abrutschen, wie im echten Lead
      // (Gegencheck 1.3), und stamina (Matrix 26, das schwerste Gewicht) traegt den Sturz
      // mit, nicht nur das Tempo.
      pusteHindernis:{WUCHT:0.10, WENDIGKEIT:0.09, ANTRITT:0.03, TECHNIK:0.03, STEHEN:0},
      // ECHTES `zonen`-FELD (Gegencheck-Auftrag: Motor-Feld statt nur visueller
      // Vorgriff aus PR 1). Dieselben drei Positionen wie `WAND_EXE_INDIZES=[2,5,8]`
      // (bodenWand()), hier als Werte statt Indizes, weil das Abrutschen unten eine
      // Positions-, keine Index-Suche braucht. MUESSEN mit `WAND_EXE_INDIZES` UND mit den
      // STEHEN-Slots aller drei `kurse[]` synchron bleiben.
      zonen:[0.26,0.53,0.80],
      // NEBENWEG 2: UMSETZEN (WENDIGKEIT, Gegencheck 3.7/Konzept 2.2/4). Dritter Weg durch
      // einen Griff, NACH dem Kraftzug: kostet nur Zeit (keine Reserve), dafuer laenger.
      // Entfaellt an Sloper-Griffen (dort ist WENDIGKEIT bereits der Primaerweg) — das
      // regelt der Griff-Block selbst ueber `hTyp!=="WENDIGKEIT"`.
      umsetzBasis:0.36, umsetzSpanne:0.0090, umsetzZeit:0.45,
      // ABRUTSCHEN, A-2 "ZURUECK ZUR EXE" MIT DEN DREI AENDERUNGEN AUS GEGENCHECK 3.3:
      //   1. Die HOECHSTMARKE zaehlt (`u.hoch`, s. stepSpurt/bahnRangliste/wert()), nicht
      //      die aktuelle Position nach dem Sturz.
      //   2. Balance wird GEDECKELT (min, nicht auf einen Wert gehoben) — ein Sturz
      //      belohnt niemanden.
      //   3. Kein Puste-Regen im Seil haengen — der Sturz setzt `u.huerde` NICHT, also
      //      greift die volle Rast-Gutschrift (nur `u.huerde>0`) hier nicht.
      // `abrutschROBUST` daempft Fallzeit UND Reservekosten wie Takeshis Nervenkosten
      // (`max(0,45; 1-ROBUST*0,0045)`) — dieselbe Form, health/stamina/will/determination
      // (ROBUST) bekommen damit ihren Kanal an der Wand.
      abrutschZeit:0.90, abrutschROBUST:0.0045, abrutschBalanceDeckel:0.6,
      // GLEICHGEWICHT ALS RESSOURCE (Gegencheck 2.4/3.3): passive Drains (Steigung, leere
      // Puste) und ein kleiner Regen unter Plantempo. `balanceSteigungGrad` ist zugleich
      // das Gate fuer den ganzen Balance-Block in stepSpurt — nur Climbing setzt es.
      balanceSteigungGrad:0.012, balanceLeerGrad:0.03, balancePlanGrad:0.04,
      // Balance-Abzuege an den Nebenwegen selbst (Kraftzug > Umsetzen, wie im Konzept) und
      // der Koeffizient, mit dem niedrige Balance die Grifferfolgschance senkt
      // (`balanceAbzug = balanceAbzugGrad*(1-balance)`, dieselbe Form wie `pusteAbzug`:
      // verschiebt nur die Schwelle, nie Zahl/Reihenfolge der `rr()`-Wuerfe).
      balanceKraftzug:0.10, balanceUmsetzen:0.05, balanceAbzugGrad:0.20,
      // DUELLDRUCK (G-2, Gegencheck 3.1): Heim-Slot i gegen Gast-Slot i auf gespiegelten
      // Routen (`Math.floor(bahnZ/2)` ist fuer beide Partner gleich, weil `bauSpurt()`
      // Heim/Gast bereits abwechselnd auf die Bahnen setzt, i*2/i*2+1 — "wechselseitig" ist
      // damit schon Konvention, keine neue Bahnvergabe noetig). KEIN Stoergriff/G-1 — der
      // ist laut Gegencheck vollstaendig gestrichen. Schreibt AUSSCHLIESSLICH die eigene
      // Balance des Betroffenen (Regel "kein Zug durch fremde Hand", s. CLAUDE.md); der
      // Sturz faellt weiter aus dessen eigenem Wurf im Griff-Block.
      // `druckQuelle` NACH DER MESS-ENTSCHEIDUNGSREGEL (Gegencheck 3.1) GESETZT: "duell"
      // (rho 0,814/0,802 ueber beide Saatstroeme) lag beide Male innerhalb der halben
      // Spannweite von "feld" (0,815/0,801, Spannweite 0,206/0,214) UND die eigene Spannweite
      // (0,214/0,230) blieb unter 0,25 -- beide Bedingungen der Regel erfuellt, also "duell",
      // das realistischere Bild (fester Gegner auf der gespiegelten Route statt "bester
      // Nachbar im Feld"). Pp-Abweichung unveraendert (16,9 gegen 17,0 mit "feld").
      druckQuelle:"duell", druckSchwelle:0.10, druckMax:0.6, druckGrad:0.02,
      // KREUZUNGSGRIFFE / HERUNTERZIEHEN / WEHREN (Climbing-Kontakt-Bau, 14.10.,
      // climbing-kontakt-konzept-14-10.md Anhang A, Chris' Freigabe E4 am 14.10.: "ja
      // möchte ich, unsere oly ist ja ein brutalerer sport als das normale climbing").
      // Zwei der zehn bestehenden `hindernisse`-Positionen (Index 4/7, siehe Konzept
      // Abschnitt 3 fuer die Begruendung der Indexwahl) werden zu Kreuzungsgriffen: der an
      // diesem Griff fuehrende Duellpartner kann den aufholenden herunterziehen, wenn beide
      // innerhalb von `zugSchwelle` beieinander sind. `zugBasis`/`zugDeckel` begrenzen den
      // Balanceverlust, `zugDeckelGewehrt` den Rest bei erfolgreichem Wehren. Reine
      // climbing-eigene Felder (gated hinter `kreuzungsPos` im Kontakt-Block unten) — jede
      // andere Bahn liest sie nicht und bleibt bit-identisch.
      kreuzungsPos:[0.44,0.71], zugSchwelle:0.02, zugBasis:0.30, zugDeckel:0.15,
      zugDeckelGewehrt:0.03, zugZeitAngriff:0.5, zugZeitWehr:0.25,
      // ZEITLIMIT (Gegencheck 3.5/PR-0-Nulllinie): geeicht auf eine Top-out-Quote von
      // 40-55 %, NICHT auf 1,6x Siegerzeit (das waere auf der Nulllinie 99,4 % Top-out
      // gewesen, s. climbing-nulllinie-24-09.md). Kalibriert gegen das FERTIGE Rezept
      // dieser PR (reduziertes pusteHindernis, druckQuelle:"feld", u.hoch-Wertung) ueber
      // wandProbe({n:196,k:[...]}): Top-out 44,8 % bei k=1,33 (Siegerzeit-Median 12,18 Sim-s
      // im Standardkader) -> 16,3 Sim-s, mitten im 40-55-%-Korridor. Das alte
      // Konzeptlimit (1,6x) waere auf DIESEM Rezept ebenfalls zu lasch gewesen (s.
      // PR-Beschreibung fuer die volle Tabelle).
      //
      // NEU GEEICHT (Kalibrierrunde 01.10., Validitaets-Fix `tempoSpanne` s. dort): die auf
      // 2,20 angehobene `tempoSpanne` beschleunigt jeden Kletterer (ENDTEMPO traegt die ganze
      // Kletterzeit, s. tempoVon()) -- der Siegerzeit-Median sank dadurch auf 8,22 Sim-s im
      // Standardkader (vorher 12,18-12,63 je nach Lauf), und das alte 16,3-s-Limit haette
      // damit ~weit ueber 55 % Top-out erlaubt -- genau das Risiko aus dem Gegencheck ("dann
      // entscheidet die Uhr, Climbing bleibt Speed"). Neu gegen denselben 40-55-%-Korridor
      // geeicht, ueber wandProbe({n:300,k:[...]}) auf dem FERTIGEN (tempoSpanne 2,20)
      // Rezept: Top-out 44,4 % bei k=1,29 -> 10,6 Sim-s, fast exakt derselbe Platz im
      // Korridor wie die urspruengliche 44,8-%-Eichung. Reine Nachfuehrung derselben bereits
      // beschlossenen Eichregel (Gegencheck 3.5), keine neue Zeit-/Rundenregel -- die Dauer
      // einer Climbing-Runde/eines Spieltags aendert sich dadurch nicht, nur WANN innerhalb
      // des Rennens die Uhr fuer einen einzelnen Kletterer ablaeuft.
      // ZEITLIMIT ENTFERNT (18.11., Chris: "Ende bitte erst wenn ALLE im Ziel sind"): das Lead-Limit
      // von 10,6 Sim-s (Eichung oben) beendete das Rennen, waehrend im Mittel 64 % der Kletterer noch
      // in der Wand hingen -- sie bekamen keine Zeit, nur einen Platz nach Hoehe. Jetzt klettert jeder
      // bis oben (Sicherheitsdeckel und Hochrechnung s. Rennende in stepSpurt()). Messung vorher/
      // nachher: docs/design/arena-start-ende-figuren-18-11.md.
      // RAST-SCHWELLEN JE PLAN (Gegencheck 3.11): `rastUnter` ist das vierte Feld im
      // `planWechsel()`-Vertrag (s. dort) — an einer Henkel-Exe wird zusaetzlich gerastet,
      // wenn die Reserve darunter faellt. `rastZeit` ist die zusaetzliche Stoppzeit, in der
      // die normale Huerden-Rast-Gutschrift (`u.huerde>0`) greift.
      rastZeit:1.2,
      // ====================================================================================
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.12,
      // `climbing:true` NACHTRAEGLICH ERGAENZT (Bahn-Animation, 14.09.): Climbing war die
      // einzige der fuenf Bahn-Disziplinen ganz ohne eigene Flagge in bahnBewegung() — nicht
      // einmal ein NO-OP-Zweig, sondern schlicht kein Treffer, s. dortiger Kommentar. Rein
      // deskriptiv, ohne Wirkung auf Rezept/Matrix/wert().
      // MENGE AUS DER EIGNUNG (Takeshi-Muster, `bauSpurt()` skaliert alle Sub-Skills auf
      // den MITTELWERT der Eignung, Relativabstaende zueinander bleiben erhalten). Vor PR 2
      // brauchte Climbing das nicht: mit nur ZWEI gelesenen Sub-Skills (TECHNIK/WUCHT fuer
      // jeden Griff gleich) war die Streuung klein. Mit fuenf spezialisierten Griffarten
      // entscheidet ein einzelner schwacher Sub-Skill jetzt zwei bis drei von zehn Griffen
      // -- ungebremst hat das kaderfest rho auf 0,66-0,67 gedrueckt (Verlaesslichkeit von
      // ~0,94 auf ~0,69), OHNE dass Balance/G-2/Zeitlimit beteiligt waren (isoliert
      // gemessen, PR-Beschreibung). `mengeAusEignung` bindet die acht Sub-Skills an
      // dieselbe Eignung, die auch die Rangtreue misst — genau das Werkzeug, das Takeshi
      // fuer denselben Fall (14 Fallen, sieben Sub-Skills) bereits nutzt.
      mengeAusEignung:true,
      label:"Climbing", jeSeite:6, climbing:true,
      hindernisse:[0.08,0.17,0.26,0.35,0.44,0.53,0.62,0.71,0.80,0.89],
      hindernisWort:"Griff", boden:"#5d5a54", baeume:false, schatten:false, tackle:false, grundTempo:80,
      // ====================================================================================
      // VALIDITAETS-KALIBRIERUNG (01.10., ABNAHME_OFFEN aus pruefe-rangtreue-schranke.mjs):
      // Opus hatte VOR dem Mutator-Feature schon 0,814 gemessen, danach (Mutator #1078, "je
      // Spiel gezogen wie im Spiel") fiel rho je Spiel auf 0,79-0,81 ueber vier unabhaengige
      // Saatstroeme (saat0 1337/424242/9001/7777777) -- UNTER der 0,80-Schranke, Puffer
      // praktisch null. DIAGNOSE: `gehoben()` hebt bei einem Mutator-Treffer ALLE zwoelf
      // Rohattribute um einen FLACHEN Betrag (+3,5/+7, `MUTATOR_ORGANISCH`, s. dort) -- fuer
      // ~18 % der Teilnehmer, eignungsUNABHAENGIG. Climbings eigene Paarungen liegen oft nur
      // 5-15 Eignungspunkte auseinander (CLAUDE.md: "Paare unter zwei Punkten Abstand kann
      // kein Motor der Welt ordnen", aber schon 9,5 Punkte massen hier nur 0,68 rho) -- ein
      // Mutator-Treffer ist dafuer OFT GROESSER als der ganze Eignungsabstand der Paarung und
      // kippt die Reihenfolge. Das ist kein Bug im Mutator (der ist Produktentscheidung, fuer
      // ALLE 15 arena-aufgeloesten Disziplinen gleich, hier nicht angefasst), sondern ein
      // Climbing-eigenes Signal-Problem: zu WENIG vom Eignungsunterschied kommt ÜBERHAUPT in
      // der Kletterzeit an, verglichen mit dem Rauschen aus Mutator UND den vielen rr()-Griff-
      // Wuerfen. `tempoVon()` traegt ueber `grund*tempoSpanne` die GANZE Kletterzeit (ENDTEMPO
      // dominiert nach 3,2 s Anfahrt) -- das ist der einzige KONTINUIERLICHE, hochgradig
      // eignungsgetreue Kanal (ENDTEMPO spiegelt seit dem Climbing-PR-2-Pp-Fix beinahe die
      // Matrix selbst, 22/18/13/11/10/9/9/8 ~ 26/16/12/12/10/8/8/8). Ihn zu verstaerken reicht
      // GENAU das Signal, das CLAUDE.md verlangt ("Attribut-Signal bei knappen Paarungen
      // staerker durchreichen"), staerker durch, OHNE den Zufallsanteil der Griffe/des
      // Mutators anzutasten (`CLAUDE.md`: "nicht den Zufallsanteil komplett entfernen" --
      // Verlaesslichkeit bleibt unberuehrt, nur die Validitaet steigt).
      //
      // GEMESSEN (kaderfest, Kader-Familie live-save, n=24, vier unabhaengige Saatstroeme,
      // Mutatoren "je-spiel" wie im echten Spiel):
      //   tempoSpanne 0,80 (vorher): rho je Spiel 0,791 / 0,796 / 0,791 / 0,807 -- Mittel 0,796
      //   tempoSpanne 2,20 (jetzt):  rho je Spiel 0,837 / 0,828 / 0,835 / 0,856 -- Mittel 0,839
      // Mittel +0,043, jeder einzelne Strom ueber 0,80 MIT Puffer (Opus-Ziel 0,83 erreicht),
      // UND die Kaderrauschen-Spannweite sank (0,21 -> 0,12-0,13) -- die Paarungen wurden
      // nicht nur im Schnitt treuer, sondern auch UNTEREINANDER konsistenter.
      //
      // Pp-ABWEICHUNG VERBESSERT SICH MIT (nicht trotz) DER AENDERUNG: 16,4/16,9 (alte
      // Scorecard) -> 14,2 (messe-arena-einfluss.mjs climbing 48, erster Saatstrom) / 11,1
      // (messe-arena-einfluss-zweiter-saatstamm.mjs climbing 48, zweiter Saatstrom) nach
      // dieser Runde -- ENDTEMPO ist der Kanal, der der Matrix ohnehin am naechsten liegt,
      // ihn zu verstaerken zieht die GESAMTE Mechanik naeher an die Matrix heran, statt sie
      // zu verzerren.
      //
      // WARUM GENAU 2,20 (nicht mehr, nicht weniger): 1,10/1,25/1,40 wurden zuerst probiert
      // (rho-Mittel 0,816/0,833/0,836) -- schon besser, aber mit weniger Puffer. 3,00 wurde
      // versucht und VERWORFEN: das Feld spreizt sich dabei unrealistisch weit (Zeit-zu-
      // Sieger-Median 1,51 und Zeit-zu-Sieger-Maximum 1,90 statt der im Gegencheck
      // recherchierten echten Lead-Werte ~1,25/~1,68, s. climbing-opus-gegencheck-24-09.md
      // Abschnitt 1.3/2.1) UND der Top-out-Korridor liess sich im sinnvollen k-Bereich nicht
      // mehr treffen (flach bei ~11 % ueber k=1,22-1,29). Bei 2,20 bleibt die Zeitverteilung
      // NAH AN DER NULLLINIE (Zeit-zu-Sieger-Median 1,30, Maximum 1,67 -- fast deckungsgleich
      // mit den recherchierten echten Werten), nur das Zeitlimit musste nachgezogen werden
      // (s. dort), weil die absolute Siegerzeit sank (12,6 -> 8,2 Sim-s im Standardkader).
      //
      // NUR CLIMBING BETROFFEN: `tempoSpanne` steht in JEDER `BAHN_ART`-Disziplin einzeln
      // (Spurt/Staffel/Zeitfahren/Takeshi fuehren ihre eigenen Werte an eigener Stelle) --
      // diese Zeile aendert ausschliesslich `BAHN_ART.climbing.tempoSpanne`, jede andere Bahn
      // bleibt bit-identisch (nachgemessen: miss-alle-disziplinen.mjs ohne "climbing" liefert
      // fuer alle uebrigen 19 Disziplinen exakt dieselben Zahlen wie vor dieser Aenderung).
      // ====================================================================================
      tempoSpanne:2.20,
      steigung:0.85,
      // WERTUNG NACH RANG, dieselbe Regel und derselbe Grund wie beim Time-Trial (s. dort):
      // Chris' Entscheidung 06.09., docs/design/time-trial-einzelzeitfahren-wertung-plan-05-09.md.
      wertung:"rang",
      // MATRIX-STAND max30 (31.12., nur neue Spiele): auf die neuen Anteile eingestellt (`matrixRezept`, docs/regeln/matrix-stand.md).
      rezeptMax30:{
        ANTRITT:          {power:46,speed:31,dexterity:23},
        ENDTEMPO:         {health:16,stamina:15,determination:14,power:14,speed:13,dexterity:11,spirit:8,will:5,awareness:4},
        TECHNIK:          {dexterity:41,power:38,awareness:21},
        WENDIGKEIT:       {speed:44,dexterity:42,awareness:14},
        STEHEN:           {health:53,will:17,power:8,determination:7,stamina:7,spirit:6,awareness:2},
        WUCHT:            {power:42,health:38,determination:15,spirit:5},
        ROBUST:           {health:52,stamina:18,will:13,determination:11,spirit:6},
        GLEICHGEWICHT:    {determination:44,will:25,awareness:22,spirit:9}
      },
      rezept:{
        // STEHEN NEU GEWICHTET (Kalibrierrunde 16.09., docs/design/climbing-kalibrierung-
        // 16-09.md): `scripts/messe-arena-einfluss.mjs climbing 48` mass eine Abweichung
        // von 35 Pp zur Matrix — Stamina/Determination/Speed liefen 5-7 Pp ueber ihr
        // Matrixgewicht (26/16/12), waehrend WILL (8) mit 2,3 % praktisch tot las und
        // HEALTH (10) mit 4,8 % gut halb so viel wie sein Gewicht. Ursache, nachgemessen
        // mit `scripts/sondiere-feldspiel-subskills.mjs climbing`: ROBUST — wo genau diese
        // beiden Attribute mit 24/32 % ihr groesstes Zuhause hatten — traegt mechanisch
        // 0,0 % (sein einziger Kanal, das 0,3-Gewicht in der Reserve-Obergrenze neben
        // STEHENs 0,7, ist zu schwach, um je zu zaehlen). STEHEN traegt dagegen 30 % —
        // der schwerste aller sieben Sub-Skills. Die beiden verwaisten Attribute ziehen
        // deshalb hier ein, auf Kosten von Stamina/Determination, die STEHEN ohnehin schon
        // ueberzeichnet. ANTRITT/ENDTEMPO/TECHNIK/WUCHT/WENDIGKEIT/ROBUST unveraendert —
        // ein einzelner, isolierter Hebel.
        ANTRITT:    {power:38,dexterity:32,speed:30},
        // ENDTEMPO NEU GEWICHTET (Climbing-PR-2-Pp-Fix, 26.09.): `scripts/messe-arena-
        // einfluss.mjs climbing 24` mass nach den PR-2-Griffarten/Balance/Zeitlimit-
        // Aenderungen 41 Pp Abweichung -- stamina +12,9, speed +5,2 liefen weit ueber ihr
        // Matrixgewicht (26/12), waehrend dexterity -5,4, awareness -4,6 und power -6,0 die
        // groessten Loecher waren, TROTZ TECHNIK/WENDIGKEIT/WUCHT/ANTRITT, weil die nur an
        // ihren jeweiligen 2-3 von 10 Griffen wirken -- ENDTEMPO dagegen traegt ueber die
        // GANZE Kletterzeit (tempoVon()s `grund`, tempoSpanne 0,80) und ist damit der
        // staerkste einzelne Hebel. Ein erster Versuch, einen neunten, zonen-unabhaengigen
        // GESPUER-Kanal (Time-Trial-Muster) fuer dexterity/power/awareness danebenzusetzen,
        // machte es MESSBAR SCHLIMMER (41 -> 47,7, power fiel auf 0 %): `mengeAusEignung`
        // (s. dort) reskaliert ALLE Sub-Skills eines Laeufers auf denselben Mittelwert
        // (`eigW`, aus der GESPERRTEN Matrix, s. CLAUDE.md) -- ein zusaetzlicher Kanal, der
        // ein bereits kuenstlich angehobenes Attribut (`einflussVon`s `ATTR_HEBUNG`) weiter
        // in Sub-Skills traegt, hebt NUR den Mittelwert (`m`) an, senkt darueber den
        // Skalierungsfaktor `f=eigW/m` fuer ALLE acht Sub-Skills gleichermassen und frisst
        // damit den eigenen Vorteil UND den der anderen Kanaele auf. Der wirksame Hebel ist
        // deshalb, den STAERKSTEN bestehenden Kanal direkt umzuschichten, nicht einen
        // zusaetzlichen schwachen Kanal daneben zu stellen: ENDTEMPO spiegelt jetzt die
        // Matrix selbst (26/16/12/12/10/8/8/8 = 100), statt nur drei ueberrepraesentierte
        // Attribute zu tragen.
        // VIERTER SCHRITT: der Matrix-Spiegel allein (s. Kommentar oben) senkte stamina nur
        // von 38,9 auf 38,3/36,1 % (Ziel 26) und liess determination unter ihr Ziel fallen
        // (16,9 -> 12,4/12,5, Ziel 16) -- ENDTEMPO ist zwar der staerkste Kanal, aber
        // stamina sitzt zusaetzlich in STEHEN/ROBUST (KRAFT_VON/pusteRegen, unveraendert
        // gelassen, s. dortige Kommentare) und behaelt dadurch einen strukturellen Vorsprung.
        // Zweite Umschichtung, WEITER in Richtung Matrix, aber stamina/health/speed weiter
        // zugunsten von determination/power/awareness/dexterity gesenkt.
        // FUENFTER SCHRITT: Schritt 4 (stamina18/determination20/dexterity14/power12/
        // awareness10/speed10/will8/health8) senkte Pp auf 17,4 (n=24, erster Saatstrom) --
        // aber der ZWEITE, unabhaengige Saatstrom (miss-climbing-zweiter-saatstamm.mjs,
        // CLAUDE.md verlangt beide) fiel dabei auf rho 0,788 (unter die 0,80-Schranke, vorher
        // 0,805). Stamina in der EINZIGEN durchgehend wirksamen Tempo-Quelle so weit zu
        // kappen kostet also Rangtreue auf mindestens einem Saatstrom. Diese Fassung ist der
        // Mittelweg zwischen Schritt 3 (Matrix-Spiegel, stamina26, rho 0,811/0,805, Pp 27)
        // und Schritt 4 (stamina18, rho 0,811/0,788, Pp 17,4) -- rechnerisches Mittel beider.
        ENDTEMPO:   {stamina:22,determination:18,dexterity:13,speed:11,power:10,awareness:9,health:9,will:8},
        TECHNIK:    {dexterity:44,awareness:33,power:23},
        WENDIGKEIT: {dexterity:45,speed:32,awareness:23},
        // STEHEN NACHJUSTIERT (Climbing-PR-2-Pp-Fix, 26.09., zweiter Schritt): nach der
        // ENDTEMPO-Umschichtung (s. dort) blieb stamina bei +12,3 stehen (41 -> 29,9 Pp),
        // waehrend power (-4,0) und awareness (-4,1) die groessten Loecher waren. STEHEN ist
        // der zweite starke, IMMER aktive Kanal: es traegt nicht nur den Henkel-Griff (30 %
        // der Route), sondern ueber `KRAFT_VON()`/`pusteRegen` auch die Reserve-Obergrenze
        // und -Regenrate — stamina wirkt hier also doppelt. will/health/determination
        // unveraendert, nur stamina sinkt zugunsten von power/awareness.
        STEHEN:     {stamina:12,will:32,health:34,determination:10,power:6,awareness:6},
        WUCHT:      {power:42,determination:28,health:30},
        // ROBUST: ein dritter Rebalance-Versuch (stamina 28 -> 14, +power/+awareness) MASS
        // SCHLECHTER (27 -> 32,4 Pp, power sogar 4,0 -> 1,9 %) statt besser -- innerhalb der
        // Messtoleranz von n=24 nicht von Rauschen zu unterscheiden (Pp schwankte bei jedem
        // der drei Schritte um mehrere Punkte), aber kein reproduzierter Gewinn. ROBUST bleibt
        // deshalb bei den WERTEN AUS DER 16.09.-KALIBRIERUNG (s. Kommentar am Rezept-Objekt
        // oben) UNVERAENDERT -- der wirksame Hebel dieser Runde waren ENDTEMPO (s. dort) und
        // STEHEN (s. dort), nicht ROBUST.
        ROBUST:     {health:32,stamina:28,will:24,determination:16},
        // ACHTER SUB-SKILL (Gegencheck 2.4/3.3): der Kopf unter Druck, gestuetzt durch die
        // Angstforschung am Klettern (Pijpers/Oudejans/Bakker 2005, s. Gegencheck 1.3).
        // Kein neues Attribut — determination/will/awareness gehoerten der Matrix schon,
        // sie bekommen hier nur ihren dritten bzw. zweiten Wand-Kanal.
        GLEICHGEWICHT: {determination:40,will:30,awareness:30}
      },
      lang:{ANTRITT:"Zug",ENDTEMPO:"Ausdauertempo",TECHNIK:"Griff",WENDIGKEIT:"Umsetzen",
            STEHEN:"Kraftausdauer",WUCHT:"Kraftzug",ROBUST:"Zähigkeit",GLEICHGEWICHT:"Kopf"},
      // RAST-SCHWELLEN JE PLAN (Gegencheck 3.11, viertes Feld neben tempo/sucht/ab): ein
      // Anteil der Reserve, UNTER dem an einer Henkel-Exe zusaetzlich gerastet wird, statt
      // fester Booleans je Zone — "sparsam" rastet fast immer, "angriff" fast nie.
      plaene:{
        sparsam: {label:"Sparsam",   tempo:0.86, sucht:0, ab:0.72, rastUnter:0.80,
                  text:"Klettert unter der Schwelle und hebt sich alles für die Steilstufe auf."},
        stetig:  {label:"Stetig",    tempo:0.94, sucht:0, ab:0.66, rastUnter:0.55,
                  text:"Gleichmäßiger Zug. Kommt an, ohne zu glänzen."},
        angriff: {label:"Durchziehen",tempo:1.00, sucht:0, ab:0.55, rastUnter:0.30,
                  text:"Zieht von unten durch. Oben wird es eng — wenn die Reserve reicht."}
      },
      planJeSlot:{routereader:"stetig", gripspecialist:"stetig", paceclimber:"sparsam",
                  endurancewall:"sparsam", dynamicmove:"angriff", summitpush:"angriff"}
    }
,

