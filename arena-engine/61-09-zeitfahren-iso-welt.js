  // ==================== ZEITFAHREN IN DER ISO-SICHT (Z1 bis Z3, 12.12.): WELT, REGIE-KAMERA, KARTE ====================
  // Bauplan: docs/design/zeitfahren-iso-bauplan-12-12.md. Konzept: docs/design/iso-alle-20-konzept-12-12.md (1.7 Welt, 1.8 Kameramann,
  // 1.9 Iso mit Hoehen), Mockup public/mockups/iso-alle-20-12-12.html (?d=time-trial).
  //
  // NUR DARSTELLUNG. Die Rechnung bleibt die eindimensionale (u.pos 0..1 entlang der Strecke); dieses Modul legt die Strecke als Weg in
  // eine Welt (Kacheln zu 1 m, Hoehenstufen in ganzen Metern, Rampen als schraege Deckel, Terrassen mit Klippenwaenden, Schlucht mit
  // Bruecke, Engstelle) und liest u.pos, u.startT, u.fertig, rennT, bahnFokus nur beim Zeichnen. Kein rr(), kein Math.random() (der
  // Zufall der Kulisse ist ein fester Hash), KEIN neues Feld an Laeufer- oder Spielerobjekten (WeakMaps und modulweite Listen).
  // Im Node-Motor ist zfSeite() falsch (keine Kulisse), nichts hier laeuft dort: Fingerabdruck unberuehrt.
  //
  // WAS ES GIBT:
  //  Z1 DIE WELT: Weg aus den Zonen (BAHN_ART["time-trial"].gelaende). Die Hoehe ist die der alten Seitenansicht (zfHoehe), in Metern
  //     (ZF_ISO_HM je Hoehenpunkt); die Strecke steigt auf +4 m, faellt auf +2, steigt auf +6, faellt auf +4. Gelaende um den Weg: je
  //     Kachel ganze Meter nach dem Abstand zum Weg (Terrassen), am Weg selbst schraege Deckel (Rampen). Klippenwaende wo ein Nachbar
  //     tiefer liegt; Sockel rings um die Welt. Eine Schlucht (-2 m) mit Bruecke ueber dem Weg, eine Engstelle mit Felsen.
  //     Tiefensortierung: Boden einmal, danach nur die Dinge, die jemanden verdecken koennen (Kacheln ab +1 m, Requisiten), nach
  //     dem Schluessel gx+gy in die Reihenfolge der Laeufer eingeflochten (zfIsoSzeneBis).
  //  Z2 REGIE-KAMERA: Verfolgerfahrt mit dem Fokus-Laeufer (bahnFokus, Auto-Regie der Strecke oder Klick), ganzzahlige Zoomstufen
  //     weit/mittel/nah (springen, Fahrten sind stufenlos), harter Schnitt nur mit Ansage eine Sekunde vorher und mindestens drei
  //     Sekunden Abstand; bei nahem Ziel faehrt die Kamera. Regie-Feld nennt Einstellung und Grund. Freier Modus: Klick auf einen
  //     Laeufer oder die Karte; Klick ins Leere gibt die Kamera an die Regie zurueck. Keine Zeitlupe.
  //  Z3 KARTE UND PROFIL: Mini-Karte (die ganze Welt, alle Laeufer, Bildausschnitt, anklickbar) und das Hoehenprofil des Streifens mit
  //     Meterachse (zeichneZfProfilstreifen, 61-06).
  //
  // RUECKWEG: window.__arena.zfAnsicht("seite") bzw. kernAnsicht("flach") schaltet auf die bisherige Seitenansicht (61-06).
  //
  // GRENZEN, EHRLICH: Boden, Klippen, Bruecke, Baeume, Felsen, Zuschauer, Tore sind Platzhalter aus Code (ganze Bildpunkte, feste Palette
  // der Kulisse), echte Iso-Kacheln und -Requisiten kommen mit Z5. Die Leinwand ist 1240x470 logisch; die Zoomstufen sind ganze Faktoren
  // der logischen Kachelbreite (24/48/72), die Bildschirmpunkte ergeben sich aus dem Scharf-Faktor der Leinwand.
  let zfAnsichtQa=null;                       // QA-Schalter: "seite" = alte Seitenansicht
  const ZF_ISO_WB=64, ZF_ISO_HB=44;           // Welt in Kacheln
  const ZF_ISO_HM=0.08;                       // Meter je Hoehenpunkt der alten Seitenansicht (50 -> 4 m)
  const ZF_ISO_STUFEN=Object.freeze({weit:24,mittel:48,nah:72});
  const ZF_ISO_UNTEN=-3;                      // Sockel der Welt in Metern
  const ZF_ISO_PUNKTE=Object.freeze([[7,5],[19,5],[19,11],[57,11],[57,29],[30,29],[30,35],[13,35],[13,15]]);
  const ZF_ISO_SCHLUCHT=Object.freeze({x0:44,y0:18,y1:22,boden:-2});
  const ZF_ISO_ENGE=Object.freeze({x0:34,x1:44,h:2});
  let zfIsoWeltSpeicher=null;                 // {schluessel, welt}
  let zfIsoF=null;                            // Bildzustand des laufenden draw()
  let zfIsoSicht=[];                          // [{id,x,y}] Laeufer im Bild (fuer Klicks)
  let zfIsoMarken=[];                         // Kuerzel am Boden, nach der Szene gezeichnet
  let zfIsoKarteHit=null;                     // Mini-Karte: {x,y,b,h,T,ox,oy}
  let zfIsoVerdrahtet=false;
  const zfIsoK={x:0,y:0,id:null,stufe:"mittel",stufeSeit:-99,cutBis:null,cutId:null,cutSeit:-99,ansage:"",grund:"",einstellung:"Verfolgerfahrt",frei:null,welt:false};

  function zfIso(){ return zfSeite()&&zfAnsichtQa!=="seite"&&kernAnsichtQa!=="flach"; }

  // ---- Die Welt ------------------------------------------------------------------------------------------------------------
  function zfIsoChaikin(p,n){
    for(let k=0;k<n;k++){
      const q=[p[0]];
      for(let i=0;i<p.length-1;i++){
        const a=p[i], b=p[i+1];
        q.push([0.75*a[0]+0.25*b[0],0.75*a[1]+0.25*b[1]],[0.25*a[0]+0.75*b[0],0.25*a[1]+0.75*b[1]]);
      }
      q.push(p[p.length-1]); p=q;
    }
    return p;
  }
  function zfIsoWelt(){
    const zonen=BA().gelaende||[];
    const wid=zfIsoWeltId(), thema=ZF_ISO_WELTEN[wid], schl=wid+JSON.stringify(zonen);
    if(zfIsoWeltSpeicher&&zfIsoWeltSpeicher.schluessel===schl)return zfIsoWeltSpeicher.welt;
    // Weg: Ecken abgerundet, vorn 6 m Anlauf (Startrampe), hinten 6 m Auslauf (Zielraum), alle 0,5 m ein Stuetzpunkt
    let p=zfIsoChaikin(ZF_ISO_PUNKTE.map(a=>a.slice()),2);
    const richt=(a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1; return [dx/l,dy/l]; };
    const d0=richt(p[0],p[1]), d1=richt(p[p.length-2],p[p.length-1]), EXT=6;
    p=[[p[0][0]-d0[0]*EXT,p[0][1]-d0[1]*EXT],...p,[p[p.length-1][0]+d1[0]*EXT,p[p.length-1][1]+d1[1]*EXT]];
    const seg=[0]; for(let i=1;i<p.length;i++)seg.push(seg[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
    const gesamt=seg[seg.length-1], L=gesamt-2*EXT, SCHRITT=0.5, n=Math.floor(gesamt/SCHRITT)+1;
    const rx=new Float32Array(n), ry=new Float32Array(n), rh=new Float32Array(n), rf=new Float32Array(n);
    let j=0;
    for(let k=0;k<n;k++){
      const s=Math.min(gesamt,k*SCHRITT);
      while(j<seg.length-2&&seg[j+1]<s)j++;
      const q=(s-seg[j])/((seg[j+1]-seg[j])||1);
      rx[k]=p[j][0]+(p[j+1][0]-p[j][0])*q; ry[k]=p[j][1]+(p[j+1][1]-p[j][1])*q;
      rf[k]=Math.max(0,Math.min(1,(s-EXT)/L)); rh[k]=zfHoehe(rf[k])*ZF_ISO_HM;
    }
    const nahe=(x,y)=>{ let b=0, bd=1e9; for(let k=0;k<n;k++){ const d=(rx[k]-x)*(rx[k]-x)+(ry[k]-y)*(ry[k]-y); if(d<bd){ bd=d; b=k; } } return [b,Math.sqrt(bd)]; };
    const WB=ZF_ISO_WB, HB=ZF_ISO_HB, N=WB*HB, G=ZF_ISO_SCHLUCHT, E=ZF_ISO_ENGE;
    const c=new Float32Array(N*4), wr=new Float32Array(N*4), typ=new Uint8Array(N), zone=new Uint8Array(N), ton=new Uint8Array(N);
    const vh=new Float32Array((WB+1)*(HB+1));
    for(let vy=0;vy<=HB;vy++)for(let vx=0;vx<=WB;vx++)vh[vy*(WB+1)+vx]=rh[nahe(vx,vy)[0]];
    const art={steigung:1,abfahrt:2,kurve:3};
    for(let ty=0;ty<HB;ty++)for(let tx=0;tx<WB;tx++){
      const i=ty*WB+tx, cx=tx+0.5, cy=ty+0.5, [k,d]=nahe(cx,cy);
      const schlucht=cx>=G.x0&&cy>=G.y0&&cy<G.y1;
      ton[i]=Math.floor(kernHash(tx,ty,41)*4);
      if(d<=2.3){
        const ecke=[vh[ty*(WB+1)+tx],vh[ty*(WB+1)+tx+1],vh[(ty+1)*(WB+1)+tx+1],vh[(ty+1)*(WB+1)+tx]];
        for(let q=0;q<4;q++){ c[i*4+q]=ecke[q]; wr[i*4+q]=(schlucht&&d<=1.5)?G.boden:ecke[q]; }
        typ[i]=d<=1.5?(schlucht?3:2):1;
        const z=gelaendeAn(rf[k]); zone[i]=d<=1.5&&z?(art[z.art]||0):0;
      }else{
        let ht=Math.round(rh[k]*Math.max(0,1-(d-2.3)/9));
        if(cx>=E.x0&&cx<E.x1&&((cy>=8&&cy<9)||(cy>=13&&cy<14)))ht=Math.max(ht,E.h);
        if(schlucht)ht=G.boden;
        for(let q=0;q<4;q++){ c[i*4+q]=ht; wr[i*4+q]=ht; }
        typ[i]=0;
      }
    }
    // Szene: Kacheln ab +1 m und Bruecken (koennen verdecken) sowie Requisiten, nach gx+gy sortiert
    const szene=[];
    for(let ty=0;ty<HB;ty++)for(let tx=0;tx<WB;tx++){
      const i=ty*WB+tx; let hm=-9; for(let q=0;q<4;q++)hm=Math.max(hm,c[i*4+q]);
      if(hm>=1||typ[i]===3)szene.push({key:tx+ty,k:"t",i:tx,j:ty});
    }
    const wp=(frac,quer)=>{ const f=Math.max(0,Math.min(1,frac))*L+EXT, kk=Math.min(n-1,Math.max(0,Math.round(f/SCHRITT)));
      const k2=Math.min(n-1,kk+1), k1=Math.max(0,kk-1), dx=rx[k2]-rx[k1], dy=ry[k2]-ry[k1], l=Math.hypot(dx,dy)||1;
      return {gx:rx[kk]-dy/l*quer, gy:ry[kk]+dx/l*quer, h:rh[kk], tx:dx/l, ty:dy/l}; };
    const prop=(k,gx,gy,h,extra)=>szene.push(Object.assign({key:gx+gy,k,gx,gy,h},extra||{}));
    // Baeume: feste Hash-Auswahl auf Gelaendekacheln abseits des Wegs
    for(let ty=0;ty<HB;ty++)for(let tx=0;tx<WB;tx++){
      const i=ty*WB+tx; if(typ[i]!==0||c[i*4]<0)continue;
      const cx=tx+0.5, cy=ty+0.5, k=nahe(cx,cy);
      if(k[1]<thema.deko.abstand||kernHash(tx,ty,11)>thema.deko.baum)continue;
      if(cx>=E.x0-1&&cx<=E.x1+1&&cy>7&&cy<15)continue;
      prop("baum",tx+0.2+0.6*kernHash(tx,ty,12),ty+0.2+0.6*kernHash(tx,ty,13),c[i*4],{r:0.8+0.5*kernHash(tx,ty,14)});
    }
    for(const h of thema.hindernisse)prop(h.art,h.x,h.y,E.h,{r:h.r});
    // Zuschauer an den beiden Anstiegen, Tore an den Zwischenzeiten, Start und Ziel
    for(const [fr,seite] of thema.deko.zuschauerStellen.map((f,q)=>[f,q%2?-1:1]))for(let g=0;g<2;g++){
      const a=wp(fr+g*0.012,seite*2.7);
      for(let m=0;m<4;m++)prop("zuschauer",a.gx+0.28*m*a.tx*1.6+0.2*(m%2),a.gy+0.28*m*a.ty*1.6,a.h,{farbe:(m+g)%3,m});
    }
    (BA().zwischenzeiten||[]).forEach((fr,q)=>{ const a=wp(fr,0); prop("tor",a.gx,a.gy,a.h,{tx:a.tx,ty:a.ty,text:"ZZ"+(q+1)}); });
    { const a=wp(0,0); prop("start",a.gx,a.gy,a.h,{tx:a.tx,ty:a.ty}); const b=wp(1,0); prop("ziel",b.gx,b.gy,b.h,{tx:b.tx,ty:b.ty}); }
    for(let s=0;s<L;s+=1){ const a=wp(s/L,0); if(!(a.gx>=G.x0&&a.gy>=G.y0-1&&a.gy<G.y1+1))continue;
      for(const q of [-1.45,1.45]){ const r=wp(s/L,q); prop("gelaender",r.gx,r.gy,r.h,{tx:a.tx,ty:a.ty}); } }
    szene.sort((a,b)=>a.key-b.key);
    const welt={welt:wid,schluessel:schl,WB,HB,c,wr,typ,zone,ton,szene,L,EXT,rx,ry,rh,rf,n,SCHRITT,nahe,wp,kosten:null};
    zfIsoWeltSpeicher={schluessel:schl,welt};
    return welt;
  }
  function zfIsoPunkt(frac){ return zfIsoWelt().wp(frac,0); }

  // ---- Die Umrechnung Boden (Kacheln, Meter) -> Bild; Ansicht aus KERN_ANSICHTEN.raute ---------------------------------------
  function zfIsoStufe(){ return ZF_ISO_STUFEN[zfIsoK.stufe]||48; }
  function zfIsoBild(gx,gy,h){
    const a=KERN_ANSICHTEN.raute, f=zfIsoF||zfIsoRahmen(), T=f.T;
    return [f.ox+T*(a.a*gx+a.c*gy-f.cx), f.oy+T*(a.b*gx+a.d*gy-0.5*h-f.cy)];
  }
  function zfIsoRahmen(){
    const T=zfIsoStufe();
    return {T,cx:zfIsoK.x,cy:zfIsoK.y,ox:W*0.46,oy:H*0.56};
  }
  // Kamera-Ziel (in Welteinheiten x/y, T-unabhaengig) fuer einen Boden-Punkt mit Hoehe
  function zfIsoZiel(gx,gy,h){ const a=KERN_ANSICHTEN.raute; return [a.a*gx+a.c*gy, a.b*gx+a.d*gy-0.5*h]; }
  // Fussposition eines Laeufers in der Welt
  function zfIsoFuss(u,platz){
    const w=zfIsoWelt(), n=BAHNEN_N(), quer=((u.bahnZ+0.5)/n-0.5)*1.9;
    if(u.fertig==null&&(u.startT||0)>rennT){
      const k=zfWarteIndex(u), a=w.wp(0,0);
      const hinten=1.4+Math.min(k,ZF_RAMPE_SICHT+2)*0.85, q=((k%2)?0.45:-0.45);
      return {gx:a.gx-a.tx*hinten-a.ty*q, gy:a.gy-a.ty*hinten+a.tx*q, h:0};
    }
    if(platz>=0){
      const a=w.wp(1,0), vor=1.6+Math.floor(platz/3)*1.1, q=((platz%3)-1)*1.0;
      return {gx:a.gx+a.tx*vor-a.ty*q, gy:a.gy+a.ty*vor+a.tx*q, h:a.h};
    }
    const a=w.wp(u.pos,quer);
    return {gx:a.gx,gy:a.gy,h:a.h};
  }
  // laeuferXY-Zweig: Bildposition, y so, dass die Fuesse bei y+16 stehen (wie zfSeitenXY)
  function zfIsoXY(u,platz){
    const f=zfIsoFuss(u,platz), p=zfIsoBild(f.gx,f.gy,f.h);
    return {x:p[0], y:p[1]-16};
  }
  const zfIsoFigur=()=>Math.max(0.55,zfIsoStufe()*0.0285);

  // ---- Welten als Daten und Asset-Tabelle (Z5) ----------------------------------------------------------------------------------------
  // WELTEN-NEUTRAL (PM 12.12., Chris: Dark-Fantasy-Sci-Fi; Strecken fuehren z. B. durch Hoelle, Himmel, Raumstation, Untoten-Sumpf):
  // nichts Irdisches ist fest eingebaut. Eine WELT ist ein Eintrag in ZF_ISO_WELTEN: Name, Deko (Art und Dichte), Hindernisse an
  // festen Stellen, optional eigene Farben. Fehlen die Farben, gelten die der Kulisse (zfPalette). Die Welt-Id kommt aus der gezogenen
  // Kulisse (ZF_ISO_WELT_JE_KULISSE) und faellt auf "standard" (neutral) zurueck. Neue Welten sind neue Eintraege, kein neuer Code;
  // der Welten- und Hindernis-Generator (Branch claude/welten-hindernisse-12-12) liefert Eintraege und Segmentlisten dazu.
  // Deko-Arten: baum (Palette-Stil), fels, zuschauer; weitere Arten kommen mit den Assets. Hindernis-Eintraege: {art,x,y,r} in Kacheln.
  const ZF_ISO_WELTEN=Object.freeze({
    standard:Object.freeze({name:"Neutral (Platzhalter)",deko:Object.freeze({baum:0.07,abstand:3.4,zuschauerStellen:Object.freeze([0.28,0.64])}),
      hindernisse:Object.freeze([...[0,1,2,3,4].flatMap(q=>[{art:"fels",x:34.6+q*2.1,y:8.45,r:0.55+0.25*(q%2)},{art:"fels",x:35.6+q*2.1,y:13.55,r:0.6}])])})
  });
  const ZF_ISO_WELT_JE_KULISSE=Object.freeze({});   // Kulissen-Id -> Welt-Id; leer, bis eigene Welten da sind
  function zfIsoWeltId(){ const k=kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:""; const w=ZF_ISO_WELT_JE_KULISSE[k]||"standard"; return ZF_ISO_WELTEN[w]?w:"standard"; }
  // Asset-Tabelle: "welt/name" -> {w,h,ax,ay,bild:Image} (Bildgroesse im Raster 48 je Meter, Anker = Fusspunkt). Chris hat 300 Generationen
  // freigegeben; die Bilder legt ein anderer Auftrag unter public/sprites/kulissen/zeitfahren/<welt>/<name>.png ab und tragen sich hier ein.
  // Solange ein Eintrag fehlt, zeichnet das Modul den Platzhalter aus Code (kein 404, kein Nachladen zur Laufzeit).
  // Namen: Kacheln boden, weg, rand, klippe, rampe, bruecke; Requisiten baum1, baum2, busch, fels1, fels2, zuschauer, tor, start, ziel, deko1..deko4.
  const ZF_ISO_ASSETS=Object.create(null);
  function zfIsoAssetBild(name){
    const e=ZF_ISO_ASSETS[zfIsoWeltId()+"/"+name];
    return e&&e.bild&&e.bild.complete&&e.bild.naturalWidth>0?e:null;
  }
  // true, wenn das Asset gezeichnet wurde (ganzzahlig skaliert, nearest neighbour), sonst false -> Platzhalter
  function zfIsoAssetZeichnen(name,x,y){
    const e=zfIsoAssetBild(name); if(!e)return false;
    const k=Math.max(1,Math.round(zfIsoStufe()/48)), im=ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(e.bild,Math.round(x-e.ax*k),Math.round(y-e.ay*k),e.w*k,e.h*k);
    ctx.imageSmoothingEnabled=im; return true;
  }

  // ---- Farben ------------------------------------------------------------------------------------------------------------------
  const zfIsoFarbenSpeicher=new Map();
  function zfIsoRGB(hex){
    let h=zfIsoFarbenSpeicher.get(hex); if(h)return h;
    const m=/^#([0-9a-f]{6})$/i.exec(hex); h=m?[parseInt(m[1].slice(0,2),16),parseInt(m[1].slice(2,4),16),parseInt(m[1].slice(4,6),16)]:[128,128,128];
    zfIsoFarbenSpeicher.set(hex,h); return h;
  }
  function zfIsoTon(hex,f){ const c=zfIsoRGB(hex); return "rgb("+Math.max(0,Math.min(255,Math.round(c[0]*f)))+","+Math.max(0,Math.min(255,Math.round(c[1]*f)))+","+Math.max(0,Math.min(255,Math.round(c[2]*f)))+")"; }
  function zfIsoPalette(){
    const p=zfPalette();
    return {gras:p.gras,narbe:p.narbe,erde:p.erde[0],erdeDunkel:p.erde[1],asphalt:p.asphalt[0],asphaltDunkel:p.asphalt[1],himmel:p.himmel[0],baum:p.baum,fern:p.fern[1]};
  }

  // ---- Zeichnen: Kachel, Wand, Requisit -------------------------------------------------------------------------------------------
  function zfIsoWandZeichnen(w,pal,i,j){
    const WB=w.WB, c=w.c, wr=w.wr, t=j*WB+i, f=zfIsoF;
    const oben=(q)=>c[t*4+q];
    // +gx-Kante (rechts vorn): meine Ecken 1 (i+1,j) und 2 (i+1,j+1) gegen Nachbar i+1: Ecken 0 und 3
    const nachbar=(ni,nj,qa,qb)=>{
      if(ni>=WB||nj>=w.HB)return [ZF_ISO_UNTEN,ZF_ISO_UNTEN];
      const u=nj*WB+ni; return [wr[u*4+qa],wr[u*4+qb]];
    };
    const seiten=[
      {a:[i+1,j,oben(1)],b:[i+1,j+1,oben(2)],n:nachbar(i+1,j,0,3),farbe:pal.erdeDunkel,fl:0.92},
      {a:[i,j+1,oben(3)],b:[i+1,j+1,oben(2)],n:nachbar(i,j+1,0,1),farbe:pal.erde,fl:1.0}
    ];
    for(const s of seiten){
      const na=Math.min(s.a[2],s.n[0]), nb=Math.min(s.b[2],s.n[1]);
      if(s.a[2]-na<0.01&&s.b[2]-nb<0.01)continue;
      const p0=zfIsoBild(s.a[0],s.a[1],s.a[2]), p1=zfIsoBild(s.b[0],s.b[1],s.b[2]), p2=zfIsoBild(s.b[0],s.b[1],nb), p3=zfIsoBild(s.a[0],s.a[1],na);
      ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.lineTo(p2[0],p2[1]); ctx.lineTo(p3[0],p3[1]); ctx.closePath();
      ctx.fillStyle=zfIsoTon(s.farbe,s.fl*(0.9+0.1*w.ton[t]/3)); ctx.fill();
      // Grasnarbe oben (0,4 m) und feine Schicht-Linie alle Meter
      const lip=(h,drop)=>Math.max(h-0.4,drop);
      const q0=p0, q1=p1, q2=zfIsoBild(s.b[0],s.b[1],lip(s.b[2],nb)), q3=zfIsoBild(s.a[0],s.a[1],lip(s.a[2],na));
      ctx.beginPath(); ctx.moveTo(q0[0],q0[1]); ctx.lineTo(q1[0],q1[1]); ctx.lineTo(q2[0],q2[1]); ctx.lineTo(q3[0],q3[1]); ctx.closePath();
      ctx.fillStyle=zfIsoTon(pal.narbe,s.fl*0.9); ctx.fill();
      ctx.strokeStyle="rgba(12,8,4,.38)"; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(p3[0],p3[1]); ctx.lineTo(p2[0],p2[1]); ctx.stroke();
    }
  }
  function zfIsoKachelZeichnen(w,pal,i,j,mitWand){
    const WB=w.WB, t=j*WB+i, c=w.c, typ=w.typ[t], T=zfIsoF.T;
    const p=[zfIsoBild(i,j,c[t*4]),zfIsoBild(i+1,j,c[t*4+1]),zfIsoBild(i+1,j+1,c[t*4+2]),zfIsoBild(i,j+1,c[t*4+3])];
    { let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
      if(x1<-T||x0>W+T||y1<-T*0.5||y0>H+T*4)return; }
    if(typ===3){
      // Bruecke: Grund (Schluchtboden) und darueber der Deckel mit Dicke
      const g=[zfIsoBild(i,j,w.wr[t*4]),zfIsoBild(i+1,j,w.wr[t*4+1]),zfIsoBild(i+1,j+1,w.wr[t*4+2]),zfIsoBild(i,j+1,w.wr[t*4+3])];
      ctx.beginPath(); g.forEach((q,m)=>m?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath(); ctx.fillStyle=zfIsoTon(pal.erdeDunkel,0.8); ctx.fill();
    }
    ctx.beginPath(); p.forEach((q,m)=>m?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.closePath();
    const v=0.94+0.12*w.ton[t]/3;
    let farbe;
    if(typ===3)farbe=zfIsoTon("#8a6a44",v);
    else if(typ===2)farbe=zfIsoTon(pal.asphalt,v);
    else if(typ===1)farbe=zfIsoTon(pal.narbe,v);
    else farbe=zfIsoTon(pal.gras,v*(1+Math.max(0,c[t*4])*0.018));
    ctx.fillStyle=farbe; ctx.fill();
    const z=w.zone[t];
    if(z){ ctx.fillStyle=z===1?"rgba(210,120,60,.20)":z===2?"rgba(90,160,235,.20)":"rgba(240,215,90,.14)"; ctx.fill(); }
    if(typ===3){ ctx.strokeStyle="rgba(40,26,12,.55)"; ctx.lineWidth=1; ctx.beginPath(); const m=[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2],o=[(p[3][0]+p[2][0])/2,(p[3][1]+p[2][1])/2]; ctx.moveTo(m[0],m[1]); ctx.lineTo(o[0],o[1]); ctx.stroke(); }
    else if(typ===2){
      // Randlinien: weiss an den beiden Wegraendern, quer zur Laufrichtung des Weges nur angedeutet durch eine feine Fuge
      ctx.strokeStyle="rgba(0,0,0,.10)"; ctx.lineWidth=1; ctx.stroke();
    }
    if(mitWand)zfIsoWandZeichnen(w,pal,i,j);
  }
  function zfIsoRequisitZeichnen(w,pal,s){
    const f=zfIsoF, T=f.T, p=zfIsoBild(s.gx,s.gy,s.h);
    if(p[0]<-T*3||p[0]>W+T*3||p[1]<-T*6||p[1]>H+T*3)return;
    const assetName=s.k==="baum"?(kernHash(Math.floor(s.gx*7),Math.floor(s.gy*7),5)>0.5?"baum1":"baum2"):s.k==="fels"?"fels1":s.k==="zuschauer"?"zuschauer":s.k;
    if(zfIsoAssetZeichnen(assetName,p[0],p[1]))return;
    ctx.save();
    const schatten=(rx,ry,a)=>{ ctx.fillStyle="rgba(0,0,0,"+(a||0.28)+")"; ctx.beginPath(); ctx.ellipse(p[0],p[1],rx,ry,0,0,6.283); ctx.fill(); };
    if(s.k==="baum"){
      const r=s.r*T*0.5, st=pal.baum.stil;
      schatten(r*1.1,r*0.5);
      ctx.fillStyle=pal.baum.stamm; ctx.fillRect(Math.round(p[0]-T*0.05),Math.round(p[1]-r*1.0),Math.max(2,Math.round(T*0.1)),Math.round(r*1.0));
      if(st==="nadel"||st==="zypresse"){
        for(let q=0;q<3;q++){ ctx.fillStyle=q%2?pal.baum.a:pal.baum.b; const bb=r*(1.15-q*0.28), yy=p[1]-r*(0.7+q*0.75);
          ctx.beginPath(); ctx.moveTo(p[0],yy-r*0.95); ctx.lineTo(p[0]+bb,yy); ctx.lineTo(p[0]-bb,yy); ctx.closePath(); ctx.fill(); }
      }else if(st==="palme"){
        ctx.fillStyle=pal.baum.b; for(let q=0;q<5;q++){ const a=q*1.257-1.57; ctx.beginPath(); ctx.ellipse(p[0]+Math.cos(a)*r*0.7,p[1]-r*1.9+Math.sin(a)*r*0.35,r*0.75,r*0.22,Math.cos(a)*0.6,0,6.283); ctx.fill(); }
      }else if(st==="kaktus"){
        ctx.fillStyle=pal.baum.b; ctx.fillRect(Math.round(p[0]-r*0.22),Math.round(p[1]-r*2.1),Math.round(r*0.44),Math.round(r*2.1));
        ctx.fillRect(Math.round(p[0]-r*0.8),Math.round(p[1]-r*1.5),Math.round(r*0.6),Math.round(r*0.3)); ctx.fillRect(Math.round(p[0]-r*0.8),Math.round(p[1]-r*1.9),Math.round(r*0.25),Math.round(r*0.6));
      }else{
        ctx.fillStyle=pal.baum.a; ctx.beginPath(); ctx.ellipse(p[0],p[1]-r*1.8,r*1.0,r*0.95,0,0,6.283); ctx.fill();
        ctx.fillStyle=pal.baum.b; ctx.beginPath(); ctx.ellipse(p[0]-r*0.25,p[1]-r*2.0,r*0.62,r*0.6,0,0,6.283); ctx.fill();
      }
    }else if(s.k==="fels"){
      const r=s.r*T*0.62;
      schatten(r*1.2,r*0.55);
      ctx.fillStyle=zfIsoTon(pal.erde,0.8); ctx.beginPath(); ctx.moveTo(p[0]-r,p[1]); ctx.lineTo(p[0]-r*0.75,p[1]-r*1.1); ctx.lineTo(p[0]-r*0.1,p[1]-r*1.5); ctx.lineTo(p[0]+r*0.7,p[1]-r*0.95); ctx.lineTo(p[0]+r,p[1]); ctx.closePath(); ctx.fill();
      ctx.fillStyle=zfIsoTon(pal.erdeDunkel,1.1); ctx.beginPath(); ctx.moveTo(p[0]+r*0.1,p[1]); ctx.lineTo(p[0]-r*0.1,p[1]-r*1.5); ctx.lineTo(p[0]+r*0.7,p[1]-r*0.95); ctx.lineTo(p[0]+r,p[1]); ctx.closePath(); ctx.fill();
    }else if(s.k==="zuschauer"){
      const cs=["#d9534f","#4aa3df","#e8c547"], hoch=T*0.34;
      ctx.fillStyle=cs[s.farbe]; ctx.fillRect(Math.round(p[0]-T*0.07),Math.round(p[1]-hoch),Math.max(2,Math.round(T*0.14)),Math.round(hoch*0.7));
      ctx.fillStyle="#f0c8a0"; ctx.beginPath(); ctx.arc(p[0],p[1]-hoch-T*0.05,T*0.07,0,6.283); ctx.fill();
      const wink=Math.sin(jetztMs()/160+s.m*1.7+s.gx)>0.2; if(wink){ ctx.fillStyle=cs[s.farbe]; ctx.fillRect(Math.round(p[0]+T*0.06),Math.round(p[1]-hoch-T*0.12),2,Math.round(T*0.16)); }
    }else if(s.k==="gelaender"){
      ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=Math.max(2,T*0.05);
      ctx.beginPath(); ctx.moveTo(p[0],p[1]); ctx.lineTo(p[0],p[1]-T*0.34); ctx.stroke();
      const q=zfIsoBild(s.gx+s.tx,s.gy+s.ty,s.h);
      ctx.strokeStyle="#9a7448"; ctx.lineWidth=Math.max(1.5,T*0.04); ctx.beginPath(); ctx.moveTo(p[0],p[1]-T*0.3); ctx.lineTo(q[0],q[1]-T*0.3); ctx.stroke();
    }else if(s.k==="tor"||s.k==="start"||s.k==="ziel"){
      const nx=-s.ty, ny=s.tx, b=1.9;
      const a0=zfIsoBild(s.gx+nx*b,s.gy+ny*b,s.h), a1=zfIsoBild(s.gx-nx*b,s.gy-ny*b,s.h), hh=T*(s.k==="tor"?0.95:1.25);
      ctx.strokeStyle=s.k==="ziel"?"#f4f4f4":"#2b2b33"; ctx.lineWidth=Math.max(2,T*0.1);
      ctx.beginPath(); ctx.moveTo(a0[0],a0[1]); ctx.lineTo(a0[0],a0[1]-hh); ctx.moveTo(a1[0],a1[1]); ctx.lineTo(a1[0],a1[1]-hh); ctx.stroke();
      if(s.k==="ziel"){
        const n=8; for(let q=0;q<n;q++){ const x0=a0[0]+(a1[0]-a0[0])*q/n, x1=a0[0]+(a1[0]-a0[0])*(q+1)/n, y0=a0[1]+(a1[1]-a0[1])*q/n-hh, y1=a0[1]+(a1[1]-a0[1])*(q+1)/n-hh;
          ctx.fillStyle=q%2?"#111":"#f4f4f4"; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.lineTo(x1,y1+T*0.22); ctx.lineTo(x0,y0+T*0.22); ctx.closePath(); ctx.fill(); }
        ctx.font="800 "+Math.max(9,Math.round(T*0.2))+"px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.fillStyle="#fff"; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=3;
        ctx.strokeText("ZIEL",(a0[0]+a1[0])/2,(a0[1]+a1[1])/2-hh-T*0.12); ctx.fillText("ZIEL",(a0[0]+a1[0])/2,(a0[1]+a1[1])/2-hh-T*0.12);
      }else{
        const mx=(a0[0]+a1[0])/2, my=(a0[1]+a1[1])/2-hh;
        ctx.fillStyle=s.k==="tor"?"#f2d75a":"#d9534f"; ctx.fillRect(Math.round(Math.min(a0[0],a1[0])),Math.round(Math.min(a0[1],a1[1])-hh-T*0.06),Math.round(Math.abs(a1[0]-a0[0])),Math.round(T*0.26));
        ctx.font="800 "+Math.max(8,Math.round(T*0.18))+"px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.fillStyle="#14161c";
        ctx.fillText(s.k==="tor"?s.text:"START",mx,Math.min(a0[1],a1[1])-hh+T*0.12);
      }
    }
    ctx.restore();
  }

  // Szene einflechten: alles mit Schluessel <= key, das noch nicht gezeichnet ist (die Laeufer laufen aufsteigend nach gx+gy)
  function zfIsoSzeneBis(key){
    const f=zfIsoF; if(!f)return;
    const w=f.welt, pal=f.pal, s=w.szene;
    while(f.zeiger<s.length&&s[f.zeiger].key<=key){
      const e=s[f.zeiger++];
      if(e.k==="t")zfIsoKachelZeichnen(w,pal,e.i,e.j,true); else zfIsoRequisitZeichnen(w,pal,e);
    }
  }
  const zfIsoSchluessel=(u,platz)=>{ const f=zfIsoFuss(u,platz); return f.gx+f.gy; };

  // Der Boden einmal: Himmel, Sockel, alle Kacheln (nur sichtbare), danach beginnt die Szene
  function zfIsoBoden(){
    const w=zfIsoWelt(), pal=zfIsoPalette();
    zfIsoKameraEinrichten();
    zfIsoF=Object.assign(zfIsoRahmen(),{welt:w,pal,zeiger:0});
    const T=zfIsoF.T;
    ctx.save();
    const g=ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,zfPalette().himmel[0]); g.addColorStop(1,zfPalette().himmel[1]);
    ctx.fillStyle=zfIsoTon("#101820",1); ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=0.5; ctx.fillStyle=g; ctx.fillRect(0,0,W,H); ctx.globalAlpha=1;
    // Kacheln hinten nach vorn (Diagonalen), nur was im Bild liegt
    const WB=w.WB, HB=w.HB;
    for(let s=0;s<=WB+HB-2;s++){
      for(let i=Math.max(0,s-HB+1);i<=Math.min(WB-1,s);i++){
        const j=s-i, t=j*WB+i;
        const m=zfIsoBild(i+0.5,j+0.5,w.c[t*4]);
        if(m[0]<-T*1.5||m[0]>W+T*1.5||m[1]<-T*3.5||m[1]>H+T*4.5)continue;
        zfIsoKachelZeichnen(w,pal,i,j,true);
      }
    }
    ctx.restore();
    zfIsoSicht=[]; zfIsoMarken=[];
  }
  // Die Reste der Szene (alles hinter dem letzten Laeufer) nach der Laeuferschleife
  function zfIsoSzeneRest(){ if(zfIsoF){ zfIsoSzeneBis(1e9); zfIsoMarkenZeichnen(); } }

  // ---- Z2: Regie-Kamera -----------------------------------------------------------------------------------------------------
  function zfIsoLaeuferZiel(u){
    const platz=rennFertig.indexOf(u), f=zfIsoFuss(u,platz);
    return zfIsoZiel(f.gx,f.gy,f.h);
  }
  // Ein Kamera-Schritt (dt in Sim-Sekunden, ohne Zeitdehnung gedacht: Fahrt je Wandsekunde mit zeitFaktor)
  function zfIsoKameraEinrichten(){
    if(!zfIsoK.welt){ zfIsoK.welt=true; zfIsoWelt(); }
  }
  function zfIsoKameraUpdate(dt){
    const k=zfIsoK;
    const fok=bahnFokus!=null?LAEUFER.find(o=>o.id===bahnFokus):null;
    const aktiv=LAEUFER.filter(o=>o.fertig==null&&(o.startT||0)<=rennT);
    const wartend=LAEUFER.some(o=>o.fertig==null&&(o.startT||0)>rennT);
    let zx, zy;
    // Totale: vor dem ersten Start und wenn alle im Ziel sind
    const total=rennT<2.5||(!aktiv.length&&!wartend);
    if(total&&!k.frei){
      const w=zfIsoWelt(), m=zfIsoZiel(ZF_ISO_WB/2,ZF_ISO_HB/2,1);
      zx=m[0]; zy=m[1];
      if(k.stufe!=="weit"){ k.stufe="weit"; k.stufeSeit=rennT; }
      k.einstellung="Totale"; k.grund=aktiv.length?"Lage vor dem Start: die Welt ist größer als der Schirm":(wartend?"Lage vor dem Start":"Alle im Ziel: die Strecke im Überblick");
      k.id=fok?fok.id:null; k.ansage="";
    }else if(k.frei){
      zx=k.frei.x; zy=k.frei.y; k.einstellung="Freie Kamera"; k.grund=k.frei.grund||"Auf Klick";
    }else if(fok){
      const ziel=zfIsoLaeuferZiel(fok);
      if(k.id==null||!LAEUFER.some(o=>o.id===k.id)){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; }
      if(fok.id!==k.id){
        const altU=LAEUFER.find(o=>o.id===k.id), alt=altU?zfIsoLaeuferZiel(altU):[k.x,k.y];
        const weit=Math.hypot(ziel[0]-k.x,ziel[1]-k.y)>10;     // mehr als etwa 20 m im Bild: ein Schnitt, keine Fahrt
        const grund=(altU&&altU.fertig!=null)?"Schnitt: "+fok.n+" ist jetzt auf der Strecke, der Vorgänger im Ziel":"Schnitt: "+fok.n+" liegt knapp am Hot Seat";
        if(!weit){ k.id=fok.id; k.cutBis=null; k.einstellung="Verfolgerfahrt"; k.grund="Fahrt zu "+fok.n; }
        else if(!bahnFokusAuto){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Freie Kamera"; k.grund="Klick auf "+fok.n; }
        else if(k.cutBis==null){
          if(rennT-k.cutSeit>=3){ k.cutBis=rennT+1.0; k.cutId=fok.id; k.ansage="in 1,0 s: "+grund; k.grund=grund; }
          else { k.id=fok.id; k.einstellung="Verfolgerfahrt"; k.grund="Fahrt zu "+fok.n+" (zwischen zwei Schnitten mindestens 3 s)"; }
        }else{
          k.cutId=fok.id;
          if(rennT>=k.cutBis){ k.id=k.cutId; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Schnitt"; }
          else k.ansage="in "+Math.max(0,k.cutBis-rennT).toFixed(1).replace(".",",")+" s: "+grund;
        }
      }else{ k.cutBis=null; k.ansage=""; if(k.einstellung==="Totale"||k.einstellung==="Freie Kamera"||k.einstellung==="Schnitt")k.einstellung="Verfolgerfahrt"; if(k.einstellung==="Verfolgerfahrt")k.grund=bahnFokusAuto?"Folgt "+fok.n+" (Auto-Regie)":"Folgt "+fok.n; }
      const ak=LAEUFER.find(o=>o.id===k.id)||fok, z2=zfIsoLaeuferZiel(ak);
      // ein Stueck vor dem Laeufer, damit der Weg voraus im Bild liegt
      const vor=zfIsoWelt().wp(Math.min(1,ak.fertig!=null?1:ak.pos+0.012),0), vz=zfIsoZiel(vor.gx,vor.gy,vor.h);
      const lauf=ak.fertig==null&&(ak.startT||0)<=rennT;
      zx=lauf?z2[0]*0.65+vz[0]*0.35:z2[0]; zy=lauf?z2[1]*0.65+vz[1]*0.35:z2[1];
      // Zoomstufe: nah beim Einholen (ein anderer Laeufer auf der Strecke innerhalb von etwa 7 m), sonst mittel; mindestens 2 s je Stufe
      let wunsch="mittel", grundZ="";
      if(lauf){
        const w=zfIsoWelt(); let nahe=null, nd=1e9;
        for(const o of aktiv){ if(o===ak)continue; const d=Math.abs(o.pos-ak.pos)*w.L; if(d<nd){ nd=d; nahe=o; } }
        if(nahe&&nd<=7){ wunsch="nah"; grundZ="Einholen: "+nahe.n+" "+nd.toFixed(0)+" m "+(nahe.pos>ak.pos?"voraus":"dahinter"); }
      }
      if(wunsch!==k.stufe&&rennT-k.stufeSeit>=2){ k.stufe=wunsch; k.stufeSeit=rennT; }
      if(k.einstellung==="Verfolgerfahrt"||k.einstellung==="Schnitt"){ if(k.stufe==="nah"){ k.einstellung="Nahaufnahme"; k.grund=grundZ||k.grund; } }
      else if(k.einstellung==="Nahaufnahme"&&k.stufe!=="nah"){ k.einstellung="Verfolgerfahrt"; }
      if(k.einstellung==="Nahaufnahme"&&k.stufe==="nah")k.grund=grundZ||k.grund;
    }else return;
    const t=Math.min(1,dt*(total?1.5:4));
    if(k.x===0&&k.y===0){ k.x=zx; k.y=zy; }
    k.x+=(zx-k.x)*t; k.y+=(zy-k.y)*t;
    // der verfolgte Laeufer bleibt im oberen Bilddrittel-Mitte: nie tiefer als 66 % der Hoehe (dort liegen Profil und Karte)
    if(!k.frei&&fok){
      const a=LAEUFER.find(o=>o.id===k.id)||fok, zz=zfIsoLaeuferZiel(a), T=zfIsoStufe();
      const sy=H*0.56+T*(zz[1]-k.y), sx=W*0.46+T*(zz[0]-k.x);
      if(sy>H*0.64)k.y+=(sy-H*0.64)/T;
      if(sy<H*0.3)k.y-=(H*0.3-sy)/T;
      if(sx>W*0.7)k.x+=(sx-W*0.7)/T;
      if(sx<W*0.25)k.x-=(W*0.25-sx)/T;
    }
  }

  // ---- Klicks: Laeufer im Bild, Mini-Karte, ins Leere -------------------------------------------------------------------------------
  function zfIsoVerdrahten(){
    if(zfIsoVerdrahtet||typeof cv==="undefined"||!cv)return;
    zfIsoVerdrahtet=true;
    cv.addEventListener("click",ev=>{
      if(!zfIso())return;
      const r=cv.getBoundingClientRect(); if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(W/r.width), my=(ev.clientY-r.top)*(H/r.height);
      const kh=zfIsoKarteHit;
      if(kh&&mx>=kh.x&&mx<=kh.x+kh.b&&my>=kh.y&&my<=kh.y+kh.h){
        let best=null, bd=64;
        for(const q of kh.punkte){ const d=Math.hypot(mx-q.x,my-q.y); if(d<bd){ bd=d; best=q; } }
        if(best&&bd<=8){ zeitfahrenFokusWaehlen(best.id); zfIsoK.frei=null; return; }
        const px=(mx-kh.ox)/kh.T, py=(my-kh.oy)/kh.T, a=KERN_ANSICHTEN.raute;
        // zurueck ueber die Bodenebene (Hoehe 0): px = a*gx + c*gy, py = b*gx + d*gy
        const det=a.a*a.d-a.c*a.b, gx=(px*a.d-py*a.c)/det, gy=(py*a.a-px*a.b)/det;
        const z=zfIsoZiel(Math.max(0,Math.min(ZF_ISO_WB,gx)),Math.max(0,Math.min(ZF_ISO_HB,gy)),zfIsoHoeheAn(gx,gy));
        zfIsoK.frei={x:z[0],y:z[1],grund:"Klick auf die Karte"}; bahnFokusAuto=false; ttPanelSig=""; renderZeitfahrenPanel();
        return;
      }
      let best=null, bd=1e9;
      for(const q of zfIsoSicht){ const dx=mx-q.x, dy=my-(q.y-22); if(Math.abs(dx)<=Math.max(12,q.b)&&dy>=-34&&dy<=34){ const d=dx*dx+dy*dy; if(d<bd){ bd=d; best=q; } } }
      if(best){ zfIsoK.frei=null; zeitfahrenFokusWaehlen(best.id); return; }
      if(!bahnFokusAuto||zfIsoK.frei){ zfIsoK.frei=null; bahnFokusAuto=true; ttPanelSig=""; renderZeitfahrenPanel(); }
    });
  }
  function zfIsoHoeheAn(gx,gy){
    const w=zfIsoWelt(), i=Math.max(0,Math.min(w.WB-1,Math.floor(gx))), j=Math.max(0,Math.min(w.HB-1,Math.floor(gy))), t=j*w.WB+i;
    return (w.c[t*4]+w.c[t*4+1]+w.c[t*4+2]+w.c[t*4+3])/4;
  }

  // ---- Z3: Mini-Karte, Regie-Feld, Einblendung (nach allem anderen gezeichnet) --------------------------------------------------------
  let zfIsoKarteBild=null;                    // {schluessel, cv}
  function zfIsoKarteZeichnen(){
    const w=zfIsoWelt(), a=KERN_ANSICHTEN.raute, MT=3.0;
    const bx=-ZF_ISO_HB*0.5, by0=-1.6, bb=(ZF_ISO_WB+ZF_ISO_HB)*0.5*MT, bh=((ZF_ISO_WB+ZF_ISO_HB)*0.25+2.4)*MT;
    const X=14, Y=H-52-bh-8, ox=X-bx*MT, oy=Y-by0*MT;
    zfIsoKarteHit={x:X-6,y:Y-6,b:bb+12,h:bh+12,T:MT,ox,oy,punkte:[]};
    const pal=zfIsoF?zfIsoF.pal:zfIsoPalette();
    ctx.save();
    ctx.fillStyle="rgba(8,10,14,.74)"; zfRundRechteck(X-6,Y-6,bb+12,bh+12,6); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.28)"; ctx.lineWidth=1; ctx.stroke();
    const s=pal.gras+"|"+Math.round(bb);
    if(!zfIsoKarteBild||zfIsoKarteBild.schluessel!==s||zfIsoKarteBild.w!==w){
      const oc=document.createElement("canvas"); oc.width=Math.ceil(bb)+2; oc.height=Math.ceil(bh)+2; const c2=oc.getContext("2d");
      const P=(gx,gy,h)=>[(a.a*gx+a.c*gy-bx)*MT+1,(a.b*gx+a.d*gy-0.5*h-by0)*MT+1];
      for(let sdi=0;sdi<=w.WB+w.HB-2;sdi++)for(let i=Math.max(0,sdi-w.HB+1);i<=Math.min(w.WB-1,sdi);i++){
        const j=sdi-i, t=j*w.WB+i, h=(w.c[t*4]+w.c[t*4+1]+w.c[t*4+2]+w.c[t*4+3])/4;
        const q=[P(i,j,w.c[t*4]),P(i+1,j,w.c[t*4+1]),P(i+1,j+1,w.c[t*4+2]),P(i,j+1,w.c[t*4+3])];
        c2.beginPath(); q.forEach((p,m)=>m?c2.lineTo(p[0],p[1]):c2.moveTo(p[0],p[1])); c2.closePath();
        const ty=w.typ[t];
        c2.fillStyle=ty===3?"#8a6a44":ty===2?zfIsoTon(pal.asphalt,1.25):h<-0.5?zfIsoTon(pal.erdeDunkel,0.9):zfIsoTon(pal.gras,0.78+0.075*Math.max(0,h));
        c2.fill();
      }
      zfIsoKarteBild={schluessel:s,cv:oc,w};
    }
    ctx.drawImage(zfIsoKarteBild.cv,X-1,Y-1);
    const Pm=(gx,gy,h)=>[ox+(a.a*gx+a.c*gy)*MT,oy+(a.b*gx+a.d*gy-0.5*h)*MT];
    // Bildausschnitt der Kamera
    const f=zfIsoF||zfIsoRahmen();
    const vw=W/f.T, vh=H/f.T, cx0=f.cx-0.46*vw, cy0=f.cy-0.56*vh;
    ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=1.2;
    ctx.save(); ctx.beginPath(); ctx.rect(X-6,Y-6,bb+12,bh+12); ctx.clip();
    ctx.strokeRect(Math.round(ox+cx0*MT)+0.5,Math.round(oy+cy0*MT)+0.5,Math.round(vw*MT),Math.round(vh*MT));
    ctx.restore();
    // Laeufer (nur unterwegs, Wartende und Eingelaufene als kleine Punkte am Start bzw. Ziel nicht)
    const hs=bahnHotSeat();
    for(const u of [...LAEUFER].sort((p,q)=>(p.id===bahnFokus)-(q.id===bahnFokus))){
      const fertig=u.fertig!=null, wartet=!fertig&&(u.startT||0)>rennT;
      if(wartet||fertig)continue;
      const fz=zfIsoFuss(u,-1), p=Pm(fz.gx,fz.gy,fz.h), fokus=u.id===bahnFokus;
      ctx.beginPath(); ctx.arc(p[0],p[1],fokus?4.4:2.8,0,6.283); ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fill();
      ctx.strokeStyle=fokus?"#fff":"rgba(8,10,14,.9)"; ctx.lineWidth=fokus?1.6:1; ctx.stroke();
      zfIsoKarteHit.punkte.push({id:u.id,x:p[0],y:p[1]});
    }
    // Start und Ziel
    const s0=Pm(...(()=>{ const q=w.wp(0,0); return [q.gx,q.gy,q.h]; })()), s1=Pm(...(()=>{ const q=w.wp(1,0); return [q.gx,q.gy,q.h]; })());
    ctx.font="800 8px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.fillStyle="#f2f4f8";
    ctx.fillText("S",s0[0],s0[1]-4); ctx.fillText("Z",s1[0],s1[1]-4);
    ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="left"; ctx.fillStyle="#97a1b3"; ctx.fillText("KARTE",X,Y+bh+4);
    ctx.restore();
  }
  // Feste Plaetze am Rand (wie die Grafik einer Sportuebertragung), nie ueber den Figuren: das Regie-Feld sitzt klein links unten
  // ueber der Karte, der Kopf (Naechster, Hot Seat, im Ziel) rechts unten ueber dem Profil, die Karte links unten, das Profil unten.
  function zfIsoRegieFeld(){
    const k=zfIsoK, kh=zfIsoKarteHit;
    const zeilen=[[k.einstellung.toUpperCase()+" · "+k.stufe,"#f2d75a","800 10px "]];
    if(k.ansage)zeilen.push([k.ansage,"#ff8a7a","800 9.5px "]); else zeilen.push([k.grund||"","#e8ecf4","600 9.5px "]);
    ctx.save(); ctx.textAlign="left";
    const w=212, h=zeilen.length*13+9, x=14, y=(kh?kh.y:H-170)-h-5;
    ctx.fillStyle="rgba(10,12,18,.8)"; zfRundRechteck(x,y,w,h,5); ctx.fill();
    ctx.strokeStyle=k.ansage?"rgba(255,138,122,.65)":"rgba(240,235,220,.25)"; ctx.lineWidth=1; ctx.stroke();
    zeilen.forEach((z,q)=>{ ctx.fillStyle=z[1]; ctx.font=z[2]+ZF_SCHRIFT; let t=z[0]; while(t.length>6&&ctx.measureText(t).width>w-14)t=t.slice(0,-2); if(t!==z[0])t+="…"; ctx.fillText(t,x+8,y+15+q*13); });
    ctx.restore();
  }
  function zfIsoKopf(){
    let nxt=null, rest=0, imZiel=0;
    for(const u of LAEUFER){
      if(u.fertig!=null){ imZiel++; continue; }
      if((u.startT||0)>rennT){ rest++; if(!nxt||(u.startT||0)<(nxt.startT||0))nxt=u; }
    }
    const hs=bahnHotSeat(), zeilen=[];
    if(nxt)zeilen.push([["NÄCHSTER ","#97a1b3"],[nxt.n.length>12?nxt.n.slice(0,11)+"…":nxt.n,bahnSeitenFarbe(nxt.seite)],["  "+bahnZeitText(bahnSpanneAnzeige(Math.max(0,(nxt.startT||0)-rennT))),"#ff8a7a"]]);
    if(hs)zeilen.push([["HOT SEAT ","#f2d75a"],[hs.u.n.length>12?hs.u.n.slice(0,11)+"…":hs.u.n,bahnSeitenFarbe(hs.u.seite)],["  "+fmtZielzeit(hs.zeit),"#f2f4f8"]]);
    if(imZiel>0)zeilen.push([["✓ "+imZiel+"/"+LAEUFER.length+" im Ziel","#7fe0a0"]]);
    ctx.save(); ctx.textAlign="left"; ctx.font="800 10px "+ZF_SCHRIFT;
    zeilen.forEach((z,q)=>{
      let w=14; for(const t of z)w+=ctx.measureText(t[0]).width;
      const x=W-14-w, y=H-52-(zeilen.length-q)*19;
      ctx.fillStyle="rgba(10,12,18,.8)"; zfRundRechteck(x,y,w,16,5); ctx.fill();
      let tx=x+7; for(const t of z){ ctx.fillStyle=t[1]; ctx.fillText(t[0],tx,y+12); tx+=ctx.measureText(t[0]).width; }
    });
    ctx.restore();
  }
  // Ring in Teamfarbe am Boden und drei Buchstaben darunter (kernKuerzel, B1); der Fokus mit weissem Ring. Eingelaufene nur den Ring.
  function zfIsoBodenmarke(u,x,y,fertig){
    const T=zfIsoStufe(), rx=T*0.3, ry=rx*0.5, fy=y+16, fokus=u.id===bahnFokus;
    ctx.save();
    ctx.strokeStyle=fokus?"#ffffff":bahnSeitenFarbe(u.seite); ctx.lineWidth=fokus?2.4:1.6; ctx.globalAlpha=fertig?0.55:0.95;
    ctx.beginPath(); ctx.ellipse(x,fy,rx,ry,0,0,6.283); ctx.stroke();
    if(fokus){ ctx.strokeStyle=bahnSeitenFarbe(u.seite); ctx.lineWidth=1.4; ctx.beginPath(); ctx.ellipse(x,fy,rx+3,ry+1.5,0,0,6.283); ctx.stroke(); }
    ctx.restore();
    // das Kuerzel kommt erst nach der Szene (zfIsoSzeneRest): Kacheln davor wuerden es sonst uebermalen
    if(!fertig)zfIsoMarken.push({x,y:fy+ry+Math.max(9,T*0.17)+5,t:kernKuerzel(u),farbe:fokus?"#ffffff":bahnSeitenFarbe(u.seite),px:Math.max(8,Math.round(T*0.17))});
  }
  function zfIsoMarkenZeichnen(){
    ctx.save(); ctx.textAlign="center"; ctx.lineWidth=2.6; ctx.strokeStyle="rgba(8,10,14,.9)";
    for(const m of zfIsoMarken){ ctx.font="800 "+m.px+"px "+ZF_SCHRIFT; ctx.strokeText(m.t,m.x,m.y); ctx.fillStyle=m.farbe; ctx.fillText(m.t,m.x,m.y); }
    ctx.restore(); zfIsoMarken=[];
  }
  function zfIsoUeberlagerung(){
    zfIsoVerdrahten();
    zfIsoKarteZeichnen();
    zfIsoRegieFeld();
  }
  // Laeufer-Rahmen fuer Klicks (aus der Laeuferschleife in zeichneSpurt aufgerufen)
  function zfIsoLaeuferMerken(u,x,y,sk){ zfIsoSicht.push({id:u.id,x,y:y+16,b:12*sk,groesse:u.groesse}); }
  // Neues Rennen: Kamera und Merker zuruecksetzen (aufgerufen aus bauSpurt, 63-02). Nur Anzeige.
  function zfIsoReset(){
    Object.assign(zfIsoK,{x:0,y:0,id:null,stufe:"mittel",stufeSeit:-99,cutBis:null,cutId:null,cutSeit:-99,ansage:"",grund:"",einstellung:"Totale",frei:null,welt:false});
    zfIsoF=null; zfIsoSicht=[]; zfIsoKarteHit=null;
  }
