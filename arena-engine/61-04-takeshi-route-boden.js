  let takeshiPublikumAn=false;
  // BURGHOF-KULISSEN (PixelLab 07.12., docs/design/pixellab-kulissen-07-12.md): Hof-Boden, Wappen, Brunnen, Galerie, Feuerkoerbe,
  // Standarten, Treppenturm, Marktstand und das Doppelfluegel-Tor. Eigener Ordner /sprites/arena/takeshi-hof/, geladen beim ersten
  // Takeshi-Bild und in aBild eingetragen (aDa()/aMust() und der Boden-Cache zaehlen sie mit). Fehlt ein Bild, bleibt die alte Zeichnung.
  const TK_HOF_TEILE=["hof_boden","hof_boden_ziegel","hof_boden_dunkel","hof_wappen","hof_brunnen","hof_fackel","hof_galerie","hof_standarte",
    "hof_treppe","hof_karren","hof_tor","hof_torfluegel_l","hof_torfluegel_r"];
  let tkHofGeladen=false;
  function tkHofLaden(){
    if(tkHofGeladen||typeof Image==="undefined")return; tkHofGeladen=true;
    for(const n of TK_HOF_TEILE){ const im=new Image(); im.src="/sprites/arena/takeshi-hof/"+n+".png"; aBild[n]=im; }
  }
  function bodenTakeshiRoute(){
    if(!takeshiPublikumAn){ tonLoopStart("takeshis-castle"); takeshiPublikumAn=true; }
    if(BA().innenhof)tkHofLaden();
    const R=routeTabelle(), z=cam.zoom, breite=BA().routeBreite||56, t=rennT;
    // GEOMETRIE (rein rechnerisch, zeichnet nichts): Zonen, Huellen von See/Hang/Hof. Steht VOR dem
    // Boden-Cache, weil Wellen, Baeume und Fallen dieselben Werte brauchen (Welle 4, 22.11.).
    const Z=BA().zonen||[{bis:1,boden:"pfad",um:"wiese"}];
    const zoneBei=(s)=>Z.find(q=>s<=q.bis)||Z[Z.length-1];
    const zoneVon=(q)=>{const i=Z.indexOf(q); return i?Z[i-1].bis:0;};
    const huelleEll=(um,rand)=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,da=false;
      for(const q of Z){ if(q.um!==um)continue; const a=zoneVon(q);
        for(let k=0;k<=24;k++){const p=routeXY(a+(q.bis-a)*k/24); da=true;
          x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);} }
      return da?{cx:(x0+x1)/2,cy:(y0+y1)/2,rx:(x1-x0)/2+rand,ry:(y1-y0)/2+rand}:null; };
    const inEll=(h,x,y,f)=>h&&Math.hypot((x-h.cx)/(h.rx*(f||1)),(y-h.cy)/(h.ry*(f||1)))<1;
    const hHang=huelleEll("huegel",80);
    const e=routeXY(1), hHof={cx:e.x,cy:e.y+44,rx:320,ry:125};
    const hSee=huelleEll("see",56);
    if(hSee){ hSee.cy+=14; hSee.ry=Math.min(hSee.ry,hSee.cy-(e.y+18)); }   // nie bis unter die Burgmauer
    const baeume=["baum_1","baum_2","baum_3","baum_4"].filter(aDa);
    let wald_=null;
    // BURGHOF (Kurs weit): feste Orte der Hof-Kulissen in Weltpixeln. hofMy = Unterkante der Zinnenmauer, hofX0 = Beginn der Hofmauer
    // oestlich der Burg, Aussentor (hofG) wo die Route x = W ueberschreitet. Feuerkoerbe stehen am Mauerfuss, an beiden Toren und im
    // Streifen zwischen den zwei Bahnen; ihr Lichtschein wird je Bild gezeichnet (zeichneFeuer), alles andere liegt im Boden-Cache.
    const hofAn=!!BA().innenhof, hofWW=W*(BA().weltF||1), hofMy=Math.round(e.y)+10, hofX0=Math.round(e.x)+48+320, hofFeuer=[];
    let hofG=null;
    if(hofAn){
      let gs=0.40; for(let q=0.30;q<0.6;q+=0.002){ if(routeXY(q).x>=W){ gs=q; break; } }
      const g=routeXY(gs); hofG={x:Math.round(g.x),y:Math.round(g.y)};
      for(let x=hofX0+80;x<hofWW-60;x+=160)if(Math.round((x-hofX0-80)/160)%3!==1&&(x-hofX0-400)%960!==0)hofFeuer.push([x,hofMy+17,.8]);   // am Mauerfuss (nicht vor Galerien und Treppentuermen)
      for(const dx of [-205,196])hofFeuer.push([Math.round(e.x)+dx,hofMy+20,.9]);                                         // Haupttor
      hofFeuer.push([hofG.x-46,hofG.y-breite/2-4,.9],[hofG.x+50,hofG.y-breite/2-4,.9]);                                   // Aussentor
      for(let x=W*1.17;x<hofWW-W*0.34;x+=215){ const mitte=(H*0.57+breite/2+H*0.88-breite/2)/2; hofFeuer.push([Math.round(x),Math.round(mitte+24),.75]); }   // zwischen den Bahnen
    }
    // STATISCHER BODEN (Schritte 1-7: Wiese, Zonen, Route, Bauten, Waldplatzierung, Tor, Burg). Nimmt den
    // Zeichenkontext als PARAMETER (Schatten auf `ctx`), damit derselbe Code einmal in eine Offscreen-Leinwand
    // (takeshiBodenZeichnen) und im Notfall direkt auf die Hauptleinwand laufen kann. Wellen (Zeit t) laufen
    // nur mit `mitWellen`, sonst zeichnet zeichneWellen() sie je Bild nach. Reine Anzeige.
    const zeichneStatisch=(ctx,mitWellen)=>{
    const teilPfad=(s0,s1)=>{ ctx.beginPath(); const n=Math.max(2,Math.ceil((s1-s0)*160));
      for(let k=0;k<=n;k++){const r=routeXY(s0+(s1-s0)*k/n); k?ctx.lineTo(r.x,r.y):ctx.moveTo(r.x,r.y);} };
    const M=(n,f)=>aMust(n)||f;               // Kachelmuster, sonst die Farbfassung
    // HUELLE ALS POLYGON ENTLANG DER ROUTE, nicht als Ellipse um ihre Bounding-Box (der
    // Prototyp hatte die Ellipse; fuer See und Hof stimmte sie, fuer Wald und Hang wirkte
    // sie an den Raendern rund und losgeloest). Jetzt: die Routenpunkte des Abschnitts,
    // einmal um `rand` nach der einen Normalen versetzt und auf dem Rueckweg nach der
    // anderen — die Flaeche schmiegt sich an den Weg.
    const huellePfad=(um,rand)=>{
      const links=[], rechts=[]; let da=false;
      for(const q of Z){ if(q.um!==um)continue; const a=zoneVon(q); da=true;
        for(let k=0;k<=28;k++){const p=routeXY(a+(q.bis-a)*k/28);
          links.push({x:p.x+p.nx*rand,y:p.y+p.ny*rand}); rechts.push({x:p.x-p.nx*rand,y:p.y-p.ny*rand});} }
      if(!da)return null;
      ctx.beginPath(); ctx.moveTo(links[0].x,links[0].y);
      for(const p of links)ctx.lineTo(p.x,p.y);
      for(let i=rechts.length-1;i>=0;i--)ctx.lineTo(rechts[i].x,rechts[i].y);
      ctx.closePath(); return true;
    };
    // Fuer See und Burghof bleibt die Ellipse richtig — ein See ist rund, ein Hof auch.
    const ell=(h,fill,dx,dy,f)=>{ if(!h)return; ctx.fillStyle=fill; ctx.beginPath();
      ctx.ellipse(h.cx+(dx||0),h.cy+(dy||0),h.rx*(f||1),h.ry*(f||1),0,0,6.283); ctx.fill(); };

    // 1. GRUNDFLAECHE: Wiese. Midoriyama heisst "Gruener Berg" — offenes, huegeliges
    //    Gelaende, kein Studio-Parcours. Grosszuegig ueber den Weltausschnitt hinaus, weil
    //    die Kamera bei Zoom 1 die ganze Karte zeigt und an den Raendern nichts fehlen darf.
    const WW=W*(BA().weltF||1);
    ctx.fillStyle=M("boden_wiese","#2f6b2a"); ctx.fillRect(-W,-H,WW+2*W,3*H);
    // 1b. BLUMENFLECKEN UND TRAMPELPFADE (Kulissen-QS 08.11., Rang 1 des Audits
    //     docs/design/kulissen-qualitaets-audit-08-11.md: "70% einfarbige Wiesenkachel mit
    //     sichtbarem Raster"). Keine neue Kachel -- nur eine saatfeste Deckschicht UEBER dem
    //     bestehenden createPattern-Fill, die das Raster bricht: Bluetenflecken (drei bis sechs
    //     Tupfen je Fleck) und ein paar helle Trampelpfad-Striche abseits der eigentlichen Route.
    //     Rein dekorativ, liest nichts aus BA()/routeXY() ausser der Weltgroesse.
    for(let i=0;i<46*(WW/W);i++){ const x=(bodenSaat(i+2000)*(WW/W+2)-1)*W, y=(bodenSaat(i+2010)*3-1)*H;
      const n=3+Math.floor(bodenSaat(i+2020)*4), farbe=["#e8d9e0","#f2e37a","#d8eaa0"][Math.floor(bodenSaat(i+2030)*3)];
      ctx.globalAlpha=0.45; ctx.fillStyle=farbe;
      for(let k=0;k<n;k++){ const dx=(bodenSaat(i*7+k+2100)-0.5)*20, dy=(bodenSaat(i*7+k+2140)-0.5)*14;
        ctx.beginPath(); ctx.ellipse(x+dx,y+dy,2.2,1.6,0,0,6.283); ctx.fill(); }
      ctx.globalAlpha=1; }
    for(let i=0;i<9;i++){ const x0=bodenSaat(i+2300)*W, y0=bodenSaat(i+2320)*H;
      const a0=bodenSaat(i+2340)*6.283, len=50+bodenSaat(i+2360)*80;
      ctx.strokeStyle="rgba(180,160,100,.16)"; ctx.lineWidth=6+bodenSaat(i+2380)*4; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x0+Math.cos(a0)*len,y0+Math.sin(a0)*len); ctx.stroke(); }
    // 2. UMGEBUNGEN je Zone. Wald um die Holzbauten und an den Kartenraendern, trockener
    //    Hang unter dem Anstieg zur Burg, der See mit Schlammufer, Pflaster im Burghof.
    if(huellePfad("waelle",92)){ ctx.fillStyle=M("boden_wald","#1f3a2a"); ctx.fill(); }
    ctx.fillStyle=M("boden_wald","#1f3a2a");
    ctx.beginPath(); ctx.ellipse(W*0.28,-H*0.02,W*0.5,H*0.32,0,0,6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W*0.15,H*1.02,W*0.30,H*0.22,0,0,6.283); ctx.fill();
    if(huellePfad("huegel",84)){ ctx.fillStyle=M("boden_hang","#7a5a2a"); ctx.fill(); }
    ell(hHof,M("boden_pflaster","#a08050"));
    // KURS WEIT: der BURGHOF als Kopfsteinpflaster-Flaeche hinter dem Aussentor (x ab 1,0 W) bis zum Ostwall, unter der Zinnenmauer.
    if(BA().innenhof){ const hx0=W*0.78, hy0=H*0.36;   // ab dem linken Burgfluegel (x = 1,10 W - 370 px), sonst bleibt unter der Mauer ein Wiesenstreifen
      const hofM=aMust("hof_boden");
      ctx.fillStyle=hofM||M("boden_pflaster","#a08050"); ctx.fillRect(hx0,hy0,WW-hx0+W,H*1.2);
      if(!hofM){
      ctx.strokeStyle="rgba(50,32,16,.22)"; ctx.lineWidth=1; ctx.beginPath();
      for(let x=hx0+40;x<WW+W;x+=72){ ctx.moveTo(x,hy0); ctx.lineTo(x,H+90); }
      for(let y=hy0+30;y<H+90;y+=44){ ctx.moveTo(hx0,y); ctx.lineTo(WW+W,y); }
      ctx.stroke();
      } else {
        // HOF-BODEN (PixelLab 07.12.): graue Platten, Ziegelband am Mauerfuss, Wappenplatz im Vorhof, weiche Lichtinseln und der
        // Schlagschatten der Zinnenmauer (Licht von oben links wie bei allen Bauten der Karte).
        const zg=aMust("hof_boden_ziegel"), wx=W*0.878, wy=H*0.615;
        if(zg){ ctx.fillStyle=zg; ctx.fillRect(hx0,hofMy,WW-hx0+W,14);
          ctx.beginPath(); ctx.arc(wx,wy,78,0,6.283); ctx.arc(wx,wy,60,0,6.283,true); ctx.fill();
          ctx.strokeStyle="rgba(30,20,14,.5)"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(wx,wy,78,0,6.283); ctx.moveTo(wx+60,wy); ctx.arc(wx,wy,60,0,6.283); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hx0,hofMy+14.5); ctx.lineTo(WW+W,hofMy+14.5); ctx.stroke(); }
        if(aDa("hof_wappen")){ const wp=aBild.hof_wappen; ctx.drawImage(wp,Math.round(wx-wp.naturalWidth/2),Math.round(wy-wp.naturalHeight/2)); }
        for(let i=0;i<7;i++){ const lx=hx0+140+i*(WW-hx0)/7, ly=H*(i%2?0.73:0.47), lg=ctx.createRadialGradient(lx,ly,10,lx,ly,170);
          lg.addColorStop(0,"rgba(255,236,190,.16)"); lg.addColorStop(1,"rgba(255,236,190,0)"); ctx.fillStyle=lg; ctx.fillRect(lx-170,ly-170,340,340); }
        const ms=ctx.createLinearGradient(0,hofMy,0,hofMy+34); ms.addColorStop(0,"rgba(12,10,20,.42)"); ms.addColorStop(1,"rgba(12,10,20,0)");
        ctx.fillStyle=ms; ctx.fillRect(hx0,hofMy,WW-hx0+W,34);
      }
      ctx.fillStyle="rgba(0,0,0,.28)"; ctx.fillRect(hx0-7,hy0,7,H*1.2);
      ctx.fillStyle=M("boden_wald","#1f3a2a"); ctx.beginPath(); ctx.ellipse(W*1.62,-H*0.02,W*0.75,H*0.26,0,0,6.283); ctx.fill(); }
    if(hSee){
      ell(hSee,M("boden_schlamm","#5a3b22"),0,0,1.14); ell(hSee,M("boden_see","#2d6d8a"));
      if(mitWellen){
        ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1;
        for(let k=0;k<8;k++){const ph=(t*0.4+k*0.125)%1; ctx.beginPath();
          ctx.ellipse(hSee.cx+(bodenSaat(k+900)-0.5)*hSee.rx*1.3,hSee.cy+(bodenSaat(k+950)-0.5)*hSee.ry*1.3,4+ph*12,2+ph*5,0,0,6.283); ctx.stroke();}
      }
      // SCHILF AM UFER (Kulissen-QS 08.11., Audit-Wunsch "See mit Ufer, Schilf und Steg"): kein
      // neuer Download, nur ein paar Grasklingen-Buendel im Schlammring knapp ausserhalb der
      // Wasserflaeche. Saatfest, deshalb an jedem Spieltag dieselben Buendel.
      for(let i=0;i<14;i++){ const ang=bodenSaat(i+960)*6.283, rr=0.98+bodenSaat(i+980)*0.16;
        const rx=hSee.cx+Math.cos(ang)*hSee.rx*rr, ry=hSee.cy+Math.sin(ang)*hSee.ry*rr;
        ctx.strokeStyle="rgba(70,110,56,.8)"; ctx.lineWidth=1.3; ctx.lineCap="round";
        for(let b=0;b<4;b++){ const bx=rx+(bodenSaat(i*5+b+1700)-0.5)*8, by=ry+(bodenSaat(i*5+b+1740)-0.5)*5;
          const h=5+bodenSaat(i*5+b+1780)*5, lean=(bodenSaat(i*5+b+1820)-0.5)*4;
          ctx.beginPath(); ctx.moveTo(bx,by); ctx.quadraticCurveTo(bx+lean*0.5,by-h*0.6,bx+lean,by-h); ctx.stroke(); } } }
    for(const [fx,fy,rx,ry] of (BA().tuempel||[])){ const x=fx*W,y=fy*H;
      ctx.fillStyle="#3a2816"; ctx.beginPath(); ctx.ellipse(x,y,rx+7,ry+6,0,0,6.283); ctx.fill();
      ctx.fillStyle=M("boden_sumpf","#3d6b78"); ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,6.283); ctx.fill(); }
    // 3. DIE ROUTE, Abschnitt fuer Abschnitt mit dem Untergrund ihrer Zone. Erst ein
    //    dunkler Saum ueber die ganze Laenge, dann je Zone der Belag als dicker Strich.
    ctx.lineJoin="round"; ctx.lineCap="round";
    teilPfad(0,1); ctx.strokeStyle="#241a0f"; ctx.lineWidth=breite+8; ctx.stroke();
    for(const q of Z){ const a=Math.max(0,zoneVon(q)-0.012), b=Math.min(1,q.bis+0.012);
      if(q.boden==="planken"){
        // DER STEG UEBER DEN SEE. Prozedural statt Kachel: Holzton, Querbretter alle 9 px,
        // Pfosten alle 44 px. Das Terrain-Blatt hat keine kachelbare Bretterflaeche, und
        // eine gedrehte Kachel sieht auf einer Kurve schlechter aus als gezeichnete Bretter.
        teilPfad(a,b); ctx.strokeStyle="#7d5c34"; ctx.lineWidth=breite-8; ctx.stroke();
        ctx.strokeStyle="rgba(40,24,10,.55)"; ctx.lineWidth=2; const n=Math.ceil((b-a)*R.len/9);
        for(let k=0;k<=n;k++){const r=routeXY(a+(b-a)*k/n); ctx.beginPath();
          ctx.moveTo(r.x-r.nx*(breite/2-5),r.y-r.ny*(breite/2-5));
          ctx.lineTo(r.x+r.nx*(breite/2-5),r.y+r.ny*(breite/2-5)); ctx.stroke();}
        ctx.fillStyle="#3e2a14"; const m=Math.ceil((b-a)*R.len/44);
        for(let k=0;k<=m;k++){const r=routeXY(a+(b-a)*k/m);
          for(const sg of [-1,1])ctx.fillRect(Math.round(r.x+sg*r.nx*(breite/2-3))-2,Math.round(r.y+sg*r.ny*(breite/2-3))-9,4,11);} }
      else { const bild={pfad:"boden_pfad",kies:"boden_kies",schlamm:"boden_schlamm",pflaster:"boden_pflaster"}[q.boden]||"boden_pfad";
        teilPfad(a,b); ctx.strokeStyle=M(bild,"#8a6a3a"); ctx.lineWidth=breite; ctx.stroke(); } }
    // Schlamm an Ein- und Ausstieg des Sees; Pfuetzen auf Pfad und Kies (nicht auf Steg
    // oder Pflaster). Saatfest ueber bodenSaat — der Boden soll nicht bei jedem Bild tanzen.
    for(const q of Z){ if(q.um!=="see")continue;
      for(const s of [zoneVon(q),q.bis]){ teilPfad(Math.max(0,s-0.035),Math.min(1,s+0.03));
        ctx.strokeStyle=M("boden_schlamm","#5a3b22"); ctx.lineWidth=breite+2; ctx.stroke(); } }
    for(let i=0;i<40;i++){ const s=bodenSaat(i+500), q=zoneBei(s);
      if(q.boden==="planken"||q.boden==="pflaster")continue;
      const r=routeXY(s), qq=(bodenSaat(i+540)-0.5)*(breite-18);
      ctx.fillStyle="rgba(90,130,170,"+(0.16+bodenSaat(i+560)*0.22)+")"; ctx.beginPath();
      ctx.ellipse(r.x+r.nx*qq,r.y+r.ny*qq,4+bodenSaat(i+580)*7,2+bodenSaat(i+620)*3,0,0,6.283); ctx.fill(); }
    // 4. BAUTEN UND FELS: Zaun nur noch an Fallen, Absperrband sonst (Kulissen-QS 08.11., Audit
    //    docs/design/kulissen-qualitaets-audit-08-11.md: "Zaunpfosten mechanisch im Takt" ->
    //    "Absperrbänder statt des mechanischen Zaun-Takts (Zaun nur noch an Fallen)"). HUERDEN_N()
    //    sind dieselben Fallen-Bogenlaengen wie Schritt 8 unten, hier auf die Holzbauten-Zone
    //    ("waelle") gefiltert -- reine Anzeige, HUERDEN_N()/zoneBei() bleiben unveraendert.
    { const fallenS=HUERDEN_N().filter(h=>zoneBei(h).um==="waelle");
      if(aDa("zaun_holz")){ const zn=aBild.zaun_holz;
        for(const h of fallenS){ const r=routeXY(h);
          for(const sg of [-1,1])ctx.drawImage(zn,Math.round(r.x+sg*r.nx*(breite/2+12)-16),Math.round(r.y+sg*r.ny*(breite/2+12)-26)); } }
      for(const q of Z){ if(q.um!=="waelle")continue; const a=zoneVon(q), b=q.bis, n=Math.ceil((b-a)*R.len/4);
        for(const sg of [-1,1]){ const pts=[];
          for(let k=0;k<=n;k++){ const r=routeXY(a+(b-a)*k/n), d=breite/2+9; pts.push({x:r.x+sg*r.nx*d,y:r.y+sg*r.ny*d}); }
          const band=(farbe,versatz)=>{ ctx.strokeStyle=farbe; ctx.lineWidth=3; ctx.setLineDash([9,9]); ctx.lineDashOffset=versatz;
            ctx.beginPath(); pts.forEach((p,k)=>k?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.stroke(); };
          band("#1a1a1a",0); band("#e2b414",9); } }
      ctx.setLineDash([]); ctx.lineDashOffset=0; }
    { const st=aMust("boden_stein");
      for(const q of Z){ if(q.um!=="huegel")continue; const a=zoneVon(q);
        for(let i=0;i<16;i++){ const r=routeXY(a+bodenSaat(i+1000)*(q.bis-a));
          const sg=bodenSaat(i+1050)>0.5?1:-1, d=breite/2+14+bodenSaat(i+1100)*46;
          const x=r.x+r.nx*sg*d, y=r.y+r.ny*sg*d, rr=5+bodenSaat(i+1150)*7;
          if(inEll(hSee,x,y,1.1)||inEll(hHof,x,y))continue;
          ctx.save(); ctx.beginPath(); ctx.ellipse(x,y,rr,rr*0.7,0,0,6.283); ctx.clip();
          ctx.fillStyle=st||"#9a9486"; ctx.fillRect(x-rr,y-rr,2*rr,2*rr); ctx.restore();
          ctx.strokeStyle="rgba(0,0,0,.45)"; ctx.lineWidth=1; ctx.beginPath();
          ctx.ellipse(x,y,rr,rr*0.7,0,0,6.283); ctx.stroke(); } } }
    // 5. BAEUME: nur auf Wiese und Wald, nie auf Route, See, Hof, Burgzone oder Tuempel —
    //    Fuss UND Krone werden geprueft, sonst haengt eine Krone ueber dem Weg.
    // GECACHT (Task #9, 13.10.): `wald_` haengt nur an `R` (routeTabelle()) und `breite` —
    // beide stehen fuer die Dauer eines Rennens fest (routeCache wird erst in reset() neu
    // gezogen). Vorher lief die 130-Punkte-Kandidatenliste MIT ihren `nahe()`-Abstands-
    // messungen bei jedem draw()-Aufruf erneut, obwohl das Ergebnis nie wechselt — s.
    // docs/design/takeshi-performance-diagnose-13-10.md (CPU-Profil: `nahe()` groesster
    // Einzelposten im Takeshi-Draw). Reiner Darstellungs-Cache, keine Simulationslogik
    // beruehrt: `wald_` fliesst nur ins Zeichnen der Baumkronen (Schritt "Baeume zuletzt"
    // unten), nie in rr()/wert()/Boxscore.
    if(waldCache&&waldCache.R===R&&waldCache.breite===breite){
      wald_=waldCache.wald_;
    } else {
      const nahe=(x,y)=>{ let m=1e9; for(let i=0;i<R.pts.length;i+=2){const d=Math.hypot(R.pts[i].x-x,R.pts[i].y-y); if(d<m)m=d;} return m; };
      wald_=[];
      // KULISSEN-QS 08.11. (Audit: "Waldstücke als zusammenhängende Kronen ... statt dunkelgrüner
      // Kachel", "Kirschbäume entlang des Weges"): 210 statt 130 Kandidaten -- dichteres Blaetterdach
      // -- und jeder Punkt naeher am Weg ist mit 40% Chance ein Kirschbaum statt einer Kiefer
      // (`kirsch`-Flagge, gelesen im Zeichenschritt "Baeume zuletzt" unten). Reiner Darstellungs-
      // Cache wie vorher, bleibt an `R`/`breite` gebunden, ruehrt rr()/wert()/Boxscore nicht an.
      for(let i=0;i<210;i++){ const x=bodenSaat(i+700)*W, y=bodenSaat(i+760)*H;
        const d=Math.min(nahe(x,y),nahe(x,y-30));
        if(d<breite*0.5+22)continue;
        if(!BA().innenhof&&x>W*0.42&&y<H*0.36)continue;                   // Platz fuer die Burg (Kurs weit: die Burg steht im Hof)
        if(BA().innenhof&&x>W*0.78-12&&y>H*0.36-46)continue;              // Kurs weit: kein Baum auf dem Pflaster des Vorhofs (07.12.)
        if(inEll(hSee,x,y,1.2)||inEll(hSee,x,y-30,1.2)||inEll(hHof,x,y,1.05)||inEll(hHof,x,y-30,1.05))continue;
        if((BA().tuempel||[]).some(([fx,fy,rx,ry])=>Math.hypot((x-fx*W)/(rx+12),(y-fy*H)/(ry+12))<1
          ||Math.hypot((x-fx*W)/(rx+12),(y-30-fy*H)/(ry+12))<1))continue;
        if(inEll(hHang,x,y,1.0)&&bodenSaat(i+800)<0.7)continue;           // am Hang nur wenige
        const kirsch=d<breite*0.5+95&&bodenSaat(i+840)<0.4;
        wald_.push({x,y,i,kirsch}); }
      wald_.sort((a,b)=>a.y-b.y);
      waldCache={R,breite,wald_};
    }
    // 6. DAS TOR am Sammelplatz: ein Torii statt zweier Palisadenstuecke (Kulissen-QS 08.11.,
    //    Audit docs/design/kulissen-qualitaets-audit-08-11.md: "ein Torii am Routenanfang").
    //    hind_wand bleibt der Rueckfall, falls die neue Requisite einmal nicht laedt --
    //    dasselbe Fehlen-tolerant-Muster wie ueberall sonst in dieser Funktion.
    { const r=routeXY(0);
      if(aDa("takeshi_torii")){ const to=aBild.takeshi_torii, s=Math.max(1,(breite+34)/to.naturalWidth);
        const tw=to.naturalWidth*s, th=to.naturalHeight*s;
        ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath();
        ctx.ellipse(r.x+6,r.y+4,tw*0.4,th*0.14,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        ctx.drawImage(to,Math.round(r.x-tw/2),Math.round(r.y-th),tw,th);
      } else if(aDa("hind_wand")){
        for(const sg of [-1,1])ctx.drawImage(aBild.hind_wand,Math.round(r.x+sg*r.nx*(breite/2+10)-16),Math.round(r.y+sg*r.ny*(breite/2+10)-58));
      }
      ctx.strokeStyle="rgba(255,255,255,.8)"; ctx.lineWidth=3; ctx.beginPath();
      ctx.moveTo(r.x-r.nx*breite/2,r.y-r.ny*breite/2); ctx.lineTo(r.x+r.nx*breite/2,r.y+r.ny*breite/2); ctx.stroke(); }
    // 7. DIE BURG am Routenende: Torhaus auf dem Endpunkt, Mauer und Tuerme links und
    //    rechts, Banner, Ruestkammer-Deko der Emperor's Guards. Alles Welt, nicht Fries.
    const bx=Math.round(e.x), by=Math.round(e.y);
    if(aDa("burg_mauer")&&aDa("burg_turm")&&aDa("burg_tor")){
      const mw=aBild.burg_mauer, tw=aBild.burg_turm, tor=aBild.burg_tor, top=by-140;
      for(const k of [0,1]){ ctx.drawImage(mw,bx-48-160*(k+1),top+86); ctx.drawImage(mw,bx+48+160*k,top+86); }
      ctx.drawImage(tw,bx-48-320-30,top-8); ctx.drawImage(tw,bx+48+320-40,top-8);
      const hofTor=hofAn&&aDa("hof_tor");
      if(hofTor){
        // HAUPTTOR (PixelLab 07.12.): echtes Doppelfluegel-Tor mit zwei Wachtuermen; die Durchfahrt liegt auf dem Routenende, dahinter Dunkel.
        const ht=aBild.hof_tor, tx=bx-93, ty=by+12-ht.naturalHeight;
        const dg=ctx.createLinearGradient(0,ty+91,0,ty+151); dg.addColorStop(0,"#0c0a10"); dg.addColorStop(1,"#2a2018");
        ctx.fillStyle=dg; ctx.fillRect(tx+76,ty+88,34,64);
        ctx.drawImage(ht,tx,ty);
      } else ctx.drawImage(tor,bx-48,top);
      if(aDa("deko_banner")){const bn=aBild.deko_banner; for(const x of (hofTor?[bx-190,bx+190]:[bx-150,bx+150]))ctx.drawImage(bn,0,0,96,80,x-48,top+20,96,80);}
      for(const [n,dx,dy] of [["deko_pranger",-150,-6],["deko_stock",-96,6],["deko_holz",70,-2],["falle_fass",130,-24]]){
        if(aDa(n))ctx.drawImage(aBild[n],bx+dx+(hofTor?(dx<0?-44:34):0),by+dy); }
      const zl=routeXY(0.985); ctx.setLineDash([6,6]); ctx.lineWidth=3; ctx.strokeStyle="#fff";
      ctx.beginPath(); ctx.moveTo(zl.x-zl.nx*breite/2,zl.y-zl.ny*breite/2);
      ctx.lineTo(zl.x+zl.nx*breite/2,zl.y+zl.ny*breite/2); ctx.stroke(); ctx.setLineDash([]);
      // KURS WEIT: die Zinnenmauer des Hofs laeuft von den Burgfluegeln nach Osten bis zum Ostwall, Tuerme und Banner alle 480 px;
      // am Aussentor (Uebergang von Abschnitt 1 zu 2) stehen Turm, Torbalken und Banner.
      if(BA().innenhof){
        for(let x=bx+48+320;x<WW+W*0.1;x+=160)ctx.drawImage(mw,Math.round(x),top+86);
        for(let x=bx+48+320+480;x<WW+40;x+=480){ ctx.drawImage(tw,Math.round(x-48),top-8);
          if(aDa("deko_banner")){const bn=aBild.deko_banner; ctx.drawImage(bn,0,0,96,80,Math.round(x-48),top+60,96,80);} }
        ctx.drawImage(tw,Math.round(WW-70),top-8);
        const gx=hofG.x, gy=hofG.y, hofNeu=aDa("hof_torfluegel_l")&&aDa("hof_torfluegel_r");
        // HOFMAUER (PixelLab 07.12.): Zuschauergalerien im mittleren Mauerfeld zwischen zwei Tuermen, Treppentuerme und Standarten davor
        if(aDa("hof_galerie")){ const ga=aBild.hof_galerie;
          for(let x=bx+48+320+160;x<WW-200;x+=480)ctx.drawImage(ga,Math.round(x+80-ga.naturalWidth/2),hofMy-ga.naturalHeight); }
        if(aDa("hof_treppe")){ const tr=aBild.hof_treppe;
          for(let x=bx+48+320+400;x<WW-200;x+=960)ctx.drawImage(tr,Math.round(x-tr.naturalWidth/2),hofMy+22-tr.naturalHeight); }
        if(aDa("hof_standarte")){ const sd=aBild.hof_standarte;
          for(let x=bx+48+320+320;x<WW-120;x+=480){ ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath(); ctx.ellipse(x+4,hofMy+26,12,4,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
            ctx.drawImage(sd,Math.round(x-sd.naturalWidth/2),hofMy+27-sd.naturalHeight); } }
        // VORHOF westlich des Haupttors: Wappenplatz und Marktstand an der Mauer; der BRUNNEN steht in der Kehre am Ostwall, das Feld laeuft um ihn herum
        const schatten=(x,y,rx,ry)=>{ ctx.globalAlpha=0.24; ctx.fillStyle="#0a0e08"; ctx.beginPath(); ctx.ellipse(x+5,y,rx,ry,0,0,6.283); ctx.fill(); ctx.globalAlpha=1; };
        if(aDa("hof_brunnen")){ const br=aBild.hof_brunnen, fx=Math.round(W*1.985), fy=Math.round(H*0.805), bw=br.naturalWidth*.85, bh=br.naturalHeight*.85; schatten(fx,fy-5,40,11); ctx.drawImage(br,Math.round(fx-bw/2),Math.round(fy-bh),bw,bh); }
        if(aDa("hof_karren")){ const ka=aBild.hof_karren, kx=Math.round(W*0.80), ky=hofMy+58; schatten(kx,ky-4,24,7); ctx.drawImage(ka,kx-Math.round(ka.naturalWidth/2),ky-ka.naturalHeight); }
        // AUSSENTOR (Uebergang von Abschnitt 1 zu 2): Torturm noerdlich des Wegs, Schwelle aus dunklem Pflaster, die zwei Torfluegel stehen offen
        ctx.drawImage(tw,gx-48,gy-34-150);
        if(hofNeu){
          const sw=aMust("hof_boden_dunkel"); ctx.fillStyle=sw||"#3a3a44"; ctx.fillRect(gx-9,gy-breite/2-6,18,breite+12);
          ctx.strokeStyle="rgba(10,8,12,.6)"; ctx.lineWidth=1; ctx.strokeRect(gx-9.5,gy-breite/2-6.5,19,breite+13);
          const fl=aBild.hof_torfluegel_l, fr=aBild.hof_torfluegel_r;
          ctx.drawImage(fl,gx-4,Math.round(gy-breite/2+6-fl.naturalHeight));                                        // Nordfluegel am Turmfuss
          ctx.drawImage(fr,gx-2,Math.round(gy+breite/2+40-fr.naturalHeight));                                       // Suedfluegel jenseits des Wegs
          if(aDa("hof_standarte")){ const sd=aBild.hof_standarte; ctx.drawImage(sd,gx-92,Math.round(gy-breite/2-2-sd.naturalHeight)); }
        } else {
        ctx.strokeStyle="#4a3320"; ctx.lineWidth=6; ctx.lineCap="square";
        ctx.beginPath(); ctx.moveTo(gx,gy-34); ctx.lineTo(gx,gy+breite/2+6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx-6,gy-breite/2-4); ctx.lineTo(gx-6,gy+breite/2+6); ctx.stroke();
        ctx.lineWidth=3; ctx.strokeStyle="#e8c23a"; ctx.setLineDash([5,5]); ctx.beginPath(); ctx.moveTo(gx-3,gy-breite/2); ctx.lineTo(gx-3,gy+breite/2); ctx.stroke(); ctx.setLineDash([]);
        if(aDa("deko_banner")){const bn=aBild.deko_banner; ctx.drawImage(bn,0,0,96,80,gx-78,gy-130,96,80);}
        }
        // FEUERKOERBE (Bild im Cache, Lichtschein je Bild in zeichneFeuer)
        if(aDa("hof_fackel")){ const fk=aBild.hof_fackel;
          for(const [fx,fy,fs] of hofFeuer){ const fw=fk.naturalWidth*fs, fh=fk.naturalHeight*fs;
            ctx.globalAlpha=0.24; ctx.fillStyle="#0a0e08"; ctx.beginPath(); ctx.ellipse(fx+3,fy-1,9,3,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
            ctx.drawImage(fk,Math.round(fx-fw/2),Math.round(fy-fh),fw,fh); } }
      }
    }
    };
    // WELLEN auf dem See: einzige zeitabhaengige Zeichnung des Bodens, deshalb ausserhalb des Caches.
    const zeichneWellen=()=>{ if(!hSee)return;
      ctx.save(); ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1;
      for(let k=0;k<8;k++){const ph=(t*0.4+k*0.125)%1; ctx.beginPath();
        ctx.ellipse(hSee.cx+(bodenSaat(k+900)-0.5)*hSee.rx*1.3,hSee.cy+(bodenSaat(k+950)-0.5)*hSee.ry*1.3,4+ph*12,2+ph*5,0,0,6.283); ctx.stroke();}
      ctx.restore(); };
    // LICHT DER FEUERKOERBE (Burghof, 07.12.): flackernder warmer Schein um jede Flamme, je Bild ueber dem Boden-Cache. Reine Anzeige.
    const zeichneFeuer=()=>{ if(!hofFeuer.length||!aDa("hof_fackel"))return;
      ctx.save(); ctx.globalCompositeOperation="lighter";
      hofFeuer.forEach(([fx,fy,fs],i)=>{ const cy=fy-56*fs, fl=0.5+0.5*Math.sin(t*9+i*2.1)*Math.sin(t*5.3+i), r=30+6*fl;
        const lg=ctx.createRadialGradient(fx,cy,2,fx,cy,r); lg.addColorStop(0,"rgba(255,190,90,"+(0.34+0.12*fl).toFixed(3)+")"); lg.addColorStop(1,"rgba(255,140,40,0)");
        ctx.fillStyle=lg; ctx.fillRect(fx-r,cy-r,2*r,2*r);
        const bg=ctx.createRadialGradient(fx,fy,2,fx,fy,r*1.25); bg.addColorStop(0,"rgba(255,170,70,"+(0.13+0.05*fl).toFixed(3)+")"); bg.addColorStop(1,"rgba(255,140,40,0)");
        ctx.save(); ctx.translate(fx,fy); ctx.scale(1,.45); ctx.translate(-fx,-fy); ctx.fillStyle=bg; ctx.fillRect(fx-r*1.25,fy-r*1.25,2.5*r,2.5*r); ctx.restore(); });
      ctx.restore(); };
    ctx.save(); ctx.translate(W/2-camR.x*z, H/2-camR.y*z); ctx.scale(z,z);
    if(takeshiBodenZeichnen(R,breite,Z,zeichneStatisch)){ zeichneWellen(); zeichneFeuer();
      // Zeichenzustand wie nach dem direkten Zeichnen (Schritt 7 endet so), damit Fallen/Baeume unveraendert aussehen.
      ctx.lineJoin="round"; ctx.lineCap="round"; ctx.lineWidth=3; ctx.strokeStyle="#fff"; ctx.setLineDash([]); ctx.lineDashOffset=0; ctx.globalAlpha=1;
    } else { zeichneStatisch(ctx,true); zeichneFeuer(); }
    if(!wald_&&waldCache)wald_=waldCache.wald_;
    // 8. DIE FALLEN an den Wegpunkten: DIESELBEN zehn Bilder wie in der Burgpunkte-Runde,
    //    nur einmal je Station statt einmal je Spur, und in Weltkoordinaten — sie wachsen
    //    also mit der Kamera. Dazu ein Wegpunkt-Pfahl mit so vielen Sternen, wie die Falle
    //    Burgpunkte wert ist: damit liest sich die Karte als Kurs ("da vorne kommt eine
    //    Drei-Sterne-Falle") statt als Bahn mit Saeulen.
    HUERDEN_N().forEach((h,i)=>{ const r=routeXY(h);
      // KULISSEN-QS NACHTRAG 08.11.: Math.atan2(r.ty,r.tx) ist die Richtung der Streckentangente
      // an dieser Stelle (routeXY() liefert sie, nur lesend benutzt) -- damit folgt die Wasser-/
      // Eis-/Schlammflaeche in zeichneFalleTakeshi() der lokalen Neigung der Route statt starr
      // bildschirm-achsenparallel zu liegen.
      zeichneFalleTakeshi(i,r.x,r.y+12,i%3,Math.atan2(r.ty,r.tx));
      const st=(BA().fallenStufe||{})[HUERDEN_TYP(i)]||1;
      const px=r.x+r.nx*(breite/2+10), py=r.y+r.ny*(breite/2+10);
      ctx.fillStyle="#3a2a18"; ctx.fillRect(px-2,py-18,4,20);
      ctx.fillStyle="#e8d8a8"; ctx.beginPath(); ctx.moveTo(px-2,py-18); ctx.lineTo(px+12,py-14); ctx.lineTo(px-2,py-9); ctx.closePath(); ctx.fill();
      setzeFont(ctx,"700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left"; ctx.fillStyle="#f2d75a";
      ctx.fillText("★".repeat(st),px-2,py-20);
      // TK-1: FALLEN-NAMENSSCHILD AM WEGPFAHL (broadcast-optik-bahn-27-09.md Abschnitt 5.3):
      // "ab Zoom 1,5x lesbar". Reine Anzeige -- BA().fallenName ist eine Datenzeile, kein
      // Simulationsfeld; fallenLook(i)/HUERDEN_TYP(i) sind bestehende, reine Lesefunktionen.
      if(cam.zoom>=1.5){
        const name=(BA().fallenName||{})[fallenLook(i)];
        if(name){ setzeFont(ctx,"600 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#e6e0d2";
          ctx.fillText(name,px-2,py-28); }
      }
    });
    // 8b. PUBLIKUM UND FERNSEHSHOW (Kulissen-QS 08.11., Audit: "Tribünenblöcke ... an zwei, drei
    //     Stellen entlang der Route, Wimpelketten über dem Weg, ein Kamerakran"). Liest nur
    //     routeXY()/breite, die bestehende Routen-Geometrie -- keine neue Station, kein Treffer-
    //     oder Wertungscode. Platzierung meidet die Seezone (0,36..0,60), damit kein Block auf
    //     dem Wasser steht.
    if(aDa("takeshi_tribuene")){ const tb=aBild.takeshi_tribuene;
      for(const [s,sg] of (BA().tribuenen||[[0.20,-1],[0.68,1],[0.90,-1]])){ const r=routeXY(s), d=breite/2+54;
        const x=r.x+sg*r.nx*d, y=r.y+sg*r.ny*d;
        ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath();
        ctx.ellipse(x+6,y+4,tb.naturalWidth*0.42,tb.naturalHeight*0.16,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        ctx.drawImage(tb,Math.round(x-tb.naturalWidth/2),Math.round(y-tb.naturalHeight*0.82)); } }
    { const FARBEN=["#d3453b","#e8c23a","#3f8f5c","#3a6fb0"];
      for(let k=0;k<7;k++){ const s=0.08+k*0.125, r=routeXY(s), half=breite/2+14;
        const ax=r.x-r.nx*half, ay=r.y-r.ny*half-34, bx=r.x+r.nx*half, by=r.y+r.ny*half-34;
        const mx=(ax+bx)/2, my=(ay+by)/2+10;
        ctx.strokeStyle="rgba(60,44,20,.7)"; ctx.lineWidth=1.2; ctx.beginPath();
        ctx.moveTo(ax,ay); ctx.quadraticCurveTo(mx,my,bx,by); ctx.stroke();
        for(let j=1;j<9;j++){ const tt=j/9;
          const px=(1-tt)*(1-tt)*ax+2*(1-tt)*tt*mx+tt*tt*bx, py=(1-tt)*(1-tt)*ay+2*(1-tt)*tt*my+tt*tt*by;
          ctx.fillStyle=FARBEN[(k*9+j)%FARBEN.length];
          ctx.beginPath(); ctx.moveTo(px-3,py); ctx.lineTo(px+3,py); ctx.lineTo(px,py+6); ctx.closePath(); ctx.fill(); } } }
    { const r=routeXY(0.03), sg=1, d=breite/2+90, bx=r.x+sg*r.nx*d, by=r.y+sg*r.ny*d;
      ctx.globalAlpha=0.2; ctx.fillStyle="#0a0e08"; ctx.beginPath(); ctx.ellipse(bx+5,by+3,20,7,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
      ctx.fillStyle="#4a4f57"; ctx.fillRect(bx-9,by-6,18,10);
      ctx.strokeStyle="#363b42"; ctx.lineWidth=4; ctx.lineCap="round"; ctx.beginPath();
      ctx.moveTo(bx,by-4); ctx.lineTo(bx-54,by-62); ctx.stroke();
      ctx.fillStyle="#1c1f24"; ctx.fillRect(bx-62,by-68,14,10);
      ctx.strokeStyle="#262a30"; ctx.lineWidth=1; ctx.beginPath();
      ctx.moveTo(bx-6,by-8); ctx.lineTo(bx-50,by-60); ctx.moveTo(bx+2,by-10); ctx.lineTo(bx-46,by-56); ctx.stroke(); }
    // Baeume zuletzt (ueber Route und Fallen), nach y sortiert wie eine Tiefenreihe. Jede Krone
    // bekommt denselben Schlagschatten-Versatz wie Torii/Tribuene (Kulissen-QS 08.11., Audit
    // "Licht ... weiche Schatten aller Bauten in eine Richtung"); Kirschbaeume ersetzen die
    // Kiefer, wenn der Punkt beim Cache-Bau als wegnah markiert wurde (s.o.).
    { const kirschDa=aDa("takeshi_kirschbaum");
      for(const b of wald_){ const im=(b.kirsch&&kirschDa)?aBild.takeshi_kirschbaum:(baeume.length?aBild[baeume[b.i%baeume.length]]:null);
        if(!im)continue; const iw=im.naturalWidth, ih=im.naturalHeight;
        ctx.globalAlpha=0.22; ctx.fillStyle="#0a0e08"; ctx.beginPath();
        ctx.ellipse(b.x+6,b.y+4,iw*0.34,ih*0.14,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        ctx.drawImage(im,Math.round(b.x-iw/2),Math.round(b.y-ih)); } }
    ctx.restore();
    // 8c. TIEFE BEIM ZOOM: Vordergrund-Silhouetten plus Vignette (Kulissen-QS 08.11., Audit:
    //     "Eine Vordergrund-Ebene ... die bei cam.zoom>1 leicht versetzt zur Route mitläuft, plus
    //     eine Vignette am Leinwandrand. Das ist das Parallax-Mittel, das die Draufsicht hergibt.").
    //     Reiner Bildschirmraum-Nachtrag NACH ctx.restore(), bevor das HUD zeichnet -- die
    //     Vordergrund-Formen stehen fest an den Ecken (kein Weltbezug, keine neue Kamera-Variable),
    //     nur ihre Groesse/Deckkraft waechst mit `cam.zoom`, was den Mitlauf-Eindruck simuliert.
    if(cam.zoom>1.05){ const p=Math.min(1,(cam.zoom-1)/2);
      ctx.save();
      const ecke=(x,y)=>{ ctx.globalAlpha=0.5*p; ctx.fillStyle="#132013";
        ctx.beginPath(); ctx.ellipse(x,y,70*(0.7+0.5*p),46*(0.7+0.5*p),0,0,6.283); ctx.fill(); };
      ecke(-10,-6); ecke(W+10,-6); ecke(-10,H+6); ecke(W+10,H+6);
      ctx.globalAlpha=1; ctx.restore();
      const vg=ctx.createRadialGradient(W/2,H/2,H*0.32,W/2,H/2,H*0.74);
      vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,"+(0.30*p)+")");
      ctx.fillStyle=vg; ctx.fillRect(0,0,W,H); }
    // 9. HUD im BILDSCHIRMRAUM: Burgpunkte, Kursname, Legende, Zoomstufe. Dieselben
    //    Groessen wie auf der alten Bahn, nur auf einem Band statt ueber der Zinnenmauer.
    // Das Band liegt UNTEN, nicht oben wie auf der geraden Bahn: die Burg steht auf der
    // Karte oben rechts, und ein Band ueber dem oberen Rand haette genau ihr Tor verdeckt.
    const bp=(seite)=>LAEUFER.filter(u=>u.seite===seite).reduce((a,u)=>a+burgwertung(u),0);
    // TK-2: "NOCH IM RENNEN"-ZAEHLER (Abschnitt 5.3, "die Kernzahl der Sendung, das Feld
    // schrumpft"). Eigenes Band ueber der Burgpunkte-Zeile, damit keins der beiden
    // ueberfuellt. Reine Anzeige -- liest nur u.raus/u.fertig/u.seite, die stepSpurt fuer
    // die Wertung (rennFertig/burgwertung) ohnehin fuehrt.
    // IM HUD-MODUS (30.11.) steht der Stand einmal im React-HUD (Burgpunkte nach Team, "noch N im Rennen"); das untere Band
    // wuerde dort eine zweite, anders geordnete Zeile zeigen. Ohne HUD bleibt es.
    const bandAus=hudErlebnisTraegtPod();
    if(!bandAus){
      const nochN=LAEUFER.filter(u=>u.fertig==null).length;
      ctx.fillStyle="rgba(8,10,14,.55)"; ctx.fillRect(W/2-230,H-92,460,34);
      setzeFont(ctx,"700 15px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      const nochTxt="noch "+nochN+" im Rennen";
      ctx.strokeText(nochTxt,W/2,H-78); ctx.fillStyle="#f2e9d8"; ctx.fillText(nochTxt,W/2,H-78);
      const piktoY=H-64;
      // WEISS = im Rennen, GOLD = im Ziel, GRAU DURCHGESTRICHEN = ausgeschieden (u.raus
      // ist exklusiv Takeshi's Castle, s. nervenKosten-Zweig in stepSpurt).
      // POD: Seite 0/2 links, 1/3 rechts (die zweite Seite je Haelfte nach innen versetzt).
      Array.from({length:bahnSeitenN()},(_,s)=>s).forEach(seite=>{
        const g=LAEUFER.filter(u=>u.seite===seite);
        const innen=seite>=2?(BA().jeSeite||6)*13+10:0;
        g.forEach((u,k)=>{
          const px=seite%2===0?(W/2-220+innen+k*13):(W/2+220-innen-k*13);
          const farbe=u.raus?"#5c6270":(u.fertig!=null?"#f2d75a":"#e8e8e8");
          ctx.beginPath(); ctx.arc(px,piktoY,4,0,6.283); ctx.fillStyle=farbe; ctx.fill();
          if(u.raus){ ctx.strokeStyle="#232733"; ctx.lineWidth=1.3;
            ctx.beginPath(); ctx.moveTo(px-4,piktoY-4); ctx.lineTo(px+4,piktoY+4); ctx.stroke(); }
        });
      });
      ctx.textBaseline="alphabetic";
    }
    // TK-1: FALLEN-LOWER-THIRD (Abschnitt 5.3). `bahnFalleAnzeige` wird ausschliesslich in
    // updateHudBahn() gesetzt/erkannt (s. dort); diese Zeichnung liest sie nur.
    if(bahnFalleAnzeige && rennT<bahnFalleAnzeige.bis){
      const fi=bahnFalleAnzeige.i, look=fallenLook(fi), typ=HUERDEN_TYP(fi);
      const name=((BA().fallenName||{})[look]||look).toUpperCase();
      const st=(BA().fallenStufe||{})[typ]||1;
      const txt="FALLE "+(fi+1)+"/"+(BA().hindernisse||[]).length+" · "+name+
        " · "+"★".repeat(st)+" · "+((BA().lang||{})[typ]||typ);
      setzeFont(ctx,"700 15px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
      const tw=ctx.measureText(txt).width;
      ctx.fillStyle="rgba(8,10,14,.72)"; ctx.fillRect(W/2-tw/2-18,H-134,tw+36,26);
      ctx.strokeStyle="rgba(242,215,90,.7)"; ctx.lineWidth=1; ctx.strokeRect(W/2-tw/2-17.5,H-133.5,tw+35,25);
      ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.strokeText(txt,W/2,H-116);
      ctx.fillStyle="#f2e9d8"; ctx.fillText(txt,W/2,H-116);
    }
    if(!bandAus){
    ctx.fillStyle="rgba(8,10,14,.62)"; ctx.fillRect(W/2-230,H-50,460,44);
    ctx.textAlign="center";ctx.textBaseline="middle";setzeFont(ctx,"700 20px 'RaniraSeason',Georgia,'Times New Roman',serif");
    ctx.lineWidth=4;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
    // POD (sichtbares Vier-Team-Rennen): alle N Teamsummen statt "Heim : Gast".
    const bpTxt=bahnPodAnzeigeAktiv()
      ?"Burgpunkte  "+Array.from({length:bahnSeitenN()},(_,s)=>bp(s).toFixed(1).replace(".",",")).join(" · ")
      :"Burgpunkte  "+bp(0).toFixed(1).replace(".",",")+" : "+bp(1).toFixed(1).replace(".",",");
    ctx.strokeText(bpTxt,W/2,H-35); ctx.fillStyle="#f2e9d8"; ctx.fillText(bpTxt,W/2,H-35);
    }
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=4; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
    setzeFont(ctx,"400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.lineWidth=3;
    const leg=(bahnKursName?"Kurs „"+bahnKursName+"“ · ":"")
      +"je Falle 1–3 Sterne nach Schwierigkeit, davon hält der passende Skill seinen Anteil · Sturz kostet die halbe Falle · Ziel bringt Bonus nach Platz";
    ctx.strokeText(leg,W/2,H-16); ctx.fillStyle="#dfe4ee"; ctx.fillText(leg,W/2,H-16);
    ctx.textBaseline="alphabetic";
    if(cam.zoom>1.08){ setzeFont(ctx,"400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
      // Sichtpruefung 06.12.: das Streckenband liegt oben bei y=13 (Takeshi-Band, 65-bahn-zeichnen); bei y=16 lief seine Linie durch den Text
      ctx.fillStyle="rgba(255,255,255,.55)"; ctx.fillText("Kamera "+cam.zoom.toFixed(1)+"×",10,34); }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen (Etiketten vorgemerkt), Aufruf an derselben Stelle als
  // `if(BA().takeshi&&u.fertig==null)takeshiBurgpunkteZeichnen(u,x,y,bahnLabelDy);`.
  function takeshiBurgpunkteZeichnen(u,x,y,bahnLabelDy){
    // BURGPUNKTE AM LAEUFER (Teil B.6 des Plans): laufend waehrend des Rennens neben
    // der Figur, im Ziel zusammen mit Platz und Zeit — dieselbe Zahl, die jetzt auch
    // MOTOREN["takeshis-castle"].wert() liest (s. dort).
    // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, Review-Nachtrag 30.09.):
    // dieselbe Luecke wie beim f1()-Formatierer in bahnTeamstand() -- `.replace(/\.0$/,"")`
    // kuerzt nur eine ueberfluessige ".0" bei Ganzzahlen, ersetzt den verbleibenden
    // Punkt bei jedem Nicht-Ganzzahlwert aber nicht. Das lief laufend neben jeder
    // Figur mit, war deshalb die am haeufigsten sichtbare der sechs Fundstellen.
    const bpz="★ "+burgpunkte(u).toFixed(1).replace(/\.0$/,"").replace(".",",");
    setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
    ctx.strokeText(bpz,x+16,y-19-bahnLabelDy); ctx.fillStyle="#f2d75a"; ctx.fillText(bpz,x+16,y-19-bahnLabelDy);
    ctx.textAlign="center"; setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
  }

  // ZIELBAND MIT ZEITEN (20.12., Vision-Sichtung Takeshi: "Zeiten nur im Verlauf und in der Tabelle, kein Zielband mit Zeiten im Bild"): sobald jemand ins Ziel kommt, steht
  // sechs Sendesekunden lang oben rechts ein Band mit den bisherigen Finishern in Zielreihenfolge (Platz, Name in Teamfarbe, Zielzeit, Abstand zum Ersten).
  // Ausgeschiedene stehen nicht darauf. Reine Anzeige: liest nur rennFertig/u.fertig, schreibt kein Laeuferfeld; Aufruf in zeichneSpurt() als
  // `if(BA().takeshi)takeshiZielbandZeichnen();` nach den Tafeln (Bildschirmkoordinaten).
  let tkZielbandAnzahl=0, tkZielbandSeit=-1e9;
  function takeshiZielbandZeichnen(){
    const fin=rennFertig.filter(o=>!o.raus&&o.fertig!=null&&o.fertig<90);
    if(fin.length<tkZielbandAnzahl)tkZielbandSeit=-1e9;   // neues Rennen: Zaehler zurueck
    if(fin.length>tkZielbandAnzahl)tkZielbandSeit=rennT;
    tkZielbandAnzahl=fin.length;
    if(!fin.length||done||(rennT-tkZielbandSeit)*zeitFaktor()>6)return;
    const zeilen=fin.slice(-5), erster=fin[0], h=15, w=300, x0=W-w-14, y0=46, kopf=18;
    ctx.save();
    ctx.globalAlpha=Math.min(1,Math.max(0,6-(rennT-tkZielbandSeit)*zeitFaktor()));
    ctx.fillStyle="rgba(8,10,14,.84)"; ctx.fillRect(x0,y0,w,kopf+zeilen.length*h+4);
    ctx.fillStyle="#f2d75a"; ctx.fillRect(x0,y0,3,kopf+zeilen.length*h+4);
    ctx.textBaseline="middle"; ctx.textAlign="left"; ctx.lineJoin="round";
    setzeFont(ctx,"700 11px 'RaniraSeason',Georgia,'Times New Roman',serif");
    ctx.fillStyle="#f2d75a"; ctx.fillText("ZIELBAND",x0+10,y0+kopf/2+1);
    setzeFont(ctx,"600 10px 'RaniraSeason',Georgia,'Times New Roman',serif");
    zeilen.forEach((o,i)=>{
      const y=y0+kopf+i*h+h/2, platz=fin.indexOf(o)+1;
      ctx.fillStyle="#dfe4ee"; ctx.textAlign="left"; ctx.fillText(platz+".",x0+10,y);
      ctx.fillStyle=bahnSeitenFarbe(o.seite); ctx.fillText(String(o.n).length>16?String(o.n).slice(0,15)+"…":o.n,x0+30,y);
      ctx.fillStyle="#fff"; ctx.textAlign="right"; ctx.fillText(fmtZielzeit(o.fertig),x0+w-(o===erster?10:74),y);
      if(o!==erster){ ctx.fillStyle="#9fb0c6"; ctx.fillText("+"+fmtDauer(o.fertig-erster.fertig),x0+w-10,y); }
    });
    ctx.restore();
  }

  // PHASE 2 SCHRITT 2 (06.12.): LESBARKEIT TAKESHI-POD, Marke in Teamfarbe bzw. Bodenring je Laeufer, aus der Laeuferschleife von
  // zeichneSpurt() gezogen, Aufruf an derselben Stelle als `if(podLesbar)takeshiPodMarkeZeichnen(u,x,y,bahnTextAus);`.
  function takeshiPodMarkeZeichnen(u,x,y,bahnTextAus){
    // Marke in Teamfarbe (alle ausser Hauptdarstellern) bzw. Bodenring (eigenes Team): lesbar auch ohne Namen.
    const farbe=bahnSeitenFarbe(u.seite);
    if(bahnTextAus||u.raus){
      ctx.save(); ctx.globalAlpha=u.raus?0.45:1; ctx.fillStyle=farbe; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=1.5; ctx.lineJoin="round";
      ctx.beginPath(); ctx.moveTo(x-4.5,y-27); ctx.lineTo(x+4.5,y-27); ctx.lineTo(x,y-20); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    }
    if(u.seite===bahnEigeneSeite()&&!u.raus&&u.fertig==null){
      ctx.save(); ctx.strokeStyle=farbe; ctx.globalAlpha=0.9; ctx.lineWidth=2;
      ctx.beginPath(); ctx.ellipse(x,y+17,12,4.2,0,0,6.283); ctx.stroke(); ctx.restore();
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus dem Puste-Block der Laeuferschleife von zeichneSpurt() gezogen, Aufruf an derselben Stelle als
  // `if(BA().nervenKosten && u.nervenMax)takeshiNervenLeisteZeichnen(u,x,y,bw);`. Reine Zeichnung.
  function takeshiNervenLeisteZeichnen(u,x,y,bw){
    // TK-3: NERVEN SICHTBAR (broadcast-optik-bahn-27-09.md Abschnitt 5.3, "heute kommt
    // 'ausgeschieden' ohne Vorwarnung"). Eine zweite, schmale Leiste in Lila unter der
    // Puste -- reiner Lesezugriff auf u.nerven/u.nervenMax, dieselben Felder, die
    // tempoVon() und das Ausscheiden in stepSpurt laengst nutzen ("if(BA().nervenKosten
    // && u.nerven<=0)"), hier nur gezeichnet. Pulsiert unter 25 %, damit ein
    // bevorstehendes Ausscheiden ANGEKUENDIGT wird, statt aus dem Nichts zu kommen.
    const nb=Math.max(0,u.nerven/u.nervenMax);
    const vorAlpha=ctx.globalAlpha;
    if(nb<0.25)ctx.globalAlpha=vorAlpha*(0.55+0.45*Math.sin(rennT*10));
    ctx.fillStyle="rgba(8,10,14,.55)"; ctx.fillRect(x-bw/2,y+26,bw,3);
    ctx.fillStyle="#9b6fd6"; ctx.fillRect(x-bw/2,y+26,bw*nb,3);
    ctx.globalAlpha=vorAlpha;
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen (innerhalb des save/scale-Blocks der Figur),
  // Aufruf dort als `if(parcTakeshi&&u.fertig==null)takeshiStartnummerZeichnen(u,x,y,parcSpriteArg,parcRicht);`.
  function takeshiStartnummerZeichnen(u,x,y,parcSpriteArg,parcRicht){
    // STARTNUMMERNBAND (DISZIPLIN_PROP.takeshi, PR 0.2-Format, A3 20→25/Assets 95→100 --
    // separater Bonus, s. PR-Beschreibung, nicht Teil der Movement-Rechnung oben). Nur
    // waehrend der Laeufer aktiv im Rennen ist (`u.fertig==null`) -- Ziel/Ausscheiden zeigen
    // ohnehin schon eine eigene Platz-/"ausgeschieden"-Zeile, s. weiter unten in dieser
    // Schleife, ein zusaetzliches Band dort waere nur Rauschen. Sitzt INNERHALB desselben
    // ctx.save/scale/restore-Blocks wie der Laeufer selbst, erbt also Position, Kamera-Zoom
    // und den Taumel-/Duck-Ausschlag der M4-Posen automatisch mit.
    //
    // ANKERFORMEL WIE HOCKEY/HEBEN (Review-Fund 12.09., zuvor bei :3011/:3026 kopiert,
    // s. Kommentar dort "eine Zellkoordinate (cx,cy) liegt auf dem Bildschirm bei
    // x-32*Z+cx*Z und y-46*Z+cy*Z"): Z ist derselbe Faktor, den zeichneSprite() intern fuer
    // parcSpriteArg berechnet (groesseFaktor*hoehenKorrektur*bauSkala) — hier repliziert,
    // weil der Aufruf ausserhalb von zeichneSprite liegt und dessen internes Z nicht
    // zurueckgibt. groesseFaktor(parcSpriteArg.groesse) ist fuer Bahn-Laeufer immer 1
    // (kein `.groesse`-Feld gesetzt), bleibt aber Teil der Formel fuer den Fall, dass sich
    // das aendert.
    const prop=DISZIPLIN_PROP.takeshi, hp=prop.hand[parcRicht]||prop.hand[2];
    const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
      *bauSkala(BAU[u.n]||BAU_STD);
    prop.zeichne(ctx,x-32*parcZ+hp.x*parcZ,y-46*parcZ+hp.y*parcZ,parcZ,
      parcRicht,u.vizZustand||"laufen",(u.id??0)+1);
  }

  // STARTFELD (23.12.): am Start stehen alle auf demselben Fleck, die Etiketten jedes Laeufers stapelten sich dort uebereinander
  // und verdeckten die Figuren. Wer noch am Start steht, traegt deshalb kein eigenes Etikett; das eigene Team steht gesammelt in
  // einer Tafel ueber dem Startplatz (Name, Plan, in Teamfarbe). Wer losgelaufen ist, bekommt sein Etikett wie gewohnt. Nur
  // Anzeige, kein rr(), nichts am Laeuferobjekt.
  const TAKESHI_START_ANTEIL=0.03;   // Anteil der Strecke, bis zu dem das Feld noch als Pulk am Start steht
  function takeshiAmStart(u){
    return !!BA().takeshi&&istRoute()&&u.fertig==null&&!u.raus&&u.pos<TAKESHI_START_ANTEIL;
  }
  function takeshiStartfeldZeichnen(amStart){
    const seite=bahnEigeneSeite();
    const eigene=amStart.filter(a=>a.u.seite===seite);
    if(!eigene.length)return;
    const titel="AM START · "+String((VEREIN[seite]&&VEREIN[seite].name)||"").toUpperCase(), titelFont="700 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.save();
    const namen="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif", plan="400 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const zeilen=eigene.map(a=>{
      const n=a.u.n.length>13?a.u.n.slice(0,12)+"…":a.u.n, p=((BA().plaene)[a.u.plan]||{}).label||"";
      setzeFont(ctx,namen); const wn=ctx.measureText(n).width;
      setzeFont(ctx,plan); return {n,p,wn,w:wn+5+ctx.measureText(p).width};
    });
    const spalten=zeilen.length>3?2:1, je=Math.ceil(zeilen.length/spalten);
    setzeFont(ctx,titelFont);
    const sb=Math.max(...zeilen.map(z=>z.w))+12, bw=Math.max(sb*spalten+4,ctx.measureText(titel).width+14), bh=13+je*12+3;
    let bx=Math.max(4,Math.min(...amStart.map(a=>a.x))-14), by=Math.min(...amStart.map(a=>a.y))-bh-44;
    // Reicht der Platz ueber dem Pulk nicht (Kamera nah dran, oben liegt das Fortschrittsband), rueckt die Tafel rechts daneben.
    const tr=ctx.getTransform(), oben=tr.d>0?(40-tr.f)/tr.d:4;
    if(by<oben){ by=oben; bx=Math.max(...amStart.map(a=>a.x))+28; }
    ctx.fillStyle="rgba(8,10,14,.78)"; ctx.fillRect(bx,by,bw,bh);
    ctx.fillStyle=bahnSeitenFarbe(seite); ctx.fillRect(bx,by,2,bh);
    ctx.textAlign="left"; ctx.textBaseline="middle";
    setzeFont(ctx,titelFont); ctx.fillStyle="#f2e9d8";
    ctx.fillText(titel,bx+7,by+8);
    zeilen.forEach((z,i)=>{
      const x=bx+7+Math.floor(i/je)*sb, y=by+19+(i%je)*12;
      setzeFont(ctx,namen); ctx.fillStyle=bahnSeitenFarbe(seite); ctx.fillText(z.n,x,y);
      setzeFont(ctx,plan); ctx.fillStyle="#8795A9"; ctx.fillText(z.p,x+z.wn+5,y);
    });
    ctx.restore();
  }

  // PHASE 2 SCHRITT 2 (06.12.): LESBARKEIT TAKESHI-POD (Welle 4, 22.11., s. zeichneSpurt()): der Fuehrende jedes Teams kommt in die Menge
  // der Hauptdarsteller. Aufruf in zeichneSpurt() als `if(podLesbar)takeshiHauptdarsteller(takeshiHaupt);`.
  function takeshiHauptdarsteller(takeshiHaupt){
    const besterJeSeite={};
    for(const o of LAEUFER){ if(o.fertig!=null||o.raus)continue; const b=besterJeSeite[o.seite]; if(!b||o.pos>b.pos)besterJeSeite[o.seite]=o; }
    for(const k in besterJeSeite)takeshiHaupt.add(besterJeSeite[k]);
  }

