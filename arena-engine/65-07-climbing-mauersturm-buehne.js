  // <hash-aus> CLIMBING MAUERSTURM -- BUEHNE (30.12.): die Burgmauer zur Rechnung aus 64-11. Vorlage: Mockup "Mauersturm"
  // (public/mockups/climbing-format-30-12/). REINE ANZEIGE: liest MS (Kletterer, Verteidiger, Wuerfe, Protokoll), kein rr(), kein Feld an
  // Objekten der Rechnung (nur eigene Speicher in mwbSt). Alles Gezeigte ist gerechnet; die Anzeige glaettet nur (Sturz faellt statt zu
  // springen, Ausweichen gleitet, Kamera). Die Raeume: Welt in Weltpixeln (P(x,y,z) in Metern), Kamera darueber, HUD in Leinwand-Punkten.
  // Seilgroessen und Durchgangszahl kommen aus MS.phasen, nichts ist auf drei Kletterer festgelegt.
  // REGELN (30.12.): ein Seil je Team (2 bis 6 Kletterer), das ganze andere Team oben; Wurf = rat (Ueberlegung, v.plan) -> wurf (F.wuerfe)
  // -> treffer/vorbei. Der Vorrat (F.vorrat) steht sichtbar oben; Waffen: stein, oel, fass, bienen, balken (oel/balken zu zweit).
  const MWB=Object.freeze({PPM:15, KX:24, OX:1100, OY:800, WB:2400, HB:1500, FIG:70, X0:2.6, SX:3.4, ZUG:0.5, TAUSCH:2.4});
  const mwbP=(x,y,z)=>[(x-y)*MWB.KX, (x+y)*MWB.KX/2-(z||0)*MWB.PPM];
  const mwbKl=(v,a,b)=>v<a?a:v>b?b:v;
  const mwbLerp=(a,b,t)=>a+(b-a)*t;
  const mwbSm=(t)=>{ t=mwbKl(t,0,1); return t*t*(3-2*t); };
  const mwbHash=(x,y,s)=>{ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,2246822519))|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
  // Querlage der Rechnung (m) auf die Mauer (m): Figuren sollen nebeneinander passen. Bei grossen Seilschaften (bis 6) ruecken die Linien
  // zusammen, damit die ganze Seilschaft auf der Mauer bleibt.
  const mwbSx=()=>{ let m=0; const ph=MS&&MS.phasen[MS.pi]; if(ph)for(const k of ph.kletterer)if(k.spur>m)m=k.spur; return m>0?Math.min(MWB.SX,10/m):MWB.SX; };
  const mwbWx=(x)=>MWB.X0+x*mwbSx();
  const mwbDe=(v,n)=>Number(v).toFixed(n==null?1:n).replace(".",",");
  const mwbCanvas=(w,h)=>{ const c=document.createElement("canvas"); c.width=Math.ceil(w); c.height=Math.ceil(h); c.getContext("2d").imageSmoothingEnabled=false; return c; };

  // ---------------- eigener Speicher (nur Anzeige) ----------------
  let mwbSt=null;
  function mwbNeu(){
    return {fuer:MS, sicht:new Map(), wurfX:new WeakMap(), geist:[], gelesen:0, ereignisse:[], kam:null, kamT:0, std:null,
      nah:null, nahEnde:-9, nahGesehen:0, kamArt:"ganz", werfer:new Map(), stoss:new WeakMap(), tausch:null, balkon:new Map()};
  }
  const mwbZustand=()=>{ if(!mwbSt||mwbSt.fuer!==MS)mwbSt=mwbNeu(); return mwbSt; };
  function mwbSicht(k){
    const S=mwbZustand(); let s=S.sicht.get(k.id);
    if(!s){ s={x:k.x,y:k.y,fall:null,quer:null,hub:null,steigt:-9}; S.sicht.set(k.id,s); }
    return s;
  }
  // SEILWECHSEL: nach der Pause steht die Rechnung kurz still (rennT bleibt stehen, Ergebnis unberuehrt), die neue Seilschaft laeuft
  // an die Wand, die neuen Verteidiger kommen oben an. Aufruf vor stepMauersturm (64-02).
  function mwbTauschHalt(dt){
    if(!MS||done||MS.pi<1||MS.pause>0||MS.t>0)return false;
    const S=mwbZustand();
    if(!S.tausch||S.tausch.pi!==MS.pi){ S.tausch={pi:MS.pi,t:0}; S.werfer.clear(); S.balkon.clear(); S.std=null; S.nah=null; }
    if(S.tausch.t>=MWB.TAUSCH)return false;
    S.tausch.t+=dt; mwbWerferSchritt(dt);
    return true;
  }
  const mwbTausch=()=>{ const S=mwbZustand(), T=S.tausch; return T&&T.pi===MS.pi&&T.t<MWB.TAUSCH&&MS.t<=0&&MS.pause<=0?T:null; };
  // Takt neben stepMauersturm (64-02): merkt Spruenge (Sturz, Ausweichen) und die Hoehen je Durchgang (Geist). Rechnet nichts um.
  function mwbMitschreiben(){
    if(!MS)return;
    const S=mwbZustand(), ph=MS.phasen[MS.pi];
    mwbEreignisseLesen();
    for(const k of ph.kletterer){
      const s=mwbSicht(k);
      if(s.y-k.y>0.15)s.fall={von:s.y,t:rennT};
      if(Math.abs(s.x-k.x)>0.12)s.quer={von:s.x,t:rennT};
      if(k.y>s.y+1e-4)s.steigt=rennT;
      if(k.y-s.y>0.4)s.hub={von:s.y,t:rennT};   // Raeuberleiter: hochgleiten statt springen
      s.x=k.x; s.y=k.y;
    }
    mwbWerferSchritt(1/60);
    if(MS.pause<=0&&ph.kletterer.length){
      const g=S.geist[MS.pi]||(S.geist[MS.pi]=[]), i=Math.floor(MS.t*5);
      if(g[i]==null)g[i]=ph.kletterer.reduce((a,k)=>a+k.y,0)/ph.kletterer.length;
    }
  }
  // VERTEIDIGER (nur Anzeige): wohin er laeuft. Leiter wegdruecken und Seil kappen tut er nur direkt an der Stelle -- er laeuft sichtbar hin
  // (schon beim Ausholen, wenn sein naechstes Ziel auf der Leiter steht), und der Stoss beginnt erst, wenn er dort ist. Wer zu zweit wirft
  // (Oel, Balken), steht Schulter an Schulter mit dem Partner (die Rechnung verlangt hoechstens 1,5 m); das grosse Ding liegt dazwischen.
  function mwbWerferZiele(ph){
    const P=MS_P, F=MS.laufend, L=ph.verteidiger, offen=ph.kletterer.filter(msAktiv);
    const anker=ph.kletterer.filter(k=>mwbAnker(k)||(msAktiv(k)&&k.y>P.hoehe-2)).map(k=>mwbWx(k.spur));   // vor wem oben gerade jemand haengt, der rueckt zur Seite
    const fest=new Map();   // v -> {x, ev}
    L.forEach((v,i)=>{
      const st=mwbLetztes("leiter",1.8,e=>e.a===v.id), kap=mwbLetztes("kappen",2.8,e=>e.a===v.id)||mwbLetztes("kappen_rot",3.0,e=>e.a===v.id);
      if(kap){ fest.set(v,{x:mwbWx(F.haken.x),ev:kap}); return; }
      if(st){ const k=mwbKletterer(st.z); if(k){ fest.set(v,{x:mwbWx(k.spur),ev:st}); return; } }
      if(!v.rot&&!v.plan&&v.lad<1.1&&offen.length){ const z=offen[(F.dran+i)%offen.length]; if(z.y>=P.leiter[0]-0.2&&z.y<=P.leiter[1])fest.set(v,{x:mwbWx(z.spur),ev:null}); }
    });
    const paare=[];
    for(const v of L){
      let partner=v.plan&&v.plan.partner;
      if(!partner){ const e=mwbLetztes("wurf",0.9,q=>q.a===v.id&&q.b>=0); if(e)partner=mwbKletterer(e.b); }
      if(!partner||partner===v)continue;
      if(fest.has(v)&&fest.get(v).paar!=null)continue;
      let c=mwbKl(mwbWx(v.x),2.2,11.2); const r=partner.x>=v.x?1:-1;
      for(const o of paare)if(Math.abs(o-c)<2.6)c=o+2.6<=11.2?o+2.6:o-2.6;   // zwei Paare stehen nicht ineinander
      paare.push(c);
      fest.set(v,{x:c-0.53*r,dy:0.53*r,ev:null,paar:c}); fest.set(partner,{x:c+0.53*r,dy:-0.53*r,ev:null,paar:c});   // schraeg zur Blickachse: auf dem Schirm nebeneinander, beide sichtbar
    }
    // die Uebrigen verteilt, mit Abstand zueinander und zu denen, die an ihrer Stelle stehen
    const belegt=[...fest.values()].map(q=>({x:q.x,ab:q.paar!=null?2.4:1.8})).concat(anker.map(x=>({x,ab:1.1})));
    const frei=L.filter(v=>!fest.has(v)).sort((a,b)=>a.x-b.x||L.indexOf(a)-L.indexOf(b));
    // Freie Abschnitte der Krone [1,2 .. 12,8] ohne die belegten Stellen; die Uebrigen verteilen sich gleichmaessig darauf (Reihenfolge bleibt).
    let stuecke=[[3.6,12.8]];   // nicht ganz links: die schraege Mauer macht sonst das Bild hoeher als noetig (Kamera rueckt naeher)
    for(const b of belegt){ const neu=[]; for(const [a,e] of stuecke){ if(b.x-b.ab>a)neu.push([a,Math.min(e,b.x-b.ab)]); if(b.x+b.ab<e)neu.push([Math.max(a,b.x+b.ab),e]); } stuecke=neu.filter(q=>q[1]>q[0]); }
    if(!stuecke.length)stuecke=[[3.6,12.8]];
    const summe=stuecke.reduce((a,q)=>a+q[1]-q[0],0), n=frei.length;
    frei.forEach((v,i)=>{
      let t=n>1?summe*i/(n-1):summe/2, x=stuecke[0][0];
      for(const [a,e] of stuecke){ if(t<=e-a+1e-9){ x=a+t; break; } t-=e-a; x=e; }
      fest.set(v,{x,ev:null,lose:true});
    });
    return fest;
  }
  // Wer oben ist, kniet als Anker an seiner Linie, solange ein Seilnachbar noch klettert; erst danach geht er auf den Siegersteg.
  function mwbAnker(k){
    const ph=MS.phasen[MS.pi], F=MS.laufend; if(k.oben==null||!ph.kletterer.includes(k)||done||MS.pause>0)return false;   // Durchgang vorbei: alle Angekommenen auf den Siegersteg
    const i=ph.kletterer.indexOf(k);
    return F.seil.has(k)&&[ph.kletterer[i-1],ph.kletterer[i+1]].some(o=>o&&msAktiv(o)&&F.seil.has(o));
  }
  function mwbWerferSchritt(dt){
    const S=mwbZustand(), ph=MS.phasen[MS.pi], ziele=mwbWerferZiele(ph), tausch=mwbTausch();
    for(const v of ph.verteidiger){
      const z=ziele.get(v); let s=S.werfer.get(v.id);
      if(!s){ s={x:tausch?(z.x>6?13.4:0.9):z.x,geht:0,dy:0}; S.werfer.set(v.id,s); }
      s.dy+=mwbKl((z.dy||0)-s.dy,-3*dt,3*dt);
      const d=z.x-s.x, weg=Math.min(Math.abs(d),(tausch?5.5:9)*dt);
      s.x+=Math.sign(d)*weg; s.geht=Math.abs(d)>0.06?Math.sign(d):0;
      if(z.ev&&!S.stoss.has(z.ev)&&Math.abs(z.x-s.x)<0.06)S.stoss.set(z.ev,rennT);
    }
  }
  const mwbGross=(u)=>{ const z=pixelFigurBereit(u.n); if(!z)return MWB.FIG*0.8; const m=pixelGrundBild(z).mass; return m.hoehe*Math.min(MWB.FIG/Math.max(1,m.hoehe),MWB.FIG*1.2/Math.max(1,m.breite)); };   // gezeigte Figurhoehe
  const mwbWerferX=(v)=>{ const s=mwbZustand().werfer.get(v.id); if(s)return s; const z=mwbWerferZiele(MS.phasen[MS.pi]).get(v); return {x:z?z.x:mwbWx(v.x),geht:0}; };
  // Zeit seit dem sichtbaren Beginn einer Handlung (erst, wenn der Verteidiger an der Stelle ist); null = er laeuft noch
  const mwbSeit=(e)=>{ const t=mwbZustand().stoss.get(e); return t==null?null:rennT-t; };
  // 8 Blickrichtungen aus einem Weg in der Welt (Meter): Bildschirm rechts = Osten, unten = Sueden
  function mwbRichtung(dx,dy){ const sx=(dx-dy)*MWB.KX, sy=(dx+dy)*MWB.KX/2, w=Math.atan2(sy,sx); return ["east","south-east","south","south-west","west","north-west","north","north-east"][((Math.round(w/(Math.PI/4))%8)+8)%8]; }

  // gezeigte Lage eines Kletterers: Fuesse (x,y,z in Metern), Zustand
  function mwbOrt(k,ohneHilfe){
    const s=mwbSicht(k), P=MS_P;
    let x=mwbWx(k.x), z=k.y, faellt=false, pendel=0;
    if(s.hub&&rennT>=s.hub.t&&rennT-s.hub.t<0.55)z=mwbLerp(s.hub.von,k.y,mwbSm((rennT-s.hub.t)/0.55));
    if(s.quer&&rennT-s.quer.t<0.3)x=mwbLerp(mwbWx(s.quer.von),x,mwbSm((rennT-s.quer.t)/0.3));
    if(s.fall){
      const r=rennT-s.fall.t, weg=s.fall.von-k.y;
      if(r>=0){
        const zf=s.fall.von-8*r*r;
        if(zf>z&&weg>0){ z=zf; faellt=weg>0.6; }
        if(r<2.2)pendel=Math.sin(r*5.2)*0.22*Math.exp(-r*1.4)*mwbKl(weg/1.5,0.3,1);
      }
    }
    x+=pendel;
    let zug=0;
    if(!faellt&&k.oben==null&&!k.verletzt&&!(k.rast>0)&&z>0.05){ const n=Math.floor(z/MWB.ZUG); zug=z/MWB.ZUG-n; z=(n+mwbSm(zug/0.72))*MWB.ZUG; }
    let y=0.14+Math.max(0,1.0-z)*0.45;
    for(const h of P.absaetze){
      if(z<h-0.03&&z>h-2.1)y=Math.max(y,0.14+0.76*mwbSm((z-(h-2.1))/0.7));        // ueber die Kante
      else if(z>=h-0.03&&z<h+0.6)y=Math.max(y,mwbLerp(0.55,0.14,mwbSm((z-h)/0.6)));
    }
    const sitzt=k.verletzt||(k.rast>0);
    if(sitzt&&P.absaetze.some(h=>Math.abs(z-h)<0.1))y=0.62;
    // Raeuberleiter und Schild: die Rechnung verlangt hoechstens 1,5 bzw. 1 m, die Mauer zieht die Seillinien aber etwa dreifach auseinander --
    // fuer diese Sekunde rueckt der Helfer darum dicht heran: beim Schild daneben auf gleiche Hoehe, bei der Raeuberleiter darunter,
    // die Schultern knapp unter den Fuessen des Gezogenen. So bleiben die Arme kurz.
    if(!ohneHilfe&&!faellt){
      const rl=mwbLetztes("raeuberleiter",1.3,e=>e.a===k.id), h=rl||mwbLetztes("schild",1.3,e=>e.a===k.id);
      if(h){ const zo=mwbOrt(mwbKletterer(h.z),true), w=mwbSm(Math.min((rennT-h.t)/0.22,(1.3-(rennT-h.t))/0.3)), seite=x>zo.x?1:-1;
        x=mwbLerp(x,zo.x+seite*(rl?0.45:1.05),w); z=mwbLerp(z,Math.max(0,zo.z-(rl?2.2:0.15)),w); y=mwbLerp(y,zo.y+0.04,w); }
    }
    let anker=false, balkon=false;
    if(k.oben!=null&&!faellt){
      const S=mwbZustand(), w=mwbSm((MS.t-k.oben)/0.6);
      if(mwbAnker(k)){ anker=true; y=mwbLerp(y,0.04,w); z=mwbLerp(z,P.hoehe+0.3,w); }
      else if(MS.phasen[MS.pi].kletterer.includes(k)){   // Siegersteg rechts neben der Mauer: je Ankunft ein Platz
        let b=S.balkon.get(k.id); if(!b){ b={rang:S.balkon.size,t:performance.now()/1000}; S.balkon.set(k.id,b); }   // Wandzeit: am Ende steht die Rechnung
        const u=mwbSm((performance.now()/1000-b.t)/0.9), ziel=mwbSteg(b.rang);
        x=mwbLerp(x,ziel[0],u); y=mwbLerp(0.04,ziel[1],u); z=mwbLerp(P.hoehe+0.3,ziel[2],u); balkon=true;
      }
    }
    const T=mwbTausch();
    if(T){   // Seilwechsel: die neue Seilschaft kommt aus dem Lager an die Wand
      const i=Math.max(0,MS.phasen[MS.pi].kletterer.indexOf(k)), seite=k.u.seite, ax=(seite?15.2:-2.2)+i*1.55, ay=(seite?3.8:6.2)-i*1.15, w=mwbSm(T.t/(MWB.TAUSCH-0.4));
      return {x:mwbLerp(ax,x,w),y:mwbLerp(ay,y,w),z:0,faellt:false,pendel:0,steigt:false,geht:w<0.999?mwbRichtung(x-ax,y-ay):null};
    }
    return {x,y,z,faellt,pendel,zug,anker,balkon,steigt:rennT-s.steigt<0.12};
  }

  // Plaetze auf dem Siegersteg: abwechselnd vorn und hinten (erhoeht), damit sich die Angekommenen nicht verdecken
  const mwbSteg=(r)=>{ const d=15.7+r*1.45, y=r%2?-1.4:-0.1; return [d+y,y,MS_P.hoehe+(r%2?0.85:0)]; };

  // ---------------- Bilder ----------------
  const MWB_PFAD=Object.freeze({stein:"tdm/stein_oben.png", wiese:"boden_wiese.png", erde:"boden_erde.png", pflaster:"boden_pflaster.png",
    zelt:"vielfalt/viel-zelt.png", feuer:"vielfalt/viel-lagerfeuer.png", faesser:"vielfalt/viel-faesser.png", kisten:"vielfalt/viel-kisten.png",
    standarte:"takeshi-hof/hof_standarte.png", galerie:"takeshi-hof/hof_galerie.png", bank:"takeshi-iso/bank.png", fackel:"takeshi-hof/hof_fackel.png",
    volk_a:"tdm/publikum_sitz_a.png", volk_b:"tdm/publikum_sitz_b.png", jubel:"tdm/publikum_jubel_a.png",
    glocke:"climbing/canyon_glocke.png", bloecke:"climbing/canyon_bloecke.png", fass:"falle_fass.png",
    b1:"baum_1.png", b2:"baum_2.png", b3:"baum_3.png", karte:"../dirty-sport/karte-rot.png"});
  const mwbBilder={}; let mwbWelt=null, mwbGeladen=false;
  function mwbBilderLaden(){
    if(mwbGeladen)return; mwbGeladen=true;
    engineBilderHochstufen();   // Spieler ohne PixelLab-Figur brauchen die Baukasten-Blaetter
    for(const k in MWB_PFAD)mwbBilder[k]=engineBild("../sprites/arena/"+MWB_PFAD[k]);
    const s=["__schiri/south","__schiri/south-east","__schiri/pfiff-south"];
    for(const n of s)mwbBilder[n]=engineBild("../sprites/figuren/"+n+".png");
  }
  const mwbBild=(k)=>{ const im=mwbBilder[k]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };
  const mwbAlleDa=()=>Object.keys(MWB_PFAD).every(k=>mwbBild(k));

  // ---------------- Zeichenhelfer ----------------
  function mwbKopie(img,w,h){ const c=mwbCanvas(w||img.width,h||img.height), g=c.getContext("2d"); g.imageSmoothingEnabled=!!w; g.drawImage(img,0,0,c.width,c.height); return c; }
  function mwbPixel(c,f){ try{ const g=c.getContext("2d"), d=g.getImageData(0,0,c.width,c.height), a=d.data; for(let i=0;i<a.length;i+=4)if(a[i+3])f(a,i); g.putImageData(d,0,0); }catch(e){} return c; }
  function mwbFlaeche(g,tex,O,U,V,w,h,opt){
    opt=opt||{}; const s=opt.s||28;
    const o=mwbP(O[0],O[1],O[2]), a=mwbP(O[0]+U[0],O[1]+U[1],O[2]+U[2]), b=mwbP(O[0]+V[0],O[1]+V[1],O[2]+V[2]);
    g.save();
    g.transform((a[0]-o[0])/s,(a[1]-o[1])/s,(b[0]-o[0])/s,(b[1]-o[1])/s,o[0],o[1]);
    if(tex){ const pat=g.createPattern(tex,"repeat"), ox=opt.ox||0, oy=opt.oy||0; g.translate(-ox,-oy); g.fillStyle=pat; g.fillRect(ox,oy,w*s+0.6,h*s+0.6); g.translate(ox,oy); }
    if(opt.farbe){ g.fillStyle=opt.farbe; g.fillRect(0,0,w*s+0.6,h*s+0.6); }
    if(opt.mal)opt.mal(g,w*s,h*s);
    g.restore();
  }
  function mwbVieleck(g,pts,farbe,rand,breite){
    g.beginPath(); pts.forEach((p,i)=>{ const q=p.length===3?mwbP(p[0],p[1],p[2]):p; i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]); }); g.closePath();
    if(farbe){ g.fillStyle=farbe; g.fill(); } if(rand){ g.strokeStyle=rand; g.lineWidth=breite||1; g.stroke(); }
  }
  function mwbQuader(g,x0,x1,y0,y1,z0,z1,tex,opt){
    opt=opt||{}; const s=opt.s||28, ox=x0*s;
    mwbFlaeche(g,tex,[x0,y1,z1],[1,0,0],[0,0,-1],x1-x0,z1-z0,{s,ox,farbe:opt.vorne||"rgba(255,190,120,.10)"});
    mwbFlaeche(g,tex,[x1,y1,z1],[0,-1,0],[0,0,-1],y1-y0,z1-z0,{s,ox:y1*s,farbe:opt.seite||"rgba(14,12,40,.52)"});
    mwbFlaeche(g,tex,[x0,y0,z1],[1,0,0],[0,1,0],x1-x0,y1-y0,{s,ox,oy:7,farbe:opt.oben||"rgba(255,224,170,.34)"});
    mwbVieleck(g,[[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],[x0,y0,z1]],null,"rgba(255,226,170,.55)",1);
    mwbVieleck(g,[[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],null,"rgba(18,12,14,.6)",1);
    mwbVieleck(g,[[x1,y1,z0],[x1,y0,z0],[x1,y0,z1],[x1,y1,z1]],null,"rgba(18,12,14,.6)",1);
  }
  function mwbZylinder(g,cx,cy,r,z0,z1,tex){
    const s=28, c=mwbP(cx,cy,0), rx=r*MWB.KX*Math.SQRT2, ry=rx/2, h=(z1-z0)*MWB.PPM, umfang=Math.PI*r*s;
    for(let px=-Math.floor(rx);px<rx;px+=2){
      const nx=mwbKl((px+1)/rx,-1,1), w=Math.asin(nx), yb=c[1]+Math.cos(w)*ry-z0*MWB.PPM, u=((w+Math.PI/2)/Math.PI)*umfang;
      g.save(); g.beginPath(); g.rect(c[0]+px,yb-h,2.2,h); g.clip();
      g.translate(c[0]+px-u,yb-h); g.fillStyle=g.createPattern(tex,"repeat"); g.fillRect(u-1,0,4,h); g.restore();
      const licht=Math.cos(w+0.62);
      g.fillStyle=licht>0.72?"rgba(255,196,128,"+(0.2*(licht-0.72)/0.28).toFixed(3)+")":"rgba(14,12,40,"+mwbKl((0.72-licht)*0.62,0,0.7).toFixed(3)+")";
      g.fillRect(c[0]+px,yb-h,2.2,h);
    }
  }
  function mwbLinie(g,a,b,farbe,dicke){
    let x0=Math.round(a[0]), y0=Math.round(a[1]); const x1=Math.round(b[0]), y1=Math.round(b[1]), d=dicke||1;
    const dx=Math.abs(x1-x0), sx=x0<x1?1:-1, dy=-Math.abs(y1-y0), sy=y0<y1?1:-1; let err=dx+dy, n=0; g.fillStyle=farbe;
    for(;;){ g.fillRect(x0-(d>>1),y0-(d>>1),d,d); if((x0===x1&&y0===y1)||++n>3000)break; const e2=2*err; if(e2>=dy){ err+=dy; x0+=sx; } if(e2<=dx){ err+=dx; y0+=sy; } }
  }
  function mwbGlut(g,x,y,rx,ry,rgb,a){
    g.save(); g.translate(x,y); g.scale(1,ry/rx); const gr=g.createRadialGradient(0,0,0,0,0,rx);
    gr.addColorStop(0,"rgba("+rgb+","+a+")"); gr.addColorStop(1,"rgba("+rgb+",0)"); g.fillStyle=gr; g.beginPath(); g.arc(0,0,rx,0,7); g.fill(); g.restore();
  }

  // ---------------- statische Welt (einmal gebacken) ----------------
  function mwbBacken(){
    const hsh=mwbHash, glut=mwbGlut, W0=MWB;
    const roh=mwbKopie(mwbBild("stein")), rg=roh.getContext("2d");
    try{ const d=rg.getImageData(0,0,256,256), a=d.data, q=new Uint8ClampedArray(a);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){ const i=(y*256+x)*4; if(q[i]>q[i+1]*1.3+6){ for(const dx of [128,64,192,96,160,32]){ const j=(y*256+((x+dx)%256))*4; if(!(q[j]>q[j+1]*1.3+6)){ a[i]=q[j]; a[i+1]=q[j+1]; a[i+2]=q[j+2]; break; } } } }
      rg.putImageData(d,0,0);
    }catch(e){}
    const stein=mwbPixel(mwbKopie(roh,128,128),(a,i)=>{ const l=(a[i]+a[i+1]+a[i+2])/3; a[i]=mwbKl(l*1.16+(a[i]-l)+14,0,255); a[i+1]=mwbKl(l*1.07+(a[i+1]-l)+8,0,255); a[i+2]=mwbKl(l*0.98+(a[i+2]-l)+8,0,255); });
    const wand=mwbCanvas(14*28,12*28), w=wand.getContext("2d"); w.fillStyle=w.createPattern(stein,"repeat"); w.fillRect(0,0,wand.width,wand.height);
    for(let i=0;i<90;i++){ const x=hsh(i,1,5)*392, y=hsh(i,2,5)*336, r=8+hsh(i,3,5)*34, hell=hsh(i,4,5)>0.6; glut(w,x,y,r,r*0.7,hell?"255,214,160":"20,14,30",hell?0.16:0.26); }
    for(let i=0;i<26;i++){ const x=Math.floor(hsh(i,1,8)*392), y=hsh(i,2,8)>0.5?0:Math.floor(hsh(i,3,8)*200), l=20+hsh(i,4,8)*80, gr=w.createLinearGradient(0,y,0,y+l); gr.addColorStop(0,"rgba(16,12,22,.34)"); gr.addColorStop(1,"rgba(16,12,22,0)"); w.fillStyle=gr; w.fillRect(x,y,2+Math.floor(hsh(i,5,8)*5),l); }
    for(let i=0;i<2600;i++){ const n=Math.floor(i/130), cx=hsh(n,1,9)*392, cy=n<11?336-hsh(n,2,9)*30:hsh(n,2,9)*336, x=cx+(hsh(i,3,9)-0.5)*30, y=cy+(hsh(i,4,9)-0.5)*(hsh(i,6,9)*16); w.fillStyle=["#46602f","#5c7636","#384d2a","#6d8540"][Math.floor(hsh(i,5,9)*4)]; w.fillRect(Math.floor(x),Math.floor(y),2,2); }
    for(let i=0;i<16;i++){ let x=hsh(i,1,11)*392, y=hsh(i,2,11)*330; for(let j=0;j<14;j++){ w.fillStyle="rgba(14,8,12,.65)"; w.fillRect(Math.floor(x),Math.floor(y),1,2); y+=1.6; x+=(hsh(i,j,12)-0.5)*4; } }
    const holz=mwbCanvas(64,64), h=holz.getContext("2d");
    for(let y=0;y<64;y+=8){ h.fillStyle=["#7a4f30","#6d452a","#855836","#73492c"][(y/8)%4]; h.fillRect(0,y,64,8); h.fillStyle="#3a2316"; h.fillRect(0,y+7,64,1); h.fillStyle="#9a6d45"; h.fillRect(0,y,64,1); h.fillRect(((y*7)%64),y,1,8); }
    const stein0=mwbCanvas(11,10), s0=stein0.getContext("2d"); s0.imageSmoothingEnabled=false; s0.drawImage(mwbBild("bloecke"),28,0,36,33,0,0,11,10);
    mwbPixel(stein0,(a,i)=>{ a[i+3]=a[i+3]>110?255:0; const l=(a[i]+a[i+1]+a[i+2])/3; a[i]=mwbKl(l*1.12+12,0,255); a[i+1]=mwbKl(l*1.04+8,0,255); a[i+2]=mwbKl(l*0.98+10,0,255); });
    // 1-Pixel-Umriss, damit der Brocken vor dem Mauerwerk lesbar bleibt
    const stein1=mwbCanvas(13,13), s1=stein1.getContext("2d"), um0=mwbPixel(mwbKopie(stein0),(a,i)=>{ a[i]=16; a[i+1]=9; a[i+2]=14; });
    s1.imageSmoothingEnabled=false; for(const [dx,dy] of [[0,1],[2,1],[1,0],[1,2]])s1.drawImage(um0,dx,dy); s1.drawImage(stein0,1,1);
    const um=(r,g2,b)=>mwbPixel(mwbKopie(mwbBild("standarte")),(a,i)=>{ if(a[i]>a[i+1]*1.7&&a[i]>a[i+2]*1.4){ const l=a[i]/150; a[i]=mwbKl(r*l,0,255); a[i+1]=mwbKl(g2*l,0,255); a[i+2]=mwbKl(b*l,0,255); } });
    const stand=[um(214,126,36),um(44,138,170)];
    let karte=mwbKopie(mwbBild("karte"));
    try{ const d=karte.getContext("2d").getImageData(0,0,karte.width,karte.height).data; let x0=karte.width, y0=karte.height, x1=0, y1=0;
      for(let y=0;y<karte.height;y++)for(let x=0;x<karte.width;x++)if(d[(y*karte.width+x)*4+3]>120){ x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); }
      const k=mwbCanvas(x1-x0+1,y1-y0+1); k.getContext("2d").drawImage(karte,-x0,-y0); karte=k; }catch(e){}

    const hinten=mwbCanvas(W0.WB,W0.HB), g=hinten.getContext("2d"); g.translate(W0.OX,W0.OY);
    // Himmel bei Abendlicht
    const HOR=-150;
    { const gr=g.createLinearGradient(0,-640,0,HOR); gr.addColorStop(0,"#171a3a"); gr.addColorStop(0.42,"#3c3364"); gr.addColorStop(0.68,"#8c4a68"); gr.addColorStop(0.86,"#d8775a"); gr.addColorStop(1,"#f4bd76"); g.fillStyle=gr; g.fillRect(-W0.OX,-W0.OY,W0.WB,HOR+W0.OY+60);
      glut(g,330,HOR-46,210,120,"255,214,140",0.75); g.fillStyle="#ffe3a8"; g.beginPath(); g.arc(330,HOR-58,17,0,7); g.fill();
      for(let i=0;i<90;i++){ g.fillStyle="rgba(255,240,220,"+(0.25+hsh(i,3,51)*0.5)+")"; g.fillRect(Math.floor(hsh(i,1,51)*W0.WB-W0.OX),Math.floor(-640+hsh(i,2,51)*190),1,1); }
      for(let i=0;i<22;i++){ const cx=hsh(i,1,52)*2200-1100, cy=-470+hsh(i,2,52)*250, l=50+hsh(i,3,52)*130; g.fillStyle=cy>-300?"rgba(255,170,130,.5)":"rgba(116,86,140,.55)"; for(let j=0;j<5;j++)g.fillRect(Math.floor(cx+hsh(i,j,53)*30-j*5),Math.floor(cy+j*3),Math.floor(l*(1-Math.abs(j-2)*0.22)),3); }
      const hang=(basis,hoehe,farbe,saat,welle)=>{ g.fillStyle=farbe; for(let x=-W0.OX;x<W0.WB-W0.OX;x+=3){ const y=basis-hoehe*(0.5+0.32*Math.sin(x/welle+saat)+0.18*Math.sin(x/(welle*0.37)+saat*2.1))-hsh(Math.floor(x/9),saat,3)*3; g.fillRect(x,Math.floor(y),3,HOR+90-y); } };
      hang(HOR-12,100,"#6a4068",2,190); hang(HOR+2,70,"#4c3355",5,120); hang(HOR+16,40,"#33304a",9,80); }
    // Boden
    { const s=24, x0=-40, y0=-34, c=mwbCanvas(90*s,72*s), b=c.getContext("2d"), X=(x)=>(x-x0)*s, Y=(y)=>(y-y0)*s;
      const muster=(img,f)=>mwbPixel(mwbKopie(img),f);
      const gras=muster(mwbBild("wiese"),(a,i)=>{ a[i]=a[i]*0.55+30; a[i+1]=a[i+1]*0.45+34; a[i+2]=a[i+2]*0.6+22; });
      const erde=muster(mwbBild("erde"),(a,i)=>{ a[i]*=0.82; a[i+1]*=0.8; a[i+2]*=0.82; });
      const pfl=muster(mwbBild("pflaster"),(a,i)=>{ a[i]=a[i]*0.55+14; a[i+1]=a[i+1]*0.52+12; a[i+2]=a[i+2]*0.55+18; });
      for(let ty=0;ty<c.height;ty+=32)for(let tx=0;tx<c.width;tx+=32){ b.save(); b.translate(tx+16,ty+16); b.rotate(Math.floor(hsh(tx,ty,1)*4)*Math.PI/2); b.drawImage(gras,-16,-16); b.restore(); }
      for(let i=0;i<620;i++)glut(b,hsh(i,1,21)*c.width,hsh(i,2,21)*c.height,20+hsh(i,3,21)*70,20+hsh(i,4,21)*40,hsh(i,5,21)>0.55?"170,160,60":"14,28,22",0.3);
      const fleck=(tex,teile,saum)=>{
        const m=mwbCanvas(c.width,c.height), q=m.getContext("2d");
        teile.forEach(([cx,cy,rx,ry],n)=>{ for(let i=0;i<110;i++){ const a=hsh(i,n,31)*6.29, r=Math.sqrt(hsh(i,n,32)); q.beginPath(); q.arc(X(cx+Math.cos(a)*r*rx),Y(cy+Math.sin(a)*r*ry),5+hsh(i,n,33)*12,0,7); q.fill(); }
          for(let i=0;i<180;i++){ const a=hsh(i,n,34)*6.29, r=0.9+hsh(i,n,35)*0.42; q.fillRect(X(cx+Math.cos(a)*r*rx),Y(cy+Math.sin(a)*r*ry),3,3); } });
        if(saum){ const m2=mwbCanvas(c.width,c.height), v=m2.getContext("2d"); v.drawImage(m,0,0); v.globalCompositeOperation="source-in"; v.fillStyle=saum; v.fillRect(0,0,c.width,c.height); b.drawImage(m2,2,2); b.drawImage(m2,-2,-1); }
        q.globalCompositeOperation="source-in"; q.fillStyle=q.createPattern(tex,"repeat"); q.fillRect(0,0,c.width,c.height); b.drawImage(m,0,0);
      };
      fleck(erde,[[2,1.4,3.4,1.6],[6.5,1.2,4,1.7],[11,1.5,3.6,1.8],[14,0.5,2.2,2],[4.5,7,2.6,2],[-1,5,2.8,1.8],[14.5,3.6,2.6,1.8],[-4,2.5,2,1.6]],"rgba(36,36,18,.55)");
      fleck(pfl,[[7.2,2.6,1.1,1.0],[6.6,4.2,1.0,1.0],[6.0,5.6,0.9,0.9],[7.6,8.6,1.1,1.1],[8.4,10.4,1.0,1.1],[9.4,12.4,1.1,1.2],[10.4,14.4,1.2,1.3],[11.6,16.8,1.4,1.5]],"rgba(30,26,22,.6)");
      for(let i=0;i<3000;i++){ const x=hsh(i,1,41)*c.width, y=hsh(i,2,41)*c.height, art=hsh(i,3,41); b.fillStyle=art<0.6?"#3c5a2c":art<0.9?"#6f8236":art<0.95?"#c9b45a":"#b9b2a0"; b.fillRect(Math.floor(x),Math.floor(y),art<0.9?1:2,art<0.9?3:2); }
      const gr=b.createLinearGradient(0,Y(0.5),0,Y(2.6)); gr.addColorStop(0,"rgba(12,10,28,.6)"); gr.addColorStop(1,"rgba(12,10,28,0)"); b.fillStyle=gr; b.fillRect(X(-1),Y(0),15.4*s,3*s);
      const o=mwbP(x0,y0,0);
      g.save(); g.beginPath(); g.rect(-W0.OX,HOR,W0.WB,W0.HB); g.clip();
      g.save(); g.transform(W0.KX/s,W0.KX/2/s,-W0.KX/s,W0.KX/2/s,o[0],o[1]); g.drawImage(c,0,0); g.restore();
      const gr2=g.createLinearGradient(0,HOR,0,HOR+170); gr2.addColorStop(0,"rgba(120,74,110,.92)"); gr2.addColorStop(1,"rgba(120,74,110,0)"); g.fillStyle=gr2; g.fillRect(-W0.OX,HOR,W0.WB,170);
      g.fillStyle="rgba(255,150,80,.07)"; g.fillRect(-W0.OX,HOR,W0.WB,W0.HB); g.restore();
    }
    for(let i=0;i<300;i++){ const x=hsh(i,1,71)*2300-1150, y=HOR+4+hsh(i,2,71)*26-10, im=mwbBild(["b1","b2","b3"][i%3]), f=0.55+hsh(i,3,71)*0.4; g.filter="brightness(.42) saturate(.6)"; g.drawImage(im,x,y-im.height*f,im.width*f,im.height*f); g.filter="none"; }
    { const B=[[-8,-6],[-10,-2],[-11.5,3],[-6,-9],[3,-13],[8,-12],[12,-10],[16.5,-9],[18,-5],[20,-1],[21,3],[-13,7],[-9,-4],[15,-12],[19,-8],[-3,-12],[23,0],[-14,1],[22,7],[-16,9],[25,4],[24,-5],[-18,4]];
      B.sort((a,b)=>a[0]+a[1]-b[0]-b[1]).forEach(([x,y],i)=>{ const im=mwbBild(["b1","b2","b3"][i%3]), f=1.5+hsh(i,1,72)*0.8, p=mwbP(x,y,0); g.save(); glut(g,p[0],p[1],16*f,7*f,"10,8,20",0.45); g.filter="brightness(.78) saturate(.8)"; g.drawImage(im,Math.round(p[0]-im.width*f/2),Math.round(p[1]-im.height*f+3),Math.round(im.width*f),Math.round(im.height*f)); g.restore(); }); }
    // Mauer
    const zinne=(gg,x0,x1,y0,y1,z0,z1)=>mwbQuader(gg,x0,x1,y0,y1,z0,z1,stein,{oben:"rgba(255,224,170,.45)"});
    mwbFlaeche(g,wand,[0,0,12],[1,0,0],[0,0,-1],14,12,{s:28,mal:(c,ww,hh)=>{ const gr=c.createLinearGradient(0,0,0,hh); gr.addColorStop(0,"rgba(255,176,100,.20)"); gr.addColorStop(0.45,"rgba(255,160,110,.05)"); gr.addColorStop(1,"rgba(20,16,50,.34)"); c.fillStyle=gr; c.fillRect(0,0,ww,hh); const gl=c.createLinearGradient(0,0,ww,0); gl.addColorStop(0,"rgba(20,14,44,.18)"); gl.addColorStop(0.35,"rgba(20,14,44,0)"); gl.addColorStop(1,"rgba(255,190,120,.10)"); c.fillStyle=gl; c.fillRect(0,0,ww,hh); }});
    mwbFlaeche(g,stein,[14,0,12],[0,-1,0],[0,0,-1],3,12,{s:28,farbe:"rgba(16,12,42,.56)"});
    mwbFlaeche(g,stein,[0,-3,12],[1,0,0],[0,1,0],14,3,{s:28,farbe:"rgba(255,206,150,.22)",mal:(c,ww,hh)=>{ const gr=c.createLinearGradient(0,0,0,hh*0.4); gr.addColorStop(0,"rgba(16,10,30,.55)"); gr.addColorStop(1,"rgba(16,10,30,0)"); c.fillStyle=gr; c.fillRect(0,0,ww,hh); }});
    mwbVieleck(g,[[14,0,0],[14,0,12]],null,"rgba(255,214,160,.55)",2);
    mwbQuader(g,0,14,-3,-2.7,12,12.45,stein,{});
    for(let x=0.2;x<13.6;x+=1.5)zinne(g,x,x+0.8,-3,-2.7,12.45,13.0);
    mwbFlaeche(g,null,[0,0,11.55],[1,0,0],[0,0,-1],14,0.35,{farbe:"rgba(14,10,30,.45)"});
    for(let x=0.4;x<13.8;x+=0.95)mwbQuader(g,x,x+0.34,0,0.3,11.5,11.85,stein,{});
    mwbQuader(g,0,14.12,0,0.34,11.85,12.05,stein,{});
    for(const [x,z] of [[1.6,6.1],[11.9,2.3],[12.3,9.4],[13.0,5.6]]){ mwbVieleck(g,[[x,0,z],[x+0.28,0,z],[x+0.28,0,z+1.0],[x+0.14,0,z+1.2],[x,0,z+1.0]],"#120b12","#d9b98a",1); zinne(g,x-0.12,x+0.4,0,0.16,z-0.2,z); }
    for(let i=0;i<190;i++){ const x=2.7+hsh(i,1,62)*9.9, z=1.4+hsh(i,2,62)*9.8, p=mwbP(x,0.06,z); g.fillStyle="rgba(10,6,16,.6)"; g.fillRect(p[0]|0,(p[1]|0)+2,5,2); g.fillStyle=hsh(i,3,62)>0.5?"#c9b49a":"#a8977f"; g.fillRect(p[0]|0,p[1]|0,5,2); g.fillStyle="#ecdcb8"; g.fillRect(p[0]|0,p[1]|0,3,1); }
    mwbFlaeche(g,stein,[0,0,1.3],[1,0,0],[0,0.5,-0.867],14,1.5,{s:28,ox:11,oy:40,farbe:"rgba(255,200,140,.16)"});
    mwbVieleck(g,[[14,0,1.3],[14,0.75,0],[14,0,0]],"#2a2230","#140e18",1);
    mwbVieleck(g,[[0,0,1.3],[14,0,1.3]],null,"rgba(255,226,170,.6)",2); mwbVieleck(g,[[0,0.75,0],[14,0.75,0]],null,"rgba(12,8,16,.8)",2);
    for(const [x0,x1,tief,hoch] of [[13.0,14.05,0.85,8.6]]){
      mwbVieleck(g,[[x1,0,0],[x1+0.35,0,0],[x1+0.35,0,hoch-0.4],[x1,0,hoch+0.7]],"rgba(10,6,22,.38)");
      mwbQuader(g,x0-0.12,x1+0.12,0,tief+0.14,0,1.0,stein,{}); mwbQuader(g,x0,x1,0,tief,1.0,hoch,stein,{});
      mwbFlaeche(g,stein,[x0,0,hoch+0.9],[1,0,0],[0,tief/Math.hypot(tief,0.9),-0.9/Math.hypot(tief,0.9)],x1-x0,Math.hypot(tief,0.9),{s:28,farbe:"rgba(255,224,170,.42)"});
      mwbVieleck(g,[[x1,0,hoch+0.9],[x1,tief,hoch],[x1,0,hoch]],"#3a3040","#140e18",1);
    }
    // Rundturm links
    { const cx=-1.3, cy=-1.1, r=1.9, z=14.2, c=mwbP(cx,cy,0), rx=r*W0.KX*Math.SQRT2;
      glut(g,c[0]+8,c[1]+6,rx*1.5,rx*0.8,"10,8,24",0.55);
      mwbZylinder(g,cx,cy,r+0.22,0,1.1,stein); mwbZylinder(g,cx,cy,r,1.0,z,stein); mwbZylinder(g,cx,cy,r+0.22,z-0.7,z,stein);
      for(const [wi,hz] of [[0.35,4.2],[-0.2,7.6],[0.45,10.8]]){ const x=c[0]+Math.sin(wi)*rx, y=c[1]+Math.cos(wi)*rx/2-hz*W0.PPM; g.fillStyle="#d9b98a"; g.fillRect(x-4,y-21,8,24); g.fillStyle="#130c14"; g.fillRect(x-2,y-19,5,20); g.fillStyle="#ffb45c"; g.fillRect(x-1,y-12,2,6); }
      const top=c[1]-z*W0.PPM, R=(r+0.22)*W0.KX*Math.SQRT2;
      g.fillStyle="#a89880"; g.beginPath(); g.ellipse(c[0],top,R,R/2,0,0,7); g.fill(); g.fillStyle="rgba(40,28,40,.45)"; g.beginPath(); g.ellipse(c[0],top,R-7,R/2-4,0,0,7); g.fill(); }
    // SIEGERSTEG rechts neben der Mauer (hier stehen die Angekommenen): Holzsteg auf Stuetzen
    for(const x of [16.4,19.4,22.4]){ mwbQuader(g,x,x+0.3,-1.1,-0.8,0,11.7,holz,{}); mwbLinie(g,mwbP(x,-0.9,9.6),mwbP(x+1.2,-0.9,11.7),"#3a2414",4); }
    mwbQuader(g,14,23.6,-1.9,0.15,11.65,12,holz,{oben:"rgba(255,224,170,.3)"});
    for(let x=14.4;x<23.6;x+=1.15)mwbLinie(g,mwbP(x,0.15,12),mwbP(x,0.15,12.55),"#3a2414",3);
    mwbLinie(g,mwbP(14.4,0.15,12.55),mwbP(23.4,0.15,12.55),"#8a5a30",3);
    // vordere Zinnen als eigene Ebene (die Verteidiger stehen dahinter)
    const zinnen=mwbCanvas(W0.WB,W0.HB), zg=zinnen.getContext("2d"); zg.translate(W0.OX,W0.OY);
    mwbQuader(zg,0,14,-0.34,0.02,12,12.32,stein,{});
    for(let x=0.55;x<13.5;x+=1.9)zinne(zg,x,x+0.72,-0.34,0.02,12.32,12.9);
    return {hinten,zinnen,stein,stein1,holz,stand,karte,waffen:mwbWaffenBauen()};
  }

  // ---------------- die fuenf Waffen als eigene Pixelbilder ----------------
  // Gross, kantig, mit dunklem Umriss: man muss sie auf einen Blick unterscheiden (Stein grau, Kessel schwarz mit goldenem Oel,
  // Fass braun mit Eisenreifen, Bienenkorb gelb mit Bienen, Balken ein langer Stamm).
  const MWB_WAFFEN=Object.freeze({stein:{n:"Stein",s:2.0},oel:{n:"Öl",s:2.0},fass:{n:"Fass",s:2.0},bienen:{n:"Bienenkorb",s:2.0},balken:{n:"Balken",s:2.0}});
  function mwbWaffenBauen(){
    const bau=(w,h,mal)=>{
      const c=mwbCanvas(w+2,h+2), q=c.getContext("2d"), roh=mwbCanvas(w,h), r=roh.getContext("2d");
      mal((x,y,bw,bh,f)=>{ r.fillStyle=f; r.fillRect(x,y,bw,bh); });
      const um=mwbPixel(mwbKopie(roh),(a,i)=>{ a[i]=18; a[i+1]=10; a[i+2]=14; a[i+3]=255; });
      q.imageSmoothingEnabled=false; for(const [dx,dy] of [[0,1],[2,1],[1,0],[1,2]])q.drawImage(um,dx,dy); q.drawImage(roh,1,1); return c;
    };
    return {
      stein:bau(15,13,(R)=>{ R(4,0,7,1,"#b9b3ac"); R(2,1,11,2,"#b9b3ac"); R(1,3,13,3,"#9a948f"); R(0,6,15,4,"#837e7b"); R(1,10,13,2,"#6a6566"); R(3,12,9,1,"#545053");
        R(4,2,4,2,"#dcd6cc"); R(2,5,3,2,"#c5bfb6"); R(9,4,1,4,"#4d494c"); R(10,7,3,1,"#4d494c"); R(6,9,2,1,"#4d494c"); }),
      oel:bau(18,15,(R)=>{ R(1,2,16,2,"#5a5660"); R(2,4,14,7,"#34313a"); R(3,11,12,2,"#2a2830"); R(5,13,8,1,"#201e26"); R(4,14,2,1,"#4a4750"); R(12,14,2,1,"#4a4750");
        R(3,5,2,5,"#6a6673"); R(0,5,2,3,"#8a8690"); R(16,5,2,3,"#8a8690"); R(3,0,12,3,"#f0a818"); R(5,0,6,1,"#ffe27a"); R(7,3,3,6,"#e8960c"); R(8,9,2,3,"#f7b52a"); R(8,3,1,4,"#ffe27a"); }),
      fass:bau(14,18,(R)=>{ R(3,0,8,1,"#c8925a"); R(2,1,10,2,"#a86c3a"); R(1,3,12,12,"#935a2e"); R(2,15,10,2,"#7a4824"); R(3,17,8,1,"#643a1c");
        R(3,1,2,16,"#b87a42"); R(7,3,1,12,"#6e3f1d"); R(10,3,1,12,"#6e3f1d"); R(1,4,12,2,"#4a4a55"); R(1,12,12,2,"#4a4a55"); R(2,4,3,1,"#c8ced8"); R(2,12,3,1,"#c8ced8"); }),
      bienen:bau(17,16,(R)=>{ R(6,0,5,2,"#e8c058"); R(4,2,9,2,"#d9a83a"); R(3,4,11,3,"#efc654"); R(2,7,13,3,"#d69f30"); R(1,10,15,3,"#eabc48"); R(2,13,13,2,"#b9861f");
        R(4,3,9,1,"#8a5e14"); R(3,6,11,1,"#8a5e14"); R(2,9,13,1,"#8a5e14"); R(1,12,15,1,"#8a5e14"); R(7,10,3,4,"#2a1808");
        for(const [x,y] of [[0,2],[14,0],[15,7],[0,13]]){ R(x,y,2,2,"#1a1206"); R(x+1,y,1,2,"#ffd21a"); R(x,y-1,1,1,"#e8f4ff"); } }),
      balken:bau(44,11,(R)=>{ R(2,1,40,9,"#8a5a30"); R(2,1,40,2,"#b07a44"); R(2,8,40,2,"#5e3a1c"); for(let x=5;x<40;x+=7){ R(x,3,4,1,"#6a4222"); R(x+2,6,3,1,"#6a4222"); }
        R(0,1,4,9,"#c99a60"); R(1,3,2,5,"#8a5a30"); R(40,1,4,9,"#c99a60"); R(41,3,2,5,"#8a5a30"); R(9,0,3,11,"#4a4a55"); R(32,0,3,11,"#4a4a55"); R(9,1,3,1,"#c8ced8"); R(32,1,3,1,"#c8ced8"); }),
    };
  }
  // Waffe an Weltpunkt p, Faktor f auf die Grundgroesse
  function mwbWaffe(g,T,art,x,y,f,dreh){
    const im=T.waffen[art]; if(!im)return; const s=(MWB_WAFFEN[art].s)*(f||1);
    g.save(); g.imageSmoothingEnabled=false; g.translate(Math.round(x),Math.round(y)); if(dreh)g.rotate(dreh); g.drawImage(im,-im.width*s/2,-im.height*s/2,im.width*s,im.height*s); g.restore();
  }

  // ---------------- Figuren ----------------
  const mwbSil=new WeakMap();
  function mwbSilhouette(im,farbe){
    let m=mwbSil.get(im); if(!m){ m=new Map(); mwbSil.set(im,m); }
    let c=m.get(farbe);
    if(!c){ c=mwbCanvas(im.naturalWidth,im.naturalHeight); const q=c.getContext("2d"); q.drawImage(im,0,0); q.globalCompositeOperation="source-in"; q.fillStyle=farbe; q.fillRect(0,0,c.width,c.height); m.set(farbe,c); }
    return c;
  }
  // o={art:"walk"|"angriff"|"treffer"|null, dir:"north-east"..., frame, rot, spiegel, alpha, streck, saum}
  function mwbFigur(g,k,x,y,o){
    const u=k.u||k, z=pixelFigurBereit(u.n), FIG=o.hoch||MWB.FIG;
    g.save(); g.translate(Math.round(x),Math.round(y));
    if(o.rot){ g.translate(0,-26); g.rotate(o.rot); g.translate(0,26); }
    if(o.alpha!=null)g.globalAlpha*=o.alpha;
    let pb=null, dir=o.dir||"south", spiegel=!!o.spiegel;
    if(z){
      // Westen = Osten gespiegelt
      const west={"south-west":"south-east","north-west":"north-east",west:"east"}[dir];
      if(west){ if(o.art||!(z.fig.r.includes(dir))){ dir=west; spiegel=!spiegel; } }
      const basis=dir.startsWith("north")?"north":dir.startsWith("south")?"south":"east";
      if(o.art){ for(const d of [dir,basis]){ const def=z.fig.a&&z.fig.a[o.art]&&z.fig.a[o.art][d]; if(def){ pb=canyonPoseBild(z,o.art+"-"+d); if(pb&&pb.n>1)break; pb=null; } } }
      if(!pb)pb=canyonPoseBild(z,dir);
    }
    if(pb){
      const grund=pixelGrundBild(z), m=pb.e.mass, gm=grund.mass;
      const sk=Math.min(FIG/Math.max(1,gm.hoehe), FIG*1.2/Math.max(1,gm.breite));
      const f=pb.n>1?((((o.frame||0)|0)%pb.n)+pb.n)%pb.n:0;
      if(spiegel)g.scale(-1,1);
      if(o.streck)g.scale(2-o.streck,o.streck);
      const bild=(im,dx,dy,c)=>{ try{ g.drawImage(c||im,f*m.fw,0,m.fw,m.fh,-m.mitteX*sk+dx,-m.unten*sk+dy,m.fw*sk,m.fh*sk); }catch(e){} };
      g.imageSmoothingEnabled=false;
      if(o.silhouette)bild(pb.e.im,0,0,mwbSilhouette(pb.e.im,o.silhouette));
      else {
        if(o.saum){ const s=mwbSilhouette(pb.e.im,o.saum); for(const [dx,dy] of [[1.5,0],[-1.5,0],[0,-1.5],[0,1.5]])bild(pb.e.im,dx,dy,s); }
        bild(pb.e.im,0,0);
      }
    } else {
      // Spieler ohne PixelLab-Figur: der Baukasten
      try{ g.scale(.9,.9); zeichneSprite(g,{n:u.n,id:u.id,vx:0,vy:-4,side:u.seite,hp:1,max:1},0,-24); }catch(e){}
    }
    g.restore();
  }

  // ---------------- Ereignisse ----------------
  const MWB_DAUER={rat:1.3,wurf:2.4,treffer:1.0,vorbei:0.9,warnung:1.0,ausweichen:1.0,schild:1.2,zurueck:1.2,zurueck_treffer:1.4,raeuberleiter:1.4,
    leiter:1.8,halt:2.0,abriss:2.2,sturz:1.8,kappen:2.8,kappen_rot:3.0,verletzt:2.4,zug:1.6,rast:1.6,oben:1.8,durchgang:2.5,ende:2.0};
  const MWB_PRIO={rat:1,wurf:2,treffer:3,vorbei:1,warnung:1,ausweichen:1,schild:3,zurueck:4,zurueck_treffer:4,raeuberleiter:4,leiter:2,
    halt:5,abriss:5,sturz:5,kappen:6,kappen_rot:6,verletzt:6,zug:1,rast:1,oben:4,durchgang:0,ende:0};
  const mwbKletterer=(id)=>MS.A.get(id)||null;
  const mwbName=(id)=>{ const k=mwbKletterer(id); return k?k.u.n:""; };
  function mwbSatz(e){
    const a=mwbName(e.a), z=mwbName(e.z);
    const ding={stein:"einem Stein",oel:"dem Öl",fass:"dem Fass",bienen:"den Bienen",balken:"dem Balken"}[e.waffe]||"einem Stein";
    switch(e.art){
      case "durchgang": return hudSeitenName(e.seite)+" hängt an einem Seil an der Mauer. "+hudSeitenName(1-e.seite)+" steht oben.";
      case "rat": { const womit={stein:"ein Stein",oel:"das Öl",fass:"das Fass",bienen:"der Bienenkorb",balken:"der Balken"}[e.waffe];
        return a+(e.b>=0?" und "+mwbName(e.b):"")+(e.grund?" sehen: "+z+" "+e.grund+". ":": ")+(e.b>=0?"Zu zweit: ":"")+womit+" auf "+z+"!"; }
      case "wurf": return e.waffe==="oel"?a+" und "+mwbName(e.b)+" kippen das Öl auf "+z+".":e.waffe==="balken"?a+" und "+mwbName(e.b)+" wuchten den Balken auf "+z+".":
        e.waffe==="fass"?a+" rollt das Fass auf "+z+".":e.waffe==="bienen"?a+" wirft den Bienenkorb auf "+z+".":a+" wirft einen Stein auf "+z+".";
      case "treffer": return e.waffe==="oel"?z+" steht im Öl und wird langsamer.":e.waffe==="bienen"?z+" hat die Bienen am Hals.":e.waffe==="fass"?"Das Fass erwischt "+z+"!":
        e.waffe==="balken"?"Der Balken drückt "+z+" nach unten!":"Treffer! "+z+" wird gebremst.";
      case "vorbei": return "Vorbei an "+z+" mit "+ding+".";
      case "warnung": return a+" ruft: Achtung, "+z+"!";
      case "schild": return a+" hält den Schild über "+z+".";
      case "zurueck": return a+" fängt den Stein und wirft zurück!";
      case "zurueck_treffer": return "Getroffen: "+z+" muss sich erst sammeln.";
      case "raeuberleiter": return "Räuberleiter: "+a+" stemmt "+z+" hoch.";
      case "ausweichen": return a+" weicht zur Seite aus.";
      case "leiter": return a+" stößt "+z+" von der Leiter zurück.";
      case "halt": return a+" hält "+z+".";
      case "abriss": return a+" reißt "+z+" mit.";
      case "sturz": return a+" stürzt.";
      case "verletzt": return z+" ist verletzt und bleibt sitzen.";
      case "zug": return a+" zieht "+z+" mit.";
      case "rast": return a+" rastet auf dem Absatz.";
      case "oben": return a+" ist oben!";
      case "kappen": return a+" kappt das Seil von "+z+"!";
      case "kappen_rot": return "Pfiff! "+a+" wollte das Seil kappen und sieht Rot.";
      case "ende": return "Der Durchgang ist zu Ende.";
      default: return "";
    }
  }
  // Orte, die zum Ereignis ins Bild muessen (Weltpixel). Fest aus dem Protokoll, damit die Kamera waehrenddessen still steht.
  function mwbPunkte(e){
    const P=MS_P, pts=[];
    const kletterer=(x,y)=>{ if(x==null)return; const wx=mwbWx(x); pts.push(mwbP(wx,0.4,Math.max(0,y-0.3)),mwbP(wx,0.4,y+2.3)); };
    const werfer=(x)=>{ if(x==null)return; const wx=mwbWx(x); pts.push(mwbP(wx,-0.6,P.hoehe+0.2),mwbP(wx,-0.6,P.hoehe+2.8)); };
    switch(e.art){
      case "raeuberleiter": kletterer(e.ax,e.ay); kletterer(e.zx,e.zy+(e.hub||0)); break;
      case "schild": kletterer(e.ax,e.ay); kletterer(e.zx,e.zy); break;
      case "zurueck": case "zurueck_treffer": kletterer(e.ax,e.ay); werfer(e.zx); break;
      case "leiter": werfer(mwbKletterer(e.z).spur); kletterer(e.zx,e.zy); break;
      case "halt": kletterer(e.ax,e.ay); kletterer(e.zx,e.zy); kletterer(e.zx,msAbsatzUnter(e.zy)); break;
      case "abriss": kletterer(e.ax,e.ay); kletterer(e.zx,e.zy); kletterer(e.ax,msAbsatzUnter(e.ay)); kletterer(e.zx,msAbsatzUnter(e.zy)); break;
      case "sturz": kletterer(e.ax,e.ay); kletterer(e.ax,msAbsatzUnter(e.ay)); break;
      case "kappen": case "kappen_rot": werfer(MS.laufend.haken.x); kletterer(e.zx,e.zy); kletterer(e.zx,msAbsatzUnter(e.zy)); pts.push(mwbP(mwbWx(MS.laufend.haken.x),0.3,P.hoehe));
        if(e.art==="kappen_rot")pts.push(mwbP(-1.0,-0.9,18.2),mwbP(1.0,-0.9,14.2)); break;
      case "verletzt": kletterer(e.zx,e.zy); if(e.a!==e.z)werfer(e.ax); break;
      case "oben": kletterer(e.ax,e.ay); pts.push(mwbP(mwbWx(e.ax)+1.2,0,14.6),mwbP(mwbWx(e.ax)-1.2,0,14.6)); break;
    }
    return pts;
  }
  function mwbEreignisseLesen(){
    const S=mwbZustand();
    while(S.gelesen<MS.protokoll.length){
      const e=MS.protokoll[S.gelesen++];
      // Grund der Ueberlegung: nur was am Ziel JETZT wirklich zu sehen ist
      let ev=e;
      if(e.art==="rat"){ const z=mwbKletterer(e.z); ev=Object.assign({},e,{grund:z&&z.rast>0?"rastet":z&&z.pause>0.4?"hängt":z&&z.y>=MS_P.absaetze[1]?"ist fast oben":null}); }
      S.ereignisse.push({e:ev, t:e.t, ende:e.t+(MWB_DAUER[e.art]||1), prio:MWB_PRIO[e.art]||0, pts:mwbPunkte(e)});
    }
  }
  const mwbAktiv=(ab)=>mwbZustand().ereignisse.filter(x=>x.e.phase===MS.pi+1&&rennT>=x.t-1e-6&&rennT<x.ende&&(ab==null||x.prio>=ab));
  const mwbLetztes=(art,dauer,test)=>{ const L=mwbZustand().ereignisse; for(let i=L.length-1;i>=0;i--){ const x=L[i]; if(rennT-x.t>dauer)break; if(x.e.art===art&&x.e.phase===MS.pi+1&&(!test||test(x.e)))return x.e; } return null; };

  // ---------------- Kamera ----------------
  // Das Standard-HUD (Score-Bug oben, Bedienleiste unten) liegt ueber der Leinwand: Kamera und Schilder halten Abstand dazu.
  function mwbHudMasse(){
    let s=1; try{ const v=parseFloat(getComputedStyle(cv).getPropertyValue("--hud-skala")); if(v>0.3&&v<2)s=v; }catch(e){}
    let leiste=0, oben=0, kl=8, kr=8;
    try{ const cb=cv.getBoundingClientRect();
      if(cb.height&&cb.width&&cv.parentElement){
        const fy=H/cb.height, fx=W/cb.width, mass=(sel)=>{ const e=document.querySelector(sel); if(!e||e.hidden)return null; const r=e.getBoundingClientRect(); return r.width&&r.height&&r.bottom>cb.top&&r.top<cb.bottom?r:null; };
        for(const k of cv.parentElement.querySelectorAll(":scope > .ctrl")){ const kb=k.getBoundingClientRect(); if(kb.height&&kb.top>cb.top+cb.height*0.5&&kb.top<cb.bottom)leiste=Math.max(leiste,(cb.bottom-kb.top)*fy); }
        for(const sel of done?["#bbug",".oly-hud-erlebnis .hud.sb","#esieger"]:["#bbug",".oly-hud-erlebnis .hud.sb"]){ const b=mass(sel); if(b&&b.top<cb.top+cb.height*0.4)oben=Math.max(oben,(b.bottom-cb.top)*fy); }
        const l=mass(".oly-hud-erlebnis .kol.l"), r=mass(".oly-hud-erlebnis .kol.r");   // Spielerkarten links und rechts
        if(l)kl=Math.max(kl,(l.right-cb.left)*fx+4); if(r)kr=Math.max(kr,(cb.right-r.left)*fx+4);
      }
    }catch(e){}
    return {s, leiste, kl, kr, oben:Math.round(Math.max(oben+4,10*s)), unten:Math.round(Math.max(14*s,leiste+32*s))}   // unter dem Bild: Knopfleiste UND Ereignissatz;
  }
  function mwbRahmen(pts,M,minW,minH,zMax){
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const p of pts){ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); }
    const l=M.kl+6, r=W-M.kr-6, t=M.oben, b=H-M.unten;
    const bw=Math.max(x1-x0+12,minW), bh=Math.max(y1-y0+6,minH);
    const z=Math.max(W/(MWB.WB-20),mwbKl(Math.min((r-l)/bw,(b-t)/bh),0.45,zMax));   // nie ueber den Rand der gemalten Welt hinaus
    return {x:mwbKl((x0+x1)/2-((l+r)/2-W/2)/z,-MWB.OX+W/2/z,MWB.WB-MWB.OX-W/2/z), y:(y0+y1)/2-((t+b)/2-H/2)/z, z, pts};
  }
  // Ein Verteidiger als Bildpunkte (Weltpixel)
  const mwbMannV=(x,pts)=>{ pts.push(mwbP(x-0.6,-0.7,MS_P.hoehe),mwbP(x+0.6,-0.7,MS_P.hoehe),mwbP(x,-0.7,MS_P.hoehe+MWB.FIG/MWB.PPM+0.2)); return pts; };   // Kopf plus Schild
  // Alle Kletterer des Durchgangs (Kopf bis Kuerzel unter den Fuessen): gehoeren in JEDEN Ausschnitt, ueber den Ereignissatz
  const mwbKletterPunkte=(pts)=>{ for(const k of MS.phasen[MS.pi].kletterer){ const o=mwbOrt(k), p=mwbP(o.x,o.y,o.z); pts.push([p[0]-18,p[1]+26],[p[0]+18,p[1]+26],[p[0],p[1]-MWB.FIG]); } return pts; };
  // Wer gerade ueberlegt oder wirft (bei zweien beide), gehoert mit Kopf und Schild ebenso in jeden Ausschnitt
  function mwbWerferPunkte(pts){
    const ph=MS.phasen[MS.pi], dran=new Set();
    for(const v of ph.verteidiger)if(v.plan&&v.plan.waffe){ dran.add(v); if(v.plan.partner)dran.add(v.plan.partner); }
    for(const w of MS.laufend.wuerfe){ dran.add(w.von); if(w.partner)dran.add(w.partner); }
    for(const v of dran)if(!v.rot){ const q=mwbWerferX(v), y=-0.72+(q.dy||0); mwbMannV(q.x,pts); pts.push(mwbP(q.x,y,MS_P.hoehe+6.1)); }
    return pts;
  }
  const mwbDrin=(h,pts,M)=>pts.every(p=>{ const x=(p[0]-h.x)*h.z+W/2, y=(p[1]-h.y)*h.z+H/2; return x>=M.kl&&x<=W-M.kr&&y>=M.oben-2&&y<=H-M.unten+2; });
  // STANDARD: Seilschaft UND Verteidiger darueber in einem Bild, so nah wie es geht (jeder Kletterer mit seiner Hoehe in 1-m-Stufen); neu
  // gerahmt wird nur, wenn jemand aus dem Bild waechst oder deutlich naeher ginge -- so bleibt die Kamera ruhig.
  function mwbStandard(M){
    const S=mwbZustand(), ph=MS.phasen[MS.pi], P=MS_P;
    const unten=ph.kletterer.filter(k=>msAktiv(k)), wer=unten.length?unten:ph.kletterer;
    const pts=[];
    for(const k of wer)if(k.oben==null){ const x=mwbWx(k.spur), z=Math.max(0,Math.floor(k.y))-0.2; pts.push(mwbP(x-0.5,0.4,z),mwbP(x+0.5,0.4,z),mwbP(x,0.4,z+MWB.FIG/MWB.PPM)); }   // wer oben ist, steht bei den Verteidigern; der Siegersteg darf hinaus
    for(const k of ph.kletterer)if(k.oben!=null&&mwbAnker(k))pts.push(mwbP(mwbWx(k.spur),0.04,P.hoehe+0.3+MWB.FIG/MWB.PPM*0.9));   // wer oben als Anker kniet, bleibt ganz im Bild
    mwbKletterPunkte(pts);
    const ziele=mwbWerferZiele(ph);
    for(const v of ph.verteidiger)if(!v.rot){ const q=ziele.get(v); if(q)mwbMannV(Math.round(q.x),pts); mwbMannV(mwbWerferX(v).x,pts); }
    // die Mauer von Turm (links) bis Glocke (rechts) mittig ins freie Feld zwischen den Spielerkarten
    const ym=pts.reduce((a,p)=>a+p[1],0)/pts.length; pts.push([-70,ym],[345,ym]);
    const soll=mwbRahmen(pts,M,300,200,2.1), h=S.std;
    soll.z=Math.max(W/(MWB.WB-20),Math.floor(soll.z/0.06)*0.06);   // Zoom in ruhigen Stufen
    if(!h||h.pi!==MS.pi||!mwbDrin(h,pts,M)||h.z<soll.z-0.14)S.std={x:soll.x,y:soll.y,z:soll.z,pi:MS.pi,pts};
    S.std.pts=pts;
    return S.std;
  }
  // NAHAUFNAHMEN: nur die wichtigen Momente, kurz; dazwischen immer der Standardausschnitt (bis 81 Wuerfe je Spiel werden NICHT einzeln
  // inszeniert). [Dauer, Rang]: Rang 3 (Abriss, Kappen, Sturz, Verletzung) darf sofort, Rang 2 nach 3,5 s Ruhe, Rang 1 nach 6 s Ruhe.
  const MWB_NAH=Object.freeze({abriss:[2.0,3],kappen:[2.2,3],kappen_rot:[3.0,3],verletzt:[1.8,3],sturz:[1.5,3],halt:[1.7,2],zurueck_treffer:[1.2,2],
    zurueck:[1.3,1],raeuberleiter:[1.3,1],oben:[1.2,1],rat:[1.0,2]});
  // WURF ZU ZWEIT: nach den Werfern sofort Werfer UND Getroffener in einem Bild, bis das Ding angekommen ist (Ueberlegen + Flug).
  function mwbNahZiel(M,x,nah){
    const w=MS_P[x.e.waffe]||MS_P.stein, ende=x.t+MS_P.bedenken+w.flug+0.7;
    return ()=>{
      const z=mwbKletterer(x.e.z), q=mwbWerferZiele(MS.phasen[MS.pi]), pts=[];
      for(const id of [x.e.a,x.e.b]){ const v=mwbKletterer(id), o=q.get(v); if(o)mwbMannV(o.x,pts); }
      const o=mwbOrt(z); pts.push(mwbP(o.x-1.2,0.4,Math.max(0,o.z-1.2)),mwbP(o.x+1.2,0.4,o.z+MWB.FIG/MWB.PPM+0.4));
      return {pi:MS.pi,start:nah.start,bis:ende,rang:nah.rang,ev:x.e,kamera:mwbRahmen(mwbKletterPunkte(pts),M,300,200,1.75)};
    };
  }
  function mwbDrama(M){
    const S=mwbZustand(), L=S.ereignisse, ph=MS.phasen[MS.pi];
    if(S.nah&&S.nah.pi===MS.pi&&rennT>=S.nah.bis&&S.nah.dann){ S.nah=S.nah.dann(); }   // zweiter Teil: der Getroffene
    if(S.nah&&(S.nah.pi!==MS.pi||rennT>=S.nah.bis||rennT<S.nah.start)){ S.nahEnde=rennT; S.nah=null; }
    for(let i=S.nahGesehen;i<L.length;i++){
      const x=L[i], n=MWB_NAH[x.e.art]; if(!n||x.e.phase!==MS.pi+1||rennT-x.t>0.5||rennT<1.6)continue;
      if(x.e.art==="rat"&&!(x.e.b>=0))continue;   // von den Ueberlegungen nur die zu zweit (Oel, Balken)
      const rang=n[1];
      if(S.nah?!(rang>=3&&rang>S.nah.rang):rennT-S.nahEnde<(rang>=3?1:rang===2?3.5:6))continue;
      let pts=x.pts;
      if(x.e.art==="rat"){ const q=mwbWerferZiele(ph); pts=[]; for(const id of [x.e.a,x.e.b]){ const v=mwbKletterer(id), z=q.get(v); if(z)mwbMannV(z.x,pts); }
        if(pts.length)pts.push(mwbP(mwbWx(mwbKletterer(x.e.a).x),0.2,MS_P.hoehe-2.0)); }
      if(!pts.length)continue;
      pts=mwbKletterPunkte(pts.slice());
      if(x.e.art==="kappen_rot"){ const v=mwbKletterer(x.e.a); if(v)mwbMannV(mwbWerferX(v).x,pts); }
      S.nah={pi:MS.pi,start:rennT,bis:rennT+n[0],rang,ev:x.e,kamera:mwbRahmen(pts,M,280,200,1.75)};
      if(x.e.art==="rat")S.nah.dann=mwbNahZiel(M,x,S.nah);
    }
    S.nahGesehen=L.length;
    return S.nah?S.nah.kamera:null;
  }
  function mwbKamZiel(M){
    const S=mwbZustand(), ph=MS.phasen[MS.pi];
    // SCHLUSS: nah heran an den Sieger (auf dem Steg bzw. oben auf der Mauer); die Kletterer bleiben ueber dem Satz
    if(done){
      const st=msTeamstand().seiten, sieger=st[1]>st[0]?1:0, pts=mwbKletterPunkte([]);
      for(const v of ph.verteidiger)if(!v.rot&&v.u.seite===sieger)mwbMannV(mwbWerferX(v).x,pts);
      S.nah=null; S.kamArt="nah"; return mwbRahmen(pts,M,300,200,1.9);
    }
    // ganze Mauer: am Anfang, beim Tausch und am Ende eines Durchgangs
    if(rennT<1.6||mwbTausch()||(MS.pause>0&&MS.pause<=1.1)){
      S.nah=null; S.kamArt="ganz"; S.nahGesehen=S.ereignisse.length;
      return mwbRahmen([mwbP(-4.6,5.6,0),mwbP(-1.3,-1.1,17.2),mwbP(14.6,-1,13),mwbP(19.5,-1,13.5),mwbP(23.4,-1,13.5),mwbP(14.6,2,-0.4),mwbP(3,3.2,0)],M,600,380,1.6);
    }
    const drama=mwbDrama(M);
    if(drama){ S.kamArt="nah"; return drama; }
    S.kamArt="standard";
    return mwbStandard(M);
  }
  function mwbKamera(M){
    const S=mwbZustand(); let ziel=mwbKamZiel(M); const jetzt=performance.now()/1000, dt=jetzt-S.kamT; S.kamT=jetzt;
    if(!done&&!mwbTausch()){ const pflicht=mwbWerferPunkte(mwbKletterPunkte([])); if(!mwbDrin(ziel,pflicht,M))ziel=mwbRahmen(ziel.pts.concat(pflicht),M,300,200,ziel.z); }   // Wandzeit: die Kamera faehrt auch beim Seilwechsel und am Ende
    if(!S.kam||dt<0||dt>0.6||rennT<=0)S.kam={x:ziel.x,y:ziel.y,z:ziel.z};
    else if(dt>0){ const C=S.kam, k=1-Math.exp(-dt*(S.kamArt==="nah"||ziel.z<C.z?4.4:2.4));   // zurueck ins Weite zuegig, damit oben nichts hinter dem Kopf haengt
      C.x+=(ziel.x-C.x)*k; C.y+=(ziel.y-C.y)*k; C.z=C.z*Math.exp(Math.log(ziel.z/C.z)*k); }
    // auch waehrend der Fahrt und bei Stuerzen: kein Kletterer unter den Ereignissatz
    if(!mwbTausch()){ const tief=Math.max(...mwbKletterPunkte([]).map(p=>p[1])); S.kam.y=Math.max(S.kam.y,tief-(H/2-M.unten)/S.kam.z); }
    return S.kam;
  }

  // ---------------- Welt: Bauteile ----------------
  function mwbAbsatz(g,T,x0,x1,z){
    mwbVieleck(g,[[x0+0.15,0,z-0.3],[x1+0.3,0,z-0.3],[x1+0.3,0,z-1.15],[x0+0.5,0,z-0.85]],"rgba(10,6,24,.34)");
    for(let x=x0+0.2;x<x1-0.2;x+=Math.max(0.9,(x1-x0-0.55)/3))mwbQuader(g,x,x+0.22,0,0.45,z-0.62,z-0.28,T.stein,{});
    mwbQuader(g,x0,x1,0,0.75,z-0.28,z,T.stein,{oben:"rgba(255,226,176,.55)"});
    for(let i=0;i<26;i++){ const p=mwbP(x0+mwbHash(i,z*10,81)*(x1-x0),0.1+mwbHash(i,z*10,82)*0.6,z); g.fillStyle=i%3?"#5f7a3a":"#e2d2ae"; g.fillRect(p[0]|0,p[1]|0,2,1); }
  }
  // Holzleiter je Kletterlinie im Leiterband (die Rechnung kennt dort die Leiter); "leiter"-Ereignis: die Stange stoesst sie weg
  function mwbLeitern(g,ph){
    const P=MS_P, z0=P.leiter[0]-0.4, z1=P.hoehe+0.05;
    for(const k of ph.kletterer){
      const ev=mwbLetztes("leiter",1.8,e=>e.z===k.id), r=ev?mwbSeit(ev):null, kipp=r!=null?Math.sin(mwbKl(r/1.2,0,1)*Math.PI)*0.75:0;
      const wx=mwbWx(k.spur), pkt=(z,dx)=>mwbP(wx+dx,0.08+kipp*(z-z0)/(z1-z0),z);
      for(const dx of [-0.34,0.34])mwbLinie(g,pkt(z0,dx),pkt(z1,dx),"#24140a",5);
      for(let z=z0+0.25;z<z1;z+=0.42){ mwbLinie(g,pkt(z,-0.34),pkt(z,0.34),"#24140a",4); mwbLinie(g,pkt(z,-0.34),pkt(z,0.34),"#c08a50",2); }
      for(const dx of [-0.34,0.34])mwbLinie(g,pkt(z0,dx),pkt(z1,dx),"#a97442",3);
    }
  }
  function mwbOelLauf(g,vonX,zielZ,fort,alpha){
    const u=rennT, flie=Math.max(0,(MS_P.hoehe-zielZ))*fort, mitte=(d)=>vonX.x+(vonX.ziel-vonX.x)*mwbSm(d/Math.max(0.5,MS_P.hoehe-zielZ))+Math.sin(d*1.3)*0.1, breite=(d)=>0.2+Math.sin(d*2.3+1)*0.05+d*0.012;
    const band=(f0,f1,farbe)=>{ const l=[],r=[]; for(let d=0;d<=flie+1e-6;d+=0.3){ l.push([mitte(d)+breite(d)*f0,0.05,11.85-d]); r.unshift([mitte(d)+breite(d)*f1,0.05,11.85-d]); } if(l.length>1)mwbVieleck(g,l.concat(r),farbe); };
    g.save(); g.globalAlpha=alpha;
    band(-1.15,1.15,"rgba(30,16,2,.85)"); band(-0.95,0.95,"rgba(120,74,8,.92)"); band(-0.6,0.25,"rgba(196,132,18,.9)"); band(-0.45,-0.22,"rgba(255,214,110,.85)");
    for(let i=0;i<14;i++){ const d=(u*3+i*0.62)%9.6; if(d>flie)continue; const p=mwbP(mitte(d)+(mwbHash(i,1,91)-0.5)*breite(d),0.07,11.85-d); g.fillStyle="rgba(255,246,200,.95)"; g.fillRect(p[0]|0,p[1]|0,2,5); }
    const f=mwbP(mitte(flie),0.08,11.85-flie), rx=breite(flie)*30;
    g.fillStyle="#8a560a"; g.beginPath(); g.ellipse(f[0],f[1],rx,rx*0.75,0.45,0,7); g.fill(); g.fillStyle="#ffd66a"; g.fillRect(f[0]-rx*0.4,f[1]-3,4,3);
    g.restore();
  }
  // Flugbahn eines Steins: erst ueber die Zinne hinaus, dann an der Wand entlang nach unten
  function mwbBahn(a,b,r){
    const k=[b[0],0.75,a[2]-0.6];
    if(r<0.34){ const q=r/0.34; return [mwbLerp(a[0],k[0],q),mwbLerp(a[1],k[1],q),mwbLerp(a[2],k[2],q)+Math.sin(q*Math.PI)*0.45]; }
    const q=(r-0.34)/0.66; return [b[0],mwbLerp(k[1],b[1],q),mwbLerp(k[2],b[2],q*q)];
  }
  // Schatten in der Groesse der Rechnung: quer im Massstab der Seilschaft, der Balken als breiter Streifen (halbe Breite radius, Hoehe P.balken.hoch)
  function mwbSchatten(g,art,x,z,r,radius,ring){
    const p=mwbP(x,0.02,z), rx=radius*mwbSx()*MWB.KX, balken=art==="balken", ry=(balken?MS_P.balken.hoch:radius)*MWB.PPM*1.05;
    const form=(k)=>{ g.beginPath(); if(balken)g.roundRect(-rx*k,-ry*k,rx*2*k,ry*2*k,6); else g.ellipse(0,0,rx*k,ry*k,0,0,7); };
    g.save(); g.translate(p[0],p[1]); g.transform(1,0.5,0,1,0,0);
    if(!ring){ g.fillStyle="rgba(6,2,10,"+(0.24+r*0.4)+")"; form(0.55+r*0.45); g.fill(); }
    else { form(1.5-r*0.5); g.setLineDash([7,4]); g.lineDashOffset=-rennT*30; const leicht=art==="stein"; g.globalAlpha=leicht?0.55:0.9; g.strokeStyle="rgba(26,6,4,.85)"; g.lineWidth=leicht?2.5:4; g.stroke(); g.strokeStyle=Math.sin(rennT*18)>0?"#ff5a3c":"#ffd25a"; g.lineWidth=leicht?1:2; g.stroke(); g.setLineDash([]); }
    g.restore();
  }
  function mwbWurfZiel(w){ return [mwbWx(w.x),0.45,Math.min(MS_P.hoehe,w.y)+1.0]; }
  function mwbSeil(g,a,b,farbe,straff){
    const d=Math.hypot(a.x-b.x,a.z-b.z), haeng=straff?0:mwbKl((6.2-d)*0.2,0,1.0), pts=[];
    const schwing=straff?Math.sin(rennT*34)*0.035:Math.sin(rennT*2.6+a.x*1.7)*0.16*haeng;   // gespannt zittert, locker pendelt
    for(let i=0;i<=14;i++){ const r=i/14, b0=Math.sin(r*Math.PI); pts.push(mwbP(mwbLerp(a.x,b.x,r)+b0*schwing,mwbLerp(a.y,b.y,r)+b0*0.1,Math.max(0.05,mwbLerp(a.z,b.z,r)-b0*haeng))); }
    for(let i=1;i<pts.length;i++)mwbLinie(g,pts[i-1],pts[i],"#1a1008",straff?4:3);
    for(let i=1;i<pts.length;i++)mwbLinie(g,pts[i-1],pts[i],straff?"#ffe9b0":farbe,straff?2:1);
  }

  // ---------------- Lager, Publikum, Fahnen ----------------
  function mwbDing(g,im,x,y,z,f,schatten,tief){ if(!im)return; const p=mwbP(x,y,z||0); if(schatten)mwbGlut(g,p[0],p[1]-3,im.width*f*0.5,im.width*f*0.22,"12,8,20",0.55);
    g.drawImage(im,Math.round(p[0]-im.width*f/2),Math.round(p[1]+(tief||0)-im.height*f),Math.round(im.width*f),Math.round(im.height*f)); }
  function mwbLager(g,T){
    const uhr=rennT;
    const dinge=[
      [-4.0,3.6,()=>mwbDing(g,mwbBild("zelt"),-4.0,3.6,0,1.15,true,14)], [18.2,1.0,()=>mwbDing(g,mwbBild("zelt"),18.2,1.0,0,1.05,true,14)],
      [-2.8,5.6,()=>mwbDing(g,T.stand[0],-2.8,5.6,0,1.2,true)], [1.6,3.0,()=>mwbDing(g,T.stand[0],1.6,3.0,0,1.0,true)],
      [18.4,3.6,()=>mwbDing(g,T.stand[1],18.4,3.6,0,1.1,true)], [14.7,1.4,()=>mwbDing(g,T.stand[1],14.7,1.4,0,0.95,true)],
      [-4.0,6.2,()=>mwbDing(g,mwbBild("faesser"),-4.0,6.2,0,0.8,true,8)], [18.8,2.4,()=>mwbDing(g,mwbBild("kisten"),18.8,2.4,0,0.8,true,8)],
      [-1.4,8.2,()=>mwbDing(g,mwbBild("bank"),-1.4,8.2,0,0.9,true,10)],
      [4.0,7.4,()=>{ const p=mwbP(4.0,7.4,0); mwbGlut(g,p[0],p[1],80+Math.sin(uhr*11)*4,40,"255,150,60",0.34); mwbDing(g,mwbBild("feuer"),4.0,7.4,0,0.8,false,14); }],
      [-7.0,1.0,()=>mwbDing(g,mwbBild("galerie"),-7.0,1.0,0,1.2,false,8)],
      [-5.6,4.4,()=>mwbDing(g,mwbBild("volk_a"),-5.6,4.4,0,1.25,true,6)], [-7.2,6.0,()=>mwbDing(g,mwbBild("volk_b"),-7.2,6.0,0,1.2,true,6)],
      [12.9,1.4,()=>mwbDing(g,mwbBild("fackel"),12.9,1.4,0,1.0,true)], [1.0,1.6,()=>mwbDing(g,mwbBild("fackel"),1.0,1.6,0,1.0,true)],
    ];
    dinge.sort((a,b)=>a[0]+a[1]-b[0]-b[1]).forEach(d=>d[2]());
  }

  // ---------------- Zeichnen ----------------
  const mwbFarben=()=>[css("--home")||"#F2A03D", css("--away")||"#45B0C9"];
  function mwbWeltZeichnen(g,T,farbe){
    const P=MS_P, ph=MS.phasen[MS.pi], F=MS.laufend, schilder=[];
    g.drawImage(T.hinten,-MWB.OX,-MWB.OY);
    // Turm: Zinnenkranz, Schiri, Flagge
    const kranz=(halb)=>{ const c=mwbP(-1.3,-1.1,14.2), R=2.12*MWB.KX*Math.SQRT2; for(let i=0;i<12;i++){ const w=i/12*6.2832+0.26, vorn=Math.sin(w)>0; if(vorn!==!!halb)continue; const x=c[0]+Math.cos(w)*(R-5), y=c[1]+Math.sin(w)*(R/2-3), licht=Math.cos(w-2.3), hh=halb?11:15;
      g.fillStyle=licht>0.3?"#a39079":licht>-0.4?"#7d6c62":"#564a52"; g.fillRect(x-5.5,y-hh,11,hh); g.fillStyle="#d8c3a0"; g.fillRect(x-5.5,y-hh-3,11,3); } };
    const rot=mwbLetztes("kappen_rot",3.0);
    kranz(0);
    { const im=mwbBild(rot&&rennT-rot.t<1.0?"__schiri/pfiff-south":rot?"__schiri/south":"__schiri/south-east"), p=mwbP(-1.0,-0.9,14.25);
      if(im){ const h=im.naturalHeight, n=Math.max(1,Math.round(im.naturalWidth/h)), f=n>1?Math.floor(rennT*9)%n:0, s=0.82; g.drawImage(im,f*h,0,h,h,p[0]-h*s/2,p[1]-h*s*0.84,h*s,h*s); } }
    kranz(1);
    { const a=mwbP(-2.5,-1.6,14.2); mwbLinie(g,a,[a[0],a[1]-62],"#241a1c",3); for(let i=0;i<34;i+=2){ const w=Math.sin(rennT*5+i*0.25)*2.4*i/34; g.fillStyle=i%8<4?"#b8404a":"#d2545a"; g.fillRect(a[0]+2+i,a[1]-62+w,2,17-i*0.3); } }

    // ----- Vorrat: hinten auf dem Wehrgang aufgestellt, was noch da ist (F.vorrat)
    for(const [art,x0,max,dx] of [["stein",0.9,9,0],["oel",3.4,3,0.85],["fass",5.9,3,0.7],["bienen",8.2,3,0.75],["balken",10.6,3,0]]){
      const n=Math.min(max,F.vorrat[art]|0);
      for(let i=0;i<n;i++){
        const q=art==="stein"?mwbP(x0+(i%4)*0.42+Math.floor(i/4)*0.2,-2.85,13.25+Math.floor(i/4)*0.42):art==="balken"?mwbP(x0,-2.85,13.2+i*0.45):mwbP(x0+i*dx,-2.85,13.45);
        mwbWaffe(g,T,art,q[0],q[1],0.62);
      }
    }
    // ----- Verteidiger hinter den Zinnen (wer an einer Leiter oder am Haken handelt, steht vorn an der Kante, s. unten)
    const verteidiger=[], vorn=[], tausch=mwbTausch();
    for(const v of ph.verteidiger){
      const sicht=mwbWerferX(v), x=sicht.x, wurf=mwbLetztes("wurf",0.5,e=>e.a===v.id||e.b===v.id), stange=mwbLetztes("leiter",1.8,e=>e.a===v.id);
      const kap=mwbLetztes("kappen",2.8,e=>e.a===v.id)||mwbLetztes("kappen_rot",3.0,e=>e.a===v.id);
      const chef=v.plan&&v.plan.hilft, plan=done?null:v.plan&&v.plan.waffe?v.plan:chef&&chef.plan&&chef.plan.waffe?chef.plan:null;   // nach Schluss wirft keiner mehr
      const benommen=mwbLetztes("zurueck_treffer",1.6,e=>e.z===v.id);
      const hand=kap||stange, seit=hand?mwbSeit(hand):null, akt=hand||wurf, ziel=plan?plan.ziel:akt?mwbKletterer(akt.z):null;
      const zielX=ziel?mwbOrt(ziel).x:x;
      let o={dir:zielX>x+0.7?"south-east":"south-west", saum:farbe[1-ph.seite]};
      let y=-0.72, z=P.hoehe, alter=null;
      if(sicht.geht){ o.dir=mwbRichtung(sicht.geht,0); o.art="walk"; o.frame=Math.floor((tausch?tausch.t:rennT)*9); }
      else if(hand){ o.dir="south"; y=-0.3; z=P.hoehe+0.05; if(seit!=null){ o.art="angriff"; o.frame=Math.min(5,Math.floor(seit*8)+2); o.rot=kap?-0.4:0; } }
      else if(wurf){ o.art="angriff"; o.frame=Math.min(5,Math.floor((rennT-wurf.t)*12)+2); y=-0.46; }
      else if(plan){   // schaut hinunter, ueberlegt, greift zum Vorrat und zielt (P.bedenken lang)
        alter=P.bedenken-plan.rest; const dx=zielX-x; o.dir=dx>1.2?"south-east":dx<-1.2?"south-west":"south"; y=-0.46; o.rot=(dx>=0?1:-1)*0.14;
        if(alter>0.45){ o.art="angriff"; o.frame=1; }
      }
      else if(benommen){ o.rot=Math.sin(rennT*9)*0.22; }
      else if(!v.rot){ o.rot=Math.sin(rennT*1.7+v.id)*0.05; z=P.hoehe+Math.abs(Math.sin(rennT*2.1+v.id*1.3))*0.04; }
      const paar=Math.abs(sicht.dy||0)>0.02; if(paar&&!hand)y=-0.72+sicht.dy;
      const weg=(v.rot&&!kap)?0:1, q={v,x,y,z,o,weg,paar,hand,stange,kap,seit,plan,alter,chef,ziel,benommen};
      verteidiger.push(q);
      if(weg&&hand&&!sicht.geht)vorn.push(q);
    }
    // von hinten nach vorn; wer zu zweit wirft, zuletzt (beide bleiben sichtbar)
    for(const q of verteidiger.filter(q=>q.weg&&!vorn.includes(q)).sort((a,b)=>(a.paar?1:0)-(b.paar?1:0)||(a.x+a.y)-(b.x+b.y))){ const p=mwbP(q.x,q.y,q.z); mwbGlut(g,p[0],p[1],15,7,"14,8,22",0.5); mwbFigur(g,q.v,p[0],p[1],q.o); }
    g.drawImage(T.zinnen,-MWB.OX,-MWB.OY);
    // wer handelt, steht vorn an der Kante (die Kletterer davor werden danach gezeichnet und bleiben sichtbar)
    for(const q of vorn){ const p=mwbP(q.x,q.y,q.z); g.save(); g.beginPath(); g.rect(p[0]-90,p[1]-140,180,145); g.clip(); mwbGlut(g,p[0],p[1],15,7,"14,8,22",0.5); mwbFigur(g,q.v,p[0],p[1],q.o); g.restore(); }
    // Glocke am Ziel: hinter allen, die an der Kante stehen
    const laeutet=!!mwbLetztes("oben",1.8);
    { const p=mwbP(13.75,-0.2,P.hoehe+0.75), im=mwbBild("glocke"); g.fillStyle="#3a2416"; g.fillRect(p[0]-22,p[1]-44,4,44); g.fillRect(p[0]+17,p[1]-44,4,44); if(im){ g.save(); g.translate(p[0],p[1]-46); if(laeutet)g.rotate(Math.sin(rennT*17)*0.28); g.drawImage(im,-23,0); g.restore(); }
      if(laeutet)for(let i=0;i<3;i++){ const r=(rennT*1.6+i/3)%1; g.strokeStyle="rgba(255,226,130,"+(1-r)+")"; g.lineWidth=2; g.beginPath(); g.arc(p[0],p[1]-24,22+r*46,0,7); g.stroke(); } }

    const orte=ph.kletterer.map(k=>mwbOrt(k));
    const spurMax=Math.max(...ph.kletterer.map(k=>k.spur)), ax0=0.8, ax1=Math.min(12.8,mwbWx(spurMax)+1.6);
    // Geist: mittlere Hoehe der vorigen Seilschaft der Gegner zur selben Zeit
    const vor=MS.pi%2===1?mwbZustand().geist[MS.pi-1]:null;
    if(vor&&vor.length&&MS.pause<=0){
      const h=vor[Math.min(vor.length-1,Math.floor(MS.t*5))]||0, f=farbe[1-ph.seite];
      if(h>0.3){ g.save(); g.globalAlpha=0.3; mwbVieleck(g,[[ax0,0.03,h+0.16],[ax1,0.03,h+0.16],[ax1,0.03,h-0.16],[ax0,0.03,h-0.16]],f); g.restore();
        const a=mwbP(ax0,0.03,h), b=mwbP(ax1,0.03,h); for(let i=0;i<30;i++){ const r=i/30; mwbLinie(g,[mwbLerp(a[0],b[0],r),mwbLerp(a[1],b[1],r)],[mwbLerp(a[0],b[0],r+0.018),mwbLerp(a[1],b[1],r+0.018)],f,3); }
        schilder.push({x:b[0]+34,y:b[1]-4,text:"Geist "+mwbDe(h)+" m",farbe:f}); }
    }
    // Was unterwegs ist (F.wuerfe); wer zu zweit wirft, wirft aus der Mitte
    const S=mwbZustand(), wuerfe=(done?[]:F.wuerfe).map(w=>{ let st=S.wurfX.get(w); if(st==null){ st=w.partner?(mwbWerferX(w.von).x+mwbWerferX(w.partner).x)/2:mwbWerferX(w.von).x; S.wurfX.set(w,st); } return {w,start:st,r:mwbKl(1-w.rest/P[w.art].flug,0,1)}; });
    for(const q of wuerfe)if(q.w.art==="oel")mwbOelLauf(g,{x:q.start,ziel:mwbWx(q.w.x)},mwbWurfZiel(q.w)[2]-0.6,q.r,1);
    for(const art of ["treffer","vorbei"]){ const e=mwbLetztes(art,1.4,q=>q.waffe==="oel"); if(e){ const vx=mwbWerferX(mwbKletterer(e.a)).x; mwbOelLauf(g,{x:vx,ziel:mwbWx(e.wx)},e.wy+0.4,1,mwbKl((1.4-(rennT-e.t))/0.8,0,1)); } }
    const einschlag=(q)=>q.w.art!=="oel"&&msAktiv(q.w.ziel);
    for(const q of wuerfe)if(einschlag(q))mwbSchatten(g,q.w.art,mwbWx(q.w.x),mwbWurfZiel(q.w)[2],q.r,q.w.radius*0.75,false);
    // Figurenschatten auf der Mauer
    g.save(); mwbVieleck(g,[[0,0,0],[14,0,0],[14,0,P.hoehe],[0,0,P.hoehe]],null); g.clip();
    ph.kletterer.forEach((k,i)=>{ const o=orte[i]; if(k.oben!=null)return; const p=mwbP(o.x,o.y,o.z), w=4+o.y*12; mwbFigur(g,k,p[0]+w,p[1]+2+o.y*3,{dir:"north-east",silhouette:"#0c0618",alpha:0.45}); });
    g.restore();

    const leiterR=mwbLetztes("raeuberleiter",1.0), schildE=mwbLetztes("schild",1.0), zurueckE=mwbLetztes("zurueck",0.7);
    const dinge=[];
    for(const h of P.absaetze)dinge.push({rang:-2,male:()=>mwbAbsatz(g,T,ax0,ax1+0.2,h)});   // Absaetze liegen immer hinter den Kletterern (wer drueber geht, steht vorn)
    dinge.push({rang:P.leiter[0]-0.5,male:()=>mwbLeitern(g,ph)});
    // Griffe unter den Haenden
    dinge.push({rang:-1,male:()=>ph.kletterer.forEach((k,i)=>{ const o=orte[i]; const n=Math.floor(k.y/MWB.ZUG)+1; for(let j=1;j<=Math.min(n,2*P.hoehe);j++){ const p=mwbP(mwbWx(k.spur)+(j%2?0.42:-0.42),0.1,j*MWB.ZUG+1.4); if(j*MWB.ZUG+1.4>P.leiter[0]-0.4)break; g.fillStyle="#2a1f22"; g.fillRect((p[0]|0)-4,(p[1]|0)-2,9,6); g.fillStyle=j>=n-1?"#f3e2b8":"#c9b49a"; g.fillRect((p[0]|0)-3,(p[1]|0)-1,7,4); } })});
    ph.kletterer.forEach((k,i)=>{
      const o=orte[i];
      dinge.push({rang:(o.y>0.45||o.balkon||o.geht)?90+o.z+o.y*0.01:o.z+0.1,male:()=>{
        const p=mwbP(o.x,o.y,o.z), oben=k.oben!=null, sitzt=k.verletzt&&!o.faellt, rastet=k.rast>0&&!o.faellt, steht=o.z<0.05||rastet||oben||sitzt;
        if(steht&&!o.anker)mwbGlut(g,p[0],p[1],16,7,"10,6,18",0.6);
        const phase=(k.y/MWB.ZUG)%1, seite=Math.floor(k.y/MWB.ZUG)%2;
        const treffer=mwbLetztes("treffer",0.5,e=>e.z===k.id&&(e.waffe==="stein"||e.waffe==="fass"||e.waffe==="balken"));
        let opt={dir:"north-east",frame:0}, versatz=[0,0], warnt=false;
        if(o.geht)opt={dir:o.geht,art:"walk",frame:Math.floor(mwbTausch().t*9)};
        else if(sitzt)opt={dir:"south",rot:0.22};
        else if(o.faellt)opt={dir:"north-east",art:"treffer",frame:Math.floor(rennT*10),rot:Math.sin(rennT*7)*0.3};
        else if(treffer)opt={dir:"north-east",art:"treffer",frame:Math.floor((rennT-treffer.t)*14),rot:Math.sin(rennT*30)*0.12};
        else if(o.anker)opt={dir:"south",streck:0.84+Math.sin(rennT*3+k.id)*0.015};                       // kniet oben und haelt das Seil
        else if(oben)opt={dir:"south",rot:Math.sin(rennT*6+k.id)*0.1};                                    // jubelt auf dem Steg
        else if(zurueckE&&zurueckE.a===k.id)opt={dir:"north",art:"angriff",frame:Math.min(5,Math.floor((rennT-zurueckE.t)*10)+2)};
        else if(leiterR&&leiterR.a===k.id)opt={dir:"north-east",streck:0.86};                             // Raeuberleiter: geht in die Knie
        else if(!steht){
          const zieht=o.steigt&&o.zug<0.72, ruck=zieht?Math.sin(o.zug/0.72*Math.PI):0, atem=Math.sin(rennT*2.3+k.id*1.7);
          opt.rot=(seite?0.15:-0.07)*(o.steigt?mwbSm(o.zug/0.5):1)+(o.pendel||0)*0.6+atem*0.04;
          if(zieht){ opt.art="walk"; opt.frame=(seite?0:4)+Math.floor(o.zug/0.72*4); }
          opt.streck=1+ruck*0.09+(o.steigt?0:atem*0.025); versatz=[(seite?3:-3)*ruck+atem*1.3,-ruck*4];
          if(k.pause>0){ opt.rot+=Math.sin(rennT*8+k.id)*0.17; versatz[0]+=Math.sin(rennT*8+k.id)*3; }   // haengt und pendelt aus
        }
        else if(rastet){ opt.streck=0.86+Math.sin(rennT*3+k.id)*0.02; }
        if(!oben&&!sitzt&&!o.faellt&&!o.geht&&!treffer&&wuerfe.some(q=>q.w.ziel===k&&q.r>0.2)){ opt.dir="north"; opt.streck=(opt.streck||1)*0.9; opt.rot=(opt.rot||0)+Math.sin(rennT*22)*0.04; warnt=true; }
        if(k.oel>0&&!o.faellt){ mwbGlut(g,p[0],p[1]-24,26,30,"255,190,40",0.5); }
        opt.saum=farbe[ph.seite];
        if(sitzt){ g.save(); g.beginPath(); g.rect(p[0]-60,p[1]-120,120,121); g.clip(); mwbFigur(g,k,p[0],p[1]+16,opt); g.restore(); const hy=p[1]-MWB.FIG+2; g.fillStyle="#1a0604"; g.fillRect(p[0]-12,hy-22,24,22); g.fillStyle="#f4f0e6"; g.fillRect(p[0]-10,hy-20,20,18); g.fillStyle="#d8323c"; g.fillRect(p[0]-3,hy-18,6,14); g.fillRect(p[0]-7,hy-14,14,6);   // verletzt: Sanitaetsschild
          for(let j=0;j<4;j++){ const w=rennT*3+j*1.57; g.fillStyle="#ffe07a"; g.fillRect(p[0]+Math.cos(w)*19,p[1]-42+Math.sin(w)*7,5,5); } }
        else mwbFigur(g,k,p[0]+versatz[0],p[1]+versatz[1],opt);
        if(warnt){ const x=p[0]+18, y=p[1]-MWB.FIG-2+Math.sin(rennT*14)*2; g.fillStyle="#1a0604"; g.fillRect(x-6,y-14,12,26); g.fillStyle="#ffd25a"; g.fillRect(x-3,y-11,6,12); g.fillRect(x-3,y+4,6,5); }
        if(k.oel>0&&!o.faellt)for(let j=0;j<5;j++){ const f=(rennT*1.6+j/5)%1; g.fillStyle="rgba(200,140,20,"+(1-f)+")"; g.fillRect((p[0]-12+j*6)|0,(p[1]-40+f*44)|0,3,6); }
        if(k.bienen>0&&!oben&&!o.faellt)for(let j=0;j<9;j++){ const w=rennT*(5+j%3)+j*2.1, bx=(p[0]+Math.cos(w)*(16+j%4*4))|0, by=(p[1]-42+Math.sin(w*1.3)*(20+j%3*5))|0; g.fillStyle="#140e04"; g.fillRect(bx-1,by-1,6,5); g.fillStyle="#ffd21a"; g.fillRect(bx,by,4,3); g.fillStyle="#eef6ff"; g.fillRect(bx+1,by-3,2,2); }
        if(rastet&&!oben)for(let j=0;j<3;j++){ const f=(rennT*0.8+j/3)%1; g.fillStyle="rgba(220,240,255,"+(1-f)*0.9+")"; g.fillRect((p[0]+14+f*8)|0,(p[1]-46-f*14)|0,3,3); }
      }});
    });
    dinge.sort((a,b)=>a.rang-b.rang).forEach(x=>x.male());

    // ----- Seil (am Guertel) und Haken: eine Kette in Slot-Reihenfolge; wer verletzt oder abgeschnitten ist, fehlt
    const huefte=(o)=>({x:o.x+0.02,y:o.y+0.02,z:o.z+0.85});
    const haengt=(k,i)=>!orte[i].geht&&!k.ab&&!k.verletzt&&F.seil.has(k)&&(k.oben==null||orte[i].anker);
    const halt=mwbLetztes("halt",1.6)||mwbLetztes("abriss",1.6), zug=mwbLetztes("zug",1.6)||mwbLetztes("raeuberleiter",1.2);
    let hoch=null;
    ph.kletterer.forEach((a,i)=>{
      if(!haengt(a,i))return;
      if(!hoch||a.y>hoch.k.y)hoch={k:a,o:orte[i]};
      const b=ph.kletterer[i+1]; if(!b||!haengt(b,i+1))return;
      const beteiligt=(e)=>e&&((e.a===a.id&&e.z===b.id)||(e.a===b.id&&e.z===a.id));
      const straff=beteiligt(halt)||beteiligt(zug)||Math.hypot(a.x-b.x,a.y-b.y)>P.seil-0.15;
      mwbSeil(g,huefte(orte[i]),huefte(orte[i+1]),farbe[ph.seite],straff);
    });
    if(hoch)mwbSeil(g,huefte(hoch.o),{x:mwbWx(F.haken.x),y:0.3,z:P.hoehe-0.2},farbe[ph.seite],hoch.o.faellt||!!halt);
    const hk=mwbP(mwbWx(F.haken.x),0.38,P.hoehe-0.2);
    g.fillStyle="#14121a"; g.fillRect(hk[0]-4,hk[1]-4,9,9); g.fillStyle="#d7dde6"; g.fillRect(hk[0]-2,hk[1]-2,5,5);
    // ----- Gesten der Seilschaft: Raeuberleiter (Haende unter den Fuessen), Schild ueber dem Ziel, Rufe
    const kopf=(k)=>{ const o=mwbOrt(k); return mwbP(o.x,o.y,o.z); };
    const ruf=(k,text,farbeR,dy)=>{ const p=kopf(k); schilder.push({x:p[0],y:p[1]-MWB.FIG-(dy||22),text,farbe:farbeR||"#fff3c4",fett:true,blase:2}); };
    // Arme kurz (hoechstens 24 px ab der Schulter): die Hilfe ist eine knappe Bewegung, kein langer Balken quer durchs Bild
    const arm=(von,nach)=>{ const dx=nach[0]-von[0], dy=nach[1]-von[1], d=Math.hypot(dx,dy)||1, f=Math.min(1,24/d), e=[von[0]+dx*f,von[1]+dy*f];
      mwbLinie(g,von,e,"#1a0e08",8); mwbLinie(g,von,e,"#e2b38c",4); g.fillStyle="#1a0e08"; g.fillRect(e[0]-5,e[1]-4,10,8); g.fillStyle="#e2b38c"; g.fillRect(e[0]-4,e[1]-3,8,6); return e; };
    if(leiterR){ const b=mwbKletterer(leiterR.a), k=mwbKletterer(leiterR.z), pb=kopf(b), pk=kopf(k), hub=Math.sin(mwbKl((rennT-leiterR.t)/0.6,0,1)*Math.PI)*7;
      for(const d of [-1,1])arm([pb[0]+d*11,pb[1]-38],[pk[0]+d*8,pk[1]+5-hub]);
      for(let i=0;i<3;i++){ mwbLinie(g,[pk[0]-16+i*16,pk[1]+22-hub],[pk[0]-16+i*16,pk[1]+12-hub],"rgba(255,240,200,.8)",3); }
      ruf(b,"Räuberleiter!","#ffe27a"); }
    if(schildE){ const s0=mwbKletterer(schildE.a), k=mwbKletterer(schildE.z), ps=kopf(s0), pk=kopf(k), dir=pk[0]>=ps[0]?1:-1, auf=mwbSm((rennT-schildE.t)/0.18);
      const c=[ps[0]+dir*13,ps[1]-52-auf*8];                                    // der Schild sitzt am Helfer, schraeg zum Gefaehrten
      arm([ps[0]+dir*7,ps[1]-40],[c[0],c[1]+6]);
      g.fillStyle="#14100c"; g.beginPath(); g.ellipse(c[0],c[1],25,15,-0.3*dir,0,7); g.fill(); g.fillStyle="#8a5a30"; g.beginPath(); g.ellipse(c[0],c[1],22,12,-0.3*dir,0,7); g.fill();
      g.strokeStyle=farbe[ph.seite]; g.lineWidth=3; g.beginPath(); g.ellipse(c[0],c[1],16,8,-0.3*dir,0,7); g.stroke(); g.fillStyle="#d7dde6"; g.beginPath(); g.arc(c[0],c[1],4,0,7); g.fill();
      ruf(s0,"Schild!","#ffe27a"); }
    { const e=mwbLetztes("warnung",0.9); if(e){ const k=mwbKletterer(e.a); if(!schildE||schildE.a!==k.id)ruf(k,"Achtung!"); } }
    { const e=mwbLetztes("zug",1.4); if(e){ const k=mwbKletterer(e.a); ruf(k,"Ich zieh dich!"); } }
    if(zurueckE)ruf(mwbKletterer(zurueckE.a),"Zurück!","#ffe27a");

    // Zielen: Blicklinie vom Verteidiger zu dem, den er treffen will
    for(const q of verteidiger)if(q.plan&&!q.chef&&q.weg&&q.alter>0.35){
      const o=mwbOrt(q.plan.ziel), a=mwbP(q.x,q.y+0.4,q.z+1.2), b=mwbP(o.x,o.y,o.z+1.1), t=mwbKl((q.alter-0.35)/0.25,0,1);
      g.save(); g.setLineDash([6,6]); g.lineDashOffset=-rennT*40; g.strokeStyle="rgba(255,226,150,.6)"; g.lineWidth=2; g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(mwbLerp(a[0],b[0],t),mwbLerp(a[1],b[1],t)); g.stroke(); g.setLineDash([]);
      if(t>=1){ g.strokeStyle="#ff7a4c"; g.lineWidth=2; g.beginPath(); g.arc(b[0],b[1],13+Math.sin(rennT*16)*2,0,7); g.stroke(); }
      g.restore();
    }
    // Aus dem Vorrat in die Haende: die Waffe vor dem Bauch; Grosses (Oel, Balken) zwischen beiden
    for(const q of verteidiger)if(q.plan&&!q.chef&&q.weg&&q.alter>0.2){
      const art=q.plan.waffe, partner=q.plan.partner, x=partner?(q.x+mwbWerferX(partner).x)/2:q.x, p=mwbP(x,partner?0.1:q.y+0.3,P.hoehe+(partner?0.1:1.1)), auf=mwbSm((q.alter-0.2)/0.3);
      if(partner)for(const w of [q,mwbWerferX(partner)]){ const h=mwbP(w.x,-0.72+(w===q?q.y+0.72:w.dy||0),P.hoehe+1.5); mwbLinie(g,h,[p[0]+(h[0]-p[0])*0.45,p[1]],"#1a0e08",7); mwbLinie(g,h,[p[0]+(h[0]-p[0])*0.45,p[1]],"#e2b38c",4); }
      mwbWaffe(g,T,art,p[0],p[1]+(1-auf)*-14,partner?0.9:0.85,art==="oel"?-0.15*auf:0);
    }
    // Haende am Ziel: der Verteidiger steht vorn an der Kante -- Stoss gegen den Leiterkopf, Messer am obersten Haken
    for(const q of vorn){
      const p=mwbP(q.x,q.y,q.z);
      if(q.seit==null)continue;
      if(q.kap){
        const x=hk[0]+3+Math.sin(rennT*20)*(q.seit<0.6?3:0), y=hk[1]+6;
        mwbLinie(g,[x-6,y+4],[x+8,y-6],"#10131a",6); mwbLinie(g,[x-6,y+4],[x+8,y-6],"#f2f6ff",3); mwbLinie(g,[x+8,y-6],[x+15,y-11],"#6a3c1c",5);
        if(q.kap.art==="kappen")mwbLinie(g,hk,[hk[0]+Math.sin(rennT*7)*3,hk[1]+16],"#ffe9b0",3);
      } else if(q.stange&&q.seit<1.2){
        // kurze Forke: von den Haenden an den Holm der Leiter, die er gerade wegdrueckt
        const k=mwbKletterer(q.stange.z), kipp=Math.sin(mwbKl(q.seit/1.2,0,1)*Math.PI)*0.75, ziel=mwbP(mwbWx(k.spur),0.08+kipp,P.hoehe-0.1), r=mwbKl(q.seit/0.2,0,1), a=[p[0],p[1]-24];
        const b=[mwbLerp(a[0],ziel[0],r),mwbLerp(a[1],ziel[1],r)];
        mwbLinie(g,a,b,"#24140a",5); mwbLinie(g,a,b,"#c9a46a",3); mwbLinie(g,[b[0]-7,b[1]],[b[0]+7,b[1]],"#24140a",5); mwbLinie(g,[b[0]-6,b[1]],[b[0]+6,b[1]],"#d7dde6",2);
      }
    }
    // Schatten-Ringe unter dem, was kommt
    for(const q of wuerfe)if(einschlag(q))mwbSchatten(g,q.w.art,mwbWx(q.w.x),mwbWurfZiel(q.w)[2],q.r,q.w.radius*0.75,true);
    // ----- Die Waffen im Flug: gross und klar
    const fliegt=(art,q,r,alpha)=>{
      const p=mwbP(q[0],q[1],q[2]); g.save(); if(alpha!=null)g.globalAlpha*=alpha;
      mwbWaffe(g,T,art,p[0],p[1],1,art==="stein"?Math.floor(r*9)*Math.PI/2:art==="fass"?r*9:art==="balken"?Math.sin(r*5)*0.16:Math.sin(r*14)*0.3);
      if(art==="bienen")for(let j=0;j<7;j++){ const w=rennT*9+j*0.9, bx=(p[0]+Math.cos(w)*(22+j*2))|0, by=(p[1]+Math.sin(w*1.4)*(18+j))|0; g.fillStyle="#140e04"; g.fillRect(bx-1,by-1,6,5); g.fillStyle="#ffd21a"; g.fillRect(bx,by,4,3); }
      g.restore();
    };
    for(const q of wuerfe){
      const start=[q.start,-0.6,P.hoehe+2.2], ziel=mwbWurfZiel(q.w);
      if(q.w.art==="oel"){ const k=mwbP(q.start,0,P.hoehe+0.7); mwbWaffe(g,T,"oel",k[0],k[1],1.1,mwbSm(q.r*4)*2.3); continue; }
      for(let j=1;j<=6;j++){ const r=q.r-j*0.035; if(r<0)break; const c=mwbP(...mwbBahn(start,ziel,r)); g.fillStyle="rgba(255,226,180,"+(0.55-j*0.08)+")"; g.fillRect(Math.round(c[0])-3,Math.round(c[1])-3,7-j,7-j); }
      fliegt(q.w.art,mwbBahn(start,ziel,q.r),q.r);
    }
    // Einschlag bzw. vorbei (je Wurf einmal, auch wenn Fass, Bienen oder Balken mehrere treffen)
    const gesehen=new Set(), splitter={stein:["214,196,170","255,236,180"],fass:["168,108,58","240,200,120"],balken:["168,116,70","232,214,180"],bienen:["255,210,26","40,28,8"],oel:["240,168,24","255,226,122"]};
    for(const x of S.ereignisse){
      const e=x.e, r=rennT-e.t; if((e.art!=="treffer"&&e.art!=="vorbei")||e.phase!==MS.pi+1||r<0||r>0.8)continue;
      const key=e.t+"|"+e.a+"|"+e.waffe; if(gesehen.has(key))continue; gesehen.add(key);
      const wx=e.wx!=null?e.wx:e.zx, wy=e.wy!=null?e.wy:e.zy, z=[mwbWx(wx),0.45,Math.min(P.hoehe,wy)+1.0], treffer=e.art==="treffer";
      const q=[z[0]+r*(treffer?1.1:0.3),z[1]+r*0.7,z[2]+(treffer?2.4*r:-3*r)-8.5*r*r];
      if(q[2]>0.2&&e.waffe!=="oel")fliegt(e.waffe,q,1+r,mwbKl((0.8-r)/0.4,0,1));
      const farben=splitter[e.waffe]||splitter.stein;
      if(treffer&&r<0.6){ const f=r/0.6, p=mwbP(z[0],z[1],z[2]); for(let i=0;i<30;i++){ const w=i/30*6.28, d=8+f*(26+mwbHash(i,1,93)*22); g.fillStyle="rgba("+farben[i%2]+","+(1-f)+")"; g.fillRect(p[0]+Math.cos(w)*d,p[1]+Math.sin(w)*d*0.7,6-f*3,i%5?6-f*3:12-f*6); } }
      else if(!treffer&&r<0.35){ const p=mwbP(z[0],z[1],z[2]), f=r/0.35; for(let i=0;i<10;i++){ const w=i/10*6.28, d=3+f*13; g.fillStyle="rgba("+farben[0]+","+(1-f)+")"; g.fillRect(Math.round(p[0]+Math.cos(w)*d),Math.round(p[1]+Math.sin(w)*d*0.7),3,3); } }
    }
    // Zurueckgeworfen (F.rueck): vom Kletterer hinauf zum Werfer
    for(const rk of F.rueck){ const o=mwbOrt(rk.von), r=mwbKl(1-rk.rest/P.zurueckFlug,0,1), a=[o.x,o.y,o.z+1.8], b=[mwbWerferX(rk.ziel).x,-0.6,P.hoehe+1.6];
      fliegt("stein",[mwbLerp(a[0],b[0],r),mwbLerp(a[1],b[1],r)+Math.sin(r*Math.PI)*0.6,mwbLerp(a[2],b[2],r)],r); }
    // ----- Gedankenblase: was der Verteidiger gerade ueberlegt (rat), ueber dem Kopf
    const gedanken=[];   // hoechstens zwei Sprechblasen im Bild, nie uebereinander (Gedanken zuerst, dann Rufe und Worte, s. mwbHud)
    for(const q of verteidiger){
      if(q.weg&&q.v.verletzt){ const p=mwbP(q.x,q.y,q.z); g.fillStyle="#f4f0e6"; g.fillRect(p[0]-9,p[1]-MWB.FIG+12,18,5); g.fillStyle="#c8323c"; g.fillRect(p[0]+2,p[1]-MWB.FIG+12,5,5); }
      if(q.weg&&q.benommen){ const p=mwbP(q.x,q.y,q.z); for(let j=0;j<4;j++){ const w=rennT*5+j*1.57; g.fillStyle="#ffe07a"; g.fillRect(p[0]+Math.cos(w)*18,p[1]-MWB.FIG-2+Math.sin(w)*7,5,5); } }
      if(!q.weg||!q.plan||q.chef)continue;
      const art=q.plan.waffe, partner=q.plan.partner, x=partner?(q.x+mwbWerferX(partner).x)/2:q.x, p=mwbP(x,q.y,q.z), bw=art==="balken"?94:50, bh=40, cx=p[0], cy=p[1]-MWB.FIG-30, auf=mwbSm(q.alter/0.14);
      if(gedanken.length>=2||gedanken.some(o=>Math.abs(o.x-cx)<(o.w+bw)/2+10))continue;
      gedanken.push({x:cx,y:cy,w:bw+6,h:bh+6}); schilder.push({x:cx,y:cy,w:bw+6,h:bh+6,gedanke:true});
      g.save(); g.translate(cx,cy+bh/2); g.scale(auf,auf); g.translate(-cx,-(cy+bh/2));
      for(const [ox,oy,r] of [[-6,bh/2+9,5],[-10,bh/2+19,3]]){ g.fillStyle="#181014"; g.beginPath(); g.arc(cx+ox,cy+oy,r+2,0,7); g.fill(); g.fillStyle="#fbf5e4"; g.beginPath(); g.arc(cx+ox,cy+oy,r,0,7); g.fill(); }
      g.fillStyle="#181014"; g.beginPath(); g.roundRect(cx-bw/2-3,cy-bh/2-3,bw+6,bh+6,17); g.fill(); g.fillStyle=q.alter>0.45?"#ffe9a8":"#fbf5e4"; g.beginPath(); g.roundRect(cx-bw/2,cy-bh/2,bw,bh,15); g.fill();
      mwbWaffe(g,T,art,cx,cy,art==="balken"?0.95:1);
      g.restore();
    }

    mwbLager(g,T);
    // rote Karte beim Schiri
    if(rot&&rennT-rot.t>0.3){ const p=mwbP(-1.0,-0.9,14.25), r=mwbSm((rennT-rot.t-0.3)*4), a=[p[0]+9,p[1]-29], h=[p[0]+10+10*r,p[1]-30-18*r], bh=19, bw=bh*T.karte.width/T.karte.height;   // Arm heben, die Karte sitzt in den Fingern
      mwbLinie(g,a,h,"#141018",7); mwbLinie(g,a,h,"#e8e4dc",3); g.imageSmoothingEnabled=false; g.drawImage(T.karte,h[0]-bw/2,h[1]+2-bh,bw,bh); g.fillStyle="#141018"; g.fillRect(h[0]-4,h[1]-2,8,7); g.fillStyle="#d9a888"; g.fillRect(h[0]-3,h[1]-1,6,5); }
    // Hoehenmarken
    for(const z of [...P.absaetze,P.hoehe]){ const a=mwbP(1.0,0.04,z), b=mwbP(1.7,0.04,z); mwbLinie(g,a,b,"#f4e6c4",2); schilder.push({x:a[0]-6,y:a[1]-9,text:z+" m",farbe:"rgba(244,230,196,.45)",fest:true}); }
    // Folge eines Wurfs in einem Wort (aus dem Protokoll)
    const wort={stein:"Getroffen!",oel:"Im Öl!",fass:"Fass!",bienen:"Bienen!",balken:"Balken!"};
    for(const x of mwbZustand().ereignisse){ const e=x.e, r=rennT-e.t; if(e.phase!==MS.pi+1||r<0||r>1.0)continue;
      const art=e.art==="treffer"?wort[e.waffe]:e.art==="vorbei"?"Daneben!":e.art==="halt"?"Gehalten!":null; if(!art)continue;
      const k=mwbKletterer(e.art==="halt"?e.a:e.z), o=mwbOrt(k), p=mwbP(o.x,o.y,o.z); schilder.push({x:p[0]+54,y:p[1]-MWB.FIG*0.5-r*24,text:art,farbe:e.art==="vorbei"?"#cfd8e6":"#ffd25a",fett:true,blase:e.art==="vorbei"?0:1}); }
    // Namensschilder: jeder, der klettert, unten bzw. ueber dem Kopf, wenn er oben ist
    ph.kletterer.forEach((k,i)=>{ const o=orte[i], p=mwbP(o.x,o.y,o.z), steg=o.balkon; schilder.push({x:p[0],y:steg?p[1]-MWB.FIG-12:p[1]+13,text:kernKuerzel(k.u),voll:k.u.n,wer:k.id,farbe:farbe[ph.seite],fett:true,unten:!steg}); });
    for(const q of verteidiger)if(q.weg){ const p=mwbP(q.x,q.y,q.z); schilder.push({x:p[0],y:p[1]-mwbGross(q.v.u)-9,text:kernKuerzel(q.v.u),voll:q.v.u.n,wer:q.v.id,farbe:farbe[1-ph.seite],fett:true,kopf:true}); }
    if(rot){ const q=verteidiger.find(q=>q.v.id===rot.a); if(q&&q.weg){ const p=mwbP(q.x,q.y,q.z); schilder.push({x:p[0],y:p[1]-mwbGross(q.v.u)-34,text:"Rote Karte!",farbe:"#ff6a5c",fett:true,blase:3}); } }
    return schilder;
  }

  // ---------------- Werte fuer Spielerkarten und Endtafel (nur Lesen) ----------------
  function mwbWerte(u){
    const k=MS&&MS.A.get(u.id); if(!k)return null;
    let treffer=0, kassiert=0;
    for(const e of MS.protokoll)if(e.art==="treffer"){ if(e.a===k.id||e.b===k.id)treffer++; if(e.z===k.id)kassiert++; }
    const rang=bahnRangliste().reihe.findIndex(x=>x.id===u.id)+1;
    const ph=MS.phasen[MS.pi];
    return {hoehe:Math.round(msHoehe(k)*10)/10, rang, halt:k.gehalten, treffer, kassiert, geklettert:!!k.geklettert, oben:k.oben!=null, verletzt:!!k.verletzt,
      rolle:done?"fertig":ph.kletterer.includes(k)?"klettert":ph.verteidiger.includes(k)?"wirft":"wartet"};
  }
  function mwbWertungsTabelle(){
    const zeilen=()=>LAEUFER.map(u=>({n:u.n, side:u.seite, raus:false, eig:u.eig, u, w:mwbWerte(u)||{}}));
    const spalten=[
      {id:"hoehe",kopf:"Höhe",titel:"erreichte Höhe am Ende des eigenen Durchgangs",top:true,wert:z=>z.w.geklettert?z.w.hoehe:null,fmt:v=>mwbDe(v)+" m"},
      {id:"halt",kopf:"Halt",titel:"gehaltene Stürze eines Seilpartners",top:true,wert:z=>z.w.halt||null},
      {id:"treff",kopf:"Treff",titel:"Gegner getroffen (Stein, Öl, Fass, Bienen, Balken)",top:true,wert:z=>z.w.treffer||null},
      {id:"kass",kopf:"Kass",titel:"selbst getroffen",wert:z=>z.w.kassiert||null},
      {id:"eig",kopf:"Eig",wert:z=>z.eig?Math.round(z.eig):null}];
    return {namen:"Kletterer", zeilen, spalten, sortierung:(a,b)=>msWert(b.u)-msWert(a.u), fuss:""};
  }

  // ---------------- Schlanke Anzeige in der Leinwand ----------------
  // Stand, Uhr, Knoepfe, Spielerkarten: das normale Arena-HUD. Hier nur, was es nicht zeigt: Namen und Marken in der Welt, der Ereignissatz
  // und kurz die Tafel bei Start, Seilwechsel und Durchgangsende.
  const mwbHoehe=(k)=>Math.max(0,(k.ende??k.y)-k.strafe);
  // Live-Stand in Hoehenmetern: nur wer schon dran war oder gerade klettert (Verteidiger stehen auf 12 m, das zaehlt nicht).
  // Am Ende gilt msTeamstand() unveraendert (gebuchte Zahl).
  function mwbStand(){
    const s=[0,0];
    MS.phasen.forEach((p,i)=>{ if(i<=MS.pi)for(const k of p.kletterer)s[k.u.seite]+=i===MS.pi&&MS.pause<=0?Math.max(0,k.y-k.strafe):mwbHoehe(k); });
    return s.map(x=>Math.round(x*10)/10);
  }
  // Zusatz zur Stand-Zeile des HUD (klsuffix): Einheit und Durchgang, in einer Solo-Saison auch der Meterstand
  function mwbSuffix(mitStand){
    if(!MS)return "Höhenmeter";
    const st=mwbStand();
    return "Höhenmeter"+(mitStand?" "+mwbDe(st[0])+" : "+mwbDe(st[1]):"")+" · Durchgang "+(MS.pi+1)+" von "+MS.phasen.length;
  }
  // Zeile unter Stand und Uhr im Score-Bug (35-01)
  function mwbBugZeile(){
    if(!MS)return "";
    const st=mwbStand(), d=st[0]-st[1], lage=MS.pi===0?hudSeitenName(MS.phasen[0].seite)+" legt vor":Math.abs(d)<0.05?"Gleichauf":hudSeitenName(d>0?0:1)+" führt mit "+mwbDe(Math.abs(d))+" m";
    return lage;
  }
  function mwbKasten(x,y,w,h,r,fuell,rand){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fuell; ctx.fill(); if(rand){ ctx.strokeStyle=rand; ctx.lineWidth=1; ctx.stroke(); } }
  function mwbText(t,x,y,px,farbe,align,gewicht,schrift){
    setzeFont(ctx,(gewicht||700)+" "+Math.round(px)+"px "+(schrift||"'Barlow Condensed',sans-serif")); ctx.fillStyle=farbe; ctx.textAlign=align||"left"; ctx.textBaseline="middle"; ctx.fillText(String(t),x,y);
  }
  function mwbHud(M,farbe,schilder,kam){
    const s=M.s, ph=MS.phasen[MS.pi], name=(i)=>hudSeitenName(i);
    // Ereignissatz unten: welcher ist gerade dran (bestimmt auch, wer mit vollem Namen steht)
    let satz="", best=-1, gezeigt=null;
    for(const x of mwbZustand().ereignisse){ if(x.e.phase!==MS.pi+1||rennT<x.t-1e-6||rennT>x.t+Math.max(2.2,x.ende-x.t))continue; const pr=x.prio+(x.e.art==="durchgang"?2:0); if(pr>=best){ best=pr; satz=mwbSatz(x.e); gezeigt=x.e; } }
    const nah=mwbZustand().nah, aktiv=new Set(); for(const e of [nah?nah.ev:gezeigt])if(e)for(const id of [e.a,e.z,e.b])if(id>=0)aktiv.add(id);
    // Namensschilder (Kuerzel wie im TDM, voller Name nur bei der gezeigten Aktion), Hoehenmarken und Sprechblasen (Weltorte -> Leinwand).
    // Sprechblasen: hoechstens zwei zugleich, die Gedankenblasen (in der Welt gezeichnet) zaehlen mit, keine liegt auf einer anderen.
    const gesetzt=[], blasen=[];
    const liste=schilder.map(t=>({...t,x:(t.x-kam.x)*kam.z+W/2,y:(t.y-kam.y)*kam.z+H/2,w0:(t.w||0)*kam.z,h0:(t.h||0)*kam.z}));
    for(const q of liste)if(q.gedanke){ blasen.push({x:q.x,y:q.y,w:q.w0,h:q.h0}); gesetzt.push({x:q.x,y:q.y,w:q.w0,h:q.h0,gedanke:true}); }
    const reihe=liste.filter(q=>!q.gedanke).sort((a,b)=>(a.blase==null?0:1)-(b.blase==null?0:1)||(a.blase==null?b.y-a.y:b.blase-a.blase));
    for(const q of reihe){
      if(q.y<(q.fest?M.oben:0)||q.y>H+(q.fest?-M.unten:20)||q.x<0||q.x>W)continue;   // wer nicht im Bild ist, bekommt kein Schild am Rand
      const text=q.voll&&aktiv.has(q.wer)?q.voll:q.text;
      const px=(q.fett?14:12)*s; setzeFont(ctx,"700 "+Math.round(px)+"px 'Barlow Condensed',sans-serif");
      const w=ctx.measureText(text).width+px*0.9, h=px*1.4; let x=mwbKl(q.x,M.kl+w/2+4,W-M.kr-w/2-4); let y=mwbKl(q.y,M.oben+h/2,H-M.unten-h/2);
      const trifft=()=>gesetzt.some(o=>Math.abs(o.x-x)<(o.w+w)/2+2&&Math.abs(o.y-y)<((o.h||h)+h)/2+1);
      if(q.blase==null&&!aktiv.has(q.wer)&&gesetzt.some(o=>o.gedanke&&Math.abs(o.x-x)<(o.w+w)/2&&Math.abs(o.y-y)<(o.h+h)/2))continue;   // ein Kuerzel weicht der Gedankenblase
      if(q.blase!=null){ if(blasen.length>=2||trifft()||blasen.some(o=>o.text===text||(Math.abs(o.x-x)<(o.w+w)/2+8&&Math.abs(o.y-y)<h*2.6)))continue; blasen.push({x,y,w,text}); }
      else if(q.kopf){ const x0=x, y0=y; for(const [dx,dy] of [[0,0],[w*0.6,0],[-w*0.6,0],[0,-(h+2)],[w*0.6,-(h+2)],[-w*0.6,-(h+2)]]){ x=x0+dx; y=y0+dy; if(!trifft())break; } }
      else for(let i=0;i<6;i++){ if(!trifft())break; y+=q.unten?h+2:-(h+2); if(y<M.oben+h/2){ q.unten=true; y+=2*(h+2); } if(y>H-M.unten-h/2){ q.unten=false; y-=2*(h+2); } }
      gesetzt.push({x,y,w,h});
      mwbKasten(x-w/2,y-h/2,w,h,h*0.28,q.fett?q.farbe:"rgba(10,12,20,.82)",q.farbe);
      mwbText(text,x,y+1,px,q.fett?"#140d05":"#f6f1e4","center");
    }
    mwbVorratLeiste(M,farbe[1-ph.seite]);   // zuletzt ueber die Welt
    if(satz&&rennT>0){ setzeFont(ctx,"700 "+Math.round(16*s)+"px 'Barlow Condensed',sans-serif"); const w=ctx.measureText(satz).width+26*s; mwbKasten(W/2-w/2,H-M.leiste-27*s,w,23*s,6*s,"rgba(10,11,20,.9)","rgba(244,230,196,.25)"); mwbText(satz,W/2,H-M.leiste-15*s,16*s,"#f6f1e4","center"); }
    // Tafel: Start, Seilwechsel, Ende eines Durchgangs
    const tafel=(titel,zeile)=>{ setzeFont(ctx,"700 "+Math.round(15*s)+"px 'Barlow Condensed',sans-serif"); const tw=Math.max(300*s,ctx.measureText(zeile).width+28*s), x=M.kl+10*s, y=Math.max(M.oben+10*s,H*0.37), mx=x+tw/2; mwbKasten(x,y,tw,62*s,8*s,"rgba(10,11,20,.92)","rgba(240,195,90,.6)"); mwbText(titel,mx,y+22*s,26*s,"#f6f1e4","center",400,"RaniraSeason,serif"); mwbText(zeile,mx,y+46*s,15*s,"#f6f1e4","center"); };
    const T=mwbTausch();
    if(rennT<=0)tafel("Mauersturm",name(0)+" gegen "+name(1));
    else if(T)tafel("Seilwechsel",name(ph.seite)+" klettert jetzt, "+name(1-ph.seite)+" steht oben.");
    else if(!done&&MS.pause>0&&MS.pause<=0.7&&MS.pi<MS.phasen.length-1)tafel("Durchgang "+(MS.pi+1)+" zu Ende",name(ph.seite)+": "+mwbDe(ph.kletterer.reduce((a,k)=>a+mwbHoehe(k),0))+" m erklettert");
  }

  // VORRAT der Verteidiger (F.vorrat): kleine Leiste direkt unter dem Score-Bug, mit denselben Bildern wie im Flug
  function mwbVorratLeiste(M,farbe){
    if(done||mwbTausch()||!mwbWelt)return;
    const s=M.s, F=MS.laufend, T=mwbWelt, arten=["stein","oel","fass","bienen","balken"];
    const bw=[60,56,56,56,70].map(v=>v*s), gesamt=bw.reduce((a,b)=>a+b,0)+62*s, h=34*s, x0=10*s, y=H-M.leiste-h-8*s;   // unten links: dort liegt weder HUD noch Geschehen
    mwbKasten(x0,y,gesamt,h,8*s,"rgba(10,11,20,.9)",farbe);
    mwbText("Vorrat",x0+10*s,y+h/2+1,15*s,farbe,"left");
    let x=x0+62*s;
    arten.forEach((art,i)=>{
      const n=F.vorrat[art]|0, im=T.waffen[art], f=Math.min((art==="balken"?40:25)*s/im.width,26*s/im.height);
      ctx.save(); if(!n)ctx.globalAlpha=0.3; ctx.imageSmoothingEnabled=false; ctx.drawImage(im,x,y+h/2-im.height*f/2,im.width*f,im.height*f);
      mwbText(n,x+im.width*f+4*s,y+h/2+1,16*s,"#f6f1e4","left"); ctx.restore(); x+=bw[i];
    });
  }

  function mauersturmZeichnen(){
    if(!MS){ return; }
    mwbBilderLaden();
    mwbEreignisseLesen();
    for(const k of MS.phasen[MS.pi].kletterer)mwbSicht(k);
    // Erklaerung nur beim Darueberfahren
    if(cv.dataset.mwb!=="1"){ cv.dataset.mwb="1"; cv.title="Mauersturm: Ein Team klettert an einem Seil, die Gegner stehen oben und werfen. Es zählen nur Höhenmeter."; }
    const farbe=mwbFarben(), M=mwbHudMasse();
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#171a30"; ctx.fillRect(0,0,W,H);
    if(!mwbWelt&&mwbAlleDa())mwbWelt=mwbBacken();
    if(!mwbWelt){ ctx.restore(); return; }
    const kam=mwbKamera(M);
    ctx.save();
    ctx.translate(W/2,H/2); ctx.scale(kam.z,kam.z); ctx.translate(-kam.x,-kam.y);
    const schilder=mwbWeltZeichnen(ctx,mwbWelt,farbe);
    ctx.restore();
    const vg=ctx.createRadialGradient(W/2,H*0.52,H*0.45,W/2,H*0.52,W*0.62); vg.addColorStop(0,"rgba(10,8,24,0)"); vg.addColorStop(1,"rgba(10,8,24,.5)"); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
    mwbHud(M,farbe,schilder,kam);
    ctx.restore();
  }
  // </hash-aus>
