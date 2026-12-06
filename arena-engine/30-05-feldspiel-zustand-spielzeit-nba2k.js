  let feldspielDisc="basketball";
  const FB=()=>FELDSPIEL_ART[feldspielDisc]||FELDSPIEL_ART.basketball;
  // LIVE-KENNUNG. Eine Disziplin faehrt genau dann den Live-Motor, wenn sie einen
  // `live`-Block in FELDSPIEL_ART hat — nicht mehr, weil ihr Name "basketball" ist.
  // `LIVE()` liefert den Block der GERADE laufenden Disziplin, `liveVon(id)` den einer
  // beliebigen (die Sonde und die Motoren-Registry brauchen das, bevor feldspielDisc
  // gesetzt ist). Beide geben null zurueck, wenn die Disziplin vorab rechnet.
  const LIVE=()=>FB().live||null;
  const liveVon=(id)=>(FELDSPIEL_ART[id]&&FELDSPIEL_ART[id].live)||null;
  // Gesamte Spielzeit einer Live-Disziplin: Perioden mal Periodendauer. Bewusst KEINE
  // zweite, unabhaengig gepflegte Zahl (genau daran ist die Viertel-Umstellung schon
  // einmal gescheitert, s. SPIELDAUER_BASKETBALL-Kommentar unten).
  const spieldauerVon=(id)=>{const L=liveVon(id); return L?L.perioden*L.periodenDauer:null;};
  const istFeldspiel=(d)=>!!FELDSPIEL_ART[d];
  // ===== SPIELZEIT-REGEL (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md) =====
  // Chris 30.11.: „Ein Match dauert 3-5 Minuten, Ziel etwa 4 ... Mach mal 4 statt 6 Minuten, sonst sind die Viertel im Basketball auch
  // super lang und man spult doch vor.“ Vier Disziplinen waren zu lang (Hockey 484 s, Basketball 358 s, Gewichtheben 442 s bei k=6,
  // Spurt-Hatz 804 s). Gekuerzt wird der INHALT, nie ueber einen schnelleren Abspielfaktor (ZEIT_DEHNUNG bleibt je Disziplin wie sie ist):
  //   hockey       Drittel zu `hockeyDauer` Sim-s (drei Drittel bleiben): 40 statt 80 (01.12., docs/design/hockey-kuerzer-01-12.md, k=6 245 s). Allein
  //                gekuerzt fiel rho je Spiel auf 0,715 (Verlaesslichkeit 0,73 statt 0,86); das Paket `hk` hebt die Validitaet, nur im Feldspiel der
  //                Regel "rollen" (Torwart-alt, Rollen-alt und der Shootout spielen unveraendert, auch mit 80-s-Dritteln):
  //                  schaerfe/mitte/unten/oben/nur  ZWEIKAMPF-SCHAERFE: ABSCHLUSS, SCHUSS_FERN, TEAMGEIST, ABWEHR, AUFBAU und (seit 05.12.) TECHNIK
  //                                werden um 55 mal 2,5 gespreizt, Grenzen 1..115; Zweikampf, Passweg und Abschluss entscheiden sich im kurzen Spiel
  //                                deutlicher nach dem Abstand der Teilwerte (Matrix unveraendert). Nicht geschaerft: LAUFTEMPO/AUSDAUER (Figurentempo,
  //                                Puste) und ZWEITCHANCE/SCHUSS_NAH/PARADE -- alle Teilwerte geschaerft trieb health/awareness auf Pp 71 (gemessen).
  //                  rezept        (05.12.) drei Zeilen der geschaerften Teilwerte anders gemischt, nur innerhalb der Hockey-Matrix: AUFBAU (weniger
  //                                spirit/speed, dazu awareness/dexterity/determination), SCHUSS_FERN (speed -> awareness/dexterity), ABSCHLUSS (ein
  //                                Teil spirit -> dexterity). Die Schaerfe hob speed und spirit ueber die Matrix, dexterity/determination/will lagen bei 0.
  //                  wert          Spielerwert: Tore 1/4 und xG 3/4 (wie im Shootout), erwartete Vorlagen x1,5, Schussvolumen 0,2 statt 0,3.
  //                  twEig         (05.12.) STETIGE TORWART-BASIS: B + s x (Eignung - ref) je Feldspielerzahl, die Gerade Feldspieler-Wert gegen
  //                                Eignung (s = Feldspieler-Steigung minus der Steigung, die der Torwart ueber seine Paraden schon hat). Vorher eine
  //                                Konstante je Feldgroesse (twBasisJe): wer ins Tor rueckte (Rundlauf: bester PARADE-Wert), sprang auf diesen festen
  //                                Wert -- ein Schwellensprung, der health/awareness ueber die Matrix zog (PARADE-Gewinn 0,9 statt 0,15).
  //                                `twGueteEig`: der Eignungs-Nebenweg der Torwart-Guete liest dieselbe gespielte Eignung.
  //                                `twWahlGuete`: ohne gesetzten Torwart-Slot waehlt der Rundlauf nach der Torwart-Guete (PARADE und Eignung, die Groesse,
  //                                mit der er haelt) statt nach dem rohen PARADE-Teilwert -- sonst rueckte ein Spieler mit hohem PARADE und niedriger
  //                                Eignung ins Tor und sprang dort ueber seinen Feldwert (gemessen: health +7, awareness +5,5 ueber der Matrix).
  //   basketball   Viertel zu `basketballDauer` Sim-s statt 90 (vier Viertel bleiben).
  //   gewichtheben `hebenVersuche` Versuche je Uebung und Heber statt 3 (Hantel-Duell; die Schicht bleibt unberuehrt). Bei zwei Versuchen
  //                sind es Eroeffnung und Entscheidungsversuch: derselbe Gewichtsweg in EINEM Sprung; der Entscheidungsversuch hat den
  //                Gewichtsweg des alten dritten Versuchs und dessen Duellreaktion, aber die Erfolgsquote des alten zweiten (`hebenFinalStufe` 1;
  //                mit Stufe 2 fiel rho je Spiel auf 0,775, mit Stufe 1 bleibt es bei 0,887).
  //   hatz         `hatzZwischenwellen` Zwischenwellen: die erste scheidet alle bis auf vier aus (statt je zwei), danach die Finalwelle
  //                `hatzW.endtempo` (06.12., docs/design/spurt-mischung-pp-06-12.md): Hauptwert der Zwischenwelle zu 55 % Endtempo statt reinem Antritt (Pp Hatz 25,6 -> 7,9).
  //                der Vier; Wellendauer und Neuordnung kuerzer.
  //   alt          wie bis zum 30.11. (bit-gleich, Fingerabdruck `SPIELZEIT-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht je Saison im Spielstand (`seasonState.spielzeitRegel`, lib/resolve/spielzeit-regel.ts) und reist im
  // Kader-Umschlag als `formatByDisciplineId.spielzeit` ("alt" | "kurz") zu Host, Chromium-Runner und Node-Motor. Ohne Umschlag "kurz".
  // Messhebel `window.__arena.spielzeit("alt"|"kurz"|{...}|null)`.
  const SPIELZEIT_KONSTANTE=Object.freeze({
    alt:Object.freeze({regel:"alt", hockeySchussuhr:8, hebenFinalStufe:2, hockeyDauer:80, basketballDauer:90, hebenVersuche:3, hatzZwischenwellen:0, hatzWellenDauer:12, hatzNeuordnung:3}),
    kurz:Object.freeze({regel:"kurz", hatzW:Object.freeze({haupt:0.42, technik:0.12, wendig:0.04, wucht:0.08, robust:0.02, stehen:0.24, endtempo:0.55}), hockeySchussuhr:8, hebenFinalStufe:1, hockeyDauer:40, basketballDauer:60, hebenVersuche:2, hatzZwischenwellen:1, hatzWellenDauer:11, hatzNeuordnung:2.5,
      hk:Object.freeze({schaerfe:2.5, mitte:55, knie:0, unten:1, oben:115, ohne:Object.freeze(["LAUFTEMPO","AUSDAUER"]),
        nur:Object.freeze(["ABSCHLUSS","SCHUSS_FERN","TEAMGEIST","ABWEHR","AUFBAU","TECHNIK"]),
        rezept:Object.freeze({
          AUFBAU:Object.freeze({spirit:15, stamina:24, speed:10, health:12, awareness:15, dexterity:14, determination:10}),
          SCHUSS_FERN:Object.freeze({power:52, speed:10, awareness:28, dexterity:10}),
          ABSCHLUSS:Object.freeze({power:74, spirit:16, dexterity:10})}),
        wert:Object.freeze({punkte:0.75, xg:2.25, xa:1.5, fw:0.2, reb:0.2}), twBasisJe:Object.freeze({2:18, 3:14, 5:7.5}),
        twEig:Object.freeze({ref:64, je:Object.freeze({2:Object.freeze([16.39,0.280]), 3:Object.freeze([11.70,0.232]), 4:Object.freeze([9.71,0.161]), 5:Object.freeze([8.79,0.101])})}),
        twGueteEig:true, twWahlGuete:true})})
  });
  let SPIELZEIT_EXPLIZIT=null;
  function spielzeitRegel(){
    if(SPIELZEIT_EXPLIZIT)return SPIELZEIT_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.spielzeit;
    return f==="alt"?SPIELZEIT_KONSTANTE.alt:SPIELZEIT_KONSTANTE.kurz;
  }
  const hebenVersucheAnzahl=()=>spielzeitRegel().hebenVersuche;
  // Setzt die Periodendauer der beiden Feldspiele auf die Regel dieses Spiels (einmal je bauFeldspiel()).
  function spielzeitFeldAnwenden(){
    const R=spielzeitRegel();
    if(FELDSPIEL_ART.hockey&&FELDSPIEL_ART.hockey.live){ FELDSPIEL_ART.hockey.live.periodenDauer=R.hockeyDauer; FELDSPIEL_ART.hockey.live.schussuhr=R.hockeySchussuhr; }
    if(FELDSPIEL_ART.basketball&&FELDSPIEL_ART.basketball.live)FELDSPIEL_ART.basketball.live.periodenDauer=R.basketballDauer;
  }

  let FSTEAM=[[],[]], fsZuege=[], fsZeiger=0, fsAkt=0, fsAktMax=1, fsT=0, fsPunkte=[0,0];
  // LINESCORE (Broadcast-Paket A, Punkt 4, 06.10.): reiner Anzeige-Merker, EIN Eintrag je
  // Periode/Drittel -- {periode, a, b}, a/b = die PUNKTE DIESER EINEN PERIODE je Seite
  // (DELTA gegen den vorigen Eintrag, nicht der kumulierte Spielstand) -- nur so ergibt die
  // Summe der Spalten am Ende den Endstand, genau wie bei jeder echten Linescore (NBA/NHL/
  // NFL zeigen auch Periodenpunkte, keine laufende Summe je Spalte). Gefuellt aus zwei
  // Stellen: starteViertelpause() (s. dort) fuer jede VOR dem Spielende abgeschlossene
  // Periode -- dieselbe Funktion fuer alle drei Feldspiel-Chassis (Football/Hockey/
  // Basketball), EIN Fuellpfad fuer alle drei -- und stepFeldspielLive()s Schlusssirenen-
  // Zweig fuer die LETZTE Periode (die nie durch starteViertelpause() laeuft, weil
  // naechsterAngriff()s Viertelgrenzen-Pruefung ausdruecklich NUR vor der letzten Periode
  // greift, s. dortiger Kommentar). `fsPeriodenVorPunkte` haelt den fsPunkte-Stand beim
  // vorigen Eintrag fest, damit jeder neue Eintrag nur das Delta seit dort traegt. Nur
  // Anzeige: `renderLinescore()` liest `fsPeriodenStand` fuer die "Q1 | Q2 | ... |
  // Gesamt"-Zeile, sonst niemand -- kein Einfluss auf fsPunkte/fsZuege/die Wertung. Im
  // stillen Messmodus (`stumm`, s. dort) bleiben beide ungefuellt, exakt wie HIGHLIGHTS/die
  // anderen reinen Broadcast-Merker -- die Abnahme-Sonden lesen sie nie.
  let fsPeriodenStand=[], fsPeriodenVorPunkte=[0,0];
  // ENDSTAND-OVERLAY-WAECHTER FUERS FELDSPIEL (Broadcast-Audit Runde 2, Punkt 4, 30.09.):
  // dasselbe Einmal-Melden-Muster wie `buehneEndeGemeldet`/`bahnEndeGemeldet` weiter unten
  // in dieser Datei -- s. Kommentar bei deren Reset in bauFeldspiel()/updateHudFeldspiel().
  let fsEndeGemeldet=false;
  // NUR FOOTBALL — SPIEL-WEITER KORRIDOR-MITSCHNITT (Rezept-Feinkalibrierung, s.
  // docs/design/football-rezept-kalibrierung.md und scripts/miss-football-korridor.mjs).
  // Weder Yards/Completions/Sacks NOCH Field-Goals lassen sich vollstaendig aus den
  // ohnehin generischen Feldspieler-Zaehlern (passYards/verluste/bloecke/steals/rebounds)
  // zurueckrechnen — "Passversuch" existiert als Ereignis gar nicht (ein "incomplete"
  // erhoeht heute KEINEN Zaehler), und ein Field Goal hat keinen echten Spieler, der es
  // tragen koennte (Football-Plan D: kein Kicker-Slot). Ein zweites, rein additives
  // Mitschnitt-Objekt statt neuer Spieler-Felder fuer Werte ohne Spielerbezug — bei jedem
  // bauFeldspiel() zurueckgesetzt, ausserhalb von Football nie gelesen.
  let fsFbLog=null;
  let fsAktuell=null, fsBall={sichtbar:false,x:0,y:0};
  // Nur waehrend eines Basketball-Spiels gesetzt (initBasketballLive) — Ballzustand und
  // Team-Timer der Live-Engine, gebuendelt statt einzelner Globals, damit sichern()/
  // zurueck() (MOTOREN.basketball) sie mit einer Zeile mitnehmen koennen.
  let fsLive=null;
  // Wandzeit-Zeitstempel (performance.now()), bis wann das Viertelpause-Overlay sichtbar
  // bleibt — s. starteViertelpause()/updateHudFeldspiel() fuer die Herleitung: bewusst
  // ENTKOPPELT von fsLive.viertelpause.dauer (der Rangtreue-kritischen Simulationspause),
  // sonst wuerde ein laenger sichtbares Overlay dieselbe Zufallskette verschieben.
  let vpSichtbarBis=0;
  // PAUSE-FIX (30.11.): Anzeige-Timer, die in Wandzeit ablaufen (Callout-Banner, HUD-Einblender), halten mit dem Spiel an --
  // sonst verschwand ein Banner waehrend der Leertasten-Pause von selbst. ptSet/ptClear ersetzen setTimeout/clearTimeout fuer genau diese
  // Timer; loop() ruft ptPause(true/false) beim Wechsel von running. Reine Anzeige, ohne rr() und ohne Wertung.
  const ptListe=new Set();
  const ptJetzt=()=>(typeof performance!=="undefined"?performance.now():Date.now());
  function ptScharf(rec){ rec.start=ptJetzt(); rec.id=setTimeout(()=>{ ptListe.delete(rec); rec.id=0; rec.fn(); },rec.rest); }
  function ptSet(fn,ms){ const rec={fn,rest:ms,start:0,id:0}; ptListe.add(rec); ptScharf(rec); return rec; }
  function ptClear(rec){ if(!rec)return; clearTimeout(rec.id); ptListe.delete(rec); }
  function ptPause(an){
    const jetzt=ptJetzt();
    for(const rec of ptListe){
      if(an&&rec.id){ clearTimeout(rec.id); rec.id=0; rec.rest=Math.max(0,rec.rest-(jetzt-rec.start)); }
      else if(!an&&!rec.id)ptScharf(rec);
    }
    for(const id of ["hudEinblender","bbugcallout"]){ const e=document.getElementById(id); if(e&&e.style)e.style.animationPlayState=an?"paused":""; }
  }
  let anzeigeLief=false;
  // PAUSE-FIX (30.11.): steht die Spielpausen-Tafel (Viertel/Drittel/Halbzeit) noch auf dem Schirm, haelt loop() die Anzeige-Zeit an.
  function spielpauseHaelt(){
    if(sondenAktiv||done||vpSichtbarBis<=jetztMs())return false;
    const vp=document.getElementById("viertelpause");
    return !!(vp&&!vp.hidden);
  }
  // SCHIEDSRICHTER (Chris' Auftrag, 29.08.: "wir brauchen einen schiedsrichter der fouls
  // pfeifen kann"). Bewusst NICHT in FSTEAM: er ist kein Spieler, hat keine Sub-Skills,
  // keinen Slot, keine Deckung und darf in keiner der Spieler-Schleifen (zuordneDeckung,
  // bewegeSpielerLive, Rebound-Kandidaten, Separation) auftauchen — ein eigenes, kleines
  // Objekt mit x/y/Ziel und einem eigenen Pfiff-Timer ist deshalb billiger und sicherer
  // als ein 13. Eintrag in einem der beiden Teams.
  //
  // ZEITBASIS BEWUSST dt STATT fsT: die Standphase haelt die Spieluhr an (s.
  // stepBasketballLive), fsT steht waehrend des Pfiffs also still — ein `pfiffBis`-
  // Zeitstempel gegen fsT waere genau dann eingefroren, wenn die Geste laufen soll.
  let fsSchiri=null;
  // Debug-Anzeige der rollenbasierten Ziel-Position VOR der Separation (s.
  // bewegeSpielerLive), nur ueber window.__arena.debugZiele(true) einschaltbar — im
  // normalen Spiel unsichtbar, dient nur der Spacing-Abnahme/Feinjustage.
  let FS_DEBUG_ZIELE=false;

  // GEWICHTETE ZUFALLSAUSWAHL STATT "IMMER DER BESTE". Frueher waehlte die Simulation
  // fuer Verteidigung/Rebound reduce()-artig IMMER den staerksten Spieler des Teams —
  // damit haengte sich der ganze gegnerische Erfolg an eine einzige Person. Jetzt ist
  // die Chance proportional zum eigenen Wert. Modulweit statt lokal in bauFeldspiel,
  // damit die Live-Basketball-Engine (stepBasketballLive) dieselbe Funktion nutzt statt
  // eine zweite Kopie zu pflegen.
  const gewichtetesLos=(spieler,rolle)=>{
    const summe=spieler.reduce((s,x)=>s+Math.max(1,x[rolle]),0);
    let r=rr()*summe;
    for(const x of spieler){ r-=Math.max(1,x[rolle]); if(r<=0)return x; }
    return spieler[spieler.length-1];
  };

  // ===================================================================================
  // EINGRIFF (a) DES NBA2K-MODELLS (docs/design/battle-mode-nba2k-modell-plan.md §3a).
  //
  // Im Basketball-Live-Pfad standen bis hierher DREI verschiedene Lotterie-Formen
  // nebeneinander: quadratisch mit Nullpunkt 20 (spielmacherLos, Rebound-Zweikampf),
  // linear ohne Nullpunkt (Spielzug-Kandidat, Screener) und die rollenbasierte
  // gewichtetesLos() oben. Die lineare Form ist der Kern von Chris' Beschwerde: bei
  // ABSCHLUSS 70 gegen 36 sind das 66:34 Ereignisanteil — praktisch ein Muenzwurf
  // zwischen einem klaren Star und einem Mitlaeufer.
  //
  // EINE Form, EINE Steilheits-Konstante. Nullpunkt 20 ist NICHT neu, sondern der bereits
  // in spielmacherLos/Rebound eingefuehrte und dort begruendete Wert ("bei realistischen
  // Werten 83 gegen 54 sind das 26 % gegen 17 %, also fast Reihum") — er wird hier nur
  // von zwei Aufrufstellen auf alle vier gezogen.
  //
  // WIRKUNG an echten Werten dieses Kaders (ABSCHLUSS King Arlen 70, Gram 36):
  //   linear    70 : 36                   = 66 : 34
  //   kappa 2   50^2 : 16^2               = 91 :  9
  //   kappa 3   50^3 : 16^3               = 97 :  3
  //
  // gewichtetesLos() SELBST bleibt bewusst unangetastet: seine Aufrufstellen (Zeilen im
  // Vorab-Durchlauf von bauFeldspiel) laufen fuer Basketball nie (die Funktion springt
  // vorher in initBasketballLive). Zum Zeitpunkt dieses Eingriffs (25.08.) haette eine
  // Aenderung ausschliesslich Football/Hockey/Tennis verschoben — das gilt nicht mehr:
  // Hockey ist am 02.09. auf die eigene Live-Engine umgezogen, Football am 03.09.,
  // Tennis auf die Buehne (s. :4750). Der Vorab-Durchlauf faehrt seitdem fuer KEINE
  // Disziplin mehr (Fable-Befund E2, s. Kommentar bei der Vorab-Schleife weiter unten) —
  // eine Aenderung an gewichtetesLos() selbst bewegt heute nichts in Produktion.
  const LOS_NULLPUNKT=20;
  const LOS_KAPPA=3;   // GESETZT, gegen kappa 2 durchgemessen (s. Bericht/PR-Tabelle)
  const losGewicht=(wert,kappa)=>Math.pow(Math.max(1,wert-LOS_NULLPUNKT),
    kappa===undefined?LOS_KAPPA:kappa);
  // EINGRIFF (c), s. offensterMitspieler. Getrennte Konstanten, weil die Pass-Lotterie
  // eine Auswahl-KASKADE ist und nicht ein einzelnes Ereignis vergibt (Begruendung dort).
  const USAGE_KAPPA=2;        // GESETZT
  const USAGE_ABWEHR_K=0.010; // GESETZT
  const ABWEHR_MITTEL=41.7;   // GEMESSEN (40 Spiele, mittlere ABWEHR aller Spieler)
  const USAGE_TEILER_MIN=0.6, USAGE_TEILER_MAX=1.6;
  // EINGRIFF (e), s. Rebound-Zweikampf in stepBasketballLive. KALIBRIERT, nicht gesetzt:
  // der Startwert 2,85 (= 74/26) wurde gegen den gemessenen Offensiv-Rebound-Anteil
  // eingestellt, Zielkorridor 24-28 % (NBA-Ligamittel ~26 %). Durchgemessen, 6v6:
  //   2,85 -> 31,7 %   4,5 -> 23,8 %   6,0 -> 20,4 %   4,0 -> 25,2 %  (gewaehlt)
  // Der Startwert reichte nicht, weil die Zahl der Kandidaten je Seite schwankt — ein
  // reines Gewichtsverhaeltnis 74:26 uebersetzt sich nicht eins zu eins in die Quote.
  const REB_BOXOUT=4.0;

  // BASKETBALL-LIVE-ENGINE — Konstanten. Alle PLATZHALTER, wie ueberall in diesem
  // Entwurf; nachzuziehen, sobald das Spielgefuehl gegengemessen ist (docs/
  // ARENA_INTERAKTION_KONZEPT.md).
  // STANDPHASE FREIWURF — alle vier PLATZHALTER, in SPIELZEIT-Sekunden (die Uhr steht
  // waehrend der Phase still, s. stepBasketballLive; ZEIT_DEHNUNG.basketball streckt sie
  // fuer den Zuschauer wie jede andere Sekunde auch, aktuell Faktor 1, s. die
  // ZEIT_DEHNUNG-Tabelle weiter unten). Summe fuer zwei Freiwuerfe: 1,6 +
  // 2x(0,9+0,5+0,7) = 5,8s Simulationszeit.
  const FW_FORMATION=1.6;           // Aufstellen an der Linie/an der Zone, bevor der erste Ball fliegt
  const FW_ANLAUF=0.9;              // Ritual am Ball, bevor der Schuetze abdrueckt
  const FW_FLUG=0.5;                // Ballflug zum Ring (Muster wie flug.dauer bei einem Feldwurf)
  const FW_NACH=0.7;                // Nachklang, bevor der naechste Freiwurf beginnt bzw. die Phase endet
  // Opus-Review-Fund (30.08.): NICHT "echte Sekunden" — bewegeSchiri()/pfiffT zaehlen in
  // `dt`, und `dt` kommt im interaktiven Spiel bereits durch zeitFaktor() geteilt (Faktor 2
  // fuer Basketball, s. ZEIT_DEHNUNG) beim Aufrufer an. Die Geste haelt also 1,8 Simulations-
  // sekunden, was bei laufendem Spiel ~3,6 echten Sekunden entspricht.
  const PFIFF_DAUER=1.8;            // Simulationssekunden, s. Kommentar oben
  const SCHIRI_TEMPO=300;           // px/s, mit denen der Schiedsrichter laeuft

