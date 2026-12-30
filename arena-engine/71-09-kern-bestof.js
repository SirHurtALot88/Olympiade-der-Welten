  // <hash-aus> KERN-BEST-OF (30.12., Chris "eher 1-2 minuten bei allen diszis"): EIN Baustein fuer alle Disziplinen.
  // REINE ANZEIGE: die Rechnung tickt exakt wie ohne (dieselben anzeigeSechzigstel()), kein rr(), kein Feld an Spielerobjekten.
  // Ablauf: beim Anpfiff einmal stumm im Voraus rechnen (MOTOREN[disc], danach frisch aufbauen), daraus die Szenen waehlen, live dazwischen stumm
  // vorrechnen und nach jedem Sprung kurz eine Lagekarte zeigen (Zeit, Stand, Fuehrung, Abstand). Weicht der Stand vom Vorlauf ab, gibt es keine
  // Spruenge mehr. Spiele unter zwei Minuten laufen ganz. Knopf "Ganzes Spiel". Rueckweg: ?bestof=0 bzw. localStorage olyBestof="0".
  // Anschluss einer weiteren Disziplin: Eintrag in BO_DISZ (Einheit des Standes), sofern ihr Stand aus boStand() kommt und MOTOREN[d].zurueck den Zustand traegt.
  const BO_DISZ=Object.freeze({
    "basketball":{ein:"Punkt",mehr:"Punkten"},
    "hockey":{ein:"Tor",mehr:"Toren"}
  });
  // Alle Zeiten in Anzeige-Sekunden (Tempo 1). ganzBis: kuerzere Spiele bleiben ganz. ziel: gespielte Szenen ohne Karten.
  const BO=Object.freeze({ganzBis:125, ziel:80, start:10, ende:18, vor:4, nach:2.5, karte:2.2, sprung:5, messen:30});
  let bo=null, boKnopf=null, boModus=null, boKarteEl=null;
  const boAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]bestof=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyBestof")==="0");
    }catch(e){ return true; }
  };
  const boGanz=()=>{ if(boModus==null){ try{ boModus=localStorage.getItem("olyBestofGanz")==="1"; }catch(e){ boModus=false; } } return boModus; };
  const boPasst=()=>!!BO_DISZ[disc]&&!!MOTOREN[disc]&&boAn()&&!schnelldurchAktiv;
  const boStand=()=>{ const s=hudErlebnisStand().seiten; return s&&Number.isFinite(s[0])&&Number.isFinite(s[1])?[s[0],s[1]]:null; };

  // ---- AUSWAHL (reine Funktionen, testbar) -------------------------------------------------------------------------------------------------
  // `proben` = [{n,a,b,v,w}] (Tick, Stand, Verletzte, Wert je Spieler) in Reihenfolge -> Momente mit Gewicht. `ende` = letzter Tick.
  // Ohne Zaehlbares zaehlt der groesste Sprung eines Spielerwerts als kleiner Moment (grosse Parade, Zweikampf): er fuellt torarme Spiele auf.
  function boMomente(proben,ende){
    const aus=[], deltas=[];
    const sprung=(p,q)=>(q.w||[]).reduce((m,x,i)=>Math.max(m,Math.abs(x-((p.w||[])[i]??x))),0);
    const spruenge=proben.slice(1).map((q,i)=>sprung(proben[i],q)).filter(x=>x>0).sort((x,y)=>x-y);
    const grosserSprung=spruenge.length?spruenge[Math.floor(spruenge.length*0.8)]:Infinity;
    for(let i=1;i<proben.length;i++){ const d=Math.abs(proben[i].a-proben[i-1].a)+Math.abs(proben[i].b-proben[i-1].b); if(d>0)deltas.push(d); }
    deltas.sort((x,y)=>x-y);
    const ueblich=deltas.length?deltas[deltas.length>>1]:1;
    for(let i=1;i<proben.length;i++){
      const p=proben[i-1], q=proben[i], d=Math.abs(q.a-p.a)+Math.abs(q.b-p.b), verletzt=q.v>p.v;
      const s=sprung(p,q);
      if(!d&&!verletzt){ if(s>=grosserSprung)aus.push({n:q.n,g:1+Math.min(1,s/grosserSprung-1),art:"aktion"}); continue; }
      const vorher=Math.sign(p.a-p.b), jetzt=Math.sign(q.a-q.b);
      let g=verletzt?9:0;
      if(d){
        g+=2+Math.min(3,d/ueblich);
        if(jetzt&&jetzt!==vorher)g+=4;                          // neue Fuehrung
        else if(!jetzt&&vorher)g+=3;                            // Ausgleich
        if(q.n>ende*0.8)g+=Math.abs(q.a-q.b)<=ueblich*3?4:1;    // Schluss
      }
      aus.push({n:q.n,g,art:verletzt?"verletzt":"punkt"});
    }
    return aus;
  }
  // Fenster in Ticks. `t` = Ticks je Anzeige-Sekunde. Start und Schluss stehen fest, der Rest nach Gewicht; Haeufung im selben Zehntel zaehlt weniger.
  function boFenster(momente,ende,t){
    if(ende<=BO.ganzBis*t)return [{von:0,bis:ende}];
    const wahl=[{von:0,bis:BO.start*t},{von:ende-BO.ende*t,bis:ende}], zehntel={};
    let summe=BO.start+BO.ende;
    const offen=momente.slice();
    while(offen.length){
      let best=-1, bw=-Infinity;
      offen.forEach((m,i)=>{ const w=m.g-2.5*(zehntel[Math.floor(10*m.n/ende)]||0); if(w>bw){ bw=w; best=i; } });
      const m=offen.splice(best,1)[0];
      const f={von:Math.max(0,m.n-BO.vor*t),bis:Math.min(ende,m.n+BO.nach*t)};
      if(wahl.some(g=>f.von<g.bis&&f.bis>g.von))continue;
      const d=(f.bis-f.von)/t; if(summe+d>BO.ziel)continue;
      summe+=d; wahl.push(f); const z=Math.floor(10*m.n/ende); zehntel[z]=(zehntel[z]||0)+1;
    }
    wahl.sort((a,b)=>a.von-b.von);
    const aus=[];
    for(const f of wahl){ const v=aus[aus.length-1]; if(v&&f.von<=v.bis+BO.sprung*t)v.bis=Math.max(v.bis,f.bis); else aus.push({von:f.von,bis:f.bis}); }
    return aus;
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
    floats.length=0; calloutAus(); HIGHLIGHTS=[]; momentVerletzt.clear(); endstandNachlauf=null; teamFeiern=[]; teamFeierNr=0;
    return {proben,ende:n,t,fenster:boFenster(boMomente(proben,n),n,t)};
  }

  // ---- TAKT (aus loop(), 71-01): gibt die neue Anzeige-Zeit `acc` zurueck. `zugabe` = in diesem Bild dazugekommene Sim-Zeit (null = steht). ----------
  // bo.n zaehlt die gezeigten UND uebersprungenen Ticks; die Schleife in loop() rechnet `floor(acc*60)` Ticks, hier wird genau das mitgezaehlt.
  function boTakt(acc,zugabe){
    boKnopfPflegen();
    if(zugabe==null||!boPasst()){ if(!boPasst()&&bo){ bo=null; boKarte(null); } return acc; }
    const anfang=ticksSeitReset===0;
    if(!bo||bo.disc!==disc||bo.kader!==SQUAD||(anfang&&bo.n>0)){
      boKarte(null);
      if(!anfang){ bo=null; return acc; }   // mitten im Spiel gibt es kein Drehbuch: ganz zeigen
      bo={disc,kader:SQUAD,n:0,wartet:0,dreh:null,halt:0,i:0,seit:null};
    }
    const R=bo, rest=acc-zugabe;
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
    R.n+=Math.floor(acc*60+1e-9);
    return acc;
  }
  function boSpringen(f){
    const R=bo, D=R.dreh, alt=schnelldurchAktiv, zf=zeitFaktor(), vorher=boStand();
    schnelldurchAktiv=true;
    try{ while(!done&&R.n<f.von){ anzeigeSechzigstel(zf); stepFloats(); R.n++; } }
    finally{ schnelldurchAktiv=alt; }
    floats.length=0; calloutAus();
    updateHudFeldspiel();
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
  // Messen/Tests (window.__arena.bestofStand).
  function sondenBestofStand(){ return bo?{n:bo.n,i:bo.i,halt:+(bo.halt||0).toFixed(2),ganz:boGanz(),fenster:bo.dreh?bo.dreh.fenster.map(f=>({von:+(f.von/bo.dreh.t).toFixed(1),s:+((f.bis-f.von)/bo.dreh.t).toFixed(1)})):null,
      ende:bo.dreh?+(bo.dreh.ende/bo.dreh.t).toFixed(1):null}:null; }
  // </hash-aus>
