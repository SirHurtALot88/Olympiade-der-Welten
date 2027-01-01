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
  const KOM_DISZIPLINEN=Object.freeze(["time-trial","tdm","staffel","spurt"]);   // Disziplinen mit angeschlossenen Ereignissen (tdm seit 16.12., staffel seit 18.12.: nur die Grosse Staffel, kommentarStaffelBeobachten; spurt seit 20.12., kommentarSpurtBeobachten)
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
    allg_verabschiedung:{prio:3,wartS:20,kuehlS:0},
    hs_silas_ende:{prio:3,wartS:25,kuehlS:0,halle:true},    // Hallensprecher: nur Silas, daher nur ein Sprecher
    // ---- TDM (16.12., Respawn): es gibt noch keine TDM-eigenen Saetze, darum lesen diese Meldungen passende Saetze der
    // allgemeinen Arten. art = Art im Satz-Index (fehlt: der Schluessel selbst), nur = die Saetze, die zur Lage stimmen.
    // Spott bleibt deadpan: es sind die Vex-Zeilen der Arten; Namensrufe nur fuer die 439 Kaderspieler (sonst Saetze ohne Namen).
    tdm_ansage:{art:"allg_vor_start",prio:2,wartS:8,kuehlS:0},
    tdm_first_blood:{art:"allg_wow",nur:["allg_wow__gorrak_2","allg_wow__gorrak_4","allg_wow__gorrak_5","allg_wow__vex_1","allg_wow__vex_6"],prio:2,wartS:5,kuehlS:0,rolle:"Ausschalter"},
    tdm_ausschaltung:{art:"allg_verletzung",nur:["allg_verletzung__gorrak_1","allg_verletzung__vex_2"],prio:3,wartS:3,kuehlS:22},
    // faellt jemand in den letzten 30 s (keine Rueckkehr mehr): nur Saetze, die zu "bleibt liegen" passen
    tdm_ko_liegt:{art:"allg_verletzung",nur:["allg_verletzung__gorrak_2","allg_verletzung__vex_1","allg_verletzung__vex_3"],prio:2,wartS:4,kuehlS:12,rolle:"Gefallener"},
    tdm_comeback:{art:"allg_comeback",prio:2,wartS:5,kuehlS:0},
    tdm_heilen:{art:"hs_silas_ansage",nur:["hs_silas_ansage__silas_3","hs_silas_ansage__silas_6"],prio:3,wartS:3,kuehlS:60,halle:true},
    tdm_abfang:{art:"allg_wow",nur:["allg_wow__gorrak_2","allg_wow__gorrak_3","allg_wow__vex_1","allg_wow__vex_2"],prio:3,wartS:3,kuehlS:40,rolle:"Abfaenger"},
    tdm_dreck:{art:"allg_foul",nur:["allg_foul__gorrak_1","allg_foul__gorrak_3","allg_foul__vex_1","allg_foul__vex_3"],prio:2,wartS:3,kuehlS:15},
    tdm_falle_stoss:{art:"allg_aufreger",nur:["allg_aufreger__gorrak_4","allg_aufreger__vex_1","allg_aufreger__vex_3","allg_aufreger__vex_4"],prio:2,wartS:3,kuehlS:20},
    tdm_pfiff:{art:"allg_pfiff",prio:2,wartS:3,kuehlS:12},
    tdm_pfiff_streng:{art:"allg_schiri_entscheidung",prio:2,wartS:3,kuehlS:12},
    tdm_frei:{art:"allg_aufreger",nur:["allg_aufreger__gorrak_5","allg_aufreger__vex_1"],prio:3,wartS:3,kuehlS:30},
    tdm_verlaengerung:{art:"allg_wow",nur:["allg_wow__gorrak_4","allg_wow__vex_3","allg_wow__vex_5"],prio:2,wartS:6,kuehlS:0},
    tdm_ende:{art:"allg_ergebnis",nur:["allg_ergebnis__gorrak_1","allg_ergebnis__vex_2"],prio:1,wartS:14,kuehlS:0},
    tdm_ende_knapp:{art:"allg_ergebnis",nur:["allg_ergebnis__gorrak_3","allg_ergebnis__vex_4"],prio:1,wartS:14,kuehlS:0},
    // ---- GROSSE STAFFEL (18.12., Anschluss B1; Daten aus staffelGrossKommentarEreignisse, 84-05): ernst, trocken, nur Saetze der allgemeinen Arten, die zur Lage stimmen.
    sg_ansage:{art:"allg_vor_start",prio:2,wartS:8,kuehlS:0},
    sg_verhaken:{art:"allg_aufreger",nur:["allg_aufreger__gorrak_4","allg_aufreger__vex_1","allg_aufreger__vex_3","allg_aufreger__vex_4"],prio:2,wartS:3,kuehlS:20,rolle:"Laeufer"},
    sg_stab:{art:"allg_aufreger",nur:["allg_aufreger__gorrak_4","allg_aufreger__vex_1","allg_aufreger__vex_3","allg_aufreger__vex_4"],prio:2,wartS:3,kuehlS:20,rolle:"Traeger"},
    sg_fuehrung:{art:"allg_comeback",prio:2,wartS:5,kuehlS:0,rolle:"Neuer Fuehrender"},
    sg_wechselgasse:{art:"allg_wow",nur:["allg_wow__gorrak_2","allg_wow__gorrak_3","allg_wow__vex_1","allg_wow__vex_2"],prio:3,wartS:3,kuehlS:40},
    // ---- SPURT (20.12., Vision Spurt 3): nur Ereignisse, die im Bild stehen (kommentarSpurtBeobachten prueft jeden Akteur gegen die Kamera).
    // Es gibt keine Spurt-eigenen Saetze: es lesen die Saetze der Zeitfahren-/allgemeinen Arten, die zu Huerdenlauf und Rennen passen
    // (kein "Lava", kein "Schotter", kein "Zeitfahren", keine Zehn-Sekunden-Abstaende). Ohne Beobachter-Anschluss spricht nichts.
    // Kurzlebige Ereignisse (Rempler, Durchbruch) verfallen nach 1 s: ein Satz, der erst kommt, wenn das Ereignis im Bild vorbei ist, entfaellt (PM, 20.12.).
    // Ein Stolpern an der Huerde bleibt stumm (kein passender Satz: "Abflug" waere zu deftig).
    spurt_ansage:{art:"allg_vor_start",prio:2,wartS:8,kuehlS:0},
    spurt_rempler:{art:"allg_foul",prio:2,wartS:1,kuehlS:12,rolle:"Getackelter"},
    spurt_durchbruch:{art:"allg_wow",nur:["allg_wow__gorrak_2","allg_wow__gorrak_3","allg_wow__vex_1","allg_wow__vex_2"],prio:3,wartS:1,kuehlS:45,rolle:"Laeufer"},
    spurt_fuehrung:{art:"zf_einholen",nur:["zf_einholen__gorrak_2","zf_einholen__vex_3","zf_einholen__vex_4"],prio:3,wartS:2,kuehlS:14,rolle:"Neuer Fuehrender"},
    spurt_sprint_finale:{art:"zf_sprint_finale",prio:3,wartS:3,kuehlS:22,rolle:"Fuehrender"},
    spurt_sieger:{art:"zf_bestzeit",nur:["zf_bestzeit__gorrak_1","zf_bestzeit__vex_1","zf_bestzeit__vex_2","zf_bestzeit__vex_3"],prio:2,wartS:5,kuehlS:0,rolle:"Sieger"},
    spurt_ziel_knapp:{art:"zf_ziel_knapp",prio:2,wartS:4,kuehlS:0,rolle:"Langsamerer"}
  });
  // ---- Fueller und Hallensprecher (13.12.) ---------------------------------------------------------------
  // Fueller (prio 4) sprechen NUR in Luecken: nichts gesprochen, nichts gemeldet, nichts wartend, mit Mindestabstaenden; eine
  // Meldung der Stufen 1 bis 3 bricht einen laufenden Fueller ab. Hallensprecher (Silas, Werbesprecher) kommen noch seltener.
  const KOM_FUELLER_RUHE_MS=7000;        // so lange muss es nach dem letzten Satz und der letzten Meldung ruhig gewesen sein
  const KOM_FUELLER_ABSTAND_MS=22000;    // Mindestabstand zwischen zwei Fuellern (Ende bis Anfang)
  const KOM_FUELLER_START_MS=14000;      // fruehestens so lange nach Spielbeginn
  const KOM_FUELLER_MAX=6;               // Fueller je Spiel (ohne Hallensprecher)
  const KOM_FUELLER_TEMPO_MAX=1.5;       // schneller als das: kein Fueller
  const KOM_HALLE_ABSTAND_MS=75000, KOM_HALLE_START_MS=35000, KOM_HALLE_MAX=3;
  const KOM_PAAR_LUECKE_MS=380;
  const KOM_PAAR_RUHE_MS=12000;          // ein Wortwechsel dauert 7 bis 9 s: davor muss es laenger ruhig gewesen sein          // Pause zwischen den zwei Zeilen einer Wechselrede
  // wann: Bedingung aus komFuellerLage(); gew: Gewicht bei der Wahl; kuehlS: Mindestabstand zur selben Art.
  const KOM_FUELLER=Object.freeze({
    fue_rueckblick_sturz:{gew:3,kuehlS:90,wann:"sturz"},
    fue_rueckblick_foul:{gew:2.5,kuehlS:90,wann:"foul"},
    fue_fuehrung:{gew:2,kuehlS:50,wann:"fuehrung"},
    fue_platzierung:{gew:2,kuehlS:60,wann:"platz"},
    fue_zwischenstand:{gew:1.6,kuehlS:80,wann:"mitte"},
    allg_fueller:{gew:1,kuehlS:60,wann:"immer"},
    wechselrede:{gew:2,kuehlS:45,wann:"immer",paar:true}
  });
  // Reihenfolge der Hallensprecher-Einwuerfe (je Spiel hoechstens KOM_HALLE_MAX, jeder Typ einmal)
  const KOM_HALLE=Object.freeze(["hs_dj_spot","hs_silas_ansage","hs_dj_ansage"]);
  // Wechselreden des Zeitfahrens, die ohne Bezug zur Strecke und zum Ereignis stimmen (04 und 08 nur mit Anlass):
  const KOM_PAARE_ZF=Object.freeze({zf_wechselrede_01:"immer",zf_wechselrede_02:"immer",zf_wechselrede_03:"immer",zf_wechselrede_04:"gut",
    zf_wechselrede_05:"immer",zf_wechselrede_07:"immer",zf_wechselrede_08:"ziel",zf_wechselrede_10:"immer"});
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
  let komSg=null, komSgKennung=null;             // Beobachter-Zustand Grosse Staffel (nur dieses Rennen): Zeiger auf bereits gemeldete Ereignisse
  let komSp=null, komSpKennung=null;             // Beobachter-Zustand Spurt (nur dieses Rennen): gemeldete Zaehlerstaende je Laeufer, Fuehrender, Ziel
  let komTdm=null, komTdmKennung=null;          // Beobachter-Zustand TDM (nur dieses Spiel): Stand je Seite, erste Ausschaltung, Comeback, Verlaengerung
  let komLetzteCtx=new Map(), komLetzteAny=0, komRedeEnde=0, komSpielStartMs=0, komRuheAb=0;
  let komFuellerEnde=0, komFuellerAnzahl=0, komHalleEnde=0, komHalleAnzahl=0, komArtLetzt=new Map();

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
      if(!kommentarAn()||bkMuted||tgaStumm())return;   // 70-08: das TDM-Gespraech spricht, die Einzelsaetze schweigen
      const def=KOM_EV[key]; if(!def)return;
      const jetzt=wandMs();
      // Tempo: ab doppelter Geschwindigkeit nur noch Entscheidendes (der Ton kaeme sonst nicht mehr hinterher).
      if(speed>2&&def.prio>1)return;
      const letzte=komLetzteMeldung.get(key);
      if(def.kuehlS&&letzte!=null&&jetzt-letzte<def.kuehlS*1000)return;
      komLetzteMeldung.set(key,jetzt); komLetzteCtx.set(key,ctx||{}); komLetzteAny=jetzt;
      komLaden();
      komQueue.push({key,ctx:ctx||{},prio:def.prio,t0:jetzt,wartS:def.wartS});
      // Entscheidendes zuerst; zu volle Warteschlange: das Unwichtigste faellt weg.
      komQueue.sort((a,b)=>a.prio-b.prio||a.t0-b.t0);
      if(komQueue.length>KOM_MAX_WARTEND)komQueue.length=KOM_MAX_WARTEND;
      komTaktStarten();
    }catch(e){}
  }

  // ---- Auswahl eines Satzes -----------------------------------------------------------------------
  // Nachfolger (28.12.) haben keine eigene Namensaufnahme: dann gilt die des Stammnamens ("Tyrael II" -> "Tyrael").
  const komStamm=(s)=>komKlein(s).replace(/^(jung-|jungdrache |klein-|erbe von |erbin von |brut von |blut von |ableger von |echo von )/,"")
    .replace(/ ((der|die) (jüngere|erneuerte|zweite|dritte)|jr\.|junior|[ivx]{2,}|mk [ivx]+|\d+\.0|zweitform|drittform|zweithorn|dritthorn|frischschuppe|zweite welle|dritte welle|zweitblüte|drittblüte|version \d+|nr\. \d+|beta|gamma|delta)$/,"").replace(/-\d+$/,"");
  function komNameDatei(name,sprecher,fassung){
    const e=komDaten.namen.get(komKlein(name))||komDaten.namen.get(komStamm(name)); if(!e||!e.dateien||!e.dateien[sprecher])return null;
    const f=e.dateien[sprecher];
    // Fehlt die Fassung (Pool und neue Figuren haben nicht alle): Zorn ruft, Spott und Trauer bleiben lieber neutral als jubelnd.
    const wahl=(fassung==="spott"||fassung==="enttaeuscht"?[fassung,"ruhig","ruf"]:[fassung,"ruf","ruhig"]).filter(Boolean);
    for(const w of wahl)if(f[w])return {datei:KOM_NAMEN_PFAD+f[w].datei,dauerMs:f[w].dauerMs||1400};
    return null;
  }
  // gibt {satz,nameClip} oder null; ein Satz mit {name} braucht die Namensaufnahme in genau der Fassung
  function komSatzWaehlen(key,ctx){
    const def=KOM_EV[key]||KOM_FUELLER[key]||{}, alle=(komDaten.saetze.get(def.art||key)||[]).filter(x=>!def.nur||def.nur.indexOf(x.id)>=0);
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
  const komVol=()=>Math.min(1,bkPegel(KOM_PEGEL,"kommentar"));
  function komKetteSpielen(clips,satz,prio){
    const gen=++komGen;
    const a={audio:null,id:satz.id,prio,gen,sprecher:satz.sprecher,rest:clips.slice(),start:wandMs()};
    komAktuell=a;
    const gesamt=clips.reduce((s,c)=>s+(c.dauerMs||0)+(c.luecke||0),0);
    a.endeGeschaetzt=a.start+gesamt;
    try{ tonKanaeleNachziehen(); }catch(e){}
    const naechster=()=>{
      if(komAktuell!==a||a.gen!==komGen)return;
      const clip=a.rest.shift();
      if(!clip){ komSatzEnde(a); return; }
      let au;
      try{ au=new Audio(clip.datei); }catch(e){ komSatzEnde(a); return; }
      a.audio=au; au.volume=komVol();
      au.addEventListener("ended",()=>{ if(a.rest.length)setTimeout(naechster,clip.luecke||KOM_NAME_LUECKE_MS); else komSatzEnde(a); });
      au.addEventListener("error",()=>komSatzEnde(a));
      const p=au.play(); if(p&&p.catch)p.catch(()=>komSatzEnde(a));   // gesperrt (keine Nutzergeste): still verwerfen
    };
    naechster();
  }
  function komSatzEnde(a){
    if(komAktuell!==a)return;
    komAktuell=null; komFreiAb=wandMs()+KOM_LUECKE_MS; komRedeEnde=wandMs();
    try{ tonKanaeleNachziehen(); }catch(e){}
    if(a.prio===4)komFuellerEnde=komRedeEnde;
  }
  function komAbbrechen(){
    const a=komAktuell; if(!a)return;
    komAktuell=null; komGen++; komFreiAb=wandMs()+KOM_FADE_MS+KOM_LUECKE_MS; komRedeEnde=wandMs();
    try{ tonKanaeleNachziehen(); }catch(e){}
    if(a.prio===4)komFuellerEnde=komRedeEnde;
    const au=a.audio; if(!au)return;
    const v0=au.volume, t0=wandMs();
    const f=setInterval(()=>{
      const p=Math.min(1,(wandMs()-t0)/KOM_FADE_MS);
      try{ au.volume=Math.max(0,v0*(1-p)); }catch(e){}
      if(p>=1){ clearInterval(f); try{ au.pause(); }catch(e){} }
    },20);
  }
  // spielt einen gewaehlten Satz (mit Namensruf davor oder danach) ab und merkt ihn
  function komSatzSpielen(w,key,ctx,prio,jetzt){
    const s=w.satz, urls=[];
    const satzClip={datei:KOM_SAETZE_PFAD+s.datei,dauerMs:s.dauer_ms||2500};
    if(w.nameClip&&s.position==="ende")urls.push(satzClip,w.nameClip);
    else if(w.nameClip)urls.push(w.nameClip,satzClip);
    else urls.push(satzClip);
    komGesprochen.add(s.id); komLetzterSprecher=s.sprecher; komRingMerken(s.id);
    komLog.push({id:s.id,ereignis:key,name:ctx.name||null,prio,t:Math.round(jetzt)});
    komKetteSpielen(urls,s,prio);
  }
  // Wortwechsel: beide Zeilen als eine Kette (nie getrennt); nur Paare, deren zwei Dateien da sind und die zur Lage passen
  function komPaarWaehlen(L){
    const paare=new Map();
    for(const art of ["zf_wechselrede","allg_wechselrede"])for(const x of (komDaten.saetze.get(art)||[])){
      if(!x.paar)continue;
      if(!paare.has(x.paar))paare.set(x.paar,[]);
      paare.get(x.paar).push(x);
    }
    const ring=new Set(komRingLesen()), kand=[];
    for(const [id,z] of paare){
      if(z.length!==2||komGesprochen.has(id))continue;
      if(id.indexOf("zf_")===0){ const w=KOM_PAARE_ZF[id]; if(!w||(w!=="immer"&&!L[w]))continue; }
      z.sort((a,b)=>a.folge-b.folge);
      let gew=1;
      if(z[0].sprecher===komLetzterSprecher)gew*=0.4;
      if(ring.has(id))gew*=0.3;
      kand.push({id,z,gew});
    }
    if(!kand.length)return null;
    let summe=0; for(const k of kand)summe+=k.gew;
    let r=komRnd()*summe;
    for(const k of kand){ r-=k.gew; if(r<=0)return k; }
    return kand[kand.length-1];
  }
  // Lage des Spiels fuer die Fueller (Zeitfahren: aus dem Beobachter), nur Lesen
  function komFuellerLage(jetzt){
    const L={mitte:false,platz:false,fuehrung:null,sturz:null,foul:false,ziel:false,gut:false,ende:false};
    const Z=komZf; if(!Z||!LAEUFER||!LAEUFER.length)return L;
    const N=LAEUFER.length, fertig=Z.fertig.size;
    const vor=(k)=>{ const t=komLetzteMeldung.get(k); return t==null?null:(jetzt-t)/1000; };
    L.mitte=Z.gestartet.size>=Math.ceil(N/2)&&fertig<N;
    L.ziel=fertig>=1; L.platz=fertig>=1&&fertig<N; L.ende=fertig>=N-1;   // Schluss naht: kein Fueller mehr
    if(L.platz&&Z.zeiten.length){ let b=Z.zeiten[0]; for(const o of Z.zeiten)if(o.t<b.t)b=o; L.fuehrung=b.n; }
    const sv=vor("zf_sturz"); if(sv!=null&&sv>=12&&sv<=100){ const c=komLetzteCtx.get("zf_sturz"); L.sturz=(c&&c.name)||""; }
    const fv=vor("allg_foul"); L.foul=fv!=null&&fv>=12&&fv<=100;
    const bv=vor("zf_bestzeit"), pv=vor("zf_sprint_finale");
    L.gut=(bv!=null&&bv<=30)||(pv!=null&&pv<=30);
    return L;
  }
  // Nur in der Luecke: ruhig, nichts wartend, Mindestabstaende; waehlt Fueller oder (selten) einen Hallensprecher.
  function komFuellerPruefen(jetzt){
    if(komPausiert||komAktuell||komQueue.length||komVol()<=0||komLadeStatus!=="bereit"||jetzt<komFreiAb)return;
    if(!komZf||komSpielStartMs===0||speed>KOM_FUELLER_TEMPO_MAX)return;
    const seit=jetzt-komSpielStartMs;
    if(seit<KOM_FUELLER_START_MS||jetzt<komRuheAb)return;
    if(jetzt-komLetzteAny<KOM_FUELLER_RUHE_MS||jetzt-komRedeEnde<KOM_FUELLER_RUHE_MS)return;
    if(jetzt-komFuellerEnde<KOM_FUELLER_ABSTAND_MS)return;
    const halleMoeglich=komHalleAnzahl<KOM_HALLE_MAX&&seit>=KOM_HALLE_START_MS&&jetzt-komHalleEnde>=KOM_HALLE_ABSTAND_MS;
    const fuellerMoeglich=komFuellerAnzahl<KOM_FUELLER_MAX;
    if(!halleMoeglich&&!fuellerMoeglich)return;
    const L=komFuellerLage(jetzt);
    if(L.ende)return;
    const arten=[];
    if(fuellerMoeglich)for(const key of Object.keys(KOM_FUELLER)){
      const d=KOM_FUELLER[key];
      if(d.wann!=="immer"&&(L[d.wann]===null||L[d.wann]===false))continue;   // "" (Sturz ohne bekannten Namen) zaehlt als erfuellt
      const l=komArtLetzt.get(key); if(l!=null&&jetzt-l<d.kuehlS*1000)continue;
      if(d.paar&&(jetzt-komLetzteAny<KOM_PAAR_RUHE_MS||jetzt-komRedeEnde<KOM_PAAR_RUHE_MS))continue;
      arten.push({key,gew:d.gew});
    }
    if(halleMoeglich){
      // je laenger der letzte Einwurf her ist, desto eher kommt der naechste (der Werbesprecher soll auch zu hoeren sein)
      const bezug=komHalleAnzahl?komHalleEnde:komSpielStartMs+KOM_HALLE_START_MS-KOM_HALLE_ABSTAND_MS;
      arten.push({key:"halle",gew:1.5+Math.min(8,Math.max(0,jetzt-bezug-KOM_HALLE_ABSTAND_MS)/8000)});
    }
    // Wahl nach Gewicht; scheitert eine Art (nichts Freies), die naechste
    while(arten.length){
      let summe=0; for(const a of arten)summe+=a.gew;
      let r=komRnd()*summe, i=0;
      for(;i<arten.length;i++){ r-=arten[i].gew; if(r<=0)break; }
      const art=arten.splice(Math.min(i,arten.length-1),1)[0];
      if(art.key==="halle"){
        const key=KOM_HALLE[komHalleAnzahl%KOM_HALLE.length];
        const w=komSatzWaehlen(key,{});
        if(!w){ komHalleAnzahl++; continue; }
        komHalleAnzahl++; komArtLetzt.set("halle",jetzt);
        komSatzSpielen(w,key,{},4,jetzt);
        komHalleEnde=jetzt+(w.satz.dauer_ms||3000);
        return;
      }
      if(KOM_FUELLER[art.key].paar){
        const k=komPaarWaehlen(L); if(!k)continue;
        komGesprochen.add(k.id); komArtLetzt.set(art.key,jetzt); komFuellerAnzahl++;
        komLetzterSprecher=k.z[1].sprecher; komRingMerken(k.id);
        komLog.push({id:k.id,ereignis:art.key,name:null,prio:4,t:Math.round(jetzt)});
        const clips=k.z.map((x,n)=>({datei:KOM_SAETZE_PFAD+x.datei,dauerMs:x.dauer_ms||3000,luecke:n===0?KOM_PAAR_LUECKE_MS:0}));
        komKetteSpielen(clips,{id:k.id,sprecher:k.z[1].sprecher},4);
        if(komAktuell)komAktuell.paar=true;
        komFuellerEnde=jetzt+clips.reduce((s,c)=>s+c.dauerMs+c.luecke,0);
        return;
      }
      const ctx={};
      if(art.key==="fue_fuehrung")ctx.name=L.fuehrung;
      else if(art.key==="fue_rueckblick_sturz"&&L.sturz)ctx.name=L.sturz;
      const w=komSatzWaehlen(art.key,ctx); if(!w)continue;
      komArtLetzt.set(art.key,jetzt); komFuellerAnzahl++;
      komSatzSpielen(w,art.key,ctx,4,jetzt);
      komFuellerEnde=jetzt+(w.satz.dauer_ms||3000);
      return;
    }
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
        // Fueller weichen einer Meldung der Stufe 2/3 nur, wenn die Meldung sonst verfiele (sie wartet, solange es geht); Stufe 1 siehe oben
        else if(m&&komAktuell.prio===4&&m.prio<=3&&!(komAktuell.paar&&m.prio===3)&&(komAktuell.endeGeschaetzt||0)-jetzt>Math.max(1200,m.wartS*1000-(jetzt-m.t0)-300))komAbbrechen();
        else if(jetzt-komAktuell.start>20000)komSatzEnde(komAktuell);   // Notbremse: Satz haengt (kein ended-Ereignis)
        return;
      }
      if(!komQueue.length){
        if(!done&&!running){/* Pause des Spiels: Takt bleibt */}
        else if(done)komTaktStoppen();
        else komFuellerPruefen(jetzt);
        return;
      }
      if(komLadeStatus==="fehler"){ komQueue=[]; return; }
      if(komLadeStatus!=="bereit"||jetzt<komFreiAb)return;
      while(komQueue.length){
        const m=komQueue.shift();
        const w=komSatzWaehlen(m.key,m.ctx);
        if(!w)continue;
        komSatzSpielen(w,m.key,m.ctx,m.prio,jetzt);
        break;
      }
    }catch(e){}
  }
  // Spiel pausiert/laeuft weiter: die Stimme haelt mit an (nicht nach dem Ende: dort darf der letzte Satz ausklingen)
  function kommentarSpielLaeuft(an){
    try{
      if(done)return;
      komPausiert=!an; if(an)komRuheAb=wandMs()+KOM_FUELLER_RUHE_MS;
      const au=komAktuell&&komAktuell.audio; if(!au)return;
      if(an){ const p=au.play(); if(p&&p.catch)p.catch(()=>{}); } else au.pause();
    }catch(e){}
  }
  function kommentarLautstaerkeAnwenden(){
    try{
      if(komVol()<=0){ komAbbrechen(); komQueue=[]; return; }
      const au=komAktuell&&komAktuell.audio; if(au)au.volume=komVol();
    }catch(e){}
  }
  function kommentarStopp(){
    try{
      komAbbrechen(); komQueue=[]; komTaktStoppen(); komPausiert=false;
      stimmeAbbrechen(); // offene Live-Stimmen (70-05)
    }catch(e){}
  }
  // neues Spiel: Gedaechtnis des Spiels leeren (der Ringspeicher im Browser bleibt)
  function kommentarZuruecksetzen(){
    kommentarStopp();
    komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[]; komZf=null; komSpielKennung=null; komTdm=null; komTdmKennung=null; komSg=null; komSgKennung=null; komSp=null; komSpKennung=null;
    komFuellerZuruecksetzen();
  }
  function komFuellerZuruecksetzen(){
    komLetzteCtx=new Map(); komLetzteAny=0; komRedeEnde=0; komSpielStartMs=0; komRuheAb=0;
    komFuellerEnde=0; komFuellerAnzahl=0; komHalleEnde=0; komHalleAnzahl=0; komArtLetzt=new Map();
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

  // ---- Grosse Staffel (18.12.): die Motor-Ereignisse als Kommentar --------------------------------------
  // Aufruf aus dem Schritt des sichtbaren Liga-Rennens (84-03, sgzAnschlussSchritt). Liest nur: staffelGrossKommentarEreignisse(S) (84-05) liefert
  // {t,key,ctx} nach Zeit; jede Meldung geht genau einmal an kommentarEreignis. Ohne Ton (stumm, Schnelldurchlauf) tut die Funktion nichts.
  function kommentarStaffelBeobachten(){
    if(disc!=="staffel"||!kommentarAn())return;
    const S=(typeof sgz!=="undefined")?sgz.S:null; if(!S)return;
    if(!komSg||komSgKennung!==S){
      kommentarStopp();
      komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[];
      komFuellerZuruecksetzen(); komSpielStartMs=wandMs();
      komSeed=komSaatAus("sg|"+S.saat+"|"+S.teams.map(t=>t.name).join("|"));
      komSg={gemeldet:new Set(),laenge:-1,fertig:false}; komSgKennung=S; komSpielKennung=null; komZf=null;
      komLaden();
    }
    const G=komSg, n=S.ereignisse.length;
    if(n===G.laenge&&S.fertig===G.fertig)return;
    G.laenge=n; G.fertig=S.fertig;
    for(const e of staffelGrossKommentarEreignisse(S)){
      const k=e.key+"|"+e.t.toFixed(3);
      if(G.gemeldet.has(k))continue;
      G.gemeldet.add(k);
      kommentarEreignis(e.key,e.ctx);
    }
  }

  // ---- Spurt (20.12., Vision Spurt 3): aus dem Rennen abgelesene Ereignisse --------------------------------
  // Aufruf aus stepSpurt() (64-02, Huelle um den Rumpf, nach jedem Tick). Liest nur: Zaehler und Positionen der Laeufer, Kamera, `done`;
  // schreibt nur in eigene Variablen. Im Spurt wird nur kommentiert, was im Bild steht: jeder Akteur muss unter der aktuellen Kamera auf der
  // Leinwand stehen (HYROX: in der Gruppe der Nahkamera). Rempler, Durchbruch, Fuehrungswechsel, Zielgerade und Ziel nur im
  // klassischen Format (Huerden, gemeinsame Bahn); Hatz und HYROX bekommen Ansage und Ende (dort fehlen passende Saetze fuer Ausscheiden und Station).
  function komSpurtImBild(u){
    if(bahnHyroxAktiv)return !!(hyroxCamGruppe&&hyroxCamGruppe.has(u.id));
    const x=camX(Math.max(0,Math.min(1,u.pos||0)));
    return x>=0&&x<=W;
  }
  function kommentarSpurtBeobachten(){
    if(disc!=="spurt"||!LAEUFER||!LAEUFER.length||!kommentarAn())return;
    const kennung=LAEUFER;   // ein neues Rennen baut ein neues Feld auf
    if(!komSp||komSpKennung!==kennung){
      kommentarStopp();
      komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[];
      komFuellerZuruecksetzen(); komSpielStartMs=wandMs();
      komSpKennung=kennung; komSpielKennung=null; komZf=null;   // Fueller gibt es im Spurt noch nicht (Lage-Funktion fehlt)
      komSeed=komSaatAus("sp|"+LAEUFER.map(u=>u.n).join("|"));
      komSp={rempler:new Map(),durch:new Map(),fuehrer:null,finale:new Set(),fertig:[],ende:false};
      komLaden();
      kommentarEreignis("spurt_ansage",{});
    }
    const P=komSp;
    if(!P.ende&&!bahnHatzAktiv&&!bahnHyroxAktiv){
      const lauf=LAEUFER.filter(u=>u.fertig==null&&!u.raus);
      for(const u of LAEUFER){
        const ra=u.getackelt||0, du=u.durchbruch||0;
        const raV=P.rempler.get(u.id)||0, duV=P.durch.get(u.id)||0;
        if(ra>raV){ P.rempler.set(u.id,ra); if(komSpurtImBild(u))kommentarEreignis("spurt_rempler",{name:u.n}); }
        if(du>duV){ P.durch.set(u.id,du); if(komSpurtImBild(u))kommentarEreignis("spurt_durchbruch",{name:u.n}); }
      }
      // Fuehrungswechsel (mit Spielraum, damit Gleichstand nicht flackert) nur, wenn beide im Bild stehen
      if(lauf.length>1){
        let spitze=lauf[0]; for(const u of lauf)if(u.pos>spitze.pos)spitze=u;
        const alt=P.fuehrer==null?null:lauf.find(u=>u.id===P.fuehrer);
        if(!alt)P.fuehrer=spitze.id;
        else if(spitze.id!==alt.id&&spitze.pos>alt.pos+0.012){
          if(alt.pos>0.08&&spitze.pos<0.9&&komSpurtImBild(spitze)&&komSpurtImBild(alt))kommentarEreignis("spurt_fuehrung",{name:spitze.n,von:alt.n});
          P.fuehrer=spitze.id;
        }
        // Zielgerade des Fuehrenden im Bild (einmal je Laeufer)
        if(spitze.pos>=0.9&&!P.finale.has(spitze.id)){ P.finale.add(spitze.id); if(komSpurtImBild(spitze))kommentarEreignis("spurt_sprint_finale",{name:spitze.n}); }
      }
      // Ziel: der Sieger, danach ein knapper Zweiter (nur im Bild)
      const neu=LAEUFER.filter(u=>u.fertig!=null&&!u.raus&&P.fertig.indexOf(u.id)<0).sort((a,b)=>a.fertig-b.fertig);
      for(const u of neu){
        P.fertig.push(u.id);
        if(!komSpurtImBild(u))continue;
        if(P.fertig.length===1)kommentarEreignis("spurt_sieger",{name:u.n});
        else if(P.fertig.length===2){
          const erster=LAEUFER.find(x=>x.id===P.fertig[0]), real=erster?bahnRealSek(u.fertig-erster.fertig):null;
          if(real!=null&&real<0.6)kommentarEreignis("spurt_ziel_knapp",{name:u.n});
        }
      }
    }
    // Ende: Ergebnis (nur neutrale Saetze), Verabschiedung, Silas
    if(done&&!P.ende){ P.ende=true; kommentarEreignis("allg_ergebnis",{}); kommentarEreignis("allg_verabschiedung",{}); kommentarEreignis("hs_silas_ende",{}); }
  }

  // ---- Zeitfahren: aus dem Rennen abgelesene Ereignisse ----------------------------------------------
  // Aufruf am Ende von stepZeitfahren() (64-06). Liest nur: Positionen, Startzeiten, Zielzeiten.
  function kommentarZeitfahrenBeobachten(){
    zfKulisseTakt();   // 64-10: Klangkulisse (auch ohne Kommentar)
    if(!kommentarAn()||!LAEUFER||!LAEUFER.length)return;
    const kennung=LAEUFER;   // ein neues Rennen baut ein neues Feld auf
    if(!komZf||komSpielKennung!==kennung){
      kommentarStopp();
      komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[];
      komFuellerZuruecksetzen(); komSpielStartMs=wandMs();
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
      if(Z.fertig.size===N){ kommentarEreignis("allg_ergebnis",{}); kommentarEreignis("allg_verabschiedung",{}); kommentarEreignis("hs_silas_ende",{}); }
    }
  }

  // ---- TDM (Respawn): aus dem Protokoll abgelesene Ereignisse --------------------------------------------
  // Aufruf aus 82-02: kommentarTdmBeobachten() je Replay-Schritt (Anfang eines Gefechts), kommentarTdmMelden() je Protokoll-Ereignis (nur
  // im Bild, nie im Schnelldurchlauf `still`), kommentarTdmEnde() beim Ende. Liest nur: Protokoll-Ereignisse, Figuren-Namen, Seiten; schreibt nur in eigene Variablen.
  function kommentarTdmBeobachten(){
    if(disc!=="tdm"||!tdmReplay||!kommentarAn())return;
    const R=tdmReplay;
    if(komTdm&&komTdmKennung===R){
      if(komTdm.g!==R.g){ komTdm.g=R.g; komTdm.stand={}; komTdm.maxRueck={}; komTdm.erstes=false; komTdm.comeback=false; komTdm.verl=false; }   // naechstes Gefecht einer Serie
      return;
    }
    kommentarStopp();
    komGesprochen=new Set(); komLetzterSprecher=null; komLetzteMeldung=new Map(); komLog=[];
    komFuellerZuruecksetzen();
    komTdmKennung=R; komZf=null;   // Fueller gibt es im TDM noch nicht (Lage-Funktion fehlt)
    komSeed=komSaatAus("tdm|"+U.map(u=>u.n).join("|"));
    komTdm={g:R.g,stand:{},maxRueck:{},erstes:false,comeback:false,verl:false};
    komLaden();
    kommentarEreignis("tdm_ansage",{});
  }
  function kommentarTdmMelden(e,still,takt){
    if(still||disc!=="tdm"||!tdmReplay||!komTdm||komTdmKennung!==tdmReplay||!kommentarAn())return;
    const R=tdmReplay, A=e.wer!=null?U[e.wer]:null, Z=e.ziel!=null?U[e.ziel]:null;
    switch(e.typ){
      case "ko": {
        if(!Z)break;
        const T=komTdm;
        let flip=false;
        if(A&&A.side!==Z.side){   // Ausschaltung wird dem Ausschalter gutgeschrieben (wie die Seitenwertung des Protokolls)
          const s=A.side, o=Z.side, vor=(T.stand[s]||0)-(T.stand[o]||0);
          T.stand[s]=(T.stand[s]||0)+1;
          const nach=vor+1;
          T.maxRueck[s]=Math.max(T.maxRueck[s]||0,-vor);
          if(nach>=1&&(T.maxRueck[s]||0)>=3&&!T.comeback){ T.comeback=true; flip=true; }
        }
        const liegt=R.respawn&&!tdmRespRueckEreignis(R,e.ziel,takt);
        if(!T.erstes){ T.erstes=true; kommentarEreignis("tdm_first_blood",{name:A?A.n:null}); }
        else if(flip)kommentarEreignis("tdm_comeback",{name:A?A.n:null});
        else if(liegt)kommentarEreignis("tdm_ko_liegt",{name:Z.n});
        else kommentarEreignis("tdm_ausschaltung",{name:Z.n});
        break;
      }
      case "heilen": if(A&&Z)kommentarEreignis("tdm_heilen",{name:A.n}); break;
      case "abfang": if(A)kommentarEreignis("tdm_abfang",{name:A.n}); break;
      case "dreck": if(A)kommentarEreignis(e.art==="falle"?"tdm_falle_stoss":"tdm_dreck",{name:A.n}); break;
      case "foul-gelb": kommentarEreignis("tdm_pfiff",{name:A?A.n:null}); break;
      case "foul-zeit": case "foul-rot": kommentarEreignis("tdm_pfiff_streng",{name:A?A.n:null}); break;
      case "foul-frei": if(!e.ermahnt)kommentarEreignis("tdm_frei",{}); break;
      case "verlaengerung": if(!komTdm.verl){ komTdm.verl=true; kommentarEreignis("tdm_verlaengerung",{}); } break;
      default: break;
    }
  }
  // Ende des Spiels: knapp (hoechstens eine Ausschaltung Unterschied oder Verlaengerung) oder klar, danach Verabschiedung und Silas wie im Zeitfahren.
  function kommentarTdmEnde(){
    if(disc!=="tdm"||!tdmReplay||!komTdm||komTdmKennung!==tdmReplay||!kommentarAn())return;
    const g=tdmReplay.g, st=(tm)=>tm.seite!=null?tm.seite:tm.punkte;
    const a=g.teams[0]?st(g.teams[0]):0, b=g.teams[1]?st(g.teams[1]):0;
    const rg=g.gefecht&&g.gefecht.regel, knapp=Math.abs(a-b)<=1||!!(rg&&g.gefecht.gespielt>rg.takte);
    kommentarEreignis(knapp?"tdm_ende_knapp":"tdm_ende",{});
    kommentarEreignis("allg_verabschiedung",{});
    kommentarEreignis("hs_silas_ende",{});
  }
