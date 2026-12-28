  // ============================== BASKETBALL-PUSTE (22.11.) ==============================
  // Arbeitsliste 21.11., Welle 4: „Basketball: Puste; Maru-Fall ST7 (fast null Beteiligung) pruefen.“ Das Feldspiel-Chassis
  // fuehrt die Puste seit dem Hockey-Bau (FELDSPIEL_ART.hockey.puste: Vorrat aus AUSDAUER, Netto-Modell, Leiste unter den
  // Fuessen); Basketball hatte kein Rezept, sein AUSDAUER-Sub-Skill (stamina 48, spirit 22, torment 18, speed 12) war
  // „mechanisch tot“ (battle-mode.rezepte.js). Hier bekommt er seinen Kanal:
  //   * Vorrat = basis + AUSDAUER x jeAusdauer; Verbrauch je gelaufenem Pixel (`jePx`) UND je Sekunde mit dem Ball (`ballJeSek`:
  //     wer viel den Ball fuehrt, wird muede -- der Stern zuerst); Regeneration `regen` je Sekunde, `pause` = Anteil des
  //     Vorrats, der zwischen den Vierteln zurueckkommt.
  //   * Wirkung: Tempo (`tempoMin`), Rebound-Gerangel (`zweikampfMin`), die Pass-Lotterie (`passMin`: ein erschoepfter
  //     Spieler wird seltener angespielt -- die Ballverteilung flacht ab, der Stern klebt nicht am Ball) und die
  //     Wurfquote (`wurfMin`, nur Faktor auf die Trefferchance, kein Wurf mehr oder weniger).
  //   * Alles ist `pusteMax>0`-gegatet: ohne Rezept (alte Regel) bleibt jede Zeile rechnerisch nicht vorhanden.
  // Rueckweg: OLY_BASKETBALL_PUSTE=alt (Stempel, lib/resolve/basketball-puste.ts), Messhebel `basketballPuste("alt"|obj|null)`.
  // Zahlen KALIBRIERT (docs/design/basketball-puste-22-11.md Abschnitt 3): in Basketball laeuft jeder Spieler fast dauernd (rund 78000 px
  // je Spiel, Stern wie Rollenspieler), `jePx` allein unterscheidet also kaum -- die Streuung kommt aus dem Vorrat (AUSDAUER) und aus der
  // Ballfuehrung. Ziel: tiefster Stand im Mittel um die Haelfte, Stern 45-55 %, ein Fuenftel der Spieler unter 30 %.
  const BB_PUSTE_KONSTANTE={an:true, basis:20, jeAusdauer:1.42, regen:0.34, jePx:0.0028, ballJeSek:1.0, pause:0.28,
    strafbankRegen:1, tempoMin:0.90, wuchtMin:1, zweikampfMin:0.82, passMin:0.70, passBoden:0.5, wurfMin:0.94,
    checkGeben:0, checkNehmen:0, kontrastSkala:40, kontrastGewicht:0.5};
  let BB_PUSTE={...BB_PUSTE_KONSTANTE};
  let BB_PUSTE_EXPLIZIT=false;
  const BB_PUSTE_MUEDE=new WeakSet();
  function bbPusteAn(){
    if(BB_PUSTE_EXPLIZIT)return BB_PUSTE.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketball;
    return f==="alt"?false:BB_PUSTE.an;
  }

  // ===================================================================================
  // BASKETBALL-REGEL "DEFENSE" (28.11., Konzept docs/design/basketball-konzept-28-11.md, Bau und Messung
  // docs/design/basketball-bau-28-11.md). Chris am 27.11.: „defense passiert quasi nix bzw wird nicht getrackt?",
  // „Lune ist n star mit >80 aber ist auch help defense ... defensiv ne menace ... offensiv nicht jeden 3er von
  // sonstwo", „ausdauer soll sich noch bisschen mehr auswirken ... fast break ... anfälliger für TOs".
  //
  // EIN STEMPEL FUER DAS GANZE PAKET (Stufen 1 bis 3 des Konzepts), alles hinter `bbR` (gesetzt je Spiel in
  // bauFeldspiel, null = heutige Regel "puste" Zeichen fuer Zeichen):
  //   B2 xStop      der Decker bekommt bei JEDEM gestoerten Wurf gutgeschrieben, um wie viel er die Trefferchance
  //                 gesenkt hat (Chance-Abzug x Punkte), egal ob der Wurf faellt -- viele leise Gutschriften wie die
  //                 halbe Erwartungs-Buchung der Koerbe. Dazu Offensivfoul gezogen und abgefaelschter Pass.
  //   B3 Rollen     FELDSPIEL_ROLLEN[disziplin][slot]: Fokus, Verhalten, Wurfprofil. Help Defense ist freier
  //                 Verteidiger mit einem eigenen Antizipations-Rezept (gleiche Attribute, kein neues Matrixgewicht),
  //                 Rim Pressure schuetzt den Ring, Perimeter stoert Dreier; Dreier ausserhalb der Rolle nur offen und
  //                 mit Abschlag.
  //   B4 Ballverl.  Steal am Mann staerker, Schrittfehler/Ball im Aus unter Druck, Offensivfoul (Help Defense).
  //   B5 Puste      "ausser Puste" unter 30 %: Ballsicherheit, Deckung und Rueckweg leiden, Konter gegen muede Teams.
  // Rueckweg: Stempel `seasonState.basketballRegel` (lib/resolve/basketball-regel.ts), Schalter OLY_BASKETBALL_REGEL=puste;
  // der Motor liest das Format aus dem Kader-Umschlag (`formatByDisciplineId.basketball`: "alt" = alte Puste-Regel,
  // "neu" = Puste-Regel vom 22.11. ohne Defense, "defense" oder fehlend = diese Regel). Messhebel `basketballRegel()`.
  // ===================================================================================
  const BB_REGEL_KONSTANTE={an:true,
    // B2 -- leise Abwehr-Werte. `xStop` ist das Gewicht der erwarteten verhinderten Punkte im Spielerwert.
    xStop:1.2, xStopRel:0, abgefaelscht:0.04, abfRadius:0.55, offFoulWert:1.5, xAnteil:0.5,
    // B3 -- Rollen. Antizipation (Help Defense): Awareness 40, Spirit 30, Intelligenz 20, Speed 10.
    antiz:{awareness:40,spirit:30,intelligence:20,speed:10},
    hilfeRadiusMul:1.55, hilfeLoesenMul:1.7, hilfeFenster:1.3, hilfeCd:0.9, hilfeK:0.011, hilfeMin:0.10, hilfeMax:0.78,
    hilfeAbwehrMix:0.5, helferK:0.008, hilfePasslinie:1.4, hilfeSteal:true, hilfeRing:true, rollen:true, kontestAntiz:0.3, antizVersatz:12.3,
    ringRadius:46, ringMalus:0.10, ringBlockPlus:0.10,
    perimeterFern:1.15, perimeterSteal:1.15, clutchKontest:0.92,
    dreierOffenPx:44, dreierAbschlag:0.07,
    // B6 -- Wurfquoten (Mittelweg NBA/FIBA), Aufschlag auf die Grundlage der Wurfart.
    lage:{dunk:0, nah:0, mit:0.05, fern:0.02},
    // B4 -- Ballverluste.
    stealSkala:0.30, schrittBasis:0.0055, schrittAufbauK:0.018, schrittDruckPx:40,
    offFoulBasis:0.16, offFoulK:0.006, offFoulRadius:36,
    // B5 -- Puste.
    pusteBasis:34, pusteJeAusdauer:1.1, schwelle:0.30, toMul:1.5, kontestMul:0.80, rueckwegMul:0.85,
    konterJeSek:0.12, druckJeSek:0.15, parkRegenMul:1.7, konterDauer:4.5, konterAusbruchPlus:0.10,
    fastbreakTempo:8
  };
  let BB_REGEL={...BB_REGEL_KONSTANTE,antiz:{...BB_REGEL_KONSTANTE.antiz},lage:{...BB_REGEL_KONSTANTE.lage}};
  let BB_REGEL_EXPLIZIT=false;
  // Die Regel DIESES Spiels (null = heutige Regel). Gesetzt in bauFeldspiel, bevor die Spieler gebaut werden.
  let bbR=null;
  function bbRegelAn(){
    if(!bbPusteAn())return false;  // ohne Puste-Regel (Rueckweg "alt") gibt es auch keine Defense-Regel
    if(BB_REGEL_EXPLIZIT)return BB_REGEL.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketball;
    return (f==="alt"||f==="neu"||f==="puste")?false:BB_REGEL.an;
  }
  // GEMEINSAME ROLLENTABELLE DER FELDSPIELE (docs/design/rollen-wirkung-hockey-28-11.md Abschnitt 4). Gelesen wird
  // heute nur der Basketball-Teil; Hockey steht als Daten daneben (Fokus je Slot), damit der Hockey-Bau dieselbe
  // Tabelle fuellt statt eine zweite zu bauen. `dreier`: "frei" (Schuetze) | "offen" (nur offen oder gegen die Uhr);
  // `abschlag`: Dreier ausserhalb des Rollenprofils mit Quotenabschlag.
  const FELDSPIEL_ROLLEN={
    basketball:{
      floorgeneral:{fokus:"aufbau",   dreier:"frei",  primaer:"AUFBAU",       neben:"TECHNIK"},
      rimpressure: {fokus:"abwehr",   dreier:"offen", abschlag:true, ring:true, primaer:"ABWEHR+ZWEITCHANCE", neben:"SCHUSS_NAH"},
      perimeter:   {fokus:"abschluss",dreier:"frei",  eng:true,  primaer:"ABWEHR", neben:"LAUFTEMPO"},
      helpdefense: {fokus:"abwehr",   dreier:"offen", abschlag:true, hilfe:true, primaer:"ANTIZIPATION", neben:"ABWEHR"},
      clutchshot:  {fokus:"abschluss",dreier:"frei",  sparen:true, primaer:"SCHUSS_FERN", neben:"ABSCHLUSS"},
      fastbreak:   {fokus:"abschluss",dreier:"offen", konter:true, primaer:"LAUFTEMPO", neben:"AUFBAU"}
    },
    // HOCKEY-ROLLEN (28.11., docs/design/hockey-rollen-bau-28-11.md): gelesen ueber hkRolle() nur mit der Regel "rollen".
    // `marke`: Rollen-Zeichen an der Figur und im Boxscore (O = Scorer, P = Playmaker, D = Defensive, T = Torwart).
    // Der Slot "transition" heisst im Motor so (SLOTS_JE_DISC.hockey), nicht "transitionrunner".
    hockey:{
      slotfinisher:{fokus:"abschluss",marke:"O",primaer:"ABSCHLUSS+SCHUSS_NAH",neben:"SCHUSS_FERN"},
      powerforward:{fokus:"abschluss",marke:"O",primaer:"SCHUSS_NAH+ZWEITCHANCE",neben:"ABSCHLUSS"},
      playmaker:{fokus:"aufbau",marke:"P",primaer:"AUFBAU",neben:"TECHNIK"},
      transition:{fokus:"aufbau",marke:"P",primaer:"LAUFTEMPO+AUFBAU",neben:"AUSDAUER"},
      defensivewall:{fokus:"abwehr",marke:"D",primaer:"KOERPER",neben:"ABWEHR"},
      goaltender:{fokus:"tor",marke:"T",primaer:"PARADE",neben:"EIGNUNG"}
    }
  };
  const bbRolle=(u)=>(bbR&&bbR.rollen!==false&&u&&u.slotId&&FELDSPIEL_ROLLEN.basketball[u.slotId])||null;
  // ZAEHLER OHNE SPIELERFELD (Fingerabdruck: ein neues Feld am Spielerobjekt landet im Protokoll). Je Spieler die
  // Defense-Summen, je Ereignis (Objekt in fsZuege) die Zusatzangaben fuer den Boxscore -- die Anzeige liest die
  // Ereignisse bis fsZeiger (gezeigt = gebucht, auch beim Vor- und Zurueckspulen).
  let BB_DEF=new WeakMap(), BB_EVT=new WeakMap(), BB_TEAM=null;
  const bbDef=(u)=>{ let d=BB_DEF.get(u); if(!d){ d={xstop:0,offFoulGez:0,abgefaelscht:0,antiz:0,xsteal:0,xblock:0,xto:0}; BB_DEF.set(u,d); } return d; };
  const bbMuede=(u)=>!!(bbR&&u&&u.pusteMax>0&&u.puste/u.pusteMax<bbR.schwelle);
  // Wirksame Abwehr einer Rolle: die Help Defense liest im Hilfe-Einsatz ihre Antizipation (Primaerweg) neben ABWEHR.
  const bbAbwehrHilfe=(v)=>{ const r=bbRolle(v); if(!r||!r.hilfe)return v.ABWEHR; const a=bbDef(v).antiz||v.ABWEHR;
    return (1-bbR.hilfeAbwehrMix)*v.ABWEHR+bbR.hilfeAbwehrMix*a; };
  // Der Stoer-Kontext des naechsten Wurfs (entscheideBallaktion -> wirf -> Flug). Einmal gelesen, dann geleert.
  let bbWurfKtx=null;
  // Wurfquote nach Wurfart (B6) und Abschlag fuer den Dreier ausserhalb des Rollenprofils (B3). Ohne Regel 0.
  function bbLageZusatz(u,tier){
    if(!bbR||!tier)return 0;
    let z=bbR.lage[tier]||0;
    const r=bbRolle(u);
    if(r&&r.abschlag&&tier==="fern")z-=bbR.dreierAbschlag;
    return z;
  }
  // Ein Ballverlust, nach dem der Gegner per Einwurf angreift (kein Konter): Schrittfehler/Ball im Aus.
  function bbEigenerFehler(u,decker){
    u.verluste++;
    u.hatBall=false; fsLive.ball.traeger=null; u.frischerPassVon=null;
    const art=(decker&&dist(u,decker)<BEDRAENGT_RADIUS)?"schritt":"aus";
    const evt=logZug(u.side,"turnover",{spieler:u});
    BB_EVT.set(evt,{toArt:art});
    feed(u.side,u.n+(art==="schritt"?" macht unter Druck einen Schrittfehler — Ballverlust.":" tritt ins Aus — Ballverlust.")
      +(bbMuede(u)?" (außer Puste)":""));
    if(!stumm)schwebe({x:0,y:0,txt:art==="schritt"?"SCHRITTE!":"AUS!",life:1.0,crit:true,_spieler:u.id});
    naechsterAngriff(1-u.side);
  }
  // OFFENSIVFOUL (B4, Markenzeichen der Help Defense): ein Helfer steht am Zug zum Korb vor dem Ballfuehrer
  // (naeher am Korb, innerhalb `offFoulRadius`). Chance aus Antizipation gegen TECHNIK des Angreifers.
  function bbOffensivfoul(u,decker){
    const korb={x:korbXVon(u.side),y:H/2}, dU=dist(u,korb);
    let helfer=null;
    for(const v of FSTEAM[1-u.side]){
      const r=bbRolle(v);
      if(!r||!r.hilfe||v===decker)continue;
      if(dist(u,v)<bbR.offFoulRadius&&dist(v,korb)<dU&&(!helfer||bbDef(v).antiz>bbDef(helfer).antiz))helfer=v;
    }
    if(!helfer)return false;
    const p=Math.max(0.03,Math.min(0.40,bbR.offFoulBasis+((bbDef(helfer).antiz||helfer.ABWEHR)-u.TECHNIK)*bbR.offFoulK))
      *(bbMuede(u)?bbR.toMul:1);
    bbDef(u).xto+=p;  // Erwartungs-Buchung (B2), kein rr()
    if(rr()>=p)return false;
    u.verluste++; u.fouls++; bbDef(helfer).offFoulGez++;
    u.hatBall=false; fsLive.ball.traeger=null; u.frischerPassVon=null;
    helfer.lunge=0.4;
    const evt=logZug(helfer.side,"turnover",{spieler:u});
    BB_EVT.set(evt,{toArt:"offensivfoul",gezogen:helfer});
    feed(helfer.side,helfer.n+" steht und zieht das Offensivfoul von "+u.n+"!",true,undefined,"offensivfoul");
    if(!stumm)schwebe({x:0,y:0,txt:"OFFENSIVFOUL!",life:1.3,crit:true,_def:true,_spieler:helfer.id});
    schiriPfeift(u,helfer);
    naechsterAngriff(helfer.side);
    return true;
  }
  // Der Chance-Abzug eines Wurfs durch die Stoerer (ohne Stoerung minus mit), optional NETTO gegen einen Liga-Mittel-
  // Verteidiger am selben Abstand (`xStopRel` = Anteil, der abgezogen wird): dann zaehlt vor allem, WIE GUT einer stoert,
  // und weniger, wie oft sein Mann wirft. Rein rechnerisch, kein rr().
  function bbAbzugNetto(k,lage,skillTeil,tier){
    const ohne=steilerMake(lage+k.make,skillTeil,tier), mit=steilerMake(lage,skillTeil,tier);
    const abzug=Math.max(0,ohne-mit);
    const lam=bbR.xStopRel||0;
    if(!(lam>0))return abzug;
    const mittel=Math.max(0,ohne-steilerMake(lage+k.make-k.makeMittel,skillTeil,tier));
    return abzug-lam*mittel;
  }
  // Ein Wurf ist aufgeloest (Treffer, Fehlwurf, Block): Stoerung fuer den Boxscore am Ereignis festhalten und, mit der
  // Regel, die xStop-Gutschrift verbuchen (Chance-Abzug x Punkte, nach Stoer-Anteil verteilt).
  function bbWurfBuchen(flug,evt,treffer){
    if(feldspielDisc!=="basketball"||!evt||!flug)return;
    const info={fern:!!flug.fern,tier:flug.tier||null,offen:!(flug.deckerAbstandBeiWurf!=null&&flug.deckerAbstandBeiWurf<BEDRAENGT_RADIUS)&&!flug.gedoppeltBeiWurf,treffer:!!treffer,primaer:flug.blockKandidat||null,xs:null,
      konterMuede:!!flug.bbKonterMuede};
    const x=flug.bbX;
    if(bbR&&x&&x.make>0&&x.abzug!==0){
      info.xs=[];
      let bester=null, besterW=0;
      for(const [wer,teil] of [[x.decker,x.teilDecker],[x.helfer,x.teilHelfer],[x.ring,x.teilRing]]){
        if(!wer||!(teil>0))continue;
        const w=x.abzug*flug.punkte*teil/x.make;
        bbDef(wer).xstop+=w; info.xs.push([wer,w]);
        if(teil>besterW){ bester=wer; besterW=teil; }
      }
      if(bester)info.primaer=bester;  // Regel "defense": der Hauptstoerer (groesster Anteil) bekommt Stop und Gegner-FG%
    }
    BB_EVT.set(evt,info);
  }
  // DIE DEFENSE-ZAHLEN DES BOXSCORES, aus den Ereignissen bis fsZeiger (spoilerfrei, gezeigt = gebucht).
  function bbDefBisher(){
    const neuT=()=>({fb:0,nachTo:0,konterMuede:0,to:0,toArt:{},gest:0,stops:0,p3V:0,p3T:0,oreb:0,dreb:0,tierV:{},tierT:{},p3OffenV:0,p3OffenT:0,p3GestV:0,p3GestT:0});
    const sp=new Map(), team=[neuT(),neuT()];
    const s=(u)=>{ if(!sp.has(u.id))sp.set(u.id,{gest:0,stops:0,dfgV:0,dfgT:0,oreb:0,dreb:0,p3V:0,p3T:0,offFoulGez:0,xstop:0});
      return sp.get(u.id); };
    let ausTo=-1;  // die Seite, die gerade einen Ballbesitz nach gegnerischem Ballverlust spielt
    for(const e of fsZuege.slice(0,fsZeiger)){
      const info=BB_EVT.get(e)||null;
      if(e.art==="treffer"&&!e.freiwurf){
        if(e.imFastbreakBeiWurf)team[e.seite].fb+=e.punkte;
        if(info&&info.konterMuede)team[e.seite].konterMuede+=e.punkte;
        if(ausTo===e.seite)team[e.seite].nachTo+=e.punkte;
        ausTo=-1;
      } else if(e.art==="treffer"&&e.freiwurf&&ausTo===e.seite)team[e.seite].nachTo+=e.punkte;
      if(e.art==="rebound"){
        const r=e.rebounder||e.spieler;
        if(e.offensiv){ s(r).oreb++; team[r.side].oreb++; }
        else { s(r).dreb++; team[r.side].dreb++; if(ausTo!==r.side)ausTo=-1; }
      }
      if(e.art==="steal"||e.art==="turnover"){
        const verlierer=e.spieler; team[verlierer.side].to++;
        const art=(info&&info.toArt)||(e.art==="steal"?"abgefangen":"fehlpass");
        team[verlierer.side].toArt[art]=(team[verlierer.side].toArt[art]||0)+1;
        if(info&&info.gezogen)s(info.gezogen).offFoulGez++;
        ausTo=1-verlierer.side;
      }
      if(info&&(e.art==="treffer"||e.art==="fehlwurf"||e.art==="block")&&e.spieler){
        const seite=e.spieler.side;
        if(info.fern){ s(e.spieler).p3V++; team[seite].p3V++; if(info.treffer){ s(e.spieler).p3T++; team[seite].p3T++; }
          const k=info.offen?"p3Offen":"p3Gest"; team[seite][k+"V"]++; if(info.treffer)team[seite][k+"T"]++; }
        const ti=info.tier||"?"; team[seite].tierV[ti]=(team[seite].tierV[ti]||0)+1; if(info.treffer)team[seite].tierT[ti]=(team[seite].tierT[ti]||0)+1;
        if(info.primaer){
          const d=s(info.primaer); d.gest++; d.dfgV++; team[info.primaer.side].gest++;
          if(info.treffer)d.dfgT++; else { d.stops++; team[info.primaer.side].stops++; }
        }
        if(info.xs)for(const [wer,w] of info.xs)s(wer).xstop+=w;
      }
    }
    return {spieler:sp,team};
  }
  // Wirksame Deckungsstaerke am Mann (B2/B3): Athletik (ABWEHR) plus Antizipation (`kontestAntiz` Anteil) -- Deckung liest
  // damit auch Awareness/Spirit/Intelligenz, die Attribute, die heute unter ihrem Matrixgewicht liegen.
  const bbDeckAbwehr=(v)=>{ const a=bbDef(v).antiz; return a?(1-bbR.kontestAntiz)*v.ABWEHR+bbR.kontestAntiz*(a-bbR.antizVersatz):v.ABWEHR; };
  const BB_TO_WORT={abgefangen:"abgefangen",amMann:"am Mann",fehlpass:"Fehlpass",schritt:"Schritte",aus:"Aus",offensivfoul:"Offensivfoul"};
  // ===================================================================================
  // BASKETBALL-REGEL "RANG" (07.12., docs/design/basketball-rho-sym-07-12.md). Anlass: mit symmetrischer Aufstellung
  // (beide Seiten stellen ihre Besten, wie im echten Spiel) fiel rho in EINEM Spiel von 0,840 auf 0,696, unter die Schranke
  // 0,75. Diagnose: der Spielerwert streut je Spiel fast so stark wie die Eignung selbst (Signal 26,8 zu Rauschen 25,6), und
  // der groesste Gleichmacher ist der Beteiligungsboden der Pass-Lotterie (22.11., Maru-Fall): er gab JEDEM Anspielpartner
  // pauschal die Haelfte des mittleren Passgewichts dazu und verteilte damit Wuerfe unabhaengig vom Koennen.
  // Zwei Stellschrauben, beide nur Basketball, beide ohne neues Matrixgewicht und ohne neuen rr()-Aufruf:
  //   rebKappa   Rebound-Gerangel: losGewicht(ZWEITCHANCE) mit Exponent 5 statt 3 -- der bessere Rebounder setzt sich
  //              oefter durch (Achse 2 des Ausbox-Kommentars), REB_BOXOUT (Achse 1) bleibt.
  //   bodenNach  der Beteiligungsboden gilt nur noch fuer Mitspieler, die seit `bodenNach` Sekunden Spielzeit nicht mehr
  //              angespielt wurden -- er holt Zuschauer ins Spiel (Maru-Fall), statt die ganze Verteilung zu verflachen.
  // Gemessen und verworfen: Pass-Lotterie steiler (USAGE_KAPPA 3 statt 2) hob rho weiter, kostete aber Pp (31,5 statt 20,4 bei
  // n=12: charisma und speed fielen, torment stieg); Erwartungs-Buchung von Rebounds/Assists (xAnteil wie B2) brachte mit den
  // beiden Stellschrauben nichts mehr.
  // Rueckweg: Stempel `seasonState.basketballRegel` (lib/resolve/basketball-regel.ts), Kader-Umschlag
  // `formatByDisciplineId.basketball`: "defense" = Regel vom 28.11. ohne dieses Paket; "rang" oder fehlend = dieses Paket.
  // Messhebel `basketballRang("aus"|obj|null)`.
  // ===================================================================================
  const BB_RANG_KONSTANTE={an:true, rebKappa:5, bodenNach:60};
  let BB_RANG={...BB_RANG_KONSTANTE};
  let BB_RANG_EXPLIZIT=false;
  // Die Rang-Regel DIESES Spiels (null = Regel ohne Paket). Gesetzt in bbNeuesSpiel.
  let bbRang=null;
  // Spielzeit, zu der ein Spieler zuletzt aus der Pass-Lotterie gezogen wurde (WeakMap, kein Spielerfeld: Fingerabdruck).
  let BB_ANGESPIELT=new WeakMap();
  function bbRangAn(){
    if(!bbRegelAn())return false;  // das Paket setzt auf der Defense-Regel auf
    if(BB_RANG_EXPLIZIT)return BB_RANG.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketball;
    return f==="defense"?false:BB_RANG.an;
  }
  // ===================================================================================
  // BASKETBALL-REBOUND "KRAFT" (19.12., Fehlerklasse F16, docs/design/fehlerklassen-19-12.md Abschnitt 6 Punkt 4). Chris:
  // „Rebounds gehen an den Medic, unabhaengig von seiner Staerke" -- die Zweitchance (torment 20, intelligence 24, spirit 23,
  // awareness 22, speed 9, stamina 2) kennt weder Kraft noch Koerper, ein kleiner kluger Spieler holte Bretter wie ein Riese.
  // Nur im Rebound-Gerangel (Lotterie in stepBasketballLive und die Aufstellung am Freiwurf) zaehlt jetzt ein MISCHWERT statt
  // der reinen Zweitchance: `1-kraft-groesse` Zweitchance, `kraft` aus Power und Health (70 zu 30: die Matrix gibt Basketball Power 7 und Health 0, darum fuehrt Power; derselbe Attributstand
  // wie die Zweitchance, inkl. Slot-/Form-Aufschlag), `groesse` aus der Groesse 1-10 (Chris 19.12.: „mit kleinem Anteil", auf
  // 0-100 gestreckt; ohne Groessenangabe zaehlt der Groessenanteil neutral).
  // ZWEITCHANCE selbst bleibt unveraendert (Screener, Alley-Oop, Matrix, Slots). Kein neuer rr()-Aufruf, die Werte stehen in einer
  // WeakMap (kein Feld am Spieler, Fingerabdruck). Rueckweg: Stempel `seasonState.basketballRebound` (lib/resolve/basketball-rebound.ts),
  // Umschlag `formatByDisciplineId.basketballRebound` = "kraft"; fehlt das Feld, rechnet der Motor die reine Zweitchance (Sonden,
  // alte Spielstaende). Messhebel `basketballKraft("aus"|obj|null)`.
  // ===================================================================================
  const BB_KRAFT_KONSTANTE={an:true, kraft:0.20, groesse:0.10, rezept:{power:70,health:30}};
  let BB_KRAFT={...BB_KRAFT_KONSTANTE,rezept:{...BB_KRAFT_KONSTANTE.rezept}};
  let BB_KRAFT_EXPLIZIT=false;
  let bbKraft=null;
  let BB_REBOUND=new WeakMap();
  function bbKraftAn(){
    if(BB_KRAFT_EXPLIZIT)return BB_KRAFT.an;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.basketballRebound;
    return f==="kraft"&&BB_KRAFT.an;
  }
  // Mittel und Streuung der drei Teilwerte ueber alle Spieler DIESES Spiels, einmal je Spiel beim ersten Aufruf (Kalibrierung: die Rohwerte
  // von Power/Health und Groesse streuen weiter als die Zweitchance -- ohne Angleichung haette der Anteil `kraft` die Zweitchance
  // verdraengt; gemessen vor dem Angleichen: Kraft-Anteil 30 % gab rho(Rebounds, Zweitchance) 0,03). Anteile 20 % Kraft und 10 % Groesse sind
  // ein kleiner Vergleich (35 Spiele, kein Saisonlauf), keine Abnahme: Einzelspiel-rho Wert/Eignung 0,771 -> 0,725 (Rauschen etwa 0,02).
  let BB_REB_STAT=null;
  function bbRebStat(){
    if(BB_REB_STAT)return BB_REB_STAT;
    const alle=[...FSTEAM[0],...FSTEAM[1]];
    const teil=(f)=>{ const v=alle.map(f).filter(x=>x!=null&&isFinite(x)); const m=v.reduce((a,b)=>a+b,0)/Math.max(1,v.length);
      return {m, sd:Math.max(1,Math.sqrt(v.reduce((a,b)=>a+(b-m)*(b-m),0)/Math.max(1,v.length)))}; };
    BB_REB_STAT={zc:teil(u=>u.ZWEITCHANCE), k:teil(u=>BB_REBOUND.get(u)), g:teil(bbGroesse100)};
    return BB_REB_STAT;
  }
  const bbGroesse100=(u)=>(u.groesse!=null&&isFinite(u.groesse))?(Math.max(1,Math.min(10,u.groesse))-1)/9*100:null;
  // Der Wert, mit dem ein Spieler ins Rebound-Gerangel geht. Ohne die Regel (bbKraft null) exakt `u.ZWEITCHANCE`. Mit der Regel: die drei
  // Teilwerte als Abstand vom Spielmittel in Streuungen, gemischt (Zweitchance 1-kraft-groesse, Kraft, Groesse), auf die Streuung der
  // Zweitchance zurueckgerechnet -- die Steilheit der Lotterie (rebKappa) bleibt wie vorher, nur WER vorn liegt aendert sich.
  // Ohne Groessenangabe zaehlt dort der Groessenanteil neutral (Abstand 0).
  function bbRebWert(u){
    if(!bbKraft)return u.ZWEITCHANCE;
    const k=BB_REBOUND.get(u);
    if(k==null)return u.ZWEITCHANCE;
    const st=bbRebStat();
    const g=bbGroesse100(u);
    const wz=1-bbKraft.kraft-bbKraft.groesse;
    const z=(u.ZWEITCHANCE-st.zc.m)/st.zc.sd, zk=(k-st.k.m)/st.k.sd, zg=g==null?0:(g-st.g.m)/st.g.sd;
    const norm=Math.sqrt(wz*wz+bbKraft.kraft*bbKraft.kraft+bbKraft.groesse*bbKraft.groesse)||1;
    return st.zc.m+st.zc.sd*(wz*z+bbKraft.kraft*zk+bbKraft.groesse*zg)/norm;
  }
  function bbNeuesSpiel(){
    bbR=(feldspielDisc==="basketball"&&bbRegelAn())?BB_REGEL:null;
    bbRang=(bbR&&bbRangAn())?BB_RANG:null;
    bbKraft=(feldspielDisc==="basketball"&&bbKraftAn())?BB_KRAFT:null;
    BB_REBOUND=new WeakMap(); BB_REB_STAT=null;
    BB_ANGESPIELT=new WeakMap();
    BB_DEF=new WeakMap(); BB_EVT=new WeakMap();
    BB_TEAM={konterPkt:[0,0], nachToPkt:[0,0], toArt:[{},{}], letzterTo:[-99,-99], konter:[0,0]};
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Basketball-Zweig aus feldspielWert() (33-01), Aufruf dort als
  // `if((dId||feldspielDisc)==="basketball")return feldspielWertBasketball(u);`. Rumpf unveraendert, kein rr().
  function feldspielWertBasketball(u){ return feldspielWertBasketballOhneStreit(u)+bbDsBonus(u); }   // Verhindertes durch Stoeren und Beschuetzen (34-05), ohne Umschlag 0
  function feldspielWertBasketballOhneStreit(u){
    // FELDKORB-PUNKTE HALB ALS xP GEBUCHT (K3-Analog zu Hockeys `punkte*1.5+xg*1.5`
    // oben, docs/design/basketball-k3.md): Basketball hat exakt dasselbe Vor-K3-Muster
    // wie Hockey — Saisonzahl hoch (0,923), Einzelspiel niedrig (0,757), also eine
    // Mechanik, die das Richtige belohnt, aber zu laut. Der Motor kennt die
    // Trefferwahrscheinlichkeit jedes Feldkorbversuchs bereits (`technik` in wirf(),
    // s. dortiger Kommentar) — sie wurde bisher nach dem Wurf verworfen.
    //
    // NUR Feldkoerbe, NICHT Freiwuerfe: `u.punkte` mischt beide (verbucheFreiwurf
    // schreibt in dasselbe Feld). `fgPunkte` zieht die tatsaechlichen Freiwurftreffer
    // wieder heraus, `ftPunkte` bleibt unveraendert binaer gebucht — genau wie Hockey-K3
    // nur Torschuesse anfasste und keine andere Interaktion (s. dortiger Bericht).
    // `punkte*0,5+xp*0,5` haelt den Erwartungswert eines Feldkorbversuchs gleich (ein
    // Wurf mit technik 0,5 auf einen Dreier, der reingeht, zaehlt 1,5+0,75=2,25 statt
    // vorher 3 — der Unterschied ist die gesenkte Streuung, keine Restwertung nach
    // unten), Freiwuerfe zaehlen unveraendert 1:1.
    const ftPunkte=u.freiwurfTreffer||0, fgPunkte=u.punkte-ftPunkte;
    // B1 -- GRAVITY-ASSIST STUFE 1 (docs/design/fable-ideen-feldspiel-30-09.md Abschnitt
    // 3, scripts/messe-arena-einfluss.mjs basketball): kleines, additives Gewicht fuer
    // einen Kanal, der nicht ueber das eigene Wurfvolumen laeuft (s. GRAVITY_ASSIST_GEWICHT
    // oben bei den Konstanten).
    const basis=fgPunkte*0.5+(u.xp||0)*0.5+ftPunkte
          +u.assists*1.0+u.rebounds*1.2+(u.steals+u.bloecke)*1.5-u.verluste*0.8
          +(u.gravityAssist||0)*GRAVITY_ASSIST_GEWICHT;
    // BASKETBALL-REGEL "DEFENSE" (B2, 28.11.): erwartete verhinderte Punkte, gezogene Offensivfouls, abgefaelschte Paesse.
    // Ohne die Regel (bbR null) steht hier zeichengleich die alte Formel.
    if(!bbR)return basis;
    const d=BB_DEF.get(u);
    if(!d)return basis;
    // Steals, Blocks und Ballverluste zum Anteil `xAnteil` als Erwartungswert gebucht (dieselbe Bauform wie die Koerbe:
    // gleicher Erwartungswert, weniger Muenzwurf): jeder Steal-Versuch, jede Block-Chance, jedes Ballverlust-Risiko zaehlt leise mit.
    const a=bbR.xAnteil;
    return basis-a*((u.steals+u.bloecke)*1.5-u.verluste*0.8)+a*((d.xsteal+d.xblock)*1.5-d.xto*0.8)
      +d.xstop*bbR.xStop+d.offFoulGez*bbR.offFoulWert+d.abgefaelscht*bbR.abgefaelscht;
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der `if(bbR)`-Zweig aus entscheideBallaktion() (34-01, wer wie stark stoert), Aufruf dort als
  // `if(bbR){ bbKtx=bbKontestAufteilen(...); bedraengnisMake=bbKtx.make; }`. Rumpf unveraendert bis auf die beiden
  // Ausgaenge: `bedraengnisMake=` ist hier eine lokale Konstante, `bbKtx={...}` ist das `return`. Kein rr().
  function bbKontestAufteilen(u,decker,tier,zumKorb,querL,naheVerteidiger,gedoppelt,bedraengnisGate,kontestFaktor,doppelMalus){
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
    const bedraengnisMake=teilDecker+teilHelfer+teilRing;
    const kontestMittel=decker?Math.max(KONTEST_MIN,Math.min(KONTEST_MAX,0.7+(KONTEST_PIVOT+ABWEHR_MITTEL-schussSkillFuer(u,tierK))*KONTEST_K)):1;
    const makeMittel=bedraengnisGate*kontestMittel+(gedoppelt?doppelMalus:0)+(ring?bbR.ringMalus:0);
    return {decker:teilDecker>0?decker:null,teilDecker,helfer,teilHelfer,ring,teilRing,make:bedraengnisMake,makeMittel};
  }
