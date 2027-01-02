  // =====================================================================================
  // HUD-SYSTEM (17.11., docs/design/hud-system-17-11.md). Ein Broadcast-HUD fuer alle zwanzig
  // Disziplinen, das eine Disziplin nur KONFIGURIERT statt neu baut: Kopfleiste (Scorebug mit
  // Wappen, Stand, Uhr, Zusatzfeld, Lauf-Marke, Momentum), Dock (Spielerleisten + Spielverlauf mit
  // Filter), Spielerkarte, Highlight-Einblender, Bedienleiste mit Tastenkuerzeln. Optik: die
  // Tokens/Bauteile aus dem Basketball-Mockup (docs/design/basketball-ui-mockup-17-11.md), CSS-Block
  // "HUD-SYSTEM" in battle-mode.css, Elemente #hudKopf/#hudDock/#hudKarte/#hudEinblender/#hudBedien
  // in battle-mode.html.
  //
  // GEZEIGT = GEBUCHT. Jede Zahl liest eine Quelle, die die Wertung ohnehin fuehrt: Stand = fsPunkte
  // (dieselbe Zahl wie #score), Spielerwerte = wertungVon(disc).zeilen() (dieselbe Zeile wie die
  // Wertungstabelle, fsBisher()), Spielverlauf = fsZuege[0..fsZeiger], Lauf = basketballLaufInfo(),
  // Einblender = die big-Ereignisse aus feed() (derselbe Pfad wie der alte Callout). Nichts hier ruft
  // rr(), nichts schreibt in Spieler-/Laeuferobjekte; eigener Zustand nur in Modulvariablen (Zeit-
  // stempel des Verlaufs, gewaehlter Spieler, Filter). Alles hinter der document-Pruefung: der
  // Node-Motor des Wertungs-Fingerabdrucks laeuft daran vorbei.
  //
  // PROFILE. Nur ein Profil mit status:"fertig" schaltet das HUD ein und ersetzt das alte HUD dieser
  // Disziplin (Kopfzeile .scoreline/.hpbars, #bbug, Lauf-Band, Callout, Kaderleiste). Jedes Skelett
  // nennt schon die Datenquellen, aus denen sein Roll-out lesen wird; bis dahin behaelt die Disziplin
  // ihr altes HUD unveraendert. Schalter fuer Vergleichsbilder: window.__arena.hudSystem(false).
  // -------------------------------------------------------------------------------------
  const HUD_KOMPONENTEN=["scorebug","momentum","lauf","dock","karte","verlauf","einblender","bedien"];
  const HUD_SKELETT=(chassis,quellen,extra)=>Object.assign({status:"skelett",chassis,quellen},extra||{});
  const HUD_PROFIL={
    basketball:{status:"fertig",chassis:"feldspiel",titel:"Basketball",
      komponenten:HUD_KOMPONENTEN,
      ersetzt:["kopfzeile","bbug","lauf-band","callout","kaderleiste"],
      quellen:{stand:"fsPunkte (= #score, updateHudFeldspiel)",uhr:"feldspielRestzeitAbwaerts()",
        zusatz:"basketballSchussuhrRest()",ballbesitz:"fsLive.amBall, fsLive.ball.traeger",lauf:"basketballLaufInfo()",
        momentum:"fsZuege art=treffer im Uhrfenster",spieler:"wertungVon(disc).zeilen() (fsBisher)",
        verlauf:"fsZuege[0..fsZeiger]",einblender:"feed(big) -> callout()"},
      // DATEN-ADAPTER: alles, was die Bauteile lesen, als Funktion -- eine neue Disziplin tauscht nur diese.
      daten:{
        stand:()=>[fsPunkte[0]||0,fsPunkte[1]||0],
        uhr:()=>hudUhrFeldspiel(),
        zusatz:()=>{ const r=basketballSchussuhrRest(); return r==null?null:{txt:fmtSchussuhr(r),eng:r<5}; },
        ballbesitz:()=>fsLive&&!done?fsLive.amBall:null,
        ballTraegerId:()=>(!done&&fsLive&&fsLive.ball&&fsLive.ball.traeger)?fsLive.ball.traeger.id:null,
        lauf:()=>basketballLaufInfo(),
        fouls:()=>{ const m=new Map(); for(const [id,st] of fsBisher().spieler)m.set(id,st.fouls||0); return m; },
        einblenderStat:(u)=>{ const st=fsBisher().spieler.get(u.id); return st?st.punkte+" PKT · "+st.feldwuerfeTreffer+"/"+st.feldwuerfe+" FG"+(st.assists?" · "+st.assists+" AST":""):""; }
      },
      zusatzTitel:"Schussuhr",
      kern:"pkt",leiste:["reb","ast"],karte:["pkt","reb","ast","stl","blk","to","fg","fgp","imp"],
      nullStrich:["fg","fgp","imp"],foulsGrenze:5,momentumFensterUhrSek:60,
      einblenderSchuetze:["dreier","dunk","spielzug","fuehrungswechsel","undEins"],
      verlaufArten:{treffer:"korb",foul:"foul",steal:"abwehr",block:"abwehr",turnover:"abwehr"},
      verlaufFilter:[["alle","Alle"],["korb","Körbe"],["foul","Fouls"],["abwehr","Abwehr"]],
      verlauf:{
        text:(e)=>hudVerlaufTextBasketball(e),
        label:(e)=>e.art==="treffer"?(e.punkte===1?"FW +1":"+"+e.punkte):e.art==="foul"?"Foul":e.art==="steal"?"Steal":e.art==="block"?"Block":"TO",
        gross:(e)=>(e.art==="treffer"&&!e.freiwurf&&(e.punkte===3||e.tier==="dunk"))||(e.art==="foul"&&!!e.undEins),
        // Ein Foul gehoert der Seite des Gefoulten (sie bekommt die Freiwuerfe) -- im Verlauf aber in
        // der Farbe des Foulenden, damit die Zeile zur Leiste mit den Foul-Marken passt.
        seite:(e)=>(e.art==="foul"||e.art==="steal"||e.art==="block")?(e.verteidiger?e.verteidiger.side:e.seite):e.seite,
        mom:(e)=>e.art==="treffer"?{seite:e.seite,gew:e.punkte}:null},
      momentumTitel:(pk,sek)=>"Momentum: "+pk[0]+" : "+pk[1]+" Punkte in den letzten "+sek+" Sekunden Spielzeit"},
    // HOCKEY (Welle 1, 17.11.). Chassis wie Basketball: dieselben Bauteile, andere Quellen. Stand = Tore
    // (fsPunkte), Uhr = Drittel + Restzeit, Zusatzfeld = Power-Play-Uhr (hockeyPPInfo(), auf Sendezeit
    // skaliert wie die Periodenuhr), Teamfeld = Schuesse aufs Tor (hockeySOG(), aus fsZuege gezaehlt),
    // Leisten = Tore/Vorlagen/Schuesse (Torwart: Paraden/Gegentore/Fangquote), Strafbank-Marke je Spieler
    // aus u.strafeBis, Verlauf = Tore/Strafen/Paraden/Blocks/Checks aus fsZuege, Einblender = feed(big) "tor"
    // und "torwartRaus". Momentum = Schuesse aufs Tor im Fenster (Hockey-Tore sind zu selten fuer ein
    // Tore-Momentum).
    hockey:{status:"fertig",chassis:"feldspiel",titel:"Hockey",
      komponenten:HUD_KOMPONENTEN,
      ersetzt:["kopfzeile","bbug","lauf-band","callout","kaderleiste"],
      quellen:{stand:"fsPunkte (= #score)",uhr:"feldspielRestzeitAbwaerts()",zusatz:"hockeyPPInfo() x zeitFaktor()",
        teamfeld:"hockeySOG(seite)",ballbesitz:"fsLive.amBall, fsLive.ball.traeger",strafbank:"u.strafeBis",
        momentum:"fsZuege treffer + Torwart-Parade im Uhrfenster",spieler:"wertungVon(disc).zeilen() = WERTUNG_HOCKEY",
        verlauf:"fsZuege[0..fsZeiger] (treffer/strafe/block/check)",einblender:"feed(big) tor, torwartRaus -> callout()"},
      daten:{
        stand:()=>[fsPunkte[0]||0,fsPunkte[1]||0],
        uhr:()=>hudUhrFeldspiel(),
        zusatz:()=>{
          const pp=(!done&&fsLive)?hockeyPPInfo():null; if(!pp)return null;
          const r=Math.max(0,Math.ceil(pp.rest*zeitFaktor()));
          return {txt:"Überzahl "+hudKuerzel(pp.seite)+" "+Math.floor(r/60)+":"+String(r%60).padStart(2,"0")+(pp.fuenfDrei?" · 5 gegen 3":""),eng:true};
        },
        ballbesitz:()=>fsLive&&!done?fsLive.amBall:null,
        ballTraegerId:()=>(!done&&fsLive&&fsLive.ball&&fsLive.ball.traeger)?fsLive.ball.traeger.id:null,
        teamStat:(s)=>fsLive?{txt:"Schüsse "+hockeySOG(s),titel:"Schüsse aufs Tor (Tore plus Paraden des Torwarts)"}:null,
        status:(u)=>{
          if(done||!fsLive||!(u.strafeBis>fsT))return null;
          const r=Math.max(0,Math.ceil((u.strafeBis-fsT)*zeitFaktor()));
          return {txt:"BANK "+Math.floor(r/60)+":"+String(r%60).padStart(2,"0"),eng:true};
        },
        einblenderStat:(u)=>hudStatZeile(u,[["tore",(n)=>n+(n===1?" TOR":" TORE")],["sch",(n)=>n+" SCH"],["ass",(n)=>n+" AST"]])
      },
      zusatzTitel:"Überzahl (Power Play)",zusatzText:true,
      kern:"tore",leiste:["ass","sch"],
      karte:["tore","ass","sch","schp","puck","blk","chk","str","pus","imp"],
      // Der Torwart hat keine Tore: seine Leiste und Karte zeigen die Torwart-Spalten der Wertung.
      rolle:(z)=>z.torwart?{kern:"par",leiste:["fgp"],karte:["par","fgp","gt","puck","pus","tief","imp"]}:null,
      nullStrich:["schp","fgp","pus","tief","imp"],foulsGrenze:0,momentumFensterUhrSek:60,
      einblenderSchuetze:["tor"],
      verlaufArten:{treffer:"tor",strafe:"strafe",block:"abwehr",check:"abwehr"},
      verlaufFilter:[["alle","Alle"],["tor","Tore"],["strafe","Strafen"],["abwehr","Abwehr"]],
      verlauf:{
        text:(e)=>{
          const n=(u)=>u&&u.n?u.n:"?";
          if(e.art==="treffer")return n(e.spieler)+" trifft"+(e.passgeber?" · Vorlage "+n(e.passgeber)+(e.zweitpassgeber?" und "+n(e.zweitpassgeber):""):"");
          if(e.art==="strafe")return n(e.verteidiger)+" auf die Strafbank (2 Min) · foult "+n(e.spieler);
          if(e.art==="block")return e.verteidiger&&e.verteidiger.torwart?n(e.verteidiger)+" hält den Schuss von "+n(e.spieler):n(e.verteidiger)+" blockt den Schuss von "+n(e.spieler);
          if(e.art==="check")return n(e.verteidiger)+" checkt "+n(e.spieler);
          return n(e.spieler)+" "+e.art;
        },
        label:(e)=>e.art==="treffer"?"TOR":e.art==="strafe"?"2 MIN":e.art==="block"?(e.verteidiger&&e.verteidiger.torwart?"PARADE":"BLOCK"):"CHECK",
        gross:(e)=>e.art==="treffer",
        // Wie beim Foul: die Zeile traegt die Farbe der handelnden Seite (Torwart/Checker/Bestrafter).
        seite:(e)=>(e.art==="strafe"||e.art==="block"||e.art==="check")?(e.verteidiger?e.verteidiger.side:e.seite):e.seite,
        mom:(e)=>e.art==="treffer"?{seite:e.seite,gew:1}
          :(e.art==="block"&&e.verteidiger&&e.verteidiger.torwart&&e.spieler)?{seite:e.spieler.side,gew:1}:null},
      momentumTitel:(pk,sek)=>"Momentum: Schüsse aufs Tor "+pk[0]+" : "+pk[1]+" in den letzten "+sek+" Sekunden Spielzeit"},
    // FOOTBALL (Welle 1, 17.11.). Stand = fsPunkte (enthaelt die Extra-Punkte, die fsZuege nicht fuehrt),
    // Uhr = Viertel + Restzeit, Zusatzfeld = Down & Distance mit Feldposition (fsLive.football) bzw.
    // "Kickoff", Ballbesitz = Angriffsseite, Teamfeld = Raumgewinn (Pass- plus Laufyards der Einheiten),
    // Leisten = Yards/Punkte/Tackles (die Einheiten spielen Angriff UND Abwehr, daher keine
    // Positions-Spalten), Verlauf = Punkte/Turnover/Sacks aus fsZuege, Einblender = feed(big) touchdown,
    // fieldGoal, sack, interception, fumble. Nicht gefuehrt und deshalb weggelassen: Drive-Liste
    // (fsZuege kennt keinen Drive), Yards je Touchdown, Extra-Punkte als eigene Verlaufszeile.
    football:{status:"fertig",chassis:"feldspiel",titel:"Football",
      komponenten:HUD_KOMPONENTEN,
      ersetzt:["kopfzeile","bbug","lauf-band","callout","kaderleiste"],
      quellen:{stand:"fsPunkte (= #score, inkl. Extra-Punkte)",uhr:"feldspielRestzeitAbwaerts()",zusatz:"fsLive.football (down/toGo/spot), fsLive.kickoff",
        teamfeld:"Summe passYards+laufYards der Einheiten",ballbesitz:"fsLive.football.side",
        momentum:"fsZuege treffer im Uhrfenster",spieler:"wertungVon(disc).zeilen() = WERTUNG_FOOTBALL (+ abgeleitet: Yds)",
        verlauf:"fsZuege[0..fsZeiger] (treffer/steal/block), Stand = fsPunkte",einblender:"feed(big) touchdown, fieldGoal, sack, interception, fumble -> callout()"},
      daten:{
        stand:()=>[fsPunkte[0]||0,fsPunkte[1]||0],
        uhr:()=>hudUhrFeldspiel(),
        zusatz:()=>{
          if(done||!fsLive)return null;
          // fsLive.kickoff bleibt nach dem Anstoss als Objekt stehen (wird nie geleert): "gerade Kickoff" heisst phase==="kickoff".
          if(fsLive.phase==="kickoff")return {txt:"Kickoff",eng:false};
          const fb=fsLive.football; if(!fb)return null;
          if(feldIsoCfg())return {txt:feldIsoDownText(fb),eng:fb.down>=3,weit:true}; // Iso-Ansicht: Down & Distance auf Deutsch (61-30)
          const ORD=["1st","2nd","3rd","4th"];
          const feld=fb.spot<=50?"OPP "+fb.spot:"OWN "+(100-fb.spot);
          return {txt:(ORD[fb.down-1]||fb.down+".")+" & "+fb.toGo+" · "+feld,eng:fb.down>=3};
        },
        ballbesitz:()=>(!done&&fsLive&&fsLive.football)?fsLive.football.side:null,
        ballTraegerId:()=>(!done&&fsLive&&fsLive.ball&&fsLive.ball.traeger)?fsLive.ball.traeger.id:null,
        teamStat:(s)=>{
          if(!fsLive)return null;
          let y=0; for(const u of FSTEAM[s])y+=(u.passYards||0)+(u.laufYards||0);
          return {txt:"YDS "+y,titel:"Raumgewinn: Pass- plus Laufyards, Sack-Yards abgezogen"};
        },
        einblenderStat:(u)=>hudStatZeile(u,[["pkt",(n)=>n+" PKT"],["yds",(n)=>n+" YDS"],["kompl",(n)=>n+" KOMPL"]])
      },
      zusatzTitel:"Down & Distance",zusatzText:true,
      abgeleitet:{yds:{id:"yds",kopf:"Yds",titel:"Yards insgesamt: Pass-, Lauf- und Fangyards des Spielers zusammen (Summe der drei Wertungsspalten)",
        wert:(z)=>((z.u.passYards||0)+(z.u.laufYards||0)+(z.u.fangYards||0))||null}},
      kern:"yds",leiste:["pkt","tkl"],
      karte:["yds","pkt","tkl","passy","laufy","fangy","kompl","sack","intr","to","imp"],
      nullStrich:["imp"],foulsGrenze:0,momentumFensterUhrSek:70,standExakt:true,
      einblenderSchuetze:["touchdown"],
      verlaufArten:{treffer:"punkte",steal:"turnover",block:"sack"},
      verlaufFilter:[["alle","Alle"],["punkte","Punkte"],["turnover","Turnover"],["sack","Sacks"]],
      verlauf:{
        text:(e)=>{
          const n=(u)=>u&&u.n?u.n:"?";
          // Das Field Goal hat keinen Kicker-Slot: e.spieler ist nur ein Namenstraeger, gebucht ist es fuer die Seite.
          if(e.art==="treffer")return e.punkte===3?hudSeitenName(e.seite)+": Field Goal":n(e.spieler)+": Touchdown";
          if(e.art==="steal")return n(e.verteidiger)+" gewinnt den Ball · Turnover von "+n(e.spieler);
          if(e.art==="block")return n(e.verteidiger)+" sackt "+n(e.spieler);
          return n(e.spieler)+" "+e.art;
        },
        label:(e)=>e.art==="treffer"?(e.punkte===3?"FG":"TD"):e.art==="steal"?"TO":"SACK",
        gross:(e)=>e.art==="treffer"&&e.punkte===6,
        seite:(e)=>(e.art==="steal"||e.art==="block")?(e.verteidiger?e.verteidiger.side:e.seite):e.seite,
        mom:(e)=>e.art==="treffer"?{seite:e.seite,gew:e.punkte}:null},
      momentumTitel:(pk,sek)=>"Momentum: "+pk[0]+" : "+pk[1]+" Punkte (Touchdowns, Field Goals) in den letzten "+sek+" Sekunden Spielzeit"},
    tdm:HUD_SKELETT("kampf",{stand:"#score (Ausschaltungen, updateHud)",uhr:"#clock",zusatz:"live(0/1) Lebens-Pips, Sudden-Death",
      spieler:"wertungVon(disc).zeilen() = u.st (Schd/Heil/KO)",verlauf:"feed() kind=ersteAusschaltung/mehrfachkill/trade",einblender:"feed(big)"}),
    battlefield:HUD_SKELETT("kampf",{stand:"#score + KP (kampfSieger/dominationSieger)",uhr:"#clock",zusatz:"Kontrollpunkte #kpzeile, Pod: zeichneBfPodTafel()",
      spieler:"wertungVon(disc) = u.st",verlauf:"feed()",einblender:"feed(big): kontrollpunkt"}),
    "mini-dm":HUD_SKELETT("kampf-ffa",{stand:"spieleMiniDmFfaEvent() (renderMiniDmFfa)",uhr:"Takt der Runde",
      spieler:"mdffa-Teams",verlauf:"#mdffaTicker",einblender:"Rundenbanner"}),
    fechten:HUD_SKELETT("buehne-duell",{stand:"buehneDuellStandText() (gefechtSieg)",uhr:"#clock",zusatz:"FIE-Tafel, Trefferlampen",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big)"}),
    tennis:HUD_SKELETT("buehne-duell",{stand:"buehneDuellStandText()",uhr:"Satz/Spiel",zusatz:"tennisSiegchance()",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big)"}),
    "speed-schach":HUD_SKELETT("buehne-duell",{stand:"buehneDuellStandText()",uhr:"schachUhrWert()",zusatz:"Vorteilsanzeige",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big)"}),
    breaking:HUD_SKELETT("buehne-duell",{stand:"buehneDuellStandText()",uhr:"#clock",zusatz:"Kettenleiste, Qual-Skala",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big): ausgeschieden"}),
    eiskunstlauf:HUD_SKELETT("buehne",{stand:"#score (updateHudBuehne)",uhr:"#clock",zusatz:"zeichneEisStand() Zwischenstand",
      spieler:"wertungVon(disc) (summe)",verlauf:"feed()",einblender:"feed(big)"}),
    showcase:HUD_SKELETT("buehne",{stand:"#score",uhr:"#clock",zusatz:"showcaseFuehrung(), Applaus-Meter",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big)"}),
    gewichtheben:HUD_SKELETT("buehne",{stand:"hebenSichtbareSumme() je Team",uhr:"#clock",zusatz:"Versuchstafel, hebenTeamLage()",
      spieler:"wertungVon(disc) (Sinclair Zweikampf bisher)",verlauf:"feed()",einblender:"feed(big)"}),
    wettessen:HUD_SKELETT("buehne",{stand:"wettessenBugStandHtml()",uhr:"#clock + wettessenMinuteText()",zusatz:"zeichneWettessenBand() (auf Kurs fuer N)",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big)"}),
    "i-spy":HUD_SKELETT("buehne",{stand:"#score (ispyFuehrung())",uhr:"aktualisiereIspyHud() Zug-Uhr",zusatz:"#ispySplit",
      spieler:"wertungVon(disc)",verlauf:"feed() / ispyTickerZeile()",einblender:"feed(big)"}),
    staffel:HUD_SKELETT("bahn",{stand:"bahnTeamstand()",uhr:"#clock (rennT)",zusatz:"staffelZeitDelta(), #bahnHud",
      spieler:"wertungVon(disc) (bahnLeistung)",verlauf:"feed()",einblender:"feed(big): uebergabeVerpatzt"}),
    "time-trial":HUD_SKELETT("bahn",{stand:"bahnTeamstand(), bahnHochrechnung()",uhr:"#clock",zusatz:"renderZeitfahrenPanel() ZZ1/ZZ2",
      spieler:"wertungVon(disc) (bahnRangliste)",verlauf:"feed()",einblender:"feed(big): zieleinlauf"}),
    spurt:HUD_SKELETT("bahn",{stand:"bahnTeamstand()",uhr:"#clock",zusatz:"zeichneHyroxRangleiste() / Fegearm",
      spieler:"wertungVon(disc) (bahnRangliste)",verlauf:"feed()",einblender:"feed(big): sturz, einbruch"}),
    // CLIMBING IM FORMAT CANYON (Canyon live, 18.11., docs/design/climbing-canyon-live-18-11.md, Mockup
    // public/mockups/climbing-neu-18-11.html). Erstes Bahn-Profil: dieselben Bauteile, eigene Quellen, dazu ein
    // eigenes Dock (Seilschaft-Kaesten statt Spielerleisten-Raster), eine eigene Karte (Profilwerte, Weg,
    // Zwischenzeiten) und Kamera-Modi. `nurWenn`: nur im Format Canyon -- Climbing im alten Format (Abschalt-
    // Schalter) behaelt sein altes HUD. Alle Zahlen lesen den gebuchten Zustand: Stand = bahnTeamstand() (= #score),
    // Uhr = rennT x zeitFaktor() (= #clock), Rang = bahnRangliste(), Anteil/Puste/Ort/Weg = CANYON.K, Glockenzeit =
    // bahnZeitAnzeige() (= Spalte "Zeit"), Verlauf/Einblender = CANYON.ereignisse (canyonMelde). Nichts schreibt.
    climbing:{status:"fertig",chassis:"bahn",titel:"Climbing",
      nurWenn:()=>disc==="climbing"&&bahnCanyonAktiv&&!!CANYON,
      komponenten:HUD_KOMPONENTEN,
      ersetzt:["kopfzeile","bbug","lauf-band","callout","kaderleiste"],
      quellen:{stand:"bahnTeamstand().seiten (= #score, Punkte nach Rang)",uhr:"rennT x zeitFaktor() (= #clock)",
        phase:"Kantenart des vordersten Kletterers ohne Glocke",zusatz:"CANYON.warteJetzt, laengste Wartezeit",
        teamfeld:"Seilschaften oben (CANYON.S[].ziel)",momentum:"Mittel von canyonAnteil() je Seite",
        spieler:"CANYON.K (Rang aus bahnRangliste(), Anteil, Glockenzeit = bahnZeitAnzeige(), Puste K.res, Ort)",
        verlauf:"CANYON.ereignisse",einblender:"canyonMelde(gross) -> callout()"},
      daten:{
        stand:()=>bahnTeamstand().seiten,
        standText:(v)=>canyonHudZahl(v),
        uhr:()=>canyonHudUhr(),
        zusatz:()=>canyonHudWarten(),
        sub:()=>canyonHudSub(),
        teamStat:(s)=>canyonHudOben(s),
        momentum:()=>canyonHudMomentum(),
        einblenderWer:(o)=>canyonHudEinblenderWer(o),
        einblenderStat:(u,o)=>canyonHudEinblenderStat(u,o)
      },
      zusatzTitel:"Wartende an der Wand · längste Wartezeit am Stück",zusatzText:true,
      eigenerVerlauf:(p)=>canyonHudVerlauf(p),
      eigenesDock:(p,dock)=>canyonHudDock(p,dock),
      eigeneKarte:(p,karte)=>canyonHudKarte(p,karte),
      kamera:{modus:()=>canyonKam.modus, text:()=>canyonKamText(), weiter:()=>canyonKamWeiter(),
        karte:(id)=>canyonKamKarte(id), folgen:(id)=>canyonKamSetzen("folgen",id)},
      verlaufFilter:[["alle","Alle"],["kampf","Rangeln"],["hilfe","Seilschaft"],["weg","Wege"],["glocke","Glocke"]],
      momentumTitel:(pk)=>"Kletterfortschritt: "+pk[0]+" % : "+pk[1]+" % (Mittel der Routenanteile je Team)"},
    "takeshis-castle":HUD_SKELETT("bahn",{stand:"bahnTeamstand() (Burgpunkte)",uhr:"#clock",zusatz:"noch N im Rennen (x.raus)",
      spieler:"wertungVon(disc)",verlauf:"feed()",einblender:"feed(big): ausgeschieden"})
  };
  let hudSysAn=true;            // Schalter window.__arena.hudSystem(an)
  let hudSysDisc=null, hudSysProfilAktiv=null, hudSysInitDone=false, hudLetzterDockTick=-1e9;
  let hudZuegeRef=null, hudZuegeGesehen=0;
  const hudVerlauf=[];          // {i, art, kat, seite, text, uhr, uhrSek, stand, gross}
  let hudVerlaufFilter="alle", hudVerlaufSig="";
  let hudKarteId=null, hudKarteSig="";
  let hudEinblenderTimer=null, hudEinblenderOffen=null, hudEinblenderZaehler=0;
  let hudKopfSig="", hudDockSig="", hudBedienSig="", hudLetzterStand=[null,null], hudEndeGezeichnet=false;
  const hudFeldCache=new WeakMap();

  function hudProfil(){
    // HOCKEY-SHOOTOUT (29.11.): eigenes HUD in der Leinwand (hsZeichneHud), das Feldspiel-Profil liest fsLive.
    if((disc==="hockey"&&HS)||(disc==="basketball"&&BD)||(disc==="football"&&GF))return null; // HOCKEY-SHOOTOUT / BASKETBALL-DREIER-SHOOTOUT / FOOTBALL-GOAL-LINE-STAND: eigenes HUD in der Leinwand
    const p=HUD_PROFIL[disc];
    // `nurWenn` (Climbing, 18.11.): ein Profil, das nur fuer EIN Format einer Disziplin gilt (Canyon) -- im
    // anderen Format behaelt die Disziplin ihr altes HUD.
    return (hudSysAn&&p&&p.status==="fertig"&&(!p.nurWenn||p.nurWenn()))?p:null;
  }
  function hudErsetzt(teil){ const p=hudProfil(); return !!(p&&p.ersetzt.includes(teil)&&document.getElementById("hudKopf")); }
  function hudSeitenName(s){ return (VEREIN[s]&&VEREIN[s].name)||(s===0?"Heim":"Gast"); }
  function hudKuerzel(s){ return (VEREIN[s]&&VEREIN[s].kurz)||(s===0?"HEIM":"GAST"); }
  function hudPortraitHtml(name,klasse){
    const k=lsEsc(String(name||"?").slice(0,2).toUpperCase());
    return "<span class=\""+(klasse||"hud-por")+"\" data-k=\""+k+"\" style=\"background-image:url('/portraits/"
      +lsEsc(kennungVon(String(name||"")))+".jpg')\" aria-hidden=\"true\"></span>";
  }
  function hudRolle(u){
    // Hockey: wer WIRKLICH im Tor steht (u.torwart, s. bestimmeTorwaerter: ohne gesetzte Aufstellung gewinnt die
    // hoechste PARADE, nicht der Torwart-Slot) traegt "Torwart"; ein Feldspieler mit Torwart-Slot (Rundlauf-Slot)
    // zeigt nicht den Slotnamen, der ihn als Torwart auswiese.
    if(u&&istHockey()){
      if(u.torwart)return "Torwart";
      if(u.slotId&&TORWART_SLOTS.has(u.slotId))return "Feldspieler";
    }
    const sl=u&&u.slotId&&SLOTVON[u.slotId];
    return sl?sl.label:"";
  }
  function hudForm(name){
    try{ const fe=formEchtVon(name,disc); return fe?fe.form:formVon(name); }catch{ return 0; }
  }
  // Wertungszeilen dieser Disziplin (dieselbe Quelle wie die Tabelle "Wertung laufend").
  function hudZeilen(){
    try{ const w=wertungVon(disc); return {w,zeilen:w.zeilen()}; }catch{ return {w:null,zeilen:[]}; }
  }
  // Spalte der Wertung -- oder eine im Profil abgeleitete (Summe aus gebuchten Spalten, z.B. Football "Yds").
  function hudSpalte(w,id){
    const p=hudProfil();
    return (p&&p.abgeleitet&&p.abgeleitet[id])||(w&&w.spalten.find(s=>s.id===id))||null;
  }
  // Kern-, Neben- und Kartenwerte je Zeile: Standard aus dem Profil, eine Rolle (Hockey-Torwart) darf sie ersetzen.
  function hudSpaltenVon(p,z){
    const r=p.rolle?p.rolle(z):null;
    return {kern:(r&&r.kern)||p.kern,leiste:(r&&r.leiste)||p.leiste,karte:(r&&r.karte)||p.karte};
  }
  // Statzeile des Einblenders aus gebuchten Spalten: [["tore",n=>n+" TOR"],...], Nullwerte ausser dem ersten entfallen.
  function hudStatZeile(u,teile){
    const {w,zeilen}=hudZeilen();
    const z=zeilen.find(x=>x.u&&x.u.id===u.id); if(!z)return "";
    const out=[];
    teile.forEach(([id,fmt],i)=>{
      const sp=hudSpalte(w,id), v=sp?sp.wert(z):null;
      if(v==null&&i>0)return;
      out.push(fmt(v==null?0:v));
    });
    return out.join(" · ");
  }
  // Leere Zelle: die Wertungstabelle zeigt "—" fuer null; im HUD steht fuer Zaehlspalten eine 0
  // (dieselbe gebuchte Groesse, nur lesbarer), fuer Quoten/Komposita bleibt der Strich.
  function hudWertText(s,z){
    if(!s)return "—";
    const v=s.wert(z);
    if(v==null){ const p=hudProfil(); return s.fmt||(p&&p.nullStrich&&p.nullStrich.includes(s.id))?"—":"0"; }
    return s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v*10)/10).replace(".",","):String(v));
  }
  function hudFeld(root,key){
    let m=hudFeldCache.get(root);
    if(!m){ m=new Map(); hudFeldCache.set(root,m); }
    let e=m.get(key);
    if(!e||!e.isConnected){ e=root.querySelector("[data-hf=\""+key+"\"]"); m.set(key,e); }
    return e;
  }
  function hudText(root,key,txt){
    const e=hudFeld(root,key); if(!e)return;
    const t=String(txt==null?"":txt);
    if(e.textContent!==t)e.textContent=t;
  }
  function hudKlasse(root,key,klasse,an){ const e=hudFeld(root,key); if(e&&e.classList.contains(klasse)!==!!an)e.classList.toggle(klasse,!!an); }

  // ---------- Verlauf: gebuchte Ereignisse aus fsZuege, mit Uhr-Stempel beim ersten Sehen -------
  // Periode und Restzeit fuer die Kopfleiste: dieselbe Zeichenkette wie #clock (feldspielRestzeitAbwaerts),
  // nur auf zwei Felder verteilt; vor dem Anpfiff die volle Periodendauer.
  function hudUhrFeldspiel(){
    const L=LIVE();
    const m=(feldspielRestzeitAbwaerts()||"").match(/^(.*?)\s*·\s*(\d+:\d\d|Ende)(?:\s*·\s*(.*))?$/);
    const per=fsLive&&L?Math.min(fsLive.viertel,L.perioden)+". "+(L.periodeWort==="Drittel"?"DRITTEL":"VIERTEL"):"1. "+(L&&L.periodeWort==="Drittel"?"DRITTEL":"VIERTEL");
    const voll=L?Math.round(L.periodenDauer*zeitFaktor()):0;
    return {per:fsLive&&fsLive.viertelpause?per+" · PAUSE":(m&&m[3]?m[3].toUpperCase():per),
      uhr:m?m[2]:(L?Math.floor(voll/60)+":"+String(voll%60).padStart(2,"0"):"")};
  }
  function hudUhrJetzt(){
    const txt=istFeldspiel(disc)?(feldspielRestzeitAbwaerts()||""):"";
    const m=txt.match(/^(Q\d+|\d+\. Drittel)\s*·\s*(\d+:\d\d)/);
    if(!m)return "";
    // Waehrend der Pause zeigt die Periodenzahl schon die kommende Periode, die Uhr 0:00: das Ereignis gehoert ans Ende der alten.
    let per=m[1];
    if(fsLive&&fsLive.viertelpause)per=per.replace(/\d+/,(n)=>String(Math.max(1,Number(n)-1)));
    return per.replace(". Drittel","D")+" "+m[2];
  }
  function hudVerlaufNachfuehren(p){
    if(p.eigenerVerlauf){ p.eigenerVerlauf(p); return; }   // eigene Ereignisquelle (Climbing: CANYON.ereignisse)
    if(hudZuegeRef!==fsZuege||fsZeiger<hudZuegeGesehen){
      hudZuegeRef=fsZuege; hudZuegeGesehen=0; hudVerlauf.length=0; hudVerlaufSig="";
    }
    if(hudZuegeGesehen>=fsZeiger)return;
    // Laufender Stand ueber ALLE bisherigen Treffer (nicht nur die neuen): derselbe Weg wie
    // fsBisher().team, damit die Stand-Spalte am Ende exakt fsPunkte zeigt.
    const stand=[0,0];
    for(let i=0;i<hudZuegeGesehen;i++){ const e=fsZuege[i]; if(e.art==="treffer")stand[e.seite]+=e.punkte; }
    const uhr=hudUhrJetzt(), uhrSek=fsT*zeitFaktor(), V=p.verlauf;
    // Football: die Extra-Punkte stehen in fsPunkte, aber nicht in fsZuege. Dort traegt nur der LETZTE neue
    // Treffer eines Durchlaufs den gebuchten Stand (fsPunkte); sah das HUD mehrere auf einmal (Schnelldurchlauf),
    // bleibt die Stand-Zelle der frueheren leer statt eine Zahl ohne Extra-Punkte zu zeigen.
    let letzterTreffer=-1;
    if(p.standExakt)for(let i=hudZuegeGesehen;i<fsZeiger;i++)if(fsZuege[i].art==="treffer")letzterTreffer=i;
    for(let i=hudZuegeGesehen;i<fsZeiger;i++){
      const e=fsZuege[i];
      if(e.art==="treffer")stand[e.seite]+=e.punkte;
      const kat=p.verlaufArten[e.art];
      if(!kat)continue;
      const m=V.mom?V.mom(e):null;
      hudVerlauf.push({i,art:e.art,kat,seite:V.seite(e),text:V.text(e),uhr,uhrSek,label:V.label(e),
        punkte:e.art==="treffer"?e.punkte:0,momSeite:m?m.seite:null,momGew:m?m.gew:0,
        stand:(p.standExakt&&e.art==="treffer")?(i===letzterTreffer?fsPunkte[0]+":"+fsPunkte[1]:""):stand[0]+":"+stand[1],
        gross:!!V.gross(e)});
    }
    while(hudVerlauf.length>200)hudVerlauf.shift();
    hudZuegeGesehen=fsZeiger;
  }
  // Momentum: Gewicht je Seite im Uhrfenster der letzten N Sekunden Spielzeit -- aus denselben
  // gebuchten Ereignissen wie der Verlauf (Basketball und Football Punkte, Hockey Schuesse aufs Tor).
  function hudMomentum(p){
    const jetzt=fsT*zeitFaktor(), fenster=p.momentumFensterUhrSek||60;
    const pk=[0,0];
    for(let k=hudVerlauf.length-1;k>=0;k--){
      const r=hudVerlauf[k];
      if(jetzt-r.uhrSek>fenster)break;
      if(r.momSeite!=null)pk[r.momSeite]+=r.momGew;
    }
    const sum=pk[0]+pk[1];
    return {pk,anteil:sum?(pk[0]-pk[1])/sum:0,fenster};
  }

  // ---------- Kopfleiste (Scorebug) -----------------------------------------------------------
  function hudKopfSkelett(p){
    const seite=(s)=>"<div class=\"hud-team "+(s===0?"h":"a")+"\">"
      +"<span class=\"hud-wappen\">"+bbugWappenHtml(s)+"</span>"
      +"<span class=\"hud-tn\"><b data-kurz=\""+lsEsc(hudKuerzel(s))+"\">"+lsEsc(hudSeitenName(s))+"</b>"
      +"<span class=\"hud-tsub\"><i class=\"hud-ball\" data-hf=\"ball"+s+"\" title=\"Ballbesitz\"></i>"
      +"<span class=\"hud-tk\">"+lsEsc(hudKuerzel(s))+"</span>"
      +"<span class=\"hud-chip hud-lauf\" data-hf=\"lauf"+s+"\" hidden></span>"
      +"<span class=\"hud-chip hud-stat\" data-hf=\"stat"+s+"\" hidden></span></span></span>"
      +"<b class=\"hud-stand t\" data-hf=\"stand"+s+"\">0</b></div>";
    return "<div class=\"hud-sb\">"
      +"<div class=\"hud-disc\"><b>"+lsEsc(p.titel||disc)+"</b><small data-hf=\"discsub\"></small></div>"
      +seite(0)
      +"<div class=\"hud-mitte\"><span class=\"hud-per\" data-hf=\"per\"></span><b class=\"hud-uhr t\" data-hf=\"uhr\"></b>"
      +"<span class=\"hud-zusatz t"+(p.zusatzText?" txt":"")+"\" data-hf=\"zusatz\" title=\""+lsEsc(p.zusatzTitel||"")+"\"></span></div>"
      +seite(1)
      +"</div>"
      +"<div class=\"hud-mom\" data-hf=\"mom\" title=\"Momentum\"><i data-hf=\"momBalken\"></i></div>";
  }
  function hudKopfTick(p,kopf){
    const sig=disc+"|"+hudSeitenName(0)+"|"+hudSeitenName(1)+"|"+bbugWappenHtml(0)+bbugWappenHtml(1);
    if(sig!==hudKopfSig){ hudKopfSig=sig; kopf.innerHTML=hudKopfSkelett(p); hudLetzterStand=[null,null]; }
    const d=p.daten, stand=d.stand();
    for(const s of [0,1]){
      const v=d.standText?d.standText(stand[s]):String(stand[s]||0);
      hudText(kopf,"stand"+s,v);
      if(hudLetzterStand[s]!=null&&hudLetzterStand[s]!==v){
        const e=hudFeld(kopf,"stand"+s);
        if(e){ e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); }
      }
      hudLetzterStand[s]=v;
    }
    const fuehrt=stand[0]===stand[1]?null:(stand[0]>stand[1]?0:1);
    hudKlasse(kopf,"stand0","fuehrt",fuehrt===0); hudKlasse(kopf,"stand1","fuehrt",fuehrt===1);
    const uhr=d.uhr();
    hudText(kopf,"per",uhr.per); hudText(kopf,"uhr",uhr.uhr);
    // Unterzeile: Format aus den GEBAUTEN Kadern (statt der Planzeile, die vor dem Kaderbau "0 gegen 0" las).
    const n0=istFeldspiel(disc)?FSTEAM[0].length:0, n1=istFeldspiel(disc)?FSTEAM[1].length:0;
    hudText(kopf,"discsub",d.sub?d.sub():(n0&&n1?n0+" gegen "+n1+" · ":"")+(done?"Endstand":running?"live":"bereit"));
    const zus=d.zusatz?d.zusatz():null;
    hudText(kopf,"zusatz",zus?zus.txt:"");
    hudKlasse(kopf,"zusatz","leer",!zus);
    hudKlasse(kopf,"zusatz","eng",!!(zus&&zus.eng));
    hudKlasse(kopf,"zusatz","weit",!!(zus&&zus.weit));
    const ballSeite=d.ballbesitz?d.ballbesitz():null;
    hudKlasse(kopf,"ball0","an",ballSeite===0); hudKlasse(kopf,"ball1","an",ballSeite===1);
    const lauf=d.lauf?d.lauf():null;
    for(const s of [0,1]){
      const e=hudFeld(kopf,"lauf"+s); if(!e)continue;
      const an=!!(lauf&&lauf.seite===s);
      if(e.hidden===an)e.hidden=!an;
      if(an)hudText(kopf,"lauf"+s,lauf.txt||"LAUF "+lauf.punkte+":0");
    }
    // Teamfeld (Hockey SOG, Football YDS): eine gebuchte Zahl je Seite neben dem Kuerzel.
    for(const s of [0,1]){
      const e=hudFeld(kopf,"stat"+s); if(!e)continue;
      const st=d.teamStat?d.teamStat(s):null;
      if(e.hidden===!!st)e.hidden=!st;
      if(st){ hudText(kopf,"stat"+s,st.txt); if(e.title!==(st.titel||""))e.title=st.titel||""; }
    }
    const mom=d.momentum?d.momentum():hudMomentum(p);
    const balken=hudFeld(kopf,"momBalken");
    if(balken){
      const w=Math.round(Math.abs(mom.anteil)*50);
      const soll=(mom.anteil>=0?"right:50%;left:auto;":"left:50%;right:auto;")+"width:"+w+"%;background:var(--hud-"+(mom.anteil>=0?"heim":"gast")+")";
      if(balken.getAttribute("style")!==soll)balken.setAttribute("style",soll);
    }
    const momEl=hudFeld(kopf,"mom");
    if(momEl){
      const t=p.momentumTitel(mom.pk,mom.fenster);
      if(momEl.title!==t)momEl.title=t;
    }
  }

  // ---------- Dock: Spielerleisten + Spielverlauf ----------------------------------------------
  function hudDockSkelett(p,w,zeilen){
    const leiste=(z)=>{
      const u=z.u||{}, sp=hudSpaltenVon(p,z);
      return "<button type=\"button\" class=\"hud-leiste "+(z.side===0?"h":"a")+"\" data-hud-spieler=\""+lsEsc(u.id)+"\" "
        +"data-hf=\"l"+lsEsc(u.id)+"\" aria-label=\""+lsEsc(z.n)+": Spielerkarte öffnen\">"
        +hudPortraitHtml(z.n)+"<i class=\"hud-lball\" aria-hidden=\"true\"></i><span class=\"hud-lstatus\" data-hf=\"s"+lsEsc(u.id)+"\" hidden></span>"
        +"<span class=\"hud-lkopf\"><b class=\"hud-lname\">"+lsEsc(z.n)+"</b><small class=\"hud-lrolle\">"+lsEsc(hudRolle(u))+"</small></span>"
        +"<span class=\"hud-lwerte\"><span class=\"hud-w kern\"><b class=\"t\" data-hf=\"k"+lsEsc(u.id)+"\">0</b><small>"+lsEsc((hudSpalte(w,sp.kern)||{kopf:""}).kopf)+"</small></span>"
        +sp.leiste.map(id=>"<span class=\"hud-w\"><span class=\"t\" data-hf=\""+id+lsEsc(u.id)+"\">0</span><small>"+lsEsc((hudSpalte(w,id)||{kopf:id}).kopf)+"</small></span>").join("")
        +(p.foulsGrenze?"<span class=\"hud-fouls\" data-hf=\"f"+lsEsc(u.id)+"\" title=\"Persönliche Fouls\">"+"<i></i>".repeat(p.foulsGrenze)+"</span>":"")
        +"</span></button>";
    };
    const block=(s)=>"<section class=\"hud-strip "+(s===0?"h":"a")+"\"><h3><b>"+lsEsc(hudSeitenName(s))+"</b><span>"
      +(s===0?"Heim":"Gast")+"</span></h3><div class=\"hud-leisten\">"
      +zeilen.filter(z=>z.side===s).map(leiste).join("")+"</div></section>";
    return block(0)
      +"<section class=\"hud-verlauf\"><h3><span>Spielverlauf</span><span class=\"hud-filter\" role=\"group\" aria-label=\"Ereignisfilter\">"
      +p.verlaufFilter.map(([id,txt])=>"<button type=\"button\" data-hud-filter=\""+id+"\" aria-pressed=\""+(id===hudVerlaufFilter)+"\">"+lsEsc(txt)+"</button>").join("")
      +"</span></h3><ol class=\"hud-vliste\" data-hf=\"vliste\" aria-live=\"off\"></ol></section>"
      +block(1);
  }
  function hudDockTick(p,dock){
    if(p.eigenesDock){ p.eigenesDock(p,dock); hudVerlaufListeTick(dock); return; }   // eigenes Dock (Climbing: Seilschaft-Kaesten)
    if(dock.classList.contains("hud-dock-canyon"))dock.classList.remove("hud-dock-canyon");
    const {w,zeilen}=hudZeilen();
    const sig=disc+"|"+zeilen.map(z=>z.side+":"+(z.u&&z.u.id)+":"+z.n).join(",");
    if(sig!==hudDockSig){ hudDockSig=sig; dock.innerHTML=hudDockSkelett(p,w,zeilen); hudVerlaufSig=""; }
    const traegerId=p.daten.ballTraegerId?p.daten.ballTraegerId():null;
    const foulsVon=p.daten.fouls?p.daten.fouls():null;
    for(const z of zeilen){
      const id=z.u&&z.u.id; if(id==null)continue;
      const sp=hudSpaltenVon(p,z);
      hudText(dock,"k"+id,hudWertText(hudSpalte(w,sp.kern),z));
      for(const sid of sp.leiste)hudText(dock,sid+id,hudWertText(hudSpalte(w,sid),z));
      // Statusmarke (Hockey: Strafbank mit Restzeit): nur aus einem Zustand, den der Motor ohnehin fuehrt.
      if(p.daten.status){
        const st=p.daten.status(z.u), se=hudFeld(dock,"s"+id);
        if(se){
          if(se.hidden===!!st)se.hidden=!st;
          if(st){ hudText(dock,"s"+id,st.txt); hudKlasse(dock,"s"+id,"eng",!!st.eng); }
          hudKlasse(dock,"l"+id,"statusan",!!st);
        }
      }
      const fouls=foulsVon?(foulsVon.get(id)||0):0;
      const fe=hudFeld(dock,"f"+id);
      if(fe&&fe.dataset.n!==String(fouls)){
        fe.dataset.n=String(fouls);
        Array.from(fe.children).forEach((pip,i)=>pip.classList.toggle("an",i<fouls));
        fe.classList.toggle("voll",fouls>=(p.foulsGrenze||5));
        fe.title="Persönliche Fouls: "+fouls;
      }
      hudKlasse(dock,"l"+id,"hatball",traegerId!=null&&traegerId===id);
      hudKlasse(dock,"l"+id,"sel",hudKarteId===id);
    }
    hudVerlaufListeTick(dock);
  }
  // Spielverlauf, neueste Zeile oben (gemeinsam fuer jedes Dock).
  function hudVerlaufListeTick(dock){
    const liste=hudFeld(dock,"vliste");
    if(liste){
      const rows=hudVerlauf.filter(r=>hudVerlaufFilter==="alle"||r.kat===hudVerlaufFilter);
      const letzte=rows.length?rows[rows.length-1].i:-1;
      const vs=hudVerlaufFilter+"|"+rows.length+"|"+letzte;
      if(vs!==hudVerlaufSig){
        const neu=hudVerlaufSig.split("|")[0]===hudVerlaufFilter;
        hudVerlaufSig=vs;
        liste.innerHTML=rows.slice(-30).reverse().map((r,k)=>"<li class=\""+(r.seite===0?"h":"a")+(r.gross?" gross":"")
          +(k===0&&neu?" neu":"")+"\" data-kat=\""+r.kat+"\"><span class=\"hud-vz t\">"+lsEsc(r.uhr)+"</span>"
          +"<span class=\"hud-vart\">"+lsEsc(r.label)+"</span>"
          +"<span class=\"hud-vtx\">"+lsEsc(r.text)+"</span><span class=\"hud-vstand t\">"+((r.art==="treffer"||r.zeigeStand)?lsEsc(r.stand):"")+"</span></li>").join("")
          ||"<li class=\"leer\"><span class=\"hud-vtx\">Noch keine Ereignisse"+(hudVerlaufFilter==="alle"?"":" in diesem Filter")+".</span></li>";
      }
    }
  }

  // ---------- Spielerkarte ---------------------------------------------------------------------
  function hudKarteOeffnen(id){
    hudKarteId=(id==null||id===hudKarteId)?null:id; hudKarteSig="";
    { const p=hudProfil(); if(p&&p.kamera)p.kamera.karte(hudKarteId); }
    const k=document.getElementById("hudKarte"), p=hudProfil();
    if(p&&k)hudKarteTick(p,k);
    const dock=document.getElementById("hudDock");
    if(p&&dock)hudDockTick(p,dock);
  }
  function hudKarteSchritt(r){
    const {zeilen}=hudZeilen();
    const ids=zeilen.map(z=>z.u&&z.u.id).filter(x=>x!=null);
    if(!ids.length)return;
    const i=ids.indexOf(hudKarteId);
    hudKarteId=ids[(i<0?0:(i+r+ids.length)%ids.length)]; hudKarteSig="";
    { const p=hudProfil(); if(p&&p.kamera)p.kamera.karte(hudKarteId); }
    const k=document.getElementById("hudKarte"), p=hudProfil(); if(p&&k)hudKarteTick(p,k);
  }
  function hudKarteTick(p,karte){
    if(hudKarteId==null){ if(!karte.hidden){ karte.hidden=true; karte.innerHTML=""; } hudKarteSig=""; return; }
    if(p.eigeneKarte){ p.eigeneKarte(p,karte); return; }   // eigene Karte (Climbing: Profilwerte, Weg, Zwischenzeiten)
    const {w,zeilen}=hudZeilen();
    const z=zeilen.find(x=>x.u&&x.u.id===hudKarteId);
    if(!z){ hudKarteId=null; karte.hidden=true; return; }
    const u=z.u;
    const werte=hudSpaltenVon(p,z).karte.map(id=>{ const s=hudSpalte(w,id); return s?[s.kopf,hudWertText(s,z),s.titel||""]:null; }).filter(Boolean);
    // Eignung = z.eig, exakt die Zahl der Spalte "Eig" (gebaut in bauFeldspiel: Basis + Slot + Form/
    // Intensitaet). Bewusst KEINE Aufschluesselung aus aufschluesselung(): die liest den Slot aus der
    // Aufstellung ohne Disziplinpruefung und kann deshalb eine andere Summe zeigen als gebucht ist.
    const form=hudForm(z.n), eig=z.eig!=null?Math.round(z.eig):null;
    const fokusMoeglich=z.side===1&&fokusAuswahlMoeglich();
    const gedoppelt=fokusMoeglich&&effektiverFokus(0)===u.id;
    const sig=JSON.stringify([hudKarteId,werte,form,eig,fokusMoeglich,gedoppelt]);
    if(sig===hudKarteSig){ if(karte.hidden)karte.hidden=false; return; }
    hudKarteSig=sig;
    karte.className="hud-karte "+(z.side===0?"h":"a");
    // Die Karte weicht dem Ball aus: sie dockt auf der Haelfte an, auf der gerade nicht angegriffen wird.
    const angriffRechts=fsLive&&fsLive.amBall!=null?fsLive.amBall===0:true;
    karte.classList.toggle("rechts",!angriffRechts);
    karte.innerHTML="<div class=\"hud-kk\">"+hudPortraitHtml(z.n,"hud-por gross")
      +"<div class=\"hud-kwer\"><em>"+lsEsc(hudSeitenName(z.side))+(hudRolle(u)?" · "+lsEsc(hudRolle(u)):"")+"</em>"
      +"<b>"+lsEsc(z.n)+"</b><span class=\"hud-kplk\">"
      +(eig!=null?"<span class=\"hud-plk\" title=\"Eignung für "+lsEsc(p.titel||disc)+" (Basis + Slot + Form + Mutator + Intensität)\">Eignung <b class=\"t\">"+eig+"</b></span>":"")
      +(form?"<span class=\"hud-plk "+(form>0?"plus":"minus")+"\" title=\"Formkarte des Spieltags\">Form "+(form>0?"+":"")+form+"</span>":"")
      +"</span></div><button type=\"button\" class=\"hud-zu\" data-hud-aktion=\"zu\" aria-label=\"Spielerkarte schließen\" data-tip=\"Schließen (Esc)\">✕</button></div>"
      +"<div class=\"hud-kwerte\">"+werte.map(([k,v,t],i)=>"<div class=\""+(i<3?"haupt":"")+"\""+(t?" title=\""+lsEsc(t)+"\"":"")+"><b class=\"t\">"+lsEsc(v)+"</b><small>"+lsEsc(k)+"</small></div>").join("")+"</div>"
      +"<div class=\"hud-kaktion\"><button type=\"button\" class=\"hud-knopf\" data-hud-aktion=\"vor\" data-tip=\"Voriger Spieler (←)\">◀</button>"
      +(fokusMoeglich?"<button type=\"button\" class=\"hud-knopf breit"+(gedoppelt?" an":"")+"\" data-hud-aktion=\"doppeln\" aria-pressed=\""+gedoppelt+"\" data-tip=\"Hilfsverteidigung doppelt ihn bevorzugt (wie ein Klick auf ihn im Feld)\">"+(gedoppelt?"Wird gedoppelt":"Doppeln")+"</button>":"<span class=\"hud-kplatz\"></span>")
      +"<button type=\"button\" class=\"hud-knopf\" data-hud-aktion=\"nach\" data-tip=\"Nächster Spieler (→)\">▶</button></div>";
    // <hash-aus> O11: reine Anzeige, nicht im Motor-Hash
    // O11 (13.12.): Mutator-Chips des Spieltags (Mutator = Form, keine Punkte); ein Chip leuchtet, wenn DIESER Spieler den Trait traegt.
    // Liest MUTATOREN und die Traits des Kaders (p.tp/p.tn), schreibt nichts an Spielerobjekte.
    { const spieler=(z.side===0?SQUAD:OPP).find(x=>x.n===z.n), aktion=karte.querySelector(".hud-kaktion");
      if(spieler&&aktion&&(MUTATOREN||[]).length){
        const tr=traitTreffer(spieler), hit=new Set([...tr.pos,...tr.neg].map(mutatorSchluessel));
        const reihe=el("div","hud-kmut"); reihe.appendChild(el("small",null,"Mutatoren"));
        for(const t of MUTATOREN){
          const c=el("span","tchip "+(MUTATOR_NEG.includes(t)?"ab":"auf")+(hit.has(mutatorSchluessel(t))?" hit":""),"+"+traitDe(t));
          c.title=hit.has(mutatorSchluessel(t))?z.n+" hat diesen Wesenszug: Formschub +"+MUTATOR_REGEL.jeTreffer+" auf jedes Attribut (kein Score)":"Mutator des Spieltags, "+z.n+" hat ihn nicht";
          reihe.appendChild(c);
        }
        karte.insertBefore(reihe,aktion);
      } }
    // O11 (13.12.): Basketball zeigt unter den Werten die Skillkarte (Bester Fit, neun Sub-Skills mit Herkunft). Nur Anzeige:
    // liest die Teilwerte der Feldspiel-Einheit, haengt nichts an Spielerobjekte.
    if(disc==="basketball"&&istFeldspiel(disc)){
      const voll=(FSTEAM[z.side]||[]).find(x=>x.id===u.id)||(FSTEAM[0].concat(FSTEAM[1])).find(x=>x.id===u.id);
      if(voll){ const aktion=karte.querySelector(".hud-kaktion"); const sk=baueBasketballSkillkarte(voll); if(aktion)karte.insertBefore(sk,aktion); else karte.appendChild(sk); }
    }
    // </hash-aus>
    karte.hidden=false;
  }

  // ---------- Highlight-Einblender (Weg des alten Callouts: feed(big) -> callout) ----------------
  function hudCallout(txt,caption,titel,seite,kind){
    const p=hudProfil(); if(!p||!document.getElementById("hudEinblender"))return false;
    { const es=document.getElementById("endstand"); if(es&&!es.hidden)return true; }
    const s=seite===1?1:0;
    hudEinblenderOffen={nr:++hudEinblenderZaehler,seite:s,txt,caption,titel:titel||"",kind:kind||"",abIdx:fsZuege.length,bisMs:jetztMs()+3400,gezeichnet:""};
    if(hudEinblenderTimer)ptClear(hudEinblenderTimer);
    hudEinblenderTimer=ptSet(()=>{ const e=document.getElementById("hudEinblender"); if(e){ e.classList.remove("an"); e.hidden=true; } hudEinblenderOffen=null; },3400);
    hudEinblenderTick(p);
    return true;
  }
  // nimmt den stehenden Einblender weg (Zeitfahren 61-14: das Urteil des Schiris hat Vorrang, eine Meldung je Moment); die Meldung bleibt in den Highlights
  function hudEinblenderWeg(){
    if(hudEinblenderTimer){ ptClear(hudEinblenderTimer); hudEinblenderTimer=null; }
    hudEinblenderOffen=null;
    const e=document.getElementById("hudEinblender"); if(e){ e.classList.remove("an"); e.hidden=true; }
  }
  function hudEinblenderTick(p){
    const e=document.getElementById("hudEinblender"); if(!e)return;
    const o=hudEinblenderOffen;
    if(!o){ if(!e.hidden){ e.hidden=true; e.classList.remove("an"); } return; }
    // Der Schuetze steht erst NACH feed() im Protokoll (logZug folgt dem Text) -- deshalb wird er hier
    // nachgeschlagen: der erste Treffer dieser Seite ab dem Zeitpunkt des Einblenders, sonst der letzte davor.
    let wer=null, pkt=0;
    const mitSchuetze=(p.einblenderSchuetze||[]).includes(o.kind);
    for(let i=Math.max(0,o.abIdx-3);mitSchuetze&&i<fsZeiger;i++){
      const z=fsZuege[i];
      if(z.art==="treffer"&&z.seite===o.seite&&z.spieler){ wer=z.spieler; pkt=z.punkte; if(i>=o.abIdx)break; }
    }
    if(!wer&&p.daten.einblenderWer){ if(o.wer===undefined)o.wer=p.daten.einblenderWer(o)||null; wer=o.wer; }
    let statZeile="";
    if(wer&&p.daten.einblenderStat)statZeile=p.daten.einblenderStat(wer,o)||"";
    const sig=o.nr+"|"+(wer?wer.id:"")+"|"+statZeile;
    if(sig===o.gezeichnet)return;
    const neu=!o.gezeichnet||o.gezeichnet.split("|")[0]!==String(o.nr);
    o.gezeichnet=sig;
    e.className="hud-einblender "+(o.seite===0?"h":"a");
    e.innerHTML="<div class=\"hud-eb\">"+(wer?hudPortraitHtml(wer.n,"hud-por eb"):"")
      +"<span class=\"hud-ewort\">"+lsEsc(o.titel?String(o.titel).replace(/!+$/,"")+"!":"")+"</span>"
      +"<span class=\"hud-etxt\"><b>"+lsEsc(wer?wer.n:hudSeitenName(o.seite))+"</b>"
      +"<span>"+lsEsc(statZeile||satzOhneTitel(o.txt,o.titel)||o.txt)+"</span></span>"
      +(pkt&&wer?"<span class=\"hud-eplus t\">+"+pkt+"</span>":"")+"</div>";
    e.hidden=false;
    if(neu){ e.classList.remove("an"); void e.offsetWidth; }
    e.classList.add("an");
  }

  // ---------- Bedienleiste + Tastatur ----------------------------------------------------------
  function hudBedienTick(bed){
    const play=document.getElementById("play"), spd=document.getElementById("spd");
    const ls=lsModus==="band"?"Band":lsModus==="tafel"?"Tafel":"aus";
    const p=hudProfil(), kam=p&&p.kamera?p.kamera.text():null;
    const sig=(play?play.textContent:"")+"|"+(spd?spd.textContent:"")+"|"+ls+"|"+hudVerlaufFilter+"|"+kam;
    if(sig===hudBedienSig)return;
    hudBedienSig=sig;
    bed.innerHTML="<button type=\"button\" class=\"hud-tb prim\" data-hud-aktion=\"play\" data-tip=\"Start / Pause (Leertaste)\">"
      +lsEsc(play?play.textContent:"Start")+"<kbd>␣</kbd></button>"
      +"<button type=\"button\" class=\"hud-tb\" data-hud-aktion=\"tempo\" data-tip=\"Tempo umschalten (T)\">"+lsEsc(spd?spd.textContent.replace("Tempo ",""):"1×")+"<kbd>T</kbd></button>"
      +"<button type=\"button\" class=\"hud-tb\" data-hud-aktion=\"stand\" aria-pressed=\""+(ls!=="aus")+"\" data-tip=\"Live-Stand: Band → Tafel → aus (L)\">Stand: "+ls+"<kbd>L</kbd></button>"
      +"<button type=\"button\" class=\"hud-tb\" data-hud-aktion=\"karte\" data-tip=\"Spielerkarte öffnen und durchschalten (← →), schließen mit Esc\">Spieler<kbd>←→</kbd></button>"
      +"<button type=\"button\" class=\"hud-tb\" data-hud-aktion=\"filter\" data-tip=\"Spielverlauf-Filter durchschalten (V)\">Filter<kbd>V</kbd></button>"
      // KAMERA (Climbing, 18.11.): Regie -> Totale -> Folgen, nur wenn das Profil Kamera-Modi kennt.
      +(kam?"<button type=\"button\" class=\"hud-tb"+(p.kamera.modus()!=="regie"?" an":"")+"\" data-hud-aktion=\"kamera\" aria-pressed=\""+(p.kamera.modus()!=="regie")
        +"\" data-tip=\"Kamera: Regie → Totale → Folgen (K). Folgen: Klick auf eine Spielerleiste\">Kamera: "+lsEsc(kam)+"<kbd>K</kbd></button>":"");
  }
  function hudAktion(a){
    if(a==="play"){ const b=document.getElementById("play"); if(b)b.click(); }
    else if(a==="tempo"){ const b=document.getElementById("spd"); if(b)b.click(); }
    else if(a==="stand")liveStandModusWeiter();
    else if(a==="karte")hudKarteSchritt(0);
    else if(a==="vor")hudKarteSchritt(-1);
    else if(a==="nach")hudKarteSchritt(1);
    else if(a==="zu")hudKarteOeffnen(null);
    else if(a==="doppeln"){ if(hudKarteId!=null)fokusUmschalten(hudKarteId); hudKarteSig=""; }
    else if(a==="kamera"){ const p=hudProfil(); if(p&&p.kamera)p.kamera.weiter(); }
    else if(a==="folgen"){ const p=hudProfil(); if(p&&p.kamera)p.kamera.folgen(hudKarteId); hudKarteSig=""; }
    else if(a==="filter"){
      const p=hudProfil(); if(!p)return;
      const ids=p.verlaufFilter.map(f=>f[0]);
      hudFilterSetzen(ids[(ids.indexOf(hudVerlaufFilter)+1)%ids.length]);
    }
    hudBedienSig=""; hudSysTick(true);
  }
  function hudFilterSetzen(id){
    hudVerlaufFilter=id; hudVerlaufSig=""; hudBedienSig="";
    const dock=document.getElementById("hudDock");
    if(dock)dock.querySelectorAll("[data-hud-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.hudFilter===id)));
  }
  function hudTaste(ev){
    if(instanzGestoppt||cv.isConnected===false){ try{document.removeEventListener("keydown",hudTaste);}catch{} return; }
    if(!hudProfil()||!cv.offsetParent)return;
    if(ev.ctrlKey||ev.metaKey||ev.altKey)return;
    const z=ev.target, tag=z&&z.tagName;
    if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(z&&z.isContentEditable))return;
    const k=ev.key;
    // PAUSE-FIX (30.11.): die Leertaste gehoert der Pause, auch wenn ein ANDERER Knopf den Fokus hat (Tempo, Vollbild, Ton ...):
    // sonst loeste der Browser dessen Klick aus und das Spiel lief weiter. Nur Knoepfe mit eigenem Aktionsziel behalten ihren Klick.
    if(k===" "){ if(ev.repeat){ ev.preventDefault(); return; } ev.preventDefault(); hudAktion("play"); }
    else if((k==="t"||k==="T")&&!ev.repeat){ ev.preventDefault(); hudAktion("tempo"); }
    else if((k==="v"||k==="V")&&!ev.repeat){ ev.preventDefault(); hudAktion("filter"); } // 29.11.: F gehoert dem HUD (Vollbild), Filter liegt auf V
    else if((k==="k"||k==="K")&&!ev.repeat&&hudProfil().kamera){ ev.preventDefault(); hudAktion("kamera"); }
    else if(k==="ArrowLeft"){ ev.preventDefault(); hudKarteSchritt(-1); }
    else if(k==="ArrowRight"){ ev.preventDefault(); hudKarteSchritt(1); }
    else if(k==="Escape"&&hudKarteId!=null){ ev.preventDefault(); ev.arenaVerbraucht=true; hudKarteOeffnen(null); } // Marke: die App-Huelle verlaesst die Arena dann nicht zugleich
  }
  // Leertaste LOS: der Browser klickt einen fokussierten Knopf erst beim Loslassen -- hudTaste hat die Pause schon gebucht, also den Klick abfangen.
  function hudTasteHoch(ev){
    if(instanzGestoppt||cv.isConnected===false){ try{document.removeEventListener("keyup",hudTasteHoch);}catch{} return; }
    if(ev.key!==" "||!hudProfil()||!cv.offsetParent||ev.ctrlKey||ev.metaKey||ev.altKey)return;
    const z=ev.target, tag=z&&z.tagName;
    if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(z&&z.isContentEditable))return;
    ev.preventDefault();
  }
  function hudSysInit(){
    if(hudSysInitDone)return; hudSysInitDone=true;
    try{
      const klick=(ev)=>{
        const t=ev.target&&ev.target.closest?ev.target.closest("[data-hud-aktion],[data-hud-spieler],[data-hud-filter]"):null;
        if(!t)return;
        if(t.dataset.hudFilter){ hudFilterSetzen(t.dataset.hudFilter); hudSysTick(true); return; }
        if(t.dataset.hudSpieler!=null&&t.dataset.hudSpieler!==""){ hudKarteOeffnen(Number(t.dataset.hudSpieler)); return; }
        if(t.dataset.hudAktion)hudAktion(t.dataset.hudAktion);
      };
      for(const id of ["hudDock","hudKarte","hudBedien"]){ const e=document.getElementById(id); if(e&&e.addEventListener)e.addEventListener("click",klick); }
      if(document.addEventListener){ document.addEventListener("keydown",hudTaste); document.addEventListener("keyup",hudTasteHoch); }
    }catch{}
  }

  // ---------- Takt: aus loop() neben liveStandTick() (jedes Bild; Dock/Karte hoechstens 4x/s) ---
  let hudWarnungGemeldet=false;
  function hudWarnung(e){ if(hudWarnungGemeldet)return; hudWarnungGemeldet=true; try{ console.warn("HUD-System: "+(e&&e.message||e)); }catch{} }
  function hudSysTick(sofort){
    if(typeof document==="undefined")return;
    const kopf=document.getElementById("hudKopf");
    if(!kopf)return;
    const haupt=kopf.parentElement;
    const p=hudProfil();
    const aktivSig=p?disc:null;
    if(aktivSig!==hudSysProfilAktiv){
      hudSysProfilAktiv=aktivSig;
      if(haupt&&haupt.classList){ haupt.classList.toggle("hud-sys",!!p); if(p)haupt.dataset.hudDisc=disc; else delete haupt.dataset.hudDisc; }
      hudKopfSig=""; hudDockSig=""; hudBedienSig=""; hudKarteId=null; hudKarteSig=""; hudEinblenderOffen=null;
      for(const id of ["hudKopf","hudDock","hudKarte","hudEinblender","hudBedien"]){ const e=document.getElementById(id); if(e){ e.hidden=true; if(!p)e.innerHTML=""; } }
    }
    hudKpZeileAufraeumen();
    if(!p)return;
    hudSysInit();
    if(hudSysDisc!==disc){ hudSysDisc=disc; hudVerlaufFilter="alle"; }
    hudVerlaufNachfuehren(p);
    if(kopf.hidden)kopf.hidden=false;
    hudKopfTick(p,kopf);
    const jetzt=jetztMs();
    const dock=document.getElementById("hudDock"), karte=document.getElementById("hudKarte"), bed=document.getElementById("hudBedien");
    // Am Spielende genau EINMAL ungedrosselt, damit Leisten/Karte den gebuchten Endstand zeigen.
    const endeNeu=!!done&&!hudEndeGezeichnet; hudEndeGezeichnet=!!done;
    if(sofort||endeNeu||jetzt-hudLetzterDockTick>=250){
      hudLetzterDockTick=jetzt;
      if(dock){ if(dock.hidden)dock.hidden=false; hudDockTick(p,dock); }
      if(karte)hudKarteTick(p,karte);
      if(bed){ if(bed.hidden)bed.hidden=false; hudBedienTick(bed); }
    }
    hudEinblenderTick(p);
  }
  // KONTROLLPUNKT-ZEILE AUFRAEUMEN (Chris' Screenshot 17.11.): #kpzeile ("Kontrollpunkte"/"Lebende 3 · 3 · 3")
  // schaltet nur updateHud() (Kampf-Chassis) ein und aus. Nach Battlefield blieb sie deshalb in Basketball
  // und jeder anderen Nicht-Kampf-Disziplin mit dem alten Battlefield-Wert stehen. Fuer jedes andere Chassis
  // ist sie bedeutungslos -- hier ausgeblendet, unabhaengig vom HUD-Profil. Reine Anzeige.
  function hudKpZeileAufraeumen(){
    if(!(istFeldspiel(disc)||istBuehne(disc)||istBahn(disc)))return;
    const kz=document.getElementById("kpzeile");
    if(kz&&kz.style.display!=="none")kz.style.display="none";
  }
  // Lesesonde fuer Tests/QA: was die HUD-Bauteile gerade zeigen, und was gebucht ist.
  function hudProbe(){
    const p=hudProfil();
    const {w,zeilen}=hudZeilen();
    const kopf=document.getElementById("hudKopf"), dock=document.getElementById("hudDock");
    const txt=(root,key)=>{ const e=root&&root.querySelector("[data-hf=\""+key+"\"]"); return e?e.textContent:null; };
    return {aktiv:!!p,disc,status:(HUD_PROFIL[disc]||{}).status||null,
      profile:Object.fromEntries(Object.entries(HUD_PROFIL).map(([k,v])=>[k,v.status])),
      gebucht:{stand:p?p.daten.stand():[fsPunkte[0],fsPunkte[1]],score:(document.getElementById("score")||{}).textContent||"",
        spieler:zeilen.map(z=>({id:z.u&&z.u.id,n:z.n,seite:z.side,kernId:p?hudSpaltenVon(p,z).kern:null,
          kern:p?hudWertText(hudSpalte(w,hudSpaltenVon(p,z).kern),z):null,
          leiste:p?hudSpaltenVon(p,z).leiste.map(id=>hudWertText(hudSpalte(w,id),z)):[],fouls:p&&p.daten.fouls?(p.daten.fouls().get(z.u&&z.u.id)||0):0,
          roh:p?{passYards:z.u.passYards||0,laufYards:z.u.laufYards||0,fangYards:z.u.fangYards||0,punkte:z.u.punkte||0,assists:z.u.assists||0,
            feldwuerfe:z.u.feldwuerfe||0,saves:z.u.saves||0,gegentore:z.u.gegentore||0,strafminuten:z.u.strafminuten||0}:null})),
        lauf:p&&p.daten.lauf?p.daten.lauf():null,zuege:fsZeiger},
      gezeigt:{stand:[txt(kopf,"stand0"),txt(kopf,"stand1")],uhr:txt(kopf,"uhr"),zusatz:txt(kopf,"zusatz"),
        lauf:[0,1].map(s=>{ const e=kopf&&kopf.querySelector("[data-hf=\"lauf"+s+"\"]"); return e&&!e.hidden?e.textContent:null; }),
        stat:[0,1].map(s=>{ const e=kopf&&kopf.querySelector("[data-hf=\"stat"+s+"\"]"); return e&&!e.hidden?e.textContent:null; }),
        bank:p&&dock?zeilen.map(z=>{ const e=dock.querySelector("[data-hf=\"s"+(z.u&&z.u.id)+"\"]"); return e&&!e.hidden?e.textContent:null; }):[],
        spieler:p&&dock?zeilen.map(z=>({id:z.u&&z.u.id,kern:txt(dock,"k"+(z.u&&z.u.id)),
          leiste:hudSpaltenVon(p,z).leiste.map(id=>txt(dock,id+(z.u&&z.u.id))),
          fouls:Number(((dock.querySelector("[data-hf=\"f"+(z.u&&z.u.id)+"\"]")||{}).dataset||{}).n||0)})):[],
        verlauf:hudVerlauf.map(r=>({i:r.i,art:r.art,kat:r.kat,seite:r.seite,stand:r.stand,text:r.text,label:r.label})),
        filter:hudVerlaufFilter,karte:hudKarteId,
        einblender:hudEinblenderOffen?{titel:hudEinblenderOffen.titel,seite:hudEinblenderOffen.seite}:null}};
  }

  // ARENA-HUD "SPIELERLEBNIS" (28.11., docs/design/arena-hud-bau-28-11.md): EINE Lesesonde fuer das HUD des Hosts
  // (app/foundation/battle-arena/ArenaHudErlebnis.tsx). Sie liefert je Spieler den Rohwert, den die Buchung am Ende
  // liest (dieselbe Groesse wie der Boxscore von spieleFeldspiel()/spieleBuehne*()/spieleBahn(): feldspielWert, u.summe,
  // die Laeuferpunkte aus bahnTeamstand()), auf dem bisher ENTHUELLTEN Stand, dazu seinen Fortschritt 0..1 -- daraus
  // rechnet der Host mit derselben PP-Kurve wie die Buchung den Live-Impact (gezeigt = gebucht). Reine Anzeige: liest nur,
  // ruft kein rr(), schreibt nichts, haengt keine Felder an Spieler- oder Laeuferobjekte (Fingerabdruck).
  function hudErlebnisStand(){
    // <hash-aus> Eiskunstlauf: Punkte eines Sprungs erst bei der Landung zeigen (46-14); reine Anzeige
    if(typeof eisOffen==="function"&&istBuehne(disc)&&eisOffen())return eisMitStand(hudErlebnisStand);
    // </hash-aus>
    const txt=(id)=>{ const e=document.getElementById(id); return e?(e.textContent||"").trim():""; };
    const kl01=(x)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
    const chassis=istFeldspiel(disc)?"feldspiel":istBuehne(disc)?"buehne":istBahn(disc)?"bahn":"kampf";
    const basis={disc, chassis, laeuft:!!running, done:!!done, tempo:speed,
      stand:txt("score"), uhr:txt("clock"), phase:txt("phase"), suffix:txt("klsuffix"),
      wertungsModus:wertungsModusVon(disc), pod:null, spieler:[], duelle:null, fortschritt:0, seiten:null, zusatz:null};
    // VIER-TEAM-PODS (Mini-DM, Battlefield, Bahn-Pod): schlicht -- nur der Stand der Gruppe, keine Spielerkarten.
    if(disc==="mini-dm"){
      // 29.11.: Teams mit Platz/Punkten und die Paarungsliste (Runde 1-6) fuers Blatt des HUD (die Liste stand vorher im Bild und
      // wurde beim Aufraeumen entfernt). Liest nur das DOM der Mini-DM-Buehne.
      const teams=Array.from(document.querySelectorAll("#mdffaTeams .mdffa-team")).map((k,i)=>{
        const m=/mdffa-c(\d)/.exec(k.className)||[], pk=k.querySelector(".mdffa-punkte"), wartet=k.classList.contains("mdffa-wartet");
        return {seite:+(m[1]||i), name:((k.querySelector(".mdffa-name")||{}).textContent||"").trim(), platz:wartet?null:i+1,
          anzeige:pk&&pk.firstChild?String(pk.firstChild.textContent||"").trim():""};
      });
      const paarungen=Array.from(document.querySelectorAll("#mdffaPaarungen .mdffa-paarung")).map(b=>({titel:((b.querySelector("b")||{}).textContent||"").trim(),
        text:Array.from(b.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim()}));
      basis.pod={art:"mini-dm",teams:teams.length?teams:null,paarungen:paarungen.length?paarungen:null};
      // <hash-aus> Endstand erreicht (Merker aus 80-01/83-01): das HUD zeigt dann den Endbildschirm.
      if(mdffaEndstandGezeigt){ basis.done=true; basis.laeuft=false; }
      // </hash-aus>
      return basis;
    }
    // STAFFEL „GROSS“ (18.12., 84-05 staffelGrossHudDaten ueber sgzAnschlussHudDaten): alle Teams der Liga mit Platz, Abstand, Punkte-Vorschau und Bilanz
    if(istBahn(disc)&&sgzAnschlussAktiv()){
      const g=sgzAnschlussHudDaten();
      if(g){ Object.assign(basis,{pod:g.pod,fortschritt:g.fortschritt}); if(g.stand)basis.stand=g.stand; if(g.uhr)basis.uhr=g.uhr;
        basis.staffelGross={runde:g.runde,runden:g.runden,punkteLeiter:g.punkteLeiter,bilanzSpalte:g.bilanzSpalte,teams:g.teams,eigeneSeite:g.eigeneSeite};
        return basis; }
    }
    if(istBahn(disc)&&bahnPodAnzeigeAktiv()){
      const st=bahnPodLiveStand();
      // Ziel, Streckenanteil, Teamfarbe und Ligapunkte fuer die EINE Teamzeile des HUD (29.11.: dieselben Teams standen dreimal im Bild).
      // Neue Objekte nur im HUD-Stand, nichts an Laeufer-/Spielerobjekten.
      const schnittS=(s)=>{ const art=BA(); if(art.staffel)return gesamtfortschritt(s); const g=LAEUFER.filter(u=>u.seite===s); return g.length?g.reduce((a,u)=>a+u.pos,0)/g.length:0; };
      basis.pod={art:"bahn",teams:st.reihe.map(t=>({seite:t.side,name:t.name,platz:t.platz,anzeige:t.anzeige,
        ziel:rennFertig.filter(x=>x.seite===t.side&&!x.raus).length, pct:Math.max(0,Math.min(100,Math.round(schnittS(t.side)*100))),
        farbe:bahnSeitenFarbe(t.side), liga:st.done?podPunkteGezeigt(t.ligaPunkte,disc):null}))};
      basis.fortschritt=done?1:kl01(LAEUFER.length?LAEUFER.reduce((a,u)=>a+(u.fertig!=null?1:kl01(u.pos)),0)/LAEUFER.length:0);
      return basis;
    }
    if(disc==="battlefield"&&bfPodAktiv()){
      const pl=bfPodPlatzierung();
      // 29.11.: Lebende, Orte und Respawn je Team fuer die EINE Teamzeile des HUD (vorher zeichnete der Motor sie als zweite Tafel
      // ueber das Bild). Gleiche Quellen wie zeichneBfPodTafel; neue Objekte nur im HUD-Stand, nichts an Spielerobjekten.
      const d5=bfIstD5(KP.pod.format), frei5=KP.pod.format==="domination5frei", tHud=t;
      basis.pod={art:"battlefield",teams:Array.from({length:KP.pod.N},(_,s)=>{
        const e={seite:s,name:kampfTeamName(s),platz:pl&&pl.platz?pl.platz[s]:null,anzeige:pl&&pl.punkte?String(Math.round(pl.punkte[s]||0)):"",
          farbe:kampfSeitenFarbe(s), lebend:U.filter(u=>u.side===s).map(u=>!u.down), raus:KP.pod.rausT[s]!=null};
        if(d5){
          e.orte=KP.orte.map((o,i)=>({mein:o.besitz===s,doppelt:frei5&&i===BF_D5F.mitte,gefahr:o.besitz===s&&o.erobertVon!=null&&o.erobertVon!==s&&o.fortschritt>0}));
          const wartend=U.filter(u=>u.side===s&&u.down&&u.bfRespawnT!=null&&u.bfRespawnT>tHud);
          const haelt=KP.orte.filter(o=>o.besitz===s).length;
          if(wartend.length)e.info="↻ "+wartend.slice(0,1).map(u=>{ const nm=String(u.n).split(" ").pop(); return (nm.length>9?nm.slice(0,8)+"…":nm)+" "+Math.max(1,Math.ceil(u.bfRespawnT-tHud))+" s"; }).join(", ")+(wartend.length>1?" +"+(wartend.length-1):"");
          else if(frei5)e.info="+"+KP.orte.reduce((a,o,i)=>a+(o.besitz===s?(i===BF_D5F.mitte?BF_D5F.mitteFaktor:1):0),0)+" P/s";
          else e.info=haelt+" von "+KP.orte.length+" Orten";
        }
        return e;
      })};
      basis.fortschritt=done?1:0;
      return basis;
    }
    // FOOTBALL-GOAL-LINE-STAND (30.11.): Fortschritt je Spieler aus den Serien, Duell-Leiste (Slot i gegen Slot i nach dem Impact), Stand im
    // Mass der Buchung (gfSeiten). Werte = gfWert auf dem gezeigten Stand (gezeigt = gebucht).
    if(chassis==="feldspiel"&&disc==="football"&&GF){
      const tt=fsT;
      basis.fortschritt=done?1:kl01(tt/Math.max(1,GF.dauer));
      basis.seiten=gfSeiten();
      basis.wertungsModus=GF.wertung;
      basis.footballFormat="goalline";
      const sj=gfSerieJetzt(tt), vj=gfVersuchJetzt(tt);
      basis.goalline=sj&&vj?{serie:sj.nr+1,serien:GF.serien.length,versuch:vj.down,versuche:GF_REGEL.downs,seite:sj.seite,yards:+(tt>=vj.tEnde?vj.rest:vj.rem).toFixed(2),laeufer:vj.O[vj.c].n,td:[GF.td[0],GF.td[1]]}:null;
      const duelle=gfDuelle();
      for(const s of [0,1])for(const u of (FSTEAM[s]||[])){
        const z=GF.zahl.get(u)||{};
        const brett=duelle.findIndex(d=>d.a===u||d.b===u);
        basis.spieler.push({n:u.n, seite:s, wert:gfWert(u), fortschritt:done?1:kl01(tt/Math.max(1,GF.dauer)), art:"summe", torwart:false,
          basis:0, brett:brett>=0?brett:null, live:null,
          gf:{tds:z.tds||0,laeufe:z.laeufe||0,yards:+(z.yards||0).toFixed(2),bloecke:z.bloecke||0,blockSiege:z.blockSiege||0,guete:+(z.erw||0).toFixed(2),
            dran:!!(gfVersuchJetzt(tt)&&!done)}});
      }
      basis.duelle=duelle.map((d,i)=>{
        const r=d.stand[0]>d.stand[1]?1:d.stand[0]<d.stand[1]?0:0.5;
        return {brett:i, a:[d.a.n], b:[d.b.n], status:d.fertig?"fertig":d.begonnen?"live":"offen", dran:false, stand:[d.stand[0],d.stand[1]],
          punkte:d.fertig?r:null, label:"Slot "+(i+1)};
      });
      // <hash-aus> GOAL LINE (23.12.): die Mitte des Arena-HUDs nennt Serie und Versuch statt "Duell 1 von 6". Reine Anzeige.
      if(!done&&sj&&vj)basis.duellText="Serie "+(sj.nr+1)+" · "+vj.down+". Versuch";
      // </hash-aus>
      return basis;
    }
    // HOCKEY-SHOOTOUT (29.11.): Fortschritt je Spieler aus seinen Fenstern, Duell-Leiste (Schuetze i gegen Schuetze i, Torwart
    // gegen Torwart), Stand im Mass der Buchung (hsSeiten). Werte = hsWert auf dem gezeigten Stand (gezeigt = gebucht).
    if(chassis==="feldspiel"&&disc==="hockey"&&HS){
      const tt=fsT;
      basis.fortschritt=done?1:kl01(tt/Math.max(1,HS.dauer));
      basis.seiten=hsSeiten();
      basis.wertungsModus=HS.wertung;
      basis.hockeyModus="shootout";
      const anteil=(fs)=>{ if(!fs.length)return 1; let a=0; for(const f of fs)a+=kl01((tt-f.start)/Math.max(0.1,f.ende-f.start)); return kl01(a/fs.length); };
      const duelle=hsDuelle();
      for(const s of [0,1])for(const u of (FSTEAM[s]||[])){
        const z=HS.zahl.get(u)||{}, t=hsWertTeile(u)||{};
        const eigene=HS.fenster.filter(f=>f.schuetze===u), gegen=HS.fenster.filter(f=>f.tw===u);
        const brett=duelle.findIndex(d=>d.a===u||d.b===u);
        basis.spieler.push({n:u.n, seite:s, wert:hsWert(u), fortschritt:done?1:anteil(u.torwart?gegen:eigene), art:"summe", torwart:!!u.torwart,
          basis:u.torwart?(t.basis||0):0, brett:brett>=0?brett:null, live:null,
          hs:{tore:z.tore||0,schuesse:z.schuesse||0,xg:+(z.xg||0).toFixed(2),paraden:z.saves||0,gegentore:z.gegentore||0,twSchuesse:z.twSchuesse||0,
            dran:HS.fenster.some(f=>(f.schuetze===u||f.tw===u)&&tt>=f.ansage&&tt<f.ende)}});
      }
      basis.duelle=duelle.map((d,i)=>{
        const r=d.art==="torwart"?(d.stand[0]<d.stand[1]?1:d.stand[0]>d.stand[1]?0:0.5):(d.stand[0]>d.stand[1]?1:d.stand[0]<d.stand[1]?0:0.5);
        return {brett:i, a:[d.a.n], b:[d.b.n], status:d.fertig?"fertig":d.begonnen?"live":"offen", dran:!!d.dran, stand:[d.stand[0],d.stand[1]],
          punkte:d.begonnen||d.fertig?r:null, ...(d.art==="torwart"?{weniger:true,label:"Torwart · Gegentore"}:{label:"Schütze "+(i+1)})};
      });
      // <hash-aus> PENALTY (23.12.): die Mitte des Arena-HUDs nennt den laufenden Schuetzen statt "Duell 1 von 6". Reine Anzeige.
      { const fj=hsFensterJetzt(tt); if(!done&&fj)basis.duellText="Lauf "+(fj.nr+1)+" von "+HS.fenster.length; }
      // </hash-aus>
      return basis;
    }
    // BASKETBALL-DREIER-SHOOTOUT (29.11.): Fortschritt je Spieler aus seinen Duellen, Duell-Leiste (Schuetze i gegen Schuetze i),
    // Stand im Mass der Buchung (bdSeiten). Werte = bdWert auf dem gezeigten Stand (gezeigt = gebucht).
    if(chassis==="feldspiel"&&disc==="basketball"&&BD){
      const tt=fsT;
      basis.fortschritt=done?1:kl01(tt/Math.max(1,BD.dauer));
      basis.seiten=bdSeiten();
      basis.wertungsModus=BD.wertung;
      basis.basketballFormat="dreier";
      { const ft=bdFensterText(bdFensterJetzt(tt)); basis.duellText=done?null:ft.kopf; basis.duellDurchgang=done?null:(ft.durchgang||null); }
      const anteil=(fs)=>{ if(!fs.length)return 1; let a=0; for(const f of fs)a+=kl01((tt-f.start)/Math.max(0.1,f.ende-f.start)); return kl01(a/fs.length); };
      const duelle=bdDuelle();
      for(const s of [0,1])for(const u of (FSTEAM[s]||[])){
        const z=BD.zahl.get(u)||{};
        const eigene=BD.fenster.filter(f=>f.schuetzen.includes(u));
        const brett=duelle.findIndex(d=>d.a===u||d.b===u);
        basis.spieler.push({n:u.n, seite:s, wert:bdWert(u), fortschritt:done?1:anteil(eigene), art:"summe", torwart:false,
          basis:0, brett:brett>=0?brett:null, live:null,
          bd:{punkte:z.punkte||0,wuerfe:z.wuerfe||0,treffer:z.treffer||0,guete:+(z.xp||0).toFixed(2),
            dran:BD.fenster.some(f=>f.schuetzen.includes(u)&&tt>=f.ansage&&tt<f.ende)}});
      }
      basis.duelle=duelle.map((d,i)=>{
        const r=d.stand[0]>d.stand[1]?1:d.stand[0]<d.stand[1]?0:0.5;
        return {brett:i, a:[d.a.n], b:[d.b.n], status:d.fertig?"fertig":d.begonnen?"live":"offen", dran:!!d.dran, stand:[d.stand[0],d.stand[1]],
          punkte:d.begonnen||d.fertig?r:null, label:"Duell "+(i+1)};
      });
      return basis;
    }
    if(chassis==="feldspiel"){
      const dauer=spieldauerVon(disc)||0;
      const p=done?1:(dauer>0?kl01(fsT/dauer):0);
      basis.fortschritt=p;
      basis.seiten=[fsPunkte[0],fsPunkte[1]];
      for(const s of [0,1])for(const u of (FSTEAM[s]||[]))
        // `basis`: der feste Sockel des Werts, der nicht mit dem Spiel waechst (Hockey-Torwart, s. feldspielWert) -- die
        // Hochrechnung rechnet ihn nicht ein zweites Mal hoch.
        basis.spieler.push({n:u.n, seite:s, wert:feldspielWert(u,disc), fortschritt:p, art:"summe", torwart:!!u.torwart,
          basis:(disc==="hockey"&&u.torwart)?(hkTwAn()?HK_TW_REGEL.basis:HK_TW_BASIS):0, live:null});
      if(boKarteSteht())basis.ohneEinblender=true;   // Best-of (71-09): kein "laeuft heiss" ueber der Lagekarte
      return basis;
    }
    if(chassis==="buehne"){
      const art=BB();
      const p=done?1:(buehneQueue.length?kl01(buehneZeiger/buehneQueue.length):0);
      basis.fortschritt=p;
      { const bs=buehneStand(); basis.seiten=bs&&Number.isFinite(bs.a)&&Number.isFinite(bs.b)?[bs.a,bs.b]:null; }
      // Tennis (29.12.): alle Duelle laufen verschraenkt, `buehneStand()` zaehlt nur fertige und stuende bis zum Schluss auf 0 : 0. Die grosse
      // Anzeige zeigt darum den laufenden Duellstand, dieselbe Quelle wie #score (buehneDuellStandText). Nur Anzeige; am Ende gilt buehneStand().
      if(art.tennis&&!done){ const z=buehneDuellStandText().split(":").map(x=>parseFloat(x.trim().replace(/^½$/,"0.5").replace("½",".5").replace(",","."))); if(z.length===2&&z.every(Number.isFinite))basis.seiten=z; }
      // Breaking (23.12.): `seiten` zaehlt die noch Stehenden (Sieger, E1), angezeigt werden wie bei der Buchung die besiegten Gegner.
      if(art.gauntlet){ basis.besiegt=[gauntletBesiegt(0),gauntletBesiegt(1)]; basis.suffix=basis.suffix.replace("Verbliebene","Besiegte"); }
      // <hash-aus> Nachbesserung S2 (18.12.): Lesestand der Doppelbuehne fuer das Kopfband (46-07 showcaseHudBlock, dieselbe Quelle wie Kopf und Buchung); reine Anzeige
      if(art.showcase&&typeof showcaseHudBlock==="function"){ const sh=showcaseHudBlock(); if(sh)basis.showcase=sh; }
      // </hash-aus>
      // DIE SCHICHT (29.11.): Fortschritt = Schichtzeit, Wertungsmodus und Duelle (Slot gegen Slot) im Mass der Buchung (ghSchichtStand).
      // Die Tragenote (`u.summe`) steht erst am Ende: bis dahin Fortschritt 0 und Art "stand" (das HUD zeigt die Erwartung), kein Spoiler.
      const schicht=!!(art.heben&&SANDSACK_PAR_SZENE);
      if(art.heben&&SEIL){ basis.fortschritt=done?1:kl01(SEIL.t/Math.max(1,SEIL.T)); basis.gewichthebenFormat="seil"; basis.seilDauer=Math.round(SEIL.T); }
      if(schicht){
        const sz=SANDSACK_PAR_SZENE, tau=done?sz.T:Math.max(0,sspTau(sz));
        basis.fortschritt=done?1:kl01(tau/Math.max(1,sz.T));
        basis.gewichthebenFormat="schicht";
        const gs=ghSchichtStand(done?Infinity:tau);
        basis.wertungsModus=gs.modus;
        if(gs.modus==="solo"){
          const F=SANDSACK_PAR_FILM, G=ghSchichtGutschrift(F), slotKg=[0,1].map(sd=>{ const m=new Map(); F.seiten[sd].traeger.forEach((tr,i)=>{ const sl=tr.u&&tr.u.schichtSlot;
            if(sl!=null)m.set(sl,{n:tr.u.n,kg:Math.round(G[sd].filter(g=>g.i===i&&(done||g.t<=tau+1e-9)).reduce((x,g)=>x+g.kg,0))}); }); return m; });
          basis.duelle=[...slotKg[0].keys()].filter(k=>slotKg[1].has(k)).sort((x,y)=>x-y).map(k=>{
            const A=slotKg[0].get(k), B=slotKg[1].get(k), r=A.kg>B.kg?1:A.kg<B.kg?0:0.5, begonnen=done||A.kg>0||B.kg>0;
            return {brett:k, a:[A.n], b:[B.n], status:done?"fertig":begonnen?"live":"offen", dran:false, stand:[A.kg,B.kg], punkte:begonnen?r:null, label:"Slot "+(k+1)}; });
        }
      }
      for(const u of TEILNEHMER){
        const n=u.runden?u.runden.length:0, eigen=n>0?kl01(((u.aktuell??-1)+1)/n):p;
        if(schicht){
          const sv=sspSichtbar(u);
          basis.spieler.push({n:u.n, seite:u.side, wert:done?(u.summe||0):0, fortschritt:done?1:0, art:"stand", brett:u.schichtSlot==null?null:u.schichtSlot, live:null,
            gs:{kg:Math.round(sv.beitrag), slot:u.schichtSlot==null?null:u.schichtSlot, station:u.parStation==null?null:u.parStation,
              stationen:(sv.stationen||[]).map(x=>x+1), wechsel:sv.wechsel||0, saecke:Math.round((sv.saecke||0)*10)/10}});
          continue;
        }
        // Gewichtheben: `u.summe` ist der fertige Zweikampf (in bauBuehne gerechnet) -- live zaehlt nur das Gezeigte.
        const wert=art.heben?(SEIL?seilArbeit(u):done?(u.summe||0):hebenSichtbareSumme(u)):(u.summe||0);   // auch beim letzten Versuch erst nach dem Urteil
        // Breaking (Tag-Team): der Peiniger punktet in den Runden des Gegners -- der Fortschritt ist der der Kette.
        // Tauziehen: die Zugarbeit waechst mit dem Spiel (keine Versuche) -- Fortschritt = gespielter Anteil, Hochrechnung als Summe.
        basis.spieler.push({n:u.n, seite:u.side, wert, fortschritt:done?1:(art.gauntlet?p:(art.heben&&SEIL?basis.fortschritt:eigen)), art:art.heben&&!SEIL?"stand":"summe",
          brett:art.heben&&u.duellNr!=null?u.duellNr:(u.brett==null?null:(u.rubberIdx??u.brett)), live:null});
      }
      // GEWICHTHEBEN-DUELLE (06.12., docs/design/heben-duell-leiste-06-12.md): die Duell-Leiste des HUD zeigt die Paarung des Motors
      // (`duellNr`, Slot gegen Slot aus baueHebenDuelle) und dasselbe Urteil wie der Score-Bug (hebenDuellEntschieden mit Lampe).
      // Vorher fiel das HUD auf eine eigene Paarung nach Impact zurueck (Platz 1 gegen Platz 1) und zaehlte andere Duelle als Banner
      // und Buchung. Reine Anzeige: liest nur, schreibt nichts, kein rr().
      if(art.heben&&!schicht){
        const k2=[]; for(const u of TEILNEHMER)if(u.duellNr!=null&&!k2.includes(u.duellNr))k2.push(u.duellNr);
        const lz=buehneQueue.length?buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)]:null;
        const wertH=(u)=>done?(u.summe||0):hebenSichtbareSumme(u);
        basis.duelle=k2.sort((x,y)=>x-y).map(k=>{
          const a=TEILNEHMER.find(u=>u.side===0&&u.duellNr===k), b=TEILNEHMER.find(u=>u.side===1&&u.duellNr===k);
          if(!a||!b)return null;
          const zu=hebenDuellEntschieden(a,true), begonnen=(a.aktuell??-1)>=0||(b.aktuell??-1)>=0;
          const pa=zu?(a.duellGewonnen?1:b.duellGewonnen?0:0.5):null;
          return {brett:k, a:[a.n], b:[b.n], status:zu?"fertig":begonnen?"live":"offen", dran:!done&&!!lz&&lz.duellNr===k,
            stand:begonnen?[Math.round(wertH(a)),Math.round(wertH(b))]:null, punkte:pa, label:"Duell "+(k+1), einheit:"Sinclair"};
        }).filter(Boolean);
      }
      // SOLO-DUELLE DER AUFTRITT-BUEHNEN (23.12.): keine festen Bretter, die Duellkarten zeigen die Paarung des Stands (wmBuehneStand()).
      if(wmAnders(disc)&&!art.duell&&!art.heben&&!(art.showcase&&showcaseDoppelAktiv()))
        basis.soloPaare=wmSoloKarten(TEILNEHMER.filter(u=>u.side===0),TEILNEHMER.filter(u=>u.side===1),wmAuftrittWert,!done);
      if(art.duell){
        const keys=[]; for(const u of TEILNEHMER){ const k=u.brett==null?null:(u.rubberIdx??u.brett); if(k!=null&&!keys.includes(k))keys.push(k); }
        const laufend=duellLaufendesBrett(), welle=art.schach?schachWelleJetzt():null;
        // SCHACH ZWEI BRETTER (23.12.): Kopfzeile nennt beide laufenden Bretter und die Partie statt "Duell n von m".
        if(welle&&!done){
          basis.duellText=welle.bretter.length>1?"Bretter "+welle.bretter.map(k=>k+1).join(" + "):"Brett "+(welle.bretter[0]+1);
          const u=TEILNEHMER.find(x=>x.brett===welle.bretter[0]);
          if(u&&bnBloecke(art)>1)basis.duellDurchgang="Partie "+(bnBlockVon(art,Math.max(0,u.aktuell??0))+1)+" von "+bnBloecke(art);
        }
        basis.duelle=keys.sort((a,b)=>a-b).map(k=>{
          const a=TEILNEHMER.filter(u=>u.side===0&&(u.rubberIdx??u.brett)===k), b=TEILNEHMER.filter(u=>u.side===1&&(u.rubberIdx??u.brett)===k);
          const fertig=(x)=>(x.aktuell??-1)+1>=(x.runden?x.runden.length:0);
          const begonnen=[...a,...b].some(x=>(x.aktuell??-1)>=0);
          const zu=a.length&&b.length&&[...a,...b].every(fertig);
          let st=null;
          if(begonnen&&a[0]&&b[0]){
            if(art.tennis){ const q=tennisRubberPunkte(a[0],true); st=[q.eigen,q.gegn]; }
            else if(art.fechten){ st=[a.reduce((x,u)=>x+(u.treffer||0),0),b.reduce((x,u)=>x+(u.treffer||0),0)]; }
            // Schach (22.12.): Partiepunkte der beendeten Partien (wie Kopf und Brett, ohne Vorgriff); vorher stand im Ergebnis nur ein Strich.
            else if(art.schach&&a[0].partien){ const q=schachMatchStandLaufend(art,a[0]); if(q.fertig>0)st=[q.pa,q.pb]; }
          }
          const pa=a[0]?duellBrettPunkteLaufend(art,a[0]):null;
          return {brett:k, a:a.map(u=>u.n), b:b.map(u=>u.n), status:zu?"fertig":begonnen?"live":"offen",
            dran:welle?welle.bretter.includes(k):laufend!=null?laufend===k:(begonnen&&!zu), stand:st, punkte:pa};
        });
        // TENNIS IN RUNDEN (23.12.): jedes Duell spielt eine Runde, dann das naechste (duellQueueBlockweise). Ohne Rundenangabe
        // standen die unterbrochenen Duelle als "laeuft" neben "Duell 3 von 3", als liefen sie gleichzeitig. Reine Anzeige.
        if(art.tennis&&!done&&duellQueueNacheinander&&bnBloecke(art)>1&&buehneQueue.length){
          // Der Iso-Platz spielt den Ballwechsel VOR der Enthuellung (46-12): auf dem Platz steht dann schon der naechste Eintrag.
          const vorab=typeof tennisIsoAktiv==="function"&&tennisIsoAktiv();
          const lz=buehneQueue[Math.min(Math.max(vorab?buehneZeiger:buehneZeiger-1,0),buehneQueue.length-1)];
          const platz=lz.rubberIdx??lz.brett, ri=Math.min((lz.aktuell??-1)+(vorab?1:0),art.rundenN-1);
          basis.duelle=basis.duelle.map(d=>{ const dran=d.brett===platz; return {...d, dran, pause:d.status==="live"&&!dran}; });
          basis.duellDurchgang="Runde "+(bnBlockVon(art,ri)+1)+" von "+bnBloecke(art);
        }
        // FECHTEN ISO (22.12.): Karten und Kopf zeigen denselben Stand zum selben Zeitpunkt wie die Gefecht-Tafel auf der Leinwand (fechtIsoGezeigt).
        const G=art.fechten&&typeof fechtIsoAktiv==="function"&&fechtIsoAktiv()?fechtIsoGezeigt():null;
        if(G){
          basis.duelle=basis.duelle.map(d=>{ const z=G.bretter.get(d.brett); if(!z)return d;
            return {...d, wort:"Gefecht", label:"Gefecht "+z.nr, status:z.fertig?"fertig":z.begonnen?"live":"offen", dran:z.aktuell, stand:z.begonnen?z.anzeige:null,
              einheit:z.einheit, punkte:z.begonnen?z.vorn:null}; });
          basis.ohneEinblender=true;   // eine grosse Einblendung zur Zeit: Tafel, Beginn und Sturz auf der Leinwand haben Vorrang, "Laeuft nicht"/"On Fire" steht an der Karte
          const alle=[...G.bretter.values()];
          const summe=(s)=>wmAnders(disc)?alle.reduce((x,z)=>x+z.treffer[s],0):alle.reduce((x,z)=>x+(z.begonnen?(s?1-z.vorn:z.vorn):0),0);
          if(!done){ basis.seiten=[summe(0),summe(1)]; }   // am Ende steht der gebuchte Stand
        }
      }
      return basis;
    }
    if(chassis==="bahn"){
      const st=bahnTeamstand();
      const punkte=st&&st.punkte?st.punkte:null;
      const p=done?1:kl01(LAEUFER.length?LAEUFER.reduce((a,u)=>a+(u.fertig!=null?1:kl01(u.pos)),0)/LAEUFER.length:0);
      basis.fortschritt=p;
      basis.seiten=st&&st.seiten?[st.seiten[0],st.seiten[1]]:null;
      basis.zusatz=st&&st.zusatz?String(st.zusatz):null;
      if(bahnMauersturmAktiv&&disc==="climbing")basis.climbingFormat="mauersturm";   // Kopfband: Höhenmeter statt Platzpunkte
      // EIN MASS (29.11., Abgleich Arena-HUD Punkt 1): ob `seiten` die Punktesumme ist (Zeiten nur Info) oder -- alte Regel
      // des Zeitfahrens -- die Zeitsumme entscheidet. Das HUD zeigt den Stand im gebuchten Mass.
      basis.einMass=!!(st&&st.einMass);
      basis.zeitMass=BA().wertung==="zeit"&&!(st&&st.einMass);
      // SOLO-DUELLE DER BAHNEN (23.12.): die Duellkarten zeigen die Paarung des Stands (wmBahnStand()).
      if((BA().wertung==="rang"||BA().wertung==="zeit")&&wmAnders(bahnDisc))basis.soloPaare=wmBahnKarten();
      // ZEITFAHREN: WER GERADE FAEHRT UND WIE (28.11., docs/design/zeitfahren-laenger-28-11.md Abschnitt 4). Je Fahrer der Live-Platz
      // (bahnRangliste: Fertige nach Zeit, Fahrende nach Hochrechnung -- dieselbe Reihe wie die Punkte), die Prognose (Hochrechnung der
      // Zielzeit), der Abstand zum Hot Seat bzw. zur Bestzeit (zfLuecke, wie die Blase im Bild), die letzte Zwischenzeit, ob er noch auf
      // der Rampe steht und ob die Kamera ihm folgt. Reine Anzeige: liest nur, was die Leinwand ohnehin zeigt.
      const tt=!!BA().startAbstand&&!bahnPodAnzeigeAktiv();
      const reihe=tt?bahnRangliste().reihe:null;
      // ZEITFAHR-ANZEIGE SCHEIBE 1 (14.12.): Rangband, Karten nach Platz, Messpunkt-Bestzeiten (zfAnzeigeStand in 64-06). Reine Anzeige:
      // Im Team-Score-Mass (einMass) steht der Live-Stand der Anzeige (Summe der Rangband-Punkte) statt der Start-Reihenfolge, damit die Felder
      // des Bands und die Zahl oben dieselbe Rechnung zeigen; am Ende (alle im Ziel) ist es ohnehin bahnRangliste. Die Wertung bleibt unberuehrt.
      let zfA=null;
      if(tt){
        zfA=zfAnzeigeStand(); basis.zf=zfA; zfA.regie=zfRegieAusgabe();
        if(basis.einMass&&!zfA.alleFertig&&!done&&basis.seiten)basis.seiten=[zfA.seiten[0],zfA.seiten[1]];
      }
      for(const u of LAEUFER){
        // HATZ: `u.fertig` traegt dort den Rang, keine Zeit (63-08). Die Karte bekommt deshalb den Stand der Hatz statt einer Zeit (nur Anzeige).
        const z=bahnHatzAktiv?null:bahnZeit(u);
        let live=z!=null&&!u.raus?{zeit:bahnRealSek(z)}:null;
        if(bahnHatzAktiv&&HATZ_WELLEN){
          const gi=HATZ_WELLEN.findIndex(w=>w.revealed&&w.rausIds.includes(u.id)), lw=HATZ_WELLEN.findIndex(w=>!w.revealed);
          live={hatz:{rang:u.fertig!=null?u.hatzRang:null, gitter:gi>=0?gi+1:null, welle:(lw<0?HATZ_WELLEN.length:lw+1), wellen:HATZ_WELLEN.length}};
        }
        if(tt){
          const rampe=u.fertig==null&&(u.startT||0)>rennT;
          const faehrt=u.fertig==null&&!rampe&&!done;
          const ex={platz:reihe.indexOf(u)+1, rampe, faehrt, fokus:bahnFokus===u.id};
          if(rampe)ex.startIn=bahnRealSek(Math.max(0,(u.startT||0)-rennT));
          if(faehrt&&u.pos>0.02){
            const h=bahnHochrechnung(u); if(Number.isFinite(h))ex.prognose=bahnRealSek(h);
            const L=zfLuecke(u); if(L)ex.luecke={sek:bahnRealSek(L.sek), bezug:L.bezug};
            const zz=(u.zz||[]); for(let i=zz.length-1;i>=0;i--)if(zz[i]!=null){ ex.zz={nr:i+1, zeit:bahnRealSek(zz[i])}; break; }
          }
          live={...(live||{}),...ex};
        }
        // TEAMHILFE (Climbing-Canyon): Zaehler des Seilschaft-Systems fuer den Spielende-Bildschirm, Sekunden in Zuschauzeit. Neues Objekt
        // nur im HUD-Stand, nichts an Laeufer-/Spielerobjekten.
        const ts=canyonTeamStat(u);
        const team=ts&&(ts.gegeben||ts.bekommen)?{gegeben:ts.gegeben,bekommen:ts.bekommen,gezogen:ts.gezogen,geschoben:ts.geschoben,
          opferSek:+bahnRealSek(ts.opferS).toFixed(2),gespartSek:+bahnRealSek(ts.gespartS).toFixed(2)}:null;
        // Zeitfahren: der Live-Wert der Karte (Impact) ist der Punktwert des Live-Platzes der Anzeige (Fahrende stehen mit ihrer Hochrechnung
        // dort, wo sie landen), nicht der Startreihenfolge; am Ende identisch mit bahnRangliste.
        if(bahnMauersturmAktiv&&disc==="climbing")live={mauer:mwbWerte(u)};   // Karten: Hoehe, Halten, Treffer (65-07)
        const zfE=zfA&&!zfA.alleFertig?zfA.reihe.find(e=>e.n===u.n&&e.seite===u.seite):null;
        // MAUERSTURM (30.12.): der Werfer klettert nicht (u.pos bleibt 0), sein Live-Impact stand deshalb bis zum Schluss auf der Erwartung und
        // sprang erst auf der Endtafel. Sein Fortschritt ist der des Laufs: Uhr oder mittlere Hoehe der Kletterer, je nachdem was weiter ist. Nur Anzeige.
        const msW=bahnMauersturmAktiv&&disc==="climbing"&&MS&&MS.A&&MS.A.get(u.id)&&MS.A.get(u.id).werfer;
        let pos=u.fertig!=null?1:kl01(u.pos);
        if(msW){ const kl=LAEUFER.filter(o=>{ const m=MS.A.get(o.id); return m&&!m.werfer; });
          pos=kl01(Math.max(MS.t/MS_P.dauer, kl.length?kl.reduce((a,o)=>a+(o.fertig!=null?1:kl01(o.pos)),0)/kl.length:0)); }
        basis.spieler.push({n:u.n, seite:u.seite, wert:zfE?zfE.punkte:(punkte?(punkte.get(u.id)??0):0), fortschritt:done?1:pos,
          art:"stand", live, ...(team?{team}:{}), ...(momentVerletzt.has(u.n)?{verletzt:true}:{})});
      }
      // <hash-aus> SPURT ISO (65-03): ab dem ersten Zieleinlauf tragen Reihenfolge und Meldung das Bild, die Marke "On Fire" entfaellt. Reine Anzeige.
      if(spiIsoAn()&&(rennFertig.length||bahnHatzAktiv))basis.ohneEinblender=true;   // Hatz: die Lage in u.pos ist nur Kulisse der Rechnung, Fuehrungsmeldungen waeren falsch
      // </hash-aus>
      return basis;
    }
    // TDM-GEFECHT (28.11.): Spielerkarten mit Eignung und Live-Impact wie bei den anderen Chassis. Der Wert ist das Mass der
    // Buchung (Anteil am Gesamtbeitrag in Prozent, tdmGefecht), auf dem bisher GEZEIGTEN Stand aus dem Protokoll gerechnet;
    // am Ende genau der gebuchte Wert. Seitenstand = K.o.s (wie spieleTdmGefecht `seiten`).
    if(disc==="tdm"&&tdmReplay){
      const L=tdmLiveStand(tdmReplay);
      basis.fortschritt=done?1:L.fortschritt;
      basis.seiten=tdmReplay.serie?[tdmReplay.siege[0],tdmReplay.siege[1]]:[L.ko[0],L.ko[1]];
      (tdmReplay.serie||tdmReplay.g).kaempfer.forEach((k,i)=>basis.spieler.push({n:k.n, seite:k.side, wert:done?k.wert:L.anteil[i],
        fortschritt:done?1:L.fortschritt, art:"stand", live:null, ...(momentVerletzt.has(k.n)?{verletzt:true}:{})}));   // Verletzung als Moment: die Karte zeigt "Angeschlagen" statt Form
      return basis;
    }
    // Kampf (Battlefield-Duell): der gebuchte Wert entsteht im Gefecht -- schlicht, ohne Live-Impact.
    basis.fortschritt=done?1:0;
    return basis;
  }

  let schnelldurchLetztesBild=0;
  function loop(ts){
    // Instanz abgeloest (Canvas aus dem Dokument entfernt) oder ausdruecklich gestoppt: kein
    // weiteres Bild anfordern, Aufraeumen einmalig.
    if(instanzGestoppt||cv.isConnected===false||(MEIN_SKRIPT&&MEIN_SKRIPT.isConnected===false)){ stoppeInstanz(); return; }
    // Quick-Sim (schnellDurch): zeichnen kostet mehr als rechnen -- waehrend des Vorspulens nur
    // ~5 Bilder je Sekunde, damit die Rechnung die Zeit bekommt. Reine Anzeige.
    if(schnelldurchAktiv&&ts-schnelldurchLetztesBild<200){ last=ts; requestAnimationFrame(loop); return; }
    schnelldurchLetztesBild=ts;
    if(!last)last=ts;
    // RUCKEL-AUFZEICHNER (20.12.): nur wenn die Seite window.__arenaRahmen eingehaengt und `aktiv` gesetzt hat; sonst eine Pruefung je Bild.
    // Reine Zeitmessung (performance.now), liest und schreibt keinen Sim-Zustand, keine Zufallsziehung.
    const rm=window.__arenaRahmen; const rmAn=!!(rm&&rm.aktiv&&typeof rm.bild==="function");
    const rm0=rmAn?performance.now():0; let rmTicks=0, rm1=0, rm2=0, rm3=0;
    // Deckel je Bild: 0,05 s liess das Spiel bei niedriger Bildrate (schwere Seite, Headless) nicht
    // nur ruckeln, sondern in Sendezeit LANGSAMER laufen -- unter ~20 Bildern/s fehlte jedem Bild
    // Zeit, Tempo 4x wurde gemessen zu ~1,6x (Saisontest-Fund 02.11., s. schnelldurchDomGedrosselt()).
    // 0,2 s holt bis ~5 Bilder/s voll nach und faengt einen Tab-Wechsel weiterhin ab. Die Ticks
    // selbst bleiben fest -- (1/60)/zeitFaktor() fuer Kampf/Buehne, seit dem Anzeige-Treue-Fix
    // A1 das FESTE 1/60 der Buchung fuer die Bahn (s. anzeigeSechzigstel() oben) -- nur ihre
    // Zahl je Bild aendert sich, das Ergebnis nie.
    let dt=Math.min(.2,(ts-last)/1000);last=ts;
    if(anpfiffLauf)anpfiffTick();
    if(tdmEinlaufLauf)tdmEinlaufTick();
    stingerPruefen();
    // PAUSE-FIX (30.11.): (a) Waehrend die Spielpause (Viertel/Drittel/Halbzeit) eingeblendet ist, steht das Spiel -- die
    // Simulation selbst pausiert nur ~1 s Sendezeit (Rangtreue, s. FELDSPIEL_ART.live), die Tafel stand aber 2-3,6 s Wandzeit
    // darueber, und dahinter lief die Partie weiter. Reine Anzeige-Haltung: `acc` waechst nicht, die Ticks bleiben dieselben.
    // (b) Haelt der Mensch das Spiel an, steht auch die Restzeit der Tafel (sie laeuft in Wandzeit) und laeuft nach "Weiter" fort.
    if(running!==anzeigeLief){ anzeigeLief=running; ptPause(!running); }
    const spielpauseHalt=running&&spielpauseHaelt();
    if(!running&&vpSichtbarBis>0&&!sondenAktiv)vpSichtbarBis+=dt*1000;
    if(running){
      // D7: `wirksamesTempo()` statt `speed` -- `speed` selbst bleibt der Wunschwert.
      if(!spielpauseHalt)acc+=dt*wirksamesTempo()/anzeigeBremse();
      // <hash-aus> Football-Zusammenschnitt (33-05): haelt die Anzeige-Zeit fuer die Choreografie an, die Ticks selbst bleiben dieselben.
      acc=fbRegieTakt(acc,spielpauseHalt?null:dt*wirksamesTempo()/anzeigeBremse());
      if(typeof tiRgKnopfPflegen==="function")tiRgKnopfPflegen();
      // </hash-aus>
      // <hash-aus> Spurt-Hatz-Zusammenschnitt (65-03): ueberspringt ruhige Strecken, Ticks unveraendert.
      acc=spurtRegieTakt(acc,spielpauseHalt?null:dt*wirksamesTempo()/anzeigeBremse());
      // </hash-aus>
      // <hash-aus> Fechten-Regie (46-10b): haelt die Anzeige-Zeit an bzw. rechnet stumm vor; die Ticks selbst bleiben dieselben.
      acc=fechtRegieTakt(acc,spielpauseHalt?null:dt*wirksamesTempo()/anzeigeBremse());
      // </hash-aus>
      // <hash-aus> Zeitfahren-Best-of (64-12): springt zwischen den Szenen (stummes Vorrechnen), die Ticks selbst bleiben dieselben.
      acc=zfBoTakt(acc,spielpauseHalt?null:dt*wirksamesTempo()/anzeigeBremse());
      // </hash-aus>
      // <hash-aus> Gemeinsames Best-of (71-09) VOR den Zeremonien: haelt es das Bild (Karte, Sprung), bekommen sie keine Zeit.
      let zeremonieZeit=spielpauseHalt?null:dt*wirksamesTempo()/anzeigeBremse();
      acc=boTakt(acc,zeremonieZeit); if(boHaeltBild)zeremonieZeit=null;
      // Hockey-Bully (61-32): haelt die Anzeige-Zeit fuer Aufstellung und Einwurf an; die Ticks selbst bleiben dieselben.
      acc=hkBuTakt(acc,zeremonieZeit);
      // Basketball ruhiger Aufbau (61-37): haelt die Anzeige-Zeit fuer Umschauen, Finten und Sprungball an; die Ticks bleiben dieselben.
      acc=bbRuheTakt(acc,zeremonieZeit);
      // </hash-aus>
      const zf=zeitFaktor();
      // tickerSendeT: Sendezeit fuer das Ticker-Zeilenbudget (Punkt 8, s. feed()) -- eine
      // reine Anzeige-Uhr neben stepSim(), die stepSim() selbst nie liest. ANZEIGE-TREUE-
      // FIX A1 (s. anzeigeSechzigstel() oben): fuer die Bahn feuert stepSim() hier nicht
      // mehr bei jedem Sechzigstel, sondern erst, wenn `bahnSimAcc` genug Sechzigstel
      // gesammelt hat -- `zf` bleibt deshalb unveraendert an jeden Aufruf weitergereicht.
      viSchnappAn=!schnelldurchAktiv;
      try{ while(acc>=1/60){anzeigeSechzigstel(zf);acc-=1/60;rmTicks++;} } finally { viSchnappAn=false; }
      if(!spielpauseHalt)stepFloats();
      // stepSim ruft updateHud() selbst — das gilt aber nur fuer den Kampf. Auf der Bahn
      // laeuft die Anzeige hier mit, sonst steht ueber dem Rennen dauerhaft 0:00 und 0:0.
      if(istFeldspiel(disc))updateHudFeldspiel();
      else if(istBuehne(disc))updateHudBuehne();
      else if(istBahn(disc))updateHudBahn();
      // D7-Riegel: nach den Ticks dieses Frames, wirkt ab dem naechsten Frame.
      if(!done&&!finaleAktiv){ const z=finaleZustandLive(); if(z)finaleSchritt(finaleBedingungAus(z)); }
    }
    tempoAnzeigeAktualisieren();
    if(rmAn)rm1=performance.now();
    // Render-Interpolation (s. viMische): nur waehrend draw(), Sim-Zustand bleibt unberuehrt.
    const viRueck=(running&&!schnelldurchAktiv&&!done)?viMische(zeitFaktor()):null;
    // Bildpuffer an die angezeigte Groesse anpassen (s. leinwandScharf()) -- nur nach Groessenaenderung.
    try{ cvScharf.pruefe(); }catch(e){}
    try{ if(!tdmStillstandJetzt())zfRfTafelZeichnen(draw); } finally { if(viRueck)viRueck(); }   // 82-13: Aufprall-Stillstand
    if(rmAn)rm2=performance.now();
    // LIVE-STAND (Welle 1): reine Anzeige, gedrosselt auf 4x/s, s. liveStandTick().
    try{ liveStandTick(ts); }catch(e){ lsWarnung("tick",e); }
    // HUD-SYSTEM (17.11.): reine Anzeige, s. HUD_PROFIL/hudSysTick().
    try{ hudSysTick(); }catch(e){ hudWarnung(e); }
    if(rmAn){ rm3=performance.now(); try{ rm.bild({ts:ts,disc:disc,tempo:running?wirksamesTempo():0,ticks:rmTicks,simMs:rm1-rm0,drawMs:rm2-rm1,hudMs:rm3-rm2,ganzMs:rm3-rm0,schnell:!!schnelldurchAktiv}); }catch(e){} }
    requestAnimationFrame(loop);
  }


