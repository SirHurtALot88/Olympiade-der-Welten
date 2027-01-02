  // <hash-aus> MINI-DM ISO (22.12., 61-23): "Die Grube" -- eigene kleine Kampfarena in der Raute fuer das Vierer-FFA, Zielbild public/mockups/mini-dm-varianten-15-12.html. NUR DARSTELLUNG.
  // Die Rechnung bleibt, wie sie ist: Orte, Schlaege, Staende und Punkte kommen aus dem Buehnenzustand `z` der Rundenshow (80-01). Dieses Modul liest ihn nur, setzt kein
  // rr(), keinen Zufall (feste Hashes) und haengt kein Feld an Kaempferobjekte (WeakMaps). Die Falle-/Gegenstands-Regeln aus dem Konzept sind nicht gerechnet, darum nicht gezeigt.
  // Gemeinsam mit dem Battlefield (61-22): Geschosse, Schilder-Platzierung, Requisitenbilder, Figurenkontur (81-01); hier steht nur, was die Grube eigen hat.
  //
  // SCHALTER: Standard ist die neue Buehne. ?mdAnsicht=alt in der Adresse (Sichtproben auch window.__arena.miniDmAnsicht("alt")) zeigt die alte Vier-Ecken-Szene.
  let mdiQa=null;                                     // "iso" | "alt" | null (= Adresse, sonst iso)
  let mdiAusAdresse;
  function mdiWahl(){
    if(mdiQa)return mdiQa;
    if(mdiAusAdresse===undefined){
      mdiAusAdresse=null;
      try{ if(typeof location!=="undefined"){ const w=new URLSearchParams(location.search).get("mdAnsicht"); if(w==="iso"||w==="alt")mdiAusAdresse=w; } }catch(e){}
    }
    return mdiAusAdresse||"iso";
  }
  const mdiAktiv=()=>mdiWahl()==="iso";

  const MDI_N=14;                                     // Kantenlaenge der Grube in Welteinheiten (Battlefield: 22)
  const MDI_CX=620, MDI_CY=240, MDI_HW=400, MDI_HH=200;   // Mitte und halbe Breite/Hoehe der Bodenraute auf der Leinwand 1240x470
  const MDI_KR=Object.freeze({ans:KERN_ANSICHTEN.raute, T:2*MDI_HW/MDI_N, ex:MDI_CX, ey:MDI_CY-MDI_HH, fig:1});
  const MDI_FIG=1.42;                                 // Figurenmassstab: Koerperhoehe rund 74 von 470 Punkten (Hoechstgroesse)
  const MDI_WAND=34;                                  // Hoehe der hinteren Mauer

  const MDI_DATEIEN=Object.freeze({dreck:"tdm/boden_dreck_dunkel.png",sand:"tdm/boden_sand_ocker.png",mauer:"tdm/mauer_front.png",stein:"tdm/stein_oben.png",
    pub1:"publikum/moor/bank_sitz.png",pub2:"publikum/moor/bank_sitz.png",pub3:"publikum/moor/bank_jubel.png",pub4:"publikum/moor/bank_jubel.png",schutz:"tdm/fx_schutzbogen.png"});
  const mdiSt={bild:Object.create(null),fertig:0,gestartet:false,boden:null,bodenSchluessel:"",gitter:null};
  function mdiBilderStart(){
    bfiBilderStart();
    if(mdiSt.gestartet)return; mdiSt.gestartet=true;
    for(const n of Object.keys(MDI_DATEIEN)){
      const im=engineBild(BFI_PFAD+MDI_DATEIEN[n]); mdiSt.bild[n]=im;
      const da=()=>{ mdiSt.fertig++; };
      im.addEventListener("load",da); im.addEventListener("error",da);
    }
  }
  const mdiBild=(n)=>{ const im=mdiSt.bild[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // ---- Die Grube (einmal gebacken): Raenge mit Publikum, Mauer, Gitter, Sandboden ---------------------------------------
  const MDI_T=[MDI_CX,MDI_CY-MDI_HH], MDI_R=[MDI_CX+MDI_HW,MDI_CY], MDI_B=[MDI_CX,MDI_CY+MDI_HH], MDI_L=[MDI_CX-MDI_HW,MDI_CY];
  const mdiPfad=(g,pts)=>{ g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); };
  // Hintere Kante (L-T-R) als Funktion von x
  const mdiHinten=(x)=>MDI_CY-MDI_HH*Math.max(0,1-Math.abs(x-MDI_CX)/MDI_HW);
  const mdiVorn=(x)=>MDI_CY+MDI_HH*Math.max(0,1-Math.abs(x-MDI_CX)/MDI_HW);
  function mdiMuster(g,n,farbe,mass){
    const im=mdiBild(n); if(!im)return farbe;
    const p=g.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale(mass)); return p;
  }
  function mdiZuschauer(g,x,y,i,j,dunkel){
    const im=publikumBank(mdiBild("pub"+(1+Math.floor(kernHash(i,j,71)*4))),i*3+j*5); if(!im)return;
    const b=im.naturalWidth, h=im.naturalHeight;
    g.drawImage(im,x-b/2,y-h,b,h);
    if(dunkel>0){ g.fillStyle="rgba(8,10,16,"+dunkel+")"; g.fillRect(x-b/2+4,y-h+4,b-8,h-4); }
  }
  // Gitter entlang einer Kante: Staebe und Holm
  function mdiGitterZug(g,a,b,fuss,hoehe,abstand){
    const n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/abstand));
    g.lineCap="round";
    for(let i=0;i<=n;i++){
      const x=a[0]+(b[0]-a[0])*i/n, y=a[1]+(b[1]-a[1])*i/n-fuss;
      g.strokeStyle="#14171d"; g.lineWidth=3.2; g.beginPath(); g.moveTo(x,y); g.lineTo(x,y-hoehe); g.stroke();
      g.strokeStyle="#7d8694"; g.lineWidth=1; g.beginPath(); g.moveTo(x-0.6,y); g.lineTo(x-0.6,y-hoehe+1); g.stroke();
    }
    g.strokeStyle="#14171d"; g.lineWidth=4; g.beginPath(); g.moveTo(a[0],a[1]-fuss-hoehe*0.82); g.lineTo(b[0],b[1]-fuss-hoehe*0.82); g.stroke();
    g.strokeStyle="#6b7380"; g.lineWidth=1.2; g.beginPath(); g.moveTo(a[0],a[1]-fuss-hoehe*0.82-1); g.lineTo(b[0],b[1]-fuss-hoehe*0.82-1); g.stroke();
  }
  function mdiBodenMalen(g,farben){
    const W0=1240, H0=470, T=MDI_KR.T, a=MDI_KR.ans;
    g.imageSmoothingEnabled=false;
    g.fillStyle="#0b0d12"; g.fillRect(0,0,W0,H0);
    // ---- Raenge hinter der Grube: Stufen parallel zur hinteren Kante, die hinterste zuerst
    for(let r=6;r>=0;r--){
      const off=MDI_WAND+2+r*30;
      mdiPfad(g,[[0,MDI_L[1]+60-off],[MDI_L[0],MDI_L[1]-off],[MDI_T[0],MDI_T[1]-off],[MDI_R[0],MDI_R[1]-off],[W0,MDI_R[1]+60-off],[W0,H0],[0,H0]]);
      g.fillStyle=r%2?"#1a1d25":"#20242d"; g.fill();
      g.strokeStyle="rgba(255,240,200,.10)"; g.lineWidth=1.5; g.stroke();
      for(let i=0,x=14;x<W0;i++,x+=60){
        const y=Math.min(MDI_CY+40,mdiHinten(x)+(x<MDI_L[0]?(MDI_L[0]-x)*0.27:x>MDI_R[0]?(x-MDI_R[0])*0.27:0))-off+4;
        if(y<10||kernHash(i,r,73)<0.12)continue;
        mdiZuschauer(g,x+(r%2)*28+(kernHash(i,r,74)-0.5)*10,y,i,r,0.36+r*0.085);
      }
    }
    // ---- Raenge vor der Grube (untere Ecken), dunkler, damit sie nicht vom Kampf ablenken
    for(let r=0;r<4;r++){
      for(let i=0,x=20;x<W0;i++,x+=66){
        const y=Math.max(MDI_CY+46,mdiVorn(x))+56+r*30+(kernHash(i,r,75)-0.5)*6;
        if(y>H0+30||kernHash(i,r,76)<0.15)continue;
        mdiZuschauer(g,x+(r%2)*32,y,i,r+9,0.64);
      }
    }
    // ---- Vordere Grubenwand (Stirnseite des Randes)
    mdiPfad(g,[MDI_L,MDI_B,MDI_R,[MDI_R[0],MDI_R[1]+26],[MDI_B[0],MDI_B[1]+26],[MDI_L[0],MDI_L[1]+26]]);
    g.fillStyle=mdiMuster(g,"stein","#4a4c52",0.2); g.fill(); g.fillStyle="rgba(8,10,16,.55)"; g.fill();
    g.strokeStyle="rgba(0,0,0,.7)"; g.lineWidth=2; g.stroke();
    // ---- Boden: festgetretener Dreck, in der Mitte Sand
    g.save(); mdiPfad(g,[MDI_T,MDI_R,MDI_B,MDI_L]); g.clip();
    g.setTransform(farben.k*T*a.a,farben.k*T*a.b,farben.k*T*a.c,farben.k*T*a.d,farben.k*MDI_KR.ex,farben.k*MDI_KR.ey);
    g.fillStyle=mdiMuster(g,"dreck","#4a3a2e",MDI_N/(8*256)); g.fillRect(0,0,MDI_N,MDI_N);
    const h=MDI_N/2;
    for(const [r,al] of [[5.6,0.28],[4.7,0.32],[3.8,0.36]]){ g.save(); g.globalAlpha=al; g.fillStyle=mdiMuster(g,"sand","#8a6a3c",MDI_N/(9*256)); g.beginPath(); g.arc(h,h,r,0,6.2832); g.fill(); g.restore(); }
    for(let i=0;i<26;i++){
      const x=1+kernHash(i,1,81)*(MDI_N-2), y=1+kernHash(i,2,81)*(MDI_N-2), r=0.18+kernHash(i,3,81)*0.62;
      g.fillStyle=i%3?"rgba(16,10,8,.30)":"rgba(92,22,18,.34)"; g.beginPath(); g.ellipse(x,y,r,r*(0.45+kernHash(i,4,81)*0.5),kernHash(i,5,81)*3,0,6.2832); g.fill();
    }
    g.strokeStyle="rgba(246,232,196,.30)"; g.lineWidth=0.09;
    g.beginPath(); g.arc(h,h,5.0,0,6.2832); g.stroke();
    g.beginPath(); g.arc(h,h,1.5,0,6.2832); g.stroke();
    // Eckplaetze der vier Teams an den Spitzen (oben, rechts, unten, links)
    const E=2.5;
    [[0,0],[MDI_N-E,0],[MDI_N-E,MDI_N-E],[0,MDI_N-E]].forEach(([x,y],s)=>{
      g.save(); g.globalAlpha=0.30; g.fillStyle=farben.f[s]; g.fillRect(x,y,E,E);
      g.globalAlpha=0.95; g.strokeStyle=farben.f[s]; g.lineWidth=0.16; g.strokeRect(x+0.12,y+0.12,E-0.24,E-0.24); g.restore();
    });
    g.strokeStyle="rgba(0,0,0,.55)"; g.lineWidth=0.7; g.strokeRect(0,0,MDI_N,MDI_N);
    g.restore(); g.setTransform(farben.k,0,0,farben.k,0,0);
    // ---- Hintere Mauer mit Gitter obendrauf
    for(const [p,q,hell] of [[MDI_L,MDI_T,0.20],[MDI_T,MDI_R,0.42]]){
      const flaeche=[p,q,[q[0],q[1]-MDI_WAND],[p[0],p[1]-MDI_WAND]];
      mdiPfad(g,flaeche); g.fillStyle=mdiMuster(g,"mauer","#6a5236",0.27); g.fill();
      g.fillStyle="rgba(10,10,18,"+(hell+0.18)+")"; g.fill(); g.strokeStyle="rgba(0,0,0,.8)"; g.lineWidth=2; g.stroke();
      g.strokeStyle="#8d8f96"; g.lineWidth=4; g.beginPath(); g.moveTo(p[0],p[1]-MDI_WAND); g.lineTo(q[0],q[1]-MDI_WAND); g.stroke();
      mdiGitterZug(g,p,q,MDI_WAND,24,17);
    }
    if(farben.hell){
      // HELLERE HALLE (82-08): warmes Licht ueber Grube und Raengen.
      g.save(); g.globalCompositeOperation="screen";
      const l=g.createRadialGradient(MDI_CX,MDI_CY-20,60,MDI_CX,MDI_CY,760);
      l.addColorStop(0,"rgba(150,128,92,.62)"); l.addColorStop(0.55,"rgba(104,92,76,.45)"); l.addColorStop(1,"rgba(70,70,82,.28)");
      g.fillStyle=l; g.fillRect(0,0,W0,H0); g.restore();
    }
    const rand=g.createRadialGradient(MDI_CX,MDI_CY,200,MDI_CX,MDI_CY,720);
    rand.addColorStop(0,"rgba(0,0,0,0)"); rand.addColorStop(1,farben.hell?"rgba(0,0,0,.22)":"rgba(0,0,0,.60)"); g.fillStyle=rand; g.fillRect(0,0,W0,H0);
  }
  function mdiBoden(g,k,farben,hell){
    const s=k.toFixed(3)+"|"+mdiSt.fertig+"|"+(hell?1:0);
    if(!mdiSt.boden||mdiSt.bodenSchluessel!==s){
      const off=mdiSt.boden||document.createElement("canvas");
      off.width=Math.round(1240*k); off.height=Math.round(470*k);
      const og=off.getContext("2d"); og.setTransform(k,0,0,k,0,0);
      mdiBodenMalen(og,{k,f:farben,hell});
      mdiSt.boden=off; mdiSt.bodenSchluessel=s;
      const gi=mdiSt.gitter||document.createElement("canvas");
      gi.width=off.width; gi.height=off.height;
      const gg=gi.getContext("2d"); gg.setTransform(k,0,0,k,0,0);
      // Vorderes Gitter: niedrig und durchscheinend, damit es keine Figur verdeckt
      gg.globalAlpha=0.72; mdiGitterZug(gg,MDI_L,MDI_B,-3,17,26); mdiGitterZug(gg,MDI_B,MDI_R,-3,17,26);
      mdiSt.gitter=gi;
    }
    g.drawImage(mdiSt.boden,0,0,1240,470);
  }
  // Fackeln und Glutbecken an den Ecken (ausserhalb der Bodenflaeche)
  const MDI_DINGE=Object.freeze([
    {n:"fackel",x:MDI_T[0]-128,y:MDI_T[1]+48,g:0.85},{n:"fackel",x:MDI_T[0]+128,y:MDI_T[1]+48,g:0.85},
    {n:"glut",x:MDI_L[0]+2,y:MDI_L[1]-36,g:0.85},{n:"glut",x:MDI_R[0]-2,y:MDI_R[1]-36,g:0.85},
    {n:"fass",x:MDI_B[0]-150,y:MDI_B[1]-46,g:0.62},{n:"fass",x:MDI_B[0]-176,y:MDI_B[1]-58,g:0.55},{n:"barrikadeA",x:MDI_B[0]+168,y:MDI_B[1]-48,g:0.55}]);
  function mdiDing(g,d){
    const im=bfiBild(d.n); if(!im)return;
    const b=im.naturalWidth*d.g, h=im.naturalHeight*d.g;
    g.save(); g.imageSmoothingEnabled=false; g.fillStyle="rgba(0,0,0,.30)"; g.beginPath(); g.ellipse(d.x,d.y,b*0.42,b*0.15,0,0,6.2832); g.fill();
    g.drawImage(im,d.x-b/2,d.y-h+4,b,h); g.restore();
  }

  // ---- Figuren: Platz im Bild ------------------------------------------------------------------------------------------
  const mdiStand=new WeakMap();                       // Kaempfer -> {t,x,y,px,py,vx,vy}  (nur Anzeige)
  const mdiFigurObj=new WeakMap();                    // Kaempfer -> Zeichen-Stellvertreter fuer zeichneSprite
  const mdiGlatt=(q)=>q<=0?0:q>=1?1:q*q*(3-2*q);
  // Innerhalb der Bodenraute halten (Anteil 1 = bis an die Kante)
  function mdiKlemme(p,anteil){
    const dx=p.x-MDI_CX, dy=p.y-MDI_CY, d=Math.abs(dx)/MDI_HW+Math.abs(dy)/MDI_HH;
    if(d>anteil){ p.x=MDI_CX+dx*anteil/d; p.y=MDI_CY+dy*anteil/d; }
    return p;
  }
  // Buehnenpunkt der alten Ansicht (80-01 stageOrt) -> Platz in der Grube; der Kampfkreis der Rechnung wird zur Ellipse in der Raute.
  function mdiOrt(k,now,H){
    const g=H.grundOrt(k,now), sx=(g.x-H.stageMitte.x)/1.9, sy=(g.y-(H.stageMitte.y-5))/0.75;
    // KAMPF-ROLLEN (82-06): die Schuetzen stehen weiter auseinander, darum etwas enger und etwas tiefer abgebildet, damit
    // hinten niemand mit Kopf und Portraet aus dem Bild ragt.
    return {...mdiKlemme(mdiAbb(k,sx,sy),k.kr?0.95:0.84),laeuft:!!g.laeuft};
  }
  const mdiAbb=(k,sx,sy)=>({x:MDI_CX+sx*(k.kr?1.5:1.75),y:MDI_CY+(k.kr?18+sy*0.74:sy*0.9)});
  // FALLEN (82-08): Protokollpunkt (Falle, Kiste) -> Platz in der Grube; dieselbe Abbildung wie die Figuren mit Kampf-Rollen.
  const mdiPunkt=(o)=>mdiAbb({kr:true},o.x,o.y);
  // Fern oder nah: mit Kampf-Rollen (82-06) die gerechnete Rolle, sonst die Bild-Rolle. Den Abstand selbst bestimmt nur die Rechnung.
  const mdiFern=(k)=>{ const r=k.kr||kampfRolle({n:k.n}); return r==="fernkampf"||r==="magie"||r==="heiler"; };
  const MDI_HIN=0.34, MDI_ZURUECK=0.34;
  function mdiPlaetze(z,now,H){
    const da=z.kaempfer.filter(k=>!k.abwesend);
    const liste=da.map(k=>{
      const unten=k.raus&&now>=k.rausT, st=mdiStand.get(k);
      if(unten&&st)return {k,x:st.x,y:st.y,unten,laeuft:false,fest:true};
      const p=mdiOrt(k,now,H), S=k.schub;
      // Wer gestossen wird, landet genau auf der Platte; der Angreifer stellt sich an den Ort VOR dem Stoss.
      const anker=S?mdiAbb(k,(S.von.x-H.stageMitte.x)/1.9,(S.von.y-(H.stageMitte.y-5))/0.75):null;
      return {k,x:p.x,y:p.y,unten,laeuft:p.laeuft,fest:unten||!!(S&&now>=S.t),anker,schub:!!(S&&now>=S.t)};
    });
    const je=new Map(liste.map(e=>[e.k.side,e]));
    // Kein Knaeuel: zu nahe Figuren auseinanderschieben
    for(let lauf=0;lauf<4;lauf++)for(let i=0;i<liste.length;i++)for(let j=i+1;j<liste.length;j++){
      const A=liste[i], B=liste[j]; let dx=B.x-A.x, dy=(B.y-A.y)*1.2; const d=Math.hypot(dx,dy);
      const luft=z.mf?118:84;   // FALLEN-BILD: mehr Luft zwischen den Kaempfern, kein Knaeuel
      if(d>=luft||(A.fest&&B.fest))continue;
      if(d<1){ dx=1; dy=0.3; }
      const n=Math.hypot(dx,dy)||1, weg=(luft-d)/((A.fest||B.fest)?1:2);
      if(!A.fest){ A.x-=dx/n*weg; A.y-=dy/n*weg/1.2; mdiKlemme(A,0.86); }
      if(!B.fest){ B.x+=dx/n*weg; B.y+=dy/n*weg/1.2; mdiKlemme(B,0.86); }
    }
    // Weich nachfuehren (Buehnenzeit), damit niemand springt
    for(const e of liste){
      const st=mdiStand.get(e.k), dt=st?now-st.t:-1;
      const frisch=!st||dt<0||dt>1;
      const q=frisch||e.fest?1:1-Math.exp(-dt*9);
      if(e.anker&&!e.schub){ e.anker={x:e.x,y:e.y}; }
      const x=frisch?e.x:st.x+(e.x-st.x)*q, y=frisch?e.y:st.y+(e.y-st.y)*q;
      let vx=0, vy=0;
      if(!frisch&&dt>0.001){ vx=(x-st.x)/dt; vy=(y-st.y)/dt; }
      mdiStand.set(e.k,{t:now,x,y});
      e.x=x; e.y=y; e.vx=vx; e.vy=vy; e.bx=x; e.by=y;    // bx/by: Standplatz ohne Schlagbewegung
    }
    // NAHKAMPF: fuer den Schlag neben das Ziel und zurueck. Der zweite Angreifer kommt von der anderen Seite, ein dritter von vorn. Wer gerade selbst
    // angelaufen wird und zur selben Zeit zurueckschlaegt, bleibt stehen (er ist ja schon beim Gegner), sonst wuerden die beiden Plaetze tauschen.
    const belegt=new Map(), angelaufen=new Map();
    for(const e of liste.slice().sort((a,b)=>((a.k.lunge&&a.k.lunge.t)||0)-((b.k.lunge&&b.k.lunge.t)||0))){
      const l=e.k.lunge; if(!l||e.unten||mdiFern(e.k))continue;
      const Z=je.get(l.ziel); if(!Z||Z===e)continue;
      const bis=l.t+l.d;
      const w=now<l.t?mdiGlatt((now-(l.t-MDI_HIN))/MDI_HIN):now<=bis?1:mdiGlatt((bis+MDI_ZURUECK-now)/MDI_ZURUECK);
      if(w<=0)continue;
      e.partner=Z;
      const kommt=angelaufen.get(e);
      if(kommt===Z&&Math.abs(Z.k.lunge.t-l.t)<0.5)continue;
      angelaufen.set(Z,e);
      const n=belegt.get(l.ziel)||0; belegt.set(l.ziel,n+1);
      const Zo=Z.anker||{x:Z.x,y:Z.y};
      const erste=e.bx<=Zo.x?-1:1;
      const [ox,oy]=n===0?[erste*60,3]:n===1?[-(Z.ersteSeite||erste)*60,3]:[0,36];
      if(n===0)Z.ersteSeite=erste;
      const zx=Zo.x+ox, zy=Zo.y+oy;
      e.x=e.bx+(zx-e.bx)*w; e.y=e.by+(zy-e.by)*w;
      if(w<1){ const dir=now<l.t?1:-1; e.vx=(zx-e.bx)*dir*3; e.vy=(zy-e.by)*dir*3; e.laeuft=true; } else { e.vx=0; e.vy=0; e.laeuft=false; }
    }
    mdiKistenPlaetze(z,je,now);
    // Unbeteiligte machen Platz, damit Angreifer und Ziel frei stehen
    for(let lauf=0;lauf<3;lauf++)for(const A of liste)for(const B of liste){
      if(A===B||A.unten||A.partner||liste.some(e=>e.partner===A))continue;
      let dx=A.x-B.x, dy=(A.y-B.y)*1.5; const d=Math.hypot(dx,dy), soll=B.unten?60:(z.mf?108:80);
      if(d>=soll)continue;
      if(d<1){ dx=A.k.side%2?1:-1; dy=0.5; }
      const n=Math.hypot(dx,dy)||1; A.x+=dx/n*(soll-d); A.y+=dy/n*(soll-d)/1.5; mdiKlemme(A,0.88);
    }
    for(const e of liste)if(!e.partner&&!e.unten){ const st=mdiStand.get(e.k); if(st){ st.x=e.x; st.y=e.y; } }
    // Ausweichen (Schlag ins Leere / klug gestellt) und Zucken bei Treffern
    for(const fx of z.effekte){
      if(fx.art!=="text"||(fx.text!=="ins Leere"&&fx.text!=="daneben"&&fx.text!=="weicht aus"))continue;
      const e=je.get(fx.side), a=(now-(fx.t-0.14))/0.5; if(!e||e.unten||a<0||a>1)continue;
      e.x+=Math.sin(a*Math.PI)*(fx.side%2?34:-34); e.y+=Math.sin(a*Math.PI)*8; e.ausweicht=a;
    }
    for(const e of liste){ const a=now-e.k.treffer; if(!e.unten&&a>=0&&a<0.25)e.x+=Math.sin(a*70)*3; }
    return {liste,je};
  }

  // FALLEN (82-08): beide stehen AN der Kiste und ziehen; wer sie bekommt, traegt sie davon.
  function mdiKistenPlaetze(z,je,now){
    const B=z.mf&&z.beute; if(!B)return;
    const P=mdiPunkt(B), Z=B.zerr, G=B.greift;
    B.bild={x:P.x,y:P.y};
    const stelle=(e,x,y,w)=>{ e.x=e.bx+(x-e.bx)*w; e.y=e.by+(y-e.by)*w; e.partner=e.partner||e; e.vx=w<1?(x-e.bx)*3:0; e.vy=w<1?(y-e.by)*3:0; e.laeuft=w<1; };
    const merke=(e)=>{ const st=mdiStand.get(e.k); if(st){ st.x=e.x; st.y=e.y; } };   // danach gleitet er von hier zurueck, kein Sprung
    let seite=0;
    if(Z){
      const A=je.get(Z.a), C=je.get(Z.b);
      if(A&&C&&!A.unten&&!C.unten){
        const s=A.bx<=C.bx?-1:1; seite=G&&G.wer===Z.b?-s:s;
        const w=mdiGlatt((now-(Z.t-0.4))/0.4);
        if(w>0&&now<Z.bis){
          const ruck=now<Z.t?0:Math.sin((now-Z.t)*11)*13;
          stelle(A,P.x+s*46+ruck,P.y+6,w); stelle(C,P.x-s*46+ruck,P.y+6,w);
          if(w>=1){ A.zieht=s; C.zieht=-s; merke(A); merke(C); }
          B.bild.x=P.x+ruck;
        }
      }
    }
    if(!G)return;
    const W=je.get(G.wer); if(!W||W.unten)return;
    const s=seite||(W.bx<=P.x?-1:1), w=mdiGlatt((now-(G.t-0.4))/0.4);
    if(now<G.t){ if(w>0&&!(Z&&now<Z.bis))stelle(W,P.x+s*30,P.y+6,w); return; }
    if(now>G.t+G.d)return;
    const geh=mdiGlatt((now-G.t-0.15)/(G.d*0.7)), x=P.x+s*(34+geh*105);
    W.x=x; W.y=P.y+6; W.partner=W.partner||W; W.laeuft=geh>0&&geh<1; W.vx=W.laeuft?s*80:0; W.vy=0; W.traegt=true; merke(W);
    if(Z){ const V=je.get(Z.a===G.wer?Z.b:Z.a); if(V&&!V.unten){ const zur=mdiGlatt((now-G.t)/0.3); V.x=P.x-s*(46+zur*34); V.y=P.y+6; V.partner=V.partner||V; V.laeuft=false; V.vx=0; V.vy=0; merke(V); } }
  }
  function mdiBeute(g,z,je,now){
    const B=z.beute; if(!B||now<B.t)return;
    const G=B.greift, im=bfiBild("truhe");
    if(G&&now>G.t+G.d){ z.beute=null; return; }
    const W=G&&now>=G.t?je.get(G.wer):null;
    const p=W?{x:W.x,y:W.y-HOEHEN_BEZUG*MDI_FIG-6-Math.min(1,(now-G.t)/0.25)*4}:(B.bild||mdiPunkt(B));
    const fall=Math.min(1,(now-B.t)/0.35), r=W?64:54;
    const gl=g.createRadialGradient(p.x,p.y-10,4,p.x,p.y-10,r); gl.addColorStop(0,"rgba(255,214,90,"+(0.55+0.2*Math.sin(now*5))+")"); gl.addColorStop(1,"rgba(255,214,90,0)");
    g.save(); g.imageSmoothingEnabled=false; g.fillStyle=gl; g.fillRect(p.x-r,p.y-10-r,r*2,r*2);
    if(im){ const h=40, b=im.naturalWidth*h/im.naturalHeight; g.drawImage(im,p.x-b/2,p.y-h+10-(1-fall)*90,b,h); }
    // Das Seil-Bild des Gezerres: je ein Griff von jeder Seite an die Kiste
    const Z=B.zerr;
    if(Z&&!W&&now>=Z.t&&now<Z.bis)for(const side of [Z.a,Z.b]){ const e=je.get(side); if(!e||!e.zieht)continue;
      g.strokeStyle="#2a1c10"; g.lineWidth=7; g.lineCap="round"; g.beginPath(); g.moveTo(p.x+e.zieht*14,p.y-12); g.lineTo(e.x-e.zieht*10,e.y-30); g.stroke();
      g.strokeStyle="#c9a15a"; g.lineWidth=3.5; g.stroke(); }
    g.restore();
  }

  // ---- Figur -----------------------------------------------------------------------------------------------------------
  let mdiKonturLeinwand=null;
  function mdiStellvertreter(k){
    let u=mdiFigurObj.get(k);
    if(!u){ u={n:k.n,side:k.side,id:k.side*3,vx:0,vy:0,lunge:0,down:false}; mdiFigurObj.set(k,u); }
    return u;
  }
  function mdiFigur(g,e,je,now,farbe){
    const k=e.k, u=mdiStellvertreter(k);
    u.vizArt=null; u.vizAniPhase=null; u.lunge=0; u.vx=0; u.vy=0;
    // Blick: beim Schlag zum Ziel, unterwegs in Laufrichtung, sonst zum eigenen Ziel bzw. zur Mitte
    const l=k.lunge, schlaegt=!!(l&&!e.unten&&now>=l.t-0.12&&now<=l.t+l.d*2);
    const getroffen=!e.unten&&!schlaegt&&now>=k.treffer&&now<k.treffer+0.3;
    const laeuft=!e.unten&&!schlaegt&&(e.laeuft||Math.hypot(e.vx,e.vy)>40);
    let dx=e.vx, dy=e.vy;
    if(!laeuft){
      const zi=schlaegt?l.ziel:k.ziel, Z=zi!=null?je.get(zi):null;
      if(Z&&Z!==e&&(schlaegt||!Z.unten)){ dx=Z.x-e.x; dy=Z.y-e.y; } else { dx=MDI_CX-e.x; dy=MDI_CY-e.y; }
    }
    if(e.zieht){ dx=-e.zieht*100; dy=6; }
    const r=blickAusWinkel(u,dx,dy*1.6), tempo=laeuft?12:2.9;
    u.vx=(r===1)?-tempo:(r===3)?tempo:0;
    u.vy=(r===0)?-tempo:(r===2)?tempo:0;
    if(schlaegt){ const q=Math.max(0,Math.min(0.999,(now-(l.t-0.12))/(l.d*2+0.12))); u.lunge=Math.max(0.001,0.2*(1-q)); }
    else if(getroffen){ u.vizArt="treffer"; u.vizArtProg=(now-k.treffer)/0.3; }
    else if(laeuft)u.vizAniPhase=(now*1.5+k.side*0.25)%1;
    else{ u.vx=(r===1)?-2.9:(r===3)?2.9:0; }
    const fall=e.unten?mdiGlatt(Math.min(1,(now-k.rausT)/0.45)):0;
    // STACHELN: hineinstuerzen (0 bis 15 %), zuckend liegen (bis 60 %), in zwei Ruecken wieder hoch.
    const stich=!e.unten&&k.stachelAb!=null&&now>=k.stachelAb&&now<k.stachelAb+k.stachelD?(now-k.stachelAb)/k.stachelD:-1;
    if(stich>=0){ u.vizArt="treffer"; u.vizArtProg=stich<0.6?(stich*5)%1:0.9; }
    g.save();
    try{
      g.translate(e.x,e.y); g.imageSmoothingEnabled=false;
      if(fall>0){
        // GEFALLEN: die Figur kippt um und liegt, entfaerbt
        g.translate(0,-9*fall); g.rotate((k.side%2?1:-1)*fall*Math.PI/2); g.translate(0,3*fall);
        try{ g.filter="grayscale("+(0.55*fall).toFixed(2)+") brightness("+(1-0.3*fall).toFixed(2)+")"; }catch(err){}
      }
      if(e.zieht){ g.rotate(e.zieht*(0.24+Math.sin(now*11)*0.07)); g.scale(1,0.93); }
      if(stich>=0){
        const lage=stich<0.15?mdiGlatt(stich/0.15):stich<0.6?1:1-mdiGlatt((stich-0.6)/0.4)+Math.abs(Math.sin((stich-0.6)/0.4*6.2832))*0.22;
        const zuck=stich>0.12&&stich<0.62?Math.sin(now*47):0;
        g.translate(zuck*3.5,10*lage-Math.abs(zuck)*3); g.translate(0,-14*lage); g.rotate((k.side%2?1:-1)*(1.25*lage+zuck*0.1)); g.translate(0,14*lage*0.4);
        if(stich<0.6&&Math.floor(now*14)%2===0){ try{ g.filter="sepia(1) saturate(5) hue-rotate(-45deg)"; }catch(err){} }
      }
      const vmLage=!e.unten&&k.vmAb!=null?vmPoseAlter(now-k.vmAb):null;
      if(vmLage){ g.translate(0,3); g.rotate((k.side%2?1:-1)*vmLage.winkel); g.scale(1,vmLage.hoehe); g.translate(0,-3); }
      g.scale(MDI_FIG,MDI_FIG);
      if(!e.unten){
        // Kontur in Teamfarbe (Teamring am Boden zeichnet der Aufrufer)
        if(!mdiKonturLeinwand){ mdiKonturLeinwand=document.createElement("canvas"); mdiKonturLeinwand.width=200; mdiKonturLeinwand.height=200; }
        u.vizRandFarbe=farbe;
        if(!pixelFigurBereit(u.n))bfd5Kontur(u,0,-19,farbe,g,mdiKonturLeinwand);
      }
      zeichneSprite(g,u,0,-19);
    }finally{ g.restore(); }
  }

  // ---- Wirkungen -------------------------------------------------------------------------------------------------------
  const MDI_BRUST=40;
  // Ton (nur Anzeige): Angriff beim Abschuss bzw. Ausholen, Einschlag genau beim sichtbaren Hieb.
  const mdiTonUhr=new WeakMap();
  function mdiKlang(liste,je,z,now){
    const vor=mdiTonUhr.has(z)?mdiTonUhr.get(z):null; mdiTonUhr.set(z,now);
    for(const A of liste){
      const l=A.k.lunge; if(!l||A.unten)continue;
      const fern=mdiFern(A.k), an=l.t+0.08;
      if(tkKante(vor,now,an-(fern?0.34:0.15)))klangAngriff(A.k.n,fern);
    }
    for(const f of z.effekte){
      if(f.art!=="hieb"||!tkKante(vor,now,f.t))continue;
      const A=je.get(f.von), Z=je.get(f.side); if(A&&Z)klangEinschlag(A.k.n,Z.k.n,mdiFern(A.k));
    }
  }
  function mdiGeschosse(g,liste,je,z,now,farben){
    for(const A of liste){
      const l=A.k.lunge; if(!l||!mdiFern(A.k))continue;
      const Z=je.get(l.ziel); if(!Z||Z===A)continue;
      const an=l.t+0.08, ab=an-0.5; if(now<ab||now>an+0.7||(A.unten&&A.k.rausT<ab))continue;
      const daneben=!z.effekte.some(f=>f.art==="hieb"&&f.von===A.k.side&&f.side===l.ziel&&Math.abs(f.t-an)<0.02);
      const q=Math.min(daneben?1.3:1,(now-ab)/(an-ab));
      const ax=A.x, ay=A.y-MDI_BRUST, zx=Z.bx+(daneben?40*(Z.bx>=A.x?1:-1):0), zy=Z.by-MDI_BRUST-(daneben?14:0);
      const zauber=bfiGeschoss({n:A.k.n})==="zauber"?tdmVfxFuer(A.k,kampfRolle(A.k)):null;
      if(zauber&&!daneben&&now>=an)tdmVfxZeichne(zauber.einschlag,(now-an)*1000,zx,zy,0,1,1.7,g);   // Einschlag im Element, genau ab dem Treffer
      if(now>an+(daneben?0.12:0))continue;
      const x=ax+(zx-ax)*q, y=ay+(zy-ay)*q-Math.sin(Math.min(1,q)*Math.PI)*16;
      const w=Math.atan2(zy-ay-Math.cos(Math.min(1,q)*Math.PI)*46,zx-ax), art=bfiGeschoss({n:A.k.n}), c=farben[A.k.side];
      g.save(); g.lineCap="round"; g.strokeStyle=c; g.globalAlpha=0.85; g.lineWidth=art==="kugel"?4:3;
      g.beginPath(); g.moveTo(x-Math.cos(w)*40,y-Math.sin(w)*40); g.lineTo(x,y); g.stroke(); g.restore();
      if(art==="kugel"){ g.fillStyle="#ffe9a8"; g.beginPath(); g.arc(x,y,3.4,0,6.2832); g.fill(); }
      else if(!(zauber&&tdmVfxZeichne(zauber.geschoss,now*1000,x,y,w,1,1.7,g)))bfiFx(art,x,y,art==="pfeil"?0.55:0.72,w,null,g);
    }
  }
  function mdiTreffer(g,je,z,now){
    for(const f of z.effekte){
      if(now<f.t)continue;
      const a=now-f.t;
      if(f.art==="hieb"&&a<0.4){
        const Z=je.get(f.side); if(!Z)continue;
        const x=Z.x, y=Z.y-MDI_BRUST, q=a/0.4;
        g.save(); g.globalAlpha=1-q; g.strokeStyle=f.schwach?"#ffd36b":"#ffffff"; g.lineWidth=3.5;
        if(f.von!=null&&!mdiFern((je.get(f.von)||{k:{}}).k)){ g.beginPath(); g.arc(x,y,24+q*10,-2.4+q*1.6,-0.5+q*1.6); g.stroke(); }
        g.strokeStyle=f.farbe; g.lineWidth=2.5; g.beginPath(); g.arc(x,y,8+q*20,0,6.2832); g.stroke(); g.restore();
      }else if(f.art==="text"&&f.text==="hält stand!"&&a<0.9){
        const Z=je.get(f.side), im=mdiBild("schutz"); if(!Z||!im)continue;
        const n=Math.floor(a*14)%16;
        g.save(); g.globalAlpha=0.46*Math.min(1,(0.9-a)*3); g.imageSmoothingEnabled=false; g.drawImage(im,(n%4)*96,Math.floor(n/4)*80,96,80,Z.x-48,Z.y-76,96,80); g.restore();
      }else if(f.art==="text"&&f.text==="FINISHER"&&a<0.6){
        const Z=je.get(f.side); if(!Z)continue;
        g.save(); g.globalAlpha=1-a/0.6; g.strokeStyle="#ffd36b"; g.lineWidth=6; g.beginPath(); g.ellipse(Z.x,Z.y,30+a*130,(30+a*130)/2,0,0,6.2832); g.stroke(); g.restore();
      }else if(f.art==="text"&&f.text==="weicht aus"&&a<0.45){
        const Z=je.get(f.side); if(!Z)continue;
        g.save(); g.globalAlpha=0.7*(1-a/0.45); g.fillStyle="#d8c8a0";
        for(let i=0;i<5;i++){ g.beginPath(); g.arc(Z.bx+(kernHash(i,f.side,91)-0.5)*40,Z.by-kernHash(i,f.side,92)*10-a*14,3+a*9,0,6.2832); g.fill(); }
        g.restore();
      }
    }
  }
  const MDI_TEXT=Object.freeze({"FINISHER":"Finisher!","K.O.":"K.o."});
  // FALLEN-BILD: je Figur steht immer nur EIN Text; der wichtigste gewinnt, bei Gleichstand der juengste.
  function mdiTextRang(f){
    if(f.art==="ruf")return 2;
    if(/STACHELN|REINGETRETEN|BEUTE|K\.O\.|bleibt/.test(f.text))return 5;
    if(/fängt|dagegen|ausgewichen/.test(f.text))return 4;
    if(/STOSS|Gezerre|FINISHER|reicht/.test(f.text))return 3;
    return f.text[0]==="−"?1:0;
  }
  function mdiTextWahl(z,now){
    const je=new Map();
    for(const f of z.effekte){
      if((f.art!=="text"&&f.art!=="ruf")||now<f.t||now-f.t>(f.art==="ruf"?2.2:0.9))continue;
      const alt=je.get(f.side);
      if(!alt||mdiTextRang(f)>mdiTextRang(alt)||(mdiTextRang(f)===mdiTextRang(alt)&&f.t>=alt.t))je.set(f.side,f);
    }
    return new Set(je.values());
  }
  function mdiSchrift(g,je,z,now,S,belegt){
    g.save(); g.textAlign="center"; g.textBaseline="middle"; g.lineJoin="round";
    belegt=belegt.slice();
    const nur=z.mf?mdiTextWahl(z,now):null;
    if(z.mf&&z.effekte.some(e=>e.art==="banner"&&now>=e.t))belegt.push({x0:370,x1:870,y0:44,y1:74});
    for(const f of z.effekte){
      if(f.art!=="text"||now<f.t||mdiVmSzene||(nur&&!nur.has(f)))continue;
      const a=now-f.t, Z=je.get(f.side); if(!Z||a>0.9)continue;
      const q=a/0.9, p=S(Z.x,Z.y);
      g.globalAlpha=1-q*q*q;
      g.font="700 "+(f.gross?27:18)+"px 'Barlow Condensed',sans-serif"; g.lineWidth=4.5; g.strokeStyle="rgba(6,9,14,.92)";
      const txt=MDI_TEXT[f.text]||f.text, b=g.measureText(txt).width+6, h=f.gross?26:19, grund=p[1]-(Z.unten?40:94);
      let orte=[0,1,2,3,4].map(n=>[p[0],Math.max(16,grund-n*(h+2))]).concat([[p[0]+70,grund],[p[0]-70,grund]]);
      if(z.mf){ const hoch=mdiKopfOben(Z,p,mdiCam.z)-h/2-18, seit=30*mdiCam.z+b/2+6;
        orte=[0,1,2,3].map(n=>[p[0],Math.max(16,hoch-n*(h+4))]).concat([[p[0]+seit,p[1]-30],[p[0]-seit,p[1]-30],[p[0],p[1]+52],[p[0]+seit,p[1]+24],[p[0]-seit,p[1]+24]]); }
      const wahl=mdiFrei(orte,b,h+(z.mf?14:0),belegt);
      belegt.push(wahl.r);
      const y=Math.max(16,wahl.y-(z.mf?0:q*14));
      g.strokeText(txt,wahl.x,y); g.fillStyle=f.farbe; g.fillText(txt,wahl.x,y);
    }
    g.restore();
    mdiSchildSzene(g,je,z,now,S,belegt,nur);
  }
  // Schild an der Figur: "VERLETZT" mit Diagnose bzw. der Ruf unter Freunden und Rivalen (ein Schild je Ereignis, nie ueber dem Liegenden).
  // Oberkante von Kopf bzw. Portraetmarke einer stehenden Figur auf dem Bildschirm
  function mdiKopfOben(Z,p,zoom){ return p[1]-(ohneEigeneFigur(Z.k.n)?(19+GESICHTSMARKE_HOEHE)*MDI_FIG+13*MDI_FIG:HOEHEN_BEZUG*MDI_FIG)*zoom; }
  function mdiSchildSzene(g,je,z,now,S,belegt,nur){
    for(const f of z.effekte){
      if((f.art!=="verletzt"&&f.art!=="ruf")||now<f.t||(nur&&f.art==="ruf"&&!nur.has(f)))continue;
      if(f.art==="ruf"&&mdiVmSzene)continue;
      const Z=je.get(f.side); if(!Z)continue;
      const p=S(Z.x,Z.y), verletzt=f.art==="verletzt";
      const kopf=verletzt?"VERLETZT":null, text=verletzt?f.name+(f.raus?" · ausgeschieden":""):f.text;
      g.save(); g.textAlign="center"; g.textBaseline="middle";
      g.font="700 "+(verletzt?19:16)+"px 'Barlow Condensed',sans-serif";
      const b=Math.min(520,Math.max(g.measureText(text).width,verletzt?90:0)+22), h=verletzt?46:24;
      const zoom=mdiCam.z, oben=p[1]-(Z.unten?44:96)*zoom-h/2;
      // VERLETZT steht fest ueber den Gesichtsmarken des Liegenden: ein Ausweichen zur Seite legte das Schild auf ihn.
      const ueber=Math.max(h/2+34,p[1]-70*zoom);
      const wahl=verletzt?{x:p[0],y:ueber,r:{x0:p[0]-b/2,x1:p[0]+b/2,y0:ueber-h/2,y1:ueber+h/2}}
        :mdiFrei([[p[0],Math.max(h/2+34,z.mf?mdiKopfOben(Z,p,zoom)-h/2-4:oben)],[p[0]+b/2+40,p[1]-40],[p[0]-b/2-40,p[1]-40],[p[0],p[1]+52]],b,h,belegt);
      belegt.push(wahl.r);
      g.globalAlpha=Math.max(0,Math.min(1,(now-f.t)/0.12));
      g.fillStyle=verletzt?"rgba(150,20,24,.94)":"rgba(8,11,17,.92)"; g.fillRect(wahl.x-b/2,wahl.y-h/2,b,h);
      g.strokeStyle=verletzt?"#ffb4a8":f.farbe; g.lineWidth=2; g.strokeRect(wahl.x-b/2,wahl.y-h/2,b,h);
      if(kopf){ g.fillStyle="#fff"; g.fillText(kopf,wahl.x,wahl.y-10); g.font="600 16px 'Barlow Condensed',sans-serif"; g.fillStyle="#ffe3de"; g.fillText(text,wahl.x,wahl.y+11,b-12); }
      else { g.fillStyle=f.farbe; g.fillText(text,wahl.x,wahl.y+1,b-12); }
      g.restore();
    }
  }

  // ---- Kamera: leicht dorthin, wo geschlagen wird ----------------------------------------------------------------------
  let mdiCam={t:-1,z:1,cx:620,cy:235};
  let mdiVmSzene=null;   // Verletzungs-Moment, der gerade laeuft (Effekt art "verletzt"); waehrenddessen schweigen die anderen Zahlen
  function mdiKamera(liste,je,now,z){
    const pts=[];
    for(const A of liste){ const l=A.k.lunge; if(!l||now<l.t-0.6||now>l.t+l.d*2+0.5)continue; const Z=je.get(l.ziel); if(Z)pts.push(A,Z); }
    let ziel={z:1,cx:620,cy:235}, schnell=false;
    const vm=mdiVmSzene;
    if(vm){
      const A=je.get(vm.side), B=vm.von!=null?je.get(vm.von):null;
      if(A){
        const paar=B&&Math.hypot(B.x-A.x,B.y-A.y)<220?[A,B]:[A];
        const cx=paar.reduce((s,e)=>s+e.x,0)/paar.length, cy=paar.reduce((s,e)=>s+e.y,0)/paar.length-40, zm=1.75;
        ziel={z:zm,cx:Math.max(620/zm,Math.min(1240-620/zm,cx)),cy:Math.max(235/zm,Math.min(470-235/zm,cy))};
      }
    }else if(z.mf&&z.effekte.some(e=>e.art==="fokus"&&now>=e.t&&now<e.t+e.dauer&&je.get(e.a)&&je.get(e.b))){
      // REGIE (82-08): nah auf Angreifer und Ziel.
      const f=z.effekte.filter(e=>e.art==="fokus"&&now>=e.t&&now<e.t+e.dauer&&je.get(e.a)&&je.get(e.b)).pop(), P=[je.get(f.a),je.get(f.b)];
      const weit=Math.hypot(P[0].x-P[1].x,P[0].y-P[1].y), zm=f.nah?2.05:Math.max(1.35,Math.min(1.85,460/Math.max(1,weit+150)*1.0));
      const cx=(P[0].x+P[1].x)/2, cy=(P[0].y+P[1].y)/2-40;
      ziel={z:zm,cx:Math.max(620/zm,Math.min(1240-620/zm,cx)),cy:Math.max(235/zm,Math.min(470-235/zm,cy))}; schnell=true;
    }else if(pts.length){
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const e of pts.concat(liste.filter(e=>!e.unten))){ x0=Math.min(x0,e.x-60); x1=Math.max(x1,e.x+60); y0=Math.min(y0,e.y-120); y1=Math.max(y1,e.y+34); }
      const zm=Math.max(1,Math.min(z.mf?1.34:1.16,(z.mf?1180:1100)/(x1-x0),(z.mf?466:440)/(y1-y0)));
      ziel={z:zm,cx:Math.max(620/zm,Math.min(1240-620/zm,(x0+x1)/2)),cy:Math.max(235/zm,Math.min(470-235/zm,(y0+y1)/2))};
    }
    const dt=now-mdiCam.t;
    if(mdiCam.t<0||dt<0||dt>2){ mdiCam={t:now,z:ziel.z,cx:ziel.cx,cy:ziel.cy}; return mdiCam; }
    const q=1-Math.exp(-Math.min(0.3,dt)*(vm||schnell?7:2));
    mdiCam={t:now,z:mdiCam.z+(ziel.z-mdiCam.z)*q,cx:mdiCam.cx+(ziel.cx-mdiCam.cx)*q,cy:mdiCam.cy+(ziel.cy-mdiCam.cy)*q};
    return mdiCam;
  }

  // ---- Schilder: Teamkarten an den vier Ecken, Namen unter den Figuren -------------------------------------------------
  // Ecke je Team: oben, rechts, unten, links (dieselbe Lage wie die Eckplaetze am Boden). Die Karten stehen SEITLICH neben ihrer Ecke,
  // nicht davor, damit der Eckplatz frei bleibt. Unten rechts liegt in der App die Bedienleiste ueber der Leinwand, darum unten links.
  const MDI_KARTEN=Object.freeze([{x:262,y:4},{x:1026,y:318},{x:150,y:430},{x:4,y:120}]);
  const MDI_KB=210, MDI_KH=36;
  function mdiKuerzen(g,text,breite){
    let s=String(text);
    if(g.measureText(s).width<=breite)return s;
    while(s.length>3&&g.measureText(s+"…").width>breite)s=s.slice(0,-1);
    return s+"…";
  }
  function mdiTeamKarten(g,z,H){
    const farben=H.farben;
    g.save(); g.textBaseline="alphabetic";
    MDI_KARTEN.forEach((p,side)=>{
      const k=z.kaempfer&&z.kaempfer[side];
      if(k&&k.abwesend)return;
      g.fillStyle="rgba(8,11,17,.90)"; g.fillRect(p.x,p.y,MDI_KB,MDI_KH);
      g.fillStyle=farben[side]; g.fillRect(p.x,p.y,5,MDI_KH);
      g.textAlign="left"; g.fillStyle="#f4f6fa"; g.font="700 14px 'Barlow Condensed',sans-serif";
      g.fillText(mdiKuerzen(g,z.teams[side],MDI_KB-22),p.x+13,p.y+15);
      if(!k){ g.fillStyle="#aab3c2"; g.font="600 12px 'Barlow Condensed',sans-serif"; g.fillText("Ecke bereit",p.x+13,p.y+29); return; }
      g.font="600 12px 'Barlow Condensed',sans-serif";
      const eig=k.verletzt?"Eig "+Math.round(k.kachel)+" · verletzt 50 %":H.eignungsZeile(k);
      g.textAlign="right"; g.fillStyle=k.verletzt?"#ff6b62":"#ffd36b"; g.fillText(eig,p.x+MDI_KB-8,p.y+29);
      const platz=MDI_KB-30-g.measureText(eig).width;
      g.textAlign="left"; g.fillStyle="#c6cedb"; g.fillText(mdiKuerzen(g,k.n+(k.reihum?" (Reihum)":""),platz),p.x+13,p.y+29);
    });
    g.restore();
  }
  // Erster freie Platz unter den Kandidaten, sonst der mit der kleinsten Ueberdeckung; Rand = die Leinwand dieser Buehne (1240x470)
  function mdiFrei(kandidaten,breite,hoehe,belegt){
    let best=null, bm=Infinity;
    for(const [x,y] of kandidaten){
      const r={x0:x-breite/2,x1:x+breite/2,y0:y-hoehe/2,y1:y+hoehe/2};
      let m=(r.x0<2||r.x1>1238||r.y0<2||r.y1>468)?1e7:0;
      for(const q of belegt)if(bfiSchneidet(r,q))m+=(Math.min(r.x1,q.x1)-Math.max(r.x0,q.x0))*(Math.min(r.y1,q.y1)-Math.max(r.y0,q.y0));
      if(m<bm){ bm=m; best={x,y,r,m}; }
      if(m===0)break;
    }
    return best;
  }
  function mdiNamen(g,liste,z,now,S,zoom,H){
    const belegt=[{x0:970,x1:1240,y0:0,y1:60}].concat(MDI_KARTEN.map(p=>({x0:p.x,x1:p.x+MDI_KB,y0:p.y,y1:p.y+MDI_KH})));
    const figH=HOEHEN_BEZUG*MDI_FIG*zoom, figB=46*zoom;
    for(const e of liste){
      const q=S(e.x,e.y);
      belegt.push(e.unten?{x0:q[0]-figH/2,x1:q[0]+figH/2,y0:q[1]-figB*0.7,y1:q[1]+4}:{x0:q[0]-figB/2,x1:q[0]+figB/2,y0:q[1]-figH,y1:q[1]+3});
      // Spieler ohne eigene Figur tragen ihr Portraet ueber dem Kopf (zeichneGesichtsMarke): auch das bleibt frei von Namen und Zahlen
      if(!e.unten&&ohneEigeneFigur(e.k.n)){ const my=q[1]-(19+GESICHTSMARKE_HOEHE)*MDI_FIG*zoom, r=13*MDI_FIG*zoom; belegt.push({x0:q[0]-r,x1:q[0]+r,y0:my-r,y1:my+r}); }
    }
    g.save(); g.textAlign="center"; g.textBaseline="middle";
    for(const e of liste){
      const k=e.k, q=S(e.x,e.y), c=H.farben[k.side];
      g.font="700 15px 'Barlow Condensed',sans-serif";
      const txt=mdiKuerzen(g,k.n,150), b=Math.max(56,g.measureText(txt).width+14), h=19;
      const wahl=mdiFrei(e.unten?[[q[0],q[1]+17],[q[0],q[1]+4],[q[0]+figH/2,q[1]],[q[0]-figH/2,q[1]],[q[0],q[1]+36]]:[[q[0],q[1]+17],[q[0],q[1]-figH-14],[q[0]+figB/2+b/2+2,q[1]-14],[q[0]-figB/2-b/2-2,q[1]-14],[q[0],q[1]+36],[q[0]+figB/2+b/2+2,q[1]+14],[q[0]-figB/2-b/2-2,q[1]+14],[q[0],q[1]-figH-36]],b,h+4,belegt);
      belegt.push(wahl.r);
      bfiPille(wahl.x,wahl.y,b,h,c,txt,e.unten?"#9aa3b2":"#fff",g);
      if(!e.unten){
        const anteil=Math.max(0,Math.min(1,k.hp/Math.max(1,k.max)));
        g.fillStyle="rgba(6,9,14,.9)"; g.fillRect(wahl.x-b/2,wahl.y+h/2,b,5);
        g.fillStyle=k.angeschlagen?"#ffb26b":c; g.fillRect(wahl.x-b/2+1,wahl.y+h/2+1,(b-2)*anteil,3);
      }
    }
    for(const e of liste){
      const k=e.k, q=S(e.x,e.y), c=H.farben[k.side];
      // Rundenpunkte und Endplatz ueber der Figur
      const erg=z.rundeErg&&z.rundeErg.teams.find(t=>t.side===k.side), ende=z.ende&&z.ende.find(t=>t.side===k.side);
      const marke=ende?"Platz "+ende.eventPlatz:erg?"+"+erg.rundenPunkte+(erg.rundenPunkte===1?" Punkt":" Punkte"):"";
      if(marke){
        g.font="700 19px 'Barlow Condensed',sans-serif";
        const mb=g.measureText(marke).width+14;
        // Liegende: das Schild bleibt dicht an der Figur (darueber, unter dem Namen oder daneben), nicht weit oben ueber anderen
        const orte=e.unten?[[q[0],q[1]-figB*0.7-18],[q[0],q[1]+48],[q[0]-mb/2-14,q[1]-figB*0.7-16],[q[0]+mb/2+14,q[1]-figB*0.7-16],[q[0]+figH/2+mb/2+6,q[1]-10],[q[0]-figH/2-mb/2-6,q[1]-10],[q[0],q[1]-figH-38]]
          :[[q[0],q[1]-figH-14],[q[0],q[1]-figH-38],[q[0]+figB/2+mb/2+4,q[1]-figH*0.6],[q[0]-figB/2-mb/2-4,q[1]-figH*0.6]];
        // Rand (mb+10 x 28), damit sich zwei Schilder nicht beruehren; ein naher Platz mit kleiner Ueberdeckung geht vor einem freien weit weg
        let m=null, mw=Infinity;
        for(const o of orte){ const c2=mdiFrei([o],mb+10,28,belegt), w=c2.m+10*Math.hypot(o[0]-q[0],o[1]-(q[1]-20)); if(w<mw){ mw=w; m=c2; } }
        belegt.push(m.r); bfiPille(m.x,m.y,mb,22,c,marke,"#ffd36b",g);
      }
    }
    g.restore();
    return belegt;
  }

  // ---- Fallen und Beute (82-08) ------------------------------------------------------------------------------------------
  // Vorhandene Bilder: Platten und Stachelfeld aus dem TDM (tdm/hindernis), Truhe aus dem Requisitenbestand.
  const MDI_FALLE_PFAD="../sprites/arena/tdm/hindernis/";
  let mdiFalleBilder=null;
  function mdiFalleBild(n){
    if(!mdiFalleBilder)mdiFalleBilder={platten:engineBild(MDI_FALLE_PFAD+"platten.png"),stachel:engineBild(MDI_FALLE_PFAD+"stachelfeld.png")};
    const im=mdiFalleBilder[n]; return im&&im.complete&&im.naturalWidth>0?im:null;
  }
  function mdiFallen(g,z,now){
    g.save(); g.imageSmoothingEnabled=false;
    MDF.fallen.forEach((f,i)=>{
      const p=mdiPunkt(f), auf=z.effekte.find(e=>e.art==="stachel"&&e.falle===i&&now>=e.t&&now<e.t+1.7), al=auf?now-auf.t:0;
      // Roter Rand: hier steht man gefaehrlich.
      g.strokeStyle=auf?"rgba(255,80,60,.95)":"rgba(255,110,70,.55)"; g.lineWidth=auf?4:2.5; g.beginPath(); g.ellipse(p.x,p.y,62,31,0,0,6.2832); g.stroke();
      const pl=mdiFalleBild("platten"); if(pl)g.drawImage(pl,Math.round(p.x-80*0.85),Math.round(p.y-57*0.85),pl.naturalWidth*0.85,pl.naturalHeight*0.85);
      const st=mdiFalleBild("stachel");
      if(st&&auf){ const u=al<0.15?al/0.15:al<1.2?1:Math.max(0,1-(al-1.2)/0.5); g.save(); g.translate(p.x,p.y+8); g.scale(1,u); g.drawImage(st,-80*0.85,-84*0.85,st.naturalWidth*0.85,st.naturalHeight*0.85); g.restore(); }
    });
    g.restore();
  }
  // Die vordere Haelfte des Stachelfelds liegt UEBER der Figur: sie steckt drin, statt darauf zu stehen.
  function mdiStachelVorn(g,z,now){
    const st=mdiFalleBild("stachel"); if(!st)return;
    for(const e of z.effekte){
      if(e.art!=="stachel"||now<e.t||now>=e.t+1.7)continue;
      const p=mdiPunkt(MDF.fallen[e.falle]), al=now-e.t, u=al<0.15?al/0.15:al<1.2?1:Math.max(0,1-(al-1.2)/0.5);
      g.save(); g.imageSmoothingEnabled=false; g.beginPath(); g.rect(p.x-90,p.y-4,180,70); g.clip(); g.translate(p.x,p.y+8); g.scale(1,u); g.drawImage(st,-80*0.85,-84*0.85,st.naturalWidth*0.85,st.naturalHeight*0.85); g.restore();
    }
  }

  // ---- Das Bild --------------------------------------------------------------------------------------------------------
  // H (aus 80-01): farben, grundOrt, stageMitte, eignungsZeile, kopf, faktor, blut
  function mdiZeichnen(g,z,now,H){
    mdiBilderStart();
    const farben=H.farben;
    z.effekte=z.effekte.filter(e=>now<e.t+(e.art==="verletzt"?3.2:e.art==="fokus"?e.dauer+2.5:e.art==="stachel"?1.8:e.art==="ruf"?2.2:e.lang?2.6:e.art==="banner"?1.6:0.9));
    mdiVmSzene=z.effekte.find(e=>e.art==="verletzt"&&now>=e.t-0.2)||null;
    let liste=[], je=new Map();
    if(z.kaempfer){
      for(const k of z.kaempfer)k.hp+=(k.hpZiel-k.hp)*0.18;
      ({liste,je}=mdiPlaetze(z,now,H));
    }
    const cam=mdiKamera(liste,je,now,z), zoom=cam.z;
    const S=(x,y)=>[(x-cam.cx)*zoom+620,(y-cam.cy)*zoom+235];
    g.save();
    g.clearRect(0,0,1240,470);
    g.translate(620,235); g.scale(zoom,zoom); g.translate(-cam.cx,-cam.cy);
    mdiBoden(g,H.faktor,farben,z.mf);
    if(z.mf)mdiFallen(g,z,now);
    for(const d of MDI_DINGE)mdiDing(g,d);
    // Engere Grube: der Ring zieht sich mit jeder Stufe zu (aussen rot)
    if(z.ringStufe>0){
      const r=Math.max(0.34,0.86-z.ringStufe*0.11), rx=MDI_HW*r*0.82, ry=MDI_HH*r*0.82;
      g.save(); mdiPfad(g,[MDI_T,MDI_R,MDI_B,MDI_L]); g.clip();
      g.beginPath(); g.rect(0,0,1240,470); g.ellipse(MDI_CX,MDI_CY,rx,ry,0,0,6.2832); g.fillStyle="rgba(190,34,22,.24)"; g.fill("evenodd");
      g.restore();
      g.save(); g.setLineDash([14,9]); g.lineDashOffset=-now*18; g.lineWidth=4; g.strokeStyle="rgba(255,92,74,.9)"; g.beginPath(); g.ellipse(MDI_CX,MDI_CY,rx,ry,0,0,6.2832); g.stroke(); g.restore();
    }
    H.blut.boden(g,now);                             // Flecken und Lachen: die Blut-Schicht der Buehne (Farbe je Stoff, Schalter Blutmenge)
    // Zweckbuendnis: Band zwischen den Partnern, rote Marke unter dem Gejagten
    if(z.pakt){
      const a=je.get(z.pakt.a), b=je.get(z.pakt.b), j=je.get(z.pakt.gegen);
      if(a&&b){ g.save(); g.setLineDash([10,8]); g.lineDashOffset=-now*22; g.lineWidth=4; g.strokeStyle="rgba(255,211,107,.9)"; g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.stroke(); g.restore(); }
      if(j){ g.save(); g.lineWidth=3; g.strokeStyle="rgba(255,80,70,.95)"; g.beginPath(); g.ellipse(j.x,j.y,40+Math.sin(now*6)*3,20+Math.sin(now*6)*1.5,0,0,6.2832); g.stroke(); g.restore(); }
    }
    // Teamringe
    for(const e of liste){
      const c=farben[e.k.side];
      g.save(); g.globalAlpha=e.unten?0.12:0.34; g.fillStyle=c; g.beginPath(); g.ellipse(e.x,e.y,31,15.5,0,0,6.2832); g.fill();
      g.globalAlpha=e.unten?0.55:1; g.lineWidth=5; g.strokeStyle="rgba(0,0,0,.65)"; g.stroke(); g.lineWidth=2.8; g.strokeStyle=c; if(e.unten)g.setLineDash([5,5]); g.stroke(); g.restore();
    }
    // Wer gerade verletzt am Boden liegt, wird zuletzt gezeichnet: nichts verdeckt ihn.
    const liegtJetzt=(e)=>!e.unten&&e.k.vmAb!=null&&vmPoseAlter(now-e.k.vmAb)?1:0;
    for(const e of liste.slice().sort((a,b)=>liegtJetzt(a)-liegtJetzt(b)||(a.unten?0:1)-(b.unten?0:1)||a.y-b.y))mdiFigur(g,e,je,now,farben[e.k.side]);
    if(z.mf){ mdiStachelVorn(g,z,now); mdiBeute(g,z,je,now); }
    // Neu in der Grube: Licht beim Betreten (jede Runde kommen vier neue Kaempfer)
    if(z.rundeAb!=null&&now-z.rundeAb<0.9)for(const e of liste)bfiFx("respawn",e.x,e.y,1.05,0,Math.min(1,(0.9-(now-z.rundeAb))*3),g);
    H.blut.oben(g,now);
    g.drawImage(mdiSt.gitter,0,0,1240,470);
    mdiKlang(liste,je,z,now);
    mdiGeschosse(g,liste,je,z,now,farben);
    mdiTreffer(g,je,z,now);
    if(z.effekte.some(e=>e.art==="ring"&&now>=e.t&&now<e.t+0.7)){ g.save(); mdiPfad(g,[MDI_T,MDI_R,MDI_B,MDI_L]); g.globalAlpha=0.14; g.fillStyle="#ff5a52"; g.fill(); g.restore(); }
    g.restore();
    mdiTeamKarten(g,z,H);
    const belegt=z.kaempfer?mdiNamen(g,liste,z,now,S,zoom,H):[];
    // Die getragene Kiste bleibt frei: kein Text darueber.
    if(z.mf&&z.beute&&z.beute.greift&&now>=z.beute.greift.t){ const W=je.get(z.beute.greift.wer); if(W){ const q=S(W.x,W.y-HOEHEN_BEZUG*MDI_FIG-6); belegt.push({x0:q[0]-30*zoom,x1:q[0]+30*zoom,y0:q[1]-40*zoom,y1:q[1]+8*zoom}); } }
    mdiSchrift(g,je,z,now,S,belegt);
    H.kopf(true);                                    // nur Rundentitel: die Punkte stehen im gemeinsamen HUD (Streifen "Vierergruppe", Teamkarten)
    // Banner (Buendnis, Rundensieg): unter der oberen Teamkarte, nie ueber der Grubenmitte
    // Mit Fallen kommen zwei Ansagen dicht hintereinander: nur die juengste steht, sonst liegen sie aufeinander.
    const juengste=z.mf?z.effekte.filter(e=>e.art==="banner"&&now>=e.t).pop():null;
    for(const e of z.effekte){
      if(e.art!=="banner"||now<e.t||(juengste&&e!==juengste))continue;
      const a=now-e.t;
      g.save(); g.globalAlpha=Math.max(0,Math.min(1,a/0.15)*(1-Math.max(0,a-(e.lang?2.2:1.2))/0.4));
      g.textAlign="center"; g.textBaseline="middle"; g.font="700 19px 'Barlow Condensed',sans-serif";
      const b=Math.min(500,g.measureText(e.text).width+40);
      g.fillStyle="rgba(8,11,17,.92)"; g.fillRect(620-b/2,44,b,30); g.strokeStyle="rgba(255,211,107,.8)"; g.lineWidth=1.5; g.strokeRect(620-b/2,44,b,30);
      g.fillStyle="#ffd36b"; g.fillText(e.text,620,60,b-20); g.restore();
    }
  }
  // </hash-aus>
