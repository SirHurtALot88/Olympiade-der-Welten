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
  // B4.6 ANWEISUNGSBILANZ je Seite (Konzept 3.5.6): was die fliegenden Wechsel gebracht
  // haben (Summe der Gewinne, dazu die Netto-Wechselzeit) und wie viele Angriffe getragen
  // haben bzw. eingebrochen sind. Liest nur Buchhaltungsfelder, schreibt nichts.
  function staffelBilanz(seite){
    const team=LAEUFER.filter(o=>o.seite===seite);
    let gewinn=0, netto=0;
    for(const o of team){ if(o.wechselNetto!=null){ gewinn+=o.wechselGewinn||0; netto+=o.wechselNetto; } }
    const getragen=team.filter(o=>o.zugErgebnis==="getragen").length;
    const eingebrochen=team.filter(o=>o.zugErgebnis==="eingebrochen").length;
    // POD (N Teams, 01.11.): VEREIN kennt nur die zwei Duell-Seiten; Seite 2/3 eines Pods
    // bekommt einen neutralen Namen (der Text geht ohnehin nur in den im Pod stummen Ticker).
    const text=(VEREIN[seite]||{name:"Team "+(seite+1)}).name+" — Rennplan-Bilanz: fliegend gewonnen −"+fmtDauer(gewinn)
      +" (Wechsel netto "+(netto<0?"−":"+")+fmtDauer(Math.abs(netto))+") · Angriffe: "
      +getragen+" getragen, "+eingebrochen+" eingebrochen.";
    return {gewinn, netto, getragen, eingebrochen, text};
  }
  const KURVE_ANTEIL=0.55;        // Anteil eines Abschnitts, der in der Kurve liegt
  // KURVE_KOSTEN 0,12 -> 0,20 (Sechzehnter Nachtrag, Staffel-Sentinel-Runde, s. Rezept-
  // Kommentar oben): `kurvenFaktor` ist NUR fuer die Staffel scharf (`if(!BA().staffel)
  // return 1`, gehoert also nicht dem geteilten Bahn-Chassis) und ausserhalb von TECHNIK/
  // WUCHT der einzige Hebel, der Awareness/Dexterity ohne den Wechsel-/Zug-Mechanismus
  // anzufassen mehr Gewicht auf der Uhr gibt. KURVE_WENDIG bleibt proportional (bei
  // WENDIGKEIT 100 weiterhin der volle Kurvenverlust ausgeglichen).
  const KURVE_KOSTEN=0.20;        // wieviel Tempo eine Kurve maximal kostet
  const KURVE_WENDIG=KURVE_KOSTEN/100; // wieviel davon je Punkt WENDIGKEIT zurueckkommt
  // Liegt dieser Laeufer gerade in der Kurve seines Abschnitts? Ausserhalb der Staffel
  // gibt es keine Abschnitte — dort ist der Faktor immer 1 und die Zeile wirkungslos.
  // WIE WEIT IST ER AUF SEINER EIGENEN STRECKE? Ausserhalb der Staffel ist das die
  // Rennposition selbst. In der Staffel laeuft jeder nur seinen Abschnitt — und zwar von
  // vorn: der Schlusslaeufer uebernimmt frisch, er hat nicht fuenf Sechstel Rennen in den
  // Beinen.
  //
  // DAS WAR DER ZWEITE STAFFEL-FEHLER, und er sass tiefer als der erste. Ermuedung
  // (`mued`, ab pos>0,45) und Angriffspunkt (`planT`, ab pos>=u.ab) lasen die GLOBALE
  // Rennposition. Der Startlaeufer lief damit seinen Abschnitt immer im Bereich 0,00 bis
  // 0,17 — also nie ermuedet und nie im Angriff — und der Schlusslaeufer immer im
  // Bereich 0,83 bis 1,00, also mit voller Ermuedungsstrafe. Die Etappenzeit hing damit
  // vor allem daran, WELCHEN Abschnitt jemand lief, und erst danach daran, WER er ist.
  // Ein Weltklasse-Schlusslaeufer sah aus wie ein mittelmaessiger Startlaeufer.
  const laufAnteil=(u)=>{
    if(!BA().staffel||u.beinVon==null)return u.pos;
    const laenge=(u.beinBis-u.beinVon)||1;
    return Math.max(0,Math.min(1,(u.pos-u.beinVon)/laenge));
  };
  // UNTERBESETZTE STAFFEL, BUCHHALTUNG JE BEIN (s. `staffelBeinZiel` in bauSpurt). Nur fuer
  // Laeufer mit `beineListe`; voll besetzte Staffeln kommen hier nie an.
  // Der EINZELWERT eines Doppellaeufers ist sein ERSTES Bein (`etappenZeit`, wie jeder andere
  // Laeufer genau eines hat) — er misst den Laeufer, nicht die Unterbesetzung. Die weiteren Beine
  // stehen in `zusatzZeiten` und wirken voll ueber die Teamzeit, also dort, wo die Liga bucht.
  function staffelBeinZeitBuchen(u){
    const zeit=rennT-(u.startT||0)-(u.wechselVerlust-u.wechselVerlustBisher);
    if(u.beineFertig===0)u.etappenZeit=zeit; else u.zusatzZeiten.push(zeit);
    u.wechselVerlustBisher=u.wechselVerlust;
    u.beineFertig++;
  }
  function staffelNaechstesBein(u){
    const b=u.beineListe[++u.beineIdx], nb=u.beineGesamt;
    u.bein=b; u.beinVon=b/nb; u.beinBis=(b+1)/nb;
  }
  function kurvenFaktor(u){
    if(!BA().staffel||u.beinVon==null)return 1;
    const imBein=laufAnteil(u);
    // Die Kurve liegt in der MITTE des Abschnitts: Anlauf gerade, Kurve, Zielgerade —
    // dieselbe Reihenfolge wie auf einer echten Rundbahn.
    const rand=(1-KURVE_ANTEIL)/2;
    if(imBein<rand||imBein>1-rand)return 1;
    const verlust=KURVE_KOSTEN*Math.max(0,1-u.WENDIGKEIT*KURVE_WENDIG/KURVE_KOSTEN);
    return 1-Math.max(0,Math.min(KURVE_KOSTEN,verlust));
  }

