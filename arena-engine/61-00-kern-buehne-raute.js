  // ==================== KERN-BUEHNE (Bauabschnitt B1, 12.12.): DIE RAUTE ====================
  // Konzept: docs/design/kern-konzept-12-12.md (Abschnitt 3 Buehne/Kamera, 4.6 Bauabschnitte, 9 Entscheidungen), Mockup
  // public/mockups/kern-2-5d-12-12.html (Ansicht "Raute"). Entschieden (Chris/PM 12.12.): die Iso-Sicht ist gesetzt, die
  // Tribuenensicht kommt nicht ins Spiel.
  //
  // NUR DARSTELLUNG. Der Rechenweg bleibt der alte: Positionen, Geschwindigkeiten und Zielwahl rechnet weiter die
  // Simulation in Leinwandpunkten (1240x470); dieses Modul liest sie nur beim Zeichnen und rechnet sie in Bilder um. Es
  // setzt weder rr() noch Zufall ein (der Zufall der Kulisse ist ein eigener, fester Hash) und haengt KEIN neues Feld an
  // Laeufer- oder Spielerobjekte: was es sich merkt, liegt in WeakMaps und modulweiten Listen. Kein Wertungs-Bezug: der
  // Fingerabdruck bewegt sich nicht (draw() laeuft im Node-Motor nicht).
  //
  // WAS ES GIBT (die vier Dinge aus dem Bauabschnitt):
  //  1. KACHELKARTE (kernKarteFuer): die Arena als Raster aus 1x1-Meter-Kacheln mit Art (Stein, Heimzone, Gastzone,
  //     Mittellinie, Anstosskreis) und einem festen Tonwert je Kachel. TDM: 28 x 18 Meter wie im Konzept.
  //  2. EINE UMRECHNUNG Boden -> Bild (kernProjekt, Ansicht als Parameter): alles andere (kernPunkt fuer Leinwandpunkte,
  //     kernKoerper fuer Koerpermitte, die Zwischenflaeche des Bodens, die Tiefenschluessel) laeuft darueber. Die Ansicht
  //     steht als Tabelle in KERN_ANSICHTEN; heute gibt es nur "raute" (echte Isometrie, Kachel 2:1). Eine weitere Ansicht
  //     waere ein weiterer Eintrag, kein neuer Zeichenpfad.
  //  3. TIEFENSORTIERUNG (kernTiefeSortiert, kernRequisitenBis): wer weiter hinten steht (kleineres Bild-y am Fuss), wird
  //     zuerst gemalt. Figuren und Requisiten (Eck-Saeulen mit Fackel) teilen sich eine Rangfolge; Gefallene liegen unten.
  //  4. BODEN IN EINER ZWISCHENFLAECHE (kernBodenZeichnen): Kacheln, Fugen, Zonen, Tribuene und Mauer werden einmal in eine
  //     unsichtbare Leinwand gemalt und je Bild nur kopiert; neu gemalt wird nur bei neuer Groesse, neuer Kulisse oder
  //     (einmalig) sobald die Kachelbilder geladen sind.
  //
  // FIGUREN: vorhandene Sprites und Richtungen (S, O, W, N; West ist Ost gespiegelt). Diagonalen gibt es noch nicht.
  // kernBlickWahl() waehlt aus der Bildschirm-Richtung die naechste vorhandene Richtung ueber blickAusWinkel() (Hysterese
  // in einer WeakMap neben der Figur); kommen acht Richtungen, wird dort BLICK_STUFEN 8 und nur diese eine Funktion
  // (kernBlickWahl) fragt den Sektor ab. In der Raute laufen die beiden Feldachsen im Bild flach (27 Grad), deshalb zeigen
  // O und W fast alles; S und N kommen bei Bewegungen quer dazu (im Bild senkrecht).
  //
  // GESCHAETZTE GRENZE DIESES SCHRITTS: die Simulation spielt noch auf 1240x470 Punkten, die Karte ist 28x18 Meter, also
  // werden die Achsen unterschiedlich gestreckt (x 44 Punkte je Meter, y 26). Das ist reine Darstellung und faellt mit B4/B5
  // weg, wenn der Kern selbst in Metern rechnet.
  const KERN_ANSICHTEN=Object.freeze({
    // Raute = echte Isometrie. Welt x laeuft im Bild nach rechts unten, Welt y nach links unten (je 26,6 Grad), eine Kachel
    // ist T Pixel breit und T/2 hoch. Bild = Ursprung + T * (a*x + c*y, b*x + d*y).
    raute:Object.freeze({id:"raute",a:0.5,b:0.25,c:-0.5,d:0.25,ringRx:0.7071,ringRy:0.35355})
  });
  // Welche Kachelkarte und Ansicht eine Disziplin bekommt. Nur TDM; die anderen Kampf-Disziplinen (Mini-DM, Battlefield)
  // und alle Chassis behalten ihre Zeichnung, bis sie dran sind (Fahrplan Abschnitt 7).
  const KERN_BUEHNEN=Object.freeze({
    tdm:Object.freeze({ansicht:"raute",breite:28,tiefe:18,innen:2.4,innenGemalt:0.2,zone:3.4,kreis:2.6,saeulen:Object.freeze([[-0.9,-0.9],[28.9,-0.9],[-0.9,18.9],[28.9,18.9]])})
  });
  // Kachelbilder je Kulisse der Disziplin (kulisseAktiv.id): Bild aus A_TEILE, Farbton, Abdunklung, Fugenfarbe.
  const KERN_BODEN_TDM=Object.freeze({
    basis:Object.freeze({tex:"boden_sand",ton:"#8d7350",dunkel:0.16,fuge:"rgba(38,26,12,.34)",mauer:"#1b202b"}),
    lava:Object.freeze({tex:"boden_stein",ton:"#9b4a30",dunkel:0.26,fuge:"rgba(24,6,2,.55)",mauer:"#241513"}),
    frost:Object.freeze({tex:"boden_eis",ton:"#9cbad6",dunkel:0.18,fuge:"rgba(14,34,56,.40)",mauer:"#17202b"})
  });
  // QA-Schalter (window.__arena.kernAnsicht): "flach" = die alte Draufsicht, null = Standard. Reine Anzeige.
  let kernAnsichtQa=null;
  let kernKameraSpeicher=null;      // {schluessel, kr}: die Totale, nur bei neuer Leinwandgroesse oder Disziplin neu
  const kernBlickGezeichnet=new WeakMap(); // Figur -> zuletzt gewaehlte Richtung (nur zum Sichtpruefen)
  const kernFloatAnker=new WeakMap();      // Schwebetext -> {gx,gy}: die Bodenstelle, an der er entstand
  let kernAktuell=null;                    // die Kamera des gerade laufenden draw() (null = alte Draufsicht)
  let kernKarten=Object.create(null);      // Kachelkarten, je Disziplin und Kulisse einmal gebaut

  // Fester, billiger Hash fuer Kachel-Toene und Tribuene (kein rr(), kein Math.random(): dieselbe Arena sieht immer gleich aus).
  function kernHash(a,b,c){
    let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,2147483647))|0;
    h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16;
    return (h>>>0)/4294967296;
  }

  function kernAnsichtFuer(d){
    if(kernAnsichtQa==="flach")return null;
    const b=KERN_BUEHNEN[d];
    return b?KERN_ANSICHTEN[b.ansicht]:null;
  }

  // ---- Kachelkarte ----------------------------------------------------------------------------------------
  // Art je Kachel: 0 Stein, 1 Heimzone, 2 Gastzone, 3 Mittellinie, 4 Anstosskreis. Ton 0..3 (feste Abstufung).
  function kernKarteFuer(d,variante){
    const b=KERN_BUEHNEN[d]; if(!b)return null;
    const k=d+"|"+variante;
    if(kernKarten[k])return kernKarten[k];
    const n=b.breite*b.tiefe, art=new Uint8Array(n), ton=new Uint8Array(n);
    const mx=b.breite/2, my=b.tiefe/2;
    for(let ty=0;ty<b.tiefe;ty++)for(let tx=0;tx<b.breite;tx++){
      const i=ty*b.breite+tx, cx=tx+0.5, cy=ty+0.5;
      let a=0;
      if(cx<b.zone)a=1; else if(cx>b.breite-b.zone)a=2;
      else if(Math.abs(cx-mx)<=0.5)a=3;
      else if(Math.hypot(cx-mx,cy-my)<b.kreis)a=4;
      art[i]=a; ton[i]=Math.floor(kernHash(tx,ty,d.length)*4);
    }
    return (kernKarten[k]={disc:d,breite:b.breite,tiefe:b.tiefe,zone:b.zone,kreis:b.kreis,saeulen:b.saeulen,art,ton,variante});
  }

  // ---- Die eine Umrechnung Boden (Meter) -> Bild ------------------------------------------------------------
  function kernProjekt(kr,gx,gy){
    const a=kr.ans;
    return [kr.ex+kr.T*(a.a*gx+a.c*gy), kr.ey+kr.T*(a.b*gx+a.d*gy)];
  }
  // Leinwandpunkt der Simulation (Bodenpunkt unter der Figur, 1240x470) -> Bild. Gleiche Umrechnung, nur vorher Punkte -> Meter.
  function kernPunkt(kr,x,y){ return kernProjekt(kr,x*kr.mx,y*kr.my); }
  // Koerpermitte statt Bodenpunkt: die Simulation haengt Ring und Fuesse 19 Punkte unter die Koerpermitte (u.x,u.y).
  function kernKoerper(kr,x,y){ const p=kernPunkt(kr,x,y); p[1]-=kr.koerperHoch; return p; }
  // Tiefenschluessel: Bild-y des Bodenpunkts. Kleiner = weiter hinten = zuerst malen.
  function kernTiefe(kr,x,y){ return kr.ey+kr.T*(kr.ans.b*x*kr.mx+kr.ans.d*y*kr.my); }

  // ---- Die Totale: ganze Karte im Bild, Leinwand voll ausgenutzt ----------------------------------------------
  function kernKameraBauen(ans,buehne,variante,gemalt){
    const reserveOben=1.0, reserveUnten=38, rand=4;  // oben Platz fuer Koepfe an der hinteren Ecke (in T), unten fuer Name und Balken (in Punkten)
    // Eingepasst wird der Innenbereich (`innen` Meter Abstand zum Rand): die Raute fuellt das Bildfeld, die aeussersten Kacheln laufen aus dem Bild; die Figuren stehen im Innenbereich.
    const ni=(gemalt&&buehne.innenGemalt!=null)?buehne.innenGemalt:(buehne.innen||0);
    const ecken=[[ni,ni],[buehne.breite-ni,ni],[ni,buehne.tiefe-ni],[buehne.breite-ni,buehne.tiefe-ni]].map(p=>[ans.a*p[0]+ans.c*p[1],ans.b*p[0]+ans.d*p[1]]);
    const xs=ecken.map(e=>e[0]), ys=ecken.map(e=>e[1]);
    const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
    const T=Math.min((H-2*rand-reserveUnten)/((maxY-minY)+reserveOben),(W-2*rand)/(maxX-minX));
    const ex=W/2-(minX+maxX)/2*T, ey=rand+reserveOben*T-minY*T;
    const mx=buehne.breite/W, my=buehne.tiefe/H;
    return {ans,disc:disc,T,ex,ey,mx,my,
      // Matrix Leinwandpunkt -> Bild (fuer Zeichnungen, die in Leinwandpunkten gerechnet sind, z. B. Blutflecken am Boden)
      m:[T*ans.a*mx,T*ans.b*mx,T*ans.c*my,T*ans.d*my,ex,ey],
      koerperHoch:19,   // Fuss/Ring liegen 19 Punkte unter der Koerpermitte der Simulation
      // P4 (gemalte TDM-Buehne, 61-10): Figur etwa 1,7 Kacheln hoch (Sprite 80 Punkte bei Kachel 48), damit sie zur Welt (Tribuene, Saeulen, Tore) passt
      fig:gemalt?Math.max(0.5,Math.min(1.5,T*0.0205)):Math.max(0.6,Math.min(1.5,T*0.0285)), // Figurenmass ueber T (eine Stelle): Figur etwa 2 Kacheln hoch wie im Mockup, mindestens so gross wie in der alten Draufsicht
      mass:Math.max(0.35,T*0.021),              // Laengenmass fuer Wellen und Strahlen (Leinwandpunkte -> Bild)
      ringRx:ans.ringRx*0.5*T, ringRy:ans.ringRy*0.5*T,
      variante,boden:null,bodenSchluessel:null};
  }
  // Gibt die Kamera zurueck, solange die Disziplin die Raute hat (und der QA-Schalter nicht "flach" steht), sonst null.
  function kernBuehneBereit(){
    const ans=kernAnsichtFuer(disc); if(!ans)return null;
    const b=KERN_BUEHNEN[disc];
    const variante=(kulisseAktiv&&kulisseAktiv.disc===disc&&KERN_BODEN_TDM[kulisseAktiv.id])?kulisseAktiv.id:"basis";
    const gemalt=disc==="tdm"&&typeof arenaKernAktiv==="function"&&arenaKernAktiv();   // P4: gemalte Buehne nur mit Stempel (61-10), sonst das alte Bild
    const s=ans.id+"|"+disc+"|"+variante+"|"+W+"x"+H+(gemalt?"|gemalt":"");
    if(!kernKameraSpeicher||kernKameraSpeicher.schluessel!==s){
      const kr=kernKameraBauen(ans,b,variante,gemalt);
      kr.gemalt=gemalt;
      kr.karte=kernKarteFuer(disc,variante);
      kernKameraSpeicher={schluessel:s,kr};
    }
    // <hash-aus> P5 (13.12.): die Regie-Kamera (82-04) liefert die Totale selbst (weit, Stempel "alt", kein Replay) oder eine Kamera mit Zoom; reine Anzeige.
    if(typeof kernRegieKameraFuer==="function")return kernRegieKameraFuer(kernKameraSpeicher.kr);
    // </hash-aus>
    return kernKameraSpeicher.kr;
  }

  // ---- Kuerzel am Boden statt Name ueber dem Kopf: drei Buchstaben, Titel (King, Lady, Officer ...) werden uebersprungen ----
  const KERN_TITEL=new Set(["king","queen","lady","lord","sir","officer","the","dr","saint","st","big","old","captain","lt","general"]);
  function kernKuerzel(u){
    const w=String(u.n||"").split(/[\s\-'’]+/).filter(Boolean);
    const k=w.find(x=>!KERN_TITEL.has(x.toLowerCase()))||w[0]||"???";
    return k.slice(0,3).toUpperCase();
  }

  // ---- Blickrichtung: naechste vorhandene Richtung zur Bildschirm-Richtung -----------------------------------
  // Liefert den blickAus()-Schluessel (0 hinten, 1 links, 2 vorn, 3 rechts). Die Quelle ist die Laufrichtung, im Angriff die
  // Richtung zum Ziel, im Stehen die zum Ziel oder zum Gegner. Mit acht Richtungen aendert sich nur BLICK_STUFEN (10-01) und
  // diese Funktion fragt den Sektor ab (blickSektor); die Zeichnung selbst wuesste dann den Streifen ohne weiteres Zutun.
  // ACHT RICHTUNGEN (30.12., zuerst Hockey): solange `kernBlickAcht` gesetzt ist, waehlt kernBlickWahl() aus acht Sektoren und
  // setzt fuer diesen Zeichenaufruf u.vizBlick8 (11-01 nimmt den Diagonal-Streifen, wo die Figur einen hat). Nur Anzeige.
  let kernBlickAcht=false;
  const kernBlick8Gezeichnet=new WeakMap();
  function kernBlickWahl(kr,u){
    let dx=u.vx||0, dy=u.vy||0;
    const geht=Math.abs(dx)+Math.abs(dy)>=3;
    if(!geht||(u.lunge>0&&u.tgt)){
      if(u.tgt&&!u.tgt.down){ dx=u.tgt.x-u.x; dy=u.tgt.y-u.y; }
      else if(!geht){ dx=(u.side%2===0)?1:-1; dy=0; }
    }
    const sx=kr.m[0]*dx+kr.m[2]*dy, sy=kr.m[1]*dx+kr.m[3]*dy;   // Richtung im Bild
    let r;
    if(kernBlickAcht){ const a=blickAusWinkel8(u,sx,sy); u.vizBlick8=a.k; kernBlick8Gezeichnet.set(u,a.k); r=a.r4; }
    else r=blickAusWinkel(u,sx,sy);
    kernBlickGezeichnet.set(u,r);
    return r;
  }
  // Zeichnet eine Figur an der Koerpermitte (x,y) im Bild. Die Zeichenfunktion der Figur entscheidet die Blickrichtung aus
  // u.vx/u.vy; damit sie die gewaehlte nimmt, bekommt sie fuer diesen einen Aufruf eine passende Stellvertreter-Geschwindigkeit
  // (kleiner als die Gehschwelle, wenn die Figur steht) und die echte wird im finally zurueckgesetzt. Nichts davon liest die
  // Simulation, das Zeichnen laeuft ausserhalb ihres Schritts.
  // `feldspiel` (22.12., Feld-Iso 61-30): an zeichneSprite durchgereicht, damit Baukasten-Figuren ihre Sportkleidung behalten.
  function kernFigurZeichnen(kr,u,x,y,feldspiel){
    const k8Alt=u.vizBlick8;
    const r=kernBlickWahl(kr,u);
    const vx0=u.vx, vy0=u.vy;
    const geht=Math.abs(vx0||0)+Math.abs(vy0||0)>=3, sp=geht?12:2.9;
    u.vx=(r===1)?-sp:(r===3)?sp:0;
    u.vy=(r===0)?-sp:(r===2)?sp:0;
    ctx.save();
    try{
      ctx.translate(x,y+kr.koerperHoch); ctx.scale(kr.fig,kr.fig);
      zeichneSprite(ctx,u,0,-kr.koerperHoch,feldspiel);
    }finally{ ctx.restore(); u.vx=vx0; u.vy=vy0; if(kernBlickAcht){ if(k8Alt===undefined)delete u.vizBlick8; else u.vizBlick8=k8Alt; } }
  }

  // ---- Tiefensortierung ------------------------------------------------------------------------------------
  // Figuren nach Bodentiefe, Gefallene zuunterst (sie liegen am Boden). Stabil: bei Gleichstand bleibt die alte Reihenfolge.
  function kernTiefeSortiert(kr,liste){
    const k=liste.map((u,i)=>({u,i,t:kernTiefe(kr,u.x,u.y)-(u.down?1e4:0)}));
    k.sort((p,q)=>p.t-q.t||p.i-q.i);
    return k.map(p=>p.u);
  }
  // Die Requisiten (Eck-Saeulen) nach Tiefe; kernRequisitenBis(grenze) malt alle, die hinter dieser Bildtiefe stehen.
  let kernRequisitenListe=[], kernRequisitenNaechste=0;
  function kernRequisitenBereitstellen(kr){
    const k=kr.karte;
    if(kr.gemalt){ kernRequisitenListe=tdmBRequisiten(kr); kernRequisitenNaechste=0; return; }   // P4 (61-10): Saeulen, Barrikaden, Kessel, Tor
    kernRequisitenListe=(k&&k.saeulen?k.saeulen:[]).map(s=>({gx:s[0],gy:s[1],t:kernProjekt(kr,s[0],s[1])[1]}));
    kernRequisitenListe.sort((p,q)=>p.t-q.t);
    kernRequisitenNaechste=0;
  }
  function kernRequisitenBis(kr,grenze){
    while(kernRequisitenNaechste<kernRequisitenListe.length&&kernRequisitenListe[kernRequisitenNaechste].t<=grenze){
      const it=kernRequisitenListe[kernRequisitenNaechste++];
      if(it.zeichne)it.zeichne(kr,it); else kernSaeuleZeichnen(kr,it);
    }
  }
  function kernSaeuleZeichnen(kr,s){
    const d=0.55, h=1.25*kr.T;
    const e=[[s.gx-d,s.gy-d],[s.gx+d,s.gy-d],[s.gx+d,s.gy+d],[s.gx-d,s.gy+d]].map(p=>kernProjekt(kr,p[0],p[1]));
    const f=kernProjekt(kr,s.gx,s.gy);
    ctx.save();
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(f[0]+kr.T*0.18,f[1]+kr.T*0.06,kr.T*0.62,kr.T*0.31,0,0,6.283); ctx.fill();
    const seite=(a,b,farbe)=>{ ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(b[0],b[1]-h); ctx.lineTo(a[0],a[1]-h); ctx.closePath(); ctx.fillStyle=farbe; ctx.fill(); };
    seite(e[3],e[2],"#2a303c"); seite(e[2],e[1],"#1d222c");
    ctx.beginPath(); e.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]-h):ctx.moveTo(p[0],p[1]-h)); ctx.closePath(); ctx.fillStyle="#3a4250"; ctx.fill();
    ctx.strokeStyle="rgba(244,230,196,.2)"; ctx.lineWidth=1; ctx.stroke();
    // Fackel: Schein und Flamme (nach der Wanduhr, nicht nach der Simulationsuhr: Schmuck, beruehrt keine Messung)
    const fl=0.8+0.2*Math.sin(jetztMs()/90+s.gx*3);
    const g=ctx.createRadialGradient(f[0],f[1]-h-kr.T*0.2,1,f[0],f[1]-h-kr.T*0.2,kr.T*1.1);
    g.addColorStop(0,"rgba(255,190,90,"+(0.5*fl)+")"); g.addColorStop(1,"rgba(255,150,40,0)");
    ctx.fillStyle=g; ctx.fillRect(f[0]-kr.T*1.2,f[1]-h-kr.T*1.4,kr.T*2.4,kr.T*2.4);
    ctx.fillStyle="#ffcf7a"; ctx.beginPath(); ctx.ellipse(f[0],f[1]-h-kr.T*0.22,kr.T*0.1,kr.T*0.2*fl,0,0,6.283); ctx.fill();
    ctx.restore();
  }

  // ---- Zeichnungen in Leinwandpunkten (Blutflecken am Boden) mit der Boden-Matrix ---------------------------------
  function kernBodenMatrix(kr,fn){
    ctx.save();
    try{ ctx.transform(kr.m[0],kr.m[1],kr.m[2],kr.m[3],kr.m[4],kr.m[5]); fn(); }
    finally{ ctx.restore(); }
  }

  // ---- Effekte und Schwebetexte: Stellen in Bildpunkte umlegen --------------------------------------------------
  // Eine flache Kopie je Bild (nur Anzeige): x,y / ux,uy / x2,y2 sind Koerperpunkte der Simulation, r ein Radius in Leinwandpunkten.
  function kernEffekt(kr,e){
    const o=Object.assign({},e);
    const p=(k1,k2)=>{ if(Number.isFinite(e[k1])&&Number.isFinite(e[k2])){ const q=kernKoerper(kr,e[k1],e[k2]); o[k1]=q[0]; o[k2]=q[1]; } };
    p("x","y"); p("ux","uy"); p("x2","y2");
    if(Number.isFinite(e.r))o.r=e.r*kr.mass;
    return o;
  }
  // Ein Schwebetext entsteht 26 bis 40 Punkte ueber der Koerpermitte einer Figur und steigt dann. Beim ersten Zeichnen wird die
  // naechste Figur gesucht (WeakMap, kein Feld am Text); danach steht der Text an ihrer Bodenstelle von damals und steigt im Bild
  // senkrecht, wie vorher.
  function kernFloatPunkt(kr,f){
    let an=kernFloatAnker.get(f);
    if(!an){
      let best=null, bd=1e18;
      for(const u of U){ const dx=u.x-f.x, dy=u.y-(f.y+30), q=dx*dx+dy*dy; if(q<bd){ bd=q; best=u; } }
      an={gx:f.x,gy:best?best.y:f.y+30};
      kernFloatAnker.set(f,an);
    }
    const p=kernPunkt(kr,an.gx,an.gy);
    return [p[0], p[1]-kr.koerperHoch-(an.gy-f.y)*kr.fig];
  }

  // ---- Der Boden in der Zwischenflaeche -----------------------------------------------------------------------------
  function kernBodenZeichnen(kr){
    if(kr.gemalt){ tdmBBodenZeichnen(kr); return; }   // P4 (61-10): gemalte Buehne (Atlas), nur mit Stempel arenaKern
    const k=(typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1;
    const pal=KERN_BODEN_TDM[kr.variante]||KERN_BODEN_TDM.basis;
    const texDa=aDa(pal.tex);
    const schluessel=kr.variante+"|"+k.toFixed(3)+"|"+(texDa?1:0);
    if(!kr.boden||kr.bodenSchluessel!==schluessel){
      const off=document.createElement("canvas");
      off.width=Math.round(W*k); off.height=Math.round(H*k);
      kernBodenMalen(kr,off.getContext("2d"),k,pal,texDa);
      kr.boden=off; kr.bodenSchluessel=schluessel;
    }
    ctx.drawImage(kr.boden,0,0,W,H);
  }
  function kernBodenMalen(kr,oc,k,pal,texDa){
    const kt=kr.karte, B=kt.breite, Tf=kt.tiefe, T=kr.T, a=kr.ans;
    const P=(gx,gy)=>kernProjekt(kr,gx,gy);
    oc.setTransform(k,0,0,k,0,0);
    oc.imageSmoothingEnabled=false;
    oc.fillStyle="#06080c"; oc.fillRect(0,0,W,H);
    const flaeche=(pts,farbe)=>{ oc.beginPath(); pts.forEach((p,i)=>{ const s=P(p[0],p[1]); i?oc.lineTo(s[0],s[1]):oc.moveTo(s[0],s[1]); }); oc.closePath(); oc.fillStyle=farbe; oc.fill(); };
    // Tribuene ringsum: dunkler Streifen und Publikum als Punkte (fester Hash, Heimseite orange, Gastseite blau)
    const rd=6;
    flaeche([[-rd,-rd],[B+rd,-rd],[B+rd,Tf+rd],[-rd,Tf+rd]],"#0b0e14");
    for(let i=0;i<650;i++){
      const u=kernHash(i,1,7)*(B+2*rd)-rd, v=kernHash(i,2,7)*(Tf+2*rd)-rd;
      if(u>-1.3&&u<B+1.3&&v>-1.3&&v<Tf+1.3)continue;
      const s=P(u,v); if(s[0]<-8||s[0]>W+8||s[1]<-8||s[1]>H+8)continue;
      const z=kernHash(i,3,7), heim=u<B/2;
      oc.fillStyle=z<0.2?(heim?"rgba(242,160,61,.42)":"rgba(69,176,201,.42)"):"rgba(120,130,150,.2)";
      oc.fillRect(s[0],s[1]-T*0.3,T*0.2,T*0.3);
    }
    // Boden: ein Kachelbild je 2 x 2 Meter in der Bodenebene (deshalb sitzt es in der Raute richtig)
    const ecke=[[0,0],[B,0],[B,Tf],[0,Tf]];
    oc.save();
    oc.beginPath(); ecke.forEach((p,i)=>{ const s=P(p[0],p[1]); i?oc.lineTo(s[0],s[1]):oc.moveTo(s[0],s[1]); }); oc.closePath(); oc.clip();
    oc.save();
    oc.transform(T*a.a,T*a.b,T*a.c,T*a.d,kr.ex,kr.ey);
    if(texDa){
      const im=aBild[pal.tex], tw=im.naturalWidth||32, th=im.naturalHeight||32;
      oc.scale(2/tw,2/th);
      oc.fillStyle=oc.createPattern(im,"repeat"); oc.fillRect(0,0,B*tw/2,Tf*th/2);
      oc.setTransform(k,0,0,k,0,0); oc.transform(T*a.a,T*a.b,T*a.c,T*a.d,kr.ex,kr.ey);
      oc.globalCompositeOperation="multiply"; oc.fillStyle=pal.ton; oc.fillRect(0,0,B,Tf); oc.globalCompositeOperation="source-over";
    }else{
      oc.fillStyle="#463823"; oc.fillRect(0,0,B,Tf);
    }
    oc.restore();
    // Kachelton: jede Kachel um einen festen Wert heller oder dunkler, damit der Boden als Kacheln lesbar wird
    for(let ty=0;ty<Tf;ty++)for(let tx=0;tx<B;tx++){
      const i=ty*B+tx, t=kt.ton[i];
      const dunkel=pal.dunkel+(t===0?0.10:t===1?0.04:t===2?0:-0.05);
      flaeche([[tx,ty],[tx+1,ty],[tx+1,ty+1],[tx,ty+1]],"rgba(8,8,12,"+Math.max(0,dunkel).toFixed(3)+")");
      const art=kt.art[i];
      if(art===1)flaeche([[tx,ty],[tx+1,ty],[tx+1,ty+1],[tx,ty+1]],"rgba(242,160,61,.17)");
      else if(art===2)flaeche([[tx,ty],[tx+1,ty],[tx+1,ty+1],[tx,ty+1]],"rgba(69,176,201,.17)");
      else if(art===3)flaeche([[tx,ty],[tx+1,ty],[tx+1,ty+1],[tx,ty+1]],"rgba(244,230,196,.07)");
      else if(art===4)flaeche([[tx,ty],[tx+1,ty],[tx+1,ty+1],[tx,ty+1]],"rgba(244,230,196,.035)");
    }
    // Fugen: Linien entlang der beiden Bodenachsen
    oc.strokeStyle=pal.fuge; oc.lineWidth=Math.max(1,T*0.03);
    oc.beginPath();
    for(let x=0;x<=B;x++){ const s0=P(x,0), s1=P(x,Tf); oc.moveTo(s0[0],s0[1]); oc.lineTo(s1[0],s1[1]); }
    for(let y=0;y<=Tf;y++){ const s0=P(0,y), s1=P(B,y); oc.moveTo(s0[0],s0[1]); oc.lineTo(s1[0],s1[1]); }
    oc.stroke();
    oc.restore();
    // Seitenlinien, Mittellinie, Anstosskreis, Zonenkanten
    oc.lineWidth=Math.max(1.5,T*0.07);
    const linie=(p,q,farbe)=>{ const s0=P(p[0],p[1]), s1=P(q[0],q[1]); oc.strokeStyle=farbe; oc.beginPath(); oc.moveTo(s0[0],s0[1]); oc.lineTo(s1[0],s1[1]); oc.stroke(); };
    oc.strokeStyle="rgba(244,230,196,.4)"; oc.beginPath(); ecke.forEach((p,i)=>{ const s=P(p[0],p[1]); i?oc.lineTo(s[0],s[1]):oc.moveTo(s[0],s[1]); }); oc.closePath(); oc.stroke();
    linie([B/2-0.04,0],[B/2-0.04,Tf],"rgba(242,160,61,.45)"); linie([B/2+0.04,0],[B/2+0.04,Tf],"rgba(69,176,201,.45)");
    linie([kt.zone,0],[kt.zone,Tf],"rgba(242,160,61,.6)"); linie([B-kt.zone,0],[B-kt.zone,Tf],"rgba(69,176,201,.6)");
    oc.strokeStyle="rgba(244,230,196,.4)"; oc.beginPath();
    for(let i=0;i<=48;i++){ const w=i/48*6.2832, s=P(B/2+Math.cos(w)*kt.kreis,Tf/2+Math.sin(w)*kt.kreis); i?oc.lineTo(s[0],s[1]):oc.moveTo(s[0],s[1]); }
    oc.stroke();
    // Mauer hinten (zwei Seiten), niedrig, mit Lichtern; die vorderen Seiten bleiben offen
    const h=0.56*T*2;
    for(const [p,q,hell] of [[[0,0],[B,0],pal.mauer],[[0,0],[0,Tf],"#10141c"]]){
      const s0=P(p[0],p[1]), s1=P(q[0],q[1]);
      oc.beginPath(); oc.moveTo(s0[0],s0[1]); oc.lineTo(s1[0],s1[1]); oc.lineTo(s1[0],s1[1]-h); oc.lineTo(s0[0],s0[1]-h); oc.closePath(); oc.fillStyle=hell; oc.fill();
      oc.strokeStyle="rgba(244,230,196,.18)"; oc.lineWidth=Math.max(1,T*0.05); oc.beginPath(); oc.moveTo(s0[0],s0[1]-h); oc.lineTo(s1[0],s1[1]-h); oc.stroke();
      for(let i=1;i<9;i++){
        const x=s0[0]+(s1[0]-s0[0])*i/9, y=s0[1]+(s1[1]-s0[1])*i/9-h*0.5;
        const g=oc.createRadialGradient(x,y,1,x,y,h*0.9); g.addColorStop(0,"rgba(255,170,70,.4)"); g.addColorStop(1,"rgba(255,170,70,0)");
        oc.fillStyle=g; oc.fillRect(x-h,y-h,2*h,2*h);
        oc.fillStyle="#ffcf7a"; oc.fillRect(x-T*0.04,y-T*0.06,T*0.08,T*0.16);
      }
    }
  }
