  // <hash-aus> EISKUNSTLAUF ISO (22.12.): gemalte isometrische Eishalle nach public/mockups/eiskunstlauf-varianten-15-12.html, Basisfassung.
  // Reine Anzeige: liest nur, was stepKuer()/stepBuehne() bereits geschrieben bzw. enthuellt haben (u.vizX/Y, u.vizRolle, u.aktuell, u.runden),
  // kein rr(), kein neues Feld an Teilnehmern (nur WeakMaps). Rechnung, Wertung und Ticker bleiben die alten.
  // Standard ist die NEUE Halle. Zurueck zur alten Ansicht: ?eisiso=0 in der Adresse oder localStorage "olyEisIso"="0" (Sonde eisIsoQa(false)).
  // Nicht gezeigt, weil nicht gerechnet (spaeterer Thread, Mockup A/B): beide Laeufer gleichzeitig im Duell, Kreuzungen, Kufen-Attacke,
  // Jury-Einzelnoten, Saboteur am Bandentor. Die Aufzeichnungs-Wiederholung der alten Ansicht entfaellt (flaches Seitenbild).
  let eisIsoQaWunsch=null;                                              // true/false = Sichtpruefung, null = Schalter lesen
  function eisIsoAktiv(){
    if(disc!=="eiskunstlauf"||typeof KERN_ANSICHTEN==="undefined")return false;
    if(eisIsoQaWunsch!==null)return eisIsoQaWunsch;
    try{
      const q=typeof location!=="undefined"&&/[?&]eisiso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyEisIso")==="0");
    }catch(e){ return true; }
  }

  // Masse in Welteinheiten: die Eisflaeche ist 2*EIX x 2*EIY, Schirm = (T*(gx-gy)/2, T*(gx+gy)/4) wie die Raute in 61-00.
  const EIS=Object.freeze({X:9.5,Y:5,ECKE:2.2,WAND_X:-13,WAND_Y:-8.6,WAND_H:126,T0:76,BANDE:13,TOR:1.1});
  // Kiss-and-Cry, Kampfgericht und Wartende stehen hinter der hinteren Bande.
  const EIS_KISS=Object.freeze({gx:3.4,gy:-6.4});
  const EIS_JURY=Object.freeze({gx:-3.6,gy:-6.5});
  const EIS_WARTE=Object.freeze({gx:-6.2,gy:-6.3});                    // Wartende: hinten links hinter der Bande, naechstes Paar zuerst
  const eisIsoSt={bilder:Object.create(null),gestartet:false,bake:null,schluessel:"",weg:new WeakMap(),sicht:new WeakMap(),kam:null,letzteT:null,stoss:null};

  const eisP=(k,gx,gy,z)=>[k.ex+k.T*(gx-gy)*0.5, k.ey+k.T*(gx+gy)*0.25-(z||0)*k.T/EIS.T0];
  function eisIsoBilderStart(){
    if(eisIsoSt.gestartet)return; eisIsoSt.gestartet=true;
    const q={eis:"../sprites/arena/boden_eis.png",pflaster:"../sprites/arena/boden_pflaster.png",stein:"../sprites/arena/boden_stein.png",
      pub_a:"../sprites/arena/tdm/publikum_sitz_a.png",pub_b:"../sprites/arena/tdm/publikum_sitz_b.png",jubel:"../sprites/arena/tdm/publikum_jubel_a.png",
      kiss:"../sprites/arena/eiskunst/kiss-and-cry.png",jury:"../sprites/arena/showcase/showcase-jurypult.png"};
    for(const n of Object.keys(q)){
      const im=engineBild(q[n]); eisIsoSt.bilder[n]=im;
      const fertig=()=>{ eisIsoSt.bake=null; try{ if(!running&&eisIsoAktiv())draw(); }catch(e){} };
      if(!(im.complete&&im.naturalWidth>0)){ im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  const eisBild=(n)=>{ const im=eisIsoSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // Umriss der Eisflaeche (abgerundetes Rechteck) als Punktfolge in Welteinheiten, `ein` = Abstand nach innen.
  function eisUmriss(ein){
    const X=EIS.X-ein, Y=EIS.Y-ein, r=Math.max(0.2,EIS.ECKE-ein), pts=[];
    const bogen=(cx,cy,a0)=>{ for(let i=0;i<=10;i++){ const a=a0+i/10*Math.PI/2; pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r,Math.cos(a),Math.sin(a)]); } };
    bogen(X-r,Y-r,0); bogen(-X+r,Y-r,Math.PI/2); bogen(-X+r,-Y+r,Math.PI); bogen(X-r,-Y+r,Math.PI*1.5);
    return pts;
  }
  function eisPfad(g,k,pts,z){ g.beginPath(); pts.forEach((p,i)=>{ const s=eisP(k,p[0],p[1],z); i?g.lineTo(s[0],s[1]):g.moveTo(s[0],s[1]); }); g.closePath(); }
  // Bande als Zylindermantel: vorn=true die zur Kamera zeigenden Stuecke (nach den Laeufern), sonst die hinteren.
  function eisBande(g,k,vorn){
    const pts=eisUmriss(0), H0=EIS.BANDE;
    for(let i=0;i<pts.length;i++){
      const a=pts[i], b=pts[(i+1)%pts.length], nx=(a[2]+b[2])/2, ny=(a[3]+b[3])/2;
      if((nx+ny>0.01)!==vorn)continue;
      const a0=eisP(k,a[0],a[1],0), b0=eisP(k,b[0],b[1],0), a1=eisP(k,a[0],a[1],H0), b1=eisP(k,b[0],b[1],H0);
      const tor=a[0]>EIS.X-0.3&&b[0]>EIS.X-0.3&&Math.abs((a[1]+b[1])/2)<EIS.TOR;
      g.beginPath(); g.moveTo(a0[0],a0[1]); g.lineTo(b0[0],b0[1]); g.lineTo(b1[0],b1[1]); g.lineTo(a1[0],a1[1]); g.closePath();
      g.fillStyle=tor?"#3c4459":vorn?(nx>ny?"#8f99ae":"#aeb7ca"):(nx<ny?"#cdd5e4":"#b3bccf"); g.fill(); g.strokeStyle=g.fillStyle; g.lineWidth=1; g.stroke();
      g.strokeStyle="#6b4a2a"; g.lineWidth=2.6*k.T/EIS.T0; g.beginPath(); g.moveTo(a1[0],a1[1]); g.lineTo(b1[0],b1[1]); g.stroke();
    }
    if(vorn){
      // Werbefelder ohne Schrift auf den langen Seiten
      for(let x=-EIS.X+2.4,i=0;x<EIS.X-2.6;x+=2.9,i++){
        const q=[[x,EIS.Y,9],[x+1.6,EIS.Y,9],[x+1.6,EIS.Y,4],[x,EIS.Y,4]].map(p=>eisP(k,p[0],p[1],p[2]));
        g.beginPath(); q.forEach((p,j)=>j?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.fillStyle=i%2?"rgba(240,195,90,.85)":"rgba(90,160,220,.85)"; g.fill();
      }
    }
  }
  // Eisbild in der Bodenebene (Kachelbild in Weltkoordinaten), Linien, Kreise.
  function eisBodenMalen(g,k){
    const flaeche=()=>{ g.save(); g.transform(k.T*0.5,k.T*0.25,-k.T*0.5,k.T*0.25,k.ex,k.ey); };
    // Halle: Pflaster ueber die ganze Grundflaeche bis zu den Waenden
    const x0=EIS.WAND_X, y0=EIS.WAND_Y, x1=EIS.X+12, y1=EIS.Y+12;
    flaeche(); g.beginPath(); g.rect(x0,y0,x1-x0,y1-y0); g.clip();
    const pf=eisBild("pflaster");
    if(pf){ const s=1.4/pf.naturalWidth; g.scale(s,s); g.fillStyle=g.createPattern(pf,"repeat"); g.fillRect(x0/s,y0/s,(x1-x0)/s,(y1-y0)/s); g.scale(1/s,1/s); }
    else { g.fillStyle="#3a3f4e"; g.fillRect(x0,y0,x1-x0,y1-y0); }
    g.fillStyle="rgba(14,22,40,.66)"; g.fillRect(x0,y0,x1-x0,y1-y0); g.restore();
    // Eis
    const um=eisUmriss(0);
    g.save(); eisPfad(g,k,um,0); g.clip();
    g.fillStyle="#cfe4f2"; g.fillRect(0,0,9000,9000);
    const ei=eisBild("eis");
    if(ei){ flaeche(); const s=2.4/ei.naturalWidth; g.scale(s,s); g.fillStyle=g.createPattern(ei,"repeat"); g.fillRect(-EIS.X/s,-EIS.Y/s,2*EIS.X/s,2*EIS.Y/s); g.restore(); }
    flaeche();
    g.fillStyle="rgba(160,208,244,.34)"; g.fillRect(-EIS.X,-EIS.Y,2*EIS.X,2*EIS.Y);
    const sh=g.createLinearGradient(-EIS.X,-EIS.Y,EIS.X,EIS.Y); sh.addColorStop(0,"rgba(255,255,255,.26)"); sh.addColorStop(0.5,"rgba(255,255,255,0)"); sh.addColorStop(1,"rgba(255,255,255,.14)"); g.fillStyle=sh; g.fillRect(-EIS.X,-EIS.Y,2*EIS.X,2*EIS.Y);
    g.lineWidth=0.14; g.strokeStyle="rgba(210,70,70,.45)"; g.beginPath(); g.moveTo(0,-EIS.Y); g.lineTo(0,EIS.Y); g.stroke();
    g.strokeStyle="rgba(70,110,200,.45)"; g.beginPath(); g.arc(0,0,2.3,0,6.2832); g.stroke();
    for(const cx of [-5.6,5.6]){ g.beginPath(); g.arc(cx,0,1.6,0,6.2832); g.stroke(); }
    g.restore(); g.restore();
  }
  // Waende hinten links und hinten rechts, mit Fenstern, Wimpeln, Bannern in Vereinsfarbe.
  function eisWaende(g,k,farben){
    const WH=EIS.WAND_H, stein=eisBild("stein");
    const wand=(seite)=>{                                               // 0 = entlang x (rechts hinten), 1 = entlang y (links hinten)
      const von=seite?EIS.WAND_Y:EIS.WAND_X, bis=seite?EIS.Y+12:EIS.X+12, n=bis-von;
      const o=seite?eisP(k,EIS.WAND_X,von,0):eisP(k,von,EIS.WAND_Y,0), s=seite?-1:1, ppu=16;
      g.save(); g.setTransform(1,0,0,1,0,0); g.transform(s*k.T*0.5/ppu,k.T*0.25/ppu,0,-k.T/EIS.T0,o[0],o[1]);
      g.beginPath(); g.rect(0,0,n*ppu,WH); g.clip();
      g.fillStyle="#2a3147"; g.fillRect(0,0,n*ppu,WH);
      if(stein){ g.fillStyle=g.createPattern(stein,"repeat"); g.fillRect(0,0,n*ppu,WH); }
      g.fillStyle=seite?"rgba(8,14,30,.74)":"rgba(10,18,36,.66)"; g.fillRect(0,0,n*ppu,WH);
      g.fillStyle="#3b4a64"; g.fillRect(0,WH-26,n*ppu,3); g.fillStyle="#1b2233"; g.fillRect(0,WH-23,n*ppu,23); g.fillStyle="#141a28"; g.fillRect(0,0,n*ppu,6);
      const wx=(u)=>(u-von)*ppu;
      if(seite){
        for(let u=von+2.2;u<bis-2;u+=4.4){ g.fillStyle="#0e1420"; g.fillRect(wx(u),42,2*ppu,54); g.fillStyle="rgba(170,214,255,.72)"; g.fillRect(wx(u)+3,45,2*ppu-6,48); g.fillStyle="#161d2a"; g.fillRect(wx(u)+ppu-2,45,4,48); g.fillRect(wx(u)+3,68,2*ppu-6,3); }
      } else {
        for(let u=von+1;u<bis-1;u+=0.9){ const c=["#f0c35a","#9ad0ff","#ff8a8a","#bde08a"][((Math.floor(u/0.9)%4)+4)%4]; g.fillStyle=c; g.beginPath(); g.moveTo(wx(u),WH-30); g.lineTo(wx(u+0.7),WH-30); g.lineTo(wx(u+0.35),WH-52); g.fill(); }
        g.strokeStyle="rgba(244,230,196,.5)"; g.lineWidth=2; g.beginPath(); g.moveTo(wx(von+1),WH-30); g.lineTo(wx(bis-1),WH-30); g.stroke();
      }
      const banner=(u,c)=>{ g.fillStyle=c; g.fillRect(wx(u),26,1.5*ppu,48); g.beginPath(); g.moveTo(wx(u),26); g.lineTo(wx(u)+0.75*ppu,14); g.lineTo(wx(u)+1.5*ppu,26); g.fill(); g.fillStyle="rgba(255,255,255,.34)"; g.fillRect(wx(u)+0.5*ppu,44,0.5*ppu,10); };
      if(seite===1){ banner(-6.4,farben[0]); banner(1.8,farben[0]); } else { banner(-9.5,farben[1]); banner(7.2,farben[1]); }
      g.restore();
    };
    wand(1); wand(0);
  }
  // Standbild der Halle (ohne Publikum): einmal je Bildsatz und Farben gebacken, in T0-Massstab; die Kamera skaliert es nur.
  const EIS_BAKE=Object.freeze({minX:-1280,minY:-590,b:2560,h:1520});   // Ausschnitt um den Weltursprung in T0-Punkten
  function eisBacken(farben){
    const c=document.createElement("canvas"); c.width=EIS_BAKE.b; c.height=EIS_BAKE.h;
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    g.fillStyle="#090b12"; g.fillRect(0,0,c.width,c.height);
    const k={T:EIS.T0,ex:-EIS_BAKE.minX,ey:-EIS_BAKE.minY};
    eisBodenMalen(g,k);
    g.save(); eisWaende(g,k,farben); g.restore();
    eisBande(g,k,false);
    return c;
  }

  // ---------------- Lage: wo steht jede Figur (Welteinheiten), ruhig nachgefuehrt ----------------
  const eisKlemm=(v,a,b)=>v<a?a:v>b?b:v;
  const eisElement=(i)=>KUER_ELEMENTE[i]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
  function eisLage(){
    const gruppen=kuerStartliste(); if(!gruppen.length)return null;
    const aktivB=kuerAktiverBesuch(kuerBesuchsliste()), aktiv=kuerAktiveGruppe(gruppen), B=kuerBahn();
    const roh=new Map();
    TEILNEHMER.forEach((u,i)=>{
      const gi=gruppen.findIndex(g=>g.includes(u)), rolle=u.vizRolle||(gi===aktiv?"kuer":"warte");
      const partnerDrin=gruppen[gi]&&gruppen[gi].length>1, seite=partnerDrin?(gruppen[gi][0]===u?-1:1):0;
      let gx,gy;
      if(rolle==="kuer"&&u.vizX!=null){
        gx=eisKlemm((u.vizX-B.cx)/B.ax*5.6,-8.6,10.6); gy=eisKlemm((u.vizY-B.cy)/B.ay*3.1,-4.2,4.2);
      } else if(rolle==="kiss"){
        gx=EIS_KISS.gx+seite*0.55; gy=EIS_KISS.gy+0.25;
      } else if(rolle==="weg"){                                        // geht von der Bank nach rechts und blendet aus
        gx=EIS_KISS.gx+2.6+seite*0.55; gy=EIS_KISS.gy+0.25;
      } else {
        const slot=Math.min(4,Math.max(0,(u.vizGrp!=null?u.vizGrp:gi)-aktivB-1));
        gx=EIS_WARTE.gx-slot*1.5+seite*0.42; gy=EIS_WARTE.gy-seite*0.2;
      }
      roh.set(u,{u,gi,rolle,gx,gy,seite});
    });
    // Paar auf dem Eis im Bild etwas auseinander (Figuren sind breit), Schwerpunkt bleibt
    for(const grp of gruppen){
      if(grp.length<2)continue;
      const a=roh.get(grp[0]), b=roh.get(grp[1]); if(!a||!b||a.rolle!=="kuer")continue;
      const mx=(a.gx+b.gx)/2, my=(a.gy+b.gy)/2;
      for(const e of [a,b]){ e.gx=mx+(e.gx-mx)*1.45; e.gy=my+(e.gy-my)*1.45; }
      // Schirm-Abstand quer ist (gx-gy): mindestens eine Figurenbreite, sonst verdecken sie sich
      const quer=(b.gx-a.gx)-(b.gy-a.gy), soll=2.2;
      if(Math.abs(quer)<soll){ const d=(soll-Math.abs(quer))/4*(quer<0?-1:1); a.gx-=d; a.gy+=d; b.gx+=d; b.gy-=d; }
    }
    return {gruppen,aktiv,aktivB,liste:[...roh.values()]};
  }
  // Nachfuehrung je Figur: hoechstens 8 Einheiten je Sekunde (Bahntempo der Rechnung ist darunter), Sprung nach Zeitsprung.
  function eisWeg(e){
    const u=e.u; let s=eisIsoSt.weg.get(u);
    if(!s||buehneT<s.t||buehneT-s.t>1.2){ s={gx:e.gx,gy:e.gy,t:buehneT,vx:0,vy:0,spur:[],akt:u.aktuell,el:-9}; eisIsoSt.weg.set(u,s); return s; }
    const dt=buehneT-s.t; s.t=buehneT;
    if(dt>0){
      const dx=e.gx-s.gx, dy=e.gy-s.gy, d=Math.hypot(dx,dy), schritt=Math.min(d,8*dt);
      if(d>1e-4){ s.gx+=dx/d*schritt; s.gy+=dy/d*schritt; }
      const mx=d>0.02?dx/d*schritt/dt:0, my=d>0.02?dy/d*schritt/dt:0, a=Math.min(1,dt*7);
      s.vx+=(mx-s.vx)*a; s.vy+=(my-s.vy)*a;
    }
    if(e.rolle==="kuer"){
      const l=s.spur[s.spur.length-1];
      if(!l||Math.hypot(l[0]-s.gx,l[1]-s.gy)>0.12){ s.spur.push([s.gx,s.gy,buehneT]); if(s.spur.length>90)s.spur.shift(); }
      while(s.spur.length&&buehneT-s.spur[0][2]>5)s.spur.shift();
    } else s.spur.length=0;
    // Neues Element enthuellt: Uhr fuer die Bewegung dieses Elements
    if(u.aktuell!==s.akt){ s.akt=u.aktuell; s.el=buehneT; }
    return s;
  }
  const EIS_DAUER=Object.freeze({sprung:0.8,pirouette:0.85,schritte:0.8,choreo:0.8,sturz:1.15});
  // Was die Figur gerade tut: aus dem zuletzt enthuellten Durchgang (reine Ablesung).
  function eisTat(e,s){
    const u=e.u; if(e.rolle!=="kuer"||u.aktuell<0)return null;
    const zug=u.runden[u.aktuell]; if(!zug)return null;
    const el=eisElement(u.aktuell), fehl=zug.ereignis===BB().failWort;
    const art=fehl&&el.typ==="sprung"&&!zug.knapp?"sturz":el.typ;
    const q=(buehneT-s.el)/EIS_DAUER[art];
    if(q<0||q>=1)return {art,el,zug,fehl,q:1,aus:true};
    return {art,el,zug,fehl,q,aus:false};
  }
  function eisSichtFigur(u,blick,pose){
    let s=eisIsoSt.sicht.get(u); if(!s){ s=Object.create(u); eisIsoSt.sicht.set(u,s); }
    s.vx=blick===1?-2.9:blick===3?2.9:0; s.vy=blick===2?2.9:blick===0?-2.9:0; s.down=false; s.lunge=0;                          // keine Angriffspose: sie zeigt Waffen
    s.vizSturz=!!(pose&&pose.sturz); s.vizAniPhase=0; s.vizArt=null; s.tgt=null;
    return s;
  }
  // Eine Figur an ihrem Fusspunkt zeichnen: Schatten, Sprunghoehe, Drehung, Sturz.
  function eisFigur(k,e,s,farbe){
    const u=e.u, tat=eisTat(e,s), p=eisP(k,s.gx,s.gy,0), px=p[0], py=p[1], fig=k.T*0.0205*(e.rolle==="warte"?0.82:1);
    const bildX=(s.vx-s.vy)*0.5, bildY=(s.vx+s.vy)*0.25, geht=Math.hypot(s.vx,s.vy)>0.5;
    let blick=geht?blickAusWinkel(u,bildX,bildY):2;
    let hoch=0, kipp=0, rutsch=0;
    const pose={};
    const sprungZyklus=[2,1,0,3];
    if(tat&&!tat.aus){
      if(tat.art==="sprung"){
        hoch=Math.sin(Math.PI*tat.q)*46*(tat.fehl?0.55:1);
        if(tat.q>0.12&&tat.q<0.82)blick=sprungZyklus[Math.floor(tat.q*14)%4];
      } else if(tat.art==="pirouette"){
        blick=sprungZyklus[Math.floor(buehneT*11+u.id)%4];
      } else if(tat.art==="choreo"){
        hoch=Math.abs(Math.sin(tat.q*Math.PI*3))*7;
      } else if(tat.art==="schritte"){
        rutsch=Math.sin(tat.q*Math.PI*4)*8;
      } else if(tat.art==="sturz"){
        kipp=Math.min(1,tat.q/0.18)*(tat.q>0.86?1-(tat.q-0.86)/0.14:1); pose.sturz=true;
        rutsch=(1-Math.pow(1-Math.min(1,tat.q/0.45),2))*26*(bildX<0?-1:1);
      }
      if(tat.fehl&&tat.art!=="sturz")kipp=Math.sin(Math.PI*Math.min(1,tat.q/0.8))*0.22;
    }
    const alpha=e.rolle==="weg"?(u.vizAus==null?1:u.vizAus):1;
    ctx.save(); ctx.globalAlpha=alpha;
    const sr=17*fig*(1-hoch/120);
    ctx.fillStyle="rgba(12,30,50,.32)"; ctx.beginPath(); ctx.ellipse(px+rutsch,py,sr,sr*0.45,0,0,6.2832); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2.4; ctx.beginPath(); ctx.ellipse(px+rutsch,py,20*fig,9.5*fig,0,0,6.2832); ctx.stroke();
    const sicht=eisSichtFigur(u,blick,pose);
    ctx.translate(px+rutsch,py-hoch*k.T/EIS.T0);
    if(kipp){ const richtung=bildX<0?-1:1; ctx.translate(0,-6*fig); ctx.rotate(richtung*kipp*(tat&&tat.art==="sturz"?1.4:1)); ctx.translate(0,6*fig); }
    ctx.scale(fig,fig);
    zeichneSprite(ctx,sicht,0,-19,true);
    ctx.restore();
    // Eissplitter bei Landung, Pirouette, Sturz
    if(tat&&!tat.aus){
      if(tat.art==="pirouette"){
        ctx.save(); ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=1.6;
        for(let i=0;i<2;i++){ const r=(14+((buehneT*1.8+i*0.5)%1)*16)*fig; ctx.globalAlpha=1-((buehneT*1.8+i*0.5)%1); ctx.beginPath(); ctx.ellipse(px,py,r,r*0.45,0,0,6.2832); ctx.stroke(); }
        ctx.restore();
        zeichneEisstaub(px,py,u.id+7);
      } else if(tat.art==="sprung"&&!tat.fehl&&tat.q>0.8){ zeichneEisstaub(px,py,u.id); eisStern(px,py-6,(1-tat.q)*60,"rgba(255,240,180,.95)"); }
      else if(tat.art==="sturz"){
        ctx.save(); ctx.globalAlpha=Math.max(0,1-tat.q);
        ctx.fillStyle="#f4fbff";
        for(let i=0;i<12;i++){ const a=i*0.53, r=(8+tat.q*46)*fig*(0.7+(i%3)*0.2); ctx.fillRect(px+rutsch+Math.cos(a)*r,py+Math.sin(a)*r*0.45-Math.sin(Math.PI*tat.q)*10,3,3); }
        ctx.restore();
      }
    }
    return {px:px+rutsch,py,hoch:hoch*k.T/EIS.T0,fig,tat,alpha};
  }
  function eisStern(x,y,r,farbe){
    if(r<=0.5)return;
    ctx.save(); ctx.fillStyle=farbe; ctx.beginPath();
    for(let i=0;i<10;i++){ const a=i*Math.PI/5, rr=i%2?r*0.4:r; ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*0.7); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  // ---------------- Publikum, Kampfgericht, Kiss-and-Cry ----------------
  function eisPublikum(k,jubel,vorn){
    const a=eisBild(jubel?"jubel":"pub_a"), b=eisBild(jubel?"jubel":"pub_b"); if(!a||!b)return;
    const s=1.15*k.T/EIS.T0;
    const eins=(gx,gy,i,al)=>{ const im=i%2?a:b, p=eisP(k,gx,gy,0), w=im.naturalWidth*s, h=im.naturalHeight*s; if(p[0]<-w||p[0]>W+w||p[1]<-10||p[1]>H+h)return; ctx.globalAlpha=al; ctx.drawImage(im,p[0]-w/2,p[1]-h+(jubel?Math.sin(buehneT*9+i*2)*2:0),w,h); ctx.globalAlpha=1; };
    if(vorn){
      for(let i=0;i<9;i++)eins(-9+i*2.25,EIS.Y+2.4,i,0.82);
    } else {
      for(const [reihe,z] of [[EIS.WAND_Y+0.8,0],[EIS.WAND_Y+1.9,1]])for(let i=0;i<13;i++){
        const gx=-11+i*1.75+z*0.6; if(z&&gx<EIS_JURY.gx+2.1)continue; if(Math.abs(gx-EIS_KISS.gx)<1.9&&z)continue;
        eins(gx,reihe,i+z,0.9);
      }
      for(let i=0;i<9;i++)eins(EIS.WAND_X+1.2,-6+i*1.6,i,0.8);
    }
  }
  function eisKissBank(k){
    const im=eisBild("kiss"), p=eisP(k,EIS_KISS.gx,EIS_KISS.gy,0), s=1.6*k.T/EIS.T0;
    if(im)ctx.drawImage(im,p[0]-im.naturalWidth*s/2,p[1]-im.naturalHeight*s*0.66,im.naturalWidth*s,im.naturalHeight*s);
  }
  function eisJuryPult(k){
    const im=eisBild("jury"), p=eisP(k,EIS_JURY.gx,EIS_JURY.gy,0), s=1.05*k.T/EIS.T0;
    if(im)ctx.drawImage(im,p[0]-im.naturalWidth*s/2,p[1]-im.naturalHeight*s*0.82,im.naturalWidth*s,im.naturalHeight*s);
  }

  // ---------------- Schilder und Tafeln (Schirm) ----------------
  function eisText(txt,x,y,px,farbe,ausrichtung,fett){
    ctx.font=(fett?"700 ":"600 ")+px+"px 'Barlow Condensed',sans-serif"; ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle";
    ctx.lineJoin="round"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,16,.9)"; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function eisKasten(x,y,b,h,rand){
    ctx.fillStyle="rgba(12,16,24,.88)"; ctx.fillRect(x,y,b,h); ctx.strokeStyle=rand||"rgba(214,172,54,.6)"; ctx.lineWidth=1; ctx.strokeRect(x+0.5,y+0.5,b-1,h-1);
  }
  // Freie Flaeche zwischen den Spielerleisten der App (und der Zwischenstand-Tafel links).
  function eisFrei(){
    const l=Math.max(SEITEN_RAND_L+6,W*0.29), r=W-Math.max(SEITEN_RAND_R+6,10);
    return r-l>300?{l,r}:{l:Math.max(SEITEN_RAND_L,8),r:W-Math.max(SEITEN_RAND_R,8)};
  }
  // Kamera: folgt dem laufenden Paar, faehrt beim Sturz und Sprung naeher, zum Anfang und Ende weit.
  function eisKamera(L,orte){
    const frei=eisFrei(), mitte=(frei.l+frei.r)/2;
    let T, zx=0, zy=0;
    const lauf=orte.filter(o=>o.e.rolle==="kuer");
    const sturz=lauf.find(o=>o.tat&&o.tat.art==="sturz"&&!o.tat.aus)||null;
    const total=done||!lauf.length||(buehneZeiger<=0);
    if(total){
      T=Math.min((frei.r-frei.l)/15.6,(H-70)/7.6,58); zx=0.4; zy=-0.8;
    } else {
      zx=lauf.reduce((a,o)=>a+o.s.gx,0)/lauf.length; zy=lauf.reduce((a,o)=>a+o.s.gy,0)/lauf.length;
      let abstand=0; for(const a of lauf)for(const b of lauf)abstand=Math.max(abstand,Math.hypot(a.s.gx-b.s.gx,a.s.gy-b.s.gy));
      T=Math.max(52,Math.min(84,(frei.r-frei.l)/(6+abstand*1.15)));
      if(sturz){ zx=sturz.s.gx; zy=sturz.s.gy; T=Math.min(96,T*1.2); eisIsoSt.stoss={t:buehneT,gx:zx,gy:zy,T}; }
      else if(eisIsoSt.stoss&&buehneT-eisIsoSt.stoss.t<0.5&&buehneT>=eisIsoSt.stoss.t){ zx=eisIsoSt.stoss.gx; zy=eisIsoSt.stoss.gy; T=eisIsoSt.stoss.T; }
      zx=eisKlemm(zx,-5.5,6.5); zy=eisKlemm(zy,-2.6,2.2);
    }
    let c=eisIsoSt.kam;
    if(!c||buehneT<c.t||buehneT-c.t>1.2)c=eisIsoSt.kam={x:zx,y:zy,T,t:buehneT};
    else{ const dt=buehneT-c.t, a=1-Math.exp(-3.2*dt), az=1-Math.exp(-(T<c.T?3.5:2.4)*dt); c.x+=(zx-c.x)*a; c.y+=(zy-c.y)*a; c.T+=(T-c.T)*az; c.t=buehneT; }
    const ex=mitte-c.T*(c.x-c.y)*0.5, ey=H*(total?0.54:0.62)-c.T*(c.x+c.y)*0.25;
    return {T:c.T,ex,ey,frei,mitte};
  }
  function eisSpuren(k,orte){
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.save(); eisPfad(ctx,k,eisUmriss(0.05),0); ctx.clip();
    for(const o of orte){
      const sp=o.s.spur; if(sp.length<2)continue;
      for(const [farbe,breite,dy] of [["rgba(255,255,255,.9)",2.4,0],[o.farbe,1.4,4]]){
        ctx.strokeStyle=farbe; ctx.lineWidth=breite*k.T/EIS.T0;
        for(let i=1;i<sp.length;i++){
          const alter=(buehneT-sp[i][2])/5; if(alter>=1)continue;
          const a=eisP(k,sp[i-1][0],sp[i-1][1],0), b=eisP(k,sp[i][0],sp[i][1],0);
          ctx.globalAlpha=(1-alter)*0.8; ctx.beginPath(); ctx.moveTo(a[0],a[1]+dy); ctx.lineTo(b[0],b[1]+dy); ctx.stroke();
        }
      }
    }
    ctx.restore(); ctx.restore();
  }
  // Sturzstellen bleiben als gekreuzte Kratzer liegen, solange das Paar laeuft (wie die alte Ansicht).
  function eisKratzer(k,orte){
    const B=kuerBahn();
    ctx.save(); ctx.strokeStyle="rgba(80,110,140,.55)"; ctx.lineWidth=1.6;
    for(const o of orte){
      if(o.e.rolle!=="kuer"||!o.e.u.vizEisMarken)continue;
      for(const m of o.e.u.vizEisMarken){
        const p=eisP(k,eisKlemm((m.x-B.cx)/B.ax*5.6,-8.6,9),eisKlemm((m.y-16-B.cy)/B.ay*3.1,-4.2,4.2),0);
        ctx.beginPath(); ctx.moveTo(p[0]-6,p[1]-3); ctx.lineTo(p[0]+6,p[1]+3); ctx.moveTo(p[0]+6,p[1]-3); ctx.lineTo(p[0]-6,p[1]+3); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // Fuehrung: Teamsumme der bisher enthuellten Punkte (dieselbe Summe wie im HUD-Stand).
  function eisStand(){
    let h=0,g=0; for(const u of TEILNEHMER){ if(u.side===0)h+=u.summe||0; else g+=u.summe||0; }
    return {h,g,d:h-g};
  }
  function eisFuehrungsBanner(k,farben){
    const s=eisStand(); if(!s.h&&!s.g)return;
    const namen=eisTeamKurz();
    const txt=s.d===0?"Gleichstand "+s.h+" : "+s.g:(done?namen[s.d>0?0:1]+" gewinnt · +"+Math.abs(s.d):namen[s.d>0?0:1]+" führt · +"+Math.abs(s.d));
    ctx.font="700 17px 'RaniraSeason',Georgia,serif";
    const b=Math.max(180,ctx.measureText(txt).width+34), x=k.mitte-b/2, y=62;
    eisKasten(x,y,b,26,s.d===0?"rgba(214,172,54,.6)":farben[s.d>0?0:1]);
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="#f4e6c4"; ctx.fillText(txt,k.mitte,y+14);
    // Balken: Anteil Heim gegen Gast
    const gesamt=s.h+s.g; ctx.fillStyle=farben[0]; ctx.fillRect(x,y+27,b*(s.h/gesamt),4); ctx.fillStyle=farben[1]; ctx.fillRect(x+b*(s.h/gesamt),y+27,b*(s.g/gesamt),4);
  }
  function eisTeamKurz(){ return [0,1].map(i=>(typeof VEREIN!=="undefined"&&VEREIN[i]&&VEREIN[i].name)||(i?"Gast":"Heim")); }
  // Elementzeile unten: was gerade gelaufen wurde, je Partner mit Ausgang und Punkten.
  function eisElementZeile(k,orte,farben){
    const lauf=orte.filter(o=>o.e.rolle==="kuer"&&o.e.u.aktuell>=0); if(!lauf.length||done)return;
    const idx=Math.max(...lauf.map(o=>o.e.u.aktuell)), el=eisElement(idx), art=BB();
    const teile=lauf.map(o=>{
      const u=o.e.u, z=u.runden[u.aktuell]; if(!z||u.aktuell!==idx)return null;
      const fehl=z.ereignis===art.failWort, e=eisElement(u.aktuell);
      const wort=fehl?(e.typ==="sprung"?(z.knapp?"unterdreht":"STURZ"):e.typ==="pirouette"?"wackelt":"stolpert"):(e.typ==="sprung"?"gelandet":"sauber");
      return {name:String(u.n).split(" ")[0],wort,punkte:z.punkte,fehl,farbe:farben[u.side]};
    }).filter(Boolean);
    if(!teile.length)return;
    const kopf=el.name+"  ·  Element "+(idx+1)+"/"+art.rundenN;
    const zeile=teile.map(t=>t.name+" "+t.wort+" +"+t.punkte);
    ctx.font="700 16px 'RaniraSeason',Georgia,serif"; const bk=ctx.measureText(kopf).width;
    ctx.font="600 14px 'Barlow Condensed',sans-serif"; const bz=zeile.reduce((a,t)=>a+ctx.measureText(t).width+26,0);
    const b=Math.max(bk,bz)+36, x=k.mitte-b/2, y=H-56;
    eisKasten(x,y,b,46,teile.some(t=>t.wort==="STURZ")?"#e0605a":undefined);
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="700 16px 'RaniraSeason',Georgia,serif"; ctx.fillStyle="#f4e6c4"; ctx.fillText(kopf,k.mitte,y+14);
    let cx=k.mitte-bz/2;
    ctx.font="600 14px 'Barlow Condensed',sans-serif";
    teile.forEach((t,i)=>{
      const w=ctx.measureText(zeile[i]).width;
      ctx.fillStyle=t.farbe; ctx.fillRect(cx+4,y+26,4,13);
      ctx.fillStyle=t.wort==="STURZ"?"#ff7a70":t.fehl?"#f0c35a":"#dfe9f4"; ctx.textAlign="left"; ctx.fillText(zeile[i],cx+13,y+33);
      cx+=w+26;
    });
  }
  // Kiss-and-Cry-Tafel: dieselben drei Stufen wie in der alten Ansicht (Wertung folgt, Gesamt und Stuerze, Platz).
  function eisKissTafel(k,L,farben){
    const grp=L.gruppen.find(g=>g[0]&&g[0].vizRolle==="kiss"); if(!grp||done)return;
    const t=grp[0].vizKissT||0, pkt=grp.reduce((a,u)=>a+(u.summe||0),0), art=BB();
    const namen=grp.map(u=>String(u.n).split(" ")[0]).join(" & ");
    const b=190, h=50, x=Math.min(W-Math.max(SEITEN_RAND_R,0)-b-8,k.frei.r-b), y=100;   // unter dem Fuehrungsschild
    eisKasten(x,y,b,h,farben[grp[0].side]);
    ctx.textBaseline="middle"; ctx.textAlign="left";
    ctx.font="700 11px 'RaniraSeason',Georgia,serif"; ctx.fillStyle="#d6ac36"; ctx.fillText("KISS & CRY",x+9,y+11);
    ctx.font="600 13px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#e7edf6"; ctx.fillText(namen,x+9,y+25);
    if(t<1.2){ ctx.fillStyle="#d6ac36"; ctx.fillText("Wertung folgt …",x+9,y+40); }
    else if(t<3){
      const st=grp.reduce((a,u)=>a+u.runden.slice(0,u.aktuell+1).filter((r,i)=>r&&r.ereignis===art.failWort&&!r.knapp&&eisElement(i).typ==="sprung").length,0);
      ctx.fillStyle="#f2d75a"; ctx.fillText("Gesamt "+pkt,x+9,y+40); ctx.textAlign="right"; ctx.fillStyle="#d08a8a"; ctx.fillText("Stürze "+st,x+b-9,y+40);
    } else {
      const platz=kuerZwischenstandZeilen(L.gruppen,L.aktiv).filter(z=>z.gelaufen).findIndex(z=>z.grp===grp||z.grp[0]===grp[0])+1;
      ctx.fillStyle="#f2d75a"; ctx.fillText("Gesamt "+pkt,x+9,y+40); ctx.textAlign="right"; ctx.fillStyle=farben[grp[0].side]; ctx.font="700 16px 'RaniraSeason',Georgia,serif"; ctx.fillText(platz>0?"PLATZ "+platz:"–",x+b-9,y+38);
    }
  }
  // Kampfgericht: die Punktzahl des zuletzt enthuellten Elements steigt als Tafel ueber dem Pult auf.
  function eisJuryTafel(k){
    const u=buehneQueue[buehneZeiger-1]; if(!u||done)return;
    const z=u.aktuell>=0&&u.runden[u.aktuell]; if(!z)return;
    const s=eisIsoSt.weg.get(u), alter=s?buehneT-s.el:9; if(alter<0||alter>1.4)return;
    const p=eisP(k,EIS_JURY.gx,EIS_JURY.gy,0), f=k.T/EIS.T0, y=p[1]-(76+Math.min(1,alter/0.2)*12)*f;
    if(y<8||p[0]<0||p[0]>W)return;
    ctx.globalAlpha=Math.max(0,Math.min(1,(1.4-alter)*3));
    eisKasten(p[0]-26,y-13,52,26);
    eisText("+"+z.punkte,p[0],y+1,18,z.ereignis===BB().failWort?"#ff9c92":"#f2d75a","center",true);
    ctx.globalAlpha=1;
  }

  function eisIsoBoden(){
    if(!eiskunstlaufPublikumAn){ tonLoopStart("eiskunstlauf"); eiskunstlaufPublikumAn=true; }
    ctx.fillStyle="#090b12"; ctx.fillRect(0,0,W,H);
  }
  function eisIsoZeichnen(art){
    eisIsoBilderStart();
    const L=eisLage(); if(!L)return;
    const farben=[css("--home"),css("--away")];
    const schluessel=farben.join("|")+"|"+Object.keys(eisIsoSt.bilder).filter(n=>eisBild(n)).length;
    if(!eisIsoSt.bake||eisIsoSt.schluessel!==schluessel){ eisIsoSt.bake=eisBacken(farben); eisIsoSt.schluessel=schluessel; }
    // Positionen nachfuehren (erst alle, dann die Kamera)
    const orte=L.liste.filter(e=>!(e.rolle==="weg"&&(done||(e.u.vizAus==null?1:e.u.vizAus)<=0.02))).map(e=>{ const s=eisWeg(e); return {e,s,farbe:farben[e.u.side],tat:eisTat(e,s)}; });
    const k=eisKamera(L,orte);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    const f=k.T/EIS.T0;
    ctx.drawImage(eisIsoSt.bake,k.ex+EIS_BAKE.minX*f,k.ey+EIS_BAKE.minY*f,EIS_BAKE.b*f,EIS_BAKE.h*f);
    // Bandenlicht in der Farbe des fuehrenden Teams
    const st=eisStand();
    if(st.d!==0){ const seite=st.d>0?0:1; if(eisBandeSide!==seite){ eisBandeSide=seite; eisBandeSeit=buehneT; }
      const voll=eisKlemm(1-(buehneT-eisBandeSeit)/1.4,0,1); ctx.globalAlpha=0.35+0.6*voll; ctx.strokeStyle=farben[seite]; ctx.lineWidth=4.5*f; eisPfad(ctx,k,eisUmriss(0.12),0); ctx.stroke(); ctx.globalAlpha=1; }
    const jubel=!!eisIsoSt.stoss&&buehneT-eisIsoSt.stoss.t<1.6&&buehneT>=eisIsoSt.stoss.t;
    eisPublikum(k,done||jubel,false);
    eisJuryPult(k); eisKissBank(k);
    eisSpuren(k,orte); eisKratzer(k,orte);
    // Figuren hinter den Kulissen (Kiss-and-Cry), auf dem Eis, dann vordere Bande, dann die Wartenden draussen
    const tiefe=(o)=>o.s.gx+o.s.gy;
    const sortiert=orte.slice().sort((a,b)=>tiefe(a)-tiefe(b));
    const draussen=(o)=>o.s.gx>EIS.X+0.2||o.s.gy>EIS.Y;                 // vor der vorderen Bande
    const gemalt=[];
    for(const o of sortiert)if(!draussen(o))gemalt.push({o,m:eisFigur(k,o.e,o.s,o.farbe)});
    eisBande(ctx,k,true);
    for(const o of sortiert)if(draussen(o))gemalt.push({o,m:eisFigur(k,o.e,o.s,o.farbe)});
    eisPublikum(k,done||jubel,true);
    // Schilder unter den Fuessen: Kuerzel, beim laufenden Paar mit Punkten
    for(const {o,m} of gemalt){
      const u=o.e.u, lauf=o.e.rolle==="kuer";
      if(o.e.rolle==="warte"){ eisText(kernKuerzel(u),m.px,m.py+13*m.fig,11,o.farbe,"center",true); continue; }
      const txt=kernKuerzel(u)+(lauf||o.e.rolle==="kiss"?"  "+(u.summe||0):"");
      ctx.globalAlpha=m.alpha; ctx.font="700 14px 'Barlow Condensed',sans-serif";
      const w=ctx.measureText(txt).width+12, y=m.py+17*m.fig;
      ctx.fillStyle=o.farbe; ctx.fillRect(m.px-w/2,y-8,w,16); ctx.strokeStyle="rgba(8,11,17,.92)"; ctx.lineWidth=1.4; ctx.strokeRect(m.px-w/2,y-8,w,16);
      ctx.fillStyle="#0b0f17"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,m.px,y+0.5); ctx.globalAlpha=1;
    }
    // Ausrufe ueber den laufenden Figuren: Element-Kuerzel und Punkte
    // je Figur nur der neueste Ausruf, sonst liegen zwei Zahlen uebereinander
    const neueste=new Map(); for(const fl of floats)if(fl._teilnehmer!=null)neueste.set(fl._teilnehmer,fl);
    for(const fl of neueste.values()){
      const g=gemalt.find(x=>x.o.e.u.id===fl._teilnehmer&&x.o.e.rolle==="kuer"); if(!g)continue;
      const sturz=!!(g.m.tat&&g.m.tat.art==="sturz");
      ctx.globalAlpha=Math.max(0,Math.min(1,fl.life*1.6));
      const fy=Math.max(98,g.m.py-g.m.hoch-68*g.m.fig-Math.max(0,1-fl.life)*18);
      eisText(sturz?"STURZ  +"+g.o.e.u.runden[g.o.e.u.aktuell].punkte:fl.txt,g.m.px+g.o.e.seite*16,fy,sturz?22:18,sturz?"#ff7a70":fl.crit?"#9af0b0":"#f4f8ff","center",true);
      ctx.globalAlpha=1;
    }
    eisJuryTafel(k);
    ctx.restore();
    // Tafeln im Schirm: Zwischenstand (Startliste), Fuehrung, Element, Kiss-and-Cry
    zeichneEisStand(art,L.gruppen,L.aktiv);
    eisFuehrungsBanner(k,farben);
    eisElementZeile(k,orte,farben);
    eisKissTafel(k,L,farben);
  }
  // </hash-aus>
