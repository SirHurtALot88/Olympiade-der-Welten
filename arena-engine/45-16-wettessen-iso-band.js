  // <hash-aus> WETTESSEN ISO „DAS BAND“ (22.12.): reine Anzeige, kein rr(), kein Feld an Teilnehmern (nur WeakMaps und modulweite Zustaende); die Wertung steht in bauBuehne() fest.
  // ==================== WETTESSEN: DIE ISOMETRISCHE FESTHALLE MIT DEM BAND ====================
  // Vorlage: docs/design/wettessen-varianten-15-12.md, Variante B (Chris 15.12.), Mockup public/mockups/wettessen-varianten-15-12.html.
  // Gezeigt wird nur, was wettessenMauerRunden() wirklich rechnet (Teller je Minute, Pause, Mauer, Haltung).
  //
  // SCHALTER: Standard ist diese Ansicht (seit 22.12.). `?wettessenAnsicht=alt` in der Adresse holt die alte Reihe
  // (zeichneWettessen, 45-15) zurueck, `?wettessenAnsicht=iso` wieder die neue; die Wahl bleibt im Browser (localStorage).
  // Keine Spielregel, kein Stempel.
  //
  // WELT in Metern: die Tafel laeuft laengs x (im Bild von links oben nach rechts unten), Heim sitzt hinten (y<0), Gast vorn
  // (y>0), jedes Paar direkt gegenueber. In der Mitte das Band.
  const WI=Object.freeze({ABSTAND:1.55,RAND:0.75,HALB:0.72,SITZ:1.2,HOCH:0.6,HOCKER:0.3,WAND:1.5,WAND_Y:-4.4,WAND_X:3.4,
    BILD:Object.freeze({x0:236,x1:1004,y0:54,y1:418}),LINKS:105,TMAX:140,FIGH:1.3,FIGB:0.86,PUNKTE_JE_TELLER:36,TELLER_Y:0.54});   // FIGH/FIGB: Riesen nur im Bild auf diese Meter verkleinert, sonst verdecken sie die Nachbarn
  const WI_SPEICHER="wettessenAnsicht";
  let wiAn=(()=>{ try{
      const q=(typeof location!=="undefined"&&location.search)?new URLSearchParams(location.search).get(WI_SPEICHER):null;
      if(q==="iso"||q==="alt")localStorage.setItem(WI_SPEICHER,q);
      return (q||localStorage.getItem(WI_SPEICHER))!=="alt";
    }catch(e){ return true; } })();
  const wettessenIsoAktiv=()=>wiAn&&disc==="wettessen";
  const wiSt={bilder:Object.create(null),gestartet:false,fertig:0,gesamt:0,bake:null,schluessel:"",mass:new WeakMap(),sicht:new WeakMap(),flaeche:null};
  const WI_BILDER=Object.freeze({
    boden:"../sprites/arena/boden_pflaster.png", stein:"../sprites/arena/tdm/stein_oben.png", holz:"../sprites/arena/bruecke_wackel_heil.png",
    pub_a:"../sprites/arena/publikum/tafel/bank_sitz.png", pub_ja:"../sprites/arena/publikum/tafel/bank_jubel.png",
    fackel:"../sprites/arena/fackel.png", eimer:"../sprites/arena/wettessen/wettessen-eimer.png", flaschen:"../sprites/arena/wettessen/wettessen-flaschen.png",
    wimpel:"../sprites/arena/wettessen/wettessen-wimpelkette.png", schild:"../sprites/arena/wettessen/menueschild.png",
    ...Object.fromEntries(["wurst","wings","pfannkuchen","chili","austern","ramen","pudding"].flatMap(n=>[0,1,2,3].map(i=>[n+i,"../sprites/arena/wettessen/stufen/"+n+"-"+i+".png"])))});
  function wiBilderStart(){
    if(wiSt.gestartet)return; wiSt.gestartet=true;
    for(const n of Object.keys(WI_BILDER)){
      const im=engineBild(WI_BILDER[n]); wiSt.bilder[n]=im; wiSt.gesamt++;
      const fertig=()=>{ wiSt.fertig++; wiSt.bake=null; if(wiSt.fertig>=wiSt.gesamt){ try{ if(!running)draw(); }catch(e){} } };
      if(im.complete&&im.naturalWidth>0)fertig(); else { im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  const wiBild=(n)=>{ const im=wiSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // ---------------- Kamera: die ganze Tafel zwischen die Kartenspalten der Seite einpassen ----------------
  function wiLage(){
    const paare=wettessenPaare(), n=paare.length; if(!n)return null;
    const L=(n-1)*WI.ABSTAND+2*WI.RAND, halbX=(n-1)*WI.ABSTAND/2, B=WI.BILD;
    // Breite: aeusserste Sitze (+- SITZ quer), Hoehe: Kopf hinten bis Namensschild vorn.
    const breitM=halbX+WI.SITZ+0.55, hochT=(halbX+0.55)*0.5+1.75;
    const T=Math.min(WI.TMAX,(B.x1-B.x0)/breitM,(B.y1-B.y0-38)/hochT);
    const ex=W/2-WI.LINKS, ey=B.y0+10+(B.y1-B.y0-38-hochT*T)/2+((halbX+WI.SITZ)*0.25+1.25)*T;
    return {paare,n,L,halbX,T,ex,ey,fig:T*0.0178};
  }
  const wiP=(k,x,y,z)=>[k.ex+k.T*0.5*(x-y), k.ey+k.T*0.25*(x+y)-(z||0)*k.T];
  const wiSitzX=(k,i)=>i*WI.ABSTAND-k.halbX;

  // ---------------- Gebackene Halle: Boden, Teppich, zwei Waende, Publikum ----------------
  function wiBacken(k,farben,jubelt){
    const f=(typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1;
    const c=document.createElement("canvas"); c.width=Math.round(W*f); c.height=Math.round(H*f);
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false; g.setTransform(f,0,0,f,0,0);
    const T=k.T, pt=(x,y,z)=>wiP(k,x,y,z);
    const poly=(pts,fill,stroke,lw)=>{ g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1.5; g.stroke(); } };
    const boden=(fn)=>{ g.save(); g.setTransform(f*T*0.5,f*T*0.25,-f*T*0.5,f*T*0.25,f*k.ex,f*k.ey); fn(); g.restore(); };   // Ebene (x,y) in Metern
    const muster=(im,breite,x0,y0,w,h)=>{ if(!im)return false; g.save(); const s=breite/im.naturalWidth; g.translate(x0,y0); g.scale(s,s); g.fillStyle=g.createPattern(im,"repeat"); g.fillRect(0,0,w/s,h/s); g.restore(); return true; };
    g.fillStyle="#140c09"; g.fillRect(0,0,W,H);
    const wx=-(k.halbX+WI.WAND_X), wy=WI.WAND_Y, weit=26;
    boden(()=>{
      g.fillStyle="#6a4a30"; g.fillRect(wx,wy,weit,weit);
      muster(wiBild("boden"),1.6,wx,wy,weit,weit);
      g.fillStyle="rgba(48,18,6,.50)"; g.fillRect(wx,wy,weit,weit);
      const rx=k.L/2+0.7, ry=2.0;                                   // Teppich unter Tafel und Hockern
      g.fillStyle="rgba(100,22,24,.92)"; g.fillRect(-rx,-ry,2*rx,2*ry);
      g.strokeStyle="#d9a94a"; g.lineWidth=0.08; g.strokeRect(-rx+0.12,-ry+0.12,2*rx-0.24,2*ry-0.24);
      g.strokeStyle="rgba(217,169,74,.45)"; g.lineWidth=0.03; g.strokeRect(-rx+0.3,-ry+0.3,2*rx-0.6,2*ry-0.6);
      const gr=g.createRadialGradient(0,0,0.5,0,0,8); gr.addColorStop(0,"rgba(255,206,130,.20)"); gr.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=gr; g.fillRect(-8,-8,16,16);
    });
    // Zwei Rueckwaende (Ecke links hinter der Tafel)
    const wand=(von,bis,farbe)=>{
      const a=pt(von[0],von[1],0), b=pt(bis[0],bis[1],0), a1=pt(von[0],von[1],WI.WAND), b1=pt(bis[0],bis[1],WI.WAND);
      poly([a,b,b1,a1],"#3a241c");
      const stein=wiBild("stein");
      if(stein){ g.save(); g.beginPath(); [a,b,b1,a1].forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.clip();
        const len=Math.hypot(bis[0]-von[0],bis[1]-von[1]), ux=(b[0]-a[0])/len, uy=(b[1]-a[1])/len;
        g.setTransform(f*ux,f*uy,0,-f*T,f*a[0],f*a[1]); muster(stein,3.4*T/1,0,0,len,WI.WAND); g.restore(); }
      poly([a,b,b1,a1],farbe);
      poly([a1,b1,pt(bis[0],bis[1],WI.WAND+0.1),pt(von[0],von[1],WI.WAND+0.1)],"#6a4526","#1d1007",1);
      poly([a,b,pt(bis[0],bis[1],0.14),pt(von[0],von[1],0.14)],"#2a190f");
    };
    wand([wx,wy],[wx+weit,wy],"rgba(26,10,8,.45)");
    wand([wx,wy],[wx,wy+weit],"rgba(8,4,3,.62)");
    // Banner in den Vereinsfarben, Wimpel
    const banner=(x,y,laengs,farbe)=>{ const d=(o,z)=>laengs?pt(x+o,y,z):pt(x,y+o,z);
      poly([d(0,1.34),d(0.7,1.34),d(0.7,0.52),d(0.35,0.36),d(0,0.52)],farbe,"#1d1007",1.5);
      const m=d(0.35,0.92); g.fillStyle="rgba(255,246,224,.55)"; g.beginPath(); g.arc(m[0],m[1],T*0.09,0,6.2832); g.fill(); };
    for(const x of [wx+1.0,wx+4.6,wx+8.2,wx+11.8]){ banner(x,wy,true,farben[x<wx+6?0:1]); }
    for(const y of [wy+1.4,wy+4.4]){ banner(wx,y,false,farben[0]); }
    const wim=wiBild("wimpel");
    if(wim)for(let x=wx+2.2;x<wx+14;x+=3.6){ const p=pt(x,wy,1.42), w=T*1.5; g.drawImage(wim,p[0]-w/2,p[1]-w*0.06,w,w*wim.naturalHeight/wim.naturalWidth); }
    // Publikum hinter einem Gelaender vor den Waenden
    // Jede Gruppe aus der Fan-Mischung, abwechselnd a/b; bei einem echten Punkt (leerer Teller) stehen sie auf und jubeln. Jede
    // dritte Gruppe haelt eine Fahne in der Vereinsfarbe ihrer Seite.
    const reihe=(punkt,von,bis,schritt,saat)=>{ for(let s=von,i=0;s<bis;s+=schritt,i++){
      const im=publikumBank(wiBild(jubelt&&kernHash(i,saat,11)<0.75?"pub_ja":"pub_a"),i*3+saat*5); if(!im)continue;
      const p=punkt(s+kernHash(i,saat,7)*0.4), w=T*1.25, h=w*im.naturalHeight/im.naturalWidth;
      if((i+saat)%3===0){ const fx=p[0]+w*0.3, fy=p[1]-h*0.55, o=fy-T*0.6;
        g.strokeStyle="#2a190f"; g.lineWidth=Math.max(1.5,T*0.03); g.beginPath(); g.moveTo(fx,fy); g.lineTo(fx,o); g.stroke();
        g.fillStyle=farben[saat===1?0:1]; g.beginPath(); g.moveTo(fx,o); g.lineTo(fx+T*0.34,o+T*0.09); g.lineTo(fx,o+T*0.2); g.closePath(); g.fill(); }
      g.save(); g.globalAlpha=0.88; g.drawImage(im,p[0]-w/2,p[1]-h-(jubelt?T*0.04:0),w,h); g.restore();
    } };
    reihe((s)=>pt(s,wy+0.55,0.06),wx+1.6,wx+16,2.3,1);
    reihe((s)=>pt(wx+0.55,s,0.06),wy+2.0,wy+11,2.3,2);
    const zaun=(a,b)=>{ const len=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.max(2,Math.round(len/1.3));
      g.strokeStyle="#5b3a20"; g.lineWidth=Math.max(2,T*0.045); g.lineCap="round";
      for(let i=0;i<=n;i++){ const x=a[0]+(b[0]-a[0])*i/n, y=a[1]+(b[1]-a[1])*i/n, u=pt(x,y,0), o=pt(x,y,0.3); g.beginPath(); g.moveTo(u[0],u[1]); g.lineTo(o[0],o[1]); g.stroke(); }
      const p=pt(a[0],a[1],0.3), q=pt(b[0],b[1],0.3); g.beginPath(); g.moveTo(p[0],p[1]); g.lineTo(q[0],q[1]); g.stroke(); };
    zaun([wx+0.95,wy+0.95],[wx+16,wy+0.95]); zaun([wx+0.95,wy+0.95],[wx+0.95,wy+11]);
    // Randdunkel
    const vg=g.createRadialGradient(W/2,H*0.55,H*0.45,W/2,H*0.55,W*0.62); vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,.55)");
    g.fillStyle=vg; g.fillRect(0,0,W,H);
    return c;
  }

  // ---------------- Figuren ----------------
  // Masse der Figur (Kopf und Fuss relativ zum Zeichenpunkt), einmal je Teilnehmer und Blick aus der Silhouette gemessen.
  function wiMass(u,sicht){
    let m=wiSt.mass.get(u); if(m)return m;
    m={oben:-60,unten:-3,breit:36};
    try{
      if(!wiSt.flaeche){ const c=document.createElement("canvas"); c.width=200; c.height=200; wiSt.flaeche=c.getContext("2d",{willReadFrequently:true}); }
      const g=wiSt.flaeche; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,200,200); g.imageSmoothingEnabled=false; g.translate(100,150);
      zeichneSprite(g,sicht,0,-19,true);
      const d=g.getImageData(0,0,200,200).data; let o=-1,un=-1;
      for(let y=0;y<200;y++){ let n=0; for(let x=60;x<140;x++)if(d[(y*200+x)*4+3]>200)n++; if(n>3){ if(o<0)o=y; un=y; } }
      let l=200,r=0; for(let x=0;x<200;x++){ let n=0; for(let y=0;y<200;y++)if(d[(y*200+x)*4+3]>200)n++; if(n>3){ if(x<l)l=x; r=x; } }
      // Erst merken, wenn der Figuren-Satz wirklich geladen ist, sonst misst man den Ersatz-Koerper dauerhaft.
      if(o>=0){ m={oben:o-150,unten:un-150,breit:Math.max(1,r-l+1)}; if(pixelFigurBereit(u.n))wiSt.mass.set(u,m); }
    }catch(e){}
    return m;
  }
  // Sicht-Objekt: Blick ueber den Tisch (hinten nach Suedwesten, vorn nach Nordosten). Nie ein Feld am Teilnehmer.
  function wiSicht(u,vorn){
    let s=wiSt.sicht.get(u); if(!s){ s=Object.create(u); wiSt.sicht.set(u,s); }
    s.vx=0; s.vy=0; s.lunge=0; s.vizAniPhase=null; s.vizArt=null; s.vizJubel=u.vizJubel;
    s.vizBlick=vorn?3:1; s.vizBlick8=vorn?7:3;
    return s;
  }
  function wiHocker(k,x,y){
    const p=wiP(k,x,y,0), q=wiP(k,x,y,WI.HOCKER), r=k.T*0.2;
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],r*1.35,r*0.68,0,0,6.2832); ctx.fill();
    ctx.fillStyle="#4a2e18"; ctx.fillRect(q[0]-r*0.75,q[1],r*1.5,p[1]-q[1]);
    ctx.fillStyle="#8a5b2e"; ctx.strokeStyle="#2a1a0c"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(q[0],q[1],r,r*0.5,0,0,6.2832); ctx.fill(); ctx.stroke();
  }
  // ---------------- Die Aktion der laufenden Minute (nur aus u.runden gelesen) ----------------
  // f = derselbe Minutenfortschritt, mit dem wettessenAnzeigeSumme() die Zahl hochzaehlt. Gelungen: Teller vom Band zum Mund
  // (hoechstens vier sichtbare Griffe). Pause ("muss kurz pausieren"): der Teller zieht vorbei, der Esser lehnt sich zurueck.
  function wiAktion(u,i,art){
    const r=(!done&&u.runden&&u.aktuell>=0)?u.runden[u.aktuell]:null;
    if(!r)return {pause:false,mauer:false,griff:null};
    const f=(buehneGruppenGroesse>1)?Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))):1;
    const pause=r.ereignis===art.failWort;
    let griff=null;
    if(!pause){
      const nb=Math.max(1,Math.min(4,Math.round(wettessenWuerstchen(r.punkte))));
      const c=(f-0.025*i)/0.86*nb;
      if(c>0&&c<nb)griff=c-Math.floor(c);
    }
    return {pause,mauer:u.vizMauerSeit!=null&&buehneT-u.vizMauerSeit<WETTESSEN_MAUER_STEMPEL_SEK,griff};   // Faerbung nur, solange der MAUER-Stempel steht
  }
  // Sitzende Figur: die vorhandene Stehpose sinkt um den Unterkoerper ab und wird an der Sitzflaeche abgeschnitten.
  // Beissen = kurz zum Tisch beugen, Pause = zuruecklehnen; an der Mauer wird die Figur gruenlich.
  function wiEsser(k,u,x,vorn,farbe,fuehrt,akt){
    const seite=vorn?1:-1, y=seite*WI.SITZ, sicht=wiSicht(u,vorn), m=wiMass(u,sicht);
    const s=Math.min(k.fig,k.T*WI.FIGH/Math.max(1,m.unten-m.oben),k.T*WI.FIGB/Math.max(1,m.breit));
    const boden=wiP(k,x,y,0), sitz=wiP(k,x,y,WI.HOCKER);
    if(fuehrt){ const g=ctx.createRadialGradient(boden[0],boden[1],2,boden[0],boden[1],k.T*0.9); g.addColorStop(0,"rgba(255,220,120,.42)"); g.addColorStop(1,"rgba(255,220,120,0)"); ctx.fillStyle=g; ctx.fillRect(boden[0]-k.T,boden[1]-k.T,2*k.T,2*k.T); }
    ctx.strokeStyle=fuehrt?"#ffd45a":farbe; ctx.lineWidth=fuehrt?3.2:2; ctx.beginPath(); ctx.ellipse(boden[0],boden[1],k.T*0.34,k.T*0.17,0,0,6.2832); ctx.stroke();
    wiHocker(k,x,y);
    if(akt.mauer||akt.eimer)wiBildAmBoden(k,"eimer",x-0.5,y,0.5);
    const wh=akt.wsi?wsiKippe(akt.wsi,1):null;
    const beugen=akt.griff!=null?Math.max(0,Math.sin((akt.griff-0.35)/0.5*Math.PI))*0.16:(akt.pause?-0.1:0);
    const kopfP=wiP(k,x,y-seite*beugen,WI.HOCKER), dx=kopfP[0]-sitz[0], dy=kopfP[1]-sitz[1];
    const hoch=(m.unten-m.oben)*s, fussY=sitz[1]+hoch*0.28;                  // 28 % der Figur (Beine) liegen unter der Sitzflaeche
    ctx.save(); ctx.beginPath(); ctx.rect(boden[0]-k.T,0,2*k.T,sitz[1]+k.T*0.04); ctx.clip();
    if(wh){ ctx.translate(boden[0]+wh.dx,sitz[1]+wh.dy); ctx.rotate(wh.a); ctx.scale(1,wh.sy); ctx.translate(-boden[0],-sitz[1]); }   // Haltung: um die Sitzflaeche kippen
    ctx.translate(boden[0]+dx,fussY+dy-m.unten*s); ctx.scale(s,s);
    if(akt.mauer)ctx.filter="sepia(.8) hue-rotate(55deg) saturate(1.8)"; else if(akt.farbe)ctx.filter=akt.farbe;
    zeichneSprite(ctx,sicht,0,-19,true);
    ctx.restore();
    // Scheitel nach der Haltung (fuer das Werte-Schild)
    const hx=dx, hy=fussY+dy-hoch-sitz[1], a=wh?wh.a:0, sy=wh?wh.sy:1;
    const scheitel=[boden[0]+(wh?wh.dx:0)+hx*Math.cos(a)-hy*sy*Math.sin(a), sitz[1]+(wh?wh.dy:0)+hx*Math.sin(a)+hy*sy*Math.cos(a)];
    return {x:boden[0],kopf:fussY-hoch,boden:boden[1],scheitel};
  }
  // WAS AUF DEM TELLER LIEGT (30.12., nur Anzeige, nur ohne Gerichte-Karte): je Gang ein Gericht (Vorspeise Ramen, Hauptgang das
  // Gericht des Tages, Nachtisch Pudding), in vier Stufen. Die Stufe kommt aus derselben Zahl wie der Stapel leerer Teller
  // (wettessenAnzeigeSumme): ein Teller je WI.PUNKTE_JE_TELLER, je Viertel davon eine Stufe weniger, dann kommt der naechste.
  const WI_GERICHT=Object.freeze({"Würstchen":"wurst", "Wings":"wings", "Pfannkuchen":"pfannkuchen", "Chili":"chili", "Austern":"austern"});
  function wiGericht(art){
    const g=bnBloecke(art)>1?wettessenGangLokal(art).gang:1;
    if(g===0)return {id:"ramen", n:"Ramen"};
    if(g===2)return {id:"pudding", n:"Pudding"};
    return {id:WI_GERICHT[wettessenMenuWahl.n]||"wurst", n:wettessenMenuWahl.n};
  }
  const wiStufe=(u)=>Math.min(3,Math.floor((wettessenAnzeigeSumme(u)%WI.PUNKTE_JE_TELLER)/WI.PUNKTE_JE_TELLER*4));
  // Der Teller im Griff: ein Happen wandert vom Platz zum Mund (hoechstens vier sichtbare Griffe je Minute, wiAktion).
  function wiGriffTeller(k,x,vorn,akt,gericht){
    const t=akt.griff; if(t==null||t<0.2||t>0.8)return;
    const im=wiBild(gericht.id+"0"); if(!im)return;
    const seite=vorn?1:-1, q=(t-0.2)/0.6, p=wiP(k,x,seite*(WI.TELLER_Y+0.4*q),WI.HOCH+0.05+0.45*Math.sin(q*Math.PI/2));
    const w=k.T*0.2*(1-0.25*q), sw=im.naturalWidth*0.45, sh=im.naturalHeight*0.4;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.beginPath(); ctx.ellipse(p[0],p[1],w*0.55,w*0.4,0,0,6.2832); ctx.clip();
    ctx.drawImage(im,(im.naturalWidth-sw)/2,im.naturalHeight*0.3,sw,sh,p[0]-w/2,p[1]-w*0.4,w,w*sh/sw); ctx.restore();
  }
  // Stapel leerer Teller: waechst mit der gerechneten Summe, bleibt aber niedrig (30.12.: hohe weisse Tuerme verdeckten das
  // Essen) -- ein Ring je fuenfzehn geleerte Teller, hoechstens drei; die genaue Zahl steht auf dem Schild.
  function wiStapel(k,x,y,u){
    const leer=Math.floor(wettessenAnzeigeSumme(u)/WI.PUNKTE_JE_TELLER); if(leer<1)return;
    const n=Math.min(3,Math.ceil(leer/15)), r=k.T*0.09, schritt=0.028*k.T, q=wiP(k,x,y,WI.HOCH);
    ctx.fillStyle="#d9d2c0"; ctx.strokeStyle="#7d735c"; ctx.lineWidth=0.8;
    for(let i=0;i<n;i++){ ctx.beginPath(); ctx.ellipse(q[0],q[1]-i*schritt,r,r*0.5,0,0,6.2832); ctx.fill(); ctx.stroke(); }
  }

  // ---------------- Tafel und Band ----------------
  function wiPoly(pts,fill,stroke,lw){ ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); if(fill){ ctx.fillStyle=fill; ctx.fill(); } if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=lw||1.2; ctx.stroke(); } }
  function wiTafel(k){
    const x0=-k.L/2, x1=k.L/2, y0=-WI.HALB, y1=WI.HALB, z=WI.HOCH, p=(x,y,zz)=>wiP(k,x,y,zz);
    wiPoly([p(x0,y1,0),p(x1,y1,0),p(x1+0.3,y1+0.3,0),p(x0+0.3,y1+0.3,0)],"rgba(0,0,0,.30)");
    wiPoly([p(x0,y1,z),p(x1,y1,z),p(x1,y1,0.12),p(x0,y1,0.12)],"#7a2528","#3a1012");           // Tischtuch vorn
    wiPoly([p(x1,y0,z),p(x1,y1,z),p(x1,y1,0.12),p(x1,y0,0.12)],"#54181b","#3a1012");           // rechte Stirnseite
    for(let x=x0+0.2;x<x1;x+=0.55){ wiPoly([p(x,y1,0.12),p(x+0.28,y1,0.12),p(x+0.14,y1,0.03)],"#d9a94a"); }
    wiPoly([p(x0,y0,z),p(x1,y0,z),p(x1,y1,z),p(x0,y1,z)],"#e8dcb6","#a98c4e",1.6);             // Platte
  }
  function wiBand(k){
    const x0=-k.L/2+0.15, x1=k.L/2-0.15, z=WI.HOCH+0.02, b=0.2, p=(x,y,zz)=>wiP(k,x,y,zz==null?z:zz);
    wiPoly([p(x0,-b),p(x1,-b),p(x1,b),p(x0,b)],"#2c2f36","#12141a",1.4);
    ctx.strokeStyle="rgba(190,200,215,.35)"; ctx.lineWidth=1.2;
    for(let x=x0+0.12;x<x1;x+=0.26){ const a=p(x,-b+0.03), c=p(x,b-0.03); ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(c[0],c[1]); ctx.stroke(); }
    for(const y of [-b,b]){ const a=p(x0,y), c=p(x1,y); ctx.strokeStyle="#c9a35a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(c[0],c[1]); ctx.stroke(); }
    for(const x of [x0,x1]){ const q=p(x,0); ctx.fillStyle="#59606c"; ctx.strokeStyle="#12141a"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.ellipse(q[0],q[1],k.T*0.14,k.T*0.1,0.46,0,6.2832); ctx.fill(); ctx.stroke(); }
  }
  // Ein Teller (oder Napf) mit dem Gericht in Stufe `stufe`, Mitte des Tellers an (x, y, z).
  function wiTeller(k,x,y,z,gericht,stufe,breit){
    const im=wiBild(gericht.id+(stufe||0)); if(!im)return;
    const q=wiP(k,x,y,z), w=k.T*(breit||0.48), h=w*im.naturalHeight/im.naturalWidth;
    ctx.fillStyle="rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+1.5,w*0.46,w*0.2,0,0,6.2832); ctx.fill();
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,q[0]-w/2,q[1]-h*0.74,w,h); ctx.restore();
  }
  function wiBildAmBoden(k,name,x,y,hoch,z){
    const im=wiBild(name); if(!im)return null; const q=wiP(k,x,y,z||0), h=hoch*k.T, w=h*im.naturalWidth/im.naturalHeight;
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,q[0]-w/2,q[1]-h*0.94,w,h); ctx.restore(); return {x:q[0],y:q[1],w,h};
  }

  // Zwei brennende Standfackeln hinter den Tischenden (30.12.): Bildstreifen, 9 Bilder zu 48 px, mit der Buehnenzeit.
  function wiFackeln(k){
    let im=wiSt.fackelAnim;
    if(!im){ im=wiSt.fackelAnim=engineBild("../sprites/arena/anim/fackel.png"); im.addEventListener("load",()=>{ try{ if(!running)draw(); }catch(e){} }); }
    if(!(im.complete&&im.naturalWidth>0))return;
    const takt=Math.floor((done?0:buehneT)*8);
    [-1,1].forEach((s,i)=>{
      const q=wiP(k,s*(k.L/2+0.6),-1.5,0), h=1.7*k.T, w=h*48/im.naturalHeight;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,((takt+i*4)%9)*48,0,48,im.naturalHeight,q[0]-w/2,q[1]-h*0.94,w,h); ctx.restore();
    });
  }

  // ---------------- Schilder ----------------
  // Zahl plus kleines Teller-Symbol (das Gericht steht auf der Menuetafel), keine Kuerzel wie "Au".
  function wiStandSchild(x,y,u,fuehrt){
    const txt=wettessenWuerstchenText(wettessenWuerstchen(wettessenAnzeigeSumme(u)));
    const sym=aDa("wettessen_teller_normal")?aBild.wettessen_teller_normal:null;
    ctx.font="800 12px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    const tw=ctx.measureText(txt).width, w=tw+(sym?18:0)+12, x0=x-w/2;
    ctx.fillStyle="rgba(10,6,4,.90)"; wettRundrect(x0,y-7.5,w,15,4); ctx.fill();
    ctx.strokeStyle=fuehrt?"#ffd45a":"rgba(242,193,78,.45)"; ctx.lineWidth=fuehrt?1.6:1; ctx.stroke();
    ctx.fillStyle=fuehrt?"#ffd45a":"#f4ead0"; ctx.textAlign="left"; ctx.textBaseline="middle"; ctx.fillText(txt,x0+6,y+0.5);
    if(sym){ ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(sym,x0+8+tw,y-5.5,16,10); ctx.restore(); }
  }

  function wettessenIsoZeichnen(art){
    wiBilderStart();
    const k=wiLage(); if(!k)return;
    const farben=[css("--home"),css("--away")];
    const f=(typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1;
    const schluessel=[k.n,farben.join(),wiSt.fertig,f.toFixed(3)].join("|");
    if(!wiSt.bake||wiSt.schluessel!==schluessel){ wiSt.bake=wiBacken(k,farben,false); wiSt.bakeJubel=null; wiSt.schluessel=schluessel; }
    const B=weDsBild(k,art);   // Stoeren, Klauen, Duell (46-18); null ohne Dirty-Sport-Regel
    if(cv.dataset&&weGbAktiv())cv.dataset.einblenderMax="2";   // die App zeigt "On Fire" hoechstens zweimal
    ctx.save(); weDsKameraAn(B);
    const nah=(weGbAktiv()&&(!B||(!B.steht.size&&B.zoom<=1.001)))?weGbKamera(k):null;
    if(nah){ ctx.translate(W/2,H/2); ctx.scale(nah.zoom,nah.zoom); ctx.translate(-nah.fx,-nah.fy); }
    // Jubel nur bei einem echten Ereignis: ein Teller ist leer (Gerichte) bzw. ein grosser Happen sitzt (crit).
    const jubelt=!done&&floats.some(fl=>fl._teilnehmer!=null&&fl.life>0.35&&(fl.crit||weGbAktiv()));
    if(jubelt&&!wiSt.bakeJubel)wiSt.bakeJubel=wiBacken(k,farben,true);
    ctx.drawImage(jubelt?wiSt.bakeJubel:wiSt.bake,0,0,W,H);
    const rang=[...TEILNEHMER].sort((a,b)=>wettessenAnzeigeSumme(b)-wettessenAnzeigeSumme(a));
    const vorn1=(rang[0]&&wettessenAnzeigeSumme(rang[0])>0)?rang[0]:null;
    const schilder=[];
    const ger=weGbAktiv(), aktion=(u,i)=>ger?weGbAkt(u,i):wiAktion(u,i,art);
    // Werte sichtbar (45-18): nur, wenn kein Streit laeuft und nur ueber wen die Kamera gerade zeigt; hoechstens eine Aussage.
    const countdown=wettessenRestSek(art), ruhig=ger&&!(countdown!=null&&countdown<=11)&&(!B||(!B.teil.size&&!B.steht.size&&B.zoom<=1.001));
    if(ruhig)wsiMelde(TEILNEHMER.flatMap(u=>{
      if(nah&&u!==weGbKamera.ziel)return [];
      const st=weGbStand(u); return st?wsiWettessenRunde(art,u,st):[];
    }));
    let wsi=ruhig?wsiAktiv():null;
    if(wsi&&wsi.ri==null)wsi=null;   // nur Wettessen-Aussagen; die Kamera haelt solange auf der Figur (45-17)
    const akte=k.paare.map((p,i)=>({heim:p.heim?aktion(p.heim,i):null,gast:p.gast?aktion(p.gast,i):null}));
    if(wsi)k.paare.forEach((p,i)=>{ if(p.heim===wsi.u)akte[i].heim={...akte[i].heim,wsi}; else if(p.gast===wsi.u)akte[i].gast={...akte[i].gast,wsi}; });
    const esser=(p,i,vorn)=>{ const u=vorn?p.gast:p.heim; if(!u)return; const x=wiSitzX(k,i), akt=vorn?akte[i].gast:akte[i].heim;
      if(B&&B.steht.has(u)){ wiHocker(k,x,(vorn?1:-1)*WI.SITZ); return; }   // er steht gerade: nur der leere Hocker
      ctx.save(); if(B&&B.blass.has(u))ctx.globalAlpha=0.35; else if(nah&&vorn&&nah.verdeckt.has(u))ctx.globalAlpha=0.42;
      const q=wiEsser(k,u,x,vorn,farben[vorn?1:0],u===vorn1,akt);
      ctx.restore();
      schilder.push({u,scheitel:q.scheitel,x:q.x,kopf:q.kopf,y:vorn?q.boden+k.T*0.2:q.kopf-8,farbe:farben[vorn?1:0],fuehrt:u===vorn1,oben:!vorn}); };
    wiFackeln(k);
    // hintere Reihe (Heim), von hinten nach vorn
    weDsStehende(k,B,-99,-WI.SITZ,farben);
    k.paare.forEach((p,i)=>esser(p,i,false));
    weDsStehende(k,B,-WI.SITZ,0,farben);
    wiBildAmBoden(k,"eimer",-k.L/2-0.75,0.2,0.62);
    wiTafel(k);
    wiBand(k);
    // Das Band laeuft: die Teller wandern mit der Buehnenzeit nach rechts unten.
    const weg=k.L-0.5, versatz=((done?0:buehneT)*0.35)%weg;
    const gericht=wiGericht(art);
    for(let j=0;!ger&&j<Math.floor(weg/2.4);j++){ const x=-weg/2+((j*2.4+versatz)%weg); wiTeller(k,x,0,WI.HOCH+0.03,gericht,0,0.3); }
    for(const x of ger?[]:[-k.L/2+0.22,k.L/2-0.22])wiBildAmBoden(k,"flaschen",x,0.42,0.34,WI.HOCH);
    k.paare.forEach((p,i)=>{ if(!ger&&p.heim){ wiStapel(k,wiSitzX(k,i)-0.6,-0.5,p.heim); wiTeller(k,wiSitzX(k,i),-WI.TELLER_Y,WI.HOCH,gericht,wiStufe(p.heim)); wiGriffTeller(k,wiSitzX(k,i),false,akte[i].heim,gericht); } });
    k.paare.forEach((p,i)=>{ if(!ger&&p.gast){ wiStapel(k,wiSitzX(k,i)+0.6,0.5,p.gast); wiTeller(k,wiSitzX(k,i),WI.TELLER_Y,WI.HOCH,gericht,wiStufe(p.gast)); wiGriffTeller(k,wiSitzX(k,i),true,akte[i].gast,gericht); } });
    if(ger){ weGbTisch(k,false); weGbTisch(k,true); }
    weDsStehende(k,B,0,WI.SITZ,farben);
    k.paare.forEach((p,i)=>esser(p,i,true));
    weDsStehende(k,B,WI.SITZ,99,farben);
    // Menueschild mit dem Gericht des Tages am Tischende
    const sb=wiBildAmBoden(k,"schild",k.L/2+0.9,-0.3,0.95);
    if(sb){ ctx.fillStyle="#f4efe3"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="700 9px 'RaniraSeason',Georgia,serif"; ctx.fillText("HEUTE",sb.x,sb.y-sb.h*0.70);
      ctx.font="800 10px 'RaniraSeason',Georgia,serif"; ctx.fillText(ger?WETTESSEN_GANG_NAMEN[wettessenGangLokal(art).gang]:gericht.n,sb.x,sb.y-sb.h*0.54,sb.w*0.6); }
    // Namen und Staende zuletzt, damit nichts sie verdeckt. Magen-Pegel und Stempel (MAUER, PAUSE, SPRINT) sind die
    // vorhandenen Bausteine aus 45-15, nur an den Sitzplatz gesetzt.
    for(const s of schilder){
      if(B&&(B.teil.has(s.u)||B.blass.has(s.u)))continue;
      if(ger)weGbPuste(s.x-30,s.kopf+12,s.u); else zeichneWettessenMagen(s.x-13,s.kopf+34,s.u,1);
      zeichneWettessenNameChip(s.x,s.oben?s.y-16:s.y,s.u.n,s.farbe);
      wiStandSchild(s.x,s.oben?s.y:s.y+16,s.u,s.fuehrt);
    }
    // Stempel erst nach ALLEN Schildern, damit kein Nachbarname sie verdeckt: hinten unter dem Zahlenschild, vorn ueber dem Kopf.
    for(const s of schilder)if(!ger&&(!B||!B.teil.size))zeichneWettessenStempel(s.x,s.oben?s.kopf+53:s.kopf+38,s.u,art);
    // "+N" der Minute (stepBuehne() setzt den Text), ueber dem jeweiligen Esser
    for(const fl of floats){
      if(fl._teilnehmer==null||(nah&&weGbKamera.ziel&&fl._teilnehmer!==weGbKamera.ziel.id))continue;   // Nahaufnahme: nur eine Zahl
      const s=schilder.find(x=>x.u.id===fl._teilnehmer); if(!s)continue;
      ctx.save(); ctx.globalAlpha=Math.max(0,fl.life); ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.font=(fl.crit?"800 16px":"800 14px")+" 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
      const fx=s.x-24, fy=s.kopf+(s.oben?30:18)-(1-fl.life)*(s.oben?12:16);
      ctx.lineWidth=3; ctx.strokeStyle="rgba(0,0,0,.8)"; ctx.lineJoin="round"; ctx.strokeText(fl.txt,fx,fy);
      ctx.fillStyle=fl.crit?"#7ee79b":"#fff2d0"; ctx.fillText(fl.txt,fx,fy); ctx.restore();
    }
    if(ger){ weGbHand(k,schilder); if((!B||!B.teil.size)&&!wsi)weGbBlasen(schilder); }
    weDsWelt(k,B,farben);
    ctx.restore();   // Ende der Kamera: ab hier Bildschirm-Koordinaten
    weDsOben(k,B,farben);
    if(ger&&!nah&&(!B||!B.teil.size))weGbKarte();   // in der Nahaufnahme verdeckte die Karte Namen
    // KOPF AN KOPF zwischen den Teams: der Beste hier gegen den Besten drueben, der Vorne-Liegende links.
    const beste=rang.find(u=>u.side===0), drueben=rang.find(u=>u.side===1);
    if(beste&&drueben){ const vor=wettessenAnzeigeSumme(beste)>=wettessenAnzeigeSumme(drueben); zeichneWettessenBand(vor?beste:drueben,vor?drueben:beste,art); }
    zeichneWettessenCountdown(art);
    // Werte sichtbar: in Bildschirm-Pixeln, der Zeiger am Scheitel des Essers (Kamera herausgerechnet).
    if(wsi){
      const s=schilder.find(x=>x.u===wsi.u);
      if(s){
        const [px,py]=s.scheitel, sx=nah?W/2+(px-nah.fx)*nah.zoom:px, sy=nah?H/2+(py-nah.fy)*nah.zoom:py;
        // Namen, Staende und "+N" aller Esser bleiben frei.
        const z=nah?nah.zoom:1, zone=(x,y,w,h)=>({x:(nah?W/2+(x-nah.fx)*z:x)-w*z/2,y:(nah?H/2+(y-nah.fy)*z:y)-h*z/2,w:w*z,h:h*z});
        const zahlen=schilder.flatMap(t=>[zone(t.x,t.oben?t.y-16:t.y,Math.min(13,t.u.n.length)*5+14,13),zone(t.x,t.oben?t.y:t.y+16,48,15)]);
        if(sx>0&&sx<W&&sy>0&&sy<H)wsiSchild(sx,sy,wsi,0.9,{l:fiImHud()?Math.max(8,SEITEN_RAND_L):8,r:fiImHud()?W-Math.max(8,SEITEN_RAND_R):W-8,o:8,u:H-145},wsiSperren().concat(zahlen),k.T*WI.FIGB*z*0.5);
      }
    }
  }
  function sondenWettessenIso(){ return {
    wsiStandWettessen:()=>{ const m=wsiAktiv(); return m&&m.ri!=null?{n:m.u.n, attr:m.attr, gut:m.gut, satz:m.satz}:null; },
    // Ansicht umschalten ("iso" oder "alt"), nur fuer diese Seite; ohne Argument nur lesen.
    wettessenIsoQa:(v)=>{ if(v!=null){ wiAn=v==="iso"; try{ draw(); }catch(e){} } return wiAn?"iso":"alt"; },
  }; }
  // </hash-aus>
