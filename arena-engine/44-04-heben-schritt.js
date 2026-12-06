  // ================== ZIEL 1: GEWICHTHEBEN WIRD ECHTE BEWEGUNG (stepHeben) ==================
  // Opus-Plan "opus-plan-zehn-disziplinen-alle-kategorien-09-10.md" Abschnitt 4.1 (die einzige
  // Luecke in Gewichthebens Movement, M2 12/25). Angeschlossen ueber buehnenBewegung() oben,
  // exklusiv auf art.heben gegated (BUEHNE_ART.gewichtheben — kein anderer Buehnen-Achter
  // traegt dieses Flag). Ersetzt hebePhase()s reinen Fortschrittsbalken (ein Bruchteil von
  // buehneAkt/rundenDauer, unten unveraendert als Fallback stehen gelassen) durch eine echte
  // Zustandsmaschine mit einer Bewegung, die es bisher gar nicht gab: dem Antritt zur Hantel.
  //
  // HARTER VERTRAG (PR 0, s. Kommentar bei buehnenBewegung, hier wie bei stepKuer/stepCypher
  // woertlich eingehalten): kein rr()-Aufruf, keine Schreibzugriffe auf u.summe/u.runden/
  // u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done. Gelesen werden nur
  // bereits vorhandene Felder (dt, u.lunge, u.aktuell, u.runden[u.aktuell].gueltig, art.
  // rundenDauer) — geschrieben wird AUSSCHLIESSLICH auf die zwei neuen viz*-Felder
  // (u.vizPhase/u.vizPhaseT).
  //
  // KEINE BEWEGUNG UEBER DIE FLAeCHE: die zwei Heber stehen fest auf HEBEN_SPALTE (s.
  // zeichneHeben) — "geht zur Hantel" ist deshalb nicht als u.vizX/u.vizY modelliert, sondern
  // als eigene Hantel-Phase ("antritt", s. HEBEN_PHASEN oben): die Stange bewegt sich relativ
  // zur Hand, der Heber selbst bleibt auf seinem Podestplatz — genau wie die vier
  // Bestandsphasen (boden/zug/hoch/abwurf) auch schon nur die Hantel bewegen, nie den Heber.
  //
  // FUeNF ZUSTAeNDE (Plan-Tabelle 4.1): warten (="boden", Stange am Boden, s. Init unten) ->
  // antritt (NEU, ~0,10*rundenDauer) -> zug (Umsetzen, ~0,19) -> hoch (Ausstossen+Halten,
  // ~0,44, NUR bei gueltigem Versuch) -> ablage (NEU, Hantel fallen lassen + zurueckweichen,
  // ~0,22) -> zurueck zu warten/"boden". Ein UNGUELTIGER Versuch (r.gueltig false) ueberspringt
  // "hoch" und geht direkt von "zug" nach "ablage" — dieselbe Verzweigung, die hebePhase()
  // heute schon kennt (gueltig?"hoch":"abwurf"), hier nur zeitgesteuert statt
  // fortschrittsgesteuert. "Frisch enthuellt" wird — wie in stepCypher — daran erkannt, dass
  // stepBuehne() u.lunge in GENAU dem Frame der Enthuellung exakt auf 0.5 setzt (s. Kommentar
  // dort); kein Abbau kann je wieder exakt bei 0.5 vorbeikommen, also ein sicherer
  // Einmal-pro-Versuch-Trigger je Teilnehmer.
  //
  // GEWICHTUNG NACH REVIEW (PR #898, Befund B): die erste Fassung hatte alle vier Phasen
  // gleichmaessig ueber die Budgetzeit verteilt (0,25/0,20/0,25/0,20) und dabei "hoch" von
  // 65% der rundenDauer (altes hebePhase(): Fortschritt 0,35-1,0) auf 25% verkleinert. Bei
  // ZEIT_DEHNUNG.gewichtheben=4 (s. dort, Chris' Fund 06.09.: "sehr schnell und
  // unuebersichtlich") heisst das den sichtbaren Ueberkopf-Halt von ~4,0s auf ~1,55s zu
  // stauchen — GENAU der Moment, den diese Konstante lesbar machen sollte. "hoch" bekommt
  // deshalb wieder den groessten Anteil (0,44 statt 0,25, real ~2,7s statt ~1,55s, gegenueber
  // den alten ~4,0s immer noch kuerzer, aber nicht mehr auf ein Viertel zusammengestaucht);
  // "antritt" bleibt kurz (0,10) — die neue Bewegung soll den Blick auf den Halt nicht
  // verdraengen, ein knapper Antritt gibt der Beobachtung trotzdem sichtbar mehr als die
  // alten vier Phasen (die "antritt" ueberhaupt nicht kannten).
  //
  // TIMING-BUDGET MUSS UNTER art.rundenDauer BLEIBEN (Plan, dieselbe Rechnung wie stepCypher,
  // s. dort: 0,55s < 0,625s): 0,10+0,19+0,44+0,22 = 0,95*rundenDauer = 0,95*1,55s = 1,4725s <
  // 1,55s — 0,0775s Puffer (~5 %, in Simulationssekunden dieselbe Groessenordnung wie Cyphers
  // 0,075s/12% Puffer bei rundenDauer=0,625s ohne ZEIT_DEHNUNG). Der kuerzere Fehlschlagpfad
  // (ohne "hoch": 0,10+0,19+0,22 = 0,51*rundenDauer = 0,7905s) bleibt erst recht darunter.
  const HEBEN_ANTRITT_T=0.10, HEBEN_ZUG_T=0.19, HEBEN_HOCH_T=0.44, HEBEN_ABLAGE_T=0.22;
  function stepHeben(dt,art){
    const dauer=art.rundenDauer||1;
    for(const u of TEILNEHMER){
      if(u.vizPhase==null){ u.vizPhase="boden"; u.vizPhaseT=0; } // Erstinitialisierung
      const frischEnthuellt=u.lunge===0.5 && u.aktuell>=0;
      if(frischEnthuellt){ u.vizPhase="antritt"; u.vizPhaseT=0; }
      if(u.vizPhase==="boden")continue; // wartet seitlich, keine Uhr laeuft
      u.vizPhaseT+=dt;
      if(u.vizPhase==="antritt"){
        if(u.vizPhaseT>=HEBEN_ANTRITT_T*dauer){ u.vizPhase="zug"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="zug"){
        if(u.vizPhaseT>=HEBEN_ZUG_T*dauer){
          const r=u.aktuell>=0?u.runden[u.aktuell]:null;
          u.vizPhase=(r&&r.gueltig)?"hoch":"ablage"; // ungueltig: kein Ueberkopf-Halt
          u.vizPhaseT=0;
          // TEAM-FEIER AM LAMPEN-MOMENT (Konzept team-publikum-feiermomente 3.1): genau hier
          // schalten Kampfrichterlampen, Versuchstafel und Ton um -- NICHT an der Enthuellung in
          // stepBuehne() (Spoiler-Regel H1/H2.2). Liest nur, schreibt nur `teamFeiern`.
          hebenFeierAmUrteil(u,r);
          // TICKER/SCHWEBER AM LAMPEN-MOMENT, AUS DEMSELBEN GRUND (Folgefund zu PR #1091, s.
          // hebenTickerAmUrteil()-Kommentar dort): der Versuchs-Ticker/die kg-Pops wandern aus
          // stepBuehne() genau hierher, denselben Frame wie die Team-Feier.
          hebenTickerAmUrteil(u,r);
        }
      } else if(u.vizPhase==="hoch"){
        if(u.vizPhaseT>=HEBEN_HOCH_T*dauer){ u.vizPhase="ablage"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="ablage"){
        if(u.vizPhaseT>=HEBEN_ABLAGE_T*dauer){ u.vizPhase="boden"; u.vizPhaseT=0; }
      }
    }
  }

  // DUELL ENTSCHIEDEN? (Konzept team-publikum-feiermomente Abschnitt 5, Nebenfund 1, und 3.1.)
  // Ein Gewichtheben-Duell zaehlt erst, wenn BEIDE Duellanten alle Versuche enthuellt haben --
  // frueher reichte `u.aktuell+1>=u.runden.length&&u.duellGewonnen` am Sieger allein, und das
  // griff schon bei dessen EIGENEM sechsten Versuch: ging er in Runde 6 zuerst (leichtere Last),
  // stand das 1:0 im Bug, bevor der Gegner seinen letzten Versuch ueberhaupt hatte.
  // `nachLampe` (nur fuer die Live-Anzeige): zusaetzlich muss das Urteil des letzten Versuchs
  // schon GEZEIGT sein (vizPhase nicht mehr antritt/zug, derselbe Moment wie Lampen/
  // Versuchstafel/Team-Feier) -- sonst verriete der Bug beim Enthuellen, ob der laufende
  // Versuch glueckt. Nach `done` gilt nur die Enthuellung (dann steht ohnehin das Endstand-
  // Overlay, und buehneStand() muss dort den vollstaendigen Stand liefern). Reine Anzeige:
  // liest nur u.aktuell/u.runden/u.vizPhase/done, schreibt nichts.
  function hebenGegner(u){ return TEILNEHMER.find(x=>x.duellNr===u.duellNr&&x.side!==u.side)||null; }
  function hebenDuellEntschieden(u,nachLampe){
    if(!u||u.aktuell+1<u.runden.length)return false;
    const g=hebenGegner(u);
    if(!g||g.aktuell+1<g.runden.length)return false;
    // ENDSTAND-NACHLAUF (07.10.): waehrend der 3,5 s nach `done` steht der Score-Bug noch und
    // die letzte Lampe kommt erst -- auch dort erst nach der Lampe zaehlen, sonst verriete der
    // Bug das letzte Duell vor dem Urteil.
    if(nachLampe&&(!done||endstandNachlauf)){
      const offen=x=>x.vizPhase==="antritt"||x.vizPhase==="zug";
      if(offen(u)||offen(g))return false;
    }
    return true;
  }
  // TEAM-FEIER-ADAPTER GEWICHTHEBEN (Konzept 3.1), aufgerufen aus stepHeben() am Uebergang
  // zug -> hoch|ablage. Reines Lesen (r.gueltig/r.kuehn/r.punktesieg/u.duellGewonnen sind in
  // diesem Moment enthuellt und sichtbar), schreibt nur ueber teamFeierAusloesen() in
  // `teamFeiern`. Bei `stumm` sofort zurueck -- das ist NICHT der rho/Pp-Messpfad (disziplinProbe()/
  // miss-alle-disziplinen.mjs laesst `stumm` fuer Gewichtheben/Buehne unberuehrt, s. Kopfkommentar
  // bei teamFeierAusloesen weiter unten), sondern dasselbe strukturelle No-Op wie dort: `stumm`
  // ist nur bei stepSimStumm/bahnLauf/staffelPaarProbe/spieleBahn true, keiner davon rendert.
  //   Duell entschieden (beide fertig, Gegner-Urteil schon gezeigt) -> gross fuer den Sieger
  //   Kuehner Versuch geglueckt (Punktesieg)                        -> mittel fuer u.side
  //   Gueltiger Versuch                                             -> klein fuer u.side
  // Die Stufe "finale" (Spiel entschieden) loest seit 07.10. der Endstand-Nachlauf aus
  // (endstandVormerken() im done-Zweig von updateHudBuehne()), nicht diese Funktion.
  function hebenFeierAmUrteil(u,r){
    if(stumm||!r)return;
    if(hebenDuellEntschieden(u,true)){
      const g=hebenGegner(u);
      const sieger=u.duellGewonnen?u.side:(g&&g.duellGewonnen?g.side:null);
      // Anker: der Duell-Sieger auf der Plattform (seine Spalte HEBEN_SPALTE, Hoehe knapp ueber
      // dem Fusspunkt H*0.46). Das Konzept schlug die Plattformmitte vor; im Screenshot las sich
      // ein Konfettiwurf ZWISCHEN den beiden Hebern aber wie "irgendwas explodiert", ueber dem
      // Sieger dagegen eindeutig als "sein Team feiert ihn".
      if(sieger!=null){ teamFeierAusloesen(sieger,"gross",{x:W*HEBEN_SPALTE[sieger],y:H*0.46}); return; }
    }
    if(r.kuehn&&r.punktesieg)teamFeierAusloesen(u.side,"mittel",null);
    else if(r.gueltig)teamFeierAusloesen(u.side,"klein",null);
  }

  // TICKER/SCHWEBER AM LAMPEN-MOMENT, NICHT AN DER ENTHUELLUNG (Folgefund zu PR #1091, Task
  // #35, 01.10.). PR #1091 selbst nennt das unter "Begruendete Entscheidungen" woertlich als
  // offenen Punkt: "Ticker unveraendert. Der Ticker schreibt bei Heben generell zur
  // Enthuellung, auch die Zeile 'Zweikampf ...' beim 6. Versuch. Das liegt ausserhalb dieses
  // Punktes." -- UND: "Lampen-Moment statt Enthuellung ... Ein moeglicher Folgepunkt, wenn
  // das einheitlich sein soll."
  //
  // DER FUND: stepBuehne() rief bislang an der ENTHUELLUNG (`u.aktuell++`, Uebergang
  // boden->antritt) direkt vier Dinge auf, die r.gueltig/r.punktesieg/r.verletzt/u.zweikampf/
  // u.nullwertung lesen und damit das Urteil VOR der Lampe verraten:
  //   1. Der kg/X-Schweber (`schwebe({txt:r.gueltig?r.kg+" kg":"X", _def:!r.gueltig, ...})`) --
  //      zeigt "X" (durchgestrichen/rot, `_def`) sofort bei einem Fehlversuch.
  //   2/3. Die PUNKTESIEG!/VERLETZT!-Pops.
  //   4. Die Ticker-Zeile selbst: `r.ereignis` traegt WOERTLICH "gueltig"/"ungueltig" im Text
  //      ("Reißen, 2. Versuch, 152 kg — gültig"), dazu die KUEHNER-VERSUCH-Ausgangszeilen und
  //      die abschliessende "Zweikampf .../NULLWERTUNG"-Zeile beim 6. Versuch (dieselbe
  //      `u.zweikampf`/`u.nullwertung`, die PR #1091 fuer die Kaderleiste schon gegatet hat).
  // Nachgemessen (Playwright, Produktionsmodus): die Ticker-Zeile und der Schweber standen
  // schon im selben Frame wie die Enthuellung, rund ANTRITT_T+ZUG_T (~2s bei Standardtempo,
  // PR #1091 misst exakt 6964ms Ticker gegen 8955ms Lampen-Moment fuer denselben Versuch) VOR
  // dem Uebergang zug->hoch|ablage, an dem Kampfrichterlampen (bodenHeben()), Versuchstafel
  // (zeichneHeben()) und Team-Feier (hebenFeierAmUrteil() oben) erst umschalten.
  //
  // DER FIX: exakt dasselbe Muster wie hebenFeierAmUrteil() direkt darueber -- diese Funktion
  // lebt in stepHeben() und wird GENAU am Uebergang zug->hoch|ablage aufgerufen (s.
  // Aufrufstelle oben), also im selben Frame, in dem auch Lampen/Versuchstafel/Team-Feier
  // umschalten. stepBuehne() loest an der Enthuellung nur noch das aus, was KEIN Spoiler fuer
  // DIESEN Versuch ist: den Ansage-Gong, `letzterHebenZug`/`u.lunge` (fuer die Antritt-
  // Animation/Versuchstafel noetig, die ihre Faerbung selbst ueber `vizPhase` gatet), den
  // G1-Team-Banner (haengt nur an schon ENTSCHIEDENEN frueheren Duellen) und die G3-Ansage-
  // Aenderung (die angesagte Last ist die VOR dem Versuch oeffentliche Zielzahl, nicht ihr
  // Ausgang -- derselbe Unterschied, den auch das "laufend"-Kaestchen der Versuchstafel macht).
  //
  // KEIN rr(), keine Schreibzugriffe auf u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/buehneAkt/buehneZeiger/done (Vertrag aus buehnenBewegung()-Kommentar) -- `feed()`/
  // `schwebe()` pruefen `stumm` selbst und sind damit im Messpfad (disziplinProbe()/
  // miss-alle-disziplinen.mjs durchlaufen buehnenBewegung()/stepHeben() mit) wirkungslose
  // No-Ops, exakt wie beim schon bestehenden `sfx("gewichtheben","ansage")` in stepBuehne().
  // Volle feed()-Signatur durchgereicht (`side,txt,big,caption,kind`), kein verkuerzter
  // Wrapper (Silent-Argument-Truncation-Falle bei zusaetzlichen Parametern).
  function hebenTickerAmUrteil(u,r){
    if(!r)return;
    // Immer gesetzt, auch bei `stumm` (billige Zuweisung, kein rr(), keine U-/TEILNEHMER-
    // Mutation) -- genau das Muster, mit dem stepBuehne() `letzterHebenZug` schon ungegated
    // setzt. Gelesen wird die Variable ohnehin nur beim Zeichnen (zeichneHeben()), also nie im
    // Messpfad.
    letzterHebenLampenZug={u,r};
    if(stumm)return;
    const zeigeKg=sinclairAnzeige(r.kg,u.groesse);
    const versuchBig=(r.gueltig&&r.versuch===hebenVersucheAnzahl())||r.kuehn;
    schwebe({x:0,y:0,txt:r.gueltig?r.kg+" kg":"X",life:1,
      crit:versuchBig,_def:!r.gueltig,_teilnehmer:u.id});
    if(r.punktesieg)schwebe({x:0,y:0,txt:"PUNKTESIEG!",life:1.3,crit:true,_teilnehmer:u.id});
    if(r.verletzt)schwebe({x:0,y:0,txt:"VERLETZT!",life:1.3,crit:true,_def:true,_teilnehmer:u.id});
    const scheiterTxt=r.scheiterOrt?(" ("+r.scheiterOrt+" gescheitert)"):"";
    feed(u.side,u.n+" ("+(u.rolle||"Heber")+") — "
      +r.ereignis.replace(r.kg+" kg",zeigeKg+" kg")+scheiterTxt
      +" · gegen "+u.gegnerN+", Duell "+((u.duellNr??0)+1)+".",versuchBig,undefined,
      r.kuehn?"kuehnerVersuch":"letzterVersuch");
    if(r.kuehn){
      if(r.punktesieg)
        feed(u.side,"KÜHNER VERSUCH GEGLÜCKT — "+u.n+" wagt mehr als nötig, um zu gewinnen. Punktesieg!",true,undefined,"punktesieg");
      else if(r.verletzt)
        feed(u.side,"KÜHNER VERSUCH GESCHEITERT — "+u.n+" verletzt sich beim Wagnis!",true,undefined,"verletzt");
      else
        feed(u.side,"Kühner Versuch von "+u.n+" scheitert knapp.",true,undefined,"knappVorbei");
    }
    if(u.aktuell+1>=BB().rundenN)
      feed(u.side,u.n+": Zweikampf "+(u.nullwertung?"NULLWERTUNG"
        :sinclairAnzeige(u.zweikampf,u.groesse)+" kg ("+u.zweikampf+" Sinclair)")+".",true,undefined,
        u.nullwertung?"nullwertung":"zweikampf");
  }

  // SICHTBARER ZWEIKAMPF (F1-Broadcast-Audit Runde 2, 30.09., Punkt 2: "Gewichtheben verraet
  // das Ergebnis vor dem Start"). `u.summe` ist bei Gewichtheben schon ab baueHebenDuelle()
  // der FERTIGE Zweikampf (s. dort -- und so muss es bleiben, MOTOREN[...].wert() und damit die
  // Rangtreue lesen genau diese Zahl; stepBuehne() zaehlt sie fuer Heben bewusst nicht auf).
  // Kaderleiste (#kmitte, Kachelzahl, Kachelbalken) und die Team-Balken ueber dem Canvas
  // lasen sie aber direkt und zeigten damit die Endwerte aller zwoelf Heber schon im Einlauf
  // (Audit Bild 05, Tabelle 6.3: "0 : 0 / 2244 : 1812" vor dem ersten Versuch).
  //
  // Diese Funktion ist die ANZEIGE-Fassung derselben Groesse: bestes gueltiges Reissen plus
  // bestes gueltiges Stossen, aber nur aus Versuchen, deren URTEIL schon gezeigt ist -- also
  // derselbe Lampen-Moment wie hebenFeierAmUrteil()/hebenDuellEntschieden(u,true): ein frisch
  // enthuellter Versuch zaehlt erst, wenn stepHeben() ihn aus "antritt"/"zug" entlassen hat
  // (Spoiler-Regel: Kampfrichterlampe, Versuchstafel, Team-Feier und jetzt auch die Kaderleiste
  // schalten im selben Frame). Nach `done` gilt wie dort nur die Enthuellung.
  // NULLWERTUNG, sobald sie feststeht: ist eine Uebung mit allen ihren Versuchen gezeigt und
  // keiner war gueltig, steht der Heber bei 0 -- dieselbe Regel wie `u.nullwertung` in
  // baueHebenDuelle(), nur zum Zeitpunkt, an dem sie der Zuschauer kennt.
  // Am Ende (alle Versuche gezeigt) ist das Ergebnis damit identisch mit `u.summe`: die Lasten
  // steigen nach einem gueltigen Versuch strikt (lastFuer(): mindestens beste+1), das Maximum
  // der gueltigen Versuche ist also genau besteReissen/besteStossen.
  // Reine Anzeige: liest nur u.aktuell/u.runden/u.vizPhase/done, schreibt nichts, kein rr().
  function hebenSichtbareSumme(u){
    if(!u||!u.runden)return 0;
    let n=Math.max(0,Math.min(u.runden.length,u.aktuell+1));
    if(n>0&&!done&&(u.vizPhase==="antritt"||u.vizPhase==="zug"))n--;
    const beste={reissen:0,stossen:0}, gezeigt={reissen:0,stossen:0}, gesamt={reissen:0,stossen:0};
    u.runden.forEach((r,i)=>{
      if(!r||!(r.uebung in gesamt))return;
      gesamt[r.uebung]++;
      if(i>=n)return;
      gezeigt[r.uebung]++;
      if(r.gueltig&&r.kg>beste[r.uebung])beste[r.uebung]=r.kg;
    });
    for(const ue of ["reissen","stossen"])
      if(gesamt[ue]>0&&gezeigt[ue]>=gesamt[ue]&&beste[ue]<=0)return 0;
    return Math.round(beste.reissen+beste.stossen);
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Heben-Zweig der Enthuellung aus stepBuehne() (Banner, Ansage-Aenderung).
  // Aufruf dort an derselben Stelle, Verhalten unveraendert (kein rr(), dieselbe Reihenfolge der Meldungen).
  function hebenEnthuellungMelden(u,r){
    // G1 (Fable-Ideen 30.09., Paket 2, Klasse M): Banner einmal je Duell, beim allerersten
    // enthuellten Versuch (Reissen, 1. Versuch) -- `hebenTeamBannerGezeigt` verhindert die
    // doppelte Zeile, weil a und b unabhaengig voneinander enthuellt werden. Reine Anzeige
    // der schon in baueHebenDuelle() gesetzten `u.teamLage` ("offen" zeigt nichts, wie
    // heute). KEIN Spoiler fuer DIESEN Versuch: `u.teamLage` haengt nur an schon
    // ENTSCHIEDENEN frueheren Duellen (hebenTeamLage() liest `k<i`), nie am laufenden.
    if(r.uebung==="reissen"&&r.versuch===1&&!hebenTeamBannerGezeigt.has(u.duellNr)){
      hebenTeamBannerGezeigt.add(u.duellNr);
      if(u.teamLage==="entscheidend"){
        feed(u.side,"ENTSCHEIDUNGSDUELL — Duell "+((u.duellNr??0)+1)+": "+u.n+" gegen "+u.gegnerN
          +" kann die Mannschaftswertung entscheiden. Beide sichern die Eröffnung.",true);
      } else if(u.teamLage==="entschieden"){
        feed(u.side,"Die Mannschaftswertung ist entschieden — Duell "+((u.duellNr??0)+1)
          +" wird für die Tafel gehoben, ohne Rücksicht auf das eigene Risiko.",true);
      }
    }
    // G3 (Fable-Ideen 30.09., Politur A, Klasse A): "DIE ANSAGE-AENDERUNG WIRD SICHTBAR"
    // -- der Poker-Moment am Meldetisch. `r.ansageAlt` ist nur gesetzt, wenn der
    // Duellstand die geplante Ansage DIESES Versuchs tatsaechlich ueberschrieben hat (s.
    // lastFuer()-Kommentar oben); eigene Ticker-Zeile, immer big, derselbe Rang wie der
    // kuehne Versuch direkt darunter. Reine Anzeige: `r.ansageAlt`/`r.kg` stehen schon
    // fest, kein rr(), kein Einfluss auf Wertung. KEIN Spoiler: die Ansage ist die VOR dem
    // Versuch oeffentliche Zielzahl, nicht sein Ausgang (dieselbe Unterscheidung wie beim
    // "laufend"-Kaestchen der Versuchstafel, s. zeichneHeben()).
    if(r.ansageAlt!=null){
      feed(u.side,u.n+" zieht nach: Ansage "+sinclairAnzeige(r.ansageAlt,u.groesse)
        +" kg — geändert auf "+sinclairAnzeige(r.kg,u.groesse)+" kg.",true);
      sfx("gewichtheben","kreide");
      // B4 (Broadcast-Sendungsrhythmus Paket B, 06.10.): GENAU dieser Ton hatte bisher
      // kein visuelles Gegenstueck (Audit-Befund, s. CLAUDE.md-Auftrag Punkt 3) --
      // `hebenKreideKnallBisT` ist ein reiner Simulationszeit-Stempel (buehneT, NICHT
      // jetztMs(), weil dieser Code im selben Takt wie buehneT selbst laeuft), den
      // zeichneHeben() fuer einen kurzen Ring an der Kreidekiste liest. Kein rr(), kein
      // Schreibzugriff auf u.summe/u.runden.
      hebenKreideKnallBisT=buehneT+0.6;
    }
    // Der eigentliche Versuchs-Ticker ("... gueltig/ungueltig" -- das Wort steht woertlich
    // in `r.ereignis`), die KUEHNER-VERSUCH-Ausgangszeilen und die abschliessende
    // "Zweikampf .../NULLWERTUNG"-Zeile verraten alle r.gueltig/r.punktesieg/r.verletzt/
    // u.zweikampf/u.nullwertung -- genau wie der Schweber oben jetzt in
    // hebenTickerAmUrteil() (stepHeben(), Lampen-Moment), NICHT mehr hier an der
    // Enthuellung.
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepBuehne() gezogen, Aufruf dort direkt nach dem Enthuellen des Versuchs.
  function hebenEnthuellungMerken(u,r){
    // _tonPhase: rein praesentationale Buchfuehrung fuer sfx() bei zeichneHeben() (s.
    // dort) — auf dem transienten {u,r}-Container, nicht auf u/TEILNEHMER, s. Vertrag
    // bei buehnenBewegung. "ansage" (Ansage-Gong) feuert einmal pro enthuelltem Versuch.
    // `_revealT` (G2, Fable-Ideen 30.09., Politur A, Klasse A): Buehnen-Zeitstempel dieser
    // Enthuellung, NUR fuer die 0,4s-Verzoegerung der abweichenden Kampfrichterlampe bei
    // einem knappen Urteil (s. bodenHeben()) -- dieselbe Kategorie wie `bruchT` bei
    // letzterGauntletBruch, rein zeichnerisch, kein rr(), kein Einfluss auf stepHeben().
    letzterHebenZug={u,r,_tonPhase:"boden",_revealT:buehneT}; sfx("gewichtheben","ansage");
  }

