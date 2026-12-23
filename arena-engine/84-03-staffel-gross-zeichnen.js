  // ===================================================================================
  // DIE GROSSE STAFFEL (Variante D), SCHEIBE 2: DIE ZEICHNUNG (18.12.).
  // Bau: docs/design/staffel-gross-bau-18-12.md (Abschnitt "Scheibe 2: Zeichnung"), Mockup (Quelle fuer Aussehen und Bildaufbau):
  // public/mockups/staffel-varianten-15-12.html (Reiter D, ?v=D, &karte=1 zeigt die ganze Welt), Motor: 84-02.
  //
  // NUR ANZEIGE. Dieses Modul liest den Zustand des Motors aus 84-02 (S.teams, S.laeufer, S.kurs, S.ereignisse) und zeichnet ihn als
  // 2D-ISOMETRISCHE Arena: 2 bis 20 Teams (heute 16) auf dem Rundkurs in einem Gebiet des Zeitfahr-Baukastens (je Spiel aus der Saat, s. sgzGebietWaehlen), gemalter Boden mit Hoehen, gemalter Weg als Band, Wechselgasse
  // (Flaeche, Pfeile, Querlinien), Start/Ziel-Linie als Schachbrett mit Toren, Zuschauer, Requisiten, Schatten, Stab, Schilder nur fuer
  // Stabtraeger, "n Runde(n) zurueck" an Ueberrundeten, wartende Laeufer in der Gasse ohne Schild. Weder Wertung noch Rechnung: kein rr(),
  // kein Zufall des Spiels (die Kulisse nutzt einen festen Hash), kein neues Feld an Laeufer-/Spielerobjekten (die Anzeige-Erinnerung
  // liegt in `sgz.figuren`, einer Map neben dem Motor). Der Fingerabdruck der Wertung bewegt sich nicht (nichts hier laeuft im Node-Motor,
  // solange `zeigen()` nicht gerufen wird).
  //
  // BILD = WERTUNG: gezeichnet wird genau die Motorposition (u.sg.sAbs, u.sg.d ueber kurs.ortBei = x,y,d des Standes), die Figur schaut
  // in Laufrichtung (Tangente des Kurses ueber dieselbe Raute-Umrechnung wie kurs.richtungBei; acht Richtungen, Figuren ohne Diagonal-
  // Streifen fallen auf die naechste der vier Grundrichtungen zurueck, wie ueberall in der Engine). Wartende stehen in der Gasse und
  // schauen dem Ankommenden entgegen. Ein Kontakt wird nur als Stern gezeigt, wenn der Motor ihn gerechnet hat (und der ist nur bei
  // echter Naehe moeglich, 84-02 SG.kontaktM = 1,4 m).
  //
  // ENTWICKLER-HAKEN (die Anschluss-Scheibe haengt es spaeter an draw()/step(), s. Doku): window.__arena.staffelGross wird um
  //   zeigen(opt)    startet das Rennen im Zeichner (eigene Leinwand ueber der Seite, eigene requestAnimationFrame-Schleife, Motorschritte
  //                  mit fester Schrittweite 1/60, Abspieltempo natuerlich); liefert ein Versprechen, das nach dem ersten Bild erfuellt ist
  //   anhalten()     stoppt, entfernt die Leinwand und stellt den Spielzustand (place, persOf, FORMKARTE, Motor) wieder her
  //   vor(sek)       fahre das Rennen ohne Wartezeit um `sek` Sekunden vor (Motor und Kamera in festen Schritten), zeichnet danach ein Bild
  //   bild()         zeichnet ein Bild jetzt
  //   kamera         {karte(an), zoom(z), folge(), sofort()}: Kartenmodus (ganzer Kurs) oder Spitzengruppe; keine Spruenge, ausser sofort()
  //   sichtSpur()    Daten fuer SichtSpur (lib/battle/sicht-waechter.ts), s. staffelGrossSichtSpur()
  //   sichtLauf(opt) ein ganzes Rennen ohne Leinwand mit der Regie-Kamera der Arena und liefert die Spur (Sicht-Waechter, Node-Motor), s. sgzSichtLauf
  //   fps()          Messwerte der Bildzeit (Zeit je Bild im Zeichner, Abstand der Bilder)
  //   zustand()      der Motorzustand S (nur Lesen)
  // erweitert. Die Eigenschaft bleibt NICHT aufzaehlbar (Object.keys(window.__arena) und die Schluessel-Fixture bleiben gleich).
  //
  // KAMERA (einfach, die Regie kommt in Scheibe 3): folgt der Spitzengruppe (der Fuehrende und alle, die auf dem Kurs hoechstens
  // SGZ.gruppeM von ihm entfernt laufen, dazu die Wartenden der Teams im Wechsel); der Zoom richtet sich nach der Streuung dieser Gruppe;
  // Weich-Filter statt Spruenge; der Fuehrende wird immer im Bild gehalten. Kartenmodus: der ganze Kurs.
  //
  // LEISTUNG: der Boden (Boden, Weg, Markierungen, Licht, Hoehenrelief) wird EINMAL in eine Zwischenflaeche (Atlas) gemalt und je Bild
  // nur der sichtbare Ausschnitt kopiert; je Bild nur Bewegtes (Requisiten im Ausschnitt, Figuren, Schilder). Schrift wird je Bild einmal
  // gesetzt, Textbreiten stehen im Zwischenspeicher, kein shadowBlur, keine Verlaeufe je Figur.
  //
  // FIGUREN: nur vorhandene Bilder (pixelFigurLaden, zeichnePixelFigur, 11-01); fehlt einer Figur das Bild ganz, steht ein Platzhalter
  // (Teamfarbe, Ellipse und Kopf). Figuren ohne Diagonalen (z. B. Glockenfresser) laufen mit den vier Grundrichtungen, ohne
  // tod-Streifen (Brontar) ist das hier egal (kein Sturz, kein Tod in der Staffel). Teamfarbe und Kennzeichen wie im Mockup (Ring am
  // Boden, Schild ueber dem Stabtraeger).
  // ===================================================================================
  const SGZ=Object.freeze({
    HALB:24, PPT:20, NX:98, NY:78, versatz:Object.freeze([6,8]), saat:53, dichte:440, hMax:20, bodenK:640,
    // Figur: G (Massstab der Engine-Figur, Koerper 52 Punkte hoch bei G=1) je Zoom; Gang: Meter je Zyklus (17 Bilder; Mockup 5,6 Bilder je Meter)
    figG:1.06, schritt:3.04,
    // Start/Ziel-Tor: Anteil der Gassenbreite (0,6 = Pfeiler innerhalb der Gasse, Wartende am Rand bleiben frei; PM-Sichtung 18.12.: volle Breite war zu wuchtig)
    torMass:0.6,
    // Kamera (Zoom in Bildpunkten je Iso-Einheit, bei 1080 Zeilen Hoehe; skaliert mit der Hoehe)
    zMin:0.95, zMax:2.1, gruppeM:18, tauPos:0.5, tauZoomEin:1.2, tauZoomAus:0.55, kamDt:1/30,
    // Kontakt-Fokus: schneller, weicher Schwenk zu einem Kontakt ausserhalb des Bildes, danach zurueck zur Spitzengruppe
    fokusS:2.6, tauFokus:0.16,
    // Messbild der SichtSpur (s Rechenzeit)
    spurDt:0.05
  });
  const SGZ_PROPS=Object.freeze([["baum_a",.2],["baum_b",.2],["busch",.18],["pflanze",.14],["fels_klein",.12],["fels_spitz",.08],["gruppe_felsen",.03],["spez_a",.03],["spez_b",.02]]);
  const SGZ_REQ=Object.freeze(["baum_a","baum_b","busch","pflanze","fels_klein","fels_spitz","gruppe_felsen","spez_a","spez_b","zuschauer","bergwertung","gipfel"]);
  // Teamfarben wie im Mockup (TEAMS) plus vier weitere fuer bis zu 20 Teams, Reihenfolge = Team-Index. Bei Farben, die einander zu aehnlich sind (z. B. zwei Vereine in Rot), kommt ein zweites Merkmal dazu (sgzMerkmale: 1 gestreift/gestrichelt, 2 Halbfarbe/gepunktet).
  const SGZ_FARBEN=Object.freeze(["#F2A03D","#45B0C9","#E5564B","#B58AF2","#F0D04A","#8FA3BF","#C97B4A","#4FD0B0","#9BD35A","#F4E6C4","#5FBF6A","#F58CC0","#C9D3DE","#7C8CF0","#E87BD9","#A8733F","#A32D45","#2F6BD0","#97A02A","#6B3FA6"]);
  const SGZ_BASIS=(()=>{
    try{ if(typeof PIXEL_FIGUR_SKRIPT_SRC!=="undefined"&&PIXEL_FIGUR_SKRIPT_SRC)return new URL("../sprites/",PIXEL_FIGUR_SKRIPT_SRC).href; }catch(e){}
    return "/sprites/";
  })();

  // ---- Festes Rauschen (Kulisse; kein rr(), kein Math.random: dieselbe Welt sieht immer gleich aus) ---------------------------
  function sgzMul(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let q=Math.imul(a^a>>>15,1|a); q=q+Math.imul(q^q>>>7,61|q)^q; return ((q^q>>>14)>>>0)/4294967296; }; }
  const sgzHash2=(x,y,s)=>{ let h=Math.imul(x*374761393+y*668265263+(s||0)*2147483647,1274126177); h=(h^(h>>>13))>>>0; return (Math.imul(h,1103515245)>>>0)/4294967296; };
  function sgzNoise(x,y,sc,seed){
    const gx=x/sc,gy=y/sc,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    return sgLerp(sgLerp(sgzHash2(ix,iy,seed),sgzHash2(ix+1,iy,seed),u),sgLerp(sgzHash2(ix,iy+1,seed),sgzHash2(ix+1,iy+1,seed),u),v);
  }
  // Hoehe in Bildpunkten an einer Weltstelle (Weltmeter inklusive Versatz)
  // Gelaende-Rundkurs (84-06): mit Stempel kommt das Relief des Kurses (Huegel entlang der Strecke) dazu, das Rauschen ist dann flacher
  const sgzH=(x,y)=>{ const n=(sgzNoise(x,y,9,4)-.5)*16, r=sgz.relief; return r?n*.45+sgzReliefBei(r,x,y):n; };
  function sgzReliefBei(r,x,y){
    const NX=SGZ.NX,NY=SGZ.NY, fx=sgKl(x,0,NX-.001), fy=sgKl(y,0,NY-.001), i=Math.floor(fx), j=Math.floor(fy), u=fx-i, v=fy-j, W=NX+1;
    return sgLerp(sgLerp(r[j*W+i],r[j*W+i+1],u),sgLerp(r[(j+1)*W+i],r[(j+1)*W+i+1],u),v);
  }
  // Relief-Raster (1 m): Hoehe der Strecke an ihren Stellen (Bildpunkte), mit weichem Auslauf ins Gelaende (gewichteter Mittelwert, ueber den Weg hinaus ~10 m)
  function sgzReliefBauen(kurs,G){
    const NX=SGZ.NX,NY=SGZ.NY,OFF=SGZ.versatz,pts=[]; 
    for(let s=0;s<kurs.laenge;s+=2){ const p=kurs.punktBei(s); pts.push([p.x+OFF[0],p.y+OFF[1],G.hoeheM(s)*G.vis,kurs.breiteBei(s)+3.4]); }
    const R=new Float32Array((NX+1)*(NY+1));
    for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
      let sw=0,sh=0;
      for(const q of pts){ const dx=i-q[0],dy=j-q[1],d2=dx*dx+dy*dy,r2=q[3]*q[3]*1.1; if(d2>r2*6)continue; const w=Math.exp(-d2/r2); sw+=w; sh+=w*q[2]; }
      R[j*(NX+1)+i]=sw>1e-6?sh/sw*sgSm(Math.min(1,sw*.9)):0;
    }
    return R;
  }
  // Die eine Umrechnung Welt (Meter, Hoehe in Bildpunkten) -> Iso-Einheiten (wie das Mockup: Raute 2:1)
  const sgzIso=(x,y,z)=>[(x-y)*SGZ.HALB,(x+y)*SGZ.HALB/2-(z||0)];
  const sgzLw=(w,h)=>{ const k=document.createElement("canvas"); k.width=w; k.height=h; return k; };

  // ---- Bilder ------------------------------------------------------------------------------------------------------------------
  const sgzBilder=Object.create(null);
  let sgzOffen=0;
  // Die Bilder liegen je Gebiet unter "<gebiet>:<name>" (ein Spiel im Frostpass, das naechste im Wuestenpfad: kein Mischen der Zwischenspeicher).
  const sgzKey=(k)=>(sgz.gebiet?sgz.gebiet.id:"")+":"+k;
  function sgzLade(key0,pfad){
    const key=sgzKey(key0);
    if(sgzBilder[key])return;
    const im=new Image(); sgzOffen++;
    im.onload=()=>{ sgzOffen--; };
    im.onerror=()=>{ sgzOffen--; im.fehlt=true; };
    im.src=SGZ_BASIS+pfad; sgzBilder[key]=im;
  }
  const sgzB=(k)=>{ const im=sgzBilder[sgzKey(k)]; return im&&im.naturalWidth?im:null; };
  // GEBIET JE SPIEL (18.12.): das Gebiet wird aus der Saat des Rennens gewaehlt, aus dem Baukasten des Zeitfahrens (ZFH_GEBIET, 61-09). Zur Wahl stehen alle Gebiete mit
  // fertig zugeschnittenem Boden und Wegstreifen (boden, c_v1, streifenZ0 = 0; der Hoellenschlund liest seinen Weg aus einem groesseren Bild und bleibt der Zeitfahr-Welt vorbehalten).
  // Ein neues Gebiet im Baukasten laeuft damit ohne Aenderung hier mit. Nur Anzeige: kein rr(), nichts am Motor, nichts an der Wertung.
  function sgzGebietListe(){
    const aus=[]; if(typeof ZFH_GEBIET==="undefined")return aus;
    for(const id of Object.keys(ZFH_GEBIET)){ const g=ZFH_GEBIET[id], b=g&&g.bilder; if(b&&b.boden&&b.c_v1&&!g.streifenZ0)aus.push(id); }
    return aus;
  }
  function sgzGebietWaehlen(saat){
    const liste=sgzGebietListe(); if(!liste.length)return null;
    const id=liste[Math.min(liste.length-1,Math.floor(sgzHash2(normalisiereSaat(saat==null?1:saat)|0,11,5)*liste.length))], g=ZFH_GEBIET[id];
    return {id,b:g.bilder,fuss:g.fuss||{},torBreit:g.torBreit||null};
  }
  function sgzBilderStart(saat){
    sgz.gebiet=sgzGebietWaehlen(saat); const G=sgz.gebiet; if(!G)return;
    sgzLade("boden",G.b.boden); sgzLade("weg",G.b.c_v1);
    for(const n of SGZ_REQ){ if(!G.b["r_"+n])continue; sgzLade("r_"+n,G.b["r_"+n]); if(G.b["r_"+n+"_s"])sgzLade("r_"+n+"_schatten",G.b["r_"+n+"_s"]); }
    if(G.torBreit&&G.b[G.torBreit])sgzLade("tor8",G.b[G.torBreit]);
  }

  // Texturdreieck (wie im Mockup und der Rundfahrt): bildet ein Dreieck der Textur affin auf ein Dreieck im Bild ab, `exp` Punkte Rand gegen Fugen.
  function sgzDreieck(g,pat,P,T,exp){
    const du1=T[1][0]-T[0][0],dv1=T[1][1]-T[0][1],du2=T[2][0]-T[0][0],dv2=T[2][1]-T[0][1],det=du1*dv2-du2*dv1; if(Math.abs(det)<1e-6)return;
    const X1=P[1][0]-P[0][0],Y1=P[1][1]-P[0][1],X2=P[2][0]-P[0][0],Y2=P[2][1]-P[0][1];
    const a=(X1*dv2-X2*dv1)/det,cc=(X2*du1-X1*du2)/det,b=(Y1*dv2-Y2*dv1)/det,d=(Y2*du1-Y1*du2)/det,e=P[0][0]-a*T[0][0]-cc*T[0][1],f=P[0][1]-b*T[0][0]-d*T[0][1];
    const cu=(T[0][0]+T[1][0]+T[2][0])/3,cv_=(T[0][1]+T[1][1]+T[2][1])/3;
    g.setTransform(a,b,cc,d,e,f); g.fillStyle=pat; g.beginPath();
    for(let k=0;k<3;k++){ const du=T[k][0]-cu,dv=T[k][1]-cv_,l=Math.hypot(du,dv)||1,x=T[k][0]+du/l*exp,y=T[k][1]+dv/l*exp; k?g.lineTo(x,y):g.moveTo(x,y); }
    g.closePath(); g.fill(); g.setTransform(1,0,0,1,0,0);
  }

  // ---- GELAENDE-RUNDKURS MALEN (84-06): Gelaendestreifen neben dem Weg, Belag, Steigungs-Pfeile, Warnstreifen an den Engstellen ----------------
  // Gemalt wird in den flachen Boden VOR Licht und Hoehe (der Atlas projiziert ihn aufs Dreiecksnetz und beleuchtet ihn): nur Anzeige, kein rr(), nichts am Motor.
  function sgzGelaendeMalen(g,kurs,G,rand,rp,rnd,PPT,len){
    const hw=(s)=>kurs.breiteBei(s);
    const pt=(s,d)=>{ const r=rp(s); return [(r.x-r.ty*d)*PPT,(r.y+r.tx*d)*PPT]; };
    const flaeche=(s0,s1,seiteVon,seiteBis,farbe,plusA,plusB)=>{
      g.fillStyle=farbe; g.beginPath();
      for(let s=s0;s<=s1+.01;s+=.5){ const p=pt(s,seiteVon*(hw(s)+(plusA||0))); s===s0?g.moveTo(p[0],p[1]):g.lineTo(p[0],p[1]); }
      for(let s=s1;s>=s0-.01;s-=.5){ const p=pt(s,seiteBis*(hw(s)+(plusB||0))); g.lineTo(p[0],p[1]); }
      g.closePath(); g.fill();
    };
    const punkt=(s,d,w,farbe)=>{ const p=pt(s,d); g.fillStyle=farbe; g.fillRect(p[0]-w*PPT/2,p[1]-w*PPT/2,w*PPT,w*PPT); };
    // 1. Gelaende neben dem Weg (dort ist man deutlich langsamer): dunkler, mit Buschwerk und Geroell
    for(const seite of [-1,1]){
      flaeche(0,len,seite,seite,"rgba(34,26,14,.30)",0,SGG.offBreit);
      for(let s=0;s<len;s+=.45){ const n=1+(rnd()<.5?1:0); for(let k=0;k<n;k++){ const d=seite*(hw(s)+.3+rnd()*(SGG.offBreit-.2)), hell=rnd()<.35; punkt(s+rnd()*.4,d,.1+rnd()*.16,hell?"rgba(150,128,84,.55)":"rgba(18,14,8,.6)"); } }
    }
    // 2. Belag: Farbe, Koernung. Kies hell mit Steinchen, Schlamm dunkel mit Pfuetzen, Sand gelb mit Rippeln.
    for(const q of G.belagAbschn){
      const art=SGG.belag[q.art].name, f=art==="kies"?"rgba(184,178,166,.5)":art==="schlamm"?"rgba(70,44,26,.66)":"rgba(228,192,112,.56)";
      flaeche(q.s0-.8,q.s1+.8,-1,1,f.replace(/\.\d+\)$/,".22)"),-.1,-.1); flaeche(q.s0,q.s1,-1,1,f,-.35,-.35);
      const n=Math.round((q.s1-q.s0)*hw(q.s0)*2*(art==="kies"?9:art==="sand"?5:3));
      for(let k=0;k<n;k++){ const s=q.s0+rnd()*(q.s1-q.s0), d=(rnd()*2-1)*(hw(s)-.4);
        if(art==="kies")punkt(s,d,.08+rnd()*.12,rnd()<.5?"rgba(236,232,220,.8)":"rgba(70,66,60,.75)");
        else if(art==="sand"){ const p=pt(s,d); g.strokeStyle="rgba(150,112,52,.5)"; g.lineWidth=.07*PPT; g.beginPath(); g.moveTo(p[0],p[1]); g.lineTo(p[0]+.5*PPT,p[1]+(rnd()-.5)*.2*PPT); g.stroke(); }
        else { const p=pt(s,d), rx=(.25+rnd()*.5)*PPT; g.fillStyle="rgba(24,14,8,.5)"; g.beginPath(); g.ellipse(p[0],p[1],rx,rx*.55,0,0,6.3); g.fill(); g.fillStyle="rgba(160,132,104,.4)"; g.beginPath(); g.ellipse(p[0]-rx*.2,p[1]-rx*.15,rx*.45,rx*.2,0,0,6.3); g.fill(); } }
    }
    // 3. Steigung: Pfeile in Laufrichtung, gelb bergauf, blau bergab (Richtung der Hoehe aus dem Profil)
    for(let s=0;s<len;s+=3.4){ const gr=G.steigung(s); if(Math.abs(gr)<.045)continue;
      const farbe=gr>0?"rgba(246,212,92,.8)":"rgba(128,206,255,.7)", n=Math.abs(gr)>.11?3:2;
      for(let k=0;k<n;k++){ const sk=s+k*.9, a=pt(sk-.7,-1.1), b=pt(sk+.45,0), c=pt(sk-.7,1.1); g.strokeStyle=farbe; g.lineWidth=.2*PPT; g.lineCap="round"; g.lineJoin="round"; g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.lineTo(c[0],c[1]); g.stroke(); } }
    // 4. Engstellen: Warnstreifen (orange/dunkel) an beiden Kanten des verengten Stuecks
    for(const q of G.engstellen){ const s0=q.c-q.halb-q.rampe*.6, s1=q.c+q.halb+q.rampe*.6;
      for(const seite of [-1,1])for(let s=s0,k=0;s<s1;s+=.8,k++){ const a=pt(s,seite*(hw(s)-.15)), b=pt(s+.8,seite*(hw(s+.8)-.15)); g.strokeStyle=(k&1)?"rgba(26,20,16,.9)":"rgba(226,120,40,.92)"; g.lineWidth=.3*PPT; g.lineCap="butt"; g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.stroke(); } }
  }

  // ---- DIE WELT: Atlas (einmal gemalt), Requisiten (sortiert), Wegpunkte ---------------------------------------------------
  // Kopie des Mockup-Aufbaus (baueWelt, Variante D): gemalter Boden (gespiegelte Kacheln, Flecken), dunkler Saum am Weg, gemalter Weg als Band,
  // Markierungen (Wechselgasse, Start/Ziel), Licht und Schatten aus der Hoehe, schraege Draufsicht mit Hoehen als Dreiecksnetz, Requisiten.
  // Welt = Motorkoordinaten + versatz (das Mockup legt den Kurs um (6|8) in die Welt).
  function sgzWeltBauen(kurs,saat){
    const G=kurs.gelaende||null; sgz.relief=G?sgzReliefBauen(kurs,G):null;
    const NX=SGZ.NX,NY=SGZ.NY,PPT=SGZ.PPT,HALB=SGZ.HALB,TW=NX*PPT,TH=NY*PPT,rnd=sgzMul((SGZ.saat+Math.imul((saat==null?0:normalisiereSaat(saat))|0,-1640531535))|0),OFF=SGZ.versatz,len=kurs.laenge;   // Saat des Rennens: Streuung von Boden, Flecken und Requisiten je Spiel (Anzeige, kein rr())
    const rp=(s)=>{ const p=kurs.punktBei(s); return {x:p.x+OFF[0],y:p.y+OFF[1],tx:p.tx,ty:p.ty}; };
    const hw=(s)=>kurs.breiteBei(s);
    const T=sgzLw(TW,TH), g=T.getContext("2d"); g.imageSmoothingEnabled=false;
    const boden=sgzB("boden"), K=SGZ.bodenK;
    for(let y=0;y<TH;y+=K)for(let x=0;x<TW;x+=K){ const fx=rnd()<.5,fy=rnd()<.5; g.save(); g.translate(x+(fx?K:0),y+(fy?K:0)); g.scale(fx?-1:1,fy?-1:1); g.drawImage(boden,0,0,K,K); g.restore(); }
    for(let i=0;i<30;i++){ const x=rnd()*TW,y=rnd()*TH,r=(5+rnd()*9)*PPT,gr=g.createRadialGradient(x,y,0,x,y,r),hell=rnd()<.35; gr.addColorStop(0,hell?"rgba(255,240,210,.09)":"rgba(0,0,0,.24)"); gr.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=gr; g.fillRect(x-r,y-r,2*r,2*r); }
    // dunkler Saum neben dem Weg: vier weiche Schichten (Ring um den Weg, gerade Fuellung), ohne Weichzeichner (der war in der Software-Zeichnung 9 s teuer)
    const rand=(s,seite,plus)=>{ const r=rp(s),h=(hw(s)+(plus||0))*seite; return [(r.x-r.ty*h)*PPT,(r.y+r.tx*h)*PPT]; };
    for(const [aus,al] of (G?[[3.0,.06],[2.4,.09],[1.8,.12],[1.2,.15],[.6,.18],[.25,.22]]:[[1.5,.10],[1.0,.14],[.6,.18],[.25,.22]])){
      g.fillStyle="rgba(0,0,0,"+al+")"; g.beginPath();
      for(const seite of [1,-1]){ for(let s=0;s<=len+.01;s+=.5){ const p=rand(Math.min(s,len),seite,aus); s===0?g.moveTo(p[0],p[1]):g.lineTo(p[0],p[1]); } g.closePath(); }
      g.fill("evenodd");
    }
    // der gemalte Weg als Band (Textur wiederholt, jede zweite gespiegelt)
    const weg=sgzB("weg"), st=sgzLw(weg.naturalWidth*2,weg.naturalHeight), sg=st.getContext("2d"); sg.drawImage(weg,0,0); sg.translate(st.width,0); sg.scale(-1,1); sg.drawImage(weg,0,0);
    const pat=g.createPattern(st,"repeat"), ZH=weg.naturalHeight, UPT=14;
    for(let s=0;s<len-.01;s+=.5){ const s2=Math.min(len,s+.5),a=rand(s,-1),b=rand(s,1),c2=rand(s2,-1),d=rand(s2,1),u0=s*UPT,u1=s2*UPT;
      sgzDreieck(g,pat,[a,b,c2],[[u0,0],[u0,ZH],[u1,0]],.9); sgzDreieck(g,pat,[b,d,c2],[[u0,ZH],[u1,ZH],[u1,0]],.9); }
    if(G)sgzGelaendeMalen(g,kurs,G,rand,rp,rnd,PPT,len);
    // Markierungen: Wechselgasse (Flaeche, Pfeile, Querlinien) und Start/Ziel-Linie als Schachbrett
    const M={
      flaeche(s0,s1,farbe,rein){ g.fillStyle=farbe; g.beginPath(); for(let s=s0;s<=s1+.01;s+=.5){ const p=rand(s,-1,-(rein||0)); s===s0?g.moveTo(p[0],p[1]):g.lineTo(p[0],p[1]); } for(let s=s1;s>=s0-.01;s-=.5){ const p=rand(s,1,-(rein||0)); g.lineTo(p[0],p[1]); } g.closePath(); g.fill(); },
      quer(s,farbe,breit){ const a=rand(s,-1,-.25),b=rand(s,1,-.25); g.strokeStyle=farbe; g.lineWidth=(breit||.35)*PPT; g.lineCap="butt"; g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.stroke(); },
      zone(s0,s1,farbe){ M.flaeche(s0,s1,"rgba(240,195,90,.16)",.3); for(let s=s0+1.5;s<s1-1;s+=2.4){ const r=rp(s),h=hw(s)-.9; g.strokeStyle="rgba(240,195,90,.5)"; g.lineWidth=.22*PPT; g.lineCap="round"; g.beginPath();
          g.moveTo((r.x-r.ty*h-r.tx*.9)*PPT,(r.y+r.tx*h-r.ty*.9)*PPT); g.lineTo((r.x+r.tx*.6)*PPT,(r.y+r.ty*.6)*PPT); g.lineTo((r.x+r.ty*h-r.tx*.9)*PPT,(r.y-r.tx*h-r.ty*.9)*PPT); g.stroke(); }
        M.quer(s0,farbe||"#f4e6c4",.4); M.quer(s1,farbe||"#f4e6c4",.4); },
      schach(s,breit){ const r=rp(s),w=hw(s)-.25,n=Math.round(2*w/.5);
        for(let rz=0;rz<2;rz++)for(let k=0;k<n;k++){ const d0=-w+k*(2*w/n),d1=d0+2*w/n,s0=s-breit/2+rz*breit/2,s1=s0+breit/2;
          g.fillStyle=((k+rz)&1)?"#14110e":"#f4e6c4"; g.beginPath();
          const q=(ss,dd)=>{ const rr=rp(ss); return [(rr.x-rr.ty*dd)*PPT,(rr.y+rr.tx*dd)*PPT]; };
          const p0=q(s0,d0),p1=q(s0,d1),p2=q(s1,d1),p3=q(s1,d0); g.moveTo(p0[0],p0[1]); g.lineTo(p1[0],p1[1]); g.lineTo(p2[0],p2[1]); g.lineTo(p3[0],p3[1]); g.closePath(); g.fill(); } }
    };
    M.zone(kurs.gasse.von,kurs.gasse.bis);
    M.schach(kurs.linieS,0.9);
    // Licht und Schatten aus der Hoehe (kleines Raster, weich hochgezogen), Weltrand dunkel
    const SW=NX*2,SH=NY*2,sd=sgzLw(SW,SH),sl=sgzLw(SW,SH),gd=sd.getContext("2d"),gl=sl.getContext("2d"),D=gd.createImageData(SW,SH),L=gl.createImageData(SW,SH);
    for(let j=0;j<SH;j++)for(let i=0;i<SW;i++){ const x=i/2+.25,y=j/2+.25,hx=sgzH(x+.5,y)-sgzH(x-.5,y),hy=sgzH(x,y+.5)-sgzH(x,y-.5),l=.034*(G?3.2:1)*(hx*.85-hy*.5),ed=Math.min(x,y,NX-x,NY-y);
      const dk=sgKl(1+l,.38,1)*(.1+.9*sgSm(ed/8)), li=sgKl(l,0,.3), o=(j*SW+i)*4; D.data[o]=D.data[o+1]=dk*255; D.data[o+2]=Math.min(255,dk*270); D.data[o+3]=255; L.data[o]=li*255; L.data[o+1]=li*225; L.data[o+2]=li*180; L.data[o+3]=255; }
    gd.putImageData(D,0,0); gl.putImageData(L,0,0);
    g.imageSmoothingEnabled=true; g.globalCompositeOperation="multiply"; g.drawImage(sd,0,0,TW,TH); g.globalCompositeOperation="lighter"; g.drawImage(sl,0,0,TW,TH); g.globalCompositeOperation="source-over";
    // schraege Draufsicht mit Hoehen (Dreiecksnetz)
    const AX0=NY*HALB, AY0=(G?Math.ceil(G.vis*2.8)+10:SGZ.hMax)+40, AW=(NX+NY)*HALB, AH=(NX+NY)*HALB/2+AY0+40, Wc=sgzLw(AW,AH), wg=Wc.getContext("2d"); wg.imageSmoothingEnabled=false;
    // Das Netz hat 2-m-Maschen (Hoehe ist ein weiches Rauschen mit 9 m Mass; die Genauigkeit reicht, das Malen dauert ein Viertel)
    const ST=2, QX=Math.ceil(NX/ST), QY=Math.ceil(NY/ST), tp=wg.createPattern(T,"no-repeat"), hh=new Float32Array((QX+1)*(QY+1)); for(let j=0;j<=QY;j++)for(let i=0;i<=QX;i++)hh[j*(QX+1)+i]=sgzH(i*ST,j*ST);
    const P=(i,j)=>[(i-j)*ST*HALB+AX0,(i+j)*ST*HALB/2-hh[j*(QX+1)+i]+AY0], Tt=(i,j)=>[i*ST*PPT,j*ST*PPT];
    for(let d=0;d<QX+QY-1;d++)for(let i=Math.max(0,d-QY+1);i<=Math.min(QX-1,d);i++){ const j=d-i;
      sgzDreieck(wg,tp,[P(i,j),P(i+1,j),P(i,j+1)],[Tt(i,j),Tt(i+1,j),Tt(i,j+1)],.8); sgzDreieck(wg,tp,[P(i+1,j),P(i+1,j+1),P(i,j+1)],[Tt(i+1,j),Tt(i+1,j+1),Tt(i,j+1)],.8); }
    // Requisiten: gestreut neben dem Weg, feste Stuecke, Tore, Publikum
    const anRoute=(s,d)=>{ const r=rp(s); return {x:r.x-r.ty*d,y:r.y+r.tx*d}; };
    const nah=(x,y,ab)=>{ for(let s=0;s<len;s+=1){ const r=rp(s); if(Math.hypot(r.x-x,r.y-y)<hw(s)+ab)return true; } return false; };
    const props=[];
    const verf=SGZ_PROPS.filter(([n])=>sgzB("r_"+n)), wSum=verf.reduce((a,[,w])=>a+w,0)||1;   // nur Requisiten, die das Gebiet hat (Gewichte neu auf 1 gerechnet)
    for(let i=0;i<SGZ.dichte&&verf.length;i++){
      const x=3+rnd()*(NX-6),y=3+rnd()*(NY-6); let q=rnd()*wSum,nm=verf[0][0]; for(const [n,w] of verf){ if(q<w){ nm=n; break; } q-=w; }
      if(nah(x,y,nm.startsWith("gruppe")?4.2:2.4))continue; props.push({k:"r_"+nm,x,y});
    }
    // Engstellen (Gelaende-Rundkurs): Innenkante der Felsen = Wand der Rechnung (Aufprall, G.offBreit). Felsen saeumen den verengten Weg beidseitig, so sieht man, warum es dort eng ist
    if(G){ const felsen=["fels_klein","fels_spitz","gruppe_felsen","fels_klein"].filter(n=>sgzB("r_"+n));
      if(felsen.length)for(const q of G.engstellen){ let k=0; for(let s=q.c-q.halb-q.rampe*.7;s<=q.c+q.halb+q.rampe*.7;s+=2.2){ for(const seite of [-1,1]){ const jit=sgzHash2(Math.round(s*10),seite+3,9), p=anRoute(s,seite*(hw(s)+(G.offBreit(s)-SG.rand)+.85+jit*.3)); props.push({k:"r_"+felsen[(k++)%felsen.length],x:p.x,y:p.y}); } } } }
    const lS=kurs.linieS, gV=kurs.gasse.von, gB=kurs.gasse.bis;
    const fest=(k,s,d,sk)=>{ if(!sgzB("r_"+k))return; const p=anRoute(s,d); props.push({k:"r_"+k,x:p.x,y:p.y,sk}); };
    // Start/Ziel-Linie: das breite Tor des Zeitfahrens (r_tor8: zwei Pfeiler, Balken, Fahne, im Stil des Gebiets) quer ueber die ganze Gasse. Das Bild ist fuer einen Weg entlang der y-Achse
    // gemalt, laeuft der Kurs entlang x, wird es gespiegelt (wie im Zeitfahren). Massstab: Pfeilerabstand (rund 0,74 der Bildbreite) = SGZ.torMass x (Gasse plus je 1 m). Fehlt das Bild, stehen die zwei Steinpfosten wie bisher.
    { const tor=sgzB("tor8"), G=sgz.gebiet;
      if(tor&&G&&G.fuss[G.torBreit]){ const p=anRoute(lS,0), r=rp(lS); props.push({k:"tor8",x:p.x,y:p.y,sk:SGZ.torMass*(2*(hw(lS)+1)*HALB)/(0.74*tor.naturalWidth),fuss:G.fuss[G.torBreit],spiegel:Math.abs(r.tx)>=Math.abs(r.ty)}); }
      else { fest("bergwertung",lS,-(hw(lS)+1.9)); fest("bergwertung",lS,hw(lS)+1.9); } }
    // Anfang und Ende der Wechselgasse auf der Aussenseite, zwei Wegmarken
    fest("bergwertung",gV,-(hw(gV)+1.9)); fest("bergwertung",gB,-(hw(gB)+1.9));
    fest("gipfel",lS-30,-(hw(lS-30)+1.4)); fest("gipfel",lS+42,-(hw(lS+42)+1.4));
    const crowd=(s0,s1,seite)=>{ for(let s=s0;s<=s1;s+=1.7){ const jit=sgzHash2(Math.round(s*10),7,3),p=anRoute(s,seite*(hw(s)+2.5+jit*1.6)); props.push({k:"r_zuschauer",x:p.x,y:p.y}); } };
    if(sgzB("r_zuschauer")){ crowd(lS-17,lS+27,-1); crowd(lS-17,lS+27,1); crowd(lS-44,lS-19,1); crowd(lS+30,lS+48,1); }   // Gebiete ohne Zuschauerbild (Moorwald) bleiben leer
    for(const p of props){ p.z=sgzH(p.x,p.y); p.t=p.x+p.y; }
    props.sort((a,b)=>a.t-b.t);
    return {W:Wc,AX0,AY0,AW,AH,props,kurs};
  }

  // ---- ZUSTAND DES ZEICHNERS ------------------------------------------------------------------------------------------------------
  const sgz={gebiet:null,S:null,cv:null,c:null,cw:0,ch:0,dpr:1,welt:null,kam:{x:0,y:0,z:1,init:false},karte:false,engine:false,ohneZeichnen:false,zk:1,uText:0,raf:0,auto:false,tempo:1,letzteMs:0,kamAcc:0,
    figuren:new Map(),meta:[],rec:null,nextRec:0,zurueck:null,stempel:true,fps:{n:0,summeMs:0,maxMs:0,abstand:[],t0:0,ab:{}},evPos:0,evAktiv:[],
    fontJetzt:"",schildLage:new Map(),breiten:new Map(),vignette:null,schattenBild:null,fehlerGemeldet:false,fokus:null,kamEv:0,tFrame:0,spurDt:SGZ.spurDt,laeufer:new Map(),teamNr:new Map(),anzeige:null};

  // Teamkuerzel wie im Mockup ("Death Peaches" -> "D-P", "The Giants" -> "T-G")
  function sgzKuerzel(name){ const w=String(name||"").split(/\s+/).filter(x=>/[A-Za-zÄÖÜäöü]/.test(x)); return w.length>=2?(w[0][0]+"-"+w[1][0]).toUpperCase():String(name||"?").slice(0,3).toUpperCase(); }

  // Zweites Unterscheidungsmerkmal: wessen Farbe einer frueheren (Index kleiner) zu aehnlich ist (Abstand im RGB-Raum unter 30; die 20 Standardfarben liegen alle darueber, der kleinste Abstand ist 33), bekommt 1, bei zwei aehnlichen frueheren 2 (hoechstens 2).
  function sgzRgb(f){
    const m=/^#?([0-9a-f]{6})$/i.exec(String(f||"").trim()); if(m){ const v=parseInt(m[1],16); return [v>>16&255,v>>8&255,v&255]; }
    const q=/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(String(f||"")); return q?[+q[1],+q[2],+q[3]]:null;
  }
  function sgzMerkmale(farben){
    const rgb=farben.map(sgzRgb);
    return farben.map((_,i)=>{ if(!rgb[i])return 0; let n=0; for(let j=0;j<i;j++)if(rgb[j]&&Math.hypot(rgb[i][0]-rgb[j][0],rgb[i][1]-rgb[j][1],rgb[i][2]-rgb[j][2])<30)n++; return Math.min(2,n); });
  }
  // Kuerzel ohne Doppelungen: Anfangsbuchstaben, bei Doppelung zweites Wort mit zwei Buchstaben, dann erstes Wort mit zwei Buchstaben, zuletzt eine Zahl
  function sgzKuerzelListe(namen,vorgabe){
    const benutzt=new Set(), aus=[];
    namen.forEach((nm,i)=>{
      const w=String(nm||"").split(/\s+/).filter(x=>/[A-Za-zÄÖÜäöü]/.test(x)), nummer=/^Team \d+$/.test(String(nm||""));
      const kand=[]; if(vorgabe&&vorgabe[i])kand.push(String(vorgabe[i]));
      if(nummer)kand.push("T-"+String(nm).slice(5)); else kand.push(sgzKuerzel(nm));
      if(w.length>=2){ kand.push((w[0][0]+"-"+w[1].slice(0,2)).toUpperCase(),(w[0].slice(0,2)+"-"+w[1][0]).toUpperCase()); }
      let kz=kand.find(k=>!benutzt.has(k)); if(!kz){ const b=kand[0]; let n=2; while(benutzt.has(b+n))n++; kz=b+n; }
      benutzt.add(kz); aus.push(kz);
    });
    return aus;
  }

  // Pro Laeufer die Anzeige-Erinnerung (Stellvertreter fuer zeichnePixelFigur, Gangphase, letzter Ort, Blick)
  function sgzFigurVon(u){
    let f=sgz.figuren.get(u.id);
    if(!f){ f={st:{n:u.n,id:u.id,hp:1,vx:0,vy:0,lunge:0,vizAniPhase:null,vizBlick8:-1,vizArt:null,vizArtProg:0},zyk:0,x:null,y:null,tS:null,vm:0,blick:{k:0,r4:3},alpha:1,k8:0}; sgz.figuren.set(u.id,f); }
    return f;
  }

  // Lage eines Laeufers: Welt (mit Versatz), Hoehe, Iso-Einheiten, Laufrichtung als Iso-Vektor, Zustand fuer die Anzeige
  function sgzLage(u,S){
    const kurs=S.kurs, g=u.sg, o=kurs.ortBei(g.sAbs,g.d), OFF=SGZ.versatz, x=o.x+OFF[0], y=o.y+OFF[1], z=sgzH(x,y), iso=sgzIso(x,y,z);
    return {x,y,z,ix:iso[0],iy:iso[1],s:g.sAbs,d:g.d,sKurs:o.s,st:g.st,v:g.vAct||0};
  }

  // ---- KAMERA --------------------------------------------------------------------------------------------------------------------
  function sgzGruppe(S){
    const kurs=S.kurs, L=S.L, teams=S.teams;
    let vorn=null;
    if(S.sieger!=null)vorn=teams[S.sieger]; else for(const t of teams)if(!t.fertig&&(!vorn||t.P>vorn.P))vorn=t;
    if(!vorn)vorn=teams[0];
    const sv=vorn.traeger.sg.sAbs, liste=[vorn.traeger];
    for(const t of teams){
      if(t===vorn)continue;
      const u=t.traeger, d=Math.abs(sgWrapD(u.sg.sAbs,sv,L));
      if(d<=SGZ.gruppeM){ liste.push(u); if(t.anlauf&&t.naechster&&t.naechster.sg.st==="anlauf")liste.push(t.naechster); else if(t.naechster&&t.naechster.sg.st==="warte"&&Math.abs(sgWrapD(t.naechster.sg.sAbs,sv,L))<=SGZ.gruppeM+8&&t.naechster!==u&&(t.anlauf||d<10))liste.push(t.naechster); }
    }
    if(vorn.anlauf&&vorn.naechster&&vorn.naechster!==vorn.traeger)liste.push(vorn.naechster);
    return {vorn,liste};
  }
  function sgzKartenZiel(S){
    const kurs=S.kurs; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(let s=0;s<kurs.laenge;s+=3){ const p=kurs.punktBei(s), q=sgzIso(p.x+SGZ.versatz[0],p.y+SGZ.versatz[1],sgzH(p.x+SGZ.versatz[0],p.y+SGZ.versatz[1])); x0=Math.min(x0,q[0]-120);x1=Math.max(x1,q[0]+120);y0=Math.min(y0,q[1]-70);y1=Math.max(y1,q[1]+50); }
    // Mit Anzeige liegt der Rangturm links ueber dem Bild: der Kurs wird in den freien Teil rechts davon gelegt
    const links=(sgz.anzeige&&typeof sga!=="undefined"&&sga.aktiv)?sga.links:0;
    const z=Math.min((sgz.cw-links)*0.94/(x1-x0),sgz.ch*0.92/(y1-y0));
    return {x:(x0+x1)/2-links/(2*z),y:(y0+y1)/2,z};
  }
  function sgzKameraZiel(){
    const S=sgz.S, U=sgz.ch/1080*(sgz.zk||1);
    if(sgz.karte)return sgzKartenZiel(S);
    const fo=sgz.fokus;
    if(fo&&S.t<fo.bis){
      const ua=S.laeufer.find(q=>q.id===fo.a), ub=S.laeufer.find(q=>q.id===fo.z);
      if(ua&&ub){
        const la=sgzLage(ua,S), lb=sgzLage(ub,S), bw=Math.abs(la.ix-lb.ix), bh=Math.abs(la.iy-lb.iy);
        const z=sgKl(Math.min(sgz.cw*0.45/(bw+90),sgz.ch*0.42/(bh+150)),1.2*U,SGZ.zMax*U);
        return {x:(la.ix+lb.ix)/2,y:(la.iy+lb.iy)/2-26,z,fokus:true};
      }
    }
    const gr=sgzGruppe(S); let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const u of gr.liste){ const l=sgzLage(u,S); x0=Math.min(x0,l.ix);x1=Math.max(x1,l.ix);y0=Math.min(y0,l.iy);y1=Math.max(y1,l.iy); }
    const lv=sgzLage(gr.vorn.traeger,S);
    // Vorausblick: der Fuehrende bekommt etwas mehr Platz in Laufrichtung (Tangente in Iso-Einheiten, Tempo in m/s)
    const p=S.kurs.punktBei(gr.vorn.traeger.sg.sAbs), tx=p.tx-p.ty, ty=(p.tx+p.ty)/2, tl=Math.hypot(tx,ty)||1, vor=sgKl(lv.v,0,8)*SGZ.HALB*0.9;
    const bw=x1-x0, bh=y1-y0;
    let z=Math.min(sgz.cw*0.66/(bw+90),sgz.ch*0.56/(bh+150));
    z=sgKl(z,SGZ.zMin*U,SGZ.zMax*U);
    let cx=(x0+x1)/2+tx/tl*vor*0.5, cy=(y0+y1)/2+ty/tl*vor*0.5-26;
    // der Fuehrende bleibt in der inneren Zone des Bildes
    const mx=sgz.cw*0.30/z, my=sgz.ch*0.26/z;
    if(lv.ix-cx>mx)cx=lv.ix-mx; else if(cx-lv.ix>mx)cx=lv.ix+mx;
    if(lv.iy-26-cy>my)cy=lv.iy-26-my; else if(cy-(lv.iy-26)>my)cy=lv.iy-26+my;
    return {x:cx,y:cy,z};
  }
  function sgzKameraSchritt(dt){
    const k=sgz.kam;
    // Scheibe 3 (84-04/84-05): die Regie-Kamera setzt die Kamera selbst (im Kartenmodus liefert sie null)
    if(sgz.anzeige){ const r=sgz.anzeige.kamera(dt,sgz.karte); if(r){ k.x=r.x; k.y=r.y; k.z=r.z; k.init=true; return; } }
    const z=sgzKameraZiel();
    if(!k.init){ k.x=z.x; k.y=z.y; k.z=z.z; k.init=true; return; }
    const ap=1-Math.exp(-dt/(z.fokus?SGZ.tauFokus:SGZ.tauPos)), az=1-Math.exp(-dt/(z.fokus?SGZ.tauFokus*2:(z.z<k.z?SGZ.tauZoomAus:SGZ.tauZoomEin)));
    k.x+=(z.x-k.x)*ap; k.y+=(z.y-k.y)*ap; k.z+=(z.z-k.z)*az;
  }

  // ---- ZEICHNEN ----------------------------------------------------------------------------------------------------------------------
  const sgzFont=(c,f)=>{ if(sgz.fontJetzt!==f){ c.font=f; sgz.fontJetzt=f; } };
  function sgzBreite(c,text,f){ const k=f+"|"+text; let w=sgz.breiten.get(k); if(w==null){ sgzFont(c,f); w=c.measureText(text).width; if(sgz.breiten.size>600)sgz.breiten.clear(); sgz.breiten.set(k,w); } return w; }
  // Schild ueber einer Figur (Pille): Text, Mitte x, y, Randfarbe
  function sgzPille(c,text,x,y,px,rand,dick,bg,col,mk){
    const f="700 "+px+"px 'Barlow Condensed',sans-serif", w=sgzBreite(c,text,f)+px*.9, h=px*1.45;
    sgzFont(c,f);
    c.fillStyle=bg||"rgba(8,11,17,.88)"; c.strokeStyle=rand; c.lineWidth=dick; c.beginPath(); c.roundRect(x-w/2,y-h/2,w,h,h*.3); c.fill();
    if(mk){ c.setLineDash(mk===1?[px*.34,px*.2]:[px*.1,px*.2]); } c.stroke(); if(mk)c.setLineDash([]);
    c.fillStyle=col||"#fff"; c.textAlign="center"; c.textBaseline="middle"; c.fillText(text,x,y+px*.04);
    return [w,h];
  }
  function sgzStab(c,x,y,w,farbe,z){
    c.save(); c.translate(x,y); c.rotate(w); c.fillStyle=farbe; c.strokeStyle="#fff8e6"; c.lineWidth=1.3*z; c.beginPath(); c.roundRect(-7.5*z,-2.2*z,15*z,4.4*z,2*z); c.fill(); c.stroke(); c.restore();
  }
  function sgzSchatten(){
    if(sgz.schattenBild)return sgz.schattenBild;
    const k=sgzLw(64,64), g=k.getContext("2d"), gr=g.createRadialGradient(32,32,4,32,32,31); gr.addColorStop(0,"rgba(0,0,0,.6)"); gr.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=gr; g.fillRect(0,0,64,64);
    return (sgz.schattenBild=k);
  }
  function sgzMeta(i){ const m=sgz.meta[i]||{}; return {name:m.name||("Team "+(i+1)),kz:m.kz||sgzKuerzel(m.name||("Team "+(i+1))),col:m.farbe||SGZ_FARBEN[i%SGZ_FARBEN.length],mk:m.merkmal||0}; }

  // Rangfolge wie in staffelGrossStand (fertig zuerst, dann Strecke), nur die Reihenfolge und der Rueckstand zum Fuehrenden
  function sgzRang(S){
    const L=S.L, reihe=S.teams.slice().sort((a,b)=>{ if(a.fertig!==b.fertig)return a.fertig?-1:1; if(a.fertig&&b.fertig)return (b.laufRunden-a.laufRunden)||(a.zielzeit-b.zielzeit); return b.P-a.P; });
    const vorn=reihe[0], aus=new Map();
    reihe.forEach((t,i)=>{ const rueck=vorn&&vorn!==t?(vorn.P-t.P):0; aus.set(t.idx,{platz:i+1,rueckRunden:Math.floor(rueck/L),ueberrundet:rueck>=L}); });
    return {vorn,aus};
  }

  // Schilder verteilen: die besser Platzierten (und das eigene Team) zuerst und am Platz, die anderen weichen aus. Kandidaten in Stufen nach oben (jede Stufe eine Schildhoehe)
  // und seitlich versetzt (halbe Schildbreite), billigster freier Platz gewinnt; das zuletzt gewaehlte Ziel eines Teams wird zuerst versucht (kein Flackern von Bild zu Bild).
  // Wer nicht auf seinem Platz steht, bekommt eine kleine Leitlinie zum Kopf der Figur. Reine Anzeige (nichts am Motor).
  function sgzSchilderVerteilen(c,labels,px,U,Zm){
    if(!labels.length)return;
    const fnt="700 "+px+"px 'Barlow Condensed',sans-serif", h=px*1.45, eig=(typeof sga!=="undefined"&&sga.eigen!=null)?sga.eigen:null, STUFEN=9;
    for(const l of labels){ l.text=l.kz+(l.ueber?" · "+l.ueber+(l.ueber>1?" Runden":" Runde")+" zurück":""); l.w=sgzBreite(c,l.text,fnt)+px*.9; }
    const reihe=labels.slice().sort((a,b)=>((a.team===eig?0:1)-(b.team===eig?0:1))||(a.platz-b.platz)||(a.y-b.y));
    const gesetzt=[], frei=(x,y,w)=>{ for(const q of gesetzt)if(Math.abs(q.x-x)<(q.w+w)/2+2&&Math.abs(q.y-y)<h+1)return false; return true; };
    for(const l of reihe){
      const dxs=[0,1,-1,2,-2], cand=[];
      for(let r=0;r<STUFEN;r++)for(const q of dxs)cand.push({r,q,cost:r+Math.abs(q)*0.9});
      cand.sort((a,b)=>a.cost-b.cost);
      const alt=sgz.schildLage.get(l.team); if(alt){ const i=cand.findIndex(k=>k.r===alt.r&&k.q===alt.q); if(i>0){ const k=cand.splice(i,1)[0]; cand.unshift(k); } }
      let pick=null;
      for(const k of cand){ const x=l.x+k.q*(l.w*.5+2), y=l.y-k.r*(h+2); if(frei(x,y,l.w)){ pick={x,y,k}; break; } }
      if(!pick){ const k=cand[cand.length-1]; pick={x:l.x+k.q*(l.w*.5+2),y:l.y-k.r*(h+2),k}; }
      sgz.schildLage.set(l.team,{r:pick.k.r,q:pick.k.q});
      l.px=pick.x; l.py=pick.y; gesetzt.push({x:pick.x,y:pick.y,w:l.w});
    }
    // erst alle Leitlinien (unter den Schildern), dann die Schilder
    c.lineCap="round";
    for(const l of labels){
      if(Math.abs(l.px-l.x)<3&&Math.abs(l.py-l.y)<3)continue;
      c.strokeStyle=l.col; c.globalAlpha=.9; c.lineWidth=1.8*U; c.beginPath(); c.moveTo(l.px,l.py+h/2-1); c.lineTo(l.x,l.kopf); c.stroke();
      c.fillStyle=l.col; c.beginPath(); c.arc(l.x,l.kopf,2.2*U,0,7); c.fill(); c.globalAlpha=1;
    }
    for(const l of reihe){
      sgzPille(c,l.text,l.px,l.py,px,l.ueber?"#7c8798":l.col,l.ueber?2.4*U:2*U,l.ueber?"rgba(34,38,48,.92)":"rgba(8,11,17,.88)",l.ueber?"#c4ccd8":"#fff",l.ueber?0:l.mk);
    }
  }

  // Anzeige-Zustand EINES Laeufers fuer das naechste Bild: Bewegung seit dem letzten Bild (Gangphase, Blick der Gehenden), Blick, Ausblenden an der Bank, Stellvertreter fuer zeichnePixelFigur.
  // Reine Anzeige (nur `sgz.figuren`); getrennt vom Zeichnen, damit die Sicht-Spur ohne Leinwand dieselbe Blickrichtung misst (sgzFigurenFortschreiben).
  function sgzFigurAnzeige(u,S,dtAnz){
    const kurs=S.kurs, g=u.sg, st=g.st;
    const lg=sgzLage(u,S), f=sgzFigurVon(u);
    // Bewegung seit dem letzten Bild (Anzeige: Gangphase, Blick der Gehenden)
    let vm=lg.v;
    if(f.x!=null&&dtAnz>0){ const dd=Math.hypot(lg.x-f.x,lg.y-f.y); const vd=dd/dtAnz; if(st==="warte"||st==="bank")vm=vd; else if(st==="anlauf")vm=Math.max(vd,lg.v); else vm=Math.max(lg.v,0); f.vm=f.vm*0.7+vm*0.3; } else f.vm=vm;
    const geht=f.vm>0.7;
    if(geht)f.zyk+=f.vm*dtAnz/SGZ.schritt;
    // Blick: Bewegende laufen in Kursrichtung (Tangente) bzw. in ihre Gehrichtung; Stehende: Gasse-Wartende dem Ankommenden entgegen
    const p=kurs.punktBei(g.sAbs); let dx=p.tx-p.ty, dy=(p.tx+p.ty)/2;
    // Wer sich auf dem Boden merklich bewegt (auch seitlich beim Spurwechsel oder im Startgedraenge), schaut in seine tatsaechliche Bewegungsrichtung (Geschwindigkeit ueber etwa 0,25 s geglaettet,
    // damit kleine Seitenversaetze der Spur nicht flackern); sonst Kursrichtung (Wartende: dem Ankommenden entgegen)
    if(f.x!=null&&dtAnz>0){ const k=1-Math.exp(-dtAnz/0.25); f.mvx=(f.mvx||0)+((lg.x-f.x)/dtAnz-(f.mvx||0))*k; f.mvy=(f.mvy||0)+((lg.y-f.y)/dtAnz-(f.mvy||0))*k; }
    if(Math.hypot(f.mvx||0,f.mvy||0)>1.0){ dx=f.mvx-f.mvy; dy=(f.mvx+f.mvy)/2; }
    else if(st==="warte"||st==="bank"){ dx=-dx; dy=-dy; }
    f.blick=blickAusWinkel8(f.st,dx,dy);
    f.x=lg.x; f.y=lg.y;
    // Bank: ausblenden, sobald der Laeufer den Wegrand verlassen hat; Ziel/Warte/Lauf: voll
    let al=1; if(st==="bank")al=sgKl((kurs.breiteBei(g.sAbs)+1.0-Math.abs(g.d))/1.0,0,1);
    f.alpha=al;
    if(al>0.01){ f.st.vizAniPhase=geht?((f.zyk%1)+1)%1:null; f.st.vizBlick8=f.blick.k; f.st.vx=0; f.st.vy=0; }
    // Felsenwand (84-06): Taumeln und Sturz nach dem Aufprall kommen aus der Rechnung (benommenBis/sturzBis), vorhandene Treffer-Animation
    if(S.gel&&al>0.01){ const ben=g.benommenBis>S.t, stu=g.sturzBis>S.t; f.st.vizSturz=stu; f.st.vizArt=(ben&&!stu)?"treffer":undefined; f.st.vizArtProg=ben?sgKl((S.t-(g.benommenT0||0))/0.5,0,1):undefined; }
    return {lg,f,geht,al};
  }
  // Ohne Zeichnen (Sicht-Spur im Node-Motor): alle Laeufer auf den Stand der Zeit S.t bringen, wie es ein gezeichnetes Bild taete
  function sgzFigurenFortschreiben(S){
    const dtAnz=(sgz.tFrame>0&&S.t>=sgz.tFrame)?(S.t-sgz.tFrame):0; sgz.tFrame=S.t;
    for(const u of S.laeufer)sgzFigurAnzeige(u,S,dtAnz);
  }

  function sgzBildZeichnen(){
    const s=sgz, S=s.S, w=s.welt; if(!S||!w||!s.c)return;
    const t0=performance.now(), c=s.c, CW=s.cw, CH=s.ch, K=s.kam, Zm=K.z, U=s.uText||CH/1080, HALB=SGZ.HALB, kurs=S.kurs;
    const SX=(ix)=>(ix-K.x)*Zm+CW/2, SY=(iy)=>(iy-K.y)*Zm+CH*.5;
    s.fontJetzt="";
    // Messmodus: Zeit je Abschnitt (mit Fertigmalen dazwischen), s. fps().abschnitte
    const ab=(n)=>{ if(!s.messen)return; try{ c.getImageData(0,0,1,1); }catch(e){} const j=performance.now(); s.fps.ab[n]=(s.fps.ab[n]||0)+(j-s.abT); s.abT=j; };
    s.abT=performance.now();
    // Himmel
    c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.imageSmoothingEnabled=false;
    c.fillStyle="#0d0605"; c.fillRect(0,0,CW,CH);
    // Boden: nur der sichtbare Ausschnitt des Atlas
    const u0=K.x+w.AX0-CW/(2*Zm), v0=K.y+w.AY0-CH/(2*Zm), u1=u0+CW/Zm, v1=v0+CH/Zm, a0=Math.max(0,u0), a1=Math.min(w.AW,u1), b0=Math.max(0,v0), b1=Math.min(w.AH,v1);
    if(a1>a0&&b1>b0)c.drawImage(w.W,a0,b0,a1-a0,b1-b0,Math.round((a0-u0)*Zm),Math.round((b0-v0)*Zm),Math.ceil((a1-a0)*Zm),Math.ceil((b1-b0)*Zm));
    ab('boden');
    // Karte: Streckenmeter wie im Mockup (auf dem Boden: VOR den Figuren und Schildern, sonst liegt die Zahl auf einem Schild und es sieht doppelt aus)
    if(s.karte){ const fn="600 "+12*U+"px 'Barlow Condensed',sans-serif"; sgzFont(c,fn); c.textAlign="center"; c.textBaseline="middle";
      for(let m=0;m<kurs.laenge;m+=5){ const p=kurs.ortBei(m,0), wx=p.x+SGZ.versatz[0], wy=p.y+SGZ.versatz[1], q=sgzIso(wx,wy,sgzH(wx,wy)); c.fillStyle=m%10?"#f0c35a":"#fff"; c.fillText(String(m),SX(q[0]),SY(q[1])); } }
    // Zeichenliste: Requisiten im Bild und Figuren, nach Tiefe (x+y)
    const L=[];
    for(const p of w.props){ const q=sgzIso(p.x,p.y,p.z), x=SX(q[0]), y=SY(q[1]); if(x<-170||x>CW+170||y<-50||y>CH+240)continue; L.push({t:p.t,p,x,y}); }
    const rang=sgzRang(S), ZG=Zm*SGZ.figG;
    const labels=[], ringe=[];
    const dtAnz=(s.tFrame>0&&S.t>=s.tFrame)?(S.t-s.tFrame):0; s.tFrame=S.t;
    for(const u of S.laeufer){
      const q=sgzFigurAnzeige(u,S,dtAnz); if(q.al<=0.01)continue;
      const lg=q.lg, sx=SX(lg.ix), sy=SY(lg.iy); if(sx<-140||sx>CW+140||sy<-60||sy>CH+220)continue;
      L.push({t:lg.x+lg.y,u,f:q.f,lg,x:sx,y:sy,geht:q.geht});
    }
    L.sort((a,b)=>a.t-b.t);
    ab('liste');
    const schatt=sgzSchatten(), figH=52*ZG;
    for(const o of L){
      if(o.p){
        const im=sgzB(o.p.k); if(!im)continue; const z=Zm*(o.p.sk||1), sc=sgzB(o.p.k+"_schatten");
        if(o.p.fuss){   // Tor: Fusspunkt aus dem Baukasten (Mitte zwischen den Pfeilern), ggf. gespiegelt
          const fw=Math.round(im.naturalWidth*z), fh=Math.round(im.naturalHeight*z), fy=Math.round(o.y-o.p.fuss[1]*z);
          if(o.p.spiegel){ c.save(); c.translate(Math.round(o.x),0); c.scale(-1,1); c.drawImage(im,-Math.round(o.p.fuss[0]*z),fy,fw,fh); c.restore(); }
          else c.drawImage(im,Math.round(o.x-o.p.fuss[0]*z),fy,fw,fh);
          continue;
        }
        if(sc){ c.globalAlpha=.55; c.drawImage(sc,Math.round(o.x-sc.naturalWidth/2*z),Math.round(o.y-sc.naturalHeight/2*z),Math.round(sc.naturalWidth*z),Math.round(sc.naturalHeight*z)); c.globalAlpha=1; }
        c.drawImage(im,Math.round(o.x-im.naturalWidth/2*z),Math.round(o.y-(im.naturalHeight-3)*z),Math.round(im.naturalWidth*z),Math.round(im.naturalHeight*z));
        continue;
      }
      const u=o.u, f=o.f, g=u.sg, team=S.teams[u.seite], meta=sgzMeta(u.seite), traegt=(team.traeger===u&&(g.st==="lauf"||g.st==="anlauf"||g.st==="ziel")), x=o.x, y=o.y;
      c.globalAlpha=f.alpha;
      // Schatten und Teamring am Boden
      c.drawImage(schatt,x-17*Zm,y-8.5*Zm,34*Zm,17*Zm);
      c.save(); c.translate(x,y); c.scale(1,.5); c.lineWidth=(traegt?3.4:1.6)*Zm; c.strokeStyle=meta.col; c.globalAlpha=f.alpha*(traegt?1:(g.st==="warte"?.6:.5)); if(meta.mk)c.setLineDash(meta.mk===1?[6*Zm,4*Zm]:[2*Zm,4*Zm]); c.beginPath(); c.arc(0,0,(traegt?19:15)*Zm,0,7); c.stroke(); c.restore();
      c.globalAlpha=f.alpha;
      // Windschatten: kurze Streifen hinter dem Laeufer
      if(g.sogLetzt&&g.st==="lauf"){ const k8=f.blick.k, wi=k8*Math.PI/4, bx=-Math.cos(wi), by=-Math.sin(wi); c.strokeStyle="rgba(235,245,255,.45)"; c.lineWidth=2*Zm; c.lineCap="round"; c.beginPath(); for(let q=-1;q<=1;q++){ const ox=-by*q*5*Zm, oy=bx*q*5*Zm; c.moveTo(x+bx*14*Zm+ox,y-18*Zm+by*7*Zm+oy); c.lineTo(x+bx*34*Zm+ox,y-18*Zm+by*17*Zm+oy); } c.stroke(); }
      // Figur (vorhandene Bilder; ohne Bild ein Platzhalter in Teamfarbe)
      const z=(typeof pixelFigurBereit==="function")?pixelFigurBereit(u.n):null;
      // Verletzung: die Figur knickt ein und liegt, bevor sie (mit halber Kraft bzw. humpelnd) weiterlaeuft
      const vz=S.vm.get(u.id), vp=vz&&vz.halt&&S.t<vz.liegtBis+0.05?vmPoseAlter((S.t-vz.t0)<1.6?S.t-vz.t0:Math.max(1.6,(S.t-vz.t0)-(vz.halt-VM_POSE.ende))):null;
      if(vp){ c.save(); c.translate(x,y); c.rotate((Math.cos(f.blick.k*Math.PI/4)>=0?1:-1)*vp.winkel); c.scale(1,vp.hoehe); c.translate(-x,-y); }
      if(z){ try{ zeichnePixelFigur(c,f.st,x,y-PIXEL_FUSS*ZG,ZG,z,f.blick.r4); }catch(e){} }
      else { c.fillStyle=meta.col; c.strokeStyle="#10131a"; c.lineWidth=1.5*Zm; c.beginPath(); c.ellipse(x,y-20*Zm,9*Zm,16*Zm,0,0,7); c.fill(); c.stroke(); c.beginPath(); c.arc(x,y-42*Zm,6*Zm,0,7); c.fill(); c.stroke(); }
      if(vp)c.restore();
      // Stab: in der Hand des Traegers, nach dem Fall auf dem Boden
      if(traegt&&team.stab==="hand"&&g.st!=="ziel"){ const seite=Math.cos(f.blick.k*Math.PI/4)>=-0.2?1:-1; sgzStab(c,x+seite*11*Zm,y-30*Zm,-.6*seite,meta.col,Zm); }
      else if(team.stab==="faellt"&&team.traeger===u){ sgzStab(c,x+6*Zm,y-1*Zm,.25,meta.col,Zm); }
      c.globalAlpha=1;
      // Schild: nur der Stabtraeger (Teamkuerzel), Ueberrundete mit "n Runde(n) zurueck"
      if(traegt&&g.st!=="ziel"||(g.st==="ziel"&&team.traeger===u&&!team.fertig)){
        const r=rang.aus.get(u.seite), ueber=r&&r.ueberrundet;
        labels.push({kz:meta.kz,col:meta.col,mk:meta.mk,team:u.seite,platz:r?r.platz:99,x,y:y-figH-8*Zm,kopf:y-figH+2*Zm,ueber:ueber?(Math.max(1,r.rueckRunden)):0});
      }
    }
    ab('figuren');
    // Effekte: Stabuebergabe-Ring (0,7 s), Kontakt-Stern (0,5 s)
    while(s.evPos<S.ereignisse.length){ const e=S.ereignisse[s.evPos++]; if(e.art==="wechsel"||e.art==="ellbogen"||e.art==="verhaken"||e.art==="foul"||e.art==="abprall")s.evAktiv.push(e); }
    s.evAktiv=s.evAktiv.filter(e=>S.t-e.t<(e.art==="wechsel"?0.7:0.5));
    for(const e of s.evAktiv){
      const uA=S.laeufer.find(q=>q.id===(e.art==="wechsel"?e.einId:e.akteur)); if(!uA)continue;
      const la=sgzLage(uA,S);
      if(e.art==="wechsel"){ const q=(S.t-e.t)/.7, m=sgzMeta(e.team); c.save(); c.translate(SX(la.ix),SY(la.iy)); c.scale(1,.5); c.strokeStyle=m.col; c.globalAlpha=1-q; c.lineWidth=4*Zm; c.beginPath(); c.arc(0,0,(16+46*q)*Zm,0,7); c.stroke(); c.restore(); }
      else { const uB=S.laeufer.find(q=>q.id===e.ziel); const lb=uB?sgzLage(uB,S):la, q=(S.t-e.t)/.5, mx=SX((la.ix+lb.ix)/2), my=SY((la.iy+lb.iy)/2)-30*Zm;
        c.save(); c.translate(mx,my); c.strokeStyle="rgba(255,236,170,"+(1-q).toFixed(2)+")"; c.lineWidth=3.4*Zm; c.lineCap="round";
        for(let k=0;k<9;k++){ const wi=k/9*6.283+.3, r0=(8+26*q)*Zm, r1=(18+40*q)*Zm; c.beginPath(); c.moveTo(Math.cos(wi)*r0,Math.sin(wi)*r0*.8); c.lineTo(Math.cos(wi)*r1,Math.sin(wi)*r1*.8); c.stroke(); } c.restore(); }
    }
    // Benommen (Aufprall an der Felsenwand, 84-06): ueber allem, damit Felsen und Pulk den Betroffenen nicht verdecken: pulsierender Ring am Boden und drei kreisende Sterne ueber dem Kopf
    if(S.gel)for(const u of S.laeufer){ const g=u.sg, bis=Math.max(g.benommenBis||0,g.sturzBis||0); if(!(bis>S.t))continue;
      const lg=sgzLage(u,S), bx=SX(lg.ix), by=SY(lg.iy), fb=sgKl((bis-S.t)/0.4,0,1), stu=g.sturzBis>S.t, pul=.5+.5*Math.sin(S.t*14);
      c.save(); c.globalAlpha=fb*(.55+.35*pul); c.translate(bx,by); c.scale(1,.5); c.strokeStyle="#ffd24a"; c.lineWidth=3.2*Zm; c.beginPath(); c.arc(0,0,(20+7*pul)*Zm,0,7); c.stroke(); c.restore();
      { const zb=(typeof pixelFigurBereit==="function")?pixelFigurBereit(u.n):null, ff=sgzFigurVon(u); if(zb&&ff){ c.globalAlpha=1; try{ zeichnePixelFigur(c,ff.st,bx,by-PIXEL_FUSS*ZG,ZG,zb,ff.blick?ff.blick.r4:0); }catch(e){} } }   // noch einmal obenauf: der Betroffene steht sichtbar vor Felsen und Pulk
      c.save(); c.fillStyle="#ffe27a"; c.strokeStyle="#6b4a08"; c.lineWidth=1.6*Zm; c.globalAlpha=fb;
      for(let q=0;q<3;q++){ const aw=S.t*8+q*2.094, sx=bx+Math.cos(aw)*16*Zm, sy=by-(stu?30*Zm:figH+10*Zm)+Math.sin(aw)*6*Zm, r=7*Zm; c.beginPath(); for(let k=0;k<8;k++){ const rr=k%2?r*.45:r, an=k*Math.PI/4-Math.PI/2; c.lineTo(sx+Math.cos(an)*rr,sy+Math.sin(an)*rr); } c.closePath(); c.fill(); c.stroke(); }
      c.restore(); }
    ab('effekte');
    // Schilder der Stabtraeger: Verteilung ohne Ueberdeckung (sgzSchilderVerteilen), auch bei 20 Schildern lesbar
    sgzSchilderVerteilen(c,labels,(S.N>16?12.5:14)*U,U,Zm);
    // Weltschilder: Start/Ziel mit Rundenschild, Wechselgasse
    {
      // Rundenschild: ueber dem Tor auf der Aussenseite der Linie (nicht ueber den Laeufern in der Mitte der Strecke)
      const lS=kurs.linieS, p0=kurs.ortBei(lS,-(kurs.breiteBei(lS)+1.9)), OFF=SGZ.versatz, wx=p0.x+OFF[0], wy=p0.y+OFF[1], q=sgzIso(wx,wy,sgzH(wx,wy)), x=SX(q[0]), y=SY(q[1])-125*Zm;
      if(x>-200&&x<CW+200&&y>-60&&y<CH+60){
        const lead=rang.vorn, runde=lead?sgKl(Math.floor((lead.P-lS)/S.L)+1,1,SG.runden):1;
        sgzPille(c,"START · ZIEL   RUNDE "+runde+" / "+SG.runden,x,y,15*U,"rgba(240,195,90,.9)",2*U,"rgba(46,34,8,.92)","#f4e6c4");
      }
      const gm=(kurs.gasse.von+kurs.gasse.bis)/2, p1=kurs.ortBei(gm,-(kurs.breiteBei(gm)+1.2)), gx=p1.x+OFF[0], gy=p1.y+OFF[1], q1=sgzIso(gx,gy,sgzH(gx,gy)), x1=SX(q1[0]), y1=SY(q1[1])-70*Zm;
      if(x1>-200&&x1<CW+200&&y1>-60&&y1<CH+60)sgzPille(c,"Wechselgasse für alle "+S.N,x1,y1,13*U,"rgba(240,195,90,.55)",1.2*U,"rgba(8,11,17,.7)","#f4e6c4");
    }
    ab('schilder');
    if(s.anzeige)s.anzeige.zeichnen(c,SX,SY,Zm,U,CW,CH);
    ab('anzeige');
    // Vignette
    // Vignette nur als vier Randstreifen (ein Vollbild-Verlauf kostete in der Software-Zeichnung 3,5 ms je Bild)
    if(!s.vignette||s.vignette.w!==CW||s.vignette.h!==CH){
      const bx=Math.round(CW*0.12), by=Math.round(CH*0.16), mk=(x0,y0,x1,y1)=>{ const v=c.createLinearGradient(x0,y0,x1,y1); v.addColorStop(0,"rgba(0,0,0,.42)"); v.addColorStop(1,"rgba(0,0,0,0)"); return v; };
      s.vignette={w:CW,h:CH,bx,by,l:mk(0,0,bx,0),r:mk(CW,0,CW-bx,0),o:mk(0,0,0,by),u:mk(0,CH,0,CH-by)};
    }
    { const v=s.vignette; c.fillStyle=v.o; c.fillRect(0,0,CW,v.by); c.fillStyle=v.u; c.fillRect(0,CH-v.by,CW,v.by); c.fillStyle=v.l; c.fillRect(0,v.by,v.bx,CH-2*v.by); c.fillStyle=v.r; c.fillRect(CW-v.bx,v.by,v.bx,CH-2*v.by); }
    // Stempel (Entwicklung)
    if(s.stempel){ const lead=rang.vorn, fn="600 "+14*U+"px 'Barlow Condensed',sans-serif"; sgzFont(c,fn); c.textAlign="left"; c.textBaseline="top";
      const tx="t "+S.t.toFixed(1)+" s · Spitze "+(lead?sgzMeta(lead.idx).kz:"-")+" · Zoom "+Zm.toFixed(2)+(s.karte?" · Karte":"");
      c.fillStyle="rgba(8,11,17,.7)"; c.fillRect(10*U,10*U,sgzBreite(c,tx,fn)+16*U,24*U); c.fillStyle="#f4e6c4"; c.fillText(tx,18*U,15*U); }
    ab('rest');
    const ms=performance.now()-t0; s.fps.n++; s.fps.summeMs+=ms; if(ms>s.fps.maxMs)s.fps.maxMs=ms;
  }

  // ---- STEUERUNG -------------------------------------------------------------------------------------------------------------------------
  function sgzGroesse(){
    const cv=sgz.cv; if(!cv)return;
    const dpr=Math.min(2,window.devicePixelRatio||1), w=Math.max(320,Math.round(window.innerWidth*dpr)), h=Math.max(200,Math.round(window.innerHeight*dpr));
    if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; sgz.vignette=null; }
    sgz.cw=w; sgz.ch=h; sgz.dpr=dpr; sgz.c=cv.getContext("2d");
  }
  function sgzRecMessbild(){
    const s=sgz, S=s.S, rec=s.rec; if(!rec)return;
    const CW=s.cw, CH=s.ch, K=s.kam, kurs=S.kurs, laeufer=[];
    for(const u of S.laeufer){
      const g=u.sg, st=g.st; if(st==="bank"&&Math.abs(g.d)>kurs.breiteBei(g.sAbs)+1)continue;
      const lg=sgzLage(u,S), f=sgzFigurVon(u), st2=(st==="warte"||st==="bank")?"warte":(st==="ziel"?"ziel":"lauf");
      // Wartende, die von der Bank zur Wartestelle gehen (oder zurueck), und Abgeloeste auf dem Weg zur Bank ("aus") und die Anlaufenden in der Wechselgasse ("anlauf": Seitenschritte, dann Stand, Blick dreht erst beim Stehen) gehen frei: Sperre "gang" (Weg- und Blickpruefung lassen sie aus)
      laeufer.push({id:u.id,x:+((lg.ix-K.x)*K.z+CW/2).toFixed(2),y:+((lg.iy-K.y)*K.z+CH*.5).toFixed(2),wx:+lg.ix.toFixed(3),wy:+lg.iy.toFixed(3),st:st2,stRoh:st,sperre:(st==="aus"||st==="anlauf"||(st2==="warte"&&(f.vm>0.7||Math.abs(u.sg.sAbs-u.sg.ziel.s)>0.3||Math.abs(u.sg.d-u.sg.ziel.d)>0.3)))?"gang":null,
        blick:figurHatDiagonale(f.st)?10+f.blick.k:f.blick.r4,dd:+(Math.abs(g.d)-kurs.breiteBei(g.sAbs)).toFixed(3),pos:+(g.sAbs/(S.L*SG.runden)).toFixed(5)});
    }
    rec.bilder.push({t:+S.t.toFixed(3),fig:+(52*K.z*SGZ.figG).toFixed(2),kamera:[+K.x.toFixed(2),+K.y.toFixed(2)],einstellung:s.karte?"karte":"folge",stufe:"gruppe",laeufer,...(s.anzeige&&!s.karte?s.anzeige.messInfo():{})});
  }
  // Ein Anzeigeschritt: Motor mit fester Schrittweite, Kamera mit fester Schrittweite, Messbilder
  function sgzFortschritt(dt){
    const s=sgz, S=s.S; if(!S)return;
    let rest=dt;
    while(rest>1e-9&&!S.fertig){
      const d=Math.min(rest,SGZ.kamDt);
      sgzMotor(S,d); rest-=d;
      // Kontakt: ausserhalb des Bildes schwenkt die Kamera kurz hin (nur Anzeige); innerhalb bleibt sie bei der Gruppe
      while(s.kamEv<S.ereignisse.length){ const e=S.ereignisse[s.kamEv++]; if(!s.karte&&!s.anzeige&&(e.art==="ellbogen"||e.art==="verhaken"||e.art==="foul"||e.art==="abprall"))s.fokus={a:e.akteur,z:e.ziel,bis:e.t+SGZ.fokusS}; }
      s.kamAcc+=d; if(s.kamAcc>=SGZ.kamDt-1e-9){ s.kamAcc=0; sgzKameraSchritt(SGZ.kamDt); }
      if(s.rec&&S.t>=s.nextRec){ s.nextRec=S.t+s.spurDt; if(s.ohneZeichnen)sgzFigurenFortschreiben(S); sgzRecMessbild(); }
    }
  }
  function sgzSchleife(ms){
    const s=sgz; if(!s.aktiv)return;
    try{
      const dt=s.letzteMs?Math.min(0.1,(ms-s.letzteMs)/1000):0;
      if(s.letzteMs&&s.fps.t0)s.fps.abstand.push(ms-s.letzteMs); if(s.fps.abstand.length>6000)s.fps.abstand.shift();
      s.letzteMs=ms; if(!s.fps.t0)s.fps.t0=ms;
      if(s.auto&&!s.pause)sgzFortschritt(dt*s.tempo);
      sgzGroesse(); sgzBildZeichnen();
    }catch(e){ if(!s.fehlerGemeldet){ s.fehlerGemeldet=true; try{ console.warn("Staffel Zeichner: "+(e&&e.stack||e)); }catch(x){} } }
    s.raf=requestAnimationFrame(sgzSchleife);
  }
  function sgzAnhalten(){
    const s=sgz;
    s.aktiv=false; if(s.raf){ cancelAnimationFrame(s.raf); s.raf=0; }
    if(s.cv&&s.cv.parentNode)s.cv.parentNode.removeChild(s.cv);
    s.cv=null; s.c=null;
    if(s.anzeige){ s.anzeige=null; if(typeof sgaStop==="function")sgaStop(); }
    if(s.zurueck){ const z=s.zurueck; s.zurueck=null; try{ z(); }catch(e){} }
    s.S=null; s.fokus=null; s.kamEv=0; s.figuren.clear(); s.schildLage.clear(); s.evPos=0; s.evAktiv=[]; s.rec=null; s.kam.init=false; s.vignette=null; s.tFrame=0; s.karte=false; s.engine=false; s.zk=1; s.uText=0;
    if(s.fenster){ window.removeEventListener("resize",s.fenster); s.fenster=null; }
  }
  // opt: {teams:[Kader je Team], k, saat, formSaat, platzJeTeam, namen:[...], farben:[...], karte, auto (Standard true), tempo, spur (Messbilder aufnehmen), stempel, maxT, startFolge}
  async function sgzZeigen(opt){
    const o=opt||{};
    sgzAnschlussAbbau(); sgzAnhalten();
    if(!Array.isArray(o.teams)||o.teams.length<2)throw new Error("staffelGross.zeigen: braucht teams (mindestens 2 Kader).");
    const s=sgz, M=MOTOREN.staffel;
    // Zustand sichern wie staffelGrossLauf (und in anhalten() wieder herstellen)
    const g=M.sichern(); M.vorher();
    const placeVorher={...place}, persVorher={...persOf}, stummVorher=stumm, formVorher=FORMKARTE, zustandVorher=staffelGrossZustand, jeTeamVorher=bahnPodJeTeam;
    s.zurueck=()=>{
      stumm=stummVorher; bahnPodKader=null; bahnPodJeTeam=jeTeamVorher; FORMKARTE=formVorher; staffelGrossZustand=zustandVorher;
      for(const k in place)delete place[k]; Object.assign(place,placeVorher);
      for(const k in persOf)delete persOf[k]; Object.assign(persOf,persVorher);
      M.zurueck(g);
    };
    let S;
    try{
      const kader=o.teams.map(k=>mitKit(k));
      for(const k in place)delete place[k];
      for(const pl of (o.platzJeTeam||[]))if(pl)for(const name in pl)place[name]=pl[name];
      for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
      FORMKARTE={...FORMKARTE};
      if(o.formSaat!=null)mdffaFormkartenFuer(kader,normalisiereSaat(o.formSaat));
      if(Number.isInteger(o.k)&&o.k>=1)bahnPodJeTeam=o.k;
      bahnPodKader=kader; stumm=true;
      S=staffelGrossBauen(kader,o.saat==null?1:o.saat,o);
    }catch(e){ sgzAnhalten(); throw e; }
    s.S=S;
    { const farben=o.teams.map((_,i)=>(o.farben&&o.farben[i])||SGZ_FARBEN[i%SGZ_FARBEN.length]), mk=sgzMerkmale(farben), nam=o.teams.map((_,i)=>(o.namen&&o.namen[i])||("Team "+(i+1))), kz=sgzKuerzelListe(nam,o.kuerzel);
      s.meta=o.teams.map((_,i)=>({name:(o.namen&&o.namen[i])||null,farbe:farben[i],kz:kz[i],merkmal:mk[i]})); s.schildLage=new Map(); }
    s.karte=!!o.karte; s.auto=o.auto!==false; s.tempo=o.tempo||1; s.stempel=o.stempel===true||(o.stempel!==false&&o.anzeige===false); s.messen=!!o.messen; s.pause=false; s.kamAcc=0; s.letzteMs=0; s.evPos=0; s.evAktiv=[]; s.tFrame=0; s.fokus=null; s.kamEv=0;
    s.fps={n:0,summeMs:0,maxMs:0,abstand:[],t0:0,ab:{}};
    s.rec=o.spur?{saat:S.saat,bilder:[]}:null; s.nextRec=0;
    // Leinwand ueber der Seite (die Engine malt auf ihrer eigenen Leinwand weiter; hier ist ein eigenes Bild, das nichts davon beruehrt)
    const cv=document.createElement("canvas"); cv.id="staffelGrossLw"; cv.setAttribute("aria-label","Große Staffel");
    cv.style.cssText="position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:99998;background:#0d0605;image-rendering:auto";
    document.body.appendChild(cv); s.cv=cv; sgzGroesse();
    s.fenster=()=>{ sgzGroesse(); if(!s.auto||s.pause)sgzBildZeichnen(); }; window.addEventListener("resize",s.fenster);
    // Bilder laden und warten: Boden, Weg, Requisiten, alle Figuren dieses Rennens
    sgzBilderStart(S.saat);
    const namen=[...new Set(S.laeufer.map(u=>u.n))];
    if(typeof pixelFigurLaden==="function")for(const n of namen)pixelFigurLaden(n);
    const frist=Date.now()+(o.warteMs||40000);
    await new Promise((fertig)=>{ const pruef=()=>{ const figurenDa=typeof pixelFigurGeladen!=="function"||namen.every(n=>pixelFigurGeladen(n)); if((sgzOffen<=0&&figurenDa)||Date.now()>frist||!s.S)fertig(); else setTimeout(pruef,50); }; pruef(); });
    if(!s.S)return null;
    if(!sgzB("boden")||!sgzB("weg"))throw new Error("staffelGross.zeigen: Boden-/Wegbild nicht geladen.");
    s.welt=sgzWeltBauen(S.kurs,S.saat);
    // Scheibe 3: Anzeige (Rangturm, Karte, Chips) und Regie-Kamera; `anzeige:false` schaltet sie ab (Scheibe-2-Kamera)
    s.anzeige=(o.anzeige!==false&&typeof sgaStart==="function")?sgaStart(o,S):null;
    sgzKameraSchritt(SGZ.kamDt);
    if(s.rec)sgzRecMessbild();
    s.aktiv=true; sgzBildZeichnen();
    s.raf=requestAnimationFrame(sgzSchleife);
    return {ok:true,namen:namen.length};
  }
  function sgzVor(sek){
    const s=sgz; if(!s.S)return null;
    sgzFortschritt(Math.max(0,sek||0)); sgzGroesse(); sgzBildZeichnen();
    return {t:+s.S.t.toFixed(3),fertig:s.S.fertig};
  }
  const sgzKameraSteuerung=Object.freeze({
    karte(an){ sgz.karte=an!==false; return sgz.karte; },
    folge(){ sgz.karte=false; return false; },
    sofort(){ if(!sgz.S)return null; sgz.kam.init=false; sgzKameraSchritt(SGZ.kamDt); return {x:sgz.kam.x,y:sgz.kam.y,z:sgz.kam.z}; },
    zoom(z){ if(sgz.kam)sgz.kam.z=z; return sgz.kam.z; },
    lesen(){ return {x:sgz.kam.x,y:sgz.kam.y,z:sgz.kam.z,karte:sgz.karte}; }
  });
  function sgzFps(){
    const f=sgz.fps, a=f.abstand.slice().sort((x,y)=>x-y), n=a.length;
    return {bilder:f.n,zeichnenMsMittel:f.n?+(f.summeMs/f.n).toFixed(2):null,zeichnenMsMax:+f.maxMs.toFixed(2),abstandMsMittel:n?+(a.reduce((x,y)=>x+y,0)/n).toFixed(2):null,abstandMsMedian:n?+a[Math.floor(n/2)].toFixed(2):null,
      abstandMsP95:n?+a[Math.floor(n*0.95)].toFixed(2):null,abstandMsMax:n?+a[n-1].toFixed(2):null,abschnitte:Object.fromEntries(Object.entries(f.ab).map(([k,v])=>[k,+(v/Math.max(1,f.n)).toFixed(2)])),fpsMittel:n?+(1000/(a.reduce((x,y)=>x+y,0)/n)).toFixed(1):null};
  }

  // ---- SICHT-SPUR (lib/battle/sicht-waechter.ts, SichtSpur): Daten je Messbild, Kontakte und Uebergaben als Ereignisse -----------------------------
  // Der Eintrag in tests/arena-sicht-waechter.test.ts kommt mit der Anschluss-Scheibe. Aufnahme: zeigen({spur:true}) und das Rennen fahren; die
  // Ereignisse stammen aus den Ereignissen des Motors (ellbogen, verhaken, foul, abprall; Wechsel als "uebergabe"), der Bildabstand (bildPx) aus
  // dem Messbild zur Ereigniszeit (Fuesse beider Laeufer auf dem Schirm, mit Kamera).
  function staffelGrossSichtSpur(){
    const s=sgz, S=s.S, rec=s.rec; if(!S||!rec)return null;
    const bilder=rec.bilder, ereignisse=[];
    const naechst=(t)=>{ let best=null,bd=1e9; for(const b of bilder){ const d=Math.abs(b.t-t); if(d<bd){ bd=d; best=b; } } return best; };
    for(const e of S.ereignisse){
      let art=null,a=null,z=null,rm=0,bm=0;
      if(e.art==="ellbogen"||e.art==="verhaken"||e.art==="foul"||e.art==="abprall"){ art=e.art; a=e.akteur; z=e.ziel; rm=e.rechnungM; bm=e.bodenM; }
      else if(e.art==="wechsel"){ art="uebergabe"; a=e.ausId; z=e.einId; rm=e.abstandM; bm=e.abstandM; }
      if(!art)continue;
      const b=naechst(e.t); let bildPx=0;
      if(b){ const la=b.laeufer.find(q=>q.id===a), lz=b.laeufer.find(q=>q.id===z); if(la&&lz)bildPx=Math.hypot(la.x-lz.x,la.y-lz.y); }
      const ev={t:e.t,art,akteur:a,ziel:z,rechnungM:rm,bodenM:bm,bildPx:+bildPx.toFixed(2),dauerAnzS:art==="uebergabe"?0.7:0.5};
      // Gemeldete Kontakte filmt die Regie erst nach Meldeverzug und Schnitt (84-05: SGR.meldeVerzugS), mindestens 2 s lang: dann sind beide im Bild gefordert
      if(art!=="uebergabe"){ ev.kameraAbS=+(SGR.meldeVerzugS+0.35).toFixed(2); ev.dauerAnzS=+(SGR.meldeVerzugS+2.0).toFixed(2); }
      ereignisse.push(ev);
    }
    return {saat:rec.saat,kontakt:"ellbogen",iso:true,welt:(sgz.gebiet&&sgz.gebiet.id)||"wuestenpfad",gemalt:true,ds:1,blickStufen:8,blickGemischt:true,bildB:s.cw,bildH:s.ch,ereignisse,bilder};
  }

  // ---- ANSCHLUSS B1 (18.12.): das Liga-Rennen in der NORMALEN Arena -------------------------------------------------------------------------------
  // Mit dem Stempel staffelFormat=gross liefert der Host mehr als vier Teams (echterKader.bahnPodByDisciplineId.staffel, 16 Kader samt Saat, Aufstellung,
  // Formkarten). bahnPodAnzeigeKontext/-Bauen (84-01) rufen dann sgzAnschlussBauen statt build(): derselbe Motor (84-02) mit derselben Saat wie die Buchung
  // (staffelGrossLauf), aber im normalen Arena-Pfad: reset -> Bauen, loop -> stepSpurt (feste 1/60-Takte, Abspieltempo natuerlich: zeitFaktor() = 1),
  // draw() -> sgzBildZeichnen auf der Leinwand der Arena (#cv, 1240 x 470 logisch), schnellDurch/Tempo/Pause wie bei jeder Bahn, Ende ueber `done`
  // und renderEndstandBahn (Ergebnistafel mit allen Teams). Ohne den Stempel (vier Teams) wird nichts davon erreicht: sgzAnschlussAktiv() ist dann false
  // und jeder Haken in den gemeinsamen Modulen geht an der alten Stelle weiter. Der Zeichner mit eigener Leinwand (zeigen()) bleibt fuer Aufnahmen.
  //   Anzeige: Rangturm, Karte, Chips als DOM-Schicht ueber der Leinwand (84-04, Modus `im-host`), Schrift und Linien in Leinwandeinheiten
  //   (sgz.uText = Bildpunkte je 1/16 em), Zoom der Kamera mit sgz.zk (die Leinwand ist flacher als ein Vollbild).
  //   Mehrspieler: jeder Mensch sieht dasselbe Rennen (die Daten sind die der ganzen Liga); `eigeneSeite` kommt aus dem aktiven Team des jeweiligen Menschen (Host).
  var sgzAn=null;
  function sgzAnschlussAktiv(){ return !!sgzAn&&disc==="staffel"&&bahnPodAnzeigeAktiv()&&bahnPodAnzeige.kader===sgzAn.kader; }
  const sgzMotor=(S,d)=>{ S.acc+=d; let guard=0; while(S.acc>=SG.dt-1e-9&&!S.fertig&&guard++<600){ S.acc-=SG.dt; sgTick(S); } };

  function sgzAnschlussBauen(pod,kader){
    sgzAnschlussAbbau();
    bahnAktuelleSaat=pod.saat;
    const S=staffelGrossBauen(kader,pod.saat,{});
    const s=sgz, N=pod.teams.length;
    const nam=pod.teams.map((t,i)=>String((t&&t.name)||("Team "+(i+1)))), farben=pod.teams.map((t,i)=>(t&&t.farbe)||SGZ_FARBEN[i%SGZ_FARBEN.length]);
    const mk=sgzMerkmale(farben), kz=sgzKuerzelListe(nam,pod.teams.map(t=>t&&t.kurz));
    s.meta=nam.map((n,i)=>({name:n,farbe:farben[i],kz:kz[i],merkmal:mk[i]}));
    s.S=S; s.engine=true; s.zk=1.5; s.uText=0; s.karte=false; s.auto=false; s.stempel=false; s.messen=false; s.pause=false; s.tempo=1;
    s.kamAcc=0; s.letzteMs=0; s.evPos=0; s.evAktiv=[]; s.tFrame=0; s.fokus=null; s.kamEv=0; s.rec=null; s.nextRec=0; s.kam.init=false; s.vignette=null; s.welt=null;
    s.schildLage=new Map(); s.figuren.clear(); s.fehlerGemeldet=false; s.fps={n:0,summeMs:0,maxMs:0,abstand:[],t0:0,ab:{}};
    s.c=ctx; s.cw=W; s.ch=H; s.dpr=1;
    const eigen=Number.isInteger(pod.eigeneSeite)&&pod.eigeneSeite>=0&&pod.eigeneSeite<N?pod.eigeneSeite:null;
    const namen=[...new Set(S.laeufer.map(u=>u.n))];
    sgzAn={kader,pod,S,eigen,namen,ohneWelt:false,t0:Date.now(),hudT:0,feedPos:0,kaderTeams:[eigen==null?0:eigen,1],leiste:null,bildT:0};
    sgzBilderStart(S.saat);
    if(typeof pixelFigurLaden==="function")for(const n of namen)pixelFigurLaden(n);
    { const bh=document.getElementById("bahnHud"); if(bh)bh.hidden=true; }   // das Zwei-Team-Panel der Vier-Team-Staffel passt hier nicht
    s.anzeige=(typeof sgaStart==="function")?sgaStart({eigenesTeam:eigen},S):null;
    sgzKameraSchritt(SGZ.kamDt);
  }
  function sgzAnschlussAbbau(){
    const s=sgz;
    if(s.aktiv)sgzAnhalten();
    if(!sgzAn&&!s.engine)return;
    if(s.anzeige){ s.anzeige=null; if(typeof sgaStop==="function")sgaStop(); }
    if(sgzAn){ for(let i=4;i<SG.maxTeams;i++)delete VEREIN[i]; if(staffelGrossZustand===sgzAn.S)staffelGrossZustand=null; }
    s.engine=false; s.zk=1; s.uText=0; s.S=null; s.welt=null; s.c=null; s.fokus=null; s.kamEv=0; s.figuren.clear(); s.schildLage.clear(); s.evPos=0; s.evAktiv=[]; s.rec=null; s.kam.init=false; s.vignette=null; s.tFrame=0; s.karte=false;
    sgzAn=null;
  }
  // Start erst, wenn Boden, Weg, Requisiten und Figuren da sind (spielLaeuft wartet darauf, hoechstens FIGUREN_WARTE_MS); danach wird die Welt einmal gebaut.
  function sgzAnschlussBereit(){
    if(!sgzAnschlussAktiv())return true;
    const s=sgz, a=sgzAn;
    if(s.welt||a.ohneWelt)return true;
    const figurenDa=typeof pixelGrundGeladen!=="function"||a.namen.every(n=>pixelGrundGeladen(n));   // die Grundpose genuegt zum Start (wie der Anpfiff-Gate), Streifen kommen nach
    if((sgzOffen>0||!figurenDa)&&Date.now()-a.t0<40000)return false;
    if(!sgzB("boden")||!sgzB("weg")){ a.ohneWelt=true; return true; }
    try{ s.welt=sgzWeltBauen(a.S.kurs,a.S.saat); }catch(e){ a.ohneWelt=true; try{ console.warn("Staffel Welt: "+(e&&e.stack||e)); }catch(x){} }
    return true;
  }
  function sgzAnschlussZeichnen(){
    const s=sgz, a=sgzAn; if(!a)return;
    s.c=ctx; s.cw=W; s.ch=H; s.dpr=1;
    try{
      if(!sgzAnschlussBereit()||!s.welt){
        ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=1; ctx.fillStyle="#0d0605"; ctx.fillRect(0,0,W,H);
        ctx.fillStyle="#f4e6c4"; ctx.font="700 "+Math.round(H*.06)+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText(a.ohneWelt?"Die Strecke der Großen Staffel konnte nicht geladen werden":"Große Staffel · die Strecke wird aufgebaut …",W/2,H/2);
        return;
      }
      if(s.anzeige){ sgaMasse(); s.uText=sga.em/16; }
      sgzBildZeichnen();
    }catch(e){ if(!s.fehlerGemeldet){ s.fehlerGemeldet=true; try{ console.warn("Staffel Zeichnen: "+(e&&e.stack||e)); }catch(x){} } }
  }
  // Ein Tick der Arena (1/60 s): Motor, Kamera (30 Hz), Kommentar; am Ende `done` (die Schleife meldet Ende und Endstand ueber updateHudBahn).
  function sgzAnschlussSchritt(dt){
    const a=sgzAn, S=a.S; if(!S)return;
    if(!S.fertig){ sgzFortschritt(dt); kommentarStaffelBeobachten(); }
    if(S.fertig&&!done){ done=true; if(typeof sga!=="undefined"){ sga.letztDom=-1e9; sga.letztKarte=-1e9; } }
  }
  // Kader- und Wertungskacheln der Arena (zwei Kaesten): links das eigene Team, rechts der Fuehrende (ist das eigene Team vorn, der Zweite).
  function sgzKaderSeite(teamIndex,boxSeite){ const a=sgzAn; return !!a&&a.kaderTeams[boxSeite]===teamIndex; }
  function sgzKaderName(boxSeite){ const a=sgzAn, i=a?a.kaderTeams[boxSeite]:null, m=i!=null?sgz.meta[i]:null; return (m&&m.name)||(boxSeite===0?"Eigenes Team":"Gegner"); }
  function sgzSeitenFarbe(s){ const m=sgzAn?sgz.meta[s]:null; return m?m.farbe:null; }
  function sgzAnschlussHudDaten(){
    const a=sgzAn; if(!a||!a.S)return null;
    const g=staffelGrossHudDaten(a.S,{namen:sgz.meta.map(m=>m.name),farben:sgz.meta.map(m=>m.farbe)});
    if(g)g.eigeneSeite=a.eigen;
    return g;
  }
  const sgzZeitText=(sek)=>{ const m=Math.floor(sek/60), r=sek-m*60; return m+":"+(r<10?"0":"")+r.toFixed(1).replace(".",","); };
  // Punkte wie formatPunkte (lib/…): deutsches Komma, ganze Zahlen ohne ",0"
  const sgzPunkteText=(v)=>{ if(v==null)return "–"; const r=Math.round(v*10)/10; return Number.isInteger(r)?String(r):String(r).replace(".",","); };

  // Kopfzeile, Uhr, Ticker, Ende und Endstand (aus updateHudBahn); im Schnelldurchlauf erst am Ende (die Kopfzeile faellt dort nicht auf).
  function sgzAnschlussHud(){
    const a=sgzAn, S=a&&a.S; if(!S)return;
    const jetzt=performance.now(), ende=!!S.fertig&&!!done;
    if(schnelldurchAktiv&&!ende)return;
    if(!ende&&jetzt-a.hudT<180)return;
    a.hudT=jetzt;
    const g=sgzAnschlussHudDaten(); if(!g)return;
    { const bh=document.getElementById("bahnHud"); if(bh&&!bh.hidden)bh.hidden=true; }
    textWenn(document.getElementById("clock"),Math.floor(S.t/60)+":"+String(Math.floor(S.t%60)).padStart(2,"0"));
    textWenn(document.getElementById("phase"),done?"beendet":(running?("läuft"+anzeigeBremseWort()):"bereit"));
    if(done)textWenn(document.getElementById("play"),"Vorbei");
    textWenn(document.getElementById("klsuffix"),"Große Staffel · "+S.N+" Teams · Runde "+g.runde+" von "+g.runden+(done?"":" · vorläufig"));
    const vorn=g.pod.teams[0], eig=g.pod.teams.find(t=>t.seite===a.eigen)||null;
    const scoreEl=document.getElementById("score");
    if(scoreEl&&vorn){ textWenn(scoreEl,(done?"Sieger: ":"Vorn: ")+vorn.name+(done?" ("+sgzZeitText(S.teams[vorn.seite].zielzeit||S.t)+")":" ("+vorn.anzeige+")")); scoreEl.style.color=vorn.farbe; }
    // Kacheln: links das eigene Team, rechts der Fuehrende
    a.kaderTeams=[a.eigen!=null?a.eigen:(vorn?vorn.seite:0), (vorn&&vorn.seite!==a.eigen)?vorn.seite:(g.pod.teams[1]?g.pod.teams[1].seite:0)];
    // Kopfleiste: Rennen, Fuehrender, eigenes Team
    sgzLeisteZeigen([
      {farbe:"#f4e6c4",name:"Runde "+g.runde+" von "+g.runden,stand:g.uhr,pct:Math.round(g.fortschritt*100),zusatz:done?"Ziel":""},
      vorn?{farbe:vorn.farbe,name:"1. "+vorn.name,stand:vorn.anzeige,pct:vorn.pct,zusatz:done&&vorn.liga!=null?"+"+sgzPunkteText(vorn.liga)+" Pkt":""}:null,
      eig?{farbe:eig.farbe,name:eig.platz+". "+eig.name+" (dein Team)",stand:eig.anzeige,pct:eig.pct,zusatz:done&&eig.liga!=null?"+"+sgzPunkteText(eig.liga)+" Pkt":""}:null
    ].filter(Boolean));
    // Ticker: Fuehrungswechsel, Stab faellt, Zieleinlauf
    while(a.feedPos<S.ereignisse.length){
      const e=S.ereignisse[a.feedPos++], tn=(i)=>(sgz.meta[i]&&sgz.meta[i].name)||("Team "+(i+1)), seite=e.team===a.eigen?0:1;
      if(e.art==="fuehrungswechsel"&&e.vorher!=null)feed(seite,tn(e.team)+" übernimmt die Spitze (Runde "+((e.runde||0)+1)+").",true,undefined,"fuehrungswechsel");
      else if(e.art==="verletzung"){ momentVerletzt.add(e.laeufer); feed(seite,verletzungsSatz(e.laeufer,e.vonName,e.wie,e.diagnose,e.raus),true,undefined,"verletzt",undefined,e.laeufer); }
      else if(e.art==="ruf")feed(seite,sozGrund("helfen",e.laeufer,e.zielName,e.w)+".",false,undefined,"zwischenstand");
      else if(e.art==="stab_faellt")feed(seite,e.laeufer+" lässt den Stab fallen ("+tn(e.team)+").",false);
      else if(e.art==="ziel"&&e.platz<=3)feed(seite,tn(e.team)+" erreicht das Ziel als "+e.platz+".",e.platz===1);
    }
    if(done&&!bahnEndeGemeldet){
      bahnEndeGemeldet=true;
      feed(eig&&eig.seite===a.eigen?0:1,(vorn?vorn.name+" gewinnt die Große Staffel":"Rennen beendet")+(eig?" — "+a.pod.teams[eig.seite].name+" auf Platz "+eig.platz:"")+".",true,undefined,"endstand");
      endstandVormerken(renderEndstandBahn,null);
    }
    endstandNachlaufPruefen();
    renderWertungTabelle();
    renderKader();
  }
  // Kopfleiste (wie die Vier-Team-Leiste, 84-01): bahnPodLeisteAus() raeumt sie beim Abbau weg
  function sgzLeisteZeigen(boxen){
    const sl=document.querySelector(".scoreline"); if(!sl||!sl.parentNode)return;
    let leiste=document.getElementById("bahnPodLeiste");
    if(!leiste){
      leiste=document.createElement("div"); leiste.id="bahnPodLeiste"; leiste.className="bahnpod-leiste"; sl.parentNode.insertBefore(leiste,sl.nextSibling);
      for(const id of BAHN_POD_LEISTE_VERSTECKT){ const e=document.getElementById(id); if(e)e.style.display="none"; }
      const hp=document.querySelector(".hpbars"); if(hp)hp.style.display="none";
      sl.style.gridTemplateColumns="1fr";
    }
    leiste.style.gridTemplateColumns="repeat("+boxen.length+",minmax(0,1fr))";
    const key=JSON.stringify(boxen); if(leiste.dataset.letzt===key)return; leiste.dataset.letzt=key; leiste.textContent="";
    for(const b of boxen){
      const box=document.createElement("div"); box.className="bahnpod-team"; box.style.setProperty("--bp-c",b.farbe);
      const mk=(klasse,text)=>{ const d=document.createElement("div"); d.className=klasse; d.textContent=text; box.appendChild(d); return d; };
      mk("bp-name",b.name); mk("bp-stand",b.stand); const z=mk("bp-ziel",b.pct+" % der Strecke"); if(b.zusatz){ const l=document.createElement("span"); l.className="bp-liga"; l.textContent=b.zusatz; z.appendChild(l); }
      const bal=document.createElement("div"); bal.className="bp-balken"; const f=document.createElement("s"); f.style.width=Math.max(0,Math.min(100,b.pct))+"%"; bal.appendChild(f); box.appendChild(bal);
      leiste.appendChild(box);
    }
  }
  // Endstand: alle Teams der Liga in zwei Tafeln (Plaetze 1 bis N/2 links, der Rest rechts), das eigene Team golden
  function sgzAnschlussEndstand(){
    const a=sgzAn, S=a.S, erg=staffelGrossErgebnis(S), N=erg.teams.length;
    const reihe=erg.teams.slice().sort((x,y)=>x.platz-y.platz||x.side-y.side), sieger=reihe[0];
    const tn=(i)=>(sgz.meta[i]&&sgz.meta[i].name)||erg.teams[i].name;
    const banner=document.getElementById("esieger");
    banner.textContent=(sieger?tn(sieger.side).toUpperCase()+" SIEGER — ":"")+"Große Staffel · "+N+" Teams"+(sieger&&sieger.zielzeit!=null?" · "+sgzZeitText(sieger.zielzeit):"");
    setzeEsiegerKlasse(null);
    const haelfte=Math.ceil(N/2), teile=[reihe.slice(0,haelfte),reihe.slice(haelfte)];
    const vorne=reihe[0]&&reihe[0].zielzeit!=null?reihe[0].zielzeit:null;
    [["etafelL",teile[0]],["etafelR",teile[1]]].forEach(([id,liste])=>{
      const box=document.getElementById(id); box.textContent=""; box.hidden=!liste.length; if(!liste.length)return;
      const t=el("table","sg-tafel"), kopf=el("tr"); for(const lab of ["Platz","Team","Zeit","Punkte","Bilanz"]){ const h=el("th",null,lab); if(lab==="Team")h.style.textAlign="left"; kopf.appendChild(h); }
      const th=el("thead"); th.appendChild(kopf); t.appendChild(th);
      const tb=el("tbody");
      for(const r of liste){
        const tr=el("tr",r.side===a.eigen?"sg-eigen":null);
        const zeit=r.ueberrundet?("+"+(SG.runden-r.runden)+(SG.runden-r.runden>1?" Runden":" Runde")):(r.zielzeit==null?"—":(r===reihe[0]||vorne==null?sgzZeitText(r.zielzeit):"+"+(r.zielzeit-vorne).toFixed(1).replace(".",",")+" s"));
        const namenZelle=el("td",null,tn(r.side)); namenZelle.style.color=sgz.meta[r.side]?sgz.meta[r.side].farbe:""; namenZelle.style.textAlign="left";
        tr.appendChild(el("td",null,String(r.platz))); tr.appendChild(namenZelle); tr.appendChild(el("td",null,zeit));
        tr.appendChild(el("td",null,sgzPunkteText(r.ligaPunkte))); tr.appendChild(el("td",null,r.bilanz==null?"–":r.bilanz));
        if(r.side===a.eigen){ tr.style.background="rgba(240,195,90,.18)"; tr.style.outline="1px solid #f0c35a"; }
        tb.appendChild(tr);
      }
      t.appendChild(tb); box.appendChild(t);
    });
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ---- SICHT-SPUR OHNE LEINWAND (Sicht-Waechter, Node-Motor): ein ganzes Liga-Rennen, Schritt fuer Schritt, mit der Regie-Kamera der Arena ---------------------------------
  // Gleiche Geometrie wie die sichtbare Arena (Leinwand 1240 x 470, Zoomfaktor 1,5, Rangturm links wie bei einer Leinwand von 1700 x 644 Bildschirmpunkten), aber ohne
  // DOM, Bilder und Zeichnen: nur Motor (sgzFortschritt), Regie (84-05) und Messbilder (sgzRecMessbild). Stellt place/persOf/Formkarten danach wieder her.
  // opt: {teams, k, saat, formSaat, platzJeTeam, spurDt (Sekunden zwischen Messbildern, Standard 0,1), maxT}
  function sgzSichtLauf(opt){
    const o=opt||{};
    if(!Array.isArray(o.teams)||o.teams.length<2)throw new Error("staffelGross.sichtLauf: braucht teams (mindestens 2 Kader).");
    sgzAnschlussAbbau(); sgzAnhalten();
    const s=sgz, M=MOTOREN.staffel, g=M.sichern(); M.vorher();
    const placeVorher={...place}, persVorher={...persOf}, stummVorher=stumm, formVorher=FORMKARTE, zustandVorher=staffelGrossZustand, jeTeamVorher=bahnPodJeTeam;
    try{
      const kader=o.teams.map(k=>mitKit(k));
      for(const k in place)delete place[k];
      for(const pl of (o.platzJeTeam||[]))if(pl)for(const name in pl)place[name]=pl[name];
      for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
      FORMKARTE={...FORMKARTE};
      if(o.formSaat!=null)mdffaFormkartenFuer(kader,normalisiereSaat(o.formSaat));
      if(Number.isInteger(o.k)&&o.k>=1)bahnPodJeTeam=o.k;
      bahnPodKader=kader; stumm=true;
      const S=staffelGrossBauen(kader,o.saat==null?1:o.saat,o);
      const nam=o.teams.map((_,i)=>(o.namen&&o.namen[i])||("Team "+(i+1))), farben=o.teams.map((_,i)=>SGZ_FARBEN[i%SGZ_FARBEN.length]), mk=sgzMerkmale(farben), kz=sgzKuerzelListe(nam,null);
      s.S=S; s.meta=nam.map((n,i)=>({name:n,farbe:farben[i],kz:kz[i],merkmal:mk[i]})); s.schildLage=new Map(); s.figuren.clear();
      s.engine=false; s.zk=1.5; s.uText=0; s.karte=false; s.auto=false; s.stempel=false; s.messen=false; s.pause=false; s.kamAcc=0; s.evPos=0; s.evAktiv=[]; s.tFrame=0; s.fokus=null; s.kamEv=0;
      s.spurDt=o.spurDt||0.1; s.cw=1240; s.ch=470; s.dpr=1; s.kam.init=false; s.welt=null;
      s.rec={saat:S.saat,bilder:[]}; s.nextRec=0; s.ohneZeichnen=true;
      s.anzeige=sgaKopflos(S,1240,470,1700,644);
      sgzKameraSchritt(SGZ.kamDt); sgzFigurenFortschreiben(S); sgzRecMessbild();
      const maxT=o.maxT||S.maxT; let n=0;
      while(!S.fertig&&S.t<maxT&&n++<4e6)sgzFortschritt(SGZ.kamDt);
      return staffelGrossSichtSpur();
    } finally {
      s.ohneZeichnen=false; s.rec=null; s.anzeige=null; s.S=null; s.zk=1; s.spurDt=SGZ.spurDt; s.kam.init=false; s.figuren.clear(); s.schildLage.clear(); s.evPos=0; s.evAktiv=[]; s.fokus=null; s.kamEv=0; s.tFrame=0;
      stumm=stummVorher; bahnPodKader=null; bahnPodJeTeam=jeTeamVorher; FORMKARTE=formVorher; staffelGrossZustand=zustandVorher;
      for(const k in place)delete place[k]; Object.assign(place,placeVorher);
      for(const k in persOf)delete persOf[k]; Object.assign(persOf,persVorher);
      M.zurueck(g);
    }
  }

  // ---- SONDEN der sichtbaren Grossen Staffel (Anschluss B1): nur Lesen, kein rr(), kein Eingriff in Motor oder Wertung ---------------------------------
  // Aufgerufen wird die Funktion an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenStaffelGross()` in das window.__arena-Literal (Waechter
  // tests/arena-sonden-schluessel.test.ts). Der Entwickler-Haken `window.__arena.staffelGross` (zeigen/vor/bild ... fuer Aufnahmen) bleibt eine nicht aufzaehlbare Eigenschaft.
  function sondenStaffelGross(){ return {
    // Stand des SICHTBAREN Liga-Rennens in der Arena (null, wenn gerade keins laeuft): Zeit, Fertig, eigenes Team, Plaetze und Anzeige-Zustand
    staffelGrossAnzeigeStand:()=>{
      if(!sgzAnschlussAktiv())return null;
      const a=sgzAn, S=a.S, h=staffelGrossHudDaten(S,{namen:sgz.meta.map(m=>m.name),farben:sgz.meta.map(m=>m.farbe)});
      return {t:+S.t.toFixed(3),fertig:!!S.fertig,done:!!done,N:S.N,laeufer:S.laeufer.length,eigeneSeite:a.eigen,welt:!!sgz.welt,gebiet:(sgz.gebiet&&sgz.gebiet.id)||null,ohneWelt:!!a.ohneWelt,
        kaderTeams:a.kaderTeams.slice(),rangturm:sga.aktiv?sga.zeilen.length:0,zoomFaktor:sgz.zk,
        teams:h.pod.teams.map(t=>({seite:t.seite,name:t.name,platz:t.platz,anzeige:t.anzeige,ligaVorschau:t.ligaVorschau,bilanz:t.bilanz,liga:t.liga}))};
    },
    // Ergebnis des sichtbaren Rennens wie die Buchung es liest (staffelGrossErgebnis); null ohne sichtbares Rennen. Nach `done` ist es dasselbe Rennen wie spieleStaffelGross.
    staffelGrossAnzeigeErgebnis:()=>sgzAnschlussAktiv()?staffelGrossErgebnis(sgzAn.S):null
  }; }

  // ---- ENTWICKLER-HAKEN erweitern (s. Kopfkommentar; der Haken aus 84-02 bleibt, es kommen Eintraege dazu) -----------------------------------------
  (function staffelGrossZeichnerHaken(){
    try{
      if(typeof window==="undefined")return;
      const zusatz={zeigen:sgzZeigen,anhalten:sgzAnhalten,vor:sgzVor,bild:()=>{ sgzGroesse(); sgzBildZeichnen(); return true; },kamera:sgzKameraSteuerung,
        sichtSpur:staffelGrossSichtSpur,sichtLauf:sgzSichtLauf,fps:sgzFps,zustand:()=>sgz.S,pause:(an)=>{ sgz.pause=an!==false; return sgz.pause; },
        stand:undefined};
      delete zusatz.stand;
      const erweitern=(v)=>{
        const alt=v&&v.staffelGross; if(!alt)return;
        Object.defineProperty(v,"staffelGross",{value:Object.freeze(Object.assign({},alt,zusatz)),enumerable:false,writable:true,configurable:true});
      };
      if(window.__arena){ erweitern(window.__arena); return; }
      const d=Object.getOwnPropertyDescriptor(window,"__arena");
      if(d&&d.set){
        Object.defineProperty(window,"__arena",{configurable:true,enumerable:true,get:d.get,set(v){ d.set.call(window,v); erweitern(window.__arena); }});
      }
    }catch(e){}
  })();
