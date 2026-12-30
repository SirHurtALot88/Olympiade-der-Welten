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
  const ZF_ISO_STUFEN=Object.freeze({weit:30,mittel:60,nah:80,kontakt:96});   // 29.12. (Time-Trial als Benchmark): die Fahrer sind die Hauptsache (vorher 24/42/56/72, Figuren winzig). Der Massstab gleitet weiter weich (k.T, mit Hysterese k.Th); "weit" nur vor dem Start, im Trichter und wenn alle im Ziel sind
  // Freie Bildflaeche (Anteil der Leinwand): links/rechts liegen Spielerkarten, oben Kopfzeile, unten Hoehenprofil und Satz. Fuer die Einpassung zfKamPasst (nur Anzeige).
  const ZF_FREI_FELD=Object.freeze({x0:0.18,x1:0.82,y0:0.14,y1:0.80});
  // Steht eine Figur (x, Fusshoehe y, Figurhoehe fh in Bildpunkten) frei zwischen den HUD-Raendern? Ringe, Schilder und Etiketten eines Paars nur dann (sonst hinter Rangliste und Karten).
  const zfFreiImBild=(x,y,fh)=>x>=W*ZF_FREI_FELD.x0&&x<=W*ZF_FREI_FELD.x1&&y>=H*ZF_FREI_FELD.y0+0.6*fh&&y<=H*(ZF_FREI_FELD.y1+0.02);
  const ZF_FIG_E=64*0.0285, ZF_DUELL_T=Object.freeze({min:45,max:92});   // Figurhoehe in Welteinheiten (mal Massstab T = Bildpunkte); Grenzen der Zweier-Einstellung
  // 20.12. (PM-Sichtung 3: "bei Kontakten muss die Kamera wirklich nah ran, die Figuren sind winzig"): im Kontakt-Halt der Rundfahrt (zfKontaktMass) noch naeher als die allgemeinen Stufen:
  // nah 56 -> 84, kontakt 72 -> 108 (Figur etwa 197 statt 131 px bei 1080). Der Deckel in zfKontaktMass (beide Figuren, zweiter Kontakt im Bild) bleibt. Nur Bild.
  const ZF_KONTAKT_STUFEN=Object.freeze({nah:96,kontakt:108});
  const ZF_ZOOM_MIN=0.55, ZF_ZOOM_MAX=1.9;   // 19.12.: Strg+Mausrad zoomt die Regie-Stufe um diesen Faktor (nur Bild)
  const ZF_ISO_UNTEN=-3;                      // Sockel der Welt in Metern
  const ZF_ISO_PUNKTE=Object.freeze([[7,5],[19,5],[19,11],[57,11],[57,29],[30,29],[30,35],[13,35],[13,15]]);
  const ZF_ISO_SCHLUCHT=Object.freeze({x0:44,y0:18,y1:22,boden:-2});
  const ZF_ISO_ENGE=Object.freeze({x0:34,x1:44,h:2});
  let zfIsoWeltSpeicher=null;                 // {schluessel, welt}
  let zfIsoF=null;                            // Bildzustand des laufenden draw()
  const zfBlickBew=new WeakMap();             // Feld-Etappe: Laeufer -> letzter Bezugspunkt des Fusses und Bewegungsrichtung im Bild (zfIsoBlick), nur Anzeige
  const zfBlickGezeigt=new WeakMap();         // Laeufer -> die zuletzt GEZEIGTE Blickrichtung (blickAus-Schluessel, 65-02); nur fuer den Sicht-Waechter
  let zfIsoSicht=[];                          // [{id,x,y}] Laeufer im Bild (fuer Klicks)
  let zfIsoMarken=[];                         // Kuerzel am Boden, nach der Szene gezeichnet
  let zfIsoKarteHit=null;                     // Mini-Karte: {x,y,b,h,T,ox,oy}
  let zfIsoVerdrahtet=false;
  const zfIsoK={x:0,y:0,id:null,stufe:"mittel",stufeSeit:-99,cutBis:null,cutId:null,cutSeit:-99,ansage:"",grund:"",einstellung:"Verfolgerfahrt",frei:null,welt:false,T:null,Th:null,satz:"",zoomF:1,vx:0,vy:0,vId:null,vT:null,vzx:0,vzy:0};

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
  // Welche Welt gerade gilt: Gebiet, Seed der Strecke und alles, was Weg und Belag bestimmt. EINE Quelle fuer Bild (zfIsoWelt) und Rechnung (zfSimWelt).
  function zfIsoWeltKopf(){
    const zonen=BA().gelaende||[];
    const wid=zfIsoWeltId(), thema0=ZF_ISO_WELTEN[wid], sk=thema0.gemalt?zfIsoStreckeSchluessel():"", schl=wid+(sk?"|"+sk:"")+JSON.stringify(zonen)+"|"+bahnZfTyp+JSON.stringify(BA().belag||null)+(zfAbAn()?"|ab"+zfAbsSchluessel():"");   // der Streckentyp (61-11) steht im Schluessel: Belag und Requisiten wechseln mit ihm
    return {wid,thema0,sk,schl};
  }
  // Die erzeugte Strecke je Schluessel (Zufallssuche, teuer): Bild und Rechnung teilen sie sich, die letzten paar bleiben liegen.
  const zfHThemen=new Map();
  function zfHThemaGemerkt(thema0,sk,schl){
    let t=zfHThemen.get(schl);
    if(!t){ t=zfHThemaFuerSeed(thema0,sk); zfHThemen.set(schl,t); if(zfHThemen.size>6)zfHThemen.delete(zfHThemen.keys().next().value); }
    return t;
  }
  // DIE KARTE FUER DIE RECHNUNG (22.12., Stempel zeitfahrenEchteKarte): nur Weg, Laenge und Hoehen derselben Welt wie im Bild -- kein Boden-Raster, keine Requisiten,
  // kein Bild, kein Canvas. Laeuft darum auch in der Buchung (Node). Gleiche Zahlen wie zfHWelt (beide gehen durch zfHWeg). Gemerkt nach den Dingen, die das Rennen
  // ausmachen (ohne je Aufruf den Schluessel-Text zu bauen: die Rechnung fragt mehrmals je Schritt).
  let zfSimSpeicher=null;
  function zfSimWelt(){
    const s=zfSimSpeicher, A=BA();
    if(s&&s.saat0===zfRfSaat0&&s.idx===zfRfIdx&&s.satz===zfRfSatz&&s.gel===A.gelaende&&s.belag===A.belag&&s.typ===bahnZfTyp&&s.abs===zfAbsListe&&s.qa===zfIsoStreckeQa&&s.wqa===zfIsoWeltQa){ zfHBreiteSetzen(s.welt); return s.welt; }
    const k=zfIsoWeltKopf(), thema=zfHThemaGemerkt(k.thema0,k.sk,k.schl);
    const welt=Object.assign(zfHWeg(thema.gemalt),{gemalt:true,thema,schluessel:k.schl});
    zfSimSpeicher={saat0:zfRfSaat0,idx:zfRfIdx,satz:zfRfSatz,gel:A.gelaende,belag:A.belag,typ:bahnZfTyp,abs:zfAbsListe,qa:zfIsoStreckeQa,wqa:zfIsoWeltQa,welt};
    return welt;
  }
  function zfIsoWelt(){
    const zonen=BA().gelaende||[];
    const {wid,thema0,sk,schl}=zfIsoWeltKopf();
    if(thema0.gemalt)zfHWid=wid;
    if(zfIsoWeltSpeicher&&zfIsoWeltSpeicher.schluessel===schl){ if(zfIsoWeltSpeicher.welt.gemalt)zfHBreiteSetzen(zfIsoWeltSpeicher.welt); return zfIsoWeltSpeicher.welt; }
    if(thema0.gemalt){ const wg=zfHWelt(wid,zfHThemaGemerkt(thema0,sk,schl),schl); zfIsoWeltSpeicher={schluessel:schl,welt:wg}; return wg; }
    const thema=thema0;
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
  // 20.12. (PM-Sichtung): Massstab im Kontakt-Halt der Rundfahrt: die Stufe (mal Wunschzoom), aber nie so nah, dass der Abstand von Akteur und Ziel im Bild mehr als etwa 55 % der kurzen Bildkante fuellt (beide muessen im Bild bleiben) und nie so nah, dass ein zweiter Kontakt bis 4 m um den Halt ausserhalb laege (Hoehe des Bildes durch 10; bei 1080 Hoehe kein Deckel, im Messausschnitt der Spur 470 hoch etwa 47). Nur Bild.
  function zfKontaktMass(halt){
    const Tz=(ZF_KONTAKT_STUFEN[zfIsoK.stufe]||ZF_ISO_STUFEN[zfIsoK.stufe]||48)*zfIsoK.zoomF, za=zfIsoLaeuferZiel(halt.a), zb=zfIsoLaeuferZiel(halt.b), d=Math.hypot(za[0]-zb[0],za[1]-zb[1]);
    return Math.min(Tz,0.55*Math.min(W,H)/Math.max(0.5,d),H/6);   // H/6 (vorher H/10 = 47, also weiter weg als die neue Stufe mittel): ein zweiter Kontakt in der Naehe und die ganze Figur bleiben im Bild
  }
  function zfIsoStufe(){ return zfIsoK.T!=null?zfIsoK.T:(zfIsoK.Th||ZF_ISO_STUFEN[zfIsoK.stufe]||48)*zfIsoK.zoomF; }   // 19.12.: weicher Zoom (zfIsoK.T gleitet zur Stufe mal Wunschzoom)
  // Einpassen (nur Kamera): groesster Massstab (tMin..tMax), bei dem alle Punkte [x,y,hoehe] (Welteinheiten, Fuss; hoehe = Koerper ueber dem Fuss, sonst Figur samt Schild) in der freien Bildflaeche
  // liegen, und die Mitte dieses Kastens; null, wenn es selbst bei tMin nicht passt.
  function zfKamPasst(punkte,tMax,tMin){
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const q of punkte){ const h=q.length>2?q[2]:ZF_FIG_E+0.4; x0=Math.min(x0,q[0]-0.6); x1=Math.max(x1,q[0]+0.6); y0=Math.min(y0,q[1]-h); y1=Math.max(y1,q[1]+0.2); }
    const F=ZF_FREI_FELD, T=Math.min(tMax,(F.x1-F.x0)*W/Math.max(0.1,x1-x0),(F.y1-F.y0)*H/Math.max(0.1,y1-y0));
    return T<tMin?null:{T,cx:(x0+x1)/2,cy:(y0+y1)/2};
  }
  // Kameralage, bei der der Welt-Punkt (cx,cy) beim Massstab T in der Mitte der freien Flaeche liegt (zfIsoRahmen: ox=0,46 W, oy=0,56 H)
  function zfKamMitte(cx,cy,T){ const F=ZF_FREI_FELD; return [cx-((F.x0+F.x1)/2-0.46)*W/T, cy-((F.y0+F.y1)/2-0.56)*H/T]; }
  // Kontakt-Halt: der Rahmen um das Paar (gezeichnete Lage, ganze Figuren). Laufen daneben noch andere Kontakte (Pulk), gehoeren sie dazu: jede gerechnete Aktion bleibt im Bild, auch wenn die Regie nah dran ist. null = passt nicht (dann nur das Opfer).
  function zfKontaktRahmen(halt){
    const andere=zfKoPaare.filter(h=>rennT>=h.t0&&rennT<h.bis&&(h.a!==halt.a||h.b!==halt.b)&&LAEUFER.includes(h.b));
    const leute=new Set([halt.a,halt.b]); for(const h of andere){ leute.add(h.a); leute.add(h.b); }
    const f=(l)=>{ const r=zfKamPasst(l.map(u=>zfKamPunkt(u)),zfKontaktMass(halt),ZF_ISO_STUFEN.weit+6); if(r)r.leute=l; return r; };
    return f([...leute])||f([halt.a,halt.b]);
  }
  // Bildpunkt eines Laeufers, wie er GEZEICHNET wird (mit Pulk-Entzerrung)
  function zfKamPunkt(u){ const f=zfIsoFussAnz(u,rennFertig.indexOf(u)); return zfIsoZiel(f.gx,f.gy,f.h); }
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
  function zfIsoFuss(u,platz,welt){
    const w=welt||zfIsoWelt(), n=BAHNEN_N();   // welt: die Karte der Rechnung (zfSimWelt), sonst die gezeichnete
    let quer=((u.bahnZ+0.5)/n-0.5)*1.9;
    if(w.gemalt){
      // H2-Nachbesserung 2 (13.12.): Querversatz, Warteschlange und Auslauf bleiben auf dem gezeichneten Pflaster (nur Anzeige, u.pos bleibt).
      // Die Strasse ist je Bogenlaenge unterschiedlich breit (zfHHalbBreite); davon gehen Randstein und Fussbreite (0,7 m) ab. Wartende stehen
      // auf der Strecke vor dem Start (der Weg beginnt EXT = 6 m davor), Eingelaufene hinter dem Ziel (ebenso EXT), beide folgen der Kurve.
      const rand=(s)=>Math.max(0.3,zfHHalbBreite(s)-0.7);
      // S1 (v2): im Massenstart mit Stempel laufen die Zwoelf ueber die GANZE Wegbreite (je Platz ein Streifen, 0,9 der Breite), nicht in einer 1,9 m schmalen Reihe: so sieht man den Trichter von sechs auf drei Spuren (nur Anzeige)
      const abBreit=zfAbAn()&&zfRfGridAn(), qAb=(s)=>abBreit?((u.bahnZ+0.5)/n-0.5)*1.8*rand(s):quer;
      { const rs=zfRfRasterVon(u);   // 61-12 (R3): Massenstart-Raster, sechs Spuren in zwei Reihen nach Slots, hinter der Linie; ab 12 % Strecke gleitet die Spur ganz in die gewohnte Lage
        const uebergang=abBreit?0.06:0.12;   // S1: auf dem langen Weg etwa 18 m statt 37 m
        if(rs&&u.fertig==null&&u.pos<uebergang){
          const lq=rs.quer, t=Math.max(0,u.pos)/uebergang, s0=w.EXT+u.pos*w.L, m0=rand(s0)+0.4, q=Math.max(-m0,Math.min(m0,lq*(1-t)+qAb(s0)*t));
          if(u.pos<0){ const a=w.stelle(s0,q); return {gx:a.gx,gy:a.gy,h:a.h}; }
          const a=w.wp(u.pos,q); return {gx:a.gx,gy:a.gy,h:a.h};
        } }
      if(u.fertig==null&&(u.startT||0)>rennT){
        const k=zfWarteIndex(u), r=Math.floor(Math.min(k,11)/3), s=w.EXT-(1.8+r*1.15), q=[-1.5,0,1.5][k%3], a=w.stelle(s,Math.max(-rand(s),Math.min(rand(s),q)));   // 14.12.: drei Spuren nebeneinander statt zwei, mehr Abstand, damit die Startgruppe nicht uebereinander steht
        return {gx:a.gx,gy:a.gy,h:a.h};
      }
      if(platz>=0){
        const s=w.EXT+w.L+Math.min(w.EXT-0.8,1.8+Math.floor(platz/6)*1.0), q=((platz%6)-2.5)*0.9, a=w.stelle(s,Math.max(-rand(s),Math.min(rand(s),q))), e=w.wp(1,0);
        return {gx:a.gx,gy:a.gy,h:e.h};
      }
      const sp=w.EXT+Math.max(0,Math.min(1,u.pos))*w.L, m=rand(sp);
      // BAHN-KONTAKT (H4b): Rausschub und Lava-Sturz stehen dort, wo die Rechnung sie hat (u.pos bleibt am Ausgangspunkt, quer ueber den Wegrand hinaus).
      const ko=zfKontaktVersatz(u,m);
      // KONTAKT-NAEHE (Stempel zeitfahrenKontaktNaehe, 20.12.): Rausschub und Sturz beginnen von der Spur aus, in der der Laeufer stand (Feld-Spur und Ausscheren), nicht von der Mittellinie (Sprung um bis zu 1,3 m beim Treffer)
      if(ko){ const a=w.wp(u.pos,Math.max(-m,Math.min(m,zfKnAn()?qAb(sp)+zfRfR7Quer(u):quer))+ko.quer); return {gx:a.gx,gy:a.gy,h:a.h-ko.runter}; }
      const a=w.wp(u.pos,Math.max(-m,Math.min(m,qAb(sp)+zfRfR7Quer(u))));   // R7 (61-12): beim Abloesen schert der Vorderste seitlich aus (sonst +0)
      return {gx:a.gx,gy:a.gy,h:a.h};
    }
    if(u.fertig==null&&(u.startT||0)>rennT){
      const k=zfWarteIndex(u), a=w.wp(0,0);
      const hinten=1.4+Math.min(k,ZF_RAMPE_SICHT+2)*0.85, q=((k%2)?0.45:-0.45);
      return {gx:a.gx-a.tx*hinten-a.ty*q, gy:a.gy-a.ty*hinten+a.tx*q, h:0};
    }
    if(platz>=0){
      const a=w.wp(1,0), vor=1.8+Math.floor(platz/4)*1.25, q=((platz%4)-1.5)*0.95;   // vier je Reihe, flach: Auslauf bleibt auf der Insel (H2: Ziel liegt 4 m vor dem Weltrand)
      return {gx:a.gx+a.tx*vor-a.ty*q, gy:a.gy+a.ty*vor+a.tx*q, h:a.h};
    }
    const ko=zfKontaktVersatz(u,1.45);
    const a=w.wp(u.pos,ko?quer+ko.quer:quer);
    return {gx:a.gx,gy:a.gy,h:ko?a.h-ko.runter:a.h};
  }
  // H2-Nachbesserung 2: Pruefsonde. Je Laeufer die Randlage des angezeigten Fusses: dd = Abstand zum gezeichneten Wegrand in Metern (negativ = auf dem
  // Pflaster; D.dd ist der Abstand zur Mittellinie minus halbe Strassenbreite), hAbw = Abweichung der Fusshoehe von der Pflasterhoehe an der naechsten
  // Wegstelle (Bruecke: Fuss auf Deckhoehe, nicht darunter), schlucht = Fuss steht ueber der Schlucht (gk > 0.5, also auf der Bruecke).
  function zfIsoFussProbe(){
    const w=zfIsoWelt(); if(!w.gemalt)return {gemalt:false,laeufer:[]};
    const D=w.D, aus=[];
    for(const u of LAEUFER){
      const platz=rennFertig.indexOf(u), f=zfIsoFuss(u,platz), st=u.fertig!=null?"ziel":((u.startT||0)>rennT?"warte":"lauf");
      const nb=w.nahe(f.gx,f.gy), k=nb[0], gk=zfHSamp(D,D.gk,f.gx,f.gy);
      // Wegenden: hinter dem ersten bzw. letzten Mittelpunkt gibt es kein Pflaster mehr; die Strecke dahinter zaehlt als Ueberstand
      const k2=Math.min(w.n-2,k), tx=w.rx[k2+1]-w.rx[k2], ty=w.ry[k2+1]-w.ry[k2], tl=Math.hypot(tx,ty)||1, tt=((f.gx-w.rx[k])*tx+(f.gy-w.ry[k])*ty)/tl;
      const ueber=(k===0&&tt<0)?-tt:((k===w.n-1&&tt>0)?tt:-1e9), dd=Math.max(zfHSamp(D,D.dd,f.gx,f.gy),ueber);
      aus.push({id:u.id,st,gx:f.gx,gy:f.gy,dd,abstand:nb[1],hAbw:f.h-w.rh[k],schlucht:gk>0.5,pos:u.pos});
    }
    return {gemalt:true,laeufer:aus};
  }
  // Pruefsonde der erzeugten Strecke (13.12.): je Zone Gesamtkruemmung und Geradheit, kleinster Abstand zu fernen Wegteilen, kleinster Randabstand, Bruecke.
  function zfIsoStreckeProbe(){
    const w=zfIsoWelt(); if(!w.gemalt)return {gemalt:false};
    const n=w.n, DS=w.SCHRITT, EXT=w.EXT, L=w.L, G=w.thema.gemalt, S=G.schlucht, schritt=Math.round(1/DS);
    const kAt=(f)=>Math.max(0,Math.min(n-1,Math.round((EXT+f*L)/DS)));
    const dw=(a,b)=>{ let d=b-a; while(d>Math.PI)d-=2*Math.PI; while(d<-Math.PI)d+=2*Math.PI; return d; };
    const kopf=(k)=>{ const a=Math.max(0,k-4), b=Math.min(n-1,k+4); return Math.atan2(w.ry[b]-w.ry[a],w.rx[b]-w.rx[a]); };
    const zonen=(BA().gelaende||[]).map(z=>{ const k0=kAt(z.von), k1=kAt(z.bis); let sum=0, netto=0, h0=kopf(k0); for(let k=k0+schritt;k<=k1;k+=schritt){ const h=kopf(k); sum+=Math.abs(dw(h0,h)); netto+=dw(h0,h); h0=h; }
      return {art:z.art,von:z.von,bis:z.bis,gradBetrag:Math.round(sum*180/Math.PI),gradNetto:Math.round(netto*180/Math.PI)}; });
    let nah=1e9, rand=1e9;
    for(let a=0;a<n;a+=schritt){ rand=Math.min(rand,w.rx[a],w.ry[a],w.WB-w.rx[a],w.HB-w.ry[a]);
      for(let b=a+schritt*24;b<n;b+=schritt){ const d=Math.hypot(w.rx[a]-w.rx[b],w.ry[a]-w.ry[b]); if(d<nah)nah=d; } }
    const fb=(w.brueckeS-EXT)/L, zb=(BA().gelaende||[]).find(z=>fb>=z.von&&fb<=z.bis);
    let schluchtImWeg=0; for(let k=0;k<n;k+=schritt){ if(Math.abs(k*DS-w.brueckeS)>6&&zfHSamp(w.D,w.D.gk,w.rx[k],w.ry[k])>0.05)schluchtImWeg++; }
    return {gemalt:true,erzeugt:G.erzeugt||null,laenge:+(w.len).toFixed(1),zonen,nahMin:+nah.toFixed(2),randMin:+rand.toFixed(2),
      bruecke:{bruchteil:+fb.toFixed(3),zone:zb?zb.art:null,mitte:[+S.x.toFixed(1),+S.y.toFixed(1)]},schluchtImWeg,vulkan:G.vulkan,sv:G.sv||0,start:[+w.rx[0].toFixed(1),+w.ry[0].toFixed(1)],ziel:[+w.rx[n-1].toFixed(1),+w.ry[n-1].toFixed(1)]};
  }
  // PULK ENTZERREN (19.12., nur ANZEIGE; Benchmark-Runde 1: "im Pulk beim Massenstart verdecken sich die Figuren"). Im Massenstart der Feld-Etappe (zfRfGridAn) stehen zwoelf Laeufer auf wenigen Metern Weg, die Strasse wird
  // nach dem Start zu drei Spuren schmal: die Fuesse liegen weniger als eine Figurenbreite auseinander, Koerper, Namen und Etiketten decken sich. zfIsoFuss (Wertung: Windschatten, Kontakt-Naehe) bleibt UNVERAENDERT; nur das, was
  // GEZEICHNET und nach Tiefe sortiert wird (zfIsoXY, zfIsoSchluessel), nimmt zfIsoFussAnz: je Paar, das im BILD naeher als eine Figur steht (Ellipse 34 x 30 Bildpunkte je Figurengroesse), schieben beide sich in der Weltebene
  // weich auseinander (Strecke wie Bild, kein Sprung: der Schub waechst stetig von 0 bei genau einer Figurenbreite). Grenzen: hoechstens 1,8 m laengs, quer nie weiter als Wegrand plus Randstein (0,8 m), hoechstens 3,2 m
  // insgesamt; wer gerade ein Kontakt-Versatz hat (Rausschub, Sturz) wird nicht verschoben. Zustand nur modulweit (nie am Laeufer, Fingerabdruck), Ergebnis je Bild einmal gerechnet.
  const ZF_ENTZ_BREIT=34, ZF_ENTZ_HOCH=30, ZF_ENTZ_LAENGS=1.8, ZF_ENTZ_RAND_PLUS=0.8, ZF_ENTZ_MAX=3.2, ZF_ENTZ_RUNDEN=10;
  let zfEntzSchl="", zfEntzKarte=null, zfEntzAus=false;
  function zfIsoEntzerrung(){
    if(zfEntzAus||!zfRfGridAn())return null;
    const w=zfIsoWelt(); if(!w.gemalt||!w.stelle||!LAEUFER||LAEUFER.length<2)return null;
    const T=zfIsoStufe();
    let schl=LAEUFER.length+"|"+rennT+"|"+T.toFixed(2); for(const u of LAEUFER)schl+="|"+Math.round((u.pos||0)*1e5)+(u.fertig!=null?"f":"");
    if(schl===zfEntzSchl)return zfEntzKarte;
    zfEntzSchl=schl; zfEntzKarte=null;
    const a=KERN_ANSICHTEN.raute, sk=zfIsoFigur(), bx=ZF_ENTZ_BREIT*sk/T, hy=ZF_ENTZ_HOCH*sk/T, L=[];
    for(const u of LAEUFER){
      if(u.fertig!=null||rennFertig.indexOf(u)>=0)continue;
      if(zfKontaktVersatz(u,1))continue;
      const f=zfIsoFuss(u,-1), s0=Math.max(0,Math.min(w.EXT*2+w.L,w.EXT+(u.pos||0)*w.L)), r=w.stelle(s0,0), nx=-r.ty, ny=r.tx;
      L.push({u,fest:false,f,s0,r,nx,ny,x:f.gx,y:f.gy,dq:(f.gx-r.gx)*nx+(f.gy-r.gy)*ny,ds:(f.gx-r.gx)*r.tx+(f.gy-r.gy)*r.ty});
    }
    if(L.length<2)return null;
    // Anschieben (Sozial-Baustein): Helfer und Angeschobener werden genau dort gezeichnet, wo die Rechnung sie hat; alle anderen weichen ihnen aus.
    for(const P of L){ const q=zfKoSchiebt(P.u); if(!q)continue; const Q=L.find(e=>e.u===q); if(Q&&Math.hypot(Q.f.gx-P.f.gx,Q.f.gy-P.f.gy)<=2.0){ P.fest=true; Q.fest=true; } }
    let bewegt=false;
    for(let it=0;it<ZF_ENTZ_RUNDEN;it++){
      const px=L.map(()=>0), py=L.map(()=>0);
      for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){
        const A=L[i], B=L[j], gx=A.x-B.x, gy=A.y-B.y;
        let ux=a.a*gx+a.c*gy, uy=a.b*gx+a.d*gy, e=Math.hypot(ux/bx,uy/hy);
        if(e>=1)continue;
        if(e<1e-3){ ux=(((A.u.id||0)<(B.u.id||0))?1:-1)*bx*1e-3; uy=0; e=1e-3; }   // deckungsgleich: seitlich auseinander, Richtung nach Laeufer-Nummer (kommt praktisch nie vor)
        const k=0.5*(1-e)/e, sx=ux*k, sy=uy*k;                          // beide je die halbe Luecke bis genau eine Figurenbreite (Bildverschiebung ohne Zoom fuer A, minus fuer B)
        const det=a.a*a.d-a.b*a.c; if(Math.abs(det)<1e-9)continue;
        const dgx=(a.d*sx-a.c*sy)/det, dgy=(-a.b*sx+a.a*sy)/det;      // Umkehr der Raute-Abbildung
        px[i]+=dgx; py[i]+=dgy; px[j]-=dgx; py[j]-=dgy; bewegt=true;
      }
      for(let i=0;i<L.length;i++){
        const P=L[i]; if(P.fest)continue; P.x+=px[i]*0.8; P.y+=py[i]*0.8;
        // zurueck in (Weg, quer): Laengsschub und Wegrand begrenzen, insgesamt nicht weiter als ZF_ENTZ_MAX vom echten Fuss
        let ds=(P.x-P.r.gx)*P.r.tx+(P.y-P.r.gy)*P.r.ty, dq=(P.x-P.r.gx)*P.nx+(P.y-P.r.gy)*P.ny;
        ds=Math.max(P.ds-ZF_ENTZ_LAENGS,Math.min(P.ds+ZF_ENTZ_LAENGS,ds));
        const m=Math.max(0.3,zfHHalbBreite(P.s0+ds)-0.7)+ZF_ENTZ_RAND_PLUS, qA=Math.max(-m,Math.min(m,P.dq)), qMin=Math.min(P.dq,-m), qMax=Math.max(P.dq,m);   // wer schon ausserhalb steht (Rausschub-Rest), bleibt dort, wird aber nicht weiter hinaus geschoben
        dq=Math.max(qMin,Math.min(qMax,dq));
        let x=P.r.gx+P.r.tx*ds+P.nx*dq, y=P.r.gy+P.r.ty*ds+P.ny*dq;
        const d=Math.hypot(x-P.f.gx,y-P.f.gy); if(d>ZF_ENTZ_MAX){ x=P.f.gx+(x-P.f.gx)*ZF_ENTZ_MAX/d; y=P.f.gy+(y-P.f.gy)*ZF_ENTZ_MAX/d; }
        P.x=x; P.y=y;
      }
    }
    if(!bewegt)return null;
    const karte=new Map(); for(const P of L)karte.set(P.u,{gx:P.x,gy:P.y,h:P.f.h});
    zfEntzKarte=karte; return karte;
  }
  // Fuss FUER DIE ANZEIGE (Zeichnen, Tiefensortierung, Bildposition); die Wertung liest weiter zfIsoFuss
  function zfIsoFussAnz(u,platz){
    // 64-09/64-11: wer mit Verletzung ausscheidet, bleibt am Wegrand liegen, auch wenn die Rechnung ihn am Ende als Letzten einreiht (nur Bild)
    if(zfVmAusgeschieden(u)){ const w=zfIsoWelt(), pos=Math.max(0,Math.min(1,u.pos||0)), rand=w.gemalt?Math.max(0.3,zfHHalbBreite(w.EXT+pos*w.L)-0.5):1.4, a=w.wp(pos,(u.bahnZ%2?1:-1)*rand); return {gx:a.gx,gy:a.gy,h:a.h}; }
    const f=zfIsoFuss(u,platz);
    if(platz>=0)return f;
    const k=zfIsoEntzerrung(), v=k&&k.get(u);
    return v?{gx:v.gx,gy:v.gy,h:v.h}:f;
  }
  // laeuferXY-Zweig: Bildposition, y so, dass die Fuesse bei y+16 stehen (wie zfSeitenXY)
  function zfIsoXY(u,platz){
    const f=zfIsoFussAnz(u,platz), p=zfIsoBild(f.gx,f.gy,f.h);
    return {x:p[0], y:p[1]-16};
  }
  const zfIsoFigur=()=>Math.max(0.55,zfIsoStufe()*0.0285);
  // LAUFRICHTUNG DER FIGUR (Chris, 13.12.: "Charaktere laufen nach oben, das Modell bewegt sich nach rechts"). Die Figur schaut dorthin, wohin
  // sie auf dem BILDSCHIRM laeuft: Wegrichtung an ihrer Stelle (Fenster +-1,2 m um den Fortschritt, damit eine Kurve nicht zackt), durch
  // dieselbe Raute-Umrechnung wie die Figur selbst, Hoehenstufen (Hang, Bruecke) eingerechnet. Wartende schauen in Startrichtung, Eingelaufene
  // laufen in Zielrichtung aus, wer stuerzt oder getackelt wurde behaelt die Wegrichtung (die Verschiebung zur Seite ist nur Anzeige). Ergebnis:
  // {tx,ty} Einheitsvektor im Bild, {k,r4} aus blickAusWinkel8 (Hysterese gegen Flackern, Erinnerung neben dem Laeufer). Nur Anzeige, kein rr().
  function zfIsoBlick(u,platz){
    if(zfSwJubelAuf(u.id))return {tx:0,ty:1,k:2,r4:2};   // 64-11: der jubelnde Etappensieger dreht sich zum Betrachter (Sueden)
    const w=zfIsoWelt();
    const pos=(u.fertig!=null||platz>=0)?1:(((u.startT||0)>rennT)?0:Math.max(0,Math.min(1,u.pos||0)));
    const d=Math.min(0.5,1.2/Math.max(8,w.L));
    const a=w.wp(Math.max(0,pos-d),0), b=w.wp(Math.min(1,pos+d),0);
    const pa=zfIsoBild(a.gx,a.gy,a.h), pb=zfIsoBild(b.gx,b.gy,b.h);
    let dx=pb[0]-pa[0], dy=pb[1]-pa[1]; const l=Math.hypot(dx,dy);
    if(l>1e-6){ dx/=l; dy/=l; } else { dx=0; dy=0; }
    // 20.12. (2. Runde): gilt auch im Einzel-Zeitfahren der Rundfahrt (Etappe 2): dort stehen die Laeufer seitlich versetzt zur Mittellinie (dd bis 6 Einheiten), in der Haarnadel faehrt der Fuss eine ganz andere Bahn als die Mittellinie (Figur schaute oben, lief aber nach rechts).
    // FELD-ETAPPE (reine Anzeige, 20.12., Sicht-Waechter Blick): die Figur schaut dorthin, wohin sie sich WIRKLICH bewegt (Start-Raster gleitet in die Spur, Ausscheren beim Abloesen, Spurwechsel), nicht nur der Mittellinie entlang.
    // Dazu merkt sich eine WeakMap je Laeufer den letzten Bezugspunkt des Fusses (ohne Kamera); ab 0,5 Einheiten Weg gilt die Richtung vom Bezugspunkt zum Fuss, bis zum ersten solchen Schritt die Wegrichtung. Nichts am Laeufer.
    if((zfRfGridAn()||zfRfAn())&&platz<0&&u.fertig==null&&(u.startT||0)<=rennT&&w.gemalt){
      const f=zfIsoFuss(u,-1), z=zfIsoZiel(f.gx,f.gy,f.h); let st=zfBlickBew.get(u);
      if(!st){ st={x:z[0],y:z[1],dx:0,dy:0,da:false}; zfBlickBew.set(u,st); }
      else { const ax=z[0]-st.x, ay=z[1]-st.y, al=Math.hypot(ax,ay); if(al>6){ st.x=z[0]; st.y=z[1]; st.da=false; } else if(al>=0.5){ st.dx=ax/al; st.dy=ay/al; st.da=true; st.x=z[0]; st.y=z[1]; } }   // ueber 6 Einheiten: Sprung (neue Etappe, Neustart), kein Schritt
      if(st.da){ dx=st.dx; dy=st.dy; }
    }
    const r=blickAusWinkel8(u,dx,dy);
    // r4: die vier Grundrichtungen mit der gewohnten Hysterese (14 Grad) fuer Figuren OHNE Diagonal-Streifen; so weicht ihr Bild nie mehr als eine
    // Viertelrunde plus Hysterese von der Laufrichtung ab (ein Rueckfall aus den acht Sektoren waere bis 67 Grad daneben).
    return {tx:dx,ty:dy,k:r.k,r4:blickAusWinkel(u,dx,dy)};
  }

  // Pruefsonde Laufrichtung: je Laeufer Position des Fusses in Welt-Bildeinheiten (ohne Kamera), Sektor k (0 = O, im Uhrzeigersinn, 8 Sektoren), gezeigte Grundrichtung r4 (0 N, 1 W, 2 S, 3 O) und ob
  // seine Figur Diagonal-Streifen hat (dann wird der Sektor selbst gezeigt, sonst r4). Aus zwei Aufrufen laesst sich die tatsaechliche Bewegung im Bild messen.
  function zfIsoBlickProbe(){
    return LAEUFER.map(u=>{
      const platz=rennFertig.indexOf(u), b=zfIsoBlick(u,platz), f=zfIsoFuss(u,platz), p0=zfIsoZiel(f.gx,f.gy,f.h), z=(typeof pixelFigurLaden==="function")?pixelFigurLaden(u.n):null;
      const w=z&&z.fig&&z.fig.a&&z.fig.a.walk;
      return {id:u.id,n:u.n,st:u.fertig!=null?"ziel":((u.startT||0)>rennT?"warte":"lauf"),x:p0[0],y:p0[1],k:b.k,r4:b.r4,tx:b.tx,ty:b.ty,
        winkel:Math.round(Math.atan2(b.ty,b.tx)*180/Math.PI),diag:figurHatDiagonale(u),pixel:!!z};
    });
  }

  // ---- Welten als Daten und Asset-Tabelle (Z5) ----------------------------------------------------------------------------------------
  // WELTEN-NEUTRAL (PM 12.12., Chris: Dark-Fantasy-Sci-Fi; Strecken fuehren z. B. durch Hoelle, Himmel, Raumstation, Untoten-Sumpf):
  // nichts Irdisches ist fest eingebaut. Eine WELT ist ein Eintrag in ZF_ISO_WELTEN: Name, Deko (Art und Dichte), Hindernisse an
  // festen Stellen, optional eigene Farben. Fehlen die Farben, gelten die der Kulisse (zfPalette). Die Welt-Id kommt aus der gezogenen
  // Kulisse (ZF_ISO_WELT_JE_KULISSE) und faellt auf "standard" (neutral) zurueck. Neue Welten sind neue Eintraege, kein neuer Code;
  // der Welten- und Hindernis-Generator (Branch claude/welten-hindernisse-12-12) liefert Eintraege und Segmentlisten dazu.
  // Deko-Arten: baum (Palette-Stil), fels, zuschauer; weitere Arten kommen mit den Assets. Hindernis-Eintraege: {art,x,y,r} in Kacheln.
  // Gebiet-Eintrag: gleiche Welt-Masse und Notweg wie der Hoellenschlund (Weg und Schlucht kommen aus dem Seed), eigener See-Pegel, eigene Requisiten.
  const ZFH_FESTWEG=Object.freeze([[2,8],[8,8],[15,8.4],[22,10],[29,9.4],[36,7.2],[43,7.6],[48,8],[53.7,10.3],[56,16],[53.7,21.7],[48,24],[38,23],[33,24],[27,24],[21,25.4],[15.5,24.3],[14,24],[8.3,26.3],[6,32],[8.3,37.7],[14,40],[20,40],[26,41.4],[33,39.2],[40,38.8],[46,40.8],[52,40],[57.5,39.4]]);
  function zfHGebietEintrag(name,pegel,kennung,typen){
    const saat={frost:131,wueste:151,moor:171}[kennung];
    return Object.freeze({name,
      gemalt:Object.freeze({WB:64,HB:48,pxm:9,vulkan:Object.freeze([30,1]),schlucht:Object.freeze({x:30,y:24,br:2.9,halb:10.5,boden:-60}),lava:Object.freeze({niveau:pegel}),punkte:ZFH_FESTWEG}),
      deko:Object.freeze({saat,dicht:4.6,abstand:3.4,baum:0,zuschauerStellen:Object.freeze([]),zuschauer:Object.freeze([[0.1,0.16],[0.3,0.36],[0.5,0.56],[0.8,0.86]]),
        typen:Object.freeze(typen.map(([n,g])=>Object.freeze(["" +n,g])))}),
      hindernisse:Object.freeze([])});
  }
  const ZF_ISO_WELTEN=Object.freeze({
    standard:Object.freeze({name:"Neutral (Platzhalter)",deko:Object.freeze({baum:0.07,abstand:3.4,zuschauerStellen:Object.freeze([0.28,0.64])}),
      hindernisse:Object.freeze([...[0,1,2,3,4].flatMap(q=>[{art:"fels",x:34.6+q*2.1,y:8.45,r:0.55+0.25*(q%2)},{art:"fels",x:35.6+q*2.1,y:13.55,r:0.6}])])}),
    // H2: gemalte Welt (Fassung D). punkte = Wegpunkte der glatten Kurve (Kacheln), schlucht/lava/vulkan = Gelaendedaten, pxm = Bildpunkte je Meter Zonenhoehe,
    // deko = Props (Hash-Saat, Dichte, Arten mit Gewicht, Zuschauer-Abschnitte als Anteil der Strecke). Neue gemalte Welten sind neue Eintraege.
    hoellenschlund:Object.freeze({name:"Höllenschlund",
      gemalt:Object.freeze({WB:64,HB:48,pxm:9,vulkan:Object.freeze([30,1]),schlucht:Object.freeze({x:30,y:24,br:2.9,halb:10.5,boden:-60}),lava:Object.freeze({niveau:-34}),
        punkte:Object.freeze([[2,8],[8,8],[15,8.4],[22,10],[29,9.4],[36,7.2],[43,7.6],[48,8],[53.7,10.3],[56,16],[53.7,21.7],[48,24],[38,23],[33,24],[27,24],[21,25.4],[15.5,24.3],[14,24],[8.3,26.3],[6,32],[8.3,37.7],[14,40],[20,40],[26,41.4],[33,39.2],[40,38.8],[46,40.8],[52,40],[57.5,39.4]])}),
      deko:Object.freeze({saat:77,dicht:4.6,abstand:3.4,baum:0,zuschauerStellen:Object.freeze([]),zuschauer:Object.freeze([[0.1,0.16],[0.3,0.36],[0.5,0.56],[0.8,0.86]]),
        typen:Object.freeze([["feuerkessel",0.3],["knochenhaufen",0.25],["schaedelpfeiler",0.15],["daemonenstatue",0.1],["schwefelquelle",0.1],["ketten",0.1]])}),
      hindernisse:Object.freeze([])}),
    // GEBIETE (13.12., Chris: "lieber verschiedene Gebiete"): dieselbe gemalte Bauart wie der Hoellenschlund, andere Bilder, Farben, Requisiten und Gefahr
    // (ZFH_GEBIET unten). Fester Notweg (wenn der Generator keine Strecke findet) ist der des Hoellenschlunds; See und Schlund-Grund = die Gefahr des Gebiets.
    frostpass:zfHGebietEintrag("Frostpass",-26,"frost",[["tanne",0.3],["kristall",0.25],["knochen",0.15],["fackel",0.15],["statue",0.15]]),
    wuestenpfad:zfHGebietEintrag("Wüstenpfad",-30,"wueste",[["kaktus",0.28],["rippen",0.17],["obelisk",0.17],["fels",0.2],["palme",0.18]]),
    moorwald:zfHGebietEintrag("Moorwald",-34,"moor",[["baum",0.32],["pilz",0.2],["grab",0.16],["laterne",0.16],["wurzel",0.16]])
  });
  // Kulissen-Id -> Welt-Id. "etappe-vulkan" ist die einzige Zeitfahr-Karte am Vulkan: dort laeuft die Iso-Welt im Hoellenschlund (H2, 13.12.).
  // Gebiete (13.12.): Berg- und Passkarten laufen im Frostpass, die Hitzekarten im Wuestenpfad, die Mittelgebirgs- und Weinbergkarten im Moorwald;
  // die zwei Kuestenkarten und "standard" bleiben auf der Platzhalter-Welt.
  const ZF_ISO_WELT_JE_KULISSE=Object.freeze({"etappe-vulkan":"hoellenschlund","bergzeitfahren-alpen":"frostpass","etappe-pass":"frostpass","abfahrt-kamm":"frostpass",
    "wueste-hitze":"wuestenpfad","etappe-strade-bianche":"wuestenpfad","etappe-mittelgebirge":"moorwald","huegel-weinberge":"moorwald"});
  let zfIsoWeltQa=null;                       // QA-Schalter: Welt-Id erzwingen (window.__arena.zfIsoWelt("hoellenschlund")), null = Wahl nach Kulisse
  function zfIsoWeltId(){ if(zfIsoWeltQa&&ZF_ISO_WELTEN[zfIsoWeltQa])return zfIsoWeltQa; { const rg=zfRfGebiet(); if(rg&&ZF_ISO_WELTEN[rg])return rg; if(zfRfEcht())return "hoellenschlund"; /* echte Karte: nie von der Kulisse der Ansicht abhaengen */ }   /* 61-12: in der Rundfahrt das Gebiet der Etappe */ const k=kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:""; const w=ZF_ISO_WELT_JE_KULISSE[k]||"standard"; return ZF_ISO_WELTEN[w]?w:"standard"; }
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
    if(s.k==="bild"){ zfHPropZeichnen(s,p); return; }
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
    zfRRunde();                                  // der Laeufer davor ist gezeichnet: Gelaende vor ihm zudecken (61-10)
    const w=f.welt, pal=f.pal, s=w.szene;
    while(f.zeiger<s.length&&s[f.zeiger].key<=key){
      const e=s[f.zeiger++];
      if(e.k==="t")zfIsoKachelZeichnen(w,pal,e.i,e.j,true); else zfIsoRequisitZeichnen(w,pal,e);
    }
  }
  const zfIsoSchluessel=(u,platz)=>{ const f=zfIsoFussAnz(u,platz); zfRLaeuferMerken(u,platz,f); return f.gx+f.gy; };

  // Der Boden einmal: Himmel, Sockel, alle Kacheln (nur sichtbare), danach beginnt die Szene
  function zfIsoBoden(){
    const w=zfIsoWelt(), pal=zfIsoPalette();
    if(w.gemalt){ zfHBoden(w); return; }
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
  function zfIsoSzeneRest(){ if(zfIsoF){ zfIsoSzeneBis(1e9); zfRGeisterZeichnen(); if(zfIsoF.welt.gemalt)zfHEffekte(zfIsoF.welt); zfIsoMarkenZeichnen(); if(zfIsoF.welt.gemalt)zfHLadeHinweis(zfIsoF.welt); } }
  // LADER (18.12.): steht der Atlas der Welt noch nicht (Platzhalter-Boden), sagt die Ansicht es, statt still eine leere Welt zu zeigen. Oben in der Mitte, ueber Szene und Requisiten; nur Anzeige.
  function zfHLadeHinweis(w){
    if(w.atlas||w.atlasFehler)return;
    const Z=zfHZ(w.welt), p=zfLadeProzent!=null?zfLadeProzent:Z.gesamt?Math.min(99,Math.floor(100*Z.fertig/Z.gesamt)):0, txt="Strecke wird geladen … "+p+" %";
    ctx.save();
    ctx.font="800 "+Math.max(16,Math.round(H*0.034))+"px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.lineWidth=5; ctx.lineJoin="round";
    ctx.strokeStyle="rgba(8,10,14,.92)"; ctx.fillStyle="#f2f4f8"; ctx.strokeText(txt,W/2,H*0.27); ctx.fillText(txt,W/2,H*0.27);
    ctx.restore();
  }

  // ---- Z2: Regie-Kamera -----------------------------------------------------------------------------------------------------
  function zfIsoLaeuferZiel(u){
    const platz=rennFertig.indexOf(u), f=zfIsoFuss(u,platz);
    return zfIsoZiel(f.gx,f.gy,f.h);
  }
  // Ein Kamera-Schritt (dt in Sim-Sekunden, ohne Zeitdehnung gedacht: Fahrt je Wandsekunde mit zeitFaktor)
  function zfIsoKameraEinrichten(){
    if(!zfIsoK.welt){ zfIsoK.welt=true; zfIsoWelt(); }
    // 16.12. (Chris): vor dem Start ruft niemand zfIsoKameraUpdate (kameraUpdate laeuft nur in den Rennschritten), die Kamera stand auf 0/0 (Himmel und Baeume
    // statt Startrampe). Solange noch nichts gelaufen ist (rennT 0), setzt jeder Zeichenschritt sie hart auf die Totale mit Start und Aufstellung in der Bildmitte;
    // mit dem Start uebernimmt die Regie von dort aus weich (nur Bild).
    if(rennT<=0&&LAEUFER&&LAEUFER.length)zfIsoKameraUpdate(1);
  }
  // 16.12. (Chris): die freie Kamera (Mausziehen, Mausrad, Klick auf die Karte) bleibt nicht kleben: nach ZF_FREI_RUHE Wandsekunden ohne Eingriff folgt die Regie wieder dem Feld (nur Bild)
  const ZF_FREI_RUHE=6000;
  const ZF_KAM_FOLGE=5, ZF_KAM_LEAD=1/ZF_KAM_FOLGE;   // 19.12. (Chris: "die Kamera haengt hinterher"): Folgefahrt etwas straffer (5 statt 4 je Sekunde) UND um genau den Nachlauf vorgehalten (Tempo des Gefilmten mal 1/5 s), so steht der Laeufer ruhig an seinem Platz im Bild
  let zfIsoZiehen=null, zfIsoZog=false;
  function zfIsoFreiSetzen(x,y,grund){
    const k=zfIsoK, w=zfIsoWelt(), ec=[zfIsoZiel(0,0,0),zfIsoZiel(w.WB,0,0),zfIsoZiel(w.WB,w.HB,0),zfIsoZiel(0,w.HB,0)];
    const x0=Math.min(...ec.map(q=>q[0])), x1=Math.max(...ec.map(q=>q[0])), y0=Math.min(...ec.map(q=>q[1]))-4, y1=Math.max(...ec.map(q=>q[1]));
    if(!k.frei)k.freiAutoVorher=bahnFokusAuto;
    k.frei={x:Math.max(x0,Math.min(x1,x)),y:Math.max(y0,Math.min(y1,y)),grund};
    k.freiWand=Date.now(); k.x=k.frei.x; k.y=k.frei.y; k.einstellung="Freie Kamera"; k.grund=grund;
    if(bahnFokusAuto){ bahnFokusAuto=false; ttPanelSig=""; renderZeitfahrenPanel(); }
  }
  function zfIsoFreiLoesen(){
    const k=zfIsoK; if(!k.frei)return;
    k.frei=null; if(k.freiAutoVorher!==false){ bahnFokusAuto=true; ttPanelSig=""; renderZeitfahrenPanel(); }
  }
  function zfIsoKameraUpdate(dt){
    const k=zfIsoK;
    if(k.frei&&!zfIsoZiehen&&Date.now()-(k.freiWand||0)>ZF_FREI_RUHE)zfIsoFreiLoesen();
    const fok=bahnFokus!=null?LAEUFER.find(o=>o.id===bahnFokus):null;
    let pass=null, partner=null, rahmen=null;   // pass: eingepasster Massstab dieses Schritts (sonst gilt die Stufe); partner: zweiter Fahrer der Einstellung
    const aktiv=LAEUFER.filter(o=>o.fertig==null&&(o.startT||0)<=rennT);
    const wartend=LAEUFER.some(o=>o.fertig==null&&(o.startT||0)>rennT);
    let zx, zy, folgt=false;
    // Totale: vor dem ersten Start und wenn alle im Ziel sind
    // S1 (v2): im Massenstart mit Stempel zeigt die Regie den TRICHTER (sechs Spuren werden drei) als Totale auf das Feld, solange das Feld (der mittlere Laeufer) noch nicht bei 17 % der Strecke ist (nur Bild)
    const abTrichter=zfAbAn()&&zfRfGridAn()&&rennT>=2.5&&aktiv.length>0&&[...aktiv].map(o=>o.pos).sort((x,y)=>x-y)[aktiv.length>>1]<0.17&&!zfKontaktHalt();
    const total=rennT<2.5||(!aktiv.length&&!wartend&&!zfSwJubelAktiv())||abTrichter;
    const halt=zfKontaktHalt();
    if(total&&!k.frei){
      const w=zfIsoWelt(), vorStart=rennT<2.5&&w.gemalt&&w.wp, sw=vorStart?(zfRfGridAn()?w.stelle(w.EXT-(zfAbAn()?3.6:2.4),0):w.wp(0.07,0)):null, m=sw?zfIsoZiel(sw.gx,sw.gy,sw.h):zfIsoZiel(w.WB/2,w.HB/2,1);   // 14.12.: vor dem Start liegt Start und Aufstellung in der Bildmitte (nicht unter der Seitenleiste)
      zx=m[0]; zy=m[1];
      if(vorStart&&zfAbAn()&&!zfRfGridAn())zy-=zfHGb(w.welt).torHoch||0;   // S1: das breite Tor ragt (je nach Gebiet und Blickrichtung) ueber den Bildrand, die Kamera haelt hoeher, damit die Pfeilerkappen im Bild bleiben (nur Bild, Gebiet-Merkmal torHoch = Hub in Welteinheiten)
      if(abTrichter){ let sx=0, sy=0; for(const o of aktiv){ const q=zfIsoLaeuferZiel(o); sx+=q[0]; sy+=q[1]; } const tm=zfIsoWelt().wp(0.1,0), zt=zfIsoZiel(tm.gx,tm.gy,tm.h); zx=0.5*sx/aktiv.length+0.5*zt[0]; zy=0.5*sy/aktiv.length+0.5*zt[1]; }   // Mitte zwischen Feld und Trichtermitte
      const stu=abTrichter?"weit":(zfRfGridAn()&&rennT<2.5)?"mittel":"weit";   /* Start der Feld-Etappe "mittel" (mit Abschnitten bisher "nah"): Aufstellung UND breites Starttor liegen in der freien Bildmitte (Szene 19.12.) */
      // 16.12. (Chris): die Startaufstellung des Massenstarts liegt in der Mitte der freien Flaeche (zwischen den Spielerkarten, ueber dem Hoehenprofil), nicht unter dem Profil: die Kamera haelt 0,14 Bildhoehen tiefer an
      // 29.12.: die Aufstellung wird eingepasst (alle Starter gross, so weit es geht), mit Abschnitten samt Platz fuer das hohe Starttor darueber
      const feldStart=vorStart&&zfRfGridAn()?zfKamPasst(LAEUFER.filter(o=>o.fertig==null).map(o=>zfKamPunkt(o)).concat(zfAbAn()?[[m[0],m[1]-ZF_FIG_E-2.2,0]]:[]),60,ZF_ISO_STUFEN.weit):null;
      if(feldStart){ pass=feldStart.T; const q=zfKamMitte(feldStart.cx,feldStart.cy,k.T||feldStart.T); zx=q[0]; zy=q[1]; }
      const trichterFeld=abTrichter?zfKamPasst(aktiv.map(o=>zfKamPunkt(o)),ZF_ISO_STUFEN.mittel,ZF_ISO_STUFEN.weit):null;   // Trichter: so nah, wie das ganze Feld ins freie Bild passt
      if(trichterFeld){ pass=trichterFeld.T; const q=zfKamMitte(trichterFeld.cx,trichterFeld.cy,k.T||trichterFeld.T); zx=q[0]; zy=q[1]; }
      if(k.stufe!==stu){ k.stufe=stu; k.stufeSeit=rennT; }
      k.einstellung="Totale"; k.grund=abTrichter?"Gedränge am Start: Aus sechs Spuren werden drei":aktiv.length?(rennT>0?"Das Rennen läuft!":"Aufstellung vor dem Start"):(wartend?"Aufstellung vor dem Start":"Alle im Ziel: die Strecke im Überblick");
      k.id=fok?fok.id:null; k.ansage="";
    }else if(k.frei){
      zx=k.frei.x; zy=k.frei.y; k.einstellung="Freie Kamera"; k.grund=k.frei.grund||"Auf Klick";
    }else if(halt){
      // REGIE-HALT (nur Anzeige, 64-06 zfKontaktHalt): Tackle bzw. Lava-Sturz. Sofort schneiden (keine Schnittsperre, keine Vorankuendigung), nah, Angreifer und Opfer
      // gemeinsam im Bild; im letzten Drittel gleitet die Kamera zum Opfer, das aufsteht und an den Ausgangspunkt zurueckkehrt.
      const za=zfIsoLaeuferZiel(halt.a), zb=zfIsoLaeuferZiel(halt.b), q=Math.max(0,Math.min(1,((rennT-halt.t0)/halt.dauer-0.4)/0.4)), w=(halt.art==="abprall"||halt.art==="anschieben"||halt.art==="hilfe")?0.5:(Math.hypot(za[0]-zb[0],za[1]-zb[1])>12?1:0.5+0.5*q);   // ueber etwa 24 m Abstand (Messhebel qa) nur das Opfer
      zx=za[0]*(1-w)+zb[0]*w; zy=za[1]*(1-w)+zb[1]*w;
      rahmen=zfKontaktRahmen(halt); if(rahmen&&(w===0.5||rahmen.leute.length>2)){ const m=zfKamMitte(rahmen.cx,rahmen.cy,rahmen.T); zx=m[0]; zy=m[1]; }
      const verl=zfVmKopf(halt), eisSturz=halt.art==="sturz"&&halt.a===halt.b, titel=verl?"Verletzung":eisSturz?zfAbsGeb().sturz:halt.art==="sturz"?zfGefahr().titel:halt.art==="abprall"?"Abprall":halt.art==="anschieben"?"Anschieben":halt.art==="hilfe"?"Hilfe":"Tackle";
      if(k.einstellung!==titel||k.id!==halt.b.id){
        k.id=halt.b.id; k.cutSeit=rennT; k.cutBis=null; k.ansage="";
        k.x=zx; k.y=zy;      // harter Schnitt: Opfer sofort in der Bildmitte (bisher nur bei mehr als 3 Einheiten Abstand; bei Abfahrten und laengeren Strecken lag das Opfer sonst anfangs unten ausserhalb des Bildes)
        k.einstellung=titel; k.stufe=(halt.art==="raus"||halt.art==="abprall")&&zfAbsListe?"kontakt":"nah"; k.stufeSeit=rennT;
        if(rahmen)k.T=rahmen.T; else if(zfRfGridAn()||zfAbsListe)k.T=zfKontaktMass(halt);   // 20.12. (PM-Sichtung): harter Schnitt auch im Massstab. Bisher glitt er in etwa 0,3 s zur Stufe: im ersten Bild des Kontakts stand die Kamera noch weit weg (Tackle "nah" war eine Totale, Akteur und Ziel klein)
      }
      k.grund=verl?halt.b.n+" verletzt sich"+(halt.a===halt.b?"":" im Kontakt mit "+halt.a.n):eisSturz?halt.b.n+" rutscht "+zfAbsGeb().glattIn+" aus":(halt.art==="sturz"?halt.a.n+" stößt "+halt.b.n+" von der Brücke":halt.art==="abprall"?halt.a.n+" prallt an "+halt.b.n+" ab":halt.art==="anschieben"?halt.a.n+" schiebt "+halt.b.n+" an":halt.art==="hilfe"?halt.a.n+" zieht "+halt.b.n+" wieder hoch":halt.a.n+" drängt "+halt.b.n+" von der Strecke");
    }else if(fok){
      const ziel=zfIsoLaeuferZiel(fok);
      if(k.id==null||!LAEUFER.some(o=>o.id===k.id)){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; }
      if(fok.id!==k.id&&zfSwJubelAuf(fok.id)){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Schnitt"; k.grund=fok.n+" gewinnt die Etappe"; }   // 64-11: sofort auf den jubelnden Sieger, sonst ist der Jubel vorbei, bevor die Schnittsperre faellt
      if(fok.id!==k.id&&bahnFokusAuto&&zfZwSzeneAuf(fok.id)){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Schnitt"; k.grund="Zuruf an "+fok.n; }
      if(fok.id!==k.id&&bahnFokusAuto&&zfSwEinbruchAuf(fok.id)&&rennT-k.cutSeit>=1.0){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Schnitt"; }   // 64-11: die kurze Einbruch-Szene (3 s) wartet nicht auf die Vorankuendigung
      if(fok.id!==k.id){
        const altU=LAEUFER.find(o=>o.id===k.id), alt=altU?zfIsoLaeuferZiel(altU):[k.x,k.y];
        const weit=Math.hypot(ziel[0]-k.x,ziel[1]-k.y)>(zfRfGridAn()?5:10);     // mehr als etwa 20 m im Bild: ein Schnitt, keine Fahrt (R7, Feld-Etappe: schon ab etwa 10 m, sonst steht der Gefilmte bei der langsamen Fahrt eine Weile ausserhalb des Bildes)
        const rg=(zfRegZ&&zfRegZ.erster===LAEUFER[0]&&zfRegZ.id===fok.id&&zfRegZ.regel>=2&&zfRegZ.grund)?zfRegZ.grund:null;   // Regie-Regel aus 64-06 (Zeitfahr-Anzeige Scheibe 3)
        const grund=rg?"Schnitt: "+rg:((altU&&altU.fertig!=null)?"Schnitt: "+fok.n+" ist jetzt auf der Strecke, der Vorgänger im Ziel":"Schnitt: "+fok.n+" folgt der Regie");
        if(!weit){ k.id=fok.id; k.cutBis=null; k.einstellung="Verfolgerfahrt"; k.grund="Fahrt zu "+fok.n; }
        else if(!bahnFokusAuto){ k.id=fok.id; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Freie Kamera"; k.grund="Klick auf "+fok.n; }
        else if(k.cutBis==null){
          if(rennT-k.cutSeit>=(zfRfGridAn()?1.0:3)){ k.cutBis=rennT+1.0; k.cutId=fok.id; k.ansage="in 1,0 s: "+grund; k.grund=grund; }
          else if(zfRfGridAn()){ k.grund="Schnittsperre: bleibt noch bei "+(altU?altU.n:fok.n)+", dann Schnitt zu "+fok.n; }   // R7: ein weiter Weg wird nie langsam abgefahren (der Gefilmte stuende sonst ausserhalb), die Kamera bleibt beim Vorgaenger bis der naechste Schnitt erlaubt ist
          else { k.id=fok.id; k.einstellung="Verfolgerfahrt"; k.grund="Fahrt zu "+fok.n+" (zwischen zwei Schnitten mindestens 3 s)"; }
        }else{
          k.cutId=fok.id;
          if(rennT>=k.cutBis){ k.id=k.cutId; k.x=ziel[0]; k.y=ziel[1]; k.cutSeit=rennT; k.cutBis=null; k.ansage=""; k.einstellung="Schnitt"; }
          else k.ansage="in "+Math.max(0,k.cutBis-rennT).toFixed(1).replace(".",",")+" s: "+grund;
        }
      }else{ k.cutBis=null; k.ansage=""; if(k.einstellung==="Totale"||k.einstellung==="Gruppenbild"||k.einstellung==="Ausschnitt"||k.einstellung==="Freie Kamera"||k.einstellung==="Schnitt"||k.einstellung==="Tackle"||k.einstellung==="Anschieben"||k.einstellung==="Hilfe"||(zfRfGridAn()&&k.einstellung==="Abprall")||k.einstellung===zfGefahr().titel)k.einstellung="Verfolgerfahrt"; if(k.einstellung==="Verfolgerfahrt")k.grund=bahnFokusAuto?"Folgt "+fok.n+" (Auto-Regie)":"Folgt "+fok.n; }
      const ak=LAEUFER.find(o=>o.id===k.id)||fok, z2=zfIsoLaeuferZiel(ak);
      // ein Stueck vor dem Laeufer, damit der Weg voraus im Bild liegt
      const vor=zfIsoWelt().wp(Math.min(1,ak.fertig!=null?1:ak.pos+0.012),0), vz=zfIsoZiel(vor.gx,vor.gy,vor.h);
      const lauf=ak.fertig==null&&(ak.startT||0)<=rennT;
      zx=lauf?z2[0]*0.65+vz[0]*0.35:z2[0]; zy=lauf?z2[1]*0.65+vz[1]*0.35:z2[1];
      // 61-12 (R3): im Zieleinlauf der Rundfahrt liegt der Zielbogen im Bild (die Kamera rueckt ab 88 % Richtung Ziellinie, bis zu 60 %); nur Regie, keine Rechnung
      // S1: bei dem langen Weg steht das breite Zieltor mit der Linie voll im Bild (Kamera fast ganz auf der Linie)
      if(lauf&&zfRfAn()&&ak.pos>(zfAbAn()?0.9:0.88)){ const zl=zfIsoWelt().wp(1,0), zz=zfIsoZiel(zl.gx,zl.gy,zl.h), b=zfAbAn()?Math.min(1,(ak.pos-0.9)/0.06)*0.95:Math.min(1,(ak.pos-0.88)/0.08)*0.6; zx=zx*(1-b)+zz[0]*b; zy=zy*(1-b)+(zz[1]-(zfAbAn()?zfHTorHalbe(zfIsoWelt().welt):0))*b; }   // Szene 19.12.: das Zieltor ist hoch, der Fokus rueckt ein Stueck nach oben, damit Pfeilerkappen und Querbalken in der freien Bildmitte (unter der Kopfleiste) liegen
      // Zoomstufe: nah beim Einholen (ein anderer Laeufer auf der Strecke innerhalb von etwa 7 m und bei "nah" beide im freien Bild), sonst mittel; mindestens 3,5 Anzeige-s je Stufe (kein Pumpen)
      let wunsch="mittel", grundZ="";
      if(lauf){
        const w=zfIsoWelt(); let nahe=null, nd=1e9;
        for(const o of aktiv){ if(o===ak)continue; const d=Math.abs(o.pos-ak.pos)*w.L; if(d<nd){ nd=d; nahe=o; } }
        if(nahe&&nd<=7&&!(zfRfAn()&&ak.pos>0.9)&&zfKamPasst([z2,zfKamPunkt(nahe)],ZF_ISO_STUFEN.nah,ZF_ISO_STUFEN.nah-2)){ wunsch="nah"; grundZ="Einholen: "+nahe.n+(nd<1?" direkt ":" "+nd.toFixed(0)+" m ")+(nahe.pos>ak.pos?"voraus":"dahinter"); }
      }
      if(zfSwJubelAuf(ak.id)){ wunsch="nah"; k.stufeSeit=-99; }   // 64-11: der jubelnde Sieger gross im Bild
      if(zfRfGridAn()&&k.stufe==="kontakt")k.stufeSeit=-99;   // R7: nach dem Regie-Halt eines Kontakts sofort zurueck auf die gewohnte Stufe (sonst bleibt der Zoom noch Sekunden zu nah)
      if(wunsch!==k.stufe&&(rennT-k.stufeSeit>=zfSimVon(3.5)||k.stufe==="weit"||k.stufe==="kontakt")){ k.stufe=wunsch; k.stufeSeit=rennT; }
      if(k.einstellung==="Verfolgerfahrt"||k.einstellung==="Schnitt"){ if(k.stufe==="nah"){ k.einstellung="Nahaufnahme"; k.grund=grundZ||k.grund; } }
      else if(k.einstellung==="Nahaufnahme"&&k.stufe!=="nah"){ k.einstellung="Verfolgerfahrt"; }
      if(k.einstellung==="Nahaufnahme"&&k.stufe==="nah")k.grund=grundZ||k.grund;
      // ZEITFAHR-ANZEIGE SCHEIBE 3 (14.12.): Regie-Regeln aus 64-06. Zweier-Einstellung (Duell, Fuehrungswechsel, Angriff): so nah, dass beide bequem im freien Bild liegen (hoechstens 92, nie ueber
      // "kontakt"); passt es selbst beim kleinsten Massstab nicht, folgt die Kamera dem Gefilmten allein. Sonst nennt das Regie-Feld die gerade geltende Regel.
      if(k.einstellung==="Zweier-Einstellung")k.einstellung=k.stufe==="nah"?"Nahaufnahme":"Verfolgerfahrt";
      // R7 (61-12): Feld-Einstellung der Rundfahrt: die Gruppe des Gefilmten, so gross wie moeglich (nur Regie)
      const fb=(lauf&&zfRfGridAn()&&zfRegZ&&zfRegZ.erster===LAEUFER[0]&&zfRegZ.id===ak.id&&zfRegZ.feld&&!zfRegZ.abl)?zfRfR7Feldbild(ak):null;
      const dp=(lauf&&!fb)?zfRegieDuellPartner(ak):null, df=dp?zfKamPasst([zfKamPunkt(ak),zfKamPunkt(dp)],Math.min(ZF_DUELL_T.max,ZF_ISO_STUFEN.kontakt),ZF_DUELL_T.min):null;
      if(fb){
        pass=fb.T; const q=zfKamMitte(fb.cx,fb.cy,k.T||fb.T); zx=q[0]; zy=q[1]; k.einstellung=fb.voll?"Gruppenbild":"Ausschnitt"; k.grund=zfRegZ.grund;   // "Gruppenbild" nur, wenn die GANZE Gruppe passt
      } else if(df){
        partner=dp; pass=df.T; const q=zfKamMitte(df.cx,df.cy,k.T||df.T); zx=q[0]; zy=q[1]; k.einstellung="Zweier-Einstellung"; k.grund=zfRegZ.grund;
      } else if(zfRegZ&&zfRegZ.erster===LAEUFER[0]&&zfRegZ.id===ak.id&&zfRegZ.regel>=2&&zfRegZ.regel<=6&&zfRegZ.grund&&k.einstellung!=="Tackle"&&k.einstellung!=="Anschieben"&&k.einstellung!=="Hilfe")k.grund=zfRegZ.grund;
      // Zieleinlauf: Fahrer, Ziellinie und Zieltor (etwa 3 Einheiten hoch) zusammen im freien Bild
      if(lauf&&zfRfAn()&&ak.pos>(zfAbAn()?0.92:0.9)&&!dp){ const zl=zfIsoWelt().wp(1,0), zz=zfIsoZiel(zl.gx,zl.gy,zl.h), zf=zfKamPasst([zfKamPunkt(ak),[zz[0],zz[1],2*zfHTorHalbe(zfIsoWelt().welt)]],ZF_ISO_STUFEN.mittel,ZF_ISO_STUFEN.weit+6); if(zf){ pass=zf.T; const q=zfKamMitte(zf.cx,zf.cy,k.T||zf.T); zx=q[0]; zy=q[1]; } }
      // Szene 19.12.: im Zieleinlauf (ab 92 %) nie "nah": das breite Zieltor ist hoeher als die freie Bildmitte bei Stufe nah, bei "mittel" liegen Pfeilerkappen, Querbalken und Linie im Bild (nur Regie)
      if(zfAbAn()&&lauf&&ak.pos>0.92&&k.stufe==="nah"){ k.stufe="mittel"; k.stufeSeit=rennT; if(k.einstellung==="Nahaufnahme")k.einstellung="Verfolgerfahrt"; }
      // 19.12. (Chris: "Kamera haengt hinterher"): Vorhalt. Die glatte Verfolgung (je Tick ein Bruchteil des Weges zum Ziel) hinkt dem Gefilmten bei gleichem Tempo immer um Tempo/Folgerate hinterher;
      // das Tempo des Gefilmten (aus seiner eigenen Bildlage, nicht aus dem Zielpunkt: ein Wechsel der Einstellung gibt keinen Sprung) wird hier um genau diese Zeit vorgehalten. Nur Bild.
      folgt=true;
      if(lauf){
        const dtv=rennT-(k.vT==null?rennT:k.vT);
        if(k.vId===ak.id&&dtv>0&&dtv<0.25){ const a=Math.min(1,dt*8), cl=(v)=>Math.max(-9,Math.min(9,v)); k.vx+=(cl((z2[0]-k.vzx)/dtv)-k.vx)*a; k.vy+=(cl((z2[1]-k.vzy)/dtv)-k.vy)*a; }
        else if(dtv>0||k.vId!==ak.id){ k.vx=0; k.vy=0; }
        k.vId=ak.id; k.vzx=z2[0]; k.vzy=z2[1]; k.vT=rennT;
        zx+=k.vx*ZF_KAM_LEAD; zy+=k.vy*ZF_KAM_LEAD;
      }else{ k.vx=0; k.vy=0; k.vId=null; }
    }else return;
    // 19.12. (Chris: "Zoom zu stark", Zoom sprang in Stufen): der Massstab gleitet zur Stufe mal Wunschzoom (Strg+Mausrad), etwa 0,3 s; vor dem Start steht er sofort
    // Hysterese: der eingepasste Massstab wird erst neu gesetzt, wenn er deutlich abweicht (raus schon ab 4 %, rein erst ab 12 %): kein Pumpen
    if(pass==null)k.Th=null; else if(k.Th==null||pass<k.Th*0.96||pass>k.Th*1.12)k.Th=pass;
    if(rahmen&&k.T>rahmen.T)k.T=rahmen.T;   // laufen die Beteiligten auseinander oder kommt ein Paar dazu: sofort so weit zurueck, dass alle ins Bild passen
    { const Tz=rahmen?rahmen.T:(halt&&!k.frei&&(zfRfGridAn()||zfAbsListe))?zfKontaktMass(halt):(k.Th||ZF_ISO_STUFEN[k.stufe]||48)*k.zoomF; if(k.T==null||(total&&rennT<2.5))k.T=Tz; else k.T+=(Tz-k.T)*Math.min(1,dt*3); }
    const t=Math.min(1,dt*(total?1.5:folgt?ZF_KAM_FOLGE:4));
    if(k.x===0&&k.y===0){ k.x=zx; k.y=zy; }
    k.x+=(zx-k.x)*t; k.y+=(zy-k.y)*t;
    // der Gefilmte (und sein Partner) bleiben in der freien Flaeche: Fuss unter Kopfzeile plus Figur, ueber dem Hoehenprofil, zwischen den Spielerkarten
    if(rahmen&&!k.frei){   // Kontakt-Halt: alle Beteiligten bleiben ganz im Bild (die weiche Fahrt hinkt sonst hinterher und schneidet Koepfe ab)
      const T=zfIsoStufe(), F=ZF_FREI_FELD, fig=ZF_FIG_E*T;
      for(const o of rahmen.leute){
        const zz=zfKamPunkt(o), sy=H*0.56+T*(zz[1]-k.y), sx=W*0.46+T*(zz[0]-k.x), sx0=W*F.x0+0.4*T, sx1=W*F.x1-0.4*T, sy0=Math.min(H*F.y1-8,H*F.y0+fig), sy1=H*(F.y1-0.01);
        if(sy>sy1)k.y+=(sy-sy1)/T; else if(sy<sy0)k.y-=(sy0-sy)/T;
        if(sx>sx1)k.x+=(sx-sx1)/T; else if(sx<sx0)k.x-=(sx0-sx)/T;
      }
    }
    if(!k.frei&&fok&&!halt){
      const a=LAEUFER.find(o=>o.id===k.id)||fok, T=zfIsoStufe(), F=ZF_FREI_FELD, fig=ZF_FIG_E*T;
      const hoch=zfAbAn()&&rennT<2.5&&zfHGb(zfIsoWelt().welt).torHoch;   // S1: vor dem Start haelt die Totale das hohe Tor im Bild, der Fokus-Laeufer darf dort tiefer stehen
      const syMin=total?H*0.3:Math.min(H*F.y1-8,H*F.y0+fig), syMax=hoch?H*0.8:H*(F.y1-0.01), sxMin=W*F.x0+0.4*T, sxMax=W*F.x1-0.4*T;
      for(const o of (partner?[partner,a]:[a])){   // der Gefilmte zuletzt: er hat Vorrang
        const zz=zfKamPunkt(o), sy=H*0.56+T*(zz[1]-k.y), sx=W*0.46+T*(zz[0]-k.x);
        if(sy>syMax)k.y+=(sy-syMax)/T;
        if(sy<syMin)k.y-=(syMin-sy)/T;
        if(sx>sxMax)k.x+=(sx-sxMax)/T;
        if(sx<sxMin)k.x-=(sxMin-sx)/T;
      }
    }
  }

  // ---- 19.12. (Chris: "Kamera muss noch deutlich besser werden"): Wunschzoom und Knopf "Gefuehrte Kamera" ------------------------------------------
  // Strg+Mausrad aendert den Wunschzoom (Faktor auf die Regie-Stufe, bleibt ueber Schnitte und Etappen); der Knopf in der Kartenzeile stellt Zoom UND freie Kamera zurueck
  // (auch Klick auf einen Laeufer als Dauerfokus) und gibt die Kamera an die Auto-Regie. Nur Bild, nichts davon beruehrt die Rechnung.
  let zfIsoKnopfHit=null;   // {x,y,b,h,text} Knopf in Leinwand-Pixeln (nur wenn gezeichnet)
  function zfIsoManuell(){ return !!zfIsoK.frei||Math.abs(zfIsoK.zoomF-1)>0.015||!bahnFokusAuto; }
  // 19.12. (Chris: "Zoom zur Maus"): mit Mausposition (mx, my in Leinwand-Pixeln) bleibt der Boden-Punkt unter dem Zeiger beim Zoomen an seiner Stelle im Bild.
  // Bild = ox + T*(p - c); soll p unter der Maus bleiben: c' = c + (m - o)*(1/T0 - 1/T1). Die Kamera wird dazu frei gesetzt (Regie gibt ab, nach ZF_FREI_RUHE folgt sie wieder; der Zoom bleibt).
  // Ohne Mausposition (oder wenn der Zeiger fast in der Bildmitte steht und sich praktisch nichts verschiebt) zoomt es wie bisher um die gefuehrte Bildmitte.
  function zfIsoZoomen(delta,mx,my){
    const k=zfIsoK, T0=zfIsoStufe(), z=Math.max(ZF_ZOOM_MIN,Math.min(ZF_ZOOM_MAX,k.zoomF*Math.exp(delta*0.0015)));
    k.zoomF=Math.abs(z-1)<0.03?1:z;   // nahe 100 %: rastet auf die Regie-Stufe ein
    k.T=(k.Th||ZF_ISO_STUFEN[k.stufe]||48)*k.zoomF;   // sofort, auch in der Pause (dann laeuft kein Kamera-Takt)
    if(mx==null||my==null||!(T0>0)||!(k.T>0)||Math.abs(k.T-T0)<1e-6)return;
    const f=zfIsoRahmen(), dx=(mx-f.ox)*(1/T0-1/k.T), dy=(my-f.oy)*(1/T0-1/k.T);
    if(Math.hypot(dx,dy)<0.04&&!k.frei)return;   // Zeiger nahe der Mitte: gefuehrt bleiben
    zfIsoFreiSetzen(k.x+dx,k.y+dy,"Zoom zur Maus");
  }
  function zfIsoGefuehrt(){
    const k=zfIsoK; k.zoomF=1; k.frei=null; k.vx=0; k.vy=0; k.vId=null; k.id=null; k.cutBis=null; k.ansage=""; k.einstellung="Verfolgerfahrt";   // id null: die Kamera springt gleich zum Laeufer der Regie (harter Schnitt statt einer Schnittsperre)
    if(!bahnFokusAuto){ bahnFokusAuto=true; ttPanelSig=""; renderZeitfahrenPanel(); }
    k.Th=null; k.T=(ZF_ISO_STUFEN[k.stufe]||48);
    if(LAEUFER&&LAEUFER.length)zfIsoKameraUpdate(1);   // in der Pause laeuft kein Kamera-Takt: einmal hart nachziehen (sonst bleibt das Bild bis zum Weiterspielen stehen)
  }
  function zfIsoKnopfZeichnen(xr,y,xMin){
    const man=zfIsoManuell(), txt="GEFÜHRTE KAMERA";
    if(!man){ zfIsoKnopfHit=null; return; }   // 29.12.: der Knopf erscheint nur, wenn die Kamera frei oder gezoomt ist
    ctx.save(); ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="left";
    const b=Math.ceil(ctx.measureText(txt).width)+(man?26:14), h=18, x=Math.max(xMin,xr-b);
    zfIsoKnopfHit={x,y,b,h,text:man?"Zurück zur Regie-Kamera: Zoom und freie Kamera werden zurückgesetzt, die Kamera folgt wieder dem Rennen.":"Die Regie führt die Kamera. Strg + Mausrad zoomt, Ziehen oder Mausrad schiebt das Bild; dieser Knopf bringt alles zurück."};
    ctx.fillStyle=man?"rgba(242,215,90,.95)":"rgba(10,12,18,.74)"; zfRundRechteck(x,y,b,h,5); ctx.fill();
    ctx.strokeStyle=man?"rgba(20,22,28,.6)":"rgba(240,235,220,.28)"; ctx.lineWidth=1; ctx.stroke();
    ctx.fillStyle=man?"#14161c":"#97a1b3"; ctx.fillText(txt,x+(man?19:7),y+12.5);
    if(man){ ctx.strokeStyle="#14161c"; ctx.lineWidth=1.6; ctx.beginPath(); ctx.arc(x+10,y+9,3.6,0.5,5.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x+11.5,y+3.6); ctx.lineTo(x+13.8,y+6.8); ctx.lineTo(x+9.8,y+7.2); ctx.closePath(); ctx.fillStyle="#14161c"; ctx.fill(); }
    ctx.restore();
  }

  // ---- Klicks: Laeufer im Bild, Mini-Karte, ins Leere -------------------------------------------------------------------------------
  function zfIsoVerdrahten(){
    if(zfIsoVerdrahtet||typeof cv==="undefined"||!cv)return;
    zfIsoVerdrahtet=true;
    // Mausziehen und Mausrad schieben die Kamera (16.12.); ein Klick ohne Ziehen bleibt wie bisher (Laeufer, Karte, Leere)
    cv.addEventListener("pointerdown",ev=>{
      if(!zfIso()||ev.button!==0)return;
      const r=cv.getBoundingClientRect(); if(!r.width)return;
      zfIsoZiehen={px:ev.clientX,py:ev.clientY,sk:W/r.width,weit:false};
    });
    window.addEventListener("pointermove",ev=>{
      const d=zfIsoZiehen; if(!d||!zfIso())return;
      const dx=ev.clientX-d.px, dy=ev.clientY-d.py;
      if(!d.weit&&Math.hypot(dx,dy)<5)return;
      d.weit=true; d.px=ev.clientX; d.py=ev.clientY; cv.style.cursor="grabbing";
      const k=zfIsoK, T=zfIsoStufe(), bx=k.frei?k.frei.x:k.x, by=k.frei?k.frei.y:k.y;
      zfIsoFreiSetzen(bx-dx*d.sk/T,by-dy*d.sk/T,"Mit der Maus geführt");
    });
    const zfIsoLos=()=>{ const d=zfIsoZiehen; zfIsoZiehen=null; if(d&&d.weit){ zfIsoZog=true; setTimeout(()=>{ zfIsoZog=false; },0); zfIsoK.freiWand=Date.now(); } cv.style.cursor=""; };
    window.addEventListener("pointerup",zfIsoLos); window.addEventListener("pointercancel",zfIsoLos);
    cv.addEventListener("pointermove",ev=>{
      if(!zfIso())return;
      const r=cv.getBoundingClientRect(); if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(W/r.width), my=(ev.clientY-r.top)*(H/r.height), h=zfIsoRegieHit;
      const kn=zfIsoKnopfHit;
      let t=(h&&mx>=h.x&&mx<=h.x+h.b&&my>=h.y&&my<=h.y+h.h)?h.text:"";
      if(kn&&mx>=kn.x&&mx<=kn.x+kn.b&&my>=kn.y&&my<=kn.y+kn.h){ t=kn.text; cv.style.cursor="pointer"; } else if(!zfIsoZiehen&&cv.style.cursor==="pointer")cv.style.cursor="";
      if(cv.title!==t)cv.title=t;
    });
    cv.addEventListener("wheel",ev=>{
      if(!zfIso())return; ev.preventDefault();
      // 19.12. (Chris): Strg+Mausrad (und Zwei-Finger-Zoomen am Touchpad, das kommt als Strg+Rad) zoomt; ohne Strg schiebt das Rad wie bisher die Kamera
      if(ev.ctrlKey||ev.metaKey){ const rz=cv.getBoundingClientRect(); if(rz.width&&rz.height)zfIsoZoomen(-ev.deltaY*(ev.deltaMode===1?16:1),(ev.clientX-rz.left)*(W/rz.width),(ev.clientY-rz.top)*(H/rz.height)); else zfIsoZoomen(-ev.deltaY*(ev.deltaMode===1?16:1)); return; }
      const r=cv.getBoundingClientRect(); if(!r.width)return;
      const sk=W/r.width, T=zfIsoStufe(), k=zfIsoK, bx=k.frei?k.frei.x:k.x, by=k.frei?k.frei.y:k.y, f=ev.deltaMode===1?16:1;
      zfIsoFreiSetzen(bx+(ev.shiftKey?ev.deltaY:ev.deltaX)*f*sk/T,by+(ev.shiftKey?0:ev.deltaY)*f*sk/T,"Mit der Maus geführt");
    },{passive:false});
    cv.addEventListener("click",ev=>{
      if(!zfIso())return;
      if(zfIsoZog){ zfIsoZog=false; return; }
      const r=cv.getBoundingClientRect(); if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(W/r.width), my=(ev.clientY-r.top)*(H/r.height);
      const kn=zfIsoKnopfHit;
      if(kn&&mx>=kn.x&&mx<=kn.x+kn.b&&my>=kn.y&&my<=kn.y+kn.h){ zfIsoGefuehrt(); return; }   // 19.12.: Knopf "Geführte Kamera"
      const kh=zfIsoKarteHit;
      if(kh&&mx>=kh.x&&mx<=kh.x+kh.b&&my>=kh.y&&my<=kh.y+kh.h){
        let best=null, bd=64;
        for(const q of kh.punkte){ const d=Math.hypot(mx-q.x,my-q.y); if(d<bd){ bd=d; best=q; } }
        if(best&&bd<=8){ zeitfahrenFokusWaehlen(best.id); zfIsoK.frei=null; return; }
        const px=(mx-kh.ox)/kh.T, py=(my-kh.oy)/kh.T, a=KERN_ANSICHTEN.raute;
        // zurueck ueber die Bodenebene (Hoehe 0): px = a*gx + c*gy, py = b*gx + d*gy
        const det=a.a*a.d-a.c*a.b, gx=(px*a.d-py*a.c)/det, gy=(py*a.a-px*a.b)/det;
        const wk=zfIsoWelt(), z=zfIsoZiel(Math.max(0,Math.min(wk.WB,gx)),Math.max(0,Math.min(wk.HB,gy)),zfIsoHoeheAn(gx,gy));
        zfIsoFreiSetzen(z[0],z[1],"Klick auf die Karte");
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
  // Unterkante der linken Spielerkarten-Spalte des HUD in Leinwand-Pixeln (0 = keine Spalte sichtbar); alle 250 ms neu gemessen, nicht in jedem Bild
  let zfIsoSpalteCache={t:0,v:0};
  function zfIsoKartenSpalteUnten(){
    const jetzt=Date.now();
    if(jetzt-zfIsoSpalteCache.t<250)return zfIsoSpalteCache.v;
    let v=0;
    try{
      const sp=cv.closest(".oly-battle-arena")?.querySelector(".oly-hud-erlebnis .hud.kol.l")||document.querySelector(".oly-hud-erlebnis .hud.kol.l");
      const rc=cv.getBoundingClientRect(), rs=sp&&sp.getBoundingClientRect();
      if(rs&&rs.height>20&&rc.height>0)v=Math.max(0,(rs.bottom-rc.top)*(H/rc.height));
    }catch(e){ v=0; }
    zfIsoSpalteCache={t:jetzt,v};
    return v;
  }
  // 19.12. (Chris: "es gibt keine Minikarte"): die Karte sass fest links unten und konnte im Spiel hinter einem Block des HUD verschwinden (die Bloecke sind DOM ueber der Leinwand).
  // Jetzt werden die Rechtecke aller HUD-Bloecke gemessen (alle 250 ms, nicht jedes Bild); die Karte nimmt den ersten freien Platz: links unten, sonst rechts unten, sonst etwas kleiner.
  let zfIsoBloeckeCache={t:0,v:[]};
  function zfIsoHudBloecke(){
    const jetzt=Date.now();
    if(jetzt-zfIsoBloeckeCache.t<250)return zfIsoBloeckeCache.v;
    const v=[];
    try{
      const rc=cv.getBoundingClientRect();
      if(rc.width>0&&rc.height>0){
        const sx=W/rc.width, sy=H/rc.height, wurzel=cv.closest(".oly-battle-arena")||document;
        for(const e of wurzel.querySelectorAll(".oly-hud-erlebnis > .hud, .oly-hud-erlebnis > .zfk")){
          const r=e.getBoundingClientRect(); if(r.width<24||r.height<12)continue;
          v.push({x0:(r.left-rc.left)*sx,y0:(r.top-rc.top)*sy,x1:(r.right-rc.left)*sx,y1:(r.bottom-rc.top)*sy});
        }
      }
    }catch(e){ v.length=0; }
    zfIsoBloeckeCache={t:jetzt,v};
    return v;
  }
  function zfIsoKarteLage(X0,MT0,ROH,UNTEN){
    const bl=zfIsoHudBloecke(), w=zfIsoWelt(), breite=(m)=>(w.WB+w.HB)*0.5*m;
    const frei=(X,Y,b,h)=>!bl.some(r=>X-8<r.x1&&X+b+8>r.x0&&Y-32<r.y1&&Y+h+8>r.y0);
    for(let m=MT0;m>=1.0-1e-9;m-=0.3){   // erst volle Groesse links, dann rechts, dann kleiner
      const b=breite(m), h=ROH*m, Y=UNTEN-h;
      if(frei(X0,Y,b,h))return {X:X0,MT:m};
      if(frei(W-14-b,Y,b,h))return {X:W-14-b,MT:m};
    }
    return {X:X0,MT:MT0};
  }
  function zfIsoKarteZeichnen(){
    const w=zfIsoWelt(), a=KERN_ANSICHTEN.raute, ROH=(w.WB+w.HB)*0.25+2.4, UNTEN=H-52-ZFR_PROFIL_EXTRA-8;
    // 16.12. (Chris): nichts darf sich ueberdecken: Karte samt Wort „KARTE“ sitzt unter der Spielerkarten-Spalte des HUD (links), ihre Hoehe richtet sich nach dem freien Platz
    // zwischen Spalte und Profil (Masse aus dem HUD-DOM, deshalb gilt es bei jeder HUD-Groesse und jedem Bildschirm); ohne Spalte bleibt es bei Massstab 3,0.
    const MT0=Math.max(1.0,0.8*Math.min(3.0,(UNTEN-zfIsoKartenSpalteUnten()-30)/ROH)), lage=zfIsoKarteLage(14,MT0,ROH,UNTEN), MT=lage.MT;
    const bx=-w.HB*0.5, by0=-1.6, bb=(w.WB+w.HB)*0.5*MT, bh=ROH*MT;
    const X=lage.X, Y=UNTEN-bh, ox=X-bx*MT, oy=Y-by0*MT;
    zfIsoKarteHit={x:X-6,y:Y-6,b:bb+12,h:bh+12,T:MT,ox,oy,punkte:[]};
    const pal=zfIsoF?zfIsoF.pal:zfIsoPalette();
    ctx.save();
    ctx.fillStyle="rgba(8,10,14,.74)"; zfRundRechteck(X-6,Y-6,bb+12,bh+12,6); ctx.fill();
    ctx.strokeStyle="rgba(240,235,220,.28)"; ctx.lineWidth=1; ctx.stroke();
    const s=pal.gras+"|"+Math.round(bb);
    const karteAtlas=w.gemalt&&zfHKarteBild(w,X,Y,bb,bh,MT);
    if(!karteAtlas&&(!zfIsoKarteBild||zfIsoKarteBild.schluessel!==s||zfIsoKarteBild.w!==w)){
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
    if(!karteAtlas)ctx.drawImage(zfIsoKarteBild.cv,X-1,Y-1);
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
    ctx.font="800 9px "+ZF_SCHRIFT; ctx.textAlign="left"; ctx.fillStyle="#97a1b3"; ctx.fillText("KARTE",X,Y-10);
    zfIsoKnopfZeichnen(X+bb+6,Y-27,X+38);   // 19.12.: Knopf "Gefuehrte Kamera" rechts neben dem Wort KARTE, ueber dem Kartenrahmen; 16.12.: Wort ueber dem Rahmen (unten deckte das Regie-Feld es zu)
    ctx.restore();
  }
  // DER SATZ (29.12.): statt der Kamera-Fachwoerter steht unten in der Mitte, ueber dem Hoehenprofil, in Klartext, worum es gerade geht. Nur Anzeige; liest die laufende Einstellung (64-06 zfRegZ.shot)
  // und rechnet den Abstand beim Zeichnen neu (gezeigt = gerechnet). Solange die Kamera noch beim Vorgaenger ist, bleibt der alte Satz stehen.
  function zfIsoSatz(){
    const k=zfIsoK;
    if(k.frei)return (k.satz="");
    if(LAEUFER.length&&(rennT<=0||LAEUFER.every(o=>o.fertig==null&&(o.startT||0)>rennT)))return (k.satz="Aufstellung vor dem Start");
    if(zfKontaktHalt())return (k.satz=k.grund);
    if(k.einstellung==="Totale")return (k.satz=k.grund);
    const Z=zfRegZ, s=Z&&Z.erster===LAEUFER[0]?Z.shot:null;
    if(!s)return (k.satz="");
    if(k.id!==s.id)return k.satzId===k.id?k.satz:(k.satz="");
    const u=LAEUFER.find(o=>o.id===s.id), p=s.duell!=null?LAEUFER.find(o=>o.id===s.duell):null;
    if(!u)return (k.satz="");
    { const sw=zfSwSatz(u); if(sw){ k.satzId=k.id; return (k.satz=sw); } }   // 64-11: der Grund (Einbruch, Ruf, Verletzung, Sieg)
    let t=String(s.grund||"").replace(" · ",": ");
    if(s.art==="verfolger"&&!/eine Gruppe/.test(t))t="Verfolger: "+u.n+zfRfVerfolgerText(u,LAEUFER.filter(o=>(o.startT||0)<=rennT),zfRfL());   // beim Zeichnen neu gerechnet
    if(s.art==="einbruch")t=u.n+" beißt sich durch";   // 64-11: die Szene ist vorbei, der Einbruch wird nicht wiederholt
    if(s.art==="duell"&&p&&u.fertig==null&&p.fertig==null){
      const d=Math.abs(p.pos-u.pos)*zfKoMeter(), m=d<1?"weniger als 1 m":Math.round(d)+" m";
      t=d<1?u.n+" ist an "+p.n+" dran":s.holt?u.n+" holt "+p.n+" ein, noch "+m:u.n+" und "+p.n+" liegen "+m+" auseinander";
    }
    const w=p?zfBzPaarWert(u,p):0;
    if(w)t=sozGruppe(w)+": "+t;
    k.satzId=k.id; return (k.satz=t);
  }
  let zfIsoRegieHit=null;   // Rechteck des Satzes in Leinwand-Pixeln samt Text fuer den Hover
  function zfIsoRegieFeld(){
    const t=zfIsoSatz(); zfIsoRegieHit=null;
    if(!t)return;
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    let fs=Math.max(15,Math.round(H*0.036)); ctx.font="800 "+fs+"px "+ZF_SCHRIFT;
    while(fs>11&&ctx.measureText(t).width>W*0.56){ fs--; ctx.font="800 "+fs+"px "+ZF_SCHRIFT; }
    const w=Math.ceil(ctx.measureText(t).width)+26, h=fs+12, x=Math.round(W*0.5-w/2), y=H-52-ZFR_PROFIL_EXTRA-h-4;
    zfIsoRegieHit={x,y,b:w,h,text:t};
    ctx.fillStyle="rgba(10,12,18,.84)"; zfRundRechteck(x,y,w,h,7); ctx.fill();
    ctx.strokeStyle="rgba(242,215,90,.6)"; ctx.lineWidth=1.2; ctx.stroke();
    ctx.fillStyle="#f4eedc"; ctx.fillText(t,W*0.5,y+h/2+1);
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
      const x=W-14-w, y=H-52-ZFR_PROFIL_EXTRA-(zeilen.length-q)*19;
      ctx.fillStyle="rgba(10,12,18,.8)"; zfRundRechteck(x,y,w,16,5); ctx.fill();
      let tx=x+7; for(const t of z){ ctx.fillStyle=t[1]; ctx.fillText(t[0],tx,y+12); tx+=ctx.measureText(t[0]).width; }
    });
    ctx.restore();
  }
  // Wer ist gerade Thema? Der Gefilmte, sein Partner in der laufenden Einstellung und die beiden eines Kontakt-Halts. Nur sie tragen Namensschild bzw. Etikett (61-12). Nur Anzeige.
  function zfIsoImBlick(u){
    const h=zfKontaktHalt(); if(h)return u===h.a||u===h.b;
    if(u.id===zfIsoK.id||u.id===bahnFokus)return true;
    const Z=zfRegZ; return !!(Z&&Z.erster===LAEUFER[0]&&Z.duell&&(Z.duell.a===u.id||Z.duell.b===u.id));
  }
  // Ring in Teamfarbe am Boden; ueber dem Kopf der volle Name nur fuer die Fahrer im Blick, die uebrigen tragen ein kleines Kuerzel nur, wenn niemand in ihrer Naehe steht. Eingelaufene nur den Ring.
  function zfIsoBodenmarke(u,x,y,fertig){
    const T=zfIsoStufe(), rx=T*0.3, ry=rx*0.5, fy=y+16, fokus=u.id===bahnFokus, blick=!fertig&&zfIsoImBlick(u);
    ctx.save();
    ctx.strokeStyle=fokus?"#ffffff":bahnSeitenFarbe(u.seite); ctx.lineWidth=Math.max(fokus?2.4:1.6,T*(fokus?0.045:0.03)); ctx.globalAlpha=fertig?0.55:0.95;
    ctx.beginPath(); ctx.ellipse(x,fy,rx,ry,0,0,6.283); ctx.stroke();
    if(fokus){ ctx.strokeStyle=bahnSeitenFarbe(u.seite); ctx.lineWidth=Math.max(1.4,T*0.025); ctx.beginPath(); ctx.ellipse(x,fy,rx+T*0.06,ry+T*0.03,0,0,6.283); ctx.stroke(); }
    ctx.restore();
    // Schilder kommen erst nach der Szene (zfIsoSzeneRest): Kacheln davor wuerden sie sonst uebermalen
    if(!fertig)zfIsoMarken.push({x,fuss:fy,y:blick?fy-T*1.7:fy+ry+Math.max(9,T*0.14),t:blick?u.n:kernKuerzel(u),blick,farbe:bahnSeitenFarbe(u.seite),px:blick?Math.max(12,Math.round(T*0.2)):Math.max(8,Math.round(T*0.13))});
  }
  function zfIsoMarkenZeichnen(){
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    const T=zfIsoStufe(), belegt=[];
    const schild=(m,x,y)=>{ const w=ctx.measureText(m.t).width+12; belegt.push({x,y,w,h:m.px+6}); return w; };
    // zuerst die Namensschilder (volle Namen), untereinander versetzt, wenn zwei dicht stehen; sie bleiben im Bild und melden sich bei zfEtik an, damit spaetere Etiketten ausweichen
    for(const m of zfIsoMarken.filter(q=>q.blick&&q.x>0&&q.x<W&&q.fuss>0&&q.y<H).sort((a,b)=>a.y-b.y||a.x-b.x)){
      ctx.font="800 "+m.px+"px "+ZF_SCHRIFT;
      const w=ctx.measureText(m.t).width+14, h=m.px+8;
      let x=Math.max(w/2+4,Math.min(W-w/2-4,m.x)), y=Math.max(h+4,m.y);
      for(let i=0;i<4&&belegt.some(r=>Math.abs(r.x-x)<(r.w+w)/2+2&&Math.abs(r.y-y)<h);i++)y-=h+1;
      if(y<h+4)y=h+4;
      belegt.push({x,y,w,h}); zfEtik.push({x0:x-w/2,x1:x+w/2,y0:y-h+3,y1:y+4});
      ctx.fillStyle="rgba(10,12,18,.84)"; zfRundRechteck(x-w/2,y-h+4,w,h,4); ctx.fill();
      ctx.fillStyle=m.farbe; ctx.fillRect(x-w/2+2,y+3,w-4,2);
      ctx.fillStyle="#f6f2e6"; ctx.fillText(m.t,x,y-1);
    }
    ctx.lineWidth=2.6; ctx.strokeStyle="rgba(8,10,14,.9)";
    const alle=zfIsoMarken;
    for(const m of alle){
      if(m.blick||alle.some(o=>o!==m&&Math.abs(o.x-m.x)<T*0.8&&Math.abs(o.fuss-m.fuss)<T*0.7))continue;
      ctx.font="800 "+m.px+"px "+ZF_SCHRIFT;
      if(belegt.some(r=>Math.abs(r.x-m.x)<r.w/2+m.px&&Math.abs(r.y-m.y)<m.px))continue;
      ctx.strokeText(m.t,m.x,m.y); ctx.fillStyle=m.farbe; ctx.fillText(m.t,m.x,m.y);
    }
    ctx.restore(); zfIsoMarken=[];
  }
  function zfIsoUeberlagerung(){
    zfIsoVerdrahten();
    zfIsoKarteZeichnen();
    zfIsoRegieFeld();
  }
  // Laeufer-Rahmen fuer Klicks (aus der Laeuferschleife in zeichneSpurt aufgerufen)
  // BESTZEIT-GEIST (Chris, 13.12.: "durchscheinende Figur auf der Strecke, nur im letzten Viertel und nur wenn es um etwas geht"): dieselbe Figur wie der
  // Halter der Bestzeit (Hot Seat), halbdurchsichtig, dort, wo er nach derselben Fahrzeit war (bahnGeistPosition). REINE ANZEIGE: eine Puppe ausserhalb
  // von LAEUFER (nicht in der Rechnung, nicht klickbar, keine Begegnung, kein Tackle, kein Windschatten), keine PixelLab-Bestellung. Zustand und Zeitpunkt
  // kommen aus zfRegieSchritt (64-06, zfRegZ.geist). Rueckgabe wahr, wenn gezeichnet wurde (dann entfaellt die alte Goldmarke).
  let zfGeistPuppe=null;
  function zfIsoGeistFigur(){
    const Z=zfRegZ; if(!zfIso()||!Z||!Z.geist||Z.erster!==LAEUFER[0])return false;
    const hs=LAEUFER.find(o=>o.id===Z.geist.id), fok=LAEUFER.find(o=>o.id===Z.geist.fahrer); if(!hs||!fok||fok.fertig!=null)return false;
    if(!zfGeistPuppe||zfGeistPuppe.id!==hs.id)zfGeistPuppe={id:hs.id,n:hs.n,seite:hs.seite,bahnZ:hs.bahnZ,groesse:hs.groesse,fertig:null,startT:0,pos:0};
    const g=zfGeistPuppe; g.pos=Z.geist.pos;
    const xy=zfIsoXY(g,-1), x=xy.x, y=xy.y, sk=zfIsoFigur(), bl=zfIsoBlick(g,-1);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.globalAlpha=0.28; ctx.fillStyle="#f2d75a"; ctx.beginPath(); ctx.ellipse(x,y+16,16*sk,5.5*sk,0,0,6.283); ctx.fill();
    ctx.globalAlpha=0.46;
    ctx.translate(x,y+16); ctx.scale(sk,sk); ctx.translate(-x,-(y+16));
    zeichneSprite(ctx,{n:hs.n,id:hs.id,vx:bl.tx*4,vy:bl.ty*4,side:hs.seite,vizBlick:bl.r4,vizBlick8:bl.k,vizAniPhase:fok.vizSchritt,lunge:0,down:false,vizSturz:false,hp:1,max:1,groesse:hs.groesse},x,y);
    ctx.restore();
    return true;
  }
  function zfIsoLaeuferMerken(u,x,y,sk){ zfIsoSicht.push({id:u.id,x,y:y+16,b:12*sk,groesse:u.groesse}); }
  // Neues Rennen: Kamera und Merker zuruecksetzen (aufgerufen aus bauSpurt, 63-02). Nur Anzeige.
  function zfIsoReset(){
    Object.assign(zfIsoK,{x:0,y:0,id:null,stufe:"mittel",stufeSeit:-99,cutBis:null,cutId:null,cutSeit:-99,ansage:"",grund:"",einstellung:"Totale",frei:null,welt:false,T:null,Th:null,satz:"",vx:0,vy:0,vId:null,vT:null});   // zoomF bleibt (Chris' Wunschzoom gilt fuer alle Etappen)
    zfIsoF=null; zfIsoSicht=[]; zfIsoKarteHit=null; zfIsoKnopfHit=null;
    zfLadeProzent=null;   // LADER: neues Rennen/neue Etappe = Ladestand neu
    zfIsoStreckeSetzen();   // neue Begegnung = neuer Seed (die Welt wird in zfHVorladen neu gebaut, falls sich der Schluessel aendert)
    zfHVorladen();
  }

  // ==================== H2 (13.12.): WELT "HOELLENSCHLUND" -- GEMALTE WEGE (Fassung D des Mockups hoellenschlund-iso-13-12) ====================
  // Chris, 13.12.: Pixel-Look, aber organische, erkennbare Strassen; kein Kachel-/Gitter-Look, keine rechtwinkligen Korridore auf Kaesten.
  // NUR DARSTELLUNG, wie der Rest dieses Moduls: kein rr(), kein Zufall (feste Hashes), kein Feld an Laeufer-/Spielerobjekten, nichts im
  // Node-Motor. Die Laeufer stehen dort, wo die Rechnung sie hat: wp(u.pos) liest dieselbe Zonenliste (Hoehe aus zfHoehe), nur die
  // Wegfuehrung ist die glatte Kurve dieser Welt (thema.gemalt.punkte, Catmull-Rom) statt der Schlangenform der Standardwelt.
  //  - Weg: glatte Kurve, wechselnde Breite (zfHHalbBreite), Pflasterband mit Randsteinen entlang der Bogenlaenge (Streifen aus c_v1),
  //    Raender mit Rauschen ausgefressen. Boden: ein gemalter Boden (boden.png, gespiegelt gekachelt, Helligkeitsrauschen), kein Raster.
  //  - Hoehen: weiches Dreiecksnetz (zwei Dreiecke je 1/2 Kachel), Boeschung statt Terrassenkaesten; Felswand (w_klippe) nur an der
  //    Schlucht (Dreiecke mit Steilheit) und am Weltrand. Lavasee und Lavaschlund glimmen (zwei Rauschphasen, additiv ueberblendet).
  //  - Bruecke ueber den Schlund aus c_steg; Vulkan (w_vulkan) und Horizont (w_horizont); Knochentor am Start und Ziel, Runentafel je
  //    Zwischenzeit; Feuerschalen, Knochen, Schaedelpfeiler, Zuschauer (Pilot-Welt hoelle) nach festem Hash.
  //  - Alles wird EINMAL in einen Atlas (Iso-Bild der ganzen Welt bei Kachelbreite 48) gebacken und je Bild ausgeschnitten; die Hoehen
  //    sind im Atlas in Bildpunkten (9 je Meter der Zonenhoehe, thema.gemalt.pxm), in der Szene in Engine-Metern (24 Bildpunkte je Meter).
  // WAHL IM SPIEL: ZF_ISO_WELT_JE_KULISSE ("etappe-vulkan" -> "hoellenschlund"); QA: window.__arena.zfIsoWelt("hoellenschlund") bzw. zfIsoWelt(null).
  // Bilder: lokal unter public/sprites (ZFH_BILDER), geladen ueber engineBild(); fehlt eines oder laedt es nicht, zeichnet das Modul
  // Platzhalter (Weg als Band, dunkler Grund), kein 404-Loop, nichts zur Laufzeit von aussen.
  const ZFH_BILDER={boden:"welten/hoellenschlund-iso/boden.png",c_v1:"welten/hoellenschlund-iso/c_v1.png",c_steg:"welten/hoellenschlund-iso/c_steg.png",
    w_klippe:"welten/hoellenschlund-iso/w_klippe.png",w_horizont:"welten/hoellenschlund-iso/w_horizont.png",w_vulkan:"welten/hoellenschlund-iso/w_vulkan.png",
    p_knochentor_f:"welten/hoellenschlund-iso/p_knochentor_f.png",p_knochentor:"welten/hoellenschlund-iso/p_knochentor.png",p_runentafel:"welten/hoellenschlund-iso/p_runentafel.png",
    // STRECKENTYPEN (14.12.): Wegbelag je Typ (Streifen, 96 Zeilen) und Start-/Ziel-Requisiten
    b_flach:"welten/hoellenschlund-iso/b_flach.png",b_bergig:"welten/hoellenschlund-iso/b_bergig.png",b_kopfstein:"welten/hoellenschlund-iso/b_kopfstein.png",b_dirt:"welten/hoellenschlund-iso/b_dirt.png",
    p_startblock:"welten/hoellenschlund-iso/p_startblock.png",p_startbogen:"welten/hoellenschlund-iso/p_startbogen.png",p_zielbogen:"welten/hoellenschlund-iso/p_zielbogen.png",
    t_feuerkessel:"welten/hoelle/feuerkessel.png",t_flammenduese:"welten/hoelle/flammenduese.png",t_knochenhaufen:"welten/hoelle/knochenhaufen.png",
    t_schaedelpfeiler:"welten/hoelle/schaedelpfeiler.png",t_daemonenstatue:"welten/hoelle/daemonenstatue.png",t_schwefelquelle:"welten/hoelle/schwefelquelle.png",
    t_ketten:"welten/hoelle/ketten.png",t_zuschauer_a:"welten/hoelle/zuschauer_a.png",t_zuschauer_b:"welten/hoelle/zuschauer_b.png"};
  // Fusspunkt der Props (Bildpunkte) und Lichtschein (dx, dy, Radius) wie im Mockup; ohne Eintrag: Mitte unten
  const ZFH_FUSS={t_daemonenstatue:[24,49],t_feuerkessel:[17,32],t_knochenhaufen:[21,24],t_ketten:[23,46],t_schaedelpfeiler:[19,52],t_schwefelquelle:[24,28],
    t_flammenduese:[20,46],t_zuschauer_a:[35,24],t_zuschauer_b:[35,28],p_knochentor_f:[48,74],p_knochentor:[48,90],p_runentafel:[32,56],p_startblock:[42,48],p_startbogen:[31,74],p_zielbogen:[44,76]};
  const ZFH_LICHT={t_feuerkessel:[0,-26,70],t_flammenduese:[0,-46,80],p_knochentor_f:[0,-72,150],p_startbogen:[0,-58,110],p_zielbogen:[0,-62,120],p_startblock:[0,-14,60],p_runentafel:[6,-14,70],t_schwefelquelle:[0,-12,60],t_daemonenstatue:[0,-20,60],t_schaedelpfeiler:[0,-30,50]};
  // ---- GEBIETE (13.12.): alles, was eine gemalte Welt vom Hoellenschlund unterscheidet, steht hier als Daten --------------------------------------------
  // bilder: Schluessel -> Datei unter public/sprites (Schluessel c_v1 = Wegstreifen, c_steg = Bruecken-Deck, w_klippe, w_horizont, boden, gefahr = Fläche für See und
  // Schlundgrund; tor/tafel/zentrum benennen die Props). Der Hoellenschlund liest weiter seine Stuecke (Lavastueck aus c_steg, Streifen ab Zeile 80), die neuen Gebiete
  // haben fertig zugeschnittene Streifen (96 Zeilen hoch, streifenZ0 = 0). gefahr = was beim Sturz im Text, in der Regie und als Spritzer erscheint.
  const ZFH_ORDNER={frostpass:"zf-frostpass",wuestenpfad:"zf-wuestenpfad",moorwald:"zf-moorwald"};
  function zfHGebietBilder(wid,props){
    const d="welten/"+ZFH_ORDNER[wid]+"/", o={boden:d+"boden.png",c_v1:d+"weg.png",c_steg:d+"steg.png",gefahr:d+"gefahr.png",w_klippe:d+"klippe.png",w_horizont:d+"horizont.png",
      t_zuschauer_a:d+"t_zuschauer_a.png",t_zuschauer_b:d+"t_zuschauer_b.png"};
    for(const n of props)o["t_"+n]=d+"t_"+n+".png";
    return Object.freeze(o);
  }
  // EINGEBETTETE REQUISITEN (14.12., public/sprites/welten/zf-requisiten/<gebiet>/, docs/design/zeitfahren-requisiten-14-12.md): freistehende Iso-Teile ohne Sockel, je Teil ein
  // Schattenbild. idx: Name -> [Fusspunkt x, y, Schatten-Mitte x, y, Breite] (aus index.json); der Schatten liegt mit seiner Mitte auf dem Fusspunkt und wird VOR dem Teil gezeichnet.
  // Schluessel im Bilder-Satz: r_<name> und r_<name>_s; fuss gilt fuer r_<name>, schAnker fuer r_<name>.
  // Tor, Tafel und Zentrum (PR #2263, public/sprites/welten/zf-tor/<gebiet>/): ebenfalls freigestellt mit Schatten, derselbe Weg wie die Requisiten (Schluessel r_tor, r_tafel, r_zentrum).
  // ZUSCHAUER IN IS0-BLICKRICHTUNGEN (21.12., public/sprites/welten/zf-zuschauer/<gebiet>/, scripts/baue-zeitfahren-zuschauer.py): je Gebiet zwei erzeugte Ansichten, so = blickt im Bild nach rechts unten (Richtung +gx),
  // no = blickt nach rechts oben (Richtung -gy); die Richtungen +gy (SW) und -gx (NW) entstehen durch Spiegeln. Eintrag: Name -> [Fusspunkt x, y, Schatten-Mitte x, y, Breite] (aus index.json). Hoellenschlund hat nur no.
  const ZFH_ZUS_IDX=Object.freeze({
    frostpass:Object.freeze({zuschauer_so:[31,50,39,16,63],zuschauer_no:[30,43,38,16,60]}),
    wuestenpfad:Object.freeze({zuschauer_so:[24,32,32,14,48],zuschauer_no:[22,50,30,14,44]}),
    hoellenschlund:Object.freeze({zuschauer_so:[34,43,42,17,69],zuschauer_no:[24,38,32,14,48]}),
    moorwald:Object.freeze({zuschauer_so:[43,44,51,20,86],zuschauer_no:[32,49,40,16,64]})});
  const ZFH_ZUS_SK=Object.freeze({frostpass:{so:1.65,no:2.3},wuestenpfad:{so:2.6,no:1.4},hoellenschlund:{so:1.6,no:2},moorwald:{so:1.75,no:1.55}});   // Massstab je Gebiet und Ansicht: die Mittelfigur wird so gross wie ein Laeufer (PM 21.12.: vorher ein Drittel)
  function zfHReq(ordner,idx,torIdx){
    const bilder={}, fuss={}, schAnker={}, breit={};
    const eintragen=(wurzel,ix)=>{ for(const n of Object.keys(ix)){ bilder["r_"+n]="welten/"+wurzel+"/"+ordner+"/"+n+".png"; bilder["r_"+n+"_s"]="welten/"+wurzel+"/"+ordner+"/"+n+"_schatten.png"; fuss["r_"+n]=[ix[n][0],ix[n][1]]; schAnker["r_"+n]=[ix[n][2],ix[n][3]]; breit["r_"+n]=ix[n][4]; } };
    eintragen("zf-requisiten",idx); if(torIdx)eintragen("zf-tor",torIdx); if(ZFH_ZUS_IDX[ordner])eintragen("zf-zuschauer",ZFH_ZUS_IDX[ordner]);
    return Object.freeze({bilder:Object.freeze(bilder),fuss:Object.freeze(fuss),schAnker:Object.freeze(schAnker),breit:Object.freeze(breit)});
  }
  const ZFH_REQ_FROSTPASS=zfHReq("frostpass",{fels_klein:[19,38,27,13,38],fels_gross:[44,68,52,20,88],fels_spitz:[22,86,30,14,45],fels_breit:[46,51,54,21,93],baum_a:[24,65,32,14,48],baum_b:[21,84,29,13,42],pflanze:[23,57,31,14,47],busch:[23,47,31,14,47],spez_a:[20,86,28,13,40],spez_b:[24,55,32,14,49],bergwertung:[51,71,59,21,102],gipfel:[26,74,34,15,52],zuschauer:[23,31,31,14,46],gruppe_felsen:[68,80,76,21,136],gruppe_hang:[63,100,71,21,127],gruppe_wald:[62,100,70,21,124],gruppe_gebiet:[54,100,62,21,109]},{tor:[46,82,54,21,109],tafel:[28,77,36,15,72],zentrum:[72,132,80,21,160]});
  const ZFH_REQ_WUESTENPFAD=zfHReq("wuestenpfad",{fels_klein:[28,45,36,15,56],fels_gross:[42,77,50,19,85],fels_spitz:[28,88,36,15,56],fels_breit:[53,52,61,21,106],baum_a:[22,80,30,14,45],baum_b:[23,90,31,14,46],pflanze:[27,55,35,15,55],busch:[27,58,35,15,55],spez_a:[28,68,36,15,57],spez_b:[26,55,34,15,53],bergwertung:[55,78,63,21,110],gipfel:[30,87,38,16,60],zuschauer:[26,42,34,15,52],gruppe_felsen:[77,89,85,21,154],gruppe_hang:[69,102,77,21,138],gruppe_wald:[61,106,69,21,123],gruppe_gebiet:[59,82,67,21,118]},{tor:[41,81,49,19,99],tafel:[23,80,31,14,62],zentrum:[72,141,80,21,161]});
  const ZFH_REQ_MOORWALD=zfHReq("moorwald",{fels_klein:[29,50,37,16,58],fels_gross:[45,92,53,20,90],fels_spitz:[24,88,32,14,48],fels_breit:[58,56,66,21,117],baum_a:[29,90,37,16,58],baum_b:[26,90,34,15,53],pflanze:[27,48,35,15,54],busch:[25,50,33,15,50],spez_a:[24,72,32,14,49],spez_b:[14,34,22,13,28],bergwertung:[55,82,63,21,110],gipfel:[28,68,36,15,56],gruppe_felsen:[78,104,86,21,156],gruppe_hang:[65,102,73,21,130],gruppe_wald:[68,105,76,21,136],gruppe_gebiet:[51,85,59,21,102]},{tor:[51,84,59,21,118],tafel:[25,75,33,15,66],zentrum:[63,121,71,21,142]});
  const ZFH_REQ_HOELLE=zfHReq("hoellenschlund",{fels_klein:[30,54,38,16,60],fels_gross:[45,91,53,20,90],fels_spitz:[26,88,34,15,53],fels_breit:[53,55,61,21,107],baum_a:[28,89,36,15,56],baum_b:[28,89,36,15,56],pflanze:[28,55,36,15,57],busch:[27,45,35,15,55],spez_a:[25,84,33,15,50],spez_b:[29,56,37,16,58],bergwertung:[59,88,67,21,118],gipfel:[24,80,32,14,49],gruppe_felsen:[79,103,87,21,158],gruppe_hang:[67,102,75,21,135],gruppe_wald:[67,105,75,21,134],gruppe_gebiet:[59,98,67,21,118]},{tor:[52,92,60,21,120],tafel:[30,84,38,16,76],zentrum:[71,99,79,21,158]});
  const ZFH_LICHT_HOELLE=["255,150,50","255,90,20","255,60,10"];
  const ZFH_GEFAHR_HOELLE=Object.freeze({wort:"Lava",titel:"Lava-Sturz",fall:"in die Lava",spritzer:Object.freeze(["#ffd23a","#ff6a1a"]),ring:"#ff8a2a",blasen:Object.freeze(["#ffd23a","#ff7a1a"])});
  // Platzhalter-Welt (Kuestenkarten): keine Lava, eine Schlucht
  const ZFH_GEFAHR_SCHLUCHT=Object.freeze({wort:"Schlucht",titel:"Schlucht-Sturz",fall:"in die Schlucht",spritzer:Object.freeze(["#d8c8a0","#8d8070"]),ring:"#b9aa8f",blasen:Object.freeze(["#d8c8a0","#8d8070"])});
  const ZFH_GEBIET=Object.freeze({
    hoellenschlund:Object.freeze({req:ZFH_REQ_HOELLE,reqErsatz:Object.freeze({busch:"spez_b",pflanze:"fels_gross",baum_b:"baum_a"}),bilder:Object.freeze(Object.assign({},ZFH_BILDER,ZFH_REQ_HOELLE.bilder,{r_tor8:"welten/zf-strecken/hoellenschlund/tor_8.png",r_torF:"welten/zf-strecken/hoellenschlund/tor_front.png"})),fuss:Object.freeze(Object.assign({},ZFH_FUSS,ZFH_REQ_HOELLE.fuss,{r_tor8:[224,378],r_torF:[192,232]})),torBreit:"r_tor8",licht:Object.freeze(Object.assign({r_spez_a:[0,-40,70],r_tor:[0,-70,130],r_tafel:[6,-14,70]},ZFH_LICHT)),lichtTon:ZFH_LICHT_HOELLE,himmel:Object.freeze(["#3a0f0d","#1d0a0a","#0b0505"]),vig:0.5,fade:"11,5,5",dunst:Object.freeze(["58,16,12","48,14,10","40,10,8"]),grund:"#1d1a1c",
      russ:0.48,streifenZ0:80,stegX:Object.freeze([118,272]),wegHell:Object.freeze([1.22,64]),ufer:Object.freeze([0.5,0.42,0.4]),schlund:Object.freeze([0.78,0.62,0.6]),gefahrBild:null,gluehen:"lava",gluehStaerke:0.42,
      geroell:Object.freeze(["#3b3330","#4a403b","#2d2624","#5b4f47"]),geroellLicht:"#7a6a5e",steg:Object.freeze(["#2b2321","#3a302c","#8a7767"]),
      tor:"r_tor",torSk:2.6,tafel:"r_tafel",tafelSk:2.0,zentrum:"r_zentrum",zentrumSk:2.8,zentrumTief:6,start:Object.freeze(["t_feuerkessel","t_flammenduese"]),effekt:"funken",gefahr:ZFH_GEFAHR_HOELLE}),
    frostpass:Object.freeze({req:ZFH_REQ_FROSTPASS,bilder:Object.freeze(Object.assign({},zfHGebietBilder("frostpass",[]),ZFH_REQ_FROSTPASS.bilder,{r_tor8:"welten/zf-strecken/frostpass/tor_8.png",r_torF:"welten/zf-strecken/frostpass/tor_front.png"})),fuss:Object.freeze(Object.assign({},ZFH_REQ_FROSTPASS.fuss,{r_tor8:[250,357],r_torF:[209,210]})),torBreit:"r_tor8",licht:Object.freeze({t_fackel:[0,-24,70],r_tor:[0,-60,120],r_tafel:[4,-14,60]}),lichtTon:Object.freeze(["120,190,255","60,120,240","30,80,230"]),
      himmel:Object.freeze(["#16283f","#0e1a2b","#070d16"]),vig:0.3,fade:"7,13,22",dunst:Object.freeze(["30,60,95","30,60,95","30,60,95"]),grund:"#0e1a2b",
      russ:0.72,streifenZ0:0,stegX:null,wegHell:null,ufer:Object.freeze([1.08,1.14,1.2]),schlund:Object.freeze([0.55,0.72,0.95]),gefahrBild:"gefahr",gluehen:"kalt",gluehStaerke:0.3,
      geroell:Object.freeze(["#aab8c8","#8fa0b4","#6f8197","#c8d6e4"]),geroellLicht:"#eef6ff",steg:Object.freeze(["#2a3340","#3e4a5a","#9fb4c8"]),
      tor:"r_tor",torSk:2.4,tafel:"r_tafel",tafelSk:2.0,zentrum:"r_zentrum",zentrumSk:2.8,zentrumTief:6,start:Object.freeze(["t_fackel","t_fackel"]),effekt:"schnee",
      gefahr:Object.freeze({wort:"Gletscherspalte",titel:"Spalten-Sturz",fall:"in die Gletscherspalte",spritzer:Object.freeze(["#ffffff","#9fe0ff"]),ring:"#bfeaff",blasen:Object.freeze(["#e8f8ff","#7fd0ff"])})}),
    wuestenpfad:Object.freeze({req:ZFH_REQ_WUESTENPFAD,reqBlock:Object.freeze({namen:Object.freeze(["fels_gross","fels_breit","fels_klein","gruppe_felsen","gruppe_hang"]),max:3,abstand:18,ersatz:Object.freeze(["fels_spitz","baum_a","pflanze","busch","fels_spitz","baum_b"])}),bilder:Object.freeze(Object.assign({},zfHGebietBilder("wuestenpfad",[]),ZFH_REQ_WUESTENPFAD.bilder,{r_tor8:"welten/zf-strecken/wuestenpfad/tor_8.png",r_torF:"welten/zf-strecken/wuestenpfad/tor_front.png"})),fuss:Object.freeze(Object.assign({},ZFH_REQ_WUESTENPFAD.fuss,{r_tor8:[251,376],r_torF:[192,230]})),torBreit:"r_tor8",torHoch:45,licht:Object.freeze({r_tor:[0,-60,110],r_tafel:[4,-14,60]}),lichtTon:Object.freeze(["255,200,110","255,150,50","255,110,20"]),
      himmel:Object.freeze(["#7a3b2a","#4a2218","#24100c"]),vig:0.38,fade:"36,16,12",dunst:Object.freeze(["120,60,30","120,60,30","120,60,30"]),grund:"#3a2a1c",
      russ:0.8,streifenZ0:0,stegX:null,wegHell:null,ufer:Object.freeze([0.7,0.62,0.5]),schlund:Object.freeze([0.6,0.55,0.5]),gefahrBild:"gefahr",gluehen:null,gluehStaerke:0,
      geroell:Object.freeze(["#8a6a44","#a07a4c","#6e5233","#b78e5a"]),geroellLicht:"#e0c08a",steg:Object.freeze(["#3a2a1c","#5a4430","#c9a66e"]),
      tor:"r_tor",torSk:2.4,tafel:"r_tafel",tafelSk:2.0,zentrum:"r_zentrum",zentrumSk:2.8,zentrumTief:6,start:Object.freeze(["t_obelisk","t_obelisk"]),effekt:"sand",
      gefahr:Object.freeze({wort:"Treibsand",titel:"Treibsand-Sturz",fall:"in den Treibsand",spritzer:Object.freeze(["#f0d28a","#c8963c"]),ring:"#e0b868",blasen:Object.freeze(["#f0d28a","#b8863a"])})}),
    moorwald:Object.freeze({req:ZFH_REQ_MOORWALD,reqOhneZuschauer:true,bilder:Object.freeze(Object.assign({},zfHGebietBilder("moorwald",[]),ZFH_REQ_MOORWALD.bilder,{r_tor8:"welten/zf-strecken/moorwald/tor_8.png",r_torF:"welten/zf-strecken/moorwald/tor_front.png"})),fuss:Object.freeze(Object.assign({},ZFH_REQ_MOORWALD.fuss,{r_tor8:[265,330],r_torF:[191,240]})),torBreit:"r_tor8",licht:Object.freeze({r_spez_a:[0,-34,60],r_tor:[0,-60,120],r_tafel:[4,-14,60]}),lichtTon:Object.freeze(["150,255,120","70,200,70","30,160,40"]),
      himmel:Object.freeze(["#16241c","#0e1812","#060b08"]),vig:0.45,fade:"6,11,8",dunst:Object.freeze(["40,70,50","40,70,50","40,70,50"]),grund:"#0e1812",
      russ:0.6,streifenZ0:0,stegX:null,wegHell:null,ufer:Object.freeze([0.45,0.5,0.38]),schlund:Object.freeze([0.6,0.72,0.55]),gefahrBild:"gefahr",gluehen:"gruen",gluehStaerke:0.34,
      geroell:Object.freeze(["#2a3a2a","#3a4a32","#1e2a1e","#4a5a3c"]),geroellLicht:"#7a9a6a",steg:Object.freeze(["#241c16","#352a20","#6a5a44"]),
      tor:"r_tor",torSk:2.4,tafel:"r_tafel",tafelSk:2.0,zentrum:"r_zentrum",zentrumSk:2.8,zentrumTief:6,start:Object.freeze(["t_laterne","t_laterne"]),effekt:"irrlicht",
      gefahr:Object.freeze({wort:"Sumpf",titel:"Sumpf-Sturz",fall:"in den Sumpf",spritzer:Object.freeze(["#b6ff7a","#3fbf3a"]),ring:"#7fe060",blasen:Object.freeze(["#b6ff7a","#4fcf4a"])})})
  });
  // TORE NACH WEGRICHTUNG (21.12.): ein Tor besteht aus mehreren Iso-Ansichten (`ZFH_TOR_ANSICHTEN`, je Gebiet; F = Vektor von der linken zur rechten Pfostenfuss-Mitte im Bild, in Bildpunkten).
  // Der Setzer (zfHTorWahl) legt die Pfostenachse quer zum Weg, waehlt die Ansicht, deren Achse im Bild am besten passt (auch gespiegelt), dreht den Rest per Scherung nach und skaliert
  // so, dass die Pfosten NEBEN dem Weg stehen (Wegbreite plus Rand). Nur Bild, die Wertung liest nichts davon. Weitere Ansichten (frontal, von der Seite) hier eintragen.
  const ZFH_TOR_ANSICHTEN=Object.freeze({
    hoellenschlund:Object.freeze([Object.freeze({name:"r_tor8",F:Object.freeze([345,207])}),Object.freeze({name:"r_torF",F:Object.freeze([191,0])})]),
    frostpass:Object.freeze([Object.freeze({name:"r_tor8",F:Object.freeze([296,166])}),Object.freeze({name:"r_torF",F:Object.freeze([202,33])})]),
    moorwald:Object.freeze([Object.freeze({name:"r_tor8",F:Object.freeze([379,162])}),Object.freeze({name:"r_torF",F:Object.freeze([198,0])})]),
    wuestenpfad:Object.freeze([Object.freeze({name:"r_tor8",F:Object.freeze([373,179])}),Object.freeze({name:"r_torF",F:Object.freeze([144,0])})])
  });
  const ZFH_TUCH_GROESSE=1.35;   // 21.12. (Chris): das Banner am Tor etwas groesser (Faktor auf Breite und Fall des Tuchs)
  const ZFH_TOR_REST=-1;      // Grad: bleibt nach der Scherung mehr Schieflage, werden stattdessen zwei einzelne Pfosten aus dem Frontal-Tor gesetzt, Balken und Tuch gezeichnet (zfHTorPaar)
  const ZFH_TOR_SCHERUNG=18;   // Grad: so weit darf die gewaehlte Ansicht hoechstens nachgeschert werden (PM 21.12.: mehr sieht aus wie eine Rampe); der Rest bleibt als kleine Schieflage
  const ZFH_TOR_RAND=1.5;   // Abstand Pfostenmitte zum Wegrand in Metern (Pfosten stehen ausserhalb der Strasse)
  function zfHTorWahl(wid,t,hw){
    const V=ZFH_TOR_ANSICHTEN[wid]||ZFH_TOR_ANSICHTEN.hoellenschlund;
    let nx=-t.ty, ny=t.tx; if(nx-ny<-1e-6||(Math.abs(nx-ny)<=1e-6&&nx+ny<0)){ nx=-nx; ny=-ny; }   // Pfostenachse (quer zum Weg), von links nach rechts im Bild
    const Wc=2*hw+2*ZFH_TOR_RAND, Ax0=24*(nx-ny)*Wc, Ay0=12*(nx+ny)*Wc, len=Math.hypot(Ax0,Ay0), th=Math.atan2(Ay0,Ax0)*180/Math.PI;
    let best=null;
    for(const v of V){ const thv=Math.atan2(v.F[1],v.F[0])*180/Math.PI; for(const mir of (Math.abs(thv)>80?[false]:[false,true])){ const tv=mir?-thv:thv, d=Math.abs(th-tv); if(!best||d<best.d)best={v,mir,d,thv}; } }
    const v=best.v, Fx=v.F[0], Fy=v.F[1];
    if(Math.abs(best.thv)>80){ const a=len/Math.hypot(Fx,Fy); return {name:v.name,ta:[a,0,a],mir:false,th}; }   // Ansicht von der Seite (Achse senkrecht im Bild): nur skalieren
    const tv=best.mir?-best.thv:best.thv, te=Math.max(tv-ZFH_TOR_SCHERUNG,Math.min(tv+ZFH_TOR_SCHERUNG,th))*Math.PI/180, Ax=len*Math.cos(te), Ay=len*Math.sin(te), a=Ax/Fx, Fym=best.mir?-Fy:Fy, sh=(Ay-a*Fym)/Ax, m11=best.mir?-a:a;
    const rest=Math.abs(th-te*180/Math.PI), fv=V.find(x=>x.name==="r_torF");
    if(rest>ZFH_TOR_REST&&fv&&ZFH_TOR_PAAR[wid])return {name:"r_torF",paar:{Wc,kf:Wc*34/fv.F[0],nx,ny},mir:false,th,rest};
    return {name:v.name,ta:[m11,sh*m11,a],mir:best.mir,th,rest};
  }
  // Pfostenpaar (21.12.): zwei Pfosten aus dem Frontal-Bild (Rechtecke r, Fusspunkt fu, Hoehe des Balkenansatzes hb in Bildpunkten) an den Wegraendern, Balken und Tuch gezeichnet.
  // Fuer Wege, die im Bild fast waagerecht laufen, wo es keine echte Seitenansicht gibt und die Scherung zur Rampe wuerde.
  const ZFH_TOR_PAAR=Object.freeze({
    moorwald:Object.freeze({L:Object.freeze({r:[30,0,105,256],fu:[92,240],hb:192}),R:Object.freeze({r:[250,0,95,256],fu:[290,240],hb:192}),hmax:175,H:222,t:14,dunkel:"#46341f",hell:"#7a6548",tuch:"#5b2f7a",tw:46,td:70}),
    frostpass:Object.freeze({L:Object.freeze({r:[66,0,80,256],fu:[108,193],hb:148}),R:Object.freeze({r:[250,0,80,256],fu:[310,226],hb:181}),hmax:175,H:183,t:14,dunkel:"#4a5d70",hell:"#cfe6f7",tuch:"#a9d0e8",tw:44,td:62}),
    wuestenpfad:Object.freeze({L:Object.freeze({r:[80,0,70,256],fu:[120,230],hb:130}),R:Object.freeze({r:[235,0,70,256],fu:[264,230],hb:130}),hmax:175,H:213,t:9,dunkel:"#8a6040",hell:"#c99a64",tuch:"#2eb5aa",tw:40,td:62}),
    hoellenschlund:Object.freeze({L:Object.freeze({r:[50,0,88,256],fu:[96,232],hb:173}),R:Object.freeze({r:[245,0,90,256],fu:[287,232],hb:173}),hmax:175,H:217,t:11,dunkel:"#241d22",hell:"#4a3d46",tuch:"#7a1620",tw:36,td:60})
  });
  function zfHTorPaar(prop,wid,stelle,s0,ref,P,hAt,cellTyp,WB,HB){
    // jeder Pfosten steht auf der Hoehe des Gelaendes an SEINEM Ort (nicht auf Wegmitte-Hoehe: am Plateaurand stuende er sonst in der Luft oder im Hang) und nach aussen nur auf Boden (Rand/Ebene)
    const G=ZFH_TOR_PAAR[wid], rand=(sg)=>{ let q=sg*P.Wc/2, t=stelle(s0,q); for(let i=0;i<4;i++){ const cx=Math.floor(t.gx), cy=Math.floor(t.gy); if(cx>=2&&cy>=2&&cx<WB-2&&cy<HB-2){ const c=cellTyp[cy*WB+cx]; if(c===1||c===2)break; } q+=sg*0.7; t=stelle(s0,q); } return t; };
    const pa=rand(-1), pb=rand(1), ha=hAt(pa.gx,pa.gy), hb=hAt(pb.gx,pb.gy);
    const links=(pa.gx-pa.gy)<=(pb.gx-pb.gy), pl=links?pa:pb, pr=links?pb:pa;   // das Stueck nach Bildlage: kleineres gx-gy ist links
    const hl=links?ha:hb, hr=links?hb:ha;
    // PM-Sichtung 21.12.: Pfosten hoechstens etwa das 2,4-Fache eines Laeufers (G.hmax = Bildhoehe in Atlas-Punkten bei Kachelbreite 48), und beide Koepfe auf gleicher Welthoehe:
    // der Pfosten auf dem tieferen Gelaende wird unterhalb des Kopfes gestreckt (ex, Atlas-Punkte), damit der Balken der Iso-Kante folgt und das Tor nicht schief wirkt
    const kf=G.hmax?Math.min(P.kf,G.hmax/G.H):P.kf, hm=Math.max(hl,hr), el=hm-hl, er=hm-hr;
    prop("r_torF",pl.gx,pl.gy,hl,1,{tor:true,pf:{r:G.L.r,fu:G.L.fu,k:kf,ex:el}});
    prop("r_torF",pr.gx,pr.gy,hr,1,{tor:true,pf:{r:G.R.r,fu:G.R.fu,k:kf,ex:er}});
    const kA=pl.gx+pl.gy, kB=pr.gx+pr.gy;
    prop("r_torF",(pl.gx+pr.gx)/2,(pl.gy+pr.gy)/2,(hl+hr)/2,1,{tor:true,key:(kA+kB)/2+0.0001,pb:{a:[pl.gx,pl.gy,hl/ZFH_PX],b:[pr.gx,pr.gy,hr/ZFH_PX],ha:G.L.hb,hb:G.R.hb,ea:el,eb:er,k:kf,t:G.t,dunkel:G.dunkel,hell:G.hell,tuch:G.tuch,tw:G.tw*ZFH_TUCH_GROESSE,td:G.td*ZFH_TUCH_GROESSE}});
  }
  let zfHWid="hoellenschlund";                // Welt, deren Bilder und Daten die Zeichner gerade lesen (setzt zfIsoWelt)
  const zfHGb=(wid)=>ZFH_GEBIET[wid||zfHWid]||ZFH_GEBIET.hoellenschlund;
  // Szene 19.12.: Hub der Kamera im Zieleinlauf (Welteinheiten = 48 Atlas-Punkte): ein Fuenftel der Fusspunkt-Hoehe des breiten Tors (Frostpass 357 -> 1,5), nur Bild
  const zfHTorHalbe=(wid)=>{ const g=zfHGb(wid), f=g.torBreit&&g.fuss&&g.fuss[g.torBreit]; return f?0.2*f[1]/48:0; };
  // Die Gefahr unter der Bruecke des laufenden Gebiets (Text, Regie-Titel, Spritzerfarben). Im Node-Motor (keine Kulisse, zfSeite() falsch) immer die Lava des Hoellenschlunds,
  // damit dort kein Zeichen anders ist; im Browser auf der Platzhalter-Welt eine Schlucht.
  function zfGefahr(){
    try{ if(zfSeite()){ const g=ZFH_GEBIET[zfIsoWeltId()]; return g?g.gefahr:ZFH_GEFAHR_SCHLUCHT; } }catch(e){}
    return ZFH_GEFAHR_HOELLE;
  }
  const ZFH_PX=24;                            // Bildpunkte je Meter Hoehe bei Kachelbreite 48 (eine Stufe = halbe Kachel)
  const ZFH_AY0=420;                          // Kopfraum des Atlas ueber der Weltspitze (Hoehen bis etwa +250 Bildpunkte, 61-10)
  const zfHSt={welten:Object.create(null)};   // Bilder-Zustand je Welt: {map,gesamt,fertig,gestartet,plant}
  const zfHZ=(wid)=>zfHSt.welten[wid]||(zfHSt.welten[wid]={map:Object.create(null),gesamt:0,fertig:0,gestartet:false,plant:false});
  let zfHFunken=null;
  const zfHK=(v,a,b)=>v<a?a:v>b?b:v;
  const zfHL=(a,b,t)=>a+(b-a)*t;
  function zfHMul(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  function zfHHash(x,y,s){ let h=Math.imul(x*374761393+y*668265263+(s||0)*2147483647,1274126177); h=(h^(h>>>13))>>>0; return (Math.imul(h,1103515245)>>>0)/4294967296; }
  function zfHRausch(x,y,sc,seed){
    const gx=x/sc, gy=y/sc, ix=Math.floor(gx), iy=Math.floor(gy), fx=gx-ix, fy=gy-iy, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy);
    const a=zfHHash(ix,iy,seed), b=zfHHash(ix+1,iy,seed), c0=zfHHash(ix,iy+1,seed), d=zfHHash(ix+1,iy+1,seed);
    return zfHL(zfHL(a,b,u),zfHL(c0,d,u),v);
  }
  const zfHGl=(a,b,x)=>{ const t=zfHK((x-a)/(b-a),0,1); return t*t*(3-2*t); };   // weiche Stufe
  const zfHLeinwand=(w,h,lesen)=>{ const k=document.createElement("canvas"); k.width=w; k.height=h; if(lesen)k.getContext("2d",{willReadFrequently:true}); return k; };

  // ---- Bilder -----------------------------------------------------------------------------------------------------------------------
  function zfHBilderStart(wid){
    wid=wid||zfHWid; const Z=zfHZ(wid), liste=Object.assign({},zfHGb(wid).bilder,zfHGb(wid).req?{}:zfRfBergBilder(wid));   // 61-12: Berg-Requisiten je Gebiet
    if(Z.gestartet)return; Z.gestartet=true;
    for(const name of Object.keys(liste)){
      const im=engineBild("../sprites/"+liste[name]), rel="../sprites/"+liste[name]; Z.map[name]=im; Z.gesamt++;
      const fertig=()=>{ Z.fertig++; zfHBackenPlanen(wid); };
      // LADER (18.12.): ein gescheitertes Bild wird EINMAL nachgeladen (kurze Pause, Cache umgangen), bevor der Atlas ohne es gebacken wird.
      // Gezaehlt als fertig wird erst das Ergebnis des zweiten Versuchs. Nur Anzeige.
      const nochmal=()=>{
        try{
          if(engineBildProbe!==2||typeof Image==="undefined")return fertig();
          const im2=new Image();
          im2.addEventListener("load",()=>{ Z.map[name]=im2; fertig(); });
          im2.addEventListener("error",fertig);
          setTimeout(()=>{ try{ im2.src=ENGINE_BILD_BASIS+rel+(rel.indexOf("?")<0?"?":"&")+"wh=1"; }catch(e){ fertig(); } },350);
        }catch(e){ fertig(); }
      };
      im.addEventListener("load",fertig); im.addEventListener("error",nochmal);
    }
  }
  const zfHBild=(name,wid)=>{ const im=zfHZ(wid||zfHWid).map[name]; return im&&im.complete&&im.naturalWidth>0?im:null; };
  function zfHBackenPlanen(wid){
    wid=wid||zfHWid; const Z=zfHZ(wid);
    if(Z.plant||Z.fertig<Z.gesamt)return; Z.plant=true;
    setTimeout(()=>{
      Z.plant=false;
      const w=zfIsoWeltSpeicher&&zfIsoWeltSpeicher.welt;
      if(w&&w.gemalt&&w.welt===wid&&!w.atlas&&!w.atlasFehler){ zfHAtlasPruefen(w); try{ if(!running)draw(); }catch{} }
    },0);
  }
  // LADER (18.12.): "bereit" fuer den Anpfiff des Zeitfahrens (spielLaeuft, 80-02) und fuer den Etappenwechsel der Rundfahrt (zfRfLadeHalt, 61-12).
  // Welt: der Atlas ist gebacken (oder endgueltig fehlgeschlagen = Platzhalter). Figuren: alle Blaetter der Starter sind da (pixelFigurGeladen, nicht nur die Grundpose).
  // Liefert null, wo nichts zu warten ist (andere Disziplin, Node-Motor, Seitenansicht, nicht gemalte Welt), sonst {bereit, prozent, welt, figuren}.
  // Reine Anzeige und Wanduhr: liest nur Bilder und die Welt, schreibt nichts in Laeufer oder Rechnung.
  let zfLadeMax=0, zfLadeProzent=null;   // zfLadeProzent: der zuletzt gemeldete Stand, die Platzhalter-Welt zeigt dieselbe Zahl wie der Knopf
  function zfLadeStand(neu,nurWelt){
    try{
      if(disc!=="time-trial"||!zfIso())return null;
      if(engineBildProbe===3)return null;   // Bilder aus file:// nicht lesbar (Tests, Headless): sie laden nie, also nichts abwarten (alter 4-s-Weg)
      const w=zfIsoWelt(); if(!w||!w.gemalt)return null;
      if(neu){ zfLadeMax=0; zfLadeProzent=null; }
      zfHWid=w.welt; zfHBilderStart(w.welt);
      const Z=zfHZ(w.welt);
      const welt=zfHAtlasPruefen(w)||!!w.atlasFehler;
      let figOk=true, figN=0, figFertig=0;
      if(!nurWelt&&PIXEL_FIGUR_AKTIV){
        const namen=[]; for(const u of LAEUFER||[]){ if(u&&u.n&&!namen.includes(u.n))namen.push(u.n); }
        figN=namen.length; for(const n of namen){ if(pixelFigurGeladen(n))figFertig++; }
        figOk=figFertig>=figN;
      }
      const offen=nurWelt?0:engineBilderOffen+engineBildWarte.length; if(offen>zfLadeMax)zfLadeMax=offen;
      const teile=Z.gesamt+figN+zfLadeMax+1, fertig=Z.fertig+figFertig+(zfLadeMax-offen)+(welt?1:0);
      const bereit=welt&&figOk&&(nurWelt||offen===0);
      const prozent=bereit?100:Math.max(0,Math.min(99,Math.floor(100*fertig/Math.max(1,teile)))); zfLadeProzent=prozent;
      return {bereit, welt, figuren:figOk, prozent};
    }catch(e){ return null; }
  }
  // true, wenn der Atlas steht (backt ihn, sobald alle Bilder da sind); sonst Platzhalter
  function zfHAtlasPruefen(w){
    if(w.atlas)return true; if(w.atlasFehler)return false;
    zfHWid=w.welt; zfHBilderStart(w.welt); { const Z=zfHZ(w.welt); if(Z.fertig<Z.gesamt)return false; }
    try{ w.atlas=zfHAtlas(w); }catch(e){ w.atlasFehler=String(e&&e.message||e); try{ console.warn("Zeitfahren-Welt "+w.welt+": Atlas nicht gebacken, Platzhalter: "+w.atlasFehler); }catch{} }
    return !!w.atlas;
  }

  // ---- STRECKE AUS DEM SEED (13.12., Chris: Strecken und Arenen sollen je Spiel voellig verschieden aussehen) ---------------------------------
  // NUR DARSTELLUNG, wie alles hier: kein rr(), kein Math.random(), nichts im Node-Motor, kein Feld an Laeufer-/Spielerobjekten. Der Seed ist ein Text
  // aus Disziplin, gebuchter Saat und Paarung (wie die Kulissen-Wahl, aber mit eigenem Zusatz, damit beides unabhaengig streut); dieselbe Begegnung zeigt
  // immer dieselbe Strecke. BILD = WERTUNG: der Generator liest dieselbe Zonenliste (BA().gelaende) wie die Rechnung und legt sie so, dass eine "kurve"-Zone
  // im Bild eine echte Kurve ist (55 bis 160 Grad), "steigung"/"abfahrt" fast gerade laufen; die Hoehe je Bogenlaenge kommt weiter aus zfHoehe(). Reihenfolge,
  // Art und Anteil der Zonen bleiben also, nur Weg, Schlucht (quer zum Weg, auf einer geraden Stelle), Lavasee, Gelaendehuegel, Vulkan, Requisiten, Wegbreite
  // wechseln. Der Weg wird als Winkelplan (Gesamtwinkel je Zonenabschnitt, sin-Profil) ausgelegt und per Zufallssuche so lange verbessert, bis er in die Welt
  // passt (Rand 5,5 Kacheln, Abstand zu fernen Wegteilen >= 12,5 m); findet sich nichts, bleibt die feste Strecke (ZF_ISO_WELTEN.hoellenschlund unveraendert).
  // QA: window.__arena.zfStrecke("fest") = alte feste Strecke, zfStrecke("<Text>") = Seed erzwingen, zfStrecke(null) = Wahl aus dem Spiel.
  let zfIsoStreckeQa=null, zfIsoStreckeSchl=null;
  function zfIsoStreckeSchluessel(){
    if(zfIsoStreckeQa!=null)return zfIsoStreckeQa==="fest"?"fest":"qa|"+zfIsoStreckeQa;
    // ECHTE KARTE (22.12.): die Strecke haengt nur am Saat-Wert des Rennens (den Buchung und Arena gemeinsam haben) und an der Etappe, nicht an Teams/Spieltag aus der Ansicht.
    if(zfRfEcht())return ["strecke",disc,"rf",String(zfRfSaat0)].join("|")+zfRfSeedTeil();
    if(zfIsoStreckeSchl==null)zfIsoStreckeSetzen();
    return zfIsoStreckeSchl;
  }
  // beim Rennstart (zfIsoReset) und bei Bedarf: Seed-Text aus dem Spiel
  function zfIsoStreckeSetzen(){
    const meta=(echterKader&&echterKader.meta)||{}, saat=gebuchteSaatFuerAktuelleDisziplin();
    zfIsoStreckeSchl=["strecke",disc,saat==null?"":String(saat),meta.heimTeamId||"",meta.gastTeamId||"",meta.spieltag??""].join("|")+zfRfSeedTeil();   // 61-12: jede Etappe der Rundfahrt einen eigenen Weg
  }
  // Grundformen (14.12.): je Seed eine Grundform der drei Kurven-Zonen -- Drehsinn (+1/-1, 0 = frei) und Spanne des Gesamtwinkels in Grad. Die Zonenfolge
  // bleibt (Kurve, Gerade, Kurve, ...), nur die Form der Kurven wechselt: Schleife, Haken, Serpentine, weite Boegen, Spirale, Zickzack, Doppelhaken (Formen, die nicht in die 64x48-Welt passen, sind weggelassen).
  function zfHStreckeBauen(hash,zonen,WB,HB,EXT,S,gross){   // gross: null (die bisherige Strecke) oder [kleinste, groesste Weglaenge] der grossen Karte (S1)
    const ZFH_FORMEN=[
      {n:"schleife",s:[1,1,1],a:[[105,185],[55,95],[105,185]]},
      {n:"serpentine",s:[1,-1,1],a:[[130,195],[55,95],[130,195]]},
      {n:"haken-vorn",s:[1,0,0],a:[[160,200],[55,95],[100,150]]},
      {n:"haken-hinten",s:[0,0,1],a:[[100,150],[55,95],[160,200]]},
      {n:"weite-boegen",s:[0,0,0],a:[[55,100],[55,95],[55,100]]},
      {n:"spirale",s:[1,1,1],a:[[55,90],[60,95],[150,195]]},
      {n:"zickzack",s:[1,-1,-1],a:[[95,135],[60,95],[95,135]]},
      {n:"doppelhaken",s:[1,-1,0],a:[[150,195],[55,95],[150,195]]},
      {n:"s-form",s:[1,-1,1],a:[[100,150],[60,95],[80,130]]},
      {n:"kehre-bogen",s:[1,1,0],a:[[150,195],[80,105],[60,100]]},
      {n:"runde",s:[1,1,1],a:[[100,140],[80,105],[100,140]]},
      {n:"gegenlauf",s:[1,-1,0],a:[[55,95],[60,95],[150,195]]}
    ];
    // S1 (gross): die lange Strecke (300 bis 380 m) passt nur in die 104 x 72-Karte, wenn der Weg in Kehren liegt (je Kurvenzone eine Kehre von etwa 180 Grad, Drehsinn wechselnd oder gleich, dazu eine Haarnadel-Kruemmung)
    const ZFH_FORMEN_GROSS=[
      {n:"kehren-wechsel",s:[1,-1,1],a:[[150,195],[150,195],[150,195]]},
      {n:"kehren-schlange",s:[1,-1,1],a:[[160,195],[120,175],[160,195]]},
      {n:"kehren-haken",s:[1,-1,0],a:[[150,195],[150,195],[60,120]]},
      {n:"haken-kehren",s:[0,1,-1],a:[[60,120],[150,195],[150,195]]},
      {n:"kehre-bogen-kehre",s:[1,0,-1],a:[[150,195],[60,110],[150,195]]},
      {n:"doppel-kehre",s:[1,-1,-1],a:[[150,195],[150,195],[60,110]]}
    ];
    const R=zfHMul(hash), PI=Math.PI, GR=PI/180, zl=zonen.slice().sort((a,b)=>a.von-b.von), ab=[]; let p0=0;
    for(const z of zl){ if(z.von>p0)ab.push({von:p0,bis:z.von,art:"gerade"}); ab.push({von:z.von,bis:z.bis,art:z.art,h:z.h}); p0=z.bis; }
    if(p0<1)ab.push({von:p0,bis:1,art:"gerade"});
    const M=5, MIN=11.5, DS=2, KAPPA=0.25, LMIN=(gross?gross[0]:138)-2*EXT, NOM=gross?gross[0]+20:140, LA=gross?gross[0]:138, LB=gross?gross[1]:176;     // KAPPA: groesste Kruemmung (rad/m), Kurvenradius >= 4 m wie bei der festen Strecke
    // Kruemmungsprofil einer Zone (auf Flaeche 1 normiert): 0 = Sinus (wie bisher), sonst Spitze/Bogen/Plateau mit Scheitel u0
    const profil=(art,breitBrauchen)=>{
      const T=new Float64Array(65), tail=0.5*R(), typ=breitBrauchen?0.7+R()*0.3:gross?R()*0.45:R(), u0=0.3+R()*0.4, sig=typ<0.3?0.16:typ<0.7?0.28:0.5, plateau=typ>=0.85; let sum=0;
      // art 2 = mittlere Kurve: die ganze Drehung in der ersten Haelfte der Zone, danach gerade -- dort liegt die Bruecke der Rechnung (ZF_KO.bruecke 0,4837 bis 0,5423)
      for(let j=0;j<=64;j++){ const u=j/64, sn=Math.sin(PI*u); T[j]=art===2?(u<0.5?Math.pow(Math.sin(PI*u/0.5),0.6):tail*Math.sin(PI*(u-0.5)/0.5)):art===0?sn:plateau?Math.pow(sn,0.3):sn*(0.22+Math.exp(-Math.pow((u-u0)/sig,2))); sum+=T[j]*(j===0||j===64?0.5:1)/64; }
      let mx=0; for(let j=0;j<=64;j++){ T[j]/=sum; if(T[j]>mx)mx=T[j]; }
      return {T,mx};
    };
    const qAt=(pr,u)=>{ const x=u*64, i=Math.min(63,Math.floor(x)); return pr.T[i]+(pr.T[i+1]-pr.T[i])*(x-i); };
    // SCHNELLER, BITGLEICH (22.12.): diese Suche ist der Grossteil der Rechenzeit (Standbild am Etappenwechsel, „Weiter“). Aendert ein Schritt nur w[seg], sind alle Punkte
    // vor dem ersten Messpunkt von seg unveraendert und werden aus dem bisherigen Weg uebernommen; Segment und Profilwert je Messpunkt haengen nur an (pr, laenge).
    let tabPr=null, tabLaenge=0, tSeg=null, tQ=null, tDen=null;
    const tabelle=(P,N)=>{
      const L=P.laenge-2*EXT; tabPr=P.pr; tabLaenge=P.laenge; tSeg=new Int16Array(N+1).fill(-1); tQ=new Float64Array(N+1); tDen=new Float64Array(N+1);
      for(let k=1;k<=N;k++){
        const f=((k-0.5)*DS-EXT)/L;
        if(f>0&&f<1)for(let i=0;i<ab.length;i++){ const a=ab[i]; if(f>=a.von&&f<a.bis){ tSeg[k]=i; tQ[k]=qAt(P.pr[i],(f-a.von)/(a.bis-a.von)); tDen[k]=(a.bis-a.von)*L; break; } }
      }
    };
    const abtasten=(P,alt,seg)=>{
      const N=Math.round(P.laenge/DS), xs=new Float64Array(N+1), ys=new Float64Array(N+1), ths=new Float64Array(N+1);
      if(P.pr!==tabPr||P.laenge!==tabLaenge)tabelle(P,N);
      let k0=1;
      if(alt&&alt.laenge===P.laenge){ while(k0<=N&&tSeg[k0]!==seg)k0++; xs.set(alt.xs.subarray(0,k0)); ys.set(alt.ys.subarray(0,k0)); ths.set(alt.ths.subarray(0,k0)); }
      let th=ths[k0-1], x=xs[k0-1], y=ys[k0-1];
      for(let k=k0;k<=N;k++){
        const i=tSeg[k], dth=i<0?0:P.w[i]*tQ[k]/tDen[k]*DS;
        th+=dth; x+=Math.cos(th)*DS; y+=Math.sin(th)*DS; xs[k]=x; ys[k]=y; ths[k]=th;
      }
      return {xs,ys,N,th,ths};
    };
    // Ueberstand ueber die Welt (Rand M) bei Drehung t
    const ueber=(xs,ys,N,t)=>{ const co=Math.cos(t), si=Math.sin(t); let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
      for(let k=0;k<=N;k++){ const u=xs[k]*co-ys[k]*si, v=xs[k]*si+ys[k]*co; if(u<x0)x0=u; if(u>x1)x1=u; if(v<y0)y0=v; if(v>y1)y1=v; }
      return Math.max(0,(x1-x0)-(WB-2*M))+Math.max(0,(y1-y0)-(HB-2*M)); };
    // grenze: der bisher beste Wert. Alle Beitraege sind >= 0; sobald die Summe darueber liegt, wird der Schritt ohnehin verworfen -- Abbruch, Ergebnis gleich.
    const kosten=(P,alt,seg,grenze)=>{
      const {xs,ys,N,th,ths}=abtasten(P,alt,seg), Z=Math.ceil(24/DS), WEIT2=(MIN+DS+1e-3)*(MIN+DS+1e-3); let c=0, best=1e9;
      for(let r=0;r<24;r+=(gross?6:1)){ const o=ueber(xs,ys,N,r*PI/12); if(o<best)best=o; }   // S1 (gross): nur Drehungen um 90 Grad (Start- und Zieltor stehen nur dann genau quer zum Weg)
      // S1 (gross): auch die Richtung am Ziel muss eine Achse der Welt sein (Gesamtdrehung ein Vielfaches von 90 Grad), sonst steht das Zieltor schief zum Weg
      let off=0; if(gross){ const q=th/(PI/2); off=Math.abs(q-Math.round(q))*PI/2; if(off<0.02)off=0; }
      if(c+best*2+off*60>grenze)return {c:Infinity};
      // Nachbarpunkte liegen genau DS auseinander: ist b noch d entfernt, koennen die naechsten (d-MIN)/DS Punkte nicht naeher als MIN sein (Beitrag 0) -- ueberspringen, Summe gleich
      for(let a=0;a<=N;a++){
        const xa=xs[a], ya=ys[a];
        for(let b=a+Z;b<=N;b++){ const dx=xa-xs[b], dy=ya-ys[b], d2=dx*dx+dy*dy; if(d2<MIN*MIN)c+=MIN-Math.sqrt(d2); else if(d2>WEIT2)b+=Math.floor((Math.sqrt(d2)-MIN)/DS-1e-6); }
        if(c+best*2+off*60>grenze)return {c:Infinity};
      }
      return {c:c+best*2+off*60,xs,ys,N,ths,laenge:P.laenge};
    };
    const FORMEN=gross?ZFH_FORMEN_GROSS:ZFH_FORMEN, form0=FORMEN[Math.floor(R()*FORMEN.length)];
    for(let versuch=0;versuch<30;versuch++){
      const forma=versuch<12?form0:FORMEN[Math.floor(R()*FORMEN.length)];
      // Spanne und Vorzeichen je Abschnitt (Betrag des Gesamtwinkels in rad); Profil je Abschnitt
      let ki=0; const pr=[], lo=[], hi=[], sg=[];
      ab.forEach((a,i)=>{
        if(a.art==="kurve"){
          const j=ki++%3, br=forma.a[j][1]>150, p=profil(j===1?2:1,br), zlm=(a.bis-a.von)*LMIN, cap=KAPPA*zlm/p.mx;
          pr[i]=p; hi[i]=Math.min(forma.a[j][1]*GR,cap); lo[i]=Math.min(forma.a[j][0]*GR,hi[i]*0.9); sg[i]=forma.s[j];
        } else {
          pr[i]=profil(0,false); lo[i]=0; sg[i]=0;
          hi[i]=a.art==="gerade"?Math.min(gross?90:32,(a.bis-a.von)*NOM*2.2)*GR:(a.art==="steigung"&&(a.h??50)>=62)?Math.min(50,(a.bis-a.von)*NOM*2.2)*GR:13*GR;    // Luecken zwischen den Zonen: hoechstens 2,2 Grad je Meter; Steigung/Abfahrt fast gerade
        }
      });
      const P={laenge:gross?LA+R()*(LB-LA):140+R()*36, pr, w:ab.map((a,i)=>(sg[i]||(R()<0.5?-1:1))*(lo[i]+R()*(hi[i]-lo[i])))};
      let K=kosten(P,null,-1,Infinity);
      for(let it=0;it<2500&&K.c>0;it++){
        const Q={laenge:P.laenge, pr, w:P.w.slice()}, i=Math.floor(R()*(ab.length+1));
        if(i===ab.length)Q.laenge=Math.max(LA,Math.min(LB,P.laenge+(R()-0.5)*(gross?40:14)));
        else { const v=Math.abs(P.w[i])+(R()-0.5)*0.9, s0=sg[i]||(R()<0.06?-Math.sign(P.w[i]||1):Math.sign(P.w[i]||1)); Q.w[i]=s0*Math.max(lo[i],Math.min(hi[i],v)); }
        const K2=kosten(Q,K,i,K.c); if(K2.c<=K.c){ P.laenge=Q.laenge; P.w=Q.w; K=K2; }
      }
      if(K.c>0)continue;
      // in die Welt legen: zufaellige Drehung unter allen, bei denen der Weg passt (72 Stufen), zufaellig gespiegelt, zufaellig verschoben
      const N=K.N, rots=[]; for(let r=0;r<72;r++)if((!gross||r%18===0)&&ueber(K.xs,K.ys,N,r*PI/36)<=0)rots.push(r*PI/36);   // gross: nur 0, 90, 180, 270 Grad
      if(!rots.length)continue;
      let rot=rots[Math.floor(R()*rots.length)], spieg=R()<0.5?-1:1;
      // BERGE (14.12., 61-12): ein Berg (Steigung ab 5 m Hoehe) muss VON DER KAMERA WEG nach hinten fuehren (kleine x+y), sonst zeigen alle Haenge nach hinten und der Berg
      // sieht aus wie eine Platte. Nur wenn die Zonenliste so einen Berg hat (also nur Rundfahrt): unter allen passenden Drehungen und Spiegelungen eine mit Anstieg nach hinten.
      const berge=ab.filter(a=>a.art==="steigung"&&(a.h??50)>=62);
      if(berge.length){
        const LL=P.laenge-2*EXT, gute=[];
        for(const r of rots)for(const sp of [-1,1]){
          const c0=Math.cos(r), s0=Math.sin(r); let ok=true;
          for(const b of berge){
            const ka=Math.max(0,Math.min(N,Math.round((EXT+b.von*LL)/DS))), kb=Math.max(0,Math.min(N,Math.round((EXT+b.bis*LL)/DS)));
            const pa=[K.xs[ka]*c0-K.ys[ka]*s0,(K.xs[ka]*s0+K.ys[ka]*c0)*sp], pb=[K.xs[kb]*c0-K.ys[kb]*s0,(K.xs[kb]*s0+K.ys[kb]*c0)*sp];
            const ch=Math.hypot(pb[0]-pa[0],pb[1]-pa[1])||1;
            if(((pb[0]+pb[1])-(pa[0]+pa[1]))>-0.45*ch*1.4142){ ok=false; break; }
          }
          if(ok)gute.push([r,sp]);
        }
        if(gute.length){ const g=gute[Math.floor(R()*gute.length)]; rot=g[0]; spieg=g[1]; }
      }
      // S1 (gross): der Start liegt in der vorderen Haelfte der Karte (grosse x+y), damit die Aufstellung nicht am hinteren Kartenrand vor leerem Himmel steht; bleibt nichts uebrig, gilt die Wahl von oben
      if(gross){
        const vorn=[];
        for(const r of rots)for(const sp of [-1,1]){
          const c0=Math.cos(r), s0=Math.sin(r); let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
          for(let k=0;k<=N;k+=3){ const u=K.xs[k]*c0-K.ys[k]*s0, v=(K.xs[k]*s0+K.ys[k]*c0)*sp; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
          const su=K.xs[0]*c0-K.ys[0]*s0, sv=(K.xs[0]*s0+K.ys[0]*c0)*sp;
          if((su-(u0+u1)/2)+(sv-(v0+v1)/2)>0.1*Math.hypot(u1-u0,v1-v0)){
            let ok=true; const LL=P.laenge-2*EXT;
            for(const b of berge){
              const ka=Math.max(0,Math.min(N,Math.round((EXT+b.von*LL)/DS))), kb=Math.max(0,Math.min(N,Math.round((EXT+b.bis*LL)/DS)));
              const pa=[K.xs[ka]*c0-K.ys[ka]*s0,(K.xs[ka]*s0+K.ys[ka]*c0)*sp], pb=[K.xs[kb]*c0-K.ys[kb]*s0,(K.xs[kb]*s0+K.ys[kb]*c0)*sp], ch=Math.hypot(pb[0]-pa[0],pb[1]-pa[1])||1;
              if(((pb[0]+pb[1])-(pa[0]+pa[1]))>-0.45*ch*1.4142){ ok=false; break; }
            }
            if(ok)vorn.push([r,sp]);
          }
        }
        if(vorn.length){ const g=vorn[Math.floor(R()*vorn.length)]; rot=g[0]; spieg=g[1]; }
      }
      const co=Math.cos(rot), si=Math.sin(rot), xs=new Float64Array(N+1), ys=new Float64Array(N+1);
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
      for(let k=0;k<=N;k++){ const u=K.xs[k]*co-K.ys[k]*si, v=(K.xs[k]*si+K.ys[k]*co)*spieg; xs[k]=u; ys[k]=v; x0=Math.min(x0,u); x1=Math.max(x1,u); y0=Math.min(y0,v); y1=Math.max(y1,v); }
      const ox=M+R()*Math.max(0,WB-2*M-(x1-x0))-x0, oy=M+R()*Math.max(0,HB-2*M-(y1-y0))-y0;
      for(let k=0;k<=N;k++){ xs[k]+=ox; ys[k]+=oy; }
      // Schlucht: Groesse je Seed, auf einem geraden Stueck (nicht in einer Kurvenzone), Linse quer zum Weg, fern von allen anderen Wegteilen und ganz in der Welt
      // Groesse je Seed; passt die lange Schlucht nicht zwischen die Wegstuecke daneben, wird sie kuerzer (Laenge 0,55 bis 1,25 mal)
      const L=P.laenge-2*EXT, brF=0.86+R()*0.34; let SG=null, kand=[];
      for(let hf=0.82+R()*0.42; hf>=0.5&&!kand.length; hf-=0.12){
      SG={halb:S.halb*hf, br:S.br*brF}; kand=[];
      for(let k=4;k<N-4;k++){
        // die Bruecke liegt dort, wo die Rechnung sie hat (ZF_KO.bruecke 0,4837 bis 0,5423, Mitte 0,513): nur die Stellen um diese Mitte sind Kandidaten
        const f=(k*DS-EXT)/L; if(Math.abs(f-0.513)>0.02)continue;
        const a=Math.atan2(ys[k+2]-ys[k-2],xs[k+2]-xs[k-2]), b=Math.atan2(ys[k+2]-ys[k],xs[k+2]-xs[k]), c=Math.atan2(ys[k]-ys[k-2],xs[k]-xs[k-2]); let d=Math.abs(b-c); d=Math.min(d,2*PI-d); if(d>0.2)continue;
        const tx=Math.cos(a), ty=Math.sin(a), nx=-ty, ny=tx, cx=xs[k], cy=ys[k]; let gut=true;
        for(let j=0;j<=N;j++){ if(Math.abs(j-k)*DS<=11)continue; const px=xs[j]-cx, py=ys[j]-cy, an=px*nx+py*ny, at=px*tx+py*ty, u=Math.abs(an)/SG.halb;
          const dd=u>=1?Math.hypot(at,Math.abs(an)-SG.halb):Math.abs(at)-SG.br*Math.sqrt(1-u*u); if(dd<4.6){ gut=false; break; } }
        if(!gut)continue;
        for(const e of [[cx+nx*SG.halb,cy+ny*SG.halb],[cx-nx*SG.halb,cy-ny*SG.halb]])if(e[0]<4||e[1]<4||e[0]>WB-4||e[1]>HB-4)gut=false;
        if(gut)kand.push({x:cx,y:cy,nx,ny});
      }
      }
      if(!kand.length)continue;
      const gw=kand[Math.floor(R()*kand.length)], punkte=[]; for(let k=0;k<=N;k++)punkte.push([xs[k],ys[k]]);
      return {punkte,schlucht:{x:gw.x,y:gw.y,nx:gw.nx,ny:gw.ny,halb:SG.halb,br:SG.br},laenge:P.laenge,versuche:versuch+1,form:forma.n};
    }
    return null;
  }
  // Die Welt-Beschreibung fuer einen Seed-Schluessel: "fest" (oder keine passende Strecke) = der unveraenderte Eintrag
  // VORRAT (28.12., Wartezeit beim Zeitfahren): die Streckensuche ist eine reine Funktion ihrer Argumente und der teuerste Teil der Rechnung. Der Server rechnet sie
  // nach dem vorigen Spieltag im Hintergrund (lib/battle/zeitfahren-strecken-vorrat.ts) und legt sie hier hinein. Schluessel = ALLE Argumente: passt er nicht, wird
  // wie ohne Vorrat gesucht. `__olyZfStreckenMelde` (nur beim Vorrechnen) bekommt jede neu gefundene Strecke (auch "keine", null).
  const zfHStreckeKopie=(r)=>r?{...r,punkte:Array.from(r.punkte,p=>[p[0],p[1]]),schlucht:{...r.schlucht}}:null;
  function zfHStreckeHolen(hash,zonen,WB,HB,EXT,S,gross){
    const w=typeof window!=="undefined"?window:null, vorrat=w&&w.__olyZfStrecken, melde=w&&w.__olyZfStreckenMelde;
    if(!vorrat&&!melde)return zfHStreckeBauen(hash,zonen,WB,HB,EXT,S,gross);
    const schluessel=JSON.stringify([hash,zonen,WB,HB,EXT,S,gross]);
    if(vorrat&&Object.prototype.hasOwnProperty.call(vorrat,schluessel))return zfHStreckeKopie(vorrat[schluessel]);
    const r=zfHStreckeBauen(hash,zonen,WB,HB,EXT,S,gross);
    if(melde)melde(schluessel,zfHStreckeKopie(r));
    return r;
  }
  const ZF_AB_KARTE=Object.freeze([104,72]), ZF_AB_LAENGE=Object.freeze([280,300]), ZF_AB_LAENGE_NOT=Object.freeze([250,280]);   // S1: Karte in Kacheln (Konzept Abschnitt 2: 104 x 72), Weglaenge des erzeugten Weges in m (das Konzept nennt etwa 490; mit drei Kurvenzonen und 11,5 m Abstand zwischen den Wegteilen passen in die Karte 300 bis 340, notfalls 260 bis 300)
  function zfHThemaFuerSeed(thema,schluessel){
    if(schluessel==="fest")return thema;
    const G=thema.gemalt, h=kulisseHash(schluessel)>>>0, gross=zfAbAn(), WB0=gross?ZF_AB_KARTE[0]:G.WB+8, HB0=gross?ZF_AB_KARTE[1]:G.HB+4, str=zfHStreckeHolen(h,BA().gelaende||[],WB0,HB0,6,G.schlucht,gross?ZF_AB_LAENGE:null)||(gross?zfHStreckeHolen(h,BA().gelaende||[],WB0,HB0,6,G.schlucht,ZF_AB_LAENGE_NOT):null);   // erzeugte Strecken bekommen eine etwas groessere Welt (72 x 52 statt 64 x 48): mehr Platz fuer verschiedene Formen
    if(!str)return thema;
    str.WB=WB0; str.HB=HB0;
    const R=zfHMul(h^0x5bd1e995), sv=1+(h&0xfff), WB=WB0, HB=HB0;
    const abstand=(x,y)=>{ let m=1e9; for(const p of str.punkte){ const d=Math.hypot(p[0]-x,p[1]-y); if(d<m)m=d; } return m; };
    // Vulkan an einem der beiden hinteren Raender (y = 1 oder x = 1): zufaellig unter den vom Weg weit entfernten Stellen
    const vk=[]; for(let q=0;q<24;q++){ const hinten=R()<0.55, x=hinten?10+R()*(WB-20):1, y=hinten?1:8+R()*(HB-16); vk.push({x:Math.round(x),y:Math.round(y),d:abstand(x,y)}); }
    vk.sort((a,b)=>b.d-a.d); const vul=vk[Math.floor(R()*8)];
    // Lavasee: 1 oder 2 grosse Seen weit vom Weg und von der Schlucht, oder (je nach Seed) die verstreuten kleinen Teiche wie bisher
    const sch=str.schlucht, modus=R(), seen=[];
    const anzahl=modus<0.25?0:modus<0.75?1:2;
    for(let n=0;n<anzahl;n++){
      let best=null;
      for(let q=0;q<30;q++){
        const x=9+R()*(WB-18), y=9+R()*(HB-18), d=abstand(x,y), ds=Math.hypot(x-sch.x,y-sch.y), dz=seen.length?Math.hypot(x-seen[0].x,y-seen[0].y):99;
        if(d<8.5||ds<9||dz<16)continue; if(!best||d>best.d*(0.8+R()*0.4))best={x,y,d};
      }
      if(best)seen.push({x:best.x,y:best.y,rx:7+R()*8,ry:5+R()*7,rot:R()*3.1416,st:0.55+R()*0.2});
    }
    // Untergrund: Farbstimmung, Relief und Gelaendegroesse
    const PAL=[["glut",[1,1,1],1,1],["asche",[0.93,0.96,1.06],0.55,0.96],["rost",[1.1,0.96,0.78],1.15,1],["schwefel",[1.0,1.1,0.72],1,1.02],["basalt",[0.86,0.95,1.2],0.7,0.9],["blut",[1.2,0.82,0.82],1.2,0.98]];
    const pal=PAL[Math.floor(R()*PAL.length)], jit=()=>1+(R()-0.5)*0.08;
    const boden={name:pal[0],t:[pal[1][0]*jit(),pal[1][1]*jit(),pal[1][2]*jit()],sat:pal[2],hell:pal[3]};
    const relief={amp:0.6+R()*0.9,skala:0.7+R()*0.7};
    // Requisiten: ein bis zwei Leitmotive (3-fach), ein bis zwei fast weg, Dichte, Seiten-Vorliebe, Zuschauer-Abschnitte (2 bis 5, zufaellige Lage)
    const nT=thema.deko.typen.length, lei=Math.floor(R()*nT), lei2=R()<0.5?Math.floor(R()*nT):-1, weg=Math.floor(R()*nT), weg2=R()<0.5?Math.floor(R()*nT):-1;
    const typen=thema.deko.typen.map(([nm,wt],i)=>[nm,wt*(0.6+R()*0.8)*((i===lei||i===lei2)?3:1)*((i===weg||i===weg2)&&i!==lei?0.12:1)]);
    const zu=[]; { const k=2+Math.floor(R()*4); let s=0.03+R()*0.1; for(let q=0;q<k&&s<0.9;q++){ const l=0.04+R()*0.06; zu.push([s,Math.min(0.97,s+l)]); s+=l+0.06+R()*(0.9-s)/(k-q+0.5); } }
    const g2=Object.assign({},G,{gross:gross||undefined,WB:str.WB,HB:str.HB,punkte:str.punkte,schlucht:Object.assign({},G.schlucht,str.schlucht),vulkan:[vul.x,vul.y],sv,breitePh:[R()*6.283,R()*6.283],
      lavaSeen:seen.length?seen:null,lavaFaktor:seen.length?0.74:1,boden,relief,erzeugt:{schluessel,laenge:str.laenge,versuche:str.versuche,form:str.form,untergrund:pal[0],seen:seen.length}});
    return Object.assign({},thema,{gemalt:g2,deko:Object.assign({},thema.deko,{saat:77+sv,dicht:thema.deko.dicht*(0.7+R()*0.8),typen,zuschauer:zu,seite:[0.12+R()*0.42,0.12+R()*0.42]})});
  }

  // ---- Die Welt als Daten: Weg (Catmull-Rom), Gelaende (Dreiecksnetz-Hoehen), Props ---------------------------------------------------
  function zfHCatmull(P){
    const n=P.length, out=[], g=(i)=>i<0?[2*P[0][0]-P[1][0],2*P[0][1]-P[1][1]]:i>=n?[2*P[n-1][0]-P[n-2][0],2*P[n-1][1]-P[n-2][1]]:P[i];
    const dist=(a,b)=>Math.pow(Math.hypot(a[0]-b[0],a[1]-b[1]),0.5);
    for(let i=0;i<n-1;i++){
      const p0=g(i-1), p1=g(i), p2=g(i+1), p3=g(i+2), t0=0, t1=t0+dist(p0,p1), t2=t1+dist(p1,p2), t3=t2+dist(p2,p3), st=Math.max(4,Math.ceil(Math.hypot(p2[0]-p1[0],p2[1]-p1[1])/0.4));
      for(let k=0;k<st;k++){
        const t=t1+(t2-t1)*k/st, m=(a,b,ta,tb)=>[(tb-t)/(tb-ta)*a[0]+(t-ta)/(tb-ta)*b[0],(tb-t)/(tb-ta)*a[1]+(t-ta)/(tb-ta)*b[1]];
        const A1=m(p0,p1,t0,t1), A2=m(p1,p2,t1,t2), A3=m(p2,p3,t2,t3), B1=m(A1,A2,t0,t2), B2=m(A2,A3,t1,t3); out.push(m(B1,B2,t1,t2));
      }
    }
    out.push(P[n-1].slice()); return out;
  }
  // halbe Strassenbreite je Bogenlaenge (wechselt leicht)
  let zfHBreitePh=[0,0];                      // Phasen der Wegbreite (je Strecke aus dem Seed, zfHWelt setzt sie); [0,0] = die feste Strecke
  // S1 STRECKEN-ABSCHNITTE (61-12 zfAbAn): die Strasse als SPUREN (eine Spur = 1,25 m fuer einen mittelgrossen Laeufer, dazu je Seite 0,7 m Randstein). Start und Ziel sechs Spuren breit (Aufstellung 6 x 2, Sprint),
  // dazwischen drei; Trichter: nach dem Startfeld laeuft die Strasse auf einer Laenge von ZF_AB_TRICHTER_M Metern auf drei Spuren zusammen, vor dem Ziel ebenso wieder auseinander. zfHBreiteAb = {EXT,L} der Welt oder null.
  const ZF_AB_HALB6=6.6, ZF_AB_HALB3=2.6, ZF_AB_FELD_M=14, ZF_AB_TRICHTER_M=46;
  let zfHBreiteAb=null;
  const zfHAbSpur=(m)=>{ const t=zfHK((m-ZF_AB_FELD_M)/ZF_AB_TRICHTER_M,0,1); return t*t*(3-2*t); };    // 0 = sechs Spuren, 1 = drei Spuren, weiche Flanke
  function zfHHalbBreite(s){
    if(zfHBreiteAb){
      const m=s-zfHBreiteAb.EXT, L=zfHBreiteAb.L, k=m<L/2?zfHAbSpur(m):zfHAbSpur(L-m);   // erste Haelfte: Trichter nach dem Start, zweite: Aufweitung vor dem Ziel
      return zfAbsHalbBreite(m/L,ZF_AB_HALB6+(ZF_AB_HALB3-ZF_AB_HALB6)*k+0.1*k*Math.sin(s*0.11+zfHBreitePh[0])+0.05*k*Math.sin(s*0.27+1.3+zfHBreitePh[1]));   // S2 (61-13): Engstellen und Ueberholstellen ziehen die Strasse zusammen bzw. weiten sie
    }
    return 3.45+0.25*Math.sin(s*0.11+zfHBreitePh[0])+0.12*Math.sin(s*0.27+1.3+zfHBreitePh[1]);
  }
  function zfHGelaende(w,G){
    const WB=G.WB, HB=G.HB, DR=4, DS=w.SCHRITT, n=w.n, S=G.schlucht, LV=G.lava;
    const gw=WB*DR+1, gh=HB*DR+1, N=gw*gh;
    const fh=new Float32Array(N), dd=new Float32Array(N), sS=new Float32Array(N), lk=new Float32Array(N), gk=new Float32Array(N);
    const tx=new Float32Array(n), ty=new Float32Array(n);
    for(let i=0;i<n;i++){ const a=Math.max(0,i-2), b=Math.min(n-1,i+2), dx=w.rx[b]-w.rx[a], dy=w.ry[b]-w.ry[a], l=Math.hypot(dx,dy)||1; tx[i]=dx/l; ty[i]=dy/l; }
    // Schlucht als Linse: Laengsachse (nx,ny) -- die feste Strecke hat (0,1), eine erzeugte steht quer zum Weg an der Bruecke
    const SNX=S.nx==null?0:S.nx, SNY=S.ny==null?1:S.ny, SV=G.sv||0;
    const gorgeBreite=(an)=>{ const u=an/S.halb; return u*u>=1?0:S.br*Math.sqrt(1-u*u); };
    const D={gw,gh,fh,dd,sS,lk,gk,DR,PS:w.rhPx,DS,n,tx,ty};
    const RM=zfRRelief(w,G,SV);                  // Hoehenrelief (61-10): Bergmasse aus der Hoehe des Weges
    for(let gj=0;gj<gh;gj++)for(let gi=0;gi<gw;gi++){
      const x=gi/DR, y=gj/DR, id=gj*gw+gi;
      let bi=0, bd=1e9;
      for(let i=0;i<n;i++){ const dx=w.rx[i]-x, dy=w.ry[i]-y, d2=dx*dx+dy*dy; if(d2<bd){ bd=d2; bi=i; } }
      const t=zfHK((x-w.rx[bi])*tx[bi]+(y-w.ry[bi])*ty[bi],-DS,DS), s=bi*DS+t, dist=Math.sqrt(bd);
      const f=zfHK(s,0,(n-1)*DS)/DS, i0=Math.min(n-2,Math.floor(f)), hr=zfHL(w.rhPx[i0],w.rhPx[i0+1],f-i0), dr=dist-zfHHalbBreite(s);
      let h=RM.hoehe(x,y,hr,dr);
      let nl=zfHRausch(x,y,7.5,31+SV)*0.65+zfHRausch(x,y,3.2,32+SV)*0.35;
      if(G.lavaSeen){ nl*=G.lavaFaktor; for(const b of G.lavaSeen){ const dx=x-b.x, dy=y-b.y, u=(dx*Math.cos(b.rot)+dy*Math.sin(b.rot))/b.rx, v=(-dx*Math.sin(b.rot)+dy*Math.cos(b.rot))/b.ry; nl+=b.st*Math.exp(-(u*u+v*v)*1.6); } }   // grosse Seen je Seed (sonst verstreute Teiche)
      const l=zfHGl(0.60,0.78,nl)*zfHGl(3.4,5.6,dr)*zfHGl(5,9,Math.min(x,y,WB-x,HB-y))*RM.tal(x,y);          // Lavasee (nur im Tal)
      h=zfHL(h,LV.niveau,l);
      const px=x-S.x, py=y-S.y, gwid=gorgeBreite(px*SNX+py*SNY), g=gwid>0?zfHGl(0,0.9,gwid-Math.abs(px*SNY-py*SNX)):0;   // Schlucht (quer zur Achse: Abstand zur Mittellinie)
      h=zfHL(h,S.boden,g);
      fh[id]=h; dd[id]=dr; sS[id]=s; lk[id]=l; gk[id]=g;
    }
    let zm=-1e9; for(let q=0;q<N;q++)if(fh[q]>zm)zm=fh[q]; D.zMax=zm;
    return D;
  }
  function zfHSamp(D,arr,x,y){
    const fx=zfHK(x*D.DR,0,D.gw-1.001), fy=zfHK(y*D.DR,0,D.gh-1.001), i=fx|0, j=fy|0, u=fx-i, v=fy-j, w=D.gw;
    return zfHL(zfHL(arr[j*w+i],arr[j*w+i+1],u),zfHL(arr[(j+1)*w+i],arr[(j+1)*w+i+1],u),v);
  }
  // EINGEBETTETE REQUISITEN setzen (nur Gebiete mit gc.req). Regeln (docs/design/zeitfahren-requisiten-14-12.md): nichts auf dem Weg und nichts auf der freien Flaeche,
  // sondern Gruppen am Wegrand und Felsen an Haengen und Kanten; sparsam und ungleichmaessig; Massstab immer 1 (kein Skalieren), Abwechslung ueber Spiegeln und die Wahl der Teile.
  // Feste Hashes (zfHMul), kein rr(): Darstellung, nicht Wertung.
  function zfHReqSetzen(w,gc,thema,c){
    const stat={gruppen:0,einzel:0,hang:0,namen:{}}, {prop,posS,hAt,cellTyp,wp,WB,HB,EXT,L,len,S}=c, R=zfHMul((thema.deko.saat||77)+9001), gesetzt=[], ph=R()*6.283;
    const nah=(x,y,d)=>{ for(const q of gesetzt)if(Math.hypot(q[0]-x,q[1]-y)<d)return true; return false; };
    // Hangneigung in Bildpunkten Hoehe je Kachel (aus dem Hoehenfeld des Gelaendes)
    const steil=(x,y)=>Math.hypot(hAt(x+1.4,y)-hAt(x-1.4,y),hAt(x,y+1.4)-hAt(x,y-1.4))/2.8;
    const ers=gc.reqErsatz||{}, hat=(n)=>!!gc.req.fuss["r_"+n];
    // Eckige Bloecke selten (Wuestenpfad: Sandsteinbloecke wirken wie Kisten): hoechstens blk.max je Welt und nie naeher als blk.abstand Zellen beieinander, sonst Nadeln, Kakteen, Palmen
    const blk=gc.reqBlock||null, bloecke=[];
    const tausch=(n,p)=>{
      if(!blk||blk.namen.indexOf(n)<0)return n;
      const ersatz=()=>blk.ersatz[Math.floor(R()*blk.ersatz.length)];
      if(bloecke.length>=blk.max)return ersatz();
      for(const q of bloecke)if(Math.hypot(q[0]-p.gx,q[1]-p.gy)<blk.abstand)return ersatz();
      bloecke.push([p.gx,p.gy]); return n;
    };
    const setze=(name00,p,extra)=>{ const name0=tausch(name00,p), name=ers[name0]||name0; stat.namen[name]=(stat.namen[name]||0)+1; prop("r_"+name,p.gx,p.gy,hAt(p.gx,p.gy),1,Object.assign({spiegel:R()<0.5},extra||{})); gesetzt.push([p.gx,p.gy]); };
    // Halt (Chris-Regel 14.12.): der Fusspunkt UND die halbe Breite des Teils liegen auf Boden (Rand/Ebene), nichts haengt ueber Kanten, Weltrand, Schlucht, See oder Weg;
    // dazu darf die Hoehe ringsum nicht abbrechen (Klippe). Bildbreite b: eine Zelle ist in der Raute 48 Bildpunkte breit, die Diagonale (d,-d) liegt waagerecht im Bild.
    const halt=(p,name0,sk)=>{
      const name=ers[name0]||name0, b=(gc.req.breit["r_"+name]||40)*(sk||1), d=Math.max(0.7,b/48*0.6), h0=hAt(p.gx,p.gy);
      for(const [dx,dy] of [[d,-d],[-d,d],[d,0],[-d,0],[0,d],[0,-d],[d*0.5,-d*0.5],[-d*0.5,d*0.5]]){
        const x=p.gx+dx, y=p.gy+dy, cx=Math.floor(x), cy=Math.floor(y);
        if(cx<3||cy<3||cx>=WB-3||cy>=HB-3)return false;
        const ct=cellTyp[cy*WB+cx]; if(ct!==1&&ct!==2)return false;
        if(Math.abs(hAt(x,y)-h0)>90)return false;
      }
      return true;
    };
    const ok=(p,min)=>{ const cx=Math.floor(p.gx), cy=Math.floor(p.gy); if(cx<2||cy<2||cx>=WB-2||cy>=HB-2)return false; const ct=cellTyp[cy*WB+cx]; if(ct!==1&&ct!==2)return false;
      if(w.nahe(p.gx,p.gy)[1]<min)return false;   // nie auf den Weg, auch nicht an seinen Rand
      if(Math.abs((p.gx-S.x)*(S.ny==null?1:S.ny)-(p.gy-S.y)*(S.nx||0))<5&&Math.abs((p.gx-S.x)*(S.nx||0)+(p.gy-S.y)*(S.ny==null?1:S.ny))<13)return false;   // nicht in die Schlucht
      return true; };
    // 1a) (vor den Dekor-Gruppen, damit diese ihnen ausweichen) Zuschauer-Gruppen (21.12., Chris: sie blicken zur Strecke): an Start, Ziel und den Bergwertungen, NEBEN dem Weg (nie auf der Fahrbahn), in Dreier-Gruppen.
    //    Die Ansicht folgt der Wegnormale am Ort: der Zuschauer blickt von seiner Seite quer zum Weg, auf die naechste Gitterachse gerundet
    //    (+gx: so, +gy: so gespiegelt, -gy: no, -gx: no gespiegelt; Bild: +gx zeigt nach rechts unten, +gy nach links unten). Ohne eigene Ansicht (Hoellenschlund: nur no) bleiben die alten Zuschauer.
    { const Rz=zfHMul((thema.deko.saat||77)+5151), zs=ZFH_ZUS_SK[w.welt]||{so:1,no:1}, hatZ=(a)=>!!gc.req.fuss["r_zuschauer_"+a];
      const gruppe=(s0,sg,n)=>{ for(let k=0;k<n;k++){
        let p=null, hw=0;   // bis zu zwoelf Versuche: erst am Sollort, dann etwas versetzt und weiter vom Weg weg
        for(let v=0;v<12&&!p;v++){
          const sa=s0+(k-(n-1)/2)*3.6+Rz()*0.8+(v%2?1:-1)*Math.floor((v+1)/2)*1.1; hw=Math.max(zfHHalbBreite(sa),zfHHalbBreite(sa-2),zfHHalbBreite(sa+2));
          const q=Math.max(4.6,hw+3)+Rz()*0.5+(k%2)*1.3+(v%4)*0.7, t=posS(sa,sg*q);
          const h0=hAt(t.gx,t.gy); let verdeckt=false;   /* steht die Gruppe hinter einer Kante? Gelaende vor ihr (Richtung +gx+gy, zur Kamera) steigt steiler als 1 m je Kachel: dann deckt es sie zu */
          for(let d=1;d<=5&&!verdeckt;d++)if((hAt(t.gx+d,t.gy+d)-h0)/ZFH_PX>d+0.5)verdeckt=true;
          if(verdeckt){ stat.zv=(stat.zv||0)+1; continue; }
          const oks=ok(t,Math.max(3.9,hw+1.8)), nahs=oks&&nah(t.gx,t.gy,2.6), hs=oks&&!nahs&&(!hatZ("no")||halt(t,"zuschauer_no",zs.no)); if(!oks)stat.zo=(stat.zo||0)+1; else if(nahs)stat.zn=(stat.zn||0)+1; else if(!hs)stat.zh=(stat.zh||0)+1; if(hs)p=t;
        }
        if(!p)continue;
        const fx=sg*p.ty, fy=-sg*p.tx, ax=Math.abs(fx)>=Math.abs(fy), an=ax?(fx>0?["so",false]:["no",true]):(fy>0?["so",true]:["no",false]);
        if(!hatZ(an[0])){ if(!gc.reqOhneZuschauer)prop("t_zuschauer_"+(Rz()<0.5?"a":"b"),p.gx,p.gy,hAt(p.gx,p.gy),1); continue; }
        const nm="zuschauer_"+an[0]; if(!halt(p,nm,zs[an[0]]))continue;
        prop("r_"+nm,p.gx,p.gy,hAt(p.gx,p.gy),zs[an[0]]||1,{spiegel:an[1]}); gesetzt.push([p.gx,p.gy]); stat.namen[nm]=(stat.namen[nm]||0)+1; stat.zuschauer=(stat.zuschauer||0)+1; } };
      const stellen=[[EXT+3,3],[EXT+L-6,3],[EXT+L+6,3]];   // Start (hinter der Linie), Ziel (beiderseits des Tors)
      for(const z of (BA().gelaende||[])){ if(z.art!=="steigung"||(z.h??50)<62)continue; const sg0=EXT+zfHK(Math.max(z.von,z.bis-0.025),0,1)*L; stellen.push([sg0-9,2],[sg0+6,2]); }
      for(const [s0,n] of stellen)for(const sg of [-1,1])gruppe(s0,sg,n); }
    // 1) Am Wegrand und an den Haengen daneben: Gruppen als Hauptmittel, Einzelteile zum Auffuellen
    for(let s=EXT+6;s<len-4;s+=3.6+R()*3.6){
      for(const sg of [-1,1]){
        if(R()<0.62-0.42*Math.sin(s*0.23+ph*(sg+2)))continue;   // ungleichmaessig: dichte und leere Abschnitte wechseln, nie ein Raster
        for(let v=0;v<6;v++){   // bis zu sechs Versuche je Stelle: erste Stelle, an der das Teil sicher steht (Weg, Rand, Halt)
          const quer=5.3+R()*5.8, p=posS(s+R()*3,sg*quer); if(!ok(p,4.7))continue;
          const st=steil(p.gx,p.gy), nahSchlucht=Math.hypot(p.gx-S.x,p.gy-S.y)<17, r=R();
          let name, gross=true, hang=false;
          if(st>9){ name=r<0.4?"gruppe_hang":r<0.7?"fels_gross":"fels_spitz"; hang=true; }
          else if(nahSchlucht){ name=r<0.3?"gruppe_felsen":r<0.58?"fels_breit":r<0.85?"fels_gross":"fels_klein"; }
          else if(quer>7.4){ name=r<0.26?"baum_a":r<0.44?"baum_b":r<0.66?"busch":r<0.86?"pflanze":"fels_klein"; gross=false; }
          else { name=r<0.27?"gruppe_wald":r<0.5?"gruppe_gebiet":r<0.62?"baum_a":r<0.72?"baum_b":r<0.8?"busch":r<0.9?"spez_a":"spez_b"; gross=/^gruppe/.test(name); }
          if(nah(p.gx,p.gy,gross?5.6:4.8)||!halt(p,name))continue;
          setze(name,p); if(hang)stat.hang++; if(gross)stat.gruppen++; else stat.einzel++;
          break;
        }
      }
    }
    // 3) Berge (Rundfahrt): Bergwertungs-Bogen quer ueber den Weg kurz vor dem Gipfel, Gipfelmarke daneben, Felsnadeln und Brocken an den Haengen beiderseits
    for(const z of (BA().gelaende||[])){
      if(z.art!=="steigung"||(z.h??50)<62)continue;
      const gipfel=wp(Math.max(z.von,z.bis-0.025),0), quer=Math.abs(gipfel.tx)>Math.abs(gipfel.ty), Rb=zfHMul(Math.round(z.von*1000)+4711);
      // 21.12. (Chris: Tisch auf der Strasse): das Bergwertungs-Gestell steht NEBEN dem Weg (Wegrand plus Abstand), auf der Seite, auf der es im Bild nach oben ragt und die Fahrbahn nicht verdeckt
      { const fr=Math.max(z.von,z.bis-0.025), s0=EXT+zfHK(fr,0,1)*L, hwb=Math.max(zfHHalbBreite(s0),zfHHalbBreite(s0-3),zfHHalbBreite(s0+3)), sgOben=(gipfel.tx-gipfel.ty)>0?-1:1;
        let bp=null; for(const sg of [sgOben,-sgOben]){ for(const dq of [3.2,4.2,5.4]){ const t=wp(fr,sg*(hwb+dq)); if(halt(t,"bergwertung")&&!nah(t.gx,t.gy,3)){ bp=t; break; } } if(bp)break; }
        if(bp){ prop("r_bergwertung",bp.gx,bp.gy,bp.h*ZFH_PX,1,{tor:true,spiegel:quer}); gesetzt.push([bp.gx,bp.gy]); stat.namen.bergwertung=(stat.namen.bergwertung||0)+1; } }
      for(const sq of [4.8,-4.8,6,-6]){ const gm=wp(Math.max(z.von,z.bis-0.03),sq); if(!halt(gm,"gipfel"))continue; prop("r_gipfel",gm.gx,gm.gy,gm.h*ZFH_PX,1); gesetzt.push([gm.gx,gm.gy]); stat.namen.gipfel=(stat.namen.gipfel||0)+1; break; }   // Gipfelmarke: erste Seite, auf der sie sicher steht
      for(let s2=EXT+(z.von+0.015)*L;s2<EXT+(z.bis-0.04)*L;s2+=6.5+Rb()*6){
        for(const sg of [-1,1]){
          if(Rb()<0.55)continue;
          const p=posS(s2+Rb()*3,sg*(5.8+Rb()*6)); if(!ok(p,5.0)||nah(p.gx,p.gy,4.2))continue;
          const r=Rb(), nm=r<0.35?"fels_spitz":r<0.6?"gruppe_hang":"fels_gross"; if(!halt(p,nm))continue; setze(nm,p); stat.hang++;
        }
      }
    }
    w.reqStat=stat;
  }
  // Der Weg einer Welt als reine Zahlen: Mittellinie, Hoehe, Laenge und die Umrechnung Fortschritt -> Boden. Setzt auch die Wegbreite (zfHHalbBreite).
  function zfHBreiteSetzen(w){ zfHBreitePh=w.breitePh; zfHBreiteAb=w.breiteAb; }
  function zfHWeg(G){
    const EXT=6, DS=0.25;
    zfHBreitePh=G.breitePh||[0,0];
    zfHBreiteAb=G.gross?{EXT,L:0}:null;   // L kommt unten, sobald die Weglaenge feststeht
    const pts=zfHCatmull(G.punkte), cum=[0];
    for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const len=cum[cum.length-1], n=Math.floor(len/DS+1e-6)+1, L=len-2*EXT;
    if(zfHBreiteAb)zfHBreiteAb.L=L;
    const rx=new Float32Array(n), ry=new Float32Array(n), rf=new Float32Array(n), roh=new Float32Array(n), rhPx=new Float32Array(n), rh=new Float32Array(n);
    let j=0;
    for(let k=0;k<n;k++){
      const s=k*DS; while(j<pts.length-2&&cum[j+1]<s)j++;
      const q=(s-cum[j])/((cum[j+1]-cum[j])||1);
      rx[k]=zfHL(pts[j][0],pts[j+1][0],q); ry[k]=zfHL(pts[j][1],pts[j+1][1],q);
      rf[k]=zfHK((s-EXT)/L,0,1); roh[k]=zfHoehe(rf[k])*ZF_ISO_HM*ZFR_PXM;
    }
    for(let k=0;k<n;k++){ let a=0, c2=0; for(let d=-10;d<=10;d+=2){ a+=roh[zfHK(k+d,0,n-1)]; c2++; } rhPx[k]=a/c2; rh[k]=rhPx[k]/ZFH_PX; }
    const lerpAt=(arr,f)=>{ const k=Math.min(n-2,Math.floor(f)); return zfHL(arr[k],arr[k+1],f-k); };
    const stelle=(s,quer)=>{
      const f=zfHK(s,0,len)/DS, k=Math.min(n-2,Math.floor(f)), t=f-k;
      let dx=rx[Math.min(n-1,k+2)]-rx[Math.max(0,k-1)], dy=ry[Math.min(n-1,k+2)]-ry[Math.max(0,k-1)]; const l=Math.hypot(dx,dy)||1; dx/=l; dy/=l;
      return {gx:zfHL(rx[k],rx[k+1],t)-dy*quer, gy:zfHL(ry[k],ry[k+1],t)+dx*quer, h:zfHL(rh[k],rh[k+1],t), tx:dx, ty:dy};
    };
    const wp=(frac,quer)=>stelle(EXT+zfHK(frac,0,1)*L,quer);
    const breitePh=zfHBreitePh, breiteAb=zfHBreiteAb;
    return {pts,cum,len,n,L,EXT,SCHRITT:DS,rx,ry,rf,rhPx,rh,stelle,wp,breitePh,breiteAb};
  }
  function zfHWelt(wid,thema,schl){
    const G=thema.gemalt, WB=G.WB, HB=G.HB, EXT=6, DS=0.25, gc=zfHGb(wid);
    const weg=zfHWeg(G), {pts,cum,len,n,L,rx,ry,rf,rhPx,rh,stelle,wp,breitePh,breiteAb}=weg;
    // Kopfraum des Atlas waechst mit dem hoechsten Wegpunkt (Berge der Rundfahrt, 61-12): bis 250 Bildpunkte Weghoehe reicht der feste Wert
    let rMax=0; for(let k=0;k<n;k++)if(rhPx[k]>rMax)rMax=rhPx[k];
    const AY0w=ZFH_AY0+Math.max(0,Math.round(rMax*1.75)-250);
    const w={welt:wid,schluessel:schl,breitePh,breiteAb,WB,HB,c:null,wr:null,typ:null,zone:null,ton:null,szene:[],L,EXT,rx,ry,rh,rhPx,rf,n,SCHRITT:DS,len,wp,stelle,kosten:null,gemalt:true,atlas:null,atlasFehler:null,D:null,thema,AX0:HB*24,AY0:AY0w,AH:(WB+HB)*12+AY0w+200,AW:(WB+HB)*24};
    w.nahe=(x,y)=>{ let b=0, bd=1e9; for(let k=0;k<n;k++){ const d=(rx[k]-x)*(rx[k]-x)+(ry[k]-y)*(ry[k]-y); if(d<bd){ bd=d; b=k; } } return [b,Math.sqrt(bd)]; };
    const D=w.D=zfHGelaende(w,G); w.zMax=D.zMax;
    // Bruecke: auf dem Weg bei der Schlucht
    { const S=G.schlucht; let best=0, bd=1e9; for(let k=0;k<n;k++){ const d=Math.abs(ry[k]-S.y)+Math.abs(rx[k]-S.x); if(d<bd){ bd=d; best=k; } } w.brueckeS=best*DS; }
    // grobe Zellenfelder (Karte, Sonde, Props): Hoehe in Metern, Typ 2 Weg, 3 Bruecke, 0 Gelaende
    const c=new Float32Array(WB*HB*4), typ=new Uint8Array(WB*HB), zt=new Uint8Array(WB*HB), cellTyp=new Uint8Array(WB*HB);
    for(let ty=0;ty<HB;ty++)for(let tx=0;tx<WB;tx++){
      const i=ty*WB+tx, x=tx+0.5, y=ty+0.5, dr=zfHSamp(D,D.dd,x,y), l=zfHSamp(D,D.lk,x,y), g=zfHSamp(D,D.gk,x,y), s=zfHSamp(D,D.sS,x,y);
      c[i*4]=zfHSamp(D,D.fh,tx,ty)/ZFH_PX; c[i*4+1]=zfHSamp(D,D.fh,tx+1,ty)/ZFH_PX; c[i*4+2]=zfHSamp(D,D.fh,tx+1,ty+1)/ZFH_PX; c[i*4+3]=zfHSamp(D,D.fh,tx,ty+1)/ZFH_PX;
      cellTyp[i]=dr<=0?(g>0.5?5:0):dr<0.9?1:g>0.4?4:l>0.5?3:2;   // 0 Weg, 1 Rand, 2 Ebene, 3 Lava, 4 Schlucht, 5 Bruecke
      typ[i]=dr<=0?(g>0.5&&Math.abs(s-w.brueckeS)<=4.8?3:2):0;
    }
    w.c=c; w.wr=c; w.typ=typ; w.zone=zt; w.ton=new Uint8Array(WB*HB); w.cellTyp=cellTyp;
    // Props nach festem Hash (Mockup baueProps/baueTore): Tore, Tafeln, Feuerschalen, Zuschauer, Dekor, Vulkan
    const szene=w.szene;
    const prop=(name,gx,gy,hPx,sc,extra)=>szene.push(Object.assign({key:gx+gy,k:"bild",name,gx,gy,h:hPx/ZFH_PX,sc},extra||{}));
    const hAt=(x,y)=>zfHSamp(D,D.fh,x,y);
    const posS=(s,d)=>stelle(s,d);
    { const a=wp(0,0), b=wp(1,0);
      w.torLage={start:{tx:+a.tx.toFixed(3),ty:+a.ty.toFixed(3),hw:+zfHHalbBreite(EXT).toFixed(2)},ziel:{tx:+b.tx.toFixed(3),ty:+b.ty.toFixed(3),hw:+zfHHalbBreite(EXT+L).toFixed(2)}};   // nur Sonde (21.12.): Wegrichtung und Halbbreite an Start und Ziel
      // START UND ZIEL (14.12., PR #2263): das freigestellte Tor mit Schatten, am Start knapp vor der Linie, am Ziel auf der Linie; quer zur Strasse gespiegelt, wie es der Weg verlangt
      // 21.12. (Chris: Tore schief, falsch skaliert): EIN Tor quer ueber der Strasse, Ansicht nach Wegrichtung am Ort, Pfosten neben dem Weg (zfHTorWahl); Start HINTER der Aufstellung, Ziel auf der Linie
      const tor=(s0,ref)=>{ const p=stelle(s0,0), hw=Math.max(zfHHalbBreite(s0),zfHHalbBreite(s0-2),zfHHalbBreite(s0+2)), k=zfHTorWahl(wid,p,hw); if(k.paar){ zfHTorPaar(prop,wid,stelle,s0,ref,k.paar,hAt,cellTyp,WB,HB); return; } prop(k.name,p.gx,p.gy,ref.h*ZFH_PX,1,{tor:true,ta:k.ta,torWahl:{mir:k.mir,th:Math.round(k.th)}}); };
      tor(EXT-5.6,a); tor(EXT+L,b);
    }
    (BA().zwischenzeiten||[]).forEach((fr)=>{ const s0=EXT+zfHK(fr,0,1)*L, hwMax=Math.max(zfHHalbBreite(s0),zfHHalbBreite(s0-3),zfHHalbBreite(s0+3),zfHHalbBreite(s0-6),zfHHalbBreite(s0+6)), a=wp(fr,-Math.max(4.6,hwMax+3.4));   /* Gegenseite (Wegrand oben im Bild): die hohe Saeule ragt nach oben und darf den Weg nicht ueberdecken */   /* S2 (PM 15.12.): Requisiten nie auf die Fahrbahn, auch nicht, wo der Weg breiter ist (Ueberholstelle) */ prop(gc.tafel,a.gx,a.gy,a.h*ZFH_PX,gc.tafelSk,{tafel:true}); });
    if(!gc.req)for(let s=1.2,k=0;s<EXT;s+=2.4,k++){ const m=k%2?gc.start[0]:gc.start[1]; for(const sg of [-3.7,3.7]){ const a=posS(s,sg); prop(m,a.gx,a.gy,a.h*ZFH_PX,1.4); } }
    const R=zfHMul(thema.deko.saat||77), dekoTypen=thema.deko.typen, tot=dekoTypen.reduce((a,b)=>a+b[1],0), S=G.schlucht;
    if(gc.req)zfHReqSetzen(w,gc,thema,{prop,posS,hAt,cellTyp,wp,WB,HB,EXT,L,len,D,S});
    if(gc.req)zfAbsFelsen(gc,{prop,posS,hAt,EXT,L});   // S2 (61-13): Felsen an den Kanten der Engstellen
    else{
    for(let s=14;s<len-4;s+=thema.deko.dicht*(0.7+R()*0.6)){
      for(const sg of [-1,1]){
        if(R()<(thema.deko.seite?thema.deko.seite[sg<0?0:1]:0.28))continue;
        const p=posS(s,sg*(4.9+R()*2.6)), cx=Math.floor(p.gx), cy=Math.floor(p.gy);
        let r=R()*tot, id=dekoTypen[0][0]; for(const [nm,wt] of dekoTypen){ r-=wt; if(r<=0){ id=nm; break; } }
        if(cx<1||cy<1||cx>=WB-1||cy>=HB-1)continue;
        const ct=cellTyp[cy*WB+cx]; if(ct===4||(Math.abs((p.gx-S.x)*(S.ny==null?1:S.ny)-(p.gy-S.y)*(S.nx||0))<4.5&&Math.abs((p.gx-S.x)*(S.nx||0)+(p.gy-S.y)*(S.ny==null?1:S.ny))<12))continue; if(ct!==2&&ct!==3)continue;
        prop("t_"+id,p.gx,p.gy,hAt(p.gx,p.gy),1);
      }
    }
    for(const [a0,b0] of thema.deko.zuschauer){ for(let s=EXT+a0*L;s<EXT+b0*L;s+=2.6){
      const p=posS(s,(R()<0.5?-1:1)*(4.1+R()*0.4)), ct=cellTyp[Math.floor(p.gy)*WB+Math.floor(p.gx)];
      const nm="t_zuschauer_"+(R()<0.5?"a":"b"); if(ct!==1&&ct!==2)continue; prop(nm,p.gx,p.gy,hAt(p.gx,p.gy),1); } }
    }
    { const vx=G.vulkan[0], vy=G.vulkan[1]; prop(gc.zentrum,vx+0.5,vy+0.5,hAt(vx,vy)-gc.zentrumTief,gc.zentrumSk,{vulkan:true}); }
    // BERGE (14.12., 61-12): nur wenn die Zonenliste echte Berge hat (Rundfahrt, Steigung ab 5 m): Bergwertungs-Bogen quer ueber den Weg kurz vor dem Gipfel, Gipfelmarke daneben,
    // Felsnadeln an den Haengen beiderseits des Weges (feste Hashes, kein rr()). Dieselbe Zonenliste wie die Rechnung, nichts im Node-Motor.
    if(!gc.req)for(const z of (BA().gelaende||[])){
      if(z.art!=="steigung"||(z.h??50)<62)continue;
      const gipfel=wp(Math.max(z.von,z.bis-0.025),0), quer=Math.abs(gipfel.tx)>Math.abs(gipfel.ty), Rb=zfHMul(Math.round(z.von*1000)+4711);
      prop("b_bergwertung",gipfel.gx,gipfel.gy,gipfel.h*ZFH_PX,gc.torSk,{tor:true,spiegel:quer});
      const gm=wp(Math.max(z.von,z.bis-0.03),4.4); prop("b_gipfel",gm.gx,gm.gy,gm.h*ZFH_PX,1.5);
      for(let s2=EXT+(z.von+0.015)*L;s2<EXT+(z.bis-0.04)*L;s2+=3.2+Rb()*2.6){
        for(const sg of [-1,1]){
          if(Rb()<0.35)continue;
          const p=posS(s2,sg*(5.6+Rb()*2.4)), cx=Math.floor(p.gx), cy=Math.floor(p.gy);
          if(cx<1||cy<1||cx>=WB-1||cy>=HB-1)continue;
          const ct=cellTyp[cy*WB+cx]; if(ct!==1&&ct!==2)continue;
          prop("b_fels",p.gx,p.gy,hAt(p.gx,p.gy),1.1+Rb()*0.6,{spiegel:Rb()<0.5});
        }
      }
    }
    szene.sort((a,b)=>a.key-b.key);
    return w;
  }

  // Untergrund-Stimmung je Seed: im Hoellenschlund voll (Asche, Rost, Schwefel, Basalt, Blut); in den anderen Gebieten nur zur Haelfte bzw. gedaempft, damit Eis nicht rot und Sumpf nicht gelb wird
  function zfHBodenTon(b,gb){ if(!b)return null; if(gb.gluehen==="lava")return b; const m=(v,f)=>1+(v-1)*f; return {name:b.name,t:[m(b.t[0],0.3),m(b.t[1],0.3),m(b.t[2],0.3)],sat:m(b.sat,0.4),hell:m(b.hell,0.4)}; }
  // ---- Der Atlas: die ganze Welt einmal gemalt (Mockup baueWeltD) ----------------------------------------------------------------------
  // HOEHENSTUFEN AUF DEM WEG (Szene 19.12., nur Bild): wo der Weg steigt oder faellt, quert je Meter Hoehe (ZFR_LINIE Bildpunkte) eine feine Kante den Belag, dunkle Fuge mit heller
  // Lippe darueber, wie Absaetze einer Rampe. Bei +4 m (Kopfstein) sind das vier Kanten auf etwa 32 m, bei einem Berg (8 m und mehr) acht und mehr, dicht beieinander wo es steil ist;
  // auf ebenem Weg keine. Reine Anzeige: rechnet nur mit der schon gebauten Hoehe des Weges (rv), kein Zufall, keine Wertung.
  const ZFS_K_WEG=6;
  function zfHWegStufen(g,quads,rv,scr,SB0,SB1){
    g.save(); g.lineCap="butt";
    for(const q of quads){
      if(q.k>=SB0&&q.k<=SB1)continue;
      const a0=rv(q.s,-1), a1=rv(q.s,1), b0=rv(q.s1,-1), b1=rv(q.s1,1), h0=(a0[2]+a1[2])/2, h1=(b0[2]+b1[2])/2;
      if(Math.abs(h1-h0)<0.2)continue;
      const lo=Math.min(h0,h1), hi=Math.max(h0,h1), m0=Math.ceil(lo/ZFR_LINIE), m1=Math.floor(hi/ZFR_LINIE);
      for(let m=m0;m<=m1;m++){
        const t=(m*ZFR_LINIE-h0)/(h1-h0), pt=(u)=>{ const x=a0[0]+(b0[0]-a0[0])*t+((a1[0]+(b1[0]-a1[0])*t)-(a0[0]+(b0[0]-a0[0])*t))*u, y=a0[1]+(b0[1]-a0[1])*t+((a1[1]+(b1[1]-a1[1])*t)-(a0[1]+(b0[1]-a0[1])*t))*u, z=m*ZFR_LINIE; return scr(x,y,z); };
        const P0=pt(0.05), P1=pt(0.95);
        g.strokeStyle="rgba(10,6,8,.22)"; g.lineWidth=7; g.beginPath(); g.moveTo(P0[0],P0[1]+4); g.lineTo(P1[0],P1[1]+4); g.stroke();
        g.strokeStyle="rgba(255,244,226,.55)"; g.lineWidth=2; g.beginPath(); g.moveTo(P0[0],P0[1]-2); g.lineTo(P1[0],P1[1]-2); g.stroke();
        g.strokeStyle="rgba(8,4,6,.72)"; g.lineWidth=3; g.beginPath(); g.moveTo(P0[0],P0[1]); g.lineTo(P1[0],P1[1]); g.stroke();
      }
    }
    g.restore();
  }
  function zfHAtlas(w){
    const G=w.thema.gemalt, WB=w.WB, HB=w.HB, D=w.D, PPT=24, PPR=16, HALB=24, AX0=w.AX0, AY0=w.AY0, AW=w.AW, AH=w.AH, MZ=2, SV=G.sv||0;   // SV: Seed-Versatz der Rauschfelder (0 = feste Strecke)
    const gb=zfHGb(w.welt), scr=(x,y,z)=>[(x-y)*HALB+AX0,(x+y)*12-z+AY0];
    zfHWid=w.welt;
    const hD=(x,y)=>zfHSamp(D,D.fh,x,y);
    // --- Boden (gemalt, gespiegelt gekachelt) ---
    const TW=WB*PPT, TH=HB*PPT, GT=zfHLeinwand(TW,TH,true), g0=GT.getContext("2d"); g0.imageSmoothingEnabled=false;
    const base=zfHBild("boden"), R=zfHMul(88+SV), BT=zfHBodenTon(G.boden,gb);
    if(base){ const bw=base.naturalWidth, bh=base.naturalHeight; for(let by=0;by<TH;by+=bh)for(let bx=0;bx<TW;bx+=bw){ g0.save(); const fx=R()<0.5, fy=R()<0.5; g0.translate(bx+(fx?bw:0),by+(fy?bh:0)); g0.scale(fx?-1:1,fy?-1:1); g0.drawImage(base,0,0); g0.restore(); } }
    else { g0.fillStyle=gb.grund; g0.fillRect(0,0,TW,TH); }
    const gd=g0.getImageData(0,0,TW,TH), P=gd.data;
    const st=zfHBild("c_steg"), gz=gb.gefahrBild?zfHBild(gb.gefahrBild):null, LW=gz?gz.naturalWidth:48, LH=gz?gz.naturalHeight:64, lc=zfHLeinwand(LW,LH,true);
    if(gz)lc.getContext("2d").drawImage(gz,0,0); else if(st)lc.getContext("2d").drawImage(st,172,4,LW,LH,0,0,LW,LH); else { const q=lc.getContext("2d"); q.fillStyle="#d8561c"; q.fillRect(0,0,LW,LH); }
    const LVd=lc.getContext("2d").getImageData(0,0,LW,LH).data;
    const mir=(i,nn)=>{ i=((i%(2*nn))+2*nn)%(2*nn); return i<nn?i:2*nn-1-i; };
    for(let ty=0;ty<TH;ty++)for(let tx=0;tx<TW;tx++){
      const x=(tx+0.5)/PPT, y=(ty+0.5)/PPT, o=(ty*TW+tx)*4, l=zfHSamp(D,D.lk,x,y), gk=zfHSamp(D,D.gk,x,y), dr=zfHSamp(D,D.dd,x,y);
      let r=P[o], gg=P[o+1], b=P[o+2];
      const mv=0.82+0.34*zfHRausch(tx,ty,70,51+SV)+0.1*(zfHRausch(tx,ty,19,52+SV)-0.5); r*=mv; gg*=mv; b*=mv;       // grosse Helligkeitsschwankung
      if(BT){ const y0=0.3*r+0.59*gg+0.11*b; r=(y0+(r-y0)*BT.sat)*BT.t[0]*BT.hell; gg=(y0+(gg-y0)*BT.sat)*BT.t[1]*BT.hell; b=(y0+(b-y0)*BT.sat)*BT.t[2]*BT.hell; }   // Untergrund-Stimmung je Seed (Asche, Rost, Schwefel, Basalt, Blut)
      if(dr<1.6){ const f=gb.russ+(1-gb.russ)*zfHGl(0,1.6,dr); r*=f; gg*=f; b*=f; }                              // Russ (Schnee-/Sandstaub, Moos) neben der Strasse
      const ed=Math.min(x,y,WB-x,HB-y); if(ed<4){ const f=0.5+0.5*zfHGl(0,4,ed); r*=f; gg*=f; b*=f; }           // Weltrand dunkel
      const lv=Math.max(l,gk>0.1?1:0), thr=0.46+(zfHHash(tx,ty,9+SV)-0.5)*0.2;
      if(lv>0.14){
        const k=(mir(Math.floor(ty*0.9+gk*40),LH)*LW+mir(Math.floor(tx*0.9),LW))*4;
        if(lv>Math.max(thr,0.3)){ r=LVd[k]; gg=LVd[k+1]; b=LVd[k+2]; if(gk>0.1){ r*=gb.schlund[0]; gg*=gb.schlund[1]; b*=gb.schlund[2]; } }
        else { r*=gb.ufer[0]; gg*=gb.ufer[1]; b*=gb.ufer[2]; }                                                      // Kruste am Ufer
      }
      P[o]=zfHK(r,0,255); P[o+1]=zfHK(gg,0,255); P[o+2]=zfHK(b,0,255);
    }
    g0.putImageData(gd,0,0);
    // --- Strassenstreifen aus c_v1 (nahtloser Ring, gespiegelt) und Bruecke aus c_steg ---
    const ZH=96, Z0=gb.streifenZ0, v1=zfHBild("c_v1");
    const streifen=(img,x0,x1)=>{ const k=zfHLeinwand(x1-x0,ZH,true), q=k.getContext("2d"); q.imageSmoothingEnabled=false; if(img)q.drawImage(img,x0,Z0,x1-x0,ZH,0,0,x1-x0,ZH); else { q.fillStyle="#6a5f55"; q.fillRect(0,0,x1-x0,ZH); } return k; };
    const nahtlos=(k,per,ueb)=>{
      const o=zfHLeinwand(per,ZH,true), q=o.getContext("2d"), src=k.getContext("2d").getImageData(0,0,k.width,ZH), dst=q.createImageData(per,ZH);
      for(let y=0;y<ZH;y++)for(let x=0;x<per;x++){ let sx=x; if(x<ueb){ const f=x/ueb; if(zfHHash(x,y,17)>f)sx=x+per; }
        const a=(y*k.width+sx)*4, b=(y*per+x)*4; for(let qq=0;qq<4;qq++)dst.data[b+qq]=src.data[a+qq]; }
      q.putImageData(dst,0,0); return o; };
    const heller=(k,f,c0)=>{ const q=k.getContext("2d"), d=q.getImageData(0,0,k.width,k.height), p=d.data; for(let i=0;i<p.length;i+=4)for(let qq=0;qq<3;qq++)p[i+qq]=zfHK((p[i+qq]-c0)*f+c0+8,0,255); q.putImageData(d,0,0); return k; };
    const spiegel=(o)=>{ const k=zfHLeinwand(o.width*2,o.height,true), q=k.getContext("2d"); q.imageSmoothingEnabled=false; q.drawImage(o,0,0); q.translate(o.width*2,0); q.scale(-1,1); q.drawImage(o,0,0); return k; };
    const hell=(k)=>gb.wegHell?heller(k,gb.wegHell[0],gb.wegHell[1]):k, sx=gb.stegX||[0,st?st.naturalWidth:384];
    const ring=hell(spiegel(nahtlos(streifen(v1,0,384),320,64))), br=hell(streifen(st,sx[0],sx[1]));
    if(BT){ for(const k of [ring,br]){ const q=k.getContext("2d"), d=q.getImageData(0,0,k.width,k.height), p2=d.data; for(let o=0;o<p2.length;o+=4)for(let c=0;c<3;c++)p2[o+c]=zfHK(p2[o+c]*(1+(BT.t[c]-1)*0.5)*(1+(BT.hell-1)*0.5),0,255); q.putImageData(d,0,0); } }   // Pflaster nimmt die Stimmung des Untergrunds zur Haelfte an
    const ramp=zfHLeinwand(2,ZH,true), rq=ramp.getContext("2d"); for(let y=0;y<ZH;y++){ const e=Math.abs(y+0.5-ZH/2)/(ZH/2); rq.fillStyle="rgb("+Math.round(e*255)+",0,0)"; rq.fillRect(0,y,2,1); }
    // --- Dreiecke mit Textur ---
    const dreieck=(g,pat,Pp,T,exp)=>{
      const du1=T[1][0]-T[0][0], dv1=T[1][1]-T[0][1], du2=T[2][0]-T[0][0], dv2=T[2][1]-T[0][1], det=du1*dv2-du2*dv1; if(Math.abs(det)<1e-6)return false;
      const X1=Pp[1][0]-Pp[0][0], Y1=Pp[1][1]-Pp[0][1], X2=Pp[2][0]-Pp[0][0], Y2=Pp[2][1]-Pp[0][1];
      const a=(X1*dv2-X2*dv1)/det, cc=(X2*du1-X1*du2)/det, b=(Y1*dv2-Y2*dv1)/det, d=(Y2*du1-Y1*du2)/det, e=Pp[0][0]-a*T[0][0]-cc*T[0][1], f=Pp[0][1]-b*T[0][0]-d*T[0][1];
      const cu=(T[0][0]+T[1][0]+T[2][0])/3, cv2=(T[0][1]+T[1][1]+T[2][1])/3;
      g.setTransform(a,b,cc,d,e,f); g.fillStyle=pat; g.beginPath();
      for(let k=0;k<3;k++){
        const du=T[k][0]-cu, dv=T[k][1]-cv2, l=Math.hypot(du,dv)||1; let x=T[k][0]+du/l*exp, y=T[k][1]+dv/l*exp;
        // Kantenparallel gesehene Dreiecke (z. B. Schluchtwand quer zur Blickrichtung): die Textur-Erweiterung wuerde sich auf dem Bild zu einem langen Strich dehnen; dann ohne Erweiterung
        if(Math.hypot(a*x+cc*y+e-Pp[k][0],b*x+d*y+f-Pp[k][1])>6){ x=T[k][0]; y=T[k][1]; }
        k?g.lineTo(x,y):g.moveTo(x,y);
      }
      g.closePath(); g.fill(); g.setTransform(1,0,0,1,0,0); return true; };
    const schattenAlpha=(V3,KW)=>{
      const [a,b,c2]=V3, det=(b[0]-a[0])*(c2[1]-a[1])-(c2[0]-a[0])*(b[1]-a[1]); if(Math.abs(det)<1e-9)return 0;
      const gx=((b[2]-a[2])*(c2[1]-a[1])-(c2[2]-a[2])*(b[1]-a[1]))/det, gy=((b[0]-a[0])*(c2[2]-a[2])-(c2[0]-a[0])*(b[2]-a[2]))/det, K=KW||9;
      return (gx*0.8+gy*0.45+K*0.9)/(Math.hypot(gx,gy,K)*1.3)-0.69; };
    const TF=new Int16Array(AW*AH), TR=new Int16Array(AW*AH), zTop=Math.max(120,w.zMax||0), tonH=ZFR_TON[w.welt]||ZFR_TON.hoellenschlund, tonT=ZFR_TAL[w.welt]||ZFR_TAL.hoellenschlund;   // Tiefenbilder Gelaende/Weg (61-10)
    // Szene 19.12. (Zickzack-Dreiecke an steilen Haengen): die Hoehe (Gruen-Kanal) lief je Dreieck als EIN Wert (Mittel der drei Ecken); an steilen Haengen
    // haben die zwei Dreiecke einer Kachel verschiedene Mittel, und die Hoehenfarbe (zfRHoehenTon) sprang im Zickzack. Jetzt ein Farbverlauf entlang der
    // Steigung des Dreiecks (`hv` = Eckhoehen): die Hoehe stimmt je Bildpunkt, benachbarte Dreiecke gehen ineinander ueber (nur Anzeige).
    const tonung=(sg,Pp,diff,hoch,hv)=>{
      const q=zfHK(Math.round(diff/0.04)*0.04,-0.45,0.3), cx=(Pp[0][0]+Pp[1][0]+Pp[2][0])/3, cy=(Pp[0][1]+Pp[1][1]+Pp[2][1])/3;
      const rr=Math.round(128+q*300), gf=(h)=>Math.round(zfHK((h+40)/(zTop+40),0,1)*255);
      sg.fillStyle="rgb("+rr+","+gf(hoch)+",0)";
      if(hv){
        const bx=Pp[1][0]-Pp[0][0], by=Pp[1][1]-Pp[0][1], cx2=Pp[2][0]-Pp[0][0], cy2=Pp[2][1]-Pp[0][1], det=bx*cy2-cx2*by, hLo=Math.min(hv[0],hv[1],hv[2]), hHi=Math.max(hv[0],hv[1],hv[2]);
        if(Math.abs(det)>1e-6&&hHi-hLo>1){
          const d1=hv[1]-hv[0], d2=hv[2]-hv[0], gx=(d1*cy2-d2*by)/det, gy=(bx*d2-cx2*d1)/det, g2=gx*gx+gy*gy;   // Hoehe je Bildpunkt: h = hv0 + gx*(x-x0) + gy*(y-y0)
          if(g2>1e-9){
            const hc=(hv[0]+hv[1]+hv[2])/3, a=(hLo-hc)/g2, b=(hHi-hc)/g2, gr=sg.createLinearGradient(cx+gx*a,cy+gy*a,cx+gx*b,cy+gy*b);
            gr.addColorStop(0,"rgb("+rr+","+gf(hLo)+",0)"); gr.addColorStop(1,"rgb("+rr+","+gf(hHi)+",0)"); sg.fillStyle=gr;
          }
        }
      }
      sg.beginPath();
      for(let k=0;k<3;k++){ const dx=Pp[k][0]-cx, dy=Pp[k][1]-cy, l=Math.hypot(dx,dy)||1, x=Pp[k][0]+dx/l*0.9, y=Pp[k][1]+dy/l*0.9; k?sg.lineTo(x,y):sg.moveTo(x,y); }
      sg.closePath(); sg.fill(); };
    const schattenAnwenden=(g,sh)=>{
      const A=g.getImageData(0,0,AW,AH), S=sh.getContext("2d").getImageData(0,0,AW,AH), a=A.data, b=S.data;
      for(let o=0;o<a.length;o+=4){ if(b[o+3]<200||a[o+3]===0)continue; const q=(b[o]-128)/300;
        if(q<-0.04){ const k=Math.min(0.6,-q*1.35); a[o]=a[o]*(1-k)+8*k; a[o+1]=a[o+1]*(1-k); a[o+2]=a[o+2]*(1-k)+2*k; }
        else if(q>0.04){ const k=Math.min(0.3,q*0.8); a[o]=a[o]*(1-k)+255*k; a[o+1]=a[o+1]*(1-k)+196*k; a[o+2]=a[o+2]*(1-k)+140*k; }
        zfRHoehenTon(a,o,b[o+1]/255,tonH,tonT); }                                                                       // Hoehenfarbe (61-10)
      g.putImageData(A,0,0); };
    const atl=zfHLeinwand(AW,AH,true), g=atl.getContext("2d"); g.imageSmoothingEnabled=true;
    const SH=zfHLeinwand(AW,AH,true), sg=SH.getContext("2d");
    const patG=g.createPattern(GT,"repeat"), kl=zfHBild("w_klippe"), patW=kl?g.createPattern(kl,"repeat"):"#2a1c1a";
    const mw=WB*MZ, mh=HB*MZ, vz=(i,j)=>hD(i/MZ,j/MZ);
    const tri=(A,B,C)=>{
      const Pp=[A,B,C].map(v=>scr(v[0],v[1],v[2])), dz=Math.max(Math.abs(A[2]-B[2]),Math.abs(B[2]-C[2]),Math.abs(A[2]-C[2])), diff=schattenAlpha([A,B,C]), hoch=(A[2]+B[2]+C[2])/3, dk=[A[0]+A[1],B[0]+B[1],C[0]+C[1]];
      if(dz>17){ const T=[A,B,C].map(v=>[(v[0]+v[1])*HALB+7,-v[2]+40]); if(dreieck(g,patW,Pp,T,0.8)){ tonung(sg,Pp,diff*0.6-0.22,hoch,[A[2],B[2],C[2]]); zfRTiefeDreieck(TF,AW,AH,Pp,dk); zfRLinien(g,Pp,[A,B,C]); return; } }
      const T=[A,B,C].map(v=>[v[0]*PPT,v[1]*PPT]); dreieck(g,patG,Pp,T,0.7); tonung(sg,Pp,diff,hoch,[A[2],B[2],C[2]]); zfRTiefeDreieck(TF,AW,AH,Pp,dk); zfRLinien(g,Pp,[A,B,C]); };
    for(let d=0;d<=mw+mh-2;d++)for(let i=Math.max(0,d-mh+1);i<=Math.min(d,mw-1);i++){
      const j=d-i, x0=i/MZ, x1=(i+1)/MZ, y0=j/MZ, y1=(j+1)/MZ, z00=vz(i,j), z10=vz(i+1,j), z11=vz(i+1,j+1), z01=vz(i,j+1);
      tri([x0,y0,z00],[x1,y0,z10],[x1,y1,z11]); tri([x0,y0,z00],[x1,y1,z11],[x0,y1,z01]); }
    // Weltrand vorn (x = WB, y = HB): Felswand nach unten, die Insel endet nicht im Nichts
    for(let j=0;j<mh;j++){ const y0=j/MZ, y1=(j+1)/MZ, za=vz(mw,j), zb=vz(mw,j+1); tri([WB,y0,za],[WB,y1,zb],[WB,y1,ZFR_SOCKEL]); tri([WB,y0,za],[WB,y1,ZFR_SOCKEL],[WB,y0,ZFR_SOCKEL]); }
    for(let i=0;i<mw;i++){ const x0=i/MZ, x1=(i+1)/MZ, za=vz(i,mh), zb=vz(i+1,mh); tri([x0,HB,za],[x1,HB,zb],[x1,HB,ZFR_SOCKEL]); tri([x0,HB,za],[x1,HB,ZFR_SOCKEL],[x0,HB,ZFR_SOCKEL]); }
    schattenAnwenden(g,SH);
    const T0=g.getImageData(0,0,AW,AH);           // Gelaende ohne Weg (der Weg wird dort zurueckgenommen, wo Gelaende vor ihm liegt, 61-10)
    // --- Strasse als Band entlang der Kurve (Pflaster, Randsteine), Randrauschen ---
    const SHR=zfHLeinwand(AW,AH,true), shr=SHR.getContext("2d"), RL=zfHLeinwand(AW,AH,true), rg=RL.getContext("2d"), ML=zfHLeinwand(AW,AH,true), mg=ML.getContext("2d");
    rg.imageSmoothingEnabled=false; mg.imageSmoothingEnabled=false;
    const patR=rg.createPattern(ring,"repeat"), patB=rg.createPattern(br,"repeat"), patM=mg.createPattern(ramp,"repeat");
    // STREckENTYP (14.12., 61-11): Belag-Streifen je Name, gespiegelt nahtlos wie der Strassenring, Stimmung des Untergrunds zur Haelfte
    const belagMuster={}, belagPat=(nm)=>{
      if(belagMuster[nm]!==undefined)return belagMuster[nm];
      const im=zfHBild(nm); if(!im)return belagMuster[nm]=null;
      const k=zfHLeinwand(im.naturalWidth,ZH,true), q0=k.getContext("2d"); q0.imageSmoothingEnabled=false; q0.drawImage(im,0,0);
      const kk=spiegel(k);
      if(BT){ const q=kk.getContext("2d"), d=q.getImageData(0,0,kk.width,kk.height), p2=d.data; for(let o=0;o<p2.length;o+=4)for(let c=0;c<3;c++)p2[o+c]=zfHK(p2[o+c]*(1+(BT.t[c]-1)*0.5)*(1+(BT.hell-1)*0.5),0,255); q.putImageData(d,0,0); }
      return belagMuster[nm]=rg.createPattern(kk,"repeat");
    };
    const SB0=w.brueckeS-4.8, SB1=w.brueckeS+4.8, quads=[];
    for(let s=0;s<w.len-0.01;s+=0.5){ const s1=Math.min(w.len,s+0.5); quads.push({s,s1,k:(s+s1)/2}); }
    const rv=(s,sgn)=>{ const q=w.stelle(s,0), hw=zfHHalbBreite(s), f=zfHK(s,0,w.len)/w.SCHRITT, k=Math.min(w.n-2,Math.floor(f)); return [q.gx-q.ty*sgn*hw,q.gy+q.tx*sgn*hw,zfHL(w.rhPx[k],w.rhPx[k+1],f-k)]; };
    const brueckenSeite=[];
    for(const q of quads){
      const brk=q.k>=SB0&&q.k<=SB1, a0=rv(q.s,-1), a1=rv(q.s,1), b0=rv(q.s1,-1), b1=rv(q.s1,1);
      const bn=brk?null:zfBelagStreifenFuer(zfHK((q.k-w.EXT)/w.L,0,1)), u0=brk?(q.s-SB0)*PPR:q.s*PPR, u1=brk?(q.s1-SB0)*PPR:q.s1*PPR, pat=brk?patB:(bn&&belagPat(bn))||patR, T0=[u0,0], T1=[u0,ZH], T2=[u1,0], T3=[u1,ZH];
      const Pq=[scr(...a0),scr(...a1),scr(...b0),scr(...b1)], dA=schattenAlpha([a0,a1,b0],ZFS_K_WEG), dB=schattenAlpha([a1,b1,b0],ZFS_K_WEG);   // Szene 19.12.: auf dem Weg lesen sich Neigungen staerker (K 6 statt 9; ebener Weg bleibt unveraendert)
      if(brk)brueckenSeite.push({a0,a1,b0,b1});
      dreieck(rg,pat,[Pq[0],Pq[1],Pq[2]],[T0,T1,T2],0.8); tonung(shr,[Pq[0],Pq[1],Pq[2]],dA,(a0[2]+a1[2]+b0[2])/3);
      dreieck(rg,pat,[Pq[1],Pq[3],Pq[2]],[T1,T3,T2],0.8); tonung(shr,[Pq[1],Pq[3],Pq[2]],dB,(a1[2]+b1[2]+b0[2])/3);
      zfRTiefeDreieck(TR,AW,AH,[Pq[0],Pq[1],Pq[2]],[a0[0]+a0[1],a1[0]+a1[1],b0[0]+b0[1]]); zfRTiefeDreieck(TR,AW,AH,[Pq[1],Pq[3],Pq[2]],[a1[0]+a1[1],b1[0]+b1[1],b0[0]+b0[1]]);
      dreieck(mg,patM,[Pq[0],Pq[1],Pq[2]],[[0,0],[0,ZH],[2,0]],0.8); dreieck(mg,patM,[Pq[1],Pq[3],Pq[2]],[[0,ZH],[2,ZH],[2,0]],0.8);
    }
    schattenAnwenden(rg,SHR);
    zfHWegStufen(rg,quads,rv,scr,SB0,SB1);   // Szene 19.12.: Hoehenstufen quer ueber den Weg (eine je Meter Hoehe), damit auch kleine Anstiege und Abfahrten als solche lesbar sind
    const RD=rg.getImageData(0,0,AW,AH), MD=mg.getImageData(0,0,AW,AH), rp=RD.data, mp=MD.data;      // Rand mit Rauschen ausfressen
    for(let y=0;y<AH;y++)for(let x=0;x<AW;x++){ const o=(y*AW+x)*4; if(rp[o+3]===0)continue;
      const e=mp[o]/255, nh=zfHRausch(x,y,3,61+SV)*0.5+zfHRausch(x,y,8,62+SV)*0.5, nl=zfHRausch(x,y,38,63+SV), thr=1.04-0.09*nh-0.17*zfHGl(0.55,0.78,nl);
      if(e>thr)rp[o+3]=0; else if(e>thr-0.05){ rp[o]*=0.62; rp[o+1]*=0.58; rp[o+2]*=0.55; } }
    rg.putImageData(RD,0,0);
    zfAbsAtlasMalen(rg,w,scr,rv,AW,AH,zfHLeinwand);   // S2 (61-13): Untergrund (Schnee, Eis) als Einfaerbung des gemalten Weges plus Flecken; NACH Schatten und Rand (PM 15.12.: die Schatten-Dreiecke zeichneten feine Streifen in den Schnee)
    g.setTransform(1,0,0,1,0,0);
    for(const q of brueckenSeite){ const hin=q.a1[0]+q.a1[1]>q.a0[0]+q.a0[1], n0=hin?q.a1:q.a0, n1=hin?q.b1:q.b0, p0=scr(...n0), p1=scr(...n1), H_=14;
      g.fillStyle=gb.steg[0]; g.beginPath(); g.moveTo(p0[0],p0[1]); g.lineTo(p1[0],p1[1]); g.lineTo(p1[0],p1[1]+H_); g.lineTo(p0[0],p0[1]+H_); g.closePath(); g.fill();
      g.fillStyle="rgba(0,0,0,.35)"; g.fill(); g.strokeStyle="rgba(20,10,8,.8)"; g.lineWidth=1; g.stroke(); }
    g.drawImage(RL,0,0);
    zfRZonenpfeile(g,w,scr);
    if(zfRfAn())zfHZielLinien(g,w,scr);   // 61-12 (R3): karierte Linie auf dem Boden an Start und Ziel (nur Rundfahrt, nur Bild)
    { // Gelaende vor dem Weg verdeckt ihn (61-10); aus Weg und Gelaende wird das Tiefenbild fuer Figuren und Requisiten
      const AD0=g.getImageData(0,0,AW,AH), ad=AD0.data, t0=T0.data, mgn=Math.round(ZFR_RAND*ZFR_TIEFE_F*0.7);
      for(let p=0,o=0;p<AW*AH;p++,o+=4){ const r=TR[p]; if(r===0)continue; if(TF[p]>r+mgn){ ad[o]=t0[o]; ad[o+1]=t0[o+1]; ad[o+2]=t0[o+2]; ad[o+3]=t0[o+3]; } else if(r>TF[p])TF[p]=r; }
      g.putImageData(AD0,0,0);
    }
    for(const q of brueckenSeite){ for(const sgn of [0,1]){ const e0=sgn?q.a1:q.a0, e1=sgn?q.b1:q.b0, p0=scr(...e0), p1=scr(...e1), Hh_=9;
      g.save(); g.beginPath(); g.moveTo(p0[0],p0[1]); g.lineTo(p1[0],p1[1]+0.5); g.lineTo(p1[0],p1[1]-Hh_); g.lineTo(p0[0],p0[1]-Hh_); g.closePath(); g.clip(); g.fillStyle=gb.steg[1]; g.fillRect(0,0,AW,AH); g.restore();
      g.strokeStyle=gb.steg[2]; g.lineWidth=1.5; g.beginPath(); g.moveTo(p0[0],p0[1]-Hh_); g.lineTo(p1[0],p1[1]-Hh_); g.stroke();
      g.strokeStyle="rgba(10,4,4,.9)"; g.lineWidth=1; g.beginPath(); g.moveTo(p0[0],p0[1]); g.lineTo(p1[0],p1[1]); g.stroke(); } }
    // Geroell am Rand
    const RR=zfHMul(404+SV), farben=gb.geroell;
    for(let i=0;i<2400;i++){
      const s=RR()*w.len, sgn=RR()<0.5?-1:1, off=zfHHalbBreite(s)+0.12+Math.pow(RR(),2.2)*2.4, p=w.stelle(s,sgn*off);
      if(p.gx<1||p.gy<1||p.gx>WB-1||p.gy>HB-1)continue; if(zfHSamp(D,D.gk,p.gx,p.gy)>0.05||zfHSamp(D,D.lk,p.gx,p.gy)>0.05)continue;
      const sc=scr(p.gx,p.gy,hD(p.gx,p.gy)), sz=RR()<0.2?3:RR()<0.5?2:1, x=Math.round(sc[0]), y=Math.round(sc[1]);
      g.fillStyle="rgba(0,0,0,.45)"; g.fillRect(x-sz,y+1,sz*2+1,1);
      g.fillStyle=farben[Math.floor(RR()*4)]; g.fillRect(x-sz,y-sz+1,sz*2,sz); g.fillStyle=gb.geroellLicht; g.fillRect(x-sz,y-sz+1,Math.max(1,sz-1),1);
    }
    // Glueh-Schichten: die Gefahr fliesst bzw. schimmert (zwei Rauschphasen, ueberblendet; Lava glueht, Sumpf glimmt gruen, Gletscherwasser schimmert kalt, Treibsand nicht)
    if(!gb.gluehen)return {atl,GA:null,GB:null};
    const AD=g.getImageData(0,0,AW,AH), ap=AD.data, GA=zfHLeinwand(AW,AH,false), GB=zfHLeinwand(AW,AH,false), ga=GA.getContext("2d"), gbc=GB.getContext("2d");
    const da=ga.createImageData(AW,AH), db=gbc.createImageData(AW,AH), art=gb.gluehen;
    const glut=(r,gr,b)=>art==="lava"?!(r<175||r-b<110||gr<38||gr>205||b>110):art==="gruen"?(gr>130&&gr-r>45&&gr-b>35):(b>150&&b-r>50&&r<150);
    for(let y=0;y<AH;y++)for(let x=0;x<AW;x++){ const o=(y*AW+x)*4, r=ap[o], gr=ap[o+1], b=ap[o+2];
      if(ap[o+3]<200||!glut(r,gr,b))continue;
      if(zfHRausch(x,y,46,71+SV)>0.42){ da.data[o]=r; da.data[o+1]=gr; da.data[o+2]=b; da.data[o+3]=255; }
      if(zfHRausch(x,y,46,72+SV)>0.42){ db.data[o]=r; db.data[o+1]=gr; db.data[o+2]=b; db.data[o+3]=255; } }
    ga.putImageData(da,0,0); gbc.putImageData(db,0,0);
    return {atl,GA,GB,tiefe:TF};
  }
  // Atlas (oder eine Glueh-Schicht) ins Bild: Atlas-Punkt (X,Y) liegt bei ox+T*((X-AX0)/48-cx), oy+T*((Y-AY0)/48-cy); nur der sichtbare Teil
  // KARIERTE LINIE (Koordinator 14.12.): am Start und am Ziel quer ueber die Strasse zwei Reihen weisse und schwarze Felder, mit der Strasse mitgebogen und in der Hoehe der Strasse.
  // Nur Bild, im Atlas gemalt (unter allen Figuren und Requisiten); die Linie liegt auf s = EXT (Start) und s = EXT+L (Ziel), wie wp(0,0) und wp(1,0).
  function zfHZielLinien(g,w,scr){
    const FELD=0.55, REIHEN=2;
    const pkt=(s,q)=>{ const p=w.stelle(s,q), f=zfHK(s,0,w.len)/w.SCHRITT, k=Math.min(w.n-2,Math.floor(f)); return scr(p.gx,p.gy,zfHL(w.rhPx[k],w.rhPx[k+1],f-k)); };
    for(const s0 of [w.EXT, w.EXT+w.L]){
      const hw=Math.max(1,zfHHalbBreite(s0)-0.1), nq=Math.max(2,Math.round(2*hw/FELD)), dq=2*hw/nq, sA=s0-FELD*REIHEN/2;
      for(let r=0;r<REIHEN;r++)for(let c=0;c<nq;c++){
        const sa=sA+r*FELD, sb=sa+FELD, qa=-hw+c*dq, qb=qa+dq;
        const P1=pkt(sa,qa), P2=pkt(sa,qb), P3=pkt(sb,qb), P4=pkt(sb,qa);
        g.fillStyle=(r+c)%2?"rgba(18,18,20,0.92)":"rgba(244,244,240,0.94)"; g.beginPath(); g.moveTo(P1[0],P1[1]); g.lineTo(P2[0],P2[1]); g.lineTo(P3[0],P3[1]); g.lineTo(P4[0],P4[1]); g.closePath(); g.fill();
      }
    }
  }
  function zfHAtlasZeichnen(w,bild){
    const f=zfIsoF, T=f.T, z=T/48;
    const dx0=Math.round(f.ox+T*((0-w.AX0)/48-f.cx)), dy0=Math.round(f.oy+T*((0-w.AY0)/48-f.cy));
    const sx0=Math.max(0,Math.floor(-dx0/z)), sy0=Math.max(0,Math.floor(-dy0/z)), sx1=Math.min(w.AW,Math.ceil((W-dx0)/z)), sy1=Math.min(w.AH,Math.ceil((H-dy0)/z));
    if(sx1<=sx0||sy1<=sy0)return;
    ctx.drawImage(bild,sx0,sy0,sx1-sx0,sy1-sy0,dx0+sx0*z,dy0+sy0*z,(sx1-sx0)*z,(sy1-sy0)*z);
  }
  // Vollbild-Verlaeufe (Himmel, Horizont-Auslauf, Dunst, Vignette) aendern sich nur mit Gebiet und Leinwandgroesse:
  // einmal in eine Zwischenflaeche zeichnen, danach nur noch kopieren (16.12., Bildrate; Optik und Wertung gleich).
  const zfHVerlaufKarten=new Map();
  function zfHVerlaufKarte(name,gc,w,h,zeichne){
    let c=zfHVerlaufKarten.get(name);
    if(!c||c._gc!==gc||c.width!==w||c.height!==h){
      c=document.createElement("canvas"); c.width=w; c.height=h; c._gc=gc;
      const g=c.getContext("2d"); if(g)zeichne(g,w,h);
      zfHVerlaufKarten.set(name,c);
    }
    return c;
  }
  function zfHHimmel(){
    const T=zfIsoF.T, gc=zfHGb(zfIsoF.welt.welt);
    ctx.drawImage(zfHVerlaufKarte("himmel",gc,W,H,(g,w,h)=>{
      const v=g.createLinearGradient(0,0,0,h); v.addColorStop(0,gc.himmel[0]); v.addColorStop(0.55,gc.himmel[1]); v.addColorStop(1,gc.himmel[2]);
      g.fillStyle=v; g.fillRect(0,0,w,h);
    }),0,0);
    const hz=zfHBild("w_horizont"); if(!hz)return;
    const sc=Math.max(1,Math.round(H*0.34/hz.naturalHeight)), bw=hz.naturalWidth*sc, par=-(zfIsoF.cx*T*0.12), im=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=false;
    for(let x=((par%bw)+bw)%bw-bw;x<W;x+=bw)ctx.drawImage(hz,Math.round(x),0,bw+1,hz.naturalHeight*sc);
    const y0=hz.naturalHeight*sc*0.7, h0=hz.naturalHeight*sc*0.3+90;
    // Auslauf des Horizonts: ein Streifen (Hoehe haengt nur an der Bildhoehe des Horizonts und der Leinwand)
    const aus=zfHVerlaufKarte("horizontAuslauf"+Math.round(hz.naturalHeight*sc),gc,W,Math.max(1,Math.ceil(y0+h0)),(g,w,h)=>{
      const v=g.createLinearGradient(0,y0,0,hz.naturalHeight*sc+80); v.addColorStop(0,"rgba("+gc.fade+",0)"); v.addColorStop(1,"rgba("+gc.fade+",1)");
      g.fillStyle=v; g.fillRect(0,y0,w,h0);
    });
    ctx.drawImage(aus,0,0); ctx.imageSmoothingEnabled=im;
  }
  // Der Boden einer gemalten Welt: Himmel, Horizont, Atlas, Gluehen; ohne Atlas (Bilder laden noch / fehlen) ein Platzhalter (Weg als Band)
  function zfHBoden(w){
    zfIsoKameraEinrichten();
    zfIsoF=Object.assign(zfIsoRahmen(),{welt:w,pal:zfIsoPalette(),zeiger:0}); zfRZuruecksetzen();
    ctx.save();
    zfHHimmel();
    const T=zfIsoF.T;
    if(zfHAtlasPruefen(w)){
      if(running)zfRfVorladenRest();   // LADER (18.12.): steht die Welt der ersten Etappe und laeuft das Rennen, laden die Gebiete der uebrigen Etappen im Hintergrund (61-12)
      const im=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=T<48;
      zfHAtlasZeichnen(w,w.atlas.atl);
      if(w.atlas.GA){
        const gc=zfHGb(w.welt), t=jetztMs()/1000, wv=0.5+0.5*Math.sin(t*1.05), fl=gc.gluehStaerke+0.06*Math.sin(t*3.1)*(gc.gluehStaerke/0.42);
        ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=fl*wv; zfHAtlasZeichnen(w,w.atlas.GA); ctx.globalAlpha=fl*(1-wv); zfHAtlasZeichnen(w,w.atlas.GB);
        ctx.globalAlpha=1; ctx.globalCompositeOperation="source-over";
      }
      ctx.imageSmoothingEnabled=im;
    }else{
      ctx.fillStyle=zfHGb(w.welt).grund; ctx.beginPath();
      const a=KERN_ANSICHTEN.raute; let p;
      p=zfIsoBild(0,0,0); ctx.moveTo(p[0],p[1]); p=zfIsoBild(w.WB,0,0); ctx.lineTo(p[0],p[1]); p=zfIsoBild(w.WB,w.HB,0); ctx.lineTo(p[0],p[1]); p=zfIsoBild(0,w.HB,0); ctx.lineTo(p[0],p[1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#6a5f55"; ctx.lineWidth=Math.max(6,T*0.55*1.4); ctx.lineJoin="round"; ctx.lineCap="round"; ctx.beginPath();
      for(let k=0;k<w.n;k+=4){ const q=zfIsoBild(w.rx[k],w.ry[k],w.rh[k]); k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]); } ctx.stroke();
    }
    ctx.restore();
    zfIsoSicht=[]; zfIsoMarken=[];
  }
  // Ein Prop aus der Szene (Bild mit Fusspunkt, Massstab = Zoom * sc); true, wenn gezeichnet
  function zfHPropZeichnen(s,p){
    const wid=zfIsoF.welt.welt, im=zfHBild(s.name,wid); if(!im)return;
    const gb=zfHGb(wid), fu=gb.fuss[s.name]||[im.naturalWidth/2,im.naturalHeight-2], z=zfIsoF.T/48*s.sc, imS=ctx.imageSmoothingEnabled;
    if(s.pf){   // Pfostenpaar (zfHTorPaar): ein Pfosten aus dem Frontal-Bild, Fusspunkt auf p
      const P=s.pf, kz=P.k*z, rx=P.r[0], ry=P.r[1], rw=P.r[2], rh=P.r[3], ex=(P.ex||0)*z, x0=Math.round(p[0]-(P.fu[0]-rx)*kz), bw=Math.round(rw*kz), y0=Math.round(p[1]-(P.fu[1]-ry)*kz-ex), bh=Math.round(rh*kz+ex);
      ctx.imageSmoothingEnabled=kz<1;
      if(ex>1){   // Kopf (obere 55 % bis Fussmarke) unveraendert, der Schaft darunter wird gestreckt
        const sp=Math.round((P.fu[1]-ry)*0.55), kh=Math.round(sp*kz);
        ctx.drawImage(im,rx,ry,rw,sp,x0,y0,bw,kh);
        ctx.drawImage(im,rx,ry+sp,rw,rh-sp,x0,y0+kh,bw,bh-kh);
      }else ctx.drawImage(im,rx,ry,rw,rh,x0,y0,bw,bh);
      ctx.imageSmoothingEnabled=imS;
      if(s.key!=null)zfRVerdeckung(s.key,x0,y0,x0+bw,y0+bh);
      return;
    }
    if(s.pb){   // Balken und Tuch zwischen den Pfosten (gezeichnet): Ansatzhoehe je Pfosten, Tuch haengt in der Mitte
      const B=s.pb, kz=B.k*z, qa=zfIsoBild(B.a[0],B.a[1],B.a[2]), qb=zfIsoBild(B.b[0],B.b[1],B.b[2]), ax=qa[0], ay=qa[1]-B.ha*kz-(B.ea||0)*z, bx=qb[0], by=qb[1]-B.hb*kz-(B.eb||0)*z, th=Math.max(3,B.t*kz);
      ctx.save();
      ctx.fillStyle=B.dunkel; ctx.beginPath(); ctx.moveTo(ax,ay-th/2); ctx.lineTo(bx,by-th/2); ctx.lineTo(bx,by+th/2); ctx.lineTo(ax,ay+th/2); ctx.closePath(); ctx.fill();
      ctx.fillStyle=B.hell; ctx.beginPath(); ctx.moveTo(ax,ay-th/2); ctx.lineTo(bx,by-th/2); ctx.lineTo(bx,by-th*0.1); ctx.lineTo(ax,ay-th*0.1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="rgba(8,8,10,.7)"; ctx.lineWidth=Math.max(1,kz*0.9); ctx.beginPath(); ctx.moveTo(ax,ay-th/2); ctx.lineTo(bx,by-th/2); ctx.moveTo(ax,ay+th/2); ctx.lineTo(bx,by+th/2); ctx.stroke();
      const mx=(ax+bx)/2, my=(ay+by)/2+th/2, cw=B.tw*kz, cd=B.td*kz;
      ctx.fillStyle=B.tuch; ctx.beginPath(); ctx.moveTo(mx-cw/2,my); ctx.lineTo(mx+cw/2,my); ctx.lineTo(mx+cw/2,my+cd*0.85); ctx.lineTo(mx+cw/6,my+cd); ctx.lineTo(mx,my+cd*0.8); ctx.lineTo(mx-cw/6,my+cd); ctx.lineTo(mx-cw/2,my+cd*0.85); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      if(s.key!=null)zfRVerdeckung(s.key,Math.min(ax,bx)-cw,Math.min(ay,by)-th,Math.max(ax,bx)+cw,Math.max(ay,by)+cd+th*2);
      return;
    }
    if(s.ta){   // Tor nach Wegrichtung (zfHTorWahl): Fusspunkt-Mitte liegt auf p, Bild uniform skaliert, gespiegelt und geschert, Pfosten bleiben senkrecht
      const ta=s.ta, iw=im.naturalWidth, ih=im.naturalHeight;
      ctx.save(); ctx.translate(Math.round(p[0]),Math.round(p[1])); ctx.transform(ta[0]*z,ta[1]*z,0,ta[2]*z,0,0); ctx.imageSmoothingEnabled=Math.min(Math.abs(ta[0]),ta[2])*z<1;
      ctx.drawImage(im,-fu[0],-fu[1]); ctx.restore();
      if(s.key!=null){ const xs=[], ys=[]; for(const [cx,cy] of [[-fu[0],-fu[1]],[iw-fu[0],-fu[1]],[-fu[0],ih-fu[1]],[iw-fu[0],ih-fu[1]]]){ xs.push(p[0]+z*ta[0]*cx); ys.push(p[1]+z*(ta[1]*cx+ta[2]*cy)); } zfRVerdeckung(s.key,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)); }
      return;
    }
    ctx.imageSmoothingEnabled=z<1;
    const bx=Math.round(p[0]-fu[0]*z), by=Math.round(p[1]-fu[1]*z), bw=Math.round(im.naturalWidth*z), bh=Math.round(im.naturalHeight*z);
    // eingebettetes Requisit: weicher Schatten mit seiner Mitte auf dem Fusspunkt, VOR dem Teil (Sockel-Look entfaellt)
    let ux0=bx, uy0=by, ux1=bx+bw, uy1=by+bh;
    const sch=gb.req&&gb.req.schAnker[s.name]?zfHBild(s.name+"_s",wid):null;
    if(sch){
      const ma=gb.req.schAnker[s.name], sw=Math.round(sch.naturalWidth*z), sh=Math.round(sch.naturalHeight*z), sy=Math.round(p[1]-ma[1]*z), sx=s.spiegel?Math.round(p[0]-(sch.naturalWidth-ma[0])*z):Math.round(p[0]-ma[0]*z);
      if(s.spiegel){ ctx.save(); ctx.translate(Math.round(p[0]),0); ctx.scale(-1,1); ctx.drawImage(sch,Math.round(-ma[0]*z),sy,sw,sh); ctx.restore(); }
      else ctx.drawImage(sch,sx,sy,sw,sh);
      ux0=Math.min(ux0,sx); uy0=Math.min(uy0,sy); ux1=Math.max(ux1,sx+sw); uy1=Math.max(uy1,sy+sh);
    }
    if(s.spiegel){ ctx.save(); ctx.translate(Math.round(p[0]),0); ctx.scale(-1,1); ctx.drawImage(im,Math.round(-fu[0]*z),by,bw,bh); ctx.restore(); }
    else ctx.drawImage(im,bx,by,bw,bh);
    ctx.imageSmoothingEnabled=imS;
    if(s.key!=null){ if(sch)zfRVerdeckung(s.key,ux0,uy0,ux1,uy1); zfRVerdeckung(s.key,bx,by,bx+bw,by+bh); }   // hinter einem Hang: das Gelaende davor zudecken (61-10), Schatten und Teil
  }
  // Nach der Szene: Lichtschein der Feuer (additiv), Funken und Asche, Glutdunst oben, dunkler Rand
  function zfHEffekte(w){
    const f=zfIsoF, T=f.T, t=jetztMs()/1000, gc=zfHGb(w.welt), LT=gc.lichtTon, ef=gc.effekt;
    ctx.save(); ctx.globalCompositeOperation="lighter";
    for(const s of w.szene){
      if(s.k!=="bild")continue; const L=gc.licht[s.name]; if(!L)continue;
      const p=zfIsoBild(s.gx,s.gy,s.h), z=T/48*s.sc, sx=p[0], sy=p[1]+L[1]*z*0.9;
      if(sx<-200||sx>W+200||sy<-200||sy>H+200)continue;
      const R=L[2]*z*(s.name===gc.tor?0.9:0.8), fl=0.2+0.07*Math.sin(t*9+s.gx*3)+0.05*Math.sin(t*13+s.gy*5);
      const g=ctx.createRadialGradient(sx+L[0]*z,sy,2,sx+L[0]*z,sy+R*0.2,R);
      g.addColorStop(0,"rgba("+LT[0]+","+fl.toFixed(3)+")"); g.addColorStop(0.45,"rgba("+LT[1]+","+(fl*0.4).toFixed(3)+")"); g.addColorStop(1,"rgba("+LT[2]+",0)");
      ctx.fillStyle=g; ctx.fillRect(sx-R,sy-R,2*R,2*R+R*0.4);
    }
    ctx.restore();
    if(!zfHFunken){ const r=zfHMul(11); zfHFunken=[]; for(let i=0;i<120;i++)zfHFunken.push({x:r(),y:r(),v:0.03+r()*0.09,s:1+Math.floor(r()*2.4),p:r()*6,asche:r()<0.4,w:r()}); }
    ctx.save();
    for(const e of zfHFunken){
      if(ef==="funken"){
        const dir=e.asche?-0.4:1, y=((e.y-t*e.v*dir)%1+1)%1, x=((e.x+Math.sin(t*0.6+e.p)*0.03+(e.asche?t*0.012:0))%1+1)%1;
        if(e.asche){ ctx.globalCompositeOperation="source-over"; ctx.globalAlpha=0.28+0.2*Math.abs(Math.sin(t*0.8+e.p)); ctx.fillStyle="#9c8f88"; }
        else { ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=0.35+0.5*Math.abs(Math.sin(t*5+e.p)); ctx.fillStyle=e.w>0.5?"#ffb347":"#ff6a1f"; }
        ctx.fillRect(Math.round(x*W),Math.round(y*H),e.s,e.s);
      }else if(ef==="schnee"){
        // Schneefall: langsam nach unten, leicht schaukelnd
        const y=((e.y+t*e.v*0.8)%1+1)%1, x=((e.x+Math.sin(t*0.7+e.p)*0.035+t*0.006)%1+1)%1;
        ctx.globalCompositeOperation="source-over"; ctx.globalAlpha=0.45+0.35*Math.abs(Math.sin(t*1.3+e.p)); ctx.fillStyle=e.w>0.5?"#ffffff":"#cfe8ff";
        ctx.fillRect(Math.round(x*W),Math.round(y*H),e.s,e.s);
      }else if(ef==="sand"){
        // Wehender Sand: kurze waagerechte Striche, vom Wind getrieben
        const x=((e.x+t*e.v*2.4)%1+1)%1, y=((e.y+Math.sin(t*0.9+e.p)*0.008)%1+1)%1;
        ctx.globalCompositeOperation="source-over"; ctx.globalAlpha=0.16+0.2*Math.abs(Math.sin(t*1.1+e.p)); ctx.fillStyle=e.w>0.5?"#f0d6a0":"#d8b070";
        ctx.fillRect(Math.round(x*W),Math.round(y*H),e.s*3,1);
      }else if(ef==="irrlicht"){
        // Irrlichter und Gluehwuermchen: wandern langsam, flackern, nur in der unteren Bildhaelfte
        if(e.asche)continue;
        const x=((e.x+Math.sin(t*0.3+e.p)*0.05)%1+1)%1, y=0.3+0.7*((e.y*0.6+Math.cos(t*0.37+e.p)*0.04+1)%1);
        ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=0.25+0.6*Math.abs(Math.sin(t*2.2+e.p*3)); ctx.fillStyle=e.w>0.5?"#d6ff7a":"#7dffb0";
        ctx.fillRect(Math.round(x*W),Math.round(y*H),e.s+1,e.s+1);
      }
    }
    ctx.restore();
    // Glutdunst oben und dunkler Rand: je Gebiet und Leinwandgroesse nur einmal gezeichnet (ein Bild mit beiden Schichten)
    ctx.drawImage(zfHVerlaufKarte("dunstVignette",gc,W,H,(g,w,h)=>{
      const gn=g.createLinearGradient(0,0,0,h*0.55); gn.addColorStop(0,"rgba("+gc.dunst[0]+",.5)"); gn.addColorStop(0.5,"rgba("+gc.dunst[1]+",.2)"); gn.addColorStop(1,"rgba("+gc.dunst[2]+",0)");
      g.fillStyle=gn; g.fillRect(0,0,w,h*0.55);
      const vg=g.createRadialGradient(w*0.5,h*0.5,Math.min(w,h)*0.35,w*0.5,h*0.5,Math.max(w,h)*0.75); vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,"+gc.vig+")");
      g.fillStyle=vg; g.fillRect(0,0,w,h);
    }),0,0);
  }
  // Mini-Karte: der Atlas verkleinert (statt der Kachelmalerei der Standardwelt)
  function zfHKarteBild(w,X,Y,bb,bh,MT){
    if(!w.atlas)return false;
    const im=ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled=true;
    ctx.drawImage(w.atlas.atl,0,w.AY0-1.6*48-(w.zMax>0?w.zMax:0),w.AW,bh/MT*48,X,Y,bb,bh);   // 61-10: die Karte beginnt ueber dem hoechsten Gipfel
    ctx.imageSmoothingEnabled=im; return true;
  }
  // Vorladen beim Neustart des Rennens (aus zfIsoReset): Welt bauen, Bilder starten, Atlas backen sobald alle Bilder da sind
  function zfHVorladen(){ try{ if(zfIso()){ const w=zfIsoWelt(); if(w.gemalt){ zfHBilderStart(w.welt); zfHBackenPlanen(w.welt); } } }catch(e){ try{ console.warn("Zeitfahren-Welt Vorladen: "+(e&&e.message||e)); }catch{} } }
