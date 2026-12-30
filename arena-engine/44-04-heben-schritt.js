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
  // TAKT JE VERSUCH (29.12.): nur Anzeige (Iso-Lager). Werte in Buehnen-Sekunden (ZEIT_DEHNUNG 4: 0,42 s = 1,7 s am Schirm).
  // Wichtig = erster Versuch eines Duells, letzter Stossversuch eines Hebers, kuehner Versuch, ein Stossversuch, der die
  // Fuehrung drehen kann, drohende Nullwertung oder Verletzungsmoment. Bis auf den Verletzungsmoment (haelt ohnehin an) stehen
  // alle Merkmale VOR dem Versuch fest (kein Spoiler).
  const HEBEN_TAKT=Object.freeze({
    wichtig:Object.freeze({antritt:0.33, zug:0.34, hoch:0.19, ablage:0.26}),
    kurz:Object.freeze({antritt:0.14, zug:0.18, hoch:0.09, ablage:0.15})});
  const hebenTakte=new WeakMap();
  // Der Stand VOR dem Versuch `i` des Hebers u (nur gezeigte Versuche beider) und was ein gueltiger Versuch daraus machte.
  function hebenEinsatz(u,r){
    const g=hebenGegner(u), best=(x,ue,bis)=>{ let m=0; for(let k=0;k<=bis&&k<x.runden.length;k++){ const q=x.runden[k]; if(q&&q.uebung===ue&&q.gueltig&&q.kg>m)m=q.kg; } return m; };
    const i=u.aktuell, eR=best(u,"reissen",i-1), eS=best(u,"stossen",i-1), gR=g?best(g,"reissen",g.aktuell):0, gS=g?best(g,"stossen",g.aktuell):0;
    const mitR=r.uebung==="reissen"?Math.max(eR,r.kg):eR, mitS=r.uebung==="stossen"?Math.max(eS,r.kg):eS;
    const alt=eR+eS, neu=mitR+mitS, gegner=gR+gS;
    const letzter=r.versuch>=hebenVersucheAnzahl();
    const uebungOhne=(r.uebung==="reissen"?eR:eS)<=0;
    return {g,alt,neu,gegner,eR,eS,gR,gS,letzter,nullDroht:letzter&&uebungOhne,
      dreht:r.uebung==="stossen"&&gegner>0&&alt<=gegner&&neu>gegner,
      erster:!!g&&r.versuch===1&&r.uebung==="reissen"&&g.aktuell<0};
  }
  function hebenTaktMerken(u,r){
    const e=hebenEinsatz(u,r);
    const wichtig=e.erster||(e.letzter&&r.uebung==="stossen")||r.kuehn||e.dreht||e.nullDroht||!!r.vm;
    hebenTakte.set(r,{e,wichtig,t:wichtig?HEBEN_TAKT.wichtig:HEBEN_TAKT.kurz});
  }
  const hebenTaktVon=(u)=>(u&&u.aktuell>=0&&hebenIsoAktiv())?hebenTakte.get(u.runden[u.aktuell])||null:null;
  function hebenZeiten(u,dauer){
    const k=hebenTaktVon(u);
    return k?k.t:{antritt:HEBEN_ANTRITT_T*dauer, zug:HEBEN_ZUG_T*dauer, hoch:HEBEN_HOCH_T*dauer, ablage:HEBEN_ABLAGE_T*dauer};
  }
  // Faktor auf art.rundenDauer: wie lange der gerade enthuellte Versuch die Buehne haelt.
  function hebenTaktFaktor(){
    const u=letzterHebenZug&&letzterHebenZug.u, k=hebenTaktVon(u);
    return k?(k.t.antritt+k.t.zug+k.t.hoch+k.t.ablage+0.03)/(BB().rundenDauer||1):1;
  }
  function stepHeben(dt,art){
    const dauer=art.rundenDauer||1;
    for(const u of TEILNEHMER){
      if(u.vizPhase==null){ u.vizPhase="boden"; u.vizPhaseT=0; } // Erstinitialisierung
      const frischEnthuellt=u.lunge===0.5 && u.aktuell>=0;
      if(frischEnthuellt){ u.vizPhase="antritt"; u.vizPhaseT=0; }
      if(u.vizPhase==="boden")continue; // wartet seitlich, keine Uhr laeuft
      u.vizPhaseT+=dt;
      const Z=hebenZeiten(u,dauer);
      if(u.vizPhase==="antritt"){
        if(u.vizPhaseT>=Z.antritt){ u.vizPhase="zug"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="zug"){
        if(u.vizPhaseT>=Z.zug){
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
        if(u.vizPhaseT>=Z.hoch){ u.vizPhase="ablage"; u.vizPhaseT=0; }
      } else if(u.vizPhase==="ablage"){
        const fehl=u.aktuell>=0&&!u.runden[u.aktuell].gueltig&&hebenTaktVon(u);
        if(u.vizPhaseT>=Z.ablage+(fehl?Z.hoch:0)){ u.vizPhase="boden"; u.vizPhaseT=0; }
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
  //   2/3. Die PUNKTESIEG!-Pops.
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
    // Verletzung am selben Moment wie die Lampe: Marke, Ticker, kurze Pause.
    if(r.vm)buehneVmEnthuellen(r.vm,null);
    const zeigeKg=sinclairAnzeige(r.kg,u.groesse);
    const versuchBig=(r.gueltig&&r.versuch===hebenVersucheAnzahl())||r.kuehn;
    schwebe({x:0,y:0,txt:r.gueltig?r.kg+" kg":"X",life:1,
      crit:versuchBig,_def:!r.gueltig,_teilnehmer:u.id});
    if(r.punktesieg)schwebe({x:0,y:0,txt:"PUNKTESIEG!",life:1.3,crit:true,_teilnehmer:u.id});
    const scheiterTxt=r.scheiterOrt?(" ("+r.scheiterOrt+" gescheitert)"):"";
    feed(u.side,u.n+" ("+(u.rolle||"Heber")+") — "
      +r.ereignis.replace(r.kg+" kg",zeigeKg+" kg")+scheiterTxt
      +" · gegen "+u.gegnerN+", Duell "+((u.duellNr??0)+1)+".",versuchBig,undefined,
      r.kuehn?"kuehnerVersuch":"letzterVersuch");
    if(r.kuehn){
      if(r.punktesieg)
        feed(u.side,"KÜHNER VERSUCH GEGLÜCKT — "+u.n+" wagt mehr als nötig, um zu gewinnen. Punktesieg!",true,undefined,"punktesieg");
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
    letzterHebenZug={u,r,_tonPhase:"boden",_revealT:buehneT}; hebenTaktMerken(u,r); sfx("gewichtheben","ansage");
  }

  // ===================================================================================
  // SONDEN GEWICHTHEBEN (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenGewichtheben()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenGewichtheben(){ return {
    // SANDSACK-FINALE-VORSCHAU (Paket 2, 04.10., Task #58): schaltet die reine
    // Anzeige-Szene aus zeichneSandsackBuehne()/stepSandsackVorschau() ein/aus -- s. deren
    // ausfuehrlichen Gate-Kommentar oben. Braucht ein bereits gebautes Gewichtheben-Duell
    // (LASTEN_FINALE wird von baueSandsackFinale() automatisch mitgefuellt, sobald die
    // Buehne gebaut ist -- also nach setDisc("gewichtheben") + dem ueblichen Spielaufbau,
    // genau wie bei jeder anderen Disziplin-Sonde hier). sandsackVorschau(false) schaltet
    // zurueck auf den normalen stepHeben()/zeichneHeben()-Pfad. Reine Anzeige: liest nur
    // bereits vorhandene Felder, schreibt ausschliesslich neue viz*-Felder, kein rr().
    sandsackVorschau:(an,vorspulenSekunden)=>{
      // Review-Auflage PR #1150: dasselbe Start/Stop-Flaggen-Muster wie hebenPublikumAn
      // (s. bodenBuehne() oben) -- sonst liefe bei interaktivem Ausschalten+Disziplinwechsel
      // der Publikums-Ton im Hintergrund weiter, und eine erneute Aktivierung starte ihn
      // nicht neu, weil die Flagge faelschlich `true` bliebe. Im echten Spiel unerreichbar
      // (das Gate verhindert jeden Aufruf ausserhalb dieser QA-Funktion), aber fuer
      // interaktive Devtools-Nutzung sauber.
      if(an===false){
        sandsackVorschauAktiv=false; SANDSACK_SZENE=null;
        if(sandsackSzenePublikumAn){ tonLoopStop(); sandsackSzenePublikumAn=false; }
        return {aktiv:false};
      }
      sandsackVorschauAktiv=true;
      // `running` erzwingen: das normale Gewichtheben-Duell ist zu diesem Zeitpunkt oft
      // laengst `done` (running=false, s. die Spielende-Stelle oben) -- ohne diese Zeile
      // riefe loop() stepSim()/buehnenBewegung() gar nicht mehr auf, und die Vorschau-Uhr
      // staende fuer immer still. stepBuehne() ruft buehnenBewegung() bewusst AUCH nach
      // `done` weiter auf (s. deren eigener "N-Fix"-Kommentar) -- das hier nutzt genau das.
      // Reine Anzeige-Zustandsaenderung, kein Einfluss auf eine bereits abgeschlossene
      // Messung/Wertung.
      running=true;
      const szene=sandsackSzeneBauen();
      // VORSPULEN (optional, fuer Playwright-Screenshots/QA): ruft stepSandsackVorschau()
      // direkt in 1/60-Schritten vor, statt auf echte Sim-Frames zu warten -- derselbe
      // Vorteil, den buehneReihenfolge()/calloutProbe() oben mit direkten Aufrufen statt
      // Warten auf ein organisches Ereignis haben. Reine Anzeige, kein rr(), kein Einfluss
      // auf LASTEN_FINALE/eine Messung.
      if(vorspulenSekunden>0)for(let i=0;i<vorspulenSekunden*60;i++)stepSandsackVorschau(1/60);
      return {aktiv:true, bereit:!!szene,
        plan:szene?szene.seiten.map(s=>s.plan):null,
        gesamtDauer:szene?szene.seiten.map(s=>+s.gesamtDauer.toFixed(1)):null,
        t:sandsackSzeneT};
    },
    // SANDSACK-FINALE-VORSCHAU, ZEITPLAN-SONDE: der volle Trip-Zeitplan beider Seiten
    // (Station/Traeger/Start/Dauer/Rutscher/Pause/Uebergabe), ohne die Szene selbst zu
    // veraendern -- fuer Playwright/QA, um gezielt auf einen Rutscher-/Pause-/Uebergabe-
    // Moment vorzuspulen, statt blind zu raten. Reine Anzeige, liest nur SANDSACK_SZENE.
    sandsackVorschauZeitplan:()=>SANDSACK_SZENE?SANDSACK_SZENE.seiten.map(s=>({side:s.side,plan:s.plan,
      trips:s.trips.map(t=>({station:t.station.fableLabel,u:t.u.n,kg:t.kg,start:+t.start.toFixed(2),
        dauer:+t.dauer.toFixed(2),rutscher:t.rutscher,pause:t.pause,doppelt:t.doppelt,uebergabe:t.uebergabe}))})):null,
    // TRAGE-POSE-SONDE (Weg C Stufe 1, 05.10.): zeichnet EINE Figur in einer Trage-Pose auf
    // eine eigene, vergroesserte Leinwand und gibt sie als PNG-Data-URL zurueck — rein
    // diagnostisch wie renderProbe daneben (kein rr(), kein Spielzustand, kein Duell noetig).
    // Ruft exakt die Produktions-Zeichenfunktion zeichneSandsackTragePose() auf, die auch
    // die Vorschau-Szene benutzt. stufe 1..6; opts: {phase:"hin"|"pause"|"rutscher"|"leer",
    // pp, puste, schritt (Gehzyklus 0..1), t, skala, breite, hoehe, vor (+1/-1)}.
    sandsackTragePoseProbe:(name,stufe,opts)=>{
      const o=opts||{}, sk=o.skala||3, bw=o.breite||80, bh=o.hoehe||92;
      const c=document.createElement("canvas"); c.width=bw*sk; c.height=bh*sk;
      const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
      g.fillStyle=o.hintergrund||"#181c24"; g.fillRect(0,0,c.width,c.height);
      g.scale(sk,sk);
      const kaderEintrag=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      const vor=o.vor===-1?-1:1;
      const u={n:name,id:o.id||0,side:vor===1?0:1,groesse:kaderEintrag?kaderEintrag.groesse??null:null,
        vizAniPhase:o.schritt!=null?o.schritt:0.3};
      const fussY=bh-8, x=bw/2-vor*6;
      const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
      g.strokeStyle="rgba(255,255,255,.25)"; g.lineWidth=1/sk;
      g.beginPath(); g.moveTo(0,fussY-19+(HEBEN_KOERPER_STD.unten-46)*Z+0.5); g.lineTo(bw,fussY-19+(HEBEN_KOERPER_STD.unten-46)*Z+0.5); g.stroke();
      const puste=o.puste!=null?o.puste:1;
      let kopf;
      if(o.phase==="leer"){
        zeichneSprite(g,{...u,vx:vor*5,vy:0,lunge:0,down:false,hop:0,vizOhneSchild:true},x,fussY-19);
        kopf={x,y:fussY-19-46*Z+HEBEN_KOERPER_STD.oben*Z};
      }else{
        kopf=zeichneSandsackTragePose(g,u,x,fussY,{vor,stufeIdx:(stufe||1)-1,puste,
          phase:o.phase||"hin",pp:o.pp||0,t:o.t||0});
      }
      if(o.ring!==false)sandsackVizPusteRing(kopf.x,kopf.y-10,puste,g);
      return c.toDataURL();
    },
    // GEWICHTHEBEN-PRODUKTIVIERUNG (S6, docs/design/gewichtheben-produktivierung.md): dasselbe
    // "ein Spiel, ein Ergebnis"-Muster wie spieleFeldspiel() direkt darueber, aber fuer die
    // BUEHNEN-DUELL-STRUKTUR des Hebens (baueHebenDuelle) statt des Ballbesitz-Feldspiels.
    //
    // WARUM EIN EIGENER EINSTIEGSPUNKT UND NICHT spieleFeldspiel() SELBST ERWEITERT:
    // spieleFeldspiel() prueft `FELDSPIEL_ART[fd]` (fuer Gewichtheben, eine BUEHNE_ART-Disziplin,
    // immer `undefined` -- daher liefert es fuer "gewichtheben" schon heute `null`, nie einen
    // falschen Wert) und liest den Punktestand aus `fsPunkte[0]/fsPunkte[1]` -- Feldspiel-
    // internem Zustand, den BUEHNE_ART-Disziplinen nie fuellen. Ein Umbau von spieleFeldspiel()
    // haette Basketballs bereits produktiven, getesteten Pfad angefasst (Regressionsrisiko) fuer
    // eine Struktur, die strukturell nichts mit Feldspiel teilt. Dieser Einstiegspunkt beruehrt
    // spieleFeldspiel() NICHT -- jede Zeile dort bleibt exakt wie sie war.
    //
    // GENERISCH UEBER `art.heben`, NICHT AUF "gewichtheben" HARDCODIERT: jede kuenftige
    // BUEHNE_ART-Disziplin mit `heben:true` (aktuell nur Gewichtheben) laeuft hier automatisch
    // mit, ohne eine zweite Kopie dieser Funktion.
    //
    // PUNKTESTAND JE SEITE: GEWONNENE DUELLE (0..jeSeite), exakt dieselbe Zaehlung wie
    // updateHudBuehne()s BB().heben-Zweig -- NICHT die Kilogrammsumme (die waere ein
    // Feldspiel-Punktestand-Analogon, aber IWF-Gewichtheben zaehlt gewonnene Zweikaempfe, s.
    // Motoren-Kommentar bei BUEHNE_ART.gewichtheben und den Team-kg-Tiebreak fuer den Fall eines
    // Duellgleichstands in battle-mode-arena-team-points.ts).
    //
    // `gesamtKg`: die kumulierte Zweikampf-Kilogrammsumme JE SEITE -- Grundlage fuer den
    // Gesamt-kg-Tiebreak bei einem Duellgleichstand (Fable-Empfehlung 9.1,
    // docs/design/gewichtheben-gameplay-fertig.md Abschnitt 4). Bewusst hier im Motor gebildet,
    // nicht in Node aus dem Boxscore nachgerechnet: TEILNEHMER traegt bereits `u.side` und
    // `u.summe` (= Zweikampf-kg, s. baueHebenDuelle) direkt aus derselben Simulation, ohne einen
    // zweiten, potenziell abweichenden Rechenweg ueber Node-seitigen Namensabgleich aufzubauen
    // (die Namenszuordnung in arena-headless-runner.ts dient einem anderen Zweck -- playerId je
    // Boxscore-Eintrag, nicht Team-Summen).
    spieleBuehneHeben:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].heben)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      // KUEHNER VERSUCH, BOXSCORE-ANHANG: rein additiv, GENAU wie `torwart` fuer Hockey
      // oben im Feldspiel-Pendant (spieleFeldspiel-Boxscore) — nur angehaengt, wenn ein
      // Spieler ueberhaupt einen kuehnen Versuch hatte, und niemals Teil von `wert` selbst.
      // Ein Downstream-Verbraucher (Boxscore-Anzeige, kuenftige individuelle Auszeichnung)
      // kann das lesen, ohne dass es je in die Rangtreue-Messung (ArenaFixtureBoxscoreEintrag
      // .wert, s. battle-mode-arena-team-points.ts) einfliesst.
      const boxscore=namen.map(n=>{
        const teiln=TEILNEHMER.find(x=>x.n===n);
        return {name:n, wert:wert[n]??0,
          ...((teiln&&teiln.kuehneVersuche)?{kuehneVersuche:teiln.kuehneVersuche,
            kuehneErfolge:teiln.kuehneErfolge||0, kuehnVerletzt:teiln.kuehnVerletzt||0}:{})};
      });
      const duelle=(s)=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen).length;
      // TODO(Sandsack-Finale, Task #60): `seiten` zaehlt bewusst weiter NUR die sechs
      // Hantel-Duelle. Der 7. Mannschaftspunkt (baueSandsackFinale/spieleSandsackFinale)
      // darf hier erst einfliessen, wenn die eigene Kalibrierrunde (Task #60) Pp-Abweichung
      // <=25 (beide Stroeme) UND Team-Validitaet >=0,80 erreicht hat -- unabhaengiges Review
      // von PR #1139 hat das ausdruecklich als Bedingung vor jeder Verdrahtung festgehalten.
      // WEG C (BUEHNE_FLAGS.gewichthebenSandsack>=1): `seiten` sind die gewonnenen LAEUFE (0..3,
      // ungerade Zahl, kein Gleichstand), `gesamtKg` das abgelieferte Sandsack-Gewicht je Seite
      // (der kg-Tiebreak bei 3:3 kann in diesem Format nicht mehr eintreten). Bei Flag 0 liefert
      // dieser Zweig exakt das bisherige Ergebnis — SANDSACK_WEGC ist dann immer null.
      // Verletzungen und Begegnungen dieses Baus, gelesen bevor `M.zurueck()` neu aufbaut.
      const nachlese=buehneNachlese();
      if(SEIL){
        const S=SEIL, n=S.ereignisse.reduce((o,e)=>{const k=e.typ==="aktion"?e.was:e.typ; o[k]=(o[k]||0)+1; return o;},{});
        const info={T:S.T, zuege:S.zuege.map(z=>({art:z.art, sieger:z.sieger, x:z.x, dauer:+(z.ende-z.von).toFixed(1)})), sieger:S.sieger, n};
        M.zurueck(g);
        return {disziplin:bd, seiten:S.punkte.slice(), boxscore, gewichthebenFormat:"seil", seilInfo:info, ...nachlese};
      }
      if(SANDSACK_WEGC){
        const wegc=SANDSACK_WEGC;
        // DIE SCHICHT (29.11., Flag 10 bzw. Umschlag `gewichthebenFormat:"schicht"`): EIN MASS -- Team-Score = Silo-kg je Seite, Solo-Duelle =
        // gewonnene Slot-Duelle; Gleichstand = Remis (kein Los, kein kg-Tiebreak). Dieselbe Funktion wie Kopf und Endstand (ghSchichtStand).
        if(SANDSACK_PAR_FILM){
          const st=ghSchichtStand(Infinity);
          M.zurueck(g);
          return {disziplin:bd, seiten:[st.a,st.b], boxscore, gewichthebenFormat:"schicht", wertungsModus:st.modus, kg:st.kg.slice(), sandsackWegC:wegc, ...nachlese};
        }
        M.zurueck(g);
        return {disziplin:bd, seiten:wegc.seiten.slice(), boxscore, gesamtKg:wegc.abgeliefertKg.slice(), sandsackWegC:wegc, ...nachlese};
      }
      // WERTUNGSMODUS (28.11.): im Team-Score zaehlt die Gesamt-kg-Summe (wmBuehneStand(), dieselbe Zahl wie Kopf/Banner; Einheit Sinclair).
      if(wmAnders(bd)){ const st=wmBuehneStand(); M.zurueck(g); return {disziplin:bd, seiten:[st.a,st.b], boxscore, ...nachlese}; }
      const seiten=[duelle(0),duelle(1)];
      const gesamtKg=[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0));
      M.zurueck(g);
      // EIN MASS (0b, 28.11.): ein 3 : 3 der Duelle ist ein Remis -- die Arena zeigt es als UNENTSCHIEDEN, also bucht die
      // Wertung auch eins. Ohne `gesamtKg` faellt arenaTeamPointsForFixtureMitTiebreak() auf 2/1/0 zurueck. Rueckweg "alt".
      return einMassNeu()?{disziplin:bd, seiten, boxscore, ...nachlese}:{disziplin:bd, seiten, boxscore, gesamtKg, ...nachlese};
    },
    // SANDSACK-FINALE-SONDE (Paket 1, 03.10.): eigener Einstiegspunkt NEBEN
    // spieleBuehneHeben(), aus demselben Grund, den spieleBuehneHeben() selbst fuer
    // spieleFeldspiel() nennt (s. dort) — ein bereits produktiver, gemessener Pfad bleibt
    // unangefasst. `seiten`/`gesamtKg`/`boxscore[].wert` oben sind nach diesem Paket
    // UNVERAENDERT bit-identisch (Isolationsnachweis in der PR-Beschreibung); diese Sonde
    // liest ausschliesslich das additive LASTEN_FINALE-Objekt und die additiven
    // u.lastKg/u.lastSaecke/u.lastRutscher/u.lastPausen/u.lastDoppelt-Felder, nie `wert`.
    spieleSandsackFinale:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].heben)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const finale=LASTEN_FINALE;
      // `eig` kommt additiv mit (dieselbe Eignung, die auch disziplinProbe() fuer die
      // normale rho-Abnahme liest, s. eigVon() dort) — die Team-Validitaetsmessung
      // (Rennzeit <-> Sigma Eignung) braucht sie, ohne die Slot-/Top-6-Auswahl ein zweites
      // Mal nachzubauen.
      const boxscore=TEILNEHMER.map(u=>({name:u.n, seite:u.side,
        eig:u.eigOhneMutator!=null?u.eigOhneMutator:(u.eig||0),
        lastKg:u.lastKg||0, lastSaecke:u.lastSaecke||0, lastRutscher:u.lastRutscher||0,
        lastPausen:u.lastPausen||0, lastDoppelt:u.lastDoppelt||0}));
      M.zurueck(g);
      return {disziplin:bd, finale, boxscore};
    },
    // DIE SCHICHT (29.11.) -- MESSHEBEL, Muster `basketballFormat`: `gewichthebenFormat("schicht"|"standard"|{wertung:"team"|"solo"}|null)`.
    // "schicht" = die Sandsack-Schicht fuer jedes Gewichtheben-Spiel, "standard" = sechs Hantel-Duelle, Objekt = Schicht mit
    // Wertungsmodus (`wertung`), null = Kader-Umschlag (`formatByDisciplineId.gewichthebenFormat`). Liefert den vorherigen Stand.
    // Baut neu auf, wenn Gewichtheben gerade gezeigt wird (Sichtpruefung).
    gewichthebenFormat:(m)=>{
      const vorher={explizit:GH_FORMAT_EXPLIZIT,wertung:GH_WM_EXPLIZIT};
      GH_WM_EXPLIZIT=null;
      if(m==null){ GH_FORMAT_EXPLIZIT=null; if(GH_JE_SEITE_VORHER!=null){ BUEHNE_ART.gewichtheben.jeSeite=GH_JE_SEITE_VORHER; GH_JE_SEITE_VORHER=null; } }
      else if(m==="standard"||m==="hantel"||m==="aus")GH_FORMAT_EXPLIZIT="standard";
      else if(m==="schicht")GH_FORMAT_EXPLIZIT="schicht";
      else if(m==="seil")GH_FORMAT_EXPLIZIT="seil";
      else if(typeof m==="object"){
        GH_FORMAT_EXPLIZIT="schicht"; if(m.wertung==="team"||m.wertung==="solo")GH_WM_EXPLIZIT=m.wertung;
        // `jeSeite`: Kadergroesse der Anzeige (Sichtpruefung), null/Aufruf mit null stellt sie zurueck.
        if(m.jeSeite){ if(GH_JE_SEITE_VORHER==null)GH_JE_SEITE_VORHER=BUEHNE_ART.gewichtheben.jeSeite; BUEHNE_ART.gewichtheben.jeSeite=m.jeSeite; }
      }
      if(disc==="gewichtheben"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    // Lesesonde (Tests, Sichtpruefung): der Stand der Schicht im gewaehlten Mass, Beitraege je Spieler. Read-only.
    gewichthebenSchichtStand:()=>{
      const F=SANDSACK_PAR_FILM; if(!F)return null;
      const st=ghSchichtStand(Infinity), G=ghSchichtGutschrift(F);
      return {modus:st.modus,seiten:[st.a,st.b],text:st.text,kg:st.kg,paare:st.paare||null,sieger:ghSchichtSieger(),
        spieler:F.seiten.flatMap((S,side)=>S.traeger.map((tr,i)=>({n:tr.u.n,seite:side,slot:tr.u.schichtSlot??null,
          kg:+G[side].filter(g=>g.i===i).reduce((a,g)=>a+g.kg,0).toFixed(3),station:tr.start+1,eig:tr.u.eig}))),
        lieferungKg:F.seiten.map(S=>S.lieferungen.reduce((a,l)=>a+l.kg,0)),T:F.T};
    },
    // KALIBRIERHEBEL Weg C (nur Messlaeufe): setzt bekannte Schluessel, gibt den Stand zurueck.
    sandsackWegCKalib:(neu)=>{
      if(neu&&typeof neu==="object")for(const k of Object.keys(SANDSACK_WEGC_KONF))
        if(k in neu)SANDSACK_WEGC_KONF[k]=typeof SANDSACK_WEGC_KONF[k]==="boolean"?!!neu[k]:Number(neu[k]);
      sandsackWegCRefCache.clear();
      SANDSACK_WEGC_STATIONEN[0].saecke=SANDSACK_WEGC_HOF_VARIANTEN[SANDSACK_WEGC_KONF.hofSaecke]||SANDSACK_WEGC_HOF_VARIANTEN[0];
      sandsackWegCAbleiten();
      return {...SANDSACK_WEGC_KONF};
    },
    // KALIBRIERHEBEL Weg C parallel (Flag 6/7, nur Messlaeufe): setzt bekannte Schluessel von
    // SANDSACK_PAR_KONF, gibt den Stand zurueck.
    sandsackParKalib:(neu)=>{
      if(neu&&typeof neu==="object")for(const k of Object.keys(SANDSACK_PAR_KONF))
        if(Number.isFinite(Number(neu[k])))SANDSACK_PAR_KONF[k]=Number(neu[k]);
      return {...SANDSACK_PAR_KONF};
    },
    // WEG-C-PARALLEL-SZENE (Stufe 3, QA/Screenshots): spult das LIVE gebaute Flag-10-Spiel ueber
    // stepBuehne() vor (dieselbe Schrittfunktion wie loop(), nur ohne auf Frames zu warten) und
    // liefert Zeitplan, Fokus und die Hoehepunkte des Films. Am Ende (`done`) zusaetzlich der
    // Abgleich Film gegen Mechanik je Spieler (Saecke, Pausen, Rutscher, Wechsel, Entscheidungen,
    // Beitrag-Summe gegen Silo-kg/Arbeitswert). Ohne gebaute Szene null.
    sandsackParSzene:(vorspulenSekunden)=>{
      if(!SANDSACK_PAR_SZENE)return null;
      const n=Math.max(0,Math.round((vorspulenSekunden||0)*60));
      for(let i=0;i<n&&!done;i++)stepBuehne(1/60);
      if(done)stepBuehne(1/60);
      const sz=SANDSACK_PAR_SZENE, fo=sspFokusGewichte(sz);
      // Bei angehaltenem Spiel zeichnet loop() weiter, aktualisiert aber die HTML-Anzeige nicht.
      try{ updateHudBuehne(); }catch(e){}
      const erg={t:+sz.t.toFixed(2), gesamt:+sz.gesamt.toFixed(2), laufVon:sz.laufVon, schlussVon:sz.schlussVon,
        fertig:sz.fertig, done, abschnitt:sspAbschnitt(sz), tau:+sspTau(sz).toFixed(2), fokus:fo.row, sieger:sz.sieger,
        stand:sspStand(), fokusWechsel:sz.fokus.length, figuren:sz.letzteFiguren||null,
        hoehepunkte:sz.hoehepunkte.filter(h=>h.prio>=1).map(h=>({t:+h.t.toFixed(2), typ:h.typ, side:h.side, s:h.s,
          n:sz.seiten[h.side].traeger[h.i].u.n, ...(h.nach!=null?{von:h.von,nach:h.nach}:{}), dauer:h.dauer!=null?+h.dauer.toFixed(2):undefined}))};
      if(done){
        erg.abgleich=sz.seiten.map(S=>({side:S.side, arbeitEnde:S.arbeitEnde, kgEnde:S.kgEnde,
          beitragSumme:S.gutschrift.reduce((a,g)=>a+g.aw,0),
          kgBeitragSumme:S.gutschrift.reduce((a,g)=>a+g.kg,0),
          spieler:S.traeger.map(tr=>{ const u=tr.u, v=sspSichtbar(u,true);
            const pe=u.parEntsch||{};
            return {n:u.n, film:{saecke:+v.saecke.toFixed(2), pausen:v.pausen, rutscher:v.rutscher, wechsel:v.wechsel, entsch:v.entsch},
              mechanik:{saecke:u.lastSaecke, pausen:u.lastPausen, rutscher:u.lastRutscher, wechsel:u.parFrei?u.parFrei.wechsel:null,
                entsch:{normal:pe.normal,durch:pe.durch,direkt:pe.direkt,erzwungen:pe.erzwungen}}}; })}));
      }
      return erg;
    },
    // WEG-C-SONDE (Stufe 2): ein Spiel im Drei-Laeufe-Format, egal wie das Flag gerade steht
    // (setzt es fuer diesen einen Bau auf 1 und danach zurueck). Liefert SANDSACK_WEGC (Laeufe,
    // Plaene, Gaenge, Ende, vorzeitig, Sieger) und je Teilnehmer Eignung, Spielerwert, Lauf.
    // `opt.formSaat`/`opt.mutatorSaat` (optional): zieht Formkarten/Mutatoren vor dem Bau genau
    // wie disziplinProbe() je Spiel (20260823+i*104729 bzw. 20260823+i*15485863) — damit die
    // Sonde dieselben Spiele sieht wie miss-alle-disziplinen.mjs. Danach zurueckgesetzt.
    spieleSandsackWegC:(bd,saat,opt)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].heben)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const flagVorher=BUEHNE_FLAGS.gewichthebenSandsack, mutatorenVorher=MUTATOREN;
      const o=opt||{};
      // `opt.flag` (optional, nur Messung): 2..5 = Sechser-Bild-Messvariante (baueSandsack6v6),
      // ohne Angabe 1 = Weg C Stufe 2 wie bisher.
      BUEHNE_FLAGS.gewichthebenSandsack=o.flag!=null?Number(o.flag):1;
      try{
        if(o.formSaat!=null)zieheFormkarten(o.formSaat);
        if(o.mutatorSaat!=null)MUTATOREN=zieheMutatorenWieSpiel(o.mutatorSaat);
        M.bau(saat);
        M.lauf();
        const wegc=SANDSACK_WEGC;
        const boxscore=TEILNEHMER.map(u=>({name:u.n, seite:u.side,
          eig:u.eigOhneMutator!=null?u.eigOhneMutator:(u.eig||0), wert:u.summe, tragenote:u.tragenote,
          // DIAGNOSE: dieselbe Note, wenn dieser Spieler ALLE neun Saecke allein truege
          // (deterministisch, ohne Rutscher) — trennt "Formel gegen Eignung" von Paar-Effekten.
          soloNote:sandsackWegCNote(sandsackWegCSimuliere({traeger:SANDSACK_WEGC_SACK_STATION.map(()=>u)},[u],()=>1,null,null).gaenge),
          laufNr:u.laufNr, laufGewonnen:u.laufGewonnen, lastKg:u.lastKg, lastSaecke:u.lastSaecke,
          lastRutscher:u.lastRutscher, lastPausen:u.lastPausen, lastDoppelt:u.lastDoppelt,
          LAST:u.LAST, TECHNIK:u.TECHNIK, NERVEN:u.NERVEN, ANSAGE:u.ANSAGE, ERHOLUNG:u.ERHOLUNG,
          // nur Sechser-Bild-Messvariante (Flag 2..5): Stationen, an denen er getragen hat
          ...(u.sandsack6v6Stationen!=null?{stationen6v6:u.sandsack6v6Stationen}:{}),
          // nur Parallel-Messvariante (Flag 6/7): Station 1..3 dieses Spielers
          ...(u.parStation!=null?{parStation:u.parStation,
            // DIAGNOSE: dieselbe Note, wenn dieser Spieler die ganze Schicht an Station 1/2/3
            // truege (deterministisch, ohne Rutscher) — trennt "Formel gegen Eignung" von der
            // Stationszuteilung.
            parSoloNoten:sandsackParStationen().map(st=>sandsackParNote(sandsackParSchicht(u,st,()=>1,SANDSACK_PAR_KONF.zeitfenster),st))}:{}),
          // nur Kette mit Entscheidungen (Flag 8): Wahlen je Traeger, Persoenlichkeit, Rolle,
          // Silo-kg der Stationsmannschaft bei fester Wahl [normal, durch, direkt, KI]
          ...(u.parRolle!=null?{parRolle:u.parRolle, parEntsch:u.parEntsch, parHaltung:u.parHaltung,
            parOptionKg:u.parOptionKg}:{}),
          // nur Flag 9: Sackklassen (kg je Sack), die dieser Spieler je getragen hat —
          // Isolationsnachweis "Station 3 traegt nie leichte Saecke"
          ...(u.parSackKlassen!=null?{parSackKlassen:u.parSackKlassen}:{}),
          // nur Flag 10 (freie Stationswahl): awareness, Wechsel, Pfad, Zeit je Station,
          // Kettenwahlen je Station, Entscheidungsguete (Bedauern, Orakel-Treffer), Sackklassen
          // je Station
          ...(u.parFrei!=null?{parFrei:u.parFrei}:{})}));
        // `opt.hantelVergleich` (optional, nur Messung): DASSELBE Spiel (gleiche Saat, gleiche
        // Formkarten, gleicher Mutator-Wurf, gleiche Aufstellung) noch einmal im heutigen Format
        // (Flag 0: sechs Hantel-Duelle + additives Paket-1-Finale) -- fuer den Vergleich der
        // Mannschaftsebene (Weg-C-Doku 7.4) und den Nullanteil des Paket-1-Rennens (2.2).
        // bauBuehne() setzt SANDSACK_WEGC/LASTEN_FINALE selbst zurueck; ohne die Option laeuft
        // dieser Einstieg unveraendert.
        let hantel=null;
        if(o.hantelVergleich){
          BUEHNE_FLAGS.gewichthebenSandsack=0;
          M.bau(saat);
          M.lauf();
          const w0=M.wert();
          hantel={seiten:[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen).length),
            gesamtKg:[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0)),
            finalePlan:LASTEN_FINALE?LASTEN_FINALE.plan.slice():null,
            boxscore:TEILNEHMER.map(u=>({name:u.n, seite:u.side,
              eig:u.eigOhneMutator!=null?u.eigOhneMutator:(u.eig||0), wert:w0[u.n]??0,
              finaleSaecke:u.lastSaecke||0}))};
        }
        return {disziplin:bd, wegc, boxscore, ...(hantel?{hantel}:{})};
      } finally {
        BUEHNE_FLAGS.gewichthebenSandsack=flagVorher;
        if(o.formSaat!=null)zieheFormkarten(20260823);
        if(o.mutatorSaat!=null)MUTATOREN=mutatorenVorher;
        M.zurueck(g);
      }
    },
    // GEWICHTHEBEN: LAMPEN-STATUS, READ-ONLY (Folgefund zu PR #1091, Task #35, 01.10.) —
    // dasselbe Playwright-Abnahme-Muster wie kampfAnsage()/fsFokus()/bahnWahl() daneben: macht
    // von AUSSEN sichtbar, was sonst nur im Motor steckt, damit eine Playwright-Probe den
    // Abstand zwischen ENTHUELLUNG (`letzterHebenZug`, von stepBuehne() an jedem `u.aktuell++`
    // gesetzt) und LAMPEN-MOMENT (`letzterHebenLampenZug`, von hebenTickerAmUrteil() erst am
    // Uebergang zug->hoch|ablage gesetzt) exakt vermessen kann. Liest nur diese beiden bereits
    // bestehenden, rein praesentationalen Transients, schreibt nichts, kein rr().
    hebenZustand:()=>{
      const pack=(z)=>(z&&z.r)?{n:z.u.n,ereignis:z.r.ereignis,gueltig:z.r.gueltig,
        versuch:z.r.versuch,uebung:z.r.uebung,duellNr:z.u.duellNr,vizPhase:z.u.vizPhase}:null;
      return {enthuellt:pack(letzterHebenZug), lampe:pack(letzterHebenLampenZug)};
    },
  }; }

