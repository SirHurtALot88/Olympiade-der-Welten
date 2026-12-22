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
  //   grenzen()              {x0,x1,y0,y1}                das Ziel bleibt darin (kein Blick ins Leere)
  //   hintergrund(kr)        hinter dem Boden             (Waende, Tribuene mit Publikum)
  //   boden(ctx)             in Leinwandpunkten gemalt    (Rasen, Linien, Zonen; laeuft unter der Boden-Matrix)
  //   dinge(kr)              [{t,zeichne()}]              Requisiten und Zusatzfiguren mit Bildtiefe t (werden mit den Spielern sortiert)
  //   ball(kr)               null oder {x,y,h,t,zeichne(kr,px,py)}: Boden-Leinwandpunkt und Hoehe in Welteinheiten
  // Standard ist AUS (alte Ansicht). An: ?feldiso=1, localStorage "olyFeldIso"="1" oder die Sonde feldBild("iso").
  const FELD_ISO_BUEHNEN=Object.create(null);
  function feldIsoAnmelden(d,cfg){ FELD_ISO_BUEHNEN[d]=cfg; }
  let feldIsoWunsch=null;              // Sonde/QA: "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  let feldIsoKameraStand=null;         // {d,x,y,t,kr}: nur Anzeige
  let feldIsoSpur=new WeakMap();       // Figur -> {t,x,y,dx,dy} fuer die Laufrichtung (nur Anzeige)
  let feldIsoVersatz=new WeakMap();    // Figur -> {x,y}: Entzerrung im Bild
  function feldIsoGewaehlt(){
    if(feldIsoWunsch)return feldIsoWunsch==="iso";
    try{
      if(typeof location!=="undefined"&&/[?&]feldiso=1\b/.test(location.search||""))return true;
      return typeof localStorage!=="undefined"&&localStorage.getItem("olyFeldIso")==="1";
    }catch(e){ return false; }
  }
  function feldIsoCfg(){ return (istFeldspiel(disc)&&feldIsoGewaehlt())?(FELD_ISO_BUEHNEN[feldspielDisc]||null):null; }
  function feldIsoBild(src){ const im=new Image(); im.src=src; return im; }
  const feldIsoDa=(im)=>!!(im&&im.complete&&im.naturalWidth);

  // ---- Kamera --------------------------------------------------------------------------------------------
  function feldIsoKamera(cfg){
    const z=cfg.ziel(), g=cfg.grenzen();
    const zx=Math.max(g.x0,Math.min(g.x1,z.x)), zy=Math.max(g.y0,Math.min(g.y1,z.y));
    let s=feldIsoKameraStand;
    const dt=s?fsT-s.t:0;
    if(!s||s.d!==feldspielDisc||dt<0||dt>1.5)s=feldIsoKameraStand={d:feldspielDisc,x:zx,y:zy,t:fsT};
    else{
      const a=1-Math.exp(-(cfg.daempfung||3)*dt);
      s.x+=(zx-s.x)*a; s.y+=(zy-s.y)*a; s.t=fsT;
    }
    const ans=KERN_ANSICHTEN.raute, m=cfg.mass(), T=cfg.T, mx=m.mx, my=m.my;
    const ex=W/2-T*(ans.a*s.x*mx+ans.c*s.y*my), ey=H*(cfg.bildMitte||0.55)-T*(ans.b*s.x*mx+ans.d*s.y*my);
    return {ans,disc:feldspielDisc,T,ex,ey,mx,my,
      m:[T*ans.a*mx,T*ans.b*mx,T*ans.c*my,T*ans.d*my,ex,ey],
      koerperHoch:19,fig:cfg.fig||1,mass:T*0.021,ringRx:ans.ringRx*0.5*T,ringRy:ans.ringRy*0.5*T};
  }
  // Bild -> Leinwandpunkt der Simulation (Klick auf eine Figur). Klick auf die Koerpermitte zaehlt wie in der alten Ansicht.
  function feldIsoInvers(px,py){
    const kr=feldIsoKameraStand&&feldIsoKameraStand.kr;
    if(!kr)return {x:px,y:py};
    const [a,b,c,d,ex,ey]=kr.m, det=a*d-b*c, qx=px-ex, qy=py+kr.koerperHoch*kr.fig-ey;
    return {x:(d*qx-c*qy)/det, y:(a*qy-b*qx)/det};
  }

  // ---- Laufrichtung aus der eigenen Spur (Leinwandpunkte); Spruenge (neue Aufstellung) zaehlen nicht als Laufen -----------
  function feldIsoLauf(u){
    let s=feldIsoSpur.get(u);
    if(!s||fsT<s.t||fsT-s.t>1.5){ s={t:fsT,x:u.x,y:u.y,dx:0,dy:0}; feldIsoSpur.set(u,s); return s; }
    const dt=fsT-s.t, dx=u.x-s.x, dy=u.y-s.y, d=Math.hypot(dx,dy);
    if(d>60){ s.t=fsT; s.x=u.x; s.y=u.y; s.dx=0; s.dy=0; return s; }
    if(dt>=0.1){
      if(d/dt>10){ s.dx=dx/d*12; s.dy=dy/d*12; } else { s.dx=0; s.dy=0; }
      s.t=fsT; s.x=u.x; s.y=u.y;
    }
    return s;
  }
  // Figur an ihrem Fusspunkt (px,py): Blick in Laufrichtung, stehend zum Gegner. Die Geschwindigkeit wird nur fuer diesen Aufruf gestellt.
  function feldIsoFigur(kr,u,px,py,spieler){
    const s=feldIsoLauf(u), vx0=u.vx, vy0=u.vy;
    u.vx=s.dx; u.vy=s.dy;
    try{ kernFigurZeichnen(kr,u,px,py-kr.koerperHoch,spieler); } finally { u.vx=vx0; u.vy=vy0; }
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

  // ---- Das Bild ------------------------------------------------------------------------------------------
  function feldIsoZeichnen(cfg){
    const kr=feldIsoKamera(cfg);
    feldIsoKameraStand.kr=kr;
    ctx.save();
    ctx.fillStyle="#0a120d"; ctx.fillRect(0,0,W,H);
    ctx.imageSmoothingEnabled=false;
    if(cfg.hintergrund)cfg.hintergrund(kr);
    kernBodenMatrix(kr,()=>cfg.boden(ctx));

    // Spieler mit Bildtiefe, im Bild entzerrt (Simulation unberuehrt): niemand steht in einem anderen.
    const punkte=[];
    for(let side=0;side<2;side++)for(const u of FSTEAM[side]){
      const p=kernPunkt(kr,u.x,u.y);
      punkte.push({u,side,x:p[0],y:p[1],x0:p[0],y0:p[1]});
    }
    // Geschoben wird nur QUER zum Feld: die Stelle in Spielrichtung (Anspiellinie, erstes Down) bleibt exakt die gerechnete.
    { const n=Math.hypot(kr.m[2],kr.m[3])||1, qx=kr.m[2]/n, qy=kr.m[3]/n;
      for(let lauf=0;lauf<8;lauf++){
        if(!zeichRelax(punkte,cfg.abstand||32,1))break;
        for(const q of punkte){ const k=(q.x-q.x0)*qx+(q.y-q.y0)*qy; q.x=q.x0+k*qx; q.y=q.y0+k*qy; }
      } }
    const ballJetzt=cfg.ball?cfg.ball(kr):null;
    const dinge=(cfg.dinge?cfg.dinge(kr):[]).slice(), schilder=[];
    for(const q of punkte){
      let vx=q.x-q.x0, vy=q.y-q.y0;
      const d=Math.hypot(vx,vy), max=cfg.versatz||24;
      if(d>max){ vx*=max/d; vy*=max/d; }
      const alt=feldIsoVersatz.get(q.u)||{x:vx,y:vy};
      alt.x+=(vx-alt.x)*0.35; alt.y+=(vy-alt.y)*0.35; feldIsoVersatz.set(q.u,alt);
      const px=q.x0+alt.x, py=q.y0+alt.y, farbe=css(q.side===0?"--home":"--away");
      const traegt=fsBall.sichtbar&&fsBall.traegerId===q.u.id;
      feldIsoSchatten(px,py,13*kr.fig);
      feldIsoRing(kr,px,py,farbe,3,0.95,18*kr.fig);
      if(traegt)feldIsoRing(kr,px,py,"#ffd23a",2.5,1,22*kr.fig);
      q.px=px; q.py=py; q.traegt=traegt;
      dinge.push({t:py,zeichne:()=>feldIsoFigur(kr,q.u,px,py,true)});
      schilder.push({x:px,y:py+15*kr.fig,text:kernKuerzel(q.u),farbe:traegt?"#ffd23a":farbe,stark:traegt});
    }
    if(ballJetzt)dinge.push({t:ballJetzt.t,zeichne:()=>{
      let [px,py]=kernPunkt(kr,ballJetzt.x,ballJetzt.y);
      // getragen: an der Hand der Figur (samt Entzerrung), nicht am Rechenpunkt
      const tr=fsBall.traegerId!=null?punkte.find(q=>q.u.id===fsBall.traegerId):null;
      if(tr){ px=tr.px+9*kr.fig; py=tr.py; }
      ballJetzt.zeichne(kr,px,py,!!tr);
    }});
    dinge.sort((a,b)=>a.t-b.t);
    for(const d of dinge)d.zeichne();
    feldIsoSchilder(schilder);

    for(const f of floats){
      if(f._spieler==null)continue;
      const q=punkte.find(p=>p.u.id===f._spieler); if(!q)continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f._wucht?css("--wucht"):f._def?css("--crit"):f._gross?css("--warn"):f._hilfe?"#9ec9ff":css("--ok");
      ctx.font=(f._gross?"800 22px":"700 15px")+" 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
      ctx.fillText(f.txt,q.px,q.py-84*kr.fig-(1-f.life)*20);
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }
  // </hash-aus>
