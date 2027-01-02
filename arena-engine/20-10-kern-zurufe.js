  // ==================== ZURUFE / EINGRIFFE DES MANAGERS: GEMEINSAMER KERN (30.12., docs/regeln/eingriffe-zurufe.md, docs/design/eingriffe-im-spiel-16-12.md) ====================
  // Chris 30.12.: Zurufe wie "Angriff!" und "Bleib im Feld!", spaeter in ALLEN Disziplinen. Hier steht alles, was jede Disziplin gleich macht: Vorrat, Sperre, Hoer-Wurf, Rufliste,
  // Haltung, Co-Trainer-Takt und die Bruecke zur App. Eine Disziplin meldet nur ihren ANSCHLUSS an (ZR_ANSCHLUSS["id"]={...}, Muster 61-12b). Ohne Anschluss oder ohne Stempel
  // (Umschlag formatByDisciplineId.eingriffe="neu") liefert alles hier 1/falsch/null. Kein rr(), kein Math.random(), kein Feld an Figur-Objekten.
  //
  // GEZEIGT = GEBUCHT: gebucht wird Saat plus Rufliste. Ein Ruf ist {seite, e (Abschnitt: Etappe, Halbzeit ...), t (Spieluhr in Sim-s), art "zuruf"|"haltung"|"uebernahme", befehl, n (Figur-Name)}.
  // Er wirkt, sobald die Spieluhr des Abschnitts t erreicht. Live haengt der Manager ihn 1 Anzeige-s IN DIE ZUKUNFT, darum rechnet der Nachlauf (Server) exakt dasselbe.
  // Die Liste kommt mit `echterKader.zurufeByDisciplineId` (Spielstand) und ueberlebt jeden Neubau des Spiels.
  // CO-TRAINER: eine Seite ohne Listen-Eintrag bis "jetzt" ruft selbst (KI und abwesende Menschen; gleicher Vorrat, gleiche Sperre, gleicher Hoer-Wurf). Wer zuschaut, uebernimmt
  // ("uebernahme", befehl "selbst"; die App schickt das beim Anpfiff) und kann dem Co-Trainer das Rufen wiedergeben (befehl "co").
  // Ein angenommener Ruf verfaellt nie still: beim Wirken zaehlen nur noch harte Gruende (im Ziel, nicht gestartet), nicht die Kraft.
  const ZR=Object.freeze({
    vorrat:3, sperreS:20, warteS:1, zeigS:3.0, kameraS:2.6, kiP:0.3,
    // Hoer-Wurf: 70 % + (Professionalitaet - 50) x 0,5 Prozentpunkte, Naturell +-12, Kapitaen mit Fuehrung +5, geklemmt 30..95 %
    hoerGrund:0.70, hoerProf:0.005, passt:0.12, kapitaen:0.05, hoerMin:0.30, hoerMax:0.95
  });
  const ZR_ANSCHLUSS={};                 // Disziplin-ID -> Anschluss
  let ZR_QA=null;                        // Messhebel/Test: false = aus, true = an (auch ohne Umschlag), null = Regel
  let zrAbKi=false;                      // true: kein Co-Trainer (nur Test/Sonde)
  const zrListen={};                     // Disziplin -> Rufliste (Umschlag plus live gerufene)
  let zrZ=null;                          // Stand des laufenden Spiels: genutzt, haltung, letzte, log
  const zrE=new WeakMap();               // je Spiel-Abschnitt (Schluessel: Figurenliste): {fertig:Set, takt}
  const zrMarken=new WeakMap();          // je Figur: letzter Ruf {befehl,t,hoert,wort?}
  const zrA=()=>ZR_ANSCHLUSS[disc]||null;
  const zrAn=()=>{
    const A=zrA(); if(!A||!A.aktiv())return false;
    if(ZR_QA!=null)return !!ZR_QA;
    const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId; return !!f&&f.eingriffe==="neu";
  };
  const zrListe=()=>{
    let l=zrListen[disc];
    if(!l){ const r=echterKader&&echterKader.zurufeByDisciplineId&&echterKader.zurufeByDisciplineId[disc]; l=zrListen[disc]=Array.isArray(r)?r.map(x=>({...x})):[]; }
    return l;
  };
  // Neues Spiel (nicht: naechster Abschnitt)
  function zrNeu(){ zrZ={genutzt:[[],[]], haltung:[null,null], letzte:[null,null], log:[]}; }
  function zrSichern(){ return zrZ?{genutzt:zrZ.genutzt.map(a=>a.slice()),haltung:zrZ.haltung.slice(),letzte:zrZ.letzte.slice(),log:zrZ.log.slice()}:null; }
  function zrZurueck(a){ zrZ=a?{genutzt:a.genutzt.map(x=>x.slice()),haltung:a.haltung.slice(),letzte:a.letzte.slice(),log:a.log.slice()}:null; }
  const zrStand0=()=>{ if(!zrZ)zrNeu(); return zrZ; };
  const zrAbschnittStand=(A)=>{ const k=A.figuren(); let E=zrE.get(k); if(!E){ E={fertig:new Set(),takt:-1}; zrE.set(k,E); } return E; };
  const zrHaltung=(seite)=>zrAn()?(zrStand0().haltung[seite]||zrA().haltungStandard):null;
  const zrVorrat=(seite)=>Math.max(0,ZR.vorrat-zrStand0().genutzt[seite].length);
  const zrSperreBis=(seite)=>{ const l=zrStand0().letzte[seite], A=zrA(); return l&&l.e===A.abschnitt()?l.t+A.simVon(ZR.sperreS):0; };
  const zrMarke=(u)=>zrMarken.get(u)||null;
  function zrHoerChance(u,befehl){
    const A=zrA(), p=A.spieler(u), w=(k)=>chaWert(p,k), n=A.naturell(befehl,w);
    let c=ZR.hoerGrund+(w("PRO")-50)*ZR.hoerProf;
    if(n.ja)c+=ZR.passt; if(n.nein)c-=ZR.passt;
    const k=A.kapitaen(u.seite); if(k&&k!==u&&chaWert(A.spieler(k),"FUE")>=70)c+=ZR.kapitaen;
    return Math.max(ZR.hoerMin,Math.min(ZR.hoerMax,c));
  }
  // GRUND aus denselben Werten wie zrHoerChance (der staerkste Beitrag in die Richtung des Ergebnisses). Der Wurf selbst liest das nicht. Der Anschluss liefert optional
  // `warum(befehl,w,hoert)` fuer das Naturell; Rueckfall ist die Professionalitaet, sonst "im Lärm überhört".
  function zrHoerWarum(u,befehl,hoert){
    const A=zrA(), p=A.spieler(u), w=(k)=>chaWert(p,k), n=A.naturell(befehl,w), prof=(w("PRO")-50)*ZR.hoerProf;
    const k=A.kapitaen(u.seite), kap=k&&k!==u&&chaWert(A.spieler(k),"FUE")>=70?ZR.kapitaen:0;
    const nat=(hoert?n.ja:n.nein)?ZR.passt:0, pro=Math.max(0,hoert?prof:-prof), eigen=nat>0&&A.warum?A.warum(befehl,w,hoert):null;
    if(eigen&&nat>=pro&&(!hoert||nat>=kap))return eigen;
    if(hoert)return kap>pro?"hört auf den Kapitän":(pro>=0.05?"hört auf die Bank":"hat verstanden");
    return pro>=0.05?"nimmt Ansagen nicht ernst":"im Lärm überhört";
  }
  const zrTeamBefehl=(befehl)=>{ const A=zrA(); return !!(A.teamBefehle&&A.teamBefehle().includes(befehl)); };
  const zrHoerWort=(c)=>c>=0.85?"hört fast immer":c>=0.70?"hört meist":c>=0.50?"mal so, mal so":"hört selten";
  // Ist der Ruf jetzt moeglich? null = ja, sonst Grund (Anzeige und Rechnung lesen dieselbe Funktion). "frei" = Haltungswechsel, waehrend die Uhr steht (t=0).
  function zrGrund(seite,r,wirken){
    if(!zrAn())return "Zurufe sind aus";
    if(r.art==="uebernahme")return null;
    const A=zrA(), Z=zrStand0(), frei=r.art==="haltung"&&r.t===0;
    if(r.art==="haltung"){
      const h=A.haltungen(); if(!h||!h[r.befehl])return "gibt es hier nicht";
      if((Z.haltung[seite]||A.haltungStandard)===r.befehl)return "gilt schon";
    } else if(r.art==="zuruf"){
      if(!A.befehle()[r.befehl])return "passt jetzt nicht";
      if(zrTeamBefehl(r.befehl)){ const g=A.teamGrund(seite,r.befehl,r.t,wirken); if(g)return g; }
      else { const u=A.figur(seite,r.n); if(!u)return "kein Spieler"; const g=A.grund(u,r.befehl,r.t,wirken); if(g)return g; }
    } else return "unbekannt";
    if(frei)return null;
    if(zrVorrat(seite)<=0)return "Vorrat leer";
    if(r.t<zrSperreBis(seite))return "Sperre";
    return null;
  }
  function zrWirkt(r,quelle){
    const A=zrA(), seite=r.seite, frei=r.art==="haltung"&&r.t===0, t=A.uhr();
    if(zrGrund(seite,{...r,t:frei?0:t},true)!=null)return false;
    if(r.art==="uebernahme")return true;
    const Z=zrStand0();
    if(!frei){ Z.genutzt[seite].push({e:A.abschnitt(),t}); Z.letzte[seite]={e:A.abschnitt(),t}; }
    const team=r.art==="zuruf"&&zrTeamBefehl(r.befehl), hoerer=[];
    let u=null, hoert=true, folge=null;
    if(r.art==="haltung")Z.haltung[seite]=r.befehl;
    else {
      u=team?A.kapitaen(seite):A.figur(seite,r.n);
      // je Angesprochenem ein eigener Hoer-Wurf (Hash mit Name); ein Ruf aus dem Vorrat insgesamt
      for(const o of team?A.teamHoerer(seite,r.befehl):[u]){
        const h=kernHash(A.saat(),chaNamenZahl(o.n)^Math.imul(A.abschnitt()+1,7919),Math.round(t*60)+r.befehl.length*131)<zrHoerChance(o,r.befehl);
        const hindert=h&&A.hindert?A.hindert(o,r.befehl):null, warum=hindert||zrHoerWarum(o,r.befehl,h);
        zrMarken.set(o,{befehl:r.befehl,t,hoert:h,warum,hindert:!!hindert});
        hoerer.push({n:o.n,hoert:h,warum,...(hindert?{hindert:true}:{})});
        if(h&&!hindert){ const f=A.wirke(o,r.befehl)||null; if(!team)folge=f; }
      }
      hoert=hoerer.some(x=>x.hoert);
    }
    const wort=r.art==="haltung"?A.haltungen()[r.befehl]:A.alleBefehle[r.befehl];
    Z.log.push({e:A.abschnitt(),t,seite,n:u?u.n:null,art:r.art,befehl:r.befehl,hoert,wer:quelle,hoerer,wort,...(frei?{frei:true}:{}),...(folge?{folge}:{})});
    if(!stumm)A.zeige({seite,u,wort,hoert,quelle,uebrig:zrVorrat(seite),team,hoerer});
    return true;
  }
  // Coacht die Seite selbst? Es zaehlt ihr letzter Eintrag (bis `alle`: auch wartende)
  const zrMensch=(seite,alle)=>{
    const A=zrA(), e=A.abschnitt(), t=A.uhr(); let l=null;
    for(const x of zrListe()){ if(x.seite===seite&&(alle||x.e<e||(x.e===e&&x.t<=t)))l=x; }
    return !!l&&!(l.art==="uebernahme"&&l.befehl==="co");
  };
  // Jeder Rechenschritt der Disziplin: faellige Rufe, dann (einmal je Anzeige-Sekunde) der Co-Trainer
  function zrSchritt(){
    if(!zrAn())return;
    const A=zrA(); zrStand0(); const E=zrAbschnittStand(A), e=A.abschnitt(), t=A.uhr();
    for(const r of zrListe()){ if(r.e!==e||E.fertig.has(r)||r.t>t)continue; E.fertig.add(r); zrWirkt(r,r.wer||"manager"); }
    const takt=Math.floor(t/A.simVon(1));
    if(takt===E.takt)return;
    E.takt=takt; if(zrAbKi||t<=A.simVon(4))return;
    for(const seite of [0,1]){
      if(zrMensch(seite)||zrVorrat(seite)<=0||t<zrSperreBis(seite))continue;
      if(kernHash(A.saat(),seite*977+e*7919,takt)>=ZR.kiP)continue;
      A.ki(seite,(r)=>{ const x={seite,e,t:A.uhr(),...r}; if(zrGrund(seite,x)!=null)return false; return zrWirkt(x,"cotrainer"); });
    }
  }
  // ---- BRUECKE ZUR APP (window.__arena.zurufStand / zuruf / zurufeSetzen) ----
  function zrBrueckeStand(){
    if(!zrAn())return {an:false};
    const A=zrA(), Z=zrStand0(), befehle=A.befehle(), t=A.uhr();
    return {an:true, disziplin:disc, abschnitt:A.abschnitt(), abschnittName:A.abschnittName(), t, fertig:A.vorbei(), pause:A.pause(), befehle, teamBefehle:A.teamBefehle?A.teamBefehle():[], haltungen:A.haltungen(), vorratMax:ZR.vorrat,
      seiten:[0,1].map(seite=>({seite, name:VEREIN[seite]?VEREIN[seite].name:"", vorrat:zrVorrat(seite), sperreS:Math.max(0,Math.ceil(A.anzeigeS(Math.max(0,zrSperreBis(seite)-t)))), haltung:Z.haltung[seite]||A.haltungStandard, mensch:zrMensch(seite,true), schutz:A.schutz?A.schutz(seite):null,
        figuren:A.liste(seite).map(u=>({...A.karte(u), n:u.n,
          befehle:Object.fromEntries(Object.keys(befehle).map(b=>[b,{hoert:zrHoerWort(zrHoerChance(u,b)),grund:zrTeamBefehl(b)&&A.kapitaen(seite)===u?"ist der Kapitän":zrGrund(seite,{art:"zuruf",befehl:b,n:u.n,t:t+A.simVon(ZR.warteS)})}]))}))})),
      log:Z.log.slice(-6)};
  }
  // Manager ruft live: haengt den Ruf in die Zukunft und gibt ihn zurueck (die App speichert genau diesen Eintrag)
  function zrRufen(seite,ruf){
    if(!zrAn())return {fehler:"Zurufe sind aus"};
    const A=zrA(); if(A.vorbei())return {fehler:"Das Spiel ist vorbei"};
    const t=A.uhr(), r={seite,e:A.abschnitt(),t:ruf.art==="uebernahme"?t:(ruf.art==="haltung"&&A.pause()?0:t+A.simVon(ZR.warteS)),art:ruf.art,befehl:ruf.befehl||"",n:ruf.n||null};
    if(r.art==="zuruf"&&zrTeamBefehl(r.befehl)){ const k=A.kapitaen(seite); r.n=k?k.n:null; }
    const grund=zrGrund(seite,r); if(grund!=null)return {fehler:grund};
    const frei=r.art==="haltung"&&r.t===0, l=zrListe();
    // ein schon wartender Ruf derselben Seite sperrt wie ein gewirkter
    if(r.art!=="uebernahme"&&!frei&&l.some(x=>x.seite===seite&&x.e===r.e&&x.art!=="uebernahme"&&x.t>t))return {fehler:"Sperre"};
    l.push(r);
    if(A.vorRuf)A.vorRuf();
    if(frei){ zrAbschnittStand(A).fertig.add(r); zrWirkt(r,"manager"); }
    return {ruf:{...r}};
  }
  // Rufe von ausserhalb (anderer Mensch, Neuladen): neue uebernehmen. Liegt einer in der Vergangenheit, meldet `neuBauen` (die App baut den Motor neu auf).
  function zrSetzen(liste){
    if(!zrAn()||!Array.isArray(liste))return {neu:0,neuBauen:false};
    const A=zrA(), l=zrListe(), key=(x)=>[x.seite,x.e,x.t,x.art,x.befehl,x.n].join("|"), da=new Set(l.map(key));
    let neu=0, alt=false;
    for(const x of liste){ if(da.has(key(x)))continue; l.push({...x}); neu++; if(x.e<A.abschnitt()||(x.e===A.abschnitt()&&x.t<=A.uhr()))alt=true; }
    return {neu,neuBauen:alt&&A.uhr()>0};
  }
  // ---- BILANZ AM ENDE: hat sich der Ruf ausgewirkt? Derselbe Lauf (gleiche Saat, gleiche uebrige Rufe) einmal mit und einmal ohne genau diesen Ruf, nichts geschaetzt.
  // Gerechnet wird inkrementell: HOECHSTENS EIN stummer Lauf je Aufruf. Die Rufliste der Laeufe ist das Protokoll des Spiels (auch die Rufe des Co-Trainers, als feste Liste eingefroren;
  // im Lauf selbst ruft niemand dazu). Der Anschluss liefert lauf() -> {fahrer:{Schluessel:{zeit,platz,puste,spar,schatten}}, team:[s,s], ergebnis:[text,text]}.
  let zrBil=null;
  function zrBilanzLauf(liste){
    const A=zrA(), d=disc, alt=zrListen[d], ki=zrAbKi;
    zrListen[d]=liste.map(x=>({e:x.e,t:x.frei?0:x.t,seite:x.seite,art:x.art,befehl:x.befehl,n:x.n,wer:x.wer})); zrAbKi=true;
    try{ return A.lauf(); } finally { zrAbKi=ki; if(alt)zrListen[d]=alt; else delete zrListen[d]; }
  }
  function zrBilanz(seite){
    if(!zrAn())return null;
    const A=zrA(); if(!A.lauf||!A.vorbei())return null;
    const log=zrStand0().log, key=disc+"|"+A.saat()+"|"+A.liste(0).concat(A.liste(1)).map(u=>u.n).join(",")+"|"+JSON.stringify(log);
    if(!zrBil||zrBil.key!==key)zrBil={key,mit:null,ohne:new Map(),da:[null,null]};
    const B=zrBil; if(B.da[seite])return B.da[seite];
    const eigen=log.map((x,i)=>({x,i})).filter(o=>o.x.seite===seite);
    const noetig=eigen.filter(o=>o.x.hoert), von=eigen.length?1+noetig.length:0;
    if(von){
      if(!B.mit)B.mit=zrBilanzLauf(log);
      else { const o=noetig.find(q=>!B.ohne.has(q.i)); if(o)B.ohne.set(o.i,zrBilanzLauf(log.filter((x,i)=>i!==o.i))); }
      const fertig=1+noetig.filter(o=>B.ohne.has(o.i)).length;
      if(fertig<von)return {stand:"rechnet",fertig,von};
    }
    const r1=(v)=>Math.round(v*10)/10;
    const rufe=eigen.map(({x,i})=>{
      const m=B.mit, o=x.hoert?B.ohne.get(i):m, n=A.betroffen(x);
      let betroffen=null;
      if(n!=null){
        const k=A.schluessel(x.seite,n), a=m.fahrer[k], b=o.fahrer[k];
        // Puste gespart: beim Schutz das im Windschatten Gesparte, sonst der Unterschied im Verbrauch (ein leerer Fahrer verbraucht von sich aus weniger, darum nicht beim Schutz)
        if(a&&b)betroffen={n, zeitS:a.zeit!=null&&b.zeit!=null?r1(a.zeit-b.zeit):null, plaetze:b.platz-a.platz, pusteProzent:r1((A.schuetzt&&A.schuetzt(x.befehl)?a.spar-b.spar:b.puste-a.puste)*100), schattenS:r1(a.schatten-b.schatten)};
      }
      const team={zeitS:r1(m.team[seite]-o.team[seite]), ergebnisVorher:o.ergebnis[seite], ergebnisNachher:m.ergebnis[seite]};
      const wirkt=!!x.hoert&&(Math.abs(team.zeitS)>=0.1||!!(betroffen&&(Math.abs(betroffen.zeitS||0)>=0.1||Math.abs(betroffen.pusteProzent)>=0.5||Math.abs(betroffen.schattenS)>=0.5||betroffen.plaetze)));
      const s=Math.max(0,Math.floor(A.anzeigeS(x.t)));
      return {abschnitt:A.abschnittNameVon(x.e), t:Math.floor(s/60)+":"+String(s%60).padStart(2,"0"), art:x.art, befehl:x.befehl, wort:x.wort, n:x.n, wer:x.wer, hoerer:x.hoerer.map(h=>({...h})), wirkt, betroffen, team};
    });
    // Team-Zeile: der ganze Lauf dieser Seite, wie er war
    return (B.da[seite]={stand:"da", rufe, team:{zeitS:B.mit?r1(B.mit.team[seite]):null, ergebnis:B.mit?B.mit.ergebnis[seite]:null}});
  }
  function zrQa(q){ if(q&&"an" in q)ZR_QA=q.an; if(q&&"cotrainer" in q)zrAbKi=q.cotrainer===false; if(q&&"liste" in q)zrListen[disc]=q.liste?q.liste.map(x=>({...x})):[]; return {an:ZR_QA,cotrainer:!zrAbKi,liste:zrListe().slice()}; }
  // ---- BILD (gemeinsam): Ruf-Wellen am Boden und Etikett ueber dem Kopf. `marken` = {befehl:[WORT, Farbe]}; die Disziplin liefert Fusspunkt, Figurhoehe und Etikett-Platz. ----
  function zrZeichneMarke(o){
    const {x,fy,fh,farbe,txt,frisch,alter,gehoert,etikett}=o;
    ctx.save(); ctx.lineCap="round";
    if(frisch){
      for(let i=0;i<3;i++){ const q=(alter+i/3)%1; ctx.globalAlpha=(1-q)*0.85; ctx.strokeStyle=farbe; ctx.lineWidth=Math.max(2,0.035*fh);
        ctx.beginPath(); ctx.ellipse(x,fy,(0.2+q*0.55)*fh,(0.1+q*0.28)*fh,0,0,Math.PI*2); ctx.stroke(); }
    } else { ctx.globalAlpha=0.85; ctx.strokeStyle=farbe; ctx.lineWidth=Math.max(2,0.03*fh); ctx.setLineDash([6,5]); ctx.beginPath(); ctx.ellipse(x,fy,0.26*fh,0.13*fh,0,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha=1;
    if(etikett){
      const fs=Math.max(12,Math.round(0.17*fh)); ctx.font="800 "+fs+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const w=ctx.measureText(txt).width+fs, h=Math.round(fs*1.3), p=etikett(w,h);
      ctx.fillStyle="rgba(12,14,20,0.88)"; ctx.fillRect(Math.round(p.x-w/2),Math.round(p.y-h/2),Math.round(w),h);
      ctx.strokeStyle=farbe; ctx.lineWidth=2; if(!gehoert)ctx.setLineDash([4,3]); ctx.strokeRect(Math.round(p.x-w/2)+0.5,Math.round(p.y-h/2)+0.5,Math.round(w),h); ctx.setLineDash([]);
      ctx.fillStyle=farbe; ctx.fillText(txt,p.x,p.y+1);
    }
    ctx.restore();
  }
