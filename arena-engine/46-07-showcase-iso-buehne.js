  // <hash-aus> SHOWCASE ISO-BUEHNE (Scheibe S1, 18.12.): reine Anzeige, kein rr(), kein Zufall (feste Hashes), kein Feld an Teilnehmer-/Laeuferobjekten (alles in WeakMaps und modulweiten Zustaenden), laeuft nur in draw() und nie im Node-Motor.
  // ==================== SHOWCASE: DIE ISOMETRISCHE BUEHNE (docs/design/showcase-varianten-15-12.md, Variante A, Mockup showcase-varianten-15-12.html) ====================
  // Chris, 13.12.: die Arena ist immer 2D-isometrisch. Dieses Modul zeichnet den Showcase in der Raute des Kerns (61-00: KERN_ANSICHTEN.raute, kernProjekt, blickAusWinkel) mit der Regie des Kerns
  // (61-10-kern-regie: regieNeu/regieSchritt; die Kameraableitung kernRegieKrBauen liegt in 82-04). Es gibt EIN Weltmass: Meter. Die Halle 26 x 16 m, die Buehne 16 x 7,8 m, 0,92 Kacheln erhoeht, der
  // Laufsteg in den Saal, das Jurypult links mit FUENF Plaetzen, der Vorhang mit Stern an der Rueckwand, das Publikum davor, die Kulissengassen links (Heim) und rechts (Gast). Alles andere als die Wertung:
  // Wer wann auftritt, was er zeigt und was die Jury sagt, rechnen die Module 40-17/44-01/46-01 unveraendert; hier wird nur umgerechnet, wo eine Figur im Bild steht.
  //
  // STEMPEL: showcaseIsoAktiv() = Disziplin Showcase und arenaKernAktiv() (seasonState.arenaKern, wie TDM P4). Mit "alt" zeichnen bodenShowcase()/zeichneShowcase() (45-02/46-01) die alte flache Buehne weiter.
  //
  // DOPPELBUEHNE (S2): die Buehne hat schon jetzt zwei Auftrittsplaetze nebeneinander (Heim links, Gast rechts, SC_PLATZ), je mit Teamring und eigenem Lichtkegel; in S1 tritt weiter immer EINER auf
  // (der Aktive), der Platz seines Teams ist hell, der andere dunkel. Die Wartenden stehen in der Gasse ihres Teams (SC_GASSE).
  // ANSCHLUSSSTELLEN fuer S2 (Requisiten, die es noch nicht als Bild gibt, werden nicht gemalt): SC_ANSCHLUSS.
  const SC_W=Object.freeze({NX:26,NY:16,SX0:5,SX1:21,SY0:1.2,SY1:9,ZB:22/48,STEG0:10.6,STEG1:13.4,STEG2:12.4,WH:124/48,TB:104,
    PULT_X0:2.05,PULT_X1:3.05,PULT_H:19/48,JUROR_X:1.3,MITTE:13});
  const SC_JUROREN=Object.freeze([{slug:"sir-percival",y:3.32},{slug:"marzipella",y:4.76},{slug:"glockenfresser",y:6.2},{slug:"knochenrichter",y:7.64},{slug:"the-dark-lady",y:9.08}]);
  const SC_PLATZ=Object.freeze([{x:9.2,y:5.1},{x:16.8,y:5.1}]);   // Auftrittsplatz je Seite (0 Heim links, 1 Gast rechts)
  // Warteplaetze in der Gasse (bis zu sechs je Team): zwei Spalten, drei Reihen
  const SC_GASSE=(seite,i)=>({x:seite===0?5.85+(i%2)*1.35:20.15-(i%2)*1.35, y:2.0+Math.floor(i/2)*1.4});
  // Doppelbuehne: Spalten enger und aussen, damit zwischen Helfern und dem Ensemble-Ring (links bis 7,6 m, rechts ab 18,4 m) mindestens ein Meter bleibt
  // S3 (PM-Sichtung 18.12.): links standen die Helfer in zwei Spalten genau HINTER dem Act (Bildmitte ueber ihm, Knaeuel mit dem Ensemble); jetzt links eine Reihe entlang der linken Buehnenkante (x 5,4, ab y 3,5 nach vorn gestaffelt: im Bild links vom Act, nicht darueber; die hintere Ecke y<3 liegt im Bild genau ueber dem linken Act)
  const SC_GASSE_D=(seite,i)=>seite===0?({x:5.4+Math.floor(i/4)*1.1, y:3.5+(i%4)*1.3}):({x:20.6-(i%2)*1.1, y:1.9+Math.floor(i/2)*1.4});
  // Stellen fuer die Requisiten, die in S2 geliefert werden (nur Lage und Zweck, nichts wird gezeichnet): Winde/Sandsack ueber dem Platz, Nebelmaschine, Zauberkiste, Mikroständer an der Rampe
  const SC_ANSCHLUSS=Object.freeze({
    winde:[[6.2,7.9],[19.8,7.9]], sandsack:[[9.2,5.1],[16.8,5.1]], nebelmaschine:[[13,1.9]], zauberkiste:[[11.6,3.4],[14.4,3.4]], mikroStaender:[[9.2,8.1],[16.8,8.1]]
  });
  // DOPPELBUEHNE (S2): Pendeln des Ensembles hinter dem Act, Lage der Gunst-Plakette an der Rueckwand (Meter in x, Hoehe in Kacheln, y = Abstand zur Wand)
  const SC_DOPPEL=Object.freeze({pendel:0.3,takt:0.45,seiteStart:0.96,seiteMax:2.45,reihe:0.8,luft:0.35});   // Nachbesserung S2: das Ensemble pendelt um +-0,3 rad im hinteren Bogen (Takt rad/s) statt zu kreisen
  // NACHBESSERUNG S2 (18.12., Sichtung): MINDESTABSTAND DER FUSSPUNKTE. Zwei Figuren stehen nie naeher als `ens` (Meter, Ensemble/Helfer untereinander) bzw. `act` (zum Act), bei grossen Figuren mehr:
  // Summe der beiden halben Koerperbreiten plus `puffer`. Die halbe Koerperbreite kommt aus dem gezeichneten Bild (Breite der Frontpose mal Massstab, wie zeichnePixelFigur), nie ueber `rMax`.
  // Die Obergrenze zum Act bleibt SHOWCASE_DOPPEL.ringMax (1,6 m, Kontakt nur bei echter Naehe): das Ensemble stellt sich im Ring genau so weit weg, wie es der Koerper des Acts verlangt, hoechstens 1,6 m.
  const SC_ABST=Object.freeze({ens:1.0,act:0.9,puffer:0.2,rMin:0.2,rMax:0.85,mProEinheit:0.0178});
  const scRadiusSpeicher=new Map();
  function scRadius(u){
    const Z=showcaseZ(u), k=u.n+"|"+Z.toFixed(3);
    if(scRadiusSpeicher.has(k))return scRadiusSpeicher.get(k);
    let breiteE=36*Z, gemessen=false;
    try{
      const pz=typeof pixelFigurBereit==="function"?pixelFigurBereit(u.n):null, g=pz&&pixelGrundBild(pz);
      if(g&&g.mass&&g.mass.breite>0){ const s=Math.max(0.3,Math.min(1.8,Math.min(PIXEL_HOEHE*Z/g.mass.hoehe,PIXEL_BREITE_MAX*Z/Math.max(1,g.mass.breite)))); breiteE=g.mass.breite*s; gemessen=true; }
    }catch(e){}
    const r=Math.max(SC_ABST.rMin,Math.min(SC_ABST.rMax,breiteE*SC_ABST.mProEinheit*0.5));
    if(gemessen)scRadiusSpeicher.set(k,r);   // ungemessene (Bild laedt noch) nicht merken
    return r;
  }
  // zum Act nie mehr als die Naehe-Grenze (1,6 m, Kontakt nur bei echter Naehe) abzueglich 2 cm: bei zwei sehr breiten Figuren hat die Naehe-Regel Vorrang vor der Koerperbreite
  const scMinAbst=(a,b,mitAct)=>{ const m=Math.max(mitAct?SC_ABST.act:SC_ABST.ens,scRadius(a)+scRadius(b)+SC_ABST.puffer); return mitAct?Math.min(m,SHOWCASE_DOPPEL.ringMax-0.02):m; };
  // Ringradius eines Ensemble-Mitglieds um seinen Act: der Grundring, bei grossen Figuren weiter weg, nie ueber die Naehe-Grenze
  // S3 (Chris 18.12., "man sieht die Spieler schlecht, wenn die so nah beieinander sind"): Ring weiter (Grundring 2,2 m, zweite Reihe +0,8 m), bei breiten Figuren weiter weg, nie ueber ringMax (3,4 m)
  const scRingR=(act,u)=>Math.max(SHOWCASE_DOPPEL.ringR,Math.min(SHOWCASE_DOPPEL.ringMax-SC_DOPPEL.reihe,scMinAbst(act,u,true)+SC_DOPPEL.luft));
  // Plaetze des Ensembles NEBEN dem Act (Bildschirm links und rechts, nicht davor und nicht genau dahinter, wo eine Figur den Act verdeckt): je Seite von hinten nach aussen, jeder Platz so weit vom
  // Vorgaenger, wie beide gezeichneten Koerperbreiten verlangen (scRadius, Bildbreite), jede zweite Figur in der zweiten Reihe (+reihe). Die aeussere Gruppe ist die groessere und liegt vom Gegner weg.
  // Rueckgabe je Figur {w (Winkel zu `hinten`), R} oder null, wenn die Plaetze nicht in den Halbring passen (dann gleichmaessiger Vollring).
  function scEnsemblePlaetze(pl,act,ens,side,hinten){
    const nE=ens.length, nAussen=Math.ceil(nE/2), vz=side===0?-1:1, aussen=vz<0?ens.slice(0,nAussen).reverse():ens.slice(nE-nAussen).reverse(), innen=vz<0?ens.slice(nAussen):ens.slice(0,nE-nAussen), erg=new Map();
    let ok=true;
    const gruppe=(liste,v)=>{
      let prev=null;
      liste.forEach((u,i)=>{
        const R=(act?scRingR(act,u):SHOWCASE_DOPPEL.ringR)+(i%2?SC_DOPPEL.reihe:0);
        let w=SC_DOPPEL.seiteStart;
        if(prev){
          const sep=Math.max(SC_ABST.ens,scRadius(prev.u)+scRadius(u)+SC_ABST.puffer+SC_DOPPEL.luft*0.5), px=pl.x+Math.cos(hinten+v*prev.w)*prev.R, py=pl.y+Math.sin(hinten+v*prev.w)*prev.R;
          w=prev.w;
          for(let g=0;g<400&&w<SC_DOPPEL.seiteMax+0.5;g++){ if(Math.hypot(pl.x+Math.cos(hinten+v*w)*R-px,pl.y+Math.sin(hinten+v*w)*R-py)>=sep)break; w+=0.02; }
        }
        if(w>SC_DOPPEL.seiteMax)ok=false;
        prev={u,w,R}; erg.set(u,{w:v*w,R,zweite:!!(i%2)});
      });
    };
    gruppe(aussen,vz); gruppe(innen,-vz);
    return ok?erg:null;
  }
  const SC_GUNST=Object.freeze({x0:7.4,x1:18.6,y:0.55,z0:0.85,z1:1.92});
  const scDoppel=()=>typeof showcaseDoppelAktiv==="function"&&showcaseDoppelAktiv();
  const SC_DATEIEN=Object.freeze({
    boden:"../sprites/arena/boden_pflaster.png", stein:"../sprites/arena/boden_stein.png",
    pub_sa:"../sprites/arena/publikum/himmel/bank_sitz.png", pub_sb:"../sprites/arena/publikum/himmel/bank_sitz.png", pub_ja:"../sprites/arena/publikum/himmel/bank_jubel.png", pub_jb:"../sprites/arena/publikum/himmel/bank_jubel.png",
    fans:"../sprites/welten/zf-requisiten/wuestenpfad/zuschauer.png", zus_a:"../sprites/welten/hoelle/zuschauer_a.png", zus_b:"../sprites/welten/hoelle/zuschauer_b.png",
    fackel:"../sprites/arena/fackel.png", ziel:"../sprites/arena/showcase/showcase-zielscheibe.png", fels:"../sprites/arena/showcase/showcase-felsbrocken.png",
    sandsack:"../sprites/arena/showcase/showcase-sandsack.png", tomate:"../sprites/arena/showcase/showcase-tomate.png", unterhose:"../sprites/arena/showcase/showcase-unterhose.png"});
  const scSt={map:Object.create(null),gesamt:0,fertig:0,gestartet:false,bake:null,bakeSchluessel:null,basis:null,basisSchluessel:null,dunkel:Object.create(null),fuss:Object.create(null),juror:Object.create(null),
    pos:new WeakMap(),letzteT:null,applausBis:-1,applausStaerke:0,ringSeit:-1,aktuellMerk:new WeakMap(),qa:null};
  let scAnsichtQa=null;   // "flach" = die alte Buehne (nur Sichtpruefung)
  // Regie-Zustand (eine Kamera fuer das Hauptbild)
  const scRegie={z:null,kam:null,uhrLetzte:null,abgeleitet:null,schluessel:""};

  function showcaseIsoAktiv(){
    return disc==="showcase"&&scAnsichtQa!=="flach"&&typeof arenaKernAktiv==="function"&&arenaKernAktiv()&&typeof KERN_ANSICHTEN!=="undefined";
  }
  const scK=(v,a,b)=>v<a?a:v>b?b:v;
  const scH=(a,b,c)=>kernHash(a,b,c);   // fester Hash, kein Zufall
  function scBilderStart(){
    if(scSt.gestartet)return; scSt.gestartet=true;
    for(const n of Object.keys(SC_DATEIEN)){
      const im=engineBild(SC_DATEIEN[n]); scSt.map[n]=im; scSt.gesamt++;
      const fertig=()=>{ scSt.fertig++; scSt.bake=null; scSt.bakeSchluessel=null; if(scSt.fertig>=scSt.gesamt){ try{ if(!running)draw(); }catch(e){} } };
      im.addEventListener("load",fertig); im.addEventListener("error",fertig);
    }
  }
  const scBild=(n)=>{ const im=scSt.map[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };
  // abgedunkelte Kopie (hintere Reihen sind dunkler)
  function scDunkel(n,f){
    const k=n+"|"+f; if(scSt.dunkel[k])return scSt.dunkel[k];
    const im=scBild(n); if(!im)return null;
    const c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
    const g=c.getContext("2d"); g.drawImage(im,0,0); g.globalCompositeOperation="source-atop"; g.fillStyle="rgba(10,4,8,"+f+")"; g.fillRect(0,0,c.width,c.height);
    return (scSt.dunkel[k]=c);
  }
  // Fusslinie (unterste deckende Zeile) eines Bildes in Bildpunkten, einmal gemessen; ohne lesbare Pixel 0,86 der Hoehe
  function scFussZeile(n,im){
    if(n in scSt.fuss)return scSt.fuss[n];
    let r=Math.round(im.naturalHeight*0.86);
    try{
      const c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
      const g=c.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0);
      const d=g.getImageData(0,0,c.width,c.height).data; let b=-1;
      for(let y=c.height-1;y>=0&&b<0;y--)for(let x=0;x<c.width;x++){ if(d[(y*c.width+x)*4+3]>40){ b=y; break; } }
      if(b>=0)r=b+1;
    }catch(e){}
    return (scSt.fuss[n]=r);
  }
  function scJurorBild(slug){
    if(scSt.juror[slug])return scSt.juror[slug];
    const im=engineBild("../sprites/figuren/"+slug+"/south-east.png");
    im.addEventListener("load",()=>{ try{ if(!running)draw(); }catch(e){} });
    return (scSt.juror[slug]=im);
  }
  const scRgba=(farbe,a)=>{
    const m=/^#([0-9a-f]{6})$/i.exec(String(farbe||"").trim());
    if(!m)return farbe||"rgba(255,255,255,"+a+")";
    const v=parseInt(m[1],16); return "rgba("+(v>>16)+","+((v>>8)&255)+","+(v&255)+","+a+")";
  };

  // ---------------- die Halle, einmal gebacken (Welt in Meter, Hoehen in Kacheln) -----------------
  // Aufbau wie baueHalle() im Mockup: Boden aus Pflaster mit rotem Gang, zwei Steinwaende, Vorhang mit Stern, Buehne mit Rampenlicht und Planken, Laufsteg. Dazu Teamfarben:
  // Banner neben dem Vorhang, farbige Streifen an der Buehnenkante, Gassen und Plaetze mit Teamring.
  function scBacken(farben,kurz){
    const S=SC_W, TB=S.TB, AX0=S.NY*TB/2, AY0=(S.WH+0.15)*TB;
    const AW=Math.ceil((S.NX+S.NY)*TB/2), AH=Math.ceil(AY0+(S.NX+S.NY)*TB/4+0.2*TB);
    const cvn=document.createElement("canvas"); cvn.width=AW; cvn.height=AH;
    const g=cvn.getContext("2d"); g.imageSmoothingEnabled=false;
    const pt=(x,y,z)=>[AX0+(x-y)*TB/2, AY0+(x+y)*TB/4-(z||0)*TB];
    const fl=(zz,f)=>{ g.save(); g.setTransform(TB/2,TB/4,-TB/2,TB/4,AX0,AY0-(zz||0)*TB); f(); g.restore(); };
    const wand=(seite,f)=>{ g.save(); if(seite===0)g.setTransform(TB/2,TB/4,0,-TB,AX0,AY0); else g.setTransform(-TB/2,TB/4,0,-TB,AX0,AY0); f(); g.restore(); };
    const pg=(pts,fill,stroke,lw)=>{ g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1; g.stroke(); } };
    const boden=scBild("boden"), stein=scBild("stein");
    const px=(p)=>p/48;   // Hoehen des Mockups (Bildpunkte bei Kachel 48) in Kacheln
    // ---- Boden ----
    fl(0,()=>{
      if(boden){ g.save(); g.scale(2/boden.naturalWidth,2/boden.naturalHeight); g.fillStyle=g.createPattern(boden,"repeat"); g.fillRect(0,0,S.NX*boden.naturalWidth/2,S.NY*boden.naturalHeight/2); g.restore(); }
      else{ g.fillStyle="#4a3a2e"; g.fillRect(0,0,S.NX,S.NY); }
      g.fillStyle="rgba(44,14,10,.55)"; g.fillRect(0,0,S.NX,S.NY);
      // Teamteppiche vor der Buehne (Heim links, Gast rechts), sehr dezent
      g.fillStyle=scRgba(farben[0],0.10); g.fillRect(2,S.SY1+1.2,S.MITTE-2.4,S.NY-S.SY1-1.2-0.4);
      g.fillStyle=scRgba(farben[1],0.10); g.fillRect(S.MITTE+0.4,S.SY1+1.2,S.NX-2-S.MITTE-0.4,S.NY-S.SY1-1.2-0.4);
      // roter Gang vom Laufsteg zur Tuer
      g.fillStyle="rgba(110,18,28,.95)"; g.fillRect(S.STEG0+0.15,S.SY1,S.STEG1-S.STEG0-0.3,S.NY-S.SY1);
      g.strokeStyle="#d9a94a"; g.lineWidth=0.1; g.strokeRect(S.STEG0+0.15,S.SY1,S.STEG1-S.STEG0-0.3,S.NY-S.SY1);
      for(const [x0,y0,x1,y1,d] of [[0,0,S.NX,3,0],[0,0,3,S.NY,1],[0,S.NY-2,S.NX,S.NY,2],[S.NX-2,0,S.NX,S.NY,3]]){
        const gr=d===0?g.createLinearGradient(0,y0,0,y1):d===1?g.createLinearGradient(x0,0,x1,0):d===2?g.createLinearGradient(0,y1,0,y0):g.createLinearGradient(x1,0,x0,0);
        gr.addColorStop(0,"rgba(0,0,0,.5)"); gr.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=gr; g.fillRect(x0,y0,x1-x0,y1-y0);
      }
    });
    // ---- Waende ----
    const WH=S.WH;
    const stBild=(n)=>{ if(stein){ g.save(); g.scale(2/stein.naturalWidth,1/stein.naturalHeight); g.fillStyle=g.createPattern(stein,"repeat"); g.fillRect(0,0,n*stein.naturalWidth/2,WH*stein.naturalHeight); g.restore(); } else { g.fillStyle="#3a2a20"; g.fillRect(0,0,n,WH); } };
    // Rueckwand (y = 0): Stein, Balken, Vorhang, Stern, Banner der Teams
    wand(0,()=>{
      stBild(S.NX); g.fillStyle="rgba(30,12,8,.66)"; g.fillRect(0,0,S.NX,WH);
      g.fillStyle="#3a2314"; g.fillRect(0,0,S.NX,px(24)); g.fillStyle="#5b3a20"; g.fillRect(0,px(22),S.NX,px(3)); g.fillStyle="#2a1a10"; g.fillRect(0,WH-px(6),S.NX,px(6));
      const c0=S.SX0-0.5, c1=S.SX1+0.5, top=WH-px(8);
      g.fillStyle="#4a0c18"; g.fillRect(c0,S.ZB-px(2),c1-c0,top-S.ZB+px(2));
      for(let m=c0,i=0;m<c1;m+=0.5,i++){ g.fillStyle=i%2?"rgba(0,0,0,.26)":"rgba(255,110,110,.07)"; g.fillRect(m,S.ZB-px(2),0.5,top-S.ZB+px(2)); }
      g.fillStyle="#6e1424"; g.fillRect(c0,top-px(30),c1-c0,px(30)); g.fillStyle="#d9a94a"; g.fillRect(c0,top-px(31),c1-c0,px(3));
      for(let m=c0;m<c1;m+=0.4){ g.fillStyle="#d9a94a"; g.fillRect(m,top-px(38),0.12,px(8)); g.fillStyle="#f0c35a"; g.fillRect(m+0.05,top-px(41),0.1,px(4)); }
      const cx=(S.SX0+S.SX1)/2, cy=px(62); g.fillStyle="#f0c35a"; g.beginPath();
      for(let k=0;k<10;k++){ const a=-Math.PI/2+k*Math.PI/5, r=k%2?6:15; const ux=cx+Math.cos(a)*r*0.0875*1.4, vy=cy-Math.sin(a)*r/48; k?g.lineTo(ux,vy):g.moveTo(ux,vy); }
      g.closePath(); g.fill(); g.strokeStyle="#a7792a"; g.lineWidth=0.04; g.stroke();
      g.fillStyle="#1a1008"; g.fillRect(c0-0.12,S.ZB-px(2),0.12,top-S.ZB+px(2)); g.fillRect(c1,S.ZB-px(2),0.12,top-S.ZB+px(2));
      // Banner der Teams links und rechts neben dem Vorhang
      const banner=(m,farbe,text)=>{
        g.fillStyle="#2a1a10"; g.fillRect(m-0.1,px(34),1.6,px(3));
        g.fillStyle=farbe; g.fillRect(m,px(36),1.4,px(60)); g.beginPath(); g.moveTo(m,px(96)); g.lineTo(m+0.7,px(110)); g.lineTo(m+1.4,px(96)); g.fill();
        g.fillStyle="rgba(0,0,0,.22)"; g.fillRect(m+1.05,px(36),0.35,px(60));
        g.save(); g.translate(m+0.7,px(70)); g.scale(1,0.5); g.fillStyle="rgba(255,248,226,.95)"; g.font="700 0.62px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(text,0,0); g.restore();
      };
      banner(2.3,farben[0],kurz[0]); banner(S.NX-3.7,farben[1],kurz[1]);
    });
    // linke Seitenwand (x = 0): Stein, Balken, warme Fenster
    wand(1,()=>{
      stBild(S.NY); g.fillStyle="rgba(30,12,8,.66)"; g.fillRect(0,0,S.NY,WH);
      g.fillStyle="#3a2314"; g.fillRect(0,0,S.NY,px(24)); g.fillStyle="#5b3a20"; g.fillRect(0,px(22),S.NY,px(3)); g.fillStyle="#2a1a10"; g.fillRect(0,WH-px(6),S.NY,px(6));
      for(let m=2;m<S.NY-1;m+=4.2){
        g.fillStyle="#1a0f09"; g.fillRect(m-1.1,px(50),2.8,px(58)); g.fillStyle="rgba(255,196,110,.82)"; g.fillRect(m-0.9,px(53),2.4,px(52));
        g.fillStyle="#2a1a10"; g.fillRect(m+0.25,px(53),0.18,px(52)); g.fillRect(m-0.9,px(78),2.4,px(3));
      }
    });
    g.save(); g.strokeStyle="rgba(0,0,0,.6)"; g.lineWidth=3; g.beginPath(); const e0=pt(0,0,0), e1=pt(S.NX,0,0), e2=pt(0,S.NY,0); g.moveTo(e0[0],e0[1]); g.lineTo(e1[0],e1[1]); g.moveTo(e0[0],e0[1]); g.lineTo(e2[0],e2[1]); g.stroke(); g.restore();
    // ---- Buehne: Seitenflaechen, Rampenlicht, Planken, Teamstreifen, Gassen, Plaetze ----
    pg([pt(S.SX0,S.SY1,S.ZB),pt(S.SX1,S.SY1,S.ZB),pt(S.SX1,S.SY1,0),pt(S.SX0,S.SY1,0)],"#4a2c18");
    pg([pt(S.SX1,S.SY0,S.ZB),pt(S.SX1,S.SY1,S.ZB),pt(S.SX1,S.SY1,0),pt(S.SX1,S.SY0,0)],"#34200f");
    // Teamfarbe an der Buehnenkante: ein Streifen je Haelfte
    pg([pt(S.SX0,S.SY1,S.ZB-px(5)),pt(S.MITTE-0.1,S.SY1,S.ZB-px(5)),pt(S.MITTE-0.1,S.SY1,S.ZB-px(9)),pt(S.SX0,S.SY1,S.ZB-px(9))],scRgba(farben[0],0.95));
    pg([pt(S.MITTE+0.1,S.SY1,S.ZB-px(5)),pt(S.SX1,S.SY1,S.ZB-px(5)),pt(S.SX1,S.SY1,S.ZB-px(9)),pt(S.MITTE+0.1,S.SY1,S.ZB-px(9))],scRgba(farben[1],0.95));
    for(let x=S.SX0+0.5;x<S.SX1;x+=0.9){ const p=pt(x,S.SY1,S.ZB-px(4)); const gr=g.createRadialGradient(p[0],p[1],0,p[0],p[1],TB*0.2); gr.addColorStop(0,"rgba(255,226,150,.9)"); gr.addColorStop(1,"rgba(255,226,150,0)"); g.fillStyle=gr; g.fillRect(p[0]-TB*0.2,p[1]-TB*0.2,TB*0.4,TB*0.4); g.fillStyle="#fff1c4"; g.fillRect(p[0]-2,p[1]-2,4,4); }
    fl(S.ZB,()=>{
      g.fillStyle="#8a5a30"; g.fillRect(S.SX0,S.SY0,S.SX1-S.SX0,S.SY1-S.SY0);
      for(let y=S.SY0,i=0;y<S.SY1;y+=0.45,i++){
        g.fillStyle="rgba(0,0,0,.24)"; g.fillRect(S.SX0,y,S.SX1-S.SX0,0.04); g.fillStyle="rgba(255,220,160,.07)"; g.fillRect(S.SX0,y+0.07,S.SX1-S.SX0,0.1);
        for(let x=S.SX0+scH(i,2,3)*2;x<S.SX1;x+=2.2+scH(i,x|0,4)*1.4){ g.fillStyle="rgba(0,0,0,.22)"; g.fillRect(x,y,0.04,0.45); }
      }
      // Teamhaelften der Buehne (sehr zurueckhaltend)
      g.fillStyle=scRgba(farben[0],0.07); g.fillRect(S.SX0,S.SY0,S.MITTE-S.SX0,S.SY1-S.SY0); g.fillStyle=scRgba(farben[1],0.07); g.fillRect(S.MITTE,S.SY0,S.SX1-S.MITTE,S.SY1-S.SY0);
      // Kulissengassen: dunkler Boden, Teamkante, Teamkuerzel
      for(const s of [0,1]){
        const x0=s===0?S.SX0:S.SX1-2.6, x1=s===0?S.SX0+2.6:S.SX1;
        g.fillStyle="rgba(0,0,0,.38)"; g.fillRect(x0,S.SY0,x1-x0,4.4);
        g.fillStyle=scRgba(farben[s],0.85); g.fillRect(s===0?x1-0.07:x0,S.SY0,0.07,4.4);
        g.fillStyle=scRgba(farben[s],0.5); g.fillRect(x0,S.SY0+4.4,x1-x0,0.06);
        g.save(); g.translate((x0+x1)/2,S.SY0+4.0); g.fillStyle=scRgba(farben[s],0.55); g.font="700 0.7px 'RaniraSeason',Georgia,serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(kurz[s],0,0); g.restore();
      }
      // Auftrittsplaetze: Ring in Teamfarbe
      for(const s of [0,1]){ const p=SC_PLATZ[s]; g.strokeStyle=scRgba(farben[s],0.75); g.lineWidth=0.09; g.beginPath(); g.ellipse(p.x,p.y,1.55,1.55,0,0,6.2832); g.stroke(); g.strokeStyle=scRgba(farben[s],0.3); g.lineWidth=0.05; g.beginPath(); g.ellipse(p.x,p.y,1.95,1.95,0,0,6.2832); g.stroke(); }
      g.strokeStyle="#d9a94a"; g.lineWidth=0.12; g.strokeRect(S.SX0,S.SY0,S.SX1-S.SX0,S.SY1-S.SY0);
      const gr=g.createLinearGradient(0,S.SY1,0,S.SY1-2); gr.addColorStop(0,"rgba(255,230,160,.28)"); gr.addColorStop(1,"rgba(255,230,160,0)"); g.fillStyle=gr; g.fillRect(S.SX0,S.SY1-2,S.SX1-S.SX0,2);
    });
    // ---- Laufsteg ----
    pg([pt(S.STEG0,S.STEG2,S.ZB),pt(S.STEG1,S.STEG2,S.ZB),pt(S.STEG1,S.STEG2,0),pt(S.STEG0,S.STEG2,0)],"#4a2c18");
    pg([pt(S.STEG1,S.SY1,S.ZB),pt(S.STEG1,S.STEG2,S.ZB),pt(S.STEG1,S.STEG2,0),pt(S.STEG1,S.SY1,0)],"#34200f");
    fl(S.ZB,()=>{
      g.fillStyle="#8a5a30"; g.fillRect(S.STEG0,S.SY1,S.STEG1-S.STEG0,S.STEG2-S.SY1);
      g.fillStyle="rgba(110,18,28,.95)"; g.fillRect(S.STEG0+0.2,S.SY1,S.STEG1-S.STEG0-0.4,S.STEG2-S.SY1);
      g.strokeStyle="#d9a94a"; g.lineWidth=0.1; g.strokeRect(S.STEG0,S.SY1,S.STEG1-S.STEG0,S.STEG2-S.SY1);
    });
    return {cv:cvn,AX0,AY0,AW,AH,TB};
  }

  // ---------------- die Kamera: Totale und Regie ----------------
  function scBasis(){
    const s=W+"x"+H;
    if(scSt.basis&&scSt.basisSchluessel===s)return scSt.basis;
    const ans=KERN_ANSICHTEN.raute, S=SC_W, T=Math.min(56,W*0.0452);
    // Anker: die Mitte der Buehnenflaeche (13 | 5,6) liegt in der Bildmitte, etwas ueber der Mitte, damit der Saal unten noch sichtbar ist
    const gx=S.MITTE, gy=5.8;
    const ex=W/2-T*(ans.a*gx+ans.c*gy), ey=H*0.5+S.ZB*T-T*(ans.b*gx+ans.d*gy);
    const kr={ans,disc:"showcase",T,ex,ey,mx:1,my:1,m:[T*ans.a,T*ans.b,T*ans.c,T*ans.d,ex,ey],koerperHoch:19,fig:T*0.0178,mass:Math.max(0.35,T*0.021),
      ringRx:ans.ringRx*0.5*T,ringRy:ans.ringRy*0.5*T,variante:"basis",gemalt:true,karte:null,boden:null,bodenSchluessel:null,zoom:1};
    scSt.basis=kr; scSt.basisSchluessel=s; scRegie.abgeleitet=null;
    return kr;
  }
  // Bodenpunkt (Meter, Hoehe in Kacheln) -> Bild
  function scP(kr,x,y,z){ const p=kernProjekt(kr,x,y); p[1]-=(z||0)*kr.T; return p; }

  // Ereignisse fuer die Regie: aus der (schon gerechneten) Auftrittsfolge, nur zum Planen der Kamera. Zeiten in Sekunden der Buehnenuhr.
  function scRegieEreignisse(art){
    const ev=[], dauer=art.rundenDauer||1, rest=Math.max(0,buehneAkt||0);
    let hoechste=0; for(const u of TEILNEHMER)if(u.runden)for(const r of u.runden)if(r&&r.punkte>hoechste)hoechste=r.punkte;
    const NB=bnBlockN(art), zaehl=new Map();
    let pause=0;
    for(let i=buehneZeiger;i<buehneQueue.length&&ev.length<36;i++){
      const u=buehneQueue[i]; if(!u||!u.runden)continue;
      if(i>buehneZeiger&&buehneBlockGrenzen&&buehneBlockGrenzen.has(i))pause+=BUEHNE_BLOCK_PAUSE;
      const k=zaehl.get(u)||0; zaehl.set(u,k+1);
      const idx=(u.aktuell+1)+k, r=u.runden[idx];
      const zeit=buehneT+rest+(i-buehneZeiger)*dauer+pause;
      const platz=SC_PLATZ[u.side===1?1:0], name=u.n;
      if(i===buehneZeiger||buehneQueue[i-1]!==u){
        ev.push({id:"a"+i,zeit,ort:{gx:platz.x+(u.side===1?0:-2.4),gy:5.4,figuren:null},wichtigkeit:5,etiketten:["entscheidung"],text:name+" betritt die Bühne",grund:name+" auftritt",ortName:"Bühne"});
      }
      if(r){
        if(r.ereignis===art.failWort)ev.push({id:"f"+i,zeit,ort:{gx:platz.x,gy:platz.y,figuren:null},wichtigkeit:4,etiketten:["foul"],text:"Buzzer bei "+name,grund:"die Jury buzzert",ortName:"Bühne"});
        else if(hoechste>0&&r.punkte>=hoechste)ev.push({id:"h"+i,zeit,ort:{gx:platz.x,gy:platz.y,figuren:null},wichtigkeit:7,etiketten:["entscheidung"],text:"Höhepunkt bei "+name,grund:"der stärkste Durchgang des Abends fällt",ortName:"Bühne"});
        if(((idx%NB)===NB-1)||idx+1>=u.runden.length)ev.push({id:"u"+i,zeit:zeit+0.4,ort:{gx:3.2,gy:6.2,figuren:null},wichtigkeit:6,etiketten:["entscheidung"],text:"Urteil der Jury",grund:"die Jury entscheidet",ortName:"Jurypult"});
      }
    }
    return ev;
  }
  function scRegieKamera(basis,art){
    const dtu=scRegie.uhrLetzte==null?0:scK(buehneT-scRegie.uhrLetzte,0,0.25); scRegie.uhrLetzte=buehneT;
    if(!scRegie.z)scRegie.z=regieNeu(buehneT);
    if(typeof kernRegieKrBauen!=="function"||typeof regieSchritt!=="function")return basis;
    if(done){ scRegie.z=regieNeu(buehneT); scRegie.kam=null; return basis; }
    const f=(zoom)=>Math.min(0.5*W*0.99/(basis.T*zoom*0.7071),0.5*H*0.99/(basis.T*zoom*0.3536))*0.85;
    const sicht={mittel:f(REGIE_NAEHEN.mittel.zoom),nah:f(REGIE_NAEHEN.nah.zoom)};
    const evAll=scRegieEreignisse(art);
    scRegie.z=regieSchritt(scRegie.z,{uhr:buehneT,ereignisse:evAll,sicht,ende:{knapp:false,voraus:false},frei:null});
    const k=scRegie.z.kamera, zoom=REGIE_NAEHEN[k.naehe].zoom;
    if(k.naehe==="weit"){ scRegie.kam=null; return basis; }
    const tg=k.ziel; if(!tg)return basis;
    let tgx=tg.gx, tgy=tg.gy;
    // ein stehengebliebener Schnitt auf dem Platz der anderen Seite: dem aktiven Auftritt folgen, damit er nie aus dem Bild faellt
    const akt=showcaseAktiver();
    if(akt&&tgy>3.8&&tgy<6.6){ const eigen=SC_PLATZ[akt.side===1?1:0], fremd=SC_PLATZ[akt.side===1?0:1]; if(Math.abs(tgx-fremd.x)<2.6&&Math.abs(tgx-eigen.x)>2.6){ tgx=eigen.x; tgy=eigen.y; } }
    const gx0=scK(tgx,2,24), gy0=scK(tgy,1.5,11);
    const seit=scRegie.z.aktuell.seit, schnitt=scRegie.z.aktuell.art==="schnitt";
    if(!scRegie.kam||scRegie.kam.naehe!==k.naehe||(schnitt&&scRegie.kam.seit!==seit)){ scRegie.kam={naehe:k.naehe,gx:gx0,gy:gy0,seit}; }
    else{ const a=1-Math.exp(-dtu*4.5); scRegie.kam.gx+=(gx0-scRegie.kam.gx)*a; scRegie.kam.gy+=(gy0-scRegie.kam.gy)*a; }
    // die Buehnenflaeche liegt ZB Kacheln hoch: den Bodenpunkt entsprechend tiefer ansetzen, damit die Figuren in der Bildmitte stehen
    const zT=basis.T*zoom;
    scRegie.abgeleitet=kernRegieKrBauen(basis,zoom,scRegie.kam.gx,scRegie.kam.gy,W/2,H*(zoom>=3?0.60:0.48)+SC_W.ZB*zT,scRegie.abgeleitet);
    return scRegie.abgeleitet;
  }

  // Bei Stoss, Gerangel und Duell haelt die Kamera kurz drauf (Ort aus der Rechnung), danach gleitet sie zur Regie zurueck.
  const scDsKam={mix:0,x:13,y:5,abg:null};
  function scDsKamera(basis,kr,rg,dt){
    const z=!done&&scDsBlickziel(rg);
    if(z){ if(scDsKam.mix<0.05){ scDsKam.x=z.x; scDsKam.y=z.y; } const a=1-Math.exp(-dt*5); scDsKam.x+=(z.x-scDsKam.x)*a; scDsKam.y+=(z.y-scDsKam.y)*a; }
    scDsKam.mix=scK(scDsKam.mix+(z?dt*2.4:-dt*1.4),0,1);
    if(scDsKam.mix<=0||typeof kernRegieKrBauen!=="function")return kr;
    const m=scDsKam.mix*scDsKam.mix*(3-2*scDsKam.mix), von=(kr.zoom||1), ziel=2.1, zoom=von+(Math.max(von,ziel)-von)*m;
    // Mitte des Bilds von der Regie zum Streit mischen
    const det=kr.m[0]*kr.m[3]-kr.m[2]*kr.m[1], px=W/2-kr.m[4], py=H*0.56+SC_W.ZB*kr.T-kr.m[5];
    const gx=det?(px*kr.m[3]-py*kr.m[2])/det:13, gy=det?(py*kr.m[0]-px*kr.m[1])/det:5;
    scDsKam.abg=kernRegieKrBauen(basis,zoom,gx+(scDsKam.x-gx)*m,gy+(scDsKam.y-gy)*m,W/2,H*0.56+SC_W.ZB*basis.T*zoom,scDsKam.abg);
    return scDsKam.abg;
  }

  // ---------------- Figuren ----------------
  // Bildrichtung aus einem Bodenvektor (dx,dy in Metern) ueber die Raute: Bildschirmrichtung fuer blickAusWinkel
  const scBildRichtung=(kr,dx,dy)=>[kr.ans.a*dx+kr.ans.c*dy, kr.ans.b*dx+kr.ans.d*dy];
  // `hind` (Doppelbuehne): die Acts als Hindernisse {x,y,r,ra}: `r` ist die Sperrzone um den Act (Mindestabstand), `ra` der Aussenrand seines Ensemble-Rings. Das Ensemble betritt und verlaesst den Ring nur RADIAL
  // von aussen (Zwischenziel auf dem Aussenrand im Winkel des Ziels bzw. der eigenen Lage), und wer sonst quer durch Ring oder Sperrzone laufen muesste, geht um die Scheibe herum (Umweg-Punkt). So klemmt keine Figur
  // zwischen Act und Ring fest, und zwei Wege kreuzen sich nur selten (die Reste faengt scAbstandHalten ab).
  function scFigurPos(u,ziel,dt,hind){
    let p=scSt.pos.get(u);
    if(!p){ p={x:ziel.x,y:ziel.y,vx:0,vy:0,bewegt:false}; scSt.pos.set(u,p); return p; }
    const dx=ziel.x-p.x, dy=ziel.y-p.y, d=Math.hypot(dx,dy);
    // Doppelbuehne: das Ensemble pendelt langsam hinter seinem Act; ist es angekommen, geht es auf dem wandernden Bogenpunkt mit (Laufrichtung = Tangente)
    if(ziel.umlauf&&d<0.4&&dt>0){ p.x=ziel.x; p.y=ziel.y; p.vx=ziel.tx; p.vy=ziel.ty; p.bewegt=true; return p; }
    if(dt>0&&d>0.03){
      let zx=ziel.x, zy=ziel.y, mitRing=true;
      if(hind)for(const o of hind){
        const pdx=p.x-o.x, pdy=p.y-o.y, pd=Math.hypot(pdx,pdy), tdx=ziel.x-o.x, tdy=ziel.y-o.y, td=Math.hypot(tdx,tdy), pIn=pd<o.ra-0.05, tIn=td<o.ra-0.05;
        if(!pIn&&tIn&&td>0.01){ const sx=o.x+tdx/td*(o.ra+0.05), sy=o.y+tdy/td*(o.ra+0.05); if(Math.hypot(sx-p.x,sy-p.y)>0.25){ zx=sx; zy=sy; } mitRing=false; break; }
        if(pIn&&!tIn&&pd>0.01){ zx=o.x+pdx/pd*(o.ra+0.05); zy=o.y+pdy/pd*(o.ra+0.05); mitRing=false; break; }
        if(pIn&&tIn)mitRing=false;
      }
      let ex=zx-p.x, ey=zy-p.y, ed=Math.hypot(ex,ey)||1, mx=ex, my=ey, md=ed;
      if(hind)for(const o of hind){
        const rr=(mitRing?o.ra:o.r);
        const t=((o.x-p.x)*ex+(o.y-p.y)*ey)/ed; if(t<=0||t>=ed)continue;
        const cx=p.x+ex/ed*t, cy=p.y+ey/ed*t, hx=cx-o.x, hy=cy-o.y, h=Math.hypot(hx,hy); if(h>=rr)continue;
        const nx=h>0.05?hx/h:-ey/ed, ny=h>0.05?hy/h:ex/ed, wx=o.x+nx*(rr+0.12), wy=o.y+ny*(rr+0.12);
        mx=wx-p.x; my=wy-p.y; md=Math.hypot(mx,my)||1; break;
      }
      const v=Math.min(md,Math.max(1.2,Math.min(5.2,d*3.2))*dt);
      p.x+=mx/md*v; p.y+=my/md*v; p.vx=mx/md; p.vy=my/md; p.bewegt=d-v>0.06||v>0.02;
    }else if(d<=0.03){ p.bewegt=false; }
    else{ p.bewegt=p.bewegt&&d>0.06; }
    return p;
  }
  function scFigurZeichnen(kr,u,fx,fy,sx,sy,bewegt,fn){
    const r=blickAusWinkel(u,sx,sy);
    const vx0=u.vx, vy0=u.vy, sp=bewegt?12:2.9, ani0=u.vizAniPhase;
    const phase=laufPhaseAusWeg(u,fx,fy,buehneT,LAUF_SCHRITT*kr.fig);   // Schrittbild aus dem Weg (11-01)
    u.vizAniPhase=bewegt?phase:null;
    u.vx=(r===1)?-sp:(r===3)?sp:0; u.vy=(r===0)?-sp:(r===2)?sp:0;
    ctx.save();
    try{ ctx.translate(fx,fy+laufFussVersatz(u)*kr.fig); ctx.scale(kr.fig,kr.fig); fn(); }
    finally{ ctx.restore(); u.vx=vx0; u.vy=vy0; if(ani0===undefined)delete u.vizAniPhase; else u.vizAniPhase=ani0; }
  }
  // MINDESTABSTAND HALTEN (Nachbesserung S2): nach der Bewegung der Figuren schiebt diese Funktion jedes Paar unter dem Mindestabstand (scMinAbst, Fusspunkte in Metern) auseinander; der Act steht fest, alle
  // anderen weichen. Das Ensemble im Ring ist von vornherein weit genug auseinander (gleiche Winkelabstaende, Ringradius nach Koerperbreite), die Funktion faengt nur Wege (Einruecken aus der Gasse, Rundenwechsel)
  // und Ausreisser ab. Reine Anzeige: schreibt nur die Bildposition in scSt.pos (WeakMap), kein Feld an Teilnehmern, kein rr().
  function scAbstandHalten(figuren){
    for(let durchlauf=0;durchlauf<40;durchlauf++){
      let bewegt=false;
      for(let i=0;i<figuren.length;i++)for(let j=i+1;j<figuren.length;j++){
        const A=figuren[i], B=figuren[j], aAct=A.z.rolle==="act", bAct=B.z.rolle==="act";
        if(aAct&&bAct)continue;
        const mn=scMinAbst(A.u,B.u,aAct||bAct);
        let dx=B.p.x-A.p.x, dy=B.p.y-A.p.y, d=Math.hypot(dx,dy);
        if(d>=mn)continue;
        if(d<1e-4){ dx=A.u.side===1?-1:1; dy=0.0001*(i+1); d=Math.hypot(dx,dy); }
        // wer schon an seinem Platz steht (naeher als 0,45 m am Ziel), weicht kaum; wer noch unterwegs ist, geht um ihn herum (sonst blockieren sich zwei Figuren, deren Wege sich kreuzen)
        let wa=aAct?0:1, wb=bAct?0:1;
        if(wa&&wb&&A.nah!==B.nah){ if(A.nah)wa=0.3; else wb=0.3; }
        const fehl=mn-d+0.001, ws=wa+wb, ex=dx/d, ey=dy/d;
        A.p.x-=ex*fehl*wa/ws; A.p.y-=ey*fehl*wa/ws; B.p.x+=ex*fehl*wb/ws; B.p.y+=ey*fehl*wb/ws; bewegt=true;
      }
      if(!bewegt)break;
    }
  }
  // Der Auftritt eines Aktiven (Kraftakt-Stauchung, Akrobatik-Sprung, Effekte je Act) in lokalen Koordinaten (Fuss bei 0,0; Koerpermitte bei 0,-19)
  function scActZeichnen(u,art){
    const Z=showcaseZ(u), fortschritt=showcaseFortschritt(u), ereignis=showcaseErgebnis(u), b=BAU[u.n]||BAU_STD, act=u.vizAct, yy=-19;
    if(act==="kraftakt"&&u.lunge>0){
      const wums=Math.sin(fortschritt*Math.PI);
      ctx.save(); ctx.scale(1+wums*0.10,1-wums*0.14); ctx.rotate(wums*0.05); zeichneSprite(ctx,u,0,yy); ctx.restore();
    }else if(act==="akrobatik"&&!b.fluegel&&u.lunge>0&&!u.vizSturz){
      const hoehe=Math.sin(fortschritt*Math.PI)*30*Z, dy=yy-hoehe, pv=dy-14*Z;
      ctx.save(); ctx.translate(0,pv); ctx.rotate(fortschritt*Math.PI*2); ctx.translate(0,-pv); zeichneSprite(ctx,u,0,dy); ctx.restore();
    }else zeichneSprite(ctx,u,0,yy);
    // Zierde in Figurenmass: Noten, Klingenfunken, Staub (Fels und Scheibe stehen als Bilder in der Welt, s. scRequisiten)
    if(act==="gesang")zeichneActGesang(u,0,yy,Z);
    else if(act==="kampfkunst")zeichneActKampfkunst(u,0,yy,Z,fortschritt);
    else if(act==="akrobatik")zeichneActAkrobatik(u,0,yy,Z,fortschritt);
    else if(act==="kraftakt"&&u.lunge>0){ zeichneBodenstaub(-10*Z,yy+18*Z,u.id); zeichneBodenstaub(10*Z,yy+18*Z,u.id+1); }
  }

  // ---------------- Beschriftung (Schrift wie die alte Buehne) ----------------
  function scText(txt,x,y,farbe,groesse,gewicht){
    ctx.font=(gewicht||"700")+" "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }

  // ---------------- Requisiten (vorhandene Bilder), Lampen, Publikum ----------------
  // Zielscheibe (Schuetzenkunst) und Felsbrocken (Kraftakt) sind die vorhandenen PixelLab-Bilder aus arena/showcase; die Scheibe steht hinten in der Mitte, der Fels neben dem Aktiven.
  function scRequisitenListe(kr,aktiver,liste){
    if(!aktiver)return;
    const S=SC_W, T=kr.T, p=scSt.pos.get(aktiver); if(!p)return;
    const art=BB(), f=showcaseFortschritt(aktiver), er=showcaseErgebnis(aktiver);
    if(aktiver.vizAct==="schuetzenkunst"){
      const tx=scDoppel()?SC_PLATZ[aktiver.side===1?1:0].x:S.MITTE, ty=2.1, im=scBild("ziel");
      liste.push({key:tx+ty,zeichne:()=>{
        const b=scP(kr,tx,ty,S.ZB), w=T*0.78;
        ctx.fillStyle="rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(b[0],b[1],w*0.34,w*0.1,0,0,6.2832); ctx.fill();
        if(im)ctx.drawImage(im,b[0]-w/2,b[1]-w*0.96,w,w);
      }});
      if(aktiver.lunge>0){
        const erfolg=!!(er&&er.ereignis===art.erfolgWort);
        const zx=erfolg?tx:p.x+(tx-p.x)*0.82, zy=erfolg?ty:p.y+(ty-p.y)*0.82, zh=erfolg?1.05:0.8;
        liste.push({key:Math.max(p.x+p.y,zx+zy)+0.01,zeichne:()=>{
          const x=p.x+(zx-p.x)*f, y=p.y+(zy-p.y)*f, z=1.1+(zh-1.1)*f+Math.sin(f*Math.PI)*0.5;
          const q=scP(kr,x,y,S.ZB+z);
          ctx.fillStyle="#e8e2d0"; ctx.strokeStyle="#8a8578"; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(q[0],q[1],Math.max(1.6,T*0.035),0,6.2832); ctx.fill(); ctx.stroke();
        }});
      }
    }else if(aktiver.vizAct==="kraftakt"){
      const fx=p.x+(scDoppel()?0.8:1.5), fy=p.y+0.2, im=scBild("fels");
      const erfolg=!!(er&&er.ereignis===art.erfolgWort), fail=!!(er&&er.ereignis===art.failWort);
      liste.push({key:fx+fy,zeichne:()=>{
        const b=scP(kr,fx,fy,S.ZB), w=T*0.72;
        ctx.fillStyle="rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(b[0],b[1],w*0.38,w*0.11,0,0,6.2832); ctx.fill();
        if(!im)return;
        const iw=im.naturalWidth, ih=im.naturalHeight, h=w*ih/iw;
        if(erfolg||(!fail)){
          const spalt=erfolg?f*w*0.16:0;
          // zwei Haelften: bei Erfolg fallen sie auseinander
          ctx.drawImage(im,0,0,iw/2,ih,b[0]-w/2-spalt,b[1]-h*0.92+(erfolg?f*h*0.04:0),w/2,h);
          ctx.drawImage(im,iw/2,0,iw/2,ih,b[0]+spalt,b[1]-h*0.92+(erfolg?f*h*0.04:0),w/2,h);
        }else{
          ctx.save(); ctx.globalAlpha=1-f*0.15; ctx.translate(b[0],b[1]); ctx.rotate(f*0.5);   /* misslungen: der Fels kippt und bleibt deckend liegen (halbdurchsichtig las er sich als zweiter Act) */ ctx.drawImage(im,-w/2,-h*0.92+f*h*0.1,w,h); ctx.restore();
        }
      }});
    }
  }
  // Fackeln an der Rueckwand neben dem Vorhang (vorhandenes Fackelbild, neun Bilder)
  function scFackelListe(kr,liste){
    const S=SC_W, im=scBild("fackel");
    for(const x of [S.SX0-1.3,S.SX1+1.3]){
      liste.push({key:x+0.4,zeichne:()=>{
        const b=scP(kr,x,0.4,1.25), w=kr.T*0.42, h=w*2, fr=Math.floor(jetztMs()/95+x)%9;
        const fl=0.8+0.2*Math.sin(jetztMs()/90+x*3);
        const gr=ctx.createRadialGradient(b[0],b[1]-h*0.7,1,b[0],b[1]-h*0.7,kr.T*1.5); gr.addColorStop(0,"rgba(255,180,80,"+(0.42*fl)+")"); gr.addColorStop(1,"rgba(255,150,40,0)");
        ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=gr; ctx.fillRect(b[0]-kr.T*1.6,b[1]-h*0.7-kr.T*1.6,kr.T*3.2,kr.T*3.2); ctx.restore();
        if(im)ctx.drawImage(im,fr*32,0,32,64,b[0]-w/2,b[1]-h*0.95,w,h);
      }});
    }
  }
  // Jury: fuenf Plaetze, je Juror eine Pultstrecke mit Lampe. Lampenzustaende aus bereits gezeigten Ereignissen (X-Wand des Aktiven, Urteil, goldener Buzzer): reine Ablesung.
  function scJuryZustand(aktiver){
    const L=[0,0,0,0,0].map(()=>({farbe:null,hell:0}));
    const rot=[2,1,3], gruen=[2,1,3,0,4];
    const xw=aktiver?(aktiver.vizXWand||0):0;
    for(let i=0;i<Math.min(3,xw);i++)L[rot[i]]={farbe:"#ff5a4a",hell:1};
    let ju=null; for(const x of TEILNEHMER)if(x.vizUrteilSeit!=null&&(!ju||x.vizUrteilSeit>ju.vizUrteilSeit))ju=x;
    let urteil=null;
    if(ju){
      const seit=buehneT-ju.vizUrteilSeit;
      if(seit>=0&&seit<=1.5){
        const fertige=showcaseFertige(), n=Math.max(1,fertige.length);
        const rang=1+fertige.filter(x=>x!==ju&&(x.summe||0)>(ju.summe||0)).length;
        const stuehle=rang<=Math.ceil(n/3)?3:(rang<=Math.ceil(2*n/3)?2:(rang>=n?0:1));
        const anz=Math.round(stuehle*5/3);
        urteil={seit,rang,anz};
        for(let i=0;i<anz;i++){ if(seit>=i*0.25)L[gruen[i]]={farbe:"#6fe0a0",hell:1,hupf:true}; }
      }
    }
    let gold=null; for(const x of TEILNEHMER)if(x.vizGoldBuzzerSeit!=null&&(!gold||x.vizGoldBuzzerSeit>gold.vizGoldBuzzerSeit))gold=x;
    let goldSeit=null;
    if(gold){ const s=buehneT-gold.vizGoldBuzzerSeit; if(s>=0&&s<=2.2){ goldSeit=s; for(let i=0;i<5;i++)L[i]={farbe:"#f6c750",hell:1,hupf:true}; } }
    // S4: in der Schlusswertung zeigt die Lampe die Note des gerade gewerteten Teams (gruen ab 7,5, gelb ab 6, sonst rot, gestrichen grau), Tafel und Lampe lesen dieselbe Zahl (showcaseJuryStand)
    const js=(typeof showcaseJuryStand==="function")?showcaseJuryStand():null;
    if(js&&js.aktiv&&js.aktuelleSeite!=null){
      const tt=js.teams[js.aktuelleSeite];
      tt.tafeln.forEach((tf,i)=>{ if(!tf.sichtbar)return; const g=tt.gestrichen&&tf.status!=="zaehlt";
        L[i]={farbe:g?"#8a8a8a":tf.note>=7.5?"#6fe0a0":tf.note>=6?"#f6c750":"#ff5a4a",hell:1,hupf:!g&&tf.seit<0.6}; });
    }
    return {L,urteil,goldSeit,js};
  }
  // S4: die Jurytafeln in Bildschirmkoordinaten (die Totale zeigt das Pult nur am Rand, die Tafeln muessen bei jeder Kameranaehe lesbar sein): eine Karte je Juror mit Name, Note und Vorliebe in der Farbe des
  // gewerteten Teams, nach dem Streichen sind die beiden gestrichenen Noten grau und durchkreuzt, darueber die Kopfzeile mit den zaehlenden Noten und dem Jury-Mittel. Liest nur showcaseJuryStand(), dieselben
  // Zahlen wie Lampen, Ticker, Ergebnistafel und Buchung.
  function scJuryTafeln(js,farben){
    const s=js.aktuelleSeite, tt=js.teams[s], nm=(VEREIN[s]&&VEREIN[s].name)||(s?"Gast":"Heim");
    const wPanel=Math.min(W*0.84,980), x0=W/2-wPanel/2, y0=H*0.15, hKopf=H*0.085, gap=Math.max(4,W*0.006), wK=(wPanel-gap*4)/5, hK=H*0.27, yK=y0+hKopf+gap;
    ctx.save(); ctx.textAlign="center";
    ctx.fillStyle="rgba(14,9,6,.95)"; ctx.fillRect(x0,y0,wPanel,hKopf); ctx.strokeStyle=farben[s]; ctx.lineWidth=2; ctx.strokeRect(x0,y0,wPanel,hKopf);
    scText("JURY-SCHLUSSWERTUNG · "+nm,W/2,y0+hKopf*0.32,"#fbe9b4",Math.max(10,H*0.027),"700");
    const zaehl=tt.tafeln.filter(x=>x.status==="zaehlt").map(x=>scjFmt(x.note)).join(" + ");
    const sicht=tt.tafeln.filter(x=>x.sichtbar).length;
    scText(tt.gestrichen?"Beste und schlechteste Note fallen weg: "+zaehl+" · Mittel "+scjFmt(tt.mittel):(sicht<SCJ_GROESSE_NEU?"Tafel "+sicht+" von 5":"Fünf Tafeln stehen"),W/2,y0+hKopf*0.72,"#d9a94a",Math.max(8,H*0.02),"700");
    tt.tafeln.forEach((tf,i)=>{
      if(!tf.sichtbar)return;
      const gestr=tt.gestrichen&&tf.status!=="zaehlt", x=x0+i*(wK+gap), pop=scK(tf.seit/0.18,0,1), dy=(1-pop)*H*0.03;
      ctx.globalAlpha=pop*(gestr?0.8:1);
      ctx.fillStyle="rgba(27,19,13,.96)"; ctx.fillRect(x,yK-dy,wK,hK); ctx.strokeStyle=gestr?"#6a6a6a":farben[s]; ctx.lineWidth=Math.max(2,W*0.0025); ctx.strokeRect(x,yK-dy,wK,hK);
      scText(tf.name,x+wK/2,yK-dy+hK*0.15,gestr?"#8d8d8d":"#fbe9b4",Math.max(8,H*0.021),"700");
      scText(scjFmt(tf.note),x+wK/2,yK-dy+hK*0.5,gestr?"#8d8d8d":"#fff3c8",Math.max(14,H*0.1),"700");
      scText(SC_JURY_WORT[tf.neigung].toUpperCase(),x+wK/2,yK-dy+hK*0.84,gestr?"#777":"#d9a94a",Math.max(7,H*0.0185),"700");
      if(gestr){ ctx.strokeStyle="#ff3b30"; ctx.lineWidth=Math.max(2,W*0.003); ctx.beginPath(); ctx.moveTo(x+wK*0.08,yK-dy+hK*0.9); ctx.lineTo(x+wK*0.92,yK-dy+hK*0.1); ctx.moveTo(x+wK*0.08,yK-dy+hK*0.1); ctx.lineTo(x+wK*0.92,yK-dy+hK*0.9); ctx.stroke(); }
      ctx.globalAlpha=1;
    });
    ctx.restore();
  }
  // S4: die Ergebnistafel der Schlusswertung (Bildschirmkoordinaten): Publikum-Gunst, Jury-Mittel mit Zuschlag, Endstand und der Satz, was die Jury getan hat
  function scJuryErgebnis(js,farben){
    const nm=(s)=>(VEREIN[s]&&VEREIN[s].name)||(s?"Gast":"Heim"), wP=Math.min(W*0.7,820), x0=W/2-wP/2, y0=H*0.15, zH=H*0.085, hT=H*0.07, hK=H*0.17;
    const z=Math.round(js.zuschlag), zeilen=[["Publikum-Gunst",String(Math.round(js.gunst[0])),String(Math.round(js.gunst[1])),false],
      ["Jury-Mittel",scjFmt(js.teams[0].mittel),scjFmt(js.teams[1].mittel),false],
      ["Jury-Zuschlag",(z>=0?"+"+z:"−"+Math.abs(z)),(z>0?"−"+z:"+"+Math.abs(z)),false],
      ["Endstand",String(js.endstand[0]),String(js.endstand[1]),true]];
    ctx.save(); ctx.textAlign="center";
    ctx.fillStyle="rgba(14,9,6,.95)"; ctx.fillRect(x0,y0,wP,hT+zeilen.length*zH+hK*0.55); ctx.strokeStyle=js.gekippt?"#ff3b30":"#d9a94a"; ctx.lineWidth=2.5; ctx.strokeRect(x0,y0,wP,hT+zeilen.length*zH+hK*0.55);
    scText(js.gekippt?"DIE JURY KIPPT DAS ERGEBNIS":"ENDSTAND · PUBLIKUM UND JURY",W/2,y0+hT*0.55,js.gekippt?"#ff7b6b":"#fbe9b4",Math.max(11,H*0.032),"700");
    zeilen.forEach((q,i)=>{
      const y=y0+hT+i*zH+zH*0.5, gr=q[3]?H*0.055:H*0.038;
      scText(q[1],x0+wP*0.2,y,farben[0],gr,"700"); scText(q[2],x0+wP*0.8,y,farben[1],gr,"700");
      scText(q[0].toUpperCase(),W/2,y,q[3]?"#fbe9b4":"#d9a94a",Math.max(8,H*0.022),"700");
    });
    scText(js.wirkung,W/2,y0+hT+zeilen.length*zH+hK*0.2,"#fbe9b4",Math.max(9,H*0.025),"700");
    scText(nm(0)+"  ·  "+nm(1),W/2,y0+hT+zeilen.length*zH+hK*0.42,"#8d8d8d",Math.max(7,H*0.018),"700");
    ctx.restore();
  }
  function scJuryListe(kr,jz,liste){
    const S=SC_W, T=kr.T;
    SC_JUROREN.forEach((j,i)=>{
      const l=jz.L[i], im=scJurorBild(j.slug);
      liste.push({key:S.JUROR_X+j.y,zeichne:()=>{
        const b=scP(kr,S.JUROR_X,j.y,0), s=0.0171*T;
        ctx.fillStyle="rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(b[0],b[1],T*0.3,T*0.09,0,0,6.2832); ctx.fill();
        if(im&&im.complete&&im.naturalWidth>0){
          const w=im.naturalWidth*s, h=im.naturalHeight*s, fuss=scFussZeile("j_"+j.slug,im)*s;
          const hup=l.hupf?Math.abs(Math.sin(buehneT*9+i))*T*0.05:0;
          ctx.drawImage(im,b[0]-w/2,b[1]-fuss-hup,w,h);
        }
      }});
      liste.push({key:S.PULT_X1+j.y,zeichne:()=>{
        const y0=j.y-0.72, y1=j.y+0.72, h=S.PULT_H, P=(x,y,z)=>scP(kr,x,y,z);
        const poly=(pts,fill)=>{ ctx.beginPath(); pts.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fillStyle=fill; ctx.fill(); };
        poly([P(S.PULT_X0,y1,h),P(S.PULT_X1,y1,h),P(S.PULT_X1,y1,0),P(S.PULT_X0,y1,0)],"#3b2414");
        poly([P(S.PULT_X1,y0,h),P(S.PULT_X1,y1,h),P(S.PULT_X1,y1,0),P(S.PULT_X1,y0,0)],"#2a1a10");
        poly([P(S.PULT_X0,y0,h),P(S.PULT_X1,y0,h),P(S.PULT_X1,y1,h),P(S.PULT_X0,y1,h)],"#5b3a20");
        ctx.strokeStyle="#d9a94a"; ctx.lineWidth=Math.max(1,T*0.02); ctx.beginPath(); [P(S.PULT_X0,y0,h),P(S.PULT_X1,y0,h),P(S.PULT_X1,y1,h),P(S.PULT_X0,y1,h)].forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.stroke();
        // Lampe
        const lp=P(2.55,j.y,h+0.02), rx=T*0.17, ry=T*0.085;
        ctx.fillStyle=l.farbe||"#5a1b1b"; ctx.strokeStyle="#1a0c0c"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(lp[0],lp[1],rx,ry,0,0,6.2832); ctx.fill(); ctx.stroke();
        if(l.farbe){
          const gr=ctx.createRadialGradient(lp[0],lp[1],0,lp[0],lp[1],T*0.8); gr.addColorStop(0,l.farbe+"cc"); gr.addColorStop(1,l.farbe+"00");
          ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=gr; ctx.fillRect(lp[0]-T*0.8,lp[1]-T*0.8,T*1.6,T*1.6); ctx.restore();
        }
      }});
    });
  }
  // Publikum: vier Reihen vor der Buehne, links Heim, rechts Gast; Sitzen mit leichtem Wippen, bei Applaus Jubel und Hopsen (vorhandene Gruppenbilder)
  function scPublikumListe(kr,liste,jubel,staerke,buh){
    const S=SC_W, T=kr.T, sitz=["pub_sa","pub_sb","zus_a","pub_sb","fans","pub_sa","zus_b"], jub=["pub_ja","pub_jb","zus_a","pub_jb","fans","pub_ja","zus_b"];
    for(let row=0;row<4;row++){
      const yy=11.6+row*1.3, f=0.45+row*0.08;
      for(let x0=3.2+(row%2)*1.05,ix=0;x0<22.8;x0+=2.1,ix++){
        const jit=scH(ix,row,41); if(jit<0.1)continue;
        if(yy<=S.STEG2+0.6&&x0>S.STEG0-0.2&&x0<S.STEG1+0.2)continue;
        const x=x0+jit*0.5-0.1, v=Math.floor(scH(ix,row,7)*sitz.length);
        // Doppelbuehne: jubel/staerke je Haelfte (links Heim, rechts Gast); sonst ein Wert fuers ganze Publikum
        const hj=Array.isArray(jubel)?jubel[x<S.MITTE?0:1]:jubel, hs=Array.isArray(staerke)?staerke[x<S.MITTE?0:1]:staerke;
        const hb=buh?buh[x<S.MITTE?0:1]:false;
        const name=((hj&&scH(ix,row,3)<0.5+hs*0.5)||(hb&&scH(ix,row,9)<0.7))?jub[v]:sitz[v];   // beim Buh springt das Publikum auf und zappelt
        const wipp=Math.max(0,Math.sin(buehneT*(3.4+jit*2.6)+ix*2.1))*(hj?T*0.2:hb?T*0.1:T*0.025)+(hj||hb?T*0.07:0);
        const zapp=hb?Math.sin(buehneT*28+ix*3+row)*T*0.05:0;
        liste.push({key:x+yy,zeichne:()=>{
          const im=publikumBank(scDunkel(name,f),ix*3+row*5); if(!im)return;
          const b=scP(kr,x,yy,row*0.06), w=T*1.0*(im.width/64), h=im.height*w/im.width;
          ctx.drawImage(im,b[0]-w/2+zapp,b[1]-h-wipp,w,h);
        }});
      }
    }
  }

  // ---------------- DOPPELBUEHNE (S2): Zustand, Gunst-Plakette, Regie ----------------
  // Rein Anzeige: alles hier liest dieselben Funktionen wie Kopf, Zwischenstand und Buchung (showcaseGunstStand, showcaseRolleVon, showcaseDoppelPlan aus 46-01).
  scSt.jubelBis=[-1,-1]; scSt.jubelSt=[0,0]; scSt.ringSeitS=[-1,-1]; scSt.fuehrerMerk=null; scSt.wechselSeit=-99; scSt.dT=null;
  // Anzeigezustand je Frame: Jubel je Haelfte (erfolgreicher Durchgang, Fuehrungswechsel, Rundensieg), Fuehrungswechsel fuer den Glanz der Plakette
  function scDoppelAnzeige(art,aktive){
    if(scSt.dT!=null&&buehneT<scSt.dT-0.5){ scSt.jubelBis=[-1,-1]; scSt.ringSeitS=[-1,-1]; scSt.fuehrerMerk=null; scSt.wechselSeit=-99; }
    scSt.dT=buehneT;
    for(const u of aktive){
      const s=u.side===1?1:0, r=showcaseErgebnis(u), last=scSt.aktuellMerk.get(u);
      if(u.aktuell!==last){
        scSt.aktuellMerk.set(u,u.aktuell);
        if(last!==undefined&&u.aktuell>=0&&r&&r.ereignis===art.erfolgWort){
          const sp=showcaseDurchgangsSpanne();
          scSt.jubelSt[s]=(sp&&sp.max>sp.min)?scK((r.punkte-sp.min)/(sp.max-sp.min),0,1):0.5;
          scSt.jubelBis[s]=buehneT+1.6; scSt.ringSeitS[s]=buehneT;
        }
      }
    }
    const g=showcaseGunstStand(); if(!g)return null;
    const rr=g.runden[g.runde], m=scSt.fuehrerMerk;
    if(m&&m.runde===g.runde&&rr.fuehrer!=null&&m.f!=null&&rr.fuehrer!==m.f){ scSt.wechselSeit=buehneT; scSt.jubelBis[rr.fuehrer]=buehneT+2.2; scSt.jubelSt[rr.fuehrer]=0.8; scSt.ringSeitS[rr.fuehrer]=buehneT; }
    if(m&&g.runde>m.runde){ const vor=g.runden[m.runde]; if(vor&&vor.sieger!=null){ scSt.jubelBis[vor.sieger]=buehneT+2.4; scSt.jubelSt[vor.sieger]=1; } }
    scSt.fuehrerMerk={runde:g.runde,f:rr.fuehrer};
    return g;
  }
  // Die Plakette der Publikum-Gunst: ein Schild an der Rueckwand ueber der Buehne (Weltelement, wandert mit der Kamera). Oben der Balken Heim | Gast mit Prozent, darunter ein Streifen je Runde.
  function scGunstZeichnen(kr,g,farben,kurz){
    const G=SC_GUNST, T=kr.T, a=kr.ans, o=scP(kr,0,G.y,0);
    const pt=(x,z)=>[o[0]+x*T*a.a, o[1]+x*T*a.b-z*T];
    const flaeche=(x0,z0,x1,z1,fill,stroke,lw)=>{ const q=[pt(x0,z1),pt(x1,z1),pt(x1,z0),pt(x0,z0)]; ctx.beginPath(); q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); if(fill){ ctx.fillStyle=fill; ctx.fill(); } if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=lw||1; ctx.stroke(); } };
    const fs=Math.max(8,T*0.2), schrift="'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    // Text liegt auf dem Schild: entlang der Wand geschert (gleiche Neigung wie die Kante), so kreuzen lange Zeilen die Nachbarfelder nicht
    const text=(txt,x,z,farbe,groesse,ausrichtung)=>{ const p=pt(x,z); ctx.save(); ctx.translate(p[0],p[1]); ctx.transform(1,a.b/a.a,0,1,0,0); ctx.font="700 "+groesse+"px "+schrift; ctx.textAlign=ausrichtung||"center"; ctx.textBaseline="middle"; ctx.lineWidth=Math.max(2,groesse*0.25); ctx.lineJoin="round"; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.strokeText(txt,0,0); ctx.fillStyle=farbe; ctx.fillText(txt,0,0); ctx.restore(); };
    const bx0=G.x0+0.25, bx1=G.x1-0.25, bz0=1.42, bz1=1.7, anteil=g.anteil, bm=bx0+(bx1-bx0)*anteil;
    ctx.save();
    // zwei Haengeketten zur Decke
    for(const x of [G.x0+0.9,G.x1-0.9]){ const u=pt(x,G.z1), v=pt(x,G.z1+0.5); ctx.strokeStyle="#7a5a2a"; ctx.lineWidth=Math.max(1.2,T*0.03); ctx.beginPath(); ctx.moveTo(u[0],u[1]); ctx.lineTo(v[0],v[1]); ctx.stroke(); }
    flaeche(G.x0,G.z0,G.x1,G.z1,"rgba(16,9,13,.92)","#d9a94a",Math.max(1.4,T*0.04));
    flaeche(bx0,bz0,bm,bz1,scRgba(farben[0],0.95)); flaeche(bm,bz0,bx1,bz1,scRgba(farben[1],0.95));
    const gl=buehneT-scSt.wechselSeit; if(gl>=0&&gl<1.4)flaeche(G.x0,G.z0,G.x1,G.z1,"rgba(255,226,150,"+(0.4*(1-gl/1.4))+")");
    flaeche(bm-0.04,bz0-0.05,bm+0.04,bz1+0.05,"#fff6d0");
    const proz=Math.round(anteil*100);
    text("PUBLIKUM-GUNST  ·  RUNDE "+(g.runde+1)+" VON "+g.R,(G.x0+G.x1)/2,1.83,"#f6c750",fs*0.9);
    text(kurz[0]+"  "+proz+" %",bx0+0.2,(bz0+bz1)/2,"#fff6e6",fs*1.25,"left");
    text((100-proz)+" %  "+kurz[1],bx1-0.2,(bz0+bz1)/2,"#fff6e6",fs*1.25,"right");
    const n=g.R, cw=(bx1-bx0)/n;
    for(let i=0;i<n;i++){
      const r=g.runden[i], x0=bx0+i*cw+0.05, x1=bx0+(i+1)*cw-0.05, z0=0.92, z1=1.36, laeuft=r.n>0&&!r.fertig;
      let fill="rgba(255,255,255,.05)", txt="R"+(i+1), farbe="#9a8f84";
      if(r.n>0){
        const ges=r.h+r.a, ph=ges>0?Math.round(100*r.h/ges):50;
        txt="R"+(i+1)+"  "+ph+":"+(100-ph); farbe="#fff6e6";
        const w=r.fertig?r.sieger:r.fuehrer;
        fill=w==null?"rgba(200,200,200,.25)":scRgba(farben[w],r.fertig?0.55:0.32);
      }
      flaeche(x0,z0,x1,z1,fill,(laeuft||(g.runde===i&&r.n>0&&!r.fertig))?"#f6c750":null,Math.max(1.2,T*0.035));
      text(txt,(x0+x1)/2,(z0+z1)/2,farbe,fs*1.05);
    }
    ctx.restore();
  }
  // ---------------- S3: Sabotage, Publikum wirft, Schiri (nur Anzeige, liest `pr.sab` aus 46-08) ----------------
  // Wer den Plan ausfuehrt: der Saboteur (ein Helfer) geht in den Durchgaengen vor dem Einschlag zur Winde auf der Seite des Opfers, steht dort hoechstens 0,8 m neben dem Anschluss und bleibt bis nach dem Urteil.
  // Der Sandsack haengt ab Beginn des Gangs ueber dem Opfer, faellt im Durchgang t0 und trifft am Act (0 m); die Wuerfe des Publikums fliegen vom vorderen Hallenrand zum Act, Treffer = Wirkung.
  const SC_SAB_B=Object.freeze({hoehe:3.3,fall0:0.12,fall1:0.5,wurfDauer:0.55,standM:0.55});
  const SC_SAB_KORR=9.0;   // Laufweg des Saboteurs ueber den Vorderrand der Buehne (ausserhalb der Ringe der Acts)
  function scSabZielFuer(u,pr,gr,lane){
    if(!pr||!pr.sab||!gr)return null;
    for(const v of pr.sab.versuche){
      if(!v||v.saboteur!==u)continue;
      const w=SC_ANSCHLUSS.winde[1-v.seite], sx=w[0]+(v.seite===0?-SC_SAB_B.standM:SC_SAB_B.standM), sy=w[1]-0.25, p=scSt.pos.get(u)||{x:lane.x,y:lane.y};
      const hin=gr.t>=v.t0-SC_SAB.anlaufT&&gr.t<=v.t0+1, rueck=gr.t>v.t0+1&&gr.t<=v.t0+6&&Math.hypot(p.x-lane.x,p.y-lane.y)>0.5;
      if(!hin&&!rueck)continue;
      const z=hin?{x:sx,y:sy}:{x:lane.x,y:lane.y};   // zurueck: erst im Gang am Vorderrand bis in die Spalte der Helfer, dann an der linken Kante nach hinten (nicht quer durch den Ensemble-Ring)
      if(Math.abs(p.x-z.x)>(hin?1.0:0.3))return p.y<SC_SAB_KORR-0.3?{x:p.x,y:SC_SAB_KORR}:{x:z.x,y:SC_SAB_KORR,sabotage:true};
      return {x:z.x,y:z.y,sabotage:true};
    }
    return null;
  }
  // Fortschritt im aktuellen Durchgang (0..1): die Uhr zaehlt ab dem Moment, an dem die Gruppe wechselt
  function scSabPhase(art,gi){
    if(scSt.sabGi!==gi){ scSt.sabGi=gi; scSt.sabGt=buehneT; }
    scSt.sabPh=scK((buehneT-scSt.sabGt)/Math.max(0.5,(art.rundenDauer||1)*SHOWCASE_DOPPEL.tickFaktor),0,1); return scSt.sabPh;
  }
  function scSabotageListe(kr,liste,pr,gr,art,gi,figuren){
    if(!pr||!pr.sab||!gr)return;
    const T=kr.T, S=SC_W, ph=scSabPhase(art,gi), t=gr.t, pos=(u)=>{ const q=scSt.pos.get(u); return q||null; };
    // 1. Sandsack und Seil
    for(const v of pr.sab.versuche){
      if(!v||t<v.t0-SC_SAB.anlaufT||t>v.t0+SC_SAB.wirkT)continue;
      const pl=SC_PLATZ[1-v.seite], w=SC_ANSCHLUSS.winde[1-v.seite], sp=pos(v.saboteur), im=scBild("sandsack");
      const faellt=t===v.t0, davor=t<v.t0, danach=t>v.t0;
      const f=davor?0:faellt?scK((ph-SC_SAB_B.fall0)/(SC_SAB_B.fall1-SC_SAB_B.fall0),0,1):1;
      const z=davor?SC_SAB_B.hoehe:SC_SAB_B.hoehe*(1-f*f)*(danach?0:1), sx=pl.x+(danach?0.9:0), sy=pl.y+(danach?0.5:0);
      const alpha=danach?scK(1.6-(t-v.t0-1)/(SC_SAB.wirkT-1)*1.6,0,1):1;   // liegt nach dem Einschlag deckend am Boden und blendet erst im letzten Drittel aus (nie als halbdurchsichtiger Geist neben dem Act)
      liste.push({key:sx+sy+0.03,zeichne:()=>{
        const b=scP(kr,sx,sy,S.ZB+z), w2=T*0.62, h2=w2*(im?im.naturalHeight/im.naturalWidth:1.5);
        ctx.save(); ctx.globalAlpha=alpha;
        // Seil: vom Sandsack hoch zum Hallenbalken und zur Winde; nach dem Einschlag liegt das gekappte Ende daneben
        if(!danach){
          const top=scP(kr,sx,sy,S.ZB+SC_SAB_B.hoehe+1.0), hand=sp?scP(kr,w[0]+(v.seite===0?-0.2:0.2),w[1]-0.15,S.ZB+1.0):null, schnitt=faellt&&ph<SC_SAB_B.fall0+0.2;
          ctx.strokeStyle="#c9a15c"; ctx.lineWidth=Math.max(2,T*0.05); ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(b[0],b[1]-h2*0.95); ctx.lineTo(top[0],top[1]);
          // das Zugseil laeuft vom Balken ueber dem Act zur Winde in der Hand des Saboteurs und bleibt im Augenblick des Kappens noch kurz stehen (mit hellem Schnitt an der Hand)
          if((davor||schnitt)&&hand){ ctx.moveTo(top[0],top[1]); ctx.lineTo(hand[0],hand[1]); }
          ctx.stroke();
          if(schnitt&&hand){ ctx.fillStyle="rgba(255,244,200,.9)"; ctx.beginPath(); ctx.arc(hand[0],hand[1],Math.max(3,T*0.09),0,6.2832); ctx.fill(); }
          ctx.lineCap="butt";
        }
        if(!danach||true){ const bz=scP(kr,sx,sy,S.ZB); ctx.fillStyle="rgba(0,0,0,"+(0.30*(danach?1:(1-z/SC_SAB_B.hoehe*0.6)))+")"; ctx.beginPath(); ctx.ellipse(bz[0],bz[1],w2*0.38,w2*0.11,0,0,6.2832); ctx.fill(); }
        if(im)ctx.drawImage(im,b[0]-w2/2,b[1]-h2*(danach||faellt&&f>=1?0.9:0.98),w2,h2);
        ctx.restore();
        // Einschlag: Staubring und Stoss am Boden (nur im Durchgang des Einschlags, kurz)
        if(faellt&&ph>SC_SAB_B.fall1){ const k=scK((ph-SC_SAB_B.fall1)/0.35,0,1), bz=scP(kr,pl.x,pl.y,S.ZB);
          ctx.save(); ctx.strokeStyle="rgba(230,215,180,"+(0.8*(1-k))+")"; ctx.lineWidth=Math.max(2,T*0.05*(1-k)); ctx.beginPath(); ctx.ellipse(bz[0],bz[1],kr.ringRx*(1.2+k*2.4),kr.ringRy*(1.2+k*2.4),0,0,6.2832); ctx.stroke(); ctx.restore(); }
      }});
      // Etikett am Opfer: "GESTOERT" mit dem Abzug, solange die Wirkung laeuft (Erklaerung im HUD-Hover)
      if(t>=v.t0&&t<v.t0+v.wirkT&&pos(v.opfer)){
        liste.push({key:99,zeichne:()=>{ const q=pos(v.opfer), b=scP(kr,q.x,q.y,S.ZB), y=b[1]-kr.fig*118; scText("GESTÖRT −"+Math.round(SC_SAB.malus*100)+" %",b[0],y,"#ff9a6a",8.5,"700"); }});
      }
      // Karte ueber dem Saboteur (gelb/zeit/rot) nach dem Urteil, solange die Wirkung des Abzugs laeuft
      if(v.gesehen&&t>=v.t0+1&&t<v.t0+1+SC_SAB.wirkT&&sp){
        liste.push({key:99.1,zeichne:()=>{ const q=pos(v.saboteur), b=scP(kr,q.x,q.y,S.ZB), x=b[0]+kr.fig*22, y=b[1]-kr.fig*34, col=v.symbol==="rot"?"#e5322d":v.symbol==="zeit"?"#ffb21f":"#ffd21f";
          ctx.save(); ctx.fillStyle=col; ctx.strokeStyle="rgba(0,0,0,.7)"; ctx.lineWidth=1.2; ctx.fillRect(x-4,y-6,8,11); ctx.strokeRect(x-4,y-6,8,11); ctx.restore();
          scText("−"+Math.round(v.strafe*100)+" %",x+15,y,"#ffd9a0",8.5,"700"); }});
      }
    }
    // 2. Wuerfe des Publikums: in den ersten ~0,55 Sekunden des Durchgangs fliegt das Wurfstueck vom vorderen Rand zum Act, danach bleibt es kurz kleben (Unterhose) oder ist zerplatzt (Tomate)
    for(const wf of pr.sab.wuerfe){
      if(wf.t!==t)continue;
      const pl=SC_PLATZ[wf.seite], im=scBild(wf.art), k=scK(ph/(SC_SAB_B.wurfDauer/((art.rundenDauer||1)*SHOWCASE_DOPPEL.tickFaktor)),0,1);
      const x0=pl.x+wf.von*3.2, y0=10.6, x1=pl.x, y1=pl.y+0.15;
      liste.push({key:99.2,zeichne:()=>{
        const x=x0+(x1-x0)*k, y=y0+(y1-y0)*k, zz=0.4+Math.sin(k*Math.PI)*2.4+(1-k)*0.6+k*1.0, b=scP(kr,x,y,S.ZB+zz), w2=T*(wf.art==="tomate"?0.3:0.38);
        if(k<1&&im){ ctx.save(); ctx.translate(b[0],b[1]); ctx.rotate(k*9); ctx.drawImage(im,-w2/2,-w2/2,w2,w2*im.naturalHeight/im.naturalWidth); ctx.restore(); }
        else if(k>=1){ const a=scK(1-(ph-SC_SAB_B.wurfDauer/((art.rundenDauer||1)*SHOWCASE_DOPPEL.tickFaktor))/0.4,0,1), bb=scP(kr,x1,y1,S.ZB+1.55);
          if(a>0){ ctx.save(); ctx.globalAlpha=a;
            if(wf.art==="tomate"){ ctx.fillStyle="rgba(190,30,30,.85)"; for(let i=0;i<7;i++){ const an=i*0.9+wf.t; ctx.beginPath(); ctx.arc(bb[0]+Math.cos(an)*T*0.16,bb[1]+Math.sin(an)*T*0.1,Math.max(1.5,T*0.035),0,6.2832); ctx.fill(); } ctx.beginPath(); ctx.arc(bb[0],bb[1],T*0.07,0,6.2832); ctx.fill(); }
            else if(im){ const w3=T*0.42; ctx.drawImage(im,bb[0]-w3/2,bb[1]-w3*0.3,w3,w3*im.naturalHeight/im.naturalWidth); }
            ctx.restore(); } }
      }});
    }
    // 3. Schiri (nur mit Schalter): steht vorn in der Mitte der Buehne und blickt je Durchgang zu einer Seite; mit Pfiff und Arm hoch im Durchgang nach dem Einschlag
    const SD=showcaseDoppelPlan();
    if(SD&&SD.schiri&&typeof zeichnePixelFigur==="function"&&typeof pixelFigurBereit==="function"){
      const sch=SD.schiri, zz=pixelFigurBereit(sch.figur);
      if(zz){
        const seite=scSabBlick(sch,gr.runde,t), pf=pr.sab.versuche.find(v=>v&&v.gesehen&&v.t0+1===t), akt=pr.sab.versuche.find(v=>v&&t>=v.t0-1&&t<=v.t0+2);
        // er geht an den Rand der Szene, solange ein Versuch laeuft (Akteur, Ziel und Schiri sind zusammen im Bild), sonst steht er vorn in der Mitte
        let tx=SC_SAB.schiriPos.x, ty=SC_SAB.schiriPos.y;
        if(akt){ const w=SC_ANSCHLUSS.winde[1-akt.seite], pl=SC_PLATZ[1-akt.seite]; tx=(w[0]+pl.x)/2+((1-akt.seite)===0?1.5:-1.5); ty=8.7; }
        const dtS=scSt.schiriT==null?0:scK(buehneT-scSt.schiriT,0,0.25); scSt.schiriT=buehneT;
        let sp=scSt.schiriP; if(!sp)sp=scSt.schiriP={x:tx,y:ty};
        const ddx=tx-sp.x, ddy=ty-sp.y, dd=Math.hypot(ddx,ddy); if(dd>0.02){ const vv=Math.min(dd,3.6*dtS); sp.x+=ddx/dd*vv; sp.y+=ddy/dd*vv; }
        liste.push({key:sp.x+sp.y,zeichne:()=>{
          const b=scP(kr,sp.x,sp.y,S.ZB), blick=akt?((1-akt.seite)===0?1:3):(seite===0?1:3);
          const st={n:sch.figur,id:-3,hp:1,vx:0,vy:0,lunge:0,vizArt:pf&&ph<0.6?"pfiff":null,vizArtProg:pf?scK(ph/0.6,0,1):0};
          ctx.save(); ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(b[0],b[1],kr.ringRx*0.9,kr.ringRy*0.9,0,0,6.2832); ctx.fill(); ctx.imageSmoothingEnabled=false;
          zeichnePixelFigur(ctx,st,b[0],b[1]-PIXEL_FUSS*kr.fig,kr.fig,zz,blick); ctx.restore();
          scText("SCHIRI",b[0],b[1]+kr.ringRy*2.3,"#d8d2c0",8,"700"); }});
      }else try{ pixelFigurLaden(sch.figur); }catch(err){}
    }
  }
  // ---------------- VERSTAENDLICH (29.12.): Schnittfolge, Zustaende der Acts, Satz unter dem Bild, Stand in Worten ----------------
  // Alles hier liest den schon gerechneten Plan (showcaseDoppelPlan, showcaseGunstStand) und die enthuellten Durchgaenge (u.runden[t].ereignis). Kein rr(), nichts Erfundenes:
  // gejubelt wird nur, wenn der Durchgang das Erfolgswort traegt, gebuht nur beim Fehlwort, geworfen wird nur, was der Plan wirft.
  // VERSTAENDLICH-ANFANG (reine Funktionen, tests/showcase-verstaendlich.test.ts)
  // Schnittfolge je Runde in Durchgaengen (2 s je Durchgang): Auftakt mit beiden Acts, dann abwechselnd nah auf Act A und B mit Publikum und Jury dazwischen, am Ende die Totale mit dem Rundenstand.
  // Kein Ausschnitt ueber 4 Durchgaenge (8 s). `runde` dreht nur, welche Seite beginnt.
  const SC_FOLGE=Object.freeze([["act",0,3],["act",1,3],["publikum",null,2],["act",1,3],["act",0,3],["jury",null,2]]);
  function scSchnittFolge(N,runde){
    const l=[]; let t=1, i=0; const ende=Math.max(1,N-2);
    while(t<ende){
      const [art,s,n]=SC_FOLGE[i%SC_FOLGE.length]; i++;
      const bis=Math.min(ende,t+n)-1;
      l.push({art,seite:s==null?null:(s+runde)%2,von:t,bis});
      t=bis+1;
    }
    // ein einzelner Durchgang am Ende haengt am Ausschnitt davor (nie ueber 4)
    const letzt=l[l.length-1], davor=l[l.length-2];
    if(letzt&&davor&&letzt.bis===letzt.von&&davor.bis-davor.von<3){ davor.bis=letzt.bis; l.pop(); }
    l.unshift({art:"beide",seite:null,von:0,bis:0});
    if(N>1)l.push({art:"stand",seite:null,von:ende,bis:N-1});
    return l;
  }
  const scProzent=(h,a)=>{ const g=h+a; return g>0?Math.round(100*h/g):50; };
  // Der Stand in Worten fuer das Kopfband. `runde` = {n, h, a, fertig} der laufenden Runde, `siege` = [Heim, Gast] nach gewerteten Runden.
  function scStandSatz(o){
    const {namen,siege,runde,rundeNr,modusSolo,done,gunst,zahl}=o;
    const stand=zahl(siege[0])+" : "+zahl(siege[1]);
    const anteil=(h,a)=>{ const p=scProzent(h,a); return p===50?null:{s:p>50?0:1,p:Math.max(p,100-p)}; };
    if(done){
      if(modusSolo){ const w=siege[0]>siege[1]?0:siege[0]<siege[1]?1:null;
        return w==null?"Unentschieden: "+stand+" nach Runden":namen[w]+" gewinnt "+zahl(siege[w])+" : "+zahl(siege[1-w])+" nach Runden"; }
      const q=anteil(gunst[0],gunst[1]); return q?namen[q.s]+" gewinnt mit "+q.p+" % der Publikumsgunst":"Unentschieden in der Publikumsgunst";
    }
    let vorn="";
    if(modusSolo){
      const w=siege[0]>siege[1]?0:siege[0]<siege[1]?1:null;
      vorn=siege[0]+siege[1]<=0?"Noch keine Runde entschieden. ":w==null?"Gleichstand "+stand+" nach Runden. ":namen[w]+" führt "+zahl(siege[w])+" : "+zahl(siege[1-w])+" nach Runden. ";
    }else{
      const q=anteil(gunst[0],gunst[1]);
      if(gunst[0]+gunst[1]>0)vorn=q?namen[q.s]+" liegt insgesamt vorn ("+q.p+" %). ":"Insgesamt gleichauf. ";
    }
    if(!runde||runde.n<=0)return vorn+"Runde "+rundeNr+" beginnt.";
    const r=anteil(runde.h,runde.a);
    if(runde.fertig)return vorn+"Runde "+rundeNr+(r?" ging an "+namen[r.s]+" ("+r.p+" %).":" blieb unentschieden.");
    return vorn+"Runde "+rundeNr+": "+(r?"Publikum "+r.p+" % für "+namen[r.s]+".":"Publikum noch unentschieden.");
  }
  // VERSTAENDLICH-ENDE

  // Zustand je Auftritt im laufenden Durchgang: "vor" (noch nicht enthuellt: Auftakt und Pause), "erfolg", "fail" oder "ok".
  function scZustand(u,t,art){
    if(!u||!(u.aktuell>=t)||!u.runden||!u.runden[t])return "vor";
    const e=u.runden[t].ereignis;
    return e===art.erfolgWort?"erfolg":e===art.failWort?"fail":"ok";
  }
  // Phase im Durchgang (0..1), ab der Enthuellung (nicht ab Gruppenwechsel: in der Rundenpause steht die naechste Gruppe schon da).
  function scTickPhase(art,gi,g){
    const offen=g&&g.us.some(u=>u.aktuell>=g.t);
    const key=gi+"|"+(offen?1:0);
    if(scSt.phKey!==key||buehneT<scSt.phT-0.001){ scSt.phKey=key; scSt.phT=buehneT; }
    return scK((buehneT-scSt.phT)/Math.max(0.5,(art.rundenDauer||1)*SHOWCASE_DOPPEL.tickFaktor),0,1);
  }
  // Was die Kamera gerade zeigt (nur Doppelbuehne): {art, seite, gx, gy, zoom}. Grundlage ist die Folge der Runde; Sabotage, Schiri und Wurf gehen vor.
  function scSchnitt(art,gr,pr,ph){
    const folge=scSchnittFolge(showcaseDoppelPlan().N,gr.runde);
    const f=folge.find(x=>gr.t>=x.von&&gr.t<=x.bis)||folge[0];
    let shot={art:f.art,seite:f.seite,prog:scK((gr.t-f.von+ph)/(f.bis-f.von+1),0,1)};
    const offen=gr.us.some(u=>u.aktuell>=gr.t);
    if(!offen)shot={art:"beide",seite:null,prog:scK(ph,0,1)};
    else if(shot.art==="publikum"){   // Publikum der Seite, bei der gerade etwas passiert
      const z=[0,1].map(s=>scZustand(pr.akt[s],gr.t,art));
      shot.seite=z[0]==="fail"||(z[0]==="erfolg"&&z[1]!=="fail")?0:z[1]==="ok"||z[1]==="vor"?(z[0]==="ok"?(f.von+gr.runde)%2:0):1;
    }
    for(const v of pr.sab.versuche){
      if(v&&(gr.t===v.t0||(gr.t===v.t0+1&&v.schiri))&&offen){ shot={art:"streit",seite:1-v.seite,v,prog:ph}; }
    }
    if(shot.art!=="streit")for(const w of pr.sab.wuerfe)if(w.t===gr.t&&offen){ shot={art:"act",seite:w.seite,wurf:w,prog:ph}; break; }
    if(shot.art==="act"&&!pr.akt[shot.seite])shot.seite=1-shot.seite;
    return shot;
  }
  function scDoppelKamera(basis,shot){
    const S=SC_W, p=shot.prog;
    let zoom, gx, gy, py=0.55, hoch=S.ZB;
    if(shot.art==="act"){ const pl=SC_PLATZ[shot.seite]; zoom=2.7+0.35*p; gx=pl.x; gy=pl.y+0.1; py=0.60; }
    else if(shot.art==="beide"){ zoom=1.75+0.2*p; gx=13; gy=5.4; py=0.55; }
    else if(shot.art==="publikum"){ zoom=2.1+0.3*p; gx=shot.seite?17.2:8.8; gy=12.2; hoch=0; py=0.52; }
    else if(shot.art==="jury"){ zoom=2.2+0.3*p; gx=2.6; gy=6.2; hoch=0.3; py=0.56; }
    else if(shot.art==="streit"){ const v=shot.v, w=SC_ANSCHLUSS.winde[1-v.seite], pl=SC_PLATZ[1-v.seite]; zoom=2.0+0.2*p; gx=(w[0]+pl.x)/2; gy=(w[1]+pl.y)/2; }
    else return basis;
    if(typeof kernRegieKrBauen!=="function")return basis;
    scRegie.abgeleitet=kernRegieKrBauen(basis,zoom,gx,gy,W/2,H*py+hoch*basis.T*zoom,scRegie.abgeleitet);
    return scRegie.abgeleitet;
  }
  // Haltung im Bild (lokale Koordinaten, Fuss bei 0,0): Erfolg springt auf, Fehler wackelt und sackt zusammen, vor dem Durchgang holt der Act Luft; nie ganz still.
  function scHaltung(seite,z,ph){
    ctx.translate(0,Math.sin(buehneT*2.1+seite*2)*0.9);
    if(z==="erfolg"){
      const k=Math.max(0,1-ph*1.25);
      ctx.translate(0,-Math.abs(Math.sin(ph*Math.PI*3.2))*13*k); ctx.scale(1+0.1*k,1+0.1*k); ctx.filter="brightness(1.18) saturate(1.15)";
    }else if(z==="fail"){
      const k=Math.min(1,ph*3.5), wk=Math.max(0,1-ph*2.2);
      ctx.translate(Math.sin(buehneT*42)*4*wk,0); ctx.rotate((seite?-1:1)*0.2*k); ctx.scale(1+0.08*k,1-0.18*k); ctx.filter="brightness(0.8) saturate(0.55)";
    }
    const ein=z==="vor"?0.5+0.5*Math.sin(buehneT*3.2):ph>0.76&&z!=="fail"?Math.sin((ph-0.76)/0.24*Math.PI):0;   // Luftholen
    if(ein>0)ctx.scale(1-0.035*ein,1+0.075*ein);
  }
  // Grosses kurzes Wort neben dem Act, je Zustand
  function scAusruf(x,y,z,ph,gross){
    if(z==="ok"||(z!=="vor"&&ph>0.9))return;
    const txt=z==="erfolg"?"STARK!":z==="fail"?"PATZER!":"Luft holen …";
    const pop=z==="vor"?1:1+0.45*Math.max(0,1-ph*6), gr=Math.round(H*(z==="vor"?0.026:gross?0.062:0.045)*pop);
    ctx.save(); ctx.globalAlpha=z==="vor"?0.92:Math.min(1,(0.9-ph)*6);
    ctx.font="700 "+gr+"px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineJoin="round";
    ctx.lineWidth=Math.max(3,gr*0.16); ctx.strokeStyle="rgba(10,6,8,.92)"; ctx.strokeText(txt,x,y);
    ctx.fillStyle=z==="erfolg"?"#ffd75a":z==="fail"?"#ff6455":"#e8e2d0"; ctx.fillText(txt,x,y); ctx.restore();
  }
  // Rufe aus dem Publikum: "BRAVO!" beim Erfolg, "BUH!" beim Fehler der eigenen Haelfte (links Heim, rechts Gast)
  function scRufeListe(kr,liste,zust,ph){
    [0,1].forEach(s=>{
      const z=zust[s]; if((z!=="erfolg"&&z!=="fail")||ph>0.92)return;
      const orte=s===0?[[5.4,11.8],[8.8,12.9],[7.0,14.2]]:[[16.6,11.8],[20.2,12.7],[18.0,14.2]];
      orte.forEach(([x,y],i)=>{ const t=scK((ph-i*0.08)/0.14,0,1); if(t<=0)return;
        liste.push({key:99.5,zeichne:()=>{ const b=scP(kr,x,y,1.15+0.45*ph), gr=Math.round(H*0.03*(0.7+0.3*t));
          ctx.save(); ctx.globalAlpha=t*Math.min(1,(0.92-ph)*5);
          ctx.font="700 "+gr+"px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineJoin="round"; ctx.lineWidth=Math.max(3,gr*0.2); ctx.strokeStyle="rgba(10,6,8,.9)";
          const txt=z==="erfolg"?(i===1?"JA!":"BRAVO!"):"BUH!", dx=z==="fail"?Math.sin(buehneT*30+i)*2:0;
          ctx.strokeText(txt,b[0]+dx,b[1]); ctx.fillStyle=z==="erfolg"?"#ffe28a":"#ff8575"; ctx.fillText(txt,b[0]+dx,b[1]); ctx.restore(); }});
      });
    });
  }
  const scNm=(s)=>(VEREIN[s]&&VEREIN[s].name)||(s?"Gast":"Heim");
  const scDez=(v)=>v.toFixed(1).replace(".",",");
  // Der Satz unter dem Bild: {kopf, grund, farbe} oder null. Er nennt nur, was die Rechnung zu diesem Durchgang enthaelt.
  function scSatz(art,gr,pr,shot,ph,g,farben){
    const t=gr.t, q=g.runden[gr.runde], nameVon=(s)=>pr.akt[s]?pr.akt[s].n:"–";
    const wer=(s)=>nameVon(s)+" ("+scNm(s)+")";
    const anteil=(h,a)=>{ const p=scProzent(h,a); return p===50?"das Publikum ist gespalten":p>50?p+" % für "+scNm(0):(100-p)+" % für "+scNm(1); };
    const zust=[0,1].map(s=>pr.akt[s]?scZustand(pr.akt[s],t,art):"vor");
    const offen=gr.us.some(u=>u.aktuell>=t);
    if(!offen){
      const vor=gr.runde>0?g.runden[gr.runde-1]:null;
      return {kopf:"Runde "+(gr.runde+1)+": "+wer(0)+" gegen "+wer(1), grund:(vor?"Runde "+gr.runde+" ging an "+(vor.sieger==null?"niemanden":scNm(vor.sieger))+" ("+Math.max(scProzent(vor.h,vor.a),100-scProzent(vor.h,vor.a))+" % des Publikums). ":"")+"Beide holen Luft und schauen zur Jury.", farbe:"#f6c750"};
    }
    if(shot.art==="stand"){
      const fertig=q.fertig;
      return {kopf:fertig?"Runde "+(gr.runde+1)+(q.sieger==null?" bleibt unentschieden":" geht an "+scNm(q.sieger)):"Schlussspurt in Runde "+(gr.runde+1), grund:"Publikum: "+anteil(q.h,q.a)+".", farbe:fertig&&q.sieger!=null?farben[q.sieger]:"#f6c750"};
    }
    if(shot.art==="streit"){
      const v=shot.v;
      if(t===v.t0)return {kopf:"Sabotage! "+v.saboteur.n+" kappt das Seil", grund:"Der Sandsack fällt auf "+v.opfer.n+" und kostet "+scNm(1-v.seite)+" Publikumsgunst.", farbe:"#ff8a5a"};
      return {kopf:v.gesehen?v.schiri.name+" zeigt "+(v.symbol==="rot"?"Rot":"Gelb")+" gegen "+v.saboteur.n:v.schiri.name+" hat nichts gesehen", grund:v.gesehen?scNm(v.seite)+" bekommt dafür Abzug.":v.saboteur.n+" kommt davon.", farbe:"#ffd21f"};
    }
    if(shot.wurf){ const w=shot.wurf; return {kopf:"Das Publikum wirft "+(w.art==="tomate"?"eine Tomate":"eine Unterhose")+" auf "+w.ziel.n, grund:"Der Durchgang ist eingebrochen, das kostet Gunst.", farbe:"#ff8a5a"}; }
    if(pr.wechsel.includes(t)){ const f=pr.fuehrer[t]; return {kopf:"Die Stimmung kippt zu "+scNm(f), grund:wer(f)+" hat jetzt mehr Publikum als "+nameVon(1-f)+".", farbe:farben[f]}; }
    let s=shot.seite;
    if(s==null){   // Publikum/Jury ohne Seite: der auffaelligste Act dieses Durchgangs
      s=zust[0]==="fail"?0:zust[1]==="fail"?1:zust[0]==="erfolg"?0:zust[1]==="erfolg"?1:gr.runde%2;
    }
    if(!pr.akt[s])s=1-s;
    const u=pr.akt[s], ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct), name=ACT?ACT.label:"Auftritt";
    const fehl=u.runden.slice(0,t+1).filter(x=>x&&x.ereignis===art.failWort).length;
    if(shot.art==="jury")return {kopf:"Die Jury schaut auf "+wer(s), grund:fehl>0?(fehl===1?"Bisher 1 Patzer":"Bisher "+fehl+" Patzer")+" in dieser Runde.":"Bisher kein Patzer in dieser Runde.", farbe:farben[s]};
    const ens=pr.rollen[s].filter(x=>x.rolle==="ensemble").length, v=(s===0?pr.tilt:-pr.tilt)*100;
    if(t>=1&&t<=2&&ens>0&&v>=0.05)return {kopf:"Das Ensemble steht hinter "+wer(s), grund:"Es schiebt die Publikumsgunst um "+scDez(v)+" % an.", farbe:farben[s]};
    const z=zust[s];
    if(z==="erfolg")return {kopf:"Jubel für "+wer(s), grund:name+" gelingt: "+(ACT?ACT.text.erfolg:"das Publikum geht mit")+".", farbe:"#ffd75a"};
    if(z==="fail")return {kopf:"Buh! "+wer(s)+" patzt", grund:name+" misslingt: "+(ACT?ACT.text.fail:"das Publikum stöhnt")+"."+(fehl>1?" Schon der "+fehl+". Patzer.":""), farbe:"#ff8575"};
    return {kopf:wer(s)+" zeigt "+name, grund:"Sauber, aber kein Höhepunkt: das Publikum bleibt sitzen.", farbe:farben[s]};
  }
  function scSatzZeichnen(satz){
    if(!satz)return;
    const FAM="'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif", kg=Math.round(H*0.044), gg=Math.round(H*0.031), maxW=W*0.6;
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 "+kg+"px 'RaniraSeason',Georgia,serif"; const bk=ctx.measureText(satz.kopf).width;
    ctx.font="600 "+gg+"px "+FAM; const bg=ctx.measureText(satz.grund).width;
    const bw=Math.min(maxW,Math.max(bk,bg))+H*0.07, bh=kg+gg+H*0.04, x=W/2-bw/2, y=H*0.905-bh;
    ctx.fillStyle="rgba(12,8,14,.9)"; ctx.beginPath(); ctx.roundRect(x,y,bw,bh,8); ctx.fill();
    ctx.fillStyle=satz.farbe; ctx.fillRect(x+10,y,bw-20,3);
    ctx.font="700 "+kg+"px 'RaniraSeason',Georgia,serif"; ctx.fillStyle=satz.farbe; ctx.fillText(satz.kopf,W/2,y+H*0.015+kg/2,maxW);
    ctx.font="600 "+gg+"px "+FAM; ctx.fillStyle="#f1ead9"; ctx.fillText(satz.grund,W/2,y+H*0.022+kg+gg/2,maxW);
    ctx.restore();
  }

  // ---------------- Hauptzeichnung ----------------
  function showcaseIsoBoden(){
    // der Boden kommt aus dem Bake in showcaseIsoZeichnen(); hier nur die Grundfarbe (zeichneBuehne ruft diese Funktion vor zeichneShowcase)
    ctx.fillStyle="#0a0606"; ctx.fillRect(0,0,W,H);
  }
  function showcaseIsoZeichnen(art){
    scBilderStart();
    const S=SC_W, doppel=scDoppel();
    const erster=showcaseAktiver();
    const aktive=doppel?showcaseAktive():(erster?[erster]:[]);
    const aktiver=aktive[0]||null, sv=(u)=>u.side===1?1:0;
    const dt=scSt.letzteT==null?0:scK(buehneT-scSt.letzteT,0,0.25); scSt.letzteT=buehneT;
    const basis=scBasis();
    // Doppelbuehne: Schnittfolge aus dem Plan (nah auf den Auftritt, Publikum, Jury, Totale zum Stand); Endstand und Schlusswertung zeigt die Totale.
    let shot=null, bild=null;
    if(doppel){
      const DP=showcaseDoppelPlan(), gi=showcaseDoppelGruppeIdx(), g=DP.gruppen[gi], pr=DP.runden[g.runde], ph=scTickPhase(art,gi,g);
      const js=typeof showcaseJuryStand==="function"?showcaseJuryStand():null;
      if(!done&&!(js&&js.aktiv)){ shot=scSchnitt(art,g,pr,ph); bild={g,pr,ph,zust:[0,1].map(x=>pr.akt[x]?scZustand(pr.akt[x],g.t,art):"vor")}; }
    }
    let kr=(doppel?(shot?scDoppelKamera(basis,shot):basis):scRegieKamera(basis,art))||basis;
    const dsGi=doppel?showcaseDoppelGruppeIdx():null, dsFr=doppel?scDsFrame(showcaseDoppelPlan(),dsGi,scSabPhase(art,dsGi)):null;   // Buehnensturm: die festgehaltenen Orte (46-17)
    const dsRg=scDsRegie(dsFr,kr);
    kr=scDsKamera(basis,kr,dsRg,dt);
    kernAktuell=null;
    // Hintergrund und Halle
    ctx.fillStyle="#0a0606"; ctx.fillRect(0,0,W,H);
    const farben=[css("--home"),css("--away")], kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"HEIM",(VEREIN[1]&&VEREIN[1].kurz)||"GAST"];
    const bs=farben.join("|")+"|"+kurz.join("|")+"|"+scSt.fertig;
    if(!scSt.bake||scSt.bakeSchluessel!==bs){ scSt.bake=scBacken(farben,kurz); scSt.bakeSchluessel=bs; }
    const bk=scSt.bake, sk=kr.T/bk.TB, o=kernProjekt(kr,0,0);
    ctx.save(); ctx.imageSmoothingEnabled=true; ctx.drawImage(bk.cv,o[0]-bk.AX0*sk,o[1]-bk.AY0*sk,bk.AW*sk,bk.AH*sk); ctx.restore();
    // Applaus: Erfolg des Aktiven an der Kante "neu enthuellt" (Doppelbuehne: je Haelfte, dazu Fuehrungswechsel und Rundensieg)
    let gunst=null;
    if(doppel)gunst=scDoppelAnzeige(art,aktive);
    else if(aktiver){
      const r=showcaseErgebnis(aktiver), last=scSt.aktuellMerk.get(aktiver);
      if(aktiver.aktuell!==last){
        scSt.aktuellMerk.set(aktiver,aktiver.aktuell);
        if(last!==undefined&&aktiver.aktuell>=0&&r&&r.ereignis===art.erfolgWort){
          const sp=showcaseDurchgangsSpanne();
          scSt.applausStaerke=(sp&&sp.max>sp.min)?scK((r.punkte-sp.min)/(sp.max-sp.min),0,1):0.5;
          scSt.applausBis=buehneT+1.8; scSt.ringSeit=buehneT;
        }
      }
    }
    const jubelS=doppel?[buehneT<scSt.jubelBis[0],buehneT<scSt.jubelBis[1]]:null;
    const jubel=doppel?(jubelS[0]||jubelS[1]):buehneT<scSt.applausBis;
    // Ziele je Figur. Alte Regel: der Aktive auf dem Platz, alle anderen in der Gasse. Doppelbuehne: je Team der Act auf dem Platz, das Ensemble im Ring um ihn (er laeuft langsam um den Act), die Helfer in der Gasse.
    const ziele=new Map(), gr=doppel?showcaseDoppelPlan().gruppen[showcaseDoppelGruppeIdx()]:null, pr=gr?showcaseDoppelPlan().runden[gr.runde]:null;
    for(const side of [0,1]){
      const g=TEILNEHMER.filter(x=>x.side===side);
      if(!doppel){ g.forEach((u,i)=>{ const z=(u===aktiver)?SC_PLATZ[side]:SC_GASSE(side,i); ziele.set(u,{x:z.x,y:z.y,rolle:u===aktiver?"act":"warte",act:null,idx:i}); }); continue; }
      const act=aktive.find(a=>sv(a)===side)||null, ens=[], hel=[], pl=SC_PLATZ[side];
      for(const u of g){ if(u===act)continue; (showcaseRolleVon(u)==="ensemble"?ens:hel).push(u); }
      if(act)ziele.set(act,{x:pl.x,y:pl.y,rolle:"act",act:null,idx:0});
      // NACHBESSERUNG S2: das Ensemble steht im HINTEREN Bogen des Rings (von der Kamera aus hinter und neben dem Act) und pendelt dort langsam, statt vor dem Act herumzukreisen: eine Figur zwischen Kamera und Act
      // verdeckte in der Nahaufnahme dessen Koerper. Gleiche Winkelabstaende (mindestens 0,9 rad und so weit, dass der Mindestabstand der Koerper gilt); passt der Bogen nicht (viele grosse Figuren), ganzer Ring.
      if(doppel&&gr&&ens.length>1){
        // Reihenfolge der Plaetze je Runde einmal festlegen: nach dem Winkel um den Act, von hinten gerechnet, damit sich beim Einruecken keine Wege kreuzen und die Zuordnung nicht flackert
        if(scSt.slotRunde!==gr.runde){ scSt.slotRunde=gr.runde; scSt.slotOrdnung=[null,null]; }
        const hint=Math.atan2(kr.ans.d,kr.ans.b)+Math.PI, rel=(u)=>{ const q=scSt.pos.get(u); if(!q)return 0; let w=Math.atan2(q.y-pl.y,q.x-pl.x)-hint; w=((w+Math.PI)%6.2832+6.2832)%6.2832-Math.PI; return w; };
        if(!scSt.slotOrdnung[side]||scSt.slotOrdnung[side].length!==ens.length||!ens.every(u=>scSt.slotOrdnung[side].includes(u)))scSt.slotOrdnung[side]=ens.slice().sort((x,y)=>rel(x)-rel(y));
        ens.splice(0,ens.length,...scSt.slotOrdnung[side]);
      }
      const nE=ens.length;
      if(nE){
        const hinten=Math.atan2(kr.ans.d,kr.ans.b)+Math.PI, sw=SC_DOPPEL.pendel*Math.sin(buehneT*SC_DOPPEL.takt+side*1.7), dsw=SC_DOPPEL.pendel*SC_DOPPEL.takt*Math.cos(buehneT*SC_DOPPEL.takt+side*1.7), vz=dsw<0?-1:1;
        const plaetze=scEnsemblePlaetze(pl,act,ens,side,hinten);
        // passt nichts in den Halbring (viele sehr breite Figuren): gleichmaessiger Vollring auf dem weitesten Radius
        const Rm=ens.reduce((m,u)=>Math.max(m,act?scRingR(act,u):SHOWCASE_DOPPEL.ringR),0);
        ens.forEach((u,j)=>{
          const pw=plaetze&&plaetze.get(u), w=pw?hinten+pw.w+sw:0.5+j*6.2832/nE+sw, R=pw?pw.R:Rm;
          ziele.set(u,{x:pl.x+Math.cos(w)*R,y:pl.y+Math.sin(w)*R,rolle:"ensemble",act,idx:j,umlauf:true,tx:-Math.sin(w)*vz,ty:Math.cos(w)*vz,ringR:R,zweite:!!(pw&&pw.zweite)}); });
      }
      hel.forEach((u,j)=>{
        const lane=SC_GASSE_D(side,j), sz=scSabZielFuer(u,pr,gr,lane); let wg=null;
        // wer vorn an der Buehne steht (zurueck vom Gang oder neu Helfer), geht erst in die Spalte der Helfer und dann an der Kante nach hinten, nicht quer durch den Ring des Ensembles
        if(!sz&&doppel){ const q=scSt.pos.get(u); if(q&&q.y>6.6&&Math.abs(q.x-lane.x)>0.35)wg={x:lane.x,y:Math.max(q.y,8.0),weg:true}; }
        ziele.set(u,{...(sz||wg||lane),rolle:"helfer",act:null,idx:j,sabotage:!!sz}); });
    }
    // die Jury schaut auf den Act mit den meisten X der Wand
    const jury=doppel?aktive.reduce((b,u)=>((u.vizXWand||0)>((b&&b.vizXWand)||0)?u:b),aktiver):aktiver;
    const jz=scJuryZustand(jury);
    const figuren=[];
    for(const side of [0,1])for(const u of TEILNEHMER.filter(x=>x.side===side)){ const z=ziele.get(u); { const hind=(doppel&&!z.sabotage&&!z.weg)?aktive.filter(a=>a!==u).map(a=>{ const pl=SC_PLATZ[sv(a)]; return {x:pl.x,y:pl.y,r:scMinAbst(a,u,true)-0.02,ra:SHOWCASE_DOPPEL.ringMax+0.15}; }):null, p=scFigurPos(u,z,dt,hind); figuren.push({u,z,p,nah:Math.hypot(z.x-p.x,z.y-p.y)<0.45}); } }
    for(const fg of figuren)fg.ds=scDsOrt(dsFr,dsRg,fg.u,fg.p,dt);
    const dsBlass=scDsBlasse(kr,dsRg,figuren);   // wer die Szene verdecken wuerde, wird blass
    if(doppel)scAbstandHalten(figuren.filter(fg=>!(fg.ds&&fg.ds.teil)));   // wer im Streit steckt, steht dicht beim anderen (Ort aus der Rechnung)
    // Bodenlicht der Plaetze (unter den Figuren)
    for(const s of [0,1]){
      const pl=SC_PLATZ[s], an=aktive.some(u=>sv(u)===s)||jz.js&&jz.js.aktiv&&jz.js.aktuelleSeite===s, c=scP(kr,pl.x,pl.y,S.ZB);
      ctx.save(); ctx.translate(c[0],c[1]); ctx.scale(1,0.5); ctx.globalCompositeOperation="lighter";
      const R=kr.T*(an?1.75:1.2), gr2=ctx.createRadialGradient(0,0,0,0,0,R);
      gr2.addColorStop(0,an?"rgba(255,236,170,.42)":scRgba(farben[s],0.10)); gr2.addColorStop(0.7,an?"rgba(255,232,150,.18)":scRgba(farben[s],0.04)); gr2.addColorStop(1,"rgba(255,232,150,0)");
      ctx.fillStyle=gr2; ctx.beginPath(); ctx.arc(0,0,R,0,6.2832); ctx.fill(); ctx.restore();
    }
    // Doppelbuehne: der Ensemble-Kreis (gestrichelt, in Teamfarbe) um jeden Act mit Ensemble, Radius wie die Anordnung der Figuren
    if(doppel)for(const s of [0,1]){
      const act=aktive.find(u=>sv(u)===s); if(!act)continue;
      if(![...ziele.values()].some(z=>z.rolle==="ensemble"&&z.act===act))continue;
      const pl=SC_PLATZ[s], R=[...ziele.values()].reduce((m,z)=>(z.rolle==="ensemble"&&z.act===act)?Math.max(m,(z.ringR||0)-(z.zweite?SC_DOPPEL.reihe:0)):m,SHOWCASE_DOPPEL.ringR);
      ctx.save(); ctx.strokeStyle=scRgba(farben[s],0.6); ctx.lineWidth=Math.max(1.5,kr.T*0.045); ctx.setLineDash([kr.T*0.2,kr.T*0.14]); ctx.lineDashOffset=-buehneT*kr.T*0.35*(s?-1:1);
      ctx.beginPath(); for(let k=0;k<=48;k++){ const w=k/48*6.2832, q=scP(kr,pl.x+Math.cos(w)*R,pl.y+Math.sin(w)*R,S.ZB); k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]); } ctx.stroke(); ctx.restore();
    }
    // Applaus-Welle ueber den Boden vor der Buehne
    const wellen=doppel?[0,1].filter(s=>scSt.ringSeitS[s]>=0&&buehneT-scSt.ringSeitS[s]<1.2&&aktive.some(u=>sv(u)===s)).map(s=>({s,seit:scSt.ringSeitS[s],st:scSt.jubelSt[s]}))
      :(scSt.ringSeit>=0&&buehneT-scSt.ringSeit<1.2&&aktiver?[{s:sv(aktiver),seit:scSt.ringSeit,st:scSt.applausStaerke}]:[]);
    for(const w of wellen){
      const u=(buehneT-w.seit)/1.2, pl=SC_PLATZ[w.s], c=scP(kr,pl.x,pl.y+0.5,S.ZB), n=1+Math.round(w.st*2);
      for(let k=0;k<n;k++){ const uu=scK(u-k*0.12,0,1); ctx.save(); ctx.translate(c[0],c[1]); ctx.scale(1,0.5); ctx.globalAlpha=(1-uu)*0.7; ctx.strokeStyle="#f6c750"; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(0,0,kr.T*(0.6+uu*3.2),0,6.2832); ctx.stroke(); ctx.restore(); }
    }
    // Zeichenliste, Tiefe nach Boden-x+y
    const liste=[];
    scFackelListe(kr,liste);
    scJuryListe(kr,jz,liste);
    const buhS=bild?[0,1].map(x=>bild.zust[x]==="fail"&&bild.ph<0.9):null;
    scPublikumListe(kr,liste,doppel?jubelS:jubel,doppel?scSt.jubelSt:scSt.applausStaerke,buhS);
    if(bild)scRufeListe(kr,liste,bild.zust,bild.ph);
    for(const a of aktive)scRequisitenListe(kr,a,liste);
    if(doppel)scSabotageListe(kr,liste,pr,gr,art,showcaseDoppelGruppeIdx(),figuren);
    if(gunst)liste.push({key:0.5,zeichne:()=>scGunstZeichnen(kr,gunst,farben,kurz)});
    const beschriftung=[];
    for(const {u,z,p,ds} of figuren){
      const ist=z.rolle==="act", seite=sv(u), rolle=z.rolle, jb=doppel&&buehneT<scSt.jubelBis[seite];
      const blass=dsBlass.has(u);
      liste.push({key:p.x+p.y+(ist?0.02:0)+(ds&&ds.teil?3:0),zeichne:()=>{
        const b=scP(kr,p.x,p.y,S.ZB);
        ctx.save(); if(blass)ctx.globalAlpha=0.22;
        // Schatten und Teamring am Boden
        ctx.save(); ctx.translate(b[0],b[1]);
        ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(0,0,kr.ringRx*1.1,kr.ringRy*1.1,0,0,6.2832); ctx.fill();
        ctx.strokeStyle=farben[seite]; ctx.lineWidth=Math.max(1.2,kr.T*(ist?0.04:0.028)); ctx.globalAlpha*=ist?0.95:0.75; ctx.beginPath(); ctx.ellipse(0,0,kr.ringRx,kr.ringRy,0,0,6.2832); ctx.stroke(); ctx.restore();
        // Blick: in Laufrichtung, im Stehen der Aktive zum Publikum (vorn), Ensemble zum Act, Wartende zur Buehne
        let sx,sy;
        const zq=ds&&ds.zu&&scSt.pos.get(ds.zu);
        if(zq&&ds.schaut){ const v=scBildRichtung(kr,zq.x-p.x,zq.y-p.y); sx=v[0]; sy=v[1]; }   // im Streit schaut man den an, um den es geht
        else if(p.bewegt){ const v=scBildRichtung(kr,p.vx,p.vy); sx=v[0]; sy=v[1]; }
        else if(ist&&bild&&(bild.zust[seite]==="vor"||(bild.zust[seite]==="fail"&&bild.ph>0.45))){ const v=scBildRichtung(kr,2.55-p.x,6.2-p.y); sx=v[0]; sy=v[1]; }   // Blick zur Jury: vor dem Durchgang und nach einem Patzer
        else if(ist){ sx=0; sy=1; }
        else if(rolle==="ensemble"||rolle==="helfer"){ const pl=SC_PLATZ[seite], v=scBildRichtung(kr,pl.x-p.x,pl.y-p.y); sx=v[0]; sy=v[1]; }
        else{ const v=scBildRichtung(kr,seite===0?1:-1,0.15); sx=v[0]; sy=v[1]; }
        const skala=ist?1.08:1, dsV=ds&&(ds.vx||ds.vy)?scP(kr,p.x+ds.vx,p.y+ds.vy,S.ZB):null;
        // Helfer rufen und klatschen in der Gasse, das Ensemble huepft beim Jubel der eigenen Haelfte
        const hup=rolle==="helfer"?(jb?3.6:1.1)*Math.abs(Math.sin(buehneT*(jb?9:4.2)+z.idx*1.7)):(rolle==="ensemble"&&jb&&!p.bewegt?2.8*Math.abs(Math.sin(buehneT*9+z.idx*1.3)):0);
        scFigurZeichnen(kr,u,dsV?dsV[0]:b[0],dsV?dsV[1]:b[1],sx,sy,p.bewegt,()=>{
          if(skala!==1)ctx.scale(skala,skala);
          if(ist&&bild&&!ds&&!p.bewegt)scHaltung(seite,bild.zust[seite],bild.ph);
          if(ds&&ds.kipp)ctx.rotate(ds.kipp);
          if(ds&&ds.blitz)ctx.filter="brightness(1.9) saturate(1.6)";
          if(hup>0&&!ds)ctx.translate(0,-hup);
          if(ds&&ds.pose){ const zurueck=scDsPoseSetzen(u,ds); try{ zeichneSprite(ctx,u,0,-19); }finally{ zurueck(); } }
          else if(ist&&!ds)scActZeichnen(u,art); else zeichneSprite(ctx,u,0,-19);
          if(rolle==="helfer"&&hup>2.4){ ctx.strokeStyle="#f6c750"; ctx.lineWidth=1.4; ctx.beginPath(); for(const sg of [-1,1]){ ctx.moveTo(sg*8,-50); ctx.lineTo(sg*12,-54); ctx.moveTo(sg*9,-45); ctx.lineTo(sg*14,-46); } ctx.stroke(); }
        });
        ctx.restore();
      }});
      // Im Duell haengen keine Schilder im Bild (nur die Tafel); wer blass ist, traegt keins.
      if(!(dsRg&&dsRg.duell)&&!blass&&!(ds&&ds.teil))beschriftung.push({u,z,p,ist,seite,rolle});
    }
    liste.sort((a,b)=>a.key-b.key);
    for(const it of liste)it.zeichne();
    // Lichtkegel der Aktiven (additiv, ueber den Figuren, dezent); mit Ensemble breiter
    for(const a of aktive){
      const s=sv(a), pl=SC_PLATZ[s], z=bild?bild.zust[s]:"ok";
      // Erfolg: warmes Gold, breiter; Fehler: das Licht flackert, dann kalt und schwach
      const flacker=z==="fail"&&bild.ph<0.55, licht=z==="erfolg"?"255,210,90":z==="fail"?(flacker?"255,120,100":"140,150,200"):"255,232,150";
      const kraft=z==="erfolg"?1.9:flacker?(Math.sin(buehneT*37)>0?0.25:1.5):z==="fail"?0.6:1;
      const hoch=scP(kr,pl.x,pl.y,S.ZB+3.3), fuss=scP(kr,pl.x,pl.y,S.ZB);
      const nE=doppel?[...ziele.values()].filter(q=>q.rolle==="ensemble"&&q.act===a).length:0, rr0=kr.T*(1.5+nE*0.12)*(z==="erfolg"?1.2:1);
      const gr2=ctx.createLinearGradient(0,hoch[1],0,fuss[1]); gr2.addColorStop(0,"rgba("+licht+",0)"); gr2.addColorStop(1,"rgba("+licht+","+Math.min(0.5,(0.15+nE*0.02)*kraft)+")");
      ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=gr2; ctx.beginPath(); ctx.moveTo(hoch[0]-kr.T*0.18,hoch[1]); ctx.lineTo(hoch[0]+kr.T*0.18,hoch[1]); ctx.lineTo(fuss[0]+rr0,fuss[1]); ctx.lineTo(fuss[0]-rr0,fuss[1]); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    // Namen nur an den Handelnden: beim Act Name und Auftritt ueber dem Kopf, beim Saboteur sein Kuerzel. Ensemble, Helfer und Wartende tragen keine Schilder (Teamring und Ring um den Act zeigen die Zugehoerigkeit).
    const textBreite=(txt,groesse)=>{ ctx.font="700 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif"; return ctx.measureText(txt).width; };
    const nm=Math.max(10.5,Math.round(H*0.028)), akt9=Math.max(8,Math.round(H*0.02));
    for(const {u,z,p,ist,seite,rolle} of beschriftung){
      const b=scP(kr,p.x,p.y,S.ZB);
      if(ist){
        const name=u.n.length>16?u.n.slice(0,15)+"…":u.n;
        const ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct), label=ACT?ACT.label.toUpperCase():"";
        // Doppelbuehne: das Schild sitzt unter dem Fuss (in der Nahaufnahme ist ueber dem Kopf kein Platz); nur wenn es dort in die Satzzeile unten (ab 0,79 H) liefe, ueber dem Portraet-Kreis
        const unten=b[1]+kr.fig*16, y=doppel?(unten+nm+akt9+14>H*0.785?b[1]-kr.fig*72-(nm*0.2+akt9+14):unten+nm*0.8):Math.max(b[1]-kr.fig*105,Math.min(H*0.2,b[1]-6));
        if(doppel){ const bw=Math.max(textBreite(name,nm),textBreite(label,akt9))+22, bh=nm+akt9+14;
          // nur der Act, den die Nahaufnahme zeigt, und nie ein am Rand abgeschnittenes Schild
          if((shot&&shot.art==="act"&&shot.seite!==seite)||b[0]-bw/2<0||b[0]+bw/2>W)continue;
          ctx.fillStyle="rgba(10,8,16,.74)"; ctx.beginPath(); ctx.roundRect(b[0]-bw/2,y-nm*0.8,bw,bh,6); ctx.fill(); ctx.fillStyle=farben[seite]; ctx.fillRect(b[0]-bw/2+6,y-nm*0.8,bw-12,3); }
        scText(name,b[0],y,doppel?"#fff6e6":farben[seite],nm,"700");
        if(label){ ctx.font="700 "+akt9+"px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f6c750"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(label,b[0],y+nm*0.5+akt9*0.75+3); }
      }else if(!doppel)scText(kernKuerzel(u),b[0],b[1]+kr.ringRy*2.3,farben[seite],8.5,"700");
      else if(z.sabotage)scText(kernKuerzel(u)+" · SABOTEUR",b[0],b[1]+kr.ringRy*2.6,"#ff9a6a",Math.max(9,Math.round(H*0.022)),"700");
    }
    // Ausruf neben jedem Act, der gerade handelt ("STARK!", "PATZER!", Luft holen)
    if(bild&&!(dsRg&&dsRg.duell))for(const u of aktive){
      const s=sv(u), p=scSt.pos.get(u); if(!p)continue;
      // Nur zu dem Act, den das Bild zeigt: kein fremdes "PATZER!" am Rand der Nahaufnahme, keines ueber Publikum oder Jury
      if(shot&&!(shot.art==="beide"||shot.art==="stand"||(shot.art==="act"&&shot.seite===s)))continue;
      const b=scP(kr,p.x,p.y,S.ZB), x=scK(b[0]+(s?-1:1)*kr.fig*62,W*0.14,W*0.86), y=scK(b[1]-kr.fig*46,H*0.3,H*0.7);
      scAusruf(x,y,bild.zust[s],bild.ph,(kr.zoom||1)>=2.4);
    }
    // S4: Jurytafeln ueber allen Schildern (Bildschirmkoordinaten)
    if(jz.js&&jz.js.aktiv&&jz.js.aktuelleSeite!=null)scJuryTafeln(jz.js,farben);
    else if(jz.js&&jz.js.aktiv&&jz.js.zeigeErgebnis)scJuryErgebnis(jz.js,farben);
    // Rote Flut der Rueckwand beim dritten X, goldener Buzzer
    if(jury&&jury.vizXFlutSeit!=null){ const sx2=buehneT-jury.vizXFlutSeit; if(sx2<0.6){ ctx.globalAlpha=(1-sx2/0.6)*0.35; ctx.fillStyle="#ff2d2d"; ctx.fillRect(0,0,W,H); ctx.globalAlpha=1; } }
    if(jz.goldSeit!=null){
      const s2=jz.goldSeit, alpha=s2<1.6?1:Math.max(0,1-(s2-1.6)/0.6), u0=TEILNEHMER.reduce((a,x)=>(x.vizGoldBuzzerSeit!=null&&(!a||x.vizGoldBuzzerSeit>a.vizGoldBuzzerSeit))?x:a,null);
      ctx.save(); ctx.globalAlpha=alpha*0.4; const gl=ctx.createRadialGradient(W/2,H*0.4,10,W/2,H*0.4,W*0.6); gl.addColorStop(0,"rgba(255,215,110,.6)"); gl.addColorStop(1,"rgba(255,215,110,0)"); ctx.fillStyle=gl; ctx.fillRect(0,0,W,H);
      ctx.globalAlpha=alpha;
      for(let i=0;i<24;i++){ const h=cypherHash(u0?u0.id:0,i), cx=(h%97)/97*W, cy=((s2*(60+h%40))%H+((h>>3)%40)); ctx.fillStyle=(h%3===0)?"#f6c750":((h%3===1)?"#ff9a3c":"#fff6d0"); ctx.save(); ctx.translate(cx,cy); ctx.rotate(((h>>5)%628)/100); ctx.fillRect(-2.5,-4,5,8); ctx.restore(); }
      ctx.restore();
    }
    // Schwebetexte der Buehne (wie bisher)
    for(const f of floats){
      if(f._teilnehmer==null||doppel)continue;   // Doppelbuehne: keine "+55"-Zahlen, die Ausrufe und der Satz sagen, was passiert
      const u=TEILNEHMER.find(x=>x.id===f._teilnehmer), p=u&&scSt.pos.get(u); if(!p)continue;
      const b=scP(kr,p.x,p.y,S.ZB);
      ctx.globalAlpha=Math.max(0,f.life); ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
      ctx.fillText(f.txt,b[0],b[1]-kr.fig*100-((1-f.life)*20)); ctx.globalAlpha=1;
    }
    // Streit (Balken, Karten, Duell-Tafel) ueber Schildern und Lichtkegel
    if(dsFr)scDsZeichnen(kr,dsFr,dsRg,farben);
    // Vignette
    const vg=ctx.createRadialGradient(W/2,H/2,H*0.5,W/2,H/2,W*0.62); vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,.5)"); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    // Satz unter dem Bild: warum jubelt oder buht das Publikum (nur mit laufendem Durchgang, nie ueber der Duell-Tafel)
    let satz=null;
    if(bild&&gunst&&!(dsRg&&dsRg.duell)){ satz=scSatz(art,bild.g,bild.pr,shot,bild.ph,gunst,farben); scSatzZeichnen(satz); }
    scSt.qa={schnitt:shot?shot.art+(shot.seite!=null?":"+shot.seite:""):null,satz:satz?satz.kopf+" | "+satz.grund:null,zustand:bild?bild.zust:null,t:buehneT,zoom:kr.zoom||1,T:kr.T,regie:shot?shot.art:(scRegie.z?scRegie.z.aktuell.text:null),aktiv:aktiver?aktiver.n:null,figuren:figuren.length,jubel};
    // Lesestand der Doppelbuehne (Pruefung und HUD "Spielerlebnis", S6): Gunst, Runde, Rollen mit Abstand des Ensembles zum Act, Acts
    if(doppel&&gunst){
      const DP0=showcaseDoppelPlan();
      const abst=[]; let maxAbst=0, alleNah=true;
      for(const {u,z,p} of figuren){
        let d=null;
        if(z.rolle==="ensemble"&&z.act){ const q=scSt.pos.get(z.act); if(q){ d=Math.hypot(p.x-q.x,p.y-q.y); maxAbst=Math.max(maxAbst,d); if(d>SHOWCASE_DOPPEL.ringMax)alleNah=false; } }
        abst.push({n:u.n,sabotage:!!z.sabotage,windeAbstand:z.sabotage?Math.round(Math.min(...SC_ANSCHLUSS.winde.map(w=>Math.hypot(p.x-w[0],p.y-w[1])))*100)/100:null,seite:u.side===1?1:0,rolle:z.rolle,abstand:d==null?null:Math.round(d*100)/100,pos:[Math.round(p.x*100)/100,Math.round(p.y*100)/100],ziel:[Math.round(z.x*100)/100,Math.round(z.y*100)/100],r:Math.round(scRadius(u)*100)/100});
      }
      // Nachbesserung S2: kleinster Abstand je Art von Paar (Meter, Fusspunkte) und die kleinste Reserve zum geforderten Mindestabstand (negativ = unterschritten)
      const mA={ensEns:null,actEns:null,helfer:null}; let reserve=null;
      for(let i=0;i<figuren.length;i++)for(let j=i+1;j<figuren.length;j++){
        const A=figuren[i], B=figuren[j], aAct=A.z.rolle==="act", bAct=B.z.rolle==="act"; if(aAct&&bAct)continue;
        const d=Math.hypot(A.p.x-B.p.x,A.p.y-B.p.y), art2=(aAct||bAct)?"actEns":(A.z.rolle==="ensemble"&&B.z.rolle==="ensemble")?"ensEns":"helfer";
        if(mA[art2]==null||d<mA[art2])mA[art2]=d;
        const rs=d-scMinAbst(A.u,B.u,aAct||bAct); if(reserve==null||rs<reserve)reserve=rs;
      }
      const r2=(x)=>x==null?null:Math.round(x*1000)/1000;
      // Gesamtstand ueber alle gezeichneten Bilder dieses Spiels (die Pruefung tastet nur alle paar Bilder ab): kleinste Abstaende, kleinste Reserve, groesster Abstand eines EINGERUECKTEN Ensemble-Mitglieds zum Act
      if(scSt.abstT!=null&&buehneT<scSt.abstT-0.5)scSt.abstGesamt=null;
      scSt.abstT=buehneT;
      const AG=scSt.abstGesamt||(scSt.abstGesamt={ensEns:null,actEns:null,helfer:null,reserve:null,maxEingerueckt:0,bilder:0});
      for(const k2 of ["ensEns","actEns","helfer"])if(mA[k2]!=null&&(AG[k2]==null||mA[k2]<AG[k2]))AG[k2]=mA[k2];
      if(reserve!=null&&(AG.reserve==null||reserve<AG.reserve))AG.reserve=reserve;
      for(const {z,p} of figuren)if(z.rolle==="ensemble"&&z.act&&Math.hypot(z.x-p.x,z.y-p.y)<0.05){ const q=scSt.pos.get(z.act), zq=ziele.get(z.act); if(q&&zq&&Math.hypot(zq.x-q.x,zq.y-q.y)<0.05)AG.maxEingerueckt=Math.max(AG.maxEingerueckt,Math.hypot(p.x-q.x,p.y-q.y)); }
      AG.bilder++;
      scSt.qa.doppel={runde:gr?gr.runde+1:null,R:gunst.R,t:gr?gr.t+1:null,N:gunst.N,gunst:{heim:gunst.seiten[0],gast:gunst.seiten[1],prozent:Math.round(gunst.anteil*100)},
        runden:gunst.runden.map(r=>({r:r.r+1,n:r.n,heim:Math.round(r.h),gast:Math.round(r.a),fertig:r.fertig,sieger:r.sieger})),
        acts:aktive.map(u=>({n:u.n,seite:u.side===1?1:0})),rollen:abst,ensembleMaxAbstand:Math.round(maxAbst*100)/100,ensembleNah:alleNah,
        abstandMin:{ensEns:r2(mA.ensEns),actEns:r2(mA.actEns),helfer:r2(mA.helfer),reserve:r2(reserve)},
        abstandGesamt:{ensEns:r2(AG.ensEns),actEns:r2(AG.actEns),helfer:r2(AG.helfer),reserve:r2(AG.reserve),maxEingerueckt:r2(AG.maxEingerueckt),bilder:AG.bilder},
        tilt:pr?pr.tilt:null,wechselVor:Math.round((buehneT-scSt.wechselSeit)*10)/10,
        // S3: Plan aller Sabotage-Versuche und Wuerfe (Lesestand fuer Pruefskript und HUD), Phase im Durchgang, Schiri
        phase:Math.round((scSt.sabPh||0)*100)/100,schiri:DP0&&DP0.schiri?DP0.schiri.name:null,
        sab:DP0?DP0.runden.flatMap(q=>q.sab.versuche.filter(Boolean).map(v=>({runde:q.r,seite:v.seite,t0:v.t0,saboteur:v.saboteur.n,opfer:v.opfer.n,entscheidung:v.entscheidung,gesehen:v.gesehen,sicht:Math.round(v.sicht*100)/100,strafe:Math.round(v.strafe*1000)/1000,symbol:v.symbol||null}))):[],
        wuerfe:DP0?DP0.runden.flatMap(q=>q.sab.wuerfe.map(w=>({runde:q.r,seite:w.seite,t:w.t,art:w.art,ziel:w.ziel.n}))):[]};
    }
  }
  if(typeof window!=="undefined"){
    window.__showcaseIsoQa=()=>{ const j=(typeof showcaseJuryStand==="function")?showcaseJuryStand():null;   // S4: Jury-Lesestand fuer Pruefskripte
      return {...scSt.qa,aktivIso:showcaseIsoAktiv(),jury:j?{aktiv:j.aktiv,vorbei:j.vorbei,t:isFinite(j.t)?j.t:null,seite:j.aktuelleSeite,ergebnis:j.zeigeErgebnis,gekippt:j.gekippt,zuschlag:Math.round(j.zuschlag),mittel:[j.teams[0].mittel,j.teams[1].mittel]}:null}; };
    window.__showcaseIsoFlach=(v)=>{ const vor=scAnsichtQa; scAnsichtQa=v?"flach":null; return vor; };
  }
  // HUD "SPIELERLEBNIS" (Nachbesserung S2, 18.12.): der Lesestand der Doppelbuehne fuer das Kopfband des Hosts (hudErlebnisStand in 71-01, `basis.showcase`). EINE Quelle: showcaseGunstStand() und showcaseDoppelStand(),
  // dieselben Funktionen wie Kopf (#score), Zwischenstand, Endstand und Buchung (gezeigt = gebucht). Je Runde (so viele wie die groesste Teamgroesse, 2 bis 6): die beiden Acts, der Stand der Rundengunst
  // (nur enthuellte Durchgaenge), Status und Sieger; dazu die Gesamtzahlen (gewonnene Runden, Gleichstand 1/2, und die Gunst-Summe). Reine Anzeige: liest nur, kein rr(), keine Felder an Teilnehmern.
  function showcaseHudBlock(){
    const DP=showcaseDoppelPlan(); if(!DP)return null;
    const g=showcaseGunstStand(); if(!g)return null;
    const solo=showcaseDoppelStand("solo");
    const runden=DP.runden.map((pr,i)=>{
      const q=g.runden[i];
      const status=q.fertig?"fertig":q.n>0?"live":"offen";
      return {r:i+1,status,heim:pr.akt[0]?pr.akt[0].n:null,gast:pr.akt[1]?pr.akt[1].n:null,
        gunst:status==="offen"?null:[Math.round(q.h),Math.round(q.a)],sieger:q.fertig?(q.h>q.a?0:q.h<q.a?1:null):null,
        ensemble:[0,1].map(s=>pr.akt[s]?pr.rollen[s].filter(x=>x.rolle==="ensemble").length:0),
        // S3: nur bereits gezeigte Ereignisse (Durchgang t < n), als Hover-Text der Kachel: Sabotage, Schiri-Urteil, Wuerfe des Publikums mit ihrem Gunst-Abzug
        ereignisse:[
          ...pr.sab.versuche.filter(v=>v&&v.t0<q.n).map(v=>v.saboteur.n+" sabotiert "+v.opfer.n+" mit dem Sandsack (−"+Math.round(SC_SAB.malus*100)+" % Gunst in "+v.wirkT+" Durchgängen)"
            +(v.t0+1<q.n&&v.gesehen?"; "+v.schiri.name+" zeigt "+(v.symbol==="rot"?"Rot":"Gelb")+" (−"+Math.round(v.strafe*100)+" % für "+VEREIN[v.seite].name+")":v.t0+1<q.n&&v.schiri?"; "+v.schiri.name+" hat nichts gesehen":"")),
          ...pr.sab.wuerfe.filter(w=>w.t<q.n).map(w=>"Das Publikum wirft "+(w.art==="tomate"?"eine Tomate":"eine Unterhose")+" auf "+w.ziel.n+" (−"+Math.round(SC_SAB.wurfMalus*100)+" % im Durchgang)")]};
    });
    const jj=(typeof showcaseJuryStand==="function")?showcaseJuryStand():null;
    // S4: Jury-Schluss fuer das Kopfband (nur wenn die Regel gilt; die Zahlen erscheinen erst, wenn die Tafeln gezeigt wurden)
    const jury=jj?{aktiv:jj.aktiv,gezeigt:[0,1].map(s2=>jj.teams[s2].gewertet&&jj.teams[s2].tafeln.some(x=>x.sichtbar)),mittel:[jj.teams[0].mittel,jj.teams[1].mittel],
      ergebnis:jj.zeigeErgebnis,zuschlag:Math.round(jj.zuschlag),gekippt:jj.gekippt}:null;
    const rr=g.runden[g.runde];
    const satz=scStandSatz({namen:[scNm(0),scNm(1)],siege:[solo.a,solo.b],runde:rr,rundeNr:g.runde+1,modusSolo:wertungsModusVon("showcase")==="solo",done,gunst:[showcaseSeitenSumme(0),showcaseSeitenSumme(1)],zahl:fmtBrettpunkte});
    return {runde:g.runde+1,rundenZahl:DP.R,runden,gunst:[g.seiten[0],g.seiten[1]],rundenSiege:[solo.a,solo.b],satz,...(jury?{jury}:{})};
  }
  // </hash-aus>
