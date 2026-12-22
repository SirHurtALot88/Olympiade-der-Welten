  // <hash-aus> BREAKING ISO-KERKER (22.12.): isometrische Buehne nach public/mockups/breaking-varianten-15-12.html (Variante A, Kerker), Basisfassung.
  // Reine Anzeige: liest nur den bereits ENTHUELLTEN Anschlag (ttGezeigt bzw. cypherPaar), kein rr(), kein Feld an Teilnehmern (nur WeakMaps).
  // Standard ist die ALTE Ansicht. Einschalten: ?breaking=iso in der Adresse, localStorage "olyBreakingIso"="1" oder Sonde breakingIsoQa(true).
  // Nicht gezeigt, weil nicht gerechnet: Schwaeche/Ruestungstypen, zwei Folterplaetze gleichzeitig, Eimer-Eingriff vom Rand, Schiri, Glocke.
  let bikQa=null;                                                         // true/false = Sichtpruefung, null = Schalter lesen
  function breakingIsoAktiv(){
    if(disc!=="breaking"||typeof KERN_ANSICHTEN==="undefined")return false;
    if(bikQa!==null)return bikQa;
    try{
      const m=/[?&]breaking=(iso|alt)\b/.exec((typeof location!=="undefined"&&location.search)||"");
      if(m)return m[1]==="iso";
      return typeof localStorage!=="undefined"&&localStorage.getItem("olyBreakingIso")==="1";
    }catch(e){ return false; }
  }
  // Masse: T = Laenge einer Bildschirm-Einheit. Ort (a,b): a nach rechts, b nach vorn; Schirm = (CX+T*a, CY+T*0.5*b), also die Raute aus 61-00.
  const BIK=Object.freeze({T:70,CX:620,CY:298,HINTEN:-4.0,WAND:1.3,PAAR:0.62,TISCH:1.95,TB:1.45,LAUF:0.4});
  const bikX=(a)=>BIK.CX+BIK.T*a, bikY=(b)=>BIK.CY+BIK.T*0.5*b;
  const BIK_BILDER=Object.freeze({
    boden:"../sprites/welten/hoellenschlund-iso/boden.png", stein:"../sprites/arena/tdm/stein_oben.png", fackel:"../sprites/arena/fackel.png",
    pub_a:"../sprites/arena/tdm/publikum_sitz_a.png", pub_b:"../sprites/arena/tdm/publikum_sitz_b.png",
    pfahl:"../sprites/arena/breaking/breaking-pfahl.png", pfeiler:"../sprites/welten/hoelle/schaedelpfeiler.png", kessel:"../sprites/welten/hoelle/feuerkessel.png",
    statue:"../sprites/welten/hoelle/daemonenstatue.png", knochen:"../sprites/welten/hoelle/knochenhaufen.png"});
  const BIK_RING=["bock","eimer","glutbecken","jungfrau","kaefig","ketten","stachelstuhl","streckbank"];
  // Griffpunkt und Spitze je Geraetebild (Anteil der 64er Kachel), Reihenfolge = FOLTER_GERAETE: damit liegt der Griff in der Faust und die Spitze zeigt nach vorn.
  const BIK_GRIFF=[[0.50,0.86,0.50,0.30],[0.17,0.82,0.75,0.25],[0.17,0.85,0.82,0.18],[0.35,0.30,0.75,0.65],[0.80,0.22,0.22,0.75],
    [0.14,0.86,0.82,0.16],[0.22,0.80,0.75,0.22],[0.22,0.18,0.75,0.72],[0.76,0.18,0.18,0.84],[0.17,0.85,0.78,0.20]];
  const bikSt={bilder:Object.create(null),gestartet:false,fertig:0,bake:null,schluessel:"",lauf:new WeakMap(),sichten:new WeakMap(),hand:new WeakMap()};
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
        const u=1.5+i*0.98, p=bikBild(kernHash(i,s+3,41)<0.5?"pub_a":"pub_b"); if(!p)continue;
        const x=x0+s*u*T, y=y0+u*T*0.5-WH-2; if(y>H||x<-50||x>W+50)continue;
        g.globalAlpha=0.82; g.drawImage(p,x-34,y-40,68,40); g.globalAlpha=1;
      }
      // Banner
      const seite=s<0?0:1;
      for(const u of [6.55]){
        g.save(); g.transform(s*T,T*0.5,0,T,x0,y0-WH);
        g.fillStyle="#2a1a10"; g.fillRect(u-0.05,0.1,1.5,0.09);
        g.fillStyle=farben[seite]; g.beginPath(); g.moveTo(u,0.19); g.lineTo(u+1.4,0.19); g.lineTo(u+1.4,0.95); g.lineTo(u+0.7,1.12); g.lineTo(u,0.95); g.closePath(); g.fill();
        g.fillStyle="rgba(0,0,0,.34)"; g.fill();
        g.translate(u+0.7,0.55); g.scale(s,1);
        g.fillStyle="#fff6e0"; g.font="400 0.42px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(kurz[seite],0,0,1.2);
        g.restore();
      }
    }
    // Kampfplatz: zwei Ringe in Vereinsfarbe unter dem Paar
    g.fillStyle="rgba(0,0,0,.22)"; g.beginPath(); g.ellipse(bikX(0),bikY(0.05),T*1.45,T*0.62,0,0,6.2832); g.fill();
    g.lineWidth=3; g.globalAlpha=0.75;
    g.strokeStyle=farben[0]; g.beginPath(); g.ellipse(bikX(0),bikY(0.05),T*1.45,T*0.62,0,Math.PI/2,Math.PI*1.5); g.stroke();
    g.strokeStyle=farben[1]; g.beginPath(); g.ellipse(bikX(0),bikY(0.05),T*1.45,T*0.62,0,-Math.PI/2,Math.PI/2); g.stroke();
    g.globalAlpha=1;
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
    // Station Heim (links): Pfahl, Eimer, Glutbecken. Station Gast (rechts): Streckbank, Stachelstuhl. Dahinter Bock, Jungfrau, Ketten, Kaefige.
    bikStueck(g,"ring-jungfrau",-4.3,-0.45,1.35);
    bikStueck(g,"ring-glutbecken",-3.05,-0.85,1.35);
    bikStueck(g,"pfahl",-1.65,-0.6,1.05);
    bikStueck(g,"ring-eimer",-2.2,-0.2,1.3);
    bikStueck(g,"ring-streckbank",2.0,-0.6,1.3);
    bikStueck(g,"ring-stachelstuhl",3.55,-0.75,1.25);
    bikStueck(g,"ring-bock",4.6,0.2,1.2);
    bikStueck(g,"knochen",-5.6,0.75,1.3); bikStueck(g,"knochen",5.7,0.95,1.3,{spiegel:true});
    for(const [n,a,b,hoch,s] of [["ring-kaefig",-3.7,-1.2,70,1.2],["ring-kaefig",3.0,-1.55,82,1.2],["ring-ketten",-5.4,0.2,88,1.25],["ring-ketten",5.1,0.0,86,1.25]])
      bikStueck(g,n,a,b,s,{hoch});
    // Rand abdunkeln
    const v=g.createRadialGradient(W/2,H*0.58,H*0.55,W/2,H*0.58,W*0.62); v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,.55)");
    g.fillStyle=v; g.fillRect(0,0,W,H);
    return c;
  }
  // Fackeln an den Waenden: bewegt, deshalb nicht im Standbild.
  function bikFackeln(){
    const im=bikBild("fackel"), y0=bikY(BIK.HINTEN);
    for(const s of [-1,1])for(const u of [1.15,4.35,7.3]){
      const x=BIK.CX+s*u*BIK.T, y=y0+u*BIK.T*0.5-BIK.WAND*BIK.T*0.45, fl=0.85+0.15*Math.sin(jetztMs()/90+u*7+s);
      const gr=ctx.createRadialGradient(x,y-10,2,x,y-10,64*fl); gr.addColorStop(0,"rgba(255,160,70,.42)"); gr.addColorStop(1,"rgba(255,110,30,0)");
      ctx.fillStyle=gr; ctx.fillRect(x-70,y-80,140,140);
      if(im){ const bild=(Math.floor(jetztMs()/110)+Math.round(u*3))%9; ctx.drawImage(im,bild*32,0,32,64,x-20,y-40,40,80); }
    }
  }
  // Werkzeugtisch: die ganze Leiter liegt da, das Geraet des laufenden Anschlags ist hervorgehoben.
  function bikTisch(stufe,haerter){
    const n=FOLTER_GERAETE.length, x0=bikX(0)-BIK.T*BIK.TB+12, y=bikY(BIK.TISCH)-13, sw=(BIK.T*BIK.TB*2-24)/(n-1);
    for(let i=0;i<n;i++){
      const x=x0+i*sw, aktiv=i===stufe;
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
  function bikSicht(u,blick,geht,liegt){
    let s=bikSt.sichten.get(u); if(!s){ s=Object.create(u); bikSt.sichten.set(u,s); }
    const sp=geht?12:2.9;
    s.vx=blick===1?-sp:blick===3?sp:0; s.vy=blick===2?sp:0; s.down=!!liegt; s.vizArt=null; s.vizArtProg=0; s.lunge=0; s.vizAniPhase=geht?jetztMs()/120:null;
    return s;
  }
  function bikFigur(sicht,x,y,s,clip){
    ctx.save();
    if(clip){ ctx.beginPath(); ctx.arc(clip[0],clip[1],clip[2],0,6.2832); ctx.clip(); }
    ctx.translate(x,y); ctx.scale(s,s);
    fechtDegenAus=true;
    try{ zeichneSprite(ctx,sicht,0,-19,true); }finally{ fechtDegenAus=false; ctx.restore(); }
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
  function bikGeraet(stufe,haerter,hx,hy,dir,gr,schwung){
    const [gx,gy,sx,sy]=BIK_GRIFF[stufe]||BIK_GRIFF[0];
    const dreh=-0.42+(schwung||0)-Math.atan2(sy-gy,sx-gx);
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
        const n=Math.max(1,(gauntletReihen[s]||[]).length-1), ab=Math.min(0.86,4.2/n);
        liste.push({u,s,za:(s?1:-1)*(1.9+i*ab),zb:2.05+(i%2)*0.42}); i++;
      }
    }
    liste.sort((p,q)=>p.zb-q.zb);
    const schilder=[];
    for(const {u,s,za,zb} of liste){
      const o=bikOrt(u,za,zb), x=bikX(o.a), y=bikY(o.b), raus=gauntletRausJetzt(u), fig=BIK.T*0.0172;
      bikSchatten(x,y,fig);
      ctx.globalAlpha=raus?0.78:1;
      bikFigur(bikSicht(u,o.unterwegs?(o.richtung<0?1:3):(s?1:3),o.unterwegs,raus&&!o.unterwegs),x,y,fig);
      ctx.globalAlpha=1;
      schilder.push({u,s,x,y,raus});
    }
    for(const {u,s,x,y,raus} of schilder){                 // erst alle Figuren, dann alle Schilder: kein Name verschwindet hinter einer Figur
      if(raus)ttText(gauntletAusscheidenWort(u),x,y+13,11,"#e66","center");
      else ttHpBalken(x-24,y+5,48,5,u,s===1);
      ttText(bikKurzName(u.n,11),x,y+(raus?25:22),11,farben[s],"center");
    }
  }
  function bikPaar(L,farben){
    const fig=BIK.T*0.022, r=L.r, stufe=r?r.stufe:null, haerter=!!(r&&(r.runde||0)>=1);
    const teile=[];
    for(const s of [0,1]){
      const u=L.paar[s]; if(!u)continue;
      const o=bikOrt(u,(s?1:-1)*BIK.PAAR,0);
      teile.push({u,s,o,x:bikX(o.a),y:bikY(o.b),dir:s?-1:1,liegt:gauntletRausJetzt(u)&&!o.unterwegs,schlaegt:u===L.folterer});
    }
    teile.sort((p,q)=>(p.schlaegt?1:0)-(q.schlaegt?1:0));
    for(const t of teile){
      bikSchatten(t.x,t.y,fig);
      ctx.strokeStyle=farben[t.s]; ctx.lineWidth=2.2; ctx.beginPath(); ctx.ellipse(t.x,t.y,fig*19,fig*7.4,0,0,6.2832); ctx.stroke();
      const blick=t.o.unterwegs?(t.o.richtung<0?1:3):(t.s?1:3);
      bikFigur(bikSicht(t.u,blick,t.o.unterwegs,t.liegt),t.x,t.y,fig);
    }
    const t=teile.find(q=>q.schlaegt&&!q.liegt);
    if(t&&stufe!=null){
      const h=bikHand(t.u,t.dir), hx=t.x+h.dx*fig, hy=t.y+h.dy*fig;
      bikGeraet(stufe,haerter,hx,hy,t.dir,42*Math.max(0.72,Math.min(1.12,(h.hoch||46)/48)),0);
      bikFigur(bikSicht(t.u,t.s?1:3,t.o.unterwegs,false),t.x,t.y,fig,[hx,hy,fig*3.2]);   // die Faust liegt ueber dem Griff
    }
    return teile;
  }
  // Namen, HP und "wer ist dran" ueber dem Paar: links steht Heim, rechts Gast, die Schilder ueberdecken sich nie.
  function bikSchilder(L,teile,farben){
    for(const t of teile){
      const bw=132, x=t.s?bikX(BIK.PAAR)-6:bikX(-BIK.PAAR)-bw+6, y=BIK.CY-134;
      ttText(String(t.u.n).length>18?bikKurzName(t.u.n,18):t.u.n,t.s?x:x+bw,y-5,16,farben[t.s],t.s?"left":"right",true);
      ttHpBalken(x,y,bw,9,t.u,t.s===1);
      const hp=Math.max(0,Math.round(ttBauteAktiv?ttHpJetzt(t.u):gauntletHpJetzt(t.u)));
      ttText(gauntletRausJetzt(t.u)?gauntletAusscheidenWort(t.u):hp+" HP",t.s?x+bw:x,y+23,12,"#f2e9d8",t.s?"right":"left");
      if(t.schlaegt&&L.r&&L.r.stufe!=null){
        const g=FOLTER_GERAETE[L.r.stufe];
        ttText("▶ "+g.name,t.s?x:x+bw,y+23,12,FOLTER_FAMILIE_FARBE[g.familie],t.s?"left":"right");
      }
    }
  }
  // Tafel oben Mitte: Gang und Umlauf, gebrochene Gegner je Seite, wer fuehrt.
  function bikTafel(L,farben,kurz){
    const gebrochen=[0,1].map(s=>(gauntletReihen[1-s]||[]).filter(gauntletRausJetzt).length);
    const r=L.r, d=gebrochen[0]-gebrochen[1];
    const kopf=!r?"DER KERKER":ttBauteAktiv?(ttRundenN>1?"RUNDE "+((r.runde||0)+1)+" · ":"")+"GANG "+r.gang+" · UMLAUF "+r.umlauf:"KAMPF "+((r.bout||0)+1);
    if(fiImHud()){                                       // App: Namen und Gesamtstand stehen schon im Kopf der Arena, hier nur eine schmale Zeile
      const bw=340, x=W/2-bw/2;
      ttFlaeche(x,4,bw,38,"rgba(217,169,74,.7)");
      ttText(kopf,W/2,17,11,"#d9a94a","center");
      ttText("GEBROCHEN",W/2-44,35,13,"#f2e9d8","right"); ttText(String(gebrochen[0]),W/2-24,37,20,farben[0],"center",true); ttText(":",W/2,35,16,"#f2e9d8","center",true); ttText(String(gebrochen[1]),W/2+24,37,20,farben[1],"center",true);
      ttText(d===0?"ausgeglichen":kurz[d>0?0:1]+" führt",W/2+44,35,13,d===0?"#f2e9d8":farben[d>0?0:1],"left");
      return;
    }
    const bw=330, x=W/2-bw/2, y=8;
    ttFlaeche(x,y,bw,64,"rgba(217,169,74,.7)");
    ttText(kopf,W/2,y+14,12,"#d9a94a","center");
    ttText(String(gebrochen[0]),W/2-34,y+43,31,farben[0],"center",true); ttText(":",W/2,y+40,22,"#f2e9d8","center",true); ttText(String(gebrochen[1]),W/2+34,y+43,31,farben[1],"center",true);
    ttText(kurz[0],x+12,y+36,17,farben[0],"left",true); ttText(kurz[1],x+bw-12,y+36,17,farben[1],"right",true);
    ttText(d===0?"Gebrochene Gegner · ausgeglichen":"Gebrochene Gegner · "+kurz[d>0?0:1]+" führt",W/2,y+58,12,"#f2e9d8","center");
  }

  // ---------------- Hauptzeichnung ----------------
  function breakingIsoZeichnen(){
    bikBilderStart();
    const L=bikLage(); if(!L)return;
    const farben=[css("--home"),css("--away")], kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const schluessel=farben.join("|")+"|"+kurz.join("|")+"|"+bikSt.fertig;
    if(!bikSt.bake||bikSt.schluessel!==schluessel){ bikSt.bake=bikBacken(farben,kurz); bikSt.schluessel=schluessel; }
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(bikSt.bake,0,0,W,H);
    bikFackeln();
    const teile=bikPaar(L,farben);
    bikBank(L,farben);
    bikTisch(L.r?L.r.stufe:-1,!!(L.r&&(L.r.runde||0)>=1));
    bikSchilder(L,teile,farben);
    bikTafel(L,farben,kurz);
    ctx.restore();
  }
  // </hash-aus>
