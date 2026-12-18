  // ===================================================================================
  // WERTUNGSTABELLE — EIN VERTRAG FUER ALLE VIER CHASSIS (05.09., Plan
  // docs/design/wertungstabelle-je-disziplin-plan-05-09.md). Vorher gab es genau zwei
  // Bau-Funktionen (renderWertung/renderWertungFeldspiel) und einen Booleschen Kopf-
  // Schalter (setWertungKopf) — fuer Kampf und Feldspiel richtig, aber Buehne und Bahn
  // konnten in diesem Schema gar nicht ankommen. Sie riefen die Tabelle nie, und weil
  // build() fuer diese Chassis vor "U=[]" aussteigt, blieb die Tabelle beim
  // Disziplinwechsel auf dem letzten Kampf-/Feldspiel-Stand eingefroren — Chris' drei
  // Screenshots (Speed-Schach, Wettessen, Takeshi) zeigten so ein Standbild, keine
  // falschen Spalten.
  //
  // EINE SPALTE: {id, kopf, titel?, wert:(z)=>Zahl|String|null, top?:true, fmt?:(v)=>String,
  // farbe?:(v)=>css-Variable}. `wert` darf null liefern ("—" wird angezeigt), top:true
  // markiert die Spalten, in denen der Bestwert je Tabelle (ueber BEIDE Seiten, wie
  // bisher maxD/maxP) fett hervorgehoben wird.
  // EINE ZEILE: ein Objekt {n, side, raus, eig, ...}; nur die Zeilenquelle des jeweiligen
  // Chassis kennt die Spoiler-Regel ihrer Rohdaten (s. Plan Abschnitt 1.4) — die Buehne
  // darf z.B. nur runden[0..aktuell]/verlauf[aktuell]/bestBisher() lesen, nie das
  // vorberechnete Endergebnis (vorteil/zweikampf/duellGewonnen/besteReissen).
  // EINE WERTUNG: {namen, spalten, zeilen(), sortierung, fuss}.
  const WERTUNG_CHASSIS={
    kampf:(art)=>({
      namen:"Kämpfer",
      zeilen:()=>U.map(u=>({n:u.n,side:u.side,raus:u.down,eig:u.eig,u})),
      sortierung:(a,b)=>beitragVon(b.u)-beitragVon(a.u),
      spalten:[
        {id:"dmg", kopf:"Schd", top:true, wert:z=>z.u.st.dmg||null},
        {id:"heal",kopf:"Heil", top:true, wert:z=>z.u.st.heal||null},
        {id:"verh",kopf:"Verh", top:true, wert:z=>z.u.st.verh||null},
        {id:"tank",kopf:"Tank", top:true, wert:z=>z.u.st.tank||null},
        {id:"ko",  kopf:"KO",              wert:z=>z.u.st.ko||null},
        {id:"leist",kopf:"Leist", wert:z=>leistungVon(z.u,U), fmt:v=>v+" %",
          farbe:v=>v>=140?"var(--ok)":v<=60?"var(--crit)":null,
          titel:"Beitrag gemessen an dem, was der Einsatzwert erwarten lässt"},
        {id:"eig", kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„Getankt\" ist der Rohschaden vor Abzug der Schadensminderung, „Verhindert\" der Teil davon, den seine eigene Verteidigung weggenommen hat — er zählt genauso viel wie geheilte Punkte. Leistung vergleicht den Beitrag mit dem, was der Einsatzwert erwarten lässt: 100 % heißt wie erwartet. „Eignung\" ist dieser Einsatzwert selbst."
    }),
    // FELDSPIEL (Basketball-Default; Hockey/Football ersetzen dies komplett ueber ihre
    // eigene `wertungTabelle`, s. WERTUNG_HOCKEY/WERTUNG_FOOTBALL weiter unten — Welle 2
    // des Plans). Zeilenquelle bleibt fsBisher() — spoilerfrei, s. dortiger Kommentar —,
    // dieselben zehn Spalten wie vorher, EINE Aenderung: „Imp" ruft jetzt feldspielWert()
    // (Welle-2-Fund: die Spalte war bislang bei ALLEN drei Feldspielen die feste
    // Basketball-Formel, nicht MOTOREN[disc].wert() — genau die Formel, die die Sonde und
    // die Rangtreue-Messung laengst benutzen. Fuer Basketball selbst aendert das den Wert
    // NICHT auf der Nachkommastelle: feldspielWert()s Basketball-Zweig IST diese Formel,
    // nur mit punkte/xp halbiert gebucht (K3) statt der reinen Punktzahl — s. dortiger
    // Kommentar. Reiner Anzeige-Fund, MOTOREN[disc].wert() selbst ist unveraendert.).
    feldspiel:(art)=>({
      namen:"Spieler",
      zeilen:()=>{
        const bisher=fsBisher().spieler;
        // STUFE 0 (Basketball-Defense, 28.11.): Defense-Zahlen aus denselben Ereignissen (bbDefBisher, spoilerfrei).
        const def=feldspielDisc==="basketball"?bbDefBisher().spieler:null;
        const s=(u)=>bisher.get(u.id)||{punkte:0,assists:0,rebounds:0,steals:0,bloecke:0,verluste:0,feldwuerfe:0,feldwuerfeTreffer:0};
        return [...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,st:s(u),bd:(def&&def.get(u.id))||null}));
      },
      sortierung:(a,b)=>b.st.punkte-a.st.punkte||b.st.assists-a.st.assists,
      spalten:[
        {id:"pkt", kopf:"Pkt", top:true, wert:z=>z.st.punkte||null},
        {id:"reb", kopf:"Reb", wert:z=>z.st.rebounds||null},
        ...(art===FELDSPIEL_ART.basketball?[{id:"ord", kopf:"O/D", titel:"Rebounds offensiv / defensiv",
          wert:z=>z.bd&&(z.bd.oreb||z.bd.dreb)?z.bd.oreb+"/"+z.bd.dreb:null}]:[]),
        {id:"ast", kopf:"Ast", wert:z=>z.st.assists||null},
        {id:"stl", kopf:"Stl", wert:z=>z.st.steals||null},
        {id:"blk", kopf:"Blk", wert:z=>z.st.bloecke||null},
        {id:"to",  kopf:"TO",  wert:z=>z.st.verluste||null},
        {id:"fg",  kopf:"FG",  titel:"Treffer/Versuche aus dem Feld",
          wert:z=>z.st.feldwuerfe?z.st.feldwuerfeTreffer+"/"+z.st.feldwuerfe:null},
        {id:"fgp", kopf:"FG%", wert:z=>z.st.feldwuerfe?Math.round(z.st.feldwuerfeTreffer/z.st.feldwuerfe*100):null, fmt:v=>v+"%"},
        ...(art===FELDSPIEL_ART.basketball?[
          {id:"p3", kopf:"3P", titel:"Dreier Treffer/Versuche", wert:z=>z.bd&&z.bd.p3V?z.bd.p3T+"/"+z.bd.p3V:null},
          {id:"gest", kopf:"Gest", top:true, titel:"Gestörte Würfe: Würfe, die er als Hauptverteidiger eng gedeckt hat",
            wert:z=>z.bd&&z.bd.gest||null},
          {id:"stops", kopf:"Stops", top:true, titel:"Gestörte Würfe, die danebengingen oder geblockt wurden",
            wert:z=>z.bd&&z.bd.stops||null},
          {id:"dfg", kopf:"DFG%", titel:"Gegner-Trefferquote bei den vom Spieler gestörten Würfen (niedriger ist besser)",
            wert:z=>z.bd&&z.bd.dfgV?Math.round(z.bd.dfgT/z.bd.dfgV*100):null, fmt:v=>v+"%"}]:[]),
        {id:"imp", kopf:"Imp", titel:"Kompositwert — exakt der Wert aus MOTOREN[disc].wert() (feldspielWert), nicht mehr eine feste Kopie der Basketball-Formel",
          wert:z=>{const v=feldspielWert(z.u); return v?v:null;},
          fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      // TEAM-ZEILE (Stufe 0, 28.11., nur Basketball): Summen je Seite aus denselben Ereignissen, dazu Fastbreak-/Konterpunkte
      // und Punkte nach Ballverlust. Gezeigt = gebucht: dieselbe Quelle wie die Spielerzeilen.
      ...(art===FELDSPIEL_ART.basketball?{teamZeile:(seite,zeilen)=>{
        const meine=zeilen.filter(z=>z.side===seite), sum=(f)=>meine.reduce((a,z)=>a+(f(z)||0),0);
        const t=bbDefBisher().team[seite];
        const fga=sum(z=>z.st.feldwuerfe), fgm=sum(z=>z.st.feldwuerfeTreffer);
        const zellen={pkt:sum(z=>z.st.punkte), reb:sum(z=>z.st.rebounds), ord:t.oreb+"/"+t.dreb, ast:sum(z=>z.st.assists),
          stl:sum(z=>z.st.steals), blk:sum(z=>z.st.bloecke), to:sum(z=>z.st.verluste), fg:fgm+"/"+fga,
          fgp:fga?Math.round(fgm/fga*100)+"%":"—", p3:t.p3T+"/"+t.p3V+(t.p3V?" ("+Math.round(t.p3T/t.p3V*100)+"%)":""),
          gest:t.gest, stops:t.stops};
        const arten=Object.entries(t.toArt).sort((a,b)=>b[1]-a[1]).map(([k,w])=>w+" "+(BB_TO_WORT[k]||k)).join(", ");
        const text="Fastbreak "+t.fb+" Pkt"+(t.konterMuede?" (davon "+t.konterMuede+" gegen Müde)":"")
          +" · nach Ballverlust "+t.nachTo+" Pkt"+(arten?" · Ballverluste: "+arten:"");
        return {zellen,text};
      }}:{}),
      fuss:"„Verluste\" sind Ballverluste — abgefangene Pässe, eigene Fehlpässe und erzwungene Steals. „Blocks\" zählt nur den abgewehrten Wurf, nicht den anschließenden Rebound-Kampf. „FG\" zeigt Treffer/Versuche aus dem Feld (Freiwürfe zählen nicht mit), „FG%\" dieselbe Quote als Prozentzahl. „Impact\" ist derselbe Wert, den auch die Rangtreue-Messung benutzt. „Eignung\" ist der erwartete Einsatzwert für diese Disziplin (Basis + Form + Position) — der Vergleich mit der tatsächlichen Leistung zeigt einen guten oder schlechten Tag."
        +(art===FELDSPIEL_ART.basketball?" „O/D\" trennt Offensiv- und Defensiv-Rebounds, „3P\" die Dreier. „Gest\" sind Würfe, die er als Hauptverteidiger eng gestört hat, „Stops\" die davon danebengegangenen oder geblockten, „DFG%\" die Trefferquote des Gegners bei diesen Würfen. Mit der Defense-Regel zählt jede Störung im „Impact\" leise mit (erwartete verhinderte Punkte), auch wenn der Wurf fällt.":"")
    }),
    // WEG C PARALLEL (Stufe 3): eigene Tabelle der Schicht, nur mit gebauter Flag-10-Szene.
    buehne:(art)=>art.heben?(SANDSACK_PAR_SZENE?WERTUNG_SANDSACK_PAR(art):WERTUNG_HEBEN(art)):art.duell?WERTUNG_DUELL(art):WERTUNG_AUFTRITT(art),
    bahn:(art)=>art.staffel?WERTUNG_STAFFEL(art):WERTUNG_RENNEN(art)
  };

  // Mischt Chassis-Default und Disziplin-Eintrag (`ART.wertungTabelle`, analog zu
  // rezept/kurve/lang/plaene). Ein Disziplin-Eintrag ERSETZT den Default (Objekt) oder
  // WANDELT ihn AB (Funktion (basis,art)=>{...basis, spalten:[...]}), damit z.B. Takeshi
  // nur eine Spalte einschieben muss, statt den ganzen Rennen-Default zu kopieren.
  // HEISST BEWUSST NICHT `wertung` (Review-Fund 06.09.): BAHN_ART.*.wertung ist bereits
  // aus #807 der STRING-Wertungsmodus fuer bahnTeamstand ("rang"/undefined->"zieleinlauf")
  // — dieselbe Schluesselbezeichnung auf demselben Objekt-Typ, aber eine andere Bedeutung.
  // Ein Funktions-Wert dort haette bahnTeamstand/bahnLauf verwirrt (s. dortige Kommentare).
  function wertungVon(d){
    const art=ARENA_ART[d]||FELDSPIEL_ART[d]||BUEHNE_ART[d]||BAHN_ART[d]||{};
    const chassis=istFeldspiel(d)?"feldspiel":istBuehne(d)?"buehne":istBahn(d)?"bahn":"kampf";
    const basis=WERTUNG_CHASSIS[chassis](art);
    const w=art.wertungTabelle;
    return !w?basis:(typeof w==="function"?w(basis,art):{...basis,...w});
  }

  // DER EINE RENDERER — ersetzt renderWertung()/renderWertungFeldspiel()/
  // setWertungKopf()/WERTUNG_KOPF. Die Kopfzeile kommt jetzt aus der Spaltenliste statt
  // aus zehn fest verdrahteten <th> mit "–"-Fuellern; die <th> bekommen weiterhin die
  // Ids wthN/wth{i}(+r), damit nichts, was diese Ids liest (Sonden, andere Skripte),
  // etwas umlernen muss.
  let wertungKopfStand="";
  // ABGLEICH STATT NEUBAU (16.12., Bildrate): die neuen Kinder von `neu` (Fragment oder Element) werden in `alt` eingepasst, indem nur
  // abweichende Attribute und Texte geschrieben werden; gleiche Knoten bleiben stehen. Ein Knoten mit `_knoten` ist ein Platzhalter fuer
  // einen zwischengespeicherten, geteilten Knoten (Kader: Portraet, Figur): dieser wandert nur dann um, wenn er nicht schon dort steht.
  // Das Ergebnis ist Knoten fuer Knoten dasselbe DOM, das der alte Neubau (textContent="" und neu anhaengen) erzeugt hat.
  function domAbgleichen(alt,neu){
    const nn=Array.from(neu.childNodes);
    for(let i=0;i<nn.length;i++){
      const q=nn[i], o=alt.childNodes[i];
      if(q._knoten){ if(o!==q._knoten){ if(o)alt.replaceChild(q._knoten,o); else alt.appendChild(q._knoten); } continue; }
      if(o&&!o._geteilt&&o.nodeType===q.nodeType&&o.nodeName===q.nodeName){
        if(q.nodeType!==1){ if(o.nodeValue!==q.nodeValue)o.nodeValue=q.nodeValue; continue; }
        for(const a of q.getAttributeNames())if(o.getAttribute(a)!==q.getAttribute(a))o.setAttribute(a,q.getAttribute(a));
        for(const a of o.getAttributeNames())if(!q.hasAttribute(a))o.removeAttribute(a);
        domAbgleichen(o,q);
      } else if(o)alt.replaceChild(q,o); else alt.appendChild(q);
    }
    while(alt.childNodes.length>nn.length)alt.removeChild(alt.lastChild);
  }
  function renderWertungTabelle(){
    if(schnelldurchDomGedrosselt("wertung"))return; // Quick-Sim, s. schnelldurchDomGedrosselt()
    const tbL=document.getElementById("wbodyL"), tbR=document.getElementById("wbodyR");
    if(!tbL||!tbR)return;
    // "LAUFEND"/"ENDSTAND" (Broadcast-Paket A, Punkt 5, 06.10.): statischer Text im HTML
    // blieb bisher auch nach Spielende bei "Wertung laufend" stehen, obwohl die Tabelle
    // selbst (dieselbe Funktion, gemeinsamer Beendet-Zustand `done`) schon den finalen Stand
    // zeigt. renderWertungTabelle() laeuft fuer ALLE VIER Chassis (Kampf/Buehne/Bahn/
    // Feldspiel) aus demselben updateHud()-Takt, `done` ist dieselbe geteilte Variable, die
    // auch renderEndstand*() oben auswerten -- ein textContent-Update hier gilt also
    // automatisch fuer alle, kein chassis-eigener Zweig noetig.
    const titelStand=document.getElementById("wtitelStand");
    if(titelStand){const soll=done?"Endstand":"laufend"; if(titelStand.textContent!==soll)titelStand.textContent=soll;}
    const w=wertungVon(disc);
    const stand=disc+"|"+w.spalten.map(s=>s.id+s.kopf).join(",");
    if(stand!==wertungKopfStand){
      for(const suf of ["","r"]){
        const tr=document.getElementById("wkopf"+(suf?"R":"L")); if(!tr)continue;
        tr.textContent="";
        const thN=el("th",null,w.namen); thN.id="wthN"+suf; tr.appendChild(thN);
        // data-col (Broadcast-Audit Runde 2, Punkt 15, 30.09.): erlaubt der CSS unten,
        // "Leist"/"Eig" NUR in dieser Live-Tabelle auszublenden, ohne Spaltenlogik/-index
        // anzufassen — der Endstand (renderEndstandBuehne/-Bahn/-Feldspiel) baut seine
        // eigene #etafelL/#etafelR-Tabelle aus denselben `w.spalten` und bleibt unberuehrt.
        w.spalten.forEach((s,i)=>{const th=el("th","n",s.kopf); th.id="wth"+i+suf; th.dataset.col=s.id; if(s.titel)th.title=s.titel; tr.appendChild(th);});
      }
      const fuss=document.getElementById("wfuss"); if(fuss)fuss.textContent=w.fuss||"";
      // Broadcast-Optik-Audit, Punkt 9 (28.09.): eigene, dezente Akzentfarbe je Disziplin in
      // GENAU dieser Tabelle -- reiner Anzeige-Hook, laeuft nur hier im ohnehin billigen
      // "Disziplin/Spalten haben sich geaendert"-Zweig, nicht bei jedem Frame. Das Attribut
      // triggert ausschliesslich CSS (`#p2[data-disc="..."]{--wakzent:...}`, s.
      // battle-mode.css) -- keine Spalten-/Sortier-/Zeilenlogik liest es.
      //
      // AKZENT SPUERBARER (Broadcast-Audit Runde 2, 30.09., Punkt 25): "korrekt gebaut, aber
      // unsichtbar" -- ein 3px-Streifen an EINER Tabelle unten im Bild fiel beim Zuschauen
      // nicht auf. `data-disc` wandert deshalb jetzt aufs ARENA-PANEL (#p2), den gemeinsamen
      // Vorfahren von Score-Bug (#bbugMitte), Einlauf-Disziplinname (#edisz) UND der
      // Wertungstabelle (#wertungBox bleibt zusaetzlich gesetzt, falls irgendwo noch direkt
      // darauf gelesen wird) -- `--wakzent` selbst bleibt EIN Custom-Property mit EINER
      // Farbzuordnung (dieselben Hex-Werte wie bisher), es vererbt sich nur jetzt von einer
      // hoeheren Stelle im DOM an alle drei Verbraucher, statt an genau einem definiert zu
      // sein. Keine neue Farblogik, nur eine hoehere Reichweite derselben.
      const p2=document.getElementById("p2");
      if(p2)p2.dataset.disc=disc;
      const wbox=document.getElementById("wertungBox");
      if(wbox)wbox.dataset.disc=disc;
      wertungKopfStand=stand;
    }
    const zeilen=w.zeilen();
    // Bestwert je Spalte ueber BEIDE Seiten (wie bisher maxD/maxP), nur fuer top:true.
    const best={}; for(const s of w.spalten)if(s.top)best[s.id]=Math.max(0,...zeilen.map(z=>+s.wert(z)||0));
    // ABNAHME 19.11., Fehler F6 (docs/design/abnahme-saison-19-11.md): links steht IMMER das Heimteam (Seite 0), die
    // Ueberschriften hiessen aber fest „Eigenes Team“/„Gegner“ — spielte der Mensch auswaerts, stand sein Team unter „Gegner“.
    // Jetzt tragen sie die Vereinsnamen aus der Kopfzeile (#tnameL/#tnameR); ohne Namen bleibt der alte Text. Reine Anzeige.
    const wlabels=document.querySelectorAll("#p2 .wteamlabel, .wsplit .wteamlabel");
    if(wlabels.length>=2){
      for(const [i,id] of [[0,"tnameL"],[1,"tnameR"]]){
        const tn=document.getElementById(id);
        const name=tn&&tn.firstChild&&tn.firstChild.nodeType===3?String(tn.firstChild.nodeValue||"").trim():"";
        const soll=sgzAnschlussAktiv()?sgzKaderName(i):(name||(i===0?"Eigenes Team":"Gegner"));   // Staffel „Gross“: links das eigene Team, rechts der Fuehrende
        if(wlabels[i].textContent!==soll)wlabels[i].textContent=soll;
      }
    }
    for(const seite of [0,1]){
      const tb=document.createDocumentFragment();   // neu aufbauen, dann mit dem Bestehenden abgleichen (domAbgleichen)
      // POD (sichtbares Vier-Team-Rennen der Bahn): links Team 0/2, rechts Team 1/3, Name in Teamfarbe.
      const podBahn=istBahn(disc)&&bahnPodAnzeigeAktiv();
      for(const z of zeilen.filter(z=>podBahn?(sgzAnschlussAktiv()?sgzKaderSeite(z.side,seite):z.side%2===seite):z.side===seite).sort(w.sortierung)){
        const tr=el("tr",(seite===0?"eigen":"gegner")+(z.raus?" raus":""));
        const nameTd=el("td",null,z.n.length>10?z.n.slice(0,9)+"…":z.n);
        if(podBahn)nameTd.style.color=bahnSeitenFarbe(z.side);
        tr.appendChild(nameTd);
        for(const s of w.spalten){
          const v=s.wert(z);
          const td=el("td","n"+(s.top&&typeof v==="number"&&v>0&&v>=best[s.id]?" top":""));
          td.dataset.col=s.id;
          td.textContent=v==null?"—":(s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v)):v));
          if(s.farbe&&v!=null){const f=s.farbe(v); if(f){td.style.color=f; td.style.fontWeight="600";}}
          if(s.titel)td.title=s.titel;
          tr.appendChild(td);
        }
        tb.appendChild(tr);
      }
      // TEAM-ZEILE (Basketball-Defense Stufe 0, 28.11.): nur wo die Wertung sie fuehrt (`teamZeile`), sonst unveraendert.
      if(w.teamZeile){
        const tz=w.teamZeile(seite,zeilen);
        const tr=el("tr","teamsumme");
        tr.appendChild(el("td",null,"Team"));
        for(const s of w.spalten){
          const td=el("td","n"); td.dataset.col=s.id;
          const v=tz.zellen[s.id]; td.textContent=v==null?"":String(v);
          tr.appendChild(td);
        }
        tb.appendChild(tr);
        const tr2=el("tr","teamtext"), td2=el("td",null,tz.text);
        td2.colSpan=w.spalten.length+1; tr2.appendChild(td2); tb.appendChild(tr2);
      }
      domAbgleichen(seite===0?tbL:tbR,tb);
    }
  }

  // ANZEIGE FUER DIE BAHN. Die TDM-Anzeige rechnet mit Leben und ausgeschalteten Gegnern —
  // beides gibt es im Rennen nicht. Vorher lief sie deshalb gar nicht, und ueber dem
  // Rennen stand dauerhaft "0 : 0" und "0:00". Hier stehen die Groessen, die ein Rennen
  // wirklich hat: verstrichene Zeit, wie viele im Ziel sind, und wie weit das Feld ist.

  // RANGPUNKTE FUER DIE BAHN (Chris' Fund 05.09., docs/design/time-trial-einzelzeitfahren-
  // wertung-plan-05-09.md; Entscheidung 06.09.: gilt fuer Time-Trial, Spurt UND Climbing —
  // Takeshi's Castle und Staffel bleiben aussen vor, s. BAHN_ART). Eine gemeinsame
  // Rangliste ueber BEIDE Seiten: wer im Ziel ist, nach Zielzeit; wer noch unterwegs ist,
  // dahinter nach Strecke (vorlaeufig — so zeigt der Stand waehrend des Rennens, wo es
  // gerade steht, und konvergiert von selbst auf den Endstand). Platz 1 bekommt N Punkte
  // (N = Laeufer im Rennen), der Letzte einen. Der Teamstand ist die Summe — dieselbe Idee
  // wie die Platzziffern-Wertung im Crosslauf, nur so gedreht, dass wie ueberall sonst in
  // der Arena die GROESSERE Zahl gewinnt.
  // Liest nur u.fertig/u.pos/u.seite/u.id, schreibt nichts: reine Auswertung. Wird sowohl
  // von der laufenden Anzeige als auch von der Sonde (bahnLauf) und dem Endstand-Overlay
  // aufgerufen — es gibt keine zweite Kopie dieser Logik.
  // STAFFEL: DIE ETAPPENLEISTUNG (Prototyp 06.09., docs/design/endstand-punkte-staffel-
  // takeshi-plan-06-09.md). In der Staffel teilen alle sechs einer Mannschaft `fertig`;
  // nach Zielzeit sortiert stuenden die Sechs eines Teams also in beliebiger Reihenfolge
  // hintereinander. Was einen EINZELNEN messbar macht, weiss der Motor laengst:
  // `etappenZeit` (eigener Abschnitt, Wechselverlust herausgerechnet) und `wechselKonto`
  // (Bilanz seiner Uebergaben, in Sekunden). -(etappenZeit)+wechselKonto ist EXAKT die
  // Groesse, an der MOTOREN.staffel.wert() die Rangtreue misst (0,915) — hier nur als
  // Sortierschluessel wiederverwendet, keine zweite Formel. Groesser ist besser. Wer seinen
  // Abschnitt noch nicht gelaufen hat, hat keine Leistung (null): erst der Aktive, dann die
  // Wartenden nach Bein — vorlaeufig, wie die Streckensortierung der anderen Bahnen.
  function bahnLeistung(u){ return u.etappenZeit==null?null:-(u.etappenZeit)+u.wechselKonto; }
  // LAUFENDER ETAPPEN-RANG WAEHREND DES RENNENS (Chris, 22.09.: "bei der staffel am besten
  // noch die ranks anzeigen fuer alle die schon gelaufen sind"). Bis hierher stand der Rang
  // eines Laeufers NUR im Endstand-Overlay (renderEndstandBahn, Spalte "Rang") — waehrend
  // des Rennens zeigte die Wertungstabelle fuer einen fertigen Laeufer bloss "uebergeben"
  // und die Kaderkachel seinen (fuer ihn bedeutungslosen) Streckenanteil. Wer von den
  // schon gelaufenen Etappen die schnellste war, sah man erst nach zweieinhalb Minuten.
  //
  // Der Rang ist der Index in bahnRangliste().reihe — DIESELBE Sortierung nach
  // bahnLeistung(), die auch das Endstand-Overlay und MOTOREN.staffel.wert() lesen. Weil
  // bahnRangliste alle Laeufer MIT Leistung vor alle ohne stellt, ist der Index eines
  // gelaufenen Laeufers zugleich sein Rang unter allen bisher gelaufenen beider Seiten;
  // `von` sagt, wie viele das gerade sind (waechst mit jeder Uebergabe, am Ende zwoelf).
  // Der Rang eines Gelaufenen aendert sich nur noch, wenn ein WEITERER fertig wird und sich
  // vor ihn schiebt — seine eigene Leistung ist mit der Uebergabe abgeschlossen (beide
  // Wechsel, an denen er beteiligt ist, sind dann verbucht, s. wechselKonto in stepSpurt).
  // Reine Anzeige, einmal je Render aufgerufen (Map statt zwoelf Einzelsuchen): liest
  // nur, schreibt nichts, aendert weder Sortierung noch Punkte — rho bleibt identisch
  // (nachgemessen, s. PR-Beschreibung).
  function staffelEtappenRaenge(){
    const raenge=new Map(); let von=0;
    if(!BA().staffel)return {raenge,von};
    bahnRangliste().reihe.forEach((u,i)=>{ if(bahnLeistung(u)!=null){raenge.set(u.id,i+1); von++;} });
    return {raenge,von};
  }
  // EIGENE LAUFZEIT statt Zieluhrzeit (Zeitfahren, K5-Umsetzung 07.09., Recherche
  // Abschnitt 4.2). `u.fertig` ist die absolute Rennuhr-Zeit; mit gestaffeltem Start
  // (`u.startT`) misst sie nicht mehr die Leistung, sondern auch, wann jemand losfuhr.
  // Fuer jede Bahn ausser Zeitfahren bleibt `u.startT` bei 0 (die Staffel setzt es
  // waehrend des Rennens pro Bein um, misst sich aber ueber `bahnLeistung`/`etappenZeit`,
  // nicht hierueber) — deshalb ist dieser Wechsel fuer Spurt/Climbing/Takeshi
  // bit-identisch: `bahnZeit(u) === u.fertig` dort in jedem Fall.
  function bahnZeit(u){
    if(u.fertig==null)return null;
    // ZEITFAHREN-RUNDFAHRT (61-12): die Zeiten der abgeschlossenen Etappen kommen dazu (Gesamtzeit); ohne Rundfahrt 0 und der Wert bleibt exakt der alte.
    const rf=zfRfVorherVon(u);
    const eig=zfRfGleichAn()?zfRfGleichZeit(u):u.fertig-(u.startT||0);   // R5: Team-Modus, Feld-Etappe: im Feld zusammen ins Ziel = gleiche Zeit (61-12)
    return (rf?eig+rf:eig)+zfSchiriZuschlag(u);   // SCHIRI (61-14): Zeitstrafe als Zuschlag, Platzverweis als grosser Zuschlag; ohne Schiri exakt +0
  }
