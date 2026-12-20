  // ==================== ZEITFAHREN: ECHTES HOEHENRELIEF (14.12.): BERGE, HAENGE, TIEFENSORTIERUNG ====================
  // Chris, 13.12.: "Rahel rennt einen Berg hoch, aber optisch sieht es aus, als wuerde sie in ein Tal laufen. Wenn da ein Berg ist, muss er aussehen wie
  // ein richtiger Berg; man muss in der Hoehe unterscheiden koennen, was Berg ist und was nicht." Allgemeiner Baustein fuer die gemalten Zeitfahr-Welten
  // (Hoellenschlund, Frostpass, Wuestenpfad, Moorwald) und spaeter jede Disziplin mit Hoehe. Zum Lesen zuerst docs/design/zeitfahren-hoehenrelief-14-12.md.
  //
  // NUR DARSTELLUNG, wie 61-09: kein rr(), kein Math.random() (feste Hashes), kein neues Feld an Laeufer-/Spielerobjekten, nichts im Node-Motor
  // (dort ist zfSeite() falsch). BILD = WERTUNG: die Hoehe des Weges ist weiter zfHoehe(pos) aus den Steigungs- und Gefaelle-Zonen der Rechnung
  // (BA().gelaende), nur mit anderem Massstab (ZFR_PXM statt thema.gemalt.pxm); die Zonenliste, u.pos und die Wertung bleiben unberuehrt.
  //
  // WAS ES GIBT:
  //  1 MASSIV: das Gelaende um den Weg folgt der Hoehe des Weges. Je Punkt der Welt die gewichtete Hoehe der Wegstuecke ringsum (Gauss, 6,5 m) ist die Bergmasse;
  //    sie faellt ueber einen Hang (Breite wechselt per Rauschen, also mal sanft, mal Felswand) auf den Talboden. Der Weg liegt damit auf dem Kamm bzw. an
  //    der Flanke eines Berges, der mit der Steigung waechst; wo die Rechnung flach ist, liegt er im Tal. Gipfel und Grate nur weit weg vom Weg (nie ein
  //    Hang, der den Weg versperrt). Der Lavasee/-See liegt nur im Tal (nie mitten im Berg). Eine Hoehenstufe (Meter des Profils) = 24 Bildpunkte.
  //  2 LESBARKEIT: Hoehenlinien (eine je Meter, jede fuenfte kraeftiger), Hangschatten, Hoehenfarbe (oben hell und kalt, im Tal dunkel), Zonenpfeile auf dem
  //    Weg in den Farben des Hoehenprofils (Steigung orange, Gefaelle blau).
  //  3 TIEFENSORTIERUNG: beim Backen des Atlas entsteht ein Tiefenbild (gx+gy je Bildpunkt). Figuren und Requisiten, die HINTER einem Hang oder einer Kuppe stehen,
  //    werden nach dem Zeichnen von diesem Gelaende teilweise wieder zugedeckt (zfRVerdeckung); der Weg selbst verschwindet hinter einem Berg vor ihm.
  //  4 PROFIL: das Hoehenprofil unten ist hoeher, mit Metern, Prozentangabe je Zone und Marke der Kamera (61-06, zeichneZfProfilstreifen).
  const ZFR_PXM=36;                              // Bildpunkte je Meter des Hoehenprofils bei Kachelbreite 48 (Berge ueberhoeht: sonst sind 4 m Steigung kaum zu sehen)
  const ZFR_LINIE=ZFR_PXM;                            // Abstand der Hoehenlinien (Bildpunkte)
  const ZFR_TIEFE_F=64;                          // Tiefenbild: gx+gy mal 64 (Int16)
  const ZFR_SOCKEL=-170;                         // Unterkante der Felswand am Weltrand (fest: der Sockel der Insel ist eben)
  // HUD-Runde 1 (18.12., Punkt 5): das Hoehenprofil nahm fast ein Fuenftel der Flaeche (EXTRA 80) und verdeckte Figuren. Standard jetzt „klein“ (EXTRA 12), per HUD-Knopf „zu“
  // (nur ein duenner Streifen mit den Laeufern, EXTRA -6); der Zustand wird gemerkt. Karte und Kopf ruecken mit (61-09 liest ZFR_PROFIL_EXTRA bei jedem Bild). Nur Anzeige.
  const ZFR_PROFIL_SPEICHER="oly.arena.zf-profil";
  let zfProfilModus="klein";
  try{ if(typeof localStorage!=="undefined"&&localStorage.getItem(ZFR_PROFIL_SPEICHER)==="zu")zfProfilModus="zu"; }catch(e){}
  let ZFR_PROFIL_EXTRA=zfProfilModus==="zu"?-6:12;
  function zfProfilSetzen(m){
    if(m==="klein"||m==="zu"){
      zfProfilModus=m; ZFR_PROFIL_EXTRA=m==="zu"?-6:12;
      try{ if(typeof localStorage!=="undefined")localStorage.setItem(ZFR_PROFIL_SPEICHER,m); }catch(e){}
    }
    return zfProfilModus;
  }
  const ZFR_RAND=0.9;                            // so viel (in gx+gy) darf Gelaende naeher liegen, ohne zu verdecken
  const ZFR_TON={hoellenschlund:[214,168,150],frostpass:[238,246,255],wuestenpfad:[244,222,170],moorwald:[168,190,150]};   // Farbe der Gipfel je Gebiet (Mischung nach Hoehe)
  const ZFR_TAL={hoellenschlund:[26,8,10],frostpass:[8,18,34],wuestenpfad:[44,20,10],moorwald:[8,20,12]};   // Farbe der Taeler

  // ---- 1 Massiv --------------------------------------------------------------------------------------------------------------------
  function zfRRelief(w,G,SV){
    const n=w.n, DS=w.SCHRITT, WB=G.WB, HB=G.HB, st=Math.max(1,Math.round(1/DS)), px=[], py=[], ph=[];
    for(let k=0;k<n;k+=st){ px.push(w.rx[k]); py.push(w.ry[k]); ph.push(w.rhPx[k]); }
    const M=new Float32Array((WB+1)*(HB+1)), M2=new Float32Array((WB+1)*(HB+1)), k2=1/(2*6.5*6.5), k3=1/(2*13*13), nn=px.length;
    for(let j=0;j<=HB;j++)for(let i=0;i<=WB;i++){
      let dm=1e9; for(let q=0;q<nn;q++){ const d2=(px[q]-i)*(px[q]-i)+(py[q]-j)*(py[q]-j); if(d2<dm)dm=d2; }
      let sw=0, sh=0, sw2=0, sh2=0; for(let q=0;q<nn;q++){ const d2=(px[q]-i)*(px[q]-i)+(py[q]-j)*(py[q]-j), e=Math.exp(-(d2-dm)*k2), e2=Math.exp(-(d2-dm)*k3); sw+=e; sh+=e*ph[q]; sw2+=e2; sh2+=e2*ph[q]; }
      M[j*(WB+1)+i]=sh/sw; M2[j*(WB+1)+i]=sh2/sw2;
    }
    const lies=(A,x,y)=>{ const fx=zfHK(x,0,WB-0.001), fy=zfHK(y,0,HB-0.001), i=fx|0, j=fy|0, u=fx-i, v=fy-j, s=WB+1;
      return zfHL(zfHL(A[j*s+i],A[j*s+i+1],u),zfHL(A[(j+1)*s+i],A[(j+1)*s+i+1],u),v); };
    const masse=(x,y)=>lies(M,x,y), breit=(x,y)=>lies(M2,x,y);
    const boden=(x,y)=>-18+(zfHRausch(x,y,9,21+SV)-0.5)*18+(zfHRausch(x,y,4,22+SV)-0.5)*7;     // Talboden: sanfte Wellen
    const hoeheUeber=(x,y)=>Math.max(0,masse(x,y)-boden(x,y));
    return {
      masse, boden,
      // Gelaendehoehe (Bildpunkte) an (x,y): hr = Wegbogen-Hoehe an der naechsten Wegstelle, dr = Abstand zum Wegrand
      hoehe(x,y,hr,dr){
        const hm=hoeheUeber(x,y), f=boden(x,y), br=zfHRausch(x,y,6,23+SV), de=dr+(br-0.5)*9;
        const fl=1-zfHGl(1.0,1.0+2+hm*0.012,de);                                              // Hang: breit/sanft oder kurz/Felswand, je nach Rauschen
        const grat=Math.pow(zfHRausch(x,y,5,24+SV)*0.6+zfHRausch(x,y,2.4,25+SV)*0.4,2.2);      // Grate und Gipfel auf der Masse
        // eigene Berge im Tal neben dem Weg: so hoch wie das Gebirge ringsum (breites Mittel der Wegehoehe), Kegel aus Rauschen, nie nah am Weg
        const kegel=zfHGl(0.5,0.85,zfHRausch(x,y,7.5,26+SV)*0.7+zfHRausch(x,y,3.2,27+SV)*0.3), berg=Math.max(0,breit(x,y)-f+30)*1.15*kegel*zfHGl(6,9.5,dr);
        const land=Math.max(f+hm*fl+grat*hm*0.45*fl*zfHGl(5,11,dr),f+berg);
        return zfHL(hr,land,zfHGl(0.3,1.6,dr));
      },
      // 0 auf dem Berg, 1 im Tal: nur dort darf ein See liegen
      tal(x,y){ return 1-zfHGl(8,30,hoeheUeber(x,y)); }
    };
  }
  function zfRTonFuer(wid,tabelle,vorgabe){ return tabelle[wid]||vorgabe; }

  // ---- 2 Lesbarkeit: Hoehenlinien, Tiefenbild --------------------------------------------------------------------------------------
  // Tiefenbild: je Bildpunkt gx+gy der sichtbaren Oberflaeche (Int16, mal 64), von hinten nach vorn ueberschrieben wie das Bild selbst.
  function zfRTiefeDreieck(buf,AW,AH,Pp,dk){
    const x0=Math.max(0,Math.floor(Math.min(Pp[0][0],Pp[1][0],Pp[2][0]))), x1=Math.min(AW-1,Math.ceil(Math.max(Pp[0][0],Pp[1][0],Pp[2][0])));
    const y0=Math.max(0,Math.floor(Math.min(Pp[0][1],Pp[1][1],Pp[2][1]))), y1=Math.min(AH-1,Math.ceil(Math.max(Pp[0][1],Pp[1][1],Pp[2][1])));
    const ax=Pp[0][0], ay=Pp[0][1], bx=Pp[1][0]-ax, by=Pp[1][1]-ay, cx=Pp[2][0]-ax, cy=Pp[2][1]-ay, det=bx*cy-cx*by;
    if(Math.abs(det)<1e-6)return;
    const id=1/det, e=-0.03;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const dx=x+0.5-ax, dy=y+0.5-ay, u=(dx*cy-cx*dy)*id, v=(bx*dy-dx*by)*id, t=1-u-v;
      if(u<e||v<e||t<e)continue;
      buf[y*AW+x]=Math.round((dk[0]*t+dk[1]*u+dk[2]*v)*ZFR_TIEFE_F);
    }
  }
  // Hoehenlinien eines Dreiecks (Eckpunkte A,B,C = [x,y,z], Bildpunkte Pp): eine Linie je ZFR_LINIE, jede fuenfte kraeftiger
  function zfRLinien(g,Pp,V){
    const zs=[V[0][2],V[1][2],V[2][2]], lo=Math.min(zs[0],zs[1],zs[2]), hi=Math.max(zs[0],zs[1],zs[2]);
    if(hi-lo<0.5)return;
    const k0=Math.ceil(lo/ZFR_LINIE), k1=Math.floor(hi/ZFR_LINIE);
    for(let k=k0;k<=k1;k++){
      const L=k*ZFR_LINIE, pts=[];
      for(let a=0;a<3;a++){ const b=(a+1)%3, za=zs[a], zb=zs[b]; if((za-L)*(zb-L)>0||za===zb)continue; const t=(L-za)/(zb-za); pts.push([Pp[a][0]+(Pp[b][0]-Pp[a][0])*t,Pp[a][1]+(Pp[b][1]-Pp[a][1])*t]); }
      if(pts.length<2)continue;
      g.strokeStyle=(k%5===0)?"rgba(8,4,6,.7)":"rgba(8,4,6,.42)"; g.lineWidth=(k%5===0)?2:1.4;
      g.beginPath(); g.moveTo(pts[0][0],pts[0][1]); g.lineTo(pts[1][0],pts[1][1]); g.stroke();
    }
  }
  // Farbe nach Hoehe in ein Pixel (a = Feld, o = Index, f = Hoehenanteil 0..1): oben hell und kalt, im Tal dunkel
  function zfRHoehenTon(a,o,f,hell,dunkel){
    if(f>0.4){ const k=Math.min(0.5,(f-0.4)*0.9); a[o]+= (hell[0]-a[o])*k; a[o+1]+=(hell[1]-a[o+1])*k; a[o+2]+=(hell[2]-a[o+2])*k; }
    else if(f<0.22){ const k=Math.min(0.4,(0.22-f)*1.6); a[o]+=(dunkel[0]-a[o])*k; a[o+1]+=(dunkel[1]-a[o+1])*k; a[o+2]+=(dunkel[2]-a[o+2])*k; }
  }
  // Zonenpfeile auf dem Weg in den Farben des Hoehenprofils (zeichneZfProfilstreifen): Steigung orange, Gefaelle blau, alle 2,6 m ein Pfeil in Laufrichtung
  function zfRZonenpfeile(g,w,scr){
    const zonen=(BA().gelaende||[]).filter(z=>z.art==="steigung"||z.art==="abfahrt");
    for(const z of zonen){
      const farbe=z.art==="steigung"?"rgba(240,150,100,.62)":"rgba(140,195,245,.6)", rand=z.art==="steigung"?"rgba(60,24,10,.55)":"rgba(10,30,60,.5)";
      for(let s=w.EXT+(z.von+0.012)*w.L;s<w.EXT+(z.bis-0.012)*w.L;s+=2.6){
        const pt=(a,q)=>{ const p=w.stelle(s+a,q); return scr(p.gx,p.gy,p.h*ZFH_PX); };
        g.beginPath(); [[1.0,0],[-0.4,-1.9],[-1.3,-1.9],[0.1,0],[-1.3,1.9],[-0.4,1.9]].forEach(([a,q],i)=>{ const P=pt(a,q); i?g.lineTo(P[0],P[1]):g.moveTo(P[0],P[1]); }); g.closePath();
        g.fillStyle=farbe; g.fill(); g.strokeStyle=rand; g.lineWidth=1; g.stroke();
      }
    }
  }

  // ---- 3 Tiefensortierung ----------------------------------------------------------------------------------------------------------
  // Ein Sprite wurde gezeichnet (Fusspunkt-Schluessel key, Bildrechteck x0,y0,x1,y1 in logischen Punkten): alles, was das Gelaende davor liegt, zeichnet
  // das Gelaende noch einmal darueber. Ohne Tiefenbild (Atlas nicht gebacken) und ohne Treffer kostet es fast nichts.
  let zfRTmp=null, zfRAusstehend=null, zfRMaske=null, zfRMaskeDaten=null, zfRAlt=false;
  const zfRStat={pruefungen:0,verdeckt:0,punkte:0};   // nur fuer die Sonde zfRelief
  function zfRVerdeckung(key,x0,y0,x1,y1){
    const f=zfIsoF; if(!f||!f.welt||!f.welt.atlas||!f.welt.atlas.tiefe)return;
    const w=f.welt, T=f.T, z=T/48, AW=w.AW, AH=w.AH, tf=w.atlas.tiefe, schwelle=Math.round((key+ZFR_RAND)*ZFR_TIEFE_F);
    const dx0=Math.round(f.ox+T*((0-w.AX0)/48-f.cx)), dy0=Math.round(f.oy+T*((0-w.AY0)/48-f.cy));
    x0=Math.max(0,Math.floor(x0)); y0=Math.max(0,Math.floor(y0)); x1=Math.min(W,Math.ceil(x1)); y1=Math.min(H,Math.ceil(y1));
    if(x1<=x0||y1<=y0)return;
    let treffer=false;
    for(let y=y0;y<y1&&!treffer;y+=2){ const ay=Math.floor((y-dy0)/z); if(ay<0||ay>=AH)continue;
      for(let x=x0;x<x1;x+=2){ const ax=Math.floor((x-dx0)/z); if(ax<0||ax>=AW)continue; if(tf[ay*AW+ax]>schwelle){ treffer=true; break; } } }
    zfRStat.pruefungen++;
    if(!treffer)return;
    zfRStat.verdeckt++;
    const sf=Math.max(1,(typeof cv!=="undefined"&&cv&&cv.width&&W?cv.width/W:1)), bw=x1-x0, bh=y1-y0, pw=Math.max(1,Math.round(bw*sf)), ph=Math.max(1,Math.round(bh*sf));
    if(!zfRTmp)zfRTmp=document.createElement("canvas");
    if(zfRTmp.width!==pw||zfRTmp.height!==ph){ zfRTmp.width=pw; zfRTmp.height=ph; }
    const q=zfRTmp.getContext("2d",zfRAlt?{willReadFrequently:true}:undefined); q.setTransform(1,0,0,1,0,0); q.clearRect(0,0,pw,ph);
    q.imageSmoothingEnabled=T<48;
    // der Ausschnitt des Atlas hinter dem Rechteck, im selben Massstab wie im Bild
    q.drawImage(w.atlas.atl,(x0-dx0)/z,(y0-dy0)/z,bw/z,bh/z,0,0,pw,ph);
    if(zfRAlt){
      // ALTER WEG (Rueckweg, Sonde zfRelief(true)): Pixel fuer Pixel in JS, mit Auslesen und Zurueckschreiben des Ausschnitts.
      const id=q.getImageData(0,0,pw,ph), d=id.data;
      for(let py=0;py<ph;py++){ const ay=Math.floor((y0+py/sf-dy0)/z); const zeile=(ay<0||ay>=AH)?-1:ay*AW;
        for(let pxl=0;pxl<pw;pxl++){ const o=(py*pw+pxl)*4; if(zeile<0){ d[o+3]=0; continue; } const ax=Math.floor((x0+pxl/sf-dx0)/z);
          if(ax<0||ax>=AW||tf[zeile+ax]<=schwelle)d[o+3]=0; } }
      for(let o=3;o<d.length;o+=4)if(d[o])zfRStat.punkte++;
      q.putImageData(id,0,0);
    }else{
      // BILDRATE (16.12.): die Maske wird in Atlas-Aufloesung gebaut (ein paar Tausend Zellen statt Hunderttausender Bildpunkte, bei 4K bis 9-fach) und
      // mit "destination-in" auf den Ausschnitt gelegt, ohne Auslesen und Zurueckschreiben. Gleiche Regel (Tiefe <= Schwelle: zudecken), die Kanten der
      // Maske liegen auf den Atlas-Zellen wie vorher (hoechstens ein Bildpunkt Versatz an der Kante).
      const sx0=(x0-dx0)/z, sy0=(y0-dy0)/z, ax0=Math.floor(sx0), ay0=Math.floor(sy0), mw=Math.ceil(sx0+bw/z)-ax0, mh=Math.ceil(sy0+bh/z)-ay0;
      if(!zfRMaske)zfRMaske=document.createElement("canvas");
      if(zfRMaske.width!==mw||zfRMaske.height!==mh){ zfRMaske.width=mw; zfRMaske.height=mh; zfRMaskeDaten=null; }
      const mq=zfRMaske.getContext("2d"); if(!zfRMaskeDaten||zfRMaskeDaten.width!==mw||zfRMaskeDaten.height!==mh)zfRMaskeDaten=mq.createImageData(mw,mh);
      const u=new Uint32Array(zfRMaskeDaten.data.buffer); let behalten=0;
      for(let my=0;my<mh;my++){ const ay=ay0+my, zeile=(ay<0||ay>=AH)?-1:ay*AW, o=my*mw;
        for(let mx=0;mx<mw;mx++){ const ax=ax0+mx; if(zeile<0||ax<0||ax>=AW||tf[zeile+ax]<=schwelle)u[o+mx]=0; else { u[o+mx]=0xFF000000; behalten++; } } }
      zfRStat.punkte+=behalten;
      mq.putImageData(zfRMaskeDaten,0,0);
      q.globalCompositeOperation="destination-in"; q.imageSmoothingEnabled=false;
      q.drawImage(zfRMaske,sx0-ax0,sy0-ay0,bw/z,bh/z,0,0,pw,ph);
      q.globalCompositeOperation="source-over";
    }
    ctx.drawImage(zfRTmp,x0,y0,bw,bh);
  }
  // Laeufer: zfIsoSchluessel (65-02 ruft es vor jedem Laeufer) merkt Fusspunkt und Rechteck; erst wenn der naechste Laeufer (oder der Rest der Szene)
  // drankommt, ist der vorige gezeichnet: zfRRunde (aus zfIsoSzeneBis) deckt dann das Gelaende vor ihm zu.
  let zfRNeu=null;
  function zfRLaeuferMerken(u,platz,f){
    if(!zfIsoF||!zfIsoF.welt||!zfIsoF.welt.gemalt){ zfRNeu=null; return; }
    const p=zfIsoBild(f.gx,f.gy,f.h), sk=zfIsoFigur(), gf=Math.max(1,Math.min(2.2,0.65+0.12*(u.groesse||4)));
    zfRNeu={key:f.gx+f.gy,x0:p[0]-70*sk*gf,x1:p[0]+70*sk*gf,y0:p[1]-150*sk*gf,y1:p[1]+22*sk};
  }
  // GEISTERBILD (20.12., nur Anzeige): ein Laeufer, der GANZ hinter einem Grat oder Hang steht (Feld auf dem Berg, Kamera auf der Ebene davor), wurde vollstaendig
  // zugedeckt: nur sein Name stand noch auf dem Pflaster, die Figur fehlte (Chris 20.12.). Die Deckung bleibt wie sie war (Tiefe stimmt); zusaetzlich zeichnet
  // zfIsoSzeneRest alle Laeufer, deren Koerper zu ZFR_GEIST_AB oder mehr hinter Gelaende liegt, am Ende noch einmal mit Deckkraft bis ZFR_GEIST_ALPHA ueber das Bild:
  // sie scheinen durchs Gelaende. Ein spaeterer Verdeckungs-Durchgang (anderer Laeufer, Requisit) loescht nichts mehr, weil das Geisterbild erst danach kommt.
  // Teilweise Verdeckung (Kuppe, Hangkante) bleibt hart. Requisiten werden nie als Geist gezeigt. zfRelief(undefined,true) schaltet es ab (Vergleich).
  const ZFR_GEIST_AB=0.35, ZFR_GEIST_VOLL=0.8, ZFR_GEIST_ALPHA=0.75;
  let zfRGeister=[], zfRNurHart=false;
  // Anteil des KOERPERS (mittlere 20 % der Breite, 66 % bis 87 % der Rechteckhoehe: die Figur ist rund 36 Einheiten hoch, das Rechteck 172) hinter dem Gelaende
  function zfRKoerperAnteil(n){
    const f=zfIsoF; if(!f||!f.welt||!f.welt.atlas||!f.welt.atlas.tiefe)return 0;
    const w=f.welt, T=f.T, z=T/48, AW=w.AW, AH=w.AH, tf=w.atlas.tiefe, schwelle=Math.round((n.key+ZFR_RAND)*ZFR_TIEFE_F);
    const dx0=Math.round(f.ox+T*((0-w.AX0)/48-f.cx)), dy0=Math.round(f.oy+T*((0-w.AY0)/48-f.cy)), bw=n.x1-n.x0, bh=n.y1-n.y0;
    const xa=n.x0+bw*0.4, xb=n.x0+bw*0.6, ya=n.y0+bh*0.66, yb=n.y0+bh*0.87; let k=0, v=0;
    for(let y=ya;y<yb;y+=3){ const ay=Math.floor((y-dy0)/z); for(let x=xa;x<xb;x+=3){ const ax=Math.floor((x-dx0)/z); k++; if(ay>=0&&ay<AH&&ax>=0&&ax<AW&&tf[ay*AW+ax]>schwelle)v++; } }
    return k?v/k:0;
  }
  // zeichneSprite(ctx,arg,x,y) eines Laeufers ist gerade im Spiegel-/Skalierblock gezeichnet worden (65-02): Lage und Argument fuer das Geisterbild merken
  function zfRGeistMerken(arg,x,y){
    const n=zfRAusstehend; if(!n||zfRNurHart)return;   // zfRRunde hat den Eintrag dieses Laeufers schon nach zfRAusstehend geschoben
    const a=zfRKoerperAnteil(n); if(a<ZFR_GEIST_AB)return;
    const t=Math.min(1,(a-ZFR_GEIST_AB)/(ZFR_GEIST_VOLL-ZFR_GEIST_AB)), s=t*t*(3-2*t);
    zfRGeister.push({tr:ctx.getTransform(),arg,x,y,alpha:ZFR_GEIST_ALPHA*s*ctx.globalAlpha});
  }
  function zfRGeisterZeichnen(){
    const L=zfRGeister; zfRGeister=[];
    for(const g of L){ ctx.save(); ctx.setTransform(g.tr); ctx.globalAlpha=g.alpha; ctx.imageSmoothingEnabled=false; zeichneSprite(ctx,g.arg,g.x,g.y); ctx.restore(); }
  }
  function zfRRunde(){
    const a=zfRAusstehend; zfRAusstehend=zfRNeu; zfRNeu=null;
    if(a&&zfIsoF&&zfIsoF.welt&&zfIsoF.welt.gemalt)zfRVerdeckung(a.key,a.x0,a.y0,a.x1,a.y1);
  }
  function zfRZuruecksetzen(){ zfRAusstehend=null; zfRNeu=null; zfRGeister=[]; }
  // ---- 4 Profil: Prozent je Steigung/Gefaelle in den Farben der Zonenpfeile, Hoehe in Metern am Zonenende ------------------------------
  // Chris 14.12.: "26 %" bei Anstieg UND Abfahrt, und das Profil sah aus wie ein langgezogener Huegel. Die Prozent kamen schon aus Hoehe/Laenge (die Zonen der
  // Rechnung haben im Klassisch-Typ wirklich dieselbe Steigung: 4 m auf 15,6 m, 2 m auf 7,8 m); neu: Laenge und Hoehe stehen dabei (Anstieg 16 m lang, Abfahrt 8 m),
  // und der Massstab des Profils ist ehrlich benannt (Hoehe : Laenge). Der Streifen ist hoeher (ZFR_PROFIL_EXTRA), damit die Hoehe nicht flacher gezeichnet wird als sie ist.
  function zfRProfilBeschriftung(bandX,profY,yT){
    let w=null; try{ w=zfIsoWelt(); }catch(e){ return; }
    if(!w||!w.L)return;
    let fm=0,hm=0; for(let i=0;i<=100;i++){ const h=zfHoehe(i/100); if(h>hm){ hm=h; fm=i/100; } }
    ctx.save(); ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="center";
    if(hm>0){
      const vpm=(profY(0)-profY(fm))/(hm*ZF_ISO_HM), hpm=(bandX(1)-bandX(0))/w.L, k=vpm/hpm;
      ctx.textAlign="left"; ctx.fillStyle="#97a1b3"; ctx.font="700 8px "+ZF_SCHRIFT;
      ctx.fillText(Math.abs(k-1)<0.12?"Maßstab Höhe : Länge = 1 : 1 (echte Steilheit)":"Maßstab Höhe : Länge = "+(Math.round(k*10)/10).toString().replace(".",",")+" : 1",bandX(0)+196,yT-1);
      ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="center";
    }
    let letzteKante=-1e9;   // HUD Runde 3 (Z2): Beschriftungen stossen nie aneinander (kurze Abschnitte nur mit Prozent, ueberlappende entfallen)
    for(const z of (BA().gelaende||[])){
      if(z.art!=="steigung"&&z.art!=="abfahrt")continue;
      const d=(zfHoehe(z.bis)-zfHoehe(z.von))*ZF_ISO_HM, laenge=(z.bis-z.von)*w.L, proz=Math.round(Math.abs(d)/laenge*100), m=(z.von+z.bis)/2;
      const x=bandX(m), y=Math.max(yT+11,Math.min(profY(z.von),profY(z.bis),profY(m))-9);
      const t=(d>0?"▲ ":"▼ ")+proz+" % · "+(d>0?"+":"−")+Math.round(Math.abs(d)*10)/10+" m auf "+Math.round(laenge)+" m"+(z.h!=null&&z.art==="steigung"?(zfRfBergStufe(z)==="berg"?" · BERG":" · Hügel"):""), breite=bandX(z.bis)-bandX(z.von);   // Rundfahrt: Berg und Huegel benannt (61-12)
      let txt=t, tw=ctx.measureText(txt).width;
      if(tw+8>breite){ txt=(d>0?"▲ ":"▼ ")+proz+" %"; tw=ctx.measureText(txt).width; }
      if(x-tw/2-4<letzteKante+3)continue;
      letzteKante=x+tw/2+4;
      ctx.fillStyle="rgba(8,10,14,.82)"; zfRundRechteck(x-tw/2-4,y-9,tw+8,12,3); ctx.fill();
      ctx.fillStyle=d>0?"#f0a070":"#8fc3f5"; ctx.fillText(txt,x,y);
    }
    ctx.restore();
  }
  function zfRProbe(alt,hart){
    if(alt!==undefined&&alt!==null){ zfRAlt=!!alt; zfRTmp=null; }
    if(hart!==undefined)zfRNurHart=!!hart;   // Rueckweg zum Pixel-Weg der Verdeckung (Messung/Vergleich)
    let w=null; try{ w=zfIsoWelt(); }catch(e){}
    return {zMax:w&&w.zMax!=null?Math.round(w.zMax):null,atlas:!!(w&&w.atlas),tiefe:!!(w&&w.atlas&&w.atlas.tiefe),pxm:ZFR_PXM,pruefungen:zfRStat.pruefungen,verdeckt:zfRStat.verdeckt,punkte:zfRStat.punkte};
  }
