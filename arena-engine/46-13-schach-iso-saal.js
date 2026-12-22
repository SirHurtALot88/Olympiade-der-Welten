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
  const sciSt={bilder:Object.create(null),gestartet:false,bake:null,bakeS:"",kam:null,letzteT:null,fokus:0};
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
  // Weiss blickt nach hinten rechts (Nordost im Bild), Schwarz nach vorn links (Suedwest); ohne Diagonal-Streifen Ost bzw. West.
  function sciFigur(u,px,py,weiss,ring,alpha){
    const k=SCI.FIG*sciMass(u);
    ctx.fillStyle="rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(px,py,18*k,7*k,0,0,6.2832); ctx.fill();
    ctx.strokeStyle=ring; ctx.lineWidth=2.6; ctx.beginPath(); ctx.ellipse(px,py,20*k,8*k,0,0,6.2832); ctx.stroke();
    const alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt,blick8:u.vizBlick8};
    u.vx=weiss?2.9:-2.9; u.vy=0; u.lunge=0; u.tgt=null; u.vizBlick8=weiss?7:3;
    ctx.save(); ctx.globalAlpha=alpha==null?1:alpha; ctx.translate(px,py); ctx.scale(k,k);
    try{ zeichneSprite(ctx,u,0,-19,false); }
    finally{ ctx.restore(); u.vx=alt.vx; u.vy=alt.vy; u.lunge=alt.lunge; u.tgt=alt.tgt; if(alt.blick8===undefined)delete u.vizBlick8; else u.vizBlick8=alt.blick8; }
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
  function sciSteine(t,P,stand){
    const h=SCI.TISCH, liste=[];
    for(let fy=0;fy<8;fy++)for(let fx=0;fx<8;fx++){ const p=stand.B[fy][fx]; if(p)liste.push({p,fx,fy}); }
    liste.sort((x,y)=>(x.fx+x.fy)-(y.fx+y.fy));
    const g=SCI.T*SCI.S/8*1.12;
    for(const s of liste){
      const w=sciFeld(t,s.fx,s.fy), q=P(w[0],w[1],h), blatt=s.p[0]==="w"?"schach_weiss":"schach_schwarz";
      ctx.fillStyle="rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+2,g*0.28,g*0.14,0,0,6.2832); ctx.fill();
      if(sbDa(blatt))ctx.drawImage(sbBild[blatt],SCHACH_IDX[s.p[1]]*48,0,48,48,q[0]-g/2,q[1]-g*0.86,g,g);
      else { ctx.fillStyle=s.p[0]==="w"?"#fff6e6":"#26221f"; ctx.beginPath(); ctx.arc(q[0],q[1]-g*0.2,g*0.24,0,6.2832); ctx.fill(); }
    }
  }
  function sciUhr(t,P,a,b,zug){
    const h=SCI.TISCH, q=P(t.x+SCI.S/2+0.24,t.y+0.1,h), im=sciBild("uhr");
    if(im)ctx.drawImage(im,q[0]-26,q[1]-33,52,39);
    // Knopf oben auf der Seite, deren Uhr laeuft
    ctx.fillStyle=zug===0?"#ffd66b":"#6b7280"; ctx.fillRect(q[0]-17,q[1]-36,10,5);
    ctx.fillStyle=zug===1?"#ffd66b":"#6b7280"; ctx.fillRect(q[0]+7,q[1]-36,10,5);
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
      sciText(f+(st.match?" · "+sciPkt(pp)+(pp===1?" Partiepunkt":" Partiepunkte"):" · "+u.summe+" Punkte"),x+22,yy+11,"#8f99ab",12,"left");
      const dran=!st.fertig&&st.amZug===s, knapp=rest<30;
      ctx.fillStyle=knapp?"#3a1414":dran?"#f2e9d8":"#232839"; ctx.fillRect(x+w-92,yy-14,80,29);
      ctx.strokeStyle=knapp?"#ff6b5c":dran?"#ffd66b":"rgba(255,255,255,.18)"; ctx.lineWidth=1.5; ctx.strokeRect(x+w-92,yy-14,80,29);
      sciText(sciZeit(rest),x+w-52,yy+1,knapp?"#ff8a7c":dran?"#111":"#9aa3b3",22);
    });
    // Vorteil: Balken von der Mitte zur fuehrenden Seite
    const maxV=Math.max(60,...TEILNEHMER.map(u=>Math.abs(u.vorteil||0))), anteil=Math.max(-1,Math.min(1,st.v/maxV));
    const bx=x+10, bw=w-20, by=y+hh-22;
    ctx.fillStyle="#232839"; ctx.fillRect(bx,by,bw,14);
    ctx.fillStyle=st.v>=0?farben[0]:farben[1];
    if(anteil>0)ctx.fillRect(bx+bw/2-anteil*bw/2,by,anteil*bw/2,14); else ctx.fillRect(bx+bw/2,by,-anteil*bw/2,14);
    ctx.fillStyle="rgba(255,255,255,.5)"; ctx.fillRect(bx+bw/2-1,by-2,2,18);
    sciText(st.v===0?"ausgeglichen":sciName(st.v>0?a:b,16)+(Math.abs(anteil)>0.6?" steht klar besser":" steht besser"),bx+bw/2,by+7,"#f2efe6",12);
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
    const dt=sciSt.letzteT==null?1:buehneT-sciSt.letzteT, sanft=!running||dt<0||dt>1?1:1-Math.exp(-4*dt);
    const c=sciSt.kam||{x:zx,y:zy};
    sciSt.kam={x:c.x+(zx-c.x)*sanft,y:c.y+(zy-c.y)*sanft}; sciSt.letzteT=buehneT;
    const ex=W/2-sciSt.kam.x, ey=H*SCI.BLICK-sciSt.kam.y;
    const P=(x,y,z)=>[ex+sciBx(x,y), ey+sciBy(x,y,z)];
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#0e1017"; ctx.fillRect(0,0,W,H);
    ctx.drawImage(bake.c,Math.round(ex+bake.minX),Math.round(ey+bake.minY));

    // Wer kein Gegenueber hat (ungleiche Aufstellung), schaut am ersten Tisch zu: Heim hinten links, Gast hinten rechts
    const schilder=[];
    { const t0=plan.tische[0], n=[0,0];
      for(const u of TEILNEHMER){
        if(u.brett!=null&&paare[u.brett]&&gueltig(u.brett))continue;
        const i=n[u.side]++, weit=2.9+0.9*Math.floor(i/4), lang=-1.3+1.15*(i%4);
        const q=u.side===0?P(t0.x-weit,t0.y+lang,0):P(t0.x+lang,t0.y-weit,0);
        sciFigur(u,q[0],q[1],u.side===0,farben[u.side]);
        schilder.push({x:q[0],y:q[1]+16,text:kernKuerzel(u),farbe:farben[u.side]});
      }
    }
    schachMiniRects=[];
    for(const t of plan.tische.slice().sort((p,q)=>(p.x+p.y)-(q.x+q.y))){
      const [a,b]=paare[t.i]; if(!a||!b)continue;
      const mitte=P(t.x,t.y,SCI.TISCH);
      if(mitte[0]<-360||mitte[0]>W+360||mitte[1]<-260||mitte[1]>H+320)continue;
      const st=sciStand(art,a,b), fok=t.i===schachFokus;
      const wp=P(t.x+SCI.WX,t.y+SCI.WY,0), sp=P(t.x+SCI.BX,t.y+SCI.BY,0);
      sciFigur(b,sp[0],sp[1],false,farben[1]);
      sciTisch(t,P,st);
      sciUhr(t,P,a,b,st.fertig?-1:st.amZug);
      sciSteine(t,P,st);
      sciFigur(a,wp[0],wp[1],true,farben[0]);
      schilder.push({x:sp[0],y:sp[1]+16,text:kernKuerzel(b),farbe:farben[1]},{x:wp[0],y:wp[1]+16,text:kernKuerzel(a),farbe:farben[0]});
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
    if(alleFertig){
      let p0=0,p1=0; for(const [a,b] of paare)if(a&&b){ p0+=duellBrettPunkte(art,a); p1+=duellBrettPunkte(art,b); }
      const g=p0>p1?0:p1>p0?1:-1;
      if(g>=0&&!schachMattGehoert){ schachMattGehoert=true; sfx("speed-schach","matt"); }
      const bw=420, bx=W/2-bw/2+60, by=H-72;
      sciTafel(bx,by,bw,60,g<0?"#dfe6ef":farben[g]);
      sciText(g<0?"Unentschieden":kurz[g]+" gewinnt den Mannschaftskampf",bx+bw/2,by+22,g<0?"#dfe6ef":farben[g],24,"center","'RaniraSeason',Georgia,serif");
      sciText(kurz[0]+" "+sciPkt(p0)+" : "+sciPkt(p1)+" "+kurz[1],bx+bw/2,by+45,"#f2efe6",16);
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
