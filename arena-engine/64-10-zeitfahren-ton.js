  // ==================== ZEITFAHREN: KLANGKULISSE (nur Ton und Anzeige, 29.12.) ====================
  // Ein Wandzeit-Takt (40 ms) liest den Rennzustand und spielt Klaenge; er schreibt NICHTS zurueck: kein rr(), keine Felder an
  // Laeufern (WeakMap/Modulvariablen), nichts in tempoVon()/wert(). Gestartet durch eine einzige Zeile am Anfang von
  // kommentarZeitfahrenBeobachten() (70-02, laeuft je Rennschritt); der Takt haelt sich selbst an (Pause, Disziplinwechsel,
  // stoppeInstanz). Alle Mindestabstaende sind WANDZEIT, deshalb keine Geraeusch-Lawine bei 2x/4x. Nur vorhandene Dateien
  // (public/sound/grundstock) und die fuenf Ton-Bausteine; Lautstaerke ueber bkPegel (Regler/Stumm), leiser waehrend der
  // Kommentar spricht. Was schon klingt (start/bergauf/zwischenzeit/ziel, Sender-Stings), wird nicht gedoppelt.

  // <rein> -- reine Auswahl und Deckel, ohne Engine-Zustand (Test tests/zeitfahren-ton.test.ts wertet genau diesen Block aus)
  const ZFT_DATEI="/sound/grundstock/";
  // Umgebung je Iso-Welt: Datei -> Zielpegel (vor dem Regler). Fuer Moorwald (Wald/Wasser) fehlt eine Datei: nur leiser Wind.
  const ZFT_UMGEBUNG={
    hoellenschlund:{"hoellenschlund_lava.mp3":0.17,"hoellenschlund_hoehle.mp3":0.07},
    wuestenpfad:{"hoellenschlund_wind.mp3":0.13},
    frostpass:{"hoellenschlund_wind.mp3":0.19},
    moorwald:{"hoellenschlund_wind.mp3":0.06}
  };
  const ZFT_WELT_BELAG={hoellenschlund:"stein",frostpass:"schnee",wuestenpfad:"erde",moorwald:"erde"};
  // Belag unter den Fuessen: der Abschnitt (Schnee/Eis) geht vor, dann der Streckentyp (Pflaster/Dirt), sonst der Grundboden des Gebiets.
  function zftBelag(welt,abschnitt,streckenBelag){
    if(abschnitt==="schnee"||abschnitt==="eis")return "schnee";
    if(streckenBelag==="pflaster")return "stein";
    if(streckenBelag==="dirt")return "erde";
    return ZFT_WELT_BELAG[welt]||"erde";
  }
  // Mindestabstand je Schluessel in Wandsekunden; `merker` haelt die letzten Zeiten.
  function zftDarf(merker,schluessel,jetzt,abstand){
    if(jetzt-(merker.get(schluessel)??-1e9)<abstand)return false;
    merker.set(schluessel,jetzt);
    return true;
  }
  // Hoerbar wird nur, was im Bild ist: 1 in der Bildmitte, am Rand 0,4, ausserhalb 0.
  function zftNaehe(x,y,w,h){
    if(!(x>=0&&x<=w&&y>=0&&y<=h))return 0;
    const d=Math.max(Math.abs(x-w/2)/(w/2),Math.abs(y-h/2)/(h/2));
    return 1-0.6*Math.min(1,d);
  }
  // Hoechstens `max` Schrittquellen: der Gefilmte zuerst, dann die naechsten im Bild.
  function zftSchrittQuellen(kandidaten,fokusId,max){
    return kandidaten.filter(k=>k.naehe>0)
      .sort((a,b)=>(b.id===fokusId)-(a.id===fokusId)||b.naehe-a.naehe||a.id-b.id).slice(0,max);
  }
  // Publikum: am Start leise da, im Zielanlauf des Gefilmten anschwellend, dazwischen still.
  function zftPublikum(pos,vorStart){
    if(vorStart||pos<0.05)return 0.1;
    if(pos>0.8)return 0.05+0.17*Math.min(1,(pos-0.8)/0.18);
    return 0;
  }
  const ZFT_SCHRITT_ABSTAND=0.17, ZFT_QUELLEN=2;
  // </rein>

  let zftTimer=null, zftM=null;
  const zftAus=new Map();   // Effekt-Pool je Datei (Audio-Elemente, wiederverwendet)
  const zftSchleifen=new Map();   // Datei -> {a, pegel (gehoert), ziel}
  function zftLog(e){ try{ const l=window.__zfTonLog; if(l)l.push(Object.assign({wand:+(jetztMs()/1000).toFixed(3),rennT:+rennT.toFixed(2)},e)); }catch(err){} }
  function zftKommentarDuck(){ try{ return komAktuell?0.5:1; }catch(e){ return 1; } }
  function zftDateiSpielen(datei,vol,was){
    const v=Math.min(1,bkPegel(vol*zftKommentarDuck()));
    if(!(v>0.004))return;
    let pool=zftAus.get(datei);
    if(!pool){ pool=[0,1].map(()=>{const a=new Audio(ZFT_DATEI+datei); a.preload="auto"; return a;}); zftAus.set(datei,pool); }
    const frei=pool.find(a=>a.paused||a.ended); if(!frei)return;   // beide belegt: weglassen statt abschneiden
    frei.currentTime=0; frei.volume=v;
    const p=frei.play(); if(p&&p.catch)p.catch(()=>{});
    zftLog({was,datei,pegel:+v.toFixed(3)});
  }
  function zftSynth(was,vol,bandMitte,dauer){
    const v=vol*zftKommentarDuck(); if(!(bkPegel(v)>0.004))return;
    tonRauschen(v,bandMitte,dauer,false);
    zftLog({was,baustein:"rauschen",bandMitte,dauer,pegel:+bkPegel(v).toFixed(3)});
  }
  function zftSchleifenSchritt(ziele,dtS){
    for(const d in ziele)if(!zftSchleifen.has(d)){ const a=new Audio(ZFT_DATEI+d); a.loop=true; a.volume=0; zftSchleifen.set(d,{a,pegel:0,ziel:0}); }
    for(const [d,s] of zftSchleifen){
      const ziel=Math.min(1,bkPegel((ziele[d]||0)*0.5*zftKommentarDuck())), vor=s.pegel;
      const schritt=dtS*0.14;   // weich: rund 1,2 s fuer einen vollen Wechsel
      s.pegel+=Math.max(-schritt,Math.min(schritt,ziel-s.pegel));
      if(Math.abs(ziel-s.ziel)>0.015){ s.ziel=ziel; zftLog({was:"schleife",datei:d,pegel:+ziel.toFixed(3),loop:true}); }
      if(s.pegel>0.002){ if(s.a.paused){ const p=s.a.play(); if(p&&p.catch)p.catch(()=>{}); } s.a.volume=s.pegel; }
      else if(!s.a.paused&&vor>0){ s.a.volume=0; s.a.pause(); }
    }
  }
  function zftStumm(){ for(const s of zftSchleifen.values()){ s.pegel=0; s.ziel=0; try{ s.a.volume=0; s.a.pause(); }catch(e){} } }
  function zftZustand(){
    if(!zftM||zftM.feld!==LAEUFER){
      zftM={feld:LAEUFER,letzt:new Map(),schritt:new WeakMap(),ko:new WeakMap(),leer:new WeakMap(),angriff:new WeakMap(),vm:new WeakMap(),
        fertig:new Set(),zeiten:[],highlights:HIGHLIGHTS.length,fuehrt:null,pfiff:null,fertigSpiel:false,nr:0};
    }
    return zftM;
  }
  function zftXY(u){ const p=laeuferXY(u); return {x:p.x,y:p.y}; }
  function zftNah(u){ const p=zftXY(u); return zftNaehe(p.x,p.y,W,H); }
  function zftEreignisse(M,jetzt,fahrende){
    // Kontakte: Wechsel des Sperr-Zustands je Laeufer (64-06/61-13, nur gelesen)
    for(const u of LAEUFER){
      const z=zfKoAn?zfKoU.get(u):null, art=z&&z.rest>0?z.art:null;
      if(art!==M.ko.get(u)){
        M.ko.set(u,art);
        const n=art?zftNah(u):0;
        if(n>0&&zftDarf(M.letzt,"kontakt",jetzt,0.45)){
          if(art==="sturz"||art==="rutsch"){ zftDateiSpielen("kontakt_wucht.mp3",0.55*n,"sturz"); if(zftDarf(M.letzt,"raunen",jetzt,6))zftDateiSpielen("raunen.mp3",0.3,"raunen"); }
          else if(art==="raus"){ zftDateiSpielen("kontakt_schlag.mp3",0.5*n,"stoss"); zftDateiSpielen("kontakt_koerper.mp3",0.4*n,"stoss"); }
          else if(art==="abprall")zftDateiSpielen("kontakt_block.mp3",0.55*n,"abprall");
          else if(art==="geschoben")zftDateiSpielen("kontakt_koerper.mp3",0.22*n,"anschieben");
        }
      }
      if(zfVmAnim(u)&&!M.vm.get(u)){ M.vm.set(u,1); const n=zftNah(u); if(n>0&&zftDarf(M.letzt,"verletzt",jetzt,2)){ zftDateiSpielen("kontakt_wucht.mp3",0.5*n,"verletzung"); zftDateiSpielen("raunen.mp3",0.35,"verletzung"); } }
      const leer=!!u.leer;
      if(leer&&M.leer.get(u)===false&&zftNah(u)>0&&zftDarf(M.letzt,"einbruch",jetzt,20))zftDateiSpielen("raunen.mp3",0.26,"einbruch");
      M.leer.set(u,leer);
      // Angriff der Feld-Etappe (61-12): kurzer Luftzug
      const s=zfRfR6W.get(u), t0=s&&s.atk&&s.atk.art==="angriff"?s.atk.t0:null;
      if(t0!=null&&M.angriff.get(u)!==t0){ M.angriff.set(u,t0); const n=zftNah(u); if(n>0&&zftDarf(M.letzt,"angriff",jetzt,2))zftSynth("angriff",0.45*n,1700,0.45); }
    }
    // Schiri-Pfiff (61-14, bisher ohne Ton)
    const pf=zfSchiriPaar();
    if(pf&&pf!==M.pfiff&&zftDarf(M.letzt,"pfiff",jetzt,2))zftDateiSpielen("pfiff_kurz.mp3",0.42,"pfiff");
    M.pfiff=pf;
    // Zieleinlauf: Jubel, bei neuer Bestzeit lauter, mit Fuehrungswechsel-Sting
    for(const u of LAEUFER){
      if(u.fertig==null||M.fertig.has(u.id))continue;
      M.fertig.add(u.id);
      const t=bahnZeitAnzeige(u), best=t!=null&&(!M.zeiten.length||t<Math.min(...M.zeiten)), erster=!M.zeiten.length;
      if(t!=null)M.zeiten.push(t);
      if(best&&!erster){ if(zftDarf(M.letzt,"fuehrung",jetzt,6)){ sfx("broadcast","fuehrungswechsel",0.3); zftLog({was:"fuehrungswechsel",baustein:"broadcast.fuehrungswechsel",pegel:0.3}); } }
      if(zftDarf(M.letzt,"jubel",jetzt,3.5))zftDateiSpielen("jubel_kurz.mp3",best?0.42:0.26,"einlauf");
    }
    // Fuehrungswechsel unterwegs (nur Feld-Etappe: dort fuehrt, wer vorn laeuft)
    if(zfRfGridAn()&&rennT>8&&fahrende.length>1&&zftDarf(M.letzt,"spitze",jetzt,0.5)){
      const vorn=fahrende.reduce((a,b)=>b.pos>a.pos?b:a);
      if(M.fuehrt!=null&&vorn.id!==M.fuehrt&&zftDarf(M.letzt,"fuehrung",jetzt,18)){ sfx("broadcast","fuehrungswechsel",0.28); zftLog({was:"fuehrungswechsel",baustein:"broadcast.fuehrungswechsel",pegel:0.28}); }
      M.fuehrt=vorn.id;
    }
  }
  function zftSchritte(M,jetzt,fahrende,welt){
    const kand=fahrende.map(u=>({id:u.id,u,naehe:zftNah(u)}));
    const quellen=zftSchrittQuellen(kand,bahnFokus,ZFT_QUELLEN);
    for(const q of quellen){
      const u=q.u, phase=Math.floor((u.vizSchritt||0)*2), alt=M.schritt.get(u);
      M.schritt.set(u,phase);
      if(alt==null||phase===alt||!(u.v>5)||zfKoArt(u))continue;
      const fokus=u.id===bahnFokus;
      if(!zftDarf(M.letzt,"schritt"+u.id,jetzt,fokus?ZFT_SCHRITT_ABSTAND:0.34))continue;
      const ab=zfAbAn()?zfAbsBelagAn(u.pos):null, bl=zfBelagAn(u.pos);
      const belag=zftBelag(welt,ab&&ab.art,bl&&bl.art), vol=(fokus?0.2:0.1)*q.naehe;
      if(belag==="schnee")zftSynth("schritt_schnee",vol*1.15,2600,0.09);
      else if(belag==="stein")zftDateiSpielen("schritt_stein.mp3",vol,"schritt_stein");
      else zftDateiSpielen("schritt_erde_"+(1+(M.nr++%4))+".mp3",vol,"schritt_erde");
    }
  }
  function zftAtem(M,jetzt,fahrende){
    const u=fahrende.find(o=>o.id===bahnFokus); if(!u)return;
    const rest=u.reserveMax>0?u.reserve/u.reserveMax:1;
    if(!(u.leer||rest<0.2))return;
    const n=zftNah(u); if(n<=0||!zftDarf(M.letzt,"atem",jetzt,u.leer?1.8:2.6))return;
    zftSynth("atem",0.2*n,800,0.3);   // ein (Zug) und aus: derselbe Rausch-Baustein wie "keuchen"
    setTimeout(()=>{ try{ if(running&&disc==="time-trial")zftSynth("atem",0.14*n,520,0.34); }catch(e){} },380);
  }
  let zftLetzt=0;
  function zfKulisseSchritt(){
    try{
      const jetzt=jetztMs()/1000, dtS=Math.min(0.2,Math.max(0,jetzt-zftLetzt)); zftLetzt=jetzt;
      if(instanzGestoppt){ zftStumm(); clearInterval(zftTimer); zftTimer=null; return; }
      if(disc!=="time-trial"){ zftStumm(); zftM=null; clearInterval(zftTimer); zftTimer=null; return; }
      const M=zftZustand();
      const versteckt=typeof document!=="undefined"&&document.hidden;
      // Spielende: ein letzter Jubel, dann klingt die Kulisse aus
      if(done&&!M.fertigSpiel){ M.fertigSpiel=true; if(M.fertig.size&&!versteckt&&!stumm)zftDateiSpielen("jubel_lang.mp3",0.38,"ende"); }
      if(stumm||schnelldurchAktiv||versteckt||(!running&&!done)){ zftStumm(); return; }
      if(done){ zftSchleifenSchritt({},dtS); return; }
      const welt=zfIso()?zfIsoWeltId():null;
      const fahrende=LAEUFER.filter(u=>u.fertig==null&&(u.startT||0)<=rennT);
      const gefilmt=LAEUFER.find(u=>u.id===bahnFokus)||fahrende[0];
      const ziele=Object.assign({},ZFT_UMGEBUNG[welt]||{});
      const pub=gefilmt&&zftNah(gefilmt)>0?zftPublikum(gefilmt.pos,rennT<2.5):0;
      if(pub>0)ziele["publikum_stadion.mp3"]=pub;
      zftSchleifenSchritt(ziele,dtS);
      zftEreignisse(M,jetzt,fahrende);
      zftSchritte(M,jetzt,fahrende,welt);
      zftAtem(M,jetzt,fahrende);
    }catch(e){ zftLog({was:"fehler",text:String(e&&e.message||e)}); }
  }
  // Die eine Aufrufzeile (70-02): startet den Takt, wenn es ueberhaupt Ton geben kann (nie headless, nie ohne Audio).
  function zfKulisseTakt(){
    if(zftTimer||stumm||schnelldurchAktiv||instanzGestoppt)return;
    if(typeof window==="undefined"||typeof window.Audio!=="function"||typeof window.setInterval!=="function")return;
    zftLetzt=jetztMs()/1000;
    zftTimer=setInterval(zfKulisseSchritt,40);
  }
