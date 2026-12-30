  // <hash-aus> ZEITFAHREN-BEST-OF (29.12., Chris "Die Laenge ist egal, wenn man ein Best-of sieht"): Start, Duelle, Angriffe, Einbrueche, Stuerze, Zieleinlaeufe, Endstand.
  // REINE ANZEIGE (Muster 46-10b-fechten-regie): die Rechnung tickt exakt wie ohne Regie (dieselben anzeigeSechzigstel()), kein rr(), kein Feld an Laeufer-Objekten.
  // Ein Zeitfahren ist keine feststehende Warteschlange: die Regie faehrt das Rennen darum beim Anpfiff EINMAL stumm im Voraus (dieselbe Saat, dieselben Plaene, sichern()/zurueck()),
  // merkt sich die Momente und baut das Rennen danach neu auf. Live werden die Stellen dazwischen stumm vorgerechnet; nach jedem Sprung steht das Spiel kurz still und eine Karte sagt
  // Zeit, Fuehrung, Abstand und die Lage in einem Satz. Knopf "Ganzes Spiel" zeigt alles ohne Spruenge. Rueckweg: ?zfregie=0 bzw. localStorage olyZfRegie="0".

  // Alle Zeiten in Anzeige-Sekunden (Tempo 1). je = Fenster-Budget je Etappe (mit Start und Ziel), karte = Standbild nach einem Sprung, sprung = kuerzere Luecken werden durchgespielt.
  const ZF_BO=Object.freeze({je:45, karte:2.2, sprung:4, nachspiel:3, start:6, paarFig:2});
  // Art -> [Vorlauf, Nachlauf, Gewicht]. Der Vorlauf stellt die Kamera auf, bevor die Aktion passiert.
  const ZF_BO_ART=Object.freeze({
    sturz:[4,5,10], einbruch:[2.5,4,8], angriff:[2,6,8], fuehrung:[3,4,7], duell:[3,4,7], hilfe:[3,4,6], rempler:[3,3.5,5], erholt:[2,3,4], abprall:[3,3,3]
  });
  const ZF_BO_KONTAKT=Object.freeze({sturz:"sturz",rausschub:"sturz",raus:"sturz",rempler:"rempler",hilfe:"hilfe",abgeprallt:"abprall",abprall:"abprall"});
  let zfBo=null, zfBoKnopf=null, zfBoModus=null;
  const zfBoAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]zfregie=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyZfRegie")==="0");
    }catch(e){ return true; }
  };
  const zfBoGanz=()=>{ if(zfBoModus==null){ try{ zfBoModus=localStorage.getItem("olyZfGanz")==="1"; }catch(e){ zfBoModus=false; } } return zfBoModus; };
  const zfBoPasst=()=>disc==="time-trial"&&istBahn(disc)&&zfRfAn()&&zfIso()&&zfBoAn()&&!schnelldurchAktiv&&LAEUFER.length>1;

  function zfBoKnopfPflegen(){
    if(typeof document==="undefined")return;
    const sichtbar=disc==="time-trial"&&zfRfAn()&&zfIso()&&zfBoAn();
    if(!zfBoKnopf||!zfBoKnopf.isConnected){
      const vor=document.getElementById("spd"); if(!sichtbar||!vor||!vor.parentNode)return;
      zfBoKnopf=document.createElement("button"); zfBoKnopf.type="button"; zfBoKnopf.className="btn g"; zfBoKnopf.id="zfregie";
      zfBoKnopf.title="Best-of (die entscheidenden Szenen) oder das ganze Rennen zeigen";
      zfBoKnopf.onclick=()=>{ zfBoModus=!zfBoGanz(); try{ localStorage.setItem("olyZfGanz",zfBoModus?"1":"0"); }catch(e){} if(zfBo){ zfBo.halt=0; zfBo.karte=null; } zfBoKnopfPflegen(); };
      vor.parentNode.insertBefore(zfBoKnopf,vor.nextSibling);
    }
    const text=zfBoGanz()?"Ganzes Spiel":"Best-of";
    if(zfBoKnopf.textContent!==text)zfBoKnopf.textContent=text;
    zfBoKnopf.hidden=!sichtbar;
  }

  // ---- DREHBUCH -----------------------------------------------------------------------------------------------------------------------------
  // Aus den Momenten eines Rennens die Fenster je Etappe (reine Funktion, testbar). `momente` = [{e,t,art,id,duell}], `etappen` = [{start,erster,letzter,besterZiel,feld}], Zeiten in Sim-Sekunden,
  // `s` = Sim-Sekunden je Anzeige-Sekunde. Start und Zieleinlaeufe stehen fest; die uebrigen Momente fuellen das Budget nach Gewicht, jede weitere Szene derselben Art zaehlt weniger.
  function zfBoFenster(momente,etappen,s){
    const aus=[];
    etappen.forEach((et,e)=>{
      if(!et||et.erster==null)return;
      const fest=[{e,von:0,bis:et.start+ZF_BO.start*s,art:"start",id:null,duell:null}];
      if(et.feld)fest.push({e,von:et.erster-7*s,bis:et.erster+4*s,art:"ziel",id:null,duell:null});
      else {
        if(et.besterZiel!=null&&et.letzter-et.besterZiel>9*s)fest.push({e,von:et.besterZiel-5*s,bis:et.besterZiel+3*s,art:"ziel",id:null,duell:null});
        fest.push({e,von:et.letzter-9*s,bis:et.letzter+3*s,art:"ziel",id:null,duell:null});
      }
      let summe=fest.reduce((a,f)=>a+(f.bis-f.von)/s,0);
      const wahl=fest.slice(), anz={};
      const offen=momente.filter(m=>m.e===e&&ZF_BO_ART[m.art]);
      while(offen.length){
        let best=-1, bw=-Infinity;
        offen.forEach((m,i)=>{ const w=ZF_BO_ART[m.art][2]+(m.bonus||0)-4*(anz[m.art]||0); if(w>bw||(w===bw&&m.t<offen[best].t)){ bw=w; best=i; } });
        const m=offen.splice(best,1)[0], a=ZF_BO_ART[m.art];
        const f={e,t:m.t,von:Math.max(0,m.t-a[0]*s),bis:m.t+a[1]*s,art:m.art,id:m.id,duell:m.duell??null};
        if(wahl.some(g=>f.von<g.bis+1*s&&f.bis>g.von-1*s))continue;     // ueberschneidet eine gewaehlte Szene: die erste gewinnt, nichts wird angeschnitten
        const d=(f.bis-f.von)/s; if(summe+d>ZF_BO.je)continue;
        summe+=d; wahl.push(f); anz[m.art]=(anz[m.art]||0)+1;
      }
      wahl.sort((a,b)=>a.von-b.von);
      for(const f of wahl){ const v=aus[aus.length-1]; if(v&&v.e===e&&f.von<=v.bis+ZF_BO.sprung*s){ if(f.bis>v.bis)v.bis=f.bis; v.teile.push(f); } else aus.push({e,von:f.von,bis:f.bis,teile:[f]}); }
    });
    return aus;
  }
  // Ein Rennen stumm im Voraus: Momente und Etappen-Eckzeiten sammeln. Danach ist der Zustand wie vorher (der Aufrufer baut das Rennen neu auf).
  function zfBoVorlauf(saat,plaene){
    const M=MOTOREN["time-trial"], g=M.sichern(), alt=stumm;
    const momente=[], etappen=[];
    stumm=true;
    try{
      M.vorher(); M.bau(saat);
      for(const u of LAEUFER){ const p=plaene.get(u.id); if(p&&p!==u.plan)planWechsel(u,p); }
      const s=zfSimVon(1); let e=-1, n=0, gesehen=0, leer=null, gefangen=null, atk=null, front=null, duellT=null, tick=0;
      while(!done&&n<400000){
        if(zfRfIdx!==e){ e=zfRfIdx; gesehen=0; leer=new Set(); gefangen=new Map(); atk=new Map(); front=null; duellT=-99; etappen[e]={start:Math.min(...LAEUFER.map(u=>u.startT||0)),erster:null,letzter:null,besterZiel:null,feld:zfRfGridAn(),s}; }
        stepSpurt(1/60); n++; tick++;
        if(zfRfIdx!==e)continue;
        const et=etappen[e], fertig=LAEUFER.filter(u=>u.fertig!=null&&!u.raus);
        if(fertig.length){
          if(et.erster==null)et.erster=rennT;
          const best=Math.min(...fertig.map(u=>bahnZeit(u)));
          if(et.bestWert==null||best<et.bestWert){ et.bestWert=best; et.besterZiel=rennT; }
          if(fertig.length!==et.anz){ et.anz=fertig.length; et.letzter=rennT; }
        }
        const log=zfKoR?zfKoR.log:[];
        while(gesehen<log.length){
          const k=log[gesehen++], art=ZF_BO_KONTAKT[k.art]; if(!art)continue;
          const a=LAEUFER.find(o=>o.n===k.a), b=LAEUFER.find(o=>o.n===k.b); if(!a||!b)continue;
          momente.push({e,t:k.t,art,id:a.id,duell:b.id});
        }
        if(tick%6)continue;
        const faehrt=LAEUFER.filter(u=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT);
        const rang=bahnRangliste().reihe;
        for(const u of faehrt){
          const vorn=rang.findIndex(x=>x.id===u.id);
          if(u.leer&&!leer.has(u.id)&&u.pos<ZF_SW.einbruchBis){ leer.add(u.id); momente.push({e,t:rennT,art:"einbruch",id:u.id,duell:null,bonus:vorn<3?3:(vorn<6?0:-4)}); }
          const gf=u.gefangen||0; if(gf>(gefangen.get(u.id)||0)){ gefangen.set(u.id,gf); if(leer.has(u.id))momente.push({e,t:rennT,art:"erholt",id:u.id,duell:null,bonus:vorn<3?3:0}); }
          const w=zfRfR6W.get(u);
          if(w&&w.atk&&w.atk.art==="angriff"&&atk.get(u.id)!==w.atk.t0){ atk.set(u.id,w.atk.t0); momente.push({e,t:rennT,art:"angriff",id:u.id,duell:w.atk.mit?w.atk.mit.id:null,bonus:vorn<4?2:0}); }
        }
        if(!LAEUFER.some(o=>o.fertig!=null)&&faehrt.length>1){
          const reihe=[...faehrt].sort((a,b)=>b.pos-a.pos), m=zfKoMeter(), spitze=reihe[0];
          if(et.feld){
            const altF=front!=null?faehrt.find(o=>o.id===front):null;
            if(altF&&spitze!==altF&&(spitze.pos-altF.pos)*m>=ZF_REGIE.fuehrM&&spitze.pos>=0.1){ momente.push({e,t:rennT,art:"fuehrung",id:spitze.id,duell:altF.id,bonus:spitze.pos>0.6?3:0}); front=spitze.id; }
            else if(!altF)front=spitze.id;
          }
          // Enges Duell: zwei Nachbarn hoechstens 2 m auseinander, in der zweiten Haelfte, hoechstens eines je 12 Anzeige-s
          if(rennT-duellT>=12*s)for(let i=1;i<reihe.length;i++){
            const v=reihe[i-1], u=reihe[i], d=(v.pos-u.pos)*m;
            if(u.pos>=0.55&&d<=2){ momente.push({e,t:rennT,art:"duell",id:u.id,duell:v.id,bonus:(i<3?2:0)+(u.pos>0.8?2:0)}); duellT=rennT; break; }
          }
        }
      }
    } finally { stumm=alt; M.zurueck(g); }
    return {momente,etappen,fenster:zfBoFenster(momente,etappen,etappen[0]?etappen[0].s:zfSimVon(1))};
  }
  // Beim Anpfiff (Rennuhr 0, erste Etappe): Drehbuch bauen und das Rennen mit denselben Plaenen frisch aufstellen.
  function zfBoVorbereiten(){
    const saat=bahnAktuelleSaat, plaene=new Map(LAEUFER.map(u=>[u.id,u.plan]));
    let dreh=null;
    const g=MOTOREN["time-trial"].sichern();
    try{ dreh=zfBoVorlauf(saat,plaene); }
    catch(err){ try{ console.warn("Zeitfahren Best-of: "+(err&&err.message||err)); }catch{} MOTOREN["time-trial"].zurueck(g); }
    bauSpurt(saat);
    for(const u of LAEUFER){ const p=plaene.get(u.id); if(p&&p!==u.plan)planWechsel(u,p); }
    return dreh;
  }

  // ---- TAKT (aus loop(), 71-01): gibt die neue Anzeige-Zeit `acc` zurueck. `zugabe` = in diesem Bild dazugekommene Sim-Zeit (null = steht). ----------------------
  // Das Fenster, das jetzt laeuft oder als naechstes kommt (null = keines mehr).
  function zfBoNaechstes(R){
    const F=R.dreh.fenster;
    while(R.i<F.length&&(F[R.i].e<zfRfIdx||(F[R.i].e===zfRfIdx&&rennT>F[R.i].bis)))R.i++;
    return F[R.i]||null;
  }
  // Eine laufende Aktion wird nicht angeschnitten: Kontakt-Halt, Einblender, Zuruf und Jubel enden erst (hoechstens ZF_BO.nachspiel Sekunden ueber das Fenster).
  function zfBoNochNicht(f){
    if(f.e!==zfRfIdx||rennT>f.bis+zfSimVon(ZF_BO.nachspiel))return false;
    const Z=zfRegZ&&zfRegZ.erster===LAEUFER[0]?zfRegZ:null, S=zfSwRn.get(LAEUFER);
    return !!(zfKontaktHalt()||(Z&&Z.einb&&rennT<Z.einb.bis)||(S&&S.ruf&&rennT<S.ruf.bis)||zfSwJubelAktiv());
  }
  function zfBoTakt(acc,zugabe){
    zfBoKnopfPflegen();
    if(zugabe==null||!zfBoPasst())return acc;
    const passt=!!zfBo&&zfBo.saat===bahnAktuelleSaat&&zfBo.kader===SQUAD, anfang=rennT===0&&zfRfIdx===0;
    if(!passt&&!anfang)return acc;   // mitten im Rennen gibt es kein Drehbuch: ganz zeigen
    if(anfang&&(!passt||zfBo.gelaufen)){
      // Der Vorlauf rechnet das ganze Rennen (einige Sekunden): erst die Karte dazu zeigen, im naechsten Bild rechnen.
      if(!zfBo||!zfBo.wartet){ zfBo={wartet:1,halt:1,karte:{kopf:"Time Trial",fuehrt:"Die Regie sichtet das Rennen",satz:"Gleich geht es los"},saat:null,kader:null,dreh:null}; return acc-zugabe; }
      if(zfBo.wartet++<3)return acc-zugabe;
      const dreh=zfBoVorbereiten();
      zfBo={dreh,saat:bahnAktuelleSaat,kader:SQUAD,i:0,halt:0,acc:0,karte:null,gelaufen:false,aktiv:null,spruenge:0};
    }
    const R=zfBo; if(!R.dreh||zfBoGanz()){ R.aktiv=null; if(rennT>0||zfRfIdx>0)R.gelaufen=true; return acc; }
    const rest=acc-zugabe;
    if(R.halt>0){ R.halt-=zugabe; if(R.halt<=0){ R.halt=0; R.karte=null; } return rest; }
    R.acc=Math.min(0.5,R.acc+zugabe);
    while(R.acc>=1/60&&!done){
      if(rennT>0||zfRfIdx>0)R.gelaufen=true;
      if(!zfRfTafel){
        if(!R.aktiv||!zfBoNochNicht(R.aktiv)){
          const f=zfBoNaechstes(R);
          const weit=f?(f.e>zfRfIdx||(f.e===zfRfIdx&&f.von-rennT>zfSimVon(ZF_BO.sprung))):true;
          if(weit){ zfBoSpringen(f); R.acc=0; break; }
          R.aktiv=f;
        }
      }
      anzeigeSechzigstel(zeitFaktor()); R.acc-=1/60;
    }
    return rest;
  }
  // Stumm bis zum naechsten Fenster (bzw. bis zum Etappenwechsel: die Etappentafel wird normal gezeigt, oder bis ins Ziel).
  function zfBoSpringen(f){
    const R=zfBo, e=zfRfIdx, alt=schnelldurchAktiv; let n=0;
    schnelldurchAktiv=true;
    try{
      while(!done&&n<200000&&zfRfIdx===e&&!(f&&f.e===e&&rennT>=f.von)){ anzeigeSechzigstel(zeitFaktor()); stepFloats(); n++; }
    } finally { schnelldurchAktiv=alt; }
    R.aktiv=null;
    if(done||zfRfIdx!==e)return;
    if(!f||f.e!==e)return;
    R.aktiv=f; R.spruenge++;
    zfBoSchnitt(f);
    R.karte=zfBoLage(); R.halt=ZF_BO.karte;
  }
  // Am Schnitt endet alles, was noch von vorher steht: Einblender, Zurufe, Schwebetexte, Kamerafahrt. Die Kamera steht sofort auf der neuen Szene.
  function zfBoSchnitt(f){
    floats.length=0; calloutAus(); zfSupportKarteEnde();
    const S=zfSwRn.get(LAEUFER); if(S){ S.ruf=null; S.satz=null; S.einbruch=null; S.sperre=0; if(S.jubel)S.jubel.ms=-1e9; }
    zfRfR6Ereignisse(); zfBzEreignisse(); zfSchiriEreignisse();
    const Z=zfRegZustand();
    Z.einb=null; Z.warte=null; Z.tabelle=null; Z.halt=null; Z.shot=null; Z.duell=null; Z.fw=null; Z.front=null; Z.ruhe=0; Z.t=rennT; Z.luecke.clear();
    for(const u of LAEUFER){ if(u.zz)u.zz.forEach((v,k)=>{ if(v!=null)Z.gemeldet.add("zz|"+u.id+"|"+k); }); if(u.fertig!=null)Z.gemeldet.add("ziel|"+u.id); }
    zfRegieSchritt();
    zfIsoK.id=null; zfIsoK.frei=null; zfIsoK.cutBis=null; zfIsoKameraUpdate(1);
    updateHudBahn();
  }
  const zfBoBildAbstand=(a,b)=>{ const p=laeuferXY(a), q=laeuferXY(b); return Math.hypot(p.x-q.x,p.y-q.y)/(64*zfIsoFigur()); };
  // Regie (64-06): im Fenster gehoert die Kamera den Beteiligten der Szene. Zieleinlauf und Start regelt die gewohnte Regie.
  function zfBoRegie(fahrende){
    const R=zfBo; if(!R||!R.aktiv||zfBoGanz()||R.aktiv.e!==zfRfIdx||!zfBoPasst())return null;
    const t=R.aktiv.teile.find(p=>p.id!=null&&rennT>=p.von&&rennT<=p.bis); if(!t)return null;
    const u=fahrende.find(o=>o.id===t.id); if(!u)return null;
    let o=t.duell!=null?fahrende.find(x=>x.id===t.duell):null;
    // Zweier-Einstellung und beide Namen nur, wenn sie nebeneinander sind: vor der Aktion nach Strecke, danach auch nach dem Bild (ein Gestuerzter faellt schnell weit zurueck)
    if(o&&(Math.abs(o.pos-u.pos)*zfKoMeter()>(rennT<t.t?3:8)||(rennT>=t.t&&zfBoBildAbstand(u,o)>ZF_BO.paarFig)))o=null;
    return {id:u.id,duell:o?o.id:null,regel:2.5,art:"bestof",grund:zfBoZeile(t.art,u.n,o&&o.n,rennT>=t.t)};
  }
  // Die Zeile unten: vor der Aktion nur, wer im Bild ist (nichts vorwegnehmen), ab der Aktion, was passiert ist.
  function zfBoZeile(art,a,b,passiert){
    if(!passiert)return b?a+" und "+b+" Seite an Seite":a+" kämpft sich voran";
    if(art==="einbruch")return a+" bricht ein";
    if(art==="erholt")return a+" fängt sich wieder";
    if(art==="angriff")return a+" greift an";
    if(!b)return art==="fuehrung"?a+" liegt jetzt vorn":art==="duell"?a+" bleibt dran":a+" macht weiter";
    if(art==="sturz")return a+" räumt "+b+" ab";
    if(art==="rempler")return a+" rempelt "+b+" an";
    if(art==="abprall")return a+" prallt an "+b+" ab";
    if(art==="hilfe")return a+" hilft "+b;
    if(art==="fuehrung")return a+" zieht an "+b+" vorbei";
    return "Duell · "+a+" und "+b;
  }

  // ---- KARTE NACH DEM SPRUNG: Zeit, Fuehrung, Abstand und ein Satz zur Lage -------------------------------------------------------------------
  // Der Satz aus der Lage (reine Funktion, testbar). `reihe` = vorn zuerst [{n,leer,muede,holt,m}], m = Meter hinter dem Ersten.
  function zfBoSatz(reihe){
    const a=reihe[0]; if(!a)return "";
    const vorn=reihe.slice(0,3), erholt=reihe.slice(0,6).find(x=>x.holt);
    if(vorn.length>=3&&vorn.every(x=>x.leer||x.muede))return "Alle vorn sind am Ende"+(erholt?", "+erholt.n+" erholt sich zuerst":"");
    // Der Fuehrende kommt nicht "zurueck": das sagt die Karte nur ueber Verfolger.
    const vornErholt=erholt&&erholt===a?a.n+" hat sich erholt"+(reihe[1]&&reihe[1].m>8?" und zieht davon":" und führt"):null;
    const leer=reihe.slice(0,4).find(x=>x.leer);
    if(leer)return leer.n+" ist eingebrochen und ringt nach Luft"+(erholt&&erholt!==leer?", "+erholt.n+(erholt===a?" hat sich erholt":" fängt sich wieder"):"");
    if(vornErholt)return vornErholt;
    if(erholt)return erholt.n+" fängt sich wieder und kommt zurück";
    const b=reihe[1]; if(!b)return a.n+" ist allein vorn";
    if(b.m>8)return a.n+" ist vorn allein weg";
    const gruppe=reihe.filter(x=>x.m<=5).length;
    if(gruppe>=3)return gruppe+" Fahrer dicht beisammen, nichts ist entschieden";
    return b.n+" sitzt "+a.n+" im Nacken";
  }
  function zfBoLage(){
    const unterwegs=LAEUFER.filter(u=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT), m=zfKoMeter();
    const von="Etappe "+(zfRfIdx+1)+" von "+ZF_RF_ETAPPEN_N+" · "+bahnZeitText(bahnRealSek(rennT)).replace(/ min$/,"")+" gefahren";
    const eintrag=(u,abst)=>{ const rf=u.reserveMax>0?Math.max(0,u.reserve/u.reserveMax):1; return {n:u.n,leer:!!u.leer,muede:rf<ZF_SW.ende,holt:!u.leer&&(u.gefangen||0)>0&&rf<ZF_SW.muede,m:abst}; };
    if(zfRfGridAn()){
      const reihe=[...unterwegs].sort((a,b)=>b.pos-a.pos), a=reihe[0], b=reihe[1];
      if(!a)return null;
      const noch=Math.max(0,Math.round((1-a.pos)*100)), d=b?(a.pos-b.pos)*m:0;
      return {kopf:von+" · noch "+noch+" %",fuehrt:"Vorn: "+a.n+" ("+VEREIN[a.seite].kurz+")"+(b?", "+(d<1?"Rad an Rad mit ":Math.round(d)+" m vor ")+b.n:""),seite:a.seite,
        satz:zfBoSatz(reihe.map(u=>eintrag(u,(a.pos-u.pos)*m)))};
    }
    // Zeitfahr-Etappe: Zeiten DIESER Etappe (die Anzeige fuehrt die Gesamtzeit mit)
    const wer=(r)=>LAEUFER.find(u=>u.id===r.id);
    const zeiten=zfAnzeigeStand().reihe.filter(r=>r.zeit!=null&&!r.raus).map(r=>{ const u=wer(r); return {u,fertig:r.art==="ziel",t:r.zeit-bahnRealSek(zfRfVorherVon(u))}; }).sort((x,y)=>x.t-y.t);
    const reihe=[...unterwegs].sort((a,b)=>b.pos-a.pos);
    if(zeiten.length<2){ const a=reihe[0]; return a?{kopf:von,fuehrt:a.n+" ("+VEREIN[a.seite].kurz+") ist am weitesten",seite:a.seite,satz:unterwegs.length+" Fahrer auf der Strecke, noch keine zwei Zeiten"}:null; }
    const a=zeiten[0], b=zeiten[1], jetzt=reihe.find(u=>u!==a.u);
    return {kopf:von,fuehrt:(a.fertig?"Beste Etappenzeit: ":"Schnellste Fahrt: ")+a.u.n+" ("+VEREIN[a.u.seite].kurz+"), "+(b.t-a.t).toFixed(1).replace(".",",")+" s vor "+b.u.n,seite:a.u.seite,
      satz:jetzt?(jetzt.leer?jetzt.n+" ist eingebrochen und ringt nach Luft":jetzt.n+" ist unterwegs und jagt die Zeit"):"Alle sind im Ziel"};
  }
  // Wohin mit der Karte (reine Funktion, testbar): der erste Platz, der keine Figur verdeckt, sonst der mit der kleinsten Verdeckung. `figuren` = [{l,r,o,u,gewicht}] in Bildpunkten.
  // Die Leinwand beginnt schon unter der Punkteleiste. Oben zuerst (ab 0,17: hoeher stuende die Karte gespiegelt im weichen Rand ueber dem Bild), dann unten ueber der Untertitelzeile; links stehen Rangliste und Minikarte, darum nur Mitte und rechts.
  function zfBoKartePlatz(figuren,b,h,W0,H0){
    const xs=[(W0-b)/2, W0-b-W0*0.02, W0*0.19], ys=[H0*0.17, H0*0.81-h, H0*0.3, H0*0.48, H0*0.39];   // unten hoechstens bis 0,81: darunter stehen Untertitel und Zeitleiste
    let best=null;
    for(const y of ys)for(const x0 of xs){
      const x=Math.max(0,Math.min(W0-b,x0));
      let n=0; for(const f of figuren)n+=Math.max(0,Math.min(x+b,f.r)-Math.max(x,f.l))*Math.max(0,Math.min(y+h,f.u)-Math.max(y,f.o))*(f.gewicht||1);
      if(!best||n<best.n){ best={x:Math.round(x),y:Math.round(y),n}; if(n===0)return best; }
    }
    return best;
  }
  function zfBoFigurenImBild(){
    const fig=64*zfIsoFigur(), aktiv=zfBo&&zfBo.aktiv, ids=new Set((aktiv?aktiv.teile:[]).flatMap(p=>[p.id,p.duell]));
    const spitze=LAEUFER.filter(u=>u.fertig==null&&!u.raus).sort((a,b)=>b.pos-a.pos).slice(0,2);
    return LAEUFER.filter(u=>!u.raus).map(u=>{ const p=laeuferXY(u), fuss=p.y+16;   // Kopf samt Namensschild darueber, Fuss samt Kuerzel darunter
      return {l:p.x-0.4*fig,r:p.x+0.4*fig,o:fuss-1.45*fig,u:fuss+0.3*fig,gewicht:ids.has(u.id)||spitze.includes(u)?4:1}; });
  }
  function zfBoPost(textF){
    const R=zfBo; if(!R||!R.karte||R.halt<=0||zfBoGanz()||!zfBoPasst())return;
    const k=R.karte, fs=Math.max(20,Math.round(H*0.030));
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 "+Math.round(fs*1.2)+"px "+ZF_SCHRIFT;
    let b=ctx.measureText(k.fuehrt).width;
    ctx.font="700 "+fs+"px "+ZF_SCHRIFT; b=Math.max(b,ctx.measureText(k.kopf).width,ctx.measureText(k.satz).width);
    b=Math.min(W-40,Math.ceil(b)+fs*2); const h=Math.round(fs*4.7);
    // Der Platz wird je Karte einmal gesucht (das Bild steht waehrend der Karte), damit sie nicht wandert.
    if(!k.platz||k.platz.W!==W||k.platz.H!==H)k.platz=Object.assign({W,H},zfBoKartePlatz(zfBoFigurenImBild(),b,h,W,H));
    const x=k.platz.x, y=k.platz.y, mitte=x+b/2;
    ctx.fillStyle="rgba(12,14,22,.93)"; ctx.strokeStyle="rgba(217,169,74,.9)"; ctx.lineWidth=2.4;
    zfRundRechteck(x,y,b,h,fs*0.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle="#cbb98f"; textF.call(ctx,k.kopf,mitte,y+fs*0.95,b-fs);
    ctx.font="800 "+Math.round(fs*1.2)+"px "+ZF_SCHRIFT; ctx.fillStyle="#ffd45a"; textF.call(ctx,k.fuehrt,mitte,y+fs*2.35,b-fs);
    ctx.font="700 "+fs+"px "+ZF_SCHRIFT; ctx.fillStyle="#f8f2e2"; textF.call(ctx,k.satz,mitte,y+fs*3.75,b-fs);
    ctx.restore();
  }
  function sondenZfBestof(){ return {
    // Messen/Tests: das Drehbuch des aktuellen Spiels (baut das Rennen danach neu auf, nur VOR dem Anpfiff aufrufen).
    zfBestofPlan:()=>{ if(disc!=="time-trial"||!zfRfAn()||rennT>0)return null; const d=zfBoVorbereiten(); if(!d)return null; const s=d.etappen[0].s;
      return {fenster:d.fenster.map(f=>({e:f.e,von:+(f.von/s).toFixed(1),s:+((f.bis-f.von)/s).toFixed(1),arten:f.teile.map(t=>t.art)})),summeS:+d.fenster.reduce((a,f)=>a+(f.bis-f.von)/s,0).toFixed(1),momente:d.momente.length}; },
    zfBestofStand:()=>zfBo?{aktiv:!!zfBo.aktiv,i:zfBo.i,halt:+zfBo.halt.toFixed(2),karte:zfBo.karte,spruenge:zfBo.spruenge,ganz:zfBoGanz()}:null,
  }; }
  // </hash-aus>
