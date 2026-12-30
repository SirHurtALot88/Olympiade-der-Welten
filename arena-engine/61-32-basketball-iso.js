  // <hash-aus> BASKETBALL ISO (22.12.): Basketball auf der Feld-Iso-Buehne (61-30) nach Mockup basketball-varianten-15-12; reine Anzeige, kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== BASKETBALL IN DER RAUTE: HALLE, PARKETT, KOERBE, BALL ================================================================
  // Gezeigt wird nur, was der Motor rechnet: Positionen und Deckung (FSTEAM), Ball (fsBall, fsLive.ball), Wurf-/Pass-Flug, Freiwurf,
  // Schiedsrichter (fsSchiri) und die Schwebetexte. Weltmass = Meter (BK_FIBA: 28 x 15 m). Zuschauer und Schiri kommen aus 61-31 bzw. 61-30.
  // Der Dreier-Shootout (32-02) hat auf derselben Halle seine eigene Anmeldung (61-33). Schalter und Rueckweg: s. 61-30.
  const bbIsoZpm=(kr)=>30*kr.fig;                        // Bildpunkte je Meter Hoehe (Figur etwa 2 m)
  const bbIsoP=(kr,x,y,h)=>{ const p=kernPunkt(kr,x,y); p[1]-=(h||0)*bbIsoZpm(kr); return p; };
  const bbIsoMeter=(a,b)=>Math.hypot((a.x-b.x)/BK_FIBA.mx,(a.y-b.y)/BK_FIBA.my);
  const bbIsoAlle=()=>FSTEAM[0].concat(FSTEAM[1]);
  const bbIsoMann=(id)=>id==null?null:bbIsoAlle().find(u=>u.id===id)||null;
  const bbIsoFarbe=(seite)=>css(seite?"--away":"--home");
  function bbIsoLinie(punkte,farbe,breite,zu){
    ctx.beginPath(); punkte.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
    if(zu)ctx.closePath(); ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.stroke();
  }

  // ---- Die Halle: Waende und Tribuene auf den fernen Seiten, Baenke, Banden und Zuschauer auf den nahen ----------------------
  // Weltmass in Leinwandpunkten: Spielfeld x 74..1166, y 60..410. x0 = linke Stirnwand, vorn = Fuss der Tribuene.
  const BB_HALLE={x0:W*0.06-95,x1:W*0.94+95,vorn:60-26,reihe:19,stufe:0.34,reihen:4,bankY:H-60+50,bandeY:H-60+92};
  // Zuschauer: die freigestellten Fan-Gruppen der Zeitfahr-Welten (vier Voelker gemischt), "so" blickt zur Kamera hin, "no" von ihr weg.
  let bbIsoFans=null;
  function bbIsoFanBilder(){
    if(!bbIsoFans){
      const gebiete=["frostpass","hoellenschlund","moorwald"], lade=(b)=>gebiete.map(g=>feldIsoBild("/sprites/welten/zf-zuschauer/"+g+"/zuschauer_"+b+".png"));
      bbIsoFans={so:lade("so").concat(feldIsoBild("/sprites/welten/zf-requisiten/wuestenpfad/zuschauer.png")),no:lade("no")};
    }
    return bbIsoFans;
  }
  // Seite, die gerade jubelt (letzter Korb): 0 Heim, 1 Gast, sonst -1
  function bbIsoJubel(){
    if(BD)return bdIsoJubel();   // Dreier (61-33): dort gibt es keine Korb-Effekte, der letzte Treffer steht in BD.wuerfe
    const e=bkFx.length?bkFx[bkFx.length-1]:null;
    return e&&e.art==="treffer"&&bkAnzeigeUhr-e.t0<1.6?(e.links?1:0):-1;
  }
  // Vordere Reihen sitzen im Halbdunkel: je Bild einmal abgedunkelt (ctx.filter waere je Frame viel zu langsam).
  const bbIsoDunkelFans=new WeakMap();
  function bbIsoDunkel(im){
    let c=bbIsoDunkelFans.get(im);
    if(!c){
      c=document.createElement("canvas"); c.width=im.naturalWidth; c.height=im.naturalHeight;
      const g=c.getContext("2d"); g.drawImage(im,0,0); g.globalCompositeOperation="source-atop"; g.fillStyle="rgba(10,8,18,.34)"; g.fillRect(0,0,c.width,c.height);

      bbIsoDunkelFans.set(im,c);
    }
    return c;
  }
  // Eine Zuschauergruppe mit Fussmitte im Bild; Teamfarbe nur als Fahne. side = wem sie die Daumen drueckt.
  function bbIsoGruppe(kr,px,py,side,hash,blick,spiegeln,dunkel){
    if(px<-90||px>W+90||py<-10||py>H+90)return;
    const B=bbIsoFanBilder()[blick], im=B[Math.floor(hash*997)%B.length]; if(!feldIsoDa(im))return;
    const f=1.22*kr.fig, bw=im.naturalWidth*f, bh=im.naturalHeight*f;
    const hops=bbIsoJubel()===side?Math.abs(Math.sin((BD?fsT:bkAnzeigeUhr)*9+hash*7))*9*kr.fig:Math.sin(fsT*(2+hash*2)+hash*40)>0.95?3:0;
    ctx.save(); ctx.translate(px,py-hops); if(spiegeln)ctx.scale(-1,1);
    ctx.drawImage(heimatArena()?heimatFan(dunkel?bbIsoDunkel(im):im):dunkel?bbIsoDunkel(im):im,-bw/2,-bh,bw,bh); ctx.restore();
    if(hash>0.62){
      const x=px+(hash-0.8)*bw*1.6, y=py-bh*0.78-hops, w=Math.sin(fsT*4+hash*30)*3;
      bbIsoLinie([[x,y+bh*0.3],[x,y-bh*0.38]],"#1a1d26",2);
      ctx.fillStyle=bbIsoFarbe(side); ctx.beginPath(); ctx.moveTo(x,y-bh*0.38); ctx.lineTo(x+19*kr.fig,y-bh*0.3+w); ctx.lineTo(x,y-bh*0.12); ctx.closePath(); ctx.fill();
    }
  }
  function bbIsoHintergrund(kr){
    const G=BB_HALLE, x0=G.x0, hinten=G.vorn-G.reihen*G.reihe, xEnde=W*0.94+900, yEnde=H+420;
    // Beim Heimspiel eines Klubs mit eigener Kulisse (61-36) sind die Waende nur Bruestung, darueber Himmel und Stadt.
    const heimat=heimatArena(), wh=heimat?HEIMAT_BRUESTUNG:9;
    if(heimat)heimatHimmel(kr,heimat); else { ctx.fillStyle="#15121a"; ctx.fillRect(0,0,W,H); }
    // Rueckwand hinter der Tribuene und Stirnwand links, beide bis ueber den Bildrand
    fbIsoFlaeche(kr,[[x0,hinten,0],[xEnde,hinten,0],[xEnde,hinten,wh],[x0,hinten,wh]],heimat?heimat.wand[0]:"#231e2a");
    fbIsoFlaeche(kr,[[x0,hinten,0],[x0,yEnde,0],[x0,yEnde,wh],[x0,hinten,wh]],heimat?heimat.wand[1]:"#2b2530");
    fbIsoFlaeche(kr,[[x0,hinten,2.3],[x0,yEnde,2.3],[x0,yEnde,2.55],[x0,hinten,2.55]],heimat?heimat.leiste[0]:"#4a3c4a");
    fbIsoFlaeche(kr,[[x0,hinten,2.3],[xEnde,hinten,2.3],[xEnde,hinten,2.55],[x0,hinten,2.55]],heimat?heimat.leiste[1]:"#3d3244");
    for(let y=70,i=0;y<yEnde-60;y+=112,i++){
      fbIsoFlaeche(kr,[[x0,y,2.2],[x0,y+36,2.2],[x0,y+36,0.8],[x0,y+18,0.45],[x0,y,0.8]],bbIsoFarbe(i%2));
      if(heimat)heimatZeichen(kr,heimat,(u,v)=>[x0,y+36-u,0.55+v*1.6]);
    }
    if(!heimat)for(let x=x0+90,i=0;x<xEnde;x+=190,i++)fbIsoFlaeche(kr,[[x,hinten,4.4],[x+60,hinten,4.4],[x+60,hinten,2.9],[x+30,hinten,2.55],[x,hinten,2.9]],bbIsoFarbe(i%2));
    // Beim Heimspiel haengen die Banner der Rueckwand tiefer (unter der Bruestung) und tragen das Zeichen des Ortes.
    if(heimat)for(let x=x0+90,i=0;x<xEnde;x+=190,i++){
      fbIsoFlaeche(kr,[[x,hinten,2.5],[x+60,hinten,2.5],[x+60,hinten,1.45],[x+30,hinten,1.2],[x,hinten,1.45]],bbIsoFarbe(i%2));
      heimatZeichen(kr,heimat,(u,v)=>[x+u*60/36,hinten,1.35+v*1.1]);
    }
    // Tribuene: von hinten nach vorn, lockere gemischte Gruppen, links Heim, rechts Gast
    for(let k=G.reihen-1;k>=0;k--){
      const ya=G.vorn-k*G.reihe, yb=ya-G.reihe, h0=k*G.stufe, h1=(k+1)*G.stufe;
      fbIsoFlaeche(kr,[[x0,yb,h1],[xEnde,yb,h1],[xEnde,ya,h1],[x0,ya,h1]],heimat?heimat.rang[k%2?0:1]:k%2?"#4a4652":"#433f4b");
      fbIsoFlaeche(kr,[[x0,ya,h1],[xEnde,ya,h1],[xEnde,ya,h0],[x0,ya,h0]],heimat?heimat.stufe:"#28252f");
      for(let i=0,x=x0+30+(k%2)*46;x<xEnde;i++,x+=94){
        const z=kernHash(i,k,57); if(z<0.2)continue;
        const p=fbIsoHoch(kr,x+z*18,ya-G.reihe*0.5,h1);
        bbIsoGruppe(kr,p[0],p[1]+3,x<W/2?0:1,kernHash(k,i,91),"so",false,false);
      }
      fbIsoFlaeche(kr,[[x0,yb,h1],[xEnde,yb,h1],[xEnde,ya,h1],[x0,ya,h1]],"rgba(10,8,18,"+(0.11*k).toFixed(2)+")");
    }
    // Bande vor der ersten Reihe
    fbIsoFlaeche(kr,[[x0,G.vorn+3,0],[xEnde,G.vorn+3,0],[xEnde,G.vorn+3,0.5],[x0,G.vorn+3,0.5]],heimat?heimat.bande:"#1c2230");
    for(let i=0,x=x0+16;x<xEnde-80;i++,x+=104){
      ctx.globalAlpha=0.75; fbIsoFlaeche(kr,[[x,G.vorn+3,0.09],[x+76,G.vorn+3,0.09],[x+76,G.vorn+3,0.41],[x,G.vorn+3,0.41]],bbIsoFarbe(i%2)); ctx.globalAlpha=1;
    }
  }
  // Ein Quader am Boden (Bank, Tisch, Bandenstueck): Deckel, die zwei sichtbaren Seiten.
  function bbIsoKasten(kr,x0,y0,x1,y1,h0,h1,deckel,vorn,seite){
    fbIsoFlaeche(kr,[[x0,y1,h0],[x1,y1,h0],[x1,y1,h1],[x0,y1,h1]],vorn);
    fbIsoFlaeche(kr,[[x1,y0,h0],[x1,y1,h0],[x1,y1,h1],[x1,y0,h1]],seite);
    fbIsoFlaeche(kr,[[x0,y0,h1],[x1,y0,h1],[x1,y1,h1],[x0,y1,h1]],deckel);
  }
  // Alles auf den nahen Seiten: nach Bildtiefe mit den Figuren sortiert, niedrig genug, dass es niemanden im Feld verdeckt.
  function bbIsoNaheSeiten(kr,liste){
    const G=BB_HALLE, tief=(x,y)=>kernPunkt(kr,x,y)[1], sicht=(x,y)=>{ const p=kernPunkt(kr,x,y); return p[0]>-240&&p[0]<W+240&&p[1]>-80&&p[1]<H+160; };
    // Auswechselbaenke (links Heim, rechts Gast) mit Handtuechern und Trinkflaschen, dazwischen der Anschreibetisch
    for(const [x,side] of [[190,0],[360,0],[760,1],[930,1]]){
      if(!sicht(x+70,G.bankY))continue;
      liste.push({t:tief(x+70,G.bankY+16),zeichne:()=>{
        for(const px of [x+4,x+130])bbIsoKasten(kr,px,G.bankY+2,px+8,G.bankY+14,0,0.18,"#2b2f3a","#20232c","#181a21");
        bbIsoKasten(kr,x,G.bankY,x+142,G.bankY+16,0.18,0.25,"#8a6a44","#5f472d","#4a3723");
        bbIsoKasten(kr,x,G.bankY+15,x+142,G.bankY+19,0.25,0.46,"#a98455","#6d5233","#4a3723");
        for(const px of [x+22,x+92])bbIsoKasten(kr,px,G.bankY+2,px+24,G.bankY+12,0.25,0.29,bbIsoFarbe(side),bbIsoFarbe(side),bbIsoFarbe(side));
        for(const px of [x+58,x+68,x+124])bbIsoKasten(kr,px,G.bankY+24,px+6,G.bankY+28,0,0.14,"#dfe9f5","#8fb4d8","#6f93b8");
      }});
    }
    liste.push({t:tief(W/2,G.bankY+20),zeichne:()=>{
      bbIsoKasten(kr,W/2-105,G.bankY,W/2+105,G.bankY+20,0,0.36,"#5a4a5e","#1c2230","#151a24");
      for(let x=W/2-92;x<W/2+70;x+=58)bbIsoKasten(kr,x,G.bankY+20,x+42,G.bankY+21,0.07,0.28,bbIsoFarbe(x<W/2?0:1),bbIsoFarbe(x<W/2?0:1),"#151a24");
      for(const x of [W/2-60,W/2+40])bbIsoKasten(kr,x,G.bankY+6,x+18,G.bankY+12,0.36,0.47,"#20242e","#10131a","#0b0d12");
    }});
    // Banden an der nahen Seitenlinie und hinter dem rechten Korb, dahinter Zuschauer
    for(let x=G.x0+10,i=0;x<G.x1;x+=132,i++){
      if(!sicht(x+66,G.bandeY))continue;
      const f=bbIsoFarbe(i%2);
      liste.push({t:tief(x+66,G.bandeY+8),zeichne:()=>bbIsoKasten(kr,x,G.bandeY,x+124,G.bandeY+8,0,0.26,"#c9ced8",f,"#151a24")});
    }
    for(let y=62,i=0;y<G.bandeY;y+=80,i++){
      if(!sicht(G.x1,y+40))continue;
      const f=bbIsoFarbe(i%2);
      liste.push({t:tief(G.x1+8,y+40),zeichne:()=>bbIsoKasten(kr,G.x1,y,G.x1+8,y+74,0,0.26,"#c9ced8","#151a24",f)});
    }
    for(let r=0;r<3;r++){
      for(let x=G.x0+20+(r%2)*40,i=0;x<G.x1+200;x+=82,i++){
        const y=G.bandeY+40+r*46, z=kernHash(i,r,133); if(z<0.22||!sicht(x,y))continue;
        liste.push({t:tief(x,y),zeichne:()=>{ const p=kernPunkt(kr,x+z*12,y); bbIsoGruppe(kr,p[0],p[1]+6,x<W/2?0:1,kernHash(r,i,77),"no",false,true); }});
      }
      for(let y=80+(r%2)*40,i=0;y<G.bandeY;y+=104,i++){
        const x=G.x1+46+r*44, z=kernHash(i,r,171); if(z<0.22||!sicht(x,y))continue;
        liste.push({t:tief(x,y),zeichne:()=>{ const p=kernPunkt(kr,x,y+z*14); bbIsoGruppe(kr,p[0],p[1]+6,1,kernHash(r,i,79),"no",true,true); }});
      }
    }
  }

  // ---- Parkett und Linien: einmal in eine Zwischenflaeche gemalt (Leinwandpunkte, doppelt fein) ------------------------------
  let bbIsoBodenBild=null, bbIsoBodenSchluessel="";
  const BB_ISO_BODEN={x0:-30,y0:30,w:1300,h:420,f:2};
  function bbIsoBodenBauen(){
    const F=BK_FIBA, gl=W*0.06, gr=W*0.94, oben=60, unten=H-60, my=H/2, B=BB_ISO_BODEN;
    const c=document.createElement("canvas"); c.width=B.w*B.f; c.height=B.h*B.f;
    const g=c.getContext("2d"); g.scale(B.f,B.f); g.translate(-B.x0,-B.y0);
    // Auslauf
    g.fillStyle="#3a2a1e"; g.fillRect(gl-60,oben-26,gr-gl+120,unten-oben+54);
    // Dielen laengs, je Reihe versetzt, fester Tonwert je Diele
    const toene=["#b8844a","#c08d52","#ad7a43","#c4935a"];
    for(let r=0,y=oben;y<unten;r++,y+=8){
      for(let i=0,x=gl-kernHash(r,3,7)*80;x<gr;i++,x+=82){
        const a=Math.max(gl,x), b=Math.min(gr,x+82); if(b<=a)continue;
        g.fillStyle=toene[Math.floor(kernHash(i,r,11)*toene.length)]; g.fillRect(a,y,b-a,Math.min(8,unten-y));
        g.fillStyle="rgba(60,34,14,.35)"; g.fillRect(a,y,1,Math.min(8,unten-y));
      }
      g.fillStyle="rgba(60,34,14,.22)"; g.fillRect(gl,y,gr-gl,0.8);
    }
    // Beide Zonen gleich: Heimfarbe, abgedunkelt, damit sie sich auch bei hellen Farben vom Parkett abhebt
    for(const x of [gl,gr-F.zoneTiefe]){
      g.globalAlpha=0.6; g.fillStyle=bbIsoFarbe(0); g.fillRect(x,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2);
      g.globalAlpha=0.3; g.fillStyle="#1a0f0a"; g.fillRect(x,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2); g.globalAlpha=1;
    }
    // Vereinsnamen hinter den Grundlinien (dort steht niemand davor)
    for(const seite of [0,1]){
      const name=String(VEREIN[seite].name||"").toUpperCase();
      g.fillStyle=bbIsoFarbe(seite); g.fillRect(seite?gr+14:gl-60,oben,46,unten-oben);
      g.save(); g.translate(seite?gr+37:gl-37,my); g.rotate(seite?Math.PI/2:-Math.PI/2); g.scale(1,F.mx/F.my);
      let gr2=22; g.font="400 "+gr2+"px 'RaniraSeason',Georgia,serif";
      const breit=g.measureText(name).width; if(breit>unten-oben-24){ gr2=gr2*(unten-oben-24)/breit; g.font="400 "+gr2+"px 'RaniraSeason',Georgia,serif"; }
      g.textAlign="center"; g.textBaseline="middle"; g.lineWidth=3; g.strokeStyle="rgba(8,10,16,.75)"; g.strokeText(name,0,0); g.fillStyle="#fff8e8"; g.fillText(name,0,0); g.restore();
    }
    g.strokeStyle="rgba(255,255,255,.86)"; g.lineWidth=2.4;
    g.strokeRect(gl,oben,gr-gl,unten-oben);
    g.beginPath(); g.moveTo(W/2,oben); g.lineTo(W/2,unten); g.stroke();
    g.beginPath(); g.ellipse(W/2,my,F.kreisRx,F.kreisRy,0,0,6.3); g.stroke();
    for(const links of [true,false]){
      const x=links?gl:gr, z=links?1:-1, kx=korbXVon(links?1:0), fx=x+z*F.zoneTiefe;
      g.lineWidth=2.4; g.strokeRect(links?x:x-F.zoneTiefe,my-F.zoneHalb,F.zoneTiefe,F.zoneHalb*2);
      g.beginPath(); g.ellipse(fx,my,F.kreisRx,F.kreisRy,0,0,6.3); g.stroke();
      g.beginPath(); g.ellipse(kx,my,F.noChargeRx,F.noChargeRy,0,links?-Math.PI/2:Math.PI/2,links?Math.PI/2:Math.PI*1.5); g.stroke();
      // Dreierlinie: die Linie, an der die Wertung haengt
      const eckX=kx+z*F.eckeLaengeX, phi=Math.asin(F.eckeY/F.dreierRy);
      g.lineWidth=3.2; g.beginPath(); g.moveTo(x,my-F.eckeY); g.lineTo(eckX,my-F.eckeY);
      if(links)g.ellipse(kx,my,F.dreierRx,F.dreierRy,0,-phi,phi,false); else g.ellipse(kx,my,F.dreierRx,F.dreierRy,0,Math.PI+phi,Math.PI-phi,true);
      g.lineTo(x,my+F.eckeY); g.stroke();
    }
    // Lichtkegel auf dem Parkett, zu den Raendern hin dunkler
    for(const [x,y] of [[gl+170,my],[W/2,my],[gr-170,my]]){
      const v=g.createRadialGradient(x,y,10,x,y,230);
      v.addColorStop(0,"rgba(255,238,190,.26)"); v.addColorStop(0.55,"rgba(255,232,180,.10)"); v.addColorStop(1,"rgba(255,232,180,0)");
      g.fillStyle=v; g.fillRect(gl,oben,gr-gl,unten-oben);
    }
    return c;
  }
  function bbIsoBoden(oc){
    const s=[css("--home"),css("--away"),VEREIN[0].name,VEREIN[1].name,document.fonts?document.fonts.status:""].join("|");
    if(!bbIsoBodenBild||s!==bbIsoBodenSchluessel){ bbIsoBodenBild=bbIsoBodenBauen(); bbIsoBodenSchluessel=s; }
    const B=BB_ISO_BODEN;
    // Hallenboden vor den Waenden, damit am Bildrand nichts ins Leere laeuft
    const G=BB_HALLE;
    oc.fillStyle="#2a2428"; oc.fillRect(G.x0,G.vorn,2200,900);
    oc.strokeStyle="rgba(255,255,255,.045)"; oc.lineWidth=1.5; oc.beginPath();
    for(let x=G.x0;x<G.x0+2000;x+=64){ oc.moveTo(x,G.vorn); oc.lineTo(x,G.vorn+800); }
    for(let y=G.vorn;y<G.vorn+800;y+=40){ oc.moveTo(G.x0,y); oc.lineTo(G.x0+2000,y); }
    oc.stroke();
    oc.drawImage(bbIsoBodenBild,B.x0,B.y0,B.w,B.h);
  }

  // ---- Korbanlage, gezeichnet (Pfosten, Glasbrett, Ring, Netz) --------------------------------------------------------------
  // Zwei Ebenen: "hinten" wird mit den Figuren nach Tiefe sortiert, "vorn" (Ringrand, vorderes Netz, beim rechten Korb das Brett) liegt ueber dem Ball.
  function bbIsoKorb(kr,links,vorne){
    const F=BK_FIBA, kx=korbXVon(links?1:0), my=H/2, z=links?-1:1, rx=0.36*F.mx, ry=0.36*F.my;
    const wk=BD?bdIsoKorbStand(links):bkRingWackeln(links);   // Dreier (61-33) rechnet Ring und Netz aus seinen Wuerfen
    const ring=(w,h,f)=>{ const p=bbIsoP(kr,kx+Math.cos(w)*rx*(f||1),my+Math.sin(w)*ry*(f||1),h); return [p[0]+wk.dx*kr.fig,p[1]+wk.dy*kr.fig*1.4]; };
    // hinten = weiter weg von der Kamera (kleineres x+y im Boden)
    const von=vorne?-Math.PI/4:Math.PI*3/4, bogen=(h,f)=>{ const l=[]; for(let i=0;i<=10;i++)l.push(ring(von+Math.PI*i/10,h,f)); return l; };
    const netz=BD?wk.netz:bkNetzZustand(links), unten=2.55-netz*0.18;
    const bx=kx+z*0.4*F.mx, sx=(links?W*0.06:W*0.94)+z*0.7*F.mx;
    const brett=()=>{
      const e=(dy,h)=>bbIsoP(kr,bx,my+dy*F.my,h);
      ctx.beginPath(); [e(-0.9,2.85),e(0.9,2.85),e(0.9,3.95),e(-0.9,3.95)].forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath();
      ctx.fillStyle="rgba(205,228,255,.22)"; ctx.fill(); ctx.strokeStyle="#eef4ff"; ctx.lineWidth=2.2; ctx.stroke();
      bbIsoLinie([e(-0.3,3.05),e(0.3,3.05),e(0.3,3.45),e(-0.3,3.45)],"#e0523c",1.8,true);
    };
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    if(!vorne){
      const boden=kernPunkt(kr,kx,my); ctx.fillStyle="rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(boden[0],boden[1],0.36*kr.T*0.71,0.36*kr.T*0.355,0,0,6.3); ctx.fill();
      const fuss=bbIsoP(kr,sx,my,0), kopf=bbIsoP(kr,sx,my,3.3), arm=bbIsoP(kr,bx,my,3.3);
      feldIsoSchatten(fuss[0],fuss[1],12*kr.fig);
      bbIsoLinie([fuss,kopf,arm],"#141a26",7*kr.fig); bbIsoLinie([fuss,kopf,arm],"#5b6b86",4*kr.fig);
      bbIsoLinie([fuss,bbIsoP(kr,sx,my,1.3)],bbIsoFarbe(links?0:1),9*kr.fig);
      if(links)brett();
    }
    bbIsoLinie([bbIsoP(kr,bx,my,3.05),ring(links?Math.PI:0,3.05)],"#c9ced6",3*kr.fig);
    for(let i=0;i<=5;i++){ const w=von+Math.PI*i/5; bbIsoLinie([ring(w,3.05),ring(w,unten,0.55)],vorne?"rgba(245,248,252,.85)":"rgba(220,228,240,.45)",1.1); }
    bbIsoLinie(bogen(unten,0.55),"rgba(235,240,248,.7)",1);
    bbIsoLinie(bogen(3.05),vorne?"#ff7a33":"#e0611f",(vorne?3.4:2.8)*kr.fig);
    if(vorne&&!links)brett();
    // Wurfuhr ueber dem Brett des angegriffenen Korbs
    const rest=vorne?basketballSchussuhrRest():null;
    if(rest!=null&&fsLive&&fsLive.amBall!=null&&(fsLive.amBall===1)===links){
      const p=bbIsoP(kr,bx,my,4.35), knapp=rest<5;
      ctx.fillStyle=knapp?"rgba(198,42,48,.95)":"rgba(13,19,29,.92)"; ctx.fillRect(p[0]-17,p[1]-11,34,21);
      ctx.strokeStyle="rgba(255,255,255,.45)"; ctx.lineWidth=1; ctx.strokeRect(p[0]-17,p[1]-11,34,21);
      ctx.fillStyle=knapp?"#fff":"#ffe9a8"; ctx.font="700 15px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(fmtSchussuhr(rest),p[0],p[1]);
    }
    ctx.restore();
  }
  function bbIsoDinge(kr){
    const liste=[];
    for(const links of [true,false])liste.push({t:kernPunkt(kr,korbXVon(links?1:0),H/2)[1]-0.5,zeichne:()=>bbIsoKorb(kr,links,false)});
    const schiri=feldIsoSchiriDing(kr); if(schiri)liste.push(schiri);
    bbIsoNaheSeiten(kr,liste);
    return liste;
  }

  // ---- Was die Rechnung gerade tut ------------------------------------------------------------------------------------------
  // Akteur und Ziel nur dann als Paar, wenn sie auch in der Rechnung nah beieinander sind (Chris 13.12.).
  const BB_ISO_NAH=2.4;   // Meter
  function bbIsoPartner(u){
    let best=null, d=BB_ISO_NAH;
    for(const o of FSTEAM[1-u.side]){ const e=bbIsoMeter(u,o); if(e<d){ d=e; best=o; } }
    return best;
  }
  function bbIsoLage(){
    for(let i=floats.length-1;i>=0;i--){
      const f=floats[i];
      if(f._spieler==null||f.life<0.45||!(f.txt==="STEAL!"||f.txt==="BLOCK!"))continue;
      const a=bbIsoMann(f._spieler), b=a?bbIsoPartner(a):null;
      if(a)return {art:f.txt==="STEAL!"?"steal":"block",a,b,life:f.life};
    }
    const fw=fsLive&&fsLive.phase==="freiwurf"?fsLive.freiwurf:null;
    if(fw&&fsSchiri&&fsSchiri.pfiffT>0&&fw.verteidiger&&bbIsoMeter(fw.verteidiger,fw.schuetze)<BB_ISO_NAH)return {art:"foul",a:fw.verteidiger,b:fw.schuetze,life:1};
    return null;
  }
  function bbIsoPose(u){
    const P=bbDsPose(u);
    if(P)return P.pose==="tod"||P.sturz?{sturz:true,kipp:P.kipp!=null?P.kipp:Math.min(1,(P.seit||0)/0.35),seite:P.seite,ds:P}:P.pose==="angriff"&&P.zu?{angriff:P.zu,ds:P}:{ds:P};
    const l=bbIsoLage();
    if(!l||!l.b)return null;
    if(u===l.a)return {angriff:l.b};
    if(u===l.b)return {};
    return null;
  }
  // Dunk/Alley-Oop: der Werfer geht sichtbar mit zum Ring. Nur, wenn er in der Rechnung nah genug abgesprungen ist.
  let bbIsoDunk=null;   // {u,x,y,ex,ey,t0:null|Ankunft} -- nur Anzeige
  function bbIsoDunkStand(){
    const fl=fsLive&&fsLive.ball.flug;
    if(fl&&(fl.art==="alley"||(fl.art==="wurf"&&fl.tier==="dunk"))&&fl.ziel){
      const u=fl.ziel, kx=korbXVon(u.side), z=kx>W/2?1:-1;
      if(!bbIsoDunk||bbIsoDunk.fl!==fl){
        if(bbIsoMeter(u,{x:kx,y:H/2})>3.4)return null;
        bbIsoDunk={fl,u,ex:kx-z*0.55*BK_FIBA.mx,ey:H/2+(u.y-H/2)*0.15,t0:null};
      }
      const p=Math.min(1,fl.t/fl.dauer);
      return {u,p,hoch:Math.sin(p*Math.PI*0.6)*1.5,x:u.x+(bbIsoDunk.ex-u.x)*p,y:u.y+(bbIsoDunk.ey-u.y)*p,flug:true};
    }
    const d=bbIsoDunk; if(!d)return null;
    if(d.t0==null)d.t0=bkAnzeigeUhr;
    const q=(bkAnzeigeUhr-d.t0)/0.45;
    if(q<0||q>=1){ bbIsoDunk=null; return null; }
    return {u:d.u,p:1,hoch:1.43*(1-q*q),x:d.ex+(d.u.x-d.ex)*q,y:d.ey+(d.u.y-d.ey)*q,flug:false};
  }
  function bbIsoStellung(u){
    const d=bbIsoDunkStand();
    return d&&d.u===u?{x:d.x,y:d.y}:bbDsStellung(u)||bbRuheStellung(u);
  }
  const bbIsoReb=new WeakMap();   // Figur -> {n,t0}: Sprung beim Rebound (Zaehler gestiegen)
  function bbIsoSprungMeter(u){
    const d=bbIsoDunkStand(); if(d&&d.u===u)return d.hoch;
    let r=bbIsoReb.get(u);
    if(!r){ r={n:u.rebounds||0,t0:-9}; bbIsoReb.set(u,r); }
    if((u.rebounds||0)!==r.n){ if((u.rebounds||0)>r.n)r.t0=bkAnzeigeUhr; r.n=u.rebounds||0; }
    const tr=bkAnzeigeUhr-r.t0; if(tr>=0&&tr<0.55)return Math.sin(tr/0.55*Math.PI)*0.75;
    const rh=bbRuheSprung(u); if(rh)return rh;
    const l=bbIsoLage();
    if(l&&l.art==="block"&&u===l.a)return Math.sin(Math.min(1,Math.max(0,(1.1-l.life)/0.65+0.25))*Math.PI)*0.9;
    if(typeof laufwegeVon==="function"&&laufwegeVon()){
      const z=lwZ(u), tw=bkAnzeigeUhr-z.wurfT;
      if(z.wurfArt&&tw>=0&&tw<LW_WURF_DAUER){
        const p=Math.sin(Math.min(1,Math.max(0,(tw/LW_WURF_DAUER-0.12)/0.88))*Math.PI);
        return p*({spotup:0.45,pullup:0.6,drive:0.75,postup:0.4}[z.wurfArt]||0.5);
      }
    }
    return 0;
  }
  const bbIsoSprung=(u)=>{ const h=bbIsoSprungMeter(u), kr=feldIsoKameraStand&&feldIsoKameraStand.kr; return h>0&&kr?h*bbIsoZpm(kr):0; };
  // Wer steht, schaut: die Abwehr auf den Gegenspieler, der Angriff auf den Ball (ohne Ballbesitz: zum Korb, s. 61-00).
  function bbIsoBlick(u){
    if(!fsLive||fsLive.phase!=="laufend")return null;
    const rb=bbRuheBlick(u); if(rb)return rb;
    if(u.side!==fsLive.amBall)return u.deckt||null;
    const t=fsLive.ball.traeger;
    return t&&t!==u?t:null;
  }
  // Voller Name fuer die Beteiligten (Ball, Zweikampf), sonst das Kuerzel.
  function bbIsoSchild(u,traegt){
    const l=bbIsoLage(), fl=fsLive&&fsLive.ball.flug;
    const beteiligt=traegt||(l&&(u===l.a||u===l.b))||(fl&&(u===fl.passgeber&&fl.art==="pass"||u===fl.ziel));
    if(!beteiligt)return kernKuerzel(u);
    const n=String(u.n||""); return n.length>13?n.slice(0,12)+"…":n;
  }

  // ---- Ball -------------------------------------------------------------------------------------------------------------------
  let bbIsoSchweif=[];
  function bbIsoBallLage(){
    if(bbRuheTipp())return Object.assign({traeger:null},bbRuheTippBall());
    const nl=bkNachlaufBall();
    if(nl)return {x:nl.x,y:nl.y,h:nl.z/BK_FIBA.mz,traeger:null};
    if(!fsBall.sichtbar)return null;
    const fl=fsLive&&fsLive.ball.flug, d=bbIsoDunkStand();
    if(d&&d.flug){ const kx=korbXVon(d.u.side), k=d.p*d.p; return {x:d.x+(kx-d.x)*k,y:d.y+(H/2-d.y)*k,h:d.hoch+1.55+(3.25-d.hoch-1.55)*k,traeger:null}; }
    const t=bbIsoMann(fsBall.traegerId);
    if(t){
      const rr_=bbRuheBall(t); if(rr_)return {x:rr_.x,y:rr_.y,h:rr_.h,traeger:rr_.h<1.3&&bbRuhe.finte!=="pass"?t.id:null};
      const dip=Math.max(0,Math.min(BK_DRIBBEL_AMPLITUDE,fsBall.y-t.y-18));
      // Dribbeln im Anzeige-Takt: die Wiedergabe laeuft halb so schnell, der Ball soll trotzdem normal prellen.
      const takt=bbRuheAn()?0.17+0.88*Math.abs(Math.sin((fsT+bbRuheUhr)*zeitFaktor()*Math.PI/0.55)):1.05-dip/BK_DRIBBEL_AMPLITUDE*0.88;
      return {x:t.x,y:t.y,h:takt,traeger:t.id};
    }
    if(!fl&&fsLive&&fsLive.ball.frei)return {x:fsBall.x,y:fsBall.y,h:0.2+Math.abs(Math.sin(bkAnzeigeUhr*8))*0.45,traeger:null};
    return {x:fsBall.x,y:fsBall.y,h:(fsBall.z!=null?fsBall.z:26)/BK_FIBA.mz,traeger:null,fern:!!(fl&&fl.fern)};
  }
  function bbIsoBallMalen(px,py,r){
    ctx.save();
    ctx.fillStyle="rgba(255,226,170,.30)"; ctx.beginPath(); ctx.arc(px,py,r*1.55,0,6.3); ctx.fill();
    if(bkDa("ball"))ctx.drawImage(bkBild.ball,px-r,py-r,r*2,r*2);
    else { ctx.fillStyle="#e8823a"; ctx.beginPath(); ctx.arc(px,py,r,0,6.3); ctx.fill(); }
    ctx.strokeStyle="rgba(30,14,2,.85)"; ctx.lineWidth=1.3; ctx.beginPath(); ctx.arc(px,py,r,0,6.3); ctx.stroke();
    ctx.restore();
  }
  function bbIsoBall(){
    const b=bbIsoBallLage(); if(!b){ bbIsoSchweif=[]; return null; }
    return {x:b.x,y:b.y,traeger:b.traeger,zeichne:(kr,px,py,getragen,hub)=>{
      const r=7.5*kr.fig, hoch=b.h*bbIsoZpm(kr)+(getragen?(hub||0):0), flug=!getragen&&fsLive&&fsLive.ball.flug;
      if(flug){
        const letzt=bbIsoSchweif[bbIsoSchweif.length-1];
        if(letzt&&(fsT<letzt.t||fsT-letzt.t>0.3))bbIsoSchweif=[];
        if(!letzt||fsT-letzt.t>=0.04)bbIsoSchweif.push({t:fsT,x:b.x,y:b.y,h:b.h});
        while(bbIsoSchweif.length>(b.fern?12:6))bbIsoSchweif.shift();
        bbIsoSchweif.forEach((q,i)=>{ const p=bbIsoP(kr,q.x,q.y,q.h); ctx.fillStyle=(b.fern?"rgba(255,200,70,":"rgba(255,250,225,")+(0.055*(i+1)).toFixed(2)+")";
          ctx.beginPath(); ctx.arc(p[0],p[1],r*0.45,0,6.3); ctx.fill(); });
      } else bbIsoSchweif=[];
      feldIsoSchatten(px,py,r*0.8);
      bbIsoBallMalen(px,py-Math.max(r,hoch),r);
    }};
  }

  // ---- Streit im Bild (34-05, nur Anzeige): Posen, Tafel, Kamera, Korb waehrend eines Duells. Bauform wie Hockey (61-32-hockey). --------
  const BB_DS_NACH=new WeakMap();   // Nachbild des Duells -> Uhr beim ersten Bild (fuer den letzten Schlag)
  let BB_DS_KARTEN=null;
  const bbDsBild=()=>bbDsLaeuft()&&!done&&!BD?bbDs.d:null;
  function bbDsSeit(n,d){ let t=BB_DS_NACH.get(n); if(t==null){ t=d.t; BB_DS_NACH.set(n,t); } return d.t-t; }
  const bbDsFallSeite=(u,gegner)=>{ const a=feldIsoBildPunkte.find(o=>o.u===gegner), b=feldIsoBildPunkte.find(o=>o.u===u); return a&&b&&a.px>b.px?-1:1; };
  function bbDsPose(u){
    const d=bbDsBild(); if(!d)return null;
    const n=d.nachbild;
    if(n&&d.t<n.bis&&(u===n.a||u===n.b)){
      const t=bbDsSeit(n,d), gegner=u===n.a?n.b:n.a;
      if(u===n.sieger)return {pose:t<0.55?"angriff":"steh", prog:Math.min(0.999,t/0.55), seit:t, zu:gegner, vor:t<0.55?0.3*Math.sin(Math.PI*t/0.55):0};
      if(t<0.3)return {pose:"treffer", prog:t/0.8, seit:t, zu:gegner, vor:0};
      return {pose:"tod", seit:t-0.3, zu:gegner, vor:0, sturz:true, kipp:Math.min(1,(t-0.3)/0.35), seite:bbDsFallSeite(u,gegner)};
    }
    const P=dsPose(d,u), s=dsSzeneVon(d,u);
    if(P&&s&&s.art==="rangelei"){ const x=(s.t%0.55)/0.55, w=Math.sin(Math.PI*x); return {...P, vor:P.pose==="angriff"?0.28*w:-0.22*w, zittern:P.pose==="treffer"?1.8:0}; }
    if(P&&s&&s.art==="tackling"&&s.sitzt&&s.b===u)return {...P, sturz:true, kipp:Math.min(1,Math.max(0,(s.t-0.25)/0.3)), seite:bbDsFallSeite(u,s.a)};
    return P&&(P.zu||P.geste||P.pose==="tod")&&P.pose!=="walk"?P:null;
  }
  const bbDsDuellPaar=()=>{ const d=bbDsBild(); if(!d)return null; const s=dsGross(d); if(s)return [s.a,s.b]; const n=d.nachbild; return n&&d.t<n.bis?[n.a,n.b]:null; };
  // KORB WAEHREND DES STREITS: die Rechnung laeuft weiter, die Kamera bleibt auf den beiden. Der Korb kommt nur als Band.
  function bbDsKorbFrisch(){
    const d=bbDsBild(); if(!d||!(dsGross(d)||dsZoff(d)||d.szenen.length||d.helfer.length||(d.nachbild&&d.t<d.nachbild.bis)||dsGesteJetzt(d)))return null;
    const e=bkFx.length?bkFx[bkFx.length-1]:null;
    return e&&e.art==="treffer"&&bkAnzeigeUhr>=e.t0&&bkAnzeigeUhr-e.t0<2?e:null;
  }
  // NAH BEIEINANDER (nur Anzeige): gerechnet stehen die beiden bis zu 2 m auseinander; im Bild stehen sie auf Schlagweite, sonst gingen Schlaege ins Leere.
  const BB_DS_NAH=new WeakMap();   // Figur -> {w, x, y}: wie weit sie schon herangerueckt ist
  let BB_DS_KR=null;
  function bbDsNahPaar(){
    const f=bbDsFokus(); if(!f||f.geste)return null;
    if(f.duell||f.streit)return f.teil;
    const d=bbDsBild(), s=d.szenen.find(x=>x.art==="rangelei"||x.art==="tackling"); return s?[s.a,s.b]:null;
  }
  function bbDsStellung(u){
    let n=BB_DS_NAH.get(u);
    const paar=bbDsBild()&&BB_DS_KR?bbDsNahPaar():null, drin=!!paar&&paar.includes(u);
    if(!n&&!drin)return null;
    if(!n){ n={w:0,x:u.x,y:u.y}; BB_DS_NAH.set(u,n); }
    if(drin){
      const v=paar[0]===u?paar[1]:paar[0], m=BB_DS_KR.m, q=BB_DS_QUER;
      const mx=(u.x+v.x)/2, my=(u.y+v.y)/2, vz=Math.sign((u.x-v.x)*q.x+(u.y-v.y)*q.y)||(paar[0]===u?-1:1);
      const jePx=Math.abs(m[0]*q.x+m[2]*q.y)||1, halb=BB_DS_NAH_PX*BB_DS_KR.fig/2/jePx;
      n.x=mx+q.x*vz*halb; n.y=my+q.y*vz*halb; n.w=Math.min(1,n.w+0.16);
    } else { n.w-=0.12; if(n.w<=0){ BB_DS_NAH.delete(u); return null; } }
    return {x:u.x+(n.x-u.x)*n.w, y:u.y+(n.y-u.y)*n.w};
  }
  const BB_DS_NAH_PX=44, BB_DS_GROSS=1.25;   // Abstand Mitte zu Mitte je Figurenmass; Zuschlag auf die Figur, solange die Kamera bei den beiden ist
  function bbDsFokus(){
    const d=bbDsBild(); if(!d)return null;
    const paar=bbDsDuellPaar(); if(paar)return {duell:true, teil:paar};
    const z=dsZoff(d); if(z)return {duell:false, streit:true, teil:[z.a,z.b]};
    const s=d.szenen.find(x=>x.art!=="hilfe");
    if(s)return {duell:false, teil:s.schuetzt?[s.a,s.b,s.schuetzt]:[s.a,s.b]};
    const h=d.helfer[0]; if(h)return {duell:false, teil:[h.u,h.opfer,h.gegen]};
    const g=dsGesteJetzt(d); return g?{duell:false, geste:true, teil:[g.u]}:null;
  }
  const bbDsBlass=(u)=>{ const f=bbDsFokus(); return !!f&&!f.teil.includes(u)&&(f.streit?0.2:true); };
  const bbDsBleibtStehen=(u)=>{ const f=bbDsFokus(); return !!f&&f.teil.includes(u); };
  const bbDsZoom=()=>{ const f=bbDsFokus(); return !f?1:f.duell?2.7:f.streit?2.7:f.geste?1.5:2; };
  const bbDsPlatz=()=>bbDsFokus()?1.6:1;
  const bbDsPaarAbstand=()=>{ const f=bbDsFokus(); return !f?46:f.duell||f.streit?54:50; };
  const bbDsTempo=()=>bbDsFokus()?7:0;
  const bbDsBlickFest=(u)=>{ const P=bbDsPose(u); return P&&P.zu?P.zu:null; };
  // Die Figur selbst: Schlag- oder Treffer-Bilder. Wer mit Bogen oder Zauber kaempft, rempelt (seine Angriffs-Bilder schiessen).
  function bbDsFigur(kr,u,px,py,zeichnen){
    BB_DS_KR=kr;
    const P=bbDsPose(u), n=BB_DS_NAH.get(u);
    if(n){ ctx.save(); ctx.translate(px,py); const g=1+(BB_DS_GROSS-1)*n.w; ctx.scale(g,g); ctx.translate(-px,-py); }
    try{ bbDsFigurPose(kr,u,P,zeichnen); } finally{ if(n)ctx.restore(); }
  }
  function bbDsFigurPose(kr,u,P,zeichnen){
    if(!P){ zeichnen(); return; }
    const alt={art:u.vizArt, prog:u.vizArtProg, down:u.down};
    let art=P.pose==="angriff"||P.pose==="treffer"?P.pose:null, prog=P.prog!=null?P.prog:Math.min(0.999,(P.seit||0)/0.6), hub=0, vor=P.vor||0;
    if(art==="angriff"&&isiDsRempler(u)){ art=null; hub=5*Math.sin(Math.PI*Math.min(1,prog)); vor+=0.2*Math.sin(Math.PI*Math.min(1,prog)); }
    ctx.save();
    if(P.zu&&(vor||P.zittern)){
      const q=feldIsoBildPunkte.find(o=>o.u===u), z=feldIsoBildPunkte.find(o=>o.u===P.zu);
      if(q&&z){ const l=Math.hypot(z.px-q.px,z.py-q.py)||1, weit=vor*kr.T*kr.mx; ctx.translate((z.px-q.px)/l*weit+Math.sin(bbDs.d.t*46)*(P.zittern||0),(z.py-q.py)/l*weit); }
    }
    if(hub)ctx.translate(0,-hub);
    if(art){ u.vizArt=art; u.vizArtProg=Math.max(0,Math.min(0.999,prog)); }
    u.down=false;
    try{ zeichnen(); }
    finally{ ctx.restore(); u.down=alt.down; if(alt.art===undefined)delete u.vizArt; else u.vizArt=alt.art; if(alt.prog===undefined)delete u.vizArtProg; else u.vizArtProg=alt.prog; }
  }
  function bbDsAnzeige(d){
    const n=d.nachbild, rest=(k,a,b,p,leer)=>new Map([a,b].map(u=>[u,u===leer?0:Math.max(0.1,1-(1-k.get(u))*(1+1.6*p))]));
    return {...d,
      szenen:d.szenen.filter(s=>s.art==="duell"||DS_FRUST_SZENEN.includes(s.art)).map(s=>s.art!=="duell"?s:{...s,kraft:rest(s.kraft,s.a,s.b,Math.min(1,s.schlaege.length/s.anzahl),null)}),
      nachbild:n&&{...n, kraft:rest(n.kraft,n.a,n.b,1,bbDsSeit(n,d)>=0.3?(n.sieger===n.a?n.b:n.a):null)}};
  }
  function bbDsKorbBand(e,d){
    const seite=e.links?1:0, z=[...fsZuege].reverse().find(x=>x.art==="treffer"&&x.seite===seite&&!x.freiwurf), px=Math.round(H*0.034), y=dsGross(d)||dsZoff(d)||d.nachbild&&d.t<d.nachbild.bis?H*0.86:H*0.17;
    const text="KORB während "+(dsGross(d)||d.nachbild&&d.t<d.nachbild.bis?"des Duells":dsZoff(d)?"des Streits":"des Zweikampfs")+(z&&z.spieler?"  ·  "+z.spieler.n:"")+"  ·  "+fsPunkte[0]+":"+fsPunkte[1];
    ctx.save(); ctx.font="700 "+px+"px 'Barlow Condensed',sans-serif";
    const w=ctx.measureText(text).width+px*1.6;
    dsKasten(ctx,(W-w)/2,y-px,w,px*2,px*0.35,DS_BILD.grund,css(seite?"--away":"--home"),3);
    dsSchrift(ctx,text,W/2,y+1,px,"#fff"); ctx.restore();
  }
  function bbDsMarken(kr,punkte){
    const d=bbDsBild(); if(!d)return;
    if(!BB_DS_KARTEN)BB_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    const schirm=(u)=>{ const p=punkte.find(q=>q.u===u), b=p?[p.px,p.py]:kernPunkt(kr,u.x,u.y); return {x:b[0], y:b[1], h:kr.fig*74}; };
    const korb=bbDsKorbFrisch();
    if(korb)bbDsKorbBand(korb,d);
    const bild=bbDsAnzeige(d);
    dsZeichne(ctx,bild,{w:W,h:H*1.45,schirm,farbe:(u)=>bbIsoFarbe(u.side),oben:H*0.11/1.45,spruchOben:H*0.11,tafel:true,karten:{gelb:ok(BB_DS_KARTEN.gelb),rot:ok(BB_DS_KARTEN.rot)}});
    for(const s of d.szenen){
      if(s.art==="duell"){
        const l=s.schlaege[s.schlaege.length-1];
        if(l&&l.trifft&&s.t-l.t>=0&&s.t-l.t<0.3){ const z=schirm(l.an), v=schirm(l.von); dsStrahlen(ctx,z.x+(v.x-z.x)*0.35,z.y-z.h*0.6,z.h*0.55,(s.t-l.t)/0.3); }
      }
      const a=schirm(s.a), b=schirm(s.b), x=(a.x+b.x)/2, mitte=(a.y+b.y)/2-a.h*0.55, oben=Math.min(a.y-a.h,b.y-b.h)-18;
      if(s.art==="tackling"){
        const k=s.t/s.dauer; if(k<0.45)dsStrahlen(ctx,x,mitte,a.h*0.55,k/0.45);
        dsSchildchen(ctx,s.sitzt?(s.dreckig?"ELLBOGEN!":"SCHUBS!"):"HÄLT STAND",x,oben,"#ffd34d",19);
      } else if(s.art==="rangelei"){
        dsStrahlen(ctx,x,mitte,a.h*0.45,(s.t%0.55)/0.55);
        dsSchildchen(ctx,"GERANGEL",x,oben,"#ffd34d",19);
      } else if(s.art==="abschirmen"&&s.schuetzt){
        const h=schirm(s.schuetzt);
        if(s.t<0.5)dsStrahlen(ctx,x,mitte,a.h*0.6,s.t/0.5);
        dsSchildchen(ctx,s.a.n+(s.t<0.9?" geht dazwischen":" blockt ab!"),x,Math.max(a.y,b.y,h.y)+48,"#ffd34d",19);
      }
    }
  }

  // ---- Zuoberst: vordere Ringe, Passweg, Ausrufe, Puste, Fokus, Teamfouls ------------------------------------------------------
  function bbIsoWort(x,y,text,farbe,gross){
    ctx.font="800 "+(gross||17)+"px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    ctx.strokeStyle="rgba(8,11,17,.9)"; ctx.lineWidth=3.8; ctx.strokeText(text,x,y); ctx.fillStyle=farbe; ctx.fillText(text,x,y);
  }
  function bbIsoMarken(kr,punkte){
    const rw=bbRuheWort(), rq=rw&&punkte.find(q=>q.u===rw.u);
    if(rq)bbIsoWort(rq.px,rq.py-88*kr.fig,rw.text,css("--warn"),false);
    ctx.save();
    for(const e of bkFx)if(bkAnzeigeUhr>=e.t0)bkFxTonEinmal(e);
    ctx.save(); ctx.globalCompositeOperation="lighter";
    for(const [x,ox] of [[W*0.22,-90],[W*0.5,0],[W*0.78,90]]){
      const p=kernPunkt(kr,x,H/2), oben=p[0]+ox*2, v=ctx.createLinearGradient(0,0,0,p[1]);
      v.addColorStop(0,"rgba(255,236,190,.085)"); v.addColorStop(1,"rgba(255,236,190,0)");
      ctx.fillStyle=v; ctx.beginPath(); ctx.moveTo(oben-18,-4); ctx.lineTo(oben+18,-4); ctx.lineTo(p[0]+2.6*kr.T,p[1]); ctx.lineTo(p[0]-2.6*kr.T,p[1]); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    for(const links of [true,false])bbIsoKorb(kr,links,true);
    const von=(u)=>punkte.find(q=>q.u===u);
    const fl=fsLive&&fsLive.ball.flug;
    if(fl&&fl.art==="pass"){
      const a=von(fl.passgeber), b=von(fl.ziel);
      if(a&&b){
        ctx.setLineDash([9,7]); bbIsoLinie([[a.px,a.py-24*kr.fig],[b.px,b.py-24*kr.fig]],"rgba(8,11,17,.6)",5); bbIsoLinie([[a.px,a.py-24*kr.fig],[b.px,b.py-24*kr.fig]],"#ffffff",2.4); ctx.setLineDash([]);
        feldIsoRing(kr,b.px,b.py,"#ffffff",2,0.9,23*kr.fig);
      }
    }
    const l=bbIsoLage();
    if(l&&l.art==="block"&&l.life>0.6){
      const a=von(l.a);
      if(a){ const x=a.px, y=a.py-a.hub-44*kr.fig, r=8+(1.1-l.life)*30;
        ctx.strokeStyle="#fff6c8"; ctx.lineWidth=3; ctx.lineCap="round";
        for(let i=0;i<8;i++){ const w=i*Math.PI/4; ctx.beginPath(); ctx.moveTo(x+Math.cos(w)*r*0.5,y+Math.sin(w)*r*0.4); ctx.lineTo(x+Math.cos(w)*r,y+Math.sin(w)*r*0.8); ctx.stroke(); } }
    }
    const e=bkFx.length?bkFx[bkFx.length-1]:null;
    if(e&&e.art==="treffer"&&bkAnzeigeUhr-e.t0<0.9){
      const p=bbIsoP(kr,korbXVon(e.links?1:0),H/2,3.05), t=Math.max(0,bkAnzeigeUhr-e.t0);
      if(e.dunk||e.fern){
        ctx.strokeStyle=e.dunk?"#ff8a3a":"#ffd34a"; ctx.lineWidth=2.4; ctx.globalAlpha=Math.max(0,1-t/0.9);
        for(let i=0;i<12;i++){ const w=i*Math.PI/6, r=14+t*46; ctx.beginPath(); ctx.moveTo(p[0]+Math.cos(w)*r*0.6,p[1]+Math.sin(w)*r*0.42); ctx.lineTo(p[0]+Math.cos(w)*r,p[1]+Math.sin(w)*r*0.7); ctx.stroke(); }
        ctx.globalAlpha=1;
      }
      bbIsoWort(p[0],p[1]-30*kr.fig,e.dunk?"DUNK!":e.fern?"DREIER!":"KORB!",e.dunk?"#ffb35a":"#ffe9a8",e.dunk||e.fern?22:17);
    } else if(e&&e.art==="ring"&&bkAnzeigeUhr-e.t0<0.7&&!(l&&l.art==="block")){
      const p=bbIsoP(kr,korbXVon(e.links?1:0),H/2,3.05); bbIsoWort(p[0],p[1]-30*kr.fig,"DANEBEN","#ffe2b8",15);
    }
    for(const q of punkte){
      const r=bbIsoReb.get(q.u);
      if(r&&bkAnzeigeUhr-r.t0>=0&&bkAnzeigeUhr-r.t0<0.8)bbIsoWort(q.px,q.py-q.hub-80*kr.fig,"REBOUND","#cfe4ff",15);
      // Puste wie in der alten Ansicht: Leiste unter dem Schild, rot bei "ausser Puste"
      if(q.u.pusteMax>0){
        const p=Math.max(0,Math.min(1,q.u.puste/q.u.pusteMax)), bw=28*kr.fig, y=q.py+25*kr.fig;
        ctx.fillStyle="rgba(8,10,14,.6)"; ctx.fillRect(q.px-bw/2,y,bw,3);
        ctx.fillStyle=bbMuede(q.u)?"#e0463c":p<0.2?"#d98b3a":"#5FD08A"; ctx.fillRect(q.px-bw/2,y,bw*p,3);
      }
      if(fsLive&&effektiverFokus(0)===q.u.id){
        ctx.setLineDash([7,5]); feldIsoRing(kr,q.px,q.py,FOKUS_FARBE,2.5,0.95,27*kr.fig); ctx.setLineDash([]);
      }
    }
    const regel=fsLive?foulRegelVon():null;
    if(regel){
      tfViertelPruefen();
      for(const seite of [0,1]){
        const n=tfStand.fouls[seite]; if(!n)continue;
        const p=bbIsoP(kr,(seite?W*0.06:W*0.94),H/2+80,0), bonus=n>=regel.bonusAb;
        const txt="FOULS "+n+(bonus?" · BONUS":"");
        ctx.font="700 12px 'Barlow Condensed',sans-serif"; const w=ctx.measureText(txt).width+12;
        if(p[0]<w/2||p[0]>W-w/2||p[1]<10||p[1]>H-8)continue;
        ctx.fillStyle="rgba(10,14,22,.82)"; ctx.fillRect(p[0]-w/2,p[1]-8,w,16);
        ctx.fillStyle=bonus?"#ff6a5a":bbIsoFarbe(seite); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,p[0],p[1]+0.5);
      }
    }
    bbDsMarken(kr,punkte);
    ctx.restore();
  }

  // ---- Kamera: folgt dem Ball, zeigt meist die Haelfte mit dem angegriffenen Korb --------------------------------------------
  const BB_ISO_NAEHE=6.5;   // Meter um den Ball, die immer im Bild sind
  function bbIsoPassen(){
    // Streit: die Kamera gehoert den Beteiligten.
    const f0=bbDsFokus();
    if(f0){ const n=f0.teil.length, x=f0.teil.reduce((a,u)=>a+u.x,0)/n, y=f0.teil.reduce((a,u)=>a+u.y,0)/n, r=f0.duell||f0.streit?22:45;
      return f0.teil.map(u=>[u.x,u.y]).concat([[x-r,y],[x+r,y],[x-r*0.7,y-r*0.7],[x+r*0.7,y+r*0.7]]); }
    // Sprungball: nah am Mittelkreis
    if(bbRuheTipp())return [...bbRuheTippPlanJetzt().values()].map(p=>[p.x,p.y]);
    // Vor dem Anpfiff: die ganze Halle mit beiden Koerben
    if(fsT<0.6&&!done)return bbIsoAlle().map(u=>[u.x,u.y]).concat([[W*0.06,60],[W*0.94,60],[W*0.06,H-60],[W*0.94,H-60]]);
    const fl=fsLive&&fsLive.ball.flug, seite=fsLive&&fsLive.amBall!=null?fsLive.amBall:0, kx=korbXVon(seite);
    const ball=fsBall.sichtbar?{x:fsBall.x,y:fsBall.y}:{x:(W/2+kx)/2,y:H/2};
    const punkte=[[ball.x,ball.y]], mit=(u)=>{ if(u)punkte.push([u.x,u.y]); };
    for(const u of bbIsoAlle())if(bbIsoMeter(u,ball)<BB_ISO_NAEHE)mit(u);
    // Akteur und Ziel gehoeren immer zusammen ins Bild
    const l=bbIsoLage(); if(l){ mit(l.a); mit(l.b); }
    if(fl){ mit(fl.ziel); if(fl.art==="pass")mit(fl.passgeber); }
    // der angegriffene Korb samt Brett und Wurfuhr, sobald der Ball in seiner Haelfte ist (ein zweiter Punkt liegt im Bild darueber)
    if(Math.abs(ball.x-kx)<W*0.46)punkte.push([kx,H/2],[kx-1.5*BK_FIBA.mx,H/2-1.5*BK_FIBA.my]);
    return punkte;
  }
  feldIsoAnmelden("basketball",{
    aktiv:()=>!BD,   // der Dreier-Shootout meldet sich selbst an (61-33)
    T:72, Tmin:30, fig:1.25, daempfung:3.5, abstand:66, versatz:86, rand:{seite:80,oben:104,unten:36}, beideRichtungen:true, ballVorn:true,
    mass:()=>({mx:1/BK_FIBA.mx, my:1/BK_FIBA.my}),
    passen:bbIsoPassen,
    hintergrund:bbIsoHintergrund, boden:bbIsoBoden, dinge:bbIsoDinge, ball:bbIsoBall, pose:bbIsoPose, stellung:bbIsoStellung,
    sprung:bbIsoSprung, blick:bbIsoBlick, schild:bbIsoSchild, marken:bbIsoMarken,
    zoom:bbDsZoom, blass:bbDsBlass, platz:bbDsPlatz, bleibt:bbDsBleibtStehen, paarAbstand:bbDsPaarAbstand, tempo:bbDsTempo, blickFest:bbDsBlickFest, figur:bbDsFigur,
    uhr:()=>fsT+(bbDsLaeuft()?bbDs.stand:0)+bbRuheUhr,
    get laufGezeigt(){ return bbRuheAn(); }
  });
  // </hash-aus>
