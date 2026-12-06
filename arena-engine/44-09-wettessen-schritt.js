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
    const einheit=wettessenMenuWahl.n, kurz=(u)=>u.n.split(" ")[0]||u.n;
    const wu=(p)=>wettessenWuerstchenText(wettessenWuerstchen(p));
    const sortiert=buendel.slice().sort((a,b)=>(b.u.summe||0)-(a.u.summe||0));
    const fuehrer=sortiert[0].u, zweiter=sortiert[1]?sortiert[1].u:null;
    // W-B5 MINUTENBILANZ (unveraendert): eine Routine-Zeile fuer die ganze Minute.
    const fWu=wettessenWuerstchen(fuehrer.summe), tempo=wettessenTempo(fuehrer,fuehrer.aktuell);
    let text="Minute "+minTxt+": "+kurz(fuehrer)+" führt mit "+wettessenWuerstchenText(fWu)+" "+wettessenMenuWahl.einheit;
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
      feed(fuehrer.side,fuehrer.n+" zieht an "+fuehrerVorher.n+" vorbei — "+wu(fuehrer.summe)+" zu "
        +wu(fuehrerVorher.summe)+" "+einheit+" (Minute "+minTxt+").",big,undefined,big?"fuehrungswechsel":undefined,big?verz:undefined);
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

