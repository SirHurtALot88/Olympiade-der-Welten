  // ===================================================================================
  // BEST OF 3 (01.12., docs/design/dauer-tdm-minidm-01-12.md). Chris 30.11./01.12.: ein Match dauert beim vollen Kader (6) 3 bis 5 Minuten, Ziel etwa 4,
  // bei natuerlichem Tempo. Ein TDM-Gefecht dauert bei k=6 rund 96 s (Wand), also werden es DREI Gefechte auf verschiedenen Startaufstellungen
  // ("Linien", "Weite Linien", "Keil", mit Anmarsch und eigener Saat je Gefecht); nach jedem Gefecht steht eine Zwischenstand-Tafel, die Uhr steht dabei.
  // GEWERTET wird nach gewonnenen Gefechten, bei Gleichstand nach der K.o.-Bilanz. Alle drei Gefechte werden gespielt (`frueh:false`; mit `frueh:true` entfiele
  // das dritte nach 2:0 -- gemessen im Mittel nur 2,1 Gefechte, ~200 s bei k=6, zu kurz). Mit weniger Spielern ist ein Gefecht kuerzer, nichts wird gestreckt.
  // Der Seitenstand der Buchung ist die Zahl der gewonnenen Gefechte (`seiten` von spieleTdmGefecht); der Wert je Kaempfer (Anteil am Gesamtbeitrag)
  // summiert den Beitrag ueber alle gespielten Gefechte. Regel "alt"/"neu" (Dauer) und alte Kampf-Regel: EIN Gefecht, bit-gleich zu vorher.
  // `dehnung`: Sim-Sekunden -> Zuschauer-Sekunden in der Serie (ein einzelnes Gefecht laeuft weiter mit ZEIT_DEHNUNG.tdm 1,88). Die Serie stellt drei Gefechte
  // in ~4 Minuten, deshalb weniger Dehnung (mehr Tempo, die Figuren laufen schneller Richtung natuerlich); nur Anzeige, keine Wertung.
  const TDM_SERIE=Object.freeze({gefechte:3, maxGefechte:7, maxGefechteAlt:5, minTakte:60, frueh:false, saatSchritt:104729, tafelWand:3, dehnung:1.5, starts:Object.freeze(["Linien","Weite Linien","Keil"])});
  let TDM_SERIE_EXPLIZIT=null; // Messhebel `window.__arena.tdmSerie(true|false|null)`
  // KANTERSIEG-DAUER (06.12., docs/design/dauer-tdm-minidm-01-12.md Abschnitt 4a): hoechstens 5 Gefechte liessen extreme Kantersiege (5:0 mit sehr kurzen Gefechten, 13 % der Serien,
  // 35 % davon unter 180 s) bei 135 bis 180 s enden. Jetzt gilt die Mindestdauer (`minTakte`) auch dort: bis zu 7 Gefechte, ABER NUR solange die Serie unter `minTakte` Takten liegt;
  // jede Serie, die vorher schon bei <=5 Gefechten und >=60 Takten endete, bleibt bit-gleich. Messhebel `tdmSerieMax(5|7|null)` rechnet den Stand davor (Fingerabdruck `TDM-SERIE-MAX5`).
  let TDM_SERIE_MAX=null;
  function tdmSerieMaxGefechte(){ return TDM_SERIE_MAX!=null?TDM_SERIE_MAX:TDM_SERIE.maxGefechte; }
  function tdmSerieAktiv(){
    if(TDM_SERIE_EXPLIZIT!=null)return !!TDM_SERIE_EXPLIZIT&&kampfZwNeu();
    return dauerRegel()==="neu2"&&kampfZwNeu();
  }
  function tdmSerie(seiten,saat,jeSeite){
    const S=TDM_SERIE, saatN=normalisiereSaat(saat), N=seiten.length;
    const gefechte=[], siege=new Array(N).fill(0);
    // 3 bis 7 GEFECHTE (01.12./06.12.): ab dem dritten folgt ein weiteres, solange die Serie unter `minTakte` Takten liegt (Kantersiege dauern sonst unter drei Minuten)
    // oder der Gefechtstand gleich ist (bei 2:2 entscheidet das fuenfte; die Seitenstand-Gleichheit der Buchung kommt so nie vor).
    let taktSumme=0;
    for(let i=0,maxG=tdmSerieMaxGefechte();i<maxG;i++){
      if(i>=S.gefechte&&taktSumme>=S.minTakte&&!(N===2&&siege[0]===siege[1]))break;
      const g=tdmGefechtEinzel(seiten,(saatN+i*S.saatSchritt)>>>0,jeSeite,i%S.starts.length);
      gefechte.push(g); taktSumme+=g.takte;
      let sieger=0;
      g.teams.forEach((tm,s)=>{ if(tm.eventPlatz<g.teams[sieger].eventPlatz)sieger=s; });
      siege[sieger]++;
    }
    const n=gefechte[0].kaempfer.length;
    const roh=new Array(n).fill(0), kos=new Array(n).fill(0), kosSeite=new Array(N).fill(0);
    gefechte.forEach(g=>{
      g.kaempfer.forEach((k,j)=>{ roh[j]+=k.roh; kos[j]+=k.ko; });
      g.teams.forEach((tm,s)=>{ kosSeite[s]+=tm.punkte; });
    });
    const summe=roh.reduce((a,x)=>a+Math.max(0,x),0)||1;
    // Wertung: gewonnene Gefechte, bei Gleichstand K.o.-Bilanz; gleich auch dort -> Unentschieden (beide Platz 1).
    const reihenfolge=Array.from({length:N},(_,s)=>s).sort((a,b)=>siege[b]-siege[a]||kosSeite[b]-kosSeite[a]||a-b);
    const top=reihenfolge[0], platz=Array.from({length:N},(_,s)=>(siege[s]===siege[top]&&kosSeite[s]===kosSeite[top])?1:2);
    const letztes=gefechte[gefechte.length-1];
    return {disziplin:"tdm", saat:saatN, format:"serie", ende:letztes.ende, takte:gefechte.reduce((a,g)=>a+g.takte,0),
      teams:Array.from({length:N},(_,s)=>({side:s, punkte:siege[s], kos:kosSeite[s],
        lebend:letztes.teams[s].lebend, rausT:letztes.teams[s].rausT, eventPlatz:platz[s], ligaPunkte:letztes.teams[s].ligaPunkte,
        wertung:+gefechte.reduce((a,g)=>a+g.teams[s].wertung,0).toFixed(3)})),
      kaempfer:gefechte[0].kaempfer.map((k,j)=>({n:k.n, side:k.side, slot:k.slot, eig:k.eig,
        wert:+(Math.max(0,roh[j])/summe*100).toFixed(3), roh:+roh[j].toFixed(3), ko:kos[j], down:letztes.kaempfer[j].down})),
      gefecht:gefechte[0].gefecht, gefechte, siege:siege.slice()};
  }

  // RANGTREUE-SONDE, dieselbe Bauart wie battlefieldPodSonde(): `kader` Liste von Team-Kadern,
  // `opt.gruppen` Liste von ZWEIERGRUPPEN (Indizes in `kader` — TDM ist zwei Seiten, nicht vier),
  // `opt.n` Kaempfe je Gruppe, `opt.versatz` Saatstrom, `opt.jeSeite` k. Gemessen wird `eig` OHNE
  // Mutator gegen `wert` (Anteil am Gesamtbeitrag) — exakt die Groessen von disziplinProbe().
  function tdmGefechtSonde(kader,opt){
    const o=opt||{}, n=o.n||6, versatz=o.versatz||0;
    const formVorher=FORMKARTE, mutVorher=MUTATOREN;
    const events=[];
    try{
      (o.gruppen||[]).forEach((gr,gi)=>{
        const teams=gr.map(i=>kader[i]);
        for(let i=0;i<n;i++){
          const saat=(1337+versatz+gi*104729+i*7919)>>>0;
          FORMKARTE={};
          mdffaFormkartenFuer(teams,(20260823+versatz+gi*7919+i*104729)>>>0);
          MUTATOREN=(o.mutatoren||"je-spiel")==="aus"?[]
            :zieheMutatorenWieSpiel((20260823+versatz+gi*7919+i*15485863)>>>0);
          const r=tdmGefecht(teams,saat,o.jeSeite);
          events.push({gruppe:gi, i, saat, teamsIx:gr, dauer:r.takte, gefechte:r.gefechte?r.gefechte.length:1, ende:r.ende, teams:r.teams,
            teilnehmer:r.kaempfer.map(u=>({n:u.n, side:u.side, slot:u.slot, eig:Math.round(u.eig*100)/100,
              wert:Math.round(u.wert*1000)/1000, ko:u.ko, down:u.down}))});
        }
      });
    } finally { FORMKARTE=formVorher; MUTATOREN=mutVorher; }
    return {disziplin:"tdm", format:"gefecht", events};
  }

  // PP-ABNAHME (Budget-Methode, CLAUDE.md "Pflichtpruefung"): exakt einflussVon()/
  // battlefieldPodEinfluss(), aber mit SQUAD/OPP direkt als die zwei TDM-Seiten — TDM braucht,
  // anders als Battlefields Vier-Team-Pod, keine Zusatzteams, weil es schon im echten Spiel nur
  // zwei Seiten hat.
  function tdmGefechtEinfluss(n,plus,saatVersatz,mutatorModus,jeSeite){
    const hoehe=plus||15, versatz=saatVersatz||0, modus=mutatorModus||"je-lauf";
    const teams=[SQUAD,OPP];
    const hebungVorher=ATTR_HEBUNG, mutVorher=MUTATOREN, formVorher=FORMKARTE;
    const lauf=(i)=>{
      FORMKARTE={};
      mdffaFormkartenFuer(teams,(20260823+versatz+i*104729)>>>0);
      if(modus==="je-lauf")MUTATOREN=zieheMutatorenWieSpiel((20260823+versatz+i*15485863)>>>0);
      else if(modus==="aus")MUTATOREN=[];
      return tdmGefecht(teams,1337+versatz+i*7919,jeSeite);
    };
    let reihen, abweichung;
    try{
      const namen=lauf(0).kaempfer.map(u=>u.n);
      const durchlauf=(wer,attribut)=>{
        ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
        const w={};
        for(let i=0;i<n;i++)for(const u of lauf(i).kaempfer)w[u.n]=(w[u.n]||0)+u.wert/n;
        return w;
      };
      const grund=durchlauf(null,null);
      const roh=EINFLUSS_ATTR.map(at=>{
        let summe=0;
        for(const wer of namen)summe+=((durchlauf(wer,at)[wer]||0)-(grund[wer]||0));
        return {attribut:at, gewinn:+(summe/Math.max(1,namen.length)).toFixed(3)};
      });
      const s=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
      reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/s*1000)/10})).sort((a,b)=>b.gewinn-a.gewinn);
      const W=PP_MATRIX_JE_DISC.tdm||{};
      abweichung=EINFLUSS_ATTR.reduce((acc,kk)=>acc+Math.abs((reihen.find(r=>r.attribut===kk)||{anteil:0}).anteil-(W[kk]||0)),0);
    } finally {
      ATTR_HEBUNG=hebungVorher; MUTATOREN=mutVorher; FORMKARTE=formVorher;
    }
    return {disziplin:"tdm", format:"gefecht", teams:teams.length, laeufe:n, anhebung:hoehe, mutatorModus:modus,
      saatVersatz:versatz, jeSeite:jeSeite||ARENA_ART.tdm.jeSeite, abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // MESS-SONDE fuer die Kalibrierung (wie battlefieldPodParameter/miniDmFfaParameter): `neu` wird
  // tief in den Grundwert TDM_GEFECHT_GRUND gemischt, null/undefined setzt zurueck. Ruft im
  // Spielbetrieb niemand (TDM ist nicht an diese Funktionen angeschlossen) — nur die Mess-/
  // Kalibrierskripte dieses Prototyps.
  function tdmGefechtParameter(neu){
    const misch=(a,b)=>{ for(const k2 in b){ if(b[k2]&&typeof b[k2]==="object"&&!Array.isArray(b[k2])&&a[k2]&&typeof a[k2]==="object")misch(a[k2],b[k2]); else a[k2]=b[k2]; } return a; };
    TDM_GEFECHT=neu?misch(tdmGefechtGrund(),JSON.parse(JSON.stringify(neu))):tdmGefechtGrund();
    return JSON.parse(JSON.stringify(TDM_GEFECHT));
  }

  // ===================================================================================
  // TDM-GEFECHT-VERDRAHTUNG (11.11.): `spieleTdmGefecht()` ist jetzt der Headless-
  // Einstiegspunkt fuer die Buchung (s. lib/battle/arena-headless-runner.ts,
  // "ARENA_KAMPF_DISCIPLINE_IDS"), `tdmReplay*` spielt dasselbe Gefecht fuer die Live-Anzeige
  // ab (build()s TDM-Zweig, s. dort) -- nach demselben Muster wie Battlefields "DAS REPLAY"
  // weiter unten, aber ohne Orte/Eroberung/Rotation (TDM ist reines Deathmatch, kein
  // Kontrollpunkt-Gefecht) und ohne Respawn (tdmSchlagwechsel() kennt keinen, anders als der
  // alte Echtzeit-Zweikampf -- `schalteAus()`s TDM-Zweig (disc==="tdm", oben) bleibt deshalb
  // fuer das neue Gefecht ABSICHTLICH ungenutzt: er plant einen Respawn (`downBis`), den es
  // im neuen Protokoll nicht mehr gibt, und seine Ticker-Zeile ("faellt — zurueck in Xs")
  // waere hier schlicht falsch. s. tdmReplayKo() unten fuer die eigene, respawnfreie
  // Buchfuehrung.
  //
  // "GEZEIGT = GEBUCHT" ENTSTEHT HIER NICHT UEBER EINEN TICK-TAKTABGLEICH (anders als der
  // Anzeige-Treue-Fix PR #1372/`anzeigeSechzigstel()` fuer die kontinuierliche Bahn-/Kampf-/
  // Feldspiel-Physik), SONDERN UEBER DIESELBE BERECHNUNG AUF BEIDEN SEITEN: `tdmGefecht()`
  // entscheidet synchron VOR dem ersten Tick (reines Takt-Protokoll, kein `stepSim()`-Aufruf
  // in `tdmSchlagwechsel()`), Headless und Live-Anzeige rufen sie mit DERSELBEN Saat und
  // DENSELBEN zwei Seiten (`tdmDuellRoster()`, EINE Implementierung fuer beide) -- `stepSim()`
  // tickt fuer TDM danach nur noch den FERTIGEN Ablauf ab (`tdmReplaySchritt`), wuerfelt
  // nichts mehr. `anzeigeSechzigstel()` braucht deshalb KEINE eigene TDM-Gefecht-Behandlung
  // (nachgesehen, nicht angenommen): ihr `istKampf(disc)`-Zweig greift nur, solange
  // `stepSim()` den alten kontinuierlichen Pfad erreicht -- der Replay-Abfang gleich am Kopf
  // von `stepSim()` (s. dort) kehrt fuer TDM vorher zurueck.

  // DIESELBE ROLLENAUSWAHL WIE build()s TDM-Zweig, hier als eigene Funktion, damit Headless-
  // Buchung (spieleTdmGefecht) und Live-Anzeige (build()) garantiert dieselben zwei Seiten
  // sehen — "gezeigt = gebucht" entsteht aus DIESER einen Implementierung, nicht aus zwei
  // Kopien, die auseinanderlaufen koennten. SQUAD/OPP/place sind globale, aus
  // `window.__olyArenaKader` gefuellte Singletons (s. "BRUECKE ZUR ECHTEN APP"), deshalb ohne
  // `disc`-Abhaengigkeit aufrufbar.
  function tdmDuellRoster(){
    const d="tdm", n=jeSeiteVon(d);
    const gesetzt=inDisc(d);
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0)).slice(0,n);
    const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===d);
    const gegner=(gastGesetzt.length?gastGesetzt:OPP).slice(0,n);
    return {mine,gegner,n};
  }

  // HEADLESS-EINSTIEGSPUNKT, exakt im Format von `spieleFeldspiel()`/`spieleBuehneDuell()`
  // (s. arena-headless-runner.ts, "ARENA_KAMPF_DISCIPLINE_IDS"): EIN Aufruf, EIN fertiges
  // Ergebnis, unabhaengig von der aktuell gezeigten `disc`. `seiten`/`boxscore` tragen
  // dieselben Groessen, die `computeIndividualBoxscorePpsFromFixtureResults()`/
  // `runBattleModeArenaMatchday()` (battle-mode-arena-team-points.ts) fuer jede andere
  // resolved Disziplin schon lesen.
  function spieleTdmGefecht(fd,saat){
    if(fd!=="tdm")return null;
    const {mine,gegner,n}=tdmDuellRoster();
    if(!mine.length||!gegner.length)return null;
    const g=tdmGefecht([mine,gegner],saat,n);
    return {disziplin:fd, seiten:[g.teams[0].punkte,g.teams[1].punkte],
      boxscore:g.kaempfer.map(k=>({name:k.n, wert:k.wert}))};
  }

  // ANMARSCH (Sekunden): keine "Orte", zu denen gelaufen wird (anders als Battlefields
  // BF_REPLAY_ANMARSCH=6) -- nur eine kurze Pause, bevor der erste Takt faellt.
  const TDM_REPLAY_ANMARSCH=3;
  // `null` ausserhalb TDM oder vor dem ersten `tdmReplayStarten()`-Aufruf.
  let tdmReplay=null;

  // build()s TDM-Zweig ruft dies NACH dem Bau von U (s. dort) -- `g` ist dasselbe Objekt, das
  // `tdmGefecht()` zurueckgibt; `g.gefecht.takte` ist das fertige Takt-Protokoll aus
  // `tdmSchlagwechsel()`. `taktSek` kommt aus `TDM_GEFECHT` (additiv ergaenzt, s.
  // TDM_GEFECHT_GRUND oben) -- reiner Anzeige-Takt, beeinflusst `tdmGefecht()` selbst nicht.
  function tdmReplayStarten(g){
    // NEUE KAMPF-REGEL (28.11., KZW): das Protokoll traegt Orte -- die Figuren laufen sie ab (Anmarsch vom Aufbauplatz zur
    // Startlinie, je Takt zum neuen Ort). Ohne Orte (alte Regel) bleibt alles wie vorher.
    // BEST OF 3 (01.12.): bei einer Serie ist `g` das Serien-Ergebnis (`gefechte`); `tdmReplay.g` ist dann das LAUFENDE Gefecht, `tdmReplay.serie` die Serie
    // (Wert je Kaempfer, Siege). Die Uhr (`t`) laeuft ueber die ganze Serie, `tStart` ist der Beginn des laufenden Gefechts.
    const serie=g.gefechte&&g.gefechte.length?g:null, g0=serie?serie.gefechte[0]:g;
    const mitOrt=!!(g0.gefecht.start&&g0.gefecht.start.k&&g0.gefecht.start.k[0]&&g0.gefecht.start.k[0].x!=null);
    tdmReplay={g:g0, serie, idx:0, tStart:0, tafel:0, tafelMax:0, siege:[0,0], vorRoh:g0.kaempfer.map(()=>0), vorKo:[0,0], gezaehlt:false,
      erledigt:new Set(), ende:TDM_REPLAY_ANMARSCH+g0.gefecht.gespielt*TDM_GEFECHT.taktSek,
      mitOrt, aufbau:U.map(u=>({x:u.x,y:u.y}))};
  }
  // BEST OF 3: das Gefecht, das gerade endet, in Siege/Beitrag/K.o. verbuchen (einmal je Gefecht), Tafel starten.
  function tdmReplayGefechtZaehlen(R){
    if(R.gezaehlt)return; R.gezaehlt=true;
    const g=R.g;
    let w=0; g.teams.forEach((tm,s)=>{ if(tm.eventPlatz<g.teams[w].eventPlatz)w=s; });
    if(w<2)R.siege[w]++;
    g.kaempfer.forEach((k,j)=>{ R.vorRoh[j]+=k.roh; });
    g.teams.forEach((tm,s)=>{ if(s<2)R.vorKo[s]+=tm.punkte; });
    R.letzterSieger=w;
  }
  function tdmReplayGefechtEnde(R){
    tdmReplayGefechtZaehlen(R);
    const G=R.serie.gefechte.length, nr=R.idx+1;
    R.tafelMax=R.tafel=TDM_SERIE.tafelWand/zeitFaktor();
    const naechster=TDM_SERIE.starts[(R.idx+1)%TDM_SERIE.starts.length];
    R.tafelInfo={titel:"Nach Gefecht "+nr, stand:R.siege[0]+" : "+R.siege[1], namen:[VEREIN[0].name,VEREIN[1].name],
      unter:"Gleich: Gefecht "+(nr+1)+" · "+naechster};
    feed(R.letzterSieger,VEREIN[R.letzterSieger].name+" gewinnt Gefecht "+nr+" ("+R.siege[0]+" : "+R.siege[1]+"). Gleich: Gefecht "+(nr+1)+" auf der Aufstellung "+naechster+".",
      false,undefined,"zwischenstand");
  }
  function tdmReplayNaechstesGefecht(R){
    R.idx++; R.g=R.serie.gefechte[R.idx]; R.tStart=t; R.erledigt=new Set(); R.liveCache=null; R.gezaehlt=false; R.tafel=0; R.tafelInfo=null;
    R.ende=TDM_REPLAY_ANMARSCH+R.g.gefecht.gespielt*TDM_GEFECHT.taktSek;
    U.forEach((u,i)=>{ u.hp=u.max; u.down=false; u.lunge=0; u.tgt=null; u.vx=0; u.vy=0; u.x=R.aufbau[i].x; u.y=R.aufbau[i].y; });
    ersteAusschaltungVergeben=false;
  }
  // Wort fuer Phase/Ticker: "Gefecht 2 von 3" bei einer Serie, sonst leer.
  function tdmSerieWort(){
    const R=tdmReplay; return (disc==="tdm"&&R&&R.serie)?" · Gefecht "+(R.idx+1)+(R.idx<2?" (mind. 3)":""):"";
  }
  function zeichneTdmTafel(){
    const R=tdmReplay, z=R&&R.tafel>0?R.tafelInfo:null;
    if(!z||done)return;
    const gesamt=R.tafelMax||1, ein=Math.min(1,(gesamt-R.tafel)*zeitFaktor()/0.25), aus=Math.min(1,R.tafel*zeitFaktor()/0.35), al=Math.max(0,Math.min(ein,aus));
    // KOMPAKT wie die Zwischenstand-Karten der Buehnen (30.11.): klein unten links, damit sie weder die Kaempfer noch das Entscheidungs-Banner in der Mitte verdeckt
    // (die Bedienleiste liegt rechts davon); Titel, Stand in Heim-/Gastfarbe, darunter die naechste Aufstellung.
    const kw=Math.min(W*0.3,300), kh=74, kx=8, ky=H-kh-8;
    ctx.save();
    ctx.globalAlpha=al;
    ctx.fillStyle="rgba(10,13,19,.9)";
    ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(kx,ky,kw,kh,8); else ctx.rect(kx,ky,kw,kh); ctx.fill();
    ctx.strokeStyle="rgba(246,199,80,.7)"; ctx.lineWidth=1.5; ctx.stroke();
    ctx.textBaseline="middle"; ctx.textAlign="center";
    ctx.fillStyle="#f6c750"; ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
    let titel=z.titel.toUpperCase();
    while(titel.length>8&&ctx.measureText(titel).width>kw-16)titel=titel.slice(0,-2);
    ctx.fillText(titel,kx+kw/2,ky+14);
    ctx.font="700 28px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    const teile=z.stand.split(":").map(q=>q.trim()), mid=kx+kw/2, brDp=ctx.measureText(" : ").width/2;
    ctx.textAlign="right"; ctx.fillStyle=css("--home")||"#6fb3ff"; ctx.fillText(teile[0],mid-brDp,ky+40);
    ctx.textAlign="center"; ctx.fillStyle="#f3f5f8"; ctx.fillText(":",mid,ky+40);
    ctx.textAlign="left"; ctx.fillStyle=css("--away")||"#ff8a6f"; ctx.fillText(teile[1],mid+brDp,ky+40);
    ctx.textAlign="center"; ctx.fillStyle="#aeb7c4"; ctx.font="600 12px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    let unter=z.unter;
    while(unter.length>8&&ctx.measureText(unter).width>kw-14)unter=unter.slice(0,-2);
    ctx.fillText(unter,kx+kw/2,ky+62);
    ctx.restore();
  }
  const tdmReplayAktiv=()=>disc==="tdm"&&!!tdmReplay;

  // EIN KO OHNE RESPAWN (s. Kopfkommentar oben): schlanke eigene Buchfuehrung statt
  // `schalteAus()`. `still`: nur die Zahlen nachziehen (Endstand-Aufholen beim Replay-Ende),
  // ohne Ticker-Zeile/Highlight-Drosselung anzufassen.
  function tdmReplayKo(tg,von,still){
    tg.st.tode++;
    if(von){ von.st.ko++; verteileKo(tg,von); }
    tg.down=true;
    if(still)return;
    const ersteAusschaltung=!ersteAusschaltungVergeben;
    ersteAusschaltungVergeben=true;
    // ANDERS ALS schalteAus()s `disc!=="tdm"`-Ausschluss: im neuen, respawnfreien Protokoll
    // IST "Seite ohne Stehende" ein echter, endgueltiger Zustand (nicht mehr ein Zufallsbild
    // zwischen zwei Respawns) -- "entscheidend" gilt deshalb hier bewusst auch fuer TDM.
    // BEST OF 3: "spielentscheidend" ist nur das letzte Gefecht der Serie; die ersten beiden melden Tafel und Ticker.
    const entscheidend=live(tg.side).length===0&&(!tdmReplay||!tdmReplay.serie||tdmReplay.idx>=tdmReplay.serie.gefechte.length-1);
    const big=kampfGrossDrosseln(ersteAusschaltung||entscheidend, ersteAusschaltung||entscheidend);
    const kind=kampfKoKind(entscheidend,false,false,ersteAusschaltung);
    feed(tg.side,tg.n+" fällt.",big,waehleCaption(CAPTION_KO,tg.n),kind,undefined,von?von.n:undefined,"ereignis");
  }

  // EIN TAKT-EREIGNIS DES PROTOKOLLS SICHTBAR MACHEN — dieselbe Bauart wie
  // `bfPodReplayEreignis()`, ohne Orte/Eroberung (TDM hat beides nicht). `still`: nur den
  // Endzustand nachziehen (Zahlen, ohne Spur/Schwebeschrift/Feed-Zeile).
  function tdmReplayEreignis(e,still){
    const U_=(i)=>i!=null?U[i]:null;
    switch(e.typ){
      case "treffer": case "schwachstelle": {
        const A=U_(e.wer), Z=U_(e.ziel); if(!A||!Z)break;
        const d=e.wucht||0;
        Z.hp=Math.max(0,Z.hp-d); A.st.dmg+=d; Z.st.tank+=d; A.tgt=Z;
        if(!still){
          A.lunge=0.16;
          schwebe({x:Z.x,y:Z.y-26,txt:"−"+Math.round(d),life:.9,crit:e.typ==="schwachstelle"});
        }
        break;
      }
      case "daneben": { const A=U_(e.wer), Z=U_(e.ziel); if(A){A.tgt=Z; if(!still)A.lunge=0.16;} break; }
      case "anlauf": { const A=U_(e.wer), Z=U_(e.ziel); if(A)A.tgt=Z; break; }
      case "atem": { const Z=U_(e.wer); if(Z){ Z.hp=Math.max(1,Math.round(Z.max*0.02));
        if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"letzter Atem",life:1.1,crit:true});
          feedEreignis(Z.side,Z.n+" bleibt mit letzter Kraft stehen."); } } break; }
      case "ko": { const Z=U_(e.ziel); if(Z&&!Z.down)tdmReplayKo(Z,U_(e.wer),still); break; }
      default: break;
    }
  }

  // DER REPLAY-TAKT. `dt` wie jeder andere `stepSim()`-Aufruf. Bewegung bleibt bewusst
  // einfach (kein Orte-System wie bei Battlefield): wer noch steht, ruckt beim eigenen
  // Treffer kurz auf sein Ziel zu (`lunge`, s. tdmReplayEreignis) — dieselbe Anzeige-Geste,
  // die der alte Echtzeit-Zweikampf fuer Nahkampf-Treffer ohnehin schon nutzt.
  // LAUFWEGE DER ANZEIGE (neue Kampf-Regel, 28.11.): der Ort jeder Figur folgt dem Protokoll -- im Anmarsch vom Aufbauplatz
  // zur Startlinie, in jedem Takt in der ersten Haelfte (`KZW_ANZEIGE.laufBis`) vom Ort des Vortakts zum neuen, mit weichem
  // An- und Auslaufen; kein Sprung, auch bei Tempowechsel (der Ort ist eine Funktion der Zeit, nicht eine Summe von Schritten).
  // Danach steht er, den Blick zum Ziel, mit leichter Beinarbeit (langsam, wenige Pixel -- kein Zittern). Wer faellt, bleibt liegen.
  const KZW_ANZEIGE=Object.freeze({laufBis:0.5, schlagAb:0.52, schlagSpanne:0.38, bein:4.5, beinTempo:1.7});
  const kzwGlatt=(x)=>{ const a=Math.max(0,Math.min(1,x)); return a*a*(3-2*a); };
  function kzwAnzeigeOrt(vorher,nachher,p){ return {x:vorher.x+(nachher.x-vorher.x)*p, y:vorher.y+(nachher.y-vorher.y)*p}; }
  function tdmReplayLaufen(R,takt,anteil,dt){
    const g=R.g, takte=g.gefecht.takte, start=g.gefecht.start;
    U.forEach((u,i)=>{
      if(u.down){ u.vx=0; u.vy=0; return; }
      let ort, ziel=null, laeuft=false;
      if(takt<1){
        const p=kzwGlatt((t-(R.tStart||0))/Math.max(0.01,TDM_REPLAY_ANMARSCH*0.85));
        ort=kzwAnzeigeOrt(R.aufbau[i],start.k[i],p); laeuft=p<1;
        // Blick beim Anmarsch: zum Gegner (Mitte des Feldes).
      }else{
        const vor=takt<=1?start.k[i]:takte[takt-2].k[i], nach=takte[takt-1].k[i];
        const p=kzwGlatt(anteil/KZW_ANZEIGE.laufBis);
        ort=kzwAnzeigeOrt(vor,nach,p); laeuft=p<1&&Math.hypot(nach.x-vor.x,nach.y-vor.y)>2;
        ziel=nach.ziel!=null?U[nach.ziel]:null;
      }
      // Beinarbeit, solange er steht (Phase je Figur fest, langsam).
      const bein=laeuft?0:KZW_ANZEIGE.bein, w=t*KZW_ANZEIGE.beinTempo+i*1.37;
      const nx=ort.x+Math.sin(w)*bein, ny=ort.y+Math.cos(w*0.8)*bein*0.5;
      const vx=(nx-u.x)/Math.max(1e-3,dt), vy=(ny-u.y)/Math.max(1e-3,dt);
      u.x=nx; u.y=ny;
      if(ziel&&!ziel.down)u.tgt=ziel;
      if(laeuft){ u.vx=vx; u.vy=vy; }
      else if(ziel&&!ziel.down){ const dx=ziel.x-u.x, dy=ziel.y-u.y, d=Math.hypot(dx,dy)||1; u.vx=dx/d*2; u.vy=dy/d*2; u.tgt=ziel; }
      else { u.vx=(u.side%2===0?1:-1)*2; u.vy=0; }
    });
  }
  function tdmReplaySchritt(dt){
    // BEST OF 3: waehrend der Zwischenstand-Tafel steht alles, auch die Uhr (`t` laeuft nicht), danach beginnt das naechste Gefecht.
    if(tdmReplay.tafel>0){
      tdmReplay.tafel-=dt;
      if(tdmReplay.tafel<=0)tdmReplayNaechstesGefecht(tdmReplay);
      updateHud();
      return;
    }
    t+=dt;
    const R=tdmReplay, g=R.g, D=TDM_GEFECHT.taktSek, takte=g.gefecht.takte, gespielt=g.gefecht.gespielt;
    const tl=t-R.tStart;
    const takt=tl<TDM_REPLAY_ANMARSCH?0:Math.min(gespielt,1+Math.floor((tl-TDM_REPLAY_ANMARSCH)/D));
    const imTakt=takt>=1?takte[takt-1]:null;
    const taktStart=TDM_REPLAY_ANMARSCH+(takt-1)*D, anteilTakt=takt>=1?Math.max(0,Math.min(1,(tl-taktStart)/D)):0;
    for(const u of U)u.lunge=Math.max(0,(u.lunge||0)-dt);
    if(R.mitOrt)tdmReplayLaufen(R,takt,anteilTakt,dt);
    if(imTakt){
      imTakt.ereignisse.forEach((e,ei)=>{
        const schl=takt+":"+ei;
        if(R.erledigt.has(schl))return;
        const istSchlag=e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben";
        // Mit Orten: erst laufen (erste Takthaelfte), dann schlagen -- der Schlag faellt, wenn der Angreifer am Ziel steht.
        const zeitpunkt=istSchlag?(R.mitOrt?KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*(((e.wer??0)*0.6180339887)%1)
          :0.12+0.66*(((e.wer??0)*0.6180339887)%1)):0.9;
        if(anteilTakt<zeitpunkt)return;
        R.erledigt.add(schl);
        tdmReplayEreignis(e,false);
      });
    }
    if(tl>=R.ende){
      takte.forEach((tk,ti)=>tk.ereignisse.forEach((e,ei)=>{
        const schl=(ti+1)+":"+ei;
        if(!R.erledigt.has(schl)){ R.erledigt.add(schl); tdmReplayEreignis(e,true); }
      }));
      if(R.serie&&R.idx<R.serie.gefechte.length-1){ tdmReplayGefechtEnde(R); updateHud(); return; }
      tdmReplayGefechtZaehlen(R);
      finish();
    }
    updateHud();
  }

