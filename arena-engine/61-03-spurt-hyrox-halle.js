  // ================= HYROX-ARENA, BODEN (Variante B, 17.11.; Stufe 2 Design-Dokument 7.7) =================
  // Vorbild `bodenTakeshiRoute()` direkt unten: EINE Weiche in `bodenSpurt()` fuer Boden UND Laeufer
  // (istHyroxHalle()), Vektor-Rueckfall ohne geladenes Arenabild (derselbe Grundsatz wie jede
  // A_TEILE/BK_TEILE-Kachel -- Boden und Laeufer laufen nie auseinander, auch headless nicht).
  //
  // "RAHMEN STATT MATERIAL" wie I-Spy: das Bild (`hyrox_arena.jpg`, PixelLab) ist ein leerer Trainingshof
  // OHNE Bahn, Felder und Geraete. Alles Geometrische liegt als Texturebene darueber und stammt aus den
  // Konstanten HYROX_RING/HYROX_INSELN/HYROX_GERAETE (dieselben, aus denen baueHyroxWeg() die Wegtabelle
  // baut): Laufrunde als halbtransparenter Belag, gelbe Roxzone-Linie, drei Inseln mit Bahnen, die sieben
  // Geraete als PixelLab-Requisiten (hyrox_*.png, 1:1 gezeichnet). Reine Anzeige, kein rr().
  function hyroxRundPfad(x0,y0,x1,y1,r){
    ctx.moveTo(x0+r,y0); ctx.lineTo(x1-r,y0); ctx.arcTo(x1,y0,x1,y0+r,r); ctx.lineTo(x1,y1-r); ctx.arcTo(x1,y1,x1-r,y1,r);
    ctx.lineTo(x0+r,y1); ctx.arcTo(x0,y1,x0,y1-r,r); ctx.lineTo(x0,y0+r); ctx.arcTo(x0,y0,x0+r,y0,r); ctx.closePath();
  }
  // Mitte der Bahn k von n innerhalb einer Insel (dieselbe Abbildung wie laeuferXY(): q aus bahnZ).
  const hyroxBahnY=(k,n)=>HYROX_INSEL_Y+((k+0.5)/n-0.5)*(HYROX_BREITE_GRUPPE.technik-14);
  // Geraetename in ein bis zwei Zeilen: bei zwei Woertern an der Leerstelle geteilt, bei dreien "A B / C".
  const hyroxNameZeilen=(name)=>{ const w=name.split(" "); if(w.length<2)return [name];
    const k=w.length>2?w.length-1:1; return [w.slice(0,k).join(" "), w.slice(k).join(" ")]; };
  // Zielpferch (Matte der Fertigen) in Quellpixeln: zwei Spalten, sechs Reihen, rechts von der Kraft-Insel.
  const HYROX_PFERCH={x0:1022, x1:1112, y0:196, y1:398, spX:[1086,1052], y:222, dy:31};
  function bodenHyroxHalle(){
    const z=cam.zoom;
    ctx.fillStyle="#15161b"; ctx.fillRect(0,0,W,H);   // Raender bei Zoom<1
    ctx.save();
    ctx.translate(W/2-camR.x*z, H/2-camR.y*z); ctx.scale(z*HALLE_S,z*HALLE_S);
    ctx.imageSmoothingEnabled=false;
    const R=HYROX_RING, bw=R.brt, yI=HYROX_INSEL_Y, hh=HYROX_INSEL_H/2;
    if(hallenDa()){
      ctx.drawImage(hallenBild.hyrox_arena,0,0,HALLE_QW,HALLE_QH);
    } else {
      // VEKTOR-RUECKFALL: dunkler Hof mit Mauerstreifen oben; Ring und Inseln zeichnet der Code darunter.
      ctx.fillStyle="#2a2620"; ctx.fillRect(-40,-40,HALLE_QW+80,HALLE_QH+80);
      ctx.fillStyle="#1d1b19"; ctx.fillRect(-40,-40,HALLE_QW+80,170);
    }
    // LAUFRUNDE: Belag als halbtransparente Flaeche (die Fugen des Bildes scheinen durch), Raender als
    // helle Linien. Gerade/rund wie die Wegtabelle (Mittellinie HYROX_RING, Breite brt).
    ctx.beginPath();
    hyroxRundPfad(R.l-bw/2,R.o-bw/2,R.r+bw/2,R.u+bw/2,R.rad+bw/2);
    hyroxRundPfad(R.l+bw/2,R.o+bw/2,R.r-bw/2,R.u-bw/2,Math.max(2,R.rad-bw/2));
    ctx.fillStyle="rgba(150,116,70,.34)"; ctx.fill("evenodd");
    ctx.strokeStyle="rgba(24,16,10,.65)"; ctx.lineWidth=2; ctx.stroke();
    // Mittellinie der Runde als feine Strichlinie (Bahnrichtung), nur auf den langen Geraden gut lesbar.
    ctx.beginPath(); hyroxRundPfad(R.l,R.o,R.r,R.u,R.rad);
    ctx.strokeStyle="rgba(235,222,190,.22)"; ctx.lineWidth=1; ctx.setLineDash([10,12]); ctx.stroke(); ctx.setLineDash([]);
    // ROXZONE: gelbe Strichlinie an der Innenkante des Rings (Wegweiser zwischen Runde und Inseln).
    ctx.beginPath(); hyroxRundPfad(R.l+bw/2+2,R.o+bw/2+2,R.r-bw/2-2,R.u-bw/2-2,Math.max(2,R.rad-bw/2-2));
    ctx.strokeStyle="rgba(235,196,70,.8)"; ctx.lineWidth=2; ctx.setLineDash([9,7]); ctx.stroke(); ctx.setLineDash([]);
    // DREI INSELN: dunkle Mattenflaeche, Bahnlinien, Rahmen in der Gruppenfarbe.
    const gFarbe={technik:"rgba(69,176,201,.95)", kletter:"rgba(242,160,61,.95)", kraft:"rgba(199,68,68,.95)"};
    for(const g of ["technik","kletter","kraft"]){
      const I=HYROX_INSELN[g], y0=yI-hh, y1=yI+hh;
      ctx.fillStyle="rgba(14,12,10,.52)"; ctx.fillRect(I.x0,y0,I.x1-I.x0,y1-y0);
      ctx.strokeStyle="rgba(235,222,190,.2)"; ctx.lineWidth=1; ctx.setLineDash([6,7]);
      for(let k=1;k<I.bahnen;k++){ const y=Math.round(y0+(y1-y0)*k/I.bahnen)+0.5; ctx.beginPath(); ctx.moveTo(I.x0,y); ctx.lineTo(I.x1,y); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.strokeStyle=gFarbe[g]; ctx.lineWidth=2; ctx.strokeRect(I.x0+1,y0+1,I.x1-I.x0-2,y1-y0-2);
    }
    // START/OUT unten, ZIEL rechts (Linien); der IN-Bogen links steht unten bei den Sprites.
    ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(HYROX_X_AUS,R.u-bw/2); ctx.lineTo(HYROX_X_AUS,R.u+bw/2); ctx.stroke();
    ctx.strokeStyle="#fff"; ctx.lineWidth=3; ctx.setLineDash([6,5]);
    ctx.beginPath(); ctx.moveTo(R.r-bw/2,yI); ctx.lineTo(R.r+bw/2,yI); ctx.stroke(); ctx.setLineDash([]);
    // GERAETE im Quellraum, Unterkante knapp unter der Mitte der Bahn.
    HYROX_GERAETE.forEach((g)=>{
      if(!aDa(g.bild))return;
      const im=aBild[g.bild], n=HYROX_INSELN[g.gruppe].bahnen;
      for(let k=0;k<n;k++)ctx.drawImage(im,Math.round(g.x-im.naturalWidth/2),Math.round(hyroxBahnY(k,n)+16-im.naturalHeight));
    });
    // GERAETENAMEN auf der freien Kante UNTER der untersten Bahn (Opus-Review #1550, S3): im Boden gezeichnet,
    // also unter allen Figuren und Kopfnamen, und ausserhalb der Reihen, in denen die Laeufer stehen. Zwei
    // Zeilen (an der Leerstelle geteilt), damit die drei Kraft-Geraete mit ~57 px Abstand nicht ineinander laufen.
    ctx.save();
    setzeFont(ctx,"600 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,6,4,.85)"; ctx.lineJoin="round"; ctx.fillStyle="#e6e0d2";
    HYROX_GERAETE.forEach((g)=>{
      const teile=hyroxNameZeilen(g.name), yB=yI+hh-3-(teile.length-1)*7;
      teile.forEach((t,i)=>{ ctx.strokeText(t,g.x,yB+i*7); ctx.fillText(t,g.x,yB+i*7); });
    });
    ctx.restore();
    // ZIELPFERCH (S4): Matte rechts neben der Kraft-Insel, weit weg vom FINISH-Bogen (x 1168) und vom Rueckweg aus Kraft
    // (Gasse x 939 bis zur Startlinie unten). Die Fertigen stehen darauf (laeuferXY, HYROX_PFERCH).
    const P=HYROX_PFERCH;
    ctx.fillStyle="rgba(14,12,10,.52)"; ctx.fillRect(P.x0,P.y0,P.x1-P.x0,P.y1-P.y0);
    ctx.strokeStyle="rgba(235,196,70,.8)"; ctx.lineWidth=1; ctx.setLineDash([5,4]); ctx.strokeRect(P.x0+0.5,P.y0+0.5,P.x1-P.x0-1,P.y1-P.y0-1); ctx.setLineDash([]);
    ctx.save(); setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,6,4,.85)"; ctx.strokeText("ZIELPFERCH",(P.x0+P.x1)/2,P.y1-4);
    ctx.fillStyle="#f2d75a"; ctx.fillText("ZIELPFERCH",(P.x0+P.x1)/2,P.y1-4); ctx.restore();
    // IN-Bogen links und FINISH-Bogen rechts: dieselben PixelLab-Sprites wie die Spurt-Bahn, halbe Groesse
    // (ganzzahlig, scharf), quer ueber der Laufrunde.
    const bogen=(name,cx,fy)=>{ if(!aDa(name))return; const im=aBild[name], w=im.naturalWidth/2, h=im.naturalHeight/2;
      ctx.drawImage(im,Math.round(cx-w/2),Math.round(fy-h),w,h); };
    bogen("spurt_bogen_in",R.l,290+28);
    bogen("spurt_bogen_finish",R.r,yI+34);
    // LIVE-ZEIT auf einer kleinen Tafel an der Rueckwand (rechts), rein kosmetisch.
    ctx.fillStyle="rgba(10,8,6,.82)"; ctx.fillRect(1076,100,100,24);
    ctx.strokeStyle="rgba(235,196,70,.7)"; ctx.lineWidth=1; ctx.strokeRect(1076.5,100.5,99,23);
    ctx.fillStyle="#f2d75a"; ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
    ctx.fillText(bahnZeitText(bahnRealSek(rennT)),1126,118);
    ctx.restore();
  }
  // BODEN-CACHE TAKESHI (Welle 4, 22.11., Chris' Livebefund "ruckelt"): die Karte (Wiese, Zonen, Route,
  // Bauten, Wald, Tor, Burg) ist waehrend eines Rennens unveraenderlich, wurde aber bei JEDEM Bild neu
  // gezeichnet -- ueber 2000 Pfadpunkte allein fuer die Route, dazu Absperrbaender, Steine, 200 Baumkandidaten.
  // Sie wird jetzt einmal in eine Offscreen-Leinwand (Weltkoordinaten, Aufloesung S je nach Zoom und
  // Pixeldichte der Leinwand, hoechstens 3x) gezeichnet und je Bild nur noch als EIN Bild aufgelegt.
  // Neu gebaut wird bei: anderer Route/Breite/Zonenliste, neu geladenen Kulissenbildern oder wenn der Zoom
  // eine groessere Aufloesung braucht (nur aufwaerts, hoechstens zwei Mal je Rennen). Gibt false zurueck,
  // wenn der Weg nicht moeglich ist (kein Offscreen-Canvas, z.B. Node-Motor) -- dann zeichnet der Aufrufer
  // wie bisher direkt. Reine Anzeige: liest keine Simulation, rr() und Boxscore bleiben unberuehrt.
  let bodenCacheT=null;
  function takeshiBodenZeichnen(R,breite,Z,zeichne){
    try{
      if(typeof document==="undefined"||bodenCacheT===false)return false;
      const dW=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,"width");
      const kx=(dW&&dW.get)?(dW.get.call(cv)/W):1;
      const brauch=Math.min(3,Math.max(1,Math.ceil(Math.max(1,cam.zoom*kx)*2)/2));
      let geladen=0; for(const k in aBild)if(aDa(k))geladen++;
      const c=bodenCacheT;
      const ok=c&&c.R===R&&c.breite===breite&&c.Z===Z&&c.geladen===geladen&&c.W===W&&c.H===H&&c.S>=brauch;
      if(!ok){
        const S=Math.max(brauch,c&&c.R===R?c.S:0,2);
        const x0=-W*0.03, y0=-H*0.03, bw=tkWeltW()+W*0.06, bh=H*1.06;
        const lw=document.createElement("canvas"); lw.width=Math.ceil(bw*S); lw.height=Math.ceil(bh*S);
        const g=lw.getContext("2d");
        if(!g){ bodenCacheT=false; return false; }
        g.setTransform(S,0,0,S,-x0*S,-y0*S);
        zeichne(g,false);
        bodenCacheT={R,breite,Z,geladen,W,H,S,x0,y0,bw,bh,lw};
      }
      const b=bodenCacheT;
      ctx.drawImage(b.lw,b.x0,b.y0,b.bw,b.bh);
      return true;
    }catch(err){ bodenCacheT=false; return false; }
  }
