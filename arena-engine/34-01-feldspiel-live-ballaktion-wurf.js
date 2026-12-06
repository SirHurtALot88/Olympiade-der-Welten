  function initFeldspielLive(art){
    fsZuege=[]; fsZeiger=0;
    for(const team of FSTEAM)for(const u of team){
      // reevBall wird erst relevant, sobald jemand den Ball bekommt (ballUebernehmen/
      // loeseFlugAuf setzen es dann sofort frisch) — ein Startwert hier wurde nie
      // gelesen, bevor er ueberschrieben wird (Opus-Review-Fund). aktionCd faellt ganz
      // weg: es sperrte den Ex-Ballfuehrer, aber der ist per Definition nicht mehr
      // `traeger`, solange der Ball fliegt — dieselbe Sperre steckte schon in reevBall.
      Object.assign(u,{hatBall:false,deckt:null,reevDeckung:0,reevBall:0,stealCd:0,hop:0,
        wobbleY:0,frischerPassVon:null,frischerPassBis:0,frischerPassGeometrie:null,frischerPassAbwehr:50,
        slotIdx:0,slotSeit:0,screent:null,rollBis:0,cutBis:0,
        screenRuf:0,rangeSeit:null,
        // BEWEGUNGS-DYNAMIK (s. Konstantenblock oben): Ausbruchsfenster des Angreifers,
        // Mismatch-Abstaende und Sichtverlust-Fenster des Verteidigers. Alle vier sind
        // im Ausgangszustand aus (0 bzw. null) — ohne einen gestarteten Fastbreak bzw.
        // ohne eine Zuteilung mit Attributgefaelle wirkt keiner von ihnen.
        ausbruchBis:0,mismatchTempo:0,mismatchWucht:0,
        verlorenBis:0,sichtCd:0,letzteSicht:null});
    }
    // Erst der Torwart, dann die Slots: zuordneSlots ueberspringt ihn (er steht im Tor,
    // nicht in der Angriffsformation), und dafuer muss er schon feststehen.
    if(istHockey())bestimmeTorwaerter();
    // HOCKEY-ROLLEN (28.11.): die Rolle je Feldspieler steht fest, bevor die Slots vergeben werden (zuordneSlots liest sie).
    if(hkR)hkRollenVergeben();
    zuordneSlots(0); zuordneSlots(1);
    // `phase` ist der EINE Zustand, der entscheidet, ob die freie Simulation laeuft
    // ("laufend") oder eine Standsituation die Spieler in eine feste Formation stellt
    // ("freiwurf"). Bewusst ein benannter Zustand statt eines basketball-eigenen
    // Sonderflags: Football (Snap-Formation), Hockey (Bully) und Tennis (Aufschlag)
    // brauchen exakt dieselbe Struktur — eine Phase, eine Aufstellungsfunktion, ein
    // Schritt-Handler — sobald sie eine Live-Engine bekommen (s. docs/design/
    // battle-arena-multi-disziplin-plan.md). Verallgemeinert wird erst dann, hier steht
    // nur die Naht dafuer; `freiwurf` haelt die phasen-eigenen Daten und ist ausserhalb
    // der Phase immer null.
    // `fokusZiel` haelt die u.id des vom Nutzer gewaehlten GEGNERISCHEN Spielers, den die
    // eigene Hilfsverteidigung bevorzugt doppeln soll (s. FOKUS_*-Konstanten oben und die
    // Hilfe-Logik in bewegeSpielerLive). null = niemand gewaehlt = exakt das Verhalten
    // von vorher; ein neues Spiel startet immer ohne Fokus.
    // `viertel` ist das VIERTEL, DAS GERADE LAEUFT (1..VIERTEL_ANZAHL_BASKETBALL) — s.
    // naechsterAngriff()/starteViertelpause() fuer die Grenzpruefung; `viertelpause` haelt
    // die Pausen-eigenen Daten und ist ausserhalb der Phase immer null, exakt wie `freiwurf`.
    fsLive={amBall:0, angriffSeit:0, ball:{traeger:null,flug:null,frei:null,dribbelT:0}, reboundKampf:null,
      fastbreak:null, phase:"laufend", freiwurf:null, fokusZiel:null,
      // fokusZielAuto/fokusManuell: die Default-Vorgabe ohne Klick (s. berechneFokusAuto/
      // effektiverFokus oben) und ob je manuell eingegriffen wurde. Ein neues Spiel
      // startet ohne manuelle Wahl — berechneFokusAuto() gleich unten fuellt fokusZielAuto,
      // bevor der erste Ballbesitz beginnt.
      fokusZielAuto:[null,null], fokusManuell:false,
      // TAKTIK-KARTE (s. berechneTaktikAuto/effektiverTaktik/setzeTaktik oben):
      // taktikAuto[seite] = {schalterId: stufeId}, von berechneTaktikAuto() gefuellt;
      // taktikManuell[seite] = {schalterId: stufeId} fuer eine Uebersteuerung, leer bis
      // eine UI oder Sonde sie setzt. Ausserhalb von Disziplinen mit `taktik`-Block
      // (aktuell nur Basketball) bleibt taktikAuto leer — berechneTaktikAuto() no-opt.
      taktikAuto:[{},{}], taktikManuell:[{},{}],
      viertel:1, viertelpause:null,
      // BERUEHRUNGSKETTE (nur Hockey, s. merkeBeruehrung): die letzten Ballbesitzer DERSELBEN
      // Seite in Folge, fuer die Vorlagenvergabe bei einem Tor (s. loeseHockeySchuss).
      beruehrungKette:[], beruehrungSeite:null,
      // NUR HOCKEY (s. aktualisiereHockeyEndphase): die aktuell zurueckliegende Seite (0/1),
      // deren Torwart gezogen ist, oder null, solange keine Endphase laeuft. Ein neues Spiel
      // startet immer ohne — der Stand 0:0 kann die Bedingung ohnehin nie erfuellen.
      hockeyEndphase:null,
      // NUR FOOTBALL: Down/Distance/Feldstand, s. FOOTBALL-Block weiter unten
      // (beginneFootballSerie/starteSnap). Ausserhalb von Football immer null. `kickoff`
      // haelt starteKickoff()s eigenen Zustand (football-kickoff-slot-plan-14-10.md
      // Schritt 4) nur waehrend der kurzen Phase zwischen zwei Serien, sonst null.
      football:null, snap:null, kickoff:null};
    // VORGABE OHNE KLICK, VOR DEM ERSTEN BALLBESITZ (s. berechneFokusAuto oben): nur
    // Basketball fuellt fokusZielAuto ueberhaupt (die Funktion no-opt sonst), fuer jede
    // andere Feldspiel-Disziplin bleibt fsLive.fokusZielAuto=[null,null] und damit
    // effektiverFokus() ueberall null — bit-identisch zum bisherigen Verhalten.
    berechneFokusAuto();
    // TAKTIK-KARTE, VORGABE VOR DEM ERSTEN BALLBESITZ (s. berechneTaktikAuto oben):
    // analog zu berechneFokusAuto, no-opt ausserhalb von Disziplinen mit `taktik`-Block.
    berechneTaktikAuto();
    const ruhe=schiriRuhePos();
    fsSchiri={x:ruhe.x,y:ruhe.y,zielX:ruhe.x,zielY:ruhe.y,pfiffT:0};
    // FOOTBALL STARTET NICHT UEBER ballUebernehmen()/spielmacherLos() — ein Empfangsteam
    // wird per Muenzwurf bestimmt, und beginneFootballSerie() setzt Down/Distance/Spot
    // sowie den ersten Snap selbst auf (s. dort). Basketball/Hockey/Tennis unveraendert.
    if(istFootball()){ beginneFootballSerie(rr()<0.5?0:1); return; }
    ballUebernehmen(spielmacherLos(FSTEAM[rr()<0.5?0:1]));
  }

  // Mann-gegen-Mann-Zuteilung: jeder Verteidiger nimmt den ihm naechsten noch freien
  // Angreifer (gieriges Matching nach Abstand) — live nachvollzogen, nicht einmalig
  // festgelegt. `voll` erzwingt eine komplette Neuzuteilung (Ballwechsel); sonst wird
  // nur neu zugeordnet, wessen `reevDeckung` abgelaufen ist — das ist die Drossel, die
  // verhindert, dass alle fuenf jeden Frame neu zuordnen (Analogon zu Kampfs `reev`).
  function zuordneDeckung(voll){
    for(let seite=0;seite<2;seite++){
      // FASTBREAK: die verteidigende Seite sprintet erst zurueck (s. bewegeSpielerLive) —
      // solange keine Manndeckung zuteilen, sonst haelt sie ihre alten Maenner fest und
      // rennt ihnen hinterher statt zum eigenen Korb. Echte Ueberzahl statt Kosmetik.
      if(fsLive.fastbreak&&fsLive.fastbreak.seite===seite&&fsT<fsLive.fastbreak.bis)continue;
      // DER TORWART SPIELT KEIN FELD. Der Overseer hat nachgemessen, was passiert, wenn er
      // in FSTEAM bleibt und nur an zwei Stellen gefiltert wird: er bekam in 100 % der
      // Ticks einen Gegenspieler zugeteilt, wurde damit zum `blockKandidat`, warf sich in
      // Schuesse, stahl Pucks und verteilte 26 Bodychecks. Ein Torwart, der durchs Feld
      // checkt, ist kein Torwart. Er faellt auf BEIDEN Seiten der Zuteilung heraus: er
      // deckt niemanden, und niemand deckt ihn.
      const verteidiger=FSTEAM[1-seite].filter(u=>!stehtImTor(u)&&aufDemEis(u)),
            angreifer=FSTEAM[seite].filter(u=>!stehtImTor(u)&&aufDemEis(u));
      // Wer diesmal NICHT neu zuordnet (reevDeckung noch nicht abgelaufen), behaelt
      // seinen Mann — der darf deshalb nicht mehr in `frei` stehen. Opus-Review-Fund:
      // ohne diese Bereinigung griff sich ein neu bewertender Verteidiger regelmaessig
      // einen bereits gedeckten Angreifer, waehrend ein anderer frei blieb (in ~85 %
      // der Ticks gemessen) — und `entscheideBallaktion`/`versucheSteal` lasen dann per
      // `find` nur den ERSTEN Decker, der zweite war fuer Bedraengnis/Steal unsichtbar.
      const belegt=new Set();
      if(!voll)for(const v of verteidiger)if(v.reevDeckung>0&&v.deckt)belegt.add(v.deckt);
      const frei=angreifer.filter(a=>!belegt.has(a));
      for(const v of verteidiger){
        if(!voll&&v.reevDeckung>0)continue;
        let naechster=null,minD=Infinity;
        for(const a of frei){ const d=dist(v,a); if(d<minD){minD=d;naechster=a;} }
        if(naechster){ v.deckt=naechster; frei.splice(frei.indexOf(naechster),1); }
        // UEBERZAHL DECKT DOPPELT, statt danebenzustehen.
        //
        // Die zweite Ursache von Chris' Fund. Ist `frei` leer, blieb ein Verteidiger
        // bisher ohne Mann — bei sechs gegen zwei standen also VIER Verteidiger
        // unbeschaeftigt herum, waehrend die zwei Angreifer frei warfen. Genau deshalb
        // holte ein Einzelspieler mehr Punkte als drei.
        //
        // Jetzt nimmt ein ueberzaehliger Verteidiger den naechstgelegenen Angreifer,
        // obwohl der schon gedeckt ist. Ein eigener Doppel-Mechanismus ist dafuer nicht
        // noetig: `gedoppelt` in entscheideBallaktion zaehlt die Verteidiger im
        // BEDRAENGT_RADIUS, nicht die Zuteilung — wer zugeteilt ist, laeuft hin
        // (bewegeSpielerLive folgt `u.deckt`) und wird dort automatisch als zweiter
        // Decker gezaehlt, mit dem bestehenden doppelMalus.
        //
        // AUSDRUECKLICH NUR BEI ECHTER UEBERZAHL. Ohne diese Bedingung wuerde die Regel
        // auch bei voller Besetzung greifen: `frei` kann dort leer sein, wenn andere
        // Verteidiger ihren Mann behalten (voll=false), und ein neu bewertender
        // Verteidiger wuerde dann grundlos doppeln. Mit der Bedingung ist das Verhalten
        // bei gleicher Spielerzahl zeichenweise das alte.
        else if(verteidiger.length>angreifer.length&&angreifer.length>0){
          let ziel=null,zd=Infinity;
          for(const a of angreifer){ const d=dist(v,a); if(d<zd){zd=d;ziel=a;} }
          v.deckt=ziel;
        }
        // MISMATCH (s. Konstantenblock BEWEGUNGS-DYNAMIK oben): zwei Abstaende zwischen
        // dem EINEN Verteidigungswert der Disziplin (ABWEHR) und dem, was der zugeteilte
        // Angreifer mitbringt — auf 0..1 normiert, bei Gleichstand oder Ueberlegenheit
        // des Verteidigers exakt 0. Ein 0er-Mismatch schaltet unten JEDEN Effekt aus
        // (kein veraendertes Tempo, kein veraenderter Abstand, kein rr()-Wurf), die
        // Deckung eines ebenbuertigen Paares ist also zeichenweise die von vorher.
        // Hier berechnet und nicht in bewegeSpielerLive: die Werte gehoeren zur
        // ZUTEILUNG, nicht zum Tick, und aendern sich nur mit ihr.
        if(v.deckt){
          const spanne=(x)=>Math.max(0,Math.min(1,x/MISMATCH_SPANNE));
          v.mismatchTempo=spanne((v.deckt.LAUFTEMPO+v.deckt.AUFBAU)/2-v.ABWEHR);
          v.mismatchWucht=spanne(v.deckt.SCHUSS_NAH-v.ABWEHR);
        } else { v.mismatchTempo=0; v.mismatchWucht=0; }
        // PLATZHALTER, nach Fables Vorschlag (Awareness liest das Feld). Der Mismatch-
        // Aufschlag steht bewusst HIER und nicht als weiterer Multiplikator im Tick: wer
        // seinem Mann klar unterlegen ist, sortiert die Lage auch seltener neu — dieselbe
        // Groessenordnung wie der ABWEHR-Term selbst (0,5-2,0s -> hoechstens ~+0,9s).
        v.reevDeckung=(0.5+(100-v.ABWEHR)/100*1.5)*(1+(v.mismatchTempo||0)*0.6);
      }
    }
  }

  // VORLAGEN AUS DER BERUEHRUNGSKETTE (nur Hockey, Impact-Verteilung-Recherche 5.4): statt
  // eines einzelnen Zeitfensters (ASSIST_FENSTER, weiterhin fuer die Passqualitaets-Kette
  // in Kraft, s. hockeyPassQualBonus) haelt die Kette die letzten BIS ZU DREI Ballbesitzer
  // DERSELBEN Seite fest — verliert die Seite den Puck, beginnt die Kette bei null, ein
  // Turnover darf keine Vorlage "von vorhin" ueberleben. Aufeinanderfolgende Beruehrungen
  // DESSELBEN Spielers (Dribbeln, mehrere Ticks am Puck) zaehlen nur einmal.
  function merkeBeruehrung(u){
    if(!istHockey())return;
    if(fsLive.beruehrungSeite!==u.side){fsLive.beruehrungKette=[];fsLive.beruehrungSeite=u.side;}
    const kette=fsLive.beruehrungKette;
    if(kette[kette.length-1]!==u)kette.push(u);
    if(kette.length>3)kette.shift();
  }

  function ballUebernehmen(u){
    for(const team of FSTEAM)for(const x of team)x.hatBall=false;
    u.hatBall=true; fsLive.ball.traeger=u; fsLive.ball.frei=null;
    merkeBeruehrung(u);
    if(laufwegeVon())lwZ(u).ballSeit=fsT; // LAUFWEG-MODUL (Wurf-Absicht), Anzeige/Sonde
    // Kein Assist-Fenster: hierher kommt man ueber Rebound, Steal, Anwurf oder neuen
    // Angriff — nie ueber ein Zuspiel (das laeuft ueber loeseFlugAuf, s. dort).
    u.frischerPassVon=null;
    // Neuer Ballfuehrer beginnt seinen Dribbel-Zyklus bei Handhoehe (Phase 0), nicht
    // mitten in einem fremden Bounce — sonst haette der Ball beim Passwechsel einen
    // sichtbaren Sprung in der Hoehe.
    fsLive.ball.dribbelT=0;
    // EINZIGE Stelle, an der festgelegt wird, wer angreift — Opus-Review-Fund:
    // `fsLive.amBall` wurde beim Aufbau einmal zufaellig gesetzt und danach nie wieder
    // aktualisiert, `bewegeSpielerLive` fragte stattdessen `fsLive.ball.traeger?.side`
    // ab, was waehrend Flug/freiem Ball `null` ist — dann liefen ALLE zwoelf Spieler in
    // die Ruheformation zurueck, weit weg vom Korb, und blieben dort haengen (der Ball
    // konnte bis zu 30s ungeholt liegen bleiben).
    fsLive.amBall=u.side;
    u.reevBall=0.25; // PLATZHALTER — kurze, feste Schonfrist direkt nach Ballerhalt
    // Opus-Review-Fund #11: `fsLive.fastbreak` endete bisher NUR ueber `fsT<bis` — es
    // ueberlebte damit Korberfolg, Ballverlust und jeden Possession-Wechsel. Konkret: holt
    // das fastbreakende Team seinen EIGENEN Fehlwurf, blieb das Fenster (samt ausgesetzter
    // gegnerischer Deckung und Wurfbonus) in einer ganz gewoehnlichen Halbfeld-Situation
    // aktiv. Jeder Ballwechsel loescht es jetzt hier; die drei echten Fastbreak-Ausloeser
    // (Steal, Interception, Defensiv-Rebound) rufen `startFastbreak` bewusst NACH diesem
    // Aufruf wieder auf, damit ein frisch gestartetes Fenster nicht sofort geloescht wird.
    //
    // Opus-Review-2-Fund (A10): stand bisher NACH zuordneDeckung(true) — lief dieser
    // Aufruf hier waehrend ein ALTES Fenster noch als aktiv galt (fsT<bis), ueberspringt
    // zuordneDeckung(true) genau die Seite, fuer die es lief, obwohl DIESER Ballwechsel das
    // Fenster gerade beenden soll. Jetzt zuerst loeschen, dann voll neu zuordnen.
    fsLive.fastbreak=null;
    zuordneDeckung(true);
  }

  // VIERTEL-STRUKTUR (Auftrag 1, s. VIERTEL_ANZAHL_BASKETBALL-Kommentar oben): JEDER
  // Aufrufer von naechsterAngriff() steht per Konstruktion an einem toten Ball — ein
  // Korberfolg, ein Turnover oder ein Defensiv-Rebound sind in diesem Motor genau die
  // Momente, in denen die naechste Possession beginnt. Das ist deshalb die EINE Stelle,
  // an der die Viertelgrenze geprueft wird: kein zusaetzlicher Zeit-Beobachter, kein
  // Mitten-im-Wurf-Abbruch (ein Ballflug laeuft in stepBasketballLive immer erst zu Ende,
  // s. `if(flug){...}`-Zweig dort, bevor loeseFlugAuf ueberhaupt naechsterAngriff ruft).
  // Ueberschreitet die Uhr die Grenze WAEHREND einer laufenden Possession (Schussuhr
  // erzwingt spaetestens nach SCHUSSUHR_BASKETBALL Sekunden einen Abschluss), greift die
  // Pause beim naechsten toten Ball danach — derselbe kurze Nachlauf, den auch ein reales
  // Team am Viertelende in Kauf nimmt (Foul/Einwurf lassen die Uhr selten exakt bei 0:00
  // toter Ball stehen).
  //
  // `ausViertelpause` kommt NUR von starteViertelpause()s eigenem Wiederanpfiff (unten):
  // Slots/Deckung sind zu diesem Zeitpunkt schon frisch zugeteilt (samt Rotation), eine
  // zweite zuordneSlots()-Runde hier wuerde die Rotation sofort wieder ueberschreiben.
  function naechsterAngriff(seite,ausViertelpause){
    const L=LIVE()||{perioden:VIERTEL_ANZAHL_BASKETBALL,periodenDauer:VIERTEL_DAUER_BASKETBALL};
    if(!ausViertelpause&&fsLive.viertel<L.perioden
       &&fsT>=fsLive.viertel*L.periodenDauer){
      starteViertelpause(seite);
      return;
    }
    fsLive.angriffSeit=0;
    lwBesitzNr++; // LAUFWEG-MODUL: Deny-Wechsel je Ballbesitz (modulweit, kein Spielerfeld)
    if(!ausViertelpause)zuordneSlots(seite);
    // FOOTBALL HAT KEINEN KONTINUIERLICHEN BALLBESITZ: jeder Wechsel ist eine neue Serie
    // mit eigenem Down/Distance/Feldstand (beginneFootballSerie ruft ballUebernehmen()
    // selbst mit auf und startet direkt den ersten Snap der neuen Serie).
    if(istFootball()){ beginneFootballSerie(seite); return; }
    ballUebernehmen(spielmacherLos(FSTEAM[seite]));
  }

  // BETRETEN DER VIERTELPAUSE. `naechsteSeite` ist die Seite, die den naechsten Angriff
  // eroeffnet haette, waere die Viertelgrenze nicht dazwischengekommen — genau die
  // eroeffnet nach der Pause auch tatsaechlich (s. Wiederanpfiff im "viertelpause"-Zweig
  // von stepBasketballLive).
  function starteViertelpause(naechsteSeite){
    const zuEnde=fsLive.viertel;
    // "Viertel" stand hier fest, obwohl die Disziplin ihr eigenes Wort mitbringt — im
    // Eishockey las der Feed "Ende 1. Viertel".
    const periode=(LIVE()||{}).periodeWort||"Viertel";
    feed(0,"Ende "+zuEnde+". "+periode+" — Stand "+fsPunkte[0]+":"+fsPunkte[1]+".",true,undefined,"zwischenstand");
    // LINESCORE-EINTRAG (Broadcast-Paket A, Punkt 4, 06.10.): EIN Eintrag je abgeschlossener
    // Periode, mit den PUNKTEN DIESER PERIODE (Delta gegen `fsPeriodenVorPunkte`, s. dessen
    // Deklaration) -- reiner Anzeige-Merker fuer renderLinescore(), nicht im stillen
    // Messmodus (`stumm`, wie HIGHLIGHTS/der Feed-Aufruf direkt darueber ihn schon beachten).
    if(!stumm){
      fsPeriodenStand.push({periode:zuEnde,a:fsPunkte[0]-fsPeriodenVorPunkte[0],b:fsPunkte[1]-fsPeriodenVorPunkte[1]});
      fsPeriodenVorPunkte=[fsPunkte[0],fsPunkte[1]];
    }
    // PUSTE IN DER PAUSE (Chris: „man laedt in pausen etwas auf"). Bewusst eine EINMALIGE
    // Gutschrift am Drittelwechsel und NICHT eine laengere Simulationspause: der
    // Kommentar an FELDSPIEL_ART.basketball.live haelt nachgemessen fest, dass schon eine
    // Anhebung von periodenPause auf 3,0 die Rangtreue verschiebt (0,772 -> 0,771), weil
    // die zusaetzlichen Leerlauf-Ticks denselben deterministischen Zufallsstrom
    // weiterschieben. Diese Zeile verbraucht keinen Tick und keinen rr()-Wurf.
    if(FB().puste)for(const team of FSTEAM)for(const u of team)
      u.puste=Math.min(u.pusteMax,u.puste+u.pusteMax*FB().puste.pause);
    fsLive.viertel=zuEnde+1;
    // ROTATION (Auftrag 2): s. zuordneSlots()-Kommentar fuer die Regel selbst. Beide
    // Seiten unabhaengig voneinander geprueft — bei Gleichstand bleibt es fuer beide bei
    // der Basissortierung.
    zuordneSlots(0,liegtZurueck(0));
    zuordneSlots(1,liegtZurueck(1));
    // FOKUS-DOPPELN, NEU BESTIMMT (s. berechneFokusAuto oben): "neu bestimmt bei jedem
    // Viertelwechsel", genau Chris' eigene Vorgabe aus der Recherche — ein Foulausstieg
    // oder die Rotation zwei Zeilen ueber koennen den bisher staerksten Feldspieler vom
    // Feld nehmen. Wuerfelt nichts, s. Kommentar dort: KEIN Wiederholungsrisiko fuer den
    // gemessenen Rho-Schaden, den ein vorgezogenes zuordneDeckung(true) hier auslöste
    // (naechster Kommentar) — diese Funktion ruft zuordneDeckung nicht auf.
    berechneFokusAuto();
    // TAKTIK-KARTE, NEU BESTIMMT BEI JEDEM VIERTELWECHSEL (s. berechneTaktikAuto oben):
    // derselbe Rhythmus wie der Fokus, fuer eine kuenftige Mechanik, die auf eine
    // Rotation/einen Foulausstieg reagieren soll.
    berechneTaktikAuto();
    // BEWUSST KEIN zuordneDeckung(true) hier, obwohl Chris' Formulierung beide Funktionen
    // nennt: der Wiederanpfiff (naechsterAngriff(...,true) im "viertelpause"-Zweig von
    // stepBasketballLive) laeuft ueber ballUebernehmen(), das zuordneDeckung(true) ohnehin
    // IMMER voll aufruft — ein zweiter Aufruf hier waere nicht wirkungslos, sondern
    // schaedlich: durchgemessen (miss-basketball-rangtreue.mjs, n=120, 6v6) zog eine
    // VORGEZOGENE Extra-Zuteilung genau an diesen drei Zeitpunkten rho auf 0,722 (Ziel
    // 0,740) und drehte die Rollenprobe V weit ueber ihr Ziel hinaus (FG −8,9 Pp, Punkte
    // −41,1 %) — die Deckung ordnete sich dann fuer die Restdauer der Pause auf Positionen
    // ein, die der gleich folgende echte Ballwechsel sofort wieder verwarf, und die
    // Simulation reagiert auf diese Art vorgezogener Positionsaenderung empfindlich (die
    // Folgeticks haengen an denselben Abstaenden). Ohne den Zweitaufruf (hier gemessen):
    // rho 0,748-0,757, Rollenprobe V −7,3 bis −8,3 Pp FG / −30,2 bis −33,2 % Punkte — beides
    // naeher an bzw. innerhalb von Chris' Zielen als der Ausgangsstand.
    // Ballzustand hart geraeumt, wie beim Betreten der Freiwurf-Standphase
    // (starteFreiwuerfe) — waehrend der Pause ist nichts "im Spiel".
    fsLive.ball.traeger=null; fsLive.ball.flug=null; fsLive.ball.frei=null;
    fsLive.reboundKampf=null; fsLive.fastbreak=null;
    fsBall={sichtbar:false,x:0,y:0};
    for(const team of FSTEAM)for(const u of team)u.hatBall=false;
    fsLive.phase="viertelpause";
    // Simulationspause UNVERAENDERT bei periodenPause/VIERTELPAUSE_DAUER_BASKETBALL (1,0 s,
    // s. die beiden Kommentare dort fuer die Begruendung: laenger gemacht, verschiebt das
    // rho winzig ueber die Zufallskette in bewegeSpielerLive). Overlay und Buzzer haengen
    // NICHT an dieser Zahl.
    fsLive.viertelpause={t:0,dauer:(LIVE()||{}).periodenPause||VIERTELPAUSE_DAUER_BASKETBALL,naechsteSeite};
    // PAUSENBUZZER (Chris' Fund 06.09.: "da fehlt der Pausenbuzzer") — bislang lief die
    // Pause komplett lautlos ab, derselbe buzzer.mp3 wie beim Schlusspfiff (s. weiter unten
    // im "fsT>=SPIELDAUER"-Zweig), nur leiser: der Schlusspfiff beendet das ganze Spiel,
    // eine Viertelpause nur einen Abschnitt davon.
    if(feldspielDisc==="basketball")bkSfx("buzzer.mp3",0.6);
    // SICHTBARER BREAK (dieselbe Luecke wie beim Ton: es gab bisher kein Overlay, nur den
    // Feed-Text oben — dafuer muesste man aber ins Log schauen, waehrend die Spieler auf
    // dem Feld einfach weiterliefen, als sei nichts passiert). Dieselbe Overlay-Technik wie
    // Einlauf/Endstand (feste #id, hidden-Attribut, s. battle-mode.css .viertelpause) statt
    // eines neuen Canvas-Zeichenpfads — der Break ist Text/Zahl, kein Sprite.
    //
    // EIGENE ECHTZEIT-UHR STATT fsLive.viertelpause FUER DIE SICHTBARKEIT: die Simulation
    // pausiert absichtlich nur die knappe 1,0 s von oben (Rangtreue-Sicherheit), aber ein
    // Overlay, das genauso kurz aufblitzt, waere kaum lesbar — "Pause — Viertel 1 von 4"
    // plus Stand braucht mehr als eine Sekunde. vpSichtbarBis ist deshalb ein reiner
    // Wandzeit-Zeitstempel (performance.now()), den nur updateHudFeldspiel liest (dort laeuft
    // ohnehin jeden gezeichneten Frame ein DOM-Update, unabhaengig von stepFeldspiel/fsT) —
    // die Abnahme-Sonde (feldspielProbe) ruft stepFeldspiel() direkt und nie
    // updateHudFeldspiel, diese Uhr beeinflusst also nichts Zaehlbares. Halbzeit (nach dem
    // halben Spiel, hier Viertel 2 von 4) bekommt mehr Anzeigezeit als eine gewoehnliche
    // Viertelpause, wie beim realen Vorbild — auch das rein kosmetisch.
    const perioden=(LIVE()||{}).perioden||VIERTEL_ANZAHL_BASKETBALL;
    const istHalbzeit=perioden>=4&&zuEnde===Math.floor(perioden/2);
    // jetztMs() statt performance.now() direkt (A0.2, s. Definition oben bei sondenAktiv):
    // im echten Spiel identisch, im Sonden-Modus die simulationsgebundene Uhr.
    vpSichtbarBis=jetztMs()+(istHalbzeit?3600:2000);
    const vp=document.getElementById("viertelpause");
    if(vp){
      const titel=document.getElementById("vpTitel"), sub=document.getElementById("vpUntertitel");
      if(titel)titel.textContent=istHalbzeit?"Halbzeit":"Pause";
      if(sub)sub.textContent="Ende "+zuEnde+". "+periode+" — Stand "+fsPunkte[0]+":"+fsPunkte[1]+".";
      vp.hidden=false;
    }
  }

  // WER DEN ANGRIFF EROEFFNET. Frueher ein lineares gewichtetesLos ueber AUFBAU — bei
  // realistischen Werten (Spielmacher 83, Rest 54) sind das 26 % gegen 17 % je Mitspieler,
  // also fast Reihum. Derselbe Nullpunkt/Exponent wie beim Rebound-Zweikampf (s. dort):
  // der Spielmacher bringt den Ball jetzt in gut der Haelfte aller Angriffe selbst hoch,
  // der Rest verteilt sich weiter. Ohne das gibt es kein Spielmacher-Profil im Boxscore —
  // ein hoher AUFBAU-Wert wirkt nur, wenn der Spieler den Ball auch in die Hand bekommt.
  function spielmacherLos(team){
    // Der Torwart eroeffnet keinen Angriff — er steht im Tor. Nur wenn er der einzige
    // Spieler waere, bekommt er den Puck (dann gibt es ohnehin keinen anderen).
    const feld=team.filter(u=>!stehtImTor(u)&&aufDemEis(u));
    return gewichtetesLosNach(feld.length?feld:team,u=>losGewicht(u.AUFBAU));
  }

  function logZug(seite,art,extra){
    const e=Object.assign({seite,art},extra);
    fsZuege.push(e);
    fsZeiger=fsZuege.length;
    return e;  // fuer BB_EVT (Basketball-Defense-Zaehler, 28.11.); kein Aufrufer vor dem 28.11. liest das
  }

  // "SPIEL DES TAGES" — DREI MOMENTE (Fable-Konzeptpapier docs/design/fable-ideen-feldspiel-
  // 30-09.md, Abschnitt 2.1, Task #31 Paket 1; hier bewusst NUR dieser Teil umgesetzt, s.
  // PR-Beschreibung fuer die Begruendung, warum der zweite Teil des Papiers -- eine spaeter
  // nachgespielte, Sekunde-fuer-Sekunde-identische Bild-Wiederholung -- NICHT gebaut wurde).
  //
  // KLASSE A, REINE NACHLESE: liest ausschliesslich `fsZuege` (das Ereignisprotokoll), das der
  // bereits gelaufene `M.lauf()`-Durchgang in `spieleFeldspiel()` ohnehin vollstaendig
  // geschrieben hat, bevor diese Funktion aufgerufen wird -- kein `rr()`, kein neuer Zustand,
  // keine zweite Simulation, keine Aenderung an `fsPunkte`/`wert()`/`feldspielWert()`. Exakt das
  // Muster, das `kuerBerechneReplay()` (Eiskunstlauf, PR #1103) fuer dieselbe Klasseneinstufung
  // vormacht: bereits enthuellte/berechnete Ereignisse werden nur noch ausgewaehlt und erzaehlt,
  // nicht neu gewuerfelt.
  //
  // WARUM KEIN "WIRKLICHER" REPLAY (das Papier selbst, nicht belastbar gepruefte Annahme "es ist
  // woertlich dieselbe Simulation"): zwei am Code nachgemessene Gruende, beide vom Papier selbst
  // als "nicht gelesen" offengelassen.
  //   1. `buildArenaTeam()`/`buildArenaAufstellungBeide()` (arena-kader-adapter.ts /
  //      arena-aufstellung-adapter.ts) lesen den AKTUELLEN Spielstand, keine zum Spieltag
  //      eingefrorene Kopie -- ein spaeter erneut mit demselben Seed gestarteter Lauf wuerde nach
  //      einer Verletzung, einem Transfer oder einem Attributsprung einen ANDEREN Kader
  //      simulieren und damit ein anderes Ergebnis zeigen als das gebuchte.
  //   2. Hockeys `ZEIT_DEHNUNG.hockey=2` (reine Sendezeit-Streckung fuer den interaktiven
  //      `loop()`) liesse `stepSim()` beim Nachspielen mit halbiertem `dt` je Tick laufen statt
  //      mit dem festen 1/60, das `M.lauf()`/die Headless-Wertung nutzen -- andere `dt`-Folge,
  //      andere `rr()`-Ziehungen, ein anderer Spielverlauf fuer dieselbe Saat.
  // Beides liesse sich beheben (eingefrorene Attribut-Boegen, ein eigener dt=1/60-Treiber ohne
  // ZEIT_DEHNUNG), ist aber neue Architektur, keine reine Anzeige -- und genau dafuer sagt der
  // Auftrag "falls unklar ist, ob es nur Anzeige ist, BAUE ES NICHT".
  //
  // AUSWAHL (bewusst einfach und ohne Punktezahl, s.u.):
  //   Fuehrungswechsel  -> der ERSTE "treffer"-Zug, der eine Seite erstmals in Fuehrung bringt.
  //   Entscheidend      -> der LETZTE Fuehrungswechsel zugunsten der Seite, die laut `finaleSeiten`
  //                        (der echten `fsPunkte`-Endzaehlung, NICHT der hier genaeherten Zaehlung)
  //                        tatsaechlich gewinnt. Bei Unentschieden gibt es keinen.
  //   Turnover          -> der Ballverlust unmittelbar VOR diesem Treffer (sonst der letzte
  //                        Ballverlust des Spiels); "turnover" (Basketball-Fehlpass) und "steal"
  //                        (Basketball/Football/Hockey-Stoerung) zaehlen gleichermassen.
  // Faellt der entscheidende Treffer mit dem ersten Fuehrungswechsel zusammen (eine Seite fuehrt
  // von da an durch), werden beide zu EINEM Moment zusammengefasst statt denselben Zug zweimal zu
  // nennen.
  //
  // KEINE PUNKTEZAHL IN DER AUSGABE: `fsZuege` erfasst nicht jeden Punktzuwachs (Footballs
  // Extra-Punkt haengt `fsPunkte` hoch, ruft aber nie `logZug()` auf, s. Kommentar bei
  // `updateHudFeldspiel()`, "GEPRUEFT, F1-BROADCAST-AUDIT RUNDE 2") -- eine aus `fsZuege`
  // nachgerechnete laufende Punktzahl koennte deshalb vom echten Endstand abweichen. Diese
  // Funktion nennt deshalb nur WER und WAS, nie eine Zwischenpunktzahl.
  function berechneFeldspielMomente(zuege,finaleSeiten){
    const naeherung=[0,0];
    let fuehrung=null;
    const fuehrungswechsel=[];
    for(let i=0;i<zuege.length;i++){
      const z=zuege[i];
      if(z.art!=="treffer"||typeof z.punkte!=="number")continue;
      naeherung[z.seite]+=z.punkte;
      const neu=naeherung[0]===naeherung[1]?null:(naeherung[0]>naeherung[1]?0:1);
      if(neu!==null&&neu!==fuehrung)fuehrungswechsel.push({idx:i,zug:z,seite:neu});
      fuehrung=neu;
    }
    const momente=[];
    if(fuehrungswechsel.length){
      const erster=fuehrungswechsel[0];
      momente.push({typ:"fuehrungswechsel",seite:erster.seite,spieler:erster.zug.spieler?.n??null});
    }
    const gewinner=finaleSeiten[0]===finaleSeiten[1]?null:(finaleSeiten[0]>finaleSeiten[1]?0:1);
    let entscheidend=null;
    if(gewinner!=null){
      for(let i=fuehrungswechsel.length-1;i>=0;i--){
        if(fuehrungswechsel[i].seite===gewinner){ entscheidend=fuehrungswechsel[i]; break; }
      }
    }
    if(entscheidend&&fuehrungswechsel.length&&entscheidend.idx===fuehrungswechsel[0].idx){
      // Derselbe Zug wie der Fuehrungswechsel oben -- nicht doppelt nennen, nur umbenennen.
      momente[0].typ="fuehrungswechselEntscheidend";
    } else if(entscheidend){
      momente.push({typ:"entscheidend",seite:entscheidend.seite,spieler:entscheidend.zug.spieler?.n??null});
    }
    const istTurnover=(z)=>z.art==="turnover"||z.art==="steal";
    let turnoverZug=null;
    const suchGrenze=entscheidend?entscheidend.idx:zuege.length;
    for(let i=suchGrenze-1;i>=0;i--){ if(istTurnover(zuege[i])){ turnoverZug=zuege[i]; break; } }
    if(!turnoverZug){
      for(let i=zuege.length-1;i>=0;i--){ if(istTurnover(zuege[i])){ turnoverZug=zuege[i]; break; } }
    }
    if(turnoverZug){
      // "steal" traegt die Seite des STOERENDEN Verteidigers, nicht die des Ballverlierers --
      // bei "turnover" (Basketball-Fehlpass) ist `seite` bereits die Seite des Verlierers.
      const verliererSeite=turnoverZug.art==="steal"?1-turnoverZug.seite:turnoverZug.seite;
      momente.push({typ:"turnover",seite:verliererSeite,spieler:turnoverZug.spieler?.n??null});
    }
    return momente;
  }

  // Wie offen EIN Mitspieler fuer einen Pass VON `von` ist: sein eigener Deckerabstand
  // (naeher dran = weniger offen) MAL ein Abschlag, falls irgendein Verteidiger nah an
  // der geraden Passlinie zwischen `von` und ihm steht (distZuLinie existiert bereits
  // fuer die Interception in passeAb — hier VOR der Entscheidung gelesen statt nur
  // danach als Strafe). Fables Fund: der Passgeber "sieht" bisher keine Verteidigung,
  // waehlt rein nach ABSCHLUSS. PLATZHALTER-Formel.
  function offenheitFuerPass(von,ziel){
    const decker=FSTEAM[1-ziel.side].find(v=>v.deckt===ziel);
    let offen=Math.min(1,Math.max(0.2,(decker?dist(ziel,decker):200)/60));
    let minLinie=Infinity;
    // Opus-Review-Fund #5: `von`s eigener Decker steht per Definition dicht an `von` —
    // also IMMER "auf der Linie", genau dann, wenn Kick-Out ueberhaupt gerufen wird
    // (bedraengnis>0 heisst deckerAbstand<30px). Ohne Ausschluss bekam JEDER Kandidat
    // denselben 0,35er-Abschlag, der sich durch die Normierung in gewichtetesLosNach
    // wieder heraushob — der Passlinien-Term wirkte in genau der Situation nicht, fuer
    // die er gebaut wurde.
    for(const v of FSTEAM[1-von.side]){
      if(v.deckt===von)continue;
      const d=distZuLinie(v,von,ziel); if(d<minLinie)minLinie=d;
    }
    if(minLinie<40)offen*=0.35; // PLATZHALTER
    return offen;
  }
  // Gewichtetes Los ueber eine frei waehlbare Bewertungsfunktion statt eines festen
  // Attributnamens (gewichtetesLos oben kann das nicht) — deterministisch ueber rr().
  function gewichtetesLosNach(liste,gewichtFn){
    const gewichte=liste.map(x=>Math.max(0.01,gewichtFn(x)));
    const summe=gewichte.reduce((s,x)=>s+x,0);
    let r=rr()*summe;
    for(let i=0;i<liste.length;i++){ r-=gewichte[i]; if(r<=0)return liste[i]; }
    return liste[liste.length-1];
  }
  function offensterMitspieler(mitspieler,von){
    // KEIN RUECKPASS ZUM TORWART. Er steht in der leeren eigenen Zone, sein Decker ist
    // weit weg und die Passlinie frei — nach jedem Mass, das diese Funktion kennt, ist er
    // der offenste Mann auf dem Eis. Nachgemessen gingen dadurch 282 von 1147 Paessen zu
    // ihm (bei drei gegen drei 48 %), im Schnitt ueber 532 px, und 21 % seiner eigenen
    // Rueckpaesse wurden abgefangen. Der Torwart war damit der Spielmacher der
    // Mannschaft. Er bekommt den Puck jetzt nur noch so, wie ein Torwart ihn bekommt:
    // ueber einen Schuss, einen Abpraller oder einen losen Puck in seinem Torraum.
    if(istHockey()){
      const feld=mitspieler.filter(m=>!stehtImTor(m)&&aufDemEis(m));
      // Nur ersetzen, wenn ueberhaupt ein Feldspieler uebrig bleibt: die Aufrufer geben
      // das Ergebnis ungeprueft an passeAb weiter, ein null liefe dort ins Leere. Bleibt
      // nur der Torwart, ist er tatsaechlich die letzte Anspielstation.
      if(feld.length)mitspieler=feld;
    }
    // Ein Spieler im Roll-Fenster (gerade geblockt und zum Korb geschnitten) ist die
    // Belohnung fuers Screenen — sein Passgewicht verdreifacht sich fuer das Fenster
    // (Fables Vorschlag), unabhaengig von seiner sonstigen Offenheit.
    //
    // Opus-Review-2-Fund (A5/B, Usage-Einzeiler): Passgewicht lief bisher NUR ueber
    // ABSCHLUSS — ein Wert, der nichts mit der tatsaechlichen Trefferchance zu tun hat
    // (die haengt allein an TECHNIK/TEAMGEIST). Ergebnis: ein reiner dex/power/speed-
    // "Scorer" bekam den Ball oft und verwarf ihn haeufig, der beste tatsaechliche Schuetze
    // (hohe TECHNIK/TEAMGEIST, niedrige ABSCHLUSS) wurde fast nie gesucht.
    //
    // Zwei durchgemessene Alternativen verworfen: `qualitaet` allein ersetzen (57,7 Pp,
    // dexterity/power/speed fallen dabei auf 0 % — sie haben sonst keinen zweiten Kanal)
    // und `qualitaet` hoch drei mit ABSCHLUSS-Rezept-Umbau (47,1 Pp, TECHNIK-Attribute
    // sitzen dann doppelt — einmal im Rezept, einmal in der Formel hier — und ueberzeichnen
    // sich gegenseitig). Jetzt beide Werte MULTIPLIZIERT: ABSCHLUSS bleibt eigenstaendig
    // (haelt dexterity/power/speed sichtbar), `qualitaet` straft einen schlechten Schuetzen
    // zusaetzlich ab, egal wie hoch seine ABSCHLUSS ist. Exponent auf `qualitaet` durchgemessen:
    // hoch 1 -> 36,6 Pp (intelligence faellt auf 4 %, viel zu schwach), hoch 2 -> 36,8 Pp bei
    // spuerbar besserer Verteilung (intelligence 11,6 %) — gewaehlt. Bleibt insgesamt ueber
    // dem alten 18,7-Pp-Stand (der eigentliche Bug — falscher Spieler bekommt den Ball — ist
    // damit behoben; die Restabweichung ist Arbeit fuer eine weitere Messrunde, PLATZHALTER).
    // BEWUSST NICHT auf schussSkillFuer umgestellt, obwohl es nach der Wurf-Distanz-
    // Aufspaltung naeher an der tatsaechlichen Trefferchance läge: qualitaet() faellt in
    // eine gewichtetesLosNach-LOTTERIE (WER den Ball bekommt) — genau die Kategorie
    // Formel, die laut den Funden oben (Opus-Review-2, direkt darueber) schon kleine
    // Aenderungen in grosse, nicht-monotone Pp-Spruenge uebersetzt, weil eine andere
    // Ballverteilung die Anzahl nachfolgender rr()-Aufrufe verschiebt (Auswahl-Kaskade,
    // nicht nur ein veraenderter Erfolgswert). TECHNIK bleibt hier deshalb unangetastet,
    // exakt wie vor der Wurf-Distanz-Aufspaltung — die Distanz-Differenzierung sitzt
    // bereits dort, wo sie hin muss (technikMake in entscheideBallaktion), nicht hier.
    const qualitaet=(m)=>Math.max(0.01,0.16+m.TECHNIK*0.0050+m.TEAMGEIST*0.0060);
    // AUSBRUCH (Chris: "falls sie dann den Pass kriegen"): derselbe Bonus und dieselbe
    // Bauform wie beim Roll-Fenster daneben — ein Spieler, der gerade allein Richtung
    // Korb davonlaeuft, ist die naheliegende Anspielstation, unabhaengig von seiner
    // sonstigen Bewertung. Ohne diesen Faktor bleibt der Ausbruch reine Optik: der
    // Ballfuehrer traegt den Ball selbst hoch und der Schnelle laeuft nebenher.
    // Multiplikator statt Sonderfall, damit ein schlechter Abschlussspieler auch im
    // Ausbruch nicht zum bevorzugten Ziel wird, sondern nur ein wahrscheinlicheres.
    const ausbrecher=fsLive&&fsLive.fastbreak?fsLive.fastbreak.ausbrecher:null;
    // EINGRIFF (c) DES NBA2K-MODELLS (docs/design/battle-mode-nba2k-modell-plan.md §3c).
    //
    // ZWEI AENDERUNGEN, beide an der Frage "wer bekommt den Ball", keine an einem
    // Erfolgswert:
    //
    //   1. ABSCHLUSS geht ueber losGewicht ein statt linear. Linear sind ABSCHLUSS 70
    //      gegen 36 nur 66:34 Ballanteil — bei zwei bis drei Wuerfen je Spieler und Spiel
    //      ist das nicht von einem Muenzwurf zu unterscheiden. Mit Nullpunkt 20 und
    //      USAGE_KAPPA=2 sind es 91:9. Die Formkonstanten sind dieselben wie bei
    //      spielmacherLos und dem Rebound-Zweikampf, das ist keine neue Bauform.
    //      BEWUSST kappa 2 und nicht LOS_KAPPA(3): diese Lotterie steckt in einer
    //      Auswahl-KASKADE (wer den Ball bekommt, entscheidet ueber alle folgenden
    //      Ereignisse mit), waehrend Rebound/Spielmacher ein einzelnes Ereignis vergeben.
    //
    //   2. Der Decker des Passziels zaehlt mit. Bisher las die Formel ueber
    //      offenheitFuerPass nur, wie WEIT der Decker weg steht — nie, WIE GUT er ist.
    //      Ein Ziel, das ein Spitzenverteidiger deckt, ist eine schlechtere Anspielstation
    //      als eines, das ein Mitlaeufer deckt, auch bei gleichem Abstand. Das ist
    //      dieselbe Denkfigur wie (b1), eine Stufe frueher: die Paarung zaehlt, nicht der
    //      Absolutwert einer Seite.
    //
    // DREHPUNKT ABWEHR_MITTEL=41,7 ist ein MESSWERT (mittlere ABWEHR aller Spieler, 40
    // Spiele des Vorher-Stands), kein gesetzter. Bei durchschnittlicher gegnerischer
    // ABWEHR ist der Faktor exakt 1 — die Formel nimmt also im Mittel niemandem Gewicht
    // weg, sie verteilt es nur um. Mit 1/(1+x) statt (1-x) bleibt er zudem strikt positiv.
    //
    // qualitaet(m)^2 bleibt UNVERAENDERT stehen: der Kommentar darueber dokumentiert drei
    // durchgemessene Alternativen, die alle schlechter waren.
    const deckerAbwehrVon=(ziel)=>{
      const v=FSTEAM[1-ziel.side].find(x=>x.deckt===ziel);
      return v?v.ABWEHR:ABWEHR_MITTEL;
    };
    const abwehrTeiler=(m)=>Math.max(USAGE_TEILER_MIN,Math.min(USAGE_TEILER_MAX,
      1/(1+(deckerAbwehrVon(m)-ABWEHR_MITTEL)*USAGE_ABWEHR_K)));
    // HOCKEY-SCHUETZENBONUS VERSUCHT UND WIEDER VERWORFEN (Impact-Verteilung-Recherche 5.3,
    // zweiter Teil; s. hockey-mechanik-angleichen.md): ein Multiplikator ueber
    // schussSkillFuer(m,tier) sollte den Passgeber zum besseren Schuetzen im jeweiligen
    // Tier lenken. Durchgemessen (miss-hockey-archetypen.mjs 48) drehte er stattdessen die
    // Sniper-Probe um: SCHUSS_NAH-Nahdistanz-rho von +0,30 auf −0,25, Terzil-dPp von +4,8
    // auf −4,4 Pp. Wahrscheinlicher Kanal: der bevorzugt angespielte gute Schuetze bekommt
    // dadurch MEHR, aber im Mittel schlechtere/bedraengtere Gelegenheiten (die Verteidigung
    // kann sich auf ihn einstellen), was seinen Vorteil in der Trefferquote mehr als
    // aufwiegt — dieselbe Selektionsverzerrung, vor der die Kommentare bei `passChance`/
    // `kickOutChance` an anderer Stelle schon warnen. Nicht eingebaut; die Schwellen-
    // Aenderung unten (schwelle) bleibt stehen, hat gemessen aber ohnehin keine Wirkung,
    // weil technikGate bei normalen Werten weit ueber jeder erreichbaren Schwelle liegt
    // (derselbe Befund wie im Rollout-Plan zu TECHNIK in Basketball).
    // GIVE-AND-GO-SCHNEIDEN (Option B, s. GIVE_AND_GO_PASS_MUL oben): derselbe Bonus-WERT
    // wie der bestehende Roll-Bonus (3, unveraendert), aber ueber `||` auf ein eigenes
    // Ereignis (cutBis) erweitert statt den bestehenden rollBis-Zweig umzuwidmen — beide
    // Fenster koennen sich zeitlich ueberlappen (ein Schneider, der danach noch zum
    // Screen gerufen wird), ohne dass sich der Bonus verdoppelt.
    const passGewicht=m=>
      losGewicht(m.ABSCHLUSS,USAGE_KAPPA)*Math.pow(qualitaet(m),2)
      *offenheitFuerPass(von,m)*abwehrTeiler(m)*((m.rollBis>fsT||m.cutBis>fsT)?GIVE_AND_GO_PASS_MUL:1)
      *(m.pusteMax>0&&FB().puste.passMin!=null?pusteFaktor(m,FB().puste.passMin):1)
      *(m===ausbrecher&&fsT<(m.ausbruchBis||0)?AUSBRUCH_PASS_MUL:1)
      // HOCKEY-ROLLEN (28.11.): Anspiele gehen eher zum Scorer, seltener zur Defensive. Ohne die Regel Faktor 1.
      *(hkR&&istHockey()?((r)=>r?(hkR.passRolle[r.fokus]||1):1)(hkRolle(m)):1);
    // BASKETBALL-PUSTE (22.11.): Beteiligungsboden `passBoden` -- jeder Mitspieler bekommt zusaetzlich ein Gewicht in Hoehe dieses
    // Anteils vom Mittel der Gewichte aller Anspielstationen (nur mit Puste-Rezept; sonst exakt der alte Aufruf).
    const boden=mitspieler.length>1&&FB().puste&&FB().puste.passBoden>0?FB().puste.passBoden:0;
    if(boden>0){
      let sw=0; for(const m of mitspieler)sw+=Math.max(0.01,passGewicht(m));
      const zusatz=boden*sw/mitspieler.length;
      return gewichtetesLosNach(mitspieler,m=>Math.max(0.01,passGewicht(m))+zusatz);
    }
    return gewichtetesLosNach(mitspieler,passGewicht);
  }

  // Der Ballfuehrer entscheidet — gedrosselt ueber reevBall, dieselbe Grundidee wie
  // Kampfs Zielwahl. `erzwingen` kommt von der Schussuhr: dann wird notfalls auch von
  // weit draussen ohne freien Wurf abgeschlossen, statt endlos zu dribbeln.
  function entscheideBallaktion(u,art,erzwingen){
    // DER TORWART SCHIESST NIE. Er spielt den Puck heraus — an den offensten Mitspieler,
    // oder, wenn keiner da ist, an die Bande (Klaeren). Ohne diese Sperre wuerde er die
    // normale Abschluss-Entscheidung durchlaufen und irgendwann auf das GEGNERISCHE Tor
    // schiessen, mitsamt Laufweg dorthin.
    //
    // FUEHRUNGS-RIEGEL IN DER ENDPHASE (Konzeptreview T1): dieselbe Klaer-Aktion, ausgeloest
    // durch eine ZWEITE Bedingung statt der Torwart-Rolle. Gewinnt die FUEHRENDE Mannschaft
    // den Puck in der Endphase in der EIGENEN Haelfte, baut sie keinen Angriff auf, sondern
    // spielt ihn sicher weg — genau das "Point-Spieler tiefer, Klaeren an die Bande statt
    // Konter" aus dem Review. In der GEGNERISCHEN Haelfte gilt diese Sperre NICHT: ein
    // Spieler, der den Puck schon vorne hat (z.B. nach einem Abpraller oder einem
    // gescheiterten Wechsel des Gegners), darf weiter aufs — moeglicherweise leere — Tor
    // ziehen. Das ist bewusst dieselbe Code-Stelle wie der Torwart-Zweig, keine zweite,
    // separat gepflegte Klaer-Logik.
    if(stehtImTor(u)||hockeyRiegelKlaert(u)){
      const mitspieler=FSTEAM[u.side].filter(m=>m!==u);
      const ziel=mitspieler.length?offensterMitspieler(mitspieler,u):null;
      if(ziel){ passeAb(u,ziel); return; }
      // Klaeren: der Puck fliegt an die Bande in der eigenen Haelfte und ist wieder frei.
      const k=RINK();
      fsLive.ball.traeger=null; u.hatBall=false; u.lunge=0.4;
      feedRoutine(u.side,u.n+" klärt den Puck an die Bande.");
      fsLive.ball.frei=haltePuckImFeld({x:u.x+(u.side===0?90:-90),
        y:u.y<H/2?k.o+20:k.u-20, vonSeite:u.side});
      return;
    }
    const team=FSTEAM[u.side];
    const korbX=korbXVon(u.side);
    // Feld-Metrik (SPACING-MODUL): ohne `feld`-Block identisch zu dist().
    const zumKorb=feldLogikDist(u,{x:korbX,y:H/2});
    const querL=feldLogikDy(u);
    // WURFDISTANZ-KLASSIFIZIERUNG (Fable-Fund, Wurfmechanik-Runde): frueher nur ein
    // nah/fern-Bit, geometrisch nicht am gezeichneten Dreier-Bogen ausgerichtet (s.
    // DREIER_RADIUS-Herleitung oben). Jetzt vier echte Stufen.
    const tier=klassifiziereWurfdistanz(zumKorb,false,querL);
    const decker=FSTEAM[1-u.side].find(v=>v.deckt===u)||null;
    const deckerAbstand=decker?dist(u,decker):999;
    // DOPPELN (Bedraengnis-Bugfix-Runde, s. Bericht): vorher gab es ausschliesslich
    // strikte 1:1-Manndeckung, kein Code erkannte je zwei Verteidiger auf einem
    // Angreifer. `naheVerteidiger` zaehlt ALLE Gegenspieler im Bedraengnis-Radius, nicht
    // nur den zugewiesenen `decker` — bei zwei oder mehr gilt der Ballfuehrer als
    // gedoppelt (der zweite kommt ueber die Hilfe-Bewegung in bewegeSpielerLive
    // zustande, die dafuer ihren eigenen Mann kurz freigibt).
    // DER TORWART BEDRAENGT NIEMANDEN (Overseer-Fund). Er steht per Definition dort, wo
    // die gefaehrlichsten Schuesse fallen — jeder Schuss aus dem Torraum zaehlte deshalb
    // als "gedoppelt" und bekam den vollen doppelMalus von 0,26, obwohl gar kein zweiter
    // Feldspieler in der Naehe war. Der Torwart ist die Huerde, die die Schussaufloesung
    // ohnehin schon abbildet; ein zweites Mal als Bedraenger zaehlt er doppelt.
    const naheVerteidiger=FSTEAM[1-u.side].filter(v=>!stehtImTor(v)&&dist(u,v)<BEDRAENGT_RADIUS);
    const gedoppelt=naheVerteidiger.length>=2;
    const imFastbreak=fsLive.fastbreak&&fsLive.fastbreak.seite===u.side&&fsT<fsLive.fastbreak.bis;
    // BASKETBALL-REGEL "DEFENSE" (B4/B5, 28.11.): eigener Fehler unter Druck oder ohne Puste (Schrittfehler, Ball im Aus).
    // Haengt an AUFBAU (Ballsicherheit) gegen den Druck des Deckers; ausser Puste steigt die Chance. Ohne Regel kein rr().
    if(bbR&&!erzwingen&&team.length>0){
      const druck=deckerAbstand<bbR.schrittDruckPx?(1-deckerAbstand/bbR.schrittDruckPx)*(gedoppelt?2:1):0;
      const muede=bbMuede(u);
      if(druck>0||muede){
        const p=bbR.schrittBasis*(druck+(muede?0.5:0))*Math.max(0.3,1+(50-u.AUFBAU)*bbR.schrittAufbauK)*(muede?bbR.toMul:1);
        bbDef(u).xto+=p;  // Erwartungs-Buchung (B2), kein rr()
        if(rr()<p){ bbEigenerFehler(u,decker); return; }
      }
    }
    // Live-Bedraengnis statt eines pauschalen Fernwurf-Abzugs: wer wirklich dicht dran
    // ist, senkt die Erfolgschance zusaetzlich — das gab es im Vorab-Modell nicht, weil
    // dort nie ein tatsaechlicher Deckerabstand vorlag. Im Fastbreak (Fables Fund) ist
    // die Verteidigung noch am Zurueckrennen — deutlich weniger Bedraengnis.
    // "Defense MUST be relevant" (Chris, woertlich): vorher haengte der Bedraengnis-Malus
    // NUR am Abstand, nie an der ABWEHR des Deckers selbst — ein 20-ABWEHR- und ein
    // 90-ABWEHR-Verteidiger druecken auf demselben Abstand denselben Malus. kontestFaktor
    // skaliert den Malus symmetrisch um ABWEHR=50 (dort exakt 1,0, Pp-neutral im Mittel).
    // Bewusst gemaessigt gehalten (0,7-1,3 bei ABWEHR 0-100) — genug, um einen starken
    // Verteidiger im Feed/Log spuerbar zu machen, ohne selbst der groesste Pp-Hebel zu
    // sein (s. Bericht: dieser Faktor allein war NICHT die Hauptursache der Pp-
    // Abweichung dieser Runde — das war WURF_BONUS, s. dortigen Kommentar).
    //
    // EINGRIFF (b1) DES NBA2K-MODELLS (docs/design/battle-mode-nba2k-modell-plan.md §3b).
    // Die Formel oben liest die ABSOLUTE Faehigkeit des Deckers — ein 90-ABWEHR-
    // Verteidiger drueckt gegen einen 95er-Schuetzen exakt so stark wie gegen einen 30er.
    // Genau das ist Chris' Beschwerde ("ein 90er-Defender macht schwaechere Gegenspieler
    // fertig"): Verteidigung ist eine PAARUNG, kein Absolutwert. Nachgemessen war die
    // Wirkung sogar vorzeichenverkehrt (Angreifer trafen gegen starke Decker um 1,5-4,6 Pp
    // BESSER, s. Plan §1).
    //
    // MITTELWERTTREU, und zwar exakt und nicht ungefaehr: setzt man
    // schussSkillFuer = KONTEST_PIVOT ein, kuerzt sich der Klammerausdruck auf
    // (0.7 + ABWEHR*0.006) — wortgleich die alte Formel. Der Mittelwert verschiebt sich
    // also genau um 0,006*(KONTEST_PIVOT - E[schussSkillFuer]), und KONTEST_PIVOT IST
    // dieser Erwartungswert: 57,3, gemessen ueber 1074 genommene Wuerfe des eingefrorenen
    // Vorher-Stands (40 Spiele, basketballProbe). Geaendert wird nur die SPREIZUNG.
    // KONTEST_K bleibt bei 0,006, also derselben Empfindlichkeit je Punkt wie bisher.
    //
    // An echten Paarungen dieses Kaders (Nahwurf, Greenkraut SCHUSS_NAH 74):
    //   gegen Tidesprinter (ABWEHR 71)  0,7+(57,3+71-74)*0,006 = 1,027
    //   gegen Krag'Zul     (ABWEHR 11)  0,7+(57,3+11-74)*0,006 = 0,666 -> geklemmt 0,55
    // Alt waeren es 1,126 bzw. 0,766 gewesen — unabhaengig davon, WER wirft.
    const kontestFaktor=decker
      ?Math.max(KONTEST_MIN,Math.min(KONTEST_MAX,
        0.7+(KONTEST_PIVOT+(bbR?bbDeckAbwehr(decker):hkR?hkAbwehrWert(decker):decker.ABWEHR)
             -schussSkillFuer(u,tier||klassifiziereWurfdistanz(zumKorb,true,querL)))*KONTEST_K))
      :1;
    // BUGFIX (Bedraengnis-Bugfix-Runde, 26.08., s. Bericht): gemessen ueber 400 Spiele/
    // 8.562 Feldwuerfe stieg die Trefferquote MIT sinkendem Deckerabstand (70,8 % offen
    // bis 83,0 % stark bedraengt) — die Verteidigung wirkte umgekehrt. Ursache bestaetigt
    // per Instrumentierung (temporaerer window.__diagWurf-Zaehler, nach der Messung
    // wieder entfernt): `bedraengnisGate` sass BISHER
    // sowohl im `technikGate`-Schwellenvergleich (entscheidet OB ueberhaupt geworfen wird
    // statt Kick-Out) als auch — skaliert — in `technikMake` (die tatsaechliche
    // Trefferchance). Bei starker Bedraengnis (<10px) nahmen dadurch nur 43,5 % der
    // Ballfuehrer den Wurf ueberhaupt, UND die genommenen hatten im Schnitt hoehere
    // TECHNIK (39,0) als der Gesamtpool in dieser Lage (33,0) — eine reine
    // Selektionsverzerrung: schlechtere Schuetzen wichen in dieser Lage auf den Kick-Out
    // aus, bevor ihr (eigentlich korrekter) Trefferchance-Malus je zaehlte. Die Stichprobe
    // "genommener bedraengter Wurf" bestand faktisch nur aus den ohnehin besseren
    // Schuetzen, was den expliziten Malus unten ueberkompensierte.
    //
    // FIX: `bedraengnisGate` fliesst NICHT MEHR in `technikGate` (das WANN/OB bleibt reine
    // Geduld-Funktion von TECHNIK/TEAMGEIST, unabhaengig vom Skill-neutralen Kick-Out-
    // Wuerfel weiter unten). Der Skill-Filter, der bedraengte Wuerfe haerter aussortierte
    // als offene, ist damit weg. "Ob/wann geworfen wird" wird durch die Bedraengnis nur
    // noch UEBER `kickOutChance` beeinflusst — ein reiner Zufallswuerfel, der an der
    // Bedraengnis selbst haengt, nicht an TECHNIK/TEAMGEIST des Schuetzen (s. dort). Die
    // tatsaechliche Trefferchance (`bedraengnisMake` in `technikMake`) bleibt der einzige
    // Kanal, ueber den Bedraengnis die TREFFERQUOTE veraendert — jetzt unverfaelscht durch
    // die vorherige Auswahlverzerrung. Koeffizient 0,18->0,46 angehoben (durchgemessen,
    // s. Bericht, mehrere Iterationen mit der 400-Spiele-FG%-Messung): nach dem
    // Selektions-Fix allein reichte der alte Wert nicht, um die reale FG%-Spanne
    // (~8-15 Punkte offen vs. stark bedraengt, NBA-Referenz) zu erreichen — die alte
    // Auswahlverzerrung hatte den Malus faktisch mitgetragen. Gemessen nach dem Fix:
    // GESAMT 71,4 % offen -> 58,9 % stark bedraengt (-12,5 Pp), 2P 76,6 %->55,1 %,
    // 3P 64,6 %->54,2 %.
    const bedraengnisGate=(imFastbreak?0.3:1)*Math.max(0,(BEDRAENGT_RADIUS-deckerAbstand)/BEDRAENGT_RADIUS)*0.46; // PLATZHALTER
    // DOPPELN: eigener, deutlich haerterer Term (nicht nur eine Verstaerkung von
    // kontestFaktor) — zwei Verteidiger sind mehr als ein staerkerer einer.
    const doppelMalus=gedoppelt?0.26:0; // PLATZHALTER, s. Bericht
    let bedraengnisMake=bedraengnisGate*kontestFaktor+doppelMalus;
    // BASKETBALL-REGEL "DEFENSE" (B3/B5, 28.11.): wer wie stark stoert. Der Decker stoert nach Rolle (Perimeter
    // staerker gegen den Dreier, Clutch Shot spart Kraft) und Puste (ausser Puste schwaecher); der Helfer beim
    // Doppeln nach seiner wirksamen Abwehr (Help Defense: Antizipation); der Ringschuetze (Rim Pressure) stoert
    // Wuerfe am Korb, auch wenn er nicht der Decker ist. `bbKtx` traegt die Anteile fuer die xStop-Gutschrift.
    // Ohne die Regel bleibt `bedraengnisMake` die Zeile darueber und `bbKtx` null.
    let bbKtx=null;
    if(bbR){
      const tierK=tier||klassifiziereWurfdistanz(zumKorb,true,querL);
      const rD=bbRolle(decker);
      let kMul=1;
      if(decker){
        if(rD&&rD.eng&&tierK==="fern")kMul*=bbR.perimeterFern;
        if(rD&&rD.sparen)kMul*=bbR.clutchKontest;
        if(bbMuede(decker))kMul*=bbR.kontestMul;
      }
      const teilDecker=bedraengnisGate*kontestFaktor*kMul;
      let helfer=null, teilHelfer=0;
      if(gedoppelt){
        for(const v of naheVerteidiger)if(v!==decker&&(!helfer||bbAbwehrHilfe(v)>bbAbwehrHilfe(helfer)))helfer=v;
        const hf=helfer?Math.max(0.7,Math.min(1.35,1+(bbAbwehrHilfe(helfer)-ABWEHR_MITTEL)*bbR.helferK))*(bbMuede(helfer)?bbR.kontestMul:1):1;
        teilHelfer=doppelMalus*hf;
      }
      let ring=null, teilRing=0;
      if(tierK==="dunk"||tierK==="nah"){
        for(const v of FSTEAM[1-u.side]){
          const rv=bbRolle(v);
          if(!rv||!(rv.ring||(rv.hilfe&&bbR.hilfeRing))||v===decker||v===helfer)continue;
          if(dist(u,v)<bbR.ringRadius){ ring=v; break; }
        }
        if(ring)teilRing=bbR.ringMalus*Math.max(0.6,Math.min(1.4,1+(ring.ABWEHR-ABWEHR_MITTEL)*0.008))*(bbMuede(ring)?bbR.kontestMul:1);
      }
      bedraengnisMake=teilDecker+teilHelfer+teilRing;
      const kontestMittel=decker?Math.max(KONTEST_MIN,Math.min(KONTEST_MAX,0.7+(KONTEST_PIVOT+ABWEHR_MITTEL-schussSkillFuer(u,tierK))*KONTEST_K)):1;
      const makeMittel=bedraengnisGate*kontestMittel+(gedoppelt?doppelMalus:0)+(ring?bbR.ringMalus:0);
      bbKtx={decker:teilDecker>0?decker:null,teilDecker,helfer,teilHelfer,ring,teilRing,make:bedraengnisMake,makeMittel};
    }
    // Der Block-/Foul-Kandidat: wie bisher der Decker, wenn er stoert; mit der Regel sonst der Ringschuetze.
    // HOCKEY-ROLLEN (28.11.): Schusslinie und Stoer-Kontext fuer die xGV-Gutschrift (rein rechnerisch, kein rr()). Ein
    // Verteidiger in der Schusslinie senkt die Torchance (`linieMalus`) und ist Block-Kandidat, wenn kein Decker nah dran ist.
    let hkKtx=null;
    if(hkR&&istHockey()){
      const linie=hkSchusslinie(u,decker);
      if(linie)bedraengnisMake+=linie.malus;
      hkKtx={decker:bedraengnisGate>0?decker:null,teilDecker:bedraengnisGate*kontestFaktor,
        helfer:gedoppelt?hkHelfer(naheVerteidiger,decker):null,teilHelfer:doppelMalus,
        linie:linie?linie.v:null,teilLinie:linie?linie.malus:0,make:bedraengnisMake,linieBlock:false};
    }
    let blockKandidatWurf=(bedraengnisGate>0||gedoppelt)?decker:(bbKtx&&bbKtx.ring?bbKtx.ring:null);
    if(hkKtx&&!blockKandidatWurf&&hkKtx.linie){ blockKandidatWurf=hkKtx.linie; hkKtx.linieBlock=true; }
    const hkRolleU=hkR&&istHockey()?hkRolle(u):null;
    const hkOffen=deckerAbstand>(hkR?hkR.dOffenPx:0);
    // 2 gegen 2 (kein eigener Torwart): die Defensive ist auch der zweite Angreifer -- sie sucht den Pass weniger und schiesst
    // eher (`dSchwelle2`/`dPass2`), sonst holt sie ohne Torwart-Rueckhalt deutlich weniger Wert als der Offensive.
    const hkZweier=!!(hkRolleU&&hkRolleU.fokus==="abwehr"&&!torwartVon(u.side));
    // Mit Torwart je Feldspielerzahl (`dJe`): bei drei Feldspielern (4 gegen 4) fehlt die Defensive vorn deutlich mehr als bei
    // fuenf, sie schiesst dort eher und sucht den Pass weniger (Pp-Runde 29.11., Rollen-Paritaet 4 je Seite).
    const hkDSchwelle=hkR?(hkZweier?hkR.dSchwelle2:hkDJeWert(u,"dSchwelle")):0, hkDPass=hkR?(hkZweier?hkR.dPass2:hkDJeWert(u,"dPass")):0;
    //
    // AUFTRAG 3, FG%-UNTERDRUECKUNG-RUNDE (01.09., docs/design/battle-mode-nba2k-modell-
    // plan.md §10 "Was offen bleibt"): Punkt-Unterdrueckung gegen starke Decker erreicht ihr
    // Ziel (Probe V, 6v6: -32,5 % im PR, -29 bis -33 % nachgemessen; Ziel <=-25 % ✅), die
    // TREFFERQUOTE nur -4,1 Pp (Ziel <=-8 ❌). ZWEI weitere, GEZIELTE (nicht globale)
    // Versuche hier, beide durchgemessen und wieder VERWORFEN — dieselbe Formel bleibt
    // unveraendert stehen:
    //   1. bedraengnisGate NUR fuer bedraengnisMake durch eine steilere, rein quadratische
    //      Kurve ersetzt (kickOutChance/Volumen unangetastet): V:dFG -8,3->-2,8 Pp UND
    //      V:dPunkte -33,2->-8,9 % (n=120) — beide Zahlen wurden SCHLECHTER. Grund: ein
    //      Quadrat ist unterhalb von bedraengnisNaehe~0,7 SCHWAECHER als die alte lineare
    //      Kurve, und genau dieser Bereich (spuerbar, aber nicht maximal bedraengt) stellt
    //      die Mehrheit der Wuerfe, die den Kick-Out-Wuerfel ueberhaupt ueberleben
    //      (kickOutChance saettigt erst nahe bedraengnisNaehe~0,9 bei 0,85) — ein reines
    //      Quadrat schwaecht also gerade die groesste Gruppe.
    //   2. Derselbe quadratische Term ADDITIV oben auf die alte lineare Kurve (schwaecht
    //      keine Stelle gegenueber vorher, verstaerkt nur nahe Maximalbedraengnis): bei einer
    //      spuerbaren Staerke (Koeffizient 0,5) sackte V:dPunkte trotzdem auf -14,3 % (n=150)
    //      — bei einer vorsichtigen Staerke (0,15) blieb V:dPunkte bei -27,7 % (ok), aber
    //      V:dFG lag mit -6,2 Pp im Rauschen der Referenz OHNE die Aenderung (-6,6 bis -8,3
    //      Pp je nach Lauf, s. unten) — kein messbarer Zusatznutzen fuer das Risiko.
    // BEFUND, DER BEIDE VERSUCHE ERKLAERT: jede Verstaerkung des Trefferchance-Malus fuer
    // bedraengte Wuerfe kippt tendenziell die Punkt-Unterdrueckung nach unten, nicht nur bei
    // KONTEST_K (PR-Bericht), sondern GENAUSO bei einem auf die Trefferchance beschraenkten,
    // vom Kick-Out-Wuerfel entkoppelten Hebel — der Selektionsmechanismus, den der PR-
    // Bericht beschreibt, sitzt also nicht (nur) in einer gemeinsamen bedraengnisGate-Kurve,
    // sondern tiefer in der Kaskade (mehr Fehlwuerfe -> andere Rebounds/Possessions -> ein
    // anderer rr()-Verlauf fuer den Rest des Spiels — dieselbe Empfindlichkeit, die auch die
    // Viertelpausen-Messung oben zeigt). Kein Rueckschritt bei den erreichten -25 % also nur
    // um einen weiteren, unsicheren Versuch auf die -8 Pp zu erzwingen.
    //
    // WAS TATSAECHLICH GEHOLFEN HAT, ALS NEBENEFFEKT: die Viertel-/Rotations-Runde (Auftrag
    // 1+2 oben) hebt V:dFG organisch von -3,9 auf -6,2 bis -8,3 Pp (mehrere Laeufe,
    // n=90-150) — ohne dass hier ueberhaupt etwas an der Trefferformel geaendert wurde. Der
    // wahrscheinliche Kanal: die Slot-Rotation aendert Matchup-Zusammensetzung/-Dauer genug,
    // dass die Probe-V-Buckets (nach `deckerAbwehr` ueber die ganze Spieldauer) sauberer
    // trennen. Bericht/Einschaetzung s. Uebergabe-Text, Punkt 3.
    // War der letzte Ballwechsel ein Pass AN u, gilt der Abschluss noch als vom Passgeber
    // vorbereitet — solange er INNERHALB von ASSIST_FENSTER faellt (s. dort).
    //
    // PLAYMAKER-BEFUND (Chris: "die stars sollen in playmaking herausstechen"): hier stand
    // `const moeglicherAssist=u.frischerPassVon; u.frischerPassVon=null;` — gelesen und im
    // selben Atemzug geleert, egal was der Empfaenger daraufhin tat. Genau ein Bruchteil
    // der Abschluesse faellt aber in DIESER einen Entscheidung; wer annahm, andribbelte und
    // erst in der naechsten Runde warf, loeschte den Assist selbst. Gemessen ueber 240
    // Spiele lag die Assistquote der Builds dadurch bei 0,4-0,7 je Spiel, voellig
    // unabhaengig von AUFBAU. Das Fenster laeuft jetzt ueber die Zeit (frischerPassBis) und
    // wird dort geleert, wo der Ball den Empfaenger wirklich verlaesst: in wirf() und
    // passeAb() (er hat abgeschlossen bzw. weitergegeben) sowie in ballUebernehmen() (er
    // hat den Ball ueber einen anderen Weg als ein Zuspiel bekommen — Rebound, Einwurf,
    // erobert). Ohne diese drei Loeschungen wuerde derselbe Passgeber zweimal gutgeschrieben.
    const moeglicherAssist=(u.frischerPassVon&&fsT<(u.frischerPassBis||0))?u.frischerPassVon:null;
    if(!moeglicherAssist)u.frischerPassVon=null;

    // SPIELMACHER SUCHT ZUERST DEN PASS. Ohne diese Zeile kann es keinen Spielmacher
    // geben, und das liegt an der Reihenfolge, nicht an einer Wahrscheinlichkeit: der
    // Wurf-Zweig unten steht VOR dem Pass-Zweig und verlaesst die Funktion mit `return`.
    // Wer in Wurfreichweite steht, kam an `passChance` also nur, wenn er den Wurf vorher
    // ablehnte — und das tut hier praktisch niemand, weil `technikGate` (0,16 + TECHNIK
    // + TEAMGEIST) bei normalen Werten um 0,9 liegt und damit immer ueber `schwelle`
    // (hoechstens 0,42). Gemessen: der Playmaker-Build nahm 2,4 eigene Wuerfe je Spiel und
    // gab 0,65 Vorlagen — er war ein mittelmaessiger Scorer, kein Spielmacher.
    //
    // `suchtPass` ueberspringt den Wurf-Zweig und faellt in dieselbe Pass-/Spielzug-Logik
    // durch, die auch ausserhalb der Wurfreichweite greift. Der Nullpunkt liegt bei
    // AUFBAU 55: ein durchschnittlicher Spieler wuerfelt hier NIE, fuer ihn aendert sich
    // gar nichts (dieselbe Vorsicht wie beim zentrierten passChance darunter — der
    // Liga-Mittelwert bleibt, nur die Spanne oeffnet sich). Ein Spielmacher mit AUFBAU 83
    // laesst gut jede fuenfte Wurfgelegenheit liegen und sucht stattdessen den freien Mann.
    // Beim Zwangswurf (Schussuhr) gilt das nicht — dann wird geworfen.
    //
    // AUSBRUCH (s. Konstantenblock BEWEGUNGS-DYNAMIK oben): wer gerade allein im offenen
    // Feld auf den Ring zulaeuft und den Ball bekommt, sucht NICHT den freien Mann — er
    // zieht durch. Umgesetzt als Schwelle 0 statt als vorgezogenes `return`, damit der
    // rr()-Wurf an genau derselben Stelle stehen bleibt: `rr()<0` ist immer falsch, die
    // Anzahl der Wuerfe (und damit die Zufallsfolge fuer alles Nachfolgende) aendert sich
    // durch diesen Zweig nicht. Dieselbe Vorsicht wie beim Fokus-Doppeln, s. dort.
    const imAusbruch=fsT<(u.ausbruchBis||0);
    const suchtPass=!erzwingen&&team.length>1&&rr()<(Math.min(0.35,Math.max(0,(u.AUFBAU-55)*0.0080))
      +(hkRolleU?(hkRolleU.fokus==="aufbau"?hkR.pPass:hkRolleU.fokus==="abwehr"&&!hkOffen?hkDPass:0):0))*(imAusbruch?AUSBRUCH_SUCHT_PASS_MUL:1);

    // BASKETBALL-REGEL "DEFENSE" (B3 Wurfprofil): wer laut Rolle kein Schuetze ist, nimmt den Dreier nur offen
    // (Decker weiter als `dreierOffenPx`) oder gegen die Uhr; sonst faellt er in die Pass-/Spielzug-Logik durch.
    const bbDreierVerzicht=!!(bbR&&tier==="fern"&&!erzwingen&&deckerAbstand<bbR.dreierOffenPx
      &&(()=>{ const r=bbRolle(u); return r&&r.dreier==="offen"; })());
    if(tier&&!suchtPass&&!bbDreierVerzicht){
      // SHOT-SELECTION: nicht jeder Wurf in Reichweite wird auch genommen — bisher der
      // mechanischste Moment der Engine (Fables Fund). Die Wurfqualitaet (dieselbe
      // Erfolgsformel wie zuvor) muss eine mit der Zeit IN Wurfreichweite sinkende
      // Schwelle uebertreffen; gute Schuetzen (hohe ABSCHLUSS) trauen sich frueher. Im
      // Fastbreak ein Bonus, damit der schnelle Korbleger dort spuerbar leichter faellt.
      // Opus-Review-Fund #6: die Schwelle lief vorher gegen `angriffSeit` (die GANZE
      // Possession) — bis der Ballfuehrer ueberhaupt in Reichweite dribbelte, war sie
      // schon fast verbraucht (Wurfquote 96 % beim ersten Versuch, `wartetInReichweite`
      // faktisch nie erreicht). `rangeSeit` misst jetzt ab EINTRITT in die Reichweite.
      if(u.rangeSeit==null)u.rangeSeit=fsT;
      // Opus-Review-2-Fund (Nachzieher, VERWORFEN nach Messung): ein Assist-Bonus (+0,03
      // bei frischem Pass) plus Deckel-Anhebung 0,92->0,94 klang nach einer kleinen,
      // sicheren Verbesserung — durchgemessen aber ein Pp-Sprung von 36,6 auf 50,6.
      // Ursache: bei der neuen, an TECHNIK/TEAMGEIST gekoppelten Ballverteilung (s.
      // offensterMitspieler) ist praktisch JEDER Wurf ein Assist-Wurf, der Bonus wirkt also
      // fast uniform — schiebt aber TECHNIK/TEAMGEIST-starke Spieler haeufiger gegen den
      // Deckel, wo Attributzuwaechse sich nicht mehr auszahlen (Saettigung), waehrend
      // Attribute ohne Deckel-Beruehrung (power/speed/stamina) ihren Anteil relativ dazu
      // vergroessern. Bewusst NICHT eingebaut — Deckel bleibt bei 0,92, kein Assist-Term.
      // technikGate BEWUSST unveraendert (bleibt bei u.TECHNIK, exakt die Formel von vor
      // der Wurf-Skill-Aufspaltung): technikGate entscheidet ueber den `schwelle`-Vergleich
      // einen ECHTEN Verzweigungspunkt (schiessen vs. Kick-Out vs. weiterdribbeln), jeder
      // Zweig ruft unterschiedlich viele rr() auf — genau der Mechanismus, den der
      // Kommentar direkt darueber (Opus-Review-2-Fund) fuer den 36,6->50,6-Pp-Sprung
      // verantwortlich macht. Durchgemessen: schussSkillFuer AUCH in technikGate zu haengen
      // hob die Abweichung auf 51-56 Pp (s. Bericht) — reine Messkaskade, kein Balance-
      // Fund, deshalb hier NICHT gemacht. technikMake dagegen fuettert nur den einen
      // rr()<technik-Wurf in wirf() (der IMMER genau einmal gewuerfelt wird, gleich welcher
      // Wert reinkommt) — dort schussSkillFuer(u,tier) statt TECHNIK zu nehmen aendert die
      // TREFFERCHANCE, ohne die Anzahl der rr()-Aufrufe zu veraendern. Das ist der Punkt,
      // an dem der tatsaechliche Distanz-Skill in die Simulation soll.
      // technikGate entscheidet WANN/OB ueberhaupt geworfen wird (Schwelle-Vergleich) —
      // seit dem Bedraengnis-Bugfix bewusst OHNE bedraengnisGate (das war der Skill-
      // Filter, der bedraengte Wuerfe haerter aussortierte als offene und dadurch die
      // FG%-Messung nach Deckerabstand invertierte, s. Bericht). Bedraengnis wirkt auf
      // die WURF/KICK-OUT-Entscheidung nur noch ueber `kickOutChance` unten — ein reiner,
      // TECHNIK/TEAMGEIST-unabhaengiger Wuerfel. GEO_BONUS und die volle, ABWEHR-
      // skalierte Bedraengnis (inkl. Doppel-Malus) fliessen weiterhin nur in technikMake.
      const technikGate=Math.min(0.92,0.16+u.TECHNIK*0.0050+u.TEAMGEIST*0.0060
        +(imFastbreak?0.12:0));
      // BASE/Koeffizienten neu kalibriert (Balance-Runde, 26.08.) — s. Herleitung/Messwerte
      // beim GEO_BONUS-Kommentar oben. technikGate bleibt bewusst bei den alten Zahlen
      // (reine Geduld-Schwelle, kein Erfolgswert, s. Kommentar dort).
      // EINGRIFF (b2), s. steilerMake/MAKE_ANKER oben. Der Ausdruck `roh` ist Zeichen fuer
      // Zeichen die bisherige, am 26.08. gegen echte NBA-FG%-Werte kalibrierte Formel —
      // nur ohne den harten 0,92-Deckel, den jetzt die Logistik uebernimmt. Aufgesteilt
      // wird um den GEMESSENEN Tier-Mittelwert herum, damit der Ligadurchschnitt exakt
      // dort bleibt, wo die Kalibrierung ihn hingestellt hat.
      // KURVE-STRUKTUR: skillTeil/lage kommen jetzt aus FB().kurve (Basketball unveraendert
      // ueber den KURVE_BASKETBALL-Rueckfall, s. Kommentar bei KURVE_BASKETBALL oben).
      const skillTeil=skillTeilFuer(u,tier);
      const lage=lageBasisFuer(tier)-bedraengnisMake+(imFastbreak?0.12:0)
        +(istHockey()?hockeyPassQualBonus(u,moeglicherAssist):0)+bbLageZusatz(u,tier);
      const technikMake=steilerMake(lage,skillTeil,tier);
      const bbAbzugMake=bbKtx?bbAbzugNetto(bbKtx,lage,skillTeil,tier):0;
      // EINGRIFF (d), zweiter Teil: die bisher als Literal "4" eingebettete Abbauzeit ist
      // jetzt eine benannte Konstante und kuerzer. Sie ist die zweite Bremse neben der
      // Schussuhr — wer in Reichweite steht, wartete bisher bis zu vier Sekunden auf eine
      // bessere Gelegenheit, was bei 120 s Spielzeit einen erheblichen Teil jedes
      // Angriffs verbraucht.
      // HOCKEY: Schussanteil als Faehigkeit, nicht nur als Standplatz (Impact-Verteilung-
      // Recherche 5.3). Ohne diesen Term entscheidet fast ausschliesslich die Aufstellung
      // (wer im Slot steht, bekommt die meisten Pucks), WER schiesst — die Schuss-Schwelle
      // selbst kannte SCHUSS_NAH/SCHUSS_FERN nicht. Ein starker Schuetze im eigenen Tier
      // zieht jetzt frueher ab, ein schwacher wartet laenger (faellt eher in die
      // Pass-Logik durch, s. offensterMitspieler) — real nimmt der beste NHL-Schuetze rund
      // 14 % der Teamschuesse, bei uns vor dieser Aenderung 56 % beim Netfront-Spieler.
      const schwelle=erzwingen?-1:Math.max(0.05,
        0.42-((fsT-u.rangeSeit)/SCHWELLE_ABBAU)*0.30-(u.ABSCHLUSS-50)*0.0010
        -(istHockey()?(schussSkillFuer(u,tier)-50)*0.0016:0)
        +(hkRolleU?(hkRolleU.fokus==="abwehr"&&!hkOffen?hkDSchwelle:hkRolleU.fokus==="abschluss"?-hkR.sSchwelle:0):0));
      // KICK-OUT-WUERFEL: VOR dem Quality-Gate und bewusst UNABHAENGIG von TECHNIK/
      // TEAMGEIST des Schuetzen — ob ein bedraengter/gedoppelter Ballfuehrer abgibt,
      // haengt an der Bedraengnis selbst, nicht am eigenen Skill (genau das war vorher
      // der Bug: ein Skill-Filter an dieser Stelle verzerrt jede FG%-Messung nach
      // Deckerabstand, egal wie er kalibriert ist). Gedoppelt praktisch erzwungen (reale
      // Referenz, arXiv:1803.02940: gedoppelte Ballfuehrer werfen nur in ~6 % der Faelle
      // selbst) — 0,90 statt 0,94, damit die Schussuhr in seltenen Faellen noch greifen
      // kann, bevor `erzwingen` uebernimmt.
      const kickOutChance=gedoppelt?0.90:Math.min(0.85,bedraengnisGate*2.0); // PLATZHALTER, s. Bericht
      if(kickOutChance>0&&team.length>1&&rr()<kickOutChance){
        const mitspieler=team.filter(x=>x!==u);
        // DRUCK-ZUSCHLAG (Chris' Fund, 26.08.: "muss ja auch schwieriger sein in so einer
        // Situation"): ein Kick-Out aus Bedraengnis/Doppelung ist bisher genauso sicher wie
        // ein normaler Spielzug-Pass (passeAb kennt die Drucklage des Passgebers gar nicht) —
        // der Zielspieler wird zwar bewusst als der offenste gewaehlt, aber die 1-2
        // Verteidiger, die GERADE den Ballfuehrer bedraengen, stehen haeufig noch auf der
        // Passlinie in seiner Naehe. `druckBonus` hebt Basis UND Deckel der Abfangen-Chance
        // in passeAb an, gestaffelt nach Bedraengnisstaerke; beim normalen Spielzug-Pass
        // (Zeile ~3680) bleibt er 0 (Default-Parameter), das ist kein Drucksituation.
        const druckBonus=gedoppelt?0.10:bedraengnisGate*0.09; // PLATZHALTER
        passeAb(u,offensterMitspieler(mitspieler,u),druckBonus);
        return;
      }
      if(technikGate>schwelle){
        // BASKETBALL-REGEL "DEFENSE" (B4): am Zug zum Korb kann die Help Defense ein Offensivfoul ziehen.
        if(bbR&&(tier==="dunk"||tier==="nah")&&bbOffensivfoul(u,decker))return;
        if(bbKtx)bbWurfKtx={...bbKtx,abzug:bbAbzugMake};
        if(hkKtx)hkWurfKtx={...hkKtx,abzug:Math.max(0,steilerMake(lage+hkKtx.make,skillTeil,tier)-technikMake)};
        wirf(u,u,art,tier,technikMake,moeglicherAssist,null,blockKandidatWurf);
        return;
      }
      // Opus-Review-Fund #6 (zweiter Teil): dieser Zweig endete vorher IMMER mit einem
      // return — sobald der Ballfuehrer in Reichweite war, waren Pass/Spielzug/Screen-Ruf
      // fuer den Rest der Possession unerreichbar. Jetzt faellt ein abgelehnter, nicht
      // verlorener Wurf (kein Kick-Out gewuerfelt, aber Geduld-Schwelle noch nicht
      // erreicht) in dieselbe geteilte Pass-/Spielzug-/Screen-Logik durch wie ausserhalb
      // der Reichweite — kein return hier mehr.
    } else if(erzwingen){
      // Opus-Review-Fund #4: dieser Zwangswurf ging als Fernwurf durch (`punkteFern`,
      // 3 Punkte), die Erfolgsformel liess den ueblichen Fernwurf-Abzug aber weg — ein
      // Verzweiflungswurf jenseits der Dreierlinie traf so oft wie ein Korbleger, fuer
      // einen Punkt mehr. Jetzt klassifiziert nach der ECHTEN Distanz (kann bei einem
      // erzwungenen Wurf aus der Zone durchaus "nah"/"mit" sein, nicht automatisch Dreier).
      const tierErz=klassifiziereWurfdistanz(zumKorb,true,querL);
      // Kein Gate/Schwelle in diesem Zweig (erzwingen wirft immer) — kein Auswahl-
      // Kaskadenrisiko, GEO_BONUS+bedraengnisMake koennen hier direkt in die Erfolgsformel,
      // schussSkillFuer wie in technikMake oben.
      // EINGRIFF (b2) auch hier: derselbe Ausdruck, dieselbe Kurve. Waere der Zwangswurf
      // die einzige Stelle ohne Aufsteilung, haetten Schussuhr-Wuerfe eine andere
      // Skill-Kopplung als alle anderen — genau die Art Inkonsistenz, die Opus-Review-
      // Fund #4 an dieser Stelle schon einmal aufgedeckt hat.
      const lageErz=lageBasisFuer(tierErz)-bedraengnisMake
        +(istHockey()?hockeyPassQualBonus(u,moeglicherAssist):0)+bbLageZusatz(u,tierErz);
      const technik=steilerMake(lageErz,skillTeilFuer(u,tierErz),tierErz);
      if(bbKtx)bbWurfKtx={...bbKtx,abzug:bbAbzugNetto(bbKtx,lageErz,skillTeilFuer(u,tierErz),tierErz)};
      if(hkKtx)hkWurfKtx={...hkKtx,abzug:Math.max(0,steilerMake(lageErz+hkKtx.make,skillTeilFuer(u,tierErz),tierErz)-technik)};
      wirf(u,u,art,tierErz,technik,moeglicherAssist,null,(bbR||hkKtx)?blockKandidatWurf:((bedraengnisMake>0||gedoppelt)?decker:null));
      return;
    }
    if(team.length>1){
      const mitspieler=team.filter(x=>x!==u);
      // Balance-Fund (nach dem Opus-Review): Intelligence (Matrixgewicht 16, zweithoechstes
      // in Basketball) las trotz 40 % Anteil an AUFBAU konstant negativ (-0,033 im rohen,
      // ungeklammerten Einfluss — gemessen, nicht vermutet, ueber `einflussVon`s internen
      // `roh`-Wert). Ursache gefunden: ein hoher AUFBAU-Wert erhoehte die eigene Passbereit-
      // schaft SO stark, dass ein Spieler mit hoher Intelligence seine eigenen Punkte
      // haeufiger gegen Assists eintauschte, als der Zusatzschub durch die haeufigere
      // Ballfuehrer-Rolle (gewichtetesLos ueber AUFBAU) wettmachte — waehrend Spirit
      // denselben Effekt kleiner traf (30 % statt 40 % Anteil an AUFBAU) und zusaetzlich
      // ueber TEAMGEIST (55 % Anteil, hoechster Koeffizient in der Wurfformel) profitierte.
      // Koeffizient testweise durchgemessen (messe-arena-einfluss.mjs basketball 48):
      // 0,0030 (Original) 48,2 Pp, 0,0010 48,3 Pp, 0,0005 40,7 Pp, 0,0003 36,6 Pp,
      // 0,0002 32,5 Pp (reproduzierbar) — danach gewaehlt.
      //
      // PLAYMAKER-RUNDE: 0,0002 war zu klein, um ueberhaupt noch ein Spielmacher-Profil zu
      // erzeugen — ueber die volle AUFBAU-Spanne 0-100 bewegte sich die Passbereitschaft um
      // ganze 0,02. Der Ausweg ist NICHT, den alten Koeffizienten wiederzuholen, sondern zu
      // sehen, WAS der Messreihe oben eigentlich wehtat: `0,35 + AUFBAU*k` hob mit k den
      // Mittelwert MIT — bei k=0,0030 passte die ganze Liga mit 0,50 statt 0,35, jeder
      // Angriff bestand aus mehr Paessen und weniger eigenen Abschluessen, und weil ein
      // abgegebener Wurf im Boxscore-Mass weniger wert ist als ein genommener (Assist 1,0
      // gegen ~1,2 erwartete Punkte, plus Abfang-Risiko), lief das fuehrende AUFBAU-Attribut
      // negativ ein. Jetzt ist der Term um AUFBAU=50 ZENTRIERT: die Liga passt im Mittel
      // weiter mit 0,35 wie bisher, nur die Spanne oeffnet sich (AUFBAU 20 -> 0,26,
      // AUFBAU 80 -> 0,44). Der Mittelwert-Effekt, der die alte Messreihe trug, faellt damit
      // weg; uebrig bleibt genau der Unterschied zwischen Spielmacher und Abschlussspieler.
      // Zusammen mit dem Assist-Fenster (s. ASSIST_FENSTER) ist ein abgegebener Ball
      // ausserdem deutlich haeufiger wirklich ein Assist — der Tausch lohnt sich fuer den
      // Passgeber jetzt auch im Boxscore-Mass. Gemessen (s. Bericht): der intelligence-
      // Anteil bleibt positiv, die Abweichung faellt statt zu steigen.
      // AUSBRUCH: derselbe Gedanke wie bei `suchtPass` oben, eine Stufe spaeter — auch
      // wer den Wurf gerade nicht nimmt, spielt im Ausbruch nicht zurueck ins Aufbauspiel,
      // sondern dribbelt weiter Richtung Ring (der naechste Tick findet ihn dann naeher am
      // Korb, s. bewegeSpielerLive). Abschlag statt Sperre und wieder OHNE Verschiebung
      // der rr()-Reihenfolge: der Wurf steht unveraendert da, nur sein Schwellwert sinkt.
      const passChance=Math.min(0.75,Math.max(0.20,0.35+(u.AUFBAU-50)*0.0040))
        *(imAusbruch?AUSBRUCH_PASS_ABSCHLAG:1);
      if(rr()<passChance){
        // SPIELZUEGE: Veredelung DIESES Passes (nicht mehr — wie zwischenzeitlich —
        // eine von der Pass-Entscheidung unabhaengige Alternative bei jeder einzelnen
        // Ballaktion, was 7-10 Wuerfe pro Angriff auf `neigung` bedeutete und
        // Alley-Oops aus Halbfeld-Distanz erzeugte, Opus-Review-Fund). Nur nah genug am
        // Korb, exakt wie im Vorab-Modell kommentiert: "Spielzuege sind
        // Nahdistanz-Kombinationen".
        if(zumKorb<KORB_NAH_RADIUS*2){ // PLATZHALTER-Reichweite fuer "nah genug fuer einen Zug"
          for(const key in (art.spielzuege||{})){
            const sz=art.spielzuege[key];
            // Rollfenster bevorzugt (s. offensterMitspieler) — ein geblockter Roll zum
            // Korb ist eine glaubwuerdige Entstehung fuer den Alley-Oop, statt eines
            // reinen Wuerfelwurfs.
            const kandidat=gewichtetesLosNach(mitspieler,m=>losGewicht(m[sz.rolle])*(m.rollBis>fsT?3:1));
            if(rr()<sz.neigung(u,kandidat)){
              // Spielzuege (Alley-Oop) sind Korb-Finishes — thematisch ein Dunk, mit einer
              // eigenstaendigen Erfolgsformel (sz.abschluss), die WURF_BONUS bewusst nicht
              // nochmal draufaddiert (kein blockKandidat -> kein Foul-Wurf hier).
              wirf(u,kandidat,art,"dunk",sz.abschluss(u,kandidat),u,key,null);
              return;
            }
          }
        }
        passeAb(u,offensterMitspieler(mitspieler,u));
        return;
      }
      // SCREEN/PICK-AND-ROLL: weder Wurf noch Pass diesmal — statt einfach nur zu warten,
      // kann der Ballfuehrer einen Mitspieler zum Block rufen. Fables Fund: das taktische
      // "zwei Spieler tun sichtbar etwas zusammen" fehlte komplett, es gab nur die drei
      // festen Spielzuege nah am Korb. PLATZHALTER-Chance und -Dauer.
      if(!u.screenRuf||u.screenRuf<=0){
        const screenChance=Math.min(0.30,Math.max(0.05,0.15+(u.AUFBAU-50)*0.0020));
        if(rr()<screenChance){
          const screener=gewichtetesLosNach(mitspieler,m=>losGewicht(m.ZWEITCHANCE));
          // Opus-Review-Fund #9 (zweiter Teil): `screenRuf` stand vorher NUR im
          // Erfolgsfall (freier Screener) — war der geloste Screener schon am Screenen,
          // wurde weder ein neuer Block gesetzt noch die Sperre, der Ballfuehrer wuerfelte
          // bei jeder Entscheidung neu und der Ruf verpuffte still. Jetzt immer gesetzt,
          // sobald ueberhaupt gerufen wurde.
          u.screenRuf=1.5; // PLATZHALTER — Sperre gegen sofortigen erneuten Ruf
          if(!screener.screent){
            screener.screent={fuer:u,bis:fsT+1.2}; // PLATZHALTER
            if(laufwegeVon())lwZaehle("screens");
          }
        }
      }
    }
    u.reevBall=0.4+(100-u.AUFBAU)/100*0.8; // PLATZHALTER, s. Konzeptdoc
  }

  // `von` ist, wer den Ball gerade loslaesst (Position, aus der der Flug startet);
  // `schuetze` ist, wem der Wurf gehoert — beim Alley-Oop nicht dieselbe Person, der
  // Ball fliegt direkt zum Korb, der Finisher wird ihn nie kontrollieren.
  function wirf(von,schuetze,art,tier,technik,passgeber,zug,blockKandidat){
    const bbXWurf=(bbR&&bbWurfKtx)?bbWurfKtx:null; bbWurfKtx=null;
    von.hatBall=false; fsLive.ball.traeger=null;
    // Assist-Fenster schliessen: der Abschluss ist raus, ein zweiter Assist aus demselben
    // Zuspiel darf nicht entstehen (s. ASSIST_FENSTER).
    von.frischerPassVon=null;
    von.lunge=0.3; schuetze.lunge=0.5; // Wurf-/Zuspiel-Animation, Analogon zu Kampfs lunge
    // FG-ZAEHLUNG (Chris' Fund: "Trefferquote als % oder FG 3/6 im Boxscore zeigen"):
    // jeder wirf()-Aufruf IST ein Feldwurf-Versuch (Freiwuerfe laufen nie durch wirf(),
    // s. verbucheFreiwurf) — der Treffer-Teil wird gleich unten in loeseFlugAuf gezaehlt,
    // sobald flug.treffer bekannt ist.
    schuetze.feldwuerfe++;
    // BASKETBALL-PUSTE (22.11.): ein erschoepfter Schuetze trifft etwas schlechter (`wurfMin`, nur Faktor auf die Chance, kein Wurf mehr
    // oder weniger; ohne Puste-Rezept ist die Zeile rechnerisch nicht vorhanden: x*1 === x).
    const technikP=technik*(schuetze.pusteMax>0&&FB().puste.wurfMin!=null?pusteFaktor(schuetze,FB().puste.wurfMin):1);
    const treffer=rr()<technikP; // gewuerfelt beim Abwurf, enthuellt bei Ankunft — deterministisch
    const fern=tier==="fern";
    // NUR BASKETBALL, K3-Analog zu Hockeys xg (s. dortiger Kommentar bei loeseHockeySchuss):
    // `technik` ist hier bereits die volle Trefferwahrscheinlichkeit des Feldkorbversuchs,
    // GEWUERFELT (s. `treffer` oben), aber noch VOR der Aufloesung verworfen — genau die
    // Stelle, an der Hockey pTor auf xg bucht. Aufsummiert wird bei JEDEM Feldkorbversuch
    // (Treffer oder Fehlwurf, s. Kopfkommentar "FG-ZAEHLUNG" oben), mit dem Punktwert des
    // versuchten Wurfs (2 oder 3) — kein neuer rr()-Aufruf, keine Verschiebung bestehender.
    // Ausserhalb von Basketball bleibt u.xp bei 0 und ungelesen (feldspielWert liest u.xp
    // nur im Basketball-Zweig).
    if(feldspielDisc==="basketball")
      schuetze.xp=(schuetze.xp||0)+technikP*(fern?art.punkteFern:art.punkteNah);
    // Nur fuer die Wurfmechanik-Abnahme (s. fsZuege()-Debughook): die tatsaechliche
    // Distanz zum Korb IM Abwurfmoment, damit sich die Tier-Klassifizierung nachtraeglich
    // gegen die echte Geometrie pruefen laesst, ohne die Spiellogik selbst zu beeinflussen.
    const zumKorbBeiWurf=Math.round(feldLogikDist(schuetze,{x:korbXVon(schuetze.side),y:H/2}));
    // Nur fuer die Fastbreak-Abnahme (Chris' Nachfrage: "produziert ein Tempo-Unterschied
    // WIRKLICH einen Fastbreak-Vorteil, oder trudelt nur die Animation schneller"): Stand
    // des eigenen Deckers IM Abwurfmoment — wie weit weg, ob gerade ein Fastbreak laeuft.
    const deckerBeiWurf=FSTEAM[1-schuetze.side].find(v=>v.deckt===schuetze)||null;
    const deckerAbstandBeiWurf=deckerBeiWurf?Math.round(dist(schuetze,deckerBeiWurf)):null;
    const deckerLauftempoBeiWurf=deckerBeiWurf?deckerBeiWurf.LAUFTEMPO:null;
    const imFastbreakBeiWurf=!!(fsLive.fastbreak&&fsLive.fastbreak.seite===schuetze.side&&fsT<fsLive.fastbreak.bis);
    // Fuer die Doppeln-Abnahme (s. Bericht): dieselbe naheVerteidiger-Zaehlung wie in
    // entscheideBallaktion, hier am Schuetzen im Abwurfmoment (kann bei Spielzuegen/
    // Alley-Oop von der Person abweichen, die die Aktion ausgeloest hat).
    const gedoppeltBeiWurf=FSTEAM[1-schuetze.side].filter(v=>!stehtImTor(v)&&dist(schuetze,v)<BEDRAENGT_RADIUS).length>=2;
    // B1 -- GRAVITY-ASSIST-KANDIDATEN (NUR Basketball, s. Konstanten-Kommentar oben): fuer
    // jeden Mitspieler des Schuetzen (ohne ihn selbst) steht sein eigener Verteidiger im
    // ABWURFMOMENT entweder bei ihm (normale Deckung) oder naeher am Ballfuehrer/Schuetzen
    // (er "haengt" — dieselbe Bewegung, die bewegeSpielerLive als Hilfe/Doppeln modelliert,
    // hier nur gemessen statt neu gewuerfelt). `dist(decker,schuetze)<dist(decker,mann)`
    // ist exakt diese Lesung: naeher an der Hilfe-/Ball-Position als am eigenen Mann. Kein
    // neuer rr()-Aufruf, keine neue Bewegung -- reine Momentaufnahme bereits vorhandener
    // Positionen, dieselbe Bauform wie `deckerAbstandBeiWurf` zwei Zeilen oben.
    const gravityKandidaten=feldspielDisc==="basketball"
      ? FSTEAM[schuetze.side].filter(mann=>{
          if(mann===schuetze||(mann.SCHUSS_FERN||0)<GRAVITY_SCHUSS_FERN_SCHWELLE)return false;
          const decker=FSTEAM[1-schuetze.side].find(v=>v.deckt===mann);
          return decker&&dist(decker,schuetze)<dist(decker,mann);
        })
      : [];
    // FOUL-CHANCE: nur wenn ueberhaupt ein Verteidiger nah genug dran ist, um als
    // Block-Kandidat zu gelten (blockKandidat wird vom Aufrufer nur bei bedraengnis>0
    // gesetzt) — genau die Situationen, in denen ein Kontaktfoul plausibel ist. Basis
    // nach Wurftyp (naeher am Korb = mehr Koerperkontakt, wie in echtem Basketball), aber
    // skaliert INVERS mit der ABWEHR des Deckers: "defense MUST be relevant" heisst hier
    // auch, ein guter Verteidiger foult SELTENER, nicht mehr — derselbe Regler wie beim
    // Block (blockChance, s. loeseFlugAuf), nur mit umgekehrtem Vorzeichen. Gewuerfelt hier
    // beim Abwurf (deterministisch), aufgeloest in loeseFlugAuf, exakt das Muster von
    // `treffer`/`abgefangenVon` im Rest der Engine.
    const foulBasis=(tier==="dunk"||tier==="nah")?0.16:tier==="mit"?0.10:0.05;
    // EISHOCKEY KENNT KEINE FREIWUERFE. Der Foul-Zweig weiter unten fuehrt in
    // starteFreiwuerfe und damit in eine Basketball-Standphase mit Korb, Linie und
    // Aufstellung — im Eishockey waere das sinnlos. Strafzeit und Ueberzahlspiel sind
    // eigene Mechanik und stehen im Plan hinten (Schritt 8).
    const foulChance=(blockKandidat&&!istHockey())?Math.max(0.02,foulBasis-(blockKandidat.ABWEHR-50)*0.0016):0;
    const foul=blockKandidat?rr()<foulChance:false;
    // EISHOCKEY: der Ausgang wird — wie `treffer` im Basketball — beim ABWURF gewuerfelt
    // und erst bei Ankunft enthuellt. Dieselbe Ehrlichkeit: was zu sehen ist, steht schon
    // fest, waehrend der Puck fliegt.
    const hk=istHockey()?hockeySchussAusgang(schuetze,technik,blockKandidat):null;
    if(hk){
      // TON (Assets 80->100, TON_KATALOG.hockey.schuss): der Abwurf selbst, unabhaengig
      // vom Ausgang — reine Praesentation, kein rr()-Aufruf (der ist schon oben in
      // hockeySchussAusgang gefallen).
      sfx("hockey","schuss");
      // Handgelenkschuss aus der Naehe, Schlagschuss von der blauen Linie — dieselbe
      // Unterscheidung, die auch das Rezept mit SCHUSS_NAH und SCHUSS_FERN trifft.
      schuetze.schussArt=(tier==="fern"||tier==="mit")?"schlag":"handgelenk";
      // Beginn beim Durchzug, nicht beim Ausholen (s. Kommentar in zeichneSprite).
      schuetze.schussSeit=HOCKEY_SCHUSS[schuetze.schussArt].ausholen.dauer;
    }
    // DER GEBLOCKTE PUCK FLIEGT NICHT ERST INS TOR. Der Ausgang steht beim Abwurf fest,
    // das Ziel des Fluges war aber weiterhin die Torlinie — man sah den Puck durch den
    // Verteidiger hindurchfliegen und erst am Tor zurueckspringen (Overseer-Fund). Jetzt
    // endet der Flug am Blocker, und die Flugdauer schrumpft im selben Verhaeltnis wie die
    // Strecke, damit der Puck nicht plotzlich langsamer wird.
    let flugNach={x:korbXVon(schuetze.side),y:H/2};
    let flugDauer=zug?0.55:0.45;
    if(hk&&hk.ausgang==="geblockt"&&hk.blocker){
      const ganz=Math.hypot(flugNach.x-von.x,flugNach.y-von.y)||1;
      const bis=Math.hypot(hk.blocker.x-von.x,hk.blocker.y-von.y);
      flugNach={x:hk.blocker.x,y:hk.blocker.y};
      flugDauer=Math.max(0.08,flugDauer*Math.min(1,bis/ganz));
    }
    fsLive.ball.flug={
      hockey:hk,
      von:{x:von.x,y:von.y}, nach:flugNach,
      art:zug?"alley":"wurf", t:0, dauer:flugDauer, // PLATZHALTER
      treffer, tier, fern, punkte:fern?art.punkteFern:art.punkteNah, foul, zumKorbBeiWurf,
      deckerAbstandBeiWurf, deckerLauftempoBeiWurf, imFastbreakBeiWurf, gedoppeltBeiWurf,
      gravityKandidaten,
      schuetze, passgeber, zug, ziel:schuetze, blockKandidat,
      // BASKETBALL-REGEL "DEFENSE" (28.11.): Stoer-Kontext fuer die xStop-Gutschrift und Konter gegen ein muedes Team.
      ...(bbXWurf?{bbX:bbXWurf}:{}),
      ...(bbR&&imFastbreakBeiWurf&&fsLive.fastbreak&&fsLive.fastbreak.muede?{bbKonterMuede:true}:{})
    };
    if(laufwegeVon())lwWurfAbsicht(schuetze,tier,zug); // Anzeige + Sonde
  }

  // FREIWURF: hohe, NUR LEICHT attributabhaengige Trefferquote — ein Freiwurf ist
  // ungedeckt, Bedraengnis/ABWEHR spielen bewusst keine Rolle, nur ein kleiner Ausschlag
  // ueber die eigene ABSCHLUSS. Koeffizient klein gehalten (0,0006) — ABSCHLUSS
  // (dexterity/power/speed) war in der Basismessung schon das am staerksten
  // ueberschiessende Attribut (+9,0 Pp), ein Freiwurf sollte das nicht zusaetzlich
  // verstaerken.
  // BASIS-KALIBRIERUNG (Balance-Runde, 26.08., s. Bericht/GEO_BONUS-Kommentar oben): die
  // urspruengliche Basis 90 % (Spanne 80-96 %) war Teil derselben insgesamt zu grosszuegigen
  // Kalibrierung wie die Feldwurf-Formel und lag ueber jeder realen NBA-Freiwurfquote
  // (Liga-Schnitt ~78 %, Career-Elite ~90 % nur bei den allerbesten Schuetzen). Neu: Basis
  // 72 % (Spanne 60-90 %) — gemessen (600+ Versuche): durchschnittlich(ABSCHLUSS<60) ~69 %,
  // gut(60-84) ~74-80 %, beides im gewuenschten 70-85 %-Band fuer gute Schuetzen.
  // KNICK FUER GUTE SCHUETZEN (26.08., Chris' Wunsch nach der Basis-Kalibrierung oben:
  // "Freiwuerfe kannst du den guten noch mal um 5% verbessern, den AVG kannst du lassen").
  // Die alte Formel war eine einzige Gerade ueber den ganzen ABSCHLUSS-Bereich — eine
  // Anhebung von Steigung oder Basis haette zwangslaeufig auch den unveraenderten
  // Ø-Bucket mitgezogen. Stattdessen ab ABSCHLUSS 60 ein zusaetzlicher additiver Term
  // (0,0056 je Punkt ueber 60); unter 60 exakt die alte Gerade, unangetastet. Gemessen
  // (headless, spieleBasketball, N=800 Spiele, realer Kader Vigilante Wranglers/Armageddon
  // Aftermath aus dem Live-Save): durchschnittlich(<60) 69,5 % vorher -> 69,5 % nachher
  // (Formel unveraendert, wie gefordert), gut(60-84) 77,4 % vorher -> 82,1 % nachher
  // (Ziel: +5 Pp, Toleranz ±1). Bei ABSCHLUSS=84 (staerkster real gemessener Schuetze)
  // liegt die Quote bei ~87 %, der Deckel bei 0,90 greift dort noch nicht — erst jenseits
  // von ABSCHLUSS~88, und dann bei einer fuer Elite-Schuetzen realistischen ~90 %-Quote.
  // EIN Freiwurf, rein rechnerisch — die Formel selbst ist gegenueber der frueheren
  // Schleifen-Fassung (schiesseFreiwuerfe) Zeichen fuer Zeichen unveraendert, nur die
  // Schleife darum ist weg: sie ist jetzt die Standphase (s. stepFreiwurfPhase), damit
  // jeder einzelne Wurf einen sichtbaren Ballflug bekommt statt im Hintergrund
  // durchgerechnet zu werden. Pro Aufruf genau EIN rr() wie zuvor.
  //
  // B2a — DER SPIRIT-FREIWURF (07.10., docs/design/fable-ideen-feldspiel-30-09.md §3 B2,
  // nur der Freiwurf-Teil, mit Chris' Zustimmung; Foulsystem P1 und Hack-a-X bleiben
  // ausdruecklich draussen). Die Formel oben las ABSCHLUSS — ein Auswahl-Wert (wer
  // angespielt wird, wie frueh einer wirft), der laut Rezept power/charisma/stamina
  // mitfuehrt; nichts davon hat mit einem ungestoerten Wurf von der Linie zu tun. Jetzt
  // liest der Freiwurf einen eigenen, spirit-gefuehrten Kanal aus den drei Attributen,
  // die das Dokument nennt: spirit (Nervenstaerke), intelligence (Routine/Technik),
  // dexterity (Wurfgefuehl). KEIN neuer Sub-Skill: `ftWert` steht in keinem Rezept,
  // keiner Anzeige, keiner Slot- oder Kaderwahl — er ist der Eingang genau dieser einen
  // Formel und wird in bauFeldspiel einmal aus denselben Attributen (inkl. Slot-/Form-
  // Aufschlag) gemischt, aus denen auch jeder Sub-Skill entsteht (dieselbe Bauform wie
  // Speed-Schachs L.TEMPO).
  //
  // GEWICHTE MATRIXTREU (Review 07.10.): das Dokument nennt die drei Attribute, aber keine
  // Gewichte. Genommen ist die gesperrte Basketball-Matrix, auf diese drei normiert —
  // spirit 22 / intelligence 16 / dexterity 8 von 46 ergibt 48 / 35 / 17. Eine erste
  // Fassung mit 50/30/20 hatte dexterity (Matrix 8) vor intelligence (Matrix 16) gestellt;
  // das widerspricht CLAUDE.md ("jede Disziplin-Mechanik muss die Matrixgewichte
  // tatsaechlich durchreichen").
  //
  // FORM wie vom Dokument verlangt: rauscharm, enges Band 55-92 %, KEIN Kontest-,
  // Distanz- oder Fastbreak-Term. Eine Gerade statt Knick, Chris' Durchschnitts-Anker
  // ("den AVG kannst du lassen", 72 % bei 50) bleibt: 20 -> 55,5 %, 50 -> 72,0 %,
  // 60 -> 77,5 %, 72 -> 84,1 %, 84 -> 90,7 %, ab ~87 Deckel 92 % (gegen die alte Kurve
  // liegen die Guten damit rund +5 Pp hoeher, wie Chris es fuer sie wollte).
  // Weiterhin genau EIN rr() je Freiwurf; die Zahl der Freiwuerfe haengt nicht an dieser
  // Formel (die kommt aus foulChance in wirf()), nur ihr Ausgang — und weil beendeFreiwuerfe
  // den Ballbesitz unabhaengig vom Ergebnis abgibt, bleibt der rr()-Strom danach bitgleich.
  //
  // VORLAEUFIG GEEICHT: FW_STEIGUNG und das Band sind an dem Kanal gemessen, den es heute
  // gibt — rund 2 Freiwuerfe je Spiel. Das Dokument rechnet nach dem Foulsystem P1 mit
  // ~20 und sagt ausdruecklich "Kalibrierung gehoert in die P1-Runde". Wer P1 baut, muss
  // diese vier Konstanten gegen rho und die Pp-Sonde NEU messen, nicht als abgenommen lesen.
  //
  // spirit-SCHRANKE (Dokument: "die Freiwurf-Formel darf spirit nicht ueber 22 treiben"):
  // haelt (19,7% / 18,2% in zwei Saatstroemen), nachgemessen mit messe-arena-einfluss.mjs
  // basketball 12 (gepaarte Saaten, nicht die vollen 48 der Abnahme), s.
  // docs/design/b2a-freiwurf-review-nachtrag-10-10.md Abschnitt 2.
  const FREIWURF_KANAL={spirit:48,intelligence:35,dexterity:17};
  const FW_BASIS=0.72, FW_STEIGUNG=0.0055, FW_MIN=0.55, FW_MAX=0.92;
  function freiwurfChance(schuetze){
    // Nur Basketball rechnet ftWert aus (bauFeldspiel). Kommt eine andere Live-Disziplin
    // spaeter in die Freiwurf-Standphase, bekommt sie NICHT stillschweigend diese
    // spirit-geeichte Gerade, sondern zeichengleich die alte ABSCHLUSS-Kurve (Review 07.10.).
    if(schuetze.ftWert==null){
      const zusatzGut=Math.max(0,schuetze.ABSCHLUSS-60)*0.0056;
      return Math.min(0.90,Math.max(0.60,0.72+(schuetze.ABSCHLUSS-50)*0.0006+zusatzGut));
    }
    return Math.min(FW_MAX,Math.max(FW_MIN,FW_BASIS+(schuetze.ftWert-50)*FW_STEIGUNG));
  }
  function verbucheFreiwurf(schuetze){
    const chance=freiwurfChance(schuetze);
    const treffer=rr()<chance;
    if(treffer){
      schuetze.punkte+=1; fsPunkte[schuetze.side]+=1;
      logZug(schuetze.side,"treffer",{spieler:schuetze,passgeber:null,punkte:1,zug:null,freiwurf:true});
    }
    // Debug-only fuer die Wurfmechanik-Abnahme (s. fsZuege()-Hook) — auch der Fehlversuch
    // wird protokolliert, damit sich die tatsaechliche Freiwurfquote nachmessen laesst;
    // fsBisher()/die UI kennen den Art-Namen "freiwurf_versuch" nicht und ignorieren ihn.
    logZug(schuetze.side,"freiwurf_versuch",{spieler:schuetze,treffer});
    schuetze.freiwuerfe++;
    if(treffer)schuetze.freiwurfTreffer++;
    return treffer;
  }

  // ---------------------------------------------------------------------------------
  // STANDPHASE FREIWURF (Chris' Auftrag, 29.08.: "Wenn gefoult wird soll es auch
  // freiwuerfe geben wo die spieler sich auch auf den entsprechenden positionen
  // stellen"). Die Foul-/Freiwurf-MECHANIK gab es schon lange (foulChance in wirf(),
  // Aufloesung in loeseFlugAuf) — sie lief nur komplett unsichtbar: waehrend im
  // Hintergrund zwei Freiwuerfe durchgerechnet wurden, dribbelte, deckte und lief das
  // Feld normal weiter, als sei nichts passiert. Neu ist hier ausschliesslich die
  // Sichtbarkeit: dieselbe Wurfformel, dieselbe Anzahl, derselbe Ballbesitz-Ausgang.
  // ---------------------------------------------------------------------------------

  // Die Geometrie der Freiwurfsituation wird NICHT frei erfunden, sondern aus denselben
  // Werten abgeleitet, mit denen bodenFeldspiel() Zone, Freiwurflinie und Korb zeichnet —
  // sonst stellen sich die Spieler neben die Linie, die der Zuschauer sieht (genau der
  // Fehler, den der Korb bis PR #683 hatte: Sprite an `grundX`, Ballflug an `korbX`).
  function freiwurfGeo(seite){
    const korbX=korbXVon(seite);
    const links=korbX<W/2;                       // welcher der beiden Koerbe angegriffen wird
    const grundX=links?W*0.06:W*0.94;            // exakt der Wert aus bodenFeldspiel
    const zumFeld=links?1:-1;                    // Richtung von der Grundlinie ins Feld
    // FIBA-Zone seit 17.11. (bodenFeldspiel/BK_FIBA): Freiwurflinie 4,225 m vor dem Ring, 4,9 m breit.
    const zonenTiefe=BK_FIBA.zoneTiefe, zonenHalb=BK_FIBA.zoneHalb;
    return {korbX,links,grundX,zumFeld,zonenTiefe,zonenHalb,
      linieX:grundX+zumFeld*zonenTiefe};         // Freiwurflinie = Mittelpunkt des gezeichneten Halbkreises
  }

  // Wer wohin: Schuetze hinter die Linie, je drei Rebound-Plaetze pro Zonenseite,
  // abwechselnd Abwehr/Angriff/Abwehr von der Grundlinie nach aussen (die reale
  // Aufstellung — der Verteidiger steht innen, weil ihm der Rebound zusteht). Wer keinen
  // Zonenplatz bekommt, faechert hinter dem Freiwurfkreis auf. Einmal beim Betreten der
  // Phase berechnet und festgehalten (nicht je Tick neu), damit niemand flackert.
  function freiwurfAufstellung(schuetze){
    const geo=freiwurfGeo(schuetze.side), plaetze={};
    plaetze[schuetze.id]={x:geo.linieX+geo.zumFeld*14,y:H/2};
    // Beste Rebounder zuerst an die inneren Plaetze — dieselbe Groesse, die auch den
    // Rebound-Zweikampf entscheidet (ZWEITCHANCE, s. stepBasketballLive).
    const angreifer=FSTEAM[schuetze.side].filter(u=>u!==schuetze).sort((a,b)=>b.ZWEITCHANCE-a.ZWEITCHANCE);
    const verteidiger=[...FSTEAM[1-schuetze.side]].sort((a,b)=>b.ZWEITCHANCE-a.ZWEITCHANCE);
    // GASSENABSTAND (30.08., Anti-Stacking-Runde): die Anteile lagen bei 0,25/0,65/1,05,
    // also 0,40 x zonenTiefe = 30,1px auseinander — GENAU die Breite einer gezeichneten
    // Figur. Im Screenshot (scratchpad/freiwurf-nah.png) standen die drei Rebounder je
    // Gasse deshalb sichtbar ineinander, obwohl die Formation rechnerisch stimmte. Jetzt
    // 0,18/0,68/1,18, also 0,50 x zonenTiefe = 37,6px — der Abstand liegt damit UEBER
    // SEP_RADIUS_STAND (30, s. bewegeSpielerLive) und ueber ZEICH_MIN_ABSTAND, die fertige
    // Formation wird also von keiner der beiden Entzerrungen mehr angefasst. Reine
    // Zeichen-/Stellungsfrage: die Freiwurfquote rechnet verbucheFreiwurf() aus
    // Attributen, nicht aus Positionen.
    // FIBA-Zone (17.11.): die drei Gassenplaetze je Seite liegen 38 / 57 / 76 % der Zonentiefe vor der
    // Grundlinie (Anteile der 5,8-m-Zone), knapp ausserhalb der Zonenlinie.
    const gassen=[{anteil:0.38,abwehr:true},{anteil:0.57,abwehr:false},{anteil:0.76,abwehr:true}];
    for(const g of gassen)for(const vz of [-1,1]){
      const u=(g.abwehr?verteidiger:angreifer).shift();
      if(u)plaetze[u.id]={x:geo.grundX+geo.zumFeld*geo.zonenTiefe*g.anteil,y:H/2+vz*(geo.zonenHalb+10)};
    }
    // Rest abwechselnd, damit sich die beiden Teams auch hinten nicht zu einem Klumpen
    // je Farbe sortieren (dieselbe Spacing-Idee wie SLOTS/SEPARATION oben).
    const rest=[];
    while(angreifer.length||verteidiger.length){
      if(angreifer.length)rest.push(angreifer.shift());
      if(verteidiger.length)rest.push(verteidiger.shift());
    }
    rest.forEach((u,i)=>{
      const vz=(i%2)?1:-1, reihe=Math.floor(i/2);
      plaetze[u.id]={x:geo.linieX+geo.zumFeld*(58+reihe*46),
        y:Math.max(96,Math.min(H-96,H/2+vz*(62+reihe*34)))};
    });
    return plaetze;
  }

  // Betreten der Phase. Wird an GENAU den beiden Stellen gerufen, an denen frueher
  // schiesseFreiwuerfe() stand (und-eins nach Treffer, Wurffoul nach Fehlwurf) — die
  // Entscheidung WANN es Freiwuerfe gibt und WIE VIELE bleibt unveraendert in
  // wirf()/loeseFlugAuf.
  function starteFreiwuerfe(schuetze,anzahl,verteidiger,undEins){
    fsLive.phase="freiwurf";
    fsLive.freiwurf={schuetze,verteidiger,anzahl,idx:0,gemacht:0,undEins:!!undEins,
      stufe:"formation",t:0,plaetze:freiwurfAufstellung(schuetze),treffer:false};
    // Ballzustand hart auf "niemand hat ihn" — der Ball liegt fuer die Dauer der Phase in
    // der Hand des Schuetzen und wird ausschliesslich von stepFreiwurfPhase gezeichnet.
    fsLive.ball.traeger=null; fsLive.ball.flug=null; fsLive.ball.frei=null;
    fsLive.reboundKampf=null; fsLive.fastbreak=null;
    // Laufende Spielzuege aufloesen: ein Screen/Roll aus dem Angriff davor wuerde sonst
    // waehrend der Standphase weiterlaufen (dieselbe Aufraeumung wie in zuordneSlots).
    for(const team of FSTEAM)for(const u of team){
      u.hatBall=false; u.screent=null; u.rollBis=0; u.cutBis=0; u.hilfeBis=0; u.frischerPassVon=null;
    }
    fsAktuell={spieler:schuetze,verteidiger:verteidiger||null,passgeber:null,rebounder:null};
    schiriPfeift(schuetze,verteidiger);
  }

  // Ein Schritt der Standphase. Vier Stufen je Sequenz: einmal `formation` (alle laufen
  // sich zurecht), danach je Freiwurf `anlauf` -> `flug` -> `nach`.
  function stepFreiwurfPhase(dt){
    const fw=fsLive.freiwurf, schuetze=fw.schuetze;
    fw.t+=dt;
    if(fw.stufe==="formation"){
      fsBall={sichtbar:true,x:schuetze.x,y:schuetze.y+18,traegerId:schuetze.id};
      if(fw.t>=FW_FORMATION){ fw.stufe="anlauf"; fw.t=0; }
      return;
    }
    if(fw.stufe==="anlauf"){
      // Ball in der Hand, leicht wippend — dasselbe sin-Muster wie der Dribbel-Bounce,
      // nur flacher (der Schuetze prellt an der Linie, er dribbelt nicht durchs Feld).
      fsBall={sichtbar:true,x:schuetze.x,y:schuetze.y+18+Math.sin(fw.t/FW_ANLAUF*Math.PI*3)*7,traegerId:schuetze.id};
      if(fw.t>=FW_ANLAUF){
        schuetze.lunge=0.5;                     // Wurf-Pose, selbes Feld wie in wirf()
        // Gewuerfelt beim Abwurf, enthuellt bei Ankunft — exakt das Muster von
        // `treffer` in wirf(): der Ausgang steht fest, bevor der Ball fliegt.
        fw.treffer=verbucheFreiwurf(schuetze);
        if(fw.treffer)fw.gemacht++;
        fw.stufe="flug"; fw.t=0;
      }
      return;
    }
    const korb={x:korbXVon(schuetze.side),y:H/2};
    if(fw.stufe==="flug"){
      const phase=Math.min(1,fw.t/FW_FLUG);
      fsBall=feldspielDisc==="basketball"
        ? {sichtbar:true, x:schuetze.x+(korb.x-schuetze.x)*phase, y:schuetze.y+(korb.y-schuetze.y)*phase,
           z:bkBogenZ(phase,40)}
        : {sichtbar:true,
        x:schuetze.x+(korb.x-schuetze.x)*phase,
        y:schuetze.y+(korb.y-schuetze.y)*phase-Math.sin(phase*Math.PI)*44};
      if(phase>=1){
        fw.idx++;
        if(feldspielDisc==="basketball"){
          if(fw.treffer){ bkSfx("korb_treffer.mp3",0.6); bkSfx("publikum_jubel.mp3",0.25); }
          else bkSfx("ballaufprall.mp3",0.45);
        }
        if(fw.treffer)schwebe({x:0,y:0,txt:"+1",life:1,crit:true,_spieler:schuetze.id});
        fw.stufe="nach"; fw.t=0;
      }
      return;
    }
    // `nach`: der Ball faellt am Ring aus, dann geht es weiter bzw. die Phase endet.
    if(feldspielDisc==="basketball"){
      // Treffer: durchs Netz senkrecht nach unten. Fehlwurf: vom Ring zur Seite ab.
      const zf=Math.max(5,BK_FIBA.ringZ-fw.t*(fw.treffer?150:110));
      const weg=fw.treffer?0:Math.min(1,fw.t/0.4);
      fsBall={sichtbar:true,x:korb.x+(korb.x<W/2?1:-1)*weg*55,y:korb.y+weg*22,z:zf};
    } else
    fsBall={sichtbar:true,x:korb.x,y:korb.y+Math.min(26,fw.t*60)};
    if(fw.t<FW_NACH)return;
    if(fw.idx<fw.anzahl){ fw.stufe="anlauf"; fw.t=0; return; }
    beendeFreiwuerfe();
  }

  // Verlassen der Phase. BALLBESITZ UNVERAENDERT gegenueber der frueheren Fassung: beide
  // Aufrufstellen liessen nach den Freiwuerfen bedingungslos `naechsterAngriff(1-side)`
  // folgen — kein Rebound nach einem verworfenen letzten Freiwurf, kein 1-und-1/Bonus.
  // Das bleibt bewusst so (s. Bericht: die Regelvariante ist ein eigener Auftrag, nicht
  // einer, den die Sichtbarkeits-Runde nebenbei mitkippt).
  function beendeFreiwuerfe(){
    const fw=fsLive.freiwurf, schuetze=fw.schuetze;
    if(fw.undEins)feedEreignis(schuetze.side,schuetze.n+(fw.gemacht?" verwandelt":" verfehlt")+" den Zusatz-Freiwurf.");
    else feedEreignis(schuetze.side,schuetze.n+" verwandelt "+fw.gemacht+" von "+fw.anzahl+" Freiwürfen.");
    fsLive.phase="laufend"; fsLive.freiwurf=null;
    fsBall={sichtbar:false,x:0,y:0};
    naechsterAngriff(1-schuetze.side);
  }

  // ---------------------------------------------------------------------------------
  // SCHIEDSRICHTER. Ausserhalb von Foul-Momenten steht er ruhig an der Seitenlinie auf
  // Hoehe der Mittellinie; bei einem Foul laeuft er zum Foul-Ort, reisst den Arm hoch und
  // pfeift. Kein eigenes Sprite: public/sprites/ hat keinen neutralen Offiziellen, und ein
  // neues Bild-Asset zu erfinden war ausdruecklich ausgeschlossen — gezeichnet wird er
  // deshalb mit denselben Canvas-Primitiven wie der Rueckfall-Korb in bodenFeldspiel.
  // Das schwarz-weiss gestreifte Trikot ist das Erkennungszeichen und in 26px Hoehe
  // lesbarer als jede Figur es waere.
  // RUHEPOSITION: an der unteren Seitenlinie, auf Hoehe des Geschehens. Nicht starr an der
  // Mittellinie — ein Schiedsrichter, der bei einem Foul unter dem Korb erst eine halbe
  // Feldlaenge anlaufen muesste, kaeme sichtbar zu spaet zu seinem eigenen Pfiff (in der
  // ersten Fassung nachgemessen: er war beim Ablauf der Pfiff-Geste noch auf halbem Weg).
  // Er laeuft deshalb wie ein echter Offizieller im Ballbesitz mit, bleibt aber immer
  // ausserhalb der Laufwege (feste y an der Seitenlinie, x gedeckelt).
  function schiriRuhePos(){
    const b=fsLive&&(fsLive.ball.traeger||fsLive.ball.frei
      ||(fsLive.ball.flug?fsLive.ball.flug.nach:null));
    return {x:b?Math.max(W*0.12,Math.min(W*0.88,b.x)):W/2, y:H-78};
  }

  // opt.still (17.11., Hockey-Strafe / Football-Touchdown): nur die Geste und der Ring, kein
  // "FOUL!"-Schwebetext und kein Basketball-Platzhalterton -- Text und Ton liefert dort schon
  // der Aufrufer (verhaengeStrafe: "STRAFE!" + hockey-pfiff; Football: "TOUCHDOWN!").
  function schiriPfeift(schuetze,verteidiger,opt){
    if(!fsSchiri)return;
    const ort=verteidiger||schuetze;
    fsSchiri.pfiffT=PFIFF_DAUER;
    fsSchiri.zielX=Math.max(W*0.10,Math.min(W*0.90,ort.x));
    fsSchiri.zielY=Math.max(90,Math.min(H-90,ort.y+46));
    // PLATZHALTER-TON: public/sound/basketball/ hat keine Trillerpfeife (nachgesehen:
    // ballaufprall/buzzer/dribbeln/korb_treffer/publikum_*). buzzer.mp3 ist der einzige
    // kurze, schrille Signalton im Bestand und steht hier leise fuer den Pfiff, bis eine
    // echte pfiff.mp3 im Repo liegt — eine Audiodatei zu erfinden war ausgeschlossen.
    if(opt&&opt.still)return;
    if(feldspielDisc==="basketball")bkSfx("buzzer.mp3",0.30);
    schwebe({x:0,y:0,txt:"FOUL!",life:1.2,crit:true,_def:true,_spieler:ort.id});
  }

  function bewegeSchiri(dt){
    const s=fsSchiri; if(!s)return;
    if(s.pfiffT>0)s.pfiffT=Math.max(0,s.pfiffT-dt);
    if(s.pfiffT<=0){
      if(fsLive&&fsLive.phase==="freiwurf"){
        // Waehrend der Freiwuerfe stellt er sich neben die Freiwurflinie, ausserhalb der
        // Zone — dort steht auch der echte Schiedsrichter, der den Ball anreicht.
        const geo=freiwurfGeo(fsLive.freiwurf.schuetze.side);
        s.zielX=geo.linieX; s.zielY=H/2-geo.zonenHalb-40;
      } else {
        const r=schiriRuhePos(); s.zielX=r.x; s.zielY=r.y;
      }
    }
    const dx=s.zielX-s.x, dy=s.zielY-s.y, d=Math.hypot(dx,dy);
    if(d>1){ const schritt=Math.min(d,SCHIRI_TEMPO*dt); s.x+=dx/d*schritt; s.y+=dy/d*schritt; }
  }

  // SCHIEDSRICHTER ALS PIXELLAB-FIGUR (17.11., Chris: "hud Effekte und schiri auch über Pixel
  // lab" -- ausdrueckliche Freigabe fuer genau diese eine neue Figur). Index-Schluessel "__schiri"
  // (kein Spieler, s. scripts/baue-arena-figuren.mjs), Grundposen + "pfiff" (Arm hoch, Pfeife)
  // und "walk" (Laufzyklus), jeweils Sued/Ost/Nord, West spiegelt Ost (Stand 17.11. nach dem
  // Ausbau: Pfiff Nord und Laufzyklus nachbestellt, s. __schiri/quellen.json). REIN ZEICHNEND: fsSchiri bleibt {x,y,zielX,zielY,pfiffT} -- Blickrichtung, Tempo
  // und Pfiff-Fortschritt stehen auf einem modulweiten Stellvertreter-Objekt (neue Felder an
  // fsSchiri verschoeben den Wertungs-Fingerabdruck). Der Anpfiff wartet NICHT auf das Bild
  // (er steht nicht in pixelFigurenImSpiel): bis die Grundpose da ist -- und immer im Node-Motor
  // und unter file:// (PIXEL_FIGUR_AKTIV aus) -- zeichnet zeichneSchiri() die Canvas-Figur.
  const SCHIRI_FIGUR="__schiri", SCHIRI_PIXEL_G=1.04;
  const schiriStellvertreter={n:SCHIRI_FIGUR,id:0,hp:1,vx:0,vy:0,lunge:0,vizArt:null,vizArtProg:0};
  let schiriBlick=2; // 0 Nord, 1 West, 2 Sued, 3 Ost (wie r0 in zeichnePixelFigur)
  function zeichneSchiriPixel(s,pfeift){
    const z=pixelFigurBereit(SCHIRI_FIGUR);
    if(!z)return false;
    const st=schiriStellvertreter;
    const dx=s.zielX-s.x, dy=s.zielY-s.y, d=Math.hypot(dx,dy);
    if(d>1){
      st.vx=dx/d*SCHIRI_TEMPO; st.vy=dy/d*SCHIRI_TEMPO;
      schiriBlick=Math.abs(dx)>=Math.abs(dy)?(dx>0?3:1):(dy>0?2:0);
    } else { st.vx=0; st.vy=0; schiriBlick=2; }
    // Die Pfiff-Geste gibt es Sued/Ost/Nord (West = Ost gespiegelt).
    const r0=schiriBlick;
    st.vizArt=pfeift?"pfiff":null;
    st.vizArtProg=pfeift?Math.min(1,(1-s.pfiffT/PFIFF_DAUER)/0.35):0;
    ctx.save();
    ctx.fillStyle="rgba(0,0,0,.35)";
    ctx.beginPath();ctx.ellipse(s.x,s.y+18,12,4.5,0,0,6.3);ctx.fill();
    zeichnePixelFigur(ctx,st,s.x,s.y+18-PIXEL_FUSS*SCHIRI_PIXEL_G,SCHIRI_PIXEL_G,z,r0);
    ctx.restore();
    return true;
  }

  function zeichneSchiri(){
    const s=fsSchiri; if(!s)return;
    // Masse an den Spieler-Sprites orientiert (zeichneSprite zeichnet 64px hohe Figuren mit
    // Fuessen bei y+18) — eine deutlich kleinere Figur wirkte in der ersten Fassung wie ein
    // Requisit statt wie eine Person. Dunkle Kontur ueberall, weil Weiss auf hellem Parkett
    // sonst ausbleicht.
    const pfeift=s.pfiffT>0, kH=32, kB=17, oben=s.y+8-kH;
    if(zeichneSchiriPixel(s,pfeift)){ if(pfeift)zeichneSchiriPfiff(s,s.y-60); return; }
    ctx.save();
    ctx.lineJoin="round"; ctx.lineCap="round";
    ctx.fillStyle="rgba(0,0,0,.35)";
    ctx.beginPath();ctx.ellipse(s.x,s.y+18,12,4.5,0,0,6.3);ctx.fill();
    ctx.fillStyle="#20242a";ctx.fillRect(s.x-kB/2,s.y+6,kB,12);            // Hose
    ctx.fillStyle="#f4f4f4";ctx.fillRect(s.x-kB/2,oben,kB,kH);             // Trikot
    ctx.fillStyle="#15171b";                                               // ... mit Streifen
    for(let i=0;i<3;i++)ctx.fillRect(s.x-kB/2+3+i*5,oben,2.6,kH);
    ctx.strokeStyle="rgba(10,12,16,.9)";ctx.lineWidth=1.5;
    ctx.strokeRect(s.x-kB/2,oben,kB,kH);
    ctx.fillStyle="#d8b48a";                                               // Kopf
    ctx.beginPath();ctx.arc(s.x,oben-7,7.5,0,6.3);ctx.fill();ctx.stroke();
    ctx.strokeStyle="#f4f4f4";ctx.lineWidth=3.5;
    ctx.beginPath();ctx.moveTo(s.x+kB/2-2,oben+6);
    // Arm hoch = die reale Foul-Anzeige; sonst haengt er am Koerper.
    if(pfeift)ctx.lineTo(s.x+kB/2+7,oben-14); else ctx.lineTo(s.x+kB/2+4,s.y+2);
    ctx.stroke();
    ctx.restore();
    if(pfeift)zeichneSchiriPfiff(s,oben-24);
  }
  // Pfiff-Ring und "PFIFF!" -- gemeinsam fuer Pixel-Figur und Canvas-Rueckfall (textY: ueber dem Kopf).
  function zeichneSchiriPfiff(s,textY){
    const p=1-s.pfiffT/PFIFF_DAUER;
    ctx.save();
    ctx.strokeStyle="rgba(255,238,140,"+Math.max(0,0.8-p*0.8).toFixed(3)+")";
    ctx.lineWidth=2.5;
    ctx.beginPath();ctx.arc(s.x,s.y-8,15+p*34,0,6.3);ctx.stroke();
    ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.lineWidth=3.5;ctx.strokeStyle="rgba(8,10,14,.9)";
    ctx.strokeText("PFIFF!",s.x,textY);
    ctx.fillStyle="#ffe98a";ctx.fillText("PFIFF!",s.x,textY);
    ctx.restore();
  }

  // Kuerzester Abstand eines Punkts zur STRECKE a-b (nicht zur unendlichen Geraden) —
  // gebraucht, um zu pruefen, wie nah ein Verteidiger an einer Passlinie steht.
  function distZuLinie(p,a,b){
    const dx=b.x-a.x, dy=b.y-a.y, len2=dx*dx+dy*dy;
    if(len2<1) return dist(p,a);
    let t=((p.x-a.x)*dx+(p.y-a.y)*dy)/len2;
    t=Math.max(0,Math.min(1,t));
    return Math.hypot(p.x-(a.x+dx*t), p.y-(a.y+dy*t));
  }
  const PASSLINIE_RADIUS=55; // PLATZHALTER: wie nah ein Verteidiger an der Passlinie stehen muss

  // PASSQUALITAETS-KETTE (nur Hockey — hockey-impact-verteilung-recherche-fable.md,
  // Abschnitt 5.1/7.1). Bisher aenderte ein Pass NIE die Torwahrscheinlichkeit des darauf
  // folgenden Schusses (nachgemessen: 6,9 % Trefferquote nach Pass gegen 8,4 % ohne —
  // der Pass senkte die Chance leicht, statt sie zu heben). Real trifft ein Schuss nach
  // einem Royal-Road-Pass (quer durch den Slot, Vorzeichenwechsel der y-Seite bezogen auf
  // die Tormitte) zu 15,5 % gegen 6,7 % nach einem Pass von hinter der Torlinie (Passing
  // Project, zitiert ueber NHL.com/Kraken). `klassifiziereHockeyPassGeometrie` trifft
  // genau diese Unterscheidung anhand der Ursprungs-/Zielposition des Passes.
  function klassifiziereHockeyPassGeometrie(seite,von,nach){
    const torX=korbXVon(seite);
    // Royal Road: die Seite bezogen auf die Tormitte (H/2) wechselt, UND der Puck landet
    // dabei in der Angriffszone (nah genug am Tor, sonst ist es ein Zonenpass, kein
    // Slot-Zuspiel).
    const vzVon=Math.sign(von.y-H/2), vzNach=Math.sign(nach.y-H/2);
    if(vzVon!==0&&vzNach!==0&&vzVon!==vzNach&&Math.abs(nach.x-torX)<HK_RADIUS_HOCHSLOT)return "slot";
    // Hinter dem Tor: der Pass startet auf der bandenseitigen Seite der Torlinie.
    if(seite===0?von.x>torX:von.x<torX)return "hinterTor";
    return "sonst";
  }
  // GROESSENORDNUNG BEWUSST KLEIN GEHALTEN (Nachmessung, s. hockey-mechanik-angleichen.md):
  // eine erste Fassung mit 0,14/0,06/0,02 (vor AUFBAU-Skalierung bis zu 0,23) drueckte
  // `mitte` in `steilerMake` bei Nahdistanz-Schuessen (dort ist GEO_BONUS.nah bereits 0,20)
  // regelmaessig gegen den MAKE_MAX-Deckel — genau die Saettigungsfalle, vor der der
  // Motorkommentar beim verworfenen Assist-Bonus (oben, `:5931` im urspruenglichen Bericht)
  // schon einmal warnt: nahe am Deckel wirkt der SKILL-Term (STEIL_MAKE*(skillTeil-...))
  // kaum noch, weil sigma dort saettigt. Nachgemessen (miss-hockey-archetypen.mjs 48):
  // SCHUSS_NAH-Sniper-Probe kippte dadurch von rho +0,30 auf −0,22, die Verteidiger-Probe
  // von dTore% −3,8 % auf +5,8 % — beides die falsche Richtung. Auf ein Drittel gesenkt
  // (0,05/0,025/0,01) und die Multiplikator-Spannen enger gefasst.
  const HK_PASSQUAL_SLOT=0.05, HK_PASSQUAL_HINTERTOR=0.025, HK_PASSQUAL_SONST=0.01;
  // Additiver Term auf `lage` in technikMake (s. entscheideBallaktion) — skaliert mit
  // AUFBAU des Passgebers (ein Zuspiel eines Spielmachers "kommt in den Lauf"), gedaempft
  // von der ABWEHR des naechsten Verteidigers an der Passlinie (`flug.passLinienAbwehr`,
  // s. passeAb). Faengt der Verteidiger den Pass nicht ab, steht er trotzdem oft genug im
  // Weg, dass die Anspielposition nicht die volle Qualitaet traegt.
  function hockeyPassQualBonus(schuetze,passgeber){
    if(!passgeber)return 0;
    const g=schuetze.frischerPassGeometrie;
    const basis=g==="slot"?HK_PASSQUAL_SLOT:g==="hinterTor"?HK_PASSQUAL_HINTERTOR:HK_PASSQUAL_SONST;
    const aufbauSkala=Math.max(0.7,Math.min(1.3,0.85+(passgeber.AUFBAU-50)*0.0060));
    const abwehrDaempfung=Math.max(0.6,Math.min(1.05,1.05-((schuetze.frischerPassAbwehr||50)-50)*0.0040));
    return basis*aufbauSkala*abwehrDaempfung;
  }

  function passeAb(von,nach,druckBonus=0){
    von.hatBall=false; fsLive.ball.traeger=null; von.lunge=0.3;
    // Assist-Fenster schliessen: wer weitergibt, hat nicht abgeschlossen — der Assist
    // gehoert dann (falls ueberhaupt) dem naechsten Passgeber (s. ASSIST_FENSTER).
    von.frischerPassVon=null;
    // PASS-INTERCEPTION: ohne diesen Zweig konnte Verteidigung ausschliesslich stehlen,
    // wenn sie direkt am Ballfuehrer klebte (versucheSteal) — ein abgespielter Pass war
    // IMMER sicher, egal wie nah ein Verteidiger an der Flugbahn stand. Chris wollte
    // Verteidigung sehen, "die Bälle abfängt" — das ist bisher nirgends moeglich gewesen.
    // Gewuerfelt beim Abwurf, enthuellt bei Ankunft (dasselbe Muster wie `treffer` in
    // wirf) — bleibt damit deterministisch reproduzierbar.
    // `druckBonus` (Chris' Fund, 26.08.: Kick-Out aus Bedraengnis/Doppelung muss riskanter
    // sein als ein normaler Spielzug-Pass) hebt Basis UND Deckel gleichermassen an, damit er
    // bei starkem Druck nicht am alten 0,32-Deckel verpufft — s. Aufrufstelle in
    // entscheideBallaktion. Default 0 fuer jeden normalen Pass (keine Verhaltensaenderung).
    let abgefangenVon=null, minD=Infinity, waechter=null;
    // Auch hier faellt der Torwart heraus: er steht auf der Torlinie, und eine Passlinie,
    // die dort vorbeifuehrt, ist keine, die er abfangen koennte, ohne sein Tor zu
    // verlassen. Gemessen fing er regelmaessig Paesse ab, die quer durch die eigene Zone
    // liefen.
    for(const v of FSTEAM[1-von.side]){
      if(stehtImTor(v))continue;
      const d=distZuLinie(v,von,nach);
      if(d<minD){minD=d;waechter=v;}
    }
    // BASKETBALL-STEAL-KALIBRIERUNG (02.10., s. BK_PASSLINIE_* oben): eigener Radius und
    // eigener Skalar NUR fuer Basketball — Hockeys Passabfangen (hockeyPassQualBonus-
    // Nachbarschaft) laeuft ueber denselben Code unveraendert mit PASSLINIE_RADIUS/der alten
    // Formelhoehe weiter.
    const passlinieRadius=feldspielDisc==="basketball"?BK_PASSLINIE_RADIUS:PASSLINIE_RADIUS;
    const passlinieSkala=feldspielDisc==="basketball"?BK_PASSLINIE_SKALA:1;
    if(waechter&&minD<passlinieRadius){
      const chance=Math.min(0.32+druckBonus,Math.max(0.03,
        0.04+((bbR?bbAbwehrHilfe(waechter):waechter.ABWEHR)-50)*0.0025+(passlinieRadius-minD)/passlinieRadius*0.12+druckBonus))
        *passlinieSkala*(bbR&&(bbRolle(waechter)||{}).hilfe?bbR.hilfePasslinie:1); // PLATZHALTER
      if(bbR){ bbDef(waechter).xsteal+=chance; bbDef(von).xto+=chance; }  // Erwartungs-Buchung (B2), kein rr()
      if(rr()<chance)abgefangenVon=waechter;
      // BASKETBALL-REGEL "DEFENSE" (B2): abgefaelschter Pass (der Waechter stand eng in der Passlinie, ohne abzufangen) --
      // kleines Gewicht im Spielerwert, kein Wuerfel.
      else if(bbR&&minD<passlinieRadius*bbR.abfRadius)bbDef(waechter).abgefaelscht++;
    }
    // EIGENER FEHLPASS (Chris' Fund: "Turnovers... nicht nur ueber Steals"): ein
    // Ballverlust OHNE dass ein Verteidiger etwas dafuer tut — der reale Basketball-
    // Turnover-Anteil (schlechter Pass, ins Aus, verlorenes Gleichgewicht), der bisher
    // komplett fehlte, weil das einzige Verlust-Ereignis eine Interception war. Skaliert
    // invers mit AUFBAU (schwache Ballfuehrer werfen den Ball auch ungedeckt mal weg) —
    // klein gehalten (Deckel 2-5 %), damit es ein seltenes, glaubwuerdiges Ereignis
    // bleibt, kein staendiges Rauschen.
    // Koeffizient 0,0006 -> 0,0016 (Archetypen-Runde): AUFBAU ist seit dem Spielmacher-
    // Umbau ein Sub-Skill, der seinem Traeger im Boxscore-Mass zuerst etwas WEGNIMMT — wer
    // abgibt, tauscht rund 1,2 erwartete eigene Punkte gegen eine Vorlage zu 1,0. Der
    // Ausgleich dafuer gehoert dorthin, wo Ballfuehrung wirklich zaehlt: in die
    // Ballsicherheit. Ein Ballfuehrer mit AUFBAU 85 wirft den Ball jetzt in 1,5 % statt
    // 3,9 % der Paesse selbst weg (Deckel unveraendert bei 1,5 %), ein schwacher mit
    // AUFBAU 30 in 5,0 % — der Ballverlust zieht im Mass 0,8 ab und war vorher praktisch
    // skillunabhaengig.
    // BASKETBALL-STEAL-KALIBRIERUNG (02.10., s. BK_STEAL_*/BK_FEHLPASS_SKALA oben): Basis UND
    // Deckel um BK_FEHLPASS_SKALA angehoben, damit der Rest-Turnover-Anteil (kein Steal, s.
    // Fable-Recherche 4.1) mitwaechst, waehrend die Steal-Zahl selbst sinkt — sonst kippt der
    // Steal-Anteil an den Ballverlusten nicht in Richtung der NBA-55%, sondern bleibt nur
    // insgesamt niedriger. Ausserhalb von Basketball (Hockey) bitgleich die alte Formel.
    const fehlpassSkala=feldspielDisc==="basketball"?BK_FEHLPASS_SKALA:1;
    const pFehler=Math.max(0.015*fehlpassSkala,0.05*fehlpassSkala-(von.AUFBAU-50)*0.0016)*(bbR&&bbMuede(von)?bbR.toMul:1);
    if(bbR&&!abgefangenVon)bbDef(von).xto+=pFehler;  // Erwartungs-Buchung (B2), kein rr()
    const eigenerFehler=!abgefangenVon&&rr()<pFehler;
    // PASSDAUER NACH STRECKE, nur im Eishockey. Die feste Drittelsekunde traegt auf einem
    // Basketballcourt, weil dort kein Pass weit ist. Auf der Eisflaeche misst der laengste
    // gemessene Pass 992 px — in 0,3 s waeren das 3300 px/s, also ein Teleport, und genau
    // die Sorte "Geist", die Chris ausgeschlossen hat. Der Puck laeuft jetzt mit einem
    // festen Tempo (PLATZHALTER, an der gemessenen Streckenverteilung gewaehlt), gedeckelt
    // nach unten wie nach oben. Basketball behaelt die 0,3 s unveraendert.
    const strecke=Math.hypot(nach.x-von.x,nach.y-von.y);
    const passDauer=istHockey()?Math.max(0.16,Math.min(0.75,strecke/1050)):0.3;
    fsLive.ball.flug={von:{x:von.x,y:von.y},nach:{x:nach.x,y:nach.y},art:"pass",t:0,dauer:passDauer,
      treffer:null,fern:null,punkte:0,schuetze:null,passgeber:von,zug:null,ziel:nach,blockKandidat:null,
      // Fuer die Passqualitaets-Kette (s. hockeyPassQualBonus): welcher Verteidiger stand
      // der Passlinie am naechsten, egal ob er den Pass abgefangen hat oder nicht — ein
      // Verteidiger, der knapp daneben steht, daempft die Qualitaet trotzdem.
      passLinienAbwehr:waechter?waechter.ABWEHR:50,
      abgefangenVon,eigenerFehler};
    if(laufwegeVon())lwPassArtBestimmen(fsLive.ball.flug,von,nach,minD); // Anzeige + Sonde
  }

  // Steal-Versuch des Deckers — unabhaengig von der Ballfuehrer-Entscheidung, der
  // Verteidiger handelt selbst. KALIBRIERFALLE (aus Fables Uebersetzung): im
  // Vorab-Modell war Steal EIN Wurf pro Zug; live gibt es mehrere Gelegenheiten pro
  // Angriff (gebremst durch stealCd). Die Pro-Versuch-Chance ist deshalb auf
  // `1-basis^(1/k)` herunterskaliert (PLATZHALTER k=3 erwartete Versuche je
  // Schussuhr-Fenster), sonst waere die Gesamt-Stealrate viel hoeher als vorher und der
  // Einflussvektor von ABWEHR liefe aus dem Ruder.
  function versucheSteal(decker,traeger,art){
    // Koeffizient 0,0035 -> 0,0050 (Archetypen-Runde): der Verteidiger-Build hatte zwar die
    // knapp dreifache Chance JE VERSUCH, kam aber auf weniger Steals je Spiel als der
    // korbnah aufgestellte Korbschuetze — weil der schlicht oefter neben dem Ball steht und
    // damit mehr Versuche bekommt. Die Zahl der Gelegenheiten haengt an der Aufstellung, die
    // Chance je Gelegenheit an ABWEHR; wenn ein Verteidiger sich gegen die Aufstellung
    // durchsetzen soll, muss der zweite Hebel schwerer wiegen.
    // TRAUBE: wie viele Gegner diesen Ballfuehrer decken. Bei gleicher Spielerzahl ist das
    // immer genau einer (nachgemessen ueber 60.000 Ticks: 1,00) — der Abzug unten ist dann
    // exakt 0 und die Formel zeichenweise die alte. In Unterzahl steht die Zahl hoeher.
    const traube=FSTEAM[1-traeger.side].filter(v=>v.deckt===traeger).length;
    // Die Ballsicherheit las bisher NUR die Paarung Ballfuehrer/Decker — wie viele Gegner
    // am Mann kleben, ging nicht ein. Sechs Verteidiger erzeugten zwar sechsmal so viele
    // Versuche, aber jeder einzelne war so aussichtslos wie gegen einen. Gemessen: ein
    // allein angetretener Spieler bekam 379 Steal-Versuche je Spiel und verlor den Ball
    // trotzdem nur 9,4-mal, weil `basis` bei seinen Werten am Deckel 0,94 klebte (Chance
    // je Versuch 2,0 %). Er warf deshalb 31-mal — mehr als eine Zweierbesetzung (19,7) —
    // und kam damit auf mehr Punkte als sie. Jeder Decker ueber den ersten hinaus senkt
    // die Ballsicherheit jetzt um STEAL_TRAUBE.
    const basis=Math.min(0.94,Math.max(0.20,
      0.50+(traeger.AUFBAU-(hkR?hkAbwehrWert(decker):decker.ABWEHR))*0.0050+traeger.TEAMGEIST*0.0060
      -(traube-1)*STEAL_TRAUBE));
    // BASKETBALL-STEAL-KALIBRIERUNG (02.10., s. BK_STEAL_* oben): `BK_STEAL_SKALA` sitzt
    // NACH der 1-basis^(1/3)-Umrechnung und veraendert deshalb nur die absolute Hoehe von
    // `proVersuch`, nicht die Form der Formel darueber — AUFBAU, ABWEHR, TEAMGEIST und TRAUBE
    // wirken im selben Verhaeltnis zueinander wie vorher, nur das gesamte Ergebnis ist
    // kleiner. Ausserhalb von Basketball (Hockey) bleibt proVersuch bitgleich die alte Zahl.
    // BASKETBALL-REGEL "DEFENSE" (B4/B5, 28.11.): Steal am Mann staerker (`stealSkala`), der Perimeter-Decker
    // macht mehr Druck, ein Ballfuehrer ausser Puste verliert den Ball leichter (`toMul`).
    const proVersuch=(1-Math.pow(basis,1/3))*(feldspielDisc==="basketball"
      ?(bbR?bbR.stealSkala*((bbRolle(decker)||{}).eng?bbR.perimeterSteal:1)*(bbMuede(traeger)?bbR.toMul:1):BK_STEAL_SKALA):1);
    // Abklingzeit NACH Disziplin: Basketball bekommt die laengere BK_STEAL_CD (s. oben),
    // Hockeys Stockcheck behaelt die alten, festen 2,0 s unveraendert (PLATZHALTER, kein
    // Jitter, s. Kommentar unten).
    decker.stealCd=feldspielDisc==="basketball"?BK_STEAL_CD:2.0;
    // Fable-Fund (Animations-Runde, 25.08.): der Steal-Versuch war bisher ein reiner
    // Zahlenwurf ohne sichtbare Aktion — bei Misserfolg passierte optisch NICHTS, bei
    // Erfolg zuckte der Decker erst nachtraeglich. `lunge` treibt in zeichneSprite()
    // dieselbe Angriffs-Pose wie beim Wurf (s. wirf() oben, selbes Muster) — hier VOR
    // dem Wuerfeln gesetzt, gilt also fuer beide Ausgaenge und faellt in dasselbe
    // Bildfenster wie Feed-Text/Outcome unten (win-Zweig) bzw. das stille Scheitern.
    decker.lunge=0.4;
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
    if(istHockey()){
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
          return;
        }
        traeger.taumeltBis=fsT+HK_TAUMEL;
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
        return;
      }
    }
    if(bbR){ bbDef(decker).xsteal+=proVersuch; bbDef(traeger).xto+=proVersuch; }  // Erwartungs-Buchung (B2), kein rr()
    if(rr()<proVersuch){
      decker.steals++; traeger.verluste++;
      // `wortSteal` statt `wortAbwehr`, wo die Disziplin es fuehrt (Hockey: "Stockcheck"
      // gegen den Bodycheck darueber, s. FELDSPIEL_ART.hockey). Ohne das Feld — Basketball,
      // Football — ist die Zeile zeichengleich die alte.
      const wortStahl=art.wortSteal||art.wortAbwehr;
      // SICHTBARER OFFENSE/DEFENSE-WECHSEL (Hockey, 14.09.): der Ticker nannte bisher nur
      // den Dieb ("X erobert den Puck"), nicht von wem — und auf dem Feld selbst stand der
      // Puck im naechsten Bild einfach beim neuen Besitzer, ohne jede sichtbare Aktion
      // zwischen den beiden Figuren. Fuer Hockey jetzt namentlich BEIDE Seiten im Text
      // ("X uebernimmt den Puck von Y") plus ein kurzer Blitz zwischen ihnen (steckVis,
      // s. HK_STEAL_VIS/zeichneFeldspiel) — genau in diesem Frame, in dem `traeger` den
      // Puck verliert und `decker` ihn uebernimmt. Ausserhalb von Hockey bleibt der
      // Text zeichengleich die alte Zeile; `steckVis` bleibt dort ungesetzt (0) und
      // zeichneFeldspiel liest es nur bei Hockey.
      feed(decker.side,istHockey()
        ?decker.n+" übernimmt den Puck von "+traeger.n+" — "+wortStahl+"."
        :decker.n+" erobert den Ball — "+wortStahl+".");
      if(istHockey()){
        decker.steckVis=HK_STEAL_VIS;
        decker.steckZielX=traeger.x; decker.steckZielY=traeger.y;
      }
      // Chris' Fund (29.08.): grosse Defensiv-Aktionen (Steal/Block) verschwanden im
      // Ticker-Text, waehrend ein Treffer schon lange einen auffaelligen Schwebetext
      // bekommt (s. "+e.punkte" oben). Gleiches Muster, eigene Farbe (_def) — s.
      // Float-Rendering, das jetzt zwischen Angriffs- und Abwehr-Highlight unterscheidet.
      schwebe({x:0,y:0,txt:wortStahl.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:decker.id});
      if(feldspielDisc==="basketball")BB_EVT.set(logZug(decker.side,"steal",{verteidiger:decker,spieler:traeger}),{toArt:"amMann"});
      else logZug(decker.side,"steal",{verteidiger:decker,spieler:traeger});
      if(feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.5);
      // Reihenfolge bewusst: naechsterAngriff() -> ballUebernehmen() loescht
      // fsLive.fastbreak bei JEDEM Ballwechsel (Opus-Review-Fund #11) — startFastbreak
      // muss deshalb NACH diesem Aufruf kommen, sonst loescht er sein eigenes Fenster.
      naechsterAngriff(decker.side);
      startFastbreak(decker.side);
    } else if(foulRegelVon()&&!istHockey()){
      tfReachIn(decker,traeger); // TEAMFOUL-/BONUS-MODUL: Foul ohne Wurf (Reach-in)
    }
  }

  // FASTBREAK: nach Steal/Interception/Defensiv-Rebound zaehlt Tempo, nicht nur
  // Ballbesitz — sonst flippt nur `amBall` und der neue Angriff sieht exakt so aus wie
  // jeder andere (Fables Fund). `bis` in echter Spielzeit (fsT), PLATZHALTER-Dauer.

  // ===================================================================================
  // TEAMFOUL-/BONUS-MODUL (Benchmark Basketball Runde 2, 17.11., FIBA Regel 41). Parameter
  // in FELDSPIEL_ART[d].fouls; ohne Block zaehlt nichts mit und es gibt kein Foul ohne Wurf
  // (Hockey/Football unberuehrt). Zustand modulweit (kein Spielerfeld, Fingerabdruck).
  //   * tfZaehle(seite)   ein Spielerfoul der Seite -> Teamfoul im laufenden Viertel
  //   * tfImBonus(seite)  hat die Seite ihr 4. Teamfoul schon begangen -> jedes weitere Foul
  //                        bringt dem Gegner Freiwuerfe (Bonus ab dem 5. Foul)
  //   * Reach-in          Foul ohne Wurf beim missglueckten Steal (versucheSteal)
  // Read-only Sonde: window.__arena.teamFouls() -> {viertel, fouls:[heim,gast], bonus:[..]}.
  // ===================================================================================
  let tfStand={viertel:1,fouls:[0,0]}, tfZaehler={reachIn:0,bonusFreiwuerfe:0,einwuerfe:0,wurfFouls:0};
  const foulRegelVon=()=>{ const a=(typeof FELDSPIEL_ART!=="undefined")&&FELDSPIEL_ART[feldspielDisc]; return a&&a.fouls?a.fouls:null; };
  function tfNeuesSpiel(){ tfStand={viertel:1,fouls:[0,0]}; tfZaehler={reachIn:0,bonusFreiwuerfe:0,einwuerfe:0,wurfFouls:0}; }
  function tfViertelPruefen(){ const v=fsLive?fsLive.viertel:1; if(tfStand.viertel!==v)tfStand={viertel:v,fouls:[0,0]}; }
  function tfImBonus(seite){ const r=foulRegelVon(); if(!r)return false; tfViertelPruefen(); return tfStand.fouls[seite]>=r.bonusAb-1; }
  function tfZaehle(seite){ if(!foulRegelVon())return; tfViertelPruefen(); tfStand.fouls[seite]++; }
  // Reach-in beim missglueckten Steal: gibt true zurueck, wenn gepfiffen wurde (Ablauf erledigt).
  function tfReachIn(decker,traeger){
    const r=foulRegelVon(); if(!r||!r.reachIn)return false;
    const c=Math.min(r.reachIn.max,Math.max(r.reachIn.min,r.reachIn.basis-(decker.ABWEHR-50)*r.reachIn.k));
    if(rr()>=c)return false;
    const bonus=tfImBonus(decker.side);
    decker.fouls++; tfZaehle(decker.side); tfZaehler.reachIn++;
    logZug(decker.side,"foul",{verteidiger:decker,spieler:traeger,anzahl:bonus?2:0,ohneWurf:true});
    if(bonus){
      tfZaehler.bonusFreiwuerfe++;
      feed(traeger.side,decker.n+" greift "+traeger.n+" in den Arm — Teamfoul "+tfStand.fouls[decker.side]+", Bonus: zwei Freiwürfe.",true,undefined,"bonus");
      starteFreiwuerfe(traeger,2,decker,false);
    } else {
      tfZaehler.einwuerfe++;
      feedRoutine(traeger.side,decker.n+" greift "+traeger.n+" in den Arm — Foul ("+tfStand.fouls[decker.side]+". Teamfoul), Einwurf.");
      schiriPfeift(traeger,decker);
      // Einwurf: Ballbesitz bleibt, kurze Unterbrechung; die Schussuhr laeuft nicht voll weiter.
      const L=LIVE()||{}, uhr=L.schussuhr||SCHUSSUHR_BASKETBALL;
      fsLive.angriffSeit=Math.min(fsLive.angriffSeit,uhr*r.einwurfRest);
      traeger.reevBall=Math.max(traeger.reevBall||0,0.5);
    }
    return true;
  }

  // Teamfouls als fuenf Punkte unter der Korbanlage der VERTEIDIGENDEN Seite (am eigenen
  // Korb), rot ab dem Bonus. Reine Anzeige in Feldkoordinaten (keine HUD-/Scorebug-Aenderung).
  function tfZeichne(){
    const r=foulRegelVon(); if(!r||!fsLive)return;
    tfViertelPruefen();
    for(const seite of [0,1]){
      const n=tfStand.fouls[seite], kx=korbXVon(1-seite), links=kx<W/2;
      const x0=kx+(links?-6:6), y0=H/2+58, bonus=n>=r.bonusAb;
      ctx.save(); ctx.textAlign="center"; ctx.font="800 9px system-ui,sans-serif";
      ctx.fillStyle="rgba(0,0,0,.6)"; ctx.fillRect(x0-25,y0-10,50,bonus?26:18);
      ctx.fillStyle=seite===0?css("--home"):css("--away"); ctx.fillText("FOULS",x0,y0-1);
      for(let i=0;i<r.bonusAb;i++){
        ctx.beginPath(); ctx.arc(x0-16+i*8,y0+4,3,0,6.3);
        ctx.fillStyle=i<n?(bonus?"#ff4a3a":"#ffd34a"):"rgba(255,255,255,.25)"; ctx.fill();
      }
      if(bonus){ ctx.fillStyle="#ff4a3a"; ctx.fillText("BONUS",x0,y0+13); }
      ctx.restore();
    }
  }

  function startFastbreak(seite){
    fsLive.fastbreak={seite, bis:fsT+3, ausbrecher:null};
    // BASKETBALL-REGEL "DEFENSE" (B5): steht beim Gegner einer ausser Puste, laeuft der Konter laenger und der
    // Ausbruch wird wahrscheinlicher -- muede Teams kassieren einfache Koerbe.
    let bbMuederGegner=null;
    if(bbR){
      for(const g of FSTEAM[1-seite])if(bbMuede(g)){ bbMuederGegner=g; break; }
      if(bbMuederGegner){ fsLive.fastbreak.bis=fsT+bbR.konterDauer; fsLive.fastbreak.muede=true;
        feed(seite,bbMuederGegner.n+" ist außer Puste — Konter!"); }
    }
    if(laufwegeVon())lwZaehle("fastBreaks"); // Sonde diagSpielzuege
    // AUSBRUCH (s. Konstantenblock BEWEGUNGS-DYNAMIK oben). Der Fastbreak selbst gab es
    // schon; was fehlte, war ein Grund, warum ein SCHNELLER Spieler davon mehr hat als
    // ein langsamer. Genau das ist dieser Block: er sucht den schnellsten Mann des
    // Teams, misst seinen Vorsprung nicht gegen den Ligadurchschnitt, sondern gegen den
    // SCHNELLSTEN GEGNER — denn der ist es, der ihn einholen muesste — und laesst ihn
    // mit einer daran haengenden Chance losziehen.
    //
    // Der Ballfuehrer selbst kann nicht ausbrechen: er hat den Ball schon (startFastbreak
    // wird bewusst NACH ballUebernehmen gerufen, s. dort), fuer ihn gilt der bestehende
    // 1,3x-Fastbreak-Bonus. Der Ausbrecher ist der Mann VOR dem Ball.
    const team=FSTEAM[seite], gegner=FSTEAM[1-seite];
    // Der Torwart bricht nicht aus. Gemessen lief er sonst 19 s je Spiel als "Ausbrecher"
    // Richtung gegnerisches Tor, bei drei gegen drei sogar 80 s.
    const kandidaten=team.filter(u=>!u.hatBall&&!stehtImTor(u)&&aufDemEis(u));
    if(!kandidaten.length||!gegner.length)return;
    // BASKETBALL-REGEL "DEFENSE" (B3): die Rolle Fast Break laeuft den Konter (Aufschlag `fastbreakTempo` bei der
    // Wahl des Ausbrechers); ein Gegner ausser Puste zaehlt mit gebremstem Tempo. Ohne Regel bitgleich LAUFTEMPO.
    const ltA=(u)=>u.LAUFTEMPO+(bbR&&(bbRolle(u)||{}).konter?bbR.fastbreakTempo:0);
    const ltG=(g)=>g.LAUFTEMPO*(bbR&&bbMuede(g)?bbR.rueckwegMul:1);
    let schnellsterGegner=ltG(gegner[0]);
    for(const g of gegner)if(ltG(g)>schnellsterGegner)schnellsterGegner=ltG(g);
    let bester=kandidaten[0];
    for(const u of kandidaten)if(ltA(u)>ltA(bester))bester=u;
    const vorsprung=ltA(bester)-schnellsterGegner;
    // Kein Vorsprung, kein Ausbruch — und ausdruecklich auch KEIN rr()-Wurf: ein Team
    // ohne schnellen Mann laeuft damit exakt die rr()-Folge von vorher.
    if(vorsprung<AUSBRUCH_VORSPRUNG_MIN)return;
    const chance=Math.min(AUSBRUCH_CHANCE_MAX+(bbMuederGegner?bbR.konterAusbruchPlus:0),
      AUSBRUCH_CHANCE_BASIS+(vorsprung-AUSBRUCH_VORSPRUNG_MIN)*AUSBRUCH_CHANCE_K+(bbMuederGegner?bbR.konterAusbruchPlus:0));
    if(rr()<chance){
      fsLive.fastbreak.ausbrecher=bester;
      bester.ausbruchBis=fsT+AUSBRUCH_FENSTER;
      feed(seite,bester.n+" reißt aus — allein Richtung "+(istHockey()?"Tor":"Korb")+".");
    }
  }

