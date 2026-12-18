  // <hash-aus> TAKESHI ISO-WELT (Iso-Bau Scheibe 1, 18.12.): reine Anzeige, kein rr(), kein Schreibzugriff auf Spieler- oder Laeuferobjekte, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: DIE ISO-WELT DES KURSES (Scheibe 1: Start, Weg, Station Mauer, Ziel) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md, Pool: docs/design/takeshi-hindernis-pool-15-12.md (Abschnitt 6.1 Arena), Daten: 63-10 (TK_HINDERNISSE).
  //
  // NUR ANZEIGE EINER GESTELLTEN PROBE. Diese Scheibe rechnet nichts und bucht nichts: der Kurs liegt als gemalte Iso-Welt (groesser als der
  // Schirm) vor, acht Laeufer des Kaders laufen aus der ZEIT t (Sekunden, Schleife TKI_L) durch eine feste Choreografie (Start, Weg, Mauer mit
  // zwei Raeuberleitern und einem Seil, Ziel). Aufgerufen wird sie NUR ueber die Vorschau-Sonde window.__arena.tkIsoVorschau({t,kamera,saat})
  // (sondenTkIso am Ende dieses Moduls, eingemischt in 90-03); weder draw() noch ein Chassis kennen dieses Modul. Spaetere Scheiben:
  // Gabelung und Takt, Mechanik (Zeit je Station aus Werten), Anschluss ans Bahn-Chassis (Stempel `takeshiPool`).
  //
  // MASSE (an Zeitfahren 61-09 und die Mauer-Probe angelehnt): Boden in Metern, Iso-Raute (KERN_ANSICHTEN.raute: Bild-x = T*(0,5*gx - 0,5*gy),
  // Bild-y = T*(0,25*gx + 0,25*gy) - Hoehe). T = Pixel je Rautenbreite: weit 30, mittel 48, nah 72, kontakt 96. Eine Hoehe von 1 m sind 0,9 T/48*48 = 0,9*T Pixel
  // (43 Pixel bei T 48), eine Figur ist 1,8 m = Sprite 52 Pixel * 0,0308*T. Requisiten sind Originalpixel, mit Faktor sc*T/48 gezeichnet
  // (die Mauer 1,6 = 12,4 m lang und 2,6 m hoch).
  // KURS (Meter, gx nach rechts unten, gy nach links unten): Start (Wellenboxen, Tor) -> Weg nach +gx -> Ecke -> Weg nach -gy ueber das Mauerfeld
  // (18 x 14 m, Mauer quer bei gy 23) -> Ecke -> Weg nach +gx -> Ziel (Tor, Fotofinish, Zielband). Gemalt, organische Raender, kein Gitter.
  const TKI_L=20;                                   // Schleife der gestellten Probe in Sekunden
  const TKI_STUFEN=Object.freeze({weit:30,mittel:48,nah:72,kontakt:96});
  const TKI_HM=0.9;                                 // Bildpunkte je Meter Hoehe und T (T 48: 43 Pixel je Meter)
  const TKI_T0=24;                                  // Pixel je Rautenbreite im gemalten Boden (T 48 = doppelt, nah = dreifach)
  const TKI_KURS=Object.freeze({
    breite:72, tiefe:52,
    weg:Object.freeze([[-2,39.3],[14,39.3],[26,39.3],[26,24],[26,10],[44,10],[64,10]]),
    felder:Object.freeze({start:Object.freeze({cx:11,cy:39.3,hx:9.2,hy:9,r:3.5}), mauer:Object.freeze({cx:26,cy:23,hx:9,hy:7,r:3}), ziel:Object.freeze({cx:50,cy:10,hx:10,hy:7.2,r:3.5})}),
    pens:Object.freeze([[6.2,37.1],[10.8,37.1],[6.2,41.6],[10.8,41.6]]),
    startTor:Object.freeze({gx:18.6,gy:39.3}), zielTor:Object.freeze({gx:41,gy:10}), zielLinie:46,
    mauer:Object.freeze({gx:26,gy:23,halb:7.9,vorn:23.5,krone:2.65}),
    bahnen:Object.freeze({r1:23.0, seil:24.9, r2:26.8, r3:28.7})
  });
  const TKI_ORDNER="../sprites/arena/takeshi-iso/";
  // Bilder: Name -> {datei, fx, fy} (Fusspunkt im Bild = der Bodenpunkt, an dem das Ding steht); Takeshi-Iso (PixelLab, Originalpixel) und Bestand der Arena
  const TKI_BILDER=Object.freeze({
    mauer:["../sprites/arena/takeshi-iso/mauer.png",100,128], seil:["../sprites/arena/takeshi-iso/seil.png",6,122], podest:["../sprites/arena/takeshi-iso/podest.png",42,56],
    bogen:["../sprites/arena/takeshi-iso/bogen.png",92,128], startgatter:["../sprites/arena/takeshi-iso/startgatter.png",106,92], zielband:["../sprites/arena/takeshi-iso/zielband.png",85,152],
    wegweiser:["../sprites/arena/takeshi-iso/wegweiser.png",26,114], bank:["../sprites/arena/takeshi-iso/bank.png",37,56],
    baum_1:["../sprites/arena/baum_1.png",18,60], baum_2:["../sprites/arena/baum_2.png",16,58], baum_3:["../sprites/arena/baum_3.png",15,57], baum_4:["../sprites/arena/baum_4.png",15,40],
    kirsch:["../sprites/arena/takeshi_kirschbaum.png",20,56], tribuene:["../sprites/arena/takeshi_tribuene.png",36,44], torii:["../sprites/arena/takeshi_torii.png",42,62],
    holz:["../sprites/arena/deko_holz.png",32,60], pub_s0:["../sprites/arena/tdm/publikum_sitz_a.png",32,38], pub_s1:["../sprites/arena/tdm/publikum_sitz_b.png",32,38],
    pub_j0:["../sprites/arena/tdm/publikum_jubel_a.png",32,38], pub_j1:["../sprites/arena/tdm/publikum_jubel_b.png",32,40],
    busch:["../sprites/welten/zf-requisiten/moorwald/busch.png",25,50], pflanze:["../sprites/welten/zf-requisiten/moorwald/pflanze.png",27,48],
    fels:["../sprites/welten/zf-requisiten/moorwald/fels_gross.png",45,90], fels_klein:["../sprites/welten/zf-requisiten/moorwald/fels_klein.png",29,50]
  });
  const tkiBildSpeicher=Object.create(null);
  function tkiBild(name){
    let e=tkiBildSpeicher[name];
    if(!e){ const d=TKI_BILDER[name]; e=tkiBildSpeicher[name]={im:engineBild(d[0]),fx:d[1],fy:d[2]}; }
    return e;
  }
  const tkiBildDa=(e)=>!!e.im&&e.im.complete&&e.im.naturalWidth>0;
  let tkiBodenSpeicher=null;                        // {saat, cv, rw, rh}
  let tkiStatischSpeicher=null;                     // {saat, liste}
  let tkiLaeuferSpeicher=null;                      // {schluessel, liste}
  let tkiZeitplanSpeicher=null;                     // {schluessel, plan}

  // ---- kleine Helfer (rein, ohne Zufall: der Zufall der Kulisse ist ein fester Hash) ----------------------------------------------
  const tkiK=(v,a,b)=>v<a?a:v>b?b:v;
  const tkiGl=(a,b,x)=>{ const q=tkiK((x-a)/(b-a),0,1); return q*q*(3-2*q); };
  function tkiRausch(x,y,s){
    const x0=Math.floor(x), y0=Math.floor(y), fx=x-x0, fy=y-y0;
    const a=kernHash(x0,y0,s), b=kernHash(x0+1,y0,s), c=kernHash(x0,y0+1,s), d=kernHash(x0+1,y0+1,s);
    const u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy);
    return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
  }
  function tkiHex(h){ const n=parseInt(h.slice(1),16); return [(n>>16)&255,(n>>8)&255,n&255]; }
  function tkiBox(gx,gy,f){ const dx=Math.abs(gx-f.cx)-f.hx+f.r, dy=Math.abs(gy-f.cy)-f.hy+f.r; return Math.hypot(Math.max(dx,0),Math.max(dy,0))+Math.min(Math.max(dx,dy),0)-f.r; }
  function tkiSegAbstand(gx,gy,ax,ay,bx,by){
    const vx=bx-ax, vy=by-ay; let q=((gx-ax)*vx+(gy-ay)*vy)/(vx*vx+vy*vy); q=q<0?0:q>1?1:q;
    return Math.hypot(gx-(ax+vx*q),gy-(ay+vy*q));
  }
  // Wegpunkte weich gerundet (Chaikin, drei Runden): die Ecken des Kurses werden Kurven
  function tkiWegGeglaettet(){
    let p=TKI_KURS.weg.map(q=>[q[0],q[1]]);
    for(let r=0;r<3;r++){
      const n=[p[0]];
      for(let i=0;i<p.length-1;i++){ const a=p[i], b=p[i+1]; n.push([a[0]*0.75+b[0]*0.25,a[1]*0.75+b[1]*0.25],[a[0]*0.25+b[0]*0.75,a[1]*0.25+b[1]*0.75]); }
      n.push(p[p.length-1]); p=n;
    }
    return p;
  }

  // ---- Boden: gemalt, einmal in eine Zwischenflaeche (Pixelstil; Sand/Kies auf Gras, Randsteine, Raender mit Rauschen) -------------------------------
  function tkiBodenBauen(saat){
    const T=TKI_T0, B=TKI_KURS, U0=-0.5*B.tiefe;
    const rw=Math.ceil(0.5*(B.breite+B.tiefe)*T)+2, rh=Math.ceil(0.25*(B.breite+B.tiefe)*T)+2;
    const cvs=document.createElement("canvas"); cvs.width=rw; cvs.height=rh;
    const c=cvs.getContext("2d"), img=c.createImageData(rw,rh), D=img.data;
    const weg=tkiWegGeglaettet(), nSeg=weg.length-1;
    const G=["#3f7a31","#468436","#4d8d3c","#58983f","#2f5f2a"].map(tkiHex);
    const S=["#cdb07a","#c5a56c","#bd9b62","#d4ba86"].map(tkiHex);
    const KIES=["#b9ad90","#b0a384","#a89a7b","#c3b898"].map(tkiHex);
    const RAND=tkiHex("#7a6240"), STEIN=["#9a9a96","#b3b3ad","#76766f"].map(tkiHex), WALD=tkiHex("#1d3c22");
    const F=B.felder;
    for(let py=0;py<rh;py++)for(let px=0;px<rw;px++){
      const U=px/T+U0, V=py/T, gx=2*V+U, gy=2*V-U;
      if(gx<0||gy<0||gx>B.breite||gy>B.tiefe)continue;
      const i=(py*rw+px)*4;
      // Abstand zum begehbaren Gebiet: Weg (Breite schwankt) und die drei Felder, Raender mit Rauschen
      let dw=1e9;
      for(let s=0;s<nSeg;s++){ const q=tkiSegAbstand(gx,gy,weg[s][0],weg[s][1],weg[s+1][0],weg[s+1][1]); if(q<dw)dw=q; }
      dw-=4.0+1.0*tkiRausch(gx*0.18,gy*0.18,saat+11);
      const df=Math.min(tkiBox(gx,gy,F.start),tkiBox(gx,gy,F.mauer),tkiBox(gx,gy,F.ziel));
      const dfeld=df+(tkiRausch(gx*0.5,gy*0.5,saat+12)-0.5)*1.6;
      const d=Math.min(dw,dfeld)+(tkiRausch(gx*1.4,gy*1.4,saat+13)-0.5)*0.7;
      const h=kernHash(px,py,saat+5);
      let col;
      if(d<-0.3){
        const imFeld=dfeld<-0.4;
        const n=tkiRausch(gx*0.5,gy*0.5,saat+1)*0.6+tkiRausch(gx*2.2,gy*2.2,saat+2)*0.4;
        const pal=(imFeld&&Math.abs(gx-F.mauer.cx)<F.mauer.hx+1&&Math.abs(gy-F.mauer.cy)<F.mauer.hy+1)?KIES:S;
        col=pal[n<0.33?2:n<0.5?1:n<0.68?0:3];
        if(h<0.05)col=[col[0]*0.78,col[1]*0.76,col[2]*0.72]; else if(h>0.975)col=[Math.min(255,col[0]*1.12),Math.min(255,col[1]*1.12),Math.min(255,col[2]*1.1)];
        // Trittspuren vor der Mauer: dunkle Flecken
        const tx=gx-26, ty=gy-25.2;
        if(tx*tx*0.04+ty*ty*0.12<1&&tkiRausch(gx*1.6,gy*1.6,saat+20)>0.62)col=[col[0]*0.86,col[1]*0.82,col[2]*0.76];
      }else if(d<0.45){
        col=RAND;
        const sh=kernHash(Math.floor(gx*1.7),Math.floor(gy*1.7),saat+9);
        if(sh<0.26){ const fy=(gy*1.7)%1; col=STEIN[fy<0.4?1:fy<0.8?0:2]; }
        else if(h<0.2)col=[col[0]*0.82,col[1]*0.8,col[2]*0.78];
      }else{
        const n=tkiRausch(gx*0.33,gy*0.33,saat)*0.62+tkiRausch(gx*1.3,gy*1.3,saat+3)*0.38;
        col=G[n<0.3?4:n<0.42?0:n<0.58?1:n<0.72?2:3];
        if(h<0.022)col=G[4]; else if(h>0.986)col=[116,176,90]; else if(h>0.4996&&h<0.5006)col=[238,230,205]; else if(h>0.7496&&h<0.7506)col=[232,196,70];
        // Waldrand der Welt: dunkler Streifen innen, Rauschen im Uebergang
        const e=Math.min(gx,B.breite-gx,gy,B.tiefe-gy), f=tkiGl(5.5,0.5,e+(tkiRausch(gx*0.6,gy*0.6,saat+7)-0.5)*3);
        if(f>0)col=[col[0]+(WALD[0]-col[0])*f,col[1]+(WALD[1]-col[1])*f,col[2]+(WALD[2]-col[2])*f];
      }
      D[i]=col[0]; D[i+1]=col[1]; D[i+2]=col[2]; D[i+3]=255;
    }
    c.putImageData(img,0,0);
    return {saat,cv:cvs,rw,rh};
  }
  function tkiBoden(saat){
    if(!tkiBodenSpeicher||tkiBodenSpeicher.saat!==saat)tkiBodenSpeicher=tkiBodenBauen(saat);
    return tkiBodenSpeicher;
  }

  // ---- Kamera und Umrechnung --------------------------------------------------------------------------------------------------------
  // cx, cy = Blickpunkt in Raute-Einheiten (cx = 0,5*(gx-gy), cy = 0,25*(gx+gy)); T = Pixel je Rautenbreite. Bild = Mitte + T*(Raute - Blickpunkt) - Hoehe.
  let tkiF={cx:0,cy:0,T:48,ox:0,oy:0};
  const tkiIsoU=(gx,gy)=>0.5*(gx-gy), tkiIsoV=(gx,gy)=>0.25*(gx+gy);
  function tkiBildPunkt(gx,gy,h){ return [tkiF.ox+tkiF.T*(tkiIsoU(gx,gy)-tkiF.cx), tkiF.oy+tkiF.T*(tkiIsoV(gx,gy)-tkiF.cy)-(h||0)*TKI_HM*tkiF.T]; }
  const TKI_KAMERA_ORTE=Object.freeze({
    start:[11.5,39.3,48,0.8], mauer:[26,25,48,1], ziel:[45,10.5,48,0.8], totale:[25,26,30,0], nah:[26,24.5,66,1.3], kontakt:[25.4,24.4,84,2.9]
  });
  // Regie-Spur (nur Parameter der Vorschau, die Kern-Regie 61-10 ist die spaetere Schnittlogik): Stuetzpunkte [t, gx, gy, T, Fokushoehe in m], aus den Ereignissen
  // des Zeitplans gebaut (Totale mit zwei bis drei Stationen, Zoom auf die Aktion, Schwenk an der Mauer entlang, Ziel); dazwischen weich.
  function tkiKameraSpurBauen(plan){
    const R=plan.roll, S=plan.spuren, sl=(i)=>S[i].seil||{t0:0,t1:0};
    const ende1=Math.max(R.A.tAbH+0.6,sl(4).t1+1.2,sl(0).t1+1.2), ende2=R.C.tAbH+0.6, ende3=R.B.tAbH+0.6, kF=56;
    const k=[[0,11.5,39.3,44,0.8],[2.6,13.5,38.8,44,0.8],[4.0,19.5,32,34,0.6],
      [R.A.tH-0.5,23.6,25.4,kF,1.2],[ende1,23.6,25.4,kF,1.2],
      [Math.max(ende1+0.5,R.C.tH-0.5),26.8,25.4,kF,1.2],[ende2,26.8,25.4,kF,1.2],
      [Math.max(ende2+0.5,R.B.tH-0.5),29,25.2,kF,1.2],[ende3,29,25.2,kF,1.2],
      [plan.tReiss-2.6,38,11.5,38,0.8],[plan.tReiss-0.9,45.5,10.6,56,0.8],[TKI_L,45.5,10.6,56,0.8]];
    for(let i=1;i<k.length;i++)if(k[i][0]<=k[i-1][0]+0.05)k[i][0]=k[i-1][0]+0.05;
    return k;
  }
  function tkiKameraBei(t,plan){
    if(!plan.kamera)plan.kamera=tkiKameraSpurBauen(plan);
    const s=plan.kamera; let i=0;
    while(i<s.length-2&&t>=s[i+1][0])i++;
    const a=s[i], b=s[i+1], q=tkiGl(a[0],b[0],t);
    return [a[1]+(b[1]-a[1])*q, a[2]+(b[2]-a[2])*q, a[3]+(b[3]-a[3])*q, a[4]+(b[4]-a[4])*q];
  }
  function tkiKameraWaehlen(opt,t,plan){
    const k=opt.kamera;
    if(k&&typeof k==="object"&&Number.isFinite(k.gx)&&Number.isFinite(k.gy))return {name:"frei",gx:k.gx,gy:k.gy,T:Number.isFinite(k.T)?k.T:48,h:Number.isFinite(k.h)?k.h:0};
    if(typeof k==="string"&&TKI_KAMERA_ORTE[k]){ const o=TKI_KAMERA_ORTE[k]; return {name:k,gx:o[0],gy:o[1],T:o[2],h:o[3]}; }
    const o=tkiKameraBei(t,plan); return {name:"regie",gx:o[0],gy:o[1],T:o[2],h:o[3]};
  }

  // ---- Laeufer: acht echte Figuren aus dem Kader (zwei Teams zu vier = eine Welle) -------------------------------------------------------
  function tkiLaeuferListe(){
    const quelle=[SQUAD,OPP], namen=quelle.map(l=>l.map(s=>s.n)), schl=namen.map(n=>n.join("|")).join("#");
    if(tkiLaeuferSpeicher&&tkiLaeuferSpeicher.schluessel===schl)return tkiLaeuferSpeicher.liste;
    const liste=[];
    quelle.forEach((l,seite)=>{
      // zuerst Figuren mit PixelLab-Satz und Diagonal-Streifen (acht Richtungen), unter gleichen die menschenaehnlichen (Groesse wie im Mauerbild), dann der Rest
      const bewertet=l.map((s,i)=>({s,i,p:(Object.prototype.hasOwnProperty.call(PIXEL_FIGUREN,s.n)?(figurHatDiagonale({n:s.n})?4:2):0)+(/^(Human|Elf|Divine|Dwarf|Orc)$/.test(s.r||"")?1:0)}));
      bewertet.sort((a,b)=>b.p-a.p||a.i-b.i);
      for(const e of bewertet.slice(0,4)){ pixelFigurLaden(e.s.n); liste.push({n:e.s.n,id:seite*4+liste.length%4,seite,groesse:e.s.groesse,arg:{n:e.s.n,id:seite*4+(liste.length%4),side:seite,hp:1,max:1,groesse:e.s.groesse}}); }
    });
    tkiLaeuferSpeicher={schluessel:schl,liste};
    return liste;
  }

  // ---- Zeitplan: wer wo wann (aus der Zeit, keine Rechnung des Spiels; Bild = Wertung kommt mit der Mechanik-Scheibe) ----------------------------------
  // Eine Spur je Laeufer: Stuetzpunkte {t,gx,gy,z,m,bx,by}; m beschreibt die Strecke ab dem Punkt zum naechsten: l laufen, s stehen, b gebueckt
  // (Helfer), k klettern, w warten (steht, schaut zur Mauer). bx/by = Blickrichtung im Stehen und Klettern (Welt).
  function tkiSpurBauen(){
    const K=TKI_KURS, M=K.mauer, spuren=[];
    const gy0=K.startTor.gy, wallS=24.3, wallN=21.2;
    // Weg eines Laeufers von der Wellenbox bis zum Fuss der Mauer und nach der Mauer bis ins Ziel, mit Spurversatz o1 (Start- und Zielstrecke) und Spur gx
    const vorMauer=(pen,o1,lx,haltGy)=>{
      const gy=gy0+o1, e=2.6;
      return [[pen[0],pen[1]],[K.startTor.gx-1.5,gy],[lx-e,gy],[lx-e*0.35,gy-e*0.35],[lx,gy-e],[lx,haltGy]];
    };
    const nachMauer=(o1,lx)=>{
      const gy=K.zielTor.gy+o1, e=2.6;
      return [[lx,wallN-1.4],[lx,gy+e],[lx+e*0.35,gy+e*0.35*0.3+0.4],[lx+e,gy],[K.zielLinie+2,gy],[K.zielLinie+9,gy]];
    };
    const laenge=(p)=>{ let s=0; for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]); return s; };
    const spur=(def)=>{
      const pts=vorMauer([def.pen[0]+def.bx,def.pen[1]+def.by],def.o1,def.lx,def.halt), L=laenge(pts), t0=Math.max(1.5,def.an-L/def.v0);
      const v=L/(def.an-t0), K1=[];
      let t=t0; K1.push({t:t,gx:pts[0][0],gy:pts[0][1],z:0,m:"l"});
      for(let i=1;i<pts.length;i++){ t+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])/v; K1.push({t,gx:pts[i][0],gy:pts[i][1],z:0,m:"l"}); }
      return {K:K1,v,def};
    };
    // Rollen: A1 (0) wartet am Seil, A2 (1) hilft A3 (2), A4 (3) hilft B2 (5), B1 (4) am Seil, B3 (6) hilft B4 (7). an = Ankunft am Fuss der Mauer (Sekunden),
    // v0 = Wunschtempo; wer spaeter ankommt, bleibt laenger in der Box (t0), damit das Tempo natuerlich bleibt.
    const W=[
      {bx:-0.8,by:-0.8,pen:K.pens[0],o1:-2.6,lx:K.bahnen.seil,halt:26.4,an:7.1,v0:5.6},      // 0 A1 wartet hinter B1 am Seil
      {bx:0.8,by:0.8,pen:K.pens[0],o1:-1.8,lx:K.bahnen.r1,halt:wallS,an:6.0,v0:5.8},       // 1 A2 Helfer
      {bx:-0.8,by:-0.8,pen:K.pens[1],o1:-0.9,lx:K.bahnen.r1,halt:26.5,an:6.6,v0:5.8},        // 2 A3 Kletterer
      {bx:0.8,by:0.8,pen:K.pens[1],o1:0.0,lx:K.bahnen.r2,halt:wallS,an:8.2,v0:5.4},        // 3 A4 Helfer (fremdes Team)
      {bx:-0.8,by:-0.8,pen:K.pens[2],o1:0.9,lx:K.bahnen.seil,halt:25.3,an:6.2,v0:5.8},       // 4 B1 Seil
      {bx:0.8,by:0.8,pen:K.pens[2],o1:1.8,lx:K.bahnen.r2,halt:26.5,an:8.8,v0:5.4},         // 5 B2 Kletterer
      {bx:-0.8,by:-0.8,pen:K.pens[3],o1:2.6,lx:K.bahnen.r3,halt:wallS,an:9.8,v0:5.2},        // 6 B3 Helfer
      {bx:0.8,by:0.8,pen:K.pens[3],o1:-3.3,lx:K.bahnen.r3,halt:26.5,an:10.4,v0:5.2}        // 7 B4 Kletterer
    ];
    const S=W.map(spur);
    const kr=M.krone, nord=wallN;
    const dazu=(sp,p)=>{ const l=sp.K[sp.K.length-1]; sp.K.push(Object.assign({gx:l.gx,gy:l.gy,z:0,m:"l"},p)); };
    // Wartepunkt: der Laeufer ist am Halt angekommen; ab hier die Rolle
    const roleHelfer=(h,k)=>{        // h, k = Spuren (Helfer, Kletterer), zusammen eine Raeuberleiter
      const H=S[h], Kk=S[k], tH=H.K[H.K.length-1].t, tK=Kk.K[Kk.K.length-1].t, lx=H.def.lx;
      const stehen=Math.max(tH,tK-0.1);
      const t1=tK, t2=t1+0.55, t3=t2+0.65, tHoch=t2+0.25, tHk=tHoch+1.0, tAbK=t3+1.0, tAbH=tHk+0.15;
      // Helfer: steht am Fuss, beugt sich, bis der Kletterer oben ist, wird hochgezogen
      H.K[H.K.length-1].m="s"; H.K[H.K.length-1].bx=0; H.K[H.K.length-1].by=-1;
      dazu(H,{t:Math.max(tH+0.15,t1-0.3),m:"b",bx:0,by:-1});
      dazu(H,{t:t2+0.35,z:0.5,m:"b",bx:0,by:-1});
      dazu(H,{t:tHk,gy:M.gy+0.55,z:kr,m:"s",bx:0,by:-1});
      dazu(H,{t:tAbH,gy:M.gy+0.55,z:kr,m:"k",bx:0,by:-1});
      dazu(H,{t:tAbH+0.9,gy:nord,z:0,m:"l"});
      // Kletterer: steigt auf den Helfer, auf die Krone, zieht den Helfer hoch, steigt auf der anderen Seite hinunter
      Kk.K[Kk.K.length-1].m="w"; Kk.K[Kk.K.length-1].bx=0; Kk.K[Kk.K.length-1].by=-1;
      dazu(Kk,{t:t1,m:"k",bx:0,by:-1});
      dazu(Kk,{t:t2,gy:wallS+0.1,z:1.55,m:"k",bx:0,by:-1});
      dazu(Kk,{t:t3,gy:M.gy+0.9,z:kr,m:"s",bx:0,by:1});
      dazu(Kk,{t:tAbK,gy:M.gy+0.9,z:kr,m:"k",bx:0,by:-1});
      dazu(Kk,{t:tAbK+0.8,gy:nord,z:0,m:"l"});
      return {tH,tK,stehen,t1,t2,t3,tHoch,tHk,tAbK,tAbH,lx,h,k};
    };
    const ereignisse=[];
    const rA=roleHelfer(1,2), rC=roleHelfer(3,5), rB=roleHelfer(6,7);
    // Seil: B1 klettert, A1 wartet dahinter und klettert danach
    {
      const B1=S[4], A1=S[0], lx=K.bahnen.seil, a=B1.K[B1.K.length-1].t;
      B1.K[B1.K.length-1].m="l";
      dazu(B1,{t:a+0.45,gy:M.vorn+0.9,z:0,m:"k",bx:0,by:-1});
      dazu(B1,{t:a+2.35,gy:M.vorn+0.78,z:kr,m:"k",bx:0,by:-1});
      dazu(B1,{t:a+2.85,gy:M.gy+0.45,z:kr,m:"k",bx:0,by:-1});
      dazu(B1,{t:a+3.65,gy:nord,z:0,m:"l"});
      const w0=A1.K[A1.K.length-1].t, b=a+2.95;
      A1.K[A1.K.length-1].m="w"; A1.K[A1.K.length-1].bx=0; A1.K[A1.K.length-1].by=-1;
      dazu(A1,{t:Math.max(w0+0.1,b-0.1),m:"l",bx:0,by:-1});
      dazu(A1,{t:b+0.6,gy:M.vorn+0.9,z:0,m:"k",bx:0,by:-1});
      dazu(A1,{t:b+2.3,gy:M.vorn+0.78,z:kr,m:"k",bx:0,by:-1});
      dazu(A1,{t:b+2.8,gy:M.gy+0.45,z:kr,m:"k",bx:0,by:-1});
      dazu(A1,{t:b+3.6,gy:nord,z:0,m:"l"});
      ereignisse.push({id:"seil",t0:a-0.4,t1:b+3.4,wer:S[4].def?4:4,ziel:0,gx:lx,gy:24.4});
      S[4].seil={t0:a+0.45,t1:a+2.85}; S[0].seil={t0:b+0.6,t1:b+2.8};
    }
    // nach der Mauer: weiter ins Ziel
    S.forEach((sp)=>{
      const l=sp.K[sp.K.length-1], pts=nachMauer(sp.def.o1,sp.def.lx), v=sp.v*1.02;
      let t=l.t, gx=l.gx, gy=l.gy;
      for(const p of pts){ t+=Math.hypot(p[0]-gx,p[1]-gy)/v; gx=p[0]; gy=p[1]; sp.K.push({t,gx,gy,z:0,m:"l"}); }
    });
    // Kumulierter Weg (fuer die Schrittphase) und Blickrichtung je Strecke
    for(const sp of S){
      let s=0, dx=1, dy=0; const P=sp.K;
      for(let i=0;i<P.length;i++){
        P[i].s=s;
        if(i<P.length-1){
          const a=P[i], b=P[i+1], ex=b.gx-a.gx, ey=b.gy-a.gy, l=Math.hypot(ex,ey);
          if(a.bx!=null&&(a.m==="s"||a.m==="b"||a.m==="w"||a.m==="k")){ dx=a.bx; dy=a.by; }
          else if(l>0.05){ dx=ex/l; dy=ey/l; }
          a.dx=dx; a.dy=dy;
          if(a.m==="l"||a.m==="k")s+=Math.hypot(l,(b.z-a.z)*0.6);
        }else{ P[i].dx=dx; P[i].dy=dy; }
      }
    }
    // Ziel: wer zuerst die Linie schneidet, reisst das Band
    let tReiss=1e9, reisser=-1;
    S.forEach((sp,i)=>{ for(let j=0;j<sp.K.length-1;j++){ const a=sp.K[j], b=sp.K[j+1]; if(a.gx<K.zielLinie&&b.gx>=K.zielLinie){ const q=(K.zielLinie-a.gx)/(b.gx-a.gx), tt=a.t+(b.t-a.t)*q; if(tt<tReiss){ tReiss=tt; reisser=i; } } } });
    ereignisse.unshift({id:"start",t0:0.2,t1:2.9,wer:2,gx:10,gy:39.3});
    ereignisse.push({id:"raeuberA",t0:rA.tH,t1:rA.tHk+1.0,wer:1,ziel:2,gx:rA.lx,gy:24.8,tH:rA.tH,tK:rA.t1,tKrone:rA.t3,tHoch:rA.tHk});
    ereignisse.push({id:"raeuberC",t0:rC.tH,t1:rC.tHk+1.0,wer:3,ziel:5,gx:rC.lx,gy:24.8,tH:rC.tH,tK:rC.t1,tKrone:rC.t3,tHoch:rC.tHk});
    ereignisse.push({id:"raeuberB",t0:rB.tH,t1:rB.tHk+1.0,wer:6,ziel:7,gx:rB.lx,gy:24.8,tH:rB.tH,tK:rB.t1,tKrone:rB.t3,tHoch:rB.tHk});
    ereignisse.push({id:"ziel",t0:tReiss-0.3,t1:tReiss+3.2,wer:reisser,gx:K.zielLinie,gy:K.zielTor.gy});
    return {spuren:S,ereignisse,tReiss,reisser,roll:{A:rA,C:rC,B:rB}};
  }
  function tkiZeitplan(){
    const schl="plan1";
    if(!tkiZeitplanSpeicher||tkiZeitplanSpeicher.schluessel!==schl)tkiZeitplanSpeicher={schluessel:schl,plan:tkiSpurBauen()};
    return tkiZeitplanSpeicher.plan;
  }
  // Zustand eines Laeufers zur Zeit t: {gx,gy,z,m,dx,dy,s}; vor dem ersten Punkt steht er in seiner Wellenbox, nach dem letzten im Auslauf
  function tkiLaeuferBei(sp,t){
    const P=sp.K;
    if(t<=P[0].t)return {gx:P[0].gx,gy:P[0].gy,z:0,m:"w",dx:1,dy:0,s:0,wartet:true};
    if(t>=P[P.length-1].t){ const l=P[P.length-1]; return {gx:l.gx,gy:l.gy,z:l.z,m:"s",dx:l.dx,dy:l.dy,s:l.s,fertig:true}; }
    let i=0; while(i<P.length-2&&t>=P[i+1].t)i++;
    const a=P[i], b=P[i+1];
    let q=(t-a.t)/Math.max(1e-6,b.t-a.t);
    if(a.m==="k")q=q*q*(3-2*q);
    return {gx:a.gx+(b.gx-a.gx)*q,gy:a.gy+(b.gy-a.gy)*q,z:a.z+(b.z-a.z)*q,m:a.m,dx:a.dx,dy:a.dy,s:a.s+(b.s-a.s)*q};
  }

  // ---- Statische Kulisse: Baeume, Buesche, Felsen, Tribuene, Zuschauer, Tore, Mauer, Seil, Podeste (Liste mit Tiefenschluessel gx+gy) ----------------------------
  function tkiStatisch(saat){
    if(tkiStatischSpeicher&&tkiStatischSpeicher.saat===saat)return tkiStatischSpeicher.liste;
    const B=TKI_KURS, F=B.felder, M=B.mauer, L=[], weg=tkiWegGeglaettet();
    const dist=(gx,gy)=>{
      let dw=1e9; for(let s=0;s<weg.length-1;s++){ const q=tkiSegAbstand(gx,gy,weg[s][0],weg[s][1],weg[s+1][0],weg[s+1][1]); if(q<dw)dw=q; }
      return Math.min(dw-4.2,tkiBox(gx,gy,F.start),tkiBox(gx,gy,F.mauer),tkiBox(gx,gy,F.ziel));
    };
    const add=(name,gx,gy,sc,o)=>L.push(Object.assign({name,gx,gy,sc,key:gx+gy},o||{}));
    // Wald und Buesche: ueber die ganze Welt gestreut, nie auf dem Weg, dichter am Rand
    const baeume=["baum_1","baum_2","baum_3","baum_4","baum_1","baum_2"];
    for(let i=0;i<520;i++){
      const gx=kernHash(i,1,saat+30)*B.breite, gy=kernHash(i,2,saat+30)*B.tiefe, d=dist(gx,gy);
      const e=Math.min(gx,B.breite-gx,gy,B.tiefe-gy), dicht=e<7?1:(e<16?0.45:0.16);
      if(d<2.8||kernHash(i,3,saat+30)>dicht)continue;
      const r=kernHash(i,4,saat+30), art=r<0.80?baeume[Math.floor(kernHash(i,5,saat+30)*6)]:(r<0.84?"kirsch":(r<0.95?"busch":(r<0.98?"pflanze":"fels_klein")));
      const sc=(art.startsWith("baum")?2.7:art==="kirsch"?2.5:art==="busch"?1.5:art==="pflanze"?1.5:1.5)*(0.86+0.3*kernHash(i,6,saat+30));
      add(art,gx,gy,sc,{flip:kernHash(i,7,saat+30)<0.5,schatten:art.startsWith("baum")||art==="kirsch"?1:0.6});
    }
    for(let i=0;i<7;i++){ const gx=2+kernHash(i,11,saat+31)*68, gy=2+kernHash(i,12,saat+31)*48; if(dist(gx,gy)>5)add("fels",gx,gy,1.35+0.4*kernHash(i,13,saat+31),{flip:kernHash(i,14,saat+31)<0.5,schatten:1}); }
    // Start: vier Wellenboxen, Tor, Wegweiser, Tribuene mit Zuschauern am hinteren Rand
    B.pens.forEach((p,i)=>add("startgatter",p[0],p[1],1.0,{key:p[0]+p[1]-0.2,schatten:0,pen:i}));
    add("bogen",B.startTor.gx,B.startTor.gy,1.6,{schatten:0,schild:"START",key:B.startTor.gx+B.startTor.gy});
    add("wegweiser",28.6,41.6,1.0,{schatten:0.7});
    add("bank",21.5,44.7,1.2,{flip:true,schatten:0.7}); add("bank",24.2,45.6,1.2,{flip:true,schatten:0.7});
    // Zuschauerreihen: hinten (gx klein / gy klein), Tribuene an den Ecken
    const fans=(n,gx0,gy0,dgx,dgy,tag,sc)=>{ for(let i=0;i<n;i++){ const gx=gx0+dgx*i, gy=gy0+dgy*i; add(((i+tag)%2)?"pub_s0":"pub_s1",gx,gy,sc||1.4,{schatten:0,fan:true}); } };
    fans(6,-0.5,29.5,0,2.6,0,1.45); fans(5,3,-0.4+0,2.7,0,1,1.45);        // Start: links hinten
    add("tribuene",1.8,32.6,2.0,{schatten:0.5}); add("tribuene",9.5,29.6,2.0,{schatten:0.5,flip:true});
    // Mauerfeld: Mauer (12,4 m lang, 2,6 m hoch), Seil, Podeste, Zuschauer am hinteren Rand, Fahnen
    add("mauer",M.gx,M.gy,1.6,{key:M.gx+M.gy+0.2,schatten:0,mauer:true});
    add("seil",B.bahnen.seil,M.vorn+0.78,0.98,{key:M.gx+M.gy+0.45,schatten:0,seil:true});
    add("podest",B.bahnen.r1,24.3,0.55,{key:B.bahnen.r1+24.3-0.05,schatten:0.5}); add("podest",B.bahnen.r2,24.3,0.55,{key:B.bahnen.r2+24.3-0.05,schatten:0.5}); add("podest",B.bahnen.r3,24.3,0.55,{key:B.bahnen.r3+24.3-0.05,schatten:0.5});
    fans(8,16.2,15.6,0,2.1,1,1.4); fans(8,17.4,15.2,2.2,0,0,1.4);
    add("tribuene",35.2,17.6,2.0,{schatten:0.5}); add("tribuene",32,14.4,2.0,{schatten:0.5,flip:true});
    // Ziel: Tor, Zielband, Zuschauer
    add("bogen",B.zielTor.gx,B.zielTor.gy,1.6,{schatten:0,schild:"ZIEL",key:B.zielTor.gx+B.zielTor.gy});
    add("zielband",B.zielLinie+0.3,B.zielTor.gy,1.15,{schatten:0,band:true,key:B.zielLinie+B.zielTor.gy+0.3});
    fans(8,40.5,2.4,2.2,0,0,1.4); fans(6,60.2,4,0,2.2,1,1.4);
    add("tribuene",55,3.2,2.0,{schatten:0.5}); add("tribuene",61,8.5,2.0,{schatten:0.5,flip:true});
    L.sort((a,b)=>a.key-b.key);
    tkiStatischSpeicher={saat,liste:L};
    return L;
  }

  // ---- Zeichnen ---------------------------------------------------------------------------------------------------------------------------
  function tkiPropZeichnen(p,t,plan){
    const e=tkiBild(p.name); if(!tkiBildDa(e))return false;
    const T=tkiF.T, k=T/48*p.sc, w=e.im.naturalWidth*k, h=e.im.naturalHeight*k;
    const q=tkiBildPunkt(p.gx,p.gy,0);
    if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
    if(p.schatten){
      ctx.save(); ctx.globalAlpha=0.26*p.schatten; ctx.fillStyle="#0a1208";
      ctx.beginPath(); ctx.ellipse(q[0],q[1]+h*0.02,w*0.32,w*0.11,0,0,6.283); ctx.fill(); ctx.restore();
    }
    if(p.mauer){ tkiMauerZeichnen(e,k,q); return true; }
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.translate(Math.round(q[0]),Math.round(q[1]));
    if(p.flip)ctx.scale(-1,1);
    const fx=p.flip?(e.im.naturalWidth-e.fx):e.fx;
    if(p.band&&t>=plan.tReiss){
      // Zielband gerissen: die Mitte der Latte fehlt, zwei Fetzen fallen
      const bx0=(e.im.naturalWidth*0.30-fx)*k, bx1=(e.im.naturalWidth*0.70-fx)*k;
      // links
      ctx.save(); ctx.beginPath(); ctx.rect(-fx*k-4,-e.fy*k-6,bx0+fx*k+4,h+12); ctx.clip(); ctx.drawImage(e.im,-fx*k,-e.fy*k,w,h); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(bx1,-e.fy*k-6,w,h+12); ctx.clip(); ctx.drawImage(e.im,-fx*k,-e.fy*k,w,h); ctx.restore();
      const f=Math.min(1,(t-plan.tReiss)/1.4), fl=Math.sin((t-plan.tReiss)*9)*0.5;
      ctx.fillStyle="#f2f2ee"; ctx.strokeStyle="#141414"; ctx.lineWidth=Math.max(1,k*1.2);
      for(const [sx,sy,rot] of [[bx0,-e.fy*k+e.im.naturalHeight*k*0.52,0.9],[bx1,-e.fy*k+e.im.naturalHeight*k*0.28,-0.9]]){
        ctx.save(); ctx.translate(sx,sy+f*T*0.35); ctx.rotate(rot*f+fl*0.2);
        const bl=T*0.55; for(let i=0;i<5;i++){ ctx.fillStyle=i%2?"#f2f2ee":"#16161a"; ctx.fillRect((rot>0?i:-i-1)*bl/5,0,bl/5,Math.max(2,T*0.06)); }
        ctx.restore();
      }
    }else{
      ctx.drawImage(e.im,-fx*k,-e.fy*k,w,h);
    }
    if(p.schild){ tkiSchildZeichnen(p,e,k,fx); }
    ctx.restore();
    return true;
  }
  // Die Mauer aus Scheiben des einen Bildes (Originalpixel, Neigung 1:2 wie die Achse): linker Turm [0,61), Mittelstueck [61,113) zweimal (vier Zinnen,
  // Periode 13 Pixel, deshalb ohne Naht), rechtes Ende [113,186). So ist sie 15,9 m lang mit 7 m freiem Mittelstueck fuer vier Spuren; ein einziges Bild waere
  // 12 m lang mit nur 4 m Mitte. Anker: Mitte der Mauerflaeche am Boden (Ankerpunkt des Bildes (100,128) liegt im ersten Mittelstueck).
  const TKI_MAUER_N=2;
  function tkiMauerZeichnen(e,k,q){
    const im=e.im, h=im.naturalHeight, tot=61+TKI_MAUER_N*52+73, ax=tot/2, ay=128+0.5*(ax-100);
    ctx.save(); ctx.imageSmoothingEnabled=false;
    const stueck=(sx,sw,c0)=>{
      const x=Math.round(q[0]+(c0-ax)*k), y=Math.round(q[1]+(0.5*(c0-sx)-ay)*k);
      ctx.drawImage(im,sx,0,sw,h,x,y,Math.ceil(sw*k)+1,Math.ceil(h*k));
    };
    // hinten nach vorn: erst die Mitte und der linke Turm (weiter hinten), zuletzt das rechte Ende
    stueck(0,61,0);
    for(let j=0;j<TKI_MAUER_N;j++)stueck(61,52,61+j*52);
    stueck(113,73,61+TKI_MAUER_N*52);
    ctx.restore();
  }
  // Banner am Torbogen: Schrift auf dem roten Tuch, schraeg mit dem Balken (Spanne in gy-Richtung: im Bild steigt der Balken nach rechts)
  function tkiSchildZeichnen(p,e,k,fx){
    const cx=(e.im.naturalWidth*0.30-fx)*k+ (p.flip?0:0), cy=(-e.fy+e.im.naturalHeight*0.36)*k;
    ctx.save(); ctx.translate((92-fx)*k+ (0*k), (-e.fy+64)*k); ctx.transform(1,-0.5,0,1,0,0);
    const fs=Math.round(tkiF.T*0.43);
    ctx.font="800 "+fs+"px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=Math.max(2,fs*0.16); ctx.strokeStyle="rgba(60,8,12,.95)"; ctx.strokeText(p.schild,0,0);
    ctx.fillStyle="#fff1cf"; ctx.fillText(p.schild,0,0);
    ctx.restore();
  }
  // Fotofinish-Linie und Startlinie als Karomuster am Boden (Raute, kein Kasten)
  function tkiLinieZeichnen(gx,gy0,gy1,breit){
    const n=Math.round((gy1-gy0)/0.5);
    for(let i=0;i<n;i++){
      const a=gy0+i*0.5, b=a+0.5;
      for(let j=0;j<2;j++){
        const x0=gx+j*breit/2, x1=x0+breit/2, P=[tkiBildPunkt(x0,a,0),tkiBildPunkt(x1,a,0),tkiBildPunkt(x1,b,0),tkiBildPunkt(x0,b,0)];
        ctx.beginPath(); P.forEach((q,m)=>m?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath();
        ctx.fillStyle=((i+j)%2)?"#f1f1ec":"#18181c"; ctx.fill();
      }
    }
  }
  function tkiSchattenStreifen(gx0,gx1,gy0,gy1,alpha){
    const P=[tkiBildPunkt(gx0,gy0,0),tkiBildPunkt(gx1,gy0,0),tkiBildPunkt(gx1,gy1,0),tkiBildPunkt(gx0,gy1,0)];
    ctx.save(); ctx.globalAlpha=alpha; ctx.fillStyle="#150f08"; ctx.beginPath(); P.forEach((q,m)=>m?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // Staubwolke: wenige weiche Kreise, waechst und blasst aus (aus der Zeit, kein Zufall)
  function tkiStaub(gx,gy,h,t0,t,gross){
    const a=t-t0; if(a<0||a>0.9)return;
    const q=tkiBildPunkt(gx,gy,h), T=tkiF.T, f=a/0.9;
    ctx.save();
    for(let i=0;i<5;i++){
      const w=(i/5)*6.283+0.5, r=T*(0.10+0.2*f)*(gross||1)*(0.7+0.3*kernHash(i,7,3));
      ctx.globalAlpha=0.5*(1-f)*(1-f); ctx.fillStyle=i%2?"#d9c79c":"#c2ad7e";
      ctx.beginPath(); ctx.ellipse(q[0]+Math.cos(w)*T*0.35*f,q[1]+Math.sin(w)*T*0.12*f-T*0.12*f,r,r*0.6,0,0,6.283); ctx.fill();
    }
    ctx.restore();
  }
  // Eine Figur: Bodenschatten und Ring am Boden, die Figur selbst mit allen acht Richtungen ueber zeichneSprite (wie das Zeitfahren), Kuerzel darunter
  function tkiFigurZeichnen(lf,z,gerade){
    const T=tkiF.T, sk=T*0.0308, fuss=tkiBildPunkt(z.gx,z.gy,0), pos=tkiBildPunkt(z.gx,z.gy,z.z);
    const sx=0.5*(z.dx-z.dy), sy=0.25*(z.dx+z.dy);
    const k8=((Math.round(Math.atan2(sy,sx)/(Math.PI/4))%8)+8)%8;
    const bewegt=(z.m==="l"||z.m==="k"), gebueckt=z.m==="b";
    const farbe=bahnSeitenFarbe(lf.seite);
    // Boden: Schatten und Ring bleiben unten, auch wenn die Figur auf der Mauer steht
    ctx.save();
    ctx.fillStyle="#000"; ctx.globalAlpha=0.28; ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1],T*0.2,T*0.075,0,0,6.283); ctx.fill();
    ctx.globalAlpha=z.z>0.4?0.5:0.9; ctx.strokeStyle=farbe; ctx.lineWidth=1.6; ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1],T*0.3,T*0.15,0,0,6.283); ctx.stroke();
    ctx.restore();
    const u=lf.arg;
    u.vx=bewegt?sx*8:0; u.vy=bewegt?sy*8:0;
    u.vizBlick=BLICK_8_AUF_4[k8]; u.vizBlick8=k8;
    const strideM=z.m==="k"?0.55:1.7;
    u.vizAniPhase=bewegt?(z.s/strideM)+lf.id*0.37:undefined;
    u.lunge=0; u.down=false; u.vizSturz=false;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    const x=pos[0], y=pos[1]-16;
    ctx.translate(x,y+16); ctx.scale(sk,sk*(gebueckt?0.78:1)); if(gebueckt)ctx.rotate(0.14*(sx>=0?1:-1)); ctx.translate(-x,-(y+16));
    zeichneSprite(ctx,u,x,y);
    ctx.restore();
    if(gerade&&gerade.hand){
      // Raeuberleiter: gefaltete Haende des Helfers als kleine helle Stufe unter dem Fuss des Kletterers
      ctx.save(); ctx.fillStyle="#f3d9a4"; ctx.strokeStyle="#4a3418"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(pos[0]+T*0.02,pos[1]-T*0.38,T*0.1,T*0.05,0,0,6.283); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  function tkiKuerzelZeichnen(lf,z){
    const T=tkiF.T, q=tkiBildPunkt(z.gx,z.gy,0), px=Math.max(8,Math.round(T*0.17));
    ctx.save(); ctx.font="800 "+px+"px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.lineWidth=2.6; ctx.strokeStyle="rgba(8,10,14,.9)";
    const t=kernKuerzel({n:lf.n}), y=q[1]+T*0.15+px+4;
    ctx.strokeText(t,q[0],y); ctx.fillStyle=bahnSeitenFarbe(lf.seite); ctx.fillText(t,q[0],y);
    ctx.restore();
  }
  // Einblender (gestellt, wie der Einblender im Spiel nur als Anzeige in der Vorschau): Familien-Etikett aus dem Karteiblatt, Titel, Zeile
  function tkiEinblender(titel,zeile,farbe,etikett){
    const px=Math.round(Math.max(15,H*0.04)), bw=Math.min(W*0.78,Math.max(W*0.42,(zeile.length+titel.length)*px*0.62+px*5)), bh=px*2.5, x=W/2-bw/2, y=Math.round(H*0.035);
    ctx.save();
    ctx.fillStyle="rgba(12,16,24,.86)"; ctx.beginPath(); ctx.roundRect(x,y,bw,bh,8); ctx.fill();
    ctx.fillStyle=farbe; ctx.fillRect(x,y+4,5,bh-8);
    ctx.textBaseline="middle"; ctx.textAlign="left";
    ctx.font="800 "+Math.round(px*0.95)+"px 'RaniraSeason',Georgia,serif"; ctx.fillStyle=farbe; ctx.fillText(titel.toUpperCase(),x+px*0.7,y+bh*0.34);
    ctx.font="700 "+Math.round(px*0.92)+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#eef1f6"; ctx.fillText(zeile,x+px*0.7,y+bh*0.7);
    if(etikett){ ctx.textAlign="right"; ctx.font="700 "+Math.round(px*0.62)+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle="rgba(238,241,246,.7)"; ctx.fillText(etikett,x+bw-px*0.6,y+bh*0.34); }
    ctx.restore();
  }

  function tkiVorschauZeichnen(opt){
    const saat=Number.isFinite(opt.saat)?(opt.saat|0):7;
    let t=Number.isFinite(opt.t)?opt.t:0; t=((t%TKI_L)+TKI_L)%TKI_L;
    try{ cvScharf.pruefe(); }catch(e){}
    const plan=tkiZeitplan(), kam=tkiKameraWaehlen(opt,t,plan), laeufer=tkiLaeuferListe(), boden=tkiBoden(saat), stat=tkiStatisch(saat);
    const T=tkiK(kam.T,20,120);
    tkiF={cx:tkiIsoU(kam.gx,kam.gy),cy:tkiIsoV(kam.gx,kam.gy)-(kam.h||0)*TKI_HM,T,ox:W*0.5,oy:H*0.56};
    ctx.clearRect(0,0,W,H);
    ctx.save();
    ctx.fillStyle="#1d3c22"; ctx.fillRect(0,0,W,H);
    // gemalter Boden: Pixelstil, scharf skaliert
    ctx.imageSmoothingEnabled=false;
    const s=T/TKI_T0, sx0=tkiF.ox+T*(-0.5*TKI_KURS.tiefe-tkiF.cx), sy0=tkiF.oy+T*(0-tkiF.cy);
    ctx.drawImage(boden.cv,Math.round(sx0),Math.round(sy0),Math.round(boden.rw*s),Math.round(boden.rh*s));
    // Boden-Markierungen: Start- und Ziellinie, Schatten der Mauer
    tkiLinieZeichnen(TKI_KURS.startTor.gx-0.3,TKI_KURS.startTor.gy-4.2,TKI_KURS.startTor.gy+4.2,0.6);
    tkiLinieZeichnen(TKI_KURS.zielLinie-0.3,TKI_KURS.zielTor.gy-4.2,TKI_KURS.zielTor.gy+4.2,0.6);
    const M=TKI_KURS.mauer; tkiSchattenStreifen(M.gx-M.halb+0.5,M.gx+M.halb-0.5,M.vorn-0.1,M.vorn+1.1,0.3);
    // Staub am Start, bei der Landung hinter der Mauer
    const L0=plan.spuren;
    L0.forEach((sp,i)=>{ if(sp.K.length){ const a=sp.K[0]; tkiStaub(a.gx+0.4,a.gy,0,a.t,t,0.8); } });
    // Szene nach Tiefe sortiert: Kulisse und Figuren in einer Reihe
    const items=[];
    for(const p of stat)items.push({k:p.key,p});
    laeufer.forEach((lf,i)=>{
      const sp=plan.spuren[i], z=tkiLaeuferBei(sp,t);
      let key=z.gx+z.gy;
      // an der Mauer: wer vor der Mauer steht (gy > Front) wird nach ihr gemalt, wer dahinter steht vor ihr; auf der Krone nach ihr
      if(Math.abs(z.gx-M.gx)<M.halb+0.4&&z.gy>M.gy-3&&z.gy<M.gy+5){
        const band=M.gx+M.gy+0.2;
        key=(z.z>0.9||z.gy>M.gy+0.35)?band+0.4+(z.gy-M.gy)*0.01+z.z*0.001:band-0.4;
        if(z.z>0.9&&z.gy<M.gy+0.35)key=band+0.3;
      }
      items.push({k:key+i*1e-4,lf,z,i});
    });
    items.sort((a,b)=>a.k-b.k);
    const marken=[];
    for(const it of items){
      if(it.p){ tkiPropZeichnen(it.p,t,plan); continue; }
      const gerade=null;
      tkiFigurZeichnen(it.lf,it.z,gerade);
      marken.push([it.lf,it.z]);
    }
    // Raeuberleiter: die Haende des Helfers, solange der Kletterer aufsteigt
    for(const [kind,ev] of [["A",plan.roll.A],["C",plan.roll.C],["B",plan.roll.B]]){
      if(t>=ev.t1&&t<=ev.t2+0.4){ const z=tkiLaeuferBei(plan.spuren[ev.h],t), q=tkiBildPunkt(z.gx,z.gy+0.2,0.85), T2=tkiF.T; ctx.save(); ctx.fillStyle="#f3d9a4"; ctx.strokeStyle="#4a3418"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(q[0],q[1],T2*0.1,T2*0.05,0,0,6.283); ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
    for(const [lf,z] of marken)tkiKuerzelZeichnen(lf,z);
    // Landung hinter der Mauer: Staub
    for(const ev of [plan.roll.A,plan.roll.C,plan.roll.B]){ tkiStaub(ev.lx,TKI_KURS.mauer.gy-1.9,0,ev.tAbK+0.8,t,1.2); tkiStaub(ev.lx,TKI_KURS.mauer.gy-1.9,0,ev.tAbH+0.9,t,1.2); }
    for(const i of [4,0]){ const sp=plan.spuren[i]; if(sp.seil)tkiStaub(sp.def.lx,TKI_KURS.mauer.gy-1.9,0,sp.seil.t1+0.9,t,1.2); }
    // Helferpunkt: kleines Plus ueber dem Helfer, wenn der Kletterer oben ist
    for(const ev of [plan.roll.A,plan.roll.C,plan.roll.B]){
      if(t>=ev.t3&&t<=ev.t3+1.5){ const z=tkiLaeuferBei(plan.spuren[ev.h],t), q=tkiBildPunkt(z.gx,z.gy,1.9+(t-ev.t3)*0.4), px=Math.round(tkiF.T*0.26);
        ctx.save(); ctx.globalAlpha=1-Math.max(0,(t-ev.t3-0.8)/0.7); ctx.font="800 "+px+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.strokeText("Helfer +1",q[0],q[1]); ctx.fillStyle="#ffd25a"; ctx.fillText("Helfer +1",q[0],q[1]); ctx.restore(); }
    }
    ctx.restore();
    // Einblender aus dem Ereignis des Augenblicks
    let aktiv=null;
    for(const ev of plan.ereignisse)if(t>=ev.t0&&t<=ev.t1&&(!aktiv||ev.t0>=aktiv.t0))aktiv=ev;
    const nm=(i)=>laeufer[i].n;
    if(aktiv&&opt.einblender!==false){
      const O04=TK_HINDERNISSE.find(h=>h.id==="O04"), fam=TK_FAMILIEN[O04.familie];
      if(aktiv.id==="start")tkiEinblender("Start","Welle 1: acht Läufer, zwei Teams zu vier","#e0a13a","");
      else if(aktiv.id==="seil")tkiEinblender("Seil",nm(4)+" klettert, "+nm(0)+" wartet dahinter",fam.farbe,"O04 "+O04.name.split(" ")[0]+" · "+fam.name);
      else if(aktiv.id==="ziel")tkiEinblender("Zielband gerissen",nm(aktiv.wer)+" ist als Erster im Ziel","#f2f2ee","Fotofinish");
      else if(aktiv.id.startsWith("raeuber")){
        const hoch=t>=aktiv.tKrone+0.1;
        tkiEinblender("Räuberleiter",hoch?nm(aktiv.ziel)+" zieht "+nm(aktiv.wer)+" hoch":nm(aktiv.wer)+" hebt "+nm(aktiv.ziel),fam.farbe,"O04 "+O04.name.split(" ")[0]+" · "+fam.name+" · Helferpunkt");
      }
    }
    const bereit=laeufer.every(lf=>pixelFigurGeladen(lf.n))&&Object.keys(TKI_BILDER).every(n=>tkiBildDa(tkiBild(n)));
    return {ok:true,bereit,t,kamera:{name:kam.name,gx:+kam.gx.toFixed(2),gy:+kam.gy.toFixed(2),T:+T.toFixed(1),h:+(kam.h||0).toFixed(2)},schleife:TKI_L,tReiss:plan.tReiss,ereignis:aktiv?aktiv.id:null,
      laeufer:laeufer.map((lf,i)=>{ const z=tkiLaeuferBei(plan.spuren[i],t); return {n:lf.n,seite:lf.seite,gx:+z.gx.toFixed(2),gy:+z.gy.toFixed(2),z:+z.z.toFixed(2),m:z.m}; }),
      leinwand:[W,H]};
  }

  // ===================================================================================
  // SONDE: window.__arena.tkIsoVorschau({t, kamera, saat, einblender}) -- zeichnet die gestellte Szene auf die Arena-Leinwand #cv (kein Spiel noetig).
  // t = Sekunden (Schleife TKI_L), kamera = "start"|"mauer"|"ziel"|"totale"|"nah"|"kontakt"|{gx,gy,T} oder weggelassen (Regie-Spur), saat = Saat der
  // Kulisse (Standard 7). Liefert {bereit, kamera, laeufer, ereignis ...}; bereit=false solange Bilder oder Figuren noch laden (erneut aufrufen).
  // Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenTkIso()` in das window.__arena-Literal (Waechter
  // tests/arena-sonden-schluessel.test.ts).
  function sondenTkIso(){ return {
    tkIsoVorschau:(opt)=>tkiVorschauZeichnen(opt||{}),
  }; }
  // </hash-aus>
