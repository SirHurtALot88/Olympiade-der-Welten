  // <hash-aus> FOOTBALL ISO (22.12.): Football auf der Feld-Iso-Buehne (61-30) nach Mockup football-varianten-15-12 (Format A); reine Anzeige, kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== FOOTBALL IN DER RAUTE: STADION, FELD, TORPFOSTEN, BALL, SCHIEDSRICHTER ==================================================
  // Gezeigt wird nur, was der Motor rechnet: Aufstellung und Wege (FSTEAM), Ball (fsBall, fsLive.snap/kickoff), Anspiellinie und erstes Down
  // (fsLive.football), Schiedsrichter (fsSchiri). Der Goal-Line-Stand (32-03) zeichnet weiter selbst. Schalter und Rueckweg: s. 61-30.
  const FB_ISO_BILDER={rasen:null,stein:null,zuschauer:null};
  function fbIsoBilder(){
    if(!FB_ISO_BILDER.rasen){
      FB_ISO_BILDER.rasen=feldIsoBild("/sprites/arena/boden_wiese.png");
      FB_ISO_BILDER.stein=feldIsoBild("/sprites/arena/boden_stein.png");
      FB_ISO_BILDER.zuschauer=feldIsoBild("/sprites/welten/zf-requisiten/wuestenpfad/zuschauer.png");
    }
    return FB_ISO_BILDER;
  }
  // Zuschauer in den Teamfarben: das vorhandene Publikumsbild wird je Verein eingefaerbt (einmal je Farbe gerechnet).
  const fbIsoFarbig=new Map();
  function fbIsoPublikum(farbe){
    const zu=fbIsoBilder().zuschauer; if(!feldIsoDa(zu))return null;
    let c=fbIsoFarbig.get(farbe);
    if(!c){
      c=document.createElement("canvas"); c.width=zu.naturalWidth; c.height=zu.naturalHeight;
      const g=c.getContext("2d"); g.drawImage(zu,0,0);
      g.globalCompositeOperation="color"; g.fillStyle=farbe; g.fillRect(0,0,c.width,c.height);
      g.globalCompositeOperation="destination-in"; g.drawImage(zu,0,0);
      fbIsoFarbig.set(farbe,c);
    }
    return c;
  }
  const fbIsoYardPx=()=>{ const F=FIELD(); return (F.spielfeldR-F.spielfeldL)/100; };
  // Punkt in der Hoehe h (Yards) ueber dem Boden
  function fbIsoHoch(kr,x,y,h){ const p=kernPunkt(kr,x,y); p[1]-=(h||0)*kr.T; return p; }
  function fbIsoFlaeche(kr,punkte,farbe){
    ctx.beginPath(); punkte.forEach((q,i)=>{ const p=fbIsoHoch(kr,q[0],q[1],q[2]); i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); });
    ctx.closePath(); ctx.fillStyle=farbe; ctx.fill();
  }

  // ---- Hinter dem Feld: Tribuene an der fernen Seitenlinie (Publikum), Wand hinter der Heim-Endzone --------------------------
  function fbIsoHintergrund(kr){
    const F=FIELD(), x0=F.l-70, x1=F.r+70, vorn=F.o-34, reihe=18, stufe=1.0, fans=[fbIsoPublikum(css("--home")),fbIsoPublikum(css("--away"))];
    // Wand hinter der Heim-Endzone
    fbIsoFlaeche(kr,[[x0,vorn,0],[x0,F.u+30,0],[x0,F.u+30,3.6],[x0,vorn,3.6]],"#2b2622");
    fbIsoFlaeche(kr,[[x0,vorn,3.6],[x0,F.u+30,3.6],[x0,F.u+30,4.0],[x0,vorn,4.0]],"#4a3c30");
    for(let y=F.o+20;y<F.u;y+=110)fbIsoFlaeche(kr,[[x0,y,3.4],[x0,y+40,3.4],[x0,y+40,1.2],[x0,y+20,0.7],[x0,y,1.2]],css("--home"));
    // Tribuene: von hinten nach vorn, jede Reihe mit ihrem Publikum davor
    for(let k=4;k>=0;k--){
      const ya=vorn-k*reihe, yb=ya-reihe, h0=k*stufe, h1=(k+1)*stufe;
      fbIsoFlaeche(kr,[[x0,yb,h1],[x1,yb,h1],[x1,ya,h1],[x0,ya,h1]],k%2?"#4d5362":"#474d5b");
      fbIsoFlaeche(kr,[[x0,ya,h1],[x1,ya,h1],[x1,ya,h0],[x0,ya,h0]],"#2a2f3a");
      if(!fans[0]||!fans[1])continue;
      const bw=fans[0].width*0.62*kr.fig, bh=fans[0].height*0.62*kr.fig;
      for(let i=0,x=x0+10+(k%2)*11;x<x1-10;i++,x+=22){
        const z=kernHash(i,k,31); if(z<0.14)continue;
        const p=fbIsoHoch(kr,x+z*6,ya-reihe*0.45,h1); if(p[0]<-40||p[0]>W+40||p[1]<-10||p[1]>H+60)continue;
        const sitz=Math.sin(fsT*(3+z*3)+x)>0.93?3:0;   // Schmuck: hin und wieder springt jemand auf
        ctx.drawImage(fans[x<(x0+x1)/2?0:1],p[0]-bw/2,p[1]-bh+4-sitz,bw,bh);
      }
      // hintere Reihen dunkler
      fbIsoFlaeche(kr,[[x0,yb,h1],[x1,yb,h1],[x1,ya,h1],[x0,ya,h1]],"rgba(6,8,14,"+(0.08*k).toFixed(2)+")");
    }
    // Bande vor der ersten Reihe in den Teamfarben
    fbIsoFlaeche(kr,[[x0,vorn+6,0],[x1,vorn+6,0],[x1,vorn+6,0.9],[x0,vorn+6,0.9]],"#1c2230");
    for(let i=0,x=x0+20;x<x1-90;i++,x+=110){
      ctx.globalAlpha=0.62; fbIsoFlaeche(kr,[[x,vorn+6,0.18],[x+80,vorn+6,0.18],[x+80,vorn+6,0.72],[x,vorn+6,0.72]],css(i%2?"--away":"--home")); ctx.globalAlpha=1;
    }
  }

  // ---- Boden, in Leinwandpunkten gemalt (die Boden-Matrix legt ihn in die Raute) -------------------------------------------
  let fbIsoLinien=new WeakMap();   // Spielzug -> {los,fd}: die Linien bleiben liegen, bis die naechste Aufstellung steht
  // Variante "Strand" (Beach-Football): dieselbe Buehne auf Sand statt Rasen.
  let fbIsoSandKachel=null;
  function fbIsoSand(){
    if(!fbIsoSandKachel){
      const c=document.createElement("canvas"); c.width=c.height=96; const g=c.getContext("2d");
      g.fillStyle="#b89a62"; g.fillRect(0,0,96,96);
      for(let i=0;i<420;i++){ g.fillStyle=i%2?"rgba(255,238,196,.45)":"rgba(122,92,48,.35)"; g.fillRect(Math.floor(kernHash(i,1,57)*95),Math.floor(kernHash(i,2,57)*95),2,1); }
      fbIsoSandKachel=c;
    }
    return fbIsoSandKachel;
  }
  function fbIsoBoden(oc){
    const F=FIELD(), B=fbIsoBilder(), yd=fbIsoYardPx(), h=F.u-F.o;
    oc.save();
    oc.imageSmoothingEnabled=false;
    const sand=!!(kulisseAktiv&&kulisseAktiv.id==="strand"), grund=sand?fbIsoSand():(feldIsoDa(B.rasen)?B.rasen:null);
    // Auslauf rund um das Feld
    oc.fillStyle=sand?"#8f7445":"#2c4320"; oc.fillRect(F.l-70,F.o-34,F.r-F.l+140,h+100);
    if(grund){ oc.fillStyle=oc.createPattern(grund,"repeat"); oc.fillRect(F.l-70,F.o-34,F.r-F.l+140,h+100); }
    oc.fillStyle=sand?"rgba(40,24,6,.34)":"rgba(10,14,4,.42)"; oc.fillRect(F.l-70,F.o-34,F.r-F.l+140,h+100);
    // Spielflaeche mit Maehstreifen alle 5 Yards
    if(grund){ oc.fillStyle=oc.createPattern(grund,"repeat"); oc.fillRect(F.l,F.o,F.r-F.l,h); }
    else { oc.fillStyle="#3e6a2c"; oc.fillRect(F.l,F.o,F.r-F.l,h); }
    for(let i=0;i<20;i++){ oc.fillStyle=i%2?(sand?"rgba(255,240,205,.08)":"rgba(235,255,200,.07)"):(sand?"rgba(70,42,4,.13)":"rgba(0,20,0,.13)"); oc.fillRect(F.spielfeldL+i*5*yd,F.o,5*yd,h); }
    // Endzonen in Teamfarbe mit Vereinsnamen (links Heim, rechts Gast)
    for(const [x0,x1,seite] of [[F.l,F.spielfeldL,0],[F.spielfeldR,F.r,1]]){
      oc.globalAlpha=0.55; oc.fillStyle=css(seite?"--away":"--home"); oc.fillRect(x0,F.o,x1-x0,h); oc.globalAlpha=1;
      const name=String(VEREIN[seite].name||"").toUpperCase();
      oc.save(); oc.translate((x0+x1)/2,(F.o+F.u)/2); oc.rotate(seite?Math.PI/2:-Math.PI/2);
      let gr=44; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif";
      const breit=oc.measureText(name).width; if(breit>h-30){ gr=gr*(h-30)/breit; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif"; }
      oc.fillStyle="rgba(255,255,255,.72)"; oc.textAlign="center"; oc.textBaseline="middle"; oc.fillText(name,0,0); oc.restore();
    }
    // Yard-Linien alle 5 Yards, Hashmarks jedes Yard
    oc.strokeStyle="rgba(250,250,245,.78)"; oc.lineWidth=1.3; oc.beginPath();
    for(let i=1;i<20;i++){ const x=F.spielfeldL+i*5*yd; oc.moveTo(x,F.o); oc.lineTo(x,F.u); }
    for(let i=1;i<100;i++){
      if(i%5===0)continue; const x=F.spielfeldL+i*yd;
      for(const y of [F.o+6,H/2-42,H/2+42,F.u-6]){ oc.moveTo(x,y-5); oc.lineTo(x,y+5); }
    }
    oc.stroke();
    // Zahlen alle 10 Yards, an beiden Seitenlinien
    oc.fillStyle="rgba(255,255,255,.72)"; oc.font="700 30px 'Barlow Condensed',sans-serif"; oc.textAlign="center"; oc.textBaseline="middle";
    for(let i=1;i<10;i++){
      const x=F.spielfeldL+i*10*yd, wert=String(i<=5?i*10:100-i*10);
      oc.fillText(wert,x,F.o+42); oc.fillText(wert,x,F.u-42);
    }
    // Aussenlinien und Torlinien
    oc.strokeStyle="rgba(250,250,245,.95)"; oc.lineWidth=3; oc.strokeRect(F.l,F.o,F.r-F.l,h);
    oc.lineWidth=3.4; oc.beginPath(); oc.moveTo(F.spielfeldL,F.o); oc.lineTo(F.spielfeldL,F.u); oc.moveTo(F.spielfeldR,F.o); oc.lineTo(F.spielfeldR,F.u); oc.stroke();
    // Anspiellinie (blau) und erstes Down (gelb) wie im Fernsehen
    const Z=fbRgSzene(), s=Z?Z.s:fsLive&&fsLive.phase==="snap"?fsLive.snap:null, fb=Z?Z.fb:fsLive&&fsLive.football;
    if(s){
      let l=fbIsoLinien.get(s);
      if(!l&&fb){ l={los:s.losX,fd:fb.toGo<fb.spot?fkLosX(fb.side,fb.spot-fb.toGo):null}; fbIsoLinien.set(s,l); }
      if(l){
        const strich=(x,farbe)=>{ oc.strokeStyle=farbe; oc.lineWidth=3.6; oc.beginPath(); oc.moveTo(x,F.o); oc.lineTo(x,F.u); oc.stroke(); };
        strich(l.los,"#3a8cff"); if(l.fd!=null)strich(l.fd,"#ffd23a");
      }
    }
    oc.restore();
  }

  // ---- Torpfosten hinter den Endzonen, Schiedsrichter --------------------------------------------------------------------
  function fbIsoPfosten(kr,x){
    const yd=fbIsoYardPx(), halb=3.1/kr.my;
    const fuss=fbIsoHoch(kr,x,H/2,0), mitte=fbIsoHoch(kr,x,H/2,3.0), a=fbIsoHoch(kr,x,H/2-halb,3.0), b=fbIsoHoch(kr,x,H/2+halb,3.0),
      a1=fbIsoHoch(kr,x,H/2-halb,8.0), b1=fbIsoHoch(kr,x,H/2+halb,8.0);
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    for(const [farbe,breite] of [["rgba(30,20,4,.75)",kr.T*0.22+2],["#f0c35a",kr.T*0.14+1]]){
      ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath();
      ctx.moveTo(fuss[0],fuss[1]); ctx.lineTo(mitte[0],mitte[1]); ctx.moveTo(a1[0],a1[1]); ctx.lineTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(b1[0],b1[1]); ctx.stroke();
    }
    ctx.restore();
  }
  function fbIsoDinge(kr){
    const F=FIELD(), liste=[];
    for(const x of [F.l,F.r])liste.push({t:kernPunkt(kr,x,H/2)[1],zeichne:()=>fbIsoPfosten(kr,x)});
    const ref=fbDsBild()?fbDsRefOrt():null, alt=ref&&fsSchiri?{x:fsSchiri.x,y:fsSchiri.y}:null;
    if(alt){ fsSchiri.x=ref.x; fsSchiri.y=ref.y; }
    const schiri=feldIsoSchiriDing(kr); if(schiri)liste.push(schiri);
    if(alt){ fsSchiri.x=alt.x; fsSchiri.y=alt.y; }
    return liste;
  }

  // ---- Streit nach dem Pfiff im Bild (33-04, nur Anzeige): Posen, Kamera, Duell-Tafel. Nur waehrend die Uhr dafuer steht. --------
  const fbDsBild=()=>fbDsHaelt()&&!done&&fbDs.halt.t>=fbDs.W.vorlaufS?fbDs.d:null;
  let FB_DS_KARTEN=null;
  // Die Pose einer Figur im Streit, sonst null (dann zeigt sie ihr Football).
  function fbDsPose(u){
    const d=fbDsBild(); if(!d)return null;
    const fok=fbDsFokus(); if(!fok||!fok.teil.includes(u))return null;   // immer nur eine Szene: die anderen schauen zu
    const n=d.nachbild;
    if(n&&d.t<n.bis&&(u===n.a||u===n.b)){
      const gegner=u===n.a?n.b:n.a, t=d.t-(n.bis-1.6);
      if(u===n.sieger)return {pose:t<0.55?"angriff":"steh", prog:Math.min(0.999,t/0.55), seit:t, zu:gegner, vor:t<0.55?0.3*Math.sin(Math.PI*Math.max(0,t)/0.55):0};
      return t<0.3?{pose:"treffer", prog:t/0.8, seit:t, zu:gegner, vor:0}:{pose:"tod", seit:t-0.3, zu:gegner, vor:-0.25};
    }
    const P=dsPose(d,u);
    return P&&(P.zu||P.geste)&&P.pose!=="walk"?P:null;
  }
  const fbDsDuellPaar=()=>{ const d=fbDsBild(); if(!d)return null; const s=dsGross(d); if(s)return [s.a,s.b]; const n=d.nachbild; return n&&d.t<n.bis?[n.a,n.b]:null; };
  // WOHIN DIE KAMERA SCHAUT: Duell, sonst Streit im eigenen Team, sonst die laufende Szene, sonst wer gerade losgeht. `teil` steht frei, alle anderen werden blass.
  function fbDsFokus(){
    const d=fbDsBild(); if(!d)return null;
    const paar=fbDsDuellPaar(); if(paar)return {duell:true, teil:paar};
    const z=dsZoff(d); if(z)return {streit:true, teil:[z.a,z.b]};
    const x=d.szenen.find(y=>y.art!=="hilfe");
    if(x)return {teil:x.schuetzt?[x.a,x.b,x.schuetzt]:[x.a,x.b]};
    const h=d.helfer[0]; if(h)return {teil:[h.u,h.gegen]};
    const w=[...d.wuensche].find(([,v])=>v.art==="hin");
    if(w)return {teil:[w[0],w[1].gegner], weg:true};
    const g=dsGesteJetzt(d); return g?{streit:true, teil:[g.u]}:null;
  }
  const fbDsBlass=(u)=>{ const f=fbDsFokus(); return !!f&&!f.teil.includes(u)&&0.55; };   // Schaulustige treten auch im Licht zurueck
  const fbDsBleibtStehen=(u)=>{ const f=fbDsFokus(); return !!f&&f.teil.includes(u); };
  const fbDsZoom=()=>{ const f=fbDsFokus(); return !f?1:f.weg?2.2:f.teil.length>1?3.6:3; };
  const fbDsPlatz=()=>fbDsFokus()?1.6:1;
  const fbDsPaarAbstand=()=>{ const f=fbDsFokus(); return !f?46:f.duell||f.streit?62:54; };
  const fbDsTempo=()=>fbDsFokus()?5:0;
  // SCHAULUSTIGE UND SCHIRI (nur Anzeige): wer nicht beteiligt ist, tritt zurueck in einen Halbkreis hinter und neben den Streitenden.
  const FB_DS_RING=new WeakMap(), FB_DS_REF={};
  const fbDsMitte=()=>{ const f=fbDsFokus(); if(!f)return null; const M=fbDsMass(); let x=0,y=0; for(const u of f.teil){ x+=u.x*M.mx; y+=u.y*M.my; } return {x:x/f.teil.length, y:y/f.teil.length, teil:f.teil}; };
  function fbDsGleit(ziel,key){   // weicher Uebergang auf den Zielort (Meter)
    const t=fsT+fbDsHaltSekunden(), a=FB_DS_RING.get(key);
    if(!a||t<a.t||t-a.t>1){ FB_DS_RING.set(key,{x:ziel.x,y:ziel.y,t}); return ziel; }
    const k=1-Math.exp(-7*(t-a.t)); a.x+=(ziel.x-a.x)*k; a.y+=(ziel.y-a.y)*k; a.t=t; return a;
  }
  function fbDsRingOrt(u){
    const M=fbDsMass(), c=fbDsBild()?fbDsMitte():null; let dx=0, dy=0;
    if(c&&!c.teil.includes(u)){
      // Winkel im Bild, ab "vorn" (beim Betrachter): Plaetze gleichmaessig von 70 bis 290 Grad, vorn bleibt frei.
      const winkel=(o)=>{ const ex=o.x*M.mx-c.x, ey=o.y*M.my-c.y; return (Math.atan2(-(ex-ey),ex+ey)+Math.PI*2)%(Math.PI*2); };
      const nah=fbDs.liste.filter(o=>!c.teil.includes(o)&&Math.hypot(o.x*M.mx-c.x,o.y*M.my-c.y)<11).sort((a,b)=>winkel(a)-winkel(b));
      const i=nah.indexOf(u);
      if(i>=0){
        const w=(70+220*(i+0.5)/nah.length)*Math.PI/180, R=5+(i%2)*1.4, h=-Math.sin(w), v=Math.cos(w);
        dx=c.x+R*(h+v)/Math.SQRT2-u.x*M.mx; dy=c.y+R*(v-h)/Math.SQRT2-u.y*M.my;
      }
    }
    const o=fbDsGleit({x:dx,y:dy},u);
    return Math.hypot(o.x,o.y)<0.05?null:{x:u.x+o.x/M.mx, y:u.y+o.y/M.my};
  }
  function fbDsRefOrt(){   // der Schiri steht hinter den beiden, gut zu sehen
    const c=fbDsMitte(); if(!c)return null; const M=fbDsMass(), o=fbDsGleit({x:c.x-2.3,y:c.y-2.3},FB_DS_REF);
    return {x:o.x/M.mx, y:o.y/M.my};
  }
  // Die Figur selbst: Schlag- oder Treffer-Bilder. Wer mit Bogen oder Zauber kaempft, rempelt (seine Angriffs-Bilder schiessen).
  function fbDsFigur(kr,u,px,py,zeichnen){
    const P=fbDsPose(u);
    if(!P){ zeichnen(); return; }
    const alt={art:u.vizArt, prog:u.vizArtProg, down:u.down, vs:u.vizSturz};
    let art=P.pose==="angriff"||P.pose==="treffer"?P.pose:null, prog=P.prog!=null?P.prog:Math.min(0.999,(P.seit||0)/0.6), hub=0, vor=P.vor||0;
    // Geschubst wird mit dem Koerper: die Angriffs-Bilder zeigen Schwert oder Bogen, das passt nicht auf den Rasen.
    if(art==="angriff"){ art=null; const k=Math.sin(Math.PI*Math.min(1,prog)); hub=6*kr.fig*k; vor+=0.35*k; }
    ctx.save();
    if(P.zu&&(vor||P.zittern)){
      const q=feldIsoBildPunkte.find(o=>o.u===u), z=feldIsoBildPunkte.find(o=>o.u===P.zu);
      if(q&&z){ const l=Math.hypot(z.px-q.px,z.py-q.py)||1, weit=vor*kr.T*kr.mx; ctx.translate((z.px-q.px)/l*weit+Math.sin(fbDs.d.t*46)*(P.zittern||0),(z.py-q.py)/l*weit); }
    }
    if(hub)ctx.translate(0,-hub);
    u.down=false; u.vizSturz=false;   // Liegen zeigt die Buehne selbst (pose.sturz)
    if(art){ u.vizArt=art; u.vizArtProg=Math.max(0,Math.min(0.999,prog)); }
    try{ zeichnen(); }
    finally{ ctx.restore(); for(const [k,v] of [["vizArt",alt.art],["vizArtProg",alt.prog],["down",alt.down],["vizSturz",alt.vs]]){ if(v===undefined)delete u[k]; else u[k]=v; } }
  }
  function fbDsMarken(kr,punkte){
    const voll=fbDsBild(); if(!voll)return;
    const fok=fbDsFokus();
    // Zeichen nur fuer die eine Szene im Fokus.
    const d=Object.assign({},voll,{szenen:fok?voll.szenen.filter(x=>fok.teil.includes(x.a)&&fok.teil.includes(x.b)):[], gesten:(voll.gesten||[]).filter(x=>fok&&fok.teil.includes(x.u))});
    if(!FB_DS_KARTEN)FB_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    const schirm=(u)=>{ const p=punkte.find(q=>q.u===u), b=p?[p.px,p.py]:kernPunkt(kr,u.x,u.y); return {x:b[0], y:b[1], h:kr.fig*74}; };
    { const r=fbDsRefOrt(); if(r){ const p=kernPunkt(kr,r.x,r.y); fbIsoBallMalen(kr,p[0]-13*kr.fig,p[1]-32*kr.fig,0.75*kr.fig,-0.4); } }
    dsZeichne(ctx,d,{w:W,h:H*1.45,schirm,farbe:(u)=>css(u.side===0?"--home":"--away"),oben:H*0.04/1.45,spruchOben:H*0.1,tafel:true,karten:{gelb:ok(FB_DS_KARTEN.gelb),rot:ok(FB_DS_KARTEN.rot)}});
    // Der Schiri hat den Ball im Arm, beim Gelb dazu eine kleine Karte in der Hand.
    const n=d.nachbild, ref=fbDsRefOrt();
    if(ref){
      const p=kernPunkt(kr,ref.x,ref.y);
      if(n&&d.t<n.bis&&n.gelb&&ok(FB_DS_KARTEN.gelb)){
        const im=FB_DS_KARTEN.gelb, hoch=11*kr.fig, breit=hoch*im.width/im.height, glatt=ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled=false; ctx.drawImage(im,p[0]+13*kr.fig-breit/2,p[1]-28*kr.fig,breit,hoch); ctx.imageSmoothingEnabled=glatt;
      }
    }
    // Ein Wort je Szene, mehr nicht: die Figuren zeigen den Rest.
    for(const s of d.szenen){
      if(s.art!=="abschirmen"||!s.schuetzt)continue;
      const a=schirm(s.a), b=schirm(s.b), h=schirm(s.schuetzt);
      dsSchildchen(ctx,s.a.n+" stellt sich vor "+s.schuetzt.n,(a.x+b.x)/2,Math.max(a.y,b.y,h.y)+48,"#ffd34d",19);
    }
  }

  // ---- Was die Rechnung gerade tut: Ball, Sturz beim Tackle, Zugriff, Ausruf ------------------------------------------------
  // Kontakt gibt es nur, wenn die beiden Figuren auch in der RECHNUNG beieinander stehen (Chris 13.12.): FB_ISO_NAH in Leinwandpunkten (rund 3 Yards).
  const FB_ISO_NAH=30;
  const fbIsoNah=(a,b)=>!!(a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<FB_ISO_NAH);
  const fbIsoMann=(id)=>id==null?null:FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===id)||null;
  function fbIsoLage(){
    const s=fsLive&&fsLive.phase==="snap"?fsLive.snap:null, e=s&&s.stufe!=="formation"?s.ergebnis:null;
    if(!e||s.spielTyp==="fg"||s.spielTyp==="punt")return {s,e,phase:0,traeger:null,greifer:null,kontakt:false};
    const phase=s.stufe==="nach"?1:Math.min(1,s.t/(FK_ZUG_DAUER[s.spielTyp]||1));
    const traeger=e.typ==="komplett"||e.fangFumble?(e.typ==="komplett"?e.receiver:e.spieler):e.spieler;
    const greifer=e.verteidiger||null;
    // Tackle/Sack: erst nach dem Zug und nur bei echter Naehe
    // Steht die Uhr fuer einen Streit (33-04), sieht man erst den Tackle fallen, dann die Szene.
    const vorStreit=fbDsHaelt()&&fbDs.halt.t<fbDs.W.vorlaufS;
    const kontakt=(s.stufe==="nach"||vorStreit)&&(e.typ==="lauf"||e.typ==="komplett"||e.typ==="sack")&&fbIsoNah(traeger,greifer);
    return {s,e,phase,traeger,greifer,kontakt};
  }
  function fbIsoPose(u){
    const vm=fbVmPose(u); if(vm!==undefined&&(!fbRgSzene()||fbVmRaus(u)))return vm;   // 33-06
    if(fbRgSzene())return fbRgPose(u);
    const P=fbDsPose(u);
    if(P)return P.pose==="tod"?{sturz:true,kipp:Math.min(1,(P.seit||0)/0.35)}:{angriff:P.weg&&P.zu?{x:2*u.x-P.zu.x, y:2*u.y-P.zu.y}:P.zu};
    if(fbDsBild())return null;
    const l=fbIsoLage();
    if(!l.kontakt)return null;
    if(u===l.traeger)return {sturz:true,kipp:Math.min(1,l.s.t/0.18)};
    if(u===l.greifer)return {angriff:l.traeger};
    return null;
  }
  // Vor dem Snap steht jede Reihe sichtbar auf ihrer Seite: wer naeher als 2 Yards an der Anspiellinie steht, wird so weit abgesetzt.
  function fbIsoStellung(u){
    if(fbRgSzene())return fbRgStellung(u);
    if(fbVmSzene())return fbVmStellung(u);   // 33-06
    if(fbVmRaus(u))return null;
    if(fbDsLaeuft()){ const r=fbDsRingOrt(u); if(r)return r; }
    const s=fsLive&&fsLive.phase==="snap"?fsLive.snap:null;
    if(!s||s.stufe!=="formation")return null;
    const d=u.x-s.losX, min=2*fbIsoYardPx();
    if(Math.abs(d)>=min)return null;
    const seite=d!==0?Math.sign(d):(u.side===0?-1:1);
    return {x:s.losX+seite*min,y:u.y};
  }
  // Ball: Bodenpunkt, Hoehe und Traeger aus demselben Zug, den die alte Ansicht zeichnet
  function fbIsoBallLage(){
    if(fbRgSzene())return fbRgBall();
    if(!fsBall.sichtbar||fbVmSzene())return null;
    // Steht die Uhr fuer einen Streit, hat der Schiri den Ball (gezeichnet in seiner Hand, s. fbDsMarken): keiner rauft mit Ball.
    if(fbDsBild())return null;
    const l=fbIsoLage(), s=l.s, k=fsLive&&fsLive.phase==="kickoff"?fsLive.kickoff:null;
    let traeger=fbIsoMann(fsBall.traegerId);
    // Fang: der Ball geht nur in die Hand, wenn die Figur dort ist; Abfangen: in die Hand des Abfaengers
    if(l.e&&s.stufe==="zug"&&l.e.typ==="komplett"&&traeger&&Math.hypot(traeger.x-fsBall.x,traeger.y-H/2)>FB_ISO_NAH*1.4)traeger=null;
    if(l.e&&l.e.typ==="interception"&&l.phase>=0.9&&l.greifer&&Math.hypot(l.greifer.x-fsBall.x,l.greifer.y-H/2)<FB_ISO_NAH)traeger=l.greifer;
    if(traeger)return {x:traeger.x,y:traeger.y,h:1.3,traeger:traeger.id};
    if(k&&k.stufe==="flug")return {x:fsBall.x,y:H/2,h:Math.max(0,(H/2-fsBall.y)/10),traeger:null};
    if(s&&s.stufe!=="formation"){
      // Flug: die Rechnung legt die Hoehe als Versatz nach oben in fsBall.y ab; hier wird beides wieder getrennt.
      const start=s.vizSnapY+(s.spielTyp==="screen"?-26:0);
      const phase=s.stufe==="zug"?Math.min(1,s.t/(FK_ZUG_DAUER[s.spielTyp]||1)):1;
      const kick=s.spielTyp==="fg"||s.spielTyp==="punt";
      let x=fsBall.x, h=Math.max(0,(start-fsBall.y)/(kick?10:14));
      // Ein gelungenes Field Goal fliegt sichtbar durch die Stangen (die Rechnung endet an der Torlinie, die Stangen stehen 10 Yards dahinter).
      const fg=s.spielTyp==="fg"&&s.ergebnis&&s.ergebnis.erfolg;
      if(fg){ const F=FIELD(), tor=s.zumFeld>0?F.r:F.l; x=s.vizSnapX+(tor-s.vizSnapX)*phase; h=Math.max(h,5*phase); }
      return {x,y:kick?start:start+(H/2-start)*phase,h,traeger:null};
    }
    return {x:fsBall.x,y:fsBall.y,h:0,traeger:null};
  }
  let fbIsoSchweif=[];   // letzte Flugpunkte (nur Anzeige)
  function fbIsoBallMalen(kr,px,py,g,winkel){
    ctx.save(); ctx.translate(px,py);
    ctx.fillStyle="rgba(255,244,200,.34)"; ctx.beginPath(); ctx.ellipse(0,0,13*g,12*g,0,0,6.3); ctx.fill();
    ctx.rotate(winkel);
    if(fkDa("ball_football"))ctx.drawImage(fkBild.ball_football,-8*g,-9*g,16*g,18*g);
    else { ctx.fillStyle="#7a4a26"; ctx.beginPath(); ctx.ellipse(0,0,9*g,6*g,-0.5,0,6.3); ctx.fill(); }
    ctx.restore();
  }
  function fbIsoBall(kr){
    const b=fbIsoBallLage(); if(!b){ fbIsoSchweif=[]; return null; }
    return {x:b.x,y:b.y,h:b.h,traeger:b.traeger,zeichne:(kr2,px,py,getragen)=>{
      const g=(getragen?1.05:1.35)*kr2.fig, hoch=getragen?30*kr2.fig:7+b.h*kr2.T;
      if(!getragen&&b.h>0.5){
        const letzt=fbIsoSchweif[fbIsoSchweif.length-1];
        if(letzt&&(fsT<letzt.t||fsT-letzt.t>0.4))fbIsoSchweif=[];
        if(!letzt||fsT-letzt.t>=0.05)fbIsoSchweif.push({t:fsT,x:b.x,y:b.y,h:b.h});
        while(fbIsoSchweif.length>9)fbIsoSchweif.shift();
        fbIsoSchweif.forEach((q,i)=>{ const p=fbIsoHoch(kr2,q.x,q.y,q.h); ctx.fillStyle="rgba(255,250,225,"+(0.06*(i+1)).toFixed(2)+")";
          ctx.beginPath(); ctx.arc(p[0],p[1]-7,2.4*g,0,6.3); ctx.fill(); });
      } else fbIsoSchweif=[];
      if(!getragen)feldIsoSchatten(px,py,7*g);
      fbIsoBallMalen(kr2,px,py-hoch,g,b.h>0.4&&!getragen?fsT*9:0.6);
    }};
  }
  // Schild an einer Linie: am nahen Ende, sonst so weit oben, dass es keine Figur verdeckt
  function fbIsoSchildAn(kr,x,text,farbe,belegt,punkte){
    const F=FIELD(), breit=(ctx.font="800 13px 'Barlow Condensed',sans-serif",ctx.measureText(text).width+14);
    for(let y=F.u-14;y>F.o+10;y-=12){
      const p=kernPunkt(kr,x,y);
      if(p[0]<breit/2+4||p[0]>W-breit/2-4||p[1]<14||p[1]>H-14)continue;
      if(belegt.some(q=>Math.abs(q.x-p[0])<(q.w+breit)/2+4&&Math.abs(q.y-p[1])<20))continue;
      if(punkte.some(q=>Math.abs(q.px-p[0])<breit/2+20&&p[1]>q.py-84*kr.fig&&p[1]<q.py+34))continue;
      belegt.push({x:p[0],y:p[1],w:breit});
      ctx.fillStyle=farbe; ctx.fillRect(p[0]-breit/2,p[1]-9,breit,18);
      ctx.strokeStyle="rgba(8,11,17,.9)"; ctx.lineWidth=1.6; ctx.strokeRect(p[0]-breit/2,p[1]-9,breit,18);
      ctx.fillStyle="#0b0f17"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,p[0],p[1]+0.5);
      return;
    }
  }
  function fbIsoWort(x,y,text,farbe){
    ctx.font="800 17px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    ctx.strokeStyle="rgba(8,11,17,.9)"; ctx.lineWidth=3.6; ctx.strokeText(text,x,y); ctx.fillStyle=farbe; ctx.fillText(text,x,y);
  }
  function fbIsoMarken(kr,punkte){
    ctx.save();
    if(fbVmSzene()&&!fbRgSzene()){ fbVmSchild(kr,punkte); ctx.restore(); return; }   // 33-06
    const Z=fbRgSzene(), s=Z?Z.s:fsLive&&fsLive.phase==="snap"?fsLive.snap:null;
    if(Z&&!fbIsoLinien.get(s))fbIsoLinien.set(s,{los:s.losX,fd:Z.fb.toGo<Z.fb.spot?fkLosX(Z.fb.side,Z.fb.spot-Z.fb.toGo):null});
    const linie=s?fbIsoLinien.get(s):null, belegt=[];
    if(linie){
      fbIsoSchildAn(kr,linie.los,"ANSPIELLINIE","#5aa4ff",belegt,punkte);
      if(linie.fd!=null)fbIsoSchildAn(kr,linie.fd,"NEUER 1. VERSUCH","#ffd23a",belegt,punkte);
    }
    if(Z){ ctx.restore(); fbRgMarken(kr,punkte,belegt); fbVmSchild(kr,punkte); return; }
    const l=fbIsoLage();
    if(l.kontakt&&!fbDsBild()){
      const a=punkte.find(q=>q.u===l.traeger), b=punkte.find(q=>q.u===l.greifer);
      if(a&&b){
        const mx=(a.px+b.px)/2, my=(a.py+b.py)/2, r=Math.min(1,l.s.t/0.35);
        ctx.fillStyle="rgba(214,196,150,"+(0.5*(1-r*0.8)).toFixed(2)+")";
        for(let i=0;i<7;i++){ const w=i*0.9; ctx.beginPath(); ctx.arc(mx+Math.cos(w)*(10+22*r),my-4+Math.sin(w)*(5+9*r),4+3*r,0,6.3); ctx.fill(); }
        if(l.e.typ!=="sack")fbIsoWort(a.px,a.py-70*kr.fig,"GESTOPPT!","#fff1d0");
      }
    }
    if(!fbDsBild()&&l.e&&l.e.typ==="incomplete"&&l.phase>=1){ const p=kernPunkt(kr,fsBall.x,H/2); fbIsoWort(p[0],p[1]-26,"UNVOLLSTÄNDIG","#ffe2b8"); }
    ctx.restore();
    fbDsMarken(kr,punkte);
    fbVmSchild(kr,punkte);
  }

  // ---- Kamera: alle zwoelf und der Ball im Bild; nach einem Touchdown kurz nah beim Laeufer -----------------------------------
  function fbIsoPassen(){
    const vmF=!fbRgSzene()&&fbVmFokus(); if(vmF)return vmF;   // 33-06
    const streit=fbDsFokus(); if(streit)return streit.teil.map(u=>[u.x,u.y]);
    const regie=fbRgPassen(); if(regie)return regie;
    const td=floats.find(f=>f.txt==="TOUCHDOWN!"&&f.life>0.7&&f._spieler!=null), held=td?fbIsoMann(td._spieler):null;
    if(held)return [[held.x,held.y]];
    const punkte=FSTEAM[0].concat(FSTEAM[1]).map(u=>[u.x,u.y]);
    const b=fsLive&&!done?fbIsoBallLage():null;
    if(b)punkte.push([b.x,b.y]);
    return punkte;
  }
  feldIsoAnmelden("football",{
    aktiv:()=>!GF,   // Goal-Line-Stand (32-03) zeichnet weiter selbst
    T:27, Tmin:17, fig:1.2, daempfung:5, abstand:44, versatz:46,
    mass:()=>({mx:1/fbIsoYardPx(), my:53.3/(H-100)}),
    passen:fbIsoPassen,
    hintergrund:fbIsoHintergrund, boden:fbIsoBoden, dinge:fbIsoDinge, ball:fbIsoBall, pose:fbIsoPose, stellung:fbIsoStellung, marken:fbIsoMarken,
    figur:fbDsFigur, zoom:()=>fbRgSzene()?fbRgZoom():fbVmSzene()?2.1:fbDsZoom(), blickFest:fbRgBlick,
    get laufGezeigt(){ return !!fbRgSzene(); }, blass:(u)=>fbVmBlass(u)||fbDsBlass(u), platz:fbDsPlatz, bleibt:fbDsBleibtStehen, paarAbstand:fbDsPaarAbstand, tempo:fbDsTempo,
    uhr:()=>fsT+fbDsHaltSekunden()+fbRgUhr()+fbVmUhr(),
    // Beim Streit rueckt das Paar ins untere Drittel, damit oben Tafel und Sprueche Platz haben.
    get rand(){ if(fbVmSzene()&&!fbRgSzene())return {seite:70, oben:Math.round(H*0.22), unten:110}; const f=fbDsFokus(); return f&&!f.weg?{seite:70, oben:Math.round(H*(f.duell?0.58:0.3)), unten:44}:null; }
  });
  // </hash-aus>
