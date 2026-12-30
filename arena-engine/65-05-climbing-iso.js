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
  // PLATZ AN DER WAND (30.12., Chris: "die leute kommen nicht aneinander vorbei, alles stapelt sich"): Spuren nebeneinander und Tiefe,
  // Ueberholen aussen herum, Warten mit Grund, Einblender und Bedienleiste aus dem Bild. Zurueck: ?climbingTiefe=alt oder
  // localStorage "olyClimbingTiefe"="0" (Sonde climbingTiefeQa(false)).
  let ciTiefeQa=null;
  function ciTiefeAktiv(){
    if(ciTiefeQa!==null)return ciTiefeQa;
    try{
      const m=/[?&]climbingTiefe=(neu|alt)\b/.exec((typeof location!=="undefined"&&location.search)||"");
      if(m)return m[1]==="neu";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyClimbingTiefe")==="0");
    }catch(e){ return true; }
  }
  // Raute: Wandachse u laeuft nach rechts unten (K), Tiefe d (aus der Wand heraus) nach links unten, v ist die Hoehe (nach unten positiv).
  const CI={SU:1.45, SV:0.88, K:0.11, DX:-0.62, DY:0.55, FIG:92, BODEN:600, TIEFE:215, DECKE:80, METER:20, ZMAX:0.95};
  // RELIEF (30.12., Chris: "noch zu 2D"): Pfeiler, Kamine und Ueberhaenge mit echter Tiefe, schraegerer Blick. Zurueck: ?climbingRelief=alt
  // oder localStorage "olyClimbingRelief"="0" (Sonde climbingReliefQa(false)).
  let ciReliefQa=null;
  function ciReliefAktiv(){
    if(ciReliefQa!==null)return ciReliefQa;
    try{
      const m=/[?&]climbingRelief=(neu|alt)\b/.exec((typeof location!=="undefined"&&location.search)||"");
      if(m)return m[1]==="neu";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyClimbingRelief")==="0");
    }catch(e){ return true; }
  }
  const CI_BLICK={neu:{SU:1.36, K:0.2, DX:-0.8, DY:0.57}, alt:{SU:1.45, K:0.11, DX:-0.62, DY:0.55}};
  let ciReliefAn=false;
  function ciBlick(){ ciReliefAn=ciReliefAktiv(); Object.assign(CI,ciReliefAn?CI_BLICK.neu:CI_BLICK.alt); }
  // Bloecke [u0,v0,u1,v1,d] in Wandbild-Punkten je Gebiet: d>0 springt vor (Pfeiler, Ueberhang), d<0 ist ein Kamin
  const CI_BLOECKE=[
    [[30,110,150,600,46],[190,20,240,600,-38],[268,262,390,600,32],[318,72,452,184,54],[452,374,540,600,58],[548,10,592,330,-34],[612,196,706,352,38],[640,404,790,600,42],[712,24,790,150,46]],
    [[50,300,170,600,40],[120,30,230,190,52],[262,12,304,330,-36],[322,380,452,600,56],[430,200,520,352,34],[574,40,640,600,44],[668,14,708,600,-38],[716,270,790,600,48]],
    [[20,20,120,170,44],[96,250,196,600,50],[228,12,268,600,-34],[300,390,410,600,36],[356,60,500,186,56],[520,230,610,600,42],[636,18,680,340,-36],[692,60,790,330,40]]];
  function ciRelief(u,v){
    if(!ciReliefAn)return 0;
    const g=bahnCanyonLang?ciKlemm(Math.floor((u+90)/CANYON_LANG.IX),0,CANYON_LANG.N-1):0, l=u-g*CANYON_LANG.IX;
    for(const b of CI_BLOECKE[g])if(l>=b[0]&&l<=b[2]&&v>=b[1]&&v<=b[3]){ const rand=Math.min(l-b[0],b[2]-l,v-b[1],b[3]-v); return b[4]*ciKlemm(.3+rand/26,0,1); }
    return 0;
  }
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
  const ciRoh=(u,v,d)=>ciP(ciFaecher(u,v),v,d);
  // Alles an der Wand (Griffe, Wege, Haken, Seile, Figuren) folgt dem Relief
  const ciPunkt=(u,v,d)=>ciP(ciFaecher(u,v),v,(d||0)+ciRelief(u,v));

  const ciSt={regie:{gelesen:0,fuehrt:null,moment:null,S:null,fokus:[],art:""}, bake:null, schluessel:"", bilder:Object.create(null), geladen:false, kam:null, letzteUz:null, letzteWandMs:null, fuer:null,
    gelesen:0, rufe:[], wellen:[], staub:[], tief:new Map(), fels:new Map(), felsAlpha:[], orte:new Map(), versatz:new Map(), spur:new Map(), frei:null, freiT:0, schattenLw:null, jubel:-9};
  function ciBilderLaden(){
    canyonBilderLaden();
    if(ciSt.geladen)return; ciSt.geladen=true;
    for(const [n,pfad] of [["pub_a","../sprites/arena/publikum/wueste/publikum_sitz_a.png"],["pub_b","../sprites/arena/publikum/wueste/publikum_sitz_b.png"],
      ["jub_a","../sprites/arena/publikum/wueste/publikum_jubel_a.png"],["jub_b","../sprites/arena/publikum/wueste/publikum_jubel_b.png"],["bloecke","../sprites/arena/climbing/canyon_bloecke.png"]])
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

  // Ein Block ist ein Stueck Wand, das vor- oder zurueckspringt: Stirnflaeche, Flanken und Deckflaeche tragen dieselbe Pixel-Felstextur
  // wie die Wand (nur heller oder dunkler), die Kanten sind unregelmaessig, keine Umrisslinien.
  function ciReliefBacken(g,c,wand){
    const ox=g*CANYON_LANG.IX;
    const zack=(a,b,saat)=>{ const out=[], n=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/24)); for(let i=0;i<n;i++){ const t=i/n, j=i?18:5; out.push([a[0]+(b[0]-a[0])*t+(ciHash(i,saat)-.5)*j, a[1]+(b[1]-a[1])*t+(ciHash(i,saat+1)-.5)*j]); } return out; };
    const pfad=(q)=>{ c.beginPath(); q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.closePath(); };
    const ton=(hell)=>{ c.fillStyle=hell>0?"rgba(255,206,150,"+hell+")":"rgba(14,4,12,"+(-hell)+")"; c.fill(); };
    // Stirnflaeche: das Wandbild an derselben Stelle, um d nach vorn geschoben
    const stirn=(rand,d,hell)=>{ const q=rand.map(p=>ciRoh(p[0],p[1],d)); c.save(); pfad(q); c.clip();
      const o=ciP(ox,0,d); c.transform(CI.SU,CI.SU*CI.K,0,CI.SV,o[0],o[1]); c.drawImage(wand,-40,0,CANYON_BILD.B+80,600); c.restore(); pfad(q); ton(hell); return q; };
    // Flanke oder Deckflaeche: ein Streifen Wandtextur, in die Tiefe geschert
    const flaeche=(A,B,C2,D,oben,saat,hell)=>{ c.save(); pfad([A,B,C2,D]); c.clip();
      const bw=wand.width, bh=wand.height, sx=(ciHash(saat,3)*.6)*bw, sy=(ciHash(saat,5)*.6)*bh;
      c.translate(A[0],A[1]);
      if(oben)c.transform(CI.SU,CI.SU*CI.K,CI.DX,CI.DY,0,0); else c.transform(CI.DX,CI.DY,0,CI.SV,0,0);
      c.drawImage(wand,sx,sy,bw*.4,bh*.4,-40,-40,CANYON_BILD.B*.55,600*.55); c.restore(); pfad([A,B,C2,D]); ton(hell); };
    CI_BLOECKE[g].forEach((b,k)=>{
      const [u0,v0,u1,v1,d]=b, E=[[u0+ox,v0],[u1+ox,v0],[u1+ox,v1],[u0+ox,v1]], rand=[];
      E.forEach((a,i)=>zack(a,E[(i+1)%4],g*31+k*7+i).forEach(p=>rand.push(p)));
      const w=rand.map(p=>ciRoh(p[0],p[1],0)), f=rand.map(p=>ciRoh(p[0],p[1],d));
      if(d>0){
        pfad(w.map(p=>[p[0]+d*.6,p[1]+d*.46])); ton(-.34); pfad(w.map(p=>[p[0]+d*.34,p[1]+d*.28])); ton(-.22);   // Schlagschatten, weich in zwei Stufen
        for(let i=0;i<rand.length;i++){ const j=(i+1)%rand.length, du=rand[j][0]-rand[i][0], dv=rand[j][1]-rand[i][1], oben=du>Math.abs(dv)*.8, rechts=!oben&&dv>Math.abs(du)*.8;
          if(oben)flaeche(w[i],w[j],f[j],f[i],true,k*5+1,.1); else if(rechts)flaeche(w[i],w[j],f[j],f[i],false,k*5+2,-.5); }
        stirn(rand,d,.05);
      } else {
        c.save(); pfad(w); c.clip();
        stirn(rand,d,-.5);
        // Kamin: die linke Wange liegt im Schatten, die rechte faengt Licht
        const a=ciRoh(u0+ox,v0,0), e=ciRoh(u0+ox,v1,0), a2=ciRoh(u0+ox,v0,d), e2=ciRoh(u0+ox,v1,d);
        flaeche(a,e,e2,a2,false,k*5+3,-.66);
        c.restore();
      }
    });
  }
  // ---------------- Wand je Gebiet (einmal gebacken) ----------------
  // Felsabsatz: schmale Leiste aus dem Gestein, unregelmaessige Vorderkante -- die Kletterer haengen an der Wand, nicht auf einem Steg
  function ciAbsatz(g,c,u0,u1,v,tief,dick){
    const T=CI_TON[g], hinten=[], vorn=[], unten=[];
    for(let i=0,u=u0;;i++,u+=26){
      const x=Math.min(u,u1), t=tief*(.55+ciHash(i,g+v)*.75), h=dick*(.7+ciHash(i,g+v+3)*.9);
      const r=ciRelief(x,v), fx=ciFaecher(x,v); hinten.push(ciP(fx,v,r)); const q=ciP(fx,v+ciHash(i,g+v+9)*3,r+t); vorn.push(q); unten.push([q[0]-2,q[1]+h]);
      if(x>=u1)break;
    }
    ciPoly(c,vorn.concat(unten.map(p=>[p[0],p[1]+8]).reverse()),"rgba(14,5,4,.34)");
    ciPoly(c,vorn.concat([...unten].reverse()),T.av,"rgba(10,4,4,.75)",1.4);
    ciPoly(c,hinten.concat([...vorn].reverse()),T.ao,"rgba(10,4,4,.45)",1);
    c.strokeStyle=T.kante; c.lineWidth=1.3; c.beginPath(); vorn.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.stroke();
  }
  // Klettergriffe und Kreidespur entlang eines Wegs (Punkte in Wandbild-Koordinaten)
  function ciRoute(c,pts,farbe,blatt,saat,abstand,gr,nurGriffe){
    const bild=ciDa(blatt), P=[];
    for(let i=0;i+1<pts.length;i++){
      const [a,b]=[pts[i],pts[i+1]], n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/8));
      for(let k=0;k<n;k++)P.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);
    }
    P.push(pts[pts.length-1]);
    const Q=P.map(q=>ciPunkt(q[0],q[1],0));
    c.lineCap="round"; c.lineJoin="round";
    if(!nurGriffe){
    c.strokeStyle="rgba(20,8,6,.45)"; c.lineWidth=7; c.beginPath(); Q.forEach((q,i)=>i?c.lineTo(q[0],q[1]-8):c.moveTo(q[0],q[1]-8)); c.stroke();
    c.strokeStyle=farbe; c.lineWidth=2.6; c.setLineDash([3,9]); c.beginPath(); Q.forEach((q,i)=>i?c.lineTo(q[0],q[1]-8):c.moveTo(q[0],q[1]-8)); c.stroke(); c.setLineDash([]);
    }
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
      if(ciReliefAn)ciReliefBacken(g,c,wand);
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
    // Breite Routen: je zwei Griffreihen daneben, damit zwei Kletterer nebeneinander Halt haben
    if(ciTiefeAktiv())for(const w of ["kraft","technik","ausdauer"])for(const du of [-29,29])
      ciRoute(c,W3[w].slice(1).map(q=>[q[0]+du,q[1]+(du>0?6:-4)]),CANYON_WEG_FARBE[w],CANYON_SAETZE[g].griffe[w]||CANYON_WEG_GRIFFE[w],g*131+du+w.length*11,42,15,true);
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
    let t=ciKlemm(hudBandUnten()+2,4,H*.4);
    // In der App steht der Spielstand als eigene Tafel ueber der Leinwand: dort zaehlt seine echte Unterkante.
    try{ const sb=document.querySelector(".oly-hud-erlebnis .hud.sb"), cb=cv.getBoundingClientRect(); if(sb&&cb.height){ const sr=sb.getBoundingClientRect(); if(sr.height)t=ciKlemm((sr.bottom-cb.top)*(H/cb.height)+4,4,H*.4); } }catch(e){}
    let b=H-4;
    if(ciTiefeAktiv())try{
      const cb=cv.getBoundingClientRect(), raum=cv.parentElement;
      if(cb.height&&raum){
        for(const k of raum.querySelectorAll(":scope > .ctrl")){ const kb=k.getBoundingClientRect(); if(kb.height&&kb.top>cb.top+cb.height*.5&&kb.top<cb.bottom)b=Math.min(b,(kb.top-cb.top)*(H/cb.height)-4); }
        for(const k of raum.querySelectorAll(".ls-band")){ const kb=k.getBoundingClientRect(); if(kb.height&&kb.top<cb.top+cb.height*.3&&kb.bottom>cb.top)t=Math.max(t,(kb.bottom-cb.top)*(H/cb.height)+4); }
      }
    }catch(e){}
    ciSt.frei={l,r,t,b:Math.max(b,t+H*.5)};
    return ciSt.frei;
  }
  // Freie Flaeche der Kamera: unter dem FUEHRT-Band (seine letzte Unterkante), damit die gezeigten Kletterer nicht dahinter liegen
  function ciKamFrei(){
    const F=ciFrei();
    if(!ciTiefeAktiv()||!ciSt.standKante)return F;
    return {l:F.l, r:F.r, b:F.b, t:Math.max(F.t,Math.min(ciSt.standKante,F.b-H*.45))};
  }
  // Bildausschnitt eines Gebiets von der Oberkante bis zur Startlinie
  function ciGebietZiel(g){
    const F=ciKamFrei(), ox=g*CANYON_LANG.IX;
    const x0=ciP(ox-30,0,95)[0], x1=ciP(ox+CANYON_BILD.B+30,0,-CI.DECKE*.6)[0];
    const y0=ciP(ox-30,-34,-CI.DECKE*.7)[1], y1=ciP(ox+CANYON_BILD.B*.9,CI.BODEN,100)[1];
    return {x:(x0+x1)/2, y:(y0+y1)/2, z:Math.min((F.r-F.l)/(x1-x0),(F.b-F.t)/(y1-y0))};
  }
  function ciTotaleZiel(){
    if(!bahnCanyonLang)return ciGebietZiel(0);
    const F=ciKamFrei(), R=ciWeltRahmen();
    return {x:R.x0+R.w/2, y:R.y0+R.h/2, z:Math.min((F.r-F.l)/(R.w-200),(F.b-F.t)/(R.h-60))};
  }
  function ciRahmenUm(pts,zMin,zMax,randX,randY){
    const F=ciKamFrei();
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const p of pts){ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); }
    const z=ciKlemm(Math.min((F.r-F.l)/(x1-x0+randX),(F.b-F.t)/(y1-y0+randY)),zMin,Math.max(zMin,zMax));
    return {x:(x0+x1)/2, y:(y0+y1)/2, z};
  }
  function ciOrtVon(K){ const p=canyonBildOrt(K); return ciPunkt(p.x,p.y,4); }
  function ciGebietVonBild(u){ return bahnCanyonLang?ciKlemm(Math.floor((u+50)/CANYON_LANG.IX),0,CANYON_LANG.N-1):0; }
  // ---------------- Regie (29.12.): nah am Duell um die Spitze, Schnitt auf Fehler, Rutscher, Ueberholen. Nur Anzeige. ----------------
  // Rang = wie wichtig der Moment ist; ein laufender Moment wird nur von einem deutlich wichtigeren abgeloest.
  const CI_MOMENT={ziel:5, sturz:5, rutsch:5, fuehrung:4.2, ueberholt:4, fehlgriff:3, wackel:3, rangel:2, zieht:2, schiebt:1.2, lippe:1.2, rast:1};
  const CI_WORT={ziel:"OBEN!", sturz:"STURZ INS SEIL", rutsch:"ABGERUTSCHT", fuehrung:"NEUE FÜHRUNG", ueberholt:"ÜBERHOLT", fehlgriff:"GRIFF VERFEHLT", wackel:"WANKT", rangel:"RANGELEI", zieht:"ZIEHT HOCH", schiebt:"ANGESCHOBEN", lippe:"ÜBER DIE LIPPE", rast:"AM LIMIT"};
  const ciOffen=(alle)=>alle.filter(K=>K.ziel==null).sort((a,b)=>canyonAnteil(b)-canyonAnteil(a)||a.u.id-b.u.id);
  // Spitze und bester Gegner nach der Rangfolge des HUD (gezeigt = gebucht); offen = wer noch klettert.
  function ciSpitze(alle){
    const reihe=canyonHudReihe().map(u=>CANYON.K.get(u.id)).filter(Boolean), erster=reihe[0]||null;
    const zweiter=erster?reihe.find(K=>K.u.seite!==erster.u.seite)||null:null;
    const offen=ciOffen(alle), vorn=offen[0]||null, jaeger=vorn?offen.find(K=>K.u.seite!==vorn.u.seite)||offen[1]||null:null;
    return {erster,zweiter,vorn,jaeger};
  }
  function ciRegie(alle,uz){
    const R=ciSt.regie, S=ciSpitze(alle), neu=[];
    while(R.gelesen<CANYON.ereignisse.length){ const e=CANYON.ereignisse[R.gelesen++]; if(CI_MOMENT[e.typ]&&(rennT-e.t)*zeitFaktor()<1.2)neu.push({typ:e.typ,id:e.id,m:e.m,text:e.text}); }
    // Fuehrungswechsel nur zwischen den Teams und erst mit klarem Vorsprung, damit er nicht flackert
    const e1=S.erster, alt=R.fuehrt!=null?CANYON.K.get(R.fuehrt):null;
    if(e1&&rennT>1.4&&canyonAnteil(e1)>=.08){
      if(!alt||alt.u.seite===e1.u.seite)R.fuehrt=e1.u.id;
      else if(e1.ziel!=null||canyonAnteil(e1)-canyonAnteil(alt)>=.01){ R.fuehrt=e1.u.id; neu.push({typ:"fuehrung",id:e1.u.id,m:alt.u.id,text:e1.u.n+" geht an "+alt.u.n+" vorbei und führt jetzt"}); }
    }
    for(const e of neu){
      const wichtig=[S.erster,S.zweiter,S.vorn,S.jaeger].some(K=>K&&(K.u.id===e.id||K.u.id===e.m)), rang=CI_MOMENT[e.typ]+(wichtig?.6:0);
      if(rang<1.5)continue;
      const M=R.moment, laeuft=M&&uz<M.bis;
      if(laeuft&&rang<M.rang+.9)continue;
      if(!laeuft&&M&&uz<M.bis+1.6&&rang<3)continue;   // nach einem Moment erst wieder Atem holen
      R.moment={typ:e.typ,id:e.id,m:e.m,text:e.text,rang,seit:uz,bis:uz+(e.typ==="sturz"||e.typ==="rutsch"?3.2:2.6)};
    }
    if(R.moment&&(uz<R.moment.seit||uz>R.moment.bis+4))R.moment=null;
    R.S=S;
    return R.moment&&uz<R.moment.bis?R.moment:null;
  }
  // Zoom so, dass eine Figur den Anteil h der Bildhoehe einnimmt
  // (Mit Tiefe: gemessen an der freien Flaeche -- in einem kleinen Fenster mit Leisten darueber wuerden die Figuren sonst alles fuellen)
  const ciNah=(h)=>(ciTiefeAktiv()?Math.min(H,(ciKamFrei().b-ciKamFrei().t)*1.12):H)*h/CI.FIG;
  function ciKamZiel(alle,uz){
    const sz=ciDs(), R=ciSt.regie, M=ciRegie(alle,uz);
    R.fokus=[]; R.art="";
    if(sz&&canyonKam.modus!=="totale"&&canyonKam.modus!=="folgen"){
      // Szene: ganz nah auf die Beteiligten. Der Rahmen wird nach dem Stellen gemessen (ciDsRahmen), oben bleibt Platz fuer die Tafel.
      const FIG=CI.FIG, F=ciDsFrei(), Rm=ciSt.dsSz===sz&&ciSt.dsRahmen;
      let r=Rm;
      if(!r){ const K=CANYON.K.get(sz.a), Mm=sz.b>=0?CANYON.K.get(sz.b):null, p=ciOrtVon(sz.art==="seil"&&Mm?Mm:K); r={x0:p[0]-FIG,x1:p[0]+FIG,y0:p[1]-FIG*1.6,y1:p[1]+FIG*.6}; }
      // Figuren links von der Mitte (rechts steht die Tafel), so gross wie die Hoehe erlaubt; beim Rutschen und Fallen schwenkt die Kamera halb mit
      const breit=F.r-F.l, zone=breit*.62, z=ciKlemm(Math.min((zone-60)/(r.x1-r.x0),(F.b-F.t-34)/(r.y1-r.y0)),.5,CI.ZMAX*3.6);
      return {x:(r.x0+r.x1)/2-(F.l+zone/2-(F.l+F.r)/2)/z, y:(r.y0+r.y1)/2+((ciSt.dsSz===sz&&ciSt.dsSchwenk)||0)*.55+10/z, z};
    }
    if(canyonKam.modus==="totale")return ciTotaleZiel();
    if(canyonKam.modus==="folgen"){ const K=canyonKamFolgK(); if(K){ const p=ciOrtVon(K); return {x:p[0],y:p[1]-30,z:1.1}; } }
    const S=R.S, offen=alle.filter(K=>K.ziel==null);
    const nahAuf=(K,h,hoch)=>{ const p=ciOrtVon(K); return {x:p[0],y:p[1]-CI.FIG*(hoch||.45),z:ciNah(h)}; };
    // Paar ins Bild, falls es dabei nah bleibt; sonst null
    const paar=(A,B,hMax,hMin)=>{ const a=ciOrtVon(A), b=ciOrtVon(B), Z=ciRahmenUm([[a[0],a[1]-CI.FIG*1.3],[a[0],a[1]],[b[0],b[1]-CI.FIG*1.3],[b[0],b[1]]],.2,ciNah(hMax),CI.FIG*1.8,CI.FIG*.9); return Z.z>=ciNah(hMin)?Z:null; };
    if(rennT<1.4&&S.vorn)return ciGebietZiel(ciGebietVonBild(canyonBildOrt(S.vorn).x));
    if(M){
      const K=CANYON.K.get(M.id), P=M.m>=0?CANYON.K.get(M.m):null;
      if(K){
        R.art="moment"; R.fokus=[K.u.id]; if(P)R.fokus.push(P.u.id);
        if(M.typ==="ziel"){ const gl=canyonGlocke(), q=ciPunkt(gl[0],gl[1],4); return {x:q[0],y:q[1]-CI.FIG*.4,z:ciNah(.3)}; }
        const z2=P&&paar(K,P,.38,.27); if(z2)return z2;
        // Sturz: der Haken oben und der Fangpunkt unten gehoeren ins Bild
        return nahAuf(K,M.typ==="sturz"||M.typ==="rutsch"?.31:.38,M.typ==="sturz"||M.typ==="rutsch"?.2:.45);
      }
    }
    if(!offen.length){ const gl=canyonGlocke(), q=ciPunkt(gl[0],gl[1],4); R.art="ziel"; R.fokus=[S.erster.u.id]; return {x:q[0],y:q[1]-CI.FIG*.4,z:ciNah(.2)}; }
    const A=S.vorn, B=S.jaeger;
    R.art="duell"; R.fokus=B?[A.u.id,B.u.id]:[A.u.id];
    if(B){
      const z2=paar(A,B,.34,.25); if(z2)return z2;
      // zu weit auseinander: abwechselnd Spitze und Verfolger (laenger bei der Spitze)
      const takt=((uz%10)+10)%10; R.art=takt<6.5?"spitze":"jaeger";
      return nahAuf(takt<6.5?A:B,.32);
    }
    return nahAuf(A,.32);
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
      ctx.strokeStyle="#d9c28a"; ctx.lineWidth=2.4; const s0=ciPunkt(g*CANYON_LANG.IX+kopf[0],kopf[1],10), s1=ciPunkt(g*CANYON_LANG.IX+kopf[0],CANYON_BILD.FUSS,10);
      ctx.beginPath(); ctx.moveTo(s0[0],s0[1]-30); ctx.lineTo(s1[0],s1[1]-6); ctx.stroke();
    }
  }

  // ---------------- Figuren und Seile ----------------
  const CI_STEIL={wand:1,kamin:1,block:1,leiter:1,lippe:1,dach:1,band:1,abstieg:1};
  // stuerzt=true: nur die Seile der Fallenden (werden vor allen anderen Figuren gezeichnet)
  function ciSeile(alle,sichten,stuerzt){
    ctx.lineJoin="round"; ctx.lineCap="round";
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
    // Seilschaft: Seil zwischen benachbarten Partnern, straff und hell beim Ziehen/Schieben
    if(!stuerzt)for(const S of CANYON.S)for(let i=0;i+1<S.m.length;i++){
      const a=CANYON.K.get(S.m[i].id), b=CANYON.K.get(S.m[i+1].id);
      if(!a||!b||(a.ziel!=null&&b.ziel!=null))continue;
      const pa=sichten.get(a), pb=sichten.get(b), hilft=a.zustand==="zieht"||b.zustand==="zieht"||a.schub>0||b.schub>0;
      const dd=Math.hypot(pa.x-pb.x,pa.hy-pb.hy), hang=hilft?2:Math.max(3,34-dd*.2);
      if(bahnCanyonLang&&dd>330)continue;
      const zug=()=>{ ctx.beginPath(); ctx.moveTo(pa.x,pa.hy); ctx.quadraticCurveTo((pa.x+pb.x)/2,(pa.hy+pb.hy)/2+hang,pb.x,pb.hy); ctx.stroke(); };
      ctx.strokeStyle="rgba(12,8,14,.7)"; ctx.lineWidth=hilft?6:4.4; zug();
      ctx.strokeStyle=hilft?"#ffe08a":bahnSeitenFarbe(S.seite); ctx.lineWidth=hilft?3.4:2.2; ctx.setLineDash(hilft?[]:[9,5]); zug(); ctx.setLineDash([]);
    }
  }
  // Anzeige-Hoehe eines Sturzes: faellt beschleunigt, der Haken faengt (Ruck), pendelt, zieht sich wieder heran
  function ciSturz(K,uz){
    const lang=Math.max(.1,K.zustand==="sturz"?CANYON_P.sturzPause:CANYON_P.lippePause);
    const t=ciKlemm((lang-K.pause)/lang,0,1), H0=K.zustand==="sturz"?120:80, fang=.22;
    let dy, dx=0, ruck=0, schlaff=0;
    if(t<fang){ const q=t/fang; dy=H0*q*q; schlaff=26*(1-q); }
    else { const q=t-fang; dy=H0-Math.abs(Math.sin(q*22))*26*Math.exp(-q*7); dx=Math.sin(q*15)*24*Math.exp(-q*2.2); ruck=Math.max(0,1-q*5);
      if(t>.78)dy=H0*(1-(t-.78)/.22*.75); }
    return {t,dx,dy,ruck,schlaff,fang,rot:t<fang?.55*(t/fang):.55*Math.cos((t-fang)*14)*Math.exp(-(t-fang)*3)};
  }
  function ciSicht(K,uz){
    const o=canyonSicht(K,uz), seg=K.pfad[Math.min(K.si,K.pfad.length-1)];
    const faellt=K.zustand==="rutsch"||K.zustand==="sturz";
    let ox=o.x, oy=o.y, extra=null;
    if(faellt){ extra=ciSturz(K,uz); ox=o.bx+0; oy=o.by; o.rot=extra.rot; }
    // Tiefe an der Stelle des Kletterers, ueber die Zeit geglaettet: er steigt um den Pfeiler herum statt zu springen
    let tief=ciRelief(ox,oy);
    { const M=ciSt.tief.get(K.u.id), dt=M?uz-M.t:-1; if(M&&dt>=0&&dt<1.5)tief=M.d+(tief-M.d)*(1-Math.exp(-dt*5)); ciSt.tief.set(K.u.id,{t:uz,d:tief}); }
    const p=ciRoh(ox,oy,4+tief);
    const s={o, K, x:p[0], y:p[1]+(o.dy||0), steil:!!(seg&&CI_STEIL[seg.typ])&&K.ziel==null, seg:seg&&seg.typ};
    if(extra){ s.x+=extra.dx; s.y+=extra.dy; s.ruck=extra.ruck; s.schlaff=extra.schlaff; s.steil=true; o.hang=true; s.sturz=extra; }
    else if(K.zustand==="fehlgriff"){ const lang=Math.max(.1,CANYON_P.fehlgriffPause), t=ciKlemm((lang-K.pause)/lang,0,1);
      s.y+=t<.18?34*(t/.18):34*Math.exp(-(t-.18)*3.2); s.ruck=t>.16&&t<.36?1-(t-.16)*5:0; }
    else if(s.steil&&K.zustand==="los"&&!o.hang){ o.rot*=1.7; s.x+=Math.sin(o.rot*9)*2; }
    s.hy=s.y-(o.y-o.hy)*CI.FIG/50; s.tief=tief;
    // Unter einem Ueberhang liegt der Kletterer in dessen Schatten
    s.schatten=ciReliefAn&&tief<20&&ciRelief(ox,oy-46)>30;
    if(s.steil){
      // Haken senkrecht ueber dem gebuchten Ort: beim Sturz bleibt er oben stehen
      const h=ciPunkt(o.bx,o.by,0); s.haken=[h[0]+(s.seg==="band"?-10:0),h[1]-CI.FIG*(faellt?1.25:1.3)];
    }
    if(!o.marke){
      if(K.zustand==="fehlgriff"){ s.marke="FEHLGRIFF"; s.mf="#ff9f43"; }
      else if(K.zustand==="rutsch"){ s.marke="ABGERUTSCHT"; s.mf="#ff6058"; }
      else if(K.zustand==="sturz"){ s.marke="STURZ INS SEIL"; s.mf="#ff6058"; }
      else if(K.ziel!=null){ s.marke="OBEN · "+(K.rang||"")+"."; s.mf="#ffe08a"; }
    } else { s.marke=o.marke; s.mf=o.mf; }
    return s;
  }
  // Gedraenge: Figuren im Bild seitlich auseinanderziehen (nur Anzeige, Reihenfolge bleibt). Wer laut Rechnung gerade
  // miteinander zu tun hat (Rangeln, Ziehen, Anschieben), bleibt dicht beieinander.
  function ciEntzerren(sichten,dt,sprung){
    const l=[...sichten.values()].filter(q=>q.K.ziel==null&&!q.sturz).sort((a,b)=>(a.x-b.x)||(a.K.u.id-b.K.u.id));
    const bei=(a,b)=>{ const A=a.K, B=b.K; return (A.gegner&&A.gegner===B&&A.zustand==="rangelt")||(B.gegner&&B.gegner===A&&B.zustand==="rangelt")
      ||((A.zustand==="zieht"||A.schiebt>0||B.zustand==="zieht"||B.schiebt>0)&&A.seil===B.seil); };
    const x=l.map(q=>q.x), max=l.map(q=>q.seg==="band"||q.seg==="boden"?230:46);
    for(let it=0;it<30;it++)for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){
      if(Math.abs(l[i].y-l[j].y)>CI.FIG*.75)continue;
      const sep=CI.FIG*(bei(l[i],l[j])?.34:.82), u=sep-(x[j]-x[i]);
      if(u<=0)continue;
      x[i]=Math.max(l[i].x-max[i],x[i]-u*.3); x[j]=Math.min(l[j].x+max[j],x[j]+u*.3);
    }
    const k=sprung?1:1-Math.exp(-dt*4);
    l.forEach((q,i)=>{ const id=q.K.u.id, alt=ciSt.versatz.has(id)?ciSt.versatz.get(id):x[i]-q.x, v=alt+(x[i]-q.x-alt)*k; ciSt.versatz.set(id,v); q.x+=v; });
    let reihe=0; for(const q of l.slice().sort((a,b)=>a.x-b.x))if((q.seg==="band"||q.seg==="boden")&&!q.o.hang){ if(reihe++&1){ q.y+=CI.FIG*.17; q.hy+=CI.FIG*.17; } }
    for(const q of sichten.values())if(q.sturz){ const v=ciSt.versatz.get(q.K.u.id)||0; q.x+=v*(1-q.sturz.t); if(q.haken)q.haken[0]+=v*.5; }
  }
  // SPUREN: jeder bekommt einen eigenen Platz neben (Wand, Kamin, Leiter), vor (Boden, Tiefe aus der Wand) oder ueber und unter der
  // gebuchten Stelle (Quergang). Die Spur bleibt, solange sie frei ist; wer ueberholt, geht aussen herum (vor allen anderen).
  // Nur Anzeige: die Rechnung, die Reihenfolge und die Hoehe der Kletterer bleiben.
  const CI_PLATZ={
    wand:  [[0,0],[-46,0],[46,0],[-88,10],[88,10],[-46,-34],[46,-34],[-130,4],[130,4],[0,66],[-88,-48],[88,-48]],
    quer:  [[0,0],[-20,-66],[-44,34],[24,-66],[-50,0],[50,0],[-64,-60],[-88,36],[70,-62],[-96,0],[96,0],[0,62],[-140,0],[140,0]],
    boden: [[0,0],[-42,38],[46,0],[-46,0],[4,40],[-84,74],[-88,36],[88,0],[-88,0],[42,38],[132,0],[-132,0],[-40,76],[176,0],[-176,0]]
  };
  const CI_QUER={band:1,grat:1,dach:1,bruecke:1,block:1};
  // Breite der gezeichneten Figur (Weltpunkte): ein Golem braucht mehr Platz als ein Laeufer
  function ciBreite(name){
    try{ const z=pixelFigurBereit(name), g=z&&pixelGrundBild(z), m=g&&g.mass; if(m&&!m.geschaetzt)return ciKlemm(m.breite*CI.FIG/Math.max(1,m.hoehe)*.82,46,92); }catch(e){}
    return 52;
  }
  function ciSpuren(sichten,dt,sprung,uz){
    const bei=(a,b)=>{ const A=a.K, B=b.K; return (A.gegner&&A.gegner===B&&A.zustand==="rangelt")||(B.gegner&&B.gegner===A&&B.zustand==="rangelt")
      ||((A.zustand==="zieht"||A.schiebt>0||B.zustand==="zieht"||B.schiebt>0)&&A.seil===B.seil); };
    const fest=(q)=>q.K.wartet||q.o.hang||q.K.zustand==="rast"?1:0;
    const l=[...sichten.values()].filter(q=>q.K.ziel==null&&!q.sturz).sort((a,b)=>(fest(b)-fest(a))||(a.K.u.id-b.K.u.id));   // feste Reihenfolge: sonst tauschen zwei bei jedem Fuehrungswechsel die Spur
    if(sprung)ciSt.spur.clear();
    const gesetzt=[];
    for(const q of l){
      const id=q.K.u.id, art=q.seg==="boden"?"boden":CI_QUER[q.seg]?"quer":"wand", P=CI_PLATZ[art];
      let S=ciSt.spur.get(id);
      const breit=ciBreite(q.K.u.n), neu=!S; if(neu){ S={art,i:0,seit:-9,dx:0,dy:0,aussen:-9}; ciSt.spur.set(id,S); }
      if(S.art!==art){ S.art=art; S.i=0; S.seit=-9; }
      const stoer=(i)=>{ const x=q.x+P[i][0], y=q.y+P[i][1]; let n=0;
        for(const g of gesetzt){ const eng=bei(q,g.q), bx=(breit+g.breit)/2*(eng?.5:1), by=eng?44:70, ux=bx-Math.abs(x-g.x), uy=by-Math.abs(y-g.y); if(ux>0&&uy>0)n+=ux*uy; }
        return n; };
      // erst die bisherige Spur, nach einer ruhigen Sekunde zurueck zur Mitte, dann die naechste freie
      let wahl=-1;
      if(S.i!==0&&uz-S.seit>1.2&&stoer(0)===0)wahl=0; else if(stoer(S.i)===0)wahl=S.i;
      else { let best=1e18; for(let i=0;i<P.length;i++){ const n=stoer(i), w=n<1?Math.hypot(P[i][0]-S.dx,P[i][1]-S.dy):1e6+n; if(w<best){ best=w; wahl=i; } } }   // freie Spur mit dem kuerzesten Weg
      if(wahl!==S.i){ S.i=wahl; S.seit=uz; }
      const zx=P[S.i][0], zy=P[S.i][1];
      gesetzt.push({q,breit,x:q.x+zx,y:q.y+zy});
      const k=neu||sprung?1:1-Math.exp(-dt*7);
      S.dx+=(zx-S.dx)*k; S.dy+=(zy-S.dy)*k;
      // Weg zur neuen Spur fuehrt aussen herum: kurz aus der Wand heraus (Tiefe), vorn und etwas groesser
      const unterwegs=Math.min(1,Math.hypot(zx-S.dx,zy-S.dy)/60), vorbei=uz<S.aussen?Math.min(1,(S.aussen-uz)/.4):0, raus=Math.max(unterwegs*.6,vorbei)*34;
      q.x+=S.dx-raus*.62; q.y+=S.dy+raus*.55; q.hy+=S.dy+raus*.55; q.gross=1+raus/34*.1; q.vorn=raus>4?1:0;
      if(q.haken)q.haken=[q.haken[0]+S.dx*.6,q.haken[1]+Math.min(0,S.dy*.6)];
    }
    for(const q of sichten.values())if(q.sturz){ const S=ciSt.spur.get(q.K.u.id); if(!S)continue; q.x+=S.dx*(1-q.sturz.t); q.y+=S.dy*(1-q.sturz.t); if(q.haken)q.haken=[q.haken[0]+S.dx*.6,q.haken[1]]; }
  }
  // Warum wartet er? Nur, was die Rechnung sagt: Engstelle, belegte Schluesselstelle oder der Vordermann.
  function ciWarteGrund(K){
    const s=K.pfad[K.si], n=K.pfad[K.si+1];
    if((n&&n.eng)||s.eng)return "Engstelle";
    if((n&&n.schluessel)||s.schluessel)return "Schlüsselstelle";
    return "Vordermann";
  }
  const ciTiefMass=(d)=>1+ciKlemm(d||0,-40,60)/650;
  function ciFigur(s){
    const K=s.K, o=s.o, u=K.u, z=pixelFigurBereit(u.n), FIG=CI.FIG;
    ctx.save();
    ctx.translate(s.x,s.y);
    if(s.gross&&s.gross!==1)ctx.scale(s.gross,s.gross);
    { const t=ciTiefMass(s.tief); ctx.scale(t,t); }
    if(o.hang||(s.steil&&s.seg!=="band")){ ctx.translate(0,-FIG*.82); ctx.rotate(o.rot); ctx.translate(0,FIG*.82); } else ctx.rotate(o.rot);
    if(o.spiegel)ctx.scale(-1,1);
    const pb=z?canyonPoseBild(z,o.bild):null;
    if(pb){
      const grund=pixelGrundBild(z), m=pb.e.mass, sk=FIG/Math.max(1,(grund&&grund.mass?grund.mass.hoehe:m.hoehe));
      const f=pb.n>1?(((o.fr<0?0:o.fr)%pb.n)+pb.n)%pb.n:0;
      try{   // Schlagschatten auf der Wand: die Figur haengt dicht davor
        if(!ciSt.schattenLw){ ciSt.schattenLw=document.createElement("canvas"); ciSt.schattenLw.width=160; ciSt.schattenLw.height=160; }
        const sx=ciSt.schattenLw.getContext("2d");
        sx.clearRect(0,0,160,160); sx.globalCompositeOperation="source-over"; sx.imageSmoothingEnabled=false;
        sx.drawImage(pb.e.im,f*m.fw,0,m.fw,m.fh,0,0,m.fw,m.fh);
        sx.globalCompositeOperation="source-in"; sx.fillStyle="#140810"; sx.fillRect(0,0,160,160);
        ctx.globalAlpha=.45; ctx.imageSmoothingEnabled=false;
        ctx.drawImage(ciSt.schattenLw,0,0,m.fw,m.fh,-m.mitteX*sk+(o.spiegel?-9:9)*(s.vorn?2.2:1),-m.unten*sk+(s.vorn?11:5)+(s.tief<0?-3:(s.tief||0)*.12),m.fw*sk,m.fh*sk);
        ctx.globalAlpha=1;
      }catch(e){ ctx.globalAlpha=1; }
      ctx.imageSmoothingEnabled=false;
      ctx.globalAlpha=s.matt?.68:1;
      try{ ctx.drawImage(pb.e.im,f*m.fw,0,m.fw,m.fh,-m.mitteX*sk,-m.unten*sk,m.fw*sk,m.fh*sk); }catch(e){}
      // weiter hinten (Kamin) oder unter dem Ueberhang: dunkler, aber klar erkennbar
      const dunkel=s.schatten?.18:s.tief<-8?.15:0;
      if(dunkel&&ciSt.schattenLw){ try{ ctx.globalAlpha=dunkel; ctx.drawImage(ciSt.schattenLw,0,0,m.fw,m.fh,-m.mitteX*sk,-m.unten*sk,m.fw*sk,m.fh*sk); }catch(e){} }
      ctx.globalAlpha=1;
    } else {
      try{ ctx.scale(.8,.8); zeichneSprite(ctx,{n:u.n,id:u.id,vx:0,vy:-4,side:u.seite,hp:1,max:1},0,-24); }catch(e){}
    }
    ctx.restore();
    if(o.griff&&Math.random()<.25)ciSt.staub.push({x:s.x+(Math.random()-.5)*18,y:s.y-(o.hang?FIG*.95:FIG*.8),vx:(Math.random()-.5)*10,vy:6+Math.random()*12,t:0,l:.6,r:2.6,f:"255,250,240"});
  }

  // ---------------- Schilder, Ausrufe, Tafeln (Bildschirm-Koordinaten) ----------------
  // Schrift- und Kastengroesse waechst mit der Buehne
  const ciGr=()=>ciKlemm(H/520,1,1.6);
  // Grosse Schilder nur fuer die, um die es gerade geht; alle anderen bekommen eine kleine Platzziffer in Teamfarbe.
  function ciSchilder(teile,tafeln){
    const F0=ciFrei(), F={l:F0.l,r:F0.r,b:F0.b,t:Math.max(F0.t,ciSt.standUnten||0)}, k=ciGr(), gesetzt=teile.map(t=>({x:t.sx-t.halb,y:t.sy+2,w:t.halb*2,h:t.hoeh*.7})).concat(tafeln||[]);
    const trifft=(a)=>gesetzt.some(b=>a.x<b.x+b.w+1&&b.x<a.x+a.w+1&&a.y<b.y+b.h+1&&b.y<a.y+a.h+1);
    const S=ciSt.regie.S, reihe=canyonHudReihe().map(u=>u.id);
    const nf="800 "+Math.round(14*k)+"px 'Barlow Condensed',sans-serif", zf="700 "+Math.round(11*k)+"px 'Barlow Condensed',sans-serif";
    const gross=teile.filter(t=>t.gross).sort((a,b)=>b.wichtig-a.wichtig);
    for(const t of gross){
      const u=t.s.K.u, name=u.n.length>14?u.n.slice(0,13)+"…":u.n, platz=reihe.indexOf(u.id)+1;
      const erster=S&&S.erster===t.s.K;
      const info=t.s.K.ziel!=null?"oben":Math.round(ciMeter(t.s.o.y))+" m"+(t.s.K.res<.25?" · Arme leer":"");
      const wort=erster?"FÜHRT":"";
      setzeFont(ctx,nf); const nw=ctx.measureText(name).width; setzeFont(ctx,zf); const iw=ctx.measureText((wort?wort+" · ":"")+info).width;
      const w=Math.max(nw+22*k,iw)+14*k, h=31*k;
      const bx=ciKlemm(t.sx-w/2,F.l,F.r-w), by=t.sy-h-4;
      let box=null;
      for(let v=0;v<14&&!box;v++){
        const y=v<6?by-v*h*.55:t.sy+t.hoeh+4+(v-6)*h*.55;
        for(const dx of [0,-(w*.6+3),w*.6+3,-(w+6),w+6]){
          const a={x:ciKlemm(bx+dx,F.l,F.r-w),y:ciKlemm(y,F.t,F.b-h),w,h};
          if(!trifft(a)){ box=a; break; }
        }
      }
      if(!box)box={x:bx,y:ciKlemm(by,F.t,F.b-h),w,h};
      gesetzt.push(box);
      Object.assign(t,{box,name,platz,info,wort,erster});
    }
    for(const t of teile){
      if(t.gross)continue;
      const farbe=bahnSeitenFarbe(t.s.K.u.seite), platz=reihe.indexOf(t.s.K.u.id)+1, r=8*k;
      let a=null;
      for(const [dx,dy] of [[0,0],[0,-r*1.8],[r*1.9,0],[-r*1.9,0],[r*1.9,-r*1.8],[-r*1.9,-r*1.8],[0,-r*3.6]]){
        const q={x:ciKlemm(t.sx-r+dx,F.l,F.r-r*2),y:ciKlemm(t.sy-r*2+dy,F.t,F.b-r*2),w:r*2,h:r*2}; if(!trifft(q)){ a=q; break; } }
      if(!a)continue;
      gesetzt.push(a);
      const K=t.s.K;
      if(ciTiefeAktiv()&&K.wartet&&K.warteLauf/CANYON_P.tempo*zeitFaktor()>.5){
        setzeFont(ctx,zf); const txt="wartet: "+ciWarteGrund(K), tw=ctx.measureText(txt).width+10*k;
        const q={x:ciKlemm(a.x+r*2+2,F.l,F.r-tw),y:a.y+1,w:tw,h:r*2-2};
        if(!trifft(q)){ gesetzt.push(q); ctx.fillStyle="rgba(9,12,18,.85)"; ctx.fillRect(q.x,q.y,q.w,q.h); ctx.fillStyle="#ffe08a"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,q.x+tw/2,q.y+q.h/2+.5); }
      }
      ctx.fillStyle="rgba(9,12,18,.85)"; ctx.beginPath(); ctx.arc(a.x+r,a.y+r,r,0,7); ctx.fill();
      ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle="#f4e6c4"; ctx.textAlign="center"; ctx.textBaseline="middle"; setzeFont(ctx,zf); ctx.fillText(String(platz),a.x+r,a.y+r+.5);
    }
    for(const t of gross){
      const b=t.box, farbe=bahnSeitenFarbe(t.s.K.u.seite);
      const ax=ciKlemm(t.sx,b.x+6,b.x+b.w-6), unter=b.y>t.sy+t.hoeh*.5, ay=unter?b.y:b.y+b.h, zy=Math.max(F.t,unter?t.sy+t.hoeh:t.sy);   // Zeigerstrich nie in den Balken hinein
      if(Math.hypot(ax-t.sx,ay-zy)>7){ ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(t.sx,zy); ctx.stroke(); }
      ctx.fillStyle="rgba(9,12,18,.93)"; ctx.fillRect(b.x,b.y,b.w,b.h);
      ctx.fillStyle=farbe; ctx.fillRect(b.x,b.y,4*k,b.h);
      if(t.erster){ ctx.strokeStyle="#ffd65a"; ctx.lineWidth=2; ctx.strokeRect(b.x,b.y,b.w,b.h); }
      const px=b.x+7*k;
      ctx.fillStyle=t.erster?"#ffd65a":"#c9d2e2"; ctx.fillRect(px,b.y+3*k,14*k,13*k);
      ctx.textBaseline="middle"; ctx.textAlign="center"; setzeFont(ctx,zf); ctx.fillStyle="#140c04"; ctx.fillText(String(t.platz),px+7*k,b.y+10*k);
      ctx.textAlign="left"; setzeFont(ctx,nf); ctx.fillStyle="#f4e6c4"; ctx.fillText(t.name,px+18*k,b.y+10*k);
      setzeFont(ctx,zf); ctx.fillStyle=t.erster?"#ffd65a":"#b9c3d4"; ctx.fillText((t.wort?t.wort+" · ":"")+t.info,px,b.y+23*k);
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
  // WER FUEHRT (oben, immer): Spitze gegen den besten Gegner, gross und in Teamfarbe. Liefert den belegten Kasten.
  function ciStand(){
    ciSt.standUnten=0;
    const F=ciFrei(), S=ciSt.regie.S; if(!S||!S.erster||ciDs())return null;   // waehrend einer Szene gehoert das Bild ihrer Tafel
    const k=ciGr(), erster=S.erster, gegner=S.zweiter;
    // Die Routen sind verschieden lang, darum zaehlt der Anteil der eigenen Route (so ordnet auch die Rangliste).
    const gleich=gegner&&Math.round(canyonAnteil(erster)*100)===Math.round(canyonAnteil(gegner)*100);
    const proz=(K)=>K.ziel!=null?"oben":(canyonAnteil(K)*100).toFixed(gleich?1:0).replace(".",",")+" %";
    let abstand="";
    if(rennT<=0.05)abstand="Am Wandfuß · Ziel: "+(bahnCanyonLang?"Buzzer am Ende der Halle":"Gipfelglocke in "+CI.METER+" m Höhe");
    else if(gegner){
      if(erster.ziel!=null&&gegner.ziel!=null)abstand=((gegner.ziel-erster.ziel)*zeitFaktor()).toFixed(1).replace(".",",")+" s Vorsprung";
      else if(erster.ziel!=null)abstand="Gegner noch bei "+proz(gegner);
      else { const d=(canyonAnteil(erster)-canyonAnteil(gegner))*100; abstand=d<1?"Kopf an Kopf":Math.round(d)+" % Vorsprung"; }
    }
    const nf="800 "+Math.round(19*k)+"px 'Barlow Condensed',sans-serif", zf="700 "+Math.round(12*k)+"px 'Barlow Condensed',sans-serif";
    const links="FÜHRT  "+erster.u.n+"  "+(rennT<=0.05?"":proz(erster)), rechts=gegner&&rennT>0.05?gegner.u.n+"  "+proz(gegner):"", marke="BESTER GEGNER";
    setzeFont(ctx,zf); const mw=rechts?ctx.measureText(marke).width+8*k:0;
    setzeFont(ctx,nf); const lw=rennT<=0.05?0:ctx.measureText(links).width, rw=rechts?ctx.measureText(rechts).width+mw:0;
    setzeFont(ctx,zf); const aw=ctx.measureText(abstand).width;
    const seite=Math.max(lw,rw)+20*k, w=rennT<=0.05?aw+28*k:seite*2+aw+24*k, h=30*k, x=ciKlemm((F.l+F.r)/2-w/2,F.l,F.r-w);
    // Steht gerade der Einblender des HUD oben in der Mitte (On Fire / Laeuft nicht), rutscht der Balken darunter
    let y=F.t+3;
    // Zwischen Spielstand und Leinwand spiegelt die Seite den oberen Bildrand weich weiter: Balken um diese Luecke tiefer, sonst steht er dort doppelt
    try{ const sb=document.querySelector(".oly-hud-erlebnis .hud.sb"), cb=sb&&cv.getBoundingClientRect(); if(cb&&cb.height){ const luecke=(cb.top-sb.getBoundingClientRect().bottom)*(H/cb.height); if(luecke>2)y+=Math.min(luecke+3,34); } }catch(e){}
    try{ const ein=document.querySelector(".oly-hud-erlebnis .hud.einb"), cb=ein&&cv.getBoundingClientRect(); if(cb&&cb.height){ const er=ein.getBoundingClientRect(), u=(er.bottom-cb.top)*(H/cb.height); if(er.height&&u+10>y&&(er.top-cb.top)*(H/cb.height)<y+h)y=Math.min(u+10,H*.4); } }catch(e){}
    const halb=CI.FIG*(ciSt.kam?ciSt.kam.z:1)*.45;
    const drunter=ciTiefeAktiv()&&[...ciSt.orte.values()].some(p=>p[0]+halb*.6>x&&p[0]-halb*.6<x+w&&p[1]+halb>y&&p[1]-halb<y+h);
    ctx.save(); if(drunter)ctx.globalAlpha=.4;
    ctx.fillStyle="rgba(9,12,18,.93)"; ctx.fillRect(x,y,w,h);
    ctx.textBaseline="middle"; ctx.textAlign="center";
    if(rennT>0.05){
      ctx.fillStyle=bahnSeitenFarbe(erster.u.seite); ctx.fillRect(x,y,6*k,h); ctx.fillRect(x,y+h-3,seite,3);
      setzeFont(ctx,nf); ctx.fillStyle="#ffd65a"; ctx.fillText(links,x+seite/2+3*k,y+h/2);
      if(rechts){ ctx.fillStyle=bahnSeitenFarbe(gegner.u.seite); ctx.fillRect(x+w-6*k,y,6*k,h); ctx.fillRect(x+w-seite,y+h-3,seite,3);
        const mitte=x+w-seite/2-3*k; ctx.fillStyle="#d9e0ec"; ctx.fillText(rechts,mitte+mw/2,y+h/2);
        setzeFont(ctx,zf); ctx.fillStyle="#9aa7ba"; ctx.fillText(marke,mitte-rw/2+mw/2-4*k,y+h/2+1); }
    }
    setzeFont(ctx,zf); ctx.fillStyle="#b9c3d4"; ctx.fillText(abstand,x+w/2,y+h/2);
    ctx.restore();
    ciSt.standUnten=y+h+3; ciSt.standKante=y+h+6;
    return {x,y,w,h};
  }
  // Der Satz unten: was gerade passiert ist, solange die Kamera darauf haelt.
  function ciSatz(uz){
    const F=ciFrei(), M=ciSt.regie.moment; if(!M||uz>=M.bis||ciDs())return null;
    const k=ciGr(), wort=CI_WORT[M.typ], farbe=M.typ==="sturz"||M.typ==="rutsch"||M.typ==="fehlgriff"||M.typ==="wackel"?"#ff6058":M.typ==="rast"?"#62d394":"#ffd65a";
    const wf="800 "+Math.round(20*k)+"px 'Barlow Condensed',sans-serif", tf="700 "+Math.round(16*k)+"px 'Barlow Condensed',sans-serif";
    setzeFont(ctx,wf); const ww=ctx.measureText(wort).width+18*k; setzeFont(ctx,tf); const tw=ctx.measureText(M.text).width+22*k;
    const h=30*k, w=Math.min(F.r-F.l,ww+tw), x=ciKlemm((F.l+F.r)/2-w/2,F.l,F.r-w), y=F.b-h-4;
    ctx.fillStyle="rgba(9,12,18,.93)"; ctx.fillRect(x,y,w,h); ctx.fillStyle=farbe; ctx.fillRect(x,y,ww,h);
    ctx.textBaseline="middle"; ctx.textAlign="center"; setzeFont(ctx,wf); ctx.fillStyle="#140c04"; ctx.fillText(wort,x+ww/2,y+h/2+1);
    setzeFont(ctx,tf); ctx.fillStyle="#f4e6c4"; ctx.fillText(M.text,x+ww+tw/2,y+h/2+1,w-ww-8);
    return {x,y,w,h};
  }
  // Hoehenleiste: je Gebiet eine Saeule, ein Punkt je Kletterer in Teamfarbe
  function ciHoehenleiste(alle){
    const F=ciFrei(), n=ciGebiete(), bw=34, w=n*bw+8, h=92;
    let x=F.r-w-2, y=F.b-h-22;
    if(ciTiefeAktiv()){
      let platz=null;
      try{
        const k=document.querySelector(".oly-hud-erlebnis .kol.r"), cb=cv.getBoundingClientRect(), kb=k&&k.getBoundingClientRect();
        if(kb&&kb.width&&cb.width){
          const unten=Math.max(kb.top,...[...k.children].map(c=>c.getBoundingClientRect().bottom));
          const q={x:(kb.right-cb.left)*(W/cb.width)-w-4, y:(unten-cb.top)*(H/cb.height)+10};
          if(q.y+h<=H-6&&q.x>=F.r-4)platz=q;
        }
      }catch(e){}
      if(!platz)return;
      x=platz.x; y=platz.y;
    }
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

  // ---------------- Stoeren und Streit (64-10): eine Szene, Kamera nah, Ausgang klar ----------------
  const ciDs=()=>CANYON&&CANYON.ds&&CANYON.ds.sz||null;
  const ciGlatt=(v)=>{ const k=ciKlemm(v,0,1); return k*k*(3-2*k); };
  function ciDsTeil(sz,sichten){ const hol=(id)=>id>=0?sichten.get(CANYON.K.get(id))||null:null; return {A:hol(sz.a), B:hol(sz.b)}; }
  // Stellt die Beteiligten so, dass man die Tat sieht, und gibt ihnen die passende Haltung. Nur Anzeige.
  function ciDsStellen(sz,sichten){
    const {A,B}=ciDsTeil(sz,sichten); if(!A)return [];
    const FIG=CI.FIG, t=sz.t*CANYON_ZEIT_DEHNUNG, q=sz.t/sz.dauer, m=ciGlatt(t/.45), nach=Math.max(0,sz.t-sz.dauer*CL_DS.treffAb)*CANYON_ZEIT_DEHNUNG, tat=sz.getroffen;
    const zu=(p,x,y)=>{ p.x+=(x-p.x)*m; p.y+=(y-p.y)*m; };
    const pose=(p,bild,fr)=>{ p.o.bild=bild; p.o.fr=fr; p.o.rot=0; p.o.spiegel=false; p.o.hang=false; p.steil=true; p.marke=null; };
    for(const p of [A,B])if(p)p.haken=null;
    // Die Szene bleibt an ihrem Ort: gerechnet wird weiter, im Bild klettern die Beteiligten erst danach wieder los
    { const basis=sz.art==="seil"&&B?B:A; if(ciSt.dsOrtSz!==sz){ ciSt.dsOrtSz=sz; ciSt.dsOrt={x:basis.x,y:basis.y}; } basis.x=ciSt.dsOrt.x; basis.y=ciSt.dsOrt.y; }
    const tp=sz.dauer*CL_DS.treffAb*CANYON_ZEIT_DEHNUNG;   // Zeitpunkt der Tat in Bild-Sekunden
    if(B&&(sz.art==="tritt"||sz.art==="verschont")){
      // B haengt direkt unter A: A's Schuh ist ueber B's Haenden
      zu(B,A.x+FIG*.16,A.y+FIG*.72);
      const tritt=sz.art==="tritt";
      // Fuss heben (Ausholen), dann auf die Hand senken; wer verschont, haelt ihn kurz ueber der Hand und zieht zurueck
      const heben=ciGlatt(t/(tp*.55)), senken=ciGlatt((t-tp*.75)/(tp*.25));
      if(tritt){ A.y+=-FIG*.28*heben*(1-senken)+FIG*.16*senken*(1-ciGlatt((nach-.5)/.4)); }
      else { A.y+=-FIG*.28*heben+FIG*.2*ciGlatt((t-tp*.55)/(tp*.4))*(1-ciGlatt((nach-.15)/.45)); }
      if(!tritt&&nach>.2||tritt&&nach>.7)pose(A,"north",0); else pose(A,"angriff-south",Math.floor(ciKlemm(t*5,0,5)));
      if(tritt&&tat){
        pose(B,"treffer-north",Math.min(8,Math.floor(nach*10)));
        const ruck=Math.max(0,1-nach/.55);
        B.x+=Math.sin(nach*34)*11*ruck; B.o.rot=Math.sin(nach*16)*.3*ruck+(sz.gut?0:.12*ciGlatt(nach));
        B.dsRutsch=(sz.gut?FIG*.12:FIG*.62)*ciGlatt((nach-.12)/.8); B.y+=B.dsRutsch; ciSt.dsSchwenk=B.dsRutsch;
      } else { pose(B,"north",0); if(!tat)B.x+=Math.sin(t*23)*1.4; }
    } else if(B&&sz.art==="seil"){
      const haelt=sz.titel==="AM SEIL!";
      zu(A,B.x-FIG*.62,B.y-FIG*(haelt?.62:.95));
      if(haelt){
        // Fall von oben ins Seil, dann Ruck, Nachfedern, Haengen
        const f=ciKlemm(t/tp,0,1), feder=nach>0?Math.sin(nach*13)*FIG*.14*Math.exp(-nach*3):0;
        B.y+=-FIG*.75*(1-f*f)+feder; B.x+=Math.sin(t*5)*3*(nach>0?1:0);
        pose(B,"treffer-north",nach>0?3:6); B.o.rot=nach>0?Math.sin(t*5)*.14:f*.5;
        pose(A,"angriff-south",Math.floor(ciKlemm(t*4,0,2))); A.y+=FIG*.1*ciGlatt(nach/.12); A.x+=Math.sin(t*31)*(nach>0?1.8:0); A.dsSeil=B;
        B.dsFaellt=nach<=0&&f>.2;
      } else {
        // Allein gelassen: er faellt wirklich, der andere klettert weiter
        const f=Math.max(0,t-.45), weg=Math.min(FIG*1.15,f*f*FIG*1.1);
        pose(B,"treffer-north",Math.min(8,3+Math.floor(f*6))); B.y+=weg; B.o.rot=Math.min(1.5,f*1.3)+Math.sin(t*11)*.08; B.x+=Math.sin(t*9)*4;
        pose(A,"north",Math.floor(t*6)%4); A.o.bild="walk-north"; A.y-=ciGlatt((t-.4)/1.8)*FIG*.45;
        B.dsFaellt=f>0&&weg<FIG*1.15;
      }
    } else if(sz.art==="wut"){
      if(sz.ausgang==="schlaegt"){ pose(A,"angriff-north",Math.floor(t*9)%6); A.x+=Math.abs(Math.sin(t*4.55))*16; }
      else if(sz.ausgang==="flucht"){ pose(A,"south",0); A.x+=Math.sin(t*26)*3.5; }
      else if(sz.ausgang==="haengt"){ pose(A,"treffer-north",6); A.o.rot=Math.sin(t*2.4)*.2; A.x+=Math.sin(t*2.4)*9; A.y+=FIG*.12*ciGlatt(t/.5); }
      else { pose(A,"angriff-north",Math.floor(ciKlemm(t*5,0,4))); A.y-=ciGlatt(nach/.6)*FIG*.3; }
    } else if(sz.art==="pause"){
      // Arme zu: er sackt ins Seil, zittert und pendelt
      const sack=ciGlatt(t/.6), auf=tat?ciGlatt(nach/.8):0;
      pose(A,"treffer-north",auf>.5?2:6); A.o.rot=Math.sin(t*2.6)*.16*(1-auf*.6); A.x+=Math.sin(t*2.6)*8+Math.sin(t*41)*2.6*(1-auf); A.y+=FIG*.2*sack*(1-auf*.6)+Math.sin(t*37)*1.6*(1-auf); A.dsZittert=auf<.6;
    }
    for(const p of [A,B])if(p){ p.hy=p.y-FIG*.55; p.dsSzene=true; }
    return B?[B,A]:[A];
  }
  // Seil, Schweiss, Funken und Einschlag: erst nach den Figuren
  function ciDsEffekte(sz,sichten){
    const {A,B}=ciDsTeil(sz,sichten); if(!A)return;
    const FIG=CI.FIG, t=sz.t*CANYON_ZEIT_DEHNUNG, nach=Math.max(0,sz.t-sz.dauer*CL_DS.treffAb)*CANYON_ZEIT_DEHNUNG, tat=sz.getroffen;
    const stern=(x,y,k,farbe)=>{ ctx.fillStyle=farbe; ctx.globalAlpha=Math.max(0,1-k); ctx.beginPath(); for(let i=0;i<16;i++){ const w=i/16*6.283+k*2, r=(i&1?6:19)*(1+k*.8); i?ctx.lineTo(x+Math.cos(w)*r,y+Math.sin(w)*r):ctx.moveTo(x+Math.cos(w)*r,y+Math.sin(w)*r); } ctx.closePath(); ctx.fill(); ctx.globalAlpha=1; };
    const seil=(x0,y0,x1,y1,sag,hell,dick)=>{ const zug=()=>{ ctx.beginPath(); ctx.moveTo(x0,y0); ctx.quadraticCurveTo((x0+x1)/2+sag,(y0+y1)/2+Math.abs(sag)*.5,x1,y1); ctx.stroke(); };
      ctx.lineCap="round"; ctx.strokeStyle="rgba(14,8,10,.85)"; ctx.lineWidth=dick+2.4; zug(); ctx.strokeStyle=hell; ctx.lineWidth=dick; zug(); };
    const haken=(x,y)=>{ ctx.fillStyle="rgba(14,8,10,.9)"; ctx.beginPath(); ctx.arc(x,y,4.6,0,7); ctx.fill(); ctx.strokeStyle="#f0c35a"; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,2.8,0,7); ctx.stroke(); };
    const tempo=(p)=>{ ctx.strokeStyle="rgba(244,230,196,.8)"; ctx.lineWidth=2; for(let i=-2;i<=2;i++){ const x=p.x+i*FIG*.11, y=p.y-FIG*1.02-((t*90+i*13)%18); ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y-18-(i&1)*8); ctx.stroke(); } };
    if(sz.art==="tritt"&&tat&&B){
      const hx=(A.x+B.x)/2, hy=A.y-4;
      if(nach<.45)stern(hx,hy,nach/.45,"#ffe08a");
      const r=B.dsRutsch||0;
      if(r>6){   // Kratzspur: so weit ist der Getretene abgerutscht
        ctx.strokeStyle="rgba(230,196,150,.7)"; ctx.lineWidth=1.6; for(const dx of [-.19,-.11,.11,.19]){ ctx.beginPath(); const y0=B.y-r-FIG*.82, y1=B.y-FIG*.88; for(let j=0;j<=6;j++){ const x=B.x+FIG*dx+(j&1?2.5:-2.5)*(j%3?1:.4), y=y0+(y1-y0)*j/6; j?ctx.lineTo(x,y):ctx.moveTo(x,y); } ctx.stroke(); }
        ctx.fillStyle="#c99a6a"; for(let i=0;i<7;i++){ const k=(nach*1.6+i*.17)%1; ctx.globalAlpha=1-k; ctx.fillRect(B.x+(i-3)*9+k*(i-3)*6,B.y-r*.4-FIG*.7+k*k*60,4,4); } ctx.globalAlpha=1; }
    }
    if(sz.art==="seil"&&B){
      const haelt=sz.titel==="AM SEIL!", x0=A.x+FIG*.08, y0=A.y-FIG*.5, x1=B.x, y1=B.y-FIG*.55;
      if(haelt){ const straff=ciGlatt(nach/.1), zittern=nach>0?Math.sin(nach*55)*9*Math.exp(-nach*4):0;
        haken(A.x,A.y-FIG*1.25); seil(A.x,A.y-FIG*1.25,x0,y0,0,"#e9d7ae",2);
        seil(x0,y0,x1,y1,(1-straff)*42+zittern,straff>.5?"#ffe08a":"#e9d7ae",2+3*straff);
        if(nach>0&&nach<.4)stern(x1,y1,nach/.4,"#ffe08a");
      } else { const wehen=Math.sin(t*7)*24; seil(x1,y1,x1-FIG*.35+wehen,y1-FIG*.9,wehen,"#b9ad90",2); }
      if(B.dsFaellt)tempo(B);
    }
    if(sz.art==="pause"||(sz.art==="wut"&&sz.ausgang==="haengt")){
      const hx=A.x-Math.sin(t*(sz.art==="pause"?2.6:2.4))*8, hy=A.y-FIG*1.5;
      haken(hx,hy-6); seil(hx,hy-6,A.x,A.y-FIG*.55,0,"#ffe08a",3.2);
      if(A.dsZittert){ ctx.strokeStyle="rgba(244,230,196,.85)"; ctx.lineWidth=1.6; for(const v of [-1,1])for(let i=0;i<3;i++){ const x=A.x+v*(FIG*.34+i*5+Math.sin(t*40+i)*1.5), y=A.y-FIG*(.78-i*.13); ctx.beginPath(); ctx.arc(x-v*6,y,7,v>0?-.6:2.5,v>0?.6:3.7); ctx.stroke(); } }
    }
    if(sz.art==="wut"&&sz.ausgang==="schlaegt"){ const k=(t*1.45)%1; if(k<.45){ stern(A.x+FIG*.3,A.y-FIG*.62,k/.45,"#f4e6c4");
      ctx.fillStyle="#8a5434"; for(let i=0;i<6;i++){ const w=i*1.1; ctx.fillRect(A.x+FIG*.3+Math.cos(w)*k*46,A.y-FIG*.62+Math.sin(w)*k*24+k*k*70,4,4); } } }
    if(sz.art==="pause"||(sz.art==="wut"&&sz.ausgang==="haengt")){ ctx.fillStyle="#bfe4ff"; for(let i=0;i<4;i++){ const k=(t*.9+i*.27)%1, x=A.x+(i<2?-1:1)*(FIG*.2+i*3+k*10), y=A.y-FIG*.88+k*k*40; ctx.globalAlpha=1-k; ctx.beginPath(); ctx.ellipse(x,y,2.4,3.6,0,0,7); ctx.fill(); } ctx.globalAlpha=1; }
  }
  // Freie Flaeche fuer die Szene: zwischen den Spielerspalten (die liegen fest ueber dem Bild, ciFrei sieht sie nicht)
  function ciDsFrei(){
    const F=ciFrei(), jetzt=wandMs();
    if(ciSt.dsFrei&&jetzt-ciSt.dsFreiT<250)return ciSt.dsFrei;
    let l=F.l, r=F.r;
    try{
      const cb=cv.getBoundingClientRect();
      for(const [sel,links] of [[".oly-hud-erlebnis .kol.l",true],[".oly-hud-erlebnis .kol.r",false]]){
        const k=document.querySelector(sel); if(!k)continue;
        const kb=k.getBoundingClientRect(); if(!kb.width||!kb.height||!cb.width)continue;
        if(links)l=Math.max(l,(kb.right-cb.left)*(W/cb.width)+4); else r=Math.min(r,(kb.left-cb.left)*(W/cb.width)-4);
      }
    }catch(e){}
    if(r-l<360){ l=F.l; r=F.r; }
    ciSt.dsFreiT=jetzt; ciSt.dsFrei={l,r,t:F.t,b:F.b};
    return ciSt.dsFrei;
  }
  // Kamera-Rahmen aus den gestellten Figuren. Er steht nach gut einer halben Sekunde fest, damit Rutschen und Fallen als Bewegung zu sehen sind.
  function ciDsRahmen(sz,sichten){
    const {A,B}=ciDsTeil(sz,sichten); if(!A)return;
    const FIG=CI.FIG, t=sz.t*CANYON_ZEIT_DEHNUNG;
    if(ciSt.dsSz===sz&&ciSt.dsRahmen&&t>.6)return;
    if(ciSt.dsSz!==sz){ ciSt.dsSchwenk=0; ciSt.dsPlatz=null; }
    const x=ciSt.dsOrt.x, y=ciSt.dsOrt.y;
    ciSt.dsSz=sz;
    let x0=x-FIG*1.35, x1=x+FIG*.6, y0=y-FIG*1.12, y1=y+FIG*.1;
    if(sz.art==="tritt"||sz.art==="verschont"){ x0=x-FIG*1.35; x1=x+FIG*.7; y0=y-FIG*1.26; y1=y+FIG*.82; }
    else if(sz.art==="seil"){ const haelt=sz.titel==="AM SEIL!"; x0=x-FIG*1.8; x1=x+FIG*.55; y0=y-FIG*(haelt?1.95:2.0); y1=y+FIG*(haelt?.15:1.2); }
    else if(sz.art==="pause"||(sz.art==="wut"&&sz.ausgang==="haengt")){ y0=y-FIG*1.5; y1=y+FIG*.28; }
    ciSt.dsRahmen={x0,x1,y0,y1};
  }
  // Unbeteiligte im Bildausschnitt ruecken zur Seite, damit die Szene frei steht
  function ciDsBeiseite(sz,sichten,vorn){
    const R=ciSt.dsSz===sz&&ciSt.dsRahmen; if(!R)return;
    const FIG=CI.FIG, m=ciGlatt(sz.t*CANYON_ZEIT_DEHNUNG/.5), cx=(R.x0+R.x1)/2;
    const nah=[...sichten.values()].filter(q=>!vorn.includes(q)&&q.x>R.x0-FIG*.3&&q.x<R.x1+FIG*.3&&q.y>R.y0-FIG*.3&&q.y-FIG<R.y1+FIG*.3);
    let l=0, r=0;
    for(const q of nah.sort((a,b)=>Math.abs(a.x-cx)-Math.abs(b.x-cx))){
      const ziel=q.x<cx?R.x0-FIG*(.45+.55*l++):R.x1+FIG*(.45+.55*r++), v=(ziel-q.x)*m;
      q.x+=v; if(q.haken)q.haken=[q.haken[0]+v,q.haken[1]];
    }
  }
  // Die Tafel zur Szene: rechts neben der Tat, oben oder unten dort, wo die wenigsten Koepfe darunter liegen.
  function ciDsTafel(sz,pts,koepfe){
    if(sz.t*CANYON_ZEIT_DEHNUNG<.45)return;   // erst wenn die Kamera steht
    const F=ciDsFrei();
    const k=ciKlemm(H/900,.8,1.5), zeileF="700 "+Math.round(16*k)+"px 'Barlow Condensed',sans-serif";
    setzeFont(ctx,zeileF); let w=Math.max(ctx.measureText(sz.zeile).width, sz.ergebnis?ctx.measureText(sz.ergebnis).width+(sz.karte?110*k:0):0);
    setzeFont(ctx,"800 "+Math.round(24*k)+"px 'Barlow Condensed',sans-serif"); w=Math.max(w,ctx.measureText(sz.titel).width)+32*k;
    const h=76*k;
    if(!ciSt.dsPlatz||ciSt.dsPlatz.sz!==sz){
      const rechts=Math.max(...pts.map(p=>p.x+(p.fuss-p.kopf)*.45));
      const xs=[ciKlemm(rechts+12,F.l,F.r-w),F.r-w-4], ys=[F.t+8,F.t+(F.b-F.t)*.4,F.b-h-30];
      let best=null;
      for(const x of xs)for(const y of ys){ const n=koepfe.filter(q=>q[0]>x-14&&q[0]<x+w+14&&q[1]>y-14&&q[1]<y+h+14).length; if(!best||n<best.n)best={sz,x,y,n}; }
      ciSt.dsPlatz=best;
    }
    const x=ciKlemm(ciSt.dsPlatz.x,F.l,F.r-w), y=ciSt.dsPlatz.y;
    const farbe=sz.ergebnis==null?"#f0c35a":sz.gut?"#62d394":"#ff6058";
    ctx.fillStyle="rgba(9,11,18,.95)"; ctx.fillRect(x,y,w,h); ctx.strokeStyle=farbe; ctx.lineWidth=2.5; ctx.strokeRect(x,y,w,h);
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillStyle=farbe; setzeFont(ctx,"800 "+Math.round(24*k)+"px 'Barlow Condensed',sans-serif"); ctx.fillText(sz.titel,x+w/2,y+17*k);
    ctx.fillStyle="#f4e6c4"; setzeFont(ctx,zeileF); ctx.fillText(sz.zeile,x+w/2,y+40*k);
    if(sz.ergebnis){
      const kw=sz.karte?110*k:0; ctx.fillStyle=farbe; setzeFont(ctx,zeileF); ctx.fillText(sz.ergebnis,x+(w-kw)/2,y+61*k);
      if(sz.karte){ const gx=x+w-kw-4*k; ctx.fillStyle="#ffd21f"; ctx.fillRect(gx,y+52*k,12*k,18*k); ctx.textAlign="left"; ctx.fillStyle="#ffd21f"; ctx.fillText(sz.karte,gx+17*k,y+61*k); }
    }
  }

  // Vordergrund: je ein Felsbrocken in den unteren Ecken der freien Flaeche, verschiebt sich schneller als die Wand. Steht ein Kletterer
  // in der Ecke, verschwindet der Fels dort. Einmal gebacken (Pixel-Textur der Wand, abgedunkelt).
  function ciFelsBild(saat,g){
    const wand=(g?canyonSatzBild(g,"wand"):null)||ciDa("wand"); if(!wand)return null;
    let c=ciSt.fels.get(saat); if(c&&c.wand===wand)return c.c;
    const cv3=document.createElement("canvas"); cv3.width=220; cv3.height=150; const x=cv3.getContext("2d"); x.imageSmoothingEnabled=false;
    x.beginPath(); x.moveTo(0,150); for(let i=1;i<14;i++)x.lineTo(220*i/14+(ciHash(i,saat)-.5)*14,150-135*Math.sin(Math.PI*i/14)*(.6+ciHash(i,saat+2)*.55)); x.lineTo(220,150); x.closePath(); x.clip();
    x.drawImage(wand,wand.width*ciHash(saat,7)*.5,wand.height*.4,wand.width*.4,wand.height*.4,0,0,220,150);
    x.fillStyle="rgba(16,5,14,.52)"; x.fillRect(0,0,220,150);
    ciSt.fels.set(saat,{wand,c:cv3}); return cv3;
  }
  function ciVordergrund(C,z,dt){
    const F=ciFrei(), h=Math.min(150,(F.b-F.t)*.2), w=h*1.45, halb=CI.FIG*z*.5;
    for(const [i,links] of [[1,true],[2,false]]){
      const bild=ciFelsBild(i,bahnCanyonLang?ciKlemm(Math.floor(C.x/(CI.SU*CANYON_LANG.IX)+.05),0,2):0); if(!bild)continue;
      const zug=Math.sin(C.x*.006+i*2)*w*.18, x=links?F.l-w*.3+zug:F.r-w*.7+zug, y=F.b-h+4;
      const belegt=[...ciSt.orte.values()].some(p=>p[0]+halb>x&&p[0]-halb<x+w&&p[1]+halb*1.2>y);
      const a0=ciSt.felsAlpha[i]==null?0:ciSt.felsAlpha[i], a=belegt?0:Math.min(1,a0+(dt||0)*2); ciSt.felsAlpha[i]=a;
      if(a<=0)continue; ctx.globalAlpha=a; ctx.drawImage(bild,x,y,w,h); ctx.globalAlpha=1;
    }
  }
  // ---------------- Hauptzeichnung ----------------
  function zeichneClimbingIso(){
    ciBlick();
    ciBilderLaden();
    if(ciTiefeAktiv()&&hudEinblenderOffen)hudEinblenderWeg();
    const alle=LAEUFER.map(u=>CANYON.K.get(u.id)).filter(Boolean);
    if(ciSt.fuer!==CANYON){ ciSt.fuer=CANYON; ciSt.kam=null; ciSt.letzteUz=null; ciSt.gelesen=0; ciSt.rufe=[]; ciSt.wellen=[]; ciSt.staub=[]; ciSt.glockeT=-9; ciSt.jubel=-9; ciSt.bake=null; ciSt.orte.clear(); ciSt.tief.clear(); ciSt.versatz=new Map(); ciSt.spur=new Map(); ciSt.regie={gelesen:0,fuehrt:null,moment:null,S:null,fokus:[],art:""}; }
    const uz=rennT*zeitFaktor(), dt=ciSt.letzteUz==null?0:Math.max(0,Math.min(.1,uz-ciSt.letzteUz));
    const roh=ciSt.letzteUz==null?1e9:uz-ciSt.letzteUz; ciSt.letzteUz=uz;
    const jetzt=wandMs(), wandDt=ciSt.letzteWandMs==null?0:Math.max(0,Math.min(.2,(jetzt-ciSt.letzteWandMs)/1000)); ciSt.letzteWandMs=jetzt;
    const ziel=ciKamZiel(alle,uz);
    // Weite Spruenge (anderes Ende der Wand) werden geschnitten, nicht durchschwenkt
    const schnitt=!!ciSt.kam&&Math.hypot(ziel.x-ciSt.kam.x,ziel.y-ciSt.kam.y)*ciSt.kam.z>W*.9;
    const k=!ciSt.kam||schnitt||roh>1.5||roh<0?1:(roh>0?1-Math.exp(-roh*(ciDs()?7:2.4)):(rennT<=0?1:1-Math.exp(-wandDt*3)));
    if(!ciSt.kam)ciSt.kam={x:ziel.x,y:ziel.y,z:ziel.z};
    const C=ciSt.kam; C.x+=(ziel.x-C.x)*k; C.y+=(ziel.y-C.y)*k; C.z+=(ziel.z-C.z)*k;
    const F=ciKamFrei(), mx=(F.l+F.r)/2, my=(F.t+F.b)/2, z=C.z;
    const zuSchirm=(p)=>[mx+(p[0]-C.x)*z, my+(p[1]-C.y)*z];
    // Ereignisse lesen
    while(ciSt.gelesen<CANYON.ereignisse.length){
      const e=CANYON.ereignisse[ciSt.gelesen++];
      if(e.typ==="ueberholt"){ const S=ciSt.spur.get(e.id); if(S)S.aussen=uz+1.4; }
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
    const bereit=ciBereit(), schl=(bahnCanyonLang?"l":"k")+(ciTiefeAktiv()?"t":"")+(ciReliefAn?"r":"")+"|"+bereit+"|"+alle.map(K=>K.u.id+K.weg[0]).join("");
    if(!ciSt.bake||ciSt.schluessel!==schl){ ciSt.bake=ciBacken(alle); ciSt.schluessel=schl; }
    ctx.drawImage(ciSt.bake.c,ciSt.bake.R.x0,ciSt.bake.R.y0);
    if(bahnCanyonLang)ciUebergaenge();
    ciSt.tafeln=[];
    ciGlocke(uz,dt);
    const farbe0=bahnSeitenFarbe(0), farbe1=bahnSeitenFarbe(1), kurz=[(VEREIN[0]&&VEREIN[0].kurz)||"",(VEREIN[1]&&VEREIN[1].kurz)||""];
    ciFahne(-60,CI.BODEN,44,farbe0,kurz[0],uz); ciFahne(748,CI.BODEN,44,farbe1,kurz[1],uz);
    { const gl=canyonGlocke(); ciFahne(ciFaecher(gl[0],gl[1])-70,gl[1]+6,-26,"#f0c35a","ZIEL",uz,96); }
    for(let g=0;g<ciGebiete()-1;g++){ const q=CANYON_GELAENDE[g].glocke; ciFahne(ciFaecher(g*CANYON_LANG.IX+q[0],q[1])+28,q[1]+4,-24,"#e8e0c8","GIPFEL "+(g+1),uz,90); }
    const sichten=new Map(alle.map(K=>[K,ciSicht(K,uz)]));
    if(ciTiefeAktiv())ciSpuren(sichten,dt,roh>1.5||roh<0,uz); else ciEntzerren(sichten,dt,roh>1.5||roh<0);
    for(const q of sichten.values())if(q.sturz&&(q.sturz.t<q.sturz.fang+.1)&&Math.random()<.8)ciSt.staub.push({x:q.x+(Math.random()-.5)*30,y:q.y-CI.FIG*.3,vx:(Math.random()-.5)*40,vy:-10-Math.random()*25,t:0,l:.7,r:5,f:"222,196,156"});
    const dsSz=ciDs(), dsVorn=dsSz?ciDsStellen(dsSz,sichten):[];
    if(dsSz){ ciDsRahmen(dsSz,sichten); ciDsBeiseite(dsSz,sichten,dsVorn); }
    ciSt.figOrte=[...sichten.values()].map(q=>({id:q.K.u.id,x:q.x,y:q.y,zustand:q.K.zustand,wartet:!!q.K.wartet,seg:q.seg,ziel:q.K.ziel!=null,sturz:!!q.sturz,szene:!!q.dsSzene}));
    ciSeile(alle,sichten);
    const fokus=new Set(dsSz?[]:ciSt.regie.fokus);
    for(const s of sichten.values()){ s.fokus=fokus.has(s.K.u.id); s.matt=fokus.size>0&&!s.fokus&&!s.sturz; }
    const reihe=[...sichten.values()].sort((a,b)=>(a.fokus-b.fokus)||((a.vorn||0)-(b.vorn||0))||(a.y-b.y));
    for(const s of reihe)if(!s.sturz&&!s.dsSzene){
      // Lichtschein hinter den beiden, um die es geht (gold = fuehrt): sitzt am Koerper, auch wenn die Figur haengt oder schwingt
      if(s.fokus){ const gold=ciSt.regie.S&&ciSt.regie.S.erster===s.K, my2=s.y-CI.FIG*.55, gl=ctx.createRadialGradient(s.x,my2,CI.FIG*.12,s.x,my2,CI.FIG*.78);
        gl.addColorStop(0,gold?"rgba(255,214,90,.78)":"rgba(236,242,255,.55)"); gl.addColorStop(1,gold?"rgba(255,214,90,0)":"rgba(236,242,255,0)"); ctx.fillStyle=gl; ctx.beginPath(); ctx.arc(s.x,my2,CI.FIG*.78,0,7); ctx.fill(); }
      ciFigur(s);
    }
    ciSeile(alle,sichten,true);
    for(const s of reihe)if(s.sturz&&!s.dsSzene){   // Schein hinter dem Fallenden, damit er im Gedraenge auffaellt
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
    if(dsSz){
      // Alle anderen treten zurueck (dunkler Schleier), die Beteiligten stehen deckend davor
      const R=ciSt.bake.R, a=.32*ciGlatt(dsSz.t/.25); ctx.fillStyle="rgba(10,6,14,"+a.toFixed(2)+")"; ctx.fillRect(R.x0-400,R.y0-400,R.w+800,R.h+800);
      for(const s of dsVorn)ciFigur(s);
      ciDsEffekte(dsSz,sichten);
    }
    ctx.restore();
    if(ciReliefAn)ciVordergrund(C,z,wandDt);
    // Bildschirm-Ebene: Hoehenmarken, Schilder, Ausrufe, Stand
    const gKam=ciKlemm(Math.floor((C.x/(CI.SU*CANYON_LANG.IX))+.05),0,ciGebiete()-1);
    ciHoehenmarken(zuSchirm,gKam);
    const teile=[];
    // Stand oben und Satz unten zuerst, die Schilder weichen ihnen aus
    const belegt=[ciStand(),ciSatz(uz)].filter(Boolean);
    ciSt.orte.clear();
    for(const [K,s] of sichten){
      const fuss=zuSchirm([s.x,s.y]), kopf=zuSchirm([s.x,s.y-CI.FIG*(s.o.hang?1.15:1.02)]);
      ciSt.orte.set(K.u.id,[fuss[0],fuss[1]-CI.FIG*z*.5]);
      if(dsSz||fuss[0]<F.l-10||fuss[0]>F.r+10||kopf[1]>F.b||fuss[1]<F.t)continue;
      const erster=!!(ciSt.regie.S&&ciSt.regie.S.erster===K), gross=s.fokus||erster||!!s.sturz||K.zustand==="fehlgriff";
      teile.push({s,sx:kopf[0],sy:Math.max(F.t+14,kopf[1]),hoeh:fuss[1]-kopf[1],halb:CI.FIG*z*.28,gross,wichtig:erster?3:s.fokus?2:1});
    }
    ciSchilder(teile,belegt.concat(ciSt.tafeln.map(r=>{ const a=zuSchirm([r[0],r[1]]), b=zuSchirm([r[2],r[3]]); return {x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1]}; })));
    if(dsSz&&dsVorn.length){
      const pts=dsVorn.map(s=>{ const f=zuSchirm([s.x,s.y]), k=zuSchirm([s.x,s.y-CI.FIG*1.05]); return {x:f[0],kopf:k[1],fuss:f[1],s}; });
      for(const p of pts){   // Namen seitlich neben der Figur, damit kein Kopf und keine Tat verdeckt ist
        setzeFont(ctx,"800 17px 'Barlow Condensed',sans-serif"); const n=p.s.K.u.n, w=ctx.measureText(n).width+16;
        const hf=p.fuss-p.kopf, nx=p.x-hf*.46-w, ny=p.fuss-hf*.42;
        ctx.fillStyle="rgba(9,11,18,.92)"; ctx.fillRect(nx,ny,w,23); ctx.fillStyle=bahnSeitenFarbe(p.s.K.u.seite); ctx.fillRect(nx,ny,4,23);
        ctx.fillStyle="#f4e6c4"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(n,nx+w/2+1,ny+12);
      }
      ciDsTafel(dsSz,pts,[...sichten.values()].filter(q=>!dsVorn.includes(q)).map(q=>zuSchirm([q.x,q.y-CI.FIG*.8])));
    }
    if(!dsSz)ciHoehenleiste(alle);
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
