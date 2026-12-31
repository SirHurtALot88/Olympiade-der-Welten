  // <hash-aus> BREAKING ISO-KERKER (22.12.): isometrische Buehne nach public/mockups/breaking-varianten-15-12.html (Variante A, Kerker), Basisfassung.
  // Reine Anzeige: liest nur den bereits ENTHUELLTEN Anschlag (ttGezeigt bzw. cypherPaar), kein rr(), kein Feld an Teilnehmern (nur WeakMaps).
  // Standard ist die NEUE Buehne. Zurueck zur alten Ansicht: ?breaking=alt in der Adresse oder localStorage "olyBreakingIso"="0" (Sonde breakingIsoQa(false)).
  // Nicht gezeigt, weil nicht gerechnet: Schwaeche/Ruestungstypen, zwei Folterplaetze gleichzeitig, Eimer-Eingriff vom Rand, Schiri, Glocke.
  // Jeder enthuellte Anschlag wird gezeigt (Schwung, Treffer, Zahl). Das Geraet bestimmt den Platz: Hieb am Pfahl, Wucht an der Streckbank,
  // Zermuerbung am Stachelstuhl; wer einsteckt, liegt, sitzt bzw. haengt am Geraet. Werkzeug kommt vom Tisch. Bruch bzw. Aufgabe bleiben 2 s liegen, Wechsel und Erholung werden eingeblendet.
  let bikQa=null;                                                         // true/false = Sichtpruefung, null = Schalter lesen
  function breakingIsoAktiv(){
    if(disc!=="breaking"||typeof KERN_ANSICHTEN==="undefined")return false;
    if(bikQa!==null)return bikQa;
    try{
      const m=/[?&]breaking=(iso|alt)\b/.exec((typeof location!=="undefined"&&location.search)||"");
      if(m)return m[1]==="iso";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyBreakingIso")==="0");
    }catch(e){ return true; }
  }
  // Masse: T = Laenge einer Bildschirm-Einheit. Ort (a,b): a nach rechts, b nach vorn; Schirm = (CX+T*a, CY+T*0.5*b), also die Raute aus 61-00.
  const BIK=Object.freeze({T:70,CX:620,CY:298,HINTEN:-4.0,WAND:1.3,PAAR:0.6,TISCH:2.05,TB:1.4,LAUF:0.28,LIEGT:2.0,SCHLAG:0.32,ANSATZ:0.75,WUCHT:0.12,G:1.18,ZOOM:1.2});   // G: Paar und Geraete eine Stufe groesser; ZOOM: Kamera naeher an das Duell
  const BIK_PLATZ=Object.freeze({hieb:-1.75,wucht:1.75,zermuerbung:0});   // Ort (a) je Geraetefamilie
  const bikX=(a)=>BIK.CX+BIK.T*a, bikY=(b)=>BIK.CY+BIK.T*0.5*b;
  const BIK_BILDER=Object.freeze({
    boden:"../sprites/welten/hoellenschlund-iso/boden.png", stein:"../sprites/arena/tdm/stein_oben.png", fackel:"../sprites/arena/fackel.png",
    pub_a:"../sprites/arena/publikum/hoelle/bank_sitz.png", pub_b:"../sprites/arena/publikum/hoelle/bank_sitz.png",
    pfahl:"../sprites/arena/breaking/breaking-pfahl.png", pfeiler:"../sprites/welten/hoelle/schaedelpfeiler.png", kessel:"../sprites/welten/hoelle/feuerkessel.png",
    statue:"../sprites/welten/hoelle/daemonenstatue.png", knochen:"../sprites/welten/hoelle/knochenhaufen.png"});
  const BIK_RING=["bock","eimer","glutbecken","jungfrau","kaefig","ketten","stachelstuhl","streckbank"];
  // Griffpunkt und Spitze je Geraetebild (Anteil der 64er Kachel), Reihenfolge = FOLTER_GERAETE: damit liegt der Griff in der Faust und die Spitze zeigt nach vorn.
  const BIK_GRIFF=[[0.50,0.86,0.50,0.30],[0.17,0.82,0.75,0.25],[0.17,0.85,0.82,0.18],[0.35,0.30,0.75,0.65],[0.80,0.22,0.22,0.75],
    [0.14,0.86,0.82,0.16],[0.22,0.80,0.75,0.22],[0.22,0.18,0.75,0.72],[0.76,0.18,0.18,0.84],[0.17,0.85,0.78,0.20]];
  const bikSt={bilder:Object.create(null),gestartet:false,fertig:0,bake:null,schluessel:"",lauf:new WeakMap(),sichten:new WeakMap(),hand:new WeakMap(),
    letzteT:null,gesehen:new WeakMap(),hp:new WeakMap(),treffer:[],plus:[],bruch:null,wechsel:null,kam:{x:620,z:1.2}};
  function bikBilderStart(){
    breakingBilderLaden();
    if(bikSt.gestartet)return; bikSt.gestartet=true;
    const quellen={...BIK_BILDER}; BIK_RING.forEach(n=>{ quellen["ring-"+n]="../sprites/arena/breaking/ring-"+n+".png"; });
    for(const n of Object.keys(quellen)){
      const im=engineBild(quellen[n]); bikSt.bilder[n]=im;
      const fertig=()=>{ bikSt.fertig++; bikSt.bake=null; try{ if(!running&&breakingIsoAktiv())draw(); }catch(e){} };
      if(im.complete&&im.naturalWidth>0)bikSt.fertig++; else { im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  const bikBild=(n)=>{ const im=bikSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // ---------------- Raum (einmal gebacken, doppelte Aufloesung) ----------------
  // Ein Standbild: Fusspunkt-Mitte unten an (a,b), Skala in Schirmpixeln je Bildpixel.
  function bikStueck(g,n,a,b,s,o){
    const im=bikBild(n); if(!im)return; o=o||{};
    const w=im.naturalWidth*s, h=im.naturalHeight*s, x=bikX(a), y=bikY(b)-(o.hoch||0);
    if(!o.hoch){ g.fillStyle="rgba(0,0,0,.42)"; g.beginPath(); g.ellipse(x,y-2,w*0.46,w*0.13,0,0,6.2832); g.fill(); }
    if(o.nurSchatten)return;
    g.save(); g.translate(x,y); if(o.spiegel)g.scale(-1,1); g.drawImage(im,-w/2,-h,w,h); g.restore();
  }
  function bikBacken(farben,kurz){
    const c=document.createElement("canvas"); c.width=W*2; c.height=H*2;
    const g=c.getContext("2d"); g.setTransform(2,0,0,2,0,0); g.imageSmoothingEnabled=false;
    const T=BIK.T, x0=BIK.CX, y0=bikY(BIK.HINTEN), WH=BIK.WAND*T, L=W/2/T+1;
    const poly=(pts,fill)=>{ g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.fillStyle=fill; g.fill(); };
    g.fillStyle="#0d0706"; g.fillRect(0,0,W,H);
    // Boden: gemaltes Pflaster in der Raute (Weltebene wie 61-00), Flecken, Licht in der Mitte
    const boden=[[x0,y0],[x0+L*T,y0+L*T*0.5],[x0+L*T,H+200],[x0-L*T,H+200],[x0-L*T,y0+L*T*0.5]];
    g.save(); poly(boden,"#3a2b27"); g.clip();
    const im=bikBild("boden");
    if(im){ g.save(); g.transform(T*0.5,T*0.25,-T*0.5,T*0.25,BIK.CX-T,BIK.CY-3.5*T); const s=5/im.naturalWidth; g.scale(s,s); g.fillStyle=g.createPattern(im,"repeat"); g.fillRect(-30/s,-30/s,80/s,80/s); g.restore(); }
    g.fillStyle="rgba(30,10,8,.34)"; g.fillRect(0,0,W,H);
    for(let i=0;i<34;i++){
      const a=(kernHash(i,5,11)-0.5)*9, b=kernHash(i,9,23)*5.4-2.2, r=5+kernHash(i,13,7)*14;
      g.fillStyle="rgba(92,8,6,"+(0.18+kernHash(i,17,3)*0.2).toFixed(2)+")"; g.beginPath(); g.ellipse(bikX(a),bikY(b),r,r*0.45,0,0,6.2832); g.fill();
    }
    const licht=g.createRadialGradient(BIK.CX,BIK.CY-10,40,BIK.CX,BIK.CY-10,620);
    licht.addColorStop(0,"rgba(255,170,90,.17)"); licht.addColorStop(0.5,"rgba(0,0,0,0)"); licht.addColorStop(1,"rgba(0,0,0,.62)");
    g.fillStyle=licht; g.fillRect(0,0,W,H);
    g.restore();
    // Waende hinten (V von der Ecke nach beiden Seiten), Krone, Publikum darueber, Banner in Vereinsfarbe
    for(const s of [-1,1]){
      const ex=x0+s*L*T, ey=y0+L*T*0.5;
      g.save(); poly([[x0,y0],[ex,ey],[ex,ey-WH],[x0,y0-WH]],"#2b1a17"); g.clip();
      const st=bikBild("stein");
      if(st){ g.save(); g.transform(s*T,T*0.5,0,T,x0,y0-WH); const k=2.6/st.naturalWidth; g.scale(k,k); g.fillStyle=g.createPattern(st,"repeat"); g.fillRect(0,-2/k,L/k,6/k); g.restore(); }
      g.fillStyle=s<0?"rgba(20,6,6,.58)":"rgba(14,4,6,.66)"; g.fillRect(0,0,W,H);
      const gr=g.createLinearGradient(0,y0-WH,0,y0+L*T*0.5); gr.addColorStop(0,"rgba(0,0,0,.25)"); gr.addColorStop(1,"rgba(0,0,0,.35)"); g.fillStyle=gr; g.fillRect(0,0,W,H);
      g.restore();
      g.lineCap="butt";
      g.strokeStyle="#6d554a"; g.lineWidth=5; g.beginPath(); g.moveTo(x0,y0-WH); g.lineTo(ex,ey-WH); g.stroke();
      g.strokeStyle="rgba(0,0,0,.55)"; g.lineWidth=4; g.beginPath(); g.moveTo(x0,y0+1); g.lineTo(ex,ey+1); g.stroke();
      // Publikum auf der Galerie
      for(let i=0;i<8;i++){
        const u=1.5+i*0.98, p=publikumBank(bikBild("pub_a"),i*3+(s>0?5:0)); if(!p)continue;
        const x=x0+s*u*T, y=y0+u*T*0.5-WH-2; if(y>H||x<-50||x>W+50)continue;
        g.globalAlpha=0.82; g.drawImage(p,x-34,y-40,68,40); g.globalAlpha=1;
      }
      // Banner
      const seite=s<0?0:1;
      for(const u of [5.3]){          // innen genug: bleibt auch bei naher Kamera im Bild
        g.save(); g.transform(s*T,T*0.5,0,T,x0,y0-WH);
        g.fillStyle="#2a1a10"; g.fillRect(u-0.05,0.1,1.5,0.09);
        g.fillStyle=farben[seite]; g.beginPath(); g.moveTo(u,0.19); g.lineTo(u+1.4,0.19); g.lineTo(u+1.4,0.95); g.lineTo(u+0.7,1.12); g.lineTo(u,0.95); g.closePath(); g.fill();
        g.fillStyle="rgba(0,0,0,.34)"; g.fill();
        g.translate(u+0.7,0.55); g.scale(s,1);
        g.fillStyle="#fff6e0"; g.font="400 0.42px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(kurz[seite],0,0,1.2);
        g.restore();
      }
    }
    // Ecke hinten: Statue, Kessel, Pfeiler
    bikStueck(g,"statue",0,-3.45,1.55);
    bikStueck(g,"kessel",-1.15,-3.0,1.3); bikStueck(g,"kessel",1.15,-3.0,1.3);
    bikStueck(g,"pfeiler",-2.55,-2.35,1.7); bikStueck(g,"pfeiler",2.55,-2.35,1.7);
    // Werkzeugtisch vorn Mitte (zwischen den Baenken) (Platzhalter, die Geraete darauf sind echte Bilder, s. bikTisch)
    const tx=bikX(0), ty=bikY(BIK.TISCH), tw=T*BIK.TB;
    g.fillStyle="rgba(0,0,0,.42)"; g.beginPath(); g.ellipse(tx,ty+24,tw*1.05,14,0,0,6.2832); g.fill();
    g.fillStyle="#2a170c"; for(const dx of [-tw+8,tw-16])g.fillRect(tx+dx,ty+6,9,22);
    g.fillStyle="#4a2b15"; g.fillRect(tx-tw,ty+2,tw*2,9);
    g.fillStyle="#6b4122"; g.fillRect(tx-tw,ty-20,tw*2,22);
    g.fillStyle="rgba(0,0,0,.28)"; for(let x=tx-tw+22;x<tx+tw-4;x+=22)g.fillRect(x,ty-20,2,22);
    // Drei Plaetze: Pfahl (links, Hieb), Stachelstuhl (Mitte, Zermuerbung), Streckbank (rechts, Wucht). Rundherum Glut, Eimer, Bock, Jungfrau, Ketten, Kaefige.
    bikStueck(g,"ring-jungfrau",-4.3,-0.45,1.35);
    bikStueck(g,"ring-glutbecken",-3.05,-0.85,1.35,{nurSchatten:true});
    bikStueck(g,"pfahl",-1.75,-0.65,1.05*BIK.G);
    bikStueck(g,"ring-eimer",-3.05,0.05,1.3);
    bikStueck(g,"ring-streckbank",1.8,-0.65,1.3*BIK.G);
    bikStueck(g,"ring-stachelstuhl",0,-0.9,1.15*BIK.G);
    bikStueck(g,"ring-glutbecken",3.25,-0.85,1.1,{nurSchatten:true});
    bikStueck(g,"ring-bock",4.6,0.2,1.2);
    // Rand abdunkeln
    const v=g.createRadialGradient(W/2,H*0.58,H*0.55,W/2,H*0.58,W*0.62); v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,.55)");
    g.fillStyle=v; g.fillRect(0,0,W,H);
    return c;
  }
  // Bewegt (31.12.): Glutbecken, Kaefige, Ketten. Solange die Folge noch laedt, steht das alte Standbild da.
  const BIK_BEWEGT=Object.freeze([["kaefig",-3.7,-1.2,70,1.2,0],["kaefig",3.0,-1.55,82,1.2,3],["ketten",-5.4,0.2,88,1.25,1],["ketten",5.1,0.0,86,1.25,5],
    ["glutbecken",-3.05,-0.85,0,1.35,0],["glutbecken",3.25,-0.85,0,1.1,4]]);
  function bikBewegt(){
    for(const [n,a,b,hoch,s,vers] of BIK_BEWEGT){
      const takt=Math.floor(jetztMs()/(n==="glutbecken"?110:190))+vers;
      if(!arenaAnimMalen(ctx,n,takt,bikX(a),bikY(b)-hoch,s))bikStueck(ctx,"ring-"+n,a,b,s,{hoch});
    }
  }
  // Fackeln an den Waenden: bewegt, deshalb nicht im Standbild.
  function bikFackeln(){
    const im=bikBild("fackel"), y0=bikY(BIK.HINTEN);
    for(const s of [-1,1])for(const u of [1.15,3.1,4.6]){
      const x=BIK.CX+s*u*BIK.T, y=y0+u*BIK.T*0.5-BIK.WAND*BIK.T*0.45, fl=0.85+0.15*Math.sin(jetztMs()/90+u*7+s);
      const gr=ctx.createRadialGradient(x,y-10,2,x,y-10,64*fl); gr.addColorStop(0,"rgba(255,160,70,.42)"); gr.addColorStop(1,"rgba(255,110,30,0)");
      ctx.fillStyle=gr; ctx.fillRect(x-70,y-80,140,140);
      if(im){ const bild=(Math.floor(jetztMs()/110)+Math.round(u*3))%9; ctx.drawImage(im,bild*32,0,32,64,x-20,y-40,40,80); }
    }
  }
  const bikTischX=(i)=>bikX(0)-BIK.T*BIK.TB+12+i*(BIK.T*BIK.TB*2-24)/(FOLTER_GERAETE.length-1);
  // Werkzeugtisch: die ganze Leiter liegt da, das Geraet des laufenden Anschlags ist hervorgehoben.
  function bikTisch(stufe,haerter){
    const y=bikY(BIK.TISCH)-13;
    for(let i=0;i<FOLTER_GERAETE.length;i++){
      const x=bikTischX(i), aktiv=i===stufe;
      if(aktiv){ ctx.fillStyle="rgba(255,214,120,.28)"; ctx.beginPath(); ctx.ellipse(x,y+2,13,12,0,0,6.2832); ctx.fill(); ctx.strokeStyle=FOLTER_FAMILIE_FARBE[FOLTER_GERAETE[i].familie]; ctx.lineWidth=2; ctx.stroke(); }
      ctx.globalAlpha=aktiv?0.3:1;                                        // das benutzte Geraet ist in der Hand, auf dem Tisch bleibt sein Schatten
      folterGeraetBildZeichnen(ctx,i,haerter,x,y,20);
      ctx.globalAlpha=1;
    }
  }

  // ---------------- Lage: wer steht wo ----------------
  function bikLage(){
    if(!gauntletReihen)return null;
    if(ttBauteAktiv){
      // ANSATZ: die letzte knappe Sekunde vor der naechsten Phase. Wer, womit, gegen wen -- aber noch kein Ergebnis.
      const n=!done&&buehneAkt<=BIK.ANSATZ&&!(buehneBlockPauseBis>buehneT+BIK.ANSATZ)?ttQueueRec[buehneZeiger]:null;
      if(n){
        const opfer=buehneQueue[buehneZeiger];
        const folterer=TEILNEHMER.find(x=>x.side===n.peinigerSide&&x.n===n.peinigerN)||null;
        const paar=[(gauntletReihen[0]||[])[n.snap.akt[0]]||null,(gauntletReihen[1]||[])[n.snap.akt[1]]||null];
        return {r:n,paar,opfer,folterer,ansatz:Math.max(0,Math.min(1,1-buehneAkt/BIK.ANSATZ))};
      }
      const r=ttGezeigt;
      if(r){
        const opfer=TEILNEHMER.find(x=>x.aktuell>=0&&x.runden[x.aktuell]===r)||null;
        const folterer=TEILNEHMER.find(x=>x.side===r.peinigerSide&&x.n===r.peinigerN)||null;
        const paar=ttAktive();
        if(opfer)paar[opfer.side]=opfer;
        if(folterer)paar[folterer.side]=folterer;
        return {r,paar,opfer,folterer};
      }
      return {r:null,paar:ttAktive(),opfer:null,folterer:null};
    }
    const p=cypherPaar();
    const paar=[(gauntletReihen[0]||[])[0]||null,(gauntletReihen[1]||[])[0]||null];
    if(!p)return {r:null,paar,opfer:null,folterer:null};
    const opfer=p.ertraeger, folterer=p.peiniger;
    const r=opfer.aktuell>=0?opfer.runden[opfer.aktuell]:null;
    if(r){ paar[opfer.side]=opfer; if(folterer)paar[folterer.side]=folterer; }
    return {r,paar,opfer:r?opfer:null,folterer:r?folterer:null};
  }
  const bikGeraetVon=(r)=>r&&r.stufe!=null?FOLTER_GERAETE[r.stufe]:null;
  const bikFamilie=(r)=>(r&&r.familie)||(bikGeraetVon(r)||{}).familie||"zermuerbung";
  const bikPlatz=(r)=>r?BIK_PLATZ[bikFamilie(r)]:0;
  const bikHpVon=(u)=>ttBauteAktiv?ttHpJetzt(u):gauntletHpJetzt(u);
  // Seit dem letzten Bild neu enthuellte Anschlaege einsammeln (nur Lesen): jeder gerechnete Anschlag bekommt Zahl und Wirkung,
  // auch wenn zwischen zwei Bildern mehrere fallen. Nach Sprung oder Neustart wird nichts nachgespielt.
  function bikEreignisse(L){
    const sprung=bikSt.letzteT==null||buehneT<bikSt.letzteT||buehneT-bikSt.letzteT>1;
    if(sprung){ bikSt.treffer.length=0; bikSt.plus.length=0; bikSt.bruch=null; bikSt.wechsel=null; bikSt.letzter=null; }
    bikSt.letzteT=buehneT;
    for(const u of TEILNEHMER){
      const bis=u.aktuell, alt=sprung?bis:(bikSt.gesehen.has(u)?bikSt.gesehen.get(u):-1);
      // Alle seit dem letzten Bild enthuellten Anschlaege dieses Opfers sind EINE Aktion: Schaden summiert, "haelt stand" nach Mehrheit.
      let dmg=0, n=0, halt=0, erste=null, r=null, wechsel=null;
      for(let i=alt+1;i<=bis;i++){
        const q=u.runden[i]; if(!q)continue;
        if(!erste)erste=q; r=q; n++; if(q.wechsel&&q.wechsel.length)wechsel=q.wechsel;
        dmg+=q.schaden!=null?q.schaden:Math.max(0,Math.round((q.hpVor||0)-(q.hpNach||0)));
        if(q.ereignis===BB().erfolgWort)halt++;
      }
      if(r){
        const tut=TEILNEHMER.find(x=>x.n===(r.tt?r.peinigerN:r.gegnerN)&&x.side!==u.side)||null;
        const e={r,u,tut,t0:buehneT,dmg,n,hpVor:erste.hpVor,haelt:halt*2>=n};
        bikSt.treffer.push(e); bikSt.letzter=e;
        if(r.hpNach<=0)bikSt.bruch={u,tut,r,t0:buehneT,a:bikPlatz(r)+(u.side?BIK.PAAR:-BIK.PAAR)};
        if(wechsel)bikSt.wechsel={t0:buehneT,liste:wechsel};
      }
      bikSt.gesehen.set(u,bis);
      // Erholung (gerechnet): ein wartender Kaempfer gewinnt Lebenspunkte zurueck
      const hp=bikHpVon(u), vor=bikSt.hp.get(u);
      if(!sprung&&vor!=null&&vor>0&&hp>vor&&(!L||u!==L.paar[u.side]))bikSt.plus.push({u,n:Math.round(hp-vor),t0:buehneT});
      bikSt.hp.set(u,hp);
    }
    bikSt.treffer=bikSt.treffer.filter(e=>buehneT-e.t0<4);
    bikSt.plus=bikSt.plus.filter(e=>buehneT-e.t0<1.4);
    if(bikSt.bruch&&buehneT-bikSt.bruch.t0>BIK.LIEGT)bikSt.bruch=null;
  }
  const bikGehoert=new WeakSet();   // nur Ton: je Anschlag genau ein Klang
  // Der gerade laufende Schlag: Fortschritt 0..1, Treffer bei 0,5. Erst, wenn beide am Platz stehen.
  function bikSchlag(L){
    if(L.ansatz!=null)return {e:{u:L.opfer,haelt:true},q:0.35*L.ansatz,ausholen:L.ansatz};
    const e=L.r?bikSt.treffer.filter(x=>x.r===L.r).pop():null; if(!e)return null;
    let ab=e.t0; for(const u of [e.u,e.tut]){ const w=u&&bikSt.lauf.get(u); if(w)ab=Math.max(ab,w.t0+BIK.LAUF); }
    const s=buehneT-ab;                                              // s: Sekunden seit der Enthuellung
    return {e,s,q:s<BIK.WUCHT?0.35+0.2*Math.max(0,s)/BIK.WUCHT:0.55+(s-BIK.WUCHT)/1.1};
  }
  // Weg eines Kaempfers zum Ziel (Schirm-Ort a,b): sanft in BIK.LAUF Sekunden; bei Neustart (Zeit laeuft zurueck) springt er.
  function bikOrt(u,za,zb){
    let s=bikSt.lauf.get(u);
    if(!s||buehneT<s.t||buehneT-s.t>1){ s={va:za,vb:zb,za,zb,t0:buehneT-BIK.LAUF,t:buehneT}; bikSt.lauf.set(u,s); }
    const stand=()=>{ const q=Math.max(0,Math.min(1,(buehneT-s.t0)/BIK.LAUF)), w=q*q*(3-2*q); return {a:s.va+(s.za-s.va)*w,b:s.vb+(s.zb-s.vb)*w,unterwegs:q<1}; };
    if(s.za!==za||s.zb!==zb){ const h=stand(); s.va=h.a; s.vb=h.b; s.za=za; s.zb=zb; s.t0=buehneT; }
    s.t=buehneT;
    const o=stand(); o.richtung=o.unterwegs?Math.sign(s.za-s.va):0; return o;
  }
  // Sicht-Objekt: eigene Pose und Blickrichtung, ohne ein Feld am Teilnehmer anzufassen.
  function bikSicht(u,blick,geht,liegt,pose,prog){
    let s=bikSt.sichten.get(u); if(!s){ s=Object.create(u); bikSt.sichten.set(u,s); }
    const sp=geht?12:2.9;
    s.vx=blick===1?-sp:blick===3?sp:0; s.vy=blick===2?sp:0; s.down=!!liegt; s.vizArt=pose||null; s.vizArtProg=prog||0; s.lunge=0; s.vizAniPhase=geht?jetztMs()/120:null;
    return s;
  }
  function bikFigur(sicht,x,y,s,clip){
    ctx.save();
    if(clip){ ctx.beginPath(); ctx.arc(clip[0],clip[1],clip[2],0,6.2832); ctx.clip(); }
    ctx.translate(x,y); ctx.scale(s,s);
    fechtDegenAus=true;
    try{ zeichneSprite(ctx,sicht,0,-19,true); }finally{ fechtDegenAus=false; ctx.restore(); }
  }
  // Gebrochen oder aufgegeben: die Figur kippt flach auf den Boden (k 0..1), Heim nach links, Gast nach rechts. Bei jeder Figur gleich,
  // auch ohne eigene Sturz-Bilder.
  function bikLiegend(u,x,y,s,k){
    const seite=u.side?1:-1;
    ctx.save(); ctx.globalAlpha=1-0.2*k;
    ctx.translate(x,y-k*9*s); ctx.rotate(seite*k*Math.PI/2); ctx.translate(-x,-y);
    bikFigur(bikSicht(u,u.side?1:3,false,false),x,y,s);
    ctx.restore();
  }
  function bikSchatten(x,y,s){ ctx.fillStyle="rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(x,y,s*17,s*6,0,0,6.2832); ctx.fill(); }
  // Hand dieser Figur in Figur-Einheiten ueber dem Fusspunkt (Messung aus 46-10), je Figur und Blick einmal.
  function bikHand(u,dir){
    let h=bikSt.hand.get(u); if(h&&h[dir>0?1:0])return h[dir>0?1:0];
    const bereit=!!pixelFigurBereit(u.n), m=bereit?fiHandMessen(bikSicht(u,dir>0?3:1,false,false),dir):null;
    if(!m)return {dx:dir*9,dy:-20};
    if(!h){ h=[null,null]; bikSt.hand.set(u,h); }
    h[dir>0?1:0]=m; return m;
  }
  // Geraet in der Faust: Griffpunkt auf die Hand, Spitze nach vorn oben (schwung dreht um den Griff, rad).
  function bikGeraet(stufe,haerter,hx,hy,dir,gr,schwung,ziel){
    const [gx,gy,sx,sy]=BIK_GRIFF[stufe]||BIK_GRIFF[0];
    const dreh=(ziel==null?-0.42:ziel)+(schwung||0)-Math.atan2(sy-gy,sx-gx);        // ziel: Winkel zur Koerpermitte des Opfers am Geraet
    ctx.save(); ctx.translate(hx,hy); ctx.scale(dir,1); ctx.rotate(dreh);
    ctx.shadowColor=FOLTER_FAMILIE_FARBE[FOLTER_GERAETE[stufe].familie]; ctx.shadowBlur=9;   // hebt das dunkle Geraet vom dunklen Boden ab
    if(!folterGeraetBildZeichnen(ctx,stufe,haerter,(0.5-gx)*gr,(0.5-gy)*gr,gr)){ ctx.scale(gr/34,gr/34); ctx.rotate(Math.atan2(sy-gy,sx-gx)); try{ FOLTER_GERAETE[stufe].zeichne(ctx); }catch(e){} }
    ctx.restore();
  }

  // ---------------- Figuren: Bank, Paar ----------------
  function bikKurzName(n,max){ const s=String(n||"").split(" ")[0]; return s.length>max?s.slice(0,max-1)+"…":s; }
  function bikBank(L,farben){
    const liste=[];
    for(const s of [0,1]){
      let i=0;
      for(const u of gauntletReihen[s]||[]){
        if(u===L.paar[s])continue;
        const n=Math.max(1,(gauntletReihen[s]||[]).length-1), ab=Math.min(0.9,4.0/n);
        if(bikSt.bruch&&bikSt.bruch.u===u){ i++; continue; }           // liegt noch am Platz (bikPaar)
        liste.push({u,s,za:(s?1:-1)*(1.85+i*ab),zb:2.4+(i%2)*0.75}); i++;
      }
    }
    liste.sort((p,q)=>p.zb-q.zb);
    const schilder=[];
    for(const {u,s,za,zb} of liste){
      const o=bikOrt(u,za,zb), x=bikX(o.a), y=bikY(o.b), raus=gauntletRausJetzt(u), fig=BIK.T*0.0163;
      bikSchatten(x,y,fig);
      if(raus&&!o.unterwegs)bikLiegend(u,x,y,fig,1);
      else bikFigur(bikSicht(u,o.unterwegs?(o.richtung<0?1:3):(s?1:3),o.unterwegs,false),x,y,fig);
      schilder.push({u,s,x,y,raus});
    }
    for(const {u,s,x,y,raus} of schilder){                 // erst alle Figuren, dann alle Schilder: kein Name verschwindet hinter einer Figur
      if(raus)ttText(gauntletAusscheidenWort(u),x,y+13,11,"#e66","center");
      else ttHpBalken(x-24,y+5,48,5,u,s===1);
      ttText(bikKurzName(u.n,11),x,y+(raus?25:22),11,farben[s],"center");
    }
  }
  // Das Geraet des Platzes wird benutzt: Hieb = am Pfahl angekettet, Zermuerbung = sitzt im Stachelstuhl, Wucht = liegt auf der Streckbank.
  // a = Platz, b = Fusspunkt des Opfers, ab = Abstand des Austeilenden zur Seite (er steht auf seiner Vereinsseite, direkt daneben), wb = sein Fusspunkt.
  const BIK_AM={hieb:{a:-1.75,b:-0.45,ab:0.9,wb:-0.25},zermuerbung:{a:0,b:-0.82,ab:0.8,wb:-0.62},wucht:{a:1.8,b:-0.65,ab:0.98,wb:-0.5}};
  // Opfer ins bzw. an das Geraet zeichnen; setzt t.mx/t.my (Koerpermitte: dort treffen Geraet, Wirkung und Zahlen).
  function bikOpferAmGeraet(t,fam,fig,blick,pose,prog){
    const sicht=bikSicht(t.u,blick,false,false,pose,prog), h=bikHand(t.u,t.dir), hoch=(h.hoch||46)*fig, G=BIK.G;
    if(fam==="wucht"){                                             // liegt auf der Tischplatte, zwei Lederriemen
      const seite=t.u.side?1:-1, top=bikY(BIK_AM.wucht.b)-66*G, x0=t.x-seite*hoch/2;
      ctx.fillStyle="rgba(10,6,5,.55)"; ctx.beginPath(); ctx.ellipse(t.x,top+4,hoch*0.62,24*G,0,0,6.2832); ctx.fill();   // dunkle Unterlage: die Figur hebt sich von Tisch und Kulisse ab
      ctx.save(); ctx.shadowColor="rgba(255,230,190,.95)"; ctx.shadowBlur=14; ctx.translate(x0,top); ctx.rotate(seite*Math.PI/2); ctx.translate(-x0,-top); bikFigur(sicht,x0,top,fig*1.12); ctx.restore();
      ctx.strokeStyle="#5a3418"; ctx.lineWidth=5; ctx.lineCap="round";
      for(const f of [-0.22,0.2]){ const x=t.x+seite*f*hoch; ctx.beginPath(); ctx.moveTo(x-3,top-17*G); ctx.lineTo(x+3,top+17*G); ctx.stroke(); }
      t.mx=t.x; t.my=top;
    } else if(fam==="zermuerbung"){                                // sitzt: nur der Oberkoerper ueber der Sitzflaeche, die Armlehnen liegen davor
      const im=bikBild("ring-stachelstuhl"), k=1.15*G, fuss=bikY(-0.9), sitz=fuss-45*G;
      ctx.save(); ctx.beginPath(); ctx.rect(t.x-120,sitz-240,240,244); ctx.clip(); bikFigur(sicht,t.x,sitz+hoch*0.4,fig); ctx.restore();
      if(im){ const w=im.naturalWidth*k, ht=im.naturalHeight*k; ctx.drawImage(im,0,47,im.naturalWidth,18,bikX(0)-w/2,fuss-ht+47*k,w,18*k); }
      t.mx=t.x; t.my=sitz-hoch*0.22;
    } else {                                                       // steht mit dem Ruecken am Pfahl, an den Querbalken gekettet
      bikSchatten(t.x,t.y,fig); bikFigur(sicht,t.x,t.y,fig);
      const x0=bikX(BIK_AM.hieb.a), y0=bikY(-0.65);
      ctx.strokeStyle="#9aa0ad"; ctx.lineWidth=3; ctx.setLineDash([5,3]);
      for(const [kx,ky,d] of [[x0-27*G,y0-94*G,-1],[x0+27*G,y0-106*G,1]]){ ctx.beginPath(); ctx.moveTo(kx,ky); ctx.lineTo(t.x+d*15*G,t.y-hoch*0.42); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.strokeStyle="#c9a873"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.ellipse(t.x,t.y-hoch*0.34,15*G,4*G,0,0,Math.PI); ctx.stroke();
      t.mx=t.x; t.my=t.y-hoch*0.52;
    }
  }
  // Die zwei Aktiven an ihrem Platz: Heim links, Gast rechts, direkt nebeneinander. Wer austeilt, holt das Geraet vom Tisch und schlaegt zu.
  function bikPaar(L,farben){
    const fig=BIK.T*0.022*BIK.G, r=L.r, stufe=r?r.stufe:null, haerter=!!(r&&(r.runde||0)>=1), platz=bikPlatz(r), bruch=bikSt.bruch;
    const teile=[], am=r&&L.folterer?BIK_AM[bikFamilie(r)]:null;
    for(const s of [0,1]){
      const u=L.paar[s]; if(!u)continue;
      if(bruch&&bruch.u===u&&buehneT>bruch.t0+0.4)continue;          // der Gebrochene wird unten gesondert gezeigt
      const opfer=am&&u!==L.folterer;
      const o=!am?bikOrt(u,platz+(s?BIK.PAAR:-BIK.PAAR),-0.25):opfer?bikOrt(u,am.a,am.b):bikOrt(u,am.a+(s?1:-1)*Math.max(am.ab*BIK.G,(Math.abs(bikHand(u,s?-1:1).dx)*fig+38)/BIK.T),am.wb);   // breite Figuren ruecken ab, bis die Faust vor dem Opfer steht
      teile.push({u,s,o,dir:s?-1:1,liegt:gauntletRausJetzt(u)&&!o.unterwegs&&!(bruch&&bruch.u===u),schlaegt:u===L.folterer});
    }
    const sch=bikSchlag(L), q=sch?sch.q:2, fam=r?bikFamilie(r):null;
    const stoss=sch&&sch.ausholen!=null?-1.1*Math.min(1,sch.ausholen*1.4)          // weit ausholen und halten
      :q<0||q>1.2?0:(q<0.55?-1.1+2.1*Math.max(0,(q-0.35)/0.2):q<0.9?1:1-(q-0.9)/0.3);
    // Platz hervorheben: Ringe in Vereinsfarbe unter dem Paar
    const mx=bikX(platz), my=bikY(-0.2), rw=BIK.T*1.4*BIK.G;
    ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(mx,my,rw,rw*0.42,0,0,6.2832); ctx.fill();
    ctx.lineWidth=3; ctx.globalAlpha=0.8;
    ctx.strokeStyle=farben[0]; ctx.beginPath(); ctx.ellipse(mx,my,rw,rw*0.42,0,Math.PI/2,Math.PI*1.5); ctx.stroke();
    ctx.strokeStyle=farben[1]; ctx.beginPath(); ctx.ellipse(mx,my,rw,rw*0.42,0,-Math.PI/2,Math.PI/2); ctx.stroke();
    ctx.globalAlpha=1;
    // Gebrochen / aufgegeben: faellt am Platz um und bleibt kurz liegen
    if(bruch&&buehneT>bruch.t0+0.4){
      const x=bikX(bruch.a), y=bikY(0.35), k=Math.min(1,(buehneT-bruch.t0-0.4)/0.35);
      bikSchatten(x,y,fig);
      bikLiegend(bruch.u,x,y,fig,k*k);
    }
    teile.sort((p,s2)=>(p.schlaegt?1:0)-(s2.schlaegt?1:0));
    for(const t of teile){
      t.x=bikX(t.o.a); t.y=bikY(t.o.b);
      const vmS=buehneVmAktiv(), vmLage=vmS&&!vmS.raus&&vmS.n===t.u.n?vmPoseAlter(buehneT-vmS.t0):null;
      const amGeraet=t.amGeraet=!!am&&!t.schlaegt&&!t.liegt&&!t.o.unterwegs&&!vmLage;
      const getroffen=sch&&sch.ausholen==null&&sch.e.u===t.u&&q>=0.5&&q<1.3;
      if(t.schlaegt&&!t.liegt)t.x+=t.dir*Math.max(-9,stoss*16);
      const rest=bikHpVon(t.u)/(t.u.hpMax||1);
      if(!t.schlaegt&&!t.liegt&&!t.o.unterwegs&&rest<0.3&&rest>0)t.x+=Math.sin(jetztMs()/45+t.s)*1.6;
      if(getroffen){ const ab=Math.max(0,1-(q-0.5)/0.8); t.x+=Math.sin(buehneT*75)*3*ab-t.dir*(amGeraet?2:fam==="wucht"?9:sch.e.haelt?2:6)*ab; }
      if(!amGeraet)bikSchatten(t.x,t.y,fig);
      const blick=t.o.unterwegs?(t.o.richtung<0?1:3):(t.s?1:3), zuckt=getroffen&&!sch.e.haelt;
      const h=bikHand(t.u,t.dir); t.hoch=(h.hoch||46)*fig; t.hx=t.x+h.dx*fig; t.hy=t.y+h.dy*fig;
      t.mx=t.x; t.my=t.y-t.hoch*0.52;
      if(vmLage){ ctx.save(); ctx.translate(t.x,t.y); ctx.rotate(vmLage.winkel*-t.dir); ctx.scale(1,vmLage.hoehe); ctx.translate(-t.x,-t.y); bikFigur(bikSicht(t.u,blick,false,false,"treffer",0.5),t.x,t.y,fig); ctx.restore(); }
      else if(t.liegt)bikLiegend(t.u,t.x,t.y,fig,1);
      else if(amGeraet)bikOpferAmGeraet(t,bikFamilie(r),fig,blick,zuckt?"treffer":null,zuckt?Math.min(0.99,(q-0.5)/0.8):0);
      else bikFigur(bikSicht(t.u,blick,t.o.unterwegs,false,zuckt?"treffer":null,zuckt?Math.min(0.99,(q-0.5)/0.8):0),t.x,t.y,fig);
    }
    const t=teile.find(p=>p.schlaegt&&!p.liegt), v=teile.find(p=>!p.schlaegt);
    if(t&&stufe!=null){
      const gr=42*BIK.G*Math.max(0.72,Math.min(1.12,t.hoch/fig/48)), quetscht=fam==="zermuerbung";
      const flug=Math.max(0,Math.min(1,(buehneT-(bikSt.lauf.get(t.u)||{t0:-9}).t0)/BIK.LAUF));
      if(flug<1&&(L.ansatz!=null||r.anschlagNr==null||r.anschlagNr===1)){             // Phasenbeginn: das Geraet fliegt vom Tisch in die Hand
        const x0=bikTischX(stufe), y0=bikY(BIK.TISCH)-13, x=x0+(t.hx-x0)*flug, y=y0+(t.hy-y0)*flug-Math.sin(Math.PI*flug)*60;
        ctx.save(); ctx.translate(x,y); ctx.rotate(flug*6.2832*t.dir); ctx.shadowColor=FOLTER_FAMILIE_FARBE[fam]; ctx.shadowBlur=12;
        folterGeraetBildZeichnen(ctx,stufe,haerter,0,0,gr); ctx.restore();
      } else {
        const vor=Math.max(0,stoss), hx=t.hx+t.dir*vor*(quetscht?16:8), hy=t.hy+(quetscht?0:vor*5);
        const ziel=v&&v.amGeraet?Math.max(-0.95,Math.min(0.1,Math.atan2(v.my-t.hy,Math.abs(v.mx-t.hx)))):null;
        bikGeraet(stufe,haerter,hx,hy,t.dir,gr*(sch&&sch.ausholen!=null?1+0.25*sch.ausholen:1.1),quetscht?stoss*0.35:stoss*1.15,ziel);
        bikFigur(bikSicht(t.u,t.s?1:3,t.o.unterwegs,false),t.x,t.y,fig,[t.hx,t.hy,fig*3.2]);   // die Faust liegt ueber dem Griff
        if(v&&FOLTER_GERAETE[stufe].name==="STRICK")bikSeil(v,t,q);
      }
    }
    if(sch&&sch.ausholen==null&&v&&q>=0.5&&q<1.5){
      if(q<0.8&&stufe!=null&&!bikGehoert.has(sch.e)){ bikGehoert.add(sch.e); klangFolter(FOLTER_GERAETE[stufe].name,sch.e.u.n); }
      ctx.save(); ctx.translate(v.mx,v.my); ctx.scale(1.3,1.3); ctx.translate(-v.mx,-v.my); bikWirkung(v,t,fam,stufe,q); ctx.restore();   // grosser Aufprall
    }
    return teile;
  }
  // Strick: zwei Schlingen um den Rumpf und das Seilende in der Faust; beim Zug werden sie enger.
  function bikSeil(v,t,q){
    const y=v.my+v.hoch*0.04, eng=q>=0.45&&q<1?3:0;
    ctx.save(); ctx.strokeStyle="#c9a873"; ctx.lineWidth=3; ctx.lineCap="round";
    for(const dy of [-6,5]){ ctx.beginPath(); ctx.ellipse(v.mx,y+dy,17-eng,5,0,0.15,Math.PI-0.15); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(t.hx,t.hy); ctx.quadraticCurveTo((t.hx+v.mx)/2,Math.max(t.hy,y)+14,v.mx-t.dir*14,y); ctx.stroke();
    ctx.restore();
  }
  // Wirkung am Ziel, je Familie eigen (Comic, kein Blutbad). Aufprall-Stern an der Stelle, an der das Geraet trifft.
  function bikWirkung(v,t,fam,stufe,q){
    const p=Math.min(1,(q-0.45)/1.05), farbe=FOLTER_FAMILIE_FARBE[fam], cx=v.mx+(t?-t.dir*24:0), cy=v.my;       // Kontaktpunkt an der Flanke, das Opfer bleibt erkennbar
    ctx.save(); ctx.globalAlpha=Math.max(0,1-p); ctx.lineCap="round";
    if(fam==="wucht"){
      ctx.strokeStyle="#ffd9a0"; ctx.lineWidth=4*(1-p)+1; ctx.beginPath(); ctx.ellipse(cx,v.my+18,14+p*48,6+p*19,0,0,6.2832); ctx.stroke();
      ctx.fillStyle="rgba(196,170,140,.8)"; for(let i=0;i<7;i++){ const w=i*0.9; ctx.beginPath(); ctx.arc(cx+Math.cos(w)*(10+p*34),v.my+18+Math.sin(w)*(5+p*12)-p*8,5*(1-p)+1.5,0,6.2832); ctx.fill(); }
    } else if(fam==="hieb"){
      ctx.strokeStyle="#fff3d6"; ctx.lineWidth=3.5*(1-p)+1;
      for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(cx-13,cy-14+i*8); ctx.quadraticCurveTo(cx+3,cy-4+i*8,cx+13,cy+10+i*8); ctx.stroke(); }
    } else {
      ctx.strokeStyle=farbe; ctx.lineWidth=2.5;
      for(let i=0;i<2;i++){ const rr=18-((p*1.6+i*0.5)%1)*12; ctx.beginPath(); ctx.ellipse(cx,cy,rr,rr*0.8,0,0,6.2832); ctx.stroke(); }
    }
    if(FOLTER_GERAETE[stufe]&&FOLTER_GERAETE[stufe].name==="BRANDEISEN"){
      ctx.fillStyle="#ffb347"; for(let i=0;i<10;i++){ const w=i*0.63; ctx.fillRect(cx+Math.cos(w)*(6+p*30),cy+Math.sin(w)*(5+p*22)-p*18,3,3); }
    }
    if(p<0.45){ bikStern(cx,cy,(1-p)*12,"#ffe27a"); bikStern(cx,cy,(1-p)*6,"#fff"); }
    ctx.restore();
  }
  function bikStern(x,y,r,farbe){
    ctx.fillStyle=farbe; ctx.beginPath();
    for(let i=0;i<14;i++){ const w=i*Math.PI/7, rr=i%2?r*0.45:r; ctx.lineTo(x+Math.cos(w)*rr,y+Math.sin(w)*rr); }
    ctx.closePath(); ctx.fill();
  }
  // Zahlen: Schaden je Anschlag (weiss = haelt stand, rot = bricht ein), Erholung in Gruen, "provoziert!" zum Phasenbeginn.
  function bikZahlen(L,teile){
    const e=L.ansatz==null?bikSt.letzter:null;
    if(e){
      const t=teile.find(p=>p.u===e.u), w=bikSt.lauf.get(e.u), alter=buehneT-Math.max(e.t0,w?w.t0+BIK.LAUF:e.t0)-BIK.WUCHT;
      if(t&&alter>=0&&alter<1.4){
        const x=t.mx+(t.s?1:-1)*(t.amGeraet?84:70), y=t.my+20-Math.min(1,alter*2)*26, k=1+Math.max(0,0.18-alter)*2.5;
        ctx.globalAlpha=Math.max(0,Math.min(1,(1.4-alter)*3));
        ttText("−"+e.dmg,x,y,Math.round(40*k),e.haelt?"#f4e6c4":"#ff6058","center");
        ctx.globalAlpha=1;
      }
    }
    for(const e of bikSt.plus){
      if(bikSt.kam.z>1.35)continue;                                 // Nahaufnahme: Erholung auf der Bank stoert dort nur
      const w=bikSt.lauf.get(e.u); if(!w)continue;
      const alter=buehneT-e.t0, x=bikX(w.za), y=bikY(w.zb)-58-alter*24;
      ctx.globalAlpha=Math.max(0,Math.min(1,(1.4-alter)*2)); ttText("+"+e.n+" erholt",x,y,13,"#7ee8a4","center"); ctx.globalAlpha=1;
    }
  }
  // Namen, HP und "wer ist dran" ueber dem Paar: links steht Heim, rechts Gast, die Schilder ueberdecken sich nie.
  const bikZustand=(f)=>f<=0?null:f<0.3?["AM ENDE","#ff6058"]:f<0.6?["ANGESCHLAGEN","#f0c35a"]:["FRISCH","#7ee8a4"];
  function bikSchilder(L,teile,farben){
    for(const t of teile){
      const bw=150, bh=14, mitte=bikX(bikPlatz(L.r)), x=t.s?mitte+24:mitte-bw-24, y=BIK.CY+24;   // feste Plaetze je Seite unter den Fuessen (oben steht die Ansage), sie wandern nicht mit den Figuren
      ttText(String(t.u.n).length>18?bikKurzName(t.u.n,18):t.u.n,t.s?x:x+bw,y-5,19,farben[t.s],t.s?"left":"right",true);
      ttHpBalken(x,y,bw,bh,t.u,t.s===1);
      const m=t.u.hpMax||1, hp=Math.max(0,Math.round(bikHpVon(t.u))), e=L.ansatz==null?bikSt.letzter:null;
      if(e&&e.u===t.u){                                          // das eben verlorene Stueck bleibt hell stehen und laeuft dann ab
        const alter=buehneT-e.t0, weg=Math.max(0,e.hpVor-hp)*(1-Math.max(0,Math.min(1,(alter-0.6)/0.6)));
        const von=bw*Math.min(1,hp/m), breit=bw*Math.min(1,weg/m);
        ctx.fillStyle="#fff3d6"; ctx.fillRect(t.s?x+bw-von-breit:x+von,y,breit,bh);
      }
      const z=bikZustand(hp/m);
      ttText(gauntletRausJetzt(t.u)?gauntletAusscheidenWort(t.u):hp+" HP",t.s?x+bw:x,y+28,13,"#f2e9d8",t.s?"right":"left");
      if(z&&!gauntletRausJetzt(t.u))ttText(z[0],t.s?x:x+bw,y+28,13,z[1],t.s?"left":"right");
    }
  }
  // DIE ANSAGE (29.12.): eine Karte sagt, wer gerade wen quaelt und womit, danach wie es ausging. Das ist das Erste, was ein Neuling liest.
  function bikAnsage(L,farben){
    if(!L.r||!ttBauteAktiv||ttTafelSteht()||done)return;
    const r=L.r, g=bikGeraetVon(r), tut=L.folterer, opfer=L.opfer; if(!tut||!opfer||!g)return;
    const e=L.ansatz==null?bikSt.letzter:null;
    if(L.ansatz==null&&(!e||e.r!==r))return;
    const bw=520, x=W/2-bw/2, y=48, wechsel=r.wechsel&&r.wechsel.length?r.wechsel:null;
    const broken=!!e&&r.hpNach<=0;
    ttFlaeche(x,y,bw,wechsel?70:54,broken?"#ff6058":farben[L.ansatz!=null?tut.side:opfer.side]);
    // Zeile 1: Namen in Vereinsfarbe, dazwischen das Wort
    const zeile=L.ansatz!=null?[[bikKurzName(tut.n,16),farben[tut.side]],[" quält ","#f4e6c4"],[bikKurzName(opfer.n,16),farben[opfer.side]]]
      :broken?[[bikKurzName(opfer.n,16),farben[opfer.side]],[" "+(gauntletAusscheidenWort(opfer)==="GEBROCHEN"?"ist gebrochen":"gibt auf")+"!","#ff6058"]]
      :[[bikKurzName(opfer.n,16),farben[opfer.side]],[" "+(e.haelt?BB().erfolgWort:BB().failWort),e.haelt?"#f4e6c4":"#ff8a7c"]];
    ctx.font="400 25px 'RaniraSeason',Georgia,serif";
    let zx=W/2-zeile.reduce((a,z)=>a+ctx.measureText(z[0]).width,0)/2;
    for(const [txt,farbe] of zeile){ ctx.font="400 25px 'RaniraSeason',Georgia,serif"; const b=ctx.measureText(txt).width; ttText(txt,zx,y+26,25,farbe,"left",true); zx+=b; }
    const unten=L.ansatz!=null?g.name+" · "+TT.waffen[r.waffe].name:e.dmg+" HP verloren · "+g.name;
    ttText(unten,W/2,y+46,15,FOLTER_FAMILIE_FARBE[g.familie],"center");
    if(wechsel)ttText("Wechsel: "+wechsel.map(w=>bikKurzName(w.rein,14)+" für "+bikKurzName(w.raus,14)).join(" · "),W/2,y+63,13,"#f0c35a","center");
  }
  // Grosse Einblendungen: Bruch bzw. Aufgabe hat Vorrang, der Wechsel folgt danach. Nie beides zugleich, nie ueber der Zwischentafel.
  // Schilder an der Figur: "VERLETZT" mit Diagnose ueber dem Kopf; der Ruf unter Freunden und Rivalen steht unter den Fuessen (oben haengen Name und Trefferbalken).
  function bikSozSchild(teile){
    const vm=buehneVmAktiv(), ruf=vm?null:buehneRufAktiv();
    if(!vm&&!ruf)return;
    const wer=vm?vm.n:ruf.a, t=teile.find(p=>p.u.n===wer); if(!t)return;
    const x=t.x, y=t.y-Math.max(96,(t.hoch||90)+34);
    if(vm){
      const text=vm.name+(vm.raus?" · ausgeschieden":""), bw=Math.max(150,text.length*8+26);
      ttFlaeche(x-bw/2,y-22,bw,40,"#ff6058");
      ttText("VERLETZT",x,y-7,15,"#ff6058","center",true); ttText(text,x,y+11,13,"#ffe3de","center");
    } else {
      const bw=Math.max(130,ruf.text.length*7+22), farbe=ruf.w>0?SOZ.farbe.freund:SOZ.farbe.rivale;
      ttFlaeche(x-bw/2,y-6,bw,24,farbe);
      ttText(ruf.text,x,y+10,13,farbe,"center",true);
    }
  }
  function bikBanner(farben,kurz){
    if(ttTafelSteht())return;
    const oben=44, b=bikSt.bruch, w=bikSt.wechsel;
    const vm=buehneVmAktiv();
    if(vm){ ttText("VERLETZT",W/2,oben+30,34,"#ff6058","center",true); ttText(vm.n+" · "+vm.name+(vm.raus?" · scheidet aus":""),W/2,oben+48,14,"#f4e6c4","center"); return; }
    if(!ttBauteAktiv&&b&&buehneT-b.t0>0.25){
      const seit=buehneT-b.t0, k=1+Math.max(0,0.45-(seit-0.25))*0.9;
      ctx.globalAlpha=Math.min(1,(BIK.LIEGT-seit)*3);
      ttText(gauntletAusscheidenWort(b.u)+"!",W/2,oben+31,38*k,"#ff6058","center",true);
      ttText(b.u.n+" scheidet aus"+(b.tut?" · "+b.tut.n+" gewinnt den Gang":""),W/2,oben+48,14,"#f4e6c4","center");
      ctx.globalAlpha=1;
    } else if(!ttBauteAktiv&&w&&buehneT-w.t0<2.2&&!b){
      const GRUND={gebrochen:"gebrochen",standzeit:"Standzeit erreicht",schutz:"unter 25 % HP",konter:"Konter"};
      const bw=390, x=W/2-bw/2, h=24+w.liste.length*17;
      ttFlaeche(x,oben,bw,h,"#f0c35a");
      ttText("WECHSEL",W/2,oben+16,14,"#f0c35a","center",true);
      w.liste.forEach((e,i)=>ttText(e.raus+" → "+e.rein+" ("+(GRUND[e.grund]||e.grund)+")",W/2,oben+33+i*17,13,farben[e.team],"center"));
    }
    else if(done&&ttEnde){                                            // Schluss: Lebende je Runde aus der Rechnung, keine eigene Wertung
      const runden=ttEnde.runden||[ttEnde], nb=ttEnde.art==="notbremse", bw=390, x=W/2-bw/2, h=26+runden.length*17+(nb?16:0);
      ttFlaeche(x,oben,bw,h,"#f0c35a");
      ttText("KAMPF VORBEI",W/2,oben+17,17,"#f0c35a","center",true);
      runden.forEach((e,i)=>ttText((runden.length>1?"Runde "+(i+1)+": ":"")+"noch auf den Beinen "+kurz[0]+" "+e.lebende[0]+" · "+kurz[1]+" "+e.lebende[1],W/2,oben+35+i*17,13,"#f4e6c4","center"));
      if(nb)ttText("Notbremse: Entscheidung nach Lebenden, dann Rest-HP",W/2,oben+34+runden.length*17,11,"#b9c3d4","center");
    }
  }

  // Tafel oben Mitte: Gang und Umlauf, gebrochene Gegner je Seite, wer fuehrt.
  function bikTafel(L,farben,kurz){
    const gebrochen=[gauntletBesiegt(0),gauntletBesiegt(1)];
    const r=L.r, d=gebrochen[0]-gebrochen[1];
    const kopf=!r?"DER KERKER":ttBauteAktiv?(ttRundenN>1?"RUNDE "+((r.runde||0)+1)+" · ":"")+"GANG "+r.gang+" · UMLAUF "+r.umlauf:"KAMPF "+((r.bout||0)+1);
    // schmale Zeile: Namen und Gesamtstand stehen in der App schon im Kopf der Arena, darunter bleibt Platz fuer die Einblendungen
    const bw=400, x=W/2-bw/2;
    ttFlaeche(x,4,bw,38,"rgba(217,169,74,.7)");
    ttText(kopf,W/2,17,11,"#d9a94a","center");
    ttText(kurz[0],x+10,32,17,farben[0],"left",true); ttText(kurz[1],x+bw-10,32,17,farben[1],"right",true);
    ttText("GEBROCHEN",W/2-44,35,13,"#f2e9d8","right"); ttText(String(gebrochen[0]),W/2-24,37,20,farben[0],"center",true); ttText(":",W/2,35,16,"#f2e9d8","center",true); ttText(String(gebrochen[1]),W/2+24,37,20,farben[1],"center",true);
    let text=d===0?"ausgeglichen":kurz[d>0?0:1]+" führt", seite=d===0?-1:d>0?0:1;
    if(d===0&&ttBauteAktiv){                                        // gleich viele gebrochen: wer hat noch mehr Kraft im Team?
      const kraft=[0,1].map(s=>{ const reihe=gauntletReihen[s]||[]; return Math.round(100*reihe.reduce((a,u)=>a+Math.max(0,bikHpVon(u)),0)/Math.max(1,reihe.reduce((a,u)=>a+(u.hpMax||0),0))); });
      if(kraft[0]!==kraft[1]){ seite=kraft[0]>kraft[1]?0:1; text="Kraft "+kraft[0]+" % : "+kraft[1]+" %"; }
    }
    ttText(text,W/2+44,35,13,seite<0?"#f2e9d8":farben[seite],"left");
  }

  // ---------------- Hauptzeichnung ----------------
  function breakingIsoZeichnen(){
    bikBilderStart();
    const L=bikLage(); if(!L)return;
    const farben=[css("--home"),css("--away")], kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const schluessel=farben.join("|")+"|"+kurz.join("|")+"|"+bikSt.fertig;
    if(!bikSt.bake||bikSt.schluessel!==schluessel){ bikSt.bake=bikBacken(farben,kurz); bikSt.schluessel=schluessel; }
    const vorT=bikSt.letzteT;
    bikEreignisse(L);
    // Kamera: sanft auf den laufenden Platz, bei Bruch naeher (reine Anzeige)
    // Verletzungs-Moment: die Kamera haelt nah auf das Paar.
    const vmS=buehneVmAktiv();
    const wechselt=!!(L.r&&L.r.wechsel&&L.r.wechsel.length&&(L.ansatz!=null?L.ansatz<0.45:false));
    const k=bikSt.kam, zx=bikX(bikPlatz(L.r)), zz=vmS?1.75:!L.r||done||wechselt?BIK.ZOOM:bikSt.bruch?1.68:1.55;
    const dt=vorT==null||buehneT<vorT||buehneT-vorT>1?1:(buehneT-vorT)*4;
    k.x+=(zx-k.x)*Math.min(1,dt); k.z+=(zz-k.z)*Math.min(1,dt);
    let ruck=0;
    const e=bikSt.letzter;
    if(e&&L.ansatz==null){ const s=buehneT-e.t0-BIK.WUCHT; if(s>=0&&s<0.28)ruck=Math.sin(s*80)*(e.haelt?3:7)*(1-s/0.28); }
    // f: Anteil zwischen Totale (unten verankert) und Nahaufnahme (Paar in der Mitte)
    const f=Math.max(0,Math.min(1,(k.z-BIK.ZOOM)/(1.55-BIK.ZOOM)));
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.save();
    ctx.translate(k.x+(W/2-k.x)*f+ruck,468+(H*0.6-468)*f); ctx.scale(k.z,k.z); ctx.translate(-k.x,-(438+(BIK.CY-48-438)*f));
    ctx.drawImage(bikSt.bake,0,0,W,H);
    bikFackeln(); bikBewegt();
    // In der Nahaufnahme treten Raum, Bank und Werkzeugtisch hinter das Paar zurueck: nichts steht vor der Aktion.
    bikBank(L,farben); bikTisch(L.r?L.r.stufe:-1,!!(L.r&&(L.r.runde||0)>=1));
    if(f>0){ ctx.fillStyle="rgba(8,4,3,"+(0.58*f).toFixed(2)+")"; ctx.fillRect(-W,-H,W*3,H*3); }   // Schleier ueber Raum und Bank: das Paar leuchtet
    const teile=bikPaar(L,farben);
    bikSchilder(L,teile,farben);
    if(!buehneVmAktiv())bikZahlen(L,teile);
    bikSozSchild(teile);
    ctx.restore();
    bikTafel(L,farben,kurz);
    bikAnsage(L,farben);
    bikBanner(farben,kurz);
    ctx.restore();
  }
  // </hash-aus>
