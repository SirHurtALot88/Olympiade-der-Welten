  // ===================================================================================
  // BATTLEFIELD-POD: EINSTIEGE (02.11.) — headless Lauf, Rangtreue-Sonde, Pp-Messung, Anzeige.
  // Der Motor selbst steht oben bei bfPodKader/bfPodBau/bfPodPlatzierung; hier nur, wie man ihn
  // aufruft. Konzept und Messung: docs/design/battlefield-pod-ffa-02-11.md.
  //
  // TEAMNAMEN: siegerBannerText(), renderHighlights(), die Ortsbeschriftung &c. lesen VEREIN[s] —
  // im Pod gibt es vier Seiten. Fuer die Dauer eines Laufs (bzw. solange die Anzeige einen Pod
  // zeigt) traegt VEREIN deshalb die Namen der N Pod-Teams; danach wird der Duell-Stand
  // zurueckgelegt (Schnappschuss, verschachtelbar).
  function bfPodVereinSchnappschuss(){ return {0:VEREIN[0],1:VEREIN[1],2:VEREIN[2],3:VEREIN[3]}; }
  function bfPodVereinZurueck(snap){
    for(const s of [0,1,2,3]){ if(snap[s]===undefined)delete VEREIN[s]; else VEREIN[s]=snap[s]; }
  }
  function bfPodVereineSetzen(teams){
    teams.forEach((tm,s)=>{
      const name=String((tm&&tm.name)||("Team "+(s+1)));
      VEREIN[s]={name, kurz:(tm&&tm.kurz)||kurzVon(name)};
    });
  }
  function bfPodKaderVon(tm){ return Array.isArray(tm)?tm:(tm&&Array.isArray(tm.kader)?tm.kader:[]); }

  // KERN aller headless Einstiege: EIN Pod-Kampf, stumm, danach ist jeder Modulzustand wieder wie
  // vorher (place/persOf/FUEHRUNG/VEREIN/jeSeite und ueber MOTOREN.sichern() U/KP/disc/...).
  // `teams` je Team ein Kader (ArenaSpieler[]) oder {name,kurz,kader}; `platzJeTeam` je Team ein
  // `place` (buildArenaAufstellung, positionsgleich zu `teams`); `jeSeite` k (2..6, Standard
  // ARENA_ART.battlefield.jeSeite); `vorbereiten(kader)` laeuft nach dem Kadertausch, vor bau() —
  // dort ziehen die Aufrufer Formkarten und Mutatoren.
  // `echtzeit` (02.11. abends): true faehrt den ECHTZEIT-Pod (M.lauf(), der freie Vier-Team-Kampf
  // aus der ersten Runde) — nur noch Kontrolle/Vergleich. Standard ist das GEFECHT JE ORT
  // (bfffaFuerGebautenPod, Mini-DM-Muster): dieselbe Aufstellung aus M.bau(), dann rechnet der
  // Kern das Ergebnis, statt stepSim laufen zu lassen.
  function bfPodLauf(teams,saat,platzJeTeam,jeSeite,vorbereiten,echtzeit){
    if(!Array.isArray(teams)||teams.length<3||teams.length>4)
      throw new Error("spieleBattlefieldPod: braucht 3 oder 4 Teams, bekam "+(Array.isArray(teams)?teams.length:typeof teams)+".");
    if(teams.some(tm=>!bfPodKaderVon(tm).length))
      throw new Error("spieleBattlefieldPod: mindestens ein Team stellt keinen einzigen Kaempfer.");
    // ECHTZEIT + FUENF PUNKTE (Review N5, 17.11.): der Echtzeit-Pod ist der alte freie Kampf um DREI
    // Orte (KP.orte aus bau()); "domination5" gibt es nur als Gefecht. Die Kombination hiesse fuenf
    // Orte in der Anzeige und drei in der Wertung -- deshalb abgelehnt statt still gemischt.
    // Seit der Vorgabe domination5 (22.11.) heisst das: ein Echtzeit-Pod OHNE ausdrueckliches Format laeuft im Format orte3
    // und meldet das in der Ergebniszeile (`podFormat:"orte3"`); die ausdrueckliche Kombination echtzeit + domination5
    // lehnt `spieleBattlefieldPod()` ab (Review 22.11.), statt still auf orte3 zu fallen.
    const formatVorLauf=BF_POD_FORMAT;
    if(echtzeit)BF_POD_FORMAT="orte3";
    const M=MOTOREN.battlefield, art=ARENA_ART.battlefield;
    const g=M.sichern(); if(M.vorher)M.vorher();
    const placeVorher={...place}, persVorher={...persOf}, stummVorher=stumm, jeVorher=art.jeSeite;
    const vereinVorher=bfPodVereinSchnappschuss(), fuehrungVorher={...FUEHRUNG};
    const kader=teams.map(tm=>mitKit(bfPodKaderVon(tm)));
    try{
      for(const k in place)delete place[k];
      for(const pl of (platzJeTeam||[]))if(pl)for(const name in pl)place[name]=pl[name];
      for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
      if(jeSeite)art.jeSeite=jeSeite;
      bfPodVereineSetzen(teams.map(tm=>Array.isArray(tm)?null:tm));
      if(vorbereiten)vorbereiten(kader);
      stumm=true;
      bfPodKader=kader;
      try{ M.bau(saat); } finally { bfPodKader=null; }
      if(KP&&KP.pod)KP.pod.format=BF_POD_FORMAT;
      if(!echtzeit){
        const g=bfffaFuerGebautenPod(kader,saat), pl=g.platzierung;
        return {disziplin:"battlefield", saat:normalisiereSaat(saat), dauer:+(g.gespielt*bfPodTaktSek()).toFixed(2),
          format:"gefecht", ende:g.ende, takte:g.gespielt,
          besitz:g.orte.map(o=>o.besitz),
          teams:kader.map((_,s)=>({side:s, name:kampfTeamName(s), punkte:+g.punkte[s].toFixed(1),
            lebend:pl.lebend[s], rausT:pl.rausT[s]==null?null:+pl.rausT[s].toFixed(2),
            eventPlatz:pl.platz[s], ligaPunkte:pl.ligaPunkte[s], wertung:+g.teamWert[s].toFixed(3)})),
          kaempfer:g.kaempfer.map(k=>({n:k.n, side:k.side, slot:k.slot, eig:k.eigOhneMutator,
            wert:g.anteil[k.n]||0, roh:+k.wert.toFixed(3), ko:k.st.kos, down:!!k.raus,
            erob:+k.st.erob.toFixed(3), amOrt:k.st.takteAmOrt.reduce((a,b)=>a+b,0)*bfPodTaktSek(),
            wechsel:k.st.rotationen, besucht:k.st.takteAmOrt.map(x=>x>0?1:0)})),
          gefecht:g};
      }
      M.lauf();
      const pl=bfPodPlatzierung(), wert=M.wert();
      return {disziplin:"battlefield", saat:normalisiereSaat(saat), dauer:+t.toFixed(2), format:"echtzeit", podFormat:"orte3",
        besitz:KP.orte.map(o=>o.besitz),
        teams:kader.map((_,s)=>({side:s, name:kampfTeamName(s), punkte:+pl.punkte[s].toFixed(1),
          lebend:pl.lebend[s], rausT:pl.rausT[s]==null?null:+pl.rausT[s].toFixed(2),
          eventPlatz:pl.platz[s], ligaPunkte:pl.ligaPunkte[s]})),
        kaempfer:U.map(u=>({n:u.n, side:u.side, slot:u.slot,
          eig:u.eigOhneMutator!=null?u.eigOhneMutator:u.eig, wert:wert[u.n]||0,
          ko:u.st.ko, down:!!u.down,
          erob:+(u.kpd?u.kpd.erob:0).toFixed(3), amOrt:+(u.kpd?u.kpd.amOrt:0).toFixed(2),
          wechsel:u.kpd?u.kpd.wechsel:0, besucht:u.kpd?u.kpd.besucht.slice():[]}))};
    } finally {
      stumm=stummVorher; art.jeSeite=jeVorher; BF_POD_FORMAT=formatVorLauf;
      for(const k in place)delete place[k];
      Object.assign(place,placeVorher);
      for(const k in persOf)delete persOf[k];
      Object.assign(persOf,persVorher);
      bfPodVereinZurueck(vereinVorher);
      FUEHRUNG=fuehrungVorher;
      M.zurueck(g);
    }
  }

  // PRODUKTIONS-EINSTIEG, dieselbe Form wie spieleBahnPod()/spieleMiniDmFfaEvent():
  // `optionen.formSaat` zieht Formkarten fuer ALLE N Kader (sonst haetten nur die zwei
  // Bootstrap-Teams SQUAD/OPP eine, s. Mini-DMs OPUS-REVIEW B1), `optionen.jeSeite` = k.
  // Rueckgabe: `teams[s]` {side, name, punkte, lebend, rausT, eventPlatz 1..N, ligaPunkte 2-1-0-0},
  // `boxscore` je Kaempfer {name, side, wert} mit DEMSELBEN `wert` wie MOTOREN.battlefield.wert()
  // (Anteil am Gesamtbeitrag des Kampfes, jetzt ueber alle 4k Kaempfer).
  function spieleBattlefieldPod(teams,saat,platzJeTeam,optionen){
    const opt=optionen||{};
    const formVorher=FORMKARTE, formatVorher=BF_POD_FORMAT, krVorher=KR_LAUF, bfbVorher=BFB_LAUF;
    if(opt.kampfRollen!=null)KR_LAUF=opt.kampfRollen;   // KAMPF-ROLLEN (82-06): vom Runner aus dem Saison-Stempel
    if(opt.battlefieldBund!=null)BFB_LAUF=opt.battlefieldBund;   // BATTLEFIELD-BUND (82-07): ebenso
    // FORMAT (17.11.): `optionen.format` ("orte3" | "domination5") gilt nur fuer diesen Lauf.
    if(opt.format!=null)BF_POD_FORMAT=bfPodFormatPruefen(opt.format);
    // ECHTZEIT + FUENF PUNKTE (Review N5 17.11., nach der Vorgabe-Umstellung 22.11. wieder ausdruecklich): der Echtzeit-Pod
    // kennt nur den alten freien Kampf um drei Orte; wer "domination5" verlangt, bekommt einen Fehler statt stillem orte3.
    if(opt.echtzeit&&bfIstD5(opt.format)){
      BF_POD_FORMAT=formatVorher;
      throw new Error("spieleBattlefieldPod: 'echtzeit' gibt es nur im Format orte3, nicht mit 'domination5'.");
    }
    try{
      const r=bfPodLauf(teams,saat,platzJeTeam,opt.jeSeite,(kader)=>{
        FORMKARTE={...FORMKARTE};
        if(opt.formSaat!=null)mdffaFormkartenFuer(kader,normalisiereSaat(opt.formSaat));
      },!!opt.echtzeit);
      const aus={disziplin:r.disziplin, saat:r.saat, dauer:r.dauer, format:r.format, teams:r.teams,
        boxscore:r.kaempfer.map(u=>({name:u.n, side:u.side, slot:u.slot, eig:+u.eig.toFixed(2), wert:u.wert,
          ...(u.roh!=null?{roh:u.roh}:{}), ko:u.ko, down:u.down}))};
      if(r.format==="gefecht"){ aus.ende=r.ende; aus.takte=r.takte; if(opt.protokoll)aus.gefecht=r.gefecht; }
      // Nur ausserhalb des Standards gemeldet -- im Standard bleibt das Ergebnis Zeichen fuer Zeichen das alte.
      if(r.format==="gefecht"&&BF_POD_FORMAT!=="orte3")aus.podFormat=BF_POD_FORMAT;
      if(r.format==="echtzeit")aus.podFormat=r.podFormat;
      return aus;
    } finally { FORMKARTE=formVorher; BF_POD_FORMAT=formatVorher; KR_LAUF=krVorher; BFB_LAUF=bfbVorher; }
  }

  // RANGTREUE-SONDE, dieselbe Bauart wie bahnPodSonde()/miniDmFfaSonde(): `kader` Liste von
  // Team-Kadern, `opt.gruppen` Liste von Vierergruppen (Indizes in `kader`), `opt.n` Kaempfe je
  // Gruppe, `opt.versatz` Saatstrom, `opt.jeSeite` k, `opt.mutatoren` "je-spiel" (Standard) | "aus".
  // Formkarten je Kampf fuer alle Teams der Gruppe. Gemessen wird `eig` OHNE Mutator gegen
  // MOTOREN.battlefield.wert() — exakt die Groessen von disziplinProbe().
  function battlefieldPodSonde(kader,opt){
    const o=opt||{}, n=o.n||6, versatz=o.versatz||0;
    const formVorher=FORMKARTE, mutVorher=MUTATOREN;
    const events=[];
    try{
      (o.gruppen||[]).forEach((gr,gi)=>{
        const teams=gr.map(i=>kader[i]);
        for(let i=0;i<n;i++){
          const saat=(1337+versatz+gi*104729+i*7919)>>>0;
          const r=bfPodLauf(teams,saat,null,o.jeSeite,(k)=>{
            FORMKARTE={};
            mdffaFormkartenFuer(k,(20260823+versatz+gi*7919+i*104729)>>>0);
            MUTATOREN=(o.mutatoren||"je-spiel")==="aus"?[]
              :zieheMutatorenWieSpiel((20260823+versatz+gi*7919+i*15485863)>>>0);
          },!!o.echtzeit);
          events.push({gruppe:gi, i, saat, teamsIx:gr, dauer:r.dauer, ende:r.ende||null, teams:r.teams,
            teilnehmer:r.kaempfer.map(u=>({n:u.n, side:u.side, slot:u.slot, eig:Math.round(u.eig*100)/100,
              wert:Math.round(u.wert*1000)/1000, ...(u.roh!=null?{roh:u.roh}:{}), ko:u.ko, down:u.down, erob:u.erob}))});
        }
      });
    } finally { FORMKARTE=formVorher; MUTATOREN=mutVorher; }
    return {disziplin:"battlefield", format:"pod", events};
  }

  // PP-ABNAHME IM POD (Budget-Methode, CLAUDE.md "Pflichtpruefung"): exakt einflussVon() —
  // gleiche Hebung +15, gleiche Saaten, gleiche Mutator-Modi, gleiche Abweichungsrechnung gegen
  // PP_MATRIX_JE_DISC —, nur ist jeder Lauf ein Vier-Team-Kampf: SQUAD und OPP (dieselben
  // Messpersonen wie einflussVon) plus `extraTeams` als Seite 2/3. Gehoben und gemessen werden nur
  // die Kaempfer von SQUAD/OPP, die zwei Zusatzteams stellen das Feld. Dieselbe Bauart wie
  // bahnPodEinfluss().
  function battlefieldPodEinfluss(extraTeams,n,plus,saatVersatz,mutatorModus,jeSeite,echtzeit){
    const hoehe=plus||15, versatz=saatVersatz||0, modus=mutatorModus||"je-lauf";
    const teams=[SQUAD,OPP,...(extraTeams||[])];
    const hebungVorher=ATTR_HEBUNG, mutVorher=MUTATOREN, formVorher=FORMKARTE;
    const lauf=(i)=>bfPodLauf(teams,1337+versatz+i*7919,null,jeSeite,(k)=>{
      FORMKARTE={};
      mdffaFormkartenFuer(k,(20260823+versatz+i*104729)>>>0);
      if(modus==="je-lauf")MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
      else if(modus==="aus")MUTATOREN=[];
    },!!echtzeit);
    let reihen, abweichung;
    try{
      const namen=lauf(0).kaempfer.filter(u=>u.side<2).map(u=>u.n);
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
      const W=PP_MATRIX_JE_DISC.battlefield||{};
      abweichung=EINFLUSS_ATTR.reduce((acc,k)=>acc+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    } finally {
      ATTR_HEBUNG=hebungVorher; MUTATOREN=mutVorher; FORMKARTE=formVorher;
    }
    return {disziplin:"battlefield", format:"pod", teams:teams.length, laeufe:n, anhebung:hoehe, mutatorModus:modus,
      saatVersatz:versatz, jeSeite:jeSeite||ARENA_ART.battlefield.jeSeite, abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // DIE SICHTBARE ARENA IM POD (02.11.). Quelle ist der Host (FoundationBattleArenaHost.tsx,
  // `echterKader.battlefieldPod` = {teams:[{name,kurz,kader}], k, saat, aufstellung:[place je Team]}),
  // nur gesetzt, wenn das gewaehlte Heimteam an diesem Spieltag einen ECHTEN Battlefield-Pod hat
  // (getPodForTeam, dieselbe Funktion wie die Buchung). Fuer Standalone/Tests setzt
  // `window.__arena.battlefieldPodAnzeigen(pod)` dieselbe Form (null schaltet zurueck aufs Duell).
  // Ohne beides baut reset() Battlefield exakt wie bisher als Duell.
  // (bfPodAnzeigeVorgabe/bfPodAnzeigeVereinSnap sind oben bei bfPodKader deklariert — reset()
  // laeuft beim Laden schon, bevor diese Zeilen erreicht sind; eine `let` hier waere dann noch tot.)
  function bfPodAnzeigeKontext(){
    const roh=bfPodAnzeigeVorgabe||(echterKader&&echterKader.battlefieldPod)||null;
    if(!roh||!Array.isArray(roh.teams)||roh.teams.length<3||roh.teams.length>4)return null;
    if(roh.teams.some(tm=>!bfPodKaderVon(tm).length))return null;
    return roh;
  }
  function bfPodAnzeigeVereineZurueck(){
    if(bfPodAnzeigeVereinSnap){ bfPodVereinZurueck(bfPodAnzeigeVereinSnap); bfPodAnzeigeVereinSnap=null; }
  }
  function bfPodAnzeigeBauen(pod){
    const art=ARENA_ART.battlefield, jeVorher=art.jeSeite;
    const placeVorher={...place}, formVorher=FORMKARTE;
    const kader=pod.teams.map(tm=>mitKit(bfPodKaderVon(tm)));
    // Pod-Gegner frueh anfordern statt faul beim ersten Zeichnen (s. pixelFigurVorladen).
    // ERST LEEREN (Opus-Review-Fund, 03.11.): reset() hat pixelFigurenImSpiel schon mit dem
    // 1v1-Duell-Kader (SQUAD/OPP) gefuellt, BEVOR bekannt war, dass dieser Spieltag ein
    // Pod ist. Battlefield ist arenaChassis (pixelFigurenFuerAnpfiff liest dort U, nicht
    // diese Liste), die stehengebliebenen Duell-Namen koennen den Anpfiff hier also nicht
    // verzoegern -- geleert wird trotzdem, zur selben Stelle wie bei bahnPodAnzeigeBauen
    // (dort IST es noetig, s. dort) und weil figurenStand() sonst falsche Duell-Namen zeigt.
    pixelFigurenImSpiel=[];
    try{ pixelFigurVorladen(kader.flat().map(p=>p&&p.n)); }catch(e){}
    if(!bfPodAnzeigeVereinSnap)bfPodAnzeigeVereinSnap=bfPodVereinSchnappschuss();
    bfPodVereineSetzen(pod.teams);
    // Persoenlichkeiten bleiben stehen (Tooltips/Kaderleiste lesen persOf auch nach dem Aufbau).
    for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
    try{
      for(const k in place)delete place[k];
      for(const pl of (pod.aufstellung||[]))if(pl)for(const name in pl)place[name]=pl[name];
      FORMKARTE={...FORMKARTE};
      mdffaFormkartenFuer(kader,normalisiereSaat(pod.saat));
      if(pod.k)art.jeSeite=pod.k;
      bfPodKader=kader;
      build(pod.saat);
      // FORMAT (17.11.): der Host reicht `pod.format` (BATTLEFIELD_POD_FORMAT, dieselbe Konstante wie
      // die Buchung); ohne Angabe das Standardformat. Fuenf Punkte bekommen hier ihre Leinwand-Orte.
      if(KP&&KP.pod){
        // `pod.echtzeit` (Vergleichsansicht) ist der alte Kampf um drei Orte: dort immer "orte3"
        // (Review N5), sonst saehe man fuenf Zonen ueber einem Drei-Orte-Kampf.
        KP.pod.format=pod.echtzeit?"orte3":(pod.format!=null?bfPodFormatPruefen(pod.format):BF_POD_FORMAT);
        if(bfIstD5(KP.pod.format))bfd5AnzeigeOrte();
      }
      // GEFECHT JE ORT (02.11. abends): dieselbe Rechnung wie die Buchung (bfPodLauf ohne
      // `echtzeit`), mit denselben Formkarten/Aufstellungen — die Arena spielt sie danach ab.
      // `pod.echtzeit` zeigt zum Vergleich den alten freien Echtzeitkampf.
      if(!pod.echtzeit)bfPodReplayStarten(bfffaFuerGebautenPod(kader,pod.saat));
    } finally {
      bfPodKader=null; art.jeSeite=jeVorher; FORMKARTE=formVorher;
      for(const k in place)delete place[k];
      Object.assign(place,placeVorher);
    }
  }

  // ===================================================================================
  // BATTLEFIELD-POD NACH DEM MINI-DM-MUSTER: EIN GEFECHT JE ORT, DIE ARENA SPIELT ES AB (02.11.).
  //
  // Chris hat entschieden (02.11., nach der Abnahme des Echtzeit-Pods: rho je Kampf 0,13-0,27,
  // eignungsbestes Team auf Platz 1 in 18-38 %): Battlefield im Pod wird so entschieden wie Mini-DM
  // seit 13.10. — ERGEBNIS ZUERST, BILD DANACH. Konzept und Messung:
  // docs/design/battlefield-pod-ffa-02-11.md Abschnitt 7.
  //
  // WARUM DER ECHTZEIT-POD SCHEITERTE, ist dieselbe Diagnose wie bei Mini-DM (Kopfkommentar an
  // mdffaSchlagwechsel): Geometrie als Lotterie (wer zur umkaempften Mitte laeuft, bekommt von drei
  // Seiten Feuer, wer ausweicht, ueberlebt), Profile statt Summe (aufEignung() normiert nur LP/ANG/
  // VER), und Bedrohungs-Zielwahl, die gerade die Starken gemeinsam jagt.
  //
  // DER NEUE KERN — dasselbe Prinzip wie der Schlagwechsel, auf drei Orte verteilt:
  //  1. BELEGUNG AUS DER ROLLE, symmetrisch fuer alle vier Teams. Jedes Team hat einen HEIMORT
  //     (Seite 0/1 Nord, 2/3 Sued — dieselbe Geometrie wie bfPodHome), die MITTE und einen FERNORT
  //     (den Heimort des anderen Paares). Morale Anchor und Commander halten den Heimort, Siege Core
  //     und Field Control gehen in die Mitte, Disruptor und Spotter zum Fernort (die Rollentexte
  //     sagen genau das). Weil jedes Team bei gleichem k dieselben Rollen hat, steht an jedem Ort
  //     jedes anwesende Team mit gleich vielen Koepfen — keine Seite ist geometrisch im Vorteil.
  //  2. JE ORT EIN SCHLAGWECHSEL in Takten: jeder Stehende waehlt einen Gegner AM SELBEN ORT und
  //     schlaegt einmal zu, gleichzeitig auf dem Stand vom Taktbeginn. Bei gleichmaessiger Zielwahl
  //     bekommt jeder im Mittel EINEN Angriff je Takt ab, egal ob zwei oder vier Teams am Ort stehen —
  //     genau das nimmt der umkaempften Mitte die Dritte-Partei-Lotterie.
  //  3. KONTROLLPUNKTE nach derselben Regel wie kpTick: Besitz wechselt nur, wenn genau EIN Team am
  //     Ort steht; Besitz zahlt Punkte je Takt; ein ausgeschiedenes Team verliert seine Orte.
  //  4. ROTATION: hat ein Team seinen Ort sicher (Besitz, kein Gegner, kein fremder Fortschritt),
  //     bleibt EINER als Halter, der Rest rueckt zum naechsten umkaempften Ort nach (ein Takt Weg).
  //  5. PLATZIERUNG unveraendert ueber bfPodPlatzierungAus() (letztes Team > Punkte > Lebende >
  //     spaeter raus), Ligapunkte 2-1-0-0.
  //
  // JEDES der neun Matrixgewichte (BASIS_JE_DISC.battlefield) hat einen benannten Kanal, und seine
  // Staerke ist sein Gewicht — keine zweite Gewichtung neben der vorgegebenen (Chris 13.10. fuer
  // Mini-DM, sinngemaess fuer jede Disziplin):
  //   charisma 20      BEFEHL: Wucht des Angriffs (ein Befehl richtet mehr aus als ein Schlag, s.
  //                    ARENA_ART.battlefield) und Eroberungstempo (Primaer-/Nebenweg)
  //   intelligence 16  LAGE LESEN: Schwachstelle (schlaegt dorthin, wo einer wackelt) und
  //                    Positionierung (von zwei Angreifern kommt nur einer an)
  //   spirit 16        ZUSAMMENHALT: Deckung, mindert jeden erlittenen Treffer
  //   torment 12       WUCHT je Treffer
  //   power 10         WUCHT je Treffer
  //   awareness 10     TREFFER landen
  //   health 8         STAND (wie viel einer einstecken kann)
  //   determination 4  LETZTER ATEM: ein toedlicher Treffer laesst ihn einmal stehen
  //   stamina 4        AUSDAUER: wie wenig die Wucht im spaeten Gefecht nachlaesst
  // MENGE AUS DER EIGNUNG, FORM AUS DEM PROFIL: jeder Kanal liest `E + kappa·(a − E)` wie in
  // mdffaKaempfer(); E ist dieselbe Eignung wie in baueEinheit() (Slot, Form, Stufe, Mutator).
  //
  // BEWUSST NICHT ANGEFASST: das Zwei-Team-Duell. Es laeuft weiter ueber build()/stepSim(); dieser
  // Block wird nur im Pod (KP.pod) erreicht. Der Echtzeit-Pod bleibt als Kontrolle erreichbar
  // (`spieleBattlefieldPod(..., {echtzeit:true})`), gebucht und gezeigt wird das Gefecht hier.
  const BF_FFA_GRUND=Object.freeze({
    takte:20, taktSek:4, mitte:50, kappa:0.12, kappaWege:0.25, spreizung:3,
    stand:100, wucht:11, treffer:0.70, muedigkeit:0.03, muedeAb:10,
    schwachstelle:{basis:0.4, bonus:0.25},
    position:{basis:0.2},
    deckung:{basis:0.1},
    atem:{basis:0.1},
    erobern:{bedarf:2},
    punkteJeTakt:8, punkteZumSieg:150,
    rotation:{dauer:2},
    wertung:{ko:15, erob:12, halten:3, takt:2},
    hebel:{stand:6.5, wucht:4, treffer:4, deckung:6, ausdauer:5, schwachstelle:1.5, position:1.5, atem:5, erobern:4}
  });
  const bfffaGrund=()=>JSON.parse(JSON.stringify(BF_FFA_GRUND));
  let BFFFA=bfffaGrund();
  const BFFFA_ZWECK={ziel:11, schwachstelle:12, position:13, positionWahl:14, treffer:15, atem:16};
  const BF_ORT_NAMEN=["Nord","Mitte","Süd"];
  // Heim-/Fernort je Seite (Seite 0/1 stehen oben, 2/3 unten — bfPodHome). Bei drei Teams (nur in
  // Sonden denkbar, die Liga lost immer Vierergruppen) hat Seite 2 den Sueden fuer sich.
  const bfffaHeimOrt=(side)=>side<2?0:2;
  const bfffaFernOrt=(side)=>side<2?2:0;
  const BFFFA_ROLLEN_ORT={moraleanchor:"heim", commander:"heim", siegecore:"mitte", fieldcontrol:"mitte",
    disruptor:"fern", spotter:"fern"};
  function bfffaStartOrt(slot,side){
    const w=BFFFA_ROLLEN_ORT[slot]||"mitte";
    return w==="heim"?bfffaHeimOrt(side):w==="fern"?bfffaFernOrt(side):1;
  }
  // Wer bei einer Rotation als Halter bleibt: die Rolle, die das Halten traegt (ARENA_DOMINATION
  // .rolle), dann die geringere Kaempfer-Nummer — deterministisch, kein Wurf.
  const BFFFA_HALTER_RANG={moraleanchor:0, fieldcontrol:1, commander:2, spotter:3, disruptor:4, siegecore:5};

  // DIE KANAELE EINES KAEMPFERS — Zeile fuer Zeile wie baueEinheit() (Slot-Aufschlag mit dem
  // k-Profil `slotDef`, Form/Stufe, Mutator, Messhebel), dieselbe Eignung, die disziplinProbe und
  // die Pod-Sonde als `eig` melden. `idx` ist die feste Kaempfer-Nummer im Gefecht (Wuerfelschluessel).
  function bfffaKaempfer(p,side,slotId,slotDef,idx){
    const d="battlefield";
    const engPunkte=slotId?slotAufschlag(p,slotId,d,slotDef):0;
    const breitPunkte=breitPunkteVon(p,d);
    const eigOhneMutator=(p.d&&p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))
                  +engPunkte+breitPunkte+eigHebung(p,d);
    const E=eigOhneMutator+eigMutator(p,d);
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttribute(slotId,d,true,slotDef),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttribute(slotId,d,false,slotDef),d);
    const P=BFFFA, R=P.mitte, W=BASIS_JE_DISC[d]||{};
    const dvK=(kp)=>(at)=>(E+kp*((attr[at]||0)-E)-R)/R;
    const dvGrund=dvK(P.kappa), dvWeg=dvK(P.kappaWege!=null?P.kappaWege:P.kappa);
    const g=(at)=>(W[at]||0)/100;
    const S=P.spreizung, H=P.hebel;
    const kanalMit=(dv)=>(hebel,atts)=>S*hebel*atts.reduce((s,at)=>s+g(at)*dv(at),0);
    const kanal=kanalMit(dvGrund), weg=kanalMit(dvWeg);
    const klemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
    const stand0=P.stand*klemme(1+kanal(H.stand,["health"]),0.25,3);
    const rolle=kpRolleVonSlot(slotId);
    return krMerke({
      idx, side, n:p.n, slot:slotId||null, eig:E, eigOhneMutator, mutatorTreffer:mutatorTreffer(p),
      stand0, stand:stand0,
      wucht:P.wucht*klemme(1+kanal(H.wucht,["charisma","torment","power"]),0.2,3),
      treffer:klemme(P.treffer+kanal(H.treffer,["awareness"]),0.15,0.97),
      deckung:klemme(P.deckung.basis+weg(H.deckung,["spirit"]),0,0.6),
      ermuedung:klemme(1-kanal(H.ausdauer,["stamina"]),0.2,1.8),
      schwach:klemme(P.schwachstelle.basis+weg(H.schwachstelle,["intelligence"]),0,0.95),
      position:klemme(P.position.basis+weg(H.position,["intelligence"]),0,0.95),
      atem:klemme(P.atem.basis+weg(H.atem,["determination"]),0,0.9),
      // Eroberung: Rolle (ARENA_DOMINATION.rolle, wie kpRolleVon) mal Befehl (Charisma). Der Befehl
      // traegt auch das HALTEN eines eigenen Ortes: wer dort steht, ordnet ihn je Takt — die
      // Gutschrift waechst mit seinem Befehl (sonst brachte ein schneller eroberter Ort dieselbe
      // feste Gutschrift wie ein langsamer, und Charisma laese im Pp fast nur ueber die Eignung).
      befehl:klemme(1+weg(H.erobern,["charisma"]),0.2,3),
      erob:rolle.erobern*klemme(1+weg(H.erobern,["charisma"]),0.2,3),
      neutral:rolle.neutral*klemme(1+weg(H.erobern,["charisma"]),0.2,3),
      halten:rolle.halten*klemme(1+weg(H.erobern,["charisma"]),0.2,3),
      stoeren:rolle.stoeren,
      // Laufzustand
      ort:bfffaStartOrt(slotId,side), nach:null, ankunft:null, raus:false, rausTakt:null, atemWeg:false,
      wert:0,
      st:{treffer:0, schlaege:0, wucht:0, kos:0, erob:0, halte:0, schwachstellen:0, ausgewichen:0,
          atem:0, rotationen:0, takteAmOrt:[0,0,0]}
    },p);
  }
  // kpRolleVon() liest KP.rolle — im Gefecht gibt es kein KP; dieselben Gewichte direkt aus
  // ARENA_DOMINATION.battlefield, mit denselben Untergrenzen.
  function kpRolleVonSlot(slot){
    const r=(ARENA_DOMINATION.battlefield.rolle&&slot&&ARENA_DOMINATION.battlefield.rolle[slot])||{};
    const erobern=Math.max(1,r.erobern??1);
    return {erobern, neutral:Math.max(1,r.neutral??erobern), halten:Math.max(1,r.halten??1), stoeren:r.stoeren??0};
  }

  // DAS GEFECHT. `kaempfer` sind bfffaKaempfer() (Index = idx), `N` die Teamzahl, `saat` die
  // Kampfsaat. Kein rr(), kein Zustand ausserhalb der Argumente: dieselben Eingaben liefern
  // bitgleich dasselbe Gefecht. Rueckgabe: Endstand je Team, Wertung je Kaempfer und das
  // Takt-Protokoll, aus dem die Arena das Gefecht nachspielt (bfPodReplay*).
  function bfffaGefecht(kaempfer,saat,N){
    const P=BFFFA, Z=BFFFA_ZWECK, wurf=(wer,takt,zweck)=>mdffaZufall(saat,wer,takt,zweck);
    const orte=[0,1,2].map(i=>({name:BF_ORT_NAMEN[i], besitz:null, fortschritt:0, erobertVon:null}));
    const punkte=new Array(N).fill(0), rausTakt=new Array(N).fill(null);
    const takte=[];
    let gespielt=0, ende="zeit";
    const steht=(k)=>!k.raus;
    const lebendeTeams=()=>{const s=new Set(); for(const k of kaempfer)if(!k.raus)s.add(k.side); return s;};
    // Anfangsbild (Takt 0) fuer die Anzeige: wer wohin geht.
    const schnapp=()=>({
      k:kaempfer.map(k=>({stand:Math.round(k.stand*10)/10, raus:k.raus, ort:k.ort, nach:k.nach})),
      orte:orte.map(o=>({besitz:o.besitz, fortschritt:Math.round(o.fortschritt*1000)/1000, erobertVon:o.erobertVon})),
      punkte:punkte.slice(), rausTakt:rausTakt.slice()});
    const start=schnapp();
    for(let t=1;t<=P.takte;t++){
      if(lebendeTeams().size<=1){ ende="allein"; break; }
      gespielt=t;
      const ereignisse=[];
      // 1) ANKUNFT der Rotierenden.
      for(const k of kaempfer)if(!k.raus&&k.nach!=null&&k.ankunft<=t){
        k.ort=k.nach; k.nach=null; k.ankunft=null;
        ereignisse.push({typ:"ankunft", wer:k.idx, ort:k.ort});
      }
      // 2) ZIELWAHL je Ort, auf dem Stand vom Taktbeginn.
      const angriffe=[];
      for(const A of kaempfer){
        if(A.raus||A.ort==null)continue;
        A.st.takteAmOrt[A.ort]++;
        const feinde=kaempfer.filter(B=>!B.raus&&B.ort===A.ort&&B.side!==A.side);
        if(!feinde.length)continue;
        let ziel, schwach=false;
        if(wurf(A.idx,t,Z.schwachstelle)<A.schwach){
          ziel=feinde.slice().sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.stand-y.stand||x.idx-y.idx)[0];
          schwach=true; A.st.schwachstellen++;
        }else{
          ziel=feinde[Math.min(feinde.length-1,Math.floor(wurf(A.idx,t,Z.ziel)*feinde.length))];
        }
        angriffe.push({A,ziel,schwach,aktiv:true});
      }
      // 3) POSITIONIERUNG (Intelligence): von zwei oder mehr Angreifern kommt nur einer an.
      for(const Zk of kaempfer){
        if(Zk.raus)continue;
        const auf=angriffe.filter(x=>x.ziel===Zk);
        if(auf.length<2)continue;
        if(wurf(Zk.idx,t,Z.position)<Zk.position){
          const bleibt=Math.min(auf.length-1,Math.floor(wurf(Zk.idx,t,Z.positionWahl)*auf.length));
          auf.forEach((x,i)=>{ if(i!==bleibt)x.aktiv=false; });
          Zk.st.ausgewichen++;
          ereignisse.push({typ:"position", wer:Zk.idx, ort:Zk.ort, gegen:auf.filter((x,i)=>i!==bleibt).map(x=>x.A.idx)});
        }
      }
      // 4) SCHLAEGE, gleichzeitig. Wucht laesst ab `muedeAb` nach (Ausdauer), Deckung (Spirit) mindert.
      const schadenJe=new Map();
      const muede=(k)=>t>=P.muedeAb?Math.max(0.3,1-P.muedigkeit*(t-P.muedeAb+1)*k.ermuedung):1;
      for(const x of angriffe){
        const {A,ziel}=x;
        A.st.schlaege++;
        if(!x.aktiv){ ereignisse.push({typ:"leer", wer:A.idx, ziel:ziel.idx, ort:A.ort}); continue; }
        if(wurf(A.idx,t,Z.treffer)>=A.treffer){ ereignisse.push({typ:"daneben", wer:A.idx, ziel:ziel.idx, ort:A.ort}); continue; }
        const dmg=A.wucht*muede(A)*(x.schwach?1+P.schwachstelle.bonus:1)*(1-ziel.deckung);
        ziel.stand-=dmg; A.wert+=dmg; A.st.wucht+=dmg; A.st.treffer++;
        const m=schadenJe.get(ziel)||new Map(); m.set(A,(m.get(A)||0)+dmg); schadenJe.set(ziel,m);
        ereignisse.push({typ:x.schwach?"schwachstelle":"treffer", wer:A.idx, ziel:ziel.idx, ort:A.ort, wucht:Math.round(dmg*10)/10});
      }
      // 5) WER FAELLT? Letzter Atem (Determination) einmal je Kaempfer; sonst K.o., gutgeschrieben
      // dem, der in diesem Takt den meisten Schaden an ihm gemacht hat.
      for(const k of kaempfer){
        if(k.raus||k.stand>0)continue;
        if(!k.atemWeg&&wurf(k.idx,t,Z.atem)<k.atem){
          k.atemWeg=true; k.stand=1; k.st.atem++;
          ereignisse.push({typ:"atem", wer:k.idx, ort:k.ort});
          continue;
        }
        k.raus=true; k.rausTakt=t; k.stand=0;
        const m=schadenJe.get(k);
        let bester=null,bw=-1;
        if(m)for(const [A,w] of m)if(w>bw||(w===bw&&A.idx<bester.idx)){bester=A;bw=w;}
        if(bester){ bester.wert+=P.wertung.ko; bester.st.kos++; }
        ereignisse.push({typ:"ko", wer:bester?bester.idx:null, ziel:k.idx, ort:k.ort});
      }
      // 6) AUSSCHEIDEN: ein Team ohne Stehende ist raus, seine Orte fallen auf neutral.
      for(let s=0;s<N;s++){
        if(rausTakt[s]!=null||kaempfer.some(k=>k.side===s&&!k.raus))continue;
        rausTakt[s]=t;
        for(const o of orte){
          if(o.besitz===s)o.besitz=null;
          if(o.erobertVon===s){o.erobertVon=null;o.fortschritt=0;}
        }
        ereignisse.push({typ:"team-raus", side:s});
      }
      // 7) KONTROLLPUNKTE — dieselbe Regel wie kpTick, je Takt statt je Bild.
      orte.forEach((o,oi)=>{
        const da=kaempfer.filter(k=>!k.raus&&k.ort===oi);
        const seiten=[...new Set(da.map(k=>k.side))];
        if(seiten.length===1){
          const s=seiten[0], eigene=da;
          if(o.besitz!==s){
            if(o.erobertVon!==s){o.erobertVon=s;o.fortschritt=0;}
            const neutral=o.besitz==null;
            const kraft=eigene.reduce((a,k)=>a+(neutral?k.neutral:k.erob),0);
            const vorher=o.fortschritt;
            o.fortschritt=Math.min(1,o.fortschritt+kraft/P.erobern.bedarf);
            const gewonnen=o.fortschritt-vorher;
            for(const k of eigene){const a=gewonnen*(neutral?k.neutral:k.erob)/Math.max(1e-9,kraft); k.st.erob+=a; k.wert+=a*P.wertung.erob;}
            if(o.fortschritt>=1){
              o.besitz=s;o.fortschritt=0;o.erobertVon=null;
              ereignisse.push({typ:"erobert", side:s, ort:oi});
            }
          }else if(o.erobertVon!=null&&o.erobertVon!==s&&o.fortschritt>0){
            const kraft=eigene.reduce((a,k)=>a+k.halten,0);
            const vorher=o.fortschritt;
            o.fortschritt=Math.max(0,o.fortschritt-kraft/P.erobern.bedarf);
            const abgewehrt=vorher-o.fortschritt;
            for(const k of eigene){const a=abgewehrt*k.halten/Math.max(1e-9,kraft); k.st.erob+=a; k.wert+=a*P.wertung.erob;}
            if(o.fortschritt<=0){o.fortschritt=0;o.erobertVon=null;}
          }
        }else if(seiten.length>=2&&o.erobertVon!=null){
          let st=0;
          for(const k of da)if(k.side!==o.erobertVon)st+=k.stoeren;
          if(st>0){
            const vorher=o.fortschritt;
            o.fortschritt=Math.max(0,o.fortschritt-0.5*st/P.erobern.bedarf);
            for(const k of da)if(k.side!==o.erobertVon&&k.stoeren>0){const a=(vorher-o.fortschritt)*k.stoeren/st; k.st.erob+=a; k.wert+=a*P.wertung.erob;}
            if(o.fortschritt<=0){o.fortschritt=0;o.erobertVon=null;}
          }
        }
        // Besitz zahlt; wer am eigenen Ort steht, bekommt den Halteanteil gutgeschrieben.
        if(o.besitz!=null){
          punkte[o.besitz]+=P.punkteJeTakt;
          const halter=da.filter(k=>k.side===o.besitz);
          for(const k of halter){ k.wert+=P.wertung.halten*k.befehl/halter.length; k.st.halte++; }
        }
      });
      for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt;
      // 8) ROTATION: wessen Ort sicher ist (eigener Besitz, kein Gegner, kein fremder Fortschritt),
      // laesst einen Halter dort und schickt den Rest zum naechsten umkaempften Ort.
      for(let s=0;s<N;s++){
        if(rausTakt[s]!=null)continue;
        for(let oi=0;oi<3;oi++){
          const o=orte[oi];
          const eigene=kaempfer.filter(k=>!k.raus&&k.side===s&&k.ort===oi&&k.nach==null);
          if(eigene.length<2&&o.besitz===s)continue;
          if(!eigene.length)continue;
          const feinde=kaempfer.some(k=>!k.raus&&k.side!==s&&k.ort===oi);
          if(feinde||o.besitz!==s||(o.erobertVon!=null&&o.fortschritt>0))continue;
          // Ziel: ein Ort, an dem Gegner stehen oder den ein anderes Team besitzt — die Mitte zuerst,
          // dann der naehere. Gibt es keinen, bleiben alle.
          const reihe=[1,oi===0?2:0,oi];
          let ziel=null;
          for(const zi of reihe){
            if(zi===oi)continue;
            const zo=orte[zi];
            const dort=kaempfer.some(k=>!k.raus&&k.side!==s&&k.ort===zi);
            if(dort||(zo.besitz!=null&&zo.besitz!==s)||zo.besitz==null){ziel=zi;break;}
          }
          if(ziel==null)continue;
          const halter=eigene.slice().sort((a,b)=>(BFFFA_HALTER_RANG[a.slot]??9)-(BFFFA_HALTER_RANG[b.slot]??9)||a.idx-b.idx)[0];
          for(const k of eigene){
            if(k===halter)continue;
            k.nach=ziel; k.ankunft=t+P.rotation.dauer; k.ort=null; k.st.rotationen++;
            ereignisse.push({typ:"rotation", wer:k.idx, von:oi, nach:ziel});
          }
        }
      }
      takte.push({t, ereignisse, ...schnapp()});
      if(punkte.some(x=>x>=P.punkteZumSieg)){ ende="limit"; break; }
    }
    if(ende==="zeit"&&lebendeTeams().size<=1)ende="allein";
    // Wer allein uebrig bleibt, „steht" die restlichen Takte (wie im Schlagwechsel) — sonst kostete
    // ein schneller Sieg den Sieger genau die Taktpunkte, die er sich erkaempft hat.
    if(ende==="allein"&&gespielt<P.takte)for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt*(P.takte-gespielt);
    return {kaempfer, orte, punkte, rausTakt, gespielt, ende, start, takte};
  }

  // ===================================================================================
  // BATTLEFIELD "DOMINATION MIT FUENF PUNKTEN" (17.11., Block 3 der Vier-Teams-Runde,
  // docs/design/vier-teams-staffel-battlefield-17-11.md Abschnitt 3). FORMAT-UMSCHALTER: der
  // Standard bleibt "orte3" (bfffaGefecht oben, bit-identisch, Wertungs-Fingerabdruck unveraendert);
  // "domination5" waehlt man ueber BATTLEFIELD_POD_FORMAT (lib/battle/arena-resolved-disciplines.ts,
  // gilt fuer Buchung UND Anzeige -- gezeigt = gebucht) oder in Messskripten ueber
  // window.__arena.battlefieldFormat("domination5").
  //
  // Chris am 17.11., woertlich: "battlefield hat auch 0 dynamik. die area wo die punkte sind muss
  // groesser werden ... 5 Punkte zum Dominieren ... punkte farblich markieren ... pro sekunde ein
  // punkt (wie Overwatch/Domination) ... spieler pixelgenau mit Teamfarbe umrahmen ... Teams koennen
  // sich aufteilen".
  //
  // WAS ANDERS IST als beim Gefecht je Ort (bewusst eigene Funktion daneben, kein Umbau des alten):
  //  - FUENF ORTE: Nord/Sued zwischen den oberen bzw. unteren Ecken, West/Ost zwischen den linken
  //    bzw. rechten, die Mitte. Jedes Team hat ZWEI Nachbarorte (die es sich je mit einem Nachbarn
  //    teilt), die Mitte und zwei ferne Orte -- jede Ecke hat exakt dieselbe Geometrie.
  //  - 1 PUNKT JE SEKUNDE JE GEHALTENEM ORT (Takt 2 s -> 2 Punkte je Takt und Ort), 45 Takte = 90 s,
  //    Schluss bei 160 Punkten.
  //  - RESPAWN statt Ausscheiden: wer faellt, steht nach 3 Takten (6 s) an seiner Ecke wieder auf und
  //    muss zurueck ins Spiel laufen (Chris' Domination-Vorgabe vom 13.10.: "Respawn kostet kurz Zeit").
  //  - AUFTEILEN UND WANDERN: jeden Takt plant jedes Team neu. Wer nicht gebunden ist (an einem Ort mit
  //    Gegnern, beim Erobern, als einziger Halter), sucht sich den lohnendsten Ort: fremde vor neutralen
  //    vor eigenen bedrohten, minus Weg, minus Eigene, die schon dort sind oder hinlaufen. Teams teilen
  //    sich dadurch selbst auf, laufen Orte ab und kommen bedrohten Orten zu Hilfe.
  //  - Kampf, Eroberung und alle neun Matrix-Kanaele sind DIESELBEN wie im Gefecht je Ort
  //    (bfffaKaempfer, Schlagwechsel je Ort, kpTick-Regel), nur auf 2-s-Takte umgerechnet: Wucht,
  //    Eroberungsfortschritt und Kampfrichterwertung je Takt mal taktSek/BFFFA.taktSek, die Muedigkeit
  //    nach Kampfsekunden.
  const BF_D5_GRUND=Object.freeze({
    takte:45, taktSek:2, punkteJeSekunde:1, punkteZumSieg:160, respawnTakte:3,
    // SINKENDE HP BEIM RESPAWN (22.11., Chris-Auftrag Welle 4): wer faellt, steht nach `respawnTakte` wieder
    // an der Ecke, aber nur mit einem Teil seiner vollen HP -- der n-te Respawn bringt
    // max(respawnHpMin, 1 - n * respawnHpSchritt) der vollen HP zurueck (Standard 100 % -> 75 % -> 50 %,
    // danach bleibt es bei 50 %). Fehler kosten damit etwas, aber niemand scheidet aus und die Spaetphase kippt weiter.
    respawnHpSchritt:0.25, respawnHpMin:0.5,
    // Wucht je 2-s-Takt als Vielfaches der Wucht je 4-s-Takt im Gefecht je Ort. 0,5 waere dieselbe
    // Wucht je Sekunde; 1v1 dauerte dann ~50 s -- fuer Domination mit Respawn viel zu zaeh. Mit 2,2
    // faellt ein Kaempfer im 1v1 nach rund 12 s (Sonde: 37 K.o. und 8 Besitzwechsel je Spiel).
    // `plan.fuehrung`: Orte des Fuehrenden sind lohnender (alle gegen den Ersten, wie in jedem FFA) --
    // haelt die Spiele offen, ohne den Staerksten zu bestrafen (er gewinnt weiter, s. Abnahme).
    schaden:2.2,
    radius:95, replayTempo:170,
    orte:[{name:"Nord",fx:0.5,fy:0.205},{name:"West",fx:0.2,fy:0.43},{name:"Mitte",fx:0.5,fy:0.43},
          {name:"Ost",fx:0.8,fy:0.43},{name:"Süd",fx:0.5,fy:0.655}],
    // Wege in Takten zwischen den Orten (Ring Nord-West-Sued-Ost um die Mitte) und von der Ecke jeder Seite.
    weg:[[0,1,1,1,2],[1,0,1,2,1],[1,1,0,1,1],[1,2,1,0,1],[2,1,1,1,0]],
    basisWeg:[[1,1,2,2,3],[1,2,2,1,3],[2,1,2,3,1],[2,3,2,1,1]],
    plan:{feind:4, neutral:3.2, bedroht:3.6, weg:1.1, schonDa:1.7, uebermacht:0.6, verstaerken:1.2, fuehrung:2}
  });
  let BF_D5=JSON.parse(JSON.stringify(BF_D5_GRUND));
  // ===================================================================================
  // "DOMINATION5FREI" -- PUNKTE FREI LASSEN, MITTE UMKAEMPFEN (28.11., docs/design/battlefield-konzept-28-11.md,
  // Bau und Messung docs/design/battlefield-bau-28-11.md). Chris am 27.11.: „beim battlefield wird gar nicht gekaempft,
  // spieler sollen sich aufteilen und um die punkte kaempfen auch mehrere teams an einem etc“ und „mitte wurde zb gar
  // nicht besetzt und teilweise standen spieler auf eroberten puntken was gar nicht sein muss man kann sie frei lassen“.
  // Gleiche Geometrie, gleicher Takt, gleicher Respawn (6 s, 100/75/50 % HP) und dieselben neun Matrix-Kanaele wie
  // "domination5"; anders sind NUR (jede Zeile hinter `frei` in bfd5Gefecht, "domination5" bleibt bitgleich):
  //  B1 BESITZ OHNE BESATZUNG: keine Halter-Bindung mehr; ein ruhiger eigener Ort hat den Planwert 0. Gedreht wird er
  //     weiter nur, wenn ein Gegner ALLEIN dort den Eroberungsbalken fuellt (kpTick-Regel wie bisher).
  //  B2 ROLLEN AUS DEN SLOTS (`rollen`): Stosstrupp (Disruptor, Spotter) laeuft fremde, zuerst unbewachte Orte an;
  //     Mitte (Siege Core, Field Control) geht in der Eroeffnung sofort zur Mitte und zieht dorthin zurueck;
  //     Rueckraum (Morale Anchor, Commander) antwortet zuerst auf ALARM (eigener Ort angegriffen; mit lebendem Spotter
  //     schon, wenn ein Gegner dorthin loslaeuft). Die Rolle setzt den Fokus, kein Verbot.
  //  B3 MITTE ZAEHLT DOPPELT (`mitteFaktor`), Punktelimit `punkteZumSieg`.
  //  B4 MEHRTEAM-KAEMPFE: ein Ort mit zwei fremden Teams ist eine Gelegenheit (`plan.gelegenheit`), die Uebermacht
  //     zaehlt je Team, nicht als Summe; wer einen umkaempften Ort freikaempft, bekommt `vorsprung` auf dem Balken.
  //  B5 BESITZ-RENTE: die Halte-Gutschrift geht nicht mehr an den, der am Ort STEHT, sondern an die, die ihn erobert
  //     haben (nach Eroberungsanteil x Befehl/Charisma), solange er dem Team gehoert -- auch wenn sie woanders sind.
  //     `verteidigen`: Faktor auf Schaden- und K.o.-Gutschrift an einem eigenen angegriffenen Ort.
  // GEWAEHLT AUS DER MESSUNG (docs/design/battlefield-bau-28-11.md Abschnitt 3): Wucht 1,8 statt 2,2 (laengere Kaempfe, weniger
  // Zeit ausgeschaltet; das Konzept schlug genau diesen Hebel statt laengerer Wartezeit vor), Mitte-Zug nur ueber die Mitte-Rolle
  // (`mitte` 0, `mitteRolle` 1,5 -- mit einem Mitte-Bonus fuer alle wurde die Mitte zur Dauerschlacht, die in 10 bis 24 von 30
  // Pods NIE jemand besass), Uebermacht je fremdem Team 1,2 und `gelegenheit` 0 (0,5 kostete bei 2 je Team 0,03 rho und Mitte-
  // Besitz). `pendeln` 2: ein Rueckraum ohne Ziel wechselt den eigenen Ort, statt zu stehen.
  // TEAM-RANGTREUE (28.11., zweite Runde, Bau-Dokument Abschnitt 9): ohne Bewacher lief die Platzierung der Teameignung
  // davon (Team-rho 0,34-0,57 gegen ~0,8 im Format vom 22.11.). Gewaehlt aus 30+ Varianten:
  //  - `drehBedarf` 6: einen FREMDEN Ort drehen dauert sechsmal so lang wie einen neutralen nehmen -- der Besitzer hat Zeit
  //    zurueckzukommen, und dann entscheidet der Kampf (Overwatch: der Balken ist langsam, der Kampf entscheidet).
  //  - `alarmFrueh` 1: jedes Team sieht, wenn ein Gegner zu einem eigenen Ort losläuft (vorher nur mit Spotter).
  //  - `erobernEig` 3: Balken-Tempo nach der Eignung des Erobernden relativ zum Pod-Mittel (Matrix-Eignung, kein neuer Kanal).
  //  - Rollen: Siege Core spielt Stosstrupp, Field Control Rueckraum; kein dauernder Mitte-Zug (`mitteRolle` 0), die Mitte wird
  //    nur in der ERoeFFNUNG angelaufen (`eroeffnung` je Kopfzahl: Siege Core, bei 4 und 6 je Team zusaetzlich Field Control).
  //  - `fuehrung` 0 (die Schneeball-Bremse "alle gegen den Ersten" traf ohne Bewacher genau das staerkste Team), `schonDa` 0,8.
  //  - Wucht 1,3 (die langsameren Balken kosteten Kampfzeit; so bleibt sie bei 2 je Team ueber 50 %).
  const BF_D5F_GRUND=Object.freeze({
    punkteZumSieg:190, mitte:2, mitteFaktor:2, schaden:1.3, vorsprung:0.25, rente:1, verteidigen:1.25, drehBedarf:6, alarmFrueh:1, erobernEig:3,
    eroeffnung:{"2":["siegecore"],"3":["siegecore"],"4":["siegecore","fieldcontrol"],"5":["siegecore"],"6":["siegecore","fieldcontrol"]},
    rollen:{disruptor:"stoss", spotter:"stoss", siegecore:"stoss", fieldcontrol:"rueck", moraleanchor:"rueck", commander:"rueck"},
    plan:{feind:4, neutral:3.2, bedroht:3.6, weg:1.1, schonDa:0.8, uebermacht:1.2, verstaerken:1.2, fuehrung:0,
          mitte:0, mitteRolle:0, alarm:3, alarmAlle:0, stossUnbewacht:1, rueckAngriff:-0.8, gelegenheit:0, pendeln:2, naheFeinde:0}
  });
  let BF_D5F=JSON.parse(JSON.stringify(BF_D5F_GRUND));
  // (BF_POD_FORMAT und die Format-Leser stehen oben bei bfPodKader -- reset() laeuft beim Laden.)

  // Anteil der vollen HP, mit dem der n-te Respawn zurueckkommt (n >= 1).
  function bfd5RespawnHp(n){ return Math.max(BF_D5.respawnHpMin,1-n*BF_D5.respawnHpSchritt); }
  function bfd5Gefecht(kaempfer,saat,N,frei){
    const P=BFFFA, D=BF_D5, Z=BFFFA_ZWECK, r=D.taktSek/P.taktSek;
    // "domination5frei" (s. BF_D5F_GRUND): eigene Wucht, eigenes Limit, Mitte-Faktor; sonst exakt die alten Zahlen.
    const F=BF_D5F, schaden=frei?F.schaden:D.schaden;
    const ortFaktor=(oi)=>frei&&oi===F.mitte?F.mitteFaktor:1;
    // "frei": Balken-Tempo nach der Eignung der Anwesenden (`erobernEig`; die Eignung ist die Matrix-gewichtete Summe, also
    // kein Kanal neben der Matrix). 0 = aus, dann exakt der Faktor 1.
    // Bezug ist die mittlere Eignung aller Kaempfer DIESES Pods (ein Mittelfeldspieler erobert im Tempo 1).
    const eigMittel=kaempfer.reduce((a,k)=>a+k.eig,0)/Math.max(1,kaempfer.length);
    const balkenEig=(k)=>frei&&F.erobernEig?Math.max(0.3,Math.min(3,1+F.erobernEig*(k.eig-eigMittel)/Math.max(1,Math.abs(eigMittel)))):1;
    const wurf=(wer,takt,zweck)=>mdffaZufall(saat,wer,takt,zweck);
    const rollenAn=krAktiv();   // KAMPF-ROLLEN (23.12., 82-06): Front, Hinterreihe, Assassinen; nur mit Stempel
    const bfb=frei&&N>=3&&bfbAktiv()?bfbNeu():null;   // BATTLEFIELD-BUND (23.12., 82-07): Ueberzahl, Buendnis, Verrat; nur mit Stempel
    const limit=bfb?BFB.punkteZumSieg:frei?F.punkteZumSieg:D.punkteZumSieg;   // mit Buendnis fallen die Punkte schneller: hoeheres Limit, gleiche Spieldauer
    const M=D.orte.length;
    const orte=D.orte.map(o=>({name:o.name, besitz:null, fortschritt:0, erobertVon:null}));
    // Nur "frei" (Laufzustand neben den Orten, nicht im Protokoll): Eroberungsanteile des laufenden Balkens,
    // Rente des Besitzers, umkaempft im letzten Takt.
    const ortF=frei?orte.map(()=>({anteil:new Map(), rente:[], umkaempft:false})):null;
    const punkte=new Array(N).fill(0), rausTakt=new Array(N).fill(null);
    const takte=[];
    let gespielt=0, ende="zeit";
    for(const k of kaempfer){ k.ort=null; k.nach=null; k.ankunft=null; k.basis=true; k.respawnTakt=null; k.hpStufe=1;
      k.st.takteAmOrt=new Array(M).fill(0); k.st.respawns=0; }
    const rolleVon=(k)=>(F.rollen&&F.rollen[k.slot])||"stoss";
    // EROEFFNUNG (Takt 0, direkt zur Mitte): `eroeffnung` je Kopfzahl {k: [Slots]} oder eine Liste fuer alle; ohne: die Mitte-Rolle.
    const kopfzahl=new Array(N).fill(0); for(const k of kaempfer)kopfzahl[k.side]++;
    const eroeffnet=(k)=>{ const e=F.eroeffnung; const l=Array.isArray(e)?e:e&&typeof e==="object"?(e[kopfzahl[k.side]]||e[String(kopfzahl[k.side])]):null;
      return l?l.includes(k.slot):rolleVon(k)==="mitte"; };
    const schnapp=()=>({
      k:kaempfer.map(k=>({stand:Math.round(k.stand*10)/10, raus:k.raus, ort:k.ort, nach:k.nach, basis:!!k.basis, hp:Math.round(k.hpStufe*100)/100, respawnTakt:k.raus?k.respawnTakt:null})),
      orte:orte.map(o=>({besitz:o.besitz, fortschritt:Math.round(o.fortschritt*1000)/1000, erobertVon:o.erobertVon})),
      punkte:punkte.slice(), rausTakt:rausTakt.slice()});
    // PLANUNG je Team: wer frei ist, sucht den lohnendsten Ort (s. Kopfkommentar). Deterministisch,
    // kein Wurf: Reihenfolge nach Kaempfer-Nummer, Gleichstand nach Ort-Nummer.
    // GLEICHZEITIG (Review D3, 17.11.): alle Teams planen auf dem EINGEFRORENEN Stand vom Taktbeginn
    // (`ortVorher`). Vorher sah Team 1 schon, wer von Team 0 im selben Takt einen Ort verlassen hatte
    // (`k.ort=null` beim Losgehen) -- ein Vorteil allein aus der Teamnummer.
    const planen=(t,ereignisse)=>{
      const ortVorher=new Map(kaempfer.map(k=>[k,k.ort]));
      for(let s=0;s<N;s++){
        const team=kaempfer.filter(k=>k.side===s&&!k.raus);
        const kommt=new Array(M).fill(0);
        for(const k of team){ if(k.ort!=null)kommt[k.ort]++; else if(k.nach!=null)kommt[k.nach]++; }
        const feindeAm=(o)=>kaempfer.filter(k=>!k.raus&&k.side!==s&&ortVorher.get(k)===o).length;
        const frei=[];
        for(const k of team){
          if(k.nach!=null)continue;
          if(k.basis){ frei.push(k); continue; }
          const o=orte[k.ort];
          if(feindeAm(k.ort)>0)continue;                       // gebunden: Kampf
          if(o.besitz!==s)continue;                             // gebunden: Erobern
          if(o.erobertVon!=null&&o.fortschritt>0)continue;      // gebunden: Abwehr
          const halter=team.filter(x=>x.ort===k.ort&&x.nach==null)
            .sort((a,b)=>(BFFFA_HALTER_RANG[a.slot]??9)-(BFFFA_HALTER_RANG[b.slot]??9)||a.idx-b.idx)[0];
          if(halter===k)continue;                               // einer haelt
          frei.push(k);
        }
        for(const k of frei.sort((a,b)=>a.idx-b.idx)){
          const von=k.basis?null:k.ort;
          let best=null, bw=-Infinity;
          for(let o=0;o<M;o++){
            const zo=orte[o], fe=feindeAm(o);
            let w;
            if(zo.besitz==null)w=D.plan.neutral;
            else if(zo.besitz!==s)w=D.plan.feind+(D.plan.fuehrung&&punkte[zo.besitz]>=Math.max(...punkte)&&punkte[zo.besitz]>punkte[s]?D.plan.fuehrung:0);
            else if(fe>0||(zo.erobertVon!=null&&zo.fortschritt>0))w=D.plan.bedroht;
            else continue;
            const weg=von==null?D.basisWeg[s%4][o]:D.weg[von][o];
            const eigene=kommt[o]-(o===von?1:0);
            // Eigene Kaempfe verstaerken (bis Gleichstand), sonst nicht stapeln; aussichtslose meiden.
            w+=D.plan.verstaerken*Math.min(eigene,fe);
            w-=D.plan.weg*weg+D.plan.schonDa*Math.max(0,eigene-fe)+D.plan.uebermacht*Math.max(0,fe-eigene-1);
            if(w>bw){bw=w;best=o;}
          }
          if(best==null||best===von)continue;
          const weg=von==null?D.basisWeg[s%4][best]:D.weg[von][best];
          if(von!=null)kommt[von]--;
          kommt[best]++;
          k.basis=false; k.ort=null; k.nach=best; k.ankunft=t+weg; k.st.rotationen++;
          ereignisse.push({typ:"rotation", wer:k.idx, von, nach:best});
        }
      }
    };
    // PLANUNG "frei" (B1/B2/B4): wie `planen`, gleichzeitig auf dem eingefrorenen Stand, deterministisch -- aber ohne
    // Halter, mit Rollen-Fokus, Alarm, Mitte-Bonus und Eroeffnung (Takt 0: die Mitte-Rolle geht direkt zur Mitte).
    const planenFrei=(t,ereignisse)=>{
      const ortVorher=new Map(kaempfer.map(k=>[k,k.ort]));
      const nachVorher=new Map(kaempfer.map(k=>[k,k.nach]));
      const Q=F.plan;
      for(let s=0;s<N;s++){
        const team=kaempfer.filter(k=>k.side===s&&!k.raus);
        const kommt=new Array(M).fill(0);
        for(const k of team){ if(k.ort!=null)kommt[k.ort]++; else if(k.nach!=null)kommt[k.nach]++; }
        const feindeAm=(o)=>kaempfer.filter(k=>!k.raus&&k.side!==s&&!(bfb&&bfbFreund(bfb,s,k.side))&&ortVorher.get(k)===o);
        const feindMax=(fs)=>{ const z=new Map(); for(const k of fs)z.set(k.side,(z.get(k.side)||0)+1); let m=0; for(const v of z.values())m=Math.max(m,v); return [m,z.size]; };
        const spotter=team.some(k=>k.slot==="spotter");
        const alarm=(o)=>{ const zo=orte[o]; if(zo.besitz!==s)return false;
          if(feindeAm(o).length>0)return true;
          if(zo.erobertVon!=null&&zo.erobertVon!==s&&zo.fortschritt>0)return true;
          return (spotter||F.alarmFrueh)&&kaempfer.some(k=>!k.raus&&k.side!==s&&nachVorher.get(k)===o); };
        // Bedrohung eines eigenen Ortes: Gegner an den Nachbarorten (ein Takt Weg) -- dorthin pendelt der Rueckraum.
        const bedrohung=(o)=>{ let n=0; for(let x=0;x<M;x++)if(x!==o&&D.weg[o][x]===1)n+=feindeAm(x).length; return n; };
        const frei_=[];
        for(const k of team){
          if(k.nach!=null)continue;
          if(k.basis){ frei_.push(k); continue; }
          const o=orte[k.ort];
          if(feindeAm(k.ort).length>0)continue;                // gebunden: Kampf
          if(o.besitz!==s)continue;                             // gebunden: Erobern
          if(o.erobertVon!=null&&o.fortschritt>0)continue;      // gebunden: Abwehr
          frei_.push(k);                                        // B1: niemand haelt
        }
        const geh=(k,ziel,von)=>{
          const weg=von==null?D.basisWeg[s%4][ziel]:D.weg[von][ziel];
          if(von!=null)kommt[von]--;
          kommt[ziel]++;
          k.basis=false; k.ort=null; k.nach=ziel; k.ankunft=t+weg; k.st.rotationen++;
          ereignisse.push({typ:"rotation", wer:k.idx, von, nach:ziel});
        };
        const liste=frei_.sort((a,b)=>a.idx-b.idx);
        // EROEFFNUNG: die Mitte-Rolle (bei jeder Kopfzahl mindestens der Siege Core) geht sofort zur Mitte.
        const rest=[];
        for(const k of liste){
          if(t===0&&k.basis&&eroeffnet(k))geh(k,F.mitte,null);
          else rest.push(k);
        }
        for(const k of rest){
          const von=k.basis?null:k.ort, rolle=rolleVon(k);
          let best=null, bw=-Infinity;
          for(let o=0;o<M;o++){
            const zo=orte[o], fs=feindeAm(o), fe=fs.length, [fm,ft]=feindMax(fs);
            let w, ruhig=false;
            if(zo.besitz==null)w=Q.neutral;
            else if(bfb&&zo.besitz!==s&&bfbFreund(bfb,s,zo.besitz))continue;   // Ort des Verbuendeten: nicht angreifen
            else if(zo.besitz!==s){
              w=Q.feind+(Q.fuehrung&&punkte[zo.besitz]>=Math.max(...punkte)&&punkte[zo.besitz]>punkte[s]?Q.fuehrung:0);
              if(rolle==="stoss"&&fe===0)w+=Q.stossUnbewacht;
            }
            else if(alarm(o))w=Q.bedroht+(rolle==="rueck"?Q.alarm:(Q.alarmAlle||0));
            else { if(rolle!=="rueck"||o===von)continue; w=Q.pendeln+(Q.naheFeinde||0)*bedrohung(o); ruhig=true; }
            if(!ruhig){
              if(rolle==="rueck"&&zo.besitz!==s)w+=Q.rueckAngriff;
              if(o===F.mitte)w+=Q.mitte+(rolle==="mitte"?Q.mitteRolle:0);
              if(ft>=2)w+=Q.gelegenheit;
            }
            const weg=von==null?D.basisWeg[s%4][o]:D.weg[von][o];
            const eigene=kommt[o]-(o===von?1:0);
            if(bfb){
              if(bfbPartner(bfb,s)!=null&&zo.besitz===bfb.pakt.gegen)w+=BFB.jagd;   // der Bund nimmt dem Fuehrenden die Orte
              let dort=0; for(const x of kaempfer)if(x!==k&&!x.raus&&(x.ort===o||x.nach===o))dort++;
              w-=BFB.gedraenge*Math.max(0,dort+1-BFB.ortVoll);                 // ein voller Ort lohnt weniger
            }
            w+=Q.verstaerken*Math.min(eigene,fe);
            w-=Q.weg*weg+Q.schonDa*Math.max(0,eigene-fe)+Q.uebermacht*Math.max(0,fm-eigene-1);
            if(w>bw){bw=w;best=o;}
          }
          if(best==null||best===von)continue;
          geh(k,best,von);
        }
      }
    };
    if(frei)planenFrei(0,[]); else planen(0,[]);
    const start=schnapp();
    for(let t=1;t<=D.takte;t++){
      gespielt=t;
      const ereignisse=[];
      // 0) RESPAWN an der Ecke.
      for(const k of kaempfer)if(k.raus&&k.respawnTakt!=null&&k.respawnTakt<=t){
        k.raus=false; k.respawnTakt=null; k.atemWeg=false; k.basis=true; k.ort=null; k.nach=null;
        k.st.respawns++;
        k.hpStufe=bfd5RespawnHp(k.st.respawns);
        k.stand=k.stand0*k.hpStufe;
        ereignisse.push({typ:"respawn", wer:k.idx, hp:Math.round(k.hpStufe*100)/100, n:k.st.respawns});
      }
      // 1) ANKUNFT.
      for(const k of kaempfer)if(!k.raus&&k.nach!=null&&k.ankunft<=t){
        k.ort=k.nach; k.nach=null; k.ankunft=null;
        ereignisse.push({typ:"ankunft", wer:k.idx, ort:k.ort});
      }
      // BATTLEFIELD-BUND: Pakt schliessen oder ablaufen lassen, ueber den Verrat entscheiden.
      const stich=bfb?bfbVorZielwahl(bfb,t,D.takte,punkte,kaempfer,wurf,ereignisse):null;
      // 2) ZIELWAHL je Ort (wie bfffaGefecht).
      const angriffe=[];
      for(const A of kaempfer){
        if(A.raus||A.ort==null)continue;
        A.st.takteAmOrt[A.ort]++;
        if(stich&&stich.A===A){ angriffe.push({A,ziel:stich.ziel,schwach:false,aktiv:true,verrat:true}); continue; }
        let feinde=kaempfer.filter(B=>!B.raus&&B.ort===A.ort&&B.side!==A.side);
        if(bfb)feinde=bfbZiele(bfb,A,feinde,t,wurf);
        if(!feinde.length)continue;
        if(rollenAn)feinde=krBfZiele(A,feinde);
        let ziel, schwach=false;
        if(wurf(A.idx,t,Z.schwachstelle)<A.schwach){
          ziel=feinde.slice().sort((x,y)=>x.stand/x.stand0-y.stand/y.stand0||x.stand-y.stand||x.idx-y.idx)[0];
          schwach=true; A.st.schwachstellen++;
        }else{
          ziel=feinde[Math.min(feinde.length-1,Math.floor(wurf(A.idx,t,Z.ziel)*feinde.length))];
        }
        angriffe.push({A,ziel,schwach,aktiv:true});
      }
      // KAMPF-ROLLEN: wer wo steht (Front, Hinterreihe, Nahkaempfer neben ihrem Ziel).
      const krPos=rollenAn?krBfPlaetze(kaempfer,angriffe):null;
      const krPlaetze=krPos?kaempfer.map(k=>{ const q=krPos.get(k); return q?{ort:k.ort, x:q.x, y:q.y}:null; }):null;
      // 3) POSITIONIERUNG.
      for(const Zk of kaempfer){
        if(Zk.raus)continue;
        const auf=angriffe.filter(x=>x.ziel===Zk&&!x.verrat);   // gegen einen Stich in den Ruecken hilft keine Stellung
        if(auf.length<2)continue;
        if(wurf(Zk.idx,t,Z.position)<Zk.position){
          const bleibt=Math.min(auf.length-1,Math.floor(wurf(Zk.idx,t,Z.positionWahl)*auf.length));
          auf.forEach((x,i)=>{ if(i!==bleibt)x.aktiv=false; });
          Zk.st.ausgewichen++;
          ereignisse.push({typ:"position", wer:Zk.idx, ort:Zk.ort, gegen:auf.filter((x,i)=>i!==bleibt).map(x=>x.A.idx)});
        }
      }
      // 4) SCHLAEGE (Wucht je Takt mal r). Muedigkeit nach SPIELZEIT, umgerechnet in 4-s-Takte des
      // Gefechts je Ort (`t4`) -- NICHT nach Kampfsekunden je Kaempfer (Review D2, 17.11.: der alte
      // Kommentar sagte das Gegenteil). Bewusst so: ein Respawn macht frisch an Haltung (`stand`),
      // nicht an der Uhr; das ganze Feld wird gemeinsam muede, wie in der Spaetphase eines Matches.
      const schadenJe=new Map();
      const t4=t*r;
      const muede=(k)=>t4>=P.muedeAb?Math.max(0.3,1-P.muedigkeit*(t4-P.muedeAb+1)*k.ermuedung):1;
      for(const x of angriffe){
        const {A,ziel}=x;
        // KAMPF-ROLLEN: ein Nahkampf-Schlag zaehlt nur bei echter Naehe (wer nicht herankam, laeuft an).
        if(krPos&&krVorn(A)&&krDist(krPos.get(A),krPos.get(ziel))>KR_BF.treffer+0.05){ ereignisse.push({typ:"anlauf", wer:A.idx, ziel:ziel.idx, ort:A.ort}); continue; }
        A.st.schlaege++;
        if(!x.aktiv){ ereignisse.push({typ:"leer", wer:A.idx, ziel:ziel.idx, ort:A.ort}); continue; }
        if(!x.verrat&&wurf(A.idx,t,Z.treffer)>=A.treffer){ ereignisse.push({typ:"daneben", wer:A.idx, ziel:ziel.idx, ort:A.ort}); continue; }
        const dmg=A.wucht*schaden*muede(A)*(x.schwach?1+P.schwachstelle.bonus:1)*(x.verrat?BFB.verratWucht:1-ziel.deckung);
        // Kampfrichterwertung je Schaden auf die Wucht je Sekunde des Gefechts je Ort umgerechnet
        // (r/schaden), damit hoehere Toedlichkeit die Gewichte der Wertung nicht verschiebt.
        // "frei" (B5): an einem EIGENEN angegriffenen Ort zaehlt der Schaden `verteidigen`-fach.
        const vt=frei&&orte[A.ort].besitz===A.side?F.verteidigen:1;
        ziel.stand-=dmg; A.wert+=dmg*r/schaden*vt; A.st.wucht+=dmg; A.st.treffer++;
        const m=schadenJe.get(ziel)||new Map(); m.set(A,(m.get(A)||0)+dmg); schadenJe.set(ziel,m);
        if(x.verrat){ bfbVerraten(bfb,t,A,ziel); ereignisse.push({typ:"verrat", side:A.side, opfer:ziel.side, wer:A.idx, ziel:ziel.idx, ort:A.ort, wucht:Math.round(dmg*10)/10}); continue; }
        ereignisse.push({typ:x.schwach?"schwachstelle":"treffer", wer:A.idx, ziel:ziel.idx, ort:A.ort, wucht:Math.round(dmg*10)/10});
      }
      // 5) WER FAELLT -- mit Respawn statt Ausscheiden.
      for(const k of kaempfer){
        if(k.raus||k.stand>0)continue;
        if(!k.atemWeg&&wurf(k.idx,t,Z.atem)<k.atem){
          k.atemWeg=true; k.stand=1; k.st.atem++;
          ereignisse.push({typ:"atem", wer:k.idx, ort:k.ort});
          continue;
        }
        k.raus=true; k.rausTakt=t; k.stand=0; k.respawnTakt=t+D.respawnTakte; k.ort=null; k.nach=null; k.basis=false;
        const m=schadenJe.get(k);
        let bester=null,bw=-1;
        if(m)for(const [A,w] of m)if(w>bw||(w===bw&&A.idx<bester.idx)){bester=A;bw=w;}
        if(bester){ bester.wert+=P.wertung.ko*(frei&&bester.ort!=null&&orte[bester.ort].besitz===bester.side?F.verteidigen:1); bester.st.kos++; }
        ereignisse.push({typ:"ko", wer:bester?bester.idx:null, ziel:k.idx, ort:null});
      }
      // 6) ORTE -- dieselbe kpTick-Regel, Fortschritt je Takt mal r; Besitz zahlt 1 Punkt je Sekunde.
      orte.forEach((o,oi)=>{
        const da=kaempfer.filter(k=>!k.raus&&k.ort===oi);
        const seiten=[...new Set(da.map(k=>k.side))];
        // Wer den Balken fuellt: allein am Ort, mit Stempel auch die deutlich staerkere Seite (UEBERZAHL, 82-07).
        const lage=bfb?bfbOrt(bfb,da,o.besitz,balkenEig):seiten.length===1?{s:seiten[0],eigene:da,tempo:1}:null;
        if(lage){
          const {s,eigene,tempo}=lage, frisch=seiten.length===1;
          if(o.besitz!==s){
            if(o.erobertVon!==s){o.erobertVon=s;o.fortschritt=0; if(frei)ortF[oi].anteil=new Map();}
            // "frei" (B4): wer den umkaempften Ort gerade freigekaempft hat, startet mit Vorsprung auf dem Balken.
            if(frei&&frisch&&ortF[oi].umkaempft)o.fortschritt=Math.min(1,o.fortschritt+F.vorsprung);
            const neutral=o.besitz==null;
            const rate=(k)=>(neutral?k.neutral:k.erob)*balkenEig(k);
            const kraft=eigene.reduce((a,k)=>a+rate(k),0);
            const vorher=o.fortschritt;
            // "frei": einen FREMDEN Ort drehen dauert `drehBedarf`-mal so lang wie einen neutralen zu nehmen (der Besitzer hat Zeit,
            // zurueckzukommen -- und dann entscheidet der Kampf, also die Staerke).
            o.fortschritt=Math.min(1,o.fortschritt+kraft*tempo*r/(P.erobern.bedarf*(frei&&!neutral?(bfb?BFB.drehBedarf:F.drehBedarf):1)));
            const gewonnen=o.fortschritt-vorher;
            for(const k of eigene){const a=gewonnen*rate(k)/Math.max(1e-9,kraft); k.st.erob+=a; k.wert+=a*P.wertung.erob;
              if(frei)ortF[oi].anteil.set(k,(ortF[oi].anteil.get(k)||0)+a);}
            if(o.fortschritt>=1){
              o.besitz=s;o.fortschritt=0;o.erobertVon=null;
              if(frei){ const an=[...ortF[oi].anteil].filter(([k,a])=>k.side===s&&a>0), su=an.reduce((x,[,a])=>x+a,0);
                ortF[oi].rente=su>0?an.map(([k,a])=>[k,a/su]):[]; ortF[oi].anteil=new Map(); }
              ereignisse.push({typ:"erobert", side:s, ort:oi});
            }
          }else if(o.erobertVon!=null&&o.erobertVon!==s&&o.fortschritt>0){
            if(frei&&frisch&&ortF[oi].umkaempft)o.fortschritt=Math.max(0,o.fortschritt-F.vorsprung);
            const rate=(k)=>k.halten*balkenEig(k);
            const kraft=eigene.reduce((a,k)=>a+rate(k),0);
            const vorher=o.fortschritt;
            o.fortschritt=Math.max(0,o.fortschritt-kraft*tempo*r/P.erobern.bedarf);
            const abgewehrt=vorher-o.fortschritt;
            for(const k of eigene){const a=abgewehrt*rate(k)/Math.max(1e-9,kraft); k.st.erob+=a; k.wert+=a*P.wertung.erob;}
            if(o.fortschritt<=0){o.fortschritt=0;o.erobertVon=null;}
          }
        }else if(seiten.length>=2&&o.erobertVon!=null){
          let st=0;
          for(const k of da)if(k.side!==o.erobertVon)st+=k.stoeren;
          if(st>0){
            const vorher=o.fortschritt;
            o.fortschritt=Math.max(0,o.fortschritt-0.5*st*r/P.erobern.bedarf);
            for(const k of da)if(k.side!==o.erobertVon&&k.stoeren>0){const a=(vorher-o.fortschritt)*k.stoeren/st; k.st.erob+=a; k.wert+=a*P.wertung.erob;}
            if(o.fortschritt<=0){o.fortschritt=0;o.erobertVon=null;}
          }
        }
        if(o.besitz!=null){
          punkte[o.besitz]+=D.punkteJeSekunde*D.taktSek*ortFaktor(oi);
          if(frei){
            // B5 BESITZ-RENTE: an die Eroberer, nach Anteil x Befehl, wo immer sie gerade sind.
            for(const [k,a] of ortF[oi].rente){ k.wert+=P.wertung.halten*r*k.befehl*a*F.rente; k.st.halte++; }
          }else{
            const halter=da.filter(k=>k.side===o.besitz);
            for(const k of halter){ k.wert+=P.wertung.halten*r*k.befehl/halter.length; k.st.halte++; }
          }
        }
        if(frei)ortF[oi].umkaempft=seiten.length>=2;
      });
      for(const k of kaempfer)if(!k.raus)k.wert+=P.wertung.takt*r;
      // 7) PLANUNG fuer den naechsten Takt.
      if(frei)planenFrei(t,ereignisse); else planen(t,ereignisse);
      takte.push({t, ereignisse, ...schnapp(), ...(krPlaetze?{plaetze:krPlaetze}:{}), ...(bfb?{bund:bfbStand(bfb)}:{})});
      if(punkte.some(x=>x>=limit)){ ende="limit"; break; }
    }
    // Mit Respawn scheidet niemand dauerhaft aus: rausTakt bleibt null (Platzierung nach Punkten,
    // dann Stehende am Ende, dann Kampfrichterwertung).
    for(const k of kaempfer){ if(k.raus)k.rausTakt=null; }
    return {kaempfer, orte, punkte, rausTakt, gespielt, ende, start, takte, format:frei?"domination5frei":"domination5", ...(rollenAn?{rollen:kaempfer.map(krRolle)}:{})};
  }

  // ANZEIGE: Leinwand-Orte, Ecken, Platz am Ort, Zone und Kontur. Reine Zeichnung.
  function bfd5AnzeigeOrte(){
    KP.orte=BF_D5.orte.map(o=>({name:o.name, x:Math.round(W*o.fx), y:Math.round(H*o.fy), besitz:null, fortschritt:0, erobertVon:null}));
    KP.radius=BF_D5.radius;
    KP.punkteZumSieg=KP.pod&&KP.pod.format==="domination5frei"?BF_D5F.punkteZumSieg:BF_D5.punkteZumSieg;
    KP.punkteJeSekunde=BF_D5.punkteJeSekunde;
  }
  // Hoehenfaktor der Zone (Anzeige): 0,52 statt 0,62, damit Nord/Mitte/Sued samt Ortsname ueber der Bedienleiste (unterste 14 %) liegen.
  const BF_D5_RYF=0.52;
  function bfd5Basis(side){
    const links=side%2===0, oben=side<2;
    return {x:links?70:W-70, y:oben?118:H-122};
  }
  // Sichtpruefung 28.11.: jeder Kamerad bekommt an der Ecke seinen eigenen Platz (drei je Reihe, weitere Reihen zur Feldmitte).
  // Vorher liefen alle Kameraden einer Seite beim Start und nach dem Respawn auf denselben Punkt und standen deckungsgleich.
  function bfd5BasisFuer(u){
    const b=bfd5Basis(u.side), links=u.side%2===0, oben=u.side<2;
    const j=Math.max(0,U.filter(x=>x.side===u.side&&x.bfIdx!=null).indexOf(u));
    return {x:b.x+(j%3)*26*(links?1:-1), y:b.y+Math.floor(j/3)*26*(oben?1:-1)};
  }
  // Am Ort steht jedes Team in seinem Viertel des Kreises (Richtung seiner Ecke), die Kameraden
  // auf einem Bogen -- vier Teams an einem Ort stehen so sichtbar getrennt, Figuren decken sich nicht.
  function bfd5ReplayPlatz(u,ort,stand){
    const o=KP.orte[ort];
    const am=U.filter(x=>x.side===u.side&&x.bfIdx!=null&&!x.down&&stand.k[x.bfIdx]&&stand.k[x.bfIdx].ort===ort);
    const j=Math.max(0,am.indexOf(u)), m=Math.max(1,am.length);
    const grund=[-2.36,-0.79,2.36,0.79][u.side%4];      // links oben, rechts oben, links unten, rechts unten
    // Sichtpruefung 28.11.: bei vier und mehr Kameraden wuerde der Bogen (3 x 0,5 rad) in den Bogen der Nachbarseite
    // reichen (Viertel liegen 1,57 rad auseinander) -- Figuren zweier Teams standen deckungsgleich. Deshalb Bogen auf
    // hoechstens 1,2 rad und jeder zweite Kamerad etwas weiter aussen (gestaffelt), damit Figuren und Namen nebeneinander liegen.
    const schritt=Math.min(0.5,1.2/Math.max(1,m-1));
    const w=grund+(j-(m-1)/2)*schritt;
    const rr=BF_D5.radius*0.62*(m>=4&&j%2===1?1.3:1);
    return {x:o.x+Math.cos(w)*rr*1.35, y:Math.max(60,Math.min(H-96,o.y+Math.sin(w)*rr*BF_D5_RYF))};
  }
  // Wer gerade sichtbar in der Zone eines Ortes steht (Seiten), aus den Figuren -- reine Zeichnung.
  function bfd5SeitenAmOrt(o,rx,ry){
    const s=new Set();
    for(const u of U){ if(u.bfIdx==null||u.down)continue; const dx=(u.x-o.x)/rx, dy=(u.y-o.y)/ry; if(dx*dx+dy*dy<=1.35)s.add(u.side); }
    return [...s].sort((a,b)=>a-b);
  }
  function bfd5ZeichneOrte(){
    // "domination5frei" (28.11.): die Mitte zaehlt doppelt -- groesser gezeichnet und mit "×2" beschriftet.
    const frei=KP.pod&&KP.pod.format==="domination5frei";
    KP.orte.forEach((o,oi)=>{
      const besitz=o.besitz!=null?kampfSeitenFarbe(o.besitz):null;
      // Mitte breiter, kaum hoeher: nach unten liegt die Zone von Sued nah (keine Ueberdeckung der Beschriftung).
      const mitteX2=frei&&oi===BF_D5F.mitte;
      const rx=KP.radius*1.35*(mitteX2?1.16:1), ry=KP.radius*BF_D5_RYF*(mitteX2?1.04:1);
      const seitenDa=bfd5SeitenAmOrt(o,rx,ry);
      ctx.save();
      // Zone: gefuellt in der Besitzfarbe (neutral: hell), kraeftiger Rand.
      ctx.globalAlpha=besitz?.26:.12; ctx.fillStyle=besitz||"#ffffff";
      ctx.beginPath(); ctx.ellipse(o.x,o.y,rx,ry,0,0,6.283); ctx.fill();
      ctx.globalAlpha=besitz?.95:.55; ctx.strokeStyle=besitz||"rgba(255,255,255,.8)"; ctx.lineWidth=besitz?4:2.5;
      if(!besitz)ctx.setLineDash([8,8]);
      ctx.beginPath(); ctx.ellipse(o.x,o.y,rx,ry,0,0,6.283); ctx.stroke(); ctx.setLineDash([]);
      // UMKAEMPFT (zwei oder mehr Teams in der Zone): zweifarbiger, pulsierender Ring in den Farben der Anwesenden.
      if(seitenDa.length>=2){
        const n=seitenDa.length, segs=12, puls=0.55+0.45*Math.sin(t*6.5);
        ctx.globalAlpha=0.55+0.4*puls; ctx.lineWidth=3; ctx.lineCap="butt";
        for(let i=0;i<segs;i++){
          ctx.strokeStyle=kampfSeitenFarbe(seitenDa[i%n]);
          const a0=-Math.PI/2+i*6.283/segs+t*0.6, a1=a0+6.283/segs*0.8;
          ctx.beginPath(); ctx.ellipse(o.x,o.y,rx+13+puls*2,ry+11+puls*2,0,a0,a1); ctx.stroke();
        }
      }
      // Eroberung laeuft: Fortschrittsbogen in der Angreiferfarbe aussen um die Zone.
      if(o.erobertVon!=null&&o.fortschritt>0){
        ctx.globalAlpha=1; ctx.strokeStyle=kampfSeitenFarbe(o.erobertVon); ctx.lineWidth=6; ctx.lineCap="round";
        ctx.beginPath(); ctx.ellipse(o.x,o.y,rx+6,ry+6,0,-Math.PI/2,-Math.PI/2+6.283*o.fortschritt); ctx.stroke();
      }
      // Fahne in der Mitte.
      ctx.globalAlpha=1; ctx.strokeStyle="#3a2f22"; ctx.lineWidth=3;
      ctx.beginPath(); ctx.moveTo(o.x,o.y+10); ctx.lineTo(o.x,o.y-30); ctx.stroke();
      ctx.fillStyle=besitz||"rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.moveTo(o.x,o.y-30); ctx.lineTo(o.x+22,o.y-24); ctx.lineTo(o.x,o.y-18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.5)"; ctx.lineWidth=1.5; ctx.stroke();
      ctx.restore();
    });
  }
  // ORTSNAMEN UND KAMPF-MARKE (Sichtpruefung 28.11.): eigener Durchgang NACH den Figuren, mit dunklem Grund. Vorher lag die
  // Beschriftung unter den Spielernamen und war bei Gedraenge nicht lesbar ("Ost · fr" von "Hargorin" ueberdeckt); die
  // Marke "Dreikampf/Vierkampf" stand ueber der Zone und kollidierte mit dem Namen des Ortes darueber (Mitte/Nord).
  // Sie steht jetzt rechts neben der Zone, dort liegt in allen fuenf Faellen freier Platz. Reine Zeichnung.
  function bfd5ZeichneOrtNamen(){
    const frei=KP.pod&&KP.pod.format==="domination5frei";
    const pille=(txt,x,y,farbe,ausrichtung)=>{
      const b=ctx.measureText(txt).width+10, h=15, x0=ausrichtung==="links"?x-3:x-b/2;
      ctx.save(); ctx.globalAlpha=.72; ctx.fillStyle="rgba(10,12,16,1)";
      ctx.beginPath(); if(ctx.roundRect)ctx.roundRect(x0,y-h/2,b,h,5); else ctx.rect(x0,y-h/2,b,h); ctx.fill(); ctx.restore();
      ctx.lineWidth=3; ctx.strokeStyle="rgba(0,0,0,.75)"; ctx.fillStyle=farbe;
      ctx.textAlign=ausrichtung==="links"?"left":"center";
      const tx=ausrichtung==="links"?x+2:x; ctx.strokeText(txt,tx,y); ctx.fillText(txt,tx,y);
    };
    KP.orte.forEach((o,oi)=>{
      const besitz=o.besitz!=null?kampfSeitenFarbe(o.besitz):null;
      const mitteX2=frei&&oi===BF_D5F.mitte;
      const rx=KP.radius*1.35*(mitteX2?1.16:1), ry=KP.radius*BF_D5_RYF*(mitteX2?1.04:1);
      ctx.save();
      ctx.font="bold 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textBaseline="middle";
      const txt=o.name+(mitteX2?" ×2":"")+(o.besitz!=null?" · "+kampfTeamName(o.besitz):" · frei");
      pille(txt,o.x,o.y+ry+12,besitz||"#fff","mitte");
      const seitenDa=bfd5SeitenAmOrt(o,rx,ry);
      if(seitenDa.length>=3){
        ctx.font="700 12px 'Barlow Condensed',sans-serif";
        pille(seitenDa.length===3?"Dreikampf":"Vierkampf",o.x+rx+10,o.y,"#ffd37a","links");
      }
      ctx.restore();
    });
  }
  // PIXELGENAUE KONTUR: die Figur einmal auf eine kleine Nebenleinwand, dort in der Teamfarbe
  // eingefaerbt (source-in) und achtmal um 2 px versetzt UNTER die echte Figur gelegt. Nur Zeichnung.
  let bfd5KonturLeinwand=null;
  function bfd5Kontur(u,x,y,farbe,ziel,puffer){
    try{
      if(!puffer&&!bfd5KonturLeinwand){ bfd5KonturLeinwand=document.createElement("canvas"); bfd5KonturLeinwand.width=200; bfd5KonturLeinwand.height=200; }
      const c=puffer||bfd5KonturLeinwand, k=c.getContext("2d"), g=ziel||ctx;
      k.setTransform(1,0,0,1,0,0); k.globalAlpha=1; k.globalCompositeOperation="source-over";
      k.clearRect(0,0,c.width,c.height); k.imageSmoothingEnabled=false;
      zeichneSprite(k,u,100,120);
      k.globalCompositeOperation="source-in"; k.fillStyle=farbe; k.fillRect(0,0,c.width,c.height);
      k.globalCompositeOperation="source-over";
      const a=g.globalAlpha;
      for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2],[-2,-2],[2,-2],[-2,2],[2,2]])
        g.drawImage(c,x-100+dx,y-120+dy);
      g.globalAlpha=a;
    }catch(e){}
  }

  // PLATZIERUNG AUS EINEM ENDSTAND — dieselbe Regel wie bfPodPlatzierung() (die liest KP/U und
  // ruft jetzt diese Funktion), damit Gefecht, Replay und Echtzeit-Kontrolle denselben Massstab haben.
  // `zusatz` (optional, nur das Gefecht je Ort): ein fuenfter Schluessel nach dem Ausscheidezeitpunkt —
  // die Summe der Kampfrichterwertung je Team. Damit bleibt ein exakter Gleichstand auf allen vier
  // Sieg-Wegen (gleiche Punkte, gleich viele Lebende, beide bis zum Ende im Spiel) praktisch aus, und
  // die Liga bucht dieselben 2-1-0-0, die die Arena zeigt, ohne einen zweiten Tiebreak daneben.
  // `ohneLetztesTeam` (Review D1, 17.11., nur "domination5"): mit Respawn ist "steht als einziges
  // Team noch" kein Sieg-Weg, sondern eine Momentaufnahme -- ein Team mit weniger Punkten koennte
  // sonst gewinnen, nur weil die anderen gerade auf ihren Respawn warten. Dort entscheiden die Punkte.
  // Ohne den Parameter (Gefecht je Ort, Echtzeit, TDM) Zeichen fuer Zeichen die alte Regel.
  function bfPodPlatzierungAus(N,punkte,lebend,rausT,zusatz,ohneLetztesTeam){
    const nochDa=lebend.filter(x=>x>0).length;
    const schl=(s)=>[!ohneLetztesTeam&&nochDa===1&&lebend[s]>0?1:0, Math.round(punkte[s]*1000)/1000, lebend[s],
      rausT[s]==null?Infinity:rausT[s], zusatz?Math.round(zusatz[s]*1000)/1000:0];
    const vergleich=(a,b)=>{const A=schl(a),B=schl(b);for(let i=0;i<A.length;i++)if(A[i]!==B[i])return B[i]>A[i]?1:-1;return 0;};
    const reihenfolge=Array.from({length:N},(_,s)=>s).sort((a,b)=>vergleich(a,b)||a-b);
    const platz=new Array(N).fill(0), ligaPunkte=new Array(N).fill(0);
    const tabelle=Array.from({length:N},(_,i)=>MINI_DM_FFA_LIGAPUNKTE[i]??0);
    let i=0;
    while(i<N){
      let j=i;
      while(j+1<N&&vergleich(reihenfolge[j+1],reihenfolge[i])===0)j++;
      const geteilt=tabelle.slice(i,j+1).reduce((a,b)=>a+b,0)/(j-i+1);
      for(let k=i;k<=j;k++){platz[reihenfolge[k]]=i+1; ligaPunkte[reihenfolge[k]]=geteilt;}
      i=j+1;
    }
    const sieger=platz.filter(p=>p===1).length===1?reihenfolge[0]:null;
    return {reihenfolge, platz, ligaPunkte, sieger, lebend:lebend.slice(), punkte:punkte.slice(), rausT:rausT.slice()};
  }

  // DIE KAEMPFER EINES GEBAUTEN POD-KAMPFES: U nach bfPodBau() traegt Aufstellung, Seite und Rolle;
  // die Spielerobjekte kommen aus den Kadern. Rolle und k-Profil wie in bfPodBau.
  function bfffaKaempferAusU(kader){
    return U.map((u,idx)=>{
      const p=kader[u.side].find(q=>q.n===u.n);
      const kSlots=bfSlotsFuer("battlefield",U.filter(x=>x.side===u.side).length);
      return bfffaKaempfer(p,u.side,u.slot,bfSlotDef(kSlots,u.slot),idx);
    });
  }
  // Das ganze Gefecht fuer den gerade gebauten Pod (U/KP.pod gesetzt). Rueckgabe wie bfffaGefecht
  // plus Platzierung und Wertung je Kaempfer als Anteil am Gesamtbeitrag (dieselbe Groesse wie
  // MOTOREN.battlefield.wert(): Prozent, Summe 100 ueber alle 4k Kaempfer).
  function bfffaFuerGebautenPod(kader,saat){
    const N=kader.length;
    const kaempfer=bfffaKaempferAusU(kader);
    // FORMAT-WEICHE (17.11., s. BF_D5): "domination5" rechnet das Fuenf-Punkte-Gefecht, sonst
    // (Standard "orte3") Zeichen fuer Zeichen das bisherige Gefecht je Ort.
    const g=bfIstD5(bfPodFormat())?bfd5Gefecht(kaempfer,normalisiereSaat(saat),N,bfPodFormat()==="domination5frei")
      :bfffaGefecht(kaempfer,normalisiereSaat(saat),N);
    const lebend=Array.from({length:N},(_,s)=>kaempfer.filter(k=>k.side===s&&!k.raus).length);
    const teamWert=Array.from({length:N},(_,s)=>kaempfer.filter(k=>k.side===s).reduce((a,k)=>a+k.wert,0));
    const pl=bfPodPlatzierungAus(N,g.punkte,lebend,g.rausTakt.map(x=>x==null?null:x*bfPodTaktSek()),teamWert,
      bfIstD5(g.format));
    const summe=kaempfer.reduce((a,k)=>a+Math.max(0,k.wert),0)||1;
    const anteil={};
    for(const k of kaempfer)anteil[k.n]=Math.max(0,k.wert)/summe*100;
    return {...g, platzierung:pl, lebend, anteil, teamWert};
  }

  // ===================================================================================
  // SONDEN BATTLEFIELD (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenBattlefield()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenBattlefield(){ return {
    // KAMPF-ROLLEN (82-06, Mini-DM und Battlefield): Messhebel "an" | "alt" | null (= Stempel/Umschlag).
    kampfRollen:(w)=>{ KR_EXPLIZIT=(w==="an"||w==="alt")?w:null; return KR_EXPLIZIT; },
    // BATTLEFIELD-BUND (82-07): Messhebel "an" | "alt" | null (= Stempel/Umschlag).
    battlefieldBund:(w)=>{ BFB_EXPLIZIT=(w==="an"||w==="alt")?w:null; return BFB_EXPLIZIT; },
    // <hash-aus> ISO-ANSICHT (22.12., 61-22): nur Sichtproben, "iso" | "alt" | null (= Adresse). Reine Anzeige.
    battlefieldRegie:()=>{ const P=bfiPlan(); return {t:+t.toFixed(1),z:+bfiCam.z.toFixed(2),shots:bfiRegie(P).map(s=>[+s.t0.toFixed(1),+Math.min(999,s.t1).toFixed(1),s.ort])}; },   // Sichtpruefung Regie (nur lesen)
    battlefieldAnsicht:(w)=>{ bfIsoQa=(w==="iso"||w==="alt")?w:null; try{ draw(); }catch(e){} return bfIsoWahl(); },
    // </hash-aus>
    // AUFKLAERUNGS-NEBEL-SONDE (Bugticket #69, 10.11.: "Seraph-11 zeigt schwarzen Platzhalter
    // ('?') statt PixelLab-Figur in Battlefield" -- Nachpruefung ergab: kein Verdrahtungsfehler
    // und keine fehlende PixelLab-Figur (Seraph-11 hat eine vollstaendige, s.
    // data/generated/figuren-sprites.json), sondern der AUFKLAERUNGS-NEBEL selbst, s. dessen
    // Kommentar bei NEBEL_SICHT_RADIUS oben: jede gegnerische Figur bleibt in Battlefield
    // Silhouette mit "?", bis eine eigene Figur ihr nahegekommen ist. Reine Lesesonde, identische
    // Formel wie dort bei "imNebel" -- kein rr()/wert()/stepSim-Bezug, kein Einfluss auf eine
    // Messung. Erzwingt wie kulisseProbe() einen frischen draw(), damit nebelSichtBis die
    // aktuellen Positionen widerspiegelt, auch wenn gerade kein rAF-Frame lief.
    battlefieldNebelStand:()=>{
      try{draw();}catch(e){}
      return U.map(u=>({n:u.n, side:u.side, down:!!u.down, nebelSichtBis:u.nebelSichtBis||0, t,
        imNebel:disc==="battlefield"&&!bfPodAktiv()&&u.side===1&&!u.down&&!((u.nebelSichtBis||0)>=t)}));
    },
    // Dieselbe Sonde, aber DETERMINISTISCH und headless (wie arenaFormationsProbe() oben):
    // baut Battlefield mit `saat` ueber den aktuell geladenen SQUAD/OPP, laesst stepSimStumm()
    // +draw() (fuer die Nebel-Buchhaltung) `sekunden` virtuelle Sekunden laufen und meldet je
    // Figur, ob sie IRGENDWANN ("jeFogged") bzw. am ENDE des Fensters ("amEndeFogged") als
    // Silhouette galt. Sichert/stellt wie arenaFormationsProbe() den Motorzustand wieder her --
    // reine Messsonde, kein Einfluss auf eine echte Messung.
    battlefieldNebelProbe:(saat,sekunden)=>{
      const M=MOTOREN.battlefield; if(!M)return null;
      const g=M.sichern();
      try{
        if(M.vorher)M.vorher();
        M.bau(saat);
        const schritte=Math.max(0,Math.round((sekunden||0)*60));
        const spuren=new Map();
        for(let i=0;i<schritte&&!done;i++){
          stepSimStumm(1/60);
          try{draw();}catch(e){}
          for(const u of U){
            const imNebel=disc==="battlefield"&&!bfPodAktiv()&&u.side===1&&!u.down&&!((u.nebelSichtBis||0)>=t);
            const eintrag=spuren.get(u.n)||{side:u.side,jeFogged:false,amEndeFogged:false};
            eintrag.amEndeFogged=imNebel; eintrag.jeFogged=eintrag.jeFogged||imNebel;
            spuren.set(u.n,eintrag);
          }
        }
        return [...spuren.entries()].map(([n,v])=>({n,...v}));
      } finally { M.zurueck(g); }
    },
    // BATTLEFIELD-POD (02.11.): vier Teams gleichzeitig im selben Kampf, s. bfPodLauf() &c.
    spieleBattlefieldPod,
    battlefieldPodSonde,
    battlefieldPodEinfluss,
    // MESS-SONDE fuer die Kalibrierung des Gefechts je Ort (wie miniDmFfaParameter): `neu` wird
    // tief in den Grundwert BF_FFA_GRUND gemischt, null/undefined setzt zurueck. Im Spielbetrieb
    // ruft das niemand, BFFFA ist dann immer gleich dem Grundwert.
    battlefieldPodParameter:(neu)=>{
      const misch=(a,b)=>{ for(const k in b){ if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==="object")misch(a[k],b[k]); else a[k]=b[k]; } return a; };
      BFFFA=neu?misch(bfffaGrund(),JSON.parse(JSON.stringify(neu))):bfffaGrund();
      return JSON.parse(JSON.stringify(BFFFA));
    },
    // Anzeige ohne Host (Standalone/Tests/Screenshots): dieselbe Form wie echterKader.battlefieldPod;
    // null schaltet zurueck aufs Duell. Baut neu auf, wenn Battlefield gerade gezeigt wird.
    // FORMAT-UMSCHALTER (17.11.): "orte3" (Standard, bit-identisch) | "domination5". Gilt fuer
    // headless Pod-Laeufe ohne eigenes `optionen.format` (Messskripte); gibt das aktive Format zurueck.
    battlefieldFormat:(f)=>{ if(f!=null)BF_POD_FORMAT=bfPodFormatPruefen(f); return BF_POD_FORMAT; },
    // Kalibrierung des Fuenf-Punkte-Formats (nur Messskripte): flache Felder und `plan` ueberschreiben,
    // `null` setzt auf BF_D5_GRUND zurueck.
    battlefieldD5:(neu)=>{
      if(neu===null)BF_D5=JSON.parse(JSON.stringify(BF_D5_GRUND));
      else if(neu&&typeof neu==="object")for(const [k,w] of Object.entries(neu)){
        if(k==="plan"&&w&&typeof w==="object")Object.assign(BF_D5.plan,w);
        else if(k in BF_D5&&typeof BF_D5[k]==="number")BF_D5[k]=Number(w);
      }
      return JSON.parse(JSON.stringify(BF_D5));
    },
    // Kalibrierung von "domination5frei" (nur Messskripte): flache Zahlen, `plan` und `rollen` ueberschreiben,
    // `null` setzt auf BF_D5F_GRUND zurueck.
    battlefieldD5frei:(neu)=>{
      if(neu===null){ BF_D5F=JSON.parse(JSON.stringify(BF_D5F_GRUND)); BFB=JSON.parse(JSON.stringify(BFB_GRUND)); }
      else if(neu&&typeof neu==="object")for(const [k,w] of Object.entries(neu)){
        if((k==="plan"||k==="rollen")&&w&&typeof w==="object")Object.assign(BF_D5F[k],w);
        else if(k==="bund"&&w&&typeof w==="object")Object.assign(BFB,w);   // Kalibrierung Buendnis/Ueberzahl (82-07)
        else if(k==="eroeffnung")BF_D5F.eroeffnung=w&&typeof w==="object"?JSON.parse(JSON.stringify(w)):null;
        else if(k in BF_D5F&&typeof BF_D5F[k]==="number")BF_D5F[k]=Number(w);
      }
      return JSON.parse(JSON.stringify(BF_D5F));
    },
    battlefieldPodAnzeigen:(pod)=>{ bfPodAnzeigeVorgabe=pod||null; if(disc==="battlefield")reset(); return !!bfPodAnzeigeKontext(); },
    // Sichtpruefung 28.11.: Figurenpositionen des Pods (nur lesen, keine Rueckwirkung auf die Wertung).
    battlefieldFiguren:()=>U.map(u=>({n:u.n,side:u.side,x:+u.x.toFixed(1),y:+u.y.toFixed(1),down:!!u.down})),
    battlefieldPodStand:()=>bfPodAktiv()?{...bfPodPlatzierung(), namen:Array.from({length:KP.pod.N},(_,s)=>kampfTeamName(s)), t:+t.toFixed(2), done}:null,
  }; }

