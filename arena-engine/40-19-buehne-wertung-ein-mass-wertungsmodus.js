  // EIN BRETTENTSCHEID FUER ALLE LESER. Bisher stand an fuenf Stellen (HUD-Stand,
  // Kaderleiste, Schach-Sieger auf dem Brett, buehneStand(), spieleBuehneDuell()) dieselbe
  // Weiche `fechten ? gefechtSieg : vorteil>0` als Kopie. Neu ist nur der mittlere Fall: ein
  // Brett, das auf Zeit entschieden wurde (`u.zeitSieg` true/false, NUR gesetzt bei
  // BUEHNE_FLAGS.speedSchachUhr>=1 und genau einem gefallenen Blaettchen). Ohne Flag existiert
  // das Feld nie, und die Funktion ist exakt die alte Weiche.
  // ===== WERTUNG EIN MASS (0b/0h, 28.11., docs/design/wertung-ein-mass-28-11.md) =====
  // Chris, woertlich: "unentschieden ist unentschieden da gibt es dann keinen sieg nach punkten, gibt ja entweder nach
  // punkten oder nach matchups". JE DISZIPLIN GENAU EIN WERTUNGSMASS, das die Arena zeigt UND die Buchung liest; ein
  // Gleichstand in diesem Mass ist ein Remis, kein verdeckter Tiebreak ueber ein zweites Mass:
  //   - Fechten: Bahnen (1 / ½ / 0 je Bahn), nicht mehr die kumulierten Treffer; Treffergleichstand auf einer Bahn = ½ : ½,
  //     die verdeckte Degen-Prioritaet (Los) entfaellt.
  //   - Tennis: Plaetze nach dem sichtbaren Punktestand (Nullsummen-Punkte je Ballwechsel, `r.punktGewinner`), nicht
  //     nach dem unsichtbaren Vorsprung `vorteil`; Punktgleichstand = ½ : ½. Doppel = EIN Rubber.
  //   - Zeitfahren: Summe der Punkte (Rang- und Zeitpunkte je Fahrer, `bahnRangliste().punkte`), Zeiten nur noch Info; ein
  //     fehlender Fahrer bringt 0 Punkte statt seiner Seite eine kleinere Zeitsumme zu schenken.
  //   - Gewichtheben: gewonnene Duelle; 3 : 3 bleibt Remis (kein Gesamt-kg-Tiebreak mehr, `gesamtKg` entfaellt).
  //   - Breaking (Tag-Team): Verbliebene; Gleichstand bei der Notbremse bleibt Remis (kein Rest-HP-Zuschlag).
  // `wert()`/`u.summe`/rr() bleiben in JEDEM Fall unberuehrt (Rangtreue/Pp bit-identisch) -- nur, WELCHE Groesse als
  // Mannschaftsergebnis zaehlt. Schalter: Kader-Umschlag `formatByDisciplineId.einMass` ("alt" | "neu", aus dem
  // Saison-Stempel `seasonState.wertungEinMass`, lib/resolve/wertung-ein-mass.ts); ohne Umschlag "neu". Messhebel
  // `window.__arena.wertungEinMass("alt"|"neu"|null)`.
  let EIN_MASS_EXPLIZIT=null;
  function einMassNeu(){
    if(EIN_MASS_EXPLIZIT!=null)return EIN_MASS_EXPLIZIT!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.einMass;
    return f!=="alt";
  }
  // ===== WERTUNGSMODUS TEAM-SCORE / SOLO-DUELLE (28.11., docs/design/wertungsmodus-team-solo-28-11.md) =====
  // Chris, woertlich: „das muss auch in der einsatzliste klar sein ob eine diszi team score hat oder solo score 1v1 quasi
  // [...] pro season 8 als solo und 8 als team diszis oder so". Je Disziplin (ausser den Vierer-Pods) EIN Wertungsmodus je
  // Saison, und die Wertung bleibt „ein Mass": entweder die Summe aller Spieler (Team-Score) ODER die gewonnenen Paarungen
  // (Solo-Duelle, Platz 1 gegen Platz 1 usw., Gleichstand einer Paarung = ½, kein verdeckter Tiebreak).
  //   WM_HEUTE   der Modus vor dem 28.11. (= Motor-Vorgabe ohne Umschlag; der Fingerabdruck GESAMT rechnet ihn).
  //   WM_BEIDE   Disziplinen, die BEIDE Modi zulassen; nur fuer sie wirkt der Umschlag.
  //   WM_TEXT    die Marken. MUSS gleich `WERTUNGS_MODUS_MARKE` in lib/resolve/wertungs-modus.ts sein (Waechter-Test
  //              tests/wertungsmodus-team-solo.test.ts) -- eine Quelle fuer den Text, hier nur gespiegelt, weil der Motor
  //              ein reines Browser-Skript ohne Importe ist.
  // `wert()`/`u.summe`/rr() bleiben in JEDEM Modus unberuehrt (Rangtreue/Pp bit-identisch) -- nur WELCHE Groesse als
  // Mannschaftsergebnis zaehlt. Schalter: Kader-Umschlag `formatByDisciplineId.wertungsModus` ({<disziplin>: "team"|"solo"},
  // aus dem Saison-Stempel `seasonState.wertungsModi`); Messhebel `window.__arena.wertungsModus(...)`.
  const WM_HEUTE={tdm:"team",basketball:"team",football:"team",hockey:"team",breaking:"team","speed-schach":"solo",
    gewichtheben:"solo",tennis:"solo",fechten:"solo",showcase:"team",eiskunstlauf:"team",wettessen:"team","i-spy":"team",
    spurt:"team",climbing:"team","time-trial":"team"};
  const WM_BEIDE=new Set(["gewichtheben","tennis","fechten","showcase","eiskunstlauf","wettessen","i-spy","spurt","climbing","time-trial"]);
  const WM_TEXT={team:"Team-Score",solo:"Solo-Duelle"};
  let WM_EXPLIZIT=null;
  function wertungsModusVon(d){
    const heute=WM_HEUTE[d];
    if(!heute)return null;
    if(!WM_BEIDE.has(d))return heute;
    let m=null;
    if(WM_EXPLIZIT!=null)m=WM_EXPLIZIT==="anders"?(heute==="team"?"solo":"team"):(typeof WM_EXPLIZIT==="object"?WM_EXPLIZIT[d]:null);
    else {
      const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.wertungsModus;
      if(f&&typeof f==="object")m=f[d];
    }
    return m==="team"||m==="solo"?m:heute;
  }
  function wmAnders(d){ const m=wertungsModusVon(d); return m!=null&&m!==WM_HEUTE[d]; }
  // SOLO-PAARUNG: je Seite die Werte absteigend, Platz 1 gegen Platz 1 usw.; ueberzaehlige Spieler einer Seite haben keinen
  // Gegner und zaehlen nicht (wie ein Brett ohne Gegner im Duell). Gleichstand einer Paarung = ½ : ½. `live`: eine Paarung,
  // in der beide noch bei 0 stehen, zaehlt noch nicht (sonst stuende vor dem ersten Auftritt "3 : 3").
  function wmSoloPaarung(wa,wb,live){
    // Reihenfolge je Seite als Indizes (gleiche Werte: urspruengliche Reihenfolge), damit `brett` zu jedem Paar die Spieler nennen kann.
    const absteigend=(w)=>w.map((_,i)=>i).sort((x,y)=>w[y]-w[x]);
    const ia=absteigend(wa), ib=absteigend(wb), n=Math.min(ia.length,ib.length);
    let pa=0,pb=0; const paare=[], brett=[];
    for(let i=0;i<n;i++){
      const a=wa[ia[i]], b=wb[ib[i]], r=a>b?1:a<b?0:0.5, offen=live&&a===0&&b===0;
      brett.push({a:ia[i],b:ib[i],stand:[a,b],punkte:offen?null:r});
      if(offen)continue;
      pa+=r; pb+=1-r; paare.push([a,b,r]);
    }
    return {seiten:[pa,pb],paare,brett};
  }
  // DUELLKARTEN DES HUD (23.12.): dieselbe Paarung wie der Stand, mit Namen. Vorher paarte das HUD selbst nach dem Live-Impact,
  // oben stand dann z. B. 6 : 0 und eine Karte zeigte 330 : 517. Reine Anzeige.
  function wmSoloKarten(la,lb,wert,live){
    return wmSoloPaarung(la.map(wert),lb.map(wert),live).brett.map(p=>({a:la[p.a].n, b:lb[p.b].n, stand:p.stand, punkte:p.punkte}));
  }
  // Der Wert, nach dem die Auftritt-Buehnen ihre Solo-Duelle paaren (Stand UND Duellkarten).
  function wmAuftrittWert(u){ return Math.round(u.summe||0); }
  // TEAM-SCORE DER DUELL-BUEHNEN: Tennis = Summe der gewonnenen Ballwechsel ueber alle Plaetze (Doppel = ein Rubber, einmal
  // gezaehlt), Fechten = Summe der Treffer (die Mannschaftsstaffel). `nurEnthuellt` fuer den laufenden Stand.
  function wmDuellTeamScore(art,s,nurEnthuellt){
    if(art.tennis){
      const gesehen=new Set(); let n=0;
      for(const u of TEILNEHMER){
        if(u.side!==s||u.brett==null)continue;
        const key=u.rubberIdx??u.brett; if(gesehen.has(key))continue; gesehen.add(key);
        n+=tennisRubberPunkte(u,nurEnthuellt).eigen;
      }
      return n;
    }
    return TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.treffer||0),0);
  }
  // STAND IM ABWEICHENDEN MODUS (Buehne): EINE Funktion fuer Kopf (#score, #kmitte), Banner/Endstand UND Buchung
  // (spieleBuehneHeben/-Duell/-Auftritt) -- gezeigt = gebucht. Gewichtheben Team = Summe in Sinclair, Tennis/Fechten Team =
  // Punkte/Treffer, Auftritt-Buehnen Solo = gewonnene Paarungen nach Punkten.
  function wmBuehneStand(){
    const art=BB();
    if(art.heben){
      // EINHEIT (06.12.): im Hantel-Format ist `u.summe` (= u.zweikampf) UND jedes `r.kg` in hebenSichtbareSumme() die Sinclair-normierte
      // Last -- laufend wie am Ende dieselbe Einheit, also "Sinclair". Die Sandsack-Schicht (SANDSACK_PAR_SZENE, echte Silo-kg)
      // laeuft nicht ueber diese Funktion, sondern ueber ghSchichtStand() mit "kg".
      const kg=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(done?(u.summe||0):hebenSichtbareSumme(u)),0);
      const a=kg(0),b=kg(1); return {a,b,text:a+" : "+b,einheit:"Sinclair"};
    }
    if(art.duell){
      const a=wmDuellTeamScore(art,0,!done),b=wmDuellTeamScore(art,1,!done);
      return {a,b,text:a+" : "+b,einheit:art.tennis?"Punkte":"Treffer"};
    }
    // SHOWCASE DOPPELBUEHNE (S2): Solo-Duelle = je Runde der Sieger der Publikum-Gunst (showcaseDoppelStand), nicht Platz gegen Platz nach Punkten.
    if(art.showcase&&showcaseDoppelAktiv()){ const ds=showcaseDoppelStand("solo"); return {a:ds.a,b:ds.b,text:ds.text,einheit:null,paare:ds.paare}; }
    const w=(s)=>TEILNEHMER.filter(u=>u.side===s).map(wmAuftrittWert);
    const p=wmSoloPaarung(w(0),w(1),!done);
    return {a:p.seiten[0],b:p.seiten[1],text:fmtBrettpunkte(p.seiten[0])+" : "+fmtBrettpunkte(p.seiten[1]),einheit:null,paare:p.paare};
  }
  // MARKE FUER KOPF UND BANNER: Solo -> "Solo-Duelle"; Team -> "<Einheit> · Team-Score". `basis` = die bisherige Einheit.
  function wmMarke(d,basis){
    const m=wertungsModusVon(d);
    if(!m)return basis;
    if(m==="solo")return WM_TEXT.solo;
    return (basis?basis+" · ":"")+WM_TEXT.team;
  }
  // Mitglieder des Rubbers von `u` auf SEINER Seite (Tennis-Doppel: zwei Spieler, ein Rubber; sonst nur `u`).
  function rubberMitglieder(u){
    const key=u.rubberIdx??u.brett;
    if(key==null)return [u];
    const arr=TEILNEHMER.filter(x=>x.side===u.side&&(x.rubberIdx??x.brett)===key);
    return arr.length?arr:[u];
  }
  // TENNIS: der SICHTBARE Punktestand eines Rubbers aus Sicht von `u` -- gezaehlt aus `r.punktGewinner` (je Ballwechsel
  // gewinnt genau eine Seite). `nurEnthuellt`: nur bereits enthuellte Ballwechsel (`x.aktuell`), sonst alle.
  function tennisRubberPunkte(u,nurEnthuellt){
    let eigen=0,gegn=0;
    for(const x of rubberMitglieder(u)){
      const bis=nurEnthuellt?Math.max(-1,x.aktuell??-1):(x.runden?x.runden.length-1:-1);
      for(let ri=0;ri<=bis;ri++){
        const r=x.runden[ri]; if(!r||r.punktGewinner==null)continue;
        if(r.punktGewinner===x.side)eigen++; else gegn++;
      }
    }
    return {eigen,gegn};
  }
  function duellBrettSieg(art,u){
    if(art.fechten)return !!u.gefechtSieg;
    if(art.tennis&&einMassNeu()){ const p=tennisRubberPunkte(u,false); return p.eigen>p.gegn; }
    if(u.zeitSieg!=null)return u.zeitSieg;
    return u.vorteil>0;
  }
  // S-F1 -- BRETTPUNKT STATT NACKTEM SIEG/NIEDERLAGE-BOOLEAN (Fable-Ideen Buehne-Duell 30.09.,
  // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt 4 "S-F1", Klasse B, NUR Speed-Schach
  // -- Tennis/Fechten kennen kein echtes Remis und bleiben ueber diese Funktion bit-identisch zu
  // `duellBrettSieg()?1:0`, s.u.). Liefert den ECHTEN Brettpunkt (1 / ½ / 0) statt eines reinen
  // Siegerbooleans -- Chris' Dokument-Vorgabe woertlich: "Teamstand wird auf echte Brettpunkte
  // umgestellt. Sieg bei über der Hälfte der Brettpunkte". `u.schachRemis` ist das neue Flag aus
  // stepBuehne()s S-F1-Zweig (s. dortiger Kommentar) -- ein Remis, das die Mannschaftstaktik
  // (nicht der nackte Punktestand) erzwingt. OHNE das Flag (jede andere Duell-Disziplin, oder
  // ein Schachbrett, das es nie gesetzt bekam) bleibt die Funktion exakt die alte Zweiwertigkeit,
  // nur um den bisher stillschweigend uebergangenen ECHTEN Punktgleichstand (`u.vorteil===0`,
  // 0,24 % aller Bretter, CLAUDE.md) auf ½ statt auf eine fuer beide Seiten verlorene 0
  // korrigiert -- ein Randfall, der vorher nirgends als Remis gezaehlt wurde, obwohl er einer
  // war. `u.vorteil`/`u.verlauf`/`u.summe` bleiben in JEDEM Fall unangetastet (s. bauBuehne()/
  // stepBuehne()-Kommentare) -- nur WELCHE Groesse als Brettergebnis fuer die Mannschaftswertung
  // zaehlt, aendert sich hier.
  function duellBrettPunkte(art,u){
    if(art.schach){
      if(u.zeitSieg!=null)return u.zeitSieg?1:0;
      if(u.schachRemis)return 0.5;
      return u.vorteil>0?1:u.vorteil<0?0:0.5;
    }
    // EIN MASS: Gleichstand im Mass der Disziplin = ½ fuer beide (Fechten: Treffer, Tennis: Punkte).
    if(einMassNeu()){
      if(art.fechten&&u.gefechtRemis)return 0.5;
      if(art.tennis){ const p=tennisRubberPunkte(u,false); return p.eigen>p.gegn?1:p.eigen<p.gegn?0:0.5; }
    }
    return duellBrettSieg(art,u)?1:0;
  }
  // LAUFENDER EINZELSTAND EINES BRETTS (Zwischenstand im Kopf, 0b): dasselbe Mass wie der Endentscheid, nur auf dem
  // bereits enthuellten Stand -- vorn 1, gleich ½, hinten 0; `null`, solange das Brett noch nicht begonnen hat.
  // Fertige Bretter liefern exakt duellBrettPunkte(). Schach bleibt beim laufenden Vorteil.
  function duellBrettPunkteLaufend(art,u){
    const gegner=TEILNEHMER.find(x=>x.side!==u.side&&x.brett===u.brett);
    const mitglieder=rubberMitglieder(u);
    const fertigX=(x)=>x.aktuell+1>=x.runden.length;
    const gegnerMitglieder=gegner?rubberMitglieder(gegner):[];
    if(mitglieder.every(fertigX)&&gegnerMitglieder.every(fertigX))return duellBrettPunkte(art,u);
    const begonnen=mitglieder.some(x=>(x.aktuell??-1)>=0);
    if(!begonnen)return null;
    let d;
    if(art.fechten){
      // PLANKE (15.12., 44-11): laufender Stand aus Durchgaengen und Front, sonst (ohne Stempel) die Trefferdifferenz wie vorher.
      const pl=fechtenPlankeLaufend(u,gegner);
      if(pl!=null)d=pl;
      else{
      const eig=mitglieder.reduce((a,x)=>a+(x.treffer||0),0), geg=gegnerMitglieder.reduce((a,x)=>a+(x.treffer||0),0);
      d=eig-geg;
      }
    } else if(art.tennis){
      const p=tennisRubberPunkte(u,true); d=p.eigen-p.gegn;
    } else if(art.schach&&u.partien){
      // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- vorn liegt, wer mehr Partien geholt hat; gleich: die laufende Partie.
      const st=schachMatchStandLaufend(art,u);
      d=st.pa-st.pb;
      if(d===0)d=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
    } else {
      d=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
    }
    return d>0?1:d<0?0:0.5;
  }
  // Brettpunkte mit halben Punkten lesbar: "3", "2,5".
  const fmtBrettpunkte=(v)=>Number.isInteger(v)?String(v):String(Math.round(v*10)/10).replace(".",",");
  // EINE ZAEHLUNG FUER ALLE FUeNF STELLEN (T-F2, Fable-Ideen Buehne-Duell 30.09., Abschnitt
  // T-F2, Paket 5 "Davis Cup"): bisher zaehlte jede der fuenf oben genannten Stellen
  // `TEILNEHMER.filter(u=>u.side===s&&...&&duellBrettSieg(art,u)).length` -- ein Teilnehmer,
  // ein Brett, eine Zaehlung. Das Davis-Cup-Doppel (s. "T-F2"-Kommentar im `art.duell`-
  // Paarungsblock in bauBuehne()) bricht diese 1:1-Annahme bewusst: zwei Teilnehmer teilen
  // sich jetzt EIN Brett (`u.rubberIdx`, neues Feld, Default = `u.brett`). Ein nackter
  // `.length`-Zaehler wuerde das gewonnene Doppel-Rubber doppelt zaehlen (zwei Spieler, ein
  // Sieg). Diese Funktion gruppiert deshalb nach `rubberIdx` (faellt fuer jede andere
  // Disziplin und fuer Tennis-Einzel auf `.brett` zurueck, dort schon immer eindeutig je
  // Teilnehmer -- Gruppengroesse 1, Zaehlung bit-identisch zu vorher) und zaehlt eine Gruppe
  // nur, wenn ALLE ihre Mitglieder den optionalen `fertigPred` erfuellen (sonst wuerde die
  // Live-Enthuellung ein Doppel-Rubber als gewonnen zeigen, bevor beide Doppelpartner fertig
  // enthuellt sind). WERT (S-F1, 13.10.): summiert `duellBrettPunkte()` ueber die Gruppe statt
  // nur `duellBrettSieg()` zu pruefen -- fuer Tennis/Fechten/jede andere Disziplin ist das
  // bit-identisch (duellBrettPunkte liefert dort immer 1/0, s. dortiger Kommentar), nur Schach
  // kann hier echte 0,5-Schritte liefern (ein Schachbrett bildet nie eine rubberIdx-Gruppe
  // >1, s. `.rubberIdx` -- nur Tennis-Doppel setzt dieses Feld).
  function duellBretterGewonnen(art,seite,fertigPred){
    const gruppen=new Map();
    for(const u of TEILNEHMER){
      if(u.side!==seite)continue;
      const key=u.rubberIdx??u.brett;
      if(key==null)continue;
      if(!gruppen.has(key))gruppen.set(key,[]);
      gruppen.get(key).push(u);
    }
    let n=0;
    for(const arr of gruppen.values()){
      if(fertigPred&&!arr.every(fertigPred))continue;
      n+=duellBrettPunkte(art,arr[0]);
    }
    return n;
  }
  // MESS-DIAGNOSE fuer disziplinProbe({buehneDiag:true}) — liest nur den fertig gebauten und
  // durchgelaufenen TEILNEHMER-Stand, schreibt nichts, kein rr(). Je Duell-Brett: Vorteil,
  // Blaettchen beider Seiten, Brettentscheid, Ansage/TEMPO/Zeitnot; dazu der Teamstand in
  // gewonnenen Brettern (dieselbe Zaehlung wie spieleBuehneDuell()).
  function buehneDiagVon(dId,evLaeufe){
    const art=BUEHNE_ART[dId]; if(!art)return null;
    const diag={};
    if(art.duell){
      diag.bretter=TEILNEHMER.filter(u=>u.side===0&&u.brett!=null).map(a=>{
        const b=TEILNEHMER.find(u=>u.side===1&&u.brett===a.brett)||{};
        return {vorteil:a.vorteil, fa:!!a.geflaggt, fb:!!b.geflaggt,
          zeitSieg:a.zeitSieg??null, gegen:!!a.zeitGegenVorteil, kippt:!!a.zeitKippt,
          sa:duellBrettSieg(art,a), sb:duellBrettSieg(art,b),
          // S-F1 (nur Schach): echter Brettpunkt (1/½/0) statt des nackten Booleans oben --
          // `pa+pb` summiert sich bei jedem Brett auf genau 1 (s. duellBrettPunkte()-Kommentar),
          // `remis` macht ein durch S-F1 ERZWUNGENES Remis von einem natuerlichen
          // Punktgleichstand (`vorteil===0`) unterscheidbar, ohne an der Zaehlung selbst etwas
          // zu aendern (beide zaehlen 0,5).
          pa:duellBrettPunkte(art,a), pb:duellBrettPunkte(art,b), remis:!!a.schachRemis,
          ansageA:a.ansage||null, ansageB:b.ansage||null,
          zeitnotA:a.zeitnotZug!=null, zeitnotB:b.zeitnotZug!=null,
          tempoA:a.TEMPO??null, tempoB:b.TEMPO??null};
      });
      diag.seiten=[0,1].map(s=>duellBretterGewonnen(art,s));
    } else if(!art.heben&&!art.gauntlet){
      // Auftritt-Buehnen: Seitenstand = Summe der Auftrittswerte, dieselbe Zahl wie
      // spieleBuehneAuftritt()/updateHudBuehne().
      diag.seiten=[0,1].map(s=>art.showcase?showcaseSeitenSumme(s):TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0));
    }
    // WETTESSEN-MAUER (K1/K2): je Esser Haltung, Quelle, Mauer-Minute und Kapazitaet. Mit
    // `evLaeufe` zusaetzlich die ERWARTETE Summe je Haltung ueber feste, private Zufallsstroeme
    // (gemeinsame Zufallszahlen fuer alle drei Haltungen, wettessenMauerRunden() mit eigener
    // Wurfquelle — kein rr(), der Motorstrom bleibt unberuehrt). Das ist die Messung fuer
    // "kein toter Knopf": welche Haltung waere fuer DIESEN Esser in DIESEM Spiel (mit Slot,
    // Form, Mutator) im Mittel die beste?
    if(art.mauer&&BUEHNE_FLAGS.wettessenMauer>=1){
      diag.esser=TEILNEHMER.map((u,idx)=>{
        const e={n:u.n, seite:u.side, haltung:u.haltung||null, quelle:u.haltungQuelle||null,
          mauerMinute:u.mauerMinute??null, K:Math.round(u.mauerK||0), NERVEN:u.NERVEN,
          AUSDAUER:u.AUSDAUER, summe:u.summe, eig:u.eigOhneMutator!=null?u.eigOhneMutator:u.eig,
          kurve:u.runden.map(r=>r.punkte)};
        // Strategie-Vorlage (Pilot 17.11.): nur bei aktiver Vorlage, sonst kein Schluessel.
        const sv=strategieVorlageKF.get(u);
        if(sv){ e.vorlage=sv.vorlage; e.kiHaltung=sv.ki; }
        if(evLaeufe>0){
          e.ev={};
          for(const h of WETTESSEN_HALTUNGEN){
            let s=0;
            for(let k=0;k<evLaeufe;k++){
              let z=(0x9E3779B1^(idx*7919+k*104729+1))>>>0;
              const quelle=()=>{ z=(z*1664525+1013904223)>>>0; return z/4294967296; };
              s+=wettessenMauerRunden(u,h,art,quelle).reduce((a,r)=>a+r.punkte,0);
            }
            e.ev[h]=Math.round(s/evLaeufe*10)/10;
          }
        }
        return e;
      });
    }
    return diag;
  }

