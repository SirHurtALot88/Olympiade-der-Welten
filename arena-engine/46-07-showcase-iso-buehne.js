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
  // Stellen fuer die Requisiten, die in S2 geliefert werden (nur Lage und Zweck, nichts wird gezeichnet): Winde/Sandsack ueber dem Platz, Nebelmaschine, Zauberkiste, Mikroständer an der Rampe
  const SC_ANSCHLUSS=Object.freeze({
    winde:[[6.2,7.9],[19.8,7.9]], sandsack:[[9.2,5.1],[16.8,5.1]], nebelmaschine:[[13,1.9]], zauberkiste:[[11.6,3.4],[14.4,3.4]], mikroStaender:[[9.2,8.1],[16.8,8.1]]
  });
  // DOPPELBUEHNE (S2): Umlaufgeschwindigkeit des Ensembles um den Act (rad/s, ein Umlauf in gut 30 s), Lage der Gunst-Plakette an der Rueckwand (Meter in x, Hoehe in Kacheln, y = Abstand zur Wand)
  const SC_DOPPEL=Object.freeze({umlauf:0.2});
  const SC_GUNST=Object.freeze({x0:7.4,x1:18.6,y:0.55,z0:0.85,z1:1.92});
  const scDoppel=()=>typeof showcaseDoppelAktiv==="function"&&showcaseDoppelAktiv();
  const SC_DATEIEN=Object.freeze({
    boden:"../sprites/arena/boden_pflaster.png", stein:"../sprites/arena/boden_stein.png",
    pub_sa:"../sprites/arena/tdm/publikum_sitz_a.png", pub_sb:"../sprites/arena/tdm/publikum_sitz_b.png", pub_ja:"../sprites/arena/tdm/publikum_jubel_a.png", pub_jb:"../sprites/arena/tdm/publikum_jubel_b.png",
    fans:"../sprites/welten/zf-requisiten/wuestenpfad/zuschauer.png", zus_a:"../sprites/welten/hoelle/zuschauer_a.png", zus_b:"../sprites/welten/hoelle/zuschauer_b.png",
    fackel:"../sprites/arena/fackel.png", ziel:"../sprites/arena/showcase/showcase-zielscheibe.png", fels:"../sprites/arena/showcase/showcase-felsbrocken.png"});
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
    if(scDoppel())return scRegieDoppel(art);   // Doppelbuehne: Ereignisse aus dem Plan der Runden (s. u.)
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
    const akt=scDoppel()?null:showcaseAktiver();   // Doppelbuehne: zwei Acts, die Regie waehlt den Platz selbst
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

  // ---------------- Figuren ----------------
  // Bildrichtung aus einem Bodenvektor (dx,dy in Metern) ueber die Raute: Bildschirmrichtung fuer blickAusWinkel
  const scBildRichtung=(kr,dx,dy)=>[kr.ans.a*dx+kr.ans.c*dy, kr.ans.b*dx+kr.ans.d*dy];
  function scFigurPos(u,ziel,dt){
    let p=scSt.pos.get(u);
    if(!p){ p={x:ziel.x,y:ziel.y,vx:0,vy:0,bewegt:false}; scSt.pos.set(u,p); return p; }
    const dx=ziel.x-p.x, dy=ziel.y-p.y, d=Math.hypot(dx,dy);
    // Doppelbuehne: das Ensemble kreist langsam um seinen Act; ist es angekommen, geht es auf dem wandernden Ringpunkt mit (Laufrichtung = Tangente)
    if(ziel.umlauf&&d<0.4&&dt>0){ p.x=ziel.x; p.y=ziel.y; p.vx=ziel.tx; p.vy=ziel.ty; p.bewegt=true; return p; }
    if(dt>0&&d>0.03){
      const v=Math.min(d,Math.max(1.2,Math.min(5.2,d*3.2))*dt);
      p.x+=dx/d*v; p.y+=dy/d*v; p.vx=dx/d; p.vy=dy/d; p.bewegt=d-v>0.06||v>0.02;
    }else if(d<=0.03){ p.bewegt=false; }
    else{ p.bewegt=p.bewegt&&d>0.06; }
    return p;
  }
  function scFigurZeichnen(kr,u,fx,fy,sx,sy,bewegt,fn){
    const r=blickAusWinkel(u,sx,sy);
    const vx0=u.vx, vy0=u.vy, sp=bewegt?12:2.9;
    u.vx=(r===1)?-sp:(r===3)?sp:0; u.vy=(r===0)?-sp:(r===2)?sp:0;
    ctx.save();
    try{ ctx.translate(fx,fy); ctx.scale(kr.fig,kr.fig); fn(); }
    finally{ ctx.restore(); u.vx=vx0; u.vy=vy0; }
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
          ctx.save(); ctx.globalAlpha=1-f*0.7; ctx.translate(b[0],b[1]); ctx.rotate(f*0.5); ctx.drawImage(im,-w/2,-h*0.92+f*h*0.1,w,h); ctx.restore();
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
    return {L,urteil,goldSeit};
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
  function scPublikumListe(kr,liste,jubel,staerke){
    const S=SC_W, T=kr.T, sitz=["pub_sa","pub_sb","zus_a","pub_sb","fans","pub_sa","zus_b"], jub=["pub_ja","pub_jb","zus_a","pub_jb","fans","pub_ja","zus_b"];
    for(let row=0;row<4;row++){
      const yy=11.6+row*1.3, f=0.45+row*0.08;
      for(let x0=3.2+(row%2)*1.05,ix=0;x0<22.8;x0+=2.1,ix++){
        const jit=scH(ix,row,41); if(jit<0.1)continue;
        if(yy<=S.STEG2+0.6&&x0>S.STEG0-0.2&&x0<S.STEG1+0.2)continue;
        const x=x0+jit*0.5-0.1, v=Math.floor(scH(ix,row,7)*sitz.length);
        // Doppelbuehne: jubel/staerke je Haelfte (links Heim, rechts Gast); sonst ein Wert fuers ganze Publikum
        const hj=Array.isArray(jubel)?jubel[x<S.MITTE?0:1]:jubel, hs=Array.isArray(staerke)?staerke[x<S.MITTE?0:1]:staerke;
        const name=(hj&&scH(ix,row,3)<0.35+hs*0.5)?jub[v]:sitz[v];
        const wipp=Math.max(0,Math.sin(buehneT*(3.4+jit*2.6)+ix*2.1))*(hj?T*0.09:T*0.025);
        liste.push({key:x+yy,zeichne:()=>{
          const im=scDunkel(name,f); if(!im)return;
          const b=scP(kr,x,yy,row*0.06), w=T*1.0*(im.width/64), h=im.height*w/im.width;
          ctx.drawImage(im,b[0]-w/2,b[1]-h-wipp,w,h);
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
  // Regie der Doppelbuehne: Rundenbeginn (mittel, beide Acts im Bild), Ensemble-Einsatz (nah am Act), Fuehrungswechsel, Rundenende, staerkster Durchgang, Buzzer. Zeiten aus den Gruppen des Plans.
  function scRegieDoppel(art){
    const DP=showcaseDoppelPlan(); if(!DP)return [];
    const ev=[], tick=(art.rundenDauer||1)*SHOWCASE_DOPPEL.tickFaktor, rest=Math.max(Math.max(0,buehneAkt||0),Math.max(0,(buehneBlockPauseBis||0)-buehneT));
    let hoechste=0; for(const u of TEILNEHMER)if(u.runden)for(const r of u.runden)if(r&&r.punkte>hoechste)hoechste=r.punkte;
    const g0=buehneZeiger>=DP.queueLaenge?DP.gruppen.length:DP.gruppeVonIdx[buehneZeiger];
    const mitte={gx:13,gy:5.4,figuren:null};
    let pause=0;
    for(let gi=g0;gi<DP.gruppen.length&&ev.length<40;gi++){
      const g=DP.gruppen[gi], pr=DP.runden[g.runde];
      if(gi>g0&&g.t===0)pause+=BUEHNE_BLOCK_PAUSE;
      const zeit=buehneT+rest+(gi-g0)*tick+pause, nm=(s)=>pr.akt[s]?pr.akt[s].n:"–";
      if(g.t===0)ev.push({id:"ra"+g.runde,zeit,ort:mitte,wichtigkeit:5,etiketten:["entscheidung"],text:"Runde "+(g.runde+1)+": "+nm(0)+" gegen "+nm(1),grund:"zwei Acts stehen gleichzeitig auf der Bühne",ortName:"Bühne"});
      if(g.t===2){
        const anz=[0,1].map(s=>pr.akt[s]?pr.rollen[s].filter(x=>x.rolle==="ensemble").length:0);
        if(anz[0]+anz[1]>0){ const s=anz[1]>anz[0]?1:0, pl=SC_PLATZ[s];
          ev.push({id:"en"+g.runde,zeit,ort:{gx:pl.x,gy:pl.y+0.3,figuren:null},wichtigkeit:7,etiketten:["entscheidung"],text:"Das Ensemble von "+VEREIN[s].name+" tritt zu "+nm(s)+" an",grund:"das Ensemble schiebt die Gunst an",ortName:"Bühne"}); }
      }
      if(pr.wechsel.includes(g.t)){ const f=pr.fuehrer[g.t]; ev.push({id:"w"+gi,zeit,ort:mitte,wichtigkeit:6,etiketten:["fuehrung"],text:"Die Gunst kippt zu "+VEREIN[f].name,grund:"das Publikum wechselt die Seite",ortName:"Bühne"}); }
      if(g.t===DP.N-1){ const h=Math.round(pr.cumH[g.t]), a=Math.round(pr.cumA[g.t]);
        ev.push({id:"re"+g.runde,zeit:zeit+0.4,ort:mitte,wichtigkeit:6,etiketten:["entscheidung"],text:"Runde "+(g.runde+1)+(h===a?" bleibt unentschieden":" geht an "+VEREIN[h>a?0:1].name)+" ("+h+" : "+a+")",grund:"die Runde ist gespielt",ortName:"Bühne"}); }
      for(const u of g.us){
        const r=u.runden[g.t]; if(!r)continue; const platz=SC_PLATZ[u.side===1?1:0];
        if(r.ereignis===art.failWort)ev.push({id:"f"+gi+u.id,zeit,ort:{gx:platz.x,gy:platz.y,figuren:null},wichtigkeit:4,etiketten:["foul"],text:"Buzzer bei "+u.n,grund:"die Jury buzzert",ortName:"Bühne"});
        else if(hoechste>0&&r.punkte>=hoechste)ev.push({id:"h"+gi+u.id,zeit,ort:{gx:platz.x,gy:platz.y,figuren:null},wichtigkeit:7,etiketten:["entscheidung"],text:"Höhepunkt bei "+u.n,grund:"der stärkste Durchgang des Abends fällt",ortName:"Bühne"});
      }
    }
    return ev;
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
    const kr=scRegieKamera(basis,art)||basis;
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
      const dreh=(side===0?1:-1), R=SHOWCASE_DOPPEL.ringR;
      ens.forEach((u,j)=>{ const w=0.5+dreh*buehneT*SC_DOPPEL.umlauf+j*6.2832/ens.length;
        ziele.set(u,{x:pl.x+Math.cos(w)*R,y:pl.y+Math.sin(w)*R,rolle:"ensemble",act,idx:j,umlauf:true,tx:-Math.sin(w)*dreh,ty:Math.cos(w)*dreh}); });
      hel.forEach((u,j)=>ziele.set(u,{...SC_GASSE(side,j),rolle:"helfer",act:null,idx:j}));
    }
    // die Jury schaut auf den Act mit den meisten X der Wand
    const jury=doppel?aktive.reduce((b,u)=>((u.vizXWand||0)>((b&&b.vizXWand)||0)?u:b),aktiver):aktiver;
    const jz=scJuryZustand(jury);
    const figuren=[];
    for(const side of [0,1])for(const u of TEILNEHMER.filter(x=>x.side===side)){ const z=ziele.get(u); figuren.push({u,z,p:scFigurPos(u,z,dt)}); }
    // Bodenlicht der Plaetze (unter den Figuren)
    for(const s of [0,1]){
      const pl=SC_PLATZ[s], an=aktive.some(u=>sv(u)===s), c=scP(kr,pl.x,pl.y,S.ZB);
      ctx.save(); ctx.translate(c[0],c[1]); ctx.scale(1,0.5); ctx.globalCompositeOperation="lighter";
      const R=kr.T*(an?1.75:1.2), gr2=ctx.createRadialGradient(0,0,0,0,0,R);
      gr2.addColorStop(0,an?"rgba(255,236,170,.42)":scRgba(farben[s],0.10)); gr2.addColorStop(0.7,an?"rgba(255,232,150,.18)":scRgba(farben[s],0.04)); gr2.addColorStop(1,"rgba(255,232,150,0)");
      ctx.fillStyle=gr2; ctx.beginPath(); ctx.arc(0,0,R,0,6.2832); ctx.fill(); ctx.restore();
    }
    // Doppelbuehne: der Ensemble-Kreis (gestrichelt, in Teamfarbe) um jeden Act mit Ensemble, Radius wie die Anordnung der Figuren
    if(doppel)for(const s of [0,1]){
      const act=aktive.find(u=>sv(u)===s); if(!act)continue;
      if(![...ziele.values()].some(z=>z.rolle==="ensemble"&&z.act===act))continue;
      const pl=SC_PLATZ[s], R=SHOWCASE_DOPPEL.ringR;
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
    scPublikumListe(kr,liste,doppel?jubelS:jubel,doppel?scSt.jubelSt:scSt.applausStaerke);
    for(const a of aktive)scRequisitenListe(kr,a,liste);
    if(gunst)liste.push({key:0.5,zeichne:()=>scGunstZeichnen(kr,gunst,farben,kurz)});
    const beschriftung=[];
    for(const {u,z,p} of figuren){
      const ist=z.rolle==="act", seite=sv(u), rolle=z.rolle, jb=doppel&&buehneT<scSt.jubelBis[seite];
      liste.push({key:p.x+p.y+(ist?0.02:0),zeichne:()=>{
        const b=scP(kr,p.x,p.y,S.ZB);
        // Schatten und Teamring am Boden
        ctx.save(); ctx.translate(b[0],b[1]);
        ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(0,0,kr.ringRx*1.1,kr.ringRy*1.1,0,0,6.2832); ctx.fill();
        ctx.strokeStyle=farben[seite]; ctx.lineWidth=Math.max(1.2,kr.T*(ist?0.04:0.028)); ctx.globalAlpha=ist?0.95:0.75; ctx.beginPath(); ctx.ellipse(0,0,kr.ringRx,kr.ringRy,0,0,6.2832); ctx.stroke(); ctx.restore();
        // Blick: in Laufrichtung, im Stehen der Aktive zum Publikum (vorn), Ensemble zum Act, Wartende zur Buehne
        let sx,sy;
        if(p.bewegt){ const v=scBildRichtung(kr,p.vx,p.vy); sx=v[0]; sy=v[1]; }
        else if(ist){ sx=0; sy=1; }
        else if(rolle==="ensemble"||rolle==="helfer"){ const pl=SC_PLATZ[seite], v=scBildRichtung(kr,pl.x-p.x,pl.y-p.y); sx=v[0]; sy=v[1]; }
        else{ const v=scBildRichtung(kr,seite===0?1:-1,0.15); sx=v[0]; sy=v[1]; }
        const skala=ist?1.08:1;
        // Helfer rufen und klatschen in der Gasse, das Ensemble huepft beim Jubel der eigenen Haelfte
        const hup=rolle==="helfer"?(jb?3.6:1.1)*Math.abs(Math.sin(buehneT*(jb?9:4.2)+z.idx*1.7)):(rolle==="ensemble"&&jb&&!p.bewegt?2.8*Math.abs(Math.sin(buehneT*9+z.idx*1.3)):0);
        scFigurZeichnen(kr,u,b[0],b[1],sx,sy,p.bewegt,()=>{
          if(skala!==1)ctx.scale(skala,skala);
          if(hup>0)ctx.translate(0,-hup);
          if(ist)scActZeichnen(u,art); else zeichneSprite(ctx,u,0,-19);
          if(rolle==="helfer"&&hup>2.4){ ctx.strokeStyle="#f6c750"; ctx.lineWidth=1.4; ctx.beginPath(); for(const sg of [-1,1]){ ctx.moveTo(sg*8,-50); ctx.lineTo(sg*12,-54); ctx.moveTo(sg*9,-45); ctx.lineTo(sg*14,-46); } ctx.stroke(); }
        });
      }});
      beschriftung.push({u,z,p,ist,seite,rolle});
    }
    liste.sort((a,b)=>a.key-b.key);
    for(const it of liste)it.zeichne();
    // Lichtkegel der Aktiven (additiv, ueber den Figuren, dezent); mit Ensemble breiter
    for(const a of aktive){
      const s=sv(a), pl=SC_PLATZ[s], hoch=scP(kr,pl.x,pl.y,S.ZB+3.3), fuss=scP(kr,pl.x,pl.y,S.ZB);
      const nE=doppel?[...ziele.values()].filter(z=>z.rolle==="ensemble"&&z.act===a).length:0, rr0=kr.T*(1.5+nE*0.12);
      const gr2=ctx.createLinearGradient(0,hoch[1],0,fuss[1]); gr2.addColorStop(0,"rgba(255,236,170,0)"); gr2.addColorStop(1,"rgba(255,232,150,"+(0.15+nE*0.02)+")");
      ctx.save(); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=gr2; ctx.beginPath(); ctx.moveTo(hoch[0]-kr.T*0.18,hoch[1]); ctx.lineTo(hoch[0]+kr.T*0.18,hoch[1]); ctx.lineTo(fuss[0]+rr0,fuss[1]); ctx.lineTo(fuss[0]-rr0,fuss[1]); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    // Namen: Kuerzel unter den Fuessen mit Rolle, beim Aktiven Name und Act ueber dem Kopf, in der Doppelbuehne dazu der Ensemble-Zuschlag
    for(const {u,z,p,ist,seite,rolle} of beschriftung){
      const b=scP(kr,p.x,p.y,S.ZB);
      if(ist){
        const name=u.n.length>16?u.n.slice(0,15)+"…":u.n, y=Math.max(b[1]-kr.fig*105,Math.min(H*0.2,b[1]-6));
        scText(name,b[0],y,farben[seite],10.5,"700");
        const ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct);
        if(ACT){ const label=ACT.label.toUpperCase(), bw=label.length*5.6+14, by=y+9;
          ctx.fillStyle="rgba(20,12,26,.78)"; ctx.fillRect(b[0]-bw/2,by,bw,13); ctx.strokeStyle="rgba(246,199,80,.55)"; ctx.lineWidth=1; ctx.strokeRect(b[0]-bw/2,by,bw,13);
          ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f6c750"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(label,b[0],by+7); }
        if(doppel&&pr){ const v=(seite===0?pr.tilt:-pr.tilt)*100, anz=[...ziele.values()].filter(q=>q.rolle==="ensemble"&&q.act===u).length;
          scText(anz?"Ensemble "+(Math.abs(v)<0.05?"±0":(v>0?"+":"−")+Math.abs(v).toFixed(1).replace(".",","))+" %":"ohne Ensemble",b[0],y-11,"#f6c750",8.5,"700"); }
        // Nahaufnahme: die Plakette an der Rueckwand liegt dann ausserhalb des Bildes, deshalb ein kleiner Gunst-Balken ueber dem Act (dieselbe Zahl wie die Plakette)
        if(doppel&&gunst&&(kr.zoom||1)>1.05){ const bw=72, bh=5, bx=b[0]-bw/2, by=y-26, pz=Math.round(gunst.anteil*100);
          ctx.fillStyle="rgba(10,6,12,.85)"; ctx.fillRect(bx-1.5,by-1.5,bw+3,bh+3); ctx.fillStyle=farben[0]; ctx.fillRect(bx,by,bw*gunst.anteil,bh); ctx.fillStyle=farben[1]; ctx.fillRect(bx+bw*gunst.anteil,by,bw*(1-gunst.anteil),bh);
          ctx.fillStyle="#fff6d0"; ctx.fillRect(bx+bw*gunst.anteil-0.75,by-2,1.5,bh+4);
          scText(String(pz),bx-9,by+bh/2,"#fff6e6",8.5,"700"); scText(String(100-pz),bx+bw+9,by+bh/2,"#fff6e6",8.5,"700"); }
      }else{
        if(doppel&&(rolle==="ensemble"||rolle==="helfer")){
          // ein Schild je Figur: Kuerzel und Rolle, in Teamfarbe gerahmt (Ensemble gold getoent, Helfer grau)
          const lb=kernKuerzel(u)+" · "+(rolle==="ensemble"?"ENSEMBLE":"HELFER"), bw=lb.length*4.5+10, by=b[1]+kr.ringRy+2;   // gleich unter dem Teamring, auch in der Nahaufnahme
          ctx.fillStyle=rolle==="ensemble"?"rgba(60,40,12,.85)":"rgba(24,24,34,.85)"; ctx.fillRect(b[0]-bw/2,by,bw,11); ctx.strokeStyle=farben[seite]; ctx.lineWidth=1.2; ctx.strokeRect(b[0]-bw/2,by,bw,11);
          ctx.font="700 7.5px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif"; ctx.fillStyle=rolle==="ensemble"?"#f6c750":"#c8d0de"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(lb,b[0],by+6);
        }else scText(kernKuerzel(u),b[0],b[1]+kr.ringRy*2.3,farben[seite],8.5,"700");
      }
    }
    // Rote Flut der Rueckwand beim dritten X, goldener Buzzer
    if(jury&&jury.vizXFlutSeit!=null){ const sx2=buehneT-jury.vizXFlutSeit; if(sx2<0.6){ ctx.globalAlpha=(1-sx2/0.6)*0.35; ctx.fillStyle="#ff2d2d"; ctx.fillRect(0,0,W,H*0.5); ctx.globalAlpha=1; } }
    if(jz.goldSeit!=null){
      const s2=jz.goldSeit, alpha=s2<1.6?1:Math.max(0,1-(s2-1.6)/0.6), u0=TEILNEHMER.reduce((a,x)=>(x.vizGoldBuzzerSeit!=null&&(!a||x.vizGoldBuzzerSeit>a.vizGoldBuzzerSeit))?x:a,null);
      ctx.save(); ctx.globalAlpha=alpha*0.4; const gl=ctx.createRadialGradient(W/2,H*0.4,10,W/2,H*0.4,W*0.6); gl.addColorStop(0,"rgba(255,215,110,.6)"); gl.addColorStop(1,"rgba(255,215,110,0)"); ctx.fillStyle=gl; ctx.fillRect(0,0,W,H);
      ctx.globalAlpha=alpha;
      for(let i=0;i<24;i++){ const h=cypherHash(u0?u0.id:0,i), cx=(h%97)/97*W, cy=((s2*(60+h%40))%H+((h>>3)%40)); ctx.fillStyle=(h%3===0)?"#f6c750":((h%3===1)?"#ff9a3c":"#fff6d0"); ctx.save(); ctx.translate(cx,cy); ctx.rotate(((h>>5)%628)/100); ctx.fillRect(-2.5,-4,5,8); ctx.restore(); }
      ctx.restore();
    }
    // Schwebetexte der Buehne (wie bisher)
    for(const f of floats){
      if(f._teilnehmer==null)continue;
      const u=TEILNEHMER.find(x=>x.id===f._teilnehmer), p=u&&scSt.pos.get(u); if(!p)continue;
      const b=scP(kr,p.x,p.y,S.ZB);
      ctx.globalAlpha=Math.max(0,f.life); ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
      ctx.fillText(f.txt,b[0],b[1]-kr.fig*100-((1-f.life)*20)); ctx.globalAlpha=1;
    }
    // Vignette
    const vg=ctx.createRadialGradient(W/2,H/2,H*0.5,W/2,H/2,W*0.62); vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,.5)"); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    scSt.qa={t:buehneT,zoom:kr.zoom||1,T:kr.T,regie:scRegie.z?scRegie.z.aktuell.text:null,aktiv:aktiver?aktiver.n:null,figuren:figuren.length,jubel};
    // Lesestand der Doppelbuehne (Pruefung und HUD "Spielerlebnis", S6): Gunst, Runde, Rollen mit Abstand des Ensembles zum Act, Acts
    if(doppel&&gunst){
      const abst=[]; let maxAbst=0, alleNah=true;
      for(const {u,z,p} of figuren){
        let d=null;
        if(z.rolle==="ensemble"&&z.act){ const q=scSt.pos.get(z.act); if(q){ d=Math.hypot(p.x-q.x,p.y-q.y); maxAbst=Math.max(maxAbst,d); if(d>SHOWCASE_DOPPEL.ringMax)alleNah=false; } }
        abst.push({n:u.n,seite:u.side===1?1:0,rolle:z.rolle,abstand:d==null?null:Math.round(d*100)/100});
      }
      scSt.qa.doppel={runde:gr?gr.runde+1:null,R:gunst.R,t:gr?gr.t+1:null,N:gunst.N,gunst:{heim:gunst.seiten[0],gast:gunst.seiten[1],prozent:Math.round(gunst.anteil*100)},
        runden:gunst.runden.map(r=>({r:r.r+1,n:r.n,heim:Math.round(r.h),gast:Math.round(r.a),fertig:r.fertig,sieger:r.sieger})),
        acts:aktive.map(u=>({n:u.n,seite:u.side===1?1:0})),rollen:abst,ensembleMaxAbstand:Math.round(maxAbst*100)/100,ensembleNah:alleNah,
        tilt:pr?pr.tilt:null,wechselVor:Math.round((buehneT-scSt.wechselSeit)*10)/10};
    }
  }
  if(typeof window!=="undefined"){
    window.__showcaseIsoQa=()=>({...scSt.qa,aktivIso:showcaseIsoAktiv()});
    window.__showcaseIsoFlach=(v)=>{ const vor=scAnsichtQa; scAnsichtQa=v?"flach":null; return vor; };
  }
  // </hash-aus>
