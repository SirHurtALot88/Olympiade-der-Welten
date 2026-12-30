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
      if(hkVm){ const z=hkVmZiel(u); if(z){ zx=z.x; zy=z.y; } }   // 34-06: liegt bzw. wird an die Bande gezogen
      if(fbVm&&!GF&&fbVmRaus(u)){ const z=fbVmAbseits(u); zx=z.x; zy=z.y; }   // 33-06: ausgeschieden, an der Seitenlinie
      if(u.taumeltBis>fsT)tempoMul*=HK_TAUMEL_TEMPO;
      // PUSTE AUFS TEMPO (Chris: „oder langsamer wird"). Dieselbe Bauform wie `leer`/`nerv`
      // in tempoVon auf der Bahn: ein Faktor, der bei vollem Vorrat exakt 1 ist und bei
      // leerem auf `tempoMin` faellt. Ohne Puste-Rezept gibt pusteFaktor 1 zurueck und die
      // Zeile ist rechnerisch nicht vorhanden.
      if(u.pusteMax>0)tempoMul*=pusteFaktor(u,FB().puste.tempoMin);
      // HOCKEY DIRTY SPORT (34-04): wer im Streit steckt oder hinfaehrt, hat genau dieses eine Ziel.
      if(hkDs&&istHockey()){ const z=hkDsZiel(u); if(z){ zx=z.x; zy=z.y; tempoMul=z.tempo; } else tempoMul*=hkDsAtemTempo(u); }
      if(bbDs){ const z=bbDsZiel(u); if(z){ zx=z.x; zy=z.y; tempoMul=z.tempo; } }   // 34-05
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
      if(bbDsAn())bbDsTakt(dt);   // 34-05: Gerangel nach dem Pfiff
      if(!bbDsHalt(dt))stepFreiwurfPhase(dt);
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
      if(hkDs)hkDsPause(); // 34-04
      if(bbDs)bbDsPause(); // 34-05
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
    if(fbDsHaelt()){ fbDsHaltSchritt(dt); return; }   // 33-04: Streit nach dem Pfiff, die Uhr steht
    if(hkVmHaelt()){ hkVmHaltSchritt(dt); return; }   // 34-06: Verletzung, die Uhr steht
    if(fbVmHaelt()){ fbVmHaltSchritt(dt); return; }   // 33-06: Verletzung im Football, die Uhr steht
    fsT+=dt;
    hkVmTakt(); // 34-06
    fbVmTakt(); // 33-06
    if(hkDsAn()&&istHockey()&&!HS)hkDsTakt(dt); // HOCKEY DIRTY SPORT (34-04)
    if(bbDsAn()&&!done&&fsT<(spieldauerVon(feldspielDisc)||SPIELDAUER_BASKETBALL)){ bbDsTakt(dt); if(fsLive.phase!=="laufend"){ bewegeSpielerLive(dt); return; } } // BASKETBALL DIRTY SPORT (34-05)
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
      // Q3 (20.12.): Schlusston je Disziplin -- der Basketball-Buzzer gehoert nur Basketball; Hockey und Football
      // (gleicher Feldspiel-Kern) pfeifen ab ueber den Katalogeintrag `pfiff` ihrer Disziplin. Nur Ton, keine Wertung.
      if(feldspielDisc==="basketball")bkSfx("buzzer.mp3",0.8); else sfx(feldspielDisc,"pfiff",0.8);
      bkLoopStop();
      // Fable-Fund (Runde 2, 25.08.): das Spiel endete kommentarlos — der Feed hoerte
      // mitten im Ballbesitz auf, ohne je Sieger oder Endstand zu nennen. finish()/
      // renderEndstand() sind Kampf-spezifisch (K/T/B/CC/H/S-Spalten, "wer hat mehr
      // Ueberlebende") und passen nicht auf Basketballs Punktestand — deshalb hier keine
      // Weiterleitung dorthin, sondern eine eigene, einfache Ansage im Feed. Scoreboard
      // und Wertung-Panel bleiben ohnehin sichtbar (kein Tab-Wechsel beim Spielende).
      const sieger=fsPunkte[0]>fsPunkte[1]?VEREIN[0].name:fsPunkte[1]>fsPunkte[0]?VEREIN[1].name:null;
      feed(fsPunkte[0]>fsPunkte[1]?0:fsPunkte[1]>fsPunkte[0]?1:null,(sieger?"Schlusssirene — "+sieger+" gewinnt ":"Schlusssirene — Unentschieden ")
        +fsPunkte[0]+":"+fsPunkte[1]+".",true,undefined,"endstand");
      return; }
    // FOOTBALL: eigene Zustandsmaschine statt der Basketball/Hockey-Dribbel-/Pass-
    // Entscheidungskette darunter (entscheideBallaktion & Co. — strukturell auf
    // kontinuierlichen Ballbesitz zugeschnitten, s. Kommentar am FOOTBALL-Block oben).
    // Die Spieluhr (fsT) und die Spielende-Erkennung direkt darueber gelten unveraendert
    // fuer Football mit — nur der Rest von stepFeldspielLive wird uebersprungen.
    if(istFootball()){ footballLiveSchritt(dt); return; } // Snap-/Kickoff-Phasen: footballLiveSchritt() (33-02)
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
        if(bbDs&&beideSeiten)bbDsRebound(nah);   // 34-05: Ellbogen unterm Korb
        if(duell)feedRoutine(f.vonSeite,"Zweikampf an der Bande — sie kämpfen um den Puck!");
        else if(nah.length>1)feedRoutine(f.vonSeite,"Kampf um den "+art.wortRebound+"!");
      }
      if(fsLive.reboundKampf){
        fsLive.reboundKampf.t+=dt;
        if(!nah.length){ fsLive.reboundKampf=null; } // Ball wieder ausser jeder Reichweite gerollt
        else if(fsLive.reboundKampf.t>=fsLive.reboundKampf.dauer){
          const jetzt=[...FSTEAM[0],...FSTEAM[1]].filter(u=>dist(u,f)<GREIF_REICHWEITE&&!fsDsGebunden(u));
          let kandidaten=jetzt.length?jetzt:nah;
          // WETTLAUF UM DEN LOSEN PUCK (Hockey), Begruendung bei PUCK_LAUF_FENSTER.
          // `ankunft` bleibt ausserhalb von Hockey null, dann ist das Gewicht unten
          // Zeichen fuer Zeichen das alte — Basketball darf sich hier nicht bewegen.
          let ankunft=null;
          if(istHockey()){ const w=hockeyPuckWettlauf(f); if(w){ kandidaten=w.kandidaten; ankunft=w.ankunft; } } // 31-04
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
            // BASKETBALL-REGEL "RANG" (07.12.): Exponent bbRang.rebKappa statt LOS_KAPPA; ohne die Regel unveraendert.
            k=>losGewicht(bbRebWert(k),bbRang?bbRang.rebKappa:undefined)*(k.side===f.vonSeite?1:REB_BOXOUT)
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
          if(v.stealCd<=0&&dist(v,traeger)<stealReichweite&&!fsDsGebunden(v))versucheSteal(v,traeger,art);
        }
        // BASKETBALL-REGEL "DEFENSE" (B3): wer gerade hilft (Hilfe-Fenster, v. a. die Help Defense), greift am Ball mit zu.
        if(bbR&&bbR.hilfeSteal)for(const v of FSTEAM[1-traeger.side]){
          if(fsLive.ball.traeger!==traeger)break;
          if(v.deckt===traeger||!(v.hilfeBis>fsT))continue;
          if(v.stealCd<=0&&dist(v,traeger)<stealReichweite&&!bbDsGebunden(v))versucheSteal(v,traeger,art);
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
