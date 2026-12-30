  // <hash-aus> TAKESHI ISO-WELT (Iso-Bau Scheibe 1 und 2, 18.12.): reine Anzeige, kein rr(), kein Schreibzugriff auf Spieler- oder Laeuferobjekte, nichts beim Laden; zaehlt nicht zum Motor-Hash.
  // ==================== TAKESHI: DIE ISO-WELT DES KURSES (Start, Fegearm, Gabelung, Kanone, Mauer, Ziel) ====================
  // Plan: docs/design/takeshi-iso-bau-18-12.md, Pool: docs/design/takeshi-hindernis-pool-15-12.md (Abschnitt 6.1 Arena), Daten: 63-10 (TK_HINDERNISSE).
  // Zeitplan: 61-16 (wer wo wann), Stationen und Effekte: 61-17.
  //
  // NUR ANZEIGE EINER GESTELLTEN PROBE. Dieses Modul rechnet nichts und bucht nichts: der Kurs liegt als gemalte Iso-Welt (viel groesser als der Schirm) vor, acht Laeufer
  // des Kaders laufen aus der ZEIT t (Sekunden, Schleife plan.L) durch eine feste Choreografie. Aufgerufen wird sie NUR ueber die Vorschau-Sonde
  // window.__arena.tkIsoVorschau({t,kamera,saat}) (sondenTkIso am Ende dieses Moduls, eingemischt in 90-03); weder draw() noch ein Chassis kennen dieses Modul.
  // Spaetere Scheibe: Mechanik (Zeit je Station aus Werten), Anschluss ans Bahn-Chassis (Stempel `takeshiPool`).
  //
  // MASSE (an Zeitfahren 61-09 angelehnt): Boden in Metern, Iso-Raute (KERN_ANSICHTEN.raute: Bild-x = T*(0,5*gx - 0,5*gy), Bild-y = T*(0,25*gx + 0,25*gy) - Hoehe).
  // T = Pixel je Rautenbreite: weit 30, mittel 48, nah 72, kontakt 96. Eine Hoehe von 1 m sind 0,9*T Pixel (43 Pixel bei T 48), eine Figur ist 1,8 m = Sprite 52 Pixel * 0,0308*T.
  // Requisiten sind Originalpixel, mit Faktor sc*T/48 gezeichnet.
  // KURS (Meter, gx nach rechts unten, gy nach links unten; Welt 128 x 100): Start (Wellenboxen, Tor) -> Weg nach +gx -> Fegearm (Engpass, Nabe bei 40/88) -> Ecke -> Weg nach -gy
  // -> Gabelung (drei Wege bei gx 43, 58, 72: Bruecke ueber den Teich, Tuerenwand, Schlammpfad) -> Ecke -> Weg nach +gx -> Kanone (Plattform bei 76/48,8, schiesst nach -gy)
  // -> Ecke -> Weg nach -gy -> Mauer (bei gy 26) -> Ecke -> Weg nach +gx -> Ziel (Tor, Fotofinish, Zielband). Gemalt, organische Raender, kein Gitter.
  const TKI_STUFEN=Object.freeze({weit:30,mittel:48,nah:72,kontakt:96});
  const TKI_HM=0.9;                                 // Bildpunkte je Meter Hoehe und T (T 48: 43 Pixel je Meter)
  const TKI_T0=24;                                  // Pixel je Rautenbreite im gemalten Boden (T 48 = doppelt, nah = dreifach)
  const TKI_KURS_KURZ=Object.freeze({
    name:"kurz", breite:128, tiefe:100,
    ecken:Object.freeze([[-2,88],[58,88],[58,40],[96,40],[96,12],[134,12]]),            // Wegmitte (Ecken werden gerundet)
    lanen:Object.freeze([Object.freeze([[58,72],[43,63],[43,48],[58,41]]),Object.freeze([[58,72],[72,63],[72,48],[58,41]])]),   // die beiden Aussenwege der Gabelung (der mittlere ist der Hauptweg)
    felder:Object.freeze({
      start:Object.freeze({cx:11,cy:88,hx:9.2,hy:9,r:3.5}), fegearm:Object.freeze({cx:40,cy:88,hx:10.4,hy:6.5,r:3}), tueren:Object.freeze({cx:58,cy:57,hx:8.8,hy:4.3,r:2.2}),
      kanone:Object.freeze({cx:76,cy:42,hx:11,hy:9.3,r:3}), mauer:Object.freeze({cx:96,cy:26,hx:9,hy:7,r:3}), ziel:Object.freeze({cx:116,cy:12,hx:10,hy:7.2,r:3.5})
    }),
    pens:Object.freeze([[6.2,85.8],[10.8,85.8],[6.2,90.3],[10.8,90.3]]),
    startTor:Object.freeze({gx:18.6,gy:88}), zielTor:Object.freeze({gx:107,gy:12}), zielLinie:112,
    mauer:Object.freeze({gx:96,gy:26,halb:7.9,vorn:26.5,krone:2.65}),
    bahnen:Object.freeze({r1:93.0,seil:94.9,r2:96.8,r3:98.7}),
    gabel:Object.freeze({
      fork:Object.freeze([58,70]), wegweiser:Object.freeze([53.2,69.4]),
      bruecke:Object.freeze({gx:43,gy0:55.5,laenge:2.45,sc:0.95,module:3}), teich:Object.freeze({cx:43,cy:55.5,rx:7.2,ry:4.5}),
      tueren:Object.freeze({gy:57,x:Object.freeze([53.4,58,62.6]),sc:1.45,echt:1,pappe:0,wand:2}), schlamm:Object.freeze({gx:72,gy0:50,gy1:62,halb:2.5})
    }),
    gabelEnde:Object.freeze([58,41]),
    kanone:Object.freeze({pos:Object.freeze([76,48.8]),sc:0.9,reihe:40,x0:64,x1:88}),
  });
  // DER LANGE KURS (Scheibe 4): hinter der Mauer Dornenhecke (cx 116, Umweg im Sueden), Leuchtpfad (136) und Gegenlauf-Band (156), dann Torwaechter (172), Raetseltor (192) und Schlammgrube (213, Scheibe 5), das Ziel liegt bei 236 (Welt 250 x 100).
  // Die Rechnung (63-11, TK_GEO) kennt dieselben Masse; Anzeige und Rechnung lesen beide diese Zahlen.
  const TKI_KURS_LANG=Object.freeze({
    ...TKI_KURS_KURZ, name:"lang", breite:250,
    ecken:Object.freeze([[-2,88],[58,88],[58,40],[96,40],[96,12],[256,12]]),
    lanen:Object.freeze([...TKI_KURS_KURZ.lanen,Object.freeze([[111,12],[110.6,19.5],[112.6,22.2],[119.4,22.2],[121.4,19.5],[121,12]])]),
    felder:Object.freeze({...TKI_KURS_KURZ.felder,
      dornen:Object.freeze({cx:116,cy:12,hx:8,hy:6.5,r:3}), leucht:Object.freeze({cx:136,cy:12,hx:7.5,hy:6.5,r:3}), band:Object.freeze({cx:156,cy:12,hx:8,hy:6.5,r:3}),
      waechter:Object.freeze({cx:172,cy:12,hx:8,hy:6.5,r:3}), raetsel:Object.freeze({cx:192,cy:12,hx:8.5,hy:7.5,r:3}), grube:Object.freeze({cx:213,cy:12,hx:9.5,hy:6.5,r:3}),
      ziel:Object.freeze({cx:236,cy:12,hx:10,hy:7.2,r:3.5})}),
    zielTor:Object.freeze({gx:227,gy:12}), zielLinie:232,
    dornen:Object.freeze({cx:116,gy:12,modulL:4.6,module:3}), leucht:Object.freeze({cx:136,gy:12,abstand:1.9}), band:Object.freeze({x0:153,x1:159,gy:12})
  });
  // Der Behaelter, den alle Module als TKI_KURS lesen: seine Inhalte werden beim Umschalten ersetzt (eine Identitaet, damit Wächter und Sonden ihn nur einmal holen); Standard ist der kurze Kurs.
  const TKI_KURS={};
  function tkiKursWaehlen(name){
    const ziel=name==="lang"?TKI_KURS_LANG:TKI_KURS_KURZ;
    if(TKI_KURS.name===ziel.name)return;
    for(const k of Object.keys(TKI_KURS))delete TKI_KURS[k];
    Object.assign(TKI_KURS,ziel);
    tkiBodenSpeicher=null; tkiStatischSpeicher=null; tkiGitterSpeicher=null; tkiZeitplanSpeicher=null;
  }
  Object.assign(TKI_KURS,TKI_KURS_KURZ);
  const TKI_ORDNER="../sprites/arena/takeshi-iso/";
  // Bilder: Name -> [datei, fx, fy] (Fusspunkt im Bild = der Bodenpunkt, an dem das Ding steht); Takeshi-Iso (PixelLab, Originalpixel) und Bestand der Arena
  const TKI_BILDER=Object.freeze({
    mauer:["../sprites/arena/takeshi-iso/mauer.png",100,128], seil:["../sprites/arena/takeshi-iso/seil.png",6,122], podest:["../sprites/arena/takeshi-iso/podest.png",42,56],
    bogen:["../sprites/arena/takeshi-iso/bogen.png",92,128], startgatter:["../sprites/arena/takeshi-iso/startgatter.png",106,92], zielband:["../sprites/arena/takeshi-iso/zielband.png",85,152],
    wegweiser:["../sprites/arena/takeshi-iso/wegweiser.png",26,114], bank:["../sprites/arena/takeshi-iso/bank.png",37,56], pappe:["../sprites/arena/takeshi-iso/pappwand.png",67,141],
    schlamm:["../sprites/arena/takeshi-iso/schlamm.png",95,60], dornen:["../sprites/arena/takeshi-iso/dornen.png",66,50], waechter:["../sprites/arena/takeshi-iso/waechter.png",37,97], raetsel:["../sprites/arena/takeshi-iso/raetseltor.png",92,129], band:["../sprites/arena/takeshi-iso/band.png",88,70], platten:["../sprites/arena/takeshi-iso/platten.png",68,52],
    baum_1:["../sprites/arena/baum_1.png",18,60], baum_2:["../sprites/arena/baum_2.png",16,58], baum_3:["../sprites/arena/baum_3.png",15,57], baum_4:["../sprites/arena/baum_4.png",15,40],
    kirsch:["../sprites/arena/takeshi_kirschbaum.png",20,56], tribuene:["../sprites/arena/takeshi_tribuene.png",36,44], torii:["../sprites/arena/takeshi_torii.png",42,62],
    holz:["../sprites/arena/deko_holz.png",32,60], pub_s0:["../sprites/arena/publikum/dschungel/bank_sitz.png",32,38], pub_s1:["../sprites/arena/publikum/dschungel/bank_sitz.png",32,38],
    pub_j0:["../sprites/arena/publikum/dschungel/bank_jubel.png",32,38], pub_j1:["../sprites/arena/publikum/dschungel/bank_jubel.png",32,40],
    busch:["../sprites/welten/zf-requisiten/moorwald/busch.png",25,50], pflanze:["../sprites/welten/zf-requisiten/moorwald/pflanze.png",27,48],
    fels:["../sprites/welten/zf-requisiten/moorwald/fels_gross.png",45,90], fels_klein:["../sprites/welten/zf-requisiten/moorwald/fels_klein.png",29,50]
  });
  const tkiBildSpeicher=Object.create(null);
  function tkiBild(name){
    let e=tkiBildSpeicher[name];
    if(!e){ const d=TKI_BILDER[name]; e=tkiBildSpeicher[name]={im:engineBild(d[0]),fx:d[1],fy:d[2]}; }
    return e;
  }
  // Geraetefaktor: Zeichenpuffer-Pixel je logischem Pixel (leinwandScharf legt den Puffer auf die echte Anzeigegroesse). Zuschauer und Tribuenen werden auf GANZE Geraetepixel je Bildpixel
  // gerundet und auf das Geraetepixelraster gesetzt (sonst werden die Pixel ungleich gross und die Reihen wirken grobkoernig).
  let tkiKx=1;
  function tkiGeraeteFaktorLesen(){ try{ const m=CanvasRenderingContext2D.prototype.getTransform.call(ctx); const a=Math.hypot(m.a,m.b); tkiKx=a>0.2&&a<8?a:1; }catch(e){ tkiKx=1; } }
  const tkiBildDa=(e)=>!!e.im&&e.im.complete&&e.im.naturalWidth>0;
  let tkiBodenSpeicher=null;                        // {saat, cv, rw, rh}
  let tkiStatischSpeicher=null;                     // {saat, liste}
  let tkiLaeuferSpeicher=null;                      // {schluessel, liste}
  let tkiZeitplanSpeicher=null;                     // {schluessel, plan}
  let tkiGitterSpeicher=null;                       // Abstandsfelder zum begehbaren Gebiet (0,5-m-Raster)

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
  // Ecken weich gerundet: an jeder inneren Ecke je ein Punkt r Meter davor und dahinter, dann drei Chaikin-Runden
  function tkiWegGeglaettet(ecken,r){
    let p=[ecken[0]];
    for(let i=1;i<ecken.length-1;i++){
      const a=ecken[i-1], b=ecken[i], c=ecken[i+1];
      const l1=Math.hypot(b[0]-a[0],b[1]-a[1]), l2=Math.hypot(c[0]-b[0],c[1]-b[1]), r1=Math.min(r,l1*0.45), r2=Math.min(r,l2*0.45);
      p.push([b[0]+(a[0]-b[0])*r1/l1,b[1]+(a[1]-b[1])*r1/l1],b,[b[0]+(c[0]-b[0])*r2/l2,b[1]+(c[1]-b[1])*r2/l2]);
    }
    p.push(ecken[ecken.length-1]);
    for(let k=0;k<3;k++){
      const n=[p[0]];
      for(let i=0;i<p.length-1;i++){ const a=p[i], b=p[i+1]; n.push([a[0]*0.75+b[0]*0.25,a[1]*0.75+b[1]*0.25],[a[0]*0.25+b[0]*0.75,a[1]*0.25+b[1]*0.75]); }
      n.push(p[p.length-1]); p=n;
    }
    return p;
  }
  // Wegmittellinien (Hauptweg und zwei Aussenwege der Gabelung) mit Halbbreite
  function tkiWege(){ const B=TKI_KURS; return [{p:tkiWegGeglaettet(B.ecken,6),halb:4.0}].concat(B.lanen.map(l=>({p:tkiWegGeglaettet(l,5),halb:3.5}))); }
  // Abstandsfelder im 0,5-m-Raster: dw = Abstand zum begehbaren Weg (minus Halbbreite), df = Abstand zu den Stationsfeldern; im Boden bilinear abgetastet
  function tkiGitter(){
    if(tkiGitterSpeicher)return tkiGitterSpeicher;
    const B=TKI_KURS, G=0.5, nx=Math.ceil(B.breite/G)+2, ny=Math.ceil(B.tiefe/G)+2, dw=new Float32Array(nx*ny), df=new Float32Array(nx*ny);
    const wege=tkiWege(), F=Object.values(B.felder);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const gx=i*G, gy=j*G; let d=1e9;
      for(const w of wege)for(let s=0;s<w.p.length-1;s++){ const q=tkiSegAbstand(gx,gy,w.p[s][0],w.p[s][1],w.p[s+1][0],w.p[s+1][1])-w.halb; if(q<d)d=q; }
      dw[j*nx+i]=d;
      let f=1e9; for(const fd of F){ const q=tkiBox(gx,gy,fd); if(q<f)f=q; }
      df[j*nx+i]=f;
    }
    return tkiGitterSpeicher={G,nx,ny,dw,df};
  }
  function tkiGitterWert(g,arr,gx,gy){
    const u=tkiK(gx/g.G,0,g.nx-1.001), v=tkiK(gy/g.G,0,g.ny-1.001), i=Math.floor(u), j=Math.floor(v), fx=u-i, fy=v-j, k=j*g.nx+i;
    return arr[k]*(1-fx)*(1-fy)+arr[k+1]*fx*(1-fy)+arr[k+g.nx]*(1-fx)*fy+arr[k+g.nx+1]*fx*fy;
  }
  // Teich (Ellipse mit Rauschen) und Schlammstreifen: Werte < 1 = innen
  function tkiTeichWert(gx,gy,saat){
    const P=TKI_KURS.gabel.teich; if(Math.abs(gx-P.cx)>P.rx*1.5||Math.abs(gy-P.cy)>P.ry*1.6)return 9;
    return Math.hypot((gx-P.cx)/P.rx,(gy-P.cy)/P.ry)+(tkiRausch(gx*0.33,gy*0.33,saat+41)-0.5)*0.5+(tkiRausch(gx*1.3,gy*1.3,saat+42)-0.5)*0.12;
  }
  function tkiSchlammWert(gx,gy,saat){
    const S=TKI_KURS.gabel.schlamm; if(Math.abs(gx-S.gx)>S.halb*1.6||gy<S.gy0-3||gy>S.gy1+3)return 9;
    const mx=(S.gy0+S.gy1)/2, hy=(S.gy1-S.gy0)/2;
    // langer Streifen mit leicht gerundeten Enden (hoher Exponent), Rand mit Rauschen: der Weg selbst, 12 m lang
    return Math.pow(Math.pow(Math.abs(gx-S.gx)/S.halb,3.4)+Math.pow(Math.abs(gy-mx)/hy,7),1/3.4)+(tkiRausch(gx*0.4,gy*0.4,saat+43)-0.5)*0.34;
  }
  // steht ein Punkt im Schlammstreifen (Rechteck mit etwas Rand; fuer das Einsinken der Figuren)
  function tkiImSchlamm(gx,gy){ const S=TKI_KURS.gabel.schlamm; return Math.abs(gx-S.gx)<S.halb+0.1&&gy>S.gy0-0.4&&gy<S.gy1+0.4; }

  // ---- Boden: gemalt, einmal in eine Zwischenflaeche (Pixelstil; Sand/Kies auf Gras, Randsteine, Wasser, Schlamm, Raender mit Rauschen) -------------------
  function tkiBodenBauen(saat){
    const T=TKI_T0, B=TKI_KURS, U0=-0.5*B.tiefe, M=B.mauer, g=tkiGitter();
    const rw=Math.ceil(0.5*(B.breite+B.tiefe)*T)+2, rh=Math.ceil(0.25*(B.breite+B.tiefe)*T)+2;
    const cvs=document.createElement("canvas"); cvs.width=rw; cvs.height=rh;
    const c=cvs.getContext("2d"), img=c.createImageData(rw,rh), D=img.data;
    const GR=["#3f7a31","#468436","#4d8d3c","#58983f","#2f5f2a"].map(tkiHex);
    const S=["#cdb07a","#c5a56c","#bd9b62","#d4ba86"].map(tkiHex);
    const KIES=["#b9ad90","#b0a384","#a89a7b","#c3b898"].map(tkiHex);
    const RAND=tkiHex("#7a6240"), STEIN=["#9a9a96","#b3b3ad","#76766f"].map(tkiHex), WALD=tkiHex("#1d3c22");
    const WT=["#1d5878","#256e8e","#3187a2","#4ea0b4"].map(tkiHex), SCHAUM=tkiHex("#d6ece8"), NASS=["#6d5c3d","#7a6848","#5f5035"].map(tkiHex);
    const MU=["#4c3a2c","#58432f","#654c36","#3f3025"].map(tkiHex);
    const F=B.felder;
    for(let py=0;py<rh;py++)for(let px=0;px<rw;px++){
      const U=px/T+U0, V=py/T, gx=2*V+U, gy=2*V-U;
      if(gx<0||gy<0||gx>B.breite||gy>B.tiefe)continue;
      const i=(py*rw+px)*4, h=kernHash(px,py,saat+5);
      let col=null;
      // Wasser: der Teich um die Bruecke (organischer Rand, Schaum, nasser Uferstreifen)
      const wr=tkiTeichWert(gx,gy,saat);
      if(wr<1.16){
        if(wr<1.0){
          const n=tkiRausch(gx*0.7,gy*0.7,saat+44)*0.6+tkiRausch(gx*2.6,gy*2.6,saat+45)*0.4;
          col=WT[wr<0.45?0:wr<0.72?(n<0.55?0:1):wr<0.92?(n<0.45?1:2):(n<0.5?2:3)];
          if(h>0.992)col=WT[3]; else if(h<0.012)col=WT[0];
          const ringe=Math.sin((gx*1.7+gy*0.9)+tkiRausch(gx*0.5,gy*0.5,saat+46)*6);          // feine Wellenlinien
          if(ringe>0.93&&wr>0.5)col=WT[3];
          if(wr>0.93)col=h<0.5?SCHAUM:col;
        }else{
          col=NASS[h<0.3?2:h<0.7?1:0];
          if(kernHash(Math.floor(gx*1.9),Math.floor(gy*1.9),saat+47)<0.12)col=STEIN[1];
        }
      }
      if(!col){
        // Weg (Breite schwankt) und Stationsfelder, Raender mit Rauschen
        let dwv=tkiGitterWert(g,g.dw,gx,gy)-1.0*tkiRausch(gx*0.18,gy*0.18,saat+11);
        const dfv=tkiGitterWert(g,g.df,gx,gy), dfeld=dfv+(tkiRausch(gx*0.5,gy*0.5,saat+12)-0.5)*1.6;
        const d=Math.min(dwv,dfeld)+(tkiRausch(gx*1.4,gy*1.4,saat+13)-0.5)*0.7;
        if(d<-0.3){
          const imFeld=dfeld<-0.4;
          const n=tkiRausch(gx*0.5,gy*0.5,saat+1)*0.6+tkiRausch(gx*2.2,gy*2.2,saat+2)*0.4;
          const kies=(imFeld&&((Math.abs(gx-F.mauer.cx)<F.mauer.hx+1&&Math.abs(gy-F.mauer.cy)<F.mauer.hy+1)||(Math.abs(gx-F.tueren.cx)<F.tueren.hx+0.5&&Math.abs(gy-F.tueren.cy)<F.tueren.hy+0.5)));
          const pal=kies?KIES:S;
          col=pal[n<0.33?2:n<0.5?1:n<0.68?0:3];
          if(h<0.05)col=[col[0]*0.78,col[1]*0.76,col[2]*0.72]; else if(h>0.975)col=[Math.min(255,col[0]*1.12),Math.min(255,col[1]*1.12),Math.min(255,col[2]*1.1)];
          // Trittspuren vor der Mauer: dunkle Flecken
          const tx=gx-M.gx, ty=gy-(M.gy+2.2);
          if(tx*tx*0.04+ty*ty*0.12<1&&tkiRausch(gx*1.6,gy*1.6,saat+20)>0.62)col=[col[0]*0.86,col[1]*0.82,col[2]*0.76];
          // Schlammpfad: dunkler, nasser Streifen mit hellen Nassstellen
          const sm=tkiSchlammWert(gx,gy,saat);
          if(sm<1.0){
            const nn=tkiRausch(gx*0.9,gy*0.9,saat+48)*0.6+tkiRausch(gx*3.1,gy*3.1,saat+49)*0.4;
            col=MU[nn<0.3?3:nn<0.5?0:nn<0.7?1:2];
            if(h>0.965)col=[132,106,84]; else if(h<0.04)col=[34,26,20];
            const bl=tkiRausch(gx*2.2,gy*2.2,saat+50); if(bl>0.78&&bl<0.8)col=[168,140,112];
          }else if(sm<1.1)col=[col[0]*0.62,col[1]*0.58,col[2]*0.52];
        }else if(d<0.45){
          col=RAND;
          const sh=kernHash(Math.floor(gx*1.7),Math.floor(gy*1.7),saat+9);
          if(sh<0.26){ const fy=(gy*1.7)%1; col=STEIN[fy<0.4?1:fy<0.8?0:2]; }
          else if(h<0.2)col=[col[0]*0.82,col[1]*0.8,col[2]*0.78];
        }else{
          const n=tkiRausch(gx*0.33,gy*0.33,saat)*0.62+tkiRausch(gx*1.3,gy*1.3,saat+3)*0.38;
          col=GR[n<0.3?4:n<0.42?0:n<0.58?1:n<0.72?2:3];
          if(h<0.022)col=GR[4]; else if(h>0.986)col=[116,176,90]; else if(h>0.4996&&h<0.5006)col=[238,230,205]; else if(h>0.7496&&h<0.7506)col=[232,196,70];
          // Waldrand der Welt: dunkler Streifen innen, Rauschen im Uebergang
          const e=Math.min(gx,B.breite-gx,gy,B.tiefe-gy), f=tkiGl(5.5,0.5,e+(tkiRausch(gx*0.6,gy*0.6,saat+7)-0.5)*3);
          if(f>0)col=[col[0]+(WALD[0]-col[0])*f,col[1]+(WALD[1]-col[1])*f,col[2]+(WALD[2]-col[2])*f];
        }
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
  // Voreinstellungen: [gx, gy, T, Fokushoehe in m]
  const TKI_KAMERA_ORTE=Object.freeze({
    start:[11.5,88,48,0.8], fegearm:[38.4,87.2,52,1.2], gabelung:[59.6,58.5,36,0.3], bruecke:[43.6,56,62,1.0], tueren:[58,57.5,58,1.6], seil:[44.4,52.2,84,1.0], kanone:[76,43.5,44,0.8],
    mauer:[96,25,48,1], ziel:[113,12,48,0.8], totale:[49,75,30,0], totale2:[67,50,28,0], totale3:[84,36,28,0], regie:null,
    nah:[96,24.5,66,1.3], kontakt:[95.4,24.4,84,2.9]
  });
  // zusaetzliche Voreinstellungen des langen Kurses (ueberschreiben gleichnamige): Ziel liegt weiter hinten
  const TKI_KAMERA_ORTE_LANG=Object.freeze({dornen:[116,13,48,0.8],leucht:[136,12.5,48,0.4],band:[156,12.5,48,0.8],waechter:[173,12,48,0.8],raetsel:[192,12,48,0.8],grube:[213,12.5,44,0.8],ziel:[233,12,48,0.8]});
  function tkiKameraBei(t,plan){
    const s=plan.kamera; let i=0;
    while(i<s.length-2&&t>=s[i+1][0])i++;
    const a=s[i], b=s[i+1], q=tkiGl(a[0],b[0],t);
    return [a[1]+(b[1]-a[1])*q, a[2]+(b[2]-a[2])*q, a[3]+(b[3]-a[3])*q, a[4]+(b[4]-a[4])*q];
  }
  function tkiKameraWaehlen(opt,t,plan){
    const k=opt.kamera;
    if(k&&typeof k==="object"&&Number.isFinite(k.gx)&&Number.isFinite(k.gy))return {name:"frei",gx:k.gx,gy:k.gy,T:Number.isFinite(k.T)?k.T:48,h:Number.isFinite(k.h)?k.h:0};
    if(typeof k==="string"&&TKI_KURS.name==="lang"&&TKI_KAMERA_ORTE_LANG[k]){ const o=TKI_KAMERA_ORTE_LANG[k]; return {name:k,gx:o[0],gy:o[1],T:o[2],h:o[3]}; }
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

  // ---- Zeitplan (61-16) und Zustand eines Laeufers zur Zeit t ------------------------------------------------------------------------------
  function tkiZeitplan(){
    tkiKursWaehlen("kurz");
    const schl="plan2";
    if(!tkiZeitplanSpeicher||tkiZeitplanSpeicher.schluessel!==schl)tkiZeitplanSpeicher={schluessel:schl,plan:tkiPlanBauen()};
    return tkiZeitplanSpeicher.plan;
  }
  // Plan der Vorschau (Scheibe 3c): standardmaessig die RECHNUNG abspielen (61-18, tkPoolRennen aus 63-11), mit {gestellt:true} bzw. {rechnung:false} die feste Szene (61-16, Rueckfall).
  // Je Saat ein Plan, hoechstens sechs gemerkt; die Antwort der Sonde nennt quelle.
  const tkiAnzeigePlaene=new Map();
  function tkiAnzeigePlan(opt){
    const o=opt||{}, gest=(o.gestellt===true)||(o.rechnung===false);
    if(gest){ tkiKursWaehlen("kurz"); return tkiZeitplan(); }
    const kurs=o.kurs==="lang"?"lang":"kurz", saat=Number.isFinite(o.saat)?(o.saat|0):7, schl="rechnung-"+kurs+"-"+saat;
    tkiKursWaehlen(kurs);
    let p=tkiAnzeigePlaene.get(schl);
    if(!p){ p=tkiRechnungPlanBauen({saat,kurs}); if(tkiAnzeigePlaene.size>=6)tkiAnzeigePlaene.delete(tkiAnzeigePlaene.keys().next().value); tkiAnzeigePlaene.set(schl,p); }
    return p;
  }
  // {gx,gy,z,m,dx,dy,s,lunge,sturzP}; vor dem ersten Punkt steht er in seiner Wellenbox, nach dem letzten im Auslauf
  function tkiLaeuferBei(sp,t){
    const P=sp.K;
    if(t<=P[0].t)return {gx:P[0].gx,gy:P[0].gy,z:0,m:"w",dx:P[0].dx,dy:P[0].dy,s:0,wartet:true};
    if(t>=P[P.length-1].t){ const l=P[P.length-1]; return {gx:l.gx,gy:l.gy,z:l.z,m:"s",dx:l.dx,dy:l.dy,s:l.s,fertig:true}; }
    let i=0; while(i<P.length-2&&t>=P[i+1].t)i++;
    const a=P[i], b=P[i+1];
    let q=(t-a.t)/Math.max(1e-6,b.t-a.t);
    if(a.m==="k")q=q*q*(3-2*q);
    if(a.m==="f")q=1-(1-q)*(1-q);                                     // Rueckwurf: schnell weg, dann ausrollen
    const r={gx:a.gx+(b.gx-a.gx)*q,gy:a.gy+(b.gy-a.gy)*q,z:a.z+(b.z-a.z)*q+(a.arc?a.arc*4*q*(1-q):0),m:a.m,dx:a.dx,dy:a.dy,s:a.s+(b.s-a.s)*q};
    if(a.m==="a")r.lunge=0.2*(1-Math.min(0.98,q));
    if(a.m==="f"){ r.sturzP=(t-a.tf)/0.9; if(b.m!=="f")r.sturzRest=b.t-t; }   // Rest bis zum Aufstehen im letzten Sturz-Abschnitt
    return r;
  }

  // ---- Statische Kulisse: Baeume, Buesche, Felsen, Tribuene, Zuschauer, Tore, Mauer, Seil, Podeste, Stationen (Liste mit Tiefenschluessel gx+gy) ------------------------
  function tkiStatisch(saat){
    if(tkiStatischSpeicher&&tkiStatischSpeicher.saat===saat)return tkiStatischSpeicher.liste;
    const B=TKI_KURS, M=B.mauer, L=[], g=tkiGitter();
    const dist=(gx,gy)=>{
      let d=Math.min(tkiGitterWert(g,g.dw,gx,gy),tkiGitterWert(g,g.df,gx,gy))-0.2;
      const w=tkiTeichWert(gx,gy,saat); if(w<1.35)d=Math.min(d,(w-1.35)*6);
      const s=tkiSchlammWert(gx,gy,saat); if(s<1.3)d=Math.min(d,(s-1.3)*6);
      return d;
    };
    const add=(name,gx,gy,sc,o)=>L.push(Object.assign({name,gx,gy,sc,key:gx+gy},o||{}));
    // Wald und Buesche: ueber die ganze Welt gestreut, nie auf dem Weg, dichter am Rand
    const baeume=["baum_1","baum_2","baum_3","baum_4","baum_1","baum_2"];
    for(let i=0;i<1700;i++){
      const gx=kernHash(i,1,saat+30)*B.breite, gy=kernHash(i,2,saat+30)*B.tiefe, d=dist(gx,gy);
      const e=Math.min(gx,B.breite-gx,gy,B.tiefe-gy), dicht=e<7?1:(e<16?0.4:0.13);
      if(d<2.8||kernHash(i,3,saat+30)>dicht)continue;
      const r=kernHash(i,4,saat+30), art=r<0.80?baeume[Math.floor(kernHash(i,5,saat+30)*6)]:(r<0.84?"kirsch":(r<0.95?"busch":(r<0.98?"pflanze":"fels_klein")));
      const sc=(art.startsWith("baum")?2.7:art==="kirsch"?2.5:art==="busch"?1.5:art==="pflanze"?1.5:1.5)*(0.86+0.3*kernHash(i,6,saat+30));
      add(art,gx,gy,sc,{flip:kernHash(i,7,saat+30)<0.5,schatten:art.startsWith("baum")||art==="kirsch"?1:0.6});
    }
    for(let i=0;i<14;i++){ const gx=2+kernHash(i,11,saat+31)*(B.breite-4), gy=2+kernHash(i,12,saat+31)*(B.tiefe-4); if(dist(gx,gy)>5)add("fels",gx,gy,1.35+0.4*kernHash(i,13,saat+31),{flip:kernHash(i,14,saat+31)<0.5,schatten:1}); }
    // Start: vier Wellenboxen, Tor, Wegweiser, Tribuene mit Zuschauern am hinteren Rand
    B.pens.forEach((p,i)=>add("startgatter",p[0],p[1],1.0,{key:p[0]+p[1]-0.2,schatten:0,pen:i}));
    add("bogen",B.startTor.gx,B.startTor.gy,1.6,{schatten:0,schild:"START",key:B.startTor.gx+B.startTor.gy});
    add("wegweiser",28.6,90.6,1.0,{schatten:0.7});
    add("bank",21.5,95.7,1.2,{flip:true,schatten:0.7}); add("bank",24.2,96.6,1.2,{flip:true,schatten:0.7});
    // Zuschauerreihen: hinten (gx klein / gy klein), Tribuene an den Ecken
    const fans=(n,gx0,gy0,dgx,dgy,tag,sc)=>{ for(let i=0;i<n;i++){ const gx=gx0+dgx*i, gy=gy0+dgy*i; add(((i+tag)%2)?"pub_s0":"pub_s1",gx,gy,sc||1.4,{schatten:0,fan:true,nr:i*3+tag*5}); } };
    fans(6,-0.5,78.5,0,2.6,0,1.45); fans(5,3,78.0,2.7,0,1,1.45);
    add("tribuene",1.8,81.6,2.0,{schatten:0.5}); add("tribuene",9.5,78.6,2.0,{schatten:0.5,flip:true});
    // Mauerfeld: Mauer (15,9 m lang, 2,6 m hoch), Seil, Podeste, Zuschauer am hinteren Rand
    add("mauer",M.gx,M.gy,1.6,{key:M.gx+M.gy+0.2,schatten:0,mauer:true});
    add("seil",B.bahnen.seil,M.vorn+0.78,0.98,{key:M.gx+M.gy+0.45,schatten:0,seil:true});
    for(const lx of [B.bahnen.r1,B.bahnen.r2,B.bahnen.r3])add("podest",lx,M.gy+1.3,0.55,{key:lx+M.gy+1.25,schatten:0.5});
    fans(8,M.gx-9.8,M.gy-7.4,0,2.1,1,1.4); fans(8,M.gx-8.6,M.gy-7.8,2.2,0,0,1.4);
    add("tribuene",M.gx+9.2,M.gy-5.4,2.0,{schatten:0.5}); add("tribuene",M.gx+6,M.gy-8.6,2.0,{schatten:0.5,flip:true});
    // Ziel: Tor, Zielband, Zuschauer
    add("bogen",B.zielTor.gx,B.zielTor.gy,1.6,{schatten:0,schild:"ZIEL",key:B.zielTor.gx+B.zielTor.gy});
    add("zielband",B.zielLinie+0.3,B.zielTor.gy,1.15,{schatten:0,band:true,key:B.zielLinie+B.zielTor.gy+0.3});
    fans(8,B.zielTor.gx-0.5,B.zielTor.gy-9.6,2.2,0,0,1.4); fans(6,B.zielLinie+14,B.zielTor.gy-8,0,2.2,1,1.4);
    add("tribuene",B.zielLinie+9,B.zielTor.gy-8.8,2.0,{schatten:0.5}); add("tribuene",B.zielLinie+15,B.zielTor.gy-3.5,2.0,{schatten:0.5,flip:true});
    // Stationen (61-17): Fegearm, Bruecke, Tueren, Kanone, Wegweiser, Zuschauer
    tkiStationenStatisch(add,fans,saat);
    L.sort((a,b)=>a.key-b.key);
    tkiStatischSpeicher={saat,liste:L};
    return L;
  }

  // ---- Zeichnen ---------------------------------------------------------------------------------------------------------------------------
  function tkiPropZeichnen(p,t,plan){
    if(p.fn)return tkiStationProp(p,t,plan);
    let e=tkiBild(p.name); if(!tkiBildDa(e))return false;
    if(p.fan)e={im:publikumBank(e.im,p.nr||0),fx:e.fx,fy:e.fy};
    const T=tkiF.T, ganz=!!(p.fan||p.name==="tribuene");
    let k=T/48*p.sc; if(ganz)k=Math.max(1,Math.round(k*tkiKx))/tkiKx;
    const w=e.im.naturalWidth*k, h=e.im.naturalHeight*k;
    const q=tkiBildPunkt(p.gx,p.gy,0);
    if(ganz){ q[0]=Math.round(q[0]*tkiKx)/tkiKx; q[1]=Math.round(q[1]*tkiKx)/tkiKx; }
    if(q[0]<-w||q[0]>W+w||q[1]<-60||q[1]>H+h)return true;
    if(p.fan){ // Rasenfleck unter den Fuessen: auch am Weltrand steht die Reihe auf Gras, nicht auf dem dunklen Untergrund
      ctx.save(); ctx.fillStyle="#3b7a3a"; ctx.globalAlpha=0.9; ctx.beginPath(); ctx.ellipse(q[0],q[1]-h*0.03,w*0.46,w*0.1,0,0,6.283); ctx.fill(); ctx.globalAlpha=0.5; ctx.fillStyle="#58a04a"; ctx.beginPath(); ctx.ellipse(q[0]-w*0.04,q[1]-h*0.05,w*0.32,w*0.06,0,0,6.283); ctx.fill(); ctx.restore();
    }
    if(p.schatten){
      ctx.save(); ctx.globalAlpha=0.26*p.schatten; ctx.fillStyle="#0a1208";
      ctx.beginPath(); ctx.ellipse(q[0],q[1]+h*0.02,w*0.32,w*0.11,0,0,6.283); ctx.fill(); ctx.restore();
    }
    if(p.mauer){ tkiMauerZeichnen(e,k,q); return true; }
    ctx.save(); ctx.imageSmoothingEnabled=false;
    if(ganz)ctx.translate(q[0],q[1]); else ctx.translate(Math.round(q[0]),Math.round(q[1]));
    if(p.flip)ctx.scale(-1,1);
    const fx=p.flip?(e.im.naturalWidth-e.fx):e.fx;
    if(p.band&&t>=plan.tReiss){
      // Zielband gerissen: die Mitte der Latte fehlt, zwei Fetzen fallen
      const bx0=(e.im.naturalWidth*0.30-fx)*k, bx1=(e.im.naturalWidth*0.70-fx)*k;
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
    ctx.save(); ctx.translate((92-fx)*k, (-e.fy+64)*k); ctx.transform(1,-0.5,0,1,0,0);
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
  // Motor-Uhr (nur fuer die Treffer-/Sturz-Animation der Figuren, die an der globalen Zeit `t` haengt; nicht an unserer Schleifenzeit)
  const tkiMotorUhr=()=>t;
  // Eine Figur: Bodenschatten und Ring am Boden, die Figur selbst mit allen acht Richtungen ueber zeichneSprite (wie das Zeitfahren), Kuerzel darunter.
  // z.m: l/k gehen, s/w/b stehen, a Angriff-Bild (z.lunge), f Treffer-Bild (z.sturzP 0..1, Rueckwurf); z.z < 0 = im Wasser (bis zu den Hueften)
  function tkiFigurZeichnen(lf,z,gerade){
    const T=tkiF.T, sk=T*0.0308, fuss=tkiBildPunkt(z.gx,z.gy,0), pos=tkiBildPunkt(z.gx,z.gy,z.z);
    const sx=0.5*(z.dx-z.dy), sy=0.25*(z.dx+z.dy);
    const k8=((Math.round(Math.atan2(sy,sx)/(Math.PI/4))%8)+8)%8;
    const bewegt=(z.m==="l"||z.m==="k"), gebueckt=z.m==="b", sturz=z.m==="f", imSchl=z.z<-0.03&&tkiImSchlamm(z.gx,z.gy), wasser=z.z<-0.05&&!imSchl;
    const farbe=bahnSeitenFarbe(lf.seite);
    // Boden: Schatten und Ring bleiben unten, auch wenn die Figur auf der Mauer steht
    const deck=ctx.globalAlpha;
    ctx.save();
    if(!wasser){ ctx.fillStyle="#000"; ctx.globalAlpha=0.28*deck; ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1],T*0.2,T*0.075,0,0,6.283); ctx.fill(); }
    ctx.globalAlpha=deck*(z.z>0.4?0.5:(wasser?0.55:0.9)); ctx.strokeStyle=farbe; ctx.lineWidth=1.6; ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1],T*0.3,T*0.15,0,0,6.283); ctx.stroke();
    ctx.restore();
    const u=lf.arg;
    u.vx=bewegt?sx*8:0; u.vy=bewegt?sy*8:0;
    u.vizBlick=BLICK_8_AUF_4[k8]; u.vizBlick8=k8;
    const strideM=z.m==="k"?0.55:1.7;
    u.vizAniPhase=bewegt?(z.s/strideM)+lf.id*0.37:undefined;
    u.lunge=(z.m==="a"&&z.lunge>0)?z.lunge:0; u.down=false; u.vizSturz=sturz;
    // Treffer-Bild: die Figur spielt den Streifen ab dem Beginn des Sturzes (aus unserer Zeit), nicht aus der Motor-Uhr
    if(sturz){ try{ pixelAnzeige.set(u,{hp:u.hp,trefferT:-1e9,downT:tkiMotorUhr()-tkiK(z.sturzP,0,1.2)*0.9}); }catch(e){} }
    const posZurueck=tkiDsPose(u,z.pose?z:null);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    // im Wasser: bis zur Huefte versunken (Figur tiefer gezeichnet, unten abgeschnitten)
    if(wasser){ ctx.beginPath(); ctx.rect(0,0,W,fuss[1]-T*0.21+(z.z<-0.25?0:T*0.1)); ctx.clip(); }
    else if(imSchl){ ctx.beginPath(); ctx.rect(0,0,W,fuss[1]+T*0.02); ctx.clip(); }         // Schlamm: die Beine verschwinden unter der Oberflaeche (Figur ist um z abgesenkt)
    const x=pos[0], y=pos[1]-16;
    // Getroffene kippen sichtbar um (um den Fusspunkt), bleiben liegen und stehen wieder auf; die Standardfigur hat ihr eigenes Sturzbild
    if(sturz&&Object.prototype.hasOwnProperty.call(PIXEL_FIGUREN,lf.n)){
      const q=tkiK((z.sturzP||0)/0.3,0,1)*(z.sturzRest!=null?tkiK(z.sturzRest/0.25,0,1):1);
      ctx.translate(pos[0],pos[1]-T*0.12*q); ctx.rotate((sx>=0?-1:1)*1.45*q); ctx.translate(-pos[0],-pos[1]);
    }
    if(posZurueck.kipp){ ctx.translate(pos[0],pos[1]); ctx.rotate((sx>=0?-1:1)*posZurueck.kipp); ctx.translate(-pos[0],-pos[1]); }
    if(posZurueck.sprung)ctx.translate((sx>=0?1:-1)*posZurueck.sprung*2,-posZurueck.sprung);
    ctx.translate(x,y+16); ctx.scale(sk,sk*(gebueckt?0.78:1)); if(gebueckt)ctx.rotate(0.14*(sx>=0?1:-1)); ctx.translate(-x,-(y+16));
    zeichneSprite(ctx,u,x,y);
    ctx.restore();
    posZurueck();
    if(imSchl){
      // Schlammkante um die Beine: dunkler Wulst mit hellem Rand oben, ein Klumpen daneben
      const wr=T*(0.27+Math.min(0.12,-z.z*0.3)); ctx.save();
      ctx.fillStyle="rgba(46,30,20,.94)"; ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1]+T*0.01,wr,wr*0.4,0,0,6.283); ctx.fill();
      ctx.strokeStyle="rgba(150,118,88,.9)"; ctx.lineWidth=Math.max(1.4,T*0.03); ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1]+T*0.01,wr,wr*0.4,0,Math.PI*1.05,Math.PI*1.95); ctx.stroke();
      ctx.fillStyle="rgba(74,52,36,.95)"; ctx.beginPath(); ctx.ellipse(fuss[0]+wr*0.7,fuss[1]-T*0.01,wr*0.22,wr*0.1,0,0,6.283); ctx.fill();
      ctx.restore();
    }
    if(wasser){
      // Wellenringe am Wasserspiegel um die Beine
      const r0=T*0.30; ctx.save(); ctx.strokeStyle="rgba(214,236,232,.8)"; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1]-T*0.16,r0,r0*0.42,0,0,6.283); ctx.stroke();
      ctx.globalAlpha=0.5; ctx.beginPath(); ctx.ellipse(fuss[0],fuss[1]-T*0.16,r0*1.45,r0*0.6,0,0,6.283); ctx.stroke(); ctx.restore();
    }
    if(gerade&&gerade.hand){
      ctx.save(); ctx.fillStyle="#f3d9a4"; ctx.strokeStyle="#4a3418"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(pos[0]+T*0.02,pos[1]-T*0.38,T*0.1,T*0.05,0,0,6.283); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  // Kuerzel ueber dem Kopf, nie unter den Fuessen. Voll (Schrift gross, deckend) nur fuer Fokus-Laeufer und Beteiligte der laufenden Aktion, alle anderen leise (kleiner, durchscheinend);
  // zwei Kuerzel liegen nie uebereinander: wer kollidiert, rutscht in Zeilenschritten nach oben, ein leises Kuerzel, das mehr als zwei Zeilen hochmuesste, entfaellt.
  // Reine Rechnung (kein ctx), damit der Waechter dieselben Rechtecke prueft, die gezeichnet werden. L = [{x,y,prio,txt}] (Fusspunkt im Bild, y schon mit Hoehe), T = Pixel je Rautenbreite.
  function tkiKuerzelLegen(L,T,Wd,Hd){
    const pxV=Math.max(12,Math.round(T*0.27)), pxL=Math.max(9,Math.round(pxV*0.78)), kopf=T*1.62, gelegt=[], out=[];
    const ord=L.map((a,i)=>i).sort((a,b)=>(L[b].prio-L[a].prio)||(a-b));
    for(const i of ord){
      const a=L[i], voll=a.prio>0, px=voll?pxV:pxL, w=Math.round(a.txt.length*px*0.7+6), h=px+4, x0=a.x-w/2;
      let y1=a.y-kopf-3, n=0, ok=false;
      for(;n<=(voll?6:2);n++){
        const y0=y1-n*(h+1)-h;
        if(!gelegt.some(r=>x0<r.x+r.w+2&&x0+w+2>r.x&&y0<r.y+r.h+1&&y0+h+1>r.y)){ const r={i,x:x0,y:y0,w,h,px,voll,txt:a.txt,stufe:n}; gelegt.push(r); out.push(r); ok=true; break; }
      }
    }
    return out;
  }
  // Fokus: Laeufer der Ereignisse, die jetzt laufen und der Kamera am naechsten sind (wer und ziel); im Start alle acht; sonst der Laeufer, der der Bildmitte am naechsten steht
  function tkiFokusSatz(t,plan,kam,laeufer){
    const S=new Set(), cx=tkiIsoU(kam[0],kam[1]), cy=tkiIsoV(kam[0],kam[1])-(kam[3]||0)*TKI_HM;
    if(t<2.6){ for(let i=0;i<laeufer;i++)S.add(i); return S; }
    let best=null, bd=1e9;
    for(const e of plan.ereignisse){ if(!(t>=e.t0&&t<=e.t1)||e.gx==null||e.zeigen===false)continue; const d=Math.hypot(tkiIsoU(e.gx,e.gy)-cx,tkiIsoV(e.gx,e.gy)-cy); if(d<bd){ bd=d; best=e; } }
    if(best){ if(best.wer!=null)S.add(best.wer); if(best.ziel!=null)S.add(best.ziel); if(best.id==="fegSchub")S.add(3); }
    if(!S.size){ let nb=-1, nd=1e9; plan.spuren.forEach((sp,i)=>{ const z=tkiLaeuferBei(sp,t), d=Math.hypot(tkiIsoU(z.gx,z.gy)-cx,tkiIsoV(z.gx,z.gy)-cy); if(d<nd){ nd=d; nb=i; } }); if(nb>=0)S.add(nb); }
    return S;
  }
  let tkiKuerzelLetzte=[];
  function tkiKuerzelZeichnen(marken,t,plan,kam){
    const T=tkiF.T, fok=tkiFokusSatz(t,plan,[kam.gx,kam.gy,T,kam.h],marken.length);
    const L=marken.map(([lf,z,i])=>{ const q=tkiBildPunkt(z.gx,z.gy,z.z); return {x:q[0],y:q[1],prio:fok.has(i)?1:0,txt:kernKuerzel({n:lf.n})}; });
    const R=tkiKuerzelLegen(L,T,W,H); tkiKuerzelLetzte=R.map(r=>({x:Math.round(r.x),y:Math.round(r.y),w:r.w,h:r.h,txt:r.txt,voll:r.voll}));
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    for(const r of R){
      const [lf]=marken[r.i]; ctx.font="800 "+r.px+"px "+ZF_SCHRIFT; ctx.globalAlpha=r.voll?1:0.62; ctx.lineWidth=r.voll?2.6:2; ctx.strokeStyle="rgba(8,10,14,.9)";
      ctx.strokeText(r.txt,r.x+r.w/2,r.y+r.h-3); ctx.fillStyle=bahnSeitenFarbe(lf.seite); ctx.fillText(r.txt,r.x+r.w/2,r.y+r.h-3);
    }
    ctx.restore();
  }
  // Einblender (gestellt, wie der Einblender im Spiel nur als Anzeige in der Vorschau): links oben in der Ecke, schmal, damit Tor, Mauerkrone und Figuren frei bleiben;
  // Familien-Etikett aus dem Karteiblatt, Titel, Zeile
  function tkiEinblender(titel,zeile,farbe,etikett){
    const px=Math.round(Math.max(14,H*0.036)), bw=Math.min(W*0.52,Math.max(W*0.3,(zeile.length*px*0.5+px*3.2))), bh=px*2.4, x=Math.round(W*0.012), y=Math.round(H*0.03);
    ctx.save();
    ctx.fillStyle="rgba(12,16,24,.88)"; ctx.beginPath(); ctx.roundRect(x,y,bw,bh,8); ctx.fill();
    ctx.fillStyle=farbe; ctx.fillRect(x,y+4,5,bh-8);
    ctx.textBaseline="middle"; ctx.textAlign="left";
    ctx.font="800 "+Math.round(px*0.92)+"px 'RaniraSeason',Georgia,serif"; ctx.fillStyle=farbe; ctx.fillText(titel.toUpperCase(),x+px*0.7,y+bh*0.33);
    ctx.font="700 "+Math.round(px*0.88)+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle="#eef1f6"; ctx.fillText(zeile,x+px*0.7,y+bh*0.72);
    if(etikett){ ctx.textAlign="right"; ctx.font="700 "+Math.round(px*0.58)+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle="rgba(238,241,246,.72)"; ctx.fillText(etikett,x+bw-px*0.6,y+bh*0.33); }
    ctx.restore();
  }

  function tkiVorschauZeichnen(opt){
    const saat=Number.isFinite(opt.saat)?(opt.saat|0):7;
    const plan=opt.plan||tkiAnzeigePlan(opt); const TL=plan.L;
    let t=Number.isFinite(opt.t)?opt.t:0; t=opt.plan?Math.max(0,Math.min(TL,t)):((t%TL)+TL)%TL;
    try{ cvScharf.pruefe(); }catch(e){}
    const streit=tkiDsAktiv(plan,t);   // Stoeren und Streit (61-24)
    let kam=tkiKameraWaehlen(opt,t,plan); if(streit&&!opt.kamera)kam=tkiDsKamera(streit,kam);
    const laeufer=opt.liste||tkiLaeuferListe(), boden=tkiBoden(saat), stat=tkiStatisch(saat);
    const T=tkiK(kam.T,20,streit?TKI_DS.tMax:120);
    tkiF={cx:tkiIsoU(kam.gx,kam.gy),cy:tkiIsoV(kam.gx,kam.gy)-(kam.h||0)*TKI_HM,T,ox:W*0.5,oy:H*(opt.oy||0.58)};
    ctx.clearRect(0,0,W,H);
    ctx.save(); tkiGeraeteFaktorLesen();
    ctx.fillStyle="#1d3c22"; ctx.fillRect(0,0,W,H);
    // gemalter Boden: Pixelstil, scharf skaliert
    ctx.imageSmoothingEnabled=false;
    const s=T/TKI_T0, sx0=tkiF.ox+T*(-0.5*TKI_KURS.tiefe-tkiF.cx), sy0=tkiF.oy+T*(0-tkiF.cy);
    ctx.drawImage(boden.cv,Math.round(sx0),Math.round(sy0),Math.round(boden.rw*s),Math.round(boden.rh*s));
    // Boden-Markierungen: Start- und Ziellinie, Schatten der Mauer
    tkiLinieZeichnen(TKI_KURS.startTor.gx-0.3,TKI_KURS.startTor.gy-4.2,TKI_KURS.startTor.gy+4.2,0.6);
    tkiLinieZeichnen(TKI_KURS.zielLinie-0.3,TKI_KURS.zielTor.gy-4.2,TKI_KURS.zielTor.gy+4.2,0.6);
    const M=TKI_KURS.mauer; tkiSchattenStreifen(M.gx-M.halb+0.5,M.gx+M.halb-0.5,M.vorn-0.1,M.vorn+1.1,0.3);
    // Boden-Effekte der Stationen: Keil und Zifferblatt des Fegearms, Wellen, Zielring und Krater der Kanone
    tkiBodenEffekte(t,plan);
    // Staub am Start
    plan.spuren.forEach((sp)=>{ if(sp.K.length){ const a=sp.K[0]; tkiStaub(a.gx+0.4,a.gy,0,a.t,t,0.8); } });
    // Szene nach Tiefe sortiert: Kulisse und Figuren in einer Reihe
    const items=[];
    for(const p of stat)items.push({k:p.key,p});
    laeufer.forEach((lf,i)=>{
      let z=tkiLaeuferBei(plan.spuren[i],t);
      const ds=tkiDsZustand(plan,streit,i,z); if(ds)z=ds; else { const n=tkiDsNach(plan,i,t); if(n)z={...z,gx:z.gx+n.gx,gy:z.gy+n.gy}; }
      let key=z.gx+z.gy;
      // an der Mauer: wer vor der Mauer steht (gy > Front) wird nach ihr gemalt, wer dahinter steht vor ihr; auf der Krone nach ihr
      if(Math.abs(z.gx-M.gx)<M.halb+0.4&&z.gy>M.gy-3&&z.gy<M.gy+5){
        const band=M.gx+M.gy+0.2;
        key=(z.z>0.9||z.gy>M.gy+0.35)?band+0.4+(z.gy-M.gy)*0.01+z.z*0.001:band-0.4;
        if(z.z>0.9&&z.gy<M.gy+0.35)key=band+0.3;
      }
      key=tkiStationTiefe(key,z,i,plan);
      // Die Streitenden stehen vorn: Unbeteiligte in ihrer Naehe werden blass und liegen dahinter
      let blass=false;
      if(streit&&streit.sz.idx&&streit.sz.idx.includes(i))key+=8; else if(streit&&streit.mix>0.3&&streit.sz.M){ if(Math.hypot(z.gx-streit.sz.M[0],z.gy-streit.sz.M[1])<TKI_DS.blassM)blass=true; }
      items.push({k:key+i*1e-4,lf,z,i,blass});
    });
    items.sort((a,b)=>a.k-b.k);
    const marken=[];
    for(const it of items){
      if(it.p){ tkiPropZeichnen(it.p,t,plan); continue; }
      if(it.blass){ ctx.save(); ctx.globalAlpha=TKI_DS.blass; }
      tkiFigurZeichnen(it.lf,it.z,null);
      if(it.blass)ctx.restore(); else marken.push([it.lf,it.z,it.i]);
    }
    tkiKuerzelZeichnen(marken,t,plan,kam);
    // Vordergrund der Stationen: Raeuberleiter-Haende, Helferpunkt, Spritzer, Funken, Einschlag, Schriftzuege
    tkiVordergrund(t,plan,laeufer);
    tkiDsOverlay(streit,plan,laeufer);
    ctx.restore();
    // Einblender aus dem Ereignis des Augenblicks
    const dsE=tkiDsEinblender(streit), eb=(opt.einblender!==false&&dsE!==false)?(dsE||tkiEinblenderWahl(t,plan,laeufer)):null;
    if(eb)tkiEinblender(eb.titel,eb.zeile,eb.farbe,eb.etikett);
    const bereit=laeufer.every(lf=>pixelFigurGeladen(lf.n))&&Object.keys(TKI_BILDER).every(n=>tkiBildDa(tkiBild(n)))&&tkiAnimGeladen();
    return {ok:true,bereit,t,quelle:plan.quelle||"gestellt",saat:plan.quelle==="rechnung"?plan.saat:null,ergebnis:plan.quelle==="rechnung"?{zielzeiten:plan.rechnung.zielzeiten.map(v=>+v.toFixed(2)),plaetze:plan.rechnung.plaetze}:null,kamera:{name:kam.name,gx:+kam.gx.toFixed(2),gy:+kam.gy.toFixed(2),T:+T.toFixed(1),h:+(kam.h||0).toFixed(2)},schleife:TL,tReiss:plan.tReiss,ereignis:eb?eb.id:null,
      laeufer:laeufer.map((lf,i)=>{ const z=tkiLaeuferBei(plan.spuren[i],t); return {n:lf.n,seite:lf.seite,gx:+z.gx.toFixed(2),gy:+z.gy.toFixed(2),z:+z.z.toFixed(2),m:z.m}; }),
      leinwand:[W,H],kuerzel:tkiKuerzelLetzte};
  }

  // ===================================================================================
  // SONDE: window.__arena.tkIsoVorschau({t, kamera, saat, einblender, rechnung, gestellt}) -- zeichnet die RECHNUNG (tkPoolRennen, Standard; saat = Saat der Rechnung und der Kulisse) bzw. mit gestellt:true die feste Szene (Rueckfall) auf die Arena-Leinwand #cv (kein Spiel noetig).
  // tkIsoPlan({saat, gestellt}) = Pruefauszug des Plans (quelle, Zielzeiten, Plaetze, Ereignisse, Kontakte, Nähe, Treffer, Regie).
  // t = Sekunden (Schleife plan.L, steht in der Antwort), kamera = "start"|"fegearm"|"gabelung"|"bruecke"|"tueren"|"seil"|"kanone"|"mauer"|"ziel"|"totale"|"totale2"|"totale3"|"nah"|"kontakt"
  // |{gx,gy,T,h} oder weggelassen (Regie-Spur), saat = Saat der Kulisse (Standard 7). Liefert {bereit, kamera, laeufer, ereignis ...}; bereit=false solange Bilder oder Figuren
  // noch laden (erneut aufrufen). tkIsoPlan() liefert den Zeitplan zur Pruefung (Abstaende, Ereignisse). Aufgerufen wird sondenTkIso nur an EINER Stelle: 90-03 mischt ihr
  // Objekt mit `...sondenTkIso()` in das window.__arena-Literal (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenTkIso(){ return {
    tkIsoVorschau:(opt)=>tkiVorschauZeichnen(opt||{}),
    tkIsoPlan:(opt)=>{ const o=opt||{}; if(o.gestellt===true||o.rechnung===false)return tkiPlanAuszug(); return tkrPlanAuszug(tkiAnzeigePlan(o)); },
    ...sondenTkPool(),
    ...sondenTkLive(),
  }; }
  // </hash-aus>
