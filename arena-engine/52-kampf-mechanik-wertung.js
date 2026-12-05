  // ===================================================================================
  // TDM-RESPAWN (Chris, 26.09., Format-Klarstellung zum Opus-Konzeptreview): "TDM hat kein
  // Kill-Limit, es wird bis zum Ende von z.B. 6 Minuten gespielt, wer am Ende am meisten
  // gescored hat, hat gewonnen." Ein Zeitlimit ohne Kill-Limit ergibt nur Sinn, wenn
  // Gefallene zurueckkommen — sonst waere ein Team nach vollstaendiger Ausloeschung
  // vorzeitig fertig, was Chris nicht sagt, und "am Ende am meisten gescored" waere
  // identisch mit "hat ueberlebt", nie etwas anderes. Vorher war TDM (wie Mini-DM und
  // Battlefield) reine Einmal-Eliminierung ohne Respawn (s. Konzeptreview Abschnitt 1.1:
  // "Alle drei Disziplinen sind heute einmalige Eliminierung ohne Respawn") UND ohne
  // Kill-Limit — die alte "TDM"-Zieldefinition war also schon vorher kein Kill-Limit-Modus
  // (das hatte nur das Konzeptreview als MOEGLICHEN P3-Vorschlag genannt, nie umgesetzt),
  // sondern schlicht ein Duell ohne Wiedereinstieg. Die Korrektur betrifft deshalb allein
  // das Fehlen von Respawn.
  //
  // NUR TDM. Mini-DM bleibt Ein-Leben-FFA (Chris, 26.09.: "beim Mini-DM hat jeder Spieler
  // nur ein Leben" — das war bereits der Ist-Zustand, hier nur bestaetigt, nicht veraendert)
  // und Battlefield bleibt in dieser PR unangetastet (eigener, groesserer Umbau noetig, s.
  // PR-Beschreibung und Konzeptreview Abschnitt 5, P3 — die "Tickets + zweiter Punkt"-Frage
  // ist Chris' offene Frage 2 aus Abschnitt 6, noch nicht von ihm beantwortet).
  //
  // KURZE WARTEZEIT AM EIGENEN AUFSTELLUNGSPLATZ (`u.hx/u.hy`, von homeFor() beim Bau
  // vergeben), volle Lebenspunkte, kurze Spawn-Unverwundbarkeit (dieselbe `invuln`-Pruefung,
  // die nahschlag()/schrittPfeile() ohnehin schon respektieren) gegen sofortiges
  // Spawn-Camping. 5 Sekunden bei einem Zeitlimit von 95 Sekunden erlaubt mehrere
  // Respawn-Zyklen je Kaempfer, ohne den Kampf leerzuraeumen.
  const TDM_RESPAWN_SEK=5, TDM_SPAWN_SCHUTZ_SEK=1.5;

  // DER "TRADE" ALS BENANNTES EREIGNIS (T-4, Fable-Ideen Arena/I-Spy 30.09., Klasse A: reine
  // Anzeige, liest nur Daten, die schalteAus() ohnehin schon hat -- kein neuer Einfluss auf
  // Zielwahl/Timing/Schaden). Faellt ein Kaempfer, und raecht ein Kamerad ihn innerhalb von
  // KAMPF_TRADE_FENSTER_SEK, indem er dessen Angreifer ausschaltet, ist das ein "Trade"
  // (KAST-Statistik, Counter-Strike). `letzteAusschaltungen` ist ein kleines Anzeige-
  // Gedaechtnis der juengsten KOs (Angreifer, Opfername, Opferseite, Zeitpunkt) -- es
  // schreibt nichts in U/stepSim/rr() zurueck, nur in den Ticker/die HIGHLIGHTS-Buchung
  // (s. schalteAus() unten). Bei reset() geleert (s. dort), damit ein neues Spiel nicht die
  // KOs des letzten zum Trade erklaert.
  const KAMPF_TRADE_FENSTER_SEK=5;
  let letzteAusschaltungen=[];

  function reviveUnit(u){
    u.down=false; u.downBis=null;
    u.hp=u.max;
    u.x=u.hx; u.y=u.hy;
    u.schild=0; u.schildT=0; u.schildVon=null;
    u.stun=0; u.wurzel=0; u.invuln=TDM_SPAWN_SCHUTZ_SEK;
    u.retreat=0; u.rtCd=0; u.tgt=null; u.lastHit=null; u.anteile=null;
    u.cd=0; u.lunge=0; u.dodge=0; u.leineHielt=false; u.bindAn=null; u.leer=0;
    u.mp=u.mpMax; u.sp=u.spMax;
    // CAST-RESET (Review-Fund #22 zu PR #1028): ohne dies behaelt eine respawnte Einheit
    // einen alten Zauber "im Gedaechtnis" — Ziel kann tot/ausser Reichweite sein, castLeft
    // falsch. Dieselben Felder wie bei der Frischerzeugung (s. baueEinheit oben).
    u.cast=null; u.castLeft=0; u.castZiel=null; u.castZiele=null;
    feedRoutine(u.side,u.n+" ist zurück im Kampf.");
  }

  // GEMEINSAME AUSSCHALTUNG fuer nahschlag() und den Pfeiltreffer in schrittPfeile() —
  // vorher stand dieselbe Zeile (down setzen, tode/ko zaehlen, verteileKo, Feed-Meldung)
  // zweimal im Code. Jetzt entscheidet eine Stelle, ob jemand fuer immer faellt
  // (Mini-DM/Battlefield, unveraendertes Verhalten) oder in TDM respawnt.
  //
  // "GROSS" IST NICHT MEHR JEDE AUSSCHALTUNG (Opus-Ingame-Review, 27.09.): mit dem
  // TDM-Respawn (26.09., s. TDM_RESPAWN_SEK oben) faellt derselbe Kaempfer mehrfach in
  // einem Spiel — gemessen 46 grosse Callouts in einem Spiel, weit ueber dem eigenen
  // Zielband von 4-10 je Spiel (docs/design/broadcast-praesentation-runde-2-22-09.md
  // Abschnitt 9, Frage 1). Etwa die Haelfte davon waren "X faellt"-Meldungen, jede
  // einzelne davon big. Der Ticker-Text bleibt fuer JEDE Ausschaltung wie bisher stehen
  // (nichts geht an Information verloren) — nur der grosse Banner/die HIGHLIGHTS-Liste
  // bekommt jetzt eine echte Auswahl, angelehnt an das, was eine Kampf-Uebertragung
  // tatsaechlich ausruft: der erste Blutzoll des Spiels, eine Ausschaltung, die die
  // Fuehrung wechselt (Ausschaltungszahl der eigenen Seite gegen die des Gegners —
  // dasselbe Feld, das auch kampfSieger() fuer TDM/Mini-DM vergleicht), eine schnelle
  // Mehrfachausschaltung derselben Person, ODER — nur ausserhalb TDM, wo eine volle
  // Ausloeschung sofort das Spiel beendet (s. stepSim,
  // `(disc!=="tdm"&&lebendeSeiten.size<=1)||t>95`) — die spielentscheidende letzte
  // Ausschaltung. Bei TDM respawnt die volle Ausloeschung einer Seite dagegen einfach
  // weiter und ist damit ein Routine-Moment, kein Finale. Reine Anzeige-Auswahl:
  // schalteAus() selbst (wer faellt, wann er respawnt, tode/ko-Zaehlung, verteileKo)
  // ist unveraendert, es aendert sich nur das dritte Argument von feed().
  const KAMPF_MEHRFACHKILL_FENSTER_SEK=8;
  let ersteAusschaltungVergeben=false;
  const seitenScore=(side)=>U.filter(u=>u.side===side).reduce((s,u)=>s+u.st.ko,0);

  // SPIELWEITER GROSS-COOLDOWN (Opus-Ingame-Review, Nachbesserung 27.09.): der obige
  // Uebergangstest in grosserTreffer() UND die vier Kriterien hier in schalteAus() sind
  // beide fuer sich sauber -- das eigentliche Problem ist TDMs Respawn (s. TDM_RESPAWN_SEK
  // oben): JEDES neue Leben eines Kaempfers kann die 15%-Schwelle erneut genau einmal
  // reissen und einen weiteren Fuehrungswechsel/Mehrfachkill ausloesen. Bei einem 12-Spieler-
  // Match mit vielen Respawn-Zyklen in ~95s Spielzeit summierte sich das GEMESSEN (s.
  // scripts/zaehle-tdm-highlights.mjs, ueber HIGHLIGHTS[]/#ehighlights statt den auf 140
  // Zeilen gedeckelten #feed-DOM-Schnappschuss, der das vorher verschleiert hat) auf rund 40
  // echte Highlights pro Spiel -- weit ueber dem Zielband 4-10
  // (docs/design/broadcast-praesentation-runde-2-22-09.md). Pro-Ziel-Drosselung allein (die
  // Uebergangslogik oben) loest das nicht, weil das Problem NICHT ein einzelnes Ziel ist,
  // das mehrfach gemeldet wird, sondern viele VERSCHIEDENE Kaempfer, die nacheinander
  // dieselbe Schwelle reissen.
  //
  // Deshalb ein zweiter, SPIELWEITER (nicht pro Ziel/pro Kaempfer) Mindestabstand zwischen
  // zwei grossen Highlights: laeuft eines an, muss die naechste Sekundenmarke mindestens
  // KAMPF_GROSS_COOLDOWN_SEK spaeter liegen, sonst faellt "big" fuer dieses eine Ereignis
  // weg -- der Ticker-TEXT bleibt in jedem Fall stehen (s. feed()), nur Banner/HIGHLIGHTS-
  // Eintrag entfallen. ZWEI Ereignistypen sind PRIORITAET und laufen am Cooldown vorbei,
  // weil sie sich selbst von Natur aus nur ein einziges Mal pro Spiel ereignen koennen
  // (kein Wiederholungsrisiko, also kein Grund, sie zu drosseln): der erste Blutzoll
  // (ersteAusschaltung) und die spielentscheidende letzte Ausschaltung (entscheidend, nur
  // ausserhalb TDM). Beide setzen den Cooldown trotzdem neu, damit nicht sofort danach noch
  // ein zweites Ereignis durchrutscht. 12s bei einer 95s-Spielzeit ergibt rechnerisch
  // hoechstens 8-9 Fenster, plus die beiden Prioritaets-Ausnahmen -- innerhalb des
  // Zielbands, ueber mehrere Saaten nachgemessen (s. PR-Beschreibung).
  const KAMPF_GROSS_COOLDOWN_SEK=12;
  let letzterGrosserT=-Infinity;
  function kampfGrossDrosseln(big,prioritaet){
    if(!big)return false;
    if(!prioritaet && (t-letzterGrosserT)<KAMPF_GROSS_COOLDOWN_SEK)return false;
    letzterGrosserT=t;
    return true;
  }

  // BUEHNE/BAHN-DROSSEL, VERALLGEMEINERT AUS kampfGrossDrosseln (F1-Broadcast-Audit Runde 2
  // 30.09., Abschnitt 3.4/Prioritaet-1-Punkt-7 "Banner-Dosis fuer alle Chassis"): der Kampf
  // hatte mit kampfGrossDrosseln() bereits einen spielweiten Mindestabstand zwischen grossen
  // Bannern (haelt TDM bei ~7 Bannern/Spiel, laut Audit "vernuenftig dosiert") -- Buehne
  // (Gauntlet/Duell/Schach/Fechten/Tennis) und Bahn hatten dagegen KEINE gemeinsame Drossel,
  // nur vereinzelte Ereignis-eigene Bedingungen (buehneAuftrittBig() etc., die unangetastet
  // bleiben). Exakt dieselbe Bauart wie kampfGrossDrosseln (Cooldown + Prioritaets-Bypass fuer
  // echte Wendepunkte, die NIE unterdrueckt werden sollen) -- nur an der jeweils richtigen
  // "echten" (Zuschau-)Uhr gemessen: buehneT laeuft laut feed()s anzeigeT-Formel bereits
  // unskaliert in Zuschauzeit, rennT braucht dort wie t bei Kampf ein zusaetzliches
  // `*zeitFaktor()`. istBuehne(disc)/istBahn(disc) schliessen sich gegenseitig aus (nur eine
  // Disziplinkategorie laeuft je Spiel), ein gemeinsamer Merker genuegt deshalb fuer beide.
  // Reine Anzeige-Buchhaltung (Klasse A*, wie im Auftrag vorgesehen): kein rr()-Aufruf, keine
  // Beruehrung von wert()/rezept/TEILNEHMER/LAEUFER -- HIGHLIGHTS/#bbugcallout sind die
  // einzigen Empfaenger von `big`, dieselbe Garantie wie bei kampfGrossDrosseln.
  const BUEHNE_BAHN_GROSS_COOLDOWN_SEK=12;
  let letzterBuehneBahnGrossT=-Infinity;
  function buehneBahnGrossDrosseln(big,prioritaet){
    if(!big)return false;
    const jetzt=istBuehne(disc)?buehneT:istBahn(disc)?rennT*zeitFaktor():0;
    if(!prioritaet && (jetzt-letzterBuehneBahnGrossT)<BUEHNE_BAHN_GROSS_COOLDOWN_SEK)return false;
    letzterBuehneBahnGrossT=jetzt;
    return true;
  }

  // FECHTEN-SAMMELBANNER FUER DAS PERIODENENDE (Audit-Punkt 7, Abschnitt 3.4: "zum
  // Periodenende feuern bis zu sechs Banner im selben Tick (eins je Bahn) — nur das letzte
  // ist ueberhaupt sichtbar"). URSACHE (bauBuehne()s REIHENFOLGE-Warteschlange, "Durchgang 1
  // fuer alle, dann Durchgang 2"): alle 12 Teilnehmer (art.jeSeite Bahnen x 2 Seiten) legen
  // ihre Runde `ri` HINTEREINANDER vor, bevor Runde `ri+1` beginnt -- am Rundenindex, der eine
  // Periode abschliesst, feuert deshalb JEDE der bis zu sechs Bahnen ihr eigenes
  // "Periode beendet"-Banner innerhalb weniger, dicht aufeinanderfolgender Enthuellungen --
  // callout() ERSETZT den sichtbaren Banner-Text sofort (s. dort), die ersten fuenf sind also
  // gesehen praktisch nie, nur der Ticker haelt sie fest.
  //
  // LOESUNG: statt sofort zu feed()en, sammelt ein Puffer alle Periodenende-Ereignisse dieser
  // EINEN Periode, und ein einziges, zusammenfassendes feed(...,true) ersetzt die einzelnen
  // Aufrufe. GEZAEHLT, NICHT GESTOPPT: `art.jeSeite` (die feste Bahnenzahl, die bauBuehne()
  // fuer Fechten anlegt) sagt genau, wie viele Bahnen JEDE Periode abschliessen MUESSEN --
  // sobald der Puffer diese Zahl erreicht, ist die Periode fuer alle Bahnen fertig und wird
  // SOFORT geleert, ganz ohne auf eine Pause im Enthuellungstempo zu warten. Ein erster
  // Entwurf wartete stattdessen auf eine kurze ECHTE Pause zwischen zwei Ankuenften (Timer,
  // erneut gestartet bei jedem neuen Eintrag) -- gemessen (Audit-Punkt-7-PR, Dichte-Sonde)
  // war das nicht robust: bei einem einzelnen langsamen Testlauf lagen die Ankuenfte aller
  // sechs Bahnen 3-6 echte Sekunden statt der ueblichen ~1 s auseinander (Browser/System
  // gerade langsamer als sonst), das feste Pausenfenster lief dabei ab, BEVOR die naechste
  // Bahn ankam, und alle sechs feuerten wieder einzeln. Die Bahnenzahl selbst haengt dagegen
  // an gar keiner Uhr, ob echt oder simuliert -- deshalb der Wechsel.
  // ZWEI ECHTE (DOM-)TIMER BLEIBEN ALS SICHERHEITSNETZ, nicht als Haupt-Mechanismus: ein
  // "Ruhe"-Timer (neu gestartet bei jedem Eintrag) und ein "Maximal"-Timer (nur beim ersten
  // Eintrag gestartet) fangen den Sonderfall ab, dass aus irgendeinem Grund NIE alle
  // `jeSeite` Bahnen in diesem Fenster ankommen (z.B. eine kuenftige Rezeptaenderung mit
  // ungleicher Bahnenzahl) -- ohne sie bliebe ein unvollstaendiger Puffer sonst fuer immer
  // stumm liegen. Reine Anzeige-Buchhaltung: TEILNEHMER/u.summe/wert()/rr() bleiben
  // unberuehrt, nur WANN/WIE der bereits vorher berechnete Text als EIN Banner erscheint,
  // aendert sich.
  //
  // NIE IM STUMMEN MESSPFAD (miss-alle-disziplinen.mjs/disziplinProbe()): feed() selbst bricht
  // dort ohnehin sofort ab (s. `if(stumm)return;`), ein waehrend eines stummen Laufs
  // gestarteter echter setTimeout koennte aber NACH dem Lauf -- in einem spaeteren, echten
  // Spiel derselben Seite -- verspaetet feuern. Der stumme Pfad ruft feed() deshalb weiterhin
  // direkt und einzeln auf, exakt wie vor dieser PR (bit-identisches Verhalten fuer die
  // Rangtreue-/Pp-Messung).
  // F-F4 -- PERIODEN-PAUSE ALS BILD (Fable-Ideen Buehne-Duell 30.09.,
  // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt 3 "F-F4", Paket 1 "Regie & Bild",
  // Klasse A). Chris' reale Minute-Pause (Fechter an der Bande, Zwischenstand) hatte bisher
  // nur die neutrale "Periode X beendet — A gegen B: Treffer 4:2"-Zeile -- der Auftrag will
  // genau EINEN zusaetzlichen Satz, der den Zwischenstand als Erzaehlung liest ("Fuehrt 4:2 —
  // sucht in Periode 2 den Doppeltreffer" / "Liegt zurueck — muss angreifen"), nicht als
  // zweite Zahlenzeile. Liest AUSSCHLIESSLICH die bereits geloggten `treffer`-Staende beider
  // Seiten (dasselbe Feld, das die Zeile davor ohnehin zeigt) -- kein neues Feld, kein rr(),
  // `u.summe`/`u.verlauf`/`wert()` unberuehrt. `rundenN` kommt mit, um zu wissen, ob die
  // naechste Periode schon die letzte (der Anker) ist -- dort passt "muss angreifen" (die
  // letzte Chance) besser als "sucht den Doppeltreffer" (noch Zeit fuer einen Ausgleich).
  function fechtPeriodenSatz(seite0,seite1,periode,rundenN){
    const t0=seite0.treffer, t1=seite1.treffer||0;
    // Gesamtzahl Perioden aus rundenN abgeleitet (proPeriode=rundenN/3, s. "PERIODE BEENDET"-
    // Kommentar oben), NICHT hartcodiert auf 3 -- falls rundenN sich je aendert, bleibt der
    // Anker-Fall korrekt erkannt.
    const naechste=periode+1, letztePeriode=naechste>=(rundenN/3);
    if(t0===t1)return " "+seite0.n.split(" ")[0]+" und "+seite1.n.split(" ")[0]+" stehen vor Periode "+naechste+" ausgeglichen.";
    const fuehrt=t0>t1?seite0:seite1, zurueck=t0>t1?seite1:seite0;
    return letztePeriode
      ? " "+zurueck.n.split(" ")[0]+" liegt zurück — muss in der letzten Periode angreifen."
      : " "+fuehrt.n.split(" ")[0]+" führt — sucht in Periode "+naechste+" den Doppeltreffer.";
  }
  const FECHT_PERIODEN_RUHE_MS=6000, FECHT_PERIODEN_MAX_MS=20000;
  let fechtPeriodenBuendel=[], fechtPeriodenQuietT=null, fechtPeriodenMaxT=null;
  function fechtPeriodenAnstossen(eintrag,erwarteteBahnen){
    fechtPeriodenBuendel.push(eintrag);
    if(erwarteteBahnen && fechtPeriodenBuendel.length>=erwarteteBahnen){
      fechtPeriodenFlush();
      return;
    }
    if(fechtPeriodenQuietT)ptClear(fechtPeriodenQuietT);
    fechtPeriodenQuietT=ptSet(fechtPeriodenFlush,FECHT_PERIODEN_RUHE_MS);
    if(!fechtPeriodenMaxT)fechtPeriodenMaxT=ptSet(fechtPeriodenFlush,FECHT_PERIODEN_MAX_MS);
  }
  function fechtPeriodenFlush(){
    if(fechtPeriodenQuietT){ptClear(fechtPeriodenQuietT);fechtPeriodenQuietT=null;}
    if(fechtPeriodenMaxT){ptClear(fechtPeriodenMaxT);fechtPeriodenMaxT=null;}
    const buendel=fechtPeriodenBuendel; fechtPeriodenBuendel=[];
    if(!buendel.length)return;
    if(buendel.length===1){
      // GENAU EIN Bahn-Abschluss in diesem Fenster: derselbe Text wie am direkten Aufrufort
      // oben (kein "Vorteil" mehr bei Fechten, s. duellWorte()-Kommentar dort), nur um einen
      // kurzen Sammel-Zeitversatz verzoegert.
      const x=buendel[0];
      feed(0,"Periode "+x.periode+" beendet — "+x.seite0.n+" gegen "+x.seite1.n+
        ": Treffer "+x.seite0.treffer+":"+(x.seite1.treffer||0)+"."
        +fechtPeriodenSatz(x.seite0,x.seite1,x.periode,x.rundenN),true,undefined,"zwischenstand");
    } else {
      // MEHRERE Bahnen im selben Fenster: EIN Sammelbanner statt N verlorener Einzelbanner
      // (Audit-Beispiel: "Periodenende: 3 Bahnen entschieden"), mit einer kurzen
      // Ergebniszeile je Bahn statt der vollen Vorteils-/Zug-Details.
      const gleichePeriode=buendel.every(x=>x.periode===buendel[0].periode);
      const kurz=buendel.map(x=>x.seite0.n.split(" ")[0]+" "+x.seite0.treffer+":"+(x.seite1.treffer||0)
        +" "+x.seite1.n.split(" ")[0]).join(", ");
      // F-F4 IM SAMMELBANNER: bei Fechten kommen alle sechs Bahnen praktisch IMMER im selben
      // Fenster an (REIHENFOLGE-Warteschlange laesst Runde ri aller Bahnen vor Runde ri+1
      // enthuellen, s. Kopfkommentar des Sammelbanners oben) -- der Einzelbahn-Zweig
      // (buendel.length===1) oben greift deshalb in der Praxis selten. Damit F-F4s Satz
      // trotzdem sichtbar wird, bekommt die Bahn mit dem GROESSTEN Trefferabstand (die
      // dramatischste dieser Periode) ihren eigenen Satz angehaengt -- nur bei gleicher
      // Periodennummer ueber das ganze Buendel (sonst waere "Periode N" mehrdeutig).
      let satz="";
      if(gleichePeriode){
        let auffaelligste=buendel[0],abstand=-1;
        for(const x of buendel){
          const d=Math.abs(x.seite0.treffer-(x.seite1.treffer||0));
          if(d>abstand){abstand=d;auffaelligste=x;}
        }
        satz=fechtPeriodenSatz(auffaelligste.seite0,auffaelligste.seite1,auffaelligste.periode,auffaelligste.rundenN);
      }
      feed(0,(gleichePeriode?"Periode "+buendel[0].periode+" beendet":"Periodenende")
        +" — "+buendel.length+" Bahnen entschieden: "+kurz+"."+satz,true,undefined,"zwischenstand");
    }
  }

  // SZENE-DES-SPIELS-PRIORITAET (K5 Stufe 1, Broadcast-Optik-Recherche 27.09., Abschnitt 3):
  // die Recherche gibt "Clutch > Dreifach-K.o. > Lifesaver > Wende > Doppel-K.o. > First
  // Blood" vor. Clutch und Lifesaver brauchen beide eine neue Sim-Zustandsverfolgung (wer
  // stand VOR dem entscheidenden Treffer in Unterzahl; ein Heilschlag, der ein Ziel unter
  // 20% Leben rettet) -- Klasse S, nicht Teil dieser Runde (s. PR-Beschreibung). Doppel-/
  // Dreifach-K.o. fallen technisch beide auf dasselbe `mehrfachkill`-Flag (schalteAus() zaehlt
  // nicht, WIEVIELE es waren, nur DASS der Angreifer innerhalb des Fensters schon einmal traf)
  // -- eine Praezisierung waere Mehraufwand ohne neuen Erkenntniswert fuer eine Textzeile.
  // Von den VIER tatsaechlich gemessenen Momentarten bleibt die Reihenfolge der Recherche
  // erhalten (Mehrfachkill vor Wende vor First Blood); "entscheidend" (die spielbeendende
  // letzte Ausschaltung ausserhalb TDM) steht an erster Stelle, weil sie das Spiel selbst
  // entscheidet -- dramatischer als jede Momentart, die die Recherche kennt, aber in ihrer
  // Tabelle fehlt, weil TDMs Respawn sie dort unmoeglich macht.
  const KAMPF_KIND_PRIORITAET=["entscheidend","mehrfachkill","fuehrungswechsel","ersteAusschaltung"];
  const kampfKoKind=(entscheidend,mehrfachkill,fuehrungswechsel,ersteAusschaltung)=>
    entscheidend?"entscheidend":mehrfachkill?"mehrfachkill":fuehrungswechsel?"fuehrungswechsel"
      :ersteAusschaltung?"ersteAusschaltung":null;
  // AUSWAHL SELBST (K5 Stufe 1): HIGHLIGHTS liegt bereits in Entstehungsreihenfolge vor
  // (feed() haengt nur an, s. dort) -- "bei Gleichstand der fruehere" (Recherche, Abschnitt
  // 3/K5) ist damit automatisch erfuellt: find() liefert je Prioritaetsstufe den ersten
  // (also fruehesten) Treffer. Reiner Leser von HIGHLIGHTS/kind, kein rr(), kein neuer
  // Zustand -- wird nur im Endstand aufgerufen (renderEndstand(), s.u.), nie im stummen Pfad.
  // NUR IM KAMPF (C3, 01.10.): seit dem Highlight-Titel-Paket tragen auch Bahn/Buehne/
  // Feldspiel ein `kind`, darunter dasselbe Wort "fuehrungswechsel". Ohne diese Schranke
  // haette die Kampf-Prioritaet dort ploetzlich den FRUEHESTEN Fuehrungswechsel zur Szene
  // gemacht statt -- wie bisher -- den letzten Wendepunkt (waehleSzeneDesSpielsGenerisch()).
  function waehleSzeneDesSpiels(){
    if(!istKampf(disc))return null;
    for(const kind of KAMPF_KIND_PRIORITAET){
      const treffer=HIGHLIGHTS.find(h=>h.kind===kind);
      if(treffer)return treffer;
    }
    return null;
  }

  function schalteAus(tg,von){
    const scoreVonVorher=seitenScore(von.side), scoreTgVorher=seitenScore(tg.side);
    tg.st.tode++; von.st.ko++; verteileKo(tg,von);
    tg.down=true;

    const ersteAusschaltung=!ersteAusschaltungVergeben;
    ersteAusschaltungVergeben=true;

    // War die eigene Seite vor diesem Treffer im Rueckstand oder gleichauf, und fuehrt sie
    // jetzt (oder zieht gleich)? Ein bereits fuehrendes Team, das den Vorsprung nur
    // ausbaut, ist kein Wechsel und bleibt klein.
    const fuehrungswechsel=scoreVonVorher<=scoreTgVorher && scoreVonVorher+1>scoreTgVorher;

    // Derselbe Angreifer hat innerhalb des Fensters schon einmal ausgeschaltet.
    const letzterKoT=von._letzterKoT;
    von._letzterKoT=t;
    const mehrfachkill=letzterKoT!=null && (t-letzterKoT)<=KAMPF_MEHRFACHKILL_FENSTER_SEK;

    const entscheidend=disc!=="tdm" && live(tg.side).length===0;

    // DROSSELUNG: ersteAusschaltung/entscheidend sind Prioritaet (je hoechstens einmal pro
    // Spiel moeglich, s. kampfGrossDrosseln oben), fuehrungswechsel/mehrfachkill nicht --
    // die koennen bei knappem Punktestand oder haeufigen Respawns beliebig oft auftreten.
    const big=kampfGrossDrosseln(ersteAusschaltung||fuehrungswechsel||mehrfachkill||entscheidend,
      ersteAusschaltung||entscheidend);
    // KIND (K5, Broadcast-Optik-Recherche 27.09., Abschnitt 3/K5 Stufe 1 "Szene des
    // Spiels"): welche der vier hier gemessenen Momentarten dieses EINE Ereignis traegt,
    // nach genau der Prioritaet, die die Recherche fuer die Szenen-Auswahl vorgibt (Clutch/
    // Lifesaver fehlen -- beide brauchen neue Sim-Zustandsverfolgung, Klasse S, nicht Teil
    // dieser Runde). Reines Anzeige-Etikett fuer HIGHLIGHTS/waehleSzeneDesSpiels() unten --
    // `big` selbst (ob ueberhaupt ein Banner/Highlight entsteht) bleibt unveraendert von
    // kampfGrossDrosseln() bestimmt.
    //
    // FIRST BLOOD ZUERST, WENN SONST NICHTS BESONDERES IST (C3, 01.10.): die erste
    // Ausschaltung des Spiels ist per Definition IMMER auch ein Fuehrungswechsel (0:0 ->
    // 1:0), kampfKoKind() reiht "fuehrungswechsel" aber vor "ersteAusschaltung" -- das
    // Etikett "First Blood" konnte deshalb nie entstehen (Sichtpruefung 01.10.: der erste
    // TDM-Callout hiess "FÜHRUNGSWECHSEL"). Mit dem Highlight-Titel ist das Etikett jetzt
    // sichtbar, also gewinnt First Blood ueber den trivialen 0:0-Fuehrungswechsel;
    // entscheidend/mehrfachkill (beim ersten Treffer praktisch nie) behalten Vorrang.
    // Wirkt nur auf Anzeige-Etikett und Szene-Auswahl, `big` bleibt unberuehrt.
    const kind=(ersteAusschaltung&&!entscheidend&&!mehrfachkill)?"ersteAusschaltung"
      :kampfKoKind(entscheidend,mehrfachkill,fuehrungswechsel,ersteAusschaltung);

    // TRADE (T-4, s. KAMPF_TRADE_FENSTER_SEK/letzteAusschaltungen oben): hat `tg` (wer
    // jetzt faellt) innerhalb des Fensters selbst schon jemanden ausgeschaltet, und ist
    // `von` (der jetzige Angreifer) ein Kamerad dieses frueheren Opfers, dann raecht `von`
    // ihn gerade -- ein "Trade" (KAST-Statistik, Counter-Strike). Reine Ticker-/Highlight-
    // Meldung ueber den bestehenden Cooldown (kampfGrossDrosseln) -- kein Einfluss auf
    // Schaden/Ziel/Timing. Nur TDM (s. Kommentar an KAMPF_TRADE_FENSTER_SEK): erst der
    // Respawn macht aus der Vergeltung ein Ereignis mit Folgen.
    if(disc==="tdm"){
      const geraecht=letzteAusschaltungen.find(e=>e.angreifer===tg && von.side===e.opferSeite
        && (t-e.t)<=KAMPF_TRADE_FENSTER_SEK);
      if(geraecht){
        feed(von.side,von.n+" vergilt "+geraecht.opferName,
          kampfGrossDrosseln(true,false),undefined,"trade",undefined,von.n,"ereignis");
      }
      letzteAusschaltungen.push({angreifer:von,opferName:tg.n,opferSeite:tg.side,t});
      // Nur das Fenster behalten -- das Array bleibt so klein wie die KOs der letzten
      // KAMPF_TRADE_FENSTER_SEK Sekunden, nie der ganzen Spielhistorie.
      letzteAusschaltungen=letzteAusschaltungen.filter(e=>(t-e.t)<=KAMPF_TRADE_FENSTER_SEK);
    }

    if(disc==="tdm"){
      tg.downBis=t+TDM_RESPAWN_SEK;
      // ARENA-ZEIT-FIX (27.09., main): der Respawn-TIMER bleibt `TDM_RESPAWN_SEK` in
      // Simulationssekunden (downBis/reviveUnit oben, unveraendert) — nur die ANGEZEIGTE
      // Zahl im Feed-Text war bislang derselbe rohe Wert. Bei ZEIT_DEHNUNG.tdm=1,88 erlebt
      // der Zuschauer die 5 Sim-Sekunden als rund 9 echte Sekunden (dieselbe Skalierung wie
      // die Kopfzeilen-Uhr/der Ticker-Zeitstempel, s. updateHud()/feed()), die Textzahl
      // stand also glatt daneben.
      //
      // HIGHLIGHT-DROSSELUNG (dieser PR): `big` ist hier nicht mehr immer `true`, sondern
      // das Ergebnis von kampfGrossDrosseln() oben (Prioritaets-Bypass fuer erste/
      // spielentscheidende Ausschaltung, sonst spielweiter 12s-Mindestabstand). Orthogonal
      // zur Zeitskalierung: eine aendert die angezeigte Sekundenzahl, die andere ob es ein
      // Banner gibt.
      const respawnAnzeige=Math.round(TDM_RESPAWN_SEK*zeitFaktor());
      // AKTEUR = von.n (Punkt 11, s. feed()-Kommentar oben): schalteAus(tg,von) kennt hier
      // schon beide Seiten des Treffers -- vorher landete in HIGHLIGHTS/der "Szene des
      // Spiels" nur tg.n (das OPFER), obwohl die Momentart (Mehrfachausschaltung/First
      // Blood/spielentscheidend) die Leistung des ANGREIFERS auszeichnet (Audit-Beispiel:
      // "Mehrfachausschaltung — Rhyx'Tal fällt" nannte den Getroffenen, nie den Treffer-
      // geber). Der Ticker-Text selbst bleibt unangetastet.
      feed(tg.side,tg.n+" fällt — zurück in "+respawnAnzeige+" s.",big,waehleCaption(CAPTION_KO,tg.n),kind,undefined,von.n,"ereignis");
    } else {
      feed(tg.side,tg.n+" ist ausgeschieden.",big,waehleCaption(CAPTION_KO,tg.n),kind,undefined,von.n,"ereignis");
    }
    // TON (Fable-Brainstorm 14.11., Punkt 2): s. TON_KATALOG-Kommentar bei "tdm:{" oben --
    // jede K.o.-Meldung bekommt ihren Ton, unabhaengig von `big` (eine Ausschaltung ist von
    // Natur aus selten genug). Reine Praesentation, kein rr()-Aufruf.
    sfx(disc,"ausschaltung");
  }

  // GROSSER TREFFER STATT "HAT UEBERHAUPT EIN LABEL" (Opus-Ingame-Review, 27.09.): vorher war
  // JEDER benannte Skill automatisch big, egal wie viel Schaden er machte — "Krolach —
  // Trennschlag auf Greenkraut · 4" fuer vier Punkte war die eine Haelfte der gemessenen 46
  // Callouts eines Spiels (die andere Haelfte war schalteAus() oben). GEMESSEN (Playwright,
  // s. PR-Beschreibung): eine reine Prozentschwelle auf den Schaden allein reicht nicht — die
  // Kampf-HP-Pools liegen bei 230-420, Einzelschlaege ueblicherweise bei 15-50, das ist so gut
  // wie nie ein Viertel des Lebens. Der erste Versuch (`d>=0.25*max` oder `hp<=0.2*max` als
  // reiner ZUSTAND) fing stattdessen etwas anderes ein: sobald ein Ziel einmal unter die
  // Schwelle faellt, blieb JEDER weitere Chiphit auf es big, solange es nicht faellt oder
  // geheilt wird — Fokusfeuer auf ein bereits angeschlagenes Ziel machte so aus einem
  // einzigen Fast-Tod ein rundes Dutzend Callouts (19-23 statt der urspruenglich 4-10 im
  // Zielband). Jetzt zaehlt nur der TREFFER, DER DIE SCHWELLE REISST — vorher drueber, jetzt
  // drunter, aber noch nicht der Fall selbst (das meldet schalteAus() separat, mit seinen
  // eigenen Kriterien) — dasselbe Uebergangs-Muster wie buehneWurdeFuehrend() oben. Der
  // Burst-Zweig bleibt als Netz fuer echte Ausreisser (ein Schlag reisst ein Drittel des
  // Lebens weg). Reiner Anzeige-Schwellwert — skillSchaden()/treffer()/d selbst bleiben
  // unveraendert.
  function grosserTreffer(hpVorher,hpNachher,d,max,crit){
    if(crit)return true;
    if(d>=0.35*max)return true;
    const schwelle=0.15*max;
    return hpVorher>schwelle && hpNachher>0 && hpNachher<=schwelle;
  }

  // EIN NAHKAMPFSCHLAG. Ausweichen, Kritisch, Schaden, Rueckstoss, Ticker — einmal
  // geschrieben, damit der Grundangriff und Paladin Slash nicht auseinanderlaufen.
  function nahschlag(u,tg,sk,mult,knock,label,sd){
    if(tg.invuln>0){schwebe({x:tg.x,y:tg.y-26,txt:"unverwundbar",life:.8});return;}
    // PARADE. Ein Nahkampfschlag geht nicht daneben — er wird abgewehrt. Das ist eine
    // Leistung des VERTEIDIGERS: sein Tempo gegen die Praezision des Angreifers. Bei
    // gleichen Werten sind es 20 %, gedeckelt auf 5 bis 40 %.
    // KEIN PARIER-WURF MEHR. Im Vorbild trifft ein Nahkampfschlag in Reichweite immer;
    // ausweichen oder parieren kann nur, wer einen Skill dafuer hat — und den hat bei uns
    // noch niemand. Vorher wurden bis zu 40 % aller Schlaege verschluckt, und zwar
    // ausgerechnet gegen langsame Kaempfer wie Baumkopf: die Formel war
    // 0,20 + (Tempo des Ziels - Praezision)/300, also traf er umso schlechter, je
    // schneller sein Gegner war. Praezision entscheidet jetzt nur noch ueber den
    // kritischen Treffer.
    tg.lastHit=u;
    const crit=false;   // Krits kommen kuenftig aus dem Skill, nicht aus einem Spielerwert.
    const roh=skillSchaden(u,sk,mult)*(crit?1.5:1);
    const hpVorher=tg.hp;
    const d=treffer(u,tg,roh,sd);
    stossen(tg,u.x,u.y,knock);
    schwebe({x:tg.x,y:tg.y-26,txt:"−"+d,life:.95,crit});
    // KOMBINIERT (Merge #1093/#1095), REGRESSION BEHOBEN (TDM-Broadcast-Paket, 07.10.,
    // docs/design/tdm-broadcast-paket-plan-07-10.md Abschnitt 2): kind="grosserTreffer" stand
    // hier BEDINGUNGSLOS, auch wenn `big` false war. feed() stuft aber jede Zeile MIT kind
    // automatisch als "ereignis" ein, egal welche stufe uebergeben wird (s. Kopfkommentar von
    // feed()) -- "routine" griff dadurch nie, und jeder gewoehnliche Treffer ohne Banner landete
    // im sichtbaren Ticker (TDM 349 Zeilen/min statt der von Punkt 8 vorgesehenen <=30, Battlefield
    // 144). kind nur noch, wenn die Zeile wirklich ein Banner ist -- derselbe Fund und dieselbe
    // Loesung wie beim Tennis-Ticker-Fix (T-N1, 04.10.).
    const gross=kampfGrossDrosseln(grosserTreffer(hpVorher,tg.hp,d,tg.max,crit),false);
    // TON (Fable-Brainstorm 14.11., Punkt 2): nur auf `gross` -- bei mehreren Kaempfern mit
    // hoher Schlagfrequenz waere ein Ton auf JEDEN Treffer ein Dauerrauschen, kein Ereignis
    // (s. TON_KATALOG-Kommentar bei "tdm:{" oben). `gross` ist hier schon fertig berechnet,
    // kein zweiter kampfGrossDrosseln()-Verbrauch.
    if(gross)sfx(disc,"treffer");
    feed(u.side,u.n+(label?" — "+label+" auf ":(crit?" trifft kritisch ":" trifft "))+tg.n+" · "+d,
      gross,undefined,
      gross?"grosserTreffer":undefined,undefined,undefined,"routine");
    if(tg.hp===0&&!tg.down)schalteAus(tg,u);
  }

  // EINE UHR FUER ALLE.
  //
  // Vorher liefen zwei: der Grundangriff schlug alle 1/(0,5+TMP/120) Sekunden, die Skills
  // aber in den Sekunden aus Eslabong — Shoot alle 0,35 s. Damit schoss Buttercup fast
  // dreimal so oft wie Baumkopf zuschlug, und zwar NICHT wegen ihrer Attribute, sondern
  // weil eine Zahl aus einem fremden Spiel danebenstand. Genau da ist die Kette
  // Marktwert -> Attribute -> Wirkung gerissen: Baumkopf geht mit Einsatzwert 81 rein,
  // Buttercup mit 57, und trotzdem lag sie bei 244 % und er bei 47 %.
  //
  // Jetzt hat JEDER Angriff dieselbe Grunduhr aus dem Tempo. Ein Skill sagt nur noch, wie
  // viele Schlaege er dieser Uhr wert ist: der Grundschuss 1,0, der schwere Hammerschlag
  // 1,8 (dafuer +15-75 % Schaden). Seltene Faehigkeiten (Barrage, Dash, Segen) behalten
  // ihre echten Abklingzeiten in Sekunden — die sind Ereignisse, nicht der Takt.
  // ===================================================================================
  // WIE AUS ATTRIBUTEN WIRKUNG WIRD — nach dem Vorbild, nicht nach Gefuehl.
  //
  // Das Vorbild rechnet nachweislich so (aus den Spielerkarten abgelesen und geprueft):
  //
  //   "DMG: 35 (base 14)" bei "Attack +175 %"  ->  Schaden = Basisschaden des Skills mal
  //   dem Angriffswert. ATK 275 geteilt durch die Klassen-Basismitte 100 sind exakt jene
  //   +175 %. Dasselbe Verhaeltnis stimmt bei Milagros (308 -> +208 %), Erika (194 ->
  //   +94 %) und Osurac (195 -> +95 %): immer Basismitte 100.
  //
  //   "DEF 265 -> Dmg reduct. 35 %"  ->  DEF/(DEF+495). Passt auf alle fuenf Karten
  //   (155 -> 24 %, 197 -> 28 %, 247 -> 33 %, 350 -> 41 %). Das ist dieselbe Kurvenform,
  //   die wir mit VER/(VER+100) schon fahren.
  //
  //   "SPD 185 -> MS +28 %, CD -13 %"  ->  Tempo gibt Laufgeschwindigkeit UND eine
  //   prozentuale Verkuerzung der Abklingzeit. Die Abklingzeit selbst gehoert dem SKILL.
  //
  // Das letzte Stueck ist die Korrektur an mir selbst: ich hatte alle Angriffe auf eine
  // gemeinsame Tempo-Uhr gelegt, weil 0,35 s neben 1,33 s unfair aussah. Richtig ist, dass
  // JEDER auf Skill-Abklingzeiten laeuft. Und dann kippt das Bild: Shoot (0,35 s) ist
  // LANGSAMER als Slash (0,3 s). Buttercups Vorteil ist nicht die Frequenz, sondern ihr
  // Basisschaden 20 gegen 12 — bezahlt mit Papierruestung. Das ist eine Balance, die man
  // verstehen und kontern kann.
  //
  // Verkuerzung der Abklingzeit durch Tempo: gedeckelt und mit abnehmendem Ertrag, damit
  // die Spitze der Skala selten bleibt. Bei TMP 30 sind es 6 %, bei 99 knapp 14 % — die
  // Groessenordnung, die auch das Vorbild zeigt (0 bis 16 %).
  // Schwebeschrift: in der Serie faellt sie weg, sonst waechst sie ins Unendliche.
  let stumm=false;
  const floats=[];
  // Sichtpruefung Basketball-Defense (28.11.): ein leiser Hinweis ("HILFE!", `_hilfe`) weicht, sobald fuer denselben Spieler ein
  // Ereignis-Text kommt (STEAL!/BLOCK!/OFFENSIVFOUL!), und erscheint nicht ueber einem laufenden -- sonst lagen beide uebereinander.
  const schwebe=(o)=>{ if(stumm)return;
    if(o&&o._spieler!=null){
      if(o._hilfe&&floats.some(f=>f._spieler===o._spieler&&f.life>0.3))return;
      for(let i=floats.length-1;i>=0;i--)if(floats[i]._hilfe&&floats[i]._spieler===o._spieler)floats.splice(i,1);
    }
    floats.push(o); };
  // Der blosse Nahkampf ohne Kit: ein Arm, kein Abstand. Er wird vom Koerper aus gemessen,
  // liegt damit effektiv bei 62 px — zwischen dem schnellen Schlag des Fighters (66) und
  // dem der Matriarch (71), also genau da, wo ein Platzhalter hingehoert.
  const RANGE=20;
  // Nachfuellraten je Kit, unveraendert aus den Klassenkarten des Vorbilds.
  const REGEN={
    fighter:{mp:5,sp:25},matriarch:{mp:5,sp:15},archer:{mp:5,sp:20},neutral:{mp:5,sp:15}
  };
  const regenAls=(skills)=>{const r=regenVon(skills);return{mpReg:r.mp,spReg:r.sp};};
  const regenVon=(skills)=>{
    const k=skills||[];
    if(k.includes("fslash"))return REGEN.fighter;
    if(k.includes("slash"))return REGEN.matriarch;
    if(k.includes("shoot"))return REGEN.archer;
    return REGEN.neutral;
  };
  // TEMPO BESCHLEUNIGT DEN ANGRIFF WIEDER — Chris' bewusste Umkehr, 04.09., woertlich:
  // "mach die schlagfrequenz vom tempo abhaengig".
  //
  // Bis heute stand hier cdKuerzung=(u)=>0, mit der Begruendung: die Klassenkarten des
  // Vorbilds zeigen an JEDEM Skill eine feste Abklingzeit (Magic Heal 1s CD, Holy Light
  // 11s CD, Medium Dash 4s CD), keine haengt am Tempo des Traegers — und weil die
  // Abklingzeit im Nenner steht, multipliziert sich jede Tempo-Kuerzung direkt auf den
  // Schaden je Sekunde, waehrend die TDM-Matrix Tempo mit Gewicht NULL bepreist. Diese
  // Begruendung GALT BIS HEUTE. Chris hat sie mit der Anweisung oben ausdruecklich
  // aufgehoben — das ist keine offene Frage mehr, sondern eine getroffene Entscheidung,
  // die hier dokumentiert und nicht wiederholt in Frage gestellt wird.
  //
  // Was bleibt: die Matrix-Warnung von oben ist weiterhin wahr und unveraendert scharf.
  // Ein schnellerer Kaempfer bekommt durch diese Aenderung wieder mehr Gelegenheiten,
  // ohne dass die TDM-Eignungsformel dafuer bezahlt. Ob das die Rangtreue hebt (mehr
  // Ereignisse haengen jetzt an einem Attribut) oder sie verzerrt (die Mechanik belohnt
  // etwas, das die Matrix nicht bepreist, und driftet von ihr weg), ist gemessen, nicht
  // angenommen — s. docs/design/arena-tempo-schlagfrequenz.md.
  //
  // Formel: unveraendert die Kurve aus Commit 9290fbf4 (git log -S "cdKuerzung"), die
  // schon vor der Abschaltung hier stand und im Kommentar oben (Zeile ~12460, nie
  // geloescht) weiter die richtige Groessenordnung nannte.
  const cdKuerzung=(u)=>0.30*u.TMP/(u.TMP+120);
  const abkling=(u,sk_cd,fat)=>sk_cd*(1-cdKuerzung(u))/Math.max(.5,fat);
  // Der schwere Schlag kostet zusaetzlich seine Haltezeit — die steht am Skill.
  const abklingSchwer=(u,sk,fat)=>abkling(u,sk.cd+sk.halten,fat);
  // Schaden: Basisschaden des Skills mal Angriffswert. Bei ANG 100 traegt der Skill seinen
  // vollen Basiswert, darunter entsprechend weniger — genau die Prozentlogik des Vorbilds.
  // PROZENTE STATT ANTEILE — genau die Bauart des Vorbilds.
  //
  // Dort steht "ATK 275, Attack +175 %", und 275 geteilt durch die Klassen-Basismitte 100
  // ergibt exakt diese +175 %. Wer auf der Basismitte steht, macht also genau den
  // Basisschaden des Skills; darueber mehr, darunter weniger.
  //
  // Unsere Basismitte ist 50 — die Mitte der Attributskala. Ein Spieler mit Angriff 50
  // macht damit 100 % des Kit-Basisschadens, Angriff 75 sind +50 %, Angriff 25 sind -50 %.
  // Dieselben Verhaeltnisse wie vorher (ANG/100 mal doppelte Lebenspunkte), aber jetzt
  // steht ueberall eine Zahl, die man vorlesen kann.
  const BASISMITTE=50;
  const angFaktor=(ang)=>ang/BASISMITTE;
  // Leben je Punkt LP. Stand auf 12 — geraten, von mir. Die Klassenkarten sagen etwas
  // anderes: ueber alle 35 Archetypen laufen die Lebensspannen von 81 bis 390, und der
  // groesste Tank ueberhaupt (Bullbreaker) endet bei 390. Unsere Arena gab Rustrow 1188,
  // also das Dreifache des staerksten Wertes, den das Vorbild kennt. Deshalb ziehen sich
  // die Kaempfe auch so: bei dreifachem Leben braucht jeder Kampf die dreifache Zeit.
  // Mit 4 landet Rustrow (LP 99) bei 396 und damit genau am oberen Rand der Karten.
  const LEBEN_JE_LP=4;
  // Die drei Umrechnungen, die auch in der Anzeige stehen:
  const angProzent=(ang)=>Math.round((angFaktor(ang)-1)*100);
  const minderung=(ver)=>Math.round(ver/(ver+100)*100);
  const tempoProzent=(tmp)=>Math.round(((40+tmp*1.4)/(40+BASISMITTE*1.4)-1)*100);

  const skillSchaden=(u,sk,mult)=>sk.basis*angFaktor(u.ANG)*mult;
  // WER NOCH KEIN KIT HAT, schlaegt mit einem neutralen Grundschlag zu — ausdruecklich ein
  // Platzhalter, bis die Klasse ihre echten Skills bekommt.
  //
  // Er muss der DURCHSCHNITT eines echten Grundangriffs sein, nicht schlechter. Mit 0,5 s
  // war er das nicht: eine Einheit ohne Kit schlug 40 % seltener zu als eine mit. Ueber 24
  // Kaempfe gemessen hat unsere Seite dadurch 100 % gewonnen — nicht weil ihre Spieler
  // besser waren, sondern weil zwei von sechs ein Kit hatten und drueben nur einer. Das
  // Modell haette damit "hat schon Skills" hoeher belohnt als jedes Attribut.
  //
  // 0,3 s und Basis 12 sind der Slash, den Fighter wie Matriarch fuehren. Damit ist "kein
  // Kit" gleich "durchschnittliches Kit", und die Attribute entscheiden wieder.
  const GRUNDSCHLAG={basis:12,cd:0.3,reichweite:RANGE};
  // DER STANDARDHEILER, abgeschrieben von der Klassenkarte (Priest, "Magic Heal"):
  // Heal 16, Reichweite 1800, 1 s Abklingzeit, 1 s Ansagezeit.
  // Uebernommen sind Menge, Abklingzeit UND Ansagezeit: ein Heiler braucht also zwei
  // Sekunden je Heilung, nicht eine. Genau so steht es auf der Karte.
  // Die Menge skaliert wie der Schaden mit dem Angriffswert: bei ANG 50 kommen genau die
  // 16 der Karte heraus, darueber und darunter entsprechend.
  const HEILUNG={basis:16,cd:1.0,castzeit:1.0,reichweite:190};
  // Der Takt, in dem ein Heiler wirklich heilen kann: Ansage PLUS Abklingzeit. Vorher
  // stand hier nur die Abklingzeit, und die Ansage war ein Kommentar mit dem Hinweis, dass
  // sie fehlt. Gemessen war das kein Detail: Greenkraut und Seraph-11 brachten A-A 758
  // geheilte Punkte je Kampf, waehrend die Vigilante Wranglers keinen Heiler haben.
  const HEILTAKT=HEILUNG.cd+HEILUNG.castzeit;

  // Lauftempo auf der Skala der Klassenkarten — ABER AUF DER RICHTIGEN SPANNE.
  //
  // Erst hatte ich 91 bis 260 genommen, die volle SPD-Spanne ueber alle 35 Archetypen.
  // Das war zu weit: 260 erreicht ein Archetyp erst am ENDE seiner Wachstumskurve, 91 ist
  // ein Startwert. Zwei Spieler derselben Liga stehen aber auf vergleichbarer Stufe, und
  // dort laufen die Startwerte nur von 91 (Bullbreaker) bis 140 — Faktor 1,54, nicht 2,9.
  //
  // Warum das zaehlt, ist gemessen: die Ausnutzung eines Spielers (angerichteter Schaden
  // geteilt durch den rechnerisch moeglichen) folgt fast eins zu eins seinem Tempo.
  // Lava Golem mit TMP 6 kam auf 34 %, Tidesprinter mit TMP 84 auf 139 %. V-W hat im
  // Schnitt TMP 24,7, Armageddon Aftermath 51,2 — doppelt so schnell. Weil die TDM-Matrix
  // Speed und Dexterity mit Gewicht NULL bepreist, bezahlt niemand fuer diesen Vorteil.
  //
  // Tempo bleibt spuerbar (wer schnell ist, ist zuerst da), nur nicht mehr entscheidend.
  const KARTEN_SPD=(()=>{ const u=110/((91+140)/2); return {fuss:91*u, je:0.49*u}; })();

  // WANN AUFLADEN? Nur, wenn der schnelle Schlag nicht hinreicht.
  //
  // Gemessen: mit der frueheren Regel ("oder wenn mehrere dicht stehen") hat Baumkopf
  // durchgehend aufgeladen — an der Front stehen IMMER zwei Gegner. Der schwere Schlag
  // kostet 0,3 + 1,0 s statt 0,3 s, macht dafuer im Schnitt nur +45 % Schaden. Das ist
  // ein Drittel der Wirkung. Er hat sich damit selbst lahmgelegt: 194 Schaden in 37 s,
  // wo rund 550 drin gewesen waeren.
  //
  // Der Rueckstoss ist ein Nebeneffekt, kein Grund. Der Grund ist Reichweite: 18 gegen 50.
  function hauSchwer(u,tg,sk){
    if(u.sp<sk.sp)return false;
    return dist(u,tg)>u.reichNah;
  }

  // Abstand eines Punktes zur Strecke A->B. Braucht der Sturmangriff: erwischt wird, wer
  // AUF DER BAHN steht, nicht wer irgendwo in der Naehe des Ziels herumsteht.
  function bahnAbstand(p,ax,ay,bx,by){
    const dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy;
    if(L2<1)return Math.hypot(p.x-ax,p.y-ay);
    let t=((p.x-ax)*dx+(p.y-ay)*dy)/L2; t=Math.max(0,Math.min(1,t));
    return Math.hypot(p.x-(ax+dx*t),p.y-(ay+dy*t));
  }

  const live=s=>U.filter(u=>u.side===s&&!u.down);
  // GEGNER IST, WER EINE ANDERE SEITE HAT — nicht "die andere Seite".
  //
  // Vorher stand an elf Stellen live(1-u.side). Das ist keine Abfrage, das ist eine
  // Behauptung: es gibt genau zwei Parteien. Solange TDM gemeint war, stimmte sie. Chris
  // will aber Formate, in denen vier Teams gleichzeitig antreten oder ein gemischter Pool
  // frei gegeneinander kaempft — dort ist sie schlicht falsch. Die beiden Helfer hier
  // wissen nicht, wie viele Parteien es gibt, und muessen es auch nicht wissen.
  const gegner=u=>U.filter(x=>x.side!==u.side&&!x.down);
  const eigene=u=>U.filter(x=>x.side===u.side&&!x.down);
  const alleLebenden=()=>U.filter(u=>!u.down);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

  // ===================================================================================
  // DER KONTROLLPUNKT-TAKT (nur Battlefield, s. ARENA_DOMINATION oben) — eine Funktion,
  // von stepSim() einmal je Bild aufgerufen, GENAU wie aktualisiereFuehrung() nebenan.
  //
  // 1. PRAeSENZ: fuer jeden lebenden Kaempfer im Radius zaehlt sein Gewicht (1, oder der
  //    Siege-Core-Bonus beim Erobern) fuer seine Seite.
  // 2. ZIEL: nur eine Seite praesent -> sie greift an (oder haelt, falls es schon ihr
  //    Punkt ist). Beide praesent -> umkaempft, kein Fortschritt. Niemand da -> Punkt
  //    haelt seinen letzten Besitz.
  // 3. FORTSCHRITT laeuft nur beim EROBERN (Ziel != aktueller Besitz) — wer seinen eigenen
  //    Punkt bewacht, braucht dafuer keinen Balken, nur Praesenz.
  // 4. PUNKTE laufen, solange der Punkt jemandem gehoert — unabhaengig davon, ob gerade
  //    jemand davorsteht (ein kurz verlassener Punkt zahlt weiter, wie in jedem Domination-
  //    Vorbild).
  // DREI ORTE (27.10.): dieselbe Regel wie beim Einzelpunkt, je Ort einmal — Besitz wechselt
  // nur, wenn genau eine Seite praesent ist; ein verlassener Ort haelt seinen Besitz.
  // Dazu die Rollengewichte aus kpRolleVon() (JEDE Rolle erobert mit mindestens 1) und zwei
  // Abwehrwege, die vorher fehlten: eigene Alleinpraesenz drängt gegnerischen Teilfortschritt
  // an einem EIGENEN Ort zurueck (halten), ein Disruptor baut ihn auch an einem umkaempften
  // Ort ab (stoeren). `u.kpd` sammelt je Kaempfer reine Diagnosewerte (Zeit am Ort,
  // Eroberungsanteil, Haltezeit, Ortswechsel) — gelesen nur von spieleArenaDomination().
  // POD (02.11.): je Seite ein Eintrag, N=kampfSeitenN() — im Duell N=2, dieselben Felder wie vorher.
  function kpPraesenzAm(o){
    const N=kampfSeitenN();
    const P={n:new Array(N).fill(0),erob:new Array(N).fill(0),halt:new Array(N).fill(0),
      stoer:new Array(N).fill(0),wer:Array.from({length:N},()=>[])};
    for(const u of U){
      if(u.down||u.side>=N||dist(u,o)>KP.radius)continue;
      const r=kpRolleVon(u.slot);
      const w=o.besitz==null?r.neutral:r.erobern;
      P.n[u.side]++; P.erob[u.side]+=w; P.halt[u.side]+=r.halten; P.stoer[u.side]+=r.stoeren;
      P.wer[u.side].push({u,w});
    }
    return P;
  }
  // POD (02.11.): dieselbe Regel fuer N Seiten — Besitz wechselt nur, wenn GENAU EINE Seite am Ort
  // steht; stehen zwei oder mehr dort, ist er umkaempft. Fuer N=2 ist "genau eine" dieselbe
  // Abfrage wie vorher. Pod-Zusatz (bfPodAusscheiden): ein ausgeschiedenes Team verliert seine Orte.
  function kpTick(dt){
    if(!KP)return;
    if(KP.pod)bfPodAusscheiden();
    const N=kampfSeitenN();
    KP.orte.forEach((o)=>{
      const P=kpPraesenzAm(o);
      for(let sd=0;sd<N;sd++)for(const {u} of P.wer[sd])if(u.kpd){u.kpd.amOrt+=dt; if(o.besitz===sd)u.kpd.halte+=dt;}
      let praesent=0, einzige=null;
      for(let sd=0;sd<N;sd++)if(P.n[sd]>0){praesent++; einzige=sd;}
      const ziel=praesent===1?einzige:null;
      if(ziel!=null&&ziel!==o.besitz){
        if(o.erobertVon!==ziel){o.erobertVon=ziel;o.fortschritt=0;}
        const vorher=o.fortschritt;
        o.fortschritt=Math.min(1,o.fortschritt+dt*P.erob[ziel]/KP.kapZeit);
        for(const {u,w} of P.wer[ziel])if(u.kpd)u.kpd.erob+=dt*w/KP.kapZeit;
        if(vorher<1&&o.fortschritt>=1){
          o.besitz=ziel;o.fortschritt=0;o.erobertVon=null;
          for(const {u} of P.wer[ziel])if(u.kpd)u.kpd.eroberungen++;
          kpBesitzWechsel();
          // GEPRUEFT, NICHT GEDROSSELT (Nachbesserung 27.09., Einzelpunkt): eine Eroberung ist
          // immer ein grosses Ereignis, s. Historie dieser Zeile.
          feed(ziel,kampfTeamName(ziel)+" übernimmt Punkt "+o.name+".",true,undefined,"kontrollpunkt");
        }
      } else if(ziel!=null&&ziel===o.besitz){
        // HALTEN: eigener Ort, nur Eigene da, aber der Gegner hatte schon angefangen.
        if(o.erobertVon!=null&&o.erobertVon!==ziel&&o.fortschritt>0){
          const vorher=o.fortschritt;
          o.fortschritt=Math.max(0,o.fortschritt-dt*P.halt[ziel]/KP.kapZeit);
          const anteil=(vorher-o.fortschritt)/Math.max(1e-9,P.halt[ziel]);
          for(const {u} of P.wer[ziel])if(u.kpd)u.kpd.abwehr+=anteil*kpRolleVon(u.slot).halten;
          if(o.fortschritt<=0){o.fortschritt=0;o.erobertVon=null;}
        }
      } else if(ziel==null&&praesent>=2&&o.erobertVon!=null){
        // UMKAEMPFT: kein Fortschritt fuer niemanden — ausser ein Stoerer einer anderen Seite ist
        // da, dann sinkt der Teilfortschritt des Angreifers (halbe Haltegeschwindigkeit). Im Pod
        // zaehlen die Stoerer ALLER uebrigen Seiten (im Duell ist das genau die eine Gegenseite).
        let st=0;
        for(let sd=0;sd<N;sd++)if(sd!==o.erobertVon)st+=P.stoer[sd];
        if(st>0){
          const vorher=o.fortschritt;
          o.fortschritt=Math.max(0,o.fortschritt-dt*0.5*st/KP.kapZeit);
          for(let sd=0;sd<N;sd++){
            if(sd===o.erobertVon)continue;
            for(const {u} of P.wer[sd]){const r=kpRolleVon(u.slot); if(u.kpd&&r.stoeren>0)u.kpd.abwehr+=(vorher-o.fortschritt)*r.stoeren/st;}
          }
          if(o.fortschritt<=0){o.fortschritt=0;o.erobertVon=null;}
        }
      }
      if(o.besitz!=null)KP.punkte[o.besitz]+=KP.punkteJeSekunde*dt;
    });
  }
  // Ein Besitzwechsel ist ein neuer Lageplan: alle waehlen zeitnah neu, gestaffelt nach id
  // (deterministisch, kein Wurf), damit nicht alle im selben Bild umschwenken.
  function kpBesitzWechsel(){
    for(const u of U)if(!u.down&&u.kpWahlIn!=null)u.kpWahlIn=Math.min(u.kpWahlIn,0.15+(u.id%6)*0.05);
  }

  // DIE PUNKTWAHL — dynamisch und taktisch, keine feste Zuteilung (Chris 27.10.). Bewertet
  // jeden Ort fuer genau diesen Kaempfer, deterministisch (kein rr(), damit die Kampf-Wuerfel
  // unberuehrt bleiben), und nimmt den besten. Die Bausteine:
  //  - LAGE: gegnerischer Ort nehmen (3,0), neutraler (2,6), eigener bedrohter verteidigen
  //    (3,2: Gegner in der Naehe oder gegnerischer Teilfortschritt), eigener sicherer (0,7).
  //  - TAKTIK aus Haltung und Befehl: offensiv/ungestuem/verfolgen/flanke gewichtet Nehmen
  //    hoeher und Halten niedriger, defensiv/vorsichtig/decken/hinter umgekehrt.
  //  - SPIELSTAND/RESTZEIT: wer nach Punkten hinten liegt, nimmt mehr (zum Ende staerker), wer
  //    vorn liegt, haelt mehr.
  //  - BEDARF: ein leerer Ort braucht einen, ein umkaempfter einen mehr, als Gegner dort sind.
  //    Ist der Bedarf durch Eigene (dort oder unterwegs) schon gedeckt, sinkt der Wert — so
  //    verteilt sich ein Team, ohne dass jemand einen Ort fest zugeteilt bekommt.
  //  - KRAEFTEVERHAELTNIS am Ort: eigene Kampfkraft (er selbst + Eigene dort/unterwegs) gegen
  //    die der Gegner dort, aus Lebenspunkten, Verteidigung und Angriff. Ein ausgeglichenes
  //    oder verlorenes Duell an einem Ort ist weniger wert als eine LUECKE (ein fremder Ort ohne
  //    Gegner) — wer angeschlagen oder schwaecher ist, rotiert weg, wer staerker ist, bleibt.
  //    Genau das verhindert „1v1 DM an jedem Ort" (Chris 27.10.): ohne diesen Baustein trafen
  //    sich bei 2 gegen 2 beide Siege Cores an Nord und beide Morale Anchors an Sued, Spiel fuer
  //    Spiel, und blieben dort, bis einer lag.
  //  - ENTFERNUNG kostet, und das aktuelle Ziel bekommt einen kleinen Bonus (kein Flattern).
  //  - ROLLE: ein kleiner thematischer Zuschlag, nie eine Bindung — Siege Core zieht es zu
  //    fremden Orten, Spotter zu unbewachten Luecken, Morale Anchor zu bedrohten eigenen,
  //    Disruptor zu Orten, an denen der Gegner gerade erobert, Field Control in umkaempften
  //    Raum, Commander dorthin, wo schon Eigene kaempfen.
  function dominationZielWahl(u){
    // POD (02.11.): "der Gegner" ist jede andere Seite. `vorn` misst gegen den BESTEN Gegner (im
    // Duell ist das die eine Gegenseite), `fremdAngriff` heisst: eine andere Seite erobert gerade
    // (im Duell dasselbe wie `erobertVon===feind`).
    const R=KP.radius, side=u.side;
    const off=u.h==="offensiv"||u.h==="wild"||u.ord==="verfolgen"||u.ord==="flanke";
    const def=!off&&(u.h==="defensiv"||u.h==="vorsichtig"||u.ord==="decken"||u.ord==="hinter");
    const rest=Math.max(0,95-t), spaet=rest<40?1.5:1;
    let besterGegner=-Infinity;
    for(let s=0;s<KP.punkte.length;s++)if(s!==side&&KP.punkte[s]>besterGegner)besterGegner=KP.punkte[s];
    const vorn=KP.punkte[side]-besterGegner;
    const fremdAngriff=(o)=>o.erobertVon!=null&&o.erobertVon!==side&&o.fortschritt>0;
    const drang=vorn<0?1+Math.min(0.6,-vorn/60)*spaet:1;
    const ruhe=vorn>0?1+Math.min(0.4,vorn/80)*spaet:1;
    const kraft=(x)=>Math.sqrt(Math.max(0,x.hp)*(1+(x.VER||0)/100)*Math.max(1,x.ANG||1));
    let best=u.kpZiel, bestW=-Infinity;
    KP.orte.forEach((o,i)=>{
      let feinde=0, eigeneDa=0, unterwegs=0, kF=0, kE=kraft(u);
      for(const x of U){
        if(x.down||x===u)continue;
        const nahDran=dist(x,o)<=R*1.6;
        if(x.side===side&&(x.kpZiel===i||nahDran))kE+=kraft(x);
        if(x.side===side&&x.kpZiel===i)unterwegs++;
        if(!nahDran)continue;
        if(x.side===side)eigeneDa++; else {feinde++; kF+=kraft(x);}
      }
      const eigen=o.besitz===side, neutral=o.besitz==null;
      const bedroht=eigen&&(feinde>0||fremdAngriff(o));
      let w;
      if(!eigen&&!neutral) w=3.0*(off?1.3:def?0.8:1)*drang;
      else if(neutral)     w=2.6*(off?1.2:def?0.9:1)*drang;
      else if(bedroht)     w=3.2*(def?1.3:off?0.85:1)*ruhe;
      else                 w=0.7*(def?1.4:1)*ruhe;
      const r=u.slot;
      if(r==="siegecore"&&!eigen)w+=0.5;
      if(r==="spotter"&&!eigen&&feinde===0)w+=1.0;
      if(r==="moraleanchor"&&bedroht)w+=0.6;
      if(r==="disruptor"&&fremdAngriff(o))w+=0.8;
      if(r==="fieldcontrol"&&feinde>0)w+=0.5;
      if(r==="commander"&&eigeneDa>0)w+=0.3*Math.min(2,eigeneDa);
      if(feinde>0)w+=0.9*Math.max(-1.5,Math.min(1.5,Math.log2(kE/Math.max(1e-6,kF))));
      else if(!eigen)w+=0.5;
      const bedarf=feinde>0?feinde+1:eigen?(bedroht?1:0.5):1;
      const schon=Math.max(unterwegs,eigeneDa);
      if(schon>=bedarf)w-=0.9*(schon-bedarf+1);
      w-=dist(u,o)/380;
      if(u.kpZiel===i)w+=0.45;
      if(w>bestW){bestW=w;best=i;}
    });
    return best;
  }
  // Takt der Punktwahl: Bindung entscheidet, wie oft jemand die Lage neu liest (1,2-2,8 s,
  // dieselbe Richtung wie u.reev bei der Gegnerwahl). Ein Wechsel ist eine Rotation.
  function dominationTakt(u,dt){
    if(!KP||u.down)return;
    u.kpWahlIn-=dt;
    if(u.kpZiel!=null&&u.kpWahlIn>0)return;
    const neu=dominationZielWahl(u);
    if(neu!==u.kpZiel){
      if(u.kpZiel!=null&&u.kpd)u.kpd.wechsel++;
      u.kpZiel=neu;
      if(u.kpd&&neu!=null)u.kpd.besucht[neu]=1;
    }
    u.kpWahlIn=1.2+(100-u.opp)/100*1.6;
  }
  // WEN MAN IN DER DOMINATION ANGREIFT: wer am eigenen Zielort steht (der blockiert oder
  // erobert gerade) oder einem selbst zu nahe kommt — nicht der naechste Gegner irgendwo auf
  // dem Feld. Sonst waere es wieder das Deathmatch, das Chris nicht will. Rueckzug, Durchbruch
  // und Zielansage gelten wie in chooseTargetKern; die Vorliebe (zielP/ziel) waehlt innerhalb.
  function dominationGegnerWahl(u){
    if(u.retreat>0)return null;
    if(u.durch&&u.tgt&&!u.tgt.down)return u.tgt;
    const angesagt=kfZielFuer(u); if(angesagt)return angesagt;
    const foes=gegner(u); if(!foes.length)return null;
    const o=u.kpZiel!=null?KP.orte[u.kpZiel]:null;
    const nah=Math.max(110,u.reach*1.3);
    const rel=foes.filter(f=>dist(u,f)<=nah||(o&&dist(f,o)<=KP.radius+70));
    if(!rel.length)return null;
    const nearest=(pool)=>pool.reduce((b,x)=>dist(u,x)<dist(u,b)?x:b);
    if(u.lastHit&&!u.lastHit.down&&rel.includes(u.lastHit)&&u.opp>=45)return u.lastHit;
    const pref=u.zielP||u.ziel;
    if(pref==="schwach"||pref==="schwaechster")return rel.reduce((b,x)=>x.hp<b.hp?x:b);
    if(pref==="bedrohung"||pref==="gefaehrlichster")return rel.reduce((b,x)=>bedrohungVon(x)>bedrohungVon(b)?x:b);
    if(pref==="heiler"){const hl=rel.filter(f=>f.heiler);if(hl.length)return nearest(hl);}
    if(o){const amOrt=rel.filter(f=>dist(f,o)<=KP.radius);if(amOrt.length)return nearest(amOrt);}
    return nearest(rel);
  }
  // Am Ende von build() (nur Battlefield): Punktwahl-Zustand und Diagnosezaehler je Kaempfer.
  // Gestaffelter erster Takt, damit die erste Wahl der Seite reihum die schon getroffenen der
  // Kameraden sieht (Bedarf), statt dass alle blind dasselbe waehlen.
  function dominationStart(){
    if(!KP)return;
    for(const u of U){
      u.kpZiel=null; u.kpWahlIn=0;
      u.kpd={amOrt:0,halte:0,erob:0,eroberungen:0,abwehr:0,wechsel:0,besucht:KP.orte.map(()=>0)};
    }
  }
  // WER GEWINNT — von finish() UND renderEndstand() gelesen, damit Feed-Meldung, Score-
  // Anzeige und Endstand-Overlay denselben Sieger nennen. Elimination geht vor (der
  // urspruengliche Sieg-Zustand bleibt der schnellere, offensichtlichere Weg), danach das
  // Punktelimit, zuletzt — wenn die Zeit einfach ablief — der hoehere Punktestand.
  function dominationSieger(){
    if(!KP)return undefined; // "kein Domination-Kampf" — Aufrufer soll die alte Regel nehmen
    if(KP.pod)return bfPodPlatzierung().sieger;
    if(live(0).length===0&&live(1).length>0)return 1;
    if(live(1).length===0&&live(0).length>0)return 0;
    if(KP.punkte[0]>=KP.punkteZumSieg&&KP.punkte[0]>KP.punkte[1])return 0;
    if(KP.punkte[1]>=KP.punkteZumSieg&&KP.punkte[1]>KP.punkte[0])return 1;
    if(KP.punkte[0]===KP.punkte[1])return null;
    return KP.punkte[0]>KP.punkte[1]?0:1;
  }
  // POD: AUSSCHEIDEN (02.11.). Liegt ein Team komplett, ist es raus — Battlefield kennt keinen
  // Respawn. Seine Orte fallen auf neutral zurueck, ein angefangener Eroberungsbalken verfaellt:
  // sonst zahlte ein Ort einem Team weiter Punkte, das gar nicht mehr auf dem Platz steht (im Duell
  // stellt sich die Frage nicht, dort endet das Spiel mit dem ersten ausgeschiedenen Team).
  function bfPodAusscheiden(){
    for(let s=0;s<KP.pod.N;s++){
      if(KP.pod.rausT[s]!=null||live(s).length>0)continue;
      KP.pod.rausT[s]=t;
      for(const o of KP.orte){
        if(o.besitz===s)o.besitz=null;
        if(o.erobertVon===s){o.erobertVon=null;o.fortschritt=0;}
      }
      kpBesitzWechsel();
      feed(s,kampfTeamName(s)+" ist ausgeschieden — "+(KP.orte.length)+" Orte, ein Team weniger.",true,undefined,"kontrollpunkt");
    }
  }
  // POD: PLATZIERUNG 1..N UND LIGAPUNKTE 2-1-0-0 (02.11.). Dieselbe Rangfolge der Sieg-Wege wie
  // dominationSieger() im Duell, nur fuer N Seiten:
  //   1. Elimination geht vor: steht am Ende nur noch EIN Team, ist es Erster.
  //   2. Kontrollpunkt-Punkte (der Domination-Sieg; auch ein ausgeschiedenes Team behaelt, was es
  //      bis dahin geholt hat).
  //   3. mehr Lebende, 4. spaeter ausgeschieden.
  // Gleich auf ALLEN vier Schluesseln teilt sich den Platz und die Punkte (wie Mini-DM-Pod/Bahn-Pod,
  // verteilePlatzierungspunkte()). `sieger` ist das Team auf Platz 1, `null` bei geteiltem Platz 1.
  function bfPodPlatzierung(){
    const N=KP.pod.N;
    const lebend=Array.from({length:N},(_,s)=>live(s).length);
    // Die Regel selbst steht in bfPodPlatzierungAus() (beim Gefecht je Ort), damit Gefecht,
    // Replay und Echtzeit-Kontrolle denselben Massstab haben.
    return bfPodPlatzierungAus(N,KP.punkte,lebend,KP.pod.rausT,KP.pod.zusatz||null,bfIstD5(KP.pod.format));
  }
  // KAMPFSIEGER — EIN Massstab fuer finish(), renderEndstand() und den Serien-Export
  // (TDM-HUD-Fix, 27.09.). Vorher benutzte renderEndstand() `live(0).length` vs
  // `live(1).length` als Sieger-Vergleich: bei TDM UNTER RESPAWN ist "aktuell lebend" am
  // Spielende nur noch eine Momentaufnahme, wer GERADE respawnt (s. Kommentar bei
  // finish()) — das konnte der Ticker-Zeile aus finish() widersprechen, die schon vorher
  // korrekt die Summe der Ausschaltungen (u.st.ko) nahm. Diese Funktion buendelt beide
  // Faelle an einer Stelle:
  //   - Battlefield/Domination (KP gesetzt): dominationSieger() -- Elimination, dann
  //     Punktelimit, dann hoeherer Punktestand.
  //   - TDM (Respawn): Summe der Ausschaltungen je Seite UEBER DAS GANZE SPIEL (u.st.ko).
  //   - Alles andere (Mini-DM/klassische Einmal-Eliminierung ohne Respawn, s.
  //     schalteAus/reviveUnit oben): "aktuell lebend" ist am Spielende weiterhin bitgleich
  //     mit "Ausschaltungen" — die alte Regel bleibt hier unveraendert richtig.
  // Reine Anzeigekorrektur: liest nur bereits berechnete u.st.ko/live(), aendert an
  // wert()/stepSim()/rr()/beitragVon() nichts.
  function kampfSieger(){
    const dom=dominationSieger();
    if(dom!==undefined)return dom;
    if(disc==="tdm"){
      const scoreL=U.filter(u=>u.side===0).reduce((s,u)=>s+u.st.ko,0);
      const scoreR=U.filter(u=>u.side===1).reduce((s,u)=>s+u.st.ko,0);
      // BEST OF 3: erst die gewonnenen Gefechte, bei Gleichstand die K.o.-Bilanz (wie tdmSerie()).
      if(tdmReplay&&tdmReplay.serie&&tdmReplay.siege[0]!==tdmReplay.siege[1])return tdmReplay.siege[0]>tdmReplay.siege[1]?0:1;
      return scoreL===scoreR?null:(scoreL>scoreR?0:1);
    }
    const nL=U.filter(u=>u.side===0).length,nR=U.filter(u=>u.side===1).length;
    const pL=nR-live(1).length, pR=nL-live(0).length;
    return pL===pR?null:(pL>pR?0:1);
  }
  // STAND-TEXT, EIN MASSSTAB FUER SCORELINE UND KADERLEISTE (TDM-Broadcast-Paket, 07.10.,
  // docs/design/tdm-broadcast-paket-plan-07-10.md Abschnitt 4, S2): dieselbe Formel, die
  // updateHud() fuer #score benutzt (TDM: Summe der Ausschaltungen u.st.ko je Seite;
  // Battlefield/Mini-DM: Ergaenzung der aktuell Lebenden). renderKader() zeigt damit in der
  // Kaderleiste-Mitte garantiert dieselbe Zahl wie die Scoreline -- vorher zeigte #kmitte dort
  // separat "Lebende nL:nR" (dieselbe Lebenden-Zahl, aber ein ZWEITES "a:b" im selben Bild, das
  // unter Respawn in 6,7 % der Sendezeit sogar in die Gegenrichtung von #score zeigte, s. Plan
  // Abschnitt 3.2). Dasselbe Prinzip wie buehneDuellStandText() beim Buehnen-Duell (Review-Fund
  // PR #1083): EINE Funktion, zwei Aufrufer, kann nie mehr auseinanderlaufen.
  function kampfStandText(){
    // KEIN SPOILER VOR DEM ANPFIFF (18.11., Mockup arena-spieltag-modern-18-11): der Vorlauf hat das Ergebnis
    // schon gerechnet, die Tafel zeigt bis zum Start "–" statt einer 0 oder Prognose. Nur Anzeige-Text.
    if(!running&&!done&&!(t>0))return bfPodAktiv()?KP.punkte.map(()=>"–").join(" · "):"– : –";
    // POD (02.11.): Kontrollpunkt-Punkte aller N Teams in Seitenreihenfolge ("120 · 80 · 40 · 10").
    if(bfPodAktiv())return KP.punkte.map(p=>Math.round(p)).join(" · ");
    const nL=U.filter(u=>u.side===0).length,nR=U.filter(u=>u.side===1).length;
    // BEST OF 3 (01.12.): die grosse Zahl ist der Gefechtstand (gewonnene Gefechte), wie `seiten` der Buchung.
    if(disc==="tdm"&&tdmReplay&&tdmReplay.serie)return tdmReplay.siege[0]+" : "+tdmReplay.siege[1];
    return disc==="tdm"
      ?U.filter(u=>u.side===0).reduce((s,u)=>s+u.st.ko,0)+" : "+U.filter(u=>u.side===1).reduce((s,u)=>s+u.st.ko,0)
      :(nR-live(1).length)+" : "+(nL-live(0).length);
  }

  // ===================================================================================
  // ZIELANSAGE / FOKUSFEUER — der eine Eingriff, den der Zuschauer im Kampf hat.
  //
  // Vorbild ist das Fokus-Doppeln im Basketball (PR #685): EIN markierter Gegner, EIN
  // Zustand, und die Wirkung ist ein BIAS, keine Sperre. Was hier anders ist als dort:
  //
  //  1. DER PREIS EXISTIERT SCHON. Wer sich aus der Schlagweite eines Gegners loest, um
  //     dem Ruf zu folgen, kassiert den TRENNSCHLAG (halber Schaden, s. dort in der
  //     Bewegung). Daran musste keine Zeile geaendert werden — die Regel ist rein
  //     geometrisch und greift von selbst, sobald jemand wegen der Ansage umschwenkt.
  //     Eine Ansage ins Leere ist damit teuer, eine Ansage auf den, der ohnehin vorn
  //     steht, billig. Genau die Entscheidung, die sie interessant macht.
  //  2. KEIN KONTINGENT, SONDERN EINE SPERRE JE ANSAGE (Football Manager, Touchline
  //     Shouts: rund alle zehn Spielminuten einer). Auf 90 Minuten sind das ~11 % der
  //     Spieldauer; ein Kampf hier dauert rund 60 Sekunden, also 7 Sekunden Sperre.
  //     Aufheben ist frei — sonst waere die Sperre eine Falle statt einer Kosten.
  //  3. DIE ANSAGE WIRKT NICHT SOFORT. Sie aendert nur, was bei der NAECHSTEN Zielwahl
  //     herauskommt (u.reev, 0,35 s bis 2,75 s je nach Bindung). Wer gerade im Durchbruch
  //     ist, hoert sie ueberhaupt nicht — das ist die Bindung, die in der Aufstellung
  //     eingestellt wird, und sie behaelt hier ihr Gewicht: eine unbeirrte Mannschaft
  //     laesst sich langsamer umlenken als eine opportunistische.
  //
  // Die gegnerische KI kann das laengst (s. schlachtplan: "Kopf abschlagen"/"Heiler
  // zuerst"/"Lohnendste zuerst" setzen zielP fuer die ganze Seite). Bis hierher gab es
  // dafuer auf UNSERER Seite kein Gegenstueck waehrend des Kampfes — nur die Aufstellung
  // vorher. Das ist der Hebel, den die Ansage nachreicht.
  //
  // NEBENBEDINGUNG wie bei #685: ohne gesetzte Ansage (KFOKUS===null) faellt kfZielFuer
  // sofort auf null zurueck, chooseTarget nimmt exakt denselben Weg wie vorher, und es
  // wird kein einziger rr()-Wurf zusaetzlich oder weniger verbraucht. Der Kampf ist ohne
  // Klick bit-identisch zum Stand davor.
  let KFOKUS=null;      // u.id des angesagten GEGNERISCHEN Kaempfers, oder null
  let KFOKUS_CD=0;      // Restsperre bis zur naechsten Ansage, in Kampfsekunden
  const KF_CD=7;        // Sperre je Ansage (s.o.: FM-Verhaeltnis auf 60 s Kampf gerechnet)
  // MAUS-FOKUS FUER BEFEHLS-ETIKETTEN (Broadcast-Audit Runde 2, Punkt 13b, 30.09.): u.id
  // der Figur, ueber der die Maus gerade steht, oder null. Rein fuer draw()s
  // Befehls-Etikett ("MIT DER LINIE"/"FLANKE"/"VERFOLGEN", s. dort) -- KEINE Interaktions-
  // logik, kein rr()-Bezug, greift in kein Ziel/Ansage-System ein (bleibt strikt getrennt
  // von KFOKUS oben, das den ANGESAGTEN GEGNER fuer die Zielansage-Mechanik traegt und
  // absichtlich nur Seite 1 erlaubt). Gesetzt/geloescht ausschliesslich in
  // verdrahteKampfHover() unten (mousemove/mouseleave auf #cv), gilt fuer BEIDE Seiten.
  let kampfHoverId=null;
  // WIE WEIT DER RUF TRAEGT — der eine Regler, der ueber "Bias" oder "Sperre" entscheidet.
  //
  // NACHGEMESSEN, nicht geschaetzt (zielansageLauf, s.u.: fuer JEDEN der sechs bzw. vier
  // Gegner ein Kampf mit und einer ohne Ansage, gezaehlt wird, wie viele Eigene im Mittel
  // GLEICHZEITIG auf ihm standen — das ist buchstaeblich die Zahl der zusammenlaufenden
  // Linien auf dem Schirm). Mittel ueber alle Angesagten, Saat 1337:
  //
  //             ohne Ansage   Ruf 340   Ruf 520   Ruf unbegrenzt   (von je 6 bzw. 4)
  //   TDM          1,48         3,74      4,42        5,40
  //   Mini-DM      1,68         2,08      2,55        3,18
  //   Fechten      1,38         2,61      3,45        5,08
  //   Battlefield  1,29         2,60      2,77        2,80
  //
  // Unbegrenzt ist zu viel: bei 5,4 von 6 laeuft die GANZE Mannschaft mit, und Befehle,
  // Bindung und Persoenlichkeit sind waehrend der Ansage bedeutungslos — das waere eine
  // Sperre, keine Gewichtung. 340 ist zu wenig, vor allem in Mini-DM (1,68 auf 2,08 sieht
  // man nicht). 520 verdoppelt bis verdreifacht die Zahl der Angreifer und laesst
  // gleichzeitig rund ein Drittel der Mannschaft bei ihrer Arbeit — genau die Mischung,
  // die man sehen UND als Entscheidung erleben kann.
  //
  // Endstand mit 520 UND der Flanken-Ausnahme unten in chooseTarget (die eine kostet ein
  // wenig von dem, was das andere bringt — das ist der Preis dafuer, dass eine gesetzte
  // Flanke eine Flanke bleibt):
  //   TDM 1,48 -> 4,23 · Mini-DM 1,68 -> 2,55 · Fechten 1,38 -> 2,70 · Battlefield 1,29 -> 2,77
  const KF_RUF=520;
  // Greifradius fuer den Klick auf die Leinwand — grosszuegiger als die Figur selbst
  // (KOERPER_X=58 halbiert waere 29), weil im Getuemmel niemand pixelgenau trifft.
  const KF_GREIF=46;
  const istKampf=(d)=>!istFeldspiel(d)&&!istBuehne(d)&&!istBahn(d);
  // Der angesagte Gegner als Objekt — oder null, wenn keiner gesetzt ist bzw. er gefallen
  // ist. EINE Stelle, an der aus der id eine Einheit wird; alles andere fragt hier nach.
  function kfZiel(){
    if(KFOKUS==null)return null;
    const z=U.find(x=>x.id===KFOKUS);
    return z&&!z.down?z:null;
  }
  // Gilt die Ansage fuer DIESEN Kaempfer? Nur fuer unsere Seite (die Ansage ist unsere),
  // nur auf einen echten Gegner, und nur soweit der Ruf traegt.
  function kfZielFuer(u){
    if(KFOKUS==null||u.side!==0)return null;
    const z=kfZiel();
    if(!z||z.side===u.side)return null;
    return dist(u,z)<=KF_RUF?z:null;
  }

  // DIE HINTERSTE BESETZTE REIHE — nicht "Reihe 2".
  //
  // Bis hierher stand an zwei Stellen `foes.filter(f=>f.row===2)`. Das ist NUR fuer TDM
  // richtig: sechs Slots ergeben die Reihen 0,0,1,1,2,2. Mini-DM hat VIER Slots und faellt
  // mangels SLOT_ZUSATZ-Eintrag auf floor(Listenplatz/2) zurueck, also auf die Reihen
  // 0,0,1,1 — eine Reihe 2 gibt es dort ueberhaupt NICHT. Die einzige stellungsbezogene
  // Neigung, die der Motor bis hierher kannte (schleicher -> "hinten"), war in Mini-DM damit
  // ein stiller Leerlauf: der Filter traf nie, die Zeile fiel durch, und der Schleicher
  // griff den Naechsten an wie jeder andere. Genau das Nichts, das Chris gesehen hat.
  //
  // Jetzt heisst "hinten" das, was das Wort sagt: die hinterste Reihe, in der ueberhaupt
  // noch jemand steht. Faellt die gegnerische Backrow, rueckt die Absicht auf die naechste
  // Reihe nach, statt ins Leere zu greifen. Steht der Gegner nur noch in EINER Reihe, gibt
  // es keine hintere mehr — dann liefert die Funktion null, und die natuerliche Neigung
  // greift, genau wie der Tooltip es verspricht.
  function hintersteReihe(foes){
    const reihen=foes.map(f=>f.row||0);
    const max=Math.max(...reihen);
    if(max===Math.min(...reihen))return null;
    return foes.filter(f=>(f.row||0)===max);
  }

  // ZUGANGS-ZAEHLER (Teil 2 der Opus-Konsultation Task #26, 02.10., reine Lese-Diagnose nach
  // dem Vorbild von takeshiWuchtDiag() aus PR #1121): `ZIEL_DIAG` ist `null`, ausser waehrend
  // eines Diagnose-Laufs (s. `window.__arena.disziplinProbe(..., {zielDiag:true})`), und wird
  // dort ausschliesslich GELESEN/addiert — nie geschrieben, bevor `chooseTargetKern()` ihr
  // Ergebnis berechnet hat. `chooseTarget` selbst ist nur noch ein duenner Zaehl-Wrapper um die
  // byte-identisch gebliebene `chooseTargetKern()` (das ist die bisherige `chooseTarget`-
  // Funktion, Zeichen fuer Zeichen); jeder bestehende Aufrufer ruft weiterhin `chooseTarget(u)`
  // auf und bekommt exakt dasselbe Ergebnis wie vorher — der Zaehler ist ein reiner Seiteneffekt
  // ohne jeden Einfluss auf Rueckgabewert, Zielwahl-Entscheidung oder RNG.
  let ZIEL_DIAG=null;
  function chooseTarget(u){
    // BATTLEFIELD-DOMINATION (27.10.): eigene Gegnerwahl rund um den gewaehlten Ort, s.
    // dominationGegnerWahl. KP ist ausserhalb von Battlefield null — dort exakt wie bisher.
    const t=KP?dominationGegnerWahl(u):chooseTargetKern(u);
    if(ZIEL_DIAG&&t)ZIEL_DIAG[t.n]=(ZIEL_DIAG[t.n]||0)+1;
    return t;
  }
  function chooseTargetKern(u){
    const foes=gegner(u);if(!foes.length)return null;
    const own=u.side===0?(p=>p.x<MID):(p=>p.x>MID);
    const nearest=(pool)=>pool.reduce((b,x)=>dist(u,x)<dist(u,b)?x:b);
    // "speer": wer von den Gegnern am weitesten in UNSERE Richtung vorgerueckt ist. Das ist
    // bewusst NICHT "der Naechste" — der Naechste ist relativ zum eigenen Kopf (fuer einen
    // Hinteren oft ein abgedrifteter Flankierer), die Spitze ist relativ zur FRONT. Dadurch
    // buendeln sich mehrere Draufgaenger auf denselben Vorstoss, statt sich still auf je
    // einen eigenen Nachbarn zu verteilen — das sichtbare Gegenstueck zum Schleicher, der
    // in dieselbe Formation von hinten hineingeht.
    const spitze=()=>foes.reduce((b,x)=>((u.side===0?x.x<b.x:x.x>b.x)?x:b));
    // "schild": der Gegner mit dem kleinsten Abstand zu IRGENDEINEM meiner Leute. Ein
    // Beschuetzer fragt nicht, wer IHM am naechsten steht, sondern wer an seinen Kameraden
    // haengt. Ohne Kameraden (letzter Ueberlebender) faellt er auf den Naechsten zurueck —
    // dann ist er selbst die Linie, die er decken soll.
    const amKameraden=()=>{
      const kam=eigene(u).filter(a=>a!==u);
      if(!kam.length)return nearest(foes);
      const naehe=(f)=>kam.reduce((m,k)=>Math.min(m,dist(f,k)),Infinity);
      return foes.reduce((b,x)=>naehe(x)<naehe(b)?x:b);
    };

    // Wer sich zurueckzieht, sucht kein Ziel.
    if(u.retreat>0)return null;

    // DURCHBRUCH: wer entschlossen ist, laesst sich nicht umlenken. Er nimmt die Schlaege
    // der Abfangenden in Kauf und geht zu dem, den er gemeint hat.
    if(u.durch&&u.tgt&&!u.tgt.down)return u.tgt;

    // ZIELANSAGE. Sie steht bewusst HINTER Rueckzug und Durchbruch — den beiden Faellen,
    // in denen ein Kaempfer per Regel ueberhaupt nicht mehr zuhoert — und VOR allem
    // anderen: vor dem Offensivzwang, vor den Stellungsbefehlen, vor der uebersteuerten
    // Zielprioritaet und vor der Persoenlichkeit. Genau das macht sie zu einem BEFEHL und
    // nicht zu einer weiteren Neigung, die sich mit fuenf anderen um den Vortritt streitet.
    //
    // WAS SIE TROTZDEM NICHT AUSHEBELT (und deshalb hier auch nicht steht):
    //  - Wer in Schlagweite GESTELLT ist, wird gleich nach diesem Aufruf wieder auf seinen
    //    Abfaenger zurueckgesetzt, sofern seine Bindung opportunistisch genug ist
    //    (s. u.bindAn im Tick). Ein Ruf reisst niemanden aus einem laufenden Nahkampf.
    //  - Wer sich loest, zahlt den Trennschlag (halber Schaden, s. Bewegung).
    //  - Die Bewegungs-Klammern bleiben: "Ruecken decken" kommt nicht ueber die Mittellinie,
    //    "hinter den Eigenen" nicht an der vordersten Einheit vorbei. Der Gerufene wird
    //    angesagt, die Formation bleibt.
    // Keine Wuerfe, kein Zufall — dieselbe deterministische Auswahl wie ringsherum.
    //
    // EINE AUSNAHME: der Flankierer, der noch UNTERWEGS ist. Sein Befehl IST der Umweg,
    // und unten in der Bewegung haengt daran mehr als eine Zielwahl — sobald er ein Ziel
    // hat, laeuft er dorthin statt an den Rand, und die Formationsleine, die fuer "flanke"
    // ausdruecklich aufgehoben ist, greift wieder. Ein Ruf wuerde aus einer Flanke also
    // stillschweigend eine Mitte machen, und zwar fuer den Rest des Kampfes. Angekommen
    // (Freigabe erteilt und tief genug im gegnerischen Feld) hoert er wieder zu.
    const flankeNochUnterwegs=u.ord==="flanke"&&
      !(freigabe[u.side]&&(u.side===0?u.x>MID+180:u.x<MID-180));
    const angesagt=flankeNochUnterwegs?null:kfZielFuer(u);
    if(angesagt)return angesagt;

    // OFFENSIVZWANG: Stellungsbefehle sind aufgehoben. Wer hier landet, hat entweder zu
    // lange ohne Ziel dagestanden oder das Feld ist so leer, dass Position nichts mehr
    // schuetzt. Dann zaehlt nur noch, dass ueberhaupt jemand angegriffen wird.
    if(u.zwang)return nearest(foes);

    // Ein Angreifer im Ruecken schlaegt jede Absicht — je opportunistischer, desto eher.
    if(u.lastHit&&!u.lastHit.down&&dist(u,u.lastHit)<130&&u.opp>=45)return u.lastHit;

    if(u.ord==="decken"){
      const intr=foes.filter(own);
      return intr.length?nearest(intr):null;
    }
    if(u.ord==="flanke"){
      const deep=u.side===0?u.x>MID+180:u.x<MID-180;
      if(!deep||!freigabe[u.side]){
        // Unterwegs nur wehren, wenn wirklich jemand direkt dranhaengt.
        const cling=foes.filter(f=>dist(u,f)<58);
        return cling.length?nearest(cling):null;
      }
      // Angekommen sucht der Flankierer den, der am meisten anrichtet — nicht stur die
      // hinterste Reihe. Sonst laeuft er am eigentlichen Problem vorbei.
      return foes.reduce((b,x)=>bedrohungVon(x)>bedrohungVon(b)?x:b);
    }
    // Uebersteuerte Zielpriorität geht der Persoenlichkeit vor.
    if(u.zielP){
      if(u.zielP==="bedrohung")return foes.reduce((b,x)=>bedrohungVon(x)>bedrohungVon(b)?x:b);
      if(u.zielP==="schwach")return foes.reduce((b,x)=>x.hp<b.hp?x:b);
      if(u.zielP==="naechster")return nearest(foes);
      if(u.zielP==="hinten"){const bk=hintersteReihe(foes);if(bk)return nearest(bk);}
      if(u.zielP==="speer")return spitze();
      if(u.zielP==="schild")return amKameraden();
      if(u.zielP==="heiler"){const hl=foes.filter(f=>f.heiler);if(hl.length)return nearest(hl);}
      // "fels": genau den binden, den der Plan benannt hat.
      if(u.zielP==="fels"&&PLAN&&PLAN.felsName){
        const f=foes.find(x=>x.n===PLAN.felsName); if(f)return f;
      }
      // "lohnend": das beste Verhaeltnis aus dem, was jemand anrichtet, und dem, was es
      // kostet ihn zu entfernen. Der Zaehste bleibt aussen vor, bis sonst niemand mehr
      // steht — dann greifen ihn alle gemeinsam an.
      if(u.zielP==="weich"||u.zielP==="lohnend"){
        const wert=(x)=>(x.ANG*(x.heiler?0.9:1))/Math.max(1,x.hp*(1+x.VER/100));
        const rest=PLAN&&PLAN.felsName?foes.filter(x=>x.n!==PLAN.felsName):foes;
        const pool=rest.length?rest:foes;
        return pool.reduce((b,x)=>wert(x)>wert(b)?x:b);
      }
    }
    // Grundneigung aus der Persoenlichkeit
    if(u.ziel==="gefaehrlichster")return foes.reduce((b,x)=>bedrohungVon(x)>bedrohungVon(b)?x:b);
    if(u.ziel==="schwaechster")return foes.reduce((b,x)=>x.hp<b.hp?x:b);
    if(u.ziel==="hinten"){const back=hintersteReihe(foes);if(back)return nearest(back);}
    return nearest(foes);
  }

  // DIE EIGENE LINIE. Absichtlich der MEDIAN und ohne Fernkaempfer/Heiler.
  //
  // Vorher war es der Mittelwert ueber alle. Ein einzelner Fernkaempfer, der weit vorn
  // kitet, zog damit die gedachte Linie zu sich — und weil die Formationsleine an dieser
  // Linie haengt, zog er die halbe Mannschaft hinterher. Am Ende stand alles um ihn herum.
  // Der Median laesst sich von einem Ausreisser nicht bewegen, und die Linie ist ohnehin
  // das, was die Nahkaempfer bilden.
  function teamFront(side){
    const g=live(side);if(!g.length)return side===0?MID-300:MID+300;
    const linie=g.filter(u=>!u.fern&&!u.heiler);
    const xs=(linie.length?linie:g).map(u=>u.x).sort((a,b)=>a-b);
    return xs[Math.floor(xs.length/2)];
  }

  // DIE REIHE HAELT AUCH IM KAMPF — der zweite Teil von Chris' Meldung vom 13.09.:
  // „so richtig ne formation front und backrow gibt es nciht, da musst du die slots
  // konsequenter umsetzen."
  //
  // Er hat auch hier recht, und zwar aus einem Grund, den man dem Bauweg nicht ansieht: die
  // Reihen sind GAR NICHT falsch gebaut. `build()` verteilt beide Seiten sauber ueber
  // slotReihe() auf byRow[0/1/2], und homeFor() macht daraus drei Spalten im Abstand von
  // 160 px (MID∓140/300/460). Nur war das eine STARTAUFSTELLUNG und sonst nichts. Ab dem
  // ersten Bild laeuft jeder auf sein Ziel zu, und die einzige Klammer, die ihn zurueckhaelt
  // — die Formationsleine — haengt an teamFront(): EINER Linie fuer die ganze Mannschaft,
  // fuer alle drei Reihen dieselbe. Die Backrow durfte also genau so weit nach vorn wie die
  // Front, und sie tat es.
  //
  // NACHGEMESSEN, nicht vermutet (scripts/miss-arena-formation.mjs, 24 Kaempfe je Disziplin,
  // Abtastung alle 0,5 s Kampfzeit), VOR dieser Aenderung:
  //
  //   Disziplin      Reihenabstand   davon verkehrt herum   Durchbruch aktiv
  //   tdm                  20,4 px          32,6 %               23,1 %
  //   mini-dm               8,8 px          31,5 %               18,3 %
  //   battlefield          34,5 px          34,4 %               20,0 %
  //
  // Zwanzig Pixel, wo die Aufstellung 320 vorsieht, und in jedem dritten Bild steht die
  // hintere Reihe VOR der vorderen. Das ist keine Formation, das ist ein Knaeuel — genau das
  // Bild, das Chris „zu statisch" genannt hat: nicht zu wenig Bewegung, zu wenig STRUKTUR.
  //
  // Die Leine bleibt, wie sie ist — nur ihr ANKER wird reihenbewusst. Reihe 0 haengt weiter
  // an der Linie selbst, jede weitere an einem um REIHEN_ABSTAND nach hinten versetzten
  // Punkt. Das ist genau die Geometrie, die homeFor() beim Start ohnehin vergibt; sie gilt
  // jetzt bis zum Schluss statt bis zum ersten Schritt. Kein zweiter Mechanismus, eine
  // Zeile mehr im bestehenden.
  //
  // DER RANG WIRD GEZAEHLT, NICHT GELESEN. Nicht `u.row` direkt, sondern der Platz von u.row
  // unter den Reihen, die ueberhaupt noch besetzt sind. Sonst wuerde eine Mannschaft, deren
  // Front gefallen ist, mit ihrem Rest weiter 320 px hinter einer Linie warten, die niemand
  // mehr bildet — sie wuerde vor einem leeren Feld zurueckweichen. So rueckt die zweite
  // Reihe nach, wenn die erste weg ist, und wird selbst zur Front.
  //
  // Heiler zaehlen beim Ermitteln der besetzten Reihen nicht mit, aus demselben Grund, aus
  // dem teamFront() sie ausschliesst: sie stehen ohnehin nach eigener Regel hinter der
  // Gruppe und wuerden sonst eine Reihe vortaeuschen, die es taktisch nicht gibt.
  const REIHEN_ABSTAND=160;   // = der Spaltenabstand in homeFor(), nicht neu erfunden
  function reihenAnker(u){
    const g=live(u.side).filter(a=>!a.heiler);
    if(!g.length)return 0;
    const reihen=[...new Set(g.map(a=>a.row||0))].sort((a,b)=>a-b);
    const rang=Math.max(0,reihen.indexOf(u.row||0));
    return (u.side===0?-1:1)*REIHEN_ABSTAND*rang;
  }

  // ABGEFANGEN HEISST ABGEFANGEN — VON GEGNERN.
  //
  // Der Durchbruch loest die Formationsleine, und das soll er: wer wirklich aufgehalten
  // wird, geht durch. Die Bedingung dafuer war aber nur „dasselbe Ziel seit ueber 3 s und
  // immer noch zu weit weg" — und das trifft auf JEDEN zu, den die EIGENE Aufstellung
  // haelt. Der Hintermann erklaerte also nach ein paar Sekunden seine eigene Reihe fuer
  // aufgehoben, obwohl ihn kein einziger Gegner angefasst hatte. Gemessen war der Durchbruch
  // in jedem fuenften Einheit-Bild aktiv (Tabelle oben) — der Ausnahmezustand war der
  // Normalzustand, und ohne diese Haelfte des Fixes waere der Anker oben nach spaetestens
  // 5,5 s wieder wirkungslos.
  //
  // Der Tooltip sagt seit jeher „gilt als abgefangen". Das hier ist die fehlende Haelfte
  // dieses Satzes: es muss jemand IM WEG stehen, und zwar in Reichweite. Entweder haengt
  // einer in Schlagweite an ihm (u.bindAn — dieselbe Bindung, die auch den Trennschlag
  // traegt), oder ein Gegner steht auf der Strecke zu seinem Ziel UND nah genug, dass er ihn
  // wirklich aufhaelt; gemessen mit bahnAbstand(), derselben Funktion, mit der der
  // Sturmangriff entscheidet, wer auf seiner Bahn steht. Ein Gegner, der weit vorn in der
  // Bahn steht, haelt ihn NICHT auf — den hat er nur noch nicht erreicht.
  //
  // u.bindAn wird weiter unten im selben Takt neu gesetzt; hier steht also der Wert des
  // Vorbilds, ein Sechzigstel alt. Fuer eine Ja/Nein-Frage, die ueber Sekunden entschieden
  // wird, ist das ohne Belang.
  function versperrt(u){
    if(!u.tgt||u.tgt.down)return false;
    if(u.bindAn)return true;
    return gegner(u).some(f=>f!==u.tgt&&!f.down&&dist(u,f)<=u.reach*1.6&&
      bahnAbstand(f,u.x,u.y,u.tgt.x,u.tgt.y)<KOERPER_X);
  }

  // ===================================================================================
  // ECHTE PROJEKTILE.
  //
  // Vorher war der Pfeil eine Suchrakete: er bog dem Ziel hinterher und traf immer, und
  // ob er "traf", entschied hinterher ein Wuerfelwurf. Beides war falsch.
  //
  // Jetzt bekommt der Pfeil beim Abschuss EINE Richtung und behaelt sie. Er trifft, wen er
  // physisch schneidet. Wer wegläuft, wegrollt oder unverwundbar ist, wird nicht getroffen —
  // nicht weil eine Zahl es sagt, sondern weil er nicht mehr da ist.
  //
  // Damit bekommt PRAEZISION endlich eine ehrliche Aufgabe: VORHALTEN. Ein guter Schuetze
  // zielt dorthin, wo das Ziel sein WIRD; wem Praezision fehlt, der zielt dorthin, wo es
  // gerade noch war, und streut zusaetzlich. Kein Trefferwurf mehr.
  //
  // Nahkampf umgekehrt: er trifft immer, es sei denn, der Getroffene PARIERT. Das ist eine
  // Leistung des Verteidigers (sein Tempo gegen die Praezision des Angreifers), keine
  // Ungenauigkeit des Angreifers.
  const PFEILTEMPO=520;

  function feuerSkill(u,id){
    const sk=SKILLS[id]; if(!sk) return;
    const tg=u.tgt&&!u.tgt.down?u.tgt:chooseTarget(u); if(!tg) return;
    const n=sk.schuss||1;
    const flug=dist(u,tg)/PFEILTEMPO;
    for(let i=0;i<n;i++){
      // Vorhalten in dem Mass, in dem er treffsicher ist.
      const vor=1;
      const zx=tg.x+(tg.vx||0)*flug*vor, zy=tg.y+(tg.vy||0)*flug*vor;
      // Was an Praezision fehlt, landet als Winkelfehler (bis rund 11 Grad).
      const streu=0;
      const a=Math.atan2(zy-u.y,zx-u.x)+(rr()*2-1)*streu;
      pfeile.push({x:u.x,y:u.y,vx:Math.cos(a)*PFEILTEMPO,vy:Math.sin(a)*PFEILTEMPO,
        von:u,side:u.side,roh:skillSchaden(u,sk,sk.mult),knock:sk.knock||0,
        verzug:i*0.09,rest:sk.reichweite*1.4,skill:sk.name});
    }
    u.lunge=0.16;
  }

  function schrittPfeile(dt){
    for(const pf of pfeile){
      if(pf.verzug>0){pf.verzug-=dt;continue;}
      const nx=pf.x+pf.vx*dt, ny=pf.y+pf.vy*dt;
      const weg=Math.hypot(nx-pf.x,ny-pf.y);
      // Wen schneidet die Strecke dieses Bildes? Unverwundbare zaehlen nicht — der Pfeil
      // fliegt durch sie hindurch, genau das ist der Sinn der Ausweichrolle.
      const kand=gegner(pf).filter(f=>f.invuln<=0&&bahnAbstand(f,pf.x,pf.y,nx,ny)<19);
      const z=kand.length?kand.reduce((b,x)=>Math.hypot(x.x-pf.x,x.y-pf.y)<Math.hypot(b.x-pf.x,b.y-pf.y)?x:b):null;
      if(z){
        const crit=false;
        const roh=pf.roh*(crit?1.5:1);
        const hpVorher=z.hp;
        const d=treffer(pf.von,z,roh,1);
        stossen(z,pf.x,pf.y,pf.knock);
        schwebe({x:z.x,y:z.y-26,txt:"−"+d,life:.9,crit});
        const fremd=pf.von.tgt&&pf.von.tgt!==z&&!pf.von.tgt.down;
        // GROSSER TREFFER: dieselbe Schwelle wie bei nahschlag() oben (grosserTreffer()) —
        // vorher war ein Geschosstreffer nur bei einem (heute konstant falschen) Krit big,
        // nie bei Schaden. Kein separates Kriterium fuer Fern- vs. Nahkampf noetig.
        // REGRESSION BEHOBEN (TDM-Broadcast-Paket, 07.10., s. Kommentar bei nahschlag() oben):
        // kind="grosserTreffer" stand hier ebenfalls bedingungslos und uebersteuerte stufe=
        // "routine" in feed() fuer JEDEN Geschosstreffer. kind nur noch, wenn die Zeile
        // wirklich ein Banner ist.
        const gross=kampfGrossDrosseln(grosserTreffer(hpVorher,z.hp,d,z.max,crit),false);
        // TON (Fable-Brainstorm 14.11., Punkt 2): dasselbe `gross`-Gate wie bei nahschlag()
        // oben, derselbe Grund (Tongewitter bei hoher Schussfrequenz vermeiden).
        if(gross)sfx(disc,"treffer");
        feed(pf.von.side,pf.von.n+(crit?" trifft "+z.n+" kritisch":" trifft "+z.n)+
          (fremd?" (danebengezielt)":"")+" · "+d,
          gross,undefined,
          gross?"grosserTreffer":undefined,undefined,undefined,"routine");
        if(z.hp===0&&!z.down)schalteAus(z,pf.von);
        pf.tot=true;
        continue;
      }
      pf.x=nx; pf.y=ny; pf.rest-=weg;
      if(pf.rest<=0||pf.x<18||pf.x>W-18||pf.y<18||pf.y>H-18){
        pf.tot=true;
        schwebe({x:pf.x,y:pf.y-10,txt:"daneben",life:.6});
        feedRoutine(pf.von.side,pf.von.n+" schießt daneben.");
      }
    }
    pfeile=pfeile.filter(pf=>!pf.tot);
  }

  // ===================================================================================
  // DIE BEWERTUNG: Tore, Nutzenwert, Hysterese.
  //
  // Drei Stufen, absichtlich getrennt:
  //
  //   1. TORE (hart)      Reichweite, Kosten, Abklingzeit, gueltiges Ziel, Befehlsverbot.
  //                       Was durchfaellt, wird gar nicht bewertet — dann kann der Ticker
  //                       "noch 2,1 s" sagen statt einer Zahl.
  //   2. NUTZENWERT       Was der Skill JETZT einbringt, in der Waehrung der Wechselkurse.
  //                       Ueberschuss zaehlt nicht: Schaden ueber die Rest-Lebenspunkte
  //                       hinaus ist verpufft, Heilung auf einen Vollen fast wertlos.
  //   3. HYSTERESE        Die zuletzt getroffene Wahl bekommt +15 %. Ohne das flattert
  //                       jede Nutzenbewertung zwischen zwei fast gleich guten Optionen —
  //                       der bekannteste Fehlermodus dieses Modells.
  //
  // Und der wichtigste Bauentscheid: DIE TAKTIK IST EIN MULTIPLIKATOR IM SCORE, keine
  // eigene Regel. Damit haelt die Simulation die Tooltips STRUKTURELL ein — es gibt
  // keinen zweiten Codepfad, der ein Versprechen brechen koennte.
  // ===================================================================================

  // Kennzahlen je Skill: Einsaetze, Ziele, wie oft die Entscheidung eng war, und wie
  // lange der Skill vor dem Zuenden bereit lag. Zusammen beantworten sie die Frage
  // "sinnvoll oder nur oft".
  let MESS={};

  // Die alten Kit-Listen zeigen auf die neuen — der schwere Schlag ist dort ein eigener
  // Skill, also hat jedes Kit einen Eintrag mehr.
  const kitVon=(alt)=>!alt?null:(alt===ARCHER?ARCHER2:alt===MATRIARCH?MATRIARCH2:alt===FIGHTER?FIGHTER2:alt);

  // Feste Vergleichsbasis, absichtlich OHNE das echte Tempo der Einheit (TMP 40 ist ein
  // fixer Messwert, kein Attribut-Lookup): dies ist nur der Nenner fuer die MESS-Kennzahl
  // "Skill bereit, aber ungenutzt", nicht die tatsaechliche Abklingzeit — die läuft ueber
  // abkling()/cdKuerzung() und traegt seit 04.09. wieder Tempo, s. dort.
  const grundtaktVon=(u)=>1/(0.5+40/120);

  // REICHWEITE AB KOERPER. Die Zahl aus dem Kit ist der Arm, nicht der Abstand der
  // Fusspunkte — und seit die Entzerrung niemanden mehr in jemand anderem stehen laesst,
  // sind zwei Kaempfer schon 58 px auseinander. Ohne diese Umrechnung waere ein Schlag
  // mit Kit-Reichweite 18 nie wieder gelandet (gemessen: Baumkopf fiel auf 15 %).
  const reichweiteVon=(sk)=>KOERPER_X+((sk.tor&&sk.tor.max)||0);

  // Wen wuerde dieser Skill jetzt treffen?
  function zieleFuer(u,sk,tg){
    if(sk.zielart==="selbst")return [u];
    if(sk.zielart==="verbuendeter"){
      // Die Form gilt auch nach innen. Dieser Zweig gab frueher JEDEN verwundeten
      // Verbuendeten in Reichweite zurueck, egal was in form.typ stand — ein Schild auf
      // "einzel" lag damit auf dem halben Team (gemessen: 3,3 Ziele je Wirken). Schlimmer
      // als die Wirkung war die Bewertung: wirkungswert() rechnete mit denselben drei
      // Zielen und hielt den Schild fuer dreimal so wertvoll, wie die Karte verspricht.
      const max=reichweiteVon(sk);
      const kand=live(u.side).filter(a=>a!==u&&dist(u,a)<=max&&a.hp<a.max);
      if(!kand.length)return [];
      // Einzelziel heisst einer — und zwar der, der es am noetigsten hat.
      if(sk.form.typ==="einzel"){
        let w=kand[0];
        for(const a of kand)if(a.hp/a.max<w.hp/w.max)w=a;
        return [w];
      }
      if(sk.form.typ==="kreis"){
        let best=[];
        for(const z of kand){
          const t=kand.filter(a=>dist(a,z)<=sk.form.radius);
          if(t.length>best.length)best=t;
        }
        return best;
      }
      return kand;
    }
    const feinde=gegner(u);
    const max=reichweiteVon(sk);
    if(!tg||tg.down)return [];
    if(sk.form.typ==="einzel")return dist(u,tg)<=max?[tg]:[];
    if(sk.form.typ==="kreis"){
      // Einschlagpunkt auf jeden Gegner zentriert pruefen, bester Treffersatz gewinnt —
      // hoechstens sechs Pruefungen statt einer Flaechensuche, und deterministisch.
      let best=[];
      for(const z of feinde){
        if(dist(u,z)>max)continue;
        const t=feinde.filter(f=>dist(f,z)<=sk.form.radius);
        if(t.length>best.length)best=t;
      }
      return best;
    }
    if(sk.form.typ==="linie"){
      const ax=tg.x-u.x, ay=tg.y-u.y, L=Math.hypot(ax,ay)||1;
      const w=Math.min(KOERPER_X+sk.form.laenge,L);
      const ex=u.x+ax/L*w, ey=u.y+ay/L*w;
      const auf=FREUNDBESCHUSS?alleLebenden().filter(f=>f!==u):feinde;
      return auf.filter(f=>bahnAbstand(f,u.x,u.y,ex,ey)<sk.form.breite/2);
    }
    return [tg];
  }

  // Was ist eine Wirkung an diesem Ziel wert? Ueberschuss faellt raus.
  function wirkungswert(u,e,ziele,sk){
    const m=e.mult||1, st=e.stoesse||1;
    let w=0;
    for(const z of ziele){
      if(e.art==="schaden"){
        const roh=e.basis*angFaktor(u.ANG)*m*st;
        const d=roh*(100/(100+z.VER));
        w+=Math.min(d,z.hp)*KURS.schaden;          // Overkill zaehlt nicht
      }else if(e.art==="heilung"){
        const heil=e.basis*angFaktor(u.ANG)*m;
        w+=Math.min(heil,z.max-z.hp)*KURS.heilung; // Ueberheilung zaehlt nicht
      }else if(e.art==="schild"){
        // Wert steigt mit der Bedrohung: wie viele Gegner haben dieses Ziel im Visier?
        const jaeger=gegner(u).filter(f=>f.tgt===z).length;
        w+=e.staerke*KURS.schild*(0.4+0.3*jaeger);
      }else if(e.art==="betaeubung"){
        w+=e.dauer*(z.ANG*0.5)*KURS.betaeubung;
      }else if(e.art==="rueckstoss"){
        w+=e.staerke*KURS.rueckstoss;
      }else if(e.art==="unverwundbar"){
        const drauf=gegner(u).filter(f=>dist(u,f)<140).length;
        w+=e.dauer*(20+drauf*18)*KURS.unverwundbar;
      }
    }
    return w;
  }

  // Taktik als Multiplikator. Jeder Faktor hier ist ein Tooltip-Versprechen.
  function taktikFaktor(u,sk,ziele){
    let f=1, grund=[];
    const rolle=sk.ki&&sk.ki.rolle;
    // HALTUNG: ungestuem hebt Angriff, defensiv hebt Schutz und Flucht.
    const ung=(u.selb||50)/100;
    if(rolle==="einzelschaden"||rolle==="flaechenschaden"||rolle==="grundangriff"){
      const k=0.75+ung*0.5; f*=k; if(Math.abs(k-1)>0.08)grund.push("Haltung ×"+k.toFixed(2));
    }else if(rolle==="flucht"||rolle==="rettung"){
      const k=1.25-ung*0.5; f*=k; if(Math.abs(k-1)>0.08)grund.push("Haltung ×"+k.toFixed(2));
    }
    // ZIELPRIORITAET: was der Spieler eingestellt hat, wiegt schwerer.
    if(u.zielP&&ziele.length&&sk.zielart==="gegner"){
      const passt=ziele.some(z=>
        (u.zielP==="heiler"&&z.heiler)||
        (u.zielP==="schwach"&&z.hp/z.max<0.4)||
        (u.zielP==="bedrohung"&&z===gegner(u).reduce((b,x)=>bedrohungVon(x)>bedrohungVon(b)?x:b))||
        (u.zielP==="hinten"&&z.row===2));
      if(passt){f*=1.6;grund.push("Zielpriorität ×1,6");}
    }
    // BEFEHL: "Hinter den Eigenen" verbietet den Sprung nach vorn.
    if(u.ord==="hinter"&&sk.eigenbewegung&&sk.eigenbewegung.typ==="zumZiel"){f*=0.15;grund.push("Befehl ×0,15");}
    if(u.ord==="decken"&&sk.eigenbewegung&&sk.eigenbewegung.typ==="zumZiel"){f*=0.4;grund.push("Befehl ×0,4");}
    return {f,grund};
  }

  // Die abschmelzende Schwelle: ein aufgesparter Skill muss anfangs mehr schlagen als der
  // Grundangriff, und diese Huerde sinkt, je laenger er bereit liegt — und faellt, wenn es
  // eng wird. "Warten" ist damit kein Zustand, sondern ein verlorener Vergleich.
  function schwelleVon(u,sk){
    const m0=(sk.ki&&sk.ki.mindestwert)||0;
    if(!m0)return 0;
    const bereitSeit=u.bereit&&u.bereit[sk.id]||0;
    const aufsparen=(sk.ki&&sk.ki.aufsparen)||0;
    const fenster=4+aufsparen*10;
    let m=m0-(m0-1)*Math.min(1,bereitSeit/fenster);
    if(u.hp/u.max<0.4)m*=0.5;
    return m;
  }

  // AUSFUEHRUNG — ebenfalls generisch. Sie liest dieselben Felder wie die Bewertung,
  // damit kein Skill etwas anderes TUT, als sein Nutzen versprochen hat.
  function fuehreAus(u,wahl,fat,sd){
    const sk=wahl.sk, t=sk.tor||{};
    if(t.mp)u.mp-=t.mp;
    if(t.sp)u.sp-=t.sp;
    u.cds[sk.id]=(t.cd||0)*(1-cdKuerzung(u))/Math.max(.5,fat);
    // Ein Heiler bezahlt jeden Angriff mit seiner Heil-Uhr: entweder oder, nie beides.
    if(u.heiler)u.cd=Math.max(u.cd,abkling(u,GRUNDSCHLAG.cd,fat));
    u.letzterSkill=sk.id;
    if(u.bereit)u.bereit[sk.id]=0;

    // Eigenbewegung
    if(sk.eigenbewegung){
      const z=wahl.ziele[0]||u.tgt;
      let ax=0, ay=0;
      if(z&&z!==u){ax=z.x-u.x; ay=z.y-u.y;}
      else {ax=(u.side%2===0?1:-1); ay=0;}
      const L=Math.hypot(ax,ay)||1;
      const vor=sk.eigenbewegung.typ==="zumZiel"?1:-1;
      let w=sk.eigenbewegung.distanz;
      if(vor>0&&z&&z!==u)w=Math.max(0,Math.min(w,L-u.reichNah*0.8));
      u.x=Math.max(34,Math.min(W-34,u.x+ax/L*w*vor));
      u.y=Math.max(34,Math.min(H-34,u.y+ay/L*w*vor));
    }
    for(const e of sk.wirkung)if(e.art==="unverwundbar")u.invuln=e.dauer;
    // SKILL-SCHWEBETEXT NUR FUER BESONDERE SKILLS (Broadcast-Audit Runde 2, Punkt 13a,
    // 30.09.): vorher feuerte dieser Aufruf fuer JEDE Skill-Ausfuehrung, auch fuer den
    // gewoehnlichen Grundangriff (slash/fslash/shoot, ki.rolle:"grundangriff") -- mit
    // seiner kurzen Abklingzeit (0,3-0,35 s) und bis zu zehn gleichzeitig kaempfenden
    // Einheiten stapelte sich "Paladin Slash (aufgeladen)" & Co. zehnfach uebereinander
    // (Audit Bild 03). Die Kollisionsvermeidung fuer Schwebetexte (labelSchwebeBoxen/
    // floatPositionen in draw(), Phase 5) staffelt sie zwar sauber untereinander statt sie
    // wirklich zu ueberlagern, aendert aber nichts an der schieren MENGE. Reine
    // Haeufigkeits-Drossel an der Quelle statt einer weiteren Kollisionsregel: der
    // Grundangriff bleibt stumm (er zeigt ohnehin schon seinen Schaden als eigener
    // Schwebetext, s. wirkeAus()/hitTeil() unten), jeder BENANNTE Spezial-/Wucht-Skill
    // (Ausweichen, Schild, schwerer Schlag, Sturmangriff, ...) behaelt seinen Namensruf.
    // Reine Anzeige-Haeufigkeit: `sk.ki.rolle` fliesst nirgends in rr()/wert() ein, nur
    // hier in die Sichtbarkeit dieses einen Schwebetexts.
    if(!sk.ki||sk.ki.rolle!=="grundangriff")
      schwebe({x:u.x,y:u.y-30,txt:sk.name,life:1.0,skill:true});

    // Zauberzeit: Wirkung folgt spaeter
    if(t.castzeit){u.cast=sk.id;u.castZiel=wahl.ziele[0]||null;u.castLeft=t.castzeit;u.castZiele=wahl.ziele;return;}
    wirkeAus(u,sk,wahl.ziele,sd);
  }

  // Die Wirkungen selbst — einmal geschrieben, fuer jeden Skill.
  function wirkeAus(u,sk,ziele,sd){
    effektFuer(u,sk,ziele);
    const projTempo=sk.projektil&&sk.projektil.tempo;
    for(const e of sk.wirkung){
      if(e.art==="unverwundbar")continue;
      if(e.art==="schild"){
        for(const z of ziele){z.schild=e.staerke;z.schildT=e.dauer;z.schildVon=u;
          schwebe({x:z.x,y:z.y-34,txt:"+Schild "+e.staerke,life:1.1,heil:true});
          feedRoutine(u.side,u.n+" segnet "+(z===u?"sich selbst":z.n)+" — Schild "+e.staerke+" für "+e.dauer+" s.");}
        continue;
      }
      if(e.art==="heilung"){
        for(const z of ziele){const h=Math.round(e.basis*angFaktor(u.ANG)*(e.mult||1));
          const echt=Math.min(h,z.max-z.hp); z.hp=Math.min(z.max,z.hp+h); u.st.heal+=echt;
          gegenZaehler(u,z.n,"heil",echt);
          schwebe({x:z.x,y:z.y-26,txt:"+"+h,life:.95,heil:true});
          feedRoutine(u.side,u.n+" heilt "+z.n+" · "+h);}
        continue;
      }
      if(e.art==="schaden"){
        const n=e.stoesse||1;
        if(projTempo){
          const tg=ziele[0]; if(!tg)continue;
          const flug=dist(u,tg)/projTempo, vor=1;
          for(let i=0;i<n;i++){
            const zx=tg.x+(tg.vx||0)*flug*vor, zy=tg.y+(tg.vy||0)*flug*vor;
            const streu=0;
            const a=Math.atan2(zy-u.y,zx-u.x)+(rr()*2-1)*streu;
            const kn=(sk.wirkung.find(x=>x.art==="rueckstoss")||{}).staerke||0;
            pfeile.push({x:u.x,y:u.y,vx:Math.cos(a)*projTempo,vy:Math.sin(a)*projTempo,
              von:u,side:u.side,roh:e.basis*angFaktor(u.ANG)*(e.mult||1),knock:kn,
              verzug:i*0.09,rest:reichweiteVon(sk)*1.4,skill:sk.name});
          }
          u.lunge=0.16;
        }else{
          const kn=(sk.wirkung.find(x=>x.art==="rueckstoss")||{}).staerke||0;
          const bet=(sk.wirkung.find(x=>x.art==="betaeubung")||{}).dauer||0;
          for(const z of ziele){
            nahschlag(u,z,{basis:e.basis},(e.mult||1),kn,ziele.length>1?sk.name:null,sd);
            // Betaeubungswiderstand ebenso — der Bullbreaker hat 40 %, und das stand
            // bisher nur auf seiner Karte, nicht in der Arena.
            const betEff=bet*(1-betWiderstand(z));
            if(betEff>0.01&&!z.down){z.stun=Math.max(z.stun,betEff);u.st.cc+=betEff;gegenZaehler(u,z.n,"cc",betEff);
              schwebe({x:z.x,y:z.y-40,txt:"betäubt",life:.9});}
          }
          u.lunge=0.2;
        }
      }
    }
  }

  function waehleSkill(u,tg,fat){
    if(!u.skills||!u.skills.length)return null;
    const kandidaten=[];
    let grundwert=0;
    for(const id of u.skills){
      const sk=SKILLS[id]; if(!sk||!sk.wirkung)continue;
      const t=sk.tor||{};
      // --- TORE ---
      if((u.cds[id]||0)>0)continue;
      if(t.mp&&u.mp<t.mp)continue;
      if(t.sp&&u.sp<t.sp)continue;
      if(t.bedraengt&&!gegner(u).some(f=>dist(u,f)<t.bedraengt))continue;
      const ziele=zieleFuer(u,sk,tg);
      if(!ziele.length)continue;
      if(t.min&&tg&&dist(u,tg)<t.min)continue;
      // --- NUTZENWERT ---
      let w=0;
      for(const e of sk.wirkung)w+=wirkungswert(u,e,ziele,sk);
      if(sk.eigenbewegung)w+=sk.eigenbewegung.distanz*KURS.bewegung;
      // Kosten daempfen, statt zu verbieten
      const kost=(t.mp?t.mp/Math.max(1,u.mpMax):0)+(t.sp?t.sp/Math.max(1,u.spMax):0);
      w/=(1+kost);
      const tk=taktikFaktor(u,sk,ziele);
      w*=tk.f;
      // Hysterese: an der zuletzt getroffenen Wahl festhalten, solange sie taugt.
      if(u.letzterSkill===id)w*=1.15;
      // Zeitkosten: was blockiert er?
      const zeit=Math.max((t.cd||0),grundtaktVon(u))+(t.castzeit||0);
      const jeSek=w/zeit;
      if((sk.ki&&sk.ki.rolle)==="grundangriff")grundwert=Math.max(grundwert,jeSek);
      kandidaten.push({sk,id,w,jeSek,ziele,gruende:tk.grund,zeit});
    }
    if(!kandidaten.length)return null;
    // Aufgesparte Skills muessen die Schwelle gegen den Grundangriff nehmen.
    const zulaessig=kandidaten.filter(k=>{
      const m=schwelleVon(u,k.sk);
      return !m||!grundwert||k.jeSek>=grundwert*m;
    });
    const feld=zulaessig.length?zulaessig:kandidaten.filter(k=>(k.sk.ki&&k.sk.ki.rolle)==="grundangriff");
    if(!feld.length)return null;
    // Bester Nutzen je Sekunde; Gleichstand bricht der feste Rang im Kit.
    feld.sort((a,b)=>(b.jeSek-a.jeSek)||((a.sk.rang||9)-(b.sk.rang||9)));
    const sieger=feld[0], zweiter=feld[1]||null;
    sieger.abstand=zweiter?(sieger.jeSek-zweiter.jeSek)/Math.max(1e-6,sieger.jeSek):1;
    sieger.zweiter=zweiter;
    return sieger;
  }

  // Fuer die Serie: derselbe Schritt, aber ohne Ticker und Schwebeschrift — sonst kostet
  // eine Serie mehr Zeit im DOM als in der Simulation.
  function stepSimStumm(dt){ stumm=true; try{ stepSim(dt); } finally { stumm=false; } }

  // ===================================================================================
  // FUEHRUNG — wofuer Charisma da ist.
  //
  // Charisma traegt 10 % zum TDM-Wert bei und speiste bis hierher NICHTS: keinen der
  // sechs Kampfwerte, kein Mana. Ein Spieler wurde also fuer etwas bezahlt, das die Arena
  // nicht ausdruecken konnte. Baumkopf hat mit 75 die hoechste Charisma im Kader — ein
  // Zehntel seiner 81 hing an einem Wert ohne Wirkung.
  //
  // (Zur Klarstellung, weil ich es vorher falsch gesagt habe: Geist ist NICHT tot. Er
  // speist Mana zu 45 %, und Mana wird im Kampf ausgegeben. Meine Pruefung hatte nur die
  // sechs Kampfwerte angesehen und Mana uebergangen.)
  //
  // Charisma ist kein Kampfwert und soll auch keiner werden — es waere weder Schaden noch
  // Panzerung. Es ist eine FUEHRUNGSGROESSE: wer sie hat, haelt die Linie zusammen. Dafuer
  // gibt es bereits eine Stellschraube, die Formationstreue, an der die Leine haengt
  // (leine = 40 + (100 - form) * 3,4). Fuehrung hebt sie, statt einen zweiten Mechanismus
  // danebenzustellen.
  //
  // Wer fuehrt, haengt am Slot: Shotcaller und Rally Point sind ausdruecklich die
  // Kommandorollen ("Ordnet den Fight ueber Intelligence und Charisma", "Hebt
  // Team-Momentum ueber Spirit und Charisma"). Wer dort steht, zaehlt voll; alle anderen
  // halb — Charisma wirkt auch ohne Kommandoposten, aber schwaecher.
  //
  // Und es haengt am LEBEN: faellt der Kommandeur, faellt die Fuehrung mit ihm. Damit wird
  // Charisma taktisch — man kann den Shotcaller des Gegners ausschalten und ihm damit die
  // Ordnung nehmen.
  const KOMMANDOSLOT=new Set(["shotcaller","rallypoint"]);
  function fuehrungVon(seite){
    let best=0, wer=null;
    for(const u of live(seite)){
      const gewicht=KOMMANDOSLOT.has(u.slot)?1:0.5;
      const w=(u.charisma||0)*gewicht;
      if(w>best){best=w;wer=u;}
    }
    return {wert:best, wer};
  }
  // Die Fuehrung wird einmal je Bild bestimmt, nicht je Einheit — sonst kostet sie
  // unnoetig, und ein Wechsel waere nicht meldbar.
  let FUEHRUNG={0:{wert:0,wer:null},1:{wert:0,wer:null}};
  function aktualisiereFuehrung(dt){
    // POD (02.11.): je Seite, N=kampfSeitenN() — im Duell wie vorher [0,1].
    for(let seite=0;seite<kampfSeitenN();seite++){
      if(!FUEHRUNG[seite])FUEHRUNG[seite]={wert:0,wer:null};
      const neu=fuehrungVon(seite), alt=FUEHRUNG[seite];
      if(alt.wer&&alt.wer!==neu.wer&&alt.wer.down)
        feedEreignis(seite,alt.wer.n+" ist raus — die Ordnung bricht.");
      FUEHRUNG[seite]=neu;
      // WER FUEHRT, LEISTET ETWAS — und bis hierher sah die Wertung davon nichts.
      // Genau dieselbe Luecke hatten die Tanks, bis "verhindert" dazukam: Baumkopf haelt
      // mit seiner Charisma die Linie zusammen, und in seiner Leistung stand trotzdem nur,
      // was er selbst geschlagen hat. Also wird Fuehrung erfasst wie Schaden oder Heilung:
      // Staerke mal Zeit, in der er sie getragen hat.
      if(neu.wer&&dt)neu.wer.st.fuehrung+=neu.wert*dt;
    }
  }
  // Formationstreue plus Fuehrung, gedeckelt. Der Faktor 0,35 heisst: eine Charisma von
  // 75 auf dem Kommandoposten bringt rund 26 Punkte Formationstreue und verkuerzt die
  // Leine damit um etwa 90 Pixel.
  const formMitFuehrung=(u)=>Math.min(100,(u.form||0)+FUEHRUNG[u.side].wert*0.35);

  // KAMPF_SUDDEN_DEATH_T — ausgelagert (ARENA-ZEIT-FIX, 27.09.) aus den beiden Stellen, die
  // vorher je eine eigene rohe "50" trugen (der Schadens-/Tempozuschlag hier unten und die
  // Phasenanzeige in updateHud()). Bleibt eine reine Simulationssekunden-Schwelle, an der
  // Spiellogik aendert sich nichts — neu ist nur, dass das HTML-Label ".hpbars .sd" (vorher
  // fest "Sudden Death 0:50") jetzt denselben Wert mit `zeitFaktor()` skaliert, um die fuer
  // die jeweils gewaehlte Disziplin tatsaechliche Uhrzeit zu zeigen: TDM (Faktor 1,88) rund
  // 1:34, Battlefield (Faktor 5,00) rund 4:10 — vorher stand ueberall dieselbe Zahl.
  const KAMPF_SUDDEN_DEATH_T=50;

  function stepSim(dt){
    if(istFeldspiel(disc))return stepFeldspiel(dt);
    if(istBuehne(disc))return stepBuehne(dt);
    if(istBahn(disc))return stepSpurt(dt);
    aktualisiereFuehrung(dt);
    if(done)return;
    // TDM-GEFECHT (Verdrahtung 11.11.): das Gefecht steht fest, die Arena spielt es nur ab
    // (tdmReplaySchritt, s. dort) -- dasselbe Abfang-Muster wie Battlefields KP.pod.replay
    // direkt darunter. `tdmReplay` gibt es nur, wenn build()s TDM-Zweig die Rollenauswahl zu
    // zwei nichtleeren Seiten aufloesen konnte (s. tdmDuellRoster/tdmReplayStarten) -- sonst
    // bleibt `U` leer und der alte Zweig unten wird (wirkungslos, weil `U` dann leer ist)
    // trotzdem erreicht, statt dass hier ein Fehler entsteht.
    if(tdmReplayAktiv()){ tdmReplaySchritt(dt); return; }
    t+=dt;
    // BATTLEFIELD-POD (02.11. abends): das Gefecht je Ort steht fest, die Arena spielt es nur ab
    // (bfPodReplaySchritt). KP.pod gibt es nur im Pod — das Duell laeuft unveraendert weiter unten.
    if(KP&&KP.pod&&KP.pod.replay){ bfPodReplaySchritt(dt); return; }
    // ZIELANSAGE: die Sperre laeuft in KAMPFZEIT, nicht in Echtzeit — sonst haette das
    // Tempo (1x/2x/4x) heimlich Einfluss darauf, wie oft man eingreifen darf.
    if(KFOKUS_CD>0)KFOKUS_CD=Math.max(0,KFOKUS_CD-dt);
    // Faellt der Angesagte, endet die Ansage von selbst. Sie bleibt NICHT als toter
    // Verweis stehen — sonst zeigte die Zeile unter der Kaderleiste weiter auf eine
    // Leiche, und der naechste Klick haette gegen ein unsichtbares Ziel zu kaempfen.
    if(KFOKUS!=null&&!kfZiel()){
      const gefallen=U.find(x=>x.id===KFOKUS);
      KFOKUS=null;
      if(gefallen)feedEreignis(0,"Zielansage erledigt: "+gefallen.n+" ist unten.");
    }
    // TDM-RESPAWN (s. schalteAus/reviveUnit/TDM_RESPAWN_SEK oben): VOR der Kontakt- und
    // Zielwahl-Berechnung weiter unten, damit ein frisch respawnter Kaempfer noch im selben
    // Bild mitspielt statt eine Zeitscheibe zu verpassen. `downBis` ist ausserhalb von TDM
    // nie gesetzt (schalteAus setzt es nur dort) — die Schleife ist fuer Mini-DM/Battlefield
    // deshalb ein no-op, ohne extra Disziplin-Abfrage noetig.
    for(const u of U)if(u.down&&u.downBis!=null&&t>=u.downBis)reviveUnit(u);
    const sd=t>KAMPF_SUDDEN_DEATH_T?1+(t-KAMPF_SUDDEN_DEATH_T)*0.06:1;
    // ENDSPIEL: sobald eine Seite hoechstens noch zwei Leute hat, ist Deckung halten
    // sinnlos. Wer dann noch auf seinem Posten steht, waehrend nebenan abgeraeumt wird,
    // hilft niemandem — das war der Gegner, der am Ende nur herumstand.
    const endspiel=live(0).length<=2||live(1).length<=2;

    // SAMMELN, DANN GEMEINSAM REIN.
    //
    // Gemessen: fuenf Flankierer, die einzeln losmarschieren, laufen einer nach dem anderen
    // in Buttercups Schussfeld. Sie kam mit 100 % Leben und vier Ausschaltungen aus dem
    // Kampf — der Plan war richtig, die Ausfuehrung hat ihn umgebracht. Ein Umgehen ist nur
    // dann etwas wert, wenn es GEMEINSAM ankommt. Also warten die Flankierer am Rand, bis
    // genug von ihnen da sind, und gehen dann zusammen rein. Spaetestens nach 20 s reicht
    // es: laenger zu warten verschenkt den Kampf an die Mitte.
    for(const seite of[0,1]){
      if(freigabe[seite])continue;
      const fl=live(seite).filter(u=>u.ord==="flanke");
      if(!fl.length){freigabe[seite]=true;continue;}
      const tief=fl.filter(u=>seite===0?u.x>MID+180:u.x<MID-180);
      if(fl.length<=1||tief.length>=Math.ceil(fl.length*0.7)||t>20){
        freigabe[seite]=true;
        feed(seite,fl.length>1?fl.length+" gehen gemeinsam in die Flanke.":"Die Flanke geht rein.");
      }
    }

    // STEHT UEBERHAUPT JEMAND IM KONTAKT? Einmal je Bild fuer die ganze Seite, nicht je Kopf.
    //
    // Das ist die Notbremse hinter dem Reihenanker: solange irgendeiner der Eigenen in
    // Schlagweite eines Gegners steht, LAEUFT der Kampf, und die Hinteren haben einen Grund
    // zu warten — genau dafuer stehen sie hinten. Steht niemand im Kontakt, wartet die
    // Mannschaft auf nichts, und dann darf die Aufstellung sie nicht laenger festhalten.
    //
    // Bewusst auf SEITENEBENE und nicht je Einzelnem: fragte man jeden fuer sich („habe ich
    // selbst einen Gegner in Reichweite?"), waere schon der Anmarsch ein Patt — in den ersten
    // Sekunden hat NIEMAND jemanden in Reichweite, und die ganze Formation loeste sich auf,
    // bevor sie einmal getroffen haette. Die beiden Fronten starten 280 px auseinander
    // (homeFor, Spalten MID∓140) und beruehren sich nach rund einer Sekunde, also lange vor
    // den 4,5 s, nach denen der Offensivzwang greift.
    const kontakt=[false,false,false,false];
    for(const a of U){
      if(a.down||kontakt[a.side])continue;
      if(gegner(a).some(f=>dist(a,f)<=a.reach))kontakt[a.side]=true;
    }

    for(const u of U){
      if(u.down)continue;
      const fat=t>35?Math.max(0.55,1-(100-u.AUS)*0.0011*(t-35)):1;

      // BETAEUBT. Nichts geht mehr — kein Schritt, kein Schlag, kein Zauber. Nur die Uhren
      // laufen weiter, sonst waere eine Betaeubung auch noch ein Geschenk an den Getroffenen.
      if(u.stun>0){
        u.stun-=dt;
        u.cd-=dt; u.mp=Math.min(u.mpMax,u.mp+u.mpReg*dt); u.sp=Math.min(u.spMax,u.sp+u.spReg*dt);
        for(const k in u.cds)u.cds[k]=Math.max(0,u.cds[k]-dt);
        if(u.invuln>0)u.invuln-=dt;
        if(u.wurzel>0)u.wurzel-=dt;
        if(u.lunge>0)u.lunge-=dt;
        if(u.dodge>0)u.dodge-=dt;
        if(u.schildT>0){u.schildT-=dt;if(u.schildT<=0){u.schild=0;u.schildVon=null;}}
        continue;
      }

      // SELBSTERHALTUNG — aber rollengerecht. Ein Rueckzug, der jemanden dauerhaft aus dem
      // Kampf nimmt, ist wertlos: der Spieler will ueberleben UND danach wieder wirken.
      //
      //   Nahkampf  -> kurzes Loesen (1,2 s), dann wieder ran. Bricht frueher ab, wenn die
      //                Bedrohung ohnehin weg ist.
      //   Fernkampf -> darf sich richtig loesen und schiesst dabei weiter (Kiten). Nur wer
      //                Reichweite hat, gewinnt durch Abstand etwas.
      //   Heiler    -> zieht sich NIE ganz zurueck, sondern bleibt in Heilreichweite bei der
      //                Gruppe. Sonst heilt er niemanden mehr und ist genauso nutzlos.
      const schwelle=u.selb/280;
      if(u.rtCd>0)u.rtCd-=dt;
      if(u.retreat<=0&&u.rtCd<=0&&u.hp/u.max<schwelle&&u.selb>25&&!u.heiler){
        u.retreat=u.fern?2.2:1.2; u.rtBis=u.retreat; u.tgt=null;
        feed(u.side,u.n+(u.fern?" geht auf Abstand und schießt weiter.":" löst sich kurz aus dem Kampf."));
      }
      if(u.retreat>0){
        u.retreat-=dt;
        // Frueher zurueck ins Gefecht, wenn ohnehin niemand mehr dranhaengt.
        // Fruehestens nach der halben Zeit abbrechen — sonst flattert es zwischen
        // Loesen und Angreifen hin und her.
        if(!u.fern&&u.retreat<u.rtBis*0.5&&!gegner(u).some(f=>dist(u,f)<120))u.retreat=0;
        if(u.retreat<=0){u.rtCd=7;feed(u.side,u.n+" greift wieder an.");}
      }

      // Schild laeuft ab.
      if(u.schildT>0){u.schildT-=dt;if(u.schildT<=0){u.schild=0;u.schildVon=null;}}

      // OFFENSIVZWANG. Zwei Faelle, in denen Stellungsbefehle nichts mehr wert sind:
      // wer laenger als 3,5 s ueberhaupt kein Ziel hatte, und das Endspiel.
      // Ein Flankierer, der noch laeuft, ist nicht untaetig — er ist unterwegs.
      const flankeUnterwegs=u.ord==="flanke"&&(!freigabe[u.side]||!(u.side===0?u.x>MID+180:u.x<MID-180));
      // DRITTER FALL, neu: er HAT ein Ziel, kommt aber nicht heran, weil die eigene Leine
      // ihn haelt (u.leineHielt, weiter unten im selben Takt gesetzt — also aus dem Vorbild,
      // ein Sechzigstel alt) UND auf seiner Seite steht niemand im Kontakt. Fuer die Stellung
      // ist das derselbe Zustand wie gar kein Ziel: er richtet nichts aus, und die Formation
      // schuetzt niemanden mehr, weil es nichts zu schuetzen gibt. Ohne diese Zeile koennte
      // der Reihenanker eine Mannschaft dauerhaft hinten parken, wenn der Gegner seinerseits
      // nicht kommt — ein Patt, das kein Spieler sehen will. Mit ihr greift nach 4,5 s
      // derselbe Offensivzwang wie bisher, samt derselben Meldung im Ticker.
      const wirkungslos=u.leineHielt&&!kontakt[u.side];
      if((!u.tgt||wirkungslos)&&u.retreat<=0&&!flankeUnterwegs)u.leer+=dt;else u.leer=0;
      const zwangVor=u.zwang;
      // DOMINATION (KP, nur Battlefield): kein Offensivzwang. Wer keinen Gegner hat, hat
      // trotzdem einen Auftrag — seinen Ort. Vorher machte `endspiel` (live<=2) bei 2 gegen 2
      // JEDEN ab Sekunde 0 zum nearest(foes)-Jaeger: ein Deathmatch mit Punkt als Kulisse.
      u.zwang=!KP&&(endspiel||u.leer>4.5);
      dominationTakt(u,dt);
      if(u.zwang&&!zwangVor)feed(u.side,u.n+" lässt die Stellung sein und sucht den Kampf.");

      // ZIELWECHSEL: wie oft neu geschaut wird, haengt am Opportunismus.
      // Wer im Durchbruch ist, schaut NICHT neu — genau darin besteht der Durchbruch.
      u.reev-=dt;
      if(!u.tgt||u.tgt.down||((u.reev<=0||u.retreat>0)&&!u.durch)){
        u.tgt=chooseTarget(u);
        u.reev=0.35+(100-u.opp)/100*2.4;
      }

      // DURCHBRUCH-ERKENNUNG: wer dasselbe Ziel seit ueber 3 s vor Augen hat und immer
      // noch nicht heran ist, wird abgefangen. Ab dann ignoriert er die Stoerer UND die
      // eigene Formationsleine. Abfangen bleibt moeglich — es kostet ihn Leben, aber es
      // haelt ihn nicht mehr auf.
      // Der Durchbruch gilt fuer EIN Ziel. Er endet, wenn dieses Ziel wechselt oder faellt —
      // nicht, sobald der Abstand einmal kurz stimmt. Sonst flackert er im Takt der
      // Rueckstoesse hin und her und ueberschwemmt den Ticker.
      if(u.tgt&&u.tgt===u.tgtVor)u.zielSeit+=dt;
      else{u.zielSeit=0;u.tgtVor=u.tgt;u.durch=false;u.durchAn=false;}
      const weitWeg=u.tgt&&!u.tgt.down&&dist(u,u.tgt)>u.reach*1.4;
      if(!u.tgt||u.tgt.down||u.retreat>0)u.durch=false;
      // WIE LANGE JEMAND DRANBLEIBT, BEVOR ER DURCHGEHT, ist eine Frage seiner Bindung.
      // Der Unbeirrte laesst sich nach anderthalb Sekunden nicht mehr aufhalten; der
      // Opportunist probiert es fuenfeinhalb Sekunden und nimmt lieber, was vor ihm steht.
      // Genau deshalb steht die Bindung in der Aufstellung: sie entscheidet, ob eine
      // Flanke unbedingt durchkommen will oder unterwegs Beute macht.
      const durchAb=1.5+u.opp/100*4;
      // Ein Opportunist geht nicht durch, solange direkt vor ihm etwas Angeschlagenes steht.
      const beuteDa=u.opp>=60&&gegner(u).some(f=>dist(u,f)<100&&f.hp/f.max<0.45);
      // ... und niemand geht durch, den gar niemand aufhaelt (s. versperrt oben). Sonst ist
      // "Durchbruch" nur der Name dafuer, dass einer seine eigene Reihe verlaesst.
      if(u.zielSeit>durchAb&&weitWeg&&!beuteDa&&versperrt(u)){
        u.durch=true;
        if(!u.durchAn){u.durchAn=true;feed(u.side,u.n+" ignoriert die Störer und geht auf "+u.tgt.n+" durch.");}
      }

      // ABGEFANGEN. Wer in Schlagweite eines Gegners steht, ist an ihn GEBUNDEN. Er darf
      // trotzdem weitergehen — aber nicht umsonst: beim Loesen kassiert er einen
      // Trennschlag. Damit ist das Durchbrechen endlich eine Entscheidung mit Preis statt
      // eines Freifahrtscheins.
      //
      // Ob jemand stehenbleibt oder weitergeht, sagt seine BINDUNG. Der Opportunist stellt
      // sich dem, der ihn abfaengt; der Unbeirrte laeuft weiter und nimmt den Schlag mit.
      if(u.cdTrenn>0)u.cdTrenn-=dt;
      u.bindAn=gegner(u).find(f=>!f.fern&&dist(u,f)<=f.reichNah*1.15)||null;
      if(u.bindAn&&!u.durch&&u.retreat<=0&&u.tgt!==u.bindAn&&u.opp>=55){
        if(u.tgt!==u.bindAn)feedRoutine(u.side,u.n+" wird von "+u.bindAn.n+" gestellt und nimmt den Kampf an.");
        u.tgt=u.bindAn; u.reev=0.6;
      }

      const tg=u.tgt;

      // ZIEL DER BEWEGUNG
      let gx,gy;
      // u.side%2: im Pod stehen Seite 0/2 links, 1/3 rechts (bfPodHome) — im Duell dasselbe wie side===0.
      if(u.retreat>0){ gx=u.side%2===0?u.hx-90:u.hx+90; gy=u.hy; }
      else if(tg){ gx=tg.x; gy=tg.y; }
      else if(KP&&u.kpZiel!=null){
        // ZUM GEWAEHLTEN ORT, nicht auf seinen Mittelpunkt: jeder auf seinen eigenen Platz im
        // Kreis (Winkel aus der id), damit sich drei Eigene dort nicht ineinander schieben.
        const o=KP.orte[u.kpZiel], wkl=(u.id*2.399)%6.283, rr2=KP.radius*0.45;
        gx=o.x+Math.cos(wkl)*rr2; gy=o.y+Math.sin(wkl)*rr2;
      }
      else if(u.ord==="flanke"){ gx=u.side===0?MID+340:MID-340; gy=u.y<H/2?46:H-46; }
      else {
        // INTRINSISCHE MOTIVATION: auch ohne Ziel geht es nach vorn. „Formation halten"
        // heisst mit der Linie vorruecken, nicht stehenbleiben.
        gx=u.side===0?MID-40:MID+40; gy=u.hy;
      }

      // FORMATIONSTREUE: je hoeher, desto naeher bleibt er der eigenen Linie.
      // "Verfolgen" hebt sie ausdruecklich auf — so steht es auch im Tooltip.
      const front=teamFront(u.side);
      // "Flanke" ist genau wie "Verfolgen" ein Befehl, der die Linie ausdruecklich verlaesst —
      // sonst waere er keiner. Vorher hing die Leine auch an ihm: die Flankierer sind nie
      // aussen herum gekommen, weil die eigene Mitte sie zurueckgehalten hat. Der Tooltip
      // versprach den Weg um das Feld, die Simulation lieferte Zappeln neben der Front.
      u.leineHielt=false;
      // DOMINATION: keine Leine — die drei Orte liegen 300 px auseinander, eine Linie gibt es
      // dort nicht. Der Ort ist der Anker (s. oben), nicht die Reihe.
      if(!KP&&u.ord!=="verfolgen"&&u.ord!=="flanke"&&u.retreat<=0&&!u.durch&&!u.zwang){
        const leine=40+(100-formMitFuehrung(u))*3.4;
        // Der Anker ist die eigene REIHE, nicht mehr die eine Linie fuer alle (s.
        // reihenAnker oben): Reihe 0 haelt die Linie, jede weitere ihren Abstand dahinter.
        // Die Leinenlaenge selbst bleibt unveraendert, und damit bleibt auch die Rangfolge
        // der Befehle erhalten: wer "eigenmaechtig" aufgestellt ist, hat mit 380 px so viel
        // Spiel, dass ihn auch der Reihenversatz nicht bindet, wer "dicht" steht, mit 40 px
        // fast keines. Der Zusammenhalt bleibt die Stellschraube, ueber die Formation
        // entschieden wird — die Reihe sagt jetzt nur noch, WORAN die Leine haengt.
        const anker=front+reihenAnker(u);
        if(Math.abs(gx-anker)>leine){ gx=anker+Math.sign(gx-anker)*leine; u.leineHielt=true; }
      }

      // "HINTER DEN EIGENEN": nie ueber die vorderste eigene Einheit hinaus.
      // Seitlich ausweichen bleibt erlaubt — genau das, was der Tooltip verspricht.
      //
      if(!KP&&u.ord==="hinter"&&u.retreat<=0&&!u.zwang){
        const vorderste=live(u.side).reduce((b,x)=>((u.side===0?x.x>b.x:x.x<b.x)?x:b),u);
        if(vorderste!==u){
          if(u.side===0)gx=Math.min(gx,vorderste.x-26);
          else gx=Math.max(gx,vorderste.x+26);
        }
      }

      // "RUECKEN DECKEN": bleibt in der eigenen Haelfte, auch beim Verfolgen eines Eindringlings.
      if(!KP&&u.ord==="decken"&&u.retreat<=0&&!u.zwang){
        if(u.side===0)gx=Math.min(gx,MID-30); else gx=Math.max(gx,MID+30);
      }

      // HEILER positionieren sich hinter der eigenen Gruppe, aber IN Heilreichweite.
      // (Domination: auch ein Heiler geht auf seinen Ort — dort stehen die, die er heilt, und
      // er erobert/haelt mit wie jeder andere.)
      if(!KP&&u.heiler&&u.retreat<=0){
        const eigene=live(u.side).filter(a=>a!==u);
        if(eigene.length){
          const cx=eigene.reduce((a,x)=>a+x.x,0)/eigene.length;
          const cy=eigene.reduce((a,x)=>a+x.y,0)/eigene.length;
          const zurueck=u.side===0?-55:55;
          gx=cx+zurueck; gy=cy;
        }
      }

      // FERNKAEMPFER halten ihre Schussdistanz statt heranzulaufen — und weichen zurueck,
      // wenn jemand zu nah kommt. Das ist der sichtbare Unterschied zum Nahkaempfer.
      if(u.fern&&tg&&!tg.down&&u.retreat<=0){
        const d0=dist(u,tg), soll=u.reach*0.72;
        if(d0<soll*0.42){ gx=u.x+(u.x-tg.x); gy=u.y+(u.y-tg.y); }
        else if(d0<=soll){ gx=u.x; gy=u.y; }
      }
      const dx=gx-u.x,dy=gy-u.y,L=Math.hypot(dx,dy)||1;
      const inRange=tg&&!tg.down&&dist(u,tg)<=u.reach&&!u.skills;
      // Wer eine Waffe mit Reichweite fuehrt (Hammer statt Faust), bleibt auf Schlagdistanz
      // stehen, statt in sein Ziel hineinzulaufen.
      const haltAbstand=u.skills&&!u.fern&&tg&&!tg.down&&dist(u,tg)<=u.reichNah*0.85;
      u.vx=0; u.vy=0;
      // WER SCHIESST, STEHT.
      //
      // Vorher lief Buttercup und schoss im selben Bild. Ein Fernkaempfer mit gleichem
      // oder besserem Tempo war damit fuer jeden Nahkaempfer unerreichbar — Skarn hat sie
      // ueber den ganzen Kampf gejagt und kein einziges Mal getroffen. Das ist kein
      // Balancing-Problem, das ist ein fehlendes Spielsystem: Kiten muss eine ENTSCHEIDUNG
      // sein (laufen ODER schiessen), sonst ist es geschenkt.
      //
      // Die Zielzeit steht am Skill (Shoot: 0,25 s) und ist damit dieselbe Zahl, die im
      // Tooltip auftaucht. Waehrend eines Zaubers steht er ohnehin.
      if(u.wurzel>0)u.wurzel-=dt;
      const festgenagelt=u.wurzel>0||!!u.cast;
      if(!inRange&&!haltAbstand&&!festgenagelt&&L>3){
        // LAUFTEMPO AUF DER SKALA DER KLASSENKARTEN.
        //
        // Vorher: 40 + TMP*1,4. Das gab bei TMP 7 rund 50 px/s und bei TMP 81 rund 153 —
        // eine Spanne von Faktor 3,1 ueber ein Feld von tausend Pixeln. Gemessen hiess das
        // fuer Lava Golem (Speed 1, Dexterity 2, also TMP 7): neun Sekunden allein fuer den
        // Anmarsch, nie ein Nachsetzen, und 95 statt rechnerisch moeglicher 357 Punkte
        // Schaden — 27 %. Mit gleichem Lauftempo fuer alle waren es 711. Ein Spieler, den
        // die TDM-Wertung mit 63,2 fuehrt, war in meiner Arena eine Statistenrolle.
        //
        // Die Karten geben die richtige Spanne vor: SPD laeuft ueber ALLE 35 Archetypen
        // und ALLE Stufen von 91 bis 260, also Faktor 2,9 — und innerhalb einer Stufe nur
        // rund 1,5. Meine 3,1 lagen darueber, und zwar bei jedem Vergleich.
        //
        // Also dieselbe Abbildung: TMP 0 auf 91, TMP 100 auf 260, dann auf unsere Pixel
        // umgerechnet, sodass TMP 50 weiterhin genau die bisherigen 110 px/s ergibt. Nichts
        // wird schneller oder langsamer in der Mitte — nur die Enden ruecken zusammen.
        const v=(KARTEN_SPD.fuss+u.TMP*KARTEN_SPD.je)*fat*(u.retreat>0?1.25:1)*dt;
        let ux=dx/L,uy=dy/L;
        if(u.ord==="flanke"&&!tg&&u.retreat<=0){const edge=u.y<H/2?46:H-46;uy=(edge-u.y)/60;}
        const sx=ux*Math.min(v,L),sy=uy*Math.min(v,L);
        const b=u.bindAn;
        const vorher=b?dist(u,b):0;
        u.x+=sx;u.y+=sy;
        // TRENNSCHLAG: er hat sich gerade aus der Schlagweite geloest. Das kostet.
        // Halber Schaden, kein Rueckstoss, und drei Sekunden lang nicht noch einmal —
        // sonst wird aus einem Preis eine Mauer, durch die niemand mehr kommt.
        if(b&&!b.down&&b.stun<=0&&b.cdTrenn<=0&&vorher<=b.reichNah*1.15&&dist(u,b)>b.reichNah*1.15){
          b.cdTrenn=3;
          const sk=(b.skills&&b.skills.includes("fslash"))?SKILLS.fslash
                 :(b.skills&&b.skills.includes("slash"))?SKILLS.slash:GRUNDSCHLAG;
          nahschlag(b,u,sk,0.5,0,"Trennschlag",sd);
        }
        // Die tatsaechliche Geschwindigkeit — daraus halten Schuetzen vor.
        u.vx=sx/dt; u.vy=sy/dt;
        u.y=Math.max(34,Math.min(H-34,u.y));u.x=Math.max(34,Math.min(W-34,u.x));
      }
      // ENTZERRUNG — jetzt gegen JEDEN, nicht nur gegen die eigenen Leute.
      //
      // Vorher galt sie nur innerhalb einer Mannschaft, mit 34 px. Ein Icon ist aber 40 px
      // breit, sein Lebensbalken 44, und darunter stehen noch Name und Befehl: der echte
      // Platzbedarf ist rund 44 breit und 75 hoch. Angreifer und Verteidigter standen
      // deshalb regelmaessig ineinander, und genau dann sieht man nicht mehr, wer wo steht —
      // was den ganzen Sinn einer Aufstellung aufhebt.
      //
      // Der Abstand ist RECHTECKIG, weil die Icons rechteckig sind. Ein elliptischer liess
      // Diagonalen zu, die trotzdem sichtbar ueberlappten (gemessen 5,5 % der Paare, bis zu
      // 25 px Ueberdeckung). Aufgeloest wird ueber die kuerzere der beiden Achsen — so
      // weicht man zur Seite aus, wenn man nebeneinander steht, und nach oben oder unten,
      // wenn man voreinander steht. Zwei Kaempfer stehen damit voreinander wie zwei
      // Modelle, nicht uebereinander wie zwei Sticker.
      for(const a of U){
        if(a===u||a.down)continue;
        const dx=u.x-a.x, dy=u.y-a.y;
        const ueX=KOERPER_X-Math.abs(dx), ueY=KOERPER_Y-Math.abs(dy);
        if(ueX<=0||ueY<=0)continue;
        if(ueX/KOERPER_X<ueY/KOERPER_Y){
          const r=(dx>=0?1:-1)*ueX*0.5;
          u.x=Math.max(34,Math.min(W-34,u.x+(dx===0?(u.id%2?1:-1)*ueX*0.5:r)));
        }else{
          const r=(dy>=0?1:-1)*ueY*0.5;
          u.y=Math.max(34,Math.min(H-34,u.y+(dy===0?(u.id%2?1:-1)*ueY*0.5:r)));
        }
      }

      u.cd-=dt;
      // Ressourcen und Abklingzeiten laufen immer mit (Regeneration 10/s wie im Vorbild).
      // REGENERATION AUS DEM KIT. Der Vorrat kommt aus den Attributen, die Nachfuellrate aus
      // der Klasse — genau so steht es im Vorbild (Fighter 25/s Ausdauer, Matriarch 15/s;
      // Mana bei beiden 5/s). Wer noch kein Kit hat, bekommt einen neutralen Mittelwert.
      u.mp=Math.min(u.mpMax,u.mp+u.mpReg*dt); u.sp=Math.min(u.spMax,u.sp+u.spReg*dt);
      for(const k in u.cds) u.cds[k]=Math.max(0,u.cds[k]-dt);
      if(u.invuln>0)u.invuln-=dt;
      if(u.fern){u.trail.push({x:u.x,y:u.y,l:0.35});}
      u.trail=u.trail.filter(q=>(q.l-=dt)>0);

      // Laufender Zauber wird zu Ende gebracht
      if(u.cast){
        u.castLeft-=dt;
        if(u.castLeft<=0){
          if(SKILLS[u.cast]&&SKILLS[u.cast].wirkung&&u.castZiele){
            wirkeAus(u,SKILLS[u.cast],u.castZiele,sd);
            u.cast=null;u.castZiel=null;u.castZiele=null;
          }else if(u.cast==="ram"){
            const z=u.castZiel&&!u.castZiel.down?u.castZiel:null;
            if(z){
              const ax=z.x-u.x,ay=z.y-u.y,L=Math.hypot(ax,ay)||1;
              const w=Math.min(SKILLS.ram.reichweite,Math.max(0,L-u.reichNah*0.6));
              const ex=Math.max(34,Math.min(W-34,u.x+ax/L*w)),ey=Math.max(34,Math.min(H-34,u.y+ay/L*w));
              // Erwischt wird, wer AUF DER BAHN steht — nicht nur das gemeinte Ziel.
              const bahn=gegner(u).filter(f=>bahnAbstand(f,u.x,u.y,ex,ey)<46);
              // Erst schlagen, dann stehenbleiben: der Rueckstoss soll von dort kommen, wo
              // der Anlauf begann — sonst fliegen die Getroffenen ihm entgegen statt weg.
              for(const f of bahn){
                nahschlag(u,f,SKILLS.ram,1,SKILLS.ram.knock,"Battering Ram",sd);
                const bw=SKILLS.ram.stun*(1-betWiderstand(f));
                f.stun=Math.max(f.stun,bw);u.st.cc+=bw;gegenZaehler(u,f.n,"cc",bw);
                schwebe({x:f.x,y:f.y-40,txt:"betäubt",life:.9});
              }
              u.x=ex;u.y=ey;
              feed(u.side,u.n+" rammt sich durch"+(bahn.length>1?" — "+bahn.length+" fliegen":"")+".");
            }
          }else if(u.cast==="shield"){
            const z=u.castZiel&&!u.castZiel.down?u.castZiel:u;
            z.schild=SKILLS.shield.schild;z.schildT=SKILLS.shield.dauer;z.schildVon=u;
            schwebe({x:z.x,y:z.y-34,txt:"+Schild "+SKILLS.shield.schild,life:1.1,heil:true});
            feedRoutine(u.side,u.n+" segnet "+(z===u?"sich selbst":z.n)+" — Schild "+SKILLS.shield.schild+" für "+SKILLS.shield.dauer+" s.");
          }else feuerSkill(u,u.cast);
          u.cast=null;u.castZiel=null;
        }
        continue;
      }

      // HEILER: Angriffswert wird zur Heilkraft — ABER IM TAKT DER KARTE.
      //
      // Bis hierher lief die Heilung auf GRUNDSCHLAG.cd, also alle 0,3 s, gratis und ohne
      // Ansage. Das war meine Erfindung: die Klassenkarte sagt fuer den Standardheiler
      // "Magic Heal — Heal: 16 | 1s CD | Cast time: 1s". Ein Drittel-Sekunden-Takt ist
      // mehr als dreimal so schnell wie die Karte erlaubt.
      //
      // Was das angerichtet hat, war nicht klein. Greenkraut (Unterklasse Druid) und
      // Seraph-11 (Unterklasse Healer) stehen beide bei Armageddon Aftermath; die
      // Vigilante Wranglers haben in ihrer Startelf KEINEN Heiler. Mit 0,3-s-Takt kamen
      // die beiden zusammen auf rund 64 geheilte Punkte je Sekunde — gegen etwa 27
      // Schaden je Sekunde und Angreifer. A-A war damit unkaputtbar, und zwar auf jeder
      // Seite des Feldes: der Seitentausch aenderte nichts (0:6 in 24 von 24 in BEIDEN
      // Anordnungen), der Spiegelkampf dagegen sah normal aus — weil dort auf beiden
      // Seiten dieselben Null Heiler standen. Genau dieses Muster erklaert nur der Heal.
      if(u.heiler&&u.retreat<=0&&u.cd<=0){
        const verwundet=live(u.side).filter(a=>a!==u&&a.hp<a.max&&dist(u,a)<HEILUNG.reichweite);
        if(verwundet.length){
          const ziel=verwundet.reduce((b,x)=>(x.hp/x.max<b.hp/b.max?x:b));
          u.cd=abkling(u,HEILTAKT,fat);u.lunge=0.16;u.tgt=null;
          const heal=Math.round(HEILUNG.basis*angFaktor(u.ANG));
          const echt=Math.min(heal,ziel.max-ziel.hp);
          ziel.hp=Math.min(ziel.max,ziel.hp+heal);
          u.st.heal+=echt;
          gegenZaehler(u,ziel.n,"heil",echt);
          schwebe({x:ziel.x,y:ziel.y-26,txt:"+"+heal,life:.95,heil:true});
          feedRoutine(u.side,u.n+" heilt "+ziel.n+" · "+heal);
          continue;
        }
      }

      // SKILLS — jetzt eine Bewertung statt dreier Ketten.
      //
      // Der Kaempfer wartet nie: findet die Bewertung nichts Besseres, schlaegt er
      // weiter zu. "Aufsparen" ist deshalb kein Zustand, sondern ein verlorener
      // Vergleich — er war die ganze Zeit produktiv.
      // ENTWEDER ODER: ein Heiler hat EINE Uhr.
      //
      // Chris: "mir ist aufgefallen dass die beiden heiler ZUSAETZLICH noch normal
      // angreifen, sie muessen entweder angreifen oder heilen, wenn sie ab und zu
      // angreifen wuerde sich die heilung reduzieren".
      //
      // Er hat recht, und die Luecke sass genau hier. Der Grundangriff teilt sich mit dem
      // Heal die Uhr `u.cd` — der war also sauber ausgeschlossen. Die SKILLS aber laufen
      // auf eigenen Abklingzeiten in `u.cds[id]`, und `fuehreAus` fasst `u.cd` nie an.
      // Ein Heiler heilte damit (Uhr fuer HEILTAKT = 2,0 s belegt) und feuerte in genau
      // diesen zwei Sekunden trotzdem weiter Skills. Heilung UND Schaden, voll, gratis.
      //
      // Dieselbe Klasse Fehler wie die fuenf davor: die Planung rechnet den Heiler mit
      // `dps: 0` (siehe oben), der Kampf liess ihn schlagen. Wer eine Zahl anzeigt, die
      // der Kampf nicht fuehrt, erklaert nichts.
      //
      // Jetzt gilt fuer Heiler: jede Handlung belegt dieselbe Uhr. Wer angreift, heilt in
      // dieser Zeit nicht — die Heilrate faellt also von selbst, im Verhaeltnis dazu, wie
      // oft er angreift. Genau die Kopplung, die Chris beschreibt. Fuer alle anderen
      // aendert sich nichts.
      if(u.skills&&u.skills.length&&u.retreat<=0&&(!u.heiler||u.cd<=0)){
        u.bereit=u.bereit||{};
        for(const id of u.skills){
          if((u.cds[id]||0)<=0)u.bereit[id]=(u.bereit[id]||0)+dt; else u.bereit[id]=0;
        }
        const wahl=waehleSkill(u,tg,fat);
        if(wahl){
          // MESSUNG: was gewaehlt wurde, wie deutlich, und mit wie vielen Zielen.
          const st=MESS[wahl.id]||(MESS[wahl.id]={n:0,ziele:0,eng:0,bereit:0});
          st.n++; st.ziele+=wahl.ziele.length;
          if(wahl.abstand<0.10)st.eng++;
          st.bereit+=(u.bereit[wahl.id]||0);
          if(!stumm&&wahl.zweiter){
            const g=wahl.gruende.length?" ("+wahl.gruende.join(", ")+")":"";
            feedRoutine(u.side,u.n+" — "+wahl.sk.name+" ["+Math.round(wahl.jeSek)+"] statt "+
              wahl.zweiter.sk.name+" ["+Math.round(wahl.zweiter.jeSek)+"]"+g+
              (wahl.ziele.length>1?" · "+wahl.ziele.length+" Ziele":""));
          }
          fuehreAus(u,wahl,fat,sd);
          continue;
        }
      }

      if(inRange&&u.cd<=0&&u.retreat<=0){
        u.cd=abkling(u,GRUNDSCHLAG.cd,fat);
        u.lunge=0.16;
        nahschlag(u,tg,GRUNDSCHLAG,1,0,null,sd);
      }
      if(u.lunge>0)u.lunge-=dt;
      if(u.dodge>0)u.dodge-=dt;
    }
    schrittPfeile(dt);
    // N-WAY-FEST GEMACHT (Mini-DM-4-Team-FFA, docs/design/mini-dm-4-team-ffa-recherche-06-09.md
    // Abschnitt 4.2): vorher `!live(0).length||!live(1).length` — dieselbe Behauptung wie bei
    // gegner()/eigene() vor PR #671 ("es gibt genau zwei Parteien"), hier nur unbemerkt liegen
    // geblieben. Fuer TDM/Battlefield/das normale 4-gegen-4-Mini-DM (nur Seiten 0 und 1 in U)
    // ist die neue Zeile exakt aequivalent: die Menge der ueberlebenden Seiten hat dort nie mehr
    // als zwei Mitglieder, und "Groesse <=1" ist bitgleich zu "eine der beiden Seiten leer".
    // Fuer eine Vierergruppe (u.side 0..3, s. baueMiniDmFfaRunde) endet der Kampf jetzt erst,
    // wenn hoechstens noch EINE Seite ueberhaupt einen lebenden Kaempfer stellt — echte
    // Elimination statt eines Abbruchs, sobald zufaellig Seite 0 oder 1 leer ist, waehrend 2/3
    // noch kaempfen.
    const lebendeSeiten=new Set(U.filter(u=>!u.down).map(u=>u.side));
    // KONTROLLPUNKT-TAKT UND -SIEGLIMIT (nur Battlefield, KP===null sonst) — VOR der
    // Elimination geprueft, aber ohne sie zu verdraengen: liegt eine Seite schon komplett,
    // greift dieselbe Zeile darunter unveraendert, dominationSieger() liest den Elimination-
    // Fall zuerst (s. dort) und finish() zeigt in dem Fall die gewohnte "liegt am Boden"-
    // Meldung statt einer Punktemeldung.
    if(KP){
      kpTick(dt);
      if(KP.punkte.some(p=>p>=KP.punkteZumSieg))finish();
    }
    // TDM RESPAWNT (s. schalteAus/reviveUnit/TDM_RESPAWN_SEK oben): eine Seite, die gerade
    // komplett auf Respawn wartet, ist NICHT ausgeschieden wie in Mini-DM/Battlefield,
    // sondern kommt zurueck — "lebendeSeiten.size<=1" waere hier nur eine Momentaufnahme
    // zwischen zwei Toden, kein Spielende. Chris, 26.09.: "es wird bis zum Ende von z.B.
    // 6 Minuten gespielt" — TDM endet deshalb ausschliesslich ueber die Zeit, Mini-DM und
    // Battlefield weiterhin zusaetzlich per vollstaendiger Ausloeschung.
    if((disc!=="tdm"&&lebendeSeiten.size<=1)||t>95)finish();
    updateHud();
  }

  // BEITRAG und LEISTUNG.
  //
  // Beitrag ist die absolute Wirkung: Schaden, Heilung, VERHINDERTER Schaden und
  // Ausschaltungen — dazu ein kleiner Anteil (0,15) des Rohschadens, den jemand auf sich
  // gezogen hat. Der grosse Posten des Tanks ist bewusst das Verhinderte, nicht das
  // Eingesteckte: verhinderte Punkte sind dasselbe wie geheilte, waehrend "ich wurde
  // beschossen" fuer sich genommen noch keine Leistung ist — es zaehlt nur, weil in dieser
  // Zeit niemand anderes beschossen wurde.
  //
  // FUEHRUNG ZAEHLT HIER NICHT MEHR MIT. Sie stand als eigener Posten drin, weil ich
  // Charisma sonst nirgends wirken sah. Chris: "warum zur hoelle gibt es fuehrung, die
  // ralazar und co als punkte haben — sowas gabs im original nicht und brauchen wir hier
  // auch nicht fuers impact rating". Stimmt: sie war meine Erfindung neben einer Formel,
  // die ich sonst Zeile fuer Zeile abgeschrieben habe. Charisma wirkt weiterhin im Kampf
  // (ueber formMitFuehrung auf den Zusammenhalt der Linie) — es wird nur nicht mehr als
  // Leistung verbucht.
  // ERLITTENER SCHADEN ZAEHLT NICHT MEHR MIT (`tank*0.15` gestrichen), und das ist genau
  // das, was der Absatz darueber schon sagt: "'ich wurde beschossen' fuer sich genommen
  // ist noch keine Leistung". Er stand trotzdem im Ausdruck.
  //
  // Nachgemessen (Fable, Arena-Recherche) vergab die Formel 44 % des Gesamtbeitrags fuers
  // GETROFFENWERDEN — `verh` 33 %, `tank` 11 %. Der Verliererseite, die in 24 von 24
  // Spielen komplett faellt, wurde derselbe Anteil gutgeschrieben wie den Siegern (8,2
  // gegen 8,4). Und die Zielwahl ist Geometrie, nicht Bedrohung: 264 von 288
  // Kaempfer-Spielen zielen auf den NAECHSTEN. Wer beschossen wird, haengt damit an
  // seiner Reihe, nicht an seiner Eignung — die Korrelation zwischen Eignung und
  // "Angreifer je Lebenssekunde" liegt bei -0,02.
  //
  // `verh` BLEIBT. Es ist die Differenz zwischen dem, was ankam, und dem, was ohne seine
  // Verteidigung angekommen waere, entsteht also aus SEINEM Attributwert — anders als
  // `tank`, das reine Aussetzung ist.
  // VERHINDERTER SCHADEN MIT 0,4 STATT VOLL — gemessen, nicht gewaehlt. Er entsteht zwar
  // aus dem eigenen Verteidigungswert, waechst aber zugleich mit der AUSSETZUNG: wer oft
  // beschossen wird, verhindert viel, unabhaengig davon, wie gut er ist. Und beschossen
  // wird, wer zufaellig am naechsten steht (s. oben).
  //
  // Drei Gewichte durchgemessen, je 24 Spiele:
  //
  //   Gewicht        1,0     0,4     0,0
  //   mini-dm       0,383   0,658   0,750
  //   battlefield   0,041   0,469   0,473
  //   tdm           0,518   0,506   0,457
  //   fechten       0,537   0,495   0,407
  //   Summe         1,479   2,128   2,087
  //
  // Die Aufteilung ist kein Zufall: mini-dm und battlefield spielen vier gegen vier, tdm
  // und fechten sechs gegen sechs. In kleinen Teams ist die Aussetzung sehr ungleich
  // verteilt, dort ist der Posten fast nur Rauschen; in grossen gleicht sie sich aus und
  // er traegt echten Tank-Wert. Ein Entweder-oder waere fuer die eine oder die andere
  // Haelfte falsch — 0,4 ist das Optimum ueber alle vier.
  const beitragVon=(u)=>u.st.dmg+u.st.heal+u.st.schild+u.st.verh*0.4+u.st.koAnteil*140;

  // AUSSCHALTUNG NACH ANTEIL, nicht nach letztem Schlag.
  //
  // Vorher bekam die Ausschaltung ganz, wer zufaellig zuletzt getroffen hat. Der Tank, der
  // jemanden ueber zwanzig Sekunden weichgeklopft hat, ging leer aus. Jetzt wird der Punkt
  // nach dem Schadensanteil geteilt — die Zahl in der KO-Spalte bleibt der letzte Schlag,
  // weil der sich zaehlen laesst, aber die LEISTUNG rechnet mit dem Anteil.
  function verteileKo(z,letzter){
    const anteile=z.anteile;
    if(!anteile||!anteile.size){letzter.st.koAnteil+=1;return;}
    let summe=0; for(const w of anteile.values())summe+=w;
    if(summe<=0){letzter.st.koAnteil+=1;return;}
    for(const [wer,w] of anteile){
      wer.st.koAnteil+=w/summe;
      // Beihilfe: wer am Ausschalten beteiligt war, aber nicht den letzten Schlag setzte.
      // Dieselbe Quelle wie der KO-Anteil, also keine zweite Buchfuehrung.
      if(wer!==letzter)wer.st.beihilfe++;
    }
    gegenZaehler(letzter,z.n,"ko",1);
  }

  // LEISTUNG beantwortet die eigentliche Frage: hat jemand geliefert, was sein Einsatzwert
  // verspricht? Erwartet wird der Anteil, den seine Eignung am Feld ausmacht. 100 heisst
  // "genau wie erwartet", 180 heisst "deutlich darueber".
  function leistungVon(u,alle){
    const gesamtBeitrag=alle.reduce((a,x)=>a+beitragVon(x),0);
    const gesamtEig=alle.reduce((a,x)=>a+(x.eig||1),0);
    if(gesamtBeitrag<=0||gesamtEig<=0)return null;
    const erwartet=(u.eig||1)/gesamtEig*gesamtBeitrag;
    return erwartet>0?Math.round(beitragVon(u)/erwartet*100):null;
  }

  function renderNutzwert(){
    const tb=document.getElementById("nutzbody"); if(!tb)return;
    const reihen=Object.keys(SCHEMA).map(id=>({id,name:SKILLS[id].name,...nutzwertStatisch(SKILLS[id])}))
      .filter(x=>x.wert!=null).sort((a,b)=>b.jeSekunde-a.jeSekunde);
    const max=Math.max(...reihen.map(r=>r.jeSekunde));
    tb.textContent="";
    for(const r of reihen){
      const tr=el("tr");
      tr.appendChild(el("td",null,r.name));
      const c=(v)=>{const td=el("td","n");td.textContent=v;return td;};
      tr.appendChild(c(r.wert)); tr.appendChild(c(r.zeit+" s")); 
      const td=el("td","n"+(r.jeSekunde>=max*0.95?" top":"")); td.textContent=r.jeSekunde;
      tr.appendChild(td);
      const w=el("td"); w.style.color="var(--muted)"; w.style.fontSize="11px";
      w.textContent=r.teile.join(" · "); tr.appendChild(w);
      tb.appendChild(tr);
    }
  }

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
          {id:"dfg", kopf:"DFG%", titel:"Gegner-Trefferquote bei den von ihm gestörten Würfen (niedriger ist besser)",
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
        const soll=name||(i===0?"Eigenes Team":"Gegner");
        if(wlabels[i].textContent!==soll)wlabels[i].textContent=soll;
      }
    }
    tbL.textContent=""; tbR.textContent="";
    for(const seite of [0,1]){
      const tb=seite===0?tbL:tbR;
      // POD (sichtbares Vier-Team-Rennen der Bahn): links Team 0/2, rechts Team 1/3, Name in Teamfarbe.
      const podBahn=istBahn(disc)&&bahnPodAnzeigeAktiv();
      for(const z of zeilen.filter(z=>podBahn?z.side%2===seite:z.side===seite).sort(w.sortierung)){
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
  function bahnZeit(u){ return u.fertig==null?null:u.fertig-(u.startT||0); }
