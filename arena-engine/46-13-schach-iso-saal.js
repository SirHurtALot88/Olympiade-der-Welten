  // <hash-aus> SCHACH ISO-SAAL (22.12.): reine Anzeige, kein rr(), kein Feld an Teilnehmern (Blickrichtung wird nur fuer den Zeichenaufruf gestellt und zurueckgesetzt); Stellung, Uhr und Stand kommen aus runden[].
  // ==================== SPEED-SCHACH: DER ISOMETRISCHE SCHACHSAAL ====================
  // Stufe 1 zum Mockup schach-varianten-15-12.html (Reiter C Brettduelle, Halle aus A): die HEUTIGE Rechnung auf der Iso-Buehne, je zwei Bretter als Welle (23.12.). Wartende stoeren und Schiri sind eigene Schritte.
  //
  // WAS GEZEIGT WIRD: die zwei laufenden Bretter nebeneinander, je ein Tisch mit Iso-Brett, Steinen und Uhr, beide Spieler als ihre echten Figuren (Weiss vorn links, Schwarz hinten rechts),
  // darunter je eine Brett-Tafel. Die Stellung ist wie bisher eine von sechs echten Partien (SCHACH_PARTIEN, 46-06).
  //
  // WELT in Schachsaal-Einheiten, Raute aus 61-00 (hier fest, weil KERN_ANSICHTEN erst spaeter im Text steht): Bild = (0,5x-0,5y , 0,25x+0,25y - 0,8z) * T.
  // PAAR: Abstand der beiden Tische einer Welle (quer zur Blickrichtung). TAFEL_B/H: Brett-Tafel unter dem Tisch.
  const SCI=Object.freeze({T:115,S:2.2,TISCH:0.45,RAND:0.45,PAAR:5.0,WAND:4.3,WANDH:3.1,FIG:1.55,TAFEL_B:292,TAFEL_H:88,
    WX:-0.35,WY:2.45,BX:0.35,BY:-2.45});   // Weiss- und Schwarz-Spieler relativ zur Tischmitte
  let sciWunsch=null;                        // Sonde/QA: "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  const sciSt={bilder:Object.create(null),gestartet:false,bake:null,bakeS:"",kam:null,letzteT:null,
    zug:new Map(),blatt:new Map(),ende:new Map(),moment:null,welle:null,fokus:null,nah:null};   // nur Anzeige: wann welche Aktion zuerst gesehen wurde (buehneT)
  const SCI_BILDER=Object.freeze({
    boden:"../sprites/arena/boden_pflaster.png", stein:"../sprites/arena/boden_stein.png", uhr:"../sprites/arena/schach/schachuhr.png",
    pub_a:"../sprites/arena/publikum/orbital/publikum_sitz_a.png", pub_b:"../sprites/arena/publikum/orbital/publikum_sitz_b.png"});
  function sciBilderStart(){
    if(sciSt.gestartet)return; sciSt.gestartet=true;
    for(const n of Object.keys(SCI_BILDER)){
      const im=engineBild(SCI_BILDER[n]); sciSt.bilder[n]=im;
      const fertig=()=>{ sciSt.bake=null; try{ if(!running)draw(); }catch(e){} };
      if(!(im.complete&&im.naturalWidth>0))im.addEventListener("load",fertig);
    }
  }
  const sciBild=(n)=>{ const im=sciSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };
  function sciGewaehlt(){
    if(sciWunsch)return sciWunsch==="iso";
    try{
      const q=typeof location!=="undefined"&&/[?&]schachiso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olySchachIso")==="0");
    }catch(e){ return true; }
  }
  function schachIsoAktiv(){ return istBuehne(disc)&&!!BB().schach&&sciGewaehlt(); }

  // ---------------- Projektion und Saal ----------------
  const sciBx=(x,y)=>SCI.T*0.5*(x-y);
  const sciBy=(x,y,z)=>SCI.T*0.25*(x+y)-(z||0)*SCI.T*0.8;
  function sciPoly(g,pts,fill,stroke,lw){
    g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath();
    if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1; g.stroke(); }
  }
  function sciSaalBacken(plan,farben,kurz){
    const s=[plan.x1,plan.y1,farben[0],farben[1],kurz[0],kurz[1],W,H,sciBild("boden")?1:0,sciBild("stein")?1:0,sciBild("pub_a")?1:0,sciBild("pub_b")?1:0].join("|");
    if(sciSt.bake&&sciSt.bakeS===s)return sciSt.bake;
    const {x0,y0,x1,y1}=plan, T=SCI.T, H0=SCI.WANDH;
    // Flaeche um den Saal: Spielraum fuer die Kamera (halbes Bild in jede Richtung)
    const mx=W*1.1, my=H*1.5;
    const minX=sciBx(x0,y1)-mx, maxX=sciBx(x1,y0)+mx, minY=sciBy(x0,y0,H0)-my, maxY=sciBy(x1,y1,0)+my;
    const c=document.createElement("canvas"); c.width=Math.ceil(maxX-minX); c.height=Math.ceil(maxY-minY);
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    const P=(x,y,z)=>[sciBx(x,y)-minX, sciBy(x,y,z)-minY];
    g.fillStyle="#0e1017"; g.fillRect(0,0,c.width,c.height);
    // Boden
    const boden=sciBild("boden");
    g.save(); sciPoly(g,[P(x0,y0,0),P(x1,y0,0),P(x1,y1,0),P(x0,y1,0)]); g.clip();
    if(boden){
      const m=32; g.setTransform(T*0.5/m,T*0.25/m,-T*0.5/m,T*0.25/m,-minX,-minY);
      g.fillStyle=g.createPattern(boden,"repeat"); g.fillRect(x0*m,y0*m,(x1-x0)*m,(y1-y0)*m); g.setTransform(1,0,0,1,0,0);
    } else { g.fillStyle="#54483b"; g.fillRect(0,0,c.width,c.height); }
    g.fillStyle="rgba(14,16,34,.5)"; g.fillRect(0,0,c.width,c.height);
    // Schachbrett-Fries entlang der Waende
    for(let x=Math.floor(x0);x<x1;x++)for(let j=0;j<2;j++)sciPoly(g,[P(x,y0+j,0),P(x+1,y0+j,0),P(x+1,y0+j+1,0),P(x,y0+j+1,0)],(x+j)%2?"rgba(236,222,190,.20)":"rgba(6,6,14,.34)");
    for(let y=Math.floor(y0)+2;y<y1;y++)for(let j=0;j<2;j++)sciPoly(g,[P(x0+j,y,0),P(x0+j+1,y,0),P(x0+j+1,y+1,0),P(x0+j,y+1,0)],(y+j)%2?"rgba(236,222,190,.20)":"rgba(6,6,14,.34)");
    g.restore();
    // Rueckwaende: entlang x (hinten rechts) und entlang y (hinten links)
    const stein=sciBild("stein"), m=32;
    const wand=(seite)=>{
      const len=seite?y1-y0:x1-x0;
      const at=(u,h)=>seite?P(x0,y0+u,h):P(x0+u,y0,h);
      const poly=(u0,u1,h0,h1,fill,stroke,lw)=>sciPoly(g,[at(u0,h0),at(u1,h0),at(u1,h1),at(u0,h1)],fill,stroke,lw);
      g.save(); sciPoly(g,[at(0,0),at(len,0),at(len,H0),at(0,H0)]); g.clip();
      if(stein){
        const o=at(0,0); g.setTransform((seite?-1:1)*T*0.5/m,T*0.25/m,0,-T*0.8/m,o[0],o[1]);
        g.fillStyle=g.createPattern(stein,"repeat"); g.fillRect(0,0,len*m,H0*m); g.setTransform(1,0,0,1,0,0);
      } else { g.fillStyle="#4a4f60"; g.fillRect(0,0,c.width,c.height); }
      poly(0,len,0,H0,seite?"rgba(12,15,32,.66)":"rgba(14,18,36,.56)");
      poly(0,len,H0-0.3,H0,"#242a3d"); poly(0,len,H0-0.34,H0-0.3,"#4a5575");
      for(let u=0;u<len;u+=0.35)poly(u,u+0.35,0.1,0.3,(Math.round(u/0.35))%2?"#e8dcc0":"#12141e");
      for(let u=0;u<len;u+=0.35)poly(u,u+0.35,0.3,0.5,(Math.round(u/0.35))%2?"#12141e":"#e8dcc0");
      g.restore();
      // Fenster mit warmem Licht und Banner in Vereinsfarbe im Wechsel
      let i=0;
      for(let u=1.2;u<len-1.6;u+=2.9,i++){
        if(i%2===0){
          poly(u,u+1.2,0.95,2.45,"#0c0e16"); poly(u+0.12,u+1.08,1.05,2.35,"rgba(255,204,128,.82)");
          poly(u+0.57,u+0.63,1.05,2.35,"#1d2234"); poly(u+0.12,u+1.08,1.68,1.73,"#1d2234");
          const q=at(u+0.6,1.7), gr=g.createRadialGradient(q[0],q[1],6,q[0],q[1],110); gr.addColorStop(0,"rgba(255,190,110,.20)"); gr.addColorStop(1,"rgba(255,190,110,0)");
          g.fillStyle=gr; g.fillRect(q[0]-110,q[1]-110,220,220);
        } else {
          const t=seite?0:1, f=farben[t];   // linke Wand Heim, rechte Wand Gast
          sciPoly(g,[at(u+0.1,2.55),at(u+1.0,2.55),at(u+1.0,1.15),at(u+0.55,0.9),at(u+0.1,1.15)],f,"rgba(0,0,0,.6)",2);
          const q=at(u+0.55,1.85); g.fillStyle="#0b0f17"; g.font="800 20px 'Barlow Condensed',sans-serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(kurz[t],q[0],q[1]);
        }
      }
    };
    wand(1); wand(0);
    g.strokeStyle="rgba(0,0,0,.6)"; g.lineWidth=3;
    { const a=P(x0,y1,0),b=P(x0,y0,0),d=P(x1,y0,0); g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.lineTo(d[0],d[1]); g.stroke(); }
    // Zuschauer an den Waenden (sitzend auf einer niedrigen Stufe, hinter den Tischen)
    sciPoly(g,[P(x0,y0,0.16),P(x1,y0,0.16),P(x1,y0+1,0.16),P(x0+1,y0+1,0.16),P(x0+1,y1,0.16),P(x0,y1,0.16)],"#3b2c20","#8a6a3a",1.5);
    sciPoly(g,[P(x0+1,y0+1,0.16),P(x1,y0+1,0.16),P(x1,y0+1,0),P(x0+1,y0+1,0)],"#241a12");
    sciPoly(g,[P(x0+1,y0+1,0.16),P(x0+1,y1,0.16),P(x0+1,y1,0),P(x0+1,y0+1,0)],"#2e2117");
    const sitz=(x,y,i)=>{ const im=sciBild(kernHash(i,7,3)<0.5?"pub_a":"pub_b"); if(!im)return; const q=P(x,y,0.16); g.drawImage(im,q[0]-38,q[1]-38,76,45); };
    let n=0;
    for(let x=x0+1.6;x<x1-0.8;x+=1.45){ sitz(x,y0+0.6,n++); }
    for(let y=y0+2.2;y<y1-0.8;y+=1.45){ sitz(x0+0.55,y,n++); }
    sciSt.bake={c,minX,minY}; sciSt.bakeS=s;
    return sciSt.bake;
  }

  // ---------------- Figuren ----------------
  const sciMass=(u)=>{ const g=groesseFaktor(u.groesse); return g>1.12?1.12/g:1; };
  const sciSohlen=new Map();   // Figur+Blick -> unterste deckende Zeile relativ zum Zeichenanker (Schatten zaehlen nicht)
  function sciSohle(u,k8){
    const key=u.n+"|"+k8+"|"+(pixelFigurBereit(u.n)?1:0), merk=sciSohlen.get(key); if(merk!==undefined)return merk;
    try{
      const n=192, c=document.createElement("canvas"); c.width=n; c.height=n;
      const g=c.getContext("2d",{willReadFrequently:true}), jubel=u.vizJubel; u.vizJubel=false;
      try{ zeichneSpriteKoerper(g,u,96,120,false); } finally{ u.vizJubel=jubel; }
      const d=g.getImageData(0,0,n,n).data;
      for(let y=n-1;y>=0;y--){ let z=0; for(let x=0;x<n;x++)if(d[(y*n+x)*4+3]>200)z++; if(z>=2){ sciSohlen.set(key,y+1-120); return y+1-120; } }
    }catch(e){ /* Leinwand gesperrt oder noch nichts geladen: alter Anker */ }
    return null;
  }
  // Scheitel: oberste deckende Zeile relativ zum Zeichenanker, wie sciSohle (fuer das Werte-Schild, 45-18).
  const sciScheitel=new Map();
  function sciKopf(u,k8){
    const key=u.n+"|"+k8+"|"+(pixelFigurBereit(u.n)?1:0); let t=sciScheitel.get(key);
    if(t===undefined){
      t=null;
      try{
        const n=192, c=document.createElement("canvas"); c.width=n; c.height=n;
        const g=c.getContext("2d",{willReadFrequently:true}), jubel=u.vizJubel; u.vizJubel=false;
        try{ zeichneSpriteKoerper(g,u,96,120,false); } finally{ u.vizJubel=jubel; }
        const d=g.getImageData(0,0,n,n).data;
        for(let y=0;y<n&&t==null;y++){ let z=0; for(let x=60;x<132;x++)if(d[(y*n+x)*4+3]>200)z++; if(z>=3)t=y-120; }
      }catch(e){}
      sciScheitel.set(key,t);
    }
    const sohle=sciSohle(u,k8), anker=sohle==null?-19:1-sohle;
    return (anker+(t==null?-50:t))*SCI.FIG*sciMass(u);
  }
  // Blick k8: 0 = Ost (Weiss am Brett, seitlich zum Brett), 3 = Suedwest (Schwarz), 1 = Suedost (Zuschauer Heim). jubel: Huepfer des Siegers.
  function sciFigur(u,px,py,k8,ring,jubel){
    const k=SCI.FIG*sciMass(u);
    ctx.fillStyle="rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(px,py,18*k,7*k,0,0,6.2832); ctx.fill();
    ctx.strokeStyle=ring; ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(px,py,20*k,8*k,0,0,6.2832); ctx.stroke();
    const alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt,blick8:u.vizBlick8,blick:u.vizBlick,jubel:u.vizJubel};
    u.vx=(k8===0||k8===1||k8===7)?2.9:-2.9; u.vy=0; u.lunge=0; u.tgt=null; u.vizBlick8=k8; u.vizBlick=undefined; u.vizJubel=!!jubel;
    ctx.save(); ctx.translate(px,py); ctx.scale(k,k);
    // Fuesse in den Ring: die Sohle wird am gemalten Bild gemessen (die Saetze sitzen verschieden hoch, kleine schwebten sonst)
    try{ const sohle=sciSohle(u,k8); zeichneSprite(ctx,u,0,sohle==null?-19:1-sohle,false); }
    finally{ ctx.restore(); u.vx=alt.vx; u.vy=alt.vy; u.lunge=alt.lunge; u.tgt=alt.tgt;
      for(const [f,v] of [["vizBlick8",alt.blick8],["vizBlick",alt.blick],["vizJubel",alt.jubel]]){ if(v===undefined)delete u[f]; else u[f]=v; } }
  }

  // ---------------- Tisch, Brett, Steine, Uhr ----------------
  // Feld (Spalte fx 0..7, Reihe fy 0..7 wie in schachStellung: fy=0 ist Reihe 8): a-Linie links oben, Weiss unten (+y).
  const sciFeld=(t,fx,fy)=>[t.x-SCI.S/2+(fx+0.5)*SCI.S/8, t.y-SCI.S/2+(fy+0.5)*SCI.S/8];
  function sciTisch(t,P,stand){
    const h=SCI.TISCH, r=SCI.S/2+SCI.RAND, a=SCI.S/2;
    const o=[P(t.x-r,t.y-r,h),P(t.x+r,t.y-r,h),P(t.x+r,t.y+r,h),P(t.x-r,t.y+r,h)];
    const u=[P(t.x-r,t.y-r,0),P(t.x+r,t.y-r,0),P(t.x+r,t.y+r,0),P(t.x-r,t.y+r,0)];
    ctx.fillStyle="rgba(0,0,0,.34)"; sciPoly(ctx,[[u[0][0],u[0][1]+8],[u[1][0]+14,u[1][1]+8],[u[2][0],u[2][1]+14],[u[3][0]-14,u[3][1]+8]],ctx.fillStyle);
    sciPoly(ctx,[u[3],u[2],o[2],o[3]],"#4a2f18","#2a1a0c",1.5);
    sciPoly(ctx,[u[2],u[1],o[1],o[2]],"#362210","#2a1a0c",1.5);
    sciPoly(ctx,o,"#7a5230","#a8793f",2);
    // Brett
    const q=SCI.S/8;
    for(let fy=0;fy<8;fy++)for(let fx=0;fx<8;fx++){
      const x=t.x-a+fx*q, y=t.y-a+fy*q;
      const l=stand.letzter, mark=l&&((fx===l.x0&&fy===l.y0)||(fx===l.x1&&fy===l.y1));
      sciPoly(ctx,[P(x,y,h),P(x+q,y,h),P(x+q,y+q,h),P(x,y+q,h)],mark?((fx+fy)%2?"#c9a22e":"#f3d65c"):((fx+fy)%2?"#6b4a32":"#e6d7b4"));
    }
    sciPoly(ctx,[P(t.x-a,t.y-a,h),P(t.x+a,t.y-a,h),P(t.x+a,t.y+a,h),P(t.x-a,t.y+a,h)],null,"#d9a94a",2.2);
  }
  const sciStein=(p,q,g,winkel)=>{
    const blatt=p[0]==="w"?"schach_weiss":"schach_schwarz";
    ctx.save(); ctx.translate(q[0],q[1]); if(winkel){ ctx.translate(g*0.2,0); ctx.rotate(winkel); ctx.translate(-g*0.2,0); }
    if(sbDa(blatt))ctx.drawImage(sbBild[blatt],SCHACH_IDX[p[1]]*48,0,48,48,-g/2,-g*0.86,g,g);
    else { ctx.fillStyle=p[0]==="w"?"#fff6e6":"#26221f"; ctx.beginPath(); ctx.arc(0,-g*0.2,g*0.24,0,6.2832); ctx.fill(); }
    ctx.restore();
  };
  // gleit: {p 0..1, x0,y0,x1,y1, opfer} -- die gezogene Figur wandert im Bogen, ein geschlagener Stein bleibt bis kurz vor der Ankunft liegen.
  // kippt: {farbe "w"|"b", p} -- der Koenig des Verlierers faellt um.
  function sciSteine(t,P,stand,gleit,kippt,chaos){
    const h=SCI.TISCH, liste=[], laeuft=gleit&&gleit.p<1?gleit:null;
    for(let fy=0;fy<8;fy++)for(let fx=0;fx<8;fx++){
      let p=stand.B[fy][fx];
      if(laeuft&&fx===laeuft.x1&&fy===laeuft.y1)p=(laeuft.opfer&&laeuft.p<0.85)?laeuft.opfer:null;
      if(p)liste.push({p,fx,fy});
    }
    liste.sort((x,y)=>(x.fx+x.fy)-(y.fx+y.fy));
    const g=SCI.T*SCI.S/8*1.12;
    const schatten=(q,w)=>{ ctx.fillStyle="rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+2,g*0.28*w,g*0.14*w,0,0,6.2832); ctx.fill(); };
    for(const s of liste){
      const w=sciFeld(t,s.fx,s.fy), q=P(w[0],w[1],h);
      if(chaos>0){   // Brett umgeworfen: jeder Stein fliegt im Bogen weg und bleibt liegen
        const a=kernHash(s.fx,s.fy,11)*6.2832, weit=40+kernHash(s.fy,s.fx,5)*110;
        sciStein(s.p,[q[0]+Math.cos(a)*weit*chaos,q[1]+Math.sin(a)*weit*0.55*chaos+40*chaos*chaos-Math.sin(Math.PI*chaos)*70],g,(a-3.14)*chaos);
        continue;
      }
      schatten(q,1);
      const faellt=kippt&&s.p[0]===kippt.farbe&&s.p[1]==="k";
      sciStein(s.p,q,g,faellt?(Math.PI/2)*Math.min(1,kippt.p)*(kippt.farbe==="w"?-1:1):0);
    }
    if(laeuft){
      const zieht=stand.B[laeuft.y1][laeuft.x1];
      if(zieht){
        const e=laeuft.p*laeuft.p*(3-2*laeuft.p);
        const w0=sciFeld(t,laeuft.x0,laeuft.y0), w1=sciFeld(t,laeuft.x1,laeuft.y1);
        // Zugbogen vom Start- zum Zielfeld, damit man sieht, welche Figur gerade wandert
        const z0=P(w0[0],w0[1],h), z1=P(w1[0],w1[1],h);
        ctx.save(); ctx.strokeStyle="#ffd66b"; ctx.lineWidth=3; ctx.setLineDash([6,5]); ctx.beginPath(); ctx.moveTo(z0[0],z0[1]); ctx.quadraticCurveTo((z0[0]+z1[0])/2,(z0[1]+z1[1])/2-g*1.5,z1[0],z1[1]); ctx.stroke(); ctx.restore();
        const q=P(w0[0]+(w1[0]-w0[0])*e,w0[1]+(w1[1]-w0[1])*e,h);
        schatten(q,1.2);
        sciStein(zieht,[q[0],q[1]-Math.sin(Math.PI*e)*g*0.75],g*1.25,gleit.wackel?Math.sin(e*19)*0.5*(1-e):0);
      }
    }
  }
  // Uhrenbrett: ein Ansatz am rechten Holzrand, damit die Uhr kein Feld verdeckt.
  function sciUhrbrett(t,P){
    const h=SCI.TISCH, x0=t.x+SCI.S/2+SCI.RAND, x1=x0+0.62, y0=t.y-0.48, y1=t.y+0.48;
    sciPoly(ctx,[P(x0,y1,h-0.14),P(x1,y1,h-0.14),P(x1,y1,h),P(x0,y1,h)],"#4a2f18","#2a1a0c",1.5);
    sciPoly(ctx,[P(x1,y0,h-0.14),P(x1,y1,h-0.14),P(x1,y1,h),P(x1,y0,h)],"#362210","#2a1a0c",1.5);
    sciPoly(ctx,[P(x0,y0,h),P(x1,y0,h),P(x1,y1,h),P(x0,y1,h)],"#7a5230","#a8793f",2);
  }
  const sciUhrOrt=(t,P)=>P(t.x+SCI.S/2+SCI.RAND+0.3,t.y,SCI.TISCH);
  // dran: Seite, deren Uhr laeuft (0/1, -1 keine). druck: {seite, p 0..1} beim Druecken. blatt: [p|null,p|null] gefallenes Blaettchen je Seite.
  function sciUhr(t,P,dran,druck,blatt){
    const q=sciUhrOrt(t,P), im=sciBild("uhr"), oben=q[1]-31;
    if(im)ctx.drawImage(im,q[0]-35,q[1]-39,70,52);
    else { ctx.fillStyle="#7a5230"; ctx.fillRect(q[0]-22,oben,44,37); }
    for(const s of [0,1]){
      const kx=q[0]+(s?12:-12), gedrueckt=druck&&druck.seite===s, hoch=gedrueckt?2:dran===s?9:4;
      ctx.fillStyle="#2a1a0c"; ctx.fillRect(kx-7,oben-hoch-1,14,hoch+2);
      ctx.fillStyle=dran===s?"#ffd66b":"#b98a4e"; ctx.fillRect(kx-6,oben-hoch,12,Math.min(hoch,4));
      if(gedrueckt){ ctx.strokeStyle="rgba(255,226,140,"+(1-druck.p*0.7)+")"; ctx.lineWidth=4; ctx.beginPath(); ctx.ellipse(kx,oben-2,16+28*druck.p,9+15*druck.p,0,0,6.2832); ctx.stroke(); sciText("klack",kx,q[1]+17,"#ffe28c",18); }
    }
    for(const s of [0,1]){
      if(blatt[s]==null)continue;
      // rotes Blaettchen am Zifferblatt: steht senkrecht und faellt
      const zx=q[0]+(s?10:-10), zy=q[1]-18, w=-Math.PI/2+Math.min(1,blatt[s])*Math.PI;
      ctx.strokeStyle="#ff3b30"; ctx.lineWidth=3.5; ctx.beginPath(); ctx.moveTo(zx,zy); ctx.lineTo(zx+Math.cos(w)*11,zy+Math.sin(w)*11); ctx.stroke();
      ctx.fillStyle="#ff3b30"; ctx.beginPath(); ctx.arc(zx+Math.cos(w)*11,zy+Math.sin(w)*11,3.5,0,6.2832); ctx.fill();
    }
  }

  // ---------------- Stand je Brett (spoilerfrei: nur bereits enthuellte Zuege) ----------------
  function sciStand(art,a,b){
    const match=bnBloecke(art)>1;
    const partieNr=match?bnBlockVon(art,Math.max(a.aktuell,b.aktuell,0)):0;
    const lokal=(u)=>match?Math.max(0,Math.min(bnBlockN(art),u.aktuell+1-partieNr*bnBlockN(art))):(u.aktuell+1);
    const partie=SCHACH_PARTIEN[(a.brett+partieNr)%SCHACH_PARTIEN.length];
    const halb=lokal(a)+lokal(b);
    const {B,letzter}=schachStellung(partie,halb);
    const fertig=a.aktuell+1>=art.rundenN&&b.aktuell+1>=art.rundenN;
    const punkte=match?schachMatchStandLaufend(art,a):null;
    const v=(a.aktuell>=0&&a.verlauf)?a.verlauf[a.aktuell]:0;
    return {B,letzter,halb,partieNr,partie,zug:Math.max(1,Math.max(lokal(a),lokal(b))),zugMax:match?bnBlockN(art):art.rundenN,
      match,fertig,punkte,v,amZug:halb%2===0?0:1,begonnen:a.aktuell>=0||b.aktuell>=0};
  }

  // ---------------- Beschriftung und Tafeln ----------------
  const sciName=(u,max)=>{ const n=String(u&&u.n||"?"); return n.length>(max||16)?n.slice(0,(max||16)-1)+"…":n; };
  const sciZeit=(s)=>Math.floor(s/60)+":"+String(Math.floor(s)%60).padStart(2,"0");
  function sciText(txt,x,y,farbe,px,ausrichtung,schrift){
    ctx.font="800 "+px+"px "+(schrift||"'Barlow Condensed',sans-serif"); ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle";
    ctx.lineJoin="round"; ctx.lineWidth=Math.max(3,px*0.2); ctx.strokeStyle="rgba(8,11,17,.9)"; if(farbe!=="#111")ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function sciTafel(x,y,w,h,rand){ ctx.fillStyle="rgba(10,13,20,.88)"; ctx.fillRect(x,y,w,h); ctx.strokeStyle=rand||"rgba(255,255,255,.2)"; ctx.lineWidth=1.5; ctx.strokeRect(x,y,w,h); }
  const sciPkt=(v)=>fmtBrettpunkte(v);
  // Rechts: alle Bretter mit Ergebnis bzw. laufendem Vorteil; unten der Mannschaftsstand.
  function sciBrettListe(art,paare,farben){
    const w=210, x=W-w-8, zh=20, y=74, h=44+paare.length*zh;
    sciTafel(x,y,w,h);
    sciText("BRETTER",x+10,y+13,"#aab3c4",13,"left");
    paare.forEach(([a,b],i)=>{
      if(!a||!b)return;
      const yy=y+32+i*zh, st=sciStand(art,a,b);
      if(i===schachFokus){ ctx.fillStyle="rgba(255,214,107,.18)"; ctx.fillRect(x+3,yy-10,w-6,19); }
      const vorn=st.fertig?(duellBrettPunkte(art,a)>0.5?0:duellBrettPunkte(art,a)<0.5?1:-1):(st.v>0?0:st.v<0?1:-1);
      sciText(String(i+1),x+14,yy,"#aab3c4",13,"left");
      if(vorn>=0){ ctx.fillStyle=farben[vorn]; ctx.fillRect(x+28,yy-6,12,12); }
      sciText(sciName(vorn<0?a:(vorn?b:a),14),x+46,yy,st.begonnen?"#f2efe6":"#7b8496",13,"left");
      const t=st.fertig?sciPkt(duellBrettPunkte(art,a))+" : "+sciPkt(duellBrettPunkte(art,b)):!st.begonnen?"wartet":(st.match?sciPkt(st.punkte.pa)+" : "+sciPkt(st.punkte.pb):(st.v>0?"+":"")+st.v);
      sciText(t,x+w-10,yy,st.fertig?"#ffd66b":st.begonnen?"#dfe6ef":"#7b8496",13,"right");
    });
    sciText("MANNSCHAFT "+buehneDuellStandText(),x+w/2,y+h-9,"#ffd66b",13);
  }

  // ---------------- Aktionen (nur Anzeige: aus den enthuellten Runden, Zeiten aus buehneT) ----------------
  const SCI_ZUG_S=0.5, SCI_ENDE_S=3.2;
  // Fortschritt seit dem ersten Sehen von `key`; steht die Buehne, ist alles fertig.
  function sciSeit(map,key,dauer){
    let t0=map.get(key); if(t0===undefined){ t0=running?buehneT:buehneT-dauer; map.set(key,t0); }
    return Math.max(0,(buehneT-t0)/dauer);
  }
  // Der letzte Halbzug dieses Bretts: 0 = gerade enthuellt, 1 = ausgefuehrt und Uhr gedrueckt.
  function sciZugAktion(i,st){
    let e=sciSt.zug.get(i);
    if(!e||e.partie!==st.partieNr||e.halb!==st.halb){
      const neu=running&&(e?(e.partie===st.partieNr?st.halb>e.halb:st.halb<=2):st.halb<=1);
      e={partie:st.partieNr,halb:st.halb,t0:neu?buehneT:buehneT-SCI_ZUG_S}; sciSt.zug.set(i,e);
    }
    if(!st.letzter)return null;
    const p=Math.min(1,Math.max(0,(buehneT-e.t0)/SCI_ZUG_S)), seite=st.halb%2===1?0:1;
    let opfer=null;
    if(st.letzter.schlag){ const vor=schachStellung(st.partie,st.halb-1); opfer=vor.B[st.letzter.y1][st.letzter.x1]; }
    return {p,seite,zieh:Math.min(1,p/0.65),druck:p>0.65&&p<1?(p-0.65)/0.35:null,opfer};
  }
  // ! / ?! bzw. !! / ?? am Zielfeld: dieselbe Regel wie in der alten Ansicht (46-06), nur aus bereits enthuellten Werten.
  function sciNote(art,st,a,b){
    const u=st.halb%2===1?a:b, r=u.runden[u.aktuell]; if(!st.letzter||!r)return null;
    const gut=r.ereignis===art.erfolgWort;
    const nach=u.verlauf?u.verlauf[u.aktuell]:0, vor=(u.aktuell>0&&u.verlauf)?u.verlauf[u.aktuell-1]:0;
    const kippt=u.aktuell>0&&bnLokal(art,u.aktuell)>0&&Math.sign(nach)!==Math.sign(vor);
    return {text:kippt?(gut?"!!":"??"):(gut?"!":"?!"),gut};
  }
  // Partie zu Ende (beide haben den letzten Zug enthuellt): wer gewann und wie. Sonst null.
  function sciPartieEnde(art,a,b,st){
    if(st.halb<2*(st.match?bnBlockN(art):art.rundenN))return null;
    if(st.match){
      const pt=a.partien&&a.partien[st.partieNr]; if(!pt)return null;
      return {sieger:pt.ergebnis>0.5?0:pt.ergebnis<0.5?1:-1,wie:pt.wie,stand:pt.stand,nr:st.partieNr+1};
    }
    const p=duellBrettPunkte(art,a);
    return {sieger:p>0.5?0:p<0.5?1:-1,wie:a.zeitSieg!=null?"zeit":a.schachRemis?"remis":"vorteil",stand:[p,duellBrettPunkte(art,b)],nr:1};
  }
  const sciEndeText=(e,a,b)=>e.sieger<0?(e.wie==="remis"?"Remis vereinbart":"Remis"):sciName(e.sieger?b:a,20)+" gewinnt"+(e.wie==="zeit"?" auf Zeit":"");
  const sciBreite=(text,px)=>{ ctx.font="800 "+px+"px 'RaniraSeason',Georgia,serif"; return ctx.measureText(text).width; };
  // ---------------- Das Bild: zwei Bretter gleichzeitig (23.12., Chris 15.12.: „bei 6 Spielern zwei Bretter zugleich“) ----------------
  // Je Welle stehen zwei Tische nebeneinander (duellQueueWellen, 44-05); bei ungerader Zahl steht das letzte Brett allein in der Mitte.
  // Unter jedem Tisch eine Brett-Tafel: Namen, Partiepunkte, Uhren, wer besser steht. Die Kamera zeigt beide Bretter ganz und lehnt sich
  // bei einem entscheidenden Zug kurz zum betroffenen Brett. Reine Anzeige.
  const SCI_MOMENT_S=1.8, SCI_KIPP_AB=40;   // SCI_KIPP_AB: so deutlich muss die neue Fuehrung sein, sonst ist es nur ein Wackeln um null
  // Freie Flaeche in logischen Leinwand-Pixeln. Im Arena-HUD liegt die Leinwand unter Stand und Band; verdeckt sind nur die Spielerkarten
  // oben links und rechts (SEITEN_RAND_* breit, SEITEN_UNTEN_* hoch). Zwei Wege: zwischen den Karten oder darunter ueber die volle
  // Breite -- genommen wird, was das groessere Bild gibt. Ohne HUD steht rechts die Brett-Liste.
  function sciFlaeche(halbW,hoehe){
    const u=H-6, hud=fiImHud();
    const zoom=(f)=>Math.min(1.15,(f.r-f.l)/(2*halbW),(f.u-SCI.TAFEL_H-4-f.o)/hoehe);
    const zwischen=hud?{l:Math.max(8,SEITEN_RAND_L),r:W-Math.max(8,SEITEN_RAND_R),o:8,u}:{l:8,r:W-230,o:8,u};
    const darunter={l:8,r:W-8,o:Math.max(8,SEITEN_UNTEN_L,SEITEN_UNTEN_R),u};
    const f=hud&&zoom(darunter)>zoom(zwischen)?darunter:zwischen;
    return {...f,z:zoom(f)};
  }
  // Ein Brett mit beiden Figuren und Namensschildern, relativ zur Tischmitte am Boden (bei Zoom 1).
  const SCI_EINHEIT=Object.freeze({x:190,oben:172,unten:112});
  // Die Tischplatte als Sperrzone fuers Werte-Schild: die Raute in acht waagerechten Streifen.
  function sciSperrBrett(t,P,bild){
    const h=SCI.S/2+SCI.RAND, e=[[-h,-h],[h,-h],[h,h],[-h,h]].map(([x,y])=>bild(P(t.x+x,t.y+y,SCI.TISCH)));
    const xs=e.map(q=>q[0]), ys=e.map(q=>q[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
    const w=x1-x0, ho=(y1-y0)/8, aus=[];
    for(let i=0;i<8;i++){ const b=w*Math.min(1,1-Math.min(Math.abs(2*i/8-1),Math.abs(2*(i+1)/8-1))); aus.push({x:x0+(w-b)/2,y:y0+i*ho,w:b,h:ho}); }
    return aus;
  }
  function sciTischPlatz(anzahl){
    const d=SCI.PAAR/2;
    return anzahl>1?[{x:-d,y:d},{x:d,y:-d}]:[{x:0,y:0}];
  }
  // Entscheidende Momente (nur aus Enthuelltem): ab dem 4. Zug ein Zug, mit dem die Fuehrung deutlich kippt, gefallenes Blaettchen, Partie-Ende.
  function sciMoment(i,art_,text){
    const m=sciSt.moment;
    if(m&&m.i===i&&m.key===art_)return;
    if(m&&buehneT-m.t0<SCI_MOMENT_S&&m.rang>(art_.startsWith("kipp")?1:2))return;
    sciSt.moment={i,key:art_,text,t0:running?buehneT:buehneT-SCI_MOMENT_S,rang:art_.startsWith("kipp")?1:art_.startsWith("ende")?3:2};
  }
  function sciMomentStaerke(i){
    const m=sciSt.moment; if(!m||m.i!==i)return 0;
    const t=buehneT-m.t0; if(t<0||t>=SCI_MOMENT_S)return 0;
    return Math.min(1,t/0.25,(SCI_MOMENT_S-t)/0.4);
  }
  // Brett-Tafel unter einem Tisch: wer fuehrt am Brett (Partien), wessen Uhr laeuft, wer besser steht; am Partie-Ende das Ergebnis.
  function sciBrettTafel(art,x,y,w,i,a,b,st,ende,farben,leuchtet){
    const hh=SCI.TAFEL_H;
    sciTafel(x,y,w,hh,leuchtet?"#ffd66b":undefined);
    ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,hh); ctx.clip();
    sciText("BRETT "+(i+1)+(st.match?" · PARTIE "+(st.partieNr+1)+"/"+bnBloecke(art):"")+" · ZUG "+Math.min(st.zug,st.zugMax)+"/"+st.zugMax,x+8,y+11,"#aab3c4",12,"left");
    const pa=st.match?st.punkte.pa:null, pb=st.match?st.punkte.pb:null;
    if(st.match){
      const vorn=pa>pb?0:pb>pa?1:-1;
      sciText("Partien "+sciPkt(pa)+" : "+sciPkt(pb),x+w-8,y+11,vorn<0?"#dfe6ef":farben[vorn],13,"right");
    }
    if(ende){
      const g=ende.sieger, farbe=g<0?"#dfe6ef":farben[g];
      const titel=sciEndeText(ende,a,b);
      let px=21; while(px>13&&sciBreite(titel,px)>w-16)px--;
      sciText((st.fertig?"BRETT ENTSCHIEDEN":"PARTIE "+ende.nr+" BEENDET"),x+w/2,y+29,"#aab3c4",12);
      sciText(titel,x+w/2,y+50,farbe,px,"center","'RaniraSeason',Georgia,serif");
      sciText("Stand am Brett "+sciPkt(ende.stand[0])+" : "+sciPkt(ende.stand[1]),x+w/2,y+hh-11,"#f2efe6",13);
      ctx.restore(); return;
    }
    [[a,0],[b,1]].forEach(([u,s])=>{
      const yy=y+30+s*21;
      const rest=u.vizUhrAnzeige!=null?u.vizUhrAnzeige:schachUhrWert(u,art), gefallen=schachUhrWert(u,art)<=0;
      const dran=!st.fertig&&st.amZug===s, knapp=gefallen||rest<30;
      ctx.fillStyle=farben[s]; ctx.fillRect(x+7,yy-9,5,18);
      let name=String(u.n||"?"); ctx.font="800 16px 'Barlow Condensed',sans-serif";
      while(name.length>4&&ctx.measureText(name).width>w-100)name=name.slice(0,-2);
      sciText(name===String(u.n||"?")?name:name+"…",x+18,yy,"#f2efe6",16,"left");
      ctx.fillStyle=knapp?"#3a1414":dran?"#f2e9d8":"#232839"; ctx.fillRect(x+w-62,yy-9,55,18);
      ctx.strokeStyle=knapp?"#ff6b5c":dran?"#ffd66b":"rgba(255,255,255,.18)"; ctx.lineWidth=1.5; ctx.strokeRect(x+w-62,yy-9,55,18);
      sciText(sciZeit(gefallen?0:rest),x+w-34.5,yy+0.5,knapp?"#ff8a7c":dran?"#111":"#9aa3b3",15);
    });
    // Vorteil: ein Anteilsbalken in beiden Farben; die Heimfarbe waechst mit dem Vorsprung. Balken und Text kommen aus demselben Wert.
    const anteil=st.v/(Math.abs(st.v)+150), bx=x+7, bw=w-14, by=y+hh-17, teil=bw*(0.5+anteil/2);
    ctx.fillStyle=farben[0]; ctx.fillRect(bx,by,teil,13);
    ctx.fillStyle=farben[1]; ctx.fillRect(bx+teil,by,bw-teil,13);
    ctx.fillStyle="rgba(255,255,255,.85)"; ctx.fillRect(bx+bw/2-1,by-2,2,17);
    const wie=Math.abs(anteil)<0.2?" steht leicht besser":Math.abs(anteil)<0.55?" steht besser":" steht klar besser";
    // ganzer Name; nur wenn er nicht in den Balken passt, der erste Wortteil (nichts abschneiden)
    let wer=String((st.v>0?a:b).n||"?"); ctx.font="800 12px 'Barlow Condensed',sans-serif";
    if(ctx.measureText(wer+wie).width>bw-10)wer=wer.split(" ")[0];
    sciText(st.v===0?"ausgeglichen":wer+wie,bx+bw/2,by+7,"#f2efe6",12);
    ctx.restore();
  }

  function schachIsoZeichnen(){
    sciBilderStart();
    const art=BB();
    const k=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paare=[]; for(let i=0;i<k;i++)paare.push([TEILNEHMER.find(u=>u.side===0&&u.brett===i),TEILNEHMER.find(u=>u.side===1&&u.brett===i)]);
    const gueltig=(i)=>!!(paare[i]&&paare[i][0]&&paare[i][1]);
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    const alleFertig=paare.every(([a,b])=>!a||!b||(fertig(a)&&fertig(b)));
    const welle=schachWelleJetzt();
    let bretter=welle?welle.bretter.filter(gueltig):[];
    if(!bretter.length){ if(!gueltig(schachFokus))schachFokus=Math.max(0,paare.findIndex((p,i)=>gueltig(i))); bretter=[schachFokus]; }
    const farben=[css("--home"),css("--away")];
    const kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const d=SCI.PAAR/2;
    const plan={x0:-d-SCI.WAND,y0:-d-SCI.WAND,x1:d+9,y1:d+9};
    const bake=sciSaalBacken(plan,farben,kurz);
    const plaetze=sciTischPlatz(bretter.length);
    const dt=sciSt.letzteT==null?1:buehneT-sciSt.letzteT;
    if(dt<0){ sciSt.zug.clear(); sciSt.blatt.clear(); sciSt.ende.clear(); sciSt.kam=null; sciSt.moment=null; sciSt.welle=null; sciSt.fokus=null; sciSt.nah=null; }
    // Kamera: beide Tische samt Figuren ganz in der freien Flaeche, darunter die Tafeln
    const halbW=(bretter.length>1?SCI.T*SCI.PAAR/2:0)+SCI_EINHEIT.x, hoehe=SCI_EINHEIT.oben+SCI_EINHEIT.unten;
    const F=sciFlaeche(halbW,hoehe), platzH=F.u-SCI.TAFEL_H-4-F.o, zMax=F.z;
    let zZiel=zMax*0.93, xZiel=0;
    // entscheidender Moment: kurz naeher an das Brett, ohne das andere aus dem Bild zu schieben
    const m=sciSt.moment, mi=m?bretter.indexOf(m.i):-1, stark=mi>=0?sciMomentStaerke(m.i):0;
    if(stark>0){
      zZiel=zMax*(0.93+0.07*stark);
      const spiel=Math.max(0,(F.r-F.l)/2-halbW*zZiel);
      xZiel=Math.sign(sciBx(plaetze[mi].x,plaetze[mi].y))*spiel*stark;   // das einzelne Brett steht schon in der Mitte: 0
    }
    const sanft=!running||dt<0||dt>1?1:1-Math.exp(-6*dt);
    const c=sciSt.kam||{z:zZiel,x:xZiel};
    sciSt.kam={z:c.z+(zZiel-c.z)*sanft,x:c.x+(xZiel-c.x)*sanft}; sciSt.letzteT=buehneT;
    let z=sciSt.kam.z;
    const szene=schDsSzene();
    // Bildmitte der Tische: Flaeche zwischen oberem Rand und Tafeln; der Saal selbst wird um diesen Punkt skaliert.
    let mx=(F.l+F.r)/2-sciSt.kam.x, my=F.o+(platzH-hoehe*z)/2+SCI_EINHEIT.oben*z;
    // Szene (46-20): die Kamera geht nah an Gesicht und Brett
    // Zwischen den Szenen (46-20): nah an das spannendere Brett (knappe Uhr, enger Stand); bei Zeitnot oder Fehlgriff kurz auf Gesicht und Hand.
    const gross=szene?null:schDsNah(), dsBild=!!SCH_DS_PLAN&&!alleFertig;
    let fokusI=-1;
    if(dsBild){
      const eng=(i)=>{ const [a,b]=paare[i], st=sciStand(art,a,b); return Math.min(schachUhrWert(a,art),schachUhrWert(b,art))+Math.abs(st.v)/4+(st.fertig?1000:0); };
      const alt=sciSt.fokus&&bretter.includes(sciSt.fokus.i)?sciSt.fokus:null;
      let best=bretter.reduce((x,i)=>eng(i)<eng(x)?i:x,bretter[0]);
      if(alt&&dt>=0&&(buehneT-alt.t0<6||eng(alt.i)-eng(best)<20))best=alt.i;
      if(!alt||alt.i!==best||dt<0)sciSt.fokus={i:best,t0:buehneT};
      fokusI=gross&&bretter.includes(gross.u.brett)?gross.u.brett:best;
    }
    if(fokusI>=0&&!szene){
      const t=plaetze[bretter.indexOf(fokusI)];
      let X=sciBx(t.x,t.y), Y=sciBy(t.x,t.y,SCI.TISCH)-40, zN=Math.min(zMax*1.5,(F.r-F.l)/500), unten=SCI.TAFEL_H/2;
      if(gross){
        const s=gross.u.side, q=[sciBx(t.x+(s?SCI.BX:SCI.WX),t.y+(s?SCI.BY:SCI.WY)),sciBy(t.x+(s?SCI.BX:SCI.WX),t.y+(s?SCI.BY:SCI.WY),0)];
        X=(q[0]*2+sciBx(t.x,t.y))/3; Y=q[1]-58; zN=Math.min(zMax*2.5,(F.r-F.l)/300);
      }
      const ziel={z:zN, mx:(F.l+F.r)/2-X*zN, my:(F.o+F.u)/2-unten-Y*zN};
      const n=sciSt.nah&&dt>=0&&dt<1&&running?sciSt.nah:ziel, f=!running||dt<0||dt>1?1:1-Math.exp(-(gross?9:4)*dt);
      sciSt.nah={z:n.z+(ziel.z-n.z)*f, mx:n.mx+(ziel.mx-n.mx)*f, my:n.my+(ziel.my-n.my)*f};
      z=sciSt.nah.z; mx=sciSt.nah.mx; my=sciSt.nah.my;
    }
    else if(szene&&dsBild&&sciSt.nah){ z=sciSt.nah.z; mx=sciSt.nah.mx; my=sciSt.nah.my; }   // die Szene faehrt aus der nahen Einstellung los, nicht erst in die Totale
    const nahI=szene?bretter.indexOf(szene.e.brett):-1;
    if(nahI>=0){
      const t=plaetze[nahI], seite=szene.e.art==="ablenken"?(szene.e.ziel.side===0?-1:1):szene.e.wer.side===0?-1:1;
      const X=sciBx(t.x,t.y)+seite*55, Y=sciBy(t.x,t.y,SCI.TISCH)-18, k=szene.k, zN=Math.min(zMax*1.6,(F.r-F.l)/430);
      z=z+(zN-z)*k; mx=mx+((F.l+F.r)/2-X*zN-mx)*k; my=my+((F.o+F.u)/2+92-Y*zN-my)*k;
    }
    const P=(x,y,zz)=>[sciBx(x,y), sciBy(x,y,zz)];
    const bild=(p)=>[mx+p[0]*z, my+p[1]*z];
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#0e1017"; ctx.fillRect(0,0,W,H);
    ctx.translate(mx,my); ctx.scale(z,z);
    ctx.drawImage(bake.c,Math.round(bake.minX),Math.round(bake.minY));

    // Wartende Wellen, fertige Bretter und Ueberzaehlige stehen hinten: Heim links, Gast rechts
    const schilder=[];
    const heim=new Map();
    { const n=[0,0];
      for(const u of TEILNEHMER){
        if(u.brett!=null&&bretter.includes(u.brett))continue;
        const i=n[u.side]++;
        const px=(u.side===0?-1:1)*(36+60*i), py=-132-(i%2)*14;
        heim.set(u,[px,py]);
        if(schDsUnterwegs(szene,u))continue;
        // Wartende schauen nicht wie Saeulen zu: sie wippen, beugen sich vor und drehen sich zum Brett
        const takt=buehneT*0.9+i*1.7+u.side*2.3, vor=Math.pow(Math.max(0,Math.sin(takt*0.53)),6);
        if(szene||gross)ctx.globalAlpha=szene?1-0.68*szene.k:0.3;   // in Szene und Nahaufnahme treten die Unbeteiligten zurueck
        sciFigur(u,px+Math.sin(takt)*3,py+vor*16,vor>0.4?(u.side===0?0:4):u.side===0?1:3,farben[u.side]);
        ctx.globalAlpha=1;
        if(!szene&&!gross)schilder.push({x:px,y:py+14,text:kernKuerzel(u),farbe:farben[u.side]});
      }
    }
    schachMiniRects=[]; schachFokusRect=null;
    const gezeigt=bretter.map((i,n)=>{
      const t={i,x:plaetze[n].x,y:plaetze[n].y}, [a,b]=paare[i];
      const st=sciStand(art,a,b), zug=sciZugAktion(i,st), ende=sciPartieEnde(art,a,b,st);
      const endeP=ende?sciSeit(sciSt.ende,i+":"+st.partieNr,SCI_ENDE_S):0;
      // Blaettchen: je Seite, sobald die enthuellte Uhr auf null steht
      const blatt=[a,b].map((u,s)=>{ const key=i+":"+st.partieNr+":"+s; if(schachUhrWert(u,art)>0){ sciSt.blatt.delete(key); return null; }
        if(!sciSt.blatt.has(key)&&!ende)sciMoment(i,"blatt:"+key,"Blättchen gefallen!");
        return sciSeit(sciSt.blatt,key,0.6); });
      const note=zug&&zug.zieh>=1?sciNote(art,st,a,b):null;
      if(note&&(note.text==="!!"||note.text==="??")&&st.zug>=4&&Math.abs(st.v)>=SCI_KIPP_AB)sciMoment(i,"kipp:"+i+":"+st.partieNr+":"+st.halb,note.gut?"Starker Zug!":"Patzer!");
      if(ende&&endeP<1)sciMoment(i,"ende:"+i+":"+st.partieNr,"Partie entschieden!");
      return {t,a,b,st,zug,ende,endeP,blatt,note};
    });
    const blasen=[], nervListe=[];
    // Werte sichtbar (45-18): aus dem gerade ausgefuehrten Zug der gezeigten Bretter; hoechstens eine Aussage.
    if(!szene&&!gross)wsiMelde(gezeigt.flatMap(G=>{
      if(!G.zug||G.zug.p<1||G.ende||(fokusI>=0&&G.t.i!==fokusI))return [];   // nur, was die Kamera gerade zeigt
      const u=G.st.halb%2===1?G.a:G.b;
      return wsiSchachZug(art,u,G.t.i+":"+G.st.partieNr+":"+G.st.halb);
    }));
    const wsi=szene||gross?null:wsiAktiv();
    let wsiOrt=null;
    for(const G of gezeigt.slice().sort((p,q)=>(p.t.x+p.t.y)-(q.t.x+q.t.y))){
      const {t,a,b,st,zug,ende,endeP,blatt,note}=G;
      const mitte=P(t.x,t.y,SCI.TISCH), licht=sciMomentStaerke(t.i);
      if(licht>0){
        const q=P(t.x,t.y,0), gr=ctx.createRadialGradient(q[0],q[1],40,q[0],q[1],250);
        gr.addColorStop(0,"rgba(255,214,107,"+(0.55*licht)+")"); gr.addColorStop(1,"rgba(255,214,107,0)");
        ctx.save(); ctx.translate(q[0],q[1]); ctx.scale(1,0.55); ctx.translate(-q[0],-q[1]); ctx.fillStyle=gr; ctx.fillRect(q[0]-250,q[1]-250,500,500); ctx.restore();
      }
      const wp=P(t.x+SCI.WX,t.y+SCI.WY,0), sp=P(t.x+SCI.BX,t.y+SCI.BY,0), uhr=sciUhrOrt(t,P);
      // Wer zieht, beugt sich zum Brett und greift danach zur Uhr
      const geste=(seite,o)=>{
        if(!zug||zug.seite!==seite||zug.p>=1)return o;
        const zu=(zz,w)=>{ const dx=zz[0]-o[0], dy=zz[1]-o[1], l=Math.hypot(dx,dy)||1; return [o[0]+dx/l*w,o[1]+dy/l*w]; };
        // Schwarz steht hinter dem Tisch: nur seitlich und etwas hoeher, sonst verschwindet die Figur hinter der Platte
        if(seite===1){ const w=zug.druck!=null?Math.sin(Math.PI*zug.druck):Math.sin(Math.PI*zug.zieh); return [o[0]-(zug.druck!=null?30:20)*w,o[1]-6*w]; }
        return zug.druck!=null?zu(uhr,48*Math.sin(Math.PI*zug.druck)):zu(mitte,36*Math.sin(Math.PI*zug.zieh));
      };
      const wq=geste(0,wp), sq=geste(1,sp), jubel=(seite)=>!!ende&&ende.sieger===seite&&endeP<1&&running;
      const sz=szene&&szene.e.brett===t.i?szene:null;
      const nerv=[schDsNerven(a),schDsNerven(b)];
      const spieler=(u,q,k8,seite)=>{
        const o=schDsSitzer(sz,u,q,uhr,mitte), n=nerv[seite], dran=!st.fertig&&st.amZug===seite;
        const zittern=n&&n.zeitnot&&dran&&!o?Math.sin(buehneT*41+seite)*2.2:0;
        const h=!o&&!ende&&wsi&&wsi.u===u?wsiKippe(wsi,seite===0?1:-1):null;
        const x=q[0]+(o?o.dx||0:h?0:zittern), y=q[1]+(o?o.dy||0:0);
        if(o&&o.pose)schDsFigur(u,x,y,k8,farben[seite],o.pose,o.prog); else wsiGekippt(h,x,y,()=>sciFigur(u,x,y,k8,farben[seite],jubel(seite)));
        if(o&&o.blase)blasen.push([x,y-118,o.blase,farben[seite]]);
        else if(h){ const hy=sciKopf(u,k8)*h.sy; wsiOrt=[x+h.dx-hy*Math.sin(h.a),y+h.dy+hy*Math.cos(h.a)]; }
        else if(!sz&&!ende&&!gross&&!wsi)nervListe.push([u,n,x,y,dran]);
      };
      spieler(b,sq,3,1);
      sciTisch(t,P,st);
      sciUhrbrett(t,P);
      sciUhr(t,P,st.fertig||ende?-1:st.amZug,zug&&zug.druck!=null?{seite:zug.seite,p:zug.druck}:null,blatt);
      const zieherNerv=zug?nerv[zug.seite]:null;
      sciSteine(t,P,st,zug?{p:zug.zieh,x0:st.letzter.x0,y0:st.letzter.y0,x1:st.letzter.x1,y1:st.letzter.y1,opfer:zug.opfer,wackel:!!(zieherNerv&&(zieherNerv.fehlgriff||zieherNerv.zeitnot))}:null,
        ende&&ende.sieger>=0?{farbe:ende.sieger===0?"b":"w",p:endeP*4}:null,szene&&szene.e.brett===t.i&&szene.e.art==="umwerfen"?schDsChaos(szene,t.i):schDsLiegt(t.i,st.partieNr)?1:0);
      spieler(a,wq,0,0);
      if(sz)for(const L of schDsLaeufer(sz,heim,{w:wp,s:sp})){
        schDsFigur(L.u,L.x,L.y,L.k8,farben[L.u.side],L.pose,L.prog);
        schilder.push({x:L.x,y:L.y+15,text:kernKuerzel(L.u),farbe:farben[L.u.side]});
        if(L.blase)blasen.push([L.x,L.y-118,L.blase,L.rand]);
      }
      schilder.push({x:sp[0],y:sp[1]+16,text:kernKuerzel(b),farbe:farben[1]},{x:wp[0],y:wp[1]+16,text:kernKuerzel(a),farbe:farben[0]});   // Schilder stehen still, nur die Figur beugt sich
      if(note){ const w=sciFeld(t,st.letzter.x1,st.letzter.y1), q=P(w[0],w[1],SCI.TISCH); sciText(note.text,q[0]+16,q[1]-30,note.gut?"#8cf28a":"#ff7a6b",22); }
      // Tischschild an der vorderen Ecke
      const e=P(t.x+SCI.S/2+SCI.RAND,t.y+SCI.S/2+SCI.RAND,0);
      sciText("Brett "+(t.i+1),e[0],e[1]+14,st.fertig?"#ffd66b":"#f2efe6",17);
    }
    feldIsoSchilder(schilder);
    for(const n of nervListe)schDsNervenZeichnen(...n);
    schDsBlasen(blasen);
    // Nahaufnahme: das Wort steht gross ueber dem Kopf
    if(gross){
      const G=gezeigt.find(x=>x.t.i===gross.u.brett);
      if(G){
        const s=gross.u.side, q=P(G.t.x+(s?SCI.BX:SCI.WX),G.t.y+(s?SCI.BY:SCI.WY),0), y=q[1]-132;
        wsiOrt=[q[0],q[1]+sciKopf(gross.u,s?3:0)];
        if(gross.art!=="fehlgriff")for(let i=0;i<3;i++){ const p=(buehneT*1.6+i*0.33)%1; ctx.fillStyle="rgba(150,205,255,"+(1-p)+")"; ctx.beginPath(); ctx.ellipse(q[0]-20+i*20+(i-1)*p*7,q[1]-100+p*24,2.6,4,0,0,6.2832); ctx.fill(); }
      }
    }
    // entscheidender Moment: ein Ruf ueber dem betroffenen Brett
    for(const G of szene||gross||wsi?[]:gezeigt){
      const licht=sciMomentStaerke(G.t.i); if(licht<=0)continue;
      const q=P(G.t.x,G.t.y,0); ctx.globalAlpha=licht; sciText(sciSt.moment.text,q[0],q[1]-118,"#ffd66b",26,"center","'RaniraSeason',Georgia,serif"); ctx.globalAlpha=1;
    }
    ctx.restore(); ctx.save();
    // Ton wie bisher: je neuem Halbzug Figurenklack und Uhr; einmal Matt am Ende
    for(const G of gezeigt){
      const zieher=G.st.halb%2===1?G.a:G.b;
      if(G.st.letzter&&zieher._tonHalb!==G.st.halb){ zieher._tonHalb=G.st.halb; sfx("speed-schach",G.st.letzter.schlag?"schlag":"zug"); sfx("speed-schach","uhr"); }
    }
    // Brett-Tafeln unter den Tischen (nie ueber den Tischen, nie ueber den Spielerkarten)
    const pw=Math.min(SCI.TAFEL_B,(F.r-F.l-8)/2), ty=F.u-SCI.TAFEL_H;
    let p0=0,p1=0; for(const [a,b] of paare)if(a&&b){ p0+=duellBrettPunkte(art,a); p1+=duellBrettPunkte(art,b); }
    const gesamt=p0>p1?0:p1>p0?1:-1;
    if(alleFertig&&gesamt>=0&&!schachMattGehoert){ schachMattGehoert=true; sfx("speed-schach","matt"); }
    if(!szene&&fokusI>=0){
      // unten gross die Tafel des gezeigten Bretts, das andere bleibt als kleine Tafel oben rechts
      for(const G of gezeigt){
        if(gross&&G.t.i!==fokusI)continue;   // die kleine Tafel wuerde das grosse Wort verdecken
        const gr=G.t.i===fokusI, k=gr?1:0.72, x=gr?(F.l+F.r)/2-pw/2:F.r-pw*k-4, y=gr?ty:F.o+6;
        ctx.save(); ctx.translate(x,y); ctx.scale(k,k); sciBrettTafel(art,0,0,pw,G.t.i,G.a,G.b,G.st,G.ende,farben,sciMomentStaerke(G.t.i)>0); ctx.restore();
      }
    }
    if(!szene&&fokusI<0)gezeigt.forEach((G,n)=>{
      const q=bild(P(G.t.x,G.t.y,0));
      let x=q[0]-pw/2;
      if(gezeigt.length>1){ const links=sciBx(G.t.x,G.t.y)<0, mitteX=(F.l+F.r)/2; x=links?Math.min(x,mitteX-pw-4):Math.max(x,mitteX+4); }
      x=Math.max(F.l,Math.min(F.r-pw,x));
      sciBrettTafel(art,x,ty,pw,G.t.i,G.a,G.b,G.st,G.ende,farben,sciMomentStaerke(G.t.i)>0);
    });
    if(!szene&&!fiImHud())sciBrettListe(art,paare,farben);
    schDsKopf(szene,F,farben);
    // Werte sichtbar: nach allen Tafeln, in Bildschirm-Pixeln, damit nichts das Schild verdeckt oder abschneidet.
    const wm=gross&&wsiOrt?wsiSchachNah(gross):wsi;
    if(wm&&wsiOrt&&!szene){ const q=bild(wsiOrt); wsiSchild(q[0],q[1],wm,0.9,{l:8,r:fiImHud()?W-8:F.r,o:8,u:F.u-SCI.TAFEL_H-6},wsiSperren().concat(fiImHud()?[{x:0,y:0,w:SEITEN_RAND_L,h:SEITEN_UNTEN_L},{x:W-SEITEN_RAND_R,y:0,w:SEITEN_RAND_R,h:SEITEN_UNTEN_R}]:[],gezeigt.flatMap(G=>sciSperrBrett(G.t,P,bild)))); }
    // neue Welle: kurz ansagen
    if(welle){
      if(!sciSt.welle||sciSt.welle.i!==welle.i)sciSt.welle={i:welle.i,t0:running?buehneT:buehneT-2};
      const t=buehneT-sciSt.welle.t0;
      if(welle.i>0&&t<2&&!alleFertig&&!szene){
        ctx.globalAlpha=Math.max(0,Math.min(1,(2-t)/0.4));
        sciText("Welle "+(welle.i+1)+" von "+welle.von+" · "+(bretter.length>1?"Bretter "+bretter.map(x=>x+1).join(" und "):"Brett "+(bretter[0]+1)),(F.l+F.r)/2,F.o+14,"#ffd66b",22,"center","'RaniraSeason',Georgia,serif");
        ctx.globalAlpha=1;
      }
    }
    // Den Sieger meldet das Banner oben (71-08); hier keine zweite Tafel, beide Bretter bleiben frei.
    ctx.restore();
  }
  function sondenSchachIso(){ return {
    wsiStand:()=>{ const m=wsiAktiv(); return m?{n:m.u.n, attr:m.attr, gut:m.gut, satz:m.satz, t:buehneT}:null; },
    schachBild:(m)=>{ const vorher=sciWunsch; sciWunsch=m==="iso"||m==="alt"?m:null; if(istBuehne(disc)&&!running)draw(); return vorher; },
    schachIsoStand:()=>{ if(!schachIsoAktiv()||!TEILNEHMER.length)return null;
      const w=schachWelleJetzt(), bretter=w?w.bretter:[schachFokus];
      const stand=(i)=>{ const a=TEILNEHMER.find(u=>u.side===0&&u.brett===i), b=TEILNEHMER.find(u=>u.side===1&&u.brett===i); if(!a||!b)return null;
        const s=sciStand(BB(),a,b); return {brett:i,halb:s.halb,partie:s.partieNr,v:s.v,fertig:s.fertig,uhr:[schachUhrWert(a,BB()),schachUhrWert(b,BB())]}; };
      const erst=stand(bretter[0]); if(!erst)return null;
      return {...erst,done,welle:w?w.i:null,bretter,je:bretter.map(stand),kamera:sciSt.kam?{...sciSt.kam}:null,moment:sciSt.moment?{...sciSt.moment}:null}; }
  }; }
  // </hash-aus>
