  // <hash-aus> FELD-ISO (22.12.): gemeinsame Iso-Buehne fuer die Feldspiele; reine Anzeige, kein rr(), kein Schreibzugriff auf Spielerobjekte; zaehlt nicht zum Motor-Hash.
  // ==================== FELD-ISO: DAS GROSSE FELD IN DER RAUTE, KAMERA FOLGT (Chris 13.12. "immer 2D-isometrisch") =====================================
  // Gebaut fuer Football (61-31), so geschnitten, dass Hockey und Basketball es danach mitbenutzen: eine Disziplin meldet sich mit
  // feldIsoAnmelden(id,{...}) an und liefert nur, was bei ihr anders ist. Alles Gemeinsame steht hier.
  //
  // DIE UMRECHNUNG: die Simulation rechnet weiter in Leinwandpunkten (1240x470). `mx`/`my` (Welteinheiten je Punkt) legen sie auf den Boden, die
  // Raute aus 61-00 (kernProjekt, KERN_ANSICHTEN.raute) legt den Boden ins Bild. Der Kamera-Gegenstand `kr` hat dieselbe Form wie dort, deshalb
  // gehen kernPunkt, kernBodenMatrix (Boden wird in Leinwandpunkten gemalt), kernTiefe und kernFigurZeichnen unveraendert. `T` = Bildpunkte je
  // Welteinheit; die Leinwand zeigt nur einen Ausschnitt, die Kamera faehrt mit (Ziel kommt aus der Disziplin, gedaempft in Spielzeit).
  //
  // WAS EINE DISZIPLIN LIEFERT (cfg):
  //   mass()                 {mx,my}                      Welteinheiten je Leinwandpunkt
  //   T, fig                 Zoom und Figurenmass
  //   ziel()                 {x,y}                        Leinwandpunkt, dem die Kamera folgt
  //   passen()               null oder [[x,y],...]        was zu sehen sein MUSS: die Kamera zentriert darauf und zoomt bei Bedarf heraus (bis Tmin)
  //   grenzen()              {x0,x1,y0,y1}                das Ziel bleibt darin (kein Blick ins Leere)
  //   hintergrund(kr)        hinter dem Boden             (Waende, Tribuene mit Publikum)
  //   boden(ctx)             in Leinwandpunkten gemalt    (Rasen, Linien, Zonen; laeuft unter der Boden-Matrix)
  //   dinge(kr)              [{t,zeichne()}]              Requisiten und Zusatzfiguren mit Bildtiefe t (werden mit den Spielern sortiert)
  //   ball(kr)               null oder {x,y,h,traeger,zeichne(kr,px,py,getragen)}: Boden-Leinwandpunkt, Hoehe in Welteinheiten, Traeger-id
  //   pose(u)                null oder {sturz:true,kipp:0..1} | {angriff:Zielfigur}: was die Rechnung gerade mit dieser Figur tut (nur Bild)
  //   stellung(u)            null oder {x,y}              Leinwandpunkt, an dem die Figur GEZEIGT wird (kleine Lesbarkeits-Korrektur)
  //   marken(kr,punkte)      zuletzt, ueber allem         (Linien-Beschriftung, Staub am Kontakt, Ausrufe)
  // Wahlweise: sprung(u) Sprunghoehe in Bildpunkten (Figur hebt ab, Schatten bleibt), blick(u) Figur, zu der eine stehende schaut,
  //   schild(u,traegt) Schildtext statt Kuerzel, beideRichtungen Entzerrung laengs UND quer, ballVorn Ball liegt ueber allen Figuren,
  //   rand {seite,oben,unten} eigener Bildrand fuer passen(); statt seite auch links/rechts einzeln (Teilbild, das aussen unter den
  //                          Spielerkarten liegt).
  //   figur(kr,u,px,py,zeichnen) optional: die Figur mit eigenem Geraet rahmen (Hockey zeichnet den Schlaeger selbst)
  //   ganz()                 optional: [[schluessel,x,y]] Figuren, die nie angeschnitten sein duerfen
  //   schnell                optional: Kamera-Rate, solange Verlangtes ausserhalb des Bildes liegt
  //   wort(txt)              optional: Ausruf der Rechnung uebersetzen (nur Anzeige)
  //   ballOben               optional: der Ball liegt ueber allen Figuren (Hockey-Puck: immer zu sehen)
  //   laufGezeigt            optional: die Laufrichtung folgt der gezeigten Stelle (stellung) statt der gerechneten
  //   wer(u)                 optional: nur diese Figuren zeigen (z. B. je Bildhaelfte eine Seite)
  //   blickFest(u)           optional: Punkt, zu dem die Figur schaut, auch wenn sie sich bewegt (Zweikampf)
  //   vorn(u)                optional: diese Figur liegt obenauf und wird nie durchscheinend
  //   fenster()              optional statt allem anderen: [{x,w,cfg}] - das Bild in Teilbilder nebeneinander (Breite in Leinwandpunkten),
  //                          jedes mit eigener cfg und eigener Kamera (Basketball-Dreier 61-33: zwei Halbfelder). Die Teil-cfg muss
  //                          stehen bleiben (ein Objekt, nicht je Bild neu), sonst springt ihre Kamera.
  // MEHRERE FORMATE JE DISZIPLIN: jede Anmeldung mit derselben Disziplin kommt dazu; gezeigt wird die erste, deren aktiv() zutrifft
  // (Basketball: Feldspiel 61-32, Dreier 61-33). Ein neues Format (Goal Line, Penalty) meldet sich genauso an und zeichnet ueber
  // feldIsoCfg()/feldIsoZeichnen() aus seiner eigenen Zeichenfunktion.
  // Standard ist AN (seit 22.12.). Rueckweg auf die alte Ansicht: ?feldiso=0, localStorage "olyFeldIso"="0" oder die Sonde feldBild("alt").
  const FELD_ISO_BUEHNEN=Object.create(null);
  // cfg.uhr() (optional): Sekunden fuer Kamerafahrt und Laufspur, Standard fsT. Fuer Szenen bei stehender Spieluhr (Streit nach dem Pfiff):
  // die Disziplin liefert eine Uhr, die dann weiterlaeuft (sie darf nie zurueckspringen), sonst frieren Kamera und Laufbilder ein.
  let feldIsoUhrJetzt=null;
  const feldIsoUhr=()=>(feldIsoUhrJetzt?feldIsoUhrJetzt():fsT)+hkVmUhr();   // hkVmUhr (34-06): Kamera faehrt weiter, wenn die Spieluhr fuer eine Verletzung steht
  function feldIsoAnmelden(d,cfg){ (FELD_ISO_BUEHNEN[d]=FELD_ISO_BUEHNEN[d]||[]).push(cfg); }
  let feldIsoWunsch=null;              // Sonde/QA: "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  let feldIsoKameraStand=null;         // {d,x,y,t,kr}: die zuletzt gestellte Kamera, nur Anzeige
  let feldIsoKameraStaende=[];         // je Teilbild eine (Stelle 0 = ganzes Bild)
  let feldIsoTeile=[];                 // [{x,w,kr}] der Teilbilder im letzten Bild (Klick-Umrechnung)
  let feldIsoSpur=new WeakMap();       // Figur -> {t,x,y,dx,dy} fuer die Laufrichtung (nur Anzeige)
  let feldIsoVersatz=new WeakMap();    // Figur -> {x,y}: Entzerrung im Bild
  function feldIsoGewaehlt(){
    if(feldIsoWunsch)return feldIsoWunsch==="iso";
    try{
      const q=typeof location!=="undefined"&&/[?&]feldiso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyFeldIso")==="0");
    }catch(e){ return true; }
  }
  // cfg.aktiv() (optional): ein Format derselben Disziplin, das seine eigene Ansicht hat, bleibt dabei.
  function feldIsoCfg(){
    if(!istFeldspiel(disc)||!feldIsoGewaehlt())return null;
    return (FELD_ISO_BUEHNEN[feldspielDisc]||[]).find(c=>!c.aktiv||c.aktiv())||null;
  }
  // "2. Versuch, noch 9 Yards" (Football in der Iso-Ansicht)
  const feldIsoDownText=(fb)=>fb.down+". Versuch, noch "+fb.toGo+(fb.toGo===1?" Yard":" Yards");
  function feldIsoBild(src){ const im=new Image(); im.src=src; return im; }
  const feldIsoDa=(im)=>!!(im&&im.complete&&im.naturalWidth);

  // ---- Kamera --------------------------------------------------------------------------------------------
  const FELD_ISO_RAND={seite:70,oben:112,unten:44};   // Bildpunkte, die um die Fusspunkte frei bleiben (Figur, Marke, Schild)
  let feldIsoGanzMerk=new WeakMap();   // Schluessel -> Spielzeit, zu der er zuletzt angeschnitten waere (nur Anzeige)
  let feldIsoBildPunkte=[];            // Fusspunkte der Figuren im letzten Bild, nach der Entzerrung (nur Anzeige)
  let feldIsoWortOrte=[];              // Kaestchen der Ausrufe im laufenden Bild: je Stelle hoechstens einer (nur Anzeige)
  const feldIsoWortFrei=(x,y,w)=>!feldIsoWortOrte.some(o=>Math.abs(o.x-x)<(o.w+w)/2+6&&Math.abs(o.y-y)<28);
  function feldIsoKamera(cfg,teil){
    const uhr=feldIsoUhr();
    const ans=KERN_ANSICHTEN.raute, m=cfg.mass(), mx=m.mx, my=m.my, punkte=cfg.passen?cfg.passen():null, R=cfg.rand||FELD_ISO_RAND;
    const X0=teil?teil.x:0, VW=teil?teil.w:W, stelle=teil?teil.stelle:0;
    let T=cfg.T, zx, zy, bildMitte=cfg.bildMitte||0.55, bildDx=0;
    const randL=R.links!=null?R.links:R.seite, randR=R.rechts!=null?R.rechts:R.seite;
    // Umriss der Punkte in Bodeneinheiten (T=1), daraus Zoom und Mitte
    const fassen=(liste)=>{
      let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
      for(const [x,y] of liste){ const u=ans.a*x*mx+ans.c*y*my, v=ans.b*x*mx+ans.d*y*my; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; }
      T=Math.max(cfg.Tmin||16,Math.min(cfg.T*(cfg.zoom?cfg.zoom():1),(VW-randL-randR)/Math.max(1,u1-u0),(H-R.oben-R.unten)/Math.max(1,v1-v0)));
      const u=(u0+u1)/2, v=(v0+v1)/2, det=ans.a*ans.d-ans.b*ans.c;
      zx=(ans.d*u-ans.c*v)/det/mx; zy=(ans.a*v-ans.b*u)/det/my;
      bildMitte=(R.oben+(H-R.oben-R.unten)/2)/H;
      bildDx=(randL-randR)/2;
    };
    // wo ein Leinwandpunkt der Simulation mit Kamera (x,y,T) im Bild liegt
    const imBild=(x,y,kx,ky,kT)=>[VW/2+bildDx+kT*(ans.a*(x-kx)*mx+ans.c*(y-ky)*my), H*bildMitte+kT*(ans.b*(x-kx)*mx+ans.d*(y-ky)*my)];
    if(punkte&&punkte.length){
      fassen(punkte);
      // cfg.ganz(): [[schluessel,x,y]] - Figuren, die nie halb abgeschnitten sein duerfen (Torwarte): waeren sie es, kommen sie ganz ins Bild.
      const dazu=[];
      for(const [wer,x,y] of (cfg.ganz?cfg.ganz():[])){
        const [sx,sy]=imBild(x,y,zx,zy,T), hoch=92*(cfg.fig||1)*Math.sqrt(T/cfg.T), alt=feldIsoGanzMerk.get(wer);
        const angeschnitten=sx>-20&&sx<VW+20&&sy>6&&sy-hoch<4;   // nur der Kopf oben unter der Anzeige abgeschnitten
        if(angeschnitten)feldIsoGanzMerk.set(wer,uhr);
        if(angeschnitten||(alt!=null&&uhr>=alt&&uhr-alt<1.5))dazu.push([x,y]);
      }
      if(dazu.length)fassen(punkte.concat(dazu));
    } else if(cfg.ziel){
      const z=cfg.ziel(), g=cfg.grenzen();
      zx=Math.max(g.x0,Math.min(g.x1,z.x)); zy=Math.max(g.y0,Math.min(g.y1,z.y));
    }
    let s=feldIsoKameraStaende[stelle];
    const dt=s?uhr-s.t:0;
    if(!s||s.d!==feldspielDisc||s.cfg!==cfg||dt<0||dt>1.5)s={d:feldspielDisc,cfg,x:zx,y:zy,T,t:uhr};
    else{
      // cfg.schnell: liegt etwas Verlangtes ausserhalb des Bildes (langer Pass), faehrt die Kamera sofort hin.
      const draussen=!!(cfg.schnell&&punkte&&punkte.some(([x,y])=>{ const [sx,sy]=imBild(x,y,s.x,s.y,s.T); return sx<randL*0.5||sx>VW-randR*0.5||sy<R.oben*0.85||sy>H-R.unten*0.5; }));
      const d=draussen?cfg.schnell:((cfg.tempo&&cfg.tempo())||cfg.daempfung||3), a=1-Math.exp(-d*dt), az=1-Math.exp(-(T<s.T?d*1.6:d*0.5)*dt);   // schnell heraus, gemaechlich heran
      s.x+=(zx-s.x)*a; s.y+=(zy-s.y)*a; s.T+=(T-s.T)*az; s.t=uhr;
    }
    feldIsoKameraStaende[stelle]=feldIsoKameraStand=s;
    T=s.T;
    const ex=X0+VW/2+bildDx-T*(ans.a*s.x*mx+ans.c*s.y*my), ey=H*bildMitte-T*(ans.b*s.x*mx+ans.d*s.y*my), fig=(cfg.fig||1)*Math.sqrt(T/cfg.T);
    return {ans,disc:feldspielDisc,T,ex,ey,mx,my,
      m:[T*ans.a*mx,T*ans.b*mx,T*ans.c*my,T*ans.d*my,ex,ey],
      koerperHoch:19,fig,mass:T*0.021,ringRx:ans.ringRx*0.5*T,ringRy:ans.ringRy*0.5*T};
  }
  // Bild -> Leinwandpunkt der Simulation (Klick auf eine Figur). Klick auf die Koerpermitte zaehlt wie in der alten Ansicht.
  function feldIsoInvers(px,py){
    const im=feldIsoTeile.find(t=>px>=t.x&&px<t.x+t.w);
    const kr=im?im.kr:feldIsoKameraStand&&feldIsoKameraStand.kr;
    if(!kr)return {x:px,y:py};
    const [a,b,c,d,ex,ey]=kr.m, det=a*d-b*c, qx=px-ex, qy=py+kr.koerperHoch*kr.fig-ey;
    return {x:(d*qx-c*qy)/det, y:(a*qy-b*qx)/det};
  }

  // ---- Laufrichtung aus der eigenen Spur (Leinwandpunkte); Spruenge (neue Aufstellung) zaehlen nicht als Laufen -----------
  function feldIsoLauf(u,ort){
    const o=ort||u, uhr=feldIsoUhr();
    let s=feldIsoSpur.get(u);
    if(!s||uhr<s.t||uhr-s.t>1.5){ s={t:uhr,x:o.x,y:o.y,dx:0,dy:0}; feldIsoSpur.set(u,s); return s; }
    const dt=uhr-s.t, dx=o.x-s.x, dy=o.y-s.y, d=Math.hypot(dx,dy);
    if(d>60){ s.t=uhr; s.x=o.x; s.y=o.y; s.dx=0; s.dy=0; return s; }
    if(dt>=0.1){
      if(d/dt>10){ s.dx=dx/d*12; s.dy=dy/d*12; } else { s.dx=0; s.dy=0; }
      s.t=uhr; s.x=o.x; s.y=o.y;
    }
    return s;
  }
  // Figur an ihrem Fusspunkt (px,py): Blick in Laufrichtung, stehend zum Gegner. Die Geschwindigkeit wird nur fuer diesen Aufruf gestellt.
  // Hoechstgroesse: Riesen wuerden Mitspieler und deren Schild verdecken, deshalb endet das Figurenmass bei FELD_ISO_MAX_GROESSE.
  const FELD_ISO_MAX_GROESSE=1.15;
  const feldIsoMass=(u)=>{ const g=groesseFaktor(u.groesse); return g>FELD_ISO_MAX_GROESSE?FELD_ISO_MAX_GROESSE/g:1; };
  function feldIsoFigur(kr,u,px,py,spieler,pose,blick,ort,fest,schritt,gang){
    const s=gang||feldIsoLauf(u,ort), alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt,ani:u.vizAniPhase};
    u.vx=s.dx; u.vy=s.dy;
    if(blick&&!u.vx&&!u.vy)u.tgt=blick;
    if(pose&&pose.sturz){ u.vx=0; u.vy=0; }
    if(pose&&pose.angriff){ u.vx=0; u.vy=0; if(!pose.rempelt)u.lunge=0.1; u.tgt=pose.angriff; }   // rempelt: nur hinschauen (Fernkaempfer-Angriffsbilder schiessen)
    if(fest){ u.vx=0; u.vy=0; u.tgt=fest; }
    const c=feldIsoMass(u)*(pose&&pose.sturz?1.15:1), k2=c!==1?Object.assign({},kr,{fig:kr.fig*c}):kr;
    // Schrittbild aus dem Weg (11-01): nur wer sich gerade bewegt; im Stehen bleibt die Standpose.
    const phase=laufPhaseAusWeg(u,px,py,feldIsoUhr(),(schritt||LAUF_SCHRITT)*k2.fig);
    u.vizAniPhase=(u.vx||u.vy)?phase:null;
    // Sturz: die Figur kippt um ihren Fusspunkt vom Gegner weg und bleibt liegen. Die eigenen Treffer-Bilder enden bei vielen Figuren im Stehen.
    const kipp=pose&&pose.sturz?(pose.kipp==null?1:pose.kipp)*(pose.seite||1)*1.38:0;
    ctx.save();
    if(kipp){ ctx.translate(px,py-6); ctx.rotate(kipp); ctx.translate(-px,-(py-6)); }
    const acht=kernBlickAcht; kernBlickAcht=istHockey();
    try{ kernFigurZeichnen(k2,u,px,py-kr.koerperHoch+laufFussVersatz(u)*k2.fig,spieler); }
    finally { kernBlickAcht=acht; ctx.restore(); u.vx=alt.vx; u.vy=alt.vy; u.lunge=alt.lunge; u.tgt=alt.tgt; if(alt.ani===undefined)delete u.vizAniPhase; else u.vizAniPhase=alt.ani; }
  }
  // Entzerrung im Bild, NUR quer zur Spielrichtung (qx,qy): die Stelle in Spielrichtung (Anspiellinie, erstes Down) bleibt die gerechnete.
  // Grosse Figuren brauchen mehr Platz.
  // `frei` (Hockey): ohne Anspiellinie darf in jede Richtung geschoben werden; uebereinander stehende Figuren zaehlen enger.
  function feldIsoEntzerren(punkte,abstand,qx,qy,frei){
    const g=punkte.map(p=>Math.min(FELD_ISO_MAX_GROESSE,Math.max(0.85,groesseFaktor(p.u.groesse))));
    for(let lauf=0;lauf<10;lauf++){
      let bewegt=false;
      for(let i=0;i<punkte.length;i++)for(let j=i+1;j<punkte.length;j++){
        const a=punkte[i], b=punkte[j], min=abstand*(g[i]+g[j])/2, dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,frei?dy*0.85:dy);
        if(d>=min)continue;
        let rx=qx, ry=qy, seite=(dx*qx+dy*qy)<0?-1:1;
        if(frei&&d>4){ const l=Math.hypot(dx,dy); rx=dx/l; ry=dy/l; seite=1; }
        const schub=(min-d)*0.3*seite;
        a.x-=rx*schub; a.y-=ry*schub; b.x+=rx*schub; b.y+=ry*schub; bewegt=true;
      }
      if(!bewegt)break;
    }
  }
  function feldIsoRing(kr,px,py,farbe,breite,alpha,r){
    ctx.save(); ctx.globalAlpha=alpha; ctx.strokeStyle=farbe; ctx.lineWidth=breite;
    ctx.beginPath(); ctx.ellipse(px,py,r,r*0.5,0,0,6.3); ctx.stroke(); ctx.restore();
  }
  function feldIsoSchatten(px,py,r){
    ctx.save(); ctx.fillStyle="rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(px,py,r,r*0.5,0,0,6.3); ctx.fill(); ctx.restore();
  }
  // Schilder unter den Fuessen (ueber den Koepfen sitzen schon die Portraet-Marken der Baukasten-Figuren), ohne sich zu ueberdecken.
  function feldIsoSchilder(liste){
    ctx.save();
    ctx.font="700 11px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const gesetzt=[];
    liste.sort((a,b)=>b.y-a.y);
    for(const s of liste){
      const w=ctx.measureText(s.text).width+10, h=14; let y=s.y;
      for(let v=0;v<6;v++){
        if(!gesetzt.some(g=>Math.abs(g.x-s.x)<(g.w+w)/2+2&&Math.abs(g.y-y)<h+1))break;
        y+=h+2;
      }
      gesetzt.push({x:s.x,y,w});
      ctx.fillStyle=s.farbe; ctx.fillRect(s.x-w/2,y-h/2,w,h);
      ctx.strokeStyle="rgba(8,11,17,.92)"; ctx.lineWidth=1.4; ctx.strokeRect(s.x-w/2,y-h/2,w,h);
      ctx.fillStyle="#0b0f17"; ctx.fillText(s.text,s.x,y+0.5);
    }
    ctx.restore();
  }

  // Schiedsrichter als Zusatzfigur (nur wenn die Disziplin einen hat: fsSchiri).
  const feldIsoSchiriFigur={n:null,id:0,side:0,hp:1,x:0,y:0,vx:0,vy:0,lunge:0,vizArt:null,vizArtProg:0};
  // Vor dem Anpfiff ist sein Bild oft noch unterwegs: dann gar nicht zeichnen (der Baukasten-Ersatz steht ohne Kopf da).
  const feldIsoSchiriBereit=()=>!PIXEL_FIGUR_AKTIV||!!pixelFigurBereit(SCHIRI_FIGUR);
  function feldIsoSchiriDing(kr){
    const s=fsSchiri; if(!s||!feldIsoSchiriBereit())return null;
    const u=feldIsoSchiriFigur; u.n=SCHIRI_FIGUR; u.x=s.x; u.y=s.y;
    u.vizArt=s.pfiffT>0?"pfiff":null; u.vizArtProg=s.pfiffT>0?Math.min(1,(1-s.pfiffT/PFIFF_DAUER)/0.35):0;
    const p=kernPunkt(kr,s.x,s.y);
    return {t:p[1],zeichne:()=>{ feldIsoSchatten(p[0],p[1],12*kr.fig); feldIsoFigur(kr,u,p[0],p[1]); }};
  }

  // ---- Das Bild ------------------------------------------------------------------------------------------
  function feldIsoZeichnen(cfg,teil){
    if(cfg.fenster){
      feldIsoTeile=[];
      cfg.fenster().forEach((f,i)=>feldIsoZeichnen(f.cfg,{x:f.x,w:f.w,stelle:i+1}));
      return;
    }
    if(!teil)feldIsoTeile=[];
    feldIsoUhrJetzt=cfg.uhr||null;
    const kr=feldIsoKamera(cfg,teil);
    feldIsoKameraStand.kr=kr;
    if(teil)feldIsoTeile.push({x:teil.x,w:teil.w,kr});
    ctx.save();
    if(teil){ ctx.beginPath(); ctx.rect(teil.x,0,teil.w,H); ctx.clip(); }
    ctx.fillStyle="#0a120d"; ctx.fillRect(0,0,W,H);
    ctx.imageSmoothingEnabled=false;
    if(cfg.hintergrund)cfg.hintergrund(kr);
    kernBodenMatrix(kr,()=>cfg.boden(ctx));

    // Spieler mit Bildtiefe, im Bild entzerrt (Simulation unberuehrt): niemand steht in einem anderen.
    const punkte=[];
    for(let side=0;side<2;side++)for(const u of FSTEAM[side]){
      if(cfg.wer&&!cfg.wer(u))continue;
      const z=cfg.stellung?cfg.stellung(u):null, p=kernPunkt(kr,z?z.x:u.x,z?z.y:u.y);
      punkte.push({u,side,x:p[0],y:p[1],x0:p[0],y0:p[1],ort:cfg.laufGezeigt?z:null});
    }
    { const n=Math.hypot(kr.m[2],kr.m[3])||1; feldIsoEntzerren(punkte,cfg.abstand||32,kr.m[2]/n,kr.m[3]/n,cfg.frei);
      if(cfg.beideRichtungen){ const l=Math.hypot(kr.m[0],kr.m[1])||1; feldIsoEntzerren(punkte,cfg.abstand||32,kr.m[0]/l,kr.m[1]/l,cfg.frei); } }
    const ballJetzt=cfg.ball?cfg.ball(kr):null;
    const dinge=(cfg.dinge?cfg.dinge(kr):[]).slice(), schilder=[];
    for(const q of punkte){
      let vx=q.x-q.x0, vy=q.y-q.y0;
      const d=Math.hypot(vx,vy), max=cfg.versatz||24;
      if(d>max){ vx*=max/d; vy*=max/d; }
      const alt=feldIsoVersatz.get(q.u)||{x:vx,y:vy};
      alt.x+=(vx-alt.x)*0.35; alt.y+=(vy-alt.y)*0.35; feldIsoVersatz.set(q.u,alt);
      q.px=q.x0+alt.x; q.py=q.y0+alt.y;
    }
    const traegerId=ballJetzt?ballJetzt.traeger:null;
    feldIsoBildPunkte=punkte;
    for(const q of punkte)q.pose=cfg.pose?cfg.pose(q.u):null;
    const paar=punkte.filter(q=>q.pose);
    // Der Zugreifer steht neben dem Gefallenen, nicht in ihm: beide bleiben erkennbar.
    for(const q of paar){
      if(!q.pose.angriff)continue;
      const o=punkte.find(p=>p.u===q.pose.angriff); if(!o)continue;
      const seite=q.px<o.px?-1:1;
      const weg=(cfg.paarAbstand?cfg.paarAbstand():46)*kr.fig;
      if(Math.abs(q.px-o.px)<weg){ q.px=o.px+seite*weg; q.py=o.py-6; }
    }
    for(const q of punkte){
      if(!q.pose||!q.pose.sturz||q.pose.seite)continue;   // die Disziplin darf die Fallrichtung vorgeben (Hockey: an der Bande ins Eis)
      const a=punkte.find(p=>p.pose&&p.pose.angriff===q.u);
      q.pose.seite=a&&a.px>q.px?-1:1;
    }
    // Kein Knaeuel: wer nicht beteiligt ist, rueckt quer zur Spielrichtung ein Stueck aus dem Zweikampf heraus.
    if(paar.length){
      const n=Math.hypot(kr.m[2],kr.m[3])||1, qx=kr.m[2]/n, qy=kr.m[3]/n;
      const mx=paar.reduce((a,p)=>a+p.px,0)/paar.length, my=paar.reduce((a,p)=>a+p.py,0)/paar.length, frei=74*kr.fig*(cfg.platz?cfg.platz():1);
      for(const q of punkte){
        if(q.pose||paar.some(o=>o.pose.angriff===q.u)||(cfg.bleibt&&cfg.bleibt(q.u)))continue;   // wer angegriffen wird, bleibt am Zweikampf (auch ohne eigene Pose)
        const dx=q.px-mx, dy=q.py-my, d=Math.hypot(dx,dy*(dy>0?0.75:1)); if(d>=frei)continue;   // davor (naeher an der Kamera) braucht es mehr Platz
        const seite=(dx*qx+dy*qy)<0?-1:1;
        q.px+=qx*seite*(frei-d); q.py+=qy*seite*(frei-d);
      }
    }
    for(const q of punkte){
      const px=q.px, py=q.py, farbe=css(q.side===0?"--home":"--away"), traegt=q.u.id===traegerId;
      feldIsoSchatten(px,py,13*kr.fig);
      // <hash-aus>
      teamRandBoden(ctx,px,py,farbe,18*kr.fig);
      // </hash-aus>
      feldIsoRing(kr,px,py,farbe,3,0.95,18*kr.fig);
      // <hash-aus>
      if(traegt){ ballBesitzRing(ctx,px,py,23*kr.fig); dinge.push({t:1e9,zeichne:()=>ballBesitzZeichen(ctx,px,py-(q.hub||0)-84*kr.fig,kr.fig)}); }
      // </hash-aus>
      // Steht diese Figur im Bild vor einer anderen, wird sie durchscheinend: niemand verschwindet ganz hinter ihr.
      const verdeckt=punkte.some(o=>o!==q&&o.py<py&&py-o.py<56*kr.fig&&Math.abs(o.px-px)<32*kr.fig);
      // Wer gerade im Zweikampf steht, liegt oben; wer das Paar verdecken wuerde, tritt zurueck.
      const stoert=!q.pose&&!paar.some(o=>o.pose.angriff===q.u)&&paar.some(o=>Math.abs(o.px-px)<34*kr.fig&&Math.abs(o.py-py)<44*kr.fig);
      q.vorn=!!(cfg.vorn&&cfg.vorn(q.u));
      const blass=cfg.blass&&cfg.blass(q.u);
      const alpha=blass?(typeof blass==="number"?blass:0.38):q.vorn||q.pose||paar.some(o=>o.pose.angriff===q.u)?1:stoert?0.55:(verdeckt&&!traegt)?0.74:1;
      q.hub=cfg.sprung?cfg.sprung(q.u):0;
      const blick=cfg.blick?cfg.blick(q.u):null;
      const fest=cfg.blickFest?cfg.blickFest(q.u):null;
      const gang=cfg.gang?cfg.gang(q.u):null;
      const figur=()=>feldIsoFigur(kr,q.u,px,py-q.hub,true,q.pose,blick,q.ort,fest,cfg.schritt,gang);
      dinge.push({t:q.pose?py+(q.pose.sturz?1000:300):q.vorn?py+300:py,zeichne:()=>{ ctx.save(); ctx.globalAlpha=alpha; if(cfg.figur)cfg.figur(kr,q.u,px,py,figur); else figur(); ctx.restore(); }});
      schilder.push({x:px,y:py+15*kr.fig,text:cfg.schild?cfg.schild(q.u,traegt):kernKuerzel(q.u),farbe:farbe,stark:traegt});
    }
    if(ballJetzt){
      // getragen: an der Hand der Figur (samt Entzerrung) und direkt nach ihr gezeichnet, sonst an seiner Flugstelle
      const tr=traegerId!=null?punkte.find(q=>q.u.id===traegerId):null;
      let [px,py]=kernPunkt(kr,ballJetzt.x,ballJetzt.y);
      if(tr){ px=tr.px+11*kr.fig; py=tr.py; }
      dinge.push({t:cfg.ballVorn?1e8:cfg.ballOben?1e6:tr&&(tr.pose||tr.vorn)?py+1001:py+0.4,zeichne:()=>ballJetzt.zeichne(kr,px,py,!!tr,tr?tr.hub:0)});
    }
    // cfg.schildOrt darf Schilder von Figuren wegruecken oder in die Bildtiefe ihrer Figur legen; zurueck kommen die obenauf liegenden.
    const obenauf=cfg.schildOrt?cfg.schildOrt(kr,punkte,schilder,dinge):schilder;
    dinge.sort((a,b)=>a.t-b.t);
    for(const d of dinge)d.zeichne();
    feldIsoSchilder(obenauf);

    // Ausrufe: je Stelle hoechstens einer, der juengere gewinnt (rueckwaerts durch die Liste).
    feldIsoWortOrte=[];
    for(let i=floats.length-1;i>=0;i--){
      const f=floats[i];
      if(f._spieler==null)continue;
      const q=punkte.find(p=>p.u.id===f._spieler); if(!q)continue;
      ctx.font=(f._gross?"800 22px":"700 15px")+" 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
      // `cfg.wortUnten` (Hockey, TOR): ueber dem Kopf stuende das Wort auf dem Spieler dahinter. Dann unter das eigene Namensschild.
      const unten=cfg.wortUnten&&cfg.wortUnten(f,q);
      const fy=unten?q.py+52*kr.fig:q.py-84*kr.fig-Math.max(0,1-f.life)*20, txt=unten||(cfg.wort?cfg.wort(f.txt):f.txt), w=ctx.measureText(txt).width;
      if(!feldIsoWortFrei(q.px,fy,w))continue;
      feldIsoWortOrte.push({x:q.px,y:fy,w});
      ctx.fillStyle=f._wucht?css("--wucht"):f._def?css("--crit"):f._gross?css("--warn"):f._hilfe?"#9ec9ff":css("--ok");
      ctx.globalAlpha=Math.max(0,Math.min(1,f.life*1.6)); ctx.strokeStyle="rgba(8,11,17,.92)"; ctx.lineWidth=4; ctx.strokeText(txt,q.px,fy);
      ctx.fillText(txt,q.px,fy);
      ctx.globalAlpha=1;
    }
    // Ausrufe ohne Figur (z. B. Field Goal) oben in der Mitte
    for(const f of floats){
      if(f._spieler!=null||!f._gross)continue;
      ctx.globalAlpha=Math.max(0,Math.min(1,f.life)); ctx.fillStyle=css("--warn"); ctx.textAlign="center";
      ctx.font="800 30px 'RaniraSeason',Georgia,serif"; ctx.fillText(cfg.wort?cfg.wort(f.txt):f.txt,W/2,44); ctx.globalAlpha=1;
    }
    if(cfg.marken)cfg.marken(kr,punkte);
    ctx.restore();
  }
  // </hash-aus>
