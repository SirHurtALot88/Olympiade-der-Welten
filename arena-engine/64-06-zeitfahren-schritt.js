  // ============ ZEITFAHREN: DER SCHRITT KOMMT AUS DEM TEMPO (stepZeitfahren, Ziel 8) ============
  // Angeschlossen ueber bahnBewegung() oben, exklusiv auf `art.zeitfahren` gegated. Der
  // Dispatcher wartet seit PR 0.3 auf diese Funktion ("Rein deskriptiv, ohne Wirkung, bis
  // Ziel-PR 8 stepZeitfahren() liefert", s. BAHN_ART["time-trial"]) — bis dahin fiel
  // Time-Trial durch den typeof-Waechter still durch, ohne jede Bewegungsschicht.
  //
  // CHRIS' FUND 13.09., woertlich: "lauf animationen! momentan schweben alle."
  //
  // DIE URSACHE IST GEMESSEN, NICHT VERMUTET, und sie ist haerter als "zu langsam": die
  // globale Sprite-Animationsuhr `t` (s. Deklaration, `:15159`) wird AUSSCHLIESSLICH in
  // stepSim() hochgezaehlt — und zwar HINTER den drei fruehen Ruecksprungzeilen
  //     if(istFeldspiel(disc))return stepFeldspiel(dt);
  //     if(istBuehne(disc))return stepBuehne(dt);
  //     if(istBahn(disc))return stepSpurt(dt);
  //     ...
  //     t+=dt;
  // Auf der BAHN wird `t+=dt` also nie erreicht. Der Bildindex in zeichneSprite() ist
  // `Math.floor((t*7+u.id)%n)` — bei eingefrorenem `t` eine KONSTANTE je Laeufer. Jede
  // Figur auf jeder Bahn gleitet als STEHENDES Einzelbild ueber die Strecke; das ist
  // genau das "Schweben", das Chris sieht. Nachgemessen ueber ein ganzes Zeitfahren
  // (scripts/probe-zeitfahren-anzeige.mjs): `aniT` bleibt ueber alle 103 Messpunkte
  // exakt 0,0000.
  //
  // REPARIERT WIRD HIER NUR TIME-TRIAL, und zwar BESSER als der alte Weltzeit-Zyklus:
  // die Schrittfrequenz kommt aus dem TEMPO des Laeufers (`u.v`), nicht aus einer Uhr —
  // wer schneller faehrt, tritt sichtbar schneller, wer einbricht, wird auch im Schritt
  // langsamer. Das ist dieselbe Groesse, die Chris in Punkt 2 seiner Liste vermisst
  // ("es wird sich nur mit gleichbleibender geschwindikeit bewegt"): das Tempo VARIIERT
  // laengst (Plan, Ermuedung, Gelaende, Reserve — s. tempoVon), man konnte es nur nirgends
  // sehen. Jetzt sieht man es an den Beinen.
  //
  // DERSELBE VERTRAG WIE stepStaffel/stepParcours, WOeRTLICH: geschrieben werden
  // AUSSCHLIESSLICH neue, praesentationale viz*-Felder (`vizSchritt`, `vizErschoepft`,
  // `vizRampe`, `vizNeigung`, seit dem Ton-Auftrag unten zusaetzlich `vizStartTon`,
  // `vizZone`, `vizZielTon`, `vizZzTonN` — alles Einmal-Merker/Kantenspeicher, kein einziger
  // fliesst zurueck in tempoVon()/rr()/MOTOREN["time-trial"].wert()), NIEMALS
  // u.pos/u.v/u.reserve/u.fertig/rennT/rennFertig/done, und es faellt KEIN rr()-Aufruf an.
  // disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen diese Funktion mit jedem Frame
  // mit — nachgemessen bit-identische Rangtreue vor/nach dieser PR (0,825 rho je Spiel, s.
  // PR-Beschreibung). `sfx()` selbst ruft nachweislich nie `rr()` (Kommentar bei der
  // Definition) und ist ohne AudioContext ein stiller No-Op — derselbe Vertrag, mit dem
  // stepStaffel() oben schon Ton aus einer step*-Funktion ausloest.
  //
  // `vizNeigung` (Opus-Plan 9.2, Teil 2, "eine Bewegung, die Steigung und Abfahrt am Fahrer
  // zeigt") LIEST `gelaendeAn(u.pos)` — dieselbe Positions-Funktion, die `gelaendeFaktor()`
  // fuer die PHYSIK benutzt (s. dortiger Kommentar) — und schreibt daraus ausschliesslich
  // einen neuen, rein visuellen -1..1-Wert: positiv waehrend einer Steigung (Vorlehnung,
  // s. zeichneSpurt), negativ waehrend einer Abfahrt (aufrechtere Haltung), 0 sonst (Kurve,
  // Rampe, Ziel). Weich nachgezogen wie `vizErschoepft` zwei Zeilen weiter unten, damit der
  // Uebergang zwischen den Zonen kein harter Schnitt ist. `gelaendeFaktor()` selbst wird an
  // keiner Stelle veraendert — reiner Lesezugriff, wie `gelaendeAn()`s Kopfkommentar es fuer
  // jede andere Bahn ohnehin verspricht (dort `null`, hier also `vizNeigung` immer 0).
  //
  // SCHRITTLAENGE. `u.v` ist Bildschirm-Pixel je SIMULATIONSsekunde (s. stepSpurt:
  // `u.pos += u.v*dt/strecke`); typisch 110-135. ZF_SCHRITT_PX ist die Strecke, die ein
  // voller Laufzyklus zuruecklegt — 46 px ergeben bei v=130 rund 2,8 Zyklen je
  // ZUSCHAUsekunde, also etwa 170 Schritte je Minute: die Trittfrequenz, mit der ein
  // Mensch tatsaechlich laeuft. Gerechnet wird bewusst in ZUSCHAU-Sekunden
  // (`dt*zeitFaktor()`), nicht in Simulationssekunden: sonst zoege ZEIT_DEHNUNG
  // ["time-trial"]=4,38 den Zyklus um denselben Faktor in die Laenge und die Beine
  // schlichen wieder — derselbe Fehler in Gruen, nur eine Etage tiefer.
  const ZF_SCHRITT_PX=46;
  // PUSTE-RICHTUNG je Laeufer (Anteil von reserveMax je Sekunde, + = laedt auf), nur Anzeige, s. stepZeitfahren 3b.
  const zfPuste=new WeakMap();
  const zfPusteTrend=(u)=>{ const z=zfPuste.get(u); return z?z.trend:0; };
  // PFEILE MIT HYSTERESE (Opus-Review #1505): ▲/▼ springen an der Schwelle sonst im Sekundentakt
  // an und aus. Ein Pfeil geht erst bei der engeren Schwelle wieder aus als er an ging.
  const zfPusteSteigt=(u)=>{ const z=zfPuste.get(u); return !!(z&&z.steigt); };
  const zfPusteFaellt=(u)=>{ const z=zfPuste.get(u); return !!(z&&z.faellt); };
  function stepZeitfahren(dt,art){
    const dtSicht=dt*zeitFaktor();          // Sekunden, die der ZUSCHAUER erlebt
    for(const u of LAEUFER){
      if(u.vizSchritt==null){
        u.vizSchritt=(u.id||0)*2.3; u.vizErschoepft=0; u.vizRampe=0; u.vizNeigung=0;
        // TON-MERKER (A4, Opus-Plan 16.09. Abschnitt 5.1.b): vier reine Einmal-Kanten,
        // dasselbe Init-Muster wie staffelStartschussAn/vizZielGesehen bei stepStaffel.
        // `vizZone` haelt die zuletzt GESEHENE Gelaendeart fest (statt eines Booleans), weil
        // `bergauf` nur beim WECHSEL auf "steigung" feuern soll, nicht bei jedem Frame darin.
        u.vizStartTon=false; u.vizZone=null; u.vizZielTon=false; u.vizZzTonN=0;
      }
      // ---- 1. AUF DER STARTRAMPE? Reine Ablesung derselben Bedingung, die stepSpurt
      // oben zum Ueberspringen benutzt — hier nur, um die Figur stehen und das Panel
      // "startet in 3,4 s" zeigen zu lassen (s. renderZeitfahrenPanel/zeichneSpurt).
      const wartet=u.fertig==null && (u.startT||0)>rennT;
      u.vizRampe=wartet?Math.max(0,(u.startT||0)-rennT):0;
      // ---- 2. SCHRITTPHASE AUS DEM TEMPO. Wer steht (Rampe) oder im Ziel ist, tritt
      // nicht. Die Phase zaehlt in ZYKLEN, nicht in Bildern — zeichneSprite() rechnet sie
      // auf die Bildzahl des jeweiligen Blattes um (s. vizAniPhase dort), damit diese
      // Funktion nichts ueber Sprite-Blaetter wissen muss.
      const faehrt=!wartet && u.fertig==null;
      if(faehrt)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/ZF_SCHRITT_PX;
      // ---- START-TON (TON_KATALOG["time-trial"].start). Time-Trial ist die einzige Bahn
      // mit gestaffeltem Einzelstart (`startAbstand`, s. BAHN_ART["time-trial"]) — ein
      // Startsignal JE FAHRER ist deshalb die richtige akustische Entsprechung, nicht ein
      // einziges Rennstart-Signal wie bei stepStaffel. Ausloeser ist der Uebergang
      // "wartet"->"faehrt", nicht "vizRampe faellt auf 0": deckt so auch den ersten Fahrer
      // ab, dessen `startT` bereits <= dem allerersten `rennT` liegt und der `vizRampe`
      // deshalb nie ueber 0 sieht. `vizStartTon` haelt den Uebergang einmalig fest, exakt
      // wie `vizZielGesehen` bei stepStaffel.
      if(!u.vizStartTon && faehrt){ u.vizStartTon=true; sfx("time-trial","start"); }
      // ---- 3. ERSCHOEPFUNG, 0..1 (Chris Punkt 4: "ausdauer muss besser funktionieren").
      // Die Kraftreserve GIBT es laengst und sie wirkt laengst (u.leer senkt das Tempo in
      // tempoVon), sie war nur nirgends abzulesen: ein 4 px schmaler Balken unter den
      // Fuessen, bei zwoelf Laeufern auf einem Bild. `vizErschoepft` ist dieselbe Zahl,
      // nur als weiche 0..1-Groesse, an der zeichneSpurt die Figur sichtbar schwerer
      // werden laesst und das Fokus-Panel eine Prozentzahl zeigt. Weich nachgezogen
      // (dieselbe exp-Glaettung wie u.vizAnlauf in stepStaffel), damit der Uebergang
      // "geht noch" -> "ist leer" kein harter Schnitt ist.
      const anteil=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      const ziel=u.leer?1:Math.max(0,1-anteil/0.35);   // ab einem Drittel Restreserve sichtbar
      u.vizErschoepft+=(ziel-u.vizErschoepft)*(1-Math.exp(-dt/0.35));
      // ---- 3b. PUSTE-TREND (Rework 16.11., Chris: "wenn die Spieler keine Ausdauer mehr haben und dann
      // langsamer werden oder mal eine Pause machen, dass sich dann auch der Ausdauerbalken wieder
      // regenerieren kann"). Die SIMULATION erholt sich laengst (BAHN_ART["time-trial"].pusteRegen/
      // leerRegen/pusteFangen, Gutschrift in stepSpurt; scripts/miss-bahn-puste.mjs: 98 % der Laeufer
      // fangen sich mindestens einmal) -- der Balken zeigte nur die Hoehe, nie die RICHTUNG, und wer
      // unter 35 % faellt, taucht in der Seitenansicht kurz auf und verschwindet wieder. Hier nur die
      // Richtung als weiche Anzeigegroesse (Anteil von reserveMax je Sekunde, + = laedt auf); nichts
      // davon geht zurueck in u.reserve/u.leer/tempoVon. Liest u.reserve und schreibt NICHT auf den Laeufer, sondern
      // in eine WeakMap (zfPusteTrend): `rennFertig` ist das Protokoll von spiele() und wird samt allen Feldern des
      // Laeufers serialisiert -- ein neues viz*-Feld darauf haette den Wertungs-Fingerabdruck verschoben.
      let pz=zfPuste.get(u);
      if(!pz){ pz={vor:u.reserve,trend:0}; zfPuste.set(u,pz); }
      if(dt>0&&u.reserveMax>0){
        const d=(u.reserve-pz.vor)/u.reserveMax/dt;
        pz.trend+=(d-pz.trend)*(1-Math.exp(-dt/0.30));
        pz.steigt=pz.steigt?pz.trend>0.006:pz.trend>0.012;
        pz.faellt=pz.faellt?pz.trend<-0.02:pz.trend<-0.05;
      }
      pz.vor=u.reserve;
      // ---- 4. NEIGUNG, s. Kopfkommentar. `gelaendeAn()` ist dieselbe Funktion, die
      // `gelaendeFaktor()` fuer die Physik liest — hier nur zur Positionsbestimmung genutzt,
      // NICHT der Rueckgabewert von `gelaendeFaktor()` selbst (der ist bereits ein Tempo-
      // Multiplikator, kein Vorzeichen). Waehrend Rampe/Ziel bleibt das Ziel bei 0 (`faehrt`
      // ist dann false), niemand lehnt sich im Stand oder im Ziel.
      const zone=faehrt?gelaendeAn(u.pos):null;
      const zoneArt=zone?zone.art:null;
      // ---- BERGAUF-TON (TON_KATALOG["time-trial"].bergauf), an der KANTE, nicht am
      // Zustand: feuert nur BEIM WECHSEL auf "steigung", nicht in jedem Frame, waehrend die
      // Zone anhaelt (sonst ein Dauerton statt eines Ereignisses, derselbe Fehler, den die
      // Takeshi-Drossel in sfx() fuer ein anderes Symptom schon einmal beheben musste).
      if(zoneArt==="steigung" && u.vizZone!=="steigung")sfx("time-trial","bergauf");
      u.vizZone=zoneArt;
      const neigungZiel=zone&&zone.art==="steigung"?zone.staerke:zone&&zone.art==="abfahrt"?-zone.staerke:0;
      u.vizNeigung+=(neigungZiel-u.vizNeigung)*(1-Math.exp(-dt/0.4));
      // ---- ZWISCHENZEIT-TON (TON_KATALOG["time-trial"].zwischenzeit). `u.zz[]` fuellt
      // stepSpurt() weiter oben BEREITS in diesem Tick (bahnBewegung(dt) — und damit
      // stepZeitfahren — laeuft ganz am Ende von stepSpurt(), s. dortiger Aufruf): ein
      // reiner Lesezugriff auf ein Array, das eine ANDERE Funktion schreibt, genau der
      // "NUR gelesen, nie geschrieben"-Vertrag, den stepKuer() fuer u.aktuell/u.summe
      // vormacht. `vizZzTonN` zaehlt die bereits VERTONTEN Zwischenzeiten (nicht die
      // Streckenposition) — robust auch dann, wenn zwei Checkpoints im selben Frame faellen.
      if(art.zwischenzeiten && u.zz){
        const gesehen=u.zz.filter(v=>v!=null).length;
        if(gesehen>(u.vizZzTonN||0)){ u.vizZzTonN=gesehen; sfx("time-trial","zwischenzeit"); }
      }
      // ---- ZIEL-TON (TON_KATALOG["time-trial"].ziel), einmalig wie `vizZielGesehen` bei
      // stepStaffel. u.fertig selbst wird ausschliesslich von stepSpurt() gesetzt (s. dort)
      // — hier NUR gelesen, um den Uebergang zu erkennen.
      if(u.fertig!=null && !u.vizZielTon){ u.vizZielTon=true; sfx("time-trial","ziel"); }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): der `startAbstand`-Zweig des Zieleinlaufs aus stepSpurt() (Ticker mit vorlaeufigem Rang),
  // Aufruf dort an derselben Stelle als `if(BA().startAbstand)zeitfahrenZielMelden(u); else {...}`. Kein rr().
  function zeitfahrenZielMelden(u){
    const rang=bahnRangliste().reihe.findIndex(x=>x.id===u.id)+1;
    // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): nur die ersten
    // drei Ziel-Plaetze sind big -- sonst wird der Zieleinlauf wieder ein Protokoll
    // (Doc-Vorgabe Abschnitt 4.3.1: "Einzel: nur Platz 1-3").
    // KOMBINIERT (Merge #1093/#1095): kind="zieleinlauf" fuer den Highlight-Titel UND
    // stufe="ereignis" (wie feedEreignis()) fuer den Ticker/Protokoll-Filter --
    // feedEreignis() kennt keinen kind-Parameter, deshalb hier feed() direkt.
    feed(u.seite,u.n+" im Ziel — "+bahnZeitText(bahnZeitAnzeige(u))
      +", vorläufig Rang "+rang+" von "+LAEUFER.length+".",rang<=3,undefined,
      "zieleinlauf",undefined,undefined,"ereignis");
  }

  // PHASE 2 SCHRITT 2 (06.12.): Zwischenzeiten und Ampel-Messpunkte aus stepSpurt() (direkt nach dem Fortschritt des Ticks),
  // Aufruf dort als `if(BA().zwischenzeiten||BA().ampelPunkte)zeitfahrenMesspunkte(u,vor,dt);`; beide Abfragen
  // stehen hier unveraendert. Kein rr().
  function zeitfahrenMesspunkte(u,vor,dt){
    // ---- ZWISCHENZEITEN (Zeitfahren, Recherche Abschnitt 4.4). Reine Erfassung, kein
    // rr()-Aufruf, keine Rueckwirkung auf die Simulation — dieselbe Uebergangs-Pruefung
    // wie bei den fruehreren Hindernissen (`vor<h&&u.pos>=h`), nur ohne die Sturz-Logik
    // dahinter. Gespeichert wird die EIGENE Laufzeit (rennT minus Startzeit), nicht die
    // Rennuhr — sonst waere ein spaeter Gestarteter am Checkpoint scheinbar "langsamer".
    if(BA().zwischenzeiten){
      u.zz=u.zz||[];
      BA().zwischenzeiten.forEach((cp,ci)=>{
        if(u.zz[ci]==null&&vor<cp&&u.pos>=cp)u.zz[ci]=rennT-(u.startT||0);
      });
    }
    // J2 STILLE MESSPUNKTE (Time-Trial, Klasse A): dieselbe Uebergangs-Pruefung wie die
    // Zwischenzeiten darueber, eigenes Feld `u.mp`. Die Uebergangszeit wird innerhalb des
    // Ticks linear interpoliert, damit die Ampel nicht an der 1/60-s-Quantisierung kippt.
    // Reine Erfassung: kein rr(), nichts davon fliesst in tempoVon()/wert() zurueck.
    if(BA().ampelPunkte){
      u.mp=u.mp||[];
      const schritt=u.pos-vor;
      BA().ampelPunkte.forEach((cp,k)=>{
        if(u.mp[k]==null&&vor<cp&&u.pos>=cp)
          u.mp[k]=rennT-(u.startT||0)-(schritt>0?dt*(u.pos-cp)/schritt:0);
      });
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus bauSpurt() gezogen (nach dem Aufbau beider Seiten), Aufruf dort als
  // `if(art.startAbstand&&LAEUFER.length)zeitfahrenStartfolge(art);`. Kein rr(), schreibt nur u.startT.
  function zeitfahrenStartfolge(art){
    // E5 — STARTFOLGE "FAVORIT ZULETZT, TEAMS IM WECHSEL" (Chris, 14.10.,
    // docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 9, Frage E5, woertlich:
    // "ja favorit zuletzt -> fahrer aus den teams abwechselnd"). Das dreht die bisherige
    // Reihenfolge um — bisher startete der staerkste Fahrer je Team ZUERST (Platzhalter-Zeile
    // oben, `idx*2+seite` mit idx=Rang je Team, 0=bester) —, ohne das eine echte Antwort auf J1
    // (`docs/design/time-trial-nachtkonzept-03-10.md` Abschnitt 3.2) zu sein: Chris lehnte J1 am
    // 04.10. ab ("So lassen"), die Frage wurde fuer 5a (echtes Einzelzeitfahren) am 13.10. neu
    // gestellt und heute mit Ja plus einer Ergaenzung beantwortet, die J1 so nicht vorschlug
    // (dort: "Seitenwechsel wird aufgegeben, weil die Sortierung ueber beide Teams laeuft") —
    // Chris will die Teams dabei WEITER im Wechsel sehen, nicht einen reinen Gesamt-Sort.
    //
    // Begruendung aus der Empfehlung zu E5: "Ohne J1 ist ein echtes Einzelzeitfahren nach dem
    // ersten Zieleinlauf entschieden (Hot-Seat-Wechsel Median 0)" — der zuerst gestartete
    // Fahrer ist meist der Favorit und faehrt gegen eine Zeit, die noch niemand gesetzt hat;
    // danach verlieren alle anderen nur noch. Jetzt faehrt der GESAMT-FAVORIT (hoechste `eig`
    // ueber BEIDE Teams) als Letzter — gegen eine Bestzeit, die bereits auf der Tafel steht.
    //
    // ALGORITHMUS. (1) Favorit = Laeufer mit der hoechsten `eig` ueber das ganze Feld, er bekommt
    // IMMER den letzten Startplatz. (2) Die uebrigen werden je Team aufsteigend nach `eig`
    // sortiert (schwaechster zuerst) und dann im Teamwechsel zusammengefuehrt — abwechselnd das
    // naechste (schwaechste verbleibende) Mitglied des Teams, das NICHT zuletzt an der Reihe war;
    // ist dieses Team leer, bleibt nur das andere (kann bei ungleich grossen Aufstellungen
    // vorkommen, s. `gastGesetzt`/`gesetzt` oben) — dann eben zwei Starts desselben Teams
    // hintereinander, nicht vermeidbar. Mit den hier ueblichen 6 gegen 6 ist das irrelevant: die
    // Abwechslung ist lueckenlos, und weil dem Favoriten vorher genau ein Startplatz (der letzte)
    // entzogen wurde, bleiben in seinem Team nach dem Merge-Schritt eines WENIGER Namen als im
    // anderen — der letzte Platz VOR dem Favoriten faellt dadurch immer dem ANDEREN Team zu, nie
    // demselben Team zweimal in Folge am Ende.
    //
    // REINE STARTREIHENFOLGE, KEINE SIMULATIONSAENDERUNG (wie beim letzten Startfolge-Umbau
    // 13.09., s. Kommentar am Platzhalter oben): `L.startT` ist nur der Zeitpunkt, ab dem ein
    // Laeufer von der Rampe darf; gewertet wird `bahnZeit()` = `u.fertig-u.startT`, die GEFAHRENE
    // Zeit. Kein Fahrer liest einen anderen (`schatten:false, tackle:false` bei Time-Trial, s.
    // `vordermann()`), `formTag` wird oben in fester Reihenfolge gezogen, unabhaengig von
    // `startT` — wer welchen der zwoelf exakten Werte `0, startAbstand, 2*startAbstand, ...`
    // bekommt, aendert an dessen eigener Physik nichts. Es bleibt nur dieselbe
    // Tick-Quantisierung am Startgatter, die der letzte Startfolge-Umbau schon auf 0,003
    // (innerhalb der Kader-Spannweite) bezifferte — hier mit `miss-alle-disziplinen.mjs 24
    // time-trial` vor/nach erneut nachgemessen, s. PR-Beschreibung.
    const favorit=LAEUFER.reduce((a,b)=>b.eig>a.eig?b:a);
    const rest=LAEUFER.filter(u=>u!==favorit);
    const jeTeam=new Map();
    for(const u of rest){
      if(!jeTeam.has(u.seite))jeTeam.set(u.seite,[]);
      jeTeam.get(u.seite).push(u);
    }
    for(const liste of jeTeam.values())liste.sort((a,b)=>a.eig-b.eig);   // je Team schwach->stark
    const teams=[...jeTeam.keys()];
    const reihenfolge=[]; let letztesTeam=null;
    while(reihenfolge.length<rest.length){
      let kandidaten=teams.filter(t=>jeTeam.get(t).length&&t!==letztesTeam);
      if(!kandidaten.length)kandidaten=teams.filter(t=>jeTeam.get(t).length);
      let bestT=kandidaten[0];
      for(const t of kandidaten)if(jeTeam.get(t)[0].eig<jeTeam.get(bestT)[0].eig)bestT=t;
      reihenfolge.push(jeTeam.get(bestT).shift());
      letztesTeam=bestT;
    }
    reihenfolge.push(favorit);
    const abstand=art.zeitfahren?bahnZfStrecke.startAbstand:art.startAbstand;
    reihenfolge.forEach((u,i)=>{u.startT=i*abstand;});
  }

