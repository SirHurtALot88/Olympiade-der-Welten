  // ==================== GEMEINSAME KLANGKULISSE ALLER DISZIPLINEN (nur Ton, 30.12.) ====================
  // Chris 30.12.: Toene gehoeren in JEDE Disziplin. Drei Teile, alle hier: (1) eine Umgebung je Spielort (Publikum,
  // Hoehle, Wind), die in grossen Momenten anschwillt, (2) Reaktionen des Publikums auf die grossen Meldungen aller
  // Disziplinen (eine Zeile in feed(): klangMoment), (3) Aufnahmen statt Synth fuer Aufschlag, Pfiff und Torhorn.
  // Nur vorhandene CC0-Dateien (public/sound/grundstock). Liest nur, schreibt nichts am Spiel: kein rr(), keine Felder,
  // Abstaende in Wandzeit. Zeitfahren hat seine eigene Kulisse (64-10), Basketball seine eigene Halle (bkLoop).

  // <rein> -- Tabellen und Auswahl ohne Engine-Zustand (Test tests/klang-kulisse.test.ts wertet genau diesen Block aus)
  const KL_DATEI="/sound/grundstock/";
  // Gemessene Lautheit je Datei (LUFS, ffmpeg ebur128). Pegel entstehen aus Ziel-Lautheit minus Messwert.
  const KL_LUFS={"publikum_stadion.mp3":-25.2,"hoellenschlund_hoehle.mp3":-26.1,"hoellenschlund_wind.mp3":-26.5,
    "jubel_kurz.mp3":-21.0,"jubel_lang.mp3":-23.7,"raunen.mp3":-18.5,"applaus.mp3":-20.8};
  function klPegel(datei,ziel){ return Math.min(1,Math.pow(10,(ziel-KL_LUFS[datei])/20)); }
  // Umgebung je Disziplin: Datei und Ziel-Lautheit in Ruhe.
  const KL_ORT=(()=>{
    const p=ziel=>({datei:"publikum_stadion.mp3",ziel});
    return {tdm:p(-41),"mini-dm":p(-41),battlefield:p(-41),football:p(-43),hockey:p(-43),spurt:p(-43),staffel:p(-43),
      "takeshis-castle":p(-43),showcase:p(-44),wettessen:p(-43),gewichtheben:p(-44),eiskunstlauf:p(-45),tennis:p(-48),
      fechten:p(-47),"speed-schach":p(-52),breaking:p(-45),
      "i-spy":{datei:"hoellenschlund_hoehle.mp3",ziel:-47},climbing:{datei:"hoellenschlund_wind.mp3",ziel:-43}};
  })();
  const KL_REAKTION={
    jubel:{datei:"jubel_kurz.mp3",ziel:-35,schwall:1,abstand:6},
    raunen:{datei:"raunen.mp3",ziel:-38,schwall:0.5,abstand:12},
    applaus:{datei:"applaus.mp3",ziel:-35,schwall:0.6,abstand:6},
    grossjubel:{datei:"jubel_lang.mp3",ziel:-34,schwall:1,abstand:8}
  };
  // Welche Reaktion zu welcher grossen Meldung (`kind` aus feed()). null = still (zu haeufig oder eigener Ton).
  const KL_KIND={tor:"jubel",touchdown:"jubel",fieldGoal:"jubel",dreier:"jubel",dunk:"jubel",korb:"jubel",undEins:"jubel",
    fuehrungswechsel:"jubel",ersteAusschaltung:"jubel",mehrfachkill:"grossjubel",entscheidend:"grossjubel",endstand:"grossjubel",
    bestzeit:"applaus",bestmarke:"applaus",zieleinlauf:"applaus",rempler:null,support:null,schiri:null,zielansage:null};
  // Disziplinen, deren Katalog denselben Moment schon mit Publikum beantwortet.
  // Wer hier steht, bekommt ausserdem kein Raunen fuer unbenannte Meldungen (der eigene Ton reicht).
  const KL_EIGEN={basketball:["korb","dreier","dunk","undEins"],gewichtheben:["bestmarke"],showcase:["bestmarke"]};
  function klReaktion(disziplin,kind){
    if(disziplin==="time-trial")return null;
    if((KL_EIGEN[disziplin]||[]).includes(kind))return null;
    const name=KL_KIND[kind]===undefined?(KL_EIGEN[disziplin]?null:"raunen"):KL_KIND[kind];
    return name?{name,...KL_REAKTION[name]}:null;
  }
  // Schwall (0..1) hebt die Umgebung um bis zu 5 dB und klingt in gut 4 Sekunden ab.
  // Chris 30.12.: Hintergrund leiser, Treffer und Aktionen sollen klar darueber liegen.
  const KL_ORT_LEISER=8;
  function klOrtPegel(ort,schwall){ return klPegel(ort.datei,ort.ziel-KL_ORT_LEISER+5*Math.max(0,Math.min(1,schwall))); }
  // Synth-Toene liefen mit voller Lautstaerke (gemessen -4 bis -18 LUFS), die Aufnahmen bei etwa -30: ein Faktor gleicht an.
  const KL_SYNTH=0.2;
  const KL_BK=0.35; const KL_BK_PUBLIKUM=0.4; // Hallenpublikum im Basketball ebenfalls leiser // Basketballs eigene Dateien (bkSfx) lagen bei -18 LUFS
  // Mindestabstand je Ton in Wandsekunden. Ohne ihn feuerten einzelne Ereignisse im Dauerfeuer (Wettessen 468 Klaenge in 40 s).
  const KL_ABSTAND={"wettessen":0.9,"eiskunstlauf":0.8,"takeshis-castle":0.7,"i-spy":0.7,"showcase":0.6,
    "showcase|applaus":8,"eiskunstlauf|sturz":3,"takeshis-castle|sturz":2,"gewichtheben|klatschen":0.1,"eiskunstlauf|kufe":0.3,
    "broadcast":0.05,"ui":0};
  const klZuletzt={};
  function klDarf(disziplin,ereignis,jetzt){
    const k=disziplin+"|"+ereignis, min=KL_ABSTAND[k]??KL_ABSTAND[disziplin]??0.3;
    if(jetzt-(klZuletzt[k]??-1e9)<min)return false;
    klZuletzt[k]=jetzt;
    return true;
  }
  // Aufnahmen statt Synth: diese Katalogzeilen bekommen eine Datei.
  const KL_DATEIEN={
    hockey:{treffer:{datei:"kontakt_wucht.mp3",abstand:1.5},pfiff:{datei:"pfiff_kurz.mp3",abstand:2,prio:"hoch"},
      tor:{datei:"horn.mp3",abstand:4,prio:"hoch"}},
    "takeshis-castle":{sturz:{datei:"kontakt_wucht.mp3",abstand:0.9}},
    eiskunstlauf:{sturz:{datei:"kontakt_koerper.mp3",abstand:0.9}},
    climbing:{fehlgriff:{datei:"kontakt_koerper.mp3",abstand:0.9}},
    spurt:{riss:{datei:"kontakt_block.mp3",abstand:0.6}},
    staffel:{fehlwechsel:{datei:"kontakt_block.mp3",abstand:0.6}},
    fechten:{treffer:{datei:"kontakt_schlag.mp3",abstand:0.6}}
  };
  // </rein>

  // Katalog anpassen: die Rausch-Schleifen weg (die Umgebung kommt von hier), Aufnahmen statt Synth.
  for(const d in KL_ORT){ const k=TON_KATALOG[d]; if(k){ delete k.publikum; delete k.beat; } }
  for(const d in KL_DATEIEN)for(const e in KL_DATEIEN[d]){
    const z=KL_DATEIEN[d][e];
    if(TON_KATALOG[d])TON_KATALOG[d][e]=Object.assign({},z,{datei:KL_DATEI+z.datei});
  }

  let klTimer=null, klBett=null, klSchwall=0, klPegelJetzt=0, klLetzt=0, klEndeBis=0, klGespielt=false;
  const klLetzte={}, klPool={};
  function klLog(e){ try{ const l=window.__klangLog; if(l)l.push(Object.assign({wand:+(jetztMs()/1000).toFixed(2),disc},e)); }catch(err){} }
  function klDuck(){ try{ return komAktuell?0.5:1; }catch(e){ return 1; } }
  function klMoeglich(){
    return !stumm&&!schnelldurchAktiv&&!instanzGestoppt&&typeof window!=="undefined"&&typeof window.Audio==="function"&&typeof window.setInterval==="function";
  }
  function klEinmal(name,r){
    const jetzt=jetztMs()/1000;
    if(jetzt-(klLetzte[name]??-1e9)<r.abstand||jetzt-(klLetzte.alle??-1e9)<2.5&&name!=="grossjubel")return;
    const v=Math.min(1,bkPegel(klPegel(r.datei,r.ziel)*klDuck())); if(!(v>0.004))return;
    klLetzte[name]=jetzt; klLetzte.alle=jetzt; klSchwall=Math.max(klSchwall,r.schwall);
    const pool=klPool[name]||(klPool[name]=[0,1].map(()=>{const a=new Audio(KL_DATEI+r.datei); a.preload="auto"; return a;}));
    const a=pool.find(x=>x.paused||x.ended); if(!a)return;
    a.currentTime=0; a.volume=v; const p=a.play(); if(p&&p.catch)p.catch(()=>{});
    klLog({was:name,datei:r.datei,pegel:+v.toFixed(3)});
  }
  // Die eine Aufrufzeile in feed(): grosse Meldung aller Disziplinen.
  // Chris 31.12.: beim Zieleinlauf der grosse Arena-Jubel -- nur fuer den Ersten, wer danach kommt, bekommt Applaus.
  let klSieger=-1e9;
  function klangMoment(kind){
    try{
      if(!klMoeglich()||!running)return; let r=klReaktion(disc,kind); if(!r)return;
      const jetzt=jetztMs()/1000;
      if(kind==="zieleinlauf"&&jetzt-klSieger>180){ klSieger=jetzt; r={name:"grossjubel",...KL_REAKTION.grossjubel}; }
      klEinmal(r.name,r);
    }catch(e){}
  }
  function klStumm(){ klPegelJetzt=0; if(klBett){ try{ klBett.a.volume=0; klBett.a.pause(); }catch(e){} } }
  function klSchritt(){
    try{
      const jetzt=jetztMs()/1000, dt=Math.min(0.25,Math.max(0,jetzt-klLetzt)); klLetzt=jetzt;
      const ort=KL_ORT[disc];
      if(instanzGestoppt||!ort){ klStumm(); klBett=null; clearInterval(klTimer); klTimer=null; return; }
      if(running)klGespielt=true;
      // Spielende: ein letzter grosser Jubel, dann klingt die Umgebung aus
      if(done&&klGespielt){ klGespielt=false; klSieger=-1e9; klEndeBis=jetzt+6; if(klMoeglich()&&!document.hidden)klEinmal("grossjubel",KL_REAKTION.grossjubel); }
      const laeuft=running||done&&jetzt<klEndeBis;
      if(stumm||schnelldurchAktiv||document.hidden||!laeuft){
        klStumm(); if(!running&&!(done&&jetzt<klEndeBis)){ clearInterval(klTimer); klTimer=null; } return;
      }
      if(!klBett||klBett.datei!==ort.datei){ klStumm(); const a=new Audio(KL_DATEI+ort.datei); a.loop=true; a.volume=0; klBett={datei:ort.datei,a}; klLog({was:"umgebung",datei:ort.datei,pegel:+klPegel(ort.datei,ort.ziel).toFixed(3)}); }
      klSchwall=Math.max(0,klSchwall-dt/4);
      const ziel=Math.min(1,bkPegel(klOrtPegel(ort,klSchwall)*klDuck()));
      const schritt=dt*0.25;
      klPegelJetzt+=Math.max(-schritt,Math.min(schritt,ziel-klPegelJetzt));
      if(klPegelJetzt>0.002){ if(klBett.a.paused){ const p=klBett.a.play(); if(p&&p.catch)p.catch(()=>{}); } klBett.a.volume=klPegelJetzt; }
      else if(!klBett.a.paused)klBett.a.pause();
    }catch(e){ klLog({was:"fehler",text:String(e&&e.message||e)}); }
  }
  // Football (Zusammenschnitt, 33-05): Aufprall, wenn die Schrift zum Tackle erscheint -- je Ereignis einmal.
  const klGehoert=new WeakSet();
  function klangKontakt(k){
    if(!running||klGehoert.has(k)||!(k.art==="tackle"||k.art==="sack"||k.art==="bruch"))return;
    klGehoert.add(k); sfx("football","tackle");
  }
  // Die eine Aufrufzeile bei Start/Pause (80-02): startet den Takt; er haelt sich selbst an.
  function klangTakt(){
    if(klTimer||!klMoeglich()||!KL_ORT[disc])return;
    klSchwall=0; klEndeBis=0; klGespielt=false; klLetzt=jetztMs()/1000;
    klTimer=setInterval(klSchritt,50);
  }
