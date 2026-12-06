  // ===================================================================================
  // EINLAUF — was vor dem Anpfiff zu sehen ist.
  //
  // Wappen, Tabellenplatz und beide Aufstellungen. Die Zahlen stammen aus dem
  // Spielstand (teams, season_states.standings, Saison 2 nach Spieltag 10): die
  // Vigilante Wranglers stehen auf 9 mit 112,2 Punkten, Armageddon Aftermath auf 22
  // mit 78,1 von 32 Teams. Die Wappen liegen als statische Dateien unter
  // /team-logos/<Kuerzel>.jpg — im Spiel laedt der Reiter sie von dort. Wird die Datei
  // nicht gefunden (etwa beim Oeffnen ueber file://), tritt ein Monogramm an ihre
  // Stelle, damit der Einlauf nie leer aussieht.
  // platzDiszi: der DISZIPLIN-SPEZIFISCHE Rang jedes Teams unter allen 32 Ligateams —
  // nicht die Tabellenplatzierung oben (die kommt aus Punkten/Ergebnissen), sondern wie
  // stark der Kader FUER GENAU DIESE DISZIPLIN im Ligavergleich dasteht.
  //
  // Quelle: dieselbe Formel, die die echte App fuer Team-Disziplin-Raenge auch anzeigt
  // (Teams-Tab und Team-Profil) — lib/foundation/team-discipline-rank-engine.ts,
  // buildTeamDisciplineRankRowsFromGameState(). Team-Score je Disziplin = Summe der
  // TOP-6 player.disciplineRatings[disciplineId] im Kader; disziplinRatings selbst kommt
  // aus lib/player-formulas/discipline-rating-engine.ts (gewichtete Attributsumme ->
  // Liga-Rang -> Rank-zu-Stat-Tabelle, dieselben Gewichte wie BASIS_JE_DISC oben). Kein
  // neu erfundenes Mass — derselbe Live-Pfad, den Chris im Teams-Tab sieht.
  //
  // Gezogen am 25.08.2026 aus dem live-save-Abbild (git fetch origin live-save; siehe
  // CLAUDE.md) mit: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx
  // scripts/fable-discipline-rank-pull.ts — Spielstand new-game-1787123325719-swnjlk,
  // Saison 2, 32 Teams/2984 Spieler/328 Kaderzeilen im Abbild. Gesamt-Teamstaerke-Rang
  // laut derselben Formel: V-W 20 von 32, A-A 24 von 32 — deckt sich der RICHTUNG nach
  // mit der Tabelle (Platz 9 vs. 22), auch wenn Kaderstaerke und Punktestand naturgemaess
  // nicht dieselbe Zahl sind (Ergebnisse vs. Rohpotential). Um zukuenftig neu zu ziehen,
  // dasselbe Skript erneut laufen lassen, sobald der Spielstand fortgeschritten ist.
  const VEREIN=echteVereine?{0:echteVereine[0],1:echteVereine[1]}:{
    0:{name:"Vigilante Wranglers",  kurz:"V-W", platz:9,  punkte:112.2,
      platzDiszi:{tdm:6,spurt:29,"time-trial":32,climbing:31,"takeshis-castle":10,staffel:30,
        "mini-dm":8,fechten:32,battlefield:7,gewichtheben:2,showcase:3,eiskunstlauf:11,
        breaking:3,wettessen:14,basketball:18,football:4,hockey:19,tennis:27,
        "speed-schach":24,"i-spy":19}},
    1:{name:"Armageddon Aftermath", kurz:"A-A", platz:22, punkte:78.1,
      platzDiszi:{tdm:20,spurt:16,"time-trial":7,climbing:12,"takeshis-castle":26,staffel:25,
        "mini-dm":21,fechten:10,battlefield:30,gewichtheben:24,showcase:31,eiskunstlauf:27,
        breaking:25,wettessen:24,basketball:27,football:27,hockey:15,tennis:14,
        "speed-schach":10,"i-spy":26}}
  };
  const LIGAGROESSE=(echteVereine&&echteVereine.ligaGroesse)||32;

  function wappen(v){
    const box=el("div");box.className="ewappenbild mono";box.textContent=v.kurz;
    const im=new Image();
    im.onload=()=>{ if(box.parentNode){const b=el("img");b.className="ewappenbild";
      b.src=im.src;b.alt=v.name;box.parentNode.replaceChild(b,box);} };
    im.src="/team-logos/"+v.kurz+".jpg";
    return box;
  }

  // C2 (Fable-Ideen-Broadcast-Praesentation 30.09., Abschnitt 4, C2; Reihenfolge Abschnitt
  // 7, Reihe 2) -- dasselbe Wappen wie im Einlauf, jetzt auch im Score-Bug. Anders als
  // wappen() oben baut diese Variante eine HTML-STRING-Kachel statt eines DOM-Knotens:
  // aktualisiereBbug() setzt #bbugL/#bbugR per `innerHTML=` NEU bei JEDEM Tick (bis zu 60x/
  // Sekunde, solange running) -- ein per appendChild() eingehaengter wappen()-Knoten wuerde
  // dabei bei jedem einzelnen Frame zerstoert und durch ein frisches `new Image()` ersetzt
  // (staendiges Neuladen/Neu-Decodieren, nur um danach doch dasselbe Bild zu zeigen). Diese
  // Variante probiert das Logo deshalb GENAU EINMAL je Seite und merkt sich das Ergebnis
  // (Bild-Tag oder Monogramm) in `bbugWappenCache` -- aktualisiereBbug() liest danach nur
  // noch den fertigen String. Der Cache wird in reset() geleert, damit ein Team-/
  // Disziplinwechsel nicht das Wappen des vorigen Spiels zeigt.
  let bbugWappenCache=[null,null];
  function bbugWappenHtml(seite){
    if(bbugWappenCache[seite]!=null)return bbugWappenCache[seite];
    const v=VEREIN[seite];
    const kurz=((v&&v.kurz)||"").replace(/[^A-Za-z0-9\-_]/g,"");
    const monogramm="<i class=\"bbugwappen mono\">"+(kurz||"?")+"</i>";
    bbugWappenCache[seite]=monogramm; // Platzhalter, bis die Probe unten geantwortet hat
    if(!kurz)return monogramm;
    const probe=new Image();
    probe.onload=()=>{ bbugWappenCache[seite]="<img class=\"bbugwappen\" src=\"/team-logos/"+kurz+".jpg\" alt=\"\">"; aktualisiereBbug(); };
    probe.onerror=()=>{ /* bleibt beim Monogramm-Platzhalter oben */ };
    probe.src="/team-logos/"+kurz+".jpg";
    return monogramm;
  }

  // Woraus sich der Wert eines Spielers zusammensetzt — dieselbe Aufschluesselung, die
  // das Scoring an anderer Stelle auch zeigt. Wer eine Zahl sieht, soll sie nachrechnen
  // koennen, ohne den Code zu lesen.
  function aufschluesselung(p,dId,istGegner){
    const sl=(!istGegner&&place[p.n])?place[p.n].slot:null;
    // Chris' Fund (25.08.): p.d haelt nur "tdm"/"spurt" vorberechnet — fuer jede neuere
    // Disziplin (Basketball eingeschlossen) fiel das auf 0 zurueck. gewichtet(p.a,...) ist
    // dieselbe Formel, mit der p.d.tdm ueberhaupt erst entstanden ist (s. bauSpieler).
    const basis=(p.d&&p.d[dId]!=null)?p.d[dId]:(p.a?gewichtet(p.a,BASIS_JE_DISC[dId]||{}):0);
    const teile=[["Basis",basis,"Der Disziplinwert aus den zwölf Attributen."]];
    // UNTERZAHL/LUECKEN-FIX (Produktivierungswelle 1, 06.09.): `SLOTVON[sl]` kann fehlen --
    // nachgemessen fuer Speed-Schachs "endgame"/"gambit" (matchday-slot-roles.ts fuehrt SECHS
    // Rollen fuer speed-schach, `SLOTS_JE_DISC["speed-schach"]" hier im Motor nur VIER; die
    // Luecke ist eigenstaendig und aelter als diese Aenderung -- s. Produktivierungs-Bericht).
    // `slotAufschlag()` behandelt eine fehlende `SLOTVON[sl]` bereits defensiv (`if(!s2)return
    // 0`, s. dort); diese Zeile bekommt jetzt denselben Schutz, den drei andere Stellen in
    // dieser Datei fuer genau diesen Fall schon haben (Zeilen ~12052/12055/16916:
    // `SLOTVON[x]?SLOTVON[x].label:x`) -- vorher fehlte er hier und liess JEDE Seite mit einem
    // in "endgame"/"gambit" gesetzten Spieler beim Einlauf-Rendern crashen (`renderEinlauf()`
    // ruft `aufschluesselung()` fuer JEDEN gesetzten Spieler, unabhaengig von der Disziplin, in
    // der er steht). Nie zuvor erreichbar, weil vor dieser Welle keine echte Aufstellung fuer
    // Speed-Schach je durch die Arena-Bruecke lief.
    if(sl){
      const slotDef=SLOTVON[sl];
      teile.push(["Slot",slotAufschlag(p,sl,dId),
        "Passung zum Profil von "+(slotDef?slotDef.label:sl)+" (+"+(slotDef?slotDef.gross:"?")+" +"+(slotDef?slotDef.klein:"?")+")."]);
    }
    const fe=formEchtVon(p.n,dId), fk=fe?fe.form:formVon(p.n);
    if(fk)teile.push(["Form",fk,fe?"Gespielte Formkarte (Einsatzliste).":"Formkarte des Spieltags."]);
    if(!istGegner){
      const tr=traitTreffer(p);
      if(tr.netto)teile.push(["Mutator",tr.netto,
        [...tr.pos.map(t=>"+"+t),...tr.neg.map(t=>"+"+t)].join(", ")+
        " — +"+MUTATOR_REGEL.jeTreffer+" auf jedes Attribut je Treffer"]);
      const ivStufe=fe?fe.int:STUFE, iv=fe?INTENSITAET[fe.int].wert:stufenWert();
      if(iv)teile.push(["Intensität",iv,INTENSITAET[ivStufe].label]);
    }
    const summe=teile.reduce((a,[,v])=>a+v,0);
    return {teile,summe};
  }
  const aufschlussText=(a)=>a.teile.map(([k,v],i)=>
    (i===0?"":(v>0?"+ ":"− "))+(i===0?"":Math.abs(v).toFixed(1)+" ")+k+(i===0?" "+v.toFixed(1):"")
  ).join("  ")+"   =  "+a.summe.toFixed(1);

  // Dieselbe Perzentil-Logik wie getPoolHeatClass() in lib/foundation/player-league-heat.ts
  // (App-Code, nicht Teil dieses Mockups) — 8 Baender, Rand 1=schwaechster Wert im Pool,
  // Rand 8=staerkster. Ohne Liga-Pool (das Mockup kennt nur diese 24 Spieler) laeuft die
  // Perzentil-Berechnung ueber genau diese 24, statt einer erfundenen Liga-Verteilung.
  function heatBand(wert,pool){
    const sortiert=[...new Set(pool.filter(x=>Number.isFinite(x)))].sort((a,b)=>a-b);
    if(sortiert.length<2)return 5;
    let idx=0; for(let i=0;i<sortiert.length;i++)if(sortiert[i]<=wert)idx=i;
    const perzentil=idx/(sortiert.length-1);
    return Math.min(7,Math.max(0,Math.floor(perzentil*8)))+1;
  }

