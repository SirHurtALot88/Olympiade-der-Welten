  // <hash-aus> SCHACH ISO-SAAL (22.12.): reine Anzeige, kein rr(), kein Feld an Teilnehmern (Blickrichtung wird nur fuer den Zeichenaufruf gestellt und zurueckgesetzt); Stellung, Uhr und Stand kommen aus runden[].
  // ==================== SPEED-SCHACH: DER ISOMETRISCHE SCHACHSAAL ====================
  // Stufe 1 zum Mockup schach-varianten-15-12.html (Reiter C Brettduelle, Halle aus A): die HEUTIGE Rechnung auf der Iso-Buehne. Die neuen Regeln (Wellen, Wartende, Schiri) sind ein eigener Schritt.
  //
  // WAS GEZEIGT WIRD: je Brett ein Tisch mit Iso-Brett, Steinen und Uhr, beide Spieler als ihre echten Figuren (Weiss vorn links, Schwarz hinten rechts). Die Regie faehrt zum laufenden Brett
  // (Klick auf einen anderen Tisch heftet an, Klick aufs grosse Brett loest, wie bisher). Die Stellung ist wie bisher eine von sechs echten Partien (SCHACH_PARTIEN, 46-06).
  //
  // WELT in Schachsaal-Einheiten, Raute aus 61-00 (hier fest, weil KERN_ANSICHTEN erst spaeter im Text steht): Bild = (0,5x-0,5y , 0,25x+0,25y - 0,8z) * T.
  const SCI=Object.freeze({T:115,S:2.2,TISCH:0.45,RAND:0.45,AB:6.2,ABY:7.4,WAND:4.3,WANDH:3.1,FIG:1.55,BLICK:0.67,
    WX:-0.35,WY:2.45,BX:0.35,BY:-2.45});   // Weiss- und Schwarz-Spieler relativ zur Tischmitte
  let sciWunsch=null;                        // Sonde/QA: "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  const sciSt={bilder:Object.create(null),gestartet:false,bake:null,bakeS:"",kam:null,letzteT:null,
    zug:new Map(),blatt:new Map(),ende:new Map(),brettEnde:new Map()};   // nur Anzeige: wann welche Aktion zuerst gesehen wurde (buehneT)
  const SCI_BILDER=Object.freeze({
    boden:"../sprites/arena/boden_pflaster.png", stein:"../sprites/arena/boden_stein.png", uhr:"../sprites/arena/schach/schachuhr.png",
    pub_a:"../sprites/arena/tdm/publikum_sitz_a.png", pub_b:"../sprites/arena/tdm/publikum_sitz_b.png"});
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
  // Tische in zwei Reihen (ab drei Brettern), Brett i in Spalte i/Reihen.
  function sciPlan(k){
    const reihen=k>2?2:1, spalten=Math.max(1,Math.ceil(k/reihen)), tische=[];
    for(let i=0;i<k;i++)tische.push({i,x:Math.floor(i/reihen)*SCI.AB,y:(i%reihen)*SCI.ABY});
    return {tische,x0:-SCI.WAND,y0:-SCI.WAND,x1:(spalten-1)*SCI.AB+SCI.WAND,y1:(reihen-1)*SCI.ABY+SCI.WAND+1.4};
  }
  function sciSaalBacken(plan,farben,kurz){
    const s=[plan.x1,plan.y1,farben[0],farben[1],kurz[0],kurz[1],W,H,sciBild("boden")?1:0,sciBild("stein")?1:0,sciBild("pub_a")?1:0,sciBild("pub_b")?1:0].join("|");
    if(sciSt.bake&&sciSt.bakeS===s)return sciSt.bake;
    const {x0,y0,x1,y1}=plan, T=SCI.T, H0=SCI.WANDH;
    // Flaeche um den Saal: Spielraum fuer die Kamera (halbes Bild in jede Richtung)
    const mx=W*0.75, my=H*0.9;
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
  // Blick k8: 0 = Ost (Weiss am Brett, seitlich zum Brett), 3 = Suedwest (Schwarz), 1 = Suedost (Zuschauer Heim). jubel: Huepfer des Siegers.
  function sciFigur(u,px,py,k8,ring,jubel){
    const k=SCI.FIG*sciMass(u);
    ctx.fillStyle="rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(px,py,18*k,7*k,0,0,6.2832); ctx.fill();
    ctx.strokeStyle=ring; ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(px,py,20*k,8*k,0,0,6.2832); ctx.stroke();
    const alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt,blick8:u.vizBlick8,blick:u.vizBlick,jubel:u.vizJubel};
    u.vx=(k8===0||k8===1||k8===7)?2.9:-2.9; u.vy=0; u.lunge=0; u.tgt=null; u.vizBlick8=k8; u.vizBlick=undefined; u.vizJubel=!!jubel;
    ctx.save(); ctx.translate(px,py); ctx.scale(k,k);
    try{ zeichneSprite(ctx,u,0,-19,false); }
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
  function sciSteine(t,P,stand,gleit,kippt){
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
        sciStein(zieht,[q[0],q[1]-Math.sin(Math.PI*e)*g*0.75],g*1.25,0);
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
  // Links unten: das gezeigte Brett (beide Uhren, Matchstand am Brett, wer am Zug ist, Vorteilsbalken).
  function sciBrettTafel(art,plan,a,b,st,farben){
    const x=12, w=348, hh=138, y=H-hh-10;
    sciTafel(x,y,w,hh);
    sciText("BRETT "+(a.brett+1)+" VON "+plan.tische.length+(st.match?" · PARTIE "+(st.partieNr+1)+" VON "+bnBloecke(art):"")+" · ZUG "+Math.min(st.zug,st.zugMax)+"/"+st.zugMax,x+10,y+13,"#aab3c4",14,"left");
    [[a,0,"WEISS"],[b,1,"SCHWARZ"]].forEach(([u,s,f])=>{
      const yy=y+40+s*36, rest=u.vizUhrAnzeige!=null&&a.brett===schachFokus?u.vizUhrAnzeige:schachUhrWert(u,art);
      ctx.fillStyle=farben[s]; ctx.fillRect(x+8,yy-14,6,29);
      sciText(sciName(u,18),x+22,yy-5,"#f2efe6",19,"left");
      const pp=st.match?(s===0?st.punkte.pa:st.punkte.pb):null;
      const gefallen=schachUhrWert(u,art)<=0;
      sciText(f+(st.match?" · "+sciPkt(pp)+(pp===1?" Partiepunkt":" Partiepunkte"):" · "+u.summe+" Punkte")+(gefallen?" · Zeit abgelaufen":""),x+22,yy+11,gefallen?"#ff8a7c":"#8f99ab",12,"left");
      const dran=!st.fertig&&st.amZug===s, knapp=gefallen||rest<30;
      ctx.fillStyle=knapp?"#3a1414":dran?"#f2e9d8":"#232839"; ctx.fillRect(x+w-92,yy-14,80,29);
      ctx.strokeStyle=knapp?"#ff6b5c":dran?"#ffd66b":"rgba(255,255,255,.18)"; ctx.lineWidth=1.5; ctx.strokeRect(x+w-92,yy-14,80,29);
      sciText(sciZeit(gefallen?0:rest),x+w-52,yy+1,knapp?"#ff8a7c":dran?"#111":"#9aa3b3",22);
    });
    // Vorteil: ein Anteilsbalken in beiden Farben; die Heimfarbe waechst mit dem Vorsprung. Balken und Text kommen aus demselben Wert.
    const anteil=st.v/(Math.abs(st.v)+150), bx=x+10, bw=w-20, by=y+hh-22, teil=bw*(0.5+anteil/2);
    ctx.fillStyle=farben[0]; ctx.fillRect(bx,by,teil,14);
    ctx.fillStyle=farben[1]; ctx.fillRect(bx+teil,by,bw-teil,14);
    ctx.fillStyle="rgba(255,255,255,.85)"; ctx.fillRect(bx+bw/2-1,by-3,2,20);
    const wie=Math.abs(anteil)<0.2?" steht leicht besser":Math.abs(anteil)<0.55?" steht besser":" steht klar besser";
    sciText(st.v===0?"ausgeglichen":sciName(st.v>0?a:b,16)+wie,bx+bw/2,by+7,"#f2efe6",13);
  }
  // Rechts: alle Bretter mit Ergebnis bzw. laufendem Vorteil; unten der Mannschaftsstand.
  function sciBrettListe(art,plan,paare,farben){
    const w=210, x=W-w-8, zh=20, y=74, h=44+plan.tische.length*zh;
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
  // Linke Kante der Ergebnis-Karten: rechts neben der Weiss-Figur vor dem Tisch, nie ueber der Brett-Tafel.
  const sciKartenKante=(tischX)=>Math.max(372,tischX-112);
  function sciKarte(x,cy,oben,haupt,unten,farbe,p){
    const w=Math.max(250,sciBreite(haupt,24)+44), h=74, cx=x+w/2, y=cy-h/2+(1-Math.min(1,p*6))*16;
    ctx.fillStyle="#0c101a"; ctx.fillRect(x,y,w,h); sciTafel(x,y,w,h,farbe);
    ctx.fillStyle=farbe; ctx.fillRect(x,y,w,4);
    sciText(oben,cx,y+17,"#aab3c4",13);
    sciText(haupt,cx,y+39,farbe,24,"center","'RaniraSeason',Georgia,serif");
    sciText(unten,cx,y+61,"#f2efe6",14);
  }

  // ---------------- Das Bild ----------------
  function schachIsoZeichnen(){
    sciBilderStart();
    const art=BB();
    const k=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paare=[]; for(let i=0;i<k;i++)paare.push([TEILNEHMER.find(u=>u.side===0&&u.brett===i),TEILNEHMER.find(u=>u.side===1&&u.brett===i)]);
    const gueltig=(i)=>!!(paare[i]&&paare[i][0]&&paare[i][1]);
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    const alleFertig=paare.every(([a,b])=>!a||!b||(fertig(a)&&fertig(b)));
    // Regie: angeheftet, sonst das laufende Duell, sonst das erste offene Brett
    if(schachPin!=null&&gueltig(schachPin))schachFokus=schachPin;
    else if(!alleFertig){
      const lauf=duellLaufendesBrett();
      if(lauf!=null&&gueltig(lauf))schachFokus=lauf;
      else if(!gueltig(schachFokus)||(fertig(paare[schachFokus][0])&&fertig(paare[schachFokus][1]))){
        const o=paare.findIndex(([a,b])=>a&&b&&!(fertig(a)&&fertig(b))); if(o>=0)schachFokus=o;
      }
    } else if(!gueltig(schachFokus))schachFokus=0;
    const farben=[css("--home"),css("--away")];
    const kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const plan=sciPlan(k);
    const bake=sciSaalBacken(plan,farben,kurz);
    // Kamera: weich zum gezeigten Tisch, stehende Bilder springen direkt hin
    const ziel=plan.tische[schachFokus]||plan.tische[0], zx=sciBx(ziel.x,ziel.y), zy=sciBy(ziel.x,ziel.y,0);
    const dt=sciSt.letzteT==null?1:buehneT-sciSt.letzteT;
    if(dt<0){ sciSt.zug.clear(); sciSt.blatt.clear(); sciSt.ende.clear(); sciSt.brettEnde.clear(); }
    const sanft=!running||dt<0||dt>1?1:1-Math.exp(-4*dt);
    const c=sciSt.kam||{x:zx,y:zy};
    sciSt.kam={x:c.x+(zx-c.x)*sanft,y:c.y+(zy-c.y)*sanft}; sciSt.letzteT=buehneT;
    const ex=W/2-sciSt.kam.x, ey=H*SCI.BLICK-sciSt.kam.y;
    const P=(x,y,z)=>[ex+sciBx(x,y), ey+sciBy(x,y,z)];
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#0e1017"; ctx.fillRect(0,0,W,H);
    ctx.drawImage(bake.c,Math.round(ex+bake.minX),Math.round(ey+bake.minY));

    // Wer kein Gegenueber hat (ungleiche Aufstellung), schaut am ersten Tisch zu: je eine Reihe mit Abstand, Heim hinten links, Gast hinten rechts
    const schilder=[];
    { const t0=plan.tische[0], n=[0,0];
      for(const u of TEILNEHMER){
        if(u.brett!=null&&paare[u.brett]&&gueltig(u.brett))continue;
        const i=n[u.side]++;
        // Heim beginnt weit hinten, damit die Reihe nicht unter der Brett-Tafel unten links verschwindet
        const q=u.side===0?P(t0.x-2.9,t0.y-2.6+1.2*i,0):P(t0.x+1.9+1.5*i,t0.y-2.9,0);
        sciFigur(u,q[0],q[1],u.side===0?1:3,farben[u.side]);
        schilder.push({x:q[0],y:q[1]+16,text:kernKuerzel(u),farbe:farben[u.side]});
      }
    }
    schachMiniRects=[];
    for(const t of plan.tische.slice().sort((p,q)=>(p.x+p.y)-(q.x+q.y))){
      const [a,b]=paare[t.i]; if(!a||!b)continue;
      const mitte=P(t.x,t.y,SCI.TISCH);
      if(mitte[0]<-360||mitte[0]>W+360||mitte[1]<-260||mitte[1]>H+320)continue;
      const st=sciStand(art,a,b), fok=t.i===schachFokus;
      const zug=fok?sciZugAktion(t.i,st):null, ende=sciPartieEnde(art,a,b,st);
      const endeP=!ende?0:fok?sciSeit(sciSt.ende,t.i+":"+st.partieNr,SCI_ENDE_S):1;
      const wp=P(t.x+SCI.WX,t.y+SCI.WY,0), sp=P(t.x+SCI.BX,t.y+SCI.BY,0), uhr=sciUhrOrt(t,P);
      // Wer zieht, beugt sich zum Brett und greift danach zur Uhr
      const geste=(seite,o)=>{
        if(!zug||zug.seite!==seite||zug.p>=1)return o;
        const zu=(z,w)=>{ const dx=z[0]-o[0], dy=z[1]-o[1], l=Math.hypot(dx,dy)||1; return [o[0]+dx/l*w,o[1]+dy/l*w]; };
        // Schwarz steht hinter dem Tisch: nur seitlich und etwas hoeher, sonst verschwindet die Figur hinter der Platte
        if(seite===1){ const w=zug.druck!=null?Math.sin(Math.PI*zug.druck):Math.sin(Math.PI*zug.zieh); return [o[0]-(zug.druck!=null?30:20)*w,o[1]-6*w]; }
        return zug.druck!=null?zu(uhr,48*Math.sin(Math.PI*zug.druck)):zu(mitte,36*Math.sin(Math.PI*zug.zieh));
      };
      const wq=geste(0,wp), sq=geste(1,sp), jubel=(seite)=>!!ende&&ende.sieger===seite&&endeP<1&&running;
      sciFigur(b,sq[0],sq[1],3,farben[1],jubel(1));
      sciTisch(t,P,st);
      sciUhrbrett(t,P);
      // Blaettchen: je Seite, sobald die enthuellte Uhr auf null steht
      const blatt=[a,b].map((u,i)=>{ const key=t.i+":"+st.partieNr+":"+i; if(schachUhrWert(u,art)>0){ sciSt.blatt.delete(key); return null; } return fok?sciSeit(sciSt.blatt,key,0.6):1; });
      sciUhr(t,P,st.fertig||ende?-1:st.amZug,zug&&zug.druck!=null?{seite:zug.seite,p:zug.druck}:null,blatt);
      sciSteine(t,P,st,zug?{p:zug.zieh,x0:st.letzter.x0,y0:st.letzter.y0,x1:st.letzter.x1,y1:st.letzter.y1,opfer:zug.opfer}:null,
        ende&&ende.sieger>=0?{farbe:ende.sieger===0?"b":"w",p:endeP*4}:null);
      sciFigur(a,wq[0],wq[1],0,farben[0],jubel(0));
      schilder.push({x:sp[0],y:sp[1]+16,text:kernKuerzel(b),farbe:farben[1]},{x:wp[0],y:wp[1]+16,text:kernKuerzel(a),farbe:farben[0]});   // Schilder stehen still, nur die Figur beugt sich
      const note=zug&&zug.zieh>=1?sciNote(art,st,a,b):null;
      if(note){ const w=sciFeld(t,st.letzter.x1,st.letzter.y1), q=P(w[0],w[1],SCI.TISCH); sciText(note.text,q[0]+16,q[1]-30,note.gut?"#8cf28a":"#ff7a6b",22); }
      // Blaettchen-Ruf an der Uhr, solange es gerade faellt
      [a,b].forEach((u,i)=>{ if(fok&&blatt[i]!=null&&blatt[i]<4&&running&&!ende)sciText("Blättchen gefallen!",uhr[0]+20,uhr[1]+38+i*22,"#ff8a7c",20); });   // unter der Uhr, dort steht kein Schild
      // Tischschild an der vorderen Ecke: Brettnummer und Stand
      const e=P(t.x+SCI.S/2+SCI.RAND,t.y+SCI.S/2+SCI.RAND,0);
      const txt="Brett "+(t.i+1)+(st.fertig?" · "+sciPkt(duellBrettPunkte(art,a))+" : "+sciPkt(duellBrettPunkte(art,b)):st.begonnen?(st.match?" · "+sciPkt(st.punkte.pa)+" : "+sciPkt(st.punkte.pb):""):" · wartet");
      sciText(txt,e[0],e[1]+14,st.fertig?"#ffd66b":fok?"#f2efe6":"#aab3c4",fok?17:14);
      if(!fok){ schachMiniRects.push({i:t.i,rx:mitte[0],ry:mitte[1],halbW:120,halbH:70}); }
      else schachFokusRect={x0:mitte[0]-126,y0:mitte[1]-63,x1:mitte[0]+126,y1:mitte[1]+63};
    }
    feldIsoSchilder(schilder);
    // Ton wie bisher: je neuem Halbzug Figurenklack und Uhr; einmal Matt am Ende
    const [fa,fb]=paare[schachFokus];
    if(fa&&fb){
      const st=sciStand(art,fa,fb), zieher=st.halb%2===1?fa:fb;
      if(st.letzter&&zieher._tonHalb!==st.halb){ zieher._tonHalb=st.halb; sfx("speed-schach",st.letzter.schlag?"schlag":"zug"); sfx("speed-schach","uhr"); }
      sciBrettTafel(art,plan,fa,fb,st,farben);
    }
    if(!fiImHud())sciBrettListe(art,plan,paare,farben);
    // Partie-Ende: Karte vor dem Tisch (in der Pause vor der naechsten Partie); am Kampfende steht sie im Schlussbild
    if(fa&&fb&&!alleFertig){
      const st=sciStand(art,fa,fb), e=sciPartieEnde(art,fa,fb,st), tisch=plan.tische[schachFokus];
      if(e&&tisch){
        const p=sciSeit(sciSt.ende,schachFokus+":"+st.partieNr,SCI_ENDE_S), m=P(tisch.x,tisch.y,SCI.TISCH);
        sciKarte(sciKartenKante(m[0]),Math.min(H-42,m[1]+136),"BRETT "+(schachFokus+1)+(st.match?" · PARTIE "+e.nr+" VON "+bnBloecke(art):"")+" BEENDET",sciEndeText(e,fa,fb),
          "Stand am Brett "+sciPkt(e.stand[0])+" : "+sciPkt(e.stand[1]),e.sieger<0?"#dfe6ef":farben[e.sieger],p);
      }
    }
    // Die Regie faehrt sofort zum naechsten Brett; das Ergebnis des alten steht noch kurz ueber der Brett-Tafel
    paare.forEach(([a,b],i)=>{
      if(!a||!b||!(fertig(a)&&fertig(b))){ sciSt.brettEnde.delete(i); return; }
      const p=sciSeit(sciSt.brettEnde,i,SCI_ENDE_S);
      if(i===schachFokus||p>=1)return;
      const p0=duellBrettPunkte(art,a), g=p0>0.5?0:p0<0.5?1:-1, pa=schachMatchStandLaufend(art,a);
      sciKarte(12,H-190,"BRETT "+(i+1)+" ENTSCHIEDEN",g<0?"Remis":sciName(g?b:a,20)+" gewinnt",
        bnBloecke(art)>1?"Partien "+sciPkt(pa.pa)+" : "+sciPkt(pa.pb):sciPkt(p0)+" : "+sciPkt(duellBrettPunkte(art,b)),g<0?"#dfe6ef":farben[g],p);
    });
    if(alleFertig){
      let p0=0,p1=0; for(const [a,b] of paare)if(a&&b){ p0+=duellBrettPunkte(art,a); p1+=duellBrettPunkte(art,b); }
      const g=p0>p1?0:p1>p0?1:-1;
      if(g>=0&&!schachMattGehoert){ schachMattGehoert=true; sfx("speed-schach","matt"); }
      const letzt=fa&&fb?sciPartieEnde(art,fa,fb,sciStand(art,fa,fb)):null;
      const titel=g<0?"Unentschieden":kurz[g]+" gewinnt den Mannschaftskampf", tp=plan.tische[schachFokus]||plan.tische[0];
      const bw=Math.max(340,sciBreite(titel,24)+44), bh=letzt?80:60, bx=sciKartenKante(P(tp.x,tp.y,SCI.TISCH)[0]), by=H-bh-8;
      ctx.fillStyle="#0c101a"; ctx.fillRect(bx,by,bw,bh); sciTafel(bx,by,bw,bh,g<0?"#dfe6ef":farben[g]);
      sciText(titel,bx+bw/2,by+22,g<0?"#dfe6ef":farben[g],24,"center","'RaniraSeason',Georgia,serif");
      sciText(kurz[0]+" "+sciPkt(p0)+" : "+sciPkt(p1)+" "+kurz[1],bx+bw/2,by+45,"#f2efe6",16);
      if(letzt)sciText("Letzte Partie: "+sciEndeText(letzt,fa,fb),bx+bw/2,by+66,"#aab3c4",14);
    }
    ctx.restore();
  }
  function sondenSchachIso(){ return {
    schachBild:(m)=>{ const vorher=sciWunsch; sciWunsch=m==="iso"||m==="alt"?m:null; if(istBuehne(disc)&&!running)draw(); return vorher; },
    schachIsoStand:()=>{ if(!schachIsoAktiv()||!TEILNEHMER.length)return null;
      const a=TEILNEHMER.find(u=>u.side===0&&u.brett===schachFokus), b=TEILNEHMER.find(u=>u.side===1&&u.brett===schachFokus); if(!a||!b)return null;
      const s=sciStand(BB(),a,b); return {brett:schachFokus,halb:s.halb,partie:s.partieNr,v:s.v,fertig:s.fertig,done,uhr:[schachUhrWert(a,BB()),schachUhrWert(b,BB())]}; }
  }; }
  // </hash-aus>
