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
    // KOMMENTAR (70-02, nur Anzeige und Ton): Start, Ueberholen, Zielgerade, Bestzeit, knappes Ende aus dem Rennen ablesen
    kommentarZeitfahrenBeobachten();
    zfSwSchritt();   // 64-11: Schwaeche, Einbruch-Moment, Rufe, Jubel (nur Anzeige)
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
    if(zfRfAn()){   // 61-12 (R3): Rundfahrt = Startfolge nach Slots der Aufstellung (Zeitfahren: Einzelstart Slot 1 zuerst, Feld: Raster), nie nach Eignung
      const folge=zfRfSlotFolge(LAEUFER), ab=art.zeitfahren?bahnZfStrecke.startAbstand:art.startAbstand;
      folge.forEach((u,i)=>{u.startT=i*ab;});
      zfRfRasterSetzen(LAEUFER);
      return;
    }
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

  // ============ BAHN-KONTAKT (H4b, 13.12., lib/resolve/bahn-kontakt.ts, docs/design/zeitfahren-benchmark-h4-konzept-13-12.md) ============
  // Zeitfahren: wer einholt, trifft den Eingeholten (Begegnung). Der Vordere macht Platz, macht die Tuer zu oder wird gerempelt; ein
  // erfolgreicher Rempler schiebt ihn von der Strecke (Rausschub) und er laeuft erst weiter, wenn er an der Stelle, wo er rausflog, wieder
  // auf dem Weg steht (Sperre am Ausgangspunkt, u.pos bleibt). Auf der Bruecke kann der Rempler ihn in die Lava stuerzen: Tod-Pose, nach
  // 2,5 s Wiedereinstieg am Brueckenkopf. Wer in der Naehe ist und zum Team gehoert, kann helfen (Hochziehen): die Sperre des Geholfenen
  // wird kuerzer, der Helfer steht kurz, und ein Teil des Zeitgewinns wird ihm als Impact gutgeschrieben (zfKontaktSupportPunkte, gelesen
  // von bahnRangliste -- dieselbe Funktion fuer Anzeige und Buchung). Die Zeit kommt aus der Sperre, nie aus einem Zufallstext.
  //
  // GATE: nur mit `zfKoAn` (Stempel `seasonState.bahnKontakt` = "neu" ueber `formatByDisciplineId.bahnKontakt`, oder Messhebel
  // `bahnKontakt("neu")`). Ohne Gate ist jede Zeile unten wirkungslos und kein rr() faellt an: Wertung bit-gleich zu vorher. Zustand der
  // Laeufer nur in WeakMaps (zfKoU, zfKoAttr), nie am Laeufer-Objekt (rennFertig wird hash-serialisiert).
  // GEWICHTE: nicht die Matrix, sondern eigene Rezepte (Override-Weg wie spiel-eignung-overrides.ts). Lesart: die Matrix gibt dem Zeitfahren
  // Power 5 + Torment 3 = 8 von 100 (zusammen); die Kontakt-Rezepte nutzen Power und Torment ZUSAMMEN hoechstens 8 je Rezept (Summe <= 8, kein
  // Rezept ueber der Matrix-Summe), der Rest Dexterity/Awareness/Intelligence (Kontakt ist Linie und Blick, nicht Kraft). Den hoechsten Kraftanteil
  // hat STOSS (Power 4 + Torment 4 = 8), alle anderen liegen darunter.
  // ECHTE NAEHE (Chris, 13.12.: "die Interaktion kann nur stattfinden, wenn die Charaktere beieinander stehen"; gilt fuer Tackle, Sturz, Hilfe und spaeter Windschatten):
  // eine Interaktion gibt es nur, wenn beide Figuren in der Rechnung UND im Bild direkt beieinander sind (gleiche Streckenposition innerhalb `naeheM` Weltmetern, 1,4 m = unter einer Koerperlaenge und im Bild
  // hoechstens eine Figurenhoehe, Grenze des Sicht-Waechters lib/battle/sicht-waechter.ts) und der Angreifer von hinten aufschliesst (schneller als der Vordere). Auch an der Bruecke und beim Helfen gilt dasselbe Mass.
  const ZF_KO=Object.freeze({weltM:164, naeheM:1.4, hilfeM:1.4, bruecke:Object.freeze([0.4837,0.5423]), pause:6, supportAnteil:0.35,
    sturzAnzS:2.5, stossNeigung:1.5, kehreFaktor:0.8, bruckeNaeheM:1.4});
  // KONTAKT-NAEHE IN ECHTEN METERN (Stempel zeitfahrenKontaktNaehe, 20.12.; nur Rundfahrt, Flag zfKnFlag in 61-12): die Naehe-Grenzen oben waren auf die Karte des Hoellenschlunds (164 m) geeicht, die Etappen der Rundfahrt sind
  // aber 130 bis 290 m lang und die Feld-Etappen haben mehrere Spuren nebeneinander. Folge: Kontakte bei 2,3 m Laengsabstand und bis 4,6 m Bodenabstand, im Bild mehr als eine Figurenhoehe auseinander (Sicht-Waechter rot).
  // Mit dem Stempel gilt: Laengsabstand in Metern der echten Strecke (zfRfL) UND Abstand der Fuesse auf dem Boden hoechstens `fussM` (eine Koerperlaenge, wie der Waechter). Ohne Stempel: Zeichen fuer Zeichen wie vorher.
  const ZF_KN=Object.freeze({fussM:2.0, bildE:1.5});
  const zfKnAn=()=>zfRfAn()&&zfKnFlag;
  const zfKoMeter=()=>zfKnAn()?zfRfL():ZF_KO.weltM;
  const zfKoFussOk=(a,b)=>{
    if(!zfKnAn())return true;
    const p=zfRfFuss(a), q=zfRfFuss(b); if(Math.hypot(p[0]-q[0],p[1]-q[1])>ZF_KN.fussM)return false;
    if(zfRfEcht()||zfIso()){ const w=zfRfEcht()?zfSimWelt():undefined, f=zfIsoFuss(a,-1,w), g=zfIsoFuss(b,-1,w), x=zfIsoZiel(f.gx,f.gy,f.h), y=zfIsoZiel(g.gx,g.gy,g.h); if(Math.hypot(x[0]-y[0],y[1]-x[1])>ZF_KN.bildE)return false; }   // am Hang: auch die Hoehe zaehlt, im Bild hoechstens eine Figurenhoehe (1,82 Einheiten, 1,5 als Grenze: die Entzerrung des Pulks verschiebt gezeichnete Figuren noch etwas)
    return true;
  };
  // EIN BILD, EIN KONTAKT (Stempel zeitfahrenKontaktNaehe): die Kamera hält einen Kontakt (Halt ZF_KO_HALT). Ein zweiter Kontakt eines ANDEREN Paares, das nicht im selben Bild steht (Fuss-Mitte weiter als `bildM` vom
  // Paar des Halts), beginnt erst, wenn der Halt vorbei ist (er wird im naechsten Schritt wieder geprueft, solange das Paar noch nahe ist). Nur Rechnung und Boden, nie Kamera oder Anzeige: Live und Quick-Sim bleiben gleich.
  const ZF_KN_BILD_M=4.0;
  function zfKnFreiFuer(a,b){
    const k=zfKoR&&zfKoR.knHalt; if(!k||rennT>=k.bis||a===k.a||a===k.b||b===k.a||b===k.b)return true;
    const m=(x,y)=>{ const p=zfRfFuss(x), q=zfRfFuss(y); return [(p[0]+q[0])/2,(p[1]+q[1])/2]; }, c=m(a,b), h=m(k.a,k.b);
    return Math.hypot(c[0]-h[0],c[1]-h[1])<=ZF_KN_BILD_M;
  }
  // ANSCHIEBEN NUR VON DIREKT DAHINTER ODER DANEBEN (Stempel sozialBaustein, 23.12.): die Fuesse hoechstens `fussM` auseinander (laengs UND seitlich zusammen) und niemand steht dazwischen. Sonst wartet das Paar:
  // die Begegnung wird nicht verbraucht und im naechsten Schritt wieder geprueft (dieselbe Gluckszahl). Rechnung am Boden, nie Kamera oder Anzeige (Live und Quick-Sim gleich).
  const ZF_SCHUB=Object.freeze({fussM:1.2, dazwischenM:0.5});
  const zfKoBoden=(u)=>zfKnAn()?zfRfFuss(u):[u.pos*zfKoMeter(),((u.bahnZ+0.5)/BAHNEN_N()-0.5)*1.9];
  function zfKoSchubOk(a,b){
    const p=zfKoBoden(a), q=zfKoBoden(b), vx=q[0]-p[0], vy=q[1]-p[1];
    if(Math.hypot(vx,vy)>ZF_SCHUB.fussM)return false;
    const l2=vx*vx+vy*vy||1e-9;
    for(const o of LAEUFER){
      if(o===a||o===b||o.fertig!=null||o.raus||(o.startT||0)>rennT)continue;
      const r=zfKoBoden(o), t=((r[0]-p[0])*vx+(r[1]-p[1])*vy)/l2;
      if(t>0.15&&t<0.85&&Math.hypot(r[0]-p[0]-t*vx,r[1]-p[1]-t*vy)<ZF_SCHUB.dazwischenM)return false;
    }
    return true;
  }
  // Schiebt `u` gerade jemanden an? Gibt den Angeschobenen zurueck (die Anzeige haelt die beiden beisammen, 61-09).
  const zfKoSchiebt=(u)=>{ const z=zfKoAn&&sozAn()?zfKoU.get(u):null; return z&&z.rest>0&&z.art==="schiebt"?z.partner:null; };
  // Fortschritt der Sperre 0..1 fuer BILD und Fuss: die Hilfe kuerzt `rest` auf einen Schlag (Wertung), im Bild soll der Getroffene aber nicht in einem Schritt ueber die Wegkante springen: mit dem Stempel holt
  // der gezeigte Fortschritt nach der Hilfe mit dem Dreifachen der natuerlichen Geschwindigkeit auf (nur Anzeige und Fuss, WeakMap, nichts am Laeufer). Ohne Stempel genau wie vorher.
  const zfKnAnz=new WeakMap();
  const zfKoP=(u,z)=>{ const p=1-z.rest/Math.max(1e-6,z.dauer); if(!zfKnAn())return p; const k=zfKnAnz.get(u); return k&&rennT>=k.t0?Math.min(p,k.p0+(rennT-k.t0)/Math.max(1e-6,z.dauer)*3):p; };   // rennT<t0: Rest aus der vorigen Etappe (rennT beginnt neu) - sonst p<0, negativer Ellipsen-Radius, Bild steht (22.12.)
  const ZF_KO_REZEPT=Object.freeze({
    LUECKE:Object.freeze({dexterity:40,awareness:34,intelligence:20,power:3,torment:3}),
    TUER:Object.freeze({awareness:40,dexterity:30,intelligence:22,power:4,torment:4}),
    STOSS:Object.freeze({dexterity:30,awareness:24,intelligence:20,speed:10,power:4,torment:4}),
    HALT:Object.freeze({dexterity:36,awareness:30,intelligence:14,stamina:12,power:8}),
    HILFE:Object.freeze({intelligence:36,awareness:30,dexterity:20,stamina:10,power:4})
  });
  let ZF_KO_EXPLIZIT=null, zfKoAn=false, zfKoR=null, ZF_KO_TEST=null;   // ZF_KO_TEST: nur die Probe (bahnKontaktProbe) erzwingt Rempler/Sturz/Hilfe
  const zfKoU=new WeakMap(), zfKoAttr=new WeakMap();
  // REGIE-HALT (nur Anzeige, 13.12., Chris: "es steht da, aber ich sehe keinen Tackle"): ein erfolgreicher Rempler oder Lava-Sturz haelt die Kamera auf Angreifer UND
  // Opfer (harter Schnitt, nah), solange Anzeige-Sekunden ZF_KO_HALT laufen; die Auto-Regie (J2 in 60-01, Schnittsperre in 61-09) darf dann nicht dazwischenfunken.
  // Nur im Auto-Modus: wer selbst einen Laeufer angeklickt hat, behaelt seine Kamera. Liest und schreibt keine Wertung (bahnFokus liest sie nicht), kein rr().
  const ZF_KO_HALT=Object.freeze({raus:2.6, sturz:3.2, abprall:1.8, anschieben:2.2, hilfe:2.2});
  let zfKoSchnitt=null, zfKoVersatzAus=false;
  const ZF_KO_TAUMEL_S=1.8, zfKoTaumelN=new WeakMap();   // Anzeige: Angreifer -> {t0,dauer (Rennsekunden),b}; nur Bild, kein Feld am Laeuferobjekt (Fingerabdruck)
  function zfKoWaehlen(){
    if(ZF_KO_EXPLIZIT!=null)return ZF_KO_EXPLIZIT==="neu"||ZF_KO_EXPLIZIT==="qaabprall"||/^qa\d*$/.test(ZF_KO_EXPLIZIT);
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.bahnKontakt;
    return f==="neu"||zfAbAn();   // S2 (61-13): mit dem Stempel streckenAbschnitte laeuft das Kontakt-System immer (Engstelle, Eis)
  }
  // QA-Aufnahme (nur Messhebel bahnKontakt("qa"), nie im Spiel): jede ECHTE Begegnung (Abstand wie im Spiel, `naeheM`) mit einem Gegner wird zum erfolgreichen Rempler, auf der Bruecke zum Sturz,
// jede Begegnung im eigenen Team zum Anschieben -- derselbe Rechenweg, nur ohne Wuerfel, damit ein Tackel- und ein Support-Moment im Bild zu sehen sind.
// Seit 13.12. (Fehler "Lolli rausgetackelt von Rahel bei 24 % zu 3 %") erzeugen qa, qa1, qa2, qa3 ... alle nur echte Naehe; die Zahl hinter "qa" ist wirkungslos (alte Aufnahme-Skripte laufen weiter).
const ZF_KO_QA=Object.freeze({stoss:true,sturz:true,hilfe:true,team:true});
// Messhebel "qaabprall" (14.12., nur Aufnahme, nie im Spiel): wie qa, aber jeder Rempler MISSLINGT -- damit der sichtbare Abprall im Bild aufgenommen werden kann (bei qa gelingt jeder Angriff).
const ZF_KO_QA_ABPRALL=Object.freeze({stoss:true,sturz:false,hilfe:true,team:true,abprall:true});
const zfKoT=()=>ZF_KO_TEST||(ZF_KO_EXPLIZIT==="qaabprall"?ZF_KO_QA_ABPRALL:(ZF_KO_EXPLIZIT&&/^qa\d*$/.test(ZF_KO_EXPLIZIT)?ZF_KO_QA:null));
const zfKoSk=(u,name)=>{ const a=zfKoAttr.get(u); return a?mische({a},ZF_KO_REZEPT[name])/100:0.5; };
  const zfKoDS=()=>ZEIT_DEHNUNG["time-trial"];
  // Engstelle: die Bruecke (kein Platz) und die Kehren (enge Kurven, halbe Neigung). Sonst ist der Weg breit.
  function zfKoEngstelle(pos){
    if(pos>=ZF_KO.bruecke[0]&&pos<=ZF_KO.bruecke[1])return "bruecke";
    const z=gelaendeAn(pos); return z&&z.art==="kurve"?"kehre":null;
  }
  function zfKontaktBauen(art){
    zfKoAn=!!(art.zeitfahren&&LAEUFER.length&&zfKoWaehlen());
    zfKoSchnitt=null; zfKoVersatzAus=false;
    zfKoR={saat:0,begegnungen:0,platz:0,tuer:0,ueberholt:0,rempler:0,abgeprallt:0,rausschub:0,stuerze:0,hilfen:0,verlustS:0,paarAktiv:new Map(),paarN:new Map(),log:[]};
    if(!zfKoAn)return;
    zfKoR.saat=Math.floor(rr()*1e6);
    const jeSeite=[];
    for(const u of LAEUFER)(jeSeite[u.seite]||(jeSeite[u.seite]=[])).push(u);
    for(const l of jeSeite){ if(!l)continue; l.sort((a,b)=>(a.startT||0)-(b.startT||0)); l.forEach((u,i)=>zfKoU.set(u,{nr:i,rest:0,dauer:0,art:null,f:1,pos0:0,pos1:0,vorz:1,supSim:0})); }
  }
  const zfKoTempo=(u)=>{ const z=zfKoU.get(u); return z&&z.rest>0?z.f:1; };
  // Sperre in ANZEIGE-Sekunden `dauerS` mit Tempofaktor f (0 = steht); verloren geht dauerS*(1-f).
  function zfKoSperre(u,z,art,dauerS,f){
    // Regie (nur Anzeige, bahnFokus liest keine Wertung): die Kamera schneidet auf den Getackelten, Gestuerzten bzw. Geholfenen.
    if((art==="raus"||art==="sturz"||art==="geschoben")&&bahnFokusAuto){ bahnFokus=u.id; ttRegieSeit=rennT; }
    zfKnAnz.delete(u);     z.art=art; z.f=f; z.dauer=dauerS/zfKoDS(); z.rest=z.dauer; z.pos0=u.pos; z.pos1=u.pos;
    zfKoR.verlustS+=dauerS*(1-f);
  }
  function zfKontaktSchritt(dt){
    const R=zfKoR, DS=zfKoDS();
    if(zfSchiriAn())zfSchiriSchritt(dt);   // 61-14: der Schiri laeuft mit, Ausgeschiedene kommen am Rennende als Letzte in die Zielreihenfolge (ohne Stempel sofort zurueck)
    for(const u of LAEUFER){
      const z=zfKoU.get(u); if(!z||z.rest<=0)continue;
      z.rest-=dt;
      if(z.rest<=0){ z.rest=0; if(z.art==="sturz")u.pos=z.pos1; z.art=null; z.f=1; }
    }
    const KOM=zfKoMeter(), NAEHE=ZF_KO.naeheM/KOM, fahrend=(u)=>u.fertig==null&&!u.raus&&(u.startT||0)<=rennT;   // raus: nur ein Platzverweis (61-14) setzt es im Zeitfahren
    // Eine Begegnung je Annaeherung: das Paar ist gesperrt, bis der Verfolger vorbei ist oder sich wieder mehr als die doppelte Naehe loest.
    for(const [key,p] of R.paarAktiv){ const g=p.b.pos-p.a.pos; if(g<0||g>2*NAEHE||p.a.fertig!=null||p.b.fertig!=null)R.paarAktiv.delete(key); }
    for(const a of LAEUFER){
      if(!fahrend(a)||a.pos<zfRfKontaktAb()||a.pos>0.97)continue;
      const za=zfKoU.get(a); if(!za||za.rest>0)continue;
      let b=null, bg=1;
      for(const o of LAEUFER){
        if(o===a||!fahrend(o))continue;
        if(zfAbsListe&&zfAbsSpuren(o.pos)<=2)continue;   // S2: an Engstelle und Nadeloehr gilt die Stau- und Tackle-Regel (61-13), nicht die allgemeine Begegnung
        const g=o.pos-a.pos, grenze=zfKoEngstelle(o.pos)==="bruecke"?ZF_KO.bruckeNaeheM/KOM:NAEHE;
        if(g>0&&g<grenze&&g<bg&&zfKoFussOk(a,o)){ b=o; bg=g; }
      }
      if(!b||(zfKnAn()&&!zfKnFreiFuer(a,b)))continue;
      const zb=zfKoU.get(b); if(!zb||zb.rest>0||!((a.v||0)>(b.v||0)))continue;
      const key=a.id*64+b.id; if(R.paarAktiv.has(key))continue;
      R.paarAktiv.set(key,{a,b});
      zfKoBegegnung(a,b,za,zb);
    }
  }
  function zfKoBegegnung(a,b,za,zb){
    const R=zfKoR, DS=zfKoDS();
    const pk=za.nr*8+zb.nr, n=(R.paarN.get(pk)||0)+1; R.paarN.set(pk,n); R.begegnungen++;
    // Gepaarte Gluckszahl: Heim-Starter Nr. n und Gast-Starter Nr. n bekommen an derselben Stelle dieselbe Zahl (nur Startnummern und Spielsaat).
    const g=(k)=>kernHash(R.saat+k*131,za.nr*8+zb.nr,n);
    const pa=kontaktProfil(null,a.pers), pb=kontaktProfil(null,b.pers);
    const eng=zfKoEngstelle(b.pos), lu=zfKoSk(a,"LUECKE"), tu=zfKoSk(b,"TUER"), st=zfKoSk(a,"STOSS"), ha=zfKoSk(b,"HALT");
    const stossP=eng?(pa.kb/100)*(ZF_KO.stossNeigung-0.5*pa.di/100)*(eng==="bruecke"?1:ZF_KO.kehreFaktor)*(1+zfSoz(a,b,"angreifen"))*zfChaStoss(a,b):0;   // Sozial-Baustein: Rivalen rempeln eher, Freunde seltener
    const klemme=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const ereignis=(art,extra)=>R.log.push({t:+rennT.toFixed(3),art,a:a.n,b:b.n,pos:+b.pos.toFixed(4),abstandM:+((b.pos-a.pos)*zfKoMeter()).toFixed(2),...(extra||{})});
    const T=zfKoT();
    // MANNSCHAFT: kein Rempler gegen den eigenen Mann. Am Anstieg oder an der Engstelle schiebt der Schnellere den Langsameren an (Support),
    // sonst macht der Vordere Platz.
    if(a.seite===b.seite&&!(T&&!T.team)){
      const art=gelaendeAn(b.pos), hs=zfKoSk(a,"HILFE");
      if((T||(art&&art.art==="steigung")||eng)&&(T||g(1)<Math.max(0.15,Math.min(0.9,0.25+0.9*(hs-0.3)+zfSoz(a,b,"helfen")+zfChaHilfe(a))))){
        if(sozAn()&&!zfKoSchubOk(a,b)){ R.paarAktiv.delete(a.id*64+b.id); R.paarN.set(pk,n-1); R.begegnungen--; return; }   // noch nicht dahinter oder daneben: warten
        za.partner=b;
        const dauerS=3, f=1.15, gewinnS=dauerS*(1-1/f);
        zfKoSperre(b,zb,"geschoben",dauerS,f); zfKoSperre(a,za,"schiebt",dauerS,1-0.5*gewinnS/dauerS);
        za.supSim+=gewinnS/DS; R.hilfen++;
        zfKoSchnittSetzen(a,b,"anschieben"); zfSupportKarteMerken(a,b,"anschieben");   // 20.12.: zuerst die Kamera, dann die Karte (feed zeigt sie nicht selbst, der Takt wartet auf beide im Bild)
        feed(a.seite,a.n+" schiebt "+b.n+" an"+zfBzZusatz(a,b)+".",true,"Support +"+gewinnS.toFixed(1).replace(".",",")+" s für "+b.n,"support");
        ereignis("anschieben",{gewinnS:+gewinnS.toFixed(2)});
        zfBzKontakt(a,b,"anschieben");   // B3b: Kamera zuerst, dann Faden/Einblender nur wenn der Halt dasselbe Paar zeigt
      } else { R.platz++; zfKoSperre(b,zb,"platz",0.24,0.5); ereignis("platz"); }
      return;
    }
    if(T?T.stoss:g(2)<stossP){
      // REMPLER an der Engstelle
      R.rempler++;
      const pE=klemme(0.5+2.5*(st-ha),0.08,0.92);
      if(T?!T.abprall:g(3)<pE){
        const rivalen=sozAn()&&zfBzPaarWert(a,b)<0;   // Rivalen-Rempler: eigener Moment, die Hilfe legt keine zweite Meldung darueber
        if(rivalen)zfSupportKarteEnde();
        zfKoSperre(a,za,"stoss",0.3,0.5);
        const sturz=eng==="bruecke"&&(T?T.sturz:g(4)<klemme(0.2+1.5*(st-ha),0.05,0.4));
        zb.vorz=g(6)<0.5?1:-1;
        if(sturz){
          R.stuerze++; zfKoSperre(b,zb,"sturz",ZF_KO.sturzAnzS,0); zb.pos1=ZF_KO.bruecke[0];
          const verlorenM=Math.max(0,(b.pos-ZF_KO.bruecke[0])*ZF_KO.weltM);
          kommentarEreignis("zf_sturz",{name:b.n,von:a.n});   // Kommentar (70-02): nur Ton
          ereignis("sturz",{verlorenM:+verlorenM.toFixed(1)});
          zfKoSchnittSetzen(a,b,"sturz"); zfBzKontakt(a,b,"sturz");
          if(!zfSchiriKontakt(a,b,"sturz",b.n+" stürzt von der Brücke"))feed(b.seite,b.n+" stürzt von der Brücke "+zfGefahr().fall+" — "+a.n+" hat gerempelt"+zfBzZusatz(a,b)+".",true,"Wiedereinstieg am Brückenkopf nach "+ZF_KO.sturzAnzS.toFixed(1).replace(".",",")+" s","lavasturz");   // eine Meldung je Moment: pfeift der Schiri, traegt sein Einblender den Vorfall
        } else {
          R.rausschub++;
          const d=klemme(0.8+1.4*(0.75-ha),0.8,1.5);
          zfKoSperre(b,zb,"raus",d,0);
          kommentarEreignis("allg_foul",{name:a.n,gegen:b.n});   // Kommentar (70-02): nur Ton
          ereignis("raus",{dauerS:+d.toFixed(2)});
          zfKoSchnittSetzen(a,b,"raus"); zfBzKontakt(a,b,"raus");
          if(!zfSchiriKontakt(a,b,"raus",b.n+" raus · −"+d.toFixed(1).replace(".",",")+" s"))feed(b.seite,b.n+" wird von "+a.n+" von der Strecke getackelt"+zfBzZusatz(a,b)+".",true,"Weiter an der Stelle des Tackles · −"+d.toFixed(1).replace(".",",")+" s","rausgetackelt");
        }
        zfKoHilfe(b,zb,g(5),rivalen);
      } else {
        R.abgeprallt++; zfKoSperre(a,za,"abprall",0.6,0);
        ereignis("abprall");
        // SICHTBARER ABPRALL (nur Anzeige, 14.12., Chris: "nicht jeder Angriff gelingt, der Angreifer kann auch aus dem Gleichgewicht geraten"): Angreifer taumelt kurz zurueck, Funken am Aufprall,
        // Einblender; Sperre und Wertung bleiben, wie sie waren (0,6 s Stillstand).
        zfKoTaumelN.set(a,{t0:rennT,dauer:ZF_KO_TAUMEL_S/zfKoDS(),b});
        zfKoSchnittSetzen(a,b,"abprall"); zfBzKontakt(a,b,"abprall");
        if(!zfSchiriKontakt(a,b,"abprall",a.n+" prallt ab"))feed(a.seite,a.n+" prallt an "+b.n+" ab"+zfBzZusatz(a,b)+".",true,"Angriff misslungen · "+a.n+" taumelt kurz","abprall");   // Sicht-Waechter (Kamera): auch der misslungene Angriff ist ein Koerperkontakt, Angreifer und Vorderer bleiben im Bild
      }
      return;
    }
    const wP=pb.aw/100*0.5, wT=wP+pb.kb/100*0.45, x=g(1);
    if(x<wP){
      R.platz++; zfKoSperre(b,zb,"platz",0.24,0.5); ereignis("platz");
    } else if(x<wT){
      R.tuer++;
      const kost=klemme(0.5+2.0*(tu-lu),0,1.0);
      if(kost>0)zfKoSperre(a,za,"tuer",kost/0.6,0.4);
      zfKoSperre(b,zb,"tuer",0.2/0.6,0.4);
      ereignis("tuer",{kostS:+kost.toFixed(2)});
    } else {
      R.ueberholt++;
      const kost=klemme(0.3-1.2*(lu-0.5),0,0.6);
      if(kost>0)zfKoSperre(a,za,"linie",kost/0.6,0.4);
      ereignis("ueberholt",{kostS:+kost.toFixed(2)});
    }
  }
  // Wer in der Naehe ist und zum Team gehoert, kann den Gestuerzten/Rausgeschobenen hochziehen: seine Sperre schrumpft um `anteil`,
  // der Helfer steht ein Stueck davon, und die Zeit, die der Geholfene spart, wird dem Helfer als Support-Impact gutgeschrieben.
  function zfKoHilfe(b,zb,gl,leise){   // leise: nur Ticker, keine Meldung und keine Karte (der Rivalen-Rempler behaelt seinen Moment)
    const DS=zfKoDS();
    let h=null, hd=1e9;
    for(const o of LAEUFER){
      if(o===b||o.seite!==b.seite||o.fertig!=null||(o.startT||0)>rennT)continue;
      const zo=zfKoU.get(o); if(!zo||zo.rest>0)continue;
      const d=Math.abs(o.pos-b.pos); if(d<ZF_KO.hilfeM/zfKoMeter()&&d<hd&&zfKoFussOk(o,b)){ h=o; hd=d; }
    }
    if(!h)return;
    const hs=zfKoSk(h,"HILFE"), p=Math.max(0.15,Math.min(0.9,0.2+0.9*(hs-0.3)+zfSoz(h,b,"helfen")+zfChaHilfe(h)));   // Sozial-Baustein: Freunde ziehen eher hoch
    const T=zfKoT(); if(!(T?T.hilfe:gl<p))return;
    const anteil=0.25+0.5*hs, gewinnS=zb.rest*DS*anteil, zo=zfKoU.get(h);
    if(zfKnAn())zfKnAnz.set(b,{p0:1-zb.rest/Math.max(1e-6,zb.dauer),t0:rennT});
    zb.rest=zb.rest*(1-anteil);   // dauer bleibt: der Geholfene springt im Bild ein Stueck Richtung Rueckweg
    zfKoSperre(h,zo,"hilft",0.45*gewinnS,0);
    zo.supSim+=gewinnS/DS; zfKoR.hilfen++;
    zfKoR.log.push({t:+rennT.toFixed(3),art:"hilfe",a:h.n,b:b.n,abstandM:+(Math.abs(h.pos-b.pos)*zfKoMeter()).toFixed(2),gewinnS:+gewinnS.toFixed(2)});
    if(!(zfKoSchnitt&&rennT<zfKoSchnitt.bis))zfKoSchnittSetzen(h,b,"hilfe");
    if(!leise)zfSupportKarteMerken(h,b,"hilfe");   // 20.12.: Karte erst, wenn Helfer und Geholfener im Bild stehen (laeuft ein anderer Halt, wartet sie darauf oder verfaellt)
    feed(h.seite,h.n+" zieht "+b.n+" wieder hoch"+zfBzZusatz(h,b)+".",!leise,"Support +"+gewinnS.toFixed(1).replace(".",",")+" s für "+b.n,"support");
    zfBzKontakt(h,b,"hilfe");   // ein laufender Halt (Sturz/Rausschub) bleibt, die Hilfe steht ohnehin im selben Bild
  }
  // Impact-Gutschrift des Helfers in Punkten der Zeitfahr-Wertung (bahnRangliste): der Teil des Zeitgewinns, im selben Mass wie die Margin-Punkte.
  function zfKontaktSupportPunkte(u,zeitSpanne,N,marginAnteil){
    const z=zfKoAn?zfKoU.get(u):null;
    return z&&z.supSim>0&&zeitSpanne>0?ZF_KO.supportAnteil*marginAnteil*(N-1)*z.supSim/zeitSpanne:0;
  }
  // Anzeige: wo steht der Laeufer im Rausschub/Sturz (quer in Metern ueber die Wegkante hinaus, Absenkung in Metern); null = auf dem Weg.
  function zfKontaktVersatz(u,rand){
    const z=zfKoAn&&!zfKoVersatzAus?zfKoU.get(u):null; if(!z||z.rest<=0||(z.art!=="raus"&&z.art!=="sturz"))return null;
    const p=zfKoP(u,z);
    if(z.art==="raus"){ const s=p<0.25?p/0.25:(p<0.65?1:(1-p)/0.35); return {quer:z.vorz*s*(rand+1.3),runter:0}; }
    const s=Math.min(1,p/0.12); return {quer:z.vorz*s*(rand+0.9),runter:Math.max(0,Math.min(1,(p-0.12)/0.25))*2.4};
  }
  // Pose des Gesperrten: Rausschub = Treffer-Blatt (schnell), Lava-Sturz = Tod-Blatt; Fortschritt 0..1, danach bleibt das letzte Bild stehen.
  // Taumeln nach misslungenem Angriff: {p 0..1, b} solange die Anzeige laeuft, sonst null (reine Anzeige, kein rr())
  function zfKoTaumel(u){
    const r=zfKoAn?zfKoTaumelN.get(u):null; if(!r||rennT<r.t0||rennT>=r.t0+r.dauer)return null;
    return {p:(rennT-r.t0)/r.dauer,b:r.b};
  }
  const zfKoArt=(u)=>{ if(zfVmAnim(u))return "treffer"; const z=zfKoAn?zfKoU.get(u):null; if(z&&z.rest>0)return z.art==="raus"||z.art==="rutsch"?"treffer":z.art==="sturz"?"tod":(z.art==="abprall"||z.art==="taumeln"||z.art==="ausrutscher"?"treffer":undefined); const k=zfKoTaumel(u); return k&&k.p<0.33?"treffer":undefined; };
  const zfKoProg=(u)=>{ const vm=zfVmAnim(u); if(vm)return Math.min(1,vm.p/0.4); const z=zfKoAn?zfKoU.get(u):null; if(!z||z.rest<=0){ const k=zfKoTaumel(u); return k&&k.p<0.33?Math.min(1,k.p/0.2):undefined; } const p=zfKoP(u,z); return Math.min(1,p/(z.art==="sturz"?0.3:(z.art==="abprall"?0.5:0.4))); };
  // Drehwinkel des Taumelnden (Bogenmass, Vorzeichen nach der Bildseite: weg vom Getroffenen): erst kippt der Oberkoerper zurueck, dann schwingt er gedaempft aus.
  function zfKoTaumelWinkel(u,x){
    const k=zfKoTaumel(u); if(!k)return 0;
    const sg=x>=laeuferXY(k.b).x?1:-1, p=k.p;
    return sg*(p<0.12?0.7*p/0.12:0.7*Math.exp(-3.5*(p-0.12))*Math.cos(Math.PI*6*(p-0.12)));
  }
  // kleiner Rueckhuepfer (0..1) im Moment des Abpralls
  function zfKoTaumelSprung(u){ const k=zfKoTaumel(u); return (k&&k.p<0.15)?Math.sin(Math.PI*k.p/0.15):0; }
  // ABPRALL-EFFEKT (Pixel-Block-Optik wie der Treffer-Effekt, aber kalt weiss/blau statt orange): Stossblitz zwischen den beiden Figuren, Staub am Fuss des Angreifers, kreisende Sternchen ueber seinem Kopf.
  function zfKoAbprallEffekt(u,x,y,sk){
    const k=zfKoTaumel(u); if(!k)return;
    const p=k.p, g=Math.max(2,Math.round(zfIsoStufe()/18)), bx=laeuferXY(k.b);
    const blk=(px,py,w,farbe,a)=>{ ctx.globalAlpha=a; ctx.fillStyle=farbe; ctx.fillRect(Math.round(px/g)*g,Math.round(py/g)*g,w*g,w*g); };
    const mx=(x+bx.x)/2, my=(y+bx.y)/2+16-8*g*sk;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    if(p<0.2){
      const q=p/0.2, r=(3+q*8)*g*sk, a=1-q*q;
      for(let i=0;i<8;i++){
        const w=i*Math.PI/4, l=(i%2?0.6:1)*r;
        for(let n=1;n<=Math.ceil(l/g);n++)blk(mx+Math.cos(w)*n*g,my+Math.sin(w)*n*g*0.7,1,n<l/g*0.5?"#ffffff":"#8fc4ff",a);
      }
      blk(mx-g,my-g,2,"#ffffff",a);
    }
    if(p>0.03&&p<0.4){
      const q=(p-0.03)/0.37, a=0.6*(1-q);
      for(let i=0;i<6;i++){ const w=(i+u.id*0.7)*1.05, r0=(2+q*5)*g*sk*(0.6+0.4*((i*37)%5)/5); blk(x+Math.cos(w)*r0,y+16+Math.sin(w)*r0*0.45-q*3*g,2,i%2?"#b9aa8f":"#8d8070",a); }
    }
    if(p>0.1){
      const q=(p-0.1)/0.9, a=Math.min(1,(1-q)*2.2);
      for(let i=0;i<3;i++){ const w=q*9+i*2.094; blk(x+Math.cos(w)*7*g*sk,y+16-44*sk+Math.sin(w)*2.2*g*sk,3,i%2?"#ffe27a":"#ffffff",a); }
    }
    ctx.restore();
  }
  const zfKoLunge=(u)=>{ const z=zfKoAn?zfKoU.get(u):null; return z&&z.rest>0&&z.art==="stoss"?0.15:0; };
  let zfKoPaare=[];
  function zfKoSchnittSetzen(a,b,art){
    if(zfKnAn()&&zfKoR){ const k=zfKoR.knHalt; if(!(k&&rennT<k.bis&&((k.art==="sturz"&&art!=="sturz")||(k.art==="raus"&&art==="abprall"))))zfKoR.knHalt={a,b,art,bis:rennT+ZF_KO_HALT[art]/zfKoDS()}; }   // Kontakt-Naehe: der Halt der Rechnung, unabhaengig von der Anzeige (auch bei manueller Kamera)
    if(!bahnFokusAuto)return;
    zfKoPaare=zfKoPaare.filter(h=>rennT>=h.t0&&rennT<h.bis&&h.b!==b); zfKoPaare.push({a,b,t0:rennT,bis:rennT+ZF_KO_HALT[art]/zfKoDS()});   // nur Kamera: alle gerade laufenden Kontakte (zfKontaktRahmen, 61-09)
    if(zfKoSchnitt&&rennT<zfKoSchnitt.bis&&((zfKoSchnitt.art==="sturz"&&art!=="sturz")||(zfKoSchnitt.art==="raus"&&art==="abprall")))return;   // ein laufender Lava-Sturz wird nicht von einem Rausschub, ein Rausschub nicht von einem Abprall ueberschnitten
    const dauer=ZF_KO_HALT[art]/zfKoDS();
    zfKoSchnitt={a,b,art,t0:rennT,bis:rennT+dauer,dauer};
    bahnFokus=b.id; ttRegieSeit=rennT+dauer;
  }
  // der laufende Halt oder null (Kamera 61-09 und J2-Regie 60-01 fragen hier)
  function zfKontaktHalt(){
    const h=zfKoSchnitt;
    return (h&&zfKoAn&&bahnFokusAuto&&rennT>=h.t0&&rennT<h.bis&&h.b.fertig==null)?h:null;
  }
  // SUPPORT-KARTE (20.12., Chris-Regel "jede gerechnete Aktion ist sichtbar, Akteur und Ziel zusammen im Bild"; Fund: die Karte "The Dark Lady schiebt Grizz an" stand, die Kamera zeigte SER allein).
  // Ursache: die Karte (HUD-Einblender, 3,4 s WANDZEIT) lief unabhaengig vom Kamera-Halt (2,2 Anzeige-s in RENNZEIT) und hing sich bei Tempo 4x ueber mehrere andere Szenen; zwei Support-Ereignisse zugleich
  // liessen die Kamera beim zweiten Paar, die Karte des ersten stand weiter. Jetzt zeigt feed() die Karte der Art "support" nicht mehr selbst: der Takt (aus dem Zeichnen, 65-02) zeigt sie erst, wenn Akteur UND Ziel
  // im Bildausschnitt stehen (dieselbe Pruefung wie der Sicht-Waechter: Fuss mindestens 0,3 Figuren vom Rand, Kopf im Bild) UND die Kamera nicht gerade ein ANDERES Paar haelt (laeuft ein Kontakt-Halt, gehoert die Szene ihm; bei Hilfe zaehlt der Halt
  // des Geholfenen), nimmt sie weg, sobald das laenger als `aussenS` nicht mehr stimmt oder die Dauer (3,4 Anzeige-s in Rennzeit) um ist, und verwirft sie, wenn es nicht binnen `warteS` stimmt (die Zeile im Ticker und die Highlights
  // bleiben). Sie erscheint fruehestens `ruhigS` nach dem Ereignis (ein gleichzeitiger Abprall oder ein zweites Support-Ereignis nimmt die Kamera sofort weg: sonst blitzte die Karte zwei Bilder lang). Eine Karte je Moment: ein neues Support-Ereignis loest die laufende ab.
  // Nur Anzeige: ein Modulzustand (kein Feld am Laeufer, Fingerabdruck), kein rr(), liest nur laeuferXY. Die Spur des Sicht-Waechters liest `zfSupKLog`.
  const ZF_SUP_KARTE=Object.freeze({anzS:3.4, warteS:0.8, aussenS:0.35, ruhigS:0.25});
  let zfSupK=null, zfSupKLog=[], zfSupKNimmt=false;
  const zfSupKImBild=(u)=>{ const p=laeuferXY(u), fig=64*zfIsoFigur(), x=p.x, y=p.y+16; return x>=0.3*fig&&x<=W-0.3*fig&&y-fig>=0&&y<=H; };
  function zfSupportKarteEnde(){
    const K=zfSupK; zfSupK=null; zfSupKNimmt=false;
    if(!K||!K.eintrag||K.eintrag.bis!=null)return;
    K.eintrag.bis=+rennT.toFixed(3);
    if(!stumm){ try{ calloutAus(); hudEinblenderWeg(); }catch(err){} }
  }
  // gerufen von den beiden Support-Stellen (Anschieben, Hilfe) VOR feed(): merkt das Paar und sagt feed(), dass der Takt die Karte zeigt (nur Iso-Ansicht, laut)
  function zfSupportKarteMerken(a,b,art){
    zfSupportKarteEnde();
    zfSupK={a,b,art,t0:rennT,warteBis:rennT+zfSimVon(ZF_SUP_KARTE.warteS),args:null,eintrag:null,aussen:0,letzt:rennT,bis:0};
    zfSupKNimmt=!stumm&&zfIso();
  }
  // feed() (70-01) reicht den Text der Karte weiter; true = der Takt zeigt sie (kein sofortiges Banner)
  function zfSupportKarteNimm(txt,caption,titel,seite){
    if(!zfSupKNimmt||!zfSupK||zfSupK.args)return false;
    zfSupKNimmt=false; zfSupK.args={txt,caption,titel,seite}; return true;
  }
  function zfSupportKarteTakt(){
    const K=zfSupK; if(!K)return;
    if(done||!LAEUFER.includes(K.a)||!LAEUFER.includes(K.b)||rennT<K.t0-0.5){ zfSupportKarteEnde(); return; }
    const h=zfKontaktHalt(), haltOk=!h||(h.a===K.a&&h.b===K.b)||(h.a===K.b&&h.b===K.a)||(K.art==="hilfe"&&(h.a===K.b||h.b===K.b));
    const beide=haltOk&&zfSupKImBild(K.a)&&zfSupKImBild(K.b);
    if(!K.eintrag){
      if(rennT<K.t0+zfSimVon(ZF_SUP_KARTE.ruhigS))return;
      if(beide){
        K.eintrag={t:+rennT.toFixed(3),bis:null,akteur:K.a.id,ziel:K.b.id,art:K.art,ereignisT:+K.t0.toFixed(3)}; zfSupKLog.push(K.eintrag);
        K.bis=rennT+zfSimVon(ZF_SUP_KARTE.anzS); K.letzt=rennT;
        if(!stumm&&K.args){ try{ callout(K.args.txt,K.args.caption,K.args.titel,K.args.seite,"support"); const sk=STING_FUER_KIND["support"]; if(sk)sfx("broadcast",sk,0.42); }catch(err){} }
      } else if(rennT>=K.warteBis){ zfSupK=null; zfSupKNimmt=false; }   // die Kamera ist nicht hingeschwenkt: keine Karte ueber einem Bild ohne die beiden
      return;
    }
    K.aussen=beide?0:K.aussen+Math.max(0,rennT-K.letzt); K.letzt=rennT;
    if(rennT>=K.bis||K.aussen>=zfSimVon(ZF_SUP_KARTE.aussenS))zfSupportKarteEnde();
  }
  // Anzeige-Zustand des Opfers: Art, Fortschritt 0..1 der Sperre, Dauer in Anzeige-Sekunden; null = nicht getackelt/gestuerzt
  function zfKoAnim(u){
    const z=zfKoAn?zfKoU.get(u):null; if(!z||z.rest<=0||(z.art!=="raus"&&z.art!=="sturz"&&z.art!=="rutsch"))return zfVmAnim(u);   // 64-09: Unfall ohne Fremdeinwirkung   // S2: "rutsch" = Sturz auf dem Eis (kippt wie beim Rausschub, bleibt auf dem Weg)
    return {art:z.art,p:zfKoP(u,z),dauerS:z.dauer*zfKoDS()};
  }
  // Drehwinkel des Opfers in Bogenmass (Betrag; der Aufrufer setzt das Vorzeichen nach der Bildschirm-Seite des Versatzes).
  // Rausschub: kippt um ca. 83 Grad um den Fuss, bleibt kurz liegen und steht wieder auf. Lava-Sturz: dreht sich im Fall anderthalbmal und bleibt liegen.
  function zfKoKippen(u){
    const k=zfKoAnim(u); if(!k)return 0;
    const p=k.p;
    if(k.art==="sturz")return p<0.1?0:p<0.4?(p-0.1)/0.3*9.4:9.4;
    const s=p<0.08?0:p<0.3?(p-0.08)/0.22:p<0.7?1:p<0.97?(0.97-p)/0.27:0;
    return s*1.45;
  }
  // Deckkraft des Opfers: im Lava-Sturz taucht es ein und ist verschluckt (die Wiederkehr am Brueckenkopf ist das Ende der Sperre)
  function zfKoDeckkraft(u){
    const k=zfKoAnim(u); if(!k||k.art!=="sturz")return 1;
    return k.p<0.3?1:k.p<0.5?1-(k.p-0.3)/0.2:0;
  }
  // kleiner Sprung (0..1) im Schub: das Opfer hebt ab, bevor es kippt
  function zfKoSprung(u){ const k=zfKoAnim(u); return (k&&k.art==="raus"&&k.p<0.32)?Math.sin(Math.PI*k.p/0.32):0; }
  // Ort des Zusammenstosses (Bildpunkt des Opfers OHNE Versatz), fuer den Treffer-Effekt
  function zfKoKontaktXY(u){
    zfKoVersatzAus=true;
    try{ return laeuferXY(u); } finally{ zfKoVersatzAus=false; }
  }
  // TREFFER-EFFEKT (Pixel-Block-Optik, deterministisch aus Fortschritt und Laeufer-Id, kein Zufall): Raute mit Stern am Aufprall, Staubringe,
  // beim Lava-Sturz Lavaspritzer am Aufschlag. x,y = Bildpunkt des Opfers (mit Versatz), g = Pixelblock in Bildpunkten, sk = Figurenmass.
  function zfKoEffektZeichnen(u,x,y,sk){
    const k=zfKoAnim(u); if(!k){ zfKoAbprallEffekt(u,x,y,sk); return; }
    const p=k.p, g=Math.max(2,Math.round(zfIsoStufe()/18)), kx=zfKoKontaktXY(u), fx=kx.x, fy=kx.y+16;
    const blk=(bx,by,w,farbe,a)=>{ ctx.globalAlpha=a; ctx.fillStyle=farbe; ctx.fillRect(Math.round(bx/g)*g,Math.round(by/g)*g,w*g,w*g); };
    ctx.save(); ctx.imageSmoothingEnabled=false;
    // Aufprall: Sternblitz mit acht Zacken, die in den ersten 22 % der Sperre aufgehen und verblassen
    const eisA=k.art==="rutsch", ef=zfAbsListe?zfAbsGeb().effekt:ZF_ABS_GEB.frostpass.effekt;   // S3: Farben des Rutsch-Effekts je Gebiet (Eis blau, Sand/Schotter sandfarben)
    if(p<0.3){
      const q=p/0.3, r=(2+q*7)*g*sk, a=1-q*q;
      for(let i=0;i<8;i++){
        const w=i*Math.PI/4, l=(i%2?0.65:1)*r;
        for(let n=1;n<=Math.ceil(l/g);n++){ blk(fx+Math.cos(w)*n*g,fy-8*g*sk+Math.sin(w)*n*g*0.7,1,n<l/g*0.5?(eisA?ef[0]:"#fff6c8"):(eisA?ef[1]:"#ffb23a"),a); }
      }
      blk(fx-g,fy-8*g*sk-g,2,"#ffffff",a);
      ctx.globalAlpha=a*0.55; ctx.strokeStyle="#ffe6a0"; ctx.lineWidth=g; ctx.beginPath(); ctx.ellipse(fx,fy,(3+q*10)*g*sk,(3+q*10)*g*sk*0.5,0,0,6.283); ctx.stroke();
    }
    if(k.art==="raus"||k.art==="rutsch"){
      // Staubwolke am Boden, solange das Opfer rutscht und aufschlaegt
      if(p>0.05&&p<0.6){
        const q=(p-0.05)/0.55, a=0.65*(1-q);
        for(let i=0;i<7;i++){
          const w=(i+u.id*0.7)*0.9, rr0=(2+q*6)*g*sk*(0.6+0.4*((i*37)%5)/5);
          blk(x+Math.cos(w)*rr0,y+16+Math.sin(w)*rr0*0.45-q*4*g,2,eisA?(i%2?ef[2]:ef[3]):(i%2?"#b9aa8f":"#8d8070"),a);
        }
      }
    } else {
      // Sturz in die Gefahr des Gebiets (Lava, Gletscherspalte, Treibsand, Sumpf; Farben aus zfGefahr()): Spritzer ab dem Aufschlag (Opfer sinkt zwischen 12 % und 37 % der Sperre), Funken steigen auf
      const gf=zfGefahr();
      if(p>0.14&&p<0.85){
        const q=(p-0.14)/0.71, a=1-q*q;
        for(let i=0;i<14;i++){
          const w=(i/14)*6.283+u.id, v=(0.55+((i*53)%7)/9)*g*sk*10;
          const px=x+Math.cos(w)*v*q*0.9, py=y+16-Math.sin(q*Math.PI)*v*(0.6+((i*29)%5)/6)+Math.sin(w)*v*q*0.25;
          blk(px,py,(i%3===0)?2:1,i%2?gf.spritzer[0]:gf.spritzer[1],a);
        }
        ctx.globalAlpha=a*0.6; ctx.strokeStyle=gf.ring; ctx.lineWidth=g; ctx.beginPath(); ctx.ellipse(x,y+16,(2+q*9)*g*sk,(2+q*9)*g*sk*0.5,0,0,6.283); ctx.stroke();
      }
      // Blasen an der Stelle, wo er versunken ist: die Lava blubbert, bis er am Brueckenkopf wieder auftaucht
      if(p>0.42&&p<0.95){
        const q=(p-0.42)/0.53;
        for(let i=0;i<4;i++){ const ph=(q*3+i*0.27)%1; blk(x+(i-1.5)*g*3,y+16-ph*g*7,ph<0.8?1:2,i%2?gf.blasen[0]:gf.blasen[1],ph<0.8?0.9:0.9*(1-ph)*5); }
      }
    }
    ctx.restore();
  }
  function zfKontaktStand(){
    const R=zfKoR||{};
    return {an:zfKoAn, begegnungen:R.begegnungen||0, platz:R.platz||0, tuer:R.tuer||0, ueberholt:R.ueberholt||0, rempler:R.rempler||0,
      abgeprallt:R.abgeprallt||0, rausschub:R.rausschub||0, stuerze:R.stuerze||0, hilfen:R.hilfen||0, verlustS:+((R.verlustS||0)).toFixed(2), log:(R.log||[]).slice()};
  }

  // ===================================================================================
  // ZEITFAHR-ANZEIGE, SCHEIBE 1 (14.12., docs/design/zeitfahren-anzeige-13-12.md Abschnitte 3.1 bis 3.3 und 5): REINE ANZEIGE.
  // Chris: "wer welche Zeit hatte und wie die sich gegen andere rankt, daraus werde ich nicht schlau". Die Wertung bleibt
  // unangetastet (bahnRangliste/bahnTeamstand werden nur GELESEN). Solange jemand faehrt, sortiert bahnRangliste ihn hinter alle
  // im Ziel -- der Zwischenstand zeigt dann die Startreihenfolge. Die Anzeige rechnet deshalb einen eigenen LIVE-PLATZ: wer im
  // Ziel ist, steht mit seiner Zeit; wer faehrt, steht mit der Hochrechnung dort, wo er nach jetzigem Tempo landet (erst ab
  // Messpunkt 1, davor gibt es nichts Belastbares); wer noch keine Zeit hat, teilt sich die uebrigen Plaetze, damit kein Team
  // nur deshalb vorn liegt, weil mehr seiner Fahrer schon unterwegs sind. Die Punktformel ist dieselbe wie in bahnRangliste
  // (marginAnteil). Sind alle im Ziel, gelten Platz und Punkte AUS bahnRangliste (gezeigt = gebucht, inklusive Support-Zuschlag).
  // Kein rr(), keine Felder an Laeufer- oder Spielerobjekten (Fingerabdruck), Zeiten in Zuschauzeit (bahnRealSek).
  function zfMessBeste(){
    const cps=BA().zwischenzeiten||[], mp=cps.map(()=>null);
    let ziel=null;
    for(const u of LAEUFER){
      cps.forEach((cp,k)=>{ const v=u.zz&&u.zz[k]; if(v!=null&&(mp[k]==null||v<mp[k].sim))mp[k]={u,sim:v}; });
      if(u.fertig!=null&&!u.raus){ const z=bahnZeit(u); if(ziel==null||z<ziel.sim)ziel={u,sim:z}; }
    }
    const f=(b)=>b?{n:b.u.n,seite:b.u.seite,zeit:bahnRealSek(b.sim)}:null;
    return {mp:cps.slice(), mpBest:mp.map(f), zielBest:f(ziel)};
  }
  function zfAnzeigeStand(){
    const A=BA(), N=LAEUFER.length, cps=A.zwischenzeiten||[], marg=A.marginAnteil||0;
    const alleFertig=N>0&&LAEUFER.every(u=>u.fertig!=null);
    // Typischer Zeitverlauf der Fertigen: Anteil der Fahrzeit, der bei Streckenanteil p vorbei ist (Mittel ueber alle im Ziel), null ohne Fertige.
    const fertige=LAEUFER.filter(u=>u.fertig!=null&&!u.raus&&u.mp&&bahnZeit(u)>0);
    const profil=(p)=>{
      if(!fertige.length)return null;
      let sum=0, n=0;
      for(const r of fertige){
        const Z=bahnZeit(r)-zfRfVorherVon(r), pk=[0,...(A.ampelPunkte||[]),1], tk=[0,...(A.ampelPunkte||[]).map((c,k)=>r.mp[k]),Z];
        if(tk.some(v=>v==null))continue;
        let i=1; while(i<pk.length-1&&pk[i]<p)i++;
        const f=(tk[i-1]+(tk[i]-tk[i-1])*(p-pk[i-1])/Math.max(1e-9,pk[i]-pk[i-1]))/Z;
        sum+=f; n++;
      }
      return n?sum/n:null;
    };
    const zeilen=LAEUFER.map(u=>{
      const ziel=u.fertig!=null&&!u.raus, rampe=u.fertig==null&&(u.startT||0)>rennT;
      const art=u.raus?"raus":ziel?"ziel":rampe?"wartet":"faehrt";
      let sim=null;
      if(ziel)sim=bahnZeit(u);
      else if(art==="faehrt"&&cps.length&&u.pos>=cps[0]){
        // Hochrechnung: das bisherige Mitteltempo (bahnHochrechnung) ignoriert Anstiege und Abfahrten und rechnete z. B. 0:48 hoch, wo 1:05 herauskam.
        // Besser, sobald schon jemand im Ziel ist: dessen Zeitverlauf (stille Messpunkte u.mp alle 10 %) sagt, welcher Anteil der Fahrzeit an dieser
        // Stelle der Strecke typischerweise vorbei ist. Gemittelt ueber alle im Ziel, nur Anzeige.
        const f=profil(u.pos); const el=rennT-(u.startT||0);
        if(f!=null&&f>0.05)sim=el/f;
        else { const h=bahnHochrechnung(u); if(Number.isFinite(h))sim=h; }
        if(sim!=null)sim+=zfRfVorherVon(u);   // Rundfahrt (61-12): Gesamtzeit = Zeiten der gelaufenen Etappen + Hochrechnung dieser Etappe (ohne Rundfahrt +0)
      }
      return {u,art,sim,platz:null,punkte:0,schaetzung:true};
    });
    const mit=zeilen.filter(r=>r.sim!=null).sort((a,b)=>a.sim-b.sim||a.u.id-b.u.id);
    if(zfRfSolo()&&mit.length)zfRfR7SoloLive(mit);   // R7 (61-12): Solo-Modus, das Rangband ordnet nach Punkten (Platz dieser Etappe jetzt plus die gelaufenen Etappen), nicht nach Gesamtzeit
    if(zfRoAn()&&mit.length){ mit.forEach(r=>{ r.rfp=zfRoPunkte(r.u); }); mit.sort((a,b)=>b.rfp-a.rfp||a.sim-b.sim||a.u.id-b.u.id); }   // Rollen (61-12c): Rangband nach Etappenpunkten
    const rang=(r)=>r.art==="faehrt"?0:r.art==="wartet"?1:2;
    const ohne=zeilen.filter(r=>r.sim==null).sort((a,b)=>rang(a)-rang(b)||(a.u.startT||0)-(b.u.startT||0)||a.u.id-b.u.id);
    const best=mit.length?mit[0].sim:0, spanne=mit.length?mit[mit.length-1].sim-best:0;
    mit.forEach((r,i)=>{
      r.platz=i+1; r.schaetzung=false;
      const rp=N-i, mpP=spanne>0?N-(r.sim-best)/spanne*(N-1):rp;
      r.punkte=(1-marg)*rp+marg*mpP;
    });
    // Noch niemand hat eine Zeit: wie bahnRangliste vor dem Start (0 Punkte, kein Stand, der wie ein Ergebnis aussieht).
    const rest=mit.length&&ohne.length?(ohne.length+1)/2:0;
    ohne.forEach(r=>{ r.punkte=rest; });
    if(alleFertig){
      const w=bahnRangliste();
      w.reihe.forEach((u,i)=>{ const r=zeilen.find(z=>z.u===u); if(r){ r.platz=i+1; r.punkte=w.punkte.get(u.id)??r.punkte; r.schaetzung=false; } });
    }
    const reihe=[...mit,...ohne];
    const rs=(r)=>r.sim==null?null:bahnRealSek(r.sim);
    const nrVon=new Map([...LAEUFER].sort((a,b)=>(a.startT||0)-(b.startT||0)||a.id-b.id).map((u,i)=>[u,i+1]));   // Startnummer = Platz in der Startfolge
    const eintraege=reihe.map((r,i)=>{
      const u=r.u, davor=i>0&&r.sim!=null?reihe[i-1]:null;
      return {id:u.id, nr:nrVon.get(u)||0, n:u.n, seite:u.seite, art:r.art, platz:r.platz, schaetzung:r.schaetzung||r.art==="faehrt",
        zeit:rs(r), zumErsten:r.sim!=null&&mit.length?+(bahnRealSek(r.sim)-bahnRealSek(mit[0].sim)).toFixed(3):null,
        zumVorder:davor&&davor.sim!=null?+(bahnRealSek(r.sim)-bahnRealSek(davor.sim)).toFixed(3):null,
        vorder:davor&&davor.sim!=null?davor.u.n:null,
        punkte:+r.punkte.toFixed(3), pos:r.art==="ziel"?1:r.art==="wartet"?0:Math.max(0,Math.min(1,u.pos||0)),
        startIn:r.art==="wartet"?bahnRealSek(Math.max(0,(u.startT||0)-rennT)):null,
        mp:cps.map((cp,k)=>u.zz&&u.zz[k]!=null?bahnRealSek(u.zz[k]):null), fokus:bahnFokus===u.id,
        ...(r.rfp!=null?{rfPunkte:r.rfp}:{}),   // R7: Solo-Punkte live (sonst setzt sie zfRfAnzeige)
        ...(zfAbAn()?{rolle:zfRolleVon(u)}:{}),   // S3 (61-13): Kapitaen/Spezialisten-Rahmen am Namen, nur Anzeige
        ...(zfRfAn()?{pers:zfBzPers(u).wort}:{})};   // 20.12.: Persoenlichkeit als Wort im Hover der Tabelle (61-12, nur Anzeige)
    });
    const seiten=[0,0]; reihe.forEach(r=>{ seiten[r.u.seite]+=r.punkte; });
    return {reihe:eintraege, seiten:zfRoAn()?zfRoTeam():[Math.round(seiten[0]*10)/10,Math.round(seiten[1]*10)/10], alleFertig, ...zfMessBeste(), ...(zfRfAn()?{rundfahrt:zfRfAnzeige(eintraege)}:{}), ...(zfRfGridAn()&&zfRfR7Feld()?{feld:zfRfR7Feld()}:{})};
  }

  // SICHT-WAECHTER-SONDE (13.12., Chris: "Bild = Wertung"; docs/regeln/sicht-waechter.md, lib/battle/sicht-waechter.ts): faehrt EIN Zeitfahren stumm
  // Schritt fuer Schritt und schreibt eine SPUR auf: je Kontakt-Ereignis, wer wen getroffen hat und wie weit beide in der Rechnung (u.pos mal Streckenlaenge)
  // und im Bild (Fuss auf dem Boden, Pixel auf dem Schirm) auseinanderstehen; je Messbild, wo jeder Laeufer auf dem Schirm steht, in welche Richtung er
  // sich bewegt, welche Richtung die Figur ZEIGT (gezeichnet, 65-02 -> zfBlickGezeigt), wie weit sein Fuss vom Wegrand ist und wo die Kamera steht.
  // Die Pruefungen selbst liegen ausserhalb (reines TypeScript, mit absichtlich kaputten Spuren getestet). Die Sonde ist nur Anzeige-Lesen: sie ruft
  // dieselben Funktionen wie das Spiel (stepSpurt, draw, laeuferXY, zfIsoFuss), schreibt kein Feld an Laeufer-Objekten und stellt alle QA-Schalter zurueck.
  function zfSichtLauf(saat,opt){
    opt=opt||{};
    const M=MOTOREN["time-trial"], g0=M.sichern(), koV=ZF_KO_EXPLIZIT, ansV=zfAnsichtQa, weltV=zfIsoWeltQa;
    const schritt=Math.max(1,opt.schritt||3), zeichnen=opt.zeichnen!==false;
    ZF_KO_EXPLIZIT=opt.kontakt===undefined?"neu":opt.kontakt; zfAnsichtQa=null;
    if(opt.welt!==undefined)zfIsoWeltQa=opt.welt||null;
    stumm=true; zfSupK=null; zfSupKNimmt=false; zfSupKLog=[]; zfPaarLog=[];
    const aus={saat:saat||1337, kontakt:ZF_KO_EXPLIZIT, iso:false, welt:null, gemalt:false, weltM:0, ds:zfKoDS(), blickStufen:BLICK_STUFEN, bildB:W, bildH:H, zeichenFehler:0, schritte:0, ereignisse:[], bilder:[]};
    const finde=(n)=>LAEUFER.find(o=>o.n===n);
    try{
      if(M.vorher)M.vorher(); M.bau(saat||1337);
      let w=zfIsoWelt(), g=0, nLog=0, k=0;
      // Rundfahrt, opt.etappe (0-basiert, 20.12.): die ersten Etappen stumm und ohne Aufzeichnung durchfahren (Feld und Zeitfahren rechnen dabei wie im Spiel), die Spur gilt dann der gewaehlten Etappe
      if(zfRfAn()&&opt.etappe>0){
        while(!done&&zfRfAn()&&zfRfIdx<opt.etappe&&g<6000){ stepSpurt(1/60); g+=1/60; }
        if(zfRfIdx!==opt.etappe)throw new Error("zfSichtLauf: Etappe "+(opt.etappe+1)+" nicht erreicht");
        g=0; w=zfIsoWelt();
      }
      aus.iso=zfIso(); aus.welt=w.welt; aus.gemalt=!!w.gemalt; aus.weltM=w.L; aus.ds=zfKoDS(); aus.etappe=zfRfAn()?zfRfIdx:0; aus.etappeArt=zfRfAn()&&zfRfSatz[zfRfIdx]?zfRfSatz[zfRfIdx].art:null;
      const DS=()=>zfKoDS();
      const fussWelt=(u)=>{ const f=zfIsoFuss(u,rennFertig.indexOf(u)); return f; };
      const abstandBild=(a,b)=>{ const p=laeuferXY(a), q=laeuferXY(b); return Math.hypot(p.x-q.x,p.y-q.y); };
      const abstandBoden=(a,b)=>{ const p=fussWelt(a), q=fussWelt(b); return Math.hypot(p.gx-q.gx,p.gy-q.gy); };
      const etappe0=zfRfAn()?zfRfIdx:0;   // Rundfahrt: die Spur gilt NUR der ersten Etappe des Satzes (danach baut stepSpurt die naechste Etappe, mit neuer Rennuhr und neuen Positionen)
      while(!done&&g<bahnMaxT()&&(!zfRfAn()||zfRfIdx===etappe0)){
        stepSpurt(1/60); g+=1/60; k++;
        const R=zfKoR, log=R?R.log:[];
        while(nLog<log.length){
          const e=log[nLog++], a=finde(e.a), b=finde(e.b); if(!a||!b)continue;
          const zb=zfKoU.get(b), za=zfKoU.get(a), z=(zb&&zb.rest>0)?zb:((za&&za.rest>0)?za:null);
          aus.ereignisse.push({t:+rennT.toFixed(3),art:e.art,akteur:a.id,ziel:b.id,
            rechnungM:+(Math.abs(a.pos-b.pos)*w.L).toFixed(2), bodenM:+abstandBoden(a,b).toFixed(2), bildPx:+abstandBild(a,b).toFixed(1),
            dauerAnzS:z?+(z.dauer*DS()).toFixed(2):0});
        }
        if(k%schritt)continue;
        if(zeichnen){ try{ draw(); }catch(err){ aus.zeichenFehler++; } }
        const fig=64*zfIsoFigur(), kam=zfIsoK, fp=(w.gemalt&&zfIsoFussProbe)?zfIsoFussProbe().laeufer:[];
        const jede=[];
        for(const u of LAEUFER){
          const xy=laeuferXY(u), x=xy.x, y=xy.y+16, z=zfKoU.get(u), sp=(z&&z.rest>0)?z.art:null;
          const st=u.fertig!=null?"ziel":((u.startT||0)>rennT?"warte":"lauf");
          const f=fp.find(q=>q.id===u.id), gz=zfBlickGezeigt.get(u);
          const fw=fussWelt(u), zw=zfIsoZiel(fw.gx,fw.gy,fw.h);   // wx,wy: Fuss in Schirmeinheiten OHNE Kamera und Zoom (die Bewegungsrichtung auf dem Schirm, unabhaengig davon, wohin die Kamera schwenkt)
          jede.push({id:u.id,x:+x.toFixed(1),y:+y.toFixed(1),wx:+zw[0].toFixed(3),wy:+zw[1].toFixed(3),st,sperre:sp,blick:gz===undefined?null:gz,dd:f?+f.dd.toFixed(3):null,pos:+u.pos.toFixed(5)});
        }
        const kh=zfKontaktHalt();
        aus.bilder.push({t:+rennT.toFixed(3),fig:+fig.toFixed(1),kamera:[+kam.x.toFixed(2),+kam.y.toFixed(2)],einstellung:kam.einstellung,stufe:kam.stufe,halt:kh?[kh.a.id,kh.b.id]:null,laeufer:jede});
      }
      aus.schritte=k; zfSupportKarteEnde(); aus.karten=zfSupKLog.slice(); aus.marken=zfPaarLog.slice(); aus.schiriKarten=zfSchiriKartenLesen();
    } finally {
      stumm=false; zfSupK=null; zfSupKNimmt=false; ZF_KO_EXPLIZIT=koV; zfAnsichtQa=ansV; zfIsoWeltQa=weltV; M.zurueck(g0);
    }
    return aus;
  }

  // ===================================================================================
  // ZEITFAHR-ANZEIGE, SCHEIBEN 2 UND 3 (14.12., docs/design/zeitfahren-anzeige-13-12.md Abschnitte 3.4 bis 3.6, 4 und 5): REINE ANZEIGE.
  // Rennmomente (Einblender), Bestzeit-Geist, Gesamttabelle in ruhigen Phasen und die sieben Regeln der Regie. Die Wertung bleibt unberuehrt:
  // gelesen werden nur Zeiten (bahnZeit, u.zz, u.fertig), der Live-Stand der Anzeige (zfAnzeigeStand) und die Position; geschrieben wird nur
  // `bahnFokus` (wie schon die J2-Regie und der Kontakt-Halt) und der Anzeige-Zustand `zfRegZ` (modulweit, NICHT an Laeufer- oder Spielerobjekten, Fingerabdruck).
  // Kein rr(). Zeiten fuer Zuschauer in Zuschauzeit (bahnRealSek); Dauern der Anzeige sind Zuschauzeit und werden mit zfSimVon in Rechenzeit umgerechnet.
  let zfRegZ=null;
  const ZF_REGIE=Object.freeze({minS:4, entscheidungAb:0.85, platzNaheS:1.0, duellM:12, duellEng:3, fuehrM:0.6, fwS:7, ablS:15, nebenJe:4, messpunktNahe:0.03, ruhigS:20, tabelleS:6, tabelleMax:3,
    einbS:3.8, einbLetzteS:4.6, einbWarteS:2.5, geistAb:0.75, geistNaheS:1.5, knappS:0.5});
  const zfSimVon=(zs)=>zs/Math.max(1e-6,bahnRealSek(1));
  const zfAbstText=(realS)=>(realS<0?"−":"+")+Math.abs(realS).toFixed(1).replace(".",",")+" s";
  function zfRegZustand(){
    if(!zfRegZ||zfRegZ.erster!==LAEUFER[0]||rennT<zfRegZ.t-0.5){
      zfRegZ={erster:LAEUFER[0], t:rennT, gemeldet:new Set(), einb:null, warte:null, einbEnde:-99, tabelle:null, tabAnz:0, ruhe:0, tRuhe:null, ent:null, shot:null, front:null, fw:null, fwT:null, luecke:new Map(), ablT:null, wechsel:0,
        seit:-99, id:null, regel:0, grund:"", halt:null, duell:null, geist:null, pulse:null};
    }
    zfRegZ.t=rennT; return zfRegZ;
  }
  // Teampunkte beider Seiten, wenn die Zeiten `liste` ([{seite,t}], Rechenzeit) genau so ins Ziel kommen: dieselbe Formel wie bahnRangliste
  // (80 % Platz-Punkte N..1, 20 % Zeitabstand, marginAnteil), ohne den Hilfen-Zuschlag des Kontakts (kleine Abweichung, nur fuer die Entscheidungs-Aussage).
  function zfPunkteSeiten(liste){
    const N=LAEUFER.length, marg=BA().marginAnteil||0, s=[0,0], L=[...liste].sort((a,b)=>a.t-b.t);
    if(!L.length)return s;
    const best=L[0].t, spanne=L[L.length-1].t-best;
    L.forEach((r,i)=>{ const rp=N-i, mp=spanne>0?N-(r.t-best)/spanne*(N-1):rp; s[r.seite]+=(1-marg)*rp+marg*mp; });
    return s;
  }
  // Was braucht der letzte offene Fahrer? art "grenze" (braucht t oder schneller), "sicher" (sein Team gewinnt in jedem Fall), "aus" (es kann nicht mehr gewinnen).
  function zfEntscheidungsRechnung(u){
    const andere=LAEUFER.filter(o=>o!==u&&o.fertig!=null).map(o=>({seite:o.seite,t:bahnZeit(o)}));
    if(!andere.length||andere.length!==LAEUFER.length-1)return null;
    const ts=andere.map(o=>o.t), lo=Math.min(...ts)*0.75, hi=Math.max(...ts)*1.3, G=300, me=u.seite;
    const d=[];
    for(let i=0;i<=G;i++){ const t=lo+(hi-lo)*i/G, s=zfPunkteSeiten([...andere,{seite:me,t}]); d.push([t,s[me]-s[1-me]]); }
    if(d.every(q=>q[1]>0))return {art:"sicher"};
    if(d.every(q=>q[1]<=0))return {art:"aus"};
    let k=-1; for(let i=0;i<d.length;i++)if(d[i][1]>0)k=i;
    if(k<0||k>=d.length-1)return {art:d[0][1]>0?"sicher":"aus"};
    const [t0,v0]=d[k],[t1,v1]=d[k+1], t=t0+(t1-t0)*(v0/(v0-v1));
    return {art:"grenze",t};
  }
  function zfEinbRang(a){ return {fest:5,letzter:4,best:3,knapp:2,angriff:2,freund:2,rivale:2,schiri:2,zz:1}[a]||0; }
  // Eine Meldung je Moment (PM 15.12.): Laeuft ein Kontakt-Halt der Kamera, zeigt der Einblender nur dieses Paar (und hoert mit dem Halt auf);
  // alles andere (Angriff, Mitgehen, Abloesung, Messpunkt ...) wartet bis nach dem Halt. Entscheidungen (Rang 4 und 5) bleiben davon unberuehrt.
  const zfEinbPaarPasst=(e,h)=>!!(e&&e.paar&&h&&((e.paar[0]===h.a.id&&e.paar[1]===h.b.id)||(e.paar[0]===h.b.id&&e.paar[1]===h.a.id)));
  function zfEinbLegen(Z,e){
    const h=zfKontaktHalt();
    if(h&&zfEinbPaarPasst(e,h)){ Z.einb=Object.assign(e,{bis:Math.min(rennT+zfSimVon(ZF_REGIE.einbS),h.bis)}); Z.warte=null; return; }
    const gesperrt=!!h&&zfEinbRang(e.art)<4;
    const laeuft=(Z.einb&&rennT<Z.einb.bis)||gesperrt;
    if(!laeuft&&(!Z.warte||zfEinbRang(e.art)>=zfEinbRang(Z.warte.art))&&rennT-Z.einbEnde>=0){ Z.einb=Object.assign(e,{bis:rennT+zfSimVon(e.art==="letzter"||e.art==="fest"?ZF_REGIE.einbLetzteS:ZF_REGIE.einbS)}); Z.warte=null; return; }
    if(!Z.warte||zfEinbRang(e.art)>zfEinbRang(Z.warte.art)){ e.verfall=rennT+zfSimVon(ZF_REGIE.einbWarteS+(Z.einb&&rennT<Z.einb.bis?Math.max(0,(Z.einb.bis-rennT)*bahnRealSek(1)):0)+(gesperrt?(h.bis-rennT)*bahnRealSek(1):0)); Z.warte=e; }
  }
  function zfRegieEreignisse(Z,A){
    const cps=BA().zwischenzeiten||[], kurz=(s)=>(VEREIN[s]&&VEREIN[s].kurz)||"";
    const zt=(sim)=>bahnZeitText(bahnRealSek(sim)).replace(/ min$/,"");
    // laufender Einblender abgelaufen, wartender startet (nur, solange er noch gilt)
    if(Z.einb&&rennT>=Z.einb.bis){ Z.einb=null; Z.einbEnde=rennT; }
    const khalt=zfKontaktHalt();
    if(khalt&&Z.einb&&zfEinbRang(Z.einb.art)<4&&!zfEinbPaarPasst(Z.einb,khalt)){ Z.einb=null; Z.einbEnde=rennT; }   // ein laufender Einblender ueber ein anderes Paar weicht dem Kontakt-Halt
    if(!Z.einb&&Z.warte&&!(khalt&&zfEinbRang(Z.warte.art)<4&&!zfEinbPaarPasst(Z.warte,khalt))){ const w=Z.warte; Z.warte=null; if(rennT<=w.verfall){ Z.einb=Object.assign(w,{bis:rennT+zfSimVon(w.art==="letzter"||w.art==="fest"?ZF_REGIE.einbLetzteS:ZF_REGIE.einbS)}); } }
    // Zwischenzeit: Messpunkt ueberquert, dort unter den ersten drei und hoechstens 3 % hinter der bisher besten Zeit
    cps.forEach((cp,k)=>{
      for(const u of LAEUFER){
        const v=u.zz&&u.zz[k]; if(v==null)continue;
        const key="zz|"+u.id+"|"+k; if(Z.gemeldet.has(key))continue; Z.gemeldet.add(key);
        const alle=LAEUFER.filter(o=>o.zz&&o.zz[k]!=null).sort((a,b)=>a.zz[k]-b.zz[k]||a.id-b.id);
        const platz=alle.indexOf(u)+1, best=alle[0].zz[k];
        if(alle.length<2||platz>3||(v-best)/best>ZF_REGIE.messpunktNahe)continue;
        zfEinbLegen(Z,{art:"zz",id:key,seite:u.seite,n:u.n,kopf:"Messpunkt "+(k+1),titel:u.n+" · "+kurz(u.seite),
          zeilen:[["Zeit",zt(v)],["Platz am Messpunkt",platz+"."],[platz===1?"Vorsprung":"Abstand",platz===1?zfAbstText(-bahnRealSek(alle[1].zz[k]-v)):zfAbstText(bahnRealSek(v-best))]]
            .concat(alle.slice(0,3).map((o,i)=>[(i+1)+". "+o.n,i===0?zt(o.zz[k]):zfAbstText(bahnRealSek(o.zz[k]-best))]))});
      }
    });
    // R6 (61-12): Angriff, Mitgehen, Nachjagen, Schlusssprint der Feld-Etappe (leer ausserhalb)
    for(const e of zfRfR6Ereignisse())zfEinbLegen(Z,e);
    for(const e of zfBzEreignisse())zfEinbLegen(Z,e);
    for(const e of zfSchiriEreignisse())zfEinbLegen(Z,e);   // 61-14: das Urteil des Schiris ersetzt im selben Moment die Beziehungs-Meldung des Paars (eine Meldung je Moment)   // 61-12 (B3b): Beziehung (Faden, Einblender) und Persoenlichkeit beim Helfen; leer ohne Beziehungen und ohne Hilfe
    // Zieleinlauf: neue Bestzeit oder knapp hinter dem Vordermann
    for(const u of LAEUFER){
      if(u.fertig==null||u.raus)continue;
      const key="ziel|"+u.id; if(Z.gemeldet.has(key))continue; Z.gemeldet.add(key);
      const fertige=LAEUFER.filter(o=>o.fertig!=null&&!o.raus).sort((a,b)=>bahnZeit(a)-bahnZeit(b)||a.id-b.id), i=fertige.indexOf(u), z=bahnZeit(u);
      if(fertige.length<2)continue;
      const e=A.reihe.find(r=>r.id===u.id), team=A.seiten[u.seite];
      if(i===0){
        zfEinbLegen(Z,{art:"best",id:key,seite:u.seite,n:u.n,kopf:"Neue Bestzeit",titel:u.n+" · "+kurz(u.seite),
          zeilen:[["Zeit",zt(z)],["Vorsprung",zfAbstText(-bahnRealSek(bahnZeit(fertige[1])-z))],["Punkte fürs Team",e?e.punkte.toFixed(1).replace(".",","):"–"],["Team "+kurz(u.seite),String(team).replace(".",",")]]});
      } else {
        const vor=fertige[i-1], d=bahnRealSek(z-bahnZeit(vor));
        if(d<ZF_REGIE.knappS){
          const k2=cps.length-1, mine=u.zz&&u.zz[k2]!=null?u.zz[k2]:null, ref=vor.zz&&vor.zz[k2]!=null?vor.zz[k2]:null;
          zfEinbLegen(Z,{art:"knapp",id:key,seite:u.seite,n:u.n,kopf:"Knapp",titel:u.n+" · "+kurz(u.seite),
            zeilen:[["Zeit",zt(z)],["Platz",(i+1)+"."],["Abstand auf "+vor.n,zfAbstText(d)]].concat(mine!=null&&ref!=null?[["Am Messpunkt "+(k2+1),zfAbstText(bahnRealSek(mine-ref))]]:[])});
        }
      }
    }
    // Entscheidung: nur noch ein Fahrer offen
    const offen=LAEUFER.filter(o=>o.fertig==null);
    if(offen.length===1){
      const u=offen[0], key="letzter|"+u.id;
      if(!Z.gemeldet.has(key)){
        const r=zfEntscheidungsRechnung(u); Z.gemeldet.add(key);
        if(r){
          const eig=VEREIN[u.seite].name, geg=VEREIN[1-u.seite].name;
          if(r.art==="grenze")zfEinbLegen(Z,{art:"letzter",id:key,seite:u.seite,n:u.n,kopf:"Die Entscheidung",titel:u.n+" fährt als Letzter",zeilen:[[u.n+" braucht",zt(r.t)+" oder schneller"],["Dann gewinnt",eig]]});
          else zfEinbLegen(Z,{art:"fest",id:key,seite:r.art==="sicher"?u.seite:1-u.seite,n:u.n,kopf:"Sieg steht fest",titel:(r.art==="sicher"?eig:geg)+" ist nicht mehr einzuholen",zeilen:[[u.n+" fährt noch","aber es ändert nichts am Teamsieg"]]});
        }
      }
    }
  }
  // Regie-Wahl nach Abschnitt 4 des Entwurfs, von oben nach unten, die erste zutreffende Regel gilt. Regel 1 (sichtbare Aktion) schneidet schon der Kontakt-Halt.
  function zfRegieWahl(Z,A,fahrende,offen){
    const reihe=A.reihe, nach=(u)=>reihe.find(r=>r.id===u.id);
    if(Z.halt){ const h=LAEUFER.find(o=>o.id===Z.halt.id); if(h&&h.fertig==null)return Z.halt; Z.halt=null; }   // Entscheidung und Zieleinlauf bleiben bis ins Ziel
    const fertigeZeiten=reihe.filter(r=>r.art==="ziel"&&r.zeit!=null).map(r=>r.zeit).sort((a,b)=>a-b).slice(0,3);
    // 61-12 (R3): Feld-Etappe der Rundfahrt = Massenstart; die Spitze auf den letzten Metern ist das Bild (Zielbogen und Ziellinie im Blick), bis sie im Ziel ist. Nur Regie, keine Rechnung.
    if(zfRfGridAn()&&!reihe.some(r=>r.art==="ziel")){
      const spitze=[...fahrende].sort((a,b)=>b.pos-a.pos)[0];
      const zweite=[...fahrende].sort((a,b)=>b.pos-a.pos)[1], allein=spitze&&zweite&&(spitze.pos-zweite.pos)*zfKoMeter()>10;   // weit allein vorn: erst auf den letzten Metern zum Zieleinlauf, bis dahin zeigt die Regie das Rennen dahinter
      if(spitze&&spitze.pos>=(allein?0.95:ZF_REGIE.entscheidungAb))return {id:spitze.id,regel:3,grund:"Zieleinlauf · "+spitze.n+" führt das Feld ins Ziel"};
    }
    // Regel 2: Entscheidung
    const gap=Math.abs(A.seiten[0]-A.seiten[1]);
    for(const u of fahrende){
      if(u.pos<ZF_REGIE.entscheidungAb)continue;
      if(offen.length===1)return {id:u.id,regel:2,grund:"Entscheidung · "+u.n+" fährt als Letzter"};
      if(offen.length<=2&&gap<=3)return {id:u.id,regel:2,grund:"Entscheidung · "+u.n+" kann die Führung der Teams drehen"};
    }
    // Regel 3: Zieleinlauf um einen Platz (Hochrechnung hoechstens 1,0 s von Platz 1 bis 3 entfernt)
    let c3=null;
    const genug=reihe.filter(r=>r.art==="ziel").length>=Math.max(4,Math.ceil(LAEUFER.length/3));   // erst mit einem belastbaren Feld ist "Platz 1 bis 3" mehr als ein Zwischenstand
    for(const u of fahrende){
      if(!genug||u.pos<ZF_REGIE.entscheidungAb)continue;
      const e=nach(u); if(!e||e.zeit==null)continue;
      fertigeZeiten.forEach((t,i)=>{ const d=Math.abs(e.zeit-t); if(d<=ZF_REGIE.platzNaheS&&(!c3||d<c3.d))c3={d,id:u.id,platz:i+1,u}; });
    }
    if(c3)return {id:c3.id,regel:3,grund:"Zieleinlauf · es geht um Platz "+c3.platz};
    // 29.12. (Regie auf die Geschichte statt im Takt): Fuehrungswechsel > Angriff > engstes Duell > Messpunkt > Abloesung (kurze Notiz) > Spitze; Verfolger bzw. Feldende hoechstens jeder vierte Wechsel
    const lauf=(id)=>fahrende.find(o=>o.id===id);
    // Fuehrungswechsel auf der Strecke (zfFuehrungPruefen, nur Anzeige-Zustand in Z)
    if(Z.fw&&rennT<Z.fw.bis){ const n=lauf(Z.fw.neu), a=lauf(Z.fw.alt); if(n&&a)return {id:n.id,duell:a.id,regel:5,art:"fw",grund:(zfRfGridAn()?"Führungswechsel · ":"Überholt · ")+n.n+" zieht an "+a.n+" vorbei"}; }
    // ZURUFE (61-12b): wer gerade gerufen wurde, ist im Bild
    { const zr=zfZrRegie(fahrende); if(zr)return zr; }
    // R6 (61-12): ein laufender Angriff ist eine sichtbare Aktion: Zweier-Einstellung Angreifer und Begleiter bzw. Feld, Regel 5
    if(zfRfGridAn()){ const ag=zfRfR6Regie(fahrende); if(ag){ ag.art="angriff"; return ag; } }
    // Engstes Duell: ein Verfolger dicht hinter dem Vordermann (bis 12 m), bevorzugt wer aufholt und in der Spitzengruppe bzw. um einen Platz kaempft
    const nebenDran=Z.wechsel%ZF_REGIE.nebenJe===ZF_REGIE.nebenJe-1;
    // In der Feld-Etappe folgt auf ein Duell erst wieder ein Bild der Gruppe (ausser dasselbe Paar laeuft weiter): Geschichte und Ueberblick wechseln sich ab
    { const d=zfDuellFinden(Z,fahrende), nachDuell=!!(Z.shot&&Z.shot.art==="duell"&&d&&(Z.shot.id!==d.id||Z.shot.duell!==d.duell));
      if(d&&!(zfRfGridAn()&&(nebenDran||nachDuell)))return d; }
    // Messpunkt-Moment (zwei Sekunden vorher, wenn der Fahrer am letzten Messpunkt hoechstens 3 % hinter der besten Zeit lag)
    const cps=BA().zwischenzeiten||[];
    let c4=null;
    for(const u of fahrende){
      const kn=cps.filter((c,k)=>u.zz&&u.zz[k]!=null).length;
      if(kn<1||kn>=cps.length)continue;
      const k=kn-1, best=Math.min(...LAEUFER.filter(o=>o.zz&&o.zz[k]!=null).map(o=>o.zz[k])), abw=(u.zz[k]-best)/best;
      if(abw>ZF_REGIE.messpunktNahe)continue;
      const bis=(cps[kn]-u.pos)*ZF_KO.weltM, vS=Math.max(1,(u.pos-0)*ZF_KO.weltM/Math.max(1,rennT-(u.startT||0)));   // m bis zum Messpunkt, mittleres Tempo in m je Rechensekunde
      if(bis<0||bis/vS>zfSimVon(2))continue;
      if(!c4||abw<c4.abw)c4={abw,id:u.id,u,k:kn};
    }
    if(c4&&!zfRfGridAn())return {id:c4.id,regel:4,art:"mp",grund:"Messpunkt "+(c4.k+1)+" · "+c4.u.n+" lag zuletzt knapp an der Bestzeit"};
    // Abloesung im Hauptfeld: kurze Notiz, hoechstens alle 15 Anzeige-s
    if(zfRfGridAn()&&(Z.ablT==null||rennT-Z.ablT>=zfSimVon(ZF_REGIE.ablS))){ const a=zfRfR7Abloesung(fahrende); if(a)return a; }
    // Grundbild: Spitze (Feld-Etappe: gelegentlich Verfolger bzw. Ende)
    if(zfRfGridAn()){ const fr=zfRfR7Regie(fahrende,nebenDran); if(fr)return fr; }
    let c6=null;
    for(const u of fahrende){ const e=nach(u); if(e&&e.platz!=null&&(!c6||e.platz<c6.e.platz))c6={u,e}; }
    if(c6)return {id:c6.u.id,regel:6,art:"spitze",grund:"Beste Zwischenzeit · "+c6.u.n+" liegt auf Platz "+c6.e.platz};
    const alt=[...fahrende].sort((a,b)=>(a.startT||0)-(b.startT||0))[0];
    return alt?{id:alt.id,regel:6,art:"spitze",grund:fahrende.length===1?alt.n+" ist allein auf der Strecke":"Der nächste Fahrer auf der Strecke · "+alt.n}:null;
  }
  // FUEHRUNGSWECHSEL (nur Anzeige-Zustand in Z, nie am Laeufer): wer vorn auf der Strecke ist. Ein Wechsel zaehlt, wenn der Neue den bisherigen Vordersten um mindestens 0,6 m ueberholt hat und
  // beide noch laufen; kein Wechsel, nur weil der Vorderste ins Ziel kommt, und keiner in den ersten 10 % (Start-Gedraenge). Hoechstens einer je fwS Anzeige-s.
  function zfFuehrungPruefen(Z,fahrende){
    if(LAEUFER.some(o=>o.fertig!=null)){ Z.front=null; Z.fw=null; return; }   // ab dem ersten Zieleinlauf gibt es auf der Strecke keine Fuehrung mehr
    const spitze=fahrende.reduce((b,u)=>(u.pos>=0.1&&(!b||u.pos>b.pos))?u:b,null);
    if(!spitze)return;
    const alt=Z.front!=null?fahrende.find(o=>o.id===Z.front):null;
    if(!alt){ Z.front=spitze.id; return; }
    if(spitze===alt||(spitze.pos-alt.pos)*zfKoMeter()<ZF_REGIE.fuehrM)return;
    Z.front=spitze.id;
    if(Z.fwT==null||rennT-Z.fwT>=zfSimVon(ZF_REGIE.fwS)){ Z.fwT=rennT; Z.fw={neu:spitze.id,alt:alt.id,bis:rennT+zfSimVon(ZF_REGIE.fwS)}; }
  }
  // ENGSTES DUELL: Nachbarn auf der Strecke bis duellM Meter. "Schrumpft" misst sich gegen den Abstand von vor etwa 1,5 Anzeige-s (Z.luecke). Gewichtet: Abstand, Position (vorn zaehlt), Aufholen; die laufende Paarung bleibt.
  function zfDuellFinden(Z,fahrende){
    const reihe=[...fahrende].sort((a,b)=>b.pos-a.pos||a.id-b.id), L=zfKoMeter(), cur=Z.shot&&Z.shot.art==="duell"?Z.shot:null;
    let best=null;
    for(let i=1;i<reihe.length;i++){
      const v=reihe[i-1], u=reihe[i], d=(v.pos-u.pos)*L, key=u.id*4096+v.id;
      let h=Z.luecke.get(key);
      if(!h){ h={d,t:rennT,schrumpft:false}; Z.luecke.set(key,h); }
      else if(rennT-h.t>=zfSimVon(1.5)){ h.schrumpft=d<h.d-0.15; h.d=d; h.t=rennT; }
      // Feld-Etappe: nur ein echtes Aufholen (ab 1,2 m), sonst waere im Peloton immer "Duell"; im Zeitfahren zaehlt auch dicht an dicht (bis 3 m)
      if(d>ZF_REGIE.duellM||u.pos<0.05||!(zfRfGridAn()?h.schrumpft&&d>=1.2:h.schrumpft||d<=ZF_REGIE.duellEng))continue;
      const punkte=d+1.2*(i-1)+(h.schrumpft?0:5)-(cur&&cur.id===u.id&&cur.duell===v.id?2.5:0);
      if(!best||punkte<best.punkte)best={punkte,u,v,d,holt:h.schrumpft};
    }
    return best?{id:best.u.id,duell:best.v.id,regel:5,art:"duell",holt:best.holt,grund:"Duell · "+best.u.n+(best.holt?" holt "+best.v.n+" ein":" und "+best.v.n)+" ("+Math.round(best.d)+" m)"}:null;
  }
  // Wird in jedem Anzeigeschritt aufgerufen (updateHudBahn). Ereignisse laufen immer, der Kamerawechsel nur im Auto-Modus und ohne Kontakt-Halt.
  function zfRegieSchritt(){
    if(!BA().startAbstand||!LAEUFER.length)return;
    const Z=zfRegZustand(), A=zfAnzeigeStand();
    zfRegieEreignisse(Z,A);
    const offen=LAEUFER.filter(u=>u.fertig==null), fahrende=offen.filter(u=>(u.startT||0)<=rennT);
    const halt=zfKontaktHalt();
    Z.duell=null; Z.geist=null;
    if(done||!fahrende.length){ Z.regel=0; Z.tabelle=null; Z.ruhe=0; return; }
    // Tabelle laeuft ab (oder wird von Halt/Zieleinlauf verdraengt)
    if(Z.tabelle&&(rennT>=Z.tabelle.bis||halt))Z.tabelle=null;
    zfFuehrungPruefen(Z,fahrende);
    const w=(bahnFokusAuto&&!halt)?(zfBoRegie(fahrende)||(zfZwAn()?zfZrRegie(fahrende):null)||zfSwRegie(fahrende)||zfRegieWahl(Z,A,fahrende,offen)):null;
    if(w&&bahnFokusAuto&&!halt){
      if(w.regel===2||w.regel===3)Z.halt=Object.assign({},w);          // bleibt bis ins Ziel, kein Schnitt weg von einem Zieleinlauf
      // EINE EINSTELLUNG HAELT: mindestens 4 s Anzeigezeit (hoechstens ein Schnitt je 4 s). Sofort nur, wenn jemand aus der Einstellung nicht mehr faehrt, bei Entscheidung/Zieleinlauf oder einem neuen Angriff.
      const da=(id)=>id==null||fahrende.some(o=>o.id===id), cur=Z.shot, curOk=!!cur&&da(cur.id)&&da(cur.duell);
      const gleich=!!cur&&w.id===cur.id&&w.duell===cur.duell;
      if(gleich&&curOk)Z.shot=w;
      else if(curOk&&w.art==="bestof"&&cur.art==="bestof"&&w.id===cur.id)Z.shot=w;   // Best-of: ist der Partner aus dem Bild, verschwindet sein Name sofort (die Kamera bleibt beim selben Fahrer)
      else if(!curOk||(cur.art==="einbruch"&&w.art!=="einbruch")||(w.regel<=3&&cur.regel>3)||(w.art==="angriff"&&cur.art!=="angriff")||(w.art==="jubel"&&cur.art!=="jubel")||rennT-Z.seit>=zfSimVon(ZF_REGIE.minS)){
        if(!cur||cur.id!==w.id||cur.duell!==w.duell)Z.wechsel++;
        Z.shot=w; Z.seit=rennT; if(w.abl)Z.ablT=rennT;
      }
      const sh=Z.shot;
      if(bahnFokus!==sh.id){ bahnFokus=sh.id; ttRegieSeit=rennT; }
      Z.id=sh.id; Z.regel=sh.regel; Z.grund=sh.grund; Z.angriff=!!sh.angriff; Z.abl=!!sh.abl; Z.feld=!!sh.feld; if(sh.regel===5&&sh.duell!=null&&da(sh.duell))Z.duell={a:sh.id,b:sh.duell};
    } else if(!bahnFokusAuto||halt){ Z.regel=halt?1:0; Z.id=null; }
    // Bestzeit-Geist: letztes Viertel des gerade gefilmten Fahrers, nur wenn es um einen Platz oder den Teamsieg geht (Chris, 13.12.)
    const f=bahnFokus!=null?LAEUFER.find(o=>o.id===bahnFokus):null, hs=bahnHotSeat();
    if(f&&f.fertig==null&&(f.startT||0)<=rennT&&hs&&hs.u!==f&&f.pos>=ZF_REGIE.geistAb&&!halt){
      const e=A.reihe.find(r=>r.id===f.id), fertigeZeiten=A.reihe.filter(r=>r.art==="ziel"&&r.zeit!=null).map(r=>r.zeit).sort((a,b)=>a-b).slice(0,3);
      const genug=A.reihe.filter(r=>r.art==="ziel").length>=Math.max(4,Math.ceil(LAEUFER.length/3));
      const platzNah=genug&&e&&e.zeit!=null&&fertigeZeiten.some(t=>Math.abs(e.zeit-t)<=ZF_REGIE.geistNaheS);
      const teamNah=offen.length<=2&&Math.abs(A.seiten[0]-A.seiten[1])<=3;
      if(!Z.ent||Z.ent.id!==f.id)Z.ent={id:f.id,r:offen.length===1?zfEntscheidungsRechnung(f):null};     // einmal je Fahrer gerechnet
      const offenEntschieden=offen.length===1&&Z.ent.r&&Z.ent.r.art!=="grenze";                          // steht der Sieg schon fest, geht es um nichts mehr
      if(!offenEntschieden&&(platzNah||teamNah||offen.length===1)){
        const te=Math.max(0,rennT-(f.startT||0)), pos=bahnGeistPosition(hs,te);
        Z.geist={id:hs.u.id,n:hs.u.n,pos,fahrer:f.id,abstand:e&&e.zeit!=null?+(e.zeit-bahnRealSek(hs.zeit)).toFixed(2):null,zeit:bahnRealSek(hs.zeit)};
      }
    }
    // Regel 7: ruhige Phase. Ruhe zaehlt, solange nur Regel 4 oder 6 gilt (oder keine); ein Duell (5) haelt den Zaehler an, Halt, Entscheidung, Zieleinlauf um einen
    // Platz und jeder Fahrer ueber 85 % setzen ihn zurueck. Nach 20 s Ruhe zeigt die Regie die Gesamttabelle etwa 6 s, hoechstens dreimal je Rennen, nie bei einem
    // Einblender. (Zuschauzeit; ein Rennen hat fast immer irgendwo ein Duell, deshalb zaehlt die Ruhe zusammen statt am Stueck.)
    const dt=Math.max(0,Math.min(0.5,rennT-(Z.tRuhe==null?rennT:Z.tRuhe))); Z.tRuhe=rennT;
    const nahZiel=fahrende.some(u=>u.pos>=0.95)||!A.reihe.some(r=>r.art==="ziel");     // ein Zieleinlauf laeuft gerade (oder es gibt noch nichts zu vergleichen): Zaehler pausiert, keine Tabelle
    if(Z.halt||halt||nahZiel){ Z.tabelle=null; }          // Zaehler pausiert (zaehlt ueber das ganze Rennen zusammen), nie eine Tabelle ueber Halt oder Zieleinlauf
    else if(Z.tabelle){ if(Z.einb||Z.regel===5)Z.tabelle=null; }
    else {
      if(Z.regel===0||Z.regel===4||Z.regel===6)Z.ruhe=(Z.ruhe||0)+dt;
      if(!Z.einb&&!Z.warte&&Z.regel!==5&&(Z.ruhe||0)>=zfSimVon(ZF_REGIE.ruhigS)&&Z.tabAnz<ZF_REGIE.tabelleMax){ Z.tabelle={bis:rennT+zfSimVon(ZF_REGIE.tabelleS)}; Z.tabAnz++; Z.ruhe=0; }
    }
  }
  // Der Teil des Regie-Zustands, den HUD und Kamera lesen (reine Ausgabe, kein Rechnen).
  function zfRegieAusgabe(){
    const Z=zfRegZ; if(!Z||Z.erster!==LAEUFER[0])return null;
    const einb=!done&&Z.einb&&rennT<Z.einb.bis?{id:Z.einb.id,art:Z.einb.art,seite:Z.einb.seite,n:Z.einb.n,kopf:Z.einb.kopf,titel:Z.einb.titel,zeilen:Z.einb.zeilen}:null;
    return {regel:Z.regel,grund:Z.grund,id:Z.id,einb,tabelle:!done&&!!(Z.tabelle&&rennT<Z.tabelle.bis),tabellenAnz:Z.tabAnz,
      geist:!done&&Z.geist?{n:Z.geist.n,abstand:Z.geist.abstand,zeit:Z.geist.zeit}:null,duell:Z.duell?{a:Z.duell.a,b:Z.duell.b}:null};
  }
  // Die Kamera fragt: gehoert zu diesem Fahrer ein Duell-Partner, dessen Bild-Naehe ebenfalls stimmt? (61-09, Zweier-Einstellung)
  function zfRegieDuellPartner(u){
    const Z=zfRegZ; if(!Z||!Z.duell||Z.erster!==LAEUFER[0])return null;
    const id=Z.duell.a===u.id?Z.duell.b:(Z.duell.b===u.id?Z.duell.a:null);
    return id==null?null:(LAEUFER.find(o=>o.id===id&&o.fertig==null)||null);
  }

  // ===================================================================================
  // SONDEN ZEITFAHREN (time-trial) (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenTimeTrial()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenTimeTrial(){ return {
    // 64-11 (nur Messung/Aufnahme): Stufen der Schwaeche, laufender Ruf, Einbruch, Jubel
    zfSchwaeche:(qa)=>zfSwStand(qa),
    // VORRAT (28.12., 61-09 zfHStreckeHolen): baut nacheinander nur die Karten aller Etappen des Spiels `saat` (kein Rennschritt), damit ihre Strecken an `__olyZfStreckenMelde` gehen. Wertet nichts.
    zfStreckenVorrat:(saat)=>{
      const M=MOTOREN["time-trial"], g=M.sichern(); M.vorher(); stumm=true;
      try{ M.bau(saat); if(zfRfEcht()){ zfSimWelt(); for(let i=1;i<ZF_RF_ETAPPEN_N;i++){ zfRfIdx=i; zfRfUebergang=true; bauSpurt(zfRfSaatEtappe(i)); zfSimWelt(); } } } finally { stumm=false; M.zurueck(g); }
    },
    // ZEITFAHREN-RUNDFAHRT (61-12): Messhebel zeitfahrenRundfahrt([{art,typ,gebiet}x3]|null) VOR dem Bau (gibt den vorigen Wert zurueck); Stand der laufenden Rundfahrt.
    // PAAR-MARKE (20.12., 61-12): Rueckweg-Hebel false = keine Marke (Karten und Kamera bleiben); null/true = an. Lesesonde: Log der gezeigten Paar-Karten mit Abstaenden. Schreibt sonst nichts.
    zfPaarMarke:(v)=>{ if(v!==undefined)zfPaarMarkeQa=(v===false)?false:null; return {qa:zfPaarMarkeQa,steht:zfPaarKarten().map(k=>({art:k.art,akteur:k.a.n,ziel:k.b.n,wort:k.wort,bis:+k.bis.toFixed(2)})),log:zfPaarLog.slice()}; },
    zeitfahrenRundfahrt:(satz)=>{ const vorher=ZF_RF_QA; ZF_RF_QA=Array.isArray(satz)?satz:null; return vorher; },
    zeitfahrenRundfahrtStand:()=>zfRfStand(),
    // ZURUFE (Kern 20-10): Stand, Rufen, Rufe von ausserhalb; zurufeQa nur Test/Aufnahme (an true/false/null, cotrainer:false schaltet den Co-Trainer ab, liste ersetzt die Rufe)
    zurufStand:()=>zrBrueckeStand(),
    zuruf:(seite,ruf)=>zrRufen(seite,ruf),
    zurufeSetzen:(liste)=>zrSetzen(liste),
    zurufProtokoll:()=>zrZ?zrZ.log.slice():[],
    zurufeQa:(q)=>zrQa(q),
    zurufBilanz:(seite)=>zrBilanz(seite),
    // nur Test/Messung: die gesetzte Rufliste stumm fahren (Messwerte wie in der Bilanz, aendert nichts) bzw. das Rennen selbst stumm zu Ende fahren (danach steht das Spiel fertig da)
    zurufLauf:(saat)=>{ const M=MOTOREN["time-trial"], g=M.sichern(); try{ return zfZrLauf(saat); } finally { M.zurueck(g); } },
    zurufSpielEnde:(saat)=>{ const M=MOTOREN["time-trial"], alt=stumm; stumm=true; try{ M.vorher(); M.bau(saat); M.lauf(); } finally { stumm=alt; } return done; },   // am Ende: hat sich jeder Ruf ausgewirkt? hoechstens ein stummer Lauf je Aufruf (Kern 20-10)
    zeitfahrenSoloRangQa:(v)=>{ const vorher=ZF_SR_QA; ZF_SR_QA=(v===true||v===false)?v:null; return vorher; },   // 02.01.: Messhebel Solo-Rang nach Etappenzeit (null = Umschlag)
    zurufSchutzQa:(v)=>{ const vorher=ZF_ZS_QA; ZF_ZS_QA=(v===true||v===false)?v:null; return vorher; },   // 02.01.: Messhebel echter Schutz (null = Umschlag)
    rennRollenQa:(v)=>{ const vorher=ZF_RO_QA; ZF_RO_QA=(v===true||v===false||(v&&typeof v==="object"))?v:null; return vorher; },   // 02.01.: Messhebel Rollen (null = Umschlag, {rollen:[Seite0,Seite1]} = Plan)
    rennRollenStand:()=>zfRoBericht(),
    // 30.12., nur Messen/Test: faehrt die gesetzte Rundfahrt stumm zu Ende und gibt Gesamtzeiten (Anzeige-s), Rufprotokoll und Etappendauern (Spieluhr) zurueck; aendert am laufenden Spiel nichts.
    zurufWirkungProbe:(saat)=>{
      const M=MOTOREN["time-trial"], g=M.sichern(); M.vorher(); stumm=true;
      try{ M.bau(saat); M.lauf(); return {zeit:Object.fromEntries(LAEUFER.map(u=>{ const v=bahnZeit(u); return [zfRfSchluessel(u),v==null?null:+bahnRealSek(v).toFixed(2)]; })), log:zrZ?zrZ.log.slice():[], dauer:zfRfDauer.concat([rennT]).map(d=>+d.toFixed(2))}; }
      finally { stumm=false; M.zurueck(g); }
    },
    zurufWirkungQa:(v)=>{ const vorher=ZF_ZW_QA; ZF_ZW_QA=(v===true||v===false)?v:null; return vorher; },   // 30.12.: Messhebel spuerbare Folgen (null = Umschlag)
    zeitfahrenKontaktNaehe:(v)=>{ const vorher=ZF_KN_QA; ZF_KN_QA=(v===true||v===false)?v:null; return vorher; },   // Kontakt-Naehe (61-12/64-06): Messhebel null|true|false VOR dem Bau (gibt den vorigen Wert zurueck)
    zeitfahrenKarte:(v)=>{ const vorher=ZF_KA_QA; ZF_KA_QA=(v===true||v===false)?v:null; return vorher; },   // Echte Karte (61-12): Messhebel null|true|false VOR dem Bau (gibt den vorigen Wert zurueck)
    zeitfahrenEtappenProfil:(v)=>{ const vorher=ZF_EP_QA; ZF_EP_QA=(v===true||v===false)?v:null; return vorher; },   // Etappen-Profil (61-12): Messhebel null|true|false VOR dem Bau (gibt den vorigen Wert zurueck)
    zeitfahrenEtappenProfilStaerke:(f)=>{ const vorher=ZF_EP_STAERKE_QA; ZF_EP_STAERKE_QA=(typeof f==="number"&&f>=0)?f:null; return vorher; },   // Etappen-Profil: Messhebel Faktor auf alle Delta-Zahlen (null = Vorgabe ZF_EP_STAERKE)
    zeitfahrenEtappenProfilTabelle:()=>({basis:BAHN_ART["time-trial"].rezept,roh:ZF_EP_ROH,zaehler:ZF_EP_ZAEHLER,typFaktor:ZF_EP_TYPFAKTOR,artRoh:ZF_EP_ART_ROH,artZaehler:ZF_EP_ART_ZAEHLER,artFaktor:ZF_EP_ART_FAKTOR,delta:zfEpDelta()}),   // Etappen-Profil: Lesesonde der Tabelle (Waechter tests/zeitfahren-etappen-profil-tabelle.test.ts)
    zeitfahrenRundfahrtGleich:(s)=>{ const vorher=ZF_RF_GLEICH_QA; ZF_RF_GLEICH_QA=(typeof s==="number"&&s>=0)?s:null; return vorher; },   // R5: Messhebel Zeitgleichheits-Luecke in Anzeige-Sekunden (null = 0,5), nur Test und Kalibrierung
    zfFeldLauf:(saat,opt)=>zfFeldLauf(saat,opt),   // R7: Feld-Spur fuer den Kamera-Waechter (tests/zeitfahren-feld-waechter.test.ts), nur Lesen
    zfFeld:()=>zfRfR7Stand(),   // R7: Lesesonde, Gruppen (Name, Abstand, Mitglieder), Abloesungen und Tempofaktoren je Laeufer, schreibt nichts
    zeitfahrenRundfahrtFeld:(q)=>{ const vorher=ZF_RF_R7_QA; ZF_RF_R7_QA=q&&typeof q==='object'?q:null; return vorher; },   // R7: Messhebel, {aus:true} schaltet nur das Hauptfeld und die Fuehrungsarbeit ab (Vergleich mit R6), null = Regel
    zfSchiri:()=>zfSchiriStand(),   // 61-14: Lesesonde, Schiri der Etappe, Protokoll der Urteile, Zaehler, Zuschlaege, Ausgeschiedene; schreibt nichts
    schiriQa:(q)=>{ const vorher=ZF_SCHIRI_QA; ZF_SCHIRI_QA=(q===true||q===false||(q&&typeof q==='object'))?q:null; return vorher; },   // 61-14: Messhebel true|false|{id,sehen,haerte,zeitstrafeS,aus}|null (null = Umschlag), nur Aufnahme und Test
    zfBeziehungen:()=>zfBzStand(),   // B3b: Lesesonde, Beziehungen im Feld (Paare, Wert, Posten), laufende Faeden, Persoenlichkeit je Laeufer, schreibt nichts
    beziehungenQa:(q)=>{ const vorher=ZF_BZ_QA; ZF_BZ_QA=q&&typeof q==='object'?q:null; return vorher; },   // B3b: Messhebel {karte:{Name:{Anderer:Wert}}}|{dicht:true}|{aus:true}|null (null = Daten der Spieler), nur Aufnahme und Test
    zfTaktik:()=>zfRfR6Stand(),   // R6: Lesesonde, Fahrertyp, Neigung und laufender Angriff je Laeufer, schreibt nichts
    zeitfahrenRundfahrtTaktik:(q)=>{ const vorher=ZF_RF_R6_QA; ZF_RF_R6_QA=q&&typeof q==='object'?q:null; return vorher; },   // R6: Messhebel, {aus:true} schaltet nur Angriffe/Sprint ab (Vergleich), {boost:1.2} aendert die Angriffsstaerke, null = Regel
    zfWindschatten:()=>zfRfWindschattenStand(),   // R5: Lesesonde, wer gerade im Windschatten laeuft (Vordermann, Abstand in m, Feld ja/nein, Verbrauchsfaktor), schreibt nichts
    zeitfahrenEtappenLaenge:(an)=>{ const vorher=ZF_EL_QA; ZF_EL_QA=an==null?null:!!an; return vorher; },   // 20.12.: Messhebel (null = Umschlag-Feld, true/false erzwingt); wirkt beim naechsten Bau, nur in einer Rundfahrt mit Abschnitten
    streckenAbschnitte:(an)=>{ const vorher=ZF_AB_QA; ZF_AB_QA=an==null?null:!!an; return vorher; },   // S1: Messhebel (null = Umschlag-Feld, true/false erzwingt); wirkt beim naechsten Bau und nur in einer Rundfahrt
    zeitfahrenRundfahrtStrecke:(t)=>{ const vorher=ZF_RF_STRECKE_QA; ZF_RF_STRECKE_QA=t&&typeof t==='object'?t:null; return vorher; },   // R3: Messhebel Faktor/Startabstand je Etappenart, null = Tabelle
    zfProfil:(m)=>zfProfilSetzen(m),   // HUD-Runde 1 (18.12.): Hoehenprofil unten "klein" oder "zu" (HUD-Knopf), ohne Argument nur lesen; nur Anzeige
    zeitfahrenRundfahrtWeiter:()=>zfRfTafelWeiter(),   // R2: die Etappentafel wegklicken (HUD-Knopf), gibt zurueck, ob eine Tafel stand
    // BAHN-KONTAKT (H4b): Messhebel bahnKontakt("neu"|"alt"|null) (vor dem Umschlag), Stand des zuletzt gebauten Rennens mit Zaehlern und Ereignisliste.
    bahnKontakt:(r)=>{ const vorher=ZF_KO_EXPLIZIT; ZF_KO_EXPLIZIT=(r==='neu'||r==='alt'||r==='qaabprall'||/^qa\d*$/.test(String(r)))?r:null; return vorher; },
    bahnKontaktStand:()=>zfKontaktStand(),
    // STRECKEN-ABSCHNITTE S2 (61-13): Stand der Abschnitte und Zaehler je Etappe; Messhebel zfAbschnitteQa({risiko,sturz,tackle}|null) fuer Aufnahmen (nie im Spiel)
    zfAbschnitte:()=>zfAbsStand(),
    zfAbschnitteQa:(q)=>{ const v=ZF_ABS_QA; ZF_ABS_QA=q||null; return v; },
    // QA/Aufnahme (14.12.): im laufenden Rennen zwei fahrende Laeufer (Gast und Heim) dicht an die Bruecke der Rechnung stellen (Opfer 0,505, Angreifer 0,495, Angreifer schneller)
    // und den naechsten Rempler zum Lava-Sturz erzwingen; bahnKontaktSturz(false) hebt das wieder auf. Nur Messhebel, nie im Spiel.
    bahnKontaktSturz:(an)=>{
      if(an===false){ ZF_KO_TEST=null; return null; }
      const f=LAEUFER.filter(u=>u.fertig==null&&(u.startT||0)<=rennT), b=f.find(u=>u.seite===1)||f[1], a=f.find(u=>u.seite===0&&u!==b)||f.find(u=>u!==b);
      if(!a||!b)return null;
      ZF_KO_TEST={stoss:true,sturz:true,hilfe:false}; b.pos=0.505; a.pos=0.495; a.v=300; b.v=100;
      return {angreifer:a.n,opfer:b.n};
    },
    // BAHN-KONTAKT-PROBE (H4b): stellt zwei Laeufer an eine feste Stelle und erzwingt "raus", "sturz" oder "hilfe"; liefert Ausgangspunkt, Verlauf von
    // u.pos waehrend der Sperre und den Wiedereinstieg (Test: der Gesperrte laeuft erst nach der Rueckkehr an den Ausgangspunkt weiter).
    bahnKontaktProbe:(modus,saat)=>{
      const M=MOTOREN["time-trial"], gesichert=M.sichern(), vorher=ZF_KO_EXPLIZIT;
      ZF_KO_EXPLIZIT="neu"; ZF_KO_TEST={stoss:true,sturz:modus==="sturz",hilfe:modus==="hilfe"};
      stumm=true;
      try{
        if(M.vorher)M.vorher(); M.bau(saat||1337);
        const a=LAEUFER.find(u=>u.seite===0), b=LAEUFER.find(u=>u.seite===1), h=LAEUFER.find(u=>u.seite===1&&u!==b);
        for(const u of LAEUFER){ u.startT=(u===a||u===b||u===h)?0:9999; u.pos=0; }
        const pos0=modus==="sturz"?0.52:0.30;
        b.pos=pos0; a.pos=pos0-0.007; if(h)h.pos=pos0+0.006;   // Helfer ~1 m vor dem Opfer: Hilfe gibt es nur in echter Naehe (ZF_KO.hilfeM)
        a.v=300; b.v=100; if(h)h.v=100;
        let zeile=[], begonnen=false, ende=null, g=0, einstieg=null;
        const zb=zfKoU.get(b);
        while(g<4000&&!done){
          stepSpurt(1/60); g++;
          if(zb.rest>0){ begonnen=true; zeile.push(+b.pos.toFixed(5)); }
          else if(begonnen){ einstieg=+b.pos.toFixed(5); ende=g; break; }
        }
        const hz=h?zfKoU.get(h):null;
        // Support-Punkte in der Wertung: gleiche feste Zielzeiten fuer alle, dann bahnRangliste() mit und ohne Kontakt-Gate; die Differenz
        // beim Helfer ist genau zfKontaktSupportPunkte (dieselbe Funktion fuer Anzeige und Buchung). Schreibt nur in die gesicherte Probe-Welt.
        let supRangliste=0;
        if(h){
          LAEUFER.forEach((u,i)=>{ u.fertig=(u.startT||0)+60+i; });
          const mit=bahnRangliste().punkte.get(h.id); zfKoAn=false;
          const ohneG=bahnRangliste().punkte.get(h.id); zfKoAn=true;
          supRangliste=+(mit-ohneG).toFixed(4);
        }
        return {modus, pos0, begonnen, posMin:Math.min(...zeile), posMax:Math.max(...zeile), schritte:zeile.length, einstieg, brueckenkopf:ZF_KO.bruecke[0],
          art:zb.art, stand:zfKontaktStand(), helferSupSim:hz?+hz.supSim.toFixed(4):0, dauerSim:+zb.dauer.toFixed(4), dehnung:zfKoDS(), supRangliste};
      } finally { stumm=false; ZF_KO_TEST=null; ZF_KO_EXPLIZIT=vorher; M.zurueck(gesichert); }
    },
    // ZEITFAHREN-SEITENANSICHT (Task #155): ohne Argument nur die Abfrage, ob sie gerade gezeichnet
    // wird; mit false/true wird sie fuer QA-Vergleiche (alte Draufsicht gegen neue Seitenansicht) aus-/
    // eingeschaltet. Reine Anzeige.
    zfSeite:(an)=>{ if(an!==undefined)zfSeiteErlaubt=!!an; return zfSeite(); },
    // ZEITFAHREN ISO (61-09, 12.12.): "seite" schaltet auf die bisherige Seitenansicht zurueck, "iso" (oder null) auf die Iso-Welt; ohne Argument nur die Abfrage.
    zfAnsicht:(v)=>{ if(v!==undefined)zfAnsichtQa=(v==="seite")?"seite":null; return zfIso()?"iso":(zfSeite()?"seite":"keine"); },
    // Lesesonde der Iso-Regie: Stufe, Einstellung, Grund, Ansage, Kamera, Laeufer im Bild (nur Anzeige, schreibt nichts)
    // SICHT-WAECHTER (13.12.): die Spur eines ganzen Zeitfahrens fuer lib/battle/sicht-waechter.ts (opt: kontakt "neu"|"qa"|"qa1", welt, schritt, zeichnen)
    zfSichtLauf:(saat,opt)=>zfSichtLauf(saat,opt),
    // SUPPORT-KARTE (20.12.): Lesesonde fuer Aufnahmen und Pruefungen: die gerade anstehende oder stehende Karte mit Paar, Abstaenden (Rechnung, Boden, Bild) und ob beide im Bild stehen; schreibt nichts
    zfSupportKarte:()=>{ const K=zfSupK, h=zfKontaktHalt(); if(!K)return {karte:null,halt:h?[h.a.n,h.b.n,h.art]:null,anzahl:zfSupKLog.length};
      const p=laeuferXY(K.a), q=laeuferXY(K.b), fa=zfRfAn()?zfRfFuss(K.a):null, fb=zfRfAn()?zfRfFuss(K.b):null;
      return {karte:{art:K.art,akteur:K.a.n,ziel:K.b.n,steht:!!K.eintrag,ereignisT:+K.t0.toFixed(2),bis:+K.bis.toFixed(2)},halt:h?[h.a.n,h.b.n,h.art]:null,anzahl:zfSupKLog.length,rennT:+rennT.toFixed(2),
        rechnungM:+(Math.abs(K.a.pos-K.b.pos)*zfKoMeter()).toFixed(2), bodenM:fa&&fb?+Math.hypot(fa[0]-fb[0],fa[1]-fb[1]).toFixed(2):null, bildPx:+Math.hypot(p.x-q.x,p.y-q.y).toFixed(1), figPx:+(64*zfIsoFigur()).toFixed(1),
        imBild:[zfSupKImBild(K.a),zfSupKImBild(K.b)]}; },
    zfIsoProbe:()=>({an:zfIso(), stufe:zfIsoK.stufe, T:zfIsoStufe(), einstellung:zfIsoK.einstellung, grund:zfIsoK.grund, ansage:zfIsoK.ansage, frei:!!zfIsoK.frei, zoomF:+zfIsoK.zoomF.toFixed(3), knopf:zfIsoKnopfHit?{x:zfIsoKnopfHit.x,y:zfIsoKnopfHit.y,b:zfIsoKnopfHit.b,h:zfIsoKnopfHit.h}:null, manuell:zfIsoManuell(),
      satz:zfIsoK.satz, figurPx:+(64*zfIsoFigur()).toFixed(1), kamera:[zfIsoK.x,zfIsoK.y], ziele:LAEUFER.map(u=>{ const z=zfIsoLaeuferZiel(u); return [u.id,+z[0].toFixed(2),+z[1].toFixed(2)]; }), folgt:zfIsoK.id, fokus:bahnFokus, auto:bahnFokusAuto, rennT, fig:+(64*zfIsoFigur()).toFixed(1), bild:zfIsoSicht.map(q=>({...q})), karte:zfIsoKarteHit?{x:zfIsoKarteHit.x,y:zfIsoKarteHit.y,b:zfIsoKarteHit.b,h:zfIsoKarteHit.h}:null}),
    // Welt-Daten fuer Pruefungen: Masse, hoechste und tiefste Stufe, Weglaenge
    // Welt-Id erzwingen (QA, "hoellenschlund" | "standard"; null = Wahl nach Kulisse); gibt die Welt-Daten zurueck (H2: welt, gemalt, atlas gebacken)
    zfStrecke:(k)=>{ if(k!==undefined)zfIsoStreckeQa=(k===null||k==="")?null:String(k); const w=zfIsoWelt(); try{ draw(); }catch(e){} return {gemalt:!!w.gemalt,schluessel:zfIsoStreckeSchluessel(),atlas:!!w.atlas,erzeugt:(w.thema&&w.thema.gemalt&&w.thema.gemalt.erzeugt)||null}; },   // Strecke aus Seed (61-09): "fest" = alte Strecke, Text = Seed, null = aus dem Spiel
    zfStreckeProbe:()=>zfIsoStreckeProbe(),
    zfRelief:(alt,hart)=>zfRProbe(alt,hart),   // Hoehenrelief (61-10): hoechster Punkt, Tiefenbild da, wie oft Gelaende Figuren/Requisiten zugedeckt hat
    zfStreckeKarte:(breite)=>{ const w=zfIsoWelt(); if(!w.gemalt||!w.atlas)return null; const b=breite||1344, k=document.createElement("canvas"); k.width=b; k.height=Math.round(w.AH*b/w.AW); k.getContext("2d").drawImage(w.atlas.atl,0,0,k.width,k.height); return k.toDataURL("image/jpeg",0.85); },   // QA/Kontaktbogen: der ganze gemalte Atlas der Strecke als Bild
    zfBlickProbe:()=>zfIsoBlickProbe(),   // Laufrichtung (13.12.): Sektor, gezeigte Richtung, Bildposition je Laeufer (61-09)
    zfFussProbe:()=>zfIsoFussProbe(),   // H2 Nachbesserung 2: Randlage der angezeigten Fuesse (61-09)
    // Sonde Zuschauer (21.12.): ohne Argument die Liste der Gruppen {name,gx,gy,spiegel}; mit Nummer i stellt sie die freie Kamera auf Gruppe i (Wunsch-Zoom zoom, Standard 3)
    zfZuschauerSonde:(i,zoom)=>{ const w=zfIsoWelt(), l=w.szene.filter(q=>/^r_zuschauer_/.test(q.name)); if(i===undefined)return l.map(q=>({name:q.name,gx:q.gx,gy:q.gy,spiegel:!!q.spiegel})); const q=l[i]; if(!q)return null;
      if(zoom!==null){ const z=zfIsoZiel(q.gx,q.gy,q.h); zfIsoK.zoomF=zoom||3; zfIsoFreiSetzen(z[0],z[1]+1.2,"QA Zuschauer"); if(zfIsoK.frei){ zfIsoK.frei.x=z[0]; zfIsoK.frei.y=z[1]+1.2; zfIsoK.x=z[0]; zfIsoK.y=z[1]+1.2; } }
      return {name:q.name,gx:q.gx,gy:q.gy,spiegel:!!q.spiegel,bild:zfIsoBild(q.gx,q.gy,q.h)}; },
    zfIsoWelt:(id)=>{ if(id!==undefined)zfIsoWeltQa=id||null; const w=zfIsoWelt(); let hmax=-9,hmin=9; for(const v of w.c){ hmax=Math.max(hmax,v); hmin=Math.min(hmin,v); } return {WB:w.WB,HB:w.HB,L:w.L,hmax,hmin,szene:w.szene.length,bruecke:Array.from(w.typ).filter(t=>t===3).length,welt:w.welt,gemalt:!!w.gemalt,atlas:!!w.atlas,atlasFehler:w.atlasFehler||null,requisiten:w.reqStat||null,tor:w.torLage||null}; },
    // ZEITFAHREN-FOLGEKAMERA (Rework 16.11.): Lesesonde fuer QA/Screenshots -- wer ist Fokus, wo steht die Kamera,
    // wie weit sind die Laeufer, wie voll ist ihre Puste und in welche Richtung bewegt sie sich. Schreibt nichts.
    zfProbe:()=>({rennT, fokus:bahnFokus, auto:bahnFokusAuto, done, zoom:cam.zoom, cx:cam.cx, seite:zfSeite(),
      punkte:zfBandPunkte.map(k=>({...k})),
      laeufer:LAEUFER.map(u=>({id:u.id,n:u.n,groesse:u.groesse,seite:u.seite,pos:u.pos,startT:u.startT||0,fertig:u.fertig,leer:!!u.leer,
        reserve:u.reserve,reserveMax:u.reserveMax,trend:zfPusteTrend(u),gefangen:u.gefangen||0,v:u.v}))}),
    // TIME-TRIAL J2 AMPEL-SONDE (04.10.): faehrt n Rennen je Paarung stumm und spielt danach
    // die Ampel-Logik aus updateHudBahn() in ECHTER Zeitreihenfolge nach (Messpunkt-Ereignis
    // bei startT+mp[k], Zieleinlauf bei fertig — der Hot Seat ist zu jedem Zeitpunkt der
    // Schnellste unter den bis dahin Angekommenen). Zaehlt Kipppunkte (Farbwechsel) und Hot-
    // Seat-Wechsel je Rennen. Reine Diagnose, kein Eingriff in die Rennen.
    ttAmpelProbe:(opt)=>{
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN["time-trial"], gesichert=M.sichern(), kaderVorher={SQUAD,OPP}, mutatorenVorher=MUTATOREN;
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const rennen=[];
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=zieheMutatorenWieSpiel(20260823+i*15485863);
            M.bau(saat0+i*schritt); M.lauf();
            const P=BA().ampelPunkte||[], ev=[];
            for(const u of LAEUFER){
              (u.mp||[]).forEach((t,k)=>{ if(t!=null)ev.push({t:(u.startT||0)+t,art:"mp",u,k}); });
              if(u.fertig!=null)ev.push({t:u.fertig,art:"ziel",u});
            }
            ev.sort((a,b)=>a.t-b.t||(a.art==="ziel"?-1:1));
            const fertig=[], farbe=new Map(); let kipp=0, hsWechsel=0, hsId=null;
            for(const e of ev){
              if(e.art==="ziel"){ fertig.push(e.u);
                const hs=fertig.reduce((b,x)=>!b||bahnZeit(x)<bahnZeit(b)?x:b,null);
                if(hsId!=null&&hs.id!==hsId)hsWechsel++; hsId=hs.id; continue; }
              const hs=fertig.reduce((b,x)=>!b||bahnZeit(x)<bahnZeit(b)?x:b,null);
              let ref=null;
              if(hs&&hs!==e.u&&hs.mp&&hs.mp[e.k]!=null)ref=hs.mp[e.k];
              else for(const x of LAEUFER){ if(x===e.u||!x.mp||x.mp[e.k]==null||(x.startT||0)+x.mp[e.k]>e.t)continue; if(ref==null||x.mp[e.k]<ref)ref=x.mp[e.k]; }
              if(ref==null)continue;
              const f=e.u.mp[e.k]<ref?"gruen":"rot", vorher=farbe.get(e.u.id);
              if(vorher&&vorher!==f)kipp++;
              farbe.set(e.u.id,f);
            }
            rennen.push({label:v?v.label:null, kipppunkte:kipp, hotSeatWechsel:hsWechsel, messpunkte:ev.filter(e=>e.art==="mp").length, P:P.length});
          }
        }
      } finally {
        MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return rennen;
    },
    // ZEITFAHREN-STRECKE (28.11., s. ZF_STRECKE_KONSTANTE) -- MESSHEBEL: zeitfahrenStrecke("alt"|"lang"|"dicht") setzt die Regel ausdruecklich
    // (vor dem Kader-Umschlag), ein Objekt {faktor, startAbstand} misst eine Variante der langen Strecke, null = Umschlag/Vorgabe.
    // Wirkt ab dem naechsten gebauten Rennen. Liefert den vorherigen Hebel (null = keiner) und die Konstanten zurueck.
    zeitfahrenStrecke:(r)=>{
      const vorher={explizit:ZF_STRECKE_EXPLIZIT?{...ZF_STRECKE_EXPLIZIT}:null, konstante:JSON.parse(JSON.stringify(ZF_STRECKE_KONSTANTE))};
      if(r==="alt")ZF_STRECKE_EXPLIZIT=ZF_STRECKE_KONSTANTE.alt;
      else if(r==="lang")ZF_STRECKE_EXPLIZIT=ZF_STRECKE_KONSTANTE.lang;
      else if(r==="dicht")ZF_STRECKE_EXPLIZIT=ZF_STRECKE_KONSTANTE.dicht;
      else if(r&&typeof r==="object")ZF_STRECKE_EXPLIZIT={...ZF_STRECKE_KONSTANTE.lang,...r,regel:"lang"};
      else ZF_STRECKE_EXPLIZIT=null;
      return vorher;
    },
    // Die Regel, die ein jetzt gebautes Zeitfahren nehmen wuerde, und die des zuletzt gebauten Bahnrennens (Tests/HUD-Sonden).
    zeitfahrenStreckeStand:()=>({waehlt:{...zeitfahrenStreckeWaehlen()}, rennen:{...bahnZfStrecke}}),
    // ZEITFAHREN-STRECKENTYP (14.12., 61-11) -- MESSHEBEL: zeitfahrenTyp("flach"|"bergig"|"kopfstein"|"dirt"|"klassisch") setzt den Typ ausdruecklich (vor dem
    // Kader-Umschlag), null = Umschlag/Klassik. Wirkt ab dem naechsten gebauten Rennen. Liefert den vorherigen Hebel zurueck.
    zeitfahrenTyp:(r)=>{
      const vorher={typ:ZF_TYP_EXPLIZIT, ueber:ZF_TYP_UEBER};
      // Objekt {typ, ueber:{feld:wert}} (nur Kalibrierung): einzelne Felder des Typs ueberschreiben, z. B. {typ:"kopfstein",ueber:{pflasterKosten:0.3}}
      if(r&&typeof r==="object"){ ZF_TYP_EXPLIZIT=ZF_TYPEN[r.typ]?r.typ:null; ZF_TYP_UEBER=r.ueber||null; }
      else { ZF_TYP_EXPLIZIT=(typeof r==="string"&&ZF_TYPEN[r])?r:null; ZF_TYP_UEBER=null; }
      return vorher; },
    // Typ, den ein jetzt gebautes Zeitfahren nehmen wuerde, und der des zuletzt gebauten Rennens samt Zonen und Belag (Tests, HUD-Sonden).
    zeitfahrenTypStand:()=>({waehlt:zfTypWaehlen(), rennen:bahnZfTyp, gelaende:(BA().gelaende||[]).map(z=>({...z})), belag:(BAHN_ART["time-trial"].belag||[]).map(z=>({...z}))}),
    // ZEITFAHR-WESTE GEGEN DEN VOLLEN KADER (Review-Fund an PR #952, 16.09.): derselbe
    // Fehler wie beim urspruenglichen Aero-Helm-Entwurf darf sich hier nicht wiederholen —
    // "an ein, zwei Beispielfiguren sieht gut aus" ist keine Verifikation gegen die 17
    // tatsaechlichen SQUAD/OPP-Kaderfiguren, von denen JEDE eine eigene Kopf-/Vollbild-
    // Dekoration traegt (s. Kommentar bei ZF_BRUST/BAU). Rein diagnostisch wie renderProbe/
    // hockeyschlaegerProbe daneben: zeichnet die Figur GENAU wie renderProbe(name,"walk",
    // false,dir) (Anker fest bei 32/46, kein Live-Duell noetig) und haengt DANACH exakt die
    // PRODUKTIONS-Ankerformel/-Zeichenfunktion aus DISZIPLIN_PROP["time-trial"] an — kein
    // zweites, potenziell abweichendes Formel-Duplikat, dieselbe Rechnung wie in
    // zeichneSpurt(). `dir` (0-3, Default 3="rechts" — der auf der geraden Bahn praktisch
    // einzig erreichte Fall, s. Kommentar bei ZF_BRUST) waehlt die Blickrichtung wie bei
    // renderProbe. Kein rr()-Aufruf, kein Gameplay-Seiteneffekt.
    zeitfahrWesteProbe:(name,dir)=>{
      const c=document.createElement("canvas"); c.width=64; c.height=64;
      const ctx=c.getContext("2d");
      const richtung=[[0,-5],[-5,0],[0,5],[5,0]];
      const d=dir!==undefined&&dir!==null?dir:3;
      const [vx,vy]=richtung[d];
      const kaderEintrag=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      const u={n:name,x:32,y:46,vx,vy,id:0,groesse:kaderEintrag?kaderEintrag.groesse??null:null,
        lunge:0,down:false,side:0,hop:0};
      zeichneSprite(ctx,u,32,46,false);
      const prop=DISZIPLIN_PROP["time-trial"];
      const bahnRicht=blickAus(u);
      const bp=prop.brust[bahnRicht]||prop.brust[2];
      const parcZ=groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(BAU[name]||BAU_STD);
      prop.zeichne(ctx,32-32*parcZ+bp.x*parcZ,46-46*parcZ+bp.y*parcZ,parcZ,bahnRicht,"ebene");
      return c.toDataURL();
    },
    // ZEITFAHREN-VIZ-PROBE (Chris' Fundliste 13.09.): rein diagnostisch, wie
    // cypherVizProbe/staffelVizProbe daneben — liest von aussen (Playwright, ohne UI) die
    // vier Groessen, an denen Chris' Beschwerden haengen, damit man sie MESSEN statt
    // vermuten kann:
    //   aniT       die globale Sprite-Animationsuhr `t`. Stand sie ueber ein ganzes Rennen
    //              still, ist der Laufzyklus jedes Sprites eingefroren ("alle schweben").
    //   standLive  der VORLAEUFIGE Rangpunktestand (bahnTeamstand().seiten) — die Zahl, die
    //              waehrend des Rennens oben im HUD steht.
    //   reihe      je Laeufer: Startzeit, Strecke, aktuelles Tempo, eigene Laufzeit und der
    //              vorlaeufige Platz. Damit laesst sich pruefen, ob die auf dem Bildschirm
    //              sichtbare Reihenfolge (nach `pos`) mit der Rangliste uebereinstimmt.
    // Reines Lesen, kein rr()-Aufruf, kein Einfluss auf die Simulation.
    zeitfahrenVizProbe:()=>{
      const L=(typeof LAEUFER!=="undefined"?LAEUFER:[]);
      const rl=L.length?bahnRangliste():{reihe:[],punkte:new Map()};
      const platz=new Map(rl.reihe.map((u,i)=>[u.id,i+1]));
      return {
        aniT:+t.toFixed(4), rennT:+rennT.toFixed(3), zeitFaktor:zeitFaktor(),
        standLive:L.length?bahnTeamstand().seiten:null,
        reihe:L.map(u=>({id:u.id, n:u.n, seite:u.seite,
          startT:+(u.startT||0).toFixed(2), pos:+u.pos.toFixed(4), v:+(u.v||0).toFixed(2),
          eigenzeit:u.fertig!=null?+bahnZeit(u).toFixed(3):+(rennT-(u.startT||0)).toFixed(3),
          fertig:u.fertig!=null, reserve:Math.round(u.reserve/Math.max(1,u.reserveMax)*100),
          leer:!!u.leer, platz:platz.get(u.id)||null,
          // stepZeitfahren-eigene viz*-Felder (Ziel 8): gelaufene Laufzyklen, sichtbare
          // Erschoepfung, Restwartezeit auf der Startrampe. Alle drei nur gelesen.
          vizSchritt:u.vizSchritt==null?null:+u.vizSchritt.toFixed(3),
          vizErschoepft:u.vizErschoepft==null?null:+u.vizErschoepft.toFixed(3),
          vizRampe:u.vizRampe==null?null:+u.vizRampe.toFixed(2)}))};
    },
  }; }

