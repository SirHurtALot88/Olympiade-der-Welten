    fechten:{
      // CHASSIS-WECHSEL von der Arena (Recherche
      // docs/design/tennis-fechten-rollout-plan.md, Abschnitt A.4/E.2). Fechten ist real
      // ein 1-gegen-1-Gefecht, keine Fuenf-gegen-fuenf-Auseinandersetzung — die Arena
      // passte strukturell nie. Waffenart: Degen (kein "wer hatte zuerst die Aktion"-
      // Vorfahrtsregel wie bei Floret/Saebel noetig, s. Recherche C.2) — passt darum
      // beiseitig unabhaengig, "naiv" wie Speed-Schach: kein interaktiver Paar-Rechner
      // (der waere ein Ausbau von baueHebenDuelle, s. Recherche E.2 Phase 2, fuer das
      // Spielgefuehl, nicht fuer die Abnahmezahl).
      //
      // ERSTER, AUSDRUeCKLICH NICHT FINALER Sieben-Rollen-Entwurf aus Fechtens realer
      // Arena-Matrix (torment 25, dexterity 20, speed 16, awareness 15, power 10,
      // determination 6, health 4, intelligence 4) — kein Charisma, Torment am
      // staerksten vertreten (vier Rollen), genau wie die Matrix es vorgibt. Genau der
      // Test aus der Recherche (Scratchpad, nie committet): rho je Spiel 0,495 -> 0,894
      // (Saison 0,559 -> 0,958), robust bei jeSeite 6/4/2 (0,894/0,880/0,908). Noch keine
      // Sinkhorn-Kalibrierrunde (Recherche F.2) — Startpunkt, kein fertiges Ergebnis.
      //
      // VORAB ERGAENZT IN PR 0.3 (Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 7.1,
      // Kollision 1): `duell:true` allein reicht als Weiche fuer buehnenBewegung() nicht,
      // es traegt auch I-Spy und Tennis. `fechten:true` gibt Fechten dieselbe eigene
      // Schranke, die `schach:true` (:11008) neben demselben geteilten `duell:true` schon
      // fuer Speed-Schach traegt — genau das Muster, mit dem PR #883 es dort vorgemacht hat.
      // War rein deskriptiv, ohne Wirkung, bis Ziel-PR 10 `stepFechten()` liefert — das ist
      // jetzt geschehen (16.09., Movement/Assets-Nachzug, s. stepFechten()/zeichneFechten()
      // weiter unten). Weder hier noch dort ruehrt diese PR `rezept`/`wert()`/die
      // Erfolgskurve/`rundenN`/`failAbzug` an — reine Praesentation.
      //
      // PERIODEN + TREFFERSTAND (docs/design/fechten-punkte-mehrrunden-konzept-14-09.md,
      // Option 1+2, Chris' Go am 14.09.). `rundenN` von 10 auf 9 — durch 3 teilbar, also
      // drei "Perioden" zu je drei Gaengen (FIE-Analogie), bei praktisch derselben
      // Gesamtdauer (rundenDauer waechst im selben Verhaeltnis, s. unten). Das ist REINE
      // Enthuellungs-/Ticker-Gruppierung: `wert()`, `rezept` und die Erfolgskurve oben in
      // dieser Datei (der generische `for(let ri=0;ri<art.rundenN;ri++)`-Block bei setz())
      // bleiben unangetastet — derselbe rho-neutrale Hebel, den Eiskunstlauf/Breaking fuer
      // ihre eigene rundenN-Anpassung schon genutzt haben (rundenN:12 bzw. rundenN:8,
      // s. deren Kommentare bei BUEHNE_ART.eiskunstlauf/.breaking oben). Die
      // Perioden-Beat-Zeile im Feed steht in stepBuehne() (Suche
      // "PERIODE BEENDET"), der Trefferstand (`u.treffer`) daneben in setz()/stepBuehne()
      // (Suche "TREFFERSTAND"), streng nach dem additiven `u.kuehneVersuche`-Muster
      // (Gewichtheben, s. baueHebenDuelle-Kommentar oben): keines von beiden fliesst in
      // u.summe/u.vorteil/u.verlauf oder MOTOREN[...].wert() ein.
      //
      // UEBERHOLT DURCH F1 (Opus-Konzeptreview Buehnen-Duell, 26.09., s. "F1 -- TREFFER SIND
      // DER STAND"-Kommentar im `art.duell`-Paarungsblock oben in dieser Datei): der letzte
      // Satz stimmt weiterhin fuer `u.summe`/`u.vorteil`/`u.verlauf`/`MOTOREN[...].wert()` --
      // die bleiben reine Aktionsqualitaet und der Messwert fuer rho. Der Trefferstand
      // ENTSCHEIDET seither aber, wer das Brett gewinnt (`gefechtSieg`), bei Gleichstand nach
      // Los (`prioritaet`, die reale Degen-Zusatzminute) -- vorher entschied dort `vorteil`,
      // der auffaelligste Einzelfehler des Reviews (Abschnitt 3.2 Punkt 1).
      label:"Fechten", jeSeite:6, rundenN:9, rundenDauer:60/(9*6*2), duell:true, fechten:true,
      failAbzug:0.55, failWort:"kommt zu spät", erfolgWort:"setzt den Treffer",
      // NACHKALIBRIERUNG (16.09., docs/design/fechten-rezeptkalibrierung-16-09.md) — die im
      // Kommentar oben selbst angekuendigte Sinkhorn-Runde aus Recherche F.2, die es fuer die
      // Buehne nie gab (kein `baue-feldspiel-rezept.mjs`-Aequivalent fuer dieses Chassis).
      // Kaderfest lag Fechten bei rho 0,809/Spiel, 0,009 ueber der 0,80-Schranke bei einem
      // Kaderrauschen von 0,184 — zwanzigmal so gross wie der Puffer
      // (docs/pm-briefings/opus-plan-zehn-disziplinen-alle-kategorien-09-10.md Abschnitt 9.2).
      // `scripts/sondiere-feldspiel-subskills.mjs fechten 24` (funktioniert unveraendert fuer
      // ein Buehnen-Rezept) zeigt das MECHANISCHE Gewicht der sieben Rollen: GRUNDLAGE 36,5 %,
      // TECHNIK 21,8 %, NERVEN 13,2 %, PUBLIKUM 10,8 %, SPITZENMOMENT 9,4 %, WAGNIS 6,5 %,
      // AUSDAUER 1,9 % (kein toter Kanal wie Climbings ROBUST, nur schwach — ihre Ermuedungs-
      // Formel ist chassis-generisch, kein Fechten-eigener Hebel).
      // NERVEN (dritt-schwerste Rolle) trug determination (Matrixgewicht 6) mit 40 %
      // Rollengewicht und health (Matrixgewicht 4) mit 25 % — nur awareness (Matrixgewicht 15)
      // war mit 35 % einigermassen passend vertreten. Ersetzt durch awareness:55/
      // determination:20/health:25 (Grid-Suche in 5-Punkt-Schritten um mehrere Mittelpunkte,
      // s. Dokument Abschnitt 3 fuer die vollstaendige Tabelle) — determination bleibt mit
      // reduziertem Gewicht drin statt ganz zu verschwinden, health unveraendert.
      // GRUNDLAGE/TECHNIK (die beiden schwersten Rollen) lagen mit torment:45|40/dexterity:
      // 30|35/awareness:25 schon nah an, aber nicht exakt auf der Matrix-Proportion der drei
      // schwersten Attribute (25:20:15 ≈ 42:33:25) — auf 42/33/25 nachgezogen, keine Attribute
      // getauscht.
      // GEPRUEFT UND VERWORFEN: PUBLIKUM (intelligence:50/health:50, die zwei Matrix-leichtesten
      // Attribute) sieht nach demselben Fehler aus wie Tennis'/Climbings PUBLIKUM/ROBUST-Funde
      // — ist es hier NICHT. Ein voller Tausch gegen speed/power (die am staerksten
      // unterrepraesentierten Attribute laut `messe-arena-einfluss.mjs`) senkte rho auf 0,798,
      // ein Teiltausch gegen awareness auf 0,801 (Puffer nur 0,001) bzw. kombiniert mit der
      // NERVEN-Korrektur auf 0,807 — in JEDER getesteten Fassung schlechter als PUBLIKUM
      // unangetastet zu lassen. Vermutlich Attribut-Saettigung: awareness/torment/dexterity
      // tragen nach der NERVEN-Korrektur bereits GRUNDLAGE+TECHNIK+NERVEN, ein weiterer Kanal
      // auf demselben Attribut verstaerkt offenbar nur Kaderrauschen statt Signal (derselbe
      // Kannibalisierungs-Effekt, den die Climbing-Kalibrierung fuer einen uebersteuerten
      // STEHEN-Sub-Skill beschreibt). SPITZENMOMENT/WAGNIS/AUSDAUER blieben aus demselben Grund
      // unangetastet (getestet, keine Verbesserung, s. Dokument).
      // GEMESSEN NACH DIESER AENDERUNG (kaderfest, 24 Spiele, live-save-Kaderfamilie, fuenf
      // Kaderpaarungen): rho je Spiel 0,809 -> 0,826 (Saison 0,909 -> 0,888), Puffer zur
      // 0,80-Schranke 0,009 -> 0,026 — besser, aber WEITERHIN kleiner als das gemessene
      // Kaderrauschen (Spannweite 0,203). Das aspirative 0,85-Ziel (CLAUDE.md) ist damit nicht
      // erreicht; mehr steckt vermutlich nicht in einer reinen Attributverschiebung im
      // bestehenden Sieben-Rollen-Rezept, s. Dokument Abschnitt "Was offen bleibt".
      // PP-FIX 27.09. (docs/design/stand-aller-disziplinen.md, Scorecard 26.09.: Fechten 40,6/
      // 42,1 Pp, VERLETZT). Diagnose: `power` (Matrixgewicht 10) UND `speed` (Matrixgewicht 16,
      // tatsaechlich das DRITTSCHWERSTE Attribut der Matrix) fehlten in GRUNDLAGE/TECHNIK, den
      // beiden staerksten Rollen (58,3 % mechanisches Gewicht zusammen, s. Kommentar oben),
      // komplett -- speed sass nur in SPITZENMOMENT/AUSDAUER, power nur in AUSDAUER (nachgewiesen
      // fast toter Kanal, 1,9 % mechanisches Gewicht) und im schwachen WAGNIS. GRUNDLAGE/TECHNIK
      // waren zwar EXAKT matrix-proportional *unter sich* (torment:dexterity:awareness =
      // 42:33:25 = 25:20:15 normiert), aber genau dieser sonst so richtige Kanal blendet zwei
      // schwere Attribute vollstaendig aus der einzigen wirklich deterministischen Rolle aus
      // (GRUNDLAGE zaehlt JEDE Runde, unabhaengig vom Erfolgswurf).
      // ERSTER ANLAUF (nur power ergaenzt, torment25:dexterity20:awareness15:power10 = 70
      // normiert -> 36:29:21:14) meldete n=6 Abweichung auf 26,4 Pp (von 40,6/42,1) — power traf
      // exakt (+0,1), aber speed blieb bei nur 8,1 % gegen Matrixgewicht 16 (-7,9), weil es
      // weiterhin in keiner der beiden schwersten Rollen sass. NACHGEZOGEN: speed tritt
      // GRUNDLAGE/TECHNIK ebenfalls bei, jetzt unter den FUeNF schwersten Attributen der ganzen
      // Matrix (torment25:dexterity20:speed16:awareness15:power10 = 86 normiert -> 29:23:19:
      // 17:12) statt nur vier -- torment/dexterity/awareness treten dafuer weiter zurueck.
      // NERVEN/PUBLIKUM/AUSDAUER/WAGNIS weiterhin bewusst unangetastet -- PUBLIKUM wurde in der
      // 16.09.-Kalibrierrunde bereits erschoepfend gegen Alternativen getestet (jede Aenderung
      // dort schlechter als der Status quo, s. GEPRUEFT-UND-VERWORFEN-Kommentar oben), NERVEN
      // traegt bereits eine bewusste Grid-Suchs-Kalibrierung.
      //
      // BUDGET-KONSERVIERUNG (15.11., Task #133, Chris: "budget konservierung sollte eigentlich
      // jetzt fuer alle 20 diszis schon gelten!"): EIN multiplikativer Zeilenschritt ueber ALLE
      // sieben Rollen gegen die GEMESSENEN Anteile -- jede Zelle eines Attributs mal
      // (Matrix/Ist)^0,6, je Rolle wieder auf 100 normiert (Mittel beider Saatstroeme vorher:
      // determination 1,3 % gegen Matrix 6, torment 20,4 % gegen 25, speed 20,2 % gegen 16,
      // health 7,5 % gegen 4). NERVEN/PUBLIKUM wurden dabei bewusst MITbewegt, entgegen dem
      // Absatz oben: ihre Struktur (welches Attribut wo) bleibt, nur die Anteile verschieben sich
      // um 3-11 Punkte -- und rho haelt (Abnahmeregel rho vor Pp). Gemessen (messe-arena-
      // einfluss.mjs fechten 48): Pp 20,1/20,7 -> 12,7/13,3 (Saatversatz 0 / 10 000 000),
      // Gegenprobe auf dem ungesehenen Strom 20 000 000: 13,2. rho je Spiel (miss-alle-
      // disziplinen.mjs 24 fechten) 0,877 -> 0,876, Spannweite 0,045, Saison 0,979.
      rezept:{
        GRUNDLAGE:    {torment:32,dexterity:23,speed:16,awareness:16,power:13},
        SPITZENMOMENT:{dexterity:40,speed:31,torment:29},
        TECHNIK:      {torment:32,dexterity:23,speed:16,awareness:16,power:13},
        NERVEN:       {awareness:52,determination:31,health:17},
        PUBLIKUM:     {intelligence:56,health:44},
        AUSDAUER:     {speed:39,power:42,health:19},
        WAGNIS:       {speed:39,torment:34,power:27}
      },
      // WERTUNGSTABELLE (F1, Opus-Konzeptreview 26.09.): NUR die "Stand"-Spalte weicht vom
      // WERTUNG_DUELL()-Default ab -- sie muss `gefechtSieg` lesen, nicht `verlauf[rundenN-1]`
      // (`vorteil`), sonst zeigte die Tabelle einen anderen Sieger als der tatsaechliche
      // Brettausgang (genau der Widerspruch, den dieser Fix behebt, s. "F1"-Kommentar bei
      // `art.duell` in bauBuehne()). Kein Remis mehr moeglich -- die Degen-Prioritaetsminute
      // loest jeden Treffergleichstand auf -- darum kein "="-Fall mehr wie bei Speed-Schach/
      // Tennis. Uebrige Spalten/Woerter bleiben die WERTUNG_DUELL()-Defaults, Zeichen fuer
      // Zeichen wie Takeshi's Castle nur eine Spalte gegen die eigene tauscht (s. dessen
      // wertungTabelle-Kommentar).
      wertungTabelle:(basis,art)=>({...basis,
        spalten:basis.spalten.map(s=>s.id!=="stand"?s:{...s,
          // EIN MASS (0b): Treffergleichstand = Remis "=" (½ : ½), keine verdeckte Prioritaet mehr. Rueckweg "alt" wie bisher.
          titel:"Gefecht entschieden nach Trefferstand (+ Sieg, = Remis bei Treffergleichstand, − Niederlage)",
          wert:z=>!z.fertig?"…":(z.u.gefechtRemis?"=":z.u.gefechtSieg?"+":"−"),
          farbe:v=>v==="+"?"var(--ok)":v==="−"?"var(--crit)":null})})
    }
