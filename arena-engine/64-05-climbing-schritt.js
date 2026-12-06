  // ================= CLIMBING: DER SCHRITT KOMMT AUS DEM TEMPO (stepClimbing, 14.09.) =========
  // Befund staerker als bei Staffel/Takeshi: Climbing hatte VOR dieser PR ueberhaupt keinen
  // eigenen bahnBewegung()-Zweig und damit auch KEINE eigene step*-Funktion -- weder ein Flag
  // (`art.climbing` gab es nicht) noch einen Aufruf. bahnBewegung() fiel fuer Climbing also
  // durch alle vier bestehenden Zeilen durch, ohne je zu treffen (s. dortiger Kommentar).
  // Die Figuren liefen deshalb komplett ueber die eingefrorene Weltuhr `t`
  // (Math.floor((t*7+u.id)%n) in zeichneSprite, s. PR #908/stepZeitfahren-Kommentar fuer die
  // volle Herleitung) -- staerker eingefroren als Staffel/Takeshi, die wenigstens schon einen
  // (bislang nur nicht-animierenden) Step-Zweig hatten.
  //
  // Climbing ist von den fuenf Bahn-Disziplinen dem Zeitfahren am naechsten: Einzelleistung
  // gegen die Uhr, `wertung:"rang"` wie Time-Trial (s. BAHN_ART.climbing/bahnTeamstand), aber
  // OHNE gestaffelten Start (`startAbstand` setzt nur Time-Trial, s. Kommentar bei
  // bahnRangliste "fuer Spurt, Climbing, Takeshi und die Staffel, alle ohne dieses Feld") --
  // alle Kletterer beginnen gemeinsam. Deshalb keine eigene Rampen-/Wartephase wie in
  // stepZeitfahren (dort ausschliesslich fuer den gestaffelten Start gebraucht), sondern
  // dieselbe simple Bedingung wie bei stepParcours: `u.fertig==null`. u.v ist ueber tempoVon()
  // schon 0, waehrend `u.huerde>0` (im Griff haengend, "Fehlgriff wirft nicht um, er kostet
  // Zeit und Kraft", s. BAHN_ART.climbing-Kommentar) -- die Schrittphase haelt beim Griff also
  // von selbst an, ohne dass diese Funktion das gesondert abfragen muesste. DERSELBE VERTRAG
  // wie stepStaffel/stepParcours/stepZeitfahren, WOeRTLICH: einziges geschriebenes Feld ist
  // das neue, rein praesentationale `u.vizSchritt`; niemals rr(), niemals u.pos/u.v selbst,
  // niemals etwas, das MOTOREN.climbing.wert() liest. Kein init-Block in der LAEUFER-Fabrik
  // noetig, das Feld initialisiert sich beim ersten Bild selbst (Muster aus stepZeitfahren).
  // TON (A4, Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.1, D1.b), nachtraeglich
  // in dieselbe Funktion ergaenzt: VIER weitere, rein praesentationale Einmal-/Zaehl-Kanten
  // (`vizGriffN`, `vizZugN`, `vizFehlgriffN`, `vizTopoutTon`), derselbe Vertrag wie oben --
  // keine der vier liest je in tempoVon()/rr()/MOTOREN.climbing.wert() zurueck. Anders als
  // beim huerdeAktiv-Trick in stepHuerden/stepZeitfahren (`u.huerde>0` als Kante) bleibt
  // `u.huerde` bei Climbing IMMER 0 -- nachgemessen, nicht vermutet: die einzige Stelle, die
  // `u.huerde` beschreibt (der `if(A.hindernisTypen){...}`-Block bei den Hindernissen oben),
  // setzt das Feld nur, wenn `BAHN_ART[disc].hindernisTypen` existiert, und das fuehren
  // ausschliesslich Spurt und Takeshi's Castle (s. dortige Eintraege) -- Climbings Rezept
  // hat kein `hindernisTypen`. Ein Griffversuch ist bei Climbing deshalb ein einzelner
  // Framewechsel (dieselbe `vor<h&&u.pos>=h`-Ueberschreitung, die die Simulation selbst
  // prueft), keine mehrsekuendige Stopp-Phase wie bei einer Huerde. `vizGriffN` zaehlt daher
  // die bereits VERTONTEN Ueberschreitungen aus `u.pos` gegen `HUERDEN_N()` -- exakt dieselbe
  // Zaehl-statt-Zustand-Idee wie `vizZzTonN` bei stepZeitfahren, rein lesend, `u.pos` selbst
  // bleibt unangetastet. `vizZugN`/`vizFehlgriffN` zaehlen ebenso die bestehenden, von der
  // Simulation geschriebenen Ausgangs-Zaehler `u.durchbruch` (Kraftzug rettet den Griff mit
  // Gewalt) und `u.gestolpert` (der Griff geht daneben) -- beide NUR gelesen, nie
  // geschrieben. `vizTopoutTon` ist der einmalige Zielmerker, woertlich wie `vizZielTon`
  // bei stepZeitfahren/stepHuerden.
  function stepClimbing(dt,art){
    const dtSicht=dt*zeitFaktor();
    for(const u of LAEUFER){
      if(u.vizSchritt==null){
        u.vizSchritt=(u.id||0)*2.3;
        u.vizGriffN=0; u.vizZugN=u.durchbruch||0; u.vizFehlgriffN=u.gestolpert||0; u.vizTopoutTon=false;
        // EXE-ZAEHLER (Climbing-Neubau PR 1, 24.09.), init auf den Stand beim ersten Frame --
        // dasselbe Zaehl-statt-Zustand-Muster wie vizGriffN direkt daneben. Rein
        // praesentational: liest nur u.pos gegen WAND_EXE_INDIZES (bodenWand()s Vorgriff auf
        // die PR-2-Zonen), schreibt nur das neue viz*-Feld, nie u.pos/rr()/tempoVon().
        u.vizExeN=WAND_EXE_INDIZES.filter(idx=>u.pos>=(BA().hindernisse||[])[idx]).length;
        // C5 (Broadcast-Optik-Recherche 27.09., Klasse A): EXE-SPLITS. `vizExeT[k]` haelt
        // den Buehnen-Zeitpunkt (`rennT`, dieselbe Groesse, die auch bahnZeit()/Zwischen-
        // zeiten benutzen) fest, an dem diese Route ihre (k+1)-te Exe zum ERSTEN Mal
        // geklinkt hat -- ausschliesslich fuer den Vergleich gegen den Duellpartner in
        // bodenWand() (s. dort). Kein neuer rr(), kein Einfluss auf wert()/tempoVon().
        u.vizExeT=[];
      }
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/BAHN_SCHRITT_PX;
      // ---- GRIFF-TON (TON_KATALOG.climbing.griff), an der Kante "ein weiterer der zehn
      // Griffe wurde erreicht" -- reiner Lesezugriff auf u.pos, s. Kopfkommentar.
      if(u.fertig==null){
        const erreicht=HUERDEN_N().filter(h=>u.pos>=h).length;
        if(erreicht>u.vizGriffN){ u.vizGriffN=erreicht; sfx("climbing","griff"); }
      }
      // ---- ZUG-/FEHLGRIFF-TON, an derselben Zaehl-Kante, aber auf den bestehenden
      // Ausgangs-Zaehlern der Simulation.
      if((u.durchbruch||0)>u.vizZugN){ u.vizZugN=u.durchbruch; sfx("climbing","zug"); }
      if((u.gestolpert||0)>u.vizFehlgriffN){ u.vizFehlgriffN=u.gestolpert; sfx("climbing","fehlgriff"); }
      // ---- EXE-TICKER ("Exe" statt "Zone", Gegencheck 3.6): nur ein Ticker-Text, kein Ton
      // (kein neuer TON_KATALOG-Eintrag in dieser PR) -- meldet, wenn der Kletterer einen der
      // drei vorgesehenen Exe-Griffe erreicht hat. Rein kosmetisch wie GRIFF-TON oben.
      if(u.fertig==null){
        const geklinkt=WAND_EXE_INDIZES.filter(idx=>u.pos>=(BA().hindernisse||[])[idx]).length;
        if(geklinkt>u.vizExeN){
          // C5: Zeitstempel fuer jede NEU erreichte Exe (kann bei einem grossen Zeitschritt
          // mehr als eine auf einmal sein) -- derselbe rennT-Zeitpunkt, aus dem auch
          // bahnZeit()/die Zwischenzeiten der anderen Bahnen ihre Differenzen bilden.
          for(let k=u.vizExeN;k<geklinkt;k++)u.vizExeT[k]=rennT;
          u.vizExeN=geklinkt;
          feedRoutine(u.seite,u.n+" klinkt die "+(geklinkt===1?"erste":geklinkt===2?"zweite":"dritte")+" Exe.");
        }
      }
      // ---- TOPOUT-TON (TON_KATALOG.climbing.topout), einmalig wie ueberall sonst.
      if(u.fertig!=null && !u.vizTopoutTon){ u.vizTopoutTon=true; sfx("climbing","topout"); }
    }
  }

