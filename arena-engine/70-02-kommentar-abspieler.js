  // ===================================================================================
  // KOMMENTAR-ABSPIELER (13.12., Chris: "die Aufnahmen sind da, werden aber nicht abgespielt").
  // Ein gemeinsamer Abspieler fuer alle Disziplinen: die Disziplin MELDET Ereignisse
  // (kommentarEreignis("zf_sturz",{name:...})), der Abspieler waehlt einen passenden, noch nicht
  // gesprochenen Satz von Gorrak oder Vex (public/audio/kommentar/saetze/index.json, Namen als
  // eigene Rufe aus .../namen/index.json) und spielt ihn mit Pausen und Vorrang ab.
  // Konzept: docs/design/kommentar-system-12-12.md (Abschnitt 5.2 Prioritaeten),
  // Doku dieses Bausteins: docs/design/kommentar-abspieler-13-12.md.
  //
  // REGELN (wie bei sfx()): NUR ANZEIGE UND TON. Kein rr(), nichts schreibt auf Laeufer, TEILNEHMER oder
  // rennFertig (Zustand in eigenen Variablen/Maps, nie am Objekt), nichts liest oder aendert die Wertung.
  // Die Wahl des Satzes nutzt einen eigenen kleinen Zufallsgenerator (Saat aus Disziplin und Laeufernamen),
  // nie den globalen: gleiche Saat, gleicher Text fuer alle Zuschauer. In Quick-Sim, Sonden-Laeufen und
  // Vorlaeufen (stumm / schnelldurchAktiv) und ohne Audio ist alles ein stiller No-Op.
  // Lautstaerke und Stumm laufen ueber DENSELBEN Regler wie jeder andere Ton (bkPegel/bkMuted).
  // Weitere Disziplinen: Ereignis-Tabelle KOM_EV ergaenzen (Schluessel = "ereignis" aus dem Satz-Index),
  // in der Disziplin kommentarEreignis() rufen, in kommentarAn() die Disziplin freigeben.
  // ===================================================================================
  const KOM_SAETZE_URL="/audio/kommentar/saetze/index.json", KOM_NAMEN_URL="/audio/kommentar/namen/index.json";
  const KOM_SAETZE_PFAD="/audio/kommentar/saetze/", KOM_NAMEN_PFAD="/audio/kommentar/namen/";
  const KOM_PEGEL=0.9;             // Basislautstaerke vor bkPegel(): die Stimme steht ueber Publikum und Effekten
  const KOM_LUECKE_MS=550;         // Pause zwischen zwei Saetzen
  const KOM_NAME_LUECKE_MS=40;     // zwischen Namensruf und Satz (die Naht liegt bewusst auf dem Rufende)
  const KOM_FADE_MS=140;           // so schnell blendet ein unterbrochener Satz aus
  const KOM_MAX_WARTEND=5;
  const KOM_RING_MAX=60;           // gemerkte zuletzt gesprochene Saetze ueber Spiele hinweg (nur Browser)
  const KOM_DISZIPLINEN=Object.freeze(["time-trial"]);   // Disziplinen mit angeschlossenen Ereignissen
  // prio: 1 = entscheidend (unterbricht Stufe 2/3 sofort), 2 = wartet kurz, 3 = verfaellt schnell (Konzept 5.2).
  // wartS: so lange darf die Meldung in der Warteschlange stehen (wirkliche Sekunden), danach verfaellt sie.
  // kuehlS: Mindestabstand zwischen zwei Meldungen derselben Art. nur: erlaubte Satz-Ids (sonst alle Varianten).
  // rolle: wessen Name in {name} gehoert (die Saetze der Art meinen genau diese Rolle), nur zur Dokumentation.
  const KOM_EV=Object.freeze({
    zf_etappe_ansage:{prio:2,wartS:5,kuehlS:0},
    zf_start:{prio:2,wartS:8,kuehlS:0,rolle:"Starter"},
    zf_letzter_starter:{prio:3,wartS:3,kuehlS:0,rolle:"Starter"},
    zf_einholen:{prio:3,wartS:3,kuehlS:14,rolle:"Eingeholter"},
    zf_sturz:{prio:1,wartS:6,kuehlS:6,rolle:"Gestuerzter"},
    allg_foul:{prio:2,wartS:2.5,kuehlS:9},
    zf_sprint_finale:{prio:3,wartS:3,kuehlS:22,rolle:"Laeufer"},
    zf_ziel_knapp:{prio:2,wartS:4,kuehlS:0,rolle:"Langsamerer"},
    zf_bestzeit:{prio:2,wartS:5,kuehlS:0,rolle:"Laeufer"},
    // Ende: nur Saetze, die ohne Gewinner-/Verlierer-Bezug stimmen (kein "verloren", kein {team}).
    allg_ergebnis:{prio:1,wartS:14,kuehlS:0,nur:["allg_ergebnis__gorrak_1","allg_ergebnis__gorrak_3","allg_ergebnis__vex_2","allg_ergebnis__vex_4"]},
    allg_verabschiedung:{prio:3,wartS:20,kuehlS:0}
  });
  let komSchalter=(()=>{ try{ return localStorage.getItem("kommentarAn")!=="0"; }catch(e){ return true; } })();
  let komDaten=null, komLadeStatus="leer";      // komDaten={saetze:Map ereignis->[], namen:Map kleinname->Eintrag}
  let komQueue=[];                              // wartende Meldungen {key,ctx,prio,t0,wartS}
  let komAktuell=null;                          // laufender Satz {audio,id,prio,gen,ketteRest}
  let komFreiAb=0;                              // Wandzeit (ms), ab der der naechste Satz starten darf
  let komGen=0;                                 // Zaehler gegen verspaetete Callbacks abgebrochener Saetze
  let komTimer=null, komPausiert=false;
  let komGesprochen=new Set(), komLetzterSprecher=null, komLetzteMeldung=new Map(), komLog=[];
  let komSeed=1, komSpielKennung=null;
  let komZf=null;                               // Beobachter-Zustand Zeitfahren (nur dieses Spiel)

  function kommentarAn(){
    if(!komSchalter||stumm||schnelldurchAktiv||instanzGestoppt)return false;
    if(typeof Audio!=="function"||typeof fetch!=="function")return false;
    return KOM_DISZIPLINEN.indexOf(disc)>=0;
  }
  // eigener kleiner Zufallsgenerator (mulberry32); die Saat kommt aus Text, nie aus rr()
  function komRnd(){
    komSeed=(komSeed+0x6D2B79F5)|0;
    let t=Math.imul(komSeed^(komSeed>>>15),1|komSeed);
    t=(t+Math.imul(t^(t>>>7),61|t)^t)^(t>>>14);
    return ((t^(t>>>14))>>>0)/4294967296;
  }
  function komSaatAus(text){ let h=2166136261; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,16777619); } return h|0; }
  function komRingLesen(){ try{ const r=JSON.parse(localStorage.getItem("kommentarRing")||"[]"); return Array.isArray(r)?r:[]; }catch(e){ return []; } }
  function komRingMerken(id){
    try{ const r=komRingLesen().filter(x=>x!==id); r.push(id); localStorage.setItem("kommentarRing",JSON.stringify(r.slice(-KOM_RING_MAX))); }catch(e){}
  }
  const komKlein=(s)=>String(s==null?"":s).trim().toLowerCase();
  function komLaden(){
    if(komLadeStatus!=="leer")return;
    komLadeStatus="laedt";
    Promise.all([fetch(KOM_SAETZE_URL).then(r=>r.json()),fetch(KOM_NAMEN_URL).then(r=>r.json())]).then(([s,n])=>{
      const saetze=new Map();
      for(const x of (s&&s.saetze)||[]){ if(!saetze.has(x.ereignis))saetze.set(x.ereignis,[]); saetze.get(x.ereignis).push(x); }
      const namen=new Map();
      // Eintraege mit pool=true liegen nur auf dem Daten-Branch (keine Datei hier): nicht verwenden.
      for(const e of (n&&n.namen)||[]){ if(!e.pool)namen.set(komKlein(e.name),e); }
      komDaten={saetze,namen}; komLadeStatus="bereit";
    }).catch(()=>{ komLadeStatus="fehler"; });
  }
  // Wartet nichts mehr und ist nichts im Gang, schlaeft der Takt (Timer nur solange noetig).
  function komTaktStarten(){ if(!komTimer)komTimer=setInterval(komPumpe,100); }
  function komTaktStoppen(){ if(komTimer){ clearInterval(komTimer); komTimer=null; } }

  // ---- Meldung aus der Disziplin ------------------------------------------------------------------
  function kommentarEreignis(key,ctx){
    try{
      if(!kommentarAn()||bkMuted)return;
      const def=KOM_EV[key]; if(!def)return;
      const jetzt=wandMs();
      // Tempo: ab doppelter Geschwindigkeit nur noch Entscheidendes (der Ton kaeme sonst nicht mehr hinterher).
      if(speed>2&&def.prio>1)return;
      const letzte=komLetzteMeldung.get(key);
      if(def.kuehlS&&letzte!=null&&jetzt-letzte<def.kuehlS*1000)return;
      komLetzteMeldung.set(key,jetzt);
      komLaden();
      komQueue.push({key,ctx:ctx||{},prio:def.prio,t0:jetzt,wartS:def.wartS});
      // Entscheidendes zuerst; zu volle Warteschlange: das Unwichtigste faellt weg.
      komQueue.sort((a,b)=>a.prio-b.prio||a.t0-b.t0);
      if(komQueue.length>KOM_MAX_WARTEND)komQueue.length=KOM_MAX_WARTEND;
      komTaktStarten();
    }catch(e){}
  }

  // ---- Auswahl eines Satzes -----------------------------------------------------------------------
  function komNameDatei(name,sprecher,fassung){
    const e=komDaten.namen.get(komKlein(name)); if(!e||!e.dateien||!e.dateien[sprecher])return null;
    const f=e.dateien[sprecher];
    const wahl=[fassung,"ruf","ruhig"].filter(Boolean);
    for(const w of wahl)if(f[w])return {datei:KOM_NAMEN_PFAD+f[w].datei,dauerMs:f[w].dauerMs||1400};
    return null;
  }
  // gibt {satz,nameClip} oder null; ein Satz mit {name} braucht die Namensaufnahme in genau der Fassung
  function komSatzWaehlen(key,ctx){
    const def=KOM_EV[key], alle=(komDaten.saetze.get(key)||[]).filter(x=>!def.nur||def.nur.indexOf(x.id)>=0);
    if(!alle.length)return null;
    const ring=new Set(komRingLesen());
    const kandidaten=[];
    for(const x of alle){
      let nameClip=null;
      if(x.platzhalter==="name"){ nameClip=ctx.name?komNameDatei(ctx.name,x.sprecher,x.name_fassung):null; if(!nameClip)continue; }
      else if(x.platzhalter==="team"||x.platzhalter==="zeit")continue;   // keine Aufnahme dieser Werte
      if(komGesprochen.has(x.id))continue;
      let gew=1;
      if(x.sprecher===komLetzterSprecher)gew*=0.4;       // Wechsel der Sprecher bevorzugen
      if(ring.has(x.id))gew*=0.3;                         // in frueheren Spielen gerade gehoert
      if(nameClip)gew*=1.6;                               // mit Namen ist klarer, wer gemeint ist
      kandidaten.push({x,nameClip,gew});
    }
    if(!kandidaten.length)return null;                    // alles gesprochen: lieber schweigen als wiederholen
    let summe=0; for(const k of kandidaten)summe+=k.gew;
    let r=komRnd()*summe;
    for(const k of kandidaten){ r-=k.gew; if(r<=0)return {satz:k.x,nameClip:k.nameClip}; }
    const k=kandidaten[kandidaten.length-1]; return {satz:k.x,nameClip:k.nameClip};
  }

  // ---- Abspielen -----------------------------------------------------------------------------------
  const komVol=()=>Math.min(1,bkPegel(KOM_PEGEL));
  function komKetteSpielen(clips,satz,prio){
    const gen=++komGen;
    const a={audio:null,id:satz.id,prio,gen,sprecher:satz.sprecher,rest:clips.slice(),start:wandMs()};
    komAktuell=a;
    const gesamt=clips.reduce((s,c)=>s+(c.dauerMs||0),0);
    try{ tonLoopDuck(gesamt/1000+0.4); }catch(e){}
    const naechster=()=>{
      if(komAktuell!==a||a.gen!==komGen)return;
      const clip=a.rest.shift();
      if(!clip){ komSatzEnde(a); return; }
      let au;
      try{ au=new Audio(clip.datei); }catch(e){ komSatzEnde(a); return; }
      a.audio=au; au.volume=komVol();
      au.addEventListener("ended",()=>{ if(a.rest.length)setTimeout(naechster,KOM_NAME_LUECKE_MS); else komSatzEnde(a); });
      au.addEventListener("error",()=>komSatzEnde(a));
      const p=au.play(); if(p&&p.catch)p.catch(()=>komSatzEnde(a));   // gesperrt (keine Nutzergeste): still verwerfen
    };
    naechster();
  }
  function komSatzEnde(a){
    if(komAktuell!==a)return;
    komAktuell=null; komFreiAb=wandMs()+KOM_LUECKE_MS;
  }
  function komAbbrechen(){
    const a=komAktuell; if(!a)return;
    komAktuell=null; komGen++; komFreiAb=wandMs()+KOM_FADE_MS+KOM_LUECKE_MS;
    const au=a.audio; if(!au)return;
    const v0=au.volume, t0=wandMs();
    const f=setInterval(()=>{
      const p=Math.min(1,(wandMs()-t0)/KOM_FADE_MS);
      try{ au.volume=Math.max(0,v0*(1-p)); }catch(e){}
      if(p>=1){ clearInterval(f); try{ au.pause(); }catch(e){} }
    },20);
  }
  function komPumpe(){
    try{
      if(instanzGestoppt||komSchalter===false){ kommentarStopp(); return; }
      const jetzt=wandMs();
      // verfallene Meldungen weg
      komQueue=komQueue.filter(m=>jetzt-m.t0<=m.wartS*1000);
      if(komPausiert)return;
      if(komAktuell){
        // Entscheidendes unterbricht einen Satz niedrigerer Stufe
        const m=komQueue[0];
        if(m&&m.prio===1&&komAktuell.prio>1)komAbbrechen();
        else if(jetzt-komAktuell.start>20000)komSatzEnde(komAktuell);   // Notbremse: Satz haengt (kein ended-Ereignis)
        return;
      }
      if(!komQueue.length){ if(!done&&!running){/* Pause des Spiels: Takt bleibt */} else if(done)komTaktStoppen(); return; }
      if(komLadeStatus==="fehler"){ komQueue=[]; return; }
      if(komLadeStatus!=="bereit"||jetzt<komFreiAb)return;
      while(komQueue.length){
        const m=komQueue.shift();
        const w=komSatzWaehlen(m.key,m.ctx);
        if(!w)continue;
        const s=w.satz, urls=[];
        const satzClip={datei:KOM_SAETZE_PFAD+s.datei,dauerMs:s.dauer_ms||2500};
        if(w.nameClip&&s.position==="ende")urls.push(satzClip,w.nameClip);
        else if(w.nameClip)urls.push(w.nameClip,satzClip);
        else urls.push(satzClip);
        komGesprochen.add(s.id); komLetzterSprecher=s.sprecher; komRingMerken(s.id);
        komLog.push({id:s.id,ereignis:m.key,name:m.ctx.name||null,prio:m.prio,t:Math.round(jetzt)});
        komKetteSpielen(urls,s,m.prio);
        break;
      }
    }catch(e){}
  }
  // Spiel pausiert/laeuft weiter: die Stimme haelt mit an (nicht nach dem Ende: dort darf der letzte Satz ausklingen)
  function kommentarSpielLaeuft(an){
    try{
      if(done)return;
      komPausiert=!an;
      const au=komAktuell&&komAktuell.audio; if(!au)return;
      if(an){ const p=au.play(); if(p&&p.catch)p.catch(()=>{}); } else au.pause();
    }catch(e){}
  }
  function kommentarLautstaerkeAnwenden(){
    try{
      if(bkMuted){ komAbbrechen(); komQueue=[]; return; }
      const au=komAktuell&&komAktuell.audio; if(au)au.volume=komVol();
    }catch(e){}
  }
  function kommentarStopp(){
    try{
      komAbbrechen(); komQueue=[]; komTaktStoppen(); komPausiert=false;
    }catch(e){}
  }
  // neues Spiel: Gedaechtnis des Spiels leeren (der Ringspeicher im Browser bleibt)
  function kommentarZuruecksetzen(){
    kommentarStopp();
    komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[]; komZf=null; komSpielKennung=null;
  }
  // QA/Sonden: reine Ablesung, schreibt nichts ins Spiel
  function kommentarProbe(){
    return {schalter:komSchalter,an:kommentarAn(),laden:komLadeStatus,wartend:komQueue.map(m=>m.key),
      laeuft:komAktuell?{id:komAktuell.id,prio:komAktuell.prio}:null,gespielt:komLog.slice(),pausiert:komPausiert};
  }
  function kommentarSchalten(an){
    komSchalter=!!an; try{ localStorage.setItem("kommentarAn",an?"1":"0"); }catch(e){}
    if(!an)kommentarStopp();
    return komSchalter;
  }

  // ---- Zeitfahren: aus dem Rennen abgelesene Ereignisse ----------------------------------------------
  // Aufruf am Ende von stepZeitfahren() (64-06). Liest nur: Positionen, Startzeiten, Zielzeiten.
  function kommentarZeitfahrenBeobachten(){
    if(!kommentarAn()||!LAEUFER||!LAEUFER.length)return;
    const kennung=LAEUFER;   // ein neues Rennen baut ein neues Feld auf
    if(!komZf||komSpielKennung!==kennung){
      kommentarStopp();
      komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[];
      komSpielKennung=kennung;
      komSeed=komSaatAus("zf|"+LAEUFER.map(u=>u.n).join("|"));
      komZf={vor:new Map(),gestartet:new Set(),fertig:new Set(),zeiten:[],sperre:new Map(),sprint:new Set(),erster:false};
      komLaden();
      kommentarEreignis("zf_etappe_ansage",{});
    }
    const Z=komZf, N=LAEUFER.length, fokus=bahnFokus;
    const fahrend=(u)=>u.fertig==null&&(u.startT||0)<=rennT;
    // Starts: der erste Starter wird angesagt, der letzte ebenso; die dazwischen laufen still
    for(const u of LAEUFER){
      if(!Z.gestartet.has(u.id)&&fahrend(u)){
        Z.gestartet.add(u.id);
        if(!Z.erster){ Z.erster=true; kommentarEreignis("zf_start",{name:u.n}); }
        else if(Z.gestartet.size===N)kommentarEreignis("zf_letzter_starter",{name:u.n});
      }
    }
    // gerade Getackelte/Gestuerzte ueberholen "nicht": ihre Positionssprunge sind keine Ueberholungen
    for(const u of LAEUFER){ const k=zfKoAn?zfKoU.get(u):null; if(k&&k.rest>0)Z.sperre.set(u.id,rennT+0.6); }
    const jetztFahrend=LAEUFER.filter(fahrend);
    for(let i=0;i<jetztFahrend.length;i++)for(let j=i+1;j<jetztFahrend.length;j++){
      const a=jetztFahrend[i], b=jetztFahrend[j];
      const va=Z.vor.get(a.id), vb=Z.vor.get(b.id);
      if(va==null||vb==null)continue;
      let vorn=null, hinten=null;
      if(va<vb&&a.pos>=b.pos){ vorn=b; hinten=a; } else if(vb<va&&b.pos>=a.pos){ vorn=a; hinten=b; }
      if(!hinten)continue;
      if((Z.sperre.get(a.id)||0)>rennT||(Z.sperre.get(b.id)||0)>rennT)continue;
      // Kommentar folgt dem Bild: nur Ueberholungen, an denen der Laeufer im Fokus beteiligt ist
      if(fokus==null||(hinten.id!==fokus&&vorn.id!==fokus))continue;
      kommentarEreignis("zf_einholen",{name:vorn.n,von:hinten.n});
    }
    for(const u of LAEUFER)Z.vor.set(u.id,u.pos);
    // Zielgerade des Laeufers im Bild (einmal je Laeufer)
    if(fokus!=null){
      const f=LAEUFER.find(u=>u.id===fokus);
      if(f&&fahrend(f)&&f.pos>=0.9&&!Z.sprint.has(f.id)){ Z.sprint.add(f.id); kommentarEreignis("zf_sprint_finale",{name:f.n}); }
    }
    // Ziel: Bestzeit, knapper Abstand, am Ende der Abschluss
    for(const u of LAEUFER){
      if(u.fertig==null||Z.fertig.has(u.id))continue;
      Z.fertig.add(u.id);
      const t=bahnZeitAnzeige(u); if(t==null)continue;
      const fruehere=Z.zeiten.slice();
      let nah=null;
      for(const o of fruehere)if(nah==null||Math.abs(o.t-t)<Math.abs(nah.t-t))nah=o;
      const knapp=nah&&Math.abs(nah.t-t)<0.6;
      const bestzeit=!fruehere.length||t<Math.min(...fruehere.map(o=>o.t));
      Z.zeiten.push({id:u.id,t,n:u.n});
      if(knapp)kommentarEreignis("zf_ziel_knapp",{name:t>nah.t?u.n:nah.n});
      if(bestzeit&&!knapp)kommentarEreignis("zf_bestzeit",{name:u.n});
      if(Z.fertig.size===N){ kommentarEreignis("allg_ergebnis",{}); kommentarEreignis("allg_verabschiedung",{}); }
    }
  }
