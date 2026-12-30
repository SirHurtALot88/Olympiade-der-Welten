  // <hash-aus> KERN-BEST-OF (30.12., Chris "eher 1-2 minuten bei allen diszis"): EIN Baustein fuer alle Disziplinen.
  // REINE ANZEIGE: die Rechnung tickt exakt wie ohne (dieselben anzeigeSechzigstel()), kein rr(), kein Feld an Spielerobjekten.
  // Ablauf: beim Anpfiff einmal stumm im Voraus rechnen (MOTOREN[disc], danach frisch aufbauen), daraus die Szenen waehlen, live dazwischen stumm
  // vorrechnen und nach jedem Sprung kurz eine Lagekarte zeigen (Zeit, Stand, Fuehrung, Abstand). Weicht der Stand vom Vorlauf ab, gibt es keine
  // Spruenge mehr. Spiele unter zwei Minuten laufen ganz. Knopf "Ganzes Spiel". Rueckweg: ?bestof=0 bzw. localStorage olyBestof="0".
  // Anschluss einer weiteren Disziplin: Eintrag in BO_DISZ (Einheit des Standes), sofern ihr Stand aus boStand() kommt und MOTOREN[d].zurueck den Zustand traegt.
  const BO_DISZ=Object.freeze({
    "basketball":{ein:"Punkt",mehr:"Punkten",lauf:7,klar:12,ziel:72},   // lauf: so viele Punkte am Stueck sind ein Lauf; klar: ab diesem Vorsprung bis zum Ende ist entschieden
    "hockey":{ein:"Tor",mehr:"Toren",lauf:2,klar:3}
  });
  // ziel je Disziplin (optional): Basketball weniger Szenen, weil der ruhige Aufbau (61-37) die Halte oben drauflegt (sonst rund 2:00).
  // Alle Zeiten in Anzeige-Sekunden (Tempo 1). ganzBis: kuerzere Spiele bleiben ganz. ziel: gespielte Szenen ohne Karten.
  const BO=Object.freeze({ganzBis:125, ziel:80, start:10, ende:18, endeKlar:9, laufMax:18, vor:4, nach:2.5, karte:2.2, sprung:5, messen:30});
  let bo=null, boKnopf=null, boModus=null, boKarteEl=null, boHaeltBild=false;
  const boAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]bestof=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyBestof")==="0");
    }catch(e){ return true; }
  };
  const boGanz=()=>{ if(boModus==null){ try{ boModus=localStorage.getItem("olyBestofGanz")==="1"; }catch(e){ boModus=false; } } return boModus; };
  const boPasst=()=>!!BO_DISZ[disc]&&!!MOTOREN[disc]&&boAn()&&!schnelldurchAktiv;
  function boKarteSteht(){ return !!bo&&bo.halt>0; }
  const boStand=()=>{ const s=hudErlebnisStand().seiten; return s&&Number.isFinite(s[0])&&Number.isFinite(s[1])?[s[0],s[1]]:null; };

  // ---- AUSWAHL (reine Funktionen, testbar) -------------------------------------------------------------------------------------------------
  // `proben` = [{n,a,b,v,w}] (Tick, Stand, Verletzte, Wert je Spieler) in Reihenfolge, `ende` = letzter Tick, `cfg` = {lauf,klar} aus BO_DISZ.
  // Rueckgabe {momente, klarAb}. rang 1 (Pflicht): neue Fuehrung, Ausgleich, Entscheidung, Lauf, Verletzung. rang 2: sonstiger Punkt, grosser Wertsprung.
  function boMomente(proben,ende,cfg){
    const c=cfg||{lauf:Infinity,klar:Infinity}, aus=[], letzte=proben[proben.length-1];
    const sprung=(p,q)=>(q.w||[]).reduce((m,x,i)=>Math.max(m,Math.abs(x-((p.w||[])[i]??x))),0);
    const spruenge=proben.slice(1).map((q,i)=>sprung(proben[i],q)).filter(x=>x>0).sort((x,y)=>x-y);
    const grosserSprung=spruenge.length?spruenge[Math.floor(spruenge.length*0.8)]:Infinity;
    const vorz=(p)=>Math.sign(p.a-p.b), sieger=letzte?vorz(letzte):0;
    // Entscheidung: der letzte Wechsel auf die Siegerfuehrung. Entschieden: ab hier bleibt der Vorsprung bis zum Ende mindestens `klar`.
    let entscheidung=-1, klarAb=Infinity;
    for(let i=1;i<proben.length;i++)if(sieger&&vorz(proben[i])===sieger&&vorz(proben[i-1])!==sieger)entscheidung=i;
    for(let i=proben.length-1;i>0&&sieger&&(proben[i].a-proben[i].b)*sieger>=c.klar;i--)klarAb=proben[i].n;
    let lauf=null;
    const laufEnde=()=>{ if(lauf&&lauf.punkte>=c.lauf&&lauf.anzahl>1)aus.push({n:lauf.von,bisN:lauf.bis,ns:lauf.ns,g:10+lauf.punkte/c.lauf+(lauf.nach?6:0),rang:1,art:"lauf"}); lauf=null; };
    for(let i=1;i<proben.length;i++){
      const p=proben[i-1], q=proben[i], da=q.a-p.a, db=q.b-p.b, d=Math.abs(da)+Math.abs(db), verletzt=q.v>p.v;
      if(verletzt)aus.push({n:q.n,g:18,rang:1,art:"verletzt"});
      if(!d){ const s=sprung(p,q); if(!verletzt&&s>=grosserSprung)aus.push({n:q.n,g:1+Math.min(1,s/grosserSprung-1),rang:2,art:"aktion"}); continue; }
      const seite=da>0&&db<=0?0:db>0&&da<=0?1:-1;
      if(!lauf||lauf.seite!==seite){ laufEnde(); if(seite>=0)lauf={seite,von:q.n,bis:q.n,punkte:0,anzahl:0,nach:false,ns:[]}; }
      if(lauf){ lauf.punkte+=d; lauf.anzahl++; lauf.bis=q.n; lauf.ns.push(q.n); if(i===entscheidung)lauf.nach=true; }
      const vorher=vorz(p), jetzt=vorz(q);
      if(i===entscheidung)aus.push({n:q.n,g:20,rang:1,art:"entscheidung"});
      else if(jetzt!==vorher)aus.push({n:q.n,g:(jetzt?9:8)+3*q.n/ende,rang:1,art:jetzt?"fuehrung":"ausgleich"});
      else aus.push({n:q.n,g:2+Math.min(2,d/4)+(q.n>ende*0.8&&Math.abs(q.a-q.b)<c.klar?3:0),rang:2,art:"punkt"});
    }
    laufEnde();
    return {momente:aus,klarAb};
  }
  // Fenster in Ticks. `t` = Ticks je Anzeige-Sekunde. Start und Schluss stehen fest, dann die Pflichtmomente nach Gewicht, dann der Rest (Haeufung im
  // selben Zehntel zaehlt weniger). Nach der Entscheidung kommt nur noch eine Szene (und jede Verletzung) vor dem Schluss.
  function boFenster(auswahl,ende,t){
    if(ende<=BO.ganzBis*t)return [{von:0,bis:ende}];
    const klarAb=auswahl.klarAb??Infinity, schluss=ende-(klarAb<ende-BO.ende*t?BO.endeKlar:BO.ende)*t;
    let wahl=[{von:0,bis:BO.start*t},{von:schluss,bis:ende}];
    const vereint=(liste)=>{ const aus=[]; for(const f of [...liste].sort((a,b)=>a.von-b.von)){ const v=aus[aus.length-1]; if(v&&f.von<=v.bis+BO.sprung*t)v.bis=Math.max(v.bis,f.bis); else aus.push({von:f.von,bis:f.bis}); } return aus; };
    const laenge=(liste)=>vereint(liste).reduce((a,f)=>a+(f.bis-f.von)/t,0);
    const fenster=(a,b)=>({von:Math.max(0,a-BO.vor*t),bis:Math.min(ende,b+BO.nach*t)});
    const zehntel={}; let nachher=0;
    const offen=auswahl.momente.slice();
    while(offen.length){
      let best=-1, bw=-Infinity;
      offen.forEach((m,i)=>{ const w=m.rang===1?1000+m.g:m.g-2.5*(zehntel[Math.floor(10*m.n/ende)]||0); if(w>bw){ bw=w; best=i; } });
      const m=offen.splice(best,1)[0], bisN=m.bisN??m.n;
      const spaet=m.n>klarAb&&m.art!=="verletzt";
      if(spaet&&(nachher>=1||bisN>=schluss))continue;
      let neu=[fenster(m.n,bisN)];
      if((neu[0].bis-neu[0].von)/t>BO.laufMax){ const ns=m.ns||[m.n,bisN]; neu=[...new Set([ns[0],ns[ns.length>>1],ns[ns.length-1]])].map(x=>fenster(x,x)); }   // langer Lauf: erster, mittlerer, letzter Treffer
      if(m.rang!==1&&wahl.some(g=>neu[0].von<g.bis&&neu[0].bis>g.von))continue;
      const summe=laenge(wahl.concat(neu));
      if(summe>(auswahl.ziel??BO.ziel)*(m.rang===1?1.1:1))continue;
      if(summe===laenge(wahl))continue;
      wahl=wahl.concat(neu); if(spaet)nachher++;
      const z=Math.floor(10*m.n/ende); zehntel[z]=(zehntel[z]||0)+1;
    }
    return vereint(wahl);
  }
  // Die drei Zeilen der Lagekarte aus Stand, Namen und dem Stand beim letzten Bild.
  function boLageText(stand,namen,einheit,seit){
    const d=Math.abs(stand[0]-stand[1]), vorn=stand[0]>stand[1]?0:1;
    const zahl=(x)=>(Math.round(x*10)/10).toString().replace(".",",");
    const stands=namen[0]+" "+zahl(stand[0])+" : "+zahl(stand[1])+" "+namen[1];
    const fuehrt=d<0.05?"Gleichstand":namen[vorn]+" führt mit "+zahl(d)+" "+(zahl(d)==="1"?einheit.ein:einheit.mehr);
    let inzwischen="";
    if(seit){
      const a=stand[0]-seit[0], b=stand[1]-seit[1];
      if(a>0||b>0)inzwischen="Seit der letzten Szene: "+namen[0]+" +"+zahl(a)+", "+namen[1]+" +"+zahl(b);
    }
    return {stands,fuehrt,inzwischen};
  }

  // ---- ANZEIGE ------------------------------------------------------------------------------------------------------------------------------
  // Alles wegraeumen, was stumme Laeufe (Vorlauf, Sprung) stehen lassen: Pausentafel (verriete den Stand!), Banner, Einblender, Stinger, Schwebetexte.
  // Auch vor der Lagekarte, damit Karte und Banner nie uebereinander liegen.
  function boAufraeumen(){
    vpSichtbarBis=0;
    const vp=typeof document!=="undefined"&&document.getElementById("viertelpause"); if(vp)vp.hidden=true;
    floats.length=0; calloutAus(); hudEinblenderWeg(); stingerAus();
  }
  function boKnopfPflegen(){
    if(typeof document==="undefined")return;
    const sichtbar=!!BO_DISZ[disc]&&boAn();
    if(!boKnopf||!boKnopf.isConnected){
      const vor=document.getElementById("spd"); if(!sichtbar||!vor||!vor.parentNode)return;
      boKnopf=document.createElement("button"); boKnopf.type="button"; boKnopf.className="btn g"; boKnopf.id="bestof";
      boKnopf.title="Best-of (die entscheidenden Szenen) oder das ganze Spiel zeigen";
      boKnopf.onclick=()=>{ boModus=!boGanz(); try{ localStorage.setItem("olyBestofGanz",boModus?"1":"0"); }catch(e){} if(bo)bo.halt=0; boKarte(null); boKnopfPflegen(); };
      vor.parentNode.insertBefore(boKnopf,vor.nextSibling);
    }
    const text=boGanz()?"Ganzes Spiel":"Best-of";
    if(boKnopf.textContent!==text)boKnopf.textContent=text;
    boKnopf.hidden=!sichtbar;
  }
  // Karte ueber der Leinwand (DOM, damit sie fuer jedes Chassis gleich ist).
  function boKarte(k){
    if(typeof document==="undefined")return;
    if(!k){ if(boKarteEl)boKarteEl.remove(); boKarteEl=null; return; }
    const eltern=cv.parentNode; if(!eltern)return;
    if(!boKarteEl||!boKarteEl.isConnected){
      boKarteEl=document.createElement("div"); boKarteEl.id="bestofkarte";
      boKarteEl.style.cssText="position:absolute;transform:translateX(-50%);z-index:30;pointer-events:none;text-align:center;white-space:nowrap;padding:.5em 1.2em;border-radius:12px;background:rgba(12,14,22,.93);border:2px solid rgba(217,169,74,.9);font-family:var(--schrift-zahl,'Barlow Condensed',sans-serif);color:#f8f2e2;line-height:1.3";
      if(getComputedStyle(eltern).position==="static")eltern.style.position="relative";
      eltern.appendChild(boKarteEl);
    }
    boKarteEl.style.left=(cv.offsetLeft+cv.offsetWidth/2)+"px";
    boKarteEl.style.top=(cv.offsetTop+cv.offsetHeight*0.2)+"px";
    boKarteEl.style.fontSize=Math.max(13,Math.min(30,cv.clientWidth*0.021))+"px";
    boKarteEl.textContent="";
    [[k.kopf,"#cbb98f",".8em"],[k.stands,"#ffd45a","1.35em"],[k.fuehrt,"#f8f2e2","1em"],[k.inzwischen,"#cbb98f",".8em"]].forEach(([t,f,g])=>{
      if(!t)return; const z=document.createElement("div"); z.textContent=t; z.style.color=f; z.style.fontSize=g; boKarteEl.appendChild(z);
    });
  }
  const boUhrText=()=>{ const e=document.getElementById("clock"); return e?(e.textContent||"").trim():""; };

  // ---- VORLAUF ------------------------------------------------------------------------------------------------------------------------------
  // Ein Spiel stumm im Voraus: Proben sammeln, danach dasselbe Spiel frisch aufstellen (dieselbe gebuchte Saat).
  function boVorlauf(){
    const M=MOTOREN[disc], saat=gebuchteSaatFuerAktuelleDisziplin(), zf=zeitFaktor();
    const t=60/anzeigeBremse();
    const g=M.sichern(), alt={stumm,schnell:schnelldurchAktiv,ticker:tickerSendeT,ticks:ticksSeitReset,acc:bahnSimAcc};
    const proben=[]; let n=0;
    stumm=true; schnelldurchAktiv=true;
    try{
      if(M.vorher)M.vorher(); M.bau(saat); bahnSimAcc=0;
      const probe=()=>{ const h=hudErlebnisStand(), s=h.seiten; if(s&&Number.isFinite(s[0])&&Number.isFinite(s[1]))proben.push({n,a:s[0],b:s[1],v:momentVerletzt.size,w:h.spieler.map(x=>+x.wert||0)}); };
      probe();
      while(!done&&n<60*1200){ anzeigeSechzigstel(zf); n++; if(n%BO.messen===0)probe(); }
      probe();
    } finally {
      M.zurueck(g);
      stumm=alt.stumm; schnelldurchAktiv=alt.schnell; tickerSendeT=alt.ticker; ticksSeitReset=alt.ticks;
    }
    build(saat); bahnSimAcc=alt.acc;
    boAufraeumen(); HIGHLIGHTS=[]; momentVerletzt.clear(); endstandNachlauf=null; teamFeiern=[]; teamFeierNr=0;
    return {proben,ende:n,t,fenster:boFenster({...boMomente(proben,n,BO_DISZ[disc]),ziel:BO_DISZ[disc].ziel},n,t)};
  }

  // ---- TAKT (aus loop(), 71-01): gibt die neue Anzeige-Zeit `acc` zurueck. `zugabe` = in diesem Bild dazugekommene Sim-Zeit (null = steht). ----------
  // Gezaehlt wird an EINER Stelle: bo.n = ticksSeitReset (anzeigeSechzigstel), egal wer die Ticks ausfuehrt (loop(), ein Sprung, eine Zeremonie).
  // boHaeltBild (Karte, Vorlauf, Sprung): in diesem Bild gibt loop() den Zeremonien (Bully, ruhiger Aufbau) keine Zeit.
  function boTakt(acc,zugabe){
    boKnopfPflegen(); boHaeltBild=false;
    if(zugabe==null||!boPasst()){ if(!boPasst()&&bo){ bo=null; boKarte(null); } return acc; }
    const anfang=ticksSeitReset===0;
    if(!bo||bo.disc!==disc||bo.kader!==SQUAD||(anfang&&bo.n>0)){
      boKarte(null);
      if(!anfang){ bo=null; return acc; }   // mitten im Spiel gibt es kein Drehbuch: ganz zeigen
      bo={disc,kader:SQUAD,n:0,wartet:0,dreh:null,halt:0,i:0,seit:null};
    }
    const R=bo, rest=acc-zugabe;
    R.n=ticksSeitReset;
    boHaeltBild=true;
    if(!R.dreh){
      // Der Vorlauf rechnet das ganze Spiel (wenige Sekunden): erst die Karte zeigen, im naechsten Bild rechnen.
      if(R.wartet++<3){ boKarte({kopf:"Best-of",stands:"Die Regie sichtet das Spiel",fuehrt:"Gleich geht es los"}); return rest; }
      try{ R.dreh=boVorlauf(); }
      catch(err){ try{ console.warn("Best-of: "+(err&&err.message||err)); }catch{} R.dreh={proben:[],ende:0,t:60,fenster:[]}; }
      R.kader=SQUAD; boKarte(null); return rest;
    }
    if(R.halt>0){ R.halt-=zugabe; if(R.halt<=0){ R.halt=0; boKarte(null); } return rest; }
    const D=R.dreh, F=D.fenster;
    while(R.i<F.length&&R.n>=F[R.i].bis)R.i++;
    const f=F[R.i];
    if(!boGanz()&&!done&&f&&f.von-R.n>BO.sprung*D.t){ boSpringen(f); return rest; }
    boHaeltBild=false;
    return acc;
  }
  // Nach einem Sprung darf keine Zeremonie aus dem uebersprungenen Stueck nachgespielt werden. Jede mit eigenem Zustand haengt hier ihren Haken ein.
  function boZeremonienVergessen(){
    if(typeof hkBuVergessen==="function")hkBuVergessen();
    if(typeof bbRuheVergessen==="function")bbRuheVergessen();
  }
  function boSpringen(f){
    const R=bo, D=R.dreh, alt=schnelldurchAktiv, zf=zeitFaktor(), vorher=boStand();
    schnelldurchAktiv=true;
    try{ while(!done&&ticksSeitReset<f.von){ anzeigeSechzigstel(zf); stepFloats(); } R.n=ticksSeitReset; }
    finally{ schnelldurchAktiv=alt; }
    updateHudFeldspiel(); boAufraeumen(); boZeremonienVergessen();
    const s=boStand();
    // Abgleich mit dem Vorlauf: passt der Stand nicht (z. B. Eingriff waehrend des Spiels), wird nichts mehr uebersprungen.
    let soll=null; for(const p of D.proben){ if(p.n>R.n)break; soll=p; }
    let danach=null; for(const p of D.proben)if(p.n>=R.n){ danach=p; break; }
    const gleich=(p)=>p&&Math.abs(p.a-s[0])<0.05&&Math.abs(p.b-s[1])<0.05;
    if(!s||!(gleich(soll)||gleich(danach))){ try{ console.warn("Best-of: Stand weicht vom Vorlauf ab, ganzes Spiel"); }catch{} R.dreh={proben:[],ende:D.ende,t:D.t,fenster:[]}; return; }
    const text=boLageText(s,[VEREIN[0].name,VEREIN[1].name],BO_DISZ[disc],R.seit||vorher);
    R.seit=D.fenster[R.i+1]?(()=>{ let q=null; for(const p of D.proben){ if(p.n>f.bis)break; q=p; } return q?[q.a,q.b]:s; })():s;
    boKarte({kopf:boUhrText(),...text});
    R.halt=BO.karte;
  }
  // Waechter (tests/arena-bestof.test.ts): Vorlauf wie beim Anpfiff, danach darf nichts vom Ergebnis zu sehen oder gemerkt sein.
  function sondenBestofProbe(d){
    if(!BO_DISZ[d]||!MOTOREN[d])return null;
    const vorher=disc; disc=d;
    try{
      build(gebuchteSaatFuerAktuelleDisziplin()); ticksSeitReset=0;
      const dreh=boVorlauf(), vp=document.getElementById("viertelpause"), letzte=dreh.proben[dreh.proben.length-1];
      return {endstand:[letzte.a,letzte.b],stand:boStand(),done,pause:!!(vp&&!vp.hidden)||vpSichtbarBis>0,merker:HIGHLIGHTS.length+momentVerletzt.size+floats.length,
        endeVorgemerkt:!!endstandNachlauf,fenster:dreh.fenster.length,ende:dreh.ende/dreh.t};
    } finally { disc=vorher; }
  }
  // Messen/Tests (window.__arena.bestofStand).
  function sondenBestofStand(){ return bo?{n:bo.n,i:bo.i,halt:+(bo.halt||0).toFixed(2),ganz:boGanz(),fenster:bo.dreh?bo.dreh.fenster.map(f=>({von:+(f.von/bo.dreh.t).toFixed(1),s:+((f.bis-f.von)/bo.dreh.t).toFixed(1)})):null,
      ende:bo.dreh?+(bo.dreh.ende/bo.dreh.t).toFixed(1):null}:null; }
  // </hash-aus>
