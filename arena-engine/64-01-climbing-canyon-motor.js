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
        nachRangel:null, rasten:{}, gegeben:0, bekommen:0, gezogen:0, geschoben:0, opferS:0, gespartS:0, gewechselt:0, obenrum:false, wegStart:S.weg});
      K.pfad=canyonKopf(K,0,K.weg).concat(canyonSchwanz(K.weg,K)); canyonVermessen(K);
    });
    for(const u of LAEUFER){ u.pos=0; u.hoch=0; }
    canyonDsBau();   // Stoeren und Streit (64-10): ohne Stempel dirtySport passiert hier nichts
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
    if(CANYON.ds&&CANYON.ds.sz)gross="";   // waehrend einer Szene (64-10) kein Einblender darueber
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
    canyonDsTakt(dt);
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
          if(K.zustand==="sturz"&&!K.gehalten)K.d=Math.max(0,K.d-P.sturzRueck);
          K.gehalten=false;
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
          K.gezogen++; K.opferS+=H.zugPause; K.gespartS+=H.zugSchub*(1-1/H.zugFaktor); // Teamstatistik (reine Anzeige, nie gelesen)
          canyonMelde("zieht",K,K.u.n+" zieht "+p.u.n+" am Seil hoch","ZIEHT HOCH!",p);
          break;
        }
        if(!vorn&&dist<34&&ps.id===s.id&&ps.typ!=="grat"&&ps.typ!=="boden"&&canyonTempo(K,ps)>canyonTempo(p,ps)*1.07
           &&K.res>.4&&!p.aussen&&!K.aussen){
          K.res=Math.max(.05,K.res-.04); p.schub=H.schiebSchub; K.schiebt=1.3; K.hilfeCd=H.schiebCd;
          K.gegeben++; p.bekommen++; K.seil.hilfen++; Z.zaehler.schiebt++;
          K.geschoben++; K.gespartS+=H.schiebSchub*(1-1/H.zugFaktor); // Teamstatistik (reine Anzeige, nie gelesen)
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
          canyonMelde("fehlgriff",K,"Fehlgriff – "+u.n+" verliert Zeit"); canyonDsNachSturz(K,"fehlgriff"); canyonOrt(K); continue; }
      }
      // ---- Dach: leer gepumpt = Sturz ins Seil (hoechstens einmal) ----
      if(s.typ==="dach"&&K.res<.12&&K.d>20&&!K.gestuerzt){
        K.gestuerzt=true; K.pause=P.sturzPause; K.zustand="sturz"; K.res+=.30; Z.zaehler.sturz++;
        canyonMelde("sturz",K,u.n+" platzt am Dach – Sturz ins Seil","STURZ INS SEIL"); canyonDsNachSturz(K,"sturz"); canyonOrt(K); continue;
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
              K.d=s.len; canyonOrt(K); canyonDsNachSturz(K,"rutsch"); continue;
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
  // TEAMSTATISTIK fuer Anzeige (Spielende-Bildschirm, Tabellenspalte "Hilf"): wer wie oft hochgezogen/angeschoben hat, was ihn das
  // an Zeit gekostet hat (Stillstand beim Hochziehen) und was der Geholfene (geschaetzt) gewonnen hat. Liest nur die Zaehler von
  // CANYON.K, schreibt nichts, haengt nichts an Laeufer-/Spielerobjekte. Sekunden in Rennzeit (Welt-Sekunden durch Tempo), der Aufrufer rechnet mit bahnRealSek in Zuschauzeit um.
  function canyonTeamStat(u){
    const K=bahnCanyonAktiv&&CANYON&&CANYON.K?CANYON.K.get(u.id):null; if(!K)return null;
    return {gegeben:K.gegeben, bekommen:K.bekommen, gezogen:K.gezogen||0, geschoben:K.geschoben||0, opferS:(K.opferS||0)/CANYON_P.tempo, gespartS:(K.gespartS||0)/CANYON_P.tempo};
  }
  function canyonMesswerte(){
    const Z=CANYON; if(!Z)return null;
    const laeufer=LAEUFER.map(u=>{ const K=Z.K.get(u.id);
      return {n:u.n, id:u.id, seite:u.seite, eig:u.eig, weg:K.weg, wegStart:K.wegStart, eigen:K.eigen, seilNr:K.seil.nr,
        seilGroesse:K.seil.m.length, zeit:u.fertig, warte:+K.warteSumme.toFixed(3), gegeben:K.gegeben, bekommen:K.bekommen, gezogen:K.gezogen, geschoben:K.geschoben, opferS:+K.opferS.toFixed(3), gespartS:+K.gespartS.toFixed(3),
        rangeln:K.rangelN, gewechselt:K.gewechselt, obenrum:K.obenrum, hochgerechnet:!!K.hochgerechnet,
        splits:{...K.splits}}; });
    return {...(Z.ds?{ds:canyonDsStand()}:{}), zeit:rennT, weltZeit:Z.t, warteMax:Z.warteMax, warteMaxT:Z.warteMaxT??null, warteMaxOrte:Z.warteMaxOrte||[], warteDreiSek:Z.warteDreiSek, warteVierSek:Z.warteVierSek, laengste:Z.laengste,
      zaehler:{...Z.zaehler}, warteOrt:{...Z.warteOrt}, ereignisse:Z.ereignisse.length,
      erste:(()=>{ const o={dach:Z.ersterDach??null, ende:rennT}; for(const e of Z.ereignisse)if(o[e.typ]==null)o[e.typ]=e.t; return o; })(), seilschaften:Z.S.map(S=>({seite:S.seite,nr:S.nr,weg:S.weg,
      groesse:S.m.length,ziel:S.ziel,hilfen:S.hilfen,umgeplant:S.umgeplant})), laeufer};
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

  // PHASE 2 SCHRITT 2 (06.12.): der Climbing-Zweig der Hindernis-Schleife aus stepSpurt() (Primaerweg, Kraftzug, Umsetzen, Abrutschen),
  // Aufruf dort als `if(A.umsetzBasis)climbingGriff(...); else {...}` an derselben Stelle. Die drei `continue;` des
  // Zweigs sind hier `return;` -- der Zweig war das letzte Statement des Schleifenrumpfs, beides springt zum naechsten
  // Hindernis. Dieselben rr()-Wuerfe in derselben Reihenfolge, kein neues rr().
  function climbingGriff(u,A,h,koennen,durch,pusteAbzug,hTyp,meldeTyp,melde,meldeStation){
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
        schwebe({...laeuferSchwebeXY(u,-20),txt:"Stärke",life:.9,crit:false,_laeufer:u.id});
        melde("stark",u.n+" spaziert durch "+(A.hindernisWort||"Hürde")+" "+(meldeStation+1)+
          " — "+((A.lang||{})[hTyp]||hTyp)+" ist eine Stärke.");
      }
      return;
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
        return;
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
        return;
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
        " ab — "+((A.lang||{})[hTyp]||hTyp)+" ist keine Stärke.");
    } else {
      schwebe({...laeuferSchwebeXY(u,-20),txt:"rutscht ab",life:1.0,crit:true,_laeufer:u.id});
      feed(u.seite,u.n+" rutscht ab und fällt ins Seil bis zur letzten Exe zurück.");
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen (nach Puste-Einbruch/-Fangen), Aufruf dort als
  // `if(BA().balanceSteigungGrad)climbingBalanceDrain(u,dt,ueber);`. Kein rr().
  function climbingBalanceDrain(u,dt,ueber){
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
    u.balance=Math.max(0,Math.min(1,(u.balance??1)
      -BA().balanceSteigungGrad*(BA().steigung||0)*u.pos*dt
      -(u.leer?(BA().balanceLeerGrad??0)*dt:0)
      +(!u.leer&&ueber<1?(BA().balancePlanGrad??0)*(1-ueber)*dt:0)));
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen, Aufruf dort direkt nach climbingBalanceDrain() als
  // `if(BA().druckQuelle)climbingDuelldruck(u,dt);`. Kein rr().
  function climbingDuelldruck(u,dt){
    // DUELLDRUCK (G-2, Gegencheck 3.1): "duell" ist der feste Gegner auf der gespiegelten
    // Route (Heim-Slot i gegen Gast-Slot i, `Math.floor(bahnZ/2)` ist fuer beide gleich,
    // weil die Bahnvergabe in bauSpurt() bereits abwechselnd H/G ist), "feld" ist der
    // Vorsprung des Spitzenreiters unabhaengig von der Seite. Beide Fassungen schreiben
    // NUR die eigene Balance des Betroffenen — kein `rr()`, kein Schreiben in ein fremdes
    // `u.*`, der Sturz faellt weiter aus dem eigenen Wurf im Griff-Block (Regel "kein Zug
    // durch fremde Hand", CLAUDE.md).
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

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen, Aufruf dort direkt nach climbingDuelldruck() als
  // `if(BA().kreuzungsPos)climbingKreuzungsgriffe(u,vor);`. Das eine rr() (Wehren) an derselben Stelle der Folge.
  function climbingKreuzungsgriffe(u,vor){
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

  // ===================================================================================
  // SONDEN CLIMBING (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenClimbing()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenClimbing(){ return {
    // CLIMBING-CANYON (Bau 18.11.): Kalibrierwerte lesen/setzen (nur Messung, wie hatzGewichte) und
    // die Messwerte des zuletzt beendeten Canyon-Rennens. {zuruecksetzen:true} stellt die Vorgabe her.
    canyonParameter:(neu)=>{
      if(neu&&typeof neu==="object"){
        if(neu.zuruecksetzen)CANYON_P=JSON.parse(JSON.stringify(CANYON_P_STANDARD));
        const tief=(z,q)=>{ for(const k in q){ if(k==="zuruecksetzen")continue;
          if(q[k]&&typeof q[k]==="object"&&!Array.isArray(q[k])&&z[k]&&typeof z[k]==="object")tief(z[k],q[k]); else z[k]=q[k]; } };
        tief(CANYON_P,neu);
      }
      return JSON.parse(JSON.stringify(CANYON_P));
    },
    // STOEREN UND STREIT (64-10): fuer Messung und Pruefung ein-/ausschalten (null = Kader-Umschlag) und die Szenen des letzten Rennens lesen.
    climbingDirtySport:(an)=>{ const vorher=CL_DS_EXPLIZIT; CL_DS_EXPLIZIT=an==null?null:!!an; return vorher; },
    climbingDirtySportStand:()=>canyonDsStand(),
    climbingRoute:(r)=>{
      const vorher=CANYON_ROUTE_EXPLIZIT;
      CANYON_ROUTE_EXPLIZIT=(r==="kurz"||r==="lang")?r:null;
      return vorher;
    },
    canyonMessung:()=>canyonLetzteMessung?JSON.parse(JSON.stringify(canyonLetzteMessung)):null,
    canyonZeitDehnung:()=>CANYON_ZEIT_DEHNUNG,
    // Zeitpunkte (Sim-s) der ersten Ereignisse je Art im gebuchten Lauf dieser Saat -- fuer Screenshots.
    canyonEreignisZeiten:(saat)=>{
      const M=MOTOREN.climbing, g=M.sichern(); M.vorher(); M.bau(saat||1337);
      stumm=true; let guard=0;
      try{ while(!done&&rennT<bahnMaxT()&&guard<20000){ stepSpurt(1/60); guard++; } } finally { stumm=false; }
      const m=bahnCanyonAktiv&&canyonLetzteMessung?canyonLetzteMessung.erste:null;
      M.zurueck(g); return m;
    },
    // Was gezeichnet wird: je Kletterer der gebuchte Ort (Motor-Welt), derselbe Ort im Wandbild (Ankertabelle),
    // die gezeichnete Position (mit Ruck/Pendeln) und der Fortschritt.
    // KAMERA-MODI DES CANYON (Canyon live, 18.11., reine Anzeige): ("regie"|"totale"|"folgen", id?) setzt,
    // ohne Argument nur lesen. Fuer Screenshots und Tests; im Spiel ueber die Bedienleiste (K) und die Dock-Leisten.
    canyonKamera:(modus,id)=>modus===undefined?{...canyonKam}:canyonKamSetzen(modus,id),
    // Was das Canyon-HUD zeigt und was gebucht ist (tests/hud-system-climbing.test.ts).
    canyonHudProbe:()=>canyonHudProbe(),
    // <hash-aus> Sichtpruefung: neue Kletterwand an/aus (reine Anzeige, s. 65-05)
    climbingIsoQa:(an)=>{ if(an!==undefined){ ciQa=an===null?null:!!an; try{ if(!running)draw(); }catch(e){} } return climbingIsoAktiv(); },
    climbingTiefeQa:(an)=>{ if(an!==undefined){ ciTiefeQa=an===null?null:!!an; ciSt.frei=null; try{ if(!running)draw(); }catch(e){} } return ciTiefeAktiv(); },
    climbingReliefQa:(an)=>{ if(an!==undefined){ ciReliefQa=an===null?null:!!an; ciSt.bake=null; try{ if(!running)draw(); }catch(e){} } return ciReliefAktiv(); },
    // Lesesonde: wo die Kletterer auf der Iso-Wand gerade gezeichnet werden (Weltpunkte, Fuesse)
    climbingIsoOrte:()=>ciSt.figOrte||[],
    // </hash-aus>
    canyonFigurenProbe:()=>{
      if(!bahnCanyonAktiv||!CANYON)return null;
      return {rennT, laeufer:LAEUFER.map(u=>{ const K=CANYON.K.get(u.id), p=canyonSicht(K,0);
        const b=canyonBildOrt(K);
        return {id:u.id, n:u.n, seite:u.seite, pos:u.pos, x:K.x, y:K.y, bildX:b.x, bildY:b.y, zustand:K.zustand, weg:K.weg,
          figurAngemeldet:Object.prototype.hasOwnProperty.call(PIXEL_FIGUREN,u.n), sichtX:p.x, sichtY:p.y}; })};
    },
    // WAND-SONDE (Climbing-Neubau PR 0, 24.09., Konzept climbing-neukonzept-22-09.md Abschnitt
    // 6.4 Schritt 1 / Gegencheck climbing-opus-gegencheck-24-09.md Abschnitt 2.4: "PR 0 sollte
    // daraus die wandProbe() machen, die das Konzept ohnehin vorsieht"). Reine Diagnose-Sonde
    // nach demselben Prinzip wie showcaseActProbe/ispyNachfuellSonde oben -- kein Gameplay,
    // kein zusaetzlicher rr()-Verbrauch (nur der normale Rennverlauf ueber
    // MOTOREN.climbing.bau()/lauf(), derselbe Pfad, den disziplinProbe() direkt oberhalb
    // nimmt). Liefert die Nulllinie, die PR 2 fuer Zeitlimit/Zonen/Balance braucht:
    // Siegerzeit-Median und -Spannweite, wie weit das Feld hinter dem Sieger liegt (fuer die
    // Top-out-Quote bei einem k-fachen Zeitlimit, s. Gegencheck 2.1/2.2), Stolperer/Kraftzuege
    // je Kopf, Reserve am Ende. Kaderfest wie disziplinProbe: n Rennen, EIN SQUAD/OPP
    // (Default-Kader), dieselbe Saatfolge.
    wandProbe:(opt)=>{
      const M=MOTOREN.climbing;
      if(!M)return {fehler:"kein Motor für climbing angemeldet"};
      const o=opt||{}, n=o.n||48, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const gesichert=M.sichern();
      if(M.vorher)M.vorher();
      const rennen=[];
      try{
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+i*104729);
          M.bau(saat0+i*schritt);
          M.lauf();
          const laeufer=LAEUFER.map(u=>({n:u.n,fertig:u.fertig,pos:u.pos,hoch:u.hoch??u.pos,
            gestolpert:u.gestolpert||0, durchbruch:u.durchbruch||0, reserve:u.reserve,
            abgerutscht:u.abgerutscht||0, umgesetzt:u.umgesetzt||0, rastCount:u.rastCount||0,
            balance:u.balance,
            gezogen:u.gezogenCount||0, wehr:u.wehrCount||0,
            zugVersuch:u.zugVersuchCount||0, seite:u.seite, bahnZ:u.bahnZ}));
          const angekommen=laeufer.filter(z=>z.fertig!=null);
          const sieger=angekommen.length?Math.min(...angekommen.map(z=>z.fertig)):null;
          rennen.push({sieger, laeufer});
        }
      } finally {
        M.zurueck(gesichert); zieheFormkarten(20260823);
      }
      const median=(arr)=>{ if(!arr.length)return null; const s=[...arr].sort((a,b)=>a-b);
        return s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2; };
      const perzentil=(arr,p)=>{ if(!arr.length)return null; const s=[...arr].sort((a,b)=>a-b);
        return s[Math.min(s.length-1,Math.max(0,Math.floor(p*(s.length-1))))]; };
      const runden=(x,stellen)=>x==null?null:Math.round(x*Math.pow(10,stellen))/Math.pow(10,stellen);
      const siegerzeiten=rennen.map(r=>r.sieger).filter(z=>z!=null);
      const siegerzeitMedian=median(siegerzeiten);
      // Zeit/Siegerzeit je Nicht-Sieger UND der Langsamste je Rennen (Gegencheck 2.1: beide
      // Groessen zusammen sagen, wie weit das Feld hinter dem Sieger auseinanderliegt).
      const ratios=[], langsamsteRatios=[];
      for(const r of rennen){
        if(r.sieger==null)continue;
        const an=r.laeufer.filter(z=>z.fertig!=null);
        for(const z of an)if(z.fertig!==r.sieger)ratios.push(z.fertig/r.sieger);
        if(an.length)langsamsteRatios.push(Math.max(...an.map(z=>z.fertig))/r.sieger);
      }
      const alle=rennen.flatMap(r=>r.laeufer);
      // Top-out-Quote bei einem FESTEN Limit von k * globalem Median-Siegerzeit (Gegencheck
      // 2.1-Tabelle) -- derselbe Massstab wie dort, damit PR 2 das Zeitlimit an einem
      // gemessenen Korridor eicht statt an einer geschaetzten Zahl.
      const kListe=o.k||[1.10,1.15,1.20,1.25,1.30,1.40,1.60];
      const topoutJeK={};
      if(siegerzeitMedian!=null)for(const k of kListe){
        const limit=k*siegerzeitMedian;
        const treffer=alle.filter(z=>z.fertig!=null&&z.fertig<=limit).length;
        topoutJeK[k]=runden(100*treffer/alle.length,1);
      }
      return {
        disziplin:"climbing", spiele:n,
        siegerzeitMedianSimS:runden(siegerzeitMedian,2),
        siegerzeitSpanneSimS:siegerzeiten.length?[runden(Math.min(...siegerzeiten),2),runden(Math.max(...siegerzeiten),2)]:null,
        zeitZuSiegerMedian:runden(median(ratios),3),
        zeitZuSieger90:runden(perzentil(ratios,0.90),3),
        langsamsterZuSiegerMedian:runden(median(langsamsteRatios),3),
        langsamsterZuSiegerMax:langsamsteRatios.length?runden(Math.max(...langsamsteRatios),3):null,
        stolpererJeKopf:runden(alle.reduce((s,z)=>s+z.gestolpert,0)/alle.length,2),
        kraftzuegeJeKopf:runden(alle.reduce((s,z)=>s+z.durchbruch,0)/alle.length,2),
        reserveAmEndeMedian:runden(median(alle.map(z=>z.reserve)),1),
        topoutQuoteJeK:topoutJeK,
        // PR 2 (26.09.): zusaetzliche Diagnose fuer Griffarten/Balance/Rast/Abrutschen —
        // reine Anzeige, dieselbe Sonde, kein neuer rr()-Verbrauch.
        abgerutschtJeKopf:runden(alle.reduce((s,z)=>s+z.abgerutscht,0)/alle.length,2),
        umgesetztJeKopf:runden(alle.reduce((s,z)=>s+z.umgesetzt,0)/alle.length,2),
        rastenJeKopf:runden(alle.reduce((s,z)=>s+z.rastCount,0)/alle.length,2),
        balanceAmEndeMedian:runden(median(alle.map(z=>z.balance).filter(v=>v!=null)),3),
        hoehAmEndeMedian:runden(median(alle.map(z=>z.hoch)),3),
        // KREUZUNGSGRIFFE-DIAGNOSE (Climbing-Kontakt-Bau, 14.10.) — reine Anzeige, kein
        // neuer rr()-Verbrauch gegenueber dem Kontakt-Block selbst.
        gezogenJeKopf:runden(alle.reduce((s,z)=>s+z.gezogen,0)/alle.length,2),
        wehrJeKopf:runden(alle.reduce((s,z)=>s+z.wehr,0)/alle.length,2),
        ereignisseJeRennen:runden(rennen.reduce((s,r)=>s+r.laeufer.reduce((a,z)=>a+z.gezogen+z.wehr,0),0)/n,2),
        rennenMitEreignisAnteil:runden(100*rennen.filter(r=>r.laeufer.some(z=>z.gezogen+z.wehr>0)).length/n,1),
        wehrErfolgsquote:(()=>{ const wehr=alle.reduce((s,z)=>s+z.wehr,0), zug=alle.reduce((s,z)=>s+z.gezogen,0);
          const ges=wehr+zug; return ges?runden(100*wehr/ges,1):null; })(),
        ziehenderHeimAnteil:(()=>{ const gesamt=alle.reduce((s,z)=>s+z.zugVersuch,0);
          const heim=alle.filter(z=>z.seite===0).reduce((s,z)=>s+z.zugVersuch,0);
          return gesamt?runden(100*heim/gesamt,1):null; })()
      };
    },
  }; }


