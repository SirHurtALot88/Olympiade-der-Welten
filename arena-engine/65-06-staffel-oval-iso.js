  // <hash-aus> STAFFEL-OVAL ISO (28.12.): die Staffel mit zwei bzw. vier Mannschaften in der Welt der Grossen Staffel, reine Anzeige.
  // ===================================================================================
  // NUR DARSTELLUNG. Die Wege im Bild sind dieselben wie in der flachen Ansicht: ovalPunkt()/staffelAnzeigeBewegung() (62-08) liefern Punkt und
  // Gehrichtung, hier werden sie nur von der gestauchten Draufsicht in Meter zurueckgerechnet und auf die Raute der Grossen Staffel gelegt
  // (Boden, Weg, Requisiten, Publikum: sgzWeltBauen, 84-03). Gelesen wird u.pos, u.fertig, u.aktiv, u.stolper, u.viz*; geschrieben wird nichts
  // an Laeufern oder Spiel (eigener Speicher in modulweiten Maps), kein rr(), kein Math.random(). Im Node-Motor wird nie gezeichnet.
  // Die Staffel kennt im Motor keinen Rempler: gezeigt wird deshalb kein Zusammenprall, nur die verpatzte Uebergabe (Stab faellt).
  //
  // SCHALTER: Standard ist die Iso-Ansicht; die alte flache mit ?staffelAnsicht=alt oder localStorage "olyArenaStaffelAnsicht"="alt".
  // ===================================================================================
  const STI=Object.freeze({
    k:14,                       // Zeichen-Einheiten des flachen Ovals je Meter (Bahn 79 m x 41 m, passt in die Welt der Grossen Staffel)
    mx:43, my:31,               // Mitte des Ovals in Kurs-Metern (dazu SGZ.versatz)
    rMitte:210, halb:6.0,       // Mittelradius des Bahnbands (flache Einheiten) und halbe Bandbreite in Metern
    zMin:1.35, zMax:2.5, fig:1.1, unten:30,
    gruppeM:11, zNah:1.6, haltMs:1200, anlaufRest:0.2, patzerMs:2200,
    fuehrungAlleMs:11000, fuehrungMs:2500, kartenRand:5, siegerMs:3500, raffer:4
  });
  let stiWunschGelesen=null, stiDefekt=false, stiWelt=null, stiWeltSchluessel="", stiT0=0;
  const stiKam={x:0,y:0,z:0,zeit:0,rennT:-1,grund:""};
  const stiGang=new Map();      // id -> {x,y,v,zyk}
  const stiPatzer=new Map();    // id -> {ab, x, y, gemeldet}  (Wanduhr ms; Fallort in Kurs-Metern)
  const stiFuehrung={seite:null,neu:null,ab:0};
  let stiSiegAb=0;
  let stiHalt=null;   // Nahaufnahme nach dem Wechsel kurz halten
  let stiFolge=null, stiUeber=null;
  const stiGezeigt=new Set();
  let stiBildMs=0;

  function stiWunsch(){
    if(stiWunschGelesen===null){
      stiWunschGelesen="iso";
      try{
        const q=new URLSearchParams(window.location.search).get("staffelAnsicht");
        if((q||window.localStorage.getItem("olyArenaStaffelAnsicht"))==="alt")stiWunschGelesen="alt";
      }catch(err){}
    }
    return stiWunschGelesen;
  }
  function stiAn(){
    return !!BA().staffel&&!stiDefekt&&!sgzAnschlussAktiv()&&stiWunsch()==="iso"&&typeof Image!=="undefined"&&typeof ZFH_GEBIET!=="undefined";
  }
  // Flacher Punkt (ovalPunkt/bahnPunkt) -> Kurs-Meter; die Stauchung der flachen Kamera faellt dabei wieder heraus.
  const stiLokal=(p)=>({x:STI.mx+(p.x-OVAL_CX)/STI.k, y:STI.my+(p.y-OVAL_CY)/(OVAL_STAUCH*STI.k)});
  const stiIso=(l,hoch)=>{ const wx=l.x+SGZ.versatz[0], wy=l.y+SGZ.versatz[1]; return sgzIso(wx,wy,sgzH(wx,wy)+(hoch||0)); };
  const stiLaenge=()=>(4*OVAL_HL+2*Math.PI*STI.rMitte)/STI.k;
  function stiKurs(){
    const L=stiLaenge(), bei=(s)=>stiLokal(bahnPunkt(s/L,STI.rMitte));
    return {
      laenge:L, gelaende:null, linieS:0, gasse:{von:-12,bis:12},
      breiteBei:()=>STI.halb,
      punktBei(s){ const p=bei(s), a=bei(s-.25), b=bei(s+.25), dx=b.x-a.x, dy=b.y-a.y, l=Math.hypot(dx,dy)||1; return {x:p.x,y:p.y,tx:dx/l,ty:dy/l}; }
    };
  }
  // Abstand eines Kurs-Punkts von der Mittelachse des Ovals (Meter): Innenfeld und Bahn sind alles bis zum Aussenradius.
  function stiVonAchse(x,y){ const hl=OVAL_HL/STI.k, dx=Math.max(0,Math.abs(x-STI.mx)-hl); return Math.hypot(dx,y-STI.my); }
  function stiWeltFertig(saat){
    const w=sgzWeltBauen(stiKurs(),saat), aussen=OVAL_R_AUSSEN/STI.k, OFF=SGZ.versatz;
    // Tor, Wegmarken und alles im Innenfeld oder dicht an der Bahn weg: an der Wechsellinie passiert das Rennen, davor darf nichts stehen.
    // Vorne (grosses y, naeher an der Kamera) stehen Baeume und Felsen weiter weg, damit sie niemanden verdecken.
    w.props=w.props.filter(p=>{
      if(p.k==="tor8"||p.k==="r_bergwertung"||p.k==="r_gipfel")return false;
      const x=p.x-OFF[0], y=p.y-OFF[1], a=stiVonAchse(x,y), pub=p.k==="r_zuschauer";
      return a>aussen+(pub?2.2:(y>STI.my?9:3.5));
    });
    if(sgzB("r_zuschauer"))for(let x=STI.mx-OVAL_HL/STI.k;x<=STI.mx+OVAL_HL/STI.k;x+=1.7)for(const seite of [-1,1]){
      const jit=sgzHash2(Math.round(x*10),seite+2,3), ly=STI.my+seite*(aussen+2.6+jit*1.4), p={k:"r_zuschauer",x:x+OFF[0],y:ly+OFF[1]};
      p.z=sgzH(p.x,p.y); p.t=p.x+p.y; w.props.push(p);
    }
    w.props.sort((a,b)=>a.t-b.t);
    // Bahnlinien einmal in den Boden malen (sechs Bahnen wie in der flachen Ansicht), dazu die Ziellinie
    const g=w.W.getContext("2d"); g.setTransform(1,0,0,1,0,0); g.lineJoin="round";
    const pt=(a,r)=>{ const q=stiIso(stiLokal(bahnPunkt(a,r))); return [q[0]+w.AX0,q[1]+w.AY0]; };
    for(let i=0;i<=OVAL_BAHNEN;i++){
      const r=OVAL_R_AUSSEN-(OVAL_BAHNEN-i)*OVAL_BAHN_ABSTAND, rand=i===0||i===OVAL_BAHNEN;
      g.strokeStyle=rand?"rgba(250,244,226,.8)":"rgba(250,244,226,.38)"; g.lineWidth=rand?3:1.6; g.beginPath();
      for(let k=0;k<=240;k++){ const p=pt(k/240,r); k?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]); }
      g.stroke();
    }
    return w;
  }
  // Bilder anfordern und die Welt bauen, sobald Boden und Weg da sind. true = fertig (oder die alte Ansicht zeigt).
  function stiBereit(){
    if(!stiAn())return true;
    const saat=bahnAktuelleSaat, G=sgzGebietWaehlen(saat); if(!G){ stiDefekt=true; return true; }
    const key=String(saat)+"|"+G.id;
    if(!sgz.gebiet||sgz.gebiet.id!==G.id||stiWeltSchluessel!==key){ sgzBilderStart(saat); if(stiWeltSchluessel!==key){ stiWelt=null; stiWeltSchluessel=key; stiT0=jetztMs(); } }
    if(stiWelt)return true;
    if(sgzOffen>0||!sgzB("boden")||!sgzB("weg")){ if(jetztMs()-stiT0<40000)return false; if(!sgzB("boden")||!sgzB("weg")){ stiDefekt=true; return true; } }
    try{ sgz.relief=null; stiWelt=stiWeltFertig(saat); }catch(e){ stiDefekt=true; try{ console.warn("Staffel Iso: "+(e&&e.stack||e)); }catch(x){} }
    return true;
  }

  // ---- Lagen und Rang ------------------------------------------------------------------------------------------------------------
  function stiLage(u){ const l=stiLokal(ovalPunkt(u)), q=stiIso(l); return {l,ix:q[0],iy:q[1]}; }
  // Die Figur, die fuer ihre Mannschaft gerade zaehlt: die laufende bzw. die eingelaufene Schlussfigur.
  function stiTraeger(){
    const aus=new Map();
    for(const u of LAEUFER){ if(!u.aktiv)continue; const a=aus.get(u.seite); if(!a||u.bein>a.bein)aus.set(u.seite,u); }
    return [...aus.values()].sort((a,b)=>{ const pa=rennFertig.indexOf(a), pb=rennFertig.indexOf(b); if(pa>=0||pb>=0)return pa<0?1:(pb<0?-1:pa-pb); return b.pos-a.pos||a.seite-b.seite; });
  }
  const stiRueckM=(vorn,u)=>Math.max(0,(ovalAnteil(vorn)-ovalAnteil(u))*stiLaenge());
  const stiName=(seite)=>kernKuerzel({n:(VEREIN[seite]&&VEREIN[seite].name)||("Team "+(seite+1))});
  const stiGeberVon=(u)=>u.vizUebergabeGeberId!=null?LAEUFER.find(o=>o.id===u.vizUebergabeGeberId):LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein-1);
  const stiNaechster=(u)=>LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein+1&&staffelNaechsterAmStart(o));

  function stiPatzerFortschreiben(){
    if(rennT<=0)stiPatzer.clear();
    const jetzt=jetztMs();
    for(const u of LAEUFER){
      if(stiPatzer.has(u.id))continue;
      if(u.aktiv&&u.stolper>0&&(u.wechselPatzer||staffelFehlwechselAnzeige.has(u))){ const l=stiLokal(ovalPunkt(u)); stiPatzer.set(u.id,{ab:jetzt,x:l.x+.5,y:l.y+.7}); }
    }
  }
  const stiPatzerAktiv=(u)=>{ const p=stiPatzer.get(u.id); return p&&jetztMs()-p.ab<STI.patzerMs?p:null; };

  // ---- Kamera-Regie: Patzer > Zieleinlauf > Wechsel > Ueberholen > engster Kampf > Verfolger (Fuehrender nur kurz) ----------------
  const stiBeinRest=(u)=>Math.max(0,(u.beinBis-u.pos)/(u.beinBis-(u.beinVon!=null?u.beinVon:u.beinBis-1/BA().jeSeite)));
  const stiLetztes=(u)=>u.beinBis>=0.999;
  const stiSiegerDa=(reihe)=>reihe.some(u=>u.fertig!=null&&stiLetztes(u));
  // Reihenfolge merken: tauschen zwei Laufende die Plaetze, zeigt die Kamera dieses Paar.
  function stiUeberholen(offen,jetzt){
    if(rennT<1.5){ stiFolge=null; stiUeber=null; return; }
    const folge=offen.map(u=>u.seite);
    if(stiFolge)for(let i=0;i+1<offen.length;i++){
      const a=offen[i], b=offen[i+1], vorher=stiFolge.indexOf(a.seite), hinten=stiFolge.indexOf(b.seite);
      if(vorher>=0&&hinten>=0&&vorher>hinten&&stiRueckM(a,b)>0.4){ stiUeber={a:a.seite,b:b.seite,bis:jetzt+3500}; stiFolge=folge; break; }
    }
    if(!stiFolge||!stiUeber||jetzt>=stiUeber.bis)stiFolge=folge;
  }
  function stiAuswahl(reihe,jetzt){
    const offen=reihe.filter(u=>u.fertig==null), bei=(seite)=>offen.find(u=>u.seite===seite);
    stiUeberholen(offen,jetzt);
    const patzer=LAEUFER.find(u=>stiPatzerAktiv(u));
    if(patzer){ const liste=[patzer], p=stiPatzer.get(patzer.id), g=stiGeberVon(patzer); if(g&&jetzt-p.ab<900)liste.push(g); return {grund:"patzer",liste,punkt:stiIso(p)}; }
    if(rennT<0.05)return {grund:"start",liste:reihe};
    if(!offen.length)return {grund:"ziel",liste:reihe};
    const nahe=(u,m)=>offen.filter(o=>Math.abs((ovalAnteil(u)-ovalAnteil(o))*stiLaenge())<=m);
    // Zieleinlauf: die Schlussfigur auf den letzten Metern, mit allen, die noch an ihr dran sind
    const ein=offen.find(u=>stiLetztes(u)&&stiBeinRest(u)<0.09);
    if(ein)return {grund:"einlauf",liste:nahe(ein,STI.gruppeM),wer:ein};
    // Wechsel JEDER Mannschaft: ein begonnener wird zu Ende gezeigt
    for(const u of offen)if(u.vizUebergabeT>0&&!stiGezeigt.has(u.id)){ stiHalt={u,bis:jetzt+STI.haltMs}; stiGezeigt.add(u.id); break; }
    if(stiHalt&&(jetzt>=stiHalt.bis||!stiHalt.u.aktiv))stiHalt=null;
    if(stiHalt){ const g=stiGeberVon(stiHalt.u), liste=[stiHalt.u]; if(g&&Math.abs(stiRueckM(stiHalt.u,g))<=STI.gruppeM)liste.push(g); return {grund:"wechsel",liste,wer:stiHalt.u}; }
    const anlauf=offen.filter(u=>!stiLetztes(u)&&stiBeinRest(u)<STI.anlaufRest&&stiNaechster(u));
    if(anlauf.length){ const u=anlauf.find(o=>o.id===stiKam.werId)||anlauf.sort((x,y)=>stiBeinRest(x)-stiBeinRest(y))[0]; return {grund:"anlauf",liste:[u,stiNaechster(u)],wer:u}; }
    if(stiUeber&&jetzt<stiUeber.bis){ const a=bei(stiUeber.a), b=bei(stiUeber.b); if(a&&b&&Math.abs((ovalAnteil(a)-ovalAnteil(b))*stiLaenge())<STI.gruppeM*2)return {grund:"ueberholt",liste:[a,b],wer:a}; }
    // engster Kampf zwischen Nachbarn in der Wertung
    let paar=null, eng=STI.gruppeM;
    for(let i=0;i+1<offen.length;i++){
      const d=Math.abs((ovalAnteil(offen[i])-ovalAnteil(offen[i+1]))*stiLaenge())-(offen[i].id===stiKam.werId?2:0);
      if(d<eng){ eng=d; paar=i; }
    }
    if(paar!=null){ const u=offen[paar]; return {grund:"kampf",liste:nahe(u,STI.gruppeM),wer:u}; }
    // alles weit auseinander: die Verfolger zeigen, den Vordersten nur kurz
    if(offen.length===1||(jetzt%STI.fuehrungAlleMs)<STI.fuehrungMs)return {grund:"spitze",liste:[offen[0]],wer:offen[0]};
    const verfolger=offen.slice(1), w=Math.floor(jetzt/STI.fuehrungAlleMs)%verfolger.length;
    return {grund:"verfolger",liste:[verfolger[w]],wer:verfolger[w]};
  }
  function stiKameraZiel(frei,freiH){
    const reihe=stiTraeger(), U=Math.max(0.75,H/620); if(!reihe.length)return null;
    const jetzt=jetztMs(), w=stiAuswahl(reihe,jetzt);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const u of w.liste){ const l=stiLage(u); x0=Math.min(x0,l.ix); x1=Math.max(x1,l.ix); y0=Math.min(y0,l.iy-85); y1=Math.max(y1,l.iy+10); }
    if(w.punkt){ x0=Math.min(x0,w.punkt[0]); x1=Math.max(x1,w.punkt[0]); y0=Math.min(y0,w.punkt[1]); y1=Math.max(y1,w.punkt[1]+20); }
    const nah=w.grund!=="start"&&w.grund!=="ziel";
    const z=Math.max(STI.zMin*U, Math.min((nah?STI.zMax*STI.zNah:STI.zMax)*U, frei/(x1-x0+(nah?110:170)), freiH/(y1-y0+(nah?30:100))));
    return {x:(x0+x1)/2,y:(y0+y1)/2,z,grund:w.grund,werId:w.wer?w.wer.id:null};
  }
  // Kein schwarzes Loch: das Bild bleibt auf der gebauten Karte (Raute), soweit der Ausschnitt hineinpasst.
  function stiAufKarte(cx,cy,z){
    const halb=SGZ.HALB, rand=STI.kartenRand, bw=W/2/z, bh=(H-STI.unten-stiOben())/2/z, mitteY=(stiOben()+H-STI.unten)/2;
    const nurRand=(v,max)=>v<rand?rand-v:(v>max-rand?max-rand-v:0);
    for(let n=0;n<6;n++)for(const [ex,ey] of [[-bw,-mitteY/z],[bw,-mitteY/z],[-bw,bh+STI.unten/z],[bw,bh+STI.unten/z]]){
      const ix=cx+ex, iy=cy+ey, x=(2*iy+ix)/(2*halb), y=(2*iy-ix)/(2*halb);
      const dx=nurRand(x,SGZ.NX), dy=nurRand(y,SGZ.NY);
      cx+=(dx-dy)*halb*0.6; cy+=(dx+dy)*halb*0.3;
    }
    return [cx,cy];
  }
  function stiKameraSchritt(frei,freiH){
    const z=stiKameraZiel(frei,freiH); if(!z)return;
    const jetzt=jetztMs(), dt=Math.min(0.1,Math.max(0,(jetzt-stiKam.zeit)/1000));
    [z.x,z.y]=stiAufKarte(z.x,z.y,z.z);
    // Weit entfernte Schauplaetze: harter Schnitt statt Schwenk ueber das halbe Stadion
    const weit=Math.hypot(z.x-stiKam.x,z.y-stiKam.y)*stiKam.z>W*0.8;
    if(!stiKam.z||rennT<stiKam.rennT-0.5||weit){ stiKam.x=z.x; stiKam.y=z.y; stiKam.z=z.z; }
    else {
      const schnell=z.grund!=="spitze"&&z.grund!=="verfolger";
      const ap=1-Math.exp(-dt/(schnell?0.2:0.4)), az=1-Math.exp(-dt/(z.z<stiKam.z?0.45:0.35));
      stiKam.x+=(z.x-stiKam.x)*ap; stiKam.y+=(z.y-stiKam.y)*ap; stiKam.z+=(z.z-stiKam.z)*az;
    }
    stiKam.grund=z.grund; stiKam.werId=z.werId; stiKam.zeit=jetzt; stiKam.rennT=rennT;
  }
  // ZEITRAFFER nach dem ersten Zieleinlauf (nur Wiedergabe: mehr feste Takte je Bild, dieselbe Rechnung, s. bahnRestRaffer 70-01):
  // solange weder Wechsel, Stabverlust, Ueberholen noch ein Einlauf laeuft. Zeiten und Wertung bleiben gleich.
  function stiRaffer(){
    if(!stiAn()||done||rennT<=0||!stiSiegAb||jetztMs()-stiSiegAb<STI.siegerMs)return 1;
    return (stiKam.grund==="kampf"||stiKam.grund==="verfolger"||stiKam.grund==="spitze")?STI.raffer:1;
  }
  // Bildschirm: Mitte des freien Felds zwischen Spielerkarten und HUD
  const stiOben=()=>hudBandUnten()+6;
  const stiSX=(ix)=>(ix-stiKam.x)*stiKam.z+(SEITEN_RAND_L+W-SEITEN_RAND_R)/2;
  const stiSY=(iy)=>(iy-stiKam.y)*stiKam.z+(stiOben()+H-STI.unten)/2;
  // laeuferXY-Zweig (62-09): Fuesse bei y+16, damit Effekte, Texte und Klicks auf der Iso-Figur liegen.
  function stiXY(u){ const l=stiLage(u); return {x:stiSX(l.ix),y:stiSY(l.iy)-16}; }

  // ---- Zeichnen ------------------------------------------------------------------------------------------------------------------
  function stiBoden(){
    const w=stiWelt, Zm=stiKam.z;
    ctx.fillStyle="#0d0605"; ctx.fillRect(0,0,W,H);
    const u0=w.AX0-stiSX(0)/Zm, v0=w.AY0-stiSY(0)/Zm, u1=u0+W/Zm, v1=v0+H/Zm, a0=Math.max(0,u0), a1=Math.min(w.AW,u1), b0=Math.max(0,v0), b1=Math.min(w.AH,v1);
    if(a1>a0&&b1>b0)ctx.drawImage(w.W,a0,b0,a1-a0,b1-b0,Math.round((a0-u0)*Zm),Math.round((b0-v0)*Zm),Math.ceil((a1-a0)*Zm),Math.ceil((b1-b0)*Zm));
  }
  function stiProp(o){
    const im=sgzB(o.p.k); if(!im)return; const z=stiKam.z*(o.p.sk||1), sc=sgzB(o.p.k+"_schatten");
    if(sc){ ctx.globalAlpha=.55; ctx.drawImage(sc,Math.round(o.x-sc.naturalWidth/2*z),Math.round(o.y-sc.naturalHeight/2*z),Math.round(sc.naturalWidth*z),Math.round(sc.naturalHeight*z)); ctx.globalAlpha=1; }
    ctx.drawImage(im,Math.round(o.x-im.naturalWidth/2*z),Math.round(o.y-(im.naturalHeight-3)*z),Math.round(im.naturalWidth*z),Math.round(im.naturalHeight*z));
  }
  const stiSk=(u)=>stiKam.z*STI.fig*((u.aktiv||staffelNaechsterAmStart(u))?1:0.9);
  function stiFigur(o,dt){
    const u=o.u, l=o.l, Zm=stiKam.z, sk=stiSk(u), farbe=bahnSeitenFarbe(u.seite);
    const feier=staffelFeierBild(u), bew=staffelAnzeigeBewegung(u,feier);
    let g=stiGang.get(u.id); if(!g){ g={x:l.x,y:l.y,v:0,zyk:0}; stiGang.set(u.id,g); }
    if(dt>0){ const d=Math.hypot(l.x-g.x,l.y-g.y); g.v=d<3?g.v*0.6+(d/dt)*0.4:0; g.x=l.x; g.y=l.y; }
    const laeuft=bew.laeuft&&g.v>0.3;
    if(laeuft)g.zyk+=Math.min(2.2,g.v/3)*dt;
    // Gehrichtung aus der flachen Ansicht zurueck in Meter und auf die Raute
    const wx=bew.tx, wy=bew.ty/OVAL_STAUCH, ix=wx-wy, iy=(wx+wy)/2;
    const vorn=!ix&&!iy, b=blickAusWinkel8(g,vorn?0:ix,vorn?1:iy);
    const hub=(feier&&feier.dy||0)*Zm;
    ctx.save();
    ctx.fillStyle="rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(o.x,o.y,15*sk,7.5*sk,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=(u.aktiv?3:1.5)*Math.max(1,Zm*.8); ctx.globalAlpha=u.aktiv?1:.6; ctx.beginPath(); ctx.ellipse(o.x,o.y,(u.aktiv?19:15)*sk,(u.aktiv?9.5:7.5)*sk,0,0,6.283); ctx.stroke();
    ctx.globalAlpha=1;
    if(bahnWahl===u.id&&u.fertig==null){ ctx.strokeStyle=ANSAGE_FARBE; ctx.lineWidth=2.5; ctx.beginPath(); ctx.ellipse(o.x,o.y,25*sk,12.5*sk,0,0,6.283); ctx.stroke(); }
    ctx.translate(o.x,o.y+hub); ctx.scale(sk,sk);
    zeichneSprite(ctx,{n:u.n,id:u.id,side:u.seite,vx:laeuft?ix*3:0,vy:laeuft?iy*3:0,vizBlick:b.r4,vizBlick8:b.k,
      vizAniPhase:laeuft?g.zyk%1:undefined,lunge:0,down:bew.sturz,vizSturz:bew.sturz,hp:1,max:1,groesse:u.groesse||5},0,-16);
    ctx.restore();
  }
  function stiStaebe(){
    const Zm=stiKam.z, jetzt=jetztMs();
    const hand=(u)=>{ const l=stiLage(u), sk=stiSk(u); return {x:stiSX(l.ix)+11*sk,y:stiSY(l.iy)-27*sk}; };
    for(const u of stiTraeger()){
      const farbe=bahnSeitenFarbe(u.seite), pz=stiPatzerAktiv(u);
      if(pz){   // der Stab faellt aus der Hand, liegt und wird nach dem Schreck wieder aufgenommen
        const q=stiIso(pz), bx=stiSX(q[0]), by=stiSY(q[1]), h=hand(u), f=Math.min(1,(jetzt-pz.ab)/420);
        const x=h.x+(bx-h.x)*f, y=h.y+(by-h.y)*f*f;
        ctx.save(); ctx.strokeStyle="rgba(255,90,70,"+(0.55+0.35*Math.sin(jetzt/90)).toFixed(2)+")"; ctx.lineWidth=2.5*Zm; ctx.beginPath(); ctx.ellipse(bx,by,15*Zm,7.5*Zm,0,0,6.283); ctx.stroke(); ctx.restore();
        sgzStab(ctx,x,y,f<1?f*7:0.3,farbe,Zm*1.5);
        continue;
      }
      let s=hand(u);
      if(u.vizUebergabeT>0){ const geber=stiGeberVon(u); if(geber){ const a=hand(geber), t=Math.max(0,Math.min(1,1-u.vizUebergabeT/STAFFEL_UEBERGABE_DAUER)); s={x:a.x+(s.x-a.x)*t,y:a.y+(s.y-a.y)*t}; } }
      const wechselt=u.id===stiKam.werId&&stiKam.grund==="wechsel"||u.vizUebergabeT>0;
      sgzStab(ctx,s.x,s.y,-.6,farbe,Zm*(wechselt?1.7:1.15));
    }
  }
  function stiPille(text,x,y,o){
    const px=o.px||13;
    setzeFont(ctx,"700 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif");
    const w=ctx.measureText(text).width+px*.9, h=px*1.45;
    ctx.fillStyle=o.bg||"rgba(8,11,17,.9)"; ctx.strokeStyle=o.rand||"rgba(244,230,196,.4)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.roundRect(x-w/2,y-h/2,w,h,h*.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle=o.col||"#eef2f8"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y+1);
    return [w,h];
  }
  // Schrift an die Leinwand anpassen (die Arena skaliert die Leinwand in die Seite)
  const stiPx=(n)=>Math.round(n*Math.max(1,H/620));
  function stiSchilder(){
    const reihe=stiTraeger(); if(!reihe.length)return;
    const vorn=reihe[0], px=stiPx(13), los=rennT>0.3, gelegt=[];
    const links=SEITEN_RAND_L+30, rechts=W-SEITEN_RAND_R-30, oben=stiOben()+px, unten=H-STI.unten;
    reihe.forEach((u,i)=>{
      const l=stiLage(u), x=stiSX(l.ix), y=stiSY(l.iy), sk=stiSk(u), farbe=bahnSeitenFarbe(u.seite);
      const gap=i&&u.fertig==null&&!rennFertig.length?stiRueckM(vorn,u):null;
      const text=(los?(i+1)+" ":"")+stiName(u.seite)+(los&&gap!=null?"  -"+gap.toFixed(0)+" m":"");
      const fuehrt=los&&i===0;
      if(x<links-20||x>rechts+20||y<oben||y>unten+40){   // ausserhalb des Bilds: Randmarke mit Pfeil
        const rx=Math.max(links+20,Math.min(rechts-20,x)), ry=Math.max(oben+14,Math.min(unten-10,y-30));
        const pfeil=x<links-20?"\u25C0 ":(x>rechts+20?"\u25B6 ":(y<oben?"\u25B2 ":"\u25BC "));
        stiPille(pfeil+text,rx,ry,{px:px-1,rand:farbe}); return;
      }
      let ty=y-(pixelFigurBereit(u.n)?70:94)*sk-px*.4;
      for(let v=0;v<8;v++){ const hit=gelegt.find(q=>Math.abs(q.x-x)<(q.w+px*5)/2&&Math.abs(q.y-ty)<px*1.6); if(!hit)break; ty=hit.y-px*1.65; }
      ty=Math.max(oben,ty);
      const [w]=stiPille(text,x,ty,{px,rand:farbe,bg:fuehrt?"#f0c35a":undefined,col:fuehrt?"#1a1206":undefined});
      gelegt.push({x,y:ty,w});
      if(fuehrt&&stiFuehrung.neu===u.seite&&jetztMs()-stiFuehrung.ab<2600)stiPille("NEUE F\u00dcHRUNG",x,Math.max(oben,ty-px*1.6),{px,bg:"#d9534f",col:"#fff"});
    });
    for(const u of LAEUFER){ const pz=stiPatzerAktiv(u); if(!pz)continue; const q=stiIso(pz); stiPille("STAB VERLOREN",stiSX(q[0]),stiSY(q[1])+px*1.3,{px,bg:"#b3372f",col:"#fff",rand:"#ffd0c8"}); }
  }
  // Uebersicht unten links: das ganze Oval mit allen Mannschaften, damit man beim nahen Bild weiss, wo alle sind.
  function stiUebersicht(){
    const reihe=stiTraeger(); if(!reihe.length)return;
    const f=Math.max(1,H/620), bw=170*f, bh=96*f, x=SEITEN_RAND_L+10, y=H-STI.unten-bh+18*f;
    ctx.fillStyle="rgba(8,11,17,.82)"; ctx.beginPath(); ctx.roundRect(x,y,bw,bh,8*f); ctx.fill();
    const s=bw*.9/(2*(OVAL_HL+OVAL_R_AUSSEN)), mx=x+bw/2, my=y+bh/2;
    const ort=(p)=>[mx+(p.x-OVAL_CX)*s, my+(p.y-OVAL_CY)*s*1.25];
    ctx.strokeStyle="rgba(244,230,196,.55)"; ctx.lineWidth=5*f; ctx.beginPath();
    for(let k=0;k<=80;k++){ const p=ort(bahnPunkt(k/80,STI.rMitte)); k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); }
    ctx.stroke();
    const z=ort(bahnPunkt(0,STI.rMitte)); ctx.fillStyle="#fff"; ctx.fillRect(z[0]-1.5*f,z[1]-9*f,3*f,18*f);
    for(let i=reihe.length-1;i>=0;i--){ const u=reihe[i], p=ort(bahnPunkt(ovalAnteil(u),STI.rMitte));
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.strokeStyle=i?"#10131a":"#fff"; ctx.lineWidth=2*f; ctx.beginPath(); ctx.arc(p[0],p[1],(i?5:7)*f,0,6.283); ctx.fill(); ctx.stroke(); }
    setzeFont(ctx,"700 "+Math.round(11*f)+"px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="#f4e6c4";
    ctx.fillText("Runde "+Math.min(OVAL_RUNDEN(reihe[0]),Math.floor(ovalAnteil(reihe[0]))+1)+" von "+OVAL_RUNDEN(reihe[0]),mx,my);
  }
  function stiTexte(){
    let n=0;
    for(const f of floats){
      if(n>=3)break;
      if(f._laeufer==null||f.life<0.3||!/verpatzt|Stab|scharf|allein|eingebrochen|f\u00e4ngt/i.test(f.txt||""))continue;
      const u=LAEUFER.find(x=>x.id===f._laeufer); if(!u)continue;
      const l=stiLage(u), x=stiSX(l.ix), y=stiSY(l.iy); if(x<SEITEN_RAND_L||x>W-SEITEN_RAND_R)continue;
      ctx.globalAlpha=Math.max(0,Math.min(1,f.life));
      stiPille(f.txt,x+52*stiKam.z,y-(24+(1-f.life)*14)*stiKam.z-n*stiPx(18),{px:stiPx(f.crit?15:12),col:f.crit?"#ff8a7a":"#f4e6c4"});
      ctx.globalAlpha=1; n++;
    }
  }
  // Stand nach dem Wechsel als schmales Band oben (statt einer Tafel mitten ueber den Laeufern)
  function stiWechselStand(){
    const sw=staffelWechselAnzeige; if(!sw||rennT>=sw.bis)return;
    const text="NACH BEIN "+sw.bein+(sw.fSeite==null?"":" \u00b7 "+VEREIN[sw.fSeite].name+" +"+fmtDauer(sw.fDelta));
    stiPille(text,(SEITEN_RAND_L+W-SEITEN_RAND_R)/2,stiOben()+stiPx(12),{px:stiPx(13),rand:"rgba(240,195,90,.8)"});
  }
  // Was die Kamera gerade zeigt, in einem Wort; der Zeitraffer wird offen angesagt.
  function stiHinweise(){
    const u=LAEUFER.find(x=>x.id===stiKam.werId), px=stiPx(15), y=H-STI.unten-px*.6, mitte=(SEITEN_RAND_L+W-SEITEN_RAND_R)/2;
    const wort={anlauf:"STABWECHSEL",wechsel:"STABWECHSEL",ueberholt:"\u00dcBERHOLT",einlauf:"ZIELEINLAUF"}[stiKam.grund];
    if(wort&&u)stiPille(wort+" \u00b7 "+stiName(u.seite),mitte,y,{px,rand:bahnSeitenFarbe(u.seite)});
    if(stiRaffer()>1)stiPille("ZEITRAFFER "+STI.raffer+"\u00d7",mitte,y-(wort?px*1.7:0),{px,bg:"#f0c35a",col:"#1a1206"});
  }
  function stiZeichnen(){
    stiBereit();
    ctx.save(); ctx.imageSmoothingEnabled=false;
    if(!stiWelt){
      ctx.fillStyle="#0d0605"; ctx.fillRect(0,0,W,H); ctx.fillStyle="#f4e6c4"; ctx.font="700 "+stiPx(28)+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText("Staffel \u00b7 die Bahn wird aufgebaut \u2026",W/2,H/2); ctx.restore(); return;
    }
    sgz.relief=null;
    if(rennT<=0){ stiSiegAb=0; stiPatzer.clear(); stiFuehrung.seite=null; stiFuehrung.neu=null; stiHalt=null; stiGezeigt.clear(); stiKam.werId=null; }
    const jetzt=jetztMs(), dt=Math.min(0.1,Math.max(0,(jetzt-stiBildMs)/1000)); stiBildMs=jetzt;
    teamFeierFarbenLesen();
    stiPatzerFortschreiben();
    const reihe=stiTraeger();
    if(!stiSiegAb&&stiSiegerDa(reihe))stiSiegAb=jetzt;
    if(reihe.length&&rennT>1.5&&!rennFertig.length){
      const s=reihe[0].seite;
      // Wechsel der Fuehrung erst melden, wenn der neue Erste sich merklich geloest hat (kein Flackern bei Gleichstand)
      if(stiFuehrung.seite==null)stiFuehrung.seite=s;
      else if(stiFuehrung.seite!==s&&(reihe.length<2||stiRueckM(reihe[0],reihe[1])>0.6)){ stiFuehrung.seite=s; stiFuehrung.neu=s; stiFuehrung.ab=jetzt; }
    }
    stiKameraSchritt(Math.max(W*0.5,W-40-SEITEN_RAND_L-SEITEN_RAND_R), H-stiOben()-STI.unten);
    stiBoden();
    const Zm=stiKam.z, OFF=SGZ.versatz, dinge=[];
    for(const p of stiWelt.props){ const q=sgzIso(p.x,p.y,p.z), x=stiSX(q[0]), y=stiSY(q[1]); if(x<-170||x>W+170||y<-50||y>H+240)continue; dinge.push({t:p.t,p,x,y}); }
    for(const u of LAEUFER){ const g=stiLage(u); dinge.push({t:g.l.x+g.l.y+OFF[0]+OFF[1],u,l:g.l,x:stiSX(g.ix),y:stiSY(g.iy)}); }
    dinge.sort((a,b)=>a.t-b.t);
    for(const o of dinge){ if(o.p)stiProp(o); else stiFigur(o,dt); }
    stiStaebe();
    zeichneEffekte(1/60);
    teamFeierEffekte(s=>{ const o=LAEUFER.find(l=>l.seite===s&&l.bein===(BA().jeSeite-1)&&l.fertig!=null)||LAEUFER.find(l=>l.seite===s&&l.aktiv); return o?staffelFeierAnker(laeuferXY(o)):null; },{feuerwerkAb:0.50});
    stiSchilder();
    stiTexte();
    stiWechselStand();
    stiHinweise();
    stiUebersicht();
    ctx.restore(); ctx.globalAlpha=1;
  }
  // </hash-aus>
