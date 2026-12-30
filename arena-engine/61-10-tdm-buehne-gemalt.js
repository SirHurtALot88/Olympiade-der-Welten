  // ==================== TDM-BUEHNE (Benchmark-Schritt P4, 13.12.): DIE GEMALTE ARENA ====================
  // Konzept: docs/design/tdm-benchmark-bau-13-12.md (Abschnitt P4), Mockup tdm-benchmark-13-12 (Szene 1). Chris, 13.12.: Pixel-Look ja, aber "gemalt statt Kachelfugen":
  // kein Raster aus viereckigen Kaesten, erkennbare Dinge. NUR DARSTELLUNG, hinter dem Stempel `arenaKern` (arenaKernAktiv(), 82-02): unter "alt" zeichnet 61-00
  // weiter das alte Kachelbild. Kein rr(), kein Zufall (feste Hashes), kein Feld an Laeufer-/Spielerobjekten, nichts im Node-Motor (draw() laeuft dort nicht):
  // der Fingerabdruck der Wertung bewegt sich nicht.
  //
  // WAS ES GIBT
  //  1. EIN ATLAS der ganzen Welt (Tribuene ringsum, Mauer, Sandboden, Kreide, Spawnzonen), EINMAL gebacken (Kachelbreite TDM_AT = 48 Bildpunkte) und je Bild
  //     passend zur Kamera (kr.ex, kr.ey, kr.T) ausgeschnitten: gilt fuer jede Kamera (auch eine spaetere Regie, P5), ohne neu zu backen.
  //  2. SANDBODEN: kein Kachelraster. Jeder Bildpunkt des Bodens wird in Weltmetern zurueckgerechnet und aus den drei PixelLab-Sandbildern (ocker, hell verweht,
  //     dunkel zertreten) gelesen: je 7-Meter-Zelle eine feste Drehung/Spiegelung, die Uebergaenge sind Punktstreuung (kein Verlauf), dazu Trampelspur in der
  //     Mitte, aufgewehter Sand am Rand, Schatten an der hinteren Mauer, Kreide (Mittellinie, Anstosskreis), verblasste Spawnzonen in Teamfarbe, alter Blutfleck.
  //  3. TRIBUENE: Ring aus fuenf Stufen mit Publikum (PixelLab-Gruppen); hinten steigt sie an (Mauer, dann Stufen mit Bogenoeffnungen), vorn faellt sie ab
  //     (Zuschauer von hinten, abgedunkelt). Steinflaechen aus den PixelLab-Bildern Mauer und Stein, Perspektive ueber eine Matrix je Flaeche.
  //  4. REQUISITEN (tiefensortiert mit den Figuren, wie die alten Eck-Saeulen): zwei Saeulen heil, zwei zerbrochen, vier Barrikaden (je zwei Varianten, gespiegelt),
  //     vier Feuerkessel, Knochenhaufen. Deckungsobjekte sind ZUNAECHST NUR BILD: die Simulation kennt sie nicht, Figuren laufen hindurch (Wertung unberuehrt).
  //  5. TORE: Heim = Bogen mit Gitter in der linken hinteren Mauer, Gast = zwei Fahnenpfosten am rechten Rand; offen oder zu (QA-Hebel; "zu" braucht P7 fuer die
  //     letzten 30 Sekunden). Dazu Kabine der Kommentatoren hinter der Tribuene, Wandfackeln (vorhandene Fackel-Bilder) und Lichtschein.
  //  6. EFFEKTE (PixelLab-VFX-Blaetter, 8 Stueck): Zauberkreis, Heilstrahl, Heilpuls, Schutzbogen, Respawn-Licht, Pfeil, Lavakugel, Zauberkugel. Das Respawn-Licht
  //     steht schon am offenen Tor; die anderen sind fuer P8/P9 bereit und ueber tdmBuehne({effekte:true}) im Bild zu pruefen.
  //
  // STEMPEL: tdmBGemaltAktiv(kr) = Kamera ist TDM und arenaKernAktiv(). Alles Alte (kernBodenMalen, kernSaeuleZeichnen) bleibt unveraendert darunter.
  const TDM_B_ORDNER="../sprites/arena/tdm/";
  const TDM_B_DATEIEN=Object.freeze({
    boden_a:"boden_sand_ocker.png", boden_b:"boden_sand_verweht.png", boden_c:"boden_dreck_dunkel.png",
    mauer:"mauer_front.png", stein:"stein_oben.png",
    saeule_h0:"saeule_heil_a.png", saeule_h1:"saeule_heil_b.png", saeule_b0:"saeule_bruch_a.png", saeule_b1:"saeule_bruch_b.png",
    barri0:"barrikade_a.png", barri1:"barrikade_b.png", kabine:"kabine.png",
    tor_heim_zu:"tor_heim_zu.png", tor_heim_offen:"tor_heim_offen.png", tor_gast_zu:"tor_gast_zu.png", tor_gast_offen:"tor_gast_offen.png",
    pub_j0:"../publikum/moor/bank_jubel.png", pub_j1:"../publikum/moor/bank_jubel.png", pub_s0:"../publikum/moor/bank_sitz.png", pub_s1:"../publikum/moor/bank_sitz.png",
    fx_zauberkreis:"fx_zauberkreis.png", fx_heilstrahl:"fx_heilstrahl.png", fx_heilpuls:"fx_heilpuls.png", fx_schutzbogen:"fx_schutzbogen.png",
    fx_respawn_licht:"fx_respawn_licht.png", fx_pfeil:"fx_pfeil.png", fx_lavakugel:"fx_lavakugel.png", fx_zauberkugel:"fx_zauberkugel.png",
    // Thema frost (15.12.): nur Boden und Props sind neu (PixelLab, Unterordner eis/); Mauer, Tore, Kabine, Publikum, Effekte sind die der Sand-Arena
    eis_boden_a:"eis/boden_eis_a.png", eis_boden_b:"eis/boden_schnee_b.png", eis_boden_c:"eis/boden_matsch_c.png",
    eis_saeule:"eis/eis_saeule.png", eis_barri:"eis/eis_barrikade.png"});
  // Schon vorhandene Bilder (Hoellen-Welt, Fackel): nichts neu bestellt.
  const TDM_B_VORHANDEN=Object.freeze({fackel:"../sprites/arena/fackel.png", kessel:"../sprites/welten/hoelle/feuerkessel.png", knochen:"../sprites/welten/hoelle/knochenhaufen.png",
    zus_a:"../sprites/welten/hoelle/zuschauer_a.png", zus_b:"../sprites/welten/hoelle/zuschauer_b.png"});
  // info.json (geschrieben von scripts/tdm-buehne-assets-bauen.py): Fusspunkt je Prop und Rahmentabelle je Effekt-Blatt (Breite, Hoehe, Anzahl, Spalten, Bildrate,
  // Ankerpunkt im Rahmen laut PixelLab-Antwort). Gelesen beim ersten Zeichnen; bis dahin gilt der Rueckfall (Mitte unten).
  let TDM_B_FX={}, TDM_B_FUSS={};
  const tdmBSt={map:Object.create(null),dunkel:Object.create(null),tint:Object.create(null),gesamt:0,fertig:0,gestartet:false,atlas:null,atlasSchluessel:null,atlasFehler:null,plant:false,
    tore:null,effekte:false,atl:Object.create(null),atlFehler:Object.create(null)};
  // ---- THEMEN der Arena (15.12., Chris 14.12.: "ein paar verschiedene Arenen, nicht so krass unterschiedlich wie beim Zeitfahren") --------------------------------------
  // Ein Thema bestimmt NUR das Bild: die drei Bodenbilder (Haupt, Rand, Mitte), die Farbrampe, die Einfaerbung der gemeinsamen Bilder (Mauer, Stein, Tore, Kabine ...), die Requisiten.
  // Gewaehlt wird wie die Kulisse (Hash aus Saat, Teams, Spieltag, oder die gebuchte Kulisse): Kulisse "frost" = Thema frost, alles andere = sand. Rechnung und Wertung kennen kein Thema.
  const TDM_B_THEMEN=Object.freeze({
    sand:Object.freeze({id:"sand", boden:["boden_a","boden_b","boden_c"], rampe:[[58,43,28],[102,78,50],[148,116,72],[188,154,100],[218,188,134]], t:[[0.22,0.66],[0.42,0.58],[0.10,0.52]], tint:{},
      saeulen:[[10.5,4.6,"saeule_h0",false],[17.5,13.4,"saeule_h1",false],[17.5,4.6,"saeule_b0",false],[10.5,13.4,"saeule_b1",false]],
      barrikaden:[[8.4,6.6,"barri0",false],[19.6,11.4,"barri0",true],[8.4,12.2,"barri1",false],[19.6,5.8,"barri1",true]], knochen:true}),
    frost:Object.freeze({id:"frost", boden:["eis_boden_a","eis_boden_b","eis_boden_c"], rampe:[[22,34,52],[52,80,112],[100,138,174],[164,200,226],[226,240,250]], t:[[0.20,0.62],[0.40,0.60],[0.08,0.50]],
      // kalte Einfaerbung der gemeinsamen Sandstein-Bilder: [r,g,b,Deckkraft]
      tint:{mauer:[74,112,166,0.52],stein:[86,124,176,0.50],tor_heim_zu:[80,118,170,0.42],tor_heim_offen:[80,118,170,0.42],tor_gast_zu:[80,118,170,0.30],tor_gast_offen:[80,118,170,0.30],
        kabine:[80,118,170,0.40],saeule_b0:[96,134,186,0.50],saeule_b1:[96,134,186,0.50],knochen:[120,160,205,0.40]},
      saeulen:[[10.5,4.6,"eis_saeule",false],[17.5,13.4,"eis_saeule",true],[17.5,4.6,"saeule_b0",false],[10.5,13.4,"saeule_b1",false]],
      barrikaden:[[8.4,6.6,"eis_barri",false],[19.6,11.4,"eis_barri",true],[8.4,12.2,"eis_barri",true],[19.6,5.8,"eis_barri",false]], knochen:true})});
  function tdmBThemaId(){ return (kulisseAktiv&&kulisseAktiv.disc==="tdm"&&kulisseAktiv.id==="frost")?"frost":"sand"; }
  const tdmBThema=()=>TDM_B_THEMEN[tdmBThemaId()];
  const TDM_AT=48;                 // Bildpunkte je Meter-Kachelbreite im Atlas (eine Kachel = ein Meter am Boden)
  const TDM_AZ=24;                 // Bildpunkte je Meter Hoehe (0,5 Kachelbreiten)
  const TDM_B_PUBLIKUM_ABSTAND=2.3, TDM_B_PUBLIKUM_MASS=0.75;   // Meter zwischen Zuschauergruppen, Verkleinerung der Gruppenbilder (ein Zuschauer etwa 0,35 Kacheln hoch)
  const TDM_AR=2.8;                // Eckenradius der Arena (Figuren laufen bis dicht an die Ecken, deshalb kein grosser Radius)
  const TDM_KR=5, TDM_DT=1.15;     // fuenf Tribuenenstufen zu je 1,15 Metern Tiefe
  const TDM_SEITE={x:28,y:18};
  const tdmBK=(v,a,b)=>v<a?a:v>b?b:v;
  const tdmBL=(a,b,t)=>a+(b-a)*t;
  const tdmBSt3=(a,b,x)=>{ const t=tdmBK((x-a)/(b-a),0,1); return t*t*(3-2*t); };
  function tdmBHash(x,y,s){ return kernHash(x|0,y|0,s|0); }
  function tdmBRausch(x,y,s){
    const ix=Math.floor(x), iy=Math.floor(y), fx=x-ix, fy=y-iy, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy);
    const a=tdmBHash(ix,iy,s), b=tdmBHash(ix+1,iy,s), c=tdmBHash(ix,iy+1,s), d=tdmBHash(ix+1,iy+1,s);
    return tdmBL(tdmBL(a,b,u),tdmBL(c,d,u),v);
  }
  const tdmBFbm=(x,y,s)=>tdmBRausch(x,y,s)*0.5+tdmBRausch(x*2.1,y*2.1,s+7)*0.3+tdmBRausch(x*4.3,y*4.3,s+13)*0.2;

  function tdmBGemaltAktiv(kr){
    if(!kr||kr.disc!=="tdm")return false;
    if(typeof arenaKernAktiv!=="function")return false;
    return arenaKernAktiv();
  }

  // ---- Bilder -------------------------------------------------------------------------------------------------------------------------
  function tdmBBilderStart(){
    if(tdmBSt.gestartet)return; tdmBSt.gestartet=true;
    const alle=[];
    for(const n of Object.keys(TDM_B_DATEIEN))alle.push([n,TDM_B_ORDNER+TDM_B_DATEIEN[n]]);
    for(const n of Object.keys(TDM_B_VORHANDEN))alle.push([n,TDM_B_VORHANDEN[n]]);
    for(const [n,pfad] of alle){
      const im=engineBild(pfad); tdmBSt.map[n]=im; tdmBSt.gesamt++;
      const fertig=()=>{ tdmBSt.fertig++; tdmBBackenPlanen(); };
      im.addEventListener("load",fertig); im.addEventListener("error",fertig);
    }
    // Effekt-Tabelle (Rahmenmasse je Blatt), kleine JSON-Datei neben den Bildern
    try{
      const r=new XMLHttpRequest(); r.open("GET",ENGINE_BILD_BASIS+TDM_B_ORDNER+"info.json",true);
      r.onload=()=>{ try{ if(r.status===200){ const j=JSON.parse(r.responseText)||{}; TDM_B_FX=j.fx||{}; TDM_B_FUSS=j.fuss||{}; } }catch(e){} };
      r.send();
    }catch(e){}
    try{ // Fusspunkte der Eis-Props (Unterordner eis/)
      const r2=new XMLHttpRequest(); r2.open("GET",ENGINE_BILD_BASIS+TDM_B_ORDNER+"eis/info.json",true);
      r2.onload=()=>{ try{ if(r2.status===200){ const j=JSON.parse(r2.responseText)||{}; TDM_B_FUSS=Object.assign({},TDM_B_FUSS,j.fuss||{}); } }catch(e){} };
      r2.send();
    }catch(e){}
  }
  // LADER (18.12., TDM Runde 2): "bereit" fuer den Anpfiff (spielLaeuft, 80-02): alle Buehnenbilder und Hindernisse da und der Boden-Atlas gebacken.
  // null, wo nichts zu warten ist (andere Disziplin, Buehne nicht gemalt); sonst {bereit, gesamt, fertig}. Reine Anzeige und Wanduhr.
  function tdmLadeStand(){
    try{
      if(disc!=="tdm"||!PIXEL_FIGUR_AKTIV||engineBildProbe!==2||!tdmBGemaltAktiv({disc:"tdm"}))return null;   // nur im Browser mit ladbaren Bildern (Node-Motor und Datei-Protokoll: nie warten)
      tdmBBilderStart(); tdmHBilderStart();
      const hn=Object.keys(tdmHSt.map), hf=hn.filter(n=>{ const im=tdmHSt.map[n]; return im&&im.complete; }).length;
      const bildFertig=tdmBSt.fertig>=tdmBSt.gesamt;
      const atlas=bildFertig?(tdmBAtlas()||tdmBSt.atlFehler[tdmBThemaId()]):null;
      const gesamt=tdmBSt.gesamt+hn.length+1, fertig=Math.min(tdmBSt.fertig,tdmBSt.gesamt)+hf+(atlas?1:0);
      return {bereit:bildFertig&&hf>=hn.length&&!!atlas, gesamt, fertig};
    }catch(e){ return null; }
  }
  const tdmBBild=(n)=>{
    const im=tdmBSt.map[n]; if(!(im&&im.complete&&im.naturalWidth>0))return null;
    const tn=tdmBThema().tint[n]; if(!tn)return im;
    const k=n+"|"+tdmBThemaId(); if(tdmBSt.tint[k])return tdmBSt.tint[k];
    // kalte Einfaerbung: nur auf die gezeichneten Pixel (source-atop), Zeichnung und Umriss bleiben; ein Bild mit den Eigenschaften eines geladenen Bildes
    const c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
    const g=c.getContext("2d"); g.drawImage(im,0,0); g.globalCompositeOperation="source-atop";
    g.fillStyle="rgba("+tn[0]+","+tn[1]+","+tn[2]+","+tn[3]+")"; g.fillRect(0,0,c.width,c.height);
    g.fillStyle="rgba(235,244,255,0.10)"; g.fillRect(0,0,c.width,c.height);
    c.naturalWidth=c.width; c.naturalHeight=c.height; c.complete=true;
    return (tdmBSt.tint[k]=c);
  };
  function tdmBBackenPlanen(){
    if(tdmBSt.plant||tdmBSt.fertig<tdmBSt.gesamt)return; tdmBSt.plant=true;
    setTimeout(()=>{ tdmBSt.plant=false; try{ tdmBAtlas(); if(!running)draw(); }catch(e){} },0);
  }
  // Abgedunkelte Kopie eines Bildes (Zuschauer von hinten auf den vorderen, abfallenden Raengen)
  function tdmBDunkel(n,f){
    const k=n+"|"+f; if(tdmBSt.dunkel[k])return tdmBSt.dunkel[k];
    const im=tdmBBild(n); if(!im)return null;
    const c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
    const g=c.getContext("2d"); g.drawImage(im,0,0); g.globalCompositeOperation="source-atop"; g.fillStyle="rgba(6,5,10,"+f+")"; g.fillRect(0,0,c.width,c.height);
    return (tdmBSt.dunkel[k]=c);
  }

  // ---- Geometrie des Rings (eine Liste von Stuetzpunkten, fuer jeden Abstand zur Arena gleich) --------------------------------------------
  let tdmBRing=null;
  function tdmBRingBauen(){
    if(tdmBRing)return tdmBRing;
    const AR=TDM_AR, cx=14-AR, cy=9-AR, L=[];
    const E=(x0,y0,x1,y1,nx,ny,n)=>{ for(let i=0;i<n;i++){ const t=i/n; L.push({bx:tdmBL(x0,x1,t),by:tdmBL(y0,y1,t),nx,ny}); } };
    const C=(mx,my,a0,n)=>{ for(let i=0;i<n;i++){ const a=a0+i/n*Math.PI/2; L.push({bx:mx,by:my,nx:Math.cos(a),ny:Math.sin(a)}); } };
    const NX=26, NY=14, NC=8;
    E(14-cx,9-cy,14+cx,9-cy,0,-1,NX); C(14+cx,9-cy,-Math.PI/2,NC); E(14+cx,9-cy,14+cx,9+cy,1,0,NY); C(14+cx,9+cy,0,NC);
    E(14+cx,9+cy,14-cx,9+cy,0,1,NX); C(14-cx,9+cy,Math.PI/2,NC); E(14-cx,9+cy,14-cx,9-cy,-1,0,NY); C(14-cx,9-cy,Math.PI,NC);
    // hinten (Normale zeigt nach links/oben) = 1: die Tribuene steigt an; vorn = 0: sie faellt ab
    for(const p of L)p.fern=tdmBSt3(-0.25,0.25,-(p.nx+p.ny)/1.4142);
    tdmBRing=L; return L;
  }
  const tdmBRP=(L,i,d)=>{ const p=L[((i%L.length)+L.length)%L.length]; return [p.bx+p.nx*(TDM_AR+d),p.by+p.ny*(TDM_AR+d)]; };
  const tdmBTH=(L,i,k)=>{ const f=L[((i%L.length)+L.length)%L.length].fern; return k<0?0:tdmBL(0.45-0.5*k,1.5+0.8*k,f); };

  // Abstand zum Rand der Arena (negativ = drinnen): abgerundetes Rechteck 28 x 18, Radius TDM_AR
  function tdmBAbstand(gx,gy){
    const qx=Math.abs(gx-14)-(14-TDM_AR), qy=Math.abs(gy-9)-(9-TDM_AR), ax=Math.max(qx,0), ay=Math.max(qy,0);
    return Math.hypot(ax,ay)+Math.min(Math.max(qx,qy),0)-TDM_AR;
  }

  // ---- Atlas: Umrechnung Welt -> Atlasbild ----------------------------------------------------------------------------------------------
  function tdmBAtlasMasse(){
    const R=TDM_KR*TDM_DT+TDM_AR+1, xs=[], ys=[];
    for(const [gx,gy,gz] of [[-R,-R,7],[TDM_SEITE.x+R,-R,7],[-R,TDM_SEITE.y+R,0],[TDM_SEITE.x+R,TDM_SEITE.y+R,0],[-R,-R,0],[TDM_SEITE.x+R,TDM_SEITE.y+R,-3]]){
      xs.push(TDM_AT*(0.5*gx-0.5*gy)); ys.push(TDM_AT*0.25*(gx+gy)-gz*TDM_AZ);
    }
    const x0=Math.floor(Math.min(...xs))-8, x1=Math.ceil(Math.max(...xs))+8, y0=Math.floor(Math.min(...ys))-8, y1=Math.ceil(Math.max(...ys))+8;
    return {OX:-x0,OY:-y0,B:x1-x0,H:y1-y0};
  }

  // Verkleinerte, in eine Leinwand gemalte Flaeche mit Bild als Muster: poly in Atlas-Bildpunkten, Matrix [a,b,c,d,e,f] bildet Bildpunkte des Musters auf Atlaspunkte ab.
  function tdmBMuster(oc,poly,bild,m,dunkel){
    if(!bild){ oc.beginPath(); poly.forEach((p,i)=>i?oc.lineTo(p[0],p[1]):oc.moveTo(p[0],p[1])); oc.closePath(); oc.fillStyle="#2a2630"; oc.fill(); return; }
    oc.save();
    oc.beginPath(); poly.forEach((p,i)=>i?oc.lineTo(p[0],p[1]):oc.moveTo(p[0],p[1])); oc.closePath(); oc.clip();
    oc.setTransform(m[0],m[1],m[2],m[3],m[4],m[5]);
    const det=m[0]*m[3]-m[1]*m[2];
    let xa=1e9,xb=-1e9,ya=1e9,yb=-1e9;
    for(const p of poly){ const dx=p[0]-m[4], dy=p[1]-m[5]; const u=(m[3]*dx-m[2]*dy)/det, v=(-m[1]*dx+m[0]*dy)/det; xa=Math.min(xa,u); xb=Math.max(xb,u); ya=Math.min(ya,v); yb=Math.max(yb,v); }
    oc.fillStyle=oc.createPattern(bild,"repeat"); oc.fillRect(xa-2,ya-2,xb-xa+4,yb-ya+4);
    oc.restore();
    if(dunkel>0){ oc.beginPath(); poly.forEach((p,i)=>i?oc.lineTo(p[0],p[1]):oc.moveTo(p[0],p[1])); oc.closePath(); oc.fillStyle="rgba(8,6,12,"+dunkel+")"; oc.fill(); }
  }

  function tdmBAtlas(){
    const id=tdmBThemaId();
    if(tdmBSt.atl[id])return tdmBSt.atl[id];
    if(tdmBSt.atlFehler[id])return null;
    tdmBBilderStart(); if(tdmBSt.fertig<tdmBSt.gesamt)return null;
    try{ tdmBSt.atl[id]=tdmBSt.atlas=tdmBAtlasBauen(); }catch(e){ tdmBSt.atlFehler[id]=tdmBSt.atlasFehler=String(e&&e.message||e); try{ console.warn("TDM-Buehne: Atlas nicht gebacken: "+tdmBSt.atlasFehler); }catch(x){} }
    return tdmBSt.atl[id]||null;
  }

  function tdmBAtlasBauen(){
    const ms=tdmBAtlasMasse(), OX=ms.OX, OY=ms.OY;
    const cv=document.createElement("canvas"); cv.width=ms.B; cv.height=ms.H;
    const oc=cv.getContext("2d",{willReadFrequently:true});
    oc.imageSmoothingEnabled=false;
    const P=(gx,gy,gz)=>[OX+TDM_AT*(0.5*gx-0.5*gy), OY+TDM_AT*0.25*(gx+gy)-(gz||0)*TDM_AZ];
    oc.fillStyle="#06080c"; oc.fillRect(0,0,ms.B,ms.H);
    const L=tdmBRingBauen(), NP=L.length;
    const R=(i,d)=>tdmBRP(L,i,d), Th=(i,k)=>tdmBTH(L,i,k);
    const seg=(i,fern)=>((L[i%NP].fern+L[(i+1)%NP].fern)/2>=0.5)===fern;
    const poly=(pts)=>pts.map(p=>P(p[0],p[1],p[2]));
    const mauerB=tdmBBild("mauer"), steinB=tdmBBild("stein");
    // Matrix eines Musters, das auf einer waagerechten Flaeche in der Hoehe h liegt (Pixel je Meter ppm)
    const mOben=(h,ppm)=>{ const s=TDM_AT/ppm; return [0.5*s,0.25*s,-0.5*s,0.25*s,OX,OY-h*TDM_AZ]; };
    // Matrix einer senkrechten Flaeche entlang a->b (Weltpunkte, gleiche Grundhoehe hg); Muster waechst nach oben, Unterkante des Musters sitzt auf hg
    const mSenkrecht=(a,b,hg,ppmU,ppmV,hoeheBild)=>{
      const A=P(a[0],a[1],hg), B=P(b[0],b[1],hg), len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
      const ux=(B[0]-A[0])/len/ppmU, uy=(B[1]-A[1])/len/ppmU;
      return [ux,uy,0,TDM_AZ/ppmV,A[0],A[1]-hoeheBild*TDM_AZ/ppmV];
    };
    // Zuschauer-Gruppen: hinten (fern) normal, vorn (nah) von hinten, abgedunkelt
    const pubName=["pub_j0","pub_j1","pub_s0","pub_s1"];
    const zusatz=["zus_a","zus_b"];
    const setzeZuschauer=(i,k,fern)=>{
      const j=i+1, d=k*TDM_DT+TDM_DT*0.62, a=R(i,d), b=R(j,d), len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const n=Math.max(1,Math.round(len/TDM_B_PUBLIKUM_ABSTAND));
      for(let q=0;q<n;q++){
        const u=(q+0.5)/n, gx=tdmBL(a[0],b[0],u), gy=tdmBL(a[1],b[1],u), h=tdmBL(Th(i,k),Th(j,k),u);
        const z=tdmBHash(i*31+q,k,71);
        if(z>0.74-0.07*k)continue;                                  // Luecken, nach hinten mehr (nicht jeder Platz ist besetzt)
        const sel=z<0.20?0:z<0.34?1:z<0.55?2:3, name=pubName[sel];
        const dunkel=fern?Math.min(0.62,0.10+0.11*k):Math.min(0.80,0.50+0.07*k);   // hinten und aussen dunkler (Tiefe), vorn Rueckenansicht
        const base=publikumBank(tdmBDunkel(name,dunkel),q*3+k*5+i*7);
        if(!base)continue;
        const sp=P(gx,gy,h), w=base.width, hh=base.height;
        const spiegel=tdmBHash(i,q,k+5)<0.5, sk=TDM_B_PUBLIKUM_MASS;
        oc.save(); oc.translate(Math.round(sp[0]),Math.round(sp[1])+2);
        if(spiegel)oc.scale(-1,1);
        oc.drawImage(base,-Math.round(w*sk/2),-Math.round(hh*sk)+3,Math.round(w*sk),Math.round(hh*sk));
        oc.restore();
      }
    };

    // ---- 1. hintere Raenge und Aussenmauer, von aussen nach innen ----------------------------------------------------------------------
    // Aussenmauer (ganz hinten, senkrecht, mit Bogenoeffnungen)
    for(let i=0;i<NP;i++){
      if(!seg(i,true))continue;
      const a=R(i,TDM_KR*TDM_DT), b=R(i+1,TDM_KR*TDM_DT), h0=Th(i,TDM_KR-1), h1=Th(i+1,TDM_KR-1), hh=3.4;
      const q=[[a[0],a[1],h0],[b[0],b[1],h1],[b[0],b[1],h1+hh],[a[0],a[1],h0+hh]];
      tdmBMuster(oc,poly(q),mauerB,mSenkrecht(a,b,(h0+h1)/2,44,44,2.9),[1,.9,.8].length*0+0.18+0.12*tdmBHash(i,1,3));
      if(i%3===1){
        const m=[(a[0]+b[0])/2,(a[1]+b[1])/2], hm=(h0+h1)/2, C0=P(m[0],m[1],hm+1.5);
        oc.fillStyle="#0c0807"; oc.beginPath(); oc.ellipse(C0[0],C0[1],7,15,0,0,6.3); oc.fill();
        const g=oc.createRadialGradient(C0[0],C0[1]+8,1,C0[0],C0[1]+8,14); g.addColorStop(0,"rgba(255,150,60,.35)"); g.addColorStop(1,"rgba(255,150,60,0)");
        oc.fillStyle=g; oc.fillRect(C0[0]-16,C0[1]-12,32,36);
      }
    }
    for(let k=TDM_KR-1;k>=0;k--){
      const d0=k*TDM_DT, d1=(k+1)*TDM_DT;
      for(let i=0;i<NP;i++){
        if(!seg(i,true))continue;
        const j=i+1, ha=Th(i,k), hb=Th(j,k), la=Th(i,k-1), lb=Th(j,k-1);
        const a=R(i,d0), b=R(j,d0), c=R(j,d1), e=R(i,d1), t=0.08+0.1*tdmBHash(i,k,9);
        // Stirnflaeche der Stufe (senkrecht, zur Arena hin): Mauerbild
        tdmBMuster(oc,poly([[a[0],a[1],la],[b[0],b[1],lb],[b[0],b[1],hb],[a[0],a[1],ha]]),mauerB,mSenkrecht(a,b,(la+lb)/2,44,44,(ha+hb)/2-(la+lb)/2+0.01),k?0.3+t:t*0.5);
        // Oberflaeche der Stufe: Steinplatten, nach hinten dunkler
        tdmBMuster(oc,poly([[a[0],a[1],ha],[b[0],b[1],hb],[c[0],c[1],hb],[e[0],e[1],ha]]),steinB,mOben((ha+hb)/2,34),0.34+0.07*k+t);
        if(k===0){ // Mauerkrone und Sockelschatten
          const A=P(a[0],a[1],ha), B=P(b[0],b[1],hb);
          oc.strokeStyle="rgba(222,190,140,.7)"; oc.lineWidth=1.5; oc.beginPath(); oc.moveTo(A[0],A[1]+0.5); oc.lineTo(B[0],B[1]+0.5); oc.stroke();
        }
      }
      for(let i=0;i<NP;i++) if(seg(i,true))setzeZuschauer(i,k,true);
    }

    // ---- 2. Sandboden ------------------------------------------------------------------------------------------------------------------
    tdmBBodenMalen(oc,ms);

    // ---- 3. vordere (abfallende) Raenge: nur Oberflaechen, Zuschauer von hinten ------------------------------------------------------------
    for(let k=0;k<TDM_KR;k++){
      const d0=k*TDM_DT, d1=(k+1)*TDM_DT;
      for(let i=0;i<NP;i++){
        if(!seg(i,false))continue;
        const j=i+1, ha=Th(i,k), hb=Th(j,k), la=Th(i,k-1), lb=Th(j,k-1);
        const a=R(i,d0), b=R(j,d0), c=R(j,d1), e=R(i,d1), t=0.08+0.1*tdmBHash(i,k,19);
        // Die Stirnflaeche (Stufenkante) schaut vom Betrachter weg und ist nur als dunkler Rand sichtbar
        tdmBMuster(oc,poly([[a[0],a[1],la],[b[0],b[1],lb],[b[0],b[1],hb],[a[0],a[1],ha]]),null,[1,0,0,1,0,0],0);
        oc.fillStyle="#1a1613"; oc.beginPath(); poly([[a[0],a[1],la],[b[0],b[1],lb],[b[0],b[1],hb],[a[0],a[1],ha]]).forEach((p,q)=>q?oc.lineTo(p[0],p[1]):oc.moveTo(p[0],p[1])); oc.closePath(); oc.fill();
        tdmBMuster(oc,poly([[a[0],a[1],ha],[b[0],b[1],hb],[c[0],c[1],hb],[e[0],e[1],ha]]),steinB,mOben((ha+hb)/2,34),(k?0.40:0.22)+t+0.05*k);
      }
      for(let i=0;i<NP;i++) if(seg(i,false))setzeZuschauer(i,k,false);
    }
    return {cv,OX,OY,B:ms.B,H:ms.H};
  }

  // ---- Sandboden, Punkt fuer Punkt aus den PixelLab-Bildern gelesen -----------------------------------------------------------------------
  function tdmBBodenMalen(oc,ms){
    const OX=ms.OX, OY=ms.OY;
    const TH=tdmBThema(), SAND=TH.rampe, TX=[tdmBBild(TH.boden[0]),tdmBBild(TH.boden[1]),tdmBBild(TH.boden[2])], DATA=[];
    for(const im of TX){
      if(!im){ DATA.push(null); continue; }
      const c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
      const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0);
      const d=g.getImageData(0,0,c.width,c.height).data, hist=new Uint32Array(256);
      for(let i=0;i<d.length;i+=4)hist[Math.round(d[i]*0.30+d[i+1]*0.59+d[i+2]*0.11)]++;
      const n=d.length/4; let acc=0, lo=0, hi=255;
      for(let v=0;v<256;v++){ acc+=hist[v]; if(acc>=n*0.04){ lo=v; break; } }
      acc=0; for(let v=255;v>=0;v--){ acc+=hist[v]; if(acc>=n*0.04){ hi=v; break; } }
      DATA.push({w:c.width,h:c.height,d,lo,hi:Math.max(hi,lo+8)});
    }
    const bx0=Math.floor(OX-TDM_AT*0.5*TDM_SEITE.y)-2, bx1=Math.ceil(OX+TDM_AT*0.5*TDM_SEITE.x)+2, by0=Math.floor(OY)-2, by1=Math.ceil(OY+TDM_AT*0.25*(TDM_SEITE.x+TDM_SEITE.y))+2;
    const bw=bx1-bx0, bh=by1-by0;
    const img=oc.getImageData(bx0,by0,bw,bh), D=img.data;
    const PPM=36;                    // Texturpunkte je Meter: eine Stiefelspur ist rund 0,6 Meter lang
    const ZELLE=7.1;                 // Kantenlaenge einer Zelle in Metern (256 / 36)
    const ALTBLUT=[[11.5,8.2,1.0],[15.8,10.4,1.2],[13.2,12.6,0.9],[18.5,6.6,0.8],[8.2,11.4,0.7],[20.6,10.2,0.9],[6.4,7.6,0.6],[14.2,5.6,0.7],[16.9,13.2,0.6],[22.8,8.2,0.5],[4.6,10.2,0.5]];
    const SPAWN=[[1.4,9,[242,160,61]],[26.6,9,[69,176,201]]];
    for(let py=0;py<bh;py++){
      const v=(by0+py+0.5-OY)/TDM_AT;
      for(let px=0;px<bw;px++){
        const u=(bx0+px+0.5-OX)/TDM_AT, gx=u+2*v, gy=2*v-u;
        if(gx<-0.3||gx>TDM_SEITE.x+0.3||gy<-0.3||gy>TDM_SEITE.y+0.3)continue;
        const d=tdmBAbstand(gx,gy); if(d>0.02)continue;
        // Mischung der drei Sandbilder: hell verweht am Rand, dunkel zertreten in der Mitte und auf den Spawnzonen, sonst ocker
        const mitte=Math.exp(-Math.pow((gy-9)/3.6,2))*tdmBSt3(3,8,gx)*tdmBSt3(25,20,gx)*(0.5+tdmBRausch(gx*0.5,gy*0.5,31));
        const rand=tdmBSt3(-2.2,-0.2,d);
        const n1=tdmBFbm(gx*0.22,gy*0.22,5);
        let wC=tdmBK(mitte*1.1+(n1-0.5)*0.5,0,1), wB=tdmBK(rand*0.9+(tdmBFbm(gx*0.3,gy*0.3,8)-0.62)*0.8,0,1);
        const z=tdmBHash(px*3+7,py*5+3,1);
        const wahl=z<wC?2:(z<wC+wB*(1-wC)?1:0);
        // feste Drehung/Spiegelung je Zelle: dieselbe Spur kehrt nie am selben Ort wieder
        const cx=Math.floor(gx/ZELLE), cy=Math.floor(gy/ZELLE), hz=tdmBHash(cx,cy,wahl+11);
        let tu=(gx/ZELLE-cx)*256, tv=(gy/ZELLE-cy)*256;
        const rot=Math.floor(hz*4); let su=tu, sv=tv;
        if(rot===1){ su=255-tv; sv=tu; } else if(rot===2){ su=255-tu; sv=255-tv; } else if(rot===3){ su=tv; sv=255-tu; }
        const T=DATA[wahl]||DATA[0];
        let r=110,g=88,b=58;
        if(T){
          const ix=(Math.min(T.h-1,Math.max(0,Math.floor(sv*T.h/256)))*T.w+Math.min(T.w-1,Math.max(0,Math.floor(su*T.w/256))))*4;
          // Alle drei Bilder laufen ueber EINE Sandrampe (nach Helligkeit): die Zeichnung (Spuren, Risse, Wellen) bleibt die von PixelLab, die Farbe ist einheitlich warmer Sand.
          let t=((T.d[ix]*0.30+T.d[ix+1]*0.59+T.d[ix+2]*0.11)-T.lo)/(T.hi-T.lo); t=t<0?0:t>1?1:t;
          t=TH.t[wahl][0]+t*TH.t[wahl][1];
          const q=t*(SAND.length-1), q0=Math.min(SAND.length-2,Math.floor(q)), qf=q-q0, A0=SAND[q0], A1=SAND[q0+1];
          r=A0[0]+(A1[0]-A0[0])*qf; g=A0[1]+(A1[1]-A0[1])*qf; b=A0[2]+(A1[2]-A0[2])*qf;
        }
        let f=1;
        f*=0.80+0.22*tdmBFbm(gx*0.35,gy*0.35,3);                                   // grosse Flecken
        f*=1-0.30*tdmBSt3(-2.4,-0.1,d)*tdmBSt3(0.28,-0.28,(gx-14)/14+(gy-9)/9);     // Schatten der hinteren Mauer
        f*=1-0.12*(1-tdmBSt3(-3,0,d)) ;
        // Altblut (fester Ort, ausgefranst)
        let bl=0;
        for(const B of ALTBLUT){ const dd=Math.hypot(gx-B[0],gy-B[1])/B[2]+(tdmBRausch(gx*1.9,gy*1.9,41)-0.5)*0.95; if(dd<1)bl=Math.max(bl,1-dd); }
        r*=f; g*=f; b*=f;
        if(bl>0){ const a=Math.min(0.72,bl*1.8)*(0.75+0.25*tdmBHash(px,py,3)); r=tdmBL(r,78,a); g=tdmBL(g,20,a); b=tdmBL(b,16,a); }
        // Kreide: Mittellinie und Anstosskreis
        const dm=Math.hypot(gx-14,gy-9), kr=Math.abs(dm-2.3)<0.10||(Math.abs(gx-14)<0.07&&dm>2.3);
        if(kr&&tdmBRausch(gx*2.6,gy*2.6,51)>0.26){ r=tdmBL(r,240,0.68); g=tdmBL(g,230,0.68); b=tdmBL(b,204,0.68); }
        // Spawnzonen in Teamfarbe, verblasst, mit Kreidering
        for(const sp of SPAWN){ const ds=Math.hypot(gx-sp[0],(gy-sp[1])*1.0); if(ds<4.4){ const a=0.10+((Math.abs(ds-4.3)<0.09&&tdmBRausch(gx*2.2,gy*2.2,61)>0.3)?0.45:0); r=tdmBL(r,sp[2][0],a); g=tdmBL(g,sp[2][1],a); b=tdmBL(b,sp[2][2],a); } }
        const o=(py*bw+px)*4; D[o]=r>255?255:r; D[o+1]=g>255?255:g; D[o+2]=b>255?255:b; D[o+3]=255;
      }
    }
    oc.putImageData(img,bx0,by0);
  }

  // ---- Zeichnen: Atlas passend zur Kamera ---------------------------------------------------------------------------------------------------
  function tdmBBodenZeichnen(kr){
    tdmBBilderStart();
    const at=tdmBAtlas();
    if(!at){ ctx.fillStyle="#06080c"; ctx.fillRect(0,0,W,H); return; }
    const s=kr.T/TDM_AT;
    const dx=kr.ex-at.OX*s, dy=kr.ey-at.OY*s;
    // Quelle auf die Leinwand zuschneiden
    const sx0=Math.max(0,Math.floor(-dx/s)), sy0=Math.max(0,Math.floor(-dy/s)), sx1=Math.min(at.B,Math.ceil((W-dx)/s)), sy1=Math.min(at.H,Math.ceil((H-dy)/s));
    ctx.fillStyle="#06080c"; ctx.fillRect(0,0,W,H);
    if(sx1<=sx0||sy1<=sy0)return;
    const glatt=ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled=s<0.95;
    ctx.drawImage(at.cv,sx0,sy0,sx1-sx0,sy1-sy0,dx+sx0*s,dy+sy0*s,(sx1-sx0)*s,(sy1-sy0)*s);
    ctx.imageSmoothingEnabled=glatt;
    if(tdmHindAnz&&typeof tdmReplay!=="undefined"&&tdmReplay&&tdmReplay.respawn)tdmHPlattenZeichnen(kr);   // P9: Platten der Stachelfalle am Boden
    tdmBHintergrund(kr,s);
  }

  // Weltpunkt (Meter, Hoehe) -> Leinwand
  const tdmBPunkt=(kr,gx,gy,gz)=>{ const p=kernProjekt(kr,gx,gy); return [p[0],p[1]-(gz||0)*kr.T*0.5]; };
  const tdmBFlackern=(x)=>0.78+0.22*Math.sin(jetztMs()/97+x*3.1)*Math.sin(jetztMs()/53+x);

  // Alles, was hinter den Figuren steht und sich bewegt oder leuchtet: Kabine, Heim-Tor, Wandfackeln, Schein
  function tdmBHintergrund(kr,s){
    const T=kr.T;
    // Kabine der Kommentatoren hinter der hinteren Mauer (oben mittig)
    const kab=tdmBBild("kabine");
    if(kab){
      const p=tdmBPunkt(kr,16.5,-3.9,3.4), f=tdmBFuss("kabine",kab), sc=s*1.15;
      ctx.drawImage(kab,Math.round(p[0]-f[0]*sc),Math.round(p[1]-f[1]*sc),kab.naturalWidth*sc,kab.naturalHeight*sc);
    }
    // Heim-Tor in der linken hinteren Mauer (x = 0), Mittelpunkt y = 9
    const tor=tdmBBild(tdmBToreOffen()?"tor_heim_offen":"tor_heim_zu");
    if(tor){
      const p=tdmBPunkt(kr,0.55,9,0.0), f=tdmBFuss(tdmBToreOffen()?"tor_heim_offen":"tor_heim_zu",tor);
      const sc=s*1.5, w=tor.naturalWidth*sc, h=tor.naturalHeight*sc;
      ctx.drawImage(tor,Math.round(p[0]-f[0]*sc),Math.round(p[1]-f[1]*sc),w,h);
      if(tdmBToreOffen()){ tdmBFxSetzen(kr,"fx_respawn_licht",1.9,9,0.9,jetztMs()/1000+0.4); // Respawn-Licht und warmer Schein auf dem Sand vor dem Tor
        const q=tdmBPunkt(kr,2.0,9,0), g=ctx.createRadialGradient(q[0],q[1],2,q[0],q[1],T*2.6);
        g.addColorStop(0,"rgba(255,176,80,"+(0.30*tdmBFlackern(1))+")"); g.addColorStop(1,"rgba(255,150,40,0)");
        ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=g; ctx.fillRect(q[0]-T*3,q[1]-T*2,T*6,T*4); ctx.restore();
      }
    }
    // Wandfackeln auf der hinteren Mauerkrone (vorhandene Fackel-Bilder, Blatt aus neun Bildern 32 x 64)
    const fa=tdmBBild("fackel");
    if(fa){
      const fr=Math.floor(jetztMs()/90)%9;
      const stellen=[[3.5,0],[0,3.4],[0,14.4],[10,0],[19.5,0],[24.6,0]];
      for(const [gx,gy] of stellen){
        const p=tdmBPunkt(kr,gx,gy,1.5), fw=32*s*0.9, fh=64*s*0.9;
        ctx.drawImage(fa,fr*32,0,32,64,Math.round(p[0]-fw/2),Math.round(p[1]-fh+fh*0.04),fw,fh);
        const gl=ctx.createRadialGradient(p[0],p[1]-fh*0.55,1,p[0],p[1]-fh*0.55,T*1.1);
        gl.addColorStop(0,"rgba(255,170,70,"+(0.26*tdmBFlackern(gx+gy))+")"); gl.addColorStop(1,"rgba(255,140,40,0)");
        ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=gl; ctx.fillRect(p[0]-T*1.2,p[1]-fh*0.55-T*1.2,T*2.4,T*2.4); ctx.restore();
      }
    }
  }

  // ---- Tore: Zustand ---------------------------------------------------------------------------------------------------------------
  // Offen waehrend des Spiels. "zu" kommt mit dem Format "respawn" (P7: letzte 30 Sekunden ohne Rueckkehr, Lesestand tdmRespStand() aus 82-02); der QA-Hebel tdmBuehne({tore}) hat Vorrang.
  function tdmBToreOffen(){
    if(tdmBSt.tore==="zu")return false;
    if(tdmBSt.tore==="offen")return true;
    const r=tdmRespStand();   // Format "respawn" (P7): in den letzten 30 Sekunden und in der Verlaengerung sind die Tore zu
    return !(r&&r.tore==="zu");
  }

  // ---- Requisiten (mit den Figuren tiefensortiert) ---------------------------------------------------------------------------------------
  // Saeulen und Barrikaden je Thema stehen in TDM_B_THEMEN (Plaetze gleich, Bilder je Thema)
  const TDM_B_KESSEL=Object.freeze([[5.2,3.6],[22.8,14.4],[22.6,3.4],[5.4,14.6]]);
  const TDM_B_KNOCHEN=Object.freeze([[12.6,3.4,false],[15.6,15.0,true],[7.6,9.8,false],[20.6,8.2,true]]);
  const TDM_B_FUSS_VORHANDEN={kessel:[17,34],knochen:[21,28]};   // schon vorhandene Bilder: Fusspunkt wie in der Hoellen-Welt (61-09)
  const TDM_B_FUSS_NAME={saeule_h0:"saeule_heil_a",saeule_h1:"saeule_heil_b",saeule_b0:"saeule_bruch_a",saeule_b1:"saeule_bruch_b",barri0:"barrikade_a",barri1:"barrikade_b",
    eis_barri:"eis_barrikade",tor_heim_zu:"tor_heim_zu",tor_heim_offen:"tor_heim_offen",tor_gast_zu:"tor_gast_zu",tor_gast_offen:"tor_gast_offen",kabine:"kabine"};
  function tdmBRequisiten(kr){
    const liste=[];
    const dazu=(gx,gy,fn)=>liste.push({gx,gy,t:kr.ey+kr.T*0.25*(gx+gy),zeichne:fn});
    const TH=tdmBThema();
    for(const [gx,gy,n,sp] of TH.saeulen)dazu(gx,gy,(k,it)=>tdmBSprite(k,it,n,sp,1.0,true));
    for(const [gx,gy,n,sp] of TH.barrikaden)dazu(gx,gy,(k,it)=>tdmBSprite(k,it,n,sp,1.0,false));
    for(const [gx,gy] of TDM_B_KESSEL)dazu(gx,gy,(k,it)=>tdmBSprite(k,it,"kessel",false,1.0,true));
    for(const [gx,gy,sp] of TDM_B_KNOCHEN)dazu(gx,gy,(k,it)=>tdmBSprite(k,it,"knochen",sp,1.0,false));
    // Gast-Tor: zwei Fahnenpfosten am rechten Rand
    dazu(27.5,9,(k,it)=>tdmBTorGast(k,it));
    // P9: Pappwaende (je drei Segmente, einzeln tiefensortiert) und die Stachel der Falle (nur im Format Respawn mit Hindernissen, `tdmHindAnz` aus 82-02)
    if(tdmHindAnz&&typeof tdmReplay!=="undefined"&&tdmReplay&&tdmReplay.respawn){
      tdmHBilderStart();
      tdmHindAnz.waende.forEach((w,wi)=>{ for(let j=0;j<tdmHindAnz.seg;j++){ const yc=tdmHSegY(w,j); dazu(w.x*kr.mx,yc*kr.my,(k,it)=>tdmHSegZeichnen(k,wi,j)); } });
      dazu(tdmHindAnz.falle.x*kr.mx,tdmHindAnz.falle.y*kr.my+0.01,(k,it)=>tdmHStachelZeichnen(k));
    }
    if(tdmBSt.effekte){ // QA: alle Effekte einmal ins Bild (nur Sichtpruefung, tdmBuehne({effekte:true}))
      dazu(14,9.01,(k,it)=>tdmBEffekteZeigen(k));
    }
    liste.sort((p,q)=>p.t-q.t);
    return liste;
  }
  function tdmBFuss(name,bild){ return TDM_B_FUSS_VORHANDEN[name]||TDM_B_FUSS[TDM_B_FUSS_NAME[name]||name]||[bild.naturalWidth/2,bild.naturalHeight-4]; }
  function tdmBSprite(kr,it,name,spiegel,mass,licht){
    const bild=tdmBBild(name); if(!bild)return;
    const s=kr.T/TDM_AT*mass, f=tdmBFuss(name,bild);
    const p=tdmBPunkt(kr,it.gx,it.gy,0), w=bild.naturalWidth*s, h=bild.naturalHeight*s;
    // Schlagschatten
    ctx.fillStyle="rgba(0,0,0,.30)"; ctx.beginPath(); ctx.ellipse(p[0]+kr.T*0.06,p[1]+kr.T*0.02,kr.T*0.42,kr.T*0.21,0,0,6.283); ctx.fill();
    ctx.save(); ctx.translate(Math.round(p[0]),Math.round(p[1])); if(spiegel)ctx.scale(-1,1);
    const gl=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=s<0.95;
    ctx.drawImage(bild,-f[0]*s,-f[1]*s,w,h);
    ctx.imageSmoothingEnabled=gl; ctx.restore();
    if(licht&&(name==="saeule_h0"||name==="kessel")){ // Schein der Feuerschale
      const q=[p[0],p[1]-(name==="kessel"?kr.T*0.7:kr.T*1.7)], g=ctx.createRadialGradient(q[0],q[1],1,q[0],q[1],kr.T*1.3);
      g.addColorStop(0,"rgba(255,170,70,"+(0.34*tdmBFlackern(it.gx))+")"); g.addColorStop(1,"rgba(255,140,40,0)");
      ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=g; ctx.fillRect(q[0]-kr.T*1.4,q[1]-kr.T*1.4,kr.T*2.8,kr.T*2.8); ctx.restore();
    }
  }
  function tdmBTorGast(kr,it){
    const bild=tdmBBild(tdmBToreOffen()?"tor_gast_offen":"tor_gast_zu"); if(!bild)return;
    const s=kr.T/TDM_AT*1.0, p=tdmBPunkt(kr,it.gx,it.gy,0), w=bild.naturalWidth*s, h=bild.naturalHeight*s, f=tdmBFuss(tdmBToreOffen()?"tor_gast_offen":"tor_gast_zu",bild);
    ctx.drawImage(bild,Math.round(p[0]-f[0]*s),Math.round(p[1]-f[1]*s),w,h);
    if(tdmBToreOffen()){ // Respawn-Licht auf dem Sand zwischen den Pfosten
      tdmBFxSetzen(kr,"fx_respawn_licht",27.2,9,0.9,jetztMs()/1000);
    }
  }

  // ---- P9 Hindernisse: Pappwand und Stachelfalle (Bilder aus Takeshi Welle 1/2 per Zuschnitt, scripts/baue-tdm-hindernis-p9.py) ------------------------------------
  // Eine Wand hat drei Segmente (Pappen); je Segment drei Zustaende: heil, riss (ab 55 % Verlust), truemmer (gebrochen = Durchgang). Der Zustand kommt aus `tdmHindAnz` (82-02), nie aus der Rechnung.
  const TDM_H_ORDNER="../sprites/arena/tdm/hindernis/";
  const TDM_H_FUSS=Object.freeze([[36,147],[36,121],[36,94]]);   // Fusspunkt je Segmentbild (info.json des Bauskripts)
  const TDM_H_MASS=0.8;
  const TDM_H_PL=Object.freeze({mx:80,my:57,mass:1.15}), TDM_H_ST=Object.freeze({mx:80,my:84,mass:1.15});   // Mittelpunkt der Plattenflaeche und Fuss der Stachel im Bild
  const tdmHSt={map:Object.create(null),gestartet:false};
  function tdmHBilderStart(){
    if(tdmHSt.gestartet)return; tdmHSt.gestartet=true;
    const namen=["stachelfeld","platten"]; for(let j=0;j<3;j++)for(const z of ["heil","riss","truemmer"])namen.push("pappwand_"+j+"_"+z);
    for(const n of namen)tdmHSt.map[n]=engineBild(TDM_H_ORDNER+n+".png");
  }
  const tdmHBild=(n)=>{ const im=tdmHSt.map[n]; return im&&im.complete&&im.naturalWidth>0?im:null; };
  const tdmHUhr=()=>(typeof tdmKoerperFrier!=="undefined"&&tdmKoerperFrier!=null)?tdmKoerperFrier:jetztMs();
  function tdmHSegY(w,j){ const H=tdmHindAnz, s=H.l/H.seg; return w.y-H.l/2+(H.seg-1-j)*s+s/2; }
  function tdmHSegZeichnen(kr,wi,j){
    const w=tdmHindAnz.waende[wi], sg=w.seg[j], H=tdmHindAnz;
    const jetzt=tdmHUhr(), p=kernPunkt(kr,w.x,tdmHSegY(w,j)), s=kr.T/TDM_AT*TDM_H_MASS, f=TDM_H_FUSS[j];
    const bruchAlter=sg.bruch==null?-1:jetzt-sg.bruch, faellt=sg.hp<=0&&bruchAlter>=0&&bruchAlter<380;
    const bild=(z)=>tdmHBild("pappwand_"+j+"_"+z); if(!bild("heil")||!bild("riss")||!bild("truemmer"))return;
    // Schatten (laenglich in der Iso-Achse), nur solange die Pappe steht
    if(sg.hp>0||faellt){ ctx.fillStyle="rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(p[0]+kr.T*0.04,p[1]+kr.T*0.015,kr.T*0.42,kr.T*0.1,-0.4637,0,6.283); ctx.fill(); }
    const zeig=(im,alpha,sy)=>{
      ctx.save(); ctx.globalAlpha=alpha; ctx.translate(Math.round(p[0]),Math.round(p[1])); ctx.scale(1,sy);
      const gl=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=s<0.95;
      ctx.drawImage(im,-f[0]*s,-f[1]*s,im.naturalWidth*s,im.naturalHeight*s); ctx.imageSmoothingEnabled=gl; ctx.restore();
    };
    if(sg.hp<=0){
      zeig(bild("truemmer"),1,1);
      if(faellt){ const a=bruchAlter/380; zeig(bild("riss"),1-a,1-0.85*a); }
      return;
    }
    // Zucken nach einem Treffer: kurzes Wackeln quer
    let dx=0; if(sg.zucke!=null){ const al=jetzt-sg.zucke; if(al>=0&&al<280)dx=Math.sin(al*0.07)*3.2*(1-al/280); }
    if(dx){ ctx.save(); ctx.translate(dx*kr.T/48,0); }
    zeig(bild(sg.hp<sg.hp0*0.55?"riss":"heil"),1,1);
    if(dx)ctx.restore();
  }
  // Umriss der Ellipse der Falle (Leinwandpunkte -> Bild)
  function tdmHFalleRand(kr,F,faktor){
    ctx.beginPath();
    for(let i=0;i<=40;i++){ const a=i/40*Math.PI*2, q=kernPunkt(kr,F.x+Math.cos(a)*F.rx*faktor,F.y+Math.sin(a)*F.ry*faktor); if(i)ctx.lineTo(q[0],q[1]); else ctx.moveTo(q[0],q[1]); }
    ctx.closePath();
  }
  function tdmHFalleStufe(F){
    const jetzt=tdmHUhr();
    if(F.anAb!=null&&(F.warnAb==null||F.anAb>=F.warnAb)){ const al=jetzt-F.anAb; if(al>=0&&al<1700)return {stufe:"an",u:al<250?al/250:(al<1250?1:1-(al-1250)/450)}; }
    if(F.warnAb!=null&&(F.anAb==null||F.warnAb>F.anAb))return {stufe:"warn",u:0.5+0.5*Math.sin((jetzt-F.warnAb)/110)};
    return {stufe:"ruhe",u:0};
  }
  function tdmHPlattenZeichnen(kr){
    tdmHBilderStart();
    const F=tdmHindAnz.falle, im=tdmHBild("platten"), st=tdmHFalleStufe(F), p=kernPunkt(kr,F.x,F.y), s=kr.T/TDM_AT*TDM_H_PL.mass;
    if(im){ const gl=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=s<0.95; ctx.drawImage(im,Math.round(p[0]-TDM_H_PL.mx*s),Math.round(p[1]-TDM_H_PL.my*s),im.naturalWidth*s,im.naturalHeight*s); ctx.imageSmoothingEnabled=gl; }
    ctx.save();
    if(st.stufe!=="ruhe"){
      const rot=st.stufe==="warn"?0.25+0.3*st.u:0.45;
      const g=ctx.createRadialGradient(p[0],p[1],2,p[0],p[1],kr.T*1.7);
      g.addColorStop(0,"rgba(255,70,40,"+rot+")"); g.addColorStop(1,"rgba(255,70,40,0)");
      ctx.globalCompositeOperation="lighter"; ctx.fillStyle=g; tdmHFalleRand(kr,F,1.05); ctx.fill(); ctx.globalCompositeOperation="source-over";
      ctx.strokeStyle="rgba(255,90,60,"+(0.55+0.4*st.u)+")"; ctx.lineWidth=3; ctx.setLineDash(st.stufe==="warn"?[10,7]:[]); tdmHFalleRand(kr,F,1.0); ctx.stroke();
    }else{
      ctx.strokeStyle="rgba(20,14,8,.45)"; ctx.lineWidth=2; ctx.setLineDash([8,8]); tdmHFalleRand(kr,F,1.0); ctx.stroke();
    }
    ctx.restore();
  }
  function tdmHStachelZeichnen(kr){
    const F=tdmHindAnz.falle, st=tdmHFalleStufe(F); if(st.stufe!=="an"||st.u<=0)return;
    const im=tdmHBild("stachelfeld"); if(!im)return;
    const p=kernPunkt(kr,F.x,F.y), s=kr.T/TDM_AT*TDM_H_ST.mass;
    ctx.save(); ctx.translate(Math.round(p[0]),Math.round(p[1]+kr.T*0.1)); ctx.scale(1,st.u);
    const gl=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=s<0.95;
    ctx.drawImage(im,-TDM_H_ST.mx*s,-TDM_H_ST.my*s,im.naturalWidth*s,im.naturalHeight*s); ctx.imageSmoothingEnabled=gl; ctx.restore();
  }

  // ---- Effekt-Blaetter (PixelLab-VFX) ---------------------------------------------------------------------------------------------
  // Ein Blatt ist ein Streifen aus Rahmen; Rahmenmasse und Bildrate stehen in effekte.json (siehe scripts/tdm-buehne-assets-bauen.py).
  function tdmBFxSetzen(kr,name,gx,gy,mass,zeitSek,optionen){
    const bild=tdmBBild(name), fx=TDM_B_FX[name]; if(!bild||!fx)return;
    const o=optionen||{}, fr=Math.floor(zeitSek*(fx.fps||12))%fx.n, sx=(fr%fx.sp)*fx.w, sy=Math.floor(fr/fx.sp)*fx.h;
    const s=kr.T/TDM_AT*mass, p=tdmBPunkt(kr,gx,gy,o.hoehe||0);
    ctx.save(); ctx.translate(Math.round(p[0]),Math.round(p[1])); if(o.winkel)ctx.rotate(o.winkel); if(o.spiegel)ctx.scale(-1,1);
    if(o.alpha!=null)ctx.globalAlpha=o.alpha;
    const gl=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=s<0.95;
    ctx.drawImage(bild,sx,sy,fx.w,fx.h,-fx.ax*s,-fx.ay*s,fx.w*s,fx.h*s);
    ctx.imageSmoothingEnabled=gl; ctx.restore();
  }
  // QA-Bild: alle acht Effekte in einer Reihe auf der Arena (nur Sichtpruefung)
  function tdmBEffekteZeigen(kr){
    const t=jetztMs()/1000;
    tdmBFxSetzen(kr,"fx_zauberkreis",9.5,9.0,1.0,t);
    tdmBFxSetzen(kr,"fx_heilpuls",13.0,12.5,1.0,t);
    tdmBFxSetzen(kr,"fx_respawn_licht",16.5,12.5,1.0,t);
    tdmBFxSetzen(kr,"fx_schutzbogen",19.0,9.5,1.0,t);
    tdmBFxSetzen(kr,"fx_heilstrahl",12.5,7.0,1.0,t,{hoehe:1.0});
    tdmBFxSetzen(kr,"fx_pfeil",16.0,6.5,1.0,t,{hoehe:1.2});
    tdmBFxSetzen(kr,"fx_lavakugel",19.0,6.0,1.0,t,{hoehe:1.2});
    tdmBFxSetzen(kr,"fx_zauberkugel",21.5,7.0,1.0,t,{hoehe:1.2});
  }
