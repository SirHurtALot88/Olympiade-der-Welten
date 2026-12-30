  // <hash-aus> GEWICHTHEBEN ISO-LAGER (23.12.): reine Anzeige, kein rr(), kein Feld an Teilnehmern (Blickrichtung und Last-Anzeige werden nur fuer den Zeichenaufruf gestellt und zurueckgesetzt); Rechnung und Stand kommen aus Schicht-Film und runden[].
  // ==================== GEWICHTHEBEN: DAS LASTENLAGER (isometrisch) ====================
  // Fassung B „Die Schicht“ aus den Mockups b-lager-*; das Hantel-Duell laeuft in derselben Halle (Fassung A, das Seil, kommt spaeter).
  // Schicht: je Team drei Wege von Stapel zu Silo (Station 1 weit, 3 kurz ueber die Rampe); Hantel: Plattform in der Mitte, die uebrigen auf den Baenken.
  // Standard; alte Ansicht per ?hebeniso=0 bzw. localStorage olyHebenIso=0 (Sonde hebenBild("alt")). Das Bild entsteht in Leinwand-Koordinaten (W x H),
  // Bodenpunkte = Fusspunkte; Iso-Maserung ueber die Muster-Matrix (Kachel 64x32), Raute aus 61-00 (hier nicht aufgerufen, weil KERN_ANSICHTEN spaeter im Text steht).
  const HBI=Object.freeze({CX:620, ECKE_Y:92, WANDH:96, RAND:130, T:64, ZOOM:0.08, FIG:1.02,
    // Team 0 (links); Team 1 ist gespiegelt an CX. Stationen 1,2,3: Stapel (Start) und Silo-Eingang (Ziel).
    // Die Wege sind fächerförmig und auf dem Bild im Verhaeltnis der Meter lang (24 / 16 / 8 m): Station 1 aussen, 2 unten links, 3 unten innen.
    STAPEL:[{x:150,y:322},{x:236,y:404},{x:476,y:404}],
    EIN:[{x:500,y:204},{x:512,y:262},{x:560,y:262}],
    SILO:[{x:550,y:192},{x:690,y:192}],
    PLATT:{x:620,y:316,rx:236,ry:110,h:20}});
  let hbiWunsch=null;   // Sonde/QA: "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  const hbiSt={bilder:Object.create(null),gestartet:false,bake:null,bakeS:"",kam:null,letzteT:null,lampe:new WeakMap(),figuren:null};
  const HBI_BILDER=Object.freeze({
    boden:"../sprites/arena/boden_erde.png", stein:"../sprites/arena/boden_stein.png", holz:"../sprites/arena/boden_pflaster.png",
    silo:"../sprites/arena/gewichtheben/heben-silo.png", sack:"../sprites/arena/gewichtheben/heben-sack.png",
    palette:"../sprites/arena/vielfalt/viel-sandsaecke.png", kisten:"../sprites/arena/vielfalt/viel-kisten.png", faesser:"../sprites/arena/vielfalt/viel-faesser.png",
    fackel:"../sprites/arena/vielfalt/viel-fackel.png", bank:"../sprites/arena/takeshi-iso/bank.png",
    pub_a:"../sprites/arena/publikum/dschungel/publikum_sitz_a.png", pub_b:"../sprites/arena/publikum/dschungel/publikum_sitz_b.png"});
  function hbiBilderStart(){
    if(hbiSt.gestartet)return; hbiSt.gestartet=true;
    for(const n of Object.keys(HBI_BILDER)){
      const im=engineBild(HBI_BILDER[n]); hbiSt.bilder[n]=im;
      const fertig=()=>{ hbiSt.bake=null; try{ if(!running)draw(); }catch(e){} };
      if(!(im.complete&&im.naturalWidth>0))im.addEventListener("load",fertig);
    }
  }
  const hbiBild=(n)=>{ const im=hbiSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };
  function hbiGewaehlt(){
    if(hbiWunsch)return hbiWunsch==="iso";
    try{
      const q=typeof location!=="undefined"&&/[?&]hebeniso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyHebenIso")==="0");
    }catch(e){ return true; }
  }
  function hebenIsoAktiv(){ return istBuehne(disc)&&!!BB().heben&&hbiGewaehlt(); }

  // ---------------- Grundbausteine ----------------
  const hbiSpiegel=(side,x)=>side===0?x:2*HBI.CX-x;
  const hbiPunkt=(side,p)=>({x:hbiSpiegel(side,p.x),y:p.y});
  const hbiMisch=(a,b,k)=>({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});
  function hbiPoly(g,pts,fill,stroke,lw){
    g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath();
    if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1; g.stroke(); }
  }
  function hbiText(txt,x,y,farbe,px,ausrichtung,schrift){
    ctx.font="700 "+px+"px "+(schrift||"'Barlow Condensed',sans-serif"); ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle";
    ctx.lineJoin="round"; ctx.lineWidth=Math.max(3,px*0.22); ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function hbiTafelKasten(x,y,w,h,rand){ ctx.fillStyle="rgba(10,11,15,.88)"; ctx.fillRect(x,y,w,h); ctx.strokeStyle=rand||"rgba(214,172,54,.55)"; ctx.lineWidth=1.2; ctx.strokeRect(x+0.5,y+0.5,w-1,h-1); }
  // Bild freistehend auf einen Fusspunkt setzen; `fuss` = Anteil der Bildhoehe, auf dem die Standflaeche liegt.
  function hbiStelle(name,x,y,skala,spiegel,fuss){
    const im=hbiBild(name); if(!im)return false;
    const w=im.width*skala, h=im.height*skala;
    ctx.save(); ctx.translate(Math.round(x),Math.round(y)); if(spiegel)ctx.scale(-1,1);
    ctx.drawImage(im,-w/2,-h*(fuss==null?0.9:fuss),w,h); ctx.restore(); return true;
  }
  function hbiSchatten(x,y,rx,ry,a){ ctx.fillStyle="rgba(0,0,0,"+(a==null?0.32:a)+")"; ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,6.2832); ctx.fill(); }

  // ---------------- Die Halle (einmal gebacken) ----------------
  const hbiWandY=(x)=>HBI.ECKE_Y+0.5*Math.abs(x-HBI.CX);
  function hbiHalle(farben,kurz){
    const s=[farben[0],farben[1],kurz[0],kurz[1],W,H,...["boden","stein","kisten","faesser","fackel"].map(n=>hbiBild(n)?1:0)].join("|");
    if(hbiSt.bake&&hbiSt.bakeS===s)return hbiSt.bake;
    const M=HBI.RAND, c=document.createElement("canvas"); c.width=W+2*M; c.height=H+2*M;
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false; g.translate(M,M);
    const L=-M, R=W+M, T=-M, B=H+M, CX=HBI.CX, E=HBI.ECKE_Y, WH=HBI.WANDH;
    g.fillStyle="#0d0c10"; g.fillRect(L,T,R-L,B-T);
    // Boden: alles unterhalb der Wandfuesse
    const flaeche=[[L,hbiWandY(L)],[CX,E],[R,hbiWandY(R)],[R,B],[L,B]];
    g.save(); hbiPoly(g,flaeche); g.clip();
    const boden=hbiBild("boden");
    if(boden){
      const m=32, t=HBI.T;
      g.save(); g.transform(t*0.5/m,t*0.25/m,-t*0.5/m,t*0.25/m,CX,E);
      g.fillStyle=g.createPattern(boden,"repeat"); g.fillRect(-40*m,-40*m,80*m,80*m); g.restore();
    } else { g.fillStyle="#6b5a43"; g.fillRect(L,T,R-L,B-T); }
    g.fillStyle="rgba(30,18,30,.34)"; g.fillRect(L,T,R-L,B-T);
    const licht=g.createRadialGradient(CX,300,40,CX,300,660); licht.addColorStop(0,"rgba(255,224,170,.20)"); licht.addColorStop(1,"rgba(0,0,0,.34)");
    g.fillStyle=licht; g.fillRect(L,T,R-L,B-T);
    g.restore();
    // Waende mit Steinmuster, Fenstern und Vereinsbannern
    const stein=hbiBild("stein");
    for(const seite of [-1,1]){
      const xe=seite<0?L:R, len=Math.abs(xe-CX);
      const at=(u,h)=>[CX+seite*u, E+0.5*u-h];
      const poly=(u0,u1,h0,h1,fill,stroke,lw)=>hbiPoly(g,[at(u0,h0),at(u1,h0),at(u1,h1),at(u0,h1)],fill,stroke,lw);
      g.save(); hbiPoly(g,[at(0,0),at(len,0),at(len,WH),at(0,WH)]); g.clip();
      if(stein){ g.save(); g.transform(seite*2,1,0,2,CX,E-WH); g.fillStyle=g.createPattern(stein,"repeat"); g.fillRect(0,-20,len/2+10,WH/2+40); g.restore(); }
      else { g.fillStyle="#4c4852"; g.fillRect(L,T,R-L,B-T); }
      poly(0,len,0,WH,seite<0?"rgba(12,10,24,.56)":"rgba(16,14,28,.44)");
      poly(0,len,WH-12,WH,"#2a1f16"); poly(0,len,WH-14,WH-12,"#5a4330");
      poly(0,len,0,10,"rgba(0,0,0,.45)");
      // Fenster und Banner im Wechsel
      let i=0;
      for(let u=118;u<len-60;u+=150,i++){
        if(i%2===0){
          poly(u,u+52,28,76,"#0c0b10"); poly(u+5,u+47,32,72,"rgba(255,196,120,.8)"); poly(u+25,u+28,32,72,"#2a2030");
          const q=at(u+26,52), gr=g.createRadialGradient(q[0],q[1],4,q[0],q[1],90); gr.addColorStop(0,"rgba(255,180,100,.22)"); gr.addColorStop(1,"rgba(255,180,100,0)");
          g.fillStyle=gr; g.fillRect(q[0]-90,q[1]-90,180,180);
        } else {
          const t=seite<0?0:1;
          hbiPoly(g,[at(u+4,82),at(u+44,82),at(u+44,30),at(u+24,18),at(u+4,30)],farben[t],"rgba(0,0,0,.6)",2);
          const q=at(u+24,56); g.fillStyle="#0b0f17"; g.font="800 16px 'Barlow Condensed',sans-serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(kurz[t],q[0],q[1]);
        }
      }
      g.restore();
      g.strokeStyle="rgba(0,0,0,.65)"; g.lineWidth=3; g.beginPath(); g.moveTo(...at(0,0)); g.lineTo(...at(len,0)); g.stroke();
    }
    g.strokeStyle="rgba(0,0,0,.6)"; g.lineWidth=4; g.beginPath(); g.moveTo(CX,E); g.lineTo(CX,E-WH); g.stroke();
    // Lagergut an den Wandfuessen (nur ausserhalb der Wege)
    const gut=(name,x,sk)=>{ const im=hbiBild(name); if(!im)return; const y=hbiWandY(x)+20; const w=im.width*sk, h=im.height*sk;
      g.fillStyle="rgba(0,0,0,.34)"; g.beginPath(); g.ellipse(x,y,w*0.34,w*0.13,0,0,6.2832); g.fill(); g.drawImage(im,x-w/2,y-h*0.86,w,h); };
    for(const seite of [-1,1]){
      gut("kisten",CX+seite*584,1.15); gut("faesser",CX+seite*522,1.1); gut("kisten",CX+seite*416,0.9);
      gut("fackel",CX+seite*346,0.95); gut("faesser",CX+seite*204,0.85);
    }
    hbiSt.bake={c,M}; hbiSt.bakeS=s;
    return hbiSt.bake;
  }
  // Sitzendes Publikum an den Waenden (wippt mit), ausserhalb des Silo-Bereichs.
  function hbiPublikum(dy){
    let n=0;
    for(const seite of [-1,1])for(const u of [118,172,228,290,540,590]){
      const x=HBI.CX+seite*u, y=hbiWandY(x)+14, im=hbiBild(kernHash(n++,7,3)<0.5?"pub_a":"pub_b"); if(!im)continue;
      ctx.drawImage(im,Math.round(x-32),Math.round(y-30+dy+((n%3)-1)),64,38);
    }
  }

  // ---------------- Figuren ----------------
  // Zeichnet die echte Figur auf den Fusspunkt (x,y). blick 0 hinten, 1 links, 2 vorn, 3 rechts; setz = zusaetzliche Anzeige-Felder (werden zurueckgenommen).
  const HBI_FELDER=["vx","vy","lunge","tgt","down","hop","vizBlick","vizBlick8","vizOhneSchild","vizWaffe","vizAniPhase","vizPuste","_vizKg","vizOhneMarke"];
  function hbiMitFeldern(u,setz,fn){
    const alt=HBI_FELDER.map(f=>[f,Object.prototype.hasOwnProperty.call(u,f),u[f]]);
    Object.assign(u,setz);
    try{ return fn(); }
    finally{ for(const [f,hatte,v] of alt){ if(hatte)u[f]=v; else delete u[f]; } }
  }
  function hbiSetz(blick,extra){
    return Object.assign({vx:blick===1?-2.9:2.9,vy:0,lunge:0,tgt:null,down:false,hop:0,vizBlick:blick,vizBlick8:blick===1?4:blick===3?0:blick===2?2:6,vizOhneSchild:true,vizWaffe:null},extra||{});
  }
  function hbiFigur(u,x,y,sk,blick,extra,hantel){
    const setz=hbiSetz(blick,extra);
    const prop=hantel?DISZIPLIN_PROP.gewichtheben:null, altZeichnen=prop?prop.zeichne:null;
    if(prop)prop.zeichne=hbiHantelMalen;   // nur fuer diesen Aufruf: die Iso-Halle zeigt die Pixel-Hantel
    try{
      hbiMitFeldern(u,setz,()=>{
        ctx.save(); ctx.translate(x,y); ctx.scale(sk,sk);
        zeichneSprite(ctx,u,0,-19,!!hantel);
        ctx.restore();
      });
    } finally{ if(prop)prop.zeichne=altZeichnen; }
    const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
    return {x, y:y-(19+46*Z-HEBEN_KOERPER_STD.oben*Z)*sk};
  }

  // ---------------- Hantel als Pixelbild (Scheiben mit Rand und Dicke) ----------------
  // Ein Bildpunkt = eine Zelle des Figurenblatts, damit die Hantel im selben Raster steht wie die Figur.
  // Farben je Scheibe [Flaeche, Seite, Licht] in der IWF-Reihenfolge 25/20/15/10 kg.
  const HBI_SCHEIBEN=[["#c0392b","#7d2119","#e2695a"],["#2f6fd1","#1d4685","#6d9ee8"],["#e2c23a","#96801f","#f6e07d"],["#3a9450","#245f33","#6cc081"]];
  const hbiHantelSpeicher=new Map();
  function hbiHantelBlatt(radien,neigung){
    const key=radien.join(",")+"|"+neigung.toFixed(2);
    let b=hbiHantelSpeicher.get(key); if(b)return b;
    const halb=34, tan=Math.tan(neigung), ox=halb+8, oy=Math.ceil(halb*Math.abs(tan))+13;
    const c=document.createElement("canvas"); c.width=2*ox+1; c.height=2*oy+1;
    const g=c.getContext("2d"), punkt=(x,y,f,w,h)=>{ g.fillStyle=f; g.fillRect(ox+x,oy+y,w||1,h||1); };
    const hoehe=(i)=>Math.round(i*tan);
    for(let i=-halb-4;i<=halb+4;i++){ const y=hoehe(i); punkt(i,y-1,"#d3d9e4"); punkt(i,y,"#8a92a4"); punkt(i,y+1,"#2a2d36"); }
    for(const i of [-10,-9,-8,8,9,10])punkt(i,hoehe(i)-1,"#efe9d8",1,2);
    for(const seite of [-1,1]){
      let entlang=Math.round(halb*0.74);
      radien.forEach((r,n)=>{
        const ry=Math.max(4,Math.round(r*0.75)), rx=Math.max(2,Math.round(ry*0.42)), dick=2;
        const mx=seite*entlang, my=hoehe(mx), f=HBI_SCHEIBEN[n%HBI_SCHEIBEN.length];
        const flaeche=(i,j)=>(i*i)/((rx+0.4)*(rx+0.4))+(j*j)/((ry+0.4)*(ry+0.4))<=1;
        const seitenteil=(i,j)=>{ for(let d=1;d<=dick;d++)if(flaeche(i-d,j))return true; return false; };
        const belegt=(i,j)=>flaeche(i,j)||seitenteil(i,j);
        for(let j=-ry-1;j<=ry+1;j++)for(let i=-rx-1;i<=rx+dick+1;i++){
          if(belegt(i,j)){
            let farbe=flaeche(i,j)?f[0]:f[1];
            if(flaeche(i,j)&&(!flaeche(i-1,j)||!flaeche(i,j-1))&&j<ry*0.4)farbe=f[2];   // Lichtkante oben links
            punkt(mx+i,my+j,farbe);
          } else if(belegt(i-1,j)||belegt(i+1,j)||belegt(i,j-1)||belegt(i,j+1))punkt(mx+i,my+j,"#15121a");
        }
        punkt(mx-1,my-1,"#c9cfdb",2,3); punkt(mx,my,"#2a2d36");
        entlang+=seite===1?2*rx+dick+2:2*rx+dick+2;
      });
    }
    b={c,ox,oy}; hbiHantelSpeicher.set(key,b); return b;
  }
  // Ersatz fuer zeichneHantel() (gleiche Signatur); die Stangenhoehe kommt aus der Anzeige (hbiSt.stange).
  function hbiHantelMalen(g,x,y,s,richtung,phase,kg,kh){
    const st=hbiSt.stange||{anteil:0.9,neigung:0};
    const hoehe=(typeof kh==="number"&&kh>0)?kh:(HEBEN_KOERPER_STD.unten-HEBEN_KOERPER_STD.oben)*s;
    const b=hbiHantelBlatt(scheibenFuer(kg||0),st.neigung*(richtung===1?-1:1));
    g.save(); g.imageSmoothingEnabled=false;
    // Die abgelegte Hantel liegt nie unter dem Boden (bei sehr hohen Figuren ragte sie sonst darunter).
    let heben=0;
    if(hbiSt.boden!=null){ const T=g.getTransform(); heben=Math.max(0,(T.b*x+T.d*(y+0.9*hoehe)+T.f-hbiSt.boden)/T.d); }
    g.drawImage(b.c,x-(b.ox+0.5)*s,y+st.anteil*hoehe-heben-(b.oy+0.5)*s,b.c.width*s,b.c.height*s);
    g.restore();
  }
  // Stangenhoehe je Phase (Anteil der Koerperhoehe ab Scheitel). "zug" ist der ganze Versuch: Reissen in einem Zug,
  // Stossen mit Halt an der Brust; ein ungueltiger Versuch kommt bis zur Stelle aus der Rechnung (scheiterOrt) und faellt.
  // "hoch" haelt oben, "ablage" laesst fallen. Reine Anzeige.
  function hbiStange(u,zug,art){
    const BODEN=0.9, BRUST=0.6, OBEN=-0.17;
    if(!zug||zug.u!==u)return {anteil:BODEN,neigung:0};
    if(done)return {anteil:zug.r.gueltig?OBEN:BODEN,neigung:0};
    const ph=u.vizPhase||hebePhase(u), Z=hebenZeiten(u,art.rundenDauer||1), r=zug.r;
    const t=(len)=>u.vizPhase==null?1:Math.max(0,Math.min(1,(u.vizPhaseT||0)/(len||1)));
    const m=(a,b,q)=>a+(b-a)*sspGlatt(Math.max(0,Math.min(1,q)));
    if(ph==="zug"){
      const q=t(Z.zug);
      if(r.gueltig){
        if(r.uebung==="stossen")return {anteil:q<0.4?m(BODEN,BRUST,q/0.4):q<0.65?BRUST:m(BRUST,OBEN,(q-0.65)/0.35),neigung:0};
        return {anteil:m(BODEN,OBEN,q),neigung:0};
      }
      const stopp=r.uebung==="reissen"?0.22:r.scheiterOrt==="Umsetzen"?0.66:0.2;
      let hoehe;
      if(r.uebung==="stossen"&&r.scheiterOrt!=="Umsetzen")hoehe=q<0.3?m(BODEN,BRUST,q/0.3):q<0.45?BRUST:m(BRUST,stopp,(q-0.45)/0.25);
      else hoehe=m(BODEN,stopp,q/0.7);
      if(q>0.74){ const k=(q-0.74)/0.26; return {anteil:m(stopp,BODEN,k),neigung:0.3*k}; }
      return {anteil:hoehe,neigung:0};
    }
    if(ph==="hoch")return {anteil:OBEN,neigung:0};
    if(ph==="ablage"){ if(!r.gueltig)return {anteil:BODEN,neigung:0.22}; const q=t(Z.ablage*0.45); return {anteil:m(OBEN,BODEN,q),neigung:0.18*q}; }
    if(ph==="abwurf")return {anteil:BODEN,neigung:0.3};
    return {anteil:BODEN,neigung:0};
  }
  // Muehe: 0 (leicht) bis 1 (an der Grenze), aus der Chance und der Knappheit der Rechnung.
  function hbiMuehe(r){ const g=hebenWarum.get(r), p=g?g.p:0.75; return Math.max(0.12,Math.min(1,(1-p)*1.6+(Math.abs(r.marge||1)<0.1?0.35:0))); }

  // ---------------- Schicht: Orte ----------------
  const hbiStapel=(side,s)=>hbiPunkt(side,HBI.STAPEL[s]);
  const hbiEingang=(side,s)=>hbiPunkt(side,HBI.EIN[s]);
  const hbiAuf=(side,s,k)=>hbiMisch(hbiStapel(side,s),hbiEingang(side,s),k);
  const hbiAnteil=(sz,s,g)=>(g-(sz.Dmax-sz.stationen[s].d))/Math.max(1,sz.stationen[s].d);
  const hbiQuer=(side,s)=>{ const a=hbiStapel(side,s), b=hbiEingang(side,s), dx=b.x-a.x, dy=b.y-a.y, l=Math.hypot(dx,dy)||1; let nx=-dy/l, ny=dx/l; if(ny<0){ nx=-nx; ny=-ny; } return {x:nx,y:ny}; };
  const hbiRampAnteil=(sz)=>Math.max(0.3,Math.min(0.85,sz.stationen[2].marke/Math.max(1,sz.stationen[2].d)));
  const hbiTiefe=(y)=>0.94+0.12*Math.max(0,Math.min(1,(y-170)/240));

  function hbiSchichtWege(sz,fokusW,farben){
    [0,1].forEach(side=>[0,1,2].forEach(s=>{
      const a=hbiStapel(side,s), b=hbiEingang(side,s), q=hbiQuer(side,s), hell=fokusW[s];
      ctx.save(); ctx.lineCap="round";
      ctx.strokeStyle="rgba(52,34,22,"+(0.34+0.14*hell).toFixed(3)+")"; ctx.lineWidth=34; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
      ctx.strokeStyle=farben[side]; ctx.globalAlpha=0.45+0.4*hell; ctx.lineWidth=2.5; ctx.setLineDash([10,9]);
      ctx.beginPath(); ctx.moveTo(a.x+q.x*17,a.y+q.y*17); ctx.lineTo(b.x+q.x*17,b.y+q.y*17); ctx.stroke(); ctx.restore();
      if(hell>0.05){ const m=hbiMisch(a,b,0.5), gr=ctx.createRadialGradient(m.x,m.y,8,m.x,m.y,170); gr.addColorStop(0,"rgba(255,224,160,"+(0.17*hell).toFixed(3)+")"); gr.addColorStop(1,"rgba(255,224,160,0)"); ctx.fillStyle=gr; ctx.fillRect(m.x-170,m.y-170,340,340); }
      // Ablage- bzw. Rampenfuss-Marke
      const am=hbiAuf(side,s,Math.max(0,Math.min(1,sz.stationen[s].marke/Math.max(1,sz.stationen[s].d))));
      ctx.strokeStyle="rgba(240,220,170,.75)"; ctx.lineWidth=2; hbiPoly(ctx,[[am.x-16,am.y],[am.x,am.y-8],[am.x+16,am.y],[am.x,am.y+8]],"rgba(240,220,170,.14)","rgba(240,220,170,.6)",1.5);
    }));
  }
  // Rampe auf den letzten Metern von Station 3: ein Keil in Laufrichtung (das Bild heben-rampe liegt nur in einer Richtung vor).
  const HBI_RAMPHOCH=20;
  function hbiRampe(sz,side){
    const a=hbiAuf(side,2,hbiRampAnteil(sz)), b=hbiEingang(side,2), q=hbiQuer(side,2), h=HBI_RAMPHOCH, w=24;
    const p=(o,k,z)=>[o.x+q.x*w*k,o.y+q.y*w*k-z];
    hbiSchatten((a.x+b.x)/2,(a.y+b.y)/2+4,44,18,0.26);
    hbiPoly(ctx,[p(a,1,0),p(b,1,0),p(b,1,h)],"#4a3018","#241509",1.5);
    hbiPoly(ctx,[p(b,1,0),p(b,-1,0),p(b,-1,h),p(b,1,h)],"#3a2614","#241509",1.5);
    hbiPoly(ctx,[p(a,-1,0),p(a,1,0),p(b,1,h),p(b,-1,h)],"#96703f","#241509",1.5);
    ctx.strokeStyle="rgba(40,22,8,.6)"; ctx.lineWidth=2;
    for(let k=1;k<7;k++){ const t=k/7, m=hbiMisch(a,b,t), z=h*t, l=p(m,-1,z), r=p(m,1,z); ctx.beginPath(); ctx.moveTo(l[0],l[1]); ctx.lineTo(r[0],r[1]); ctx.stroke(); }
  }
  function hbiSilos(stand,farben){
    [0,1].forEach(side=>{
      const p=HBI.SILO[side];
      hbiSchatten(p.x,p.y+2,44,16,0.42);
      if(!hbiStelle("silo",p.x,p.y,1.62,side===1,0.95)){ ctx.fillStyle="#4b4657"; ctx.fillRect(p.x-32,p.y-150,64,150); }
      // Vereinsring am Sockel
      ctx.strokeStyle=farben[side]; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(p.x,p.y-2,40,14,0,0,3.1416); ctx.stroke();
    });
  }
  // Fuellstand zwischen den beiden Silos, darueber die Silo-kg je Seite (Silo-kg bis zur gezeigten Schichtzeit).
  function hbiFuellstand(stand,farben){
    [0,1].forEach(side=>{
      const x=side===0?603:625, top=66, bot=190, f=Math.max(0,Math.min(1,stand.kg[side]/SSP_KG_SKALA)), fh=(bot-top)*f;
      hbiTafelKasten(x,top,12,bot-top,"rgba(255,255,255,.3)");
      ctx.fillStyle=farben[side]; ctx.fillRect(x+2,bot-1-fh,8,fh);
      const p=HBI.SILO[side], txt=Math.round(stand.kg[side])+" kg";
      ctx.font="800 17px 'Barlow Condensed',sans-serif"; const w=ctx.measureText(txt).width+18;
      const bx=p.x-w/2;
      hbiTafelKasten(bx,p.y-70,w,22,farben[side]); hbiText(txt,bx+w/2,p.y-58.5,"#f4efe4",17);
    });
  }

  // Nur Bild: stehen zwei eines Teams fast am selben Fleck, ruecken sie seitlich auseinander (die Rechnung bleibt). Wer gerade
  // uebergibt, bleibt beieinander. Der Versatz wird weich nachgefuehrt, damit niemand springt.
  const HBI_PLATZ={dx:52, dy:44, fussMax:426, schildMax:452};
  const hbiVersatz=new WeakMap();
  function hbiEntzerren(figuren,sanft){
    for(const f of figuren){ f.y=Math.min(f.y,HBI_PLATZ.fussMax); f.x0=f.x; }
    for(let lauf=0;lauf<10;lauf++)for(let i=0;i<figuren.length;i++)for(let j=i+1;j<figuren.length;j++){
      const a=figuren[i], b=figuren[j];
      if(a.side!==b.side||(a.z.ueb&&b.z.ueb))continue;
      const dx=b.x-a.x, dy=Math.abs(b.y-a.y);
      if(dy>=HBI_PLATZ.dy||Math.abs(dx)>=HBI_PLATZ.dx)continue;
      const r=Math.abs(dx)>1?Math.sign(dx):(a.side===0?1:-1), schub=(HBI_PLATZ.dx-Math.abs(dx))/2*(1-0.4*dy/HBI_PLATZ.dy);
      a.x-=r*schub; b.x+=r*schub;
    }
    for(const f of figuren){
      const soll=f.x-f.x0, ist=hbiVersatz.get(f.tr), neu=ist==null||sanft>=1?soll:ist+(soll-ist)*Math.min(1,sanft*2);
      hbiVersatz.set(f.tr,neu); f.x=f.x0+neu;
    }
  }
  // Namensschilder: jede Figur bekommt eines, moeglichst ohne eine Figur oder ein anderes Schild zu verdecken und nie unter dem Bildrand.
  function hbiSchilder(liste,figuren){
    ctx.save(); ctx.font="700 11px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const gesetzt=[], h=14;
    for(const s of liste.slice().sort((a,b)=>b.y-a.y)){
      const w=ctx.measureText(s.text).width+10, unten=Math.min(s.y,HBI_PLATZ.schildMax), nb=w/2+10;
      const orte=[[0,unten],[0,unten+15],[-nb,unten],[nb,unten],[0,s.oben],[-nb,unten+15],[nb,unten+15],[0,s.oben-15],[-nb,s.oben],[nb,s.oben]]
        .filter(o=>o[1]<=HBI_PLATZ.schildMax);
      const frei=(o)=>!gesetzt.some(g=>Math.abs(g.x-(s.x+o[0]))<(g.w+w)/2+2&&Math.abs(g.y-o[1])<h+1);
      const ohneFigur=(o)=>!figuren.some(f=>f!==s.wer&&Math.abs(f.x-(s.x+o[0]))<w/2+12&&o[1]+h/2>f.y-f.hoch-50*f.sk&&o[1]-h/2<f.y-f.hoch);
      const o=orte.find(q=>frei(q)&&ohneFigur(q))||orte.find(frei)||[0,s.oben-30];
      const x=s.x+o[0], y=o[1];
      gesetzt.push({x,y,w});
      ctx.fillStyle=s.farbe; ctx.fillRect(x-w/2,y-h/2,w,h);
      ctx.strokeStyle="rgba(8,11,17,.92)"; ctx.lineWidth=1.4; ctx.strokeRect(x-w/2,y-h/2,w,h);
      ctx.fillStyle="#0b0f17"; ctx.fillText(s.text,x,y+0.5);
    }
    ctx.restore();
  }

  function hbiSchichtBild(art,farben,kurz){
    const sz=SANDSACK_PAR_SZENE;
    const abschnitt=sspAbschnitt(sz), tau=sspTau(sz), tauB=Math.max(0,tau);
    const fokus=sspFokusGewichte(sz), stand=sspStand(), st=sz.stationen;
    // Regie: sanfter Zoom auf die Station, um die es gerade geht (beide Teams liegen spiegelbildlich, die Mitte bleibt).
    const summe=fokus.w[0]+fokus.w[1]+fokus.w[2], an=Math.min(1,summe);
    let fy=0; for(let s=0;s<3;s++)fy+=fokus.w[s]*(HBI.STAPEL[s].y+HBI.EIN[s].y)/2;
    fy=summe>0?fy/summe:H/2;
    const zoom=1+HBI.ZOOM*an, hz=H/(2*zoom);
    const zielY=H/2+(Math.max(hz,Math.min(H-hz,fy))-H/2)*an;
    const dt=hbiSt.letzteT==null?1:sz.t-hbiSt.letzteT, sanft=!running||dt<0||dt>1?1:1-Math.exp(-3*dt);
    // Verletzung: die Kamera faehrt nah an den Liegenden heran.
    const unfall=abschnitt==="schicht"?sz.hoehepunkte.find(h=>h.typ==="verletzt"&&tauB>=h.t-0.3&&tauB<h.t+h.dauer):null;
    let zx=HBI.CX, zy=zielY, zz=zoom;
    if(unfall){
      const p=hbiAuf(unfall.side,unfall.s,Math.max(0,Math.min(1,hbiAnteil(sz,unfall.s,sspGVon(sz,unfall.s,unfall.x)))));
      zz=1.6; zx=Math.max(W/(2*zz),Math.min(W-W/(2*zz),p.x)); zy=Math.max(H/(2*zz),Math.min(H-H/(2*zz),p.y-34));
    }
    const c=hbiSt.kam||{x:zx,y:zy,z:zz};
    hbiSt.kam={x:(c.x??HBI.CX)+(zx-(c.x??HBI.CX))*sanft,y:c.y+(zy-c.y)*sanft,z:c.z+(zz-c.z)*sanft}; hbiSt.letzteT=sz.t;
    ctx.save();
    ctx.translate(HBI.CX,H/2); ctx.scale(hbiSt.kam.z,hbiSt.kam.z); ctx.translate(-hbiSt.kam.x,-hbiSt.kam.y);
    const bake=hbiHalle(farben,kurz); ctx.drawImage(bake.c,-bake.M,-bake.M);
    hbiPublikum(0);
    hbiSchichtWege(sz,fokus.w,farben);

    const dinge=[];
    [0,1].forEach(side=>{ const p=HBI.SILO[side]; dinge.push({t:p.y,zeichne:()=>{}}); });
    hbiSilos(stand,farben); hbiFuellstand(stand,farben);
    [0,1].forEach(side=>{
      const dirTeam=side===0?1:-1;
      hbiRampe(sz,side);
      // Stapel je Station: Palette hinter dem Startpunkt, davor lose Saecke in der Stationsstufe
      [0,1,2].forEach(s=>{
        const a=hbiStapel(side,s), px=a.x-dirTeam*(s===2?30:40), py=a.y+(s===2?16:2), sk=[0.62,0.74,0.86][s];
        dinge.push({t:py,zeichne:()=>{
          hbiSchatten(px,py,34*sk+10,12,0.34);
          hbiStelle("palette",px,py,sk,side===1,0.82);
          for(let i=0;i<=s;i++)sandsackVizZeichneSack(a.x-dirTeam*(8+i*13),a.y+10-SANDSACK_VIZ_STUFEN[[0,2,4][s]].h*0.3,0.6,SANDSACK_VIZ_STUFEN[[0,2,4][s]],undefined,false,{richtung:i%2?-dirTeam:dirTeam});
        }});
      });
    });
    // Abgelegte Saecke an Ablage bzw. Rampenfuss
    sz.seiten.forEach(S=>{ for(const h of S.haufen){
      if(!(tauB>=h.t0&&tauB<h.t1)||tau<0)continue;
      const q=hbiQuer(S.side,h.s), p=hbiAuf(S.side,h.s,Math.max(0,Math.min(1,h.x/Math.max(1,st[h.s].d))));
      const x=p.x+q.x*20, y=p.y+q.y*20, stufe=SANDSACK_VIZ_STUFEN[[0,2,4][h.s]+(h.saecke>1?1:0)];
      dinge.push({t:y,zeichne:()=>sandsackVizZeichneSack(x,y-stufe.h*0.45,0.8,stufe,undefined,false,{richtung:S.side===0?1:-1})});
    } });

    // Traeger
    const figuren=[];
    sz.seiten.forEach(S=>{
      const dirTeam=S.side===0?1:-1;
      S.traeger.forEach(tr=>{
        let z;
        if(abschnitt==="auftakt"||abschnitt==="aufstellung"){
          const p=abschnitt==="auftakt"?0:sspGlatt((sz.t-SSP_AUFTAKT)/SSP_AUFSTELLUNG);
          z={typ:"steht", s:tr.start, g:null, p, E:0, dir:1, laeuft:p>0&&p<1, anlauf:true};
        } else z=sspZustand(sz,tr,abschnitt==="schluss"?sz.T:tauB);
        if(abschnitt==="schluss")z.laeuft=false;
        const s=z.wechsel?z.wechsel.von:z.s;
        let pos, vor=dirTeam*z.dir, hoch=0;
        if(z.anlauf){
          pos=hbiMisch(hbiAuf(S.side,tr.start,-0.05),hbiAuf(S.side,tr.start,0.08),z.p); vor=dirTeam;
        } else if(z.wechsel){
          const A=hbiStapel(S.side,z.wechsel.von), B=hbiStapel(S.side,z.wechsel.nach), k=sspGlatt(z.wechsel.p);
          pos=hbiMisch(A,B,k); pos.x+=dirTeam*14; vor=Math.abs(B.x-A.x)>4?(B.x>A.x?1:-1):dirTeam;
        } else {
          const gM=z.g!=null?z.g:sspGVon(sz,s,z.x);
          const k=Math.max(0,Math.min(1,hbiAnteil(sz,s,gM)));
          pos=hbiAuf(S.side,s,k); pos.x+=dirTeam*14*(1-k);
          if(s===2){ const kr=hbiRampAnteil(sz); if(k>kr)hoch=HBI_RAMPHOCH*(k-kr)/(1-kr); }
          z.gM=gM;
        }
        if(z.ueb){ const a=hbiStapel(S.side,s), b=hbiEingang(S.side,s), l=Math.hypot(b.x-a.x,b.y-a.y)||1, w=(z.ueb.rolle==="gibt"?-1:1)*11*z.ueb.w; pos.x+=(b.x-a.x)/l*w; pos.y+=(b.y-a.y)/l*w; }
        if(z.uebergabe&&z.r){ const gibt=z.r.rolle==="gibt"; if(!gibt&&!z.phase)vor=-dirTeam; if(gibt&&!z.phase)vor=dirTeam; }
        figuren.push({tr,u:tr.u,z,side:S.side,x:pos.x,y:pos.y,hoch,vor,sk:HBI.FIG*hbiTiefe(pos.y),reihe:s});
      });
    });
    hbiEntzerren(figuren,sanft);
    const etiketten=[], schilder=[];
    for(const f of figuren){
      const {u,z,tr}=f;
      const puste=Math.max(0,Math.min(1,1-(z.E||0)/Math.max(1,tr.schwelle)));
      const weg=z.gM!=null?z.gM:(z.p||0)*8+(z.wechsel?z.wechsel.p*9:0);
      const ani=(((weg/(z.phase==="hin"?1.1:1.4))%1)+1)%1;
      const ent=abschnitt==="schicht"?sz.seiten[f.side].entsch.find(e=>e.i===tr.i&&tauB>=e.t&&tauB<e.t+0.9&&(e.wahl==="durch"||e.wahl==="erzwungen")):null;
      const y=f.y-f.hoch;
      dinge.push({t:f.y,zeichne:()=>{
        hbiSchatten(f.x,y,15*f.sk,6*f.sk,0.34);
        ctx.strokeStyle=farben[f.side]; ctx.lineWidth=2.4; ctx.beginPath(); ctx.ellipse(f.x,y,17*f.sk,7*f.sk,0,0,6.2832); ctx.stroke();
        let kopf;
        if(z.liegt){
          // Der Verletzte knickt ein und liegt; wer ausscheidet, bleibt liegen.
          const a=z.liegt.a, P=VM_POSE;
          const pose=z.liegt.raus?(a<P.fall?vmPoseAlter(a):{winkel:P.winkel,hoehe:1}):vmPoseAlter(a<P.aufAb?a:Math.max(P.aufAb-0.2,a-(z.liegt.dauer-P.ende)));
          ctx.save(); if(pose){ ctx.translate(f.x,y); ctx.rotate(f.vor*pose.winkel); ctx.scale(1,pose.hoehe); ctx.translate(-f.x,-y); }
          hbiFigur(u,f.x,y,f.sk,f.vor>0?3:1,{vizAniPhase:SANDSACK_TP_RUHEBILD},false); ctx.restore();
          kopf={x:f.x,y:y-58*f.sk};
        } else if(z.phase){
          const stufeIdx=sspStufe(z.s,z.kg,u);
          ctx.save();
          if(ent){ const k=1-(tauB-ent.t)/0.9; ctx.translate(f.x,y); ctx.rotate(f.vor*0.10*k); ctx.translate(-f.x,-y); }
          kopf=hbiMitFeldern(u,{vizPuste:puste,vizAniPhase:ani},()=>sspPose(u,f.x,y-(z.hub||0)*2*f.sk,f.sk,{vor:f.vor,stufeIdx,puste,phase:z.phase,pp:z.pp||0,t:sz.t}));
          ctx.restore();
          if(ent){ const k=1-(tauB-ent.t)/0.9;
            ctx.save(); ctx.strokeStyle="rgba(255,206,80,"+(0.9*k).toFixed(3)+")"; ctx.lineWidth=2.5;
            for(let j=0;j<3;j++){ const yy=y-(14+j*11)*f.sk, x1=f.x-f.vor*(16+j*3)*f.sk; ctx.beginPath(); ctx.moveTo(x1,yy); ctx.lineTo(x1-f.vor*(18+8*k)*f.sk,yy); ctx.stroke(); }
            ctx.restore(); }
          if(z.saecke>1&&z.phase==="hin")etiketten.push({x:kopf.x+f.vor*16,y:kopf.y+10,text:"×2",farbe:"#eef1f7",sk:0.8,a:0.95});
        } else {
          const ab=hbiEingang(f.side,f.reihe), an0=hbiStapel(f.side,f.reihe), dir=f.vor===(f.side===0?1:-1)?1:-1;
          const steil=z.laeuft&&!z.wechsel&&!z.anlauf&&Math.abs(ab.y-an0.y)>Math.abs(ab.x-an0.x)*1.2;
          kopf=hbiFigur(u,f.x,y,f.sk,steil?(dir>0?0:2):(f.vor>0?3:1),{vizAniPhase:z.laeuft?ani:SANDSACK_TP_RUHEBILD},false);
          if(z.atmet){ ctx.fillStyle="rgba(207,227,255,.7)"; ctx.beginPath(); ctx.arc(kopf.x+f.vor*8*f.sk,kopf.y+12*f.sk-((sz.t*2)%1)*5,2.4*f.sk,0,6.2832); ctx.fill(); }
        }
        if(abschnitt!=="auftakt"){ ctx.save(); ctx.translate(kopf.x,kopf.y-9); sandsackVizPusteRing(0,0,puste); ctx.restore(); }
        f.kopf=kopf;
      }});
      schilder.push({x:f.x,y:y+15,oben:y-58*f.sk,wer:f,text:sspName(u),farbe:farben[f.side]});
    }
    // Stationsschilder an den Stapeln: als Bodenschrift VOR den Figuren, damit Zahlen nie eine Figur verdecken
    [0,1].forEach(side=>[0,1,2].forEach(s=>{
      const a=hbiStapel(side,s), S_=st[s], x=a.x, y=a.y-66; // ueber dem Stapel, ueber den Koepfen der Wartenden
      hbiText("S"+(s+1)+" · "+S_.kg+" kg · "+S_.d+" m",x,y,fokus.row===s?"#ffd66b":"#e6ded0",13);
    }));
    dinge.sort((a,b)=>a.t-b.t); for(const d of dinge)d.zeichne();
    hbiSchilder(schilder,figuren);

    if(abschnitt==="schicht"){
      sz.seiten.forEach(S=>{
        const dirTeam=S.side===0?1:-1;
        S.traeger.forEach(tr=>{
          // Direktuebergabe: der Sack wandert im Bogen vom Geber zum Nehmer, gruener Ring am Ort
          for(const r of tr.spur){
            if(r.typ!=="uebergabe"||r.rolle!=="gibt")continue;
            if(tauB<r.t0||tauB>r.t0+1.2)continue;
            const p=hbiAuf(S.side,r.s,Math.max(0,Math.min(1,hbiAnteil(sz,r.s,sspGVon(sz,r.s,r.x0))))), k=(tauB-r.t0)/1.2;
            ctx.save(); ctx.strokeStyle="rgba(127,209,139,"+(0.95*(1-k)).toFixed(3)+")"; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(p.x,p.y,16+22*k,7+9*k,0,0,6.2832); ctx.stroke(); ctx.restore();
            if(tauB<r.t1+0.25){ const q=Math.max(0,Math.min(1,(tauB-r.t0)/Math.max(0.05,r.t1-r.t0+0.25)));
              sandsackVizZeichneSack(p.x-dirTeam*14+dirTeam*28*q,p.y-40-Math.sin(q*Math.PI)*16,0.85,SANDSACK_VIZ_STUFEN[sspStufe(r.s,r.kg,tr.u)],undefined,true,{richtung:dirTeam}); }
          }
          // Stationswechsel: gestrichelter Weg vom alten zum neuen Stapel
          for(const r of tr.spur){
            if(r.typ!=="wechsel"||tauB<r.t0||tauB>r.t1+0.6)continue;
            const A=hbiStapel(S.side,r.s), B=hbiStapel(S.side,r.nach), ang=Math.atan2(B.y-A.y,B.x-A.x);
            ctx.save(); ctx.strokeStyle=farben[S.side]; ctx.fillStyle=farben[S.side]; ctx.globalAlpha=0.85; ctx.lineWidth=2.5; ctx.setLineDash([7,6]);
            ctx.beginPath(); ctx.moveTo(A.x,A.y-3); ctx.lineTo(B.x,B.y-3); ctx.stroke(); ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(B.x,B.y-3); ctx.lineTo(B.x-12*Math.cos(ang-0.4),B.y-3-12*Math.sin(ang-0.4)); ctx.lineTo(B.x-12*Math.cos(ang+0.4),B.y-3-12*Math.sin(ang+0.4)); ctx.closePath(); ctx.fill(); ctx.restore();
          }
        });
      });
      // Solange ein Ruf unter Freunden oder Rivalen steht, schweigen die uebrigen Schildchen dieser Seite (sonst verdeckt "DIREKT" den Ruf).
      const rufJetzt=sz.hoehepunkte.find(h=>h.typ==="ruf"&&tauB>=h.t&&tauB<=h.t+Math.max(1.4,(h.dauer||0)+0.5));
      for(const h of sz.hoehepunkte){
        if(rufJetzt&&h.typ!=="ruf"&&h.typ!=="verletzt"&&h.side===rufJetzt.side)continue;
        const bis=h.t+Math.max(1.4,(h.typ==="pause"||h.typ==="rutscher"||h.typ==="wechsel"||h.typ==="verletzt"||h.typ==="ruf")?(h.dauer||0)+0.5:0);
        if(tauB<h.t||tauB>bis)continue;
        const f=figuren.find(x=>x.side===h.side&&x.tr.i===h.i); if(!f||!f.kopf)continue;
        const imFokus=fokus.row===f.reihe;
        if(!imFokus&&h.prio<2)continue;
        // Waehrend eines Unfalls schweigen die anderen Schildchen.
        if(unfall&&h!==unfall)continue;
        if(h.typ==="verletzt"){ const vm=(buehnePlan.get(f.u)||{}).vm;
          etiketten.push({x:f.x,y:f.y-f.hoch-14*f.sk,text:"VERLETZT"+(vm?" · "+vm.name:""),farbe:"#ff7a6b",sk:1.1,a:1}); continue; }
        if(h.typ==="ruf"){
          const b=figuren.find(x=>x.side===h.side&&x.tr.i===h.an);
          etiketten.push({x:f.kopf.x,y:f.kopf.y-22,text:h.w>0?"„Hab ihn!“":"„Pass doch auf!“",farbe:h.w>0?SOZ.farbe.freund:SOZ.farbe.rivale,sk:1.4,a:Math.min(1,(bis-tauB)/0.4)});
          if(b&&b.kopf)etiketten.push({x:b.kopf.x,y:b.kopf.y-6,text:sozGruppe(h.w),farbe:h.w>0?SOZ.farbe.freund:SOZ.farbe.rivale,sk:0.9,a:Math.min(1,(bis-tauB)/0.4)});
          continue; }
        const text=h.typ==="rutscher"?"RUTSCHER":h.typ==="pause"?"PAUSE":h.typ==="wechsel"?"→ STATION "+(h.nach+1):h.typ==="ablage"?"ABLAGE + RAST":SSP_WAHL_TEXT[h.typ]||h.typ.toUpperCase();
        const farbe=h.typ==="rutscher"?"#ff7a6b":h.typ==="pause"?"#9cc4ff":h.typ==="direkt"?"#8ee09b":h.typ==="wechsel"?"#eef1f7":h.typ==="durch"?"#ffd66b":"#cbd2de";
        etiketten.push({x:f.kopf.x,y:f.kopf.y-22,text,farbe,sk:imFokus?1.5:1,a:Math.min(1,(bis-tauB)/0.4)});
      }
    }
    for(const e of etiketten)sspEtikett(e.x,e.y,e.text,e.farbe,e.sk,e.a);
    sz.letzteFiguren=figuren.map(f=>({n:f.u.n,side:f.side,x:Math.round(f.x),y:Math.round(f.y),reihe:f.reihe}));
    teamFeierEffekte(side=>({x:HBI.SILO[side].x,y:HBI.SILO[side].y-120}));
    ctx.restore();

    // ---- fest ueber der Kamera: Uhr, Wertung, Belegung, Tafeln ----
    // Die Uhr steht oben in der Mitte (zwischen den Silos): unten laeuft der Weg zur Station 3. Waehrend der Tafeln ist sie weg.
    if(abschnitt==="schicht"){
      const bw=330, bx0=W/2-bw/2+14, bx1=W/2+bw/2-14, y=34; // nicht an die Oberkante: der App-Rahmen spiegelt die ersten ~32 px ueber der Leinwand
      hbiTafelKasten(W/2-bw/2,y,bw,46);
      hbiText("Schicht noch "+sspZeit(Math.ceil(sz.T-tauB-1e-9)),W/2,y+11,"#f2efe6",17);
      ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(bx0,y+21,bx1-bx0,5);
      ctx.fillStyle=tauB>=sz.T-10?"#e05a4e":"#d6ac36"; ctx.fillRect(bx0,y+21,(bx1-bx0)*Math.min(1,tauB/sz.T),5);
      hbiText(ghSchichtModus()==="solo"?"Solo-Duelle "+ghSchichtStand(done?Infinity:tauB).text+" · Slot gegen Slot nach Beitrag zum Silo":"Team-Score: Silo-kg",W/2,y+36,"#b9c0cd",12);
    }
    [0,1].forEach(side=>{
      const bel=[0,0,0]; figuren.filter(f=>f.side===side).forEach(f=>{ bel[f.z.wechsel?f.z.wechsel.nach:f.reihe]++; });
      const txt="S1 "+"●".repeat(bel[0])+"   S2 "+"●".repeat(bel[1])+"   S3 "+"●".repeat(bel[2]);
      hbiText(txt,side===0?14:W-14,H-12,farben[side],14,side===0?"left":"right");
    });
    const tafel=(zeilen,alpha)=>{
      const bw=W*0.52, bh=20+zeilen.length*20, bx=W/2-bw/2, by=20;
      ctx.save(); ctx.globalAlpha=alpha; hbiTafelKasten(bx,by,bw,bh); ctx.textAlign="center"; ctx.textBaseline="middle";
      zeilen.forEach((z,i)=>{ ctx.font=z.font||"600 14px 'Barlow Condensed',sans-serif"; ctx.fillStyle=z.farbe||"#dfe4ee"; ctx.fillText(z.text,W/2,by+20+i*20); });
      ctx.restore();
    };
    const ein=(p,rand)=>Math.max(0,Math.min(1,Math.min(p/rand,(1-p)/rand)));
    const kopfF="700 17px 'RaniraSeason',Georgia,serif";
    if(abschnitt==="auftakt"){
      tafel([{text:"SANDSACK-SCHICHT · "+sz.seiten[0].traeger.length+" GEGEN "+sz.seiten[1].traeger.length,font:kopfF,farbe:"#d6ac36"},
        {text:"Alle gleichzeitig an drei Stationen: 35 kg über 24 m, 80 kg über 16 m, 115 kg über 8 m und die Rampe."},
        {text:"Ablegen und rasten, durchpowern oder in die Hand geben. Jeder darf die Station wechseln."},
        {text:Math.round(sz.T)+" Sekunden. "+(ghSchichtModus()==="solo"?"Gewertet werden Solo-Duelle: Slot gegen Slot nach dem Beitrag zum Silo.":"Gewertet wird der Team-Score in Silo-kg."),farbe:"#aab2c0"}],ein(sz.t/SSP_AUFTAKT,0.12));
    } else if(abschnitt==="aufstellung"){
      const z=[{text:"STARTAUFSTELLUNG: die Stärksten an Station 3",font:kopfF,farbe:"#d6ac36"}];
      sz.seiten.forEach(S=>z.push({text:sspTeam(S.side)+": "+[2,1,0].map(s=>"S"+(s+1)+" "+(S.traeger.filter(x=>x.start===s).map(x=>sspName(x.u)).join(" & ")||"—")).join(" · "),farbe:farben[S.side]}));
      z.push({text:"Danach wählt jeder selbst, nach Gespür (Auffassungsgabe).",farbe:"#aab2c0"});
      tafel(z,ein((sz.t-SSP_AUFTAKT)/SSP_AUFSTELLUNG,0.1));
    } else if(abschnitt==="schluss"){
      const s=sz.sieger, p=(sz.t-sz.schlussVon)/SSP_SCHLUSS, gs=ghSchichtStand(Infinity);
      tafel([{text:s==null?"SCHICHTENDE: UNENTSCHIEDEN"+(gs.modus==="solo"?" · "+gs.text+" Duelle":""):"SCHICHTENDE: "+sspTeam(s).toUpperCase()+" GEWINNT"+(gs.modus==="solo"?" · "+gs.text+" Duelle":""),font:kopfF,farbe:s==null?"#e9edf5":farben[s]},
        {text:"Silo "+Math.round(stand.kg[0])+" : "+Math.round(stand.kg[1])+" kg  ·  Säcke "+stand.saecke[0]+" : "+stand.saecke[1]+"  ·  Arbeitswert "+Math.round(stand.aw[0])+" : "+Math.round(stand.aw[1])},
        {text:gs.modus==="solo"?"Solo-Duelle: Slot gegen Slot nach dem Beitrag zum Silo, Gleichstand = Remis.":"Team-Score: die tatsächlich transportierten Kilogramm.",farbe:"#aab2c0"}],Math.min(1,p/0.1));
    }
  }

  // ---------------- Hantel-Duell in derselben Halle ----------------
  function hbiPlattform(){
    const p=HBI.PLATT, {x,y,rx,ry,h}=p, o=[[x,y-ry-h],[x+rx,y-h],[x,y+ry-h],[x-rx,y-h]];
    hbiSchatten(x,y+10,rx*0.94,ry*0.9,0.36);
    hbiPoly(ctx,[[x-rx,y-h],[x,y+ry-h],[x,y+ry],[x-rx,y]],"#5a3c22","#241509",1.5);
    hbiPoly(ctx,[[x,y+ry-h],[x+rx,y-h],[x+rx,y],[x,y+ry]],"#432c18","#241509",1.5);
    hbiPoly(ctx,o,"#a57b4b","#2a1a0c",2);
    ctx.save(); hbiPoly(ctx,o); ctx.clip(); ctx.strokeStyle="rgba(60,34,14,.45)"; ctx.lineWidth=1.5;
    for(let i=-9;i<=9;i++){ const dx=i*rx/9; ctx.beginPath(); ctx.moveTo(x+dx-rx/2,y-h-ry/2); ctx.lineTo(x+dx+rx/2,y-h+ry/2); ctx.stroke(); }
    ctx.restore();
    const innen=(f)=>[[x,y-h-ry*f],[x+rx*f,y-h],[x,y-h+ry*f],[x-rx*f,y-h]];
    hbiPoly(ctx,innen(0.86),null,"rgba(196,52,40,.85)",4);
    hbiPoly(ctx,innen(0.52),"rgba(255,240,205,.10)","rgba(240,220,170,.5)",1.5);
    return y-h;
  }
  function hbiBaenke(aktivNr,farben,schilder,dinge){
    [0,1].forEach(side=>{
      const dirTeam=side===0?1:-1;
      const platz=(i)=>({x:hbiSpiegel(side,372-58*i),y:186+30*i});
      const bank=TEILNEHMER.filter(u=>u.side===side&&u.duellNr!==aktivNr).sort((p,q)=>(p.duellNr??0)-(q.duellNr??0));
      [1,3].forEach(i=>{ if(i<bank.length){ const p=platz(i); dinge.push({t:p.y-6,zeichne:()=>hbiStelle("bank",p.x-dirTeam*16,p.y-4,1.45,side===1,0.86)}); } });
      const klatschSeite=(letzterHebenZug&&letzterHebenZug.u.vizPhase==="antritt")?letzterHebenZug.u.side:null;
      const klatsch=klatschSeite===side?-Math.abs(Math.sin(buehneT*2*Math.PI*4.2))*3:0;
      bank.forEach((u,i)=>{
        const p=platz(i), h=teamFeierHaltung(u);
        dinge.push({t:p.y,zeichne:()=>{
          hbiSchatten(p.x,p.y,15,6,0.3);
          ctx.strokeStyle=farben[side]; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p.x,p.y,17,7,0,0,6.2832); ctx.stroke();
          hbiFigur(u,p.x,p.y+h.dy+klatsch,HBI.FIG*hbiTiefe(p.y),side===0?3:1,null,false);
        }});
        schilder.push({x:p.x,y:p.y+14,text:kernKuerzel(u),farbe:farben[side]});
      });
    });
  }
  // Lampen: stehen im Urteilsfeld (vor jeder Figur); die abweichende Lampe kippt 0,4 s spaeter.
  function hbiLampen(zug,x,y){
    let t0=hbiSt.lampe.get(zug); if(t0===undefined){ t0=running?buehneT:buehneT-1; hbiSt.lampe.set(zug,t0); }
    const gueltig=zug.r.gueltig, marge=zug.r.marge;
    let abweich=null;
    if(marge!=null){ if(gueltig&&marge<=0.15)abweich=2; else if(!gueltig&&marge>=-0.10)abweich=0; }
    const aktiv=abweich!=null&&buehneT-t0>=0.4;
    [-1,0,1].forEach((i,idx)=>{
      const lx=x+i*22, weiss=(aktiv&&idx===abweich)?!gueltig:gueltig;
      ctx.beginPath(); ctx.arc(lx,y,8,0,6.2832); ctx.fillStyle=weiss?"#f2ede0":"#c0392b"; ctx.fill(); ctx.lineWidth=1.5; ctx.strokeStyle="#111216"; ctx.stroke();
    });
    return aktiv;
  }

  function hbiKaestchen(u,x,y){
    const N=hebenVersucheAnzahl(), bw=19, bh=13, gk=2, gg=10, gw=N*bw+(N-1)*gk, x0=x-(gw*2+gg)/2;   // N Versuche je Uebung (2 oder 3)
    const istAktiv=letzterHebenZug&&letzterHebenZug.u===u, ph=istAktiv?(u.vizPhase||hebePhase(u)):null;
    const aufgeloest=!istAktiv||done||(ph!=="antritt"&&ph!=="zug");   // dieselbe Grenze wie hebenLampenIndex()
    const beste={reissen:-1,stossen:-1}, besteKg={reissen:-1,stossen:-1};
    for(let i=0;i<=Math.min(hebenLampenIndex(u),2*N-1);i++){ const r=u.runden[i]; if(!r||!r.gueltig)continue; if(r.kg>besteKg[r.uebung]){ besteKg[r.uebung]=r.kg; beste[r.uebung]=i; } }
    for(let i=0;i<2*N;i++){
      const bx=x0+(i<N?0:1)*(gw+gg)+(i%N)*(bw+gk), r=u.runden[i];
      const laufend=istAktiv&&i===u.aktuell&&!aufgeloest, enthuellt=i<=u.aktuell&&!laufend;
      const fill=!enthuellt&&!laufend?"rgba(20,20,26,.72)":laufend?"#4a4e59":r.gueltig?"#f2ede0":"#c0392b";
      ctx.fillStyle=fill; ctx.fillRect(bx,y,bw,bh); ctx.lineWidth=laufend?1.5:1; ctx.strokeStyle=laufend?"#e3e7ef":"rgba(255,255,255,.3)"; ctx.strokeRect(bx,y,bw,bh);
      if(enthuellt||laufend){ ctx.font="700 10px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle=(!laufend&&r.gueltig)?"#1b1d22":"#f2ede0"; ctx.fillText(String(sinclairAnzeige(r.kg,u.groesse)),bx+bw/2,y+bh/2+0.5); }
      if(beste[i<N?"reissen":"stossen"]===i){ ctx.lineWidth=2; ctx.strokeStyle="#f2d75a"; ctx.strokeRect(bx-1.5,y-1.5,bw+3,bh+3); }
    }
  }
  // Ton bei Phasenuebergang: dieselbe Folge wie in zeichneHeben() (46-05), damit die alte und die neue Ansicht gleich klingen.
  function hbiTon(zug){
    if(!zug)return;
    const jetzt=zug.u.vizPhase||hebePhase(zug.u);
    if(jetzt===zug._tonPhase)return;
    if(jetzt==="hoch"&&zug._tonPhase==="zug"){ sfx("gewichtheben","gueltig"); sfx("gewichtheben","stange_hoch"); sfx("gewichtheben","ausbruch"); }
    if(jetzt==="ablage"&&zug._tonPhase==="zug"){ sfx("gewichtheben","ungueltig"); sfx("gewichtheben","scheiben_fall"); sfx("gewichtheben","raunen"); }
    if(jetzt==="abwurf"&&zug._tonPhase!=="abwurf"){ sfx("gewichtheben","ungueltig"); sfx("gewichtheben","scheiben_fall"); }
    if(jetzt==="antritt"&&zug._tonPhase!=="antritt"){
      sfx("gewichtheben","klatschen");
      setTimeout(()=>{try{sfx("gewichtheben","klatschen",0.5);}catch(e){}},220);
      setTimeout(()=>{try{sfx("gewichtheben","klatschen",0.6);}catch(e){}},370);
    }
    zug._tonPhase=jetzt;
  }

  // ---------------- Hantel-Duell: ein Versuch nach dem anderen (29.12.) ----------------
  // Vorher (wer, wie schwer, was auf dem Spiel steht), Versuch (Muehe und Zittern aus der Chance), Nachher (Ergebnis mit dem
  // Grund aus der Rechnung). Der Heber steht allein in der Mitte, die Kamera ist auf ihm; der Gegner wartet daneben. Reine Anzeige.
  const hbiVor=(u)=>u.n.split(" ")[0];
  const hbiUebung=(r)=>r.uebung==="reissen"?"Reißen":"Stoßen";
  function hbiLastWort(p){ return p>=0.8?"Sichere Last":p>=0.6?"Fordernde Last":"Grenzversuch"; }
  // Warum: aus der Rechnung, in denselben Stufen wie die Ansage (hbiLastWort), ohne die Prozentzahl zu wiederholen.
  function hbiWarumText(r){
    if(r.vm)return "Verletzung beim Versuch: "+r.vm.name;
    if(r.verletzt)return "beim Versuch verletzt";
    const g=hebenWarum.get(r); if(!g)return "";
    const stufe=g.p>=0.8?0:g.p>=0.6?1:2, wo=r.scheiterOrt?" beim "+r.scheiterOrt:"";
    if(r.gueltig){
      if(r.marge<0.1)return "haarscharf gehoben";
      return ["sichere Last, sauber gehoben","fordernde Last gemeistert","Grenzversuch geschafft"][stufe];
    }
    if(r.marge>-0.1)return "knapp verfehlt"+wo;
    return ["sichere Last verpatzt","fordernde Last nicht geschafft","Grenzversuch gescheitert"][stufe]+wo;
  }
  // Was der Versuch bedeutet, VOR dem Urteil (Wertung = umgerechnet auf das Koerpergewicht, Summe aus bestem Reissen und Stossen).
  function hbiEinsatzText(u,r,e){
    const g=e.g; if(!g)return "";
    const teile=[];
    if(e.gegner<=0)teile.push("Klappt es, legt "+hbiVor(u)+" "+e.neu+" Punkte vor");
    else if(e.neu>e.gegner)teile.push("Klappt es, führt "+hbiVor(u)+" mit "+e.neu+" : "+e.gegner);
    else if(e.neu===e.gegner)teile.push("Klappt es, herrscht Gleichstand mit "+e.neu+" Punkten");
    else teile.push("Klappt es, sind es "+e.neu+" Punkte und "+hbiVor(g)+" bleibt vorn ("+e.gegner+")");
    if(e.nullDroht)teile.push("Fehlversuch = Nullwertung");
    else if(r.kuehn)teile.push("kühn: mehr als nötig");
    else if(r.ansageAlt!=null)teile.push("Ansage geändert von "+sinclairAnzeige(r.ansageAlt,u.groesse)+" kg");
    else if(e.letzter)teile.push("letzter Versuch im "+hbiUebung(r));
    return teile.join(" · ");
  }
  function hbiEinpassen(txt,px,maxw,schrift){ ctx.font="700 "+px+"px "+(schrift||"'Barlow Condensed',sans-serif"); const w=ctx.measureText(txt).width; return w>maxw?Math.max(10,Math.floor(px*maxw/w)):px; }
  const HBI_SERIF="'RaniraSeason',Georgia,serif";
  function hbiZeile(txt,x,y,farbe,px,maxw,schrift){ hbiText(txt,x,y,farbe,hbiEinpassen(txt,px,maxw,schrift),"center",schrift); }

  // Kopftafel: wer ist dran, welches Gewicht, was steht auf dem Spiel.
  function hbiKopftafel(zug,a,b,aktivNr,gesamt,farben){
    const cx=HBI.CX, w=Math.min(680,W-2*Math.max(SEITEN_RAND_R||0,0)-20), x=cx-w/2, y=6;
    if(!zug){ hbiTafelKasten(x,y,w,44); hbiZeile("Duell 1 von "+gesamt+": "+a.n+" gegen "+b.n,cx,y+22,"#f2ede0",20,w-20,HBI_SERIF); return; }
    const u=zug.u, r=zug.r, k=hebenTaktVon(u), gr=hebenWarum.get(r);
    hbiTafelKasten(x,y,w,86,farben[u.side]);
    hbiZeile("Duell "+(aktivNr+1)+" von "+gesamt+"  ·  "+hbiUebung(r)+", "+r.versuch+". von "+hebenVersucheAnzahl()+" Versuchen"+(gr?"  ·  "+hbiLastWort(gr.p)+" (Chance "+Math.round(gr.p*100)+" %)":""),cx,y+14,"#c7ccd6",14,w-20);
    hbiZeile(u.n+" versucht "+sinclairAnzeige(r.kg,u.groesse)+" kg",cx,y+42,farben[u.side],31,w-24,HBI_SERIF);
    hbiZeile(k?hbiEinsatzText(u,r,k.e):"",cx,y+70,"#f2c34d",17,w-20);
  }
  // Ergebnisfeld neben dem Heber, erst mit dem Urteil.
  function hbiUrteilFeld(zug,x,y){
    const r=zug.r, u=zug.u, k=hebenTaktVon(u), farbe=r.gueltig?"#8ee09b":"#ff7a6b", w=290;
    hbiTafelKasten(x-w/2,y-66,w,k&&k.e.g?122:102,farbe);
    const uneins=hbiLampen(zug,x,y-52);
    hbiZeile(r.gueltig?"✓ GÜLTIG":"✗ UNGÜLTIG",x,y-22,farbe,30,w-16,HBI_SERIF);
    hbiZeile(hbiWarumText(r),x,y+8,"#f2ede0",15,w-16);
    hbiZeile(uneins?(r.gueltig?"knapp gültig: Kampfrichter uneins":"so knapp ungültig: Kampfrichter uneins"):r.punktesieg?"★ Punktesieg: kühner Versuch geglückt":r.gueltig?sinclairAnzeige(r.kg,u.groesse)+" kg stehen":"die Last bleibt liegen",x,y+28,"#b9c0cd",14,w-16);
    if(k&&k.e.g){
      const e=k.e, neu=r.gueltig?e.neu:e.alt, g=e.g, fertig=u.aktuell>=u.runden.length-1&&g.aktuell>=g.runden.length-1;
      const stand=hbiVor(u)+" "+neu+" : "+e.gegner+" "+hbiVor(g);
      hbiZeile(fertig?(u.duellGewonnen?"Duell an "+hbiVor(u):g.duellGewonnen?"Duell an "+hbiVor(g):"Duell unentschieden")+"  ·  "+stand:"Stand: "+stand,x,y+46,"#f2c34d",15,w-16);
    }
  }
  // Untere Karten: beide Heber mit gehobenem Gewicht, Wertung und ihren Versuchen.
  function hbiHeberKarte(u,x,y,w,farben,dran){
    hbiTafelKasten(x,y,w,70,dran?farben[u.side]:"rgba(255,255,255,.18)");
    hbiZeile(u.n+(dran?"  ·  am Zug":"  ·  wartet"),x+w/2,y+12,farben[u.side],17,w-12,HBI_SERIF);
    const R=bestBisher(u,"reissen"), S=bestBisher(u,"stossen"), kg=(v)=>v?sinclairAnzeige(v,u.groesse)+" kg":"—";
    hbiZeile("Reißen "+kg(R)+"  ·  Stoßen "+kg(S)+"  ·  Wertung "+Math.round(R+S),x+w/2,y+32,"#dfe4ee",14,w-12);
    hbiKaestchen(u,x+w/2,y+46);
  }

  // Sichtbare Ober- und Unterkante der Figur ueber bzw. unter ihrem Fusspunkt (einmal je Figur aus den Bildpunkten gelesen).
  const hbiMassSpeicher=new WeakMap();
  function hbiMass(u){
    let m=hbiMassSpeicher.get(u); if(m)return m;
    const c=document.createElement("canvas"); c.width=360; c.height=420;
    const g=c.getContext("2d",{willReadFrequently:true}); g.imageSmoothingEnabled=false;
    hbiMitFeldern(u,hbiSetz(u.side===0?3:1,{vizOhneMarke:true}),()=>{
      g.translate(180,320); g.scale(1.55,1.55); zeichneSprite(g,u,0,-19,false); });
    const d=g.getImageData(0,0,c.width,c.height).data; let oben=-1, unten=-1;
    for(let y=0;y<c.height;y++){ let n=0; for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>230)n++; if(n>3){ if(oben<0)oben=y; unten=y; } }
    if(oben<0)return {oben:110,schwebt:0,leer:true};
    m={oben:320-oben, schwebt:Math.max(0,320-unten-6)}; hbiMassSpeicher.set(u,m); return m;
  }

  function hbiHantelBild(art,farben,kurz){
    const aktivNr=letzterHebenZug?.u.duellNr??0;
    const a=TEILNEHMER.find(u=>u.side===0&&u.duellNr===aktivNr), b=TEILNEHMER.find(u=>u.side===1&&u.duellNr===aktivNr);
    const gesamt=Math.max(0,...TEILNEHMER.map(u=>(u.duellNr??-1)+1));
    if(!a||!b)return;
    const zug=letzterHebenZug;
    teamFeierFarbenLesen();
    const u=zug?zug.u:a, gegner=u===a?b:a;
    const ph=zug?(u.vizPhase||hebePhase(u)):null, Z=hebenZeiten(u,art.rundenDauer||1);
    const gezeigt=!!zug&&(done||(ph!=="antritt"&&ph!=="zug"));
    // Kamera: auf dem Heber; bei wichtigen Versuchen etwas naeher.
    const takt=zug?hebenTaktVon(u):null, deck=HBI.PLATT.y-HBI.PLATT.h;
    const zielZ=takt&&takt.wichtig?1.5:1.38, dt=hbiSt.letzteT==null?1:buehneT-hbiSt.letzteT;
    const sanft=!running||dt<0||dt>0.5?1:1-Math.exp(-6*dt);
    hbiSt.kz=(hbiSt.kz||zielZ)+(zielZ-(hbiSt.kz||zielZ))*sanft; hbiSt.letzteT=buehneT;
    const mitteY=H/2+4, fussY=deck+6, ky=H-76, mass=hbiMass(u);
    // Platz zwischen Kopftafel (bis 92) und Karten: Figur samt Hantel ueber dem Kopf muss hineinpassen.
    const hoch=mass.oben+52, z=Math.min(hbiSt.kz,(ky-28-98)/(hoch+22));
    const cy=Math.max(fussY+22-(ky-6-mitteY)/z, Math.min(deck-48, fussY-hoch+(mitteY-98)/z));
    ctx.save();
    ctx.translate(HBI.CX,mitteY); ctx.scale(z,z); ctx.translate(-HBI.CX,-cy);
    const bake=hbiHalle(farben,kurz); ctx.drawImage(bake.c,-bake.M,-bake.M);
    const wippe=ph==="antritt"?Math.abs(Math.sin(buehneT*2*Math.PI*4.2))*3:ph==="hoch"?Math.max(0,Math.sin(Math.min(1,(u.vizPhaseT||0)/0.30)*Math.PI))*6
      :(ph==="ablage"&&zug&&!zug.r.gueltig)?-Math.max(0,1-(u.vizPhaseT||0)/0.35)*4:0;
    hbiPublikum(-wippe);
    hbiPlattform();
    const schilder=[], dinge=[];
    hbiBaenke(aktivNr,farben,schilder,dinge);
    dinge.push({t:HBI.PLATT.y+80,zeichne:()=>{ const x=HBI.CX-200, y=HBI.PLATT.y+62; hbiSchatten(x,y,22,8,0.3); hbiPoly(ctx,[[x-18,y-14],[x,y-22],[x+18,y-14],[x,y-6]],"#f1eee4","#8f8a78",1); hbiPoly(ctx,[[x-18,y-14],[x,y-6],[x,y+4],[x-18,y-4]],"#c9c4b4","#8f8a78",1); hbiPoly(ctx,[[x,y-6],[x+18,y-14],[x+18,y-4],[x,y+4]],"#ded9ca","#8f8a78",1); }});
    dinge.sort((p,q)=>p.t-q.t); for(const d of dinge)d.zeichne();
    // Der Gegner wartet hinten an seiner Seite der Plattform.
    const gx=HBI.CX+(gegner.side===0?-1:1)*168, gy=fussY-24;
    hbiSchatten(gx,gy,18,7,0.3);
    ctx.save(); ctx.globalAlpha=0.8; hbiFigur(gegner,gx,gy,1.15,gegner.side===0?3:1,{vizOhneMarke:true},false); ctx.restore();
    // Der Heber am Zug: tritt beim Aufruf an die Hantel, zittert im Versuch je nach Muehe.
    const dir=u.side===0?1:-1;
    let x=HBI.CX, zx=0;
    if(ph==="antritt"){ const q=Math.max(0,Math.min(1,(u.vizPhaseT||0)/(Z.antritt*0.6||1))); x=HBI.CX-dir*56*(1-sspGlatt(q)); }
    const muehe=zug?hbiMuehe(zug.r):0;
    if(zug&&running&&(ph==="zug"||ph==="hoch"))zx=Math.sin(jetztMs()/1000*2*Math.PI*13)*muehe*(ph==="hoch"?2.4:3.4);
    ctx.save(); ctx.strokeStyle=farben[u.side]; ctx.lineWidth=3.5; ctx.beginPath(); ctx.ellipse(x,fussY,38,15,0,0,6.2832); ctx.stroke(); ctx.restore();
    hbiSchatten(x,fussY,28,10,0.3);
    const zwSoFar=bestBisher(u,"reissen")+bestBisher(u,"stossen");
    const extra={_vizKg:zug?zug.r.kg:zwSoFar};
    // Figuren, deren Bild ueber dem Boden schwebt, auf den Boden stellen; Hantel liegt knapp ueber der Fusslinie.
    const figY=fussY+(mass.schwebt>12?mass.schwebt:0), T0=ctx.getTransform();
    hbiSt.boden=T0.d*(fussY-15)+T0.b*x+T0.f;
    hbiSt.stange=hbiStange(u,zug,art);
    extra.vizOhneMarke=hbiSt.stange.anteil<0.3;
    let pose=null;
    if(zug&&zug.r.vm&&ph!=="antritt"&&ph!=="zug"){
      if(zug._vmT==null)zug._vmT=buehneT;
      const al=buehneT-zug._vmT; pose=zug.r.vm.raus?(al<VM_POSE.fall?vmPoseAlter(al):{winkel:VM_POSE.winkel,hoehe:1}):vmPoseAlter(Math.min(al,VM_POSE.ende-0.01));
    }
    ctx.save(); if(pose){ ctx.translate(x,fussY); ctx.rotate((u.side===0?-1:1)*pose.winkel); ctx.scale(1,pose.hoehe); ctx.translate(-x,-fussY); }
    const kopf=hbiFigur(u,x+zx,figY,1.55,u.side===0?3:1,extra,!pose);
    ctx.restore();
    if(pose){ hbiSt.stange={anteil:0.9,neigung:0.25}; hbiHantelMalen(ctx,x+dir*26,kopf.y+8,1.4,u.side===0?3:1,null,zug.r.kg); }
    hbiSt.boden=null;
    // Schweiss und Kraftstriche, je muehevoller der Versuch
    if(zug&&(ph==="zug"||ph==="hoch")&&muehe>0.3){
      ctx.save(); ctx.strokeStyle="rgba(190,225,255,.95)"; ctx.lineWidth=2;
      for(let i=0;i<Math.round(2+muehe*4);i++){ const k=((buehneT*3+i*0.31)%1), sx=(i%2?1:-1)*(20+i*3+k*12), sy=kopf.y+14+(i%3)*9+k*10;
        ctx.globalAlpha=1-k; ctx.beginPath(); ctx.moveTo(x+sx,sy); ctx.lineTo(x+sx+(sx>0?5:-5),sy+3); ctx.stroke(); }
      ctx.restore();
    }
    if(zug&&ph==="antritt"){
      const q=Math.max(0,Math.min(1,(u.vizPhaseT||0)/(Z.antritt||1)));
      ctx.save(); for(let i=0;i<3;i++){ const pt=Math.min(1,q*1.6-0.4-i*0.14); if(pt<=0)continue; ctx.globalAlpha=Math.max(0,(1-pt)*0.6); ctx.fillStyle="#f1eee4"; ctx.beginPath(); ctx.arc(x+(i-1)*12,fussY-46-pt*22,5+pt*11,0,6.2832); ctx.fill(); } ctx.restore();
    }
    hbiText(hbiVor(u),x,fussY+22,farben[u.side],15);
    hbiText(hbiVor(gegner),gx,gy+16,farben[gegner.side],11);
    feldIsoSchilder(schilder);
    teamFeierEffekte(s=>({x:hbiSpiegel(s,480),y:200}));
    ctx.restore();
    hbiTon(zug);
    // ---- Tafeln in Bildschirm-Koordinaten ----
    hbiKopftafel(zug,a,b,aktivNr,gesamt,farben);
    if(zug&&gezeigt)hbiUrteilFeld(zug,HBI.CX-dir*268,H*0.49);
    const kw=318;
    hbiHeberKarte(a,HBI.CX-kw-8,ky,kw,farben,!done&&u===a);
    hbiHeberKarte(b,HBI.CX+8,ky,kw,farben,!done&&u===b);
    if(done)hbiZeile("Wettkampf beendet",HBI.CX,ky-14,"#f2c34d",18,300);
  }

  // ---------------- Das Bild ----------------
  function hebenIsoZeichnen(){
    hbiBilderStart();
    if(!hebenPublikumAn){ tonLoopStart("gewichtheben"); hebenPublikumAn=true; }
    const art=BB();
    const farben=[css("--home")||"#f2a03d",css("--away")||"#45b0c9"];
    const kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#0d0c10"; ctx.fillRect(0,0,W,H);
    if(SANDSACK_PAR_SZENE)hbiSchichtBild(art,farben,kurz);
    else { hbiHantelBild(art,farben,kurz); if(cv.dataset)cv.dataset.duellTafel="1"; }
    ctx.restore();
  }
  function sondenHebenIso(){ return {
    hebenBild:(m)=>{ const vorher=hbiWunsch; hbiWunsch=m==="iso"||m==="alt"?m:null; if(istBuehne(disc)&&!running)draw(); return vorher; },
    hebenIsoStand:()=>{ if(!hebenIsoAktiv()||!TEILNEHMER.length)return null;
      if(SEIL)return {modus:"seil",t:SEIL.t,T:SEIL.T,fertig:!!SEIL.fertig,done,ereignisse:SEIL.ereignisse};
      const sz=SANDSACK_PAR_SZENE;
      if(sz)return {modus:"schicht",t:sz.t,abschnitt:sspAbschnitt(sz),tau:sspTau(sz),stand:sspStand(),fertig:!!sz.fertig,done};
      const zug=letzterHebenZug;
      return {modus:"hantel",duell:zug?zug.u.duellNr:0,phase:zug?zug.u.vizPhase:null,uebung:zug?zug.r.uebung:null,versuch:zug?zug.r.versuch:0,gueltig:zug?zug.r.gueltig:null,done,buehneT};
    }
  }; }
  // </hash-aus>
