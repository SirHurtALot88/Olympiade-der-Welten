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

  // VIER AUSGAENGE STATT ZWEI. Basketball kennt nur Treffer oder Fehlwurf; im Eishockey
  // sind das vier voellig verschiedene Spielsituationen, und genau daran haengt, wie das
  // Spiel aussieht:
  //   tor         das Tor faellt, Anspiel am Mittelpunkt
  //   abpraller   der Torwart wehrt ab, der Puck liegt frei VOR dem Tor — Nachschuss
  //   fest        der Torwart haelt fest, Anspiel im Bullykreis der Zone
  //   vorbei      der Puck verfehlt das Tor und laeuft an der Bande weiter
  // Der Torwart ist damit keine zweite Trefferquote, sondern der Grund, warum sich das
  // Spiel vor dem Tor staut.
  // DREI HUERDEN NACHEINANDER, nicht eine gemischte Wahrscheinlichkeit: erst der
  // Verteidiger in der Schussbahn, dann das Tor selbst, dann der Torwart. Jede Stufe ist
  // eine eigene Spielsituation mit eigenem Ausgang — genau daran haengt, dass sich das
  // Spiel vor dem Tor staut, statt dass Schuesse durchlaufen.
  function hockeySchussAusgang(schuetze,technik,blockKandidat){
    // `pTor` faehrt seit K3 (Fable-Recherche 3.3) auf JEDEM Rueckgabewert mit — 0 fuer
    // "geblockt"/den fruehen "vorbei"-Wurf (der Schuss kam nie aufs Tor, hat also keine
    // TORWAHRSCHEINLICHKEIT im Sinne dieser Formel), sonst die unten berechnete Zahl.
    // KEIN neuer rr()-Aufruf und KEINE Verschiebung der bestehenden — die drei Wuerfe
    // (Block, Vorbei, Tor/Abpraller-vs-Fest) stehen exakt an derselben Stelle wie vorher.
    // HOCKEY-ROLLEN (28.11.): der Stoer-Kontext dieses Schusses (gesetzt in entscheideBallaktion), einmal gelesen.
    const hkK=(hkR&&hkWurfKtx)?hkWurfKtx:null; hkWurfKtx=null;
    if(hkK)hkXgvBuchen(hkK,schuetze);
    if(blockKandidat){
      const pBlock=hkK
        ?Math.max(0.05,Math.min(0.35,HK_BLOCK_BASIS+(hkAbwehrWert(blockKandidat)-50)*HK_BLOCK_K))*(hkK.linieBlock?hkR.linieBlockMul:1)
        :Math.max(0.05,Math.min(0.35,HK_BLOCK_BASIS+(blockKandidat.ABWEHR-50)*HK_BLOCK_K));
      if(hkK){
        // Erwartungs-Buchung des Blocks (kein rr()): Block-Chance und die Torchance, die er dabei verhindert.
        const twB=torwartVon(1-schuetze.side);
        const pTorB=Math.max(0.01,Math.min(0.60,technik*(twB?HK_TOR_SKALA*torSkalaMul()*torwartFaktor(twB):HK_TOR_SKALA_LEER)));
        const d=hkDef(blockKandidat); d.xblock+=pBlock; d.xgv+=pBlock*(1-HK_VORBEI)*pTorB*(twB?1:hkR.xgvLeer);
      }
      if(rr()<pBlock)return {ausgang:"geblockt",blocker:blockKandidat,torwart:null,pTor:0};
    }
    if(rr()<HK_VORBEI)return {ausgang:"vorbei",torwart:null,pTor:0};
    const tw=torwartVon(1-schuetze.side);
    // PARADE 20 -> Faktor 1,00 (kein Halt), PARADE 95 -> 0,55. Bewusst gemaessigt: der
    // Torwart soll ein spuerbarer Unterschied sein, aber nicht die einzige Zahl, die
    // ueber ein Spiel entscheidet.
    const paradeFaktor=tw?torwartFaktor(tw):1;
    if(tw)torwartSchussBelastung(tw);
    const pTor=Math.max(0.01,Math.min(0.60,
      technik*(tw?HK_TOR_SKALA*torSkalaMul():HK_TOR_SKALA_LEER)*paradeFaktor));
    // H2 (Hockey-Opus-Review Abschnitt 2.3/6, 02.10.): GSAx statt GSAA fuer die
    // Torwart-Wertung (feldspielWert, s. dort). GSAx braucht erwartete Gegentore OHNE
    // die Guete DIESES Torwarts — nimmt man `pTor` wie es ist, steckt `paradeFaktor`
    // schon im Erwartungswert und GSAx hebt sich selbst auf (die exakt gleiche Falle,
    // die MoneyPuck/Evolving-Hockey mit ihrer torwartfreien xG-Modellierung vermeiden,
    // s. Abschnitt 3.1). Deshalb hier dieselbe Formel OHNE `paradeFaktor`, akkumuliert
    // direkt auf dem Torwart — kein neuer `rr()`-Aufruf, keine Verschiebung der
    // bestehenden Wuerfe, nur ein zusaetzlicher Zaehler fuer jeden Schuss, der ihn
    // ueberhaupt erreicht (also nicht geblockt und nicht "vorbei" davor, s. Kommentar
    // oben zu `schuesse=saves+gegentore` an HK_TW_REF) — exakt derselbe Nenner wie GSAA.
    if(tw){
      const pTorNeutral=Math.max(0.01,Math.min(0.60,technik*HK_TOR_SKALA*torSkalaMul()));
      tw.xgGegen=(tw.xgGegen||0)+pTorNeutral;
      // Torwart-Regel (22.11.): die TATSAECHLICHE Torwahrscheinlichkeit (mit der Guete DIESES Torwarts) summiert --
      // das Pendant zum xg der Feldspieler (K3). Kein neuer rr()-Aufruf. Gelesen nur von feldspielWert (xgAnteil).
      HK_XG_AKT.set(tw,(HK_XG_AKT.get(tw)||0)+pTor);
    }
    if(rr()<pTor)return {ausgang:"tor",torwart:tw,pTor};
    if(!tw)return {ausgang:"vorbei",torwart:null,pTor};
    return {ausgang:(rr()<HK_ABPRALLER)?"abpraller":"fest",torwart:tw,pTor};
  }
  // ================== HOCKEY: GEZEIGT = GEBUCHT AM TOR (Auftrag x, 28.11.) ==================
  // Chris (27.11.): "im 2v2 ist der puck gerade 2x quasi ins tor geflogen optisch aber es hat nicht gezaehlt und er ist
  // daneben teleportiert". Ursache: jeder Schuss, der nicht an einem Feldspieler haengen bleibt, flog in der Anzeige
  // GERADEWEGS auf die Tormitte auf der Torlinie (`flug.nach` = {korbXVon(), H/2}) -- egal ob der Motor "tor",
  // "fest"/"abpraller" (Parade) oder "vorbei" entschieden hatte. Erst beim Aufloesen sprang der Puck dann an seinen
  // Ruheort (hinter das Tor, an die Bande, vor den Torraum). Im 2 gegen 2 gibt es keinen Torwart (bestimmeTorwaerter():
  // erst ab drei Spielern), jeder nicht verwandelte Schuss ist dort "vorbei" -- also flog JEDER Fehlschuss sichtbar ins
  // leere Tor und erschien danach daneben.
  //
  // Jetzt zielt die ANZEIGE je Ausgang: "tor" ueber die Linie zwischen den Pfosten ins Netz, "fest"/"abpraller" in den
  // Torwart (vor der Linie), "vorbei" an den Pfosten vorbei (der Weg kreuzt die Torlinie nie zwischen den Pfosten),
  // "geblockt" wie bisher zum Blocker. Danach gleitet ein neu freier Puck an seinen Ruheort statt zu springen.
  // REINE ANZEIGE: `flug.nach`, `flug.dauer`, Ruheort und rr()-Folge bleiben unveraendert; der Ziel-Ort steht in einer
  // WeakMap am Flug-Objekt (keine neuen Felder an Spieler-/Flugobjekten), der Gleitweg in Modulzustand.
  const HK_SCHUSS_BILD=new WeakMap();
  let hkPuckGleit=null;
  // Messhebel window.__arena.hockeyPuckBild("alt"|"neu"): "alt" zeigt den Schuss wie bisher (immer Tormitte, Sprung an
  // den Ruheort) -- nur fuer den Vorher-Nachweis in tests/hockey-puck-gezeigt-gebucht.test.ts.
  let hkSchussBildAn=true;
  const HK_PFOSTEN_ABSTAND=12; // so weit neben dem Pfosten kreuzt ein Fehlschuss die Torlinie (px)
  function hockeySchussAnzeigeZiel(flug){
    const hk=flug.hockey;
    const torX=korbXVon(flug.schuetze.side), rein=torX>MID?-1:1;
    let fest=HK_SCHUSS_BILD.get(flug);
    if(!fest){
      const sy=flug.von.y;
      if(hk.ausgang==="tor"){
        // Ueber die Linie, sicher zwischen den Pfosten, ein Stueck ins Netz.
        const yOff=Math.max(-(TOR_HALBHOEHE-8),Math.min(TOR_HALBHOEHE-8,(sy-H/2)*0.12));
        fest={x:torX-rein*TOR_TIEFE*0.6,y:H/2+yOff};
      } else if(hk.ausgang==="vorbei"){
        // Neben den Pfosten auf die Torlinie (Seite des Schuetzen), nie zwischen die Pfosten.
        const sSeite=Math.sign(sy-H/2)||1;
        fest={x:torX+rein*2,y:H/2+sSeite*(TOR_HALBHOEHE+HK_PFOSTEN_ABSTAND)};
      } else if(hk.ausgang==="geblockt"){
        fest={x:flug.nach.x,y:flug.nach.y};
      } else fest={dyn:true};
      HK_SCHUSS_BILD.set(flug,fest);
    }
    if(!fest.dyn)return fest;
    // Parade ("fest"/"abpraller"): in den Torwart, aber nie hinter die Torlinie.
    const tw=hk.torwart;
    const vorLinie=(x)=>rein>0?Math.max(torX+4,x):Math.min(torX-4,x);
    if(tw)return {x:vorLinie(tw.x),y:Math.max(H/2-TOR_HALBHOEHE-HK_TW_SPANNE,Math.min(H/2+TOR_HALBHOEHE+HK_TW_SPANNE,tw.y))};
    return {x:torX+rein*8,y:H/2};
  }
  // Ein Puck, der in der Anzeige IM Netz stuende (zwischen den Pfosten, hinter der Torlinie, vor der Netzrueckwand),
  // ohne dass ein Tor faellt, waere wieder "gezeigt != gebucht" -- Feldspieler koennen im Motor bis an und ueber die
  // Torlinie laufen (im 2 gegen 2 ohne Torwart bis in den Torraum). Die Anzeige schiebt ihn an den naechsten Rand des
  // Netzes: vor die Linie oder hinter die Rueckwand. Gibt eine neue Position zurueck, `pos` bleibt unberuehrt.
  function hkAusDemNetz(pos){
    for(const seite of [0,1]){
      const torX=korbXVon(seite), rein=torX>MID?-1:1;
      if(Math.abs(pos.y-H/2)>TOR_HALBHOEHE+1)continue;
      const tiefe=(torX-pos.x)*rein; // >0: hinter der Torlinie
      if(tiefe>-2&&tiefe<=TOR_TIEFE+3){
        return {x:tiefe<(TOR_TIEFE+3)/2?torX+rein*2:torX-rein*(TOR_TIEFE+4),y:pos.y};
      }
    }
    return {x:pos.x,y:pos.y};
  }
  // Gleitweg eines neu freien Pucks vom zuletzt gezeigten Ort (`vorher`) zu seinem Ruheort `f`. Dauer nach Strecke,
  // 0,12-0,35 s Spielzeit. Gibt das fsBall-Objekt zurueck.
  function hockeyPuckGleiten(f,vorher){
    if(!hkPuckGleit||hkPuckGleit.frei!==f){
      const d=vorher?Math.hypot(f.x-vorher.x,f.y-vorher.y):0;
      hkPuckGleit=(vorher&&d>3)?{frei:f,von:vorher,t0:fsT,dauer:Math.max(0.12,Math.min(0.35,d/500))}:{frei:f,von:null};
    }
    const g=hkPuckGleit;
    if(!g.von)return {sichtbar:true,x:f.x,y:f.y};
    const p=Math.max(0,Math.min(1,(fsT-g.t0)/g.dauer));
    if(p>=1){ g.von=null; return {sichtbar:true,x:f.x,y:f.y}; }
    const e=1-(1-p)*(1-p);
    return {sichtbar:true,x:g.von.x+(f.x-g.von.x)*e,y:g.von.y+(f.y-g.von.y)*e};
  }
  function loeseHockeySchuss(flug,art){
    const schuetze=flug.schuetze, hk=flug.hockey, tw=hk.torwart;
    // K3 (Fable-Recherche 3.3): jeder Schuss bucht seine Torwahrscheinlichkeit auf xg,
    // egal ob er am Ende reingeht — 0 bei "geblockt"/"vorbei" (s. hockeySchussAusgang).
    // feldspielWert liest u.xg nur im Hockey-Zweig, ausserhalb von Hockey bleibt es 0.
    schuetze.xg=(schuetze.xg||0)+(hk.pTor||0);
    // HOCKEY-ROLLEN (28.11.): ERWARTETE VORLAGE -- A1/A2 aus derselben Beruehrungskette wie beim Tor bekommen die
    // Torwahrscheinlichkeit dieses Schusses gutgeschrieben, auch wenn er nicht reingeht (feldspielWert bucht Vorlagen halb so).
    if(hkR&&hk.pTor>0){
      const kette=fsLive.beruehrungKette, i=kette.lastIndexOf(schuetze);
      if(i>0)hkDef(kette[i-1]).xa1+=hk.pTor;
      if(i>1)hkDef(kette[i-2]).xa2+=hk.pTor;
    }
    // DIE ABNAHME MUSS DIESE SCHUESSE SEHEN. Ein gehaltener, abgeprallter oder geblockter
    // Schuss war GENOMMEN und ist NICHT reingegangen — fuer jede Trefferquoten-Statistik
    // also ein Fehlwurf. Er wird aber als "block" protokolliert, und die Zaehlung in der
    // Sonde liest nur "treffer" und "fehlwurf". Der Overseer hat nachgemessen, was das
    // anrichtet: von 51 Schuessen je Spiel sah die Sonde 12,4 — alle Tore plus nur die
    // am Tor vorbei — und meldete daraufhin eine Trefferquote von 55 % je Distanzstufe.
    // Die Stufen- und Bandtabellen waren fuer Hockey damit unbrauchbar.
    //
    // `wurf:true` markiert diese Ereignisse als genommenen Wurf; die Zaehlung nimmt sie
    // dann mit auf. Basketballs Block-Ereignisse tragen die Marke nicht und bleiben
    // aussen vor, dort ist ein Block auch wirklich kein genommener Wurf desselben Typs.
    const wurfDaten={wurf:true, tier:flug.tier, zumKorbBeiWurf:flug.zumKorbBeiWurf,
      deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,
      deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,
      imFastbreakBeiWurf:flug.imFastbreakBeiWurf, gedoppeltBeiWurf:flug.gedoppeltBeiWurf};
    const torX=flug.nach.x, torY=flug.nach.y;
    // Richtung "zurueck ins Feld" vom angegriffenen Tor aus gesehen.
    const rein=torX>MID?-1:1;
    if(hk.ausgang==="tor"){
      // H1 -- (PP)/(SH)-KENNUNG IM TICKER (Bauplan Abschnitt 5, Klasse A, Prio 1): VOR jeder
      // Aenderung gelesen (die Strafzustaende, aus denen sie sich ergibt, aendern sich durch
      // ein Tor selbst nicht) -- reine Lesung von hockeyPPInfo(), kein rr()-Aufruf, keine
      // zweite Bedeutung fuer irgendeinen Zweig unten.
      const ppVorTreffer=hockeyPPInfo();
      const torKennung=ppVorTreffer&&ppVorTreffer.seite===schuetze.side?" (PP)"
        :ppVorTreffer&&ppVorTreffer.seite===1-schuetze.side?" (SH)":"";
      schuetze.punkte+=1; fsPunkte[schuetze.side]+=1; schuetze.feldwuerfeTreffer++;
      // TON (Assets 80->100, TON_KATALOG.hockey.tor): dieselbe Stelle wie das "TOR!"-
      // Schwebetext/Feed weiter unten. Reine Praesentation, kein rr()-Aufruf.
      sfx("hockey","tor");
      // VORLAGEN AUS DER BERUEHRUNGSKETTE (Impact-Verteilung-Recherche 5.4, statt des
      // reinen ASSIST_FENSTER-Zeitfensters): A1 ist der Ballbesitzer unmittelbar vor dem
      // Schuetzen in derselben ununterbrochenen Kette (s. merkeBeruehrung), A2 der davor —
      // beide nur, wenn sie nicht der Schuetze selbst sind (Dribbeln zaehlt nicht als
      // eigene Beruehrung, s. dort). `assists` bleibt die Summe fuer Boxscore/Anzeige,
      // assists1/assists2 tragen die A1/A2-Gewichtung in feldspielWert (NHL Game Score:
      // 0,7 gegen 0,55 — bei uns vorher 17 % der Tore mit ueberhaupt einer Vorlage gegen
      // real 77,8 % mit ZWEI).
      const kette=fsLive.beruehrungKette;
      const idx=kette.lastIndexOf(schuetze);
      const a1=idx>0?kette[idx-1]:null;
      const a2=idx>1?kette[idx-2]:null;
      if(a1){a1.assists++; a1.assists1++;}
      if(a2){a2.assists++; a2.assists2++;}
      if(tw)tw.gegentore++;
      feed(schuetze.side,schuetze.n+" trifft"+(a1?" nach Vorlage von "+a1.n:"")+" — TOR!"+torKennung,true,
        waehleCaption(CAPTION_TOR,schuetze.n,a1?a1.n:null),"tor");
      logZug(schuetze.side,"treffer",{spieler:schuetze,passgeber:a1,zweitpassgeber:a2,punkte:1,
        tier:flug.tier,zumKorbBeiWurf:flug.zumKorbBeiWurf,
        deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,
        imFastbreakBeiWurf:flug.imFastbreakBeiWurf,gedoppeltBeiWurf:flug.gedoppeltBeiWurf});
      schwebe({x:0,y:0,txt:"TOR!",life:1.7,crit:true,_spieler:schuetze.id,_gross:true});
      fsAktuell={spieler:schuetze,verteidiger:null,passgeber:a1,rebounder:null};
      // Anspiel am Mittelpunkt. naechsterAngriff() zuerst, weil NUR dort die
      // Drittelgrenze geprueft wird; faellt das Tor genau auf die Grenze, uebernimmt die
      // Drittelpause, und dann darf hier kein Bully mehr dazwischenfunken.
      naechsterAngriff(1-schuetze.side);
      if(!fsLive.viertelpause)bully(MID,H/2,schuetze.side);
      return;
    }
    if(hk.ausgang==="geblockt"){
      const b=hk.blocker;
      b.bloecke++; b.lunge=0.5;
      feed(b.side,b.n+" wirft sich in den Schuss — geblockt.");
      schwebe({x:0,y:0,txt:"BLOCK!",life:1.1,crit:true,_def:true,_spieler:b.id});
      logZug(b.side,"block",{verteidiger:b,spieler:schuetze,...wurfDaten});
      fsAktuell={spieler:null,verteidiger:b,passgeber:flug.passgeber,rebounder:null};
      // Der geblockte Puck springt dort weg, wo der Flug geendet hat — also am Blocker
      // (s. wirf: flugNach zeigt bei einem Block auf ihn), nicht an seiner inzwischen
      // veraenderten Position.
      const winkel=rr()*Math.PI*2, streu=20+rr()*40;
      fsLive.ball.frei=haltePuckImFeld({x:flug.nach.x+Math.cos(winkel)*streu,
        y:flug.nach.y+Math.sin(winkel)*streu, vonSeite:schuetze.side});
      return;
    }
    if(hk.ausgang==="abpraller"){
      tw.saves++;
      feed(tw.side,tw.n+" pariert — "+art.wortRebound+" vor dem Tor!");
      schwebe({x:0,y:0,txt:art.wortBlock.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:tw.id});
      logZug(tw.side,"block",{verteidiger:tw,spieler:schuetze,...wurfDaten});
      tw.lunge=0.5;
      fsAktuell={spieler:null,verteidiger:tw,passgeber:flug.passgeber,rebounder:null};
      // Der Puck liegt frei vor dem Tor ODER in der Ecke — daraus wird ueber die
      // bestehende Zweikampf-Mechanik ein echter Nachschuss-Kampf, kein Ballbesitzwechsel
      // per Dekret. Nur der SLOT-Zweig ist der bisherige, frontale Abpraller; die Mehrheit
      // geht jetzt seitlich Richtung Bande/hinter das Tor (s. HK_ABPRALLER_SLOT_*).
      const slotChance=Math.max(HK_ABPRALLER_SLOT_MIN,
        HK_ABPRALLER_SLOT_BASIS-(torwartGuete(tw)-50)*HK_ABPRALLER_SLOT_K);
      if(rr()<slotChance){
        const streu=18+rr()*34, winkel=(rr()-0.5)*2.0;
        fsLive.ball.frei=haltePuckImFeld({x:torX+rein*Math.cos(winkel)*streu,
          y:torY+Math.sin(winkel)*streu, vonSeite:schuetze.side});
      } else {
        const k=RINK(), seiteY=rr()<0.5?-1:1;
        const streuX=30+rr()*40, streuY=(k.u-k.o)*0.28+rr()*(k.u-k.o)*0.14;
        fsLive.ball.frei=haltePuckImFeld({x:torX+rein*streuX,
          y:H/2+seiteY*streuY, vonSeite:schuetze.side});
      }
      return;
    }
    if(hk.ausgang==="fest"){
      tw.saves++;
      feed(tw.side,tw.n+" pariert und hält fest — Bully.");
      schwebe({x:0,y:0,txt:art.wortBlock.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:tw.id});
      logZug(tw.side,"block",{verteidiger:tw,spieler:schuetze,...wurfDaten});
      tw.lunge=0.5;
      fsAktuell={spieler:null,verteidiger:tw,passgeber:flug.passgeber,rebounder:null};
      // Bully im Zonenkreis: dieselbe Hoehe wie der Schuetze stand, damit das Anspiel dort
      // stattfindet, wo gerade gespielt wurde, und nicht immer am selben Fleck.
      const k=RINK();
      naechsterAngriff(tw.side);
      if(!fsLive.viertelpause)
        bully(torX+rein*(k.r-k.l)*0.105, schuetze.y<H/2?H/2-(k.u-k.o)*0.28:H/2+(k.u-k.o)*0.28, schuetze.side);
      return;
    }
    // vorbei: kein Save fuer den Torwart (der Puck war nie auf dem Tor), der Puck laeuft
    // hinter dem Tor an der Bande weiter — die klassische Eishockey-Situation, aus der
    // heraus wieder aufgebaut wird. Ein Schuss neben das Tor ist KEINE Parade und wird
    // dem Torwart deshalb auch nicht gutgeschrieben — sonst laege seine Fangquote ueber
    // dem, was er wirklich gehalten hat.
    feed(schuetze.side,schuetze.n+" verfehlt das Tor — der Puck läuft an die Bande.");
    logZug(schuetze.side,"fehlwurf",{spieler:schuetze,tier:flug.tier,zumKorbBeiWurf:flug.zumKorbBeiWurf,
      deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,
      imFastbreakBeiWurf:flug.imFastbreakBeiWurf,gedoppeltBeiWurf:flug.gedoppeltBeiWurf});
    fsAktuell={spieler:null,verteidiger:tw,passgeber:flug.passgeber,rebounder:null};
    const hinterTor=torX-rein*26;
    fsLive.ball.frei=haltePuckImFeld({x:hinterTor,
      y:schuetze.y<H/2?torY-46:torY+46, vonSeite:schuetze.side});
  }

  function loeseFlugAuf(flug,art){
    if(flug.art==="pass"){
      if(flug.abgefangenVon){
        const f=flug.abgefangenVon;
        f.steals++; flug.passgeber.verluste++; f.lunge=0.4;
        feed(f.side,f.n+" fängt den Pass ab — "+art.wortAbwehr+".");
        schwebe({x:0,y:0,txt:"STEAL!",life:1.1,crit:true,_def:true,_spieler:f.id});
        if(feldspielDisc==="basketball")BB_EVT.set(logZug(f.side,"steal",{verteidiger:f,spieler:flug.passgeber}),{toArt:"abgefangen"});
        else logZug(f.side,"steal",{verteidiger:f,spieler:flug.passgeber});
        if(feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.5);
        fsAktuell={spieler:null,verteidiger:f,passgeber:flug.passgeber,rebounder:null};
        // Reihenfolge bewusst: ballUebernehmen() loescht fsLive.fastbreak bei jedem
        // Ballwechsel (Opus-Review-Fund #11) — startFastbreak muss danach kommen.
        fsLive.angriffSeit=0; ballUebernehmen(f);
        startFastbreak(f.side);
        return;
      }
      if(flug.eigenerFehler){
        flug.passgeber.verluste++;
        feed(flug.passgeber.side,flug.passgeber.n+" verliert "+(istHockey()?"den Puck":"den Ball")+" — Fehlpass.");
        if(feldspielDisc==="basketball")BB_EVT.set(logZug(flug.passgeber.side,"turnover",{spieler:flug.passgeber}),{toArt:"fehlpass"});
        else logZug(flug.passgeber.side,"turnover",{spieler:flug.passgeber});
        if(feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.4);
        // Loser Ball statt sofortigem Ballwechsel — laeuft ueber dieselbe Rebound-Kampf-
        // Logik wie ein Fehlwurf (s. stepBasketballLive), inklusive Fastbreak fuers Team,
        // das ihn aufsammelt.
        fsLive.ball.frei={x:flug.nach.x,y:flug.nach.y,vonSeite:flug.passgeber.side};
        fsAktuell={spieler:null,verteidiger:null,passgeber:flug.passgeber,rebounder:null};
        return;
      }
      flug.ziel.hatBall=true; fsLive.ball.traeger=flug.ziel;
      merkeBeruehrung(flug.ziel);
      if(laufwegeVon())lwZ(flug.ziel).ballSeit=fsT; // LAUFWEG-MODUL (Wurf-Absicht), Anzeige/Sonde
      flug.ziel.reevBall=0.2; // PLATZHALTER — kurze, feste Pause nach Ballannahme
      // GIVE-AND-GO-SCHNEIDEN (Option B, s. GIVE_AND_GO_CUT_DAUER oben): nur Basketball,
      // nur bei einem ECHTEN Zuspiel (dieser Zweig — die beiden `return`s oben fangen
      // Interception/Fehlpass vorher ab) — der Passgeber bewegt sich jetzt fuer das
      // Cut-Fenster zum Korb statt sofort in seinen Slot (s. bewegeSpielerLive) und ist
      // fuer dieselbe Dauer ein bevorzugtes Passziel (s. offensterMitspieler), exakt die
      // Give-and-Go-Belohnung aus dem Diagnose-Dokument.
      if(feldspielDisc==="basketball")flug.passgeber.cutBis=fsT+GIVE_AND_GO_CUT_DAUER;
      // Merkt sich den Passgeber fuer ASSIST_FENSTER Sekunden (s. dort und
      // entscheideBallaktion) — sonst gibt es beim normalen Pass nie einen Assist, weil
      // `wirf` den Passgeber sonst nicht kennt (Opus-Review-Fund).
      // Fensterlaenge nach dem AUFBAU des PASSGEBERS: ein Zuspiel des Spielmachers kommt
      // im Rhythmus (der Abschluss folgt unmittelbar), ein hingeworfener Ball muss erst
      // sortiert werden und ist bis zum Wurf laengst kein Assist mehr. Faktor 0,70 bei
      // AUFBAU 50 bis 1,00 bei AUFBAU 100 — das Fenster wird also nie laenger als
      // ASSIST_FENSTER, nur kuerzer, wenn der Passgeber keiner ist.
      const fensterFaktor=Math.max(0.55,Math.min(1,0.70+(flug.passgeber.AUFBAU-50)*0.0060));
      flug.ziel.frischerPassVon=flug.passgeber; flug.ziel.frischerPassBis=fsT+ASSIST_FENSTER*fensterFaktor;
      // PASSQUALITAETS-KETTE (nur Hockey, s. hockeyPassQualBonus): Geometrie am
      // Ankunftsort festhalten, nicht am Abwurfort — das ist die Position, die auch fuer
      // "quer durch den Slot" zaehlt.
      if(istHockey()){
        flug.ziel.frischerPassGeometrie=klassifiziereHockeyPassGeometrie(
          flug.ziel.side,flug.von,{x:flug.ziel.x,y:flug.ziel.y});
        flug.ziel.frischerPassAbwehr=flug.passLinienAbwehr;
      }
      flug.ziel.lunge=0.2;
      feedRoutine(flug.ziel.side,(flug.passgeber?flug.passgeber.n+" passt zu ":"")+flug.ziel.n+".");
      fsAktuell={spieler:flug.ziel,verteidiger:null,passgeber:flug.passgeber,rebounder:null};
      return;
    }
    const schuetze=flug.schuetze;
    if(flug.hockey){ loeseHockeySchuss(flug,art); return; }
    const szDef=flug.zug?art.spielzuege[flug.zug]:null;
    if(flug.treffer){
      // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): gemessen 35 von 354
      // Ticker-Zeilen big, weil bisher JEDER Korb big war -- die Liste war das
      // Spielprotokoll. `vorFuehrung` ist der Punktestand VOR diesem Korb, damit ein
      // Fuehrungswechsel exakt wie auf der Bahn (bahnFuehrenderId) erkannt werden kann.
      const vorFuehrung=Math.sign(fsPunkte[0]-fsPunkte[1]);
      schuetze.punkte+=flug.punkte; fsPunkte[schuetze.side]+=flug.punkte;
      const nachFuehrung=Math.sign(fsPunkte[0]-fsPunkte[1]);
      schuetze.feldwuerfeTreffer++;
      if(flug.passgeber)flug.passgeber.assists++;
      // B1 -- GRAVITY-ASSIST GUTSCHREIBEN: nur wenn der Feldkorb FAELLT (Auftrag, "Wenn ein
      // Feldwurf faellt"), fuer jeden am Abwurf festgehaltenen Kandidaten (s. wirf()).
      if(flug.gravityKandidaten&&flug.gravityKandidaten.length)
        for(const mann of flug.gravityKandidaten)mann.gravityAssist=(mann.gravityAssist||0)+1;
      const txt=szDef ? szDef.label+"! "+szDef.text(flug.passgeber,schuetze)+" — +"+flug.punkte+"!"
                       : schuetze.n+" trifft"+(flug.fern?" von weit draußen":flug.tier==="dunk"?" mit einem Dunk":"")+" — +"+flug.punkte+".";
      // Big nur bei: einem einstudierten Spielzug (szDef), einem Dunk, einem Dreier oder
      // einem Fuehrungswechsel -- sonst false. Ersetzt "jeder Korb ist big" (Konzept
      // Abschnitt 4.3, Nachzug 3).
      feed(schuetze.side,txt,!!szDef||flug.tier==="dunk"||!!flug.fern||nachFuehrung!==vorFuehrung,undefined,
        szDef?"spielzug":flug.tier==="dunk"?"dunk":flug.fern?"dreier":"fuehrungswechsel",
        undefined,undefined,"ereignis");
      // B2 -- "LAUF"-GRAFIK (A, Prio 2, Bauplan Abschnitt 4): Feed-Meldung GENAU EINMAL
      // beim Ueberschreiten der 8-Punkte-Schwelle des EIGENEN fortlaufenden Laufs, bzw.
      // GENAU EINMAL, wenn dieser Korb einen laufenden GEGNERISCHEN Lauf (>=8) beendet.
      // `basketballLaufRoh()` liest fsZuege[0..fsZeiger) -- VOR logZug() unten steht dieser
      // Korb dort also noch nicht drin, genau die "vorher"-Ansicht, die die Schwellen-
      // Erkennung braucht (dasselbe Vor/Nach-Muster wie vorFuehrung/nachFuehrung oben).
      const vorLauf=basketballLaufRoh();
      if(vorLauf&&vorLauf.seite===schuetze.side){
        if(vorLauf.punkte<8&&vorLauf.punkte+flug.punkte>=8)
          feed(schuetze.side,(vorLauf.punkte+flug.punkte)+":0-Lauf "+(schuetze.side===0?"Heim":"Gast")+"!",true,undefined,"lauf");
      } else if(vorLauf&&vorLauf.seite!==schuetze.side&&vorLauf.punkte>=8){
        feed(schuetze.side,"Lauf beendet — "+vorLauf.punkte+":0.",true,undefined,"laufGestoppt");
      }
      bbWurfBuchen(flug,logZug(schuetze.side,"treffer",{spieler:schuetze,passgeber:flug.passgeber,punkte:flug.punkte,zug:flug.zug,
        tier:flug.tier,zumKorbBeiWurf:flug.zumKorbBeiWurf,
        deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,imFastbreakBeiWurf:flug.imFastbreakBeiWurf,gedoppeltBeiWurf:flug.gedoppeltBeiWurf}),true);
      if(feldspielDisc==="basketball"){bkSfx("korb_treffer.mp3",0.65);bkSfx("publikum_jubel.mp3",0.35);}
      const gross=!!(szDef&&(szDef.jubel==="gross"||szDef.jubel==="riesig"));
      schwebe({x:0,y:0,txt:(szDef?szDef.label.toUpperCase()+" ":"")+"+"+flug.punkte,
        life:gross?1.7:1,crit:true,_spieler:schuetze.id,_gross:gross});
      fsAktuell={spieler:schuetze,verteidiger:null,passgeber:flug.passgeber,rebounder:null};
      // AND-ONE: der Verteidiger foult trotz Treffer — ein Zusatz-Freiwurf. blockKandidat
      // ist hier immer derselbe Decker, der sonst ueber blockChance haette blocken koennen
      // (Foul und Block schliessen sich gegenseitig aus, s. `foul`-Wuerfel in `wirf`).
      if(flug.foul&&flug.blockKandidat){
        const verteidiger=flug.blockKandidat;
        verteidiger.fouls++; tfZaehle(verteidiger.side); tfZaehler.wurfFouls++;
        logZug(verteidiger.side,"foul",{verteidiger,spieler:schuetze,undEins:true});
        // AND-ONE ist selten und sofort verstaendlich -- immer big (Konzept Abschnitt 4.3,
        // Nachzug 3).
        feed(schuetze.side,verteidiger.n+" foult "+schuetze.n+" beim Treffer — und eins!",true,undefined,"undEins");
        // Der Zusatz-Freiwurf laeuft jetzt sichtbar ab (Standphase) statt im Hintergrund;
        // der Ballwechsel danach passiert in beendeFreiwuerfe, nicht mehr hier.
        starteFreiwuerfe(schuetze,1,verteidiger,true);
        return;
      }
      // Opus-Review-Fund #10: die fruehere "Einwurf-Pause" (fsLive.einwurfBis) sperrte nur
      // entscheideBallaktion — Bewegung, Schussuhr und Steal liefen waehrenddessen
      // unveraendert weiter (Ballfuehrer dribbelte in der "Pause" weiter, Verteidigung
      // sprintete weiter, ein Steal blieb moeglich). Ersatzlos gestrichen: der Fastbreak-
      // Kontrast entsteht jetzt allein aus dem Tempo-Unterschied (s. bewegeSpielerLive),
      // nicht aus einer halb wirksamen Pause.
      naechsterAngriff(1-schuetze.side);
    } else if(flug.foul&&flug.blockKandidat){
      // SHOOTING FOUL: ersetzt Block/Fehlwurf komplett — ein Pfiff unterbricht den
      // Rebound-Kampf, es gibt Freiwuerfe statt eines freien Balls. 2 fuer einen gefoulten
      // Zweier (dunk/nah/mit), 3 fuer einen gefoulten Dreier — die vom Wurftyp geforderte
      // Teilmenge (kein 1-und-1/Bonus-Regelwerk, s. Bericht: bewusst nicht gebaut).
      const verteidiger=flug.blockKandidat;
      verteidiger.fouls++; tfZaehle(verteidiger.side); tfZaehler.wurfFouls++;
      const anzahl=flug.tier==="fern"?3:2;
      logZug(verteidiger.side,"foul",{verteidiger,spieler:schuetze,anzahl});
      feed(schuetze.side,verteidiger.n+" foult "+schuetze.n+" beim Wurf — "+anzahl+" Freiwürfe.");
      if(feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.5);
      // Standphase statt Sofort-Abrechnung: Aufstellung, Pfiff, je Wurf ein Ballflug —
      // Anzahl, Formel und der Ballwechsel danach bleiben unveraendert (beendeFreiwuerfe).
      starteFreiwuerfe(schuetze,anzahl,verteidiger,false);
    } else {
      const vor=szDef?szDef.label+"-Versuch: ":"";
      // Ein bedraengter Fehlwurf zaehlt anteilig als Block statt als bloßer Fehlwurf —
      // PLATZHALTER-Anteil, s. Konzeptdoc. Opus-Review-2-Fund (Nachzieher): der Anteil war
      // ein fixer Wuerfel (rr()<0.4) — ABWEHR (Matrixgewicht in keiner Disziplin klein)
      // hatte auf den Block selbst nie Einfluss, nur auf die Chance, ueberhaupt als
      // `blockKandidat` in Frage zu kommen. Jetzt skaliert mit der ABWEHR des Deckers,
      // um den Mittelwert (ABWEHR ~50 -> 0,40) herum.
      // BASKETBALL-REGEL "DEFENSE" (B3): der Ringschuetze (Rim Pressure) blockt am Korb haeufiger.
      const bbRingPlus=(bbR&&flug.blockKandidat&&(flug.tier==="dunk"||flug.tier==="nah")
        &&(bbRolle(flug.blockKandidat)||{}).ring)?bbR.ringBlockPlus:0;
      const blockChance=flug.blockKandidat?Math.min(0.65+bbRingPlus,Math.max(0.15,0.10+flug.blockKandidat.ABWEHR*0.0060+bbRingPlus)):0;
      if(bbR&&flug.blockKandidat)bbDef(flug.blockKandidat).xblock+=blockChance;  // Erwartungs-Buchung (B2), kein rr()
      if(flug.blockKandidat&&rr()<blockChance){
        flug.blockKandidat.bloecke++;
        feed(flug.blockKandidat.side,vor+flug.blockKandidat.n+" blockt "+schuetze.n+" — "+art.wortBlock+".");
        schwebe({x:0,y:0,txt:art.wortBlock.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:flug.blockKandidat.id});
        bkFxPush({art:"block",x:(schuetze.x+flug.blockKandidat.x)/2,y:Math.min(schuetze.y,flug.blockKandidat.y)-30}); // EFFEKT-MODUL
        bbWurfBuchen(flug,logZug(flug.blockKandidat.side,"block",{verteidiger:flug.blockKandidat,spieler:schuetze}),false);
        if(feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.5);
      } else {
        feed(schuetze.side,vor+schuetze.n+" verfehlt"+(flug.fern?" von weit draußen":flug.tier==="dunk"?" den Dunk":"")+".");
        bbWurfBuchen(flug,logZug(schuetze.side,"fehlwurf",{spieler:schuetze,tier:flug.tier,zumKorbBeiWurf:flug.zumKorbBeiWurf,
          deckerAbstandBeiWurf:flug.deckerAbstandBeiWurf,deckerLauftempoBeiWurf:flug.deckerLauftempoBeiWurf,imFastbreakBeiWurf:flug.imFastbreakBeiWurf,gedoppeltBeiWurf:flug.gedoppeltBeiWurf}),false);
        // STUFE 0 (28.11., reine Anzeige): ein Fehlwurf unter enger Deckung zeigt den Stoerer -- "GESTÖRT!" wie "BLOCK!".
        if(feldspielDisc==="basketball"&&flug.blockKandidat&&!stumm){
          schwebe({x:0,y:0,txt:"GESTÖRT!",life:1.0,crit:true,_def:true,_spieler:flug.blockKandidat.id});
          feedRoutine(flug.blockKandidat.side,flug.blockKandidat.n+" zwingt "+schuetze.n+" zum Fehlwurf.");
        }
        if(feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.4);
      }
      fsAktuell={spieler:null,verteidiger:flug.blockKandidat,passgeber:flug.passgeber,rebounder:null};
      // REBOUND-STREUUNG: vorher landete jeder Fehlwurf exakt auf dem Ringpunkt — jeder
      // Rebound-Kampf am selben Fleck, kein kurzer/langer Abpraller. Fernwuerfe prallen
      // weiter ab (auch physikalisch plausibel). Zwei rr()-Wuerfe, deterministisch.
      const scatterR=10+rr()*(flug.fern?70:flug.tier==="dunk"?15:40); // PLATZHALTER
      const winkel=rr()*Math.PI*2;
      // Abpraller im Feldmassstab (SPACING-MODUL; ohne `feld`-Block identisch) — und nie
      // hinter die Grundlinie: der Ring haengt nur 0,5 m davor (BK_KORB_X_ANTEIL).
      const vR=feldVersatz(Math.cos(winkel)*scatterR,Math.sin(winkel)*scatterR);
      let reboundX=flug.nach.x+vR.x;
      if(feldSkala())reboundX=Math.max(W*0.06+10,Math.min(W*0.94-10,reboundX));
      fsLive.ball.frei={x:reboundX,
        y:flug.nach.y+vR.y,vonSeite:schuetze.side};
    }
  }

  // Positionsintegration: jeder Spieler laeuft jeden Tick Richtung eines live
  // berechneten Laufziels. FABLES DYNAMIK-RUNDE ersetzt hier den alten Exponential-Lerp
  // (Geschwindigkeit ~ Restdistanz — wer weit weg war, "zoomte", wer nah dran war, kroch,
  // nie eine echte Maximalgeschwindigkeit, und kein Attribut beeinflusste je die Bewegung
  // selbst — Chris' "die teleportieren sich ja quasi") durch geschwindigkeitsbegrenztes
  // Laufen mit `LAUFTEMPO` als Basis. `fsLive.amBall` statt `fsLive.ball.traeger?.side`
  // bleibt (Opus-Review-Fund, s. History): der Ball ist waehrend Flug/freiem Liegen
  // `traeger:null`, die Seiten bleiben trotzdem Angreifer/Verteidiger.
  function bewegeSpielerLive(dt){
    const ballSeite=fsLive.amBall;
    const fastbreak=fsLive.fastbreak;
    const imFastbreak=!!(fastbreak&&fsT<fastbreak.bis);
    // SEPARATION (Fable-Spacing-Fix, 25.08., Musterformel nach CMUnited/SPAR- bzw.
    // FC-Portugal/SBSP-Aufstellungslogik und Reynolds' Boids): das Zielsystem oben ist
    // schon "homePos(rolle) [+ wBall-Zug Richtung Ball, s. `mindest`-Abstossung im
    // Angriff-ohne-Ball-Zweig]" — der dritte, bisher fehlende Term ist eine generische
    // Abstossung von JEDEM anderen Spieler in der Naehe (Mitspieler UND Gegner), egal
    // welcher Zweig sein Ziel gesetzt hat. Genau das fehlte: Verteidiger setzen sich per
    // Konstruktion (s. `u.deckt`-Zweig unten) auf ihren Mann, SLOTS allein aendert daran
    // nichts, weil die Verteidigung jede Zielverschiebung des Angreifers 1:1 mitmacht.
    // Ausdruecklich NICHT abgestossen wird das eine Paar, dessen Abstand die Spiellogik
    // tatsaechlich LIEST (`dist(decker,traeger)` fuer BEDRAENGT_RADIUS/STEAL_REICHWEITE,
    // s. entscheideBallaktion/versucheSteal) — sonst aendert eine reine Render-Zielkorrektur
    // ploetzlich Wurf-/Steal-Wahrscheinlichkeiten. Wirkt auf ALLE 12 Positionsziele gleich,
    // ob Slot, Manndeckung, Screen, Fastbreak oder Ruheformation — Uebertragbar auf
    // Football/Hockey/Tennis (dieselbe 6-gegen-6-Struktur) und auf TDM (dort Attraktor der
    // naechste Gegner/das Ziel statt des Balls) durch denselben Term; hier bewusst nur fuer
    // Basketball verdrahtet.
    const ALLE_SPIELER=[...FSTEAM[0],...FSTEAM[1]];
    // WER IM FASTBREAK MITSPRINTET. Hier stand bisher `team.indexOf(u)<2` — die zwei
    // ERSTEN im Team-Array, also die Aufstellungsreihenfolge, im Kommentar selbst als
    // PLATZHALTER markiert. Chris' Punkt ("agile Spieler sollten nutzen koennen, dass sie
    // schneller sind") faellt genau in diese Luecke: es waren nie die Schnellen, die
    // mitsprinteten. Jetzt die zwei mit dem hoechsten LAUFTEMPO (speed/stamina/dexterity,
    // s. Rezept) je Seite — einmal je Tick sortiert, kein rr(), keine neue Zufallsquelle.
    // Die zwei Schnellsten je Seite — ohne den Torwart. Sonst nimmt er einem Feldspieler
    // den Sprintbonus weg, ohne ihn je zu brauchen: er verlaesst seinen Torraum nicht.
    const SPRINTER=FSTEAM.map(t=>[...t].filter(u=>!stehtImTor(u)&&aufDemEis(u)).sort((a,b)=>b.LAUFTEMPO-a.LAUFTEMPO).slice(0,2));
    const SEP_RADIUS=60, SEP_STAERKE=0.5; // PLATZHALTER, durchgemessen (messe-arena-einfluss)
    // SPACING-MODUL (17.11.): wer einem freien Ball nachlaeuft. null = Disziplin ohne
    // `spacing`-Block -> alte Regel (jeder binnen LAUF_ZUM_BALL_RADIUS bzw. Hockeys eigene).
    const JAEGER=(!istHockey()&&fsLive.ball&&fsLive.ball.frei)?spacingJaeger(fsLive.ball.frei):null;
    const FELD_SKALA=feldSkala();
    // STANDPHASE (30.08., Anti-Stacking-Runde): frueher war die Separation waehrend des
    // Freiwurfs KOMPLETT aus (`if(!stehtStill)` weiter unten) — mit der Begruendung, ein
    // Radius von 60 wuerde die Zonen-Gassen (Abstand 30px) auseinandertreiben. Richtig
    // war die Diagnose, falsch die Konsequenz: gemessen (window.__arena.diagAbstaende,
    // 5 Saaten x 120s) fielen die Figuren waehrend der Phase bis auf 1,2px zusammen —
    // nicht auf den Zonenplaetzen, sondern auf dem WEG dorthin, wo sich zwoelf Laufwege
    // durch eine Zone kreuzen. Jetzt laeuft die Separation auch in der Standphase, aber
    // mit einem Radius UNTERHALB des Gassenabstands (der gleichzeitig auf 37,6px
    // aufgemacht wurde, s. freiwurfAufstellung): die fertige Formation liegt damit
    // ausserhalb der Abstossung und bleibt Pixel fuer Pixel die geplante, waehrend sich
    // die Laufwege dorthin trotzdem entzerren. Pp-neutral per Konstruktion — waehrend der
    // Standphase ist die freie Simulation ohnehin ausgesetzt (kein entscheideBallaktion,
    // kein Steal, keine Deckung), es liest also niemand diese Abstaende.
    const SEP_RADIUS_STAND=30, SEP_STAERKE_STAND=0.45; // PLATZHALTER
    const LW=laufwegeVon(); // LAUFWEG-MODUL (null = alte Laufwege, Hockey/Football)
    for(const team of FSTEAM)for(const u of team){
      // Opus-Review-2-Fund (Volumen-Hebel, Pp-neutral): das Spiel produzierte nur ~6,7
      // Wuerfe/Spiel — zu wenig, damit sich Spezialisierung ueberhaupt zeigen kann, egal
      // wie gut die Formeln sind. Dribbel-Abzug 0,55->0,85 (der Fastbreak-Bonus unten wird
      // dadurch redundant, aber harmlos) hebt das auf ~11/Spiel, ohne die Pp-Abweichung zu
      // veraendern (durchgemessen).
      let zx=u.x, zy=u.y, tempoMul=1, dribbelFaktor=0.85;
      // Wird unten im Hilfe-Zweig gesetzt: dieser Spieler laeuft GERADE als Doppel-Helfer
      // auf den vom Nutzer markierten Ballfuehrer zu (s. FOKUS_*). Braucht die Separation
      // weiter unten, deshalb steht das Flag hier oben und nicht im Zweig selbst.
      let fokusHelfer=false;
      const korbX=korbXVon(u.side), eigenerKorbX=korbXVon(1-u.side);
      // "snap" (Football) ist dieselbe Standphase-Idee wie "freiwurf" (Basketball) —
      // s. Kommentar bei fsLive.phase in initFeldspielLive ("eine Phase, eine
      // Aufstellungsfunktion, ein Schritt-Handler"). NUR NOCH die "formation"-Teilphase
      // (0,9s Standbild direkt vor dem Snap) haelt alle zwoelf Spieler hart fest — das
      // verhindert weiterhin den Klumpen-Bug (football-live-migration.md Abschnitt 7),
      // ohne den JEDE Bewegung fuer die gesamte Zug-Dauer mitzunehmen (Chris' Fund,
      // 06.09., s. fkZugPosition-Kommentar oben: "keiner bewegt sich, keiner versucht zu
      // tackeln"). Waehrend "zug"/"nach" liefert fkZugPosition ein echtes, sich
      // bewegendes Ziel fuer Ballfuehrer/Receiver/Verteidiger/Blocker-Paare; alle
      // uebrigen Zweige darunter bleiben Zeichen fuer Zeichen unveraendert. Wirkungslos
      // fuer Basketball/Hockey/Tennis, die "snap"/`fsLive.football` nie setzen.
      const stehtStill=fsLive.phase==="freiwurf"||fsLive.phase==="snap";
      if(stehtStill){
        const snap=fsLive.phase==="snap"?fsLive.snap:null;
        const p=snap?snap.plaetze[u.id]:fsLive.freiwurf.plaetze[u.id];
        if(p){ zx=p.x; zy=p.y; }
        if(snap&&fsLive.football&&(snap.stufe==="zug"||snap.stufe==="nach")){
          const dauer=FK_ZUG_DAUER[snap.spielTyp]||1.0;
          const phase=snap.stufe==="nach"?1:Math.min(1,snap.t/dauer);
          const ziel=fkZugPosition(u,snap,phase);
          if(ziel){ zx=ziel.x; zy=ziel.y; }
        }
      } else if(u.hatBall){
        // WUNSCHDISTANZ statt "immer zum Korb" (Archetypen-Runde). Bisher stand hier
        // `zx=korbX` fuer JEDEN Ballfuehrer: wer den Ball hatte, zog los Richtung Ring,
        // egal ob er von dort ueberhaupt trifft. Das war der Grund, warum ein reiner
        // Distanzschuetze im Boxscore keiner war — gemessen ueber 240 Spiele nahm ein Build
        // mit SCHUSS_FERN 93 gegen SCHUSS_NAH 57 trotzdem 1,70 Zweier gegen 0,63 Dreier,
        // weil ihn die Bewegung jedes Mal unter den Korb trug, bevor er ueberhaupt zum Wurf
        // kam. Die Aufstellung (zuordneSlots) konnte das nicht heilen: sie gilt nur, solange
        // man den Ball NICHT hat.
        //
        // Jetzt bestimmt das Wurfprofil, wie weit er faehrt: `profil` ist der Vorsprung des
        // Fernwurfs vor dem Nahwurf. Ab +14 will er hinter die Dreierlinie (DREIER_RADIUS
        // plus 18px Sicherheitsabstand, damit die Klassifizierung im Wurfmoment nicht auf
        // "mit" kippt), ab -12 zieht er ganz durch bis unter den Ring, dazwischen linear —
        // der ausgeglichene Schuetze landet im Mitteldistanzbereich. Das ist keine neue
        // Wahrscheinlichkeit, nur ein anderes LAUFZIEL; Trefferchance, Bedraengnis und
        // Wurfauswahl rechnen unveraendert weiter.
        const profil=u.SCHUSS_FERN-u.SCHUSS_NAH;
        const anteil=Math.max(0,Math.min(1,(profil+12)/26));
        let wunsch=(istHockey()?HK_WUNSCH_MAX:DREIER_RADIUS+18)*anteil;
        // HOCKEY-ROLLEN (28.11.): die Defensive traegt die Scheibe nur bis an die blaue Linie (mit Torwart) bzw. bis zur
        // Mitte (2 gegen 2, das eigene Tor ist leer) und sucht dort den Pass oder den Schuss von aussen.
        if(hkR&&hkR.dBewegung!==false&&istHockey()&&hkIstD(u))wunsch=Math.max(wunsch,(torwartVon(u.side)?hkDJeWert(u,"dPointRadius"):hkR.dPoint2)||0);
        const zumFeldB=u.side===0?-1:1;
        // X-Komponente so, dass der Abstand zum Korb genau `wunsch` betraegt (dieselbe
        // Rechnung wie bei den Slot-Zielen unten); passt sie nicht mehr in die Y-Ablage,
        // wird direkt der Korb angelaufen. Gerechnet in Logik-px, dann ueber feldVersatz
        // ins echte Feld gelegt (SPACING-MODUL; ohne `feld`-Block identisch).
        const yAbl=u.id%2?40:-40;
        const vB=feldVersatz(zumFeldB*Math.sqrt(Math.max(0,wunsch*wunsch-yAbl*yAbl)),yAbl);
        zx=korbX+vB.x; zy=H/2+vB.y;
        // Opus-Review-Fund #2: der Fastbreak-Ballfuehrer bekam NIE einen `tempoMul` (nur
        // die off-ball-Sprinter und die zuruecksprintende Verteidigung) — dazu noch der
        // 0,55×-Dribbel-Abzug obendrauf. Ergebnis: der Ballfuehrer war der LANGSAMSTE auf
        // dem Feld (115px/s), die Verteidigung (262px/s, 1,25×) immer zuerst am eigenen
        // Korb und stand geschlossen in der Zone — der Fastbreak war invertiert. Jetzt
        // bekommt der Ballfuehrer denselben 1,3×-Bonus wie seine Mitsprinter, und der
        // Dribbel-Abzug ist im Fastbreak leichter (0,85× statt 0,55×) — er bleibt langsamer
        // als seine freilaufenden Mitspieler, aber schneller als die zurueckweichende
        // Verteidigung (deren Bonus gleichzeitig von 1,25× auf 1,0× sinkt, s. unten).
        if(imFastbreak&&fastbreak.seite===u.side){ tempoMul=1.3; dribbelFaktor=0.85; }
        // AUSBRUCH MIT BALL (Chris: "um den Dunk zu machen"). Der Ausbrecher hat den Pass
        // bekommen — jetzt gilt fuer die Dauer seines Fensters KEINE Wunschdistanz: er
        // zieht bis unter den Ring durch, wo klassifiziereWurfdistanz "dunk" liest und
        // GEO_BONUS.dunk (unveraendert) den Abschluss traegt. Das ist bewusst dieselbe
        // Bauform wie die Wunschdistanz darueber — ein anderes LAUFZIEL, keine neue
        // Wahrscheinlichkeit. Steht NACH dem Fastbreak-Zweig, damit es ihn ueberschreibt,
        // und gilt auch dann noch, wenn das 3s-Fastbreak-Fenster mit dem Ballwechsel
        // schon geloescht wurde (ballUebernehmen) — sein eigenes Fenster laeuft weiter.
        if(fsT<(u.ausbruchBis||0)){
          zx=korbX; zy=H/2;
          tempoMul=Math.max(tempoMul,AUSBRUCH_TEMPO_MUL); dribbelFaktor=0.85;
        } else if(LW&&!(imFastbreak&&fastbreak.seite===u.side)){
          const r=lwBallfuehrer(u,zx,zy,korbX,LW); zx=r.x; zy=r.y; tempoMul*=r.tempo;
        }
        if(LW&&(fsT<(u.ausbruchBis||0)||(imFastbreak&&fastbreak.seite===u.side))){
          // Ausbruch/Fast-Break: keine Halbfeld-Absicht (nur Anzeige/Sonde, keine Formel liest es).
          const z=lwZ(u); if(z.art==="postup"||z.art==="pnr"){ z.art=null; z.postSeit=null; }
        }
      } else if(fsLive.ball.frei&&(istHockey()
                 ? naechsteZumFreienPuck(u.side,HK_AUF_PUCK).includes(u)
                 : JAEGER?JAEGER.has(u):dist(u,fsLive.ball.frei)<LAUF_ZUM_BALL_RADIUS)){
        zx=fsLive.ball.frei.x; zy=fsLive.ball.frei.y;
      } else if(u.screent&&fsT<u.screent.bis){
        // SCREEN/PICK: der Screener laeuft zum Blockpunkt zwischen dem Ballfuehrer, fuer
        // den er blockt, und dessen Decker — Fables Fund: "zwei Spieler tun sichtbar
        // etwas zusammen" fehlte komplett.
        const bf=u.screent.fuer, bfDecker=FSTEAM[1-bf.side].find(v=>v.deckt===bf);
        zx=bfDecker?(bf.x+bfDecker.x)/2:bf.x; zy=bfDecker?(bf.y+bfDecker.y)/2:bf.y;
      } else if(u.rollBis>fsT){
        // GEROLLT: das Screen-Fenster ist vorbei, jetzt schneidet derselbe Spieler zum
        // Korb (Roll) statt in seinen Slot zurueckzulaufen — Zielscheibe fuer den Pass,
        // der Alley-Oop eingeschlossen (Passgewicht dafuer in offensterMitspieler/
        // gewichtetesLosNach fuer den Spielzug-Kandidaten).
        zx=korbX; zy=H/2;
        if(LW){
          // LAUFWEG-MODUL: Pick-and-ROLL fuer Innenspieler, Pick-and-POP fuer Werfer (Profil
          // FERN-NAH >= popProfil): der Werfer laeuft nach dem Block an die Dreierlinie.
          const z=lwZ(u), pop=(u.SCHUSS_FERN-u.SCHUSS_NAH)>=LW.pickRoll.popProfil;
          if(z.rollZaehlt!==u.rollBis){ z.rollZaehlt=u.rollBis; lwZaehle(pop?"pickPops":"pickRolls"); }
          if(pop&&LW.pickRoll){ const q=(Math.sign(u.y-H/2)||1)*LW.pickRoll.popQuer;
            const pp=lwKorbPunkt(korbX,u.side,Math.sqrt(Math.max(0,LW.pickRoll.popRadius*LW.pickRoll.popRadius-q*q)),q); zx=pp.x; zy=pp.y; }
          tempoMul=LW.tempo.cutSprint||1;
        }
      } else if(u.cutBis>fsT){
        // GIVE-AND-GO-SCHNEIDEN (Option B, s. GIVE_AND_GO_CUT_DAUER oben): derselbe
        // Zielpunkt wie beim Roll zwei Zeilen drueber — bewusst, der "offene Raum" nach
        // einem abgegebenen Pass IST der Korbraum, in dem die eigene Deckung gerade nicht
        // mehr steht, weil sie den Ball sucht. Kein neues Zielfindungsverfahren, exakt
        // dieselbe Formel, nur ueber ein anderes Ereignis (abgeschlossenes Zuspiel statt
        // abgeschlossener Screen) ausgeloest.
        zx=korbX; zy=H/2;
        if(LW){ const z=lwZ(u); if(z.cutZaehlt!==u.cutBis){ z.cutZaehlt=u.cutBis; lwZaehle("giveAndGo"); } tempoMul=LW.tempo.cutSprint||1; }
      } else if(ballSeite===u.side){
        // Angriff ohne Ball: rollenbasierte Slots (zuordneSlots) statt einer fixen
        // Team-Index-Formation, PLUS Ausweichdruck vom Ballfuehrer PLUS gelegentliches
        // Freilaufen, wenn der eigene Decker zu eng klebt — sonst ist Offense ohne Ball
        // ein Standbild (Fables Fund).
        const slot=FORMATION()[u.slotIdx??0]||FORMATION()[0];
        const zumFeld=u.side===0?-1:1;
        // Opus-Review-Fund #7: `radius` als reiner X-Versatz benutzt, tatsaechlicher
        // Korbabstand war hypot(radius*94,seitlich*90) — bei den alten Werten 171-246px,
        // ausserhalb von DREIER_RADIUS(145). `radius` ist jetzt der ECHTE Zielabstand
        // (s. Definition oben); die X-Komponente wird so berechnet, dass hypot(x,y) genau
        // diesen Wert trifft.
        const yOff=slot.seitlich*90;
        const vS=feldVersatz(zumFeld*Math.sqrt(Math.max(0,slot.radius*slot.radius-yOff*yOff)),yOff);
        let bx=korbX+vS.x, by=H/2+vS.y;
        const traeger=fsLive.ball.traeger;
        if(traeger&&traeger!==u&&FELD_SKALA){
          // Dieselbe Fahrspur-Regel wie unten, im Feldmassstab (Logik-px).
          const dx0=(bx-traeger.x)/FELD_SKALA.x, dy0=(by-traeger.y)/FELD_SKALA.y, d0=Math.hypot(dx0,dy0)||1, mindest=110;
          if(d0<mindest){ bx+=dx0/d0*(mindest-d0)*FELD_SKALA.x; by+=dy0/d0*(mindest-d0)*FELD_SKALA.y; }
        } else if(traeger&&traeger!==u){
          // Fable-Fund: 80 gab dem Ballfuehrer (fuer den `hatBall` immer Kurs auf den
          // eigenen Korb setzt, s. oben) kaum Vorfahrt vor den eigenen Mitspielern — beim
          // Antritt zum Korb liefen die Slot-Ziele fast unveraendert mit, statt Platz zu
          // machen. 110 (PLATZHALTER, wie zuvor) schafft sichtbar mehr Fahrspur, ohne
          // etwas an Wurf-/Pass-/Steal-Wahrscheinlichkeiten zu aendern — die haengen an
          // deckerAbstand (zuordneDeckung, unveraendert), nicht an diesem Abstossradius.
          const dx0=bx-traeger.x, dy0=by-traeger.y, d0=Math.hypot(dx0,dy0)||1, mindest=110; // PLATZHALTER
          if(d0<mindest){ bx+=dx0/d0*(mindest-d0); by+=dy0/d0*(mindest-d0); }
        }
        const meinDecker=FSTEAM[1-u.side].find(v=>v.deckt===u);
        u.slotSeit=(u.slotSeit||0)+dt;
        // Opus-Review-Fund #8: der Slot-Tausch war ein reiner Zufallssprung ohne
        // Belegungspruefung — feuerte 29,4×/Spiel, zerwuerfelte die ZWEITCHANCE-basierte
        // Vergabe aus zuordneSlots binnen Sekunden und konnte mehrere Spieler auf denselben
        // Slot setzen, waehrend das Laufziel diskontinuierlich sprang. Jetzt: seltener
        // (2,4s statt 1,2s), und nur auf einen Slot, den kein Mitspieler gerade haelt.
        if(meinDecker&&dist(u,meinDecker)<25&&u.slotSeit>2.4){ // PLATZHALTER
          const belegt=new Set(team.filter(t=>t!==u).map(t=>t.slotIdx));
          const frei=[...SLOTS.keys()].filter(i=>i!==u.slotIdx&&!belegt.has(i));
          if(frei.length){ u.slotIdx=frei[Math.floor(rr()*frei.length)]; }
          u.slotSeit=0;
        }
        // SPACING-MODUL: Rucklauf beim freien Ball (wer nicht jagt, sichert ab) und
        // Mindestabstand zu den Mitspielern. Ohne `spacing`-Block unveraendert.
        if(JAEGER&&!JAEGER.has(u))bx=spacingRuecklauf(bx);
        if(spacingVon()){ const m=spacingMitspielerZiel(u,bx,by); bx=m.x; by=m.y; }
        zx=bx; zy=by;
        if(LW){
          // LAUFWEG-MODUL: Crash beim eigenen Wurf, sonst Center am Block / Backdoor / Joggen.
          const c=lwCrash(u,korbX,LW);
          if(c){ zx=c.x; zy=c.y; tempoMul=LW.tempo.cutSprint||1; }
          else if(!(imFastbreak&&fastbreak.seite===u.side)){
            const r=lwAngreifer(u,zx,zy,korbX,LW); if(r){ zx=r.x; zy=r.y; tempoMul=r.tempo; }
          }
        }
        if(imFastbreak&&fastbreak.seite===u.side){
          if(fastbreak.ausbrecher===u&&fsT<(u.ausbruchBis||0)){
            // AUSBRUCH OHNE BALL: er laeuft nicht in seinen Slot, sondern DURCH — an den
            // gegnerischen Korb, mit einer kleinen Y-Ablage, damit er nicht exakt auf dem
            // Ring parkt und die Separation ihn dort wieder wegdrueckt. Genau das war der
            // fehlende Teil ("schneller zum anderen Korb kommen"): das Fastbreak-Fenster
            // gab bisher nur Tempo, aber niemandem ein anderes ZIEL — alle liefen ihre
            // Halbfeld-Slots an, nur schneller.
            zx=korbX; zy=H/2+feldVersatz(0,u.id%2?26:-26).y;
            tempoMul=AUSBRUCH_TEMPO_MUL;
          } else if(SPRINTER[u.side].indexOf(u)>=0){
            tempoMul=1.3; // die zwei Schnellsten sprinten mit, s. SPRINTER oben
            if(LW){ const l=lwFastbreakLane(u,korbX,LW,true); if(l){ zx=l.x; zy=l.y; } } // Aussenbahnen fuellen
          }
        }
      } else if(u.deckt){
        if(imFastbreak&&fastbreak.seite!==u.side){
          // FASTBREAK-VERTEIDIGUNG: erst zurueck zum eigenen Korb sprinten, Manndeckung
          // wird waehrenddessen in zuordneDeckung ausgesetzt (echte Ueberzahl-Situation
          // aus dem, was schon da ist, statt eines weiteren Sonderfalls). Opus-Review-Fund
          // #2: 1,25× machte die Verteidigung schneller als selbst die mitsprintenden
          // Angreifer — sie parkte geschlossen im Zielbereich, bevor der Ball ankam.
          // Jetzt kein Bonus mehr: sie ist normal schnell, der Ballfuehrer (1,3×/0,85×
          // Dribbelabzug, s. oben) ist im Fastbreak schneller als sie.
          zx=eigenerKorbX; zy=H/2+feldVersatz(0,u.id%2?40:-40).y;
          // BASKETBALL-REGEL "DEFENSE" (B5): wer ausser Puste ist, kommt langsamer zurueck -- der Konter wird leichter.
          if(bbR&&bbMuede(u))tempoMul=bbR.rueckwegMul;
        } else {
          // DOPPELN/HELP-DEFENSE (Bedraengnis-Bugfix-Runde, s. Bericht): vorher gab es
          // ausschliesslich strikte 1:1-Manndeckung — kein Code liess je zwei Verteidiger
          // auf denselben Angreifer zulaufen. Ein NICHT zustaendiger Verteidiger (nicht der
          // eigene Decker des Ballfuehrers) kann jetzt kurz seinen Mann stehen lassen und
          // zum Ballfuehrer rueckt — aber nur als HILFE, wenn dessen Erstverteidiger ihn
          // bereits selbst bedraengt (sonst waere jeder x-beliebige Vorbeilauf ein
          // "Doppel"). Realer Tradeoff bewusst OHNE Eingriff in zuordneDeckung: `deckt`
          // bleibt unveraendert, der eigene Mann des Helfers wird schlicht nicht mehr
          // angelaufen — sein deckerAbstand steigt dadurch ganz natuerlich ueber dieselbe
          // dist()-Messung, die entscheideBallaktion ohnehin schon liest.
          const traeger=fsLive.ball.traeger;
          // FOKUS-DOPPELN, s. FOKUS_*-Konstanten oben: `u`s eigene Seite hat GENAU DIESEN
          // Ballfuehrer als Doppel-Ziel — manuell markiert (nur Seite 0, s. fokusUmschalten)
          // oder automatisch vorgegeben (effektiverFokus/berechneFokusAuto, 06.09.-Anschluss:
          // s. der Kommentar dort). Dann — und nur dann — weiten sich die drei Tore der
          // Hilfe-Entscheidung. Ist kein Fokus wirksam (oder hat gerade ein anderer den
          // Ball), sind alle Faktoren 1 und der Block ist zeichenweise das Verhalten von
          // vorher, inklusive identischer rr()-Reihenfolge.
          const zielFuerSeite=effektiverFokus(u.side);
          const fokus=!!(traeger&&zielFuerSeite!=null&&traeger.id===zielFuerSeite);
          // BASKETBALL-REGEL "DEFENSE" (B3): die Help Defense ist freier Verteidiger -- sie loest sich frueher vom
          // eigenen Mann (groesserer Hilfe-Radius, hilft schon bei loserer Deckung des Erstverteidigers), doppelt nach
          // ihrer Antizipation (Awareness/Spirit/Intelligenz, Primaerweg) und bleibt etwas laenger am Ball. Preis: ihr
          // Mann ist in dieser Zeit frei (Kick-out). Ohne Regel ist `hilfeRolle` false und alles wie vorher.
          const bbHilfeR=bbRolle(u), hilfeRolle=!!(bbHilfeR&&bbHilfeR.hilfe);
          if(traeger&&traeger.side!==u.side&&u.deckt!==traeger&&fsT>=(u.hilfeCd||0)){
            const primaerDecker=FSTEAM[1-traeger.side].find(v=>v.deckt===traeger);
            if(primaerDecker&&primaerDecker!==u
               &&dist(primaerDecker,traeger)<BEDRAENGT_RADIUS*(fokus?FOKUS_BEDRAENGT_MUL:1)*(hilfeRolle?bbR.hilfeLoesenMul:1)
               &&feldLogikDist(u,traeger)<HILFE_RADIUS*(fokus?FOKUS_RADIUS_MUL:1)*(hilfeRolle?bbR.hilfeRadiusMul:1)){
              // Chance haengt an der eigenen ABWEHR (koordinierte Hilfe ist Verteidiger-
              // Skill, kein reiner Zufall) — PLATZHALTER-Koeffizienten, s. Bericht fuer die
              // gemessene Doppel-Rate. Der Fokus hebt die Chance UND die Kappe an, macht
              // sie aber nie zur Gewissheit: auch ein markierter Spieler wird nicht bei
              // jeder Gelegenheit gedoppelt, sonst waere es eine Sperre statt eines Bias.
              const hilfeChance=fokus
                ? Math.min(0.95,Math.max(0.05,(u.ABWEHR-30)*0.008)*FOKUS_CHANCE_MUL)
                : hilfeRolle
                  ? Math.min(bbR.hilfeMax,Math.max(bbR.hilfeMin,(bbAbwehrHilfe(u)-30)*bbR.hilfeK))*(bbMuede(u)?bbR.kontestMul:1)
                  : Math.min(0.6,Math.max(0.05,(u.ABWEHR-30)*0.008));
              if(rr()<hilfeChance){
                u.hilfeBis=fsT+(fokus?FOKUS_FENSTER:(hilfeRolle?bbR.hilfeFenster:1.0)); // PLATZHALTER: Dauer des Hilfe-Fensters
                if(hilfeRolle&&!fokus)schwebe({x:0,y:0,txt:"HILFE!",life:0.7,crit:false,_hilfe:true,_spieler:u.id});
              }
              u.hilfeCd=fsT+(fokus?FOKUS_CD:(hilfeRolle?bbR.hilfeCd:1.2)); // PLATZHALTER: Sperre gegen staendiges Neuwuerfeln
            }
          }
          if(u.hilfeBis&&fsT<u.hilfeBis&&traeger){
            // Im Hilfe-Fenster: Ziel ist der Ballfuehrer, seitlich leicht versetzt, damit
            // Helfer und Erstverteidiger nicht exakt uebereinanderstehen.
            zx=traeger.x; zy=traeger.y+(u.id%2?18:-18);
            tempoMul=fokus?FOKUS_ANLAUF_MUL:1.15;
            fokusHelfer=fokus; // s. SEPARATION weiter unten
          } else {
            // Verteidigung: nah am gedeckten Mann bleiben, mit gedeckeltem Zug zum eigenen
            // Korb (Opus-Review-Fund, History). SCREEN-BREMSE: steht ein gegnerischer
            // Screener nah am Blockpunkt zwischen mir und meinem Mann, komme ich diesen
            // Tick kaum vom Fleck — die eigentliche Wirkung eines Blocks. Opus-Review-Fund
            // #3: Verteidiger hatten dieselbe Hoechstgeschwindigkeit wie ihr Mann — eine
            // einmal gerissene Luecke konnte NIE wieder geschlossen werden (Deckerabstand
            // 33 -> 97px gemessen, bedraengte Entscheidungen -77 %). Ein kleiner Vorsprung
            // (1,15×, PLATZHALTER) gibt "Deckung halten" ueberhaupt eine Chance, ohne sie
            // unbeatbar zu machen.
            // AUS DEN AUGEN VERLIEREN (Chris: "schlechte Verteidiger koennten sie
            // vielleicht aus den Augen verlieren"). Muster 1:1 vom Hilfe-Wurf darueber
            // uebernommen: eine Gelegenheit je VERLIEREN_CD, eine Chance daran, ein
            // Fenster als Ergebnis. Gewuerfelt wird NUR, wenn ueberhaupt ein
            // Beweglichkeits-Abstand besteht (mismatchTempo>0, s. zuordneDeckung) — ein
            // ebenbuertiges oder ueberlegenes Paar wuerfelt nicht und laeuft damit die
            // rr()-Folge von vorher. Der Verlust ist eine reine BEWEGUNG: der Verteidiger
            // laeuft weiter dorthin, wo sein Mann WAR, verliert dabei seinen
            // Tempo-Vorsprung und steht danach zu weit weg — die geringere Kontest-
            // Wirkung entsteht allein ueber diesen Abstand (dist(), gelesen von
            // entscheideBallaktion), nicht ueber einen Eingriff in die Erfolgsformel.
            if((u.mismatchTempo||0)>0&&fsT>=(u.sichtCd||0)){
              u.sichtCd=fsT+VERLIEREN_CD;
              if(rr()<Math.min(VERLIEREN_MAX,u.mismatchTempo*VERLIEREN_K)){
                u.verlorenBis=fsT+VERLIEREN_FENSTER;
                u.letzteSicht={x:u.deckt.x,y:u.deckt.y};
              }
            }
            // MISMATCH, Tempo: der 1,15x-Deckungsvorsprung ist das, was "Deckung halten"
            // ueberhaupt moeglich macht (s. Opus-Review-Fund #3 im Kommentar oben). Wer
            // seinem Mann in Antritt und Ballbehandlung deutlich unterlegen ist, verliert
            // genau diesen Vorsprung: die einmal gerissene Luecke bleibt offen, statt
            // sich Tick fuer Tick wieder zu schliessen.
            tempoMul=Math.max(MISMATCH_TEMPO_MIN,1.15-(u.mismatchTempo||0)*MISMATCH_TEMPO_ABZUG);
            const zumEigenenKorb=eigenerKorbX-u.deckt.x;
            // MISMATCH, Wucht: "hat nicht die Power, um starke Angreifer zu verteidigen"
            // — er weicht zurueck. `sag` (der Zug Richtung eigenen Korb) gab es schon;
            // gegen einen koerperlich ueberlegenen Angreifer faellt er groesser aus, der
            // Verteidiger steht also weiter vom Ball weg und bedraengt schwaecher.
            // Feldmassstab: der Zug richtet sich nach der Logik-Entfernung zum Korb, der
            // Versatz selbst bleibt ein Koerperabstand in px (SPACING-MODUL).
            const sag=Math.min(35,Math.abs(zumEigenenKorb/(FELD_SKALA?FELD_SKALA.x:1))*0.3)   // PLATZHALTER, gedeckelt
              *(1+(u.mismatchWucht||0)*MISMATCH_WUCHT_SAG);
            zx=u.deckt.x+Math.sign(zumEigenenKorb)*sag; zy=u.deckt.y;
            // SLOT-BEWEGUNGSCHARAKTERISTIK — VERSUCHT UND WIEDER VERWORFEN (Zusatzauftrag,
            // 01.09., Chris woertlich: "eine Johanna eher den Weg zum Korb deckt als
            // vielleicht ein 3er-Werfer"). Ein Zonen-Anker fuer Slot-0-Verteidiger (Ziel
            // gekappt auf KORB_NAH_RADIUS+16 statt der vollen Position des gedeckten Manns,
            // sobald der weiter als das aus dem eigenen Korb heraus steht) wurde gebaut und
            // gegen miss-basketball-rangtreue.mjs (n=150, 6v6 UND 4v4) durchgemessen — bei
            // DREI verschiedenen Staerken (Kappung der Zonen-Bindung bei 1,0/0,3/0,15):
            // rho(6v6) blieb bei allen drei Staerken um 0,72 (Ziel >=0,740), rho(4v4) bei
            // 0,743 (Ziel >=0,754) selbst bei der schwaechsten Staerke. Die Staerke aendert
            // das Ergebnis kaum — das spricht fuer einen strukturellen statt einen reinen
            // Kalibrierungs-Effekt: sobald ein Slot-0-Verteidiger seinem Mann ausserhalb der
            // Zone nicht mehr voll folgt, sinkt dessen deckerAbstand-Wert in GENAU den
            // Momenten, in denen dieser Mann den Ball bekommt und wirft, spuerbar seltener
            // — und schwaecht damit den Rangtreue-Kanal (schlechtes SCHUSS_NAH heisst nicht
            // automatisch schlechte Eignung insgesamt; ein Slot-0-Spieler mit hoher
            // Gesamteignung, der ploetzlich schwaecher deckt, drueckt sein eigenes Ranking).
            // Nicht eingebaut, weil das die harte Vorgabe verletzt, die diese ganze Runde
            // traegt ("Rangtreue darf nicht unter das erreichte Niveau fallen") — s. Bericht
            // fuer die volle Messreihe und die Empfehlung an Chris.
            // Solange das Sichtverlust-Fenster laeuft: das alte Bild statt der aktuellen
            // Position, und ohne jeden Tempo-Bonus. Steht NACH der Zielsetzung, damit es
            // sie ueberschreibt, aber VOR der Screen-Bremse, die weiterhin gewinnt.
            if(fsT<(u.verlorenBis||0)&&u.letzteSicht){
              zx=u.letzteSicht.x; zy=u.letzteSicht.y; tempoMul=1;
            }
            const screener=FSTEAM[u.deckt.side].find(s=>s.screent&&s.screent.fuer===u.deckt&&fsT<s.screent.bis);
            if(screener&&dist(screener,{x:(u.x+u.deckt.x)/2,y:(u.y+u.deckt.y)/2})<26)tempoMul=0.35; // PLATZHALTER
            if(LW){ const r=lwVerteidiger(u,eigenerKorbX,LW,JAEGER); if(r){ zx=r.x; zy=r.y; tempoMul=r.tempo; } } // LAUFWEG-MODUL
          }
        }
      } else {
        const p=fsIdlePos(u.side,team.indexOf(u),team.length);
        zx=p.x; zy=p.y;
      }
      // HOCKEY: DEFENSIVE WALL BLEIBT HINTEN (Prototyp 28.11., s. hkWallZiel(); im Standard AUS).
      if(HK_WALL_AN&&istHockey()&&!stehtStill&&!u.hatBall&&u.slotId==="defensivewall"&&!stehtImTor(u)&&aufDemEis(u)){
        const w=hkWallZiel(u,ballSeite,eigenerKorbX,imFastbreak&&fastbreak.seite!==u.side);
        if(w){ zx=w.x; zy=w.y; if(w.tempo)tempoMul=w.tempo; }
      }
      // HOCKEY-ROLLEN (28.11.): die Defensive laeuft nach ihrer Rolle (hkDZiel: Point/eigene Haelfte, torseitig am Mann,
      // Help Defense am Puckfuehrer vor dem eigenen Tor). Ohne die Regel (hkR null) nicht vorhanden.
      if(hkR&&hkR.dBewegung!==false&&istHockey()&&!stehtStill&&!u.hatBall&&hkIstD(u)&&!stehtImTor(u)&&aufDemEis(u)){
        const w=hkDZiel(u,ballSeite,eigenerKorbX,imFastbreak&&fastbreak.seite!==u.side);
        if(w){ zx=w.x; zy=w.y; if(w.tempo)tempoMul=w.tempo; }
      }
      u._zielHomeX=zx; u._zielHomeY=zy; // Debug-Anzeige (window.__arena.debugZiele), s.u.
      // SEPARATION anwenden (Definition/Begruendung s. Funktionskopf). In der Standphase
      // mit dem kleineren Paar SEP_RADIUS_STAND/SEP_STAERKE_STAND (Begruendung dort) —
      // frueher war sie hier ganz aus, was die Figuren auf dem Weg in die Formation
      // ineinanderlaufen liess.
      {
        const sepR=stehtStill?SEP_RADIUS_STAND:SEP_RADIUS;
        const sepS=stehtStill?SEP_STAERKE_STAND:SEP_STAERKE;
        let sepX=0, sepY=0;
        for(const other of ALLE_SPIELER){
          if(other===u||u.deckt===other||other.deckt===u)continue;
          // FOKUS-DOPPELN: die Abstossung ist genau das, was ein Doppel verhindert. Sie
          // nimmt den eigenen Mann aus (u.deckt===other oben) — ein HELFER deckt den
          // Ballfuehrer aber per Definition nicht, wurde also mit voller Kraft von ihm
          // weggedrueckt, kaum dass er nah genug war, um als zweiter Mann zu zaehlen
          // (BEDRAENGT_RADIUS 30 < SEP_RADIUS 60). Nachgemessen war das der eigentliche
          // Grund, warum ein groesserer Suchradius allein fast nichts brachte. Fuer die
          // Dauer des Fokus-Hilfe-Fensters gilt der Ballfuehrer deshalb wie der eigene
          // Mann. Nur im Fokus-Fall: ohne Fokus bleibt die Abstossung Zeichen fuer
          // Zeichen die von vorher, sonst verschoebe sich die Balance aus PR #682.
          if(fokusHelfer&&other===fsLive.ball.traeger)continue;
          const ddx=u.x-other.x, ddy=u.y-other.y, dd=Math.hypot(ddx,ddy)||0.01;
          if(dd<sepR){ const f=(sepR-dd)/sepR; sepX+=ddx/dd*f; sepY+=ddy/dd*f; }
        }
        zx+=sepX*sepR*sepS; zy+=sepY*sepR*sepS;
      }
      { const g=feldGrenze(zx,zy); if(g){ zx=g.x; zy=g.y; } } // FELD-GRENZE: nie ueber Seiten-/Grundlinie
      // TEMPO statt Lerp: pro Tick maximal `tempoPx*dt` Pixel Richtung Ziel, nie mehr —
      // erst dadurch bekommt Speed ueberhaupt eine sichtbare Rolle. Dribbeln bremst
      // (`dribbelFaktor`, ersetzt das alte separate kDribble; im Fastbreak leichter, s.
      // oben), Fastbreak/Retreat/Screen-Bremse/Deckungs-Vorsprung wirken ueber denselben
      // `tempoMul`. Balance-Runde (nach dem zweiten Opus-Review): LAUFTEMPO bestimmt jetzt
      // ALLES an Bewegung, also auch WER ueberhaupt zum Ball/Slot/Loch kommt — selbst ein
      // kleiner Tempo-Vorteil compoundet ueber ein ganzes Spiel. Erster Koeffizient (1,4)
      // liess Speed auf 22-26 % Einfluss laufen (Matrixgewicht 10). Durchgemessen
      // (messe-arena-einfluss.mjs basketball 48): 1,4 -> 72,8-78 Pp, 0,6 -> 51,4 Pp,
      // 0,3 -> 23,2 Pp, 0,15 -> 18,7 Pp (gewaehlt, liegt UNTER dem alten 32,5-Pp-Stand vor
      // dieser ganzen Dynamik-Runde). PLATZHALTER, kein Endwert, nicht weiter unterhalb
      // 0,15 durchprobiert.
      // SPEED-SICHTBARKEIT (Fable-Recherche, 25.08., s. Bericht): der lineare 0,15-
      // Koeffizient oben war bewusst konservativ (18,7 Pp, s. Kommentarblock) — Chris hat
      // diese Session live gesagt, dass ihm sichtbarer Tempo-Unterschied jetzt WICHTIGER
      // ist als die alte 32,5-Pp-Deckelung, und ausdruecklich verlangt, das nicht einfach
      // hochzudrehen, sondern erst zu recherchieren (WebSearch, s. Bericht fuer Quellen).
      // Recherche-Befund: Diminishing-Returns-Kurven sind das Standardmuster gegen "ein
      // Attribut dominiert alles" (TvTropes "Diminishing Returns for Balance"; Madden NFL
      // begrenzt sein SPEED-Attribut selbst auf ~51-99 statt 0-99, Ratio 1,94x, damit jeder
      // Punkt spuerbar bleibt, ohne dass Extremwerte den Ratio sprengen).
      // ERSTER VERSUCH (VERWORFEN, hier dokumentiert statt stillschweigend entfernt): eine
      // Wurzelkurve sign(delta)*sqrt(|delta|)*K um LAUFTEMPO=50. Durchgemessen (messe-
      // arena-einfluss.mjs basketball 48): K=5 -> 55,1 Pp, K=3 (KLEINER!) -> 88,9 Pp,
      // reproduzierbar (zweimal exakt identisch: dexterity 28 %, awareness 23,7 %,
      // charisma 23,1 %, spirit UND stamina auf 0 %). Nicht-monoton UND destabilisierend
      // Attribute, die mit Bewegung gar nichts zu tun haben (charisma) — das ist kein
      // Mess-Rauschen (deterministisch reproduziert), sondern ein echtes Strukturproblem:
      // dexterity steckt gleichzeitig in LAUFTEMPO (20%), ABSCHLUSS (40%) und TECHNIK
      // (25%) — die Kurve verschiebt, WER zuerst am Rebound/Ball/Slot ist (lauter
      // Alles-oder-nichts-Entscheidungen), und das kippt bei jedem Koeffizienten anders,
      // je nachdem welche Wettrennen dadurch knapp die Seite wechseln. Eine Kurvenform,
      // die in genau diesem Punkt nicht messbar stabil ist, ist fuer eine Balance-Aenderung
      // ungeeignet, egal wie gut sie in der Theorie klingt — deshalb verworfen, nicht nur
      // kleiner gedreht (s. Chris' eigene Vorgabe dazu).
      // GEWAEHLTER ANSATZ: in der nachweislich MONOTONEN linearen Familie bleiben (1,4/0,6/
      // 0,3/0,15 s.o. verhielten sich auf dem ALTEN Codestand sauber monoton), UND den
      // groesseren Teil der sichtbaren Wirkung in eine rein kosmetische Schicht verlegen,
      // die gar nicht erst in tempoPx einfliesst (Bewegungs-Schweif in zeichneFeldspiel,
      // liest u.vx/u.vy und u.LAUFTEMPO, schreibt nichts zurueck — exakt die zweite von
      // Chris genannte Option: visuelle Geschwindigkeit von der Positions-Geschwindigkeit
      // trennen; dort auch der Fund, WARUM das noetig ist, s. Kommentar dort).
      // KOEFFIZIENT DURCHGEMESSEN auf dem VOLLEN Endstand dieser Session (Wurfmechanik +
      // Fouls/Freiwurf + Kontest + Fehlpaesse + 90s Spieldauer, nicht mehr der alte 45s-
      // Stand): 0,35 -> 34,2 Pp, 0,70 -> 26,0 Pp (unter dem 27,3-Ausgangswert!), 1,4 -> 53,9
      // Pp (die historisch "gefaehrliche" Marke bestaetigt sich auch hier, aber bei einer
      // hoeheren Schwelle als auf dem alten Codestand). NICHT monoton im Sinne von "je
      // hoeher der Koeffizient, desto schlechter" — 0,70 schneidet besser ab als sowohl
      // 0,35 als auch 1,4 — ein weiteres Beispiel fuer die in dieser Runde wiederholt
      // beobachtete Nicht-Linearitaet der Messung (s. WURF_BONUS-Kommentar), deshalb 0,70
      // empirisch statt rechnerisch gewaehlt, nicht extrapoliert.
      // GRENZE DIESES ANSATZES (Playwright-Livemessung, s. Bericht): Spitzengeschwindigkeit
      // ueber 30s echte Spielzeit korrelierte bei 0,35 praktisch GAR NICHT mit LAUFTEMPO
      // (schnellster Spieler HINTER mehreren langsameren) — situative tempoMul-Werte
      // (Fastbreak 1,3x, Deckungsvorsprung 1,15x, Screen-Bremse 0,35x) schwanken staerker
      // als der ganze LAUFTEMPO-Koeffizient und ueberdecken ihn in einer EINZELNEN kurzen
      // Beobachtung. Bei 0,70 etwas deutlicher (Verhaeltnis schnellster/langsamster
      // Spitzenwert 1,13x statt 1,03x), aber immer noch von Situation dominiert. Der
      // Bewegungs-Schweif (s.u.) traegt deshalb bewusst einen ZWEITEN, situationsunab-
      // haengigen LAUFTEMPO-Faktor, nicht nur die Momentangeschwindigkeit — das macht das
      // ATTRIBUT selbst sichtbar, nicht nur den gerade aktiven Bonus/Malus.
      // TORWART UND TAUMELN. Bewusst hier, ganz am Ende der Zielfindung: der Torwart hat
      // KEIN Laufziel aus der Angriffs-/Verteidigungslogik darueber, er hat genau eins,
      // und das ueberschreibt alles. Ein zusaetzlicher Zweig oben in der Kette haette
      // dieselbe Wirkung, aber jede spaetere Aenderung an der Kette muesste ihn
      // mitdenken. Ausserhalb von Hockey sind `torwart` und `taumeltBis` nie gesetzt.
      // STRAFBANK VOR ALLEM ANDEREN, aus demselben Grund wie der Torwart-Zweig: er hat
      // genau ein Ziel, und das ueberschreibt jede Angriffs- oder Verteidigungslogik.
      if(!aufDemEis(u)){ const z=strafbankZiel(u); zx=z.x; zy=z.y; tempoMul=1.3; }
      else if(stehtImTor(u)){ const z=torwartZiel(u); zx=z.x; zy=z.y; tempoMul=1.15; }
      if(u.taumeltBis>fsT)tempoMul*=HK_TAUMEL_TEMPO;
      // PUSTE AUFS TEMPO (Chris: „oder langsamer wird"). Dieselbe Bauform wie `leer`/`nerv`
      // in tempoVon auf der Bahn: ein Faktor, der bei vollem Vorrat exakt 1 ist und bei
      // leerem auf `tempoMin` faellt. Ohne Puste-Rezept gibt pusteFaktor 1 zurueck und die
      // Zeile ist rechnerisch nicht vorhanden.
      if(u.pusteMax>0)tempoMul*=pusteFaktor(u,FB().puste.tempoMin);
      const tempoPx=(230+(u.LAUFTEMPO-50)*0.70)*tempoMul*(u.hatBall?dribbelFaktor:1)
        *(FELD_SKALA?feldTempoSkala():1); // Feldmassstab (SPACING-MODUL), sonst exakt 1 -> unveraendert
      const dx=zx-u.x, dy=zy-u.y, distZiel=Math.hypot(dx,dy);
      const schritt=Math.min(distZiel,tempoPx*dt);
      // Opus-Review-Fund #12: `u.vx=dx` schrieb die RESTDISTANZ zum Ziel, nicht die
      // tatsaechliche Bewegung — wurde auch gesetzt, wenn `distZiel<=0.5` und der Spieler
      // gar nicht lief. blickAus() liest das aber wie eine Geschwindigkeit; ein Spieler,
      // der auf seinem Slot steht, fiel auf die Default-Blickrichtung. Jetzt der
      // tatsaechlich gegangene Schritt.
      if(distZiel>0.5){
        const nx=dx/distZiel*schritt, ny=dy/distZiel*schritt;
        u.x+=nx; u.y+=ny; u.vx=nx; u.vy=ny;
      } else { u.vx=0; u.vy=0; }
      if(u.hop>0&&!(fsLive.ball.flug&&fsLive.ball.flug.ziel===u))u.hop=Math.max(0,u.hop-dt*2);
      // HOCKEY-ROLLEN (28.11.), nur Messung: Anteil der Zeit im eigenen Drittel (Abnahme „die Defensive bleibt hinten“).
      if(hkR&&istHockey()&&!stehtImTor(u)){ const k=RINK(), z=HK_DIAG_POS_Z.get(u)||{n:0,d:0};
        z.n+=dt; if(Math.abs(u.x-eigenerKorbX)<(k.r-k.l)/3)z.d+=dt; HK_DIAG_POS_Z.set(u,z); }
    }
  }

  function stepFeldspielLive(dt){
    bkAnzeigeUhr+=dt; // Anzeige-Uhr der Korbanlage (bkNachlauf), nie von der Wertung gelesen
    // Fable-Playtest (25.08.): nach Spielende stand alles bewegungslos still — der fruehe
    // Return liess bewegeSpielerLive() nie wieder laufen. Anders als die anderen
    // Feldspiel-Disziplinen (die ueber fsLerpPositionen() in feste Formationsslots
    // ausschwingen, stepFeldspiel Zeile ~3822) treibt Basketballs Live-Motor Positionen
    // ueber bewegeSpielerLive() aus fsLive — genau die Funktion weiterlaufen zu lassen
    // (ohne entscheideBallaktion/versucheSteal, die neue Ballwechsel ausloesen wuerden)
    // laesst die Spieler sanft in ihre letzte Ziel-Position auslaufen statt einzufrieren.
    // ZUERST DIE KOERPERZUSTAENDE, DANN DIE FRUEHEN RETURNS (Overseer-Fund): der Abbau von
    // `down` und `taumeltBis` stand hinter dem done-Return und hinter der Drittelpause —
    // ein Spieler, der im letzten Bild gecheckt wurde, blieb danach liegen (gemessen: 1 von
    // 12 Spielen endete so, 3 von 6 mit noch laufendem Taumeln). Diese beiden Zeilen sind
    // ausserhalb von Hockey wirkungslos, weil dort nichts sie je setzt.
    for(const team of FSTEAM)for(const u of team){
      if(u.down&&fsT>=u.downBis){u.down=false;vizSturzSetzen(u,false);}
      // Zeichen-Zaehler des Bodycheck-Aufpralls, hier abgebaut aus demselben Grund wie
      // `down` darueber: er muss auch nach dem Schlusspfiff und in der Drittelpause
      // auslaufen, sonst haengt der Bogen im letzten Bild fest.
      if(u.wuchtVis>0)u.wuchtVis=Math.max(0,u.wuchtVis-dt);
      // Derselbe Abbau fuer den leichten Stockcheck-Blitz (s. HK_STEAL_VIS).
      if(u.steckVis>0)u.steckVis=Math.max(0,u.steckVis-dt);
      // PUSTE, hier oben aus demselben Grund wie `down`: sie muss auch waehrend der
      // Drittelpause und auf der Strafbank weiterlaufen — genau dort laedt sie ja auf.
      // Ausserhalb einer Disziplin mit Puste-Rezept ist der Aufruf ein sofortiges return.
      pusteTick(u,dt);
      // ZURUECK AUFS EIS. `strafeBis` wird auf 0 gesetzt statt nur ablaufen gelassen,
      // damit der Wiedereintritt EIN Ereignis ist und nicht in jedem Tick neu erkannt
      // wird — nur so laesst sich die Aufstellung genau einmal neu machen.
      if(u.strafeBis&&fsT>=u.strafeBis){
        u.strafeBis=0;
        feedEreignis(u.side,u.n+" ist wieder auf dem Eis.");
        zuordneSlots(u.side,liegtZurueck(u.side)); zuordneDeckung(true);
      }
      if(u.schussSeit!=null){
        u.schussSeit+=dt;
        if(hockeySchussPhase(u.schussSeit,u.schussArt).abgeschlossen)u.schussSeit=null;
      }
    }
    if(done){bewegeSpielerLive(dt);return;}
    // STANDPHASE: die freie Simulation ist ausgesetzt — kein entscheideBallaktion, kein
    // Steal, keine Manndeckung, kein Rebound-Kampf; die Spieler laufen ausschliesslich auf
    // ihre Freiwurf-Plaetze (Zweig ganz oben in bewegeSpielerLive).
    //
    // DIE UHR STEHT. Bewusste Entscheidung, kein Nebeneffekt: eine Sequenz kostet 3,7s
    // (ein Freiwurf) bis 7,9s (drei) Spielzeit — bei vier bis sechs Foulpfiffen waeren das
    // 20-40s der 120s Spieldauer, also bis zu einem Drittel aller Angriffe, nur weil eine
    // Animation sichtbar geworden ist. Die Boxscore-Kalibrierung (Wurfquoten, Pp-Messung)
    // haengt an der Zahl der Possessions; ein Sichtbarkeits-Umbau darf sie nicht
    // verschieben. In echtem Basketball steht die Uhr bei Freiwuerfen ebenfalls. Alles,
    // was gegen fsT laeuft (fastbreak.bis, screent.bis, rollBis, hilfeCd, frischerPassBis),
    // wird beim Betreten der Phase ohnehin geloescht — deshalb friert das Anhalten keine
    // halb abgelaufene Frist ein. Der Schiedsrichter zaehlt aus genau diesem Grund in dt
    // statt in fsT (s. fsSchiri).
    if(fsLive.phase==="freiwurf"){
      stepFreiwurfPhase(dt);
      bewegeSchiri(dt);
      bewegeSpielerLive(dt);
      return;
    }
    // VIERTELPAUSE (Auftrag 1): dieselbe UHR-STEHT-Begruendung wie bei der Freiwurf-
    // Standphase direkt darueber — fsT laeuft waehrend der Pause nicht weiter, sonst
    // wuerde die Struktur selbst Spielzeit kosten, die Chris ausdruecklich NICHT will
    // ("Gesamt-Spielzeit/-Possessions darf sich dadurch NICHT aendern"). Kein Pfiff-
    // Schiedsrichterlauf noetig (kein Foulort), nur das sanfte Auslaufen der Spieler wie
    // nach Spielende (`done`-Zweig oben) — hier zeitlich begrenzt statt endgueltig.
    if(fsLive.phase==="viertelpause"){
      fsLive.viertelpause.t+=dt;
      bewegeSpielerLive(dt);
      if(fsLive.viertelpause.t>=fsLive.viertelpause.dauer){
        const naechsteSeite=fsLive.viertelpause.naechsteSeite;
        fsLive.phase="laufend"; fsLive.viertelpause=null;
        // Overlay BLEIBT hier bewusst noch stehen (kein vp.hidden=true) — es haengt an der
        // eigenen Echtzeit-Uhr vpSichtbarBis (s. starteViertelpause), die laenger laeuft als
        // diese Rangtreue-kritische Simulationspause, und wird von updateHudFeldspiel
        // ausgeblendet. Der Anpfiff darunter darf trotzdem sofort passieren: die Spieler
        // laufen unter dem blickdichten Overlay bereits wieder an.
        naechsterAngriff(naechsteSeite,true);
      }
      return;
    }
    fsT+=dt;
    if(fsT>=(spieldauerVon(feldspielDisc)||SPIELDAUER_BASKETBALL)){ done=true; fsAktuell=null; fsBall={sichtbar:false,x:0,y:0};
      // Opus-Review-Fund (30.08.): toter Code entfernt — dieser Zweig ist nur erreichbar,
      // wenn fsLive.phase bereits "laufend" ist (der "freiwurf"-Zweig direkt darueber
      // returnt vorher), das erneute Setzen aenderte also nie etwas.
      // LINESCORE, LETZTE PERIODE (Broadcast-Paket A, Punkt 4, 06.10.): die Periode, in der
      // das Spiel tatsaechlich endet, durchlaeuft starteViertelpause() NIE (dessen
      // Aufrufer naechsterAngriff() prueft die Viertelgrenze ausdruecklich nur VOR der
      // letzten Periode, s. dortiger Kommentar) -- ohne diesen Eintrag fehlte der Linescore
      // genau die letzte Spalte, und die Summe ueber `fsPeriodenStand` bliebe hinter dem
      // Endstand zurueck. Gleiche Delta-Logik wie dort, nicht im stillen Messmodus.
      if(!stumm&&fsLive){
        fsPeriodenStand.push({periode:fsLive.viertel,a:fsPunkte[0]-fsPeriodenVorPunkte[0],b:fsPunkte[1]-fsPeriodenVorPunkte[1]});
        fsPeriodenVorPunkte=[fsPunkte[0],fsPunkte[1]];
      }
      bkSfx("buzzer.mp3",0.8); bkLoopStop();
      // Fable-Fund (Runde 2, 25.08.): das Spiel endete kommentarlos — der Feed hoerte
      // mitten im Ballbesitz auf, ohne je Sieger oder Endstand zu nennen. finish()/
      // renderEndstand() sind Kampf-spezifisch (K/T/B/CC/H/S-Spalten, "wer hat mehr
      // Ueberlebende") und passen nicht auf Basketballs Punktestand — deshalb hier keine
      // Weiterleitung dorthin, sondern eine eigene, einfache Ansage im Feed. Scoreboard
      // und Wertung-Panel bleiben ohnehin sichtbar (kein Tab-Wechsel beim Spielende).
      const sieger=fsPunkte[0]>fsPunkte[1]?VEREIN[0].name:fsPunkte[1]>fsPunkte[0]?VEREIN[1].name:null;
      feed(0,(sieger?"Schlusssirene — "+sieger+" gewinnt ":"Schlusssirene — Unentschieden ")
        +fsPunkte[0]+":"+fsPunkte[1]+".",true,undefined,"endstand");
      return; }
    // FOOTBALL: eigene Zustandsmaschine statt der Basketball/Hockey-Dribbel-/Pass-
    // Entscheidungskette darunter (entscheideBallaktion & Co. — strukturell auf
    // kontinuierlichen Ballbesitz zugeschnitten, s. Kommentar am FOOTBALL-Block oben).
    // Die Spieluhr (fsT) und die Spielende-Erkennung direkt darueber gelten unveraendert
    // fuer Football mit — nur der Rest von stepFeldspielLive wird uebersprungen.
    if(istFootball()){
      bewegeSpielerLive(dt);
      bewegeSchiri(dt); // 17.11.: Pfiff-Geste beim Touchdown/Field Goal braucht den Ablauf von pfiffT (nur Anzeige)
      if(fsLive.phase==="snap")stepSnapPhase(dt);
      // KICKOFF-RETURN (football-kickoff-slot-plan-14-10.md Schritt 4): derselbe Zweig,
      // nur fuer die neue Phase — bleibt innerhalb des bestehenden `if(istFootball())`-
      // Blocks, den Basketball/Hockey/Tennis nie erreichen (s. Kommentar oben), also ohne
      // jede Wirkung ausserhalb von Football.
      else if(fsLive.phase==="kickoff")stepKickoffPhase(dt);
      return;
    }
    // ENDPHASE-CHECK (Konzeptreview T1): einmal je Tick, reine Zustandsablesung, kein
    // rr()-Aufruf (s. hockeyEndphaseSeite). Ausserhalb von Hockey oder ohne FB().endphase
    // verlaesst die Funktion sofort ihre erste Zeile.
    if(istHockey())aktualisiereHockeyEndphase();
    const art=FB();
    fsLive.angriffSeit+=dt;
    for(const team of FSTEAM)for(const u of team){
      if(u.lunge>0)u.lunge=Math.max(0,u.lunge-dt);
      if(u.reevDeckung>0)u.reevDeckung-=dt;
      if(u.reevBall>0)u.reevBall-=dt;
      if(u.stealCd>0)u.stealCd-=dt;
      if(u.screenRuf>0)u.screenRuf-=dt;
      // Ein gecheckter Spieler liegt kurz und taumelt danach noch. `down` treibt in
      // zeichneSprite die "hurt"-Pose (dasselbe Feld, das der Kampf schon benutzt) —
      // nichts Neues zu zeichnen, nur ein Zustand mehr, der es setzt.
      // Opus-Review-Fund #9 (erster Teil): `screent` hielt eine harte Referenz auf den
      // Ballfuehrer zum Zeitpunkt des Rufs — passt der den Ball im selben Zyklus ab (kann
      // er), blockte der Screener 1,2s weiter fuer jemanden ohne Ball, und die
      // Screen-Bremse in bewegeSpielerLive bremste den Decker eines irrelevanten Mannes.
      // Jetzt: hat `fuer` den Ball verloren, loest sich der Screen sofort auf (kein Roll).
      if(u.screent&&u.screent.fuer!==fsLive.ball.traeger){ u.screent=null; }
      // SCREEN -> ROLL: das Blockfenster ist um, jetzt schneidet derselbe Spieler zum
      // Korb statt in seinen Slot zurueckzulaufen (bewegeSpielerLive), und sein
      // Passgewicht ist fuer das Rollfenster erhoeht (offensterMitspieler,
      // Spielzug-Kandidat) — die Belohnung fuers Blocken.
      if(u.screent&&fsT>=u.screent.bis){ u.screent=null; u.rollBis=fsT+1.5; } // PLATZHALTER
    }

    // HOCKEY: GEZEIGT = GEBUCHT AM TOR (28.11., s. hockeySchussAnzeigeZiel()) -- der zuletzt gezeigte Puck, VOR dieser
    // Fortschreibung, fuer den Gleitweg eines neu freien Pucks. Reine Anzeige.
    const hkPuckVorher=(istHockey()&&fsBall&&fsBall.sichtbar)?{x:fsBall.x,y:fsBall.y}:null;
    const flug=fsLive.ball.flug;
    if(flug){
      flug.t+=dt;
      const phase=Math.min(1,flug.t/flug.dauer);
      // BASKETBALL-WURF IN DER HOEHE (17.11.): Bodenpunkt linear zum Korb, Hoehe `z` ueber
      // bkBogenZ bis auf Ringhoehe — der Ball endet im Ring der Korbanlage. Reine Anzeige
      // (fsBall liest die Wertung nicht); alle anderen Fluege unveraendert.
      const bkWurfFlug=feldspielDisc==="basketball"&&(flug.art==="wurf"||flug.art==="alley");
      if(bkWurfFlug){
        const weit=feldLogikDist(flug.von,flug.nach);
        fsBall={sichtbar:true,
          x:flug.von.x+(flug.nach.x-flug.von.x)*phase,
          y:flug.von.y+(flug.nach.y-flug.von.y)*phase,
          z:bkBogenZ(phase,flug.art==="alley"?70:Math.min(70,18+weit*0.32))};
      } else
      fsBall={sichtbar:true,
        x:flug.von.x+(flug.nach.x-flug.von.x)*phase,
        y:flug.von.y+(flug.nach.y-flug.von.y)*phase
          -Math.sin(phase*Math.PI)*(istHockey()?0:flug.art==="alley"?90:flug.art==="wurf"?36:0)};
      // HOCKEY-SCHUSS: die Anzeige fliegt dorthin, wo der Motor den Schuss enden laesst (Tor: ueber die Linie ins
      // Netz; Parade: in den Torwart; vorbei: am Pfosten vorbei), nicht immer in die Tormitte. `flug.nach` selbst
      // bleibt unberuehrt -- der Motor liest es (Torwart-Stellung, Abpraller-Ort).
      if(flug.hockey&&flug.art!=="pass"&&hkSchussBildAn){
        const z=hockeySchussAnzeigeZiel(flug), v0=hkAusDemNetz(flug.von);
        fsBall={sichtbar:true,x:v0.x+(z.x-v0.x)*phase,y:v0.y+(z.y-v0.y)*phase};
      }
      // Nur ein Tor-Schuss darf in der Anzeige im Netz liegen; jeder andere Flug (Pass, Fehlschuss) bleibt draussen.
      if(istHockey()&&hkSchussBildAn&&!(flug.hockey&&flug.hockey.ausgang==="tor")){
        const p=hkAusDemNetz(fsBall); fsBall.x=p.x; fsBall.y=p.y;
      }
      if(flug.art==="pass"&&LW_PASS.has(flug))fsBall.z=lwPassZ(LW_PASS.get(flug),phase); // Pass-Art, nur Anzeige
      if(flug.art==="alley"&&phase>0.66)flug.ziel.hop=Math.sin(((phase-0.66)/0.34)*Math.PI)*28;
      if(phase>=1){
        if(bkWurfFlug)bkNachlauf={art:flug.treffer?"netz":"abpraller",t0:bkAnzeigeUhr,
          x:flug.nach.x,y:flug.nach.y,links:flug.nach.x<W/2,dunk:flug.tier==="dunk"||flug.art==="alley"};
        if(bkWurfFlug&&!flug.foul)bkFxPush({art:flug.treffer?"treffer":"ring",x:flug.nach.x,y:flug.nach.y,links:flug.nach.x<W/2,
          dunk:flug.tier==="dunk"||flug.art==="alley",fern:!!flug.fern,brett:!flug.treffer&&flug.tier==="mit",
          knapp:fsLive.viertel>=4&&Math.abs(fsPunkte[0]-fsPunkte[1])<=4}); // EFFEKT-MODUL, nur Anzeige
        loeseFlugAuf(flug,art); fsLive.ball.flug=null;
      }
    } else if(fsLive.ball.frei){
      const f=fsLive.ball.frei;
      fsBall={sichtbar:true,x:f.x,y:f.y};
      // HOCKEY: ein neu freier Puck (Abpraller, Block, vorbei) springt nicht an seinen Ruheort, sondern gleitet vom
      // zuletzt gezeigten Ort dorthin (kein Teleport). Der Motor rechnet unveraendert mit `f`.
      if(istHockey()&&hkSchussBildAn){ fsBall=hockeyPuckGleiten(f,hkPuckVorher); const p=hkAusDemNetz(fsBall); fsBall.x=p.x; fsBall.y=p.y; }
      const nah=[...FSTEAM[0],...FSTEAM[1]].filter(u=>dist(u,f)<GREIF_REICHWEITE);
      // REBOUND-KAMPF: bei echtem Gedraenge (>=2 Spieler zugleich in Reichweite) wird
      // nicht sofort aufgeloest — erst nach einer kurzen Ringphase, in der noch weitere
      // Spieler heranlaufen koennen (bewegeSpielerLive schickt ohnehin jeden Spieler in
      // LAUF_ZUM_BALL_RADIUS auf den freien Ball zu). Vorher war der ERSTE Kontakt sofort
      // der Gewinner — das wirkte wie ein Teleport statt wie ein Gerangel um den Ball
      // (Chris' Fund). Bei nur einem Spieler in Reichweite bleibt es beim sofortigen
      // Greifen — da gibt es niemanden, mit dem er sich prügeln könnte.
      if(nah.length&&!fsLive.reboundKampf){
        // ZWEITE ZAHL ANGEHOBEN (0,08 -> 0,40, Playmaker/Archetypen-Runde): der Fall "genau
        // einer ist schon da" war faktisch ein Erstkontakt-Zuschlag — der Ball gehoerte, wem
        // die Aufstellung ihn vor die Fuesse legte, und ein heranstuermender Rebounder kam
        // nie ins Gerangel. Gemessen ueber 60 Spiele hatten 64 % aller Rebounds hoechstens
        // drei Kandidaten; der korbnah aufgestellte Spieler holte dadurch mehr als doppelt so
        // viele Bretter wie der deutlich bessere Rebounder (2,90 gegen 1,29 je Spiel), obwohl
        // ZWEITCHANCE die Entscheidung tragen soll. 0,40s reicht einem schnellen Spieler aus
        // der zweiten Reihe, um in GREIF_REICHWEITE zu kommen — und bleibt kurz genug, dass
        // ein wirklich freier Ball weiter sofort aufgenommen aussieht.
        // ZWEIKAMPF AN DER BANDE (Chris: "dann diese puck duelle usw wie in echt halt").
        // Ein loser Puck mitten im Slot ist in einer halben Sekunde weg; einer, der an der
        // Bande liegt, wird dort mit dem Koerper festgehalten, bis ihn einer freikaempft —
        // das ist im echten Eishockey eine eigene, laengere Spielsituation und der Grund,
        // warum in der Bande gerangelt wird und nicht im freien Eis. Gegner aus beiden
        // Mannschaften muessen beteiligt sein: zwei Mitspieler nebeneinander sind kein
        // Zweikampf, die sortieren das in derselben halben Sekunde wie sonst auch.
        const k=RINK(), anBande=istHockey()&&
          (f.x-k.l<HK_BANDE_NAH||k.r-f.x<HK_BANDE_NAH||f.y-k.o<HK_BANDE_NAH||k.u-f.y<HK_BANDE_NAH);
        const beideSeiten=nah.some(u=>u.side===0)&&nah.some(u=>u.side===1);
        const duell=anBande&&beideSeiten;
        fsLive.reboundKampf={t:0,dauer:duell?HK_BANDENDUELL_DAUER:(nah.length>1?0.55:0.40),duell}; // PLATZHALTER
        if(duell)feedRoutine(f.vonSeite,"Zweikampf an der Bande — sie kämpfen um den Puck!");
        else if(nah.length>1)feedRoutine(f.vonSeite,"Kampf um den "+art.wortRebound+"!");
      }
      if(fsLive.reboundKampf){
        fsLive.reboundKampf.t+=dt;
        if(!nah.length){ fsLive.reboundKampf=null; } // Ball wieder ausser jeder Reichweite gerollt
        else if(fsLive.reboundKampf.t>=fsLive.reboundKampf.dauer){
          const jetzt=[...FSTEAM[0],...FSTEAM[1]].filter(u=>dist(u,f)<GREIF_REICHWEITE);
          let kandidaten=jetzt.length?jetzt:nah;
          // WETTLAUF UM DEN LOSEN PUCK (Hockey), Begruendung bei PUCK_LAUF_FENSTER.
          // `ankunft` bleibt ausserhalb von Hockey null, dann ist das Gewicht unten
          // Zeichen fuer Zeichen das alte — Basketball darf sich hier nicht bewegen.
          let ankunft=null;
          if(istHockey()){
            ankunft=new Map();
            const erreichbar=[];
            for(const u of [...FSTEAM[0],...FSTEAM[1]]){
              const weg=Math.max(0,dist(u,f)-GREIF_REICHWEITE);
              // DER TORWART LAEUFT DEM PUCK NICHT NACH. Er bleibt nach der alten Regel
              // Kandidat, wenn der Puck ohnehin in seiner Reichweite liegt (der Fall
              // "loser Puck im eigenen Torraum", s. offensterMitspieler) — aber er
              // startet keinen Wettlauf quer ueber das Eis.
              if(!aufDemEis(u))continue;   // von der Strafbank holt niemand einen Puck
              if(stehtImTor(u)){ if(weg<=0){ ankunft.set(u,0); erreichbar.push(u); } continue; }
              // Wer liegt, laeuft nicht: nach einem Bodycheck ist der Gestuerzte fuer
              // HK_STURZ Sekunden raus und taumelt danach mit HK_TAUMEL_TEMPO weiter.
              if(u.down)continue;
              const tempo=(230+(u.LAUFTEMPO-50)*0.70)*(u.taumeltBis>fsT?HK_TAUMEL_TEMPO:1);
              const t=weg/tempo;
              if(t<=PUCK_LAUF_FENSTER){ ankunft.set(u,t); erreichbar.push(u); }
            }
            if(erreichbar.length)kandidaten=erreichbar;
            else ankunft=null;
          }
          // Fable-Fund (Animations-Runde, 25.08.): der Rebound-Kampf loeste bisher rein
          // per Los auf — im Gedraenge sah man niemanden nach dem Ball greifen, weder
          // Gewinner noch Verlierer. Alle Kandidaten bekommen denselben lunge-Puls wie
          // ein Steal-Versuch (s. versucheSteal, selbes Muster), ausgeloest im selben
          // Frame wie der Feed-Text/das Outcome direkt darunter.
          for(const k of kandidaten)k.lunge=0.4;
          // Beim Bandenduell schiebt der Sieger den Gegner sichtbar weg. Kein neuer
          // Zustand: derselbe `taumeltBis`, den auch der Bodycheck setzt, nur kurz — der
          // Verlierer eines Bandenduells ist nicht am Boden, aber einen Moment aus dem
          // Gleichgewicht und deshalb langsamer.
          const duellVerloren=fsLive.reboundKampf.duell;
          // ZWEIKAMPF STATT LOSTOPF: gewichtetesLos() loste linear ueber den Rohwert — bei
          // realistischen Werten (etwa 73 gegen 60) sind das 55 zu 45, also praktisch ein
          // Muenzwurf zwischen einem sehr guten und einem mittelmaessigen Rebounder. Der
          // Nullpunkt liegt jetzt bei 20 statt bei 0 und die Differenz geht quadratisch ein:
          // 53² zu 40² = 64 zu 36. Immer noch kein Automatismus (der schwaechere gewinnt gut
          // jeden dritten Ball, wie es sich fuer ein Gerangel gehoert), aber der Unterschied
          // zwischen zwei Spielern ist im Boxscore jetzt zu sehen.
          // EINGRIFF (e) DES NBA2K-MODELLS — AUSBOXEN
          // (docs/design/battle-mode-nba2k-modell-plan.md §2 und §3e).
          //
          // Bis hierher kannte der Zweikampf keinen Stellungsvorteil der Verteidigung: er
          // sammelte alle Spieler im Greifradius ein und loste allein ueber ZWEITCHANCE.
          // Nachgemessen (60 Spiele) waren dadurch 46-51 % aller Rebounds OFFENSIV-
          // Rebounds. Real sind es ~26 % (NBA-Ligamittel, im NBA2K-Reverse-Engineering
          // mit ~74:26 bestaetigt) — das verteidigende Team steht beim Fehlwurf per
          // Konstruktion zwischen Schuetzen und Korb. Chris' Einschaetzung dazu: an
          // dieser Stelle "bricht am Ende das Gameplay", weil sich Offensiv-Rebounds
          // unrealistisch haeufen.
          //
          // ZWEI ACHSEN, DIE HIER SAUBER GETRENNT BLEIBEN MUESSEN:
          //   Achse 1  WIE VIELE Rebounds defensiv bzw. offensiv sind. Eine Eigenschaft
          //            des SPIELS, unabhaengig von der Teamstaerke — das ist REB_BOXOUT.
          //   Achse 2  WER sie holt, innerhalb eines Teams UND im Vergleich der Teams.
          //            Das ist losGewicht(ZWEITCHANCE) und bleibt unangetastet.
          // Weil REB_BOXOUT ein KONSTANTER Faktor auf einer Seite ist und losGewicht ein
          // wertabhaengiger Exponent auf allen Kandidaten, verschiebt er nur, aus welchem
          // Pool der Gewinner kommt — nicht, wer ihn innerhalb des Pools holt. Beide
          // Achsen werden dadurch gleichzeitig richtig statt gegeneinander.
          //
          // Genau darin gehen wir bewusst UEBER das Vorbild hinaus: bei 2K bekommt jedes
          // Team seinen Anteil pauschal, das Rating wirkt dort nur teamintern. Bei uns
          // entscheidet ZWEITCHANCE weiterhin auch im direkten Vergleich der Teams —
          // sonst koennte ein staerkeres Team nicht insgesamt dominieren (Chris' 95-%-Ziel).
          //
          // `f.vonSeite` ist die Seite, die geworfen hat; wer NICHT von dort kommt,
          // verteidigt und bekommt den Ausbox-Vorteil.
          // PUSTE IM GERANGEL (dritter und letzter Wirkungspfad). Wer leer ist, setzt sich
          // am losen Puck schlechter durch — dieselbe Idee wie beim Tempo, an derselben
          // Stelle wie der Ausbox-Vorteil und der Wettlauf-Term, und wie diese ein reiner
          // Faktor auf das Gewicht: er verschiebt NICHT, aus welchem Topf der Gewinner
          // kommt, sondern nur, wer ihn innerhalb des Topfes holt. Ohne Puste-Rezept ist
          // der Faktor exakt 1 und die Zeile rechnerisch nicht vorhanden.
          const pusteGewicht=(k)=>k.pusteMax>0?pusteFaktor(k,FB().puste.zweikampfMin):1;
          const gewinner=gewichtetesLosNach(kandidaten,
            k=>losGewicht(k.ZWEITCHANCE)*(k.side===f.vonSeite?1:REB_BOXOUT)
              *(ankunft?Math.exp(-(ankunft.get(k)||0)/PUCK_ANKUNFT_TAU):1)*pusteGewicht(k));
          gewinner.rebounds++;
          if(duellVerloren)for(const k of kandidaten)
            if(k!==gewinner&&k.side!==gewinner.side)k.taumeltBis=fsT+HK_DUELL_TAUMEL;
          const eigen=gewinner.side===f.vonSeite;
          feedRoutine(gewinner.side,gewinner.n+" holt "+(eigen?"den eigenen ":"den ")+art.wortRebound+".");
          // `offensiv` rein additiv fuer die Abnahme (s. basketballProbe): das reale
          // Verhaeltnis Defensiv- zu Offensiv-Rebound (~74:26, NBA-Liga-Mittel und im
          // NBA2K-Reverse-Engineering bestaetigt) ist eine Eigenschaft des SPIELS, nicht
          // der Teamstaerke — es muss unabhaengig davon stimmen, wer die Rebounds holt.
          // Ohne dieses Feld liess sich die Quote aus dem Protokoll nicht ablesen.
          logZug(gewinner.side,"rebound",{spieler:gewinner,offensiv:eigen});
          fsAktuell={spieler:null,verteidiger:null,passgeber:null,rebounder:gewinner};
          fsLive.reboundKampf=null;
          if(eigen){ ballUebernehmen(gewinner); fsLive.angriffSeit=0; }
          // Reihenfolge bewusst: naechsterAngriff() loescht fsLive.fastbreak bei jedem
          // Ballwechsel (Opus-Review-Fund #11) — startFastbreak muss danach kommen.
          else { naechsterAngriff(gewinner.side); startFastbreak(gewinner.side); }
        }
      }
    } else {
      const traeger=fsLive.ball.traeger;
      if(traeger){
        // Chris' Fund (25.08.): der Ball sass auf dem Kopf statt in der Hand. Ursache:
        // zeichneSprite() zeichnet Figuren mit dem Kopf bei y-46 und den Fuessen bei y+18
        // (Kommentar dort: "steht mit den Fuessen auf dem Schatten", Sprite ist 64px hoch)
        // — der Ball-Zeichenaufruf zieht seinerseits nochmal 26-35px von fsBall.y ab. Mit
        // dem alten y-18 landete der Ball also bei ~y-44 bis -53: praktisch am Kopf-Oberrand.
        // +18 setzt den gezeichneten Ballmittelpunkt auf ~y-8, Hueft-/Handhoehe zwischen
        // Kopf und Fuessen.
        // Dribbel-Bounce: Phase laeuft ueber denselben `dt` wie die restige Simulation
        // weiter (s. Kommentar bei BK_DRIBBEL_PERIODE oben). `alt`/`neu` sind die
        // Halbperioden-Indizes vor/nach diesem Tick — steigt der Index um mindestens
        // eins UND landet er auf einem ungeraden Wert, hat die sin-Kurve gerade ihren
        // Scheitel durchlaufen (Ableitung von steigend auf fallend, in Bildkoordinaten
        // "faellt nicht mehr, sondern hebt wieder ab") — exakt der Bodenkontakt-Frame.
        // Kein Pass/Wurf in der Luft (der laeuft ueber den `flug`-Zweig oben, gar nicht
        // hier hinein) — der Bounce gilt also nur fuer den wirklich gehaltenen Ball.
        const altT=fsLive.ball.dribbelT||0, neuT=altT+dt;
        fsLive.ball.dribbelT=neuT;
        const halbPeriode=BK_DRIBBEL_PERIODE/2;
        const altIdx=Math.floor(altT/halbPeriode), neuIdx=Math.floor(neuT/halbPeriode);
        // Das Aufprallgeraeusch gehoert zum Prellen eines Balls. Der Puck prellt nicht,
        // und das Geraeusch lief hier ungeschuetzt auch bei jedem Hockey-Ballbesitz.
        if(neuIdx!==altIdx&&(neuIdx%2)===1&&feldspielDisc==="basketball")bkSfx("ballaufprall.mp3",0.32);
        const dribbelPhase=(neuT%BK_DRIBBEL_PERIODE)/BK_DRIBBEL_PERIODE;
        // Der Puck prellt nicht — er gleitet am Schlaeger. Basketballs Dribbel-Huepfen
        // waere hier sofort als falsche Sportart zu erkennen.
        //
        // KURVENFORM (Fables Fund, 03.09., Pixelmessung der Bewegung): ein reiner
        // sin(phi*pi)-Bogen hat seinen "Knick" (harten Richtungswechsel) GENAU in der
        // Mitte (phi=0,5) und laeuft an den Endpunkten (phi=0/1) glatt aus — bei einem
        // Ball ist es umgekehrt. Am Boden (Bodenkontakt, phi=0,5) prallt er hart und
        // wechselt die Richtung schlagartig; an der Hand (phi=0/1, Abwurf/Fang) ist die
        // Bewegung weich, wie am Scheitel eines Wurfbogens. 1-|cos(phi*pi)| hat genau
        // diese Form: glatter Scheitel (Ableitung 0) bei phi=0/1, harter Knick bei
        // phi=0,5 — Boden und Hand tauschen die Rollen gegenueber dem alten sin-Bogen.
        const dribbelDip=istHockey()?0:(1-Math.abs(Math.cos(dribbelPhase*Math.PI)))*BK_DRIBBEL_AMPLITUDE;
        fsBall={sichtbar:true,x:traeger.x,y:traeger.y+(istHockey()?26:18)+dribbelDip,traegerId:traeger.id};
        // HOCKEY (28.11.): ein gefuehrter Puck steht in der Anzeige nie im Netz (s. hkAusDemNetz()).
        if(istHockey()&&hkSchussBildAn){ const p=hkAusDemNetz(fsBall); fsBall.x=p.x; fsBall.y=p.y; }
        // ALLE Decker des Ballfuehrers duerfen es versuchen, nicht nur der erste.
        //
        // Hier stand `find(v=>v.deckt===traeger)` — genau EIN Verteidiger, egal wie viele
        // den Mann tatsaechlich decken. Bei gleicher Spielerzahl ist das dasselbe (jeder
        // Angreifer hat genau einen Decker), in Ueberzahl aber nicht: seit die
        // ueberzaehligen Verteidiger zugeteilt werden (s. zuordneDeckung), stehen bei
        // sechs gegen einen alle sechs am Ballfuehrer — und trotzdem versuchte nur einer
        // einen Steal. Gemessen fielen die Ballverluste eines Einzelspielers dadurch auf
        // 1,1 je Spiel gegen 20,8 bei voller Besetzung: wer allein antritt, kann nicht
        // angespielt und deshalb auch nicht abgefangen werden, und der einzige verbliebene
        // Verlustweg war lahmgelegt.
        //
        // `decker` bleibt fuer die ANZEIGE der erste (fsAktuell zeigt einen Gegenspieler,
        // nicht sechs); der Steal-Versuch laeuft jetzt ueber alle, jeder mit eigener
        // Abklingzeit und eigener Reichweitenpruefung. Bei gleicher Spielerzahl ist das
        // zeichenweise das alte Verhalten.
        const deckerAlle=FSTEAM[1-traeger.side].filter(v=>v.deckt===traeger);
        const decker=deckerAlle[0]||null;
        fsAktuell={spieler:traeger,verteidiger:decker,passgeber:null,rebounder:null};
        const erzwingen=fsLive.angriffSeit>((LIVE()||{}).schussuhr||SCHUSSUHR_BASKETBALL);
        if(erzwingen||traeger.reevBall<=0)entscheideBallaktion(traeger,art,erzwingen);
        // BASKETBALL-STEAL-KALIBRIERUNG (02.10.): kuerzere Reichweite nur fuer Basketball,
        // s. BK_STEAL_REICHWEITE oben — Hockeys Stockcheck behaelt STEAL_REICHWEITE (45 px).
        const stealReichweite=feldspielDisc==="basketball"?BK_STEAL_REICHWEITE:STEAL_REICHWEITE;
        for(const v of deckerAlle){
          if(fsLive.ball.traeger!==traeger)break;
          if(v.stealCd<=0&&dist(v,traeger)<stealReichweite)versucheSteal(v,traeger,art);
        }
        // BASKETBALL-REGEL "DEFENSE" (B3): wer gerade hilft (Hilfe-Fenster, v. a. die Help Defense), greift am Ball mit zu.
        if(bbR&&bbR.hilfeSteal)for(const v of FSTEAM[1-traeger.side]){
          if(fsLive.ball.traeger!==traeger)break;
          if(v.deckt===traeger||!(v.hilfeBis>fsT))continue;
          if(v.stealCd<=0&&dist(v,traeger)<stealReichweite)versucheSteal(v,traeger,art);
        }
      }
    }

    // Loeste dieser Tick gerade ein Foul aus (loeseFlugAuf -> starteFreiwuerfe), steht die
    // Phase schon — dann keine Manndeckung mehr zuteilen, sonst zieht sie die Spieler im
    // selben Bild noch einmal auf ihre Gegenspieler statt auf die Freiwurf-Plaetze.
    if(fsLive.phase!=="freiwurf")zuordneDeckung(false);
    bewegeSchiri(dt);
    bewegeSpielerLive(dt);
  }

  // Lockere Ruheformation nahe der eigenen Grundlinie — kein starres Band aus sechs
  // Figuren. `n` ist die Teamgroesse, `i` der Index in fixer Reihenfolge (SQUAD-Reihenfolge
  // bleibt stabil, damit niemand bei jedem Frame den Platz wechselt).
  //
  // Spielrichtung LINKS↔RECHTS (Grundlinie/Korb liegen auf der X-Achse), nicht oben↔unten
  // — echte Sportfelder werden so gezeigt (Fernsehperspektive), und der Court war vorher
  // hochkant in einen Canvas gepresst, der selbst breit ist (1240×470) statt tief.
  function fsIdlePos(side,i,n){
    const basisX=side===0?W*0.32:W*0.68;
    const hoehe=H*0.46;
    const t=n>1?i/(n-1):0.5;
    const bogen=Math.abs(t-0.5)*W*0.05;
    return {x:basisX+bogen*(side===0?1:-1), y:H/2-hoehe/2+hoehe*t};
  }

  // Ein Zug ist aktiv: seine Teilnehmer bewegen sich vom Ruheplatz zum GEGNERISCHEN
  // Korb hin (man greift dort an, wo der andere verteidigt), Verteidiger und Rebounder
  // eingeschlossen. `naeher` 0..1 kommt aus der Zug-Phase.
  function fsAktivPos(u,naeher){
    const korbX=u.side===0?W*0.90:W*0.10;
    const startX=u.side===0?W*0.32:W*0.68;
    const seitlich=(u.id%2?1:-1)*22;
    return {x:startX+(korbX-startX)*naeher, y:H/2+seitlich};
  }

  // SPIELZUEGE bekommen keine eigenen Positions-Sonderfaelle, sondern zeigen auf drei
  // wiederverwendbare Choreografie-Primitive (docs/ARENA_INTERAKTION_KONZEPT.md). Jede
  // kuenftige Disziplin mappt ihre benannten Zuege darauf, statt eine eigene Bahn zu
  // schreiben. PLATZHALTER-Amplituden, wie alles hier.
  function fsSzDef(e){
    if(!e||!e.zug)return null;
    const art=FB();
    return (art.spielzuege&&art.spielzuege[e.zug])||null;
  }

  function fsLerpPositionen(dt){
    const e=fsAktuell;
    const phase=(e&&fsAktMax>0)?Math.min(1,Math.max(0,1-fsAkt/fsAktMax)):0;
    const k=Math.min(1,dt*5);
    const szDef=fsSzDef(e);
    FSTEAM.forEach((team,side)=>team.forEach((u,i)=>{
      let ziel=fsIdlePos(side,i,team.length);
      if(e){
        const aktiv=u===e.spieler||u===e.verteidiger||u===e.passgeber||u===e.rebounder;
        if(aktiv)ziel=fsAktivPos(u,Math.min(1,phase*1.5));
      }
      if(!u.x&&!u.y){u.x=ziel.x;u.y=ziel.y;}
      u.x+=(ziel.x-u.x)*k; u.y+=(ziel.y-u.y)*k;
      // Alley-Oop: der Finisher hebt im letzten Phasendrittel sichtbar ab, statt
      // bodennah zum Korb zu laufen — trifft dort auf den Ball, kontrolliert ihn nie.
      u.hop=(szDef&&szDef.choreo==="hochpass"&&u===e.spieler&&phase>0.66)
        ? Math.sin(((phase-0.66)/0.34)*Math.PI)*28 : 0;
      // Screen Pass: der Ballfuehrer schlaengelt sich seitlich durch, statt geradeaus
      // zu laufen — reine Render-Auslenkung, nicht Teil seiner echten Zielposition.
      // Seitlich heisst jetzt quer zur Spielrichtung, also auf der Y-Achse.
      u.wobbleY=(szDef&&szDef.choreo==="flachpass-lauf"&&u===e.spieler)
        ? Math.sin(phase*Math.PI*2.4)*16 : 0;
    }));
    if(e){
      const von=e.passgeber||e.spieler, nach=e.art==="steal"?e.verteidiger:e.spieler;
      let bx,by;
      if(szDef&&szDef.choreo==="hochpass"){
        // Der Ball fliegt in EINEM hohen Bogen direkt zum Korb, nicht erst zum
        // Mitspieler — der Finisher wird ihn nie kontrollieren, nur aus der Luft
        // versenken (oder eben nicht, beim verpatzten Versuch). Der Bogen selbst
        // bleibt eine Bildschirm-Hoehe (Y), unabhaengig von der Spielrichtung (X).
        const korbX=nach.side===0?W*0.90:W*0.10;
        bx=von.x+(korbX-von.x)*phase; by=von.y+(H/2-von.y)*phase-Math.sin(phase*Math.PI)*90;
      } else if(szDef&&szDef.choreo==="flachpass-lauf"){
        // Kurzer, flacher Pass frueh in der Phase, danach "traegt" der Laeufer den
        // Ball mit — die Ballbahn folgt seiner (bereits verwackelten) Position.
        const p2=Math.min(1,phase/0.3);
        bx=von.x+(nach.x-von.x)*p2; by=von.y+(nach.y-von.y)*p2;
        if(phase>0.3)by+=(nach.wobbleY||0);
      } else {
        bx=von.x+(nach.x-von.x)*phase; by=von.y+(nach.y-von.y)*phase;
        // Weitpass-lauf (Deep Ball) bekommt denselben linearen Grundpfad wie ein
        // normaler Pass, nur einen deutlich hoeheren Bogen — der lange, hohe Ball.
        const bogen=(szDef&&szDef.choreo==="weitpass-lauf")?75:(e.art==="treffer"?36:0);
        by-=Math.sin(phase*Math.PI)*bogen;
      }
      fsBall={sichtbar:true,x:bx,y:by};
    } else fsBall={sichtbar:false,x:0,y:0};
  }

  function stepFeldspiel(dt){
    if(HS)return stepHockeyShootout(dt); // HOCKEY-SHOOTOUT (29.11.)
    if(BD)return stepDreier(dt); // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(GF)return stepGoalline(dt); // FOOTBALL-GOAL-LINE-STAND (30.11.)
    if(LIVE())return stepFeldspielLive(dt);
    if(done){fsLerpPositionen(dt);return;}
    fsT+=dt;
    for(const team of FSTEAM)for(const u of team)if(u.lunge>0)u.lunge=Math.max(0,u.lunge-dt);
    fsAkt-=dt;
    if(fsAkt<=0 && fsZeiger<fsZuege.length){
      const e=fsZuege[fsZeiger++];
      fsAktuell=e;
      e.spieler.lunge=0.5;
      if(e.passgeber)e.passgeber.lunge=0.3;
      if(e.rebounder)e.rebounder.lunge=0.35;
      const art=FB();
      const szDef=fsSzDef(e);
      let txt;
      if(e.art==="steal")txt=e.verteidiger.n+" erobert den Ball — "+art.wortAbwehr+".";
      else {
        // Ein Spielzug-Versuch bekommt seinen eigenen Ansagetext statt des Pass-Prefix
        // — auch bei Fehlschlag: ein verpatzter Alley-Oop, den der Verteidiger
        // wegblockt, ist von selbst dramatisch.
        const vor=szDef?szDef.label+"-Versuch: ":(e.passgeber?e.passgeber.n+" passt zu "+e.spieler.n+" — ":"");
        if(e.art==="treffer")
          txt=szDef ? vor+szDef.text(e.passgeber,e.spieler)+" — +"+e.punkte+"!"
                    : vor+e.spieler.n+" trifft"+(e.fern?" von weit draußen":"")+" — +"+e.punkte+".";
        else if(e.art==="rebound")txt=vor+e.rebounder.n+" holt den "+art.wortRebound+".";
        else txt=vor+e.verteidiger.n+" verhindert den Abschluss — "+art.wortBlock+".";
      }
      feed(e.seite,txt,e.art==="treffer",undefined,szDef?"spielzug":e.fern?"dreier":istHockey()?"tor":"korb");
      if(e.art==="treffer"){
        // Groesserer, laenger stehender Jubel-Text bei einem gelungenen Spielzug — das
        // "noch mehr Jubel bei was Besonderem", das Chris fuer die Zuschauer wollte.
        const gross=!!(szDef&&(szDef.jubel==="gross"||szDef.jubel==="riesig"));
        schwebe({x:0,y:0,txt:(szDef?szDef.label.toUpperCase()+" ":"")+"+"+e.punkte,
          life:gross?1.7:1,crit:true,_spieler:e.spieler.id,_gross:gross});
      }
      fsAktMax=art.zugDauer; fsAkt=fsAktMax;
    }
    if(fsZeiger>=fsZuege.length)done=true;
    fsLerpPositionen(dt);
  }

  // BROADCAST-BUG-KONTEXTZEILE (docs/design/broadcast-optik-feldspiel-27-09.md Abschnitt 3,
  // Q1 -- Klasse A, reine Anzeige): Periode + Restzeit ABWAERTS (die einzige Konvention, die
  // NBA/NHL/NFL alle drei teilen und die #clock heute verletzt, s. dortige Begruendung 3),
  // dazu ein disziplineigener Zusatz. Liest ausschliesslich bereits vorhandenen Live-Zustand
  // (fsLive/FSTEAM/fsZuege), ruft KEIN rr() und schreibt nichts in den Simulationszustand
  // zurueck -- bit-identisch zu miss-alle-disziplinen.mjs vorher/nachher.
  //
  // UHR-SKALA (Frage 9.1 derselben Recherche, Voreinstellung uebernommen): Sim-Sekunden statt
  // einer NFL-Hochrechnung, weil `fkUhrSkala()` (Football-P1, PR #1037) auf diesem Branch noch
  // nicht existiert -- Football bekommt hier bewusst nur die im Bauplan vorgesehene
  // "Kurzfassung", die echte NFL-Uhr kommt mit/nach #1037.
  function feldspielRestzeitAbwaerts(){
    const L=LIVE();
    if(!L||!fsLive)return null;
    // `fsLive.viertel` ist bereits die AKTUELLE Periodenzahl, 1-basiert (Startwert 1, s.
    // fsLive-Initialisierung; starteViertelpause() zaehlt beim Wechsel selbst hoch) -- kein
    // zweites +1 hier, sonst zeigt die Kontextzeile eine Periode zu frueh (fuenf Sekunden in
    // Periode 1 stuenden sonst schon als "Q2" da).
    const periodeNr=Math.min(fsLive.viertel,L.perioden);
    // Waehrend der Viertel-/Drittelpause zeigt fsLive.viertel bereits die KOMMENDE Periode
    // (s. starteViertelpause: `fsLive.viertel=zuEnde+1`), obwohl die Simulationsuhr noch auf
    // dem alten Stand steht -- ohne diese Abfrage wuerde die Restzeit hier fuer einen
    // Wimpernschlag fast eine ganze Periode weit "voll" anzeigen. 0:00 waehrend der Pause ist
    // die ehrlichere Anzeige (die Pause selbst zeigt ohnehin ihr eigenes Countdown-Overlay).
    const periodeLabel=(L.periodeWort==="Drittel")?(periodeNr+". Drittel"):("Q"+periodeNr);
    if(fsLive.viertelpause)return periodeLabel+" · 0:00";
    // UHR-SKALIERUNG (Broadcast-Audit Runde 2, Punkt 10, 30.09.): `restRoh` stand bisher
    // direkt als Sekunden da, obwohl `L.periodenDauer` SIMULATIONSSEKUNDEN sind (s.
    // ZEIT_DEHNUNG.hockey-Kommentar: "240 s Simulationszeit werden ... zu rund 8 Minuten
    // Zuschauzeit") -- Kampf/Bahn skalieren ihre Uhr laengst mit `zeitFaktor()`
    // (s. updateHud()/updateHudBahn()), diese Periodenuhr tat es nicht. Bei
    // ZEIT_DEHNUNG.hockey=2 tickte sie dadurch nur halb so schnell wie die Sendezeit ablief.
    const restRoh=fsLive.viertel*L.periodenDauer-fsT;
    if(restRoh<0){
      // BROADCAST-PAKET A, PUNKT 2 (06.10.): hier stand bis eben ein "+0:07"-Nachspielzeit-
      // Ueberlauf, der (anders als der Name "Nachspielzeit" nahelegt) auch MITTEN in der
      // letzten Periode auftauchte, sobald `naechsterAngriff()`s Viertelgrenzen-Pruefung ab
      // der letzten Periode nicht mehr greift (s. Kommentar dort: "greift nur VOR der letzten
      // Periode") -- ein laufendes Spiel zeigte also "Q1 · +0:05" mitten im ersten Viertel
      // eines verlaengerten letzten Drives, nicht nur am echten Spielende. Gefordert ist eine
      // saubere "0:00" plus ein kontextueller Zusatz statt der verwirrenden Pluszeit, und bei
      // komplett beendetem Spiel (`done`, von stepFeldspielLive() gesetzt) eine klare
      // Abschlussanzeige statt irgendeiner Restzeit-Zahl. Reine Anzeige-Fallunterscheidung --
      // `fsT`/`fsLive`/`done` werden nur gelesen, nichts wird in die Simulation zurueckgeschrieben.
      if(done)return periodeLabel+" · Ende";
      const zusatz=istFootball()?"Drive läuft aus":istHockey()?"Schlussphase":"letzter Angriff";
      return periodeLabel+" · 0:00 · "+zusatz;
    }
    if(done)return periodeLabel+" · Ende";
    const restSek=Math.floor(restRoh*zeitFaktor());
    return periodeLabel+" · "+Math.floor(restSek/60)+":"+String(restSek%60).padStart(2,"0");
  }
  // B1 -- SHOT-CLOCK (Basketball, A, Prio 1): `null` waehrend Freiwurf/Viertelpause/nach
  // Spielende, sonst die Restzeit bis zum erzwungenen Abschluss. Dieselbe Formel treibt die
  // Bug-Ziffer UND die kleine Box hinter dem Angriffskorb (zeichneShotClock unten) -- eine
  // Quelle statt zwei.
  function basketballSchussuhrRest(){
    if(feldspielDisc!=="basketball"||!fsLive||done)return null;
    if(fsLive.phase==="freiwurf"||fsLive.viertelpause)return null;
    const voll=(LIVE()||{}).schussuhr||SCHUSSUHR_BASKETBALL;
    return Math.max(0,voll-fsLive.angriffSeit);
  }
  const fmtSchussuhr=(rest)=>rest<5?rest.toFixed(1):String(Math.ceil(rest));
  // H1 -- POWER-PLAY-UHR (Hockey, A, Prio 1 = Review-T0): welche Seite gerade in Ueberzahl
  // spielt und wie lange noch, aus `u.strafeBis` je Team hergeleitet -- "Zustand.
  // max(u.strafeBis) - fsT je Seite" laut Bauplan. Sitzen beide Teams gleichzeitig in
  // Unterzahl (seltener Sonderfall bei sich ueberschneidenden Strafen), zeigt keine Seite
  // einen Vorteil an, statt eine der beiden willkuerlich zu bevorzugen.
  function hockeyPPInfo(){
    if(!istHockey()||!fsLive)return null;
    for(const seite of [0,1]){
      const gegnerAktiv=FSTEAM[1-seite].filter(u=>u.strafeBis>fsT);
      if(!gegnerAktiv.length)continue;
      if(FSTEAM[seite].some(u=>u.strafeBis>fsT))continue;
      return {seite, rest:Math.max(...gegnerAktiv.map(u=>u.strafeBis))-fsT, fuenfDrei:gegnerAktiv.length>=2};
    }
    return null;
  }
  // H2 -- SCHUESSE AUFS TOR (Hockey, A, Prio 1): "die naheliegende Summe saves+gegentore
  // zaehlt Schuesse aufs LEERE Tor nicht" (Bauplan-Falle) -- deshalb aus dem Protokoll
  // `fsZuege[0..fsZeiger]` gezaehlt, nicht aus den Torwartfeldern. Ein Torwart-"block"
  // (Parade/Halten) zaehlt als Schuss aufs Tor, ein Feldspieler-"block" (Schussblock VOR dem
  // Tor) nicht -- beide tragen denselben `art`-Namen, unterschieden ueber
  // `verteidiger.torwart`. Reine Lesung des bereits geschriebenen Protokolls, kein rr().
  function hockeySOG(seite){
    if(!fsLive)return 0;
    let n=0;
    for(let i=0;i<fsZeiger;i++){
      const z=fsZuege[i];
      if(z.art==="treffer"&&z.seite===seite)n++;
      else if(z.art==="block"&&z.verteidiger&&z.verteidiger.torwart&&z.spieler&&z.spieler.side===seite)n++;
    }
    return n;
  }
  // B2 -- "LAUF"-GRAFIK (Basketball, A, Prio 2, docs/design/broadcast-optik-feldspiel-27-09.md
  // Abschnitt 4): wie viele Punkte eine Seite gerade IN FOLGE erzielt hat, ohne dass der
  // Gegner dazwischen getroffen hat. Reine Lesung von `fsZuege[0..fsZeiger]` (Bauplan-
  // Zustand: "Aus dem Protokoll fsZuege[0..fsZeiger] (Punkte je Seite in Folge)"), kein
  // rr(), keine Rueckschreibung. `basketballLaufRoh` liefert den rohen Lauf unabhaengig von
  // der Anzeigeschwelle (fuer den Feed-Trigger in loeseFlugAuf, der die 8-Punkte-Grenze
  // selbst prueft); `basketballLaufInfo` ist die HUD-Fassung ab 8 Punkten (Bauplan: "sobald
  // eine Seite >= 8 Punkte ohne Gegenpunkte erzielt").
  function basketballLaufRoh(){
    if(feldspielDisc!=="basketball")return null;
    let seite=null, punkte=0;
    for(let i=0;i<fsZeiger;i++){
      const e=fsZuege[i];
      if(e.art!=="treffer")continue;
      if(seite===e.seite)punkte+=e.punkte; else { seite=e.seite; punkte=e.punkte; }
    }
    return seite==null?null:{seite,punkte};
  }
  function basketballLaufInfo(){
    const roh=basketballLaufRoh();
    return roh&&roh.punkte>=8?roh:null;
  }
