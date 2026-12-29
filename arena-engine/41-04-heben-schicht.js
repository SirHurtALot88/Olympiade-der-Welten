  // =====================================================================================
  // SANDSACK WEG C PARALLEL — STUFE 3: SICHTBARKEIT DER FLAG-10-SCHICHT (06.10., docs/design/
  // gewichtheben-sandsack-wegc-parallel-stufe3-sichtbarkeit-06-10.md). Das Bild der freien
  // Stationswahl (BUEHNE_FLAGS.gewichthebenSandsack=10) im ECHTEN Spiel: sechs gegen sechs,
  // alle gleichzeitig, drei Stationen, 150-s-Schicht. Gebaut NUR von build() (Live-Pfad) aus
  // SANDSACK_PAR_FILM, nie von MOTOREN[bd].bau() — die Messung sieht die Szene nie.
  //
  // REINE ANZEIGE (Klasse A): kein rr(), kein Schreiben in u.summe/u.last*/u.par*/SANDSACK_WEGC,
  // nur Lesen des Films und viz-Felder (vizAniPhase/vizPuste). Der Film ist KEINE Heuristik:
  // sandsackFreiLauf() hat jeden Abschnitt jedes Traegers mit Zeit, Ort, Last und Erschoepfung
  // protokolliert (Pause, Aufheben, Tragen, Wuchten, Gehen, Ablegen, Rast, Warten, Direkt-
  // uebergabe, Stationswechsel). Die Szene spielt genau das 1:1 ab (Simulationssekunde =
  // Zuschausekunde). Rekonstruiert ist nur, WO innerhalb einer Teilstrecke der Rutscher passiert
  // (bei 45 % des Wegs, wie in Stufe 3 der Laeufe) — Beginn, Ende und Zeitverlust sind exakt.
  //
  // DARSTELLUNG ZWOELF GLEICHZEITIGER TRAEGER: eine gerade Bahn je Station und Team (Stapel bei
  // 0 / 8 / 16 m, Silo bei 24 m), die drei Stationen als drei REIHEN untereinander, die beiden
  // Teams gespiegelt (Heim laeuft nach rechts, Gast nach links, beide Silos in der Mitte). Damit
  // steht jede Station in einer eigenen Bildzone, und die Geometrie bleibt woertlich die der
  // Mechanik (der Stapel von Station 2 liegt genau ueber der Ablage von Station 1). KAMERA:
  // eine Fokus-Reihe (Regie mit Vorschau auf den Film: Rutscher > Pause/Wechsel > Direkt-
  // uebergabe; ohne Ereignis ein langsamer Rundgang), die groesser und heller gezeigt wird; die
  // anderen beiden bleiben sichtbar, nur kleiner.
  //
  // WERTUNG: angezeigt wird SILO-KG (CHRIS' ENTSCHEIDUNG, Task #74 — Silo-kg statt Arbeitswert,
  // Default seitdem freiWertung:0). Arbeitswert bleibt als Diagnosewert daneben sichtbar
  // (Doku freie Stationswahl, Abschnitt 3 und 10.1 beschreiben die offene Frage von vor der
  // Entscheidung).
  // =====================================================================================
  // DIE SCHICHT (29.11.): Spieldauer-Zielband (Chris 29.11.: mindestens 3 Minuten, etwa 3 bis 5) -- Auftakt 3 -> 6 s, Aufstellung 3,5 -> 12 s
  // (die Startaufstellung nach Kraft steht lesbar da), Schluss 5 -> 12,5 s (Endstand); die Schicht selbst (150 s) und damit jede Messzahl bleiben.
  const SSP_AUFTAKT=6.0, SSP_AUFSTELLUNG=12.0, SSP_SCHLUSS=12.5;
  const SSP_FOKUS_HALTEN=3.0, SSP_FOKUS_VORSCHAU=2.0, SSP_FOKUS_RUNDGANG=9.0, SSP_FOKUS_BLENDE=0.6;
  // Reihenbereich: oben liegt die HTML-Spielstandleiste ueber der Leinwand (Paket-2-Fund:
  // H*0.08/0.14 war dort unleserlich), unten das Band mit Uhr, Silo-kg und Belegung.
  const SSP_REIHE_Y0=104, SSP_REIHE_Y1=412;
  const SSP_RAND=58, SSP_SILO_ABSTAND=50, SSP_SILO_B=30;
  const SSP_KG_SKALA=6500; // Silo-Fuellstand: kg je Turm (gemessen ~4800 je Seite, Doku 0)
  const SSP_REIHE_FARBE=["#2f2a20","#2a2620","#23252b"];
  const SSP_WAHL_TEXT={normal:"ABLAGE", durch:"DURCH!", erzwungen:"DURCH", direkt:"DIREKT"};
  const sspZeit=(s)=>{ const v=Math.max(0,s); const m=Math.floor(v/60), r=Math.floor(v-60*m);
    return m+":"+(r<10?"0":"")+r; };
  const sspName=(u)=>((u&&u.n)||"").split(" ")[0]||"Jemand";
  const sspTeam=(side)=>(VEREIN[side]&&VEREIN[side].name)||(side===0?"Heim":"Gast");
  const sspFarbe=(side)=>(side===0?css("--home"):css("--away"))||(side===0?"#8ab4f8":"#f28b82");
  const sspGlatt=(k)=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };

  // GEOMETRIE: Meter g auf der gemeinsamen Bahn (0 = Stapel Station 1, Dmax = Silo) -> x.
  function sspGeo(){
    const F=SANDSACK_PAR_FILM; const Dmax=F?Math.max(...F.stationen.map(s=>s.d)):24;
    const xSilo=W/2-SSP_SILO_ABSTAND, pxm=(xSilo-SSP_RAND)/Dmax;
    return {Dmax, pxm, xSilo};
  }
  const sspX=(geo,side,g)=>side===0?SSP_RAND+g*geo.pxm:W-SSP_RAND-g*geo.pxm;
  // Meter auf der gemeinsamen Bahn aus Station s und Position x (Meter ab dem eigenen Stapel).
  const sspGVon=(sz,s,x)=>sz.Dmax-sz.stationen[s].d+x;

  // ZEIT IN DER SCHICHT (tau): -1 vor der Hupe, sonst 0..T.
  function sspTau(sz){
    if(!sz)return -1;
    if(sz.t<sz.laufVon)return -1;
    return Math.min(sz.T,sz.t-sz.laufVon);
  }
  function sspAbschnitt(sz){
    if(sz.t<SSP_AUFTAKT)return "auftakt";
    if(sz.t<sz.laufVon)return "aufstellung";
    if(sz.t<sz.schlussVon)return "schicht";
    return "schluss";
  }

  // RUTSCHER-ZEITPUNKT einer Teilstrecke: der Zeitverlust steht im Film, der Ort ist wie in der
  // Laeufe-Szene auf 45 % des Wegs gesetzt (Bewegung mit gleichmaessigem Tempo). Laeuft die
  // Teilstrecke ueber die Schlusshupe, rutscht der Sack spaetestens 0,5 s vor der Hupe — die
  // Mechanik zaehlt den Rutscher (gewuerfelt beim Losgehen), also soll man ihn auch sehen.
  function sspRutschAnteil(r,T){
    const m=Math.max(1e-6,(r.t1-r.t0)-(r.rutZeit||0));
    if(T!=null&&r.t0+0.45*m>T-0.5)return Math.max(0,Math.min(0.45,(T-0.5-r.t0)/m));
    return 0.45;
  }
  function sspRutschVon(r,T){ const m=Math.max(1e-6,(r.t1-r.t0)-(r.rutZeit||0)); return r.t0+sspRutschAnteil(r,T)*m; }

  // STUFE DER TRAGE-POSE je Station (Auftrag Punkt 2): Station 1 bleibt bei den leichten Stufen
  // (1, gedoppelt 2), Station 2 bei den mittleren (3/4), Station 3 bei den schweren (5/6). Die
  // obere Stufe der Station waehlt die RELATIVE Last kg/K (K = Traglast des Spielers): wer an
  // seiner Grenze traegt, kaempft sichtbar mehr als ein Kraftpaket mit demselben Sack.
  function sspStufe(s,kg,u){
    const K=sandsackKetteKap(u).K, r=kg/Math.max(1,K);
    if(s===0)return kg>=60?1:0;
    if(s===1)return r>=0.75?3:2;
    return r>=0.95?5:4;
  }

  // HOEHEPUNKTE aus dem Film (fuer Regie, Ticker und Etiketten): Rutscher, Zwangspause,
  // Stationswechsel, Direktuebergabe, Durchpowern (frei/erzwungen), Ablage.
  function sspHoehepunkte(sz){
    const L=[];
    sz.seiten.forEach(S=>{
      S.traeger.forEach(tr=>tr.spur.forEach(r=>{
        if(r.t0>sz.T)return;
        if(r.typ==="trag"&&r.rut){ const ts=sspRutschVon(r,sz.T);
          if(ts<=sz.T)L.push({t:ts, side:S.side, i:tr.i, s:r.s, typ:"rutscher", prio:4, kg:r.kg, dauer:r.rutZeit}); }
        else if(r.typ==="pause")L.push({t:r.t0, side:S.side, i:tr.i, s:r.s, typ:"pause", prio:3, kg:r.kg, dauer:r.t1-r.t0});
        else if(r.typ==="verletzt")L.push({t:r.t0, side:S.side, i:tr.i, s:r.s, typ:"verletzt", prio:6, kg:r.kg, raus:r.raus, x:r.x0, dauer:Math.min(SANDSACK_VM_HALT,r.t1-r.t0)});
        else if(r.typ==="wechsel")L.push({t:r.t0, side:S.side, i:tr.i, s:r.nach, von:r.s, nach:r.nach, typ:"wechsel", prio:3, dauer:r.t1-r.t0});
        else if(r.typ==="uebergabe"&&r.rolle==="gibt")L.push({t:r.t0, side:S.side, i:tr.i, an:r.an, s:r.s, typ:"direkt", prio:2, kg:r.kg});
      }));
      (S.soz||[]).forEach(q=>{ if(q.t<=sz.T)L.push({t:q.t, side:S.side, i:q.i, an:q.an, s:q.s, w:q.w, typ:"ruf", prio:2.5, dauer:1.6}); });
      S.entsch.forEach(e=>{
        if(e.t>sz.T)return;
        if(e.wahl==="durch"||e.wahl==="erzwungen")L.push({t:e.t, side:S.side, i:e.i, s:e.s, typ:e.wahl, prio:e.wahl==="durch"?1:0.6, kg:e.kg});
        else if(e.wahl==="normal")L.push({t:e.t, side:S.side, i:e.i, s:e.s, typ:"ablage", prio:0.5, kg:e.kg, an:e.an});
      });
    });
    L.sort((a,b)=>a.t-b.t||b.prio-a.prio);
    return L;
  }

  // REGIE (Kamera-Fokus): vorab aus dem Film geplant, also eine reine Funktion der Szenenzeit
  // (Vorspulen und Bildfolge liefern dasselbe). Alle 0,1 s: Fokus mindestens SSP_FOKUS_HALTEN
  // halten; dann auf die Reihe mit dem wichtigsten Ereignis der naechsten SSP_FOKUS_VORSCHAU
  // Sekunden schneiden (Prioritaet >= 2), sonst nach SSP_FOKUS_RUNDGANG Sekunden zur naechsten
  // Reihe weiter. Ein bevorstehendes, gleich wichtiges Ereignis in der jetzigen Reihe haelt sie.
  function sspFokusPlan(sz){
    const L=sz.hoehepunkte.filter(h=>h.prio>=2);
    const unfaelle=sz.hoehepunkte.filter(h=>h.typ==="verletzt");
    const erst=L.length?L[0].s:2;
    const plan=[{t:0, row:erst, grund:null}];
    let f=erst, seit=0;
    for(let k=1;k*0.1<=sz.T+1e-9;k++){
      const t=k*0.1;
      if(t-seit<SSP_FOKUS_HALTEN)continue;
      let best=null, hier=null;
      for(const h of L){
        if(h.t<t)continue; if(h.t>t+SSP_FOKUS_VORSCHAU)break;
        if(h.s===f){ if(!hier||h.prio>hier.prio)hier=h; continue; }
        if(!best||h.prio>best.prio)best=h;
      }
      if(best&&(!hier||best.prio>hier.prio)){ f=best.s; seit=t; plan.push({t, row:f, grund:best}); }
      else if(!hier&&t-seit>=SSP_FOKUS_RUNDGANG){ f=(f+1)%3; seit=t; plan.push({t, row:f, grund:null}); }
    }
    // Verletzungen zuerst: kurz davor auf die Reihe schneiden und bis zum Aufstehen halten.
    let sicher=plan;
    for(const u of unfaelle){
      const von=Math.max(0,u.t-0.3), bis=u.t+SANDSACK_VM_HALT;
      let davor=erst; for(const q of sicher)if(q.t<=bis)davor=q.row;
      sicher=sicher.filter(q=>q.t<von||q.t>bis);
      sicher.push({t:von, row:u.s, grund:u});
      if(davor!==u.s)sicher.push({t:bis+0.05, row:davor, grund:null});
      sicher.sort((p,q)=>p.t-q.t);
    }
    return sicher;
  }
  // Gewicht je Reihe (0..1) zur Schichtzeit tau; vor und nach der Schicht alle 0 (gleich gross).
  function sspFokusGewichte(sz){
    const w=[0,0,0];
    const ab=sz?sspAbschnitt(sz):null;
    if(!sz||(ab!=="schicht"&&ab!=="schluss"))return {w, row:-1, grund:null};
    const tau=ab==="schluss"?sz.T:sspTau(sz), P=sz.fokus;
    let k=0; while(k+1<P.length&&P[k+1].t<=tau)k++;
    const b=sspGlatt((tau-P[k].t)/SSP_FOKUS_BLENDE);
    w[P[k].row]+=k===0?1:b;
    if(k>0)w[P[k-1].row]+=1-b;
    // KEIN RUCK (29.11., Sichtpruefung: bis 35 px in einem Bild bei der Schlusshupe): beim Schichtbeginn ein-, nach der Hupe
    // ausblenden statt von jetzt auf gleich zwischen gleich grossen Reihen und der Fokus-Reihe zu springen.
    const an=ab==="schluss"?1-sspGlatt((sz.t-sz.schlussVon)/SSP_FOKUS_BLENDE):sspGlatt((sz.t-sz.laufVon)/SSP_FOKUS_BLENDE);
    for(let i=0;i<3;i++)w[i]*=an;
    return {w, row:P[k].row, grund:P[k].grund, seit:P[k].t};
  }
  // REIHEN-LAYOUT aus den Fokus-Gewichten: Hoehe, Fusslinie, Figurenmassstab.
  function sspReihen(sz){
    const {w}=sspFokusGewichte(sz);
    const extra=0.8, summe=3+extra*(w[0]+w[1]+w[2]), Hb=SSP_REIHE_Y1-SSP_REIHE_Y0;
    let y=SSP_REIHE_Y0;
    return [0,1,2].map(s=>{ const h=Hb*(1+extra*w[s])/summe;
      const r={s, top:y, h, fuss:y+h*0.84, sk:0.84+0.30*w[s], w:w[s]}; y+=h; return r; });
  }

  // SZENE BAUEN (aus build(), nur wenn baueSandsackParallelFrei() einen Film hinterlassen hat).
  function sandsackParSzeneBauen(){
    const F=SANDSACK_PAR_FILM; if(!F)return null;
    const T=F.T, Dmax=Math.max(...F.stationen.map(s=>s.d));
    const laufVon=SSP_AUFTAKT+SSP_AUFSTELLUNG, schlussVon=laufVon+T, gesamt=schlussVon+SSP_SCHLUSS;
    const seiten=F.seiten.map(S=>{
      const traeger=S.traeger.map((tr,i)=>{
        const u=TEILNEHMER.find(x=>x.side===S.side&&x.n===tr.u.n)||tr.u;
        const spur=(S.spuren[i]||[]).slice().sort((a,b)=>a.t0-b.t0||a.t1-b.t1);
        return {i, u, side:S.side, start:tr.start, aw:tr.aw, schwelle:tr.schwelle||50, spur, idx:0};
      });
      // BEITRAG je Spieler (Boxscore, Auftrag Punkt 6): jeder bis zur Hupe abgelieferte Sack
      // verteilt sein Gewicht (Silo-kg, Chris' Entscheidung Task #74) nach GETRAGENEN METERN auf
      // alle, die ihn getragen haben (Ablage und Direktuebergabe teilen einen Sack), gutgeschrieben
      // im Moment der Ablieferung. Die Summe je Team ist genau das Silo-kg der Mannschaftswertung.
      // `aw` (Arbeitswert) bleibt daneben erhalten, nur als Diagnosewert (s. sandsackFreiMass()).
      // (29.11.) dieselbe Rechnung wie die Buchung: sspGutschriftAus() (Wertung im einen Mass, ghSchichtStand()).
      const gutschrift=sspGutschriftAus(S.spuren,T,F.sekJeKg);
      return {side:S.side, traeger, haufen:S.haufen, entsch:S.entsch, soz:S.soz||[], lieferungen:S.lieferungen,
        gutschrift, arbeitEnde:S.arbeit, kgEnde:S.kg};
    });
    const sz={t:0, gesamt, laufVon, schlussVon, T, Dmax, stationen:F.stationen, sekJeKg:F.sekJeKg,
      sieger:ghSchichtSieger(), wertung:F.wertung, fertig:false, seiten, ereignisse:[], fokus:null, hoehepunkte:null};
    sz.hoehepunkte=sspHoehepunkte(sz);
    sz.fokus=sspFokusPlan(sz);
    sspEreignisseBauen(sz);
    SANDSACK_PAR_SZENE=sz;
    return sz;
  }

  // TICKER UND TON. Jede Zeile steht mit Szenenzeit fest und wird AM MOMENT geschrieben, an dem
  // sie im Bild passiert. Wechsel, Rutscher und Zwangspausen immer; Direktuebergabe und
  // Durchpowern sind zu haeufig fuer den Ticker (rund 120 Entscheidungen je Schicht): die erste
  // Direktuebergabe je Team immer, danach nur in der Fokus-Reihe und mit Mindestabstand.
  function sspEreignisseBauen(sz){
    const E=sz.ereignisse, add=(t,fn)=>E.push({t,fn,getan:false});
    const T0=sz.laufVon, st=sz.stationen;
    const tr=(side,i)=>sz.seiten[side].traeger[i];
    add(0.2,()=>feed(null,"Sandsack-Schicht: "+sz.seiten[0].traeger.length+" gegen "+sz.seiten[1].traeger.length+
      ", alle gleichzeitig an drei Stationen, "+Math.round(sz.T)+" Sekunden. "+(ghSchichtModus()==="solo"?"Gewertet werden Solo-Duelle (Slot gegen Slot nach Beitrag zum Silo-kg).":"Gewertet wird der Team-Score: Silo-kg."),false,undefined,"aufstellung"));
    add(SSP_AUFTAKT+0.2,()=>sz.seiten.forEach(S=>{
      const teil=[2,1,0].map(s=>"Station "+(s+1)+": "+(S.traeger.filter(x=>x.start===s).map(x=>sspName(x.u)).join(" & ")||"—"));
      feed(S.side,sspTeam(S.side)+" — "+teil.join(" · ")+".",false,undefined,"aufstellung");
    }));
    add(T0,()=>{ sfx("gewichtheben","hupe"); feed(null,"Hupe — die Schicht läuft.",false,undefined,"zwischenstand"); });
    const ersteDirekt=[false,false];
    let letzteEntschZeile=-99;
    const fokusZu=(t)=>{ let k=0; while(k+1<sz.fokus.length&&sz.fokus[k+1].t<=t)k++; return sz.fokus[k].row; };
    for(const h of sz.hoehepunkte){
      const a=tr(h.side,h.i), name=sspName(a.u), wo="Station "+(h.s+1);
      if(h.typ==="wechsel"){
        add(T0+h.t,()=>feed(h.side,name+" wechselt von Station "+(h.von+1)+" zu Station "+(h.nach+1)+".",false,undefined,"zwischenstand"));
      }else if(h.typ==="verletzt"){
        add(T0+h.t,()=>{ const vm=(buehnePlan.get(a.u)||{}).vm; if(!vm)return; momentVerletzt.add(a.u.n);
          feed(h.side,verletzungsSatz(a.u.n,null,"sturz",vm.name,h.raus),true,undefined,"verletzt",undefined,a.u.n); sfx("gewichtheben","sack_fall"); sfx("gewichtheben","raunen"); });
      }else if(h.typ==="ruf"){
        const b=tr(h.side,h.an);
        add(T0+h.t,()=>feed(h.side,sozGrund("helfen",name,sspName(b.u),h.w)+".",false,undefined,"zwischenstand",undefined,undefined,"routine"));
      }else if(h.typ==="rutscher"){
        add(T0+h.t,()=>{ feed(h.side,name+" rutscht der Sack weg — "+h.kg+" kg an "+wo+".",false,undefined,"rutscher"); sfx("gewichtheben","sack_fall"); });
      }else if(h.typ==="pause"){
        add(T0+h.t,()=>{ feed(h.side,name+" muss verschnaufen ("+wo+") — zu lange ohne Rast.",false,undefined,"pause"); sfx("gewichtheben","keuchen"); });
      }else if(h.typ==="direkt"){
        const b=tr(h.side,h.an);
        const imFokus=fokusZu(h.t)===h.s;
        if(!ersteDirekt[h.side]||(imFokus&&h.t-letzteEntschZeile>=6)){
          const erste=!ersteDirekt[h.side]; ersteDirekt[h.side]=true; letzteEntschZeile=h.t;
          add(T0+h.t,()=>{ feed(h.side,(erste?"Erste Direktübergabe: ":"")+name+" gibt "+sspName(b.u)+" den Sack direkt in die Hand ("+wo+", keine Rast).",false,undefined,"zwischenstand",undefined,undefined,"routine"); sfx("gewichtheben","uebergabe"); });
        }
      }else if(h.typ==="durch"){
        if(fokusZu(h.t)===h.s&&h.t-letzteEntschZeile>=6){
          letzteEntschZeile=h.t;
          add(T0+h.t,()=>feed(h.side,name+" powert durch bis zum Silo ("+wo+", "+h.kg+" kg) statt abzulegen.",false,undefined,"zwischenstand",undefined,undefined,"routine"));
        }
      }
    }
    for(let m=30;m<sz.T;m+=30)add(T0+m,()=>{ const st2=sspStand(), gs=ghSchichtStand(m); feed(null,"Zwischenstand nach "+sspZeit(m)+": "+(gs.modus==="solo"?"Duelle "+gs.text+", ":"")+"Silo "+
      Math.round(st2.kg[0])+" : "+Math.round(st2.kg[1])+" kg (Arbeitswert "+Math.round(st2.aw[0])+" : "+Math.round(st2.aw[1])+").",false,undefined,"zwischenstand"); });
    add(sz.schlussVon,()=>{
      sfx("gewichtheben","hupe");
      const s=sz.sieger, st2=sspStand(), gs=ghSchichtStand(Infinity);
      feed(s,"Schlusshupe — "+(s==null?"unentschieden"+(gs.modus==="solo"?" ("+gs.text+" Duelle)":""):sspTeam(s)+" gewinnt die Schicht"+(gs.modus==="solo"?" ("+gs.text+" Duelle)":""))+". Silo "+Math.round(st2.kg[0])+" : "+Math.round(st2.kg[1])+
        " kg (Arbeitswert "+Math.round(st2.aw[0])+" : "+Math.round(st2.aw[1])+").",false,undefined,"laufsieg");
      sfx("gewichtheben","laufsieg");
      if(s!=null)teamFeierAusloesen(s,"gross",null);
    });
    E.sort((a,b)=>a.t-b.t);
  }

  // ===== DIE SCHICHT: WERTUNG IM EINEN MASS (29.11., docs/design/gewichtheben-schicht-bau-29-11.md) =====
  // Eine Quelle fuer Kopf (#score, #kmitte), Banner, Endstand UND Buchung (spieleBuehneHeben): ghSchichtStand(). Team-Score = Silo-kg
  // je Seite (die abgelieferten Kilogramm); Solo-Duelle = Slot i gegen Slot i nach dem eigenen BEITRAG zum Silo-kg (jeder bis zur Hupe
  // abgelieferte Sack verteilt sein Gewicht nach getragenen Metern auf alle, die ihn getragen haben, sspGutschriftAus()), verglichen
  // auf ganze kg wie im Boxscore, Gleichstand = Remis (½ : ½, kein verdeckter Tiebreak). Die Summe der Beitraege je Seite ist das
  // Silo-kg der Seite. `u.schichtSlot` (Aufstellungs-Slot, bauBuehne) steht NUR im Schicht-Format.
  function ghSchichtModus(){
    if(GH_WM_EXPLIZIT==="team"||GH_WM_EXPLIZIT==="solo")return GH_WM_EXPLIZIT;
    return wertungsModusVon("gewichtheben")==="team"?"team":"solo";
  }
  function sspGutschriftAus(spuren,T,sekJeKg){
    const sp=spuren.map(a=>(a||[]).slice().sort((x,y)=>x.t0-y.t0||x.t1-y.t1));
    const legs=new Map();
    sp.forEach((spur,i)=>spur.forEach(r=>{ if(r.typ==="trag"&&r.sack){ const l=legs.get(r.sack)||[]; l.push({i, len:r.len}); legs.set(r.sack,l); } }));
    const gutschrift=[];
    sp.forEach((spur,i)=>spur.forEach(r=>{
      if(r.typ!=="wucht"||!(r.t1<=T)||!r.sack)return;
      const aw=r.kg*sekJeKg[r.s], kg=r.kg, l=legs.get(r.sack)||[{i, len:1}];
      const sum=l.reduce((a,x)=>a+x.len,0)||1;
      for(const x of l)gutschrift.push({t:r.t1, i:x.i, aw:aw*x.len/sum, kg:kg*x.len/sum});
    }));
    gutschrift.sort((a,b)=>a.t-b.t);
    return gutschrift;
  }
  let GH_GUTSCHRIFT_CACHE=null;
  function ghSchichtGutschrift(F){
    if(GH_GUTSCHRIFT_CACHE&&GH_GUTSCHRIFT_CACHE.F===F)return GH_GUTSCHRIFT_CACHE.G;
    const G=F.seiten.map(S=>sspGutschriftAus(S.spuren,F.T,F.sekJeKg));
    GH_GUTSCHRIFT_CACHE={F,G}; return G;
  }
  // tau: Schichtzeit (Sekunden); ab F.T der Endstand. Gibt null ohne Schicht.
  function ghSchichtStand(tau){
    const F=SANDSACK_PAR_FILM; if(!F)return null;
    const T=F.T, ende=!(tau<T), t=ende?T:tau, modus=ghSchichtModus();
    const G=ghSchichtGutschrift(F);
    const jeTraeger=(side)=>{ const o=F.seiten[side].traeger.map(()=>0); for(const g of G[side])if(g.t<=t+1e-9)o[g.i]+=g.kg; return o; };
    if(modus==="solo"){
      const k=[0,1].map(jeTraeger);
      const jeSlot=(side)=>{ const m=new Map(); F.seiten[side].traeger.forEach((tr,i)=>{ const sl=tr.u&&tr.u.schichtSlot; if(sl!=null)m.set(sl,Math.round(k[side][i])); }); return m; };
      const A=jeSlot(0), B=jeSlot(1); let a=0, b=0; const paare=[];
      for(const sl of [...A.keys()].sort((x,y)=>x-y)){
        if(!B.has(sl))continue;
        const va=A.get(sl), vb=B.get(sl);
        if(!ende&&va===0&&vb===0)continue;
        const r=va>vb?1:va<vb?0:0.5; a+=r; b+=1-r; paare.push([sl,va,vb,r]);
      }
      return {modus, a, b, text:fmtBrettpunkte(a)+" : "+fmtBrettpunkte(b), einheit:null, paare, kg:[0,1].map(sd=>Math.round(k[sd].reduce((x,y)=>x+y,0)))};
    }
    const kg=[0,1].map(side=>Math.round(ende?F.seiten[side].kg:F.seiten[side].lieferungen.filter(l=>l.t<=t+1e-9).reduce((x,l)=>x+l.kg,0)));
    return {modus, a:kg[0], b:kg[1], text:kg[0]+" : "+kg[1], einheit:"kg", kg};
  }
  // Sieger der Schicht im gewaehlten Mass (null = Remis).
  function ghSchichtSieger(){ const st=ghSchichtStand(Infinity); return !st||st.a===st.b?null:(st.a>st.b?0:1); }
  function ghWertungWort(){ return ghSchichtModus()==="solo"?"Solo-Duelle":"Silo-kg · Team-Score"; }

  // STAND IM BILD: Arbeitswert, Silo-kg und Saecke je Seite bis zur gezeigten Schichtzeit (dieselben
  // Lieferungen, dieselbe Reihenfolge, dieselbe Rechnung wie die Mannschaftswertung).
  function sspStand(){
    const sz=SANDSACK_PAR_SZENE; if(!sz)return {aw:[0,0], kg:[0,0], saecke:[0,0]};
    const tau=done?sz.T:sspTau(sz);
    const aw=[0,0], kg=[0,0], saecke=[0,0];
    sz.seiten.forEach(S=>{
      const ls=S.lieferungen.filter(l=>l.t<=tau);
      aw[S.side]=ls.reduce((a,l)=>a+l.kg*sz.sekJeKg[l.s],0);
      kg[S.side]=ls.reduce((a,l)=>a+l.kg,0);
      saecke[S.side]=ls.reduce((a,l)=>a+l.saecke,0);
    });
    return {aw, kg, saecke};
  }
  // WAS EIN SPIELER BIS JETZT IM BILD GETAN HAT (Boxscore live). Nach `done` stehen genau die
  // Werte der Mechanik da (u.lastSaecke/u.lastPausen/u.lastRutscher/u.parEntsch/u.parFrei).
  function sspTraegerVon(u){
    const sz=SANDSACK_PAR_SZENE; if(!sz||!u)return null;
    const S=sz.seiten[u.side]; return S?S.traeger.find(x=>x.u===u)||null:null;
  }
  // `nurFilm` (nur QA-Sonde): auch nach `done` die aus dem Film gezaehlten Werte.
  function sspSichtbar(u,nurFilm){
    const sz=SANDSACK_PAR_SZENE, tr=sspTraegerVon(u);
    const leer={saecke:0,pausen:0,rutscher:0,wechsel:0,entsch:{normal:0,durch:0,direkt:0,erzwungen:0},beitrag:0,beitragAw:0,stationen:[],gezeigt:false};
    if(!sz||!tr)return leer;
    const tau=done?sz.T:sspTau(sz);
    const T=sz.T, sp=tr.spur;
    const stationen=[tr.start];
    let saecke=0, pausen=0, rutscher=0, wechsel=0;
    for(const r of sp){
      if(r.typ==="trag"&&r.t1<=tau&&r.t1<=T)saecke+=r.saecke*r.len/r.D;
      if(r.typ==="trag"&&r.rut&&sspRutschVon(r,T)<=tau)rutscher++;
      if(r.typ==="pause"&&r.t0<=tau)pausen++;
      if(r.typ==="wechsel"&&r.t0<=tau){ wechsel++; stationen.push(r.nach); }
    }
    const entsch={normal:0,durch:0,direkt:0,erzwungen:0};
    for(const e of sz.seiten[u.side].entsch)if(e.i===tr.i&&e.t<=tau)entsch[e.wahl]++;
    // beitrag ist Silo-kg (Chris' Entscheidung Task #74); beitragAw bleibt als Diagnosewert.
    const gutJeTr=sz.seiten[u.side].gutschrift.filter(g=>g.i===tr.i&&g.t<=tau);
    const beitrag=gutJeTr.reduce((a,g)=>a+g.kg,0), beitragAw=gutJeTr.reduce((a,g)=>a+g.aw,0);
    if(done&&!nurFilm){
      return {saecke:u.lastSaecke||0, pausen:u.lastPausen||0, rutscher:u.lastRutscher||0,
        wechsel:u.parFrei?u.parFrei.wechsel:wechsel, entsch:u.parEntsch||entsch, beitrag, beitragAw, stationen, gezeigt:true};
    }
    return {saecke, pausen, rutscher, wechsel, entsch, beitrag, beitragAw, stationen, gezeigt:tau>=0};
  }

  // ZUSTAND EINES TRAEGERS zur Schichtzeit tau, aus dem Film: Phase, Station, Ort (Meter ab dem
  // eigenen Stapel), Last, Blickrichtung (+1 zum Silo), Erschoepfung E.
  function sspZustand(sz,tr,tau){
    const sp=tr.spur;
    if(!sp.length)return {typ:"steht", s:tr.start, x:0, E:0, dir:1};
    let k=tr.idx; if(k>=sp.length||sp[k].t0>tau)k=0;
    while(k+1<sp.length&&sp[k+1].t0<=tau)k++;
    tr.idx=k;
    const r=sp[k], Evor=k>0?sp[k-1].E:0;
    if(tau<r.t0)return {typ:"steht", s:tr.start, x:0, E:0, dir:1};
    if(tau>=r.t1){
      const s=r.typ==="wechsel"?r.nach:r.s;
      return {typ:"steht", s, x:r.typ==="wechsel"?0:r.x1, E:r.E, dir:1, r};
    }
    const p=Number.isFinite(r.t1)?Math.max(0,Math.min(1,(tau-r.t0)/Math.max(1e-6,r.t1-r.t0))):0;
    const E=Evor+(r.E-Evor)*p;
    const z={typ:r.typ, s:r.s, x:r.x0, E, dir:1, r, p, kg:r.kg||0, saecke:r.saecke||0};
    switch(r.typ){
      case "pause": z.phase="pause"; z.pp=p; z.last=r.kg>0; if(!z.kg)z.kg=sz.stationen[r.s].kg; break;
      case "auf": z.phase="pause"; z.pp=0.85+0.15*p; break;
      case "ablegen": z.phase="pause"; z.pp=0.15*p; break;
      case "wucht": z.phase="hin"; z.x=r.x0; z.hub=Math.sin(p*Math.PI); break;
      case "trag": {
        const m=Math.max(1e-6,(r.t1-r.t0)-(r.rutZeit||0));
        let frac;
        if(r.rut){ const fa=sspRutschAnteil(r,sz.T), ts=r.t0+fa*m;
          if(tau<ts)frac=(tau-r.t0)/m;
          else if(tau<ts+r.rutZeit){ frac=fa; z.phase="rutscher"; z.pp=(tau-ts)/Math.max(1e-6,r.rutZeit); }
          else frac=(tau-r.t0-r.rutZeit)/m;
        } else frac=(tau-r.t0)/m;
        frac=Math.max(0,Math.min(1,frac));
        z.x=r.x0+(r.x1-r.x0)*frac; if(!z.phase)z.phase="hin"; z.laeuft=z.phase==="hin"; break;
      }
      case "geh": z.x=r.x0+(r.x1-r.x0)*p; z.dir=r.x1>=r.x0?1:-1; z.laeuft=true; break;
      case "rast": z.atmet=true; break;
      case "verletzt": z.liegt={a:Math.max(0,tau-r.t0), raus:!!r.raus, dauer:r.raus?SANDSACK_VM_HALT:r.t1-r.t0}; break;
      case "wartet": z.dir=-1; break; // schaut dem kommenden Traeger entgegen (zum Stapel)
      case "uebergabe":
        if(r.rolle==="gibt"){ if(p<0.5){ z.phase="hin"; } else { z.typ="steht"; } }
        else { if(p>=0.5){ z.phase="hin"; } else { z.dir=-1; } }
        z.uebergabe=true; break;
      case "wechsel": {
        const g0=sspGVon(sz,r.s,0), g1=sspGVon(sz,r.nach,0);
        z.wechsel={von:r.s, nach:r.nach, g0, g1, p}; z.g=g0+(g1-g0)*p; z.dir=g1>=g0?1:-1; z.laeuft=true; break;
      }
    }
    // Naehe zu einer Direktuebergabe (0,4 s davor bis 0,4 s danach): fuer den Bild-Versatz von
    // Geber und Nehmer, damit beide nicht auf demselben Pixel stehen und nichts springt.
    for(const q of [sp[k-1],r,sp[k+1]]){
      if(!q||q.typ!=="uebergabe")continue;
      const d=tau<q.t0?q.t0-tau:(tau>q.t1?tau-q.t1:0), w=Math.max(0,1-d/0.4);
      if(w>0){ z.ueb={rolle:q.rolle, w}; break; }
    }
    return z;
  }

  // SCHRITT: Szenenzeit vorwaerts, Ticker-Ereignisse. Schreibt nur in die Szene, kein rr().
  function stepSandsackParSzene(dt){
    const sz=SANDSACK_PAR_SZENE; if(!sz)return;
    sz.t=Math.min(sz.gesamt,sz.t+dt);
    for(const e of sz.ereignisse){ if(e.t>sz.t)break; if(!e.getan){ e.getan=true; try{ e.fn(); }catch(err){} } }
    if(sz.t>=sz.gesamt)sz.fertig=true;
  }

  // ---------------------------------------------------------------------------------------
  // ZEICHNEN
  function sspSprite(u,x,fussY,vor,laeuft,sk,aniPhase){
    ctx.save();
    ctx.translate(x,fussY); ctx.scale(sk,sk); ctx.translate(-x,-fussY);
    zeichneSprite(ctx,{...u,vx:vor,vy:0,lunge:0,down:false,hop:0,vizOhneSchild:true,vizWaffe:null,
      vizAniPhase:laeuft?aniPhase:SANDSACK_TP_RUHEBILD},x,fussY-19);
    ctx.restore();
    const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
    return {x, y:fussY-(19+46*Z-HEBEN_KOERPER_STD.oben*Z)*sk};
  }
  function sspPose(u,x,fussY,sk,o){
    ctx.save();
    ctx.translate(x,fussY); ctx.scale(sk,sk); ctx.translate(-x,-fussY);
    const k=zeichneSandsackTragePose(ctx,u,x,fussY,o);
    ctx.restore();
    return {x:x+(k.x-x)*sk, y:fussY+(k.y-fussY)*sk};
  }
  function sspStapel(x,fussY,stufe,sk,dir){
    for(let i=0;i<4;i++){
      const ix=i<3?(i-1)*stufe.w*0.55*sk:0, iy=i<3?0:-stufe.h*0.7*sk;
      sandsackVizZeichneSack(x+ix,fussY-stufe.h*0.45*sk+iy,0.7*sk,stufe,undefined,i>0,{richtung:i%2?-dir:dir});
    }
  }
  function sspEtikett(x,y,text,farbe,sk,alpha){
    ctx.save(); ctx.globalAlpha=alpha;
    ctx.font="700 "+Math.round(8+3*sk)+"px Georgia,'Times New Roman',serif";
    const w=ctx.measureText(text).width+8, h=Math.round(11+3*sk);
    ctx.fillStyle="rgba(10,11,14,.82)"; ctx.fillRect(x-w/2,y-h,w,h);
    ctx.strokeStyle=farbe; ctx.lineWidth=1; ctx.strokeRect(x-w/2+0.5,y-h+0.5,w-1,h-1);
    ctx.fillStyle=farbe; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y-h/2+0.5);
    ctx.restore();
  }

  function zeichneSandsackParBuehne(art){
    const sz=SANDSACK_PAR_SZENE; if(!sz)return;
    if(!hebenPublikumAn){ tonLoopStart("gewichtheben"); hebenPublikumAn=true; }
    const geo=sspGeo(), abschnitt=sspAbschnitt(sz), tau=sspTau(sz), tauB=Math.max(0,tau);
    const reihen=sspReihen(sz), fokus=sspFokusGewichte(sz);
    const st=sz.stationen;
    // HINTERGRUND: die Hofhalle, dunkel, Licht von oben (wie die Laeufe-Szene).
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#1a1d25"); g.addColorStop(0.55,"#11141a"); g.addColorStop(1,"#0a0b0e");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    // REIHEN (eine je Station), Fokus-Reihe heller und mit Spot.
    reihen.forEach(R=>{
      ctx.fillStyle=SSP_REIHE_FARBE[R.s]; ctx.globalAlpha=0.55+0.35*R.w; ctx.fillRect(0,R.top+1,W,R.h-2); ctx.globalAlpha=1;
      if(R.w>0.02){
        const sp=ctx.createLinearGradient(0,R.top,0,R.top+R.h);
        sp.addColorStop(0,"rgba(255,226,170,0)"); sp.addColorStop(0.75,"rgba(255,226,170,"+(0.10*R.w).toFixed(3)+")"); sp.addColorStop(1,"rgba(255,226,170,0)");
        ctx.fillStyle=sp; ctx.fillRect(0,R.top,W,R.h);
        ctx.fillStyle="rgba(214,172,54,"+(0.9*R.w).toFixed(3)+")"; ctx.fillRect(0,R.top+2,3,R.h-4); ctx.fillRect(W-3,R.top+2,3,R.h-4);
      }
      const S_=st[R.s];
      // Stationsname links/rechts aussen, je Team die eigene Bahn.
      ctx.textBaseline="middle";
      ctx.font="700 "+Math.round(9+2*R.w)+"px Georgia,'Times New Roman',serif";
      ctx.fillStyle=R.w>0.5?"#d6ac36":"rgba(220,226,236,.75)";
      ctx.textAlign="left"; ctx.fillText("S"+(R.s+1),6,R.top+11);
      ctx.textAlign="right"; ctx.fillText("S"+(R.s+1),W-6,R.top+11);
      [0,1].forEach(side=>{
        const xSt=sspX(geo,side,sspGVon(sz,R.s,0)), xSi=sspX(geo,side,geo.Dmax), dir=side===0?1:-1;
        // Bahn: Boden in Teamfarbe, von Stapel bis Silo.
        ctx.save(); ctx.strokeStyle=sspFarbe(side); ctx.globalAlpha=0.35+0.25*R.w; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(xSt-dir*14,R.fuss+1); ctx.lineTo(xSi,R.fuss+1); ctx.stroke(); ctx.restore();
        // Ablage (Station 1/2: an der naechsten Station) bzw. Rampenfuss (Station 3).
        const xA=sspX(geo,side,sspGVon(sz,R.s,S_.marke));
        ctx.fillStyle="rgba(120,96,58,.85)"; ctx.fillRect(xA-9,R.fuss-1,18,3);
        if(R.s===2){
          // RAMPE: die letzten Meter zum Silo steigen an.
          ctx.fillStyle="#3a3f4c";
          ctx.beginPath(); ctx.moveTo(xA,R.fuss+2); ctx.lineTo(xSi,R.fuss-8*R.sk); ctx.lineTo(xSi,R.fuss+2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle="rgba(214,172,54,.6)"; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(xA,R.fuss+1); ctx.lineTo(xSi,R.fuss-8*R.sk); ctx.stroke();
        }
        // Stapel (Saecke dieser Station; die Schicht ist zeitbegrenzt, der Stapel leert sich nicht).
        sspStapel(xSt-dir*7*R.sk,R.fuss,SANDSACK_VIZ_STUFEN[[0,2,4][R.s]],R.sk,dir);
        // Beschriftung ueber dem Stapel.
        ctx.font="400 "+Math.round(8+R.w*1.5)+"px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(200,206,218,"+(0.55+0.4*R.w).toFixed(2)+")";
        ctx.textAlign=side===0?"left":"right";
        ctx.fillText(S_.fable+" · "+S_.kg+" kg · "+S_.d+" m",xSt-dir*16,R.top+11);
        ctx.font="400 8px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(200,206,218,.45)"; ctx.textAlign="center";
        if(R.w>0.4)ctx.fillText(R.s===2?"Rampenfuß":"Ablage",xA,R.fuss+10);
      });
    });

    // SILOS: ein Turm je Team in der Mitte, Einlauf je Reihe; Fuellstand = Silo-kg im Bild.
    const stand=sspStand();
    [0,1].forEach(side=>{
      const x0=side===0?geo.xSilo:W-geo.xSilo-SSP_SILO_B, top=SSP_REIHE_Y0+4, bot=SSP_REIHE_Y1-2;
      ctx.fillStyle="#3a3f4c"; ctx.fillRect(x0,top,SSP_SILO_B,bot-top);
      ctx.fillStyle="#0c0d10"; ctx.fillRect(x0+3,top+3,SSP_SILO_B-6,bot-top-6);
      const f=Math.max(0,Math.min(1,stand.kg[side]/SSP_KG_SKALA)), fh=(bot-top-6)*f;
      ctx.fillStyle=sspFarbe(side); ctx.globalAlpha=0.85; ctx.fillRect(x0+3,bot-3-fh,SSP_SILO_B-6,fh); ctx.globalAlpha=1;
      ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.lineWidth=1;
      for(let y=bot-3-30;y>top;y-=30){ ctx.beginPath(); ctx.moveTo(x0+3,y); ctx.lineTo(x0+SSP_SILO_B-3,y); ctx.stroke(); }
      reihen.forEach(R=>{ ctx.fillStyle="#555b68"; ctx.fillRect(side===0?x0-4:x0+SSP_SILO_B,R.fuss-12*R.sk,4,10*R.sk); });
      ctx.save(); ctx.translate(x0+SSP_SILO_B/2,(top+bot)/2); ctx.rotate(-Math.PI/2);
      ctx.font="700 9px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(233,237,245,.55)"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText("SILO · "+Math.round(stand.kg[side])+" kg",0,0); ctx.restore();
    });

    // ABGELEGTE SAECKE an Ablage/Rampenfuss (der naechste Traeger hebt sie dort auf).
    sz.seiten.forEach(S=>{
      for(const h of S.haufen){
        if(!(tauB>=h.t0&&tauB<h.t1)||tau<0)continue;
        const R=reihen[h.s], dir=S.side===0?1:-1;
        const x=sspX(geo,S.side,sspGVon(sz,h.s,h.x))+dir*9*R.sk;
        const stufe=SANDSACK_VIZ_STUFEN[[0,2,4][h.s]+(h.saecke>1?1:0)];
        sandsackVizZeichneSack(x,R.fuss-stufe.h*0.45*R.sk,0.85*R.sk,stufe,undefined,false,{richtung:dir});
      }
    });

    // FIGUREN: alle Traeger beider Teams, hinten (kleinerer Versatz) zuerst.
    const figuren=[];
    sz.seiten.forEach(S=>{
      const dirTeam=S.side===0?1:-1;
      S.traeger.forEach(tr=>{
        const u=tr.u;
        let z;
        if(abschnitt==="auftakt"||abschnitt==="aufstellung"){
          // AUFSTELLUNG: von aussen an die Startstation.
          const p=abschnitt==="auftakt"?0:sspGlatt((sz.t-SSP_AUFTAKT)/SSP_AUFSTELLUNG);
          const gZiel=sspGVon(sz,tr.start,0)-0.6, g0=-2.2;
          z={typ:"steht", s:tr.start, g:g0+(gZiel-g0)*p, E:0, dir:1, laeuft:p>0&&p<1};
        } else z=sspZustand(sz,tr,abschnitt==="schluss"?sz.T:tauB);
        if(abschnitt==="schluss"){ z.laeuft=false; }
        const s=z.wechsel?z.wechsel.von:z.s;
        const gM=z.g!=null?z.g:sspGVon(sz,s,z.x);
        let fuss, sk;
        if(z.wechsel){
          const A=reihen[z.wechsel.von], B=reihen[z.wechsel.nach], k=sspGlatt(z.wechsel.p);
          fuss=A.fuss+(B.fuss-A.fuss)*k; sk=A.sk+(B.sk-A.sk)*k;
        } else { fuss=reihen[s].fuss; sk=reihen[s].sk; }
        // eigene Spur je Traeger innerhalb der Reihe (leichter Hoehenversatz nach Platz).
        const platz=tr.i%3;
        fuss-=platz*4*sk;
        let x=sspX(geo,S.side,gM);
        // KEIN STAPELN (29.11., Sichtpruefung): die Mitspieler derselben Startstation stehen am selben Stapel -- ohne seitlichen
        // Versatz lagen zwei Figuren auf demselben Pixel. Fester Versatz je Traeger nach Rang in der Startgruppe (aendert sich nie, also
        // kein Sprung); die Mechanik und der Film bleiben unberuehrt.
        { const grp=S.traeger.filter(q=>q.start===tr.start), rg=grp.indexOf(tr); x+=(rg-(grp.length-1)/2)*24*sk; fuss-=(rg%2)*5*sk; }
        // DIREKTUEBERGABE: beide stehen am selben Meter. Im Bild steht der Geber einen halben
        // Schritt hinter, der Nehmer einen halben Schritt vor dem Uebergabeort, einander
        // zugewandt, bis der Sack die Hand gewechselt hat — die Hand-zu-Hand-Geste.
        if(z.ueb)x+=(z.ueb.rolle==="gibt"?-1:1)*dirTeam*9*sk*z.ueb.w;
        if(z.uebergabe&&z.r){ const gibt=z.r.rolle==="gibt";
          if(!gibt&&!z.phase)z.dir=-1; if(gibt&&!z.phase)z.dir=1; }
        figuren.push({tr, u, z, x, fuss, sk, side:S.side, dir:z.dir*dirTeam, gM, platz, reihe:s});
      });
    });
    figuren.sort((a,b)=>a.fuss-b.fuss);
    const etiketten=[];
    for(const f of figuren){
      const {u,z,tr}=f;
      const puste=Math.max(0,Math.min(1,1-(z.E||0)/Math.max(1,tr.schwelle)));
      u.vizPuste=puste;
      // Schrittbild aus dem zurueckgelegten Weg (deterministisch, Vorspulen-fest): ein Gehzyklus
      // je 1,4 m, beladen kuerzere Schritte.
      const ani=(((f.gM/(z.phase==="hin"?1.1:1.4))%1)+1)%1;
      u.vizAniPhase=ani;
      // DURCHPOWERN (Auftrag Punkt 3): kurze Beschleunigung nach der Entscheidung — Vorlage
      // und Tempostriche, 0,9 s lang.
      const ent=abschnitt==="schicht"?sz.seiten[f.side].entsch.find(e=>e.i===tr.i&&tauB>=e.t&&tauB<e.t+0.9&&(e.wahl==="durch"||e.wahl==="erzwungen")):null;
      let kopf;
      if(z.phase){
        const stufeIdx=sspStufe(z.s,z.kg,u);
        ctx.save();
        if(ent){ const k=1-(tauB-ent.t)/0.9; ctx.translate(f.x,f.fuss); ctx.rotate(f.dir*0.10*k); ctx.translate(-f.x,-f.fuss); }
        kopf=sspPose(u,f.x,f.fuss-(z.hub||0)*2*f.sk,f.sk,{vor:f.dir,stufeIdx,puste,phase:z.phase,pp:z.pp||0,t:sz.t});
        ctx.restore();
        if(ent){
          const k=1-(tauB-ent.t)/0.9;
          ctx.save(); ctx.strokeStyle="rgba(214,172,54,"+(0.8*k).toFixed(3)+")"; ctx.lineWidth=1.5;
          for(let j=0;j<3;j++){ const yy=f.fuss-(14+j*9)*f.sk, x1=f.x-f.dir*(12+j*3)*f.sk;
            ctx.beginPath(); ctx.moveTo(x1,yy); ctx.lineTo(x1-f.dir*(14+6*k)*f.sk,yy); ctx.stroke(); }
          ctx.restore();
        }
        if(z.saecke>1&&z.phase==="hin")etiketten.push({x:kopf.x+f.dir*12*f.sk,y:kopf.y+8*f.sk,text:"×2",farbe:"#cfd6e3",sk:f.sk*0.7,a:0.9});
      } else {
        kopf=sspSprite(u,f.x,f.fuss,f.dir,!!z.laeuft,f.sk,ani);
        if(z.atmet){ ctx.fillStyle="rgba(207,227,255,.55)"; ctx.beginPath();
          ctx.arc(kopf.x+f.dir*6*f.sk,kopf.y+10*f.sk-((sz.t*2)%1)*4,1.8*f.sk,0,Math.PI*2); ctx.fill(); }
      }
      // Puste-Ring und Name.
      if(abschnitt!=="auftakt"){
        ctx.save(); ctx.translate(kopf.x,kopf.y-8*f.sk); ctx.scale(Math.max(0.7,f.sk),Math.max(0.7,f.sk));
        sandsackVizPusteRing(0,0,puste); ctx.restore();
      }
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.font="700 "+Math.round(6+3*f.sk)+"px Georgia,'Times New Roman',serif";
      ctx.fillStyle=sspFarbe(f.side); ctx.globalAlpha=0.6+0.4*Math.min(1,f.sk);
      ctx.fillText(sspName(u),f.x,f.fuss+7+f.platz*0.5);
      ctx.globalAlpha=1;
      f.kopf=kopf;
    }

    // UEBERGABEN, WECHSELWEGE, ETIKETTEN — ueber den Figuren.
    if(abschnitt==="schicht"){
      sz.seiten.forEach(S=>{
        const dirTeam=S.side===0?1:-1;
        S.traeger.forEach(tr=>{
          // DIREKTUEBERGABE (Auftrag Punkt 3): Hand zu Hand — der Sack wandert im Bogen vom
          // Geber zum Nehmer, dazu ein Ring am Uebergabeort (1,2 s sichtbar).
          for(const r of tr.spur){
            if(r.typ!=="uebergabe"||r.rolle!=="gibt")continue;
            if(tauB<r.t0||tauB>r.t0+1.2)continue;
            const R=reihen[r.s], x=sspX(geo,S.side,sspGVon(sz,r.s,r.x0)), k=(tauB-r.t0)/1.2;
            ctx.save(); ctx.strokeStyle="rgba(127,209,139,"+(0.9*(1-k)).toFixed(3)+")"; ctx.lineWidth=2;
            ctx.beginPath(); ctx.ellipse(x,R.fuss-2,(10+14*k)*R.sk,(4+5*k)*R.sk,0,0,Math.PI*2); ctx.stroke(); ctx.restore();
            if(tauB<r.t1+0.25){
              const q=Math.max(0,Math.min(1,(tauB-r.t0)/Math.max(0.05,r.t1-r.t0+0.25)));
              const sx=x-dirTeam*8*R.sk+dirTeam*16*R.sk*q, sy=R.fuss-30*R.sk-Math.sin(q*Math.PI)*8*R.sk;
              sandsackVizZeichneSack(sx,sy,0.75*R.sk,SANDSACK_VIZ_STUFEN[sspStufe(r.s,r.kg,tr.u)],undefined,true,{richtung:dirTeam});
            }
          }
          // STATIONSWECHSEL (Auftrag Punkt 4): gestrichelter Weg vom alten zum neuen Stapel.
          for(const r of tr.spur){
            if(r.typ!=="wechsel"||tauB<r.t0||tauB>r.t1+0.6)continue;
            const A=reihen[r.s], B=reihen[r.nach];
            const xa=sspX(geo,S.side,sspGVon(sz,r.s,0)), xb=sspX(geo,S.side,sspGVon(sz,r.nach,0));
            ctx.save(); ctx.strokeStyle=sspFarbe(S.side); ctx.globalAlpha=0.8; ctx.lineWidth=1.5; ctx.setLineDash([4,3]);
            ctx.beginPath(); ctx.moveTo(xa,A.fuss-4); ctx.lineTo(xb,B.fuss-4); ctx.stroke(); ctx.setLineDash([]);
            const ang=Math.atan2(B.fuss-A.fuss,xb-xa);
            ctx.beginPath(); ctx.moveTo(xb,B.fuss-4); ctx.lineTo(xb-8*Math.cos(ang-0.4),B.fuss-4-8*Math.sin(ang-0.4));
            ctx.lineTo(xb-8*Math.cos(ang+0.4),B.fuss-4-8*Math.sin(ang+0.4)); ctx.closePath(); ctx.fillStyle=sspFarbe(S.side); ctx.fill();
            ctx.restore();
          }
        });
      });
      // ETIKETTEN ueber dem Kopf: Wahl an der Ablage, Rutscher, Pause, Wechsel. In der Fokus-
      // Reihe alle, sonst nur die wichtigen (Rutscher, Pause, Wechsel, Direkt).
      for(const h of sz.hoehepunkte){
        // sichtbar, solange das Ereignis dauert (Pause, Rutscher, Fussweg), mindestens 1,4 s
        const bis=h.t+Math.max(1.4,(h.typ==="pause"||h.typ==="rutscher"||h.typ==="wechsel")?(h.dauer||0)+0.5:0);
        if(tauB<h.t||tauB>bis)continue;
        const f=figuren.find(x=>x.side===h.side&&x.tr.i===h.i); if(!f||!f.kopf)continue;
        const imFokus=fokus.row===f.reihe;
        if(!imFokus&&h.prio<2)continue;
        const text=h.typ==="rutscher"?"RUTSCHER":h.typ==="pause"?"PAUSE":h.typ==="wechsel"?"→ STATION "+(h.nach+1)
          :h.typ==="ablage"?"ABLAGE + RAST":SSP_WAHL_TEXT[h.typ]||h.typ.toUpperCase();
        const farbe=h.typ==="rutscher"?(css("--crit")||"#e05a4e"):h.typ==="pause"?"#8ab4f8":h.typ==="direkt"?"#7fd18b"
          :h.typ==="wechsel"?"#e9edf5":h.typ==="durch"?"#d6ac36":"#aab2c0";
        const a=Math.min(1,(bis-tauB)/0.4);
        etiketten.push({x:f.kopf.x,y:f.kopf.y-16*f.sk,text,farbe,sk:imFokus?1:0.6,a});
      }
    }
    for(const e of etiketten)sspEtikett(e.x,e.y,e.text,e.farbe,e.sk,e.a);
    // Fuer die QA-Sonde (Lupen-Ausschnitte der Screenshots): wo stand wer im letzten Bild.
    sz.letzteFiguren=figuren.map(f=>({n:f.u.n, side:f.side, x:Math.round(f.x), y:Math.round(f.fuss), reihe:f.reihe}));

    // OBEN: Titel, Schichtuhr, Fokus-Zeile.
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d6ac36";
    ctx.fillText("SANDSACK-SCHICHT · "+sz.seiten[0].traeger.length+" GEGEN "+sz.seiten[1].traeger.length,W/2,H*0.185);
    if(abschnitt==="schicht"&&fokus.row>=0){
      ctx.font="400 9px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(214,172,54,.8)";
      const gr=fokus.grund, grText=!gr?"Rundgang":gr.typ==="rutscher"?"Rutscher":gr.typ==="pause"?"Pause":gr.typ==="wechsel"?"Wechsel":gr.typ==="direkt"?"Direktübergabe":gr.typ==="verletzt"?"Verletzung":"";
      ctx.fillText("Kamera: Station "+(fokus.row+1)+(grText?" ("+grText+")":""),W/2,H*0.185+12);
    }

    // UNTEN: Schichtuhr gegen die Hupe, Silo-kg, Belegung je Station, Wertungshinweis.
    {
      const by=H*0.935, bx0=W/2-170, bx1=W/2+170;
      ctx.fillStyle="rgba(255,255,255,.08)"; ctx.fillRect(bx0,by-3,bx1-bx0,6);
      ctx.fillStyle=tauB>=sz.T-10&&abschnitt==="schicht"?(css("--crit")||"#e05a4e"):"#d6ac36";
      ctx.fillRect(bx0,by-3,(bx1-bx0)*Math.min(1,tauB/sz.T),6);
      ctx.font="700 12px Georgia,'Times New Roman',serif"; ctx.fillStyle="#e9edf5"; ctx.textAlign="center";
      const rest=abschnitt==="schicht"?sz.T-tauB:(abschnitt==="schluss"?0:sz.T);
      ctx.fillText((abschnitt==="schluss"?"Schichtende":"Schicht noch ")+(abschnitt==="schluss"?"":sspZeit(Math.ceil(rest-1e-9))),W/2,by-11);
      ctx.font="400 8px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(200,206,218,.55)";
      ctx.fillText(ghSchichtModus()==="solo"?"Wertung: Solo-Duelle "+ghSchichtStand(done?Infinity:tauB).text+" (Slot gegen Slot nach Beitrag zum Silo-kg)":"Wertung: Team-Score, Silo-kg (die tatsächlich transportierten Kilogramm)",W/2,by+12);
      [0,1].forEach(side=>{
        const x=side===0?16:W-16, al=side===0?"left":"right";
        ctx.textAlign=al; ctx.font="700 12px Georgia,'Times New Roman',serif"; ctx.fillStyle=sspFarbe(side);
        ctx.fillText(Math.round(stand.kg[side])+" kg",x,by-9);
        // BELEGUNG je Station (Auftrag Punkt 5): Punkte in Teamfarbe, wer gerade wohin geht hohl.
        const bel=[[],[],[]];
        figuren.filter(f=>f.side===side).forEach(f=>{ const z=f.z;
          if(z.wechsel)bel[z.wechsel.nach].push(true); else bel[f.reihe].push(false); });
        let xx=side===0?x:x-180;
        ctx.font="400 9px Georgia,'Times New Roman',serif"; ctx.textAlign="left";
        for(let s=0;s<3;s++){
          ctx.fillStyle="rgba(200,206,218,.75)"; ctx.fillText("S"+(s+1),xx,by+9); xx+=14;
          for(const unterwegs of bel[s]){ ctx.beginPath(); ctx.arc(xx+3,by+9,3.2,0,Math.PI*2);
            if(unterwegs){ ctx.strokeStyle=sspFarbe(side); ctx.lineWidth=1.2; ctx.stroke(); } else { ctx.fillStyle=sspFarbe(side); ctx.fill(); }
            xx+=9; }
          xx+=12;
        }
      });
    }

    // TAFELN: Auftakt, Aufstellung, Schicht-Ende.
    const tafel=(zeilen,alpha)=>{
      const bw=W*0.5, bh=22+zeilen.length*16, bx=W/2-bw/2, by=H*0.30;
      ctx.save(); ctx.globalAlpha=alpha;
      ctx.fillStyle="rgba(10,11,14,.88)"; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle="rgba(214,172,54,.55)"; ctx.lineWidth=1; ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
      ctx.textAlign="center"; ctx.textBaseline="middle";
      zeilen.forEach((z,i)=>{ ctx.font=z.font||"400 10px Georgia,'Times New Roman',serif"; ctx.fillStyle=z.farbe||"#cfd6e3";
        ctx.fillText(z.text,W/2,by+17+i*16); });
      ctx.restore();
    };
    const ein=(p,rand)=>Math.max(0,Math.min(1,Math.min(p/rand,(1-p)/rand)));
    if(abschnitt==="auftakt"){
      tafel([{text:"SANDSACK-SCHICHT",font:"700 13px 'RaniraSeason',Georgia,serif",farbe:"#d6ac36"},
        {text:"Alle gleichzeitig: je zwei an Station 1 (35 kg, 24 m), 2 (80 kg, 16 m) und 3 (115 kg, 8 m über die Rampe)."},
        {text:"Ablegen und kurz rasten, durchpowern oder direkt in die Hand geben — und jeder darf die Station wechseln."},
        {text:Math.round(sz.T)+" Sekunden. "+(ghSchichtModus()==="solo"?"Gewertet werden Solo-Duelle: Slot gegen Slot nach dem Beitrag zum Silo-kg.":"Gewertet wird der Team-Score: Silo-kg."),farbe:"rgba(200,206,218,.75)"}],ein(sz.t/SSP_AUFTAKT,0.12));
    } else if(abschnitt==="aufstellung"){
      const z=[{text:"STARTAUFSTELLUNG — die Stärksten an Station 3",font:"700 12px 'RaniraSeason',Georgia,serif",farbe:"#d6ac36"}];
      sz.seiten.forEach(S=>z.push({text:sspTeam(S.side)+": "+[2,1,0].map(s=>"S"+(s+1)+" "+(S.traeger.filter(x=>x.start===s).map(x=>sspName(x.u)).join(" & ")||"—")).join(" · "),
        font:"700 10px Georgia,serif",farbe:sspFarbe(S.side)}));
      z.push({text:"Danach wählt jeder selbst — nach Gespür (Auffassungsgabe).",farbe:"rgba(200,206,218,.75)"});
      tafel(z,ein((sz.t-SSP_AUFTAKT)/SSP_AUFSTELLUNG,0.1));
    } else if(abschnitt==="schluss"){
      const s=sz.sieger, p=(sz.t-sz.schlussVon)/SSP_SCHLUSS, gs=ghSchichtStand(Infinity);
      tafel([{text:s==null?"SCHICHTENDE — UNENTSCHIEDEN"+(gs.modus==="solo"?" · "+gs.text+" Duelle":""):"SCHICHTENDE — "+sspTeam(s).toUpperCase()+" GEWINNT"+(gs.modus==="solo"?" · "+gs.text+" Duelle":""),font:"700 13px 'RaniraSeason',Georgia,serif",farbe:s==null?"#e9edf5":sspFarbe(s)},
        {text:"Silo "+Math.round(stand.kg[0])+" : "+Math.round(stand.kg[1])+" kg  ·  Säcke "+stand.saecke[0]+" : "+stand.saecke[1]+"  ·  Arbeitswert "+Math.round(stand.aw[0])+" : "+Math.round(stand.aw[1])},
        {text:gs.modus==="solo"?"Wertung: Solo-Duelle — Slot gegen Slot nach dem Beitrag zum Silo-kg, Gleichstand = Remis.":"Wertung: Team-Score — Silo-kg, die tatsächlich transportierten Kilogramm.",farbe:"rgba(200,206,218,.7)"}],Math.min(1,p/0.1));
    }
    teamFeierEffekte(side=>({x:side===0?geo.xSilo+SSP_SILO_B/2:W-geo.xSilo-SSP_SILO_B/2, y:SSP_REIHE_Y0+20}));
  }

  // BOXSCORE DER SCHICHT (Auftrag Punkt 6): je Spieler Station(en), Saecke, Wahl an der Ablage
  // (Anteile), Pausen, Rutscher, Wechsel, Beitrag zum Silo-kg des Teams, dazu die Note (erst am Ende).
  // SPOILERFREI wie die Laeufe-Tabelle: alles waechst mit dem Bild (sspSichtbar()); nach `done`
  // stehen genau die Werte der Mechanik.
  function WERTUNG_SANDSACK_PAR(art){
    const zeilen=()=>TEILNEHMER.map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,sv:sspSichtbar(u)}));
    const zahl=(v)=>v?v:null;
    const anteil=(z,k)=>{ const e=z.sv.entsch, n=e.normal+e.durch+e.direkt+e.erzwungen; if(!n)return null;
      const v=k==="durch"?e.durch+e.erzwungen:e[k]; return Math.round(100*v/n); };
    const pfad=(z)=>{ const tr=sspTraegerVon(z.u); if(!tr)return null; return z.sv.stationen.map(s=>s+1).join("→"); };
    return {namen:"Träger", zeilen,
      sortierung:(a,b)=>{ const ta=sspTraegerVon(a.u), tb=sspTraegerVon(b.u);
        return (tb?tb.start:0)-(ta?ta.start:0)||(b.sv.beitrag-a.sv.beitrag); },
      spalten:[
        {id:"st",  kopf:"St", titel:"Startstation und jeder Wechsel (1 = 35 kg/24 m, 2 = 80 kg/16 m, 3 = 115 kg/8 m)", wert:z=>pfad(z)},
        {id:"sack",kopf:"Säcke", titel:"getragene Säcke, anteilig nach Metern (wer übergibt oder ablegt, teilt den Sack)",
          wert:z=>z.sv.saecke?z.sv.saecke:null, fmt:v=>v.toFixed(1).replace(".",",")},
        {id:"abl", kopf:"Abl%", titel:"Anteil der Entscheidungen an der Ablage: ablegen + kurz rasten", wert:z=>anteil(z,"normal")},
        {id:"dur", kopf:"Dur%", titel:"Anteil durchpowern bis zum Silo (frei und erzwungen, wenn kein Abholer da war)", wert:z=>anteil(z,"durch")},
        {id:"dir", kopf:"Dir%", titel:"Anteil Direktübergabe in die Hand", wert:z=>anteil(z,"direkt")},
        {id:"pau", kopf:"Pau", titel:"Zwangspausen", wert:z=>zahl(z.sv.pausen)},
        {id:"rut", kopf:"Rut", titel:"Rutscher", wert:z=>zahl(z.sv.rutscher)},
        {id:"wch", kopf:"Wch", titel:"Stationswechsel", wert:z=>zahl(z.sv.wechsel)},
        {id:"kg",  kopf:"kg", top:true, titel:"Anteil am Silo-kg des Teams: jeder abgelieferte Sack nach getragenen Metern verteilt (Wertung: Silo-kg, Chris' Entscheidung Task #74)",
          wert:z=>z.sv.beitrag?z.sv.beitrag:null, fmt:v=>String(Math.round(v))},
        {id:"note",kopf:"Note", top:true, titel:"Tragenote (Spielerwert = Note ×10), erst nach der Schlusshupe",
          wert:z=>done&&z.u.tragenote!=null?z.u.tragenote:null, fmt:v=>v.toFixed(1).replace(".",",")},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Sechs gegen sechs, alle gleichzeitig. „St\" zeigt Startstation und Wechsel. „Säcke\" zählt anteilig nach getragenen Metern. „Abl/Durch/Direkt\" sind die Anteile seiner Entscheidungen an der Ablage (Durch schließt erzwungenes Durchpowern ein). „kg\" ist sein Beitrag zum Silo-kg des Teams — die Wertung ist Silo-kg, die tatsächlich transportierten Kilogramm (Chris' Entscheidung, Task #74). „Note\" ist der Spielerwert/10 und steht erst nach der Schlusshupe fest."};
  }

  const hebenWarum=new WeakMap();
  function baueHebenDuelle(art,mine,gegner){
    const n=Math.min(mine.length,gegner.length);
    const paar=[];
    for(let i=0;i<n;i++){
      const a=TEILNEHMER.find(x=>x.side===0&&x.n===mine[i].n);
      const b=TEILNEHMER.find(x=>x.side===1&&x.n===gegner[i].n);
      if(!a||!b)continue;
      // PAARUNG UEBER DEN SLOT, nicht ueber die Punktzahl: mein Power Opener gegen ihren
      // Power Opener. `mine`/`gegner` sind hier (seit 08.11.) die nach Slot geordneten
      // Kopien (`mineGeordnet`/`gegnerGeordnet`, s. Aufrufstelle in bauBuehne()), der Index
      // ist damit wirklich die Rolle, nicht mehr nur die Kaderlisten-Position. Ein bewusst
      // schwach besetzter Slot ist dadurch ein Zug und kein Unfall.
      const plan=HEBEN_ROLLEN[i%HEBEN_ROLLEN.length];
      a.rolle=plan.rolle; b.rolle=plan.rolle; a.duellNr=i; b.duellNr=i;
      a.gegnerN=b.n; b.gegnerN=a.n;
      paar.push([a,b,plan]);
    }
    // VERLETZUNG: Werte, die der Unfall veraendert, werden nach den Duellen zurueckgestellt. `ab` 0 = schon angeschlagen an die Hantel.
    const vmZurueck=[];
    for(const [a,b] of paar)for(const u of [a,b]){
      const e=buehnePlan.get(u); if(!e||!e.vm)continue;
      vmZurueck.push([u,Object.fromEntries(SANDSACK_VM_KANAELE.map(k=>[k,u[k]]))]);
      if(e.vm.ab<=0){ e.fertig=true; if(e.vm.faktor<=0)e.raus=true; else sandsackFreiSchwaechen(u,e.vm.faktor);
        buehneVorfaelle.push(vmVorfall(u.n,null,"angeschlagen",0,0,e.vm,null)); }
    }
    for(let i=0;i<paar.length;i++){
      const [a,b,plan]=paar[i];
      // G1: die Lage VOR diesem Duell -- liest nur bereits entschiedene Duelle (k<i), die
      // Reihenfolge der Schleife garantiert das (jedes Duell setzt duellGewonnen erst am
      // Ende seiner eigenen Iteration, s.u.).
      const teamLage=hebenTeamLage(paar,i);
      for(const u of [a,b]){
        u.runden=[]; u.summe=0; u.aktuell=-1;
        u.tagesmax=(HEBEN_KG_BASIS+u.LAST*HEBEN_KG_PRO_LAST)*(1+(u.ANSAGE-50)*HEBEN_TAGESMAX_ANSAGE_K);
        u.maxReissen=u.tagesmax*HEBEN_ANTEIL_REISSEN;
        // Wer schlecht erholt, hat im Stossen weniger uebrig. 0,94 bei ERHOLUNG 50.
        u.maxStossen=u.tagesmax*(1-HEBEN_ANTEIL_REISSEN)
                     *(0.94+(u.ERHOLUNG-50)*HEBEN_ERHOLUNG_K);
        u.besteReissen=0; u.besteStossen=0; u.versucheBis=0; u.nullwertung=false;
        // KUEHNER VERSUCH — reine Zaehl-/Anzeigefelder (s. HEBEN_WAGNIS_MAX_KG oben).
        // Keines davon fliesst in u.summe/u.zweikampf oder MOTOREN[...].wert() ein — sie
        // sind additiv fuer Ticker/Buehnenbild/Boxscore, wie u.torwart es fuer Hockey ist
        // (battle-mode-arena-team-points.ts, ArenaFixtureBoxscoreEintrag).
        u.kuehneVersuche=0; u.kuehneErfolge=0; u.kuehnVerletzt=0;
        // G1: nur fuer Ticker/Banner (s. zeichneHeben()) -- liest hebeUebung() nicht selbst,
        // die Mechanikfunktion bekommt `teamLage` direkt als Parameter.
        u.teamLage=teamLage;
      }
      hebeUebung(a,b,plan,"reissen",teamLage);
      hebeUebung(a,b,plan,"stossen",teamLage);
      for(const u of [a,b]){
        u.nullwertung=(u.besteReissen<=0||u.besteStossen<=0);
        u.zweikampf=u.nullwertung?0:Math.round(u.besteReissen+u.besteStossen);
        // `summe` ist die Zahl, die MOTOREN[...].wert() liest — also die Rangtreue misst.
        // Bewusst die EIGENEN Kilogramm und nicht die Differenz zum Gegner: ein Heber, der
        // an einem starken Slot 380 kg hebt, hat 380 kg gehoben, auch wenn er verliert.
        // Der Gegnerbezug steckt im Duellstand, nicht im Spielerwert.
        u.summe=u.zweikampf;
        u.anzeigeKg=sinclairAnzeige(u.zweikampf,u.groesse);
      }
      // DUELLENTSCHEID. Gleicher Zweikampf: es gewinnt, wer weniger Versuche gebraucht hat
      // (IWF seit 2017). Auch gleich: das Los, seeded — nicht mehr "die Reihenfolge, also A".
      // Das war ein zweiter, kleiner Heimvorteil, der den Gastvorteil aus der festen
      // Hebereihenfolge (s. hebeUebung) teilweise verdeckte: allein diesen Tiebreak zu losen,
      // verschob den Spiegeltest von 36:184 auf 28:203; beides zusammen bringt ihn auf 50:50.
      // Ein halber Punkt bleibt praktisch ausgeschlossen — anders als bei Speed-Schach gibt
      // es hier kein Remis.
      let sieger=null;
      if(a.zweikampf!==b.zweikampf)sieger=a.zweikampf>b.zweikampf?a:b;
      else if(a.zweikampf>0)sieger=a.versucheBis!==b.versucheBis?(a.versucheBis<b.versucheBis?a:b):(rr()<0.5?a:b);
      a.duellGewonnen=sieger===a; b.duellGewonnen=sieger===b;
      a.vorteil=a.zweikampf-b.zweikampf; b.vorteil=-a.vorteil;
    }
    for(const [u,alt] of vmZurueck)Object.assign(u,alt);
    // WARTESCHLANGE: Duell fuer Duell, zwei auf der Buehne (Chris' Bild). Innerhalb einer
    // Uebung hebt, wer die leichtere Last angesagt hat — die reale Regel, und sie macht
    // das Bild ehrlich: der Schwaechere eroeffnet, der Staerkere wartet.
    buehneQueue=[];
    for(const [a,b] of paar){
      for(let v=0;v<art.rundenN;v++){
        const ra=a.runden[v], rb=b.runden[v];
        const zuerst=(ra&&rb&&rb.kg<ra.kg)?[b,a]:[a,b];
        for(const u of zuerst)if(u.runden[v])buehneQueue.push(u);
      }
    }
  }

  // Eine Uebung (Reissen oder Stossen) fuer ein Duellpaar, Versuch fuer Versuch im
  // Wechsel. Beide Heber im selben Durchlauf, weil der dritte Versuch auf den Stand des
  // Gegners reagiert.
  //
  // WER HEBT ZUERST? (Opus-Fund auf PR #820, docs/design/gewichtheben-duell-reihenfolge-
  // plan-06-09.md.) Bis 06.09. lief jeder Durchgang fest als [a,b], a = Heim. Im ersten und
  // zweiten Versuch ist das egal (niemand reagiert), im dritten nicht: b kannte a's FERTIGES
  // Ergebnis, a nur b's Stand nach zwei Versuchen — das letzte Wort hatte immer der Gast.
  // Im Spiegeltest (identischer Kader gegen sich selbst, 1000 Spiele, auf #820-Basis) gewann
  // Gast 613:125. Jetzt gilt im dritten Versuch die reale IWF-Regel, die buehneQueue fuers
  // Buehnenbild schon immer nutzte: beide sagen auf DEMSELBEN Stand (nach zwei Versuchen) an,
  // die leichtere Ansage hebt zuerst, die schwerere zuletzt — und darf nach dem Ausgang noch
  // einmal nachziehen (nur aufwaerts, wie im Wettkampf). Gleiche Ansage: das Los, seeded ueber
  // rr() (die Losnummer der Wiegung). Das letzte Wort hat damit, wer mehr angesagt hat — in
  // der Regel der Fuehrende, und das ist verdient, nicht die Seite. Spiegeltest danach 349:326.
  function hebeUebung(a,b,plan,uebung,teamLage){
    // G1: Standardwert "offen" fuer jeden anderen/aelteren Aufrufer (es gibt heute nur die
    // zwei aus baueHebenDuelle oben, aber Default haelt die Funktion fuer sich genommen
    // unveraendert aufrufbar) -- bei "offen" ist jede Zeile unten bit-identisch zu vor G1.
    teamLage=teamLage||"offen";
    const max=(u)=>uebung==="reissen"?u.maxReissen:u.maxStossen;
    const beste=(u)=>uebung==="reissen"?u.besteReissen:u.besteStossen;
    const setzeBeste=(u,kg)=>{ if(uebung==="reissen")u.besteReissen=kg; else u.besteStossen=kg; };
    // DER ZWEIKAMPF-STAND, NICHT DER UEBUNGS-STAND (s. HEBEN_DUELL_ZWEIKAMPF oben).
    // `gebucht` ist, was aus der ANDEREN Uebung schon endgueltig auf dem Konto steht — im
    // Reissen beidseitig 0 (das Stossen kommt erst), im Stossen das fertige Reiss-Ergebnis.
    // `duellStand` ist damit genau die Zahl, die im Wettkampf auf der Anzeigetafel steht,
    // inklusive der Haerte des Sports: wer im Reissen genullt hat, steht bei 0, egal was im
    // Stossen noch kommt (dieselbe Regel, die baueHebenDuelle als u.nullwertung auswertet).
    const gebucht=(x)=>(HEBEN_DUELL_ZWEIKAMPF&&uebung==="stossen")?x.besteReissen:0;
    const duellStand=(x)=>(HEBEN_DUELL_ZWEIKAMPF&&uebung==="stossen"&&x.besteReissen<=0)
      ?0:gebucht(x)+beste(x);
    const ansage={};
    // Nachskalierung der geplanten Spruenge, damit der Eroeffnungs-Versatz aus (B) das
    // geplante ZIELGEWICHT nicht verschiebt — s. HEBEN_DUELL_EROEFFNUNG_K oben. 1 bedeutet
    // "kein Versatz", und dann rechnet der Sprung unten bit-identisch wie bisher.
    const sprungFaktor={};
    for(const u of [a,b]){
      // Deckel bei 97 % des Tagesmaximums: ohne ihn eroeffnete ein Heber mit ANSAGE nahe
      // 99 rechnerisch ueber 100 % seines Maximums (0,94 Basis + 49*0,0016 = 1,018) und
      // riss den ERSTEN Versuch fast sicher — genau die Kalibrierungsfalle, die schon bei
      // den dritten Versuchen ohne Deckel auftrat (s. Kommentar bei "REAKTION AUF DEN
      // DUELLSTAND" unten). Der Deckel laesst ANSAGE weiter die Eroeffnungshoehe heben,
      // ohne sie ins garantierte Misslingen zu schicken.
      const anteilRein=Math.min(0.97,plan.eroeffnung+(u.ANSAGE-50)*HEBEN_ANSAGE_EROEFFNUNG);
      // DUELLBEWUSSTE EROEFFNUNG (s. HEBEN_DUELL_EROEFFNUNG_K oben). `kraft` ist der
      // erreichbare Zweikampf-Stand: schon Gebuchtes plus das, was in dieser Uebung noch
      // maximal geht. Im Reissen ist das das Verhaeltnis der Tagesmaxima (die "Meldeleistung",
      // die im echten Wettkampf vor der Sitzung bekannt ist); im Stossen zaehlt der tatsaechlich
      // gehobene Reiss-Ausgang mit, ein im Reissen Abgestuerzter eroeffnet das Stossen also
      // mutig — genau Pizzolatos 212 kg.
      const gegner=u===a?b:a;
      const kraftU=gebucht(u)+max(u), kraftG=gebucht(gegner)+max(gegner);
      const lage=kraftG>0?kraftU/kraftG-1:0;
      // G1, LAGE "entscheidend": zusaetzlicher Versatz Richtung SICHER fuer BEIDE Heber,
      // unabhaengig von der eigenen Duellstaerke -- "sichern, nicht zocken" (Dokument-
      // Tabelle, Zeile 3). Die normale, duellstaerke-abhaengige Richtung (lage oben) bleibt
      // unveraendert bestehen; der Bias kommt nur OBENDRAUF und nur nach unten (der obere
      // Deckel HEBEN_DUELL_EROEFFNUNG_MAX bleibt exakt wie zuvor, keine aggressivere
      // Eroeffnung wird dadurch moeglich). Bei "offen"/"entschieden" ist der Bias 0 und die
      // Zeile unten bit-identisch zur Basisformel.
      const teamBias=(teamLage==="entscheidend")?-HEBEN_TEAM_SICHERN_VERSATZ:0;
      const versatzMin=-HEBEN_DUELL_EROEFFNUNG_MAX+Math.min(0,teamBias);
      const versatz=Math.max(versatzMin,
        Math.min(HEBEN_DUELL_EROEFFNUNG_MAX,-HEBEN_DUELL_EROEFFNUNG_K*lage+teamBias));
      // MUTIGER EROEFFNEN JA, UEBER DIE EIGENE SICHERHEIT HINAUS NEIN. Die Lehrmeinung ist an
      // dieser Stelle eindeutig: die Eroeffnung ist "ein Gewicht, das der Heber schon oft
      // gemacht hat und dem er voll vertraut" (Greg Everett) — "missing an opener is a bad way
      // to start a meet". Der Versatz nach OBEN darf den Heber deshalb hoechstens bis an seinen
      // eigenen Risiko-Massstab schieben (denselben, den die Erfolgskurve unten als risikoMax
      // benutzt, s. HEBEN_WAGNIS_ANSAGE_FLEX), nie darueber.
      // OHNE DIESEN DECKEL GEMESSEN (200 Spiele): das Gelingen im ersten Reissversuch fiel von
      // 85,3 auf 81,3 % und damit unter den IWF-Korridor (84-90 %) — ein vorsichtiger Heber
      // (niedrige ANSAGE, also niedriger risikoMax) wurde von der Duell-Lage in eine Eroeffnung
      // gedraengt, die er nach der eigenen Risikokurve gar nicht halten kann. Math.max mit
      // anteilRein sorgt dafuer, dass der Deckel nur den ZUSCHLAG begrenzt und nie die heutige
      // Eroeffnung absenkt; bei versatz<=0 ist er ohne Wirkung. Der 0,97-Deckel bleibt daneben
      // wie bisher bestehen (er haelt einen Heber mit hoher ANSAGE davon ab, den ERSTEN Versuch
      // quasi sicher zu reissen, s. Kommentar darunter).
      const mutDeckel=Math.max(anteilRein,
        Math.min(0.97,1+(u.ANSAGE-50)*HEBEN_WAGNIS_ANSAGE_FLEX));
      const anteil=Math.min(0.97,mutDeckel,Math.max(0.5,anteilRein+versatz));
      // Zielgewicht-Invarianz: anteil*(1+s1')*(1+s2') = anteilRein*(1+s1)*(1+s2), erreicht
      // ueber denselben Faktor auf BEIDE Spruenge — deshalb bleibt die von der Lehrmeinung
      // geforderte ABNEHMENDE Sprungfolge (93-97-100) erhalten und die sechs Slot-Rollen
      // bleiben in derselben Reihenfolge unterscheidbar. Immer wenn anteil am Ende gleich
      // anteilRein ist — ausgeglichenes Duell (versatz=0) oder einer der beiden Deckel
      // schneidet den Versatz weg — ist der Faktor exakt 1 und der Sprung unten bit-identisch.
      sprungFaktor[u.id]=Math.sqrt(anteilRein/anteil);
      ansage[u.id]=Math.max(1,Math.round(max(u)*anteil));
      u.letzteLast=0;
    }
    // KUEHN_FLAG: haelt fest, ob der ZULETZT von lastFuer() berechnete Versuch des Hebers
    // ueber das nackte Ausgleichskilo hinausging (s. HEBEN_WAGNIS_MAX_KG oben). lastFuer()
    // wird pro Versuch zweimal aufgerufen (einmal zur Reihenfolge-Sortierung, einmal fuer
    // den tatsaechlichen Versuch direkt danach) — der zweite, tatsaechlich genutzte Aufruf
    // ueberschreibt den Wert des ersten, bevor er unten gelesen wird, also ist stets der
    // fuer den ECHTEN Versuch gueltige Stand zu sehen.
    const kuehnFlag={};
    // Die Last des naechsten Versuchs — die geplante Ansage, im dritten Versuch dazu die
    // Reaktion auf den Duellstand. Als Funktion, weil die Reihenfolge des dritten Versuchs
    // (s.u.) beide Ansagen kennen muss, BEVOR einer von beiden gehoben hat.
    // G3 (Fable-Ideen 30.09., Politur A, Klasse A): "DIE ANSAGE-AENDERUNG WIRD SICHTBAR".
    // Haelt NUR fest, was die geplante Ansage VOR der Duellstand-Reaktion war, wenn genau
    // diese Reaktion sie tatsaechlich ueberschreibt (der "Ansage 126 — geaendert auf 128"-
    // Moment am Meldetisch) -- reine Lesebuchfuehrung auf einer lokalen Map, kein rr(), kein
    // Einfluss auf kg/u.summe/wert(). `ansageAltMap[u.id]` wird wie `kuehnFlag[u.id]` bei
    // JEDEM Aufruf von lastFuer() neu gesetzt; da der fuer die Anzeige/den Boxscore relevante
    // Aufruf der LETZTE vor dem Lesen ist (exakt dasselbe Vertragsmuster wie kuehnFlag, s.
    // Schleife unten), spiegelt sie immer den tatsaechlich genutzten Stand.
    const ansageAltMap={};
    const lastFuer=(u,v)=>{
      const gegner=u===a?b:a;
      let kg=ansage[u.id];
      kuehnFlag[u.id]=false;
      ansageAltMap[u.id]=null;
      // REAKTION AUF DEN DUELLSTAND: liegt der Heber vor dem dritten Versuch hinter dem
      // Gegner, zieht er auf dessen Last plus ein Kilo. Das ist die IWF-Idee "nimm ein
      // Kilo mehr fuer den Sieg" — und es macht aus zwei Nebeneinander-Auftritten ein
      // Wechselspiel. Ob er es schafft, entscheiden LAST (wie weit ueber seinem Maximum
      // die Ansage liegt) und NERVEN.
      // ...aber nur, wenn es ueberhaupt in Reichweite ist. Ohne den Deckel sprang ein
      // Heber, der gegen einen viel staerkeren Gegner antrat, weit ueber sein
      // Tagesmaximum und riss fast sicher — gemessen fiel die Gelingensquote im dritten
      // Versuch dadurch auf 36,7 % (Ziel 50 bis 63) und die Nullwertungen stiegen auf
      // 4,8 % (Ziel hoechstens 3). Real versucht das auch niemand: wer sechs Prozent
      // ueber seinem Maximum ansagen muesste, hebt sein eigenes Programm zu Ende.
      // ZWEIKAMPF STATT UEBUNG (s. HEBEN_DUELL_ZWEIKAMPF oben): verglichen wird der Stand auf
      // der Anzeigetafel, nicht der Stand in der laufenden Uebung. Im Reissen ist `gebucht`
      // beidseitig 0 und `duellStand` identisch `beste` — der Ausdruck reduziert sich dort
      // exakt auf den alten Math.round(beste(gegner))+1, die Aenderung greift also nur im
      // dritten Stossversuch. Wer im Reissen genullt hat, kann den Zweikampf nicht mehr
      // gewinnen (Zweikampf 0) und hebt sein eigenes Programm zu Ende, statt eine Jagd zu
      // fahren, die ihm nichts mehr bringen kann.
      const kannZweikampf=!(HEBEN_DUELL_ZWEIKAMPF&&uebung==="stossen"&&u.besteReissen<=0);
      if(v===2&&kannZweikampf&&duellStand(gegner)>duellStand(u)){
        // Was in DIESER Uebung noetig ist, damit der eigene Zweikampf-Stand vorn liegt:
        // gebucht(u) + kg > duellStand(gegner).
        const basisZiel=Math.round(duellStand(gegner)-gebucht(u))+1;
        // KUEHNER VERSUCH: freiwilliger Zuschlag ueber das Ausgleichskilo hinaus,
        // deterministisch aus ANSAGE — ein selbstbewusster Heber wagt mehr, kein
        // zusaetzlicher Wuerfel an dieser Stelle (s. HEBEN_WAGNIS_MAX_KG oben).
        // G1: das Wagnis-FENSTER (der Deckel, nicht die ANSAGE-Nutzung darunter) atmet mit
        // der Team-Lage -- "entscheidend" schliesst es auf das nackte Ausgleichskilo (0
        // Zuschlag, sichern statt zocken), "entschieden" oeffnet es weiter (das Team-Ergebnis
        // steht ohnehin fest, "fuer die Tafel" heben), "offen" laesst es wie heute. ANSAGE
        // entscheidet weiterhin unveraendert, WIE VIEL von einem gegebenen Fenster genutzt
        // wird (derselbe HEBEN_WAGNIS_ANSAGE_K-Koeffizient).
        const wagnisMaxKg=teamLage==="entscheidend"?0
          :teamLage==="entschieden"?HEBEN_WAGNIS_MAX_KG*HEBEN_TEAM_OFFEN_WAGNIS_FAKTOR
          :HEBEN_WAGNIS_MAX_KG;
        const zuschlag=Math.min(wagnisMaxKg, Math.max(0,u.ANSAGE-50)*HEBEN_WAGNIS_ANSAGE_K);
        const ziel=basisZiel+Math.round(zuschlag);
        if(ziel<=max(u)*1.06){
          // G3: die geplante Ansage, BEVOR der Duellstand sie ueberschreibt -- nur gesetzt,
          // wenn `ziel` sie tatsaechlich anhebt (reiner Vorher-Wert fuer die Anzeige).
          if(ziel>kg)ansageAltMap[u.id]=kg;
          kg=Math.max(kg,ziel);
          // "kuehn" heisst: der tatsaechlich genutzte Zielwert liegt ECHT ueber dem nackten
          // Ausgleichskilo — nicht nur die unveraenderte Minimalreaktion.
          if(kg>basisZiel)kuehnFlag[u.id]=true;
        }
      }
      // Die Last steigt nie und geht nie abwaerts unter die schon gehobene.
      return Math.max(kg,Math.round(beste(u))+ (beste(u)>0?1:0));
    };
    // SPIELZEIT-REGEL (30.11.): `NV` Versuche je Uebung (3 = alt). Bei 2 ist der zweite der ENTSCHEIDUNGSVERSUCH und rechnet wie der alte
    // dritte (Quote BASIS[2], Reaktion auf den Duellstand, NERVEN-Zuschlag); der Sprung dorthin ist die Summe beider alten Spruenge.
    const NV=hebenVersucheAnzahl();
    for(let v=0;v<NV;v++){
      const vi=(NV===2&&v===1)?(spielzeitRegel().hebenFinalStufe??2):v; // Index der alten Versuchsstufe
      const letzter=v===NV-1;
      // Erster und zweiter Versuch: Reihenfolge ohne Folgen, niemand reagiert. Dritter
      // Versuch: die leichtere Ansage zuerst (IWF), gleiche Ansage per Los — s. Kopfkommentar.
      // Wer als Zweiter hebt, rechnet seine Last unten NEU (lastFuer liest den frischen
      // Stand) und zieht damit ggf. auf den Ausgang des Ersten nach; nur aufwaerts, weil
      // lastFuer nie unter die geplante Ansage geht.
      let reihe=[a,b];
      if(letzter){
        const ka=lastFuer(a,vi), kb=lastFuer(b,vi);
        reihe=ka<kb?[a,b]:kb<ka?[b,a]:(rr()<0.5?[a,b]:[b,a]);
      }
      for(const u of reihe){
        // Ausgeschieden: keine weiteren Versuche.
        const e=buehnePlan.get(u);
        if(e&&e.raus)continue;
        const nr=u.runden.length, gesamtVersuche=2*NV;
        // VERLETZUNG: an einem Versuch knickt der Heber ein, die Hantel faellt (ungueltig); danach mit halber Kraft oder gar nicht mehr.
        const trifft=!!(e&&e.vm&&!e.fertig&&nr>=Math.min(gesamtVersuche-1,Math.floor(e.vm.ab*gesamtVersuche)));
        const kg=lastFuer(u,vi);
        // KUEHNER VERSUCH: der ZULETZT (also fuer DIESEN Versuch) berechnete Stand von
        // kuehnFlag — der obige lastFuer(u,v)-Aufruf hat ihn gerade neu gesetzt.
        const kuehn=!!kuehnFlag[u.id]&&!trifft;
        // Risiko-Massstab statt nacktem Tagesmax: s. HEBEN_WAGNIS_ANSAGE_FLEX oben. Nur
        // fuer die Erfolgschance gedehnt — Tagesmax/Sinclair-Anzeige bleiben unangetastet.
        const risikoMax=Math.max(1,max(u)*(1+(u.ANSAGE-50)*HEBEN_WAGNIS_ANSAGE_FLEX));
        const ueber=Math.max(0,kg/risikoMax-1);
        // KEINE NEUE KURVE: ein kuehnerer (also groesserer) kg-Wert erhoeht `ueber`
        // automatisch — dieselbe -ueber*HEBEN_WAGNIS_K-Gerade bewertet jeden Versuch,
        // ob Eroeffnung, Sprung oder kuehner Ausgleichsversuch (Recherche Abschnitt 2.3).
        const p=Math.max(0.05,Math.min(0.97,
          HEBEN_BASIS[uebung][vi]
          +(u.TECHNIK-50)*HEBEN_TECHNIK_K
          +(u.NERVEN-50)*HEBEN_NERVEN_K
          +(vi===2?(u.NERVEN-50)*HEBEN_NERVEN_K_DRITT:0)
          // WIEDERHOLUNG IST LEICHTER ALS EINE NEUE ANSAGE. Die Quoten aus der Studie
          // gelten fuer den PLANMAESSIGEN Versuchsaufbau; ein wiederholtes Gewicht ist
          // dagegen eine Last, die der Heber schon einmal angegriffen hat und die unter
          // seinem urspruenglichen Plan liegt. Ohne diesen Zuschlag lagen die
          // Nullwertungen bei 4,4 % (Ziel hoechstens 3): wer einmal riss, riss meist
          // wieder, weil dieselbe Zahl mit derselben Wahrscheinlichkeit gewuerfelt wurde.
          // G4: der Zuschlag selbst atmet jetzt mit ERHOLUNG statt flach 0,19 zu sein (s.
          // HEBEN_WIEDERHOLUNG_BASIS-Kommentar oben) -- bei ERHOLUNG 50 bit-identisch zum
          // alten Flachwert.
          +(kg<=u.letzteLast?(HEBEN_WIEDERHOLUNG_BASIS+(u.ERHOLUNG/100)*HEBEN_WIEDERHOLUNG_ERHOLUNG_K):0)
          -ueber*HEBEN_WAGNIS_K));
        u.letzteLast=kg;
        // G2 (Fable-Ideen 30.09., Politur A, Klasse A): "DREI KAMPFRICHTER, DREI LAMPEN, EIN
        // KNAPP!". `wurf` ist GENAU derselbe einzelne rr()-Zug, der gueltig/gueltig vorher
        // ohne Zwischenspeicherung bestimmt hat -- nur jetzt in einer Variablen gehalten, die
        // rr()-Reihenfolge/der Verbrauch ist bit-identisch unveraendert. `marge` (Abstand zur
        // Schwelle) ist reine Anzeigeableitung fuer die drei Kampfrichterlampen in
        // bodenHeben() -- fliesst in keine Formel/kein wert() ein.
        const wurf=rr();
        const gueltig=!trifft&&wurf<p;
        const marge=p-wurf;
        // PUNKTESIEG/VERLETZUNG: nur beim kuehnen Versuch, und nur je einer der beiden je
        // Versuch (Erfolg schliesst Verletzung aus, s. HEBEN_INJURY_BASIS-Kommentar oben).
        let punktesieg=false, verletzt=false;
        if(kuehn){
          u.kuehneVersuche++;
          if(gueltig){
            // BELOHNUNG BEI GELINGEN — bewusst NICHT in u.summe/u.zweikampf (s. grosser
            // Kommentar bei HEBEN_WAGNIS_MAX_KG oben; die echt gehobenen Kilogramm zaehlen
            // dort schon ganz regulaer ueber setzeBeste() unten). "Punktesieg" ist eine
            // reine Ticker-/Boxscore-Auszeichnung neben der gewerteten Zahl, kein
            // zusaetzliches Kilogramm und keine zusaetzliche PPS-Injektion in wert().
            punktesieg=true;
            u.kuehneErfolge++;
          } else {
            // VERLETZUNG BEI MISSLINGEN — selten (Ziel ~0,7 % der kuehnen Versuche,
            // Recherche 3.2), rein kosmetisch: kein zusaetzlicher Malus auf summe, die
            // andere Uebung oder kuenftige Versuche. Der einzige numerische Effekt eines
            // misslungenen kuehnen Versuchs bleibt der ohnehin bestehende Fehlversuch
            // (0 Punkte fuer diese Uebung, s. HEBEN_FEHL_REDUKTION-Zweig unten).
            const pVerletzt=Math.min(HEBEN_INJURY_CAP, HEBEN_INJURY_BASIS+HEBEN_INJURY_K*ueber);
            if(rr()<pVerletzt){ verletzt=true; u.kuehnVerletzt++; }
          }
        }
        if(gueltig){
          setzeBeste(u,kg);
          u.versucheBis+=vi+1;
          // Naechste Ansage: geplanter Sprung, groesser bei hoher ANSAGE.
          const sprungF=1+(u.ANSAGE-50)*HEBEN_ANSAGE_SPRUNG;
          let basisSprung=NV===2?((1+plan.sprung1*sprungF)*(1+plan.sprung2*sprungF)-1)
            :(v===0?plan.sprung1:plan.sprung2)*sprungF;
          if(NV===2&&spielzeitRegel().hebenSprungK!=null)basisSprung=Math.pow(1+basisSprung,spielzeitRegel().hebenSprungK)-1;
          // Nachskalierung aus (B): sie haelt das geplante Zielgewicht trotz verschobener
          // Eroeffnung fest (s. sprungFaktor oben). Faktor 1 = unveraendert. Der Boden
          // Math.max(kg+1,...) bleibt die reale IWF-Mindeststeigerung von 1 kg.
          const sprung=(1+basisSprung)*sprungFaktor[u.id]-1;
          ansage[u.id]=Math.max(kg+1,Math.round(kg*(1+sprung)));
        } else {
          // Fehlversuch: die Last SENKEN statt zu wiederholen (Chris' Fund, s.
          // HEBEN_FEHL_REDUKTION oben) — ein realistischerer Versuchsplan reagiert auf einen
          // gerissenen Versuch, statt ihn stur zu wiederholen. Der Floor am Kopf der naechsten
          // Runde ("Last steigt nie... unter die schon gehobene") verhindert, dass das je unter
          // eine bereits erfolgreich gehobene Last faellt.
          ansage[u.id]=Math.max(1,Math.round(kg*(1-HEBEN_FEHL_REDUKTION)));
        }
        // G2, ZUSATZ "WO ES SCHEITERT": rein ableitend aus bereits vorhandenen Sub-Skills
        // (TECHNIK vs. LAST), kein neuer Wurf. Nur fuer einen Stossen-Fehlversuch belegt --
        // ein schwacher Techniker scheitert im Umsetzen (Clean), ein schwacher Kraftheber im
        // Ausstoss (Jerk). Reine Beschriftung der Fehlversuch-Zeile im Ticker.
        const scheiterOrt=(uebung==="stossen"&&!gueltig)
          ?(u.TECHNIK<u.LAST?"Umsetzen":"Ausstoß"):null;
        u.runden.push({kg, gueltig, uebung, versuch:v+1, kuehn, punktesieg, verletzt, marge,
          ansageAlt:ansageAltMap[u.id], scheiterOrt,
          punkte:gueltig?kg:0,
          ereignis:(uebung==="reissen"?"Reißen":"Stoßen")+", "+(v+1)+". Versuch, "+kg+" kg — "
                   +(gueltig?"gültig":"ungültig")+(kuehn?" (kühner Versuch)":"")});
        hebenWarum.set(u.runden[u.runden.length-1],{p,ueber,trifft:!!trifft});   // nur Anzeige: wahrer Grund aus der Rechnung
        if(trifft){
          const rec=u.runden[u.runden.length-1], raus=e.vm.faktor<=0;
          rec.vm={...vmVorfall(u.n,null,"sturz",nr,nr/gesamtVersuche,e.vm,null), side:u.side};
          buehneVorfaelle.push(rec.vm); e.fertig=true;
          if(raus)e.raus=true;
          else {
            const vorher=max(u);
            sandsackFreiSchwaechen(u,e.vm.faktor);
            u.tagesmax=(HEBEN_KG_BASIS+u.LAST*HEBEN_KG_PRO_LAST)*(1+(u.ANSAGE-50)*HEBEN_TAGESMAX_ANSAGE_K);
            u.maxReissen=u.tagesmax*HEBEN_ANTEIL_REISSEN;
            u.maxStossen=u.tagesmax*(1-HEBEN_ANTEIL_REISSEN)*(0.94+(u.ERHOLUNG-50)*HEBEN_ERHOLUNG_K);
            ansage[u.id]=Math.max(1,Math.round(ansage[u.id]*(vorher>0?max(u)/vorher:1)));
          }
        }
      }
   };
  }

