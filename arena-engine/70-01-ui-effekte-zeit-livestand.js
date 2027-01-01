  // ===================================================================================
  // SICHTBARE SKILL-EFFEKTE.
  //
  // Bisher sah man am Kampf nur Zahlen aufsteigen — welcher Skill gerade wirkte, stand
  // hoechstens im Ticker. Chris: "skills sollten coole effekte haben die man erkennt."
  //
  // Jeder Effekt haengt an dem, was der Skill LAUT SCHEMA tut, nicht an seinem Namen:
  // wer sich selbst bewegt, bekommt eine Spur; wer betaeubt, eine Druckwelle; wer
  // schuetzt, eine Kuppel; wer trifft, einen Hieb. Kommt ein neuer Skill dazu, bekommt er
  // automatisch das Bild, das zu seiner Wirkung passt.
  let EFFEKTE=[];
  // <hash-aus> LEBENSBALKEN TDM: Nachlauf je Figur (reine Anzeige).
  const TDM_BALKEN_NACH=new WeakMap();
  // </hash-aus>
  function effekt(o){ if(!stumm)EFFEKTE.push({t:0,dauer:o.dauer||0.45,...o}); }
  function effektFuer(u,sk,ziele){
    const z=ziele&&ziele[0];
    const wirkt=(art)=>(sk.wirkung||[]).some(w=>w.art===art);
    if(sk.eigenbewegung){effekt({typ:"spur",x:u.x,y:u.y,x2:(z||u).x,y2:(z||u).y,seite:u.side,dauer:.5});return;}
    if(wirkt("schild")&&z){effekt({typ:"kuppel",x:z.x,y:z.y,seite:u.side,dauer:.9});return;}
    if(wirkt("betaeubung")){effekt({typ:"welle",x:u.x,y:u.y,r:(sk.tor&&sk.tor.max)||120,seite:u.side,dauer:.6});return;}
    if(sk.form&&sk.form.typ==="linie"&&z){effekt({typ:"strahl",x:u.x,y:u.y,x2:z.x,y2:z.y,seite:u.side,dauer:.35});return;}
    if(sk.projektil)return;                       // Geschosse zeichnet die Arena schon
    if(z){const schwer=(sk.wirkung||[]).some(w=>w.mult&&w.mult>1);
      effekt({typ:"hieb",x:z.x,y:z.y,ux:u.x,uy:u.y,seite:u.side,schwer,dauer:schwer?.42:.3});}
  }

  // HIEB-BOGEN ALS PIXELLAB-EFFEKT (17.11., s. "fx_hieb" in A_TEILE). Das Blatt ist neutral
  // (weiss bis grau, Bogen oeffnet nach rechts = +x, Mitte des 56er-Bilds = Treffpunkt-Achse);
  // getoent wird einmal je Teamfarbe auf einer Offscreen-Leinwand (multiply, dann auf die Alpha
  // des Blatts beschnitten) und zwischengespeichert. Nur Anzeige: liest den Effekt, schreibt nichts.
  const HIEB_FX_BILDER=7, HIEB_FX_KANTE=56, hiebFxCache=new Map();
  function hiebBildGetoent(farbe){
    if(!aDa("fx_hieb"))return null;
    let c=hiebFxCache.get(farbe);
    if(c!==undefined)return c;
    c=null;
    try{
      const im=aBild.fx_hieb, w=im.naturalWidth, h=im.naturalHeight;
      const lw=document.createElement("canvas"); lw.width=w; lw.height=h;
      const lx=lw.getContext("2d");
      lx.imageSmoothingEnabled=false;
      lx.drawImage(im,0,0);
      lx.globalCompositeOperation="multiply";
      lx.fillStyle="rgb("+farbe+")"; lx.fillRect(0,0,w,h);
      lx.globalCompositeOperation="destination-in";
      lx.drawImage(im,0,0);
      c=lw;
    }catch{ c=null; }
    hiebFxCache.set(farbe,c);
    return c;
  }
  function zeichneHiebBild(e,farbe,w){
    const bild=hiebBildGetoent(farbe);
    if(!bild)return false;
    const k=e.schwer?1.5:1, r=e.schwer?34:24, n=HIEB_FX_BILDER, kante=HIEB_FX_KANTE;
    const f=Math.max(0,Math.min(n-1,Math.floor(e.t/e.dauer*n)));
    ctx.translate(e.x,e.y); ctx.rotate(w);
    ctx.imageSmoothingEnabled=false;
    // Bogenmitte liegt im Blatt ~10 px rechts der Bildmitte -> so verschoben, dass der Bogen wie
    // der Canvas-Bogen im Abstand r hinter dem Getroffenen steht.
    const dx=r-10*k-kante/2*k, dy=-kante/2*k;
    ctx.drawImage(bild,f*kante,0,kante,kante,dx,dy,kante*k,kante*k);
    if(e.schwer){ ctx.globalAlpha=0.45; ctx.drawImage(aBild.fx_hieb,f*kante,0,kante,kante,dx+4,dy,kante*k,kante*k); }
    return true;
  }

  // H1-EFFEKTE ALS PIXELLAB-STREIFEN (17.11., Herkunft: public/sprites/arena/quellen.json, Rohdaten
  // data/generated/pixellab-vfx/roh/, Streifen aus scripts/baue-fx-streifen.py). n Bilder a w x h,
  // (ax,ay) = Ankerpunkt im Bild. Neutrale Streifen (Feuerwerk, Konfetti, Funken, Spritzer) werden
  // je Farbe einmal getoent und zwischengespeichert; farblose (Klingenfunke, Boden-/Eisstaub)
  // laufen ungetoent. REINE ANZEIGE: liest nur den Fortschritt p (0..1) des Aufrufers; kein
  // Zustand an Spielern/Laeufern, kein rr(). Rueckfall: false -> der Aufrufer zeichnet wie bisher.
  // Optionale Felder: hell = Tonung heller (Anteil Weiss in der Farbe, 0..1; graue Pixel vorab
  // aufgehellt statt nur multipliziert -- reines Multiply machte aus Teamorange Erdbraun);
  // glueh = zusaetzlich additiv ("lighter") gezeichnet, leuchtet auf dunklem Grund;
  // von/bis/pp = nutzbarer Bildbereich (leere Randbilder der Bestellung ueberspringen) und
  // Hin-und-her-Lauf statt Sprung, damit ein Endlos-Effekt nicht pulsiert.
  const FX_BILD={
    fx_feuerwerk:{n:24,w:96,h:96,ax:48,ay:48,hell:0.4,glueh:1},
    fx_funken:{n:24,w:97,h:65,ax:47,ay:43,hell:0.4,glueh:1},
    fx_konfetti:{n:28,w:100,h:78,ax:55,ay:49,hell:0.35},
    fx_klingen:{n:7,w:32,h:32,ax:16,ay:16},
    fx_bodenstaub:{n:8,w:32,h:32,ax:16,ay:17,von:1,bis:4,pp:1},
    fx_eisstaub:{n:8,w:32,h:32,ax:16,ay:16,von:0,bis:6,pp:1},
    fx_spritzer:{n:9,w:64,h:64,ax:32,ay:34}};
  const fxToenCache=new Map();
  function fxAufhellen(farbe,t){
    const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(farbe||"");
    if(!m)return farbe;
    let h=m[1]; if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    const n=parseInt(h,16), k=v=>Math.round(v+(255-v)*t);
    return "rgb("+k((n>>16)&255)+","+k((n>>8)&255)+","+k(n&255)+")";
  }
  function fxQuelle(name,farbe){
    if(!aDa(name))return null;
    if(!farbe)return aBild[name];
    const hell=(FX_BILD[name]&&FX_BILD[name].hell)||0;
    const key=name+"|"+farbe;
    let c=fxToenCache.get(key);
    if(c!==undefined)return c;
    c=null;
    try{
      const im=aBild[name], w=im.naturalWidth, h=im.naturalHeight;
      const lw=document.createElement("canvas"); lw.width=w; lw.height=h;
      const lx=lw.getContext("2d");
      lx.imageSmoothingEnabled=false;
      lx.drawImage(im,0,0);
      if(hell){ lx.globalCompositeOperation="lighter"; lx.drawImage(im,0,0); }
      lx.globalCompositeOperation="multiply";
      lx.fillStyle=hell?fxAufhellen(farbe,hell):farbe; lx.fillRect(0,0,w,h);
      lx.globalCompositeOperation="destination-in";
      lx.drawImage(im,0,0);
      c=lw;
    }catch{ c=null; }
    fxToenCache.set(key,c);
    return c;
  }
  function zeichneFxBild(name,x,y,p,farbe,skala){
    const d=FX_BILD[name];
    if(!d||!isFinite(p)||!isFinite(x)||!isFinite(y))return false;
    const bild=fxQuelle(name,farbe);
    if(!bild)return false;
    const von=d.von||0, bis=d.bis==null?d.n-1:d.bis;
    const q=d.pp?(p<0.5?p*2:(1-p)*2):p;
    const f=Math.max(von,Math.min(bis,von+Math.floor(q*(bis-von+1)))), k=skala||1;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    if(d.glueh&&farbe)ctx.globalCompositeOperation="lighter";
    ctx.drawImage(bild,f*d.w,0,d.w,d.h,Math.round(x-d.ax*k),Math.round(y-d.ay*k),d.w*k,d.h*k);
    ctx.restore();
    return true;
  }

  // ===================================================================================
  // BLUT- UND TREFFER-EFFEKTE (Bau 07.12., docs/design/blut-effekte-bau-07-12.md). Konzept
  // docs/design/blut-effekte-konzept-07-12.md, Mockup public/mockups/blut-effekte-07-12.html; Chris 07.12.:
  // "mockup ist gut! achtung golems gibts auch als eisen lava golems etc! bitte wie im mockup umsetzen".
  //
  // Ein Treffer zeigt Spritzer, Tropfen, Funken, Splitter, Blaetter, Bausteine oder Glut im STOFF der getroffenen
  // Kreatur (window.__ARENA_STOFFE aus battle-mode.figuren.js; Zuordnung lib/battle/kreatur-stoff.ts plus
  // data/figuren-stoff-overrides.json). Die Menge folgt dem Ereignis, das der Motor ohnehin meldet:
  //   nichts  unverwundbar, Schild faengt alles, "daneben", Ausweichrolle   -> keine Meldung
  //   wenig   Treffer mit Schaden (ab 15 % der LP ein mittlerer Spritzer)   -> blutTreffer()
  //   viel    grosser Treffer (grosserTreffer(), wie Banner und Ton)        -> blutTreffer()
  //   Tod     Ausschaltung: Lache, Truemmer oder das eigene Ende der Figur  -> blutTod()
  // Meldestellen: Replay TDM (82-02) und Battlefield (82-03), Nahschlag/Geschoss/schalteAus (52-01), Mini-DM-Buehne
  // (80-01, eigene Schicht ueber blutSchichtNeu()).
  //
  // REINE ANZEIGE, festgehalten in tests/blut-effekte.test.ts:
  //  - eigener Zufall (blutZufall: xorshift, gesaet aus laufender Effekt-Nummer und Ort), nie rr();
  //  - kein Feld an Kaempfern: gemerkt wird nur "Tod schon gezeigt" in der WeakSet blutTotGezeigt;
  //  - stummer Lauf (`stumm`), Node/Headless (kein document) und file:// (PIXEL_FIGUR_AKTIV aus, sonst waere die
  //    Leinwand fuer die Messungen gesperrt) melden nichts -- dort bleibt alles wie vorher;
  //  - alle Listen gedeckelt (BLUT_DECKEL), Flecken blenden nach ~8 s aus, Lachen bis Rundenende;
  //  - keine Zeitlupe, kein Anhalten: die Effekte laufen auf einer eigenen Anzeige-Uhr neben dem Spiel her.
  // Schalter Blutmenge (aus/wenig/voll) je Zuschauer im Browser (localStorage), keine Spielregel, kein Stempel.
  const BLUT_TAB=(typeof window!=="undefined"&&window.__ARENA_STOFFE&&typeof window.__ARENA_STOFFE==="object")?window.__ARENA_STOFFE:null;
  const BLUT_AKTIV=!!BLUT_TAB&&PIXEL_FIGUR_AKTIV&&typeof document!=="undefined";
  // Streifen aus scripts/baue-blut-streifen.py (neutral grau, n Bilder a w x h, Anker ax/ay, fps, boden = Bodenzeile,
  // rand = dunkle Kontur darunter, s. blutRand()).
  const BLUT_FX={
    spritzer_klein:{datei:"fx_blut_spritzer_klein",n:6,w:32,h:32,ax:5,ay:22,fps:15,boden:27},
    spritzer_mittel:{datei:"fx_blut_spritzer_mittel",n:8,w:58,h:36,ax:8,ay:31,fps:20,boden:32},
    spritzer_gross:{datei:"fx_blut_spritzer_gross",n:11,w:73,h:47,ax:6,ay:40,fps:20,boden:43},
    fontaene:{datei:"fx_blut_fontaene",n:16,w:72,h:76,ax:12,ay:63,fps:20,boden:72},
    tropfen:{datei:"fx_blut_tropfen",n:8,w:32,h:32,ax:16,ay:16,fps:12,boden:26},
    lache:{datei:"fx_blut_lache",n:24,w:104,h:64,ax:52,ay:33,fps:20,boden:53},
    funken:{datei:"fx_blut_funken",n:6,w:48,h:48,ax:24,ay:24,fps:15,boden:44},
    splitter:{datei:"fx_blut_splitter",n:12,w:59,h:35,ax:5,ay:28,fps:20,boden:31,rand:1},
    glanz:{datei:"fx_blut_glanz",n:15,w:48,h:48,ax:24,ay:24,fps:18,boden:35},
    blaetter:{datei:"fx_blut_blaetter",n:12,w:56,h:40,ax:28,ay:20,fps:13,boden:34},
    bausteine:{datei:"fx_blut_bausteine",n:12,w:53,h:29,ax:23,ay:9,fps:17,boden:23},
    truemmer:{datei:"fx_blut_truemmer",n:10,w:64,h:44,ax:32,ay:32,fps:12,boden:41},
    glut:{datei:"fx_blut_glut",n:8,w:76,h:42,ax:4,ay:33,fps:13,boden:38,rand:1},
    eissplitter:{datei:"fx_blut_eissplitter",n:8,w:48,h:40,ax:24,ay:20,fps:16,boden:36,rand:1},
    metallsplitter:{datei:"fx_blut_metallsplitter",n:9,w:48,h:48,ax:8,ay:18,fps:16,boden:41,rand:1}};
  const BLUT_DECKEL=Object.freeze({oben:90,flecken:40,lachen:12,wartend:40});
  const BLUT_MENGEN=["aus","wenig","voll"], BLUT_SPEICHER="oly-arena-blutmenge";
  let blutMenge="voll";
  try{ const m=localStorage.getItem(BLUT_SPEICHER); if(BLUT_MENGEN.includes(m))blutMenge=m; }catch{}
  const blutStoffJe=new Map();
  if(BLUT_TAB&&BLUT_TAB.je&&typeof BLUT_TAB.je==="object")for(const st in BLUT_TAB.je)for(const n of (BLUT_TAB.je[st]||[]))blutStoffJe.set(n,st);
  const blutStoffVon=(n)=>blutStoffJe.get(n)||(BLUT_TAB&&BLUT_TAB.std)||"rot";
  const blutNass=(st)=>!!(BLUT_TAB&&Array.isArray(BLUT_TAB.nass)&&BLUT_TAB.nass.includes(st));
  const blutTrocken=(st)=>!!(BLUT_TAB&&Array.isArray(BLUT_TAB.trocken)&&BLUT_TAB.trocken.includes(st));
  const blutGesperrt=(n,k)=>{ const b=BLUT_TAB&&BLUT_TAB.blut&&BLUT_TAB.blut[n]; return typeof b==="string"&&b.indexOf(k)>=0; };
  // Farbreihe eines Stoffs: [dunkel, mittel, hell] (+ zweite Reihe: Funken, welkes Laub, kalte Lava).
  function blutPal(st,zweit){
    const p=BLUT_TAB&&BLUT_TAB.pal&&BLUT_TAB.pal[st];
    if(!Array.isArray(p)||p.length<3)return ["#5e0b12","#b8161f","#ff6a58"];
    return zweit&&p.length>=6?p.slice(3,6):p.slice(0,3);
  }
  // Eine Farbe -> drei Stufen (fuer Bausteine: jede Steinfarbe bekommt Schatten und Licht).
  function blutStufenAus(f){
    const n=parseInt(String(f).slice(1),16); if(!isFinite(n))return ["#5e0b12","#b8161f","#ff6a58"];
    const r=(n>>16)&255,g=(n>>8)&255,b=n&255, hex=(a,b2,c)=>"#"+[a,b2,c].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
    return [hex(r*0.45,g*0.45,b*0.45),hex(r,g,b),hex(r+(255-r)*0.55,g+(255-g)*0.55,b+(255-b)*0.55)];
  }
  // EREIGNIS -> MENGE (dieselbe Abbildung wie stufeNachSchalter() in lib/battle/kreatur-stoff.ts, Test haelt beide gleich).
  function blutMengeFuer(stufe,menge,stoff){
    if(stufe==="nichts")return {stufe,nass:false,klein:false};
    if(menge==="aus")return blutTrocken(stoff)?{stufe,nass:false,klein:true}:{stufe:"nichts",nass:false,klein:true};
    if(menge==="wenig"&&stufe==="viel")return {stufe:"wenig",nass:blutNass(stoff),klein:false};
    return {stufe,nass:blutNass(stoff),klein:false};
  }
  // EIGENER ZUFALL (nie rr()): xorshift32, gesaet aus Effekt-Nummer und Ort.
  let blutNr=0;
  function blutZufall(saat){ let a=(saat>>>0)||0x9e3779b9; return ()=>{ a^=a<<13; a>>>=0; a^=a>>>17; a^=a<<5; a>>>=0; return a/4294967296; }; }
  // BILDER: faul geladen (erst wenn eine Kampf-Arena zeichnet), relativ zur Seite wie A_TEILE.
  const blutBildSpeicher=new Map();
  function blutBild(datei){
    let im=blutBildSpeicher.get(datei);
    if(im===undefined){ im=null; try{ im=new Image(); im.src="/sprites/arena/"+datei+".png"; }catch{ im=null; } blutBildSpeicher.set(datei,im); }
    return im&&im.complete&&im.naturalWidth>0?im:null;
  }
  let blutVorgeladen=false;
  function blutVorladen(){ if(blutVorgeladen||!BLUT_AKTIV)return; blutVorgeladen=true; for(const k in BLUT_FX)blutBild(BLUT_FX[k].datei); }
  // DREI-STUFEN-TOENUNG: Grauwert < 0,5 mischt dunkel -> mittel, darueber mittel -> hell. Einmal je Streifen und
  // Farbreihe auf einer Offscreen-Leinwand, zwischengespeichert (gedeckelt). Gesperrte Leinwand: Rueckfall Multiply.
  const blutTonSpeicher=new Map();
  function blutGetoent(datei,pal){
    const key=datei+"|"+pal.join(",");
    let c=blutTonSpeicher.get(key);
    if(c!==undefined)return c;
    const im=blutBild(datei); if(!im)return null;
    c=null;
    try{
      const w=im.naturalWidth,h=im.naturalHeight, lw=document.createElement("canvas"); lw.width=w; lw.height=h;
      const lx=lw.getContext("2d",{willReadFrequently:true}); lx.imageSmoothingEnabled=false; lx.drawImage(im,0,0);
      const st=pal.map(f=>{ const n=parseInt(String(f).slice(1),16); return [(n>>16)&255,(n>>8)&255,n&255]; });
      try{
        const d=lx.getImageData(0,0,w,h), px=d.data;
        for(let i=0;i<px.length;i+=4){
          if(!px[i+3])continue;
          const L=(px[i]*0.3+px[i+1]*0.59+px[i+2]*0.11)/255;
          const a=L<0.5?st[0]:st[1], b=L<0.5?st[1]:st[2], k=L<0.5?L*2:(L-0.5)*2;
          px[i]=a[0]+(b[0]-a[0])*k; px[i+1]=a[1]+(b[1]-a[1])*k; px[i+2]=a[2]+(b[2]-a[2])*k;
        }
        lx.putImageData(d,0,0);
      }catch{
        lx.globalCompositeOperation="multiply"; lx.fillStyle=pal[1]; lx.fillRect(0,0,w,h);
        lx.globalCompositeOperation="destination-in"; lx.drawImage(im,0,0);
      }
      c=lw;
    }catch{ c=null; }
    if(blutTonSpeicher.size>=240)blutTonSpeicher.clear();
    blutTonSpeicher.set(key,c);
    return c;
  }
  // KONTUR (Review 07.12.): Splitter und Glut sind klein und haben die Farben von Stein- und Lavakulissen; ohne Rand
  // verschwinden sie dort. Ein dunkler 1-Punkt-Rand um die Form, je Streifen EINMAL berechnet (haengt nur an der
  // Deckkraft, nicht an der Farbe: hoechstens ein Eintrag je Streifen), vor dem Teil gezeichnet. Gesperrte Leinwand: kein Rand.
  const blutRandSpeicher=new Map();
  function blutRand(d){
    let c=blutRandSpeicher.get(d.datei);
    if(c!==undefined)return c;
    const im=blutBild(d.datei); if(!im)return null;
    c=null;
    try{
      const w=im.naturalWidth,h=im.naturalHeight, lw=document.createElement("canvas"); lw.width=w; lw.height=h;
      const lx=lw.getContext("2d",{willReadFrequently:true}); lx.drawImage(im,0,0);
      const q=lx.getImageData(0,0,w,h).data, aus=lx.createImageData(w,h), z=aus.data;
      const voll=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&q[(y*w+x)*4+3]>40;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if(voll(x,y))continue;
        const fx=x%d.w;   // nicht ueber die Bildgrenze im Streifen greifen
        if((fx>0&&voll(x-1,y))||(fx<d.w-1&&voll(x+1,y))||voll(x,y-1)||voll(x,y+1)){ const i=(y*w+x)*4; z[i]=14; z[i+1]=9; z[i+2]=7; z[i+3]=190; }
      }
      lx.clearRect(0,0,w,h); lx.putImageData(aus,0,0); c=lw;
    }catch{ c=null; }
    blutRandSpeicher.set(d.datei,c);
    return c;
  }
  // EINE SCHICHT = Listen + Zeichner. Die Kampf-Arena (TDM, Battlefield) hat eine (blutKampf, Uhr blutKampfUhr), die
  // Mini-DM-Buehne eine eigene (80-01, Uhr der Buehne). Ein Teil ist ein abgespielter Streifen; was liegen bleibt
  // (Flecken, Lache, Truemmer, Laub), wandert nach dem Abspielen unter die Figuren.
  function blutSchichtNeu(){
    let oben=[], flecken=[], lachen=[], wartend=[];
    const deckeln=(liste,n)=>{ if(liste.length>n)liste.splice(0,liste.length-n); };
    function teil(o){ oben.push(o); deckeln(oben,BLUT_DECKEL.oben); }
    // Ein Teil an seinen Ort: landende Streifen (Tropfen, Splitter, Spritzer) legen ihre Bodenzeile auf die Fusslinie
    // (+ Tiefe), freie (Fontaene, Funken, Glanz, Rauch) haengen am Trefferpunkt.
    function setze(m,o,t0,k,dir){
      const rauch=o.fx==="@rauch", d=rauch?null:BLUT_FX[o.fx];
      if(!d&&!rauch)return;
      const kk=k*(o.k||1);
      const x=m.x+dir*(o.dx||0)*k;
      const y=o.frei||rauch?m.y+(o.dy||0)*k:m.fuss+(o.tief||0)*k-(d.boden-d.ay)*kk;
      teil({fx:o.fx,pal:o.pal,kalt:o.kalt||null,x,y,dir:o.dir||dir,k:kk,t0:t0+(o.dt||0),ziel:o.ziel||null,
        glueh:!!o.glueh,alpha:o.alpha||1,fleckS:m.fleckS,farbe:o.farbe||null});
    }
    // REZEPT je Stoff und Stufe (Konzept Abschnitt 2 bis 4; Mockup stoffEffekt()/todUnten()/todOben()).
    function erzeuge(m,jetzt){
      // m.wie: nur die Sonde (Sichtpruefung) -- Stoff und Farben einer anderen Figur an diesem Kaempfer zeigen.
      const wer=m.wie||m.name, st=blutStoffVon(wer), tod=m.stufe==="tod";
      const mg=blutMengeFuer(m.stufe,blutMenge,st);
      if(mg.stufe==="nichts")return;
      // Eingebackenes Blut in der Animation (QS-Datei): fuer dieses Ereignis kein zusaetzliches Blut, Trockenes bleibt.
      const nass=mg.nass&&!blutGesperrt(wer,tod?"d":"t");
      const viel=mg.stufe==="viel", z=blutZufall(((++blutNr)*2654435761)^Math.round(m.x*13+m.fuss*7));
      const k=(m.k||1)*(mg.klein?0.8:1), dir=m.dir<0?-1:1, t0=m.ab!=null?m.ab:jetzt;
      m.fleckS=blutMenge==="voll"?8:4;
      const pal=blutPal(st), zweit=blutPal(st,true), eigen=BLUT_TAB&&BLUT_TAB.farben&&BLUT_TAB.farben[wer];
      const p=(Array.isArray(eigen)&&eigen.length===3&&st!=="bausteine")?eigen:pal;
      const S=(o)=>setze(m,o,t0,k,dir);
      // Lache etwa so breit wie die Figur (Mockup), bei "wenig" halb so gross wie bei "voll".
      const lacheK=blutMenge==="wenig"?0.42:0.7;
      const tropfen=(n)=>{ if(m.wand)return; for(let i=0;i<n;i++)S({fx:"tropfen",pal:p,ziel:"fleck",dx:8+z()*26,tief:z()*10-3,dt:0.04+z()*0.18}); };   // P8e: an der Mauer fliegen keine Tropfen (ihr Bogen ginge in die Tribuene)
      const rauch=(farbe,n,dy)=>{ for(let i=0;i<n;i++)S({fx:"@rauch",farbe,frei:true,dx:(z()-0.5)*14,dy:(dy||-4)-z()*10,dt:z()*0.3}); };
      const splitterFx=st==="metall"?"metallsplitter":(st==="eis"||st==="kristall")?"eissplitter":"splitter";
      if(st==="rot"||st==="gruen"||st==="blau"||st==="schwarzrot"||st==="gold"){
        if(!nass)return;
        if(!tod){
          // Der Spritzer fliegt und vergeht; liegen bleiben die Tropfen (Flecken etwa 8 s).
          if(!m.wand)S({fx:viel?"spritzer_gross":(m.anteil>=0.15?"spritzer_mittel":"spritzer_klein"),pal:p,dx:2,tief:z()*4-1});   // P8e: an der Mauer kein fliegender Spritzer
          tropfen(viel?3+Math.floor(z()*2):(z()<0.5?1:2));
          if(viel&&!m.wand)S({fx:"fontaene",pal:p,frei:true,dx:-2,dy:0,dt:0.04});
          if(st==="schwarzrot")rauch("#12070a",viel?2:1);
          if(st==="gold")S({fx:"glanz",pal:p,frei:true,dx:10,dy:-6,glueh:true,k:viel?1.2:0.9});
        }else{
          S({fx:"lache",pal:p,ziel:"lache",frei:true,dx:0,dy:(m.fuss-m.y)+2,k:lacheK,dt:0.2});
          tropfen(2);
          if(st==="schwarzrot")rauch("#12070a",3,4);
          if(st==="gold")for(let i=0;i<3;i++)S({fx:"glanz",pal:p,frei:true,dx:(z()-0.5)*30,dy:-8-i*8,dt:0.5+i*0.6,glueh:true});
        }
      }else if(st==="oel"){
        if(!tod){
          if(nass){ S({fx:m.anteil>=0.15||viel?"spritzer_mittel":"spritzer_klein",pal:p,dx:2}); tropfen(viel?2:1); }
          S({fx:"funken",pal:zweit,frei:true,dx:4,dy:0,glueh:true,k:mg.klein?0.7:viel?1.3:1});
          if(viel&&nass)rauch("#2a2a2e",2);
        }else{
          if(nass){ S({fx:"lache",pal:p,ziel:"lache",frei:true,dx:0,dy:(m.fuss-m.y)+2,k:lacheK,dt:0.25}); rauch("#2a2a2e",3,4);
            // Die Oellache schillert (Mockup "Funken und Oel"): kurze Glanzlichter in Tuerkis und Violett.
            for(let i=0;i<2;i++)S({fx:"glanz",pal:["#1e6a66","#3fd0c0","#e6c8ff"],frei:true,dx:(z()-0.5)*28,dy:(m.fuss-m.y)-2,dt:1.4+i*0.7,glueh:true,k:0.7}); }
          for(let i=0;i<(mg.klein?2:4);i++)S({fx:"funken",pal:zweit,frei:true,dx:(z()-0.3)*18,dy:4+z()*10,dt:i*0.55+z()*0.2,glueh:true,k:0.8});
        }
      }else if(st==="stein"||st==="metall"||st==="eis"||st==="kristall"){
        S({fx:splitterFx,pal:p,ziel:"fleck",dx:2,k:tod?1.5:viel?1.35:1.15});
        if(viel||tod)S({fx:splitterFx,pal:p,ziel:"fleck",dx:4,dir:-dir,k:1.05,dt:0.06});
        if(st==="metall")S({fx:"funken",pal:zweit,frei:true,dx:4,glueh:true,k:viel||tod?1.2:0.9});
        if(st==="stein"&&!mg.klein)rauch("#b8a58a",viel||tod?2:1,8);
        if(tod)S({fx:"truemmer",pal:p,ziel:"lache",dx:0,tief:2,k:mg.klein?0.8:1.1,dt:0.2});
      }else if(st==="lava"){
        S({fx:"glut",pal,ziel:"fleck",dx:2,glueh:true,k:tod?1.4:viel?1.3:1.1});
        S({fx:"funken",pal,frei:true,dx:4,glueh:true,k:mg.klein?0.6:0.9});
        if(tod){
          S({fx:"glut",pal,ziel:"fleck",dx:4,dir:-dir,dt:0.1,glueh:true});
          // Erkaltende Lava: die Lache glueht und wird in ~3 s zu dunkler Kruste (bei "aus" keine Lache).
          if(blutMenge!=="aus")S({fx:"lache",pal,kalt:zweit,ziel:"lache",frei:true,dx:0,dy:(m.fuss-m.y)+2,k:lacheK*0.9,dt:0.15});
        }
      }else if(st==="blaetter"){
        if(!tod){
          S({fx:"blaetter",pal:p,ziel:"fleck",dx:2,k:viel?1.2:mg.klein?0.8:1});
          if(viel)S({fx:"blaetter",pal:p,ziel:"fleck",dx:6,dir:-dir,k:0.9,dt:0.08});
        }else{
          // Welken (Mockup "Bluschel"): Blueten fliegen, das Laub wird gelb, dann braun; der Laubhaufen bleibt liegen.
          S({fx:"blaetter",pal:["#a8466c","#f3a8c2","#ffe6f0"],ziel:"fleck",dx:2});
          S({fx:"blaetter",pal:["#7a6a1a","#c9a03a","#e6d36a"],ziel:"fleck",dx:-4,dir:-dir,dt:0.45});
          S({fx:"blaetter",pal:zweit,ziel:"lache",dx:0,dt:0.9,k:1.2});
          S({fx:"blaetter",pal:zweit,ziel:"lache",dx:2,dir:-dir,dt:1.1,k:1.1});
        }
      }else if(st==="bausteine"){
        const farben=(Array.isArray(eigen)&&eigen.length>=2?eigen:[pal[1]]).map(blutStufenAus);
        const n=tod?(mg.klein?3:6):viel?3:2;
        for(let i=0;i<n;i++)S({fx:"bausteine",pal:farben[i%farben.length],ziel:tod?"lache":"fleck",dx:z()*12,dir:i%2&&(tod||viel)?-dir:dir,dt:i*0.07+(tod?i*0.05:0),k:1.05+z()*0.3});
      }
    }
    function melden(m,jetzt){
      if(!BLUT_AKTIV)return;
      blutVorladen();
      if(m.ab!=null&&m.ab>jetzt||typeof m.ort==="function"){ wartend.push(m); deckeln(wartend,BLUT_DECKEL.wartend); return; }
      try{ erzeuge(m,jetzt); }catch{}
    }
    // Faellige Meldungen der Mini-DM-Buehne: der Ort wird erst jetzt gelesen (die Figuren laufen).
    function faellige(jetzt){
      if(!wartend.length)return;
      const rest=[];
      for(const m of wartend){
        if(m.ab!=null&&m.ab>jetzt){ rest.push(m); continue; }
        try{ if(typeof m.ort==="function"){ const o=m.ort(); if(!o)continue; Object.assign(m,o); m.ort=null; } erzeuge(m,jetzt); }catch{}
      }
      wartend=rest;
    }
    function male(c,o,f,alpha,pal){
      if(o.fx==="@rauch"){
        const d=FX_BILD.fx_bodenstaub, bild=d&&fxQuelle("fx_bodenstaub",o.farbe);
        if(!bild)return;
        c.save(); c.imageSmoothingEnabled=false; c.globalAlpha=alpha*0.85;
        const ff=Math.min(d.bis,d.von+f);
        c.drawImage(bild,ff*d.w,0,d.w,d.h,Math.round(o.x-d.ax*o.k),Math.round(o.y-d.ay*o.k),Math.round(d.w*o.k),Math.round(d.h*o.k));
        c.restore(); return;
      }
      const d=BLUT_FX[o.fx], bild=d&&blutGetoent(d.datei,pal||o.pal);
      if(!bild)return;
      c.save(); c.imageSmoothingEnabled=false; c.globalAlpha=alpha;
      c.translate(Math.round(o.x),Math.round(o.y)); if(o.dir<0)c.scale(-1,1);
      const zx=Math.round(-d.ax*o.k), zy=Math.round(-d.ay*o.k), zw=Math.round(d.w*o.k), zh=Math.round(d.h*o.k);
      const rand=d.rand?blutRand(d):null;
      if(rand)c.drawImage(rand,f*d.w,0,d.w,d.h,zx,zy,zw,zh);
      if(o.glueh)c.globalCompositeOperation="lighter";
      c.drawImage(bild,f*d.w,0,d.w,d.h,zx,zy,zw,zh);
      c.restore();
    }
    function obenZeichnen(c,jetzt){
      if(!BLUT_AKTIV)return;
      faellige(jetzt);
      if(!oben.length)return;
      const bleibt=[];
      for(const o of oben){
        const dt=jetzt-o.t0;
        if(dt<0){ if(dt>-30)bleibt.push(o); continue; }   // noch nicht dran (Mini-DM-Takt); Uhr sprang zurueck: weg
        const rauch=o.fx==="@rauch", d=rauch?FX_BILD.fx_bodenstaub:BLUT_FX[o.fx];
        if(!d)continue;
        const n=rauch?4:d.n, fps=rauch?6:d.fps, dauer=n/fps, f=Math.min(n-1,Math.floor(dt*fps));
        if(dt>=dauer){
          if(o.ziel==="fleck"){ o.tAb=jetzt; flecken.push(o); deckeln(flecken,BLUT_DECKEL.flecken); }
          else if(o.ziel==="lache"){ o.tAb=jetzt; lachen.push(o); deckeln(lachen,BLUT_DECKEL.lachen); }
          continue;
        }
        male(c,o,f,o.alpha*(rauch?1-dt/dauer*0.6:1));
        bleibt.push(o);
      }
      oben=bleibt;
    }
    function boden(c,jetzt){
      if(!BLUT_AKTIV||(!lachen.length&&!flecken.length))return;
      for(const o of lachen){
        const d=BLUT_FX[o.fx]; if(!d)continue;
        if(o.kalt){ const q=Math.max(0,Math.min(1,(jetzt-o.tAb)/3)); male(c,o,d.n-1,o.alpha*(1-q)); if(q>0)male(c,o,d.n-1,o.alpha*q,o.kalt); }
        else male(c,o,d.n-1,o.alpha);
      }
      if(flecken.length){
        flecken=flecken.filter(o=>jetzt-o.tAb<(o.fleckS||8)&&jetzt-o.tAb>-1);
        for(const o of flecken){
          const d=BLUT_FX[o.fx]; if(!d)continue;
          const rest=(o.fleckS||8)-(jetzt-o.tAb);
          male(c,o,d.n-1,o.alpha*Math.max(0,Math.min(1,rest/1.5)));
        }
      }
    }
    function leeren(){ oben=[]; flecken=[]; lachen=[]; wartend=[]; }
    return {melden,boden,oben:obenZeichnen,leeren,stand:()=>({oben:oben.length,flecken:flecken.length,lachen:lachen.length,wartend:wartend.length})};
  }
  // KAMPF-ARENA (TDM, Battlefield, Zwei-Seiten-Kampf): eigene Anzeige-Uhr, laeuft, solange das Spiel laeuft oder
  // vorbei ist (Pause haelt auch die Effekte an), in Wandzeit (natuerliches Tempo, unabhaengig von Tempo 2x/4x).
  // Groesse der Streifen in der Kampf-Arena: die Figuren stehen dort rund 64 Leinwandpunkte hoch, die Streifen sind auf
  // 32 bis 104 Punkte bestellt; 1,25 bringt das Verhaeltnis Spritzer zu Figur auf das des Mockups.
  const BLUT_K_KAMPF=1.25;
  const blutKampf=blutSchichtNeu();
  const blutTotGezeigt=new WeakSet();
  let blutKampfUhr=0, blutKampfLetzt=0;
  function blutKampfTakt(){
    let ms=0; try{ ms=performance.now(); }catch{ return; }
    const dt=blutKampfLetzt?Math.max(0,Math.min(0.1,(ms-blutKampfLetzt)/1000)):0;
    blutKampfLetzt=ms;
    // Nach dem Abpfiff (done) laufen die letzten Effekte zu Ende (die Lache des letzten K.o. breitet sich noch aus);
    // nur die Pause haelt sie an.
    if((running||done)&&!schnelldurchAktiv)blutKampfUhr+=dt;
  }
  // P8e (nur Anzeige): Blut liegt und fliegt nur auf dem Boden der gemalten TDM-Buehne, nie auf Bande, Tribuene oder davor. Mit dem groesseren Feld stehen Figuren dicht an den Raendern; ein achteckiger
  // Ausschnitt (Boden 28 x 18 m, Ecken abgeschnitten, 0,3 m Rand) begrenzt die Blut-Schicht. Ohne Stempel (Hebel tdmFlaeche("alt")) oder ohne gemalte Buehne: wie vorher.
  function blutBodenKlemme(kr,fn){
    if(!(kr&&kr.gemalt&&disc==="tdm"&&typeof tdmFlaecheAktiv==="function"&&tdmFlaecheAktiv())){ fn(); return; }
    const B=KERN_BUEHNEN.tdm, r=0.3, c=2.2, P=[[c,r],[B.breite-c,r],[B.breite-r,c],[B.breite-r,B.tiefe-c],[B.breite-c,B.tiefe-r],[c,B.tiefe-r],[r,B.tiefe-c],[r,c]];
    ctx.save();
    try{
      ctx.beginPath();
      P.forEach((q,i)=>{ const b=kernProjekt(kr,q[0],q[1]); if(i)ctx.lineTo(b[0],b[1]); else ctx.moveTo(b[0],b[1]); });
      ctx.closePath(); ctx.clip(); fn();
    }finally{ ctx.restore(); }
  }
  // Ort eines Kaempfers fuer den Effekt: Trefferpunkt auf Brusthoehe, Fusslinie, Flugrichtung vom Angreifer weg.
  function blutOrt(A,Z){
    const dir=(A&&A!==Z&&isFinite(A.x)&&Z.x<A.x)?-1:1;
    // P8e (nur Anzeige): wer dicht an der hinteren oder seitlichen Mauer der gemalten TDM-Buehne steht (groesseres Feld), bekommt keinen fliegenden Spritzer, keine Tropfen und keine Fontaene (nur die Lache beim K.o.): der Bogen ginge ueber die Bande in die Tribuene (hinten, vorn und an den Seiten).
    const wand=typeof tdmFlaecheAktiv==="function"&&tdmFlaecheAktiv()&&disc==="tdm"&&kernAktuell&&kernAktuell.gemalt&&(Z.y<100||Z.y>380||Z.x<110||Z.x>W-110);
    return {x:Z.x-dir*6,y:Z.y-14,fuss:Z.y+17,dir,wand:!!wand};
  }
  // TREFFER: hpVorher = LP vor dem Schlag; Stufe nach dem, was wirklich an den LP ankam (Schild schluckt mit).
  // Quick-Sim (schnelldurchAktiv): tausende Ereignisse in Sekunden bei stehender Effekt-Uhr -- nichts melden (wie der Ton
  // in 61-01), sonst spielen danach bis zu 90 veraltete Teile auf einmal ab (Review 07.12.).
  function blutTreffer(A,Z,hpVorher,crit){
    if(stumm||!BLUT_AKTIV||schnelldurchAktiv||!Z||!Z.n)return;
    try{
      // Wer getroffen wird, steht (wieder): der naechste K.o. darf seinen Tod zeigen (Respawn, neues Gefecht).
      if(!Z.down)blutTotGezeigt.delete(Z);
      const echt=Math.max(0,(hpVorher||0)-(Z.hp||0)), max=Math.max(1,Z.max||1);
      if(!(echt>0))return;
      const viel=grosserTreffer(hpVorher,Z.hp,echt,max,!!crit);
      blutKampf.melden({stufe:viel?"viel":"wenig",name:Z.n,anteil:echt/max,k:BLUT_K_KAMPF,...blutOrt(A,Z)},blutKampfUhr);
    }catch{}
  }
  // TOD: einmal je Ausschaltung (schalteAus und die Replay-Stellen koennen beide melden).
  function blutTod(A,Z){
    if(stumm||!BLUT_AKTIV||schnelldurchAktiv||!Z||!Z.n||blutTotGezeigt.has(Z))return;
    try{
      blutTotGezeigt.add(Z);
      blutKampf.melden({stufe:"tod",name:Z.n,anteil:1,k:BLUT_K_KAMPF,...blutOrt(A,Z)},blutKampfUhr);
    }catch{}
  }
  // SCHALTER BLUTMENGE: [data-blutmenge] in der Bedienleiste (#p2 .ctrl) und in der Mini-DM-Leiste (#mdffaCtrl).
  let blutSchalterDisc=null, blutSchalterBereit=false;
  function blutMengeSetzen(m){
    if(!BLUT_MENGEN.includes(m))return;
    blutMenge=m;
    try{ localStorage.setItem(BLUT_SPEICHER,m); }catch{}
    blutSchalterText();
  }
  function blutSchalterText(){
    try{
      for(const b of document.querySelectorAll("[data-blutmenge] button[data-m]"))b.setAttribute("aria-pressed",String(b.getAttribute("data-m")===blutMenge));
    }catch{}
  }
  function blutSchalterPflegen(){
    if(blutSchalterDisc===disc&&blutSchalterBereit)return;
    blutSchalterDisc=disc;
    try{
      if(typeof document==="undefined"||!document.querySelectorAll)return;
      const gruppen=document.querySelectorAll("[data-blutmenge]");
      if(!blutSchalterBereit){
        blutSchalterBereit=true;
        for(const g of gruppen)if(g.addEventListener)g.addEventListener("click",(ev)=>{
          const b=ev.target&&ev.target.closest?ev.target.closest("button[data-m]"):null;
          if(b)blutMengeSetzen(b.getAttribute("data-m"));
        });
      }
      const kampf=disc==="tdm"||disc==="battlefield"||disc==="mini-dm";
      for(const g of gruppen)g.hidden=!BLUT_AKTIV||!(g.getAttribute("data-blutmenge")==="mini-dm"||kampf);
      blutSchalterText();
    }catch{}
  }
  // SONDE (window.__arena.blutProbe): Stand der Listen, Stoff je Kaempfer, Schalter setzen, Effekt ausloesen
  // (Sichtpruefung/Aufnahmen). Wirkt nur auf die Anzeige.
  function blutProbe(o){
    o=o||{};
    if(o.menge)blutMengeSetzen(o.menge);
    if(o.leeren)blutKampf.leeren();
    if(o.ausloesen&&Array.isArray(U)){
      const a=o.ausloesen, Z=U.find(u=>u&&(u.n===a.name||u.id===a.id));
      if(Z){
        const A=U.find(u=>u&&u!==Z&&u.side!==Z.side&&!u.down)||null;
        const stufe=a.stufe==="tod"||a.stufe==="viel"?a.stufe:"wenig";
        if(BLUT_AKTIV)blutKampf.melden({stufe,name:Z.n,wie:typeof a.wie==="string"?a.wie:null,anteil:a.anteil!=null?a.anteil:(stufe==="viel"?0.4:0.1),k:BLUT_K_KAMPF,...blutOrt(A,Z)},blutKampfUhr);
      }
    }
    return {aktiv:BLUT_AKTIV, menge:blutMenge, uhr:blutKampfUhr, stand:blutKampf.stand(),
      bilder:Object.keys(BLUT_FX).filter(k=>!!blutBild(BLUT_FX[k].datei)).length, streifen:Object.keys(BLUT_FX).length,
      W, H, stoffe:Array.isArray(U)?U.map(u=>({n:u.n,stoff:blutStoffVon(u.n),seite:u.side,down:!!u.down,x:Math.round(u.x),y:Math.round(u.y)})):[]};
  }

  function zeichneEffekte(dt){
    for(const e of EFFEKTE)e.t+=dt;
    EFFEKTE=EFFEKTE.filter(e=>e.t<e.dauer);
    for(const e0 of EFFEKTE){
      const e=kernAktuell?kernEffekt(kernAktuell,e0):e0; // Raute: Stellen als Bildpunkte (flache Kopie je Bild), sonst unveraendert
      const a=1-e.t/e.dauer;
      const farbe=e.seite===0?"242,160,61":"69,176,201";
      ctx.save();
      if(e.typ==="hieb"&&zeichneHiebBild(e,farbe,Math.atan2(e.y-e.uy,e.x-e.ux))){
        /* PixelLab-Bogen gezeichnet (s. zeichneHiebBild) */
      } else if(e.typ==="hieb"){
        const w=Math.atan2(e.y-e.uy,e.x-e.ux);
        const r=(e.schwer?34:24)*(0.6+0.4*(1-a));
        ctx.strokeStyle="rgba("+farbe+","+(a*0.95)+")";
        ctx.lineWidth=e.schwer?5:3;ctx.lineCap="round";
        ctx.beginPath();ctx.arc(e.x,e.y,r,w-1.25,w+1.25);ctx.stroke();
        if(e.schwer){ctx.strokeStyle="rgba(255,255,255,"+(a*0.6)+")";ctx.lineWidth=1.5;
          ctx.beginPath();ctx.arc(e.x,e.y,r+5,w-1.0,w+1.0);ctx.stroke();}
      } else if(e.typ==="spur"){
        const g=ctx.createLinearGradient(e.x,e.y,e.x2,e.y2);
        g.addColorStop(0,"rgba("+farbe+",0)");g.addColorStop(1,"rgba("+farbe+","+(a*0.8)+")");
        ctx.strokeStyle=g;ctx.lineWidth=9*a+2;ctx.lineCap="round";
        ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x2,e.y2);ctx.stroke();
      } else if(e.typ==="welle"){
        const r=e.r*(1-a);
        ctx.strokeStyle="rgba("+farbe+","+(a*0.85)+")";ctx.lineWidth=4*a+1;
        ctx.beginPath();ctx.arc(e.x,e.y,r,0,6.283);ctx.stroke();
        ctx.strokeStyle="rgba(255,255,255,"+(a*0.4)+")";ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(e.x,e.y,r*0.7,0,6.283);ctx.stroke();
      } else if(e.typ==="kuppel"){
        const r=26+6*(1-a);
        ctx.strokeStyle="rgba(126,194,255,"+(a*0.9)+")";ctx.lineWidth=2.5;
        ctx.beginPath();ctx.arc(e.x,e.y-6,r,0,6.283);ctx.stroke();
        ctx.fillStyle="rgba(126,194,255,"+(a*0.14)+")";
        ctx.beginPath();ctx.arc(e.x,e.y-6,r,0,6.283);ctx.fill();
      } else if(e.typ==="strahl"){
        ctx.strokeStyle="rgba("+farbe+","+(a*0.9)+")";ctx.lineWidth=7*a+2;ctx.lineCap="round";
        ctx.beginPath();ctx.moveTo(e.x,e.y);ctx.lineTo(e.x2,e.y2);ctx.stroke();
      }
      ctx.restore();
    }
  }

  // DIE FRONT ALS LINIE AM BODEN (T-5, Fable-Ideen Arena/I-Spy 30.09., Klasse A: reine
  // Zeichnung, liest nur teamFront() -- einen Wert, den die Formationsleine seit dem
  // 13.09.-Fund ohnehin schon je Tick berechnet, keine neue Simulationszahl). Nur TDM: bei
  // sechs gegen sechs ist das die einzige Arena-Kopfzahl, in der "Fronten druecken"
  // (Vanguard/Breaker) ueberhaupt sichtbar waere (s. Dokument Abschnitt 3, T-5). Die Farbe
  // zeigt, welche Seite die Linie ZULETZT in die gegnerische Haelfte gedrueckt hat --
  // dafuer merkt sich draw() hier die x-Position des letzten Frames; "gedrueckt" heisst
  // "naeher an der gegnerischen Grundlinie", Heim drueckt also nach rechts (steigendes x),
  // Gast nach links (fallendes x). Bei reset() auf null gestellt (s. dort).
  let tdmFrontLetzteX=null, tdmFrontFarbe=null;

  // TDM T3 (21.12., Namensschilder ohne Ueberlappung): Stand der letzten Schilder-Zeichnung (nur Lesesonde `tdmSchilderStand`) und Hebel `tdmSchilder("alt")` (= die Entzerrung davor). Reine Zeichnung.
  let TDM_SCHILDER_STAND=null, TDM_SCHILDER_ALT=false;
  function draw(){
    ctx.clearRect(0,0,W,H);
    kernAktuell=null; // KERN-BUEHNE (61-00): nur die Kampf-Zeichnung unten setzt die Raute, jede andere Disziplin bleibt ohne
    blutSchalterPflegen(); // BLUT-EFFEKTE: Schalter Blutmenge nur in TDM/Battlefield/Mini-DM sichtbar (nur bei Disziplinwechsel)
    // <hash-aus> Marke der Kopfleiste (61-35) gilt nur fuer das Bild, das sie gezeichnet hat.
    if(cv.dataset&&cv.dataset.fortsetzungOhneKopf)delete cv.dataset.fortsetzungOhneKopf;
    if(cv.dataset&&cv.dataset.duellTafel)delete cv.dataset.duellTafel;
    if(cv.dataset&&cv.dataset.fortsetzungRuhig)delete cv.dataset.fortsetzungRuhig;
    if(cv.dataset&&cv.dataset.einblenderMax)delete cv.dataset.einblenderMax;
    // </hash-aus>
    // <hash-aus> BATTLEFIELD ISO (22.12., 61-22): eigene Raute fuer den Fuenf-Punkte-Pod, nur mit Schalter; alles darunter bleibt die alte Ansicht.
    if(bfIsoAktiv()){ bfIsoZeichnen(); return; }
    // </hash-aus>
    // TEAM-FEIER-WACKELN (Konzept team-publikum-feiermomente 2.5): mitTeamFeierWackeln() ruft
    // die Chassis-Zeichnung ohne laufende grosse Feier unveraendert direkt auf, s. dort.
    if(istFeldspiel(disc)&&HS&&feldspielDisc==="hockey"){mitTeamFeierWackeln(zeichneHockeyShootout);return;} // HOCKEY-SHOOTOUT (29.11.)
    if(istFeldspiel(disc)&&BD&&feldspielDisc==="basketball"){mitTeamFeierWackeln(zeichneDreier);return;} // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(istFeldspiel(disc)&&GF&&feldspielDisc==="football"){mitTeamFeierWackeln(zeichneGoalline);return;} // FOOTBALL-GOAL-LINE-STAND (30.11.)
    if(istFeldspiel(disc)){mitTeamFeierWackeln(zeichneFeldspielMitKamera);return;} // KAMERA-MODUL (ohne kamera-Block: Totale)
    if(istBuehne(disc)){mitTeamFeierWackeln(zeichneBuehne); zeichneBuehneZwischenstand(); return;}
    if(istBahn(disc)){ if(sgzAnschlussAktiv()){ sgzAnschlussZeichnen(); return; }   // STAFFEL „GROSS“ (84-03): Iso-Welt, Rangturm, Regie
      mitTeamFeierWackeln(bahnCanyonAktiv?zeichneCanyon:zeichneSpurt);return;}
    // KERN-BUEHNE (B1, 12.12.): TDM zeichnet in der Raute (61-00). `kr` ist die Kamera oder null (alte Draufsicht); `PK` legt einen
    // Koerperpunkt der Simulation ins Bild, ohne Kamera ist es die Identitaet (dieselben Zahlen wie vorher).
    kernAktuell=null;
    const kr=kernBuehneBereit();
    kernAktuell=kr;
    const PK=kr?((x,y)=>kernKoerper(kr,x,y)):((x,y)=>[x,y]);
    if(kr)kernBodenZeichnen(kr); else zeichneBoden();
    if(KP)zeichneKontrollpunkt();
    // BLUT-EFFEKTE: Flecken, Lachen, Truemmer und Laub liegen auf dem Boden, unter Linien und Figuren.
    blutKampfTakt();
    if(kr)blutBodenKlemme(kr,()=>kernBodenMatrix(kr,()=>blutKampf.boden(ctx,blutKampfUhr))); else blutKampf.boden(ctx,blutKampfUhr);
    if(disc==="tdm"&&!tdmEinlaufLauf){
      const frontX=(teamFront(0)+teamFront(1))/2;
      if(tdmFrontLetzteX!=null && Math.abs(frontX-tdmFrontLetzteX)>0.05){
        tdmFrontFarbe=frontX>tdmFrontLetzteX?0:1;
      }
      tdmFrontLetzteX=frontX;
      const frontFarbe=tdmFrontFarbe===0?css("--home"):tdmFrontFarbe===1?css("--away"):"rgba(255,255,255,.5)";
      ctx.save();
      ctx.strokeStyle=frontFarbe;ctx.globalAlpha=.3;ctx.lineWidth=3;ctx.setLineDash([2,10]);ctx.lineCap="round";
      const fv0=kr?kernPunkt(kr,frontX,28):[frontX,28], fv1=kr?kernPunkt(kr,frontX,H-28):[frontX,H-28];
      ctx.beginPath();ctx.moveTo(fv0[0],fv0[1]);ctx.lineTo(fv1[0],fv1[1]);ctx.stroke();
      ctx.restore();
    }

    // ZIELLINIEN. Ein duenner Strich von jedem Kaempfer zu dem, den er gerade meint.
    //
    // BEFUND (Zielansage-Runde, 30.08.): diese Linien waren seit ihrer Einfuehrung
    // praktisch unsichtbar, und zwar nicht selten, sondern NIE. Die Bedingung lautete
    // `dist(u,tg)<=RANGE+6`, also 26 px — RANGE ist aber der Zuschlag AUF den Koerper,
    // nicht die ganze Reichweite (s. reichweiten(): reach=KOERPER_X+RANGE=78). Gleichzeitig
    // haelt die Entzerrung im Tick jedes Paar auf mindestens KOERPER_X=58 px in x ODER
    // KOERPER_Y=70 px in y auseinander. Zwei Figuren koennen also gar nicht auf 26 px
    // zusammenkommen — die Bedingung war unerfuellbar. Jetzt steht dort die Reichweite,
    // die der Kaempfer wirklich hat: die Linie erscheint genau dann, wenn er sein Ziel
    // auch erreichen kann (Fernkaempfer entsprechend weiter, was ihre Schussachse zeigt).
    //
    // DIE ANGESAGTE LINIE ist dieselbe Linie in der Fokusfarbe, kraeftiger, gestrichelt
    // und wandernd — und sie wird OHNE Reichweiten-Bedingung gezogen, ueber das ganze
    // Feld. Das ist der eigentliche Beleg fuers Fokusfeuer: man sieht die Striche
    // zusammenlaufen, sobald mehrere Kaempfer die Ansage uebernommen haben, und zwar schon
    // waehrend sie noch unterwegs sind, nicht erst wenn sie ankommen.
    const kfZ=kfZiel();
    const ohneLinien=typeof tdmDuellSicht==="function"&&!!tdmDuellSicht();   // TDM-Duellsicht: nur der Pfeil des Paars
    for(const u of ohneLinien||tdmEinlaufLauf?[]:U){
      if(u.down)continue;
      const tg=u.tgt;
      if(!tg||tg.down)continue;
      if(kfZ&&tg===kfZ&&u.side===0){
        ctx.save();
        ctx.strokeStyle=FOKUS_FARBE;ctx.globalAlpha=.7;ctx.lineWidth=2.5;
        ctx.setLineDash([9,6]);ctx.lineDashOffset=-(t*40)%15;
        const zl0=PK(u.x,u.y), zl1=PK(tg.x,tg.y);
        ctx.beginPath();ctx.moveTo(zl0[0],zl0[1]);ctx.lineTo(zl1[0],zl1[1]);ctx.stroke();
        ctx.restore();
      } else if(dist(u,tg)<=u.reach+6){
        ctx.strokeStyle=kampfSeitenFarbe(u.side);
        ctx.globalAlpha=.28;ctx.lineWidth=2;
        const zl0=PK(u.x,u.y), zl1=PK(tg.x,tg.y);
        ctx.beginPath();ctx.moveTo(zl0[0],zl0[1]);ctx.lineTo(zl1[0],zl1[1]);ctx.stroke();ctx.globalAlpha=1;
      }
    }
    let kfMarke=null;
    // KOLLISIONSVERMEIDUNG NAME/STATUS (Audit-Fund Phase 5, 28.09.): in dichten TDM-
    // Clustern lagen Name- und Statuszeile mehrerer Figuren deckungsgleich uebereinander,
    // weil beide immer am selben festen dy unter dem Fusspunkt haengen (s. schrift() weiter
    // unten) — im Beleg-Screenshot "mit der Linie" doppelt uebereinander, "Blessed Shield"
    // ueber "Krolach"/"Johanna". Grund: die Entzerrung im Tick garantiert nur dx>=58 ODER
    // dy>=70 zwischen zwei Figuren (s. Kommentar an den Ziellinien oben) — bei knappem dx
    // und fast gleichem dy (z.B. Nebeneinander in derselben Reihe) bleibt genug Ueberlapp
    // fuer einen 14-Zeichen-Namen bei 9,5 px (~80 px breit, zentriert). Reine Anzeige, kein
    // rr()/wert()/stepSim-Bezug: `labelPositionen` sammelt nur die schon in DIESEM Frame
    // gezeichneten Fusspunkte, und jede weitere Figur, die einem davon zu nahe kommt,
    // staffelt ihre eigene Beschriftung um eine Zeilenhoehe tiefer — einfacher Index-
    // Versatz statt echter Kraeftesimulation, wie von der Audit selbst vorgeschlagen.
    // Frei stehende Figuren (der Normalfall) bekommen Versatz 0 und damit exakt dieselbe
    // Position wie vorher.
    const LABEL_KLUSTER_DX=kr?30:80,LABEL_KLUSTER_DY=kr?9:30,LABEL_ZEILENHOEHE=10,LABEL_TEXT_SICHERHEIT=4; // Raute: Kuerzel statt Name (kernKuerzel), engere Staffelung; P8c (15.12.): auch in der Raute staffeln sich Kuerzel, die sich ueberlappen wuerden (drei Buchstaben ~ 26 px breit, eine Zeile 10 px hoch)
    const labelPositionen=[];
    // NACHTRAG (Review-Fund, 28.09., zweiter Durchgang): `labelPositionen` oben loest nur
    // Name/Status GEGEN Name/Status — es sagt nichts ueber die tatsaechlich gezeichnete
    // Textbreite. Die Schwebetexte weiter unten (`floatPositionen`) pruefen zwar mit echter
    // `ctx.measureText`-Breite gegen ANDERE Schweber, aber gegen KEINE Beschriftung — die
    // beiden Systeme waren bisher gegenseitig blind, obwohl Beschriftung und Schweber am
    // selben Fusspunkt haengen koennen (Beleg: Name "Krag'Zul" bei x=777.1 ueberlappte
    // Schaden "-27" bei x=751.8, gemessener Abstand -9.4px; Status "MIT DER LINIE" ueber
    // "+Schild 50"). `labelSchwebeBoxen` sammelt deshalb die ECHTE gezeichnete Box jeder
    // Name- und Statuszeile (Fusspunkt-x, tatsaechliche Zeilen-y, per ctx.measureText
    // gemessene Halbbreite) — gefuellt UNTEN, wenn schrift() ohnehin schon misst, damit hier
    // keine zweite Formel fuer dieselbe Breite entsteht. Die Schweberschleife weiter unten
    // liest dieses Array zusaetzlich zu floatPositionen. Nur EINE Richtung: Schweber weichen
    // Beschriftungen aus, nicht umgekehrt — Beschriftungen sind der Anker (sie stehen fast
    // immer fuer viele Frames am selben Platz), Schweber sind das transiente Element
    // (stepFloats() zieht sie jeden Frame weiter nach oben). Liesse man Beschriftungen
    // umgekehrt vor Schwebern ausweichen, wuerde der Anker bei jedem neuen Skill-Text
    // zittern statt ruhig zu stehen.
    const labelSchwebeBoxen=[];
    gesichtsMarken.length=0; schwebeBoxenAnzeige.length=0;   // die Marken werden beim Zeichnen der Figuren neu gesammelt
    // AUFKLAERUNGS-NEBEL (B-5, Fable-Ideen Arena/I-Spy 30.09., Klasse A: reine Zeichnung,
    // keine Wirkung auf Zielwahl/Treffer/Schaden -- nur eine Sicht-Buchhaltung, WER zuletzt
    // gesehen wurde). Nur Battlefield, nur aus Sicht der eigenen Seite (Seite 0, wie die
    // Zielansage auch nur fuer sie gilt): eine gegnerische Figur bleibt Silhouette, bis eine
    // eigene Figur ihr innerhalb von NEBEL_SICHT_RADIUS nahegekommen ist, danach
    // NEBEL_SICHT_DAUER_SEK lang scharf. `nebelSichtBis` ist ein neues Feld auf dem
    // Einheiten-Objekt (dieselbe Bauart wie u.lastHit), aber reine Anzeige-Buchhaltung --
    // kein Baustein ausser der Silhouette unten liest es, kein rr()/wert()/stepSim-Bezug.
    const NEBEL_SICHT_RADIUS=260, NEBEL_SICHT_DAUER_SEK=6;
    // POD: kein Nebel — im Vier-Team-FFA gibt es keine "eigene" Seite, aus deren Sicht er gilt.
    if(disc==="battlefield"&&!bfPodAktiv()){
      for(const z of U){
        if(z.side!==1)continue;
        for(const u of U){
          if(u.side!==0||u.down)continue;
          if(dist(u,z)<=NEBEL_SICHT_RADIUS){z.nebelSichtBis=t+NEBEL_SICHT_DAUER_SEK;break;}
        }
      }
    }
    const spaeteLabels=[];
    const hpStufenTags=[];
    // <hash-aus> LEBENSBALKEN TDM (30.12., Chris: der Verlust war nicht zu sehen): Merkliste, gezeichnet nach allen Figuren (reine Anzeige).
    const tdmBalken=[];
    // </hash-aus>
    // KERN-BUEHNE: Figuren nach Bodentiefe (hinten zuerst), die Eck-Saeulen laufen in derselben Rangfolge mit; Ring der Figur als Raute-Ellipse.
    const rgX=kr?kr.ringRx:16, rgY=kr?kr.ringRy:6, rgX2=kr?kr.ringRx*0.8125:13, rgY2=kr?kr.ringRy*0.75:4.5;
    if(kr)kernRequisitenBereitstellen(kr);
    // <hash-aus> TDM-Duellsicht (82-09): Ringe und Pfeil des gezeigten Paars liegen unter den Figuren.
    const duell=kr&&typeof tdmDuellSicht==="function"?tdmDuellSicht():null;
    if(duell)tdmDuellBodenMarken(kr,duell);
    // </hash-aus>
    // VERLETZUNG ALS MOMENT: solange die Meldung steht, werden Verursacher und Verletzter zuletzt gezeichnet (niemand verdeckt sie).
    const vm=tdmVmSteht(); let vmBild=null;
    let reihe=kr?kernTiefeSortiert(kr,U):U;
    if(duell)reihe=reihe.filter(u=>u!==duell.a&&u!==duell.z).concat(reihe.filter(u=>u===duell.a||u===duell.z));   // das Paar zuletzt: niemand verdeckt es
    if(vm){ const vorn=[vm.a,vm.z].filter(u=>u&&!tdmStrafeAus.has(u)); reihe=reihe.filter(u=>!vorn.includes(u)).concat(vorn); }
    // TDM Sammeln (82-12): die Gruppe aufgefaechert und zuletzt gezeichnet (niemand und nichts verdeckt sie); nur Bild.
    const samV=kr&&disc==="tdm"&&typeof tdmSamVersatz==="function"?tdmSamVersatz(kr):null;
    if(samV&&samV.size)reihe=reihe.filter(u=>!samV.has(u)).concat(reihe.filter(u=>samV.has(u)));
    for(const u of reihe){
      if(tdmStrafeAus.has(u))continue;   // P10: wer in der Zeitstrafe oder vom Platz ist, steht nicht auf dem Feld (nur TDM, 82-05)
      if(tdmEinlaufLauf&&tdmEinlaufVerborgen(u))continue;   // Einlauf (82-13): noch nicht durchs Tor
      const c=kampfSeitenFarbe(u.side);
      const imNebel=disc==="battlefield"&&!bfPodAktiv()&&u.side===1&&!u.down&&!((u.nebelSichtBis||0)>=t);
      let x=u.x,y=u.y;
      if(u.lunge>0&&u.tgt){const dx=u.tgt.x-u.x,dy=u.tgt.y-u.y,L=Math.hypot(dx,dy)||1;
        const k=u.lunge/0.16*9;x+=dx/L*k;y+=dy/L*k;}
      if(u.dodge>0){const k=Math.sin((1-u.dodge/0.26)*Math.PI)*15;x+=(u.dx||0)*k;y+=(u.dy||0)*k;}
      if(kr){ // Raute: erst die Saeulen, die weiter hinten stehen, dann diese Figur an ihrer Bildstelle
        kernRequisitenBis(kr,(vm&&u===vm.z)||(duell&&(u===duell.a||u===duell.z))||(samV&&samV.has(u))?1e12:kernTiefe(kr,u.x,u.y)-(u.down?1e4:0));
        const pp=kernKoerper(kr,x,y); x=pp[0]; y=pp[1];
        if(duell)x+=tdmDuellVersatz(kr,duell,u);
        if(samV)x+=samV.get(u)||0;
      }
      // ZIELANSAGE: nur die Position merken, GEZEICHNET wird sie nach der Schleife.
      // Genau der Fehler, der beim Fokus-Doppeln schon einmal gemacht wurde (s. dort):
      // hier gezeichnet laege der Ring unter den spaeter gemalten Figuren und der Pfeil
      // ueber dem Kopf verschwaende hinter dem naechsten Sprite.
      if(kfZ&&u===kfZ)kfMarke={x,y};
      let labelVersatz=0;
      for(const p of labelPositionen){
        if(Math.abs(x-p.x)<LABEL_KLUSTER_DX&&Math.abs(y-p.y)<LABEL_KLUSTER_DY)labelVersatz++;
      }
      labelPositionen.push({x,y});
      if(vm&&u===vm.z)vmBild={x,y};
      ctx.globalAlpha=u.down?.28:1;
      // Schatten und Teamring bleiben — ohne sie sieht man im Getuemmel nicht, wer zu wem
      // gehoert. Der Ring liegt UNTER der Figur, damit er sie nicht ueberdeckt.
      //
      // VORHER: ein 1,5 px Strich bei 70 % Deckkraft — im dichten Getuemmel (siehe
      // Battlefield-Screenshot) ging er neben Sprite und Beschriftung unter, und man
      // musste raten, wer zu wem gehoert. JETZT: eine gefuellte Teamfarb-Flaeche unter
      // jeder Figur plus ein kraeftigerer Ring, beide deutlich sichtbar auch bei zehn
      // Kaempfern auf engem Raum.
      ctx.globalAlpha=u.down?.10:.22;
      ctx.fillStyle=c;
      ctx.beginPath();ctx.ellipse(x,y+19,rgX,rgY,0,0,6.3);ctx.fill();
      ctx.globalAlpha=u.down?.12:.30;
      ctx.fillStyle="#000";
      ctx.beginPath();ctx.ellipse(x,y+19,rgX2,rgY2,0,0,6.3);ctx.fill();
      ctx.strokeStyle=c;ctx.lineWidth=2.5;ctx.globalAlpha=u.down?.22:.95;
      ctx.beginPath();ctx.ellipse(x,y+19,rgX,rgY,0,0,6.3);ctx.stroke();
      ctx.globalAlpha=u.down?.28:1;
      ctx.imageSmoothingEnabled=false;
      // TEAMFARBEN-KONTUR (17.11., Chris: "spieler pixelgenau mit Teamfarbe umrahmen"): nur im
      // Fuenf-Punkte-Pod, reine Zeichnung (s. bfd5Kontur).
      if(!u.down&&KP&&KP.pod&&bfIstD5(KP.pod.format)&&!pixelFigurBereit(u.n))bfd5Kontur(u,x,y,c);
      if(duell&&u!==duell.a&&u!==duell.z)ctx.globalAlpha*=.5;   // Duellsicht: alle anderen treten zurueck, das Paar steht voll im Bild
      if(kr)kernFigurZeichnen(kr,u,x,y); else zeichneSprite(ctx,u,x,y);
      ctx.textAlign="center";ctx.textBaseline="middle";
      if(!u.down){
        // Schmaler und flacher als vorher: neben einer 64 px breiten Figur war ein 44 px
        // breiter Klotz das Auffaelligste im Bild — man sah den Balken, nicht den Kaempfer.
        const w=30,p=u.hp/u.max;
        ctx.fillStyle=css("--line");ctx.fillRect(x-w/2,y+26,w,3);
        ctx.fillStyle=p<.34?css("--crit"):css("--ok");ctx.fillRect(x-w/2,y+26,w*p,3);
        // HP-STUFE NACH DEM RESPAWN (22.11., Fuenf-Punkte-Pod): das Stueck des Balkens, das nach dem Respawn
        // nicht mehr gefuellt werden kann, ist dunkel schraffiert, dazu die Stufe als kleine Zahl.
        if(u.bfHp!=null&&u.bfHp<1&&KP&&KP.pod&&bfIstD5(KP.pod.format)){
          ctx.fillStyle="rgba(10,10,14,.85)";ctx.fillRect(x-w/2+w*u.bfHp,y+26,w*(1-u.bfHp),3);
          // Die Zahl wird erst nach den Namen gesetzt (`hpStufenTags`, s. Beschriftungen zuletzt): dort kennt man alle
          // Namensrechtecke und waehlt eine Lage, die keinen Namen und keine andere Zahl ueberdeckt.
          hpStufenTags.push({x,y,w,tx:Math.round(u.bfHp*100)+" %",alpha:ctx.globalAlpha});
        }
        if(u.skills){
          ctx.fillStyle=css("--line");ctx.fillRect(x-w/2,y+30,w,2);
          ctx.fillStyle=css("--away");ctx.fillRect(x-w/2,y+30,w*(u.mp/Math.max(1,u.mpMax)),2);
          ctx.fillStyle=css("--line");ctx.fillRect(x-w/2,y+33,w,2);
          ctx.fillStyle=css("--ok");ctx.fillRect(x-w/2,y+33,w*(u.sp/Math.max(1,u.spMax)),2);
        }
      }
      // <hash-aus>
      if(!u.down&&kr&&disc==="tdm"&&!imNebel&&!tdmEinlaufLauf)tdmBalken.push({u,x,y});
      // </hash-aus>
      ctx.globalAlpha=u.down?.22:.95;
      // Beschriftung mit dunklem Rand. Auf dem alten, hellen Untergrund reichte graue
      // Schrift; auf Sand und Rasen verschwand sie. Ein Rand kostet nichts und macht sie
      // auf jedem Boden lesbar — sonst waere der schoenere Boden ein Rueckschritt.
      // Gibt die halbe gemessene Breite (+ Sicherheitsabstand) zurueck, damit der Aufrufer
      // sie in `labelSchwebeBoxen` fuer die Schweber-Kollisionspruefung ablegen kann (s.
      // Kommentar an labelSchwebeBoxen oben) — misst dieselbe Zeichenoperation, die ohnehin
      // schon laeuft, keine zweite Text-Vermessung.
      // QA 16.11. (Fix-Paket C): die Beschriftung wird nur noch GEMESSEN und vorgemerkt, gezeichnet
      // wird sie nach der Figurenschleife (`spaeteLabels`, s. dort) -- in einer Reihe (TDM-
      // Aufstellung, ~50px Reihenabstand) malte die naechste Figur sonst ueber den Namen der
      // vorigen. Text, Position, Kontur und Deckkraft sind unveraendert.
      const schrift=(txt,dy,farbe,groesse,zeile)=>{
        const fontStr="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.font=fontStr;ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        if(txt)spaeteLabels.push({txt,x,y:y+dy,farbe,fontStr,alpha:ctx.globalAlpha,grp:u,zeile:zeile||0});   // grp/zeile: Name und HEILER-Zeile einer Figur wandern beim Entzerren als ein Block (TDM T4-Rest, 20.12.)
        return ctx.measureText(txt).width/2+LABEL_TEXT_SICHERHEIT;
      };
      // Der Name in Teamfarbe statt neutralem Grau — derselbe Grund wie beim Ring: in
      // einem Gedraenge aus zehn Beschriftungen war vorher nicht auf einen Blick zu sehen,
      // welcher Name zu welcher Seite gehoert. +labelVersatz*LABEL_ZEILENHOEHE staffelt
      // Name UND Status ALS BLOCK nach unten, wenn diese Figur einer schon gezeichneten zu
      // nahe steht (s. Kommentar an labelPositionen oben) — sonst (Normalfall) +0.
      const nameDy=44+labelVersatz*LABEL_ZEILENHOEHE;
      // TDM-Duellsicht: nur das gezeigte Paar traegt Namen (ganz, Gold = greift an, Rot = Ziel), alle anderen keine.
      // Einlauf (82-13): keine Kuerzel, nur kurz der Star. Kommentar (82-14): die besprochene Figur traegt dasselbe gelbe Schild.
      const schild=disc==="tdm"&&kr?(tdmEinlaufLauf?tdmEinlaufName(u):tdmKommentarSchild(u)?u.n:""):"";
      const imDuell=schild?TDM_DUELL_GOLD:duell?(u===duell.a?TDM_DUELL_GOLD:u===duell.z?TDM_DUELL_ROT:""):null;
      const nameTxt=schild?schild:tdmEinlaufLauf||imDuell===""?"":imDuell?u.n:kr?kernKuerzel(u):(u.n.length>14?u.n.slice(0,13)+"…":u.n);
      const nameHalb=schrift(nameTxt,nameDy,imDuell||c,imDuell?17:kr?12:9.5,0);   // TDM/Raute: groesser (PM-Sichtung 20.12.)
      labelSchwebeBoxen.push({x,y:y+nameDy,halbBreite:nameHalb});
      // Der eingestellte Befehl steht am Icon: so laesst sich nachpruefen, dass die Einheit
      // wirklich tut, was der Tooltip in der Aufstellung versprochen hat.
      //
      // NUR FUER DIE FOKUSSIERTE FIGUR (Broadcast-Audit Runde 2, Punkt 13b, 30.09.): vorher
      // stand dieses Etikett unter JEDER der bis zu zwoelf Figuren gleichzeitig ("MIT DER
      // LINIE"/"FLANKE"/"VERFOLGEN", Bilder 01/03) -- ein Dutzend Befehlszeilen, die kein
      // Zuschauer auf einen Blick liest. "Fokussiert" ist entweder die von der Maus gerade
      // beruehrte Figur (kampfHoverId, s. verdrahteKampfHover() unten) oder die per
      // Zielansage markierte (kfZ, oben in dieser Funktion schon berechnet) -- eigene wie
      // gegnerische Figur gleichermassen, kampfHoverId kennt keine Seite. "HEILER" bleibt
      // IMMER sichtbar: das ist eine Rollenkennung (wenige Traeger je Seite), kein
      // Befehls-Etikett, und war nie Teil des Audit-Befunds.
      const statusDy=(kr?57:55)+labelVersatz*LABEL_ZEILENHOEHE;
      const zeigeBefehl=u.id===kampfHoverId||(kfZ&&u===kfZ);
      const statusTxt=tdmEinlaufLauf||imDuell===""?"":u.heiler?"HEILER":(zeigeBefehl&&ORDTIP[u.ord]?ORDTIP[u.ord].l.toUpperCase():"");
      const statusHalb=schrift(statusTxt,statusDy,u.heiler?css("--ok"):"#a9b6c6",kr?10.5:8.5,1);
      if(statusTxt)labelSchwebeBoxen.push({x,y:y+statusDy,halbBreite:statusHalb});
      ctx.globalAlpha=1;
      // SILHOUETTE (B-5, s. NEBEL_SICHT_RADIUS oben): deckt Sprite, Balken und
      // Beschriftung dieser EINEN Figur mit einer blickdichten Flaeche ab -- einfacher
      // nachtraeglicher Overlay-Schritt statt die Zeichnung der Figur selbst (Balken,
      // Name/Status-Kollisionsvermeidung) umzubauen, die genau diese Reihenfolge schon
      // fuer alle anderen Faelle sauber loest.
      if(imNebel){
        ctx.globalAlpha=1;
        ctx.fillStyle="#12151b";
        ctx.beginPath();ctx.ellipse(x,y-6,20,30,0,0,6.3);ctx.fill();
        ctx.strokeStyle="rgba(0,0,0,.65)";ctx.lineWidth=1.5;
        ctx.beginPath();ctx.ellipse(x,y-6,20,30,0,0,6.3);ctx.stroke();
        ctx.fillStyle="rgba(230,230,235,.55)";
        ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillText("?",x,y-6);
      }
    }
    if(kr)kernRequisitenBis(kr,1e9); // alle Saeulen, die vor den Figuren stehen
    if(duell)tdmDuellDunkel(kr,duell);
    // <hash-aus> LEBENSBALKEN TDM: gross, dunkel umrandet, ueber allen Figuren; Angreifer und Ziel (Duellsicht, Verletzungs-Moment) groesser.
    // Sie decken die alten Haarlinien ab. Der helle Rest laeuft nach einem Treffer kurz nach.
    if(tdmBalken.length){
      ctx.save(); ctx.globalAlpha=1;
      const massstab=Math.max(1,Math.min(1.15,kr.fig||1));
      for(const {u,x,y} of tdmBalken){
        const paar=(duell&&(u===duell.a||u===duell.z))||(vm&&(u===vm.a||u===vm.z));
        const w=Math.round((paar?54:40)*massstab), h=Math.round((paar?8:6)*massstab), p=Math.max(0,Math.min(1,u.hp/u.max));
        let m=TDM_BALKEN_NACH.get(u);
        if(!m||p>=m.wert||t<m.t)m={wert:p,t};
        else{ const dt=t-m.t; m.wert=Math.max(p,m.wert-Math.max(0,dt)*0.45); m.t=t; }
        TDM_BALKEN_NACH.set(u,m);
        const bx=Math.round(x-w/2), by=Math.round(y+26);
        ctx.fillStyle=kampfSeitenFarbe(u.side); ctx.fillRect(bx-3,by-3,w+6,h+6);
        ctx.fillStyle="#07090d"; ctx.fillRect(bx-2,by-2,w+4,Math.max(h+4,11));
        ctx.fillStyle="#f4efe2"; ctx.fillRect(bx,by,w*m.wert,h);
        ctx.fillStyle=p>.5?"#46d35c":p>.25?"#f2c230":"#ff4438"; ctx.fillRect(bx,by,w*p,h);
      }
      ctx.restore();
      tdmZustandZeichnen(tdmBalken,kr,duell);   // Zustands-Icons ueber dem Kopf (82-14)
    }
    // </hash-aus>
    // BESCHRIFTUNGEN ZULETZT (QA 16.11., Fix-Paket C): Name/Status aller Figuren liegen jetzt ueber
    // allen Sprites statt unter der naechsten Figur (s. schrift() oben).
    if(spaeteLabels.length){
      ctx.save();
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=3;ctx.lineJoin="round";
      // ENTZERREN (Sichtpruefung 28.11., nur Fuenf-Punkte-Pod): Namen von Figuren, die dicht beieinander stehen, lagen
      // uebereinander ("Cherubino/Ravager/Elyon"). Jeder Name sucht der Reihe nach die erste Lage ohne Ueberdeckung mit einem
      // schon gesetzten Namen: erst an Ort und Stelle, dann 10/20/30 px tiefer, dann seitlich versetzt. Reine Zeichnung.
      if(kr||(KP&&KP.pod&&bfIstD5(KP.pod.format))){
        const belegt=(kr&&typeof tdmUhrZone==="function")?[tdmUhrZone()]:[];   // die Uhr oben Mitte ist besetzt: kein Schild darunter
        // TDM T4-Rest (20.12.): Name und Rollenzeile (HEILER) einer Figur bilden EINEN Block und werden zusammen gesetzt (vorher suchte jede Zeile ihren Platz einzeln und
        // die Rollenzeile rutschte weit vom Namen weg). Mehr Lagen (bis 40 px tiefer, seitlich auf zwei Zeilen), und wer weit vom Fuss weg landet, bekommt einen duennen Faden
        // zum urspruenglichen Platz, damit man sieht, zu wem das Schild gehoert. Reine Zeichnung.
        const bloecke=new Map();
        for(const l of spaeteLabels){ const k=l.grp||l; if(!bloecke.has(k))bloecke.set(k,[]); bloecke.get(k).push(l); }
        const liste=[...bloecke.values()];
        for(const b of liste){ b.sort((p,q)=>p.zeile-q.zeile); for(const l of b){ ctx.font=l.fontStr; l.hb=ctx.measureText(l.txt).width/2+2; l.ox=l.x; l.oy=l.y; } }
        liste.sort((a,b)=>a[0].y-b[0].y||a[0].x-b[0].x);
        for(const b of liste){
          const hb=Math.max(...b.map(l=>l.hb));
          // Lagen: erst am Ort, dann tiefer (14 px je Stufe, die Plakette ist 15 px hoch), dann seitlich; passt keine frei, gilt die mit der kleinsten Ueberdeckung
          const kand=[[0,0],[0,14],[0,28],[hb+14,0],[-hb-14,0],[hb+14,14],[-hb-14,14],[0,42],[hb+14,28],[-hb-14,28],[2*hb+28,0],[-2*hb-28,0],[0,56],[hb+14,42],[-hb-14,42]];
          if(!TDM_SCHILDER_ALT)kand.push([0,70],[hb+14,56],[-hb-14,56],[2*hb+28,14],[-2*hb-28,14],[2*hb+28,28],[-2*hb-28,28],[0,84],[hb+14,70],[-hb-14,70]);   // T3: mehr Lagen, bevor ein Schild ueberdeckt wird
          let sichtbar=b;   // T3: passt der Block nirgends frei hin, faellt zuerst die Rollenzeile (HEILER) weg, danach das Schild selbst (ausduennen)
          const rechte=(k)=>sichtbar.map(l=>({x0:l.ox+k[0]-l.hb,x1:l.ox+k[0]+l.hb,y0:l.oy+k[1]-8,y1:l.oy+k[1]+8}));
          const decke=(k)=>{ let a=0; for(const r of rechte(k))for(const q of belegt)a+=Math.max(0,Math.min(r.x1,q.x1)-Math.max(r.x0,q.x0))*Math.max(0,Math.min(r.y1,q.y1)-Math.max(r.y0,q.y0)); return a; };
          const suche=()=>{ let w=kand[0], bst=Infinity; for(const k of kand){ const a=decke(k); if(a<bst){ bst=a; w=k; if(a===0)break; } } return [w,bst]; };
          let [wahl,best]=suche();
          if(!TDM_SCHILDER_ALT&&best>0&&b.length>1){ sichtbar=b.filter(l=>l.zeile===0); const [w2,b2]=suche(); if(b2<best){ wahl=w2; best=b2; for(const l of b)if(l.zeile!==0)l.aus=true; } else sichtbar=b; }
          if(!TDM_SCHILDER_ALT&&best>0.3*(2*hb*16)&&sichtbar.length){ for(const l of sichtbar)l.aus=true; sichtbar=[]; }
          for(const l of b){
            l.x=l.ox+wahl[0]; l.y=l.oy+wahl[1];
            if(l.aus)continue;
            if(wahl[0]!==0||wahl[1]>=28)l.faden=true;
            belegt.push({x0:l.x-l.hb,x1:l.x+l.hb,y0:l.y-8,y1:l.y+8});
          }
        }
        // Faden: von der Oberkante des Schilds zum Platz, an dem das Schild ohne Gedraenge stuende (der Fuss der Figur liegt genau dort darueber)
        ctx.save(); ctx.lineWidth=1; ctx.lineCap="round";
        for(const l of spaeteLabels){
          if(!l.faden||l.zeile!==0||l.aus)continue;
          ctx.globalAlpha=Math.min(.7,l.alpha); ctx.strokeStyle=l.farbe;
          ctx.beginPath(); ctx.moveTo(l.x,l.y-6); ctx.lineTo(l.ox,l.oy-9); ctx.stroke();
          ctx.fillStyle=l.farbe; ctx.beginPath(); ctx.arc(l.ox,l.oy-9,1.6,0,6.283); ctx.fill();
        }
        ctx.restore();
      }
      if(kr){   // Lesesonde: wie viele Schilder stehen, wie viele sind ausgeduennt, wie viele Paare ueberdecken sich noch (Flaeche in Quadratpunkten)
        const z=spaeteLabels.filter(l=>!l.aus&&l.hb); let paare=0, flaeche=0;
        for(let i=0;i<z.length;i++)for(let j=i+1;j<z.length;j++){ if(z[i].grp===z[j].grp)continue; const p=z[i], q=z[j], w=Math.min(p.x+p.hb,q.x+q.hb)-Math.max(p.x-p.hb,q.x-q.hb), h=Math.min(p.y+8,q.y+8)-Math.max(p.y-8,q.y-8); if(w>0&&h>0){ paare++; flaeche+=w*h; } }
        TDM_SCHILDER_STAND={schilder:z.length, aus:spaeteLabels.filter(l=>l.aus&&l.zeile===0).length, ohneRolle:spaeteLabels.filter(l=>l.aus&&l.zeile!==0).length, paare, flaeche:Math.round(flaeche)};
      }
      for(const l of spaeteLabels){
        if(l.aus)continue;
        ctx.globalAlpha=l.alpha;ctx.font=l.fontStr;
        if(kr&&l.hb){   // Schild: dunkle Plakette mit Rand in der Teamfarbe, damit die Kuerzel auf Sand, Blut und Sprites lesbar bleiben (TDM T4-Rest, 20.12.)
          const pw=l.hb+2, ph=duell&&l.zeile===0?11:7.5;
          ctx.save(); ctx.globalAlpha=Math.min(1,l.alpha*1.1); ctx.fillStyle="rgba(5,7,12,.9)";
          ctx.beginPath(); ctx.roundRect(l.x-pw,l.y-ph,pw*2,ph*2,3); ctx.fill();
          ctx.globalAlpha=l.alpha; ctx.lineWidth=1.5; ctx.strokeStyle=l.farbe; ctx.stroke(); ctx.restore();
          ctx.lineWidth=3;
        }
        ctx.strokeStyle="rgba(8,10,14,.85)";ctx.strokeText(l.txt,l.x,l.y);
        ctx.fillStyle=l.farbe;ctx.fillText(l.txt,l.x,l.y);
      }
      ctx.restore();
    }
    // HP-STUFE (22.11., Fuenf-Punkte-Pod): kleine Zahl neben dem Balken, nie ueber einem Namen. Kandidaten: rechts vom
    // Balken, links, rechts/links ueber dem Balken; genommen wird die erste Lage ohne Ueberdeckung mit einem Namen
    // (gemessen mit der Schrift der Beschriftung) oder einer schon gesetzten Zahl. Passt keine, entfaellt die Zahl --
    // das schraffierte Balkenstueck zeigt die Stufe weiter.
    if(hpStufenTags.length){
      ctx.save();
      const rects=[];
      for(const l of spaeteLabels){
        ctx.font=l.fontStr;const hb=ctx.measureText(l.txt).width/2+2;
        rects.push({x0:l.x-hb,x1:l.x+hb,y0:l.y-7,y1:l.y+7});
      }
      ctx.font="700 10px 'Barlow Condensed',sans-serif";ctx.lineWidth=2.5;ctx.strokeStyle="rgba(0,0,0,.85)";ctx.fillStyle="#ffd37a";ctx.textBaseline="middle";
      const trifft=(r)=>rects.some(q=>r.x0<q.x1&&r.x1>q.x0&&r.y0<q.y1&&r.y1>q.y0);
      for(const g of hpStufenTags){
        const tw=ctx.measureText(g.tx).width+2;
        const kand=[
          {ax:g.x+g.w/2+3,ay:g.y+27.5,al:"left"},
          {ax:g.x-g.w/2-3,ay:g.y+27.5,al:"right"},
          {ax:g.x+g.w/2+3,ay:g.y+19,al:"left"},
          {ax:g.x-g.w/2-3,ay:g.y+19,al:"right"},
        ];
        for(const k of kand){
          const r={x0:k.al==="left"?k.ax-1:k.ax-tw,x1:k.al==="left"?k.ax+tw:k.ax+1,y0:k.ay-6,y1:k.ay+6};
          if(trifft(r))continue;
          rects.push(r);
          ctx.globalAlpha=g.alpha;ctx.textAlign=k.al;
          ctx.strokeText(g.tx,k.ax,k.ay);ctx.fillText(g.tx,k.ax,k.ay);
          break;
        }
      }
      ctx.restore();
    }
    // ZIELANSAGE-MARKIERUNG, zweiter Durchgang. Bewusst DERSELBE Baustein wie beim
    // Fokus-Doppeln (s. dort, gleiche Farbe FOKUS_FARBE, gleicher gestrichelter Ring r=27
    // mit wanderndem Strichmuster, gleicher wippender Pfeil ueber dem Kopf) — zwei
    // verschiedene Markierungen fuer dieselbe Geste waeren nur zwei Dinge zum Lernen.
    // Unterschied ist allein die Uhr: hier laeuft `t` (Kampfzeit) statt fsT.
    // Dazu, was es im Basketball nicht gibt und hier gebraucht wird: ein ZAEHLER, wie
    // viele der Eigenen die Ansage gerade wirklich uebernommen haben. Er beantwortet die
    // Frage, die man beim Zuschauen sofort stellt ("hoert ueberhaupt jemand?"), ohne die
    // Linien einzeln nachzuzaehlen.
    if(kfMarke){
      const {x,y}=kfMarke;
      ctx.save();
      ctx.strokeStyle=FOKUS_FARBE;ctx.lineWidth=2.5;ctx.globalAlpha=0.95;
      ctx.setLineDash([7,5]);ctx.lineDashOffset=-(t*22)%12;
      ctx.beginPath();ctx.arc(x,y,27,0,6.3);ctx.stroke();
      ctx.setLineDash([]);
      const pf=y-46-Math.sin(t*4)*2.5; // leichtes Wippen, damit der Pfeil auffaellt
      ctx.fillStyle=FOKUS_FARBE;
      ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineWidth=2;ctx.lineJoin="round";
      ctx.beginPath();ctx.moveTo(x,pf+11);ctx.lineTo(x-7,pf);ctx.lineTo(x+7,pf);ctx.closePath();
      ctx.stroke();ctx.fill();
      const folgen=U.filter(a=>!a.down&&a.side===0&&a.tgt===kfZ).length;
      ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.textAlign="center";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";
      ctx.strokeText("▼ "+folgen,x,y-58);
      ctx.fillStyle=FOKUS_FARBE;ctx.fillText("▼ "+folgen,x,y-58);
      ctx.restore();
    }
    // Pfeile
    for(const pf of pfeile){
      if(pf.verzug>0)continue;
      const dx=pf.vx,dy=pf.vy,L=Math.hypot(dx,dy)||1;
      ctx.strokeStyle=pf.side===0?css("--home"):css("--away");
      ctx.lineWidth=2;ctx.beginPath();
      const pk0=PK(pf.x,pf.y), pk1=PK(pf.x-dx/L*13,pf.y-dy/L*13);
      ctx.moveTo(pk0[0],pk0[1]);ctx.lineTo(pk1[0],pk1[1]);ctx.stroke();
      ctx.fillStyle=pf.side===0?css("--home"):css("--away");
      ctx.beginPath();ctx.arc(pk0[0],pk0[1],2.4,0,6.3);ctx.fill();
    }
    // BLUT-EFFEKTE: fliegende Teile (Spritzer, Funken, Splitter ...) ueber den Figuren, unter Hieb und Schadenszahl.
    blutBodenKlemme(kr,()=>blutKampf.oben(ctx,blutKampfUhr));
    zeichneEffekte(1/60);
    // KOLLISIONSVERMEIDUNG FUER SCHWEBETEXTE (Audit-Fund Phase 5, 28.09., zweite Haelfte
    // desselben Befunds wie labelPositionen oben): loesen mehrere Kaempfer im selben
    // Cluster fast gleichzeitig einen Skill/Treffer aus, spawnen ihre Schwebetexte (z.B.
    // "Blessed Shield" ueber "Krolach") an fast derselben Stelle UND steigen danach mit
    // exakt demselben Tempo auf (stepFloats() zieht alle floats[] gleich schnell nach
    // oben) — sie bleiben deshalb dauerhaft deckungsgleich statt sich zu trennen, anders
    // als bei den Namen/Status-Labels ist hier also auch spaeter keine Selbstkorrektur zu
    // erwarten. Ein fester Abstand reichte nicht: "Blessed Shield"/"Heavy Dash" (700 16px,
    // teils ueber 120 px breit) ueberlappten bei Kickoff trotzdem noch, weil ihre
    // Ankerpunkte (u.x der jeweiligen Einheit) weiter auseinanderlagen als ein pauschaler
    // Klumpen-Radius, aber naeher als die halbe Textbreite beider Woerter zusammen. Deshalb
    // hier die ECHTE gezeichnete Breite messen (ctx.measureText, ohnehin fuer zentrierten
    // Text noetig) und zwei Schweber als Kollision zaehlen, wenn ihre Boxen sich in x
    // ueberlappen UND sie auf (fast) gleicher Hoehe stehen. Reiner Anzeige-Nudge fuer den
    // Aufruf von fillText/strokeText — floats[].x/y/life selbst (und damit stepFloats())
    // bleiben unberuehrt, der Versatz wird bei jedem Frame neu berechnet. Frei stehende
    // Schweber (Normalfall) bekommen Versatz 0 und damit exakt dieselbe Position wie vorher.
    const tdmZeilen=tdmReplayAktiv()&&tdmReplay.respawn;   // TDM (B4): Schwebetexte so hoch staffeln wie die Schrift ist (sonst liegen Schaden, Status und Wort uebereinander), bis zu sieben Zeilen
    const FLOAT_DY_TOL=tdmZeilen?17:16,FLOAT_ZEILENHOEHE=tdmZeilen?19:15,FLOAT_SICHERHEIT=tdmZeilen?9:6,FLOAT_MAX_ZEILEN=tdmZeilen?10:3,FLOAT_STATUS_ZEILEN=5;
    const floatPositionen=[]; // {x,fy,halbBreite} — fy ist die bereits versetzte Endposition
    // <hash-aus> T1 (18.12.): Textblasen im TDM-Gedraenge begrenzen und ordnen (82-05); reine Anzeige, Hebel tdmTextblasen("alt") zeichnet wie bisher.
    const tbAn=tdmZeilen&&tdmTextblasenAktiv();
    const gefiltert=duell?floats.filter(f=>tdmDuellText(duell,f)):floats;   // Duellsicht: nur Texte des gezeigten Paars
    const texte=tdmZeilen?tdmRufeBegrenzen(gefiltert):gefiltert;   // hoechstens ein Ruf (82-09)
    if(tbAn)tdmTbBild(kr,ctx,labelSchwebeBoxen,texte);
    // </hash-aus>
    ctx.textAlign="center";
    for(const f of texte){
      // <hash-aus> T1: Text der geordneten Textblasen (82-05) zeichnen oder weglassen
      if(tbAn){ const tb=tdmTbInfo.get(f); if(tb){ if(!tb.weg)tdmTbZeichne(ctx,f,tb); continue; } }
      // </hash-aus>
      const fPos=kr?kernFloatPunkt(kr,f):null, fx=kr?fPos[0]:f.x, fyBasis=kr?fPos[1]:f.y; // Raute: Bildstelle des Schwebetexts
      ctx.globalAlpha=Math.max(0,f.life);
      // `ansage` ist der Ruf im Moment der Zielansage — eigene Groesse und die Fokusfarbe,
      // damit er sich von Schaden (--crit), Heilung (--ok) und Skill-Namen (--home)
      // unterscheidet. Zusaetzlich mit dunklem Rand, weil er ueber einer Figur steht und
      // nicht ueber leerem Boden.
      ctx.font=f.ansage?"800 22px 'RaniraSeason',Georgia,'Times New Roman',serif"
        :(typeof f.gross==="number"?"800 "+f.gross+"px":f.skill?"700 16px":f.crit?"700 19px":f.status?"600 12px":"600 14px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      const halbBreite=ctx.measureText(f.txt).width/2+FLOAT_SICHERHEIT;
      // Gegen die BEREITS VERSETZTEN Positionen pruefen, nicht gegen die rohen Spawn-
      // Punkte: ein einzelner fester Schritt nach dem rohen Abstand haette einen Schweber
      // manchmal genau auf einen anderen draufgeschoben statt daneben (zwei Woerter mit
      // ~15 px rohem Hoehenunterschied — zufaellig fast FLOAT_ZEILENHOEHE — landeten nach
      // EINEM Schritt exakt uebereinander statt getrennt). Deshalb hier hochzaehlen, bis
      // die naechste Zeile wirklich frei ist.
      let floatVersatz=0,fy=fyBasis,frei=false,statusWeg=false;
      while(!frei){
        frei=true;
        for(const p of floatPositionen){
          if(Math.abs(fy-p.fy)<FLOAT_DY_TOL&&Math.abs(fx-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        // Review-Fund (28.09., zweiter Durchgang, s. Kommentar an labelSchwebeBoxen oben):
        // zusaetzlich gegen die schon gezeichneten Name/Status-Boxen pruefen, nicht nur
        // gegen andere Schweber — sonst bleibt der Fund von damals (Schweber ueber Name/
        // Status) bestehen, nur der Schweber-vs-Schweber-Fall waere geloest. Beschriftungen
        // stehen zu diesem Zeitpunkt im Frame schon fest (die U-Schleife hat laengst
        // durchlaufen), also ist labelSchwebeBoxen bereits vollstaendig.
        if(frei){
          for(const p of labelSchwebeBoxen){
            if(Math.abs(fy-p.y)<FLOAT_DY_TOL&&Math.abs(fx-p.x)<halbBreite+p.halbBreite){frei=false;break;}
          }
        }
        if(frei&&tdmZeilen){   // TDM: die runden Gesichtsmarken ueber den Koepfen gehoeren dazu (Wort und Zahl liegen nicht auf dem Ring)
          for(const m of gesichtsMarken){
            if(Math.abs(fy-m.y)<m.r+11&&Math.abs(fx-m.x)<halbBreite+m.r+2){frei=false;break;}
          }
        }
        if(!frei&&tdmZeilen&&f.status&&floatVersatz>=FLOAT_STATUS_ZEILEN){ statusWeg=true; break; }   // TDM: ist im Gedraenge kein Platz mehr, bleibt ein Status-/Persoenlichkeitswort weg, statt auf anderen Texten zu liegen
        if(!frei&&kr&&floatVersatz>=FLOAT_MAX_ZEILEN)frei=true; // Raute: im Gedraenge hoechstens drei Zeilen hoch staffeln, sonst steigen die Texte aus dem Bild
        if(!frei){floatVersatz++;fy=fyBasis-floatVersatz*FLOAT_ZEILENHOEHE;}
      }
      if(statusWeg){ ctx.globalAlpha=1; continue; }
      floatPositionen.push({x:fx,fy,halbBreite});
      if(tdmZeilen&&f.life>0.15)schwebeBoxenAnzeige.push({x:fx,y:fy,hb:halbBreite});
      if(f.ansage){
        ctx.lineWidth=4;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(f.txt,fx,fy);
        ctx.fillStyle=FOKUS_FARBE;ctx.fillText(f.txt,fx,fy);ctx.globalAlpha=1;
        continue;
      }
      if(typeof f.gross==="number"){ ctx.lineWidth=5;ctx.strokeStyle="rgba(8,10,14,.9)";ctx.lineJoin="round"; ctx.strokeText(f.txt,fx,fy); }
      if(f.status){   // P8d: Statustexte klein und mit dunklem Rand, damit sie neben Schadenszahlen lesbar bleiben
        ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(f.txt,fx,fy);
      }
      ctx.fillStyle=f.skill?css("--home"):f.heil?css("--ok"):f.crit?css("--crit"):f.status?"#cfe9cf":css("--ink");
      ctx.fillText(f.txt,fx,fy);ctx.globalAlpha=1;
    }
    if(bfPodAktiv()){ if(bfPodReplayAktiv())zeichneBfPodSpuren(); if(KP&&KP.pod&&bfIstD5(KP.pod.format))bfd5ZeichneOrtNamen(); zeichneBfPodTafel(); }
    if(tdmReplayAktiv()&&tdmReplay.mitOrt&&!tdmEinlaufLauf)zeichneTdmZiele();
    // <hash-aus> FORMAT "RESPAWN" (P7): Wartezeit am Tor, Schutzring, Respawn-Licht; reine Anzeige.
    if(tdmReplayAktiv()&&tdmReplay.respawn){ zeichneTdmRespawn(); zeichneTdmKoerper(); if(tdmTextblasenAktiv())tdmTbNachzeichnen(ctx); zeichneTdmBeziehung(); zeichneTdmSchiri(); }
    // </hash-aus>
    if(duell)tdmDuellKreuze(kr,duell);
    if(kr&&tdmReplayAktiv()&&tdmReplay.respawn)tdmDuellBand();
    if(tdmReplayAktiv()&&tdmReplay.tafel>0)zeichneTdmTafel();
    if(vm&&vmBild)tdmVerletztSchild(vmBild.x,vmBild.y,kr?kr.fig:1);   // VERLETZUNG ALS MOMENT: "VERLETZT" direkt ueber der Figur, ueber allem anderen
    // <hash-aus> P5 (13.12.): das kleine Fenster der Regie (82-04), nach allem anderen gezeichnet; reine Anzeige.
    if(kr)kernRegieOben();
    if(tdmEinlaufLauf&&disc==="tdm")tdmEinlaufOben();   // Einlauf (82-13): Teamname gross
    // </hash-aus>
  }

  // DIE VIER-TEAM-TAFEL (Battlefield-Pod, 02.11.): oben ueber dem Feld je Team ein Kaestchen in
  // Teamfarbe — aktueller Platz, Name, Kontrollpunkt-Punkte, Lebende als Punkte. Die DOM-
  // Anzeigetafel kennt nur zwei Seiten (Heim/Gast); diese Tafel ist der Ort, an dem man das
  // Vier-Team-FFA auf einen Blick liest. Reine Zeichnung, liest nur KP/U.
  function zeichneBfPodTafel(){
    if(hudErlebnisTraegtPod())return; // im HUD-Modus stehen die Teams einmal im HUD (29.11.)
    const pl=bfPodPlatzierung(), N=KP.pod.N;
    const uhrB=64, breite=Math.min(270,(W-40-uhrB-8)/N-8), hoehe=24, y0=4;
    const x0=(W-(breite+8)*N-uhrB)/2;
    ctx.save();
    // Uhr in der Mitte zwischen den Teams 0/1 und 2/3 (dieselbe Anzeige wie #clock).
    {
      const ux=x0+(breite+8)*Math.ceil(N/2), klSek=Math.floor(t*zeitFaktor());
      ctx.globalAlpha=.88; ctx.fillStyle="rgba(8,10,14,.78)"; ctx.fillRect(ux,y0,uhrB,hoehe);
      ctx.globalAlpha=1; ctx.fillStyle="#f4e6c4"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillText(Math.floor(klSek/60)+":"+String(klSek%60).padStart(2,"0"),ux+uhrB/2,y0+hoehe/2);
    }
    for(let s=0;s<N;s++){
      const x=x0+s*(breite+8)+(s>=Math.ceil(N/2)?uhrB+8:0), farbe=kampfSeitenFarbe(s), raus=KP.pod.rausT[s]!=null;
      ctx.globalAlpha=raus?.45:.88;
      ctx.fillStyle="rgba(8,10,14,.78)";
      ctx.fillRect(x,y0,breite,hoehe);
      ctx.fillStyle=farbe; ctx.fillRect(x,y0,5,hoehe);
      ctx.strokeStyle=farbe; ctx.lineWidth=1.5; ctx.strokeRect(x+.75,y0+.75,breite-1.5,hoehe-1.5);
      ctx.globalAlpha=raus?.55:1;
      ctx.textBaseline="middle"; ctx.textAlign="left";
      ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle="#fff";
      const name=kampfTeamName(s), kurz=name.length>18?name.slice(0,17)+"…":name;
      ctx.fillText(pl.platz[s]+". "+kurz,x+10,y0+hoehe/2);
      // Lebende als kleine Punkte ganz rechts, die Punkte des Teams links davon.
      const kopf=U.filter(u=>u.side===s);
      ctx.textAlign="right";
      ctx.fillStyle=farbe;
      ctx.fillText(raus?"raus":Math.round(KP.punkte[s])+" P",x+breite-10-kopf.length*7,y0+hoehe/2);
      kopf.forEach((u,i)=>{
        ctx.globalAlpha=u.down?.25:1; ctx.fillStyle=u.down?"#666":farbe;
        ctx.beginPath(); ctx.arc(x+breite-8-(kopf.length-1-i)*7,y0+hoehe/2,2.6,0,6.283); ctx.fill();
      });
      // FUENF PUNKTE (22.11.): zweite Zeile -- wie viele der fuenf Orte das Team haelt (gefuellte Kaestchen)
      // und wer gerade auf den Respawn wartet (Sekunden bis zur Rueckkehr, danach mit weniger HP).
      if(bfIstD5(KP.pod.format)){
        const y1=y0+hoehe+2, h1=16, orteN=KP.orte.length;
        // "domination5frei" (28.11.): das Kaestchen der Mitte ist doppelt so breit (sie zaehlt doppelt), ein eigener Ort
        // unter Angriff (fremder Balken laeuft) blinkt rot -- "Punkt in Gefahr".
        const frei=KP.pod.format==="domination5frei";
        ctx.globalAlpha=.88; ctx.fillStyle="rgba(8,10,14,.78)"; ctx.fillRect(x,y1,breite,h1);
        let px=x+8;
        for(let i=0;i<orteN;i++){
          const o=KP.orte[i], bw=frei&&i===BF_D5F.mitte?22:9;
          const gefahr=o.besitz===s&&o.erobertVon!=null&&o.erobertVon!==s&&o.fortschritt>0;
          ctx.globalAlpha=1; ctx.strokeStyle=gefahr&&Math.sin(t*9)>0?"#ff5a4e":farbe; ctx.lineWidth=gefahr?2:1.2; ctx.strokeRect(px+.5,y1+3.5,bw,9);
          if(o.besitz===s){ ctx.fillStyle=farbe; ctx.fillRect(px+1.5,y1+4.5,bw-2,7); }
          if(bw>9){ ctx.fillStyle=o.besitz===s?"#10131a":"rgba(255,255,255,.7)"; ctx.font="700 9px 'Barlow Condensed',sans-serif";
            ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("×2",px+.5+bw/2,y1+8.5); }
          px+=bw+4;
        }
        const wartend=U.filter(u=>u.side===s&&u.down&&u.bfRespawnT!=null&&u.bfRespawnT>t);
        const tx=px+0;
        ctx.textAlign="left"; ctx.textBaseline="middle"; ctx.font="700 11px 'Barlow Condensed',sans-serif";
        if(wartend.length){
          ctx.fillStyle="#ffd37a";
          const txt="↻ "+wartend.slice(0,2).map(u=>{ const nm=String(u.n).split(" ").pop(); return (nm.length>9?nm.slice(0,8)+"…":nm)+" "+Math.max(1,Math.ceil(u.bfRespawnT-t))+" s"; }).join(", ")+(wartend.length>2?" +"+(wartend.length-2):"");
          ctx.fillText(txt,tx,y1+h1/2+.5);
        } else {
          ctx.fillStyle="rgba(255,255,255,.62)";
          const haelt=KP.orte.filter(o=>o.besitz===s).length;
          if(frei){
            const jeSek=KP.orte.reduce((a,o,i)=>a+(o.besitz===s?(i===BF_D5F.mitte?BF_D5F.mitteFaktor:1):0),0);
            ctx.fillText(haelt+" von "+orteN+" · +"+jeSek+" P/s",tx,y1+h1/2+.5);
          }else ctx.fillText(haelt+" von "+orteN+" Orten",tx,y1+h1/2+.5);
        }
      }
    }
    ctx.restore();
  }

  // HIGHLIGHTS: alle big-Ereignisse dieses Spiels, in der Reihenfolge, in der feed() sie
  // meldet -- dieselbe Sammlung, die die Callout-Anzeige (s. callout() unten) und den
  // Text-Rueckblick im Endstand (s. renderHighlights()) speist. Reiner Leser von
  // side/txt/anzeigeT, die feed() ohnehin schon berechnet -- kein neuer Zustand, keine
  // Ruecklesung durch wert()/stepSim/stepSpurt/stepBuehne/stepFeldspiel. Auf reset()
  // geleert (s. dort), damit ein neues Spiel nicht die Hoehepunkte des letzten zeigt.
  // s. docs/design/broadcast-praesentation-uebergreifend-recherche-06-09.md Abschnitt 4.4.
  let HIGHLIGHTS=[];
  let calloutTimer=null;
  let calloutVerletztBis=0;   // eine Verletzungs-Meldung bleibt ihre volle Zeit stehen; spaetere Meldungen stehen nur im Ticker

  // CALLOUT: kurzes Highlight-Banner im #bbugcallout-Overlay (Abschnitt 4.3/4.4 derselben
  // Recherche) -- 2,6 s sichtbar, dann automatisch ausgeblendet, dieselbe Empfehlung wie
  // dort konkret vorgeschlagen. Reine DOM-Anzeige: liest nur den fertigen Text, schreibt
  // nichts in den Sim-Zustand zurueck.
  const CALLOUT_DAUER_MS=2600;
  // CALLOUT-POSITION (Nachtrag 27.09., fuenfte Review desselben Fixes): eine feste
  // px-Distanz zum Broadcast-Bug (#bbug) reicht nicht, weil der Bug bei schmalen
  // Fensterbreiten selbst hoeher wird -- die Team-Boxen (.seite) brechen um, sobald
  // Name+Wert nicht mehr nebeneinander passen (gemessen: Fechten 66,25px statt 39,25px
  // bei >=480px). Statt eine zweite Zahl zu raten, wird die tatsaechliche Bug-Unterkante
  // bei jedem Aufruf gemessen -- reine Anzeigeposition (getBoundingClientRect()), kein
  // Einfluss auf MESS/Wertung/RNG. Faellt auf den CSS-Wert zurueck, wenn #bbug fehlt,
  // gerade ausgeblendet ist (Spielende) oder keinen passenden Bezugsrahmen hat.
  function positioniereCallout(banner){
    const bug=document.getElementById("bbug");
    const bezug=banner.offsetParent;
    if(!bezug){ banner.style.top=""; return; }
    // BATTLEFIELD-POD (Sichtpruefung 28.11.): schmale Einblendung links oben, unter der Vier-Team-Tafel, in der Ecke zwischen
    // Tafel, Nord- und West-Zone -- nie ueber einer Zone (die Ansage "uebernimmt Punkt ..." deckte sonst Nord samt Figuren ab).
    // Die Leinwand ist 470 hoch, die Tafel endet bei 48; 0,112 * Hoehe = 52.
    const podKlein=!!(KP&&KP.pod&&bfPodAktiv());
    banner.classList.toggle("bfpod",podKlein);
    if(podKlein){ banner.style.maxWidth=""; banner.style.top=(bezug.clientHeight*0.112)+"px"; return; }
    // ZEITFAHREN-SEITENANSICHT (Sichtpruefung 28.11., docs/design/zeitfahren-laenger-28-11.md): die Folgekamera haelt den Fokus links
    // der Mitte; steht er auf einer Kuppe, lag die mittige Bauchbinde ("Positionskampf ...") genau ueber seinem Namensschild.
    // Die Bauchbinde rueckt deshalb nach rechts oben (vor den Fokus, wo die Strecke meist leer ist). Reine Anzeigeposition.
    // Kurz vor dem Ziel klemmt die Kamera am Streckenende und der Fokus wandert nach rechts -- dann steht die Bauchbinde links.
    { const zf=!!(istBahn(disc)&&BA().startAbstand&&zfSeite());
      const fok=zf&&bahnFokus!=null?LAEUFER.find(o=>o.id===bahnFokus):null;
      const fokRechts=!!(fok&&fok.fertig==null&&camX(fok.pos)>W*0.5);
      banner.classList.toggle("zfrechts",zf&&!fokRechts);
      banner.classList.toggle("zflinks",zf&&fokRechts); }
    let unten=(bug&&!bug.hidden)?bug.getBoundingClientRect().bottom:null;
    // ISPY-ZUG-UHR (I2, Broadcast-Optik-Recherche 27.09.): sitzt zentriert in derselben
    // Kopfzone wie dieser Callout (top:15%, #bbug top:8px) -- ohne diese Erweiterung
    // ueberlappte ein I-Spy-Callout ("X entdeckt den Hinweis") die Zug-Uhr, weil die
    // Messung bisher nur #bbug kannte (Sichtpruefung 27.09., Playwright: "Zug 4 / 8"
    // lag unter dem Callout-Text). Genau derselbe Fund/dieselbe Loesung wie beim
    // urspruenglichen #bbug/#bbugcallout-Overlap oben, nur fuer ein zweites Kopf-Overlay.
    // [hidden] fuer jede Buehne ausser I-Spy (s. aktualisiereIspyHud()), also ohne
    // Wirkung auf jede andere Disziplin.
    // #bahnHud (Fable-Randnotiz 30.09., Abschnitt 6 Punkt 1, behoben 01.10.): dieselbe
    // Kopfzone (top:15%) traegt bei der Staffel das Broadcast-HUD mit dem Delta-Feld -- das
    // Callout ("... übernimmt die Führung.") lag genau darueber. Dritte Bezugskante nach
    // demselben Muster; die tiefste sichtbare Unterkante gewinnt (Math.max). Ein
    // Element ohne Hoehe (per CSS weggeblendet) zaehlt nicht mit.
    // LIVE-STAND-BAND (Welle 1, 17.11.): vierte Bezugskante, nur solange es UEBER der Leinwand
    // schwebt (auf schmalen Arenen steht es unter der Leinwand im Fluss, s. battle-mode.css).
    for(const id of ["ispyZugUhr","bahnHud","lsBand"]){
      const ref=document.getElementById(id);
      if(!ref||ref.hidden)continue;
      if(id==="lsBand"&&getComputedStyle(ref).position!=="absolute")continue;
      const r=ref.getBoundingClientRect();
      if(!r.height)continue;
      unten=unten==null?r.bottom:Math.max(unten,r.bottom);
    }
    // EISKUNSTLAUF (QA 16.11., Fix-Paket C): unter dem Balken liegt dort die Kuerflaeche mit dem
    // laufenden Paar -- das Banner ("FUEHRUNGSWECHSEL ...", ~85px hoch) verdeckte es. Das Banner
    // sitzt hier stattdessen im unteren Eisfeld (unterhalb der Paar-Mitte, oberhalb des
    // Kampfgerichts bei ~88 %), schmaler, damit es die Zwischenstand-Tafel links nicht beruehrt.
    if(istEis()){
      banner.style.maxWidth="min(50%,400px)";
      banner.style.top=Math.max(0,bezug.clientHeight*0.855-banner.offsetHeight)+"px";
      return;
    }
    banner.style.maxWidth="";
    if(unten==null){ banner.style.top=""; return; }
    const bezugOben=bezug.getBoundingClientRect().top;
    const abstand=8;
    banner.style.top=Math.max(0,unten-bezugOben+abstand)+"px";
  }
  // TITEL (C3, 01.10., s. HIGHLIGHT_TITEL): optionaler dritter Parameter. Mit Titel steht
  // das Titelwort gross oben (.cotitel, dieselbe Schrift/Grossschreibung wie .esieger), der
  // bisherige Satz rutscht als Caption darunter (.cosatz), die Kommentar-Caption (`em`)
  // bleibt die dritte, kleinste Zeile. Ohne Titel exakt das alte Bild.
  let remplerBandeZuletzt="";
  function callout(txt,caption,titel,seite,kind){
    if(stumm)return;
    if(kind==="rempler")remplerBandeZuletzt=txt;   // fuer Sonden: was das grosse Band zuletzt ueber eine Rangelei sagte
    if(kind==="verletzt")calloutVerletztBis=jetztMs()+3400; else if(kind!=="endstand"&&jetztMs()<calloutVerletztBis)return;
    // FECHTEN ISO (22.12.): eine grosse Einblendung zur Zeit -- die Leinwand zeigt Gefecht-Beginn und Sturz selbst, die Motor-Banner laegen auf der Gefecht-Tafel.
    if(!done&&typeof fechtIsoAktiv==="function"&&fechtIsoAktiv()&&kind!=="endstand"&&(kind!=="entschieden"||fiImHud()))return;
    // <hash-aus> BREAKING ISO-KERKER (22.12., 46-11): "Gebrochen" und "angeschlagen" zeigt die Leinwand selbst, das Banner laege auf der Tafel.
    if(!done&&(kind==="gebrochen"||kind==="angeschlagen")&&typeof breakingIsoAktiv==="function"&&breakingIsoAktiv())return;
    // </hash-aus>
    // <hash-aus> GEWICHTHEBEN HANTEL (29.12., 46-15): Ansage, Urteil und Stand stehen auf der Leinwand; das Banner laege quer ueber der Kopftafel.
    if(!done&&kind!=="endstand"&&kind!=="verletzt"&&typeof hebenIsoAktiv==="function"&&hebenIsoAktiv()&&!SANDSACK_PAR_SZENE)return;
    // </hash-aus>
    // ANZEIGE (05.12.): waehrend einer Buehnen-Zwischentafel startet kein neues Zentrums-Banner (es wuerde unter der Tafel durchscheinen).
    if(istBuehne(disc)&&buehneZwischenstand&&buehneT<buehneZwischenstand.bis)return;
    // <hash-aus> SHOWCASE (29.12., 46-07): solange die Satzzeile unten steht, sagt sie dasselbe (Patzer, Fuehrungswechsel, Sabotage); oben keine zweite Tafel.
    if(!done&&kind!=="endstand"&&kind!=="verletzt"&&kind!=="goldenerBuzzer"&&typeof showcaseIsoAktiv==="function"&&showcaseIsoAktiv()&&scSt.qa&&scSt.qa.satz)return;
    // </hash-aus>
    // DUELL-TAFEL (28.12., 20-08): kein Banner ueber der Tafel; danach, falls noch aktuell.
    if(!done&&kind!=="endstand"&&kind!=="verletzt"&&typeof dsTafelSteht==="function"&&dsTafelSteht()){ dsNachDuell(()=>callout(txt,caption,titel,seite,kind),false); return; }
    if(hudCallout(txt,caption,titel,seite,kind))return; // HUD-SYSTEM: Einblender statt Banner
    const banner=document.getElementById("bbugcallout");
    if(!banner)return;
    // QA 16.11. (Fix-Paket A): verzoegerte Callouts (feed(...,verzoegerungMs), z. B. "Ausgeschieden"
    // +400 ms) feuern im Vorspulen erst NACH dem Aufbau des Endstands und stuenden dann darueber --
    // bei sichtbarem Endstand gibt es keine Spielbanner mehr (calloutAus() raeumt den davor auf).
    { const es=document.getElementById("endstand"); if(es&&!es.hidden)return; }
    banner.textContent="";
    if(titel){
      banner.appendChild(el("span","cotitel",titel));
      banner.appendChild(el("span","cosatz",satzOhneTitel(txt,titel)));
    } else banner.appendChild(document.createTextNode(txt));
    if(caption){
      const em=document.createElement("em");
      em.textContent=caption;
      banner.appendChild(em);
    }
    banner.hidden=false;
    positioniereCallout(banner);
    banner.classList.remove("zu");
    // Reflow erzwingen: zwei big-Ereignisse kurz hintereinander sollen die Transition
    // beide sichtbar abspielen, statt an der schon aktiven opacity:1 haengen zu bleiben.
    void banner.offsetWidth;
    banner.classList.add("zu");
    if(calloutTimer)ptClear(calloutTimer);
    calloutTimer=ptSet(()=>{
      banner.classList.remove("zu");
      setTimeout(()=>{ if(!banner.classList.contains("zu"))banner.hidden=true; },380);
    },CALLOUT_DAUER_MS);
  }

  // CALLOUT BEIM ENDSTAND WEG (QA 16.11., Fix-Paket A): der letzte Callout ("AUSGESCHIEDEN ... Cassandra
  // scheidet aus", Takeshi) blieb ueber dem Endstand stehen, weil sein 2,6-s-Timer nach dem Ende noch
  // laeuft (bzw. im Vorspulen erst danach feuert). Wird beim Aufbau des Endstands einmal aufgeraeumt --
  // dieselben drei Handgriffe wie im Reset weiter unten. Reine DOM-Anzeige.
  function calloutAus(){
    calloutVerletztBis=0;
    if(calloutTimer){ ptClear(calloutTimer); calloutTimer=null; }
    const bc=document.getElementById("bbugcallout");
    if(bc){ bc.hidden=true; bc.classList.remove("zu"); }
  }

  // CAPTION-TEMPLATES (Abschnitt 5 derselben Recherche): kurze, alternative Formulierungen
  // fuer die haeufigsten big-Ereignistypen, aus genau denselben Variablen gebaut, die der
  // jeweilige feed()-Aufruf ohnehin schon zusammensetzt -- kein neues Datenfeld, keine
  // Sprachmodell-Anbindung. Startumfang bewusst klein (4 Ereignistypen), wie in Abschnitt
  // 5.3 empfohlen. Auswahl ueber einen lokalen Rundlauf-Zaehler statt rr(): ein
  // zusaetzlicher rr()-Aufruf wuerde JEDEN nachfolgenden Wurf in der gemeinsamen
  // Zufallskette verschieben (Abschnitt 6, Zeile 13165 zeigt denselben fortlaufenden LCG-
  // Strom fuer alle Sim-Zwecke) -- der Rundlauf bleibt deterministisch (gleicher
  // Spielverlauf -> derselbe Kommentar), ohne dieses rho-neutrale, aber unnoetige Risiko
  // ueberhaupt einzugehen.
  let captionZaehler=0;
  const waehleCaption=(phrasen,...args)=>phrasen[(captionZaehler++)%phrasen.length](...args);
  const CAPTION_TOR=[
    (s,a)=>s+" verwandelt"+(a?" nach Vorlage von "+a:"")+" eiskalt!",
    (s,a)=>"Da ist er drin — "+s+" trifft"+(a?" nach Zuspiel von "+a:"")+"!",
    (s)=>s+" lässt dem Torwart keine Chance!",
  ];
  const CAPTION_TOUCHDOWN=[
    (s)=>s+" tanzt in die Endzone — Touchdown!",
    (s)=>"Sechs Punkte! "+s+" bringt den Ball nach Hause.",
    (s)=>s+" lässt die Verteidigung stehen — TOUCHDOWN!",
  ];
  const CAPTION_KO=[
    (s)=>s+" geht zu Boden — raus aus dem Kampf!",
    (s)=>"Das war's für "+s+" — ausgeschieden!",
    (s)=>s+" kann nicht mehr weiter.",
  ];
  const CAPTION_ZIELEINLAUF=[
    (s)=>s+" — geschafft, das Rennen ist entschieden!",
    (s)=>"Zielband durch — "+s+".",
  ];
  // TK-4: KOMMENTAR-CAPTIONS IM MXC-STIL (broadcast-optik-bahn-27-09.md Abschnitt 5.3).
  // "Der Ticker ist Play-by-Play (bleibt, wie er ist), die Caption im Callout ist Color" --
  // dieselbe waehleCaption()-Rundlauf-Mechanik wie oben, drei neue Listen fuer Takeshi's
  // Castle plus eine vierte fuer denselben Sturz-Moment im Spurt ("Dieselbe Mechanik traegt
  // im Spurt CAPTION_STURZ fuer das Wasser"). Reine Textbausteine, kein rr()-Aufruf, keine
  // neue Ereigniserkennung -- ausgeloest an genau den Stellen in stepSpurt, die den
  // jeweiligen Schwebetext ohnehin schon setzen (s. dortige Kommentare). Nennt niemanden
  // wegen Herkunft/Aussehen, nur wegen des Missgeschicks (Chris' Voreinstellung, Abschnitt 9.3).
  const CAPTION_AUSSCHEIDEN=[
    (s)=>"Und ab ins Wasser — "+s+" ist raus!",
    (s)=>"Das war's mit den Nerven, "+s+".",
    (s)=>"Zurück zum Sammelplatz mit dir, "+s+"!",
  ];
  const CAPTION_STURZ_WASSER=[
    (s)=>s+" nimmt ein Bad im Wassergraben!",
    (s)=>"Platsch — "+s+" landet im Wasser.",
  ];

  // HIGHLIGHT-TITEL JE MOMENTART (C3, docs/design/fable-ideen-broadcast-praesentation-30-09.md
  // Abschnitt 4/C3, 01.10.): ein big-Ereignis trug bisher nur seinen Ticker-Satz ("Johanna
  // trifft Greenkraut · 9") -- Play-by-Play, kein Titel. Jetzt setzt JEDE big-Aufrufstelle
  // aller vier Chassis feed()s fuenftes Argument `kind` (vorher nur der Kampf, s.
  // kampfKoKind()), und diese Tabelle bildet es auf das Wort ab, das ein Sender einblendet:
  // gross im Callout (#bbugcallout, der Satz wandert als Caption darunter), als Kicker vor
  // dem Zeitstempel jedes Endstand-Chips und als Etikett der "Szene des Spiels". Ersetzt
  // KAMPF_KIND_LABEL (dieselben vier Kampf-Momentarten, jetzt in Grossbuchstaben wie jede
  // andere Zeile). Reine Beschriftung: `kind` entscheidet NICHT, ob ein Ereignis big ist
  // (das bleibt allein beim jeweiligen Aufrufer und seinen Drosseln), es wird nur gelesen,
  // wenn feed() ohnehin schon den Banner zeigt -- im stummen Messpfad nie (feed() kehrt dort
  // in seiner ersten Zeile zurueck). Ein `kind` ohne Eintrag hier (oder gar keins) faellt
  // still auf das alte Bild zurueck: Satz allein, kein Titel.
  const HIGHLIGHT_TITEL={
    // KAMPF (tdm, mini-dm, battlefield)
    ersteAusschaltung:"FIRST BLOOD",
    fuehrungswechsel:"FÜHRUNGSWECHSEL",
    mehrfachkill:"MEHRFACHAUSSCHALTUNG",
    entscheidend:"SPIELENTSCHEIDEND",
    grosserTreffer:"GROSSER TREFFER",
    kontrollpunkt:"KONTROLLPUNKT",
    gitter:"FALLGITTER",
    bund:"BÜNDNIS",
    verrat:"VERRAT",
    zielansage:"ZIELANSAGE",
    rausgetackelt:"RAUSGETACKELT",
    lavasturz:"LAVA-STURZ",
    abprall:"ABGEPRALLT",
    engstelle:"ENGSTELLE",
    eisrutsch:"AUSGERUTSCHT",
    support:"SUPPORT",
    trade:"TRADE",
    // FELDSPIEL (basketball, hockey, football)
    tor:"TOR",
    dreier:"DREIER",
    dunk:"DUNK",
    spielzug:"SPIELZUG",
    korb:"KORB",
    lauf:"LAUF",
    laufGestoppt:"LAUF GESTOPPT",
    undEins:"UND EINS",
    torwartRaus:"TORWART RAUS",
    touchdown:"TOUCHDOWN",
    fieldGoal:"FIELD GOAL",
    sack:"SACK",
    fumble:"FUMBLE",
    interception:"INTERCEPTION",
    // BAHN (spurt, time-trial, climbing, staffel, takeshis-castle)
    zieleinlauf:"ZIELEINLAUF",
    uebergabeVerpatzt:"ÜBERGABE VERPATZT",
    sturz:"STURZ",
    einbruch:"EINBRUCH",
    ausgeschieden:"AUSGESCHIEDEN",
    rempler:"REMPLER",
    bestzeit:"BESTZEIT",
    hotSeat:"HOT SEAT",
    // BUEHNE (gewichtheben, showcase, eiskunstlauf, breaking, wettessen, speed-schach,
    // i-spy, tennis, fechten)
    gebrochen:"GEBROCHEN",
    angeschlagen:"ANGESCHLAGEN",
    tresor:"TRESOR",
    mauer:"MAUER",        // Wettessen, erste Mauer je Seite (Uebersichts-Paket 03.11., PR 2)
    kippZug:"KIPP-ZUG",
    // T-F1a (Fable-Ideen Buehne-Duell 30.09., Paket 2 "Tennis-Punkt"), NUR Tennis.
    tennisBreak:"BREAK!",
    // T-N1 Druckmesser (Tennis-Nachtkonzept 03.10., abgeschwaecht), NUR Tennis.
    tennisMatchball:"MATCHBALL",
    tennisAbgewehrt:"ABGEWEHRT",
    tennisEntscheidung:"ENTSCHEIDUNGSPUNKT",
    tennisComeback:"COMEBACK",
    entschieden:"ENTSCHIEDEN",
    remis:"REMIS",
    goldenerBuzzer:"GOLDENER BUZZER",
    patzer:"PATZER",
    bestmarke:"BESTMARKE",
    letzterVersuch:"LETZTER VERSUCH",
    kuehnerVersuch:"KÜHNER VERSUCH",
    punktesieg:"PUNKTESIEG",
    knappVorbei:"KNAPP VORBEI",
    zweikampf:"ZWEIKAMPF",
    nullwertung:"NULLWERTUNG",
    // CHASSIS-UEBERGREIFEND
    verletzt:"VERLETZT",   // Verletzung als Moment (alle Chassis)
    zwischenstand:"ZWISCHENSTAND",
    endstand:"ENDSTAND",
  };
  // Zeitfahren (13.12.): der Sturz heisst je Gebiet anders (Lava-, Spalten-, Treibsand-, Sumpf-Sturz); im Node-Motor und im Hoellenschlund bleibt es LAVA-STURZ
  const highlightTitel=(kind)=>(kind&&(kind==="lavasturz"?zfGefahr().titel.toUpperCase():HIGHLIGHT_TITEL[kind]))||null;
  // D3 -- welcher Sender-Sting (TON_KATALOG.broadcast, s.o.) zu welchem `kind` gehoert.
  // Bewusst nur die fuenf Momentarten, die D3 selbst benennt -- nicht jedes `kind`, das
  // HIGHLIGHT_TITEL kennt: ein Sting je `big`-Ereignis waere wieder Play-by-Play-Laerm,
  // genau das, was ein Sender NICHT macht (der spart den Sting fuer die grossen Momente
  // auf). `bestzeit`/`bestmarke` teilen sich den "rekord"-Sting (beides "das ist die
  // beste je gemessene Marke"), `endstand` bekommt den "schluss"-Sting.
  const STING_FUER_KIND={
    fuehrungswechsel:"fuehrungswechsel",
    ersteAusschaltung:"erstesEreignis",
    entscheidend:"entscheidend",
    bestzeit:"rekord",
    bestmarke:"rekord",
    endstand:"schluss",
  };
  // DOPPELUNG VERMEIDEN: einige Ticker-Saetze beginnen schon mit genau dem Titelwort
  // ("GOLDENER BUZZER — Name!", "Torwart raus! ...", "Zielansage: alles auf ..."). Unter dem
  // grossen Titel stuende das Wort dann zweimal uebereinander -- fuer Callout/Chip/Szene wird
  // es deshalb abgeschnitten, aber NUR, wenn ein echtes Trennzeichen folgt ("Field Goal von
  // 42 Yards" bleibt ganz). Der Ticker (#feed) selbst zeigt weiter den vollen Satz.
  function satzOhneTitel(txt,titel){
    if(!titel||txt.slice(0,titel.length).toUpperCase()!==titel)return txt;
    const m=txt.slice(titel.length).match(/^(?:[!:.]\s+|\s+—\s+)/);
    return m?txt.slice(titel.length+m[0].length):txt;
  }

  // TK-4: der Callout soll "0,4 s NACH dem Schwebetext 'ausgeschieden' erscheinen, nicht
  // gleichzeitig" (die Pointe folgt dem Platscher, wie bei Craig Charles) -- ein optionaler
  // sechster Parameter (nach K5s `kind`) statt eines eigenen Verzoegerungs-Parameters an
  // callout() selbst: die Ticker-Zeile (und die HIGHLIGHTS-Buchung, fuer den
  // Endstand-Rueckblick) bleiben sofort, nur der Banner selbst wartet einen echten DOM-Timer
  // ab -- keine Sim-Zeit, exakt wie im Konzept gefordert. Jeder bestehende Aufruf laesst den
  // Parameter weg (undefined -> 0, also sofort wie bisher), bit-identisch fuer alle anderen
  // ~40 feed()-Aufrufstellen.
  // AKTEUR (Broadcast-Audit Runde 2, Punkt 11, 30.09.): optionaler siebter Parameter, NUR
  // fuer die "Szene des Spiels" (waehleSzeneDesSpiels()/renderSzeneDesSpiels() unten) --
  // der Ticker-/Callout-Text `txt` selbst bleibt unveraendert (der bisherige Wortlaut ist
  // an keiner anderen Stelle falsch, nur die Szene-Box nannte bislang NIE, wer den
  // Treffer gesetzt hat, s. Kommentar bei schalteAus()). Reine Zusatzbeschriftung, kein
  // neuer Sim-Zustand, kein rr()-Aufruf -- jeder bestehende feed()-Aufruf laesst den
  // Parameter weg (undefined), bit-identisch fuer alle ~40 anderen Aufrufstellen.
  //
  // TICKER ENTSCHLACKEN + PROTOKOLL-REITER (F1-Broadcast-Audit Runde 2, 30.09., Prio-1-
  // Punkt 8, Messanhang 6.1): "gewoehnliche Treffer/Paesse/Heilungen nicht in den sichtbaren
  // Ticker (TDM 449 Zeilen/min), nur Ereignisse (Ausschaltung, Tor, Wechsel, Rekord); der
  // volle Verlauf gehoert in einen einklappbaren 'Protokoll'-Reiter. Zielband <= 30
  // Zeilen/min." Nachgemessen vor dieser Aenderung (scripts/miss-ticker-dichte.mjs,
  // deterministisch, Tempo-1x-Sendezeit): TDM 487, Battlefield 180, Eiskunstlauf 140,
  // Schach/Tennis/Takeshi um 120 Zeilen je Minute.
  //
  // JEDE Zeile landet weiterhin vollstaendig in #protokoll (nichts geht verloren, keine
  // Deckelung). Ob sie AUCH im sichtbaren Ticker #feed steht, entscheidet ihre STUFE --
  // optionaler achter Parameter, jede bestehende Aufrufstelle ohne ihn bleibt "normal":
  //   * "ereignis" -- immer im Ticker. Automatisch fuer jede big-Zeile (Banner/HIGHLIGHTS,
  //     die Drosseln kampfGrossDrosseln/buehneBahnGrossDrosseln haben schon entschieden)
  //     und jede Zeile mit Momentart `kind`; ausdruecklich gesetzt an den Ereignis-
  //     Aufrufstellen der Audit-Liste (Ausschaltung, Tor, Wechsel, Rekord ...).
  //     FALLE (zweimal hineingelaufen -- Merge 0fd081b3d am 01.10., dann erneut bis zum
  //     TDM-Broadcast-Paket, 07.10., docs/design/tdm-broadcast-paket-plan-07-10.md Abschnitt 2.2):
  //     `kind` schlaegt IMMER eine ausdruecklich uebergebene stufe="routine" -- eine
  //     Aufrufstelle, die kind UND stufe:"routine" gemeinsam uebergibt, OHNE dass kind an
  //     `big` haengt, landet trotz "routine" vollstaendig im sichtbaren Ticker. kind nur bei
  //     wirklichem Banner (big) uebergeben, nie bedingungslos.
  //     Vierter Fall (Bahn-Einbruch, 07.10. behoben, docs/design/time-trial-broadcast-
  //     paket-plan-07-10.md Abschnitt 3): die Zwischenzeit-Zeile (TT-1) in updateHudBahn()
  //     uebergibt `kind="bestzeit"` bewusst weiter bedingungslos -- Zwischenzeiten sollen
  //     alle im Ticker stehen, das ist keine fuenfte Instanz dieser Falle, s. Plan 3.1.
  //   * "routine" -- nur im Protokoll (ausser sie ist big): die Massenzeilen, die der Audit
  //     ausdruecklich nennt -- gewoehnlicher Treffer, Heilung, Pass, Skillwahl.
  //   * "normal" (Vorgabe) -- im Ticker, solange das Zeilenbudget reicht.
  // ZEILENBUDGET: ein Token-Eimer ueber die SENDEZEIT (tickerSendeT, s.u.), der sich mit
  // TICKER_ZEILEN_JE_MIN/60 Zeilen je Sekunde fuellt und hoechstens TICKER_BUDGET_VORRAT
  // Zeilen vorhaelt (so gehen gleichzeitige Zeilen in ruhigen Disziplinen nicht verloren,
  // z.B. Wettessens Minutenzeile neben einem Durchgang). "normal"-Zeilen brauchen ein volles
  // Token. Ereignisse kommen IMMER durch, ziehen aber ebenfalls ein Token ab -- bis hinunter
  // zu TICKER_BUDGET_SCHULD: nach einer Ereignis-Haeufung schweigen die "normal"-Zeilen, bis
  // die Schuld abgetragen ist (hoechstens ~17 s), statt den Ticker ueber das Band zu
  // schieben (Eiskunstlauf: zehn big-Elemente in den ersten zehn Sekunden). 28 statt glatt
  // 30 je Minute: zwei Zeilen Reserve fuer Eroeffnungs- und Schlusszeile ("Aufstellung
  // steht.", "... gewinnt"), die in einem Ein-Minuten-Spiel sonst allein das Band reissen.
  // Stille Disziplinen (Staffel 5/min, Gewichtheben 12/min) verlieren gar nichts -- dort
  // reicht das Budget immer.
  //
  // SENDEZEIT STATT WANDUHR: tickerSendeT waechst um GENAU 1/60 je stepSim()-Aufruf aus
  // loop() bzw. sondenLauf() -- bei Tempo 1x ist das exakt eine echte Sechzigstelsekunde
  // (loop(): acc+=dt*speed, je 1/60 ein stepSim()). Die Auswahl ist damit deterministisch
  // (gleicher Verlauf -> derselbe Ticker), unabhaengig von Tempo und Bildrate, und laeuft in
  // allen vier Chassis auf derselben Uhr -- die Anzeige-Uhren (t*zeitFaktor()/rennT/
  // buehneT/fsT) taugen dafuer nicht, Buehne und Feldspiel zaehlen dort ungedehnte
  // Simulationszeit (Audit 3.7).
  //
  // REINE ANZEIGE (Klasse A): kein rr()-Aufruf, kein Simulationszustand; `big`, Callout und
  // HIGHLIGHTS bleiben exakt wie vorher, und im stummen Messpfad (miss-alle-disziplinen.mjs)
  // kehrt feed() wie bisher sofort zurueck.
  const TICKER_ZEILEN_JE_MIN=28, TICKER_BUDGET_VORRAT=4, TICKER_BUDGET_SCHULD=-8, TICKER_BUDGET_START=2;
  let tickerSendeT=0, tickerBudget=TICKER_BUDGET_START, tickerBudgetT=0, tickerNurProtokoll=0;
  function tickerZeigt(stufe){
    tickerBudget=Math.min(TICKER_BUDGET_VORRAT,
      tickerBudget+(tickerSendeT-tickerBudgetT)*TICKER_ZEILEN_JE_MIN/60);
    tickerBudgetT=tickerSendeT;
    if(stufe==="ereignis"){ tickerBudget=Math.max(TICKER_BUDGET_SCHULD,tickerBudget-1); return true; }
    if(stufe==="routine")return false;
    if(tickerBudget>=1){ tickerBudget-=1; return true; }
    return false;
  }
  function tickerZuruecksetzen(){
    tickerSendeT=0; tickerBudget=TICKER_BUDGET_START; tickerBudgetT=0; tickerNurProtokoll=0;
    const p=document.getElementById("protokoll"); if(p)p.textContent="";
    protokollZaehlerZeigen();
  }
  // "+N" am Protokoll-Reiter: wie viele Zeilen dieses Spiels NUR im Protokoll stehen --
  // dasselbe "+N weitere statt stillschweigend abschneiden" wie kuratiereHighlights().
  function protokollZaehlerZeigen(){
    const m=document.getElementById("protmehr"); if(!m)return;
    m.hidden=tickerNurProtokoll===0;
    m.textContent="+"+tickerNurProtokoll.toLocaleString("de-DE");
    const tb=document.getElementById("ftProtokoll");
    if(tb)tb.title=tickerNurProtokoll
      ?tickerNurProtokoll+" Zeilen stehen nur im Protokoll, nicht im Ticker"
      :"Vollständiger Spielverlauf";
  }
  // Kurzformen fuer die beiden ausdruecklichen Stufen -- alle uebrigen Parameter wie feed().
  // Funktionsdeklarationen (gehoben), damit sie wie feed() selbst von jeder Stelle aus
  // aufrufbar sind, unabhaengig davon, wo im Modul der Aufruf steht.
  function feedRoutine(side,txt,big){ feed(side,txt,big,undefined,undefined,undefined,undefined,"routine"); }
  function feedEreignis(side,txt,big,caption){ feed(side,txt,big,caption,undefined,undefined,undefined,"ereignis"); }
  function feed(side,txt,big,caption,kind,verzoegerungMs,akteur,stufe,banner){   // banner: kuerzerer Satz nur fuers grosse Band
    if(stumm)return;
    // SEITE DER ZEILE (22.12.): 0 = Heim, 1 = Gast (2/3 = Vierergruppe). Alles andere (null, -1) gehoert KEINEM Team (Remis, Zwischenstand,
    // Periodenende) und bekommt die Klasse "n": der Spielverlauf zeigt dort kein Teamkuerzel. Banner und Highlights bleiben wie bisher auf 0.
    const neutral=typeof side!=="number"||side<0;
    if(neutral)side=0;
    if(big&&kind==="rempler"&&typeof sgBannerAus!=="undefined"&&sgBannerAus)big=false;   // Staffel-Gelaende (84-06): kein grosses Banner, die Regie blendet eine Meldung je Kette ein
    try{ const rm=window.__arenaRahmen; if(rm&&rm.aktiv&&typeof rm.ereignis==="function")rm.ereignis(String(txt==null?"":txt),kind); }catch{} // Ruckel-Aufzeichner (20.12.): nur Anzeige
    const f=document.getElementById("feed");
    const d=el("div");
    // Fable-Fund (Runde 2, 25.08.): jede Feed-Zeile zeigte "0:00", unabhaengig vom
    // echten Spielverlauf — der Stempel hing fest an `t`, der Kampf-eigenen Uhr, die
    // auf der Bahn/Buehne/im Feldspiel nie hochgezaehlt wird (die haben ihre eigenen
    // Uhren fsT/buehneT/rennT). Jetzt zeigt der Stempel dieselbe Uhr, die auch im
    // Kopf angezeigt wird (s. updateHudFeldspiel/-Buehne/-Bahn).
    //
    // ARENA-ZEIT-FIX (27.09.): fuer Kampf (tdm/mini-dm/battlefield, istKampf()) blieb hier
    // bis eben der rohe Simulations-`t` stehen, waehrend updateHud() die Kopfzeilen-Uhr
    // laengst `t*zeitFaktor()` zeigt (s. dort) — bei Battlefields ZEIT_DEHNUNG.battlefield=5,00
    // stand am Spielende "1:59" im Kopf und "0:23" in derselben Ticker-Zeile/denselben
    // Hoehepunkten fuer denselben Moment. Dieselbe Skalierung wie bei Bahn zwei Zeilen
    // ueber dieser: `t*zeitFaktor()`, keine neue Formel.
    //
    // BROADCAST-PAKET A, PUNKT 3 (06.10.): `fsT`/`buehneT` blieben hier bis eben ROH, obwohl
    // updateHudFeldspiel() (`fsTAnzeige=fsT*zeitFaktor()`) und bodenEis()/updateHudBuehne()
    // (`buehneTAnzeige=buehneT*zeitFaktor()`) laengst auf die skalierte Uhr umgestellt sind --
    // derselbe Fund wie beim Kampf-`t` zwei Jahre vorher, nur fuer Feldspiel/Buehne nie
    // nachgezogen. Folge: bei Zeitdehnung (z.B. Hockey/Gewichtheben/Fechten) zeigte der
    // Ticker eine Zeit, die der sichtbaren Kopfzeilen-Uhr klar hinterherhinkt (gemessen:
    // Hockey-Ticker "4:00 Schlusssirene" nach rund 8 Sendeminuten). Bei zeitFaktor()===1
    // (kein Dehnungsfaktor fuer diese Disziplin) aendert sich sichtbar nichts.
    // Q2 (20.12.): Wettessen stempelt die Spielzeit (Minute x von allen Gaengen, Ende = "gespielt"), nicht die Sendezeit -- vorher endete
    // der Verlauf bei 3:00, der Kopf zeigte 6:20 (Restzeit im Gang) und der Endstand "0:00 gespielt". Nur Anzeige.
    const anzeigeT=istFeldspiel(disc)?fsT*zeitFaktor():(istBuehne(disc)&&disc==="wettessen"&&TEILNEHMER[0])?(done?BB().rundenN:Math.max(0,TEILNEHMER[0].aktuell+1))*60:istBuehne(disc)?buehneAnzeigeT():istBahn(disc)?rennT*zeitFaktor():t*zeitFaktor();
    // MINUTENUMBRUCH (Welle-2-Fund, time-trial-einzelzeitfahren-wertung-plan-05-09.md
    // Abschnitt 1.5): vorher immer "0:"+Sekunden ohne Ueberlauf — auf der Bahn stand dort
    // "0:66"/"0:99", waehrend die Kopfzeile (updateHudBahn) korrekt "1:39" zeigt. Dieselbe
    // Umrechnung wie dort, nur hier fuer den Ticker-Zeitstempel.
    d.appendChild(el("span","tk",Math.floor(anzeigeT/60)+":"+String(Math.floor(anzeigeT%60)).padStart(2,"0")));
    const tSpan=el("span",(neutral?"n":side===0?"h":"a")+(big?" big":""),txt);
    if(side>=2&&istKampf(disc))tSpan.style.color=kampfSeitenFarbe(side); // Pod-Seite 2/3
    if(side>=2&&bahnPodAnzeigeAktiv())tSpan.style.color=bahnSeitenFarbe(side); // Bahn-Pod-Seite 2/3
    d.appendChild(tSpan);
    // PUNKT 8 (s. Kopfkommentar bei TICKER_ZEILEN_JE_MIN): erst ins vollstaendige Protokoll,
    // dann -- je nach Stufe und Budget -- eine Kopie in den sichtbaren Ticker.
    // Ohne #protokoll (aeltere, zwischengespeicherte battle-mode.html-Huelle) gibt es keinen
    // Ort fuer ausgeblendete Zeilen -- dann bleibt alles im Ticker wie vorher.
    const p=document.getElementById("protokoll");
    const imTicker=!p||tickerZeigt(big||kind?"ereignis":stufe);
    if(p){
      const pd=d.cloneNode(true);
      if(!imTicker)pd.classList.add("nurprot");
      // Nur mitscrollen, wenn der Leser gerade unten steht -- wer im Protokoll
      // zurueckliest, wird nicht bei jeder neuen Zeile ans Ende gerissen.
      const unten=p.hidden||p.scrollHeight-p.scrollTop-p.clientHeight<24;
      p.appendChild(pd);
      if(unten&&!p.hidden)p.scrollTop=p.scrollHeight;
    }
    if(imTicker){
      f.appendChild(d);
      while(f.children.length>140)f.removeChild(f.firstChild);
      f.scrollTop=f.scrollHeight;
    }else{
      tickerNurProtokoll++;
      protokollZaehlerZeigen();
    }
    // BROADCAST-CALLOUT + HOEHEPUNKTE: dasselbe big-Flag, das oben schon die Ticker-Zeile
    // fett setzt, loest hier zusaetzlich den kurzen Banner aus und sammelt das Ereignis
    // fuer den Endstand-Rueckblick (Abschnitt 4.3/4.4). Reine Anzeige-Folge desselben
    // Aufrufs -- big selbst entscheidet nach wie vor NUR ueber die CSS-Klasse oben, hier
    // kommt keine zweite Bedeutung dazu.
    if(big){
      // KIND (K5, Broadcast-Optik-Recherche 27.09., Abschnitt 3/K5 Stufe 1): welche
      // Momentart dieses Ereignis traegt -- nur ein optionales Anzeige-Etikett fuer
      // waehleSzeneDesSpiels() (s.u.) und den Highlight-Titel (C3), kein Einfluss auf
      // big/HIGHLIGHTS-Aufnahme selbst (die entscheidet ausschliesslich der Aufrufer und
      // seine Drossel). waehleSzeneDesSpiels() wertet `kind` nur im Kampf aus (s. dort).
      // C3 (01.10.): `kind` ist seit dem Highlight-Titel-Paket an JEDER big-Aufrufstelle
      // aller vier Chassis gesetzt (s. HIGHLIGHT_TITEL oben) -- der Banner bekommt daraus
      // seinen grossen Titel, die HIGHLIGHTS-Buchung traegt `kind` unveraendert weiter
      // (renderHighlights()/renderSzeneDesSpiels() lesen den Titel erst beim Endstand nach).
      HIGHLIGHTS.push({side,txt,t:anzeigeT,kind,akteur});
      klangMoment(kind); // Publikum der gemeinsamen Klangkulisse (61-50)
      const titel=highlightTitel(kind);
      let vz=verzoegerungMs, pausierbar=false;
      if(!vz&&kind!=="schiri"&&typeof zfSchiriWarteMs==="function"){ vz=zfSchiriWarteMs(); pausierbar=vz>0; }   // 61-14 (Zeitfahren): waehrend das Urteil des Schiris steht, wartet jede andere grosse Meldung (eine Meldung je Moment), mit der Pause des Rennens
      // SUPPORT-KARTE (Zeitfahren, 20.12., 64-06): der Takt zeigt sie erst, wenn Akteur und Ziel im Bild stehen (und nimmt sie mit dem Bild wieder weg); Ticker und Highlights oben bleiben wie sie sind
      const kartePerTakt=kind==="support"&&typeof zfSupportKarteNimm==="function"&&zfSupportKarteNimm(txt,caption,titel,side);
      // Battlefield auf der Iso-Buehne (23.12.): Buendnis und Verrat haben dort ihre eigene Tafel; der Kasten links waere dieselbe Meldung doppelt.
      const eigeneTafel=(kind==="bund"||kind==="verrat")&&typeof bfIsoAktiv==="function"&&bfIsoAktiv();
      if(kartePerTakt){ /* Takt zeigt Karte und Sting */ }
      else if(eigeneTafel){ /* 61-22 zeigt die Tafel */ }
      // <hash-aus> Penaltyschiessen Iso (23.12.): der Ruf steht am Tor (61-35), nur der Sting unten spielt weiter.
      else if(typeof hsiEigenerRuf==="function"&&hsiEigenerRuf(kind)){ /* keine Karte */ }
      // </hash-aus>
      // Spurt-Draengeln: in der Iso-Ansicht setzt die Kamera (65-03, spiDraengeln) das Band, damit Band und Bild dieselben zwei zeigen.
      else if(kind==="rempler"&&istBahn(disc)&&typeof spurtDrgAn==="function"&&(spurtDrgAn()||sphDrgAn())&&spiIsoAn()){ /* Kamera zeigt das Band */ }
      else if(kind==="mauersturm"||kind==="mauersturm-moment"){ /* Mauersturm (65-07): die Buehne zeigt es selbst, nur Spielverlauf und Hoehepunkte */ }
      else if(kind==="gitter"){ /* Hatz-Fallgitter: die Arena zeigt es selbst (65-03), hier nur Spielverlauf und Hoehepunkte */ }
      else if(vz)(pausierbar?ptSet:setTimeout)(()=>callout(banner||txt,caption,titel,side,kind),vz);
      else callout(banner||txt,caption,titel,side,kind);
      // D3 -- SENDER-STING: ZUSAETZLICH zum vorhandenen Disziplin-Ton (TON_KATALOG[disc],
      // von den Aufrufern dieser Funktion selbst schon vorher per sfx() abgefeuert), 30%
      // leiser als der Standardpegel (Chris' Voreinstellung, Abschnitt 8 Punkt 5: "der
      // Disziplin-Ton sagt WAS, der Sting sagt WIE WICHTIG"). Dieselbe Verzoegerung wie
      // der Callout oben, damit beide im selben Moment einsetzen; `sfx()` ist bereits
      // try/catch-abgesichert und ein No-Op ohne AudioContext/vor der ersten Nutzergeste.
      const stingKey=kartePerTakt?null:STING_FUER_KIND[kind];
      if(stingKey){
        if(vz)(pausierbar?ptSet:setTimeout)(()=>sfx("broadcast",stingKey,0.42),vz);
        else sfx("broadcast",stingKey,0.42);
      }
    }
  }

  function finish(){
    if(done)return;done=true;running=false;
    // Ende-Meldung an den Host (Spieltags-Ansicht, s. meldeSpielEnde) -- erst NACH diesem Aufruf,
    // wenn Endstand und Sieger-Banner stehen. Reine Mitteilung, beruehrt keinen Spielzustand.
    // `if(done)`: headless Laeufe (window.__arena.spiele*, Pod-Vorberechnungen) gehen ebenfalls
    // durch finish(), stellen danach aber per M.zurueck() den sichtbaren Zustand wieder her -- ist
    // das sichtbare Spiel beim Feuern nicht zu Ende, war es kein Ende, das jemand gesehen hat.
    setTimeout(()=>{ if(done)meldeSpielEnde(); },0);
    document.getElementById("play").textContent="Vorbei";
    renderEndstand();
    // BATTLEFIELD-DOMINATION (s. ARENA_DOMINATION/dominationSieger oben): eigene Feed-
    // Meldung, die den tatsaechlichen Sieg-Weg benennt (Elimination, Punktelimit oder
    // Zeitablauf) — TDM/Mini-DM/das alte Verhalten unten bleiben unberuehrt, weil KP dort
    // immer null ist.
    if(KP&&KP.pod){
      // POD (02.11.): Platzierung aller N Teams statt "X gewinnt" (s. bfPodPlatzierung).
      const pl=bfPodPlatzierung();
      const zeile=pl.reihenfolge.map(s=>pl.platz[s]+". "+kampfTeamName(s)+" ("+Math.round(pl.punkte[s])+")").join(" · ");
      feed(pl.sieger,(pl.sieger==null?"Geteilter erster Platz":kampfTeamName(pl.sieger)+" gewinnt die Vierergruppe")
        +" — "+zeile,true,undefined,"endstand");
      renderHighlights();
      updateHud();
      return;
    }
    if(KP){
      const sieger=kampfSieger();
      const elimSieg=live(0).length===0||live(1).length===0;
      const grund=elimSieg?"— der Gegner liegt komplett am Boden"
        :(KP.punkte[0]>=KP.punkteZumSieg||KP.punkte[1]>=KP.punkteZumSieg)
          ?"— Kontrollpunkt-Punktelimit erreicht ("+Math.round(KP.punkte[0])+":"+Math.round(KP.punkte[1])+")"
          :"— nach Zeitablauf mehr Kontrollpunkt-Punkte ("+Math.round(KP.punkte[0])+":"+Math.round(KP.punkte[1])+")";
      feed(sieger,(sieger===0?VEREIN[0].name+" gewinnt ":sieger===1?VEREIN[1].name+" gewinnt ":"Unentschieden ")+grund,true,undefined,"endstand");
      // OFF-BY-ONE-FIX (Messmethoden-Review, 27.09.): renderEndstand()/renderHighlights()
      // oben hat den #ehighlights-Snapshot schon VOR dieser Sieg-Zeile gebaut, die per
      // feed(...,true) immer ungedrosselt (big=true) durchlaeuft. Die Sieg-Zeile landet
      // damit zwar im #feed-Ticker und in HIGHLIGHTS[], aber nicht mehr im bereits
      // gerenderten Snapshot -- ein zweiter, idempotenter Aufruf holt sie nach, ohne die
      // Reihenfolge von renderEndstand() (Sieger-Text/Tabellen, unabhaengig von dieser
      // feed()-Zeile) anzutasten.
      renderHighlights();
      updateHud();
      return;
    }
    // TDM: KEIN KILL-LIMIT (Chris, 26.09.): "es wird bis zum Ende von z.B. 6 Minuten
    // gespielt, wer am Ende am meisten gescored hat, hat gewonnen." Score ist die Summe
    // der Ausschaltungen je Seite UEBER DAS GANZE SPIEL (u.st.ko, respawnfest — jeder
    // Kaempfer sammelt ueber seine ganze Einsatzzeit, nicht nur bis zu seinem eigenen
    // ersten Tod). Der Vergleich unten (nR-live(1).length) waere hier falsch: mit Respawn
    // ist "aktuell lebend" am Spielende reiner Zufall (wer gerade respawnt), keine Summe
    // mehr ueber das ganze Spiel.
    if(disc==="tdm"){
      const scoreL=U.filter(u=>u.side===0).reduce((s,u)=>s+u.st.ko,0);
      const scoreR=U.filter(u=>u.side===1).reduce((s,u)=>s+u.st.ko,0);
      const sieger=kampfSieger();
      const serieText=(tdmReplay&&tdmReplay.serie)?tdmReplay.siege[0]+":"+tdmReplay.siege[1]+" Gefechte, ":"";
      const respHin=(tdmReplay&&tdmReplay.respawn&&tdmReplay.g.gefecht.gespielt>tdmReplay.g.gefecht.regel.takte)?(scoreL===scoreR?" (Entscheidung nach Team-Impact)":" (nach Verlängerung)"):"";
      feed(sieger,(sieger===0?VEREIN[0].name+" gewinnt ":sieger===1?VEREIN[1].name+" gewinnt ":"Unentschieden ")+serieText+scoreL+":"+scoreR+" Ausschaltungen"+respHin,true,undefined,"endstand");
      // OFF-BY-ONE-FIX (s. Kommentar im Domination-Zweig oben): dieselbe Sieg-Zeile-fehlt-
      // im-Snapshot-Luecke, hier fuer TDM.
      renderHighlights();
      updateHud();
      return;
    }
    const nL=U.filter(u=>u.side===0).length,nR=U.filter(u=>u.side===1).length;
    const pL=nR-live(1).length, pR=nL-live(0).length;
    const sieger=kampfSieger();
    feed(sieger,(sieger===0?VEREIN[0].name+" gewinnt ":sieger===1?VEREIN[1].name+" gewinnt ":"Unentschieden ")+pL+":"+pR+" Disziplinpunkte",true,undefined,"endstand");
    // OFF-BY-ONE-FIX (s. Kommentar im Domination-Zweig oben): dieselbe Luecke fuer den
    // generischen Elimination-Zweig (Battlefield ohne Kontrollpunkte, u.a.).
    renderHighlights();
    updateHud();
  }

  // ===================================================================================
  // ZEIT-DEHNUNG. Chris: "und dann am besten so bauen dass die runde immer so ungefaehr
  // 60 sekunden dauert." Buehne und Feldspiel haben das schon ueber ihre eigene
  // rundenDauer (sie rechnen jeden Durchgang vorab durch und enthuellen ihn nur noch
  // kosmetisch — Tempo aendern ist dort ein einzelner Zeitwert). Kampf und Bahn laufen
  // dagegen als durchgehende Physik: JEDE Formel darin haengt an dt (Reserveverbrauch,
  // Abklingzeiten, Ermuedung, Zufallschancen pro Tick). Genau deshalb stand diese Aufgabe
  // bisher zurueckgestellt — irgendeine dieser Konstanten anzufassen, haette das ueber
  // zwanzig Disziplinen hinweg mit viel Messarbeit gerade erst passend gemachte
  // Kraefteverhaeltnis wieder verstellen koennen.
  //
  // Der sichere Weg: an keiner Formel etwas aendern, nur wie viel SIMULATIONSZEIT ein
  // echter Sekundenbruchteil beim Zusehen bewegt. stepSim/stepSpurt bekommen bei TEMPO 1x
  // exakt dieselbe Tick-Folge wie vorher, nur kleiner dosiert (dt/Faktor statt dt). Weil
  // jede Formel darin ausschliesslich ueber dt skaliert, aendert das die INNERE Balance
  // nicht: derselbe Kampf, dasselbe Rennen, nur in mehr echten Sekunden erzaehlt — wie ein
  // Film in Zeitlupe, nicht wie ein umgeschriebenes Drehbuch. Die Messreihen
  // (serieVon/bahnSerie/einflussVon) laufen NICHT durch diese Schleife, sondern rufen
  // stepSim/stepSpurt direkt mit festem 1/60 auf und bleiben unangetastet — nachgemessen:
  // beide liefern nach dieser Aenderung dieselben Werte wie vorher.
  //
  // Die Faktoren kommen aus der gemessenen Ist-Dauer (n=20) geteilt durch 60s. Fehlt eine
  // Disziplin in der Liste, bleibt sie unangetastet (Faktor 1 — das gilt automatisch fuer
  // Buehne und Feldspiel, die ihr Tempo schon anders steuern).
  //
  // SPURT-AUSNAHME (Chris' Fund 06.09.): "spurt sollte ca 3 minuten dauern damit man sich
  // das auch in ruhe angucken kann und kleine unterschiede erkennt" — 60s Zuschauzeit war
  // fuer Spurt zu knapp, um Laeufer nebeneinander zu vergleichen. Nachgemessen (Playwright,
  // Standard-Saat 1337, Chris' Formel-Klick "Kampf starten"): mit dem alten Faktor 5,36
  // dauerte ein Rennen real 86,6 s (1:26) bis zum Zieleinlauf — schon laenger als die
  // angepeilten 60s (die Hindernislauf-Umstellung Anfang September hat die Rennen selbst
  // laenger gemacht, ohne den Faktor nachzuziehen), aber weit unter den gewuenschten 180 s.
  // Faktor linear hochskaliert (5,36 * 180/86,6 = 11,14 -> 183,6 s / 3:03 real
  // nachgemessen, dieselbe Standard-Saat, Abweichung durch Frame-Rundung im rAF-Loop).
  // Das betrifft NUR, wie viele echte Sekunden ein Simulationstick beim Zusehen kostet
  // (stepSpurt bekommt weiterhin exakt dieselbe dt-Folge, nur kleiner dosiert) — nicht
  // MOTOREN.spurt.wert()/rho-Messung, die stepSpurt fest mit 1/60 aufruft und NIE durch
  // diese Schleife bzw. ZEIT_DEHNUNG laeuft (s. Kommentar unten), und nicht die angezeigte
  // Zielzeit (u.fertig, z.B. "13,5 s" im Endstand): die bleibt rennT im Simulationsmassstab
  // und wird nie mit zeitFaktor() multipliziert (nur die laufende Uhr #clock waehrend des
  // Rennens rechnet rennT*zeitFaktor() zurueck auf echte Sekunden, s. updateHudBahn — das
  // ist die Uhr, die der Zuschauer waehrend des Rennens live sieht, nicht die Endzeit-Spalte
  // im Endstand-Overlay). Bit-identische Rangtreue nachgemessen: node
  // scripts/miss-alle-disziplinen.mjs 24 spurt vor UND nach dieser Aenderung liefert
  // 0,871 rho/Spiel, 0,905 rho Saison — unveraendert, wie fuer eine reine dt-Streckung
  // erwartet.
  //
  // STAFFEL-AUSNAHME (Oval/Broadcast-HUD-Umsetzung, 06.09., docs/design/staffel-oval-
  // broadcast-hud-recherche-06-09.md Abschnitt 6): Chris' Auftrag verlangt fuer die
  // Staffel ausdruecklich dieselben "3 Minuten oder so" wie fuer Spurt, nicht die
  // uniforme 60-s-Zielgroesse der anderen Bahnen — der alte Faktor 4,65 war auf 60 s
  // gerechnet, nie auf 180 s. NICHT einfach uebernommen (die Herleitung im Dokument war
  // eine Schaetzung aus einer AELTEREN Ist-Dauer-Messung), sondern nachgemessen, exakt
  // dieselbe Methode wie beim Spurt-Fix direkt darueber (Playwright, Standard-Saat 1337,
  // Chris' Formel-Klick "Kampf starten"): mit dem alten Faktor 4,65 dauerte ein
  // Staffel-Rennen real 60,4 s bis zum Zieleinlauf. Die Oval-Zeichnung/das Broadcast-
  // HUD in derselben PR aendern an dieser Ist-Dauer nichts (reine Praesentation, liest
  // `u.pos` nur lesend, s. Kommentare an ovalPunkt()/staffelZeitDelta() oben) — die
  // Messung gilt deshalb vor und nach jenen Aenderungen gleichermassen.
  //
  // Erster Hochrechnungsschritt (4,65 * 180/60,4 = 13,86) lag beim Nachmessen bei
  // 170,3 s (2:49) statt 180 s — dieselbe Art Abweichung wie Spurts "Frame-Rundung im
  // rAF-Loop" oben, hier deutlicher, weil ein groesserer Faktor den Simulationstick in
  // kleinere dt-Schritte teilt und damit die GENAUE Abfolge der Zufallszuege (rr(),
  // z.B. Wechselpatzer/Windschatten-Wechsel) leicht verschiebt — dieselbe Saat, aber
  // nicht mehr exakt dieselbe Tick-Zahl bis zum Ziel. Zweiter, aus DIESER Messung
  // linear nachskalierter Schritt (13,86 * 180/170,3 = 14,65): erneut nachgemessen,
  // angezeigte Uhr beim Zieleinlauf 2:58 (178 s), innerhalb der ueblichen Toleranz.
  //
  // Dieselbe Garantie wie bei Spurt: stepSpurt/MOTOREN.staffel.wert() laufen nie durch
  // diese Schleife, nachgemessen bit-identisch mit node scripts/miss-alle-disziplinen.mjs
  // 24 staffel (0,915 rho/Spiel, 0,951 rho Saison, vor und nach dieser Zeile UND vor/nach
  // Oval+HUD).
  const ZEIT_DEHNUNG={
    tdm:1.88, "mini-dm":2.86, fechten:1.62, battlefield:5.00,
    spurt:11.14, staffel:14.65, "time-trial":4.38, climbing:4.38, "takeshis-castle":2.17,
    // Chris' Fund (29.08.): die Bewegung auf dem Court wirkt zu hektisch, um ihr zu
    // folgen. tempoPx selbst anzufassen wuerde die Matrix-Balance neu aufrollen (s.
    // die ausfuehrliche Herleitung beim tempoPx-Koeffizienten, bewegeSpielerLive) — der
    // Kommentar direkt ueber dieser Tabelle sagt es selbst: eine reine dt-Streckung
    // aendert an der INNEREN Balance nichts, nur an der Erzaehlgeschwindigkeit. Faktor 2
    // heisst doppelt so viele echte Sekunden fuer dieselbe Spielsekunde — Bewegung wirkt
    // halb so schnell, ohne dass sich verschiebt, wer zuerst am Ball/Rebound/Slot ist.
    //
    // ZURUECKGENOMMEN AUF 1 (06.09., Chris woertlich: "basketball sollte doch 1,5 minuten
    // lange viertel haben"). Mit Faktor 2 UND VIERTEL_DAUER_BASKETBALL=90 Simulationssekunden
    // (s. dort) dauerte ein Viertel real 90*2=180s=3 Minuten Zuschauzeit statt der
    // vereinbarten 1,5 — die "1:30"-Korrektur vom 01.09. (Commit 8d2dd60c) hatte das
    // GAME-CLOCK-Ziel (die angezeigte Uhr zaehlt bis 1:30 runter) getroffen, aber nicht
    // gegen den schon damals gesetzten ZEIT_DEHNUNG-Faktor gegengerechnet — die eigene
    // Randnotiz jener Runde ("bei ZEIT_DEHNUNG.basketball=2 also ~12 Minuten Zuschauzeit")
    // haette das schon damals auffallen muessen. Faktor 1 macht 90 Simulationssekunden zu
    // 90 realen Sekunden = 1,5 Minuten, genau das jetzt bestaetigte Ziel — UND haelt die
    // angezeigte Uhr weiter bei "1:30" (die zaehlt in Simulationssekunden, s. updateHudFeldspiel,
    // unveraendert von diesem Faktor). Reiner Praesentationswert: `feldspielProbe`/
    // `disziplinMessen` (Abnahme-Sonden) rufen stepFeldspiel() in einer eigenen Schleife mit
    // festem 1/60 auf, NIE durch loop()/zeitFaktor() — Rangtreue bit-identisch nachgemessen
    // (scripts/miss-alle-disziplinen.mjs 24 basketball vor/nach dieser Zeile). Die "zu
    // hektisch"-Sorge vom 29.08. bezog sich auf dieselbe Zeichenflaeche wie heute; ein
    // erneuter Fund dazu ist ein eigenes Ticket, kein Grund, Chris' expliziten Auftrag zur
    // Viertellaenge liegen zu lassen.
    //
    // 18.11. AUF 1,5 (Chris woertlich: "basketball laeuft von den Spielzuegen, Passen etc zu
    // schnell schon auf 1x ab, man kann optisch kaum mit den Augen folgen"). Seit Runde 1/2
    // (Laufwege, echter Korb, Kamera) passiert je Sekunde deutlich mehr Sichtbares. 1,5 macht
    // aus 90 Simulationssekunden 135 Zuschausekunden (Viertel 2:15, Spiel rund 9 Minuten);
    // die Uhr im HUD zaehlt weiter Simulationssekunden ("1:30"). Wer es schneller will, nimmt
    // 2x. Reine Praesentation wie oben: Sonden laufen nie durch zeitFaktor(), der
    // Wertungs-Fingerabdruck ist unveraendert (nachgemessen).
    // 30.12. AUF 2 (Chris: "tempo 1x ist immer noch viel zu schnell beim basketball, alle wuseln wild rum"): Figuren liefen bei 0,93 im Median
    // rund 6 m/s. Die Laenge faengt das Best-of ab. Rueckweg zusammen mit dem ruhigen Aufbau (?bbruhe=0 -> wieder 0,93).
    basketball:2,
    // Hockey bekommt denselben Faktor aus demselben Grund (Chris' Fund zur Hektik auf dem
    // Court): 240 s Simulationszeit werden damit zu rund 8 Minuten Zuschauzeit. Eishockey
    // ist im Original schneller als Basketball, aber die Lesbarkeit auf einem 1240x470
    // grossen Feld haengt an der Zeichenflaeche, nicht am Vorbild.
    hockey:2,
    // GEWICHTHEBEN (Chris' Fund, 06.09., woertlich: "dann geht es sehr schnell und ist sehr
    // unueberischtlich"). BUEHNE_ART.gewichtheben.rundenDauer=1,55 ist eine SIMULATIONS-
    // Sekunde je Versuch — bei Faktor 1 (die Buehne stand bislang NICHT in dieser Tabelle,
    // der Kommentar oben nennt Buehne pauschal "steuert ihr Tempo schon anders", was fuer
    // Gewichtheben real nur ein einziger fester rundenDauer-Wert ist, keine dt-Physik) sind
    // das 1,55 ECHTE Sekunden zwischen Ansage, Hebung und Ergebnis — zu knapp, um Ansage,
    // Hantel-Animation (s. zeichneHeben) und gueltig/ungueltig nacheinander wahrzunehmen.
    // Faktor 4 macht daraus rund 6,2 s je Versuch (72 Versuche je Spiel, sechs Duelle) —
    // in der Mitte von Chris' Zielspanne 4 bis 8 s, in derselben Groessenordnung wie die
    // bereits gedehnten Bahn-Disziplinen (staffel 4,65, time-trial/climbing 4,38), ohne das
    // gesamte Spiel (dann rund 7,4 statt bisher 1,9 Minuten) unangemessen zu strecken.
    // REINE PRAESENTATION, genau wie basketball/hockey oben: stepBuehne() haengt an dt wie
    // jede andere Formel in diesem Motor, disziplinProbe()/miss-alle-disziplinen.mjs rufen
    // stepBuehne() weiterhin direkt mit festem 1/60 auf und laufen NIE durch zeitFaktor() —
    // nachgemessen bit-identisch (rho je Spiel 0,845, rho Saison 0,930, unveraendert vor und
    // nach dieser Zeile, s. PR-Beschreibung).
    gewichtheben:4,
    // TEMPO JE DISZIPLIN (Punkt y, 28.11.): die zwei Buehnen mit LAUFENDEN Figuren, deren Tempo zu hoch gemessen wurde
    // (scripts/miss-tempo-je-disziplin.mjs: I-Spy: Figuren laufen im Median 3,7 Figurenhoehen/s, ein Zehntel der Laeufe ueber 15; Eiskunstlauf
    // 3,2). Eine Buehne hat keine Render-Interpolation (viMische), ANZEIGE_BREMSE gaebe ihr deshalb ungleichmaessige Ticks je
    // Bild; hier verkleinert die Dehnung stattdessen den Zeitschritt JEDES Ticks -- gleichmaessig, und nur Anzeige.
    // SPIELDAUER ANGLEICHEN (29.11., docs/design/spieldauer-angleichen-29-11.md; Chris: Spiele "wenigstens irgendwo zwischen 3 und 5
    // Minuten", Basketball als Massstab): I-Spy 2,1 -> 3,0 (128 -> 183 s, Lauf 4,9 -> ~3,4 Figurenhoehen/s, also eher lesbarer) und
    // Tennis neu 3,0 (62 -> 186 s; die Spieler sprinteten zum Ball mit p95 ~10 Figurenhoehen/s, ein Ballwechsel dauerte 0,5 s).
    // Gemessen mit scripts/miss-spieldauer.mjs (Sechzigstel bis vorbei() und Playwright-Uhr) und miss-tempo-je-disziplin.mjs.
    "i-spy":3.0, eiskunstlauf:1.35, tennis:3.0
    // (alter Kommentar zu I-Spy, bis 27.11.:) I-SPY (PR 4, Ton und Politur, Bauplan 7.2 "ZEIT_DEHNUNG"): geprueft, BEWUSST NICHT
    // GESETZT. BUEHNE_ART["i-spy"].rundenDauer ist 60/(8*6*2)=0,625s -- exakt derselbe Wert
    // wie Breaking (rundenDauer:0,625, ebenfalls kein Eintrag hier) und laenger als
    // Speed-Schach/Tennis (60/(10*6*2)≈0,5s, auch ohne Eintrag). Anders als bei Basketball/
    // Hockey/Gewichtheben gibt es keinen Chris-Fund "zu schnell/unuebersichtlich" fuer
    // I-Spy -- die drei Faelle oben, die einen Faktor bekamen, taten das jeweils als
    // Antwort auf eine konkrete Sichtbarkeits-Beschwerde, nicht als Standardzuschlag fuer
    // jede Buehne. Ein ungefordertes Dehnen wuerde nur das GESAMTSPIEL verlaengern (8
    // Ticks x 6 Teilnehmer x 2 Seiten), ohne dass irgendwo ein Lesbarkeits-Problem
    // gemessen oder gemeldet waere -- reine Praesentation, aber ohne Grund keine Aenderung.
  };
  // WEG C PARALLEL (Stufe 3): die Schicht laeuft 1:1 (Simulationssekunde = Zuschausekunde, 150 s
  // Schicht = 2:30 Sendezeit). Die Dehnung 4 gilt den Hantel-Versuchen und wuerde die Schicht auf
  // 10 Minuten strecken. Ohne Szene (jedes andere Flag) unveraendert.
  // CLIMBING-CANYON (Bau 18.11.): eigene Zeitdehnung, weil das Format in Welt-Sekunden rechnet (s.
  // CANYON_P.tempo) -- reine Anzeige, die Wertung liest zeitFaktor() nicht.
  const CANYON_ZEIT_DEHNUNG=1.6;
  // ANZEIGE-BREMSE (Welle 4, 22.11., Takeshi "zu schnell vorbei"): zusaetzliche, REIN ANZEIGESEITIGE Streckung der
  // Wiedergabe. ZEIT_DEHNUNG darf hier nicht angefasst werden: sie steckt in den Zeit-Spalten der Wertungstabelle und
  // bewegt damit den Wertungs-Fingerabdruck (nachgemessen: 4,3 statt 2,17 -> `spiele takeshis-castle` aendert sich).
  // Die Bremse wirkt nur in loop(): weniger Sechzigstel je Wandsekunde, die Ticks selbst bleiben das feste 1/60 der
  // Buchung. Takeshi im Pod: 1:02 -> rund 2:04 Sendedauer. Die HUD-Uhr zeigt weiter die GEBUCHTE Zeit (gezeigt = gebucht,
  // passt zu Tabelle und Ticker), laeuft also als Zeitlupe langsamer als die Wand; die Phase nennt "Zeitlupe x1/2". Quick-Sim ungebremst.
  // TEMPO JE DISZIPLIN (Punkt y, 28.11., docs/design/tempo-je-disziplin-28-11.md): dieselbe Stellschraube gleicht die gezeigte
  // Geschwindigkeit bei Tempo 1x an. Faktor > 1 = Zeitlupe (Climbing: Canyon-Wand in 35 s zu kurz; I-Spy/Eiskunstlauf, die zu schnell liefen, stehen in ZEIT_DEHNUNG),
  // Faktor < 1 = Raffer (Spurt, Zeitfahren: Figuren kriechen im Verhaeltnis zur Figurenhoehe). Gemessen mit
  // scripts/miss-tempo-je-disziplin.mjs (Figurenhoehen/s der bewegten Figuren, Anzeige-Dauer). Wirkt nur in loop(): die Ticks
  // bleiben das feste 1/60 der Buchung, Wertungs-Fingerabdruck und Rangtreue bewegen sich nicht.
  // ZEITFAHREN OHNE RAFFER (28.11., docs/design/zeitfahren-laenger-28-11.md): der Raffer 0,7 vom selben Tag lief Chris' Wunsch
  // entgegen („strecken noch was laenger ... mehr fokus auf einzelne“). Das Zeitfahren bekommt keinen Faktor unter 1 mehr; die
  // Dauer kommt aus der langen Strecke und dem groesseren Startabstand (Stempel `zeitfahrenStrecke`).
  // SPIELDAUER ANGLEICHEN (29.11., docs/design/spieldauer-angleichen-29-11.md): Chris: Spurt, Staffel und Takeshi "sollen nicht unbedingt
  // kuerzer werden ... wenigstens irgendwo zwischen 3 und 5 Minuten". Der Spurt-Raffer 0,75 vom 28.11. ist zurueckgenommen (161 -> 215 s),
  // Takeshi von 2 auf 3,3 (Pod 112 -> 185 s, Duell 120 -> 198 s; 3,2 gab im Pod nur 179 s). Die Figuren laufen damit langsamer als das
  // Band 1-3 Figurenhoehen/s (Median 0,44) -- der saubere Weg ist ein laengerer Kurs (Vorschlag 5.11 der Doku), dann zurueck auf 2.
  // SPIELDAUER RUNDE 2 (29.11., docs/design/spieldauer-runde2-29-11.md): Takeshi zurueck auf 2 -- die Dauer kommt seitdem aus dem
  // laengeren Kurs (Stempel `takeshiKurs`, s. TK_KURS_KONSTANTE), nicht mehr aus der Zeitlupe.
  const ANZEIGE_BREMSE={};   // leer seit 30.11.: Takeshi (Kurs weit) und Climbing (lange Route) fuellen die Dauer mit Inhalt, keine Zeitlupe mehr
  // Nur das Format, das gemessen wurde: Spurt klassisch (Hatz/HYROX haben eigene Dauer-Ziele, E2) und Climbing Canyon (das
  // alte Format bleibt wie es war). Battlefield bekommt keine Bremse: das Pod-Format (Ziel 3:30) laeuft unter derselben Disziplin.
  const anzeigeBremse=()=>{
    if(schnelldurchAktiv)return 1;
    if(disc==="spurt"&&BAHN_FLAGS.spurtFormat!=="klassisch")return 1;
    if(disc==="climbing"&&!bahnCanyonAktiv)return 1;
    return ANZEIGE_BREMSE[disc]||1;
  };
  const anzeigeBremseWort=()=>{ const f=anzeigeBremse(); if(Math.abs(f-1)<0.01)return "";
    const k=Math.round(100/f)/100; return f>1?" · Zeitlupe ×"+(k===0.5?"½":String(k).replace(".",",")):" · Raffer ×"+String(k).replace(".",","); };
  // BATTLEFIELD IM VIERER-POD (29.11., docs/design/spieldauer-runde2-29-11.md Abschnitt 5): der Pod spielt das gebuchte Protokoll
  // (bfd5Gefecht) als Replay ab, in 2-s-Takten mit `BF_D5.replayTempo` Weltpixeln je Sim-Sekunde. Mit der Duell-Dehnung 5 dauerte er
  // 7:32 (Ziel 3:30, E2), ein Takt 10 s Wandzeit, und die Figuren gingen mit ~0,6 Figurenhoehen/s (unter dem Band 1-3). Eigene, kleinere
  // Dehnung nur fuer den Pod: dieselben Ticks (festes 1/60, s. anzeigeSechzigstel), nur mehr davon je Wandsekunde -- Wege und Schlaege
  // bleiben im Takt, der Endstand ist der gebuchte. Reine Anzeige, das Duell behaelt ZEIT_DEHNUNG.battlefield.
  const BF_POD_ZEIT_DEHNUNG=2.4;
  // HOCKEY-SHOOTOUT (29.11.): 20 s je Schuetze werden 20 s Zuschauzeit (die Dehnung 2 des Feldspiels gilt nicht).
  // STAFFEL „GROSS“ (18.12.): der Motor 84-02 rechnet in echten Sekunden, keine Dehnung (kein Zeitlupen-Faktor, Abspieltempo natuerlich).
  const zeitFaktor=()=>(sgzAnschlussAktiv()||(disc==="climbing"&&bahnMauersturmAktiv)||(disc==="fechten"&&fechtPlankeTaktAktiv())||(disc==="takeshis-castle"&&typeof tkLive!=="undefined"&&tkLive))?1:((disc==="hockey"&&HS)||(disc==="basketball"&&BD)||(disc==="football"&&GF))?1:((SANDSACK_PAR_SZENE||SEIL)&&istBuehne(disc))?1:((bahnCanyonAktiv&&disc==="climbing")?CANYON_ZEIT_DEHNUNG:((disc==="battlefield"&&bfPodAktiv())?BF_POD_ZEIT_DEHNUNG:((disc==="tdm"&&tdmReplay&&tdmReplay.serie)?TDM_SERIE.dehnung:((disc==="tdm"&&(startlaufAusgelassen||(tdmReplay&&tdmReplay.respawn)))?TDM_RESP.dehnung:((disc==="i-spy"&&ISPY_GEMEINSAM_SPIEL)?ISPY_GEMEINSAM.dehnung:((disc==="basketball"&&typeof bbRuheAn==="function"&&!bbRuheAn())?0.93:(ZEIT_DEHNUNG[disc]||1)))))));

  // SCHWEBETEXTE FORTSCHREIBEN — ausgelagert (A0.2), damit der Sonden-Modus (s.
  // window.__arena.sondenLauf() weiter unten) dieselbe Formel je TICK anwenden kann statt
  // sie zu duplizieren. AN DIESER STELLE UNVERAENDERT: loop() ruft sie weiter genau einmal
  // je GEZEICHNETEM Frame auf, wortgleich wie vorher — das ist die bewusste Broadcast-
  // Vorwuerdigung (Schwebetexte in Bildschirm-, nicht Simulationszeit) und bleibt fuer das
  // echte Spiel unangetastet.
  function stepFloats(){
    floats.forEach(f=>{f.y-=42/60;f.life-=1.1/60;});
    for(let i=floats.length-1;i>=0;i--)if(floats[i].life<=0)floats.splice(i,1);
  }

  // =====================================================================================
  // SENDUNGSRAHMEN-TAKTUNG — D7 "Finale in Echtzeit", A4 "Anpfiff-Countdown" (+ A3
  // Stinger-Wischer) und der Endstand-Nachlauf (Feiermomente 2.6).
  //
  // KLASSE T, VON CHRIS FREIGEGEBEN (07.10., persoenlich, jeder Entscheidungspunkt einzeln):
  // docs/design/broadcast-d7-a4-fable-empfehlung-02-10.md Abschnitt 4 ist ausgefuellt mit
  //   D7  Stufe 1 (weiches Finale), 30 Zuschau-Sekunden inkl. Nachspielzeit (restRoh<0),
  //       Abstand Basketball <=3 / Hockey <=1 / Football <=8, Hysterese bis `done`, Klick auf
  //       #spd stellt das Wunschtempo fuer DIESES Spiel wieder her (nicht verschluckt),
  //       dauerhafter Schalter "Finale in Echtzeit" (localStorage wie bkMuted, Standard AN),
  //       nur Feldspiel, Anzeige "Tempo 1× · Finale (Klick: zurück auf 4×)", Sonden-Schalter
  //       window.__arena.finaleEchtzeit(false) -- NICHT ueber navigator.webdriver.
  //   A4  1,5-3 s je Chassis bei 1× (Tabelle 3.3), bei Tempo >=2× komplett uebersprungen,
  //       zweiter Klick auf #play = sofortiger Anpfiff, kein Countdown nach Pause (nur beim
  //       ersten Start eines Spiels und nach reset()), Fuellung = Startritual je Chassis,
  //       Sonden-Schalter window.__arena.anpfiffCountdown(false); A3 im selben Zug.
  //   Nachlauf 3,5 s Wandzeit zwischen Schlusspfiff und Endstand-Overlay (2.6), Sonden-
  //       Schalter window.__arena.endstandNachlauf(false).
  // Die harte D7-Form (Klick wirkungslos) und Stufe 0 (nur Hinweis) sind bewusst NICHT gebaut.
  //
  // VERTRAG (Isolation): nichts hier ruft rr(), stepSim() oder schreibt Simulationszustand.
  //   - D7 zwingt nur den Multiplikator in `acc+=dt*…` (loop()) temporaer auf 1; `speed`
  //     (der Wunschwert des Zuschauers) bleibt unveraendert. Die Tick-Folge ist bei 1×/2×/4×
  //     ohnehin bit-identisch, nur die Wandzeit dazwischen aendert sich.
  //   - A4 verschiebt den Moment, in dem `running` wahr wird, um Wandzeit -- vor dem ersten
  //     stepSim(), also ohne jede Wirkung auf dessen Folge.
  //   - Der Nachlauf verschiebt nur den Aufruf von renderEndstand*() (reine Anzeige).
  // Headless-Sonden (miss-alle-disziplinen.mjs, disziplinProbe, einflussVon, spiele*) rufen
  // weder loop() noch den #play-Handler noch updateHud*() auf -- fuer sie existiert dieser
  // Block nicht. sondenLauf() ruft updateHud*() auf und sieht deshalb den Nachlauf (in
  // Sonden-Zeit, jetztMs()), aber nie D7/A4.
  //
  // DIE DREI SCHWAECHEN DES ZURUECKGENOMMENEN ERSTEN D7-BAUS (PR #1117, dfb93f6d/06666101),
  // hier ausdruecklich vermieden: (a) Pruefung je Frame ohne Hysterese -> Tempo-Flattern:
  // `finaleAktiv` ist ein Riegel (finaleSchritt), der bis reset() haelt; (b) Nachspielzeit
  // ausgeschlossen: finaleBedingungAus() laesst restRoh<0 ausdruecklich durch; (c) Klick auf
  // #spd verschluckt: der Klick hebt die Drosselung fuer dieses Spiel auf (finaleAbgewaehlt)
  // und stellt das Wunschtempo wieder her.
  const wandMs=()=>(typeof performance!=="undefined"?performance.now():Date.now());
  function lsLesen(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function lsSchreiben(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }

  // ---- D7 ----
  const FINALE_RESTZEIT_ZUSCHAU_S=30;
  const FINALE_ABSTAND={basketball:3,hockey:1,football:8};
  let finaleEchtzeitAn=lsLesen("finaleEchtzeit")!=="0"; // dauerhafter Schalter, Standard AN
  let finaleAktiv=false;      // Hysterese-Riegel: einmal ausgeloest, bis reset()
  let finaleAbgewaehlt=false; // Opt-out je Spiel (Klick auf #spd waehrend des Finales)
  let tempoAnzeigeLetzte=null;
  // Reine Funktion (fuer die Verifikation direkt aufrufbar, s. window.__arena.finaleProbe):
  // z={perioden,viertel,viertelpause,restRoh,zeitFaktor,abstand,schwelle}.
  function finaleBedingungAus(z){
    if(!z||z.schwelle==null)return false;
    if(z.viertel<z.perioden||z.viertelpause)return false;              // 1. letzte Periode, keine Pause
    if(z.restRoh*z.zeitFaktor>FINALE_RESTZEIT_ZUSCHAU_S)return false;  // 2. <=30 Zuschau-s, restRoh<0 zaehlt mit
    return z.abstand<=z.schwelle;                                      // 3. eine Aktion gleicht aus
  }
  function finaleZustandLive(){
    if(!istFeldspiel(disc)||!fsLive)return null;
    const L=LIVE(); if(!L)return null;
    return {perioden:L.perioden, viertel:fsLive.viertel, viertelpause:!!fsLive.viertelpause,
      restRoh:fsLive.viertel*L.periodenDauer-fsT, zeitFaktor:zeitFaktor(),
      abstand:Math.abs(fsPunkte[0]-fsPunkte[1]), schwelle:FINALE_ABSTAND[feldspielDisc]??null};
  }
  // HYSTERESE: nur der Uebergang aus -> an, nie zurueck. Wachsender Abstand nach dem
  // Ausloesen laesst das Finale stehen (kein 4×->1×->4×-Flattern).
  function finaleSchritt(bedingung){
    if(!finaleAktiv&&bedingung){ finaleAktiv=true; return true; }
    return false;
  }
  // "bleibt aktiv bis done" (Chris 07.10.): mit dem Schlusspfiff endet die Drosselung, die
  // Tempo-Taste zeigt wieder das Wunschtempo (der Riegel selbst faellt erst mit reset()).
  const finaleDrosseltJetzt=()=>finaleAktiv&&!done&&!finaleAbgewaehlt&&finaleEchtzeitAn&&speed>1;
  // REST IM ZEITRAFFER (18.11., zu Chris' "Ende erst, wenn ALLE im Ziel sind"): ohne das Lead-Limit
  // haengt Climbing nach dem Sieger noch bis zum letzten Kletterer -- im Median 18 statt 10,6 Sim-s,
  // im Extrem 49 (Faktor 4,38 in Zuschauzeit). Damit die Sendung nicht ewig wird, laeuft der Rest
  // BAHN_RESTRAFFER-fach schneller, sobald der erste oben ist und man BAHN_RESTRAFFER_NACH_SEK echte
  // Sekunden lang seinen Moment gesehen hat. Reine Wiedergabe: mehr 1/60-Ticks je Bild, dieselbe
  // Rechnung (wie die Tempo-Taste), am Ergebnis aendert sich nichts. Nur Climbing (die einzige Bahn,
  // deren Dauer sich durch "alle im Ziel" verlaengert hat).
  const BAHN_RESTRAFFER=3, BAHN_RESTRAFFER_NACH_SEK=4;
  let bahnRafferGemeldetFuer=null;
  function bahnRestRaffer(){
    if(true)return 1;   // 30.11. (Chris): kein Zeitraffer nach dem ersten Ziel, man sieht allen bis oben zu
    if(done||!istBahn(disc)||!BA().climbing)return 1;
    let erstes=null;
    for(const u of LAEUFER)if(u.fertig!=null&&!u.raus&&(erstes==null||u.fertig<erstes))erstes=u.fertig;
    if(erstes==null||(rennT-erstes)*zeitFaktor()<BAHN_RESTRAFFER_NACH_SEK)return 1;
    if(bahnRafferGemeldetFuer!==LAEUFER){
      bahnRafferGemeldetFuer=LAEUFER;
      try{ callout("REST IM ZEITRAFFER · "+BAHN_RESTRAFFER+"×"); }catch(e){}
    }
    return BAHN_RESTRAFFER;
  }
  const wirksamesTempo=()=>finaleDrosseltJetzt()?1:speed*bahnRestRaffer();
  function tempoAnzeigeAktualisieren(){
    const b=document.getElementById("spd"); if(!b)return;
    const drosselt=finaleDrosseltJetzt();
    const txt=drosselt?"Tempo 1× · Finale (Klick: zurück auf "+speed+"×)":"Tempo "+speed+"×";
    if(txt===tempoAnzeigeLetzte)return;
    tempoAnzeigeLetzte=txt; b.textContent=txt;
    b.classList.toggle("finale",drosselt);
    // derselbe hud-in-Uebergang wie am Score-Bug, beim Einsetzen des Finales neu gestartet
    if(drosselt){ b.classList.remove("hud-in"); void b.offsetWidth; b.classList.add("hud-in"); }
  }
  function finaleSchalterAnzeige(){
    const b=document.getElementById("finaleschalter"); if(!b)return;
    b.hidden=!istFeldspiel(disc);                       // D7 gibt es in dieser Runde nur im Feldspiel
    b.textContent="⏱ Finale in Echtzeit: "+(finaleEchtzeitAn?"an":"aus");
    b.setAttribute("aria-pressed",finaleEchtzeitAn?"true":"false");
  }

  // ---- A3 Stinger-Wischer ----
  // fable-ideen-broadcast-praesentation-30-09.md A3: zwei Keile in --home/--away, dazwischen
  // ein schwarzer Streifen, 450 ms von links nach rechts; das darunterliegende Overlay wird
  // in der Mitte (225 ms, voll abgedeckt) umgeschaltet. Einsatzstellen in DIESER Runde: Aufstellung
  // -> Anpfiff (Ende des A4-Countdowns) und Spiel -> Endstand (Ende des Nachlaufs). Laeuft
  // nur, wo eine dieser beiden Pausen auch wirklich laeuft -- bei uebersprungenem Countdown,
  // bei "Sofort starten" und mit ausgeschaltetem Nachlauf schneidet es hart wie bisher.
  // prefers-reduced-motion: die globale Regel am Ende von battle-mode.css stellt die Animation
  // ab, der Keil bleibt dann ausserhalb des Bildes stehen (kein Wischer, nur der Schnitt).
  const STINGER_MS=450, STINGER_HALB_MS=225;
  let stingerBisWand=0, stingerZahl=0; // stingerZahl: nur fuer anpfiffStatus() (Verifikation)
  function stingerStarten(){
    const s=document.getElementById("stinger"); if(!s)return;
    stingerZahl++;
    s.hidden=false; s.classList.remove("laeuft"); void s.offsetWidth; s.classList.add("laeuft");
    stingerBisWand=wandMs()+STINGER_MS;
    sfx("broadcast","stinger",0.4);
  }
  function stingerAus(){
    stingerBisWand=0;
    const s=document.getElementById("stinger");
    if(s){ s.hidden=true; s.classList.remove("laeuft"); }
  }
  function stingerPruefen(){ if(stingerBisWand&&wandMs()>=stingerBisWand)stingerAus(); }

  // ---- A4 Anpfiff-Countdown ----
  // Startritual je Chassis, Tabelle 3.3 des Konzepts. `ab` = Beginn der Stufe in ms ab Klick
  // (bei 1×); ein "—" der Tabelle heisst: die vorige Ansage bleibt stehen bis zum Signal.
  // `ton` = Schlusston aus dem vorhandenen TON_KATALOG (sfx() ist ohne AudioContext ein No-Op).
  // Spurt/Staffel feuern ihren Startschuss im ersten Tick schon selbst (spurtStartschussAn/
  // staffelStartschussAn) -- dort kein zweiter.
  const ANPFIFF_GRUPPE={
    spurt:"bahnStart",staffel:"bahnStart","takeshis-castle":"bahnStart",
    "time-trial":"piep",climbing:"piep",
    fechten:"fechten",
    tdm:"kampf","mini-dm":"kampf",battlefield:"kampf",
    basketball:"feldspiel",hockey:"feldspiel",football:"feldspiel",
    "speed-schach":"uhr",tennis:"uhr",
    eiskunstlauf:"buehne",showcase:"buehne",gewichtheben:"buehne",breaking:"buehne","i-spy":"buehne",
    wettessen:"zahlen"
  };
  function buehnenAnsage(d){
    const erster=(buehneQueue&&buehneQueue[0])||null;
    // I-Spy tritt nicht nacheinander auf (alle Fundorte gleichzeitig) -- dort die Paarung.
    if(erster&&erster.n&&d!=="i-spy")return (d==="gewichtheben"?"Nächster: ":"Auf der Bühne: ")+erster.n;
    return "Auf der Bühne: "+VEREIN[0].kurz+" · "+VEREIN[1].kurz;
  }
  function anpfiffRitualVon(d){
    switch(ANPFIFF_GRUPPE[d]){
      case "bahnStart": return {dauer:2500, stufen:[{ab:0,txt:"Auf die Plätze"},{ab:900,txt:"Fertig"}],
        ton:(d==="spurt"||d==="staffel")?null:["spurt","startschuss"]};
      case "piep": return {dauer:3000, stufen:[5,4,3,2,1].map((n,i)=>({ab:i*600,txt:String(n),piep:true})),
        ton:["broadcast","startpiep"]};
      case "fechten": return {dauer:2500, stufen:[{ab:0,txt:"En garde"},{ab:850,txt:"Prêts"},{ab:1700,txt:"Allez"}],
        ton:["fechten","klingen"]};
      case "kampf": return {dauer:2000, stufen:[{ab:0,txt:"Bereit"},{ab:1300,txt:"Kampf!"}], ton:["broadcast","gong"]};
      // Feldspiel: "nur ein Schiedsrichter-Beat" -- die Wappen fahren auseinander, dann der Pfiff.
      case "feldspiel": return {dauer:1500,
        stufen:[{ab:0,txt:d==="hockey"?"Bully":d==="football"?"Kickoff":"Sprungball"}],
        ton:d==="hockey"?["hockey","pfiff"]:["football","pfiff"]};
      case "uhr": return {dauer:1500, stufen:[{ab:0,txt:"Uhren laufen"}], ton:["speed-schach","uhr"]};
      case "buehne": return {dauer:2000, stufen:[{ab:0,txt:buehnenAnsage(d)}], ton:["showcase","applaus"]};
      // Wettessen: hier ist der Zahlencountdown das echte Ritual.
      case "zahlen": return {dauer:3000, stufen:[{ab:0,txt:"3"},{ab:1000,txt:"2"},{ab:2000,txt:"1"}],
        ton:["broadcast","startbuzzer"]};
      default: return null;
    }
  }
  let anpfiffCountdownAn=true;  // Sonden-Schalter (window.__arena.anpfiffCountdown)
  let anpfiffErfolgt=false;     // erster Start dieses Spiels schon passiert? reset() -> false
  let anpfiffLauf=null;         // {startWand, ritual, stufe, stinger} waehrend des Countdowns
  let ticksSeitReset=0;         // loop()-Ticks seit reset() -- fuer warteAufAnpfiff() in Skripten
  function anpfiffOverlayAus(){
    const o=document.getElementById("anpfiff"); if(o)o.hidden=true;
  }
  function anpfiffCountdownStarten(ritual){
    anpfiffLauf={startWand:wandMs(), ritual, stufe:-1, stinger:false};
    const o=document.getElementById("anpfiff");
    if(o){
      o.hidden=false;
      // Basketball (30.12.): beim Sprungball stehen zwei im Mittelkreis -- die Ansage rueckt darueber (battle-mode.css `.oben`).
      o.classList.toggle("oben",disc==="basketball");
      const dl=document.getElementById("anpfiffDisc");
      if(dl)dl.textContent=(DISCS[disc]?DISCS[disc].label:disc);
    }
    const p=document.getElementById("play");
    p.textContent="Sofort starten";
    anpfiffTick();
  }
  function anpfiffTick(){
    const l=anpfiffLauf; if(!l)return;
    // Tempo waehrend des Countdowns auf >=2× gestellt: dieselbe Regel wie vor dem Klick --
    // kompletter Skip, also auch ohne Schlusston.
    if(speed>=2){ anpfiffAusfuehren(false); return; }
    const r=l.ritual, verg=wandMs()-l.startWand;
    let idx=0;
    for(let i=0;i<r.stufen.length;i++)if(verg>=r.stufen[i].ab)idx=i;
    if(idx!==l.stufe){
      l.stufe=idx;
      const t=document.getElementById("anpfiffText");
      if(t){ t.textContent=r.stufen[idx].txt; t.classList.remove("pop"); void t.offsetWidth; t.classList.add("pop"); }
      if(r.stufen[idx].piep)sfx("broadcast","piep",0.5);
    }
    if(!l.stinger&&verg>=r.dauer-STINGER_HALB_MS){ l.stinger=true; stingerStarten(); }
    if(verg>=r.dauer)anpfiffAusfuehren(true);
  }
  // Ende des Countdowns -- regulaer bzw. per zweitem Klick ("Sofort starten", beide mit dem
  // Startsignal der Sportart) oder weil das Tempo auf >=2× ging (kompletter Skip, stumm).
  function anpfiffAusfuehren(mitSignal){
    const l=anpfiffLauf; anpfiffLauf=null;
    anpfiffOverlayAus();
    if(mitSignal&&l&&l.ritual.ton)sfx(l.ritual.ton[0],l.ritual.ton[1]);
    spielLaeuft(true);
  }

  // ---- Endstand-Nachlauf (team-publikum-feiermomente-konzept-30-09.md 2.6) ----
  // Beim ersten done-Frame merkt sich updateHudBuehne()/-Bahn()/-Feldspiel() nur den Zeitpunkt
  // (und loest das Team-Feier-"finale" aus); das Endstand-Overlay kommt erst nach
  // ENDSTAND_NACHLAUF_MS. Die Sieger-Feedzeile bleibt sofort. Uhr = jetztMs() wie im Konzept
  // (im Sonden-Modus an sondenSimMs gekoppelt -- deterministisch). Der Kampf (finish())
  // bleibt ohne Nachlauf: 2.6 nennt ihn nicht, und finish() haelt `running` sofort an.
  const ENDSTAND_NACHLAUF_MS=3500;
  let endstandNachlaufAn=true;  // Sonden-Schalter (window.__arena.endstandNachlauf)
  let endstandNachlauf=null;    // {seitMs, render, stinger}
  function endstandVormerken(render,sieger){
    // Spieltags-Ansicht: Feldspiel/Buehne/Bahn enden nicht ueber finish(), sondern hier -- die
    // Ende-Meldung an den Host (meldeSpielEnde) geht raus, sobald das Endstand-Overlay mit seinem
    // Sieger-Banner wirklich steht. Reine Mitteilung, die Wertung beruehrt das nicht.
    const renderUndMelden=()=>{ render(); setTimeout(()=>{ if(done)meldeSpielEnde(); },0); };
    if(!endstandNachlaufAn){ renderUndMelden(); return; }
    endstandNachlauf={seitMs:jetztMs(), render:renderUndMelden, stinger:false};
    teamFeierAusloesen(sieger,"finale",null);
    // Der Score-Bug wurde in diesem Frame schon VOR dem done-Zweig aktualisiert (und dabei,
    // weil `done` neu ist und der Nachlauf noch nicht vermerkt war, ausgeblendet) -- sofort
    // nachziehen, sonst flackert er einen Frame lang weg.
    aktualisiereBbug();
  }
  function endstandNachlaufPruefen(){
    const n=endstandNachlauf; if(!n)return;
    const v=jetztMs()-n.seitMs;
    // Im Sonden-Modus kein Wischer: der laeuft in CSS-Wandzeit und wuerde einen
    // sonst pixelstabilen Sonden-Screenshot zufaellig mitten im Keil treffen.
    if(!n.stinger&&v>=ENDSTAND_NACHLAUF_MS-STINGER_HALB_MS){ n.stinger=true; if(!sondenAktiv)stingerStarten(); }
    if(v>=ENDSTAND_NACHLAUF_MS){ endstandNachlauf=null; n.render(); }
  }

  // ANZEIGE-TREUE-FIX A1 (09.11., docs/design/sendedauer-messung-09-11.md Abschnitt 2,
  // Auftrag "Anzeige-Treue-Fix"). ROOT CAUSE, nachgewiesen fuer Spurt/Takeshi's Castle/
  // Staffel/Climbing: `stepSim()` rief fuer die Bahn `stepSpurt((1/60)/zeitFaktor())` auf --
  // JEDES Bild bekam einen KLEINEREN dt (die Physik lief in kleineren Haeppchen), waehrend
  // der Buchungspfad (bahnLauf()/MOTOREN[bd].lauf()/bahnPodLauf() -- "M.lauf()") IMMER mit
  // festem `stepSpurt(1/60)` rechnet, unabhaengig von zeitFaktor(). stepSpurt() wuerfelt pro
  // TICK (nicht pro Sim-Sekunde) an mindestens zwei Stellen mit einer auf `dt` skalierten
  // Wahrscheinlichkeit -- Bahnwechsel/Windschatten-Wechsel (`rr()<(0.25+...)* dt*3`, s.
  // dortiger Kommentar "WECHSELPATZER") und Tackle/Rempler (`rr()<willTackeln*dt*...`, nur
  // Spurt/Takeshi). Ein kleinerer dt bei GLEICHER Sim-Zeit bedeutet MEHR Ticks bis zum Ziel
  // und damit MEHR rr()-Ziehungen an exakt diesen beiden Stellen als die Buchung macht --
  // die Zufallsfolge divergiert dadurch schon nach dem ersten Bahnwechsel-Check, selbst bei
  // identischer Saat (nachgemessen: Spurt/Takeshi 24/24 Saaten weichen ab, s. Dokument).
  // Time-Trial blieb fast immun, weil `BA().schatten=false`, ALLE Time-Trial-Plaene
  // `sucht:0` fuehren UND `hindernisse:[]` ist -- `wunsch` im Bahnwechsel-Block bleibt
  // dadurch STRUKTURELL immer null (kein Windschatten-Ziel, kein `gefallen`-Nachbar, kein
  // `tackle`), der dt-skalierte rr()-Wurf also toter Code. GENAU DAS macht dieser Fix fuer
  // ALLE FUENF Bahn-Disziplinen zur Regel, statt es dem Zufall zu ueberlassen: die Physik
  // laeuft jetzt fuer `istBahn(disc)` IMMER mit dem FESTEN `1/60`-Takt wie die Buchung
  // (gleich viele, gleich geformte Ticks -> dieselbe rr()-Folge, dieselbe Saat -> dasselbe
  // Ergebnis), und NUR noch die ZEICHENHAEUFIGKEIT (wie oft dieser Takt in Echtzeit feuert)
  // wird weiter von zeitFaktor() gestreckt -- Weg (a) aus der Auftragsbeschreibung, nicht
  // Weg (b) ("am Ende an die Buchung ranziehen"): (a) aendert nichts am GEBUCHTEN Ergebnis
  // und zeigt waehrend des ganzen Rennens konsistente Zwischenstaende, waehrend (b) einen
  // ploetzlichen Sprung in der letzten Phase brauchen wuerde, der selbst wie ein Bug wirkt.
  // Jede andere Bahn-Disziplin-Eigenschaft (Rezept, Matrix, MOTOREN[bd].wert()) bleibt
  // unangetastet -- s. Fingerabdruck-Beleg in der PR-Beschreibung.
  //
  // `tickerSendeT`/`ticksSeitReset` zaehlen WEITERHIN reale Sechzigstelsekunden (eine
  // Erhoehung je Aufruf dieser Funktion), NICHT stepSim()-Aufrufe -- sonst waere das
  // Ticker-Zeilenbudget (s. Kommentar an TICKER_ZEILEN_JE_MIN oben, "tickerSendeT waechst um
  // GENAU 1/60 je stepSim()-Aufruf") fuer die Bahn plötzlich `zeitFaktor()`-mal so langsam
  // gefuettert, nur weil `stepSim()` jetzt seltener feuert -- ein eigener, hier bewusst
  // vermiedener Darstellungsfehler. `bahnSimAcc` (s. Deklaration bei `acc` oben) ist der
  // GETRENNTE Akkumulator, der stattdessen entscheidet, wann die Physik tatsaechlich einen
  // Schritt macht.
  // ===================================================================================
  // RENDER-INTERPOLATION FUER DIE BAHN (Spurt-Ruckeln, Chris 16.11.: "das ganze spurt ding laeuft
  // sehr ruckelig und stotternd ab").
  //
  // URSACHE (nachgemessen, scripts/-unabhaengige Probe im Arbeitsbaum): die Physik laeuft in festen
  // Sechzigsteln (`acc`/`bahnSimAcc`), gezeichnet wird aber pro Bildschirmbild (rAF). Das ergibt
  // je Bild eine schwankende Zahl Sim-Schritte -- 0/1/2, im Alt-Stand sogar bis 3 -- sobald die
  // Bildzeit nicht EXAKT 1/60 s ist: auf 60-Hz-Schirmen weil `acc` am Schwellwert klebt (ein
  // Bild mit 16,66 ms statt 16,67 ms gibt 0 Schritte, das naechste 2), auf 75/120/144-Hz-Schirmen
  // systematisch (immer 0/1-Muster). Jeder Doppelschritt ist ein Positionssprung, und auf der Spurt-
  // Bahn mit Kamera 2,8x ist er fuer das Auge 2,8-fach vergroessert (Chris' Screenshot).
  //
  // BEHEBUNG: die klassische "Interpolation zwischen den letzten zwei Sim-Staenden" (Gaffer on
  // Games, "Fix Your Timestep"): VOR jedem echten stepSim()-Aufruf wird der gezeichnete Teilzustand
  // (rennT, u.pos/u.bahnZ aller Laeufer, Kamera) gemerkt; vor draw() wird er mit dem Rest des
  // Akkumulators zwischen "vorher" und "jetzt" gemischt und NACH draw() wieder hergestellt. Der
  // Sim-Zustand selbst wird nie veraendert -- gemischt wird nur WAEHREND draw(), und wieder
  // zurueckgeschrieben, auch wenn draw() wirft. Ergebnis, Rennlauf, rr()-Ziehungen, Fingerabdruck
  // bleiben damit bit-identisch; die Anzeige hinkt dem Sim-Stand um hoechstens einen Schritt nach.
  //
  // Wo NICHT gemischt wird: Pause/Schnelldurchlauf (f=1), Sprung von rennT (neues Rennen, mehr als
  // 0,25 s Abstand), Laeufer die im Schritt ins Ziel kamen (Zielpferch-Versatz) oder deren pos um mehr
  // als 0,06 sprang (Teleport nach Sturz/Sicherung).
  const viVorher=new Map();
  let viRennT=null, viZoom=1, viCx=0, viRx=0, viRy=0, viZk=null;   // viZk: Iso-Kamera des Zeitfahrens [x,y,Massstab] (19.12.)
  function viSchnappschuss(){
    viVorher.clear();
    if(!istBahn(disc)){ viRennT=null; return; }
    viRennT=rennT; viZoom=cam.zoom; viCx=cam.cx; viRx=camR.x; viRy=camR.y;
    viZk=zfIso()?[zfIsoK.x,zfIsoK.y,zfIsoK.T]:null;
    for(const u of LAEUFER)viVorher.set(u,{pos:u.pos,z:u.bahnZ,fertig:u.fertig!=null});
  }
  // ===================================================================================
  // RENDER-INTERPOLATION FUER KAMPF UND FELDSPIEL (Fix-Paket B / Task #164, 16.11.).
  //
  // BEFUND (QA-Durchgang 16.11., Bild-fuer-Bild nachgemessen): Kampf und Feldspiel rechnen ueber
  // anzeigeSechzigstel() nur jeden zf-ten Takt (Battlefield zf=5: Positionen aendern sich in 80 %
  // der Bilder NICHT = 12 Hz, Hockey zf=2: 50 % = 30 Hz), die Bahn-Mischung oben galt aber nur fuer
  // istBahn(). Dasselbe Muster, dieselbe Behebung: VOR jedem Sim-Takt merkt viSchnappschussKF() die
  // gezeichneten Positionen (Kampf: U[] x/y/lunge, Pfeile; Feldspiel: alle FSTEAM-Spieler x/y/lunge,
  // Ball/Puck fsBall, Schiedsrichter), viMischeKF() mischt sie vor draw() mit dem Akkumulatorrest
  // zwischen "vorher" und "jetzt" und stellt sie danach exakt wieder her (try/finally in loop()).
  // Der Simulationszustand wird nur WAEHREND draw() veraendert -- rr(), Ergebnis, Protokolle und
  // Fingerabdruck bleiben bit-identisch. Die Anzeige hinkt dem Sim-Stand um hoechstens einen Takt nach.
  //
  // Wo NICHT gemischt wird: Pause/Quick-Sim/Spielende, fremde Disziplin oder neu gebauter Zustand
  // (Verweis-Pruefung auf U bzw. FSTEAM), und jedes Objekt, das in EINEM Takt weiter sprang, als es
  // laufen kann (Teleport: Anstoss, Wechsel, Respawn, Rueckstoss, Ballwechsel -- VI_*_PX je Takt).
  // Der Schnappschuss laeuft nur im loop()-Takt (viSchnappAn), nicht im Spieltags-/Quick-Sim-Pfad.
  let viSchnappAn=false;
  const viKObj=[], viKW=[], viKPfeil=[];
  let viKArt=0, viKDisc=null, viKRef=null, viKRef2=null, viKT=0, viKBall=null, viKSchiri=null;
  // Hoechster Weg je Sim-Takt (1/60 s), den eine Figur/ein Ball real zuruecklegt -- darueber ist es
  // ein Sprung und wird nicht ueberblendet. Gemessen je Takt (30 s Spielzeit je Disziplin, Perzentile):
  //   Hockey/Basketball Figuren p99 5,6/6,8 px (Hockey max 98 = ein Sprung), Football p99 4 px, die
  //   zwoelf/zwanzig Spruenge darueber sind Aufstellungswechsel (130 von 21612 Takten > 14 px);
  //   Battlefield p99 29 px (Sturm/Rueckstoss), 21 von 4320 Takten > 40 px (max 112);
  //   Ball/Puck p99 38-53 px (Schuss), darueber Ballwechsel/Anstoss (max 300).
  // Daraus: Feldspiel-Figuren 18, Kampf-Figuren 45, Ball/Puck 80 px je Takt.
  const VI_KAMPF_PX=45, VI_FELD_PX=18, VI_BALL_PX=80;
  function viSchnappschussKF(){
    const feld=istFeldspiel(disc);
    viKObj.length=0; viKW.length=0; viKPfeil.length=0; viKBall=null; viKSchiri=null;
    viKArt=feld?2:1; viKDisc=disc;
    if(feld){
      const ft=FSTEAM; viKRef=ft[0]; viKRef2=ft[1];
      for(const team of ft)for(const u of team){ viKObj.push(u); viKW.push(u.x, u.y, typeof u.lunge==="number"?u.lunge:NaN); }
      if(fsBall&&fsBall.sichtbar)viKBall={x:fsBall.x,y:fsBall.y,tid:fsBall.traegerId};
      if(fsSchiri)viKSchiri={o:fsSchiri,x:fsSchiri.x,y:fsSchiri.y};
    } else {
      viKRef=U; viKRef2=null; viKT=t;
      for(const u of U){ viKObj.push(u); viKW.push(u.x, u.y, typeof u.lunge==="number"?u.lunge:NaN); }
      for(const pf of pfeile)viKPfeil.push(pf, pf.x, pf.y);
    }
  }
  function viMischeKF(zf){
    const art=istFeldspiel(disc)?2:istKampf(disc)?1:0;
    if(!art||art!==viKArt||disc!==viKDisc)return null;
    if(art===2?(FSTEAM[0]!==viKRef||FSTEAM[1]!==viKRef2):(U!==viKRef))return null;
    const schritt=zf/60, f=Math.max(0,Math.min(1+1/zf,(bahnSimAcc+acc)/schritt));
    if(f<=0||Math.abs(f-1)<1e-9)return null;
    const VI_FIGUR_PX=art===1?VI_KAMPF_PX:VI_FELD_PX;
    const rueck=[]; // [objekt, x, y, lunge|NaN] der ueberschriebenen Werte
    let tAlt=null;
    const gemischt=new Set();
    const mix=(a,b)=>a+(b-a)*f;
    const stelleWiederHer=()=>{
      // Rueckwaerts (Opus-Review #1523): steht ein Objekt doppelt in rueck, muss der ERSTE Eintrag (Originalwert) zuletzt gewinnen.
      for(let i=rueck.length-4;i>=0;i-=4){
        const o=rueck[i]; o.x=rueck[i+1]; o.y=rueck[i+2];
        if(rueck[i+3]===rueck[i+3])o.lunge=rueck[i+3];
      }
      if(tAlt!==null)t=tAlt;
    };
    try{
      if(art===1){ if(viKT<=t&&t-viKT<0.25){ tAlt=t; t=mix(viKT,t); } }
      for(let i=0,n=viKObj.length;i<n;i++){
        const u=viKObj[i], x0=viKW[i*3], y0=viKW[i*3+1], l0=viKW[i*3+2];
        if(!(Math.abs(u.x-x0)+Math.abs(u.y-y0)<=VI_FIGUR_PX*2))continue;   // NaN/Sprung: nicht mischen
        if(Math.hypot(u.x-x0,u.y-y0)>VI_FIGUR_PX)continue;
        rueck.push(u,u.x,u.y,typeof u.lunge==="number"?u.lunge:NaN);
        gemischt.add(u);
        u.x=mix(x0,u.x); u.y=mix(y0,u.y);
        if(l0===l0&&typeof u.lunge==="number")u.lunge=Math.max(0,mix(l0,u.lunge));
      }
      if(art===1){
        // Pfeile: je Takt hoechstens ihre eigene Geschwindigkeit; ein neuer Pfeil hat keinen Vorher-Eintrag.
        const m=viKPfeil.length?new Map():null; if(m)for(let i=0;i<viKPfeil.length;i+=3)m.set(viKPfeil[i],i);
        if(m)for(const pf of pfeile){
          const i=m.get(pf); if(i===undefined)continue;
          const x0=viKPfeil[i+1], y0=viKPfeil[i+2];
          if(Math.hypot(pf.x-x0,pf.y-y0)>Math.hypot(pf.vx||0,pf.vy||0)/60*1.5+3)continue;
          rueck.push(pf,pf.x,pf.y,NaN);
          pf.x=mix(x0,pf.x); pf.y=mix(y0,pf.y);
        }
      } else {
        const b=viKBall, fb=fsBall;
        // Getragener Ball (traegerId unveraendert) folgt seinem Traeger und bekommt dessen Sprungschwelle
        // (+ Dribbelhub), damit er nicht ueberblendet, waehrend der Traeger teleportiert; im Flug gilt VI_BALL_PX.
        const getragen=b&&fb&&fb.traegerId!=null&&fb.traegerId===b.tid;
        // Opus-Review #1523: ein getragener Ball wird nur mitgemischt, wenn sein Traeger gemischt wurde --
        // sonst rastet der Traeger (Sprung 18..34 px) ein, waehrend der Ball noch ueberblendet und hinterherhaengt.
        let ballFrei=true;
        if(getragen){
          const tr=viKObj.find(o=>o.id===fb.traegerId);
          ballFrei=!!tr&&gemischt.has(tr);
        }
        if(ballFrei&&b&&fb&&fb.sichtbar&&Math.hypot(fb.x-b.x,fb.y-b.y)<=(getragen?VI_FELD_PX+16:VI_BALL_PX)){
          rueck.push(fb,fb.x,fb.y,NaN); fb.x=mix(b.x,fb.x); fb.y=mix(b.y,fb.y);
        }
        const s=viKSchiri;
        if(s&&fsSchiri===s.o&&Math.hypot(fsSchiri.x-s.x,fsSchiri.y-s.y)<=VI_FIGUR_PX){
          rueck.push(fsSchiri,fsSchiri.x,fsSchiri.y,NaN); fsSchiri.x=mix(s.x,fsSchiri.x); fsSchiri.y=mix(s.y,fsSchiri.y);
        }
      }
    }catch{ stelleWiederHer(); return null; }
    return stelleWiederHer;
  }
  function viMische(zf){
    if(!istBahn(disc))return viMischeKF(zf);
    if(viRennT==null||!istBahn(disc))return null;
    // OBERGRENZE 1+1/zf STATT 1 (Opus-Review #1503): bahnSimAcc waechst in ganzen Sechzigsteln,
    // der Schritt feuert erst bei acc>=zf/60 -- (bahnSimAcc+acc)/schritt laeuft deshalb bis zu
    // 1+1/zf hoch. Bei Kappung auf 1 stand die Figur ein Bild und sprang im naechsten doppelt
    // (1,7-8 % der Bilder). Mit 1+1/zf rechnet die Mischung hoechstens 1/zf eines Schritts (<1 px)
    // voraus; die `fertig`-Pruefung unten sichert die Zielankunft weiter ab.
    const schritt=zf/60, f=Math.max(0,Math.min(1+1/zf,(bahnSimAcc+acc)/schritt));
    if(f<=0||Math.abs(f-1)<1e-9)return null;
    if(!(rennT>=viRennT)||rennT-viRennT>0.25)return null;
    const cr=camR, c=cam;
    const gesichert={rennT, zoom:c.zoom, cx:c.cx, rx:cr.x, ry:cr.y, l:[], zk:null};
    const mix=(a,b)=>a+(b-a)*f;
    const rueck=()=>{
      rennT=gesichert.rennT; c.zoom=gesichert.zoom; c.cx=gesichert.cx; cr.x=gesichert.rx; cr.y=gesichert.ry;
      if(gesichert.zk){ zfIsoK.x=gesichert.zk[0]; zfIsoK.y=gesichert.zk[1]; zfIsoK.T=gesichert.zk[2]; }
      for(const [u,p,z] of gesichert.l){u.pos=p;u.bahnZ=z;}
    };
    // Wirft das Mischen selbst (Opus-Review #1503: z. B. ein null in LAEUFER), wird der halb
    // umgeschriebene Stand sofort zurueckgesetzt, statt gemischt stehen zu bleiben.
    try{
      rennT=mix(viRennT,rennT); c.zoom=mix(viZoom,c.zoom); c.cx=mix(viCx,c.cx); cr.x=mix(viRx,cr.x); cr.y=mix(viRy,cr.y);
      // 19.12. (Chris: "die Figuren ruckeln"): die Iso-Kamera des Zeitfahrens rechnet nur im Sim-Takt (zf-tel Sechzigstel), die Figuren wurden hier schon gemischt, die Kamera nicht:
      // Figur und Boden liefen im Takt auseinander (Saegezahn, bei Tempo 1 etwa 15 Mal je Sekunde). Jetzt wird auch die Kamera gemischt; nicht bei freier Kamera (Maus gesetzt)
      // und nicht bei einem Schnitt (Sprung ueber 2,5 Einheiten, dann bleibt der Schnitt hart).
      if(viZk&&zfIso()&&!zfIsoK.frei&&zfIsoK.T!=null&&viZk[2]!=null&&Math.hypot(zfIsoK.x-viZk[0],zfIsoK.y-viZk[1])<2.5){
        gesichert.zk=[zfIsoK.x,zfIsoK.y,zfIsoK.T];
        zfIsoK.x=mix(viZk[0],zfIsoK.x); zfIsoK.y=mix(viZk[1],zfIsoK.y); zfIsoK.T=mix(viZk[2],zfIsoK.T);
      }
      for(const u of LAEUFER){
        const v=viVorher.get(u); if(!v)continue;
        if(v.fertig!==(u.fertig!=null))continue;
        if(Math.abs(u.pos-v.pos)>0.06)continue;
        gesichert.l.push([u,u.pos,u.bahnZ]);
        u.pos=mix(v.pos,u.pos);
        if(Math.abs(u.bahnZ-v.z)<1.5)u.bahnZ=mix(v.z,u.bahnZ);
      }
    }catch(e){ rueck(); return null; }
    return rueck;
  }

  function anzeigeSechzigstel(zf){
    tickerSendeT+=1/60; ticksSeitReset++;
    // B1-NACHTRAG (10.11., scripts/miss-anzeige-treue-rest.mjs, 24 Saaten je Disziplin):
    // `istKampf(disc)` UND `istFeldspiel(disc)` ergaenzt -- TDM/Mini-DM/Battlefield (Duell)
    // UND Hockey haben dieselbe Divergenz wie die Bahn vor A1 (24/24 Saaten abweichend je
    // Disziplin, bei Battlefield sogar der SIEGER, s. Kommentar an der Deklaration von
    // `bahnSimAcc` oben). Buehne (Fechten/Gewichtheben, ebenfalls ZEIT_DEHNUNG!=1) bleibt
    // AUSSEN VOR -- dieselbe Messung ergab dort 24/24 UEBEREINSTIMMEND: `stepBuehne()`
    // trifft seine Entscheidungen an diskreten Rundengrenzen (Zeit-Schwellenwerte), die
    // tick-granularitaets-invariant sind, waehrend Kampf/Feldspiel kontinuierliche
    // Positions-/Kontakt-Simulationen sind wie die Bahn (kleinerer dt -> mehr Ticks bei
    // gleicher Sim-Zeit -> mehr/andere rr()-Ziehungen entlang des Wegs, selbst ohne einen
    // explizit dt-skalierten Wurf wie bei stepSpurt() -- die Positionsintegration selbst
    // (`u.x+=...*dt`) akkumuliert bei anderer Schrittzahl einen anderen Rundungs-/Kontakt-
    // Zeitpunkt, der verschiebt, WANN welche Einheit als naechste rr()-Ziehung ansteht).
    if(istBahn(disc)||istKampf(disc)||istFeldspiel(disc)){
      bahnSimAcc+=1/60;
      while(bahnSimAcc>=zf/60){ if(istBahn(disc))viSchnappschuss(); else if(viSchnappAn){ try{viSchnappschussKF();}catch{viKArt=0;} } else viKArt=0; stepSim(1/60); bahnSimAcc-=zf/60; }
    } else {
      stepSim((1/60)/zf);
    }
  }

  // INSTANZ BEENDEN (Performance-Review 16.11., Fund "Zombie-Motoren"): der Host (Foundation) baut die
  // Arena bei jedem Team-/Spieltagswechsel neu auf (`container.innerHTML=...` + neue <script>), die
  // alte Instanz lief aber unsichtbar weiter -- loop() forderte bedingungslos das naechste Bild an
  // (60 -> 17 Bilder/s nach fuenf Neuaufbauten, doppelte HUD-Schreibzugriffe, Ton). Zwei Wege zum
  // Ende: der Host ruft `window.__arena.stopp()` VOR dem Abreissen, und loop() bricht von selbst ab,
  // sobald sein Canvas nicht mehr im Dokument haengt. Reine Anzeige: beruehrt weder rr() noch
  // Simulationszustand oder Protokolle. `isConnected===false` statt `!isConnected`, damit eine
  // DOM-Attrappe ohne die Eigenschaft (Node-Tests) die Schleife nicht stoppt.
  function stoppeInstanz(){
    if(instanzGestoppt)return true;
    instanzGestoppt=true;
    try{ document.removeEventListener("click",uiKlickTon,true); }catch{}
    try{ document.removeEventListener("keydown",liveStandTaste); }catch{} // LIVE-STAND: abgeloeste Instanz hoert keine Tasten mehr
    try{ tonLoopStop(); }catch{}
    try{ bkLoopStop(); }catch{}
    try{ kommentarStopp(); }catch{}
    try{ tgaStopp(); }catch{}
    try{ if(figurenWarten){ clearInterval(figurenWarten); figurenWarten=null; } }catch{}
    try{ if(calloutTimer){ ptClear(calloutTimer); calloutTimer=null; } }catch{}
    try{ if(bbugWechselTimer){ clearTimeout(bbugWechselTimer); bbugWechselTimer=null; } }catch{}
    try{ if(fechtPeriodenQuietT){ ptClear(fechtPeriodenQuietT); fechtPeriodenQuietT=null; } }catch{}
    try{ if(fechtPeriodenMaxT){ ptClear(fechtPeriodenMaxT); fechtPeriodenMaxT=null; } }catch{}
    try{ if(mdffaOffenbarungsTimer){ clearTimeout(mdffaOffenbarungsTimer); mdffaOffenbarungsTimer=null; } mdffaPauseZuruecksetzen(); }catch{}
    try{ const tc=tonCtx; tonCtx=null; tonRauschPuffer=null; if(tc&&tc.state!=="closed")tc.close().catch(()=>{}); }catch{}
    return true;
  }

  // ===================================================================================
  // LIVE-STAND (Welle 1, 17.11., docs/design/live-stand-overlay-konzept-17-11.md).
  //
  // Chris 17.11. woertlich: "man sieht zwar immer sowas wie +4,5 sek auftauchen aber man hat
  // keine Gesamtuebersicht wie gerade der Stand realistisch ist" und fuers Zeitfahren: "an den
  // verschiedenen zeitpunkten ... muessten ja die ranks stehen und auswaehlbar sein ob man
  // zwischenzeit 1 2 oder finale ausgewaehlt hat".
  //
  // EIN Bauteil, zwei Groessen: ein BAND (eine Zeile unter dem Score-Bug, Standard) und eine
  // TAFEL (Rangliste rechts oben, mit Messpunkt-Reitern), umgeschaltet ueber den Knopf "Stand"
  // in der Bedienleiste oder die Taste L (Band -> Tafel -> aus), Reiter per 1-4, 0 = Auto.
  //
  // REINE ANZEIGE, DREI REGELN:
  //  1. GEZEIGT = GEBUCHT. Jede Zahl kommt aus derselben Funktion, die auch die Wertung bzw. die
  //     Kopfzeile liest: bahnRangliste()/bahnTeamstand()/burgwertung()/bahnZeit()/u.zz[] (Bahn),
  //     fsPunkte/fsPeriodenStand/wertungVon() (Feldspiel), u.hp/u.max (Kampf, dieselbe Summe wie
  //     die Lebensbalken). Keine zweite Rangrechnung, die abweichen koennte.
  //  2. SPOILERWAECHTER. Die Prognose liest nur, was schon auf dem Bildschirm stand: gezeigte
  //     Zwischen-/Zielzeiten, aktuelle Position, aktueller Stand, Uhr. Nie den gebuchten
  //     Spieltags-Snapshot, nie den HYROX-Fahrplan, kein rr(). Ein Messpunkt-Reiter, den noch
  //     niemand erreicht hat, ist gesperrt.
  //  3. KEIN NEUES FELD AM LAEUFER/SPIELER. Zustand nur in Modulvariablen (Wertungs-
  //     Fingerabdruck, s. CLAUDE.md). Gelesen und gerechnet wird hoechstens viermal je Sekunde
  //     Wandzeit; das DOM wird nur angefasst, wenn sich die Signatur der Daten aendert.
  //
  // Welle 1 deckt die Bahn (Zeitfahren, Spurt klassisch, Climbing, Staffel, Takeshi), die
  // Feldspiele (Basketball, Hockey, Football) und als Band die Kampf-Disziplinen TDM und
  // Battlefield ab. HYROX und Hatz behalten ihre eigene Rangleiste (Welle 2), Buehne Welle 3,
  // Vier-Team-Pods zeigen ihre eigene Pod-Tafel.
  const LS_MODI=["band","tafel","aus"];
  const LS_SPEICHER="oly-arena-livestand";
  let lsModus="band", lsOhnePrognose=false, lsReiter=null, lsLetzterTick=-1e9, lsSigBand="", lsSigTafel="", lsDisc="";
  let lsLetzteDaten=null, lsInit=false, lsBandTop=-1, lsSigKopf="", lsGewarnt=false;
  // BLINKEN UEBER DEN NEUBAU HINWEG (Review PR #1560): der Tabellenrumpf wird bis zu 4x/s neu
  // geschrieben; damit `tr.blink` nicht jedes Mal von vorn beginnt, merkt sich die Anzeige je
  // Zeile, seit wann sie blinkt, und setzt die Animation mit negativer Verzoegerung fort.
  const lsBlinkSeit=new Map(), LS_BLINK_MS=2000;
  // Fehler im Live-Stand duerfen das Spiel nie anhalten -- aber auch nicht still verschwinden:
  // einmal je Instanz eine Warnung in der Konsole.
  function lsWarnung(wo,e){ if(lsGewarnt)return; lsGewarnt=true; try{ console.warn("Live-Stand ("+wo+"):",e); }catch{} }
  try{
    const g=JSON.parse(localStorage.getItem(LS_SPEICHER)||"null");
    if(g&&LS_MODI.includes(g.modus))lsModus=g.modus;
    if(g&&g.ohnePrognose)lsOhnePrognose=true;
  }catch{}
  function lsSpeichern(){
    try{ localStorage.setItem(LS_SPEICHER,JSON.stringify({modus:lsModus,ohnePrognose:lsOhnePrognose})); }catch{}
  }
  const lsEsc=(s)=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const lsKomma=(v,n=1)=>v.toFixed(n).replace(".",",");
  // Zeit kompakt fuer die Tafel ("41,2" / "1:23,4"), in ZUSCHAUsekunden (bahnSpanneAnzeige).
  function lsZeit(sim){
    if(sim==null||!isFinite(sim))return "—";
    const s=bahnSpanneAnzeige(sim);
    if(s<60)return lsKomma(s);
    const m=Math.floor(s/60), r=s-m*60;
    return m+":"+(r<10?"0":"")+lsKomma(r);
  }
  const lsAbstand=(sim)=>sim==null?"":(sim<=0.0005?"Best":"+"+lsKomma(bahnSpanneAnzeige(sim)));
  const lsKurz=(n,max=13)=>{ n=String(n||""); return n.length>max?n.slice(0,max-1)+"…":n; };
  const lsVerein=(s)=>((VEREIN[s]&&VEREIN[s].kurz)||(s===0?"Heim":"Gast"));
  // Normalverteilung, dieselbe erf-Naeherung wie tennisSiegchance().
  const lsPhi=(z)=>0.5*(1+tennisDruckErf(z/Math.SQRT2));
  // RANGSPANNE aus Wertintervallen (kleiner = besser): bester Rang, wenn alle anderen, die
  // nicht SICHER besser sind, schlechter abschneiden; schlechtester umgekehrt. Ein Intervall
  // (-Inf, +Inf) heisst "noch keine Information" -- der Teilnehmer steht dann bei "offen".
  function lsRangSpannen(iv){
    return iv.map((a,i)=>{
      let besser=0, evtl=0;
      iv.forEach((b,j)=>{ if(i===j)return; if(b.hi<a.lo)besser++; else if(!(b.lo>a.hi))evtl++; });
      return {von:1+besser, bis:1+besser+evtl};
    });
  }
  function lsSpanneText(sp,N,fest){
    if(!sp)return "offen";
    if(fest||sp.von===sp.bis)return sp.von+".";
    if(sp.bis-sp.von+1>Math.max(2,N/2))return "offen";
    return sp.von+".–"+sp.bis+".";
  }
  function lsMedian(a){ if(!a.length)return null; const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2?s[m]:(s[m-1]+s[m])/2; }
  function lsStreuung(a){ if(a.length<2)return null; const m=a.reduce((x,y)=>x+y,0)/a.length; return Math.sqrt(a.reduce((x,y)=>x+(y-m)*(y-m),0)/(a.length-1)); }

  // ---------------- LESEN: BAHN (ohne Staffel) ----------------
  // Messpunkte: Zeitfahren ZZ1/ZZ2/ZIEL/JETZT (u.zz[] und bahnZeit(), dieselben Felder wie die
  // Zwischenzeit-Tafel am Fahrer und das Fokus-Panel); die anderen Bahnen nur JETZT.
  function liveStandBahn(){
    const art=BA(), N=LAEUFER.length;
    const tt=art.wertung==="zeit", burg=art.wertung==="burg", climb=!!art.climbing;
    const cps=art.zwischenzeiten||[];
    const messpunkte=[];
    cps.forEach((cp,ci)=>messpunkte.push({id:"zz"+ci,kurz:"ZZ"+(ci+1),erreicht:LAEUFER.filter(u=>u.zz&&u.zz[ci]!=null).length}));
    if(tt)messpunkte.push({id:"ziel",kurz:"ZIEL",erreicht:LAEUFER.filter(u=>u.fertig!=null).length});
    messpunkte.push({id:"jetzt",kurz:"JETZT",erreicht:N});
    // AUTO: der juengste Messpunkt, den mindestens zwei erreicht haben (Konzept 2.5).
    let auto="jetzt";
    if(tt){ for(let i=messpunkte.length-2;i>=0;i--){ if(messpunkte[i].erreicht>=2){ auto=messpunkte[i].id; break; } } }
    let aktiv=lsReiter&&messpunkte.some(m=>m.id===lsReiter&&m.erreicht>0)?lsReiter:auto;

    // INTERVALLE FUER DIE PROGNOSE (kleiner = besser). Fertig: exakt. Unterwegs: Schaetzwert +-
    // Spanne aus gezeigten Werten. Am Start/auf der Rampe: offen.
    const fertige=LAEUFER.filter(u=>u.fertig!=null&&!u.raus);
    const verh=[]; // Zielzeit / Zeit am letzten Messpunkt, nur aus GEZEIGTEN Zielzeiten
    const schaetz=(u)=>{
      if(burg){
        const p=burgwertung(u);
        if(u.fertig!=null||u.raus)return {lo:-p,hi:-p,e:-p,fest:true};
        return {lo:-Infinity,hi:Infinity,e:-p};
      }
      if(u.fertig!=null&&!u.raus){ const z=bahnZeit(u); return {lo:z,hi:z,e:z,fest:true}; }
      if(u.raus)return {lo:Infinity,hi:Infinity,e:Infinity,fest:true};
      const startT=u.startT||0;
      const pos=climb?(u.hoch??u.pos):u.pos;
      if(startT>rennT||!(pos>0))return {lo:-Infinity,hi:Infinity,e:Infinity};
      let e=(rennT-startT)/pos, sd=null;
      // Zeitfahren: am letzten erreichten Messpunkt mit dem Median-Verhaeltnis der Fertigen.
      if(tt&&u.zz){
        for(let ci=cps.length-1;ci>=0;ci--){
          if(u.zz[ci]==null)continue;
          const r=fertige.filter(o=>o.zz&&o.zz[ci]>0).map(o=>bahnZeit(o)/o.zz[ci]);
          if(r.length){
            const m=lsMedian(r), s=lsStreuung(r);
            e=Math.max(e*0.5,u.zz[ci]*m);
            if(s!=null&&r.length>=3)sd=s*u.zz[ci];
          }
          break;
        }
      }
      const rest=Math.max(0,1-Math.min(1,pos));
      // Fallback-Streuung ohne drei Fertige: ein fester Anteil, mit dem Reststueck skaliert
      // (Konzept 3.3). Kalibrierreihe folgt mit Welle 4 (data/generated/live-stand-kalibrierung.json).
      if(sd==null)sd=e*(climb?0.2:0.11)*Math.sqrt(Math.max(0.05,rest));
      const halb=1.2816*sd;
      return {lo:e-halb,hi:e+halb,e};
    };
    const iv=LAEUFER.map(schaetz);
    const spannen=lsRangSpannen(iv);
    const ivVon=new Map(), spVon=new Map();
    LAEUFER.forEach((u,i)=>{ ivVon.set(u.id,iv[i]); spVon.set(u.id,spannen[i]); });
    const alleFest=iv.every(x=>x.fest);

    // PUNKTE: dieselbe Rangliste und dieselben Punkte wie Kopfzeile, Wertungstabelle, Endstand.
    const rl=bahnRangliste();
    const reihe=burg?[...LAEUFER].sort((a,b)=>burgwertung(b)-burgwertung(a)):rl.reihe;
    const punkte=burg?null:rl.punkte;
    const fokus=(u)=>!!(u.vizZzFlash&&u.vizZzFlash.bis!=null&&rennT<u.vizZzFlash.bis);
    const statusVon=(u)=>{
      if(u.raus)return "raus";
      if(u.fertig!=null)return "im Ziel";
      // Ganze Sekunden: "Start 23,9s" machte die Zeitspalte so breit, dass PKT aus der Tafel rutschte.
      if((u.startT||0)>rennT)return "Start "+Math.ceil(bahnSpanneAnzeige((u.startT||0)-rennT))+"s";
      return "fährt";
    };
    // NOCH AM START (Review PR #1560): wer im Zeitfahren noch nicht losgefahren ist, hat weder
    // Rang noch Punkte -- "Rang 2/12" mit zehn Fahrern auf der Rampe hiess nichts. Die Raenge
    // zaehlen nur die Gestarteten; die Punkte bleiben die der Kopfzeile (rl.punkte).
    const wartet=(u)=>(u.startT||0)>rennT&&u.fertig==null;
    const rangJetzt=new Map(); { let rz=0; for(const u of reihe)if(!wartet(u))rangJetzt.set(u.id,++rz); }
    // GLEICHSTAND: am Ende ist die Prognose der gezeigte Rang selbst (sonst zeigten zwei
    // zeitgleiche Fahrer "1." und "2." als Rang, aber beide "1." als Prognose).
    const progVon=(u)=>alleFest&&rangJetzt.has(u.id)?rangJetzt.get(u.id)+".":lsSpanneText(spVon.get(u.id),N,alleFest);
    const pktVon=(u)=>punkte&&!wartet(u)?lsKomma(punkte.get(u.id)).replace(/,0$/,""):"";
    const zeilen=[];
    if(aktiv.startsWith("zz")||aktiv==="ziel"){
      const ci=aktiv==="ziel"?-1:+aktiv.slice(2);
      const wertVon=(u)=>ci<0?(u.fertig!=null&&!u.raus?bahnZeit(u):null):(u.zz&&u.zz[ci]!=null?u.zz[ci]:null);
      const mit=LAEUFER.filter(u=>wertVon(u)!=null).sort((a,b)=>wertVon(a)-wertVon(b));
      const best=mit.length?wertVon(mit[0]):null;
      mit.forEach((u,i)=>zeilen.push({id:u.id,seite:u.seite,name:u.n,eigen:u.seite===0,rang:String(i+1),
        wert:lsZeit(wertVon(u)),abstand:lsAbstand(wertVon(u)-best),gut:i===0,
        prognose:progVon(u),punkte:"",blink:fokus(u)}));
      // Wer den Messpunkt noch nicht erreicht hat: gedimmt darunter, in Rennreihenfolge.
      for(const u of reihe){
        if(wertVon(u)!=null)continue;
        zeilen.push({id:u.id,seite:u.seite,name:u.n,eigen:u.seite===0,rang:"–",wert:statusVon(u),abstand:"",
          prognose:progVon(u),punkte:"",dim:true});
      }
    } else {
      const fBest=fertige.length?Math.min(...fertige.map(bahnZeit)):null;
      let eBest=Infinity; for(const x of iv)if(isFinite(x.e)&&x.e<eBest)eBest=x.e;
      reihe.forEach((u,i)=>{
        const x=ivVon.get(u.id);
        let wert, abstand="";
        if(burg){ wert=lsKomma(burgwertung(u)).replace(/,0$/,""); const b0=burgwertung(reihe[0]); abstand=i===0?"Best":"−"+lsKomma(b0-burgwertung(u)).replace(/,0$/,""); }
        else if(u.raus){ wert="raus"; }
        else if(u.fertig!=null){ wert=lsZeit(bahnZeit(u)); abstand=lsAbstand(bahnZeit(u)-fBest); }
        else if((u.startT||0)>rennT||!(u.pos>0)){ wert=statusVon(u); }
        else if(tt){ wert="≈"+lsZeit(x.e); abstand=isFinite(eBest)?(x.e-eBest<=0.0005?"vorn":"≈"+lsAbstand(x.e-eBest)):""; }
        else { const p=climb?(u.hoch??u.pos):u.pos; wert=Math.round(Math.min(1,p)*100)+" %"; abstand=isFinite(eBest)?(i===0||x.e-eBest<=0.0005?"vorn":"≈"+lsAbstand(x.e-eBest)):""; }
        const w8=wartet(u);
        zeilen.push({id:u.id,seite:u.seite,name:u.n,eigen:u.seite===0,rang:w8?"–":String(rangJetzt.get(u.id)),wert,abstand,gut:i===0&&!w8,
          prognose:progVon(u),punkte:pktVon(u),dim:w8,blink:fokus(u)});
      });
    }

    // BAND: bester eigener Teilnehmer in der Rennreihenfolge, Prognose, Team.
    const ts=bahnTeamstand();
    let eigenIdx=reihe.findIndex(u=>u.seite===0&&!wartet(u));
    if(eigenIdx<0)eigenIdx=reihe.findIndex(u=>u.seite===0);
    const eigen=eigenIdx>=0?reihe[eigenIdx]:null;
    const band=[];
    if(eigen){
      const vorn=reihe[0];
      let zu="";
      if(eigenIdx>0){
        if(burg)zu="−"+lsKomma(burgwertung(vorn)-burgwertung(eigen)).replace(/,0$/,"");
        else { const a=ivVon.get(eigen.id).e, b=ivVon.get(vorn.id).e; if(isFinite(a)&&isFinite(b))zu=(eigen.fertig!=null&&vorn.fertig!=null?"":"≈")+"+"+lsKomma(bahnSpanneAnzeige(Math.max(0,a-b)))+" s"; }
      } else zu="vorn";
      // Dieselbe Regel wie in der Tafel: noch am Start = kein Rang.
      if(wartet(eigen))band.push({k:"Rang",v:"–/"+N,z:lsKurz(eigen.n,12)+" am Start"});
      else band.push({k:"Rang",v:rangJetzt.get(eigen.id)+"/"+N,z:lsKurz(eigen.n,12)+(zu?" "+zu:"")});
      band.push({k:"Prognose",v:progVon(eigen),prog:true});
    }
    const fmtSeite=(v)=>ts.fmt?ts.fmt(v):(typeof v==="number"?lsKomma(v).replace(/,0$/,""):String(v));
    const fuss={links:lsVerein(0),rechts:lsVerein(1),mitte:""};
    let grundlage="";
    if(tt){
      // Team-Zeitsumme: Spanne aus den Einzelintervallen; solange einer auf der Rampe steht: offen.
      let lo=0, hi=0, offen=false;
      for(const u of LAEUFER){ const x=ivVon.get(u.id); if(!isFinite(x.lo)||!isFinite(x.hi)){offen=true;break;} if(u.seite===0){lo+=x.lo;hi+=x.hi;} else {lo-=x.hi;hi-=x.lo;} }
      const wartend=LAEUFER.filter(u=>u.fertig==null&&((u.startT||0)>rennT||!(u.pos>0))).length;
      let mitte;
      // EIN MASS (0h): Sieger und Zwischenstand nach Punkten (dieselbe Zahl wie der Score-Bug), die Zeit-Prognose nur
      // noch als Info, solange kein Punktestand feststeht.
      const punkteSieger=ts.einMass?(ts.seiten[0]>ts.seiten[1]?0:ts.seiten[1]>ts.seiten[0]?1:null):ts.deltaSeite;
      if(alleFest) mitte=punkteSieger!=null?lsVerein(punkteSieger)+" gewinnt":"Gleichstand";
      else if(ts.einMass&&!offen) mitte=punkteSieger!=null
        ?lsVerein(punkteSieger)+" vorn "+fmtSeite(Math.abs(ts.seiten[0]-ts.seiten[1]))+" Pkt (Zwischenstand)"
        :"gleichauf (Zwischenstand)";
      else if(offen) mitte="offen · "+wartend+" am Start";
      else if(hi<0) mitte=lsVerein(0)+" klar vorn";
      else if(lo>0) mitte=lsVerein(1)+" klar vorn";
      else { const m=(lo+hi)/2, h=(hi-lo)/2; mitte=(m<=0?lsVerein(0):lsVerein(1))+" vorn "+lsKomma(bahnSpanneAnzeige(Math.abs(m)))+" s ± "+lsKomma(bahnSpanneAnzeige(h)); }
      // Die Zeitsumme selbst steht schon gross im Score-Bug -- das Band nennt nur, was daraus wird.
      band.push({k:"Team",v:mitte,prog:true});
      fuss.mitte="Prognose "+mitte;
      grundlage="Prognose aus Zwischenzeiten · "+fertige.length+" von "+N+" im Ziel";
    } else if(burg){
      const imRennen=LAEUFER.filter(u=>u.fertig==null&&!u.raus).length;
      band.push({k:"Burgpunkte",v:fmtSeite(ts.seiten[0])+" : "+fmtSeite(ts.seiten[1]),z:imRennen?"noch "+imRennen+" im Rennen":"alle durch"});
      fuss.links=lsVerein(0)+" "+fmtSeite(ts.seiten[0]); fuss.rechts=fmtSeite(ts.seiten[1])+" "+lsVerein(1);
      fuss.mitte=imRennen?"noch "+imRennen+" im Rennen":"Endstand";
      grundlage="Wert = Burgpunkte (Sterne + Zielbonus) · Prognose, sobald ein Läufer durch ist";
    } else {
      // Rangpunkte: erwartete Punkte aus der Spannenmitte, Spanne aus den halben Rangspannen.
      const erw=[0,0], var2=[0,0]; let offen=false;
      LAEUFER.forEach(u=>{ const sp=spVon.get(u.id); if(sp.bis-sp.von+1>N/2&&!alleFest)offen=true; erw[u.seite]+=N+1-(sp.von+sp.bis)/2; var2[u.seite]+=Math.pow((sp.bis-sp.von)/2,2); });
      const pm=Math.round(Math.sqrt(var2[0]+var2[1]));
      const mitte=alleFest?"Endstand":offen?"offen":(Math.round(erw[0])+" : "+Math.round(erw[1])+(pm?" ± "+pm:""));
      band.push({k:"Team",v:mitte,prog:true});
      fuss.links=lsVerein(0)+" "+fmtSeite(ts.seiten[0]); fuss.rechts=fmtSeite(ts.seiten[1])+" "+lsVerein(1);
      fuss.mitte="Prognose "+mitte;
      grundlage="Prognose aus Tempo und Strecke · "+fertige.length+" von "+N+" im Ziel";
    }
    if(alleFest)grundlage="Endstand · gewertet wie im Ergebnis";
    const alleImZiel=LAEUFER.every(u=>u.fertig!=null||u.raus);
    const spalten={wert:aktiv==="jetzt"?(burg?"BURG":tt?"ZEIT":alleImZiel?"ZEIT":climb?"HÖHE":"STRECKE"):messpunkte.find(m=>m.id===aktiv).kurz,
      punkte:burg||aktiv!=="jetzt"?null:"PKT", name:"Läufer"};
    // AUTO leuchtet auch, wenn ein erzwungener Reiter (noch) keinen Durchgang hat und deshalb AUTO greift.
    return {typ:"bahn",titel:"STAND",messpunkte:messpunkte.length>1?messpunkte:null,aktiv,auto:aktiv===auto&&(!lsReiter||lsReiter!==aktiv),spalten,zeilen,fuss,grundlage,band};
  }

  // ---------------- LESEN: FELDSPIEL ----------------
  // Stand fsPunkte (dieselbe Groesse wie #score und spieleFeldspiel), Perioden aus
  // fsPeriodenStand (Linescore des Endstands), Spieler aus wertungVon(disc) (dieselben Zeilen und
  // Sortierung wie die Wertungstabelle). Prognose: Rate aus dem bisherigen Spiel, mit dem Spielschnitt
  // beider Teams gemischt, Streuung als Zaehlprozess (Punkte je Treffer: Hockey 1, Basketball ~2,3,
  // Football ~6).
  const LS_PUNKTE_JE_TREFFER={hockey:1,basketball:2.3,football:6};
  function liveStandFeldspiel(){
    const L=LIVE(); if(!L)return null;
    const total=L.perioden*L.periodenDauer;
    const gespielt=Math.max(0,Math.min(fsT,total)), rest=Math.max(0,total-fsT);
    const p=[fsPunkte[0],fsPunkte[1]];
    const anteil=total>0?gespielt/total:0;
    let chance=null, prog="offen";
    if(done||rest<=0){ chance=p[0]>p[1]?1:p[1]>p[0]?0:0.5; prog="Endstand "+p[0]+" : "+p[1]; }
    else if(anteil>=0.08&&gespielt>0&&(p[0]+p[1])/(LS_PUNKTE_JE_TREFFER[feldspielDisc]||2)>=3){
      // Erst ab drei Treffern im Spiel: vorher gibt es keine Rate, aus der sich etwas ableiten liesse.
      const gesamtRate=(p[0]+p[1])/gespielt;
      const rate=[0,1].map(s=>anteil*(p[s]/gespielt)+(1-anteil)*gesamtRate/2);
      const end=[0,1].map(s=>p[s]+rate[s]*rest);
      const k=LS_PUNKTE_JE_TREFFER[feldspielDisc]||2;
      const varDiff=Math.max(1e-6,(rate[0]+rate[1])*rest*k);
      chance=lsPhi((end[0]-end[1])/Math.sqrt(varDiff));
      const pm=Math.round(1.2816*Math.sqrt(varDiff/2));
      prog=Math.round(end[0])+" : "+Math.round(end[1])+(pm?" ± "+pm:"");
    }
    const wort=L.periodeWort==="Drittel"?"Drittel":"Viertel";
    const zeilen=[];
    let kum=[0,0];
    for(let i=0;i<L.perioden;i++){
      const e=fsPeriodenStand.find(x=>x.periode===i+1);
      const laeuft=!e&&fsLive&&fsLive.viertel===i+1&&!done;
      const a=e?e.a:laeuft?fsPunkte[0]-kum[0]:null, b=e?e.b:laeuft?fsPunkte[1]-kum[1]:null;
      if(a!=null){ kum=[kum[0]+a,kum[1]+b]; }
      zeilen.push({id:"p"+i,rang:wort==="Drittel"?(i+1)+".":"Q"+(i+1),name:laeuft?"läuft":(e?"":"–"),
        wertL:a==null?"–":String(a),wertR:b==null?"–":String(b),gutL:a!=null&&a>b,gutR:b!=null&&b>a,
        kum:a==null?"":kum[0]+" : "+kum[1],dim:a==null,blink:laeuft});
    }
    // Beste Spieler: dieselbe Tabelle wie rechts, quer ueber beide Teams.
    let spieler=[], spKopf=[];
    try{
      const w=wertungVon(disc);
      const sp=w.spalten.filter(s=>s.id!=="eig").slice(0,2);
      const imp=w.spalten.find(s=>s.id==="imp");
      if(imp&&!sp.includes(imp))sp.push(imp);
      spKopf=sp.map(s=>s.kopf);
      spieler=w.zeilen().sort(w.sortierung).slice(0,4).map((z,i)=>({id:"s"+i,rang:String(i+1),seite:z.side,name:z.n,eigen:z.side===0,
        werte:sp.map(s=>{const v=s.wert(z); return v==null?"—":(s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v*10)/10).replace(".",","):String(v)));})}));
    }catch{ spieler=[]; }
    const band=[
      {k:"Siegchance",chance,prog:true},
      {k:"Prognose",v:prog,prog:true},
      {k:"Gespielt",v:Math.round(anteil*100)+" %",z:chance==null&&!done?"Prognose ab 3 Treffern":""}];
    return {typ:"feldspiel",titel:"STAND JE "+wort.toUpperCase(),messpunkte:null,aktiv:"jetzt",auto:true,
      spalten:{name:""},zeilen,spieler,spKopf,
      fuss:{links:lsVerein(0)+" "+p[0],mitte:"Prognose "+prog,rechts:p[1]+" "+lsVerein(1)},
      grundlage:done?"Endstand":"Prognose aus der Punkterate dieses Spiels · Spanne ≈ 80 %",band};
  }

  // ---------------- LESEN: KAMPF (nur Band) ----------------
  // "Kraefte" = Anteil an den verbleibenden Lebenspunkten -- exakt die Summe hinter den
  // Lebensbalken (#thpL/#thpR, updateHud()). Prognose erst, wenn ein Viertel aller Lebenspunkte weg ist.
  function liveStandKampf(){
    if(!U.length)return null;
    const hp=[0,0], max=[0,0];
    for(const u of U){ if(u.side!==0&&u.side!==1)continue; hp[u.side]+=Math.max(0,u.hp||0); max[u.side]+=u.max||0; }
    const summe=hp[0]+hp[1], gesamtMax=max[0]+max[1];
    if(!(gesamtMax>0))return null;
    const anteil=summe>0?hp[0]/summe:0.5;
    const verbraucht=1-summe/gesamtMax;
    let prog="offen";
    if(done)prog="Endstand "+kampfStandText(); // dieselbe Funktion wie #score
    else if(verbraucht>=0.25){
      const f=anteil>=0.5?0:1, a=Math.max(anteil,1-anteil);
      prog=a<0.55?"knapp":lsVerein(f)+(a<0.65?" leicht vorn":" klar vorn");
    }
    // BESCHRIFTUNG (Review PR #1560): Kraefte und Lage lesen NUR die Lebenspunkte, nicht den
    // K.o.-Stand im Score-Bug -- das sagt das Band jetzt selbst, statt neben "3 : 5" ein
    // unkommentiertes "Heim klar vorn" zu zeigen.
    const band=[{k:"Kräfte (LP)",chance:anteil,prozent:true},{k:done?"Ergebnis":"Lage nach LP",v:prog,prog:true},
      {k:"Lebenspunkte",v:Math.round(hp[0])+" : "+Math.round(hp[1])}];
    return {typ:"kampf",titel:"",band,zeilen:null};
  }

  function liveStandLesen(){
    if(istBahn(disc)){
      if(!LAEUFER.length||bahnPodAnzeigeAktiv())return null;
      if(bahnHatzAktiv||(LAEUFER[0]&&LAEUFER[0].hyroxPlan))return null; // HYROX/Hatz: eigene Rangleiste (Welle 2)
      return BA().staffel?liveStandStaffel():liveStandBahn();
    }
    if(istFeldspiel(disc))return liveStandFeldspiel();
    if(istBuehne(disc))return null; // Welle 3
    if((disc==="tdm"||disc==="battlefield")&&!bfPodAktiv())return liveStandKampf();
    return null;
  }

  // ---------------- ZEICHNEN ----------------
  function lsBandHtml(d){
    return d.band.map(f=>{
      let inhalt;
      if(f.chance!==undefined){
        if(f.chance==null)inhalt="<b class=\"ls-wert\">offen</b>";
        else{
          const l=Math.round(f.chance*100);
          inhalt="<b class=\"ls-wert heim\">"+l+" %</b><span class=\"ls-balken\" style=\"--ls-anteil:"+l+"%\"><i></i></span><b class=\"ls-wert gast\">"+(100-l)+" %</b>";
        }
      } else inhalt="<b class=\"ls-wert\">"+lsEsc(f.v)+"</b>"+(f.z?"<em class=\""+(f.progZ?"ls-prog":"")+"\">"+lsEsc(f.z)+"</em>":"");
      return "<span class=\"ls-feld"+(f.prog?" ls-prog":"")+"\"><small>"+lsEsc(f.k)+"</small>"+inhalt+"</span>";
    }).join("<i class=\"ls-trenner\"></i>");
  }
  // Struktur des Bands ohne die Prozentwerte: bleibt sie gleich, werden nur Balken und Zahlen
  // nachgefuehrt (die width-Transition des Balkens greift dann wirklich).
  const lsBandStruktur=(d)=>JSON.stringify(d.band.map(f=>f.chance===undefined?f:{k:f.k,prog:f.prog,c:f.chance==null?"n":"c"}));
  function lsBandNachfuehren(band,d){
    const felder=band.querySelectorAll(".ls-feld");
    d.band.forEach((f,i)=>{
      if(f.chance==null||!felder[i])return;
      const l=Math.round(f.chance*100);
      const balken=felder[i].querySelector(".ls-balken"), heim=felder[i].querySelector(".ls-wert.heim"), gast=felder[i].querySelector(".ls-wert.gast");
      if(balken)balken.style.setProperty("--ls-anteil",l+"%");
      if(heim&&heim.textContent!==l+" %")heim.textContent=l+" %";
      if(gast&&gast.textContent!==(100-l)+" %")gast.textContent=(100-l)+" %";
    });
  }
  // TAFEL IN ZWEI TEILEN (Review PR #1560): Kopf mit den Reitern nur neu, wenn sich Messpunkte,
  // aktiver Reiter oder AUTO aendern -- sonst verlor der Reiter-Knopf bei jedem Tick den Fokus.
  function lsTafelKopfHtml(d){
    let h="<div class=\"ls-kopf\"><b>"+lsEsc(d.titel)+"</b>";
    if(d.messpunkte){
      h+="<span class=\"ls-reiter\" role=\"tablist\">";
      d.messpunkte.forEach((m,i)=>{
        const an=m.id===d.aktiv, frei=m.erreicht>0;
        h+="<button type=\"button\" role=\"tab\" class=\"ls-tab"+(an?" an":"")+"\" data-ls-reiter=\""+m.id+"\" aria-selected=\""+an+"\""+(frei?"":" disabled")+" title=\""+(frei?m.erreicht+" gemessen · Taste "+(i+1):"noch niemand dort")+"\">"+m.kurz+"</button>";
      });
      h+="<button type=\"button\" class=\"ls-tab ls-auto"+(d.auto?" an":"")+"\" data-ls-reiter=\"auto\" title=\"automatisch der jüngste Messpunkt · Taste 0\">AUTO</button></span>";
    }
    h+="</div>";
    return h;
  }
  function lsTafelRumpfHtml(d){
    let h="";
    const jetztMs=performance.now(), blinkt=new Set();
    const blinkAttr=(z)=>{
      if(!z.blink)return "";
      blinkt.add(z.id);
      if(!lsBlinkSeit.has(z.id))lsBlinkSeit.set(z.id,jetztMs);
      const seit=jetztMs-lsBlinkSeit.get(z.id);
      return seit<LS_BLINK_MS?" blink\" style=\"animation-delay:-"+Math.round(seit)+"ms":"";
    };
    if(d.typ==="bahn"){
      h+="<table class=\"ls-tab-tabelle\"><thead><tr><th>#</th><th class=\"ls-name\">"+lsEsc(d.spalten.name)+"</th><th>"+lsEsc(d.spalten.wert)+"</th><th>ABST.</th><th class=\"ls-prog\">PROGN.</th>"+(d.spalten.punkte?"<th title=\"Punkte nach Rang im Spiel (vorläufig)\">PKT</th>":"")+"</tr></thead><tbody>";
      for(const z of d.zeilen){
        const vorn=z.gut||z.abstand==="Best"||z.abstand==="vorn";
        h+="<tr class=\""+(z.eigen?"eigen ":"")+(z.dim?"dim":"")+blinkAttr(z)+"\"><td class=\"ls-rang\">"+z.rang+"</td><td class=\"ls-name s"+z.seite+"\">"+lsEsc(lsKurz(z.name,14))+"</td><td>"+lsEsc(z.wert)+"</td><td class=\""+(vorn?"gut":(z.abstand?"schlecht":""))+"\">"+lsEsc(z.abstand)+"</td><td class=\"ls-prog\">"+lsEsc(z.prognose)+"</td>"+(d.spalten.punkte?"<td>"+lsEsc(z.punkte)+"</td>":"")+"</tr>";
      }
      h+="</tbody></table>";
    } else {
      // Staffel/Feldspiel: Zwei-Team-Raster (Abschnitt bzw. Periode je Zeile).
      h+="<table class=\"ls-tab-tabelle ls-duo\"><thead><tr><th>"+(d.typ==="staffel"?"#":"")+"</th><th class=\"ls-name\">"+lsEsc(d.spalten.name)+"</th><th class=\"s0\">"+lsEsc(lsVerein(0))+"</th><th class=\"s1\">"+lsEsc(lsVerein(1))+"</th>"+(d.typ==="staffel"?"<th>Δ</th>":"")+"<th>"+(d.typ==="staffel"?"KUM.":"STAND")+"</th></tr></thead><tbody>";
      for(const z of d.zeilen){
        h+="<tr class=\""+(z.dim?"dim ":"")+(z.blink?"laeuft":"")+"\"><td class=\"ls-rang\">"+lsEsc(z.rang)+"</td><td class=\"ls-name\">"+lsEsc(z.name)+"</td><td class=\""+(z.gutL?"gut":"")+"\">"+lsEsc(z.wertL)+"</td><td class=\""+(z.gutR?"gut":"")+"\">"+lsEsc(z.wertR)+"</td>"+(d.typ==="staffel"?"<td>"+lsEsc(z.abstand)+"</td>":"")+"<td>"+lsEsc(z.kum)+"</td></tr>";
      }
      h+="</tbody></table>";
      if(d.spieler&&d.spieler.length){
        h+="<div class=\"ls-unterkopf\">Beste Spieler</div><table class=\"ls-tab-tabelle\"><thead><tr><th>#</th><th class=\"ls-name\">Spieler</th>"+d.spKopf.map(k=>"<th>"+lsEsc(k)+"</th>").join("")+"</tr></thead><tbody>";
        for(const z of d.spieler)h+="<tr class=\""+(z.eigen?"eigen":"")+"\"><td class=\"ls-rang\">"+z.rang+"</td><td class=\"ls-name s"+z.seite+"\">"+lsEsc(lsKurz(z.name,14))+"</td>"+z.werte.map(v=>"<td>"+lsEsc(v)+"</td>").join("")+"</tr>";
        h+="</tbody></table>";
      }
    }
    h+="<div class=\"ls-fuss\"><span class=\"s0\">"+lsEsc(d.fuss.links)+"</span><b class=\"ls-prog\">"+lsEsc(d.fuss.mitte)+"</b><span class=\"s1\">"+lsEsc(d.fuss.rechts)+"</span></div>";
    h+="<div class=\"ls-grundlage\"><span class=\"ls-prog\">"+lsEsc(d.grundlage||"")+"</span><button type=\"button\" class=\"ls-progknopf\" data-ls-prog=\"1\" aria-pressed=\""+(!lsOhnePrognose)+"\" title=\"Prognose ein-/ausblenden (für alle, die es spannend mögen)\">"+(lsOhnePrognose?"Prognose zeigen":"ohne Prognose")+"</button></div>";
    for(const id of [...lsBlinkSeit.keys()])if(!blinkt.has(id))lsBlinkSeit.delete(id);
    return h;
  }
  // Schreibt einen Tafelteil neu und gibt einem Knopf darin, der den Fokus hatte, ihn zurueck.
  function lsTeilSchreiben(teil,html){
    let wahl=null;
    const a=document.activeElement;
    if(a&&teil.contains(a)&&a.dataset){
      if(a.dataset.lsReiter)wahl="[data-ls-reiter=\""+a.dataset.lsReiter+"\"]";
      else if(a.dataset.lsProg)wahl="[data-ls-prog]";
    }
    teil.innerHTML=html;
    if(wahl){ const n=teil.querySelector(wahl); if(n&&!n.disabled)try{ n.focus({preventScroll:true}); }catch{} }
  }
  // Statt :has() im CSS: der .arenaraum traegt, ob Band bzw. Staffel-Live-Stand gerade stehen.
  function lsRaumKlassen(root,bandAn,staffel){
    const raum=root&&root.parentElement; if(!raum||!raum.classList)return;
    raum.classList.toggle("ls-band-an",!!bandAn);
    raum.classList.toggle("ls-staffel-an",!!staffel);
  }
  function liveStandKnopfText(){
    const k=document.getElementById("lsKnopf"); if(!k)return;
    const t="Stand: "+(lsModus==="band"?"Band":lsModus==="tafel"?"Tafel":"aus");
    if(k.textContent!==t)k.textContent=t;
    k.setAttribute("aria-pressed",String(lsModus!=="aus"));
  }
  function liveStandModusWeiter(){
    lsModus=LS_MODI[(LS_MODI.indexOf(lsModus)+1)%LS_MODI.length];
    lsSpeichern(); liveStandKnopfText(); lsLetzterTick=-1e9; liveStandTick(performance.now(),true);
  }
  function liveStandReiterSetzen(id){
    lsReiter=id==="auto"?null:id; lsSigTafel=""; lsLetzterTick=-1e9; liveStandTick(performance.now(),true);
  }
  function liveStandInit(){
    if(lsInit)return; lsInit=true;
    try{
      const knopf=document.getElementById("lsKnopf");
      if(knopf&&knopf.addEventListener)knopf.addEventListener("click",liveStandModusWeiter);
      const tafel=document.getElementById("lsTafel");
      if(tafel&&tafel.addEventListener)tafel.addEventListener("click",(ev)=>{
        const t=ev.target&&ev.target.closest?ev.target.closest("[data-ls-reiter],[data-ls-prog]"):null;
        if(!t||t.disabled)return;
        if(t.dataset.lsProg){ lsOhnePrognose=!lsOhnePrognose; lsSpeichern(); lsSigTafel=""; lsSigBand=""; liveStandTick(performance.now(),true); return; }
        liveStandReiterSetzen(t.dataset.lsReiter);
      });
      // TASTE L (+ 1-4, 0). Nur solange die Arena sichtbar ist und nicht in Textfeldern.
      if(document.addEventListener)document.addEventListener("keydown",liveStandTaste);
      if(document.addEventListener)document.addEventListener("click",uiKlickTon,true); // GRUNDSTOCK: UI-Klick-Ton
      liveStandKnopfText();
    }catch{}
  }
  function liveStandTaste(ev){
    if(instanzGestoppt||cv.isConnected===false){ try{document.removeEventListener("keydown",liveStandTaste);}catch{} return; }
    if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
    if(ev.repeat)return; // gehaltene Taste L wuerde sonst Band/Tafel/aus durchrattern
    const z=ev.target, tag=z&&z.tagName;
    if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(z&&z.isContentEditable))return;
    const root=document.getElementById("livestand");
    if(!root||!cv.offsetParent)return; // Arena-Reiter nicht sichtbar
    if(ev.key==="l"||ev.key==="L"){ ev.preventDefault(); liveStandModusWeiter(); return; }
    if(lsModus!=="tafel"||root.hidden||!lsLetzteDaten||!lsLetzteDaten.messpunkte)return;
    if(ev.key==="0"){ liveStandReiterSetzen("auto"); return; }
    const n=+ev.key;
    if(n>=1&&n<=lsLetzteDaten.messpunkte.length){ const m=lsLetzteDaten.messpunkte[n-1]; if(m.erreicht>0)liveStandReiterSetzen(m.id); }
  }
  // Takt: aus loop() nach draw(). Hoechstens 4x je Sekunde Wandzeit, ausser `sofort`.
  function liveStandTick(jetzt,sofort){
    if(!sofort&&jetzt-lsLetzterTick<250)return;
    lsLetzterTick=jetzt;
    const root=document.getElementById("livestand");
    if(!root||!root.querySelector)return;
    // Quick-Sim und Zustand "aus": nichts lesen, nichts messen, nur ausblenden.
    if(schnelldurchAktiv||lsModus==="aus"){ if(!root.hidden)root.hidden=true; lsRaumKlassen(root,false,false); lsLetzteDaten=null; liveStandInit(); return; }
    liveStandInit();
    if(lsDisc!==disc){ lsDisc=disc; lsReiter=null; lsSigBand=""; lsSigTafel=""; }
    const bug=document.getElementById("bbug");
    const sichtbar=lsModus!=="aus"&&!schnelldurchAktiv&&bug&&!bug.hidden&&(running||done);
    let d=null;
    if(sichtbar){ try{ d=liveStandLesen(); }catch(e){ d=null; lsWarnung("lesen",e); } }
    lsLetzteDaten=d;
    if(!d){ if(!root.hidden)root.hidden=true; lsRaumKlassen(root,false,false); return; }
    root.hidden=false;
    root.dataset.typ=d.typ;
    root.classList.toggle("ohne-prognose",lsOhnePrognose);
    const band=document.getElementById("lsBand"), tafel=document.getElementById("lsTafel");
    // BAND-HOEHE folgt dem Score-Bug: dessen Mitte bekommt je Disziplin eine zweite Zeile (Shot-Clock,
    // Down & Distance, Ueberzahl). Gemessen 4x/s, gesetzt nur bei Aenderung (CSS-Variable am .arenaraum,
    // die auch Callout und Lauf-Band darunter schiebt).
    const mitte=document.getElementById("bbugMitte");
    if(mitte&&root.parentElement&&root.parentElement.style){
      const top=Math.max(44,Math.round((bug.offsetTop||8)+mitte.offsetTop+mitte.offsetHeight+3));
      if(top!==lsBandTop){ lsBandTop=top; root.parentElement.style.setProperty("--ls-band-top",top+"px"); }
    }
    if(band){
      const s=lsBandStruktur(d);
      if(s!==lsSigBand){ lsSigBand=s; band.innerHTML=lsBandHtml(d); }
      else lsBandNachfuehren(band,d);
    }
    lsRaumKlassen(root,!!(band&&d.band&&d.band.length),d.typ==="staffel");
    if(tafel){
      // RUHE-MODUS: waehrend Viertelpause und Anpfiff-Countdown klappt die Tafel aufs Band zusammen.
      const vp=document.getElementById("viertelpause"), af=document.getElementById("anpfiff");
      const ruhe=(vp&&!vp.hidden)||(af&&!af.hidden);
      const zeigen=lsModus==="tafel"&&!ruhe&&!!d.zeilen;
      if(tafel.hidden!==!zeigen)tafel.hidden=!zeigen;
      if(zeigen){
        let kopf=tafel.querySelector("[data-ls-teil=kopf]"), rumpf=tafel.querySelector("[data-ls-teil=rumpf]");
        if(!kopf||!rumpf){
          tafel.innerHTML="<div class=\"ls-teil\" data-ls-teil=\"kopf\"></div><div class=\"ls-teil\" data-ls-teil=\"rumpf\"></div>";
          kopf=tafel.querySelector("[data-ls-teil=kopf]"); rumpf=tafel.querySelector("[data-ls-teil=rumpf]"); lsSigKopf=""; lsSigTafel="";
        }
        if(lsSigTafel==="")lsSigKopf=""; // Reiter-/Prognosewechsel: beide Teile neu
        const sk=JSON.stringify([d.titel,d.messpunkte,d.aktiv,d.auto]);
        if(sk!==lsSigKopf){ lsSigKopf=sk; lsTeilSchreiben(kopf,lsTafelKopfHtml(d)); }
        const s=JSON.stringify([d.typ,d.spalten,d.zeilen,d.spieler,d.spKopf,d.fuss,d.grundlage,lsOhnePrognose]);
        if(s!==lsSigTafel){ lsSigTafel=s; lsTeilSchreiben(rumpf,lsTafelRumpfHtml(d)); }
      }
    }
  }
  function liveStandReset(){
    lsReiter=null; lsSigBand=""; lsSigTafel=""; lsSigKopf=""; lsLetzteDaten=null; lsLetzterTick=-1e9; lsBlinkSeit.clear();
    const root=document.getElementById("livestand"); if(root){ root.hidden=true; lsRaumKlassen(root,false,false); }
  }

