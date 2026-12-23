  // <hash-aus> SPURT ISO (22.12.): Huerdenlauf auf der isometrischen Bahn, reine Anzeige. Vorlage: public/mockups/spurt-varianten-15-12.html (Reiter A).
  // ===================================================================================
  // NUR DARSTELLUNG. Gelesen werden u.pos, u.bahnZ, u.v, u.reserve, u.fertig, u.seite, rennT, rennFertig, BA().hindernisse; geschrieben wird
  // nichts an Laeufern oder Spiel (eigener Speicher in modulweiten Variablen), kein rr(), kein Math.random(). Im Node-Motor wird nie gezeichnet.
  //
  // SCHALTER: Standard ist die Iso-Bahn. Zur alten Ansicht ueber ?spurtAnsicht=alt in der Adresse, localStorage
  // "olyArenaSpurtAnsicht"="alt" oder window.__arena.spurtAnsicht("alt"); zurueck mit "iso". Gilt nur fuer das klassische Format (Huerdenlauf); Hatz und HYROX
  // behalten ihre Ansicht (dieses Modul kann sie spaeter aufnehmen: eigene Welt ueber spiWelt()).
  //
  // MASSSTAB: die Bahn ist SPI.L = 200 m lang, die Kamera faehrt mit der Spitze mit. Ein Rempler ist gerechnet bis 0,035 Abstand (7 m) und 1,6 Spuren
  // Seitenversatz; damit man ihn nur bei echter Naehe sieht (Regel "Bild = Wertung"), ruecken die beiden im Bild kurz zusammen (spiRempler, nur
  // Anzeige: der Hintere macht 70 % des Wegs, der Vordere nimmt 30 % Tempo raus) und stehen waehrend des Stosses direkt nebeneinander.
  //
  // HINDERNISSE: jede Spur hat ihr eigenes. Was die Figur dort tut, folgt der gebuchten Rechnung: sauber = darueber bzw. darunter durch,
  // u.durchbruch = Hindernis umgerissen und hindurch, u.gestolpert = Hindernis gekippt und gestuerzt.
  // ===================================================================================
  const SPI=Object.freeze({ L:200, spur:1.35, minBreite:4, zMin:30, zMax:80, figJeT:0.027, figHoehe:1.82, gMin:3, gMax:5, hinter:0.6, unten:34 });
  // tat: was die Figur dort tut; hub: wie hoch sie dabei kommt (in Figurhoehen), weite: halbes Fenster um das Hindernis in Metern
  const SPI_BILDER=Object.freeze({
    huerde:{d:"../sprites/arena/hind_huerde.png", s:[3,5,26,21], h:0.42, tat:"sprung",   hub:0.55, weite:0.75},
    balken:{d:"../sprites/arena/hind_balken.png", s:[15,0,34,10], h:0.28, tat:"ducken",  hub:0,    weite:0.9,  hebe:0.58},
    wand:  {d:"../sprites/arena/hind_wand.png",   s:[0,15,32,49], h:0.72, tat:"klettern", hub:0.74, weite:0.8},
    seil:  {d:"../sprites/arena/hind_seil.png",   s:[12,5,52,27], h:0.46, tat:"sprung",   hub:0.56, weite:0.75},
    wasser:{tat:"sprung", hub:0.5, weite:1.0},
    mauer: {d:"../sprites/arena/hind_mauer.png",  s:[0,7,40,20],  h:0.46, tat:"klettern", hub:0.55, weite:0.8},
    heu:   {d:"../sprites/arena/hind_heu.png",    s:[9,5,42,25],  h:0.40, tat:"sprung",   hub:0.52, weite:0.75}
  });
  const SPI_DEKO=Object.freeze({
    rasen:"../sprites/arena/rasen.png", bahn:"../sprites/arena/bahn_ocker.png", wasser:"../sprites/arena/boden_see.png",
    zaun:"../sprites/arena/zaun_holz.png",
    pub0:"../sprites/arena/tdm/publikum_sitz_a.png", pub1:"../sprites/arena/takeshi-iso/publikum_sitz_b.png",
    pub2:"../sprites/arena/tdm/publikum_jubel_a.png", baum0:"../sprites/arena/baum_1.png", baum1:"../sprites/arena/baum_2.png"
  });
  let spiQa=null;                     // "iso" | "alt" | null (= Adresse/Speicher, sonst iso)
  let spiWunschGelesen=null;
  let spiBilder=null;
  const spiKam={x:0,y:0,T:0,zeit:0,rennT:-1};
  const spiStoesse=new Map();         // id des Remplenden -> {ziel, ab (Wanduhr ms), ein (Sekunden Anlauf)}
  const spiGesehen=new WeakSet();     // schon ausgewertete Schwebetexte
  const spiZaehler=new Map();         // id -> {d: durchbruch, g: gestolpert} beim letzten Bild
  const spiAusgang=new Map();         // "id|station" -> "durch" | "sturz"
  const spiKaputt=new Map();          // "spur|station" -> "durch" | "sturz" (Hindernis liegt bzw. haengt schief)
  const spiFuehrung={id:null,ab:0,neu:null};
  const spiZielfoto={ab:0,text:""};

  function spiWunsch(){
    if(spiQa)return spiQa;
    if(spiWunschGelesen===null){
      spiWunschGelesen="iso";
      try{
        const q=new URLSearchParams(window.location.search).get("spurtAnsicht");
        const s=q||window.localStorage.getItem("olyArenaSpurtAnsicht");
        if(s==="alt")spiWunschGelesen="alt";
      }catch(err){}
    }
    return spiWunschGelesen;
  }
  function spiIsoAn(){
    return !!BA().spurt&&!bahnHatzAktiv&&!bahnHyroxAktiv&&!istRoute()&&!istHyroxHalle()&&spiWunsch()==="iso";
  }
  function spiBild(pfad){
    if(!spiBilder)spiBilder=Object.create(null);
    let im=spiBilder[pfad];
    if(!im)im=spiBilder[pfad]=engineBild(pfad);
    return im&&im.complete&&im.naturalWidth>0?im:null;
  }
  // Spuren im Bild: nur so viele, wie das Feld belegt (2 gegen 2 = vier Spuren), damit kein leeres Viertel der Bahn mitgezeichnet wird.
  const spiBahnN=()=>LAEUFER.reduce((m,u)=>Math.max(m,(u.bahn|0)+1),1);
  const spiBreite=()=>Math.max(SPI.minBreite,spiBahnN()*SPI.spur);
  const spiSpurY=(bz)=>(spiBreite()-spiBahnN()*SPI.spur)/2+(bz+0.5)*SPI.spur;
  // Weltstelle eines Laeufers. Eingelaufene rollen in ihrer Spur hinter die Linie aus (je Platz etwas weiter vorn, der Erste am weitesten).
  function spiGrundOrt(u){
    const platz=rennFertig.indexOf(u);
    const x=platz>=0?SPI.L+1.4+Math.max(0,LAEUFER.length-1-platz)*0.4:Math.max(0,Math.min(1,u.pos))*SPI.L;
    return {x,y:spiSpurY(u.bahnZ)};
  }
  // Rempler nach Wanduhr: Anlauf s.ein Sekunden (laenger bei groesserem Abstand), 1 s direkt nebeneinander, 0,8 s zurueck. Anteil 0..1.
  function spiStossAnteil(s){
    const t=(jetztMs()-s.ab)/1000;
    return t<s.ein?t/s.ein:(t<s.ein+1?1:Math.max(0,1-(t-s.ein-1)/0.8));
  }
  function spiOrt(u){
    const o=spiGrundOrt(u);
    for(const [id,s] of spiStoesse){
      if(u.id!==id&&u.id!==s.ziel)continue;
      const a=LAEUFER.find(x=>x.id===id), z=LAEUFER.find(x=>x.id===s.ziel); if(!a||!z)continue;
      const ao=spiGrundOrt(a), zo=spiGrundOrt(z), k=spiStossAnteil(s);
      const treff=ao.x<=zo.x?ao.x+(zo.x-ao.x)*0.7:ao.x-(ao.x-zo.x)*0.7;   // beide auf dieselbe Hoehe: der Taeter macht 70 % des Wegs
      if(u===z)return {x:o.x+(treff+0.15-o.x)*k, y:o.y};
      const dy=ao.y<=zo.y?-0.95:0.95;
      return {x:o.x+(treff-0.15-o.x)*k, y:o.y+(zo.y+dy-o.y)*k};
    }
    return o;
  }
  // Neue Rempler erkennt die Anzeige an den gebuchten Schwebetexten: Ziel = _laeufer, Taeter = der Gegner mit der frischesten Stoss-Pose.
  function spiRempler(){
    for(const f of floats){
      if(spiGesehen.has(f)||f._laeufer==null)continue;
      spiGesehen.add(f);
      if(!/^(getackelt|gerammt|h\u00e4lt stand|weicht aus|foul)/i.test(f.txt||""))continue;
      const z=LAEUFER.find(x=>x.id===f._laeufer); if(!z)continue;
      const zo=spiGrundOrt(z);
      const taeter=LAEUFER.filter(u=>u!==z&&u.lungeVis>0).map(u=>({u,d:Math.hypot(spiGrundOrt(u).x-zo.x,spiGrundOrt(u).y-zo.y)}))
        .sort((a,b)=>b.u.lungeVis-a.u.lungeVis||a.d-b.d)[0];
      if(taeter)spiStoesse.set(taeter.u.id,{ziel:z.id,ab:jetztMs(),ein:0.3+Math.abs(spiGrundOrt(taeter.u).x-zo.x)/10});
    }
    for(const [id,s] of spiStoesse)if((jetztMs()-s.ab)/1000>s.ein+1.9)spiStoesse.delete(id);
  }
  // Ausgang je Station aus den Zaehlern der Rechnung (nur gelesen): durchbruch bzw. gestolpert stieg -> an der zuletzt passierten Station.
  function spiAusgaenge(){
    for(const u of LAEUFER){
      const alt=spiZaehler.get(u.id)||{d:0,g:0}, d=u.durchbruch||0, g=u.gestolpert||0;
      if(d>alt.d||g>alt.g){
        let st=-1; (BA().hindernisse||[]).forEach((h,i)=>{ if(h<=u.pos+1e-6)st=i; });
        if(st>=0){ const art=g>alt.g?"sturz":"durch"; spiAusgang.set(u.id+"|"+st,art); spiKaputt.set(Math.round(u.bahnZ)+"|"+st,art); }
      }
      spiZaehler.set(u.id,{d,g});
    }
  }
  // Fuehrungswechsel und Zielfoto: nur Anzeige, aus Reihenfolge und gebuchten Zielzeiten.
  function spiEreignisse(){
    const spitze=spiRang()[0];
    if(spitze&&rennT>1.5&&!rennFertig.length){
      if(spiFuehrung.id!=null&&spiFuehrung.id!==spitze.id){ spiFuehrung.neu=spitze.id; spiFuehrung.ab=jetztMs(); }
      spiFuehrung.id=spitze.id;
    }
    const ziel=rennFertig.filter(u=>!u.raus);
    if(ziel.length>=2&&!spiZielfoto.text){
      const d=bahnRealSek(bahnZeit(ziel[1])-bahnZeit(ziel[0])), t=d.toFixed(2).replace(".",",")+" s";
      spiZielfoto.text=d<0.5?"FOTOFINISH: "+ziel[0].n+" vor "+ziel[1].n+" um "+t:ziel[0].n+" gewinnt mit "+t+" Vorsprung";
      spiZielfoto.ab=jetztMs();
    }
  }
  // Alles Gemerkte verwerfen, sobald ein neues Rennen bereitsteht.
  function spiNeu(){
    spiStoesse.clear(); spiZaehler.clear(); spiAusgang.clear(); spiKaputt.clear();
    spiFuehrung.id=null; spiFuehrung.neu=null; spiZielfoto.text="";
  }
  // Welt (Meter) -> Bild
  function spiP(x,y){ const T=spiKam.T; return [W*0.5+T*0.5*((x-y)-(spiKam.x-spiKam.y)), H*0.55+T*0.25*((x+y)-(spiKam.x+spiKam.y))]; }
  // laeuferXY-Zweig (62-09): y so, dass die Fuesse bei y+16 stehen; Effekte und Klicks landen damit auf der Iso-Figur.
  function spiXY(u){ const o=spiOrt(u), p=spiP(o.x,o.y); return {x:p[0],y:p[1]-16}; }

  // ---- Kamera: faehrt mit der Spitze mit und zieht auf, wenn das Feld auseinandergeht; wer dann noch zu weit zurueck ist, bekommt eine Randmarke ----
  function spiKameraTakt(){
    const laufend=LAEUFER.filter(u=>u.fertig==null);
    const orte=(laufend.length?laufend:LAEUFER).map(u=>spiOrt(u));
    const B=spiBreite(), fh=SPI.figHoehe, start=rennT<0.05;
    const oben=hudBandUnten()+4;
    // die Spielerkarten der App liegen links und rechts ueber der Leinwand (seitenRand): das Feld bleibt dazwischen
    const frei=Math.max(W*0.5,W-60-SEITEN_RAND_L-SEITEN_RAND_R), freiH=H-oben-SPI.unten;
    // wer weiter als bei zMin darstellbar zurueckliegt, faellt aus dem Bild (Randmarke)
    const vorn=Math.max(...orte.map(o=>o.x)), grenze=vorn-Math.max(12,(frei/SPI.zMin-1.3)*2-B-5);   // 5 m: Vorausblick und Figurenbreite
    const pkt=[];
    const punkt=(x,y,hoch)=>{ pkt.push([0.5*(x-y),0.25*(x+y)]); if(hoch)pkt.push([0.5*(x-y),0.25*(x+y)-hoch]); };
    for(const o of orte)if(o.x>=grenze)punkt(o.x,o.y,fh+0.45);
    const spitze=orte.find(o=>o.x===vorn);
    if(start){ punkt(-1.5,B+0.7,fh*1.55); punkt(-1.5,-0.7,fh*1.6); punkt(1.6,B/2); }
    else { punkt(Math.min(SPI.L+6,vorn+4),spitze.y); punkt(Math.min(SPI.L+6,vorn+4),B/2); }
    if(vorn>SPI.L-14){ punkt(SPI.L+0.5,0,fh*2.0); punkt(SPI.L+0.5,B,fh*0.5); }
    const ix=pkt.map(p=>p[0]), iy=pkt.map(p=>p[1]);
    const bx=Math.max(...ix)-Math.min(...ix)+1.3, by=Math.max(...iy)-Math.min(...iy)+0.5;
    const T=Math.max(SPI.zMin,Math.min(SPI.zMax,frei/bx,freiH/by));
    const cx=(Math.max(...ix)+Math.min(...ix))/2, cy=(Math.max(...iy)+Math.min(...iy))/2;
    const sx=(SEITEN_RAND_L+W-SEITEN_RAND_R)/2, sy=(oben+H-SPI.unten)/2;
    const mx=cx-(sx-W*0.5)/T, my=cy-(sy-H*0.55)/T;
    const zx=mx+2*my, zy=2*my-mx;
    const jetzt=jetztMs(), dt=Math.min(0.1,Math.max(0,(jetzt-spiKam.zeit)/1000));
    if(!spiKam.T||rennT<spiKam.rennT-0.5){ spiKam.x=zx; spiKam.y=zy; spiKam.T=T; }
    else { const k=1-Math.exp(-dt/0.7); spiKam.x+=(zx-spiKam.x)*k; spiKam.y+=(zy-spiKam.y)*k; spiKam.T+=(T-spiKam.T)*k; }
    spiKam.zeit=jetzt; spiKam.rennT=rennT;
  }
  // ---- Boden: je Bild gemalt (Rasen bis zum Rand, Bahn, Linien, Metermarken, Schatten der Hindernisse) ----
  function spiSicht(){
    const ecken=[[0,0],[W,0],[0,H],[W,H]].map(([sx,sy])=>{
      const a=spiKam.x-spiKam.y+(sx-W*0.5)/(0.5*spiKam.T), b=spiKam.x+spiKam.y+(sy-H*0.55)/(0.25*spiKam.T);
      return [(a+b)/2,(b-a)/2]; });
    return { xa:Math.min(...ecken.map(e=>e[0]))-4, xb:Math.max(...ecken.map(e=>e[0]))+4,
      ya:Math.min(...ecken.map(e=>e[1]))-4, yb:Math.max(...ecken.map(e=>e[1]))+4 };
  }
  const spiMuster=Object.create(null);
  function spiFuell(name,meter,ersatz){
    const im=spiBild(SPI_DEKO[name]); if(!im)return ersatz;
    let p=spiMuster[name];
    if(!p){ p=spiMuster[name]=ctx.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale(meter/im.naturalWidth,meter/im.naturalHeight)); }
    return p;
  }
  function spiBodenZeichnen(v){
    const T=spiKam.T, B=spiBreite(), o=spiP(0,0);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#2a5f27"; ctx.fillRect(0,0,W,H);
    ctx.transform(T*0.5,T*0.25,-T*0.5,T*0.25,o[0],o[1]);
    const flaeche=(x0,y0,x1,y1,f)=>{ if(x1<v.xa||x0>v.xb||x1<=x0)return; ctx.fillStyle=f; ctx.fillRect(x0,y0,x1-x0,y1-y0); };
    flaeche(v.xa,v.ya,v.xb,v.yb,spiFuell("rasen",1.6,"#2f6b2c"));
    flaeche(v.xa,v.ya,v.xb,v.yb,"rgba(6,20,10,.3)");
    const x0=Math.max(-4,v.xa), x1=Math.min(SPI.L+8,v.xb);
    flaeche(x0,-0.45,x1,B+0.45,spiFuell("bahn",2,"#b8874a"));
    flaeche(x0,-0.45,x1,B+0.45,"rgba(70,34,10,.16)");
    for(let i=1;i<spiBahnN();i++){ const y=spiSpurY(i-0.5); flaeche(x0,y-0.025,x1,y+0.025,"rgba(255,246,222,.3)"); }
    for(const y of [-0.45,B+0.31])flaeche(x0,y,x1,y+0.14,"#efe6d2");
    // Zehnermarken quer ueber die Bahn
    for(let m=10;m<SPI.L;m+=10)flaeche(m-0.04,-0.3,m+0.04,B+0.3,"rgba(255,246,222,.45)");
    // Start: weisse Linie. Ziel: Schachbrett.
    flaeche(0.45,-0.35,0.66,B+0.35,"#f4f1e6");
    for(let i=0,y=-0.35;y<B+0.35;i++,y+=0.45)for(let j=0;j<3;j++)
      flaeche(SPI.L+0.3+j*0.4,y,SPI.L+0.7+j*0.4,Math.min(B+0.35,y+0.45),(i+j)%2?"#f4f1e6":"#17171c");
    // Stationen: Wassergraben im Boden, unter jedem Hindernis ein Schatten und zwei Standfuesse
    (BA().hindernisse||[]).forEach((h,i)=>{
      const x=h*SPI.L+SPI.hinter, art=(BA().hindernisBilder||[])[i];
      if(x+2<v.xa||x-2>v.xb)return;
      if(art==="wasser"){ flaeche(x-0.9,-0.1,x+0.9,B+0.1,"#3a2c1e"); flaeche(x-0.7,0.05,x+0.7,B-0.05,spiFuell("wasser",1.4,"#2b6fa8")); return; }
      for(let b=0;b<spiBahnN();b++){
        const ym=spiSpurY(b), r=SPI.spur*0.36;
        flaeche(x-0.12,ym-r-0.04,x+0.55,ym+r+0.04,"rgba(30,16,4,.36)");
        for(const y of [ym-r,ym+r])flaeche(x-0.22,y-0.07,x+0.22,y+0.07,"#2a1c10");
      }
    });
    ctx.restore();
  }
  // ---- Kulisse auf der abgewandten Seite: niedrige Bande, dahinter lockere Zuschauer direkt an der Bahn, dahinter Baeume; vorn ein niedriger Zaun ----
  function spiStell(name,x,y,breiteM,hoch){
    const im=spiBild(SPI_DEKO[name]); if(!im)return;
    const p=spiP(x,y), bw=spiKam.T*breiteM, bh=bw*im.naturalHeight/im.naturalWidth;
    if(p[0]<-bw||p[0]>W+bw||p[1]<-20||p[1]>H+bh+40)return;
    ctx.drawImage(im,Math.round(p[0]-bw/2),Math.round(p[1]-bh*(hoch||0.92)),Math.round(bw),Math.round(bh));
  }
  function spiKulisse(v){
    const B=spiBreite();
    ctx.save(); ctx.imageSmoothingEnabled=false;
    const xa=Math.floor(Math.max(-8,v.xa-4)), xb=Math.min(SPI.L+12,v.xb+4);
    for(let k=Math.floor(xa/2.6);k*2.6<xb;k++)for(const [y,hoehe] of [[-6.6,0],[-8.8,1]]){
      const z=kernHash(k,hoehe,31); if(z<0.3)continue;
      spiStell("baum"+(z<0.65?0:1),k*2.6+z+hoehe,y-z,0.95+z*0.35);
    }
    // Stehplatz-Streifen unter den Zuschauern, damit sie nicht im Rasen schweben
    const s0=Math.max(-6,xa), s1=Math.min(SPI.L+10,xb);
    if(s1>s0)for(const [ya,yb,f] of [[-3.9,-2.45,"#565c6a"],[-2.45,-0.75,"#6b7280"]]){
      const q=[spiP(s0,ya),spiP(s1,ya),spiP(s1,yb),spiP(s0,yb)];
      ctx.fillStyle=f; ctx.beginPath(); q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#2c313c"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(q[3][0],q[3][1]); ctx.lineTo(q[2][0],q[2][1]); ctx.stroke(); }
    for(const [y,reihe] of [[-3.1,1],[-1.8,0]])for(let k=Math.floor(xa/1.9);k*1.9<xb;k++){
      const z=kernHash(k,reihe,23); if(z<0.45||Math.floor(k/6)%3===2)continue;
      spiStell("pub"+(z<0.65?0:(z<0.85?1:2)),k*1.9+reihe*0.9,y,1.15,0.86);
    }
    // Bande zwischen Bahn und Zuschauern
    const b0=Math.max(-4,xa), b1=Math.min(SPI.L+8,xb), hb=spiKam.T*0.2;
    if(b1>b0){ const a=spiP(b0,-0.75), e=spiP(b1,-0.75);
      ctx.fillStyle="#232a38"; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(e[0],e[1]); ctx.lineTo(e[0],e[1]-hb); ctx.lineTo(a[0],a[1]-hb); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#f0c35a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hb); ctx.lineTo(e[0],e[1]-hb); ctx.stroke(); }
    for(let k=Math.floor(xa);k<xb;k++)spiStell("zaun",k,B+1.7,0.6,0.85);
    for(let k=Math.floor(xa/3);k*3<xb;k++){ const z=kernHash(k,7,31); if(z>0.5)spiStell("baum"+(z<0.75?0:1),k*3+z,B+6+z*2,0.95+z*0.35); }
    ctx.restore();
  }
  // ---- Ein flaches Ding (Huerde, Wand, Seil, Bogen) als senkrechte Flaeche QUER zur Bahn: unten von (x,y1) nach (x,y0), Hoehe in Bildpunkten ----
  function spiQuer(im,s,x,y0,y1,hoehePx,hebePx){
    const l=spiP(x,y1), r=spiP(x,y0), sx=s?s[0]:0, sy=s?s[1]:0, sw=s?s[2]:im.naturalWidth, sh=s?s[3]:im.naturalHeight;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.transform((r[0]-l[0])/sw,(r[1]-l[1])/sw,0,hoehePx/sh,l[0],l[1]-hoehePx-(hebePx||0));
    ctx.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
    ctx.restore();
  }
  // liegendes (umgerissen) bzw. schief haengendes (gestuerzt) Hindernis
  function spiHindernisKaputt(im,e,x,ym,art,fh){
    const r=SPI.spur*0.36, sx=e.s[0], sy=e.s[1], sw=e.s[2], sh=e.s[3];
    ctx.save(); ctx.imageSmoothingEnabled=false;
    let o,ru,un;
    if(art==="durch"){ o=spiP(x+0.9,ym+r); ru=spiP(x+0.9,ym-r); un=spiP(x+0.15,ym+r); }
    else { const t=spiP(x+0.55,ym+r), t2=spiP(x+0.55,ym-r); o=[t[0],t[1]-e.h*fh*0.55]; ru=[t2[0],t2[1]-e.h*fh*0.55]; un=spiP(x,ym+r); }
    ctx.transform((ru[0]-o[0])/sw,(ru[1]-o[1])/sw,(un[0]-o[0])/sh,(un[1]-o[1])/sh,o[0],o[1]);
    ctx.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
    ctx.restore();
    if(art==="durch")for(let k=0;k<5;k++){ const z=kernHash(k,Math.round(x*3),Math.round(ym*7)), p=spiP(x+0.3+z*1.1,ym+(k/4-0.5)*r*2.2);
      ctx.fillStyle=k%2?"#7a5230":"#c9a06a"; ctx.fillRect(Math.round(p[0]),Math.round(p[1]-z*6),4,3); }
  }
  function spiStationen(v){
    const liste=[], arten=BA().hindernisBilder||[], fh=SPI.figHoehe*spiKam.T;
    (BA().hindernisse||[]).forEach((h,i)=>{
      const e=SPI_BILDER[arten[i]]; if(!e||!e.d)return;
      const x=h*SPI.L+SPI.hinter;   // knapp hinter der Pruefstelle: der Laeufer steht am Hindernis, nicht darin
      if(x+3<v.xa||x-3>v.xb)return;
      const im=spiBild(e.d); if(!im)return;
      for(let b=0;b<spiBahnN();b++){
        const ym=spiSpurY(b), kaputt=spiKaputt.get(b+"|"+i), r=SPI.spur*0.36;
        liste.push({t:x+ym+(kaputt==="durch"?0.4:0), zeichne:()=>{
          if(e.hebe)for(const y of [ym+r,ym-r]){ const p=spiP(x,y), hp=(e.hebe+e.h*0.7)*fh*(kaputt?0.55:1);
            ctx.fillStyle="#2a1c10"; ctx.fillRect(Math.round(p[0]-3),Math.round(p[1]-hp),5,Math.round(hp));
            ctx.fillStyle="#8a6238"; ctx.fillRect(Math.round(p[0]-1),Math.round(p[1]-hp),2,Math.round(hp)); }
          if(kaputt)spiHindernisKaputt(im,e,x,ym,kaputt,fh);
          else spiQuer(im,e.s,x,ym-r,ym+r,e.h*fh,(e.hebe||0)*fh);
        }});
      }
    });
    return liste;
  }
  // ---- Start- und Zieltor wie beim Zeitfahren: zwei Pfosten, Banner mit lesbarer Schrift entlang der Torachse ----
  function spiTor(x,text,kariert){
    const B=spiBreite(), fh=SPI.figHoehe*spiKam.T, l=spiP(x,B+0.7), r=spiP(x,-0.7), hh=fh*(kariert?1.7:1.5), band=fh*0.5;
    const pfosten=(p)=>{ ctx.fillStyle="#171a21"; ctx.fillRect(Math.round(p[0]-5),Math.round(p[1]-hh-3),10,Math.round(hh+3));
      ctx.fillStyle="#cfd6e2"; ctx.fillRect(Math.round(p[0]-3),Math.round(p[1]-hh),5,Math.round(hh));
      ctx.fillStyle="#f0c35a"; ctx.fillRect(Math.round(p[0]-6),Math.round(p[1]-hh-9),12,7); };
    const banner=()=>{
      const poly=(a,b,f)=>{ ctx.fillStyle=f; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hh); ctx.lineTo(b[0],b[1]-hh); ctx.lineTo(b[0],b[1]-hh+band); ctx.lineTo(a[0],a[1]-hh+band); ctx.closePath(); ctx.fill(); };
      const zw=(k)=>[l[0]+(r[0]-l[0])*k,l[1]+(r[1]-l[1])*k];
      poly(l,r,kariert?"#f4f1e6":"#d9534f");
      if(kariert){ const n=18; for(let q=0;q<n;q++){ const a=zw(q/n), b=zw((q+1)/n), h2=band/2, o=q%2?0:h2;
        ctx.fillStyle="#17171c"; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hh+o); ctx.lineTo(b[0],b[1]-hh+o); ctx.lineTo(b[0],b[1]-hh+o+h2); ctx.lineTo(a[0],a[1]-hh+o+h2); ctx.closePath(); ctx.fill(); } }
      const m=zw(0.5), w=Math.atan2(r[1]-l[1],r[0]-l[0]), px=Math.max(13,Math.round(band*0.72));
      ctx.save(); ctx.translate(m[0],m[1]-hh+band/2); ctx.rotate(w);
      setzeFont(ctx,"800 "+px+"px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textAlign="center"; ctx.textBaseline="middle";
      const tw=ctx.measureText(text).width+18;
      ctx.fillStyle=kariert?"#14161c":"#8f2723"; ctx.fillRect(-tw/2,-px*0.62,tw,px*1.24);
      ctx.fillStyle="#fff"; ctx.fillText(text,0,1);
      ctx.restore();
    };
    return {pfostenFern:()=>pfosten(r), vorn:()=>{ pfosten(l); banner(); }};
  }
  // ---- Was die Figur an ihrem Hindernis tut: {hub (Figurhoehen), duck 0..1} aus dem Abstand zum Hindernis, nur bei sauberem Durchgang ----
  function spiPose(u,o){
    let pose={hub:0,duck:0,art:null};
    (BA().hindernisse||[]).forEach((h,i)=>{
      const e=SPI_BILDER[(BA().hindernisBilder||[])[i]]; if(!e)return;
      const d=o.x-(h*SPI.L+SPI.hinter);
      if(Math.abs(d)>=e.weite||spiAusgang.has(u.id+"|"+i)||u.stolper>0)return;
      const t=(d+e.weite)/(2*e.weite), b=Math.sin(Math.PI*t);
      if(e.tat==="ducken")pose={hub:0,duck:Math.min(1,b*1.7),art:e.tat};
      else pose={hub:e.hub*(e.tat==="klettern"?Math.min(1,b*1.35):b),duck:0,art:e.tat};
    });
    return pose;
  }
  // ---- Ein Laeufer auf der Bahn: Fuesse auf seiner Weltstelle, Blick in Laufrichtung (im Bild Suedost) ----
  function spiLaeufer(u){
    const o=spiOrt(u), p=spiP(o.x,o.y), sk=spiKam.T*SPI.figJeT, farbe=bahnSeitenFarbe(u.seite), pose=spiPose(u,o);
    const laeuft=rennT>0&&(u.v||0)>1&&u.stolper<=0&&u.fertig==null;
    const hub=pose.hub*SPI.figHoehe*spiKam.T;
    ctx.save();
    // Staubfahne hinter dem Laeufer (Tempo sichtbar), aus der Schrittzahl, ohne Zufall
    if(laeuft&&!hub)for(let i=0;i<3;i++){
      const f=((u.vizSchritt||0)*2+i/3)%1, q=spiP(o.x-0.35-f*1.3,o.y+(i-1)*0.14);
      ctx.fillStyle="rgba(236,214,170,"+(0.5*(1-f)).toFixed(3)+")"; ctx.beginPath(); ctx.arc(q[0],q[1]-spiKam.T*(0.04+f*0.12),spiKam.T*(0.05+f*0.1),0,6.283); ctx.fill();
    }
    const schrumpf=1-0.35*Math.min(1,pose.hub);
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.3*schrumpf,spiKam.T*0.15*schrumpf,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.31,spiKam.T*0.155,0,0,6.283); ctx.stroke();
    ctx.translate(p[0],p[1]-hub);
    if(pose.art==="sprung")ctx.rotate(0.14*Math.min(1,pose.hub*2));
    ctx.scale(sk*(1+0.12*pose.duck),sk*(1-0.42*pose.duck));
    zeichneSprite(ctx,{n:u.n,id:u.id,side:u.seite,vx:laeuft?3.6:0,vy:laeuft?1.8:0,vizBlick:3,vizBlick8:1,
      vizAniPhase:laeuft?u.vizSchritt:undefined, lunge:u.lungeVis>0?0.15:0, down:u.stolper>0, vizSturz:u.stolper>0,
      hp:1,max:1,groesse:Math.max(SPI.gMin,Math.min(SPI.gMax,u.groesse||SPI.gMax))},0,-16);
    ctx.restore();
    // Spritzer beim Sturz in den Wassergraben
    if(u.stolper>0&&(BA().hindernisse||[]).some((h,i)=>(BA().hindernisBilder||[])[i]==="wasser"&&Math.abs(o.x-(h*SPI.L+SPI.hinter))<1.4))
      for(let k=0;k<12;k++){ const f=(jetztMs()/520+k/12)%1, a=k*0.53; ctx.fillStyle="rgba(190,230,255,"+(1-f).toFixed(2)+")";
        ctx.fillRect(Math.round(p[0]+Math.cos(a)*f*spiKam.T*0.8),Math.round(p[1]-Math.sin(Math.PI*f)*spiKam.T*(0.4+0.4*kernHash(k,3,5))),4,4); }
  }
  // ---- Schilder: Rang und Kuerzel in Teamfarbe, darunter die Puste; gestapelt, damit sich nichts deckt ----
  function spiPille(text,x,y,o){
    setzeFont(ctx,"700 "+(o.px||12)+"px 'Barlow Condensed','Arial Narrow',sans-serif");
    const w=ctx.measureText(text).width+9, h=(o.px||12)+5;
    ctx.fillStyle=o.bg||"rgba(8,11,17,.9)"; ctx.fillRect(Math.round(x-w/2),Math.round(y-h/2),Math.ceil(w),h);
    ctx.strokeStyle=o.rand||"rgba(244,230,196,.35)"; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(x-w/2)+0.5,Math.round(y-h/2)+0.5,Math.ceil(w),h);
    ctx.fillStyle=o.col||"#eef2f8"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y+1);
    return [w,h];
  }
  function spiRang(){
    return [...LAEUFER].sort((a,b)=>{ const pa=rennFertig.indexOf(a), pb=rennFertig.indexOf(b);
      if(pa>=0||pb>=0)return pa<0?1:(pb<0?-1:pa-pb); return b.pos-a.pos||a.id-b.id; });
  }
  function spiSchilder(){
    const rang=spiRang(), los=rennT>0.3, gelegt=[];
    const hoch=SPI.figHoehe*spiKam.T*0.98;
    // hinten zuerst legen, damit die Schilder von vorn nach oben ausweichen
    const reihe=[...LAEUFER].map(u=>{ const o=spiOrt(u), p=spiP(o.x,o.y); return {u,x:p[0],y:p[1]-hoch-spiPose(u,o).hub*SPI.figHoehe*spiKam.T}; }).filter(s=>s.x>=SEITEN_RAND_L+8&&s.x<=W-SEITEN_RAND_R-8).sort((a,b)=>b.y-a.y||a.u.id-b.u.id);
    for(const s of reihe){
      const u=s.u, platz=rang.indexOf(u), fuehrt=los&&platz===0;
      const zurueck=los&&platz>0&&platz<3&&u.fertig==null&&!rennFertig.length?Math.max(0,spiGrundOrt(rang[0]).x-spiGrundOrt(u).x):null;
      const text=(los?(platz+1)+" ":"")+kernKuerzel(u)+(zurueck!=null?"  -"+zurueck.toFixed(1).replace(".",",")+" m":"");
      setzeFont(ctx,"700 12px 'Barlow Condensed','Arial Narrow',sans-serif");
      const w=ctx.measureText(text).width+11, h=23; let y=s.y;
      for(let v=0;v<12;v++){ const hit=gelegt.find(g=>Math.abs(g.x-s.x)<(g.w+w)/2&&Math.abs(g.y-y)<h); if(!hit)break; y=hit.y-h; }
      y=Math.max(y,hudBandUnten()+10);
      gelegt.push({x:s.x,y,w});
      spiPille(text,s.x,y,{rand:bahnSeitenFarbe(u.seite),bg:fuehrt?"#f0c35a":undefined,col:fuehrt?"#1a1206":undefined});
      if(fuehrt&&spiFuehrung.neu===u.id&&jetztMs()-spiFuehrung.ab<2600){ const yn=Math.max(hudBandUnten()+10,y-22); gelegt.push({x:s.x,y:yn,w:90}); spiPille("NEUE F\u00dcHRUNG",s.x,yn,{px:13,bg:"#d9534f",col:"#fff"}); }
      const a=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      ctx.fillStyle="rgba(8,10,14,.7)"; ctx.fillRect(Math.round(s.x-w/2),Math.round(y+10),Math.ceil(w),4);
      ctx.fillStyle=u.leer?"#ff6058":(a<0.3?"#f3b54a":"#62d394"); ctx.fillRect(Math.round(s.x-w/2),Math.round(y+10),Math.ceil(w*a),4);
    }
  }
  function spiStationsSchilder(){
    const namen=BA().hindernisNamen||[];
    (BA().hindernisse||[]).forEach((h,i)=>{
      if(!namen[i])return;
      const p=spiP(h*SPI.L+SPI.hinter,spiBreite()+1.0);
      if(p[0]<-40||p[0]>W+40||p[1]<-10||p[1]>H+10)return;
      spiPille(namen[i],p[0],p[1],{px:11,col:"#f4e6c4"});
    });
  }
  // Zehnerschilder am vorderen Rand, Randmarken fuer Abgehaengte, Schwebetexte der Rempler ueber der Figur
  function spiMarken(){
    for(let m=20;m<SPI.L;m+=20){
      const p=spiP(m,spiBreite()+0.9);
      if(p[0]<SEITEN_RAND_L+20||p[0]>W-SEITEN_RAND_R-20||p[1]<hudBandUnten()+12||p[1]>H-8||(BA().hindernisse||[]).some(h=>Math.abs(h*SPI.L+SPI.hinter-m)<3))continue;
      spiPille(m+" m",p[0],p[1],{px:11,col:"#d9e2ee"});
    }
    const rang=spiRang(), spitze=rang.length?spiOrt(rang[0]).x:0;
    let n=0;
    for(const u of rang){
      const o=spiOrt(u), p=spiP(o.x,o.y);
      if(p[0]>=SEITEN_RAND_L+8&&p[1]>=hudBandUnten()+20&&p[0]<=W-SEITEN_RAND_R-8)continue;   // unter den Spielerkarten = nicht zu sehen
      spiPille((rang.indexOf(u)+1)+" "+kernKuerzel(u)+"  "+Math.max(1,Math.round(spitze-o.x))+" m zur\u00fcck",SEITEN_RAND_L+70,H-18-(n++)*20,{rand:bahnSeitenFarbe(u.seite)});
    }
  }
  function spiSchwebe(){
    for(const f of floats){
      if(f._laeufer==null||!/^(getackelt|gerammt|h\u00e4lt stand|weicht aus|foul|eingebrochen|stolpert)/i.test(f.txt||"")||f.life<0.45)continue;
      const u=LAEUFER.find(x=>x.id===f._laeufer); if(!u)continue;
      const o=spiOrt(u), p=spiP(o.x,o.y);
      ctx.globalAlpha=Math.max(0,Math.min(1,f.life));
      spiPille(f.txt,p[0]+spiKam.T*1.1,p[1]-spiKam.T*(0.6+(1-f.life)*0.25),{px:f.crit?15:13,col:f.crit?"#ff8a7a":"#f4e6c4"});
      ctx.globalAlpha=1;
    }
  }
  // ---- Zieleinlauf: Reihenfolge mit Abstand in Sekunden (gebuchte Zeiten) und kurzer Zielfoto-Satz ----
  function spiZielTafel(){
    const ziel=rennFertig.filter(u=>!u.raus); if(!ziel.length)return;
    const erster=bahnZeit(ziel[0]), bw=196, zh=19, x=W-SEITEN_RAND_R-bw-12, y=hudBandUnten()+10;
    ctx.fillStyle="rgba(10,13,20,.93)"; ctx.fillRect(x,y,bw,26+ziel.length*zh);
    ctx.fillStyle="#f0c35a"; ctx.fillRect(x,y,bw,3);
    setzeFont(ctx,"800 14px 'Barlow Condensed','Arial Narrow',sans-serif"); ctx.textBaseline="middle";
    ctx.textAlign="left"; ctx.fillText("REIHENFOLGE IM ZIEL",x+10,y+15);
    ziel.forEach((u,i)=>{
      const yz=y+33+i*zh;
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(x+8,yz-7,4,14);
      ctx.textAlign="left"; ctx.fillStyle="#eef2f8"; ctx.fillText((i+1)+".  "+u.n.slice(0,16),x+18,yz);
      ctx.textAlign="right"; ctx.fillStyle=i?"#9aa7ba":"#f0c35a";
      ctx.fillText(i?"+"+bahnRealSek(bahnZeit(u)-erster).toFixed(2).replace(".",",")+" s":fmtZielzeit(erster),x+bw-8,yz);
    });
    if(spiZielfoto.text&&jetztMs()-spiZielfoto.ab<4500)
      spiPille(spiZielfoto.text,(SEITEN_RAND_L+W-SEITEN_RAND_R)/2,H-34,{px:19,bg:"#f0c35a",col:"#1a1206"});
  }
  // Was die Ansicht gerade zeigt (nur lesen): Aktionen je Laeufer, laufende Rempler mit Abstand im Bild, Fuehrung, Ziel.
  function spiStand(){
    return { rennT, fertig:rennFertig.length,
      aktionen:LAEUFER.map(u=>{ const o=spiOrt(u), p=spiPose(u,o); const q=spiP(o.x,o.y); return {n:u.n,x:+o.x.toFixed(2),y:+o.y.toFixed(2),bild:[Math.round(q[0]),Math.round(q[1])],tat:p.art,sturz:u.stolper>0}; }).filter(a=>a.tat||a.sturz),
      rempler:[...spiStoesse].map(([id,s])=>{ const a=LAEUFER.find(u=>u.id===id), z=LAEUFER.find(u=>u.id===s.ziel); if(!a||!z)return null;
        const ao=spiOrt(a), zo=spiOrt(z); return {taeter:a.n,ziel:z.n,abstandM:+Math.hypot(ao.x-zo.x,ao.y-zo.y).toFixed(2),anteil:+spiStossAnteil(s).toFixed(2)}; }).filter(Boolean),
      fuehrung:spiFuehrung.neu!=null&&jetztMs()-spiFuehrung.ab<2600, zielfoto:spiZielfoto.text };
  }
  function spiZeichnen(){
    if(rennT<=0)spiNeu();
    spiRempler();
    spiAusgaenge();
    spiEreignisse();
    spiKameraTakt();
    const v=spiSicht();
    spiBodenZeichnen(v);
    spiKulisse(v);
    const B=spiBreite();
    const dinge=spiStationen(v);
    for(const u of LAEUFER){ const o=spiOrt(u); dinge.push({t:o.x+o.y,zeichne:()=>spiLaeufer(u)}); }
    // Start- und Zieltor quer ueber die Bahn (Start hinter dem Feld)
    const start=spiTor(-1.5,"START",false), ziel=spiTor(SPI.L+0.3,"ZIEL",true);
    dinge.push({t:-1e3,zeichne:()=>{ start.pfostenFern(); start.vorn(); }});
    dinge.push({t:SPI.L-0.4,zeichne:ziel.pfostenFern});
    dinge.push({t:SPI.L+0.3+B+0.7,zeichne:ziel.vorn});
    dinge.sort((a,b)=>a.t-b.t);
    for(const d of dinge)d.zeichne();
    spiStationsSchilder();
    spiMarken();
    spiSchilder();
    zeichneEffekte(1/60);
    spiSchwebe();
    spiZielTafel();
    ctx.globalAlpha=1;
  }
  // </hash-aus>
