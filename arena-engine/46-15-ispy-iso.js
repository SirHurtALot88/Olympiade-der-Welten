  // <hash-aus> I-SPY ISO (23.12.): isometrische Halle fuer die Schatzsuche. Nur Anzeige: liest, was stepSchatzsuche()/stepBuehne() schon
  // geschrieben bzw. enthuellt haben (u.vizIspy*, u.runden, u.aktuell), kein rr(), kein neues Feld an Teilnehmern (nur WeakMaps).
  // Rechnung, Wertung, Ticker und Toene bleiben die alten. Standard ist die NEUE Halle; zurueck: ?ispyiso=0 oder localStorage
  // "olyIspyIso"="0" (Sonde ispyIsoBild("alt")).
  //
  // WAS GEZEIGT WIRD: gemalter Boden in Iso-Projektion (aus der Kulisse des Spiels), zwei Rueckwaende, je Fundort zwei Faecher (links
  // Heim, rechts Gast) mit Moebel, Zustand, Sternen und Fortschrittsbalken, die echten Figuren mit Blick in Laufrichtung, je Team ein
  // Beweistisch. SCHUBSEN nur, wenn beide Figuren im Bild nebeneinander stehen: wer zuerst am Fundort ist, wartet auf den Gegner aus der
  // Rechnung (r.schubs.gegner, gleicher Fundort, gleicher Zug), dann laeuft der Angreifer zu ihm hin.
  let ispyIsoWunsch=null;                                               // "iso" | "alt" | null (= Schalter aus Adresse bzw. localStorage)
  function ispyIsoAktiv(){
    if(disc!=="i-spy"||!istBuehne(disc))return false;
    if(ispyIsoWunsch)return ispyIsoWunsch==="iso";
    try{
      const q=typeof location!=="undefined"&&/[?&]ispyiso=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyIspyIso")==="0");
    }catch(e){ return true; }
  }

  // ---------------- Bilder ----------------
  const ISI_NAMEN=["schreibtisch","schreibtisch_durchsucht","aktenschrank","aktenschrank_auf","zeugenstuhl","truhe","tresor_offen","tor",
    "tor_riss","tor_offen","ablagetisch","saeule","statue","regalblock","fackel","paravent","fasswand","zettel",
    "wand_gitter_l","wand_gitter_r","wand_gewoelbe_l","wand_gewoelbe_r","wand_sternwarte_l","wand_sternwarte_r","wand_zeughaus_l","wand_zeughaus_r",
    ...["horror","aztec","museum","lostplace","ruinengarten"].flatMap(r=>["truhe","truhe_offen","schreibtisch","schreibtisch_durchsucht","schrank","schrank_auf","stuhl","tor","tor_riss","tor_offen"].map(n=>r+"_"+n))];
  const isi={bilder:Object.create(null),anim:Object.create(null),gestartet:false,bake:new Map(),erster:null,fig:new WeakMap(),stoss:new Map(),reg:null,orte:new Map(),fok:null,warte:[],gesehen:new Set(),cam:null,block:0};
  function isiBilderStart(){
    if(isi.gestartet)return; isi.gestartet=true;
    for(const n of ISI_NAMEN){
      const im=engineBild("../sprites/arena/ispy/"+n+".png"); isi.bilder[n]=im;
      const fertig=()=>{ isi.bake.clear(); try{ if(!running&&ispyIsoAktiv())draw(); }catch(e){} };
      if(!(im.complete&&im.naturalWidth>0)){ im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  // Bewegte Deko (30.12.): Bildstreifen aus sprites/arena/anim/ (ein Feld je Bild). Ein Feld ist `w` breit. Reine Anzeige.
  const ISI_ANIM=Object.freeze({fackel:{w:48,n:9},siegel:{w:96,n:9},kristall:{w:80,n:9},mimic:{w:96,n:14}});
  // Das Mittelstueck (Siegel, Kristall) steht hinten in der Mitte: unter der Kopfanzeige, vor den Fundorten, nie beim Antreten der Teams.
  const ISI_MITTE=Object.freeze({y:180,s:Object.freeze({siegel:0.55,kristall:0.7})});
  const isiDekoPlaetze=()=>[[34,0.95],[118,0.82],[W-118,0.82],[W-34,0.95]];   // W gibt es erst beim Zeichnen
  function isiAnimBild(n){
    let im=isi.anim[n];
    if(!im){ im=isi.anim[n]=engineBild("../sprites/arena/anim/"+n+".png"); im.addEventListener("load",()=>{ try{ if(!running&&ispyIsoAktiv())draw(); }catch(e){} }); }
    return (im.complete&&im.naturalWidth>0)?im:null;
  }
  // Die bewegten Stuecke liegen ueber der gebackenen Halle (dort steht nur ihr Schatten), an denselben Randplaetzen.
  function isiDekoBewegt(h){
    const takt=Math.floor(isiUhr()*16);
    const stueck=(name,x,y,s,vers)=>{
      const a=ISI_ANIM[name], im=a&&isiAnimBild(name); if(!im)return;
      const w=a.w*s, hh=im.naturalHeight*s;
      ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,((takt+vers)%a.n)*a.w,0,a.w,im.naturalHeight,x-w/2,y-hh+3,w,hh); ctx.restore();
    };
    isiDekoPlaetze().forEach(([x,s],i)=>stueck(h.deko[i],x,isiWandY(x)+14,s*0.9,i*3));
    if(h.mitte)stueck(h.mitte,ISI.MX,ISI_MITTE.y,ISI_MITTE.s[h.mitte],0);
  }
  const isiBild=(n)=>{ const im=isi.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // ---------------- Halle je Kulisse: Bodenausschnitt, Waende, Randschmuck ----------------
  // `boden`: aus welcher Kulisse und welchem Ausschnitt die Bodenkachel stammt (reine Bodenflaeche, ohne Waende und Moebel).
  // Museum (Schachbrett) und Lagerhalle (Fliesenraster) nehmen einen gemalten Boden ohne Raster, nur umgefaerbt ("kein Gitter").
  const ISI_HALLE=Object.freeze({
    archiv:      {boden:["archiv",180,336,880,128],     ton:"rgba(30,16,10,.34)",  wand:"zeughaus",  deko:["regalblock","statue","fackel","regalblock"]},
    aztec:       {boden:["aztec",200,150,840,270],      ton:"rgba(14,18,8,.34)",   wand:"gewoelbe",  deko:["saeule","statue","fackel","saeule"]},
    horror:      {boden:["horror",190,150,860,260],     ton:"rgba(6,12,20,.22)",   wand:"gitter",    deko:["fackel","fasswand","saeule","fackel"]},
    lostplace:   {boden:["horror",190,150,860,260],     ton:"rgba(62,58,30,.28)",  wand:"gitter",    deko:["fasswand","paravent","fackel","fasswand"], mitte:"siegel"},
    museum:      {boden:["archiv",180,336,880,128],     ton:"rgba(28,52,96,.52)",  wand:"sternwarte",deko:["statue","saeule","paravent","statue"], mitte:"kristall"},
    ruinengarten:{boden:["ruinengarten",270,160,680,250],ton:"rgba(20,24,6,.22)",  wand:"gewoelbe",  deko:["saeule","statue","saeule","fasswand"], mitte:"kristall"},
  });
  const ISI=Object.freeze({MX:620,APEX:-62,S:0.74,WS:1.2,CLASH:1.0,FIG:1.14});
  const isiThema=()=>{ const id=kulisseAktiv&&kulisseAktiv.disc===disc?kulisseAktiv.id:"archiv"; return ISI_HALLE[id]?id:"archiv"; };
  // Fusspunkt der Rueckwand bei Bildschirm-x (zwei Iso-Kanten, die oben in der Mitte zusammenlaufen).
  const isiWandY=(x)=>ISI.APEX+Math.abs(x-ISI.MX)*0.5;
  function isiBodenKachel(h){
    const [kid,sx,sy,sw,sh]=h.boden;
    const liste=KULISSEN[disc], k=Array.isArray(liste)&&liste.find(v=>v.id===kid);
    if(!k)return null;
    let im=kulisseBilder[k.bild];
    if(!im){ im=new Image(); im.onload=()=>{ isi.bake.clear(); try{ if(!running&&ispyIsoAktiv())draw(); }catch(e){} }; im.src=k.bild; kulisseBilder[k.bild]=im; }
    if(!(im.complete&&im.naturalWidth>0))return null;
    // Gespiegelt 2 x 2, damit die Kachel ohne sichtbare Naht wiederholt.
    const c=document.createElement("canvas"); c.width=sw*2; c.height=sh*2;
    const g=c.getContext("2d");
    for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){ g.save(); g.translate(fx?sw*2:0,fy?sh*2:0); g.scale(fx?-1:1,fy?-1:1); g.drawImage(im,sx,sy,sw,sh,0,0,sw,sh); g.restore(); }
    return c;
  }
  // Boden, Waende und Randschmuck in eine Zwischenflaeche (je Halle einmal, neu sobald ein Bild ankommt).
  function isiHintergrund(id){
    const da=isi.bake.get(id); if(da)return da;
    const h=ISI_HALLE[id];
    const c=document.createElement("canvas"); c.width=W; c.height=H;
    const g=c.getContext("2d");
    g.fillStyle="#07080d"; g.fillRect(0,0,W,H);
    const boden=(()=>{ g.save(); g.beginPath(); g.moveTo(0,isiWandY(0)); g.lineTo(ISI.MX,ISI.APEX); g.lineTo(W,isiWandY(W)); g.lineTo(W,H); g.lineTo(0,H); g.closePath(); g.clip();
      const kachel=isiBodenKachel(h);
      if(kachel){ const s=ISI.S; g.setTransform(s,s*0.5,-s,s*0.5,ISI.MX,ISI.APEX); g.fillStyle=g.createPattern(kachel,"repeat"); g.fillRect(-2400,-2400,4800,4800); g.setTransform(1,0,0,1,0,0); }
      else { g.fillStyle="#3b3128"; g.fillRect(0,0,W,H); }
      g.fillStyle=h.ton; g.fillRect(0,0,W,H);
      // Schatten am Wandfuss
      for(const [x0,x1] of [[0,ISI.MX],[ISI.MX,W]])for(let i=0;i<3;i++){
        g.fillStyle="rgba(0,0,0,.16)"; g.beginPath(); g.moveTo(x0,isiWandY(x0)); g.lineTo(x1,isiWandY(x1)); g.lineTo(x1,isiWandY(x1)+10+i*11); g.lineTo(x0,isiWandY(x0)+10+i*11); g.closePath(); g.fill(); }
      const v=g.createRadialGradient(ISI.MX,H*0.55,120,ISI.MX,H*0.55,W*0.62); v.addColorStop(0,"rgba(0,0,0,0)"); v.addColorStop(1,"rgba(0,0,0,.45)"); g.fillStyle=v; g.fillRect(0,0,W,H);
      g.restore(); return !!kachel; })();
    let fertig=boden;
    // Rueckwaende: die entzerrten Fluegel der Eck-Wandstuecke, geschert entlang der beiden Iso-Kanten.
    const wl=isiBild("wand_"+h.wand+"_l"), wr=isiBild("wand_"+h.wand+"_r");
    g.imageSmoothingEnabled=false;
    if(wl&&wr){
      const s=ISI.WS;
      for(const rechts of [0,1]){
        const im=rechts?wr:wl, tw=im.naturalWidth*s, th=im.naturalHeight*s;
        for(let k=0;k*tw<ISI.MX+tw;k++){
          const x0=rechts?ISI.MX+k*tw:ISI.MX-(k+1)*tw, m=rechts?0.5:-0.5;
          g.setTransform(s,m*s,0,s,x0,isiWandY(x0)-th+1); g.drawImage(im,0,0);
        }
      }
      g.setTransform(1,0,0,1,0,0);
      g.strokeStyle="rgba(0,0,0,.65)"; g.lineWidth=3; g.beginPath(); g.moveTo(0,isiWandY(0)); g.lineTo(ISI.MX,ISI.APEX); g.lineTo(W,isiWandY(W)); g.stroke();
    } else fertig=false;
    g.imageSmoothingEnabled=true;
    // Randschmuck: vier Stuecke an den Aussenraendern, wo nie jemand arbeitet.
    isiDekoPlaetze().forEach(([x,s],i)=>{
      const y=isiWandY(x)+14, a=ISI_ANIM[h.deko[i]];
      if(a){ g.fillStyle="rgba(0,0,0,.34)"; g.beginPath(); g.ellipse(x,y,a.w*s*0.9*0.42,7,0,0,6.2832); g.fill(); return; }   // das Bild selbst zeichnet isiDekoBewegt()
      const im=isiBild(h.deko[i]); if(!im){ fertig=false; return; }
      const w=im.naturalWidth*s*0.9, hh=im.naturalHeight*s*0.9;
      g.fillStyle="rgba(0,0,0,.34)"; g.beginPath(); g.ellipse(x,y,w*0.42,7,0,0,6.2832); g.fill();
      g.drawImage(im,x-w/2,y-hh+3,w,hh);
    });
    if(h.mitte){ g.fillStyle="rgba(0,0,0,.34)"; g.beginPath(); g.ellipse(ISI.MX,ISI_MITTE.y,ISI_ANIM[h.mitte].w*ISI_MITTE.s[h.mitte]*0.42,7,0,0,6.2832); g.fill(); }
    if(fertig)isi.bake.set(id,c);
    return c;
  }

  // ---------------- Fundorte im Bild ----------------
  // Aus den Kartenkoordinaten (ISPY_VISUELLES_LAYOUT bzw. art.fundorte) Bildschirmpunkte; zu dichte Nachbarn werden auseinandergeschoben
  // (rein geometrisch, deterministisch), damit je Fundort zwei Faecher und zwei Figuren Platz haben.
  // ANORDNUNG JE RAUM: verschiebt nur die Bildpunkte (Rechnung, Fundorte und Laufziele der Rechnung bleiben).
  // Gruft: Kreuzgang, zwei Reihen an den Seiten und eine Mitte. Tempel: Stufenpyramide, die zur Mitte hin nach hinten steigt.
  // Museum: zwei Ausstellungsreihen. Lost Place: kreuz und quer. Ruinengarten: Ring um die freie Mitte.
  const ISI_STELLUNG=Object.freeze({
    horror:(f)=>{ const q=Math.abs(f.x-0.5); return {x:0.5+(f.x<0.5?-1:1)*(q<0.05?0:0.12+q*0.72),y:q<0.05?f.y:q<0.25?(f.y<0.5?0.12:0.85):(f.y<0.5?0.38:0.62)}; },
    aztec:(f)=>{ const q=Math.abs(f.x-0.5); return {x:f.x,y:Math.max(0.12,Math.min(0.85,0.12+q*1.5+(f.y-0.5)*0.45))}; },
    museum:(f)=>{ const q=Math.abs(f.x-0.5); return {x:f.x,y:f.y<0.5?(q<0.25?0.12:0.36):(q<0.25?0.62:0.85)}; },
    lostplace:(f)=>({x:f.x,y:Math.max(0.12,Math.min(0.85,0.48+0.36*Math.sin(f.x*13+f.y*7)))}),
    ruinengarten:(f)=>{ const q=Math.min(1,Math.abs(f.x-0.5)/0.5); return {x:f.x,y:0.48+(f.y<0.5?-1:1)*0.37*Math.sqrt(1-q*q*0.85)}; },
  });
  function isiOrte(art){
    const lay=ISPY_VISUELLES_LAYOUT||art.fundorte;
    const jeSeite=[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).length);
    const thema=isiThema(), stell=ISI_STELLUNG[thema];
    const schluessel=thema+"|"+lay.map(f=>f.x.toFixed(3)+","+f.y.toFixed(3)).join(";")+"|"+jeSeite.join("/");
    let e=isi.orte.get(schluessel); if(e)return e;
    const aktiv=jeSeite.map(k=>new Set(ispyAktiveFundorte(art.fundorte,k)));
    const punkte=lay.map(f=>stell?stell(f):f).map((f,idx)=>({idx,x:ISI.MX+(f.x-0.5)*1040,y:182+(f.y-0.12)/0.73*190,aktiv:[aktiv[0].has(idx),aktiv[1].has(idx)]})).filter(p=>p.aktiv[0]||p.aktiv[1]);
    for(let lauf=0;lauf<80;lauf++){
      let bewegt=false;
      for(let i=0;i<punkte.length;i++)for(let j=i+1;j<punkte.length;j++){
        const a=punkte[i], b=punkte[j]; let dx=(b.x-a.x)/186, dy=(b.y-a.y)/86; let d=Math.hypot(dx,dy);
        if(d>=1)continue;
        if(d<0.01){ dx=0.7; dy=0.7; d=1; }
        const k=(1-d)/d*0.5; a.x-=dx*186*k*0.5; a.y-=dy*86*k*0.5; b.x+=dx*186*k*0.5; b.y+=dy*86*k*0.5; bewegt=true;
      }
      for(const p of punkte){ p.x=Math.max(290,Math.min(W-290,p.x)); p.y=Math.max(ISI_HALLE[thema].mitte&&Math.abs(p.x-ISI.MX)<100?240:182,Math.min(Math.abs(p.x-ISI.MX)<150?336:372,p.y)); }
      if(!bewegt)break;
    }
    e=new Map(punkte.map(p=>[p.idx,p]));
    isi.orte.set(schluessel,e);
    return e;
  }
  const isiFach=(p,side)=>({x:p.x+(side===1?30:-30),y:p.y});
  const isiStand=(p,side,platz)=>{
    const d=side===1?1:-1, versatz=[[0,0],[24,-22],[30,20],[-8,-34],[52,-6],[50,30]][Math.min(5,platz)];
    // GEMEINSAM: nur EIN Moebel in der Mitte, Heim steht links davon, Gast rechts.
    return {x:p.x+d*((ISPY_GEMEINSAM_SPIEL?46:62)+versatz[0]),y:p.y+14+versatz[1]};
  };
  const isiEingang=(u)=>{
    const g=TEILNEHMER.filter(x=>x.side===u.side), i=Math.max(0,g.indexOf(u)), n=Math.max(1,g.length-1);
    return {x:u.side===0?154-(i%2)*52:W-154+(i%2)*52, y:214+(g.length>1?i/n:0.5)*80};
  };

  // ---------------- Figuren: Anzeigezustand je Teilnehmer ----------------
  // Die Uhr ist die von stepSchatzsuche() (vizIspyBounceT laeuft je Schritt um dt weiter, auch nach dem Schlusspfiff).
  const isiUhr=()=>(TEILNEHMER[0]&&TEILNEHMER[0].vizIspyBounceT)||0;
  function isiZeiten(u,art,d){
    const T=ispyVizZyklus(art), r=d>=0&&u.runden?u.runden[d]:null, skill=r?ISPY_RAETSEL_SUBSKILL[r.art]:null;
    const ende=(skill&&u[skill]>=ISPY_VIZ_STARK_SCHWELLE)?ISPY_VIZ_SUCHE_STARK_ENDE:ISPY_VIZ_SUCHE_SCHWACH_ENDE;
    return {T,geh:T*ISPY_VIZ_GEHEN_ANTEIL,ende:r&&r.versuch==="an"?T*1e6:T*ende,r};   // ruhig: wer ansetzt, hat in diesem Zug noch kein Ergebnis
  }
  const isiGegner=(u,r)=>r&&r.schubs?TEILNEHMER.find(x=>x.side!==u.side&&x.n===r.schubs.gegner):null;
  const isiStossKey=(u,g,d)=>d+"|"+(u.side===0?u.n+"|"+g.n:g.n+"|"+u.n);
  // Haelt ein Schubser diese Figur noch am Fundort fest? Ja, solange der Gegner aus der Rechnung nicht da ist oder das Gerangel laeuft.
  function isiHaelt(u,s,art){
    if(s.d<0)return false;
    const z=isiZeiten(u,art,s.d), g=isiGegner(u,z.r);
    if(!g||z.r.fundort==null)return false;
    const clk=isiUhr(), alter=clk-s.start;
    if(alter>z.geh+z.T*1.2)return false;
    const gs=isi.fig.get(g);
    if(!gs||gs.d<s.d)return true;
    if(gs.d>s.d)return false;
    const key=isiStossKey(u,g,s.d), t0=isi.stoss.get(key);
    return t0==null||clk<t0+ISI.CLASH;
  }
  // Weg je Uhreinheit (rund 2,15 s), laengstes Gehen als Anteil des Zugs, Schrittlaenge eines Laufzyklus in Hallen-Pixeln.
  const ISI_GEH_TEMPO=380, ISI_GEH_MAX=0.5, ISI_SCHRITT=56, ISI_TAKT_MAX=2.4;
  function isiFigurenStand(art,orte){
    if(isi.erster!==TEILNEHMER[0]){ isi.erster=TEILNEHMER[0]; isi.fig=new WeakMap(); isi.stoss.clear(); isi.orte.clear(); isiFokusNeu(); isiDsNeu(); }
    const clk=isiUhr();
    const holen=(u)=>{ let s=isi.fig.get(u); if(!s){ const e=isiEingang(u); s={d:-1,start:clk,von:e,ziel:e,pos:e,idx:null,blk:ispyAnzeigeBlock}; isi.fig.set(u,s); } return s; };
    for(const u of TEILNEHMER)holen(u);
    for(const u of TEILNEHMER){
      const s=holen(u);
      if(s.blk!==ispyAnzeigeBlock){ const e=isiEingang(u); Object.assign(s,{blk:ispyAnzeigeBlock,von:e,ziel:e,pos:e,idx:null}); }
      const ziel=u.vizIspyAktuell==null?-1:u.vizIspyAktuell;
      if(ziel===s.d)continue;
      const haelt=ziel>s.d&&(isiHaelt(u,s,art)||isiDsHaelt(u,s));
      if(haelt){ s.gehalten=true; continue; }
      // Wer aufgehalten war, ueberspringt keinen Zug, in dem er noch eine Szene hat (sonst waere sie gerechnet, aber nie zu sehen).
      const nun=ziel>s.d+1?isiDsNaechste(u,s.d,ziel):ziel;
      s.d=nun; s.start=s.gehalten||nun!==ziel?clk:clk-(u.vizIspyT||0); s.gehalten=false;
      const r=nun>=0?u.runden[nun]:null;
      const hierBlock=nun>=0&&bnBlockVon(art,nun)===ispyAnzeigeBlock;
      s.von=s.pos;
      if(r&&r.fundort!=null&&hierBlock&&orte.has(r.fundort)){
        s.idx=r.fundort;
        const belegt=TEILNEHMER.filter(x=>x!==u&&x.side===u.side&&isi.fig.get(x)&&isi.fig.get(x).idx===r.fundort).map(x=>isi.fig.get(x).platz);
        let platz=0; while(belegt.includes(platz))platz++;
        s.platz=platz; s.ziel=isiStand(orte.get(r.fundort),u.side,platz);
        if(ISPY_GEMEINSAM_SPIEL){
          // Zu zweit: beide stehen nebeneinander AN der Truhe, der Helfer auf der freien Gegenseite. Ist ein Platz noch von
          // jemandem besetzt, der gleich weitergeht, nimmt die Figur den naechsten freien Platz daneben.
          const p=orte.get(r.fundort), eigen=isiStand(p,u.side,0), gegen=isiStand(p,1-u.side,0), d=u.side===0?-1:1;
          const ab=(q,dx,dy)=>({x:q.x+dx,y:q.y+dy});
          const wahl=r.hilft?[gegen,ab(eigen,d*46,0),ab(gegen,0,34),ab(eigen,0,-34),ab(eigen,0,38)]:[eigen,ab(eigen,0,36),ab(eigen,0,-36),ab(eigen,d*44,0),ab(gegen,0,36)];
          const frei=(q)=>!TEILNEHMER.some(x=>{ const f=x!==u&&isi.fig.get(x); return f&&f.idx===r.fundort&&Math.hypot(f.ziel.x-q.x,f.ziel.y-q.y)<38; });
          s.ziel=wahl.find(frei)||wahl[0];
        }
      } else {
        s.idx=null; s.platz=0; s.ziel=s.pos;
        // GEMEINSAM: wer in diesem Zug kein Raetsel hat, steht nicht herum, sondern geht zum naechsten Kollegen und schaut zu.
        if(ISPY_GEMEINSAM_SPIEL&&ziel>=0&&!isiDsHatVor(u,ziel)){
          let beste=null;
          for(const x of TEILNEHMER){ const f=x!==u&&x.side===u.side&&isi.fig.get(x); if(!f||f.idx==null||!orte.has(f.idx))continue;
            const d=Math.hypot(f.ziel.x-s.pos.x,f.ziel.y-s.pos.y); if(!beste||d<beste.d)beste={d,f}; }
          if(beste){ const d=u.side===0?-1:1; s.ziel={x:beste.f.ziel.x+d*34,y:Math.min(400,beste.f.ziel.y+30)}; s.schaut=beste.f.idx; }
        }
      }
    }
    // GEHTEMPO PASST ZUM WEG: kurze Wege sind schnell gegangen, lange bekommen mehr Zeit (hoechstens den halben Zug).
    if(ISPY_GEMEINSAM_SPIEL)for(const u of TEILNEHMER){ const s=holen(u); if(s.d<0||s.gehStart===s.start)continue;
      const T=ispyVizZyklus(art), weg=Math.hypot(s.ziel.x-s.von.x,s.ziel.y-s.von.y);
      s.gehStart=s.start; s.geh=Math.max(0.2*T,Math.min(ISI_GEH_MAX*T,weg/ISI_GEH_TEMPO)); }
    // Position, Phase und Schubser-Versatz
    const liste=TEILNEHMER.map(u=>{
      const s=holen(u), z=isiZeiten(u,art,s.d), alter=Math.max(0,clk-s.start);
      if(ISPY_GEMEINSAM_SPIEL&&s.d>=0&&s.geh!=null)z.geh=s.geh;
      const o={u,s,r:z.r,alter,z,phase:"start",x:s.ziel.x,y:s.ziel.y,dx:0,dy:0,stoss:null};
      if(s.d>=0){
        const g=z.geh>0?Math.min(1,alter/z.geh):1;
        o.x=s.von.x+(s.ziel.x-s.von.x)*g; o.y=s.von.y+(s.ziel.y-s.von.y)*g;
        o.phase=s.idx==null?(ISPY_GEMEINSAM_SPIEL&&alter<z.geh?"gehen":"idle"):alter<z.geh?"gehen":alter<z.ende?"suchen":"ergebnis";
      } else if(ISPY_GEMEINSAM_SPIEL){
        // Hallenanfang: alle laufen sofort los (Richtung ihres ersten Raetsels), nicht erst, wenn sie an der Reihe sind.
        const r0=u.runden&&u.runden[bnBloecke(art)>1?ispyAnzeigeBlock*art.blockN:0], p=r0&&r0.fundort!=null&&orte.get(r0.fundort);
        if(p){
          const e=isiEingang(u), g=Math.max(0,Math.min(1,(clk-s.start)/2.2)), d=u.side===0?-1:1;
          const zx=e.x+(p.x+d*70-e.x)*0.7, zy=e.y+(p.y+20-e.y)*0.7;
          o.x=e.x+(zx-e.x)*g; o.y=e.y+(zy-e.y)*g; s.von=e; s.ziel={x:zx,y:zy};
          if(g<1)o.phase="gehen";
        }
      }
      return o;
    });
    const nach=new Map(liste.map(o=>[o.u,o]));
    for(const o of liste){
      const g=isiGegner(o.u,o.r); if(!g||o.r.fundort==null||o.s.idx==null)continue;
      const go=nach.get(g); if(!go||go.s.d!==o.s.d||go.s.idx!==o.s.idx)continue;
      const key=isiStossKey(o.u,g,o.s.d);
      let t0=isi.stoss.get(key);
      if(t0==null){ if(o.alter<o.z.geh||go.alter<go.z.geh)continue; t0=clk; isi.stoss.set(key,t0); }
      const c=(clk-t0)/ISI.CLASH; if(c<0||c>1)continue;
      o.stoss={c,gegner:go,S:o.r.schubs};
    }
    // FRAGEZEICHEN ALS SIGNAL (Rechnung: die Zeile des Helfers traegt kommtWegen). Immer in dieser Reihenfolge: Zeichen, der
    // Kollege dreht sich hin, laeuft los, kommt an, erst dann verschwindet das Zeichen und der Balken laeuft schneller.
    if(ISPY_GEMEINSAM_SPIEL){
      for(const o of liste){
        if(o.phase!=="gehen"||!o.r||!o.r.kommtWegen||o.s.idx==null)continue;
        const dreh=Math.min(0.35,o.z.geh*0.4), g=Math.max(0,Math.min(1,(o.alter-dreh)/Math.max(0.01,o.z.geh-dreh)));
        o.x=o.s.von.x+(o.s.ziel.x-o.s.von.x)*g; o.y=o.s.von.y+(o.s.ziel.y-o.s.von.y)*g; o.dreht=g<=0;
      }
      for(const o of liste){
        // Auch wer die Fuehrung an den staerkeren Ankommenden abgibt (r.hilft), wartet bis dahin mit Zeichen.
        if(!o.r||o.s.idx==null||o.r.kommtWegen)continue;
        o.wartet=liste.some(h=>{ if(h===o||h.u.side!==o.u.side)return false;
          if(h.s.d===o.s.d)return !!h.r&&h.r.kommtWegen===o.u.n&&h.r.fundort===o.r.fundort&&h.phase==="gehen";
          const r=h.s.d<o.s.d&&h.u.runden&&h.u.runden[o.s.d]; return !!r&&r.kommtWegen===o.u.n&&r.fundort===o.r.fundort; });
      }
    }
    // Szenen aus dem Dirty-Sport-Baustein (46-16): stellen die Beteiligten, der Schlag laeuft ueber den Versatz unten.
    isiDsStellung(art,liste,orte);
    // Versatz erst rechnen, wenn alle Grundpositionen stehen (der Angreifer laeuft zum Standplatz des Opfers).
    const weich=(t)=>{ const k=Math.max(0,Math.min(1,t)); return k*k*(3-2*k); };
    const bogen=(t)=>Math.sin(Math.PI*Math.max(0,Math.min(1,t)));
    for(const o of liste){
      if(!o.stoss)continue;
      const {c,gegner,S}=o.stoss, taeter=S.rolle==="taeter", a=taeter?o:gegner, v=taeter?gegner:o;
      const dir=v.s.ziel.x>=a.s.ziel.x?1:-1;
      if(taeter){
        const kx=v.s.ziel.x-dir*30, ky=v.s.ziel.y+2, hin=c<0.65?weich(c/0.35):1-weich((c-0.65)/0.35);
        o.dx=(kx-o.x)*hin; o.dy=(ky-o.y)*hin;
        if(S.ausgang==="abgeprallt")o.dx-=dir*36*bogen((c-0.38)/0.3);
        if(S.ausgang==="ausgewichen")o.dx+=dir*8*bogen((c-0.3)/0.4);
      } else {
        if(S.ausgang==="treffer"||S.ausgang==="foul")o.dx=dir*34*bogen((c-0.38)/0.6);
        if(S.ausgang==="ausgewichen"){ const k=bogen((c-0.25)/0.55); o.dx=dir*28*k; o.dy=-12*k; }   // zur Seite, nicht hinter den Angreifer
      }
      if(S.ausgang==="haenger"&&c>0.32&&c<0.7)o.dx+=Math.sin(c*70)*4;
    }
    isiDsPlatz(liste);
    for(const o of liste){
      o.x+=o.dx; o.y+=o.dy;
      // pos ist der Punkt, von dem der naechste Weg losgeht.
      o.s.pos={x:o.x,y:o.y};
    }
    return liste;
  }
  // Bis zu welchem Zug ist das Ergebnis dieser Figur im Bild schon zu sehen? (Spoiler-Regel fuer Faecher und Tische.)
  const isiGezeigt=(o)=>o.s.d<0?-1:(o.phase==="ergebnis"||o.phase==="idle")?o.s.d:o.s.d-1;
  // Stand eines Fachs (Seite, Fundort) aus den schon gezeigten Zuegen der gezeigten Halle.
  function isiFachStand(art,liste,side,idx){
    let z=null;
    const ab=bnBloecke(art)>1?ispyAnzeigeBlock*art.blockN:0, bis=bnBloecke(art)>1?ab+art.blockN-1:Infinity;
    for(const o of liste){
      if(o.u.side!==side||!o.u.runden)continue;
      const ende=Math.min(isiGezeigt(o),bis,o.u.runden.length-1);
      for(let ri=ab;ri<=ende;ri++){
        const r=o.u.runden[ri]; if(!r||r.fundort!==idx)continue;
        if(!z||z.ri<ri)z={ri,stufe:r.stufe,offen:r.ereignis===art.erfolgWort,fn:r.fn!=null?r.fn:0};
      }
    }
    return z;
  }
  // ---------------- GEMEINSAM (I2): EIN Raetsel fuer beide Teams ----------------
  // Die Zeile des Fuehrenden zaehlt; die des Helfers (r.hilft) nur, wenn von diesem Zug noch nichts anderes gezeigt ist.
  function isiZeilen(art,liste,idx){
    const ab=bnBloecke(art)>1?ispyAnzeigeBlock*art.blockN:0, bis=bnBloecke(art)>1?ab+art.blockN-1:Infinity, out=[];
    for(const o of liste){
      if(!o.u.runden)continue;
      const ende=Math.min(isiGezeigt(o),bis,o.u.runden.length-1);
      for(let ri=ab;ri<=ende;ri++){ const r=o.u.runden[ri]; if(r&&r.fundort===idx)out.push({ri,r,u:o.u}); }
    }
    return out;
  }
  // Stand VOR Zug `vor` (ohne ihn): Stufe, offen, Balken, Guthaben je Team, wer daran war.
  function isiTruheStand(zeilen,vor){
    let z=null;
    for(const e of zeilen){ if(e.ri>=vor)continue; if(!z||z.ri<e.ri||(z.ri===e.ri&&z.r.hilft&&!e.r.hilft))z=e; }
    if(!z)return null;
    const r=z.r, b=ISPY_G_BILD.get(r)||{c:[0,0],wer:[],naechste:null,fn:r.fn||0,offen:false};
    return {ri:z.ri, r, stufe:r.stufe, offen:b.offen, fn:b.fn, c:b.c, wer:b.wer, naechste:b.naechste};
  }
  const ISI_VOLL=0.95;
  function isiTruhe(art,liste,idx,f){
    const zeilen=isiZeilen(art,liste,idx), clk=isiUhr();
    const stand=isiTruheStand(zeilen,Infinity);
    const t={offen:false,fortschritt:0,c:[0,0],stufe:f.stufe,laeuft:false,side:null,fehl:0,fuehrt:null,helfer:null};
    if(stand){ t.offen=stand.offen; t.fortschritt=stand.offen?0:stand.fn; t.c=stand.c; t.stufe=stand.stufe;
      // Nach dem Oeffnen steht das Raetsel einen Zug offen, dann liegt das naechste da.
      if(stand.offen&&Math.min(...liste.map(isiGezeigt))>stand.ri){ t.offen=false; t.c=[0,0]; t.stufe=stand.naechste||f.stufe; } }
    const am=liste.filter(o=>o.s.idx===idx&&o.phase==="suchen"&&o.r&&o.r.fundort===idx);
    const lead=am.find(o=>!o.r.hilft)||am[0];
    if(lead){
      const r=lead.r, q=Math.max(0,Math.min(1,(lead.alter-lead.z.geh)/Math.max(0.01,lead.z.ende-lead.z.geh)));
      const vorher=isiTruheStand(zeilen,lead.s.d), c0=vorher&&!vorher.offen?vorher.c:[0,0], b=ISPY_G_BILD.get(r);
      const c1=b?b.c:c0, qq=r.versuch==="an"?Math.min(1,q*1e6/0.6):q;
      t.offen=false; t.laeuft=true; t.side=lead.u.side; t.fuehrt=lead; t.stufe=r.stufe||t.stufe;
      // Kommt noch Hilfe, haengt der Balken bis zu ihrer Ankunft.
      t.fortschritt=lead.wartet?r.fv:r.versuch==="erg"?1:r.versuch?r.fv+(1-r.fv)*qq:r.fv+((r.fn!=null?r.fn:r.fv)-r.fv)*q;
      t.c=[c0[0]+(c1[0]-c0[0])*qq,c0[1]+(c1[1]-c0[1])*qq];
      t.helfer=am.find(o=>o!==lead&&o.u.side===lead.u.side&&o.r.hilft)||null;
      // Schon gezeigter Stand (bis vor dem spaetesten Zug an diesem Raetsel) wird nie unterschritten.
      const frueher=isiTruheStand(zeilen,Math.max(...liste.filter(o=>o.s.idx===idx).map(o=>o.s.d)));
      if(frueher&&!frueher.offen&&frueher.stufe===t.stufe)t.fortschritt=Math.max(t.fortschritt,frueher.fn);
    }
    // Fehlversuch: der Balken faellt sichtbar von voll auf den Restwert.
    for(const o of liste){
      if(o.phase!=="ergebnis"||!o.r||o.r.fundort!==idx||o.r.hilft||!o.r.versuch||o.r.versuch==="an"||o.r.ereignis===art.erfolgWort)continue;
      const a=(o.alter-o.z.ende)/1.8; if(a<1&&o.r.fn!=null){ t.fortschritt=ISI_VOLL-Math.max(0,ISI_VOLL-o.r.fn)*Math.max(0,(a-0.25)/0.75); t.fehl=1-a; t.side=o.u.side; }
    }
    // Voll ist der Balken erst, wenn sich etwas oeffnet.
    if(!t.offen)t.fortschritt=Math.min(t.fortschritt,ISI_VOLL);
    return t;
  }
  // Zweifarbiger Balken: die Laenge ist der Fortschritt am Raetsel, die Farben zeigen, wessen Arbeit darin steckt.
  function isiBalken(x,y,t,farben){
    const w=68, x0=x-w/2, voll=w*Math.max(0,Math.min(1,t.fortschritt)), s=t.c[0]+t.c[1];
    const h=s>1e-6?voll*t.c[0]/s:(t.side===1?0:voll);
    ctx.fillStyle="rgba(8,10,14,.88)"; ctx.fillRect(x0-1.5,y-1.5,w+3,10);
    ctx.fillStyle=farben[0]; ctx.fillRect(x0,y,h,7);
    ctx.fillStyle=farben[1]; ctx.fillRect(x0+h,y,voll-h,7);
    ctx.lineWidth=t.fehl>0?2:1; ctx.strokeStyle=t.fehl>0?"#ff8a6a":t.laeuft?"rgba(255,255,255,.85)":"rgba(255,255,255,.28)"; ctx.strokeRect(x0-1.5,y-1.5,w+3,10);
    // Am Deckel steht keine Zahl mehr, die wie festgefroren wirkt: der letzte Schritt ist das Oeffnen, und der pulsiert.
    if(t.fehl<=0&&t.fortschritt>=ISI_VOLL-0.005){
      const puls=0.5+0.5*Math.sin(isiUhr()*7);
      ctx.save(); ctx.globalAlpha=0.35+0.65*puls; ctx.lineWidth=2.5; ctx.strokeStyle="#f2d75a"; ctx.strokeRect(x0-2.5,y-2.5,w+5,12); ctx.restore();
      isiText(t.laeuft?"öffnet …":"fast offen",x0+w+29,y+3.5,"#f2d75a",11,"800");
    } else isiText(Math.round(t.fortschritt*100)+" %",x0+w+17,y+3.5,t.fehl>0?"#ffb39c":"#f2efe6",11,"800");
    if(t.fehl>0)isiDaneben(x,y);
  }
  // Fehlversuch: rote Tafel, auch an abgedunkelten Orten.
  function isiDaneben(x,y){ ctx.fillStyle="rgba(150,34,22,.94)"; ctx.fillRect(x-50,y+12,100,20); ctx.strokeStyle="#ffb39c"; ctx.lineWidth=1.5; ctx.strokeRect(x-50,y+12,100,20); isiText("✘ daneben!",x,y+22.5,"#ffffff",15,"800"); }
  // Uebernimmt diese Figur gerade angefangene Arbeit anderer? Liefert deren Stand (sonst null).
  function isiUebernimmt(art,liste,o){
    if(!o.r||o.r.hilft||o.r.fundort==null||o.r.bleibt||o.s.idx==null)return null;
    const v=isiTruheStand(isiZeilen(art,liste,o.r.fundort),o.s.d);
    return v&&!v.offen&&v.fn>0.05&&v.fn<0.95&&v.wer.length&&!v.wer.includes(o.u.n)?v:null;
  }

  // Funde einer Seite: verschiedene Fundorte und Zahl je Stufe, nur aus gezeigten Zuegen.
  function isiFunde(art,liste,side){
    const orte=new Set(), stufen={1:0,2:0,3:0};
    const ab=bnBloecke(art)>1?ispyAnzeigeBlock*art.blockN:0, bis=bnBloecke(art)>1?ab+art.blockN-1:Infinity;
    for(const o of liste){
      if(o.u.side!==side||!o.u.runden)continue;
      const ende=Math.min(isiGezeigt(o),bis,o.u.runden.length-1);
      for(let ri=ab;ri<=ende;ri++){
        const r=o.u.runden[ri]; if(!r||r.fundort==null||r.ereignis!==art.erfolgWort)continue;
        orte.add(r.fundort); stufen[r.stufe||1]++;
      }
    }
    return {orte:ISPY_GEMEINSAM_SPIEL?stufen[1]+stufen[2]+stufen[3]:orte.size,stufen};
  }

  // ---------------- Zeichnen: Bausteine ----------------
  const ISI_SCHRIFT="'Barlow Condensed',sans-serif";
  const ISI_WORT=Object.freeze({mechanik:"Schloss",verhoer:"Verhör",logik:"Rätsel"});
  function isiText(txt,x,y,farbe,px,gewicht){
    setzeFont(ctx,(gewicht||"700")+" "+px+"px "+ISI_SCHRIFT); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineJoin="round";
    ctx.lineWidth=Math.max(3,px*0.24); ctx.strokeStyle="rgba(7,9,14,.9)"; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function isiTafel(x,y,w,h,rand){
    ctx.fillStyle="rgba(9,12,18,.86)"; ctx.strokeStyle=rand; ctx.lineWidth=1.2; ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x,y,w,h,4); else ctx.rect(x,y,w,h);
    ctx.fill(); ctx.stroke();
  }
  function isiRaute(x,y,rx,ry){ ctx.beginPath(); ctx.moveTo(x,y-ry); ctx.lineTo(x+rx,y); ctx.lineTo(x,y+ry); ctx.lineTo(x-rx,y); ctx.closePath(); }
  const ISI_MASS=Object.freeze({schreibtisch:0.5,schreibtisch_durchsucht:0.5,aktenschrank:0.5,aktenschrank_auf:0.5,zeugenstuhl:0.54,truhe:0.52,tresor_offen:0.52,tor:0.44,tor_riss:0.44,tor_offen:0.44,
    horror_truhe:0.65,horror_truhe_offen:0.65,horror_schreibtisch:0.56,horror_schreibtisch_durchsucht:0.56,horror_schrank:0.6,horror_schrank_auf:0.6,horror_stuhl:0.56,horror_tor:0.66,horror_tor_riss:0.66,horror_tor_offen:0.66,
    aztec_truhe:0.65,aztec_truhe_offen:0.65,aztec_schreibtisch:0.55,aztec_schreibtisch_durchsucht:0.55,aztec_schrank:0.58,aztec_schrank_auf:0.58,aztec_stuhl:0.54,aztec_tor:0.55,aztec_tor_riss:0.55,aztec_tor_offen:0.55,
    museum_truhe:0.6,museum_truhe_offen:0.6,museum_schreibtisch:0.57,museum_schreibtisch_durchsucht:0.57,museum_schrank:0.57,museum_schrank_auf:0.57,museum_stuhl:0.56,museum_tor:0.55,museum_tor_riss:0.55,museum_tor_offen:0.55,
    lostplace_truhe:0.62,lostplace_truhe_offen:0.62,lostplace_schreibtisch:0.6,lostplace_schreibtisch_durchsucht:0.6,lostplace_schrank:0.58,lostplace_schrank_auf:0.58,lostplace_stuhl:0.58,lostplace_tor:0.55,lostplace_tor_riss:0.55,lostplace_tor_offen:0.55,
    ruinengarten_truhe:0.68,ruinengarten_truhe_offen:0.68,ruinengarten_schreibtisch:0.6,ruinengarten_schreibtisch_durchsucht:0.6,ruinengarten_schrank:0.6,ruinengarten_schrank_auf:0.6,ruinengarten_stuhl:0.55,ruinengarten_tor:0.58,ruinengarten_tor_riss:0.58,ruinengarten_tor_offen:0.58});
  // Raeume mit eigenem Moebelsatz (30.12.): dieselben fuenf Fundortarten, anderes Stueck. Alle anderen Raeume behalten den Grundsatz.
  const ISI_SATZ=Object.freeze({schreibtisch:"schreibtisch",schreibtisch_durchsucht:"schreibtisch_durchsucht",aktenschrank:"schrank",aktenschrank_auf:"schrank_auf",
    zeugenstuhl:"stuhl",truhe:"truhe",tresor_offen:"truhe_offen",tor:"tor",tor_riss:"tor_riss",tor_offen:"tor_offen"});
  const ISI_EIGEN=Object.freeze(["horror","aztec","museum","lostplace","ruinengarten"]);
  function isiMoebelName(art,offen,p){
    const n=isiGrundName(art,offen,p), r=isiThema();
    return ISI_EIGEN.includes(r)?r+"_"+ISI_SATZ[n]:n;
  }
  function isiGrundName(art,offen,p){
    if(art==="truhe")return offen?"tresor_offen":"truhe";
    if(art==="tuer")return offen?"tor_offen":p>=0.5?"tor_riss":"tor";
    if(art==="schreibtisch")return offen?"schreibtisch_durchsucht":"schreibtisch";
    if(art==="aktenschrank")return offen?"aktenschrank_auf":"aktenschrank";
    return "zeugenstuhl";
  }
  function isiMoebel(x,y,name,dimmen,gluehen){
    ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(x,y+9,24,7,0,0,6.2832); ctx.fill();
    if(gluehen>0){ const g=ctx.createRadialGradient(x,y-12,3,x,y-12,34); g.addColorStop(0,"rgba(255,170,70,"+(0.18+0.3*gluehen).toFixed(2)+")"); g.addColorStop(1,"rgba(255,170,70,0)"); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y-12,34,0,6.2832); ctx.fill(); }
    const im=isiBild(name);
    if(!im){ ctx.fillStyle="#6b4a2e"; ctx.fillRect(x-16,y-20,32,30); return; }
    const s=ISI_MASS[name]||0.5, w=im.naturalWidth*s, h=im.naturalHeight*s;
    ctx.save(); if(dimmen)ctx.globalAlpha=0.55; ctx.drawImage(im,x-w/2,y+13-h,w,h); ctx.restore();
  }
  // Fehlgriff an der Truhe (Ruinengarten): kurz schnappt ein Mimic zu. Nur bei einem Fehlversuch, den die Rechnung so fuehrt.
  function isiMimicBild(art,liste,idx,side,moebel){
    if(moebel!=="truhe"||isiThema()!=="ruinengarten")return -1;
    for(const o of liste){
      const r=o.r;
      if(!r||o.s.idx!==idx||r.fundort!==idx||(side!=null&&o.u.side!==side)||o.phase!=="ergebnis"||!r.versuch||r.versuch==="an"||r.hilft||r.ereignis===art.erfolgWort)continue;
      const a=o.alter-o.z.ende;
      if(a>=0&&a<1.6)return Math.min(ISI_ANIM.mimic.n-1,Math.floor(a*12));
    }
    return -1;
  }
  function isiMimic(x,y,bild){
    const im=isiAnimBild("mimic"); if(!im)return false;
    const a=ISI_ANIM.mimic, s=0.62;
    ctx.fillStyle="rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(x,y+9,26,8,0,0,6.2832); ctx.fill();
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,bild*a.w,0,a.w,im.naturalHeight,x-a.w*s/2,y+15-im.naturalHeight*s,a.w*s,im.naturalHeight*s); ctx.restore();
    return true;
  }
  function isiFigur(o,k8,geht){
    const u=o.u, k=ISI.FIG*Math.min(1,1.12/Math.max(1,groesseFaktor(u.groesse)));
    const farbe=u.side===0?css("--home"):css("--away"), x=o.x+(o.zx||0), y=o.y+(o.zy||0);
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(o.x,o.y+1,16*k,6.5*k,0,0,6.2832); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2.4; ctx.beginPath(); ctx.ellipse(o.x,o.y+1,18*k,7.5*k,0,0,6.2832); ctx.stroke();
    if(o.ring&&!o.still){ ctx.strokeStyle=o.ring; ctx.lineWidth=3.4; ctx.beginPath(); ctx.ellipse(o.x,o.y+1,24*k,10.5*k,0,0,6.2832); ctx.stroke(); }   // ruhig: wem das Ergebnis gehoert
    const alt={vx:u.vx,vy:u.vy,lunge:u.lunge,tgt:u.tgt,blick8:u.vizBlick8,blick:u.vizBlick,phase:u.vizPhase,ani:u.vizAniPhase};
    const west=k8===3||k8===4||k8===5;
    u.vx=(west?-1:1)*(geht?12:2.9); u.vy=0; u.lunge=0; u.tgt=null;
    // GEMEINSAM: wer raetselt, arbeitet sichtbar (ruhiger Ausschnitt der Angriffs-Bewegung, hin und zurueck).
    if(ISPY_GEMEINSAM_SPIEL&&o.phase==="suchen"&&!o.still&&!o.pose)u.lunge=0.2*(1-0.6*(0.5-0.5*Math.cos(isiUhr()*3.2+u.id*1.7))); u.vizBlick8=k8; u.vizBlick=undefined; u.vizPhase=o.phase;
    // Schrittbild aus dem zurueckgelegten Weg (die Simulationsuhr `t` steht in I Spy still, sonst gleiten die Figuren).
    u.vizAniPhase=o.schritt!=null?o.schritt:(geht?isiSchrittPhase(o):null);
    const vizArt=u.vizArt, vizProg=u.vizArtProg; if(o.pose){ u.vizArt=o.pose.art; u.vizArtProg=o.pose.prog; }
    // Fuesse auf die Mitte des Bodenrings (zeichnePixelFigur setzt sie PIXEL_FUSS*Groesse unter den Ankerpunkt).
    const fuss=pixelFigurBereit(u.n)?1/k-PIXEL_FUSS*groesseFaktor(u.groesse):-19;
    ctx.save(); ctx.translate(x,y); if(o.kipp)ctx.rotate(o.kipp); ctx.scale(k,k);   // gekippt: Koerperstoss (nur die Figur, nicht ihr Ring)
    try{ zeichneSprite(ctx,u,0,fuss,true); }
    finally{ ctx.restore(); if(o.pose){ u.vizArt=vizArt; u.vizArtProg=vizProg; } u.vx=alt.vx; u.vy=alt.vy; u.lunge=alt.lunge; u.tgt=alt.tgt;
      for(const [f,v] of [["vizBlick8",alt.blick8],["vizBlick",alt.blick],["vizPhase",alt.phase],["vizAniPhase",alt.ani]]){ if(v===undefined)delete u[f]; else u[f]=v; } }
  }
  // Anteil des Laufzyklus (0..1): ein Zyklus je Schrittlaenge; wer schnell laeuft, macht laengere statt hektischer Schritte.
  function isiSchrittPhase(o){
    const s=o.s, weg=Math.hypot(o.x-s.von.x,o.y-s.von.y), ganz=Math.hypot(s.ziel.x-s.von.x,s.ziel.y-s.von.y);
    const sek=Math.max(0.2,((o.z&&o.z.geh)||1)*2.15), laenge=Math.max(ISI_SCHRITT,ganz/sek/ISI_TAKT_MAX);
    if(weg<1)return (isiUhr()*2.15*1.6)%1;   // Gerangel auf der Stelle
    return (weg/laenge+(o.u.id*0.37)%1)%1;
  }
  // Blick in Laufrichtung (0=O, 1=SO, ... im Uhrzeigersinn); am Fach zum Moebel, beim Gerangel zum Gegner.
  const isiK8=(dx,dy)=>((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8;

  // Anzeigefelder, die ueber der Leinwand liegen (Punktestand, Zug-Anzeige), in Hallen-Koordinaten.
  function isiHudFlaechen(sicht){
    const out=[];
    if(typeof document==="undefined"||!cv||!cv.getBoundingClientRect)return out;
    const c=cv.getBoundingClientRect(); if(!c||!c.width||!c.height)return out;
    const kx=(sicht.r-sicht.l)/c.width, ky=(sicht.b-sicht.t)/c.height;
    const kopf=document.querySelector?document.querySelector(".oly-hud-erlebnis .hud.sb"):null;   // Anzeige der App
    const spalten=document.querySelectorAll?Array.from(document.querySelectorAll(".oly-hud-erlebnis .hud.kol")):[];   // Spielerlisten links und rechts
    for(const e of [document.getElementById("bbug"),document.getElementById("ispyZugUhr"),kopf,...spalten]){
      if(!e||e.hidden||!e.getBoundingClientRect)continue;
      const r=e.getBoundingClientRect(); if(!r.height||r.bottom<=c.top)continue;
      const spalte=spalten.indexOf(e)>=0?(e.classList.contains("r")?"r":"l"):null;
      out.push({l:sicht.l+(r.left-c.left)*kx,r:sicht.l+(r.right-c.left)*kx,t:sicht.t+(r.top-c.top)*ky,b:sicht.t+(r.bottom-c.top)*ky,schild:true,spalte});
    }
    return out;
  }

  // ---------------- GEMEINSAM: EIN Ort ist die Hauptsache (Konzept Abschnitt 10, "Bild") ----------------
  // Die Kamera bleibt mindestens ISI_HALT an einem Ort (rund 5 s Zuschauzeit, ein Zug), Ereignisse kommen nacheinander: je Ort eine
  // Ansage. Hoechstens zwei weitere Orte bleiben hell, alles andere ist gedaempft. Vorrang: Wegschnappen, Tresor, Aufgeben,
  // Ausrufezeichen, Fehlversuch, Oeffnen, Weitermachen; ohne Ereignis der vollste Balken.
  const ISI_HALT=2.4, ISI_ZOOM=1.35;
  function isiFokusNeu(){ isi.reg=null; isi.neben=null; isi.fok=null; isi.warte=[]; isi.gesehen=new Set(); isi.cam=null; }
  function isiEreignisse(art,liste){
    const clk=isiUhr();
    // Ansagen, die ueber mehrere Zuege gelten (zu zweit, Zeichen), kommen je Raetsel nur EINMAL, sonst steht dieselbe Tafel Zug um Zug da.
    const rein=(o,prio,karte,einmal)=>{ const key=prio+"|"+o.u.side+"|"+(einmal||o.u.n+"|"+o.s.d); if(isi.gesehen.has(key))return; isi.gesehen.add(key);
      isi.warte.push(Object.assign({key,prio,t:clk,idx:o.r.fundort,side:o.u.side,wer:[n0(o)]},karte)); };
    const n0=(o)=>o.u.n;
    for(const o of liste){
      const r=o.r; if(!r||r.fundort==null||o.s.idx!==r.fundort)continue;
      const n=o.u.n, pkt=r.punkte?"  +"+r.punkte:"";
      if(o.phase==="ergebnis"&&r.versuch&&r.versuch!=="an"&&!r.hilft){
        const ok=r.ereignis===art.erfolgWort;
        if(ok&&r.klau)rein(o,0,{kopf:n+" schnappt es weg!"+pkt,unter:"angefangen von "+r.klau,farbe:"#f2d75a",ergebnis:true});
        else if(ok)rein(o,r.stufe===3?1:5,{kopf:(r.stufe===3?(ISI_DING_RAUM[isiThema()]||ISI_DING).truhe.wort+" offen!":n+" öffnet")+pkt,unter:r.stufe===3?n:"",farbe:"#8fe39a",ergebnis:true});
        else if(r.aufgegeben)rein(o,2,{kopf:n+" gibt auf",unter:"die Arbeit bleibt liegen",farbe:"#ffb39c"});
        else rein(o,4,{kopf:n+": "+(r.grund||"misslungen"),unter:"Balken fällt auf "+Math.round((r.fn||0)*100)+" %",farbe:"#ffb39c"});
      }
      // Zusammenarbeit wird nur angesagt, wenn jemand wegen eines Fragezeichens gekommen ist, und erst, wenn beide dort stehen.
      else if(o.phase==="suchen"&&r.kommtWegen&&isiDort({side:o.u.side,idx:r.fundort,wer:[r.kommtWegen,n]}))rein(o,1,{kopf:n+" hilft "+r.kommtWegen,unter:"",farbe:"#f2d75a",hilfe:true,wer:[r.kommtWegen,n]},r.fundort+"|"+n);
      else if(o.phase==="suchen"&&r.zeichen==="frage"&&!r.hilft){
        const hilfe=TEILNEHMER.some(x=>x!==o.u&&x.side===o.u.side&&x.runden&&[x.runden[o.s.d],x.runden[o.s.d+1]].some(q=>q&&q.kommtWegen===n));
        rein(o,hilfe?2.5:4.5,{kopf:n+" hängt fest",unter:"",farbe:"#8fc8ff",frage:true},r.fundort+"|"+n);
      }
      // "Dreh raus" nur, wenn der Balken dabei wirklich laeuft und kein Fehlversuch folgt.
      else if(o.phase==="suchen"&&r.zeichen==="ruf"&&(r.fn||0)-(r.fv||0)>0.05&&r.fn<ISI_VOLL
        &&![r,o.u.runden[o.s.d+1]].some(q=>q&&q.fundort===r.fundort&&q.versuch))rein(o,3,{kopf:n+" hat den Dreh raus",unter:"",farbe:"#f2d75a",ruf:true},r.fundort+"|"+n);
      else if(!r.hilft&&o.phase==="gehen"){
        const v=isiUebernimmt(art,liste,o);
        if(v)rein(o,6,{kopf:n+" macht weiter",unter:(v.wer.length>1?"Vorarbeit":"von "+v.wer[0])+": "+Math.round(v.fn*100)+" %",farbe:"#f2efe6"});
      }
    }
  }
  function isiFokus(art,liste,orte){
    const clk=isiUhr();
    if(isi.block!==ispyAnzeigeBlock){ isi.block=ispyAnzeigeBlock; isiFokusNeu(); }
    isiEreignisse(art,liste);
    isi.warte=isi.warte.filter(e=>clk-e.t<=(e.ergebnis?1.2:e.prio===2.5?3*ISI_HALT:1.5*ISI_HALT));
    // Geht am gezeigten Ort etwas auf, kommt der Text sofort, ohne die Kamera zu bewegen.
    const jetzt=isi.fok&&isi.warte.find(e=>e.ergebnis&&e.idx===isi.fok.idx);
    if(jetzt){ isi.warte.splice(isi.warte.indexOf(jetzt),1); isi.fok=Object.assign({},isi.fok,{karte:jetzt}); }
    // Wo wird gerade gearbeitet, und wie voll ist der Balken?
    const tut=new Map();
    for(const o of liste){
      if(o.s.idx==null||(o.phase!=="suchen"&&o.phase!=="ergebnis"))continue;
      const r=o.r||{}, w=(r.fn||0)+(r.zeichen==="ruf"?1:r.zeichen==="frage"?0.3:0)+(r.stufe===3?0.6:0);
      const x=tut.get(o.s.idx); if(!x||w>x.w)tut.set(o.s.idx,{w,side:o.u.side});
    }
    // Laeuft eine Szene, ist sie der Hauptort, bis sie zu Ende ist; ihr Schild ersetzt die Ansage.
    const sz=isiDsFokus();
    if(sz){
      isi.fok={idx:sz.idx,side:sz.side,seit:sz.t0,karte:null};
      return {idx:sz.idx,karte:null,seit:sz.t0,neben:new Set(),hell:(i)=>i===sz.idx};
    }
    let f=isi.fok;
    // Am Ort eines Fragezeichens bleibt die Kamera, bis die Hilfe da ist; die Ansage sagt, wer kommt.
    // Nur solange der, dem geholfen wird, noch dort ist: sonst haelt die Kamera einen leeren Ort fest.
    const kommt=f&&liste.find(o=>o.s.idx===f.idx&&o.r&&o.r.kommtWegen&&o.phase==="gehen"&&liste.some(x=>x.u.side===o.u.side&&x.u.n===o.r.kommtWegen&&x.s.idx===f.idx));
    if(kommt&&f.karte&&f.karte.frage)f.karte=Object.assign({},f.karte,{kopf:kommt.u.n+" kommt zu Hilfe",unter:kommt.r.kommtWegen+" hängt fest",helfer:kommt.u.n,ziel:kommt.r.kommtWegen});
    // Mit der Ankunft wechselt die Ansage von "kommt zu Hilfe" auf "hilft".
    if(f&&f.karte&&f.karte.helfer&&liste.some(o=>o.u.side===f.side&&o.u.n===f.karte.helfer&&o.s.idx===f.idx&&(o.phase==="suchen"||o.phase==="ergebnis")))
      f.karte={kopf:f.karte.helfer+" hilft "+f.karte.ziel,unter:"",farbe:"#f2d75a",hilfe:true,idx:f.idx,side:f.side,wer:[f.karte.ziel,f.karte.helfer],t:f.karte.t};
    const bleibt=!!f&&clk-f.seit<3*ISI_HALT&&(!!kommt||liste.some(o=>o.s.idx===f.idx&&o.wartet));
    if(!f||!orte.has(f.idx)||(!bleibt&&clk-f.seit>=ISI_HALT)){
      const andere=f?1-f.side:0;   // beide Teams etwa gleich oft
      const e=isi.warte.filter(x=>orte.has(x.idx)).sort((a,b)=>a.prio-b.prio||(a.side===andere?0:1)-(b.side===andere?0:1)||a.t-b.t)[0];
      if(e){ isi.warte.splice(isi.warte.indexOf(e),1); f={idx:e.idx,side:e.side,seit:clk,karte:e}; }
      else if(f&&tut.has(f.idx)&&clk-f.seit<2*ISI_HALT){ /* lieber zwei Zuege am selben Ort */ }
      else {
        const b=[...tut].sort((a,b)=>(b[1].w+(b[1].side===andere?0.4:0))-(a[1].w+(a[1].side===andere?0.4:0)))[0];
        if(b)f={idx:b[0],side:b[1].side,seit:clk,karte:null};
      }
      isi.fok=f;
    }
    // Die beiden Nebenorte bleiben stehen, solange der Hauptort derselbe ist; sonst flackert das Licht bei jedem Zugschritt.
    // Waehrend einer Hilfe-Folge gibt es keinen zweiten hellen Ort.
    const hilfe=!!f&&(bleibt||!!(f.karte&&(f.karte.prio===2.5||f.karte.helfer||f.karte.hilfe)));
    let nb=isi.neben;
    if(!nb||nb.ort!==(f?f.idx:null)||nb.block!==ispyAnzeigeBlock||clk<nb.seit||clk-nb.seit>=2*ISI_HALT)
      nb=isi.neben={ort:f?f.idx:null,block:ispyAnzeigeBlock,seit:clk,set:new Set([...tut].filter(([i])=>(!f||i!==f.idx)&&isiImBild(orte,f&&f.idx,i)).sort((a,b)=>b[1].w-a[1].w).slice(0,1).map(([i])=>i))};
    const neben=hilfe?new Set():nb.set;
    return {idx:f?f.idx:null,karte:f?f.karte:null,seit:f?f.seit:0,neben,hell:(i)=>i!=null&&((!!f&&i===f.idx)||neben.has(i))};
  }
  // Ruhige Kamerafahrt zum Hauptort.
  // Liegt Ort `i` ganz im Ausschnitt, den die Kamera am Ort `haupt` zeigt (mit Rand fuer Schild, Balken und Kopfkaesten)?
  function isiImBild(orte,haupt,i){
    const p=orte.get(i), m=haupt!=null?orte.get(haupt):null, z=ISI_ZOOM; if(!p)return false;
    const cx=Math.max(W/2/z,Math.min(W-W/2/z,m?m.x:W/2)), cy=Math.max(H/2/z,Math.min(H-H/2/z,m?m.y-10:H/2));
    return Math.abs(p.x-cx)<=W/2/z-90&&p.y-cy<=H/2/z-40&&cy-p.y<=H/2/z-90;
  }
  function isiFahrt(orte,fok){
    const clk=isiUhr(), p=fok.idx!=null?orte.get(fok.idx):null;
    // Laeuft eine Szene, faehrt die Kamera auf die Beteiligten und so nah heran, dass alle im Bild bleiben.
    const teil=isiDsFokus()?isiSt.liste.filter(o=>o.inSzene):[], R=teil.length?isiDsRahmen(isiDsFokus().fest||teil):null;
    const zz=R?R.z:ISI_ZOOM, mx=R?R.x:p?p.x:W/2, my=R?R.y:p?p.y-10:H/2, ff=isiFreiesFeld(), unten=(H-ff.b+ISI_LEISTE_H)/zz;
    if(!isi.cam||clk<isi.cam.t)isi.cam={x:mx,y:my,z:zz,t:clk};
    const k=1-Math.exp(-(clk-isi.cam.t)*(R?6:2.6));
    const z=(isi.cam.z||ISI_ZOOM)+(zz-(isi.cam.z||ISI_ZOOM))*k;
    const zx=Math.max(W/2/z,Math.min(W-W/2/z,isi.cam.x+(mx-isi.cam.x)*k)), zy=Math.max(H/2/z,Math.min(H-H/2/z+unten,isi.cam.y+(my-isi.cam.y)*k));
    isi.cam={x:zx,y:zy,z,t:clk};
    return {z,x:zx,y:zy};
  }
  // Abdunkeln: volles Licht am Hauptort, etwas weniger an den zwei Nebenorten.
  let isiDunkel=null;
  function isiLicht(orte,fok,laeufer){
    if(!isiDunkel){ isiDunkel=document.createElement("canvas"); isiDunkel.width=W; isiDunkel.height=H; }
    const g=isiDunkel.getContext("2d");
    g.globalCompositeOperation="source-over"; g.clearRect(0,0,W,H); g.fillStyle="rgba(3,5,10,"+(isiDsFokus()&&["duell","zoff","eigenrempler","solo"].includes(isiDsFokus().z.art)?0.66:0.36)+")"; g.fillRect(0,0,W,H);   // beim Duell tritt alles andere zurueck
    g.globalCompositeOperation="destination-out";
    for(const i of [fok.idx,...fok.neben]){
      const p=i!=null&&orte.get(i); if(!p)continue;
      const haupt=i===fok.idx, rad=haupt?135:105, v=g.createRadialGradient(p.x,p.y-12,rad*0.45,p.x,p.y-12,rad);
      v.addColorStop(0,"rgba(0,0,0,"+(haupt?1:0.75)+")"); v.addColorStop(1,"rgba(0,0,0,0)");
      g.fillStyle=v; g.beginPath(); g.arc(p.x,p.y-12,rad,0,6.2832); g.fill();
    }
    for(const o of laeufer){
      const v=g.createRadialGradient(o.x,o.y-22,14,o.x,o.y-22,52); v.addColorStop(0,"rgba(0,0,0,.85)"); v.addColorStop(1,"rgba(0,0,0,0)");
      g.fillStyle=v; g.beginPath(); g.arc(o.x,o.y-22,52,0,6.2832); g.fill();
    }
    ctx.drawImage(isiDunkel,0,0);
  }
  // Die eine Ansage zum Hauptort; gezeigt wird sie in der Satzleiste unten (isiLeiste).
  // Ein Einblender steht nur, solange alle Genannten wirklich an diesem Ort sind (angekommen, nicht schon weitergelaufen).
  function isiDort(a){
    return (a.wer||[]).every(n=>isiSt.liste.some(o=>o.u.side===a.side&&o.u.n===n&&o.s.idx===a.idx&&o.phase!=="start"
      &&(o.phase!=="gehen"||Math.hypot(o.x-o.s.ziel.x,o.y-o.s.ziel.y)<24)));
  }
  // Geoeffnete Raetsel einer Seite ueber alle Hallen, nur aus gezeigten Zuegen.
  function isiGeoeffnet(art,liste,side){
    const offen=new Set();
    for(const o of liste){
      if(o.u.side!==side||!o.u.runden)continue;
      const ende=Math.min(isiGezeigt(o),o.u.runden.length-1);
      for(let ri=0;ri<=ende;ri++){ const r=o.u.runden[ri]; if(r&&r.fundort!=null&&r.ereignis===art.erfolgWort)offen.add(ri+":"+r.fundort); }
    }
    return offen.size;
  }
  function isiAnsage(orte,fok){
    const a=fok.karte, p=a&&orte.get(a.idx); if(!p||!isiDort(a))return null;
    if(a.weg)return null;
    // "Dreh raus" verschwindet sofort, wenn an dem Raetsel entschieden wird oder der Balken steht.
    if(a.ruf&&(isiSt.liste.some(o=>o.s.idx===a.idx&&o.phase==="ergebnis"&&o.r&&o.r.versuch&&o.r.versuch!=="an")
      ||isiTruhe(BUEHNE_ART["i-spy"],isiSt.liste,a.idx,{stufe:1}).fortschritt>=ISI_VOLL-0.001)){ a.weg=true; return null; }
    return {satz:a.kopf+(a.unter?" – "+a.unter:""),farbe:a.farbe};
  }
  // Tempo-Zeichen aus der Rechnung (r.zeichen): "ruf" = laeuft gerade schneller, "frage" = haengt gerade.
  function isiZeichen(o,hell){
    if(o.still||(o.stumm&&!o.frageSzene))return;
    const z=o.wartet||o.frageSzene?"frage":o.r&&o.r.zeichen==="frage"&&o.r.geloest?null:o.r&&o.r.zeichen; if(!z||(!o.frageSzene&&(o.s.idx!==o.r.fundort||o.phase==="start"||o.phase==="idle")))return;
    const clk=isiUhr(), ruf=z==="ruf", auf=Math.min(1,(o.alter)/0.3);
    const y=o.y-68-(ruf?Math.sin(auf*Math.PI)*9:Math.sin(clk*2.2+o.u.id)*3);
    ctx.save(); ctx.globalAlpha=hell?1:0.6; isiText(ruf?"!":"?",o.x,y,ruf?"#ffd21f":"#8fc8ff",hell?26:19,"800"); ctx.restore();
  }

  // ---------------- EINE SZENE NACHEINANDER (29.12., ohne gemeinsame Raetsel) ----------------
  // Die Rechnung laesst alle Sucher gleichzeitig handeln. Das Bild zeigt immer nur EINE Handlung: eine Figur vom Losgehen bis zum
  // Ergebnis, die Kamera nah dran, nur die Beteiligten beschriftet, darunter ein Satz. Ein Schubser draengt sich vor.
  const ISI_REGIE_ZOOM=1.8, ISI_LEISTE_H=58;
  function isiRegie(liste,orte){
    const clk=isiUhr(); let g=isi.reg;
    if(g&&(g.block!==ispyAnzeigeBlock||clk<g.seit))g=null;
    let o=g&&liste.find(x=>x.u===g.u);
    // Vordraengen duerfen sich nur die Schubser mit Folgen (Treffer, Foul); Ausweichen und Gerangel kommen haeufig und zeigen sich,
    // wenn die Kamera ohnehin dort ist -- sonst stuende Zug um Zug derselbe Satz da.
    const stoss=liste.find(x=>x.stoss&&x.stoss.S.rolle==="taeter"&&(x.stoss.S.ausgang==="treffer"||x.stoss.S.ausgang==="foul")&&x.stoss.c<0.6&&orte.has(x.s.idx));
    const drin=!!(o&&o.stoss);
    const durch=!o||o.s.d!==g.d||clk-g.seit>3*ISI_HALT||(o.phase==="ergebnis"&&o.alter-o.z.ende>0.55&&clk-g.seit>1.4);
    let neu=null;
    if(stoss&&!drin&&(!g||stoss.u!==g.u)&&(durch||clk-g.seit>0.5))neu=stoss;
    else if(durch){
      const kann=liste.filter(x=>x.r&&x.s.idx!=null&&orte.has(x.s.idx)&&(x.phase==="gehen"||x.phase==="suchen"));
      // Am liebsten jemand, der gerade erst losgeht: dann sieht man die ganze Handlung. Beide Teams abwechselnd.
      const rang=(x)=>(x.phase==="gehen"&&x.alter<0.35?0:10)+(x.r.schubs&&(x.r.schubs.ausgang==="treffer"||x.r.schubs.ausgang==="foul")?0:x.r.stufe===3?1:x.r.stufe===2?2:3)
        +(g&&x.u.side===g.side?0.6:0)+(g&&x.u===g.u?5:0)+x.alter*0.1;
      neu=kann.sort((a,b)=>rang(a)-rang(b))[0]||null;
    }
    if(neu){ g={u:neu.u,side:neu.u.side,d:neu.s.d,idx:neu.s.idx,seit:clk,block:ispyAnzeigeBlock}; o=neu; }
    isi.reg=g;
    if(!g||!o){ for(const x of liste)x.szene=false; return null; }
    const nah=isiNah(o), partner=nah?o.stoss.gegner:null;
    // Waehrend des Schubsers sind nur die zwei Beteiligten deutlich, auch wenn weitere am selben Fundort stehen.
    for(const x of liste)x.szene=x===o||x===partner||(!nah&&x.s.idx===g.idx&&x.phase!=="start"&&x.phase!=="gehen");
    return {o,idx:g.idx,partner,neben:new Set()};
  }
  // Stehen die zwei des Schubsers JETZT im Bild nebeneinander? Nur dann nennt der Satz beide (nicht beim Anlauf oder Rueckweg).
  const ISI_NAH=62;
  function isiNah(o){ const s=o&&o.stoss; return !!s&&s.c>=0.3&&s.c<=0.85&&Math.hypot(o.x-s.gegner.x,o.y-s.gegner.y)<=ISI_NAH; }
  // Freies Feld der Leinwand zwischen Punktestand und Spielerlisten (in Leinwand-Koordinaten).
  function isiFreiesFeld(){
    const hud=isiHudFlaechen({l:0,r:W,t:0,b:H});
    let l=0,r=W,t=0;
    for(const h of hud){ if(h.spalte==="l")l=Math.max(l,h.r); else if(h.spalte==="r")r=Math.min(r,h.l); else if(h.b<H*0.55)t=Math.max(t,h.b); }
    return {l,r,t,b:H*0.855};
  }
  // Nah auf Handelnden UND Ziel; die Mitte liegt im freien Feld, nicht unter einem Anzeigefeld.
  function isiRegieFahrt(orte,reg){
    const clk=isiUhr(), p=reg&&orte.get(reg.idx), o=reg&&reg.o, f=isiFreiesFeld();
    let mx=W/2, my=H/2, zz=1;
    if(p){
      const a=reg.partner||o, xs=[o.x,a.x,p.x-60,p.x+60], ys=[o.y-55,a.y-55,p.y-50,o.y+18,a.y+18,p.y+24];
      const x0=Math.min(...xs)-30, x1=Math.max(...xs)+30, y0=Math.min(...ys), y1=Math.max(...ys);
      zz=Math.max(1.15,Math.min(ISI_REGIE_ZOOM,(f.r-f.l)/(x1-x0),(f.b-ISI_LEISTE_H-f.t)/(y1-y0)));
      mx=(x0+x1)/2-((f.l+f.r)/2-W/2)/zz; my=(y0+y1)/2-((f.t+f.b-ISI_LEISTE_H)/2-H/2)/zz;
    }
    if(!isi.cam||clk<isi.cam.t)isi.cam={x:mx,y:my,z:zz,t:clk};
    const k=1-Math.exp(-(clk-isi.cam.t)*10);
    const z=(isi.cam.z||1)+(zz-(isi.cam.z||1))*k;
    const x=Math.max(W/2/z,Math.min(W-W/2/z,isi.cam.x+(mx-isi.cam.x)*k)), y=Math.max(H/2/z,Math.min(H-H/2/z+(H-f.b+ISI_LEISTE_H)/z,isi.cam.y+(my-isi.cam.y)*k));   // unten darf die Halle hinter der Satzleiste enden
    isi.cam={x,y,z,t:clk};
    return {z,x,y};
  }
  // Was an diesem Platz im Bild steht (dasselbe Moebel wie gezeichnet) -- Satz und Schild nennen es beim Namen.
  const ISI_DING=Object.freeze({truhe:{wort:"Tresor",hin:"zum Tresor",tut:"knackt am Tresor"},tuer:{wort:"Tor",hin:"zum Tor",tut:"bricht das Tor auf",n:1},
    schreibtisch:{wort:"Schreibtisch",hin:"zum Schreibtisch",tut:"durchsucht den Schreibtisch"},aktenschrank:{wort:"Aktenschrank",hin:"zum Aktenschrank",tut:"durchwühlt den Aktenschrank"},
    verhoer:{wort:"Zeuge",hin:"zum Zeugen",tut:"verhört den Zeugen"}});
  const ISI_DING_RAUM=Object.freeze({
    horror:Object.freeze({truhe:{wort:"Sarkophag",hin:"zum Sarkophag",tut:"stemmt am Sarkophag"},tuer:{wort:"Grufttor",hin:"zum Grufttor",tut:"bricht das Grufttor auf",n:1},
      schreibtisch:{wort:"Altar",hin:"zum Altar",tut:"durchsucht den Altar"},aktenschrank:{wort:"Käfig",hin:"zum Käfig",tut:"knackt den Käfig"},verhoer:{wort:"Gerippe",hin:"zum Gerippe",tut:"befragt das Gerippe",n:1}}),
    aztec:Object.freeze({truhe:{wort:"Sonnenschrein",hin:"zum Sonnenschrein",tut:"knackt den Sonnenschrein"},tuer:{wort:"Steintor",hin:"zum Steintor",tut:"bricht das Steintor auf",n:1},
      schreibtisch:{wort:"Opfertisch",hin:"zum Opfertisch",tut:"durchsucht den Opfertisch"},aktenschrank:{wort:"Kalenderstein",hin:"zum Kalenderstein",tut:"dreht am Kalenderstein"},verhoer:{wort:"Orakelkopf",hin:"zum Orakelkopf",tut:"befragt den Orakelkopf"}}),
    museum:Object.freeze({truhe:{wort:"Reliquienschrein",hin:"zum Reliquienschrein",tut:"knackt den Reliquienschrein"},tuer:{wort:"Portal",n:1,hin:"zum Portal",tut:"bricht das Portal auf"},
      schreibtisch:{wort:"Schaukasten",hin:"zum Schaukasten",tut:"durchsucht den Schaukasten"},aktenschrank:{wort:"Glasschrank",hin:"zum Glasschrank",tut:"knackt den Glasschrank"},verhoer:{wort:"Rüstungswächter",hin:"zum Rüstungswächter",tut:"befragt den Rüstungswächter"}}),
    lostplace:Object.freeze({truhe:{wort:"Rostsafe",hin:"zum Rostsafe",tut:"knackt am Rostsafe"},tuer:{wort:"Bunkertor",n:1,hin:"zum Bunkertor",tut:"bricht das Bunkertor auf"},
      schreibtisch:{wort:"Steuerpult",n:1,hin:"zum Steuerpult",tut:"durchsucht das Steuerpult"},aktenschrank:{wort:"Spind",hin:"zum Spind",tut:"knackt den Spind"},verhoer:{wort:"Rollstuhl",hin:"zum Rollstuhl",tut:"befragt die Puppe im Rollstuhl"}}),
    ruinengarten:Object.freeze({truhe:{wort:"Wurzelschrein",hin:"zum Wurzelschrein",tut:"knackt am Wurzelschrein"},tuer:{wort:"Rankentor",n:1,hin:"zum Rankentor",tut:"bricht das Rankentor auf"},
      schreibtisch:{wort:"Steintisch",hin:"zum Steintisch",tut:"durchsucht den Steintisch"},aktenschrank:{wort:"Hohlbaum",hin:"zum Hohlbaum",tut:"durchsucht den Hohlbaum"},verhoer:{wort:"Wasserspeier",hin:"zum Wasserspeier",tut:"befragt den Wasserspeier"}}),
  });
  function isiDing(art,side,idx){
    const f=(ISPY_RAEUME[ISPY_RAUM_AKTIV[side]]||art.fundorte)[idx]||art.fundorte[idx];
    const a=ispyMoebelArt(f), r=isiThema();
    return (ISI_DING_RAUM[r]&&ISI_DING_RAUM[r][a])||ISI_DING[a]||ISI_DING.verhoer;
  }
  // Welches Moebel am Platz steht: im gemeinsamen Spiel folgt es dem Raetsel (Stufe 3 immer die Truhe), sonst dem Fundort.
  const isiGemArt=(stufe,f)=>stufe===3?"truhe":f.art==="verhoer"?"verhoer":f.art==="logik"?"schreibtisch":f.bild==="tuer"?"tuer":"aktenschrank";
  // Ticker und Grossband aus der Rechnung nennen "Tresor" und Notiz/Akte: nur die Anzeige setzt den Namen des sichtbaren Moebels ein.
  function isiRaumText(side,r,txt){
    if(!txt||!r||r.fundort==null)return txt;
    const art=BUEHNE_ART["i-spy"], gem=ISPY_GEMEINSAM_SPIEL;
    const f=(ISPY_RAEUME[ISPY_RAUM_AKTIV[gem?0:side]]||art.fundorte)[r.fundort]||art.fundorte[r.fundort];
    if(!f)return txt;
    const a=gem?isiGemArt(r.stufe||1,f):ispyMoebelArt(f), d=(ISI_DING_RAUM[isiThema()]||ISI_DING)[a]||ISI_DING.verhoer;
    const akk=(d.n?"das ":"den ")+(d.wort==="Zeuge"?"Zeugen":d.wort);
    return txt.replace(/den Tresor/g,akk).replace(/am Tresor/g,"am "+(d.wort==="Zeuge"?"Zeugen":d.wort))
      .replace(/\((Logik|Verhör|Mechanik), Stufe ([12])/g,"("+d.wort+", $1, Stufe $2");
  }
  // Der eine Satz zur gezeigten Handlung: wer tut was, und was bringt es. Das Ergebnis erst, wenn es im Bild ist.
  function isiSatz(art,reg){
    if(!reg)return null;
    const o=reg.o, r=o.r, n=o.u.n, team=VEREIN[o.u.side].name;
    if(isiNah(o)){
      const S=o.stoss.S, a=S.rolle==="taeter"?n:o.stoss.gegner.u.n, v=S.rolle==="taeter"?o.stoss.gegner.u.n:n;
      return {treffer:a+" schubst "+v+" vom Platz weg!",ausgewichen:v+" weicht "+a+" aus.",abgeprallt:a+" will "+v+" wegdrängen und prallt ab.",
        haenger:a+" und "+v+" rangeln um den Platz.",foul:"Foul von "+a+" an "+v+"!"}[S.ausgang]||null;
    }
    if(!r)return null;
    const wert=ispyPunkte(r.stufe||1), was_=isiDing(art,o.u.side,reg.idx);
    if(o.phase==="gehen")return n+" ("+team+") geht "+was_.hin+". Es geht um "+wert+" Punkte.";
    if(o.phase==="suchen"||o.phase==="start")return n+" "+was_.tut+" …";
    const ok=r.ereignis===art.erfolgWort;
    // Ohne Fund, aber mit Teilpunkten ist es ein Fortschritt, kein "uebersieht".
    const was=n+" "+(ok?art.erfolgWort:r.grund?"scheitert: "+r.grund:r.punkte>0?"kommt voran":r.ereignis||art.failWort);
    return was+(r.punkte>0?": +"+r.punkte+" Punkte für "+team+".":" – keine Punkte.");
  }
  // Der Stand, den die Anzeige der App oben GERADE ZEIGT (sie holt ihn viertelsekuendlich): unten muss dieselbe Zahl stehen.
  // Ohne App (Testansicht) null, dann zaehlt die laufende Summe.
  function isiStandOben(){
    if(typeof document==="undefined"||!document.querySelector)return null;
    const z=[".pt.h",".pt.g"].map(k=>{ const e=document.querySelector(".oly-hud-erlebnis .hud.sb "+k), t=e?String(e.textContent||"").trim():""; return /^\d+$/.test(t)?+t:null; });
    return z[0]==null||z[1]==null?null:z;
  }
  // Satzleiste unten (ungezoomt): oben die Handlung, darunter immer die Fuehrung.
  function isiLeiste(satz,farbeSatz){
    if(!TEILNEHMER.length)return;
    const f=isiFreiesFeld(), pkt=isiStandOben()||[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0));
    const vorn=pkt[0]===pkt[1]?null:pkt[0]>pkt[1]?0:1;
    const stand=vorn==null?"Gleichstand "+pkt[0]+" : "+pkt[1]: "Führung: "+VEREIN[vorn].name+", +"+Math.abs(pkt[0]-pkt[1])+" ("+pkt[vorn]+" : "+pkt[1-vorn]+")";
    const cx=(f.l+f.r)/2, breit=f.r-f.l-24;
    let px=22; setzeFont(ctx,"800 "+px+"px "+ISI_SCHRIFT);
    while(satz&&px>15&&ctx.measureText(satz).width>breit-24){ px--; setzeFont(ctx,"800 "+px+"px "+ISI_SCHRIFT); }
    let w=satz?ctx.measureText(satz).width:0;
    setzeFont(ctx,"700 18px "+ISI_SCHRIFT); w=Math.min(breit,Math.max(w,ctx.measureText(stand).width)+32);
    const h=satz?58:29, y=f.b-h;
    isiTafel(cx-w/2,y,w,h,vorn==null?"rgba(255,255,255,.4)":css(vorn===0?"--home":"--away"));
    if(satz)isiText(satz,cx,y+18,farbeSatz||"#ffffff",px,"800");
    isiText(stand,cx,y+h-14,vorn==null?"#dfe4ee":css(vorn===0?"--home":"--away"),18,"700");
  }

  // ---------------- Ein Bild ----------------
  const isiSt={liste:[],orte:null,zoom:1,thema:"archiv"};
  function ispyIsoZeichnen(art){
    const uhr=typeof document!=="undefined"&&document.getElementById("ispyZugUhr");   // Zug-Anzeige unter den Punktestand, nicht mitten in die Halle
    if(uhr&&uhr.classList)uhr.classList.add("iso");
    isiBilderStart();
    ispyHalleAnwenden();
    ispyRaumTon();
    const thema=isiThema();
    if(!TEILNEHMER.length){ ctx.drawImage(isiHintergrund(thema),0,0); isiDekoBewegt(ISI_HALLE[thema]); return; }
    const orte=isiOrte(art), liste=isiFigurenStand(art,orte);
    const farben=[css("--home"),css("--away")];
    const clk=isiUhr();
    isiSt.liste=liste; isiSt.orte=orte; isiSt.thema=thema;
    const gem=ISPY_GEMEINSAM_SPIEL;
    const fok=gem?isiFokus(art,liste,orte):null, hell=(i)=>!fok||fok.hell(i);
    const reg=gem?null:isiRegie(liste,orte);
    const zoom=gem?isiFahrt(orte,fok):isiRegieFahrt(orte,reg); isiSt.zoom=zoom?zoom.z:1; isiSt.fokus=fok?{idx:fok.idx,seit:fok.seit,karte:fok.karte?fok.karte.kopf:null,neben:[...fok.neben]}:null;
    isiSt.regie=reg?{n:reg.o.u.n,side:reg.o.u.side,idx:reg.idx,phase:reg.o.phase,satz:isiSatz(art,reg)}:null;
    const imBild=(o)=>gem?o.phase!=="idle"&&o.phase!=="start"&&hell(o.s.idx):o.szene;   // nur wer gerade handelt, wird beschriftet
    ctx.save();
    if(zoom){ ctx.translate(W/2,H/2); ctx.scale(zoom.z,zoom.z); ctx.translate(-zoom.x,-zoom.y); }
    ctx.drawImage(isiHintergrund(thema),0,0);
    isiDekoBewegt(ISI_HALLE[thema]);

    const belegt=[];                                                    // Flaechen, die keine Beschriftung verdecken darf
    const sicht=zoom?{l:zoom.x-W/2/zoom.z,r:zoom.x+W/2/zoom.z,t:zoom.y-H/2/zoom.z,b:zoom.y+H/2/zoom.z}:{l:0,r:W,t:0,b:H};
    const hud=isiHudFlaechen(sicht);
    for(const h of hud)belegt.push(h);
    const dinge=[];                                                     // Moebel und Figuren, nach Tiefe sortiert
    const raeume=[0,1].map(s=>ISPY_RAEUME[ISPY_RAUM_AKTIV[s]]||art.fundorte);
    const schilder=[];
    for(const [idx,p] of orte){
      // Lichtinsel und je Fach eine Bodenraute in Teamfarbe
      const g=ctx.createRadialGradient(p.x,p.y+4,6,p.x,p.y+4,96);
      g.addColorStop(0,"rgba(255,214,150,.17)"); g.addColorStop(1,"rgba(255,214,150,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(p.x,p.y+4,96,48,0,0,6.2832); ctx.fill();
      const faecher=[];
      if(gem){
        const f=raeume[0][idx]||art.fundorte[idx], fach={x:p.x,y:p.y}, t=isiTruhe(art,liste,idx,f);
        // Der Gegenstand folgt dem RAETSEL, das gerade daliegt (Stufe wechselt je Nachfuellung), nicht dem Platz: Stufe 3 ist
        // immer die Truhe, sonst Stuhl (Verhoer), Schreibtisch (Raetsel), Tor bzw. Schrank (Schloss).
        const moebel=isiGemArt(t.stufe,f);
        const name=isiMoebelName(moebel,t.offen,t.fortschritt);
        faecher.push({side:t.side,f,fach,stufe:t.stufe,offen:t.offen,fortschritt:t.fortschritt,laeuft:t.laeuft,t});
        ctx.save(); ctx.globalAlpha=!hell(idx)?0.07:t.laeuft?0.55:0.3; ctx.fillStyle=t.side==null?"#c9bfa6":farben[t.side]; isiRaute(fach.x,fach.y+9,31,15.5); ctx.fill();
        ctx.globalAlpha=hell(idx)?0.9:0.18; ctx.strokeStyle=ctx.fillStyle; ctx.lineWidth=1.3; ctx.stroke(); ctx.restore();
        const mim=isiMimicBild(art,liste,idx,null,moebel);
        dinge.push({y:fach.y+10,zeichne:()=>{ if(mim<0||!isiMimic(fach.x,fach.y,mim))isiMoebel(fach.x,fach.y,name,t.offen&&moebel==="verhoer",t.laeuft?t.fortschritt:0); }});
        belegt.push({l:fach.x-28,r:fach.x+28,t:fach.y-40,b:fach.y+14});
      }
      else for(const side of [0,1]){
        if(!p.aktiv[side])continue;
        const f=raeume[side][idx]||art.fundorte[idx], fach=isiFach(p,side), stand=isiFachStand(art,liste,side,idx);
        const am=liste.filter(o=>o.u.side===side&&o.s.idx===idx&&o.phase==="suchen");
        let offen=!!(stand&&stand.offen), fortschritt=stand&&!stand.offen?stand.fn:0, stufe=stand?stand.stufe:f.stufe, laeuft=false;
        if(am.length){
          const o=am[am.length-1], r=o.r, q=Math.max(0,Math.min(1,(o.alter-o.z.geh)/Math.max(0.01,o.z.ende-o.z.geh)));
          offen=false; laeuft=true; stufe=r.stufe||stufe;
          fortschritt=r.fv!=null&&r.fn!=null?r.fv+(r.fn-r.fv)*q:(r.ereignis===art.erfolgWort?q:Math.min(q,0.86));
          // ruhig: beim Knackversuch bleibt der Balken bis zum Ergebnis voll (kein Vorwegnehmen eines Fehlversuchs).
          if(r.versuch==="erg")fortschritt=1; else if(r.versuch)fortschritt=r.fv+(1-r.fv)*(r.versuch==="an"?Math.min(1,q*1e6/0.6):q);
        }
        faecher.push({side,f,fach,stufe,offen,fortschritt,laeuft});
        ctx.save(); ctx.globalAlpha=laeuft?0.55:0.3; ctx.fillStyle=farben[side]; isiRaute(fach.x,fach.y+9,29,14.5); ctx.fill();
        ctx.globalAlpha=0.9; ctx.strokeStyle=farben[side]; ctx.lineWidth=1.3; ctx.stroke(); ctx.restore();
        const moebel=ispyMoebelArt(f), name=isiMoebelName(moebel,offen,fortschritt);
        const mim=isiMimicBild(art,liste,idx,side,moebel);
        dinge.push({y:fach.y+10,zeichne:()=>{ if(mim<0||!isiMimic(fach.x,fach.y,mim))isiMoebel(fach.x,fach.y,name,offen&&moebel==="verhoer",laeuft?fortschritt:0); }});
        belegt.push({l:fach.x-28,r:fach.x+28,t:fach.y-40,b:fach.y+14});
      }
      schilder.push({p,faecher});
    }
    // Beweistische
    for(const side of [0,1]){
      const x=side===0?66:W-66, y=392;
      const funde=isiFunde(art,liste,side);
      dinge.push({y,zeichne:()=>{
        if(!ISI_EIGEN.includes(isiThema())){ ctx.fillStyle="rgba(0,0,0,.36)"; ctx.beginPath(); ctx.ellipse(x,y,48,12,0,0,6.2832); ctx.fill(); }
        const tisch=isiBild("ablagetisch"), blatt=isiBild("zettel");
        if(tisch&&!ISI_EIGEN.includes(isiThema()))ctx.drawImage(tisch,x-45,y-48,90,56);
        const n=Math.min(6,funde.stufen[1]+funde.stufen[2]+funde.stufen[3]);
        if(blatt)for(let i=0;i<n;i++)ctx.drawImage(blatt,x-30+(i%3)*19,y-38-Math.floor(i/3)*5,23,14);
      }});
      belegt.push({l:x-50,r:x+50,t:y-92,b:y+10});
    }
    // Figuren
    for(const o of liste){
      const s=o.s, dx=s.ziel.x-s.von.x, dy=s.ziel.y-s.von.y, geht=o.phase==="gehen"&&Math.hypot(dx,dy)>6;
      let k8=2;
      if(o.stoss&&o.stoss.c<0.85){ const g=o.stoss.gegner; k8=g.x>=o.x?0:4; }
      else if(o.blickZu)k8=isiK8(o.blickZu.x-o.x,o.blickZu.y-o.y);
      else if(o.dreht)k8=isiK8(o.s.ziel.x-o.x,o.s.ziel.y-o.y);   // erst hinschauen, dann loslaufen
      else if(geht)k8=isiK8(dx,dy);
      else if(o.phase==="suchen"||(o.phase==="gehen"&&s.idx!=null))k8=(ISPY_GEMEINSAM_SPIEL&&orte.has(s.idx)?o.x<orte.get(s.idx).x:o.u.side===0)?7:5;
      else if(s.d<0)k8=o.u.side===0?1:3;
      if(ISPY_GEMEINSAM_SPIEL&&!geht&&o.phase!=="suchen"){
        const dieb=liste.find(x=>x.u.side!==o.u.side&&x.phase==="ergebnis"&&x.r&&x.r.klau&&x.alter-x.z.ende<1.4&&x.r.klau.split(", ").includes(o.u.n));
        if(dieb)k8=isiK8(dieb.x-o.x,dieb.y-o.y);
      }
      if(ISPY_GEMEINSAM_SPIEL&&o.phase==="idle"&&s.d>=0&&s.schaut!=null&&orte.has(s.schaut))k8=isiK8(orte.get(s.schaut).x-o.x,orte.get(s.schaut).y-o.y);
      // In der Szene gilt nur der Blick zum Gegner: kein Raetsel und kein Dieb daneben zieht ihn weg.
      if(o.inSzene&&o.blickZu)k8=isiK8(o.blickZu.x-o.x,o.blickZu.y-o.y);
      o.ring=o.phase==="ergebnis"&&o.r&&o.r.versuch&&o.r.versuch!=="an"?(o.r.ereignis===art.erfolgWort?"#8fe39a":"#ff8a6a"):null;
      o.k8=k8; o.geht=geht||!!(o.stoss&&Math.abs(o.dx)+Math.abs(o.dy)>2);
      o.zx=0; o.zy=o.pose&&o.zy?o.zy:(ISPY_GEMEINSAM_SPIEL?0:Math.sin(clk*5+o.u.id)*0.7);   // gemeinsam: nichts wippt in der Luft
      o.still=!!isiDsFokus()&&!o.inSzene;
      o.blass=o.still||(!gem&&!!reg&&!o.szene);
      if(reg&&o===reg.o)o.ring="#f2d75a";
      if(o.phase==="ergebnis"&&!o.inSzene){
        const a=o.alter-o.z.ende, ok=o.r&&o.r.ereignis===art.erfolgWort, wenig=o.r&&(o.r.ruhe?!!o.r.versuch:o.r.fv!=null&&(o.r.fn-o.r.fv)<0.15);
        if(ok&&a<0.4)o.zy-=Math.sin(a/0.4*Math.PI)*12;
        else if(!ok&&wenig&&a<0.35)o.zx=Math.sin(a*40)*3;
      }
      dinge.push({y:o.y+(o.stoss?1:0),zeichne:()=>{ ctx.save(); if(o.blass)ctx.globalAlpha=0.28; isiFigur(o,o.k8,o.geht); ctx.restore(); }});
      belegt.push({l:o.x-15,r:o.x+15,t:o.y-50,b:o.y+9,o});
      // Portraet ueber Figuren ohne eigenes Bild (Gesichtsmarke): kein Schild und kein Name darueber.
      if(ohneEigeneFigur(o.u.n))belegt.push({l:o.x-15,r:o.x+15,t:o.y-94,b:o.y-50,marke:true});
    }
    // Wege: waehrend "gehen" gestrichelt bis zum Fach (gelb bei Reaktion auf einen gegnerischen Fund).
    ctx.save(); ctx.lineCap="round";
    for(const o of liste){
      if(o.phase!=="gehen"||!o.geht||isiDsFokus()||(!gem&&!o.szene))continue;
      ctx.strokeStyle=o.r&&o.r.reaktion?"#f2d75a":farben[o.u.side]; ctx.globalAlpha=0.75; ctx.lineWidth=2.2; ctx.setLineDash([6,5]); ctx.lineDashOffset=-clk*30;
      ctx.beginPath(); ctx.moveTo(o.x,o.y+1); ctx.lineTo(o.s.ziel.x,o.s.ziel.y+1); ctx.stroke();
    }
    ctx.restore();
    dinge.sort((a,b)=>a.y-b.y);
    for(const d of dinge)d.zeichne();
    if(gem)isiLicht(orte,fok,liste.filter(o=>o.inSzene||(o.r&&o.r.kommtWegen&&o.phase==="gehen")));
    else if(reg)isiLicht(orte,reg,liste.filter(o=>o.szene));

    // ---- Fundort-Schilder: Sterne, Faehigkeit und Punktwert; darunter der Balken je Fach ----
    const frei=(k,selbst)=>belegt.reduce((a,o)=>(selbst&&o.o===selbst)?a:a+(o.marke?4:1)*Math.max(0,Math.min(k.r,o.r)-Math.max(k.l,o.l))*Math.max(0,Math.min(k.b,o.b)-Math.max(k.t,o.t)),0);
    if(gem)for(const {p,faecher} of schilder)if(faecher.length&&hell(p.idx)){ const x=faecher[0].fach.x, y=faecher[0].fach.y+17; belegt.push({l:x-36,r:x+64,t:y-3,b:y+10}); }
    const szene=isiDsFokus(), nurBalken=szene&&isi.ds.nach===szene?szene.idx:null;
    for(const {p,faecher} of schilder){
      if(!faecher.length||(szene&&p.idx!==nurBalken)||(!gem&&(!reg||p.idx!==reg.idx)))continue;
      const zeile=(fc)=>(gem?(ISI_EIGEN.includes(isiThema())||fc.stufe===3?((ISI_DING_RAUM[isiThema()]||ISI_DING)[isiGemArt(fc.stufe,fc.f)].wort):ISI_WORT[fc.f.art]||"Rätsel"):isiDing(art,fc.side,p.idx).wort)+" · "+ispyPunkte(fc.stufe)+(gem?"":" Punkte");
      const gleich=faecher.length<2||zeile(faecher[0])===zeile(faecher[1]);
      for(const fc of !hell(p.idx)||szene?[]:!gem?faecher.filter(c=>c.side===reg.o.u.side):gleich?[faecher[0]]:faecher){
        const sterne="★".repeat(Math.max(1,Math.min(3,(!gem&&reg.o.r&&reg.o.r.stufe)||fc.stufe||1))), text=zeile(!gem&&reg.o.r?Object.assign({},fc,{stufe:reg.o.r.stufe||fc.stufe}):fc);
        setzeFont(ctx,"700 11px "+ISI_SCHRIFT);
        const w=ctx.measureText(sterne+"  "+text).width+10, cx=gleich||!gem?p.x:fc.fach.x+(fc.side===0?-8:8);
        const kasten=[[0,-54],[0,-66],[0,19],[-34,-58],[34,-58],[0,-80],[0,30],[-44,19],[44,19],[0,-112],[-(w/2+30),-70],[w/2+30,-70],[-(w/2+30),-40],[w/2+30,-40],[0,46]].map(([dx,dy])=>({l:cx+dx-w/2,r:cx+dx+w/2,t:p.y+dy,b:p.y+dy+14}));
        let k=kasten[0], beste=Infinity; for(const q of kasten){ const d=frei(q); if(d<beste){ beste=d; k=q; } if(!d)break; }
        belegt.push(k); k.schild=true;
        isiTafel(k.l,k.t,w,14,gleich||!gem?"rgba(242,215,90,.6)":farben[fc.side]);
        ctx.textBaseline="middle"; ctx.textAlign="left"; setzeFont(ctx,"700 11px "+ISI_SCHRIFT);
        ctx.fillStyle="#f2d75a"; ctx.fillText(sterne,k.l+5,k.t+7.5); ctx.fillStyle="#eee8d8"; ctx.fillText("  "+text,k.l+5+ctx.measureText(sterne).width,k.t+7.5);
      }
      if(gem){
        const fc=faecher[0], x=fc.fach.x, y=fc.fach.y+17;
        if(!hell(p.idx)){
          if(fc.t.fehl>0)isiDaneben(x,y);
          // gedaempft: duenner Balken ohne Zahl
          if(!fc.offen&&fc.fortschritt>0.001){ const t=fc.t, v=t.c[0]+t.c[1], voll=44*Math.min(1,t.fortschritt), h=v>1e-6?voll*t.c[0]/v:t.side===1?0:voll;
            ctx.save(); ctx.globalAlpha=0.6; ctx.fillStyle="rgba(8,10,14,.85)"; ctx.fillRect(x-23,y,46,4); ctx.fillStyle=farben[0]; ctx.fillRect(x-22,y+0.5,h,3); ctx.fillStyle=farben[1]; ctx.fillRect(x-22+h,y+0.5,voll-h,3); ctx.restore(); }
        }
        else if(fc.offen)isiText("✔ offen",x,y+3,"#8fe39a",12,"800");
        else if(fc.fortschritt>0.001||fc.laeuft)isiBalken(x,y,fc.t,farben);
        continue;
      }
      for(const fc of faecher){
        const x=fc.fach.x-22, y=fc.fach.y+15;
        if(fc.offen){ isiText("✔",fc.fach.x,y+2,"#8fe39a",13,"800"); continue; }
        if(!(fc.fortschritt>0.001)&&!fc.laeuft)continue;
        ctx.fillStyle="rgba(8,10,14,.85)"; ctx.fillRect(x-1,y-1,46,7);
        ctx.fillStyle=farben[fc.side]; ctx.fillRect(x,y,44*Math.max(0,Math.min(1,fc.fortschritt)),5);
        if(fc.laeuft){ ctx.strokeStyle="rgba(255,255,255,.8)"; ctx.lineWidth=1; ctx.strokeRect(x-1,y-1,46,7); }
        belegt.push({l:x-1,r:x+45,t:y-1,b:y+6});
      }
    }
    // ---- Namen und Punkte: erst nach allen Figuren, nie ueber einer Figur ----
    for(const o of liste){
      if(o.still||!imBild(o))continue;
      const u=o.u, text=u.n;
      setzeFont(ctx,"700 11px "+ISI_SCHRIFT);
      const w=ctx.measureText(text).width+8;
      const stellen=[[o.x,o.y+10],[o.x+(u.side===0?-1:1)*(16+w/2),o.y-16],[o.x+(u.side===0?1:-1)*(16+w/2),o.y-16],[o.x,o.y-66],[o.x,o.y+24],[o.x+(u.side===0?-1:1)*(14+w/2),o.y+2]];
      const kasten=([cx,t])=>{ const l=Math.max(2,Math.min(W-w-2,cx-w/2)), top=Math.max(2,Math.min(H-15,t)); return {l,r:l+w,t:top,b:top+13}; };
      let k=kasten(stellen[0]), beste=Infinity;
      for(const q of stellen){ const c=kasten(q), d=frei(c); if(d<beste){ beste=d; k=c; } if(!d)break; }
      belegt.push(k);
      ctx.save(); if(gem&&!hell(o.s.idx))ctx.globalAlpha=0.7;
      isiTafel(k.l,k.t,w,13,farben[u.side]);
      ctx.fillStyle="#f2efe6"; ctx.textAlign="center"; ctx.textBaseline="middle"; setzeFont(ctx,"700 11px "+ISI_SCHRIFT); ctx.fillText(text,(k.l+k.r)/2,k.t+7); ctx.restore();
    }
    // ---- Spannung (ruhig): wer am Knackversuch sitzt, hat einen pulsierenden Ring um sein Fach und ein Fragezeichen ----
    for(const o of liste){
      if(o.phase!=="suchen"||!o.r||!o.r.versuch||o.r.versuch==="sofort"||o.s.idx==null||isiDsFokus()||(!gem&&!o.szene))continue;
      const p=orte.get(o.s.idx); if(!p)continue;
      if(o.r.hilft||(gem&&!hell(o.s.idx)))continue;
      const fach=gem?p:isiFach(p,o.u.side), puls=0.5+0.5*Math.sin(clk*9);
      ctx.save(); ctx.strokeStyle="#f2d75a"; ctx.globalAlpha=0.55+0.4*puls; ctx.lineWidth=2.6; isiRaute(fach.x,fach.y+9,36+7*puls,18+3.5*puls); ctx.stroke(); ctx.restore();
      if(!gem)isiText("?",o.x,o.y-62-3*puls,"#f2d75a",22+4*puls,"800");
    }
    // ---- Ueber den Figuren: Reaktion, Warten, Punktgewinn, fliegender Fund ----
    for(const o of liste){
      if(gem){ isiZeichen(o,hell(o.s.idx)); continue; }
      if(!o.szene||(o!==reg.o&&o!==reg.partner))continue;
      if(o.phase==="gehen"&&o.r&&o.r.reaktion)isiText("!",o.x,o.y-60,"#f2d75a",18,"800");
      if(o.phase==="idle")isiText("…",o.x,o.y-58,"#c3cad8",14);
      if(o.phase!=="ergebnis"||!o.r||gem)continue;   // gemeinsam: hoechstens zwei Ansagen, s. isiAnsagen()
      const t=Math.max(0,Math.min(1,(o.alter-o.z.ende)/Math.max(0.01,o.z.T-o.z.ende)));
      // ruhig: Ergebnis, Grund und Punkte stehen in EINEM Schild direkt neben der Figur, der es passiert (Bodenring s. isiFigur).
      if(o.r.versuch&&o.r.versuch!=="an"){
        const ok=o.r.ereignis===art.erfolgWort, a=Math.min(1,(o.alter-o.z.ende)/0.25), px=Math.round(13+3*a);
        const pkt=o.r.punkte?"  +"+o.r.punkte:"";
        let kopf=ok?"✔ geknackt"+pkt:"✘ "+(o.r.grund||"misslungen");
        let unter=ok?ispyZuschlagText(o.r):(o.r.punkte?"Teilpunkte +"+o.r.punkte:"");
        ctx.save(); ctx.globalAlpha=1-Math.max(0,t-0.85)*6;
        setzeFont(ctx,"800 "+px+"px "+ISI_SCHRIFT); let bw=ctx.measureText(kopf).width;
        if(unter){ setzeFont(ctx,"700 11px "+ISI_SCHRIFT); bw=Math.max(bw,ctx.measureText(unter).width); }
        bw+=12; const bh=px+7+(unter?13:0), aussen=o.u.side===0?-1:1;
        const stellen=[[aussen*(19+bw/2),-30-bh/2],[aussen*(19+bw/2),-12-bh/2],[0,-54-bh],[-aussen*(19+bw/2),-30-bh/2],[aussen*(19+bw/2),-48-bh/2],[-aussen*(19+bw/2),-12-bh/2],[0,22],[aussen*(19+bw/2),4-bh/2],[-aussen*(19+bw/2),4-bh/2],[0,-70-bh]];
        // im SICHTBAREN Ausschnitt halten: beim Heranfahren ist oben und an den Seiten Halle abgeschnitten.
        const kasten=([dx,dy])=>{ const l=Math.max(sicht.l+2,Math.min(sicht.r-bw-2,o.x+dx-bw/2)), top=Math.max(sicht.t+2,Math.min(sicht.b-bh-2,o.y+dy)); return {l,r:l+bw,t:top,b:top+bh}; };
        // Stationsschilder zaehlen fuenffach: das Ergebnis darf das naechste Schild nicht verdecken.
        const schilderDrin=(c)=>belegt.reduce((a,x)=>x.schild?a+Math.max(0,Math.min(c.r,x.r)-Math.max(c.l,x.l))*Math.max(0,Math.min(c.b,x.b)-Math.max(c.t,x.t)):a,0);
        let k=kasten(stellen[0]), beste=Infinity; for(const q of stellen){ const c=kasten(q), d=frei(c,o)+4*schilderDrin(c); if(d<beste){ beste=d; k=c; } if(!d)break; }
        belegt.push(k);
        isiTafel(k.l,k.t,bw,bh,ok?"#8fe39a":"#ff8a6a");
        isiText(kopf,k.l+bw/2,k.t+(px+7)/2+0.5,ok?"#8fe39a":"#ffb39c",px,"800");
        if(unter){ setzeFont(ctx,"700 11px "+ISI_SCHRIFT); ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillStyle="#dfe4ee"; ctx.fillText(unter,k.l+bw/2,k.t+px+12); }
        ctx.restore();
      }
      else if(o.r.punkte>0){
        const gross=o.r.stufe===3&&o.r.ereignis===art.erfolgWort;
        let ny=o.y-58; while(ny>o.y-112&&frei({l:o.x-18,r:o.x+18,t:ny-9,b:ny+9}))ny-=13;   // ueber einem Namensschild hinweg
        ctx.save(); ctx.globalAlpha=1-t*t; isiText("+"+o.r.punkte,o.x,ny-t*18,gross?"#8fe39a":"#ffffff",gross?19:14,"800"); ctx.restore();
      }
      if(o.r.ereignis===art.erfolgWort&&t<1){
        const x1=o.u.side===0?66:W-66, y1=356, x0=o.x, y0=o.y-30, e=t*t*(3-2*t), blatt=isiBild("zettel");
        if(blatt)ctx.drawImage(blatt,x0+(x1-x0)*e-12,y0+(y1-y0)*e-Math.sin(Math.PI*e)*70-7,24,15);
      }
    }
    if(gem){
      for(const o of liste){
        if(!o.r||!o.r.hilft||o.phase!=="suchen"||!hell(o.s.idx)||isiDsFokus())continue;
        const l=liste.find(x=>x.u.side===o.u.side&&x.u.n===o.r.hilft&&x.s.idx===o.s.idx);
        if(l&&l.phase!=="gehen"){ ctx.save(); ctx.strokeStyle="#f2d75a"; ctx.lineWidth=3; ctx.setLineDash([4,3]); ctx.beginPath(); ctx.moveTo(o.x,o.y+3); ctx.lineTo(l.x,l.y+3); ctx.stroke(); ctx.restore(); }
      }
      // Kleine Zeichen (+Punkte, ✘) nur an hellen Orten.
      for(const o of liste){
        const r=o.r; if(o.phase!=="ergebnis"||!r||!hell(o.s.idx)||isiDsFokus())continue;
        const t=Math.max(0,Math.min(1,(o.alter-o.z.ende)/Math.max(0.01,o.z.T-o.z.ende)));
        const fehl=r.versuch&&r.versuch!=="an"&&r.ereignis!==art.erfolgWort, txt=r.punkte>0?"+"+r.punkte:fehl?"✘":null; if(!txt)continue;
        ctx.save(); ctx.globalAlpha=1-t*t; isiText(txt,o.x+22,o.y-48-t*10,fehl&&!r.punkte?"#ff8a6a":r.vorarbeit?"#f2d75a":"#ffffff",14,"800"); ctx.restore();
      }
      isiDsWirkung(liste,sicht);
    }
    // ---- Schubser: Wirkung und Wort zwischen den beiden ----
    for(const o of liste){
      if(!o.stoss||o.stoss.S.rolle!=="taeter"||(!gem&&!o.szene))continue;
      const {c,gegner,S}=o.stoss; if(c<0.32)continue;
      const mx=(o.x+gegner.x)/2, my=(o.y+gegner.y)/2-28;
      if(c<0.58&&S.ausgang!=="ausgewichen"){
        ctx.save(); ctx.strokeStyle="#ffe9a0"; ctx.lineWidth=3; const rad=6+40*(c-0.32);
        for(let i=0;i<8;i++){ const w=i*Math.PI/4; ctx.beginPath(); ctx.moveTo(mx+Math.cos(w)*rad,my+Math.sin(w)*rad); ctx.lineTo(mx+Math.cos(w)*(rad+9),my+Math.sin(w)*(rad+9)); ctx.stroke(); }
        ctx.restore();
      }
      const wort={treffer:"weggeschubst!",ausgewichen:"ausgewichen!",abgeprallt:"prallt ab",haenger:"Gerangel",foul:"Foul!"}[S.ausgang];
      if(wort&&gem)isiText(wort,mx,Math.min(o.y,gegner.y)-80,S.ausgang==="treffer"||S.ausgang==="foul"?"#ff9a7a":"#f2e9d8",17,"800");
      if(S.ausgang==="foul"&&c>0.5){ ctx.fillStyle="#ffd21f"; ctx.strokeStyle="#4a3a00"; ctx.lineWidth=1.5; ctx.fillRect(o.x-7,o.y-84,12,17); ctx.strokeRect(o.x-7,o.y-84,12,17); }
    }
    ctx.restore();
    const ansage=gem?isiAnsage(orte,fok):null;
    isiLeiste(gem?ansage&&ansage.satz:isiSatz(art,reg),ansage?ansage.farbe:reg&&!isiNah(reg.o)&&reg.o.phase==="ergebnis"&&reg.o.r&&reg.o.r.ereignis===art.erfolgWort?"#8fe39a":null);
  }

  function sondenIspyIso(){ return {
    ispyIsoBild:(m)=>{ const vorher=ispyIsoWunsch; ispyIsoWunsch=m==="iso"||m==="alt"?m:null; if(disc==="i-spy"&&!running)draw(); return vorher; },
    ispyIsoStand:()=>{ if(!ispyIsoAktiv()||!TEILNEHMER.length)return null;
      const sz=isiDsFokus();
      return {thema:isiSt.thema,zoom:isiSt.zoom,fokus:isiSt.fokus||null,regie:isiSt.regie||null,uhr:isiUhr(),szene:sz?{art:sz.z.art,nach:sz===(isi.ds&&isi.ds.nach),d:sz.z.d,a:sz.z.a.n,b:sz.z.b.n,h:sz.z.h?sz.z.h.n:null,karte:sz.karte?sz.karte.kopf:null}:null,szenen:isi.ds?isi.ds.log.slice():[],orte:isiSt.orte?[...isiSt.orte.values()].map(p=>({idx:p.idx,x:Math.round(p.x),y:Math.round(p.y),aktiv:p.aktiv})):[],
        figuren:isiSt.liste.map(o=>({n:o.u.n,side:o.u.side,zug:o.s.d,phase:o.phase,idx:o.s.idx,x:Math.round(o.x),y:Math.round(o.y),blick:o.k8,
          versuch:(o.r&&o.r.versuch)||null,ok:!!(o.r&&o.r.ereignis===BUEHNE_ART["i-spy"].erfolgWort),
          hilft:(o.r&&o.r.hilft)||null,klau:(o.r&&o.r.klau)||null,aufgegeben:!!(o.r&&o.r.aufgegeben),zeichen:(o.r&&o.r.zeichen)||null,kommt:(o.r&&o.r.kommtWegen)||null,wartet:!!o.wartet,
          stoss:o.stoss?{c:Math.round(o.stoss.c*100)/100,rolle:o.stoss.S.rolle,ausgang:o.stoss.S.ausgang,gegner:o.stoss.S.gegner}:null}))}; },
  }; }
  // </hash-aus>
