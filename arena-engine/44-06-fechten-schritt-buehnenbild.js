  // ================== ZIEL 10: FECHTEN BEWEGT SICH (stepFechten) ==================
  // NEUFASSUNG 07.12. (Chris live an Spieltag 2: "beim fechten wird sich immernoch nicht getroffen" und "man kann beim
  // fechten kein ausweichen erkennen, es wird sich nicht physisch getroffen, keine taktik kein vor und zurueckweichen").
  // Befund der alten Fassung (16.09., Ziel 10): die Fechter standen an En-garde-Linien je 15 % der Bahnlaenge von der Mitte
  // (Luecke ~290 px), der Ausfall schob die Figur nur 30 px vor und lief erst NACH der Enthuellung an -- die Klinge kam nie
  // auch nur in die Naehe des Gegners, der "Funke" sass in der leeren Bahnmitte. Der Degen stand in der Grundstellung
  // 0,55 rad in der Luft. "DOPPELTREFFER" leuchtete, sobald beide Trefferlampen (2,5 s Nachleuchten) zugleich an waren,
  // also auch bei zwei Treffern in verschiedenen Gaengen.
  //
  // NEU: eine Regie je Gefecht, die jeden Gang als Schlagabtausch zeigt. Ein Gang besteht aus zwei Enthuellungen (Heim,
  // dann Gast; `runden[]` beider Fechter stehen seit bauBuehne() fest). Die Regie schaut in die Warteschlange
  // (buehneQueue[buehneZeiger], Restzeit buehneAkt bzw. Zwischenstand-Pause) und startet den Ausfall des naechsten
  // Fechters so, dass die Klingenspitze GENAU im Moment seiner Enthuellung ankommt:
  //   Treffer           -> Ausfall bis an den Koerper, Treffer-Reaktion (Pose `treffer`, Rueckstoss), Lampe, Funke am Koerper.
  //   kommt zu spaet    -> knapp: Parade des Gegners mit Klingenkontakt (Funke zwischen den Klingen);
  //                        sonst je nach Stil des Verteidigers Parade (Geschick+Uebersicht) oder Ausweichen nach hinten (Tempo).
  //   zweite Aktion     -> Riposte/Gegenangriff des Gasts auf die Heim-Aktion desselben Gangs.
  //   beide treffen     -> echter Doppeltreffer: beide fallen gleichzeitig aus (bei der Heim-Enthuellung), Banner nur dann.
  //   nach einem Treffer-> beide weichen zur En-garde-Linie zurueck; der naechste Angriff kommt dann mit langem Ausfall.
  // Dazwischen Beinarbeit: Abstand suchen, vor und zurueck, Finten (Tempo, Wagnis und Uebersicht des Fechters bestimmen
  // Schrittweite, Takt und wie weit er die Mitte sucht).
  //
  // HARTER VERTRAG (unveraendert): niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.lunge/u.treffer/
  // buehneAkt/buehneZeiger/buehneQueue/done schreiben -- nur lesen. ALLER neue Zustand liegt in WeakMaps (FECHT_ZUSTAND je
  // Fechter, FECHT_SICHT je Fechter als Zeichen-Sicht), nichts davon am Teilnehmer-Objekt. Gezeichnet wird eine Sicht
  // `Object.create(u)` mit eigenen Anzeige-Feldern (vizArt/vizArtProg/vizAniPhase/lunge/vizFechtPhase), damit der
  // Teilnehmer selbst unberuehrt bleibt. Die Uhr ist die Simulationsuhr (dt), keine Zeitlupe.
  const FECHT_ANTIZIP_T=0.2;   // Ausfall: so lange vor der Enthuellung startet er (Spitze kommt bei der Enthuellung an)
  const FECHT_HALTE_T=0.1, FECHT_ERHOL_T=0.2, FECHT_TREFFER_T=0.35, FECHT_PARADE_T=0.3, FECHT_FUNKE_T=0.24;
  const FECHT_LAMPE_T=2.5, FECHT_DOPPEL_T=0.6;   // Doppeltreffer-Banner ~1 s Wanduhr (Dehnung 1,62), endet vor dem naechsten Gang
  // Masse in "Einheiten" = Pixel bei Figurgroesse 1 (die grosse Bahn zeichnet mit sk=1,45). Reichweite aus Degen-Requisite:
  // Hand (FECHTEN_HAND, ~8,5 vor der Figurmitte) + Klinge im Ausfall (30*1,16=34,8) = ~43 je Groessenfaktor.
  const FECHT_REICH=43, FECHT_KOERPER=12, FECHT_KLINGE_PARADE=17, FECHT_AUSFALL_U=34;
  let fechtGardeU=69;          // Abstand Bahnmitte -> En-garde-Linie in Einheiten (zeichneFechten() setzt ihn, s. dort)
  const FECHT_ZUSTAND=new WeakMap();  // Teilnehmer -> Anzeige-Zustand (Beinarbeit, Aktion, Reaktion, Lampe)
  const FECHT_SICHT=new WeakMap();    // Teilnehmer -> Object.create(u) zum Zeichnen
  let fechtUhr=0;                     // reine Anzeige-Uhr (Summe der dt dieser Funktion)
  const fechtZ=(u)=>{
    let z=FECHT_ZUSTAND.get(u);
    if(!z){
      const a=u.attr||{};
      const tempo=Math.max(0,Math.min(100,a.speed??50)), wag=Math.max(0,Math.min(100,u.WAGNIS??50));
      const sicht=Math.max(0,Math.min(100,((a.awareness??50)+(a.dexterity??50))/2));
      z={f:0,lauf:0,laufV:0,akt:null,reakt:null,lampeT:0,funkeT:0,doppelT:0,gezeigt:-1,ueberspringe:-1,vorTreffer:-1,
        zurueck:false,funkeArt:null,gesehen:u.aktuell,tempo,wag,sicht,phase:(u.id*1.7)%6.283};
      FECHT_ZUSTAND.set(u,z);
    }
    return z;
  };
  const fechtGF=(u)=>(typeof groesseFaktor==="function"?groesseFaktor(u.groesse):1);
  const fechtReich=(u)=>FECHT_REICH*fechtGF(u);
  const fechtEase=(p)=>{ const q=Math.max(0,Math.min(1,p)); return 1-(1-q)*(1-q); };
  // Naechste Enthuellung dieses Gefechts: wer, und in wie vielen Sim-Sekunden (inkl. Zwischenstand-Pause). Nur lesen.
  function fechtNaechste(a,b){
    if(typeof buehneQueue==="undefined"||!buehneQueue||buehneZeiger>=buehneQueue.length)return null;
    const n=buehneQueue[buehneZeiger];
    if(n!==a&&n!==b)return null;
    let rest=Math.max(buehneAkt,buehneBlockPauseBis-buehneT);
    if(buehneBlockGrenzen&&buehneBlockGrenzen.has(buehneZeiger)&&buehneBlockPauseGedient!==buehneZeiger)rest+=BUEHNE_BLOCK_PAUSE;
    return {n,rest};
  }
  function fechtAktionStarten(art,n,g,rest){
    const gegner=n===g.a?g.b:g.a;
    const zn=fechtZ(n), zg=fechtZ(gegner);
    const gang=n.aktuell+1;
    zn.gezeigt=gang;
    zn.doppelT=0; zg.doppelT=0;                // neue Aktion: ein altes Doppeltreffer-Banner verschwindet sofort
    if(fechtVmLiegt(n)||fechtVmLiegt(gegner))return;   // 44-12: nach dem Ausfall keine Stoesse mehr
    if(zn.ueberspringe===gang)return;          // Doppeltreffer wurde schon mit der Heim-Aktion gezeigt
    const r=n.runden[gang]; if(!r)return;
    const erfolg=r.ereignis===art.erfolgWort;
    const rg=gegner.runden[gang];
    const doppel=erfolg&&gegner.aktuell<gang&&!!rg&&rg.ereignis===art.erfolgWort;
    // Abwehr bei "kommt zu spaet": knapp -> Parade mit Klingenkontakt; sonst Stil des Verteidigers.
    const abwehr=erfolg?null:((r.knapp||zg.sicht>=zg.tempo)?"parade":"ausweichen");
    const t0=fechtUhr, tTreff=fechtUhr+Math.max(0.05,rest);
    zn.akt={t0,tTreff,gang,erfolg,abwehr,doppel,gegner,gapStart:null,beruehrt:false};
    zn.zurueck=false; zg.zurueck=false;
    if(doppel){
      zg.akt={t0,tTreff,gang,erfolg:true,abwehr:null,doppel:true,gegner:n,gapStart:null,beruehrt:false};
      zg.ueberspringe=gang;
    } else if(abwehr==="ausweichen"){
      zg.reakt={typ:"ausweichen",t0:tTreff-0.12};
    }
  }
  function stepFechten(dt,art){
    if(!TEILNEHMER.length)return;
    fechtUhr+=dt;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    for(let i=0;i<bretter;i++){
      const a=TEILNEHMER.find(u=>u.side===0&&u.brett===i), b=TEILNEHMER.find(u=>u.side===1&&u.brett===i);
      if(!a||!b)continue;
      const za=fechtZ(a), zb=fechtZ(b), g={a,b};
      // 1) Vorausschau: der naechste Fechter dieses Gefechts beginnt seinen Ausfall FECHT_ANTIZIP_T vor der Enthuellung.
      const nx=fechtNaechste(a,b);
      if(nx&&nx.rest<=(typeof fiRgAntizip==="function"?fiRgAntizip():FECHT_ANTIZIP_T)&&fechtZ(nx.n).gezeigt<nx.n.aktuell+1&&nx.n.aktuell+1<nx.n.runden.length)
        fechtAktionStarten(art,nx.n,g,nx.rest);
      // 2) Enthuellungen nachfassen: Mensur-Treffer (Grenze ueberschritten) zuenden die Lampe bei der Enthuellung;
      //    ein Treffer ohne gezeigten Ausfall (z. B. Seite im Spiel neu geladen) ebenso.
      for(const [u,z] of [[a,za],[b,zb]]){
        if(z.gesehen!==u.aktuell){
          z.gesehen=u.aktuell;
          const r=u.runden[u.aktuell];
          if(r&&(r.mensurTreffer||(r.ereignis===art.erfolgWort&&z.gezeigt<u.aktuell)))z.lampeT=FECHT_LAMPE_T;
          if(z.gezeigt<u.aktuell)z.gezeigt=u.aktuell;
        }
      }
      // 3) Aktionen und Reaktionen weiterschalten.
      const gap=()=>2*fechtGardeU-za.f-zb.f;
      for(const [u,z,zo] of [[a,za,zb],[b,zb,za]]){
        const ak=z.akt; if(!ak)continue;
        if(ak.gapStart==null)ak.gapStart=gap();
        if(!ak.beruehrt&&fechtUhr>=ak.tTreff){
          ak.beruehrt=true;
          if(ak.erfolg){
            z.lampeT=FECHT_LAMPE_T; z.funkeT=FECHT_FUNKE_T; z.funkeArt="koerper";
            zo.reakt={typ:"treffer",t0:fechtUhr};
            if(ak.doppel){ z.doppelT=FECHT_DOPPEL_T; if(u.aktuell<ak.gang)z.vorTreffer=ak.gang; }
            sfx("fechten","klingen"); sfx("fechten","treffer");
          } else if(ak.abwehr==="parade"){
            zo.reakt={typ:"parade",t0:fechtUhr-0.12}; z.funkeT=FECHT_FUNKE_T; z.funkeArt="klinge";
            sfx("fechten","klingen"); sfx("fechten","halt");
          } else {
            sfx("fechten","halt");
          }
        }
        if(ak.beruehrt&&fechtUhr>=ak.tTreff+FECHT_HALTE_T+FECHT_ERHOL_T){
          if(ak.erfolg){ z.zurueck=true; zo.zurueck=true; }
          z.akt=null;
        }
      }
      for(const z of [za,zb]){
        if(z.lampeT>0)z.lampeT=Math.max(0,z.lampeT-dt);
        if(z.funkeT>0)z.funkeT=Math.max(0,z.funkeT-dt);
        if(z.doppelT>0)z.doppelT=Math.max(0,z.doppelT-dt);
        if(z.reakt){
          const lang=z.reakt.typ==="treffer"?FECHT_TREFFER_T:z.reakt.typ==="parade"?FECHT_PARADE_T:0.4;
          if(fechtUhr-z.reakt.t0>lang)z.reakt=null;
        }
      }
      // 4) Beinarbeit: Ziel-Abstand je Lage, Finten-Wippen, begrenzte Schrittgeschwindigkeit (Tempo des Fechters).
      const fertigA=a.aktuell+1>=art.rundenN, fertigB=b.aktuell+1>=art.rundenN;
      const gefechtAus=fertigA&&fertigB&&!za.akt&&!zb.akt;
      const laufend=typeof duellLaufendesBrett==="function"?duellLaufendesBrett():null;
      const laeuft=!!nx||!!za.akt||!!zb.akt||(laufend===i&&a.aktuell>=0);
      const nahGap=Math.max(fechtReich(a)+FECHT_KOERPER*fechtGF(b),fechtReich(b)+FECHT_KOERPER*fechtGF(a))+FECHT_AUSFALL_U;
      const vorRaum=Math.max(0,2*fechtGardeU-nahGap);
      const gleich=nx&&nx.rest<=0.6;                         // gleich wird angegriffen: auf Ausfall-Distanz gehen
      for(const [u,z,zo] of [[a,za,zb],[b,zb,za]]){
        const anteil=(0.6+z.wag/100)/((0.6+z.wag/100)+(0.6+zo.wag/100));
        let ziel=0;
        if(laeuft&&!gefechtAus){
          // Nach einem Treffer zurueck zur Linie, bis die naechste Aktion anlaeuft (dann langer Ausfall aus der Distanz).
          ziel=z.zurueck?0:vorRaum*anteil*(gleich||z.akt||zo.akt?1:0.55);
          // Finte/Abstand suchen: wippt vor und zurueck, aber nicht waehrend der eigenen Aktion.
          if(!z.akt){
            const amp=(3+z.tempo/22)*(zo.akt?0.4:1);
            ziel+=amp*Math.sin(fechtUhr*(4.2+z.tempo/30)+z.phase)+amp*0.5*Math.sin(fechtUhr*9.1+z.phase*2);
          }
        }
        if(z.reakt&&z.reakt.typ==="ausweichen")ziel=Math.min(ziel,z.f)-22;   // Satz nach hinten
        ziel=Math.max(-fechtGardeU*0.35,Math.min(fechtGardeU*0.95,ziel));
        const vMax=(z.reakt&&z.reakt.typ==="ausweichen")?220:(120+1.3*z.tempo);
        const d=ziel-z.f, schritt=Math.sign(d)*Math.min(Math.abs(d),vMax*dt, Math.abs(d)*Math.min(1,dt*14));
        z.f+=schritt;
        z.laufV=dt>0?schritt/dt:0;
        z.lauf+=schritt/24;
      }
    }
  }
  // Ausfall-Weg (Einheiten, Richtung Gegner) und Pose eines Fechters aus seiner Aktion -- reine Ableitung.
  function fechtAusfall(u,z,gapJetzt){
    const ak=z.akt; if(!ak)return {l:0,prog:null,phase:null};
    const reichGap=ak.erfolg?fechtReich(u)+FECHT_KOERPER*fechtGF(ak.gegner)*(ak.doppel?0.4:0.8)
      :ak.abwehr==="parade"?fechtReich(u)+FECHT_KLINGE_PARADE*fechtGF(ak.gegner):fechtReich(u)+FECHT_KOERPER*fechtGF(ak.gegner);
    // Treffer/Parade: der Weg folgt dem aktuellen Abstand (Spitze trifft genau); Ausweichen: Weg aus dem Startabstand,
    // der Verteidiger springt waehrenddessen zurueck -- die Spitze geht ins Leere.
    const basisGap=ak.erfolg||ak.abwehr==="parade"?gapJetzt:(ak.gapStart??gapJetzt);
    // Doppeltreffer: beide fallen aus, jeder deckt die Haelfte des Weges.
    const voll=Math.max(6,ak.doppel?(gapJetzt-reichGap)/2:basisGap-reichGap);
    const T=Math.max(0.05,ak.tTreff-ak.t0);
    const s=fechtUhr-ak.t0;
    if(s<T){ const p=s/T; return {l:voll*fechtEase(p),prog:0.72*p,phase:p>0.25?"ausfall":"engarde"}; }
    const nach=s-T;
    if(nach<FECHT_HALTE_T)return {l:voll,prog:0.72+0.13*(nach/FECHT_HALTE_T),phase:"ausfall"};
    const q=Math.min(1,(nach-FECHT_HALTE_T)/FECHT_ERHOL_T);
    return {l:voll*(1-fechtEase(q)),prog:0.85+0.15*q,phase:q<0.5?"ausfall":"engarde"};
  }
  // Aktiv fuer die Nahansicht-Regie (duellFokusWaehlen): Aktion oder Reaktion laeuft.
  const fechtAktiv=(u)=>{ const z=FECHT_ZUSTAND.get(u); return !!z&&(!!z.akt||!!z.reakt||z.funkeT>0); };
  // Gezeigter Trefferstand: der gebuchte plus ein schon gezeigter, noch nicht enthuellter Doppeltreffer des Gasts.
  const fechtTrefferGezeigt=(u)=>{ const z=FECHT_ZUSTAND.get(u); return (u.treffer||0)+((z&&z.vorTreffer===u.aktuell+1)?1:0); };
  // Zeichen-Sicht: Object.create(u) mit eigenen Anzeige-Feldern; u selbst bekommt kein neues Feld.
  function fechtSicht(u,z,aus,pixel){
    let s=FECHT_SICHT.get(u);
    if(!s){ s=Object.create(u); FECHT_SICHT.set(u,s); }
    s.vx=0; s.vy=0; s.vizArt=null; s.vizArtProg=0; s.lunge=0; s.vizFechtPhase="engarde";
    const re=z.reakt, seit=re?fechtUhr-re.t0:0;
    if(aus.prog!=null){
      s.vizArt="angriff"; s.vizArtProg=Math.min(0.999,aus.prog); s.vizFechtPhase=aus.phase||"engarde";
      s.lunge=0.2*(1-Math.min(0.999,aus.prog));
    } else if(re&&re.typ==="treffer"){
      s.vizArt="treffer"; s.vizArtProg=Math.min(0.999,seit/FECHT_TREFFER_T); s.vizFechtPhase="getroffen";
    } else if(re&&re.typ==="parade"){
      s.vizFechtPhase="parade";
    }
    const bewegt=Math.abs(z.laufV)>18;
    if(!s.vizArt){
      if(pixel){ s.vizAniPhase=bewegt?z.lauf:null; }
      else s.vizAniPhase=z.lauf;      // Rueckfall-Figur: Laufbild nur, wenn sie wirklich geht (sonst steht das Bild)
      if(re&&re.typ==="parade")s.vizAniPhase=pixel?null:z.lauf;
    } else s.vizAniPhase=null;
    if(s.vizArt==="treffer"&&!pixel){ s.vizArt=null; }
    return s;
  }

  // FECHTEN-VARIANTE (Dokument Abschnitt 3, Q1): eine Treffer-Treppe statt einer Vorteils-
  // linie, weil seit F1 (26.09.) der Trefferstand das Ergebnis ist, nicht der Vorteil
  // (`gefechtSieg` liest die Trefferdifferenz, s. Kommentar bei BUEHNE_ART.fechten). Reine
  // Ableitung aus den bereits enthuellten `runden[]` (art.erfolgWort) -- genau das Muster,
  // das der BUEHNE_ART.fechten-Kommentar fuer den ENDGUELTIGEN Trefferstand vorschreibt
  // ("aus den vollstaendigen runden[] gezaehlt, nicht aus u.treffer"), hier fuer jeden
  // Zwischenschritt wiederholt. Liest nie ueber a.aktuell/b.aktuell hinaus.
  function zeichneTrefferTreppe(x,y,w,h,a,b,art){
    if(!a||!b)return;
    const n=Math.max(a.aktuell,b.aktuell)+1; if(n<=0)return;
    const kumuliert=(u)=>{
      let t=0; const arr=[0];
      for(let i=0;i<n;i++){ if(i<=u.aktuell){ const r=u.runden[i]; if(r&&r.ereignis===art.erfolgWort)t++; } arr.push(t); }
      return arr;
    };
    const ka=kumuliert(a), kb=kumuliert(b);
    const maxT=Math.max(1,ka[ka.length-1],kb[kb.length-1]);
    const px=(i)=>x+w*i/n;
    const py=(t)=>y+h-(h*t/maxT);
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const treppenlinie=(arr,farbe)=>{
      ctx.strokeStyle=farbe; ctx.lineWidth=1.6; ctx.beginPath();
      for(let i=0;i<arr.length;i++){
        const px_=px(i), py_=py(arr[i]);
        if(i===0)ctx.moveTo(px_,py_); else ctx.lineTo(px_,py_);
        if(i<arr.length-1)ctx.lineTo(px(i+1),py_);
      }
      ctx.stroke();
    };
    treppenlinie(ka,css("--home"));
    treppenlinie(kb,css("--away"));
    ctx.restore();
  }
  // ================== FECHTEN: EIGENES BUEHNENBILD (Ziel 10, 16.09.) ==================
  // Exklusiv auf `art.fechten` gegated (BUEHNE_ART.fechten) — dasselbe Muster wie die vier
  // Zweige davor (Heben/Schach/Breaking/Tennis) in zeichneBuehne(): eigener Flag, eigene
  // Funktion, kein Eingriff in den generischen Zweig, den I-Spy/Showcase/Wettessen weiterhin
  // unveraendert durchlaufen.
  //
  // PISTE STATT DER GENERISCHEN ZWEI-REIHEN-FLAeCHE (Auftrag Punkt 2): eine Fechtbahn ist ein
  // schmaler, LANGER Streifen, auf dem sich zwei Gegner aufeinander zu und wieder auseinander
  // bewegen — strukturell naeher an Tennis' Ballwechsel-Achse als an der generischen
  // Zwei-Reihen-Aufstellung (dort steht ein ganzes TEAM in einer Reihe, nicht ein Gegner-Paar
  // gegenueber). Deshalb ein voelliger Layout-Bruch mit dem generischen Zweig, nach demselben
  // Vorbild wie zeichneSchach()s eigenes Tisch-plus-Brett-Bild: JEDES Brett bekommt seine
  // eigene horizontale Bahn, Heim links, Gast rechts — blickAus() liefert bei u.vx=u.vy=0
  // (der Ruhezustand jedes Buehnen-Teilnehmers, s. bauBuehne()s `setz()`) fuer Seite 0 ohnehin
  // schon "rechts" und fuer Seite 1 "links" (s. Kommentar bei blickAus()), Heim und Gast
  // stehen sich also automatisch zugewandt gegenueber, ohne dass diese Funktion je u.vx/u.vy
  // anfasst.
  //
  // ALLE BRETTER GLEICHZEITIG, KEIN SPOTLIGHT (wie Tennis, ANDERS als Speed-Schach) — ein
  // Fechtgefecht ist mit neun Gaengen kurz genug, dass eine Spotlight-Regie hier mehr Zustand
  // gekostet als Klarheit gebracht haette. Bei mehr als zwei Brettern schrumpfen die Figuren
  // (`sk`, dieselbe ctx.scale-um-den-Fusspunkt-Technik wie bei den wartenden Eiskunstlauf-
  // Paaren, s. Kommentar bei "WER NICHT LAEUFT, WIRD KLEIN..." weiter unten), damit sich die
  // Bahnen bei jeSeite:6 nicht ueberlappen.
  //
  // BEWEGUNG UND FUNKEN LESEN AUSSCHLIESSLICH die Regie von stepFechten() (FECHT_ZUSTAND, seit 07.12.;
  // vorher viz*-Felder am Teilnehmer) — kein neuer buehnenBewegung()-
  // Zweig hier, kein rr()-Aufruf.
  function zeichneFechten(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    // AKTIV = mitten in Ausfall/Erholung/Parade, oder der Funke eines gerade gesetzten
    // Treffers ist noch sichtbar — alles ausser der ruhenden En-garde-Stellung. Fuettert
    // duellFokusWaehlen()s aktivFn (s. Kommentar dort): ein Ausfallschritt ist kurz genug,
    // dass die reine 3s-Uhr ihn oft verpassen wuerde.
    // 07.12.: liest die Regie (FECHT_ZUSTAND), nicht mehr u.vizFechtPhase.
    fechtenFokus=duellFokusWaehlen(fechtenFokus,bretter,paar,art.rundenN,fechtAktiv);
    const xL=140, xR=W-140, mitte=(xL+xR)/2, bahnLen=xR-xL;
    // En-garde-Abstand ~15% der Bahnlaenge vom Zentrum je Seite — das FIE-Regelwerk setzt die
    // En-garde-Linien 2 m von der Mitte auf einer 14 m langen Bahn (~14%), hier aufgerundet
    // fuer sichtbaren Abstand zwischen den Sprites.
    // 07.12.: 15 % liessen ~290 px zwischen den Fechtern -- bei Figuren von ~90 px (~1,8 m, also ~50 px je Meter) sind
    // das fast 6 m statt der 4 m des FIE-Regelwerks. 10,5 % der Bahnlaenge (~100 px je Seite) sind die 2 m im Massstab der
    // Figuren; von dort aus erreicht ein Ausfall nach einem Schritt vor den Gegner (s. Regie oben).
    const gardeAbstand=bahnLen*0.105;
    fechtGardeU=gardeAbstand/1.45;
    // TAUZIEH-VERSATZ (s. buehneTauziehVersatz()-Kommentar oben): hoechstens 30 % des
    // En-garde-Abstands. Selbst im Extremfall (voller Versatz UND volle gleichzeitige
    // Ausfallschritt-Auslenkung, FECHT_AUSFALL_PX=30) bleibt jeder Fechter auf seiner
    // eigenen Bahnhaelfte — gardeAbstand*0.3+30 < gardeAbstand fuer jeden Bahnmassstab
    // dieser Funktion (gardeAbstand=144 bei der Standard-Canvasbreite: 43+30=73<144),
    // die beiden koennen sich also nie ueberschneiden.
    // F-B2 -- TAUZIEH AUF TREFFERDIFFERENZ (Broadcast-Optik-Dokument 27-09, Abschnitt 5,
    // Prioritaet 2): vorher lief der Versatz auf `vorteil`, obwohl seit F1 (26.09.) der
    // Trefferstand das Ergebnis ist (`gefechtSieg`) -- derselbe Widerspruch, den F1 im
    // Ergebnis behoben hat, stand im Bild noch offen (ein Fechter mit WENIGER Treffern
    // konnte trotzdem sichtbar vorruecken). Bodenwert 5 statt eines berechneten Max
    // (Dokument-Vorschlag woertlich: "buehneTauziehVersatz(treffer_a - treffer_b, 5, …)")
    // -- ein Treffervorsprung von 5 (mehr als die Haelfte der neun Gaenge) zeigt bereits
    // den vollen Versatz.
    const vorteilVersatzPx=gardeAbstand*0.3;
    const posMap=new Map();

    ctx.textAlign="center"; ctx.textBaseline="middle";
    if(bretter>1){
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("Bahn "+(fechtenFokus+1)+" von "+bretter,W/2,H*0.12);
    }

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Trefferstand ("4:3"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen in
    // Teamfarbe" statt 1/½/0, weil Fechten keine Unentschieden kennt -- gefechtSieg
    // entscheidet immer eindeutig, s. BUEHNE_ART.fechten-Kommentar).
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===fechtenFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): Treffergleichstand = "½" ohne Teamfarbe statt eines verdeckten Prioritaets-Siegers.
      if(brettFertig)return pa.gefechtRemis?{fertig:true,text:"½",farbVar:null,fokus:i===fechtenFokus}
        :{fertig:true,text:"✓",farbVar:pa.gefechtSieg?"--home":"--away",fokus:i===fechtenFokus};
      return {fertig:false,text:fechtTrefferGezeigt(pa)+":"+fechtTrefferGezeigt(pb),farbVar:null,fokus:i===fechtenFokus};
    });
    zeichneMannschaftsLeiste(W/2,H*0.145,Math.min(W-40,bretter*50),leisteBoxen);

    // EINE BAHN ZEICHNEN — `gross` waehlt zwischen der grossen Nahansicht des Fokus-
    // Gefechts (volle Bahn, Kopfzeile, Klingenfunke) und einer kompakten Mini-Bahn fuer
    // die uebrigen Gefechte (nur Figuren + Trefferstand, wie zeichneSchach()s Mini-Bretter).
    // Ersetzt den alten, immer-alle-Bahnen-gleich-grossen Zweig (Rang-2-Befund des Audits:
    // "sechs Duelle immer als Miniaturuebersicht, nie eine Nahansicht").
    const zeichneBahn=(i,cx,cw,laneY,sk,gross)=>{
      const [a,b]=paar(i); if(!a||!b)return;
      const halbH=15*sk;
      const baseX0=cx-cw, baseX1=cx+cw;
      if(gross){
        // BAHN: schmaler heller Streifen mit Mittellinie, zwei gelben En-garde-Linien und den
        // beiden roten Grenzlinien am Bahnende — das FIE-Bild einer Fechtbahn, keine erfundene
        // Form. Nur am Fokus-Gefecht — die Mini-Bahnen zeigen nur die Figuren selbst.
        ctx.fillStyle="rgba(60,66,82,.9)"; ctx.fillRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.35)"; ctx.lineWidth=1.5;
        ctx.strokeRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.55)";
        ctx.beginPath(); ctx.moveTo(mitte,laneY-halbH); ctx.lineTo(mitte,laneY+halbH); ctx.stroke();
        ctx.strokeStyle="rgba(226,195,77,.6)"; ctx.setLineDash([3,3]);
        [baseX0,baseX1].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.setLineDash([]);
        ctx.strokeStyle="rgba(196,60,50,.75)"; ctx.lineWidth=2.5;
        [xL,xR].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.lineWidth=1;
        // F-B1 -- TREFFERLAMPEN (Broadcast-Optik-Dokument 27-09, Abschnitt 5, Prioritaet 1):
        // liest ausschliesslich die Lampen-Uhr der Regie (seit 07.12. FECHT_ZUSTAND; stepFechten() setzt sie beim
        // enthuellten Erfolg, 2,5 s Nachleuchten), zeichnet nur. ECHTE FARBEN (Q4/offene
        // Frage 1, Voreinstellung Chris): rot links (Heim steht immer links), gruen rechts --
        // unabhaengig von --home/--away, weil die Lampe an einem festen Bahnende haengt, nie
        // an einer Figur. Gleiche Zeile wie die Kopfzeile (laneY-halbH-14), aber an den
        // aeussersten Bahnenden -- die Kopfzeile ist zentriert und reicht nicht annaehernd so
        // weit nach aussen.
        const lampY=laneY-halbH-14;
        const lampeAn=(t)=>(t||0)>0;
        ctx.beginPath(); ctx.arc(xL+14,lampY,6,0,Math.PI*2);
        const zA=fechtZ(a), zB=fechtZ(b);
        ctx.fillStyle=lampeAn(zA.lampeT)?"#e0463c":"rgba(224,70,60,.16)"; ctx.fill();
        ctx.strokeStyle="rgba(230,232,240,.4)"; ctx.lineWidth=1; ctx.stroke();
        ctx.beginPath(); ctx.arc(xR-14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(zB.lampeT)?"#3fb56a":"rgba(63,181,106,.16)"; ctx.fill();
        ctx.stroke();
        // 07.12.: nur bei einem ECHTEN Doppeltreffer (beide treffen im selben Gang, Regie setzt doppelT), nicht mehr,
        // sobald beide Lampen aus verschiedenen Gaengen noch nachleuchten.
        if(zA.doppelT>0||zB.doppelT>0){
          ctx.font="800 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
          ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.textAlign="center";
          ctx.strokeText("DOPPELTREFFER",cx,laneY-halbH-30); ctx.fillText("DOPPELTREFFER",cx,laneY-halbH-30);
        }
      }
      // TAUZIEH-VERSATZ (Chris, 22.09., s. buehneTauziehVersatz()-Kommentar oben) -- seit F-B2
      // auf die Trefferdifferenz umgestellt (s. Kommentar bei `vorteilVersatzPx` oben), NICHT
      // mehr auf `vorteil`. Positive Trefferdifferenz fuer a (Heim) schiebt BEIDE x-Koordinaten
      // in dieselbe Richtung — a nach rechts, in Richtung b (vorruecken), UND b ebenfalls
      // nach rechts, von a weg (zurueckweichen), weil b schon rechts von a steht.
      const tDiff=(a.treffer||0)-(b.treffer||0);
      const zug=buehneTauziehVersatz(tDiff,5,vorteilVersatzPx);
      // FECHTER-POSITIONEN: Grundstand + Regie (Beinarbeit/Ausfall/Rueckstoss, s. unten) +/- Tauzieh-Versatz,
      // plus ein leichtes Wippen fuer den y-Versatz. Mini-Bahnen (gross===false) lassen den Tauzieh-Versatz weg (zug*0).
      // 07.12.: Positionen aus der Regie (Beinarbeit f + Ausfall l + Rueckstoss beim Treffer), in Einheiten; k rechnet
      // Einheiten in Pixel dieser Bahn um (gross: k = sk = 1,45; Mini-Bahn: k = miniCw/fechtGardeU). Auch die Mini-Bahnen
      // zeigen damit dieselbe Beinarbeit, nur kleiner (begrenzt auf 85 % ihres Abstands, damit sich nichts kreuzt).
      const zA=fechtZ(a), zB=fechtZ(b);
      const k=cw/fechtGardeU, gapU=2*fechtGardeU-zA.f-zB.f;
      const ausA=fechtAusfall(a,zA,gapU), ausB=fechtAusfall(b,zB,gapU);
      const rueck=(z)=>(z.reakt&&z.reakt.typ==="treffer")?-7*Math.sin(Math.PI*Math.min(1,(fechtUhr-z.reakt.t0)/FECHT_TREFFER_T)):0;
      let vorA=(zA.f+ausA.l+rueck(zA))*k, vorB=(zB.f+ausB.l+rueck(zB))*k;
      if(!gross){ const lim=cw*0.85; vorA=Math.min(vorA,lim); vorB=Math.min(vorB,lim); }
      const zugEff=gross?zug:0;
      // Anti-Freeze: leichtes Wippen in der Grundstellung (wie zuvor vizFechtBob, jetzt aus der Regie-Uhr).
      const wipp=(u)=>gross?Math.sin(fechtUhr*6.2+u.id)*1.4:0;
      const ax=baseX0+vorA+zugEff, ay=laneY+wipp(a);
      const bx=baseX1-vorB+zugEff, by=laneY+wipp(b);
      const pixA=!!pixelFigurBereit(a.n), pixB=!!pixelFigurBereit(b.n);
      const sichtA=fechtSicht(a,zA,ausA,pixA), sichtB=fechtSicht(b,zB,ausB,pixB);
      posMap.set(a.id,{x:ax,y:ay}); posMap.set(b.id,{x:bx,y:by});
      [[a,ax,ay,"--home",sichtA],[b,bx,by,"--away",sichtB]].forEach(([u,px,py,farbVar,sicht])=>{
        const c=css(farbVar);
        // KOPF-KACHEL-KOLLISION BEI VOLLBILD-KREATUREN (Review-Fund, 30.09., zu Punkt 23):
        // die Spielerkachel (zeichneSpielerKachel() unten, fest bei py-70, Radius 11 ->
        // Kachel-Unterkante bei py-59) hat KEINEN Spielraum nach oben — ihre Oberkante
        // (py-81) liegt in der UNVERAENDERTEN Basis-Geometrie nur 0-2px unter der
        // Mannschafts-Leiste darueber (H*0.145, Hoehe 20 -> Unterkante ~88px bei H=470;
        // Kachel-Oberkante bei laneY=H*0.36 ~88.2px). Die Kachel kann also nicht weiter
        // ausweichen; die erste PR-Fassung hatte diesen Abstand mit der Kachel-MITTE statt
        // der Kachel-OBERKANTE gerechnet und kam faelschlich auf ~11px "Luft".
        //
        // Die einzige verbleibende Stellschraube ist deshalb die Figur selbst. Fuer
        // `b.vollbild`-Kreaturen (Lava Golem/Krolach/Krag'Zul/Vorrak/Tidesprinter, alle
        // golem_walk.png o.ae.) reicht das Blatt nativ bis Zelle 0 (Kopf-/Hornspitze, s.
        // Kommentar am `ctx.drawImage(...,y-46*Z,...)`-Aufruf im b.vollbild-Zweig weiter
        // oben) -- die Kopf-Oberkante landet also im schlechtesten Fall (z.B. waehrend
        // eines Ausfallschritts) bei `py-46*Z*sk`, deterministisch nachgestellt per
        // `window.__arena.sondenLauf()` und Screenshot: bei sk=1.45 beruehrt Lava Golems
        // Horn sichtbar die Kachel, bei sk=1.3 (dem bisherigen, bereits als sicher
        // erprobten Wert) bestand noch ein klarer Spalt. Reiher-Mech (Seraph-11, `b.
        // reiherMech`) bleibt aussen vor: sein Scheitel sitzt nur bei Zelle 27, also 19
        // statt 46 Zellen ueber dem Anker (s. Kommentar bei `zeichneReiherMech` oben) --
        // dieselbe Groessenordnung wie ein Standardkoerper, kein Kollisionsrisiko.
        //
        // `skEff` deckelt deshalb NUR `b.vollbild`-Kreaturen auf den bisherigen Wert --
        // fuer jede ANDERE Kreatur (heutiger UND kuenftiger Kader) bleibt es exakt `sk`,
        // keine Regression fuer normal grosse Fechter. Betrifft Skalierung UND den
        // Namenszug darunter (`py+42*skEff` statt `py+42*sk`), damit Name und Figur
        // zusammen skalieren; die Kachel-Position selbst (`py-70`) bleibt unangetastet.
        const skEff=(BAU[u.n]||BAU_STD).vollbild?Math.min(sk,1.3):sk;
        ctx.save(); ctx.translate(px,py); ctx.scale(skEff,skEff); ctx.translate(-px,-py);
        ctx.fillStyle=c; ctx.globalAlpha=0.2;
        ctx.beginPath(); ctx.ellipse(px,py+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;
        // `true` schaltet den istFechten()-Requisitenblock in zeichneSprite() frei (Degen an
        // der Hand statt des alten Schwert-Overlays, s. FECHTEN_HAND-Kommentar oben).
        // 07.12.: gezeichnet wird die Sicht (Object.create(u)) mit den Posen der Regie: angriff/treffer/walk.
        zeichneSprite(ctx,sicht,px,py,true);
        ctx.restore();
        // NAMEN NUR AM FOKUS-GEFECHT — bei den engen Mini-Bahnen (miniCw=22) wuerden zwei
        // Namenszuege nebeneinander kollidieren; die kombinierte "Bahn X · Treffer"-Zeile
        // unten deckt die Mini-Gefechte ab (s. else-Zweig weiter unten).
        if(!gross)return;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.2; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
        const name=u.n.length>13?u.n.slice(0,12)+"…":u.n;
        ctx.strokeText(name,px,py+42*skEff); ctx.fillStyle=c; ctx.fillText(name,px,py+42*skEff);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // ueber dem Fechter, weit genug ueber dem skalierten Kopf (sk=1.3, s. Kommentar
        // oben zu `skEff`), unterhalb der Mannschafts-Leiste.
        zeichneSpielerKachel(u,px,py-70,22,farbVar);
      });
      if(gross){
        // F-B2 -- FIE-ANZEIGETAFEL statt "Treffer/Vorteil/Gang" (Broadcast-Optik-Dokument
        // 27-09, Abschnitt 5, Prioritaet 2): "die Tafel, die ueber jeder echten Bahn
        // haengt". Trefferzahlen gross in Lampenfarbe -- echte Farben (Q4/offene Frage 1,
        // Voreinstellung Chris), dieselben Hex-Werte wie die Trefferlampen oben, weil beide
        // an derselben festen Bahnseite haengen, nie an einer Figur. "Vorteil" verschwindet
        // aus dem Bild (Dokument: "er bleibt Messwert (rho) ... im Bild konkurriert er
        // nicht mehr mit dem Trefferstand") -- `v`/`u.vorteil` bleiben unangetastet, nur
        // diese Anzeige aendert sich.
        const gangJetzt=Math.max(a.aktuell,b.aktuell)+1;
        // PERIODE + GEFECHTSUHR: dieselbe Dreiteilung wie der Ticker-Beat in stepBuehne()
        // ("PERIODE BEENDET", proPeriode=rundenN/3=3 bei Fechten). Die Uhr zaehlt NICHT aus
        // echter Zeit, sondern aus dem Enthuellungsfortschritt DIESES Brettes herunter --
        // dieselbe "erzaehlende, keine entscheidende Uhr" wie die Schachuhr, hier bewusst
        // OHNE Zehntel/Zwischenwerte (Dokument-Text), damit niemand sie fuer eine Wertung
        // haelt: ein neuer Wert nur, wenn ein neuer Gang enthuellt wird, kein rr(), kein
        // dt-getriebener Zustand.
        const proPeriode=Math.max(1,Math.round(art.rundenN/3));
        const periode=Math.min(3,Math.ceil(gangJetzt/proPeriode));
        const gangInPeriode=gangJetzt-(periode-1)*proPeriode;
        const uhrRest=Math.max(0,180-Math.round((gangInPeriode/proPeriode)*180));
        const uhrTxt=Math.floor(uhrRest/60)+":"+String(uhrRest%60).padStart(2,"0");
        // PRIORITAETS-LAMPE "P": NUR wenn `gefechtGleichstand` UND beide Fechter ihren
        // letzten Gang enthuellt haben (Abschnitt 1, Befund 2 des Dokuments: `prioritaet`
        // steht schon beim Bau fest, ist vor dem letzten Gang also ein Spoiler-Leck).
        const beideFertig=fertig(a)&&fertig(b);
        const prioA=beideFertig&&a.gefechtGleichstand&&a.prioritaet;
        const prioB=beideFertig&&b.gefechtGleichstand&&b.prioritaet;
        const tafelY=laneY-halbH-14;
        const segA=(prioA?"[P] ":"")+fechtTrefferGezeigt(a);
        const segMid="  ·  "+periode+". PERIODE  "+uhrTxt+"  ·  Gang "+gangJetzt+"/"+art.rundenN+"  ·  ";
        const segB=fechtTrefferGezeigt(b)+(prioB?" [P]":"");
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wA=ctx.measureText(segA).width, wB=ctx.measureText(segB).width;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wMid=ctx.measureText(segMid).width;
        let tsx=cx-(wA+wMid+wB)/2;
        ctx.textAlign="left"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
        ctx.strokeText(segA,tsx,tafelY); ctx.fillText(segA,tsx,tafelY); tsx+=wA;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2e9d8";
        ctx.strokeText(segMid,tsx,tafelY); ctx.fillText(segMid,tsx,tafelY); tsx+=wMid;
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#3fb56a";
        ctx.strokeText(segB,tsx,tafelY); ctx.fillText(segB,tsx,tafelY);
        ctx.textAlign="center";
        // KLINGENKONTAKT-FUNKE (Auftrag Punkt 1, Treffer-Fall): stepFechten() setzt vizFunkeT
        // auf BEIDEN Beteiligten gleichzeitig — genau EINE Zeichnung am Beruehrungspunkt reicht.
        // 07.12.: der Funke sitzt dort, wo die Klinge ankommt -- beim Treffer am Koerper des Getroffenen (Hoehe der
        // Klingenspitze), bei der Parade an der Spitze des Angreifers, wo sie auf die Klinge des Verteidigers trifft. Beim
        // Doppeltreffer zwei Funken (je Angreifer einer).
        for(const [z,vonX,vonY,zuX,dir,att] of [[zA,ax,ay,bx,1,a],[zB,bx,by,ax,-1,b]]){
        const funke=z.funkeT||0;
        if(funke>0){
          const leben=funke/FECHT_FUNKE_T;
          const fx=z.funkeArt==="klinge"?vonX+dir*fechtReich(att)*sk:zuX-dir*FECHT_KOERPER*0.7*sk;
          const fy=vonY-4*sk;
          // PixelLab-Funke (17.11., fx_klingen, 2-fach, 7 Bilder ueber FECHT_FUNKE_T); Rueckfall: Canvas-Funke.
          if(!zeichneFxBild("fx_klingen",fx,fy,1-leben,null,2)){
          ctx.save(); ctx.globalAlpha=leben; ctx.globalCompositeOperation="lighter";
          const grad=ctx.createRadialGradient(fx,fy,0,fx,fy,16);
          grad.addColorStop(0,"#fff6d0"); grad.addColorStop(0.5,"#f2c94c"); grad.addColorStop(1,"rgba(242,201,76,0)");
          ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(fx,fy,16,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle="#fff6d0"; ctx.lineWidth=1.4;
          for(let s=0;s<5;s++){
            const ang=(s/5)*Math.PI*2+funke*9;
            ctx.beginPath(); ctx.moveTo(fx,fy); ctx.lineTo(fx+Math.cos(ang)*10*leben,fy+Math.sin(ang)*10*leben); ctx.stroke();
          }
          ctx.restore();
          }
        }
        }
        // Q1 -- TREFFER-TREPPE unter der Bahn (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // die Fechten-Variante der Verlaufskurve, weil seit F1 der Trefferstand das Ergebnis
        // ist, nicht der Vorteil.
        zeichneTrefferTreppe(xL,laneY+halbH+8,bahnLen,20,a,b,art);
      } else {
        // LESBARKEIT DER NEBENBAHNEN (Broadcast-Audit Runde 2, 30.09., Punkt 23, Abschnitt
        // 3.5: "Nebenbahnen winzig, Trefferstand kaum lesbar") -- 1.5px groessere Schrift,
        // hellerer Ton (naeher an --ink als am gedaempften --faint-Grau), reine Anzeige.
        ctx.font="600 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7cedb";
        const bahnTxt="Bahn "+(i+1)+" · "+fechtTrefferGezeigt(a)+":"+fechtTrefferGezeigt(b);
        ctx.fillText(bahnTxt,cx,laneY-halbH-8);
        // F-B1 MINI-LAMPE (Dokument Abschnitt 5): "wo passiert gerade was" der uebrigen
        // Bahnen auf einen Blick, ohne die kompakte Zeile zu sprengen.
        if(zA.lampeT>0||zB.lampeT>0){
          const tw=ctx.measureText(bahnTxt).width;
          ctx.beginPath(); ctx.arc(cx+tw/2+7,laneY-halbH-10,2,0,Math.PI*2);
          ctx.fillStyle=zA.lampeT>0?"#e0463c":"#3fb56a"; ctx.fill();
        }
      }
    };

    // GROSSE NAHANSICHT: das Fokus-Gefecht, deutlich groesser als zuvor (Broadcast-Audit
    // Runde 2, 30.09., Punkt 23, Abschnitt 3.5: "obere Canvas-Haelfte leer") -- sk 1.45
    // statt 1.3 (Rang-2-Befund des ersten Audits war bereits "sk 1.3 statt hoechstens
    // 1.0/0.55", jetzt noch etwas deutlicher). `laneY` bleibt bei H*0.36: die Mannschafts-
    // Leiste (H*0.145, Hoehe 20, Unterkante ~88px bei H=470) und die Kachel-OBERKANTE am
    // Fokusgefecht (laneY=H*0.36, ~88.2px) liegen im bestehenden Layout nur 0-2px auseinander
    // -- die Kachel kann nicht weiter ausweichen, ein Hochziehen von `laneY` wuerde sie in
    // die Leiste schieben. Die Stellschraube ist deshalb die Figur selbst: `b.vollbild`-
    // Kreaturen werden ueber `skEff` auf sk=1.3 gedeckelt, s. Kollisionsrechnung dort.
    // Reine Zeichenmasse, `gross`-Zweig liest nur a/b.treffer/aktuell/vizLampeT/vizFunkeT --
    // kein neuer Zustand.
    zeichneBahn(fechtenFokus,mitte,gardeAbstand,H*0.36,1.45,true);

    // DIE UeBRIGEN GEFECHTE KLEIN AM UNTEREN RAND — kompakte Mini-Bahnen statt eines zweiten
    // gleich grossen Streifens, dieselbe Idee wie zeichneSchach()s Mini-Bretter/zeichneTennis()s
    // Mini-Chips oben. JEDE Mini-Bahn bekommt ihr EIGENES Zentrum (rx) und einen schmalen
    // eigenen Fechter-Abstand (miniCw, fest statt gardeAbstand*Bahnlaenge) -- sonst wuerden
    // alle Mini-Gefechte exakt uebereinander auf der grossen Bahnmitte landen.
    const andere=[]; for(let i=0;i<bretter;i++){ if(i!==fechtenFokus)andere.push(i); }
    const miniY=H*0.87, miniCw=22, spanne=W-160;
    andere.forEach((i,k)=>{
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      zeichneBahn(i, rx, miniCw, miniY, 0.42, false);
    });

    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Fechter des neu fokussierten Gefechts (Broadcast-Optik-Dokument Abschnitt 3).
    const [fechtenFokusHeim]=paar(fechtenFokus);
    zeichneBauchbinde("fechten-"+fechtenFokus,fechtenFokusHeim,art,W/2,H-16,260);

    // SCHWEBETEXTE ("+X"/"kommt zu spaet"/"setzt den Treffer", aus stepBuehne()s schwebe())
    // — ueber der gemeinsamen posMap (Fokus-Gefecht UND Mini-Gefechte), weil die Bahn-
    // Positionen (anders als bei Tennis) je Brett UND je Ausfall-/Parade-Phase schwanken.
    for(const f of floats){
      if(f._teilnehmer==null)continue;
      const p=posMap.get(f._teilnehmer); if(!p)continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      ctx.fillText(f.txt,p.x,p.y-34-((1-f.life)*20));
      ctx.globalAlpha=1;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): "Periode beendet" aus dem Duell-Zweig der Enthuellung (stepBuehne() -> duellEnthuellungMelden()),
  // Aufruf dort an derselben Stelle. Kein rr().
  function fechtenEnthuellungPeriode(u,fechtGegner){
    // PERIODE BEENDET (Option 1, dieselbe Stelle): Zwischenstand alle rundenN/3
    // Gaenge, genau das Reissen/Stossen-Zwischenstand-Muster von Gewichtheben
    // (baueHebenDuelle-Kommentar oben), nur mit drei statt zwei Etappen und rein
    // in der Enthuellung/im Feed — `wert()`/`rezept`/die Erfolgskurve oben lesen das
    // nicht. Die letzte Periode bekommt keinen eigenen Beat, dafuer gibt es direkt
    // darunter schon "BRETT ENTSCHIEDEN".
    // NUR EINMAL JE BRETT/PERIODE (Review-Fund PR #928, 14.09.): jedes Brett hat genau
    // eine Seite-0- und eine Seite-1-Haelfte, die unabhaengig durch dieselbe
    // Enthuellungs-Warteschlange laufen -- ohne ein Gate feuerte der Beat zweimal pro
    // Brett/Periode (einmal je Seitenperspektive, Sekundenbruchteile auseinander),
    // inklusive doppeltem Callout-Banner.
    //
    // GEGEN-GATE STATT SEITE-0-GATE (Fix 27.09., Opus-Review): das alte `u.side===0`
    // loeste zwar das Doppel-Feuer-Problem, feuerte dabei aber sofort nach dem Heim-Zug
    // dieser Periode -- BEVOR der Gastfechter seinen eigenen Zug fuer dieselbe Periode
    // geloggt hatte. Die Meldung las dadurch einen veralteten Trefferstand (Beispiel aus
    // der Review: gemeldet "3:2", der wahre Stand in diesem Moment war schon 3:3, weil
    // Krag'Zuls Aktion fuer diese Periode nur noch nicht durchgereicht war). Reine Lese-/
    // Zeitpunkt-Korrektur, KEINE Aenderung an Zaehlweise/RNG: der Beat feuert jetzt erst,
    // wenn der GEGNER diese Periodengrenze ebenfalls schon erreicht hat (`fechtGegner.
    // aktuell` faengt genau das ein) -- das ist zugleich weiterhin das einzige der beiden
    // Seiten-Ereignisse, das feuert (die zuerst ankommende Seite sieht das Gate noch
    // geschlossen, nur die zweite sieht es offen), also weiterhin genau einmal je
    // Brett/Periode, nur jetzt mit dem tatsaechlich vollstaendigen Trefferstand.
    const proPeriode=BB().rundenN/3;
    if((u.aktuell+1)%proPeriode===0&&u.aktuell+1<BB().rundenN){
      const periode=(u.aktuell+1)/proPeriode;
      const gegnerFertig=fechtGegner&&(fechtGegner.aktuell+1)>=periode*proPeriode;
      if(gegnerFertig){
        // Anzeige stabil aus Sicht von Seite 0 aufgebaut, unabhaengig davon, welche
        // Seite hier gerade als zweite ankam und den Beat damit ausgeloest hat --
        // `seite0.treffer`/`seite1.treffer` sind die eigenen, schon fest geloggten
        // Trefferstaende dieser Seiten fuer GENAU diese Periodengrenze (nicht die
        // gerade verarbeitete `u`/`fechtGegner`-Zuordnung, die je nach Seite wechselt).
        const seite0=u.side===0?u:fechtGegner, seite1=u.side===0?fechtGegner:u;
        // KEIN "Vorteil" MEHR IN DIESER ZEILE (30.09., s. duellWorte()-Kommentar
        // oben): Fechten zeigt in der Periodenmeldung nur noch den Trefferstand,
        // denselben Wert, den auch die "BRETT ENTSCHIEDEN"-Meldung und die
        // Wertungstabelle jetzt zeigen.
        // SAMMELBANNER STATT EINZELFEUER (Audit-Punkt 7, Abschnitt 3.4: "zum
        // Periodenende feuern bis zu sechs Banner im selben Tick — nur das letzte ist
        // ueberhaupt sichtbar"). s. fechtPeriodenAnstossen()/fechtPeriodenFlush() oben
        // fuer die volle Begruendung. Im stummen Messpfad (miss-alle-disziplinen.mjs)
        // bricht feed() ohnehin sofort ab (`if(stumm)return;`) -- dort direkt und
        // einzeln wie vor dieser PR aufrufen, damit kein echter Timer ueber das Ende
        // eines stummen Laufs hinaus ueberlebt.
        if(stumm){
          feed(null,"Periode "+periode+" beendet — "+seite0.n+" gegen "+seite1.n+
            ": Treffer "+seite0.treffer+":"+(seite1.treffer||0)+"."
            +fechtPeriodenSatz(seite0,seite1,periode,BB().rundenN),true,undefined,"zwischenstand");
        } else {
          fechtPeriodenAnstossen({periode,seite0,seite1,rundenN:BB().rundenN},BB().jeSeite);
        }
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): Trefferzaehlung aus dem Duell-Zweig der Enthuellung (vorher zwei Abfragen
  // `if(BB().fechten&&...)u.treffer++`), Aufruf dort als `if(BB().fechten)fechtenEnthuellungTreffer(u,r);`. Kein rr().
  function fechtenEnthuellungTreffer(u,r){
    // TREFFERSTAND (Option 2, s. der grosse Kommentar bei BUEHNE_ART.fechten oben):
    // additiv, nur fuer Fechten befuellt, zaehlt jeden erfolgWort-Durchgang genau
    // einmal. Fliesst nirgends in v/u.vorteil/u.summe oder MOTOREN[...].wert() ein —
    // exakt das u.kuehneVersuche-Muster von Gewichtheben, nur live beim Enthuellen
    // hochgezaehlt statt beim Bauen des Duells.
    if(r.ereignis===BB().erfolgWort)u.treffer++;
    // F-F2 -- MENSUR-TREFFER (Paket 3, s. der grosse Kommentar bei `art.fechten` in
    // bauBuehne() oben): eigener, ZUSAETZLICHER Zaehler, bewusst nicht per `else if` an
    // den Zweig direkt darueber gehaengt -- ein Gang kann zugleich ein gelandeter
    // erfolgWort-Treffer UND die Grenzueberschreitung sein, dann zaehlt `u.treffer` beides
    // einzeln, genau wie es `taM`/`tbM` bei der `gefechtSieg`-Berechnung in bauBuehne()
    // schon vorwegnimmt. `r.mensurTreffer` steht bereits vollstaendig fest (bauBuehne()
    // rechnet die ganze Mensur-Simulation vorab durch), hier nur gelesen, kein rr().
    if(r.mensurTreffer)u.treffer++;
  }

  // PHASE 2 SCHRITT 2 (06.12.): die Fechtstaffel-Warteschlange aus bauBuehne(), Aufruf dort als
  // `if(art.fechten){ fechtenStaffelBauen(art,mine,gegner,mineGeordnet,gegnerGeordnet); return; }` an derselben Stelle. Kein rr().
  function fechtenStaffelBauen(art,mine,gegner,mineGeordnet,gegnerGeordnet){
    // F-F1 -- DIE FECHTSTAFFEL (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
    // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt F-F1, Klasse B): das olympische
    // Mannschaftsfechten ist real keine Reihe paralleler Einzelgefechte, sondern eine
    // STAFFEL -- die Gefechte laufen nacheinander auf einer Bahn. Ersetzt fuer Fechten NUR die
    // ENTHUELLUNGSREIHENFOLGE: Gefecht 1 komplett (alle `art.rundenN` Gaenge beider Fechter),
    // dann Gefecht 2, ... statt des generischen "Durchgang 1 aller Bahnen, dann Durchgang
    // 2"-Rhythmus (REIHENFOLGE-Block unten) -- dasselbe Startreihenfolge-Muster, das
    // Eiskunstlauf (E-F1)/Showcase (S-F1) oben schon nutzen (eigener fruehzeitiger `return`,
    // bevor der generische Block greift). `mineGeordnet[i]`/`gegnerGeordnet[i]` (s. Kommentar
    // bei ihrer Definition oben) stehen in Chris'
    // Aufstellungsreihenfolge (Slot 1 zuerst) -- Slot 1 eroeffnet die
    // Staffel, der letzte gesetzte Slot ist der Anker, der real einen Rueckstand noch drehen
    // kann, genau das Drama, das Chris am 22.09. fuer Breaking bestellt hat ("so kann zb ein
    // starker spieler auf slot 6 noch mal richtig aufholen"), hier aber das REALE Format der
    // Sportart, keine Uebertragung.
    //
    // RANGTREUE-NEUTRAL AUS DEMSELBEN GRUND WIE E-F1/S-F1 (Paket 1, s. deren Kommentare oben):
    // `setz()` hat beide `runden[]`-Arrays schon VOLLSTAENDIG vorberechnet, bevor diese Stelle
    // ueberhaupt laeuft -- die Reihenfolge, in der `buehneQueue` sie freigibt, aendert nichts an
    // WAS gewuerfelt wurde oder WIEVIEL rr() verbraucht wurde, nur WANN es sichtbar wird.
    // `u.summe`/`u.vorteil`/`u.verlauf`/`MOTOREN[...].wert()` bleiben bit-identisch --
    // miss-alle-disziplinen.mjs/messe-arena-einfluss.mjs sehen diese Aenderung nicht. GESAMT-
    // DAUER UNVERAENDERT: `buehneQueue` traegt exakt so viele Eintraege wie vorher
    // (`duellBretter*art.rundenN*2`), nur anders sortiert, bei unveraendertem `art.rundenDauer`
    // -- keine Klasse-T-Aenderung, keine Wanduhr-Taktungskonstante wird beruehrt.
    //
    // NUR DIE GLOBALE REIHENFOLGE AENDERT SICH, NICHT DIE BAHN-LOKALE: innerhalb eines
    // Gefechts bleibt die Abfolge a-Gang-r, b-Gang-r, a-Gang-r+1, b-Gang-r+1, ... exakt wie im
    // generischen Block unten -- die Doppelfeuer-Gates weiter unten (vorteilKipptBig,
    // "PERIODE BEENDET", "BRETT ENTSCHIEDEN"), die `gegner.aktuell` gegen `u.aktuell`
    // vergleichen, vergleichen beide Seiten DESSELBEN Gefechts und bleiben deshalb unveraendert
    // korrekt -- veraendert ist nur, WANN das naechste Gefecht ueberhaupt an die Reihe kommt.
    //
    // `mineGeordnet[i]`/`gegnerGeordnet[i]` (nicht `mine[i]`/`gegner[i]`) -- dieselbe
    // Slot-Paarung wie im `art.duell`-Block oben, sonst zeigt die Warteschlange ein anderes
    // Gefecht i, als dort tatsaechlich auf Brett i stand (Chris, 08.11., s. Kommentar bei
    // der Definition von `mineGeordnet` oben).
    buehneQueue=[];
    const duellBretter=Math.min(mine.length,gegner.length);
    for(let i=0;i<duellBretter;i++){
      const a=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[i].n);
      const b=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[i].n);
      for(let r=0;r<art.rundenN;r++){
        if(a)buehneQueue.push(a);
        if(b)buehneQueue.push(b);
      }
    }
    // DAUER NACH KADERGROESSE (30.11.): mehrere Bloecke laufen BLOCKWEISE (Runde 1 auf allen Bahnen, dann Runde 2), nicht Bahn fuer Bahn.
    if(bnBloecke(art)>1)buehneQueue=duellQueueBlockweise(buehneQueue,art);
    duellQueueNacheinander=true;
    buehneBlockGrenzenBauen(art);
    if(fechtPlankeTaktAktiv())buehneAkt=fechtPlankeTakt();   // 22.12.: Iso-Planke (46-10): erst Einsprung und Wort, dann der erste Stoss
    return;
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Brett-Paarung in bauBuehne() gezogen (art.duell, je Brett nach dem Schach-Brettentscheid),
  // Aufruf dort als `if(art.fechten)fechtenGefechtAuswerten(art,a,b);` an derselben Stelle. Das rr() fuer das Los bei
  // Treffergleichstand faellt an derselben Stelle der Zufallsfolge wie vorher.
  function fechtenGefechtAuswerten(art,a,b){
    // F1 -- TREFFER SIND DER STAND (Opus-Konzeptreview Buehnen-Duell, 26.09., Abschnitt
    // 3.3): der Kern-Befund des Reviews war, dass Fechten sich selbst widerspricht -- der
    // ANGEZEIGTE Trefferstand ("Treffer 5:4") entschied nichts, das Gefecht gewann, wer
    // `vorteil` (die interne Punktdifferenz) vorn hatte, und die zaehlte "kommt zu spaet"
    // (`failWort`, kein Treffer) ueber `art.failAbzug` sogar mit. Nachgebildet traf das in
    // 11,4 % aller Gefechte den Fechter mit WENIGER Treffern zum Sieger, in weiteren 17,4 %
    // stand ein Treffergleichstand, den unsichtbare Punkte aufloesten. Im echten
    // Degenfechten IST der Trefferstand das Ergebnis -- das gilt NUR fuer Fechten
    // (`art.fechten`, dieselbe Weiche wie bei `L.treffer=0` oben): Speed-Schach und Tennis
    // teilen sich diese Schleife unveraendert und bleiben bei `vorteil`.
    //
    // `vorteil`/`verlauf` selbst bleiben unangetastet -- sie bleiben die Aktionsqualitaet,
    // der Messwert fuer rho ueber `MOTOREN[bd].wert()` (liest `u.summe`, nicht `vorteil`,
    // s. dortiger Kommentar), und die Tauzieh-Anzeige auf der Bahn. Geaendert ist nur, WELCHE
    // Groesse als Brettsieger zaehlt (`gefechtSieg`, gelesen von updateHudBuehne(),
    // WERTUNG_DUELL(), stepBuehne() und spieleBuehneDuell()).
    //
    // TREFFER AUS DEN VOLLSTAENDIGEN `runden[]` GEZAEHLT, NICHT AUS `u.treffer`: an dieser
    // Stelle (bauBuehne(), vor der Enthuellung) sind beide `runden[]`-Arrays bereits
    // komplett fuer die ganze Bahn durchgerechnet (s. "ALLE DURCHGAENGE SOFORT
    // DURCHRECHNEN"-Kommentar oben in `setz()`), `u.treffer` selbst steht dagegen noch auf 0
    // -- es waechst erst live beim Enthuellen in stepBuehne() (TREFFERSTAND-Kommentar dort).
    // Endstand ist in jedem Fall derselbe: `ta`/`tb` hier sind exakt die Zahl, auf die
    // `u.treffer` am Ende der Enthuellung steht.
    const ta=a.runden.filter(r=>r.ereignis===art.erfolgWort).length;
    const tb=b.runden.filter(r=>r.ereignis===art.erfolgWort).length;
    // F-F2 -- DIE MENSUR, VARIANTE A (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
    // Abschnitt F-F2, Klasse B): Chris' Tauzieh-Auftrag vom 22.09., woertlich "der
    // gewinnende spieler [soll] den anderen immer weiter zurueck draengen", war bisher
    // reine Anzeige -- buehneTauziehVersatz() liest seit F-B2 (Broadcast-Optik-Dokument
    // 27-09, s. dortiger Kommentar bei zeichneFechten()) ohnehin schon die laufende
    // TREFFERDIFFERENZ, nicht mehr `vorteil`. Im echten Degenfechten ist das
    // Zurueckdraengen aber eine REGEL, keine Zierde: wer mit beiden Fuessen die hintere
    // Endlinie ueberschreitet, gibt dem Gegner einen Treffer. `mensur` bildet das nach:
    // ein gedachter Zustand in [-1,+1] (0 = Bahnmitte), der sich JEDEN Gang um die
    // PUNKT-DIFFERENZ dieses einen Gangs verschiebt (dieselbe Groesse, aus der `lauf`
    // oben kumulativ `verlauf[]` bildet -- hier nur nicht kumuliert, sondern je Gang auf
    // FECHTEN_MENSUR_SKALA normiert und bei Grenzueberschreitung auf 0 zurueckgesetzt,
    // wie real nach jedem Treffer). VARIANTE A (Dokument: "ich wuerde mit A anfangen"):
    // liest NUR die bereits fertige Rundenpunkt-Differenz -- kein neuer Attributkanal,
    // Torment traegt dadurch nicht staerker als heute, messe-arena-einfluss.mjs sieht
    // diese Aenderung nicht.
    //
    // NUR IN u.treffer/gefechtSieg, NIE IN u.summe: `a.runden[r].punkte`/
    // `b.runden[r].punkte` werden hier nicht veraendert -- `lauf`/`verlauf` (zwei Zeilen
    // oben) und `wert()` (liest u.summe) bleiben bit-identisch, miss-alle-
    // disziplinen.mjs sieht diese Aenderung ebenfalls nicht. Der Mensur-Treffer ist ein
    // ZUSAETZLICHER Treffer, additiv auf demselben Feld wie ein gewoehnlicher
    // erfolgWort-Treffer (s. TREFFERSTAND-Kommentar bei BUEHNE_ART.fechten oben) --
    // stepBuehne() zaehlt ihn beim Enthuellen in `r.mensurTreffer` getrennt UND
    // zusaetzlich zu `r.ereignis===art.erfolgWort` hoch (s. dortiger Kommentar), damit
    // ein Gang, der beides zugleich ist (ein gelandeter Treffer UND die Grenzueber-
    // schreitung desselben Gangs), auch beide zaehlt -- exakt das hier vorberechnete
    // `taM`/`tbM`.
    let mensur=0, mensurTrefferA=0, mensurTrefferB=0;
    // PLANKE (15.12., Stempel fechtenPlanke, 44-11): statt der Mensur das Wortgefecht und die Front; die Wertung des Bretts sind Durchgaenge, dann Front. Ohne Stempel
    // bleibt dieser Block Zeichen fuer Zeichen wie vorher (kein zusaetzlicher rr()).
    const planke=fechtenPlankeAktiv()?fechtenPlankeAuswerten(art,a,b):null;
    if(!planke){
    for(let r=0;r<art.rundenN;r++){
      const diffGang=(a.runden[r]?a.runden[r].punkte:0)-(b.runden[r]?b.runden[r].punkte:0);
      mensur+=diffGang/FECHTEN_MENSUR_SKALA;
      if(mensur>=1&&!fechtVmAusGang.has(a.runden[r])){ a.runden[r].mensurTreffer=true; mensurTrefferA++; mensur=0; }
      else if(mensur<=-1&&!fechtVmAusGang.has(b.runden[r])){ b.runden[r].mensurTreffer=true; mensurTrefferB++; mensur=0; }
    }
    }
    a.mensurTreffer=mensurTrefferA; b.mensurTreffer=mensurTrefferB;
    // Planke: die Wertungsgroesse je Seite ist (Durchgaenge, Front) als eine Zahl; die Gleichstand-Logik darunter bleibt dieselbe (ein Remis ist ein Remis, das Los faellt wie vorher).
    const taM=planke?planke.dgA*100+Math.max(0,planke.front):ta+mensurTrefferA, tbM=planke?planke.dgB*100+Math.max(0,-planke.front):tb+mensurTrefferB;
    // ECHTE DEGEN-ZUSATZREGEL bei Treffergleichstand (FIE-Prioritaetsminute, Review
    // Abschnitt 3.2 Punkt 5): eine Zusatzminute, Prioritaet per Los, bei ausbleibendem
    // Treffer gewinnt die Seite mit Prioritaet. Die Zusatzminute selbst wird hier nicht
    // extra simuliert (keine weiteren Gaenge, keine weiteren Treffer moeglich) -- das Los
    // FAELLT VORAB, EINMAL JE GEFECHT, wie der reale Muenzwurf vor der Zusatzminute, und
    // entscheidet nur, wenn der Trefferstand danach immer noch gleich steht. `rr()` ruehrt
    // damit die deterministische Formkarten-/Ereignis-Reihenfolge dieses Gefechts nicht an
    // -- alle Punkte/Treffer beider Fechter stehen zu diesem Zeitpunkt schon fest.
    // GELESEN WIRD DER ENDSTAND NACH MENSUR (`taM`/`tbM`), NICHT `ta`/`tb`: die Mensur ist
    // seit F-F2 Teil des echten Trefferstands, der Gleichstand/die Prioritaet muessen
    // denselben Stand lesen wie `gefechtSieg` gleich darunter.
    const gleichstand=taM===tbM;
    // EIN MASS (0b, 28.11.): das Los wird WEITER gezogen (rr()-Reihenfolge und damit jede folgende Ziehung bleiben
    // bit-identisch), entscheidet aber nichts mehr -- Treffergleichstand ist ein Remis dieser Bahn (½ : ½).
    const prioA=gleichstand?rr()<0.5:null;
    const prioZaehlt=!einMassNeu();
    a.gefechtSieg=taM>tbM||(prioZaehlt&&prioA===true);
    b.gefechtSieg=tbM>taM||(prioZaehlt&&prioA===false);
    a.gefechtRemis=b.gefechtRemis=gleichstand&&!prioZaehlt;
    // NUR BEI TATSAECHLICHEM TREFFERGLEICHSTAND gesetzt (sonst bliebe `prioA` `null` und
    // beide Seiten straeflich auf `false` stehen) -- die Ticker-/Tabellen-Texte lesen
    // dieses Feld, um "Sieg nach Prioritaet" nur zu zeigen, wenn es auch einen Losentscheid
    // gab, nicht bei jedem gewoehnlichen Sieg nach mehr Treffern.
    a.gefechtGleichstand=gleichstand; b.gefechtGleichstand=gleichstand;
    a.prioritaet=prioZaehlt&&prioA===true; b.prioritaet=prioZaehlt&&prioA===false;
    fechtVmGefecht(art,a,b);   // 44-12: Vorfall je Verletztem, ohne Plan nichts
  }


