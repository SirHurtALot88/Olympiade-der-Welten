  // ===================================================================================
  // BAHN IM POD-FORMAT: N TEAMS AUF EINER STRECKE (01.11.).
  //
  // Chris' Entscheidung (01.11., docs/design/bahn-pod-vier-teams-01-11.md): je Kernbereich
  // eine 4-Team-Disziplin wie Mini-DM — Takeshi's Castle (men) und Staffel (spe) laufen dafuer
  // als ECHTES Vier-Team-Rennen, nicht als Eignungs-Score. Punkte 2-1-0-0 wie Mini-DM,
  // Gruppen je Disziplin-Event frisch gelost (das macht die Liga, nicht dieser Motor).
  //
  // DER MOTOR IST DERSELBE. bauSpurt()/stepSpurt() kennen seit diesem Umbau N Seiten (s.
  // `bahnPodKader`), alles Uebrige — Rezepte, Fallen, Rempler "jeder gegen jeden", Gedraenge,
  // Wechsel, Wertung je Laeufer (MOTOREN[bd].wert()) — laeuft unveraendert. Im Duell
  // (`bahnPodKader===null`) ist jede beruehrte Zeile Zeichen fuer Zeichen die alte; das
  // pruefen tests/bahn-pod-vier-teams.test.ts (Fingerabdruecke vom Stand vor dem Umbau) und die
  // Vorher/Nachher-Messung (docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 2).
  //
  // ZWEI POD-EIGENE STELLSCHRAUBEN (02.11., Pp-Pflichtpruefung, Dokument Abschnitt 5), beide nur
  // bei gesetztem `bahnPodKader` wirksam, das Duell bleibt bit-identisch:
  //   - POD-DICHTE: das Gedraenge an der Falle (nur Takeshi) zaehlt den Pulk auf Duell-Dichte
  //     umgerechnet (x 2/N), s. `pulk` in stepSpurt.
  //   - POD-REZEPT: `BAHN_ART[bd].podRezept` ersetzt einzelne Sub-Skills (nur Staffel), s.
  //     spurtWerte.
  //
  // Nur headless: die Zeichnung (Bahnen, HUD "X : Y", Banner) bleibt zweiseitig und wird von
  // hier nie aufgerufen (`stumm`).
  const BAHN_POD_DISZIPLINEN=Object.freeze(["takeshis-castle","staffel"]);
  // Teamwert je Seite, groesser = besser, plus der Wert je Laeufer fuer den Boxscore (dieselbe
  // Zahl, die spieleBahn() im Duell je Laeufer liefert).
  //  - Takeshi ("burg"): Summe der Burgpunkte je Team, genau wie bahnTeamstand() im Duell.
  //  - Staffel ("etappe"): wer zuerst im Ziel ist — Rangfolge der Zielzeiten der N Anker;
  //    ein Team ohne Zieleinlauf liegt hinter jedem, das ankam (untereinander gleichauf).
  function bahnPodErgebnis(N){
    const art=BA();
    const r1=(v)=>Math.round(v*10)/10;
    if(art.wertung==="burg"){
      const punkte=new Map(), summe=new Array(N).fill(0);
      for(const u of LAEUFER){const p=burgwertung(u); punkte.set(u.id,p); summe[u.seite]+=p;}
      const teamWert=summe.map(r1);
      return {punkte, teamWert, anzeige:teamWert, zielzeit:null};
    }
    if(art.wertung==="etappe"){
      const w=bahnRangliste();
      const zielzeit=[];
      for(let s=0;s<N;s++){const u=LAEUFER.find(x=>x.seite===s&&x.fertig!=null); zielzeit.push(u?u.fertig:null);}
      return {punkte:w.punkte, teamWert:zielzeit.map(z=>z==null?-Infinity:-z), anzeige:zielzeit, zielzeit};
    }
    throw new Error("bahnPodErgebnis: keine Pod-Wertung fuer '"+art.wertung+"'.");
  }
  // Punktetabelle je Platz: 2-1-0-0 (Mini-DM) fuer vier Teams, sonst 2-1 und Rest 0.
  const bahnPodPunkteTabelle=(N)=>Array.from({length:N},(_,i)=>MINI_DM_FFA_LIGAPUNKTE[i]??0);

  // Kern beider Einstiege: setzt Kader, Aufstellung und Persoenlichkeiten fuer GENAU einen Lauf,
  // faehrt ihn stumm und stellt danach alles wieder her (place/persOf sind Modul-Objekte, die
  // das Duell weiter braucht). `vorbereiten()` laeuft nach dem Kadertausch und vor bau() —
  // dort ziehen die Aufrufer Formkarten/Mutatoren.
  function bahnPodLauf(bd,teams,saat,platzJeTeam,vorbereiten){
    if(!BAHN_ART[bd]||!BAHN_POD_DISZIPLINEN.includes(bd))
      throw new Error("spieleBahnPod: '"+bd+"' laeuft nicht im Pod-Format (nur "+BAHN_POD_DISZIPLINEN.join(", ")+").");
    if(!Array.isArray(teams)||teams.length<2)
      throw new Error("spieleBahnPod: braucht mindestens 2 Team-Kader, bekam "+(Array.isArray(teams)?teams.length:typeof teams)+".");
    if(teams.some(k=>!Array.isArray(k)||!k.length))
      throw new Error("spieleBahnPod: mindestens ein Team stellt keinen einzigen Laeufer.");
    const M=MOTOREN[bd];
    const g=M.sichern(); if(M.vorher)M.vorher();
    const placeVorher={...place}, persVorher={...persOf}, stummVorher=stumm;
    const kader=teams.map(k=>mitKit(k));
    try{
      for(const k in place)delete place[k];
      for(const pl of (platzJeTeam||[]))if(pl)for(const name in pl)place[name]=pl[name];
      for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
      if(vorbereiten)vorbereiten(kader);
      bahnPodKader=kader;
      stumm=true;
      M.bau(saat); M.lauf();
      const N=kader.length;
      const e=bahnPodErgebnis(N);
      const {punkte:ligaPunkte,platz}=verteilePlatzierungspunkte(e.teamWert,bahnPodPunkteTabelle(N));
      const wert=M.wert();
      const laeufer=LAEUFER.map(u=>({n:u.n,side:u.seite,
        eig:u.eigOhneMutator!=null?u.eigOhneMutator:u.eig,
        wert:wert[u.n]||0, punkte:e.punkte?(e.punkte.get(u.id)??0):0,
        fertig:u.fertig, raus:!!u.raus, bein:u.bein??null}));
      return {disziplin:bd, saat:normalisiereSaat(saat),
        teams:kader.map((_,s)=>({side:s, wert:e.anzeige[s], zielzeit:e.zielzeit?e.zielzeit[s]:null,
          eventPlatz:platz[s], ligaPunkte:ligaPunkte[s]})),
        laeufer};
    } finally {
      stumm=stummVorher; bahnPodKader=null;
      for(const k in place)delete place[k];
      Object.assign(place,placeVorher);
      for(const k in persOf)delete persOf[k];
      Object.assign(persOf,persVorher);
      M.zurueck(g);
    }
  }

  // PRODUKTIONS-EINSTIEG, dieselbe Form wie spieleMiniDmFfaEvent(teams,saat,platzJeTeam,optionen):
  // `teams` N Team-Kader (ArenaSpieler[]), `platzJeTeam` je Team ein `place` (buildArenaAufstellung),
  // `optionen.formSaat` zieht Formkarten fuer ALLE N Kader (sonst haetten nur die zwei
  // Bootstrap-Teams eine, derselbe Fehler wie Mini-DMs OPUS-REVIEW B1, s. dort). Die globale
  // FORMKARTE wird danach wiederhergestellt.
  // Rueckgabe: `teams[s]` = {side, wert (Burgpunkte bzw. Zielzeit), eventPlatz, ligaPunkte 2-1-0-0},
  // `boxscore` = je Laeufer {name, side, wert} mit DEMSELBEN `wert` wie spieleBahn() im Duell
  // (Burgpunkte bzw. Rangpunkte der Etappe ueber alle Laeufer des Rennens).
  function spieleBahnPod(bd,teams,saat,platzJeTeam,optionen){
    const opt=optionen||{};
    const formVorher=FORMKARTE;
    try{
      const r=bahnPodLauf(bd,teams,saat,platzJeTeam,(kader)=>{
        FORMKARTE={...FORMKARTE};
        if(opt.formSaat!=null)mdffaFormkartenFuer(kader,normalisiereSaat(opt.formSaat));
        // `optionen.k` (Liga-Verdrahtung 02.11.): Kopfzahl des Spielplan-Slots fuer Teams ohne
        // Aufstellung (s. bahnPodJeTeam). M.zurueck() in bahnPodLauf setzt es danach zurueck.
        if(Number.isInteger(opt.k)&&opt.k>=1)bahnPodJeTeam=opt.k;
      });
      return {disziplin:r.disziplin, saat:r.saat, teams:r.teams,
        boxscore:r.laeufer.map(u=>({name:u.n, side:u.side, wert:u.punkte}))};
    } finally { FORMKARTE=formVorher; }
  }

  // ===================================================================================
  // DAS SICHTBARE VIER-TEAM-RENNEN (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md
  // Abschnitt 6). Bucht die Liga an einem Spieltag fuer Takeshi's Castle oder Staffel einen Pod,
  // zeigt die Arena dieses Rennen — alle vier Teams der gebuchten Gruppe auf einer Strecke — statt
  // eines Duells gegen den Fixture-Gegner (sonst sahe Chris ein Rennen, dessen Ergebnis nicht zur
  // Buchung passt: dieselbe Fehlerklasse wie "0:2 bei 4 Teams", 19.10.).
  //
  // Quelle ist der Host (FoundationBattleArenaHost.tsx): `echterKader.bahnPodByDisciplineId[bd]` =
  // {teams:[{name,kurz,kader}], k, saat, aufstellung:[place je Team]} — dieselben Kader, dieselbe
  // Saat (`buildBahnPodMatchSeed`), dieselbe Aufstellung und dieselben Formkarten (formSaat = saat)
  // wie der zaehlende Lauf (`runBahnPodFixtures`, arena-headless-runner.ts). Fuer Standalone/Tests
  // setzt `window.__arena.bahnPodAnzeigen(bd, pod)` dieselbe Form (null schaltet zurueck aufs Duell).
  //
  // Anders als headless bleibt der Pod hier fuer die ganze Dauer des sichtbaren Rennens gesetzt
  // (`bahnPodKader`, `bahnPodJeTeam`, Aufstellung, Formkarten, Vereinsnamen 0..3); reset() baut ihn
  // vor jedem neuen Aufbau ueber bahnPodAnzeigeAbbauen() wieder ab. Die Zeichnung liest dann
  // bahnPodAnzeigeAktiv(): Teamfarben 0..3, Vier-Team-Tafel, HUD und Endstand fuer vier Teams.
  function bahnPodAnzeigeKontext(){
    const karte=echterKader&&echterKader.bahnPodByDisciplineId;
    const roh=(bahnPodAnzeigeVorgabe&&bahnPodAnzeigeVorgabe[disc])
      ||(karte&&typeof karte==="object"?karte[disc]:null)||null;
    if(!roh||!Array.isArray(roh.teams)||roh.teams.length<3||roh.teams.length>4)return null;
    if(roh.teams.some(tm=>!bfPodKaderVon(tm).length))return null;
    return roh;
  }
  function bahnPodAnzeigeBauen(pod){
    const kader=pod.teams.map(tm=>mitKit(bfPodKaderVon(tm)));
    // ERST LEEREN (Opus-Review-Fund, 03.11.): reset() preloadet den 1v1-Duell-Kader
    // (SQUAD/OPP), bevor bekannt ist, dass dieser Spieltag ein Bahn-Pod (Takeshi's
    // Castle/Staffel) ist. Bahn ist NICHT arenaChassis (istBahn(disc) in
    // pixelFigurenFuerAnpfiff) -- ohne dieses Leeren faellt der Anpfiff-Gate auf die
    // ganze pixelFigurenImSpiel-Liste zurueck, die dann noch die irrelevanten Duell-
    // Namen enthaelt, und kann unnoetig bis FIGUREN_WARTE_MS auf Spieler warten, die
    // in diesem Rennen gar nicht laufen.
    pixelFigurenImSpiel=[];
    try{ pixelFigurVorladen(kader.flat().map(p=>p&&p.n)); }catch(e){}
    bahnPodAnzeige={kader, vereinSnap:bfPodVereinSchnappschuss(), saat:pod.saat};
    bfPodVereineSetzen(pod.teams);
    // Aufstellung, Formkarten und Persoenlichkeiten wirken nur beim Bau (setz/formVon/`pers` in
    // bauSpurt; stepSpurt liest keins davon, der Laeufer traegt `u.pers` selbst) — danach sofort
    // zurueck. So sieht ein headless Lauf waehrend des sichtbaren Rennens (spieleBahn, Sonden)
    // exakt den Duell-Zustand (tests/bahn-pod-vier-teams.test.ts, "kein Leck ins Duell").
    const placeVorher={...place}, formVorher=FORMKARTE, persVorher={...persOf};
    try{
      for(const k of kader)for(const p of k)persOf[p.n]=leitePers(p).key;
      for(const k in place)delete place[k];
      for(const pl of (pod.aufstellung||[]))if(pl)for(const name in pl)place[name]=pl[name];
      FORMKARTE={...FORMKARTE};
      if(pod.saat!=null)mdffaFormkartenFuer(kader,normalisiereSaat(pod.saat));
      bahnPodJeTeam=Number.isInteger(pod.k)&&pod.k>=1?pod.k:null;
      bahnPodKader=kader;
      build(pod.saat);
    } finally {
      for(const k in place)delete place[k];
      Object.assign(place,placeVorher);
      FORMKARTE=formVorher;
      for(const k in persOf)delete persOf[k];
      Object.assign(persOf,persVorher);
    }
  }
  function bahnPodAnzeigeAbbauen(){
    bahnPodLeisteAus();
    const a=bahnPodAnzeige;
    if(!a)return;
    bahnPodAnzeige=null;
    if(bahnPodKader===a.kader){ bahnPodKader=null; bahnPodJeTeam=null; }
    bfPodVereinZurueck(a.vereinSnap);
  }
  // Stand des sichtbaren Pods, je Seite: Wert (Burgpunkte; Staffel: Zielzeit bzw. Streckenanteil),
  // Anzeige-Text und Platz 1..N. Waehrend des Rennens vorlaeufig, nach `done` exakt die Wertung des
  // zaehlenden Laufs (bahnPodErgebnis + verteilePlatzierungspunkte, wie bahnPodLauf).
  function bahnPodLiveStand(){
    const N=bahnSeitenN(), art=BA();
    const f1=(v)=>(Math.round(v*10)/10).toFixed(1).replace(/\.0$/,"").replace(".",",");
    const teams=[];
    for(let s=0;s<N;s++){
      const team=LAEUFER.filter(u=>u.seite===s);
      if(art.wertung==="burg"){
        const w=team.reduce((x,u)=>x+burgwertung(u),0);
        teams.push({side:s, wert:w, anzeige:f1(w)+" P", zielzeit:null});
      } else {
        const ziel=team.find(u=>u.fertig!=null);
        const z=ziel?ziel.fertig:null, p=gesamtfortschritt(s);
        teams.push({side:s, wert:z!=null?1e6-z:p, anzeige:z!=null?fmtZielzeit(z):Math.round(p*100)+" %", zielzeit:z});
      }
    }
    let werte=teams.map(t=>t.wert);
    if(done){ const e=bahnPodErgebnis(N); werte=e.teamWert; }
    const {punkte,platz}=verteilePlatzierungspunkte(werte,bahnPodPunkteTabelle(N));
    teams.forEach((t,s)=>{ t.platz=platz[s]; t.ligaPunkte=punkte[s];
      t.name=(VEREIN[s]&&VEREIN[s].name)||("Team "+(s+1)); });
    const reihe=[...teams].sort((a,b)=>a.platz-b.platz||a.side-b.side);
    return {N, teams, reihe, done:!!done, platz:teams.map(t=>t.platz)};
  }
  // FUEHRUNGSWECHSEL DER STAFFEL IM POD: staffelZeitDelta() vergleicht nur Seite 0 und 1 — im Pod
  // fuehrt, wer im Vier-Team-Stand vorn liegt (bahnPodLiveStand), mit derselben 2-s-Sperre.
  function bahnPodStaffelFuehrung(){
    const st=bahnPodLiveStand(), vorn=st.reihe[0];
    if(!vorn)return;
    if(staffelFuehrendeSeite==null){ staffelFuehrendeSeite=vorn.side; return; }
    if(vorn.side!==staffelFuehrendeSeite&&(rennT-bahnFuehrenderSeit)>2){
      staffelFuehrendeSeite=vorn.side; bahnFuehrenderSeit=rennT;
      feed(vorn.side,vorn.name+" übernimmt die Führung im 4-Team-Rennen.",true,undefined,"fuehrungswechsel");
    }
  }
  // Das HUD-Erlebnis (Host-Seite der App) zeigt die Teams der Vierergruppe selbst; dann entfallen die Doppelungen im Bild.
  // Reine Anzeige: liest nur ein Attribut der Huelle, ausserhalb der App (Standalone-Seite, Node-Motor) bleibt alles wie vorher.
  function hudErlebnisTraegtPod(){ try{ return typeof document!=="undefined"&&!!document.querySelector('[data-hud-erlebnis="1"][data-hud-pod]:not([data-hud-pod=""])'); }catch(e){ return false; } }
  // VIER-TEAM-LEISTE IM KOPF (17.11., Chris: "dort sind gerade auch nur 2 teams"): die DOM-Kopfzeile
  // (#tnameL/#tnameR, #thpL/#thpR) hat nur zwei Plaetze und zeigte im Pod nur Team 0 und 1 mit ihrem
  // "N im Ziel" und Streckenbalken. Im Pod bleiben diese zwei Plaetze verborgen, statt ihrer steht eine
  // Leiste mit einem Kaestchen JE TEAM (Teamfarbe, Platz, Name, Stand, "N im Ziel", Streckenbalken,
  // nach dem Ziel die Ligapunkte 2-1-0-0). Reine Anzeige: liest nur bahnPodLiveStand()/rennFertig/
  // LAEUFER, schreibt in keinen Simulationszustand; ausserhalb des Pods wird nichts angefasst.
  const BAHN_POD_LEISTE_VERSTECKT=["tnameL","tnameR"];
  function bahnPodLeisteAus(){
    const el=document.getElementById("bahnPodLeiste");
    if(!el)return;
    el.remove();
    for(const id of BAHN_POD_LEISTE_VERSTECKT){ const e=document.getElementById(id); if(e)e.style.display=""; }
    const hp=document.querySelector(".hpbars"); if(hp)hp.style.display="";
    const sl=document.querySelector(".scoreline"); if(sl)sl.style.gridTemplateColumns="";
  }
  function bahnPodLeisteZeigen(st,schnitt){
    const sl=document.querySelector(".scoreline");
    if(!sl||!sl.parentNode)return;
    let el=document.getElementById("bahnPodLeiste");
    if(!el){
      el=document.createElement("div"); el.id="bahnPodLeiste"; el.className="bahnpod-leiste";
      sl.parentNode.insertBefore(el,sl.nextSibling);
      for(const id of BAHN_POD_LEISTE_VERSTECKT){ const e=document.getElementById(id); if(e)e.style.display="none"; }
      const hp=document.querySelector(".hpbars"); if(hp)hp.style.display="none";
      sl.style.gridTemplateColumns="1fr";
    }
    el.style.gridTemplateColumns="repeat("+st.N+",minmax(0,1fr))";
    const imZiel=(s)=>rennFertig.filter(x=>x.seite===s&&!x.raus).length;
    const zeilen=st.teams.map(t=>({side:t.side, platz:t.platz, name:t.name, stand:t.anzeige,
      ziel:imZiel(t.side), pct:Math.max(0,Math.min(100,Math.round(schnitt(t.side)*100))),
      liga:st.done?t.ligaPunkte:null, sieger:st.done&&t.platz===1}));
    const schluessel=JSON.stringify(zeilen);
    if(el.dataset.letzt===schluessel)return;
    el.dataset.letzt=schluessel;
    el.textContent="";
    for(const z of zeilen){
      const box=document.createElement("div");
      box.className="bahnpod-team"+(z.sieger?" bp-sieger":"");
      box.style.setProperty("--bp-c",bahnSeitenFarbe(z.side));
      const mk=(klasse,text)=>{ const d=document.createElement("div"); d.className=klasse; d.textContent=text; box.appendChild(d); return d; };
      mk("bp-name",z.platz+". "+z.name);
      mk("bp-stand",z.stand);
      const zl=mk("bp-ziel",z.ziel+" im Ziel");
      if(z.liga!=null){ const l=document.createElement("span"); l.className="bp-liga"; l.textContent="+"+z.liga+" Pkt"; zl.appendChild(l); }
      const bal=document.createElement("div"); bal.className="bp-balken";
      const f=document.createElement("s"); f.style.width=z.pct+"%"; bal.appendChild(f); box.appendChild(bal);
      el.appendChild(box);
    }
  }
  // HUD IM POD (aus updateHudBahn): die DOM-Anzeigetafel kennt nur Heim/Gast — sie zeigt hier den
  // Fuehrenden, die Vier-Team-Leiste darunter und die Leinwand-Tafel (zeichneBahnPodTafel) alle vier.
  function updateHudBahnPod(){
    const st=bahnPodLiveStand(), art=BA();
    const vorn=st.reihe[0];
    document.getElementById("klsuffix").textContent="4-Team-Rennen · "
      +(art.wertung==="burg"?"Burgpunkte":"Zieleinlauf")+(done?"":" · vorläufig");
    const scoreEl=document.getElementById("score");
    if(vorn){
      scoreEl.textContent=(done?"Sieger: ":"Vorn: ")+vorn.name+" ("+vorn.anzeige+")";
      scoreEl.style.color=bahnSeitenFarbe(vorn.side);
    }
    // Die DOM-Tafel traegt die Namen von Team 0 und 1 (VEREIN[0]/[1]) — Zaehler und Balken
    // zeigen deshalb genau diese zwei Teams; alle vier stehen auf der Leinwand-Tafel.
    const imZiel=(s)=>rennFertig.filter(x=>x.seite===s&&!x.raus).length;
    document.getElementById("aliveL").textContent=String(imZiel(0));
    document.getElementById("aliveR").textContent=String(imZiel(1));
    const schnitt=(s)=>{
      if(art.staffel)return gesamtfortschritt(s);
      const g=LAEUFER.filter(u=>u.seite===s);
      return g.length?g.reduce((a,u)=>a+u.pos,0)/g.length:0;
    };
    document.getElementById("thpL").style.width=(schnitt(0)*100)+"%";
    document.getElementById("thpR").style.width=(schnitt(1)*100)+"%";
    bahnPodLeisteZeigen(st,schnitt);
    if(done&&!bahnEndeGemeldet){
      bahnEndeGemeldet=true;
      feed(vorn?vorn.side:0,(vorn?vorn.name+" gewinnt das 4-Team-Rennen — ":"Rennen beendet — ")
        +st.reihe.map(t=>t.platz+". "+t.name+" "+t.anzeige).join(" · "),true,undefined,"endstand");
      endstandVormerken(renderEndstandBahn,vorn&&vorn.side<2?vorn.side:null);
    }
    endstandNachlaufPruefen();
    renderWertungTabelle();
    renderKader();
    aktualisiereBbug();
  }
  // DIE VIER-TEAM-TAFEL DER BAHN (wie zeichneBfPodTafel im Battlefield-Pod): oben ueber der Strecke
  // je Team ein Kaestchen in Teamfarbe — Platz, Name, Burgpunkte bzw. Zielzeit/Streckenanteil.
  function zeichneBahnPodTafel(){
    if(hudErlebnisTraegtPod())return; // im HUD-Modus stehen die Teams einmal im HUD (29.11.)
    const st=bahnPodLiveStand(), N=st.N;
    // Unter dem Streckenband (zeichneStreckenband, oben bei y 6..20).
    const uhrB=64, breite=Math.min(270,(W-40-uhrB-8)/N-8), hoehe=24, y0=24;
    const x0=(W-(breite+8)*N-uhrB)/2;
    ctx.save();
    {
      const ux=x0+(breite+8)*Math.ceil(N/2), klSek=Math.floor(rennT*zeitFaktor());
      ctx.globalAlpha=.88; ctx.fillStyle="rgba(8,10,14,.78)"; ctx.fillRect(ux,y0,uhrB,hoehe);
      ctx.globalAlpha=1; ctx.fillStyle="#f4e6c4"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillText(Math.floor(klSek/60)+":"+String(klSek%60).padStart(2,"0"),ux+uhrB/2,y0+hoehe/2);
    }
    for(const tm of st.teams){
      const s=tm.side, x=x0+s*(breite+8)+(s>=Math.ceil(N/2)?uhrB+8:0), farbe=bahnSeitenFarbe(s);
      ctx.globalAlpha=.88;
      ctx.fillStyle="rgba(8,10,14,.78)"; ctx.fillRect(x,y0,breite,hoehe);
      ctx.fillStyle=farbe; ctx.fillRect(x,y0,5,hoehe);
      ctx.strokeStyle=farbe; ctx.lineWidth=1.5; ctx.strokeRect(x+.75,y0+.75,breite-1.5,hoehe-1.5);
      ctx.globalAlpha=1; ctx.textBaseline="middle"; ctx.textAlign="left";
      ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle="#fff";
      const kurz=tm.name.length>18?tm.name.slice(0,17)+"…":tm.name;
      ctx.fillText(tm.platz+". "+kurz,x+10,y0+hoehe/2);
      ctx.textAlign="right"; ctx.fillStyle=farbe;
      ctx.fillText(tm.anzeige,x+breite-8,y0+hoehe/2);
    }
    ctx.restore();
  }

  // RANGTREUE-SONDE IM POD-FORMAT, dieselbe Bauart wie disziplinProbe()/miniDmFfaSonde():
  // `kader` = Liste von Team-Kadern, `opt.gruppen` = Liste von Gruppen (Indizes in `kader`),
  // `opt.n` Rennen je Gruppe, `opt.versatz` Saatstrom, `opt.jeSeite` Laeufer je Team (Standard
  // art.jeSeite), `opt.mutatoren` "je-spiel" (Standard, wie disziplinProbe) | "aus".
  // Formkarten je Rennen fuer alle Teams der Gruppe (mdffaVorbereiten-Muster). Gemessen wird
  // `eig` OHNE Mutator gegen MOTOREN[bd].wert() — exakt die Groessen von disziplinProbe().
  function bahnPodSonde(bd,kader,opt){
    const o=opt||{}, n=o.n||6, versatz=o.versatz||0;
    const art=BAHN_ART[bd];
    const formVorher=FORMKARTE, mutVorher=MUTATOREN, jeSeiteVorher=art&&art.jeSeite;
    const events=[];
    try{
      if(o.jeSeite&&art)art.jeSeite=o.jeSeite;
      (o.gruppen||[]).forEach((gr,g)=>{
        const teams=gr.map(i=>kader[i]);
        for(let i=0;i<n;i++){
          const saat=(1337+versatz+g*104729+i*7919)>>>0;
          const r=bahnPodLauf(bd,teams,saat,null,(k)=>{
            FORMKARTE={};
            mdffaFormkartenFuer(k,(20260823+versatz+g*7919+i*104729)>>>0);
            MUTATOREN=(o.mutatoren||"je-spiel")==="aus"?[]
              :zieheMutatorenWieSpiel((20260823+versatz+g*7919+i*15485863)>>>0);
          });
          events.push({gruppe:g, i, saat, teamsIx:gr, teams:r.teams,
            teilnehmer:r.laeufer.map(u=>({n:u.n, side:u.side, eig:Math.round(u.eig*100)/100,
              wert:Math.round(u.wert*1000)/1000, fertig:u.fertig, raus:u.raus, bein:u.bein}))});
        }
      });
    } finally {
      FORMKARTE=formVorher; MUTATOREN=mutVorher;
      if(art)art.jeSeite=jeSeiteVorher;
    }
    return {disziplin:bd, events};
  }

  // PP-ABNAHME IM POD-FORMAT (Budget-Methode, CLAUDE.md "Pflichtpruefung"): exakt einflussVon()
  // (s. unten — gleiche Hebung +15, gleiche Saaten, gleiche Mutator-Modi, gleiche Abweichungs-
  // rechnung gegen PP_MATRIX_JE_DISC), nur dass jeder Lauf ein VIER-Team-Rennen ist: die zwei
  // Duell-Kader SQUAD/OPP (dieselben zwoelf Messpersonen wie einflussVon) plus `extraTeams` als
  // Seite 2/3. Gehoben und gemessen werden nur die Laeufer von SQUAD/OPP — damit ist die Zahl
  // direkt mit der Duell-Abnahme vergleichbar; die zwei Zusatzteams stellen nur das Feld.
  // `jeSeite` (optional, 17.11., Review S1): Laeufer je Team fuer diese Messung (wie bahnPodSonde
  // `opt.jeSeite`) -- die Liga laeuft meist k = 4. Ohne ihn exakt wie vorher (art.jeSeite, 6).
  function bahnPodEinfluss(bd,extraTeams,n,plus,saatVersatz,mutatorModus,jeSeite){
    const hoehe=plus||15, versatz=saatVersatz||0, modus=mutatorModus||"je-lauf";
    const teams=[SQUAD,OPP,...(extraTeams||[])];
    const hebungVorher=ATTR_HEBUNG, mutVorher=MUTATOREN, formVorher=FORMKARTE;
    const artJe=BAHN_ART[bd], jeSeiteVorher=artJe?artJe.jeSeite:null;
    if(artJe&&Number.isInteger(jeSeite)&&jeSeite>=1&&jeSeite<=6)artJe.jeSeite=jeSeite;
    const lauf=(i)=>bahnPodLauf(bd,teams,1337+versatz+i*7919,null,(k)=>{
      FORMKARTE={};
      mdffaFormkartenFuer(k,(20260823+versatz+i*104729)>>>0);
      if(modus==="je-lauf")MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
      else if(modus==="aus")MUTATOREN=[];
    });
    let reihen, abweichung;
    try{
      const namen=lauf(0).laeufer.filter(u=>u.side<2).map(u=>u.n);
      const durchlauf=(wer,attribut)=>{
        ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
        const w={};
        for(let i=0;i<n;i++)for(const u of lauf(i).laeufer)w[u.n]=(w[u.n]||0)+u.wert/n;
        return w;
      };
      const grund=durchlauf(null,null);
      const roh=EINFLUSS_ATTR.map(at=>{
        let summe=0;
        for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
        return {attribut:at, gewinn:+(summe/namen.length).toFixed(3)};
      });
      const s=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
      reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/s*1000)/10})).sort((a,b)=>b.gewinn-a.gewinn);
      const W=PP_MATRIX_JE_DISC[bd]||{};
      abweichung=EINFLUSS_ATTR.reduce((acc,k)=>acc+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    } finally {
      ATTR_HEBUNG=hebungVorher; MUTATOREN=mutVorher; FORMKARTE=formVorher;
      if(artJe)artJe.jeSeite=jeSeiteVorher;
    }
    return {disziplin:bd, format:"pod", teams:teams.length, laeufe:n, anhebung:hoehe, mutatorModus:modus,
      jeSeite:artJe?(Number.isInteger(jeSeite)&&jeSeite>=1&&jeSeite<=6?jeSeite:jeSeiteVorher):null,
      saatVersatz:versatz, abweichungPp:Math.round(abweichung*10)/10, reihen};
  }
  // `saatVersatz` (Pp-Fix Time-Trial, 23.09., zweiter Saatstrang): additiver Parameter,
  // default 0 -> bit-identisch zum bisherigen Aufruf. Verschiebt BEIDE Seed-Reihen
  // (Formkarten und M.bau) um denselben Betrag, sodass ein zweiter Aufruf mit grossem,
  // disjunktem Versatz (z.B. 10_000_000, weit ausserhalb von i*104729/i*7919 fuer
  // realistische n) eine von der ersten Messung UNABHAENGIGE Saatreihe liefert, ohne die
  // bestehende deterministische Referenzmessung (versatz=0) zu veraendern. Ersetzt die
  // bisherige Handarbeit "mehrere kurze Teilmessungen mit disjunkten Offsets in Node
  // kombinieren" (s. Kommentar bei ISPY_REIHENFOLGE_NERVEN_ANTEIL) durch einen einzigen,
  // eingebauten Parameter — geprueft: einflussVon(d,n) und einflussVon(d,n,undefined,0)
  // liefern dieselben Zahlen.
  // `mutatorModus` (MUTATOR ORGANISCH, 29.09., Konzept Abschnitt 6.3): wie die Mutatoren
  // waehrend der Messung stehen. "je-lauf" (Standard): Lauf i zieht seinen Spieltagswurf wie im
  // Spiel ("2 aus 36"), mit einer Saat, die NUR von i und dem Versatz abhaengt — Grundlauf und
  // JEDER Hebungslauf sehen in Lauf i also denselben Wurf, der Vergleich bleibt gepaart und der
  // Mutator kann den Attributgewinn nicht kontaminieren. "aus": niemand trifft (Referenz A, die
  // reine Matrixfrage). "fest": der geladene Wurf bleibt stehen (das Verhalten vor dem 29.09.).
  // `jeSeite` (optional, 27.10., additiv): Kadergroesse der Arena-Disziplin fuer diese Messung,
  // wie disziplinProbe({jeSeite}). Ohne ihn exakt wie vorher.
  // `opt` (optional, 08.11., Oberflaechen-Effekte, Konzept Abschnitt 7): {kulisse, ziel}.
  // `kulisse` pinnt die Kulissen-Variante fuer die ganze Messung (Grund- UND Hebungslaeufe),
  // `ziel:"variante"` misst die Abweichung gegen W_variante = Matrix + K[d][kulisse] statt
  // gegen die Matrix. Ohne `opt` exakt wie vorher.
  // SUB-SKILL-SONDE (Hockey-Rollen Pp-Runde 28.11.): dieselbe Bauform wie einflussVon, aber je SUB-SKILL statt je Attribut
  // (Feldspiel-Rezept plus KOERPER der Hockey-Rollen). Der mittlere Wertgewinn je +plus auf einem Sub-Skill ist sein mechanisches
  // Gewicht; zusammen mit dem Rezept ergibt das die Attributanteile, ohne fuer jede Rezeptfassung neu zu messen (lineare Naeherung).
  // `vor` (05.12., Hockey kuerzer): Hebung vor der Zweikampf-Schaerfe (wirkt wie eine Attribut-Hebung); ohne ihn wie bisher.
  function subskillEinflussVon(dId,n,plus,saatVersatz,vor,nurSkills){
    const M=MOTOREN[dId];
    if(!M||!istFeldspiel(dId))return {disziplin:dId,fehler:"nur Feldspiel",reihen:[]};
    const hoehe=plus||15, versatz=saatVersatz||0;
    const gesichert=M.sichern(), mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();
    try{
      const durchlauf=(wer,skill)=>{
        SKILL_HEBUNG=skill?(vor?{wer,skill,plus:hoehe,vor:true}:{wer,skill,plus:hoehe}):null;
        const w={};
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+versatz+i*104729);
          MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
          M.bau(1337+versatz+i*7919);
          messLaufStumm(M);
          const e=M.wert();
          for(const k in e)w[k]=(w[k]||0)+e[k]/n;
        }
        return w;
      };
      M.bau(1337);
      const namen=M.namen();
      const grund=durchlauf(null,null);
      const skills=[...Object.keys(FELDSPIEL_ART[dId].rezept||{}),...(dId==="hockey"?["KOERPER"]:[])].filter(sk=>!nurSkills||nurSkills.indexOf(sk)>=0);
      const reihen=skills.map(sk=>{ let summe=0; for(const wer of namen)summe+=(durchlauf(wer,sk)[wer]-grund[wer]);
        return {skill:sk,gewinn:+(summe/namen.length).toFixed(4)}; });
      return {disziplin:dId,laeufe:n,anhebung:hoehe,saatVersatz:versatz,reihen,
        rezept:JSON.parse(JSON.stringify({...(FELDSPIEL_ART[dId].rezept||{}),...(hkR&&hkR.rezept?hkR.rezept:{}),...(hkK&&hkK.rezept?hkK.rezept:{})})),
        schaerfe:hkK?{f:hkK.schaerfe,nur:hkK.nur||null,vor:!!vor}:null,koerper:hkR?{...hkR.koerper}:{...HK_ROLLEN.koerper},
        matrix:{...(PP_MATRIX_JE_DISC[dId]||{})}};
    } finally { SKILL_HEBUNG=null; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823); }
  }
  function einflussVon(dId,n,plus,saatVersatz,mutatorModus,jeSeite,opt){
    const M=MOTOREN[dId];
    if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",reihen:[]};
    const eo=opt||{};
    const pinVorher=kulisseSondenPin;
    if(eo.kulisse!=null)kulisseSondenPin=eo.kulisse;
    try{
    const hoehe=plus||15; const versatz=saatVersatz||0;
    const modus=mutatorModus||"je-lauf";
    const artJS=jeSeite&&ARENA_ART[dId]?ARENA_ART[dId]:null, altJeSeite=artJS?artJS.jeSeite:undefined;
    if(artJS)artJS.jeSeite=jeSeite;
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG; const mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();

    const durchlauf=(wer,attribut)=>{
      ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
      const w={};
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        if(modus==="je-lauf")MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
        else if(modus==="aus")MUTATOREN=[];
        M.bau(1337+versatz+i*7919);
        // MESS-LECK HOCKEY/FELDSPIEL (04.10.): der Lauf ist STUMM, s. messLaufStumm() oben.
        messLaufStumm(M);
        const e=M.wert();
        for(const k in e)w[k]=(w[k]||0)+e[k]/n;
      }
      return w;
    };

    M.bau(1337);
    const namen=M.namen();
    const grund=durchlauf(null,null);
    // `opt.attribute` (05.12., nur Vorfilter): nur diese Attribute heben (gepaarte Saaten wie der volle Lauf); ohne die Option alle.
    const roh=EINFLUSS_ATTR.filter(at=>!eo.attribute||eo.attribute.indexOf(at)>=0).map(at=>{
      let summe=0;
      for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
      return {attribut:at, gewinn:+(summe/namen.length).toFixed(3)};
    });

    ATTR_HEBUNG=hebungVorher; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    if(artJS)artJS.jeSeite=altJeSeite;
    const summe=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/summe*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);

    // ABWEICHUNG ZUR MATRIX. Die eine Zahl, an der eine neue Disziplin haengt: Summe der
    // Betraege aus (gemessener Anteil minus Gewicht). Null hiesse, die Mechanik loest die
    // Wertung exakt ein; je hoeher, desto mehr belohnt sie etwas anderes. PP_MATRIX_JE_DISC
    // statt BASIS_JE_DISC (s. Kommentar bei dessen Definition): die Pp-Pflichtpruefung misst
    // ausdruecklich gegen die gesperrte Matrix, nicht gegen einen Anzeige-Override — fuer
    // alle Disziplinen ausser football bit-identisch.
    const W=eo.ziel==="variante"?kulisseZielgewichte(dId,eo.kulisse):(PP_MATRIX_JE_DISC[dId]||{});
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:dId, laeufe:n, anhebung:hoehe, mutatorModus:modus, saatVersatz:versatz,
      ...(eo.kulisse!=null?{kulisse:eo.kulisse}:{}), ...(eo.ziel?{ziel:eo.ziel, zielGewichte:W}:{}),
      abweichungPp:Math.round(abweichung*10)/10, reihen};
    } finally { kulisseSondenPin=pinVorher; }
  }
  // W_variante = PP_MATRIX_JE_DISC + K[d][id] (Konzept 2.1). Ohne Profil/Variante: die Matrix.
  function kulisseZielgewichte(d,id){
    const W={...(PP_MATRIX_JE_DISC[d]||{})};
    const P=KULISSEN_PROFILE[d]; const K=P&&id&&P.profil[id];
    if(K)for(const k in K)W[k]=(W[k]||0)+K[k];
    return W;
  }
  const spurtEinfluss=(n)=>einflussVon("spurt",n);

