  // <hash-aus> TDM-REGIE (TDM-Benchmark P5, 13.12.): reine Anzeige (Kamera, kleines Fenster, Lesesonde); kein rr(), kein Feld an Kaempfer- oder Einheitenobjekten; zaehlt nicht zum Motor-Hash.
  // ==================== TDM-REGIE: ANBINDUNG DER KERN-REGIE (61-10) AN DAS ABGESPIELTE GEFECHT ====================
  // Die Kern-Regie (61-10, reine Funktion) bekommt hier ihren Ereignisstrom: das fertig gerechnete Gefecht (`tdmGefecht()`, die Takte sind vorab bekannt) liefert je Ereignis
  // Zeit, Ort, Wichtigkeit und Etiketten (P1: `tdmEreignisInfo`). Die Kamera selbst haengt in `kernBuehneBereit()` (61-00): sie bekommt die Totale (`kr`) und gibt entweder
  // dieselbe Totale zurueck (weit, Stempel "alt", kein Replay) oder eine abgeleitete Kamera mit Zoom (mittel x2, nah x3) und neuem Mittelpunkt. Alles wird beim ZEICHNEN
  // gerechnet; die Simulation liest nichts davon, im Node-Motor (kein draw()) laeuft es nie. Stempel: `arenaKernAktiv()` (seasonState.arenaKern); mit "alt" bleibt die feste Totale.
  //
  // UHR: Zuschauersekunden = Simulationszeit x zeitFaktor() (die Dehnung der Serie), damit "2 s je Einstellung" und "1,0 s Ansage" bei Tempo 1 echte Sekunden sind.
  // ORTE: Bodenmeter (gx, gy) der Kachelkarte (28 x 18); die Simulation rechnet in Leinwandpunkten (1240 x 470): gx = x * breite / W, gy = y * tiefe / H.

  const TDM_REGIE_VERLETZT_SEK=3.6;   // so lange wie die Meldung (3,4 s Wanduhr bei Tempo 1)
  const TDM_REGIE_HALT_SEK=1.5;   // T5: so lange haelt die Kamera nach Ausschaltung und Schwachstellen-Treffer auf Akteur und Ziel (Regel 11 in 61-10)
  // Wann ein Ereignis im Abspielen faellt (Anteil des Taktes): dieselbe Formel wie tdmReplaySchritt() in 82-02 (dort steht sie inline; ein Test haelt beide gleich).
  function tdmRegieZeitpunkt(e,mitOrt,resp){
    // Format "respawn" (P7): dieselbe Formel wie tdmRespZeitpunkt() in 82-02 (`resp` ist die Regel des Gefechts).
    if(resp){
      switch(e.typ){
        case "rueckkehr": case "schlussphase": case "verlaengerung": case "sammeln": case "sturm": return 0.02;
        case "schutz-ende": return resp.schutz;
        case "ko": return 0.98;
        case "verletzung": return e.art==="angeschlagen"?0.05:e.art==="falle"?0.65:e.art==="unfall"?0.6:e.art==="treffer"?0.95:0.99;   // wie tdmRespZeitpunkt() in 82-02
        case "rempler": return 0.5;
        case "anweisung": return 0.06+0.8*(((e.wer??0)*0.6180339887)%1);   // wie tdmRespZeitpunkt() in 82-02
        case "taumeln": return (mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1))+0.03;   // K4: wie tdmRespZeitpunkt() in 82-02
        case "zielwechsel": return 0.3;
        case "rueckzug": case "ausweichen": return 0.35;
        // P9: dieselbe Formel wie tdmRespZeitpunkt() in 82-02
        case "wand": return mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1);
        case "wand-bricht": return (mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1))+0.02;
        case "falle-warn": return 0.05;
        case "falle-aus": return 0.6;
        case "falle-an": return 0.55;
        case "falle": return 0.6;
        case "foul-gelb": case "foul-zeit": case "foul-rot": return 0.93;   // P10: dieselbe Formel wie tdmRespZeitpunkt() in 82-02
        case "foul-frei": return 0.93;
        case "dreck": return e.art==="falle"?0.5:(mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1));
        // P8b: dieselbe Formel wie tdmRespZeitpunkt() in 82-02 (Heilen wie ein Schlag des Heilers, Abfangen kurz vor dem abgefangenen Schlag)
        case "heilen": return mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1):0.12+0.66*(((e.wer??0)*0.6180339887)%1);
        case "abfang": return (mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.von??0)*0.6180339887)%1):0.12+0.66*(((e.von??0)*0.6180339887)%1))-0.02;
        default: break;
      }
    }
    const istSchlag=e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben";
    const f=(((e.wer==null?0:e.wer)*0.6180339887)%1);
    return istSchlag?(mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*f:0.12+0.66*f):0.9;
  }
  // Ortsname fuer die Ansage (aus dem Bild des Betrachters: Heimtor links oben, Gasttor rechts unten, die hintere Kante rechts, die vordere links).
  function tdmRegieOrtName(gx,gy){
    const b=KERN_BUEHNEN.tdm, u=gx/b.breite, v=gy/b.tiefe;
    if(u<0.14)return "vor dem Heimtor";
    if(u>0.86)return "vor dem Gasttor";
    if(v<0.30)return "rechte Flanke";
    if(v>0.70)return "linke Flanke";
    return "Mitte";
  }
  // Satz zum Ereignis: `text` (Hauptsatz) und `grund` (Nebensatz nach "weil"), aus Typ und Etiketten des Ereignisstroms (P1), mit den Namen der Kaempfer.
  function tdmRegieTexte(e,info,namen,teams){
    const w=e.wer!=null&&namen[e.wer]?namen[e.wer]:null, z=e.ziel!=null&&namen[e.ziel]?namen[e.ziel]:null, et=info.etiketten||[];
    switch(e.typ){
      case "ko":
        if(!w)return {text:z+" fällt",grund:z+" fällt"};
        if(et.indexOf("letzter-gegner")>=0)return {text:w+" schaltet "+z+" aus: der letzte Gegner fällt",grund:w+" "+z+" ausschaltet und damit der letzte Gegner fällt"};
        if(et.indexOf("comeback")>=0)return {text:w+" schaltet "+z+" aus und dreht die Führung",grund:w+" "+z+" ausschaltet und damit die Führung dreht"};
        return {text:w+" schaltet "+z+" aus",grund:w+" "+z+" ausschaltet"};
      case "verletzung": { const s=verletzungsSatz(z,w,e.art,e.name,e.raus); return {text:s,grund:z+" sich verletzt"}; }
      case "atem": return {text:w+" bleibt mit letzter Kraft stehen",grund:w+" mit letzter Kraft stehen bleibt"};
      case "schwachstelle": return {text:w+" trifft die Schwachstelle von "+z,grund:w+" die Schwachstelle von "+z+" trifft"};
      case "treffer": return {text:w+" trifft "+z,grund:w+" "+z+" trifft"};
      case "daneben": return {text:w+" schlägt daneben",grund:w+" danebenschlägt"};
      case "anlauf": return {text:w+" läuft an",grund:w+" anläuft"};
      case "taumeln": return {text:z+" taumelt unter dem Schlag von "+w,grund:z+" unter dem Schlag von "+w+" taumelt"};
      case "rempler": return {text:w+" rempelt "+z+" an",grund:w+" "+z+" anrempelt"};
      case "rueckzug": return e.weg?{text:w+" zieht sich vor "+z+" zurück und holt Luft",grund:w+" sich vor "+z+" zurückzieht"}:{text:w+" zieht sich zu "+z+" zurück",grund:w+" sich zu "+z+" zurückzieht"};
      case "puste": return e.art==="leer"?{text:w+" ist außer Atem",grund:w+" außer Atem ist"}:{text:w+" ist wieder bei Atem",grund:w+" wieder bei Atem ist"};
      case "ausweichen": return {text:w+" weicht "+z+" aus",grund:w+" "+z+" ausweicht"};
      case "wand": return {text:w+" haut auf die Pappwand",grund:w+" auf die Pappwand haut"};
      case "wand-bricht": return {text:w+" bricht die Pappwand: ein Durchgang entsteht",grund:w+" die Pappwand bricht und ein Durchgang entsteht"};
      case "falle-warn": return {text:"Die Stachelfalle in der Mitte gleich aus",grund:"die Stachelfalle gleich auslöst"};
      case "falle-an": return {text:"Die Stachelfalle löst aus",grund:"die Stachelfalle auslöst"};
      case "falle-aus": return {text:w+" springt über die Stacheln",grund:w+" über die Stacheln springt"};
      case "falle": { const v=e.von!=null&&namen[e.von]?namen[e.von]:null; return v?{text:z+" wird von "+v+" in die Stachelfalle gestoßen",grund:z+" von "+v+" in die Stachelfalle gestoßen wird"}:{text:z+" läuft in die Stachelfalle",grund:z+" in die Stachelfalle läuft"}; }
      case "foul-gelb": case "foul-zeit": case "foul-rot": { const ph=e.art==="camp"?"Spawn-Camping gegen "+z:e.art==="heiler"?"Heiler "+z+" von hinten":e.art==="falle"?z+" in die Falle gestoßen":"Foul an "+z, sn=e.schiri!=null&&TDM_SCH_POOL[e.schiri]?TDM_SCH_POOL[e.schiri].name:"Der Schiri", wort=e.typ==="foul-rot"?"stellt "+w+" vom Platz":e.typ==="foul-zeit"?"schickt "+w+" in die Zeitstrafe":"verwarnt "+w; return {text:sn+" "+wort+" ("+ph+")",grund:sn+" "+wort.replace("stellt "+w+" vom Platz",""+w+" vom Platz stellt").replace("schickt "+w+" in die Zeitstrafe",w+" in die Zeitstrafe schickt").replace("verwarnt "+w,w+" verwarnt")+" und "+ph+" geahndet wird"}; }
      case "foul-frei": { const sn=e.schiri!=null&&TDM_SCH_POOL[e.schiri]?TDM_SCH_POOL[e.schiri].name:"Der Schiri"; if(e.ermahnt)return {text:sn+" ermahnt "+w+", keine Karte",grund:sn+" "+w+" nur ermahnt"}; return {text:sn+" hat nichts gesehen: "+w+" kommt davon",grund:sn+" nichts gesehen hat und "+w+" davonkommt"}; }
      case "dreck": return e.art==="camp"?{text:w+" lauert am Tor und schlägt "+z+" trotz Rückkehrschutz",grund:w+" am Tor lauert und "+z+" trotz Rückkehrschutz schlägt"}
        :e.art==="heiler"?{text:w+" greift den Heiler "+z+" von hinten an",grund:w+" den Heiler "+z+" von hinten angreift"}
        :{text:w+" stößt "+z+" in die Stachelfalle",grund:w+" "+z+" in die Stachelfalle stößt"};
      case "zielwechsel": return {text:w+" wechselt das Ziel: jetzt "+z,grund:w+" das Ziel wechselt und jetzt "+z+" jagt"};
      case "heilen": return et.indexOf("rettung")>=0?{text:w+" rettet "+z+" mit einer Heilung",grund:w+" "+z+" mit einer Heilung rettet"}:{text:w+" heilt "+z,grund:w+" "+z+" heilt"};
      case "abfang": { const v=e.von!=null&&namen[e.von]?namen[e.von]:null; return {text:w+" fängt den Schlag"+(v?" von "+v:"")+" für "+z+" ab",grund:w+" den Schlag"+(v?" von "+v:"")+" für "+z+" abfängt"}; }
      case "sammeln": return {text:w+" wartet auf die Mitspieler",grund:w+" auf die Mitspieler wartet"};
      case "sturm": { const s=teams&&teams[e.side]?teams[e.side]:(e.side===0?"Heim":"Gast"); return {text:s+" geht gemeinsam rein",grund:s+" gemeinsam reingeht"}; }
      case "rueckkehr": return {text:w+" kehrt zurück ins Spiel",grund:w+" zurück ins Spiel kehrt"};
      case "schutz-ende": return {text:w+" hat den Schutz verloren",grund:w+" den Schutz verloren hat"};
      case "schlussphase": return {text:"Letzte 30 Sekunden: keine Rückkehr mehr",grund:"die letzten 30 Sekunden begonnen haben"};
      case "verlaengerung": return {text:"Gleichstand: der nächste Treffer entscheidet",grund:"Gleichstand herrscht und der nächste Treffer entscheidet"};
      case "seite-raus": { const s=teams&&teams[e.side]?teams[e.side]:(e.side===0?"Heim":"Gast"); return {text:s+" hat keinen Kämpfer mehr",grund:s+" keinen Kämpfer mehr hat"}; }
      default: return {text:e.typ,grund:e.typ};
    }
  }
  const TDM_REGIE_FREUND_WICHTIG=6;   // Freundes-Hilfe: ueber der Schnitt-Schwelle der Regie (4), unter der Ausschaltung (8)
  // Der Ereignisstrom EINES Gefechts fuer die Regie. `g` ist das Einzelgefecht (Ergebnis von tdmGefechtEinzel); `tStart` Beginn in Simulationszeit, `zf` Dehnung (Uhr = Zeit x zf),
  // `teams` optionale Teamnamen. Gibt je Ereignis zurueck: {id, zeit, ort:{gx,gy,figuren}, wichtigkeit, etiketten, text, grund, ortName, meta:{typ, zielSeite}}; leer bei Stempel "alt".
  function tdmRegieEreignisseAus(g,tStart,zf,teams){
    const gf=g.gefecht, takte=gf.takte, resp=gf.regel||null, D=(resp&&resp.taktSek)||TDM_GEFECHT.taktSek, A=TDM_REPLAY_ANMARSCH, b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    const mitOrt=!!(gf.start&&gf.start.k&&gf.start.k[0]&&gf.start.k[0].x!=null);
    const namen=g.kaempfer.map(k=>k.n), seiten=g.kaempfer.map(k=>k.side);
    const aus=[];
    takte.forEach((tk,ti)=>{
      let letzterKo=null;
      tk.ereignisse.forEach((e,ei)=>{
        const info=tdmEreignisInfo(e); if(!info)return;
        const figuren=(e.typ==="seite-raus")?null:(e.typ==="sturm"&&e.alle)?e.alle.slice():[e.wer,e.ziel].filter(i=>i!=null);
        let ort=null;
        const pos=(i)=>tk.k&&tk.k[i]&&tk.k[i].x!=null?{gx:tk.k[i].x*mx,gy:tk.k[i].y*my}:null;
        const ps=(figuren||[]).map(pos).filter(Boolean);
        if(e.x!=null&&e.y!=null&&(e.typ==="wand"||e.typ==="wand-bricht"||e.typ==="falle"||e.typ==="falle-an"||e.typ==="falle-warn"))ps.push({gx:e.x*mx,gy:e.y*my});
        if(e.sx!=null&&e.sy!=null&&(e.typ==="foul-gelb"||e.typ==="foul-zeit"||e.typ==="foul-rot"||e.typ==="foul-frei"))ps.push({gx:e.sx*mx,gy:e.sy*my});   // P10: der Schiri neben der Szene gehoert ins Bild   // P9: Wand bzw. Platte gehoeren ins Bild
        if(ps.length)ort={gx:ps.reduce((s,p)=>s+p.gx,0)/ps.length,gy:ps.reduce((s,p)=>s+p.gy,0)/ps.length,figuren:figuren.slice()};
        // T5: Abstand zwischen Akteur und Ziel (Bodenmeter, Stand zu Taktbeginn): die Regie nimmt die Naehe zurueck, bis beide ins Bild passen (Regel 12 in 61-10).
        if(ort&&figuren&&figuren.length===2){ const a=pos(figuren[0]), z=pos(figuren[1]); if(a&&z)ort.spanne=Math.hypot(a.gx-z.gx,a.gy-z.gy); }
        else if(e.typ==="seite-raus"&&letzterKo)ort=Object.assign({},letzterKo.ort);
        else ort={gx:b.breite/2,gy:b.tiefe/2,figuren:figuren&&figuren.length?figuren.slice():null};
        const tx=tdmRegieTexte(e,info,namen,teams);
        const zeit=(tStart+A+ti*D+tdmRegieZeitpunkt(e,mitOrt,resp)*D)*zf;
        const eintrag={id:(ti+1)+":"+ei,zeit,ort,wichtigkeit:info.wichtigkeit,etiketten:info.etiketten.slice(),text:tx.text,grund:tx.grund,ortName:tdmRegieOrtName(ort.gx,ort.gy),
          meta:{typ:e.typ,zielSeite:e.typ==="ko"?seiten[e.ziel]:null,rueckSeite:e.typ==="rueckkehr"?seiten[e.wer]:null}};
        // T5 (20.12.): Ausschaltung und Schwachstellen-Treffer: die Kamera haelt 1,5 s auf Akteur und Ziel (Nahaufnahme, soweit beide ins Bild passen), danach zurueck.
        if(e.typ==="ko"||e.typ==="schwachstelle"){ eintrag.haltSek=TDM_REGIE_HALT_SEK; eintrag.naheMin="nah"; }
        if(e.typ==="verletzung"){ eintrag.haltSek=TDM_REGIE_VERLETZT_SEK*Math.max(1,zf); eintrag.naheMin="nah"; }   // Verletzung: Kamera haelt auf Opfer (und Verursacher)
        // Sozial-Baustein (23.12., nur Anzeige): hilft oder schuetzt einer seinen Freund aus der Naehe, geht die Kamera nah heran wie bei einer Ausschaltung (eine Ausschaltung bleibt wichtiger). Ohne Beziehungen nichts.
        if((e.typ==="heilen"||e.typ==="abfang")&&e.wer!=null&&e.ziel!=null&&ort.spanne!=null&&ort.spanne<=2.5&&tdmBezPaar(namen[e.wer],namen[e.ziel])>0){
          eintrag.wichtigkeit=Math.max(eintrag.wichtigkeit,TDM_REGIE_FREUND_WICHTIG); eintrag.haltSek=TDM_REGIE_HALT_SEK; eintrag.naheMin="nah"; }
        aus.push(eintrag);
        if(e.typ==="ko")letzterKo=eintrag;
      });
    });
    aus.sort((p,q)=>p.zeit-q.zeit);
    return aus;
  }
  // Knappes Ende: kein Schnitt vor der Entscheidung. Nach allen K.o. bis `bis` stehen je Seite noch s0 und s1 Kaempfer; knapp, wenn beide noch stehen, hoechstens drei und hoechstens einer Unterschied.
  function tdmRegieKnapp(ereignisse,start,bis){
    const s=start.slice();
    let verl=false;
    for(const x of ereignisse){
      if(!x.meta||x.zeit>bis)continue;
      if(x.meta.typ==="ko"&&x.meta.zielSeite!=null)s[x.meta.zielSeite]--;
      else if(x.meta.typ==="rueckkehr"&&x.meta.rueckSeite!=null)s[x.meta.rueckSeite]++;
      else if(x.meta.typ==="verlaengerung")verl=true;
    }
    if(verl)return true;   // Verlaengerung: der naechste Treffer entscheidet, kein Schnitt davor
    return s[0]>=1&&s[1]>=1&&Math.max(s[0],s[1])<=3&&Math.abs(s[0]-s[1])<=1;
  }

  // ---- Kamera: Zustand, Anbindung an die Totale aus 61-00 -----------------------------------------------------------------------
  const REGIE_FAHRT_RATE=4.5;        // Fahrten: je Sekunde dieser Anteil des Restwegs (weich, stufenlos)
  let regieZ=null, regieR=null, regieIdx=-1, regieEv=[], regieKam=null, regieUhr=0, regieUhrLetzte=null, regieFrei=null, regieFreiSprung=false, regieEnde=null;
  let regieKamAus=false;             // QA-Schalter (window.__arena.regieKamera(false)): feste Totale
  let regieKrAbgeleitet=null, regieKrFenster=null, regieFensterRect=null, regieVerdrahtet=false, regieAnfang=[0,0];
  // T4 (20.12.): wer gehoert zur Aktion, die die Regie gerade zeigt (Akteur und Ziel des Ereignisses) bzw. wem die freie Kamera folgt? Nur Anzeige, liest regieZ/regieEv/regieFrei.
  function tdmRegieAktionFiguren(){
    const m=new Set();
    if(regieFrei&&regieFrei.figur!=null)m.add(regieFrei.figur);
    const id=regieZ&&regieZ.aktuell?regieZ.aktuell.ereignisId:null;
    if(id!=null){ const ev=regieEv.find(x=>x.id===id); if(ev&&ev.ort&&ev.ort.figuren)for(const i of ev.ort.figuren)m.add(i); }
    return m;
  }
  function tdmRegieAktiv(){ return !regieKamAus&&disc==="tdm"&&tdmReplayAktiv()&&arenaKernAktiv(); }

  // Kamera mit Zoom und neuem Mittelpunkt aus der Totale ableiten. Ein dauerhaftes Objekt je Zweck (Hauptbild, kleines Fenster); der Boden wird nur neu gemalt, wenn sich der Ausschnitt aendert.
  function kernRegieKrBauen(basis,zoom,gx,gy,px,py,alt){
    const buehne=KERN_BUEHNEN[basis.disc]||KERN_BUEHNEN.tdm;
    let o=alt;
    if(!o||o.basisVon!==basis){ o=kernKameraBauen(basis.ans,buehne,basis.variante,basis.gemalt); o.gemalt=basis.gemalt; o.basisVon=basis; o.karte=basis.karte; o.bodenSchluessel=null; o.boden=null; o.kamSchluessel=""; }
    const a=basis.ans, T=basis.T*zoom;
    const ex=Math.round((px-T*(a.a*gx+a.c*gy))*2)/2, ey=Math.round((py-T*(a.b*gx+a.d*gy))*2)/2;   // auf halbe Bildpunkte gerastert: ein ruhiger Ausschnitt malt den Boden nicht neu
    const s=T.toFixed(2)+"|"+ex+"|"+ey;
    if(o.kamSchluessel!==s){ o.kamSchluessel=s; o.boden=null; o.bodenSchluessel=null; }
    o.ans=a; o.disc=basis.disc; o.T=T; o.ex=ex; o.ey=ey; o.mx=basis.mx; o.my=basis.my;
    o.m=[T*a.a*o.mx,T*a.b*o.mx,T*a.c*o.my,T*a.d*o.my,ex,ey];
    o.koerperHoch=basis.koerperHoch; o.fig=basis.fig*zoom; o.mass=basis.mass*zoom; o.ringRx=basis.ringRx*zoom; o.ringRy=basis.ringRy*zoom;
    o.zoom=zoom;
    return o;
  }
  // Bodenpunkt eines Regie-Ziels: bei Figuren der LEBENDE Ort (die Kamera folgt), sonst der feste Ort des Ereignisses.
  function tdmRegieZielBoden(ziel,live){
    if(!ziel)return null;
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    if(live&&ziel.figuren&&ziel.figuren.length){
      let sx=0,sy=0,n=0;
      for(const i of ziel.figuren){ const u=U[i]; if(u){ sx+=u.x*mx; sy+=u.y*my; n++; } }
      if(n)return {gx:sx/n,gy:sy/n};
    }
    return {gx:ziel.gx,gy:ziel.gy};
  }
  function tdmRegieSicht(basis){
    // Bodenmeter, innerhalb derer ein Ziel im selben Bild liegt: aus der Bildbreite und -hoehe der Naehe (Iso: eine Bodenstrecke d bewegt das Bild um hoechstens 0,707 T d waagerecht, 0,354 T d senkrecht).
    const f=(zoom)=>Math.min(0.5*W*0.99/(basis.T*zoom*0.7071),0.5*H*0.99/(basis.T*zoom*0.3536))*0.85;
    return {mittel:f(REGIE_NAEHEN.mittel.zoom),nah:f(REGIE_NAEHEN.nah.zoom)};
  }
  // Freier Modus: Figur (folgt) oder Bodenpunkt (springt hin); gibt die Eingabe fuer regieSchritt oder null.
  function tdmRegieFreiAufloesen(){
    const f=regieFrei; if(!f)return null;
    if(f.figur!=null){
      const u=U[f.figur]; if(!u){ regieFrei=null; return null; }
      const b=KERN_BUEHNEN.tdm;
      return {gx:u.x*b.breite/W,gy:u.y*b.tiefe/H,figuren:[f.figur],naehe:"mittel",text:"Freie Kamera: folgt "+u.n,grund:"du der Kamera auf "+u.n+" folgst"};
    }
    return {gx:f.gx,gy:f.gy,figuren:null,naehe:"mittel",text:"Freie Kamera: "+tdmRegieOrtName(f.gx,f.gy),grund:"du die Kamera hierhin gelegt hast"};
  }

  // Aufruf aus kernBuehneBereit() (61-00) in jedem Bild: Regie-Schritt rechnen und die Kamera liefern. `basis` ist die Totale.
  function kernRegieKameraFuer(basis){
    if(!basis||!tdmRegieAktiv()){ tdmDuellJetzt=null; regieZ=null; regieR=null; regieKam=null; regieUhrLetzte=null; return basis; }
    kernRegieVerdrahten();
    if(tdmEinlaufLauf){ tdmDuellJetzt=null; regieZ=null; regieR=null; regieKam=null; regieUhrLetzte=null; return tdmEinlaufKamera(basis); }   // Einlauf (82-13): Tore, dann Totale
    const R=tdmReplay, zf=zeitFaktor(), uhr=t*zf, b=KERN_BUEHNEN.tdm;
    const dtU=regieUhrLetzte==null?0:Math.min(0.25,Math.max(0,uhr-regieUhrLetzte)); regieUhrLetzte=uhr; regieUhr=uhr;
    if(!regieZ||regieR!==R||regieIdx!==R.idx){
      regieR=R; regieIdx=R.idx; regieZ=regieNeu(uhr); regieKam=null;
      const teams=[VEREIN[0]&&VEREIN[0].name,VEREIN[1]&&VEREIN[1].name];
      regieEv=tdmRegieEreignisseAus(R.g,R.tStart||0,zf,teams);
      const n=[0,0]; for(const k of R.g.kaempfer)if(k.side<2)n[k.side]++; regieAnfang=n;
    }
    // Zwischenstand-Tafel und Spielende: Totale, nichts planen.
    if(R.tafel>0||done){ tdmDuellJetzt=null; regieZ=regieNeu(uhr); regieKam=null; return basis; }
    const sicht=tdmRegieSicht(basis);
    const lo=uhr-REGIE_REGELN.ruheSek-1, hi=uhr+REGIE_REGELN.horizontSek+1;
    const fenster=regieEv.filter(x=>x.zeit>=lo&&x.zeit<=hi);
    regieEnde={knapp:tdmRegieKnapp(regieEv,regieAnfang,uhr+2.5),voraus:tdmRegieKnapp(regieEv,regieAnfang,uhr+4.5)};
    if(!regieFrei){ const blick=tdmKommentarBlickKamera(basis,uhr,dtU); if(blick)return blick; }   // 82-14: der Kommentar redet ueber jemanden
    // 30.12.: im Respawn-Gefecht EIN Duell nach dem anderen (82-09); die freie Kamera und ?tdmregie=alt nehmen die Kern-Regie.
    if(!tdmDuellAlt&&R.respawn&&!regieFrei)return tdmDuellKamera(basis,uhr,dtU,regieEnde.knapp);
    tdmDuellJetzt=null;
    regieZ=regieSchritt(regieZ,{uhr,ereignisse:fenster,sicht,ende:regieEnde,frei:tdmRegieFreiAufloesen()});
    const k=regieZ.kamera, zoom=REGIE_NAEHEN[k.naehe].zoom;
    if(k.naehe==="weit"){ regieKam=null; return basis; }
    const tg=tdmRegieZielBoden(k.ziel,true); if(!tg)return basis;
    // Mittelpunkt innerhalb der Innenflaeche halten (dort stehen die Figuren), damit das Bild nie ueber den Rand hinaus ins Leere zielt.
    const ni=b.innen||0, gx0=Math.max(ni,Math.min(b.breite-ni,tg.gx)), gy0=Math.max(ni,Math.min(b.tiefe-ni,tg.gy));
    const seit=regieZ.aktuell.seit, schnitt=!regieFrei&&regieZ.aktuell.art==="schnitt";
    if(!regieKam||regieKam.naehe!==k.naehe||regieFreiSprung||(schnitt&&regieKam.seit!==seit)){ regieKam={naehe:k.naehe,gx:gx0,gy:gy0,seit}; regieFreiSprung=false; }
    else{ const a=1-Math.exp(-dtU*REGIE_FAHRT_RATE); regieKam.gx+=(gx0-regieKam.gx)*a; regieKam.gy+=(gy0-regieKam.gy)*a; }
    regieKrAbgeleitet=kernRegieKrBauen(basis,zoom,regieKam.gx,regieKam.gy,W/2,H*(zoom>=3?0.66:0.6),regieKrAbgeleitet);
    return regieKrAbgeleitet;
  }

  // Das kleine Fenster (Bild im Bild): Boden und Figuren um das zweitwichtigste Geschehen, in den Rahmen, den das HUD angibt. Nach allem anderen gezeichnet (Aufruf am Ende von draw()).
  function kernRegieOben(basisOderAbgeleitet){
    if(!regieZ||!regieFensterRect||tdmDuellJetzt||!tdmRegieAktiv()||regieR&&regieR.tafel>0||done)return;
    const basis=kernKameraSpeicher&&kernKameraSpeicher.kr; if(!basis)return;
    const r=regieFensterRect, x=Math.round(r.x*W), y=Math.round(r.y*H), bw=Math.round(r.b*W), bh=Math.round(r.h*H);
    if(!(bw>20&&bh>12))return;
    const f=regieZ.fensterAus, b=KERN_BUEHNEN.tdm;
    let gx=b.breite/2, gy=b.tiefe/2, zoom=Math.max(0.2,Math.min(1,bw/W*3.2));
    if(f&&f.ziel&&f.naehe!=="weit"){ gx=Math.max(b.innen,Math.min(b.breite-b.innen,f.ziel.gx)); gy=Math.max(b.innen,Math.min(b.tiefe-b.innen,f.ziel.gy)); zoom=1; }
    else if(f&&f.ziel){ gx=f.ziel.gx; gy=f.ziel.gy; zoom=1; }
    regieKrFenster=kernRegieKrBauen(basis,zoom,gx,gy,x+bw/2,y+bh*0.7,regieKrFenster);
    const kf=regieKrFenster;
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,bw,bh); ctx.clip();
    ctx.fillStyle="#06080c"; ctx.fillRect(x,y,bw,bh);
    kernBodenZeichnen(kf);
    for(const u of kernTiefeSortiert(kf,U)){
      const p=kernKoerper(kf,u.x,u.y);
      if(p[0]<x-40||p[0]>x+bw+40||p[1]<y-60||p[1]>y+bh+60)continue;
      const fuss=kernPunkt(kf,u.x,u.y);
      ctx.save();
      ctx.strokeStyle=kampfSeitenFarbe(u.side); ctx.lineWidth=Math.max(1,kf.ringRy*0.5); ctx.globalAlpha=u.down?0.35:0.95;
      ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1],kf.ringRx,kf.ringRy,0,0,6.283); ctx.stroke();
      ctx.restore();
      kernFigurZeichnen(kf,u,p[0],p[1]);
    }
    ctx.restore();
  }

  // ---- Freier Modus: Klick auf Figur, Esc ------------------------------------------------------------------------------------------
  function kernRegieVerdrahten(){
    if(regieVerdrahtet||typeof cv==="undefined"||!cv)return;
    regieVerdrahtet=true;
    cv.addEventListener("click",ev=>{
      if(!tdmRegieAktiv()||!kernAktuell)return;
      const rc=cv.getBoundingClientRect(); if(!rc.width||!rc.height)return;
      const mx=(ev.clientX-rc.left)*(W/rc.width), my=(ev.clientY-rc.top)*(H/rc.height), kr=kernAktuell;
      let best=null, bd=1e18;
      U.forEach((u,i)=>{ const p=kernKoerper(kr,u.x,u.y), rad=Math.max(16,24*kr.fig), dx=mx-p[0], dy=my-p[1], q=dx*dx+dy*dy; if(q<=rad*rad&&q<bd){ bd=q; best=i; } });
      if(best!=null){ regieFrei={figur:best}; regieFreiSprung=true; }
      else if(regieFrei){ regieFrei=null; }   // Klick ins Leere gibt die Kamera an die Regie zurueck
    });
    const taste=ev=>{
      if(instanzGestoppt||cv.isConnected===false){ document.removeEventListener("keydown",taste); return; }
      if(ev.key==="Escape"&&regieFrei){ regieFrei=null; ev.preventDefault(); ev.arenaVerbraucht=true; }   // verbraucht: die App-Huelle verlaesst die Arena dann nicht zugleich
    };
    document.addEventListener("keydown",taste);
  }

  // Karte fuer das HUD: der Boden in Iso-Kacheleinheiten (derselbe Faktor wie die Raute), Figuren, Bildausschnitt der Hauptkamera.
  function tdmRegieKarte(basis){
    const a=basis.ans, b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    const P=(gx,gy)=>[a.a*gx+a.c*gy,a.b*gx+a.d*gy];
    const umriss=[P(0,0),P(b.breite,0),P(b.breite,b.tiefe),P(0,b.tiefe)];
    const cam=(regieZ&&regieKam&&regieKrAbgeleitet&&regieZ.kamera.naehe!=="weit")?regieKrAbgeleitet:basis;
    const ausschnitt={x0:(0-cam.ex)/cam.T,y0:(0-cam.ey)/cam.T,x1:(W-cam.ex)/cam.T,y1:(H-cam.ey)/cam.T};
    const fokus=regieFrei&&regieFrei.figur!=null?regieFrei.figur:null;
    const punkte=U.map((u,i)=>{ const p=P(u.x*mx,u.y*my); return {n:u.n,seite:u.side,sx:p[0],sy:p[1],raus:!!u.down,fokus:i===fokus,i}; });
    const ziel=regieZ&&regieZ.kamera&&regieZ.kamera.ziel&&regieZ.kamera.naehe!=="weit"?tdmRegieZielBoden(regieZ.kamera.ziel,false):null;
    return {umriss,punkte,ausschnitt,breite:b.breite,tiefe:b.tiefe,marke:ziel?P(ziel.gx,ziel.gy):null};
  }
  function tdmRegieStand(){
    const basis=kernKameraSpeicher&&kernKameraSpeicher.kr;
    if(!regieZ||!regieZ.kamera||!regieZ.aktuell||!basis||!tdmRegieAktiv())return null;
    const z=regieZ, k=z.kamera, ak=z.aktuell, frei=!!regieFrei;
    const nm=(n)=>REGIE_NAEHEN[n].name;
    const fk=(x)=>x?{text:x.text||"",grund:x.grund||"",ortName:x.ortName||"",etiketten:(x.etiketten||[]).slice(),wichtigkeit:x.wichtigkeit||0,einstellung:nm(x.naehe||"mittel"),quelle:x.quelle||"geschehen"}:null;
    const tg=k.naehe!=="weit"?tdmRegieZielBoden(k.ziel,false):null;
    return {
      aktiv:true, ende:regieEnde?{knapp:!!regieEnde.knapp,voraus:!!regieEnde.voraus}:null, modus:frei?"frei":"regie", naehe:k.naehe, zoom:REGIE_NAEHEN[k.naehe].zoom, einstellung:nm(k.naehe),
      ortName:frei&&tg?tdmRegieOrtName(tg.gx,tg.gy):ak.ortName, text:frei?k.text:ak.text, grund:frei?k.grund:ak.grund,
      etiketten:frei?[]:ak.etiketten.slice(), wichtigkeit:frei?0:ak.wichtigkeit, art:ak.art, seit:ak.seit, uhr:regieUhr,
      regie:{einstellung:nm(ak.naehe),ortName:ak.ortName,text:ak.text,grund:ak.grund,etiketten:ak.etiketten.slice(),wichtigkeit:ak.wichtigkeit},
      ansage:z.ansage?{inSek:Math.max(0,z.geplant.cutZeit-regieUhr),text:z.ansage.text,naehe:z.ansage.naehe}:null,
      fenster:fk(z.fensterAus),
      duell:tdmDuellStand(), duellModus:ak.art==="duell",
      karte:tdmRegieKarte(basis),
      kartenText:KERN_BUEHNEN.tdm.breite+" × "+KERN_BUEHNEN.tdm.tiefe+" m · "+nm(k.naehe).toLowerCase()
    };
  }
  function tdmRegieFreiSetzen(arg){
    if(arg==null){ regieFrei=null; return null; }
    const b=KERN_BUEHNEN.tdm, basis=kernKameraSpeicher&&kernKameraSpeicher.kr;
    if(arg.figur!=null){ regieFrei=U[arg.figur]?{figur:arg.figur}:null; regieFreiSprung=true; return regieFrei; }
    let gx=arg.gx, gy=arg.gy;
    if(arg.sx!=null&&basis){ const a=basis.ans, det=a.a*a.d-a.c*a.b; gx=(arg.sx*a.d-arg.sy*a.c)/det; gy=(arg.sy*a.a-arg.sx*a.b)/det; }
    if(!Number.isFinite(gx)||!Number.isFinite(gy))return regieFrei;
    gx=Math.max(0,Math.min(b.breite,gx)); gy=Math.max(0,Math.min(b.tiefe,gy));
    // Ein Klick nahe einer Figur folgt der Figur, sonst springt die Kamera zum Punkt.
    let best=null, bd=1.8*1.8; const mx=b.breite/W, my=b.tiefe/H;
    U.forEach((u,i)=>{ const dx=u.x*mx-gx, dy=u.y*my-gy, q=dx*dx+dy*dy; if(q<bd){ bd=q; best=i; } });
    regieFrei=best!=null?{figur:best}:{gx,gy}; regieFreiSprung=true;
    return regieFrei;
  }
  function sondenTdmRegie(){ return {
    // TDM-REGIE (P5, 13.12.): die reine Kern-Regie, ihr Ereignisstrom, die Lesesonde fuers HUD und die Hebel (freier Modus, Rahmen des kleinen Fensters, QA-Schalter).
    regieNeu, regieSchritt,
    regieRegeln:()=>({regeln:REGIE_REGELN,naehen:REGIE_NAEHEN}),
    tdmRegieEreignisse:(g,tStart,zf,teams)=>tdmRegieEreignisseAus(g,tStart||0,zf||1,teams),
    tdmRegieKnapp,
    regieStand:()=>tdmRegieStand(),
    regieFrei:(arg)=>tdmRegieFreiSetzen(arg),
    regieFenster:(r)=>{ regieFensterRect=(r&&Number.isFinite(r.x)&&Number.isFinite(r.y)&&r.b>0&&r.h>0)?{x:r.x,y:r.y,b:r.b,h:r.h}:null; return regieFensterRect; },
    tdmKommentarBlick:(saetze)=>tdmKommentarBlick(saetze), tdmKommentarBlickLeeren, tdmBlickWahl, tdmEinlaufStand:()=>tdmEinlaufStand(), tdmGespraechStand:()=>tdmGespraechStand(),
    regieKamera:(an)=>{ const vorher=!regieKamAus; regieKamAus=an===false; return vorher; }
  }; }
  // </hash-aus>
