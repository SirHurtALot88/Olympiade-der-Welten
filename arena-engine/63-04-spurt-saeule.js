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
