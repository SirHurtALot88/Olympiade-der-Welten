  // ======================= EISHOCKEY: TORWART, PUCK, CHECK =======================
  // Alles in diesem Block liest ausschliesslich `feldspielDisc==="hockey"` und ist fuer
  // jede andere Disziplin wirkungslos — Basketball laeuft weiter durch dieselben
  // Funktionen wie vorher, ohne einen zusaetzlichen rr()-Wurf.
  //
  // WIE VIELE TORE FALLEN SOLLEN. Chris hat 3,5 Tore je Team entschieden (real: NHL
  // 2024-25 3,0, DEL 2024/25 3,02 — wir liegen rund 17 % darueber, das ist sein "ein paar
  // Tore mehr"). Zusammen mit 240 s Spielzeit und Basketballs Ereignisdichte ergibt das
  // rund 26 Abschluesse je Team und damit eine Trefferquote von 13,5 %; die Fangquote des
  // Torwarts liegt entsprechend bei 86,5 % (NHL-Referenz: .900 bis .905).
  //
  // HK_TOR_SKALA rechnet Basketballs Trefferchance auf diese Quote herunter. Sie ist ein
  // PLATZHALTER und gegen die Torzahl gemessen (scripts/miss-hockey-korridor.mjs), nicht
  // geraten — aber sie sitzt auf Basketballs Wurfformel, nicht auf einer eigenen. Die
  // eigene Erfolgsformel und das Zonenmodell kommen in Schritt 4 des Hockey-Plans.
  // NACHGEZOGEN 0,700 -> 0,440, weil die Hockey-Schussweiten (HK_RADIUS_*) das
  // Schussvolumen von 26,6 auf 38,2 Versuche je Team gehoben haben: mit dem alten Faktor
  // fielen 5,58 Tore je Team statt 3,5. Gemessen, 24 Spiele je Lauf:
  //   Faktor 0,700 -> 5,58 Tore, Fangquote 83,3 %
  //   Faktor 0,440 -> 3,54 Tore, Fangquote 89,4 %
  // Nach der Puck-Jagd-Begrenzung (HK_AUF_PUCK) noch einmal nachgezogen: weniger Gedraenge
  // vor dem Tor heisst mehr durchkommende Schuesse, damit stieg die Torzahl auf 3,77.
  //   Faktor 0,410 -> 3,29 Tore   Faktor 0,440 -> 3,77 Tore
  //   Faktor 0,425 -> 3,49 Tore (n=48)                  (gewaehlt)
  // Die Fangquote laeuft dabei sogar auf die NHL-Referenz zu (.902) statt von ihr weg.
  //
  // NACHGEZOGEN 0,425 -> 0,46 (Mechanik-Angleichungs-Runde, Schritt 6 des Impact-
  // Verteilung-Berichts): die Passqualitaets-Kette (5.1) und vor allem der Abpraller in
  // die Ecke (5.2, weniger leichte Nachschuesse aus dem Slot) drueckten die Torzahl auf
  // 3,23 je Team und die Fangquote auf 91,4 % (miss-hockey-korridor.mjs, 24 Spiele) —
  // schwieriger abzuschliessen heisst nicht automatisch weniger Tore SOLLEN fallen, Chris'
  // Zielkorridor (3,5, s. oben) bleibt unveraendert. 0,425*3,5/3,23 = 0,46, gemessen
  // bestaetigt (s. hockey-mechanik-angleichen.md).
  const HK_TOR_SKALA=0.46;
  // Ohne Torwart (Zweierspiel, Chris' Ausnahme) ist das Tor leer — dann zaehlt nur noch,
  // ob der Schuetze trifft.
  const HK_TOR_SKALA_LEER=0.62;
  // Was passiert, wenn KEIN Tor faellt. Die drei Ausgaenge zusammen ergeben 1.
  //   vorbei      der Puck verfehlt das Tor und laeuft an die Bande weiter
  //   abpraller   der Torwart wehrt ab, der Puck liegt frei vor dem Tor
  //   fest        der Torwart haelt fest, es gibt ein Bully
  // Real prallen rund vier von zehn gehaltenen Schuessen zurueck; ein festgehaltener Puck
  // unterbricht das Spiel und darf deshalb nicht die Mehrheit sein, sonst steht das Spiel
  // mehr still, als es laeuft.
  // Von 0,42 auf 0,70 korrigiert (Overseer-Fund): mein Kommentar behauptete "real prallen
  // rund vier von zehn gehaltenen Schuessen zurueck", die Recherche sagt das Gegenteil —
  // rund 29 % werden festgehalten, der Rest bleibt loser Puck. Mit dem falschen Wert fielen
  // gemessen 31 Zonen-Bullys je Spiel, zusammen mit den Anspielen nach Toren also alle
  // sechs Sekunden eines. Das Spiel stand oefter still, als es lief.
  const HK_VORBEI=0.11, HK_ABPRALLER=0.70;
  // WOHIN DER ABPRALLER GEHT (hockey-impact-verteilung-recherche-fable.md, Abschnitt 5.2):
  // bisher landete JEDER Abpraller frontal 18-52px vor dem Tor — real gehen Abpraller
  // ueberwiegend in die Ecke/hinter das Tor, nur ein kleiner Teil bleibt im gefaehrlichen
  // Slot (5,7 % der nicht festgehaltenen Paraden erzeugen real einen Nachschuss binnen 2s,
  // bei uns vorher rund 30 % — das Fuenffache). Ohne diese Staffelung war "Puck gewinnen,
  // aus 58px schiessen, Torwart laesst abprallen, Puck liegt wieder da" eine Schleife, die
  // derselbe Spieler allein durchlaufen konnte. HK_ABPRALLER_SLOT_BASIS sinkt mit PARADE
  // (ein guter Torwart lenkt gezielter weg vom Slot), HK_ABPRALLER_SLOT_MIN haelt eine
  // Mindestchance, weil auch der beste Torwart nicht jeden Abpraller kontrolliert.
  const HK_ABPRALLER_SLOT_BASIS=0.25, HK_ABPRALLER_SLOT_MIN=0.08, HK_ABPRALLER_SLOT_K=0.0025;
  // BULLY-DUELL (s. bully()): Steilheit der Logistik ueber die TECHNIK-Differenz der
  // beiden Center. Bei einer Differenz von 20 Punkten (73 gegen 53, wie im ZWEITCHANCE-
  // Zweikampf-Kommentar an anderer Stelle) gewinnt der bessere zu rund 67 %, bei 40 Punkten
  // zu rund 80 % — spuerbar, aber kein Automatismus, wie es sich fuer ein Duell mit
  // Schiedsrichter-Einwurf gehoert.
  const HK_BULLY_K=0.035;
  // SCHUSSBLOCK. Der Unterschied zwischen "Schussversuch" und "Schuss aufs Tor" ist im
  // Eishockey kein Detail, sondern eine der haeufigsten Aktionen ueberhaupt: ein
  // Verteidiger wirft sich in die Schussbahn. Ohne diese Stufe kamen alle 33 Versuche
  // beim Torwart an und es fielen 5,2 Tore je Team statt 3,5 (nachgemessen). Mit ihr
  // stimmt auch die Rechnung des Plans wieder: 33 Versuche minus Bloecke minus die am Tor
  // vorbei ergeben die 26 Abschluesse, auf die die 13,5 % gerechnet sind.
  const HK_BLOCK_BASIS=0.12, HK_BLOCK_K=0.0030;
  // Der Torwart bewegt sich auf einem kurzen Bogen vor seiner Linie und folgt dem Puck in
  // der Hoehe. HK_TW_TIEFE ist, wie weit er maximal herauskommt, HK_TW_SPANNE, wie weit er
  // seitlich geht — beide bewusst klein: ein Torwart, der durchs Feld laeuft, sieht falsch
  // aus, und ein Torwart, der auf der Linie klebt, auch.
  const HK_TW_TIEFE=22, HK_TW_SPANNE=40;
  // Bodycheck. `wucht` ist die Chance, dass der Koerpereinsatz sitzt — sie haengt an der
  // ABWEHR des Checkenden gegen die AUSDAUER des Getroffenen (wer im Stand ist, faellt
  // seltener). Der Getroffene taumelt danach HK_TAUMEL Sekunden mit HK_TAUMEL_TEMPO
  // Tempo und liegt die ersten HK_STURZ Sekunden davon am Boden.
  const HK_TAUMEL=1.4, HK_STURZ=0.45, HK_TAUMEL_TEMPO=0.55;
  // STURZ STATT TOD, NICHT-AUFZAEHLBAR GESETZT (Opus-Review 10.11., Fingerabdruck-Fund): ein
  // einfaches `traeger.vizSturz=true` haette den Wertungs-Fingerabdruck verschoben, OBWOHL
  // wert()/sieger()/punkte NICHT ein einziges Bit anders ausfallen (nachgemessen,
  // scripts/pruefe-wertung-fingerabdruck.mjs) -- `A.spiele("hockey",s).protokoll` (fsZuege)
  // haengt an manchen Eintraegen eine rohe Objektreferenz auf den Spieler (`deckt`, s. die
  // Zyklus-Behandlung im Fingerabdruck-Skript), und ein neues AUFZAEHLBARES Feld auf diesem
  // Objekt taucht dort beim JSON.stringify() prompt wieder auf, rein als Artefakt der
  // Protokoll-Rohreferenz, nicht als Wertungsaenderung. `Object.defineProperty(...,{enumerable:
  // false})` haelt `u.vizSturz` fuer zeichnePixelFigur()/jeden gewoehnlichen Lesezugriff
  // unveraendert lesbar, aber unsichtbar fuer JSON.stringify()/{...u}/for-in -- genau das macht
  // aus einer zufaelligen Protokoll-Verschiebung wieder ein bit-identisches Protokoll.
  function vizSturzSetzen(u,wert){
    if(!Object.getOwnPropertyDescriptor(u,"vizSturz"))
      Object.defineProperty(u,"vizSturz",{value:wert,writable:true,configurable:true,enumerable:false});
    else u.vizSturz=wert;
  }
  // HK_CHECK_VIS ist eine REINE ZEICHEN-DAUER (Sekunden Spielzeit) fuer die Stoss-Pose und
  // den Aufprall-Bogen des Checkenden — sie steht bewusst hier bei den anderen Check-Zeiten,
  // faehrt aber in keine Formel ein: `wuchtVis` wird nur in zeichneFeldspiel gelesen und in
  // stepFeldspielLive abgebaut. Bei ZEIT_DEHNUNG.hockey=2 sind 0,5 s Spielzeit rund eine
  // Sekunde Zuschauzeit — lang genug, um den Stoss zu sehen, kurz genug, um den naechsten
  // nicht zu ueberdecken (die Luecke zwischen zwei Checks liegt im Median bei 14,4 s).
  const HK_CHECK_VIS=0.5;
  // HK_STEAL_VIS: dieselbe Idee, fuer den LEICHTEN Stockcheck (versucheSteal-Erfolgszweig
  // ohne Koerpereinsatz — der `wucht`-Wurf oben ist ein eigener, unabhaengiger Zweig).
  // Bisher wechselte der Puck dort nur ueber den Ticker-Text sichtbar die Seite ("erobert
  // den Puck") — auf dem Feld selbst sah man den Offense/Defense-Wechsel nicht, der Puck
  // stand im naechsten Bild einfach beim neuen Besitzer. `steckVis` ist wie `wuchtVis`
  // eine REINE ZEICHEN-DAUER (keine Formel liest sie), bewusst KUERZER und kein Bogen
  // sondern ein schmaler Blitz zwischen den zwei beteiligten Figuren (s. zeichneFeldspiel)
  // — er darf mit dem Bodycheck-Bogen nicht verwechselt werden, das bleibt die groessere,
  // seltenere Aktion.
  const HK_STEAL_VIS=0.35;

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der `if(istHockey())`-Block aus versucheSteal() (34-01), Aufruf dort als
  // `if(istHockey()){ if(hockeyBodycheck(decker,traeger,proVersuch))return; }`. Rumpf unveraendert bis auf die beiden
  // Rueckkehrpunkte (`return;` -> `return true;`, am Ende `return false;`); dieselben rr() in derselben Reihenfolge.
  function hockeyBodycheck(decker,traeger,proVersuch){
    // ============================ BODYCHECK ============================
    // Chris' Ansage: "Tacklings etc soll es auch geben, stuerzende oder wankende Spieler
    // die dann etwas langsamer sind fuer kurze Zeit". Im Eishockey ist der Koerpereinsatz
    // eine EIGENE Aktion neben dem Stockcheck: er kann sitzen, ohne dass der Puck den
    // Besitzer wechselt, und er wirkt danach weiter, weil der Getroffene erst wieder auf
    // die Beine kommen muss. Deshalb steht er VOR dem Puck-Wuerfel und nicht in ihm.
    //
    // `wucht` liest die ABWEHR des Checkenden gegen die AUSDAUER des Getroffenen: wer
    // stabil im Stand ist, faellt seltener. Die drei Zeiten (Sturz, Taumeln, Tempo) sind
    // PLATZHALTER und im UI gegen den Bewegungseindruck geprueft, nicht gegen eine Zahl.
    // PUSTE IM WUCHT-KONTRAST. Die Formel bleibt Zeichen fuer Zeichen dieselbe, nur das
    // Argument wechselt: statt der ROHEN AUSDAUER steht dort die WIRKSAME — ein Spieler
    // mit leerer Puste steht schlechter im Stand und faellt leichter. Genau das ist
    // Chris' „verliert was wenn man tacklet oder getackled wird je nachdem welcher
    // spieler staerker war", nur von der anderen Seite gelesen: die Kosten von vorhin
    // aendern den Ausgang von jetzt. Ohne Puste-Rezept gibt pusteFaktor 1 und
    // `ausdauerWirk` ist bitgleich `traeger.AUSDAUER`.
    const ausdauerWirk=traeger.AUSDAUER*(traeger.pusteMax>0?pusteFaktor(traeger,FB().puste.wuchtMin):1);
    const wucht=Math.max(0.04,Math.min(0.45,0.16+((hkR?hkAbwehrWert(decker):decker.ABWEHR)-ausdauerWirk)*0.0040));
    // HOCKEY-ROLLEN (28.11.): Erwartungs-Buchung von Check und Stockcheck (kein rr()).
    if(hkR){ const d=hkDef(decker); d.xcheck+=wucht; d.xsteal+=(1-wucht)*proVersuch; }
    if(rr()<wucht){
      // WAS DER KOERPEREINSATZ KOSTET — beide Seiten, gestaffelt nach dem Kraefte-
      // verhaeltnis. `kontrast` ist derselbe Vergleich, den `wucht` direkt darueber
      // schon zieht (ABWEHR des Checkenden gegen die wirksame AUSDAUER des Getroffenen),
      // nur auf -1..+1 normiert: +1 heisst „der Checkende war klar staerker", dann zahlt
      // der Getroffene mehr und der Checkende weniger; -1 dreht es um. Kein neuer
      // rr()-Wurf, kein neuer Zweig — nur zwei Subtraktionen an einer Stelle, an der die
      // Simulation ohnehin schon steht.
      if(traeger.pusteMax>0){
        const P=FB().puste;
        const kontrast=Math.max(-1,Math.min(1,(decker.ABWEHR-ausdauerWirk)/P.kontrastSkala));
        traeger.puste=Math.max(0,traeger.puste-P.checkNehmen*(1+P.kontrastGewicht*kontrast));
        decker.puste =Math.max(0,decker.puste -P.checkGeben *(1-P.kontrastGewicht*kontrast));
        if(traeger.puste<traeger.pusteMin)traeger.pusteMin=traeger.puste;
        if(decker.puste<decker.pusteMin)decker.pusteMin=decker.puste;
      }
      // ZU HART: derselbe Check, nur ueber die Grenze. Gepfiffen wird VOR der Wirkung,
      // weil im echten Eishockey die Pfeife das Spiel unterbricht — der Getroffene
      // faellt dann nicht mehr in ein Gerangel um den losen Puck, sondern es gibt ein
      // Bully in der Zone des bestraften Teams, und der Gefoulte bekommt die Scheibe.
      if(rr()<HK_FOUL_ANTEIL&&verhaengeStrafe(decker,traeger,"Bandencheck")){
        traeger.taumeltBis=fsT+HK_TAUMEL;
        // STURZ STATT TOD (Opus-Review 10.11., ingame-qualitaets-review-10-11.md Abschnitt
        // 5.3): `down` bleibt das Simulationsfeld (sperrt den Spieler fuer Passziel-/
        // Deckungs-Filter wie bisher, bit-identisch). `vizSturz` ist ZUSAETZLICH rein
        // praesentational, genau wie bei stepKuer()/Showcase -- zeichnePixelFigur() liest es,
        // um einen Hockey-Sturz auf die treffer- statt die tod-Animation zu legen. Fuer jede
        // andere Disziplin bleibt das Feld immer undefined, also ohne jede Wirkung.
        traeger.down=true; traeger.downBis=fsT+HK_STURZ; vizSturzSetzen(traeger,true);
        traeger.hatBall=false; fsLive.ball.traeger=null; traeger.frischerPassVon=null;
        // DIE UEBERZAHL BEGINNT MIT DEM PUCK. Ein Bully tief in der Zone war der erste
        // Entwurf und ist gemessen falsch: der Anspielpunkt lag regelmaessig weiter als
        // LAUF_ZUM_BALL_RADIUS (260 px) von jedem Spieler entfernt, niemand lief hin,
        // und der Puck blieb liegen — in einem von drei Spielen brach die Zahl der
        // Ballwechsel dadurch von 87 auf 11 ein. Real bekommt die bestrafte Seite den
        // Puck ohnehin nicht: das Anspiel findet in ihrer Zone statt, und die Ueberzahl
        // hat den Aufbau. Der Spielmacher der gefoulten Mannschaft nimmt ihn auf.
        const anspiel=spielmacherLos(FSTEAM[traeger.side].filter(v=>!stehtImTor(v)&&aufDemEis(v)).length
          ?FSTEAM[traeger.side].filter(v=>!stehtImTor(v)&&aufDemEis(v)):FSTEAM[traeger.side]);
        fsLive.ball.frei=null; fsLive.ball.flug=null; fsLive.reboundKampf=null;
        naechsterAngriff(traeger.side);
        ballUebernehmen(anspiel);
        fsLive.angriffSeit=0;
        const vmFoul=hkVmFaellig(decker,traeger); if(vmFoul)hkVmSetzen(vmFoul[0],vmFoul[1]);   // 34-06
        return true;
      }
      traeger.taumeltBis=fsT+HK_TAUMEL;
      const vmHier=hkVmFaellig(decker,traeger);   // 34-06: wird der Check zum Verletzungs-Moment, gibt es daraus keinen Streit
      if(!vmHier)hkDsCheck(decker,traeger,false); // 34-04: der Check ist der Anlass fuer Streit und Beschuetzen
      // Sturz statt Tod: s. Kommentar im Foul-Zweig direkt oberhalb.
      traeger.down=true; traeger.downBis=fsT+HK_STURZ; vizSturzSetzen(traeger,true);
      decker.checks++;
      // TON (Assets 80->100, TON_KATALOG.hockey.treffer): der sitzende, nicht gepfiffene
      // Bodycheck — der zu harte Zweig oben endet stattdessen in verhaengeStrafe()/pfiff.
      // Reine Praesentation, kein rr()-Aufruf.
      sfx("hockey","treffer");
      feed(decker.side,decker.n+" checkt "+traeger.n+" von den Kufen.");
      // EIGENES BILD FUER DEN KOERPEREINSATZ (Chris, 13.09.). Gemessen fielen je Spiel
      // rund 103 Schwebetexte derselben Klasse `_def` (69,3 Save/Block, 18,0 Steal,
      // 10,5 Bodycheck, 5,5 Strafe) — gleiche Farbe, gleiche Groesse, gleiche Position,
      // einer alle 4,6 Zuschausekunden. Der Bodycheck war darin nicht auffindbar, obwohl
      // er je Skater HAEUFIGER faellt als in der NHL (1,60 gegen rund 1,2). `_wucht` ist
      // eine dritte Float-Klasse neben `_def`/`_gross`: eigenes Wort, eigene Farbe,
      // groesser, laenger stehend. Reine Zeichnung, kein rr()-Aufruf.
      schwebe({x:0,y:0,txt:"BODYCHECK!",life:1.5,crit:true,_wucht:true,_spieler:decker.id});
      // STOSS-POSE UND AUFPRALL-BOGEN. `lunge` steht schon (Zeile oben, VOR dem Wuerfel,
      // also identisch fuer Treffer und Fehlversuch) — genau deshalb sah man bisher nicht,
      // dass jemand einen Koerperkontakt SUCHT, nur dass jemand umfaellt. `wuchtVis` ist
      // ein reiner Zeichen-Zaehler (abgebaut in stepFeldspielLive neben `down`), aus dem
      // zeichneFeldspiel den Bogen zeichnet; `wuchtZielX/Y` halten den Aufprallpunkt fest.
      // Weder Simulation noch Boxscore lesen eines dieser drei Felder.
      decker.wuchtVis=HK_CHECK_VIS; decker.lunge=Math.max(decker.lunge,HK_CHECK_VIS);
      decker.wuchtZielX=traeger.x; decker.wuchtZielY=traeger.y;
      logZug(decker.side,"check",{verteidiger:decker,spieler:traeger});
      // WER LIEGT, FUEHRT KEINEN PUCK (Overseer-Fund). Bis hierher war der Check von der
      // Puckfrage vollstaendig entkoppelt: in rund 84 % der Faelle lag der Getroffene am
      // Eis UND behielt die Scheibe — gemessen 6,3 s je Spiel, in denen ein liegender
      // Spieler mit halbem Tempo weiterdribbelte. Jetzt liegt der Puck neben ihm, und
      // wer ihn holt, entscheidet dasselbe Gerangel wie bei jedem anderen losen Puck.
      // Damit entstehen Ballverluste aus Checks von selbst, statt ueber einen zweiten,
      // unabhaengigen Wuerfel.
      traeger.hatBall=false; fsLive.ball.traeger=null; traeger.frischerPassVon=null;
      traeger.verluste++;
      const winkel=rr()*Math.PI*2, streu=16+rr()*24;
      fsLive.ball.frei=haltePuckImFeld({x:traeger.x+Math.cos(winkel)*streu,
        y:traeger.y+Math.sin(winkel)*streu, vonSeite:traeger.side});
      if(vmHier)hkVmSetzen(vmHier[0],vmHier[1]);
      return true;
    }
    return false;
  }
