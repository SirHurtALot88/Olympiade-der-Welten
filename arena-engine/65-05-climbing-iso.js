  // <hash-aus> CLIMBING ISO-WAND (22.12.): die Canyon-Rechnung auf der neuen Buehne (isometrische Wand mit Absaetzen, Boden-Raute, Publikum).
  // Vorlage: public/mockups/climbing-varianten-15-12.html, Reiter A. REINE ANZEIGE: liest nur den gebuchten Canyon-Zustand (CANYON, LAEUFER),
  // kein rr(), kein Feld an Laeufern oder Kletterern (nur modulweite Speicher). Die Orte kommen unveraendert aus canyonSicht()/canyonBildPunkt()
  // (Wandbild-Punkte u,v) und werden hier nur noch in die Raute gelegt. Standard ist die NEUE Buehne. Zurueck zur alten Ansicht:
  // ?climbing=alt in der Adresse oder localStorage "olyClimbingIso"="0" (Sonde climbingIsoQa(false)).
  // Nicht gezeigt, weil nicht gerechnet: begrenztes Seil (ziehen oder warten), Steine treten, Seil kappen, Wandrichter, Boulder-Halle.
  let ciQa=null;                                                          // true/false = Sichtpruefung, null = Schalter lesen
  function climbingIsoAktiv(){
    if(ciQa!==null)return ciQa;
    try{
      const m=/[?&]climbing=(iso|alt)\b/.exec((typeof location!=="undefined"&&location.search)||"");
      if(m)return m[1]==="iso";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyClimbingIso")==="0");
    }catch(e){ return true; }
  }
  // Raute: Wandachse u laeuft nach rechts unten (K), Tiefe d (aus der Wand heraus) nach links unten, v ist die Hoehe (nach unten positiv).
  const CI=Object.freeze({SU:1.45, SV:0.88, K:0.11, DX:-0.62, DY:0.55, FIG:92, BODEN:600, TIEFE:215, DECKE:104, METER:20, ZMAX:0.95});
  const ciP=(u,v,d)=>[u*CI.SU+(d||0)*CI.DX, u*CI.SU*CI.K+v*CI.SV+(d||0)*CI.DY];
  const ciKlemm=(v,a,b)=>v<a?a:v>b?b:v;
  const ciHash=(a,b)=>{ let h=Math.imul((a|0)*374761393+(b|0)*668265263,1274126177); h=(h^(h>>>13))>>>0; return (Math.imul(h,1103515245)>>>0)/4294967296; };
  const ciGebiete=()=>bahnCanyonLang?CANYON_LANG.N:1;
  const ciMeter=(v)=>Math.max(0,(CANYON_BILD.FUSS-v)/(CANYON_BILD.FUSS-16)*CI.METER);
  // WAND STRECKEN: das Wandbild draengt Start und linken Quergang auf wenige Punkte (Motor-x 346..720 -> 168..298). Jedes Gebiet bekommt
  // deshalb eine eigene, stueckweise lineare Streckung der Waagerechten -- fuer ALLE Punkte gleich (Wege, Absaetze, Figuren, Seile), die
  // Hoehe bleibt unveraendert. Zusaetzlich faechern die Startlinien unterhalb des Bands auf (Gewicht 1 am Boden, 0 ab 130 Punkten darunter am Band).
  const CI_ZIEL=[150,450,560,665,780];
  function ciStreck(g,l){
    const q=[[-90,-90]].concat([346,720,915,1180,1512].map((mx,i)=>[canyonBandXg(g,mx),CI_ZIEL[i]]),[[890,900]]);
    if(l<=q[0][0])return q[0][1]+(l-q[0][0]);
    for(let i=1;i<q.length;i++)if(l<=q[i][0])return q[i-1][1]+(q[i][1]-q[i-1][1])*(l-q[i-1][0])/Math.max(1,q[i][0]-q[i-1][0]);
    return q[q.length-1][1]+(l-q[q.length-1][0]);
  }
  function ciFaecher(u,v){
    const g=bahnCanyonLang?ciKlemm(Math.floor((u+90)/CANYON_LANG.IX),0,CANYON_LANG.N-1):0, ox=g*CANYON_LANG.IX, l=u-ox;
    let x=ciStreck(g,l);
    const w=ciKlemm((v-CANYON_BILD.BAND)/130,0,1);
    if(w>0){
      const a=ciStreck(g,canyonBandXg(g,228)), b=ciStreck(g,canyonBandXg(g,705));
      const f=x<a?x-a+30:x>b?x-b+720:30+(x-a)*690/Math.max(1,b-a);
      x+=w*(f-x);
    }
    return ox+x;
  }
  const ciPunkt=(u,v,d)=>ciP(ciFaecher(u,v),v,d);

  const ciSt={bake:null, schluessel:"", bilder:Object.create(null), geladen:false, kam:null, letzteUz:null, letzteWandMs:null, fuer:null,
    gelesen:0, nach:0, vorab:0, rufe:[], wellen:[], staub:[], orte:new Map(), blick:new Map(), vorne:new Map(), nah:new Map(), rohX:new Map(), sieger:new Map(), ersatz:null, ersatzMass:new Map(), frei:null, freiT:0, schattenLw:null, jubel:-9};
  function ciBilderLaden(){
    canyonBilderLaden();
    if(ciSt.geladen)return; ciSt.geladen=true;
    for(const [n,pfad] of [["pub_a","../sprites/arena/tdm/publikum_sitz_a.png"],["pub_b","../sprites/arena/tdm/publikum_sitz_b.png"],
      ["jub_a","../sprites/arena/tdm/publikum_jubel_a.png"],["jub_b","../sprites/arena/tdm/publikum_jubel_b.png"],["bloecke","../sprites/arena/climbing/canyon_bloecke.png"]])
      ciSt.bilder[n]=engineBild(pfad);
  }
  const ciBild=(n)=>{ const im=ciSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };
  const ciDa=(n)=>canyonDa(n)?canyonBild[n]:null;
  function ciPoly(g,pts,fill,stroke,lw){
    g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath();
    if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1; g.stroke(); }
  }
  // Felskante oben: fester Zackenzug je Gebiet (v in Wandbild-Punkten, etwas ueber dem Bildrand)
  function ciKante(g){
    const x0=g*CANYON_LANG.IX-26, x1=g*CANYON_LANG.IX+CANYON_BILD.B+26, out=[];
    for(let i=0,u=x0;u<x1;i++,u+=44)out.push([u,-6-ciHash(i,g+3)*16]);
    out.push([x1,-10]);
    return out;
  }
  const CI_TON=[ // je Gebiet: Plateau, Stirnseite, Kante, Boden hell, Boden dunkel, Fuge, Absatz oben, Absatz vorn
    {plateau:"#9c5a30",stirn:"#4a2314",kante:"#f0a86a",bh:"#b9713a",bd:"#6a3519",fuge:"rgba(40,14,4,.28)",ao:"#cf8a50",av:"#7a3d1f"},
    {plateau:"#cfe2f2",stirn:"#2c4a6b",kante:"#ffffff",bh:"#c9dcee",bd:"#6f8fb3",fuge:"rgba(20,45,80,.22)",ao:"#e4f1fb",av:"#5d81a8"},
    {plateau:"#59627a",stirn:"#20242f",kante:"#aeb9d2",bh:"#3f4a66",bd:"#20263a",fuge:"rgba(200,215,255,.10)",ao:"#c49a63",av:"#6a4a28"}];

  // ---------------- Wand je Gebiet (einmal gebacken) ----------------
  // Felsabsatz: schmale Leiste aus dem Gestein, unregelmaessige Vorderkante -- die Kletterer haengen an der Wand, nicht auf einem Steg
  function ciAbsatz(g,c,u0,u1,v,tief,dick){
    u0=ciFaecher(u0,v); u1=ciFaecher(u1,v);
    const T=CI_TON[g], hinten=[], vorn=[], unten=[];
    for(let i=0,u=u0;;i++,u+=26){
      const x=Math.min(u,u1), t=tief*(.55+ciHash(i,g+v)*.75), h=dick*(.7+ciHash(i,g+v+3)*.9);
      hinten.push(ciP(x,v,0)); const q=ciP(x,v+ciHash(i,g+v+9)*3,t); vorn.push(q); unten.push([q[0]-2,q[1]+h]);
      if(x>=u1)break;
    }
    ciPoly(c,vorn.concat(unten.map(p=>[p[0],p[1]+8]).reverse()),"rgba(14,5,4,.34)");
    ciPoly(c,vorn.concat([...unten].reverse()),T.av,"rgba(10,4,4,.75)",1.4);
    ciPoly(c,hinten.concat([...vorn].reverse()),T.ao,"rgba(10,4,4,.45)",1);
    c.strokeStyle=T.kante; c.lineWidth=1.3; c.beginPath(); vorn.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.stroke();
  }
  // Klettergriffe und Kreidespur entlang eines Wegs (Punkte in Wandbild-Koordinaten)
  function ciRoute(c,pts,farbe,blatt,saat,abstand,gr){
    const bild=ciDa(blatt), P=[];
    for(let i=0;i+1<pts.length;i++){
      const [a,b]=[pts[i],pts[i+1]], n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/8));
      for(let k=0;k<n;k++)P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);
    }
    P.push(pts[pts.length-1]);
    const Q=P.map(q=>ciPunkt(q[0],q[1],0));
    c.lineCap="round"; c.lineJoin="round";
    c.strokeStyle="rgba(20,8,6,.45)"; c.lineWidth=7; c.beginPath(); Q.forEach((q,i)=>i?c.lineTo(q[0],q[1]-8):c.moveTo(q[0],q[1]-8)); c.stroke();
    c.strokeStyle=farbe; c.lineWidth=2.6; c.setLineDash([3,9]); c.beginPath(); Q.forEach((q,i)=>i?c.lineTo(q[0],q[1]-8):c.moveTo(q[0],q[1]-8)); c.stroke(); c.setLineDash([]);
    let weg=abstand*.5, a=saat|0;
    for(let i=1;i<Q.length;i++){
      weg+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]);
      if(weg<abstand)continue; weg=0; a=(Math.imul(a,1664525)+1013904223)>>>0;
      const x=Q[i][0]+((a>>>8)%11)-5, y=Q[i][1]-10+((a>>>14)%9)-4, z=a%8, s=gr||17;
      c.fillStyle="rgba(14,5,4,.5)"; c.beginPath(); c.ellipse(x+2,y+4,s*.36,s*.24,0,0,7); c.fill();
      if(bild)c.drawImage(bild,(z%4)*32,Math.floor(z/4)*32,32,32,x-s/2,y-s/2,s,s); else { c.fillStyle=farbe; c.beginPath(); c.arc(x,y,s*.25,0,7); c.fill(); }
    }
  }
  function ciWegPunkte(g){
    const an=CANYON_GELAENDE[g].anker, ox=g*CANYON_LANG.IX, B=CANYON_BILD.BAND;
    const k=(n)=>[an[n][0]+ox,an[n][1]], band=(mx)=>[canyonBandXg(g,mx)+ox,B];
    return {
      kraft:[band(915),band(1180),k("1180,228"),k("1014,206"),k("998,150"),k("1040,84"),k("1075,60"),k("1200,46"),k("1328,14")],
      technik:[band(915),k("911,205"),k("915,104"),k("886,52"),k("1062,58"),k("1075,60")],
      ausdauer:[band(915),band(1512),k("1516,186"),k("1512,64"),k("1420,34"),k("1348,14")],
      obenrum:[band(720),k("738,296"),k("808,296"),band(828)]
    };
  }
  function ciGebietBacken(g,c,alle){
    const T=CI_TON[g], ox=g*CANYON_LANG.IX, B=CANYON_BILD.BAND, FUSS=CANYON_BILD.FUSS, unten=CI.BODEN;
    const kante=ciKante(g), u0=kante[0][0], u1=kante[kante.length-1][0];
    // Plateau oben und rechte Stirnseite: die Wand ist ein Felsblock, keine Flaeche
    const vorn=kante.map(q=>ciP(q[0],q[1],0)), hinten=kante.map(q=>ciP(q[0],q[1],-CI.DECKE)).reverse();
    ciPoly(c,vorn.concat(hinten),T.plateau,"rgba(14,5,4,.8)",2);
    for(let i=0;i<34;i++){ const u=u0+ciHash(i,g+11)*(u1-u0), d=-8-ciHash(i,g+29)*(CI.DECKE-20), p=ciP(u,-10,d); c.fillStyle="rgba(30,12,4,"+(.1+ciHash(i,7)*.2).toFixed(2)+")"; c.beginPath(); c.ellipse(p[0],p[1],5+ciHash(i,g)*12,3+ciHash(i,g+1)*5,0,0,7); c.fill(); }
    const r=kante[kante.length-1];
    ciPoly(c,[ciP(u1,r[1],0),ciP(u1,r[1],-CI.DECKE),ciP(u1,unten,-CI.DECKE),ciP(u1,unten,0)],T.stirn,"rgba(10,4,4,.9)",2);
    c.strokeStyle="rgba(0,0,0,.3)"; c.lineWidth=2; for(let v=60;v<unten;v+=58){ const a=ciP(u1,v+ciHash(v,g)*22,0), b=ciP(u1,v,-CI.DECKE); c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.stroke(); }
    // Vorderseite: Wandbild des Gebiets, in die Raute geschert
    c.save();
    c.beginPath(); vorn.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); const br=ciP(u1,unten,0), bl=ciP(u0,unten,0); c.lineTo(br[0],br[1]); c.lineTo(bl[0],bl[1]); c.closePath(); c.clip();
    c.fillStyle=T.stirn; c.fillRect(ciP(u0,0,0)[0]-10,ciP(u0,-60,0)[1],(u1-u0)*CI.SU+20,(u1-u0)*CI.SU*CI.K+unten+160);
    const wand=canyonWandGlatt(canyonWandGlatt(canyonSatzBild(g,"wand")||ciDa("wand")));
    if(wand){
      c.save(); const o=ciP(ox,0,0); c.transform(CI.SU,CI.SU*CI.K,0,CI.SV,o[0],o[1]);
      c.drawImage(wand,0,0,CANYON_BILD.B,600);
      for(const [sx,dx] of [[0,-30],[CANYON_BILD.B-30,CANYON_BILD.B]]){ c.drawImage(wand,sx,0,30,600,dx,0,30,600); }
      c.drawImage(wand,0,0,CANYON_BILD.B,40,-30,-34,CANYON_BILD.B+60,36);
      c.restore();
    }
    // Licht von links, Schatten am Fuss und an der rechten Kante
    const o0=ciP(u0,0,0), o1=ciP(u1,0,0);
    const lg=c.createLinearGradient(o0[0],0,o1[0],0); lg.addColorStop(0,"rgba(255,225,180,.12)"); lg.addColorStop(.6,"rgba(0,0,0,0)"); lg.addColorStop(1,"rgba(10,4,8,.34)");
    c.fillStyle=lg; c.fillRect(o0[0]-10,o0[1]-80,o1[0]-o0[0]+20,unten+(u1-u0)*CI.SU*CI.K+180);
    c.save(); c.transform(1,CI.SU*CI.K/CI.SU,0,1,0,0);
    const yb=unten*CI.SV, sg=c.createLinearGradient(0,yb-90,0,yb); sg.addColorStop(0,"rgba(10,4,6,0)"); sg.addColorStop(1,"rgba(10,4,6,.5)");
    c.fillStyle=sg; c.fillRect(o0[0],yb-90,o1[0]-o0[0],90); c.restore();
    c.restore();
    // Kante oben
    c.strokeStyle=T.kante; c.lineWidth=2.4; c.lineJoin="round"; c.beginPath(); vorn.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.stroke();
    c.strokeStyle="rgba(10,4,4,.85)"; c.lineWidth=2; c.beginPath(); c.moveTo(vorn[0][0],vorn[0][1]); c.lineTo(bl[0],bl[1]); c.stroke();
    // Ueberhang (Dach des Kraftwegs): Felsplatte steht aus der Wand, die Kletterer haengen darunter
    const W3=ciWegPunkte(g), an=CANYON_GELAENDE[g].anker;
    ciAbsatz(g,c,an["1014,206"][0]+ox+6,an["1180,228"][0]+ox-22,an["1014,206"][1]-4,30,13);
    // Band (Quergang), mit Rastplatz und Engstelle
    ciAbsatz(g,c,canyonBandXg(g,346)+ox-8,canyonBandXg(g,1600)+ox,B+2,13,9);
    const rast=canyonSatzBild(g,"rast"); if(rast){ const p=ciPunkt(canyonBandXg(g,470)+ox,B,6), w=68, h=rast.naturalHeight*w/rast.naturalWidth; c.drawImage(rast,p[0]-w/2,p[1]-h*.86,w,h); }
    const bloecke=ciBild("bloecke"); if(bloecke){ const p=ciPunkt(canyonBandXg(g,765)+ox,B,4), w=100, h=bloecke.naturalHeight*w/bloecke.naturalWidth; c.drawImage(bloecke,p[0]-w/2,p[1]-h*.8,w,h); }
    // Startlinien je Kletterer (nur erstes Gebiet: eigene Linie je Kletterer; danach die Linien der Gebiete 2 und 3)
    for(const K of alle){
      const mx=g===0?K.sx:canyonLaneSx(K,false), x=canyonBandXg(g,mx)+ox, w=g===0?K.wegStart:K.weg;
      const oben=g===0&&K.kamin?canyonBandXg(0,346):x, fuss=g===0&&K.kamin?canyonBandXg(0,342):x;
      ciRoute(c,[[fuss,FUSS-12],[oben,B+14]],CANYON_WEG_FARBE[w],CANYON_SAETZE[g].griffe[w]||CANYON_WEG_GRIFFE[w],K.u.id*977+13+g*57,42,15);
    }
    for(const w of ["kraft","technik","ausdauer"])ciRoute(c,w==="ausdauer"?W3[w].slice(1):W3[w].slice(1),CANYON_WEG_FARBE[w],CANYON_SAETZE[g].griffe[w]||CANYON_WEG_GRIFFE[w],g*31+w.length*7,30,19);
    // Seilbruecke des Technikwegs und Leiter des Ausdauerwegs
    const bruecke=canyonSatzBild(g,"bruecke")||ciDa("canyon_seilbruecke");
    if(bruecke){ const a=ciPunkt(an["886,52"][0]+ox,an["886,52"][1],10), b=ciPunkt(an["1062,58"][0]+ox,an["1062,58"][1],10), len=Math.hypot(b[0]-a[0],b[1]-a[1])+14, bh=Math.min(34,bruecke.naturalHeight*len/bruecke.naturalWidth);
      c.save(); c.translate(a[0],a[1]); c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])); c.drawImage(bruecke,-7,-bh*.4,len,bh); c.restore(); }
    const leiter=canyonSatzBild(g,"leiter")||ciDa("canyon_strickleiter");
    if(leiter){ const a=ciPunkt(an["1512,64"][0]+ox,an["1512,64"][1],6), b=ciPunkt(an["1516,186"][0]+ox,an["1516,186"][1],6); c.drawImage(leiter,(a[0]+b[0])/2-17,a[1]-14,34,b[1]-a[1]+20); }
    const baum=canyonSatzBild(g,"baum"); if(baum){ const p=ciP(u0+44,B,14), w=44, h=baum.naturalHeight*w/baum.naturalWidth; c.drawImage(baum,p[0]-w/2,p[1]-h+2,w,h); }
  }
  // Boden in der Raute, Matten und Startlinie
  function ciBodenBacken(c){
    const n=ciGebiete();
    for(let g=0;g<n;g++){
      const T=CI_TON[g], u0=g===0?-240:g*CANYON_LANG.IX-50, u1=g===n-1?g*CANYON_LANG.IX+CANYON_BILD.B+200:(g+1)*CANYON_LANG.IX-50, t=CI.TIEFE+70;
      const a=ciP(u0,CI.BODEN,-10), b=ciP(u1,CI.BODEN,-10), b2=ciP(u1,CI.BODEN,t), a2=ciP(u0,CI.BODEN,t);
      const gr=c.createLinearGradient(0,a[1],0,a2[1]); gr.addColorStop(0,T.bh); gr.addColorStop(1,T.bd);
      ciPoly(c,[a,b,b2,a2],gr);
      c.strokeStyle=T.fuge; c.lineWidth=1.3;
      for(let u=u0;u<=u1;u+=52){ const p=ciP(u,CI.BODEN,-10), q=ciP(u,CI.BODEN,t); c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(q[0],q[1]); c.stroke(); }
      for(let d=34;d<t;d+=44){ const p=ciP(u0,CI.BODEN,d), q=ciP(u1,CI.BODEN,d); c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(q[0],q[1]); c.stroke(); }
      for(let i=0;i<90;i++){ const p=ciP(u0+ciHash(i,g+41)*(u1-u0),CI.BODEN,4+ciHash(i,g+43)*(t-10)); c.fillStyle="rgba(20,8,4,"+(.08+ciHash(i,3)*.18).toFixed(2)+")"; c.beginPath(); c.ellipse(p[0],p[1],2+ciHash(i,5)*7,1+ciHash(i,9)*3,0,0,7); c.fill(); }
      // Sturzmatten am Wandfuss
      for(let u=g*CANYON_LANG.IX+20,i=0;u<g*CANYON_LANG.IX+CANYON_BILD.B-90;u+=118,i++){
        const m=[ciP(u,CI.BODEN,8),ciP(u+108,CI.BODEN,8),ciP(u+108,CI.BODEN,52),ciP(u,CI.BODEN,52)];
        ciPoly(c,m.map(p=>[p[0],p[1]+7]),"rgba(10,6,10,.75)"); ciPoly(c,m,i%2?"#31507c":"#3b5f92","rgba(8,10,20,.85)",1.4);
        c.strokeStyle="rgba(255,255,255,.28)"; c.lineWidth=1; const p=ciP(u+8,CI.BODEN,30), q=ciP(u+100,CI.BODEN,30); c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(q[0],q[1]); c.stroke();
      }
    }
    // Startlinie auf dem Boden, vor den Matten
    const s=ciP(20,CI.BODEN,66), e=ciP(700,CI.BODEN,66);
    c.strokeStyle="#f4e6c4"; c.lineWidth=4; c.setLineDash([16,10]); c.beginPath(); c.moveTo(s[0],s[1]); c.lineTo(e[0],e[1]); c.stroke(); c.setLineDash([]);
    c.save(); const m=ciP(360,CI.BODEN,88); c.translate(m[0],m[1]); c.transform(1,CI.K,CI.DX,CI.DY,0,0); c.fillStyle="rgba(244,230,196,.9)"; setzeFont(c,"800 40px 'Barlow Condensed',sans-serif"); c.textAlign="center"; c.textBaseline="middle"; c.fillText("S T A R T",0,6); c.restore();
  }
  function ciWeltRahmen(){
    const n=ciGebiete(), uMax=(n-1)*CANYON_LANG.IX+CANYON_BILD.B+200;
    const x0=ciP(-240,0,CI.TIEFE+70)[0]-20, x1=ciP(uMax,0,-CI.DECKE)[0]+40;
    const y0=ciP(-60,-50,-CI.DECKE)[1]-20, y1=ciP(uMax,CI.BODEN,CI.TIEFE+70)[1]+20;
    return {x0,y0,w:x1-x0,h:y1-y0};
  }
  function ciBacken(alle){
    const R=ciWeltRahmen(), cv2=document.createElement("canvas");
    cv2.width=Math.ceil(R.w); cv2.height=Math.ceil(R.h);
    const c=cv2.getContext("2d"); c.imageSmoothingEnabled=false; c.translate(-R.x0,-R.y0);
    ciBodenBacken(c);
    for(let g=ciGebiete()-1;g>=0;g--)ciGebietBacken(g,c,alle);
    return {c:cv2, R};
  }
  // Kulisse da und Figuren geladen? Der Selbststart (arena-kurzfassung.ts) wartet kurz darauf, sonst laeuft die erste Sekunde ohne Fels.
  function ciBilderFertig(){
    if(typeof Image==="undefined")return true;
    ciBilderLaden();
    const da=(im)=>!im||im.complete;   // auch ein fehlendes Bild gilt als fertig, sonst wartet der Start vergeblich
    for(const k in canyonBild)if(!da(canyonBild[k]))return false;
    for(const k in ciSt.bilder)if(!da(ciSt.bilder[k]))return false;
    return engineBilderGeladen(true)&&pixelFigurenAlleGeladen();
  }
  function ciBereit(){
    let n=0; for(const k in canyonBild)if(canyonDa(k))n++; for(const k in ciSt.bilder)if(ciBild(k))n++;
    return n;
  }

  // ---------------- Kamera ----------------
  // Freie Flaeche zwischen den Spielerspalten und unter der Kopfleiste (DOM-HUD liegt ueber der Leinwand)
  function ciFrei(){
    const jetzt=wandMs();
    if(ciSt.frei&&jetzt-ciSt.freiT<250)return ciSt.frei;
    ciSt.freiT=jetzt;
    let l=6, r=W-6;
    try{
      const cb=cv.getBoundingClientRect();
      for(const [sel,links] of [[".oly-hud-erlebnis .kol.l",true],[".oly-hud-erlebnis .kol.r",false]]){
        const k=document.querySelector(sel); if(!k||!k.offsetParent)continue;
        const kb=k.getBoundingClientRect(); if(!kb.width||!cb.width)continue;
        if(links)l=Math.max(l,(kb.right-cb.left)*(W/cb.width)+4); else r=Math.min(r,(kb.left-cb.left)*(W/cb.width)-4);
      }
    }catch(e){}
    if(r-l<360){ l=6; r=W-6; }
    const rand=kfaRand();   // Kurzfassung (65-07): Gespraech unten und Stand-Tafel oben freihalten
    const t=ciKlemm(Math.max(hudBandUnten()+2,rand.oben),4,H*.4);
    // Schilder duerfen bis an die wirkliche Unterkante der Anzeigetafel: ist der alte Balken (#bbug) versteckt, bleibt sein Messwert sonst stehen
    // und schiebt die Namen der hinteren Reihe ueber die Koerper.
    const alt=document.getElementById("bbug"), schild=alt&&alt.getClientRects().length?t:ciKlemm(rand.oben,4,t);
    ciSt.frei={l,r,t,schild,b:H-4-ciKlemm(rand.unten,0,H*.35)};
    return ciSt.frei;
  }
  // Bildausschnitt eines Gebiets von der Oberkante bis zur Startlinie
  function ciGebietZiel(g){
    const F=ciFrei(), ox=g*CANYON_LANG.IX;
    const x0=ciP(ox-30,0,95)[0], x1=ciP(ox+CANYON_BILD.B+30,0,-CI.DECKE*.6)[0];
    const y0=ciP(ox-30,-34,-CI.DECKE*.7)[1], y1=ciP(ox+CANYON_BILD.B*.9,CI.BODEN,100)[1];
    return {x:(x0+x1)/2, y:(y0+y1)/2, z:Math.min((F.r-F.l)/(x1-x0),(F.b-F.t)/(y1-y0))};
  }
  function ciTotaleZiel(){
    if(!bahnCanyonLang)return ciGebietZiel(0);
    const F=ciFrei(), R=ciWeltRahmen();
    return {x:R.x0+R.w/2, y:R.y0+R.h/2, z:Math.min((F.r-F.l)/(R.w-200),(F.b-F.t)/(R.h-60))};
  }
  function ciRahmenUm(pts,zMin,zMax,randX,randY){
    const F=ciFrei();
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const p of pts){ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); }
    const z=ciKlemm(Math.min((F.r-F.l)/(x1-x0+randX),(F.b-F.t)/(y1-y0+randY)),zMin,Math.max(zMin,zMax));
    return {x:(x0+x1)/2, y:(y0+y1)/2, z};
  }
  function ciOrtVon(K){
    if(K.zustand==="ziel"){ const w=ciZielWeg(K); return [w.x,w.y]; }   // Fertige: derselbe Ort wie die Figur (Kamera = Bild)
    const p=canyonBildOrt(K); return ciPunkt(p.x,p.y,4);
  }
  // ZIEL-AUFSTELLUNG (26.12.): wer oben ist, bleibt kurz an der Glocke und geht dann auf seinen festen Platz auf der Dachflaeche.
  // Je Rang: [Abstand zur Glocke in Weltpunkten, Reihe (0 vorn an der Kante, 1 hinten), Stufe des Namensschilds]. Zwischen Fahne und
  // Buzzer bleibt frei, die hintere Reihe steht hoeher und auf Luecke, damit jedes Portraet zu sehen ist.
  const CI_PLATZ=[[-170,0,0],[84,0,0],[-130,1,0],[-210,1,1],[-250,0,1],[144,1,0],[-330,0,0],[-290,1,0],[-410,0,1],[-370,1,1],[-490,0,0],[-450,1,0]];
  const CI_HALT=1.2;   // Zuschauersekunden an der Glocke, bevor es zum Platz geht
  function ciKanteV(g,u){
    const k=ciKante(g);
    for(let i=1;i<k.length;i++)if(u<=k[i][0])return k[i-1][1]+(k[i][1]-k[i-1][1])*ciKlemm((u-k[i-1][0])/Math.max(1,k[i][0]-k[i-1][0]),0,1);
    return k[k.length-1][1];
  }
  function ciPlatz(K){
    const g=ciGebiete()-1, ox=g*CANYON_LANG.IX, [ab,reihe,stufe]=CI_PLATZ[ciKlemm((K.rang||1)-1,0,CI_PLATZ.length-1)], d=reihe?-(CI.DECKE-6):-6;
    const u=ciKlemm((ciZielOrt()[0]+ab-d*CI.DX)/CI.SU, ox-10, ox+CANYON_BILD.B-4), p=ciP(u,ciKanteV(g,u),d);
    return {x:p[0],y:p[1],reihe,stufe};
  }
  // Ort eines Fertigen allein aus Rennzeit und Zielzeit (nach Schnitt oder Vorspulen steht er sofort richtig). Nach dem Spielende
  // steht die Rennuhr, dann zaehlt ciSt.nach weiter.
  function ciZielWeg(K){
    const pl=ciPlatz(K), B=canyonBildOrt(K), a=ciPunkt(B.x,B.y,4), dx=pl.x-a[0], dy=pl.y-a[1];
    const alter=(rennT-K.ziel)*zeitFaktor()+ciSt.nach, dauer=ciKlemm(Math.hypot(dx,dy)/330,.6,1.3), q=ciKlemm((alter-CI_HALT)/dauer,0,1);
    return {x:a[0]+dx*q, y:a[1]+dy*q, q, alter, dx, dy, pl};
  }
  function ciGebietVonBild(u){ return bahnCanyonLang?ciKlemm(Math.floor((u+50)/CANYON_LANG.IX),0,CANYON_LANG.N-1):0; }
  function ciKamZiel(){
    const alle=LAEUFER.map(u=>CANYON.K.get(u.id)).filter(Boolean);
    if(canyonKam.modus==="totale")return ciTotaleZiel();
    if(canyonKam.modus==="folgen"){ const K=canyonKamFolgK(); if(K){ const p=ciOrtVon(K); return {x:p[0],y:p[1]-30,z:1.1}; } }
    if(canyonKam.modus==="regie"){ const kurz=kfaKamZiel(); if(kurz)return kurz; }   // Kurzfassung (65-07, R10)
    const offen=alle.filter(K=>K.ziel==null).sort((a,b)=>canyonAnteil(b)-canyonAnteil(a));
    if(!offen.length){   // alle oben: die Aufstellung mit Fahne und Buzzer ins Bild, die hintere Reihe nicht unter der Kopfleiste
      const q=ciZielOrt(), pts=[[q[0]-130,q[1]-110],[q[0]+60,q[1]+30]];
      for(const K of alle){ const [x,y]=ciOrtVon(K); pts.push([x,y-CI.FIG*1.3],[x,y+40]); }
      return ciRahmenUm(pts,ciGebietZiel(ciGebiete()-1).z,CI.ZMAX*1.15,200,40);
    }
    const g=ciGebietVonBild(canyonBildOrt(offen[0]).x), zg=ciGebietZiel(g).z;
    if(rennT<1.4)return ciGebietZiel(g);
    // Regie: die Kamera haelt kurz auf die Aktion, Stuerze vor Rangeleien vor dem Rest
    const fuehrende=offen.slice(0,2).filter(K=>ciGebietVonBild(canyonBildOrt(K).x)===g).map(ciOrtVon);
    const E=CANYON.ereignisse, rang={ziel:4,sturz:3,rutsch:3,fehlgriff:2,wackel:2,rangel:1,zieht:1,schiebt:1};
    let wahl=null;
    for(let i=E.length-1;i>=0&&rennT-E[i].t<1.8;i--){ const r=rang[E[i].typ]||0; if(r&&(!wahl||r>rang[wahl.typ]))wahl=E[i]; }
    if(wahl){
      const K=CANYON.K.get(wahl.id), m=wahl.m>=0?CANYON.K.get(wahl.m):null;
      // Ankunft: auf die Glocke (dort stehen die Fertigen), sonst auf Akteur und Ziel
      if(K&&wahl.typ==="ziel"){
        const gl=canyonGlocke(), q=ciPunkt(gl[0],gl[1],4), pl=ciPlatz(K);
        return ciRahmenUm([[q[0]-130,q[1]+20],[q[0]+110,q[1]-60],[pl.x,pl.y-CI.FIG],[pl.x,pl.y+14]],zg,CI.ZMAX*1.1,200,160);
      }
      // Sturz: naeher ran, Haken und Fangpunkt im Bild
      if(K&&(wahl.typ==="sturz"||wahl.typ==="rutsch")){ const q=ciOrtVon(K); return ciRahmenUm([[q[0],q[1]-CI.FIG],[q[0],q[1]+110]].concat(fuehrende),zg*.8,CI.ZMAX*1.35,260,30); }
      if(K){ const pts=[ciOrtVon(K)]; if(m)pts.push(ciOrtVon(m)); return ciRahmenUm(pts.concat(fuehrende),zg*.8,CI.ZMAX*1.15,260,220); }
    }
    const vorn=offen.slice(0,4).filter(K=>ciGebietVonBild(canyonBildOrt(K).x)===g);
    return ciRahmenUm(vorn.map(ciOrtVon),zg,CI.ZMAX*.9,360,250);
  }

  // ---------------- Publikum, Fahnen, Ziel ----------------
  function ciPublikum(uz){
    const jubelt=uz<ciSt.jubel;
    const reihe=(u0,u1,d,hell,saat)=>{
      for(let u=u0,i=0;u<u1;u+=96+ciHash(i,saat)*30,i++){
        const a=ciHash(i,saat+5)<.5, im=ciBild((jubelt?"jub_":"pub_")+(a?"a":"b")); if(!im)continue;
        const p=ciP(u,CI.BODEN,d+ciHash(i,saat+9)*14), bob=Math.abs(Math.sin(uz*(jubelt?7:1.6)+i*2.1+saat))*(jubelt?7:2), w=116, h=im.naturalHeight*w/im.naturalWidth;
        ctx.globalAlpha=hell; ctx.drawImage(im,p[0]-w/2,p[1]-h-bob,w,h);
      }
      ctx.globalAlpha=1;
    };
    for(let g=0;g<ciGebiete();g++){
      const ox=g*CANYON_LANG.IX;
      // Absperrseil vor dem Publikum
      ctx.strokeStyle="#2a170c"; ctx.lineWidth=4; const a=ciP(ox-20,CI.BODEN,138), b=ciP(ox+CANYON_BILD.B,CI.BODEN,138);
      ctx.beginPath(); ctx.moveTo(a[0],a[1]-16); ctx.lineTo(b[0],b[1]-16); ctx.stroke();
      for(let u=ox-20;u<=ox+CANYON_BILD.B;u+=92){ const p=ciP(u,CI.BODEN,138); ctx.fillStyle="#3b2414"; ctx.fillRect(p[0]-3,p[1]-24,6,24); }
      reihe(ox+4,ox+CANYON_BILD.B-20,172,.85,g*7+1);
      reihe(ox+48,ox+CANYON_BILD.B-30,222,1,g*7+2);
    }
    // Zuschauer gemischt auch seitlich am Start
    for(let d=30,i=0;d<=150;d+=60,i++)reihe(-170+i*14,-40,d,.95,90+i);
  }
  function ciFahne(u,v,d,farbe,kurz,uz,hoch){
    const p=ciP(u,v,d), h=hoch||86;
    if(kurz)ciSt.tafeln.push([p[0]-4,p[1]-h-2,p[0]+52,p[1]-h+34]);
    ctx.fillStyle="#2a170c"; ctx.fillRect(p[0]-2.5,p[1]-h,5,h);
    const w=Math.sin(uz*3+u)*4;
    ciPoly(ctx,[[p[0]+2,p[1]-h],[p[0]+50,p[1]-h+8+w],[p[0]+38,p[1]-h+19+w*.6],[p[0]+50,p[1]-h+30+w],[p[0]+2,p[1]-h+32]],farbe,"rgba(10,6,4,.85)",1.6);
    if(kurz){ ctx.fillStyle="#14100a"; setzeFont(ctx,"800 15px 'Barlow Condensed',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(kurz,p[0]+22,p[1]-h+17+w*.5,36); }
  }
  function ciZielOrt(){ const gl=canyonGlocke(); return ciPunkt(gl[0],gl[1],-18); }
  function ciGlocke(uz,dt){
    const p=ciZielOrt(), halle=bahnCanyonLang?ciDa("halle_buzzer"):null, gl=ciDa("canyon_glocke");
    ctx.fillStyle="#2a170c"; ctx.fillRect(p[0]-30,p[1]-84,6,86); ctx.fillRect(p[0]+24,p[1]-84,6,86); ctx.fillRect(p[0]-36,p[1]-90,72,8);
    ciSt.tafeln.push([p[0]-36,p[1]-92,p[0]+36,p[1]-30]);
    const schwung=Math.max(0,1-(uz-(ciSt.glockeT||-9))*.6);
    ctx.save(); ctx.translate(p[0],p[1]-82); ctx.rotate(Math.sin(uz*13)*schwung*.45);
    if(halle)ctx.drawImage(halle,-23,0,46,44); else if(gl)ctx.drawImage(gl,-23,0,46,50); else { ctx.fillStyle="#d8a640"; ctx.beginPath(); ctx.arc(0,26,18,Math.PI,0); ctx.fill(); }
    ctx.restore();
    ciSt.wellen=ciSt.wellen.filter(w=>{ w.r+=dt*90; w.a-=dt*.9; if(w.a<=0)return false; ctx.strokeStyle="rgba(255,225,130,"+w.a.toFixed(2)+")"; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(p[0],p[1]-58,w.r,0,7); ctx.stroke(); return true; });
  }
  // Uebergaenge der langen Route: Haengebruecke ueber die Schlucht, Abseilseil am naechsten Gebiet
  function ciUebergaenge(){
    for(let g=1;g<ciGebiete();g++){
      const gl=CANYON_GELAENDE[g-1].glocke, kopf=CANYON_GELAENDE[g].anker["200,40"];
      const a=ciPunkt((g-1)*CANYON_LANG.IX+gl[0],gl[1],8), b=ciPunkt(g*CANYON_LANG.IX+kopf[0],kopf[1],8), len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const br=ciDa((CANYON_UEBERGANG_BILD[g]||{}).bruecke||"canyon_seilbruecke")||ciDa("canyon_seilbruecke");
      ctx.save(); ctx.translate(a[0],a[1]); ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
      if(br){ const n=Math.max(1,Math.round(len/150)), w=len/n; for(let i=0;i<n;i++)ctx.drawImage(br,i*w,-14,w+1,34); } else { ctx.fillStyle="#6b4a2b"; ctx.fillRect(0,4,len,5); }
      ctx.restore();
      // festes Abseilseil: folgt Punkt fuer Punkt derselben Linie wie die Abseilenden (die Wand ist gestreckt, keine Gerade)
      const x=g*CANYON_LANG.IX+kopf[0], zug=[];
      { const o=ciPunkt(x,kopf[1],2); zug.push([o[0],o[1]-CI.FIG*1.1]); }
      for(let i=0;i<=16;i++){ const q=ciPunkt(x,kopf[1]+(CANYON_BILD.FUSS-kopf[1])*i/16,2); zug.push([q[0],q[1]-6]); }
      for(const [farbe,lw] of [["rgba(14,8,10,.75)",5],["#e9d7ae",2.4]]){
        ctx.strokeStyle=farbe; ctx.lineWidth=lw; ctx.lineJoin="round"; ctx.beginPath(); zug.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])); ctx.stroke(); }
    }
  }

  // ---------------- Figuren und Seile ----------------
  const CI_STEIL={wand:1,kamin:1,block:1,leiter:1,lippe:1,dach:1,band:1,abstieg:1};
  // stuerzt=true: nur die Seile der Fallenden (werden vor allen anderen Figuren gezeichnet)
  function ciSeile(alle,sichten,stuerzt){
    ctx.lineJoin="round"; ctx.lineCap="round";
    const solo=ciSolo();
    for(const K of alle){
      const q=sichten.get(K);
      if(!q.haken||!!q.sturz!==!!stuerzt)continue;
      const h=q.haken, x=q.x, y=q.y-CI.FIG*.58, faellt=K.zustand==="sturz"||K.zustand==="rutsch";
      const zug=()=>{ ctx.beginPath(); ctx.moveTo(h[0],h[1]); ctx.quadraticCurveTo((h[0]+x)/2+(q.schlaff||0),(h[1]+y)/2,x,y); ctx.stroke(); };
      ctx.strokeStyle="rgba(14,8,10,.8)"; ctx.lineWidth=faellt?6:3.6; zug();
      ctx.strokeStyle=faellt?"#ffe08a":"#e9d7ae"; ctx.lineWidth=faellt?3.2:1.7; zug();
      // Haken mit Karabiner
      ctx.fillStyle="rgba(14,8,10,.85)"; ctx.beginPath(); ctx.arc(h[0],h[1],4.6,0,7); ctx.fill();
      ctx.strokeStyle=bahnSeitenFarbe(K.u.seite); ctx.lineWidth=2; ctx.beginPath(); ctx.arc(h[0],h[1],2.8,0,7); ctx.stroke();
      if(q.ruck>0){ ctx.strokeStyle="rgba(255,236,170,"+q.ruck.toFixed(2)+")"; ctx.lineWidth=2.4; ctx.beginPath();
        for(let i=0;i<8;i++){ const w=i/8*6.283+.3, r0=8+(1-q.ruck)*14; ctx.moveTo(h[0]+Math.cos(w)*r0,h[1]+Math.sin(w)*r0); ctx.lineTo(h[0]+Math.cos(w)*(r0+9),h[1]+Math.sin(w)*(r0+9)); } ctx.stroke(); }
    }
    // SOLO-DUELL: jeder klettert fuer sich, kein Partnerseil. Nur solange wirklich gezogen wird, ein kurzes straffes Seil.
    if(solo){
      if(!stuerzt)for(const K of alle){
        if(K.zustand!=="zieht")continue;
        const p=ciGezogen(K); if(!p)continue;
        const a=sichten.get(K), b=sichten.get(p);
        if(Math.hypot(a.x-b.x,a.y-b.y)>330)continue;
        const zug=()=>{ ctx.beginPath(); ctx.moveTo(a.x,a.hy); ctx.lineTo(b.x,b.hy); ctx.stroke(); };
        ctx.strokeStyle="rgba(12,8,14,.75)"; ctx.lineWidth=6; zug(); ctx.strokeStyle="#ffe08a"; ctx.lineWidth=3; zug();
      }
      return;
    }
    // Seilschaft: Seil zwischen benachbarten Partnern, straff und hell beim Ziehen/Schieben
    if(!stuerzt)for(const S of CANYON.S)for(let i=0;i+1<S.m.length;i++){
      const a=CANYON.K.get(S.m[i].id), b=CANYON.K.get(S.m[i+1].id);
      if(!a||!b||(a.ziel!=null&&b.ziel!=null))continue;
      if((a.zustand==="ziel"||b.zustand==="ziel")&&a.zustand!=="zieht"&&b.zustand!=="zieht")continue;   // wer oben steht, haelt nur noch beim Ziehen ein Seil (Fahne bleibt frei)
      const pa=sichten.get(a), pb=sichten.get(b), hilft=a.zustand==="zieht"||b.zustand==="zieht"||a.schub>0||b.schub>0;
      const dd=Math.hypot(pa.x-pb.x,pa.hy-pb.hy), hang=hilft?2:Math.max(3,34-dd*.2);
      if(dd>(hilft?330:CI.FIG*2.6))continue;   // Partnerseil nur, wenn beide nah genug sind
      const zug=()=>{ ctx.beginPath(); ctx.moveTo(pa.x,pa.hy); ctx.quadraticCurveTo((pa.x+pb.x)/2,(pa.hy+pb.hy)/2+hang,pb.x,pb.hy); ctx.stroke(); };
      ctx.strokeStyle="rgba(12,8,14,.7)"; ctx.lineWidth=hilft?6:4.4; zug();
      ctx.strokeStyle=hilft?"#ffe08a":bahnSeitenFarbe(S.seite); ctx.lineWidth=hilft?3.4:2.2; ctx.setLineDash(hilft?[]:[9,5]); zug(); ctx.setLineDash([]);
    }
  }
  // Anzeige-Hoehe eines Sturzes: faellt beschleunigt, der Haken faengt (Ruck), pendelt, zieht sich wieder heran
  // Wertet die Disziplin je Duell (jeder fuer sich)? Dann gibt es weder Partner- noch Sicherungsseil.
  function ciSolo(){ try{ return wmAnders(bahnDisc)||bahnTeamstand().wertungsModus==="solo"; }catch(e){ return false; } }
  // Art der letzten Panne dieses Kletterers, solange sie hoechstens 1 Sim-s (1,6 s im Bild) her ist
  function ciEbenPanne(id){
    const E=CANYON.ereignisse;
    for(let i=E.length-1;i>=0&&rennT-E[i].t<=1;i--)if(E[i].id===id&&(E[i].typ==="fehlgriff"||E[i].typ==="sturz"||E[i].typ==="rutsch"))return E[i].typ;
    return null;
  }
  function ciGezogen(K){ for(const u of K.partner){ const p=CANYON.K.get(u.id); if(p&&p.schub>0&&p.ziel==null)return p; } return null; }
  function ciSturz(K,uz){
    const lang=Math.max(.1,K.zustand==="sturz"?CANYON_P.sturzPause:CANYON_P.lippePause);
    const t=ciKlemm((lang-K.pause)/lang,0,1), H0=K.zustand==="sturz"?120:80, fang=.22;
    let dy, dx=0, ruck=0, schlaff=0;
    if(ciSolo()){   // ohne Seil: rutscht ab, faengt sich an der Wand, klettert zurueck (kein Pendeln)
      const q=t<fang?t/fang:1, b=Math.max(0,t-fang), h=H0*.8;
      dy=t<fang?h*q*q:h-Math.abs(Math.sin(b*24))*7*Math.exp(-b*9);
      if(t>.6)dy=h*(1-(t-.6)/.4*.75);
      return {t,dx:0,dy,ruck:0,schlaff:0,fang,rot:t<fang?.2*q:.2*Math.exp(-b*6)};
    }
    if(t<fang){ const q=t/fang; dy=H0*q*q; schlaff=26*(1-q); }
    else { const q=t-fang; dy=H0-Math.abs(Math.sin(q*22))*26*Math.exp(-q*7); dx=Math.sin(q*15)*24*Math.exp(-q*2.2); ruck=Math.max(0,1-q*5);
      if(t>.78)dy=H0*(1-(t-.78)/.22*.75); }
    return {t,dx,dy,ruck,schlaff,fang,rot:t<fang?.55*(t/fang):.55*Math.cos((t-fang)*14)*Math.exp(-(t-fang)*3)};
  }
  // LAUFRICHTUNG (nur Anzeige): Bildschirm-Richtung der Route an der Stelle, an der die Figur steht. Daraus folgt der Blick:
  // waagerecht = Gang von der Seite in Laufrichtung, senkrecht = Ruecken zur Kamera. Mit Hysterese, damit nichts flackert.
  function ciRichtung(K){
    const B=canyonBildOrt(K), a=ciPunkt(B.x-B.ux*6,B.y-B.uy*6,4), b=ciPunkt(B.x+B.ux*6,B.y+B.uy*6,4);
    return [b[0]-a[0],b[1]-a[1]];
  }
  function ciBlick(K,typ){
    let m=ciSt.blick.get(K.u.id);
    if(!m){ m={seite:false,sp:1}; ciSt.blick.set(K.u.id,m); }
    const [dx,dy]=ciRichtung(K), ax=Math.abs(dx), ay=Math.abs(dy);
    if(typ==="band"||typ==="boden"||typ==="grat"||typ==="bruecke")m.seite=true;
    else if(typ==="kamin"||typ==="abstieg")m.seite=false;
    else {   // an der Wand klettert man mit dem Ruecken zur Kamera; von der Seite nur, wenn die Route fast waagerecht laeuft
      const flach=(typ==="wand"||typ==="leiter")?2.4:1.25;
      if(m.seite){ if(ay*flach*1.2>ax)m.seite=false; }
      else if(ax>ay*flach)m.seite=true;
    }
    if(ax>1.5)m.sp=dx<0?-1:1;
    return m;
  }
  function ciHaltung(o,K,typ,uz){
    const id=K.u.id, z=K.zustand;
    if(typ==="abstieg"&&K.ziel==null&&z!=="rast"){   // ABSEILEN: Gesicht zur Wand, gleitet am festen Seil
      o.bild="north"; o.fr=-1; o.spiegel=false; o.rot=Math.sin(uz*2.2+id)*.04; o.dy=Math.sin(uz*3+id)*1.5; o.hang=true;
      o.marke="ABSEILEN"; o.mf="#9fd0ff"; return;
    }
    if(z==="rast"){ o.bild="south"; o.fr=-1; o.spiegel=false; o.rot=0; return; }
    if(z==="umplan"){ o.bild="south"; o.fr=-1; o.spiegel=false; o.rot=0; return; }
    if(z!=="los"&&z!=="wackel")return;
    const m=ciBlick(K,typ), steht=K.wartet;
    if(m.seite){
      o.bild=steht?"east":"walk-east"; o.fr=Math.floor(K.d/5); o.spiegel=m.sp<0;
      o.rot=typ==="dach"?.12*Math.sin(uz*4.2+id):(z==="wackel"?Math.sin(uz*14)*.18:(steht?0:.07*m.sp));
    } else {
      o.bild=steht?"north":"walk-north"; if(o.fr<0)o.fr=Math.floor(K.d/5); o.spiegel=false;
      o.rot=ciKlemm(o.rot*.5,-.09,.09);
    }
  }
  // Rangeln, Ziehen, Anschieben: der Handelnde wendet sich dem anderen zu und bewegt sich (nur was gerechnet ist)
  function ciZuwenden(o,K,uz){
    const z=K.zustand;
    let p=null, art=null;
    if(z==="rangelt"&&K.gegner){ p=K.gegner; art="rangel"; }
    else if(z==="zieht"){ p=ciGezogen(K); art="zieht"; }
    else if(K.schiebt>0&&z==="los"){ for(const u of K.partner){ const q=CANYON.K.get(u.id); if(q&&q.schub>0){ p=q; break; } } art="schiebt"; }
    if(!p)return;
    const a=ciOrtVon(K), b=ciOrtVon(p), dx=b[0]-a[0], dy=b[1]-a[1];
    const sp=Math.abs(dx)>1?(dx<0?-1:1):(K.u.seite===0?1:-1), seitlich=Math.abs(dx)>Math.abs(dy)*.35;
    o.spiegel=sp<0; o.hang=false; o.dy=0; o.frQ=null;
    if(art==="rangel"){
      const sieger=ciSt.sieger.get(K.u.id)!==false, q=(uz*1.8+(sieger?0:.62))%1;
      o.bild=sieger?"angriff-east":"treffer-east"; o.frQ=q; o.rot=sp*(sieger?.16:-.22)*(.5+.5*Math.sin(q*Math.PI));
    } else if(art==="zieht"){
      const zz=Math.sin(uz*9);
      o.bild=seitlich?"walk-east":"north"; if(!seitlich)o.spiegel=false; o.fr=Math.floor(uz*6); o.rot=seitlich?-sp*(.14+.08*zz):zz*.1; o.dy=Math.abs(zz)*3;
    } else {
      o.bild=seitlich?"walk-east":"walk-north"; if(!seitlich)o.spiegel=false; o.fr=Math.floor(uz*9); o.rot=seitlich?sp*.2:o.rot;
    }
  }
  function ciZielSicht(K,uz){
    const o=canyonSicht(K,uz), w=ciZielWeg(K), id=K.u.id, geht=w.q>0&&w.q<1;
    o.rot=0; o.spiegel=false; o.fr=-1; o.hang=false; o.marke=null;
    if(geht){
      const seitlich=Math.abs(w.dx)>Math.abs(w.dy)*.8;
      o.bild=seitlich?"walk-east":(w.dy<0?"walk-north":"walk-south"); o.spiegel=seitlich&&w.dx<0;
      o.fr=Math.floor(w.alter*11); o.dy=-Math.abs(Math.sin(w.alter*11))*2;
    } else { o.bild="south"; o.dy=-Math.abs(Math.sin((uz+ciSt.nach)*6+id))*4; }
    const y=w.y+o.dy;
    return {o, K, x:w.x, y, hy:y-CI.FIG*.48, vor:0, steil:false, seg:"ziel", boden:true, platz:w.q>=1?w.pl:null,
      marke:"OBEN · "+(K.rang||"")+".", mf:"#ffe08a"};
  }
  function ciSicht(K,uz,dt){
    if(K.zustand==="ziel")return ciZielSicht(K,uz);
    const o=canyonSicht(K,uz), seg=K.pfad[Math.min(K.si,K.pfad.length-1)], typ=seg&&seg.typ;
    const faellt=K.zustand==="rutsch"||K.zustand==="sturz";
    // Griff-Wackeln quer zur Kletterrichtung daempfen: sonst sieht es aus wie Hin-und-zurueck
    if(!faellt&&(typ==="wand"||typ==="leiter"||typ==="kamin"))o.x=o.bx+(o.x-o.bx)*.3;
    let ox=o.x, oy=o.y, extra=null;
    if(faellt){ extra=ciSturz(K,uz); ox=o.bx+0; oy=o.by; o.rot=extra.rot; }
    else if(K.ziel==null){ ciHaltung(o,K,typ,uz); ciZuwenden(o,K,uz); }
    // AUSSEN VORBEI: die Ueberholer-Figur geht sichtbar VOR der anderen vorbei (tiefer im Bild = weiter von der Wand, etwas
    // groesser, zuletzt gezeichnet). Weich ein- und ausgeblendet, ohne seitlichen Ruck.
    const vorZiel=(K.aussen&&typ==="band"&&!faellt)?1:0, vorAlt=ciSt.vorne.get(K.u.id)||0;
    const vor=vorAlt+(vorZiel-vorAlt)*(1-Math.exp(-(dt||0)*5));
    ciSt.vorne.set(K.u.id,vor);
    if(vorZiel){ o.hang=false; if(K.zustand==="los"){ o.rot=.07*(o.spiegel?-1:1); } o.hy=o.y-24; }
    const p=ciPunkt(ox,oy,4);
    const s={o, K, x:p[0], y:p[1]+(o.dy||0)+vor*34+(typ==="band"&&!faellt?5:0), vor, steil:!!(seg&&CI_STEIL[typ])&&K.ziel==null, seg:typ};
    if(extra){ s.x+=extra.dx; s.y+=extra.dy; s.ruck=extra.ruck; s.schlaff=extra.schlaff; s.steil=true; o.hang=true; s.sturz=extra; }
    else if(K.zustand==="fehlgriff"){ const lang=Math.max(.1,CANYON_P.fehlgriffPause), t=ciKlemm((lang-K.pause)/lang,0,1);
      s.y+=t<.18?34*(t/.18):34*Math.exp(-(t-.18)*3.2); s.ruck=t>.16&&t<.36?1-(t-.16)*5:0; }
    s.hy=s.y-(o.y-o.hy)*CI.FIG/50;
    if(s.steil&&typ!=="abstieg"&&!ciSolo()){
      // Haken senkrecht ueber dem gebuchten Ort: beim Sturz bleibt er oben stehen. Beim Abseilen haelt das feste Seil.
      const h=ciPunkt(o.bx,o.by,0); s.haken=[h[0]+(s.seg==="band"?-10:0),h[1]-CI.FIG*(faellt?1.25:1.3)];
    }
    if(!o.marke){
      const eben=ciEbenPanne(K.u.id);   // die Marke bleibt gut eine Sekunde stehen, der Zustand selbst ist zu kurz zum Lesen
      if(K.zustand==="fehlgriff"||eben==="fehlgriff"&&K.zustand==="los"){ s.marke="FEHLGRIFF"; s.mf="#ff9f43"; }
      else if(K.zustand==="rutsch"){ s.marke="ABGERUTSCHT"; s.mf="#ff6058"; }
      else if(K.zustand==="sturz"){ s.marke=ciSolo()?"STURZ":"STURZ INS SEIL"; s.mf="#ff6058"; }
      else if(K.ziel!=null){ s.marke="OBEN · "+(K.rang||"")+"."; s.mf="#ffe08a"; }   // hochgerechnet
    } else { s.marke=o.marke; s.mf=o.mf; }
    return s;
  }
  // Zwei, die gerade miteinander zu tun haben, ruecken Schulter an Schulter (Rangeln) bzw. einen Schritt heran (Anschieben):
  // nur Anzeige, nur wenn sie ohnehin dicht beieinander stehen, weich ein- und ausgeblendet.
  function ciKontakt(sichten,dt,sprung,uz){
    const ziel=new Map();
    for(const s of sichten.values()){
      const K=s.K;
      if(K.zustand==="rangelt"&&K.gegner){
        const b=sichten.get(K.gegner); if(!b||Math.abs(s.x-b.x)>150||Math.abs(s.y-b.y)>CI.FIG)continue;
        const sp=s.o.spiegel?-1:1, mitte=(s.x+b.x)/2, sieger=ciSt.sieger.get(K.u.id)!==false;
        const q=(uz*1.8+(sieger?0:.62))%1, stoss=Math.sin(Math.min(1,q*1.6)*Math.PI);
        ziel.set(K.u.id,[mitte-sp*CI.FIG*.27-s.x+sp*(sieger?14:-16)*stoss, stoss, sp, sieger, b]);
      } else if(K.schiebt>0&&K.zustand==="los")ziel.set(K.u.id,[(s.o.spiegel?-1:1)*(6+8*Math.abs(Math.sin(uz*9))),0]);
    }
    const k=sprung?1:1-Math.exp(-dt*9);
    for(const s of sichten.values()){
      if(s.boden){ ciSt.nah.delete(s.K.u.id); continue; }   // Fertige stehen genau auf ihrem Platz
      const id=s.K.u.id, z=ziel.get(id), alt=ciSt.nah.get(id)||0, v=alt+((z?z[0]:0)-alt)*k;
      ciSt.nah.set(id,v); s.x+=v;
    }
    for(const [id,z] of ziel){
      if(!z[4]||!z[3]||z[1]<.85||dt<=0||Math.random()>.55)continue;
      const s=sichten.get(CANYON.K.get(id)), x=s.x+z[2]*CI.FIG*.25, y=s.y-CI.FIG*.5;
      ciSt.staub.push({x:x+(Math.random()-.5)*10,y:y+(Math.random()-.5)*20,vx:z[2]*(10+Math.random()*40),vy:-30+Math.random()*30,t:0,l:.45,r:3.5,f:"255,226,130"});
      ciSt.staub.push({x,y:s.y,vx:(Math.random()-.5)*40,vy:-8,t:0,l:.6,r:6,f:"222,196,156"});
    }
  }
  // Gedraenge: Figuren im Bild seitlich auseinanderziehen (nur Anzeige, Reihenfolge bleibt). Wer laut Rechnung gerade
  // miteinander zu tun hat (Rangeln, Ziehen, Anschieben), bleibt dicht beieinander.
  function ciEntzerren(sichten,dt,sprung){
    const l=[...sichten.values()].filter(q=>q.K.ziel==null&&!q.sturz).sort((a,b)=>(a.x-b.x)||(a.K.u.id-b.K.u.id));
    const bei=(a,b)=>{ const A=a.K, B=b.K; return (A.gegner&&A.gegner===B&&A.zustand==="rangelt")||(B.gegner&&B.gegner===A&&B.zustand==="rangelt")
      ||((A.zustand==="zieht"||A.schiebt>0||B.zustand==="zieht"||B.schiebt>0)&&A.seil===B.seil); };
    const x=l.map(q=>q.x), max=l.map(q=>q.seg==="band"||q.seg==="boden"?150:62);
    for(let it=0;it<30;it++)for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){
      if(Math.abs(l[i].y-l[j].y)>CI.FIG*.75)continue;
      const sep=CI.FIG*(bei(l[i],l[j])?.34:.66), u=sep-(x[j]-x[i]);
      if(u<=0)continue;
      x[i]=Math.max(l[i].x-max[i],x[i]-u*.3); x[j]=Math.min(l[j].x+max[j],x[j]+u*.3);
    }
    const k=sprung?1:1-Math.exp(-dt*4);
    l.forEach((q,i)=>{ const id=q.K.u.id, alt=ciSt.versatz.has(id)?ciSt.versatz.get(id):x[i]-q.x;
      let v=alt+(x[i]-q.x-alt)*k;
      const roh=ciSt.rohX.has(id)?q.x-ciSt.rohX.get(id):0; ciSt.rohX.set(id,q.x);
      if(!sprung){   // gedrosselt, und nie gegen die gerechnete Laufrichtung zurueckrutschen
        let d=ciKlemm(v-alt,-(14*dt+Math.abs(roh)*.6),14*dt+Math.abs(roh)*.6);
        if((roh>0&&d<-roh*.6)||(roh<0&&d>-roh*.6))d=-roh*.6;
        v=alt+d;
      }
      ciSt.versatz.set(id,v); q.x+=v; });
    for(const q of sichten.values())if(q.sturz){ const v=ciSt.versatz.get(q.K.u.id)||0; q.x+=v*(1-q.sturz.t); if(q.haken)q.haken[0]+=v*.5; }
  }
  // ERSATZKOERPER fuer Spieler ohne PixelLab-Figur: dieselbe Baukasten-Figur wie auf den Bahnen, aber in eine eigene Leinwand
  // gezeichnet, vermessen und pixelscharf auf Figurenhoehe gebracht; das Portraet sitzt als Kopf darauf, Rand in Teamfarbe.
  const CI_ERSATZ=320;   // Leinwandmass des Ersatzkoerpers; er wird vierfach gezeichnet, direkt aus dem Blatt (scharf)
  function ciErsatz(u,o){
    if(!ciSt.ersatz){ ciSt.ersatz=document.createElement("canvas"); ciSt.ersatz.width=ciSt.ersatz.height=CI_ERSATZ; }
    const c=ciSt.ersatz.getContext("2d"), teil=o.bild.split("-"), dir=teil[teil.length-1];
    const geht=teil.length>1&&teil[0]==="walk", blick=dir==="east"?3:dir==="south"?2:0;
    c.clearRect(0,0,CI_ERSATZ,CI_ERSATZ); c.imageSmoothingEnabled=false;
    c.save(); c.translate(CI_ERSATZ/2,CI_ERSATZ*.75); c.scale(4,4);
    try{ zeichneSprite(c,{n:u.n,id:u.id,vx:0,vy:0,side:u.seite,hp:1,max:1,vizOhneMarke:true,vizBlick:blick,
      vizAniPhase:geht?((o.fr<0?0:o.fr)%9)/9:0, lunge:o.frQ!=null&&teil[0]==="angriff"?.2*(1-o.frQ)+.001:0},0,0); }catch(e){}
    c.restore();
    // Vermessen: die Ebenen der Figur laden einzeln, darum mehrfach nachmessen und die groesste Gestalt behalten.
    // Deutlich kleiner oder versetzt heisst: der Baukasten hat seine Groesse nach dem Laden angepasst (hoehenKorrektur), dann gilt das neue Mass
    const key=u.n+"|"+blick;
    let m=ciSt.ersatzMass.get(key);
    if(!m){ m={zahl:0,wann:-1e9,mitte:0,oben:0,unten:0}; ciSt.ersatzMass.set(key,m); }
    const faellig=wandMs()-m.wann>(m.zahl<90?120:1500);   // die ersten gut 10 s oft, danach nur noch ab und zu
    if(faellig||m.unten-m.oben<40){
      if(faellig){ m.wann=wandMs(); m.zahl++; }
      const d=c.getImageData(0,0,CI_ERSATZ,CI_ERSATZ).data;
      let x0=CI_ERSATZ,x1=-1,y0=CI_ERSATZ,y1=-1;
      for(let y=0;y<CI_ERSATZ;y++)for(let x=0;x<CI_ERSATZ;x++)if(d[(y*CI_ERSATZ+x)*4+3]>60){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
      const hoch=y1-y0+1, alt=m.unten-m.oben;
      if(hoch>alt||(hoch>=40&&(hoch<alt*.93||Math.abs(y1+1-m.unten)>alt*.07))){ m.mitte=(x0+x1+1)/2; m.oben=y0; m.unten=y1+1; }
    }
    return m.unten-m.oben<40?null:m;
  }
  // Ersatzfiguren in allen drei Blickrichtungen vorab laden und vermessen, je Bild eine: sonst erscheint eine Figur beim ersten Umdrehen
  // (z. B. an der Glocke) fuer ein paar Bilder zu gross.
  function ciErsatzVorab(alle){
    const n=alle.length, i=ciSt.vorab; if(!n||i>=n*12)return;
    ciSt.vorab=i+1;
    const u=alle[i%n].u; if(!pixelFigurBereit(u.n))ciErsatz(u,{bild:["walk-north","walk-south","walk-east"][((i/n)|0)%3],fr:0});
  }
  function ciSilhouette(img,sx,sy,sw,sh,farbe){
    if(!ciSt.schattenLw){ ciSt.schattenLw=document.createElement("canvas"); ciSt.schattenLw.width=CI_ERSATZ; ciSt.schattenLw.height=CI_ERSATZ; }
    const c=ciSt.schattenLw.getContext("2d");
    c.clearRect(0,0,CI_ERSATZ,CI_ERSATZ); c.globalCompositeOperation="source-over"; c.imageSmoothingEnabled=false;
    c.drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
    c.globalCompositeOperation="source-in"; c.fillStyle=farbe; c.fillRect(0,0,CI_ERSATZ,CI_ERSATZ);
    c.globalCompositeOperation="source-over";
    return ciSt.schattenLw;
  }
  function ciFigur(s){
    const K=s.K, o=s.o, u=K.u, z=pixelFigurBereit(u.n), FIG=CI.FIG;
    if(s.boden){   // steht auf dem Dach: Schatten am Boden (huepft nicht mit), kein Schlagschatten auf der Wand
      ctx.fillStyle="rgba(14,8,10,.42)"; ctx.beginPath(); ctx.ellipse(s.x+5,s.y-(o.dy||0)-1,FIG*.27,FIG*.075,0,0,7); ctx.fill();
    }
    ctx.save();
    ctx.translate(s.x,s.y);
    if(s.vor>0){ const g=1+.08*s.vor; ctx.scale(g,g); }
    if(o.hang||(s.steil&&s.seg!=="band")){ ctx.translate(0,-FIG*.82); ctx.rotate(o.rot); ctx.translate(0,FIG*.82); } else ctx.rotate(o.rot);
    if(o.spiegel)ctx.scale(-1,1);
    const pb=z?canyonPoseBild(z,o.bild):null;
    if(pb){
      const grund=pixelGrundBild(z), m=pb.e.mass, sk=FIG/Math.max(1,(grund&&grund.mass?grund.mass.hoehe:m.hoehe));
      const f=pb.n>1?(o.frQ!=null?Math.min(pb.n-1,Math.floor(o.frQ*pb.n)):(((o.fr<0?0:o.fr)%pb.n)+pb.n)%pb.n):0;
      try{   // Schlagschatten auf der Wand: die Figur haengt dicht davor
        if(s.boden)throw 0;
        const sl=ciSilhouette(pb.e.im,f*m.fw,0,m.fw,m.fh,"#140810");
        ctx.globalAlpha=.45; ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sl,0,0,m.fw,m.fh,-m.mitteX*sk+(o.spiegel?-9:9),-m.unten*sk+5,m.fw*sk,m.fh*sk);
        ctx.globalAlpha=1;
      }catch(e){ ctx.globalAlpha=1; }
      ctx.imageSmoothingEnabled=false;
      try{ ctx.drawImage(pb.e.im,f*m.fw,0,m.fw,m.fh,-m.mitteX*sk,-m.unten*sk,m.fw*sk,m.fh*sk); }catch(e){}
    } else {
      const em=ciErsatz(u,o);
      if(em){
        const eigen=ohneEigeneFigur(u.n), hoch=FIG*(eigen?.9:.92), sk=hoch/(em.unten-em.oben);
        const x=-em.mitte*sk, y=-em.unten*sk, b=CI_ERSATZ*sk, farbe=bahnSeitenFarbe(u.seite);
        ctx.imageSmoothingEnabled=false;
        if(!s.boden){ ctx.globalAlpha=.45; ctx.drawImage(ciSilhouette(ciSt.ersatz,0,0,CI_ERSATZ,CI_ERSATZ,"#140810"),x+(o.spiegel?-9:9),y+5,b,b); ctx.globalAlpha=1; }
        const rand=ciSilhouette(ciSt.ersatz,0,0,CI_ERSATZ,CI_ERSATZ,farbe);
        for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]])ctx.drawImage(rand,x+dx,y+dy,b,b);
        ctx.drawImage(ciSt.ersatz,x,y,b,b);
        const e=eigen?battlePortraitBild(u):null;
        if(e&&e.geladen&&!e.fehler){
          const R=FIG*.215, cy=-hoch+R*.95;
          ctx.save(); if(o.spiegel)ctx.scale(-1,1);
          ctx.beginPath(); ctx.arc(0,cy,R,0,7); ctx.fillStyle="#0b0e14"; ctx.fill();
          ctx.save(); ctx.clip(); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality="high"; ctx.drawImage(e.im,-R,cy-R,2*R,2*R); ctx.restore();
          ctx.lineWidth=3; ctx.strokeStyle="#0b0e14"; ctx.beginPath(); ctx.arc(0,cy,R+1.5,0,7); ctx.stroke();
          ctx.lineWidth=2; ctx.strokeStyle=farbe; ctx.beginPath(); ctx.arc(0,cy,R,0,7); ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
    if(o.griff&&Math.random()<.25)ciSt.staub.push({x:s.x+(Math.random()-.5)*18,y:s.y-(o.hang?FIG*.95:FIG*.8),vx:(Math.random()-.5)*10,vy:6+Math.random()*12,t:0,l:.6,r:2.6,f:"255,250,240"});
  }

  // ---------------- Schilder, Ausrufe, Tafeln (Bildschirm-Koordinaten) ----------------
  function ciSchilder(teile,tafeln){
    const F={...ciFrei(),t:ciFrei().schild}, gesetzt=teile.map(t=>({x:t.sx-t.halb,y:t.sy+2,w:t.halb*2,h:t.hoeh*.7})).concat(tafeln||[]);
    const trifft=(a)=>gesetzt.some(b=>a.x<b.x+b.w+1&&b.x<a.x+a.w+1&&a.y<b.y+b.h+1&&b.y<a.y+a.h+1);
    // Gedraenge: nur Beteiligte (mit Marke) und die beiden Vordersten tragen das grosse Schild, der Rest ein kleines
    const vorderste=new Set([...teile].sort((a,b)=>canyonAnteil(b.s.K)-canyonAnteil(a.s.K)).slice(0,2));
    for(const t of teile)t.dicht=teile.filter(o=>o!==t&&Math.abs(o.sx-t.sx)<110&&Math.abs(o.sy-t.sy)<60).length;
    // ZIEL-AUFSTELLUNG: die vordere Reihe traegt das Schild unter den Fuessen, die hintere ueber dem Kopf, Nachbarn in zwei Stufen.
    // Passt der Name nicht, bleibt die Rangzahl.
    for(const t of teile.filter(t=>t.s.platz).sort((a,b)=>(a.s.K.rang||0)-(b.s.K.rang||0))){
      const u=t.s.K.u, name=u.n.length>12?u.n.slice(0,11)+"…":u.n, pl=t.s.platz;
      setzeFont(ctx,"700 10px 'Barlow Condensed',sans-serif"); const nw=ctx.measureText(name).width;
      const lage=(w,st)=>({x:ciKlemm(t.sx-w/2,F.l,F.r-w), y:pl.reihe?t.sy-14-st*14:t.sy+t.hoeh+3+st*14, w, h:13});
      let box=null;
      for(const w of [nw+22,16]){ for(const st of [pl.stufe,1-pl.stufe,2]){ const a=lage(w,st); if(!trifft(a)){ box=a; break; } } if(box)break; }
      if(!box)box=lage(16,pl.stufe);
      gesetzt.push(box);
      Object.assign(t,{box,name,hm:"",nw,rang:t.s.K.rang||"",nurRang:box.w===16,kurz:null});
    }
    for(const t of [...teile].filter(t=>!t.s.platz).sort((a,b)=>(b.wichtig-a.wichtig)||(vorderste.has(b)-vorderste.has(a))||(a.sy-b.sy))){
      const u=t.s.K.u, name=u.n.length>12?u.n.slice(0,11)+"…":u.n, hm=Math.round(ciMeter(t.s.o.y))+" m";
      // OBEN ANGEKOMMEN (23.12.): am Gipfel stehen alle dicht an dicht, darum eine flache Zeile "Rang + Name" statt
      // zweizeilig mit "OBEN", Kraftring und Hoehe (die waren bei allen gleich und lagen uebereinander).
      const rang=t.s.K.ziel!=null&&!t.s.o.marke?(t.s.K.rang||""):null;
      let klein=rang==null&&!t.wichtig&&t.dicht>=2&&!vorderste.has(t), box=null, nw=0, w=0, h=0;
      const suche=(stufen)=>{
        const bx=ciKlemm(t.sx-w/2,F.l,F.r-w), by=t.sy-h-1;
        for(let v=0;v<stufen;v++){
          const y=by-v*(h>12?12:10);
          if(y<F.t-2)break;
          for(const dx of [0,-w*.55,w*.55]){
            const a={x:ciKlemm(bx+dx,F.l,F.r-w),y,w,h};
            if(!trifft(a))return a;
          }
        }
        return null;
      };
      if(!klein){
        setzeFont(ctx,"700 10px 'Barlow Condensed',sans-serif"); nw=ctx.measureText(name).width; const mw=ctx.measureText(hm).width;
        setzeFont(ctx,"800 9.5px 'Barlow Condensed',sans-serif"); const kw=rang==null&&t.s.marke?ctx.measureText(t.s.marke).width+8:0;
        w=rang!=null?nw+22:Math.max(nw+mw+24,kw); h=rang==null&&t.s.marke?23:13;
        box=suche(4);
        if(!box&&!t.wichtig&&rang==null)klein=true;
      }
      let kurz=null;
      if(klein){
        const erst=u.n.split(" ")[0]; kurz=erst.length>8?erst.slice(0,7)+"…":erst;
        setzeFont(ctx,"700 8.5px 'Barlow Condensed',sans-serif"); w=ctx.measureText(kurz).width+8; h=10;
        box=suche(4);
      }
      // kein freier Platz in der Naehe: direkt ueber der eigenen Figur bleiben (am oberen Bildrand darunter)
      if(!box){ const y=t.sy-h-1; box={x:ciKlemm(t.sx-w/2,F.l,F.r-w),y:y<F.t?t.sy+t.hoeh+2:y,w,h}; }
      gesetzt.push(box);
      Object.assign(t,{box,name,hm,nw,rang,kurz:klein?kurz:null});
    }
    for(const t of teile){
      const b=t.box, K=t.s.K, farbe=bahnSeitenFarbe(K.u.seite);
      const ax=ciKlemm(t.sx,b.x+4,b.x+b.w-4), unter=b.y>t.sy+t.hoeh*.5, ay=unter?b.y:b.y+b.h, zy=unter?t.sy+t.hoeh:t.sy;
      if(Math.hypot(ax-t.sx,ay-zy)>7){ ctx.strokeStyle=farbe; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(t.sx,zy); ctx.stroke(); }
      if(t.kurz){
        ctx.fillStyle="rgba(9,12,18,.8)"; ctx.fillRect(b.x,b.y,b.w,b.h); ctx.fillStyle=farbe; ctx.fillRect(b.x,b.y,2,b.h);
        ctx.textBaseline="middle"; ctx.textAlign="left"; setzeFont(ctx,"700 8.5px 'Barlow Condensed',sans-serif"); ctx.fillStyle="#d8cdb2"; ctx.fillText(t.kurz,b.x+4.5,b.y+5.5);
        continue;
      }
      const ny=b.y+b.h-13;
      ctx.fillStyle="rgba(9,12,18,.88)"; ctx.fillRect(b.x,ny,b.w,13);
      ctx.fillStyle=farbe; ctx.fillRect(b.x,ny,2.5,13);
      if(t.rang!=null){
        if(t.nurRang){ ctx.fillStyle="#ffe08a"; ctx.fillRect(b.x+2,ny+1.5,13,10); ctx.textBaseline="middle"; ctx.textAlign="center"; setzeFont(ctx,"800 9.5px 'Barlow Condensed',sans-serif"); ctx.fillStyle="#140c04"; ctx.fillText(String(t.rang),b.x+8.5,ny+7); continue; }
        ctx.fillStyle="#ffe08a"; ctx.fillRect(b.x+4,ny+1.5,12,10);
        ctx.textBaseline="middle"; ctx.textAlign="center"; setzeFont(ctx,"800 9.5px 'Barlow Condensed',sans-serif"); ctx.fillStyle="#140c04"; ctx.fillText(String(t.rang),b.x+10,ny+7);
        ctx.textAlign="left"; setzeFont(ctx,"700 10px 'Barlow Condensed',sans-serif"); ctx.fillStyle="#f4e6c4"; ctx.fillText(t.name,b.x+19,ny+7);
        continue;
      }
      const res=ciKlemm(K.res,0,1);
      ctx.strokeStyle="rgba(255,255,255,.18)"; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(b.x+9.5,ny+6.5,4.4,0,7); ctx.stroke();
      ctx.strokeStyle=res<.3?"#ff6058":res<.55?"#f3b54a":"#62d394"; ctx.beginPath(); ctx.arc(b.x+9.5,ny+6.5,4.4,-Math.PI/2,-Math.PI/2+Math.PI*2*res); ctx.stroke();
      ctx.textBaseline="middle"; ctx.textAlign="left"; setzeFont(ctx,"700 10px 'Barlow Condensed',sans-serif");
      ctx.fillStyle="#f4e6c4"; ctx.fillText(t.name,b.x+17,ny+7);
      ctx.fillStyle=CANYON_WEG_FARBE[K.weg]; ctx.textAlign="right"; ctx.fillText(t.hm,b.x+b.w-3,ny+7);
      if(t.s.marke){
        ctx.fillStyle=t.s.mf||"#f0c35a"; ctx.fillRect(b.x,b.y,b.w,10);
        ctx.fillStyle="#140c04"; ctx.textAlign="center"; setzeFont(ctx,"800 9.5px 'Barlow Condensed',sans-serif"); ctx.fillText(t.s.marke,b.x+b.w/2,b.y+5.5);
      }
    }
    return gesetzt;
  }
  function ciHoehenmarken(zuSchirm,gKam){
    const F=ciFrei();
    setzeFont(ctx,"700 9.5px 'Barlow Condensed',sans-serif"); ctx.textBaseline="middle";
    for(let g=gKam;g<=gKam;g++){
      for(let m=5;m<=CI.METER;m+=5){
        const v=CANYON_BILD.FUSS-m/CI.METER*(CANYON_BILD.FUSS-16), ox=g*CANYON_LANG.IX;
        const a=zuSchirm(ciP(ox-26,v,0)), b=zuSchirm(ciP(ox+CANYON_BILD.B+26,v,0));
        if(b[0]<F.l||a[0]>F.r)continue;
        ctx.strokeStyle="rgba(244,230,196,.34)"; ctx.lineWidth=1; ctx.setLineDash([5,6]); ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke(); ctx.setLineDash([]);
        // Marke am linken Bildrand der Wand (rutscht mit, wenn die Kamera hineinfaehrt)
        const x=ciKlemm(a[0]-30,F.l+2,F.r-32), y=a[1]+(b[1]-a[1])*ciKlemm((x+30-a[0])/Math.max(1,b[0]-a[0]),0,1);
        if(y<F.t||y>F.b)continue;
        ctx.fillStyle="rgba(9,12,18,.85)"; ctx.fillRect(x,y-6.5,29,13); ctx.fillStyle="#f4e6c4"; ctx.textAlign="center"; ctx.fillText(m+" m",x+14.5,y+.5);
      }
    }
  }
  // Wer fuehrt, wie hoch, wie gross der Abstand
  function ciStand(alle){
    const F=ciFrei(), reihe=canyonHudReihe().map(u=>CANYON.K.get(u.id)).filter(Boolean);
    if(!reihe.length)return;
    const erster=reihe[0], gegner=reihe.find(K=>K.u.seite!==erster.u.seite);
    // Die Routen sind verschieden lang, darum zaehlt der Anteil der eigenen Route (so ordnet auch die Rangliste).
    const gleich=gegner&&Math.round(canyonAnteil(erster)*100)===Math.round(canyonAnteil(gegner)*100);
    const proz=(K)=>(canyonAnteil(K)*100).toFixed(gleich?1:0).replace(".",",")+" %";
    const ort=(K)=>{ if(K.ziel!=null)return "oben"; const p=canyonBildOrt(K); return (bahnCanyonLang?CANYON_GEBIET_NAME[ciGebietVonBild(p.x)]+", ":"")+Math.round(ciMeter(p.y))+" m hoch"; };
    let text=rennT<=0.05?"Am Wandfuß · Ziel: "+(bahnCanyonLang?"Buzzer am Ende der Halle":"Gipfelglocke in "+CI.METER+" m Höhe"):"VORN "+erster.u.n+(erster.ziel!=null?" · oben":" · "+proz(erster)+" der Route ("+ort(erster)+")");
    if(rennT>0.05&&gegner){
      if(erster.ziel!=null&&gegner.ziel!=null)text+=" · "+((gegner.ziel-erster.ziel)*zeitFaktor()).toFixed(1).replace(".",",")+" s vor "+gegner.u.n;
      else text+=" · Gegner "+gegner.u.n+" "+proz(gegner)+" ("+ort(gegner)+")";
    }
    setzeFont(ctx,"800 12px 'Barlow Condensed',sans-serif");
    const w=ctx.measureText(text).width+22, x=ciKlemm((F.l+F.r)/2-w/2,F.l,F.r-w), y=F.b-18;
    ctx.fillStyle="rgba(9,12,18,.9)"; ctx.fillRect(x,y,w,17);
    ctx.fillStyle=bahnSeitenFarbe(erster.u.seite); ctx.fillRect(x,y,3,17);
    ctx.fillStyle="#f4e6c4"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x+w/2+1,y+9);
  }
  // Hoehenleiste: je Gebiet eine Saeule, ein Punkt je Kletterer in Teamfarbe
  function ciHoehenleiste(alle){
    const F=ciFrei(), n=ciGebiete(), bw=34, w=n*bw+8, h=92, x=F.r-w-2, y=F.b-h-22;
    ctx.fillStyle="rgba(9,12,18,.82)"; ctx.fillRect(x,y,w,h);
    ctx.textBaseline="middle"; ctx.textAlign="center";
    for(let g=0;g<n;g++){
      const cx=x+4+g*bw+bw/2;
      ctx.fillStyle="rgba(244,230,196,.10)"; ctx.fillRect(cx-bw/2+2,y+14,bw-4,h-18);
      setzeFont(ctx,"700 8px 'Barlow Condensed',sans-serif"); ctx.fillStyle="#b9c3d4"; ctx.fillText(bahnCanyonLang?CANYON_GEBIET_NAME[g]:"Höhe",cx,y+8);
    }
    const je=new Map();
    for(const K of alle){
      const p=canyonBildOrt(K), g=K.ziel!=null?n-1:ciGebietVonBild(p.x), m=K.ziel!=null?CI.METER:Math.min(CI.METER,ciMeter(p.y));
      const py=y+h-6-m/CI.METER*(h-24), k=g+":"+Math.round(py/5), i=je.get(k)||0; je.set(k,i+1);
      const px=x+4+g*bw+7+(i%4)*7;
      ctx.fillStyle="#0b0e14"; ctx.fillRect(px-3.5,py-3.5-Math.floor(i/4)*6,7,7); ctx.fillStyle=bahnSeitenFarbe(K.u.seite); ctx.fillRect(px-2.5,py-2.5-Math.floor(i/4)*6,5,5);
    }
  }

  // ---------------- Hauptzeichnung ----------------
  function zeichneClimbingIso(){
    ciBilderLaden();
    const alle=LAEUFER.map(u=>CANYON.K.get(u.id)).filter(Boolean);
    if(ciSt.fuer!==CANYON){ ciSt.fuer=CANYON; ciSt.kam=null; ciSt.nach=0; ciSt.vorab=0; ciSt.letzteUz=null; ciSt.gelesen=0; ciSt.rufe=[]; ciSt.wellen=[]; ciSt.staub=[]; ciSt.glockeT=-9; ciSt.jubel=-9; ciSt.bake=null; ciSt.orte.clear(); ciSt.versatz=new Map(); ciSt.blick.clear(); ciSt.vorne.clear(); ciSt.nah.clear(); ciSt.rohX.clear(); ciSt.sieger.clear(); }
    const uz=rennT*zeitFaktor(), dt=ciSt.letzteUz==null?0:Math.max(0,Math.min(.1,uz-ciSt.letzteUz));
    const roh=ciSt.letzteUz==null?1e9:uz-ciSt.letzteUz; ciSt.letzteUz=uz;
    const jetzt=wandMs(), nachKurz=done&&kfaLaeuft();
    // nach dem Spielende steht rennT, der Gang zum Platz laeuft weiter: in der Kurzfassung nach deren Uhr (Film = Spiel), sonst nach der Wanduhr
    const wandDt=nachKurz?Math.max(0,kfa.nach-ciSt.nach):ciSt.letzteWandMs==null?0:Math.max(0,Math.min(.2,(jetzt-ciSt.letzteWandMs)/1000)); ciSt.letzteWandMs=jetzt;
    ciSt.nach=done?ciSt.nach+wandDt:0;
    ciErsatzVorab(alle);
    const ziel=ciKamZiel();
    const k=!ciSt.kam||roh>1.5||roh<0?1:(roh>0?1-Math.exp(-roh*2.4):(rennT<=0?1:1-Math.exp(-wandDt*3)));
    if(!ciSt.kam)ciSt.kam={x:ziel.x,y:ziel.y,z:ziel.z};
    const C=ciSt.kam; C.x+=(ziel.x-C.x)*k; C.y+=(ziel.y-C.y)*k; C.z+=(ziel.z-C.z)*k;
    const F=ciFrei(), mx=(F.l+F.r)/2, my=(F.t+F.b)/2, z=C.z;
    const zuSchirm=(p)=>[mx+(p[0]-C.x)*z, my+(p[1]-C.y)*z];
    // Ereignisse lesen
    while(ciSt.gelesen<CANYON.ereignisse.length){
      const e=CANYON.ereignisse[ciSt.gelesen++];
      if(e.typ==="rangel"){ ciSt.sieger.set(e.id,true); ciSt.sieger.set(e.m,false); }   // wer sich durchsetzt, stoesst; der andere taumelt
      if(e.typ==="ziel"){ ciSt.glockeT=uz; ciSt.jubel=uz+1.6; ciSt.wellen.push({r:10,a:.95}); }
      if(rennT-e.t<0.5)ciSt.rufe.push({e,t0:uz});
    }
    ciSt.rufe=ciSt.rufe.filter(r=>uz-r.t0<1.4&&uz>=r.t0);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    // Himmel, Fernpanorama, ferne Felsreihe (Bildschirm, leichte Parallaxe)
    const hg=ctx.createLinearGradient(0,0,0,H); hg.addColorStop(0,"#1c1024"); hg.addColorStop(.5,"#5a2a2a"); hg.addColorStop(1,"#c2713a");
    ctx.fillStyle=hg; ctx.fillRect(0,0,W,H);
    const pano=ciDa("panorama"); if(pano){ const pw=W*1.25, ph=pw*224/400; ctx.globalAlpha=.7; ctx.drawImage(pano,W/2-pw/2-(C.x-1200)*z*.04,H-ph*.86-(C.y-500)*z*.04,pw,ph); ctx.globalAlpha=1; }
    const fern=ciDa("reihe_e3"); if(fern){ const rw=792*.7, rh=300*.7, dx=((-(C.x*z*.16))%(rw*2)+rw*2)%(rw*2); ctx.globalAlpha=.55;
      for(let i=-2;i<4;i++){ ctx.save(); ctx.translate(dx+i*rw,H*.42-(C.y-500)*z*.08+((i&1)?14:0)); if(i&1){ ctx.translate(rw,0); ctx.scale(-1,1); } ctx.drawImage(fern,0,0,rw,rh); ctx.restore(); }
      ctx.globalAlpha=1; }
    // Welt
    ctx.save();
    ctx.translate(mx,my); ctx.scale(z,z); ctx.translate(-C.x,-C.y);
    const bereit=ciBereit(), schl=(bahnCanyonLang?"l":"k")+"|"+bereit+"|"+alle.map(K=>K.u.id+K.weg[0]).join("");
    if(!ciSt.bake||ciSt.schluessel!==schl){ ciSt.bake=ciBacken(alle); ciSt.schluessel=schl; }
    ctx.drawImage(ciSt.bake.c,ciSt.bake.R.x0,ciSt.bake.R.y0);
    if(bahnCanyonLang)ciUebergaenge();
    ciSt.tafeln=[];
    ciGlocke(uz,dt);
    const farbe0=bahnSeitenFarbe(0), farbe1=bahnSeitenFarbe(1), kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"",(VEREIN[1]&&VEREIN[1].kurz)||""];
    ciFahne(-60,CI.BODEN,44,farbe0,kurz[0],uz); ciFahne(748,CI.BODEN,44,farbe1,kurz[1],uz);
    { const gl=canyonGlocke(); ciFahne(ciFaecher(gl[0],gl[1])-70,gl[1]+6,-26,"#f0c35a","ZIEL",uz,96); }
    for(let g=0;g<ciGebiete()-1;g++){ const q=CANYON_GELAENDE[g].glocke; ciFahne(ciFaecher(g*CANYON_LANG.IX+q[0],q[1])+28,q[1]+4,-24,"#e8e0c8","GIPFEL "+(g+1),uz,90); }
    const sichten=new Map(alle.map(K=>[K,ciSicht(K,uz,dt)]));
    ciEntzerren(sichten,dt,roh>1.5||roh<0);
    ciKontakt(sichten,dt,roh>1.5||roh<0,uz);
    if(ciSolo())for(const q of sichten.values())if(q.sturz&&q.sturz.t>q.sturz.fang-.05&&q.sturz.t<q.sturz.fang+.12&&Math.random()<.9)   // faengt sich: Griffspritzer
      ciSt.staub.push({x:q.x+(Math.random()-.5)*36,y:q.y-CI.FIG*.9,vx:(Math.random()-.5)*60,vy:-20-Math.random()*30,t:0,l:.55,r:3.5,f:"255,250,240"});
    for(const q of sichten.values())if(q.sturz&&(q.sturz.t<q.sturz.fang+.1)&&Math.random()<.8)ciSt.staub.push({x:q.x+(Math.random()-.5)*30,y:q.y-CI.FIG*.3,vx:(Math.random()-.5)*40,vy:-10-Math.random()*25,t:0,l:.7,r:5,f:"222,196,156"});
    ciSeile(alle,sichten);
    // Wer vorn steht, entscheidet der Standort OHNE das Huepfen (o.dy): sonst springen Jubelnde an der Glocke staendig voreinander.
    const tiefe=(q)=>q.y-(q.o.dy||0)+q.vor*CI.FIG*.6;
    const reihe=[...sichten.values()].sort((a,b)=>(tiefe(a)-tiefe(b))||(a.K.u.id-b.K.u.id));
    for(const s of reihe)if(!s.sturz)ciFigur(s);
    ciSeile(alle,sichten,true);
    for(const s of reihe)if(s.sturz){   // Schein hinter dem Fallenden, damit er im Gedraenge auffaellt
      const my2=s.y-CI.FIG*.5, gl=ctx.createRadialGradient(s.x,my2,6,s.x,my2,CI.FIG*.85);
      gl.addColorStop(0,"rgba(255,96,88,.75)"); gl.addColorStop(1,"rgba(255,96,88,0)"); ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(s.x,my2,CI.FIG*.85,0,7); ctx.fill();
      ciFigur(s);
    }
    ciSt.staub=ciSt.staub.filter(q=>{ q.t+=dt; if(q.t>q.l)return false; q.x+=q.vx*dt; q.y+=q.vy*dt; q.vy+=30*dt; ctx.fillStyle="rgba("+q.f+","+((1-q.t/q.l)*.8).toFixed(2)+")"; const r=q.r*(1+q.t*2); ctx.fillRect(q.x-r/2,q.y-r/2,r,r); return true; });
    // Kontakt und Missgeschick sichtbar; der Stoss-Stern nur, wenn beide Figuren im Bild direkt beieinander sind
    for(const r of ciSt.rufe){
      const e=r.e, K=CANYON.K.get(e.id); if(!K)continue;
      const a=sichten.get(K), q=(uz-r.t0)/1.4;
      if(e.typ==="rangel"&&e.m>=0){ const b=sichten.get(CANYON.K.get(e.m));
        if(b&&Math.hypot(a.x-b.x,a.y-b.y)<60&&q<.6){ const x=(a.x+b.x)/2, y=(a.y+b.y)/2-CI.FIG*.55;
          ctx.fillStyle="rgba(255,230,140,"+(1-q).toFixed(2)+")"; ctx.beginPath(); for(let i=0;i<16;i++){ const w=i/16*6.283+q*3, rr=(i&1?7:18)*(1+q); i?ctx.lineTo(x+Math.cos(w)*rr,y+Math.sin(w)*rr):ctx.moveTo(x+Math.cos(w)*rr,y+Math.sin(w)*rr); } ctx.closePath(); ctx.fill(); } }
      if((e.typ==="rutsch"||e.typ==="sturz"||e.typ==="fehlgriff")&&q<.55){ ctx.fillStyle="rgba(215,190,150,"+(.8*(1-q/.55)).toFixed(2)+")"; for(let i=0;i<9;i++){ const w=i/9*6.283; ctx.beginPath(); ctx.arc(a.x+Math.cos(w)*(10+q*50),a.y-CI.FIG*.7+Math.sin(w)*(7+q*26)+q*40,4+q*5,0,7); ctx.fill(); } }
    }
    ciPublikum(uz);
    ctx.restore();
    // Bildschirm-Ebene: Hoehenmarken, Schilder, Ausrufe, Stand
    const gKam=ciKlemm(Math.floor((C.x/(CI.SU*CANYON_LANG.IX))+.05),0,ciGebiete()-1);
    ciHoehenmarken(zuSchirm,gKam);
    const teile=[];
    ciSt.orte.clear();
    for(const [K,s] of sichten){
      const fuss=zuSchirm([s.x,s.y]), huepf=K.ziel!=null?(s.o.dy||0)+4:0, kopf=zuSchirm([s.x,s.y-huepf-CI.FIG*(s.o.hang?1.15:1.02)]);   // oben steht das Schild still, nur die Figur huepft
      ciSt.orte.set(K.u.id,[fuss[0],fuss[1]-CI.FIG*z*.5]);
      if(fuss[0]<F.l-10||fuss[0]>F.r+10||kopf[1]>F.b||fuss[1]<F.schild)continue;
      if(kfaBildAn()&&!s.platz&&kopf[1]<F.schild-20)continue;   // Kopf schon ueber dem Bildrand: kein Schild unter den Fuessen einer Randfigur
      const sy=Math.max(F.schild+14,kopf[1]);
      teile.push({s,sx:kopf[0],sy,hoeh:Math.max(12,fuss[1]-sy),halb:CI.FIG*z*.28,wichtig:s.marke?1:0});
    }
    ciSchilder(teile,ciSt.tafeln.map(r=>{ const a=zuSchirm([r[0],r[1]]), b=zuSchirm([r[2],r[3]]); return {x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1]}; }));
    if(!kfaBildAn()){ ciStand(alle); ciHoehenleiste(alle); }   // Kurzfassung (65-07): ohne VORN-Zeile und Routen-Inset
    const vg=ctx.createRadialGradient(W/2,H*.48,H*.55,W/2,H*.5,W*.62); vg.addColorStop(0,"rgba(20,8,12,0)"); vg.addColorStop(1,"rgba(16,6,10,.45)");
    ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    ctx.restore();
  }
  function ciSchirmXY(u){ const p=ciSt.orte.get(u.id); return p?{x:p[0],y:p[1]}:{x:W/2,y:H/2}; }
  // Die Canyon-Sonde zeigt die Kamera der Buehne, die gerade gezeichnet wird.
  let ciProbeLaeuft=false;
  function ciHudProbe(){
    ciProbeLaeuft=true;
    try{
      const o=canyonHudProbe();
      if(o&&o.totaleZ!==undefined){ o.kamZiel=ciSt.fuer===CANYON&&ciSt.kam?{...ciSt.kam}:null; o.totaleZ=ciTotaleZiel().z; }
      return o;
    } finally { ciProbeLaeuft=false; }
  }
  // </hash-aus>
