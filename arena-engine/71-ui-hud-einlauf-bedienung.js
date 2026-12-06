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
          return {txt:"PP "+hudKuerzel(pp.seite)+" "+Math.floor(r/60)+":"+String(r%60).padStart(2,"0")+(pp.fuenfDrei?" · 5v3":""),eng:true};
        },
        ballbesitz:()=>fsLive&&!done?fsLive.amBall:null,
        ballTraegerId:()=>(!done&&fsLive&&fsLive.ball&&fsLive.ball.traeger)?fsLive.ball.traeger.id:null,
        teamStat:(s)=>fsLive?{txt:"SOG "+hockeySOG(s),titel:"Schüsse aufs Tor (Tore plus Paraden des Torwarts)"}:null,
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
      spieler:"wertungVon(disc) (kg Zweikampf bisher)",verlauf:"feed()",einblender:"feed(big)"}),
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
  function hudVerlaufTextBasketball(e){
    const n=(u)=>u&&u.n?u.n:"?";
    if(e.art==="treffer"){
      if(e.freiwurf)return n(e.spieler)+" verwandelt den Freiwurf";
      const zug=e.zug&&FB().spielzuege&&FB().spielzuege[e.zug];
      const wie=e.punkte===3?" den Dreier":e.tier==="dunk"?" per Dunk":"";
      return (zug?zug.label+": ":"")+n(e.spieler)+" trifft"+wie+(e.passgeber?" · Vorlage "+n(e.passgeber):"");
    }
    if(e.art==="foul")return n(e.verteidiger)+" foult "+n(e.spieler)+(e.undEins?" · und eins":e.anzahl?" · "+e.anzahl+" Freiwürfe":"");
    if(e.art==="steal")return n(e.verteidiger)+" klaut "+n(e.spieler)+" den Ball";
    if(e.art==="block")return n(e.verteidiger)+" blockt "+n(e.spieler);
    if(e.art==="turnover")return n(e.spieler)+": Ballverlust";
    return n(e.spieler)+" "+e.art;
  }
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
    else if(k==="Escape"&&hudKarteId!=null){ ev.preventDefault(); hudKarteOeffnen(null); }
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
      basis.pod={art:"mini-dm",teams:teams.length?teams:null,paarungen:paarungen.length?paarungen:null}; return basis;
    }
    if(istBahn(disc)&&bahnPodAnzeigeAktiv()){
      const st=bahnPodLiveStand();
      // Ziel, Streckenanteil, Teamfarbe und Ligapunkte fuer die EINE Teamzeile des HUD (29.11.: dieselben Teams standen dreimal im Bild).
      // Neue Objekte nur im HUD-Stand, nichts an Laeufer-/Spielerobjekten.
      const schnittS=(s)=>{ const art=BA(); if(art.staffel)return gesamtfortschritt(s); const g=LAEUFER.filter(u=>u.seite===s); return g.length?g.reduce((a,u)=>a+u.pos,0)/g.length:0; };
      basis.pod={art:"bahn",teams:st.reihe.map(t=>({seite:t.side,name:t.name,platz:t.platz,anzeige:t.anzeige,
        ziel:rennFertig.filter(x=>x.seite===t.side&&!x.raus).length, pct:Math.max(0,Math.min(100,Math.round(schnittS(t.side)*100))),
        farbe:bahnSeitenFarbe(t.side), liga:st.done?t.ligaPunkte:null}))};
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
      return basis;
    }
    if(chassis==="buehne"){
      const art=BB();
      const p=done?1:(buehneQueue.length?kl01(buehneZeiger/buehneQueue.length):0);
      basis.fortschritt=p;
      { const bs=buehneStand(); basis.seiten=bs&&Number.isFinite(bs.a)&&Number.isFinite(bs.b)?[bs.a,bs.b]:null; }
      // DIE SCHICHT (29.11.): Fortschritt = Schichtzeit, Wertungsmodus und Duelle (Slot gegen Slot) im Mass der Buchung (ghSchichtStand).
      // Die Tragenote (`u.summe`) steht erst am Ende: bis dahin Fortschritt 0 und Art "stand" (das HUD zeigt die Erwartung), kein Spoiler.
      const schicht=!!(art.heben&&SANDSACK_PAR_SZENE);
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
        const wert=art.heben?(eigen>=1||done?(u.summe||0):hebenSichtbareSumme(u)):(u.summe||0);
        // Breaking (Tag-Team): der Peiniger punktet in den Runden des Gegners -- der Fortschritt ist der der Kette.
        basis.spieler.push({n:u.n, seite:u.side, wert, fortschritt:done?1:(art.gauntlet?p:eigen), art:art.heben?"stand":"summe",
          brett:art.heben&&u.duellNr!=null?u.duellNr:(u.brett==null?null:(u.rubberIdx??u.brett)), live:null});
      }
      // GEWICHTHEBEN-DUELLE (06.12., docs/design/heben-duell-leiste-06-12.md): die Duell-Leiste des HUD zeigt die Paarung des Motors
      // (`duellNr`, Slot gegen Slot aus baueHebenDuelle) und dasselbe Urteil wie der Score-Bug (hebenDuellEntschieden mit Lampe).
      // Vorher fiel das HUD auf eine eigene Paarung nach Impact zurueck (Platz 1 gegen Platz 1) und zaehlte andere Duelle als Banner
      // und Buchung. Reine Anzeige: liest nur, schreibt nichts, kein rr().
      if(art.heben&&!schicht){
        const k2=[]; for(const u of TEILNEHMER)if(u.duellNr!=null&&!k2.includes(u.duellNr))k2.push(u.duellNr);
        const lz=buehneQueue.length?buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)]:null;
        const wertH=(u)=>((u.aktuell??-1)+1>=(u.runden?u.runden.length:0)||done)?(u.summe||0):hebenSichtbareSumme(u);
        basis.duelle=k2.sort((x,y)=>x-y).map(k=>{
          const a=TEILNEHMER.find(u=>u.side===0&&u.duellNr===k), b=TEILNEHMER.find(u=>u.side===1&&u.duellNr===k);
          if(!a||!b)return null;
          const zu=hebenDuellEntschieden(a,true), begonnen=(a.aktuell??-1)>=0||(b.aktuell??-1)>=0;
          const pa=zu?(a.duellGewonnen?1:b.duellGewonnen?0:0.5):null;
          return {brett:k, a:[a.n], b:[b.n], status:zu?"fertig":begonnen?"live":"offen", dran:!done&&!!lz&&lz.duellNr===k,
            stand:begonnen?[Math.round(wertH(a)),Math.round(wertH(b))]:null, punkte:pa, label:"Duell "+(k+1)};
        }).filter(Boolean);
      }
      if(art.duell){
        const keys=[]; for(const u of TEILNEHMER){ const k=u.brett==null?null:(u.rubberIdx??u.brett); if(k!=null&&!keys.includes(k))keys.push(k); }
        const laufend=duellLaufendesBrett();
        basis.duelle=keys.sort((a,b)=>a-b).map(k=>{
          const a=TEILNEHMER.filter(u=>u.side===0&&(u.rubberIdx??u.brett)===k), b=TEILNEHMER.filter(u=>u.side===1&&(u.rubberIdx??u.brett)===k);
          const fertig=(x)=>(x.aktuell??-1)+1>=(x.runden?x.runden.length:0);
          const begonnen=[...a,...b].some(x=>(x.aktuell??-1)>=0);
          const zu=a.length&&b.length&&[...a,...b].every(fertig);
          let st=null;
          if(begonnen&&a[0]&&b[0]){
            if(art.tennis){ const q=tennisRubberPunkte(a[0],true); st=[q.eigen,q.gegn]; }
            else if(art.fechten){ st=[a.reduce((x,u)=>x+(u.treffer||0),0),b.reduce((x,u)=>x+(u.treffer||0),0)]; }
          }
          const pa=a[0]?duellBrettPunkteLaufend(art,a[0]):null;
          return {brett:k, a:a.map(u=>u.n), b:b.map(u=>u.n), status:zu?"fertig":begonnen?"live":"offen",
            dran:laufend!=null?laufend===k:(begonnen&&!zu), stand:st, punkte:pa};
        });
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
      // EIN MASS (29.11., Abgleich Arena-HUD Punkt 1): ob `seiten` die Punktesumme ist (Zeiten nur Info) oder -- alte Regel
      // des Zeitfahrens -- die Zeitsumme entscheidet. Das HUD zeigt den Stand im gebuchten Mass.
      basis.einMass=!!(st&&st.einMass);
      basis.zeitMass=BA().wertung==="zeit"&&!(st&&st.einMass);
      // ZEITFAHREN: WER GERADE FAEHRT UND WIE (28.11., docs/design/zeitfahren-laenger-28-11.md Abschnitt 4). Je Fahrer der Live-Platz
      // (bahnRangliste: Fertige nach Zeit, Fahrende nach Hochrechnung -- dieselbe Reihe wie die Punkte), die Prognose (Hochrechnung der
      // Zielzeit), der Abstand zum Hot Seat bzw. zur Bestzeit (zfLuecke, wie die Blase im Bild), die letzte Zwischenzeit, ob er noch auf
      // der Rampe steht und ob die Kamera ihm folgt. Reine Anzeige: liest nur, was die Leinwand ohnehin zeigt.
      const tt=!!BA().startAbstand&&!bahnPodAnzeigeAktiv();
      const reihe=tt?bahnRangliste().reihe:null;
      for(const u of LAEUFER){
        const z=bahnZeit(u);
        let live=z!=null&&!u.raus?{zeit:bahnRealSek(z)}:null;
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
        basis.spieler.push({n:u.n, seite:u.seite, wert:punkte?(punkte.get(u.id)??0):0, fortschritt:done?1:(u.fertig!=null?1:kl01(u.pos)),
          art:"stand", live});
      }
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
        fortschritt:done?1:L.fortschritt, art:"stand", live:null}));
      return basis;
    }
    // Kampf (Battlefield-Duell): der gebuchte Wert entsteht im Gefecht -- schlicht, ohne Live-Impact.
    basis.fortschritt=done?1:0;
    return basis;
  }
  // Der gezeigte Stand des TDM-Gefechts: Anteil je Kaempfer und K.o.s je Seite bis zum laufenden Takt (nur fertig gezeigte
  // Takte zaehlen), aus denselben Ereignissen, die die Anzeige abspielt. Reine Anzeige, je Takt zwischengespeichert.
  function tdmLiveStand(R){
    const g=R.g, gf=g.gefecht, D=TDM_GEFECHT.taktSek, tl=t-(R.tStart||0);
    const takt=tl<TDM_REPLAY_ANMARSCH?0:Math.min(gf.gespielt,Math.floor((tl-TDM_REPLAY_ANMARSCH)/D));
    if(R.liveCache&&R.liveCache.takt===takt&&R.liveCache.idx===R.idx&&R.liveCache.gez===R.gezaehlt)return R.liveCache;
    const n=g.kaempfer.length, roh=new Array(n).fill(0), ko=[0,0];
    // BEST OF 3: was frueher gespielte Gefechte beigetragen haben, zaehlt mit (R.vorRoh/vorKo werden beim Gefechtende verbucht).
    // Ist das laufende Gefecht schon verbucht (Tafel/Ende), steht sein Beitrag in vorRoh -- dann nicht doppelt zaehlen.
    const verbucht=!!R.gezaehlt;
    if(R.vorRoh){
      for(let j=0;j<n;j++)roh[j]=R.vorRoh[j]-(verbucht?g.kaempfer[j].roh:0);
      ko[0]=R.vorKo[0]-(verbucht?g.teams[0].punkte:0); ko[1]=R.vorKo[1]-(verbucht?g.teams[1].punkte:0);
    }
    for(let i=0;i<(verbucht?0:takt);i++){
      const tk=gf.takte[i];
      for(const e of tk.ereignisse){
        if((e.typ==="treffer"||e.typ==="schwachstelle")&&e.wer!=null)roh[e.wer]+=e.wucht||0;
        else if(e.typ==="ko"&&e.wer!=null){ roh[e.wer]+=TDM_GEFECHT.wertung.ko; const sd=g.kaempfer[e.wer].side; if(sd<2)ko[sd]++; }
      }
      tk.k.forEach((x,j)=>{ if(!x.raus)roh[j]+=TDM_GEFECHT.wertung.takt; });
    }
    if(verbucht){ for(let j=0;j<n;j++)roh[j]+=g.kaempfer[j].roh; ko[0]+=g.teams[0].punkte; ko[1]+=g.teams[1].punkte; }
    const summe=roh.reduce((a,x)=>a+Math.max(0,x),0)||1;
    const G=R.serie?R.serie.gefechte.length:1;
    R.liveCache={takt, idx:R.idx, gez:R.gezaehlt, fortschritt:Math.max(0,Math.min(1,((R.idx||0)+takt/Math.max(1,gf.gespielt))/G)), ko,
      anteil:roh.map(x=>Math.round(Math.max(0,x)/summe*100*1000)/1000)};
    return R.liveCache;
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
    // Deckel je Bild: 0,05 s liess das Spiel bei niedriger Bildrate (schwere Seite, Headless) nicht
    // nur ruckeln, sondern in Sendezeit LANGSAMER laufen -- unter ~20 Bildern/s fehlte jedem Bild
    // Zeit, Tempo 4x wurde gemessen zu ~1,6x (Saisontest-Fund 02.11., s. schnelldurchDomGedrosselt()).
    // 0,2 s holt bis ~5 Bilder/s voll nach und faengt einen Tab-Wechsel weiterhin ab. Die Ticks
    // selbst bleiben fest -- (1/60)/zeitFaktor() fuer Kampf/Buehne, seit dem Anzeige-Treue-Fix
    // A1 das FESTE 1/60 der Buchung fuer die Bahn (s. anzeigeSechzigstel() oben) -- nur ihre
    // Zahl je Bild aendert sich, das Ergebnis nie.
    let dt=Math.min(.2,(ts-last)/1000);last=ts;
    if(anpfiffLauf)anpfiffTick();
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
      const zf=zeitFaktor();
      // tickerSendeT: Sendezeit fuer das Ticker-Zeilenbudget (Punkt 8, s. feed()) -- eine
      // reine Anzeige-Uhr neben stepSim(), die stepSim() selbst nie liest. ANZEIGE-TREUE-
      // FIX A1 (s. anzeigeSechzigstel() oben): fuer die Bahn feuert stepSim() hier nicht
      // mehr bei jedem Sechzigstel, sondern erst, wenn `bahnSimAcc` genug Sechzigstel
      // gesammelt hat -- `zf` bleibt deshalb unveraendert an jeden Aufruf weitergereicht.
      viSchnappAn=!schnelldurchAktiv;
      try{ while(acc>=1/60){anzeigeSechzigstel(zf);acc-=1/60;} } finally { viSchnappAn=false; }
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
    // Render-Interpolation (s. viMische): nur waehrend draw(), Sim-Zustand bleibt unberuehrt.
    const viRueck=(running&&!schnelldurchAktiv&&!done)?viMische(zeitFaktor()):null;
    // Bildpuffer an die angezeigte Groesse anpassen (s. leinwandScharf()) -- nur nach Groessenaenderung.
    try{ cvScharf.pruefe(); }catch(e){}
    try{ draw(); } finally { if(viRueck)viRueck(); }
    // LIVE-STAND (Welle 1): reine Anzeige, gedrosselt auf 4x/s, s. liveStandTick().
    try{ liveStandTick(ts); }catch(e){ lsWarnung("tick",e); }
    // HUD-SYSTEM (17.11.): reine Anzeige, s. HUD_PROFIL/hudSysTick().
    try{ hudSysTick(); }catch(e){ hudWarnung(e); }
    requestAnimationFrame(loop);
  }


  // ===================================================================================
  // EINLAUF — was vor dem Anpfiff zu sehen ist.
  //
  // Wappen, Tabellenplatz und beide Aufstellungen. Die Zahlen stammen aus dem
  // Spielstand (teams, season_states.standings, Saison 2 nach Spieltag 10): die
  // Vigilante Wranglers stehen auf 9 mit 112,2 Punkten, Armageddon Aftermath auf 22
  // mit 78,1 von 32 Teams. Die Wappen liegen als statische Dateien unter
  // /team-logos/<Kuerzel>.jpg — im Spiel laedt der Reiter sie von dort. Wird die Datei
  // nicht gefunden (etwa beim Oeffnen ueber file://), tritt ein Monogramm an ihre
  // Stelle, damit der Einlauf nie leer aussieht.
  // platzDiszi: der DISZIPLIN-SPEZIFISCHE Rang jedes Teams unter allen 32 Ligateams —
  // nicht die Tabellenplatzierung oben (die kommt aus Punkten/Ergebnissen), sondern wie
  // stark der Kader FUER GENAU DIESE DISZIPLIN im Ligavergleich dasteht.
  //
  // Quelle: dieselbe Formel, die die echte App fuer Team-Disziplin-Raenge auch anzeigt
  // (Teams-Tab und Team-Profil) — lib/foundation/team-discipline-rank-engine.ts,
  // buildTeamDisciplineRankRowsFromGameState(). Team-Score je Disziplin = Summe der
  // TOP-6 player.disciplineRatings[disciplineId] im Kader; disziplinRatings selbst kommt
  // aus lib/player-formulas/discipline-rating-engine.ts (gewichtete Attributsumme ->
  // Liga-Rang -> Rank-zu-Stat-Tabelle, dieselben Gewichte wie BASIS_JE_DISC oben). Kein
  // neu erfundenes Mass — derselbe Live-Pfad, den Chris im Teams-Tab sieht.
  //
  // Gezogen am 25.08.2026 aus dem live-save-Abbild (git fetch origin live-save; siehe
  // CLAUDE.md) mit: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx
  // scripts/fable-discipline-rank-pull.ts — Spielstand new-game-1787123325719-swnjlk,
  // Saison 2, 32 Teams/2984 Spieler/328 Kaderzeilen im Abbild. Gesamt-Teamstaerke-Rang
  // laut derselben Formel: V-W 20 von 32, A-A 24 von 32 — deckt sich der RICHTUNG nach
  // mit der Tabelle (Platz 9 vs. 22), auch wenn Kaderstaerke und Punktestand naturgemaess
  // nicht dieselbe Zahl sind (Ergebnisse vs. Rohpotential). Um zukuenftig neu zu ziehen,
  // dasselbe Skript erneut laufen lassen, sobald der Spielstand fortgeschritten ist.
  const VEREIN=echteVereine?{0:echteVereine[0],1:echteVereine[1]}:{
    0:{name:"Vigilante Wranglers",  kurz:"V-W", platz:9,  punkte:112.2,
      platzDiszi:{tdm:6,spurt:29,"time-trial":32,climbing:31,"takeshis-castle":10,staffel:30,
        "mini-dm":8,fechten:32,battlefield:7,gewichtheben:2,showcase:3,eiskunstlauf:11,
        breaking:3,wettessen:14,basketball:18,football:4,hockey:19,tennis:27,
        "speed-schach":24,"i-spy":19}},
    1:{name:"Armageddon Aftermath", kurz:"A-A", platz:22, punkte:78.1,
      platzDiszi:{tdm:20,spurt:16,"time-trial":7,climbing:12,"takeshis-castle":26,staffel:25,
        "mini-dm":21,fechten:10,battlefield:30,gewichtheben:24,showcase:31,eiskunstlauf:27,
        breaking:25,wettessen:24,basketball:27,football:27,hockey:15,tennis:14,
        "speed-schach":10,"i-spy":26}}
  };
  const LIGAGROESSE=(echteVereine&&echteVereine.ligaGroesse)||32;

  function wappen(v){
    const box=el("div");box.className="ewappenbild mono";box.textContent=v.kurz;
    const im=new Image();
    im.onload=()=>{ if(box.parentNode){const b=el("img");b.className="ewappenbild";
      b.src=im.src;b.alt=v.name;box.parentNode.replaceChild(b,box);} };
    im.src="/team-logos/"+v.kurz+".jpg";
    return box;
  }

  // C2 (Fable-Ideen-Broadcast-Praesentation 30.09., Abschnitt 4, C2; Reihenfolge Abschnitt
  // 7, Reihe 2) -- dasselbe Wappen wie im Einlauf, jetzt auch im Score-Bug. Anders als
  // wappen() oben baut diese Variante eine HTML-STRING-Kachel statt eines DOM-Knotens:
  // aktualisiereBbug() setzt #bbugL/#bbugR per `innerHTML=` NEU bei JEDEM Tick (bis zu 60x/
  // Sekunde, solange running) -- ein per appendChild() eingehaengter wappen()-Knoten wuerde
  // dabei bei jedem einzelnen Frame zerstoert und durch ein frisches `new Image()` ersetzt
  // (staendiges Neuladen/Neu-Decodieren, nur um danach doch dasselbe Bild zu zeigen). Diese
  // Variante probiert das Logo deshalb GENAU EINMAL je Seite und merkt sich das Ergebnis
  // (Bild-Tag oder Monogramm) in `bbugWappenCache` -- aktualisiereBbug() liest danach nur
  // noch den fertigen String. Der Cache wird in reset() geleert, damit ein Team-/
  // Disziplinwechsel nicht das Wappen des vorigen Spiels zeigt.
  let bbugWappenCache=[null,null];
  function bbugWappenHtml(seite){
    if(bbugWappenCache[seite]!=null)return bbugWappenCache[seite];
    const v=VEREIN[seite];
    const kurz=((v&&v.kurz)||"").replace(/[^A-Za-z0-9\-_]/g,"");
    const monogramm="<i class=\"bbugwappen mono\">"+(kurz||"?")+"</i>";
    bbugWappenCache[seite]=monogramm; // Platzhalter, bis die Probe unten geantwortet hat
    if(!kurz)return monogramm;
    const probe=new Image();
    probe.onload=()=>{ bbugWappenCache[seite]="<img class=\"bbugwappen\" src=\"/team-logos/"+kurz+".jpg\" alt=\"\">"; aktualisiereBbug(); };
    probe.onerror=()=>{ /* bleibt beim Monogramm-Platzhalter oben */ };
    probe.src="/team-logos/"+kurz+".jpg";
    return monogramm;
  }

  // Woraus sich der Wert eines Spielers zusammensetzt — dieselbe Aufschluesselung, die
  // das Scoring an anderer Stelle auch zeigt. Wer eine Zahl sieht, soll sie nachrechnen
  // koennen, ohne den Code zu lesen.
  function aufschluesselung(p,dId,istGegner){
    const sl=(!istGegner&&place[p.n])?place[p.n].slot:null;
    // Chris' Fund (25.08.): p.d haelt nur "tdm"/"spurt" vorberechnet — fuer jede neuere
    // Disziplin (Basketball eingeschlossen) fiel das auf 0 zurueck. gewichtet(p.a,...) ist
    // dieselbe Formel, mit der p.d.tdm ueberhaupt erst entstanden ist (s. bauSpieler).
    const basis=(p.d&&p.d[dId]!=null)?p.d[dId]:(p.a?gewichtet(p.a,BASIS_JE_DISC[dId]||{}):0);
    const teile=[["Basis",basis,"Der Disziplinwert aus den zwölf Attributen."]];
    // UNTERZAHL/LUECKEN-FIX (Produktivierungswelle 1, 06.09.): `SLOTVON[sl]` kann fehlen --
    // nachgemessen fuer Speed-Schachs "endgame"/"gambit" (matchday-slot-roles.ts fuehrt SECHS
    // Rollen fuer speed-schach, `SLOTS_JE_DISC["speed-schach"]" hier im Motor nur VIER; die
    // Luecke ist eigenstaendig und aelter als diese Aenderung -- s. Produktivierungs-Bericht).
    // `slotAufschlag()` behandelt eine fehlende `SLOTVON[sl]` bereits defensiv (`if(!s2)return
    // 0`, s. dort); diese Zeile bekommt jetzt denselben Schutz, den drei andere Stellen in
    // dieser Datei fuer genau diesen Fall schon haben (Zeilen ~12052/12055/16916:
    // `SLOTVON[x]?SLOTVON[x].label:x`) -- vorher fehlte er hier und liess JEDE Seite mit einem
    // in "endgame"/"gambit" gesetzten Spieler beim Einlauf-Rendern crashen (`renderEinlauf()`
    // ruft `aufschluesselung()` fuer JEDEN gesetzten Spieler, unabhaengig von der Disziplin, in
    // der er steht). Nie zuvor erreichbar, weil vor dieser Welle keine echte Aufstellung fuer
    // Speed-Schach je durch die Arena-Bruecke lief.
    if(sl){
      const slotDef=SLOTVON[sl];
      teile.push(["Slot",slotAufschlag(p,sl,dId),
        "Passung zum Profil von "+(slotDef?slotDef.label:sl)+" (+"+(slotDef?slotDef.gross:"?")+" +"+(slotDef?slotDef.klein:"?")+")."]);
    }
    const fe=formEchtVon(p.n,dId), fk=fe?fe.form:formVon(p.n);
    if(fk)teile.push(["Form",fk,fe?"Gespielte Formkarte (Einsatzliste).":"Formkarte des Spieltags."]);
    if(!istGegner){
      const tr=traitTreffer(p);
      if(tr.netto)teile.push(["Mutator",tr.netto,
        [...tr.pos.map(t=>"+"+t),...tr.neg.map(t=>"+"+t)].join(", ")+
        " — +"+MUTATOR_REGEL.jeTreffer+" auf jedes Attribut je Treffer"]);
      const ivStufe=fe?fe.int:STUFE, iv=fe?INTENSITAET[fe.int].wert:stufenWert();
      if(iv)teile.push(["Intensität",iv,INTENSITAET[ivStufe].label]);
    }
    const summe=teile.reduce((a,[,v])=>a+v,0);
    return {teile,summe};
  }
  const aufschlussText=(a)=>a.teile.map(([k,v],i)=>
    (i===0?"":(v>0?"+ ":"− "))+(i===0?"":Math.abs(v).toFixed(1)+" ")+k+(i===0?" "+v.toFixed(1):"")
  ).join("  ")+"   =  "+a.summe.toFixed(1);

  // Dieselbe Perzentil-Logik wie getPoolHeatClass() in lib/foundation/player-league-heat.ts
  // (App-Code, nicht Teil dieses Mockups) — 8 Baender, Rand 1=schwaechster Wert im Pool,
  // Rand 8=staerkster. Ohne Liga-Pool (das Mockup kennt nur diese 24 Spieler) laeuft die
  // Perzentil-Berechnung ueber genau diese 24, statt einer erfundenen Liga-Verteilung.
  function heatBand(wert,pool){
    const sortiert=[...new Set(pool.filter(x=>Number.isFinite(x)))].sort((a,b)=>a-b);
    if(sortiert.length<2)return 5;
    let idx=0; for(let i=0;i<sortiert.length;i++)if(sortiert[i]<=wert)idx=i;
    const perzentil=idx/(sortiert.length-1);
    return Math.min(7,Math.max(0,Math.floor(perzentil*8)))+1;
  }

  // ===================================================================================
  // AUFGABE 2 — ATTRIBUT-EINFLUSS-TRANSPARENZ IM EINLAUF (nur Basketball).
  //
  // Chris' Wunsch (woertlich): "du musst zumindest angeben, welcher Stat sich überhaupt
  // wie sehr auswirkt". Reine Anzeige-Ergaenzung: nichts hier veraendert eine
  // Gameplay-Formel, alles liest nur, was bauSpieler laengst in u[SUBSKILL] berechnet hat
  // und was FB().rezept ohnehin als Attribut-Gewichtung fuehrt. Chris hat einer
  // Beispielkarte (Artifact) ausdruecklich zugestimmt — Sub-Skill-Liste mit Balken +
  // Heat-Band-Farbe + Attribut-Herkunft in Prozent, plus eine kurze "Bester Fit"-Zeile
  // und ein Rollen-Guide darunter. WICHTIG: die bestehenden Komfort-Features der
  // Aufstellung (Slot-Sortierung per Klick, "Bester Freier"-Autopick — renderBoard/
  // renderList weiter oben, ueber slotFokus/besterFuer) sind ein ANDERER Screen
  // (plist/pitch) und werden von alldem hier nicht beruehrt.
  const BASKETBALL_SKILL_LABEL={AUFBAU:"Aufbau",SCHUSS_NAH:"Schuss Nah",SCHUSS_FERN:"Schuss Fern",
    TECHNIK:"Technik",ZWEITCHANCE:"Zweitchance",ABWEHR:"Abwehr",TEAMGEIST:"Teamgeist",
    AUSDAUER:"Ausdauer",LAUFTEMPO:"Lauftempo"};
  // Vier grobe Rollen, abgeleitet aus den neun Sub-Skills — dieselbe Gliederung wie die
  // Beispielkarte. `primary` entscheidet sowohl den "Bester Fit"-Vorschlag je Spieler als
  // auch, welcher eigene Spieler im Rollen-Guide als Vorschlag auftaucht.
  const BASKETBALL_ROLLEN=[
    {id:"scorer", label:"Scorer",
      need:"Punktesammler. Braucht mindestens eine der beiden Schuss-Distanzen weit über Durchschnitt — Distanzschütze über Schuss Fern, Korbleger über Schuss Nah.",
      primary:["SCHUSS_FERN","SCHUSS_NAH"], sek:["TECHNIK"]},
    {id:"spielmacher", label:"Spielmacher",
      need:"Bringt den Ball in Abschlussposition und hält den Zug am Laufen, ohne selbst abschließen zu müssen.",
      primary:["AUFBAU"], sek:["TECHNIK","TEAMGEIST"]},
    {id:"rebound", label:"Rebound-Anker",
      need:"Holt zweite Chancen und blockt am Ring — meist am Center-Slot, mit hohem Power-Anteil.",
      primary:["ZWEITCHANCE"], sek:["ABWEHR","SCHUSS_NAH"]},
    {id:"verteidiger", label:"Verteidiger",
      need:"Beendet gegnerische Züge per Steal oder Block, bevor es überhaupt zum Wurf kommt.",
      primary:["ABWEHR"], sek:["LAUFTEMPO"]}
  ];
  // Wo ein Spieler am weitesten UEBER SEINEM EIGENEN Schnitt (nicht ueber dem Liga-
  // Schnitt) liegt — genau die Frage, die Chris' Beispiel stellte ("worin sticht ER
  // heraus"), nicht "ist er allgemein gut". Scorer unterscheidet danach zusaetzlich
  // Distanzschuetze/Korbleger, je nachdem welcher der beiden Schuss-Skills vorn liegt.
  function bestFitBasketball(u){
    const keys=Object.keys(BASKETBALL_SKILL_LABEL);
    const schnitt=keys.reduce((s,k)=>s+(u[k]||0),0)/keys.length;
    let beste=null,besterWert=-Infinity;
    for(const rl of BASKETBALL_ROLLEN)for(const sk of rl.primary){
      const dev=(u[sk]||0)-schnitt;
      if(dev>besterWert){besterWert=dev;beste={rolle:rl,sub:sk};}
    }
    const schwaechste=keys.reduce((a,b)=>(u[a]||0)<(u[b]||0)?a:b);
    const label=beste.rolle.id==="scorer"?(beste.sub==="SCHUSS_FERN"?"Distanzschütze":"Korbleger"):beste.rolle.label;
    return {rolle:beste.rolle, sub:beste.sub, label,
      text:BASKETBALL_SKILL_LABEL[beste.sub]+" deutlich über seinem Schnitt ("+Math.round(u[beste.sub])+
        "), "+BASKETBALL_SKILL_LABEL[schwaechste]+" am schwächsten ("+Math.round(u[schwaechste])+")."};
  }
  // Die Aufklapp-Karte selbst: Fit-Zeile plus eine Zeile je Sub-Skill (Wert absteigend
  // sortiert — der staerkste Skill zuerst, wie in der Beispielkarte), mit Balken, Wert als
  // Heat-Band-Chip (dieselben acht Baender wie .edelta) und der Attribut-Herkunft in
  // Prozent direkt aus FB().rezept[k] — derselben Gewichtung, mit der mische() den Wert
  // in bauSpieler ueberhaupt erst berechnet hat.
  function baueBasketballSkillkarte(u,pool){
    const box=el("div","ekarte"); box.hidden=true;
    const fit=bestFitBasketball(u);
    const fitBox=el("p","ekfit");
    fitBox.appendChild(el("b",null,"Bester Fit: "+fit.label+". "));
    fitBox.appendChild(document.createTextNode(fit.text));
    box.appendChild(fitBox);
    const rezept=FB().rezept||{};
    const keys=Object.keys(BASKETBALL_SKILL_LABEL).sort((a,b)=>(u[b]||0)-(u[a]||0));
    for(const k of keys){
      const row=el("div","ekstat");
      const links=el("div");
      links.appendChild(el("div","eksname",BASKETBALL_SKILL_LABEL[k]));
      const gew=rezept[k]||{};
      const summeW=Object.values(gew).reduce((s,w)=>s+w,0)||1;
      const feedTxt=Object.entries(gew).sort((a,b)=>b[1]-a[1])
        .map(([at,w])=>Math.round(w/summeW*100)+"% "+at).join(" · ");
      links.appendChild(el("div","eksfeed",feedTxt));
      row.appendChild(links);
      const val=Math.max(1,Math.min(99,Math.round(u[k]||0)));
      const hb=heatBand(val,(pool&&pool[k])||[val]);
      const track=el("div","ekbar");
      const fill=el("span","heat-"+hb); fill.style.width=val+"%";
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(el("span","edelta heat-"+hb+" ekval",String(val)));
      box.appendChild(row);
    }
    return box;
  }
  // Wer aus der EIGENEN Aufstellung am besten zu dieser Rolle passt (dieselbe
  // Bester-Fit-Logik, nur ueber ALLE aktuell aufgestellten eigenen Spieler statt ueber die
  // neun Sub-Skills eines einzelnen — bewusst ueber FSTEAM[0].length statt einer fest
  // angenommenen Sechs: Basketball wird wie andere Disziplinen mit 2 bis 6 Spielern je
  // Seite gespielt, s. rank-to-points.json/getRankToPointsValue, und diese Funktion nimmt
  // nirgends an, dass es genau sechs oder genau einen Spieler je Rolle geben muss — bei
  // zwei Spielern liefert sie trotzdem fuer jede der vier Rollen den besseren der beiden).
  // Rein informativ im Rollen-Guide, kein Autopick-Button: das eigentliche "besten Spieler
  // direkt reinsetzen" bleibt Aufgabe der Aufstellung (besterFuer/renderBoard), die dieser
  // Screen nicht anfasst.
  function erolleBesterEigener(rolle){
    const keys=Object.keys(BASKETBALL_SKILL_LABEL);
    let beste=null,besterWert=-Infinity;
    for(const u of FSTEAM[0]){
      const schnitt=keys.reduce((s,k)=>s+(u[k]||0),0)/keys.length;
      for(const sk of rolle.primary){
        const dev=(u[sk]||0)-schnitt;
        if(dev>besterWert){besterWert=dev;beste=u;}
      }
    }
    return beste;
  }
  // Baut nur den INHALT (Ueberschrift/Hinweis/Grid), kein eigener Wrapper — der Aufrufer
  // (renderEinlauf) haelt den einen Container #erollen schon vor und setzt dessen Klasse
  // selbst; sonst gaebe es zwei verschachtelte .erollen-Elemente.
  function baueRollenGuide(){
    const frag=document.createDocumentFragment();
    frag.appendChild(el("h5",null,"Was jede Rolle braucht"));
    frag.appendChild(el("p","erhint",
      "Vier grobe Rollen, abgeleitet aus den neun Sub-Skills. „Bester Fit“ oben in der Liste "+
      "zeigt je Spieler, wo er am weitesten über seinem eigenen Schnitt liegt; hier steht "+
      "zusätzlich, wer aus der eigenen Aufstellung gerade am besten zu welcher Rolle passt. "+
      "Gilt unabhängig von der Kadergröße (Basketball läuft mit 2 bis 6 Spielern je Seite) — "+
      "nicht jede Rolle muss besetzt sein, und ein Spieler kann mehrere teilweise erfüllen."));
    const grid=el("div","erolgrid");
    for(const rl of BASKETBALL_ROLLEN){
      const card=el("div","erolcard");
      const head=el("div","erolhead");
      head.appendChild(el("span","eroltitel",rl.label));
      const beste=erolleBesterEigener(rl);
      if(beste)head.appendChild(el("span","erolbadge",beste.n+" passt"));
      card.appendChild(head);
      card.appendChild(el("p","erolneed",rl.need));
      const pills=el("div","erolpills");
      rl.primary.forEach(sk=>pills.appendChild(el("span","erolpill primary",BASKETBALL_SKILL_LABEL[sk])));
      (rl.sek||[]).forEach(sk=>pills.appendChild(el("span","erolpill",BASKETBALL_SKILL_LABEL[sk])));
      card.appendChild(pills);
      grid.appendChild(card);
    }
    frag.appendChild(grid);
    return frag;
  }

  // WELCHE ZWEI SEITEN DIE VORSTELLUNG ZEIGT (Chris' Live-Befund 18.11., Spieltag 1, D2 Battlefield:
  // "Obwohl ich N-N steuere, geht er auf ein anderes Spiel, wenn ich zu Diszi 2 wechsle"). Die
  // Vorstellung hat zwei Plaetze (L/R) und las immer Seite 0 und 1 -- im Vier-Team-Pod sind das die
  // ersten beiden Teams der GRUPPE (Pod-Reihenfolge der Buchung), nicht das gesteuerte Team. Der Host
  // reicht im Pod `eigeneSeite` (Index des gesteuerten Teams in der Gruppe) und `gegnerSeite` (sein
  // Spieltagsgegner, falls in derselben Gruppe) mit; die Vorstellung zeigt dann diese beiden. Reine
  // Anzeige: Seitennummern, Pod-Reihenfolge, Saat und Aufstellung des Laufs bleiben unberuehrt.
  // Ohne Pod oder ohne Angabe bleibt es bei [0,1] wie bisher.
  function einlaufSeiten(){
    let roh=null;
    try{
      if(istKampf(disc)&&bfPodAktiv())roh=bfPodAnzeigeKontext();
      else if(istBahn(disc)&&bahnPodAnzeigeAktiv())roh=bahnPodAnzeigeKontext();
    }catch(e){ roh=null; }
    if(!roh)return [0,1];
    const N=roh.teams.length;
    const gueltig=(s)=>Number.isInteger(s)&&s>=0&&s<N;
    const eigen=gueltig(roh.eigeneSeite)?roh.eigeneSeite:0;
    const gegner=gueltig(roh.gegnerSeite)&&roh.gegnerSeite!==eigen?roh.gegnerSeite:(eigen===0?1:0);
    return [eigen,gegner];
  }
  function renderEinlauf(){
    const seitenZuordnung=einlaufSeiten();
    // Erster Durchlauf ueber beide Seiten: Basis+Anpassung je Spieler EINMAL berechnen
    // (nicht pro Zeile neu, s.u.) und den Anpassungs-Pool fuer die Faerbung sammeln —
    // braucht beide Teams, bevor die erste Zeile gezeichnet wird.
    const aufschluesselungenJeSeite=[[],[]];
    const deltaPool=[];
    for(const platzL of [0,1]){
      const seite=seitenZuordnung[platzL];
      const feldRoh=istBahn(disc)?LAEUFER.filter(u=>u.seite===seite)
        :istBuehne(disc)?TEILNEHMER.filter(u=>u.side===seite)
        :istFeldspiel(disc)?FSTEAM[seite]
        :U.filter(u=>u.side===seite);
      for(const u of feldRoh){
        const p=seite===0?SQUAD.find(x=>x.n===u.n):OPP.find(x=>x.n===u.n);
        const auf=p?aufschluesselung(p,disc,seite===1):{teile:[["Basis",u.eig,""]],summe:u.eig};
        aufschluesselungenJeSeite[platzL].push(auf);
        deltaPool.push(auf.summe-auf.teile[0][1]);
      }
    }
    // AUFGABE 2: Sub-Skill-Pool je Attribut ueber alle 12 sichtbaren Feldspieler, fuer die
    // Heat-Band-Faerbung in der Aufklapp-Karte (baueBasketballSkillkarte) — dieselbe
    // Perzentil-Idee wie deltaPool oben, nur je Sub-Skill statt fuer die eine Endzahl.
    let basketballSkillPool=null;
    if(disc==="basketball"){
      basketballSkillPool={};
      const alle=[...FSTEAM[0],...FSTEAM[1]];
      for(const sk of Object.keys(BASKETBALL_SKILL_LABEL))
        basketballSkillPool[sk]=alle.map(x=>x[sk]).filter(Number.isFinite);
    }
    for(const platzL of [0,1]){
      const seite=seitenZuordnung[platzL];
      const v=VEREIN[seite]||VEREIN[platzL];
      const k=document.getElementById(platzL===0?"eteamL":"eteamR");
      k.textContent="";
      k.appendChild(wappen(v));
      const txt=el("div");
      txt.appendChild(el("h4",null,v.name));
      // Platz-Zeile nur, wenn es die Zahlen wirklich gibt (echte Standings oder das
      // Beispiel) — eine leere Behauptung saehe aus wie eine Messung.
      if(v.platz!=null&&v.punkte!=null){
        const pl=el("p");pl.className="eplatz";
        pl.appendChild(el("b","","Platz "+v.platz));
        pl.appendChild(document.createTextNode(" von "+LIGAGROESSE+" · "+v.punkte+" Punkte"));
        txt.appendChild(pl);
      }

      // Zweite, eigene Zeile: der Rang ist der DISZIPLIN-Rang, nicht die Tabellenplatzierung
      // oben — deshalb eigene Klasse, eigene Farbe und explizit "in <Disziplin>" im Text.
      const dr=v.platzDiszi&&v.platzDiszi[disc];
      const pd=el("p");pd.className="eplatzdiszi";
      pd.appendChild(el("b","",dr?"Platz "+dr:"—"));
      pd.appendChild(document.createTextNode(" von "+LIGAGROESSE+" in "+DISCS[disc].label));
      txt.appendChild(pd);
      k.appendChild(txt);

      // Die Aufstellung kommt aus DENSELBEN Einheiten, die gleich kaempfen — nicht aus
      // einer zweiten Liste, die auseinanderlaufen koennte.
      const liste=document.getElementById(platzL===0?"elisteL":"elisteR");
      liste.textContent="";
      const feld=istBahn(disc)?LAEUFER.filter(u=>u.seite===seite).map(u=>({n:u.n,eig:u.eig,side:seite}))
        :istBuehne(disc)?TEILNEHMER.filter(u=>u.side===seite).map(u=>({n:u.n,eig:u.eig,side:seite}))
        :istFeldspiel(disc)?FSTEAM[seite].map(u=>({n:u.n,eig:u.eig,side:seite}))
        :U.filter(u=>u.side===seite);
      const mitte=feld.length?feld.map(u=>u.eig).sort((a,b)=>a-b)[Math.floor(feld.length/2)]:0;
      feld.forEach((u,i)=>{
        const z=el("div");z.className="ezeile"+(u.eig>=mitte*1.35?" stern":"");
        const pl=place[u.n];
        // Fable-Playtest (25.08.): ein Spieler, der nur fuer eine ANDERE Disziplin
        // aufgestellt war, zeigte hier trotzdem deren Rollen-Label (z.B. TDM-Slot
        // "Shotcaller" beim Basketball-Einlauf) — place[n].d haelt fest, fuer welche
        // Disziplin der Slot gilt, wurde hier aber nie geprueft.
        let rolle=(pl&&pl.d===disc&&SLOTVON[pl.slot])?SLOTVON[pl.slot].label:(u.ord||"");
        // WEG C PARALLEL (Stufe 3): vor dem Slot die STARTSTATION (nach LAST), exakt die
        // Aufstellung, die baueSandsackParallelFrei() gebaut hat.
        if(istBuehne(disc)&&BB().heben&&SANDSACK_PAR_SZENE){
          const t=TEILNEHMER.find(x=>x.side===seite&&x.n===u.n);
          if(t&&t.parStation!=null)rolle="Station "+t.parStation+" · "+(rolle||t.vizSlotLabel||"");
        }
        z.appendChild(el("span","erolle",rolle.toUpperCase()));
        z.appendChild(el("span","ename",u.n));
        // Chris' Fund (25.08.): hier stand nur die fertig verrechnete Endzahl — jetzt
        // Basiswert (der reine Disziplinwert aus den zwoelf Attributen) plus die Anpassung
        // (Slot/Form/Mutator/Intensitaet zusammen) in Klammern, z.B. "71 (+8,5)". Die
        // Anpassung ist gefaerbt (heatBand, s.o.) — rot=verschlechtert den Spieler fuer
        // diesen Slot spuerbar, blau=hebt ihn deutlich, dieselbe Skala wie im echten Spiel.
        const auf=aufschluesselungenJeSeite[platzL][i];
        const basis=auf.teile[0][1], deltaWert=auf.summe-basis;
        const w=el("span","ewert");
        w.appendChild(document.createTextNode(basis.toFixed(1)+" "));
        const vz=deltaWert>=0?"+":"−";
        w.appendChild(el("span","edelta heat-"+heatBand(deltaWert,deltaPool),
          "("+vz+Math.abs(deltaWert).toFixed(1)+")"));
        w.tabIndex=0;
        tipOn(w,"Wie sich "+auf.summe.toFixed(1)+" zusammensetzt",
          auf.teile.map(([k,v,warum])=>k+" "+(v>=0&&k!=="Basis"?"+":"")+v.toFixed(1)+" — "+warum).join("\n"));
        z.appendChild(w);
        // AUFGABE 2: Sub-Skill-Aufklappkarte, nur Basketball — `voll` ist die echte
        // FSTEAM-Einheit mit den Sub-Skill-Feldern (u oben ist auf {n,eig,side}
        // abgemagert, s. `feld` weiter oben). Klick/Enter auf der ganzen Zeile toggelt,
        // der bestehende Hover-Tooltip auf `w` bleibt unveraendert bestehen.
        if(disc==="basketball"&&istFeldspiel(disc)){
          const voll=FSTEAM[seite][i];
          z.classList.add("aufklappbar");
          z.tabIndex=0; z.setAttribute("role","button"); z.setAttribute("aria-expanded","false");
          const karte=baueBasketballSkillkarte(voll,basketballSkillPool);
          const umschalten=()=>{karte.hidden=!karte.hidden; z.setAttribute("aria-expanded",String(!karte.hidden));};
          z.addEventListener("click",umschalten);
          z.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();umschalten();}});
          liste.appendChild(z);
          liste.appendChild(karte);
        } else {
          liste.appendChild(z);
        }
      });
    }
    // AUFGABE 2: Rollen-Guide, nur Basketball — rein informationell (s. Kommentar bei
    // baueRollenGuide), ersetzt keine Bedienelemente der Aufstellung.
    const erwrap=document.getElementById("erollen");
    if(erwrap){
      erwrap.textContent="";
      erwrap.className="erollen"+(disc==="basketball"?" an":"");
      if(disc==="basketball")erwrap.appendChild(baueRollenGuide());
    }
    document.getElementById("edisz").textContent=DISCS[disc].label;
    const eg=document.querySelector(".egegen");
    if(eg){
      let mz=eg.querySelector(".emutator");
      if(!mz){mz=el("div","emutator");eg.appendChild(mz);}
      mz.textContent="";
      // Beide mit "+": "ab" ist nur die FARBE eines thematisch negativ gelisteten Traits, die
      // Wirkung ist dieselbe — siehe mutatorTreffer(). Seit "2 aus 36" (29.09.) kann jeder der
      // beiden positiv oder negativ sein, deshalb je Trait nachgesehen statt nach Position.
      for(const t of MUTATOREN)mz.appendChild(el("span","tchip "+(MUTATOR_NEG.includes(t)?"ab":"auf"),"+"+t));
    }
  }
  const zeigeEinlauf=(an)=>{const e=document.getElementById("einlauf");if(e)e.hidden=!an;};


  // ===================================================================================
  // KADERLEISTE und ENDSTAND.
  //
  // Der Impact-Wert folgt der Struktur, die im Vorbild woertlich im Tooltip steht:
  //   IMP = Kampf + Nutzen - Abzuege
  //   Kampf   = Schaden(gesaettigt) + 95*Ausschaltungen + 35*Beihilfen
  //   Abzuege = 70*Tode + 1,0*Eigenbeschuss
  //   Nutzen  = Heilung + Schild + Kontrolle + Frontlinie, jeweils gesaettigt
  // Die STUECKPREISE (95, 35, 70, 1,0) und die Saettigungsreferenzen (Schaden 650,
  // Heilung 500, Schild 450, Kontrolle 12) stehen dort ausdruecklich. Die Form der
  // Saettigungskurve NICHT — die habe ich an fuenfzehn Datenzeilen angepasst und treffe
  // den Schaden exakt, Kontrolle und Frontlinie aber um rund zehn Prozent daneben.
  // Deshalb steht sie hier als eigene Konstante: sie ist geschaetzt, nicht abgelesen,
  // und faellt sofort auf, wenn jemand sie fuer gesichert haelt.
  // Die Impact-Formel des Vorbilds — ENTZIFFERT, nicht mehr geschaetzt.
  //
  // Chris hat Tooltips geschickt, die je Kategorie den Einzelwert nennen. Damit war die
  // Saettigung nicht mehr zu raten, sondern auszurechnen. Sie ist ueberall dieselbe
  //
  //     Beitrag = Gewicht * (1 - e^(-Menge / Referenz))
  //
  // und die Gewichte fallen als glatte Zahlen heraus. Aus sechs Schadenswerten zwischen
  // 639 und 2379 kommt jedes Mal 450 (Streuung 1,0); aus fuenf Kontrollwerten 170; aus
  // zwei Schildwerten 120; aus sechs Frontlinienwerten 200 bei Referenz 700.
  //
  // Zwei Stuecke hatte ich vorher uebersehen. Erstens den Verfall der Frontlinie: er ist
  // 1 + 0,75 je Tod, was die Tooltips mit 1,00 / 2,50 / 3,25 bei 0 / 2 / 3 Toden exakt
  // bestaetigen. Zweitens "Survival": 60 Punkte dafuer, dass einer den Kampf ueberlebt,
  // sonst null. Ohne das ging Erikas Rechnung nicht auf — mit ihm auf 0,4 genau.
  //
  // Probe ueber 20 Zeilen: 16 stimmen auf unter einen Punkt, und ALLE sechs, zu denen es
  // eine exakte Aufschluesselung gibt, auf 0,6. Die vier Ausreisser sind genau die
  // Zeilen, die ich aus der kleinen Ergebnistabelle abgetippt habe.
  const IMP_G={schaden:450, kontrolle:170, schild:120, heilung:277, frontlinie:200};
  const IMP_R={schaden:650, kontrolle:12,  schild:450, heilung:500, frontlinie:700};
  const IMP_STUECK={ko:95, beihilfe:35, tod:70, eigen:1.0, wieder:134, ueberlebt:60};
  const IMP_KAPPE={wieder:2, weich:900, weichRest:0.45, hart:1400};
  const impS=(x,ref)=>1-Math.exp(-(x||0)/ref);

  function impactVon(u){
    const st=u.st, tode=st.tode||0;
    const kampf = IMP_G.schaden*impS(st.dmg,IMP_R.schaden)
                + IMP_STUECK.ko*(st.ko||0)
                + IMP_STUECK.beihilfe*(st.beihilfe||0);
    const nutzen = IMP_G.heilung*impS(st.heal,IMP_R.heilung)
                 + IMP_G.schild*impS(st.schild,IMP_R.schild)
                 + IMP_G.kontrolle*impS(st.cc,IMP_R.kontrolle)
                 + IMP_G.frontlinie*impS(st.tank,IMP_R.frontlinie)/(1+0.75*tode)
                 + IMP_STUECK.wieder*Math.min(IMP_KAPPE.wieder,st.wieder||0);
    const ueber = tode===0 ? IMP_STUECK.ueberlebt : 0;
    const abzug = IMP_STUECK.tod*tode + IMP_STUECK.eigen*(st.ff||0);
    let w = kampf + nutzen + ueber - abzug;
    if(w>IMP_KAPPE.weich) w = IMP_KAPPE.weich + (w-IMP_KAPPE.weich)*IMP_KAPPE.weichRest;
    return Math.round(Math.min(IMP_KAPPE.hart,w));
  }

  // Impact Zeile fuer Zeile, in derselben Gliederung wie das Vorbild:
  // Kampf, Nutzen, Ueberleben, Abzuege — jeweils mit Menge und Referenz.
  function impZerlegung(u){
    const st=u.st, tode=st.tode||0, z=[];
    const p=(x)=>(x>=0?"+":"")+Math.round(x);
    const kampfD=IMP_G.schaden*impS(st.dmg,IMP_R.schaden);
    const kampfK=IMP_STUECK.ko*(st.ko||0), kampfB=IMP_STUECK.beihilfe*(st.beihilfe||0);
    z.push("KAMPF "+Math.round(kampfD+kampfK+kampfB));
    z.push("  "+p(kampfD)+" Schaden ("+Math.round(st.dmg)+", Sättigung "+IMP_R.schaden+")");
    z.push("  "+p(kampfK)+" Ausschaltungen ("+(st.ko||0)+" × "+IMP_STUECK.ko+")");
    z.push("  "+p(kampfB)+" Beihilfen ("+(st.beihilfe||0)+" × "+IMP_STUECK.beihilfe+")");
    const nH=IMP_G.heilung*impS(st.heal,IMP_R.heilung);
    const nS=IMP_G.schild*impS(st.schild,IMP_R.schild);
    const nC=IMP_G.kontrolle*impS(st.cc,IMP_R.kontrolle);
    const nF=IMP_G.frontlinie*impS(st.tank,IMP_R.frontlinie)/(1+0.75*tode);
    z.push("NUTZEN "+Math.round(nH+nS+nC+nF));
    z.push("  "+p(nH)+" Heilung ("+Math.round(st.heal)+", Sättigung "+IMP_R.heilung+")");
    z.push("  "+p(nS)+" Schild ("+Math.round(st.schild)+", Sättigung "+IMP_R.schild+")");
    z.push("  "+p(nC)+" Kontrolle ("+(Math.round(st.cc*10)/10)+" s, Sättigung "+IMP_R.kontrolle+")");
    z.push("  "+p(nF)+" Frontlinie ("+Math.round(st.tank)+" erlitten, Verfall ×"+(1+0.75*tode).toFixed(2)+")");
    z.push("ÜBERLEBEN "+(tode===0?IMP_STUECK.ueberlebt:0));
    z.push("ABZÜGE −"+Math.round(IMP_STUECK.tod*tode+(st.ff||0)));
    z.push("  −"+IMP_STUECK.tod*tode+" Tode ("+tode+" × "+IMP_STUECK.tod+")");
    const roh=kampfD+kampfK+kampfB+nH+nS+nC+nF+(tode===0?IMP_STUECK.ueberlebt:0)-IMP_STUECK.tod*tode-(st.ff||0);
    if(roh>IMP_KAPPE.weich)z.push("Weicher Deckel: "+Math.round(roh)+" → "+Math.round(IMP_KAPPE.weich+(roh-IMP_KAPPE.weich)*IMP_KAPPE.weichRest));
    return z;
  }

  // ===================================================================================
  // FOKUS-DOPPELN — die Bedienseite.
  //
  // Chris (29.08.): „vllt waere es cool wenn man fokussieren koennte also ich kann zb
  // einen spieler der gegner selektieren und der wird dann mehr von help defense
  // gedoppelt." Die Wirkung selbst sitzt in bewegeSpielerLive (FOKUS_*-Konstanten dort);
  // hier steht nur, WIE man den Spieler waehlt und woran man sieht, dass er gewaehlt ist.
  //
  // ZWEI Wege zur Auswahl, absichtlich beide: auf dem Feld anklicken ist das, was Chris
  // beschreibt — aber die Figuren laufen, und im Getuemmel trifft man daneben. Die
  // Kaderleiste steht still und traegt dieselben Namen. Beide fuehren durch dieselbe
  // Funktion (fokusUmschalten), es gibt also nur einen Zustand und eine Regel.
  //
  // Nur Basketball: es ist die einzige Disziplin mit einer Live-Engine. Football/Hockey/
  // Tennis rechnen ihren Verlauf weiter vorab durch — dort gaebe es waehrend des Spiels
  // gar nichts zu beeinflussen. Verallgemeinert wird, wenn die zweite Live-Disziplin
  // kommt (s. docs/design/battle-arena-multi-disziplin-plan.md), nicht vorher.
  function fokusAuswahlMoeglich(){
    if(nurZuschauen)return false; // Spieltags-Ansicht: gebucht ist ohne Eingriff, s. nurZuschauen
    return !!LIVE()&&istFeldspiel(disc)&&!!fsLive;
  }
  // Liefert den gerade WIRKSAMEN Fokus-Spieler von Seite 0 — automatische Vorgabe oder
  // manuelle Wahl, je nachdem was effektiverFokus() gerade greifen laesst (06.09.-
  // Anschluss, s. Kommentar bei berechneFokusAuto oben). Die Kaderleiste/HUD zeigen
  // damit immer den tatsaechlich gedoppelten Spieler, nicht nur eine manuelle Auswahl.
  function fokusSpieler(){
    if(!fsLive)return null;
    const ziel=effektiverFokus(0);
    if(ziel==null)return null;
    return FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===ziel)||null;
  }
  // Ein Klick auf denselben Spieler hebt den Fokus auf, ein Klick auf einen anderen
  // ersetzt ihn — ein Zustand, kein Stapel. Nur Gegner (side 1) sind zulaessig.
  // fokusManuell=true macht diese Wahl fuer den Rest des Spiels zur massgeblichen: die
  // automatische Vorgabe (berechneFokusAuto, neu bei jedem Viertelwechsel) ueberschreibt
  // sie ab hier nicht mehr, s. effektiverFokus().
  function fokusUmschalten(id){
    if(!fokusAuswahlMoeglich())return;
    const u=FSTEAM[1].find(x=>x.id===id);
    if(!u)return;
    fsLive.fokusManuell=true;
    fsLive.fokusZiel=(fsLive.fokusZiel===id)?null:id;
    renderKader();
  }
  function renderFokusZeile(){
    const zeile=document.getElementById("fokuszeile");
    if(!zeile)return;
    // Nur waehrend eines laufenden Basketballspiels ueberhaupt sichtbar — in TDM/Bahn/
    // Buehne gibt es nichts zu fokussieren, und eine leere Zeile waere nur Rauschen.
    if(!fokusAuswahlMoeglich()){ zeile.hidden=true; return; }
    zeile.hidden=false;
    const u=fokusSpieler();
    // Automatisch vs. manuell in der Statuszeile unterscheiden — sonst sieht ein Manager
    // eine Markierung entstehen, die er nie gesetzt hat, und haelt es fuer einen Fehler.
    const manuell=!!fsLive.fokusManuell;
    // Zusammengesetzt aus Textknoten statt innerHTML: der Name kommt aus dem Spielstand
    // und darf nie als Markup ankommen.
    const txt=document.getElementById("fokustext");
    if(!txt)return; // Opus-Review-Fund (30.08.): gleicher Null-Guard wie bei `zeile` oben
    txt.textContent="";
    // GEKUERZT, VOLLTEXT ALS TOOLTIP (Broadcast-Audit Runde 2, Punkt 15, 30.09.): die
    // Bedienhinweiszeile stand vorher als voller Satz dauerhaft im Bild, groesser als die
    // Tabellenschrift. Der Name/Zustand bleibt sichtbar, die Bedienungsanleitung wandert
    // in `title` (native Tooltip bei Hover).
    if(u){
      txt.appendChild(el("i","fmarke"));
      txt.appendChild(document.createTextNode(manuell?"Fokus-Doppeln auf ":"Automatisches Fokus-Doppeln auf "));
      txt.appendChild(el("b",null,u.n));
      txt.title=manuell
        ?"Die Hilfsverteidigung geht bevorzugt auf ihn. Anklicken hebt die Ansage auf."
        :"Stärkster Gegenspieler, automatisch vorgegeben; anklicken übernimmt die Wahl manuell.";
    } else {
      txt.appendChild(document.createTextNode("Kein Fokus"));
      txt.title="Gegnerischen Spieler auf dem Feld oder in der Kaderleiste anklicken, um ihn doppeln zu lassen.";
    }
    const weg=document.getElementById("fokusweg");
    if(weg)weg.hidden=!u;
  }
  function verdrahteFokusAuswahl(){
    // 1) Kaderleiste, delegiert an den (stabilen) Container.
    //
    // WARUM mousedown UND NICHT click: renderKader() baut die Kacheln bei jedem Bild neu
    // (box.textContent="" und dann frisch), waehrend das Spiel laeuft — also rund
    // sechzigmal je Sekunde. Ein `click` wird aber erst dem naechsten GEMEINSAMEN
    // VORFAHREN von mousedown- und mouseup-Ziel zugestellt; wird die Kachel zwischen
    // Druecken und Loslassen ersetzt, ist dieser Vorfahr der Container, und die Kachel
    // (samt data-fokusid) ist im Ereignis nicht mehr zu finden — der Klick geht in den
    // meisten Faellen ins Leere. Nachgemessen mit Playwright, das dieselbe Stelle als
    // "element was detached from the DOM" meldete. mousedown wird dagegen der Kachel
    // zugestellt, die im Moment des Druckens unter dem Zeiger liegt; die gibt es immer.
    // Der saubere Gegenentwurf waere, renderKader die Kacheln wiederverwenden zu lassen
    // statt sie neu zu bauen — das betrifft alle vier Disziplin-Familien und ist eine
    // eigene Aufraeum-Aufgabe, nicht diese.
    const box=document.getElementById("kaderR");
    if(box)box.addEventListener("mousedown",ev=>{
      const k=ev.target.closest?ev.target.closest(".kk[data-fokusid]"):null;
      if(k){ ev.preventDefault(); fokusUmschalten(Number(k.dataset.fokusid)); }
    });
    // 2) Direkt auf dem Feld. Die Leinwand ist per CSS skaliert, der Klick kommt in
    //    CSS-Pixeln — erst auf die Zeichenflaeche zurueckskalieren (cv.width/rect.width),
    //    dann den naechsten GEGNER innerhalb eines Greifradius suchen. Getroffen wird die
    //    Bodenposition (u.x/u.y), nicht die um Hop/Wobble verschobene Zeichenposition:
    //    die Bodenposition ist die, die auch der Schatten und der Team-Ring markieren.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!fokusAuswahlMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx0=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my0=(ev.clientY-r.top)*(leinwand.height/r.height);
      const mk=feldKameraInvers(mx0,my0), mx=mk.x, my=mk.y; // KAMERA-MODUL: Klick ins Feld zurueckrechnen
      let treffer=null,minD=FOKUS_GREIF_RADIUS;
      for(const g of FSTEAM[1]){
        const d=Math.hypot(g.x-mx,g.y-my);
        if(d<minD){ minD=d; treffer=g; }
      }
      if(treffer)fokusUmschalten(treffer.id);
    });
    const weg=document.getElementById("fokusweg");
    // "Kein Fokus" ist ebenfalls eine manuelle Entscheidung (Chris will explizit KEIN
    // Doppel) — auch sie muss die automatische Vorgabe fuer den Rest des Spiels
    // aussetzen, sonst kaeme sie beim naechsten Viertelwechsel klammheimlich zurueck.
    if(weg)weg.addEventListener("click",()=>{ if(fsLive){fsLive.fokusManuell=true;fsLive.fokusZiel=null;} renderKader(); });
  }

  // ===================================================================================
  // RENNPLAN-ANSAGE — die Bedienseite.
  //
  // Die Wirkung selbst steht bei planWechsel() (dort auch, warum `ab` beim Wechsel
  // geklemmt wird und warum es kein zusaetzliches Kontingent gibt); hier steht nur, WIE
  // man einen Laeufer waehlt und ihm einen Plan ansagt.
  //
  // ZWEI WEGE, dieselben zwei wie beim Fokus-Doppeln und aus demselben Grund: auf der
  // Bahn anklicken ist das Naheliegende, aber die Figuren laufen — und die Kamera zoomt
  // dabei auch noch (kameraUpdate). Die Kaderleiste steht still und traegt dieselben
  // Namen. Beide fuehren durch rennplanWaehlen(), es gibt also einen Zustand und eine
  // Regel. Die eigentliche Ansage laeuft danach ueber die Knopfreihe: drei Plaene je
  // Bahn, sie heissen ueberall anders (Von vorn/Windschatten/Schlusssprint im Sprint,
  // Gleichmass/Negativ-Split/Attacke im Zeitfahren ...), also werden sie aus BAHN_ART
  // gelesen statt fest verdrahtet.
  //
  // NUR DIE EIGENE SEITE. Einem gegnerischen Laeufer etwas anzusagen ergibt keinen Sinn
  // — das ist die genaue Umkehrung des Fokus-Doppelns, das nur Gegner zulaesst.
  const BAHN_GREIF_RADIUS=30;
  function rennplanMoeglich(){ return !nurZuschauen&&istBahn(disc)&&LAEUFER.length>0; }
  // `fertig==null` gehoert in die Abfrage, nicht nur in den Klick: wer waehrend der
  // offenen Ansage ins Ziel laeuft oder ausscheidet, ist nicht mehr ansprechbar — die
  // Zeile faellt dann von selbst auf ihren Hinweistext zurueck, statt Knoepfe zu zeigen,
  // die nichts mehr tun.
  function rennplanLaeufer(){
    if(bahnWahl==null)return null;
    return LAEUFER.find(u=>u.id===bahnWahl&&u.fertig==null)||null;
  }
  // Ein Klick auf denselben Laeufer schliesst die Ansage, ein Klick auf einen anderen
  // wechselt sie — ein Zustand, kein Stapel. Wer im Ziel oder ausgeschieden ist
  // (fertig!=null), ist nicht mehr ansprechbar.
  function rennplanWaehlen(id){
    if(!rennplanMoeglich())return;
    const u=LAEUFER.find(x=>x.id===id&&x.seite===0&&x.fertig==null);
    if(!u)return;
    bahnWahl=(bahnWahl===id)?null:id;
    renderKader();
  }
  function rennplanAnsagen(planId){
    const u=rennplanLaeufer();
    if(!u||u.seite!==0||u.fertig!=null)return false;
    if(!planWechsel(u,planId))return false;
    const p=BA().plaene[planId];
    // DER RUF IM MOMENT DES WECHSELS — das Gegenstueck zu "STEAL!"/"BLOCK!" im
    // Basketball. Er haengt am Laeufer (_laeufer), nicht in der Bildmitte: bei zwoelf
    // Laeufern muss man sehen, WER umgestellt hat, nicht nur DASS jemand. Wo genau er
    // neben dem Kopf landet, entscheidet zeichneSpurt (s. dort) — hier steht nur, an
    // wen er gehoert.
    schwebe({...laeuferSchwebeXY(u,-56),txt:p.label.toUpperCase()+"!",
             life:1.35,ansage:true,_laeufer:u.id});
    feed(0,u.n+" bekommt "+p.label.toUpperCase()+" angesagt — bei "
      +Math.round(u.pos*100)+" % der Strecke.");
    renderKader();
    return true;
  }
  // Die Knopfreihe wird NICHT je Bild neu gebaut. renderKader laeuft waehrend des Rennens
  // sechzigmal je Sekunde durch (s. der Kommentar beim Fokus-Klick oben) — ein Knopf, der
  // zwischen mousedown und mouseup ersetzt wird, verschluckt seinen Klick. Deshalb: eine
  // Signatur aus allem, was die Zeile zeigt; aendert sie sich nicht, bleibt das DOM stehen.
  let rennplanSig="";
  function renderRennplanZeile(){
    const zeile=document.getElementById("rennplanzeile");
    if(!zeile)return;
    if(!rennplanMoeglich()){ zeile.hidden=true; rennplanSig=""; return; }
    zeile.hidden=false;
    const u=rennplanLaeufer();
    const sig=bahnDisc+"|"+(u?u.id+"|"+u.plan:"-");
    if(sig===rennplanSig)return;
    rennplanSig=sig;
    const txt=document.getElementById("rennplantext");
    const knoepfe=document.getElementById("rennplanknoepfe");
    const zu=document.getElementById("rennplanzu");
    if(!txt||!knoepfe)return;
    // Aus Textknoten zusammengesetzt statt per innerHTML: die Namen kommen aus dem
    // Spielstand und duerfen nie als Markup ankommen (dieselbe Regel wie bei der
    // Fokuszeile daneben).
    // GEKUERZT, VOLLTEXT ALS TOOLTIP (Broadcast-Audit Runde 2, Punkt 15, 30.09.).
    txt.textContent=""; txt.title=""; knoepfe.textContent="";
    if(!u){
      txt.appendChild(document.createTextNode("Rennplan-Ansage"));
      txt.title="Eigenen Läufer auf der Bahn oder in der Kaderleiste anklicken.";
      if(zu)zu.hidden=true;
      return;
    }
    const P=BA().plaene||{};
    txt.appendChild(el("i","amarke"));
    txt.appendChild(el("b",null,u.n));
    txt.appendChild(document.createTextNode(" läuft "));
    txt.appendChild(el("b",null,(P[u.plan]||{}).label||"—"));
    txt.appendChild(document.createTextNode(" — ansagen:"));
    for(const id of Object.keys(P)){
      const b=el("button","rpknopf"+(id===u.plan?" an":""),P[id].label);
      b.type="button";
      b.dataset.plan=id;
      b.setAttribute("aria-pressed",id===u.plan?"true":"false");
      b.title=P[id].text||"";
      knoepfe.appendChild(b);
    }
    if(zu)zu.hidden=false;
  }
  function verdrahteRennplanAnsage(){
    // 1) Kaderleiste, linke (eigene) Seite. mousedown statt click aus genau dem Grund,
    //    der beim Fokus-Doppeln ausfuehrlich steht: die Kacheln werden je Bild neu gebaut.
    const box=document.getElementById("kaderL");
    if(box)box.addEventListener("mousedown",ev=>{
      const k=ev.target.closest?ev.target.closest(".kk[data-planid]"):null;
      if(k){ ev.preventDefault(); rennplanWaehlen(Number(k.dataset.planid)); }
    });
    // 2) Direkt auf der Bahn. Zurueckskalieren wie beim Fokus-Klick; getroffen wird die
    //    ZEICHENposition (camX/bahnY, inklusive des Versatzes fuer schon Eingelaufene),
    //    denn das ist die Figur, die der Nutzer unter dem Zeiger sieht.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!rennplanMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my=(ev.clientY-r.top)*(leinwand.height/r.height);
      let treffer=null,minD=BAHN_GREIF_RADIUS;
      for(const u of LAEUFER){
        if(u.seite!==0||u.fertig!=null)continue;
        const p=laeuferXY(u); const d=Math.hypot(p.x-mx,p.y-my);
        if(d<minD){ minD=d; treffer=u; }
      }
      if(treffer)rennplanWaehlen(treffer.id);
    });
    // 3) Die Knopfreihe. Auch hier delegiert und auf mousedown — die Reihe selbst steht
    //    zwar still (s. rennplanSig), aber der Container ist der stabile Anker.
    const knoepfe=document.getElementById("rennplanknoepfe");
    if(knoepfe)knoepfe.addEventListener("mousedown",ev=>{
      const b=ev.target.closest?ev.target.closest(".rpknopf[data-plan]"):null;
      if(b){ ev.preventDefault(); rennplanAnsagen(b.dataset.plan); }
    });
    const zu=document.getElementById("rennplanzu");
    if(zu)zu.addEventListener("click",()=>{ bahnWahl=null; renderKader(); });
  }

  // ===================================================================================
  // ZEITFAHREN-FOKUS (Recherche zeitfahren-06-09.md Abschnitt 4.3/4.4). Nur sichtbar,
  // solange die aktuelle Bahn gestaffelt startet (`BA().startAbstand`, heute nur
  // Time-Trial) — jede andere Bahn zeigt die Zeile gar nicht erst.
  // ===================================================================================
  function zeitfahrenFokusMoeglich(){ return istBahn(disc)&&!!BA().startAbstand&&LAEUFER.length>0; }
  function zeitfahrenFokusReihe(){ return [...LAEUFER].sort((a,b)=>(a.startT||0)-(b.startT||0)); }
  function zeitfahrenFokusWaehlen(id){
    if(!zeitfahrenFokusMoeglich())return;
    if(!LAEUFER.some(x=>x.id===id))return;
    bahnFokus=id; bahnFokusAuto=false;
    ttPanelSig=""; renderZeitfahrenPanel();
  }
  function zeitfahrenFokusSchritt(delta){
    if(!zeitfahrenFokusMoeglich())return;
    const reihe=zeitfahrenFokusReihe();
    const i=Math.max(0,reihe.findIndex(x=>x.id===bahnFokus));
    const next=reihe[(i+delta+reihe.length)%reihe.length];
    if(next)zeitfahrenFokusWaehlen(next.id);
  }
  function zeitfahrenFokusAutoToggle(){
    if(!zeitfahrenFokusMoeglich())return;
    bahnFokusAuto=!bahnFokusAuto;
    ttPanelSig=""; renderZeitfahrenPanel();
  }
  // DOM wird nur bei einer Signaturaenderung neu GEBAUT (Roster-Chips, Gelaende-Baender —
  // dieselbe Kachel-Stabilitaet wie bei rennplanSig/renderRennplanZeile, s. dortiger
  // Kommentar zu mousedown-vs-Ersetzen); Zahlen (Marker-Position, Splits) werden JEDES
  // Bild aktualisiert, weil sie sich ohnehin jeden Tick aendern.
  let ttPanelSig="";
  function renderZeitfahrenPanel(){
    const panel=document.getElementById("ttfokus");
    if(!panel)return;
    if(!zeitfahrenFokusMoeglich()){ panel.hidden=true; ttPanelSig=""; return; }
    panel.hidden=false;
    const cps=BA().zwischenzeiten||[];
    const sig=bahnDisc+"|"+LAEUFER.length+"|"+cps.join(",");
    if(sig!==ttPanelSig){
      ttPanelSig=sig;
      // ROSTER-LEISTE, einmal je Rennaufbau gebaut.
      const roster=document.getElementById("ttroster");
      if(roster){
        roster.textContent="";
        // STARTNUMMER VOR DEN NAMEN (Chris' Punkt 1). Die Leiste steht ohnehin in
        // Startreihenfolge (zeitfahrenFokusReihe sortiert nach startT) — die Ziffer sagt
        // es jetzt auch, damit "die fahren nacheinander los" als ABSICHT zu lesen ist und
        // nicht als Fehler. Der Titel nennt die Startzeit in Zuschausekunden.
        zeitfahrenFokusReihe().forEach((u,i)=>{
          const chip=el("button","ttchip "+(u.seite===0?"heim":"gast"));
          chip.type="button"; chip.dataset.id=String(u.id);
          chip.appendChild(el("i",null,String(i+1)));
          chip.appendChild(document.createTextNode(u.n));
          chip.title=u.n+" — Startnummer "+(i+1)+", fährt bei "
            +bahnZeitText(bahnSpanneAnzeige(u.startT||0))+" los";
          roster.appendChild(chip);
        });
      }
      // HOEHENPROFIL-BAENDER, einmal gebaut — die Zonen aendern sich waehrend eines
      // Rennens nicht.
      const prof=document.getElementById("ttprofil");
      if(prof){
        prof.textContent="";
        for(const z of (BA().gelaende||[])){
          const b=el("div","ttzone "+(z.art==="steigung"?"berg":z.art==="abfahrt"?"tal":"kurve"));
          b.style.left=(z.von*100)+"%"; b.style.width=((z.bis-z.von)*100)+"%";
          b.title=(z.art==="steigung"?"Anstieg":z.art==="abfahrt"?"Abfahrt":"Technische Kurve")
            +" ("+Math.round(z.von*100)+"–"+Math.round(z.bis*100)+" %)";
          prof.appendChild(b);
        }
        cps.forEach((cp,ci)=>{
          const m=el("div","ttcp"); m.style.left=(cp*100)+"%";
          m.appendChild(el("b",null,"ZZ"+(ci+1)));
          prof.appendChild(m);
        });
        const marker=el("div","ttmarker"); marker.id="ttmarker";
        prof.appendChild(marker);
      }
    }
    const u=LAEUFER.find(x=>x.id===bahnFokus);
    // KOPFZEILE: Name, Plan, Nav-Zustand.
    const name=document.getElementById("ttname"), planEl=document.getElementById("ttplan");
    if(name)name.textContent=u?u.n:"—";
    // STARTRAMPE MIT COUNTDOWN (Chris' Punkt 1: "zum start laufen nicht alle gleichzeitig
    // los"). Der gestaffelte Start ist RICHTIG — ein Zeitfahren ist ein Einzelstart, und
    // genau so ist Time-Trial ausgelegt (BAHN_ART["time-trial"].startAbstand, Recherche
    // Abschnitt 4.2). Er sah nur aus wie ein Fehler, weil nichts ihn ansagte: die
    // Wartenden standen wortlos herum. Jetzt laeuft ein Countdown, in ZUSCHAUsekunden
    // (s. bahnSpanneAnzeige) — 0,8 Simulationssekunden Abstand sind 3,5 Sekunden, die man
    // wirklich wartet.
    if(planEl)planEl.textContent=u?("· "+((BA().plaene[u.plan]||{}).label||"")
      +(u.fertig==null&&(u.startT||0)>rennT
        ?" · Startrampe, los in "+bahnZeitText(bahnSpanneAnzeige((u.startT||0)-rennT))
        :"")):"";
    // LIVE-STAND DES FOKUSSIERTEN (Chris' Punkt 6: "oben die punkte zb 56:22 sagen gar
    // nichts aus. Man kann es nicht nachvollziehen!"). Der Punktestand oben IST eine
    // ehrliche Zahl (Rangpunkte, Summe immer N*(N+1)/2), aber er steht im Uhr-Feld und
    // liest sich deshalb wie eine Zeit. Hier steht die Groesse, die ein Zeitfahren
    // wirklich hat: aktueller Rang und Rueckstand auf die Bestzeit im Feld — dieselbe
    // Rangliste, aus der am Ende die Punkte fallen, nur schon waehrend des Rennens.
    const standEl=document.getElementById("ttstand");
    if(standEl){
      standEl.textContent="";
      if(u){
        const rl=bahnRangliste();
        const rang=rl.reihe.findIndex(x=>x.id===u.id)+1;
        standEl.appendChild(el("b",null,"Rang "+rang+"/"+LAEUFER.length));
        // RUECKSTAND: im Ziel gegen die echte Bestzeit, unterwegs gegen die beste
        // Hochrechnung im Feld — beides dieselbe Groesse wie in bahnRangliste, nur
        // einmal final und einmal vorlaeufig. Keine zweite Rechnung.
        let rueck=null, vorlaeufig=false;
        if(u.fertig!=null){ const b=bahnBesteZeit(-1); if(b!=null)rueck=bahnZeit(u)-b; }
        else {
          let best=Infinity;
          for(const o of LAEUFER){
            const h=o.fertig!=null?bahnZeit(o):bahnHochrechnung(o);
            if(isFinite(h)&&h<best)best=h;
          }
          const eigen=bahnHochrechnung(u);
          if(isFinite(best)&&isFinite(eigen)){ rueck=eigen-best; vorlaeufig=true; }
        }
        if(rueck!=null){
          const txt=rueck<=0.005?" · Bestzeit"
            :" · +"+bahnZeitText(bahnSpanneAnzeige(rueck))+(vorlaeufig?" (hochgerechnet)":"");
          standEl.appendChild(el("span",rueck<=0.005?"gut":"schlecht",txt));
        } else if(u.fertig==null){
          standEl.appendChild(el("span",null," · noch keine Zeit"));
        }
        // J2 LIVE-AMPEL (Klasse A): solange er faehrt, grün/rot gegen den Hot Seat (bzw. die
        // Bestzeit) am letzten stillen Messpunkt — mit Abstand und Messpunkt. Liest nur das
        // in updateHudBahn() gesetzte Anzeigefeld u.vizAmpel.
        if(u.fertig==null&&u.vizAmpel){
          const a=u.vizAmpel, gruen=a.farbe==="gruen";
          const amp=el("span",gruen?"gut":"schlecht"," · "+(gruen?"● GRÜN ":"● ROT ")
            +(gruen?"−":"+")+bahnZeitText(bahnSpanneAnzeige(Math.abs(a.delta)))
            +" gegen "+(a.bezug==="der Hot Seat"?"Hot Seat":"Bestzeit")+" bei "+a.prozent+" %");
          amp.title="Live-Ampel: Vergleich am letzten stillen Messpunkt (alle 10 % der Strecke)";
          standEl.appendChild(amp);
        }
        // AUSDAUER ALS ZAHL, MIT DEM WORT DARAN (Chris' Punkt 4: "ausdauer muss besser
        // funktionieren"). Die Mechanik gibt es laengst (KRAFT_VON/`zehr`/`u.leer` senken
        // das Tempo in tempoVon), sie war nur unlesbar — und zwar doppelt: ein 3-px-Balken
        // unter zwoelf Figuren, und nirgends stand das Wort. Genau dieser zweite Punkt
        // steht auch in docs/design/hockey-ausdauer-checks-konzept-13-09.md Abschnitt 5.3
        // ("Der Balken unter den Fuessen ist unbeschriftet ... heisst nirgends Ausdauer").
        // Deshalb hier ausdruecklich ein WORT und nicht "Reserve". Das Wort ist seit
        // 13.09. "Puste": #908 schrieb hier "Ausdauer", weil Chris die Namensfrage (11.6)
        // damals noch nicht beantwortet hatte — inzwischen hat er es getan ("ja erstmal
        // okay" auf den Vorschlag "Puste"), und die Wertungstabelle fuehrt die Spalte
        // seither als "Pus" statt "Res". Zwei Namen fuer dieselbe Groesse in derselben
        // Disziplin waeren genau die Unklarheit, die Punkt 4 beheben sollte.
        const anteil=u.reserveMax>0?Math.max(0,u.reserve/u.reserveMax):0;
        // RICHTUNG (Rework 16.11., s. stepZeitfahren 3b): laedt der Balken gerade wieder auf, steht es da.
        const fertigU=u.fertig!=null, steigt=!fertigU&&zfPusteSteigt(u), faellt=!fertigU&&zfPusteFaellt(u);
        const res=el("span",steigt?"gut":u.leer?"schlecht":anteil<0.2?"knapp":null,
          " · Puste "+(u.leer?"leer":Math.round(anteil*100)+" %")+(steigt?" ▲ erholt sich":(faellt?" ▼":"")));
        res.title="Puste regeneriert sich: im Tempo unter dem Plan, bergab und in der Verschnaufpause nach dem Einbruch";
        standEl.appendChild(res);
      } else standEl.textContent="—";
    }
    // TT-4: "ZEIT FUER DEN TEAMSIEG" (Abschnitt 2.3). Reine Arithmetik aus
    // bahnZeitFuerSieg() (s. dort) -- erscheint erst, sobald eine Seite komplett im Ziel
    // ist, damit keine Hochrechnung als Ansage steht (dieselbe Regel wie `gewertet` in
    // bahnTeamstand).
    const tsEl=document.getElementById("ttteamsieg");
    if(tsEl){
      const zfs=(!done)?bahnZeitFuerSieg():null;
      if(!zfs){ tsEl.hidden=true; tsEl.classList.remove("chancenlos"); }
      else {
        tsEl.hidden=false;
        tsEl.classList.toggle("chancenlos",zfs.chancenlos);
        tsEl.textContent=zfs.chancenlos
          ? VEREIN[zfs.seite].name+" kann den Teamsieg rechnerisch nicht mehr holen."
          : VEREIN[zfs.seite].name+" braucht für die letzten "+zfs.nochOffen
            +" im Schnitt unter "+bahnZeitText(bahnSpanneAnzeige(zfs.bedarf));
      }
    }
    const autoBtn=document.getElementById("ttauto");
    if(autoBtn){ autoBtn.classList.toggle("an",bahnFokusAuto);
      autoBtn.textContent=bahnFokusAuto?"Auto ✓":"Auto"; }
    // ROSTER-ZUSTAND: wer fokussiert ist, wer im Ziel, wer noch wartet.
    const roster=document.getElementById("ttroster");
    if(roster)for(const chip of roster.children){
      const id=Number(chip.dataset.id), ru=LAEUFER.find(x=>x.id===id);
      chip.classList.toggle("an",id===bahnFokus);
      chip.classList.toggle("fertig",!!(ru&&ru.fertig!=null));
      chip.classList.toggle("wartet",!!(ru&&ru.fertig==null&&(ru.startT||0)>rennT));
    }
    // MARKER AUF DEM HOEHENPROFIL.
    const marker=document.getElementById("ttmarker");
    if(marker)marker.style.left=(Math.max(0,Math.min(1,u?u.pos:0))*100)+"%";
    // ZWISCHENZEITEN-ZEILE: eine Zeile je Checkpoint plus die Zielzeit, jeweils mit Diff
    // zur Bestzeit im Feld an genau diesem Punkt (Fable-Entscheidung 3).
    const splits=document.getElementById("ttsplits");
    if(splits){
      splits.textContent="";
      // ALLE ZEITEN IN ZUSCHAUSEKUNDEN (Chris' Fund 13.09., s. bahnZeitAnzeige):
      // Zwischenzeit, Rueckstand und Zielzeit gehen durch denselben `zeitFaktor()`, den
      // die Uhr oben benutzt — im Panel steht damit kein zweiter Massstab neben ihr.
      const zeile=(label,wert,diff,zusatz)=>{
        const s=el("span");
        s.appendChild(el("b",null,label+" "));
        s.appendChild(document.createTextNode(bahnZeitText(bahnSpanneAnzeige(wert))));
        if(diff!=null){
          const d=el("span",diff<=0.005?"gut":"schlecht",
            diff<=0.005?" Bestzeit":" +"+bahnZeitText(bahnSpanneAnzeige(diff)));
          s.appendChild(d);
        }
        if(zusatz)s.appendChild(document.createTextNode(" "+zusatz));
        splits.appendChild(s);
      };
      cps.forEach((cp,ci)=>{
        const v=u&&u.zz?u.zz[ci]:null;
        zeile("ZZ"+(ci+1), v, v==null?null:v-bahnBesteZeit(ci));
      });
      if(u&&u.fertig!=null){
        const gz=bahnZeit(u);
        zeile("Ziel", gz, gz==null?null:gz-bahnBesteZeit(-1),
          "· Platz "+(bahnRangliste().reihe.findIndex(x=>x.id===u.id)+1));
      }
    }
  }
  function verdrahteZeitfahrenFokus(){
    const prev=document.getElementById("ttprev"), next=document.getElementById("ttnext"),
          auto=document.getElementById("ttauto"), roster=document.getElementById("ttroster");
    if(prev)prev.addEventListener("click",()=>zeitfahrenFokusSchritt(-1));
    if(next)next.addEventListener("click",()=>zeitfahrenFokusSchritt(1));
    if(auto)auto.addEventListener("click",zeitfahrenFokusAutoToggle);
    // Delegiert wie die Kaderleiste (mousedown statt click, s. verdrahteRennplanAnsage):
    // die Chips stehen zwar still (eigene Sig-Kachel), aber derselbe Vorsichtsgrund gilt.
    if(roster)roster.addEventListener("mousedown",ev=>{
      const c=ev.target.closest?ev.target.closest(".ttchip[data-id]"):null;
      if(c){ ev.preventDefault(); zeitfahrenFokusWaehlen(Number(c.dataset.id)); }
    });
    // PROFILSTREIFEN ANKLICKEN (Rework 16.11.): derselbe Weg wie die Chips -- ein Klick auf den Punkt eines
    // Laeufers im Streifen unten im Bild waehlt ihn zum Fokus (zeitfahrenFokusWaehlen schaltet Auto aus).
    // zfBandPunkte schreibt zeichneZfProfilstreifen jedes Bild neu; ausserhalb der Seitenansicht ist die Liste leer.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!zfBandPunkte.length||!zfSeite())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width), my=(ev.clientY-r.top)*(leinwand.height/r.height);
      let best=null, bd=1e9;
      for(const k of zfBandPunkte){
        const d=Math.hypot(mx-k.x,(my-k.y)*0.6);
        if(my>=H-82&&d<bd&&d<=12){ bd=d; best=k; }
      }
      if(best)zeitfahrenFokusWaehlen(best.id);
    });
  }

  // ===================================================================================
  // SPEED-SCHACH: MINI-BRETT ANKLICKEN PINNT DEN FOKUS (Fable-Plan 05.09., A.5 Regel 2).
  //
  // Nur EIN Weg hier, nicht zwei wie beim Fokus-Doppeln/der Rennplan-Ansage: die sechs
  // Bretter laufen alle gleichzeitig auf der Leinwand, es gibt keine "Kaderleiste
  // steht still, das Feld laeuft"-Asymmetrie, die einen zweiten Weg noetig machte.
  // schachMiniRects wird in zeichneSchach() jedes Bild neu geschrieben (Rechtecke der
  // gerade gezeichneten Mini-Bretter); ein Klick darauf pinnt/loest ueber
  // schachPinUmschalten. Das Fokus-Brett selbst nimmt keinen Klick an — ein Klick
  // DARAUF haette ohnehin nichts zu pinnen (es ist schon im Fokus).
  function verdrahteSchachPin(){
    const leinwand=document.getElementById("cv");
    if(!leinwand)return;
    leinwand.addEventListener("click",ev=>{
      if(!schachKlickMoeglich())return;
      const r=leinwand.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
      const my=(ev.clientY-r.top)*(leinwand.height/r.height);
      for(const k of schachMiniRects){
        if(Math.abs(mx-k.rx)<=k.halbW&&Math.abs(my-k.ry)<=k.halbH){ schachPinUmschalten(k.i); return; }
      }
      // Opus-Review-Fund (06.09.): Klick auf das GROSSE Brett loest den Pin. Das ist der
      // "zweite Klick" aus Plan A.5 Regel 2 — man klickt genau das Brett wieder an, das
      // man gepinnt hat, denn ein gepinntes Brett steht immer gross in der Mitte und
      // taucht in der Mini-Reihe nicht mehr auf. Ohne Pin macht der Klick nichts.
      const F=schachFokusRect;
      if(schachPin!=null&&F&&mx>=F.x0&&mx<=F.x1&&my>=F.y0&&my<=F.y1){ schachPin=null; }
    });
  }

  // ===================================================================================
  // ZIELANSAGE — die Bedienseite (Kampf-Disziplinen: TDM, Mini-DM, Battlefield — Fechten
  // seit dem Buehnen-Chassis-Wechsel nicht mehr, istKampf() schliesst es jetzt generisch
  // aus, s. BUEHNE_ART.fechten).
  //
  // Bewusst dieselben zwei Auswahlwege wie beim Fokus-Doppeln: auf der Leinwand anklicken
  // ist das, was man will, und die Kaderleiste ist der Weg, der auch dann trifft, wenn
  // zehn Figuren durcheinanderlaufen. Beide fuehren durch EINE Funktion
  // (ansageUmschalten), es gibt also einen Zustand und eine Regel.
  //
  // WARUM NICHT DIESELBEN FUNKTIONEN WIE #685, sondern eigene daneben: der Zustand ist ein
  // anderer (KFOKUS/U statt fsLive/FSTEAM), das Kostenmodell ist ein anderes (Sperre je
  // Ansage statt frei), und die Auswahlregel ist eine andere (der Ruf hat Reichweite).
  // Eine gemeinsame Funktion muesste all das ueber Flags hereinreichen und waere fuer
  // beide Seiten schwerer zu lesen als zwei kurze, ehrliche Fassungen. Was sich WIRKLICH
  // teilen laesst, ist die Klick-Geometrie — die steht deshalb unten in leinwandTreffer()
  // und wird von hier benutzt. Die Basketball-Fassung bleibt trotzdem unangetastet: sie
  // ist frisch vermessen (s. #685), und ein Umbau haette diese Abnahme wieder aufgemacht.
  // MINI-DM AUSGENOMMEN (Broadcast-Audit Runde 2, Punkt 8, 30.09.): `disc==="mini-dm"`
  // durchlaeuft `build()` unveraendert ueber dasselbe Zwei-Seiten-Kampf-Chassis wie TDM/
  // Battlefield (s. Kopfkommentar bei renderMiniDmFfa()), U ist also auch dort gefuellt --
  // `istKampf(disc)&&U.length>0` liess die Zielansage-Zeile deshalb bislang AUCH ueber der
  // Mini-DM-FFA-Ansicht erscheinen, mit dem Text "Gegner auf dem Feld ... anklicken", obwohl
  // Mini-DM kein Feld zeigt (.arenaraum/.kaderleiste/.ctrl sind fuer disc==="mini-dm" per
  // reset() ausgeblendet, s. dort) -- Audit-Fund: "die Kampf-Hilfszeile ... obwohl es kein
  // Feld gibt". `#fokuszeile` selbst haengt nicht unter einem der dort ausgeblendeten
  // Container (eigenes Geschwister-Element), wird also nicht mitversteckt; der Fix sitzt
  // deshalb hier an der Quelle statt an einer weiteren CSS-Ausnahme.
  // POD (02.11.): keine Zielansage — sie gilt fuer "Seite 0 gegen Seite 1", im Vier-Team-FFA ist
  // Seite 0 nicht zwingend das eigene Team, und Gegner gibt es drei.
  const ansageMoeglich=()=>!nurZuschauen&&istKampf(disc)&&disc!=="mini-dm"&&!bfPodAktiv()&&U.length>0;
  // Klick-Geometrie: die Leinwand ist per CSS skaliert, der Klick kommt in CSS-Pixeln —
  // erst auf die Zeichenflaeche zurueckrechnen (cv.width/rect.width), dann die naechste
  // Einheit aus `pool` innerhalb des Greifradius suchen. Getroffen wird die BODEN-Position
  // (u.x/u.y), nicht die um Ausfallschritt/Ausweichen verschobene Zeichenposition — die
  // Bodenposition ist die, die auch Schatten und Team-Ring markieren.
  function leinwandTreffer(leinwand,ev,pool,radius){
    const r=leinwand.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    const mx=(ev.clientX-r.left)*(leinwand.width/r.width);
    const my=(ev.clientY-r.top)*(leinwand.height/r.height);
    let treffer=null,minD=radius;
    for(const g of pool){
      const d=Math.hypot(g.x-mx,g.y-my);
      if(d<minD){ minD=d; treffer=g; }
    }
    return treffer;
  }
  // Ein Klick auf den bereits Angesagten hebt die Ansage auf, ein Klick auf einen anderen
  // ersetzt sie — ein Zustand, kein Stapel. AUFHEBEN IST FREI und loest keine Sperre aus:
  // sonst waere die Sperre eine Falle ("einmal falsch geklickt, sieben Sekunden bestraft")
  // statt der Kosten einer Entscheidung. Nur die Seite 1 (Gegner) ist waehlbar.
  function ansageUmschalten(id){
    if(!ansageMoeglich())return;
    const z=U.find(x=>x.id===id&&x.side===1&&!x.down);
    if(!z)return;
    if(KFOKUS===id){
      KFOKUS=null;
      feed(0,"Zielansage aufgehoben.");
      renderKader();
      return;
    }
    if(KFOKUS_CD>0){
      // Abgelehnt, aber nicht stumm: die Uhr in der Zeile zeigt die Restzeit ohnehin, hier
      // kommt der Grund noch einmal AN DER STELLE, an die geklickt wurde. Nur waehrend der
      // Kampf laeuft — steht er, verfallen Schwebetexte nicht und blieben stehen.
      if(running)schwebe({x:z.x,y:z.y-58,txt:"noch "+Math.ceil(KFOKUS_CD)+" s",life:1.1,crit:true});
      renderKader();
      return;
    }
    KFOKUS=id; KFOKUS_CD=KF_CD;
    // DER RUF. Derselbe Baustein wie "STEAL!"/"BLOCK!" im Basketball (schwebe), nur mit
    // eigener Farbe und Groesse — der Moment des Markierens ist der einzige, in dem die
    // Ansage ein Ereignis ist; danach ist sie ein Zustand (Ring, Linien, Zeile).
    schwebe({x:z.x,y:z.y-58,txt:"FOKUSFEUER!",life:1.7,ansage:true});
    feed(0,"Zielansage: alles auf "+z.n+"!",true,undefined,"zielansage");
    renderKader();
  }
  // Die Zeile unter der Kaderleiste. Sagt in Worten, was Ring und Linien auf der Leinwand
  // zeigen — und traegt die Sperruhr, weil der Preis der Ansage dort hingehoert, wo man
  // die naechste ausloest.
  // Die beiden Bedienelemente, die nur der Zielansage gehoeren, wieder wegraeumen. Wird
  // auch aus dem Basketball-Zweig von renderKader gerufen (s. dort).
  function ansageZeileVerstecken(){
    const weg=document.getElementById("ansageweg"); if(weg)weg.hidden=true;
    const uhr=document.getElementById("ansageuhr"); if(uhr)uhr.hidden=true;
  }
  function renderAnsageZeile(){
    const zeile=document.getElementById("fokuszeile");
    if(!zeile)return;
    const wegBk=document.getElementById("fokusweg");
    const weg=document.getElementById("ansageweg");
    const uhr=document.getElementById("ansageuhr");
    if(!ansageMoeglich()){
      zeile.hidden=true;
      ansageZeileVerstecken();
      return;
    }
    zeile.hidden=false;
    if(wegBk)wegBk.hidden=true; // gehoert dem Basketball-Fokus, hier nie sichtbar
    const z=kfZiel();
    const txt=document.getElementById("fokustext");
    if(!txt)return;
    // Aus Textknoten zusammengesetzt statt innerHTML: der Name kommt aus dem Spielstand
    // und darf nie als Markup ankommen.
    // GEKUERZT, VOLLTEXT ALS TOOLTIP (Broadcast-Audit Runde 2, Punkt 15, 30.09.): die
    // Regel-Erklaerung ("Wer sich dafür aus einem Nahkampf löst …" bzw. die
    // Bedienanleitung im leeren Zustand) wandert in `title`.
    txt.textContent=""; txt.title="";
    if(z){
      const folgen=U.filter(a=>!a.down&&a.side===0&&a.tgt===z).length;
      txt.appendChild(el("i","fmarke"));
      txt.appendChild(document.createTextNode("Zielansage auf "));
      txt.appendChild(el("b",null,z.n));
      txt.appendChild(document.createTextNode(" — "+folgen+" von "+live(0).length+" folgen"));
      txt.title="Wer sich dafür aus einem Nahkampf löst, kassiert den Trennschlag.";
    } else {
      txt.appendChild(document.createTextNode(KFOKUS_CD>0
        ? "Keine Ansage — "+Math.ceil(KFOKUS_CD)+" s"
        : "Keine Ansage"));
      txt.title=KFOKUS_CD>0
        ? "Die nächste Ansage ist in "+Math.ceil(KFOKUS_CD)+" s wieder möglich."
        : "Gegner auf dem Feld oder in der Kaderleiste anklicken — die Eigenen nehmen ihn dann bevorzugt aufs Korn.";
    }
    if(weg)weg.hidden=!z;
    if(uhr){
      uhr.hidden=KFOKUS_CD<=0;
      // --p ist der noch gesperrte Anteil in Prozent: der Ring schrumpft, waehrend die
      // Sperre ablaeuft, und ist genau dann leer, wenn wieder angesagt werden darf.
      uhr.style.setProperty("--p",String(Math.round(KFOKUS_CD/KF_CD*100)));
      const zahl=document.getElementById("ansageuhrzahl");
      if(zahl)zahl.textContent=String(Math.ceil(KFOKUS_CD));
    }
  }
  function verdrahteZielansage(){
    // 1) Kaderleiste, delegiert an den stabilen Container — und aus demselben Grund
    //    mousedown statt click wie beim Fokus-Doppeln: renderKader baut die Kacheln je
    //    Bild neu, ein click faende zwischen Druecken und Loslassen nur noch den Container.
    const box=document.getElementById("kaderR");
    if(box)box.addEventListener("mousedown",ev=>{
      const k=ev.target.closest?ev.target.closest(".kk[data-ansageid]"):null;
      if(k){ ev.preventDefault(); ansageUmschalten(Number(k.dataset.ansageid)); }
    });
    // 2) Direkt auf der Leinwand.
    const leinwand=document.getElementById("cv");
    if(leinwand)leinwand.addEventListener("click",ev=>{
      if(!ansageMoeglich())return;
      const treffer=leinwandTreffer(leinwand,ev,U.filter(u=>u.side===1&&!u.down),KF_GREIF);
      if(treffer)ansageUmschalten(treffer.id);
    });
    const weg=document.getElementById("ansageweg");
    if(weg)weg.addEventListener("click",()=>{
      if(!ansageMoeglich()||KFOKUS==null)return;
      KFOKUS=null; feed(0,"Zielansage aufgehoben."); renderKader();
    });
  }

  // MAUS-FOKUS FUERS BEFEHLS-ETIKETT (Broadcast-Audit Runde 2, Punkt 13b, 30.09.): setzt
  // NUR `kampfHoverId` (s. Deklaration oben) -- keine neue Interaktion, keine Aenderung an
  // Ziel/Ansage/KI. Dieselbe Klick-Geometrie wie die Zielansage (leinwandTreffer(), KF_GREIF),
  // aber auf BEIDE Seiten und auf mousemove statt click, weil Hovern kein Ereignis ist,
  // sondern ein Zustand ("gerade darueber" vs. "nicht mehr darueber"). `istKampf(disc)`
  // gatet die Leinwand exklusiv fuer TDM/Mini-DM/Battlefield -- fuer jede andere Disziplin,
  // die dieselbe #cv-Leinwand benutzt, bleibt kampfHoverId ungenutzt (draw() liest sie nur
  // im Kampf-Zweig). mouseleave raeumt auf, falls die Maus die Leinwand ohne ein letztes
  // mousemove-Ereignis auf einer Figur verlaesst.
  function verdrahteKampfHover(){
    const leinwand=document.getElementById("cv");
    if(!leinwand)return;
    leinwand.addEventListener("mousemove",ev=>{
      if(!istKampf(disc)||U.length===0){ kampfHoverId=null; return; }
      const treffer=leinwandTreffer(leinwand,ev,U.filter(u=>!u.down),KF_GREIF);
      kampfHoverId=treffer?treffer.id:null;
    });
    leinwand.addEventListener("mouseleave",()=>{ kampfHoverId=null; });
  }

  // SPRITE IN DER KADERLEISTE (Chris, 30.08.: "bei den health Bars unten noch jeweils das
  // sprite vom spieler sichtbar waere ... dann erkennt man die leute auch so wieder").
  // Gegenstueck zur Namens-Reduktion auf dem Feld (s. NAME_NAH_RADIUS): wenn dort nur noch
  // der Ballbereich beschriftet ist, muss die Zuordnung Figur->Person woanders stehen.
  //
  // KEINE ZWEITE ZEICHENROUTINE. Es ist figur() — dieselbe Funktion, mit der Kaderliste
  // und Aufstellungs-Board zeichnen, und damit derselbe Bauplan (BAU/VOLLBILD-Rueckfall,
  // s. Kommentar vor BAU: seit 01.09. die einzige Tabelle), aus dem auch zeichneSprite()
  // auf dem Feld schoepft. Ein
  // <img> mit fertigem Pfad geht nicht: die Figuren sind aus bis zu einem Dutzend
  // eingefaerbter Ebenen zusammengesetzt, es gibt gar keine einzelne Datei je Spieler.
  //
  // ZWISCHENSPEICHER, weil renderKader je Bild neu baut (s. Kommentar beim Fokus-Klick
  // unten): ohne ihn liefe ein zwoelffacher Ebenen-Aufbau sechzig Mal je Sekunde. Je Name
  // wird der Canvas EINMAL gebaut; box.textContent="" haengt ihn nur aus dem DOM, das
  // Objekt bleibt in der Map und wird im naechsten Bild wieder eingehaengt. Ein Name kommt
  // je Bild hoechstens einmal vor (beide Kader sind disjunkt), ein Knoten reicht also.
  const KADER_FIGUREN=new Map();
  function kaderFigur(name){
    let c=KADER_FIGUREN.get(name);
    // SPIELER_NACH_NAME statt eines bloss {n:name}-Behelfs (Fund beim Groessen-Einbau,
    // 01.09.): sonst fehlt hier p.groesse und der Sprite in der Kaderleiste bliebe immer
    // bei Faktor 1, waehrend derselbe Spieler auf dem Feld/in der Kaderliste (figurKlein
    // via renderKader/renderList) schon skaliert ist.
    if(!c){ c=figur(SPIELER_NACH_NAME[name]||{n:name}); c.className="kkfigur"; KADER_FIGUREN.set(name,c); }
    return c;
  }

  // ECHTES PORTRAIT NEBEN DEM SPRITE (Chris, 20.09., woertlich: "kannst du bei den
  // portraits nicht daneben wieder den sprite machen in klein? dann sieht man das
  // richtige bild aber auch wie der spieler ingame aussieht"). `portraet()` existiert
  // bereits fuer das Aufstellungs-Board (s. oben, "GESICHT UND FIGUR in der Aufstellung")
  // und loest genau das schon: Kuerzel auf farbigem Grund, das sich per <img>-Preload
  // (kein <img> im DOM, also nie ein kaputtes Bild-Icon) durch das echte Bild ersetzt,
  // sobald `/portraits/<namensslug>.jpg` existiert — sonst bleibt der Kuerzel-Rueckfall
  // stehen. Zweite Zuordnungsfunktion (kennungVon) fuer denselben Zweck waere hier
  // ueberfluessig, deshalb Wiederverwendung statt Neubau.
  //
  // ZWISCHENSPEICHER aus demselben Grund wie KADER_FIGUREN oben: renderKader laeuft im
  // Zeichen-Takt, ein neues Image() je Bild wuerde den Portrait-Request jede Sekunde
  // sechzigmal neu abfeuern. classList.add statt className-Ersatz (anders als bei
  // kaderFigur/figur()): die Kachel-Groesse kommt ueber die zusaetzliche Klasse
  // "kkportraet" (battle-mode.css), die Basisregeln fuer .portraet (Hintergrund, Rahmen,
  // Bildausschnitt) bleiben dabei erhalten.
  const KADER_PORTRAETS=new Map();
  function kaderPortraet(name){
    let c=KADER_PORTRAETS.get(name);
    if(!c){ c=portraet(SPIELER_NACH_NAME[name]||{n:name}); c.classList.add("kkportraet"); KADER_PORTRAETS.set(name,c); }
    return c;
  }

  // Welche Groesse die Kachelleiste einer FELDSPIEL-Disziplin zeigt. Heute der enthuellte
  // Punktestand — im Eishockey also die Tore, und damit eine Leiste, die bei ueber der
  // Haelfte der Spieler das ganze Spiel auf null steht (Konzeptdokument 4.2). Eine
  // Disziplin mit eigenem Ausdauer-Modell bekommt hier ihre Puste-Leiste; bis dahin ist
  // das Ergebnis dieselbe Belegung wie vorher, nur mit richtigem Namen im Tooltip.
  function fsLeisteFuer(u,fsStand){
    const punkte=(fsStand.spieler.get(u.id)||{punkte:0}).punkte;
    // MIT PUSTE-REZEPT zeigt die Leiste die Puste und der Punktestand wandert als Zahl
    // neben den Namen — die Belegung, die Chris verlangt hat. Ohne Puste-Rezept bleibt
    // alles wie bisher, nur mit richtigem Namen im Tooltip.
    if(u.pusteMax>0)return {wert:u.puste,max:u.pusteMax,wort:"Puste",art:"puste",
      leer:u.puste<=0,zusatz:String(punkte)};
    const maxP=Math.max(1,...FSTEAM[0].concat(FSTEAM[1])
      .map(y=>(fsStand.spieler.get(y.id)||{punkte:0}).punkte));
    return {wert:punkte,max:maxP,wort:istHockey()?"Tore":"Punkte",zusatz:String(punkte)};
  }

  // K4 -- "SELTENE FAEHIGKEIT" (Broadcast-Optik-Recherche 27.09., Abschnitt 3/K4, Overwatch-
  // League-Muster "Ult-Ladung"): der Skill aus `u.skills` mit der LAENGSTEN Abklingzeit --
  // das trifft fuer alle drei Kits genau die eine Faehigkeit mit echtem taktischem Gewicht
  // (Archer: Barrage 12s; Matriarch: Blessed Shield/"Segen" 12s; Fighter: Battering Ram
  // 12s), nie den Grundangriff (0,3-0,35s) oder die Ausweichrolle (3-5s). Die "_schwer"-
  // Varianten (slash_schwer/fslash_schwer, s. SCHEMA-Zusammenfuehrung oben) tragen ihre
  // Abklingzeit nur unter `.tor.cd`, nicht unter dem hier gelesenen alten Top-Level-`.cd` --
  // sie fallen deshalb aus dieser Auswahl heraus, was gewollt ist: ein aufgeladener
  // Schlag ist kein "seltenes" Ult, sondern eine Variante des Grundangriffs. Reiner
  // Lesezugriff auf SKILLS (unveraendert), kein rr().
  function kampfSeltenSkillId(u){
    if(!u.skills||!u.skills.length)return null;
    let best=null;
    for(const id of u.skills){
      const sk=SKILLS[id];
      if(!sk||!sk.cd)continue;
      if(!best||sk.cd>SKILLS[best].cd)best=id;
    }
    return best;
  }

  function renderKader(){
    if(schnelldurchDomGedrosselt("kader"))return; // Quick-Sim: Kacheln nicht je Tick neu bauen, s. dort
    // Feldspiel: enthuellte Punktestaende statt der vorab durchgerechneten — siehe
    // fsBisher(). Einmal je Aufruf, nicht je Spieler.
    const fsStand=istFeldspiel(disc)?fsBisher():null;
    // Staffel: laufende Etappen-Raenge einmal je Aufruf (s. staffelEtappenRaenge), nicht
    // je Kachel — fuer jede andere Disziplin eine leere Map, die unten nie gelesen wird.
    const staffelRang=istBahn(disc)?staffelEtappenRaenge():{raenge:new Map(),von:0};
    for(const seite of [0,1]){
      const box=document.getElementById(seite===0?"kaderL":"kaderR");
      if(!box)return;
      box.textContent="";
      // WAS DIE KACHELLEISTE ZEIGT — UND WIE SIE HEISST (Chris, 13.09.: "die health bars
      // sind ja hier quatsch").
      //
      // Bis hierher trug `.kbar` in allen vier Chassis dieselbe Form (gruener Balken im
      // Gewand einer Lebensanzeige) und denselben Tooltip ("N von M Leben") — bei drei von
      // vier Chassis fuer etwas, das mit Leben nichts zu tun hat:
      //   Bahn      1 - pos, also die RESTSTRECKE. Wer fuehrte, hatte die LEERSTE Leiste.
      //   Buehne    Punktestand.
      //   Feldspiel `punkte`, im Eishockey also TORE — und nachgemessen standen 175 von 288
      //             Kachelzeilen das ganze Spiel auf null (docs/design/
      //             hockey-ausdauer-checks-konzept-13-09.md, Abschnitt 4.2).
      //   Kampf     echte Lebenspunkte, als einziges Chassis.
      //
      // `leiste` macht daraus eine benannte Groesse: `wert`/`max` fuellen den Balken,
      // `wort` beschriftet den Tooltip, `zusatz` steht als Zahl neben dem Namen, damit
      // nichts verloren geht, was die Leiste vorher trug (Bahn: Streckenanteil; Feldspiel:
      // der Punktestand). Reine Anzeige — renderKader wird aus dem Zeichen-Takt gerufen und
      // schreibt in keinen Simulationszustand.
      for(const u of (istBahn(disc)?LAEUFER.filter(x=>bahnPodAnzeigeAktiv()?x.seite%2===seite:x.seite===seite)
          // id/fertig/plan mitgegeben: die Kachel ist die zweite Auswahlflaeche fuer die
          // Rennplan-Ansage (s. verdrahteRennplanAnsage) und braucht dafuer dieselbe
          // Identitaet wie die Figur auf der Bahn.
          // PUSTE STATT RESTSTRECKE: `reserve/reserveMax` ist genau der Balken, den die
          // Bahn unter den Fuessen schon zeichnet (s. zeichneSpurt, "der Ersatz fuer den
          // Lebensbalken des Kampfes") — die Kachel zeigt jetzt dieselbe Groesse wie das
          // Feld, statt einer invertierten Fortschrittsanzeige.
          // STAFFEL: RANG STATT STRECKENANTEIL (22.09., s. staffelEtappenRaenge). Der
          // Streckenanteil eines Staffellaeufers ist nur fuer den AKTIVEN eine Aussage —
          // ein Wartender steht bei seinem Startpunkt (z.B. "50 %", ohne einen Meter
          // gelaufen zu sein), ein Fertiger bei seinem Uebergabepunkt. Jetzt: der
          // laufende Rang fuer den Gelaufenen, der Anteil fuer den Aktiven, "wartet"
          // fuer den Rest — dieselbe Zahl wie in der Stand-Spalte der Wertungstabelle.
          // BUGFIX 27.09. (Opus-Review desselben Tages, "tot"-Kachel beim Stolpern): `down`
          // schaltete die Tot-Optik (":33386", `.kk.tot` -- grauer Hintergrund, Name
          // durchgestrichen, s. battle-mode.css) ueber `x.stolper>0` frei -- ein rein
          // VORUEBERGEHENDER Zustand (Huerdensturz/Klettersturz), den JEDE Bahn-Disziplin
          // kennt, waehrend der Laeufer weiter aktiv im Rennen steht. Damit sah jeder kurz
          // Stolpernde aus wie tot/ausgeschieden. `x.raus` (":30328f., exklusiv Takeshi's
          // Castle, s. nervenKosten-Zweig in stepSpurt) ist das tatsaechliche
          // "endgueltig-raus"-Feld -- fuer jede andere Bahn (kein Ausscheiden-Konzept) bleibt
          // `down` jetzt immer false, statt bei jedem Sturz faelschlich zu kippen.
          .map(x=>({n:x.n,down:!!x.raus,hp:1-x.pos,max:1,id:x.id,fertig:x.fertig,plan:x.plan,seite:x.seite,
            leiste:{wert:Math.max(0,x.reserve),max:Math.max(1,x.reserveMax),wort:"Puste",
                    leer:!!x.leer,art:"puste",
                    // CLIMBING: "EXE" STATT "ZONE" (Gegencheck climbing-opus-gegencheck-24-09.md
                    // Abschnitt 3.6: "'Zone' ist Boulder-Vokabular"). Rein kosmetisch -- liest
                    // nur x.pos gegen dieselben WAND_EXE_INDIZES, die bodenWand() zeichnet,
                    // schreibt nichts zurueck. Keine andere Bahn ist betroffen.
                    zusatz:BA().staffel
                      ? (staffelRang.raenge.has(x.id)?"Rang "+staffelRang.raenge.get(x.id)+"/"+staffelRang.von
                         :x.aktiv?Math.round(x.pos*100)+" %":"wartet")
                      : BA().climbing
                        ? (x.fertig!=null?"Top-out"
                           :Math.round(x.pos*100)+" % · Exe "
                             +WAND_EXE_INDIZES.filter(idx=>x.pos>=(BA().hindernisse||[])[idx]).length
                             +"/"+WAND_EXE_INDIZES.length)
                      // BUGFIX 27.09.: Ausgeschieden (`x.raus`) ist NICHT dasselbe wie Ziel
                      // erreicht -- beide haben `x.fertig!=null` (s. nervenKosten-Zweig,
                      // ":30328", setzt beides zusammen), aber nur ein echter Finisher hat
                      // die Ziellinie ueberquert. Ohne diese Unterscheidung meldete die
                      // Kachel eines Ausgeschiedenen "Ziel", als waere er angekommen.
                      : x.raus?"Raus":x.fertig!=null?"Ziel":Math.round(x.pos*100)+" %"},
            // FORTSCHRITTSBALKEN (Chris' Fund 22.09., woertlich am Climbing-Screenshot:
            // "bei den hindernissen bräuchte man einen fortschrittsbalken oder sowas um
            // zu sehen wer wei schnell voran schreitet"). Die Kachel zeigte die Strecke
            // bisher NUR als Zahl (`leiste.zusatz`, "26 %") -- die Puste-Leiste darunter
            // ist eine andere Groesse (Ausdauer, nicht Position) und laesst sich nicht
            // als Fortschritt lesen. `x.pos` ist bereits 0..1 entlang der Strecke/Wand
            // (dieselbe Zahl, die `zusatz` oben in Prozent umrechnet) -- reiner
            // Lesezugriff, keine neue Groesse. Gilt fuer alle fuenf Bahn-Disziplinen
            // gleich (generisch statt nur fuer Climbing), weil renderKader ohnehin nur
            // EINEN Bahn-Zweig fuehrt.
            // BUGFIX 27.09.: derselbe Ziel-vs-Raus-Fund wie bei `zusatz` direkt oben -- ein
            // Ausgeschiedener (`x.raus`) bekam hier `fortschritt:1`, also einen VOLLEN Balken,
            // obwohl er die Strecke nie zu Ende gelaufen ist. Fuer ihn zaehlt wie waehrend des
            // Rennens `x.pos` (0..1, die tatsaechlich erreichte Streckenstelle); nur ein
            // echter Finisher bekommt weiterhin den vollen Balken.
            fortschritt:(x.fertig!=null&&!x.raus)?1:Math.max(0,Math.min(1,x.pos))}))
        // GEWICHTHEBEN: der bisher GEZEIGTE Zweikampf statt des vorab feststehenden `summe`
        // (Broadcast-Audit Runde 2, Punkt 2, s. hebenSichtbareSumme()) -- fuer Zahl, Balken
        // UND Balken-Massstab, sonst verriete schon die Balkenlaenge relativ zum (fertigen)
        // Maximum das Ergebnis. Jede andere Buehne liest unveraendert `summe`.
        :istBuehne(disc)?(()=>{
          // WEG C PARALLEL (Stufe 3): Beitrag zum Silo-kg im Bild (Chris' Entscheidung Task #74),
          // davor die Station(en) — Massstab das bisher GEZEIGTE Maximum (kein Spoiler).
          if(BB().heben&&SANDSACK_PAR_SZENE){
            const sv=new Map(TEILNEHMER.map(y=>[y,sspSichtbar(y)]));
            const kmax=Math.max(1,...TEILNEHMER.map(y=>sv.get(y).beitrag));
            return TEILNEHMER.filter(x=>x.side===seite).map(x=>{ const v=sv.get(x);
              return {n:x.n,down:false,hp:v.beitrag,max:kmax,
                leiste:{wert:v.beitrag,max:kmax,wort:"Beitrag zum Silo-kg",
                  zusatz:"S"+v.stationen.map(s=>s+1).join("→")+" · "+Math.round(v.beitrag)+" kg"}}; });
          }
          const kw=BB().heben?hebenSichtbareSumme:(y=>y.summe);
          const kmax=Math.max(1,...TEILNEHMER.map(kw));
          return TEILNEHMER.filter(x=>x.side===seite).map(x=>({n:x.n,down:false,
            hp:kw(x),max:kmax,
            leiste:{wert:kw(x),max:kmax,wort:BB().heben?"kg Zweikampf bisher":"Punkte",
                    zusatz:Math.round(kw(x)*10)/10+""}}));
        })()
        // HOCKEY-SHOOTOUT (29.11.): Kachel = Spielerwert der Buchung (hsWert), Zeile Tore/Schuesse bzw. Paraden.
        :(istFeldspiel(disc)&&HS&&disc==="hockey")?FSTEAM[seite].map(x=>{ const z=HS.zahl.get(x)||{}, kmax=Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(hsWert));
          return {n:x.n,down:false,id:x.id,hp:Math.max(0,hsWert(x)),max:kmax,
            leiste:{wert:Math.max(0,hsWert(x)),max:kmax,wort:"Impact",zusatz:x.torwart?(z.saves||0)+" P · "+(z.gegentore||0)+" GT":(z.tore||0)+" T · "+(z.schuesse||0)+" S"}}; })
        // BASKETBALL-DREIER-SHOOTOUT (29.11.): Kachel = Spielerwert der Buchung (bdWert), Zeile Punkte/Treffer.
        :(istFeldspiel(disc)&&BD&&disc==="basketball")?FSTEAM[seite].map(x=>{ const z=BD.zahl.get(x)||{}, kmax=Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(bdWert));
          return {n:x.n,down:false,id:x.id,hp:Math.max(0,bdWert(x)),max:kmax,
            leiste:{wert:Math.max(0,bdWert(x)),max:kmax,wort:"Impact",zusatz:(z.punkte||0)+" P · "+(z.treffer||0)+"/"+(z.wuerfe||0)}}; })
        // FOOTBALL-GOAL-LINE-STAND (30.11.): Kachel = Spielerwert der Buchung (gfWert), Zeile Touchdowns, Blocks.
        :(istFeldspiel(disc)&&GF&&disc==="football")?FSTEAM[seite].map(x=>{ const z=GF.zahl.get(x)||{}, kmax=Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(gfWert));
          return {n:x.n,down:false,id:x.id,hp:Math.max(0,gfWert(x)),max:kmax,
            leiste:{wert:Math.max(0,gfWert(x)),max:kmax,wort:"Impact",zusatz:(z.tds||0)+" TD · "+(z.blockSiege||0)+"/"+(z.bloecke||0)+" Bl"}}; })
        :istFeldspiel(disc)?FSTEAM[seite].map(x=>({n:x.n,down:false,id:x.id,
          hp:(fsStand.spieler.get(x.id)||{punkte:0}).punkte,
          max:Math.max(1,...FSTEAM[0].concat(FSTEAM[1]).map(y=>(fsStand.spieler.get(y.id)||{punkte:0}).punkte)),
          leiste:fsLeisteFuer(x,fsStand)}))
        :U.filter(x=>bfPodAktiv()?x.side%2===seite:x.side===seite))){
        const k=el("div","kk"+(u.down?" tot":""));
        if(istKampf(disc)&&bfPodAktiv())k.style.borderLeft="3px solid "+kampfSeitenFarbe(u.side);
        if(istBahn(disc)&&bahnPodAnzeigeAktiv()&&u.seite!=null)k.style.borderLeft="3px solid "+bahnSeitenFarbe(u.seite);
        // Portrait, Sprite, Name — die Lebens-/Punkteleiste bleibt darunter ueber die
        // volle Kachelbreite, damit sie ablesbar bleibt. Portrait links vom Sprite (Chris,
        // 20.09., s. Kommentar bei kaderPortraet oben): beide Bilder gleichzeitig sichtbar.
        // Reine Anzeige: kaderPortraet() liest/schreibt nichts am Simulationszustand,
        // genau wie kaderFigur() daneben.
        const kopf=el("div","kkkopf");
        kopf.appendChild(kaderPortraet(u.n));
        // Ohne eigene PixelLab-Figur (s. ohneEigeneFigur()) waere die Figur daneben nur der
        // gleiche Platzhalter wie bei jedem anderen solchen Spieler -- dann steht das Portraet allein.
        if(!ohneEigeneFigur(u.n))kopf.appendChild(kaderFigur(u.n));
        kopf.appendChild(el("b",null,u.n));
        // Was die Leiste frueher trug, steht jetzt als Zahl neben dem Namen — der
        // Streckenanteil auf der Bahn, der Punktestand im Feldspiel/auf der Buehne. Eine
        // Zahl ist ohnehin lesbarer als ein Balken mit drei Stufen (im Eishockey war der
        // Nenner im Median 3, s. Konzeptdokument 4.2).
        if(u.leiste&&u.leiste.zusatz!=null)kopf.appendChild(el("i","kkzahl",u.leiste.zusatz));
        k.appendChild(kopf);
        const anteil=u.leiste?u.leiste.wert/Math.max(1e-6,u.leiste.max):u.hp/u.max;
        const bar=el("div","kbar"+(u.leiste&&u.leiste.art==="puste"?" puste":""));
        const f=el("s"); f.style.width=Math.max(0,Math.min(100,anteil*100))+"%";
        if(u.leiste&&u.leiste.art==="puste")f.className=u.leiste.leer?"leer":(anteil<0.2?"knapp":"");
        bar.appendChild(f); k.appendChild(bar);
        // FORTSCHRITTSBALKEN, zweite Leiste, nur auf der Bahn (Chris' Fund 22.09., s.
        // Kommentar an der Feldbelegung oben): eigene Zeile statt die Puste-Leiste zu
        // ueberschreiben, damit beide Groessen -- Ausdauer UND Streckenanteil --
        // gleichzeitig sichtbar bleiben. Reine Anzeige: liest nur `u.fortschritt`
        // (oben aus `x.pos` abgeleitet), schreibt nichts zurueck.
        if(u.fortschritt!=null){
          const fbar=el("div","kbar fortschritt");
          const ff=el("s"); ff.style.width=Math.max(0,Math.min(100,u.fortschritt*100))+"%";
          fbar.appendChild(ff);
          fbar.title="Fortschritt: "+Math.round(u.fortschritt*100)+" %";
          k.appendChild(fbar);
        }
        // K4 -- SPECTATOR-KARTEN JE KAEMPFER (Broadcast-Optik-Recherche 27.09., Abschnitt
        // 3/K4; Chris' Voreinstellung zu Frage 2: Umbau der Kaderkacheln statt eigener
        // Randspalten auf der Leinwand, die bei sechs gegen sechs zu eng wuerden).
        // Overwatch-League-Muster: Mana-/Ausdauerbalken (bisher nur 2px unter der Figur auf
        // der Leinwand, kaum lesbar), die "seltene Faehigkeit" mit Abklingring (Ult-Ladung),
        // K/T/B klein, Status (Respawn-Uhr TDM / "Raus" sonst statt des generischen "tot").
        // AUSDRUECKLICH NICHT gezeigt: Beitrag/beitragVon() als Balken oder Rang -- die
        // Spalte "Leist" in der Wertungstabelle bleibt die einzige Stelle, an der der
        // Beitrag gegen die Eignung steht (Leitplanke 0.1 Punkt 1/2, K4-Abschnitt
        // woertlich: "Eine Karte, die 'Beitrag 1340' gross zeigt, wuerde dem rollenblinden
        // Massstab eine Buehne geben"). Reine Anzeige -- liest nur u.mp/u.sp/u.cds/u.st/
        // u.downBis, schreibt nichts zurueck.
        if(istKampf(disc)){
          if(u.mpMax>0){
            const mbar=el("div","kbar ressource mana");
            const mf=el("s"); mf.style.width=Math.max(0,Math.min(100,u.mp/u.mpMax*100))+"%";
            mbar.appendChild(mf); mbar.title="Mana "+Math.round(u.mp)+"/"+Math.round(u.mpMax);
            k.appendChild(mbar);
          }
          if(u.spMax>0){
            const sbar=el("div","kbar ressource ausdauer");
            const sf=el("s"); sf.style.width=Math.max(0,Math.min(100,u.sp/u.spMax*100))+"%";
            sbar.appendChild(sf); sbar.title="Ausdauer "+Math.round(u.sp)+"/"+Math.round(u.spMax);
            k.appendChild(sbar);
          }
          const zeile2=el("div","kkzeile2");
          const seltenId=kampfSeltenSkillId(u);
          if(seltenId){
            const sk=SKILLS[seltenId], rest=u.cds[seltenId]||0;
            const bereitAnteil=Math.max(0,Math.min(1,1-rest/sk.cd));
            const ring=el("div","kfaehig"+(rest<=0?" bereit":""));
            ring.style.setProperty("--anteil",Math.round(bereitAnteil*100)+"%");
            ring.title=(sk.name||seltenId)+(rest>0?" — bereit in "+rest.toFixed(1)+" s":" — bereit");
            zeile2.appendChild(ring);
          }
          const ktb=el("div","kktb");
          ktb.title="Ausschaltungen / Tode / Beihilfe";
          ktb.appendChild(el("span",null,"K "+Math.round(u.st.ko||0)));
          ktb.appendChild(el("span",null,"T "+Math.round(u.st.tode||0)));
          ktb.appendChild(el("span",null,"B "+Math.round(u.st.beihilfe||0)));
          zeile2.appendChild(ktb);
          k.appendChild(zeile2);
          // STATUS: TDM respawnt (die generische ".kk.tot"-Optik allein liest das wie ein
          // endgueltiges Ausscheiden) -- Mini-DM/Battlefield bleiben bei "Raus", denn dort
          // IST eine Ausschaltung endgueltig.
          if(u.down){
            const status=el("div","kkstatus");
            status.textContent=(disc==="tdm"&&u.downBis!=null)
              ? "Respawn "+Math.max(0,Math.round((u.downBis-t)*zeitFaktor()))+" s"
              : "Raus";
            k.appendChild(status);
          }
        }
        // EHRLICHER TOOLTIP: "Leben" nur noch dort, wo es Leben gibt (Kampf). Sonst der
        // Name der Groesse, die der Balken wirklich zeigt.
        k.title=u.n+(u.down?" — ausgeschieden"
          :u.leiste&&u.leiste.art==="puste"
            ? " — "+Math.round(anteil*100)+" % "+u.leiste.wort+(u.leiste.leer?" (eingebrochen)":"")
          :u.leiste
            ? " — "+(Math.round(u.leiste.wert*10)/10)+" "+u.leiste.wort
            : " — "+Math.round(u.hp)+" von "+u.max+" Leben");
        // FOKUS-DOPPELN: die Kaderleiste ist die zweite (und die verlaesslichere)
        // Auswahlflaeche neben dem Klick aufs Feld — die Kacheln stehen still, waehrend
        // die Figuren auf der Leinwand laufen. Nur die GEGNER-Seite ist waehlbar: die
        // eigene Hilfsverteidigung kann per Definition nur einen Gegner doppeln.
        // Der Klick selbst haengt delegiert am Container (s. verdrahteFokusAuswahl) —
        // renderKader baut die Kacheln jeden Frame neu, einzelne Listener waeren sonst
        // sechzig Mal je Sekunde neu zu setzen.
        if(fokusAuswahlMoeglich()&&seite===1&&u.id!=null){
          k.dataset.fokusid=String(u.id);
          k.classList.add("waehlbar");
          // effektiverFokus(0) statt des rohen fsLive.fokusZiel (06.09.-Anschluss): die
          // Kachel muss auch dann markiert sein, wenn niemand geklickt hat, aber die
          // automatische Vorgabe gerade diesen Spieler doppelt (s. berechneFokusAuto).
          const gewaehlt=effektiverFokus(0)===u.id;
          if(gewaehlt)k.classList.add("fokus");
          k.title=u.n+(gewaehlt?(fsLive.fokusManuell?" — wird gedoppelt (klicken hebt den Fokus auf)"
                                 :" — wird automatisch gedoppelt (stärkster Gegenspieler; anklicken übernimmt manuell)")
                               :" — anklicken: Hilfsverteidigung doppelt ihn bevorzugt");
        }
        // RENNPLAN-ANSAGE: dieselbe Rolle wie die Kaderleiste beim Fokus-Doppeln, nur
        // spiegelverkehrt — hier ist die EIGENE Seite waehlbar, denn einem gegnerischen
        // Laeufer sagt man nichts an. Wer im Ziel oder ausgeschieden ist, faellt raus.
        // Eigene Klasse .rennplan-ansage statt .ansage: der Kampf (Zielansage) vergibt
        // .ansage schon fuer seine eigene Markierung, und beide Zustaende teilen sich
        // dieselbe .kk-Basis ueber alle Disziplinen hinweg.
        if(rennplanMoeglich()&&seite===0&&u.id!=null&&u.fertig==null){
          k.dataset.planid=String(u.id);
          k.classList.add("waehlbar");
          const gewaehlt=bahnWahl===u.id;
          if(gewaehlt)k.classList.add("rennplan-ansage");
          const plan=((BA().plaene||{})[u.plan]||{}).label||"—";
          k.title=u.n+" — Rennplan "+plan+(gewaehlt?" (klicken schließt die Ansage)"
                                                   :" · anklicken, um ihn zu wechseln");
        }
        // ZIELANSAGE, dieselbe Rolle fuer die Kampf-Disziplinen: die Kacheln stehen still,
        // waehrend die Figuren laufen. `u` ist hier die Einheit selbst (der Kampf-Zweig
        // oben reicht U durch, nicht eine Kopie), `u.id` also die echte Einheiten-Id.
        // Getrenntes data-Attribut und getrennte Klassen, damit sich die beiden Mechaniken
        // niemals gegenseitig auslesen koennen.
        else if(ansageMoeglich()&&seite===1&&u.id!=null&&!u.down){
          k.dataset.ansageid=String(u.id);
          k.classList.add("waehlbar");
          const gewaehlt=KFOKUS===u.id;
          if(gewaehlt)k.classList.add("ansage");
          else if(KFOKUS_CD>0)k.classList.add("gesperrt");
          k.title=u.n+(gewaehlt?" — angesagt (klicken hebt die Ansage auf)"
                      :KFOKUS_CD>0?" — Ansage gesperrt, noch "+Math.ceil(KFOKUS_CD)+" s"
                      :" — anklicken: die Eigenen nehmen ihn bevorzugt aufs Korn");
        }
        box.appendChild(k);
      }
    }
    const m=document.getElementById("kmitte");
    if(m)m.textContent=istBahn(disc)
      // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, 30.09.): `.join(" : ")` rief
      // bei Takeshi (Burgpunkte, Dezimalwerte) den rohen JS-Zahlenstring mit Punkt auf
      // ("40.1 : 22.7") statt des Komma-Formats, das `bahnTeamstand().fmt` dafuer schon hat.
      ? (bahnPodAnzeigeAktiv()
        // POD: der Vier-Team-Stand nach Platz statt "Heim : Gast".
        ? bahnPodLiveStand().reihe.map(t=>t.platz+". "+t.anzeige).join(" · ")
        : (()=>{const st=bahnTeamstand(); return st.seiten.map(v=>st.fmt?st.fmt(v):v).join(" : ");})())
      : (istBuehne(disc)&&BB().duell)
      // FECHTEN LIEST `gefechtSieg`, NICHT `vorteil>0` (F1, 26.09., s. updateHudBuehne()-
      // Kommentar): derselbe Fix, dieselbe Kopfzeile wie updateHudBuehne(), hier fuer die
      // Kader-Mittelzeile. Speed-Schach/Tennis bleiben bei `vorteil>0`.
      // EIN STAND, EINE FUNKTION (Review-Fund PR #1083, 30.09.): stand hier bisher fest bei
      // den abgeschlossenen Brettsiegen, waehrend #score/der Bug (updateHudBuehne(), Punkt 18)
      // waehrend des laufenden Matches schon die Vorteils-Summe zeigte -- zwei verschiedene
      // Zahlen auf einem Bildschirm ("-63 : 63" im Bug gegen "0 : 0" in der Kaderleiste,
      // Review-Fund). buehneDuellStandText() ist jetzt die einzige Quelle fuer beide Stellen.
      ? buehneDuellStandText()
      // F1-BROADCAST-AUDIT RUNDE 2 (30.09.), PUNKT 3 -- EIN STAND, EINDEUTIG BESCHRIFTET:
      // dieser Zweig (Heben/Gauntlet/Wettessen/generische Auftritt-Buehne) zeigte bisher
      // ausnahmslos die Summe aus `x.summe` -- bei Heben/Breaking eine ANDERE Groesse als
      // der Bug/die Scoreline direkt darueber (#score, updateHudBuehne()): Heben zaehlt dort
      // GEWONNENE DUELLE, Breaking (Gauntlet) VERBLIEBENE Kaempfer, waehrend hier Kilogramm
      // bzw. Folter-/Auftrittspunkte standen -- zwei unbeschriftete "a:b" verschiedener
      // Bedeutung nebeneinander. Wettessen zeigte zusaetzlich noch die ROHE, nicht auf den
      // Minutenendstand geglaettete Summe und lief der Scoreline damit voraus (Befund
      // "Kaderleiste laeuft der Scoreline voraus"). Gewichtheben/Breaking bekommen deshalb ein
      // kurzes Praefix (gleiche Konvention wie "KP 12:8" im Battlefield-Bug, s.
      // aktualisiereBbug()); Wettessen liest `wettessenAnzeigeSumme()` -- dieselbe geglaettete
      // Funktion, die #score/den Bug schon fuettert (updateHudBuehne()) -- statt der rohen
      // Summe, also dieselbe Zahl an beiden Stellen statt eines dritten Labels. Reine
      // Ableitung aus bereits vorhandenem Zustand, kein rr(), kein neuer Simulationswert.
      // WERTUNGSMODUS (28.11.): abweichender Modus -> derselbe Stand wie #score und Banner.
      : (istBuehne(disc)&&!(BB().heben&&SANDSACK_PAR_SZENE)&&wmAnders(buehneDisc))
      ? wmBuehneStand().text
      : istBuehne(disc)
      ? (BB().wettessen
        // UEBERSICHTS-PAKET 03.11. (PR 1): dieselbe Einheit des Tages wie #score (updateHudBuehne()).
        ? (wettessenWuerstchenText(wettessenWuerstchen(TEILNEHMER.filter(x=>x.side===0).reduce((a,x)=>a+wettessenAnzeigeSumme(x),0)))+" : "+
           wettessenWuerstchenText(wettessenWuerstchen(TEILNEHMER.filter(x=>x.side===1).reduce((a,x)=>a+wettessenAnzeigeSumme(x),0))))
        // PUNKT 2 (derselbe Audit): nicht `x.summe` (der fertige Zweikampf, steht ab dem
        // Einlauf fest), sondern der bis zur letzten gezeigten Lampe aufgebaute Wert, s.
        // hebenSichtbareSumme(). Startet bei "KG 0 : 0" und waechst Versuch fuer Versuch.
        // WEG C PARALLEL (Stufe 3): Silo-kg im Bild (sspStand(), Chris' Entscheidung Task #74),
        // Praefix "kg".
        : (BB().heben&&SANDSACK_PAR_SZENE)
        ? (()=>{ const st=ghSchichtStand(done?Infinity:Math.max(0,sspTau(SANDSACK_PAR_SZENE))); return (st.modus==="solo"?"Duelle ":"kg ")+st.text; })()
        : BB().heben
        ? ("KG "+Math.round(TEILNEHMER.filter(x=>x.side===0).reduce((a,x)=>a+hebenSichtbareSumme(x),0))+" : "+
           Math.round(TEILNEHMER.filter(x=>x.side===1).reduce((a,x)=>a+hebenSichtbareSumme(x),0)))
        // S2 (Breaking-Broadcast-Paket, 07.10., Plan Abschnitt 3/4): hier stand bisher das
        // PKT-Praefix vor der Summe der Folterpunkte (`x.summe`) -- eine ANDERE Groesse als die
        // Scoreline direkt darueber (#score zeigt die Verbliebenen, s. updateHudBuehne()). Das
        // Praefix hat die Zahlen beschriftet, aber nicht aufgeloest: zu jedem Zeitpunkt standen
        // zwei "a : b" verschiedener Bedeutung im selben Bild, in 1,1 % der Sendezeit sogar
        // gegenlaeufig (Plan Abschnitt 3.2). `buehneStand()` ist dieselbe Quelle, die
        // renderEndstandBuehne() fuer den Gauntlet-Zweig schon liest -- Kaderleiste kann jetzt
        // nie mehr von der Scoreline abweichen. Die Pkt-Spalte je Kaempfer bleibt unveraendert
        // in der Wertungstabelle und auf jeder Kaderkarte sichtbar; die Teamsumme hat fuer den
        // Sieg ohnehin nie etwas entschieden (s. `spieleBuehneGauntlet()`).
        : BB().gauntlet
        ? buehneStand().text
        : (Math.round(TEILNEHMER.filter(x=>x.side===0).reduce((a,x)=>a+x.summe,0))+" : "+
           Math.round(TEILNEHMER.filter(x=>x.side===1).reduce((a,x)=>a+x.summe,0))))
      : istFeldspiel(disc)
      // Football-Fix (Punkt 1, s. updateHudFeldspiel()-Kommentar): dieselbe Quelle wie die
      // Scoreline -- `fsPunkte` statt des um die Extra-Punkte hinterherhinkenden
      // `fsStand.team` (= fsBisher().team).
      ? (HS&&disc==="hockey"?hsSeiten().map(hsZahl).join(" : "):(BD&&disc==="basketball"?bdSeiten().map(hsZahl).join(" : "):(GF&&disc==="football"?gfSeiten().map(hsZahl).join(" : "):(fsPunkte[0]+" : "+fsPunkte[1]))))
      // S2 (TDM-Broadcast-Paket, 07.10., Plan Abschnitt 3/4): hier stand bisher "Lebende
      // nL:nR" -- dieselbe Reihenfolge wie die "Ueberzahl"-Zeile im Bug, aber eine ANDERE
      // Groesse als die Scoreline direkt darueber (#score zeigt Ausschaltungen). Unter Respawn
      // widersprachen sich beide Zahlen in 6,7 % der Sendezeit in der Richtung (gemessen,
      // Plan Abschnitt 3.2). kampfStandText() ist jetzt dieselbe Quelle wie #score -- genau
      // das Prinzip, das buehneDuellStandText() zwei Zweige weiter oben schon zeigt.
      : kampfStandText();
    // EINE Zeile unter der Kaderleiste, zwei Mechaniken: Fokus-Doppeln im Basketball,
    // Zielansage im Kampf. Sie schliessen sich gegenseitig aus (eine Disziplin ist immer
    // nur das eine), deshalb schreibt hier immer genau eine der beiden Fassungen — und die
    // andere raeumt vorher ihre eigenen Bedienelemente weg. Ohne das bliebe nach einem
    // Wechsel von TDM zu Basketball der Knopf "Ansage aufheben" stehen: renderFokusZeile
    // kennt ihn nicht und wuerde ihn nie ausblenden.
    if(istKampf(disc))renderAnsageZeile();
    else { ansageZeileVerstecken(); renderFokusZeile(); }
    // Die Rennplan-Zeile ist eine EIGENE Zeile (#rennplanzeile), keine dritte Fassung der
    // obigen — sie teilt sich kein DOM-Element mit Fokuszeile/Ansagezeile und braucht daher
    // keine Absprache mit ihnen. renderRennplanZeile() blendet sich selbst aus, wenn die
    // Disziplin keine Bahn ist (s. rennplanMoeglich), ein unbedingter Aufruf ist also sicher.
    renderRennplanZeile();
  }

  // Ohne Spalte "FÜ": Fuehrung ist keine Leistungsgroesse mehr (siehe beitragVon).
  const ESPALTEN=[["K","ko"],["T","tode"],["B","beihilfe"],["CC","cc"],["H","heal"],["S","schild"],
                  ["SCH","dmg"],["ERL","tank"],["FF","ff"]];
  // Welche Spalten sich nach Gegner aufschluesseln lassen.
  // GEMELDET (Chris): „heal fehlt noch komplett dass man sieht wen man geheilt hat" — die
  // Spalte H zeigte nur die Summe, ohne die Adresse. Derselbe Mechanismus wie bei
  // dmg/cc/ko, nur mit dem eigenen Team als Ziel statt der gegnerischen Seite.
  const GEGENFELD={ko:"ko",cc:"cc",dmg:"dmg",tank:"erl",heal:"heil"};
  // HOEHEPUNKTE-RUECKBLICK: Text-Liste aller big-Ereignisse dieses Spiels (HIGHLIGHTS[],
  // gefuellt in feed()), gerendert wie eine kurze, fertige Ticker-Kopie im Endstand-Overlay
  // -- ausdruecklich KEIN Bild-Replay (Abschnitt 4.3 derselben Recherche haelt das fuer
  // unverhaeltnismaessig teuer gegenueber dem Informationsgewinn). Aufgerufen von allen
  // VIER Endstand-Renderern (Kampf/Bahn/Buehne/Feldspiel, s.u.) -- Buehne und Feldspiel
  // hatten diese Box zum Zeitpunkt des K5-Kommentars unten noch nicht, seit den jeweiligen
  // Endstand-Nachtraegen (27.09./30.09.) aber schon.
  //
  // SZENE DES SPIELS FUER BUEHNE/BAHN/FELDSPIEL (Broadcast-Audit Runde 2, Punkt 11,
  // 30.09.): dieselbe Idee wie waehleSzeneDesSpiels() oben, aber OHNE die vier Kampf-
  // eigenen `kind`-Etiketten -- die anderen drei Chassis taggen ihre feed()-Aufrufe nicht
  // danach, und eine eigene, elfte Momentart-Klassifikation je der zwoelf sehr
  // verschiedenen Bahn-/Buehnen-/Feldspiel-Disziplinen waere kein Anzeige-Fund mehr,
  // sondern eine neue Erkennungslogik. Stattdessen liest diese Funktion NUR, was ohnehin
  // in HIGHLIGHTS[] steht: der letzte kuratierte big-Moment VOR der abschliessenden Sieg-/
  // Endstand-Zeile (die jeder Chassis-`finish()`/`renderEndstandBahn()`-Zweig als
  // allerletztes, immer ungedrosseltes `feed(...,true)` anhaengt, s. dort) -- nach der
  // Banner-Dosierung (Broadcast-Audit Prio 1 #7, 30.09., PR #1081) ist das fast immer ein
  // echter Wendepunkt (Brett/Bahn entschieden, Stufenwechsel, Fuehrungswechsel,
  // Zieleinlauf), weil die Dosierung genau solche Ereignisse absichtlich selten und damit
  // bedeutsam macht. Kein neues Tracking, kein rr()-Aufruf -- reiner Leser von HIGHLIGHTS.
  function waehleSzeneDesSpielsGenerisch(){
    for(let i=HIGHLIGHTS.length-1;i>=0;i--){
      const h=HIGHLIGHTS[i];
      // die generische Sieg-/Endstand-Zeile jedes Chassis enthaelt immer "gewinnt " oder
      // "Unentschieden " (s. die feed(0,...)-Aufrufe in finish()/renderEndstandBahn()) --
      // das ist der Banner-Text selbst, keine "Szene", darum ausgeklammert.
      if(/gewinnt |Unentschieden /.test(h.txt))continue;
      return h;
    }
    return null;
  }
  // SZENE DES SPIELS (K5 Stufe 1, Broadcast-Optik-Recherche 27.09., Abschnitt 3): EIN
  // Moment aus den vier gemessenen Momentarten, ausgewaehlt nach waehleSzeneDesSpiels()
  // oben -- Overwatchs "Play of the Game"-Prinzip: "nicht an Sieg oder Gesamtwert
  // gebunden" (Leitplanke 0.1 Punkt 1 und Abschnitt 3/K5 der Recherche woertlich), also
  // auch fuer die Verlierer-Seite moeglich, wenn ihr Ereignis oben in der Prioritaet steht.
  // Fuer Kampf zuerst die vier `kind`-Momentarten, sonst (kein Treffer, oder Bahn/Buehne/
  // Feldspiel, deren Ereignisse nie ein `kind` tragen) die generische Auswahl oben.
  //
  // AKTEUR-FORMULIERUNG (Punkt 11, 30.09.): der reine feed()-Text beschreibt bei den vier
  // Kampf-Momentarten bislang nur das OPFER ("Rhyx'Tal fällt — zurück in 9 s"), nie den
  // TAETER -- die Szene-Box nannte also "Mehrfachausschaltung" ueber einer Zeile, die den
  // GETROFFENEN nennt, nicht den, der getroffen hat (Audit Bild 02). `szene.akteur`
  // (schalteAus() uebergibt jetzt von.n, s. dort) wird deshalb, wenn vorhanden, VOR den
  // eigentlichen Text gestellt -- der Ticker/die Hoehepunkte-Liste selbst bleiben
  // unveraendert, nur diese eine hervorgehobene Zeile liest sich jetzt aus Sicht des
  // Handelnden.
  function renderSzeneDesSpiels(){
    const box=document.getElementById("eszene");
    if(!box)return;
    const szene=waehleSzeneDesSpiels()||waehleSzeneDesSpielsGenerisch();
    if(!szene){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false; box.textContent="";
    box.appendChild(el("h5",null,"Szene des Spiels"));
    const zeile=el("div","ehzeile "+(szene.side===0?"h":"a"));
    // C3 (01.10.): Etikett aus HIGHLIGHT_TITEL statt KAMPF_KIND_LABEL -- dieselben vier
    // Kampf-Momentarten wie bisher, jetzt aber auch fuer Bahn/Buehne/Feldspiel, deren
    // generisch gewaehlte Szene seit C3 ebenfalls ein `kind` traegt.
    const titel=highlightTitel(szene.kind);
    if(titel)zeile.appendChild(el("span","eht ehkick",titel));
    const satz=satzOhneTitel(szene.txt,titel);
    zeile.appendChild(el("span",null,szene.akteur?szene.akteur+" — "+satz:satz));
    box.appendChild(zeile);
  }

  // SIEGER-FAERBUNG AM ESIEGER-KAESTCHEN (Broadcast-Optik-Nachaudit 28.09., Befund 1/4:
  // die Endstand-Sieger-Zeile trug bisher keine Teamfarbe). Reiner Styling-Hook --
  // setzt nur eine CSS-Klasse auf den in jedem Aufrufer (renderEndstand/-Bahn/-Buehne)
  // schon fertig berechneten Sieger (0=Heim/1=Gast/null=kein eindeutiger Sieger),
  // berechnet selbst nichts. .esieger.sieg-h/.sieg-a lassen das Kaestchen in
  // battle-mode.css in Heim-/Gastfarbe aufleuchten; keine Klasse bleibt die alte
  // neutrale --warn-Faerbung (Unentschieden/noch keine Wertung).
  function setzeEsiegerKlasse(sieger){
    letzterAngezeigterSieger=(sieger===0||sieger===1)?sieger:null; // fuer meldeSpielEnde()
    const e=document.getElementById("esieger");
    if(!e)return;
    e.className="esieger"+(sieger===0?" sieg-h":sieger===1?" sieg-a":"");
  }

  // SIEGER-BANNER, EINHEITLICH UEBER ALLE CHASSIS (Broadcast-Audit Runde 2, Punkt 17,
  // 30.09.): vorher formulierte jedes der vier renderEndstand*()-Overlays den Banner-Text
  // selbst und uneinheitlich -- TDM/Battlefield/Mini-DM ganz ohne Stand ("Rhyx'Tal-Clan
  // gewinnt", Audit Bild 02), die Bahn mit zwei redundanten Klammerwerten ("0 : 1 NACH
  // ZEITSUMME (7:02,2 MIN GEGEN 5:21,4 MIN)", Bild 07/Abschnitt 3.1). EIN gemeinsamer
  // Bauplan fuer alle: TEAM + "SIEGER" + der Stand in der disziplineigenen Einheit + GENAU
  // EIN sprechender Zusatz -- reine Textzusammensetzung aus Werten, die jeder Aufrufer
  // ohnehin schon berechnet (sieger/standText/zusatz), keine neue Wertung, kein neuer
  // Vergleich.
  function siegerBannerText(sieger,standText,zusatz){
    const kopf=sieger===null?"UNENTSCHIEDEN":VEREIN[sieger].name.toUpperCase()+" SIEGER";
    return kopf+" — "+standText+(zusatz?" · "+zusatz:"");
  }

  // MVP-KENNZAHL JE WERTUNGSTABELLE (Punkt 28, Audit Runde 2): dieselbe Spaltenliste, die
  // die laufende Wertungstabelle (renderWertungTabelle(), s. dort "top:true") und die
  // Endstand-Boxscores ohnehin schon zeigen -- kein neuer Wert, nur eine Auswahl, WELCHE
  // Spalte "die wichtigste" ist. Bevorzugt eine echte Kompositspalte ("imp"/"zwei"/"pkt",
  // je nachdem was die Tabelle fuehrt -- exakt der Wert, den MOTOREN[disc].wert()/
  // impactVon() fuer die Rangtreue-Messung benutzt), sonst die erste hervorgehobene
  // (top:true) Spalte, sonst die erste ueberhaupt. Reiner Leser von w.spalten/w.zeilen(),
  // kein rr()-Aufruf, keine zweite Formel.
  function mvpSpalteId(w){
    const ids=w.spalten.map(s=>s.id);
    for(const kandidat of ["imp","zwei","pkt"])if(ids.includes(kandidat))return kandidat;
    const top=w.spalten.find(s=>s.top);
    return top?top.id:ids[0];
  }
  function ermittleMvp(w,zeilen){
    if(!zeilen.length)return null;
    const spalte=w.spalten.find(s=>s.id===mvpSpalteId(w));
    if(!spalte)return null;
    let bester=null,besterWert=-Infinity;
    for(const z of zeilen){
      const v=+spalte.wert(z)||0;
      if(v>besterWert){besterWert=v;bester=z;}
    }
    return bester;
  }
  // SPIELER-DES-SPIELS-STERN (Punkt 28): ein Badge vor dem Namen, dieselbe Markierung in
  // allen vier Endstand-Tabellen (s. renderEndstand/-Bahn/-Buehne/-Feldspiel unten).
  function mvpStern(titel){
    const s=el("span","mvpstern","★");
    s.title=titel||"Spieler des Spiels";
    return s;
  }

  // HOEHEPUNKTE KURATIEREN (Broadcast-Audit Runde 2, Punkt 11, 30.09.): HIGHLIGHTS[]
  // waechst chronologisch und ungefiltert -- Eiskunstlauf listet zehnmal Grams Fehler,
  // Wettessen zehnmal "schlingt durch", Gewichtheben Routine-Versuche ("3. Versuch ...
  // gültig"), Climbing/Spurt/Takeshi beginnen mit der bedeutungslosen Zeile "0:00
  // übernimmt die Führung" (Audit-Abschnitt 3.4, Bild 16). Weil die Liste chronologisch
  // ist, fuellen im Eiskunstlauf schon die ersten zwei Paare (Zeitstempel 0:00-0:09) den
  // sichtbaren Teil -- der spaetere, entscheidende Teil bleibt unsichtbar (Overlay hat laut
  // DOM-Sonde 14-205px verborgenen Scroll-Ueberhang, ohne jeden Hinweis darauf).
  //
  // DREI SCHRITTE, ALLE REINE FILTERUNG UEBER VORHANDENE HIGHLIGHTS[]-EINTRAEGE, KEIN
  // NEUER SIM-ZUSTAND:
  // 1) "0:00 uebernimmt die Fuehrung" ist die Startaufstellung, keine echte Fuehrung --
  //    raus, in jedem Chassis. `h.t` ist `anzeigeT` (rennT*zeitFaktor(), ein Float) --
  //    "0:00" ist nur die AUF DIE SEKUNDE GERUNDETE Anzeige (Math.floor beim Rendern), der
  //    gespeicherte Wert liegt praktisch nie exakt bei 0. Re-Review-Fund (30.09., live auf
  //    Spurt/Climbing reproduziert): eine strikte `h.t===0`-Pruefung traf deshalb NIE, die
  //    Zeile blieb ungefiltert stehen. `h.t<1` faengt jeden Wert, der als "0:00" angezeigt
  //    wird, ohne ein spaeteres, echtes Ereignis in der ersten Sekunde zu verlieren --
  //    "uebernimmt die Fuehrung" aus der Startaufstellung ist ohnehin nur bei t=0 moeglich.
  // 2) Wortgleiche Routine-Ereignisse (derselbe Text bis auf Zahlen) hoechstens zweimal
  //    zeigen -- der Rest ist Wiederholung, kein neuer Hoehepunkt. Eine Signatur ohne
  //    Ziffern faengt genau die drei Audit-Beispiele: "Gram — stolpert" x10, "Krolach —
  //    schlingt durch (107 Punkte, Durchgang 4/10)" x4, "3. Versuch ... gültig" wird bei
  //    unterschiedlicher Versuchsnummer NICHT zusammengefasst (die Zahl "3." ist Teil der
  //    Signatur-Ziffern, aber der Rest des Satzes bleibt gleich) -- bewusst grosszuegig:
  //    lieber zwei Belege zu viel als ein echter Wendepunkt zu wenig. BEHALTEN WERDEN DIE
  //    LETZTEN ZWEI Vorkommen je Signatur, nicht die ersten (Re-Review-Fund 30.09., live auf
  //    Wettessen reproduziert: ein chronologisches `n<=2` beim Vorwaertszaehlen behielt die
  //    FRUEHESTEN zwei Durchgaenge und warf die beiden Schlussrunden-Ereignisse weg --
  //    genau umgekehrt zum Ziel "die spaeteren, entscheidenden Momente zeigen"). Deshalb
  //    rueckwaerts durch die chronologische Liste zaehlen und die am Ende getroffene Auswahl
  //    wieder in Original-Reihenfolge filtern.
  // 3) Deckel bei acht Chips (Punkt 11 nennt "6-8"): die SPAETESTEN Ereignisse gewinnen,
  //    nicht die fruehesten -- genau umgekehrt zur alten chronologischen Liste, die von den
  //    ersten Sekunden zugestopft wurde, waehrend der Spielausgang unten haengen blieb. Wo
  //    das immer noch kuerzt, zeigt ein SICHTBARER Hinweis "+N weitere", statt still
  //    abzuschneiden (Auftrag: "statt stillschweigend abzuschneiden") -- der Zaehler dahinter
  //    zaehlt JEDEN wirklich verworfenen Eintrag (Dedup-Schritt 2 UND Deckel-Schritt 3
  //    zusammen), nicht nur den Deckel allein (derselbe Re-Review-Fund: sonst verschwinden
  //    per Dedup verworfene Ereignisse spurlos, ohne dass der Hinweis sie mitzaehlt).
  function kuratiereHighlights(liste){
    let gefiltert=liste.filter(h=>!(h.t<1&&/übernimmt die Führung/.test(h.txt)));
    const zaehlerJeSignatur=new Map();
    const behalten=new Array(gefiltert.length).fill(false);
    for(let i=gefiltert.length-1;i>=0;i--){
      const sig=gefiltert[i].txt.replace(/\d+([.,]\d+)?/g,"#");
      const n=(zaehlerJeSignatur.get(sig)||0)+1;
      zaehlerJeSignatur.set(sig,n);
      if(n<=2)behalten[i]=true;
    }
    const dedupVerworfen=behalten.filter(b=>!b).length;
    gefiltert=gefiltert.filter((h,i)=>behalten[i]);
    const MAX_CHIPS=8;
    const abgeschnitten=gefiltert.length>MAX_CHIPS;
    const sichtbar=abgeschnitten?gefiltert.slice(-MAX_CHIPS):gefiltert;
    return {sichtbar,verborgen:dedupVerworfen+(gefiltert.length-sichtbar.length)};
  }
  function renderHighlights(){
    const box=document.getElementById("ehighlights");
    if(!box)return;
    const {sichtbar,verborgen}=kuratiereHighlights(HIGHLIGHTS);
    if(!sichtbar.length){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false;
    box.textContent="";
    box.appendChild(el("h5",null,"Höhepunkte"));
    const liste=el("div","ehlist");
    for(const h of sichtbar){
      // C3 (01.10.): der Highlight-Titel steht als Kicker VOR dem Zeitstempel ("TOR · 1:42 ·
      // Cassandra trifft ..."), der Satz verliert dabei ein doppeltes Titelwort am Anfang
      // (satzOhneTitel()). Ohne `kind` bleibt der Chip wie bisher.
      const titel=highlightTitel(h.kind);
      const zeile=el("div","ehzeile "+(h.side===0?"h":"a")+(titel?" mitkick":""));
      if(titel)zeile.appendChild(el("span","ehkick",titel));
      zeile.appendChild(el("span","eht",
        Math.floor(h.t/60)+":"+String(Math.floor(h.t%60)).padStart(2,"0")));
      zeile.appendChild(el("span",null,satzOhneTitel(h.txt,titel)));
      liste.appendChild(zeile);
    }
    box.appendChild(liste);
    if(verborgen>0)box.appendChild(el("div","ehmehr","+"+verborgen+" weitere Momente dieses Spiels"));
  }

  // EINE ZEILE DES ENDSTAND-BOXSCORES (18.11. aus renderEndstand herausgeloest, damit die Vierergruppe sie
  // in EINER Tabelle wiederverwenden kann). Reine Anzeige: liest nur u.st.*/impactVon, aendert nichts.
  function endstandZeile(u,imp,mvpUnit){
    // DURCHSTREICH-BUG (Punkt 28): `u.down` ist bei TDM ein TRANSIENTER Respawn-Status
    // (s. TDM_RESPAWN_SEK/reviveUnit oben) -- ein Kaempfer, der im Moment des Abpfiffs
    // gerade am Boden lag, respawnt nie mehr (die Simulation steht), bleibt also fuer
    // immer "down", obwohl er ueber das GANZE Spiel z.B. zehn Ausschaltungen sammelte.
    // Das Endstand-Overlay zeigt die ECHTEN, finalen Boxscore-Werte (imp/u.st.*, s.
    // unten) — die Durchstreichung darf dem nicht widersprechen. Ausserhalb TDM (kein
    // Respawn) bleibt `u.down` dagegen ein ECHTES, permanentes Ausscheiden.
    const tr=el("tr",(disc!=="tdm"&&u.down)?"tot":null);
    const nameZelle=el("td",null,u.n);
    if(mvpUnit&&u===mvpUnit.u)nameZelle.insertBefore(mvpStern("Spieler des Spiels — "+imp+" Impact"),nameZelle.firstChild);
    tr.appendChild(nameZelle);
    for(const [lab,f] of ESPALTEN){
      const v=u.st[f];
      // Eigenbeschuss zaehlt die Arena, aber er ist abgeschaltet — also bleibt die
      // Spalte leer statt bei null zu stehen, als haetten wir etwas gemessen.
      if(f==="ff"&&!FREUNDBESCHUSS){tr.appendChild(el("td","leer","—"));continue;}
      const z=el("td",null,String(Math.round(v||0)));
      const gf=GEGENFELD[f];
      if(gf&&v){
        const liste=Object.entries(u.st.gegen||{}).map(([n,g])=>[n,g[gf]||0])
          .filter(([,x])=>x>0).sort((a,b)=>b[1]-a[1]);
        if(liste.length){
          z.tabIndex=0; z.classList.add("hovbar");
          // Heilung geht an Teamkollegen, nicht gegen den Gegner — "an wen" statt
          // "gegen wen" haelt den Titel bei den eigenen Zahlen sprachlich richtig.
          tipOn(z,lab+" von "+u.n+" — "+(f==="heal"?"an wen":"gegen wen"),
            liste.map(([n,x])=>n+": "+Math.round(x*10)/10).join("\n"));
        }
      }
      tr.appendChild(z);
    }
    // Impact aufgeschluesselt, wie es das Vorbild im Tooltip zeigt.
    const iz=el("td","imp",String(imp));
    iz.tabIndex=0;
    tipOn(iz,"Impact "+imp+" — woraus er besteht",impZerlegung(u).join("\n"));
    tr.appendChild(iz);
    return tr;
  }
  // ENDSTAND DER VIERERGRUPPE (18.11.). Liest bfPodPlatzierung() (Platz, Liga-Punkte, Kontrollpunkte) und die
  // Boxscore-Werte der Kaempfer; aendert an Wertung, Saat und Simulation nichts.
  function endstandPodAus(){
    const rang=document.getElementById("epodrang");
    if(rang)rang.hidden=true;
    const r=document.getElementById("etafelR");
    if(r)r.hidden=false;
  }
  function renderEndstandPod(mvpUnit){
    const pl=bfPodPlatzierung();
    const N=kampfSeitenN();
    let eigen=null;
    try{const k=bfPodAnzeigeKontext();eigen=k&&Number.isInteger(k.eigeneSeite)&&k.eigeneSeite>=0&&k.eigeneSeite<N?k.eigeneSeite:null;}catch(e){eigen=null;}
    const zahl=(x)=>String(Math.round(x*10)/10).replace(".",",");
    // Banner: Platz des gesteuerten Teams statt "SIEGER 0·88·112·0".
    if(eigen!=null)document.getElementById("esieger").textContent="Platz "+pl.platz[eigen]+" von "+N+" · "+kampfTeamName(eigen);
    // Rangfolge 1-4 gross, eigenes Team goldumrandet.
    const eltern=document.getElementById("etafelL").parentNode;
    let rang=document.getElementById("epodrang");
    if(!rang){rang=el("div","epodrang");rang.id="epodrang";eltern.parentNode.insertBefore(rang,eltern);}
    rang.hidden=false;rang.textContent="";
    for(const s of pl.reihenfolge){
      const zeile=el("div","epodzeile"+(s===eigen?" eigen":""));
      zeile.style.setProperty("--tf",s===eigen?"#F2A03D":kampfSeitenFarbe(s));
      zeile.appendChild(el("b","epodplatz",String(pl.platz[s])));
      const name=el("span","epodname",kampfTeamName(s));
      if(s===eigen)name.appendChild(el("em","epoddu","Dein Team"));
      zeile.appendChild(name);
      zeile.appendChild(el("span","epodkp",zahl(pl.punkte[s])+" Kontrollpunkte"));
      zeile.appendChild(el("span","epodliga","+"+zahl(pl.ligaPunkte[s])+" Pkt"));
      rang.appendChild(zeile);
    }
    // EINE Tabelle mit Reitern: Alle (nach Impact) oder je Team.
    const L=document.getElementById("etafelL"),R=document.getElementById("etafelR");
    R.hidden=true;L.textContent="";
    const reiter=el("div","epodtabs");
    const box=el("div");
    const alle=U.map(u=>({u,imp:impactVon(u)})).sort((a,b)=>b.imp-a.imp);
    const zeichne=(seite)=>{
      box.textContent="";
      const t=el("table"),kopf=el("tr");
      kopf.appendChild(el("th",null,"Kämpfer"));
      kopf.appendChild(el("th",null,"Team"));
      for(const [lab] of ESPALTEN)kopf.appendChild(el("th",null,lab));
      kopf.appendChild(el("th",null,"IMP"));
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      for(const {u,imp} of alle){
        if(seite!=null&&u.side!==seite)continue;
        const tr=endstandZeile(u,imp,mvpUnit);
        const tz=el("td",null,kampfTeamName(u.side));
        tz.style.color=u.side===eigen?"#F2A03D":kampfSeitenFarbe(u.side);
        tr.insertBefore(tz,tr.children[1]);
        tb.appendChild(tr);
      }
      t.appendChild(tb);box.textContent="";box.appendChild(t);
      for(const b of reiter.children)b.classList.toggle("an",b.dataset.seite===String(seite==null?"alle":seite));
    };
    const knopf=(text,seite)=>{
      const b=el("button",null,text);b.type="button";b.dataset.seite=String(seite==null?"alle":seite);
      b.addEventListener("click",()=>zeichne(seite));reiter.appendChild(b);
    };
    knopf("Alle "+U.length+" nach Impact",null);
    const ordnung=eigen!=null?[eigen,...pl.reihenfolge.filter(x=>x!==eigen)]:pl.reihenfolge;
    for(const s of ordnung)knopf(kampfTeamName(s),s);
    L.appendChild(reiter);L.appendChild(box);
    zeichne(null);
  }

  function renderEndstand(){
    // BATTLEFIELD-DOMINATION: derselbe Sieger wie in finish()/feed() — sonst zeigte das
    // Overlay nach einem Punktelimit-Sieg weiter den ueberlebenszahl-basierten Sieger, der
    // bei einem Domination-Sieg mit ueberlebenden Kaempfern auf beiden Seiten oft ein
    // ANDERES Team nennt als tatsaechlich gewonnen hat.
    // TDM-HUD-FIX (27.09.): vorher hier ein eigener, dritter Vergleich (`live(0).length` vs
    // `live(1).length`) statt dominationSieger()/dem TDM-Ausschaltungs-Vergleich aus
    // finish() — bei TDM unter Respawn eine reine Momentaufnahme, wer GERADE respawnt, die
    // dem Ticker-Sieger widersprechen konnte. kampfSieger() buendelt jetzt alle drei
    // Faelle (Domination/TDM/klassische Elimination) an einer Stelle.
    const sieger = kampfSieger();
    // SIEGER-BANNER-STAND (Punkt 17): dieselben drei Zweige wie finish() (KP/tdm/klassische
    // Elimination), hier nur zusaetzlich fuer den Banner gelesen -- finish() haengt seine
    // eigene, gleich lautende Sieg-Feed-Zeile ohnehin erst NACH diesem Aufruf an (s. dessen
    // Kommentar "OFF-BY-ONE-FIX"), diese Funktion darf also nicht auf sie warten. Alle drei
    // Werte (KP.punkte, ko-Summen, Ueberlebenspunkte) liest finish() an genau dieser Stelle
    // schon fuer denselben Zweck; keine zweite Zaehlweise, nur zweimal gelesen.
    let standText,zusatz;
    if(KP&&KP.pod){
      standText=kampfStandText();
      zusatz="Kontrollpunkte (4-Team-FFA)";
    } else if(KP){
      standText=Math.round(KP.punkte[0])+" : "+Math.round(KP.punkte[1]);
      zusatz="Kontrollpunkte";
    } else if(disc==="tdm"){
      const scoreL=U.filter(u=>u.side===0).reduce((s,u)=>s+u.st.ko,0);
      const scoreR=U.filter(u=>u.side===1).reduce((s,u)=>s+u.st.ko,0);
      // BEST OF 3 (01.12.): der Banner nennt den Gefechtstand (wie die grosse Zahl und die Buchung), die Ausschaltungen als Zusatz.
      if(tdmReplay&&tdmReplay.serie){ standText=tdmReplay.siege[0]+" : "+tdmReplay.siege[1]; zusatz="Gefechte · "+scoreL+" : "+scoreR+" Ausschaltungen"; }
      else { standText=scoreL+" : "+scoreR; zusatz="Ausschaltungen"; }
    } else {
      const nL=U.filter(u=>u.side===0).length,nR=U.filter(u=>u.side===1).length;
      standText=(nR-live(1).length)+" : "+(nL-live(0).length);
      zusatz="Disziplinpunkte";
    }
    document.getElementById("esieger").textContent=siegerBannerText(sieger,standText,zusatz);
    setzeEsiegerKlasse(sieger);
    // SPIELER DES SPIELS (Punkt 28): EIN MVP ueber BEIDE Seiten, nach demselben Impact-Wert,
    // der die Zeilen gleich darunter je Seite ohnehin schon sortiert -- kein neuer Wert.
    const mvpUnit=U.length?U.map(u=>({u,imp:impactVon(u)})).reduce((a,b)=>b.imp>a.imp?b:a):null;
    // VIERERGRUPPE (18.11., Mockup arena-spieltag-modern-18-11 Screen 4b): Rangfolge 1-4 mit Liga-Punkten und
    // EINE Statistik-Tabelle mit Reitern statt vier Tabellen in Gruppen-Reihenfolge. Reine Anzeige.
    if(bfPodAktiv()){
      renderEndstandPod(mvpUnit);
    } else {
      endstandPodAus();
      // POD (02.11.): links die Teams 0 und 2, rechts 1 und 3 — dieselbe Seite wie auf dem Feld.
      const tafelSeiten=bfPodAktiv()?[[0,2],[1,3]].map(g=>g.filter(s=>s<kampfSeitenN())):[[0],[1]];
      for(const seite of [0,1]){
        const box=document.getElementById(seite===0?"etafelL":"etafelR");
        box.textContent="";
        for(const teamSeite of tafelSeiten[seite]){
        const h5=el("h5",null,bfPodAktiv()?bfPodPlatzierung().platz[teamSeite]+". "+kampfTeamName(teamSeite):VEREIN[teamSeite].name);
        if(bfPodAktiv())h5.style.color=kampfSeitenFarbe(teamSeite);
        box.appendChild(h5);
        const t=el("table"), kopf=el("tr");
        kopf.appendChild(el("th",null,"Kämpfer"));
        for(const [lab] of ESPALTEN)kopf.appendChild(el("th",null,lab));
        kopf.appendChild(el("th",null,"IMP"));
        const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
        const tb=el("tbody");
        const reihen=U.filter(u=>u.side===teamSeite).map(u=>({u,imp:impactVon(u)})).sort((a,b)=>b.imp-a.imp);
        for(const {u,imp} of reihen){
          const tr=endstandZeile(u,imp,mvpUnit);
          tb.appendChild(tr);
        }
        t.appendChild(tb); box.appendChild(t);
        }
      }
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ENDSTAND-OVERLAY FUER DIE BAHN (Chris' Rueckfrage 06.09.). Dasselbe Overlay-Element
  // wie im Kampf (#endstand/#esieger/#etafelL/#etafelR, s. renderEndstand darueber), aber
  // mit bahn-eigenen Spalten: Laeufer, Platz, Zeit, Punkte statt Schaden/Heilung/KO.
  //
  // GENERISCH GEHALTEN, wie von Chris verlangt: Platz und Zeit kommen aus derselben
  // Rangliste (bahnRangliste — sortiert nach u.fertig/u.pos) fuer ALLE FUENF Bahnen, auch
  // Staffel und Takeshi's Castle, deren eigene Wertung (Burgpunkte fuer Takeshi) ein
  // paralleler Auftrag ist und hier noch keine Zeile Code braucht. Die "Punkte"-Spalte
  // liest bahnTeamstand().punkte und zeigt "–", wo es (noch) keine Punkte je Laeufer gibt,
  // statt eine Zahl zu erfinden, die zur jeweiligen Wertung nicht passt. Kommt spaeter eine
  // eigene Wertung dazu, reicht eine Erweiterung von bahnTeamstand() — diese Funktion hier
  // muss dafuer nicht angefasst werden.

  // =================================================================================
  // ALTERNATIV-RECHNER — "Was haette der andere Plan gebracht?" (Klasse A*,
  // docs/design/fable-ideen-bahn-30-09.md Abschnitt 1.3, 01.10.). Opus' Plan-Sonde
  // (Review Anhang A, headless) als ANZEIGE im Endstand: je Heimlaeufer eine Zeile.
  //
  // ISOLATION (Klasse A* verlangt den Nachweis, nicht nur die Behauptung): jeder
  // Zweitlauf geht ausschliesslich ueber bahnLauf() — dieselbe Funktion, die auch
  // window.__arena.bahnLauf() oeffentlich macht und die Opus' eigene Plan-Sonde schon
  // nutzt. bahnLauf() sichert den kompletten Renn-Zustand (M.sichern(): disc, bahnDisc,
  // LAEUFER, rennFertig, rennT, done) UND seit dem Time-Trial-Broadcast-Paket (07.10.,
  // docs/design/time-trial-broadcast-paket-plan-07-10.md) auch den Anzeige-Zustand
  // (bahnAnzeigeSichern()/bahnAnzeigeZurueck()) — vorher leerte jeder Zweitlauf ueber
  // bauSpurt() Flags wie bahnEndeGemeldet/bahnZzGemeldet, die updateHudBahn() im naechsten
  // Frame als "noch nicht gemeldet" las. Baut mit M.bau(saat) EINE NEUE LAEUFER-Liste in
  // einer neuen Variable auf (die alte Liste bleibt als Objekt unberuehrt im Sicherungs-
  // Schnappschuss liegen) und spielt am Ende GENAU DIESEN Schnappschuss mit M.zurueck()
  // zurueck — das echte, bereits beendete Rennen (die Werte, die bahnRangliste()/
  // bahnTeamstand()/die Saison lesen) ist nach jedem Zweitlauf bit-identisch zum Zustand
  // VOR dem Zweitlauf. Das ist keine neue Konstruktion dieser Aenderung, sondern dasselbe
  // Sichern/Bauen/Zuruecksetzen-Muster, das JEDE Sonde dieser Datei fuer JEDE Disziplin
  // schon verwendet (s. MOTOREN[...].sichern/zurueck ueberall in dieser Datei).
  //
  // Die einzige globale Groesse, die ein Zweitlauf NICHT zuruecksetzt, ist der geteilte
  // Zufallsstrom (`seed`/`rr()`, EIN LCG fuer alle vier Chassis, s. dessen Kommentar) —
  // aber das muss er nicht: JEDE Simulation, echt oder Sonde, beginnt mit `bau(saat)`
  // (bauFeldspiel/bauBuehne/bauSpurt/build), und das setzt `seed` unbedingt aus der
  // EIGENEN Saat dieses Aufrufs neu — nie aus dem, was vorher im Strom stand. Ein
  // Zweitlauf hinterlaesst `seed` also in irgendeinem Zustand, aber das naechste `bau()`
  // (die naechste echte Disziplin, egal welche) ueberschreibt ihn so oder so, bevor
  // irgendein `rr()`-Aufruf etwas davon liest. Dasselbe gilt fuer `FORMKARTE`, falls ein
  // Zweitlauf sie beruehrt: der naechste `bau()` zieht sie aus ihrer EIGENEN Saat neu.
  //
  // UND diese Funktionen laufen NUR hier, im Rendern des Endstand-Overlays, aufgerufen
  // von renderAlternativRechner() unten, das wiederum NUR aus renderEndstand()/
  // renderEndstandBuehne()/renderEndstandBahn() aufgerufen wird — denselben drei
  // Funktionen, die auch renderSzeneDesSpiels()/renderHighlights() aufrufen. KEIN
  // headless Mess-/Wertungspfad (disziplinProbe, window.__arena.spiele*, bahnLauf direkt,
  // runArenaFixtures/arena-headless-runner) ruft jemals eine render*()-Funktion auf — die
  // Messung liest ihre Werte aus MOTOREN[...].wert()/bahnRangliste() direkt, nie aus dem
  // DOM. Der Alternativ-Rechner kann die ZAEHLENDE Simulation deshalb strukturell nicht
  // erreichen, nicht nur zufaellig: `node scripts/miss-alle-disziplinen.mjs` und
  // `node scripts/messe-arena-einfluss.mjs` rufen bahnAlternativZeilen() an keiner Stelle
  // ihres Pfades auf (s. PR-Beschreibung fuer den Vorher/Nachher-Beleg).
  //
  // PLAN-LISTEN: Zeichen fuer Zeichen Opus' `PL` aus Anhang A — nur diese vier Bahnen
  // haben ueberhaupt ein `plaene`-Woerterbuch (Climbing nicht, s. BAHN_ART.climbing).
  const BAHN_ALT_PLAENE={
    spurt:["vorn","schatten","kick"], "time-trial":["gleich","negativ","attacke"],
    staffel:["halten","angehen","schluss"], "takeshis-castle":["vorsicht","stetig","wild"]
  };
  // MESSGROESSE JE DISZIPLIN — Zeichen fuer Zeichen `mass()` aus Anhang A: Staffel liest
  // die Etappenzeit (kleiner ist besser), Takeshi die Burgpunkte (groesser ist besser),
  // jede andere Bahn die eigene Laufzeit (kleiner ist besser).
  function bahnAltMass(bd,u){
    if(BAHN_ART[bd].staffel)return u.etappe;
    if(BAHN_ART[bd].takeshi)return u.burg?u.burg.stern+u.burg.bonus:0;
    return u.zeit??99;
  }
  function bahnAltBesser(bd,alt,basis){
    if(alt==null||basis==null)return false;
    return BAHN_ART[bd].takeshi?alt>basis:alt<basis;
  }
  // Liefert fertige, uebersetzte Anzeigezeilen fuer renderAlternativRechner() — oder ein
  // leeres Array, wenn es fuer diese Disziplin/dieses Rennen nichts Ehrliches zu zeigen
  // gibt (kein `plaene`-Woerterbuch, kein einziger echter Heim-Finisher). "Lieber nichts
  // als eine falsche Zahl" (Dokument 1.3) gilt deshalb strukturell, nicht nur als Vorsatz.
  function bahnAlternativZeilen(bd){
    const plaene=BAHN_ALT_PLAENE[bd];
    if(!plaene||!BAHN_ART[bd]||!BAHN_ART[bd].plaene)return [];
    // Sichtbares Vier-Team-Rennen: bahnLauf() rechnet Zweitlaeufe als Duell — fuer einen Pod gaebe
    // das keine ehrliche Zahl (und 24 Laeufer x Saaten x Plaene waeren sekundenlang). Lieber nichts.
    if(bahnPodAnzeigeAktiv())return [];
    const heim=bahnRangliste().reihe.filter(u=>
      u.seite===0&&u.fertig!=null&&!u.raus&&plaene.includes(u.plan));
    if(!heim.length)return [];
    const label=(p)=>(BAHN_ART[bd].plaene[p]||{}).label||p;
    const zeilen=[];
    // ZEITFAHREN: EXAKT (Dokument 1.3 — "waehrend des Rennens faellt kein rr()"). EIN
    // Zweitlauf je Alternativplan, mit DERSELBEN Saat wie das echte Rennen: bit-identisch
    // bis auf den einen angesagten Laeufer, dessen Alternativzeit deshalb exakt ist, kein
    // Mittelwert noetig.
    if(bd==="time-trial"){
      for(const h of heim){
        const teile=[];
        for(const p of plaene){
          if(p===h.plan)continue;
          const r=bahnLauf(bd,bahnAktuelleSaat,[{n:h.n,plan:p,bei:0}]);
          const ru=r.laeufer.find(x=>x.n===h.n);
          if(ru&&ru.zeit!=null)teile.push("mit "+label(p)+" "+bahnZeitText(ru.zeit*zeitFaktor()));
        }
        if(teile.length)
          zeilen.push(h.n+" — "+label(h.plan)+": "+bahnZeitText(bahnZeit(h)*zeitFaktor())
            +" · "+teile.join(" · "));
      }
      return zeilen;
    }
    // SPURT/STAFFEL/TAKESHI: eine einzelne Alternativzahl waere Wuerfelrauschen (Dokument
    // 1.3). Stattdessen eine ueber DREI UNABHAENGIGE Saaten gemittelte Tendenz — jede Saat
    // ein eigenes Paar aus Basislauf (dieselben Laeufer, ECHTE Plaene) und Alternativlauf
    // (derselbe eine Laeufer, anderer Plan), unabhaengig vom Wuerfel dieses einen Rennens.
    // Dieselbe Vergleichsmethode wie Anhang A, nur auf drei statt 24 Saaten verkuerzt, weil
    // dies eine interaktive Anzeige ist, keine Offline-Messung.
    const basis=normalisiereSaat(bahnAktuelleSaat==null?1337:bahnAktuelleSaat)>>>0;
    const SAATEN=[0,1,2].map(i=>(basis+i*7919)>>>0);
    // Spurt: alle Zweitlaeufe im Format des GEZEIGTEN Rennens (s. spurtFormatFest oben).
    spurtFormatFest=(BA()&&BA().spurt)?spurtFormatAktuell:null;
    try{
    for(const h of heim){
      for(const p of plaene){
        if(p===h.plan)continue;
        let gewinne=0,n=0;
        for(const s of SAATEN){
          const b=bahnLauf(bd,s), bu=b.laeufer.find(x=>x.n===h.n);
          if(!bu)continue;
          const a=bahnLauf(bd,s,[{n:h.n,plan:p,bei:0}]), au=a.laeufer.find(x=>x.n===h.n);
          if(!au)continue;
          n++;
          if(bahnAltBesser(bd,bahnAltMass(bd,au),bahnAltMass(bd,bu)))gewinne++;
        }
        if(n>0)zeilen.push(h.n+": mit "+label(p)+" hätte "+gewinne+" von "+n+" Saaten gewonnen");
      }
    }
    } finally { spurtFormatFest=null; }
    return zeilen;
  }
  // GEMEINSAME ANZEIGEFUNKTION FUER ALLE DREI ENDSTAND-OVERLAYS (wie renderHighlights()/
  // renderSzeneDesSpiels() daneben): entscheidet selbst, ob es etwas zu zeigen gibt, und
  // raeumt bei Kampf/Buehne (oder einem Bahn-Rennen ohne Alternativ-Zeilen) auf — ohne
  // dieses Aufraeumen bliebe eine STALE Zeile vom vorigen Bahn-Rennen sichtbar stehen,
  // sobald als naechstes ein Kampf/eine Buehne denselben #endstand erneut oeffnet.
  function renderAlternativRechner(){
    const box=document.getElementById("ealternativ");
    if(!box)return;
    const zeilen=istBahn(disc)?bahnAlternativZeilen(disc):[];
    if(!zeilen.length){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false; box.textContent="";
    box.appendChild(el("h5",null,"Alternativ-Rechner"));
    for(const z of zeilen)box.appendChild(el("div","ehzeile",z));
  }

  // LINESCORE (Broadcast-Paket A, Punkt 4, 06.10.): "Q1 | Q2 | ... | Gesamt" bzw.
  // "1. | 2. | 3. Drittel | Gesamt" je Team, aus `fsPeriodenStand` (s. dessen Deklaration/
  // Fuellung in starteViertelpause()). GLEICHES MUSTER wie renderAlternativRechner() direkt
  // darueber: eine gemeinsame Funktion fuer ALLE VIER Endstand-Overlays, die selbst
  // entscheidet, ob es etwas zu zeigen gibt (hier: nur Feldspiel UND mindestens eine
  // abgeschlossene Periode -- ein Spiel, das in der ersten Periode endet, z.B. durch einen
  // vorzeitigen Abbruch, zeigt dann bewusst keine leere Linescore-Zeile) und sonst aufraeumt,
  // damit kein STALE Stand vom vorigen Feldspiel stehen bleibt, sobald als naechstes ein
  // Kampf/eine Buehne/ein Bahn-Rennen denselben #endstand erneut oeffnet. Reine Anzeige aus
  // bereits vorhandenem Zustand (`fsPeriodenStand`/`fsPunkte`/`VEREIN`) -- kein rr(), keine
  // Rueckschreibung, kein Einfluss auf die Wertung.
  function renderLinescore(){
    const box=document.getElementById("elinescore");
    if(!box)return;
    if(!istFeldspiel(disc)||!fsPeriodenStand.length){ box.hidden=true; box.textContent=""; return; }
    box.hidden=false; box.textContent="";
    const istDrittel=((LIVE()||{}).periodeWort==="Drittel");
    const t=el("table");
    const kopf=el("tr");
    kopf.appendChild(el("th",null,""));
    for(const p of fsPeriodenStand)
      kopf.appendChild(el("th",null,istDrittel?(p.periode+"."):("Q"+p.periode)));
    kopf.appendChild(el("th",null,"Gesamt"));
    const thead=el("thead"); thead.appendChild(kopf); t.appendChild(thead);
    const tb=el("tbody");
    for(const seite of [0,1]){
      const tr=el("tr");
      const nameTd=el("td",null,VEREIN[seite].name);
      nameTd.classList.add("elsname",seite===0?"h":"a");
      tr.appendChild(nameTd);
      for(const p of fsPeriodenStand)tr.appendChild(el("td",null,String(seite===0?p.a:p.b)));
      const gesTd=el("td",null,String(fsPunkte[seite]));
      gesTd.classList.add("elsges");
      tr.appendChild(gesTd);
      tb.appendChild(tr);
    }
    t.appendChild(tb); box.appendChild(t);
  }

  function renderEndstandBahn(){
    endstandPodAus();
    const rang=bahnRangliste(), stand=bahnTeamstand();
    const [pL,pR]=stand.seiten;
    // SIEGER-BANNER (Punkt 17): nur EIN gemeinsamer Bauplan (s. siegerBannerText()), wenn
    // das Rennen schon gewertet ist -- der "noch keine Wertung"-Zwischenstand (praktisch
    // nie im fertigen Endstand, s. `imZiel`-Zweig in bahnTeamstand()) bleibt sein eigener,
    // ausdruecklich NICHT als "SIEGER" formulierter Satz, weil noch niemand feststeht.
    // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, 30.09.): dieselbe Formatierung
    // wie in updateHudBahn() — ohne sie zeigte die Sieger-Zeile bei Takeshi rohe
    // Dezimalwerte mit Punkt.
    const fmtSeite=(v)=>stand.fmt?stand.fmt(v):v;
    // POD (sichtbares Vier-Team-Rennen): Banner mit allen vier Plaetzen (Wertung wie der zaehlende
    // Lauf, bahnPodLiveStand nach `done`), Tabellen links Team 0/2, rechts Team 1/3.
    const podStand=bahnPodAnzeigeAktiv()?bahnPodLiveStand():null;
    if(podStand){
      const vorn=podStand.reihe[0];
      document.getElementById("esieger").textContent=(vorn?vorn.name.toUpperCase()+" SIEGER — ":"")
        +podStand.N+"-Team-Rennen · "+(vorn?vorn.anzeige:"");
      setzeEsiegerKlasse(vorn&&vorn.side<2?vorn.side:null);
    } else if(stand.gewertet){
      const sieger=pL===pR?null:(pL>pR?0:1);
      document.getElementById("esieger").textContent=stand.wertungsModus==="solo"
        ? siegerBannerText(sieger,fmtSeite(pL)+" : "+fmtSeite(pR),WM_TEXT.solo)
        : siegerBannerText(sieger,fmtSeite(pL)+" : "+fmtSeite(pR)+" "+stand.suffix,stand.bannerZusatz);
      setzeEsiegerKlasse(sieger);
    } else {
      document.getElementById("esieger").textContent=
        "Rennen beendet — "+fmtSeite(pL)+" : "+fmtSeite(pR)+" "+stand.suffix+" · noch keine Wertung"
        +(stand.zusatz?" ("+stand.zusatz+")":"");
      setzeEsiegerKlasse(null);
    }
    // ZEILENFOLGE NACH PUNKTEN, wo es Punkte gibt (Prototyp 06.09.): bei "rang" ist das
    // dieselbe Folge wie die Rangliste (Platz 1 hat die meisten Punkte), bei Takeshi
    // stehen die Sterne nicht zwingend in Zielreihenfolge — der Endstand ordnet nach dem,
    // was gewertet wird, wie das Kampf-Overlay nach Impact. `platz` bleibt der Index in
    // der Rangliste (Zielreihenfolge bzw. Etappen-Rang bei der Staffel).
    const platzVon=new Map(rang.reihe.map((u,i)=>[u.id,i+1]));
    const zeilen=stand.punkte?[...rang.reihe].sort((a,b)=>stand.punkte.get(b.id)-stand.punkte.get(a.id)):rang.reihe;
    const fmtP=stand.fmt||((v)=>String(v));
    // SPIELER DES SPIELS (Punkt 28): der erste Eintrag von `zeilen` ist bereits, WAS AUCH
    // IMMER dieses Rennen wertet (Rangpunkte, Burgpunkte, oder mangels Wertung schlicht die
    // Zielreihenfolge) — kein zweiter Vergleich, nur derselbe Kopf der schon sortierten Liste.
    const mvpLaeufer=zeilen.length?zeilen[0]:null;
    const tafelSeiten=podStand?[[0,2],[1,3]].map(l=>l.filter(s=>s<podStand.N)):[[0],[1]];
    for(const boxSeite of [0,1]){
      const box=document.getElementById(boxSeite===0?"etafelL":"etafelR");
      box.textContent="";
      for(const seite of tafelSeiten[boxSeite]){
      const kopfH5=el("h5",null,podStand
        ?podStand.teams[seite].platz+". "+VEREIN[seite].name+" — "+podStand.teams[seite].anzeige
        :VEREIN[seite].name);
      if(podStand)kopfH5.style.color=bahnSeitenFarbe(seite);
      box.appendChild(kopfH5);
      const t=el("table"), kopf=el("tr");
      // WECHSEL-/GESAMT-SPALTE NUR, WO ES SIE GIBT (Staffel, `stand.wechselVon`/`stand.gesamtVon`,
      // s. bahnTeamstand): fuer jede andere Bahn sind die Felder undefined, Kopf- und Datenzeile
      // bleiben dann exakt die alten vier Spalten.
      const kopfLabels=["Läufer",stand.platzKopf||"Platz",stand.zeitKopf||"Zeit"];
      if(stand.wechselVon)kopfLabels.push(stand.wechselKopf||"Wechsel");
      // GESAMTZEIT (Punkt 12, 13.10.): Etappe + Wechsel in einer Spalte, direkt neben den
      // beiden Einzelwerten, aus denen sie sich zusammensetzt.
      if(stand.gesamtVon)kopfLabels.push(stand.gesamtKopf||"Gesamt");
      kopfLabels.push("Punkte");
      for(const lab of kopfLabels)kopf.appendChild(el("th",null,lab));
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      zeilen.forEach((u)=>{
        if(u.seite!==seite)return;
        const tr=el("tr",u.raus?"tot":null);
        const nameZelle=el("td",null,u.n);
        if(mvpLaeufer&&u===mvpLaeufer)nameZelle.insertBefore(mvpStern("Spieler des Spiels"),nameZelle.firstChild);
        tr.appendChild(nameZelle);
        tr.appendChild(el("td",null,String(platzVon.get(u.id))));
        if(stand.zeitVon){
          tr.appendChild(el("td",null,stand.zeitVon(u)));
          if(stand.wechselVon)tr.appendChild(el("td",null,stand.wechselVon(u)));
          if(stand.gesamtVon)tr.appendChild(el("td",null,stand.gesamtVon(u)));
          tr.appendChild(el("td",null,fmtP(stand.punkte.get(u.id))));
          tb.appendChild(tr); return;
        }
        // AUSGESCHIEDENE HABEN KEINE ZEIT. `u.fertig` traegt bei ihnen den Sortierschluessel
        // 90+(1-pos)*10 aus dem nervenKosten-Zweig (s. stepSpurt), also 90..100 — in einem
        // Rennen, das nach ~25 s vorbei ist. Als "93,7 s" gedruckt waere das eine erfundene
        // Zahl, genau das, was die Punkte-Spalte hier bewusst vermeidet. Die Reihenfolge
        // stimmt trotzdem: der Schluessel ordnet sie nach erreichter Strecke hinter die
        // Finisher, nur ANZEIGEN darf man ihn nicht.
        // ANGEZEIGT WIRD DIE ZUSCHAUZEIT, nicht die Simulationssekunde (Chris' Fund
        // 13.09., s. bahnZeitAnzeige): dieselbe Uhr, die waehrend des Rennens oben lief.
        tr.appendChild(el("td",null,u.raus?"ausgeschieden":u.fertig==null?"—":bahnZeitText(bahnZeitAnzeige(u))));
        tr.appendChild(el("td",null,stand.punkte?(stand.punkteVon?stand.punkteVon(u):fmtP(stand.punkte.get(u.id))):"—"));
        tb.appendChild(tr);
      });
      t.appendChild(tb); box.appendChild(t);
      // B4.6 ANWEISUNGSBILANZ (Staffel "Marke und Zug", Fable 4.2): unter der Tabelle jeder
      // Seite, ob sich der Rennplan gelohnt hat. Nur wenn der QA-Schalter Haltungen
      // vergeben hat (`u.haltung`), sonst bleibt der Endstand exakt wie vorher.
      if(BA().staffel && LAEUFER.some(o=>o.seite===seite&&o.haltung)){
        const b=staffelBilanz(seite);
        box.appendChild(el("p","ebilanz","Fliegend gewonnen −"+fmtDauer(b.gewinn)
          +" · Wechsel netto "+(b.netto<0?"−":"+")+fmtDauer(Math.abs(b.netto))
          +" · Angriffe: "+b.getragen+" getragen, "+b.eingebrochen+" eingebrochen"));
      }
      }
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ENDSTAND-OVERLAY FUER DIE BUEHNE (Opus-Review 27.09.: acht der neun Buehnen-
  // Disziplinen — Fechten, Tennis, Showcase, Eiskunstlauf, Wettessen, Gewichtheben,
  // Breaking, I-Spy — endeten bis hierher lautlos: kein Sieger-Callout, kein
  // Endstand-Overlay, der Score-Bug verschwand einfach mit dem letzten Frame. Nur
  // Speed-Schach hatte ein eigenes Sieg-Banner (zeichneSchach(), "SIEG — "+Vereinsname,
  // direkt AUF dem Brett gezeichnet) — das bleibt unveraendert bestehen, s. Kommentar bei
  // updateHudBuehne()s Aufruf hier unten.
  //
  // DASSELBE OVERLAY-ELEMENT wie Kampf/Bahn (#endstand/#esieger/#etafelL/#etafelR, s.
  // renderEndstand()/renderEndstandBahn() oben) -- rein additiv gefuellt, kein neues
  // DOM-Stueck, keine neue CSS-Regel.
  //
  // BUEHNE HAT NEUN VERSCHIEDENE ERGEBNISFORMEN (Zweikampf-Duelle, Bretter, Ueberleben,
  // Punktsumme) -- statt das hier ein neuntes Mal zu erfinden, liest diese Funktion
  // GENAU DAS, WAS DIE ARENA SCHON ANZEIGT: `wertungVon(disc)` ist derselbe Renderer, den
  // renderWertungTabelle() waehrend des GANZEN Spiels fuer die Live-Tabelle benutzt (s.
  // WERTUNG_CHASSIS.buehne/WERTUNG_HEBEN/WERTUNG_DUELL/WERTUNG_AUFTRITT oben) -- er waehlt
  // pro Disziplin schon die richtigen Spalten (Zug/Vort/Stand fuer Fechten/Tennis/I-Spy/
  // Schach, Reiss/Stoss/Zwei fuer Gewichtheben, Dg/Pkt/Wuerstchen/HP/Kampf/... fuer
  // Wettessen/Showcase/Eiskunstlauf/Breaking). Diese Funktion RECHNET NICHTS NEU, sie
  // uebernimmt nur Kopf/Zeilen/Formatierung, die es fuer die Live-Tabelle ohnehin schon
  // gibt -- derselbe Wiederverwendungs-Gedanke wie renderEndstand()s ESPALTEN.
  function buehneStand(){
    // DIESELBEN VIER VERGLEICHE, DIE updateHudBuehne() SCHON FUER #score BENUTZT (Zeilen
    // direkt oberhalb dieser Funktion im selben Block) -- hier nur zusaetzlich fuer den
    // Endstand-Banner gelesen, keine zweite Zaehlweise. Kaeme je eine fuenfte Buehnen-Form
    // dazu, muesste sie an BEIDEN Stellen ergaenzt werden; bis dahin sind es exakt die vier
    // Zweige, die BUEHNE_ART kennt (heben/duell/gauntlet/generisch).
    const art=BB();
    // WERTUNGSMODUS (28.11.): abweichender Modus -> derselbe Stand, den die Buchung liest.
    if(!(art.heben&&SANDSACK_PAR_SZENE)&&wmAnders(buehneDisc))return wmBuehneStand();
    if(art.heben&&SANDSACK_PAR_SZENE){
      // WEG C PARALLEL (Stufe 3): SILO-KG im Bild (Chris' Entscheidung, Task #74 — nicht mehr
      // Arbeitswert). Nach `done` der Sieger der Mechanik (Silo-kg, dann Saecke, dann Los) —
      // auch wenn die gerundeten Zahlen gleich aussehen.
      // DIE SCHICHT (29.11., EIN MASS): Team-Score = Silo-kg, Solo-Duelle = Slot gegen Slot; Gleichstand = Remis (kein Los).
      const st=ghSchichtStand(done?Infinity:Math.max(0,sspTau(SANDSACK_PAR_SZENE))), a=st.a, b=st.b;
      const sieger=a===b?null:(a>b?0:1);
      return {a,b,sieger,text:st.text};
    }
    if(art.heben){
      // Beide Duellanten fertig (hebenDuellEntschieden(), Konzept team-publikum-feiermomente
      // Abschnitt 5) -- nach `done` ohnehin fuer jedes Duell erfuellt, der Endstand bleibt
      // also derselbe; die Live-Anzeige in updateHudBuehne() wartet zusaetzlich auf die Lampe.
      const duelle=(s)=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen&&hebenDuellEntschieden(u,false)).length;
      const a=duelle(0),b=duelle(1); return {a,b,text:a+" : "+b};
    }
    if(art.duell){
      // S-F1 (nur Schach): `duellBretterGewonnen()` summiert echte Brettpunkte (1/½/0) statt
      // nur Siege zu zaehlen, s. dortiger Kommentar. Fuer Tennis/Fechten bit-identisch zu
      // vorher (immer ganzzahlig).
      const bretter=(s)=>duellBretterGewonnen(art,s,u=>u.aktuell+1>=u.runden.length);
      const a=bretter(0),b=bretter(1); return {a,b,text:fmtBrettpunkte(a)+" : "+fmtBrettpunkte(b)};
    }
    if(art.gauntlet){
      const alive=(s)=>gauntletLebendeFrueher(s,false)+TEILNEHMER.filter(u=>u.side===s&&!gauntletRausJetzt(u)).length;
      const a=alive(0),b=alive(1); return {a,b,text:a+" : "+b};
    }
    const summe=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((acc,u)=>acc+u.summe,0);
    const a=summe(0),b=summe(1);
    // WETTESSEN (Uebersichts-Paket 03.11., PR 1): der Sieger-Banner nennt den Stand in der Einheit
    // des Tages (Text), entschieden wird weiter ueber die rohen Punktsummen a/b.
    if(art.wettessen)return {a,b,text:wettessenWuerstchenText(wettessenWuerstchen(a))+" : "+wettessenWuerstchenText(wettessenWuerstchen(b))};
    return {a,b,text:a+" : "+b};
  }
  function buehneSieger(){ const {a,b,sieger}=buehneStand(); if(sieger!==undefined)return sieger; return a===b?null:(a>b?0:1); }
  // EINHEIT DES STANDS (Punkt 17): welches Wort die beiden Zahlen aus buehneStand()
  // meinen -- dieselben vier Zweige, dieselben `art.*`-Flags, die buehneStand() zwei
  // Funktionen oberhalb schon kennt. Reiner Textbaustein fuer den Sieger-Banner.
  function buehneEinheitLabel(art){
    if(art.heben&&SANDSACK_PAR_SZENE)return ghSchichtModus()==="solo"?WM_TEXT.solo:"Silo-kg";
    // WERTUNGSMODUS (28.11.): der Banner nennt den Modus ("3 : 3 · Solo-Duelle", "287 : 271 · kg · Team-Score").
    if(wmAnders(buehneDisc))return wmMarke(buehneDisc,wmBuehneStand().einheit);
    return wmMarke(buehneDisc,buehneEinheitBasis(art));
  }
  // BANNER MIT MODUS (28.11.): "UNENTSCHIEDEN — 3 : 3 · Solo-Duelle" bzw. "… SIEGER — 2432 : 1803 kg · Team-Score". Ohne Modus
  // (Disziplin ausserhalb der Tabelle) wie bisher "Stand · Einheit".
  function wmBuehneBanner(sieger,stand){
    const art=BB(), m=(art.heben&&SANDSACK_PAR_SZENE)?ghSchichtModus():wertungsModusVon(buehneDisc);
    if(!m)return siegerBannerText(sieger,stand.text,buehneEinheitLabel(art));
    if(m==="solo")return siegerBannerText(sieger,stand.text,WM_TEXT.solo);
    const basis=(art.heben&&SANDSACK_PAR_SZENE)?"kg":wmAnders(buehneDisc)?wmBuehneStand().einheit:buehneEinheitBasis(art);
    return siegerBannerText(sieger,stand.text+(basis?" "+basis:""),WM_TEXT.team);
  }
  function buehneEinheitBasis(art){
    if(art.heben)return "Duelle";
    if(art.duell)return art.tennis?"Plätze":art.fechten?"Bahnen":"Bretter";
    if(art.gauntlet)return "Verbliebene";
    if(art.wettessen)return wettessenMenuWahl.n;
    return "Punkte";
  }
  function renderEndstandBuehne(){
    endstandPodAus();
    const sieger=buehneSieger(), stand=buehneStand();
    document.getElementById("esieger").textContent=wmBuehneBanner(sieger,stand);
    setzeEsiegerKlasse(sieger);
    const w=wertungVon(disc);
    const alleZeilen=w.zeilen();
    // SPIELER DES SPIELS (Punkt 28): EIN MVP ueber BEIDE Seiten, ueber dieselbe
    // Kompositspalte, die die Tabelle unten je Zeile ohnehin schon liest (s. ermittleMvp()).
    const mvp=ermittleMvp(w,alleZeilen);
    for(const seite of [0,1]){
      const box=document.getElementById(seite===0?"etafelL":"etafelR");
      box.textContent="";
      box.appendChild(el("h5",null,VEREIN[seite].name));
      const t=el("table"), kopf=el("tr");
      kopf.appendChild(el("th",null,w.namen));
      w.spalten.forEach(s=>{const th=el("th",null,s.kopf); if(s.titel)th.title=s.titel; kopf.appendChild(th);});
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      const zeilen=alleZeilen.filter(z=>z.side===seite).sort(w.sortierung);
      for(const z of zeilen){
        const tr=el("tr",z.raus?"tot":null);
        const nameZelle=el("td",null,z.n);
        if(mvp&&z===mvp)nameZelle.insertBefore(mvpStern("Spieler des Spiels"),nameZelle.firstChild);
        tr.appendChild(nameZelle);
        for(const s of w.spalten){
          const v=s.wert(z);
          const td=el("td",null,v==null?"—":(s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v)):v)));
          if(s.farbe&&v!=null){const f=s.farbe(v); if(f){td.style.color=f; td.style.fontWeight="600";}}
          if(s.titel)td.title=s.titel;
          tr.appendChild(td);
        }
        tb.appendChild(tr);
      }
      t.appendChild(tb); box.appendChild(t);
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // ENDSTAND-OVERLAY FUERS FELDSPIEL (Broadcast-Audit Runde 2, Punkt 4, 30.09.): Hockey,
  // Basketball und Football hoerten bislang bei der Schlusssirene mitten im Bild auf --
  // kein Sieger-Banner, kein Boxscore-Overlay, keine Hoehepunkte (Bilder 08/09 des Audits).
  // Der Code kommentierte das bisher explizit als Absicht ("finish()/renderEndstand() sind
  // Kampf-spezifisch ... deshalb hier keine Weiterleitung", stepFeldspielLive) -- seit
  // Phase 5 gibt es aber genau das generische Overlay, das Buehne und Bahn laengst nutzen
  // (renderEndstandBuehne()/renderEndstandBahn() direkt oberhalb).
  //
  // DASSELBE OVERLAY-ELEMENT wie Kampf/Bahn/Buehne (#endstand/#esieger/#etafelL/#etafelR),
  // rein additiv gefuellt, keine neue DOM-Struktur, keine neue CSS-Regel.
  //
  // BOXSCORE NICHT NEU ERFUNDEN, SONDERN UEBERNOMMEN: `wertungVon(disc)` ist derselbe
  // Renderer, den renderWertungTabelle() waehrend des GANZEN Spiels fuer die laufende
  // Wertungstabelle benutzt (WERTUNG_CHASSIS.feldspiel bzw. die football-/hockey-eigenen
  // wertungTabelle-Ersetzungen, s. dort) -- er waehlt pro Feldspiel-Disziplin schon die
  // richtigen Spalten (Pkt/Reb/Ast/... fuer Basketball, die football-/hockey-eigenen
  // Spalten fuer die anderen beiden). Diese Funktion RECHNET NICHTS NEU, sie uebernimmt nur
  // Kopf/Zeilen/Formatierung -- derselbe Wiederverwendungs-Gedanke wie bei
  // renderEndstandBuehne() zwei Funktionen oberhalb, sogar derselbe Funktionskoerper (nur
  // Sieger/Stand kommen hier aus fsStand() statt buehneStand()).
  //
  // SIEGER/STAND AUS `fsPunkte`, NICHT AUS `fsBisher().team` (Broadcast-Paket A, Punkt 1):
  // `fsBisher().team` ist nur eine Nachzaehlung aus dem Enthuellungs-Log `fsZuege` ueber
  // `logZug()`-Eintraege -- Football haengt aber jeden Extra-Punkt/jede Two-Point-Conversion
  // ausschliesslich in `fsPunkte` hoch (footballDownWeiter(), "fsPunkte[fb.side]+=1 ...")
  // und ruft dafuer NIE `logZug()` auf (TD-6-Punkte werden geloggt, der separate XP-Punkt
  // nicht). `fsBisher().team` blieb dadurch hinter der Scoreline/dem Ticker zurueck, die
  // beide schon vorher auf `fsPunkte` umgestellt wurden (s. Kommentar bei der Scoreline
  // weiter oben) -- Endstand-Banner und Scoreline zeigten zwei verschiedene Zahlen
  // (gemessen: "9 : 18" im Banner gegen "10 : 21" in Scoreline/Ticker), bei knappen Spielen
  // sogar faelschlich "UNENTSCHIEDEN". `fsPunkte` ist die EINZIGE Quelle, die
  // lib/resolve/battle-mode-arena-team-points.ts fuer die Wertung/PPS-Ableitung liest --
  // der Endstand zeigt jetzt also dieselbe Zahl wie die zaehlende Wertung UND wie die
  // Scoreline/der Ticker. Fuer Basketball/Hockey war das ohnehin schon identisch (jeder
  // Treffer aktualisiert beide zusammen), nur Football war betroffen. Reine
  // Lesequelle-Korrektur -- `fsZuege`/`logZug()`/der Boxscore selbst bleiben unangetastet.
  function fsStand(){
    // HOCKEY-SHOOTOUT (29.11.): der Stand im gewaehlten Mass (Team-Score = Tore, Solo-Duelle = gewonnene Duelle), dieselbe
    // Funktion wie die Buchung (hsSeiten -> spieleFeldspiel `seiten`).
    if(HS&&feldspielDisc==="hockey"){ const [a,b]=hsSeiten(); return {a,b,text:hsZahl(a)+" : "+hsZahl(b)}; }
    if(BD&&feldspielDisc==="basketball"){ const [a,b]=bdSeiten(); return {a,b,text:hsZahl(a)+" : "+hsZahl(b)}; } // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(GF&&feldspielDisc==="football"){ const [a,b]=gfSeiten(); return {a,b,text:hsZahl(a)+" : "+hsZahl(b)}; } // FOOTBALL-GOAL-LINE-STAND (30.11.)
    return {a:fsPunkte[0], b:fsPunkte[1], text:fsPunkte[0]+" : "+fsPunkte[1]};
  }
  function fsSieger(){ const {a,b}=fsStand(); return a===b?null:(a>b?0:1); }
  // EINHEIT DES STANDS (Punkt 17): Hockey zaehlt Tore, Basketball/Football Punkte --
  // dieselben Disziplin-Flags, die der Rest der Feldspiel-Logik ohnehin schon liest.
  function fsEinheitLabel(){ return istHockey()?(HS&&HS.wertung==="solo"?"Duelle":"Tore"):(GF&&feldspielDisc==="football"?(GF.wertung==="solo"?"Duelle":"Touchdowns"):(BD&&feldspielDisc==="basketball"&&BD.wertung==="solo"?"Duelle":"Punkte")); }
  function renderEndstandFeldspiel(){
    endstandPodAus();
    const sieger=fsSieger(), stand=fsStand();
    document.getElementById("esieger").textContent=
      // WERTUNGSMODUS (28.11.): Feldspiele sind fest Team-Score -- der Banner nennt es wie Buehne und Bahn ("87 : 79 Punkte · Team-Score").
      (wertungsModusVon(feldspielDisc)?siegerBannerText(sieger,stand.text+" "+fsEinheitLabel(),WM_TEXT[HS&&feldspielDisc==="hockey"?HS.wertung:(BD&&feldspielDisc==="basketball"?BD.wertung:(GF&&feldspielDisc==="football"?GF.wertung:"team"))])
        :siegerBannerText(sieger,stand.text,fsEinheitLabel()));
    setzeEsiegerKlasse(sieger);
    const w=wertungVon(disc);
    const alleZeilen=w.zeilen();
    // SPIELER DES SPIELS (Punkt 28): EIN MVP ueber BEIDE Seiten, ueber dieselbe
    // Kompositspalte, die die Tabelle unten je Zeile ohnehin schon liest (s. ermittleMvp()).
    const mvp=ermittleMvp(w,alleZeilen);
    for(const seite of [0,1]){
      const box=document.getElementById(seite===0?"etafelL":"etafelR");
      box.textContent="";
      box.appendChild(el("h5",null,VEREIN[seite].name));
      const t=el("table"), kopf=el("tr");
      kopf.appendChild(el("th",null,w.namen));
      w.spalten.forEach(s=>{const th=el("th",null,s.kopf); if(s.titel)th.title=s.titel; kopf.appendChild(th);});
      const thead=el("thead");thead.appendChild(kopf);t.appendChild(thead);
      const tb=el("tbody");
      const zeilen=alleZeilen.filter(z=>z.side===seite).sort(w.sortierung);
      for(const z of zeilen){
        const tr=el("tr",z.raus?"tot":null);
        const nameZelle=el("td",null,z.n);
        if(mvp&&z===mvp)nameZelle.insertBefore(mvpStern("Spieler des Spiels"),nameZelle.firstChild);
        tr.appendChild(nameZelle);
        for(const s of w.spalten){
          const v=s.wert(z);
          const td=el("td",null,v==null?"—":(s.fmt?s.fmt(v):(typeof v==="number"?String(Math.round(v)):v)));
          if(s.farbe&&v!=null){const f=s.farbe(v); if(f){td.style.color=f; td.style.fontWeight="600";}}
          if(s.titel)td.title=s.titel;
          tr.appendChild(td);
        }
        tb.appendChild(tr);
      }
      t.appendChild(tb); box.appendChild(t);
    }
    renderSzeneDesSpiels();
    renderHighlights();
    renderAlternativRechner();
    renderLinescore();
    calloutAus();
    document.getElementById("endstand").hidden=false;
  }

  // A3 (docs/pm-briefings/opus-synthese-echtzeit-vs-rundenbasiert-19-09.md Abschnitt 5.3,
  // "die gebuchte Saat durch den Host reichen"): GEBUCHTE SAAT FUER DEN INTERAKTIVEN AUFBAU.
  // `echterKader.seedByDisciplineId` kommt vom Host (FoundationBattleArenaHost.tsx) — EXAKT der
  // Seed-String, den `buildArenaMatchSeed()` + `seedZuZahl()` (lib/battle/arena-seed.ts) fuer
  // das WIRKLICH gebuchte Duell dieser Disziplin an diesem Spieltag berechnen, DIESELBEN
  // Funktionen, die auch `arena-headless-runner.ts` fuer die ZAEHLENDE Simulation aufruft (s.
  // dessen Import von dort). Ohne Treffer (kein `echterKader`, keine `seedByDisciplineId`, oder
  // `disc` ist fuer dieses Team-Paar an diesem Spieltag keine gebuchte Arena-Disziplin — z.B.
  // Standalone/Artefakt, freie Team-Erkundung im Host, oder eine der Nicht-Arena-Disziplinen)
  // bleibt das Verhalten BYTE-IDENTISCH zu vorher: `undefined` faellt in `normalisiereSaat()`
  // weiterhin auf die Ersatzsaat 1337 zurueck.
  //
  // BETRIFFT NUR DIESEN EINEN AUFRUF (die interaktive Wiedergabe unten in `reset()`) — jeder
  // headless Mess-/Wertungspfad (`window.__arena.spiele*`, `disziplinProbe`, `bahnLauf`, ...)
  // uebergibt seine Saat weiterhin explizit als Funktionsargument und liest `echterKader`
  // hierfuer nicht; `scripts/miss-alle-disziplinen.mjs` und `runArenaFixtures()` sind von dieser
  // Aenderung deshalb unberuehrt (nachgemessen, s. PR-Beschreibung).
  // DERSELBE GEDANKE FUER DEN MUTATOR-WURF (MUTATOR ORGANISCH, 29.09.): der Host reicht je
  // Disziplin des Spieltags den ECHTEN Wurf (`echterKader.mutatorenByDisciplineId`, derselbe wie
  // im Spielplan und in der Wertung). Hat er eine Karte geschickt, gilt fuer eine Disziplin ohne
  // Eintrag (an diesem Spieltag nicht gespielt) ausdruecklich KEIN Mutator — kein Ersatzwurf, der
  // Spieler besser aussehen liesse, als sie an diesem Spieltag waeren. Ohne Karte bleibt es beim
  // Grundzustand (Headless-Lauf mit `mutatoren`, Mockup mit eigener Ziehung).
  function mutatorenFuerAktuelleDisziplin(){
    const karte=echterKader&&echterKader.mutatorenByDisciplineId;
    if(!karte||typeof karte!=="object"){mutatorenGrundzustand();return;}
    MUTATOREN=alsMutatorListe(karte[disc])||[];
  }
  function gebuchteSaatFuerAktuelleDisziplin(){
    const karte=echterKader&&echterKader.seedByDisciplineId;
    if(!karte||typeof karte!=="object")return undefined;
    const saat=karte[disc];
    return(typeof saat==="string"||typeof saat==="number")?saat:undefined;
  }

  // "GEZEIGT = GEBUCHT" FUER MINI-DM-FFA (PR 6 des 6-PR-Opus-Plans 21.10., "Buehnen-Anzeige",
  // derselbe Gedanke wie `gebuchteSaatFuerAktuelleDisziplin()` oben, nur fuer das eigene
  // Vierer-Pod-Chassis statt des generischen Zwei-Seiten-`seedByDisciplineId`): Mini-DM ist
  // NICHT in `ARENA_RESOLVED_DISCIPLINE_IDS` (eigener Pod-Resolve-Pfad, s. dortiger Kommentar),
  // `seedByDisciplineId["mini-dm"]` wird vom Host also nie gesetzt -- diese drei Felder sind
  // der eigene Kanal dafuer. `FoundationBattleArenaHost.tsx` setzt `miniDmFfaK`/`miniDmFfaSaat`/
  // `miniDmFfaAufstellung` NUR, wenn `getMiniDmPodForTeam()` fuer das gerade als Heim gewaehlte
  // Team an diesem Spieltag einen ECHTEN Vierer-Pod findet -- exakt dieselbe Funktion, exakt
  // dieselbe Saat (`buildMiniDmFfaPodMatchSeed()`+`seedZuZahl()`), exakt dasselbe `k`
  // (`resolveMiniDmFfaPlayerCountForMatchday()`) und exakt dieselbe `buildArenaAufstellung()`
  // je Pod-Team, die auch `lib/resolve/mini-dm-ffa-matchday.ts` fuer den ZAEHLENDEN Lauf
  // verwendet. Ohne Treffer (kein `echterKader`, kein echter Pod fuer dieses Team-Paar an
  // diesem Spieltag) bleiben alle drei Felder `null` -- `renderMiniDmFfa()` faellt dann auf
  // sein altes Verhalten zurueck (Ersatzsaat 1337 ueber `gebuchteSaatFuerAktuelleDisziplin()`,
  // kein `k`, kein `platzJeTeam`), BYTE-IDENTISCH zu vorher.
  function gebuchteMiniDmFfaKontext(){
    const k=echterKader&&echterKader.miniDmFfaK;
    const saat=echterKader&&echterKader.miniDmFfaSaat;
    const aufstellung=echterKader&&echterKader.miniDmFfaAufstellung;
    return{
      k:Number.isInteger(k)?k:null,
      saat:(typeof saat==="string"||typeof saat==="number")?saat:null,
      aufstellung:Array.isArray(aufstellung)?aufstellung:null,
    };
  }

  // LIVE-REVEAL-TIMER FUER MINI-DM (Bugfix 27.09., Opus-Review "kein Spoiler vor dem
  // Anpfiff"): haelt den setTimeout-Handle der laufenden Rundenoffenbarung in
  // renderMiniDmFfa() weiter unten. Deklariert HIER, vor `reset()` (das ihn beim Verlassen
  // von Mini-DM abbricht) statt erst bei renderMiniDmFfa() selbst — `reset()` laeuft schon
  // beim allerersten Seitenaufbau (s. Aufruf am Ende dieser Datei), lange bevor
  // renderMiniDmFfa() definiert wird; eine `let`-Deklaration dort waere zu diesem Zeitpunkt
  // noch in der Temporal Dead Zone. Reines Timer-Housekeeping fuer die Anzeige — beruehrt
  // weder spieleMiniDmFfaEvent() noch dessen Rueckgabewert.
  let mdffaOffenbarungsTimer=null;
  // PAUSE (30.11., Chris: "die Pausen haben auch nicht funktioniert"): die Rundenshow ist eine setTimeout-Kette, die Leertaste fand
  // keinen Knopf (#mdffaStart ist nach dem Start gesperrt) und die Eckkarten-Buehne zaehlt in Wandzeit. Jetzt haelt `mdffaPauseUmschalten()`
  // die Kette an (Restzeit des laufenden Schritts bleibt erhalten) und friert die Buehnenuhr ein. Reine Anzeige, keine Wertung.
  let mdffaPausiertSeit=0, mdffaPausenSumme=0, mdffaTimerRec=null, mdffaGestartet=false;
  const mdffaWand=()=>(typeof performance!=="undefined"?performance.now():Date.now());
  function mdffaPlane(fn,ms){
    const rec={fn,ms,start:mdffaWand(),rest:ms};
    mdffaTimerRec=rec;
    if(mdffaPausiertSeit)return null;
    return setTimeout(()=>{ if(mdffaTimerRec===rec)mdffaTimerRec=null; fn(); },ms);
  }
  function mdffaPauseAnzeige(){
    const b=document.getElementById("mdffaStart"), w=document.getElementById("minidmffa");
    if(w&&w.classList)w.classList.toggle("mdffa-pausiert",!!mdffaPausiertSeit);
    if(b&&mdffaGestartet&&mdffaNaechsteRunde)b.textContent=mdffaPausiertSeit?"Weiter":"Pause";
  }
  function mdffaPauseUmschalten(){
    if(!mdffaGestartet||!mdffaNaechsteRunde)return false;
    if(!mdffaPausiertSeit){
      mdffaPausiertSeit=mdffaWand();
      const rec=mdffaTimerRec;
      if(rec)rec.rest=Math.max(0,rec.ms-(mdffaPausiertSeit-rec.start));
      if(mdffaOffenbarungsTimer){ clearTimeout(mdffaOffenbarungsTimer); mdffaOffenbarungsTimer=null; }
    }else{
      mdffaPausenSumme+=mdffaWand()-mdffaPausiertSeit; mdffaPausiertSeit=0;
      const rec=mdffaTimerRec;
      if(rec)mdffaOffenbarungsTimer=setTimeout(()=>{ if(mdffaTimerRec===rec)mdffaTimerRec=null; rec.fn(); },rec.rest);
    }
    mdffaPauseAnzeige();
    return true;
  }
  // Schau abgebrochen/neu aufgesetzt/zu Ende gezeigt: kein haengender Halt, keine verwaiste Restzeit.
  function mdffaPauseZuruecksetzen(){
    if(mdffaPausiertSeit){ mdffaPausenSumme+=mdffaWand()-mdffaPausiertSeit; mdffaPausiertSeit=0; }
    mdffaTimerRec=null; mdffaGestartet=false;
    try{ const w=document.getElementById("minidmffa"); if(w&&w.classList)w.classList.remove("mdffa-pausiert"); }catch(e){}
  }
  // RUNDENSHOW-ZUSTAND (Broadcast-Paket C, "Mini-DM-Rundenshow", 06.10.): Start-/Alles-
  // zeigen-/Tempo-Knoepfe sitzen fest im Markup (battle-mode.html) und werden EINMAL beim
  // Laden verdrahtet, lange bevor renderMiniDmFfa() (weiter unten) je gelaufen ist -- genau
  // dasselbe Hoisting-Problem wie bei mdffaOffenbarungsTimer direkt darueber. Die drei
  // Variablen halten deshalb hier oben, WELCHE laufende Schau (falls ueberhaupt eine) die
  // Knoepfe gerade ansteuern sollen; renderMiniDmFfa() ueberschreibt sie bei jedem Aufruf
  // (jeder Disziplinwechsel/Reset) mit frischen Funktionen ueber das dann neu berechnete
  // Ereignis, nie mit einem zweiten Berechnungspfad.
  let mdffaNaechsteRunde=null; // Funktion(rundenIndex) der aktuell sichtbaren Schau, oder null
  let mdffaSpringeZumEnde=null; // Funktion() fuer "Alles zeigen", oder null
  // TEMPO DIESER SENDUNGS-CHOREOGRAFIE (1x/2x) -- ausdruecklich NICHT dasselbe wie `speed`
  // (das Kampftempo der klassischen Zwei-Seiten-Arena, die Mini-DM gar nicht zeigt). Bleibt
  // ueber Disziplinwechsel hinweg stehen (Komfort: wer 2x gewaehlt hat, behaelt es beim
  // naechsten Mini-DM-Besuch), wird aber nie von traegheitsarm()/prefers-reduced-motion
  // ueberschrieben -- diese Pruefung sitzt in renderMiniDmFfa() selbst.
  let mdffaTempo=1;
