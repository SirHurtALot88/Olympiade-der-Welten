  // =====================================================================================
  // CLIMBING-FORMAT "CANYON" (Bau 18.11., Mockup + Konzept docs/design/climbing-neu-18-11.md,
  // Bau-Dokument docs/design/climbing-canyon-bau-18-11.md). Chris' Freigabe vom 18.11.: neues
  // Format NEBEN dem Standard hinter dem Schalter `BAHN_FLAGS.climbingFormat==="canyon"`, der
  // Standard bleibt bit-identisch (Fingerabdruck GESAMT unveraendert).
  //
  // Die Wand ist ein ORT (Weltkoordinaten 1584 x 600, dieselben wie im Mockup): Einstiegswand
  // (oder Kamin fuer Technik-Seilschaften), Quergang am Band, Engstelle (Felsbloecke, immer nur
  // einer, "obenrum" als Ausweichlinie), Gabelung in drei Wege (Kraft: Dach + Lippe, Technik:
  // Kamin + Seilbruecke, Ausdauer: Band + Flanke + Leiter), Gipfelgrat, Glocke.
  //
  // WERTUNG: je Kletterer die eigene Glockenzeit (`u.fertig`) wie im Standard -- MOTOREN.climbing
  // .wert(), bahnRangliste() und bahnTeamstand() bleiben unveraendert (PM-Entscheidung zu Frage
  // 8: Einzelwertung ist die Basis, Teampunkte aus der bestehenden Rang-Logik). Seilschaften und
  // "Seilschaft oben" sind Anzeige und Interaktion, keine zweite Wertung.
  //
  // ZUSTAND: alles Canyon-Eigene liegt in `CANYON` (modulweit, gesichert/zurueckgesetzt ueber
  // bahnAnzeigeSichern()); an den Laeufern werden nur die vorhandenen Felder `pos`, `hoch`,
  // `fertig`, `reserve`, `leer` geschrieben, die jede Bahn ohnehin traegt.
  //
  // Tempo ist WELT-Zeit: der Motor rechnet mit dtw = dt * CANYON_P.tempo (die Konstanten stammen
  // aus der Schau-Simulation des Mockups und sind dort in "Mockup-Sekunden" gedacht); rennT und
  // u.fertig bleiben Simulationssekunden wie bei jeder Bahn.
  // =====================================================================================
  const CANYON_WELT={B:1584, H:600, BAND:352, BODEN:588, GIPFEL:{x:1338,y:14}};
  const CANYON_WEG_NAME={kraft:"Kraftweg", technik:"Technikweg", ausdauer:"Ausdauerweg"};
  // Kalibrierwerte (Messrunde docs/design/climbing-canyon-bau-18-11.md Abschnitt 4). Ueber
  // window.__arena.canyonParameter() fuer Messskripte veraenderbar, im Spiel fest.
  const CANYON_P_STANDARD={
    tempo:3.0,                 // Welt-Sekunden je Simulationssekunde
    sockel:0.25, spanne:1.30,  // v = basis * (sockel + spanne * Kanal/100); Spanne traegt die Rangtreue
    formStreu:0.03,            // Tagesform je Kletterer +-3 %
    basis:{boden:60,wand:25,kamin:23,band:44,block:34,dach:31,lippe:28,grat:40,bruecke:26,leiter:36,abstieg:40},
    // TEMPO-STELLEN (boden, band, block, grat) tragen Zug/Umsetzen/Ausdauertempo; KLETTER-STELLEN
    // (wand, kamin, dach, lippe, leiter, bruecke) tragen Kraftausdauer/Griff/Kraftzug/Zaehigkeit/Kopf
    // und das Wegprofil -- Tempo zaehlt dort nicht (Chris 18.11.: "schnelligkeit und agilitaet hilft
    // ... heisst nicht zwangsweise dass man dann schneller klettert").
    mix:{
      boden:  {ANTRITT:.5, WENDIGKEIT:.25, ENDTEMPO:.25},
      band:   {ENDTEMPO:.3, ANTRITT:.3, WENDIGKEIT:.25, TECHNIK:.15},
      block:  {WENDIGKEIT:.5, ANTRITT:.3, ENDTEMPO:.2},
      grat:   {ENDTEMPO:.45, ANTRITT:.3, WENDIGKEIT:.25},
      wand:   {STEHEN:.3, ROBUST:.25, TECHNIK:.15, WUCHT:.15, GLEICHGEWICHT:.15},
      kamin:  {TECHNIK:.4, GLEICHGEWICHT:.2, STEHEN:.2, ROBUST:.2},
      dach:   {WUCHT:.45, STEHEN:.3, ROBUST:.25},
      lippe:  {WUCHT:.5, STEHEN:.3, GLEICHGEWICHT:.2},
      bruecke:{GLEICHGEWICHT:.45, TECHNIK:.35, STEHEN:.2},
      leiter: {STEHEN:.4, ROBUST:.4, GLEICHGEWICHT:.2},
      abstieg:{GLEICHGEWICHT:.4, ROBUST:.3, STEHEN:.3}   // nur die lange Route (Abseilen zwischen den Gebieten)
    },
    ausdauerMix:{ROBUST:.4, STEHEN:.35, ENDTEMPO:.25},   // Puste-Zehrung (1,5 - Ausdauer/100)
    zehr:{boden:0,wand:.030,kamin:.012,band:.011,block:.03,dach:.062,lippe:.058,grat:.008,bruecke:.006,leiter:.030,abstieg:-.05},   // abstieg < 0: Abseilen erholt
    leerAb:0.3, leerBoden:0.5,                           // unter 30 % Puste langsamer, bis 50 %
    rastRate:0.135,
    rast:[{x:470,schwelle:.52,auf:.8},{x:1180,schwelle:.50,auf:.8,kraftSchwelle:.86,kraftAuf:.97}],
    buchten:[[440,690],[1000,1160],[1220,1480]],
    // Wegprofil: welcher Kanal entscheidet, welcher Weg zu einer Seilschaft passt.
    wegProfil:{kraft:{WUCHT:1}, technik:{TECHNIK:.5,GLEICHGEWICHT:.5}, ausdauer:{STEHEN:.5,ROBUST:.5}},
    // Kalibrierung R2 (Messrunde 18.11., n=96 x 5 Kader): gleiche Eignung = gleiche Zeit je Weg innerhalb
    // +-2 % (gemessen Kraft +0,7 %, Technik +1,0 %, Ausdauer -1,7 %). Wirkt nur auf die Kletter-Stellen
    // hinter der Gabel (die Kanten mit `weg`).
    wegFaktor:{kraft:0.96, technik:1.10, ausdauer:0.92},
    kaminStart:true, kaminFaktor:1,
    planGewicht:0.5,                                      // Rennplan: Tempo gegen Puste
    // SEILSCHAFT-HILFE (R9). "aus" | "gedeckelt" | "voll" (Mockup-Werte).
    hilfe:"gedeckelt",
    hilfeVoll:    {zugPause:1.4, zugSchub:1.8, zugFaktor:1.9, zugMax:3, zugCd:9, schiebSchub:1.5, schiebCd:6, schubZehr:.5},
    hilfeGedeckelt:{zugPause:1.0, zugSchub:1.0, zugFaktor:1.5, zugMax:2, zugCd:12, schiebSchub:0.8, schiebCd:9, schubZehr:.7},
    // RANGELN (Chris 18.11.: "geht mehrfach aber kostet ausdauer"): beliebig oft, jedes Mal teurer.
    rangeln:true, rangelPuste:.05, rangelEskal:.6, rangelVerlierer:1.2, rangelGewinner:0.6,
    rangelPaarCd:6, rangelVorn:4, rangelWuerfel:16,
    // PROBEN und Zwischenfaelle (R4): an Kanal und Puste gebunden, gedeckelt.
    lippeBasis:.74, lippePause:1.6, brueckeBasis:.62, brueckePause:1.1,
    fehlgriffBasis:.50, fehlgriffPause:1.0, sturzPause:2.0, sturzRueck:28,
    wechselPause:0.6, wechselLeer:0.22,
    // ABSTAENDE (Welt-Pixel): Folgeabstand und Halt hinter dem Vordermann, Einstieg in den naechsten
    // Abschnitt (Band / Wand-Kamin-Leiter); Wartedeckel am Band (W2) in Welt-Sekunden.
    folge:18, stopp:14, eintrittBand:12, eintritt:14, warteDeckel:0.4, engDeckel:0.3,
    deckelSek:80              // Sicherheitsdeckel in Simulationssekunden (danach Hochrechnung)
  };
  let CANYON_P=JSON.parse(JSON.stringify(CANYON_P_STANDARD));
  let canyonLetzteMessung=null;   // Messwerte des zuletzt beendeten Canyon-Rennens (nur Mess-/Testzugriff)

  function canyonSeg(ax,ay,bx,by,typ,o){
    const s={ax,ay,bx,by,typ,len:Math.hypot(bx-ax,by-ay),id:typ==="band"?"band":ax+","+ay+">"+bx+","+by};
    if(o)Object.assign(s,o);
    return s;
  }
  // LANGE ROUTE (30.11., docs/design/climbing-lange-route-30-11.md): drei Gebiete (Canyon, Eisfall, Halle) nebeneinander. Gebiet g liegt in
  // der Motor-Welt um g*DX nach rechts, im Bild um g*IX (Wand 792 + Luecke 100). Zwischen den Gebieten: Seilbruecke oben ueber die Luecke,
  // dann Abseilen an der linken Kante des naechsten Gebiets (erholt die Puste), dann Anlauf zur eigenen Linie. Gebiet 0 ist die
  // Canyon-Wand wie bisher; die Gebiete 1 und 2 spiegeln ihren Aufbau (Band, Engstelle, Gabelung in drei Wege, Grat) auf eigener Wand.
  const CANYON_LANG={DX:1700, IX:892, N:3, bruekLen:330, abseilLen:440};
  const CANYON_GEBIET_NAME=["Canyon","Eisfall","Halle"];
  // Startlinie eines Kletterers in den Gebieten 2 und 3 (Motor-x im Gebiet): Kamin links, Wand rechts, jeder eine eigene Linie.
  const canyonLaneSx=(K,kamin)=>kamin?228+K.laneIdx*Math.min(22,110/Math.max(1,K.laneN-1)):405+K.laneIdx*Math.min(30,300/Math.max(1,K.laneN-1));
  function canyonKopf(K,g,weg){
    g=g||0;
    const {BAND,BODEN}=CANYON_WELT, P=[], mx=g*CANYON_LANG.DX, g1=g>0;
    const mk=(n)=>g1?undefined:n, o=(x)=>Object.assign(x,g1?{gs:g}:{});
    const kamin=g1?(CANYON_P.kaminStart&&weg==="technik"):K.kamin;
    const sx=g1?canyonLaneSx(K,kamin):K.sx;
    // Gebiete 2 und 3: Abseilen bis zum Boden, Anlauf zur eigenen Linie, Einstieg (Wand oder Kamin) wie im Canyon.
    if(g1)P.push(canyonSeg(mx+200,BODEN,mx+(kamin?342:sx),BODEN,"boden",{ueb:1,gs:g}));
    if(kamin){
      if(!g1)P.push(canyonSeg(sx,BODEN,342,BODEN,"boden"));
      P.push(canyonSeg(mx+342,BODEN,mx+346,BAND,"kamin",o({marke:mk("band"),kaminStart:true})));
      P.push(canyonSeg(mx+346,BAND,mx+720,BAND,"band",o({})));
    } else {
      P.push(canyonSeg(mx+sx,BODEN,mx+sx,BAND,"wand",o({crux:.5,marke:mk("band")})));
      P.push(canyonSeg(mx+sx,BAND,mx+720,BAND,"band",o({})));
    }
    P.push(canyonSeg(mx+720,BAND,mx+762,318,"block",o({eng:g+1})));
    P.push(canyonSeg(mx+762,318,mx+802,BAND,"block",o({marke:mk("eng")})));
    P.push(canyonSeg(mx+802,BAND,mx+915,BAND,"band",o(g1?{}:{gabel:1})));
    return P;
  }
  function canyonSchwanzG(weg,g){
    const {BAND,GIPFEL}=CANYON_WELT, P=[], mx=g*CANYON_LANG.DX, g1=g>0, w={weg};
    const mk=(n)=>g1?undefined:n, o=(x)=>Object.assign(x,g1?{gs:g}:{});
    const sg=(ax,ay,bx,by,typ,opt)=>canyonSeg(mx+ax,ay,mx+bx,by,typ,o(opt||{}));
    if(weg==="kraft"){
      P.push(sg(915,BAND,1180,BAND,"band",g1?{}:{nische:1}));
      P.push(sg(1180,BAND,1180,228,"wand",w));
      P.push(sg(1180,228,1014,206,"dach",w));
      P.push(sg(1014,206,998,150,"lippe",{probe:"lippe",weg}));
      P.push(sg(998,150,1040,84,"lippe",w));
      P.push(sg(1040,84,1075,60,"grat",{marke:mk("grat")}));
    } else if(weg==="technik"){
      P.push(sg(915,BAND,911,205,"kamin",g1?{weg}:{schluessel:1,weg}));
      P.push(sg(911,205,915,104,"kamin",w));
      P.push(sg(915,104,886,52,"wand",w));
      P.push(sg(886,52,1062,58,"bruecke",{probe:"bruecke",weg}));
      P.push(sg(1062,58,1075,60,"grat",{marke:mk("grat")}));
    } else {
      P.push(sg(915,BAND,1512,BAND,"band"));
      P.push(sg(1512,BAND,1516,186,"wand",g1?{weg}:{schluessel:1,weg}));
      P.push(sg(1516,186,1512,64,"leiter",w));
      P.push(sg(1512,64,1420,34,"grat",{marke:mk("grat")}));
      P.push(sg(1420,34,GIPFEL.x+10,GIPFEL.y,"grat"));
    }
    if(weg!=="ausdauer"){
      P.push(sg(1075,60,1200,46,"grat"));
      P.push(sg(1200,46,GIPFEL.x-10,GIPFEL.y,"grat"));
    }
    // Dach und Lippe sind die Schluesselstelle des Kraftwegs (fuer den Wegwechsel an der Gabel).
    if(!g1)for(const q of P)if(weg==="kraft"&&(q.typ==="dach"||q.typ==="lippe"))q.schluessel=1;
    return P;
  }
  // Uebergang zum Gebiet g: Seilbruecke oben (Gleichgewichtsprobe), dann Abseilen an der linken Kante bis zum Boden.
  function canyonUebergang(letzt,g){
    const {BODEN}=CANYON_WELT, mx=g*CANYON_LANG.DX;
    return [canyonSeg(letzt.bx,letzt.by,mx+200,40,"bruecke",{probe:"bruecke",ueb:1,reset:1,gs:g,len:CANYON_LANG.bruekLen,marke:"bruecke"+g}),
      canyonSeg(mx+200,40,mx+200,BODEN,"abstieg",{ueb:1,gs:g,len:CANYON_LANG.abseilLen,marke:"geb"+(g+1)})];
  }
  function canyonSchwanz(weg,K){
    let P=canyonSchwanzG(weg,0);
    if(bahnCanyonLang&&K)for(let g=1;g<CANYON_LANG.N;g++)
      P=P.concat(canyonUebergang(P[P.length-1],g),canyonKopf(K,g,weg),canyonSchwanzG(weg,g));
    return P;
  }
  function canyonVermessen(K){
    const P=K.pfad; K.gesamt=0;
    for(let i=0;i<P.length;i++){
      P[i].vor=K.gesamt; K.gesamt+=P[i].len;
      if(P[i].typ==="lippe"){
        const e=P[i-1].typ==="lippe";
        P[i].lip0=e?P[i-1].len:0;
        P[i].lipG=e?P[i-1].len+P[i].len:P[i].len+(P[i+1]?P[i+1].len:0);
      }
    }
  }
  const canyonGabelIdx=(K)=>{ for(let i=0;i<K.pfad.length;i++)if(K.pfad[i].gabel)return i; return 99; };
  // \`diagPlus\` (nur Messung, s. scripts/miss-climbing-canyon.mjs --empfindlichkeit): hebt einen Sub-Skill
  // fuer die Kletterer der Seite 0 an, um zu messen, wie stark er die Zeit traegt. Im Spiel nie gesetzt.
  const canyonSk=(u,k)=>(u[k]||0)+((CANYON_P.diagPlus&&u.seite===0&&CANYON_P.diagPlus[k])||0);
  const canyonKanal=(u,mix)=>{ let a=0; for(const k in mix)a+=mix[k]*canyonSk(u,k); return a; };
  const canyonInBucht=(x)=>{ const lx=x>=CANYON_LANG.DX?x-Math.floor(x/CANYON_LANG.DX)*CANYON_LANG.DX:x; return CANYON_P.buchten.some(b=>lx>=b[0]&&lx<=b[1]); };
  // Rastpunkte der Route: kurz = die zwei am Band; lang = diese zwei in jedem der drei Gebiete (Schluessel `ri` je Punkt und Gebiet).
  const canyonRastListe=()=>{ const L=[], n=bahnCanyonLang?CANYON_LANG.N:1;
    for(let g=0;g<n;g++)CANYON_P.rast.forEach((R,r)=>L.push({R,r,x:R.x+g*CANYON_LANG.DX,ri:g*2+r})); return L; };

  // SEILSCHAFTEN AUS DER EINSATZLISTE (Chris 18.11., Frage 9: "die slots in der einsatzliste"):
  // benachbarte Slots eines Teams bilden eine Seilschaft. 6 -> 2+2+2, 5 -> 3+2, 4 -> 2+2,
  // 3 -> 3, 2 -> 2, 1 -> allein. Keine zusaetzliche Oberflaeche.
  function canyonSeilGroessen(n){
    if(n>=6){ const g=[]; let r=n; while(r>0){ const k=(r===3||r===5)?3:2; g.push(Math.min(k,r)); r-=Math.min(k,r); } return g; }
    return ({5:[3,2],4:[2,2],3:[3],2:[2],1:[1]})[n]||[];
  }
  function canyonSlotReihe(liste){
    const sl=slotsVon(bahnDisc);
    const idx=liste.map(u=>sl.findIndex(s=>s.id===(place[u.n]&&place[u.n].d===bahnDisc&&place[u.n].slot)));
    if(idx.some(i=>i<0)||new Set(idx).size!==idx.length)return liste;   // ohne saubere Slots: Aufstellungsreihenfolge
    return liste.map((u,i)=>({u,i:idx[i]})).sort((a,b)=>a.i-b.i).map(x=>x.u);
  }

  function baueCanyon(){
    const P=CANYON_P, {BODEN}=CANYON_WELT;
    canyonLetzteMessung=null;
    const Z={t:0, K:new Map(), S:[], ereignisse:[], fertig:0, seilFertig:0, duelle:{},
      warteJetzt:0, warteMax:0, warteDreiSek:0, warteVierSek:0, laengste:0, letzterCallout:-9, warteOrt:{},
      zaehler:{rangeln:0,abgeblockt:0,zieht:0,schiebt:0,vorstieg:0,aussen:0,obenrum:0,wechsel:0,rutsch:0,sturz:0,wanken:0,fehlgriff:0,rast:0}};
    CANYON=Z;
    // Seilschaften je Seite aus der Slot-Reihenfolge
    const seiten=[...new Set(LAEUFER.map(u=>u.seite))].sort((a,b)=>a-b);
    for(const s of seiten){
      const reihe=canyonSlotReihe(LAEUFER.filter(u=>u.seite===s));
      let i=0, nr=1;
      for(const g of canyonSeilGroessen(reihe.length)){
        Z.S.push({seite:s, nr:nr++, m:reihe.slice(i,i+g), weg:null, ziel:null, hilfen:0, umgeplant:false});
        i+=g;
      }
    }
    // WEGWAHL aus dem Sub-Skill-Profil (Frage 3: "aus dem Profil, ingame anpassbar"): je Seite
    // werden die Seilschaften so auf die drei Wege verteilt, dass die Summe der Profilwerte am
    // groessten ist (verschiedene Wege, solange es nicht mehr Seilschaften als Wege gibt).
    const wege=["kraft","technik","ausdauer"];
    const passt=(S,w)=>S.m.reduce((a,u)=>a+canyonKanal(u,P.wegProfil[w]),0)/Math.max(1,S.m.length);
    for(const s of seiten){
      const SS=Z.S.filter(S=>S.seite===s);
      let best=null, bestW=-1e9;
      const versuch=(i,frei,wahl,summe)=>{
        if(i===SS.length){ if(summe>bestW){bestW=summe; best=wahl.slice();} return; }
        const kandidaten=frei.length?frei:wege;
        for(const w of kandidaten){ wahl.push(w); versuch(i+1,frei.filter(x=>x!==w),wahl,summe+passt(SS[i],w)); wahl.pop(); }
      };
      versuch(0,wege,[],0);
      SS.forEach((S,i)=>{ S.weg=best[i]; });
    }
    // Startplaetze: Kamin-Seilschaften links vor dem Kamin, alle anderen je eine Linie an der
    // Einstiegswand, Seilschaftspartner nebeneinander, Teams abwechselnd.
    const wandListe=[], kaminListe=[];
    const reihum=[...Z.S].sort((a,b)=>a.nr-b.nr||a.seite-b.seite);
    for(const S of reihum)for(const u of S.m)((P.kaminStart&&S.weg==="technik")?kaminListe:wandListe).push(u);
    const wandAbst=Math.min(30,300/Math.max(1,wandListe.length-1));
    const kaminAbst=Math.min(22,110/Math.max(1,kaminListe.length-1));
    wandListe.forEach((u,i)=>{ Z.K.set(u.id,{sx:405+i*wandAbst, kamin:false}); });
    kaminListe.forEach((u,i)=>{ Z.K.set(u.id,{sx:228+i*kaminAbst, kamin:true}); });
    // Linie je Kletterer in den Gebieten 2 und 3 (lange Route): Reihenfolge der Startaufstellung
    { const alleK=[...wandListe,...kaminListe]; alleK.forEach((u,i)=>{ const K=Z.K.get(u.id); K.laneIdx=i; K.laneN=alleK.length; }); }
    for(const S of Z.S)S.m.forEach((u,k)=>{
      const K=Z.K.get(u.id);
      Object.assign(K,{u, seil:S, weg:S.weg, eigen:wege.reduce((b,w)=>canyonKanal(u,P.wegProfil[w])>canyonKanal(u,P.wegProfil[b])?w:b,"ausdauer"),
        partner:S.m.filter((o,j)=>Math.abs(j-k)===1),
        form:1+(rr()-0.5)*2*P.formStreu, si:0, d:0, res:1, pause:0, zustand:"los", aussen:null, aussenFrei:false,
        vorstieg:false, ziel:null, splits:{}, versuche:0, x:K.sx, y:BODEN, wartet:false, schritt:0, schub:0,
        schiebt:0, hilfeCd:0, zuege:0, rangelN:0, warteLauf:0, warteSumme:0, engWarte:0, gegner:null,
        nachRangel:null, rasten:{}, gegeben:0, bekommen:0, gewechselt:0, obenrum:false, wegStart:S.weg});
      K.pfad=canyonKopf(K,0,K.weg).concat(canyonSchwanz(K.weg,K)); canyonVermessen(K);
    });
    for(const u of LAEUFER){ u.pos=0; u.hoch=0; }
  }

  function canyonAnteil(K){ if(K.ziel!=null)return 1; const s=K.pfad[Math.min(K.si,K.pfad.length-1)]; return Math.max(0,Math.min(1,(s.vor+K.d)/K.gesamt)); }
  function canyonOrt(K){
    const s=K.pfad[Math.min(K.si,K.pfad.length-1)], f=s.len?K.d/s.len:1;
    K.x=s.ax+(s.bx-s.ax)*f; K.y=s.ay+(s.by-s.ay)*f;
  }
  const canyonLage=(K)=>{ const s=K.pfad[K.si]; return s.typ==="band"?K.x:K.d; };
  function canyonTempo(K,s){
    const P=CANYON_P, u=K.u;
    const planT=canyonAnteil(K)>=(u.ab??0)?1:(u.tempo||1);
    let v=P.basis[s.typ]*(P.sockel+P.spanne*canyonKanal(u,P.mix[s.typ])/100)*K.form
      *(s.weg?(P.wegFaktor[s.weg]||1):1)*(s.kaminStart?P.kaminFaktor:1)
      *(1+P.planGewicht*(planT-0.93));
    if(K.res<P.leerAb)v*=P.leerBoden+(1-P.leerBoden)*K.res/P.leerAb;
    return Math.max(1,v);
  }
  function canyonMelde(typ,K,text,gross,m){
    const e={t:rennT, typ, id:K.u.id, seite:K.u.seite, x:K.x, y:K.y, text, gross:gross||"", m:m?m.u.id:-1};
    CANYON.ereignisse.push(e);
    if(stumm)return;
    // Verlauf (Ticker) fuer alles Spielrelevante, Einblender nur fuer die grossen Momente --
    // gedrosselt, damit nicht zwei Einblender uebereinander liegen.
    if(gross){
      feedEreignis(K.u.seite,text,true);
      if(rennT-CANYON.letzterCallout>1.2){ CANYON.letzterCallout=rennT; try{ callout(text,null,gross,K.u.seite); }catch(err){} }
    } else feedRoutine(K.u.seite,text);
  }
  function canyonObenrum(K){
    const {BAND}=CANYON_WELT, mx=K.pfad[K.si].bx-720, g1=mx>0, gx=g1?{gs:Math.round(mx/CANYON_LANG.DX)}:{};
    K.pfad.splice(K.si+1,3,canyonSeg(mx+720,BAND,mx+738,296,"wand",gx),canyonSeg(mx+738,296,mx+808,296,"block",gx),
      canyonSeg(mx+808,296,mx+828,BAND,"wand",g1?gx:{marke:"eng"}),canyonSeg(mx+828,BAND,mx+915,BAND,"band",g1?gx:{gabel:1}));
    canyonVermessen(K); K.obenrum=true; CANYON.zaehler.obenrum++;
  }
  function canyonUmplanen(K,weg,grund){
    // WEGWECHSEL (Chris 18.11., Antwort 3: "spieler koennen ingame adjusten und eine andere route
    // waehlen"): an der Gabel die ganze Seilschaft (wer die Gabel noch nicht passiert hat), an der
    // Rastnische des Kraftwegs der einzelne Kletterer. Kostet eine kurze Pause.
    const alt=K.weg;
    const betroffen=grund==="leer"?[K]:K.seil.m.map(u=>CANYON.K.get(u.id)).filter(k=>k===K||(k.ziel==null&&k.si<=canyonGabelIdx(k)));
    for(const k of betroffen){
      if(grund==="leer"){
        // an der Nische: das Band laeuft zur Flanke weiter
        k.pfad=k.pfad.slice(0,k.si).concat(canyonSchwanz("ausdauer",k));
        k.pfad[k.si]=canyonSeg(k.x,CANYON_WELT.BAND,1512,CANYON_WELT.BAND,"band");
        k.d=0;
      } else {
        const gi=canyonGabelIdx(k);
        k.pfad=k.pfad.slice(0,gi+1).concat(canyonSchwanz(weg,k));
      }
      canyonVermessen(k); k.weg=weg; k.gewechselt++;
    }
    if(grund!=="leer"){ K.seil.weg=weg; K.seil.umgeplant=true; }
    K.pause=Math.max(K.pause,CANYON_P.wechselPause); K.zustand="umplan";
    CANYON.zaehler.wechsel++;
    canyonMelde("umplan",K,grund==="leer"
      ? K.u.n+" ist leer gepumpt — nimmt statt des Dachs den "+CANYON_WEG_NAME[weg]
      : "Seilschaft von "+K.u.n+" weicht aus: "+CANYON_WEG_NAME[weg]+" statt "+CANYON_WEG_NAME[alt]+" (Schlüsselstelle belegt)","WEG GEWECHSELT");
  }

  function stepClimbingCanyon(dt){
    if(done)return;
    rennT+=dt;
    const P=CANYON_P, Z=CANYON, dtw=dt*P.tempo;
    Z.t+=dtw;
    const H=P.hilfe==="voll"?P.hilfeVoll:P.hilfeGedeckelt, hilfeAn=P.hilfe!=="aus";
    const alle=LAEUFER.map(u=>Z.K.get(u.id));
    let wj=0;
    for(const K of alle){
      const u=K.u;
      if(K.ziel!=null)continue;
      if(K.hilfeCd>0)K.hilfeCd-=dtw;
      if(K.schiebt>0)K.schiebt-=dtw;
      if(K.pause>0){
        K.pause-=dtw;
        if(K.zustand==="rast")K.res=Math.min(1,K.res+dtw*P.rastRate);
        if(K.pause<=0){
          if(K.zustand==="sturz")K.d=Math.max(0,K.d-P.sturzRueck);
          if(K.nachRangel){ K.aussen=K.nachRangel; K.aussenFrei=true; K.vorstieg=false; K.nachRangel=null; }
          K.zustand="los";
        }
        canyonOrt(K); continue;
      }
      let s=K.pfad[K.si], v=canyonTempo(K,s), zehr=P.zehr[s.typ];
      if(K.schub>0){ K.schub-=dtw; v*=H.zugFaktor; zehr*=H.schubZehr; }
      K.wartet=false;
      // ---- SEILSCHAFT: hochziehen (Vorsteiger) und anschieben (Hintermann) ----
      if(hilfeAn&&K.hilfeCd<=0&&Z.t>5)for(const pu of K.partner){
        const p=Z.K.get(pu.id);
        if(p.ziel!=null||p.pause>0||p.schub>0)continue;
        const ps=p.pfad[p.si], dist=Math.hypot(K.x-p.x,K.y-p.y), vorn=canyonAnteil(K)>canyonAnteil(p);
        const kletter=ps.typ==="wand"||ps.typ==="kamin"||ps.typ==="dach"||ps.typ==="lippe"||ps.typ==="leiter";
        if(vorn&&dist>100&&K.zuege<H.zugMax&&kletter&&K.res>.22&&s.typ!=="dach"&&s.typ!=="lippe"&&s.typ!=="bruecke"){
          K.pause=H.zugPause; K.zustand="zieht"; K.res=Math.max(.05,K.res-.05); p.schub=H.zugSchub; K.hilfeCd=H.zugCd;
          K.zuege++; K.gegeben++; p.bekommen++; K.seil.hilfen++; Z.zaehler.zieht++;
          canyonMelde("zieht",K,K.u.n+" zieht "+p.u.n+" am Seil hoch","ZIEHT HOCH!",p);
          break;
        }
        if(!vorn&&dist<34&&ps.id===s.id&&ps.typ!=="grat"&&ps.typ!=="boden"&&canyonTempo(K,ps)>canyonTempo(p,ps)*1.07
           &&K.res>.4&&!p.aussen&&!K.aussen){
          K.res=Math.max(.05,K.res-.04); p.schub=H.schiebSchub; K.schiebt=1.3; K.hilfeCd=H.schiebCd;
          K.gegeben++; p.bekommen++; K.seil.hilfen++; Z.zaehler.schiebt++;
          canyonMelde("schiebt",K,K.u.n+" schiebt "+p.u.n+" an",K.seil.hilfen===1?"ANGESCHOBEN!":"",p);
          break;
        }
      }
      if(K.pause>0){ canyonOrt(K); continue; }
      const istPartner=(o)=>K.partner.includes(o.u);
      if(hilfeAn&&K.partner.some(pu=>{ const p=Z.K.get(pu.id); return p.ziel==null&&canyonAnteil(p)>canyonAnteil(K); }))zehr*=.85; // Nachstieg am Seil
      // ---- Abstand auf geteilten Abschnitten; Ueberholen in den Buchten; sonst Rangeln ----
      let vorn=null, luecke=1e9;
      for(const o of alle){
        if(o===K||o.ziel!=null||o.zustand==="rast"||o.aussen)continue;
        if(o.pfad[o.si].id!==s.id)continue;
        const g=canyonLage(o)-canyonLage(K);
        if((g>0&&g<luecke)||(g===0&&o.u.id<K.u.id&&luecke>0)){ luecke=g; vorn=o; }
      }
      if(K.aussen){
        const a=K.aussen;
        if(s.typ!=="band"||a.ziel!=null||a.pfad[a.si].typ!=="band"||K.x>a.x+28||(!K.aussenFrei&&!canyonInBucht(K.x+6))){
          K.aussen=null; K.aussenFrei=false; K.vorstieg=false;
        } else { if(!K.vorstieg)zehr*=2.4; v*=1.04; }
      }
      if(s.typ==="grat"||s.typ==="boden"||s.ueb||s.typ==="abstieg")vorn=null;   // Tempo-Stellen ohne Stau (W5); Uebergaenge der langen Route auch
      if(!K.aussen&&vorn&&luecke<P.folge){
        const vv=vorn.pause>0?0:canyonTempo(vorn,vorn.pfad[vorn.si]);
        const bucht=s.typ==="band"&&canyonInBucht(K.x)&&canyonInBucht(K.x+60);
        const paar=Math.min(K.u.id,vorn.u.id)+"-"+Math.max(K.u.id,vorn.u.id);
        const kosten=P.rangelPuste*(1+P.rangelEskal*K.rangelN);
        if(istPartner(vorn)&&bucht&&K.res>vorn.res+.18&&vorn.pause<=0){
          K.aussen=vorn; K.vorstieg=true; Z.zaehler.vorstieg++;
          canyonMelde("vorstieg",K,K.u.n+" übernimmt den Vorstieg von "+vorn.u.n);
        } else if(!istPartner(vorn)&&bucht&&((vorn.u.seite!==u.seite&&v>vv*1.10&&K.res>.34)||(vorn.pause>.6&&K.res>.25))){
          K.aussen=vorn; K.vorstieg=false; Z.zaehler.aussen++;
          canyonMelde("ueberholt",K,K.u.n+" hangelt außen an "+vorn.u.n+" vorbei",vorn.u.seite!==u.seite?"AUSSEN VORBEI!":"",vorn);
        } else if(P.rangeln&&s.typ==="band"&&!bucht&&vorn.u.seite!==u.seite&&vorn.pause<=0&&!vorn.wartet&&v>vv*1.06
                  &&Z.t>9&&(Z.duelle[paar]==null||Z.t-Z.duelle[paar]>P.rangelPaarCd)&&K.res>kosten+.1){
          // RANGELN: Kraftzug (WUCHT) und Kopf (GLEICHGEWICHT) entscheiden, beide zahlen Puste,
          // der Angreifer jedes weitere Mal mehr (Chris 18.11.: "geht mehrfach aber kostet ausdauer").
          Z.duelle[paar]=Z.t; K.rangelN++; vorn.rangelN++; K.gegner=vorn; vorn.gegner=K;
          const pc=.6*canyonSk(K.u,"WUCHT")+.4*canyonSk(K.u,"GLEICHGEWICHT")+rr()*P.rangelWuerfel;
          const po=.6*canyonSk(vorn.u,"WUCHT")+.4*canyonSk(vorn.u,"GLEICHGEWICHT")+rr()*P.rangelWuerfel+P.rangelVorn;
          K.res=Math.max(.05,K.res-kosten); vorn.res=Math.max(.05,vorn.res-P.rangelPuste);
          if(pc>po){
            vorn.pause=P.rangelVerlierer; vorn.zustand="rangelt"; vorn.res=Math.max(.05,vorn.res-.03);
            K.pause=P.rangelGewinner; K.zustand="rangelt"; K.nachRangel=vorn; Z.zaehler.rangeln++;
            canyonMelde("rangel",K,"Rangelei: "+K.u.n+" schiebt "+vorn.u.n+" beiseite","RANGELEI!",vorn);
          } else {
            K.pause=P.rangelVerlierer; K.zustand="rangelt"; K.res=Math.max(.05,K.res-.03);
            vorn.pause=P.rangelGewinner; vorn.zustand="rangelt"; Z.zaehler.abgeblockt++;
            canyonMelde("rangel",vorn,"Rangelei: "+vorn.u.n+" blockt "+K.u.n+" ab","ABGEBLOCKT!",K);
          }
          canyonOrt(K); continue;
        } else if(s.typ==="band"&&K.warteLauf>P.warteDeckel&&K.res>.15&&(!istPartner(vorn)||vorn.wartet)){
          K.aussen=vorn; K.aussenFrei=true; K.vorstieg=false; Z.zaehler.aussen++;
          canyonMelde("ueberholt",K,K.u.n+" wartet nicht – außen an "+vorn.u.n+" vorbei");
        } else { v=luecke<P.stopp?0:Math.min(v,vv); K.wartet=v===0; }
      }
      // ---- Rastnische: wer leer gepumpt ist, nimmt statt des Dachs das Band weiter (Wegwechsel) ----
      // (so leer, dass selbst die laengste Rast nicht ueber die Lippe reicht: Rast bringt hoechstens
      // 2,8 s x rastRate). Steht vor der Rast-Pruefung, damit er nicht erst rastet und dann wechselt.
      if(s.nische&&K.weg==="kraft"&&K.res<P.wechselLeer&&!K.leerGewechselt&&K.x+v*dtw>=s.bx-10){
        K.leerGewechselt=true; K.rasten[1]=true; canyonUmplanen(K,"ausdauer","leer"); canyonOrt(K); continue;
      }
      // ---- Rastpunkte am Band (W3: Rastende stehen neben der Linie) ----
      if(s.typ==="band"&&!K.aussen)canyonRastListe().forEach(({R,r,x:rx,ri})=>{
        const kraft=r===1&&K.weg==="kraft"&&R.kraftSchwelle!=null;
        const sw=kraft?R.kraftSchwelle:R.schwelle;
        if(K.x<rx&&K.x+v*dtw>=rx&&K.res<sw&&!K.rasten[ri]&&K.pause<=0){
          K.rasten[ri]=true; Z.zaehler.rast++;
          K.pause=Math.max(1.4,Math.min(2.8,((kraft?R.kraftAuf:R.auf)-K.res)/P.rastRate)); K.zustand="rast";
          canyonMelde("rast",K,K.u.n+" schüttelt am Rastpunkt aus");
        }
      });
      if(K.pause>0){ canyonOrt(K); continue; }
      // ---- Fehlgriff an der Schluesselstelle der Einstiegswand ----
      if(s.crux&&!K.cruxDurch&&K.d/s.len>=s.crux){
        K.cruxDurch=true;
        const pf=Math.max(.04,Math.min(.5,P.fehlgriffBasis-canyonSk(u,"TECHNIK")/210-K.res*.12));
        if(rr()<pf){ K.pause=P.fehlgriffPause; K.zustand="fehlgriff"; K.res=Math.max(.05,K.res-.05); Z.zaehler.fehlgriff++;
          canyonMelde("fehlgriff",K,"Fehlgriff – "+u.n+" verliert Zeit"); canyonOrt(K); continue; }
      }
      // ---- Dach: leer gepumpt = Sturz ins Seil (hoechstens einmal) ----
      if(s.typ==="dach"&&K.res<.12&&K.d>20&&!K.gestuerzt){
        K.gestuerzt=true; K.pause=P.sturzPause; K.zustand="sturz"; K.res+=.30; Z.zaehler.sturz++;
        canyonMelde("sturz",K,u.n+" platzt am Dach – Sturz ins Seil","STURZ INS SEIL"); canyonOrt(K); continue;
      }
      const nd=K.d+v*dtw;
      if(nd>=s.len){
        let n=K.pfad[K.si+1];
        if(!n){
          K.ziel=rennT; K.d=s.len; canyonOrt(K); K.zustand="ziel"; K.splits.glocke=rennT; K.rang=++Z.fertig;
          u.fertig=rennT; u.pos=1; u.hoch=1; rennFertig.push(u);
          canyonMelde("ziel",K,"GLOCKE! "+u.n+" toppt als "+K.rang+".",K.rang===1?"GLOCKE!":"");
          if(!stumm)try{ sfx("climbing","topout"); }catch(err){}
          if(K.seil.m.every(m=>Z.K.get(m.id).ziel!=null)){
            K.seil.ziel=rennT; K.seil.rang=++Z.seilFertig;
            canyonMelde("seil",K,"Seilschaft oben: "+K.seil.m.map(m=>m.n).join(" + "),K.seil.m.length>1?"SEILSCHAFT OBEN!":"");
          }
          continue;
        }
        let frei=true;
        if(n.eng&&!s.eng){
          let schlange=0;
          for(const o of alle){ if(o===K||o.ziel!=null)continue;
            if(o.pfad[o.si].eng===n.eng)frei=false; else if(o.wartet&&o.pfad[o.si].bx===n.ax)schlange++; }
          if(!frei){
            K.engWarte+=dtw;
            if((K.engWarte>P.engDeckel||schlange>=1)&&K.res>.15){
              canyonObenrum(K); canyonMelde("obenrum",K,u.n+" weicht obenrum aus – kein Warten an der Engstelle");
              n=K.pfad[K.si+1]; frei=true;
            }
          }
        }
        if(frei&&n.id!==s.id&&!n.eng){
          for(const o of alle){ if(o===K||o.ziel!=null)continue; const so=o.pfad[o.si]; if(so.id!==n.id)continue;
            if(n.typ==="band"){ if(Math.abs(o.x-n.ax)<P.eintrittBand&&!o.aussen)frei=false; }
            else if(n.typ!=="grat"&&!n.ueb&&o.d<P.eintritt)frei=false; }
        }
        if(frei&&s.gabel){
          // W4: ist die Schluesselstelle des eigenen Wegs belegt und steht dort jemand, wechselt
          // die Seilschaft auf den Ausdauerweg (einmal je Seilschaft).
          if(K.weg!=="ausdauer"&&!K.seil.umgeplant){
            let voll=0, steht=0;
            for(const o of alle){ if(o.seil===K.seil||o.weg!==K.weg||o.ziel!=null)continue;
              const so=o.pfad[o.si]; if(!so.schluessel)continue; voll++; if(o.pause>0||o.wartet)steht++; }
            if(voll>=1&&steht>=1){ canyonUmplanen(K,"ausdauer","belegt"); n=K.pfad[K.si+1]; }
          }
          if(!K.splits.gabel){ K.splits.gabel=rennT; canyonMelde("weg",K,u.n+" nimmt den "+CANYON_WEG_NAME[K.weg]); }
        }
        if(frei&&n.reset){ K.p_bruecke=false; K.p_lippe=false; K.versuche=0; K.cruxDurch=false; K.gestuerzt=false; K.wackel=false; }
        if(frei&&n.probe&&!K["p_"+n.probe]){
          if(n.probe==="lippe"){
            const pl=Math.max(.04,Math.min(.62,P.lippeBasis-canyonSk(u,"WUCHT")/150+(.42-K.res)*.7-K.versuche*.3));
            if(rr()<pl){
              K.versuche++; K.pause=P.lippePause; K.zustand="rutsch"; K.res=Math.max(.08,K.res-.05)+.12; Z.zaehler.rutsch++;
              canyonMelde("rutsch",K,u.n+" rutscht an der Lippe ab – hängt im Seil","ABGERUTSCHT!");
              K.d=s.len; canyonOrt(K); continue;
            }
            K.p_lippe=true; canyonMelde("lippe",K,u.n+" zieht über die Lippe","ÜBER DIE LIPPE!");
          }
          if(n.probe==="bruecke"){
            K.p_bruecke=true;
            const pb=Math.max(.05,Math.min(.5,P.brueckeBasis-canyonSk(u,"GLEICHGEWICHT")/140));
            if(rr()<pb){ K.wackel=true; Z.zaehler.wanken++; canyonMelde("wackel",K,u.n+" wankt auf der Seilbrücke"); }
          }
        }
        if(!frei){ K.d=s.len-.01; K.wartet=true; }
        else { if(s.marke)K.splits[s.marke]=rennT; K.si++; K.d=Math.min(nd-s.len,n.len*.5); s=n;
          if(n.typ==="dach"&&Z.ersterDach==null)Z.ersterDach=rennT; }
      } else K.d=nd;
      if(K.wackel&&s.typ==="bruecke"&&K.d>s.len*.45){ K.wackel=false; K.pause=P.brueckePause; K.zustand="wackel"; }
      const aus=canyonKanal(u,P.ausdauerMix);
      const planZehr=Math.pow((canyonAnteil(K)>=(u.ab??0)?1:(u.tempo||1))/0.93,2);
      K.res=Math.max(.05,K.res-zehr*Math.max(.3,1.5-aus/100)*planZehr*dtw*(K.wartet?.25:1));
      if(zehr<0&&K.res>1)K.res=1;
      if(!K.wartet)K.schritt+=v*dtw;
      if(K.wartet){ wj++; K.warteLauf+=dtw; K.warteSumme+=dtw; if(K.warteLauf>Z.laengste)Z.laengste=K.warteLauf;
        const ort=s.typ+"@"+Math.round(s.bx); Z.warteOrt[ort]=(Z.warteOrt[ort]||0)+dtw; }
      else K.warteLauf=0;
      canyonOrt(K);
    }
    // Laeufer-Felder, die jede Bahn traegt (Rangliste, HUD, Wertung)
    for(const K of alle){
      const u=K.u;
      if(K.ziel==null){ u.pos=canyonAnteil(K); u.hoch=Math.max(u.hoch||0,u.pos); }
      u.reserve=K.res*u.reserveMax; u.leer=K.res<P.leerAb;
    }
    Z.warteJetzt=wj; if(wj>Z.warteMax){ Z.warteMax=wj; Z.warteMaxT=rennT; Z.warteMaxOrte=alle.filter(K=>K.wartet).map(K=>{ const q=K.pfad[K.si]; return q.typ+"@"+Math.round(q.bx); }); } if(wj>=3)Z.warteDreiSek+=dt; if(wj>=4)Z.warteVierSek+=dt;
    if(rennFertig.length>=LAEUFER.length||rennT>P.deckelSek*(bahnCanyonLang?4:1)){
      for(const K of alle)if(K.ziel==null){
        // Sicherheitsdeckel: aus dem Fortschritt hochgerechnete Zielzeit (wie im Standard nach #1617)
        const u=K.u, p=Math.max(0.05,canyonAnteil(K));
        u.fertig=rennT/p; K.ziel=u.fertig; K.hochgerechnet=true; rennFertig.push(u);
      }
      done=true;
      canyonLetzteMessung=canyonMesswerte();
    }
  }
  function canyonMesswerte(){
    const Z=CANYON; if(!Z)return null;
    const laeufer=LAEUFER.map(u=>{ const K=Z.K.get(u.id);
      return {n:u.n, id:u.id, seite:u.seite, eig:u.eig, weg:K.weg, wegStart:K.wegStart, eigen:K.eigen, seilNr:K.seil.nr,
        seilGroesse:K.seil.m.length, zeit:u.fertig, warte:+K.warteSumme.toFixed(3), gegeben:K.gegeben, bekommen:K.bekommen,
        rangeln:K.rangelN, gewechselt:K.gewechselt, obenrum:K.obenrum, hochgerechnet:!!K.hochgerechnet,
        splits:{...K.splits}}; });
    return {zeit:rennT, weltZeit:Z.t, warteMax:Z.warteMax, warteMaxT:Z.warteMaxT??null, warteMaxOrte:Z.warteMaxOrte||[], warteDreiSek:Z.warteDreiSek, warteVierSek:Z.warteVierSek, laengste:Z.laengste,
      zaehler:{...Z.zaehler}, warteOrt:{...Z.warteOrt}, ereignisse:Z.ereignisse.length,
      erste:(()=>{ const o={dach:Z.ersterDach??null, ende:rennT}; for(const e of Z.ereignisse)if(o[e.typ]==null)o[e.typ]=e.t; return o; })(), seilschaften:Z.S.map(S=>({seite:S.seite,nr:S.nr,weg:S.weg,
      groesse:S.m.length,ziel:S.ziel,hilfen:S.hilfen,umgeplant:S.umgeplant})), laeufer};
  }

  function stepSpurt(dt){
    if(done)return;
    if(bahnCanyonAktiv){ stepClimbingCanyon(dt); return; }
    if(bahnHatzAktiv){ stepSpurtHatz(dt); return; }
    if(bahnHyroxAktiv){ stepSpurtHyrox(dt); return; }
    rennT+=dt;
    // S-N5b: Stationsduelle buchen (reine Buchhaltung neben dem Laeufer, s. stationsDuellSchritt).
    stationsDuellSchritt();
    // BROADCAST-HUD: Verlaufspuffer je Seite mitschreiben (nur push, s. Deklaration
    // an fortschrittVerlauf oben). Push-only bei echtem Fortschritt haelt den
    // Puffer klein und monoton in `p`, genau was staffelZeitDelta fuer die
    // Interpolation braucht.
    if(BA().staffel){
      for(let s=0;s<bahnSeitenN();s++){
        const p=gesamtfortschritt(s), buf=fortschrittVerlauf[s];
        if(!buf.length||p>buf[buf.length-1].p)buf.push({t:rennT,p});
      }
    }
    // ZEITFAHREN-STRECKE (28.11.): die lange Strecke ist `zfStreckeF()`-mal so lang (1 fuer jede andere Bahn).
    // TAKESHI-KURS (29.11.): der lange Kurs ist `kursF`-mal so lang (BA().kursF fehlt bei jeder anderen Bahn und im Grundkurs).
    const strecke=zfStreckeF()!==1?(W-170)*zfStreckeF():(BA().kursF?(W-170)*BA().kursF:W-170);
    for(const u of LAEUFER){
      if(u.fertig!=null)continue;
      // In der Staffel laeuft immer nur einer je Mannschaft. Die anderen stehen in ihrer
      // Wechselzone — sie verbrauchen keine Kraft und bewegen sich nicht.
      if(BA().staffel && !u.aktiv)continue;
      // GESTAFFELTER START (Zeitfahren, K5): wer seine Startzeit noch nicht erreicht hat,
      // steht auf der Startrampe — kein Tempo, kein Verbrauch, keine Timer. Ohne diese
      // Zeile lief `u.startT` nur in `bahnZeit()` mit, aber die Figur selbst bewegte sich
      // von der ersten Sekunde an wie im Massenstart — mit dem Ergebnis, dass
      // `u.fertig - u.startT` fuer spaet Gestartete NEGATIV wurde (sie "kamen an", bevor
      // ihre eigene Uhr ueberhaupt lief). Gated hinter `startAbstand`, das nur Time-Trial
      // setzt; jede andere Bahn traegt dort ohnehin nie ein `startT`>0 (die Staffel zaehlt
      // ihre Wartezeit ueber `aktiv`, s. oben).
      if(BA().startAbstand&&(u.startT||0)>rennT)continue;
      if(u.stolper>0)u.stolper-=dt;
      if(u.huerde>0)u.huerde-=dt;
      if(u.tackleCd>0)u.tackleCd-=dt;
      if(u.kraft>0)u.kraft-=dt;
      if(u.lungeVis>0)u.lungeVis-=dt;    // rein kosmetisch, s. Setzstelle im Tackle-Zweig
      if(u.wechselCd>0)u.wechselCd-=dt;
      // DAS PUBLIKUM. Charisma steht in Takeshi's Matrix mit 14 — fuer eine Hindernisbahn
      // ungewoehnlich hoch, und es gibt genau einen Ort, an den es gehoert: die Menge
      // traegt den, den sie mag. Wer sie hat, sammelt zwischen zwei Fallen wieder Nerven.
      // Ohne diesen Kanal las Charisma 3,9 % — es sass nur in Werten, die kaum wirkten.
      if(BA().nervenRegen&&u.nervenMax)
        u.nerven=Math.min(u.nervenMax,u.nerven+u.WENDIGKEIT*BA().nervenRegen*dt);

      // ---- WINDSCHATTEN: haengt er gerade in einem? ----
      const vm=vordermann(u);
      u.imSchatten=!!vm;
      if(u.imSchatten)u.schattenS+=dt; else u.spitzeS+=dt;

      // ---- BAHNWECHSEL. Drei Gruende, in dieser Reihenfolge:
      //   1. jemand direkt vor mir liegt am Boden -> ausweichen, sonst laufe ich hinein
      //   2. ich will in den Windschatten und finde daneben einen Vordermann
      //   3. ich will VORBEI und der Vordermann ist genau vor mir
      // Ob er es schafft, haengt an der Wendigkeit; ein Wechsel dauert und kostet Tempo.
      if(u.wechsel>0){
        u.wechsel-=dt;
        u.bahnZ += (u.bahn-u.bahnZ)*Math.min(1,dt*6);
        if(u.wechsel<=0)u.bahnZ=u.bahn;
      } else if(u.wechselCd<=0 && u.fertig==null){
        let wunsch=null;
        const frei=(b)=>b>=0&&b<BAHNEN_N()&&!LAEUFER.some(o=>o!==u&&o.fertig==null
          && Math.round(o.bahnZ)===b && Math.abs(o.pos-u.pos)<0.02);
        const gefallen=LAEUFER.find(o=>o!==u&&o.fertig==null&&o.stolper>0
          && Math.abs(o.bahnZ-u.bahnZ)<0.6 && o.pos-u.pos>0 && o.pos-u.pos<0.03);
        if(gefallen)                              wunsch=frei(u.bahn+1)?u.bahn+1:(frei(u.bahn-1)?u.bahn-1:null);
        else if(!u.imSchatten && u.sucht>0.3){    // Windschatten suchen
          for(const b of [u.bahn-1,u.bahn+1]){
            if(!frei(b))continue;
            const kandidat=LAEUFER.some(o=>o!==u&&o.fertig==null&&Math.round(o.bahnZ)===b
              && o.pos-u.pos>0.004 && o.pos-u.pos<SCHATTEN_ABSTAND);
            if(kandidat){wunsch=b;break;}
          }
        } else if(u.imSchatten && u.pos>=u.ab){   // vorbei: raus aus dem Sog
          wunsch=frei(u.bahn+1)?u.bahn+1:(frei(u.bahn-1)?u.bahn-1:null);
        }
        if(wunsch!=null && rr()<(0.25+u.WENDIGKEIT*0.009)*dt*3){
          u.bahn=wunsch; u.wechsel=0.55-u.WENDIGKEIT*0.0022; u.wechselCd=1.6;
        }
      }

      u.v=tempoVon(u);
      // STAFFEL "MARKE UND ZUG" (B2/B4.5): ZUG-BILANZ des Angreifers — wie viel Zeit der
      // Angriff gegenueber Normal bisher gebracht (+) oder gekostet (-) hat. In diesem Tick
      // legt er die Strecke von h*dt Normal-Sekunden in dt zurueck, gewinnt also (h-1)*dt.
      // Reine Buchhaltung + Anzeige (kein rr(), nie zurueckgelesen in tempoVon()/wert()):
      // faellt die Bilanz unter null, ist der Vorsprung aus der ersten Beinhaelfte
      // aufgebraucht — "er bricht ein, der Angriff traegt nicht" (Konzept 3.3/3.5.5).
      if(u.haltung==="angreifen"){
        u.zugBilanz=(u.zugBilanz||0)+(zugFaktor(u)-1)*dt;
        if(!u.zugEingebrochen && u.zugBilanz<0){
          u.zugEingebrochen=true;
          schwebe({...laeuferSchwebeXY(u,-20),txt:"bricht ein",life:1.2,crit:true,_laeufer:u.id});
          const dz=staffelZeitDelta();
          feed(u.seite,u.n+" bricht ein — der Angriff trägt nicht.",
            !dz.unklar&&dz.seite===u.seite,undefined,"einbruch");
        }
      }
      const vor=u.pos;
      // S-N1 JOKER-SCHLEIFE (Spurt, QA-Schalter): solange `u.umwegRest` offen ist, fliesst der
      // Fortschritt zuerst in die Schleife — er laeuft, aber nicht auf der Hauptstrecke. Ohne
      // Schalter ist umwegRest undefined und die Zeile im else-Zweig die alte.
      if(u.umwegRest>0){
        const schritt=u.v*dt/strecke, ab=Math.min(u.umwegRest,schritt);
        u.umwegRest-=ab; u.pos+=schritt-ab;
        if(u.umwegRest<=0){
          u.umwegRest=0;
          schwebe({...laeuferSchwebeXY(u,-20),txt:"zurück auf der Bahn",life:.8,crit:false,_laeufer:u.id});
        }
      } else
      u.pos+=u.v*dt/strecke;
      // HOECHSTMARKE (Gegencheck 3.3, Aenderung 1): die Wertung liest fuer Climbing
      // `u.hoch`, nicht `u.pos` (s. bahnRangliste()/MOTOREN.climbing.wert() unten) — ein
      // Abrutschen (Griff-Block) senkt `u.pos`, nie `u.hoch`. Fuer jede andere Bahn ist
      // `u.pos` monoton steigend, `u.hoch` also ohnehin identisch; die Zeile aendert dort
      // nichts, bleibt aber ausdruecklich hinter `BA().climbing` gehalten.
      if(BA().climbing)u.hoch=Math.max(u.hoch||0,u.pos);

      // ---- ZWISCHENZEITEN (Zeitfahren, Recherche Abschnitt 4.4). Reine Erfassung, kein
      // rr()-Aufruf, keine Rueckwirkung auf die Simulation — dieselbe Uebergangs-Pruefung
      // wie bei den fruehreren Hindernissen (`vor<h&&u.pos>=h`), nur ohne die Sturz-Logik
      // dahinter. Gespeichert wird die EIGENE Laufzeit (rennT minus Startzeit), nicht die
      // Rennuhr — sonst waere ein spaeter Gestarteter am Checkpoint scheinbar "langsamer".
      if(BA().zwischenzeiten){
        u.zz=u.zz||[];
        BA().zwischenzeiten.forEach((cp,ci)=>{
          if(u.zz[ci]==null&&vor<cp&&u.pos>=cp)u.zz[ci]=rennT-(u.startT||0);
        });
      }
      // J2 STILLE MESSPUNKTE (Time-Trial, Klasse A): dieselbe Uebergangs-Pruefung wie die
      // Zwischenzeiten darueber, eigenes Feld `u.mp`. Die Uebergangszeit wird innerhalb des
      // Ticks linear interpoliert, damit die Ampel nicht an der 1/60-s-Quantisierung kippt.
      // Reine Erfassung: kein rr(), nichts davon fliesst in tempoVon()/wert() zurueck.
      if(BA().ampelPunkte){
        u.mp=u.mp||[];
        const schritt=u.pos-vor;
        BA().ampelPunkte.forEach((cp,k)=>{
          if(u.mp[k]==null&&vor<cp&&u.pos>=cp)
            u.mp[k]=rennT-(u.startT||0)-(schritt>0?dt*(u.pos-cp)/schritt:0);
        });
      }

      // ---- KRAFTVERBRAUCH. Der Ersatz fuer Lebenspunkte: sie gehen nicht durch Schlaege
      // verloren, sondern durch Tempo. Wer ueber seinem Grundtempo laeuft, zahlt
      // ueberproportional; wer im Windschatten haengt, zahlt ein Drittel weniger.
      //
      // ZEHR-EXPONENT (TT-P1/SP-P1, Opus-Konzeptreview 26.09., Abschnitt 1c/2c: "Attacke
      // muss ein Risiko sein"). Gemessen gewann Attacke im Zeitfahren 100 % der Rennen und
      // "Von vorn" im Spurt 84 % — der Puste-Haushalt band nicht, weil der Mehrverbrauch
      // aus 7 % mehr Tempo nur quadratisch stieg (+12 %), waehrend echter Luftwiderstand
      // kubisch waechst (Real: 7 % mehr Tempo kostet rund 22 % mehr Leistung, Swain 1997).
      // `zehrExponent` ist NUR in BAHN_ART["time-trial"]/`.spurt` gesetzt (unten); jede
      // andere Bahn (Staffel, Takeshi, Climbing) liest hier `undefined` und faellt auf die
      // ALTE Formel `ueber*ueber` zurueck — bit-identisch, keine andere Bahn betroffen.
      const ueber=Math.max(0.4,(laufAnteil(u)>=u.ab?1.0:u.tempo));
      const zehrExp=BA().zehrExponent, zehrTerm=zehrExp?Math.pow(ueber,zehrExp):ueber*ueber;
      let zehr=(0.55+zehrTerm*(BA().zehrKoeff??1.9))*(u.imSchatten?SCHATTEN_SPAREN:1);
      // ZUG AN DER SPITZE (nur Staffel). WUCHT heisst dort ausdruecklich "Zug an der
      // Spitze" (s. BAHN_ART.staffel.lang) — hatte aber keinen einzigen Kanal: WUCHT ist
      // ueberall sonst der Rempler, und in der Staffel wird nicht gerempelt
      // (tackle:false). Damit lagen Spirit (Matrixgewicht 16) und Charisma (10) in einem
      // Sub-Skill, der mechanisch NICHTS tat — zusammen ein Viertel der Matrix, das die
      // Rangtreue nie erreichen konnte. Genau solche toten Kanaele deckeln die
      // Validitaet, nicht die Zuverlaessigkeit.
      //
      // Jetzt kostet Fuehrungsarbeit den, der sie leistet — aber wer Zug hat, zahlt
      // weniger dafuer. Das ist dieselbe Idee wie der Windschatten, nur von der anderen
      // Seite, und es ist die Rolle, die der Text ohnehin beschreibt.
      if(BA().staffel&&!u.imSchatten)zehr*=Math.max(0.72,1.10-u.WUCHT*SPITZE_ZUG);
      // STEIGUNG. Eine Wand ist unten leichter als oben. Der Verbrauch waechst mit der
      // Hoehe — deshalb entscheidet beim Klettern der Haushalt, nicht der Antritt.
      if(BA().steigung)zehr*=1+BA().steigung*u.pos;
      // ZONALE STEIGUNG (Zeitfahren, K5): dieselbe Idee wie `steigung` oben, aber nur an
      // den Huegel-Zonen statt ueber die ganze Strecke. Gated hinter `BA().gelaende` — fuer
      // jede andere Bahn liefert gelaendeZehrFaktor ohnehin 1, die Guard-Zeile spart nur
      // den Funktionsaufruf.
      if(BA().gelaende)zehr*=gelaendeZehrFaktor(u.pos);
      if(u.kraft>0)zehr*=1.15;             // gerade getackelt oder selbst gerempelt
      if(u.stolper>0)zehr*=1.4;            // Wiederaufnehmen kostet extra
      if(u.huerde>0)zehr*=0.4;             // Stopp am Hindernis: ein Fuenftel bis die Haelfte, nicht Volllast
      // WER EINGEBROCHEN IST, SCHLEPPT SICH — UND VERBRAUCHT DABEI WENIGER (13.09.).
      // Bis hierher zehrte ein leerer Laeufer weiter mit dem vollen Satz seines PLANS,
      // obwohl tempoVon ihn laengst auf rund drei Viertel heruntergesetzt hat. Damit
      // konnte er sich per Konstruktion nie wieder fangen: `u.leer` war eine Sperrklinke,
      // die nie geloescht wurde. Chris am 13.09.: "manche laufen aus und muessen kurz
      // regenerieren, manche schaffen den kompletten Spieltag".
      if(u.leer&&BA().leerSchonung)zehr*=BA().leerSchonung;
      // GANZE RUNDE (17.11., nur Staffel): eine 400-m-Runde kostet mehr als das halbe Bein vorher,
      // s. BAHN_ART.staffel.rundePuste. Ohne das Feld (jede andere Bahn) steht hier nichts.
      // BEINLAENGE (Review S1, 17.11.): ein Bein ist 1/nb der Strecke, geeicht war die Puste auf
      // nb = 6 (`beineEich`). Bei k = 4 ist das Bein 1,5-mal, bei k = 2 dreimal so lang -- ohne
      // diesen Faktor brachen bei k = 4 88 % und bei k = 2 alle Laeufer ein. `staffelRundeMass(u)`
      // macht Verbrauch UND Erholung (unten) zu Groessen je Runde statt je Sekunde; im Duell (nb = 6)
      // ist er genau 1.
      if(BA().rundePuste)zehr*=BA().rundePuste.zehrFaktor*staffelRundeMass(u);
      // ZEITFAHREN-STRECKE (28.11.): Puste je Meter wie auf der alten Strecke (Verbrauch und Erholung je Sekunde / Faktor).
      if(zfStreckeF()!==1)zehr/=zfStreckeF();
      // TAKESHI-KURS lang (29.11.): die Puste reicht wie auf dem Grundkurs fuer das ganze Rennen (je Sekunde / Faktor).
      else if(BA().kursF&&BA().pusteJeRennen!==false)zehr/=BA().kursF;
      u.reserve=Math.max(0,u.reserve-zehr*dt*10);
      if(BA().rundePuste)staffelRundeBuchen(u);
      // ---- PUSTE LAEDT WIEDER AUF (13.09.).
      //
      // Der Befund, der das noetig macht, steht in docs/design/
      // hockey-ausdauer-checks-konzept-13-09.md Abschnitt 5.3: `u.reserve` kannte FUENF
      // Abzuege und keine einzige Gutschrift — derselbe Ratchet, den
      // fatigue-saisonlaenge-plan.md B.2 fuer die Saison-Fatigue beschreibt, nur eine
      // Ebene tiefer. Gemessen endeten bei Takeshi 44,8 % der Laeufer leer und beim
      // Klettern 73,3 %, ohne dass es einen Weg zurueck gab.
      //
      // DREI ERHOLUNGS-ZUSTAENDE, alle aus schon vorhandenen Groessen:
      //   am Hindernis (u.huerde>0)   er steht — volle Gutschrift
      //   eingebrochen (u.leer)       er schleppt sich und holt Luft — `leerRegen`-fach
      //   unter Plantempo (ueber<1)   anteilig (1-ueber), genau Chris' "wenn man weniger rennt"
      //   Volllast                    nichts — bei `ueber===1` ist die Zeile rechnerisch weg
      // Wieviel dabei zurueckkommt, haengt an STEHEN: das ist der Bahn-Sub-Skill fuer
      // Stehvermoegen und damit die Antwort auf "haengt ab von den Spieler-Stats".
      //
      // Eine Bahn OHNE `pusteRegen` (heute keine) bleibt bit-identisch.
      if(BA().pusteRegen){
        // S-N2: wer an der Station kriecht, bekommt die volle Gutschrift nur zu (1-k) — die
        // Station dauert 1/(1-k) laenger, je Station kommt so dieselbe Puste zurueck wie heute.
        const ruhe=u.huerde>0?(u.kriechK?1-u.kriechK:1):(u.leer?(BA().leerRegen??1):Math.max(0,1-ueber));
        if(ruhe>0)u.reserve=Math.min(u.reserveMax,
          u.reserve+BA().pusteRegen*(0.45+u.STEHEN*0.011)*ruhe*dt*10
            *(BA().rundePuste?staffelRundeMass(u):1)     // Staffel: je Runde, s. oben (Review S1)
            /(zfStreckeF()!==1?zfStreckeF():1)            // Zeitfahren lang: je Meter wie vorher (28.11.)
            /(BA().kursF&&BA().pusteJeRennen!==false?BA().kursF:1));   // Takeshi lang: je Rennen wie vorher (29.11.)
      }
      if(!u.leer && u.reserve<=0){
        u.leer=true;
        schwebe({...laeuferSchwebeXY(u,-20),txt:"eingebrochen",life:1.2,crit:true,_laeufer:u.id});
        // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): big nur, wenn der
        // FUEHRENDE einbricht -- jeder andere Einbruch waere wieder Protokoll (heute
        // ohnehin schon kein `true` hier, dieser Vergleich ist neu). `bahnRangliste()` ist
        // dieselbe Rangliste, die HUD/Endstand lesen -- kein neuer Vergleich.
        // T1 (Time-Trial-Broadcast-Paket, 07.10.): `kind` nur, wenn `fuehrt` -- vorher stand
        // "einbruch" bedingungslos da (Merge 0fd081b3d, C3, 01.10.), und feed() stuft jede
        // Zeile mit gesetztem `kind` immer als Ereignis ein (big||kind?"ereignis":stufe),
        // egal was big sagt. Das liess alle 24 Einbrueche am Zeilenbudget vorbei, dieselbe
        // kind-Falle wie bei TDM und Breaking, s. docs/design/time-trial-broadcast-paket-
        // plan-07-10.md Abschnitt 3.
        const fuehrt=bahnRangliste().reihe[0]?.id===u.id;
        feed(u.seite,u.n+" bricht ein — Puste leer bei "+Math.round(u.pos*100)+" % der Strecke.",
          fuehrt,undefined,fuehrt?"einbruch":undefined);
      }
      // ...UND ER FAENGT SICH WIEDER. Die Gegenrichtung zur Zeile darueber, und der
      // eigentliche Punkt der ganzen Aenderung: ohne sie ist "kurz regenerieren" nicht
      // moeglich. `pusteFangen` ist der Anteil des eigenen Vorrats, ab dem er wieder voll
      // laeuft — bewusst kein kleiner Rest, sonst bricht er im naechsten Atemzug erneut ein
      // und die Figur flackert zwischen zwei Zustaenden.
      else if(u.leer && BA().pusteFangen && u.reserve>=BA().pusteFangen*u.reserveMax){
        u.leer=false;
        u.gefangen=(u.gefangen||0)+1;
        schwebe({...laeuferSchwebeXY(u,-20),txt:"fängt sich",life:1.0,crit:false,_laeufer:u.id});
        feed(u.seite,u.n+" fängt sich wieder — Puste zurück bei "+Math.round(u.pos*100)+" % der Strecke.");
      }

      // ==================================================================================
      // GLEICHGEWICHT UND DUELLDRUCK (Climbing-Neubau PR 2, Gegencheck 2.4/3.1/3.3). Beide
      // Bloecke sind auf climbing-eigene Felder gegated (`balanceSteigungGrad`/
      // `druckQuelle`), die KEINE andere Bahn setzt — Spurt/Staffel/Time-Trial/Takeshi
      // lesen hier nichts und bleiben bit-identisch.
      //
      // PASSIVE BALANCE-DRAINS: die Steigung zehrt am Kopf wie an der Puste (mit der
      // Hoehe waechst der Verbrauch), leere Puste macht zoegerlich (Pijpers 2005, s.
      // Gegencheck 1.3), und wer unter seiner Plan-Schwelle bleibt, sammelt sich wieder —
      // dieselbe `ueber`-Groesse, die auch den Reserve-Regen oben speist.
      if(BA().balanceSteigungGrad){
        u.balance=Math.max(0,Math.min(1,(u.balance??1)
          -BA().balanceSteigungGrad*(BA().steigung||0)*u.pos*dt
          -(u.leer?(BA().balanceLeerGrad??0)*dt:0)
          +(!u.leer&&ueber<1?(BA().balancePlanGrad??0)*(1-ueber)*dt:0)));
      }
      // DUELLDRUCK (G-2, Gegencheck 3.1): "duell" ist der feste Gegner auf der gespiegelten
      // Route (Heim-Slot i gegen Gast-Slot i, `Math.floor(bahnZ/2)` ist fuer beide gleich,
      // weil die Bahnvergabe in bauSpurt() bereits abwechselnd H/G ist), "feld" ist der
      // Vorsprung des Spitzenreiters unabhaengig von der Seite. Beide Fassungen schreiben
      // NUR die eigene Balance des Betroffenen — kein `rr()`, kein Schreiben in ein fremdes
      // `u.*`, der Sturz faellt weiter aus dem eigenen Wurf im Griff-Block (Regel "kein Zug
      // durch fremde Hand", CLAUDE.md).
      if(BA().druckQuelle){
        let gegnerPos=null;
        if(BA().druckQuelle==="duell"){
          const partner=LAEUFER.find(o=>o!==u&&o.seite!==u.seite&&o.fertig==null
            &&Math.floor(o.bahnZ/2)===Math.floor(u.bahnZ/2));
          if(partner)gegnerPos=partner.pos;
        } else {
          for(const o of LAEUFER){ if(o!==u&&o.fertig==null&&(gegnerPos==null||o.pos>gegnerPos))gegnerPos=o.pos; }
        }
        if(gegnerPos!=null){
          const vorsprung=Math.max(0,gegnerPos-u.pos);
          const druck=Math.min(BA().druckMax??1,vorsprung/(BA().druckSchwelle??0.10));
          if(druck>0)u.balance=Math.max(0,(u.balance??1)
            -(BA().druckGrad??0.02)*druck*(1-0.8*(u.GLEICHGEWICHT||0)/100)*dt);
        }
      }
      // KREUZUNGSGRIFFE: HERUNTERZIEHEN / WEHREN (Climbing-Kontakt-Bau, 14.10.,
      // climbing-kontakt-konzept-14-10.md Anhang A, Chris' Freigabe E4). Gated hinter
      // `kreuzungsPos` (nur Climbing setzt es) — jede andere Bahn bleibt bit-identisch.
      // Derselbe Uebergangs-Check wie bei den Zwischenzeiten (`vor<cp&&u.pos>=cp`), einmal
      // je Griff und Duell (`u.zugAusgeloest`). Nur wer an diesem Griff VORN liegt, kann
      // ziehen — er verteidigt seinen Vorsprung gegen den aufholenden Partner. Schreibt
      // AUSSCHLIESSLICH die eigene Balance des Gezogenen (Regel "kein Zug durch fremde
      // Hand", CLAUDE.md) — kein Kanal aendert `u.hoch`, einen Sturz oder einen Rang
      // direkt; ein erfolgreicher Zug wirkt nur indirekt ueber `balanceAbzugGrad` auf die
      // naechste eigene Fehlgriffchance des Gezogenen.
      if(BA().kreuzungsPos){
        u.zugAusgeloest=u.zugAusgeloest||{};
        BA().kreuzungsPos.forEach((cp,ki)=>{
          if(u.zugAusgeloest[ki]||!(vor<cp&&u.pos>=cp))return;
          u.zugAusgeloest[ki]=true;
          const partner=LAEUFER.find(o=>o!==u&&o.seite!==u.seite&&o.fertig==null
            &&Math.floor(o.bahnZ/2)===Math.floor(u.bahnZ/2));
          if(!partner)return;
          const abstand=Math.abs(u.pos-partner.pos);
          if(abstand>(BA().zugSchwelle??0.05))return;
          if(u.pos<=partner.pos)return;   // nur wer vorn liegt, verteidigt den Vorsprung
          const ziehender=u, gezogener=partner;
          ziehender.huerde=Math.max(ziehender.huerde||0, BA().zugZeitAngriff??0.5);
          ziehender.zugVersuchCount=(ziehender.zugVersuchCount||0)+1;
          const zugStaerke=(ziehender.WUCHT||0)/100;
          const widerstandBasis=0.6*((gezogener.GLEICHGEWICHT||0)/100)+0.4*(gezogener.balance??1);
          const wehrChance=Math.max(0.05,Math.min(0.85,
            0.5+((gezogener.WUCHT||0)-(ziehender.WUCHT||0))/200
              +((gezogener.GLEICHGEWICHT||0)-50)/300));
          const gewehrt=rr()<wehrChance;
          if(gewehrt){
            gezogener.huerde=Math.max(gezogener.huerde||0, BA().zugZeitWehr??0.25);
            gezogener.balance=Math.max(0,(gezogener.balance??1)-(BA().zugDeckelGewehrt??0.03));
            gezogener.wehrCount=(gezogener.wehrCount||0)+1;
            feedRoutine(gezogener.seite,gezogener.n+" wehrt sich gegen "+ziehender.n+" am Kreuzungsgriff.");
          } else {
            const verlust=Math.min(BA().zugDeckel??0.15,
              (BA().zugBasis??0.30)*Math.max(0,zugStaerke-widerstandBasis));
            gezogener.balance=Math.max(0,(gezogener.balance??1)-verlust);
            gezogener.gezogenCount=(gezogener.gezogenCount||0)+1;
            feedEreignis(ziehender.seite,ziehender.n+" zieht "+gezogener.n+" am Kreuzungsgriff herunter.");
          }
        });
      }

      // HUERDEN. Wer Technik hat, nimmt sie im Lauf; wer keine hat, verliert Zeit.
      // HUERDEN — ZWEI WEGE HINDURCH.
      //
      // Chris: "wenn Lulu mehr Speed auf den Geraden hat, muesste Gram die Hindernisse
      // besser wegraeumen und oefter tackeln und kaeme damit besser voran."
      //
      // Genau das fehlte. Vorher gab es nur den technischen Weg: wer Dexterity und
      // Awareness hat, nimmt die Huerde im Lauf, alle anderen stolpern. Damit belohnte das
      // Hindernis ausgerechnet das, was die Spurt-Matrix am zweitschwaechsten bepreist —
      // und Wucht, die sie mit 14 fuehrt, half gar nicht.
      //
      // Jetzt: erst TECHNIK (drueberspringen, kostet nichts). Misslingt sie, entscheidet
      // WUCHT — durchbrechen. Das kostet Kraft und einen Wimpernschlag, aber keinen Sturz.
      // Erst wenn beides misslingt, liegt er. Ein Bulle wie Gram raeumt die Huerde weg,
      // wo ein Leichtgewicht sie reissen wuerde.
      for(const h of HUERDEN_N()){
        if(vor<h&&u.pos>=h){
          // WIE SCHWER EIN HINDERNIS IST, entscheidet die Disziplin. Eine Huerde nimmt
          // fast jeder Sprinter; eine Kurve im Zeitfahren und ein Griff an der Wand nicht.
          // Das ist kein Geschmack, sondern Rechnung: solange ein Hindernis zu 80 % gelingt,
          // kostet es fast nie etwas — und dann zahlt das Attribut nicht, das es entscheidet.
          // Gemessen hat das Zeitfahren Intelligence mit 3,5 % gefuehrt, wo die Matrix 18
          // sagt. Der Grund war genau das: die Kurve war zu leicht.
          const A=BA();
          // S-N1 JOKER (Spurt, QA-Schalter): an SEINER Joker-Station kein Stopp, kein Wurf,
          // kein Sturz — er biegt in die Schleife ab. Der Ueberstand dieses Ticks zaehlt schon
          // als Schleifenstrecke. Ohne Schalter ist u.jokerIdx undefined, der Vergleich falsch.
          if(u.jokerIdx!=null && !u.jokerGenommen && HUERDEN_N().indexOf(h)===u.jokerIdx){
            u.jokerGenommen=true; u.jokerPos=h;
            u.umwegRest=Math.max(0,(A.jokerLaenge||0)-(u.pos-h)); u.pos=h;
            const ji=u.jokerIdx, jw=(A.hindernisWorte||[])[ji]||("Station "+(ji+1));
            schwebe({...laeuferSchwebeXY(u,-20),txt:"JOKER",life:1.1,crit:false,_laeufer:u.id});
            feedEreignis(u.seite,u.n+" nimmt den Joker — läuft außen um "+jw+" herum.");
            continue;
          }
          // HINDERNIS-ZEITPREIS (P6, Fable-Recherche 05.09.2026): JEDES Hindernis kostet
          // einen vollen Stopp, dessen Dauer der zum Hindernis-Typ gehoerige Sub-Skill
          // bestimmt — nicht erst beim Misslingen. Real kostet auch die genommene Huerde
          // Zeit (0,2 s bei Elite-Sprintern); bei uns kostete ein Gelingen bisher nichts,
          // deshalb zahlten Dexterity/Torment/Power praktisch nicht. Andere Bahnen setzen
          // `hindernisTypen` nicht und bleiben bit-identisch.
          // HINDERNIS-TYP UND -KOENNEN stehen ausserhalb des Blocks, weil die zwei
          // Ausgangs-Wuerfe weiter unten sie brauchen (`fallenKoennen`, s. dort). Ohne
          // `hindernisTypen` bleiben sie null/0 und beide Wuerfe rechnen Zeichen fuer
          // Zeichen wie vorher.
          let hTyp=null, hSkill=0;
          if(A.hindernisTypen){
            hTyp=HUERDEN_TYP(HUERDEN_N().indexOf(h));
            hSkill=u[hTyp]||0;
            // STOPPZEIT NACH SCHWIERIGKEIT — GEBAUT, GEMESSEN, NICHT GESETZT.
            // `fallenStufe` (1-3 Sterne je Sub-Skill) steht nur in den Burgpunkten; fuer
            // die Uhr sind alle vierzehn Fallen gleich teuer, eine Stufe-1-Wendigkeits-
            // falle kostet so viel wie eine Stufe-3-Wuchtfalle. `stufePreis` wuerde das
            // in Sekunden nachziehen (Faktor je Stufe, `huerdePreis` gegengerechnet, also
            // Umverteilung statt Erhoehung). Kaderfest gemessen bringt es NICHTS und
            // schadet in der scharfen Fassung: 0,869 allein (0,70/1,00/1,30), 0,848 bei
            // 0,55/1,00/1,45, 0,878 zusammen mit `fallenKoennen` — alle unter den 0,883
            // von `fallenKoennen` allein (Recherche Abschnitt 4.2). Das Feld bleibt im
            // Motor und in BAHN_ART ungesetzt; ohne es ist der Faktor 1 (jede Bahn).
            const stFaktor=A.stufePreis?(A.stufePreis[(A.fallenStufe||{})[hTyp]]??1):1;
            // HINDERNIS-ZEIT-BUCHHALTUNG (Chris' Fund 22.09.: "wer die hindernisse am
            // schnellsten genommen hat oder so weil das ja nicht unbedingt der ist der am
            // schnellsten gelaufen ist"). `u.hindernisZeit` summiert NUR den Zeitpreis, den
            // DIESE Station kostet — reine Buchhaltung wie `u.fallen`/`u.durchbruch`/
            // `u.gestolpert` daneben, nie zurueckgelesen in tempoVon()/rr()/MOTOREN[d].wert().
            // Vorher (der Math.max-Zuweisung) statt nachher gemessen, weil `u.huerde` hier
            // Sekunde fuer Sekunde herunterlaeuft (`if(u.huerde>0)u.huerde-=dt`, oben) und ein
            // Lesen nach dem Rennen nur noch 0 zeigen wuerde.
            const huerdeVor=u.huerde||0;
            const stationsPreis=(A.huerdePreis??0)*stFaktor*(hTyp==="WUCHT"?(A.wuchtPreisFaktor??1):1)*(1-0.8*hSkill/100);
            // S-N2 (QA-Schalter): kriechend dauert die Station 1/(1-k) laenger — derselbe
            // Zeitverlust, weil er dabei mit k weiterlaeuft. Ohne Schalter der alte Preis.
            u.huerde=Math.max(u.huerde||0,u.kriechK?stationsPreis/(1-u.kriechK):stationsPreis);
            // S-N5 (Anzeige): welche Station er gerade nimmt und wie lang sie insgesamt dauert,
            // fuer die Stationsduell-Tafel; der reine Zeitverlust fuer die Stationsbestzeit.
            if(u.kriechK!=null){ u.stationIdx=HUERDEN_N().indexOf(h); u.stationDauer=u.huerde; u.stationPreis=stationsPreis; }
            // RAST AN DER EXE (Gegencheck 3.11): eine PLAN-Schwelle statt fester Booleans
            // je Zone — an einem Henkel (`hTyp==="STEHEN"`, das sind bei Climbing genau die
            // drei `zonen`-Positionen) wird zusaetzlich gerastet, wenn die Reserve UNTER
            // `u.rastUnter` faellt (`rastUnter` kommt aus dem Plan, s. planWechsel()/L-Init
            // oben). Die zusaetzliche Zeit laeuft in `u.huerde` mit ein — dieselbe Stelle,
            // an der die volle Puste-Gutschrift oben bereits greift (`u.huerde>0`). Nur
            // Climbing setzt `rastUnter`; jede andere Bahn liest hier `undefined<Zahl`,
            // also `false`, und bleibt unveraendert.
            if(hTyp==="STEHEN" && u.rastUnter!=null && u.reserveMax>0 && u.reserve/u.reserveMax<u.rastUnter){
              u.huerde=Math.max(u.huerde,(A.rastZeit??1.2));
              u.rastCount=(u.rastCount||0)+1;
              if(A.balanceSteigungGrad)u.balance=Math.min(1,(u.balance??1)+0.40*(0.5+(u.GLEICHGEWICHT||0)/200));
              feedRoutine(u.seite,u.n+" rastet an der Exe — Puste bei "+Math.round(100*u.reserve/u.reserveMax)+" %.");
            }
            // (S-N2: kriechend ist der Zeitverlust (1-k) der Stationsdauer; ohne Schalter *1.)
            u.hindernisZeit=(u.hindernisZeit||0)+Math.max(0,u.huerde-huerdeVor)*(u.kriechK?1-u.kriechK:1);
            // FALLEN-PROTOKOLL (Takeshi's Castle, B.5/B.6 des Plans): je Falle Typ, Skill,
            // Stopp-Anteil und Ausgang — schreibt nur, liest nie zurueck in die Simulation,
            // deshalb bit-identisch fuer jede Bahn ohne `takeshi:true` (Spurt inklusive, das
            // ebenfalls hindernisTypen fuehrt). Gelesen wird es einzig von burgpunkte() und
            // der Takeshi-Wertung (MOTOREN["takeshis-castle"].wert).
            // `stoppAnteil` bleibt BEWUSST der reine Koennens-Anteil (1 - 0,8 x Skill/100)
            // und traegt den `stufePreis`-Faktor NICHT mit: die Schwierigkeit der Falle
            // steht in den Burgpunkten schon als `fallenStufe`-Multiplikator (s.
            // burgpunkte()), ein zweites Mal hier waere sie quadratisch drin. Die
            // Wertungsformel bleibt dadurch Zeichen fuer Zeichen die gemessene aus #810.
            u.fallen=u.fallen||[]; u.fallen.push({typ:hTyp,skill:hSkill,stoppAnteil:(1-0.8*hSkill/100),aus:'sauber'});
            // TON (Ziel 3, A4, 10.09.): Falle ausgeloest. `A.takeshi` gated, weil dieser
            // Zweig auch fuer Spurt laeuft (s. Kommentar oben, "hindernisTypen fuehrt");
            // ohne die Gate wuerde bei Spurt der Takeshi-Fallenton mitlaufen. Reine
            // sfx()-Praesentation, kein rr()-Aufruf, keine Score-Mutation.
            if(A.takeshi)sfx("takeshis-castle","falle");
            // GEDRAENGE AN DER FALLE (Chris 06.09.: "so chaotisch ... jeder versucht zu
            // ueberleben"; docs/design/takeshi-chaos-tackle-plan-06-09.md, Abschnitt 3.1).
            // Das ist der Knock-Knock-Modus der Sendung: alle stuermen gleichzeitig auf
            // dieselbe Tuer, und wer mit vieren zugleich ankommt, braucht laenger. Beide
            // Seiten zaehlen — der Pulk kennt keine Vereine.
            //
            // OUTSMART, Saeule "die Luecke im Pulk" (Chris 06.09.: "gegner ... outsmarten,
            // weil takeshi ja als blaue diszi int awareness braucht"): mit `lesen:true`
            // zaehlt das BESSERE aus WUCHT ("Durchbrettern") und TECHNIK ("Falle lesen",
            // dort sitzen Intelligence 36 und Awareness 30). Der Bulle schiebt sich durch,
            // der Kluge sieht die Luecke. Gemessen ist genau dieser Schalter der einzige
            // im ganzen Versuch, der rho HEBT: 0,857 ohne, 0,878 mit (Abschnitt 3.2).
            //
            // KEIN rr()-Aufruf. Die Zufallsfolge jeder Bahn ohne `gedraenge` — Spurt,
            // Staffel, Zeitfahren, Klettern — bleibt dadurch Zug fuer Zug dieselbe.
            if(A.gedraenge){
              const G=A.gedraenge;
              const andere=LAEUFER.filter(o=>o!==u&&o.fertig==null&&Math.abs(o.pos-h)<=(G.radius??0.025)).length;
              // POD-DICHTE (02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 5.2): im
              // Vier-Team-Rennen stehen doppelt so viele Laeufer auf derselben Strecke. Die Bahnen
              // wachsen mit (BAHNEN_N), der Engpass an der Falle wuchs bisher NICHT mit — er zaehlt
              // nach Streckenposition, nicht nach Bahn. Das verdoppelte den Pulk-Preis je Falle und
              // frass den Tempo-Kanal (Speed/Stamina/Health lasen im Pod fast 0 %, Pp 26,5). Der
              // Pulk wird deshalb auf die Duell-Dichte umgerechnet (x 2/N): der Engpass ist im
              // Pod so viel breiter wie die Bahn. Im Duell ist der Faktor 1 (`bahnPodKader===null`),
              // dort rechnet die Zeile Zeichen fuer Zeichen wie vorher.
              const pulk=bahnPodKader?andere*2/bahnSeitenN():andere;
              const extra=Math.max(0,pulk-(G.frei??1));
              if(extra>0){
                const schieb=G.lesen?Math.max(u.WUCHT,u.TECHNIK):u.WUCHT;
                const preis=(G.preis??0.10)*extra*(1-0.8*schieb/100)*(bahnKursChaos||1);
                u.huerde+=preis; u.gedraengt=(u.gedraengt||0)+1; u.gedraengeZeit=(u.gedraengeZeit||0)+preis;
                // Derselbe Bucher wie oben: das Gedraenge ist Teil des Zeitpreises DIESER
                // Station, nicht der Laufstrecke dazwischen.
                u.hindernisZeit=(u.hindernisZeit||0)+preis;
                u.fallen[u.fallen.length-1].gedraenge=extra;
                // SICHTBARES GEDRAENGE (docs/design/takeshi-animationen-hilfe-behinderung-
                // recherche-06-09.md, Abschnitt 1.2/1.5): derselbe Ring, der im Kampf eine
                // Betaeubung markiert, liest sich an der Falle als Pulk-Welle. Reine
                // Zeichnung -- effekt() liest nur Bildschirmkoordinaten, schreibt nichts
                // zurueck, kein rr()-Aufruf. laeuferXY() statt camX/bahnY direkt: Takeshi
                // laeuft auf der ROUTE (istRoute()), deren Bildschirmkoordinaten von der
                // geraden Bahn abweichen (Catmull-Rom-Kurve statt x=pos*Breite) --
                // laeuferXY() kennt beide Faelle bereits (s. dort), camX/bahnY allein waere
                // fuer die Route falsch platziert.
                { const p=laeuferXY(u); effekt({typ:"welle",x:p.x,y:p.y,r:34,seite:u.seite,dauer:.5}); }
                schwebe({...laeuferSchwebeXY(u,-20),txt:"im Gedränge",life:.8,crit:false,_laeufer:u.id});
                // Ticker EINMAL je Falle und Pulk (ab `melden` Mitlaeufern). Je Laeufer
                // gemeldet waren es 39 Zeilen in einem Rennen — das haette die Fallen
                // aus dem Ticker gedraengt, statt sie zu wuerzen.
                const hi=HUERDEN_N().indexOf(h);
                if(extra>=(G.melden??1) && !bahnGedraengeGemeldet.has(hi)){
                  bahnGedraengeGemeldet.add(hi);
                  feed(u.seite,"Gedränge an "+(A.hindernisWort||"Hürde")+" "+(hi+1)+" — "+(andere+1)+" Mann an einer Stelle, "+u.n+" mittendrin.");
                  // ENTFERNT (Audit-Punkt 7, Abschnitt 3.4): TK-4 hatte hier einen eigenen,
                  // ungedrosselten callout()-Banner ("Gedränge!") -- `gedraenge` ist exklusiv
                  // Takeshis eigene BAHN_ART-Konfiguration (Spurt setzt sie nie), und ein
                  // Gedraenge ist kein Ausscheiden/Zieleinlauf/Fuehrungswechsel. Die
                  // Ticker-Zeile direkt darueber (Play-by-Play) und der Schwebetext/die
                  // Welle am Laeufer bleiben unveraendert -- nur der eigene Banner faellt weg.
                }
              }
            }
          }
          // PUSTE AM HINDERNIS (13.09.) — Chris: "ja das kann es beeinflussen je nach
          // hindernis aber MUSS nicht zwangsweise haengt von art und schwierigkeit ab".
          // `pusteHindernis` (s. BAHN_ART) sagt je HINDERNISART, wie stark Muedigkeit dort
          // zahlt; multipliziert mit der SCHWIERIGKEIT aus `fallenStufe`. Beide Kategorien
          // standen bereits im Rezept — hier wird nichts neu kategorisiert.
          //
          // NACH #909 neu aufgesetzt: jene PR hat denselben Block umgebaut (`koennen`/
          // `durch` statt roher TECHNIK/WUCHT) und berechnet `hTyp` bereits weiter oben —
          // der Abzug nutzt jetzt DIESE Groesse, statt sie ein zweites Mal zu bestimmen.
          // Er sitzt bewusst NACH beiden Wuerfen im Text, aber VOR ihnen in der Rechnung:
          // er verschiebt nur die Schwelle, nie die Zahl oder Reihenfolge der rr()-Wuerfe.
          //
          // `pusteAbzug` ist 0, solange die Puste voll ist, und eine Bahn OHNE
          // `pusteHindernis` (Spurt, Staffel, Zeitfahren, Klettern) bekommt ihn nie: fuer
          // die bleibt der Block Zeichen fuer Zeichen der alte, inklusive der Zufallsfolge.
          let pusteAbzug=0;
          if(A.pusteHindernis&&hTyp&&u.reserveMax>0){
            const empf=A.pusteHindernis[hTyp]||0;
            const stufe=(A.fallenStufe||{})[hTyp]||1;
            const leerAnteil=Math.max(0,1-u.reserve/u.reserveMax);
            pusteAbzug=empf*(stufe/3)*leerAnteil;
          }
          // WER DIESE FALLE MEISTERT — UND NICHT: WER FALLEN ALLGEMEIN MEISTERT.
          //
          // Chris 13.09., nach einem live geschauten Rennen: "bei takeshi sollen nicht ALLE
          // spieler immer gefuehlt an allen fallen hin fallen sondern man soll nen
          // unterschied sehen ob jemand eine meistert und dadurch aufholt oder eben
          // hinfaellt ... das kann auch n 80er sein der stark bei hindernissen ist und
          // dazwischen nur avg."
          //
          // NACHGEMESSEN (docs/design/takeshi-hindernis-vs-strecke-recherche-13-09.md,
          // Abschnitt 1): ein Unterschied WAR da — oberstes TECHNIK-Fuenftel 65,1 % sauber
          // gegen 37,9 % im untersten —, aber er haengt an EINER Groesse. Der `hTyp` der
          // Falle entschied bis hier NUR ueber die Stoppdauer, NIE ueber Gelingen oder
          // Sturz: an einer Wendigkeits-, Wucht-, Willens- und Nehmerqualitaets-Falle
          // wuerfelte jeder mit derselben TECHNIK. Damit gab es die Geschichte "ER kommt
          // an DIESER Falle durch, wo der andere liegt" mechanisch gar nicht — nur "der
          // Techniker kommt ueberall etwas oefter durch".
          //
          // `fallenKoennen` mischt das Koennen zum TYP der Falle in den Sauber-Wurf,
          // `fallenDurchbruch` dasselbe in den Durchbruch-Wurf. Das ist KEIN neuer Kanal:
          // dieselben fuenf Sub-Skills entscheiden bereits die Stoppdauer derselben Falle
          // (`hSkill` oben), und ihr Mittel IST nach `mengeAusEignung` die Eignung — der
          // Wurf wird damit nicht lauter, sondern breiter aufgestellt. Gemessen hebt das
          // rho sogar leicht, weil TECHNIK der mit der Eignung am schwaechsten laufende
          // Sub-Skill ist (r=0,60) und die anderen vier zwischen 0,67 und 0,88 liegen.
          //
          // Ohne die zwei Felder (jede andere Bahn, Spurt eingeschlossen) sind `koennen`
          // und `durch` Zeichen fuer Zeichen `u.TECHNIK` bzw. `u.WUCHT`, und rr() wird in
          // genau denselben Faellen und in derselben Reihenfolge gerufen.
          let koennen=u.TECHNIK, durch=u.WUCHT;
          if(hTyp){
            const mK=A.fallenKoennen??0, mD=A.fallenDurchbruch??0;
            if(mK)koennen=(1-mK)*u.TECHNIK+mK*hSkill;
            if(mD)durch=(1-mD)*u.WUCHT+mD*hSkill;
          }
          // SEINE FALLE — UND SEINE SCHWACHSTELLE, im Ticker (`fallenMelden`).
          //
          // `stark`/`schwach` fragen nur, ob der Sub-Skill DIESER Falle der hoechste bzw.
          // niedrigste der fuenf Fallentypen dieses Laeufers ist, und ob er weit genug von
          // der Mitte weg liegt (`fallenMelden` ist die Schwelle in Punkten). Reine
          // Anzeige: kein rr(), kein Schreiben in u.* ausser der Melde-Buchhaltung, kein
          // Einfluss auf burgpunkte()/wert(). Je Station hoechstens eine Glanz- und eine
          // Patzer-Zeile (bahnKoennenGemeldet) — sonst stuenden bei zwoelf Laeufern
          // vierzehn mal zwoelf Zeilen im Ticker.
          const meldeTyp=(A.fallenMelden&&hTyp&&A.fallenStufe)?(()=>{
            const T=Object.keys(A.fallenStufe); if(T.length<2)return null;
            let hoch=T[0],tief=T[0];
            for(const t of T){ if((u[t]||0)>(u[hoch]||0))hoch=t; if((u[t]||0)<(u[tief]||0))tief=t; }
            const mitte=T.reduce((s,t)=>s+(u[t]||0),0)/T.length;
            if(hTyp===hoch && hSkill-mitte>=A.fallenMelden)return "stark";
            if(hTyp===tief && mitte-hSkill>=A.fallenMelden)return "schwach";
            return null;
          })():null;
          const meldeStation=HUERDEN_N().indexOf(h);
          // SP-1: STATIONSNAME IM AKKUSATIV (Abschnitt 3.3), nur wenn die Disziplin eine
          // Namensliste fuehrt (heute nur Spurt) -- jede andere Bahn (Staffel/Climbing/
          // Takeshi) bleibt bei ihrem generischen `hindernisWort` unveraendert.
          const wortAkk=(A.hindernisWorte||[])[meldeStation];
          const melde=(art2,txt)=>{
            const key=meldeStation+"|"+art2;
            if(bahnKoennenGemeldet.has(key))return;
            bahnKoennenGemeldet.add(key); feed(u.seite,txt);
          };
          if(A.umsetzBasis){
            // ================================================================================
            // CLIMBING-EIGENER GRIFF-BLOCK (PR 2, Gegencheck 3.3/3.7/4). Eigene Kopie statt
            // eines dritten Zweigs im generischen Block — "eine Kopie, ein Faktor,
            // vergleichen" (Projekt-Konvention). Gated EXKLUSIV auf `A.umsetzBasis`, das nur
            // Climbing setzt: jede andere Bahn faellt in den `else`-Zweig unten, Zeichen fuer
            // Zeichen der alte, ungeaenderte Code.
            //
            // PRIMAER-/NEBENWEG (Gegencheck 3.7/4, Konzept 4, "mehrere Wege zum Erfolg" aus
            // CLAUDE.md): der Primaerweg ist die Griffart selbst (`koennen`, oben schon zur
            // Griffart gemischt). Nebenweg 1 ist der Kraftzug (WUCHT) — entfaellt an der
            // Zange, wo WUCHT bereits der Primaerweg ist. Nebenweg 2 ist das Umsetzen
            // (WENDIGKEIT) — entfaellt am Sloper aus demselben Grund. Balance senkt JEDEN
            // der drei Wuerfe gleich (`balanceAbzug`, dieselbe Form wie `pusteAbzug`:
            // verschiebt nur die Schwelle, nie Zahl/Reihenfolge der `rr()`-Wuerfe).
            const balanceAbzug=(A.balanceAbzugGrad??0)*(1-(u.balance??1));
            const technik=Math.min(0.97,Math.max(0.02,(A.technikBasis??0.35)+koennen*(A.technikSpanne??0.0065)-pusteAbzug-balanceAbzug));
            if(rr()<=technik){                             // PRIMAERWEG: sauber
              if(meldeTyp==="stark"){
                schwebe({...laeuferSchwebeXY(u,-20),txt:"seine Falle",life:.9,crit:false,_laeufer:u.id});
                melde("stark",u.n+" spaziert durch "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
                  " — "+((A.lang||{})[hTyp]||hTyp)+" ist seine Stärke.");
              }
              continue;
            }
            if(hTyp!=="WUCHT"){
              const wucht=Math.min(0.92,Math.max(0.02,(A.wuchtBasis??0.10)+durch*(A.wuchtSpanne??0.0090)-pusteAbzug-balanceAbzug));
              if(rr()<=wucht){                             // NEBENWEG 1: Kraftzug
                u.reserve=Math.max(0,u.reserve-(A.wuchtKraft??14));
                u.stolper=A.wuchtZeit??0.12;
                u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
                u.durchbruch=(u.durchbruch||0)+1;
                if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='durchbruch';
                u.balance=Math.max(0,(u.balance??1)-(A.balanceKraftzug??0));
                schwebe({...laeuferSchwebeXY(u,-20),txt:"zieht durch",life:.8,crit:false,_laeufer:u.id});
                feedRoutine(u.seite,u.n+" zieht den Kraftzug durch.");
                continue;
              }
            }
            if(hTyp!=="WENDIGKEIT"){
              const umsetz=Math.min(0.92,Math.max(0.02,(A.umsetzBasis??0.10)+u.WENDIGKEIT*(A.umsetzSpanne??0.0080)-pusteAbzug-balanceAbzug));
              if(rr()<=umsetz){                            // NEBENWEG 2: Umsetzen (NEU)
                u.stolper=A.umsetzZeit??0.45;
                u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
                u.umgesetzt=(u.umgesetzt||0)+1;
                if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='umsetzen';
                u.balance=Math.max(0,(u.balance??1)-(A.balanceUmsetzen??0));
                schwebe({...laeuferSchwebeXY(u,-20),txt:"setzt um",life:.8,crit:false,_laeufer:u.id});
                feed(u.seite,u.n+" setzt den Fuß neu und findet die Linie wieder.");
                continue;
              }
            }
            // ABRUTSCHEN (A-2 "zurueck zur Exe", Gegencheck 3.3, drei Aenderungen):
            //   1. Die HOECHSTMARKE zaehlt (u.hoch, s. stepSpurt oben/bahnRangliste()/
            //      MOTOREN.climbing.wert() unten), nicht `u.pos` nach dem Sturz.
            //   2. Balance wird GEDECKELT (min), nicht auf einen Wert GEHOBEN — ein Sturz
            //      belohnt niemanden.
            //   3. Kein Puste-Regen im Seil haengen: dieser Zweig setzt `u.huerde` NICHT,
            //      also greift die volle Rast-Gutschrift (nur bei `u.huerde>0`) hier nie.
            // Deckel "hoechstens ein Abschnitt" ist durch die Zonen-Abstaende (zwei bis drei
            // Griffe) automatisch erfuellt, keine zusaetzliche Klemme noetig.
            const zoneUnter=(A.zonen||[]).filter(z=>z<h).sort((x,y)=>y-x)[0] ?? 0;
            // STURZ-ANIMATION (Bug 3, reine Anzeige): `u.pos` selbst springt weiterhin in
            // diesem einen Frame auf `zoneUnter` -- daran haengt `wert()`/`bahnRangliste()`
            // ueber `u.hoch`, das bleibt unangetastet. `vizFallVon`/`vizFallT` sind
            // ausschliesslich fuer `climbAnzeigeAnteil()` (zeichneWand/laeuferXY, s. dort) --
            // derselbe Zaehl-statt-Zustand-Trick wie `u.ansageBei=rennT` zwei Bildschirme
            // weiter oben. Kein rr(), keine Rueckwirkung auf u.pos/u.hoch/tempoVon().
            u.vizFallVon=u.pos;
            u.vizFallT=rennT;
            u.pos=zoneUnter;
            u.abgerutscht=(u.abgerutscht||0)+1;
            if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='sturz';
            const robustFaktor=Math.max(0.45,1-u.ROBUST*(A.abrutschROBUST??0.0045));
            u.stolper=(A.abrutschZeit??0.90)*robustFaktor;
            if(BA().wendigErholt)u.stolper*=Math.max(0.35,1-u.WENDIGKEIT*BA().wendigErholt);
            u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
            u.reserve=Math.max(0,u.reserve-(A.stolperKraft??8)*robustFaktor);
            u.gestolpert++;
            u.balance=Math.min(u.balance??1,A.abrutschBalanceDeckel??0.6);
            // C2 (Fable-Ideen 30.09., Politur A, Klasse A): "MAN SIEHT, WARUM EINER FAELLT".
            // Liest ausschliesslich Werte, die dieser Frame bereits berechnet hat
            // (pusteAbzug/balanceAbzug oben, meldeTyp weiter oben) -- reine Text-/
            // Schwebetext-Verzweigung, kein rr(), kein neues Feld in der Wertung/in
            // bahnRangliste()/MOTOREN.climbing.wert(). Schwelle 0,01 filtert nur
            // Rundungsrauschen um exakt 0. Reihenfolge: Pump vor Balance vor Koennen,
            // weil Pump/Balance die Schwelle schon VOR dem Koennen-Wurf verschoben haben
            // (s. `technik=...-pusteAbzug-balanceAbzug` oben) -- die dominante Ursache ist
            // die, die den groesseren Abzug beigetragen hat.
            const pumpePct=u.reserveMax>0?Math.round(Math.max(0,1-u.reserve/u.reserveMax)*100):0;
            if(pusteAbzug>0.01 && pusteAbzug>=balanceAbzug){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"Hand öffnet sich",life:1.0,crit:true,_laeufer:u.id});
              feed(u.seite,u.n+" — die Hand geht auf, rutscht ab — Pumpe "+pumpePct+" %.");
            } else if(balanceAbzug>0.01 && balanceAbzug>pusteAbzug){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"zögert — fällt",life:1.0,crit:true,_laeufer:u.id});
              feed(u.seite,u.n+" zögert an "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+" — und fällt.");
            } else if(meldeTyp==="schwach" && !bahnKoennenGemeldet.has(meldeStation+"|schwach")){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"Fuß rutscht",life:1.0,crit:true,_laeufer:u.id});
              melde("schwach",u.n+" rutscht an "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
                " ab — "+((A.lang||{})[hTyp]||hTyp)+" ist nicht sein Fach.");
            } else {
              schwebe({...laeuferSchwebeXY(u,-20),txt:"rutscht ab",life:1.0,crit:true,_laeufer:u.id});
              feed(u.seite,u.n+" rutscht ab und fällt ins Seil bis zur letzten Exe zurück.");
            }
          } else {
          const technik=Math.min(0.97,Math.max(0.02,(A.technikBasis??0.35)+koennen*(A.technikSpanne??0.0065)-pusteAbzug));
          if(rr()<=technik){                               // sauber drueber
            // SP-2: STATIONSSTATISTIK (Abschnitt 3.3, Klasse A*). Nur Spurt fuehrt
            // `hindernisNamen`/eine Stationsanzeige -- Takeshi zaehlt hier zwar mit (der
            // Zweig ist derselbe fuer beide Bahnen), zeichnet die Zahl aber nirgends, s.
            // bodenSpurtGerade(). Reiner Anzeige-Zaehler, kein rr()-Aufruf, kein Ruecklesen.
            if(A.spurt)(spurtStationStats[meldeStation]=spurtStationStats[meldeStation]||{sauber:0,durch:0,sturz:0}).sauber++;
            // S-N5 TICKER FUER DIE SAUBERE STATION (nur mit QA-Schalter, kein rr()).
            if(A.spurt&&u.kriechK!=null)spurtStationSauber(u,meldeStation,wortAkk);
            if(meldeTyp==="stark"){
              schwebe({...laeuferSchwebeXY(u,-20),txt:"seine Falle",life:.9,crit:false,_laeufer:u.id});
              melde("stark",u.n+" spaziert durch "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
                " — "+((A.lang||{})[hTyp]||hTyp)+" ist seine Stärke.");
            }
            continue;
          }
          const wucht=Math.min(0.92,Math.max(0.02,(A.wuchtBasis??0.10)+durch*(A.wuchtSpanne??0.0090)-pusteAbzug));
          if(rr()<=wucht){                                 // durchgebrochen
            u.reserve=Math.max(0,u.reserve-(A.wuchtKraft??14));
            u.stolper=A.wuchtZeit??0.12;
            // Derselbe Bucher wie oben: der Kraftzug kostet Zeit an DIESER Station (der
            // Hauptkanal fuer Climbing, das kein `hindernisTypen`/`u.huerde` fuehrt, s.
            // Kopfkommentar von stepClimbing).
            u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
            u.durchbruch=(u.durchbruch||0)+1;
            if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='durchbruch';
            // SP-2: derselbe Zaehler wie oben, nur der WUCHT-Nebenweg ("⚡").
            if(A.spurt)(spurtStationStats[meldeStation]=spurtStationStats[meldeStation]||{sauber:0,durch:0,sturz:0}).durch++;
            schwebe({...laeuferSchwebeXY(u,-20),txt:"bricht durch",life:.8,crit:false,_laeufer:u.id});
            feedRoutine(u.seite,u.n+" nimmt "+(wortAkk||(BA().hindernisWort==="Griff"?"den Griff":"die "+BA().hindernisWort))+" mit Gewalt.");
            continue;
          }
          // WIE LANGE ER LIEGT, haengt an demselben Koennen wie das Gelingen — mit
          // `fallenStolper` am Koennen ZU DIESER Falle (`koennen` oben), sonst weiter an
          // TECHNIK allein. Ohne das Feld ist der Ausdruck Zeichen fuer Zeichen der alte.
          u.stolper=(BA().stolperGrund??0.45)+ (1-(BA().fallenStolper?koennen:u.TECHNIK)/100)*(BA().stolperSpanne??0.5);
          // WENDIGKEIT, WO ES KEINE SPUR ZU WECHSELN GIBT.
          //
          // Im Sprint entscheidet Wendigkeit ueber Bahnwechsel: in den Sog kommen, am
          // Vordermann vorbei, einem Gestuerzten ausweichen. Im Zeitfahren und an der Wand
          // gibt es davon nichts — kein Sog, keine Gegner in Reichweite. Damit war der
          // Wert dort TOTES GEWICHT, und gemessen las Awareness (sein Hauptbestandteil)
          // exakt 0 %, wo die Matrix 12 bzw. 8 sagt.
          //
          // Also bekommt er dort die Aufgabe, die er in Wirklichkeit hat: die Linie wieder
          // finden, den Griff neu setzen. Wer wendig ist, haengt kuerzer.
          if(BA().wendigErholt)u.stolper*=Math.max(0.35,1-u.WENDIGKEIT*BA().wendigErholt);
          if(BA().stolperKraft)u.reserve=Math.max(0,u.reserve-BA().stolperKraft);
          // Derselbe Bucher wie oben, jetzt mit dem endgueltigen (WENDIGKEIT-korrigierten)
          // Stolper-Wert des Sturzes.
          u.hindernisZeit=(u.hindernisZeit||0)+u.stolper;
          u.gestolpert++;
          if(u.fallen&&u.fallen.length)u.fallen[u.fallen.length-1].aus='sturz';
          // SP-2: dritter Zaehler ("✗"), s. beide Stellen oben.
          if(A.spurt)(spurtStationStats[meldeStation]=spurtStationStats[meldeStation]||{sauber:0,durch:0,sturz:0}).sturz++;
          // AUSSCHEIDEN — UEBER DIE NERVEN, NICHT UEBER EINEN ZAEHLER.
          //
          // Erste Fassung warf nach drei Stuerzen raus, egal bei wem. Gemessen trug damit
          // Torment 33,6 % (Matrix: 7) und Wille 8,9 % (Matrix: 22) — genau verkehrt
          // herum. Der Grund war logisch, nicht zufaellig: wenn jeder gleich viele Stuerze
          // vertraegt, entscheidet nur, wer sie VERMEIDET, und das ist Wucht. Wer
          // WIEDERAUFSTEHT, kam nie vor.
          //
          // Jetzt hat jeder ein Nervenkostuem aus seinem Willen. Ein Sturz kostet davon
          // einen festen Betrag; ist es leer, ist er raus. Wer zaeh ist, haelt fuenf
          // Stuerze aus, wer es nicht ist, zwei. Das ist die Disziplin, die die Matrix
          // beschreibt.
          if(BA().nervenKosten){
            // Was ein Sturz kostet, haengt an der Nehmerqualitaet — dort sitzt das
            // Publikum (Charisma 18), das einen wieder hochholt.
            u.nerven-=BA().nervenKosten*Math.max(0.45,1-u.ROBUST*0.0045);
          }
          if(BA().nervenKosten && u.nerven<=0){
            // AUSSCHEIDE-ORDNUNG NACH STRECKE, NICHT NACH REIHENFOLGE. Vorher platzierte
            // "90+rennFertig.length*0.001" den ZUERST Ausgeschiedenen am besten — verkehrt
            // herum: real gilt, wer laenger durchhaelt, hat mehr geleistet (Sasuke, ANW,
            // Takeshi ordnen alle nach erreichter Stufe). Jetzt nach `u.pos` (0..1 Strecke):
            // je weiter gekommen, desto naeher an den Finishern (< 90). Bericht Teil 2.2 (b) /
            // 3.3, Patch T0.
            u.raus=true; u.fertig=90+(1-u.pos)*10;
            rennFertig.push(u);
            // TON (Ziel 3, A4): dieser Zweig laeuft nur, wenn BA().nervenKosten gesetzt ist
            // -- exklusiv Takeshi (s. Katalog :18158) -- die A.takeshi-Gate ist hier nur
            // Verteidigung in der Tiefe, nicht die eigentliche Schranke.
            // N-Fix (PR 0.4 #5): "tor" war der Zielklang, semantisch falsch fuer ein
            // Ausscheiden (Review PR #883) -- die Strecke hat an drei Stellen echtes Wasser
            // (steine/brueckenball/schlamm), "platsch" (bislang toter Katalogeintrag) passt
            // zum "im Wasser landen"-Charakter des Scheiterns.
            if(A.takeshi)sfx("takeshis-castle","platsch");
            schwebe({...laeuferSchwebeXY(u,-20),txt:"ausgeschieden",life:1.4,crit:true,_laeufer:u.id});
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): ein Ausscheiden
            // ist seltenes, sofort verstaendliches Bild-Ereignis -- immer big, wie Chris'
            // Hockey-Vorbild (Tor immer big) es fuer diese Bahn-Disziplin vorschreibt.
            // TK-4 (Abschnitt 5.3): eine CAPTION_AUSSCHEIDEN-Zeile, der Banner 400 ms NACH
            // diesem Schwebetext ("die Pointe folgt dem Platscher, nicht davor", Craig
            // Charles' Muster) -- die Ticker-Zeile selbst bleibt sofort und unveraendert,
            // nur der Callout wartet (s. feed()s sechster Parameter, nach K5s `kind`).
            feed(u.seite,u.n+" scheidet aus — Nerven am Ende nach "+u.gestolpert+
              " Stürzen bei "+Math.round(u.pos*100)+" % der Strecke.",true,
              waehleCaption(CAPTION_AUSSCHEIDEN,u.n),"ausgeschieden",400);
            break;
          }
          // TON (Ziel 3, A4): Laeufer stuerzt (nicht ausgeschieden). Diese Zeile laeuft fuer
          // JEDE Bahn-Disziplin mit Huerden (Spurt, Staffel, Klettern, Zeitfahren, Takeshi),
          // deshalb dieselbe A.takeshi-Gate wie bei "falle" -- sonst hoerte man den
          // Takeshi-Sturzton auch im Spurt.
          if(A.takeshi)sfx("takeshis-castle","sturz");
          schwebe({...laeuferSchwebeXY(u,-20),txt:"stolpert",life:.9,crit:false,_laeufer:u.id});
          // TK-4 (Abschnitt 5.3) hatte hier einen eigenen "stuerzt schwer!"-Banner NUR fuer
          // einen Sturz an einer Drei-Sterne-Falle ("damit es selten bleibt") -- direkt ueber
          // callout(), also OHNE Drossel/Cooldown jeder Art. Gemessen (Audit-Punkt 7,
          // Messanhang 6.1) blieb es nicht selten: 31 verschiedene Banner in 69 s, 82 %
          // Sendezeit, "fast alle 'stuerzt schwer' mit nur wechselnder Pointe" -- ein Sturz ist
          // in Takeshi der Normalfall, keine Ausnahme (dieselbe Erkenntnis wie bei
          // buehneAuftrittBig()s Sturzquoten-Kommentar oben). ENTFERNT: `big` gilt fuer
          // Takeshi jetzt nur noch fuer Ausscheiden/Zieleinlauf/Fuehrungswechsel (Audit-
          // Punkt 7, Abschnitt 3.4) -- alle drei haben bereits eigene, davon unabhaengige
          // Bannerzeilen weiter unten/oben. Die Spurt-Wassergraben-Caption (anderes Chassis,
          // eigene, deutlich seltenere Bedingung) bleibt unveraendert.
          if(A.spurt && (A.hindernisBilder||[])[meldeStation]==="wasser"){
            callout(u.n+" stolpert!",waehleCaption(CAPTION_STURZ_WASSER,u.n),highlightTitel("sturz"));
          }
          // Die Gegenzeile zur Glanzzeile oben: er liegt an genau der Falle, die seine
          // schwaechste Seite abfragt. Ersetzt die Standardzeile, statt sie zu verdoppeln.
          if(meldeTyp==="schwach" && !bahnKoennenGemeldet.has(meldeStation+"|schwach")){
            melde("schwach",u.n+" liegt an "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
              " — "+((A.lang||{})[hTyp]||hTyp)+" ist nicht sein Fach.");
          } else {
            // T-STURZ (Takeshi-Ticker-Paket, 07.10., docs/design/takeshi-ticker-paket-plan-
            // 07-10.md, korrigiert nach Opus-Review): bisher ohne stufe, also "normal"
            // (budgetiert, aber am Budget-Wettbewerb beteiligt) -- derselbe Kommentar direkt
            // oberhalb dieser Stelle sagt es selbst: "ein Sturz ist in Takeshi der
            // Normalfall, keine Ausnahme". Der Schwester-Zweig "nimmt ... mit Gewalt"
            // (Z. 40001, durchbruch-Fall) ist laengst feedRoutine(); dieser Sturz-Fall blieb
            // es nicht. Gemessen 49 Zeilen je Rennen (zweithaeufigstes Ereignis ueberhaupt)
            // -- diese verdraengten im Budget-Wettbewerb die selteneren, interessanteren
            // Normal-Zeilen (Gedraenge, Rempler).
            // NUR TAKESHI, nicht pauschal jede Bahn mit Huerden: der Rempler-Kommentar eine
            // Funktion weiter oben trifft fuer die Haeufigkeit genau dieselbe Unterscheidung
            // ("selten genug ... IN TAKESHI ... AUSSER ... Spurt ... bleibt unveraendert"),
            // und derselbe A.takeshi-Schalter steuert direkt daneben schon den Sturz-Ton
            // (Z. 40078, "sonst hoerte man den Takeshi-Sturzton auch im Spurt"). Die erste
            // Fassung dieses Fixes hatte das uebersehen und feedRoutine() fuer ALLE Bahnen
            // mit Huerden gesetzt -- das nahm Spurt 19 Sturz-Zeilen aus dem Ticker, obwohl
            // Spurt nie ueber der Schranke lag und laut jenem Kommentar dort seltener und
            // damit weiterhin ticker-wuerdig bleiben soll.
            const sturzZeile=u.n+(BA().hindernisWort==="Griff"?" greift daneben.":" reißt "+(wortAkk||("die "+BA().hindernisWort))+".");
            if(A.takeshi)feedRoutine(u.seite,sturzZeile); else feed(u.seite,sturzZeile);
          }
          }
        }
      }

      // TACKLE. Wer Wucht hat und einen Gegner in Reichweite, kann zulangen — kostet ihn
      // selbst Tempo. Ob er es TUT, haengt an seiner Persoenlichkeit, nicht am Zufall.
      // KONTAKT-SCHRITT 0 (16.11.): die Tabelle steht jetzt als `kb` in KONTAKT_BASIS (s. dort),
      // Zahlen identisch (kb/100). Bereinigt: der nie vergebene Typ `taktiker` (0,3) ist raus,
      // `beschuetzer` steht ausdruecklich auf seinem bisherigen Rueckfall 0,5 -- beides ohne
      // Verhaltensaenderung, weil u.pers nur Werte aus leitePers() oder "duellant" annimmt.
      // KONTAKT-SCHRITT 1 (Pilot Spurt, s. kontaktBahnVersuch): K ist null ohne Flag, bei {stufe:0}
      // und in Takeshi (eigener Pilot, Schritt 3) -- dann laeuft alles unten wie vorher. Stufe 3
      // liest die Kontaktbereitschaft MIT Traits aus dem Profil, sonst die Grundtabelle.
      const KK=(BA().kontakt&&!BA().takeshi&&!BA().tackleAusweichen)?kontaktStufenVon(BA().kontakt):null;
      const K=KK&&KK.aktiv?KK:null;
      const willTackeln=(K&&K.s3)?kontaktProfilBahn(u,K).kb/100:kontaktBereitschaftBahn(u);
      // Gemessen hat Torment im Spurt 0 % getragen, obwohl die Matrix es mit 14 fuehrt.
      // Ein Teil davon war die Schwelle: bei WUCHT > 45 kamen ueber ein ganzes Rennen rund
      // ein Rempler zustande, und was einmal passiert, entscheidet nichts.
      // WIE OFT er zulangt, hing bisher NUR an der Persoenlichkeit — die Wucht war eine
      // Schwelle und darueber fast wirkungslos. Damit kaufte mehr Torment so gut wie
      // nichts, und gemessen trug es 2,2 % bei einem Matrixgewicht von 14. Jetzt kauft
      // Wucht auch Gelegenheiten, nicht nur Durchschlagskraft.
      // SPERRE IM HINDERNIS (Paket B): wer im Hindernis-Stopp steht, rempelt nicht und wird
      // nicht gerempelt — sonst ist der Stopp an der Wand Freiwild, und der Zeitpreis, der
      // Dexterity tragen soll, wird zur Torment-Praemie.
      // REMPLER NUR IM FENSTER VOR EINER FALLE (Takeshi's Castle, Chris 06.09.;
      // docs/design/takeshi-chaos-tackle-plan-06-09.md, Abschnitt 2/3.1). Recherchiert:
      // Kandidat-gegen-Kandidat-Kontakt war in der Sendung nie das Spiel auf freier
      // Strecke — der Gegner war die Garde oder die Falle. Was es zwischen Kandidaten
      // gab, war das Gedraenge am Engpass: alle stuermen zugleich auf die Tuer, den Steg,
      // die Wand. `tackleFenster` nimmt das woertlich: gerempelt wird nur in den letzten
      // 5 % Strecke VOR einer Falle.
      //
      // Fuer Spurt (kein `tackleFenster`, kein Chaos-Kurs) ist `tackleOk` Zeichen fuer
      // Zeichen die alte Bedingung, `(bahnKursChaos||1)` ist 1, `tackleSpur??1.6` ist 1,6
      // und `tackleCd??1.8` ist 1,8 — rr() wird in genau denselben Faellen und in
      // derselben Reihenfolge gerufen wie vorher. Deshalb bleiben Spurt, Staffel,
      // Zeitfahren und Klettern bit-identisch.
      //
      // `tackleAlleSeiten` (+ `tackleSpur`, sonst wirkungslos, weil eigene Laeufer zwei
      // Spuren auseinander starten) macht "jeder gegen jeden" moeglich; gemessen tragfaehig
      // (0,868/0,881), aber Chris' Entscheidung 06.09.: NUR gegen die gegnerische Seite —
      // die Olympiade ist ein Vereinsspiel, und die Boxscore-Spalten sind seitenweise
      // gedacht. Beide Felder bleiben im Motor, sind in BAHN_ART nicht gesetzt.
      const TA=BA();
      let tackleOk=TA.tackle && u.tackleCd<=0 && !(u.huerde>0) && u.WUCHT>(TA.tackleAb??45);
      if(tackleOk && TA.tackleFenster){
        const naechste=HUERDEN_N().find(hh=>hh>u.pos);
        tackleOk=naechste!=null && (naechste-u.pos)<=TA.tackleFenster;
      }
      if(tackleOk && rr()<willTackeln*dt*(TA.tackleRate??1.6)*(bahnKursChaos||1)){
        const opfer=LAEUFER.filter(o=>o!==u&&(TA.tackleAlleSeiten||o.seite!==u.seite)&&o.fertig==null&&!(o.huerde>0)
          && Math.abs(o.bahnZ-u.bahnZ)<=(TA.tackleSpur??1.6) && Math.abs(o.pos-u.pos)<(TA.kursF?0.035/TA.kursF:0.035)
          // SCHUTZREGELN 3 und 6 (Kontakt-Schritt 1, nur mit Flag): Opfer in der Schonfrist und
          // jeder auf den letzten 5 % der Strecke sind kein Ziel. Ohne K steht hier `true`.
          && (!K||!K.schutz||(kontaktZustandVon(o).schonBis<=rennT
               && o.pos<KONTAKT_BAHN.sperreAb && u.pos<KONTAKT_BAHN.sperreAb)));
        // KONTAKT-ZAEHLER (Schritt 0): WeakMap, kein Feld, kein rr(). Bei gesetztem Flag zusaetzlich
        // die Schatten-Buchhaltung: Profil-Schwelle pMin gegen die geschaetzte Aussicht (wuerde er
        // nach Stufe 2 zulangen?) und eine Ziehung aus dem EIGENEN Strom -- ohne jede Wirkung.
        kontaktZaehle(u,"anlauf");
        if(!opfer.length)kontaktZaehle(u,"ohneZiel");
        if(opfer.length){
          // SCHUTZREGEL 4 (nur mit K): Ziel nach Naehe, nicht nach Platzierung (bei Gleichstand
          // die kleinere id, damit die Wahl deterministisch bleibt). Ohne K die alte Sortierung.
          const o=K&&K.schutz
            ?opfer.sort((a,b)=>(Math.abs(a.pos-u.pos)-Math.abs(b.pos-u.pos))||(a.id-b.id))[0]
            :opfer.sort((a,b)=>b.pos-a.pos)[0];
          kontaktZaehle(u,"versuch"); kontaktZaehle(o,"angegangen");
          if(K){ kontaktBahnVersuch(u,o,TA,K); }
          else {
          if(TA.kontakt){
            const pr=kontaktProfilEinheit(u), aussicht=u.WUCHT/((u.WUCHT+(o.ROBUST||0))||1);
            kontaktZaehle(u,aussicht>=pr.pMin?"schattenUeberPMin":"schattenUnterPMin");
            if(kontaktRr()<0.5)kontaktZaehle(u,"schattenStromHalb");
            kontaktZaehle(u,"schattenStromZug");
          }
          // Der Rempler kostet den Remplenden weniger, als er den Getroffenen kostet —
          // sonst waere Wucht ein Nachteil, und genau das hat die Messung gezeigt:
          // torment machte LANGSAMER (-0,31 s), obwohl die Matrix es mit 14 fuehrt.
          // Vorher: 0,5 s eigenes Bremsen gegen 0,35-0,95 s beim Opfer, dazu 1,5-facher
          // Kraftverbrauch fuer den Taeter. Jetzt halb so teuer, dafuer haerter.
          u.tackleCd=TA.tackleCd??1.8; u.kraft=TA.tackleKosten??0.26; u.tackles++;
          // u.lungeVis: REIN KOSMETISCHER Timer fuer die Stoss-Pose in zeichneSpurt (Item 2,
          // takeshi-animationen-hilfe-behinderung-recherche-06-09.md, Abschnitt 1.3). Vorher
          // hing die Pose an u.kraft, und Takeshi setzt tackleKosten:0 (gemessen, Abschnitt 1.3
          // dort) -- der Rempler zahlte dort nie den Tempo-/Kraftverbrauchs-Malus und bekam
          // deshalb auch nie die Pose zu sehen. u.lungeVis wird NUR hier gesetzt, NUR beim
          // Zeichnen gelesen (zeichneSpurt) und NIRGENDS sonst -- die Bedingung aus dem
          // Bericht, ohne die die Trennung von u.kraft wirkungslos waere. Fester Wert (0,26s)
          // statt TA.tackleKosten: die Pose soll fuer JEDE Bahn mit tackle:true gleich lang zu
          // sehen sein, unabhaengig davon, was der jeweilige Tempo-Malus gerade betraegt.
          u.lungeVis=0.26;
          // OUTSMART, Saeule "Gegner lesen" (Chris 06.09.: "faende es halt cool wenn man
          // gegner dort auch outsmarten kann"). Bevor das Duell WUCHT gegen ROBUST faellt,
          // darf das Opfer den Rempler KOMMEN SEHEN und ihn ins Leere laufen lassen:
          // TECHNIK des Opfers gegen WUCHT des Taeters, dieselbe Duell-Form wie `stark`,
          // mal 0,35 — bei gleichen Werten 17,5 %, ein Kluger gegen einen Schwachen bis
          // 26 %. Der Taeter zahlt Abklingzeit und Kraft trotzdem, er ist ins Leere
          // gelaufen. Eine LINEARE Fassung (`{basis,spanne}`, auch gebaut) kostete
          // gemessen 0,017 rho; die Duell-Fassung liegt im Rauschen (Abschnitt 3.2/4.1,
          // Variante P10 — Chris' Entscheidung 06.09.: einbauen).
          // Eigener rr()-Aufruf NUR hinter dem Feld — ohne `tackleAusweichen` faellt kein
          // zusaetzlicher Wurf an, Spurt bleibt bit-identisch.
          //
          // DIE KLAMMER UM DEN NENNER IST DIE GANZE POINTE (Review-Fund 06.09.). Vorher
          // stand `duell*T/(T+W||1)`, und `/` bindet staerker als `||` — der Ausdruck war
          // also `(duell*T/(T+W)) || 1`, das Null-Gate lag am ERGEBNIS statt am Nenner.
          // Wer TECHNIK 0 hat, bekam damit ausw = 1 und nach dem Deckel 75 % Ausweichquote,
          // also genau das Gegenteil des Gemeinten. Heute faellt es nicht auf, weil
          // spurtWerte jeden Sub-Skill auf mindestens 1 klemmt und `tackleAb` WUCHT > 30
          // verlangt (der Nenner kann gar nicht 0 werden) — es ist eine Falle fuer das
          // naechste Rezept, nicht ein Fehler von heute. Nachgemessen: die Rangtreue-Zahlen
          // aller zwanzig Disziplinen sind vor und nach dieser Klammer ziffernidentisch.
          const ausw=TA.tackleAusweichen?(TA.tackleAusweichen.duell!=null
              ?TA.tackleAusweichen.duell*(o.TECHNIK||0)/(((o.TECHNIK||0)+u.WUCHT)||1)
              :(TA.tackleAusweichen.basis??0)+(o.TECHNIK||0)*(TA.tackleAusweichen.spanne??0)):0;
          if(TA.tackleAusweichen && rr()<Math.min(0.75,ausw)){
            o.ausgewichen=(o.ausgewichen||0)+1;
            kontaktZaehle(o,"ausgewichen"); kontaktZaehle(u,"insLeere");
            // AUSWEICHEN SICHTBAR (dieselbe Quelle wie oben): ein kurzer Ausweich-Ruck neben
            // dem Opfer, derselbe Farbverlauf-Baustein wie beim Windschatten-Sog. Deutet die
            // Seitwaertsbewegung nur an -- u.pos/u.bahnZ selbst aendern sich nicht.
            // laeuferXY() statt camX/bahnY direkt, s. Begruendung beim Gedraenge-Effekt oben.
            { const p=laeuferXY(o); effekt({typ:"spur",x:p.x-10,y:p.y,x2:p.x+16,y2:p.y-16,seite:o.seite,dauer:.4}); }
            schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"weicht aus",life:.9,crit:false,_laeufer:o.id});
            feed(o.seite,o.n+" sieht "+u.n+" kommen und lässt ihn ins Leere laufen.");
          } else {
            const stark=u.WUCHT/(u.WUCHT+o.ROBUST);
            if(rr()<stark){
              kontaktZaehle(u,"treffer"); kontaktZaehle(o,"getroffen");
              o.stolper=0.55+stark*0.9; o.reserve=Math.max(0,o.reserve-18); o.getackelt++;
              // REMPLER-TREFFER SICHTBAR: derselbe Bogenschlag, der im Kampf jeden Treffer
              // markiert (effektFuer/"hieb"). u.lungeVis (s. unten) loest zugleich die
              // vorhandene Stoss-Pose aus -- getrennt von u.kraft, das den gemessenen
              // Tempo-/Kraftverbrauchs-Malus traegt und hier unveraendert bleibt.
              // laeuferXY() statt camX/bahnY direkt, s. Begruendung beim Gedraenge-Effekt oben.
              { const po=laeuferXY(o), pu=laeuferXY(u);
                effekt({typ:"hieb",x:po.x,y:po.y,ux:pu.x,uy:pu.y,seite:u.seite,schwer:true,dauer:.42}); }
              schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:TA.tackleFenster?"gerammt":"getackelt",life:1,crit:true,_laeufer:o.id});
              // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): ein
              // erfolgreicher Rempler ist der Moment, den jede Rennuebertragung zeigt --
              // selten genug (Torment trug gemessen nur 2,2 % der Rennen), immer big.
              //
              // AUSSER IN TAKESHI (Audit-Punkt 7, Abschnitt 3.4): dort sind es gemessen 5,4
              // Treffer je Rennen (s. BAHN_ART["takeshis-castle"]-Kommentar), macht "rammt ...
              // um" zu einem der haeufigsten Bannertexte -- kein Ausscheiden/Zieleinlauf/
              // Fuehrungswechsel, also nicht mehr big. Spurt (deutlich seltener, "selten genug"
              // trifft dort weiter zu) bleibt unveraendert.
              // T-REMPLER (Time-Trial-Broadcast-Paket-Nebenfund, 07.10., docs/design/time-
              // trial-broadcast-paket-plan-07-10.md): `kind="rempler"` stand bedingungslos
              // da -- dieselbe kind-Falle wie bei TDM/Breaking/Time-Trial/Schach/Fechten
              // (feed() stuft jede Zeile mit gesetztem kind immer als "ereignis" ein, auch
              // wenn big laengst korrekt false ist). Takeshi hatte big schon richtig auf
              // false gesetzt, aber kind lief trotzdem ungebremst durch: 13,3 Rempler je
              // Rennen standen alle im sichtbaren Ticker (Takeshi 31,5 statt 30 Zeilen/min).
              // kind jetzt dieselbe Bedingung wie big -- fuer jede andere Bahn unveraendert.
              const remplerBig=!TA.takeshi;
              feed(u.seite,u.n+(TA.tackleFenster?" rammt "+o.n+" vor der "+(TA.hindernisWort||"Hürde")+" um."
                                                :" räumt "+o.n+" von der Bahn."),remplerBig,undefined,
                remplerBig?"rempler":undefined);
            } else {
              schwebe({x:camX(o.pos),y:bahnY(o.bahnZ)-20,txt:"hält stand",life:.9,crit:false,_laeufer:o.id});
              kontaktZaehle(u,"abgeprallt"); kontaktZaehle(o,"gehalten");
              feedRoutine(o.seite,o.n+" steckt den Rempler weg.");
            }
          }
          }   // Ende "else" ohne Kontakt-Stufen (Kontakt-Schritt 1)
        }
      }

      // ---- WECHSEL. Der Stab geht weiter, und beide sind daran beteiligt: geprueft wird
      // mit dem Schnitt aus dem Wechselwert des Abgebenden und des Annehmenden. Misslingt
      // er, verliert die MANNSCHAFT Zeit — nicht der Einzelne. Genau deshalb zaehlt in
      // dieser Disziplin die Teamzeit und nicht die eigene.
      if(BA().staffel && u.beinBis<1 && u.pos>=u.beinBis){
        // NUR EIN LAEUFER GEMELDET (unterbesetzt, s. `staffelBeinZiel` in bauSpurt): das naechste
        // Bein ist sein eigenes, er ist also selbst `naechster`. Er geht trotzdem durch die
        // Wechselzone wie jeder andere (Stab ablegen und neu aufnehmen, Uebergabezeit aus seinem
        // eigenen TECHNIK) — sonst sparte ein Ein-Mann-Team alle k-1 Wechsel und lief schneller
        // als eines mit zwei Laeufern (gemessen: 30 statt 14 Siege von 30 in einer Paarung).
        const selbst=!!(u.beineListe&&u.beineListe[u.beineIdx+1]===u.bein+1);
        const naechster=selbst?u:LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein+1);
        const uebergabePos=u.beinBis;
        // Unterbesetzt: das Wechselkonto (Teil des Einzelwerts) zaehlt nur die Uebergaben an
        // seinem ERSTEN Bein, wie bei jedem anderen Laeufer; die uebrigen landen in
        // `wechselKontoZusatz` (nur Anzeige/Diagnose). Voll besetzt sind beide Schalter true.
        const geberErstes=!u.beineListe||u.beineIdx===0;
        u.aktiv=false; u.pos=u.beinBis; u.durch=true;
        if(u.beineListe)staffelBeinZeitBuchen(u);
        else u.etappenZeit=rennT-(u.startT||0)-u.wechselVerlust;
        // ZUG-ERGEBNIS am Beinende (B4.6 Anweisungsbilanz) — nur Buchhaltung, s. zugBilanz.
        if(u.haltung==="angreifen")u.zugErgebnis=u.zugBilanz>=0?"getragen":"eingebrochen";
        // Allein: schon jetzt auf das naechste Bein umsetzen, damit Beingrenzen und Fliegender
        // Start unten fuer DIESES Bein rechnen.
        if(selbst)staffelNaechstesBein(u);
        if(naechster){
          const nehmerErstes=!naechster.beineListe||(!selbst&&naechster.beineIdx===0);
          // Ein Doppellaeufer, der den Stab ein zweites Mal nimmt: wieder "unterwegs" fuer die
          // Anzeige (u.durch kippt beim naechsten Abgeben erneut, s. vizDurchGesehen).
          if(naechster.beineListe&&naechster.beineFertig>0){
            naechster.durch=false; naechster.vizDurchGesehen=false;
          }
          naechster.aktiv=true; naechster.pos=uebergabePos; naechster.startT=rennT;
          // ============ DIE UEBERGABE IST EINE ZEIT, KEIN MUENZWURF ============
          // Vorher war der Wechsel ein Ja/Nein: mit Wahrscheinlichkeit `gut` sauber, sonst
          // eine feste Strafe. Das ist aus zwei Gruenden schlecht.
          //
          // ERSTENS MISST ES NICHTS. Jeder Laeufer ist an hoechstens zwei Uebergaben
          // beteiligt, der Start- und der Schlusslaeufer sogar nur an einer. Ein Muenzwurf
          // mit ein bis zwei Wuerfen je Spieler ist als Mass unbrauchbar — die Streuung
          // erschlaegt das Koennen. Nachgemessen blieb die Rangtreue der Staffel damit bei
          // rho 0,31 je Spiel, obwohl sie ueber die Saison schon 0,67 erreichte: die
          // Mechanik belohnte das Richtige, aber viel zu laut.
          //
          // ZWEITENS IST ES UNREALISTISCH. Eine Stabuebergabe gelingt nicht oder
          // misslingt — sie ist schneller oder langsamer. Der Unterschied zwischen einem
          // guten und einem mittelmaessigen Wechsel sind Zehntel, nicht ein Totalausfall.
          //
          // Jetzt: der Zeitverlust faellt STUFENLOS aus dem Schnitt beider
          // TECHNIK-Werte — beide sind daran beteiligt, wie schon vorher. Der echte
          // Patzer bleibt als seltener Ausreisser erhalten, sonst faellt das Drama weg,
          // das eine Staffel ausmacht.
          const koennen=(u.TECHNIK+naechster.TECHNIK)/2;
          let verlust=Math.max(WECHSEL_MIN,WECHSEL_MAX-koennen*WECHSEL_K);
          // AUSFUEHRUNG (13.09., s. den ausfuehrlichen Block an WECHSEL_STREU_MAX oben).
          // Bis hierher stand der Verlust damit FEST — dieselben zwei Laeufer ergaben in
          // jedem Rennen dieselbe Zahl, und das Rennen war ein Abspielen statt eines
          // Wettkampfs. Zwei Wuerfe ergeben eine dreiecksfoermige Streuung um 0: das
          // Timing in der Wechselzone sitzt meistens ungefaehr, selten sehr gut und selten
          // schlecht. Die Breite engt das Koennen ein, ein gutes Paar schwankt also
          // weniger — die Rangtreue bleibt dadurch am TECHNIK-Wert haengen.
          const streu0=Math.max(WECHSEL_STREU_MIN,WECHSEL_STREU_MAX-koennen*WECHSEL_STREU_K);
          // B1 MARKE (Staffel "Marke und Zug"): die Haltung des NEHMERS ist seine Anlaufmarke.
          // Ohne `naechster.marke` (Schalter aus) ist `mk` null und alle drei Stellen unten
          // rechnen Zeichen fuer Zeichen die alte Formel — gleiche Zahl und Reihenfolge der
          // rr()-Zuege, die Marke multipliziert nur Breite und Schwelle.
          const mk=naechster.marke?STAFFEL_MARKE[naechster.marke]:null;
          // STAFFEL O7 "EINGESPIELTE PAARE" (s. Kopfkommentar bei staffelPaarVon): ohne Paar-Felder
          // null, dann rechnen die beiden O7-Stellen unten (Streuung hier, Q weiter unten) nichts.
          const paar=staffelPaarVon(u,naechster);
          let streu=mk?streu0*mk.s:streu0;
          if(paar&&paar.eingespielt){ streu*=STAFFEL_PAAR_STREU_DAEMPFUNG; naechster.wechselPaarGedaempft=true; }
          verlust=Math.max(WECHSEL_MIN,verlust+streu*((rr()+rr())-1));
          // VERLAESSLICHKEIT. ROBUST heisst in der Staffel so (s. BAHN_ART.staffel.lang)
          // und war dort ebenso arbeitslos wie WUCHT: es federt sonst Rempler ab, und
          // gerempelt wird hier nicht. Jetzt senkt es die Chance auf den echten Patzer —
          // genau das, was "verlaesslich" heisst. Gerechnet wird mit dem Schnitt beider
          // Beteiligten, wie beim Koennen auch.
          const verlaesslich=(u.ROBUST+naechster.ROBUST)/2;
          // Boden jetzt WECHSEL_PATZER_MIN statt 0,01: der alte Boden hat die ganze
          // Formel darueber ueberschrieben (der Ausdruck wird bei den ueblichen Werten
          // negativ) und den Patzer damit auf 1 % je Wechsel eingefroren — s. den Block
          // an WECHSEL_STREU_MAX oben, Ursache 2.
          const patzerChance0=Math.max(WECHSEL_PATZER_MIN,WECHSEL_PATZER-koennen*WECHSEL_PATZER_K
                                          -verlaesslich*WECHSEL_ROBUST_K);
          const patzer=rr()<(mk?patzerChance0*mk.p:patzerChance0);
          if(patzer)verlust+=WECHSEL_PATZER_KOSTEN
            *Math.max(0.40,1-naechster.WENDIGKEIT*(BA().wendigErholt??0));
          // B1 FLIEGENDER GEWINN (K4/ST-P1, Konzept 3.2): der Nehmer laeuft auf seine Marke
          // los und "hat schon Tempo", wenn der Stab kommt. Q aus TECHNIK beider (Hand),
          // ENDTEMPO des Gebers (Einlauf), ANTRITT des Nehmers (Anlauf) und WUCHT beider
          // ("Absprache", Spirit/Charisma). netto = verlust - gewinn; negativ heisst: der
          // Wechsel war SCHNELLER als ein Stand-Start. Ohne Marke (Schalter aus) ist
          // netto===verlust und der Zweig unten der alte.
          let netto=verlust;
          if(mk){
            let Q=0.35*koennen/100+0.20*u.ENDTEMPO/100+0.20*naechster.ANTRITT/100
              +0.25*((u.WUCHT+naechster.WUCHT)/2)/100;
            // STAFFEL O7: das eingespielte Paar trifft die Marke besser — Summand auf Q.
            if(paar){ Q+=paar.bonus; naechster.wechselPaarWirkung=paar.bonus; }
            const gewinn=(staffelMarkeZug.fliegMax||0)*Q*mk.g;
            netto=verlust-gewinn;
            naechster.wechselNetto=netto; naechster.wechselGewinn=gewinn; naechster.wechselPatzer=patzer;
          }
          if(netto<0){
            // GEWINN PHYSISCH: der Nehmer steht 0,65*|netto| Sekunden weiter vorn (dieselbe
            // 0,65, mit der ein Verlust unten als Stolpern auf 35 % Tempo wirkt — Gewinn
            // und Verlust sind damit symmetrisch). `startT` rueckt um denselben Betrag vor
            // (K4 woertlich: "er startet in der Uhr frueher"), damit die ETAPPENZEIT ein
            // Stand-Start-Mass bleibt und der Gewinn allein im Wechselkonto steht — kein
            // Bein-Bias. Kein rr(), deterministisch aus den Werten beider.
            const vorlauf=-netto*0.65;
            naechster.startT=rennT-vorlauf;
            naechster.pos=Math.min(naechster.beinBis,naechster.pos+tempoVon(naechster)*vorlauf/strecke);
            verlust=netto;
          } else if(mk){
            verlust=netto;
          }
          // Der Verlust ist physisch: der Annehmende steht so lange im Weg wie er dauert.
          // Damit schlaegt er auf die Teamzeit durch, entscheidet also wirklich Rennen.
          if(verlust>0)naechster.stolper=verlust;
          // ...und er wird aus der ETAPPENZEIT des Annehmenden herausgerechnet.
          //
          // Sonst zahlt er zweimal: einmal ueber die laengere Etappe, einmal ueber das
          // Konto. Schlimmer noch, es verzerrt die Abschnitte gegeneinander — der
          // STARTLAEUFER bekommt gar keine Uebergabe und ist damit systematisch schnell,
          // ohne besser zu sein. Nachgemessen (40 Rennen) lief Bein 1 im Schnitt 1,92 s
          // bei einer mittleren Eignung von 41,5, waehrend Bein 5 bei Eignung 51,9 auf
          // 2,11 s kam: die Etappenzeit mass den ABSCHNITT und erst danach den Laeufer.
          //
          // Der Faktor 0,65: waehrend `stolper` laeuft, kommt der Laeufer nicht zum
          // Stehen, sondern auf 35 % Tempo (s. tempoVon) — verloren geht also rund
          // zwei Drittel der Stolperdauer.
          // (Ein fliegender GEWINN, verlust<0, ist oben schon ueber `startT` aus der Etappe
          // herausgerechnet — hier nur der Verlust.)
          if(verlust>0)naechster.wechselVerlust+=verlust*0.65;
          // ...und er wird BEIDEN angeschrieben, je zur Haelfte, in Sekunden. Ohne dieses
          // Konto stuende der Abgebende nach seinem eigenen Patzer sauber da (seine
          // Etappenzeit ist zu dem Zeitpunkt schon gestoppt) und der Annehmende buesste
          // allein dafuer.
          if(geberErstes)u.wechselKonto-=verlust/2;
          else u.wechselKontoZusatz=(u.wechselKontoZusatz||0)-verlust/2;
          if(nehmerErstes)naechster.wechselKonto-=verlust/2;
          else naechster.wechselKontoZusatz=(naechster.wechselKontoZusatz||0)-verlust/2;
          u.wechselN++; naechster.wechselN++;
          if(patzer){
            naechster.reserve=Math.max(0,naechster.reserve-12);
            u.gestolpert++;
            schwebe({...laeuferSchwebeXY(u,-20),txt:"Wechsel verpatzt",life:1.2,crit:true,_laeufer:u.id});
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): eine verpatzte
            // Uebergabe ist der Staffel-Moment schlechthin (die "Fumble"-Entsprechung) --
            // selten (nur bei `patzer`) und sofort verstaendlich.
            // B4.2 (Marke und Zug): bei weiter Marke sagt die Zeile, woran es lag.
            feed(u.seite,u.n+(selbst?" verliert in der Wechselzone den Stab":" verpatzt die Übergabe an "+naechster.n)
              +(naechster.marke==="angreifen"?" bei weiter Marke":"")+" — "+fmtDauer(verlust)+" verloren.",true,undefined,"uebergabeVerpatzt");
          } else if(selbst){
            // Allein unterwegs (unterbesetzt): kein Partner, nur die Wechselzone.
            schwebe({...laeuferSchwebeXY(u,-20),txt:"allein weiter",life:.8,crit:false,_laeufer:u.id});
            feedEreignis(u.seite,u.n+" läuft allein weiter — "+fmtDauer(Math.max(0,verlust))+" in der Wechselzone.");
          } else if(mk){
            // B4.2 WECHSEL-ZEILE MIT VORZEICHEN (Konzept 3.5, die Schwimm-Zahl): gewonnen
            // oder verloren gegenueber einem Stand-Start, dazu die Marke des Nehmers.
            schwebe({...laeuferSchwebeXY(u,-20),txt:verlust<0?"scharf!":"Stab weiter",life:.8,crit:false,_laeufer:u.id});
            const art2=naechster.marke==="angreifen"?"scharfer Wechsel":naechster.marke==="absichern"?"sicher übergeben":"Wechsel";
            feedEreignis(u.seite,u.n+" → "+naechster.n+": "+art2+" "
              +(verlust<0?"−"+fmtDauer(-verlust)+" gewonnen":"+"+fmtDauer(verlust))+".");
          } else {
            schwebe({...laeuferSchwebeXY(u,-20),txt:"Stab weiter",life:.7,crit:false,_laeufer:u.id});
            feedEreignis(u.seite,u.n+" übergibt an "+naechster.n+" — "+fmtDauer(verlust)+" im Wechsel.");
          }
        }
        // Unterbesetzt: hat er noch ein Bein, geht er (mit seiner Erschoepfung) in dessen
        // Wechselzone und wartet dort. Erst NACH der Suche nach `naechster` umgesetzt, weil die
        // Suche ueber `bein` laeuft.
        if(!selbst&&u.beineListe&&u.beineIdx+1<u.beineListe.length){
          staffelNaechstesBein(u);
          u.pos=u.beinVon;
        }
        continue;
      }

      if(u.pos>=1){
        u.pos=1;
        if(BA().staffel){
          // Die MANNSCHAFT ist im Ziel, nicht der Schlusslaeufer. Alle sechs bekommen
          // dieselbe Zeit und denselben Platz — eine Staffel wird als Team gewertet.
          if(u.beineListe)staffelBeinZeitBuchen(u);   // Doppellaeufer: s. dort
          else u.etappenZeit=rennT-(u.startT||0)-u.wechselVerlust;
          const team=LAEUFER.filter(o=>o.seite===u.seite);
          for(const o of team){ if(o.fertig==null){o.fertig=rennT; rennFertig.push(o);} }
          // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): der erste
          // Zieleinlauf einer Seite ist bei der Staffel ein EINMALIGES Ereignis (die
          // Mannschaft ist im Ziel, nicht ein Einzelner) -- immer big.
          feed(u.seite,u.n+" bringt die Staffel ins Ziel — "+fmtZielzeit(rennT)+".",true,undefined,"zieleinlauf");
          // B4.6 ANWEISUNGSBILANZ (Marke und Zug, Fable 4.2): hat sich der Rennplan gelohnt?
          if(u.haltung==="angreifen")u.zugErgebnis=u.zugBilanz>=0?"getragen":"eingebrochen";
          if(u.haltung){ const b=staffelBilanz(u.seite); feedEreignis(u.seite,b.text);
            // Duell des LETZTEN Beins: nach dem zweiten Zieleinlauf laeuft updateHudBahn()
            // nicht mehr, deshalb hier (feed/callout sind im stummen Messpfad No-Ops).
            staffelBeinDuellPruefen(); }
        } else {
          u.fertig=rennT;rennFertig.push(u);
          // TON (Ziel 3, A4): Ziel erreicht. Dieser Zweig ist der normale Ziel-Einlauf fuer
          // ALLE nicht-Staffel-Bahn-Disziplinen (Spurt, Zeitfahren, Klettern, Takeshi) --
          // `BA().takeshi` ist hier die Schranke, `A` (aus der Huerden-Schleife weiter oben)
          // ist an dieser Stelle nicht mehr in Scope.
          if(BA().takeshi)sfx("takeshis-castle","tor");
          // EINZELSTART: "Platz N" ist hier die ZIELEINLAUF-Reihenfolge (rennFertig), und
          // die ist bei gestaffeltem Start NICHT der Rang — wer frueher startet, kommt auch
          // frueher an. Der Ticker nannte trotzdem beides "Platz". Jetzt steht dort die
          // eigene Laufzeit in Zuschauzeit (s. bahnZeitAnzeige) und der Rang aus derselben
          // Rangliste, die das HUD und der Endstand lesen — eine Wahrheit statt zweier.
          if(BA().startAbstand){
            const rang=bahnRangliste().reihe.findIndex(x=>x.id===u.id)+1;
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): nur die ersten
            // drei Ziel-Plaetze sind big -- sonst wird der Zieleinlauf wieder ein Protokoll
            // (Doc-Vorgabe Abschnitt 4.3.1: "Einzel: nur Platz 1-3").
            // KOMBINIERT (Merge #1093/#1095): kind="zieleinlauf" fuer den Highlight-Titel UND
            // stufe="ereignis" (wie feedEreignis()) fuer den Ticker/Protokoll-Filter --
            // feedEreignis() kennt keinen kind-Parameter, deshalb hier feed() direkt.
            feed(u.seite,u.n+" im Ziel — "+bahnZeitText(bahnZeitAnzeige(u))
              +", vorläufig Rang "+rang+" von "+LAEUFER.length+".",rang<=3,undefined,
              "zieleinlauf",undefined,undefined,"ereignis");
          } else {
            // ZEITSKALA-FIX (Chris' Fund 22.09., zwei Screenshots desselben Rennens: Ticker
            // "14,8 s.", Endstand "2:22,4 min." fuer denselben Laeufer). Der Ticker schrieb
            // hier `rennT` roh in SIMULATIONSSEKUNDEN, waehrend der Endstand (bahnRangliste()/
            // die Wertungstabelle, `:26464` `fmt:fmtRealZielzeit`) laengst durch `bahnZeit()`
            // + `bahnRealSek()`/`zeitFaktor()` UND `bahnZeitText()`s Minutenformat ging. Bei
            // ZEIT_DEHNUNG.climbing=4,38 macht das den Faktor-~10-Unterschied zwischen "14,8 s"
            // und "2:22,4 min" — kein Rundungsfehler, sondern zwei verschiedene Massstaebe auf
            // demselben Bildschirm. Betrifft nach demselben Codepfad (dieser `else`-Zweig läuft
            // fuer jede Bahn ohne `startAbstand` und ohne `BA().staffel`) auch Spurt und
            // Takeshi's Castle — Staffel hat oben ihren eigenen, bereits korrekten Zweig
            // (`fmtZielzeit(rennT)`, Zeile ~28268), Time-Trial den `if(BA().startAbstand)`-Zweig
            // direkt darueber (schon vor dieser PR korrekt). `fmtZielzeit` ist dieselbe
            // Funktion, die auch der Staffel-Zieleinlauf und die Wertungstabelle benutzen: EIN
            // Massstab, EIN Format, fuer alle fuenf Bahn-Disziplinen.
            // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): nur die ersten
            // drei Ziel-Plaetze sind big, s. Kommentar am startAbstand-Zweig oben.
            //
            // BUGFIX 27.09. (Opus-Review desselben Tages, Takeshi's-Castle-Platzzaehlung):
            // `rennFertig` nimmt Ausgeschiedene beim Ausscheiden (":30328", `rennFertig.push(u)`
            // im nervenKosten-Zweig) genauso auf wie echte Finisher hier. `rennFertig.length`
            // roh gerechnet zaehlte darum jeden vorher Ausgeschiedenen mit und meldete einen zu
            // hohen Platz (real Platz 2 -> Ticker "Platz 3"). Dieselbe `!x.raus`-Filterung wie
            // zielbonus() (":26191") und bahnRangliste() (":28393") schon nutzen.
            const zielPlatz=rennFertig.filter(x=>!x.raus).length;
            // KOMBINIERT (Merge #1093/#1095): kind="zieleinlauf" UND stufe="ereignis", s.
            // Kommentar am startAbstand-Zweig oben.
            feed(u.seite,u.n+" im Ziel — Platz "+zielPlatz+" bei "+fmtZielzeit(rennT)+".",
              zielPlatz<=3,undefined,"zieleinlauf",undefined,undefined,"ereignis");
            // S-N5 FOTOFINISH-LUPE (Spurt, nur mit QA-Schalter): liegt Platz 2 weniger als
            // 0,1 echte Sekunden hinter Platz 1, ein eigener Banner mit dem Abstand. KEINE
            // Pause, kein Standbild, keine Wandzeit — nur der Banner ueber den laufenden Bildern
            // (die angehaltene Sekunde aus dem Konzept waere Klasse T und ist nicht gebaut).
            if(BA().spurt&&spurtSaeule.aktiv&&zielPlatz===2&&!spurtFotofinishGezeigt){
              const erster=rennFertig.filter(x=>!x.raus)[0];
              const real=erster?bahnRealSek(rennT-erster.fertig):null;
              if(real!=null&&real<SPURT_FOTOFINISH_SEK){
                spurtFotofinishGezeigt=true;
                callout("FOTOFINISH · "+erster.n+" vor "+u.n+" um "+real.toFixed(2).replace(".",",")+" s");
              }
            }
          }
        }
      }
    }
    // AUTOMATISCHES DURCHSCHALTEN (Zeitfahren-Fokus): sobald der fokussierte Laeufer im
    // Ziel ist (oder noch niemand ausgewaehlt wurde), springt die Kamera zum naechsten
    // Laeufer in Startreihenfolge, der noch unterwegs ist — wie eine TV-Regie, die immer
    // dem naechsten Fahrer auf der Strecke folgt. Nur im Auto-Modus (`bahnFokusAuto`); ein
    // Klick auf einen Laeufer schaltet manuell und bleibt so, bis "Auto" wieder gedrueckt
    // wird (s. zeitfahrenFokusWaehlen/-AutoToggle).
    if(BA().startAbstand&&bahnFokusAuto){
      const aktueller=bahnFokus!=null?LAEUFER.find(x=>x.id===bahnFokus):null;
      if(!aktueller||aktueller.fertig!=null){
        const naechster=LAEUFER.filter(x=>x.fertig==null)
          .sort((a,b)=>(a.startT||0)-(b.startT||0))[0];
        if(naechster)bahnFokus=naechster.id;
      }
    }
    kameraUpdate(dt);
    bahnBewegung(dt);
    // ENDE ERST, WENN ALLE IM ZIEL SIND (Chris, 18.11., Live-Befund Spieltag 1, D1 Climbing,
    // woertlich: "Ende bitte erst wenn ALLE im Ziel sind, damit die Spieler auch entsprechend mit
    // PPs geratet werden koennen"). Bis hierher endete Climbing nach dem Lead-Zeitlimit
    // (`zeitlimit:10.6` Sim-s, Gegencheck 3.5): gemessen 64 % der Kletterer ohne Zeit (Node-Sonde,
    // 5 Kader x 6 Saaten), im Live-Beispiel Nukka mit "—" auf Platz 4. Jetzt laeuft jede Bahn,
    // bis jeder Teilnehmer im Ziel (oder bei Takeshi ausgeschieden) ist -- ohne Limit kommen alle
    // Kletterer an (Median letzter Zieleinlauf 18 Sim-s, Maximum 49 Sim-s ueber 60 Rennen).
    //
    // SICHERHEITSDECKEL statt Endloslauf: `BAHN_DECKEL_SEK` (der alte 60-Sekunden-Deckel, den keine
    // Bahn ausser Climbing je erreichte). Wer dann noch unterwegs ist, bekommt eine aus seinem
    // Fortschritt HOCHGERECHNETE Zielzeit (`bahnZeitHochrechnen`), damit jeder eine Zeit, einen
    // Platz und damit PPs hat; die Reihenfolge entspricht der alten Ordnung nach Strecke/Hoehe.
    // Die Staffel wird als Team gewertet und bleibt unberuehrt (dort setzt nur der Schlusslaeufer
    // die Zeit aller sechs).
    if(rennFertig.length>=LAEUFER.length||rennT>bahnDeckelSek()){
      if(!BA().staffel)for(const u of LAEUFER)if(u.fertig==null)bahnZeitHochrechnen(u);
      done=true;
    }
  }
  // Sicherheitsdeckel jeder Bahn in Sim-Sekunden (s. Kommentar am Rennende in stepSpurt()).
  const BAHN_DECKEL_SEK=60;
  // TAKESHI-KURS WEIT (30.11.): der Deckel waechst mit dem Streckenfaktor, sobald der Kurs laenger als 2 Grundkurse ist (der Kurs lang, 1,7,
  // und alle anderen Bahnen behalten die 60 s, bit-gleich).
  const bahnDeckelSek=()=>{ const f=tkKursF(); return f>2?BAHN_DECKEL_SEK*f:BAHN_DECKEL_SEK; };
  // HOCHGERECHNETE ZIELZEIT beim Sicherheitsdeckel: dieselbe Projektion wie bahnHochrechnung()
  // (eigene Laufzeit / Fortschritt), bei Climbing auf der Hoechstmarke `u.hoch` (die zaehlt, s.
  // bahnRangliste()). Ein Laeufer ohne jeden Fortschritt wird auf das Zwanzigfache gedeckelt statt
  // durch null geteilt. Kommt in `rennFertig` wie ein echter Zieleinlauf. Bewusst KEIN neues Feld am
  // Laeufer (s. CLAUDE.md, Fingerabdruck): geschaetzt ist eine Zeit genau dann, wenn das Rennen am
  // Deckel endete und der Laeufer bis dahin nicht im Ziel war.
  function bahnZeitHochrechnen(u){
    const p=Math.max(0.05,Math.min(1,BA().climbing?(u.hoch??u.pos):u.pos)||0);
    const eigen=Math.max(0,rennT-(u.startT||0));
    u.fertig=(u.startT||0)+eigen/p;
    rennFertig.push(u);
  }

  // BEWEGUNGS-EINSTIEGSPUNKT FUER DIE BAHN (PR 0.3, Opus-Plan Zehn-Disziplinen 09-10,
  // Abschnitt 3.3). Die Buehne hat mit buehnenBewegung() (s. dort, `:11879`) schon lange
  // einen solchen Dispatcher; die Bahn (Takeshi's Castle/Staffel/Time-Trial/Spurt) lief
  // ohne einen aequivalenten Einstiegspunkt, weshalb M2 dort strukturell bei 12-15 von 25
  // haengt. Der Dispatcher ist absichtlich LEER, bis Ziel-PRs stepParcours()/stepStaffel()/
  // stepZeitfahren()/stepHuerden() liefern — der typeof-Waechterschutz macht ihre
  // Abwesenheit zu einem stillen No-Op statt zu einem ReferenceError, genau wie bei
  // buehnenBewegung() oben.
  //
  // DERSELBE VERTRAG WIE BUEHNENBEWEGUNG, WOeRTLICH (Opus-Plan Abschnitt 3.3):
  //
  // Eine bahnBewegung-Implementierung darf ausschliesslich neue, praesentationale
  // viz*-Felder schreiben. Niemals rr(), niemals u.pos, niemals irgendetwas, das in
  // MOTOREN[d].wert() einfliesst.
  //
  // FLAGGEN: `art.takeshi` (BAHN_ART["takeshis-castle"].takeshi, `:18186` vor dieser PR)
  // und `art.staffel` (BAHN_ART.staffel.staffel) standen schon vor dieser PR und dienen
  // bereits als Disziplin-Schranken in stepSpurt() oben. `art.zeitfahren` und `art.spurt`
  // gab es nicht — BAHN_ART["time-trial"] und BAHN_ART.spurt hatten keine eigene boolesche
  // Weiche, nur Werte, die zufaellig nur dort gesetzt sind (`startAbstand`, `feuerZiel`).
  // Beide oben ergaenzt, nach demselben Muster, mit dem PR #883 `schach:true` neben das
  // bereits geteilte `duell:true` gesetzt hat (`:11008`): zwei neue, rein deskriptive
  // Flaggen, sonst unveraendert an Rezept/Rangtreue.
  function bahnBewegung(dt){
    const art=BA();
    if(art.takeshi && typeof stepParcours==="function"){ stepParcours(dt,art); return; }        // Ziel 3
    if(art.staffel && typeof stepStaffel==="function"){ stepStaffel(dt,art); return; }           // Ziel 6
    if(art.zeitfahren && typeof stepZeitfahren==="function"){ stepZeitfahren(dt,art); return; }  // Ziel 8
    if(art.spurt && typeof stepHuerden==="function"){ stepHuerden(dt,art); return; }             // Ziel 9
    // `art.climbing` (BAHN_ART.climbing.climbing, 14.09. ergaenzt): Climbing hatte bisher
    // GAR KEIN eigenes Flag und lief hier durch alle vier Zeilen oben ohne zu treffen — es
    // bekam nicht einmal einen NO-OP-Zweig, sondern schlicht keinen Aufruf. Fuenfte und
    // letzte Bahn-Schranke, nach demselben Muster wie `art.zeitfahren`/`art.spurt` oben
    // (PR 0.3 fuer die ersten vier). Rein deskriptiv, s. stepClimbing()-Kommentar unten fuer
    // den gemessenen Befund (Bahn-Animation, 14.09.).
    if(art.climbing && typeof stepClimbing==="function"){ stepClimbing(dt,art); return; }
  }

  // ================== STAFFEL: DIE FLIEGENDE UEBERGABE (stepStaffel, Ziel 6) ==================
  // Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 5.2/7.1. Angeschlossen ueber bahnBewegung()
  // oben, exklusiv auf art.staffel gegated (kein anderer Bahn-Achter traegt dieses Flag).
  // DERSELBE VERTRAG WIE bahnBewegung/buehnenBewegung, WOeRTLICH: stepStaffel() schreibt
  // AUSSCHLIESSLICH neue, praesentationale viz*-Felder auf LAEUFER-Eintraege, NIEMALS
  // u.pos/u.aktiv/u.bahnZ/u.etappenZeit/u.wechselKonto/u.wechselVerlust/u.stolper/rennT/
  // rennFertig/done, und ruft NIEMALS rr() auf — disziplinProbe()/miss-alle-disziplinen.mjs
  // durchlaufen sie mit jedem Frame mit (Verifikation: bit-identische Rangtreue vor/nach
  // dieser PR, s. PR-Beschreibung).
  //
  // DREI LUECKEN, MIT DER TECHNIK GESCHLOSSEN, DIE stepKuer() SCHON EINMAL VORGEMACHT HAT:
  //
  //  1. ANLAUF. Der naechste Laeufer stand bewegungslos in seiner Wechselzone, bis er im
  //     selben Bild von 0 auf Volltempo sprang (aktiv=true, s. stepSpurt). u.vizAnlauf
  //     (0..1, reine Bildschirmgroesse) zieht ihn ab ~86% des Vordermann-Abschnitts sichtbar
  //     aus der Wartereihe — ovalPunkt() (oben, ":18889") und zeichneSpurt() (unten) lesen
  //     es, ausschliesslich stepStaffel schreibt es. Reiner Lesezugriff auf
  //     laufAnteil(vorgaenger); nichts an vorgaenger wird angefasst.
  //  2. DER STAB. u.durch kippt fuer den GEBER genau einmal auf true (":19902") — NUR
  //     GELESEN, nie geschrieben, exakt das Muster, das stepKuer() fuer u.aktuell nutzt
  //     (":12056", "NUR gelesen, nie geschrieben"). u.wechselN waere derselbe Ausloeser
  //     gewesen, zaehlt aber fuer GEBER UND NEHMER im selben Tick hoch (":19958") — ein
  //     Vergleich darauf haette den Stabwechsel zweimal ausgeloest, einmal je Beteiligtem.
  //     u.durch aendert sich nur beim Geber, deshalb hier die Wahl. u.vizDurchGesehen haelt
  //     den Uebergang einmalig fest. Der Nehmer bekommt einen 0,55-Sekunden-Timer
  //     (u.vizUebergabeT) plus die Geber-Id; zeichneSpurt() laesst den Stab waehrenddessen
  //     vom Geber zum Nehmer wandern statt ihn hart springen zu lassen.
  //  3. DER TON. TON_KATALOG.staffel steht seit PR 0.1 vollstaendig (startschuss/uebergabe/
  //     fehlwechsel/ziel/publikum), nur nie aufgerufen — genau das Muster, mit dem
  //     stepCypher() bereits sfx("breaking","hieb") direkt aus einer step*-Funktion
  //     ausloest (":12225", selbst dem viz-Vertrag unterworfen). uebergabe/fehlwechsel
  //     unterscheidet u.gestolpert: die Funktion inkrementiert es fuer den GEBER genau
  //     einmal (":19961"), im selben stepSpurt()-Tick, in dem u.durch auf true kippt — und
  //     bei Staffel (hindernisse:[]) ist das die EINZIGE Stelle, die u.gestolpert je
  //     veraendert (die Huerden-Schleife, ":19730", hat bei leerem hindernisse-Array nichts
  //     zu iterieren) — ein reiner Lesevergleich, kein zweiter Zufallszug.
  const STAFFEL_ANLAUF_AB=0.86;       // ab wie viel Vordermann-Fortschritt der Naechste anzieht
  const STAFFEL_ANLAUF_JE_MARKE={absichern:0.92, normal:0.86, angreifen:0.78};  // B4.1, nur mit Marke
  // ECHTE SEKUNDEN, nicht Simulationssekunden (Fix 21.11., Chris live: "der Stab fliegt herum"): stepStaffel zaehlt
  // sie mit `dtSicht` herunter. Vorher lief der Timer mit der Simulations-`dt`, und die ist bei ZEIT_DEHNUNG.staffel=14,65
  // rund 15-mal kuerzer als die Uhr des Zuschauers -- aus 0,55 s wurden gut acht echte Sekunden, in denen der Stab
  // hinter dem davonlaufenden Nehmer her durchs Innenfeld segelte. Reine Anzeige (Wertung liest den Timer nie).
  const STAFFEL_UEBERGABE_DAUER=0.35;
  // BAHN_SCHRITT_PX: dieselbe Schrittlaenge/Herleitung wie ZF_SCHRITT_PX bei stepZeitfahren
  // weiter unten (46 px, s. dortiger Kommentar fuer die volle Rechnung mit v~110-135 ->
  // ~170 Schritte/Minute) — eigener Name statt Wiederverwendung von ZF_SCHRITT_PX, weil
  // dieser Wert hier VOR jeder Zeitfahren-spezifischen Logik gebraucht wird und stepStaffel/
  // stepParcours/stepClimbing nichts ueber Zeitfahren wissen sollen. Derselbe Zahlenwert,
  // weil u.v in allen fuenf Bahn-Disziplinen dieselbe Einheit ist (Bildschirm-Pixel je
  // Simulationssekunde, s. stepSpurt: `u.pos+=u.v*dt/strecke`).
  const BAHN_SCHRITT_PX=46;
  let staffelStartschussAn=false;     // rein praesentational; s. reset() fuer den N1-Fix (PR #879-Muster)
  // UEBERGABE SICHTBAR MACHEN (21.11.): die Wechselzone liegt auf der oberen Geraden, und dort steht das
  // Staffel-HUD (#bahnHud, top:15%) genau ueber der Bahn -- Geber, Nehmer und Stab waren bei jedem Wechsel
  // verdeckt, "es passiert nichts". Rund um den Wechsel wird das HUD deshalb durchsichtig (nur DOM-Deckkraft,
  // kein Eingriff in Simulation oder Zeichnung); danach kehrt es von selbst zurueck.
  let staffelHudDurchsicht=false;
  function staffelHudDurchsichtSetzen(an){
    if(an===staffelHudDurchsicht)return;
    staffelHudDurchsicht=an;
    try{
      if(typeof document==="undefined")return;
      const h=document.getElementById("bahnHud");
      if(h){ h.style.transition="opacity .3s"; if(an)h.style.setProperty("opacity","0.16","important"); else h.style.removeProperty("opacity"); }
    }catch(e){}
  }
  function stepStaffel(dt,art){
    // STARTSCHUSS: einmal je Rennen, beim allerersten Aufruf nach bau(). Modul-Flagge statt
    // eines Laeufer-Feldes, dasselbe Muster wie hebenPublikumAn/takeshiPublikumAn/
    // hockeyPublikumAn — reset() setzt sie explizit zurueck (N1-Fix), sonst bliebe der
    // Startschuss ab dem zweiten Staffel-Rennen stumm.
    if(!staffelStartschussAn){ sfx("staffel","startschuss"); staffelStartschussAn=true; }
    // EIGENE SCHRITTPHASE STATT DER EINGEFRORENEN WELTUHR (Bahn-Animation, 14.09., Befund
    // aus PR #908/stepZeitfahren, dort dieselbe Ursache fuer Time-Trial behoben: die globale
    // Sprite-Uhr `t` zaehlt nur in stepSim() hoch, HINTER dem `istBahn(disc)`-Ruecksprung —
    // auf der gesamten Bahn wird `t+=dt` also nie erreicht, und der Bildindex in
    // zeichneSprite() `Math.floor((t*7+u.id)%n)` ist bei eingefrorenem `t` je Laeufer eine
    // KONSTANTE. Nachgeprueft fuer Staffel trotz der grossen Ueberarbeitung in PR #916: kein
    // Aufruf in stepStaffel schrieb bislang `u.vizSchritt`, PR #916 hat also nur die Strecken-
    // /Zeit-/Positionslogik beruehrt, nicht die Sprite-Animation. dtSicht*u.v/BAHN_SCHRITT_PX
    // ist exakt dieselbe Formel wie stepZeitfahren (s. dort) — nur die Bedingung, WANN sie
    // laeuft, ist die staffelspezifische: ausschliesslich der aktuell aktive Laeufer bewegt
    // sich (`u.aktiv`, dieselbe Bedingung wie das `if(BA().staffel&&!u.aktiv)continue;` in
    // stepSpurt, das u.v fuer wartende Laeufer gar nicht erst neu berechnet — ohne diese
    // Bedingung wuerde ein Laeufer nach seinem Wechsel mit seinem zuletzt gemessenen,
    // moeglicherweise hohen u.v in der Wechselzone stehend "weiterlaufen"). DERSELBE
    // VERTRAG: neues, rein praesentationales viz*-Feld, niemals rr(), niemals u.pos/u.v
    // selbst gelesen fuer irgendetwas ausser dieser Anzeige.
    const dtSicht=dt*zeitFaktor();
    staffelSichtUhr+=dtSicht;
    for(const u of LAEUFER){
      if(u.vizInitDone==null){
        u.vizDurchGesehen=!!u.durch; u.vizUebergabeT=0; u.vizUebergabeGeberId=null;
        u.vizAnlauf=0; u.vizZielGesehen=false; u.vizInitDone=true; u.vizSchritt=(u.id||0)*2.3;
        u.vizStolperAnteil=null;
      }
      if(u.aktiv && u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/BAHN_SCHRITT_PX;
      // ---- 0. STOLPERN/PATZER HAELT DIE FIGUR AUCH OPTISCH AN (Chris' Meldung, s.
      // PR-Beschreibung). u.stolper>0 ist bei der Staffel ausschliesslich die Uebergabe
      // (`naechster.stolper=verlust`, stepSpurt) — physisch bremst tempoVon() ihn auf 35%
      // Tempo statt auf 0 (Absicht, s. Kommentar dort: "verloren geht rund zwei Drittel der
      // Stolperdauer"), `u.pos` kriecht also weiter. Fuer die ZEICHNUNG haelt ovalPunkt()
      // (":26241") die Figur stattdessen an genau dem Bahnpunkt fest, an dem das Stolpern
      // einsetzte — `u.vizStolperAnteil` traegt diesen Punkt, ausschliesslich hier
      // geschrieben, nur dort gelesen. Sobald u.stolper wieder auf 0 ist, wird der Punkt
      // geloescht und die Zeichnung folgt wieder der lebenden Position. NUR praesentational:
      // u.pos/u.v selbst, etappenZeit, bahnLeistung()/wert() sehen dieses Feld nie.
      if(u.stolper>0){
        if(u.vizStolperAnteil==null)u.vizStolperAnteil=ovalAnteil(u);
      } else {
        u.vizStolperAnteil=null;
      }
      // ---- 1. ANLAUF, s. Kommentar oben. Nur wer der NAECHSTE in der Wartereihe ist (sein
      // Vordermann laeuft gerade), bekommt ein Zielwert>0; ein Laeufer, der noch zwei oder
      // mehr Abschnitte entfernt ist, der Startlaeufer (kein Vordermann) und wer selbst schon
      // laeuft oder fertig ist, bleiben bei 0.
      if(!u.aktiv && u.fertig==null && !u.durch){
        const vorgaenger=LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein-1);
        const fortschritt=vorgaenger&&vorgaenger.aktiv?laufAnteil(vorgaenger):0;
        // B4.1 ANLAUFMARKE SICHTBAR (Marke und Zug, Konzept 3.5.1): die weite Marke zieht
        // frueher an (0,78), die kurze spaeter (0,92) — man SIEHT die Marke, bevor der Stab
        // kommt. Ohne `u.marke` (Schalter aus) der alte Wert 0,86. Reine Anzeige.
        const anlaufAb=u.marke?(STAFFEL_ANLAUF_JE_MARKE[u.marke]??STAFFEL_ANLAUF_AB):STAFFEL_ANLAUF_AB;
        const ziel=fortschritt>anlaufAb
          ?Math.min(1,(fortschritt-anlaufAb)/(1-anlaufAb)):0;
        u.vizAnlauf+=(ziel-u.vizAnlauf)*(1-Math.exp(-dt/0.15));
      } else {
        u.vizAnlauf=0;
      }
      // ---- 2. DER STAB WECHSELT DIE HAND, s. Kommentar oben. `!u.vizDurchGesehen` haelt
      // den Uebergang einmalig fest, genau wie vizAktuell es in stepKuer fuer u.aktuell tut.
      if(u.durch && !u.vizDurchGesehen){
        u.vizDurchGesehen=true;
        staffelUebergabeZeit.set(u,staffelSichtUhr);
        const naechster=LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein+1);
        if(naechster){
          naechster.vizUebergabeT=STAFFEL_UEBERGABE_DAUER;
          naechster.vizUebergabeGeberId=u.id;
          sfx("staffel", u.gestolpert>0 ? "fehlwechsel" : "uebergabe");
          staffelFeierUebergabe(u,naechster);   // TEAM-FEIER 3.3, s. dort; liest nur
        }
      }
      if(u.vizUebergabeT>0)u.vizUebergabeT=Math.max(0,u.vizUebergabeT-dtSicht);
      // ---- 3. ZIEL. Genau EIN Laeufer je Seite durchlaeuft in stepSpurt den Zielcheck (der
      // Schlusslaeufer, Bein art.jeSeite-1) — derselbe, dessen u.fertig dort tatsaechlich NEU
      // gesetzt wird; die uebrigen fuenf werden im selben Tick nur MITgesetzt (s. ":19979").
      // Der Wachposten haengt deshalb am Bein, nicht an "wurde gerade fertig", sonst loest
      // ein Sechser-Ziel den Ton sechsfach aus.
      if(u.fertig!=null && !u.vizZielGesehen && u.bein===(art.jeSeite-1)){
        u.vizZielGesehen=true; sfx("staffel","ziel");
        staffelFeierZiel(u,art);              // TEAM-FEIER 3.3, s. dort; liest nur
      }
    }
    // HUD rund um den Wechsel durchsichtig (s. staffelHudDurchsichtSetzen)
    staffelHudDurchsichtSetzen(LAEUFER.some(o=>(staffelNaechsterAmStart(o)&&(o.vizAnlauf||0)>0.3)||(staffelUebergabeZeit.has(o)&&staffelSichtUhr-staffelUebergabeZeit.get(o)<2.2)));
  }

  // ================== TEAM-FEIER STAFFEL (Feiermomente-Konzept 3.3, Phase 2, 11.10.) ==================
  // docs/design/team-publikum-feiermomente-konzept-30-09.md Abschnitt 3.3: das Publikum steht
  // schon im Bild -- die fuenf gerade nicht laufenden Teamkollegen im Innenfeld an ihrer
  // Wechselzone (ovalPunkt()). Duenner Adapter auf den Baukasten (teamFeierAusloesen/
  // teamFeierHaltung/teamFeierEffekte, s. Block "TEAM-FEIER" oben), exakt wie
  // hebenFeierAmUrteil() (Gewichtheben) und der Bruch-Haken in stepBuehne() (Breaking).
  //
  // VIER AUSLOESER, alle an Flanken, die es vorher schon gab:
  //   Uebergabe       stepStaffel(), Flanke `u.durch&&!u.vizDurchGesehen` (dort faellt schon
  //                   sfx uebergabe/fehlwechsel)                  -> staffelFeierUebergabe()
  //   Fuehrungswechsel updateHudBahn(), `staffelFuehrendeSeite` wechselt -> mittel, inline dort
  //   Team im Ziel    stepStaffel(), Flanke `vizZielGesehen` (Schlusslaeufer) -> staffelFeierZiel()
  //   Rennen entschieden  updateHudBahn() erster done-Frame -> endstandVormerken() loest
  //                   "finale" fuer den Sieger aus stand.seiten aus (seit 07.10. fuer alle Bahnen
  //                   gebaut); dieses Paket macht es auf dem Oval nur SICHTBAR (Effekte in
  //                   zeichneSpurt(), Huepfer der eingelaufenen Mannschaft).
  //
  // VERTRAG (Klasse A, Konzept Abschnitt 4): REINE ANZEIGE. Kein rr(), kein Math.random(),
  // kein Schreibzugriff auf irgendein Feld an `u`/`naechster` -- gelesen werden nur
  // u.seite/u.gestolpert/u.fertig/u.bein und Bildschirmpositionen ueber laeuferXY(). Beide
  // Funktionen kehren bei `stumm` SOFORT zurueck, noch bevor laeuferXY() fuer den Anker gerufen
  // wird -- NICHT, weil der rho/Pp-Messpfad (disziplinProbe()/miss-alle-disziplinen.mjs) hier
  // stumm waere (nachgemessen: ist er fuer Staffel nicht, `stumm` bleibt dort false, s.
  // Kopfkommentar bei teamFeierAusloesen weiter oben), sondern weil `stumm` an den vier
  // Stellen, an denen es wirklich true ist (stepSimStumm/bahnLauf/staffelPaarProbe/spieleBahn),
  // dasselbe strukturell folgenlose No-Op ist wie ueberall sonst in diesem Baukasten.
  // KONFETTI-ANKER (Konzept: laeuferXY() des ausloesenden Laeufers) -- mit EINER Abweichung,
  // gefunden in der Sichtprobe: die Ziellinie und die ganze Zielgerade liegen im oberen
  // Leinwand-Drittel, und genau dort liegt im Spiel das Bahn-HUD (#bahnHud mit "AKTUELL/
  // NAECHSTE" und dem Fuehrungsbalken, DOM ueber der Leinwand). Ein dort geworfenes Konfetti
  // (Scheitel 46-139 px ueber dem Anker) verschwand vollstaendig hinter den Kaesten. Die
  // Waagerechte bleibt die des Laeufers, die Senkrechte wird auf mindestens 0,66 H gezogen
  // (unteres Innenfeld): der Wurf steigt dann sichtbar ueber Innenfeld/Gegengerade auf und
  // bleibt unter dem HUD. Auf der Gegengeraden (y ~ 400) aendert sich nichts.
  const STAFFEL_FEIER_ANKER_MIN_Y=H*0.66;
  function staffelFeierAnker(p){ return p?{x:p.x,y:Math.max(p.y,STAFFEL_FEIER_ANKER_MIN_Y)}:null; }
  function staffelFeierUebergabe(u,naechster){
    if(stumm)return;
    // Anker = der Nehmer: er ist in diesem Tick schon aktiv und steht damit AUF der Laufspur
    // genau am Uebergabepunkt (laeuferXY(u) wuerde den Geber schon ins Innenfeld stellen).
    // ("klein" wirft ohnehin kein Konfetti -- der Anker ist nur der Vollstaendigkeit halber da.)
    const anker=staffelFeierAnker(laeuferXY(naechster));
    // FEHLWECHSEL (u.gestolpert>0 -- stepSpurt zaehlt es fuer den Geber im selben Tick, in dem
    // u.durch kippt, und bei der Staffel ist das die einzige Stelle, s. Kopf von stepStaffel):
    // KEINE Feier fuer die eigene Seite. Die Gegenseite freut sich klein, die patzende Seite
    // sackt kurz ein (opt.raunen, s. teamFeierAusloesen).
    if(u.gestolpert>0)teamFeierAusloesen(1-u.seite,"klein",anker,{raunen:true});
    else teamFeierAusloesen(u.seite,"klein",anker);
  }
  function staffelFeierZiel(u,art){
    if(stumm)return;
    const gegner=LAEUFER.find(o=>o.seite!==u.seite&&o.bein===(art.jeSeite-1));
    // SIEGER, wenn der Schlusslaeufer der Gegenseite noch nicht fertig ist (Konzept). Kommen
    // beide im SELBEN Tick an, entscheidet die Einlaufreihenfolge in rennFertig (dieselbe,
    // aus der bahnRangliste()/stand.seiten den Sieger lesen) -- sonst bekaeme der Sieger nur
    // "klein", weil der Gegner im Moment seiner Flanke formal schon `fertig` ist.
    const sieger=!gegner||gegner.fertig==null||rennFertig.indexOf(u)<rennFertig.indexOf(gegner);
    teamFeierAusloesen(u.seite,sieger?"gross":"klein",staffelFeierAnker(laeuferXY(u)));
  }
  // Laeuft fuer diese Seite gerade eine Feier? (fuer die Dimm-Aufhebung in zeichneSpurt():
  // ueber die ganze Feierdauer, nicht nur waehrend dy<0 -- sonst flackerte die Dimmung
  // zwischen zwei Huepfern an und aus).
  function teamFeierLaeuftFuer(seite){
    if(!teamFeiern.length)return false;
    const jetzt=jetztMs();
    return teamFeiern.some(f=>f.seite===seite&&jetzt-f.seitMs>=0&&jetzt-f.seitMs<=TEAM_FEIER_STUFEN[f.stufe].dauer);
  }
  // ANFEUERN OHNE EREIGNIS (Konzept 3.3, "die Welle"): wartende Teamkollegen an der
  // Wechselzone, der sich der EIGENE aktive Laeufer naehert (Abstand < 0,12 Runde in
  // Laufrichtung), wippen mit 3 px bei 3 Hz. Die Zone eines Wartenden ist sein eigenes
  // ovalAnteil() (er steht exakt auf einer Beingrenze, s. ovalPunkt()); verglichen wird modulo
  // EINE Runde, weil die Kollegen an der PHYSISCHEN Stelle stehen, an der der Laeufer gerade
  // vorbeikommt -- so wandert die Welle mit dem Laeufer ums Oval (Ziellinie -> Gegengerade ->
  // Ziellinie). Reines Lesen von u.pos ueber ovalAnteil(); Uhr jetztMs() (Befund B3,
  // Sonden-Modus deterministisch). Nur waehrend das Rennen laeuft (kein Wippen vor dem
  // Startschuss, in der Pause oder nach dem Ziel).
  const STAFFEL_ANFEUERN_ZONE=0.12, STAFFEL_ANFEUERN_AMP=3, STAFFEL_ANFEUERN_HZ=3;
  function staffelAnfeuernDy(u){
    if(done||!(rennT>0)||!(running||sondenAktiv))return 0;
    if(u.aktiv||u.fertig!=null)return 0;
    const laeufer=LAEUFER.find(o=>o.seite===u.seite&&o.aktiv&&o.fertig==null);
    if(!laeufer)return 0;
    // Dieselbe gezeichnete Position wie ovalPunkt() (beim Stolpern der festgehaltene Punkt).
    const la=(laeufer.stolper>0&&laeufer.vizStolperAnteil!=null)?laeufer.vizStolperAnteil:ovalAnteil(laeufer);
    const vorAus=((((ovalAnteil(u)-la)%1)+1)%1);   // Runden bis zur Zone, in Laufrichtung
    if(vorAus>=STAFFEL_ANFEUERN_ZONE)return 0;
    // Weich einsetzen (letzte 0,03 Runde vor der Schwelle), damit niemand auf einen Schlag losspringt.
    const ein=Math.min(1,(STAFFEL_ANFEUERN_ZONE-vorAus)/0.03);
    // |sin(pi*f*t)| hat f Huepfer je Sekunde; der Versatz je Bein laesst die Gruppe wellen.
    const phase=(u.bein||0)*0.9;
    return -Math.abs(Math.sin(Math.PI*STAFFEL_ANFEUERN_HZ*jetztMs()/1000+phase))*STAFFEL_ANFEUERN_AMP*ein;
  }
  // BILD EINER STAFFEL-FIGUR ALS PUBLIKUM: {publikum, dy, feiert, anfeuern}. Publikum ist, wer
  // gerade NICHT laeuft: die Wartenden im Innenfeld (`!u.aktiv`) und nach dem Zieleinlauf die
  // ganze eingelaufene Mannschaft inklusive Schlusslaeufer (`u.fertig!=null` -- er bleibt
  // formal `aktiv`, laeuft aber nicht mehr; ohne ihn huepfte beim Ziel-Jubel ausgerechnet der
  // Held nicht mit). Ausgenommen der Naechste im sichtbaren Anlauf (vizAnlauf>0,4, dieselbe
  // Schwelle wie `anlaufLaeuft` in zeichneSpurt): wer gerade auf die Bahn sprintet, huepft
  // nicht. dy = Huepfer (teamFeierHaltung, inkl. Einsacken der Gegenseite) + Anfeuern-Welle;
  // feiert = eine EIGENE Feier laeuft (hebt die Dimmung auf). Liest nur, schreibt nichts.
  function staffelFeierBild(u){
    const wartet=!u.aktiv&&u.fertig==null;
    if(!(!u.aktiv||u.fertig!=null)||(wartet&&u.vizAnlauf>0.4))return {publikum:false,dy:0,feiert:false,anfeuern:0};
    const anfeuern=staffelAnfeuernDy(u);
    return {publikum:true,dy:teamFeierHaltung(u).dy+anfeuern,feiert:teamFeierLaeuftFuer(u.seite),anfeuern};
  }

  // ================= stepParcours(): DER LAEUFER SELBST REAGIERT (Ziel 3, Opus-Plan =========
  // Zehn-Disziplinen 10.09., Abschnitt 4.3, M2). Bisher reagierte an einer Falle sichtbar nur
  // die Falle (zeichneFalleTakeshi, Ticker, schwebende Texte) — der Laeufer selbst lief mit
  // unveraendertem Schrittzyklus weiter, auch waehrend er festhing oder gerade lag. Diese
  // Funktion liest AUSSCHLIESSLICH Felder, die stepSpurt() (oben, `:19486ff`) laengst schreibt
  // und die schon VOR dieser PR fuer die eigentliche Simulation galten (`u.huerde`, `u.stolper`,
  // `u.fallen[].aus`, `u.raus`) — genau der "NUR gelesen, nie geschrieben"-Vertrag, den
  // stepKuer() fuer u.aktuell/u.summe vormacht (s. Kommentar dort, `:12013`). Geschrieben
  // werden nur NEUE, praesentationale `viz*`-Felder: kein `rr()`, kein `u.pos`, keine
  // Ruecklesung durch `MOTOREN["takeshis-castle"].wert()` — derselbe Vertrag wie
  // `buehnenBewegung()` (`:11870-11878`) und `bahnBewegung()` selbst (Kommentar oben, `:20020`).
  //
  // ZUSTAENDE, alle aus vorhandenen Daten abgeleitet (Plan-Wortlaut):
  //   laufen         -- Normalzustand, weder Falle noch Sturz.
  //   fallenkontakt  -- u.huerde>0: der Laeufer haengt gerade in einer Falle (Zeitpreis
  //                     laeuft, egal ob es am Ende sauber, mit Durchbruch oder als Sturz
  //                     endet). u.vizFalleTyp haelt fest WELCHE (aus u.fallen[].typ), fuer M4.
  //   sturz          -- die Falle endete als echter Sturz (u.fallen[].aus==='sturz'), solange
  //                     der physische Stolper-Malus (u.stolper) laeuft. `durchbruch` (WUCHT
  //                     gelingt, kurzer u.stolper) zaehlt bewusst NICHT als Sturz -- das ist
  //                     Muskel, kein Fallen, s. BAHN_ART-Kommentar "durchgebrochen" `:19708`.
  //   aufrappeln     -- rein kosmetischer Nachlauf, sobald u.stolper physisch abgelaufen ist:
  //                     ohne ihn sprang die Figur im selben Bild von "liegt" auf "rennt voll",
  //                     was bei einer Sturzdisziplin unglaubwuerdig aussah. `vizAufrappelnT`
  //                     ist ein NEUER, rein visueller Timer -- er verlaengert nichts an der
  //                     Simulation (die laeuft ab `u.stolper<=0` bereits mit vollem Tempo
  //                     weiter, s. tempoVon `:19372`), nur die Anzeige zeigt kurz ein Taumeln.
  //   ausgeschieden  -- u.raus (die bestehende Nerven-Ausscheide-Bedingung, `:19749-19769`,
  //                     im Rezept-Kommentar "wer dreimal faellt, ist raus" beschrieben, `:18350`
  //                     -- ein Zaehler dafuer ist nicht noetig, u.raus deckt es ab).
  //
  // Kein init-Block in der LAEUFER-Fabrik noetig: wie u.vizSpur bei stepKuer (`:12033`)
  // initialisiert sich jedes Feld beim ersten Bild dieser Funktion selbst.
  const PARCOURS_AUFRAPPELN_T=0.35;
  function stepParcours(dt,art){
    // EIGENE SCHRITTPHASE STATT DER EINGEFRORENEN WELTUHR (Bahn-Animation, 14.09.), derselbe
    // Befund und dieselbe Formel wie bei stepStaffel (s. dortiger Kommentar) und stepZeitfahren
    // (Ursprung, PR #908): `t` zaehlt auf der Bahn nie hoch, also braucht jede Bahn-Disziplin
    // ihre eigene, aus `u.v` gespeiste Phase, sonst bleibt der Bildindex in zeichneSprite()
    // je Laeufer konstant. Anders als bei Staffel gibt es bei Takeshi keinen "wartet"-Zustand
    // -- alle Laeufer starten gemeinsam (kein `startAbstand`, s. BAHN_ART-Kommentar bei
    // bahnRangliste) -- deshalb reicht dieselbe Bedingung wie bei Zeitfahren/Climbing,
    // `u.fertig==null`. u.v ist ueber tempoVon() bereits 0, waehrend `u.huerde>0` (in einer
    // Falle haengend, s. dort `*(u.huerde>0?0:1)`) -- die Schrittphase bleibt also von selbst
    // stehen, waehrend der Laeufer feststeckt, ohne dass diese Funktion das extra pruefen
    // muesste. Waehrend eines echten Sturzes (u.stolper>0, vizZustand "sturz") zeigt
    // zeichneSprite ohnehin die feste "liegt"-Pose ueber `u.down` (s. dort `u.down?n-1:...`),
    // unabhaengig vom Wert dieser Phase -- ein Weiterlaufen der Phase waehrend des Liegens
    // aendert also nichts Sichtbares. DERSELBE VERTRAG wie oben: neues, rein
    // praesentationales viz*-Feld, kein rr(), keine Ruecklesung in wert().
    const dtSicht=dt*zeitFaktor();
    for(const u of LAEUFER){
      if(u.vizZustand==null){ u.vizZustand="laufen"; u.vizFalleTyp=null; u.vizAufrappelnT=0; u.vizSchritt=(u.id||0)*2.3; }
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/BAHN_SCHRITT_PX;
      if(u.raus){ u.vizZustand="ausgeschieden"; continue; }
      if(u.fertig!=null){ u.vizZustand="laufen"; u.vizFalleTyp=null; continue; }
      const letzteFalle=(u.fallen&&u.fallen.length)?u.fallen[u.fallen.length-1]:null;
      if(u.stolper>0 && letzteFalle && letzteFalle.aus==="sturz"){
        u.vizZustand="sturz"; u.vizFalleTyp=letzteFalle.typ; u.vizAufrappelnT=PARCOURS_AUFRAPPELN_T;
      } else if(u.vizZustand==="sturz"){
        // u.stolper ist in diesem Bild abgelaufen -- physisch rennt die Figur schon wieder
        // voll (s. Kommentar oben), der Uebergang bleibt rein kosmetisch beim Taumeln.
        u.vizZustand="aufrappeln";
      } else if(u.vizZustand==="aufrappeln"){
        u.vizAufrappelnT=Math.max(0,u.vizAufrappelnT-dt);
        if(u.vizAufrappelnT<=0){ u.vizZustand="laufen"; u.vizFalleTyp=null; }
      } else if(u.huerde>0){
        u.vizZustand="fallenkontakt";
        if(letzteFalle)u.vizFalleTyp=letzteFalle.typ;
      } else {
        u.vizZustand="laufen"; u.vizFalleTyp=null;
      }
    }
  }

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

  // ============ ZEITFAHREN: DER SCHRITT KOMMT AUS DEM TEMPO (stepZeitfahren, Ziel 8) ============
  // Angeschlossen ueber bahnBewegung() oben, exklusiv auf `art.zeitfahren` gegated. Der
  // Dispatcher wartet seit PR 0.3 auf diese Funktion ("Rein deskriptiv, ohne Wirkung, bis
  // Ziel-PR 8 stepZeitfahren() liefert", s. BAHN_ART["time-trial"]) — bis dahin fiel
  // Time-Trial durch den typeof-Waechter still durch, ohne jede Bewegungsschicht.
  //
  // CHRIS' FUND 13.09., woertlich: "lauf animationen! momentan schweben alle."
  //
  // DIE URSACHE IST GEMESSEN, NICHT VERMUTET, und sie ist haerter als "zu langsam": die
  // globale Sprite-Animationsuhr `t` (s. Deklaration, `:15159`) wird AUSSCHLIESSLICH in
  // stepSim() hochgezaehlt — und zwar HINTER den drei fruehen Ruecksprungzeilen
  //     if(istFeldspiel(disc))return stepFeldspiel(dt);
  //     if(istBuehne(disc))return stepBuehne(dt);
  //     if(istBahn(disc))return stepSpurt(dt);
  //     ...
  //     t+=dt;
  // Auf der BAHN wird `t+=dt` also nie erreicht. Der Bildindex in zeichneSprite() ist
  // `Math.floor((t*7+u.id)%n)` — bei eingefrorenem `t` eine KONSTANTE je Laeufer. Jede
  // Figur auf jeder Bahn gleitet als STEHENDES Einzelbild ueber die Strecke; das ist
  // genau das "Schweben", das Chris sieht. Nachgemessen ueber ein ganzes Zeitfahren
  // (scripts/probe-zeitfahren-anzeige.mjs): `aniT` bleibt ueber alle 103 Messpunkte
  // exakt 0,0000.
  //
  // REPARIERT WIRD HIER NUR TIME-TRIAL, und zwar BESSER als der alte Weltzeit-Zyklus:
  // die Schrittfrequenz kommt aus dem TEMPO des Laeufers (`u.v`), nicht aus einer Uhr —
  // wer schneller faehrt, tritt sichtbar schneller, wer einbricht, wird auch im Schritt
  // langsamer. Das ist dieselbe Groesse, die Chris in Punkt 2 seiner Liste vermisst
  // ("es wird sich nur mit gleichbleibender geschwindikeit bewegt"): das Tempo VARIIERT
  // laengst (Plan, Ermuedung, Gelaende, Reserve — s. tempoVon), man konnte es nur nirgends
  // sehen. Jetzt sieht man es an den Beinen.
  //
  // DERSELBE VERTRAG WIE stepStaffel/stepParcours, WOeRTLICH: geschrieben werden
  // AUSSCHLIESSLICH neue, praesentationale viz*-Felder (`vizSchritt`, `vizErschoepft`,
  // `vizRampe`, `vizNeigung`, seit dem Ton-Auftrag unten zusaetzlich `vizStartTon`,
  // `vizZone`, `vizZielTon`, `vizZzTonN` — alles Einmal-Merker/Kantenspeicher, kein einziger
  // fliesst zurueck in tempoVon()/rr()/MOTOREN["time-trial"].wert()), NIEMALS
  // u.pos/u.v/u.reserve/u.fertig/rennT/rennFertig/done, und es faellt KEIN rr()-Aufruf an.
  // disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen diese Funktion mit jedem Frame
  // mit — nachgemessen bit-identische Rangtreue vor/nach dieser PR (0,825 rho je Spiel, s.
  // PR-Beschreibung). `sfx()` selbst ruft nachweislich nie `rr()` (Kommentar bei der
  // Definition) und ist ohne AudioContext ein stiller No-Op — derselbe Vertrag, mit dem
  // stepStaffel() oben schon Ton aus einer step*-Funktion ausloest.
  //
  // `vizNeigung` (Opus-Plan 9.2, Teil 2, "eine Bewegung, die Steigung und Abfahrt am Fahrer
  // zeigt") LIEST `gelaendeAn(u.pos)` — dieselbe Positions-Funktion, die `gelaendeFaktor()`
  // fuer die PHYSIK benutzt (s. dortiger Kommentar) — und schreibt daraus ausschliesslich
  // einen neuen, rein visuellen -1..1-Wert: positiv waehrend einer Steigung (Vorlehnung,
  // s. zeichneSpurt), negativ waehrend einer Abfahrt (aufrechtere Haltung), 0 sonst (Kurve,
  // Rampe, Ziel). Weich nachgezogen wie `vizErschoepft` zwei Zeilen weiter unten, damit der
  // Uebergang zwischen den Zonen kein harter Schnitt ist. `gelaendeFaktor()` selbst wird an
  // keiner Stelle veraendert — reiner Lesezugriff, wie `gelaendeAn()`s Kopfkommentar es fuer
  // jede andere Bahn ohnehin verspricht (dort `null`, hier also `vizNeigung` immer 0).
  //
  // SCHRITTLAENGE. `u.v` ist Bildschirm-Pixel je SIMULATIONSsekunde (s. stepSpurt:
  // `u.pos += u.v*dt/strecke`); typisch 110-135. ZF_SCHRITT_PX ist die Strecke, die ein
  // voller Laufzyklus zuruecklegt — 46 px ergeben bei v=130 rund 2,8 Zyklen je
  // ZUSCHAUsekunde, also etwa 170 Schritte je Minute: die Trittfrequenz, mit der ein
  // Mensch tatsaechlich laeuft. Gerechnet wird bewusst in ZUSCHAU-Sekunden
  // (`dt*zeitFaktor()`), nicht in Simulationssekunden: sonst zoege ZEIT_DEHNUNG
  // ["time-trial"]=4,38 den Zyklus um denselben Faktor in die Laenge und die Beine
  // schlichen wieder — derselbe Fehler in Gruen, nur eine Etage tiefer.
  const ZF_SCHRITT_PX=46;
  // PUSTE-RICHTUNG je Laeufer (Anteil von reserveMax je Sekunde, + = laedt auf), nur Anzeige, s. stepZeitfahren 3b.
  const zfPuste=new WeakMap();
  const zfPusteTrend=(u)=>{ const z=zfPuste.get(u); return z?z.trend:0; };
  // PFEILE MIT HYSTERESE (Opus-Review #1505): ▲/▼ springen an der Schwelle sonst im Sekundentakt
  // an und aus. Ein Pfeil geht erst bei der engeren Schwelle wieder aus als er an ging.
  const zfPusteSteigt=(u)=>{ const z=zfPuste.get(u); return !!(z&&z.steigt); };
  const zfPusteFaellt=(u)=>{ const z=zfPuste.get(u); return !!(z&&z.faellt); };
  function stepZeitfahren(dt,art){
    const dtSicht=dt*zeitFaktor();          // Sekunden, die der ZUSCHAUER erlebt
    for(const u of LAEUFER){
      if(u.vizSchritt==null){
        u.vizSchritt=(u.id||0)*2.3; u.vizErschoepft=0; u.vizRampe=0; u.vizNeigung=0;
        // TON-MERKER (A4, Opus-Plan 16.09. Abschnitt 5.1.b): vier reine Einmal-Kanten,
        // dasselbe Init-Muster wie staffelStartschussAn/vizZielGesehen bei stepStaffel.
        // `vizZone` haelt die zuletzt GESEHENE Gelaendeart fest (statt eines Booleans), weil
        // `bergauf` nur beim WECHSEL auf "steigung" feuern soll, nicht bei jedem Frame darin.
        u.vizStartTon=false; u.vizZone=null; u.vizZielTon=false; u.vizZzTonN=0;
      }
      // ---- 1. AUF DER STARTRAMPE? Reine Ablesung derselben Bedingung, die stepSpurt
      // oben zum Ueberspringen benutzt — hier nur, um die Figur stehen und das Panel
      // "startet in 3,4 s" zeigen zu lassen (s. renderZeitfahrenPanel/zeichneSpurt).
      const wartet=u.fertig==null && (u.startT||0)>rennT;
      u.vizRampe=wartet?Math.max(0,(u.startT||0)-rennT):0;
      // ---- 2. SCHRITTPHASE AUS DEM TEMPO. Wer steht (Rampe) oder im Ziel ist, tritt
      // nicht. Die Phase zaehlt in ZYKLEN, nicht in Bildern — zeichneSprite() rechnet sie
      // auf die Bildzahl des jeweiligen Blattes um (s. vizAniPhase dort), damit diese
      // Funktion nichts ueber Sprite-Blaetter wissen muss.
      const faehrt=!wartet && u.fertig==null;
      if(faehrt)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/ZF_SCHRITT_PX;
      // ---- START-TON (TON_KATALOG["time-trial"].start). Time-Trial ist die einzige Bahn
      // mit gestaffeltem Einzelstart (`startAbstand`, s. BAHN_ART["time-trial"]) — ein
      // Startsignal JE FAHRER ist deshalb die richtige akustische Entsprechung, nicht ein
      // einziges Rennstart-Signal wie bei stepStaffel. Ausloeser ist der Uebergang
      // "wartet"->"faehrt", nicht "vizRampe faellt auf 0": deckt so auch den ersten Fahrer
      // ab, dessen `startT` bereits <= dem allerersten `rennT` liegt und der `vizRampe`
      // deshalb nie ueber 0 sieht. `vizStartTon` haelt den Uebergang einmalig fest, exakt
      // wie `vizZielGesehen` bei stepStaffel.
      if(!u.vizStartTon && faehrt){ u.vizStartTon=true; sfx("time-trial","start"); }
      // ---- 3. ERSCHOEPFUNG, 0..1 (Chris Punkt 4: "ausdauer muss besser funktionieren").
      // Die Kraftreserve GIBT es laengst und sie wirkt laengst (u.leer senkt das Tempo in
      // tempoVon), sie war nur nirgends abzulesen: ein 4 px schmaler Balken unter den
      // Fuessen, bei zwoelf Laeufern auf einem Bild. `vizErschoepft` ist dieselbe Zahl,
      // nur als weiche 0..1-Groesse, an der zeichneSpurt die Figur sichtbar schwerer
      // werden laesst und das Fokus-Panel eine Prozentzahl zeigt. Weich nachgezogen
      // (dieselbe exp-Glaettung wie u.vizAnlauf in stepStaffel), damit der Uebergang
      // "geht noch" -> "ist leer" kein harter Schnitt ist.
      const anteil=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      const ziel=u.leer?1:Math.max(0,1-anteil/0.35);   // ab einem Drittel Restreserve sichtbar
      u.vizErschoepft+=(ziel-u.vizErschoepft)*(1-Math.exp(-dt/0.35));
      // ---- 3b. PUSTE-TREND (Rework 16.11., Chris: "wenn die Spieler keine Ausdauer mehr haben und dann
      // langsamer werden oder mal eine Pause machen, dass sich dann auch der Ausdauerbalken wieder
      // regenerieren kann"). Die SIMULATION erholt sich laengst (BAHN_ART["time-trial"].pusteRegen/
      // leerRegen/pusteFangen, Gutschrift in stepSpurt; scripts/miss-bahn-puste.mjs: 98 % der Laeufer
      // fangen sich mindestens einmal) -- der Balken zeigte nur die Hoehe, nie die RICHTUNG, und wer
      // unter 35 % faellt, taucht in der Seitenansicht kurz auf und verschwindet wieder. Hier nur die
      // Richtung als weiche Anzeigegroesse (Anteil von reserveMax je Sekunde, + = laedt auf); nichts
      // davon geht zurueck in u.reserve/u.leer/tempoVon. Liest u.reserve und schreibt NICHT auf den Laeufer, sondern
      // in eine WeakMap (zfPusteTrend): `rennFertig` ist das Protokoll von spiele() und wird samt allen Feldern des
      // Laeufers serialisiert -- ein neues viz*-Feld darauf haette den Wertungs-Fingerabdruck verschoben.
      let pz=zfPuste.get(u);
      if(!pz){ pz={vor:u.reserve,trend:0}; zfPuste.set(u,pz); }
      if(dt>0&&u.reserveMax>0){
        const d=(u.reserve-pz.vor)/u.reserveMax/dt;
        pz.trend+=(d-pz.trend)*(1-Math.exp(-dt/0.30));
        pz.steigt=pz.steigt?pz.trend>0.006:pz.trend>0.012;
        pz.faellt=pz.faellt?pz.trend<-0.02:pz.trend<-0.05;
      }
      pz.vor=u.reserve;
      // ---- 4. NEIGUNG, s. Kopfkommentar. `gelaendeAn()` ist dieselbe Funktion, die
      // `gelaendeFaktor()` fuer die Physik liest — hier nur zur Positionsbestimmung genutzt,
      // NICHT der Rueckgabewert von `gelaendeFaktor()` selbst (der ist bereits ein Tempo-
      // Multiplikator, kein Vorzeichen). Waehrend Rampe/Ziel bleibt das Ziel bei 0 (`faehrt`
      // ist dann false), niemand lehnt sich im Stand oder im Ziel.
      const zone=faehrt?gelaendeAn(u.pos):null;
      const zoneArt=zone?zone.art:null;
      // ---- BERGAUF-TON (TON_KATALOG["time-trial"].bergauf), an der KANTE, nicht am
      // Zustand: feuert nur BEIM WECHSEL auf "steigung", nicht in jedem Frame, waehrend die
      // Zone anhaelt (sonst ein Dauerton statt eines Ereignisses, derselbe Fehler, den die
      // Takeshi-Drossel in sfx() fuer ein anderes Symptom schon einmal beheben musste).
      if(zoneArt==="steigung" && u.vizZone!=="steigung")sfx("time-trial","bergauf");
      u.vizZone=zoneArt;
      const neigungZiel=zone&&zone.art==="steigung"?zone.staerke:zone&&zone.art==="abfahrt"?-zone.staerke:0;
      u.vizNeigung+=(neigungZiel-u.vizNeigung)*(1-Math.exp(-dt/0.4));
      // ---- ZWISCHENZEIT-TON (TON_KATALOG["time-trial"].zwischenzeit). `u.zz[]` fuellt
      // stepSpurt() weiter oben BEREITS in diesem Tick (bahnBewegung(dt) — und damit
      // stepZeitfahren — laeuft ganz am Ende von stepSpurt(), s. dortiger Aufruf): ein
      // reiner Lesezugriff auf ein Array, das eine ANDERE Funktion schreibt, genau der
      // "NUR gelesen, nie geschrieben"-Vertrag, den stepKuer() fuer u.aktuell/u.summe
      // vormacht. `vizZzTonN` zaehlt die bereits VERTONTEN Zwischenzeiten (nicht die
      // Streckenposition) — robust auch dann, wenn zwei Checkpoints im selben Frame faellen.
      if(art.zwischenzeiten && u.zz){
        const gesehen=u.zz.filter(v=>v!=null).length;
        if(gesehen>(u.vizZzTonN||0)){ u.vizZzTonN=gesehen; sfx("time-trial","zwischenzeit"); }
      }
      // ---- ZIEL-TON (TON_KATALOG["time-trial"].ziel), einmalig wie `vizZielGesehen` bei
      // stepStaffel. u.fertig selbst wird ausschliesslich von stepSpurt() gesetzt (s. dort)
      // — hier NUR gelesen, um den Uebergang zu erkennen.
      if(u.fertig!=null && !u.vizZielTon){ u.vizZielTon=true; sfx("time-trial","ziel"); }
    }
  }

  // ================ SPURT: DER SCHRITT KOMMT AUS DEM TEMPO (stepHuerden, Ziel 9) ================
  // Angeschlossen ueber bahnBewegung() oben, exklusiv auf `art.spurt` gegated
  // (`if(art.spurt && typeof stepHuerden==="function"){...}` — dieser Waechter wartete seit
  // PR 0.3 auf genau diese Funktion, "Rein deskriptiv, ohne Wirkung, bis Ziel-PR 9
  // stepHuerden() liefert", s. BAHN_ART.spurt-Kopfkommentar). Spurt war damit die letzte der
  // vier Bahnen ohne eigene Bewegungspose — Takeshi (stepParcours)/Staffel (stepStaffel)/
  // Zeitfahren (stepZeitfahren) hatten ihre schon.
  //
  // DIESELBE URSACHE WIE BEI ZEITFAHREN (Chris 13.09., "lauf animationen! momentan schweben
  // alle" — PR #908, s. stepZeitfahren-Kommentar direkt oberhalb): `stepSim()` springt fuer
  // JEDE Bahn-Disziplin ueber `if(istBahn(disc))return stepSpurt(dt);` aus der Funktion,
  // BEVOR die Zeile `t+=dt;` erreicht wird — die globale Sprite-Animationsuhr `t` bleibt auf
  // der gesamten Bahn eingefroren. `zeichneSpurt()`s `parcSpriteArg.vizAniPhase:u.vizSchritt`
  // liest deshalb, wenn niemand `u.vizSchritt` schreibt, `zeichneSprite()`s Rueckfallformel
  // `(t*7+u.id)` — bei eingefrorenem `t` eine KONSTANTE je Laeufer: jede Figur gleitet als
  // stehendes Einzelbild ueber die Bahn. PR #908 hat das nur fuer Time-Trial behoben
  // (`art.zeitfahren`-Zweig in bahnBewegung); dieselbe Lecke stand fuer Spurt weiterhin offen
  // (empirisch bestaetigt VOR dieser Aenderung: `typeof stepHuerden` war `"undefined"`, der
  // Waechter in bahnBewegung() also ein stiller No-Op, exakt wie der Kopfkommentar an
  // BAHN_ART.spurt es seit PR 0.3 ankuendigt).
  //
  // DAS MUSTER 1:1 AUS stepZeitfahren UEBERTRAGEN — mit einer Kuerzung: Spurt kennt keine
  // Startrampe (`art.startAbstand` ist nur bei Time-Trial gesetzt, s. BAHN_ART["time-trial"];
  // Spurts `u.startT` bleibt fuer jeden Laeufer 0, alle starten gemeinsam), der
  // `wartet`/`vizRampe`-Zweig aus stepZeitfahren entfaellt deshalb ganz. Neu dazu kommt der
  // Hindernis-Stopp: waehrend `u.huerde>0` (Technik-/Wucht-Wurf an einer Station laeuft, s.
  // BAHN_ART.spurt.hindernisTypen/huerdePreis) treten die Beine still, genau wie beim
  // Warten auf der Zeitfahren-Rampe.
  //
  // DERSELBE VERTRAG WIE stepZeitfahren/stepStaffel/stepParcours, WOeRTLICH: geschrieben
  // werden AUSSCHLIESSLICH neue, praesentationale viz*-Felder (`vizSchritt`,
  // `vizErschoepft`, seit dem Ton-/Pose-Auftrag unten zusaetzlich `vizHuerdeTon`,
  // `vizRissTon`, `vizZielTon`, `vizHuerde`), NIEMALS
  // u.pos/u.v/u.reserve/u.huerde/u.fertig/rennT/rennFertig/done, und es faellt KEIN
  // rr()-Aufruf an — disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen diese Funktion
  // mit jedem Frame mit. NACHGEMESSEN, nicht nur behauptet: `node scripts/miss-alle-
  // disziplinen.mjs 24 spurt` liefert vor und nach dieser Funktion exakt dieselbe
  // Rangtreue (s. PR-Beschreibung) — die einzige Bewegung, die Spurt in dieser PR zeigt,
  // kommt aus der Feldgroessen-Aenderung (jeSeite 4->6) oben, nicht von hier. `sfx()` ruft
  // nachweislich nie `rr()` und ist ohne AudioContext ein stiller No-Op — derselbe Vertrag,
  // mit dem stepStaffel()/stepZeitfahren() oben schon Ton aus einer step*-Funktion loesen.
  const HUERDEN_SCHRITT_PX=46;   // dieselbe Trittfrequenz-Kalibrierung wie ZF_SCHRITT_PX oben
  let spurtStartschussAn=false;  // rein praesentational; s. reset() fuer den N1-Fix (PR #879-Muster)
  function stepHuerden(dt,art){
    // STARTSCHUSS: einmal je Rennen, dasselbe Modul-Flaggen-Muster wie
    // staffelStartschussAn (s. dort) — reset() setzt sie explizit zurueck (N1-Fix), sonst
    // bliebe der Startschuss ab dem zweiten Spurt-Rennen stumm.
    if(!spurtStartschussAn){ sfx("spurt","startschuss"); spurtStartschussAn=true; }
    const dtSicht=dt*zeitFaktor();          // Sekunden, die der ZUSCHAUER erlebt
    for(const u of LAEUFER){
      if(u.vizSchritt==null){
        u.vizSchritt=(u.id||0)*2.3; u.vizErschoepft=0;
        // TON-/POSE-MERKER (A4+M4, Opus-Plan 16.09. Abschnitt 5.2): dasselbe Init-Muster
        // wie bei stepZeitfahren oben. `vizHuerdeTon` haelt den zuletzt GESEHENEN
        // Huerde-Zustand fest (Kante, nicht Zustand — sonst ein Klick je Frame waehrend der
        // ganzen Huerdenberuehrung statt eines einzigen). `vizHuerde` ist NEU fuer M4 (den
        // Sprungausschlag in zeichneSpurt(), s. dort): weich nachgezogen aus `u.huerde>0`,
        // exakt dieselbe `1-Math.exp(-dt/…)`-Glaettung wie `vizErschoepft` zwei Zeilen
        // darunter.
        u.vizHuerdeTon=false; u.vizRissTon=false; u.vizZielTon=false; u.vizHuerde=0;
      }
      // BUGFIX (Chris' Meldung, Screenshot "Von vorn"/Nahili-Ke: "sie hat beim rennen
      // teilweise immer die stand animation noch mit drin"): die Zeile stand bis hierher
      // als `const faehrt=u.fertig==null && !(u.huerde>0); if(faehrt)u.vizSchritt+=...` —
      // "WAEHREND EINES HINDERNIS-STOPPS TRETEN DIE BEINE STILL, derselbe Gedanke wie
      // stepZeitfahrens Startrampe". Das stimmte, SOLANGE `u.huerde>0` auch wirklich
      // `u.v===0` bedeutete. Seit dem "Kriechen"-Paket (spurtSaeule.kriechen, per Default
      // AN, s. `let spurtSaeule={aktiv:true,...,kriechen:true}` oben und Chris' Freigabe
      // 04.10.) ist das nicht mehr so: tempoVon() multipliziert waehrend `u.huerde>0` mit
      // `(u.kriechK||0)` statt mit 0 (Spurt: `kriechAnteil:0.25`, s. BAHN_ART.spurt) — der
      // Laeufer KRIECHT mit 25% Tempo weiter vorwaerts, steht also nicht mehr wirklich.
      // Nachgemessen (Playwright, echtes Spurt-Rennen): `u.pos` ruckelt an jeder der sieben
      // Huerden-Stationen sichtbar weiter (v ~25% statt 0), waehrend `u.vizSchritt` hier
      // exakt einfriert (gemessen: 20 Frames in Folge exakt derselbe Wert) — die Figur
      // gleitet die ganze Stationsdauer (`huerdePreis`, hier 1,45s) im eingefrorenen
      // Gehbild voran: genau die "Stand-Animation mitten im Rennen", die Chris sah, und das
      // an JEDER der sieben Stationen, nicht nur bei einem echten Sturz (den zeigt ohnehin
      // schon `u.down` -> "hurt"/"tod", unabhaengig von dieser Zeile).
      //
      // FIX: derselbe Lesezugriff wie bei stepParcours/stepClimbing (`u.v`, das tempoVon()
      // bereits korrekt auf die Kriech-Geschwindigkeit herunterskaliert hat) OHNE die
      // zusaetzliche `!(u.huerde>0)`-Bremse — ist `u.v` durch das Kriechen klein, aber
      // nicht 0, laeuft die Schrittphase proportional langsam mit statt stillzustehen; ist
      // `u.v` (z. B. ohne das Kriechen-Paket, QA-Schalter aus) wirklich 0, bleibt die
      // Schrittphase trotzdem von selbst stehen (0*dt=0) — bit-identisch zum alten
      // Verhalten fuer genau den Fall, fuer den es gedacht war. Reine Praesentation: liest
      // nur `u.v`/`u.fertig`, schreibt ausschliesslich `u.vizSchritt` (dasselbe Feld wie
      // vorher), kein rr(), keine Ruecklesung durch tempoVon()/MOTOREN.spurt.wert() —
      // derselbe Vertrag wie der Rest dieser Funktion.
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/HUERDEN_SCHRITT_PX;
      // ---- HUERDEN-TON (TON_KATALOG.spurt.huerde), an der KANTE `u.huerde>0`: feuert nur
      // beim EINTRITT in den Hindernis-Stopp, nicht in jedem Frame, waehrend er anhaelt.
      const huerdeAktiv=u.huerde>0;
      if(huerdeAktiv && !u.vizHuerdeTon)sfx("spurt","huerde");
      u.vizHuerdeTon=huerdeAktiv;
      // M4: HUERDENFLUG-POSE, weich aus `u.huerde>0` nachgezogen (s. Kommentar oben) --
      // gelesen von zeichneSpurt() als Sprunghoehe/Beinstreckung, exakt nach dem
      // zfTilt/zfHaltung-Muster, das PR #948 fuer Zeitfahren vorgemacht hat.
      u.vizHuerde+=((huerdeAktiv?1:0)-u.vizHuerde)*(1-Math.exp(-dt/0.12));
      // ---- RISS-TON (TON_KATALOG.spurt.riss), an der Kante `u.leer` (Erschoepfung
      // erreicht) -- derselbe Zustand, den `ziel` zwei Zeilen unten fuer `vizErschoepft`
      // schon liest, hier nur als Einmal-Ereignis statt einer stetigen Anzeige.
      if(u.leer && !u.vizRissTon){ u.vizRissTon=true; sfx("spurt","riss"); }
      // ERSCHOEPFUNG, 0..1 — zeichenidentisch zu stepZeitfahren (s. dort fuer die
      // Begruendung der Konstanten 0,35).
      const anteil=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      const ziel=u.leer?1:Math.max(0,1-anteil/0.35);
      u.vizErschoepft+=(ziel-u.vizErschoepft)*(1-Math.exp(-dt/0.35));
      // ---- ZIEL-TON (TON_KATALOG.spurt.ziel), einmalig wie bei stepZeitfahren/stepStaffel.
      if(u.fertig!=null && !u.vizZielTon){ u.vizZielTon=true; sfx("spurt","ziel"); }
    }
  }

  // SEITENRAND BAHN (06.12., docs/design/bahn-seitenrand-06-12.md): die Spielerkarten der App liegen links/rechts ueber der Leinwand (Host: __arena.seitenRand).
  // Die Bahnflaeche beginnt darum nicht bei H*0.14, sondern unter der Kartenunterkante plus 16 (Platz fuer die Stationsetiketten bei oben-13; hoechstens H*0.34, damit genug Bahnhoehe bleibt).
  // Ohne Karten (0/0, Pod, Motor, Tests) bleibt es H*0.14. Reine Anzeige: bahnY() und die Bodenzeichner lesen dieselbe Zahl, kein rr(), kein Laeufer-Feld.
  function bahnOben(){
    const norm=H*0.14, ul=SEITEN_RAND_L>0?SEITEN_UNTEN_L:0, ur=SEITEN_RAND_R>0?SEITEN_UNTEN_R:0, u=Math.max(ul,ur);
    return u>0?Math.max(norm,Math.min(H*0.34,u+16)):norm;
  }
  const bahnY=(b)=>{const oben=bahnOben(),unten=H*0.94;return oben+(unten-oben)*((b+0.5)/BAHNEN_N());};

  // OBERES BAND FREIHALTEN (QA 16.11., Fix-Paket C): der Spiel-Anzeige-Balken (#bbug, HTML-Overlay
  // bei top:8px) liegt immer ueber der Leinwand und ist in CSS-Pixeln fest hoch, die Leinwand aber
  // skaliert -- seine Unterkante in Leinwand-Pixeln haengt also an der Darstellungsbreite
  // (~69px bei 938px breiter Leinwand, mehr bei schmalerer). Wer Etiketten/Tafeln oben auf der
  // Leinwand zeichnet, legt sie UNTER diese Linie. Gemessen wird hoechstens alle 0,5 s (kein
  // Layout-Zwang je Frame), Rueckfall 75 (= Messwert bei 938px) ohne DOM/Bug. Reine Anzeige:
  // liest nur Boxmasse, schreibt nichts, kein rr().
  const hudBandCache={};
  function hudBoxUnten(id,rueckfall){
    const e=hudBandCache[id]||(hudBandCache[id]={v:rueckfall,t:-1e9});
    const jetzt=(typeof performance!=="undefined"&&performance.now)?performance.now():0;
    if(jetzt-e.t<500)return e.v;
    e.t=jetzt;
    try{
      const el=document.getElementById(id), cv=ctx.canvas;
      if(el&&!el.hidden&&cv){
        const r=el.getBoundingClientRect(), c=cv.getBoundingClientRect();
        if(c.height>0&&r.height>0)e.v=Math.max(rueckfall*0.8,Math.min(H*0.3,Math.ceil((r.bottom-c.top)*(cv.height/c.height))+6));
      }
    }catch(err){}
    return e.v;
  }
  // Unterkante des ganzen Balkens (Team-Kaesten links/rechts + Uhr in der Mitte) ...
  const hudBandUnten=()=>hudBoxUnten("bbug",75);
  // ... und nur des mittleren Kastens (Stand/Uhr, bei Battlefield mit KP-Zeile hoeher) -- fuer
  // zentrierte Zeilen, die die Team-Kaesten gar nicht beruehren.
  const hudMitteUnten=()=>hudBoxUnten("bbugMitte",58);

  // RENNPLAN-ANSAGE, Farbe. CSS-Gegenstueck: --ansage in battle-mode.css. Bewusst ein
  // Violett: es darf mit keiner Farbe verwechselbar sein, die auf der Bahn schon etwas
  // bedeutet — Team-Orange/Cyan (Namen), Gruen/Orange/Rot (Reserve), Blau (Sog).
  const ANSAGE_FARBE="#b98cff";
  // WELCHE RICHTUNG ZEIGT DIESER STAFFELLAEUFER GERADE (fuer den Stab, s. DISZIPLIN_PROP.
  // staffel/zeichneStab weiter unten)? Review-Fund an PR #901 (Befund 2): der Nehmer wurde
  // beim Uebergabe-Ausschnitt hart auf Richtung 3 ("rechts") gezeichnet, weil "ein laufender
  // Staffellaeufer bekommt immer vx:4" nur fuer den Normalfall stimmt. GENAU IN DER
  // Uebergabe-Animation ist das falsch: stepSpurt() setzt `naechster.stolper=verlust` im
  // selben Tick wie `naechster.aktiv=true` (s. dort), und der zeichneSprite()-Aufruf unten
  // liest bei `u.stolper>0` `vx:0` -- blickAus() faellt dann auf `u.side===0?3:1` zurueck,
  // fuer Seite 1 also Richtung 1 ("links"), nicht 3. Diese Funktion bildet EXAKT dieselbe
  // vx-Bedingung wie am zeichneSprite()-Aufruf ab (minus `tg`, das fuer Staffel/istOval()
  // immer null ist -- die Tangente gilt nur auf Takeshis Route), damit Koerperpose und
  // Stab-Handpunkt nie auseinanderlaufen, unabhaengig davon, ob `o` die Schleifenvariable
  // (der aktuelle Traeger) oder ein per LAEUFER.find() nachgeschlagener Geber ist.
  function staffelBlickRichtung(o){
    const owartet=!o.aktiv && o.fertig==null;
    const oAnlaufLaeuft=owartet && o.vizAnlauf>0.4;
    const ovx=o.stolper>0?0:((owartet&&!oAnlaufLaeuft)?0:4);
    return ovx!==0?3:(o.seite===0?3:1);
  }
  // ENTSAETTIGTER SPRITE OHNE ctx.filter (Performance-Review 16.11., Takeshi: Ausgeschiedene).
  // Zeichnet zeichneSprite() mit derselben Transformation in ein festes Offscreen-Blatt (Fuss des
  // Sprites an einem festen Ankerpunkt, auf ganze Pixel gerundet -> beim Auflegen keine
  // Neuberechnung), rechnet dort `grayscale(1) brightness(0.8)` per Pixel (Rec.-709-Gewichte wie
  // der CSS-Filter, danach *0,8) und legt das Blatt 1:1 auf. Die Alpha-Staffel (dimAlpha) wird mit
  // ins Blatt gezeichnet, deshalb liegt es mit Alpha 1 auf -- "over" ist assoziativ, das Ergebnis
  // ist dasselbe wie die Einzelschichten direkt auf der Leinwand. Gibt false zurueck, wenn der
  // Weg nicht moeglich ist; der Aufrufer nimmt dann den alten Filterweg.
  const GRAU_B=240, GRAU_H=260, GRAU_AX=120, GRAU_AY=190;
  let grauBlatt=null, grauCtx=null;
  function zeichneSpriteGrau(c,arg,x,y){
    if(typeof c.getTransform!=="function")return false;
    const M=c.getTransform(), sc=Math.hypot(M.a,M.b);
    if(!(sc>0.5&&sc<1.5))return false;
    if(!grauBlatt){
      grauBlatt=document.createElement("canvas"); grauBlatt.width=GRAU_B; grauBlatt.height=GRAU_H;
      grauCtx=grauBlatt.getContext("2d");
      if(!grauCtx){ grauBlatt=null; return false; }
    }
    const gx=M.a*x+M.c*y+M.e, gy=M.b*x+M.d*y+M.f;
    const wx=Math.round(gx-GRAU_AX), wy=Math.round(gy-GRAU_AY);
    const g=grauCtx;
    g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.globalCompositeOperation="source-over";
    g.clearRect(0,0,GRAU_B,GRAU_H);
    g.save();
    try{
      g.imageSmoothingEnabled=c.imageSmoothingEnabled;
      g.font=c.font; g.textAlign=c.textAlign; g.textBaseline=c.textBaseline;
      g.lineWidth=c.lineWidth; g.lineCap=c.lineCap; g.lineJoin=c.lineJoin;
      g.fillStyle=c.fillStyle; g.strokeStyle=c.strokeStyle; g.globalAlpha=c.globalAlpha;
      g.setTransform(M.a,M.b,M.c,M.d,M.e-wx,M.f-wy);
      zeichneSprite(g,arg,x,y);
    } finally { g.restore(); }
    g.setTransform(1,0,0,1,0,0);
    // WELLE 4 (22.11., Takeshi "ruckelt"): vorher getImageData + Pixelschleife + putImageData je Ausgeschiedenem
    // und Bild (61k Pixel, GPU-Rueckleseweg; bei 24 Laeufern im Pod wuchs die Last mit jedem Ausscheiden).
    // Jetzt EIN gefiltertes drawImage des fertigen Blatts: derselbe Filter (grayscale(1) brightness(0.8)),
    // aber nur auf einem Bild statt auf jeder Zeichenoperation des Sprites und ohne Ruecklesen.
    c.save(); c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.imageSmoothingEnabled=false;
    c.filter="grayscale(1) brightness(0.8)";
    c.drawImage(grauBlatt,wx,wy);
    c.filter="none";
    c.restore();
    return true;
  }
