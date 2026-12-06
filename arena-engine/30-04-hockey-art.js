    hockey:{
      // MATRIX: power 18, health 18, speed 12, spirit 12, stamina 10, torment 10,
      // awareness 8, determination 4, dexterity 4, will 4.
      label:"Hockey", jeSeite:6, zuegeJeSeite:14, zugDauer:60/(14*2*2),
      punkteNah:1, punkteFern:1, fernAnteil:0,
      wortAbwehr:"Check", wortBlock:"Save", wortRebound:"Abpraller",
      // ZWEI VERSCHIEDENE AKTIONEN, ZWEI VERSCHIEDENE WOERTER (Chris, 13.09.: "ich sehe
      // keine checks oder tackles"). Nachgemessen (docs/design/hockey-ausdauer-checks-
      // konzept-13-09.md, Abschnitt 3.4): der Bodycheck faellt 10,5-mal je Spiel und der
      // Stockcheck am Traeger 8,1-mal — und BEIDE schrieben denselben Schwebetext "CHECK!",
      // weil der Steal-Zweig `wortAbwehr` liest und das hier "Check" ist. `wortSteal`
      // trennt die beiden Woerter; wo es fehlt (Basketball, Football), faellt der Code auf
      // `wortAbwehr` zurueck und schreibt zeichengleich dasselbe wie bisher.
      wortSteal:"Stockcheck",
      // ============================== PUSTE ==============================
      // Chris, 13.09.: „die health bars sind ja hier quatsch, die koennten eher ausdauer
      // sein und tackles kosten ggf. ausdauer? nicht zu verwechseln mit unserer fatigue ich
      // meine speziell fuer die diszi. man laedt in pausen etwas auf oder wenn man weniger
      // rennt etc aber verliert was wenn man tacklet oder getackled wird je nachdem welcher
      // spieler staerker war". Und auf die Frage nach dem Endzustand: „haengt ab von den
      // Spieler-Stats, manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag." Name „Puste" ist seine Entscheidung („ja erstmal okay") —
      // ausdruecklich NICHT „Ausdauer", weil dieses Wort im Spiel schon zweimal vergeben ist
      // (der Sub-Skill AUSDAUER und die Saison-Fatigue).
      //
      // NICHT ZU VERWECHSELN MIT DER SAISON-FATIGUE, und das ist nachgemessen, nicht
      // versprochen: der Kader-Adapter (lib/foundation/battle-arena/arena-kader-adapter.ts)
      // uebergibt dem Motor {n,id,c,r,sub,tp,tn,d,groesse,a} — KEIN fatigue-Feld. Die
      // Saison-Fatigue wirkt VOR dem Spiel auf den Score (fatiguePenalty), die Puste
      // WAEHREND des Spiels auf die Bewegung. Sie treffen sich an keiner Zeile.
      //
      // KEIN WERTPOSTEN. `feldspielWert` bleibt unangetastet — der Check-Posten wurde
      // bewusst gestrichen (s. dort, "CHECKS GESTRICHEN"), weil Hit-Differenzen real
      // NEGATIV mit Tordifferenzen korrelieren. Die Puste wirkt ueber Tempo und
      // Zweikaempfe, nicht ueber die Wertformel.
      //
      // DIE STREUUNG KOMMT AUS `basis + AUSDAUER*jeAusdauer` — genau Chris' „haengt ab von
      // den Spieler-Stats". Auf der echten Kader-Familie liegt AUSDAUER zwischen 21 und 75
      // (Median 59); der Vorrat spreizt sich damit um rund den Faktor 1,7 zwischen dem
      // zaehesten und dem schwaechsten Feldspieler. AUSDAUER hatte im Eishockey bis heute
      // genau EINEN mechanischen Kanal (den wucht-Kontrast im Bodycheck, gemessen 4,4 %
      // Gewicht) — die Puste ist sein zweiter, und zwar ein sichtbarer.
      //
      // ALLE ZAHLEN SIND KALIBRIERT, NICHT GESETZT: s. docs/design/
      // hockey-puste-kalibrierung-13-09.md und scripts/miss-hockey-puste.mjs.
      puste:{
        basis:20, jeAusdauer:1.42,   // Vorrat: 50 (AUSDAUER 21) bis 127 (AUSDAUER 75)
        regen:0.34,                  // Punkte je Sekunde, IMMER gutgeschrieben (Netto-Modell)
        jePx:0.0038,                 // Punkte je tatsaechlich gelaufenem Pixel
        strafbankRegen:2.2,          // Faktor auf `regen`, solange er auf der Strafbank sitzt
        pause:0.28,                  // Anteil des Vorrats, der beim Drittelwechsel zurueckkommt
        checkGeben:5, checkNehmen:9, // Kosten des Koerpereinsatzes, s. kontrast* unten
        kontrastSkala:40, kontrastGewicht:0.5,
        // WIRKUNG AUF DEN AUSGANG: ABGESCHALTET, und zwar nachgemessen begruendet.
        // Zwei Laeufe (24 Spiele x 5 Kader) mit wirksamer Puste ergaben rho je Spiel 0,616
        // (tempoMin 0,86 / wuchtMin 0,70 / zweikampfMin 0,78) und 0,628 (0,95 / 0,75 / 0,94)
        // gegen eine Basislinie von 0,669. Das Abschwaechen um zwei Drittel der Wirkung holte
        // NICHTS zurueck — die Einbusse haengt also nicht an der Staerke der Faktoren, sondern
        // daran, DASS Positionen und Zweikampfgewichte ueberhaupt verschoben werden: das
        // aendert die Zahl der versucheSteal()-Aufrufe und damit die Zufallsbahn aller
        // folgenden Ereignisse (dieselbe Kaskade wie beim Zoneneintritt, s.
        // hockey-zoneneintritt-umsetzung.md). Dazu haengt der Verbrauch an der gelaufenen
        // Strecke, und die korreliert mit LAUFTEMPO (0,852) — die Puste bestrafte damit
        // teilweise genau das, wofuer die Eignung bezahlt.
        // Auf 1 ist jede Multiplikation exakt neutral (x*1 === x, auch in Gleitkomma), die
        // Simulation also bitgleich. Die Leiste, die Kosten und der Vorrat laufen weiter und
        // sind vollstaendig sichtbar — nur der AUSGANG bleibt unberuehrt, bis die Einbusse
        // verstanden ist. Siehe docs/design/hockey-puste-kalibrierung-13-09.md, Abschnitt 4.2.
        tempoMin:1,                  // 0,95 gemessen: rho 0,669 -> 0,628
        wuchtMin:1,                  // 0,75 gemessen: s.o.
        zweikampfMin:1               // 0,94 gemessen: s.o.
      },
      // WERTUNGSTABELLE, WELLE 2 (wertungstabelle-je-disziplin-plan-05-09.md Abschnitt 5):
      // ERSETZT den Feldspiel-Default komplett (Basketball-Woerter/-Zaehlung passen nicht,
      // und der Torwart hat keine eigene Zeile), s. WERTUNG_HOCKEY() weiter unten bei den
      // anderen WERTUNG_*-Bauern.
      // HOCKEY-SHOOTOUT (29.11.): im Shootout die eigene Tabelle (Tore, Schuesse, xG, Paraden) -- sonst unveraendert.
      wertungTabelle:(basis,art)=>HS?WERTUNG_HOCKEY_SHOOTOUT():WERTUNG_HOCKEY(art),
      // LIVE-BLOCK (Hockey-Plan 6.3, von Chris entschieden: "3 drittel zu 1:20").
      // 3 x 80 s = 240 s Simulationszeit, mit ZEIT_DEHNUNG rund 8 Minuten Zuschauzeit —
      // etwas kuerzer als Basketballs 360 s, weil im Eishockey weniger Ereignisse fallen
      // und ein leeres Drittel schnell lang wirkt. Die Schussuhr ist KEINE echte
      // Eishockeyregel; sie steht hier als Tempo-Garantie, damit eine Mannschaft den Puck
      // nicht laufen lassen kann (dann faellt die Abschlusszahl und die Trefferquote
      // muesste zum Ausgleich unrealistisch hoch werden, s. Plan 6.3). Sie loest kein
      // Vergehen aus, sondern erzwingt einen Abschluss oder ein Klaeren.
      live:{perioden:3, periodenDauer:80, periodenPause:1.0, schussuhr:8,
            periodeWort:"Drittel"},
      // ENDPHASE: TORWART RAUS / FUEHRUNGS-RIEGEL (Konzeptreview T1, 26.09., von Chris
      // ausdruecklich bestaetigt: "Torwart kann in der Endphase rauskommen, wenn es knapp
      // ist", s. docs/design/hockey-opus-konzeptreview-26-09.md Abschnitt "T1 — Die
      // Endphase"). NUR HOCKEY HAT DIESES FELD — `hockeyEndphaseSeite()`/
      // `aktualisiereHockeyEndphase()` lesen `FB().endphase` als Torwaechter und geben ohne
      // dieses Feld sofort null/nichts zurueck, ohne FSTEAM oder fsPunkte ueberhaupt
      // anzusehen. Basketball/Football/Gewichtheben bleiben dadurch GARANTIERT
      // bit-identisch, nicht nur zufaellig unberuehrt.
      //   tEndAnteil    Anteil der Spieldauer, ab dem die Endphase im letzten Drittel
      //                 greift. Vorschlag aus dem Review: 10 % (24 s von 240 s) — die
      //                 analytische Empfehlung (~6 von 60 Real-Minuten) auf unsere Uhr
      //                 gebracht; die NHL-PRAXIS zieht eher bei ~5 s.
      //   ruckstandMin/Max  nur ein Rueckstand von 1 oder 2 Toren loest die Endphase aus
      //                 (Chris' eigene Formulierung: "wenn es knapp ist") — bei 3 oder mehr
      //                 Toren Rueckstand bleibt der Torwart im Tor, genau wie in der Praxis
      //                 kaum ein Team bei 3 Toren Rueckstand schon zieht.
      endphase:{tEndAnteil:0.10, ruckstandMin:1, ruckstandMax:2},
      // REZEPT: ausgelagert nach public/mockups/battle-mode.rezepte.js (Hockey-Plan PR 1,
      // Fortsetzung von #726, s. rezeptAus() weiter oben). Dort steht es zeichengleich
      // weiter, mitsamt dem Nachzieh-Kommentar zu TEAMGEIST. Zweite ausgelagerte
      // Disziplin nach Basketball und deshalb wie diese ohne eigenes `rezept:`-Feld;
      // die uebrigen 18 fuehren ihres weiter hier und werden Stueck fuer Stueck
      // nachgezogen.
      //
      // KURVE: Hockeys EIGENE Erfolgskurve (Opus-Konsultation, docs/design/
      // hockey-eigene-erfolgskurve.md) statt des KURVE_BASKETBALL-Rueckfalls.
      //
      // skillTerme OHNE TEAMGEIST. TEAMGEIST blieb bislang in der Skill-Formel, weil sie
      // 1:1 von Basketball geerbt war — bei Basketball-Mittelwerten traegt TEAMGEIST dort
      // 57% des Skill-Terms, der eigentliche Schuss-Skill nur 43%, und macht denselben
      // Spieler zugleich (ueber offensterMitspieler/qualitaet()) zum bevorzugten
      // Passempfaenger statt zum Passgeber — der eigentliche TEAMGEIST-Inversions-Kanal
      // (rho -0,86 bis -0,90 zu Assists, s. Bericht). Chris hat NICHT "Linienspiel"
      // beauftragt (das war eine Erfindung einer frueheren Planungsrunde, s. Bericht) —
      // TEAMGEIST wird ERSATZLOS gestrichen, nicht durch einen neuen Sub-Skill ersetzt.
      // TEAMGEIST bleibt unangetastet in qualitaet()/offensterMitspieler und in
      // hockeyPassQualBonus (Chemie als attraktives Anspielziel) — nur aus DIESEM
      // Skill-Term verschwindet es.
      //
      // Koeffizient 0,0022->0,0050 (Richtung des Auftrags, NEU GEFITTET nicht blind
      // uebernommen, s. Bericht Abschnitt "steil/koeff"): mit dem TEAMGEIST-Term weg
      // MUSS der verbleibende schussSkillFuer-Koeffizient staerker wirken, sonst schrumpft
      // der gesamte Skill-Term auf weniger als die Haelfte seiner alten Groesse und die
      // Kurve wird insgesamt flacher, nicht praeziser.
      //
      // skillMittel ist GEMESSEN (scripts/miss-hockey-skillmittel.mjs 24 0.0050), NICHT
      // gesetzt: mit Schussversuchen gewichteter Mittelwert von schussSkillFuer ueber den
      // echten Kader (57,79) mal 0,0050 = 0,2889. Herleitung/Rohzahlen im Bericht.
      //
      // steil=20 ist GEFITTET, nicht die geschaetzte Mitte 18-22 blind uebernommen:
      // durchprobiert 14/18/20/22/24 (korrektur=0, Vorlauf-Fit) gegen
      // scripts/miss-hockey-archetypen.mjs (Sniper-Terzil-Spreizung SCHUSS_NAH/FERN) und
      // scripts/miss-hockey-korridor.mjs (Torzahl-/Fangquote-Drift). Die Terzil-Trennung
      // wird in diesem Fenster mit steigendem steil eher staerker (24 trennt SCHUSS_FERN
      // sogar noch schaerfer als 20), aber die Messreihe bei n=32 ist deutlich verrauscht
      // (SCHUSS_NAH-rho sprang nicht monoton: 0,358/0,515/0,480/0,697/0,564 fuer
      // 14/18/20/22/24) — kein klares Optimum, nur ein Trend. 20 gewaehlt als solider
      // Punkt innerhalb der urspruenglichen Schaetzung, der nach dem korrektur-Fit (s.
      // unten) den Torkorridor OHNE jede HK_TOR_SKALA/HK_TW_*-Nachziehung haelt (s.
      // Bericht) — ein hoeherer Wert (22/24) waere ebenfalls vertretbar und eine
      // legitime Option fuer eine kuenftige, straffere Runde.
      //
      // korrektur je Tier ZULETZT gefittet, NACHDEM skillMittel/steil standen (Fehler vom
      // 26.08. laut Motorkommentar bei steilerMake: zweimal fitten, wenn die Reihenfolge
      // nicht stimmt) — Zielwerte aus echten NHL-Torwahrscheinlichkeiten nach Distanz
      // (docs/design/hockey-torwart-puck-tore-recherche-fable.md, Abschnitt 8.4: ~19-21%
      // Torraum-Rand, ~14-16% Slot, ~7-10% hoher Slot/Bullykreis, ~3,5-5% Point/blaue
      // Linie), logit(Soll)-logit(Ist) wie bei Basketballs MAKE_KORREKTUR (scripts/
      // miss-hockey-tier-quote.mjs). DREI statt Basketballs zwei Durchgaenge noetig (die
      // Korrektur selbst verschiebt wieder leicht die getroffene Quote je Tier) — alle drei
      // Rohzahlen im Bericht. `dunk` bleibt die unsicherste Stufe (nur ~2 % aller
      // Schussversuche, 30-90 Beobachtungen je Lauf, entsprechend verrauscht).
      //
      // base/geoBonus/radien UNVERAENDERT von Basketball uebernommen — dieser Auftrag
      // fittet ausdruecklich nur skillTerme/skillMittel/steil/korrektur (s. Opus-
      // Konsultation Punkt 4), nicht die geometrische Bonus-Tabelle. radien hier NUR
      // Dokumentation (muss mit HK_RADIUS_ABSTAUBER/SLOT/HOCHSLOT/MAX weiter unten
      // uebereinstimmen, die die eigentliche Stufen-Zuordnung in
      // klassifiziereWurfdistanz() treffen) — HK_RADIUS_* selbst sind hier wegen TDZ noch
      // nicht deklariert (sie stehen erst nach der Live-Motor-Sektion), deshalb Literale.
      kurve:{
        base:-0.02,
        geoBonus:{dunk:0.70, nah:0.20, mit:0.09, fern:0.075},
        radien:{dunk:58, nah:140, mit:215, fern:330}, // = HK_RADIUS_ABSTAUBER/SLOT/HOCHSLOT/MAX
        skillMittel:0.2889,   // GEMESSEN (24 Spiele, miss-hockey-skillmittel.mjs)
        steil:20,             // GEFITTET (16/18/20/22/24 durchgemessen, s. Bericht)
        korrektur:{dunk:-1.351, nah:0.353, mit:-1.057, fern:-1.879}, // GEMESSEN, s. Bericht
        skillTerme:[{feld:"SCHUSS_TIER",koeff:0.0050}]
      }
    }
    // TENNIS AUSGEZOGEN, CHASSIS-WECHSEL AUF DIE BUeHNE (03.09., Recherche
    // docs/design/tennis-fechten-rollout-plan.md). Der Eintrag steht jetzt in
    // BUEHNE_ART.tennis, Rezept 1:1 uebernommen. WICHTIG, wie die Recherche (E.1)
    // ausdruecklich warnt: die MOTOREN-Registrierung unten laeuft ARENA_ART -> BAHN_ART
    // -> BUEHNE_ART -> FELDSPIEL_ART, in dieser Reihenfolge, spaetere Schleifen
    // ueberschreiben fruehere. Ein "tennis" in BEIDEN Tabellen haette hier weiter
    // gewonnen — der alte Eintrag MUSSTE raus, nicht nur der neue rein.
  };
