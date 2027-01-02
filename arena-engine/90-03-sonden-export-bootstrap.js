  // ===================================================================================
  // SPIELTAGS-ANSICHT (02.11.): QUICK-SIM UND ENDE-MELDUNG FUER DEN HOST.
  //
  // `FoundationBattleArenaHost.tsx` zeigt im `spieltag`-Modus (eingebettet in die Arena des
  // normalen Spieltagsablaufs) das Spiel, das der Hintergrund-Vorlauf gebucht hat. Zwei Dinge
  // fehlten dafuer:
  //
  //  1. EIN QUICK-SIM: schnellDurch() spult das laufende (oder noch nicht gestartete) Spiel bis zum
  //     Ende vor. Es tickt GENAU wie loop() -- dieselbe `anzeigeSechzigstel()` (s. dort), derselbe
  //     feste Tick ((1/60)/zeitFaktor() fuer Kampf/Buehne, seit dem Anzeige-Treue-Fix A1 das feste
  //     1/60 der Buchung fuer die Bahn), dieselbe HUD-/Schwebetext-Nachfuehrung wie sondenLauf() --,
  //     nur so viele Ticks je Bild, wie in ~40 ms passen. Weil jeder Tick fest ist (das Tempo
  //     1x/2x/4x aendert nur, wie viele Ticks je Bild laufen, nie ihre Groesse), endet das Spiel
  //     exakt dort, wo es auch beim Zuschauen geendet haette: Quick-Sim ist Vorspulen, keine
  //     zweite Rechnung.
  //     Mini-DM hat seine Rundenshow statt Ticks; dort ist Quick-Sim dasselbe wie "Alles zeigen".
  //  2. EINE ENDE-MELDUNG: meldeSpielEnde() schickt `oly-arena:ende` (window-CustomEvent) mit der
  //     Disziplin und dem im Endstand gezeigten Sieger (0 = Heim, 1 = Gast, null = offen/Pod). Der
  //     Host bucht daraufhin den Snapshot, den die Arena gerade abgespielt hat.
  //
  // Beides beruehrt weder rr() noch wert()/Boxscore/Rangtreue noch einen headless Pfad
  // (window.__arena.spiele*): die zaehlende Wertung laeuft unveraendert im Vorlauf.
  function meldeSpielEnde(){
    try{
      window.dispatchEvent(new CustomEvent("oly-arena:ende",{detail:{disziplin:disc,sieger:letzterAngezeigterSieger}}));
    }catch(e){}
  }
  let schnelldurchVersprechen=null;
  function schnellDurch(){
    tgaStopp();   // 70-08: die Schnellsimulation spricht nicht
    if(disc==="mini-dm"){
      const startBtn=document.getElementById("mdffaStart");
      if(startBtn)startBtn.disabled=true;
      if(mdffaSpringeZumEnde)mdffaSpringeZumEnde();
      return Promise.resolve({disc,done:true,ticks:0});
    }
    if(done)return Promise.resolve({disc,done:true,ticks:0});
    if(schnelldurchVersprechen)return schnelldurchVersprechen;
    const startDisc=disc;
    // Countdown weg, Echtzeit-Schleife anhalten: loop() tickt nur, solange `running`.
    anpfiffLauf=null; anpfiffOverlayAus(); tdmEinlaufBeenden(); anpfiffErfolgt=true;
    running=false;
    bkLoopStop(); tonLoopStop();
    schnelldurchAktiv=true;
    const playBtn=document.getElementById("play");
    if(playBtn){ playBtn.disabled=true; playBtn.textContent="Spult vor …"; }
    const zf=zeitFaktor();
    const GRENZE=600000; // Notbremse (~2,8 h Sendezeit) -- kein echtes Spiel kommt in die Naehe
    // HAENGER-SCHUTZ (19.12.): zusaetzlich ein Wanduhr-Deckel je Aufruf; ein Vorspulen, das laenger als 3 Minuten rechnet, endet mit abgebrochen:true statt fuer immer zu laufen.
    const WAND_DECKEL_MS=180000, wandStart=wandMs();
    let ticks=0;
    // ZEITFAHREN-RUNDFAHRT (19.12., Chris): ein Quick-Sim rechnet NUR die laufende Etappe. Wechselt zfRfIdx (zfRfEtappenEnde baut das naechste Rennen, `done` bleibt falsch),
    // halten wir an: die naechste Etappe steht mit ihrer Tafel bereit, "Weiter" oder ein neuer Quick-Sim fahren sie. Ohne Rundfahrt ist etappe0 -1 und nichts aendert sich.
    const etappe0=(typeof zfRfAn==="function"&&zfRfAn())?zfRfIdx:-1;
    const etappeNeu=()=>etappe0>=0&&zfRfAn()&&zfRfIdx!==etappe0;
    schnelldurchVersprechen=new Promise((resolve)=>{
      const ende=(ergebnis)=>{
        schnelldurchAktiv=false; schnelldurchVersprechen=null;
        // QA 16.11. (Fix-Paket A): das Viertel-/Halbzeit-Pausen-Overlay wird nur in updateHudFeldspiel()
        // per Wandzeit (vpSichtbarBis) ausgeblendet -- dessen letzter Aufruf im Vorspulen liegt aber
        // oft INNERHALB der 2-3,6 s, und danach laeuft kein Frame mehr: "PAUSE Ende 3. Viertel" blieb
        // ueber dem Endstand stehen. Reine Anzeige, die Simulation ist hier schon durch.
        vpSichtbarBis=0;
        { const vpEl=document.getElementById("viertelpause"); if(vpEl)vpEl.hidden=true; }
        try{ renderKader(); renderWertungTabelle(); }catch(e){}
        if(playBtn){ playBtn.disabled=false; if(!done)playBtn.textContent="Weiter"; }
        try{ draw(); }catch(e){}
        resolve(ergebnis);
      };
      const schritt=()=>{
       // FEHLERWEG (19.12.): wirft ein Tick (Anzeige, Rundfahrt-Wechsel), loest das Versprechen trotzdem auf und gibt den Knopf frei -- vorher blieb er fuer immer auf "Spult vor ...".
       try{
        // Disziplinwechsel/Reset mitten im Vorspulen: der neue Aufbau gehoert nicht mehr dazu.
        if(disc!==startDisc){ ende({disc:startDisc,done:false,ticks,abgebrochen:true}); return; }
        if(wandMs()-wandStart>WAND_DECKEL_MS){ ende({disc,done,ticks,abgebrochen:true,grund:"zeit"}); return; }
        const bis=wandMs()+120;
        // ANZEIGE-TREUE-FIX A1: ueber `anzeigeSechzigstel()` statt direktem stepSim()-Aufruf
        // (s. Kommentar dort, vor loop()) -- fuer die Bahn feuert die Physik dadurch mit dem
        // FESTEN 1/60-Takt der Buchung, nicht mit (1/60)/zf; Quick-Sim bleibt sonst derselbe
        // vorgespulte Echtzeit-Lauf wie vorher, nur jetzt mit derselben Zufallsfolge wie die
        // Buchung fuer jede Bahn-Disziplin.
        while(!done&&ticks<GRENZE&&!etappeNeu()&&wandMs()<bis){
          anzeigeSechzigstel(zf);
          stepFloats();
          ticks++;
          if(istFeldspiel(disc))updateHudFeldspiel();
          else if(istBuehne(disc))updateHudBuehne();
          else if(istBahn(disc))updateHudBahn();
        }
        if(!done&&etappeNeu()){ ende({disc,done:false,ticks,etappe:zfRfIdx+1}); return; }   // Etappe fertig, naechste steht bereit (s. etappe0)
        if(done||ticks>=GRENZE){
          // Quick-Sim springt auch ueber den Endstand-Nachlauf (3,5 s Feierpause) direkt ans Ende.
          const n=endstandNachlauf; if(n){ endstandNachlauf=null; n.render(); }
          ende({disc,done,ticks}); return;
        }
        setTimeout(schritt,0);
       }catch(err){
        try{ console.error("Quick-Sim: Fehler im Vorspulen, abgebrochen: "+(err&&err.message||err)); }catch(e2){}
        ende({disc,done,ticks,abgebrochen:true,grund:"fehler",fehler:String(err&&err.message||err)});
       }
      };
      setTimeout(schritt,0);
    });
    return schnelldurchVersprechen;
  }

  window.__arena={ stopp:stoppeInstanz, serie, serieVon, spurtSerie, bahnSerie, arenen:()=>Object.keys(ARENA_ART), spurtEinfluss, einflussVon, subskillEinflussVon, einflussVonSandsackFinale, einflussVonMitSlot, formEinflussVon, formAttrEigSonde, boxscoreSerie,
    // SPIELTAGS-ANSICHT (s. schnellDurch()/meldeSpielEnde() direkt darueber).
    schnellDurch,
    // KULISSE (03.11., s. kulisseWaehlen): welche illustrierte Arena gerade gezeichnet wird, und
    // fuer Screenshot-QA die Wahl zu einer anderen Saat. Reine Anzeige, kein Einfluss auf rr().
    kulisse:()=>kulisseAktiv?{...kulisseAktiv}:null,
    // ZEITFAHREN (time-trial): Sonden und Messhebel stehen in 64-06-zeitfahren-schritt (`sondenTimeTrial()`, Phase 2 Schritt 3, 06.12.).
    ...sondenTimeTrial(),
    // FIGUREN-STAND (03.11., s. spielLaeuft/ANPFIFF ERST MIT FIGUREN): wer im Spiel ist und wessen
    // PixelLab-Bilder noch fehlen; `laeuft` = der erste Tick ist freigegeben. Reine Anzeige-Sonde.
    figurenStand:()=>({aktiv:PIXEL_FIGUR_AKTIV, kulisse:kulisseGeladen(), engineBilder:engineBilderGeladen(), engineBilderOffen:engineBilderOffen+engineBildWarte.length, engineBildProbe, n:pixelFigurenImSpiel.length, alle:pixelFigurenAlleGeladen(),
      ohneGrundpose:pixelFigurenFuerAnpfiff().filter(n=>!pixelGrundGeladen(n)),
      ohneAlleBilder:pixelFigurenFuerAnpfiff().filter(n=>!pixelFigurGeladen(n)), wartet:!!figurenWarten, laeuft:running, zf:zfLadeStand(false)}),
    // BATTLEFIELD: Sonden und Messhebel stehen in 81-01-battlefield-pod (`sondenBattlefield()`, Phase 2 Schritt 3, 06.12.).
    ...sondenBattlefield(),
    kulisseProbe:(saat)=>{ kulisseWaehlen(saat); try{draw();}catch(e){} return kulisseAktiv?{...kulisseAktiv}:null; },
    // KERN-BUEHNE (B1, 12.12.): "flach" schaltet TDM auf die alte Draufsicht (Gegenprobe zur Raute), null/"raute" auf den Standard. Liefert die vorige Wahl.
    kernAnsicht:(v)=>{ const vorher=kernAnsichtQa; if(v!==undefined)kernAnsichtQa=(v==="flach")?"flach":null; try{draw();}catch(e){} return vorher; },
    // SCHAUFENSTER-KADER (B1, 12.12.): NUR FUER AUFNAHMEN UND SICHTPRUEFUNG. Setzt auf den Einheiten des laufenden Spiels (im Speicher der Arena, nach reset() weg)
    // die Namen der Figuren, damit nur Spieler mit echter PixelLab-Figur zu sehen sind: {heim:[namen], gast:[namen]}, Seite 0 bzw. 1 der Reihe nach.
    // Verbindung zu Spielstand, Wertung, Replay-Protokoll oder Buchung gibt es nicht (sie lesen ihre eigenen Listen); der Fingerabdruck laeuft ohne draw() und Sonden.
    testKader:(o)=>{
      if(!o||!Array.isArray(U))return null;
      const gesetzt=[];
      // Bahn (Zeitfahren Iso, 12.12.): dieselbe Sonde auf den Laeufern (Seite 0 bzw. 1 nach Startreihenfolge), sonst auf den Kampf-Einheiten
      const bahn=istBahn(disc)&&Array.isArray(LAEUFER)&&LAEUFER.length>0;
      for(const s of [0,1]){
        const namen=s===0?o.heim:o.gast;
        if(!Array.isArray(namen)||!namen.length)continue;
        (bahn?LAEUFER.filter(u=>u.seite===s):U.filter(u=>u.side===s)).forEach((u,i)=>{ if(namen[i]){ u.n=namen[i]; gesetzt.push(u.n); } });
      }
      // Groessen nur fuer Aufnahmen (Zeichen-Groesse 1..10, 5 = Standard): {groessen:{Name:Wert}} auf Laeufern bzw. Einheiten
      if(o.groessen)for(const u of (bahn?LAEUFER:U)){ if(o.groessen[u.n]!=null)u.groesse=o.groessen[u.n]; }
      pixelFigurVorladen(gesetzt);
      try{draw();}catch(e){}
      return gesetzt;
    },
    // SAAT-QA (13.12., nur Aufnahme/Sichtpruefung): pinnt die Spielsaat der laufenden Disziplin und baut das Spiel neu auf (reset), damit eine Aufnahme ein bestimmtes echtes Rennen zeigt
    // (z. B. eines mit Begegnung). Schreibt nichts in Spielstand oder Wertung; nach einem Neuladen ist sie weg.
    saatQa:(saat)=>{ if(echterKader){ (echterKader.seedByDisciplineId||(echterKader.seedByDisciplineId={}))[disc]=saat; } running=false; reset(); try{renderAll();}catch(e){} return gebuchteSaatFuerAktuelleDisziplin(); },
    kulisseQa:(id)=>{ kulisseQaId=id||null; kulisseWaehlen(seed); try{draw();}catch(e){} return kulisseAktiv?{...kulisseAktiv}:null; },
    // OBERFLAECHEN-EFFEKTE (08.11.): die Profile (Kopie), die Varianten-Wahl fuer eine Saat ohne
    // Bau, die Variante des zuletzt gebauten Buehnen-Spiels und W_variante -- reine Lesezugriffe
    // fuer Messskripte und Tests.
    kulisseProfile:()=>JSON.parse(JSON.stringify(KULISSEN_PROFILE)),
    kulisseFuerSaat:(d,saat)=>kulisseSpielId(d,saat),
    buehneKulisse:()=>buehneKulisseId,
    kulisseZielgewichte:(d,id)=>kulisseZielgewichte(d,id),
    // Sonden-Pin fuer Skripte ohne eigene Option (z.B. pruefe-wertung-fingerabdruck.mjs
    // --kulissen-effekt=aus): "aus" = Wertung ohne Oberflaechen-Effekt, eine Varianten-Id pinnt sie,
    // null = normale Wahl. Gibt den gesetzten Stand zurueck.
    kulissePin:(id)=>{ kulisseSondenPin=id||null; return kulisseSondenPin; },
    // SICHT-QA-SONDE (Uebersichts-Paket Wettessen 03.11.): Feldgroesse je Seite fuer den Standalone-
    // Entwurf setzen (die Saison spielt 2-6 je Seite, der Entwurf ohne Aufstellung immer
    // art.jeSeite=6) -- dieselbe Mutation, die disziplinProbe()/spieleBattlefieldPod() fuer
    // Messlaeufe vornehmen (`art.jeSeite=jeSeite`), nur mit anschliessendem reset(). Reine
    // Screenshot-Hilfe, kein Leser im Spiel.
    buehneJeSeiteQa:(n)=>{ const a=BUEHNE_ART[disc]; if(!a)return null; const v=Math.max(1,Math.floor(Number(n)||0)); if(v)a.jeSeite=v; reset(); return a.jeSeite; },
    spielEndeStand:()=>({disziplin:disc, done, sieger:letzterAngezeigterSieger, schnelldurch:schnelldurchAktiv}),
    // ANZEIGE-TREUE-SONDE B1 (10.11., scripts/miss-anzeige-treue-rest.mjs): eigene, additive
    // Funktion statt einer Erweiterung von spieleDisziplin()/`A.spiele()` -- deren Rueckgabeform
    // ist Teil des Wertungs-Fingerabdrucks (scripts/pruefe-wertung-fingerabdruck.mjs hasht
    // `A.spiele(d,s)` fuer alle zwanzig Disziplinen wholesale), ein zusaetzliches Feld dort
    // haette JEDEN Fingerabdruck-Eintrag veraendert, obwohl an keiner einzigen Wertung etwas
    // geaendert wird (nachgemessen: GESAMT-Hash aenderte sich, reiner Formfehler, kein Befund --
    // deshalb dieser separate Einstiegspunkt, der spieleDisziplin() NICHT beruehrt). GENAU
    // DASSELBE Sichern/Vorher/Bau/Lauf/Zurueck-Muster, nur mit `sieger` statt `protokoll`/
    // `punkte`: kampfSieger()/fsSieger()/buehneSieger() sind dieselben Funktionen, die auch
    // finish() beim ECHTEN Spielende synchron liest -- kein neuer Wertungsbegriff. `null` fuer
    // jede Disziplin ohne Motor oder ohne Zweiseiten-Sieger-Begriff (Bahn hat ihre eigene Sonde,
    // s. bahnLauf()).
    anzeigeTreueSonde:(dId,saat)=>{
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat||1337);
      M.lauf();
      const ergebnis={disziplin:dId, wert:M.wert(), namen:M.namen(),
        sieger:istKampf(dId)?kampfSieger():istFeldspiel(dId)?fsSieger():istBuehne(dId)?buehneSieger():null};
      M.zurueck(g);
      return ergebnis;
    },
    // Liest MOTOREN[disc].wert()/den Sieger-Begriff am AKTUELLEN (z.B. per sondenLauf()
    // durchlaufenen) Zustand, ohne selbst zu bauen/zu laufen -- das Gegenstueck zu
    // anzeigeTreueSonde() fuer die ANGEZEIGTE Seite des Vergleichs. Reiner Lese-Durchgriff,
    // dieselben Sieger-Funktionen wie oben.
    anzeigeTreueAktuell:()=>(MOTOREN[disc]?{disziplin:disc, wert:MOTOREN[disc].wert(), namen:MOTOREN[disc].namen(),
      sieger:istKampf(disc)?kampfSieger():istFeldspiel(disc)?fsSieger():istBuehne(disc)?buehneSieger():null}:null),
    arenaFormation:(dId,saat)=>arenaFormationsProbe(dId,saat),
    // CALLOUT-SONDE (Nachtrag 27.09., Verifikation des #bbugcallout/#bbug-Ueberlapp-Fixes):
    // ruft callout() direkt auf, ohne auf ein organisches big-Ereignis aus feed() zu warten
    // -- Playwright kann so die Bannerposition bei jeder getesteten Fensterbreite/Disziplin
    // sofort pruefen, statt Minuten Sim-Zeit abzuwarten, bis ein Highlight zufaellig faellt.
    // Reine Test-/Anzeigefunktion, dieselbe Wirkung wie ein echtes big-Ereignis auf das DOM,
    // kein Einfluss auf MESS/Wertung/RNG.
    // NACHTKONZEPT-SCHALTER (04.10., s. BUEHNE_FLAGS): Test-/QA-/Mess-Schnittstelle, dasselbe
    // Muster wie sandsackVorschau() unten. Ohne Argument nur lesen. Unbekannte Schluessel und
    // Nicht-Zahlen werden ignoriert. Kein echtes Spiel ruft das auf.
    buehneFlags:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const k of Object.keys(BUEHNE_FLAGS))
          if(Number.isFinite(Number(neu[k])))BUEHNE_FLAGS[k]=Number(neu[k]);
      // KONTAKT (Schritt 0): {kontakt:{eiskunstlauf:{...}|null}} -> BUEHNE_ART[d].kontakt.
      if(neu&&typeof neu==="object"&&neu.kontakt&&typeof neu.kontakt==="object")kontaktFlagsSetzen(neu.kontakt,BUEHNE_ART);
      return {...BUEHNE_FLAGS};
    },
    // CLIMBING: Sonden und Messhebel stehen in 64-01-climbing-canyon-motor (`sondenClimbing()`, Phase 2 Schritt 3, 06.12.).
    ...sondenClimbing(),
    ...sondenMauersturm(),
    // FORMAT-FUNDAMENT SPURT (s. BAHN_FLAGS/baueHatz, 08.11.): dasselbe Muster wie
    // buehneFlags direkt darueber, nur fuer die Bahn. {spurtFormat:"hatz"} schaltet "Die
    // Hatz" fuer den naechsten bauSpurt()-Aufruf an dieser Seite ein, {spurtFormat:"klassisch"}
    // (oder weglassen) ist der unveraenderte Standard. Unbekannte Werte werden ignoriert.
    // Ohne Argument nur lesen. Kein echtes Spiel ruft das auf.
    bahnFlags:(neu)=>{
      if(neu&&typeof neu==="object"&&(neu.spurtFormat==="klassisch"||neu.spurtFormat==="hatz"||neu.spurtFormat==="hyrox"))
        { BAHN_FLAGS.spurtFormat=neu.spurtFormat; BAHN_FLAGS.spurtFormatExplizit=true; }
      // HALLENRUNDE/BAHN-ANSICHT (Design-Dokument 7.1): nur fuer Vorher-/Nachher-Screenshots.
      if(neu&&typeof neu==="object"&&(neu.hyroxAnsicht==="bahn"||neu.hyroxAnsicht==="halle"))
        BAHN_FLAGS.hyroxAnsicht=neu.hyroxAnsicht;
      // CLIMBING-FORMAT (Canyon-Bau 18.11.): {climbingFormat:"canyon"|"standard"} setzt es ausdruecklich,
      // {climbingFormat:null} gibt die Wahl an den Kader-Umschlag bzw. die Vorgabe "canyon" zurueck.
      if(neu&&typeof neu==="object"&&(neu.climbingFormat==="standard"||neu.climbingFormat==="canyon"||neu.climbingFormat==="mauersturm"))
        { BAHN_FLAGS.climbingFormat=neu.climbingFormat; BAHN_FLAGS.climbingFormatExplizit=true; }
      if(neu&&typeof neu==="object"&&neu.climbingFormat===null)
        { BAHN_FLAGS.climbingFormat="canyon"; BAHN_FLAGS.climbingFormatExplizit=false; }
      // CLIMBING-WERTUNG (01.01.): {climbingWertung:"alt"|"neu"|null}, s. msWertungNeu (64-11).
      if(neu&&typeof neu==="object"&&"climbingWertung" in neu)BAHN_FLAGS.climbingWertung=(neu.climbingWertung==="alt"||neu.climbingWertung==="neu")?neu.climbingWertung:undefined;
      // KONTAKT (Schritt 0): {kontakt:{spurt:{...}|null}} -> BAHN_ART[d].kontakt, s. kontaktFlags.
      if(neu&&typeof neu==="object"&&neu.kontakt&&typeof neu.kontakt==="object")kontaktFlagsSetzen(neu.kontakt,BAHN_ART);
      return {...BAHN_FLAGS};
    },
    // SPURT (Hatz, HYROX): Sonden und Messhebel stehen in 64-07-spurt-huerden-schritt (`sondenSpurt()`, Phase 2 Schritt 3, 06.12.).
    ...sondenSpurt(),
    formatSetzen:(id)=>{ formatSetzen(id); return formatAuswahlJetzt(); },
    // PAUSCHALE HALTUNG JE SEITE (nur Messung, s. buehneHaltungTest oben): {0:"rechnen",
    // 1:null} usw.; null/"ki" = keine Vorgabe. Ohne Argument nur lesen.
    buehneHaltungTest:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const s of [0,1])if(s in neu)buehneHaltungTest[s]=(neu[s]&&neu[s]!=="ki")?String(neu[s]):null;
      return {...buehneHaltungTest};
    },
    // STRATEGIE-VORLAGEN (nur Messung/Tests, s. STRATEGIE_VORLAGEN oben): {wettessen:["reinhauen","reinhauen"]}
    // setzt die Vorlage je Seite fuer diese Disziplin (ueberstimmt den Umschlag), {wettessen:null} hebt
    // die Vorgabe auf (zurueck zum Umschlag/neutral), "reset" hebt alle auf. Ohne Argument nur lesen.
    // `katalog` liefert die Kennungen je Disziplin (Abgleich mit lib/lineups/strategie-vorlagen.ts).
    strategieVorlagen:(neu)=>{
      if(neu==="reset")strategieTest={};
      else if(neu&&typeof neu==="object")
        for(const d of Object.keys(neu)){
          if(neu[d]==null){ const r={...strategieTest}; delete r[d]; strategieTest=r; }
          else if(Array.isArray(neu[d]))strategieTest={...strategieTest,[d]:[neu[d][0]??null,neu[d][1]??null]};
        }
      return {gesetzt:JSON.parse(JSON.stringify(strategieTest)),
        katalog:Object.fromEntries(Object.entries(STRATEGIE_VORLAGEN).map(([d,k])=>[d,{...k}]))};
    },
    // I-SPY: Sonden und Messhebel stehen in 42-01-ispy-motor (`sondenIspy()`, Phase 2 Schritt 3, 06.12.).
    ...sondenIspy(),
    // PERSOENLICHKEITS-HANDWERK (P1, 07.10., s. persDefVon()): Mess-/QA-Schnittstelle nach dem
    // Muster buehneFlags darueber. {tdm:[], "mini-dm":["z"], ...} setzt `ARENA_ART[d].persHandwerk`
    // je Arena-Disziplin (nur "z"/"b", andere Schluessel und Nicht-Arena-Disziplinen werden
    // ignoriert); ohne Argument nur lesen. `[]` fuer alle drei ist die Nullprobe — bit-identisch
    // zum Stand vor P1. Kein echtes Spiel ruft das auf.
    persHandwerk:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const d of Object.keys(ARENA_ART))
          if(Array.isArray(neu[d]))ARENA_ART[d].persHandwerk=neu[d].filter(k=>k==="z"||k==="b");
      return Object.fromEntries(Object.keys(ARENA_ART).map(d=>[d,[...(ARENA_ART[d].persHandwerk||[])]]));
    },
    // KONTAKT-SCHICHT, SCHRITT 0 (16.11., s. KONTAKT_BASIS): Mess-/QA-Schnittstelle, kein echtes
    // Spiel ruft das auf. kontaktFlags({spurt:{stufe:0}}) setzt `BAHN_ART.spurt.kontakt` (analog
    // fuer Feldspiel/Arena/Buehne), {spurt:null} schaltet aus, ohne Argument nur lesen.
    // kontaktPersZwang("bollwerk"|{typ,traits}|null): Kontrafaktik "alle ein Typ".
    // kontaktProfil(p, persKey?): das Profil eines Spielers (reine Funktion).
    // kontaktZaehler(): Zaehler je Laeufer des zuletzt gerechneten Rennens (rein lesend).
    // kontaktZufallProbe(saat,n): n Ziehungen aus dem eigenen Strom (Determinismus-Beleg).
    kontaktFlags:(neu)=>kontaktFlagsSetzen(neu),
    kontaktPersZwang:(...arg)=>arg.length?kontaktZwangSetzen(arg[0]):(kontaktZwang?{...kontaktZwang}:null),
    kontaktProfil:(p,persKey)=>kontaktProfil(p,persKey),
    kontaktBasis:()=>JSON.parse(JSON.stringify(KONTAKT_BASIS)),
    kontaktZaehler:()=>kontaktLetzteMessung.map(u=>({n:u.n, seite:u.seite, pers:u.pers, ...kontaktZaehlerVon(u)})),
    kontaktZufallProbe:(saat,n)=>{ kontaktStromSaeen(saat); const aus=[]; for(let i=0;i<(n||5);i++)aus.push(kontaktRr()); return aus; },
    calloutProbe:(txt,caption)=>callout(txt||"Callout-Sonde",caption),
    // HUD-SYSTEM (17.11.): Lesesonde (gezeigt gegen gebucht) und Schalter altes/neues HUD fuer
    // Vergleichsbilder. Reine Anzeige, kein Einfluss auf rr()/Wertung.
    hudProbe,
    // ARENA-HUD "SPIELERLEBNIS" (28.11.): Lesesonde fuer das HUD des Hosts, s. hudErlebnisStand(). Reine Anzeige.
    hudErlebnis:hudErlebnisStand,
    // SEITENRAND der Buehnen-Seitenbloecke (05.12.), logische Pixel der 1240er-Leinwand (Breite je Seite, Unterkante des Kartenstapels je Seite); ohne Argumente nur lesen. Reine Anzeige.
    seitenRand:(l,r,ul,ur)=>{ if(l!==undefined){ const k=(v,m)=>Math.max(0,Math.min(m,Math.round(Number(v)||0))); SEITEN_RAND_L=k(l,420); SEITEN_RAND_R=k(r!==undefined?r:l,420); SEITEN_UNTEN_L=k(ul,H); SEITEN_UNTEN_R=k(ur!==undefined?ur:ul,H); } return [SEITEN_RAND_L,SEITEN_RAND_R,W,SEITEN_UNTEN_L,SEITEN_UNTEN_R]; },
    hudSystem:(an)=>{ if(an!==undefined){ hudSysAn=!!an; hudSysTick(true); } return {an:hudSysAn,aktiv:!!hudProfil()}; },
    hudKarte:(id)=>{ hudKarteOeffnen(id==null?null:Number(id)); return hudKarteId; },
    // TAKTIK-KARTE, MESS-/QA-SCHNITTSTELLE (s. berechneTaktikAuto/effektiverTaktik/
    // setzeTaktik oben, docs/design/feldspiel-taktik-karte-fundament-15-10.md): die
    // Sonden-Entsprechung zu Fables Vorschlag "ein Parameter --taktik=<id>:<stufe> fuer
    // alle drei" (fable-ideen-feldspiel-30-09.md 2.2) — hier als Funktionsaufruf statt
    // CLI-Flag, weil die Headless-Sonden (miss-alle-disziplinen.mjs/messe-arena-
    // einfluss.mjs) ohnehin ueber window.__arena fahren. Muss NACH dem jeweiligen
    // bau()/bauFeldspiel()-Aufruf fuer dieses Spiel aufgerufen werden (fsLive wird dort
    // neu gebaut). Heute ohne Wirkung auf rr()/Wertformel (s. Kommentar bei
    // berechneTaktikAuto) — die Schnittstelle existiert, bevor die Mechanik es tut.
    taktikSetzen:(seite,schalterId,stufeId)=>setzeTaktik(seite,schalterId,stufeId),
    taktikLesen:(seite,schalterId)=>effektiverTaktik(seite,schalterId),
    taktikSchalterVon:(dId)=>{
      const art=(typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[dId])||null;
      return art&&art.taktik&&art.taktik.schalter
        ?art.taktik.schalter.map(s=>({id:s.id,label:s.label,standard:s.standard,
            stufen:s.stufen.map(st=>({id:st.id,label:st.label,beschreibung:st.beschreibung}))}))
        :[];
    },
    // TEAM-FEIER-SONDE (Konzept team-publikum-feiermomente, Phase 1): loest eine Feier direkt
    // aus -- dasselbe Prinzip wie calloutProbe darueber. Die Stufe "finale" hat seit 07.10.
    // einen organischen Ausloeser (Endstand-Nachlauf 2.6, endstandVormerken()); die Sonde
    // bleibt fuer gezielte Screenshots jeder Stufe. Reine Anzeige: teamFeierAusloesen()
    // schreibt nur `teamFeiern`, kein Einfluss auf MESS/Wertung/RNG (und bei `stumm` ohnehin
    // ein No-Op).
    teamFeierProbe:(seite,stufe)=>{ teamFeierAusloesen(seite===1?1:0,stufe||"gross",null); return teamFeiern.length; },
    // TEAM-FEIER STAFFEL (Phase 2, 11.10.), zwei REIN LESENDE Sonden fuer
    // scripts/verify-team-feier-staffel-paket-11-10.mjs: teamFeierStand() = Kopie der laufenden
    // Feier-Liste (nr waechst je Ausloesung, damit ein Skript jede neue Feier genau einmal
    // sieht); staffelFeierProbe() = je Laeufer dieselben Groessen, die zeichneSpurt() fuer den
    // Huepfer/die Dimmung benutzt (staffelFeierBild()), plus Zustand fuer die Zuordnung.
    teamFeierStand:()=>teamFeiern.map(f=>({seite:f.seite,stufe:f.stufe,nr:f.nr,seitMs:f.seitMs,
      anker:f.anker?{x:f.anker.x,y:f.anker.y}:null,raunen:!!f.raunen,funken:!!f.funken})),
    // STAFFEL: Sonden und Messhebel stehen in 64-03-staffel-schritt-feier (`sondenStaffel()`, Phase 2 Schritt 3, 06.12.).
    ...sondenStaffel(),
    // STAFFEL „GROSS“ (18.12., Anschluss B1): Sonden des sichtbaren Liga-Rennens stehen in 84-03-staffel-gross-zeichnen (`sondenStaffelGross()`).
    ...sondenStaffelGross(),
    // ===== SENDUNGSRAHMEN-TAKTUNG (D7 / A4+A3 / Endstand-Nachlauf, 07.10.) =====
    // Ausdrueckliche SONDEN-SCHALTER fuer Skripte -- bewusst NICHT automatisch ueber
    // navigator.webdriver (sonst saehen Agenten-Screenshots etwas anderes als Chris). Ohne
    // Argument nur lesen; mit true/false setzen (nur fuer diese Seite, nicht in localStorage).
    // Gilt bis zum Neuladen der Seite, auch ueber setDisc()/reset() hinweg.
    anpfiffCountdown:(an)=>{ if(an!==undefined)anpfiffCountdownAn=!!an; return anpfiffCountdownAn; },
    finaleEchtzeit:(an)=>{
      if(an!==undefined){ finaleEchtzeitAn=!!an; finaleSchalterAnzeige(); tempoAnzeigeAktualisieren(); }
      return finaleEchtzeitAn;
    },
    endstandNachlauf:(an)=>{ if(an!==undefined)endstandNachlaufAn=!!an; return endstandNachlaufAn; },
    // Vierter Baustein neben den drei obigen (03.11., s. figurenWartenAn-Kommentar bei
    // spielLaeuft): der Anpfiff-Wartegate auf geladene Figuren/Kulisse.
    figurenWarten:(an)=>{ if(an!==undefined)figurenWartenAn=!!an; return figurenWartenAn; },
    // Bequemer Sammelschalter: alle vier Wandzeit-Bausteine an/aus.
    sendungsrahmen:(an)=>{
      // finaleEchtzeit beim Wiedereinschalten auf die gespeicherte Wahl des Zuschauers
      // zuruecksetzen statt sie fuer diese Seite pauschal auf "an" zu zwingen.
      const a=!!an; anpfiffCountdownAn=a; endstandNachlaufAn=a; figurenWartenAn=a; finaleEchtzeitAn=a&&lsLesen("finaleEchtzeit")!=="0";
      finaleSchalterAnzeige(); tempoAnzeigeAktualisieren();
      return {anpfiffCountdown:a, finaleEchtzeit:finaleEchtzeitAn, endstandNachlauf:a, figurenWarten:a};
    },
    // Fuer scripts/lib/arena-anpfiff.mjs (warteAufAnpfiff): "laeuft und erster Tick ist durch".
    anpfiffStatus:()=>({laeuft:running, countdown:!!anpfiffLauf, angepfiffen:anpfiffErfolgt,
      ticks:ticksSeitReset, done, stinger:stingerBisWand>0, stingerZahl, text:anpfiffLauf?(document.getElementById("anpfiffText")||{}).textContent||"":null}),
    anpfiffRitual:(d)=>{ const r=anpfiffRitualVon(d||disc); return r?JSON.parse(JSON.stringify(r)):null; },
    // KOMMENTAR-ABSPIELER (70-02): reine Ablesung bzw. Schalter (localStorage "kommentarAn"); aendert nie das Spiel.
    kommentarProbe:()=>kommentarProbe(),
    kommentarSchalten:(an)=>kommentarSchalten(an),
    tempoStatus:()=>({speed, wirksam:wirksamesTempo(), finaleAktiv, finaleAbgewaehlt, finaleEchtzeitAn,
      drosselt:finaleDrosseltJetzt(), anzeige:(document.getElementById("spd")||{}).textContent||""}),
    // finaleProbe(z): reine Bedingung fuer einen gegebenen Zustand (Felder wie
    // finaleZustandLive(), fehlende aus dem Live-Zustand ergaenzt); ohne Argument der
    // Live-Zustand samt Ergebnis. Schreibt nichts.
    finaleProbe:(z)=>{
      const live=finaleZustandLive();
      const zz=z?{...(live||{}),...z}:live;
      return {zustand:zz, bedingung:finaleBedingungAus(zz)};
    },
    // finaleRiegelProbe([b0,b1,...]): schickt eine Folge von Bedingungs-Ergebnissen durch
    // DIESELBE Riegel-Funktion wie loop() (finaleSchritt) und gibt den Riegelstand nach jedem
    // Schritt zurueck -- Nachweis der Hysterese ohne ein passend knappes Spiel abwarten zu
    // muessen. Stellt den vorherigen Riegelstand danach wieder her.
    finaleRiegelProbe:(folge)=>{
      const vorher=finaleAktiv; finaleAktiv=false;
      try{ return (folge||[]).map(b=>{ finaleSchritt(!!b); return finaleAktiv; }); }
      finally{ finaleAktiv=vorher; }
    },
    endstandNachlaufStatus:()=>({aktiv:!!endstandNachlauf, nachlaufMs:ENDSTAND_NACHLAUF_MS,
      seitMs:endstandNachlauf?endstandNachlauf.seitMs:null, jetztMs:jetztMs()}),
    // GEWICHTHEBEN: Sonden und Messhebel stehen in 44-04-heben-schritt (`sondenGewichtheben()`, Phase 2 Schritt 3, 06.12.).
    ...sondenGewichtheben(),
    // MINI-DM: Sonden und Messhebel stehen in 83-01-minidm-ffa (`sondenMiniDm()`, Phase 2 Schritt 3, 06.12.).
    ...sondenMiniDm(),
    // KAMPF-ZIELWAHL (28.11., s. KZW_KONSTANTE) -- MESSHEBEL fuer TDM-Gefecht und Mini-DM-FFA: kampfRegel("alt"|"neu") setzt
    // die Regel ausdruecklich (vor dem Kader-Umschlag), null = Umschlag/Vorgabe; ein Objekt mischt Parameter in KZW (Messung).
    // Liefert den vorherigen Stand zurueck.
    kampfRegel:(r)=>{
      const vorher={explizit:KZW_EXPLIZIT, neu:kampfZwNeu(), kzw:JSON.parse(JSON.stringify(KZW))};
      if(r==="alt")KZW_EXPLIZIT=false;
      else if(r==="neu")KZW_EXPLIZIT=true;
      else if(r&&typeof r==="object"){
        const misch=(ziel,q)=>{for(const k in q){if(q[k]&&typeof q[k]==="object"&&!Array.isArray(q[k])){ziel[k]=ziel[k]||{};misch(ziel[k],q[k]);}else ziel[k]=q[k];}};
        misch(KZW,r);
      }
      else { KZW_EXPLIZIT=null; KZW=JSON.parse(JSON.stringify(KZW_KONSTANTE)); }
      return vorher;
    },
    // BUEHNE MEHR INHALT (29.11., s. BUEHNE_INHALT_BLOECKE) -- MESSHEBEL: buehneInhalt("alt"|"neu") fuer alle drei Disziplinen,
    // {showcase:"alt", wettessen:"neu", "speed-schach":"alt"} je Disziplin, null = Umschlag/Vorgabe "neu". Wirkt ab dem naechsten
    // gebauten Spiel. Liefert den vorherigen Hebel und die Regel je Disziplin zurueck.
    buehneInhalt:(r)=>{
      const vorher={explizit:BUEHNE_INHALT_EXPLIZIT==null?null:(typeof BUEHNE_INHALT_EXPLIZIT==="string"?BUEHNE_INHALT_EXPLIZIT:{...BUEHNE_INHALT_EXPLIZIT})};
      if(r==="alt"||r==="neu")BUEHNE_INHALT_EXPLIZIT=r;
      else if(r&&typeof r==="object")BUEHNE_INHALT_EXPLIZIT={...r};
      else BUEHNE_INHALT_EXPLIZIT=null;
      return vorher;
    },
    // GAST-RUECKFALL (07.12., s. gastRueckfallReihe in 51-01) -- MESSHEBEL: gastRueckfall("alt"|"neu"|null): "alt" = Gast ohne
    // Aufstellung nimmt die ersten n im Array (Stand vor dem 07.12.), "neu" = die besten n wie die Heimseite, null = Umschlag/Vorgabe "neu".
    // Wirkt ab dem naechsten gebauten Spiel. Liefert den vorherigen Hebel zurueck.
    gastRueckfall:(r)=>{ const vorher=GAST_RUECKFALL_EXPLIZIT; GAST_RUECKFALL_EXPLIZIT=(r==="alt"||r==="neu")?r:null; return vorher; },
    // DAUER NACH KADERGROESSE (30.11., s. DAUER_BLOECKE) -- MESSHEBEL: dauerBloecke("alt"|"neu"|null): "alt" = Stand vor dem 30.11.
    // (Bloecke wie BUEHNE_INHALT_BLOECKE bzw. ein Block), null = Umschlag/Vorgabe "neu". Wirkt ab dem naechsten gebauten Spiel.
    dauerBloecke:(r)=>{ const vorher=DAUER_EXPLIZIT; DAUER_EXPLIZIT=(r==="alt"||r==="neu"||r==="neu2")?r:null; return vorher; },
    // TDM: Sonden und Messhebel stehen in 82-02-tdm-best-of-3-verdrahtung (`sondenTdm()`, Phase 2 Schritt 3, 06.12.).
    ...sondenTdm(),
    ...sondenTdmZustaende(),
    ...sondenFechtenPlanke(),
    ...sondenFechtIso(),
    ...sondenFechtRegie(),
    bestofStand:()=>sondenBestofStand(),
    bestofProbe:(d)=>sondenBestofProbe(d),
    ...sondenZfBestof(),
    ...sondenTennisIso(),
    // <hash-aus>
    ...sondenSchachIso(),
    ...sondenSchachDs(),
    ...sondenHebenIso(),
    ...sondenIspyIso(),
    // </hash-aus>
    dauerStand:()=>({regel:dauerRegel(), tabelle:JSON.parse(JSON.stringify(dauerRegel()==='neu2'?DAUER_BLOECKE_NEU2:DAUER_BLOECKE))}),
    // SONDE (Tests, Doku): spielt ein Spiel der Disziplin wie MOTOREN[d].lauf() und liefert je Teilnehmer Runden, Summe und -- bei
    // Speed-Schach im Match -- Partien und Matchpunkte, dazu den Seitenstand (buehneStand()), die Sim-Zeit bis `done` und die Zahl
    // der Zwischenstand-Pausen. Rein lesend; der vorige Stand wird zurueckgesetzt.
    buehneInhaltSonde:(d,saat)=>{
      const M=MOTOREN[d]; if(!M||!BUEHNE_ART[d])return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const grenzen=buehneBlockGrenzen?buehneBlockGrenzen.size:0;
        let t=0, pausen=0, inPause=false; const grenze=buehneLaufGrenze(d);
        while(!done&&t<grenze){ stepBuehne(1/60); t+=1/60; const p=buehneT<buehneBlockPauseBis; if(p&&!inPause)pausen++; inPause=p; }
        const st=buehneStand();
        return {disziplin:d, bloecke:bnBloecke(BUEHNE_ART[d]), rundenN:BUEHNE_ART[d].rundenN, done, simT:+t.toFixed(3), grenzen, pausen,
          seiten:[st.a,st.b],
          teilnehmer:TEILNEHMER.map(u=>({n:u.n, seite:u.side, brett:u.brett??null, gezeigt:u.aktuell+1, runden:u.runden.length,
            summe:u.summe, rundenSumme:u.runden.reduce((a,r)=>a+(r?r.punkte:0),0),
            ...(u.partien?{partien:u.partien.map(p=>({...p})), matchPunkte:u.matchPunkte, vorteil:u.vorteil}:{}),
            ...(u.runden[0]&&u.runden[0].uhr!=null?{uhr:u.runden.map(r=>r.uhr)}:{}),
            ...(u.runden[0]&&u.runden[0].gang!=null?{gang:u.runden.map(r=>r.gang)}:{})}))};
      } finally { M.zurueck(g); }
    },
    // Live-Stand des laufenden Buehnen-Spiels (Sichtpruefung): Buehnenzeit, Pause, Zwischenstand-Einblendung.
    buehneLaufStand:()=>({t:buehneT, uhrAbzug:buehneUhrAbzug, anzeigeT:buehneAnzeigeT(), done, zeiger:buehneZeiger, laenge:buehneQueue.length,
      pause:buehneT<buehneBlockPauseBis, zwischenstand:buehneZwischenstand&&buehneT<buehneZwischenstand.bis?{...buehneZwischenstand}:null,
      grenzen:buehneBlockGrenzen?[...buehneBlockGrenzen.keys()]:[]}),
    // SPIELZEIT-REGEL (30.11., s. SPIELZEIT_KONSTANTE) -- MESSHEBEL: spielzeit("alt"|"kurz") setzt die Regel ausdruecklich (vor dem Kader-Umschlag),
    // ein Objekt ueberschreibt einzelne Felder der Regel "kurz" ({hockeyDauer, basketballDauer, hebenVersuche, hatzZwischenwellen, ...}), null =
    // Umschlag/Vorgabe "kurz". Wirkt ab dem naechsten gebauten Spiel. Liefert den vorherigen Hebel zurueck.
    spielzeit:(r)=>{
      const vorher={explizit:SPIELZEIT_EXPLIZIT?{...SPIELZEIT_EXPLIZIT}:null};
      if(r==="alt")SPIELZEIT_EXPLIZIT=SPIELZEIT_KONSTANTE.alt;
      else if(r==="kurz")SPIELZEIT_EXPLIZIT=SPIELZEIT_KONSTANTE.kurz;
      else if(r&&typeof r==="object"){ const k=SPIELZEIT_KONSTANTE.kurz;
        SPIELZEIT_EXPLIZIT={...k,...r,...(r.hk&&typeof r.hk==="object"?{hk:{...k.hk,...r.hk,wert:{...k.hk.wert,...(r.hk.wert||{})},twBasisJe:{...k.hk.twBasisJe,...(r.hk.twBasisJe||{})}}}:{})}; }
      else SPIELZEIT_EXPLIZIT=null;
      return vorher;
    },
    spielzeitStand:()=>({regel:{...spielzeitRegel()}, hockeyDauer:FELDSPIEL_ART.hockey.live.periodenDauer, basketballDauer:FELDSPIEL_ART.basketball.live.periodenDauer,
      hebenRundenN:BUEHNE_ART.gewichtheben.rundenN, hatzWellenDauer:HATZ_WELLEN_DAUER, hatzSpanne:HATZ_SPANNE}),
    buehneInhaltStand:()=>{
      const o={}; for(const d of Object.keys(BUEHNE_INHALT_UMSCHLAG))o[d]={regel:buehneInhaltRegel(d), bloecke:BUEHNE_ART[d].bloecke, rundenN:BUEHNE_ART[d].rundenN};
      return o;
    },
    // TAKESHIS CASTLE: Sonden und Messhebel stehen in 64-04-takeshi-schritt (`sondenTakeshi()`, Phase 2 Schritt 3, 06.12.).
    ...sondenTakeshi(),
    ...sondenTkIso(),
    zielansageLauf,
    // Zielansage, read-only: WER gerade angesagt ist und wie lange noch gesperrt ist
    // (Name statt roher id, damit sich ein Klick in der UI von aussen abnehmen laesst).
    kampfAnsage:()=>{ const z=kfZiel();
      return {ziel:z?{id:z.id,n:z.n,seite:z.side}:null, sperre:+KFOKUS_CD.toFixed(2),
        folgen:z?U.filter(a=>!a.down&&a.side===0&&a.tgt===z).length:0}; },
    namenVon:(dId)=>{const M=MOTOREN[dId]; if(!M)return []; const g=M.sichern(); if(M.vorher)M.vorher(); M.bau(1337); const namen=M.namen(); M.zurueck(g); return namen;},
    // STARTREIHENFOLGE-SONDE (Paket 1, 30.09., E-F1/S-F1): zerlegt `buehneQueue` in
    // zusammenhaengende BESUCHE (ein Besuch = eine ununterbrochene Folge von Enthuellungen
    // desselben Teilnehmers bzw. -- bei Eiskunstlauf -- desselben Paares, dasselbe Prinzip
    // wie kuerBesuchsliste() weiter oben) und gibt sie in genau der Reihenfolge zurueck, in
    // der `bauBuehne()` sie angelegt hat. Ohne E-F1 hat jeder Teilnehmer GENAU EINEN Besuch
    // (die schlichte "Startreihenfolge nach Eignung"); mit E-F1 hat ein Eiskunstlauf-Paar zwei
    // (Kurzprogramm, dann die neu geordnete Kuer) -- genau das macht diese Sonde sichtbar.
    // Showcase hatte hier bis zum 14.10. mit dem gleichnamigen S-F1 ebenfalls zwei Besuche je
    // Act (Casting, dann die neu geordnete Show); S-F1 ist seither gestrichen (s. Kommentar im
    // `art.showcase`-Zweig von bauBuehne()), Showcase liefert also wieder genau einen Besuch
    // je Act. Reine Diagnose fuer die Playwright-Abnahme
    // (verify-buehne-startreihenfolge-paket1-...mjs), dasselbe Sicher/Bauen/Zuruecksetzen-
    // Muster wie namenVon direkt darueber, kein rr(), kein Gameplay-Zugriff, keine Wirkung auf
    // einen laufenden Spielstand.
    buehneReihenfolge:(dId,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[dId])return null;
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat||1337);
      const besuche=[]; let i=0;
      while(i<buehneQueue.length){
        const u=buehneQueue[i];
        if(!u){ i++; continue; }
        const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
        const mitglieder=partner?[u,partner]:[u];
        const ids=new Set(mitglieder.map(x=>x.id));
        let j=i; while(j<buehneQueue.length && buehneQueue[j] && ids.has(buehneQueue[j].id))j++;
        besuche.push({
          namen:mitglieder.map(x=>x.n), seite:u.side,
          eig:Math.round(mitglieder.reduce((s,x)=>s+(x.eig||0),0)/mitglieder.length*100)/100,
          laenge:j-i
        });
        i=j;
      }
      M.zurueck(g);
      return besuche;
    },
    // AUFGABE-1-ABNAHME: reine Diagnose (kein Gameplay-Zugriff) — die Sub-Skill-Werte
    // (u.AUFBAU/SCHUSS_NAH/SCHUSS_FERN/...) einer frisch gebauten Feldspiel-Aufstellung,
    // damit sich von aussen pruefen laesst, dass SCHUSS_NAH/SCHUSS_FERN tatsaechlich
    // unterschiedliche Werte je Spieler tragen (nicht degeneriert auf denselben Wert),
    // ohne Boxscore-Rauschen ueber viele Simulationen zu brauchen. Selbes Sicher/Zurueck-
    // Muster wie namenVon direkt darueber.
    feldspielSubskills:(dId)=>{
      if(typeof FELDSPIEL_ART==="undefined"||!FELDSPIEL_ART[dId])return null;
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher(); M.bau(1337);
      const keys=Object.keys(FELDSPIEL_ART[dId].rezept||{});
      const out=[...FSTEAM[0],...FSTEAM[1]].map(u=>{
        const o={n:u.n,side:u.side}; for(const k of keys)o[k]=u[k]; return o;
      });
      M.zurueck(g);
      return out;
    },
    // BATTLE-MODE PR5 — „EIN SPIEL, EIN ERGEBNIS" (Plan, Abschnitt 3.3a). Bisher gab es fuer
    // Feldspiel-Disziplinen keinen sauberen einzelnen Aufruf, der einmal simuliert und ein
    // Endergebnis zurueckgibt — nur Diagnose-Werkzeuge (diagPositionen, feldspielSubskills)
    // und die Serien-Messung (boxscoreSerie). Additiv, gleiches Sichern/Zurueck-Muster wie
    // namenVon()/feldspielSubskills() direkt darueber: MOTOREN[fd] snapshotten, mit dem
    // uebergebenen Seed neu aufbauen, still simulieren (M.lauf() = MOTORENs eigenes stilles
    // stepFeldspiel()-Budget, kein Rendering), Boxscore lesen, Zustand zurueckspielen.
    //
    // PUNKTESTAND JE SEITE: der Boxscore-Wert (M.wert(), „Punkte zaehlen voll, Rebounds/
    // Steals/Blocks etwas weniger, Ballverlust zieht ab") ist eine abgeleitete Kennzahl je
    // SPIELER, kein Punktestand je TEAM-SEITE. Den Punktestand traegt bereits eine eigene,
    // bisher nicht nach aussen gegebene Variable: `fsPunkte` (oben deklariert, Z. ~3426;
    // stepFeldspiel() zaehlt dort bei jedem Korb fuer die jeweilige `side` mit, s. z.B.
    // `fsPunkte[amBall]+=pkt` / `fsPunkte[schuetze.side]+=1`). Sie wird von M.sichern()/
    // M.zurueck() schon mitgefuehrt (Snapshot-Sicherheit gegen Verschmutzung), aber von
    // keinem MOTOREN[fd].wert() bisher gelesen. Hier wird sie nur GELESEN und in ein neues
    // Feld `seiten` kopiert — dieselbe Zaehlung, kein Eingriff in stepFeldspiel()/die
    // Trefferchancen-Zonen selbst.
    //
    // `torwart` (Hockey-Produktivierung, docs/design/hockey-produktivierung.md): dieselbe
    // Kennzeichnung, die `feldspielProbe()` (weiter unten, Fable-Recherche 3.1/1.1) schon lange
    // fuer die Feldspieler-only-Rangtreue mitgibt — NUR angehaengt, wenn `true`
    // (`...(u.torwart?{torwart:true}:{})`), damit jede Feldspiel-Disziplin ausser Hockey
    // (`u.torwart` dort immer `false`, s. `bestimmeTorwaerter()`) einen BYTE-IDENTISCHEN
    // Boxscore-Eintrag wie vor dieser Aenderung bekommt. Grund: Hockeys Torwart hat eine
    // STRUKTURELL ANDERE Wertverteilung als seine Feldspieler (gemessen, s.
    // scripts/ziehe-hockey-pps-referenz.ts Rollen-Diagnose) — ohne dieses Feld koennte
    // `computeIndividualBoxscorePpsFromFixtureResults()` (lib/resolve/battle-mode-arena-team-
    // points.ts) die beiden Rollen nicht getrennt gegen ihre je eigene Referenz normieren.
    // P4-MESSSCHALTER: "echt" = Einsatzlisten-Szenario je Seite statt Ersatzkarte (s.
    // zieheFormSzenarioEcht()), "ersatz" = Spielverhalten. Liefert den vorherigen Modus.
    formModusMessung:(m)=>{const v=FORM_MESS_MODUS; FORM_MESS_MODUS=m==="echt"?"echt":"ersatz";
      if(FORM_MESS_MODUS==="ersatz")FORM_MESS=null; return v;},
    spieleFeldspiel:(fd,saat)=>{
      if(typeof FELDSPIEL_ART==="undefined"||!FELDSPIEL_ART[fd])return null;
      const M=MOTOREN[fd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      dsNachleseNeu();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const verletzungen=hkVmNachlese().concat(fbVmNachlese());   // Verletzung als Moment (34-06, 33-06), ohne Plan leer
      const begegnungen=dsNachlese();   // Frust im eigenen Team (20-09): nur Nachlese, ohne die Regel leer
      const torwartNamen=new Set([...FSTEAM[0],...FSTEAM[1]].filter(u=>u.torwart).map(u=>u.n));
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0,...(torwartNamen.has(n)?{torwart:true}:{})}));
      // HOCKEY-SHOOTOUT (29.11.): der Stand im gewaehlten Mass (Team-Score = Tore, Solo-Duelle = gewonnene Duelle).
      const seiten=HS?hsSeiten():(BD?bdSeiten():(GF?gfSeiten():[fsPunkte[0],fsPunkte[1]]));
      const hsInfo=HS?{hockeyModus:"shootout",wertungsModus:HS.wertung,tore:[HS.tore[0],HS.tore[1]]}
        :BD?{basketballFormat:"dreier",wertungsModus:BD.wertung,punkte:[BD.punkte[0],BD.punkte[1]]}
        :GF?{footballFormat:"goalline",wertungsModus:GF.wertung,touchdowns:[GF.td[0],GF.td[1]]}:null;
      // "SPIEL DES TAGES" (Task #31 Paket 1, Klasse A, s. Kommentar bei
      // berechneFeldspielMomente() oben): VOR M.zurueck(), das `fsZuege` auf den Stand vor
      // diesem Aufruf zuruecksetzt -- die Nachlese muss das Protokoll DIESES Laufs lesen.
      const momente=berechneFeldspielMomente(fsZuege.slice(0,fsZeiger),seiten);
      M.zurueck(g);
      const r=hsInfo?{disziplin:fd, seiten, boxscore, momente, ...hsInfo}:{disziplin:fd, seiten, boxscore, momente};
      if(begegnungen.length)r.begegnungen=begegnungen;
      if(verletzungen.length)r.verletzungen=verletzungen;
      return r;
    },
    // BATTLEFIELD-DOMINATION-PROBE: dasselbe "ein Spiel, ein Ergebnis"-Muster wie
    // spieleFeldspiel() direkt darueber, hier fuer den Kontrollpunkt-Sieg (ARENA_DOMINATION).
    // Liefert null fuer jede Disziplin ohne Domination-Konfiguration (aktuell alle ausser
    // battlefield) -- reine Diagnose/Kalibrierung, kein Gameplay-Zugriff, keine Aenderung an
    // MOTOREN[dId] noetig, weil KP bereits ueber sichern()/zurueck() mitgefuehrt wird (s. dort).
    // `o.jeSeite` (optional, 27.10.): Kadergroesse dieses einen Spiels (2..6), wie bei
    // disziplinProbe — ohne `o` exakt wie vorher.
    spieleArenaDomination:(dId,saat,o)=>{
      const kf=dominationVon(dId); if(!kf)return null;
      const M=MOTOREN[dId]; if(!M)return null;
      const art=ARENA_ART[dId], altJeSeite=art?art.jeSeite:undefined;
      if(art&&o&&o.jeSeite)art.jeSeite=o.jeSeite;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{ M.bau(saat); M.lauf(); }
      catch(e){ if(art)art.jeSeite=altJeSeite; M.zurueck(g); throw e; }
      if(art)art.jeSeite=altJeSeite;
      // DREI ORTE + ROLLEN-DIAGNOSE (27.10.): `besitz` je Ort, und je Kaempfer seine Rolle
      // (slot) mit Zeit am Ort, Haltezeit, Eroberungsanteil (Summe der Balkenanteile, die er
      // beigetragen hat), abgeschlossenen Eroberungen, zurueckgedraengtem Gegnerfortschritt,
      // Ortswechseln und wie viele verschiedene Orte er angesteuert hat. Reine Diagnose.
      const ergebnis={disziplin:dId, dauer:+t.toFixed(2),
        punkte:KP.punkte.map(x=>+x.toFixed(1)), besitz:KP.orte.map(o=>o.besitz),
        sieger:dominationSieger(), ueberlebende:[live(0).length,live(1).length],
        kaempfer:U.map(u=>({name:u.n, side:u.side, slot:u.slot, eig:+(+u.eig).toFixed(2),
          amOrt:+(u.kpd?u.kpd.amOrt:0).toFixed(2), halte:+(u.kpd?u.kpd.halte:0).toFixed(2),
          erob:+(u.kpd?u.kpd.erob:0).toFixed(3), eroberungen:u.kpd?u.kpd.eroberungen:0,
          abwehr:+(u.kpd?u.kpd.abwehr:0).toFixed(3), wechsel:u.kpd?u.kpd.wechsel:0,
          orte:u.kpd?u.kpd.besucht.reduce((a,b)=>a+b,0):0, besucht:u.kpd?u.kpd.besucht.slice():[], ko:u.st.ko}))};
      M.zurueck(g);
      return ergebnis;
    },
    // NACHT-PAKET-SCHALTER (s. BUEHNE_FLAGS): setzt nur bekannte Schluessel mit Zahlenwert,
    // gibt den Stand zurueck; ohne Argument nur lesen. Gleiche Schnittstelle wie auf den
    // Speed-Schach-/Wettessen-Zweigen.
    // buehneFlags lebt nur noch EINMAL in diesem Objekt (s. Kommentar oben bei der ersten
    // Deklaration) -- die zweite, hierher kopierte Definition war byte-identisch und hat die
    // erste als Objektliteral-Schluessel lautlos ueberschrieben (kein Laufzeitunterschied,
    // aber ein doppelter Schluessel, den der Merge hier aufgedeckt hat).
    // PRODUKTIVIERUNGSWELLE 1 (docs/design/speed-schach-showcase-produktivierung.md, 06.09.):
    // ZWEITER NEUER EINSTIEGSPUNKT NEBEN spieleBuehneHeben(), NICHT DESSEN ERWEITERUNG -- aus
    // demselben Grund, der dort schon fuer spieleFeldspiel() galt (Kommentar oben): ein
    // bereits produktiver, getesteter Pfad bleibt unangefasst.
    //
    // BUeHNEN-DUELL-CHASSIS FUER art.duell (Speed-Schach, Tennis, Fechten -- I-Spy seit PR 1
    // NICHT MEHR, s. `schatzsuche:true` bei BUEHNE_ART["i-spy"]) -- STRUKTURELL DASSELBE
    // Zweikampf-Chassis wie art.heben (Gewichtheben): beide bauen Zweikaempfe je Slot
    // (baueHebenDuelle() bedient historisch beide, s. WERTUNG_HEBEN/WERTUNG_DUELL-Weiche bei
    // `buehne:(art)=>...` weiter unten), beide fuellen TEILNEHMER mit `.side`/`.summe`. Der
    // einzige Unterschied, den dieser Einstiegspunkt kennen muss, ist die SEITEN-ZAEHLUNG:
    // Heben kennt kein Remis (IWF-Regel, s. Kommentar bei baueHebenDuelle -- "anders als bei
    // Speed-Schach gibt es hier kein Remis"), ein Duell-Brett dagegen schon (`u.vorteil===0`
    // bei gleichem Punktestand am Rundenende). `updateHudBuehne()`s eigener `BB().duell`-Zweig
    // zaehlt deshalb NICHT ueber `duellGewonnen` (das heben-Feld kennt nur Sieg/Niederlage),
    // sondern ueber `u.vorteil>0` je Seite ("bretter") -- exakt dieselbe Zaehlung uebernimmt
    // dieser Einstiegspunkt hier, damit ein Arena-Duell dasselbe Ergebnis liefert wie das, was
    // ein Zuschauer live auf der Buehne sieht.
    //
    // GENERISCH UEBER `art.duell`, NICHT AUF "speed-schach" HARDCODIERT: jede Disziplin mit
    // `duell:true` laeuft hier automatisch mit, sobald sie in ARENA_RESOLVED_DISCIPLINE_IDS
    // und ARENA_BUEHNE_DUELL_DISCIPLINE_IDS steht -- keine weitere Kopie dieser Funktion. I-Spy
    // trug dieses Flag bis PR 1 (jetzt `schatzsuche:true`, s. BUEHNE_ART["i-spy"]) und lief
    // deshalb frueher hier mit; es stand nie in den beiden genannten Mengen (Produktivierung
    // war ohnehin gesperrt, rho unter der Schranke) und ist folgenlos herausgefallen.
    //
    // KEIN `gesamtKg`: ein Tiebreak bei Brettgleichstand ist hier nicht noetig, weil ein
    // Duell-Gleichstand (z.B. 3:3 der sechs Bretter) ein ECHTES, plausibles Unentschieden ist
    // (Remis sind Teil des Spiels) -- anders als bei Heben, wo ein 3:3 der Zweikaempfe nur aus
    // Chris' Wunsch entsteht, moeglichst wenige Unentschieden zu haben (Plan 3.5). Ohne
    // `gesamtKg` faellt `arenaTeamPointsForFixtureMitTiebreak()` fuer diese Disziplinen
    // unveraendert auf `arenaTeamPointsForFixture()` zurueck -- ein echtes Remis bleibt eins.
    spieleBuehneDuell:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].duell)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0}));
      // F-F1 -- DIAGNOSEFELDER FUeR DIE FECHTSTAFFEL (Paket 3, s. der grosse Kommentar bei
      // `art.fechten` in bauBuehne() oben): reines Zusatzfeld fuer Messskripte (Mensur-
      // Haeufigkeit, Mirror-Test) -- `boxscore`-Reihen ausserhalb von Fechten bleiben
      // unveraendert (`treffer`/`mensurTreffer` stehen nur hier, `wert`/`name` wie immer).
      if(BUEHNE_ART[bd].fechten){
        for(const row of boxscore){
          const u=TEILNEHMER.find(x=>x.n===row.name);
          if(u){ row.treffer=u.treffer||0; row.mensurTreffer=u.mensurTreffer||0; }
        }
      }
      // FECHTEN LIEST `gefechtSieg`, NICHT `vorteil>0` (F1, Opus-Konzeptreview 26.09., s.
      // "F1"-Kommentar bei `art.duell` in bauBuehne()): der Trefferstand entscheidet das Brett
      // und damit den Arena-Seitenstand, nicht die interne Punktdifferenz. `boxscore`/`wert`
      // bleiben unangetastet -- der Spielerwert fuer rho ist weiterhin die eigene Punktsumme
      // (`MOTOREN[bd].wert()`, liest `u.summe`). Speed-Schach/Tennis bleiben bei `vorteil>0`.
      // TENNIS-DOPPEL (T-F2) ZAEHLT HIER PER `duellBretterGewonnen()` ALS EIN RUBBER, NICHT
      // ALS ZWEI: s. Kommentar dort. S-F1 (nur Schach, Fable-Ideen Buehne-Duell 30.09.,
      // Abschnitt 4): dieselbe Funktion traegt jetzt auch echte Brettpunkte (1/½/0) statt
      // einer reinen Sieg-Zaehlung. `M.lauf()` oben faehrt `stepBuehne()` bis `done` (s.
      // MOTOREN[bd].lauf), setzt also jedes `u.schachRemis`-Flag genauso, wie es ein live
      // beobachtetes Spiel am Ende haette -- derselbe Weg, auf dem `u.zeitSieg` (Speed-Schach
      // Stufe 1) schon laenger in den Arena-Seitenstand einfliesst. `arenaTeamPointsForFixture()`
      // (lib/resolve/battle-mode-arena-team-points.ts) vergleicht `seiten` nur mit `===`/`>`,
      // Floats mit 0,5-Schritten sind dafuer exakt und verlustfrei. Fuer Tennis/Fechten
      // bit-identisch zu vorher (`duellBrettSieg()?1:0`, immer ganzzahlig). `duellBrettSieg()`
      // liest fuer Fechten bereits `gefechtSieg` statt `vorteil>0` (s. Weiche dort), die
      // Funktion ist also unveraendert fechten-tauglich.
      const bretter=(s)=>duellBretterGewonnen(BUEHNE_ART[bd],s);
      // F-F1 -- TEAMSTAND = KUMULIERTE TREFFER, NICHT GEWONNENE BAHNEN (Paket 3, Fable-Ideen
      // Buehne-Duell 30.09., Abschnitt F-F1, Klasse B): die Fechtstaffel ist real EIN
      // Mannschaftsgefecht mit einem gemeinsamen, kumulierten Trefferstand (Ziel 45 bei neun
      // Gefechten), kein "Bahnen gewonnen"-Mannschaftsschach wie bisher uebernommen. NUR fuer
      // Fechten (`BUEHNE_ART[bd].fechten`) -- Speed-Schach/Tennis bleiben bei `bretter()` (s.
      // oben, jetzt ueber `duellBretterGewonnen()` mit T-F2-Doppel-Gruppierung und S-F1-
      // Brettpunkten), der gewonnenen-Bretter-Zaehlung.
      //
      // RANGTREUE-/Pp-NEUTRAL: `u.treffer` fliesst nirgends in `wert()` (liest u.summe) oder
      // `eig` ein -- `einflussVon()`/`disziplinProbe()` lesen beide ausschliesslich `wert()`,
      // nie `seiten`. Diese Aenderung wirkt ausschliesslich auf den ARENA-Mannschaftsvergleich
      // (den Teamstand, der ueber die Disziplin in einem Spieltag entscheidet), nicht auf die
      // individuelle Rangtreue-Messung. Gemessen werden muessen deshalb Spiegelsymmetrie
      // (scripts/miss-arena-buehne-spiegel.mjs, derselbe Code-Pfad) und die Verteilung der
      // Teamsiege selbst -- s. PR-Beschreibung.
      const treffer=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((acc,u)=>acc+(u.treffer||0),0);
      // EIN MASS (0b, 28.11.): Fechten bucht die Bahnen (1/½/0), die die Arena zeigt ("3 : 3 · BAHNEN"), nicht mehr die
      // kumulierten Treffer. Rueckweg "alt": Treffer wie bisher.
      const seiten=BUEHNE_ART[bd].fechten&&!einMassNeu()?[treffer(0),treffer(1)]:[bretter(0),bretter(1)];
      // WERTUNGSMODUS (28.11.): im Team-Score zaehlen Punkte (Tennis) bzw. Treffer (Fechten) aller Plaetze/Bahnen.
      if(wmAnders(bd)){ const st=wmBuehneStand(); seiten[0]=st.a; seiten[1]=st.b; }
      const nachlese=buehneNachlese();   // Verletzung als Moment (44-12), vor dem Zurueckstellen lesen
      M.zurueck(g);
      const r={disziplin:bd, seiten, boxscore};
      if(nachlese.verletzungen)r.verletzungen=nachlese.verletzungen;
      return r;
    },
    // EIN-MASS-SONDE (0b, 28.11., tests/wertung-ein-mass.test.ts): spielt ein Duell GENAU wie spieleBuehneDuell() (gleicher
    // bau(), gleiche Schrittweite, kein stumm-Wechsel -- also dieselben rr()-Ziehungen) und liest dabei rein lesend alle 30
    // Schritte den Kopf-Zwischenstand (buehneDuellStandText) und die Summe der laufenden Einzelstaende je Rubber
    // (duellBrettPunkteLaufend), am Ende Kopf, Sieger-Banner-Text, Sieger und die Einzelergebnisse (duellBrettPunkte).
    // Waechter: Summe der Einzelergebnisse = Kopf = Banner = gebuchter Seitenstand.
    duellStandSonde:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].duell)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const art=BUEHNE_ART[bd];
        const rubberErste=()=>{const seen=new Set(), out=[];
          for(const u of TEILNEHMER){ if(u.side!==0||u.brett==null)continue; const k=u.rubberIdx??u.brett; if(seen.has(k))continue; seen.add(k); out.push(u);}
          return out;};
        const gegnerVon=(u)=>TEILNEHMER.find(x=>x.side===1&&x.brett===u.brett);
        const laufendSumme=()=>{let a=0,b=0; for(const u of rubberErste()){const pa=duellBrettPunkteLaufend(art,u), gg=gegnerVon(u), pb=gg?duellBrettPunkteLaufend(art,gg):null; if(pa!=null)a+=pa; if(pb!=null)b+=pb;} return [a,b];};
        const verlauf=[];
        let t=0, n=0;
        const grenzeT=buehneLaufGrenze(bd);
        while(!done&&t<grenzeT){ stepBuehne(1/60); t+=1/60; n+=1; if(n%30===0)verlauf.push({kopf:buehneDuellStandText(), einzel:laufendSumme()}); }
        const einzel=rubberErste().map(u=>{const gg=gegnerVon(u); return [duellBrettPunkte(art,u), gg?duellBrettPunkte(art,gg):0];});
        const st=buehneStand();
        return {disziplin:bd, einMass:einMassNeu(), verlauf, kopfEnde:buehneDuellStandText(), banner:st.text, sieger:buehneSieger(), einzel,
          seiten:[duellBretterGewonnen(art,0),duellBretterGewonnen(art,1)]};
      } finally { M.zurueck(g); }
    },
    // BUeHNEN-AUFTRITT-CHASSIS FUER WERTUNG_AUFTRITT-Disziplinen (Showcase, Eiskunstlauf,
    // Breaking, Wettessen, Tennis, Fechten -- jede BUEHNE_ART-Disziplin ohne `.heben`/`.duell`).
    // Diese sechs Buehnen fuehren KEIN Zweikampf-Duell je Slot -- jeder Teilnehmer tritt fuer
    // sich auf und bekommt einen eigenen Punktwert (`u.summe`, aus dem Rezept). Der Seiten-
    // Punktestand ist deshalb keine Zaehlung gewonnener Duelle, sondern GENAU DIE SUMME, die
    // `updateHudBuehne()`s eigener Nicht-Heben-Nicht-Duell-Zweig schon heute live anzeigt
    // (`summe(s)=TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+u.summe,0)`) -- kein neuer
    // Wertungsbegriff, nur derselbe, den das Spiel dem Zuschauer laengst zeigt, jetzt auch fuer
    // die Arena ausgelesen.
    //
    // GENERISCH UEBER "kein heben, kein duell, kein gauntlet", NICHT AUF "showcase"
    // HARDCODIERT: jede der verbleibenden Auftritt-Buehnen laeuft hier automatisch mit,
    // sobald sie in ARENA_RESOLVED_DISCIPLINE_IDS und ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS
    // steht. BREAKING NICHT MEHR HIER (22.09.): `gauntlet:true` schaltet den Seitenstand auf
    // spieleBuehneGauntlet() um (s.u.) -- eine Summenwertung wuerde Chris' "wer uebrig
    // bleibt scored einen Punkt" nicht abbilden, ein Team koennte mit weniger Ueberlebenden
    // trotzdem die hoehere Punktsumme haben.
    spieleBuehneAuftritt:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||BUEHNE_ART[bd].heben||BUEHNE_ART[bd].duell||BUEHNE_ART[bd].gauntlet)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      dsNachleseNeu();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0}));
      // SHOWCASE DOPPELBUEHNE (S2): die Publikum-Gunst (showcaseSeitenSumme); ohne Doppelbuehne dieselbe Summe der Acts wie vorher.
      const summe=(s)=>BUEHNE_ART[bd].showcase?showcaseSeitenSumme(s):TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0);
      const seiten=[summe(0),summe(1)];
      // WERTUNGSMODUS (28.11.): Solo-Duelle -- gewonnene Paarungen Platz 1 gegen Platz 1 usw. (wmBuehneStand()).
      if(wmAnders(bd)){ const st=wmBuehneStand(); seiten[0]=st.a; seiten[1]=st.b; }
      M.zurueck(g);
      const begegnungen=dsNachlese();
      return begegnungen.length?{disziplin:bd, seiten, boxscore, begegnungen}:{disziplin:bd, seiten, boxscore};
    },
    // BREAKING: Sonden und Messhebel stehen in 43-01-breaking-motor (`sondenBreaking()`, Phase 2 Schritt 3, 06.12.).
    ...sondenBreaking(),
    // VIERTES CHASSIS. Eigener Einstiegspunkt statt einer Erweiterung von spieleBuehneAuftritt()
    // — aus demselben Grund, den spieleBuehneHeben() fuer spieleFeldspiel() nennt (s. dort):
    // ein produktiver, getesteter Pfad bleibt unangefasst. Bahn teilt mit der Buehne keine einzige
    // Zustandsvariable (LAEUFER statt TEILNEHMER, stepSpurt statt stepBuehne).
    spieleBahn:(bd,saat)=>{
      if(typeof BAHN_ART==="undefined"||!BAHN_ART[bd])return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      stumm=true;
      try{ M.bau(saat); M.lauf(); } finally { stumm=false; }
      const st=bahnTeamstand();
      const namen=M.namen();
      const punkteVonName=new Map(LAEUFER.map(u=>[u.n, st.punkte?(st.punkte.get(u.id)??0):0]));
      // S-N5b: gewonnene Stationsduelle als EIGENES Feld (nur Spurt) -- reine PP-Nebenspur fuer
      // computeIndividualBoxscorePpsFromFixtureResults(); `wert` und `seiten` bleiben unberuehrt.
      const duelleVonName=BAHN_ART[bd].spurt?new Map(LAEUFER.map(u=>[u.n, stationsDuellSiege(u)])):null;
      const boxscore=namen.map(n=>duelleVonName
        ?({name:n, wert:punkteVonName.get(n)??0, duelle:duelleVonName.get(n)??0})
        :({name:n, wert:punkteVonName.get(n)??0}));
      const seiten=[st.seiten[0], st.seiten[1]];
      // ANZEIGE-ZAHL (21.11., Spieltagswertung): Zeitfahren/Staffel buchen nur "1 : 0" -- die Zeiten stehen hier, damit
      // die Wertung die Summe zeigen kann. Nur Nachlese, `seiten` und `boxscore` bleiben unberuehrt.
      const anzeige=st.zeiten?{art:"zeit",werte:[st.zeiten[0],st.zeiten[1]]}:null;
      M.zurueck(g);
      return anzeige?{disziplin:bd, seiten, boxscore, anzeige}:{disziplin:bd, seiten, boxscore};
    },
    // SUPPORT (Climbing-Canyon, 13.12.): wie spieleBahn(), plus Seilschaft-Hilfen je Kletterer als EIGENES Feld `support` im Boxscore --
    // reine Statistik fuer Spielerakte und Rekordbuch. Bewusst ein eigener Einstieg: spieleBahn() selbst bleibt unberuehrt, weil der
    // Wertungs-Fingerabdruck dessen ganzes Ergebnis hasht. Nur gesetzt, wenn jemand geholfen oder Hilfe bekommen hat.
    spieleBahnMitSupport:(bd,saat)=>{
      const vorher=canyonLetzteMessung;
      tkLetzteBegegnungen=null;
      const r=window.__arena.spieleBahn(bd,saat);
      // BEZIEHUNGEN (B2, 15.12.): die echten Koerperkontakte des Zeitfahrens (Rausschub, Lava-Sturz, Anschieben, Hochziehen) als EIGENES Feld `begegnungen` -- nur Nachlese
      // aus dem Kontakt-Protokoll des eben gelaufenen Rennens (`zfKontaktStand().log`, jeder Eintrag steht dort schon mit Abstand in Metern), kein neuer rr()-Wurf, `seiten`/`boxscore`/`wert`
      // bleiben unberuehrt. Nur Zeitfahren und nur, wenn der Kontakt an war (sonst stuende ein Protokoll eines frueheren Rennens da). Rundfahrt: alle Etappen (61-12, zfRfKontakteFrueher).
      if(r&&typeof BAHN_ART!=="undefined"&&BAHN_ART[bd]&&BAHN_ART[bd].zeitfahren){
        const kst=zfKontaktStand(), lst=kst&&kst.an?zfRfKontakteFrueher.concat(kst.log).filter(e=>e.art==="raus"||e.art==="sturz"||e.art==="anschieben"||e.art==="hilfe").map(e=>({art:e.art,a:e.a,b:e.b,abstandM:e.abstandM})):[];
        if(lst.length)r.begegnungen=lst;
        // KARTEN (16.12.): Gelb, Zeitstrafe, Rot des Schiris (nur mit Schiri, nur dieses Rennen), Namen; die App bucht daraus Karten und Sperren (lib/resolve/schiri-karten.ts)
        const kar=zfRfKartenFrueher.concat(zfSchiriKartenLesen());
        if(kar.length)r.karten=kar;
        // VERLETZUNGEN (64-09): wer sich an welchem Moment verletzt hat, ueber alle Etappen; die Buchung uebernimmt Verursacher und Art
        const vl=zfVmLogLesen(); if(vl.length)r.verletzungen=vl;
      }
      // TAKESHI (Sozial-Baustein, 23.12.): nur unter dem Stempel sozialBaustein; das Rennen liegt noch in tkLive (M.zurueck stellt den ANGEZEIGTEN Stand wieder her, deshalb liest spieleBahn selbst nichts).
      if(r&&tkLetzteBegegnungen&&bd==="takeshis-castle"){ if(tkLetzteBegegnungen.length)r.begegnungen=tkLetzteBegegnungen; }
      if(!r||!canyonLetzteMessung||canyonLetzteMessung===vorher)return r;
      const vonName=new Map(canyonLetzteMessung.laeufer.filter(l=>l.gegeben||l.bekommen).map(l=>[l.n,
        {gegeben:l.gegeben, bekommen:l.bekommen, gezogen:l.gezogen||0, geschoben:l.geschoben||0, opferSek:+bahnRealSek((l.opferS||0)/CANYON_P.tempo).toFixed(1)}]));
      for(const e of r.boxscore)if(vonName.has(e.name))e.support=vonName.get(e.name);
      return r;
    },
    // POD-FORMAT (01.11.): N Teams auf einer Bahn, s. spieleBahnPod()/bahnPodSonde() oben.
    // Eigener Einstieg neben spieleBahn() — der Duell-Pfad bleibt unangefasst.
    spieleBahnPod,
    bahnPodSonde,
    bahnPodEinfluss,
    bahnPodDisziplinen:()=>[...BAHN_POD_DISZIPLINEN],
    // SICHTBARES VIER-TEAM-RENNEN ohne Host (Standalone/Tests/Screenshots): dieselbe Form wie
    // `echterKader.bahnPodByDisciplineId[bd]`; `pod=null` schaltet zurueck aufs Duell. Liefert, ob
    // die Arena fuer `bd` jetzt einen Pod zeigt (wirkt sofort, wenn `bd` die aktuelle Disziplin ist).
    bahnPodAnzeigen:(bd,pod)=>{
      if(!BAHN_POD_DISZIPLINEN.includes(bd))return false;
      bahnPodAnzeigeVorgabe={...(bahnPodAnzeigeVorgabe||{}),[bd]:pod||null};
      if(disc===bd)reset();
      return disc===bd?bahnPodAnzeigeAktiv():!!pod;
    },
    // Stand des sichtbaren Pods (Tests): null, wenn gerade kein Pod sichtbar ist.
    bahnPodAnzeigeStand:()=>bahnPodAnzeigeAktiv()?(()=>{const st=bahnPodLiveStand();
      return {disziplin:disc, N:st.N, done:st.done, laeufer:LAEUFER.length,
        teams:st.teams.map(t=>({side:t.side,name:t.name,platz:t.platz,ligaPunkte:t.ligaPunkte,
          anzeige:t.anzeige,zielzeit:t.zielzeit,wert:t.wert}))};})():null,
    // HOCKEY: Sonden und Messhebel stehen in 32-01-hockey-shootout (`sondenHockey()`, Phase 2 Schritt 3, 06.12.).
    ...sondenHockey(),
    ...sondenHockeyDs(),
    ...sondenFootballDs(),
    ...sondenBasketballDs(),
    // FRUST IM EIGENEN TEAM (20-09): Messhebel (null = wie der Stempel) und was im zuletzt gebauten Spiel ausgebrochen ist.
    frustErzwingen:(an)=>{ DSF_EXPLIZIT=an==null?null:!!an; },
    frustStand:()=>dsFrustStand(),
    // HOEHENKORREKTUR DIREKT ABLESEN (13.09.) statt sie aus gerenderten Pixelhoehen
    // rueckwaerts zu erraten — genau daran ist die erste Fehlermeldung zu diesem Thema
    // gescheitert (sie schloss aus "Krag'Zul ist 94 px hoch" auf "korr haengt am oberen
    // Deckel", in Wahrheit war es der Zweierzyklus der Selbstrekursion, s. Kommentar bei
    // hoehenKorrektur). `frisch` leert den Zwischenspeicher fuer diesen Namen vorher, damit
    // die Sonde die MESSUNG sieht und nicht nur, was irgendwann einmal gespeichert wurde.
    // Read-only, kein Gameplay, kein rr() — dasselbe Prinzip wie renderProbe daneben.
    hoehenKorrProbe:(name,frisch)=>{
      if(frisch)hoehenKorrSpeicher.delete(name);
      const b=BAU[name]||BAU_STD;
      return {name, korr:hoehenKorrektur({n:name}), vollbild:b.vollbild||null, bauSkala:bauSkala(b),
        bezug:HOEHEN_BEZUG, deckel:[HOEHEN_KORR_MIN,HOEHEN_KORR_MAX]};
    },
    // SHOWCASE: Sonden und Messhebel stehen in 46-01-showcase-talentshow-acts (`sondenShowcase()`, Phase 2 Schritt 3, 06.12.).
    ...sondenShowcase(),
    // EISKUNSTLAUF: Sonden und Messhebel stehen in 44-02-eiskunstlauf-kuer-sturz (`sondenEiskunstlauf()`, Phase 2 Schritt 3, 06.12.).
    ...sondenEiskunstlauf(),
    // WETTESSEN: Sonden und Messhebel stehen in 44-09-wettessen-schritt-buehnenbild (`sondenWettessen()`, Phase 2 Schritt 3, 06.12.).
    ...sondenWettessen(),
    ...sondenWettessenIso(),
    ...sondenWettessenDs(),
    ...sondenWettessenGerichte(),
    // A0.2 — DETERMINISTISCHER SONDEN-MODUS FUER SCREENSHOT-QA
    // (docs/design/deterministischer-sonden-modus-19-09.md, Opus-Synthese Echtzeit-vs-
    // rundenbasiert Abschnitt 5.0). Ersetzt fuer Playwright-Screenshots den bisherigen Weg
    // ueber den "Kampf starten"-Knopf + eine feste Wartezeit (`waitForTimeout`) — DAS ist die
    // Quelle des Screenshot-Rauschens: loop() zaehlt echte Millisekunden in `acc` auf
    // (`acc+=dt*speed`) und fuehrt stepSim() aus, sobald 1/60 davon zusammenkommen; wie viele
    // Sechzigstel bis zum Ablauf der Wartezeit zusammenkommen, streut je nach Bildwiederhol-
    // rate und Prozesslast um ein bis zwei Ticks. sondenLauf(ticks) umgeht diese Kopplung
    // vollstaendig: es ruft `anzeigeSechzigstel()` (s. dort, Kommentar vor loop()) GENAU
    // `ticks`-mal auf — ein Aufruf je reale Sechzigstelsekunde, exakt die Rechnung, die auch
    // loop() macht, nur ohne die Wanduhr dazwischen — und danach GENAU EINMAL draw(). Fuer
    // jede Nicht-Bahn-Disziplin loest das weiterhin GENAU EINEN stepSim()-Aufruf mit der
    // festen Tick-Groesse (1/60)/zeitFaktor() je `ticks`-Schritt aus; fuer die Bahn (seit dem
    // Anzeige-Treue-Fix A1) loest es stepSim(1/60) erst aus, wenn `bahnSimAcc` genug
    // Sechzigstel gesammelt hat (`zeitFaktor()` Sechzigstel je Tick) — in beiden Faellen
    // deterministisch an der Tick-Zahl `n`, nicht an Wanduhr/Bildrate. Zwei Aufrufe mit
    // demselben Ausgangszustand (Kader/Sitz/Saat) und derselben ticks-Zahl fuehren damit
    // exakt dieselbe Zahl an stepSim()-Aufrufen mit denselben dt-Werten aus, unabhaengig
    // davon, wie lange der Prozess vorher lief oder wie schnell die Maschine ist.
    //
    // WAS SONST NOCH AN DER WANDUHR HING (alle drei Fundstellen, s. jetztMs() bei der
    // Deklaration von sondenAktiv oben): die Viertelpause-Overlay-Restsekunden (vpSichtbarBis/
    // restMs), die Fackel-Animation der Arena (Math.floor(.../110)%9) und die Takeshi-SFX-
    // Drossel lasen performance.now() direkt. Waehrend sondenAktiv gesetzt ist, liest jetztMs()
    // stattdessen sondenSimMs, die dieser Lauf in FESTEN 1000/60-ms-Schritten je Tick
    // fortschreibt — Simulationszeit, nie die reale Wanduhr.
    //
    // `sondenAktiv` bleibt nach dem Lauf ABSICHTLICH gesetzt (kein Zuruecksetzen in einem
    // finally): der Motor treibt unabhaengig von `running` ohnehin bei JEDEM
    // requestAnimationFrame ein draw() (s. loop() oben, der Aufruf steht ausserhalb des
    // `if(running)`-Zweigs). Faellt zwischen diesem Aufruf und dem tatsaechlichen Screenshot
    // noch ein solcher Frame (Playwright wartet auf das Sceenshot-Versprechen, dazwischen kann
    // der Browser einen weiteren rAF-Tick einschieben), wuerde er sonst mit echter
    // performance.now() erneut zeichnen und den Fackel-/Overlay-Stand wieder verwuerfeln.
    // sondenAus() direkt darunter kehrt zur echten Wanduhr zurueck, falls eine Seite danach
    // noch interaktiv weiterlaufen soll (z.B. manuelles Nachschauen im Browser).
    //
    // SCHWEBETEXTE (floats): laufen im echten Spiel je GEZEICHNETEM Frame (loop() oben, ueber
    // stepFloats()), bewusst UNVERAENDERT — das ist Broadcast-Feel (Chris' ZEIT_DEHNUNG-
    // Anliegen), keine Messgroesse, und wird hier nicht angefasst. In diesem Sonden-Lauf
    // laufen sie stattdessen je TICK (stepFloats() nach jedem stepSim()), damit ihre Position/
    // Lebensdauer ausschliesslich von der Tick-Zahl abhaengt, nicht von der Bildwiederholrate.
    //
    // Ruehrt weder rr() noch wert()/Boxscore-/Rangtreue-Logik an: stepSim() ist dieselbe
    // Funktion, die auch loop() aufruft, ueber dieselbe `anzeigeSechzigstel()` — kein
    // zweiter Motor, keine Kopie. Nur die AUSSENSTEUERUNG (wie oft, mit welchem dt) ist neu,
    // rein additiv wie renderProbe/figurProbe/bahnVizProbe daneben.
    //
    // Aufruf (Playwright, ohne UI-Klick): window.__arena.setDisc(d) baut die Aufstellung
    // frisch auf (reset(), running bleibt false) UND nullt dabei die Sonden-Uhr
    // (sondenSimMs=0, s. reset()); window.__arena.sondenLauf(N) faehrt N feste Ticks und
    // zeichnet einmal; danach direkt den Screenshot ziehen (kein waitForTimeout mehr noetig).
    // Mehrere sondenLauf(k)-Aufrufe hintereinander OHNE dazwischenliegendes setDisc()/reset()
    // summieren sich zu einem sondenLauf(k1+k2+...) — sondenSimMs laeuft dabei einfach durch;
    // ERST ein erneutes setDisc()/reset() (neuer Kampf) setzt sie zurueck, NICHT dieser
    // Aufruf selbst (die Nullstellung lebt bewusst an EINER Stelle, reset(), statt hier UND
    // dort dieselbe Bedingung zu pflegen).
    sondenLauf:(ticks)=>{
      const n=Math.max(0,Math.floor(Number(ticks)||0));
      sondenAktiv=true;
      const zf=zeitFaktor();
      for(let i=0;i<n;i++){
        sondenSimMs+=1000/60;
        anzeigeSechzigstel(zf);
        stepFloats();
        // Dieselbe HUD-Nachfuehrung wie in loop() (s. dort): fuer den Kampf ruft stepSim()
        // updateHud() selbst, Feldspiel/Buehne/Bahn brauchen den Aufruf von aussen.
        if(istFeldspiel(disc))updateHudFeldspiel();
        else if(istBuehne(disc))updateHudBuehne();
        else if(istBahn(disc))updateHudBahn();
      }
      draw();
      return {disc, ticks:n, zeitFaktor:zf, simMs:+sondenSimMs.toFixed(1)};
    },
    // Kehrt zur echten Wanduhr zurueck (s. sondenLauf() oben) — z.B. wenn nach einem Sonden-
    // Lauf noch interaktiv per "Kampf starten" weitergespielt werden soll.
    // ENDSTAND-NACHLAUF (07.10., Opus-Review): ein im Sonden-Modus begonnener Nachlauf traegt
    // `seitMs` in Sonden-Zeit -- beim Wechsel auf die Wanduhr auf dieselbe verbleibende Dauer
    // umrechnen, sonst hinge er (Sonden-Zeit >> performance.now()) minutenlang.
    sondenAus:()=>{
      if(sondenAktiv&&endstandNachlauf){
        const vergangen=sondenSimMs-endstandNachlauf.seitMs;
        endstandNachlauf.seitMs=wandMs()-vergangen;
      }
      sondenAktiv=false;
    },
    renderProbe:(name,ani,feldspiel,dir,lunge,leinwand,vizPhase,anker,viz)=>{
      // LEINWAND (optional, Vorgabe 64): eine grosse Figur laeuft bei 64 Pixeln oben aus
      // dem Bild — der Sprite wird bei y-46*Z angesetzt und ist 64*Z hoch, bei Z=1,19 also
      // 76 Pixel ab -8,7. Eine Groessenmessung las die vier groessten Figuren dadurch zu
      // KLEIN und meldete eine Rangkorrelation von 0,67, wo in Wahrheit 1,00 stand. Der
      // Ankerpunkt waechst mit, damit die Figur weiter auf demselben relativen Boden steht.
      const gr=Math.max(64,Math.round(leinwand||64));
      const c=document.createElement("canvas"); c.width=gr; c.height=gr;
      const ctx=c.getContext("2d");
      // dir (0-3, optional) erzwingt eine Blickrichtung ueber vx/vy statt sich auf den
      // ani==="walk"-Normalfall (immer "rechts") zu verlassen — noetig, um Vollbild- und
      // Feuerwaffen-Ebenen aus allen vier Blattzeilen zu pruefen, nicht nur einer. lunge
      // (optional) ueberschreibt den festen 0.1-Normalfall, um einzelne Angriffs-Frames
      // (z.B. den Muendungsfeuer-Frame kurz vor Ende des Feuerwaffen-Zyklus) gezielt zu
      // pruefen statt nur die Standard-Momentaufnahme in der Mitte des Angriffs.
      // 0 hinten(vy<0), 1 links(vx<0), 2 vorn(vy>0), 3 rechts(vx>0), s. blickAus().
      const richtung=[[0,-5],[-5,0],[0,5],[5,0]];
      const [vx,vy]=dir!==undefined&&dir!==null?richtung[dir]:[ani==="walk"?5:0,0];
      // GROESSE MITGEBEN. Sie fehlte hier, und damit zeichnete die Sonde JEDE Figur mit
      // Faktor 1 — eine Groessenpruefung ueber renderProbe verglich also nur die
      // Rohbilder der Blaetter und sagte ueber die eingestellte Groesse gar nichts.
      // Gemessen fiel es auf, weil eine Figur der Groesse 5 hoeher gezeichnet wurde als
      // eine der Groesse 8. Aus dem Kader gelesen, nicht als Aufrufwert: die Sonde soll
      // zeigen, was das Spiel zeigt.
      const kaderEintrag=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      const u={n:name,x:gr/2,y:gr*46/64,vx,vy,id:0,groesse:kaderEintrag?kaderEintrag.groesse??null:null,
        lunge:lunge!==undefined&&lunge!==null?lunge:((ani==="slash"||ani==="shoot")?0.1:0),
        down:ani==="hurt",side:0,hop:0};
      // vizPhase (optional, 13.09.): setzt dasselbe Feld, das stepHeben()/stepSchach() im
      // laufenden Spiel schreiben, damit sich EINE Requisiten-Phase gezielt ansteuern
      // laesst statt nur der, die der Fallback gerade liefert. Ohne laufendes Duell gibt
      // hebePhase() immer "boden" zurueck — die Ueberkopf-Phase "hoch" war ueber diese
      // Sonde bis dahin gar nicht messbar, und genau sie steht in Chris' Befund vom
      // 13.09. ("beim heben wird sie quasi weit ueber den kopf geworfen"). Dieselbe Rolle
      // wie `lunge`/`leinwand` darueber: ein Aufrufwert, der einen sonst festen Normalfall
      // ueberschreibt, rein diagnostisch — ohne Argument bleibt u.vizPhase undefined und
      // der Zeichenpfad waehlt exakt wie bisher.
      if(vizPhase!==undefined&&vizPhase!==null)u.vizPhase=vizPhase;
      // VIZ (optional, A0.1 19.09.): ein Objekt beliebiger viz*-Felder (u.vizMikro/
      // u.vizWaffe/u.vizFechtPhase/u.vizUhrSchlagT/u.vizEffekt/...), unveraendert auf `u`
      // kopiert -- dieselbe Rolle wie `vizPhase` direkt oberhalb, nur nicht auf ein einzelnes
      // Feld festgelegt. Ohne dieses Argument bleibt jedes viz*-Feld `undefined`, exakt wie
      // vor dieser Ergaenzung -- kein bestehender Aufrufer aendert sein Ergebnis. Noetig, um
      // die A0.1-Requisiten (Schachuhr/Schlaeger/Degen/Kampfkunst-Schuetzenkunst-Waffe/
      // Mikrofon/Effekt) an reiherMech/vollbild-Kreaturen von aussen (Playwright, ohne echtes
      // Duell) gezielt anzusteuern -- ohne laufendes stepShowcase()/stepSchach() waeren diese
      // Felder sonst nie gesetzt. Rein diagnostisch, kein rr(), kein Gameplay-Seiteneffekt.
      if(viz&&typeof viz==="object")Object.assign(u,viz);
      // ANKER (optional, 13.09. zweite Runde): der Zeichenpunkt lag hier fest auf (32,46),
      // UNABHAENGIG von `leinwand`. Eine groessere Leinwand gab einer grossen Figur damit
      // nur unten und rechts mehr Platz — nach OBEN klebte sie weiter an der Kante, weil
      // der Sprite bei y-46*Z ansetzt und bei Z=1,71 (Krag'Zul) schon bei -32 beginnt.
      // Genau daran scheiterte die Ueberkopf-Messung der groessten Kaderfiguren: die Sonde
      // meldete Scheitel 0 und Stangenmitte 0, beides nur die abgeschnittene Bildkante.
      // OHNE Argument bleibt es wortgleich bei (32,46) — jeder bestehende Aufrufer (und
      // jede im Repo dokumentierte Messung) zeichnet damit unveraendert.
      const ax=(anker&&typeof anker.x==="number")?anker.x:32;
      const ay=(anker&&typeof anker.y==="number")?anker.y:46;
      zeichneSprite(ctx,u,ax,ay,!!feldspiel);
      return c.toDataURL();
    },
    // Debug-Gegenstueck zu renderProbe, nur fuer die KADER-VORSCHAU (figur(), dieselbe
    // Funktion, die Kaderliste und Aufstellungs-Board fuer jeden Spieler aufrufen) statt
    // fuer die Live-Animation — damit sich beide Ansichten fuer denselben Namen ohne
    // Squad-Aufbau nebeneinanderstellen lassen (Sprite-Konsistenz-Checks, 25.08.). figur()
    // zeichnet selbst asynchron nach (setTimeout 300/1200, s. dort, wartet auf Bildladung),
    // deshalb hier ein Promise statt eines synchronen Rueckgabewerts.
    figurProbe:(name)=>new Promise(res=>{
      const c=figur({n:name});
      setTimeout(()=>res(c.toDataURL()),1500);
    }),
    // BAHN-ANIMATIONS-PROBE (14.09., Bahn-Animation Staffel/Climbing/Takeshi): dieselbe
    // Idee wie zeitfahrenVizProbe()s Teil (A) direkt oberhalb, aber DISZIPLIN-GENERISCH statt
    // fest auf Time-Trial verdrahtet -- die globale Sprite-Uhr `aniT` (`t`) und je Laeufer
    // `vizSchritt` sind fuer jede der fuenf Bahn-Disziplinen dieselben zwei Groessen, an denen
    // haengt, ob der Laufzyklus in zeichneSprite() (`u.vizAniPhase!=null?u.vizAniPhase*n:
    // (t*7+u.id)`) steht oder laeuft. Nur gelesen, kein rr(), kein Einfluss auf die
    // Simulation -- exakt die Probe, mit der der Befund fuer diese PR gemessen wurde
    // (stepStaffel/stepParcours/stepClimbing setzten `u.vizSchritt` vor dieser PR nicht,
    // `aniT` steht auf der Bahn ohnehin immer still, s. bahnBewegung()-Kommentar).
    bahnVizProbe:()=>({
      disc, aniT:+t.toFixed(4), rennT:(typeof rennT!=="undefined")?+rennT.toFixed(3):null,
      reihe:(typeof LAEUFER!=="undefined"?LAEUFER:[]).map(u=>({id:u.id, n:u.n,
        fertig:u.fertig!=null, aktiv:!!u.aktiv, raus:!!u.raus,
        vizSchritt:u.vizSchritt==null?null:+u.vizSchritt.toFixed(3)}))
    }),
    // GEZEIGT = GEBUCHT, FIGUR FUER FIGUR (Chris 11.11.: "KEINE DEMOS mehr! das soll nicht einfach
    // abgespult werden! das muss sauber simuliert sein durch unsere engine"; Pilot Climbing,
    // docs/design/bahn-echte-simulation-rollout-11-11.md). Zwei reine Lese-Sonden, kein rr(),
    // kein Schreibzugriff auf LAEUFER/Saat/Wertung:
    //   bahnFigurenProbe()   die Bahn, wie sie GERADE gezeichnet wird: je Laeufer Name (= die
    //                        PixelLab-Figur, pixelFigurLaden(u.n)), Seite, Motor-Fortschritt
    //                        `pos`, die gezeichnete Stelle laeuferXY() und -- an der Wand -- der
    //                        gezeichnete Hoehenanteil climbAnzeigeAnteil().
    //   bahnSpurProbe(bd,s)  der GEBUCHTE Lauf (dieselbe Schleife wie bahnLauf(): M.bau(saat),
    //                        stepSpurt(1/60) bis done/rennT>=90), aber mit `pos` je Laeufer nach
    //                        JEDEM Tick mitgeschrieben. Danach M.zurueck() wie bahnLauf().
    // tests/bahn-climbing-gezeigt-gleich-gebucht.test.ts legt beide nebeneinander.
    bahnFigurenProbe:()=>{
      if(!istBahn(disc)||typeof LAEUFER==="undefined")return null;
      const wand=istWand();
      return {disc, rennT, wand,
        laeufer:LAEUFER.map(u=>{ const p=laeuferXY(u);
          return {id:u.id, n:u.n, seite:u.seite, pos:u.pos, fertig:u.fertig!=null, x:p.x, y:p.y,
            anzeige:wand?climbAnzeigeAnteil(u):null, sturz:wand?u.vizFallVon!=null:false,
            figurAngemeldet:pixelFigurenImSpiel.includes(u.n)}; })};
    },
    bahnSpurProbe:(bd,saat)=>{
      if(typeof BAHN_ART==="undefined"||!BAHN_ART[bd])return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const gesichert=M.sichern(); M.vorher(); M.bau(saat||1337);
      const spur=[]; let guard=0;
      stumm=true;
      try{ while(!done&&rennT<bahnMaxT()&&guard<20000*zfRfEtappenN()){ stepSpurt(1/60); guard++; spur.push(LAEUFER.map(u=>u.pos)); } }
      finally { stumm=false; }
      const namen=LAEUFER.map(u=>({id:u.id, n:u.n, seite:u.seite}));
      M.zurueck(gesichert);
      return {disziplin:bd, saat:saat||1337, namen, spur};
    },
    // TON-SCHICHT-PROBE (PR 0, Abschnitt 3.1): rein diagnostisch, wie renderProbe/figurProbe
    // daneben — ruft sfx()/tonLoopStart()/tonLoopStop() von aussen auf (Playwright, ohne
    // UI-Klick) und meldet zurueck, ob dabei ein Fehler geworfen wurde. Ein Aufruf VOR der
    // ersten Nutzergeste MUSS ok:true liefern (stiller No-Op) — das ist die Autoplay-
    // No-Op-Garantie aus dem Plan, hier von aussen pruefbar.
    sfxProbe:(disziplin,ereignis,vol)=>{
      try{ sfx(disziplin,ereignis,vol); return {ok:true}; }
      catch(e){ return {ok:false, fehler:String(e)}; }
    },
    tonLoopProbe:(disziplin)=>{
      try{ tonLoopStart(disziplin); tonLoopStop(); return {ok:true}; }
      catch(e){ return {ok:false, fehler:String(e)}; }
    },
    renderFeldBoden:(disc)=>{ feldspielDisc=disc||feldspielDisc; bodenFeldspiel(); return cv.toDataURL(); },
    diagPositionen:(saat)=>{
      feldspielDisc="basketball"; bauFeldspiel(saat||1337);
      const eimer=[]; let naechster=5;
      while(!done&&fsT<125){
        stepFeldspiel(1/60);
        if(fsT>=naechster){
          eimer.push({t:Math.round(fsT),
            x:[...FSTEAM[0],...FSTEAM[1]].map(u=>Math.round(u.x)),
            // y ergaenzt (Fable-Spacing-Fix, 25.08.): der Court ist links/rechts
            // gerichtet (Korb-zu-Korb-Achse), Verteilung UEBER die Spielfeldbreite zeigt
            // sich also in y, nicht in x — ohne y liest man nur "die Gruppe wandert" statt
            // "die Gruppe faechert sich auf".
            y:[...FSTEAM[0],...FSTEAM[1]].map(u=>Math.round(u.y)),
            ballSeite:fsLive?fsLive.amBall:null});
          naechster+=5;
        }
      }
      return eimer;
    },
    // ANTI-STACKING-MESSUNG (30.08.): der paarweise MINDESTABSTAND aller zwoelf Figuren,
    // je Tick gemessen (nicht alle 0,5s wie diagDetail — ein Ineinanderfallen dauert oft
    // nur ein paar Frames und faellt aus einem 0,5s-Raster heraus). Gibt sowohl die
    // SIMULATIONS-Positionen (u.x/u.y) als auch die ZEICHEN-Positionen zurueck (dieselben
    // plus dem Versatz aus zeichenVersatzSchritt, s. dort) — genau die Trennung, um die es
    // beim Stacking geht: die Spiellogik darf ihre Abstaende behalten, das Bild nicht.
    // Read-only wie diagDetail/diagPositionen daneben.
    // Optionaler dritter Parameter (Football-Review, 03.09.): welche Feldspiel-Disziplin
    // gebaut wird, Vorgabe weiter "basketball" — dieselbe Anti-Stacking-Messung liest sich
    // damit auch fuer Football/Hockey ab, ohne den Aufruf fuer Basketball zu aendern.
    diagAbstaende:(saat,bis,dId)=>{
      feldspielDisc=dId||"basketball"; bauFeldspiel(saat||1337);
      const stufen=[12,18,24,30];
      const leer=()=>({min:1e9,frames:0,unter:stufen.map(()=>0),summeMin:0});
      const sim=leer(), zei=leer(), fw=leer();
      const paarMin=(hol)=>{
        const a=[...FSTEAM[0],...FSTEAM[1]].map(hol);
        let m=1e9;
        for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)
          m=Math.min(m,Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y));
        return m;
      };
      const buche=(z,m)=>{ z.frames++; z.min=Math.min(z.min,m); z.summeMin+=m;
        stufen.forEach((s,i)=>{ if(m<s)z.unter[i]++; }); };
      let guard=0;
      while(!done&&fsT<(bis||60)&&guard<40000){
        stepFeldspiel(1/60); guard++;
        const mSim=paarMin(u=>({x:u.x,y:u.y}));
        buche(sim,mSim);
        // Zeichen-Versatz genauso fortschreiben, wie es zeichneFeldspiel je Bild tut —
        // sonst misst man die Zielwerte statt der wirklich gezeigten (eingeschwungenen).
        if(typeof zeichenVersatzSchritt==="function")zeichenVersatzSchritt();
        buche(zei,paarMin(u=>({x:u.x+(u._zvx||0),y:u.y+(u._zvy||0)})));
        if(fsLive&&fsLive.phase==="freiwurf")buche(fw,paarMin(u=>({x:u.x+(u._zvx||0),y:u.y+(u._zvy||0)})));
      }
      const fasse=(z)=>({minAbstand:+z.min.toFixed(1),frames:z.frames,
        mittlererMin:z.frames?+(z.summeMin/z.frames).toFixed(1):null,
        anteilUnter:Object.fromEntries(stufen.map((s,i)=>[s,z.frames?+(z.unter[i]/z.frames*100).toFixed(1):0]))});
      return {stufen,sim:fasse(sim),zeichnung:fasse(zei),freiwurf:fasse(fw)};
    },
    // KLUMPEN-MESSUNG (Benchmark Basketball, 17.11., docs/design/spacing-modul-17-11.md):
    // Chris: "alle laufen immer nur als klumpen gefuehlt rum ... niemand steht mal separat und
    // ist frei fuer einen pass". Gemessen je Tick der LAUFENDEN Phase (keine Freiwurf-/
    // Viertelpause), Simulationspositionen, read-only wie diagAbstaende daneben:
    //   * mitAbstand    mittlerer paarweiser Abstand zwischen Mitspielern (px)
    //   * naechsterMit  mittlerer Abstand zum naechsten Mitspieler (px)
    //   * klumpen3      Anteil Ticks, in denen >=3 Spieler (beliebige Teams) in einem Kreis
    //                   von `r` px um einen von ihnen stehen
    //   * klumpenMit3   dasselbe nur unter Mitspielern
    //   * ballNah       mittlere Zahl Spieler (ohne Ballfuehrer) im Umkreis 80 px um den Ball
    //   * passFrei      Anteil Ticks mit Ballfuehrer, in denen MINDESTENS ein Mitspieler frei
    //                   anspielbar ist (offenheitFuerPass >= 1: Decker >= 60 px weg und keine
    //                   Passlinie verstellt), dazu die mittlere Zahl freier Anspielstationen
    //   * breite        mittlere Standardabweichung der Angreifer-y (Feldbreite-Nutzung, px)
    diagSpacing:(saaten,bis,dId,r)=>{
      const R=r||45, n=saaten||6, dauer=bis||120;
      const acc={ticks:0,mit:0,mitN:0,nn:0,nnN:0,k3:0,km3:0,ballNah:0,ballTicks:0,frei1:0,freiN:0,breite:0};
      for(let i=0;i<n;i++){
        feldspielDisc=dId||"basketball"; bauFeldspiel(1337+i*7919);
        let guard=0;
        while(!done&&fsT<dauer&&guard<60000){
          stepFeldspiel(1/60); guard++;
          if(!fsLive||fsLive.phase!=="laufend")continue;
          const feld=FSTEAM.map(t=>t.filter(u=>!stehtImTor(u)&&aufDemEis(u)));
          const alle=[...feld[0],...feld[1]];
          acc.ticks++;
          for(const t of feld){
            for(let a=0;a<t.length;a++){
              let best=1e9;
              for(let b=0;b<t.length;b++){ if(a===b)continue; const d=dist(t[a],t[b]); if(b>a){acc.mit+=d;acc.mitN++;} if(d<best)best=d; }
              if(best<1e9){acc.nn+=best;acc.nnN++;}
            }
          }
          const klumpen=(menge)=>menge.some(u=>menge.filter(v=>v!==u&&dist(u,v)<R).length>=2);
          if(klumpen(alle))acc.k3++;
          if(feld.some(t=>klumpen(t)))acc.km3++;
          const tr=fsLive.ball.traeger;
          if(tr&&!fsLive.ball.flug){
            acc.ballTicks++;
            acc.ballNah+=alle.filter(u=>u!==tr&&dist(u,tr)<80).length;
            const frei=feld[tr.side].filter(m=>m!==tr&&offenheitFuerPass(tr,m)>=0.999).length;
            if(frei>0)acc.frei1++; acc.freiN+=frei;
            const ys=feld[tr.side].map(u=>u.y), my=ys.reduce((s,y)=>s+y,0)/ys.length;
            acc.breite+=Math.sqrt(ys.reduce((s,y)=>s+(y-my)*(y-my),0)/ys.length);
          }
        }
      }
      const f=(x,d)=>+x.toFixed(d==null?1:d);
      return {spiele:n,dauer,r:R,ticks:acc.ticks,
        mitAbstand:f(acc.mit/Math.max(1,acc.mitN)), naechsterMit:f(acc.nn/Math.max(1,acc.nnN)),
        klumpen3Prozent:f(acc.k3/Math.max(1,acc.ticks)*100), klumpenMit3Prozent:f(acc.km3/Math.max(1,acc.ticks)*100),
        ballNah:f(acc.ballNah/Math.max(1,acc.ballTicks),2),
        passFreiProzent:f(acc.frei1/Math.max(1,acc.ballTicks)*100), freieAnspielstationen:f(acc.freiN/Math.max(1,acc.ballTicks),2),
        breite:f(acc.breite/Math.max(1,acc.ballTicks))};
    },
    // SPIELZUG-SONDE (Benchmark Basketball Runde 2, 17.11., LAUFWEG-MODUL): zaehlt je Spiel, wie
    // oft die Laufwege mit Absicht wirklich vorkommen (Backdoor-Cuts, Give-and-Go, Screens,
    // Pick-and-Roll/-Pop, Post-ups, Fast-Breaks, Deny, Help-Rotation), welche Pass-Arten und
    // Wurf-Absichten gezeigt werden und bei wie vielen Wuerfen ausgeboxt wird. Read-only wie
    // diagSpacing: dieselben Saaten, volle Spiellaenge, Werte als Mittel je Spiel.
    // TEAMFOUL-/BONUS-MODUL: Stand im laufenden Viertel (read-only, fuer HUD/Scorebug).
    teamFouls:()=>{ const r=foulRegelVon(); if(!r)return null; tfViertelPruefen();
      return {viertel:tfStand.viertel,fouls:[...tfStand.fouls],bonus:[0,1].map(sd=>tfStand.fouls[sd]>=r.bonusAb),bonusAb:r.bonusAb}; },
    // BASKETBALL: Sonden und Messhebel stehen in 32-02-basketball-dreier-shootout (`sondenBasketball()`, Phase 2 Schritt 3, 06.12.).
    ...sondenBasketball(),
    // KAMERA-MODUL: an/aus (Totale), gibt den neuen Zustand zurueck. Reine Anzeige.
    feldKamera:(an)=>{ if(an!=null)fkAn=!!an; fkZustand=null; return fkAn; },
    diagSpielzuege:(n,dId)=>{
      const N=n||12, summe={}; let wuerfe=0, mitBoxout=0, boxerSumme=0, besitze=0, proben=0, aussen=0, maxQuer=0;
      // SEITENLINIEN-PROBE (Review PR #1562): jede Spielerposition je Tick gegen das gezeichnete
      // Feld (Laengs W*0,06..W*0,94, quer H/2 +- 7,5 m). Abnahme: 0 Proben ausserhalb.
      const halbQuer=7.5*BK_FIBA.my;
      for(let i=0;i<N;i++){
        feldspielDisc=dId||"basketball"; bauFeldspiel(1337+i*7919);
        let guard=0, flugAkt=null, maxBox=0;
        while(!done&&guard<80000){
          stepFeldspiel(1/60); guard++;
          for(const t of FSTEAM)for(const u of t){ proben++; const q=Math.abs(u.y-H/2); if(q>maxQuer)maxQuer=q;
            if(q>halbQuer+0.5||u.x<W*0.06-0.5||u.x>W*0.94+0.5)aussen++; }
          const fl=fsLive&&fsLive.ball.flug;
          if(fl&&(fl.art==="wurf"||fl.art==="alley")){
            if(fl!==flugAkt){ flugAkt=fl; wuerfe++; maxBox=0; }
            const n2=FSTEAM[1-fl.schuetze.side].filter(v=>lwZ(v).boxt).length;
            if(n2>maxBox){ if(maxBox===0&&n2>0)mitBoxout++; boxerSumme+=n2-maxBox; maxBox=n2; }
          }
        }
        besitze+=lwBesitzNr;
        for(const k in lwZaehler)summe[k]=(summe[k]||0)+lwZaehler[k];
        for(const k in tfZaehler)summe["foul_"+k]=(summe["foul_"+k]||0)+tfZaehler[k];
      }
      const je={}; for(const k of Object.keys(summe).sort())je[k]=+(summe[k]/N).toFixed(2);
      return {spiele:N,jeSpiel:je,besitzeJeSpiel:+(besitze/N).toFixed(1),wuerfeJeSpiel:+(wuerfe/N).toFixed(1),
        ausboxenAnteilWuerfe:+(mitBoxout/Math.max(1,wuerfe)*100).toFixed(1),boxerJeWurf:+(boxerSumme/Math.max(1,wuerfe)).toFixed(2),
        seitenlinie:{proben,ausserhalb:aussen,maxQuerPx:+maxQuer.toFixed(1),halbQuerPx:+halbQuer.toFixed(1)}};
    },
    // GEZEIGT = GEBUCHT (Benchmark Basketball 17.11.): prueft fuer jeden Wurf aus n Spielen, ob
    // die gebuchte Stufe (Zweier/Dreier) zur GEZEICHNETEN FIBA-Linie passt — rein geometrisch in
    // Metern aus BK_FIBA, unabhaengig von der Logik-Metrik — und ob die angezeigte Punktzahl
    // (fsPunkte, Anzeigetafel) der Summe der gebuchten Spielerpunkte entspricht. Read-only.
    diagGezeigtGebucht:(n)=>{
      const F=BK_FIBA; let wuerfe=0, dreier=0, falsch=0, punkteFalsch=0, spiele=0; const faelle=[];
      for(let i=0;i<(n||6);i++){
        feldspielDisc="basketball"; bauFeldspiel(4242+i*131); spiele++;
        let letzterFlug=null, guard=0;
        while(!done&&guard<60000){
          stepFeldspiel(1/60); guard++;
          const fl=fsLive&&fsLive.ball.flug;
          if(fl&&fl!==letzterFlug&&fl.art==="wurf"&&!fl.zug){
            letzterFlug=fl; wuerfe++;
            const dxm=(fl.von.x-korbXVon(fl.schuetze.side))/F.mx, dym=(fl.von.y-H/2)/F.my;
            const hinterLinie=Math.abs(dym)>=6.6||Math.hypot(dxm,dym)>=6.75;
            const gebuchtDrei=fl.punkte===3;
            if(gebuchtDrei)dreier++;
            if(hinterLinie!==gebuchtDrei){ falsch++; if(faelle.length<8)faelle.push({dxm:+dxm.toFixed(2),dym:+dym.toFixed(2),tier:fl.tier,punkte:fl.punkte}); }
          }
        }
        const summe=[0,1].map(s=>FSTEAM[s].reduce((a,u)=>a+(u.punkte||0),0));
        if(summe[0]!==fsPunkte[0]||summe[1]!==fsPunkte[1])punkteFalsch++;
      }
      return {spiele,wuerfe,dreier,stufeFalsch:falsch,anzeigeUngleichBuchung:punkteFalsch,faelle};
    },
    // SZENEN-SONDE FUER SCREENSHOTS (Benchmark Basketball, 17.11.,
    // scripts/screenshot-basketball-benchmark.mjs): baut ein Feldspiel mit fester Saat und
    // spult die Simulation (gleiche Schritte wie das Spiel) bis zu einer benannten Situation
    // vor, dann bleibt der Zustand stehen und der laufende Zeichen-Loop zeigt genau dieses Bild.
    // Situationen: "aufbau" (Halbfeld-Angriff steht, Ballfuehrer seit >=2,5 s), "wurf" (Wurf
    // kurz vor dem Ring), "dreier" (dasselbe, nur Dreier), "treffer" (Ball gerade im Netz),
    // "rebound" (freier Ball nach Fehlwurf). `ab` = fruehester Spielzeitpunkt (s).
    szeneFeldspiel:(saat,situation,ab,dId,jeSeite)=>{
      feldspielDisc=dId||"basketball";
      // HOCKEY-ROLLEN (28.11.): `jeSeite` baut die Szene mit dieser Feldgroesse (2 gegen 2, 3 gegen 3 ...); danach gleich zurueck.
      { const art=FELDSPIEL_ART[feldspielDisc], alt=art&&art.jeSeite; if(jeSeite&&art)art.jeSeite=jeSeite;
        try{ bauFeldspiel(saat||1337); } finally { if(jeSeite&&art)art.jeSeite=alt; } }
      const start=ab||0; let guard=0, nachTreffer=null;
      const passt=()=>{
        if(!fsLive||fsT<start)return false;
        const fl=fsLive.ball.flug;
        if(situation==="aufbau")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&!fl&&fsLive.angriffSeit>=2.5;
        if(situation==="wurf")return !!fl&&(fl.art==="wurf"||fl.art==="alley")&&fl.t/fl.dauer>=0.8;
        if(situation==="dunk")return !!fl&&(fl.art==="alley"||(fl.art==="wurf"&&fl.tier==="dunk"))&&fl.t/fl.dauer>=0.72;
        if(situation==="dreier")return !!fl&&fl.art==="wurf"&&fl.fern&&fl.t/fl.dauer>=0.55;
        if(situation==="rebound")return !!fsLive.ball.frei&&!!fsLive.reboundKampf&&fsLive.reboundKampf.t>0.2;
        // Runde 2 (LAUFWEG-MODUL): Spielzuege und Wurf-Absichten, je im sichtbarsten Moment.
        const alle=()=>[...FSTEAM[0],...FSTEAM[1]];
        if(situation==="backdoor")return fsLive.phase==="laufend"&&alle().some(u=>{const z=lwZ(u); return z.art==="backdoor"&&z.bis-fsT<0.75;});
        if(situation==="pick")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&lwZ(fsLive.ball.traeger).art==="pnr"&&feldLogikDist(fsLive.ball.traeger,{x:korbXVon(fsLive.ball.traeger.side),y:H/2})<135&&alle().some(u=>u.screent&&fsT<u.screent.bis&&fsT>u.screent.bis-0.7);
        if(situation==="roll")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&alle().some(u=>u.rollBis>fsT&&u.rollBis-fsT<1.1&&u.side===fsLive.ball.traeger.side);
        if(situation==="postup")return !!fsLive.ball.traeger&&lwZ(fsLive.ball.traeger).art==="postup"&&fsT-lwZ(fsLive.ball.traeger).postSeit>0.4;
        if(situation==="ausboxen")return !!fl&&fl.art==="wurf"&&fl.t/fl.dauer>=0.85&&FSTEAM[1-fl.schuetze.side].filter(v=>lwZ(v).boxt).length>=4;
        if(situation==="fastbreak")return !!fsLive.fastbreak&&fsT<fsLive.fastbreak.bis&&fsLive.fastbreak.bis-fsT<1.9&&!!fsLive.ball.traeger;
        // BASKETBALL-DEFENSE (28.11., Sichtpruefung docs/design/basketball-bau-28-11.md): Help Defense mitten im Hilfe-Fenster,
        // die Momente direkt nach Steal/Block/Stoerung/Offensivfoul (juengster Schwebetext) und ein Konter gegen einen Muede.
        if(situation==="hilfe")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&!fl&&alle().some(u=>(bbRolle(u)||{}).hilfe&&u.hilfeBis-fsT>bbR.hilfeFenster-0.35&&u.hilfeBis-fsT<bbR.hilfeFenster-0.1);
        if(situation==="steal"||situation==="block"||situation==="gestoert"||situation==="offensivfoul"){
          const w={steal:"STEAL!",block:"BLOCK!",gestoert:"GESTÖRT!",offensivfoul:"OFFENSIVFOUL!"}[situation];
          const f=floats[floats.length-1]; return !!f&&f.txt===w&&!f._szeneGesehen&&(f._szeneGesehen=true);
        }
        // HOCKEY-ROLLEN (28.11., Sichtpruefung docs/design/hockey-rollen-bau-28-11.md): eigener Angriff steht (die Defensive
        // an der blauen Linie bzw. dahinter), Help Defense (die Defensive geht vor dem eigenen Tor auf den Puckfuehrer),
        // Schuss mit einem Verteidiger in der Schusslinie, Block.
        if(situation==="hk-angriff"){ const t=fsLive.ball.traeger; return fsLive.phase==="laufend"&&!!t&&!fl&&fsLive.angriffSeit>=2.2
          &&Math.abs(t.x-korbXVon(t.side))<(RINK().r-RINK().l)*0.33; }
        if(situation==="hk-hilfe"){ const t=fsLive.ball.traeger; if(!t||fl)return false;
          return FSTEAM[1-t.side].some(v=>hkIstD(v)&&v.deckt!==t&&dist(v,t)<40&&dist(t,{x:korbXVon(t.side),y:H/2})<hkR.dHilfeRadius); }
        if(situation==="hk-schusslinie"){ if(!fl||fl.art!=="wurf"||fl.t/fl.dauer<0.25||fl.t/fl.dauer>0.5)return false;
          const tor={x:korbXVon(fl.schuetze.side),y:H/2};
          return FSTEAM[1-fl.schuetze.side].some(v=>!stehtImTor(v)&&hkIstD(v)&&distZuLinie(v,fl.von,tor)<22); }
        if(situation==="muede")return !!fsLive.fastbreak&&fsLive.fastbreak.muede&&fsT<fsLive.fastbreak.bis&&!!fsLive.ball.traeger&&alle().some(u=>bbMuede(u));
        if(situation==="lob"||situation==="bodenpass")return !!fl&&fl.art==="pass"&&LW_PASS.get(fl)===situation&&fl.t/fl.dauer>=0.45&&fl.t/fl.dauer<=0.6;
        // Effekt-Momente (EFFEKT-/TON-MODUL): kurz nach dem Ereignis am Ring/Blockpunkt.
        if(situation==="fx-dunk"||situation==="fx-ring"||situation==="fx-block"){
          const e=bkFx[bkFx.length-1], tt=e?bkAnzeigeUhr-e.t0:-1;
          if(situation==="fx-dunk")return !!e&&e.art==="treffer"&&e.dunk&&tt>=0.09&&tt<0.2;
          if(situation==="fx-ring")return !!e&&e.art==="ring"&&!e.brett&&tt>=0.04&&tt<0.15;
          return !!e&&e.art==="block"&&tt>=0.08&&tt<0.2;
        }
        if(situation==="spotup"||situation==="pullup"||situation==="drive"){
          const w=alle().find(u=>lwZ(u).wurfArt===situation&&bkAnzeigeUhr-lwZ(u).wurfT>0.25&&bkAnzeigeUhr-lwZ(u).wurfT<0.32); return !!w; }
        if(situation==="treffer"){
          if(nachTreffer!=null)return fsT>=nachTreffer;
          if(fl&&fl.art==="wurf"&&fl.treffer&&fl.t+1/60>=fl.dauer)nachTreffer=fsT+0.12;
          return false;
        }
        return false;
      };
      const laengen=[]; // floats-Laenge der letzten 30 Ticks (s. unten)
      while(!done&&guard<60000){ laengen.push(floats.length); if(laengen.length>30)laengen.shift(); stepFeldspiel(1/60); guard++; if(passt())break; }
      vpSichtbarBis=0; // Viertelpausen-Tafel (Wandzeit) nicht ueber das Standbild legen
      // Schwebetexte aus dem Vorspulen ("STEAL!", "BLOCK!" laengst vergangener Szenen) nicht ins
      // Standbild uebernehmen — nur die der letzten halben Sekunde (30 Ticks) bleiben (Runde 2).
      if(laengen.length)floats.splice(0,Math.min(floats.length,laengen[0]));
      return {gefunden:!done&&guard<60000, t:+fsT.toFixed(2), punkte:[...fsPunkte]};
    },
    // BILDFOLGEN (Basketball-Bau 28.11.): nach szeneFeldspiel() die Simulation `ticks` Sechzigstel weiterlaufen lassen (gleiche
    // Schritte wie das Spiel, Schwebetexte laufen mit), dann HUD und Bild nachziehen -- mehrere Frames derselben Szene.
    szeneSchritt:(ticks)=>{
      const n=Math.max(0,Math.floor(Number(ticks)||0));
      for(let i=0;i<n&&!done;i++){ stepFeldspiel(1/60); stepFloats(); }
      vpSichtbarBis=0;
      updateHudFeldspiel(); renderWertungTabelle(); draw();
      return {t:+fsT.toFixed(2), punkte:[...fsPunkte]};
    },
    // ABNAHME DER BEWEGUNGS-DYNAMIK (30.08., Chris' Frage sinngemaess: "kommt der
    // Schnelle jetzt WIRKLICH frueher an, oder sieht es nur so aus?"). Spielt N Spiele
    // headless durch (Muster von diagAbstaende/spieleBasketball daneben, read-only) und
    // zaehlt genau die drei Dinge, an denen die neue Mechanik haengt:
    //   * ausbrueche  — wie oft ueberhaupt ein Ausbruch gestartet wurde, und wie oft der
    //                   Ausbrecher den Ball dann auch bekam,
    //   * vorstoss    — der X-Vorsprung des Ausbrechers vor dem Ballfuehrer waehrend
    //                   seines Fensters (in Feldbreiten-Prozent), also das, was Chris
    //                   sieht: laeuft da wirklich einer vorweg?
    //   * deckung     — mittlerer Deckerabstand, getrennt nach Mismatch-Staerke, plus
    //                   der Anteil der Ticks, in denen ein Verteidiger seinen Mann
    //                   gerade aus den Augen verloren hat.
    diagDynamik:(saaten,bis)=>{
      const n=saaten||8, dauer=bis||90;
      let ausbrueche=0, mitBall=0, spiele=0;
      let vorsprungSumme=0, vorsprungTicks=0;
      const deck={schwach:{s:0,n:0},stark:{s:0,n:0}};
      let verlorenTicks=0, deckTicks=0, verlorenEreignisse=0, mismatchSumme=0;
      // Merkt je Spieler den zuletzt gesehenen Wert von verlorenBis — steigt er, ist das
      // ein NEUER Sichtverlust (und nicht derselbe, der noch laeuft).
      const zuletztVerloren=new Map();
      for(let i=0;i<n;i++){
        feldspielDisc="basketball"; bauFeldspiel(1337+i*7919); spiele++;
        // EIN Ausbruch = ein Fenster, erkannt an `ausbruchBis` (nicht an der Person: der
        // schnellste Spieler bricht ueber ein Spiel hinweg mehrfach aus, und `fastbreak`
        // selbst wird bei jedem Ballwechsel geloescht).
        let laeuft=null, laeuftBis=0, hatteBall=false, guard=0;
        while(!done&&fsT<dauer&&guard<40000){
          stepFeldspiel(1/60); guard++;
          if(!fsLive)continue;
          const a=fsLive.fastbreak?fsLive.fastbreak.ausbrecher:null;
          if(a&&(a!==laeuft||a.ausbruchBis!==laeuftBis)){
            ausbrueche++; laeuft=a; laeuftBis=a.ausbruchBis; hatteBall=false;
          }
          if(laeuft&&fsT<laeuftBis){
            if(laeuft.hatBall&&!hatteBall){ mitBall++; hatteBall=true; }
            const t=fsLive.ball.traeger;
            if(t&&t!==laeuft){
              // Vorsprung Richtung ANGRIFFSKORB, auf die Feldbreite normiert.
              const richtung=laeuft.side===0?1:-1;
              vorsprungSumme+=(laeuft.x-t.x)*richtung/W*100; vorsprungTicks++;
            }
          }
          // Gezaehlt wird NUR, wer gerade wirklich verteidigt (sein Team hat den Ball
          // nicht) — `deckt` traegt jeder der zwoelf Spieler dauerhaft, auch im eigenen
          // Angriff, und ein Nenner ueber alle zwoelf halbierte jede Quote hier optisch.
          for(const team of FSTEAM)for(const u of team){
            if(!u.deckt||u.side===fsLive.amBall)continue;
            deckTicks++;
            mismatchSumme+=(u.mismatchTempo||0);
            if(fsT<(u.verlorenBis||0))verlorenTicks++;
            if((u.verlorenBis||0)>zuletztVerloren.get(u)){ verlorenEreignisse++; }
            zuletztVerloren.set(u,u.verlorenBis||0);
            const eimer=(u.mismatchTempo||0)>0.25?deck.schwach:deck.stark;
            eimer.s+=dist(u,u.deckt); eimer.n++;
          }
        }
      }
      const mit=(z)=>z.n?+(z.s/z.n).toFixed(1):null;
      return {spiele, ausbrueche, ausbruecheJeSpiel:+(ausbrueche/spiele).toFixed(2),
        ausbrecherMitBall:mitBall,
        vorsprungProzentFeld:vorsprungTicks?+(vorsprungSumme/vorsprungTicks).toFixed(1):null,
        mismatchMittel:deckTicks?+(mismatchSumme/deckTicks).toFixed(2):0,
        deckerAbstandMismatch:mit(deck.schwach), deckerAbstandEbenbuertig:mit(deck.stark),
        mannVerlorenJeSpiel:+(verlorenEreignisse/spiele).toFixed(1),
        anteilMannVerloren:deckTicks?+(verlorenTicks/deckTicks*100).toFixed(1):0};
    },
    // RANGTREUE-SONDE (NBA2K-Modell-Runde, 01.09., s. docs/design/battle-mode-nba2k-modell-plan.md).
    // Read-only wie diagDynamik/spieleBasketball daneben — spielt n Basketballspiele headless
    // durch und gibt je Spiel je Spieler genau die Groessen zurueck, die die neue Abnahme
    // braucht:
    //   * eig            — die Eignung des Spielers (basisWert+Slot+Form), der SOLL-Rang
    //   * wert           — dieselbe Impact-Formel wie MOTOREN.basketball.wert(), der IST-Rang
    //   * Boxscore       — Punkte/Rebounds/Assists/Steals/Bloecke/Verluste/FG
    //   * fgOffen/fgEng  — Feldwuerfe getrennt nach Deckerabstand im Abwurfmoment
    //                      (>=BEDRAENGT_RADIUS = offen), fuer die zwei Rollenproben
    //   * decker         — WER ihn ueber das Spiel hinweg tatsaechlich gedeckt hat (der
    //                      Verteidiger mit den meisten Deckungs-Ticks, waehrend seine Seite
    //                      angriff) samt Anteil — die Manndeckung wird live nachgezogen
    //                      (zuordneDeckung), ein Endstand-Schnappschuss waere irrefuehrend
    //   * ballwechsel    — wie oft fsLive.amBall in einem Spiel kippte (die "Ballbesitze"-
    //                      Zahl, an der Eingriff (d) haengt)
    // `jeSeite` setzt die Feldgroesse fuer die Dauer der Messung um (2v2/4v4/6v6, s.
    // resolveDisciplinePlayerCount in lib/resolve/rank-to-points.ts — playerCount ist im
    // echten Spiel NICHT fix) und wird danach zurueckgesetzt.
    // Generische Abnahme-Sonde fuer ALLE Feldspiel-Disziplinen (Hockey-Plan PR 0).
    // basketballProbe bleibt als Alias erhalten, damit bestehende Aufrufer
    // (scripts/miss-basketball-rangtreue.mjs) unveraendert weiterlaufen.
    feldspielProbe,
    // TEMP-DIAGNOSE (Spacing-Untersuchung, 26.08.): wie diagPositionen, aber feiner (alle 0.5s
    // statt 5s) und mit hatBall/slotIdx/deckt-Namen, um zu sehen, WELCHER Spieler wann wohin
    // zieht, nicht nur die nackte Punktwolke — s. SEITEN-BALANCE-FIX-Kommentar bei SLOTS oben.
    diagDetail:(saat,bis,fokusName)=>{
      feldspielDisc="basketball"; bauFeldspiel(saat||1337);
      // fokusName wie bei spieleBasketball (s. dort): erlaubt es, die Doppel-Dichte um
      // einen markierten Spieler direkt aus den Positionen zu messen, statt sie aus
      // Wurfereignissen zu erschliessen.
      if(fokusName&&fsLive){ const z=FSTEAM[1].find(u=>u.n===fokusName); if(z){fsLive.fokusZiel=z.id;fsLive.fokusManuell=true;} }
      const eimer=[]; let naechster=0;
      while(!done&&fsT<(bis||30)){
        stepFeldspiel(1/60);
        if(fsT>=naechster){
          eimer.push({t:+fsT.toFixed(2), ballSeite:fsLive?fsLive.amBall:null,
            traeger:fsLive.ball.traeger?fsLive.ball.traeger.n:null,
            spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,
              x:Math.round(u.x),y:Math.round(u.y),hatBall:!!u.hatBall,
              slotIdx:u.slotIdx,deckt:u.deckt?u.deckt.n:null,
              screent:!!(u.screent&&fsT<u.screent.bis),rollBis:u.rollBis>fsT,cutBis:u.cutBis>fsT}))});
          naechster+=0.5;
        }
      }
      return eimer;
    },
    // DERSELBE LAUF FUER JEDE DISZIPLIN: window.__arena.spiele(dId, saat) liefert
    // {disziplin, protokoll, wert, punkte, namen} — s. spieleDisziplin() oben, dort steht
    // auch, was "Protokoll" je Chassis heisst und warum "punkte" nur im Feldspiel
    // gefuellt ist. Anders als spieleBasketball raeumt dieser Weg den Zustand hinter sich
    // auf (M.zurueck), ist also gefahrlos mitten im Betrieb aufrufbar.
    spiele:(dId,saat)=>spieleDisziplin(dId,saat,null),
    // ABNAHME DER RENNPLAN-ANSAGE. Spielt EIN Rennen einer beliebigen Bahn headless
    // durch (feste 1/60-Ticks, kein Rendering — dasselbe Muster wie spieleBasketball
    // darueber) und kann dabei Ansagen ausloesen: `ansagen` ist eine Liste
    // {n, plan, bei}, also "wenn <n> die Streckenmarke <bei> (0..1) erreicht hat, sag
    // ihm <plan> an". Ohne die Liste ist der Durchlauf zeichenweise der von vorher —
    // genau das ist die Determinismus-Kontrolle: zweimal derselbe Aufruf, einmal mit und
    // einmal ohne Liste, und ohne Liste muessen alle Zeiten identisch sein.
    //
    // Geht durch planWechsel(), also durch DIESELBE Funktion, die auch der Klick in der
    // UI aufruft — es gibt keine zweite Wechsel-Logik fuer die Messung.
    // Standalone Funktionsdeklaration bei den MOTOREN[bd] der Bahn (s. dort) — hier nur
    // als Methode referenziert, damit window.__arena.bahnLauf unveraendert bleibt UND
    // renderEndstandBahn() (Alternativ-Rechner, Abschnitt 1.3) denselben Aufruf intern
    // nutzen kann, ohne ueber window.__arena zu gehen.
    bahnLauf,
    // ISOLATIONSNACHWEIS-WERKZEUG FUER DEN ALTERNATIV-RECHNER (Klasse A*, Abschnitt 1.3,
    // 01.10.), READ-ONLY wie bahnWahl/kampfAnsage daneben: der rohe Zustand des EINEN
    // geteilten Zufallsstroms (`seed`, s. dessen Kommentar — ein LCG fuer alle vier
    // Chassis). Dient ausschliesslich dem Nachweis in scripts/pruefe-bahn-alternativ-
    // isolation.mjs, dass ein Zweitlauf des Alternativ-Rechners `seed` zwar veraendert,
    // aber NIE in ein spaeteres `bau(saat)` hineinwirkt (jedes `bau()` ueberschreibt ihn
    // unbedingt aus der eigenen Saat). Schreibt nichts, liest nur.
    rngZustand:()=>seed,
    // Read-only wie fsFokus daneben: wer gerade fuer eine Ansage ausgewaehlt ist und
    // welchen Plan die eigenen Laeufer fahren — damit sich ein Klick in der UI von
    // aussen (Playwright) abnehmen laesst, ohne in die Leinwand hineinzumessen.
    bahnWahl:()=>{ const u=LAEUFER.find(x=>x.id===bahnWahl); return u?{id:u.id,n:u.n,plan:u.plan}:null; },
    bahnPlaene:()=>LAEUFER.map(u=>({id:u.id,n:u.n,seite:u.seite,plan:u.plan,
      ab:+u.ab.toFixed(4),pos:+u.pos.toFixed(4),ansagen:u.ansagen||0})),
    setDisc:(d)=>{ disc=d; reset(); },
    ...sondenMauersturmBuehne(),
    tdmTempoSpanne:(x)=>{ TDM_TEMPO_HEBEL=x==null?null:+x; return true; },
    matrixStand:(stand)=>{ const vorher=MATRIX_STAND_HEBEL; MATRIX_STAND_HEBEL=stand||null; matrixStandAnwenden(); return vorher; },
    // LIVE-STAND (Welle 1): Sonde und Schalter fuer Tests/Screenshots -- reine Anzeige.
    // liveStandProbe() liest frisch (dieselbe Funktion wie die Anzeige), liveStand({modus,reiter,ohnePrognose}) schaltet.
    blutProbe:(o)=>blutProbe(o), // BLUT-EFFEKTE (07.12.): Listenstand, Stoff je Kaempfer, Schalter, Effekt ausloesen (nur Anzeige)
    liveStandProbe:()=>{ let d=null; try{ d=liveStandLesen(); }catch(e){ return {fehler:String(e)}; }
      return {modus:lsModus,reiter:lsReiter,daten:d?JSON.parse(JSON.stringify(d)):null}; },
    liveStand:(o)=>{ o=o||{}; if(LS_MODI.includes(o.modus))lsModus=o.modus; if("reiter" in o)lsReiter=o.reiter==="auto"?null:o.reiter;
      if("ohnePrognose" in o)lsOhnePrognose=!!o.ohnePrognose; lsSigBand=""; lsSigTafel=""; liveStandKnopfText(); liveStandTick(performance.now(),true);
      return {modus:lsModus,reiter:lsReiter,ohnePrognose:lsOhnePrognose}; },
    debugZiele:(an)=>{ FS_DEBUG_ZIELE=!!an; },
    // Nur fuer die Wurfmechanik-Abnahme (Fable, 25.08.): rohes Ereignisprotokoll der
    // Basketball-Live-Engine, dieselbe Quelle wie fsBisher(). Read-only, wie kader()/
    // einheiten() daneben.
    fsZuege:()=>fsZuege,
    // Abnahme der Standphase (Freiwurf/Schiedsrichter, 29.08.): read-only wie fsZuege
    // daneben — der Phasenzustand plus die Position des Schiedsrichters, damit sich von
    // aussen (Playwright) exakt der Moment abpassen laesst, in dem die Formation steht.
    // Fokus-Doppeln, read-only: WER gerade markiert ist (Name statt roher id, damit sich
    // ein Klick in der UI von aussen abnehmen laesst). null = niemand. Seit dem
    // 06.09.-Anschluss der WIRKSAME Fokus (effektiverFokus(0) — automatische Vorgabe
    // ODER manuelle Wahl, je nachdem was gerade gilt), mit `manuell` dabei, damit
    // Playwright/Abnahme-Skripte die beiden Faelle auseinanderhalten koennen.
    fsFokus:()=>{ if(!fsLive)return null;
      const ziel=effektiverFokus(0); if(ziel==null)return null;
      const u=FSTEAM[0].concat(FSTEAM[1]).find(x=>x.id===ziel);
      return u?{id:u.id,n:u.n,side:u.side,manuell:!!fsLive.fokusManuell}:null; },
    // Read-only Blick auf die automatische Vorgabe BEIDER Seiten (06.09.-Anschluss,
    // berechneFokusAuto) — unabhaengig von einer manuellen Uebersteuerung. `[seite0Ziel,
    // seite1Ziel]`, je Eintrag Name oder null. Fuer die Abnahme des Margin-Kriteriums
    // (FOKUS_EIG_MARGIN_MIN) und um in Tests zu belegen, dass die Vorgabe pro Viertel
    // neu bestimmt wird, statt nur einmal zu Spielbeginn.
    fsFokusAuto:()=>{ if(!fsLive)return null;
      return fsLive.fokusZielAuto.map(id=>{
        if(id==null)return null;
        const u=FSTEAM[0].concat(FSTEAM[1]).find(x=>x.id===id);
        return u?u.n:null;
      }); },
    fsPhase:()=>fsLive?{phase:fsLive.phase,
      freiwurf:fsLive.freiwurf?{schuetze:fsLive.freiwurf.schuetze.n,seite:fsLive.freiwurf.schuetze.side,
        anzahl:fsLive.freiwurf.anzahl,idx:fsLive.freiwurf.idx,gemacht:fsLive.freiwurf.gemacht,
        stufe:fsLive.freiwurf.stufe,undEins:fsLive.freiwurf.undEins}:null,
      snap:fsLive.snap?{stufe:fsLive.snap.stufe,spielTyp:fsLive.snap.spielTyp,t:fsLive.snap.t,
        losX:fsLive.snap.losX,plaetze:fsLive.snap.plaetze}:null,
      football:fsLive.football?{down:fsLive.football.down,toGo:fsLive.football.toGo,spot:fsLive.football.spot,side:fsLive.football.side}:null,
      schiri:fsSchiri?{x:Math.round(fsSchiri.x),y:Math.round(fsSchiri.y),pfiffT:+fsSchiri.pfiffT.toFixed(2)}:null}:null,
    fsSpielerPos:()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,id:u.id,x:u.x,y:u.y,LAUFTEMPO:u.LAUFTEMPO})),
    // ============ DIE EINE SONDE FUER ALLE ZWANZIG DISZIPLINEN ============
    // Bis hierher hatte nur das Feldspiel eine (feldspielProbe). Fuer Buehne, Bahn und
    // Arena gab es gar keine — und damit fuer 16 der 20 Disziplinen KEINE Moeglichkeit,
    // die Rangtreue zu messen. "Spielreif" war fuer sie eine Meinung, keine Zahl.
    //
    // Sie ist bewusst duenn: bauen, laufen lassen, `wert()` und `eig` je Teilnehmer
    // einsammeln, mehr nicht. Genau diese vier Dinge kann JEDER der vier Motoren, und
    // genau sie braucht eine Rangtreue. Alles Disziplineigene (Boxscore, Wurfprotokoll,
    // Kilogramm) bleibt Sache der jeweiligen Spezialsonde.
    //
    // Die Teilnehmerliste kommt aus derselben Fallunterscheidung, die auch die
    // Aufstellungsanzeige benutzt (s. renderKader) — nicht aus einer zweiten Tabelle, die
    // beim naechsten neuen Chassis vergessen wuerde.
    // `kaderSetzen` tauscht SQUAD/OPP zur Laufzeit aus — derselbe Weg, den auch das Laden von
    // `window.__olyArenaKader` benutzt (s. "BRUECKE ZUR ECHTEN APP" oben, `mitKit`), nur ohne
    // Seiten-Reload. Existiert seit dem Kaderfamilien-Befund der Projektueberwachung
    // (docs/design/projekt-ueberwachung-opus.md, Abschnitt 1.3): `disziplinProbe` mass bis
    // dahin IMMER denselben 17-Spieler-Testkader in derselben Paarung, weil es keinen Weg gab,
    // SQUAD/OPP nach dem Laden auszutauschen (s. Kommentar in
    // lib/battle/arena-headless-runner.ts:48, der das fuer echte Fixtures per Re-Einhaengen des
    // ganzen Skripts loest — hier reicht der billigere Weg, weil kein neuer `<script>`-Tag noetig
    // ist). Rein additiv, veraendert kein bestehendes Verhalten.
    kaderSetzen:(kader)=>{
      if(kader&&Array.isArray(kader.heim)&&kader.heim.length)SQUAD=mitKit(kader.heim);
      if(kader&&Array.isArray(kader.gast)&&kader.gast.length)OPP=mitKit(kader.gast);
      // PERSOF-FUND (PR #982): ohne diesen Aufruf blieb persOf/persWarum auf der Belegung
      // vom Modul-Start eingefroren — jeder Spieler, der erst durch DIESEN Tausch
      // hinzukommt, fiel bei jeder der Lesestellen auf den generischen "duellant"-Fallback
      // zurueck, nie auf seine echte, aus Klasse/Rasse/Sub abgeleitete Persoenlichkeit.
      // Betraf jede Kader-Familien-Messung ab der zweiten Aufteilung — nicht nur die drei
      // ARENA_ART-Disziplinen (tdm/mini-dm/battlefield, ueber baueEinheit()/behav()),
      // sondern zusaetzlich bauSpurt() (Bahn-Chassis: liest persOf ein zweites Mal, direkt
      // und unabhaengig von baueEinheit(), fuer das `pers`-Feld jedes Laeufers — wirkt sich
      // nachweislich nur bei Spurt und Takeshi's Castle numerisch aus, weil nur dort der
      // Rempler-Mechanismus (willTackeln, s. dort) `u.pers` tatsaechlich abfragt; Staffel/
      // Time-Trial/Climbing lesen dasselbe Feld, ohne dass es dort etwas bewirkt — s.
      // PR-Beschreibung fuer den Nachweis per Vorher/Nachher-Messung).
      neuPersBerechnen();
      // MUTATOR ORGANISCH (29.09.): wie beim Laden optional der echte Spieltagswurf — ohne das
      // Feld bleibt der bisherige Wurf unangetastet.
      if(kader&&Array.isArray(kader.mutatoren)){kaderMutatoren=alsMutatorListe(kader.mutatoren);mutatorenGrundzustand();}
      return {heim:SQUAD.length,gast:OPP.length};
    },
    // MUTATOR ORGANISCH — MESSHEBEL (29.09.). `mutatorRegel(r)` stellt die Regel fuer eine
    // Messung um ({art:"flach"|"prozent", jeTreffer}) und liefert die vorherige zurueck;
    // `mutatorRegel(null)` setzt auf die Spielkonstante zurueck. Im Spielbetrieb ruft das niemand.
    mutatorRegel:(r)=>{
      const vorher={...MUTATOR_REGEL};
      MUTATOR_REGEL=r&&(r.art==="flach"||r.art==="prozent")&&Number.isFinite(r.jeTreffer)
        ?{art:r.art,jeTreffer:r.jeTreffer}:{...MUTATOR_ORGANISCH};
      return vorher;
    },
    mutatorKonstante:()=>({...MUTATOR_ORGANISCH}),
    mutatorTrefferVon:(name)=>{const p=[...SQUAD,...OPP].find(x=>x.n===name);return p?mutatorTreffer(p):null;},
    // BASKETBALL-PUSTE (22.11.) -- MESSHEBEL, dasselbe Muster wie `hockeyTorwart`: `basketballPuste(obj|"alt"|null)` stellt das Rezept fuer
    // Messung/Rueckweg um und liefert das vorherige zurueck; "alt" = an:false, null = Spielkonstante.
    // DUELLE NACHEINANDER (28.11.): Messhebel fuer die Anzeige-Reihenfolge von Tennis/Speed-Schach. "parallel" = alte
    // Runde-fuer-Runde-Folge ueber alle Plaetze. Ohne Argument: aktueller Stand. Die Wertung ist in beiden gleich.
    duellReihenfolge:(f)=>{
      if(f==="parallel")duellNacheinander=false;
      else if(f==="nacheinander")duellNacheinander=true;
      return duellNacheinander?"nacheinander":"parallel";
    },
    // Reihenfolge der Enthuellung eines Duell-Spiels als Brett/Rubber-Schluessel, dazu die Folge des laufenden Duells
    // (Kamera-Anker) ueber einen vollen Durchlauf (fuer tests/duelle-nacheinander.test.ts). Baut und spielt wie spieleBuehneDuell(), stellt danach zurueck.
    duellEnthuellungsFolge:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].duell)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const folge=buehneQueue.map(u=>u?(u.rubberIdx??u.brett??null):null);
        const fokus=[];
        let t=0;
        const grenzeT=buehneLaufGrenze(bd);
        while(!done&&t<grenzeT){ stepBuehne(1/60); t+=1/60; const k=duellLaufendesBrett(); if(fokus[fokus.length-1]!==k)fokus.push(k); }
        return {folge,fokus,nacheinander:duellQueueNacheinander,wellen:schachWellen?schachWellen.map(w=>w.slice()):null};
      } finally { M.zurueck(g); }
    },
    // FOOTBALL: Sonden und Messhebel stehen in 32-03-football-goalline (`sondenFootball()`, Phase 2 Schritt 3, 06.12.).
    ...sondenFootball(),
    // Die Rollentabelle der Feldspiele (gemeinsam fuer Basketball und Hockey, Lesezugriff fuer Tests/Sonden).
    feldspielRollen:()=>JSON.parse(JSON.stringify(FELDSPIEL_ROLLEN)),
    // WERTUNG EIN MASS (0b/0h, 28.11.) -- MESSHEBEL: `wertungEinMass("alt"|"neu"|null)` stellt die Regel fuer Messung/
    // Fingerabdruck/Rueckweg um und liefert den vorherigen Hebel zurueck; null = Kader-Umschlag bzw. Vorgabe "neu".
    wertungEinMass:(r)=>{ const vorher=EIN_MASS_EXPLIZIT; EIN_MASS_EXPLIZIT=r==null?null:(r==="alt"?"alt":"neu"); return vorher; },
    wertungEinMassAktiv:()=>einMassNeu(),
    // WERTUNGSMODUS (28.11.) -- MESSHEBEL: `wertungsModus(null | "anders" | {<disziplin>:"team"|"solo"})` stellt den Modus fuer
    // Messung/Fingerabdruck um und liefert den vorherigen Hebel zurueck; null = Kader-Umschlag bzw. heutige Zuordnung,
    // "anders" = jede Disziplin mit beiden Modi im jeweils anderen Modus. `wertungsModusVon(d)` liest den wirksamen Modus.
    wertungsModus:(r)=>{ const vorher=WM_EXPLIZIT; WM_EXPLIZIT=r==null?null:(r==="anders"?"anders":(typeof r==="object"?{...r}:null)); return vorher; },
    wertungsModusVon:(d)=>wertungsModusVon(d),
    wertungsModusTabelle:()=>({heute:{...WM_HEUTE}, beide:[...WM_BEIDE], text:{...WM_TEXT}}),
    // WERTUNGSMODUS-SONDE (tests/wertungsmodus-team-solo.test.ts): spielt die Disziplin ueber ihren produktiven Einstieg
    // (Buchung) und noch einmal still (gleiche Saat, gleiche rr()-Folge) und liest dann rein lesend Kopf, Banner-Stand,
    // Marke und die Einzelpaarungen. Waechter: Summe der Paarungen = Kopf = Banner = gebuchter Seitenstand.
    wertungsModusSonde:(d,saat)=>{
      const A=window.__arena;
      const art=typeof BAHN_ART!=="undefined"&&BAHN_ART[d]?"bahn"
        :typeof BUEHNE_ART!=="undefined"&&BUEHNE_ART[d]?(BUEHNE_ART[d].heben?"heben":BUEHNE_ART[d].duell?"duell":BUEHNE_ART[d].gauntlet?"gauntlet":"auftritt"):null;
      if(!art)return null;
      const einstieg=art==="bahn"?A.spieleBahn:art==="heben"?A.spieleBuehneHeben:art==="duell"?A.spieleBuehneDuell:art==="gauntlet"?A.spieleBuehneGauntlet:A.spieleBuehneAuftritt;
      const gebucht=einstieg(d,saat);
      const M=MOTOREN[d]; if(!M||!gebucht)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        if(art==="bahn"){
          stumm=true; try{ M.bau(saat); M.lauf(); } finally { stumm=false; }
          const st=bahnTeamstand();
          return {disziplin:d, modus:wertungsModusVon(d), gebucht:gebucht.seiten, banner:[st.seiten[0],st.seiten[1]],
            kopf:st.seiten.map(v=>st.fmt?st.fmt(v):v).join(" : "), marke:st.suffix, paare:st.paare||null};
        }
        M.bau(saat); M.lauf();
        const st=buehneStand();
        const kopf=BB().duell?buehneDuellStandText():(wmAnders(d)?wmBuehneStand().text:st.text);
        return {disziplin:d, modus:wertungsModusVon(d), gebucht:gebucht.seiten, banner:[st.a,st.b], kopf,
          bannerText:wmBuehneBanner(buehneSieger(),st), marke:buehneEinheitLabel(BB()),
          paare:st.paare||null};
      } finally { M.zurueck(g); }
    },
    // HUD-DUELL-SONDE (06.12., tests/heben-duell-leiste-06-12.test.ts): spielt eine Buehne bis zum Ende und liest rein lesend die
    // Duell-Leiste des HUD (hudErlebnisStand().duelle), den Kopf-Stand des Motors (buehneStand) und den gebuchten Seitenstand der
    // Buchung (gleiche Saat). Waechter: Leiste zaehlt dieselben gewonnenen Duelle wie Motor und Buchung, mit derselben Paarung.
    hudDuellProbe:(d,saat)=>{
      const A=window.__arena;
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[d])return null;
      const art=BUEHNE_ART[d].heben?"heben":BUEHNE_ART[d].duell?"duell":null;
      if(!art)return null;
      const gebucht=(art==="heben"?A.spieleBuehneHeben:A.spieleBuehneDuell)(d,saat);
      const M=MOTOREN[d]; if(!M||!gebucht)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat); M.lauf();
        const st=buehneStand(), h=hudErlebnisStand();
        return {disziplin:d, gebucht:gebucht.seiten, banner:[st.a,st.b], leiste:h.duelle,
          paare:art==="heben"?TEILNEHMER.filter(u=>u.side===0).map(u=>[u.n,u.gegnerN,u.duellNr,!!u.duellGewonnen]):null,
          // Gewichtheben: die Zeile unter dem Heber auf der Buehne (gleiche Funktion wie das Buehnenbild), je Heber.
          buehnenZeile:art==="heben"?TEILNEHMER.map(u=>({n:u.n,seite:u.side,duellNr:u.duellNr,text:hebenZweikampfText(u),sinclair:hebenZweikampfSinclair(u),summe:Math.round(u.summe||0)})):null,
          // Gewichtheben: Bedarfszeile ("braucht X kg") je Heber im Endstand, aus derselben Funktion wie das Buehnenbild (hebenBedarf), samt den
          // Eingaben zum Nachrechnen (docs/design/heben-kg-ticker-06-12.md, tests/heben-bedarf-06-12.test.ts).
          bedarf:art==="heben"?TEILNEHMER.map(u=>{ const g=hebenGegner(u), b=g?hebenBedarf(u,g):null;
            return b?{n:u.n,gegnerN:g.n,seite:u.side,duellNr:u.duellNr,fuehrt:b.fuehrt,wer:b.wer.n,ziel:b.ziel,werGroesse:b.wer.groesse,
              eigenReissen:b.eR,gegnerReissen:b.gR,eigenSumme:Math.round(u.zweikampf||0),gegnerSumme:Math.round(g.zweikampf||0),
              text:hebenBedarfText(b,u,g),gewonnen:!!u.duellGewonnen,offen:hebenStossenOffen(b.wer)}:{n:u.n,duellNr:u.duellNr,text:null}; }):null,
          // 07.12.: hebenStossenOffen an Muster-Hebern (Stossversuch 3/3 laeuft = nicht mehr offen).
          offenMuster:art==="heben"?[hebenStossenOffen({aktuell:2,runden:[{uebung:"reissen"},{uebung:"reissen"},{uebung:"reissen"},{uebung:"stossen"},{uebung:"stossen"},{uebung:"stossen"}]}),hebenStossenOffen({aktuell:4,runden:[{uebung:"reissen"},{uebung:"reissen"},{uebung:"reissen"},{uebung:"stossen"},{uebung:"stossen"},{uebung:"stossen"}]}),hebenStossenOffen({aktuell:5,runden:[{uebung:"reissen"},{uebung:"reissen"},{uebung:"reissen"},{uebung:"stossen"},{uebung:"stossen"},{uebung:"stossen"}]})]:null};
      } finally { M.zurueck(g); }
    },
    // GEGENFAKTUS-SONDE (Konzept Abschnitt 7.3): "was ist ein Treffer wert?" — dieselbe Saat,
    // derselbe Kader, einmal ohne jeden Mutator und einmal mit `treffer` Treffern fuer GENAU
    // EINEN Spieler, reihum fuer jeden Teilnehmer. Gespielt wird ueber DIESELBEN Einstiege wie
    // im produktiven Headless-Lauf (spieleFeldspiel/spieleBuehne*/spieleBahn), damit der
    // Boxscore-Wert genau der ist, den battle-mode-arena-team-points.ts in PP umrechnet. Die
    // Umrechnung selbst macht der Aufrufer (scripts/miss-mutator-wirkung.ts), weil die
    // PPS-Referenzen und Kurvenregler dort leben, nicht in der Engine.
    mutatorGegenfaktus:(dId,opt)=>{
      const o=opt||{}, n=o.n||12, treffer=o.treffer||1, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const A=window.__arena;
      const einstieg=typeof BAHN_ART!=="undefined"&&BAHN_ART[dId]?A.spieleBahn
        :typeof BUEHNE_ART!=="undefined"&&BUEHNE_ART[dId]?(BUEHNE_ART[dId].heben?A.spieleBuehneHeben
          :BUEHNE_ART[dId].duell?A.spieleBuehneDuell:BUEHNE_ART[dId].gauntlet?A.spieleBuehneGauntlet:A.spieleBuehneAuftritt)
        :typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[dId]?A.spieleFeldspiel:null;
      if(!einstieg)return {disziplin:dId,fehler:"kein produktiver Einstieg fuer diese Disziplin"};
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[{label:null,heim:null,gast:null}];
      const kaderVorher={SQUAD,OPP}, mutatorenVorher=MUTATOREN, zwangVorher=MUTATOR_ZWANG, regelVorher=MUTATOR_REGEL;
      if(o.regel)MUTATOR_REGEL={art:o.regel.art,jeTreffer:o.regel.jeTreffer};
      const eigNach=(name)=>{const p=[...SQUAD,...OPP].find(x=>x.n===name);
        return p?(p.d&&p.d[dId]!=null?p.d[dId]:gewichtet(p.a,BASIS_JE_DISC[dId]||{})):null;};
      const zuMap=(e)=>Object.fromEntries(e.boxscore.map(b=>[b.name,b.wert]));
      const varianten=[];
      try{
        for(const v of familie){
          if(v&&Array.isArray(v.heim)&&v.heim.length)SQUAD=mitKit(v.heim);
          if(v&&Array.isArray(v.gast)&&v.gast.length)OPP=mitKit(v.gast);
          neuPersBerechnen();
          const heimNamen=new Set(SQUAD.map(p=>p.n));
          const spiele=[];
          for(let i=0;i<n;i++){
            const saat=saat0+i*schritt;
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=[]; MUTATOR_ZWANG=null;
            const basis=einstieg(dId,saat);
            if(!basis)continue;
            const laeufe=[];
            for(const b of basis.boxscore){
              MUTATOR_ZWANG={wer:b.name,treffer};
              const mit=einstieg(dId,saat);
              MUTATOR_ZWANG=null;
              if(!mit)continue;
              laeufe.push({wer:b.name, seite:heimNamen.has(b.name)?0:1, eig:eigNach(b.name),
                seiten:mit.seiten, gesamtKg:mit.gesamtKg||null, boxscore:zuMap(mit)});
            }
            spiele.push({saat, seiten:basis.seiten, gesamtKg:basis.gesamtKg||null,
              torwart:basis.boxscore.filter(b=>b.torwart).map(b=>b.name),
              boxscore:zuMap(basis), laeufe});
          }
          varianten.push({label:(v&&v.label)||null, spiele});
        }
      } finally {
        MUTATOR_ZWANG=zwangVorher; MUTATOREN=mutatorenVorher; MUTATOR_REGEL=regelVorher;
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen(); zieheFormkarten(20260823);
      }
      return {disziplin:dId, treffer, regel:{...(o.regel||MUTATOR_REGEL)}, varianten};
    },
    disziplinProbe:(dId,opt)=>{
      const M=MOTOREN[dId];
      if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",spiele:[]};
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      // ZUGANGS-DIAGNOSE (Teil 2, Opus-Konsultation Task #26, 02.10.): additiv, Standard
      // `false` — ohne `o.zielDiag` laeuft disziplinProbe byte-identisch zu vorher (ZIEL_DIAG
      // bleibt `null`, der Zaehl-Wrapper um chooseTarget ist dann ein reiner No-Op). Mit der
      // Option zaehlt die Sonde je Arena-Spiel, wie oft jede Einheit tatsaechlich als Ziel
      // gewaehlt wurde (`ZIEL_DIAG`, s. chooseTarget oben) und reicht zusaetzlich die
      // Persoenlichkeits-Kategorie (`persOf`) und — fuer Heiler — die Unterklasse durch, fuer
      // scripts/miss-arena-rangvarianz-aufschluesselung.mjs.
      const zielDiagAktiv=!!o.zielDiag;
      const spielerVonName=(name)=>SQUAD.find(p=>p.n===name)||OPP.find(p=>p.n===name);
      // MUTATOR ORGANISCH (29.09., Konzept Abschnitt 7.2): `o.mutatoren` = "je-spiel" (Standard,
      // spielnah: jedes Spiel zieht seinen eigenen Wurf "2 aus 36", wie die Formkarte), "aus"
      // (niemand trifft, Referenz V0) oder "fest" (der geladene Wurf gilt fuer alle Spiele, das
      // Verhalten vor dem 29.09.). rho wird in jedem Fall gegen `eigOhneMutator` gemessen: der
      // Mutator weicht absichtlich von der Eignung ab, die Abnahme soll das sehen, nicht
      // wegrechnen.
      const mutatorModus=o.mutatoren||"je-spiel";
      // `o.mutatorSaat`: Versatz fuer einen unabhaengigen Mutator-Saatstrom (Standard 0) — trennt
      // Mutator-Ziehungsrauschen von einer echten Wirkung, ohne Formkarten/Bau-Saaten zu aendern.
      const mutatorSaat=o.mutatorSaat||0;
      const mutatorenVorher=MUTATOREN;
      // `o.kulisse` (Oberflaechen-Effekte 08.11.): pinnt die Kulissen-Variante fuer alle Spiele
      // dieser Probe (s. kulisseSpielId). Ohne die Option unveraendert: dann waehlt jedes Spiel
      // seine Variante selbst aus der Saat (gleichverteilt -- das Mittel ueber die Varianten).
      const pinVorher=kulisseSondenPin;
      if(o.kulisse!=null)kulisseSondenPin=o.kulisse;
      const gesichert=M.sichern();
      if(M.vorher)M.vorher();
      // `o.jeSeite` faehrt dieselbe Kadergroessen-Probe wie feldspielProbe (2v2/4v4/6v6):
      // die echte Aufstellung wuerfelt die Spielerzahl je Saison 2..6
      // (season-discipline-schedule.ts), und die Abnahme (Gewichtheben-Plan 8.1) verlangt
      // rho >= 0,80 bei 6, 4 UND 2 je Seite — nicht nur beim Standardwert der Disziplin.
      const art=istBahn(dId)?BAHN_ART[dId]:istBuehne(dId)?BUEHNE_ART[dId]
        :istFeldspiel(dId)?FELDSPIEL_ART[dId]:ARENA_ART[dId];
      const altJeSeite=art&&art.jeSeite;
      if(o.jeSeite&&art)art.jeSeite=o.jeSeite;
      // DREI ROUTEN-LAYOUTS EINZELN MESSEN (Climbing-PR-2, Gegencheck 3.8: "gemessen in
      // PR 2, ... Abnahme: rho ueber alle drei Layouts gemittelt UND je Layout ueber
      // 0,80"). Ohne diese Option waehlt bau() den Kurs seed-gemischt (s. dort) — fuer die
      // Einzelabnahme haelt `o.kursIndex` `art.kurse` waehrend der Probe auf GENAU einen
      // Eintrag fest, exakt dasselbe Sichern/Wiederherstellen-Muster wie `o.jeSeite` oben.
      // Jede Bahn ohne `kurse`-Feld (Spurt/Staffel/Zeitfahren) liest hier `art.kurse`
      // als `undefined`, die Bedingung bleibt `false`, unveraendertes Verhalten.
      const altKurse=art&&art.kurse;
      if(o.kursIndex!=null&&art&&art.kurse)art.kurse=[art.kurse[o.kursIndex]];
      // NEU (Kaderfamilie, Projektueberwachung Abschnitt 1.3/3.1 A): `o.kaderFamilie` ist
      // optional. Ohne sie laeuft GENAU der Code, der hier schon immer stand — ein einziges
      // SQUAD/OPP, eine `spiele`-Liste, dieselbe Rueckgabeform wie vorher. Mit ihr wird die
      // Spieleschleife fuer JEDE Aufteilung einmal gefahren (eigene `spiele`-Liste je
      // Aufteilung), SQUAD/OPP dazwischen ueber `kaderSetzen` getauscht, und am Ende exakt der
      // Kader wiederhergestellt, der vor dem Aufruf geladen war.
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:null;
      const kaderVorher={SQUAD,OPP};
      const einSpieldurchlauf=()=>{
        const spiele=[];
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+i*104729);
          if(mutatorModus==="je-spiel")MUTATOREN=zieheMutatorenWieSpiel(20260823+mutatorSaat+i*15485863);
          else if(mutatorModus==="aus")MUTATOREN=[];
          // KAPITAEN-MESSUNG (28.11., docs/design/kapitaen-arena-28-11.md): nur mit `o.kapitaenFaktor` (Zahl, auch 0). Der erste Spieler von
          // SQUAD bekommt `faktor x Eignung` als Zuschlag im Formkanal (FORM_MESS), genau wie `kapitaenZuschlag()` im Aufstellungs-Adapter.
          // Mit 0 laeuft derselbe Pfad ohne Zuschlag (Vergleichslauf). Ohne die Option unveraendert (bit-identisch); FORM_MESS wird danach
          // auf den Stand vorher zurueckgestellt.
          let kapitaenName=null; const formMessVorher=FORM_MESS;
          if(typeof o.kapitaenFaktor==="number"&&SQUAD[0]){
            const egVon=(q)=>(q.d&&q.d[dId]!=null)?q.d[dId]:gewichtet(q.a,BASIS_JE_DISC[dId]||{});
            // Der Captain ist der eignungsbeste Spieler von SQUAD in dieser Disziplin (steht fast immer auf dem Platz; ein Captain auf der Bank
            // waere keine Messung). `o.kapitaenRang` (0 = bester, 1 = zweitbester ...) waehlt einen anderen.
            const cp=[...SQUAD].sort((x,y)=>egVon(y)-egVon(x))[o.kapitaenRang||0]||SQUAD[0]; kapitaenName=cp.n;
            const eg=egVon(cp);
            const m=FORM_MESS?new Map(FORM_MESS):new Map();
            const basis=m.get(cp.n)||{form:formVon(cp.n),int:"normal"};
            m.set(cp.n,{form:basis.form+o.kapitaenFaktor*eg,int:basis.int});
            FORM_MESS=m;
          }
          // Je Spiel neu geleert — "Zugang" ist eine EINZELSPIEL-Groesse (s. teilnehmer
          // unten), kein Lauf-Gesamtwert.
          if(zielDiagAktiv)ZIEL_DIAG={};
          M.bau(saat0+i*schritt);
          // ROLLEN-PARITAET (Basketball-Bau 28.11., nur mit `o.rolleErzwingen:{seite,rang,slot}`): der `rang`-beste Spieler
          // (nach Eignung) der Seite tauscht seine Rolle mit dem, der `slot` traegt -- nur das Verhalten wechselt, Attribute
          // und Eignung bleiben (gemessen wird, ob dieselbe Person in jeder Rolle denselben Wert holt). Ohne Option unveraendert.
          if(o.rolleErzwingen&&istFeldspiel(dId)&&FSTEAM[o.rolleErzwingen.seite||0]){
            const team=FSTEAM[o.rolleErzwingen.seite||0];
            // Hockey (28.11.): nur unter den Feldspielern (der Torwart steht nach PARADE bzw. Slot fest, s. bestimmeTorwaerter).
            const kandidaten=dId==="hockey"?team.filter(x=>!x.torwart):team;
            const ziel=[...kandidaten].sort((a,b)=>(b.eigOhneMutator??b.eig)-(a.eigOhneMutator??a.eig))[o.rolleErzwingen.rang||0];
            if(ziel&&ziel.slotId!==o.rolleErzwingen.slot){
              const halter=team.find(x=>x.slotId===o.rolleErzwingen.slot);
              if(halter)halter.slotId=ziel.slotId;
              ziel.slotId=o.rolleErzwingen.slot;
            }
            if(ziel)ziel._rolleErzwungen=true;
            // HOCKEY-ROLLEN (28.11.): die Rolle haengt am Slot -- neu vergeben und die Formation neu aufstellen.
            if(dId==="hockey"&&hkR){ hkRollenVergeben(); zuordneSlots(0); zuordneSlots(1); }
          }
          // MESS-LECK (04.10.): stumm, s. messLaufStumm() bei einflussVon().
          messLaufStumm(M);
          const bbDiagStand=o.basketballDiag&&dId==="basketball"?bbDefBisher():null;
          const w=M.wert();
          // Bei der Bahn kommen zwei Diagnosespalten mit, weil sie dort — und nur dort —
          // eine eigene Frage beantworten: `bein` sagt, welchen Abschnitt einer gelaufen
          // ist, `etappenZeit`, wie lange er dafuer gebraucht hat. Erst damit laesst sich
          // pruefen, ob eine Staffel den Abschnitt misst oder den Laeufer. Ausserhalb der
          // Staffel bleiben beide null.
          //
          // `startT` NEU (E5, 14.10.): additiv wie `bein`/`etappe` darueber — reine
          // Diagnose fuer die Startfolge (`u.startT`, s. "FAVORIT ZULETZT, TEAMS IM WECHSEL"
          // oben), fuer jede Nicht-Zeitfahren-Bahn `null`. Kein neuer Wert, nur ein ohnehin
          // vorhandenes Feld ausgelesen, veraendert keine Rangtreue.
          const eigVon=(u)=>u.eigOhneMutator!=null?u.eigOhneMutator:u.eig;
          const feld=istBahn(dId)?LAEUFER.map(u=>({n:u.n,seite:u.seite,eig:eigVon(u),
            bein:u.bein??null, etappe:u.etappenZeit??null, startT:u.startT??null,
            // KONTAKT-DIAGNOSE (Schritt 1, nur Messung, opt.kontaktDiag): Zaehler und Typ je Laeufer.
            ...(o.kontaktDiag?{kontaktDiag:{pers:u.pers,zeit:(u.fertig==null||u.raus)?null:+bahnZeit(u).toFixed(4),...kontaktBoxscore(u)}}:{})}))
            :istBuehne(dId)?TEILNEHMER.map(u=>({n:u.n,seite:u.side,eig:eigVon(u),
              // Nur mit Kulissen-Profil gesetzt (sonst fehlen beide Felder, Rueckgabe wie vorher).
              ...(u.kulisseOW!=null?{eigKulisse:u.eigKulisse,kulisse:u.kulisse,kulisseOW:u.kulisseOW}:{})}))
            // `torwart` kommt mit (Feldspieler-only-Rangtreue, Fable-Recherche 3.1/1.1):
            // in jeder Feldspiel-Disziplin ausser Hockey ist er an jeder Einheit `false`
            // und macht die Teilnehmerliste dort ununterscheidbar von vorher.
            // `slotId` NEU (Hockey-Opus-Review Abschnitt 4.4/H4, 02.10.): "eine
            // Rangtreue-Zeile je Slot-Gruppe waere der naechste Split — dieselbe Bauform
            // wie feldOnlyZusatz(), nur nach slotId statt nach torwart." Additiv wie
            // `torwart` darueber: liest ein an jeder Einheit ohnehin vorhandenes Feld
            // (s. `bauSpieler`, slotId:sl) nur aus, veraendert keine Mechanik und keinen
            // rr()-Aufruf. Fuer jede andere Disziplin einfach der dort gesetzte Slot.
            :istFeldspiel(dId)?[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,eig:eigVon(u),torwart:!!u.torwart,slotId:u.slotId||null,
              // HOCKEY-TORWART-DIAGNOSE (22.11., nur mit `o.hockeyDiag`): Parade-Wert, Ausdauer und die
              // Schusszaehler des Torwarts je Spiel -- reine Messhilfe, ohne die Option fehlt das Feld.
              // BETEILIGUNGS-DIAGNOSE (22.11., nur mit `o.beteiligungDiag`): Ballaktionen und Puste je Spieler
              // (scripts/miss-basketball-beteiligung.mjs) -- reine Messhilfe, ohne die Option fehlt das Feld.
              // BASKETBALL-DEFENSE-DIAGNOSE (28.11., nur mit `o.basketballDiag`): Boxscore-Zahlen und gebuchte Defense je Spieler.
              ...(bbDiagStand?{bb:(()=>{ const e=bbDiagStand.spieler.get(u.id)||{}; const d=BB_DEF.get(u)||{};
                return {fga:u.feldwuerfe||0,fgm:u.feldwuerfeTreffer||0,pkt:u.punkte||0,ast:u.assists||0,reb:u.rebounds||0,
                  stl:u.steals||0,blk:u.bloecke||0,to:u.verluste||0,fta:u.freiwuerfe||0,gest:e.gest||0,stops:e.stops||0,
                  dfgV:e.dfgV||0,dfgT:e.dfgT||0,oreb:e.oreb||0,dreb:e.dreb||0,p3V:e.p3V||0,p3T:e.p3T||0,offFoulGez:e.offFoulGez||0,
                  xstop:+((d.xstop||0).toFixed(3)),xstopE:+((e.xstop||0).toFixed(3)),abgef:d.abgefaelscht||0,
                  pusteMin:u.pusteMax>0?+((u.pusteMin/u.pusteMax).toFixed(3)):null,erzwungen:!!u._rolleErzwungen}; })()}:{}),
              // HOCKEY-ROLLEN-DIAGNOSE (28.11., nur mit `o.hockeyRollenDiag`): Rolle und Wertteile je Spieler.
              // HOCKEY-SHOOTOUT-DIAGNOSE (29.11., nur mit `o.hockeyShootoutDiag`): Wertteile und Zaehler je Spieler.
              ...(o.goallineDiag&&dId==="football"&&GF?{gf:(()=>{ const t=gfWertTeile(u)||{}; const z=GF.zahl.get(u)||{};
                return {real:+(t.real||0).toFixed(4),guete:+(t.guete||0).toFixed(4),tds:z.tds||0,yards:+(z.yards||0).toFixed(3),bloecke:z.bloecke||0,blockSiege:z.blockSiege||0,
                  xBlock:+(z.xBlock||0).toFixed(3),bisse:z.bisse||0,wand:z.wand||0,stopps:z.stopps||0,laeufe:z.laeufe||0}; })()}:{}),
              ...(o.hockeyShootoutDiag&&dId==="hockey"&&HS?{hs:(()=>{ const t=hsWertTeile(u)||{}; const z=HS.zahl.get(u)||{};
                return {feld:t.feld||0,verh:t.verh||0,tw:!!t.tw,beides:!!(z.twSchuesse&&!u.torwart),tore:z.tore||0,schuesse:z.schuesse||0,xg:+(z.xg||0).toFixed(4),
                  direkt:z.direkt||0,twSchuesse:z.twSchuesse||0,gegentore:z.gegentore||0,saves:z.saves||0}; })()}:{}),
              // BASKETBALL-DREIER-DIAGNOSE (29.11., nur mit `o.dreierDiag`): Wertteile und Zaehler je Spieler.
              ...(o.dreierDiag&&dId==="basketball"&&BD?{bd:(()=>{ const t=bdWertTeile(u)||{}; const z=BD.zahl.get(u)||{};
                return {punkte:z.punkte||0,guete:+(z.xp||0).toFixed(4),wuerfe:z.wuerfe||0,treffer:z.treffer||0,schnell:z.schnell||0,
                  money:z.money||0,moneyT:z.moneyT||0,tief:z.tief||0,tiefT:z.tiefT||0}; })()}:{}),
              ...(o.hockeyRollenDiag&&dId==="hockey"?{hk:(()=>{ const r=hkRolleRoh(u), t=hkWertTeile(u)||{};
                return {rolle:u.torwart?"tor":r?r.fokus:null,off:t.off||0,def:t.def||0,minus:t.minus||0,xgv:t.xgv||0,xa:t.xa||0,
                  gest:t.gest||0,linie:t.linie||0,tore:u.punkte,schuesse:u.feldwuerfe,vorlagen:u.assists,steals:u.steals,
                  blocks:u.bloecke,checks:u.checks,erzwungen:!!u._rolleErzwungen,x:+(HK_DIAG_POS.get(u)||0).toFixed(3),
                  // HOCKEY KUERZER (01.12., nur Diagnose): die Rohposten des Spielerwerts je Spieler.
                  roh:(()=>{ const d=HK_DEF.get(u)||{}; return {punkte:u.punkte||0,xg:u.xg||0,a1:u.assists1||0,a2:u.assists2||0,xa1:d.xa1||0,xa2:d.xa2||0,
                    fw:u.feldwuerfe||0,reb:u.rebounds||0,st:u.steals||0,xst:d.xsteal||0,bl:u.bloecke||0,xbl:d.xblock||0,xgv:d.xgv||0,ch:u.checks||0,xch:d.xcheck||0,
                    verl:u.verluste||0,strafe:u.strafminuten||0,saves:u.saves||0,gegen:u.gegentore||0,xgAkt:HK_XG_AKT.get(u)||0,
                    twBasis:u.torwart&&hkR?hkTwBasis(u):0,wert:feldspielWert(u,"hockey"),
                    sk:Object.fromEntries(Object.keys(FB().rezept||{}).map(k=>[k,u[k]]))}; })()}; })()}:{}),
              ...(o.beteiligungDiag?{bet:{fga:u.feldwuerfe||0,assists:u.assists||0,rebounds:u.rebounds||0,steals:u.steals||0,
                bloecke:u.bloecke||0,verluste:u.verluste||0,punkte:u.punkte||0,pusteMin:+((u.pusteMin||0).toFixed(1)),pusteMax:u.pusteMax||0,weg:Math.round(u.weg||0),puste:+((u.puste||0).toFixed(1))}}:{}),
              ...(o.hockeyDiag&&u.torwart?{diag:{parade:u.PARADE,ausd:u.AUSDAUER,saves:u.saves,gegentore:u.gegentore,
                xgGegen:+((u.xgGegen||0).toFixed(3)),xgAkt:+((HK_XG_AKT.get(u)||0).toFixed(3)),pusteMin:+((u.pusteMin||0).toFixed(1)),
                pusteMax:u.pusteMax||0,punkte:u.punkte}}:{})}))
            // Bei der Arena kommt die REIHE mit. Sie entscheidet, wen die Zielwahl
            // ueberhaupt findet ("naechster" sieht die hintere Reihe kaum), und ist damit
            // die Groesse, an der sich pruefen laesst, ob die Aufstellung die Starken
            // dorthin stellt, wo sie etwas bewirken koennen. `arch` (Backlog #156, Schritt 1)
            // ist der aufgeloeste Kampf-Archetyp-Name — reines Diagnosefeld fuer
            // scripts/pruefe-kampf-archetyp-abgleich.ts, veraendert kein Kampfverhalten.
            :U.map(u=>({n:u.n,seite:u.side,eig:eigVon(u),reihe:u.row,arch:u.arch??null,
              // ZUGANGS-DIAGNOSE (s. Kopfkommentar oben): nur gefuellt, wenn `o.zielDiag`
              // gesetzt ist — sonst bleiben alle drei Felder weg wie bisher.
              ...(zielDiagAktiv?{zugang:(ZIEL_DIAG&&ZIEL_DIAG[u.n])||0,
                persTyp:persOf[u.n]||null,
                heilerSub:u.heiler?(((spielerVonName(u.n)||{}).sub||[]).find(s=>HEILER.has(s))||null):null}:{})}));
          if(kapitaenName!=null)FORM_MESS=formMessVorher;
          spiele.push({saat:saat0+i*schritt,
            ...(kapitaenName!=null?{kapitaen:kapitaenName}:{}),
            ...(bbDiagStand?{bbTeam:bbDiagStand.team,bbPunkte:[fsPunkte[0],fsPunkte[1]],bbRegel:bbR?"defense":"puste"}:{}),
            ...(o.hockeyRollenDiag&&dId==="hockey"?{hkTore:[fsPunkte[0],fsPunkte[1]],hkRegel:hkR?"rollen":"neu"}:{}),
            ...(o.dreierDiag&&dId==="basketball"&&BD?{bdPunkte:[BD.punkte[0],BD.punkte[1]],bdSeiten:bdSeiten(),bdN:BD.n,bdWertung:BD.wertung,bdDauer:BD.dauer}:{}),
            ...(o.goallineDiag&&dId==="football"&&GF?{gfTd:[GF.td[0],GF.td[1]],gfSeiten:gfSeiten(),gfN:GF.n,gfWertung:GF.wertung,gfDauer:GF.dauer}:{}),
            ...(o.hockeyShootoutDiag&&dId==="hockey"&&HS?{hsTore:[HS.tore[0],HS.tore[1]],hsSeiten:hsSeiten(),hsN:HS.n,hsWertung:HS.wertung,hsDauer:HS.dauer}:{}),
            // BUEHNEN-DIAGNOSE (04.10., additiv wie `zielDiag`): nur mit `o.buehneDiag` — die
            // Brett-/Haltungskennzahlen der Nachtkonzept-Mechaniken (s. buehneDiagVon()). Ohne
            // die Option fehlt das Feld, die Rueckgabe bleibt byte-identisch.
            ...(o.buehneDiag&&istBuehne(dId)?{buehne:buehneDiagVon(dId,o.haltungEV||0)}:{}),
            // SEITEN-DIAGNOSE (29.11., BUEHNE MEHR INHALT, Anker-Messung): der Mannschaftsstand nach Spielende, wie ihn die Arena
            // zeigt und spieleBuehne*() bucht (buehneStand(), im abweichenden Wertungsmodus wmBuehneStand()). Nur lesend.
            ...(o.seitenDiag&&istBuehne(dId)?{seiten:(()=>{ if(SANDSACK_PAR_FILM&&SANDSACK_WEGC){ const g=ghSchichtStand(Infinity); return [g.a,g.b]; } const st=buehneStand(); return [st.a,st.b];})()}:{}),
            // CLIMBING-CANYON (Bau 18.11.): Wartezeiten, Wege, Hilfen je Rennen -- nur mit
            // \`o.canyonDiag\`; ohne die Option fehlt das Feld (Rueckgabe byte-identisch).
            ...(o.canyonDiag&&bahnCanyonAktiv&&canyonLetzteMessung?{canyon:JSON.parse(JSON.stringify(canyonLetzteMessung))}:{}),
            teilnehmer:feld.map(u=>({n:u.n,seite:u.seite,
              eig:Math.round((u.eig||0)*100)/100,
              wert:Math.round((w[u.n]||0)*100)/100,
              ...(u.bein!=null?{bein:u.bein,
                etappe:u.etappe==null?null:Math.round(u.etappe*1000)/1000}:{}),
              ...(u.startT!=null?{startT:Math.round(u.startT*1000)/1000}:{}),
              ...(u.reihe!=null?{reihe:u.reihe}:{}),
              ...(u.arch!=null?{arch:u.arch}:{}),
              ...(u.torwart?{torwart:true}:{}),
              // `slotId` NEU (H4, s. Kommentar an der Stelle, wo `feld` oben gebaut wird):
              // dieselbe Weiterleitung wie `torwart`/`reihe`/`arch` darueber — ohne diese
              // Zeile haette das Feld oben die Einheit NIE erreicht, weil GENAU hier aus
              // `feld` die tatsaechlich zurueckgegebenen `teilnehmer` entstehen.
              ...(u.slotId!=null?{slotId:u.slotId}:{}),
              ...(u.diag?{diag:u.diag}:{}),
              ...(u.bet?{bet:u.bet}:{}),
              ...(u.bb?{bb:u.bb}:{}),
              ...(u.hk?{hk:u.hk}:{}),
              ...(u.hs?{hs:u.hs}:{}),
              ...(u.bd?{bd:u.bd}:{}),
              ...(u.gf?{gf:u.gf}:{}),
              ...(u.kulisseOW!=null?{eigKulisse:Math.round(u.eigKulisse*100)/100,kulisse:u.kulisse,
                kulisseOW:Math.round(u.kulisseOW*100)/100}:{}),
              // ZUGANGS-DIAGNOSE durchreichen (s. `feld` oben) — `zugang` ist immer eine
              // Zahl (>=0) wenn `o.zielDiag` gesetzt war, deshalb reicht `!=null` als Schalter.
              ...(u.zugang!=null?{zugang:u.zugang,persTyp:u.persTyp??null,heilerSub:u.heilerSub??null}:{}),
              ...(u.kontaktDiag?{kontakt:u.kontaktDiag}:{})}))});
        }
        return spiele;
      };
      let ergebnis;
      try{
        if(familie){
          ergebnis=familie.map(v=>{
            if(v&&Array.isArray(v.heim)&&v.heim.length)SQUAD=mitKit(v.heim);
            if(v&&Array.isArray(v.gast)&&v.gast.length)OPP=mitKit(v.gast);
            // PERSOF-FUND (PR #982, s. kaderSetzen oben): derselbe SQUAD/OPP-Tausch, nur
            // inline statt ueber kaderSetzen() — braucht deshalb denselben Nachzug, sonst
            // liest jede Paarung AUSSER der ersten ueberhaupt keinen der Namen, die persOf
            // beim Modul-Start bekommen hat (betrifft tdm/mini-dm/battlefield UND, ueber
            // bauSpurt()s eigene persOf-Lesestelle, Spurt/Takeshi's Castle — s. Kommentar an
            // kaderSetzen oben) und faellt auf den generischen "duellant"-Fallback zurueck.
            neuPersBerechnen();
            // P0-FIX HEIM/GAST-ZIELWAHL-ASYMMETRIE IN DER KADERFAMILIE-SONDE (Opus-
            // Konsultation Task #26, 02.10.; Kausalerzaehlung einer ersten Fassung dieses
            // Kommentars am 02.10. per Review korrigiert — s.u. "RICHTIGSTELLUNG"):
            // `schlachtplan()` (die TEAM-KOORDINIERTE Taktik, die build() der GAST-Seite ueber
            // `zielP`/`ord` mitgibt, s. dort "DIE GEGNERSEITE") steht und faellt mit
            // `gegnerVorschau()`, und die liest AUSSCHLIESSLICH `inDisc("tdm")` — fest
            // verdrahtet auf die Zeichenkette "tdm", nicht auf die gerade gemessene Disziplin,
            // und zwar NUR von der SQUAD(heim)-Seite
            // (`inDisc=(d)=>SQUAD.filter(p=>place[p.n]&&place[p.n].d===d)`, s. dort). Im echten
            // Spiel steht dort immer etwas, weil der Mensch seine TDM-Aufstellung wirklich
            // setzt. Diese Sonde tauscht SQUAD aber ueber eine Kader-Familie aus, OHNE `place`
            // fuer die neuen Namen zu fuellen (dasselbe gilt fuer den Einzelkader-Pfad, s.
            // kaderSetzen) — `inDisc("tdm")` ist dadurch fuer jede Paarung AUSSER der ersten
            // (deren Namen zufaellig mit dem hartkodierten SQUAD-Default uebereinstimmen) leer,
            // `schlachtplan()` liefert `null`.
            //
            // RICHTIGSTELLUNG (nicht "Taktik vs. Geometrie"): eine erste Fassung dieses
            // Kommentars behauptete, die GAST-Seite falle dadurch in chooseTarget() komplett
            // auf `return nearest(foes)` zurueck ("reine Geometrie"). Das ist falsch und durch
            // eigenes Code-Lesen widerlegt: `baueEinheit()`s letztes Feld
            // `zielP:zielPers||PERSZIEL[persOf[p.n]||"duellant"]` greift fuer GAST GENAUSO wie
            // fuer HEIM — ist der von `schlachtplan()` kommende `zielPers`-Parameter `null`
            // (gebrochener Plan), faellt `zielP` auf den PERSZIEL-Wert der PERSOENLICHKEIT
            // dieser EINEN Einheit zurueck (bollwerk->naechster, draufgaenger->speer,
            // duellant->bedrohung, schleicher->hinten, beschuetzer->schild,
            // opportunist->schwach) — nicht bedingungslos auf "naechster". Die einzige echte
            // Ausnahme ist die Persoenlichkeit "bollwerk" (->"naechster", reine Geometrie) —
            // und die degeneriert IDENTISCH auch fuer HEIM, weil `zielOf[p.n]` (die manuelle
            // Uebersteuerung) in der automatisierten Sonde nie gesetzt ist.
            //
            // Die REALE, kleinere Luecke: ohne `schlachtplan()` verliert die GAST-Seite die
            // TEAM-KOORDINIERTE Zuteilung (wer bindet den Zaehesten/"fels", wer flankiert wen,
            // `ord:"mitlinie"`/`"flanke"` nach Team-Analyse statt nach Slot-Vorgabe) und faellt
            // auf INDIVIDUELLE, nicht team-abgestimmte Persoenlichkeits-Zielwahl zurueck —
            // "Team-Plan vs. Einzelverhalten", nicht "Taktik vs. Geometrie". Die HEIM-Seite
            // nutzt ohnehin immer nur die individuelle PERSZIEL-Zielwahl (nie `schlachtplan()`)
            // — der Unterschied ist also nicht "individuell vs. geometrisch", sondern
            // "team-abgestimmt vs. individuell", und zwar NUR auf der GAST-Seite.
            //
            // FIX NUR IN DIESER MESS-SONDE: `chooseTarget`/`PERSZIEL`/`bedrohungVon`/
            // `schlachtplan`/`gegnerVorschau` bleiben byte-identisch unangetastet. Stattdessen
            // fuellt die Sonde `place[]` fuer die SQUAD-Seite VOR dem Spieldurchlauf so, wie es
            // die echte Aufstellung (und bis zur ersten Paarung zufaellig auch diese Sonde)
            // ohnehin tut: die besten `jeSeiteVon(dId)` Namen nach TDM-Eignung (`d.tdm`,
            // dieselbe Groesse, die `gegnerVorschau()` selbst liest), mit dem Slot, den
            // `slotsVon(dId)` nach Eignungs-Rang vergeben wuerde — fuer Mini-DM/Battlefield
            // wirkungslos fuer die EIGENE Aufstellung (deren `place`-Eintrag traegt `d:"tdm"`,
            // nicht `d:dId`, `inDisc(dId)` matcht also nicht — nur `gegnerVorschau()`s
            // hartkodiertes `inDisc("tdm")` sieht sie). Einzige WIRKUNG, die beabsichtigt ist:
            // `schlachtplan()` bekommt wieder eine echte Vorschau und damit wieder eine echte
            // TEAM-Taktik fuer die GAST-Seite, so wie es im echten Spiel (und in Paarung 1
            // dieser Sonde, zufaellig) ohnehin passiert.
            //
            // GEMESSENE WIRKUNG IST NICHT EINDEUTIG GERICHTET (Review 02.10., node
            // scripts/miss-alle-disziplinen.mjs 24 <disz>, isoliert ohne Parallellast): TDM
            // rho je Spiel 0,404->0,324 (Median, Spannweite 0,912->0,861), Mini-DM
            // 0,321->0,365, Battlefield 0,399->0,399 (unveraendert) — derselbe Fix-Mechanismus
            // bewegt die drei Disziplinen NICHT in dieselbe Richtung. Das spricht dafuer, dass
            // der Fix die Kader-Familie-SLOT-Zuteilung (welcher Name welchen Rang/Slot bekommt,
            // s. `topNachTdmEignung`/`slotsFuerPlatz` oben) inzidentell neu durchmischt, nicht
            // fuer eine prinzipiengeleitete Korrektur. Dieser Fix ist deshalb eine Aenderung
            // der MESSGRUNDLAGE mit unklarem Vorzeichen, keine validierte Verbesserung der
            // Rangtreue — volle Zahlen und Einordnung:
            // docs/design/arena-zielwahl-messsonde-02-10.md. Nach dem Spieldurchlauf wird
            // jeder beruehrte `place`-Eintrag auf seinen Stand davor zurueckgesetzt (meist
            // "nicht vorhanden"), damit nichts in die naechste Paarung oder einen spaeteren
            // Probe-Aufruf durchsickert.
            let zielwahlPlatzAlt=null;
            if(ARENA_ART[dId]){
              zielwahlPlatzAlt={};
              const nFuerPlatz=jeSeiteVon(dId);
              const slotsFuerPlatz=slotsVon(dId);
              const topNachTdmEignung=[...SQUAD].sort((a,b)=>(b.d.tdm||0)-(a.d.tdm||0)).slice(0,nFuerPlatz);
              topNachTdmEignung.forEach((p,i)=>{
                zielwahlPlatzAlt[p.n]=place[p.n];
                place[p.n]={d:"tdm",slot:(slotsFuerPlatz[i%Math.max(1,slotsFuerPlatz.length)]||{}).id||null};
              });
            }
            const zielwahlEintrag={label:(v&&v.label)||null, spiele:einSpieldurchlauf()};
            if(zielwahlPlatzAlt){
              for(const name in zielwahlPlatzAlt){
                if(zielwahlPlatzAlt[name]===undefined)delete place[name];
                else place[name]=zielwahlPlatzAlt[name];
              }
            }
            return zielwahlEintrag;
          });
        } else {
          ergebnis=einSpieldurchlauf();
        }
      } finally {
        MUTATOREN=mutatorenVorher;
        M.zurueck(gesichert); zieheFormkarten(20260823); if(art&&o.jeSeite)art.jeSeite=altJeSeite;
        if(art&&o.kursIndex!=null)art.kurse=altKurse;
        if(familie){SQUAD=kaderVorher.SQUAD;OPP=kaderVorher.OPP;neuPersBerechnen();}
        ZIEL_DIAG=null;
        kulisseSondenPin=pinVorher;
      }
      const chassis=istBahn(dId)?"bahn":istBuehne(dId)?"buehne"
        :istFeldspiel(dId)?"feldspiel":"arena";
      return familie
        ? {disziplin:dId, chassis, jeSeite:(art&&art.jeSeite)||null, varianten:ergebnis}
        : {disziplin:dId, chassis, jeSeite:(art&&art.jeSeite)||null, spiele:ergebnis};
    },
    motoren:()=>Object.keys(MOTOREN), matrix:(d)=>PP_MATRIX_JE_DISC[d]||{}, bahnen:()=>Object.keys(BAHN_ART), kader:()=>SQUAD, opp:()=>OPP, slots:(d)=>slotsVon(d||"tdm"), traitAufschlag, mutatoren:()=>MUTATOREN, mess:()=>MESS, nutzwert:()=>Object.keys(SCHEMA).map(id=>({id,name:SKILLS[id].name,...nutzwertStatisch(SKILLS[id])})), einheiten:()=>U.map(u=>({n:u.n,seite:u.side,hp:Math.round(u.hp),max:u.max,
    x:Math.round(u.x),y:Math.round(u.y),ziel:u.tgt?u.tgt.n:null,durch:!!u.durch,zwang:!!u.zwang,
    down:u.down,TMP:u.TMP,ANG:u.ANG,VER:u.VER,LP:u.LP,AUS:u.AUS,eig:u.eig,slot:u.slot,heiler:!!u.heiler,reach:u.reach,st:u.st})), zeit:()=>t, vorbei:()=>done };
  // <hash-aus> ARENA-OVERLAY LEISTUNG (07.12., docs/design/arena-overlays-live-07-12.md). Lesesonde fuer das Blatt „Leistung“ des
  // Arena-HUD (app/foundation/battle-arena/ArenaOverlayBlaetter.tsx): die WERTUNGSTABELLE der laufenden Disziplin (wertungVon(disc),
  // dieselben Spalten wie renderWertungTabelle: Tore/Assists, Treffer, Noten, Schaden/KO, Etappe/Wechsel ...) auf dem bisher
  // GEZEIGTEN Stand, je Zeile als Text. Im sichtbaren Bahn-Pod (Staffel, Takeshi) zusaetzlich je Laeufer der Live-Wert der Buchung
  // (bahnPodErgebnis: Rang- bzw. Burgpunkte), aus dem der Host mit derselben Kurve wie die Buchung die PP rechnet.
  // Reine Anzeige: liest nur, ruft kein rr(), schreibt nichts, haengt nichts an Spieler- oder Laeuferobjekte.
  // Der Block steht zwischen den Marken <hash-aus> ... </hash-aus>: der Vorlauf-Eingabe-Hash (lib/battle/arena-eingabe-hash.ts)
  // laesst ihn aus, ein schon gerechneter Vorlauf bleibt damit gueltig (die Rechenvorschrift aendert sich nicht).
  function hudErlebnisTabelle(){
    try{
      // <hash-aus> Mini-DM hat keine Wertungstabelle im Motor: Zeilen aus dem Endstand (83-01), damit der Endbildschirm die Spieler zeigt.
      if(disc==="mini-dm")return mdffaEndstandGezeigt&&mdffaEndstandZeilen?{namen:"Kämpfer", spalten:[{id:"rolle",kopf:"Rolle",titel:null},{id:"rp",kopf:"Rundenplatz",titel:null},
        {id:"rpkt",kopf:"Rundenpkt.",titel:null},{id:"beitrag",kopf:"Beitrag",titel:null}], zeilen:mdffaEndstandZeilen}:null;
      // </hash-aus>
      const w=wertungVon(disc);
      if(!w||!Array.isArray(w.spalten)||typeof w.zeilen!=="function")return null;
      const zeilen=w.zeilen();
      const live=istBahn(disc)&&bahnPodAnzeigeAktiv()?bahnPodErgebnis(bahnSeitenN()).punkte:null;
      const text=(s,v)=>v==null?null:(s.fmt?String(s.fmt(v)):(typeof v==="number"?String(Math.round(v)):String(v)));
      // ARENA-KERN P3 (13.12.): TDM mit aktivem Stempel bekommt die Spalte "Support" (Teil des Impacts aus Helfen, gezaehlt erst in P6: Zellen null,
      // `immer` = die Spalte steht auch ohne Werte da) und die Erklaerung darunter (`fuss`). Nur in dieser Lesesonde; die Wertungstabelle des Motors bleibt.
      const kampf=disc==="tdm"&&arenaKernAktiv();
      const spalten=w.spalten.map(s=>({id:s.id, kopf:s.kopf, titel:s.titel||null}));
      if(kampf)spalten.push({id:"support", kopf:"Support", titel:"Support: der Teil des Impacts, der aus Helfen kommt (abgefangene Schläge, Heilung, Linie halten, Vorlage).", immer:true});
      const kopf={namen:w.namen||"Spieler", spalten,
        zeilen:zeilen.map(z=>{
          const e={n:z.n, seite:z.side, raus:!!z.raus, zellen:w.spalten.map(s=>{ try{ return text(s,s.wert(z)); }catch(f){ return null; } })};
          if(kampf)e.zellen.push(tdmSupportZelle(z.n,z.side));   // P8b: Heilen und Abfangen im Format respawn, sonst null ("–")
          if(live&&z.u)e.wert=live.get(z.u.id)??0;
          return e;
        })};
      if(kampf)kopf.fuss="Support ist der Teil des Impacts, der aus Helfen kommt: Schaden für einen Mitspieler abgefangen, geheilt, die Linie vor einem Schützling gehalten, einen Gegner für den Mitspieler vorbereitet. Der Helfer zahlt mit Stillstand und Puste: wer deckt oder heilt, schlägt in der Zeit nicht selbst zu.";
      else if(disc==="staffel"&&typeof w.fuss==="string")kopf.fuss=w.fuss;   // 20.12.: Legende der Kuerzel Wechs/Verl/Patz/Weit unter der Tabelle (nur Anzeige)
      return kopf;
    }catch(e){ return null; }
  }
  window.__arena.hudErlebnisTabelle=hudErlebnisTabelle;
  // ARENA-KERN P3 (13.12.): Lesesonde des HUD-Profils "Kampf" (TDM), s. tdmKampfStand() in 82-02. null ausserhalb TDM und ohne Stempel.
  window.__arena.hudKampf=tdmKampfStand;
  // O11 (13.12.): Lesesonde fuer die Detailzeile im Blatt „Leistung“ (app/foundation/battle-arena/ArenaOverlayBlaetter.tsx): die Mutatoren des
  // Spieltags (Mutator = Form, keine Punkte), je Spieler die Aufschluesselung seiner Eignung (Kader-Eignung, Slot, Form, Mutator,
  // Intensitaet: die Teile der alten Einlauf-Vorstellung, jetzt fuer beide Seiten) und beim Basketball die Skillkarte. Die Summe ist `u.eig`, die
  // Zahl, mit der die Einheit tatsaechlich antritt; was die Teile nicht erklaeren (Slot-Fokus, Breite, Hebung), steht als eigene Zeile
  // "Weitere Anpassungen", damit gezeigt = gebucht stimmt. Nur Duelle (Seite 0/1); Vierergruppen liefern nur die Mutatoren.
  // Reine Anzeige: liest nur, ruft kein rr(), haengt nichts an Spieler- oder Laeuferobjekte.
  function hudDetails(){
    try{
      const aus={disc, mutatoren:(MUTATOREN||[]).map(t=>({name:t, neg:MUTATOR_NEG.includes(t)})), spieler:[]};
      const pod=(istBahn(disc)&&bahnPodAnzeigeAktiv())||(disc==="battlefield"&&bfPodAktiv())||disc==="mini-dm";
      if(pod)return aus;
      for(const seite of [0,1]){
        const feld=istBahn(disc)?LAEUFER.filter(u=>u.seite===seite)
          :istBuehne(disc)?TEILNEHMER.filter(u=>u.side===seite)
          :istFeldspiel(disc)?(FSTEAM[seite]||[])
          :U.filter(u=>u.side===seite);
        for(const u of feld){
          const p=(seite===0?SQUAD:OPP).find(x=>x.n===u.n); if(!p||!p.a)continue;
          const basis=(p.d&&p.d[disc]!=null)?p.d[disc]:gewichtet(p.a,BASIS_JE_DISC[disc]||{});
          const teile=[{k:"Eignung im Kader",v:basis,t:"Disziplinwert aus den zwölf Attributen, so wie die App ihn nach Form und Moral (und Verletzung) in die Simulation gibt."}];
          const pl=place[u.n];
          if(pl&&pl.d===disc&&SLOTVON[pl.slot])teile.push({k:"Slot",v:slotAufschlag(p,pl.slot,disc),t:"Passung zum Profil von "+SLOTVON[pl.slot].label+" (Rolle im Slot)."});
          const fe=formEchtVon(u.n,disc), fk=fe?fe.form:0;
          if(fk)teile.push({k:"Form",v:fk,t:fe?"Gespielte Formkarte (Einsatzliste).":"Formkarte des Spieltags."});
          const tr=traitTreffer(p), treffer=[...tr.pos,...tr.neg];
          // Die Intensitaet steht in u.eig, wo die Einsatzliste sie nennt. Der Mutator steht je nach Chassis in u.eig (Eignung inkl.
          // eigMutator) oder wirkt nur ueber die Attribute (Feldspiel: mitMutator); je nachdem Teil der Summe oder reine Info-Zeile.
          if(fe&&INTENSITAET[fe.int]&&INTENSITAET[fe.int].wert)teile.push({k:"Intensität",v:INTENSITAET[fe.int].wert,t:INTENSITAET[fe.int].label});
          const eig=Number.isFinite(u.eig)?u.eig:teile.reduce((a,x)=>a+x.v,0);
          const ohneMut=teile.reduce((a,x)=>a+x.v,0), mitMut=ohneMut+tr.netto;
          const mutText=treffer.map(t=>"+"+t).join(", ")+" · +"+MUTATOR_REGEL.jeTreffer+" auf jedes Attribut je Treffer (Form, kein Score)";
          if(tr.netto){
            if(Math.abs(eig-mitMut)<Math.abs(eig-ohneMut))teile.push({k:"Mutator",v:tr.netto,t:mutText});
            else teile.push({k:"Mutator",v:tr.netto,t:mutText+". Wirkt in der Simulation auf die Attribute, nicht in der Eignungszahl oben.",i:true});
          }
          const summe=teile.filter(x=>!x.i).reduce((a,x)=>a+x.v,0);
          if(Math.abs(eig-summe)>=0.05)teile.splice(teile.findIndex(x=>x.i)<0?teile.length:teile.findIndex(x=>x.i),0,{k:"Weitere Anpassungen",v:eig-summe,t:"Slot-Fokus, Breite und Tageshebung der Simulation."});
          aus.spieler.push({n:u.n, seite, eig, teile, mut:treffer,
            skills:disc==="basketball"&&istFeldspiel(disc)?basketballSkillDaten(u):null});
        }
      }
      return aus;
    }catch(e){ return null; }
  }
  window.__arena.hudDetails=hudDetails;
  // </hash-aus>

  // BOOTSTRAP-AUFRUF (verschoben hierher bei der TDM-Gefecht-Verdrahtung 11.11., urspruenglich
  // direkt nach `zieheFormkarten(20260823)` weit oben im Modul, s. Kommentar dort): `reset()`
  // ruft `build()` synchron fuer die Standarddisziplin ("tdm", `let disc="tdm"` oben) auf, und
  // TDM baut seit dieser PR ueber `tdmGefecht()`/`tdmSchlagwechsel()` -- Funktionen, die ERST
  // HIER, am Modulende, lexikalisch alle initialisiert sind (mdffaZufall/mdffaMisch,
  // bfPodPlatzierungAus, TDM_GEFECHT u.a. sind `let`/`const`, keine gehobenen `function`-
  // Deklarationen). An der alten Stelle waere jeder dieser Bezeichner noch in seiner Temporal-
  // Dead-Zone gewesen -- nachgemessen beim ersten Playwright-Smoke-Test dieser PR
  // ("Cannot access 'TDM_GEFECHT'/'mdffaMisch' before initialization"). Reine Verschiebung,
  // keine inhaltliche Aenderung: `window.__arena` steht jetzt sogar schon VOR diesem Aufruf
  // (vorher erst danach), jeder bestehende Aufrufer wartet ohnehin erst auf dessen Erscheinen.
  renderAll();renderOpp();renderProfile();reset();requestAnimationFrame(loop);
  engineStartFertig=true;

})();
