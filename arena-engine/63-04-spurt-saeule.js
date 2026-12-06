  // =====================================================================================
  // SPURT "DIE SAEULE MUSS LAUFEN" — Paket S-N1+S-N2 (docs/design/spurt-nachtkonzept-03-10.md,
  // Chris' Freigabe 04.10.). Klasse B, hinter dem QA-Schalter `spurtSaeule` (Standard aus).
  //
  // S-N1 JOKER-STATION (Rallycross-Joker, Konzept 3.1): jeder Laeufer laeuft GENAU EINMAL
  // statt einer Station eine Umlaufschleife von `jokerLaenge` (8 % der Strecke) — kein Stopp,
  // kein Wurf, kein Sturz, normales Tempo und normaler Puste-Verbrauch, aber ohne die
  // Atempause der Station ("zwei Waehrungen": Puste statt Standzeit). Primaerweg bleibt die
  // Station (TECHNIK/WENDIGKEIT/WUCHT je Typ), der Joker ist der knappe Nebenweg ueber das
  // Laufen. NUR DIE KI-VORGABE ist gebaut (die gemessene Variante): Joker an der Station mit
  // dem TEUERSTEN eigenen Stopp (huerdePreis x wuchtPreisFaktor x (1-0,8*Skill/100)), bei
  // Gleichstand die spaeteste. Die Manager-Anweisung (Klasse M) ist nicht Teil dieses Pakets.
  //
  // S-N2 STATION ALS BEWEGUNG (Konzept 3.2): statt Vollstopp kriecht er mit k=0,25 seines
  // Tempos ueber das Hindernis, die Stoppdauer waechst um 1/(1-k) — der Zeitverlust bleibt
  // rechnerisch identisch (D/(1-k) - k*D/(1-k) = D). Die volle Puste-Gutschrift am Hindernis
  // wird mit (1-k) skaliert, sonst kaeme je Station mehr Puste zurueck als heute und der
  // SP-P1-Haushalt bindet nicht mehr (Konzept: Restpuste 32 % statt 14 % ohne Skalierung).
  // Kein neuer rr()-Zug; der Joker laesst die Wuerfe SEINER Station aus (gewollt, Klasse B).
  function spurtSaeuleSetzen(){
    const A=BA(), N=HUERDEN_N();
    for(const u of LAEUFER){
      u.kriechK=spurtSaeule.kriechen?(A.kriechAnteil||0):0;
      u.jokerIdx=null; u.jokerGenommen=false; u.umwegRest=0; u.jokerPos=null;
      if(!spurtSaeule.joker||!A.jokerLaenge||!A.hindernisTypen)continue;
      let best=-1, bestKosten=-Infinity;
      N.forEach((h,i)=>{
        const typ=HUERDEN_TYP(i);
        const kosten=(A.huerdePreis??0)*(typ==="WUCHT"?(A.wuchtPreisFaktor??1):1)*(1-0.8*(u[typ]||0)/100);
        if(kosten>=bestKosten){ bestKosten=kosten; best=i; }   // >= : bei Gleichstand die spaetere
      });
      u.jokerIdx=best>=0?best:null;
    }
  }
  // S-N5 (Klasse A, nur mit QA-Schalter): Stationsbestzeit je Station. Gemeldet wird eine
  // neue Bestzeit erst ab der dritten sauberen Passage — gedrosselt, damit der Ticker die
  // Stillen fuellt und nicht jede Station siebenfach meldet. Liest nur den bereits
  // feststehenden Stationspreis, kein rr(), nie zurueckgelesen.
  const SPURT_FOTOFINISH_SEK=0.1;
  function spurtStationSauber(u,i,wort){
    if(i<0||u.stationPreis==null)return;
    const b=spurtStationBest[i]=spurtStationBest[i]||{zeit:Infinity,n:null,sauber:0};
    b.sauber++;
    if(u.stationPreis<b.zeit){
      b.zeit=u.stationPreis; b.n=u.n;
      if(b.sauber>=3)feedEreignis(u.seite,u.n+" fliegt über "+(wort||("Station "+(i+1)))
        +" — schnellste Zeit an Station "+(i+1)+" ("+fmtDauer(u.stationPreis)+").");
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus zeichneSpurt() gezogen (nach der Laeuferschleife), Aufruf dort als
  // `if(BA().spurt && spurtSaeule.aktiv && !istRoute() && !istHyroxHalle())spurtStationsduellTafelZeichnen();`. Liest nur.
  function spurtStationsduellTafelZeichnen(){
    // S-N5b STATIONSDUELL-TAFEL MIT SIEGER (Chris 10.11.: "hier steht immer was von duellen, die
    // sieht man aber gar nicht"). `spurtSaeule.aktiv` ist der STANDARD (true), die Tafel laeuft
    // also live. Vorher: zwei unabhaengige Rest-Stationsbalken ohne Ausgang. Jetzt EIN
    // Tauzieh-Balken (Heim links/orange, Gast rechts/blau), dessen Zeiger sich ueber die
    // Duelldauer zum Vorne-Liegenden schiebt (stationsDuellZug), dazu der entscheidende Skill der
    // Station; nach dem Ausgang ein Aufblitzen am Sieger und "NAME GEWINNT DAS DUELL" fuer
    // STATIONSDUELL_ANZEIGE_S Sekunden. Liest nur, schreibt nichts (s. stationsDuellSchritt).
    // HALLENRUNDE (Nahkamera/Hallenrunde-PRs): die Tafel haengt an festen 1-D-Stationspositionen
    // (`BA().hindernisse`/`camX()`) -- in der HYROX-Halle (`istHyroxHalle()`) stehen die Stationen
    // in eigenen 2-D-Zonen, dieselbe Formel wuerde an der falschen Stelle zeichnen. Deshalb hier
    // ausgesetzt wie schon die S-N5-Vorgaengertafel (`!istHyroxHalle()`); die Hallenrunde zeigt den
    // Stationsstand ueber ihre eigene Rangleiste/Ueberlagerung (zeichneHyroxUeberlagerung()).
    const SKILLWORT={TECHNIK:"TECHNIK",WENDIGKEIT:"WENDIGKEIT",WUCHT:"WUCHT"};
    const namen=BA().hindernisNamen||[];
    const stName=i=>namen[i]||("STATION "+(i+1));
    const schrift=(g,px)=>g+" "+px+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const farbe=s=>s===0?"#f2a03d":"#45b0c9";
    // ORT DER TAFEL: frueher 58 px UEBER der hoeheren der beiden Bahnen -- bei den oberen
    // Bahnen lag sie damit unter der Anzeigetafel (nachgemessen im Standbild). Jetzt rechts
    // neben der Station (dort ist die Bahn frei, beide stehen ja an der Station), auf halber
    // Hoehe zwischen den beiden Duellanten und in die Spielflaeche geklemmt; zwei duenne
    // Linien in Teamfarbe zeigen, WER gegen wen ringt.
    const tafelOrt=(st,a,b)=>({
      sx:Math.max(80,Math.min(W-80,camX(BA().hindernisse[st])+96)),
      sy:Math.max(72,Math.min(H-40,(bahnY(a.bahnZ)+bahnY(b.bahnZ))/2-8))});
    const verbinde=(sx,sy,o)=>{ const p=laeuferXY(o);
      ctx.strokeStyle=farbe(o.seite); ctx.lineWidth=1.2; ctx.globalAlpha=0.55;
      ctx.beginPath(); ctx.moveTo(p.x+6,p.y-14); ctx.lineTo(sx-70,sy+7); ctx.stroke(); ctx.globalAlpha=0.94; };
    const belegt=new Set();
    // 1) laufende Duelle: je Station die erste Paarung
    for(const a of LAEUFER){
      const b=a.seite===0?stationsDuellGegner(a):null;
      if(!b)continue;
      const st=STATIONSDUELL.get(a).station;
      if(belegt.has(st))continue; belegt.add(st);
      const {sx,sy}=tafelOrt(st,a,b);
      const zug=stationsDuellZug(a,b);            // + = Heim vorn
      const typ=stationsDuellTyp(st);
      ctx.save(); ctx.globalAlpha=0.94;
      verbinde(sx,sy,a); verbinde(sx,sy,b);
      ctx.fillStyle="rgba(8,10,14,.84)"; ctx.fillRect(sx-70,sy-13,140,40);
      ctx.textAlign="center"; setzeFont(ctx,schrift(700,8));
      ctx.fillStyle="#dfe4ee"; ctx.fillText("DUELL · "+stName(st)+(typ?" · "+(SKILLWORT[typ]||typ):""),sx,sy-3);
      // Tauzieh-Balken: Mitte = offen, Zeiger wandert zum Vorne-Liegenden.
      const bw=56, by=sy+4;
      ctx.fillStyle="rgba(242,160,61,.22)"; ctx.fillRect(sx-bw,by,bw,7);
      ctx.fillStyle="rgba(69,176,201,.22)"; ctx.fillRect(sx,by,bw,7);
      const zx=sx-buehneTauziehVersatz(zug,1,bw);
      ctx.fillStyle=zug>=0?farbe(0):farbe(1);
      ctx.fillRect(Math.min(sx,zx),by,Math.abs(zx-sx),7);
      ctx.fillStyle="#ffffff"; ctx.fillRect(zx-1.5,by-2,3,11);
      ctx.fillStyle="rgba(255,255,255,.5)"; ctx.fillRect(sx-0.5,by-1,1,9);
      setzeFont(ctx,schrift(600,7.5));
      ctx.textAlign="left"; ctx.fillStyle=zug>0.05?farbe(0):"#dfe4ee"; ctx.fillText(a.n.slice(0,11),sx-bw,by+18);
      ctx.textAlign="right"; ctx.fillStyle=zug<-0.05?farbe(1):"#dfe4ee"; ctx.fillText(b.n.slice(0,11),sx+bw,by+18);
      ctx.restore();
    }
    // 2) frisch entschiedene Duelle: Aufblitzen am Sieger + Siegerzeile
    const gezeigt=new Set();
    for(const u of LAEUFER){
      const z=STATIONSDUELL.get(u); const e=z&&z.letzter;
      if(!e||e.sieger!==u||gezeigt.has(e.station)||belegt.has(e.station))continue;
      const da=rennT-e.t; if(da<0||da>STATIONSDUELL_ANZEIGE_S)continue;
      gezeigt.add(e.station);
      const p=laeuferXY(u), {sx,sy}=tafelOrt(e.station,e.sieger,e.verlierer);
      const aus=Math.max(0,Math.min(1,(STATIONSDUELL_ANZEIGE_S-da)/0.4));
      ctx.save();
      if(da<0.4){
        const k=da/0.4;
        ctx.globalAlpha=1-k; ctx.strokeStyle=farbe(u.seite); ctx.lineWidth=3;
        ctx.beginPath(); ctx.arc(p.x,p.y-10,10+26*k,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle="rgba(255,255,255,"+(0.55*(1-k)).toFixed(3)+")";
        ctx.beginPath(); ctx.arc(p.x,p.y-10,9*(1-k)+3,0,Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha=aus;
      const z1=u.n.toUpperCase()+" GEWINNT DAS DUELL", z2=stName(e.station)+" · gegen "+e.verlierer.n+" · +Duell-PP";
      setzeFont(ctx,schrift(700,9.5)); const w1=ctx.measureText(z1).width;
      setzeFont(ctx,schrift(600,7.5)); const w2=ctx.measureText(z2).width;
      const bw=Math.max(w1,w2)/2+8;
      ctx.fillStyle="rgba(8,10,14,.86)"; ctx.fillRect(sx-bw,sy-13,bw*2,30);
      ctx.fillStyle=farbe(u.seite); ctx.fillRect(sx-bw,sy-13,3,30);
      ctx.textAlign="center";
      setzeFont(ctx,schrift(700,9.5)); ctx.fillStyle=farbe(u.seite); ctx.fillText(z1,sx,sy);
      setzeFont(ctx,schrift(600,7.5)); ctx.fillStyle="#dfe4ee"; ctx.fillText(z2,sx,sy+11);
      ctx.restore();
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen (innerhalb des save/scale-Blocks der Figur),
  // Aufruf dort als `if(BA().spurt&&u.fertig==null)spurtSpikesZeichnen(u,x,y,parcSpriteArg);`.
  function spurtSpikesZeichnen(u,x,y,parcSpriteArg){
    // SPIKES (DISZIPLIN_PROP.spurt, A3 55→80, Ziel 11, Opus-Plan Top-Zehn-ueber-90 16.09.
    // Abschnitt 5.2): dieselbe Aufrufstelle/Anker-Formel wie beim Aero-Helm oben, mit dem
    // Fuss statt des Kopfes als Anker. `u.huerde>0` waehlt die Sprungphase -- dieselbe
    // Bedingung, die `parcHop` bei Takeshi und die neue `u.vizHuerde`-Pose unten fuer den
    // Sprung ueber die Huerde benutzen, damit Spikes und Koerper nie auseinanderlaufen.
    const prop=DISZIPLIN_PROP.spurt;
    const bahnRicht=blickAus(parcSpriteArg);
    const hp=prop.fuss[bahnRicht]||prop.fuss[2];
    const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
      *bauSkala(BAU[u.n]||BAU_STD);
    prop.zeichne(ctx,x-32*parcZ+hp.x*parcZ,y-46*parcZ+hp.y*parcZ,parcZ,bahnRicht,
      u.huerde>0?"huerde":"laufen");
  }
