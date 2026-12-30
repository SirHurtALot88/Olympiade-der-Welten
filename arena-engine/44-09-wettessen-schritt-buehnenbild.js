  // ================== WETTESSEN BEWEGT SICH (stepWettessen, Opus-Plan Naechste-Drei- =========
  // Disziplinen 17-09, Abschnitt 3.2, D2.b) ====================================================
  // Wettessen ist laut Plan "die am besten vorbereitete der beiden konzeptleeren Buehnen":
  // BUEHNE_ART.wettessen fuehrt bereits rundenN:8 Durchgaenge, failWort:"muss kurz pausieren"
  // und erfolgWort:"schlingt durch" — eine vollstaendige Ereignisliste fuer eine Szene, ohne
  // dass diese Funktion sie erfindet.
  //
  // HARTER VERTRAG WIE BEI stepFechten()/stepSchach()/stepKuer() (Kommentar dort woertlich
  // uebernommen): niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/buehneAkt/buehneZeiger/done anfassen — geschrieben werden AUSSCHLIESSLICH neue,
  // praesentationale viz*-Felder (vizEssPhase/vizEssT/vizEssAktuell/vizEssErfolg).
  // disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktion mit jedem Frame
  // mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt. Rezept/wert()/rundenN/
  // failAbzug (BUEHNE_ART.wettessen) sind in dieser PR nicht angefasst.
  //
  // WETTESSEN HAT KEIN `duell:true` (anders als Fechten/Schach/Tennis) — jeder Esser laeuft
  // fuer sich, es gibt kein u.brett und keinen Gegner. Die Zustandsmaschine ist deshalb eine
  // reine Pro-Teilnehmer-Schleife wie stepHeben(), nur mit vier statt fuenf Zustaenden.
  //
  // VIER ZUSTAENDE (u.vizEssPhase), in genau der Reihenfolge aus dem Auftrag: "greifen" (nach
  // der Speise greifen, Default nach frischer Enthuellung) -> "schlingen" (nur beim
  // erfolgWort-Ausgang, das genussvolle Schlingen) -> "kauen" (Nachlauf) -> "pause" (Nachlauf
  // vor dem naechsten Griff — bei einem Fehlschlag springt "greifen" DIREKT und laenger in
  // "pause", denn genau das ist Chris' eigenes Wort dafuer, s. BUEHNE_ART.wettessen.failWort
  // "muss kurz pausieren"). Laeuft "pause" ab, ist der Esser wieder "warten" (Ruhepose ohne
  // eigene Uhr, dieselbe Rolle wie stepHeben()s "boden") — TON_KATALOG.wettessen.gong (D2.c)
  // markiert genau diesen Uebergang als Durchgangsende.
  //
  // TIMING-BUDGET MUSS UNTER art.rundenDauer BLEIBEN (0,65s, dieselbe Rechnung wie bei
  // stepHeben()/stepCypher(), s. dort): Erfolgspfad 0,10+0,16+0,16+0,12 = 0,54s = 83% von
  // 0,65s, 17% Puffer. Fehlschlagpfad (kein schlingen/kauen) 0,10+0,30 = 0,40s, erst recht
  // darunter.
  const WETT_GREIF_T=0.10, WETT_SCHLING_T=0.16, WETT_KAU_T=0.16,
        WETT_PAUSE_T=0.12, WETT_PAUSE_FAIL_T=0.30;
  // SCHLUSSHUPE UND JUBELPOSE (W-B3, Broadcast-Optik Buehne-Auftritt 27.09.): merkt sich,
  // SEIT WANN `done` gilt (buehneT-Zeit) -- reiner Zeichenzustand, kein Einfluss auf
  // Wertung/Reihenfolge. `done` selbst wird ausschliesslich von stepBuehne() gesetzt und
  // hier nur gelesen.
  let wettessenEndeSeit=null, wettessenNachlaufT=0;
  // PR 2: je Seite, ob die erste Mauer schon als Banner lief (zurueckgesetzt in bauBuehne()).
  let wettessenMauerBannerSeite={0:false,1:false};
  function stepWettessen(dt,art){
    if(!TEILNEHMER.length)return;
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild vizFechtAktuell bei stepFechten oben):
    // u.vizEssAktuell haelt fest, welchen Durchgang diese Funktion fuer `u` zuletzt gesehen
    // hat.
    for(const u of TEILNEHMER){
      if(u.vizEssAktuell==null)u.vizEssAktuell=-1;
      if(u.aktuell>=0 && u.aktuell!==u.vizEssAktuell){
        u.vizEssAktuell=u.aktuell;
        const r=u.runden[u.aktuell];
        u.vizEssErfolg=!!r && r.ereignis===art.erfolgWort;
        u.vizEssPhase="greifen"; u.vizEssT=0;
        // MAUER-STEMPEL (Uebersichts-Paket 03.11., PR 2, W-V3): `r.mauerNeu` steht nur mit
        // BUEHNE_FLAGS.wettessenMauer>=1 auf dem Rundeneintrag (wettessenMauerRunden()) -- der
        // Zeitstempel traegt den 1,6-s-Stempel in zeichneWettessen(). Reines viz*-Feld.
        if(r&&r.mauerNeu){ u.vizMauerSeit=buehneT; sfx("wettessen","pause"); }
        sfx("wettessen","biss");
      }
    }
    // PHASEN-UHREN, getrennt von der Erkennungsschleife oben (dasselbe Reihenfolge-Muster wie
    // stepFechten): ein frisch auf "greifen" gesetzter Esser bekommt in DEMSELBEN Frame schon
    // eine kleine Fortschrittszahl statt einen Frame lang bei 0 zu haengen.
    for(const u of TEILNEHMER){
      if(u.vizEssPhase==null)continue;
      u.vizEssT=(u.vizEssT||0)+dt;
      if(u.vizEssPhase==="greifen"){
        if(u.vizEssT>=WETT_GREIF_T){
          if(u.vizEssErfolg){ u.vizEssPhase="schlingen"; u.vizEssT=0; sfx("wettessen","schlingen"); }
          else { u.vizEssPhase="pause"; u.vizEssT=0; sfx("wettessen","pause"); }
        }
      } else if(u.vizEssPhase==="schlingen"){
        if(u.vizEssT>=WETT_SCHLING_T){ u.vizEssPhase="kauen"; u.vizEssT=0; }
      } else if(u.vizEssPhase==="kauen"){
        if(u.vizEssT>=WETT_KAU_T){ u.vizEssPhase="pause"; u.vizEssT=0; }
      } else if(u.vizEssPhase==="pause"){
        const dauer=u.vizEssErfolg?WETT_PAUSE_T:WETT_PAUSE_FAIL_T;
        if(u.vizEssT>=dauer){ u.vizEssPhase="warten"; u.vizEssT=0; sfx("wettessen","gong"); }
      }
      // "warten" laeuft ohne eigene Uhr weiter, bis die naechste Enthuellung "greifen" neu
      // ausloest — kein weiterer Zweig noetig.
    }
    // SCHLUSSHUPE UND "HAeNDE HOCH" (W-B3): reiner Kantentreffer auf `done` (von
    // stepBuehne() gesetzt, hier nur GELESEN). Eine Sekunde lang die Jubelpose fuer ALLE --
    // u.vizJubel ist ein neues, generisches viz*-Feld, das zeichneSprite() nur dann liest
    // (dasselbe u.vizPose-Muster wie bei Showcase), sonst bleibt es ueberall `undefined`.
    // PR 3 (Uebersichts-Paket 03.11.): eigene NACHLAUF-UHR aus dt, weil buehneT nach `done` nicht
    // mehr laeuft (stepBuehne() kehrt davor zurueck) -- die alte Bedingung `buehneT-
    // wettessenEndeSeit<1` war deshalb immer wahr, der Jubel endete nie.
    if(done){
      if(wettessenEndeSeit==null){
        wettessenEndeSeit=buehneT; wettessenNachlaufT=0; sfx("wettessen","hupe");
        for(const u of TEILNEHMER){ u.vizZaehlSeit=null; u.vizGuertel=false; }
      } else wettessenNachlaufT+=dt;
      const jubeln=wettessenNachlaufT<1;
      for(const u of TEILNEHMER)u.vizJubel=jubeln;
      // NACHZAEHLUNG UND GUERTEL (W-V8, aus platter.tsx portiert): nach dem Jubel drehen sich die
      // Tafeln ein letztes Mal, von hinten nach vorn durch die Rangliste; zuletzt bekommt der
      // Tagesbeste den Senfguertel. Passt in den 3,5-s-Nachlauf vor dem Endstand-Overlay (bei
      // zwoelf Essern endet die Zaehlung nach ~2,3 s) -- keine Verlaengerung der Sendezeit.
      const rang=[...TEILNEHMER].sort((a,b)=>(a.summe||0)-(b.summe||0));
      const schritt=Math.min(0.15,1.6/Math.max(1,rang.length)), start=0.5;
      rang.forEach((u,i)=>{
        if(u.vizZaehlSeit==null&&wettessenNachlaufT>=start+i*schritt){ u.vizZaehlSeit=wettessenNachlaufT; sfx("wettessen","klapp"); }
      });
      const best=rang[rang.length-1];
      if(best&&!best.vizGuertel&&wettessenNachlaufT>=start+rang.length*schritt+0.15){ best.vizGuertel=true; sfx("wettessen","hupe"); }
    } else if(wettessenEndeSeit!=null){
      wettessenEndeSeit=null; wettessenNachlaufT=0;
      for(const u of TEILNEHMER){ u.vizJubel=false; u.vizZaehlSeit=null; u.vizGuertel=false; }
    }
  }
  // MINUTENBEWERTUNG WETTESSEN (Uebersichts-Paket 03.11., PR 3 "Callout-Dosis"): wird von
  // stepBuehne() EINMAL je enthuellter Minute mit allen Essern dieses Ticks gerufen, statt dass
  // buehneAuftrittBig() je Esser und ohne Drossel feuert (vorher: "Fuehrender pausiert" ist bei
  // 60 % Erfolgschance rechnerisch in vier von zehn Minuten ein Banner, dazu jeder Fuehrungs-
  // wechsel innerhalb des Ticks -- 26 % Bannerzeit gemessen am 30.09.). Jetzt hoechstens EIN
  // Banner je Minute: der Fuehrungswechsel ueber die GANZE Minute (Fuehrender vor der Minute
  // gegen Fuehrender danach) oder in Minute 10 die Bestmarke -- beide durch dieselbe Drossel
  // wie Fechten/Tennis/Schach (buehneBahnGrossDrosseln, 12 s; die Bestmarke mit Vorrang).
  // "Fuehrender pausiert, bleibt aber vorn" ist nur noch eine Tickerzeile.
  // KEIN SPOILER: das Banner kommt um 0,8 x rundenDauer verzoegert (feed()s verzoegerungMs),
  // also erst, wenn die Tafeln den neuen Stand fast vollstaendig hochgezaehlt haben -- die
  // Tickerzeile selbst steht sofort (sie ist das Protokoll). Reine Ablesung schon
  // geschriebener u.summe/runden[]-Werte, kein rr(); setzt nur u.vizZoomSeit (Nahaufnahme).
  function wettessenMinuteBewerten(buendel){
    const art=BB(), n=art.rundenN;
    const minute=Math.min(n, buendel[0].u.aktuell+1);
    // BUEHNE MEHR INHALT (29.11.): Minute innerhalb des Gangs, mit Gangname ("Minute 3 (Hauptgang)").
    const minTxt=bnBloecke(art)>1
      ?(bnLokal(art,minute-1)+1)+" ("+WETTESSEN_GANG_NAMEN[bnBlockVon(art,minute-1)]+")":String(minute);
    const einheit=wettessenEinheitName(), kurz=(u)=>u.n.split(" ")[0]||u.n;
    const wu=(p)=>wettessenWuerstchenText(wettessenWuerstchen(p));
    const sortiert=buendel.slice().sort((a,b)=>(b.u.summe||0)-(a.u.summe||0));
    const fuehrer=sortiert[0].u, zweiter=sortiert[1]?sortiert[1].u:null;
    // W-B5 MINUTENBILANZ (unveraendert): eine Routine-Zeile fuer die ganze Minute.
    const fWu=wettessenWuerstchen(fuehrer.summe), tempo=wettessenTempo(fuehrer,fuehrer.aktuell);
    let text="Minute "+minTxt+": "+kurz(fuehrer)+" führt mit "+wettessenWuerstchenText(fWu)+" "+(wettessenIsoAktiv()?"Stück":wettessenMenuWahl.einheit);
    if(zweiter){
      const diff=fWu-wettessenWuerstchen(zweiter.summe);
      if(diff>0.001)text+=" (+"+wettessenWuerstchenText(diff)+" auf "+kurz(zweiter)+")";
    }
    if(tempo!=null)text+=", Tempo "+wettessenWuerstchenText(tempo)+"/min";
    feed(fuehrer.side,text+".");
    // FUEHRENDER VOR DIESER MINUTE: Summe ohne den gerade enthuellten Eintrag.
    const vorher=(e)=>(e.u.summe||0)-(e.r.punkte||0);
    let vorn=null; for(const e of buendel){ if(!vorn||vorher(e)>vorher(vorn))vorn=e; }
    const fuehrerVorher=vorn?vorn.u:null;
    const letzte=minute>=n, verz=Math.round(art.rundenDauer*1000*0.8);
    if(minute>1&&fuehrerVorher&&fuehrerVorher.id!==fuehrer.id){
      const big=buehneBahnGrossDrosseln(true,letzte);
      // Runden beide auf dieselbe Zahl, zeigt wettessenTeamTexte eine Nachkommastelle (30.12., nie "776 zu 776").
      const [vorText,hintenText]=wettessenTeamTexte(fuehrer.summe,fuehrerVorher.summe);
      feed(fuehrer.side,fuehrer.n+" zieht an "+fuehrerVorher.n+" vorbei — "+vorText+" zu "
        +hintenText+" "+einheit+" (Minute "+minTxt+").",big,undefined,big?"fuehrungswechsel":undefined,big?verz:undefined);
      fuehrer.vizZoomSeit=buehneT; fuehrerVorher.vizZoomSeit=buehneT;
    } else if(fuehrerVorher&&fuehrerVorher.id===fuehrer.id&&minute>1){
      const eF=buendel.find(e=>e.u.id===fuehrer.id);
      if(eF&&eF.r.ereignis===art.failWort)
        feed(fuehrer.side,fuehrer.n+" muss kurz pausieren — bleibt vorn ("+wu(fuehrer.summe)+" "+einheit+").",false);
    }
    if(letzte){
      const big=buehneBahnGrossDrosseln(true,true);
      feed(fuehrer.side,fuehrer.n+" isst sich zum Tagesbesten — "+wu(fuehrer.summe)+" "+einheit
        +(zweiter?", "+wu(fuehrer.summe-zweiter.summe)+" vor "+kurz(zweiter):"")+".",big,undefined,big?"bestmarke":undefined,big?verz:undefined);
    }
  }
  // ================== WETTESSEN: EIGENES BUEHNENBILD (Opus-Plan Naechste-Drei-Disziplinen ====
  // 17-09, Abschnitt 3.2, D2.a; umgebaut auf die "Coney-Island-Tafel" nach dem Opus- =========
  // Gegencheck 23.09., docs/design/wettessen-format-opus-gegencheck-23-09.md, Abschnitt 5,
  // S1) =========================================================================================
  // Vorbild fuer die Motive ist app/foundation/discipline-stage/arena/disciplines/platter.tsx
  // ("Banquet-Tafel frontal ... Tellerstapel waechst unter jedem Esser ... Magen-Meter unten
  // mit Gabel-Marker des Fuehrenden") -- NICHT 1:1 uebernommen (SVG vs. Canvas-Primitiven,
  // andere Aufloesung), sondern dieselbe visuelle Sprache im Massstab von
  // bodenHeben()/bodenShowcase() daneben. Ersetzt den generischen violetten
  // Drei-Scheinwerferkegel-Boden (bodenBuehne()) durch eine Bankett-Halle: warmes
  // Kerzenlicht statt kaltem Buehnenlicht.
  //
  // S1, ECHTES NATHAN'S-BILD STATT ZWEI REIHEN (Gegencheck Abschnitt 1.1/1.3): im echten
  // Wettessen stehen ALLE Esser NEBENEINANDER an einem langen Tisch, mit dem Gesicht zum
  // Publikum -- sie sitzen sich NICHT gegenueber. Die alte Fassung hatte hier zwei Reihen,
  // die (wie bei jeder anderen Buehnen-Disziplin) einander an der Tafel gegenuebersassen; das
  // ist genau die Abweichung, die der Gegencheck als "generisches Boxscore-Raster" benennt.
  // Die Tafel laeuft deshalb jetzt WEITER UNTEN, direkt unter der EINEN Sitzreihe aus
  // zeichneWettessen() (s. wettessenSitzplaetze() dort) -- Heim links, Gast rechts,
  // Trikotfarbe plus Faehnchen am Platz statt zweier Bloecke, die sich anschauen.
  //
  // W-F2 ("Menue des Spieltags", Paket 3, 01.10., Klasse A): kleine Neon-Plakette mit dem
  // Gericht des Tages (wettessenMenuWahl, s. bauBuehne()). ABSICHTLICH NICHT an der
  // Stelle, an der bis zum 30.09. ein Schild "WETTESSEN" stand (y:4-30, s. Kommentar bei
  // bodenWettessen()) -- genau dort liegt der HTML-Score-Bug (.bbug, top:8px), mit dem das
  // alte Schild nachweislich kollidierte (F1-Broadcast-Audit Runde 2, Punkt 6, Bild 11).
  // Diese Plakette steht stattdessen links aussen (x 10-106), UNTERHALB des Bugs: NACHGEMESSEN
  // (getBoundingClientRect(), s. zeichneWettessenMenuSchild()) reicht .bbug mit seinen zwei
  // Zeilen (Teamname + "X am Tisch") bis ~61px Canvas-Innenkoordinate, nicht nur bis 30px wie
  // der alte Kommentar nahelegt -- bei einer Sicht-QA mit y0=48 ueberlappte die erste
  // Schildzeile sichtbar mit der Bug-Unterkante. y0=66 laesst Luft. Links vom Kopf-an-Kopf-
  // Band (beginnt erst bei x=W*0.14) -- reine Anzeige, kein rr(), liest nur wettessenMenuWahl.
  function zeichneWettessenMenuSchild(){
    // y0=66 statt der anfangs vermuteten 48: NACHGEMESSEN (getBoundingClientRect() des
    // HTML-Score-Bugs .bbug, auf 1240x470 Canvas-Innenkoordinaten umgerechnet), nicht nur
    // aus dem alten "y:4-30"-Entfernungskommentar uebernommen -- der Bug ist mit zwei
    // Zeilen (Teamname fett + "X am Tisch" klein) in Wirklichkeit bis ~61px hoch, nicht nur
    // 30px. Bei y0=48 ueberlappte die erste Schildzeile sichtbar mit der unteren Kante des
    // Bugs (Sicht-QA 01.10., Crop-Screenshot). y0=66 laesst durchgehend ~5px Luft.
    const x0=10,bw=96,bh=30, y0=(SEITEN_RAND_L>x0)?Math.min(H*0.45,Math.max(66,SEITEN_UNTEN_L+4)):66; // SEITENRAND (05.12.): unter den linken Kartenstapel
    ctx.fillStyle="rgba(20,10,6,.75)"; ctx.fillRect(x0,y0,bw,bh);
    ctx.strokeStyle="rgba(242,193,78,.6)"; ctx.lineWidth=1; ctx.strokeRect(x0,y0,bw,bh);
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(242,193,78,.8)";
    ctx.fillText("HEUTE AUF DER TAFEL",x0+bw/2,y0+9);
    ctx.font="800 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff6df";
    ctx.fillText(wettessenMenuWahl.n,x0+bw/2,y0+21);
  }
  function bodenWettessen(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }

    // GRUNDFLAECHE: warmes Bankett-Kerzenlicht statt bodenBuehne()s kaltem Wettkampf-Podest.
    // KULISSE (03.11., s. kulisseZeichnen): gibt es einen illustrierten Jahrmarkt fuer dieses
    // Spiel, steht die Tafel vor ihm statt vor dem Verlauf — alles darueber (Schild, Wimpel,
    // Tafel, Uhr, Band) bleibt unveraendert.
    if(!kulisseZeichnen()){
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#2a1a12");g.addColorStop(1,"#120b08");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }

    // NEON-SCHILD "WETTESSEN" ENTFERNT (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6, Bild
    // 11, "wettessen zwei uhren zwei staende"): stand bei y:4-30, exakt unter dem HTML-
    // Score-Bug (.bbug, top:8px), der Stand+Uhr fuer JEDE Disziplin ohnehin schon zeigt --
    // und die Disziplin selbst steht bereits dauerhaft in der Fbar oben (#arenaDisc), auch
    // wenn dieses Schild verschwindet. Die 10:00-Uhr (S3) und das Kopf-an-Kopf-Band (S3)
    // haben eigene Zonen im Bild: die Uhr im Bug, das Band als Bauchbinde unten
    // (Uebersichts-Paket 03.11., PR 1, s. zeichneWettessenBand()/zeichneWettessenCountdown()).
    //
    // W-F2 BRINGT EIN NEUES, EIGENES SCHILD ZURUECK -- AN EINER ANDEREN STELLE. Nicht bei
    // y:4-30 (der Grund fuer die Entfernung oben gilt unveraendert), sondern links aussen,
    // unterhalb der Wimpelkette (die bis y 42 reicht) und links vom Kopf-an-Kopf-Band
    // (zeichneWettessenBand(): Band beginnt erst bei x=W*0.14 ≈ 174px bei W=1240) -- eine
    // Flaeche, die bislang kein anderes Wettessen-Element belegt.
    zeichneWettessenMenuSchild();

    // WIMPELKETTE, dieselbe Idee wie platter.tsx' Banner-Band.
    ctx.fillStyle="rgba(230,210,180,.35)";
    for(let i=0;i<18;i++){
      const wx=(i+0.5)*W/18;
      ctx.beginPath();ctx.moveTo(wx,32);ctx.lineTo(wx+7,42);ctx.lineTo(wx-7,42);ctx.closePath();ctx.fill();
    }

    // LANGE BANKETTAFEL, karierte Tischdecke, quer durchs Bild -- jetzt UNTER der einzigen
    // Sitzreihe (WETTESSEN_REIHE_Y in wettessenSitzplaetze(), s. dort), statt zwischen zwei
    // einander gegenuebersitzenden Reihen wie vorher.
    const tafelY0=H*0.665, tafelY1=H*0.755, felder=28;
    ctx.fillStyle="#5a2416";ctx.fillRect(0,tafelY0,W,tafelY1-tafelY0);
    ctx.fillStyle="rgba(242,237,226,.14)";
    for(let i=0;i<felder;i+=2)ctx.fillRect(i*W/felder,tafelY0,W/felder,tafelY1-tafelY0);
    ctx.strokeStyle="rgba(0,0,0,.35)";ctx.lineWidth=1.5;ctx.strokeRect(0,tafelY0,W,tafelY1-tafelY0);

    // KETCHUP-/SENF-FLASCHEN entlang der Tafel (platter.tsx' Buffet-Requisiten) — rein
    // dekorativ, ohne Bezug zu einem einzelnen Teilnehmer.
    for(let i=0;i<6;i++){
      const bx=W*0.10+i*(W*0.80)/5;
      ctx.fillStyle=i%2?"#f2c14e":"#e6432e";
      ctx.fillRect(bx-2.5,tafelY0-14,5,14);
      ctx.fillRect(bx-1.5,tafelY0-19,3,6);
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): Mauer-Zeile der Enthuellung aus stepBuehne() (Auftritt-Zweig), Aufruf dort
  // als `if(r.mauerNeu)wettessenMauerMelden(u);` an derselben Stelle, vor wettBuendel.push. Kein rr().
  function wettessenMauerMelden(u){
    // GILT FUER WETTESSEN, die letzte verbleibende Auftritt-Buehne ohne eigenen Zweig
    // oben.
    //
    // PR 3 (Uebersichts-Paket 03.11., "Callout-Dosis"): KEIN Einzel-Banner je Esser mehr.
    // buehneAuftrittBig() feuerte hier je Esser und ohne Drossel ("Fuehrender pausiert" bei
    // 60 % Erfolgschance in vier von zehn Minuten, dazu jeder Fuehrungswechsel innerhalb des
    // Ticks). Jetzt sammelt die Gruppen-Schleife ALLE Esser der Minute in wettBuendel, und
    // wettessenMinuteBewerten() (s. stepWettessen()) bewertet die Minute danach als Ganzes:
    // Minutenbilanz (W-B5), hoechstens ein Banner (Fuehrungswechsel ueber die ganze Minute
    // oder Bestmarke), gedrosselt und verzoegert. buehneAuftrittBig() bleibt fuer Showcase/
    // Eiskunstlauf unveraendert.
    // MAUER-ZEILE (Wettessen K1, Konzept K4): `r.mauerNeu` steht nur mit
    // BUEHNE_FLAGS.wettessenMauer>=1 auf dem Rundeneintrag (s. wettessenMauerRunden()) -- die
    // erste Minute, die dieser Esser hinter seiner Mauer beginnt. Reine Ablesung, kein rr().
    // PR 2: die ERSTE Mauer jeder Seite ist ein Banner (kind "mauer", Titel MAUER) --
    // hoechstens zwei je Spiel; jede weitere bleibt Tickerzeile. PR 3: auch dieses Banner
    // laeuft durch die Drossel (sonst kollidierte es mit einem Fuehrungswechsel derselben
    // Minute). KEIN Spoiler: `fuell>K` wurde mit den schon GEZEIGTEN Minuten erreicht.
      const ersteDerSeite=!wettessenMauerBannerSeite[u.side];
      wettessenMauerBannerSeite[u.side]=true;
      const big=ersteDerSeite&&buehneBahnGrossDrosseln(true,false);
      feed(u.side,"Mauer! "+u.n+" ist voll (Minute "+(u.aktuell+1)+") — ab jetzt isst nur noch der Wille"
        +(u.haltung&&u.haltung!=="gleichmaessig"?" ("+(u.haltung==="sprint"?"Sprint":"Schlussspurt")+")":"")+".",
        big,undefined,big?"mauer":undefined);
  }

  // ===================================================================================
  // SONDEN WETTESSEN (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenWettessen()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenWettessen(){ return {
    // W-F2-SONDE (Fable-Ideen Buehne-Auftritt Paket 3, 01.10., Klasse A): liest das fuer
    // das AKTUELL GEBAUTE Spiel gezogene Gericht (bauBuehne(), s. dort) -- reine Ablesung
    // des Modulvariable, kein rr(), kein Gameplay.
    wettessenMenuProbe:()=>wettessenMenuWahl,
    // W-F2-SONDE FUER EINE BELIEBIGE SAAT: reine Formel-Ablesung (exakt dieselbe
    // cypherHash(seed,733)-Zeile wie in bauBuehne(), s. dort), OHNE bauBuehne() selbst
    // aufzurufen -- ein echter bauBuehne()-Aufruf wuerde TEILNEHMER/buehneQueue/etc.
    // ueberschreiben und damit ein gerade laufendes Spiel im Demo-UI zerstoeren. Reine
    // Diagnose, kein rr(), kein Gameplay. Dient dem Nachweis, dass das Menue tatsaechlich
    // mit der Saat variiert (die Demo-UI startet ohne geladenen Spielstand immer mit der
    // FESTEN Saat 1337, s. normalisiereSaat()/gebuchteSaatFuerAktuelleDisziplin() -- ein
    // echtes Spiel auf dem Server zieht dagegen seine eigene Spieltags-Saat).
    wettessenMenuProbeFuerSaat:(saat)=>WETTESSEN_MENU[cypherHash(normalisiereSaat(saat),733)%WETTESSEN_MENU.length],
  }; }


