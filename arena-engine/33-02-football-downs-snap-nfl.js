  // ======================= FOOTBALL: DOWNS, FORMATIONEN, SNAP =======================
  // Football laeuft NICHT durch entscheideBallaktion (Basketball/Hockeys kontinuierliche
  // Dribbel-/Passentscheidung je Tick) — ein Football-Spielzug ist strukturell etwas
  // anderes: eine Formation, EIN Snap, EIN Ergebnis, dann entweder der naechste Snap oder
  // ein Possession-Wechsel (Football-Plan Abschnitt A.2/B.4, zengm `GameSim.football` als
  // Formel-Referenz, keine Codeuebernahme, s. docs/design/football-rollout-plan.md).
  // Football ERBT trotzdem die generische Infrastruktur: `initFeldspielLive`/
  // `zuordneSlots`/`naechsterAngriff`/`starteViertelpause`/die `fsLive.phase`-Naht sind
  // alle unveraendert dieselben Funktionen wie bei Basketball/Hockey — nur der Inhalt
  // EINER neuen Phase ("snap") und die Possession-Uebergaben sind football-eigen.
  //
  // ALLE ZAHLEN/WAHRSCHEINLICHKEITEN HIER SIND PLATZHALTER, wie bei jeder ersten
  // Live-Runde (s. Hockeys erste Kurve vor der Messung). Kalibrierung ist ausdruecklich
  // NICHT Teil dieser Migrations-Runde (s. Abschlussbericht).

  // FELDGEOMETRIE. `bodenFeldspiel()`s Football-Zweig zeichnet das Feld bereits
  // (Endzonen bei W*0.04-0.13 und W*0.87-0.96, Spielfeld W*0.13-0.87 in zehn Yard-
  // Segmenten, Seitenlinien bei y=50/H-50, s. engine.js dort) — FIELD() erhebt genau
  // diese Zeichen-Konstanten zur mechanischen Wahrheit, dieselbe korbXVon()-Lehre wie
  // beim Basketballkorb (EINE Referenz fuer Zeichnung UND Mechanik statt zweier
  // auseinanderlaufender Zahlen, s. Kommentar dort).
  function FIELD(){
    return {l:W*0.04, r:W*0.96, o:50, u:H-50, spielfeldL:W*0.13, spielfeldR:W*0.87};
  }
  // Line-of-Scrimmage-X aus dem Feldstand (`spot` = Yards bis zum GEGNERISCHEN Ziel der
  // angreifenden Seite, 0=Touchdown, 100=eigene Torlinie) — Seite 0 greift nach rechts an
  // (wie korbXVon Seite 0 = rechter Korb), Seite 1 nach links.
  function fkLosX(side,spot){
    const F=FIELD(), frac=Math.max(0,Math.min(1,(100-spot)/100));
    return side===0 ? F.spielfeldL+frac*(F.spielfeldR-F.spielfeldL)
                    : F.spielfeldR-frac*(F.spielfeldR-F.spielfeldL);
  }
  // Haelt eine Formationsposition im gezeichneten Feld — dieselbe Idee wie
  // haltePuckImFeld(), nur mit den Football-Feldmassen statt der Eisflaeche.
  function fkClamp(x,y){
    const F=FIELD();
    return {x:Math.max(F.l+16,Math.min(F.r-16,x)), y:Math.max(F.o+20,Math.min(F.u-20,y))};
  }

  // FORMATIONEN — Chris' Zusatzauftrag (03.09.): sichtbar UNTERSCHIEDLICHE Aufstellungen
  // statt generischer Bewegung, mit realen NFL-Formationen als Vorbild (WebSearch,
  // Quellen im Abschlussbericht: en.wikipedia.org/wiki/Shotgun_formation, .../4–3_defense,
  // .../3–4_defense, .../Nickel_defense; throwdeeppublishing.com Formations-Glossar).
  // Elf reale Positionen auf sechs Slots (Football-Plan Abschnitt A.3/B.3, offene Frage
  // dort): jede Formation ist EINE {tiefe,breite}-Tabelle mit sechs Eintraegen, `tiefe`
  // positiv = auf der EIGENEN Seite der Line of Scrimmage (Offense: dahinter,
  // Defense: davor — s. starteSnap fuer die Vorzeichen-Anwendung je Seite), `breite` =
  // seitlicher Versatz von der Feldmitte.
  //
  // OFFENSE „eng" (I-Formation-artig): QB unter Center, ein Running Back dahinter
  // gestapelt (die namensgebende „I"), ein Tight End eng an der Line, zwei WRs nur
  // maessig gespreizt — kompakt und laufbetont, genau das reale Bild einer I-Formation.
  // OFFENSE „weit" (Shotgun/Spread-artig): QB 5-7 Yards zurueckversetzt (Shotgun laut
  // Wikipedia-Quelle oben), Receiver ueber die volle Feldbreite gespreizt — die reale
  // Spread-Offense-Idee, den Gegner horizontal zu dehnen.
  // TIEFEN-SKALA (Visualpruefung, Chris' Zusatzauftrag 03.09.): erste Fassung hatte den
  // naechsten Offensiv- und den naechsten Defensiv-Spieler nur 10-16px auseinander (die
  // beiden juengeren Skalen ueberlappten praktisch an der Line) — im Screenshot sah das
  // Feld aus wie EIN Klumpen aus zwoelf Figuren, keine zwei Formationen. Jetzt haelt der
  // naechste O-Mann mindestens 24px, der naechste D-Mann mindestens 30px Abstand zur Line
  // — nah genug, um wirklich "an der Line" zu wirken (real stehen sich Center und Nose
  // Tackle nur ~1m gegenueber), aber mit sichtbarer Luecke dazwischen.
  const SLOTS_FOOTBALL_OFF={
    eng:[ {tiefe:24,breite:0}, {tiefe:80,breite:0}, {tiefe:20,breite:-70},
          {tiefe:14,breite:150}, {tiefe:14,breite:-150}, {tiefe:12,breite:26} ],
    weit:[ {tiefe:130,breite:16}, {tiefe:100,breite:-46}, {tiefe:14,breite:200},
           {tiefe:14,breite:-200}, {tiefe:18,breite:88}, {tiefe:12,breite:0} ]
  };
  // DEFENSE „basis" (4-3-artig): vier „Linemen" dicht an der Line, zwei Linebacker
  // mittlerer Tiefe — kompakt, gegen den Lauf gestellt (Quelle: en.wikipedia.org/
  // wiki/4–3_defense, vier Down Lineman + drei Linebacker im Original).
  // DEFENSE „nickel" (Nickel-artig): nur zwei „Linemen" vorn, dafuer zwei Defensive Backs
  // WEIT UND TIEF — genau das Nickel-Kennzeichen (Quelle: en.wikipedia.org/wiki/
  // Nickel_defense, ein fuenfter Defensive Back ersetzt einen Linebacker gegen Passzuege).
  const SLOTS_FOOTBALL_DEF={
    basis:[ {tiefe:30,breite:-105}, {tiefe:30,breite:-35}, {tiefe:30,breite:35},
            {tiefe:30,breite:105}, {tiefe:90,breite:-40}, {tiefe:90,breite:40} ],
    nickel:[ {tiefe:26,breite:-55}, {tiefe:26,breite:55}, {tiefe:80,breite:-15},
             {tiefe:80,breite:15}, {tiefe:170,breite:-190}, {tiefe:170,breite:190} ]
  };
  // Trainer-Tendenz statt freier Wuerfel: kurze Distanz -> kompakte/laufbetonte
  // Formation, lange Distanz -> gespreizte/passbetonte Formation. Die Verteidigung
  // reagiert auf Down/Distance, nicht auf den bereits gewuerfelten Spielzug (real weiss
  // die Verteidigung den Play Call vorher auch nicht).
  // DOWN JETZT VERDRAHTET (Opus-Review C.2/B.5, docs/design/football-gewichtheben-opus-
  // review.md — down kam bis hierhin als Parameter an, wurde aber nie gelesen). Quelle
  // fuer die Schwelle: Gridiron Deep Dive/Sharp Football Stats (in
  // football-gewichtheben-opus-review.md B.4.1 zitiert) — Under-Center/"eng" wird 2024
  // NUR noch bei <=1 Yard bzw. an der Goalline bevorzugt, nicht generell bei kurzer
  // Distanz. Auf 1./2. Down bleibt die engere reale Schwelle (<=1) massgeblich; auf
  // 3./4. Down ("Money Down", muss die Distanz wirklich schaffen) bleibt zusaetzlich das
  // bisherige, bewusst grosszuegigere <=3-Fenster fuer ein sichtbares Kurzyardage-Paket
  // erhalten — dort zaehlt echte NFL-Praxis (Quarterback-Sneak/"Tush Push"-artige Bündel-
  // Formationen bei 3rd/4th & kurz, s. B.4.1) mehr als ein reiner Distanzwert.
  const waehleFormationOffense=(down,toGo)=>(toGo<=1||(down>=3&&toGo<=3))?"eng":"weit";
  // Nickel ist 2024 die De-facto-Basisformation (~65-67 % aller Defensiv-Snaps, CBS
  // Sports/Acme Packing Company, in B.4.1 zitiert) — Verteidigungen wechseln aber gezielt
  // NOCH frueher in den fuenften Verteidiger, sobald der Down selbst die Passwahrschein-
  // lichkeit hebt ("Money Down"): auf 3./4. Down reicht schon toGo>=4 fuer "nickel", auf
  // 1./2. Down bleibt die alte, groessere Schwelle toGo>6.
  const waehleFormationDefense=(down,toGo)=>((down>=3&&toGo>=4)||toGo>6)?"nickel":"basis";

  // SPIELZUG-AUSWAHL. Fuenf sichtbar unterschiedliche Zuege (Football-Plan-Vorschlag,
  // "lauf" plus die vier Pass-Tiefen dunk/nah/mit/fern aus der eigenen kurve, s.
  // FELDSPIEL_ART.football.kurve-Kommentar) — Verteilung grob an der realen NFL-Down-
  // /Distance-Tendenz orientiert (Football-Plan A.1: ~46 % Lauf/54 % Pass insgesamt,
  // stark distanzabhaengig), PLATZHALTER-Schwellen.
  // NACHJUSTIERT (Rezept-Feinkalibrierung, docs/design/football-rezept-kalibrierung.md):
  // die alte Verteilung rief bei Standard-Down (das haeufigste toGo-Fenster, jeder Drive
  // beginnt bei toGo=10) nur 22 % Lauf auf — gemessen (scripts/miss-football-korridor.mjs)
  // kamen so 12-13 Laufversuche gegen 33-35 Passversuche je Team heraus, gegen das reale
  // NFL-Verhaeltnis 27,0/29,9 (Football-Plan A.1, ~47,5 % Lauf). Zusaetzlich rief "tief"
  // (die "fern"-Kurve-Tier, mittlere Yards-Spanne 9-20 statt eines realen Deep-Ball-
  // Long-Shots) zu oft — reale Passtiefe im Mittel liegt bei ~7-8 Air Yards, nicht bei
  // jedem dritten Snap ein Bombenversuch.
  // DOWN JETZT VERDRAHTET (Opus-Review C.2, docs/design/football-gewichtheben-opus-
  // review.md): bis hierhin bestimmte ausschliesslich `toGo` den Laufanteil, `down` kam
  // als Parameter an und wurde nie gelesen — 3rd & 8 spielte sich identisch zu 1st & 10.
  // Real ist der Down der staerkste Praediktor der Spielzugwahl (echte NFL-2024/-Analytics-
  // Quoten, s. football-gewichtheben-opus-review.md B.4.1/B.5 fuer die Fundstellen):
  //   - 1st & 10 (WebSearch dieser Runde, NFL.com "First-down success is the key to
  //     third-down conversions"): 53 % Lauf / 47 % Pass — das ist genau die Basislinie,
  //     die die vorige Rezept-Feinkalibrierung schon fuer die toGo-Fenster gefittet hat
  //     (unten als "fruehLauf" unveraendert stehen gelassen).
  //   - 3rd/4th & lang (>=15 Yards, thespax.com "Analyzing NFL Third Down Play-Calling"):
  //     83 % Pass / 17 % Lauf — auf 1st/2nd Down bei derselben Distanz bleibt es dagegen
  //     bei den alten 28 % Lauf (Draw/Clock-Situationen sind dort noch nicht "Money Down").
  //   - 3rd/4th & kurz (<=2 Yards): deutlich laufbetonter als die Basislinie (Fox Sports/
  //     PFF 2024: Ravens 77,6 %, Chargers hoeher, Commanders 88 % auf 3rd/4th-&-1-Laeufen,
  //     Eagles 76,7 % Erfolgsquote auf denselben — Quarterback-Sneak/"Tush Push"-artige
  //     Kurzyardage-Laeufe sind auf Money Downs die erwartbare Wahl, nicht die Ausnahme).
  //   - Die mittleren toGo-Fenster (3-6 und 7-11) haben keine eigene zitierte Einzelzahl;
  //     dort wird zwischen der 1st/2nd- und der 3rd/4th-Extremzahl linear interpoliert,
  //     klar als Interpolation gekennzeichnet, keine erfundene Konstante.
  // Umsetzung: der Laufanteil verschiebt sich mit Down und Distanz, die INNERE Aufteilung
  // der Pass-Tiefen (kurz:mittel bzw. mittel:tief) bleibt exakt die bereits kalibrierte
  // Rezept-Feinkalibrierung (Verhaeltnis 2:1 bzw. 1:1) — nur der Lauf/Pass-Schnitt selbst
  // reagiert neu auf `down`, damit der bereits gemessene Korridor (Yards/Attempt,
  // Completion-Quote) nicht durch eine zweite, unabhaengige Aenderung mitverschoben wird.
  function waehlePlayCall(down,toGo){
    const spaet=down>=3; // "Money Down": muss die Distanz wirklich schaffen
    if(toGo<=2){
      const pLauf=spaet?0.80:0.68; // 3rd/4th&kurz real deutlich laufbetonter (s.o.)
      return rr()<pLauf?"lauf":"screen";
    }
    if(toGo<=6){
      const pLauf=spaet?0.38:0.55, r=rr(); // interpoliert zwischen den beiden Ankern
      if(r<pLauf)return "lauf";
      return (r-pLauf)<(1-pLauf)*(2/3)?"kurz":"mittel";
    }
    if(toGo<=11){
      const pLauf=spaet?0.22:0.46, r=rr(); // interpoliert zwischen den beiden Ankern
      if(r<pLauf)return "lauf";
      return (r-pLauf)<(1-pLauf)*(2/3)?"mittel":"tief";
    }
    const pLauf=spaet?0.17:0.28, r=rr(); // 3rd/4th&lang: 17 % Lauf, thespax.com
    if(r<pLauf)return "lauf";
    return (r-pLauf)<(1-pLauf)*0.5?"mittel":"tief";
  }
  // VIERTER VERSUCH: Field Goal in Reichweite, sonst bei kurzer Distanz (und nicht zu
  // nah an der eigenen Torlinie) ein Go-For-It-Versuch, sonst Punt. PLATZHALTER-Schwellen,
  // an der modernen NFL-Analytics-Tendenz zu mehr 4th-Down-Versuchen orientiert, aber
  // nicht aus einer Quelle nachgerechnet (Football-Plan nennt keine eigene Zahl dafuer).
  function waehleVierterVersuch(spot,toGo){
    const d=FB().live.downs;
    if(spot<=d.fgReichweite)return "fg";
    if(toGo<=1&&spot<85)return "go";
    return "punt";
  }

  // ROLLENWAHL JE ZUG — DYNAMISCH, NICHT FEST. Erstversuch war ein EINMAL je Spiel
  // gezogener Depth Chart (fester QB/RB/PassRusher/RunStopper, wie ein echtes Football-
  // Team ihn haette) — gemessen SCHLECHTER (rho 0,167/0,280 gegen 0,277/0,413 mit
  // dynamischer Wahl, node scripts/miss-alle-disziplinen.mjs 24 football, s. Bericht):
  // ABWEHR_PASS/ABWEHR_LAUF sind beide aus torment/power/health gemischt (s. rezept oben)
  // und kueren deshalb oft DIESELBE Person zu passRusher UND runStopper, PASSGENAUIGKEIT/
  // LAUFKRAFT ebenso oft dieselbe Person zu QB UND RB — auf sechs Spieler bleiben so real
  // nur zwei bis drei je Seite je ueberhaupt eine Ballberuehrung, der Rest steht bei EXAKT
  // Null, nicht nur bei Rauschen. `gewichtetesLos` streut dagegen JEDEN Snap neu, gewichtet
  // nach Faehigkeit — schlechter fuer die Football-Erzaehlung ("derselbe Star wirft nicht
  // jeden Pass"), aber besser fuer die Rangtreue, weil alle sechs Spieler eine von Null
  // verschiedene Chance behalten. Bei Fumble-Recovery/Receiver war das ohnehin schon so.
  // ===================================================================================
  // FOOTBALL-EIGENE ROLLENLOTTERIE (Opus-Plan 10.09., docs/pm-briefings/opus-plan-
  // football-gameplay-09-10.md Abschnitt 5.1). Dieselbe FORM, die Basketball seit dem
  // NBA2K-Eingriff benutzt (losGewicht/LOS_NULLPUNKT/LOS_KAPPA, s. dort) — Football lief
  // bis hierher auf der flachen, linearen gewichtetesLos().
  //
  // WARUM DAS BEI FOOTBALL BESONDERS WEH TUT. Ein Feldspieler hat in einem
  // Football-Spiel rund 12 Ballberuehrungen (Basketball: ~100 Ballwechsel). Bei so
  // wenigen Ereignissen ist die VOLUMENDIFFERENZ zwischen dem Besten und dem
  // Schlechtesten der einzige Kanal, ueber den sich in EINEM Spiel ueberhaupt eine
  // Rangfolge herausbilden kann; linear verschenkt ihn. Gemessen korrelierte die
  // groesste Box-Score-Position (Fangyards, 32,9 % des Impacts) nur mit rho 0,323 zur
  // Eignung, obwohl das Los, das sie vergibt, mit rho 0,807 korreliert — die Auswahl
  // WEISS, wer besser ist, sie handelt nur nicht danach. Genau das Profil, das CLAUDE.mds
  // Zwei-Spalten-Regel als "Verlaesslichkeit fehlt, Validitaet steht" beschreibt:
  // Football hatte rho Saison 0,811 bei rho je Spiel 0,516.
  //
  // WIRKUNG an realistischen Werten: 70 gegen 40 sind linear 64:36, mit Nullpunkt 20 und
  // kappa 3 dagegen 50^3 : 20^3 = 94:6.
  //
  // EIGENE KONSTANTE STATT EINER AENDERUNG AN gewichtetesLos(): der Kommentar bei
  // LOS_KAPPA sagt woertlich, dass eine Aenderung an gewichtetesLos() "ausschliesslich
  // Football/Hockey/Tennis verschieben" wuerde. Football holt sie hier nach — Hockey und
  // Tennis rufen weiter die unveraenderte gewichtetesLos() auf und bleiben bit-identisch.
  // gewichtetesLosNach() ist eine Funktionsdeklaration (hoisted), LOS_NULLPUNKT eine
  // Modul-Konstante weiter oben — beide zur Aufrufzeit sichtbar, keine Reihenfolge-Falle.
  // NEU GERASTERT NACH SLOT-FIX + PRD-RUECKNAHME (21.09., docs/design/football-prd-drift-
  // befund-21-09.md Abschnitt 6, "Ansatzpunkt 3"): die Messung "0,687/0,714/0,688 gegen
  // 2/3/4" oben stammt laut eigenem Kommentar vom Prototyp-Stand VOR dem Slot-Fix (PR #944)
  // und der PRD-Ruecknahme — beide haben die Sub-Skill-Verteilung seither veraendert, ohne
  // dass kappa neu gemessen wurde. Kaderfest neu gerastert (node scripts/miss-alle-
  // disziplinen.mjs 24 football, live-save-Kaderfamilie, heutiger Stand als Basis kappa=3:
  // rho 0,796): 1->0,636, 1,5->0,747, 2->0,730, 2,5->0,770, 3->0,796 (Basis), 3,25->0,817,
  // 3,4->0,818, 3,5->0,817, 3,6->0,785, 3,75->0,802, 4->0,788, 4,5->0,814, 5->0,795 — kein
  // glatter Anstieg (die Rollenlotterie ist eine diskrete Ziehung), aber ein klares Plateau
  // 3,25-3,5 klar ueber der 0,80-Schranke, mit 3,4 als Spitzenwert. Korridor bei 3,4 (node
  // scripts/miss-football-korridor.mjs 200) verbessert sich GEGENUEBER kappa=3 auf allen
  // vier Zielgroessen zugleich: Completion 62,6%->64,7% (Ziel 65,3), Sack 7,5%->7,4% (Ziel
  // ~7,0), Interception 2,6%->2,4% (Ziel 2,1-2,4, jetzt IM Zielband), Fumbles 0,37->0,45
  // (Ziel ~0,5) — kein Zielkonflikt zwischen rho und Korridor bei diesem Regrid.
  // Pp-BUDGET-CHECK (node scripts/messe-arena-einfluss.mjs football 48, CLAUDE.mds
  // Budget-Methode): die Aenderung ist strukturell genug, um die Abweichung zur Matrix zu
  // bewegen (66,1 Pp bei kappa=3 -> 58,8 Pp bei kappa=3,4) — UND bewegt sie naeher an die
  // Matrix, nicht weiter weg. Der verbleibende Abstand (58,8 Pp, weit ueber der 25-Pp-
  // Zielmarke) ist ein VORBESTEHENDER Zustand (schon bei kappa=3 66,1 Pp) und keine eigene
  // Baustelle dieser Aenderung — mehrere Attribute (awareness/stamina/will/spirit/charisma/
  // intelligence) tragen bei Football mechanisch 0 % bei, unabhaengig von kappa.
  const FK_LOS_KAPPA=3.4;
  const fkLos=(sp,rolle)=>gewichtetesLosNach(sp,u=>Math.pow(Math.max(1,u[rolle]-LOS_NULLPUNKT),FK_LOS_KAPPA));

  // QB-SLOT (football-kickoff-slot-plan-14-10.md Abschnitt 3.2, Schritt 3 des Plans — Chris
  // 14.10. woertlich: „ja soll nen QB slot geben der auch von der stat verteilung passen soll
  // genauso wie die blocker oder runner"). Dasselbe Grundmuster wie der Kicker/Punter-Slot
  // (KICKER_SLOTS/bestimmeKicker, unten): derselbe u.slotId/u.slotGesetzt-Lesepfad, KEIN
  // unbedingter Rueckfall (ein QB-Slot ist nicht strukturell Pflicht wie Hockeys Torwart —
  // ohne explizite Manager-Zuweisung bleibt bestimmeQB() null und fkLosPasser() rechnet
  // bit-identisch zum alten fkLos(off,"PASSGENAUIGKEIT")) — ABER mit einem bewussten
  // Unterschied: dort war der Korrekturterm additiv auf eine Wahrscheinlichkeit/Distanz, hier
  // ist er MULTIPLIKATIV auf das Los-GEWICHT selbst (Plan Abschnitt 3.2, Punkt 3) — eine
  // Gewichtsverstaerkung der bestehenden Passer-Lotterie, keine Identitaetsfixierung. Der
  // bereits gescheiterte "fester Depth Chart"-Versuch (Kommentar bei waehlePlayCall oben, rho
  // 0,167/0,280 gegen 0,277/0,413) hatte die Chance der anderen Spieler auf NULL gesetzt; hier
  // bleibt JEDER Spieler im Feld ziehbar (gewichtetesLosNach kappt Gewichte nie auf 0, s.
  // dort), nur der explizit zugewiesene QB bekommt eine hoehere Chance, der gezogene Passer zu
  // sein. QB_SLOT_BONUS=1.5 (Korridor-Mitte des Plandokuments "1,3-1,6, zu kalibrieren, nicht
  // zu raten") — kalibriert mit scripts/messe-qb-slot-einfluss.mjs (slot-bewusste Sonde, s.
  // dort und docs/design/football-qb-slot-14-10.md): die bestehenden Mess-Werkzeuge
  // (miss-alle-disziplinen.mjs/messe-arena-einfluss.mjs) weisen NIE eine Aufstellung zu
  // (`place` bleibt leer, s. football-kicker-slot-14-10.md "Was Schritt 3 braucht") und sind
  // fuer JEDEN QB_SLOT_BONUS-Wert bit-identisch blind — genau deshalb die eigene Sonde.
  const QB_SLOTS=new Set(["quarterback","qb"]);
  function bestimmeQB(team){
    if(!team)return null;
    return team.find(u=>u.slotGesetzt&&u.slotId&&QB_SLOTS.has(u.slotId))||null;
  }
  const QB_SLOT_BONUS=1.5;
  function fkLosPasser(off){
    const qb=bestimmeQB(off);
    return gewichtetesLosNach(off,u=>Math.pow(Math.max(1,u.PASSGENAUIGKEIT-LOS_NULLPUNKT),FK_LOS_KAPPA)
      *(qb&&u===qb?QB_SLOT_BONUS:1));
  }

  // PRD (Pseudo Random Distribution) FUER SACK/FUMBLE/INTERCEPTION/COMPLETION WURDE WIEDER
  // ENTFERNT (21.09., docs/design/football-prd-drift-befund-21-09.md). Die P1-Runde
  // ("Football-Verlaesslichkeit", PR #978) hatte hier ein WC3-artiges Konto eingefuehrt, das
  // beim Treffer auf 0 zurueckgesetzt wird. Der Kommentar an dieser Stelle behauptete, der
  // Erwartungswert bleibe dabei exakt p ("klassische PRD-Eigenschaft") -- das ist FALSCH: ein
  // Reset auf 0 mit C=p ist NICHT die WC3-Formel, sondern deren haeufigster Fehler. WC3/Dota
  // tabellieren eine Konstante C<p genau deshalb, weil die Langfrist-Trefferquote bei diesem
  // Schema 1/Summe_k Produkt_(j<=k)(1-j*C) betraegt, nicht C selbst. Mit C=p lag die effektive
  // Quote fuer Footballs seltene Ereignisse (nachgemessen, 200 Spiele) beim 2,5- bis
  // 3-fachen des Zielwerts: Sack-Quote 17,5% statt ~7%, Interception 7,6% statt 2,1-2,4%,
  // verlorene Fumbles 1,24/Team statt ~0,5 -- der NFL-Korridor war unbemerkt kaputt, weil P1s
  // eigene Verifikationsliste miss-football-korridor.mjs nicht enthielt.
  //
  // Die Rangtreue-Messung (zwoelf Varianten, football-prd-drift-befund-21-09.md Abschnitt 4)
  // zeigt zudem: KEINE PRD-Form (weder das fehlerhafte Konto noch eine WC3-korrekte Variante
  // noch Dithering) bringt einen messbaren rho-Gewinn gegenueber dem einfachen rr()<p -- alle
  // Bootstrap-Konfidenzintervalle ueberlappen. Der Grund: bei ~12 Ballberuehrungen je Spieler
  // und Football-Spiel ist PRD nur fuer die Completion (1/p ~ 1,5) ueberhaupt im Regime, in dem
  // Erwartungstreue ueber viele Versuche greift; fuer Sack/Fumble/Interception (1/p zwischen
  // 14 und 40) gibt es diese Versuchszahl in einem Spiel nicht. Alle vier Aufrufstellen sind
  // deshalb wieder der direkte Wurf rr()<p, wie vor PR #978 -- Basketball/Hockey/Tennis und
  // die anderen 16 Disziplinen waren von PRD nie betroffen und bleiben unberuehrt.

  // ===================================================================================
  // FOOTBALL-MOTOR, NFL-RUNDE (15.11., docs/design/football-opus-review-nfl-15-11.md).
  // Chris, woertlich: „wieso ist dein Skill TEAMGEIST den du gebaut hast so stark? dafuer
  // ballsicherheit 0? Was ist mit staerke/tacklings usw?" — und: Football soll diesmal
  // wirklich fertig werden. Fuenf reine Rezeptrunden (alle rho 0,50-0,58) haben gezeigt, dass
  // die Grenze im MOTOR liegt, nicht im Rezept: jeder Spieler sammelte Wert nur ueber wenige,
  // stark konvexe Ballberuehrungs-Lotterien (Receiver-Los allein 52,7 % des mechanischen
  // Gewichts), zehn von zwoelf Spielern standen je Snap unbeteiligt daneben.
  //
  // Vier neue Kanaele, jeder an einer echten NFL-Groesse festgemacht (Quellen in der Doku):
  //  1. LINIEN-DUELLE je Snap (ESPN Pass Block / Pass Rush / Run Stop Win Rate, Next-Gen-
  //     Stats-Tracking): JEDER nicht ballfuehrende Spieler fuehrt in jedem Snap ein Duell
  //     PASSSCHUTZ (Block) gegen ABWEHR_PASS (Pass Rush) bzw. ABWEHR_LAUF (Run Stop). Das
  //     Duellergebnis entscheidet den Spielzug mit (Druck -> Sack/Fehlwurf, Laufluecke ->
  //     Yards vor Kontakt) und wird je Spieler als Note gebucht (PFF-artige Per-Snap-Note,
  //     halb realisiert, halb erwartet — dieselbe K3-Logik wie Hockeys xG).
  //  2. TACKLING / YARDS NACH KONTAKT (PFF "yards after contact", "missed tackles forced"):
  //     LAUFKRAFT des Traegers gegen ABWEHR_LAUF des Tacklers entscheidet, ob der erste
  //     Tackle sitzt; ein gebrochener Tackle bringt Zusatzyards und einen zweiten Tackler
  //     (Gang Tackling). Der Tackler bekommt Stopps (Tackle bis 2 Yards) gutgeschrieben,
  //     ein verpasster Tackle kostet.
  //  3. BALLSICHERHEIT als echter Kanal: Fumble bei JEDEM Kontakt (Lauf, Fang mit Tackle,
  //     Strip-Sack) gegen die Tackle-Wucht, dazu die Faenger-Haende im umkaempften Fang
  //     (contested catch / Drop-Rate). Ballbesitzwechsel bleibt selten (NFL ~1 Fumble je
  //     ~100 Beruehrungen).
  //  4. MONEY DOWNS (3./4. Versuch): TEAMGEIST (Nervenstaerke) des Ballfuehrers gegen den
  //     des direkten Gegenspielers verschiebt Yards/Fangchance, und wer einen 3./4. Versuch
  //     verwandelt (bzw. verhindert), bekommt die Konversion gutgeschrieben.
  //  Dazu AUSDAUER erstmals mit Live-Kanal: Ermuedung in den Linien-Duellen ab dem zweiten
  //  Viertel (Snap-Last, NFL-Rotationspraxis).
  // Alle Zahlen hier sind gegen den NFL-Korridor (scripts/miss-football-korridor.mjs) und die
  // Rangtreue (scripts/miss-alle-disziplinen.mjs) eingemessen, s. Doku Abschnitt 4.
  const FB_NFL={
    duellSkala:12,          // logistische Skala der Linien-Duelle, in Sub-Skill-Punkten
    ausdauerK:0.12,         // Ermuedung: +-Punkte je AUSDAUER-Punkt ueber/unter 50, voll im 4. Viertel
    // Lauf
    vorKontaktBasis:1.4, vorKontaktNetto:2.6,   // Yards vor Kontakt aus der Linie (netto -1..1)
    nachKontaktBasis:1.2, nachKontaktDiff:0.05, // Yards nach Kontakt, LAUFKRAFT-ABWEHR_LAUF
    laufStreu:6,
    bruchBasis:0.14, bruchDiff:0.006, bruchExtraMin:3, bruchExtraSpanne:9,
    fumbleBasis:0.018, fumbleDiff:0.0004, fumbleMin:0.003, fumbleMax:0.035,
    // Pass
    sackBasis:0.065, sackDruck:0.10, sackRusher:0.0008,
    stripBasis:0.08, stripDiff:0.002,
    fangBasis:0.06, fangDiff:0.0030, fangDruck:0.12,
    yacBasis:1.2, yacDiff:0.05, fangFumbleBasis:0.010, fangFumbleDiff:0.0002,
    // Money Downs
    clutchYards:0.04, clutchFang:0.0025,
    // Wertformel (feldspielWert, Football-Zweig)
    wLinie:1.0, wStop:0.4, wVerpasst:0.4, wKonv:1.0, wPD:0.5
  };
  const fbLogistisch=(d,s)=>1/(1+Math.exp(-d/s));
  const fbKlemme=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const fbGeldDown=(fb)=>!!fb&&fb.down>=3;
  // Ermuedung: wirkt erst ab dem 2. Viertel und wachsend (0 / 1/3 / 2/3 / 1), linear in
  // AUSDAUER um 50 — ein zaeher Spieler wird im Schlussviertel relativ staerker, ein Spieler
  // ohne Kondition relativ schwaecher. Nur in den Linien-Duellen, nirgends sonst.
  function fbDuellWert(u,skill){
    const v=(fsLive&&fsLive.viertel)||1;
    const last=Math.max(0,Math.min(3,v-1))/3;
    return u[skill]+last*((u.AUSDAUER||50)-50)*FB_NFL.ausdauerK-fbDsAbzug(u);   // 33-04: nach einem Streit benommen (sonst 0)
  }
  // LINIEN-DUELLE. `blocker` (Offense ohne Ballfuehrer/Passempfaenger) gegen `verteidiger`
  // (Defense ohne den direkt beteiligten Gegenspieler). max(nb,nd) Paare, die Paarung rotiert
  // je Snap deterministisch (kein Wurf) — wer in der Ueberzahl steht, bekommt ein Doppel-Team.
  function fbLinienDuelle(blocker,verteidiger,defSkill){
    const nb=blocker.length, nd=verteidiger.length;
    if(!nb||!nd)return {offAnteil:0.5,paare:0};
    const paare=Math.max(nb,nd), rot=(fsLive&&fsLive.fbSnapNr)||0;
    let offSiege=0;
    for(let k=0;k<paare;k++){
      const b=blocker[k%nb], d=verteidiger[(k+rot)%nd];
      const p=fbLogistisch(fbDuellWert(b,"PASSSCHUTZ")-fbDuellWert(d,defSkill),FB_NFL.duellSkala);
      const sieg=rr()<p;
      const note=0.5*(sieg?1:0)+0.5*p-0.5;
      b.fbLinie=(b.fbLinie||0)+note; d.fbLinie=(d.fbLinie||0)-note;
      if(sieg){ offSiege++; b.fbBlockSiege=(b.fbBlockSiege||0)+1; }
      else d.fbDruck=(d.fbDruck||0)+1;
    }
    return {offAnteil:offSiege/paare,paare};
  }
  function resolveLaufNfl(off,def,fb){
    const rusher=fkLos(off,"LAUFKRAFT");
    const tackler=fkLos(def,"ABWEHR_LAUF");
    const linie=fbLinienDuelle(off.filter(u=>u!==rusher),def.filter(u=>u!==tackler),"ABWEHR_LAUF");
    const netto=linie.offAnteil*2-1;
    const vorKontakt=FB_NFL.vorKontaktBasis+netto*FB_NFL.vorKontaktNetto;
    // FUMBLE beim ersten Kontakt: BALLSICHERHEIT des Traegers gegen die Tackle-Wucht.
    const pFumble=fbKlemme(FB_NFL.fumbleBasis+(tackler.ABWEHR_LAUF-rusher.BALLSICHERHEIT)*FB_NFL.fumbleDiff,
      FB_NFL.fumbleMin,FB_NFL.fumbleMax);
    if(rr()<pFumble)return {typ:"fumble",spieler:rusher,verteidiger:tackler,yards:Math.max(-2,Math.round(vorKontakt))};
    const diff=rusher.LAUFKRAFT-tackler.ABWEHR_LAUF;
    const clutch=fbGeldDown(fb)?(rusher.TEAMGEIST-tackler.TEAMGEIST)*FB_NFL.clutchYards:0;
    let yards=vorKontakt+FB_NFL.nachKontaktBasis+diff*FB_NFL.nachKontaktDiff+clutch+(rr()-0.5)*FB_NFL.laufStreu;
    // GEBROCHENER TACKLE: Zusatzyards, dann bringt ein zweiter Verteidiger den Traeger zu Boden.
    let endTackler=tackler, gebrochen=false;
    const pBruch=fbKlemme(FB_NFL.bruchBasis+diff*FB_NFL.bruchDiff,0.03,0.45);
    if(rr()<pBruch){
      gebrochen=true;
      yards+=FB_NFL.bruchExtraMin+rr()*FB_NFL.bruchExtraSpanne;
      const rest=def.filter(u=>u!==tackler);
      if(rest.length)endTackler=fkLos(rest,"ABWEHR_LAUF");
    }
    return {typ:"lauf",spieler:rusher,verteidiger:endTackler,erstTackler:tackler,gebrochen,
      yards:Math.round(Math.max(-4,yards))};
  }
  function fbLosReceiver(sp){
    return gewichtetesLosNach(sp,u=>Math.pow(Math.max(1,(u.TEAMGEIST+u.BALLSICHERHEIT)/2-LOS_NULLPUNKT),FK_LOS_KAPPA));
  }
  function resolvePassNfl(off,def,down,toGo,spielTyp,fb){
    const passer=fkLosPasser(off);
    const deckung=fkLos(def,"ABWEHR_PASS");
    if(fsFbLog){ fsFbLog.passerPgSum+=passer.PASSGENAUIGKEIT; fsFbLog.passerTgSum+=passer.TEAMGEIST; fsFbLog.passerN++; }
    const restOff=off.filter(u=>u!==passer);
    const receiver=restOff.length?fbLosReceiver(restOff):passer;
    const linie=fbLinienDuelle(off.filter(u=>u!==passer&&u!==receiver),def.filter(u=>u!==deckung),"ABWEHR_PASS");
    const druck=1-linie.offAnteil;
    const pSack=fbKlemme(FB_NFL.sackBasis+(druck-0.5)*FB_NFL.sackDruck+(deckung.ABWEHR_PASS-50)*FB_NFL.sackRusher,0.02,0.22);
    if(rr()<pSack){
      const yards=-Math.round(4+rr()*6);
      // STRIP-SACK: der Passer verliert den Ball beim Sack (BALLSICHERHEIT gegen Rusher).
      const pStrip=fbKlemme(FB_NFL.stripBasis+(deckung.ABWEHR_PASS-passer.BALLSICHERHEIT)*FB_NFL.stripDiff,0.02,0.18);
      if(rr()<pStrip)return {typ:"fumble",spieler:passer,verteidiger:deckung,yards,sackFumble:true};
      return {typ:"sack",spieler:passer,verteidiger:deckung,yards};
    }
    const tier=spielTyp==="screen"?"dunk":spielTyp==="tief"?"fern":waehleFootballTier(down,toGo);
    const clutch=fbGeldDown(fb)?(receiver.TEAMGEIST-deckung.TEAMGEIST)*FB_NFL.clutchFang:0;
    const chance=fbKlemme(steilerMake(lageBasisFuer(tier),skillTeilFuer(passer,tier),tier)
      +FB_NFL.fangBasis+(receiver.BALLSICHERHEIT-deckung.ABWEHR_PASS)*FB_NFL.fangDiff-(druck-0.5)*FB_NFL.fangDruck+clutch,0.02,0.97);
    const pInt=Math.max(0.008,Math.min(0.10,0.011+(deckung.ABWEHR_PASS-passer.PASSGENAUIGKEIT)*0.0008
      +(tier==="fern"?0.012:tier==="mit"?0.004:0)));
    if(rr()<pInt)return {typ:"interception",spieler:passer,receiver,verteidiger:deckung,tier};
    if(rr()<chance){
      const [lo,hi]=FK_TIER_YARDS[tier];
      const tackler=fkLos(def,"ABWEHR_LAUF");
      const yac=Math.max(0,FB_NFL.yacBasis+(receiver.LAUFKRAFT-tackler.ABWEHR_LAUF)*FB_NFL.yacDiff+(rr()-0.5)*3);
      const yards=Math.round(lo+rr()*(hi-lo)+yac);
      const pFF=fbKlemme(FB_NFL.fangFumbleBasis+(tackler.ABWEHR_LAUF-receiver.BALLSICHERHEIT)*FB_NFL.fangFumbleDiff,0.002,0.02);
      if(rr()<pFF)return {typ:"fumble",spieler:receiver,passer,verteidiger:tackler,yards,fangFumble:true,tier};
      return {typ:"komplett",spieler:passer,receiver,verteidiger:tackler,deckung,yards,tier};
    }
    return {typ:"incomplete",spieler:passer,receiver,verteidiger:deckung,tier};
  }

  // VORGAENGER-FASSUNG ENTFERNT (NFL-Runde 15.11.): bis hierher stand `resolveLauf(off,def)` —
  // ein einziges Duell Rusher (LAUFKRAFT-Los) gegen Run-Stopper (ABWEHR_LAUF-Los), Fumble-Basis
  // 0,032 je Lauf (weil Fumbles damals NUR aus Laeufen kamen), Yards-Mittel 4,0+diff*0,055.
  // Ersetzt durch resolveLaufNfl() oben (Linien-Duelle, Yards vor/nach Kontakt, gebrochene
  // Tackles, Fumbles bei jedem Kontakt). Kalibrierhistorie der alten Fassung: git log -p.
  // PASSTIEFE aus Down/Distance (nur fuer "kurz"/"mittel" ohne festen Spielzug-Namen —
  // "screen" und "tief" legen ihre Tiefe schon selbst fest, s. resolvePass).
  // DOWN JETZT VERDRAHTET (Opus-Review C.2, docs/design/football-gewichtheben-opus-
  // review.md): auf 3./4. Down muss der Quarterback an bzw. ueber die Distanzmarke
  // werfen, um ueberhaupt zu konvertieren ("distance to sticks", real gut belegtes
  // Play-Calling-Muster, s. Chris' Auftrag: "3rd/4th & long -> ... tiefere Routen") —
  // auf 1./2. Down ist ein kurzer Check-Down dagegen folgenlos, die alte, flachere
  // Verteilung bleibt dort unveraendert stehen. Jede Distanzstufe ruft auf 3./4. Down
  // die naechsttiefere Tier-Stufe deutlich haeufiger auf; die Verschiebung ist an keiner
  // Einzelquelle festgemacht (anders als der Lauf/Pass-Schnitt in waehlePlayCall), daher
  // bewusst moderat.
  function waehleFootballTier(down,toGo){
    const spaet=down>=3;
    if(toGo<=3)return rr()<(spaet?0.45:0.6)?"dunk":"nah";
    if(toGo<=7)return rr()<(spaet?0.35:0.55)?"nah":"mit";
    if(toGo<=12)return rr()<(spaet?0.30:0.5)?"mit":"fern";
    return rr()<(spaet?0.85:0.7)?"fern":"mit";
  }
  // ENGER GEFASST (Korridor-Fit gegen 7,1 Yards/Attempt, NFL 2024, Football-Plan A.1) —
  // die alten Spannen (bis fern:[14,34], Mitte 24 Yards) trieben Yards/Attempt auf 11-13
  // trotz einer schon realistischen Completion-Quote, weil "fern" ueber waehlePlayCall
  // ("tief") zu oft gerufen wurde UND selbst im Erfolgsfall zu lang ausfiel.
  const FK_TIER_YARDS={dunk:[0,4], nah:[2,7], mit:[5,12], fern:[9,20]};
  // VORGAENGER-FASSUNG ENTFERNT (NFL-Runde 15.11.): bis hierher stand `resolvePass(...)` —
  // Sack aus EINEM Duell ABWEHR_PASS gegen den PASSSCHUTZ des Passers selbst, Receiver-Los allein
  // ueber TEAMGEIST (der Kanal, der 52,7 % des mechanischen Gewichts trug), keine Fumbles im
  // Passspiel. Ersetzt durch resolvePassNfl() oben. Die Interception-Formel (Basis 0,011, s.
  // Korridor-Refit 10.09.) und FK_TIER_YARDS/waehleFootballTier sind unveraendert uebernommen.
  // FIELD GOAL: Stufentabelle nach Distanz statt eines linearen Fits — reales Vorbild
  // zengm `probFieldGoal` (Football-Plan A.3, aus echten NFL-Kicking-Daten abgeleitete
  // Stufen), hier als geglaettete Formel statt einer Yard-fuer-Yard-Tabelle. Die Distanz
  // bleibt die Haupt-Determinante, PLATZHALTER wie alles hier.
  // STUFENTABELLE GEGEN ECHTE NFL-2024-QUOTEN (WebSearch dieser Runde, nicht mehr die
  // aeltere zengm-Tabelle aus dem Rollout-Plan A.3 — moderne Kicker treffen deutlich
  // besser): 40-49 Yards 76,9 %, 50+ Yards 71,7 % (2024-Saison), Gesamtquote ueber alle
  // Distanzen ~85 %. Unter 40 Yards gibt es keine oeffentlich zitierte Einzelzahl aus
  // dieser Suche — dort mit der allgemein bekannten, seit Jahren stabilen NFL-Grössenordnung
  // (>95 % innerhalb 30 Yards) aufgefuellt, klar so gekennzeichnet.
  //
  // KICKER/PUNTER-SLOT (football-kickoff-slot-plan-14-10.md Abschnitt 3.3, Schritt 2 des
  // Plans — vorher stand hier "KEIN Kicker-Sub-Skill … heute kein Kicker-Slot bei sechs
  // Feldspielern", Football-Plan D, JETZT GEBAUT). Derselbe Grundmechanismus wie Hockeys
  // Torwart (TORWART_SLOTS/bestimmeTorwaerter() oben), aber OHNE dessen Zwangslaeufigkeit:
  // ein Kicker/Punter ist nicht strukturell Pflicht wie ein Torwart (Field Goal/Punt liefen
  // bis heute komplett ohne Spielerbezug) — deshalb KEIN PARADE-artiger Ruecfall auf den
  // "besten verfuegbaren" Spieler. Ohne explizite Manager-Zuweisung (`u.slotGesetzt`) bleibt
  // `bestimmeKicker` null, und resolveFieldgoal()/resolvePunt() rechnen dann BIT-IDENTISCH
  // zum alten Verhalten (kein Korrekturterm) — der No-Slot-Fall bricht nicht.
  //
  // Mit gesetztem Slot lesen beide Formeln `kicker.AUSDAUER` (Sub-Skill stamina 67/will 33,
  // REC.football.rezept weiter unten — bis heute OHNE jeden mechanischen Kanal, genau die
  // Luecke, die dieser Slot schliesst) als kleinen, additiven Korrekturterm UM die
  // distanzbasierte Grundchance (Field Goal) bzw. um die feste Netto-Distanz (Punt) —
  // Primärweg bleibt in beiden Faellen das Bestehende, AUSDAUER verschiebt nur graduell
  // (±4 Pp bei Field Goal, ±5 Yards bei Punt bei AUSDAUER 0/100 — Bandbreiten aus dem
  // Plandokument, "klein halten", Opus-Konzeptreview-Zitat dort).
  const KICKER_SLOTS=new Set(["kickerpunter","kicker","punter","specialteams"]);
  function bestimmeKicker(team){
    if(!team)return null;
    return team.find(u=>u.slotGesetzt&&u.slotId&&KICKER_SLOTS.has(u.slotId))||null;
  }
  const FG_AUSDAUER_KORREKTUR=0.0008;   // (AUSDAUER-50)*0,0008 -> ±4 Pp bei AUSDAUER 0/100
  const PUNT_AUSDAUER_KORREKTUR=0.1;    // (AUSDAUER-50)*0,1    -> ±5 Yards bei AUSDAUER 0/100
  function resolveFieldgoal(spot,kicker){
    const kickDistanz=spot+17;
    let chance;
    if(kickDistanz<30)chance=0.97;
    else if(kickDistanz<40)chance=0.93;
    else if(kickDistanz<50)chance=0.769;
    else chance=0.717;
    if(kicker)chance=Math.max(0.05,Math.min(0.99,chance+(kicker.AUSDAUER-50)*FG_AUSDAUER_KORREKTUR));
    return {typ:"fg",erfolg:rr()<chance,distanz:kickDistanz};
  }
  function resolvePunt(spot,netto,punter){
    const yards=punter?netto+(punter.AUSDAUER-50)*PUNT_AUSDAUER_KORREKTUR:netto;
    return {typ:"punt",spot,yards};
  }
  function loeseFootballZug(spielTyp,fb){
    const off=fbVmTeam(fb.side), def=fbVmTeam(1-fb.side);   // 33-06: ohne Ausgeschiedene
    if(spielTyp==="fg")return resolveFieldgoal(fb.spot,bestimmeKicker(off));
    if(spielTyp==="punt")return resolvePunt(fb.spot,fb.puntNetto,bestimmeKicker(off));
    if(spielTyp==="lauf")return resolveLaufNfl(off,def,fb);
    return resolvePassNfl(off,def,fb.down,fb.toGo,spielTyp,fb);
  }

  // VISUALISIERUNG DES ZUGS. Fuenf sichtbar unterschiedliche Ball-Bahnen statt einer
  // generischen Bewegung (Chris' Zusatzauftrag) — niedriger Lauf mit leichtem Schlenker,
  // ein SEHR flacher/kurzer Screen-Bogen, ansteigend hohe/lange Bogen fuer kurz/mittel/
  // tief (derselbe Parabel-Mechanismus wie Basketballs Freiwurf-Flug, nur mit anderer
  // Amplitude je Tiefe), ein kurzes Zurueckzucken beim Sack, ein hoher Kick-Bogen fuer
  // Field Goal/Punt. `s.ergebnis` steht schon fest (gewuerfelt beim Snap-Ende), hier wird
  // nur ENTHUELLT — dasselbe Muster wie Basketballs Freiwurf (treffer steht vor dem Flug).
  const FK_ZUG_DAUER={lauf:0.9,screen:0.8,kurz:0.9,mittel:1.1,tief:1.6,fg:1.3,punt:1.5};
  function animiereFootballZug(s,phase){
    const fb=fsLive.football, erg=s.ergebnis;
    if(!fb){ return; } // Serie kann waehrend "nach" schon durch eine neue ersetzt sein
    if(s.spielTyp==="fg"||s.spielTyp==="punt"){
      // FIELD-GOAL-ZIEL IST DIE TORLINIE, NICHT SPOT-17 (Fund aus dem Opus-Review,
      // docs/design/football-gewichtheben-opus-review.md C.1, dieselbe Fehlerklasse wie
      // der Pass-Fix in 60bad611): `spot` ist bereits "Yards bis zum GEGNERISCHEN Ziel"
      // (fkLosX-Kommentar, engine.js:5793) — 0 IST die Torlinie. Die alten 17 (Endzone +
      // Snap/Halter-Abstand) waren die BERECHNUNG der Kickdistanz in resolveFieldgoal()
      // (`spot+17`), keine zweite Distanz, die hier nochmal abgezogen werden muesste. Der
      // Ball flog dadurch bei jedem Field Goal 17 Yards VOR der Torlinie liegen (bei einem
      // typischen 47-Yard-Versuch aus spot=30 also bis spot=13 statt spot=0) — unabhaengig
      // vom Ausgang. resolveFieldgoal() traegt Erfolg/Distanz separat in `erg`;
      // vollziehFootballErgebnis() liest bei typ:"fg" weder zielSpot noch erg.yards, also
      // ist dies reine Sichtkorrektur ohne Wirkung auf Punktestand/Down/Distance.
      const zielSpot=s.spielTyp==="fg"?0:Math.max(1,fb.spot-fb.puntNetto);
      const zielX=fkLosX(fb.side,zielSpot);
      // MOMENTUM AUS DEM SCHON AUFGELOESTEN AUSGANG (Klasse-A-Slice, football-kickoff-
      // slot-plan-14-10.md Schritt 1, K5-Konzept Abschnitt 3.5/6): `s.vizKickHoch`/
      // `s.vizKickDauer` werden beim Betreten der "zug"-Stufe EINMAL aus `erg.distanz`
      // (Field Goal) bzw. `erg.yards` (Punt) abgeleitet — denselben Feldern, die
      // resolveFieldgoal()/resolvePunt() schon zurueckgeben, kein zweiter Wurf. Fallback auf
      // die alten festen Werte, falls die Felder (z. B. in einer aelteren Messsonde) fehlen.
      const hoch=Math.sin(phase*Math.PI)*(s.vizKickHoch!=null?s.vizKickHoch:(s.spielTyp==="fg"?46:60));
      // VIZ-SNAP-URSPRUNG statt fixer Line-of-Scrimmage-Koordinate (Schritt 1, Punkt 1):
      // der Kick startet dort, wo die Formation den Holder/Punter tatsaechlich zeichnet
      // (Slot 0, s. starteSnap), nicht an s.losX.
      fsBall={sichtbar:true,x:s.vizSnapX+(zielX-s.vizSnapX)*phase,y:s.vizSnapY-hoch,traegerId:null};
      return;
    }
    if(erg.typ==="sack"){
      fsBall={sichtbar:true,x:s.vizSnapX-s.zumFeld*12*Math.min(1,phase*2),y:s.vizSnapY,traegerId:erg.spieler.id};
      return;
    }
    // SICHTBARE WURFWEITE AUCH BEI UNVOLLSTAENDIG/INTERCEPTION (Fund dieser Runde,
    // docs/design/football-zufriedenstellend.md, Playwright-Sichtpruefung nach der
    // Rezept-Kalibrierung): `erg.yards` ist bei "incomplete"/"interception" undefined
    // (kein realer Raumgewinn — vollziehFootballErgebnis oben liest bei beiden Typen
    // NIE erg.yards, diese Zeile hier wirkt also NUR auf die Animation, nicht auf
    // Down/Distance/Punktestand). Ohne Fallback flog der Ball dadurch bei JEDEM
    // unvollstaendigen oder abgefangenen Pass nur bis zur Line of Scrimmage und wieder
    // zurueck, UNABHAENGIG von der angesagten Tiefe (dunk/nah/mit/fern) — ein als "tief"
    // angesagter, dann unvollstaendiger Pass sah optisch nicht anders aus als gar kein
    // Wurf. Fallback: die Tier-Mitte aus FK_TIER_YARDS, damit ein unvollstaendiger
    // tiefer Pass auch sichtbar tief fliegt, bevor er zu Boden faellt bzw. abgefangen wird.
    const sichtYards=erg.yards!=null?erg.yards
      :(erg.tier&&FK_TIER_YARDS[erg.tier]?(FK_TIER_YARDS[erg.tier][0]+FK_TIER_YARDS[erg.tier][1])/2:0);
    const zielSpot=Math.max(0,Math.min(100,fb.spot-sichtYards));
    const zielX=fkLosX(fb.side,zielSpot);
    if(s.spielTyp==="lauf"){
      fsBall={sichtbar:true,x:s.vizSnapX+(zielX-s.vizSnapX)*phase,
        y:s.vizSnapY+Math.sin(phase*Math.PI*3)*12,traegerId:erg.spieler.id};
      return;
    }
    // Pass: parabolischer Flug, Amplitude waechst mit der Tiefe (screen sehr flach, tief
    // hoch und lang) — beim Sack schon oben behandelt, bleibt hier immer ein echter Wurf.
    const flugHoch=s.spielTyp==="tief"?70:s.spielTyp==="mittel"?46:s.spielTyp==="kurz"?30:16;
    // VIZ-SNAP-URSPRUNG statt s.losX (Schritt 1, Punkt 1): der Wurf startet am gezeichneten
    // QB-/Center-Platz (Slot 0), "screen" bleibt relativ dazu leicht zurueckversetzt.
    const startY=s.vizSnapY+(s.spielTyp==="screen"?-26:0); // Screen: erst leicht zurueck zum Receiver hinter der Line
    fsBall={sichtbar:true,x:s.vizSnapX+(zielX-s.vizSnapX)*phase,y:startY-Math.sin(phase*Math.PI)*flugHoch,
      traegerId:(phase>=0.96&&erg.typ==="komplett")?erg.receiver.id:null};
  }

  // BEWEGUNG DER SPIELER WAEHREND DES ZUGS (Chris, 06.09., woertlich: "football bewegt
  // sich nicht dynamisch ... es wird nciht geblockt, keiner bewegt sich keiner veruscht
  // zu tacklen ... dass sich bewegt wird wie bei basketball aiuch mit
  // kollisionsabfragen"). Nachgemessen (Playwright-Screenshots ueber 35s realer Spielzeit,
  // s. PR-Bericht): `bewegeSpielerLive`s `stehtStill`-Zweig (s.u.) hielt bislang ALLE
  // zwoelf Spieler fuer die GESAMTE Snap-bis-Ergebnis-Dauer (Formation- UND Zug- UND
  // Nachlauf-Teilphase) hart auf ihrer Formationsposition fest — nur der Ball bewegte
  // sich (animiereFootballZug oben). Das war beim Migrations-Fix (football-live-
  // migration.md Abschnitt 7) eine bewusste Entscheidung GEGEN den Klumpen-Bug (Spieler
  // liefen quer ueber ein neues, weit entferntes Line-of-Scrimmage-Ziel und kamen nie an,
  // bevor der naechste Snap schon wieder umzog) — sie hat aber jede Bewegung mitgenommen,
  // nicht nur den einen problematischen Sprint zwischen zwei Downs.
  //
  // FIX: die Formationsposition bleibt in der "formation"-Teilphase (0,9s Standbild vor
  // dem Snap) weiter hart — das verhindert weiterhin den Klumpen. Waehrend "zug" (die
  // eigentliche Ausfuehrung) und "nach" (Ergebnis-Anzeige, haelt die "zug"-Endposition)
  // bekommen die am jeweiligen Spielzug beteiligten Spieler jetzt ein echtes, sich
  // bewegendes Ziel, das ueber DENSELBEN tempoPx-Schrittmechanismus wie Basketball
  // (bewegeSpielerLive weiter unten, "TEMPO statt Lerp") angelaufen wird — keine zweite
  // Bewegungs-Infrastruktur, exakt die, die Chris als Vorbild nennt.
  //
  // WER BEKOMMT EIN ZIEL: der Ballfuehrer/Passempfaenger laeuft zum selben sichtYards-/
  // zielSpot-Fallback wie animiereFootballZug oben (Ball und Laeufer/Receiver kommen also
  // sichtbar am selben Punkt an). Der fuer die Erfolgsformel gezogene Gegenspieler
  // (`erg.verteidiger`, jetzt an resolveLauf/resolvePass zusaetzlich durchgereicht, s.
  // dort) folgt ihm hinterher und erreicht ihn am Ende der Animation — der sichtbare
  // Tackle-/Deckungs-Versuch. ALLE UEBRIGEN acht Spieler (die an diesem einen Zug nicht
  // direkt beteiligten Linemen/Receiver/Defensive Backs) bekommen eine kleine,
  // GEGENSEITIGE Bewegung aufeinander zu (fkEngageZiel, nach Formationsindex gepaart) —
  // eine sichtbare Kollision/Blockade-Andeutung, ausdruecklich KEIN vollstaendiger
  // Block-Assignment-Nachbau (der waere ein eigenes, deutlich groesseres Vorhaben, s.
  // PR-Bericht). Rein optisch: keine dieser Funktionen wird von resolveLauf/resolvePass/
  // vollziehFootballErgebnis GELESEN — Yards, Wahrscheinlichkeiten, Punktestand und damit
  // die Rangtreue sind unveraendert (gemessen, s. PR-Bericht).
  const FK_ENGAGE_ANTEIL=0.35, FK_ENGAGE_TEMPO=4;
  // Gegenspieler nach FORMATIONS-INDEX gepaart (dieselbe Reihenfolge, mit der starteSnap
  // Slots vergibt) — deterministisch, ohne eine zweite Zuteilung/einen zweiten rr()-Zug.
  function fkGegenpart(u){
    const fb=fsLive.football; if(!fb)return null;
    const offTeam=FSTEAM[fb.side], defTeam=FSTEAM[1-fb.side];
    const eigen=u.side===fb.side?offTeam:defTeam, gegner=u.side===fb.side?defTeam:offTeam;
    const idx=eigen.indexOf(u);
    if(idx<0||!gegner.length)return null;
    return gegner[idx%gegner.length];
  }
  function fkEngageZiel(u,s,phase){
    const p=s.plaetze[u.id]; if(!p)return null;
    const gegner=fkGegenpart(u), po=gegner&&s.plaetze[gegner.id];
    if(!po)return null;
    const anteil=Math.min(1,phase*FK_ENGAGE_TEMPO)*FK_ENGAGE_ANTEIL;
    return {x:p.x+(po.x-p.x)*anteil, y:p.y+(po.y-p.y)*anteil};
  }
  // Derselbe sichtYards-/zielSpot-Fallback wie animiereFootballZug (Duplikat statt
  // Refaktor: animiereFootballZug ist bereits sichtgeprueft/gemessen, s. football-
  // zufriedenstellend.md Abschnitt 4 — hier absichtlich unangetastet gelassen).
  function fkZugZielX(fb,erg){
    const sichtYards=erg.yards!=null?erg.yards
      :(erg.tier&&FK_TIER_YARDS[erg.tier]?(FK_TIER_YARDS[erg.tier][0]+FK_TIER_YARDS[erg.tier][1])/2:0);
    const zielSpot=Math.max(0,Math.min(100,fb.spot-sichtYards));
    return fkLosX(fb.side,zielSpot);
  }
  function fkZugPosition(u,s,phase){
    const fb=fsLive.football, erg=s.ergebnis;
    if(!fb||!erg)return null;
    const p=s.plaetze[u.id]; if(!p)return null;
    if(fbVmRaus(u))return p;
    if(s.spielTyp==="fg"||s.spielTyp==="punt")return fkEngageZiel(u,s,phase); // Schutzformation, kein Ballfuehrer
    if(erg.typ==="sack"){
      const zx=s.losX-s.zumFeld*12*Math.min(1,phase*2);
      if(u===erg.spieler)return {x:zx,y:H/2};
      if(erg.verteidiger&&u===erg.verteidiger)return {x:p.x+(zx-p.x)*phase,y:p.y+(H/2-p.y)*phase};
      return fkEngageZiel(u,s,phase);
    }
    const zielX=fkZugZielX(fb,erg);
    if(s.spielTyp==="lauf"){
      const ziel={x:p.x+(zielX-p.x)*phase,y:H/2+Math.sin(phase*Math.PI*3)*12};
      if(u===erg.spieler)return ziel;
      if(erg.verteidiger&&u===erg.verteidiger)return {x:p.x+(ziel.x-p.x)*phase,y:p.y+(ziel.y-p.y)*phase};
      return fkEngageZiel(u,s,phase);
    }
    // Pass (komplett/incomplete/interception): Ziel- UND Deckungsspieler laufen zur
    // Landestelle (derselbe zielX-Fallback wie der Ball).
    if(erg.receiver&&u===erg.receiver)return {x:p.x+(zielX-p.x)*phase,y:H/2};
    if(erg.verteidiger&&u===erg.verteidiger)return {x:p.x+(zielX-p.x)*phase,y:p.y+(H/2-p.y)*phase};
    return fkEngageZiel(u,s,phase);
  }

  // ANWENDUNG DES ERGEBNISSES — hier erst mutiert Punktestand/Down/Distance/Spot, am
  // Ende der Zug-Animation (dasselbe "gewuerfelt frueh, angewendet spaet"-Muster wie
  // Basketballs Freiwurf). `fkNaechsterSpot` traegt einen Feldstand ueber einen
  // Possession-Wechsel hinweg zu beginneFootballSerie() (s. dort) — ein Modul-State statt
  // eines neuen naechsterAngriff()-Parameters, weil naechsterAngriff() generisch fuer alle
  // vier Feldspiel-Disziplinen bleiben soll.
  let fkNaechsterSpot=null;

  // F1 -- EPA STATT YARDS (Fable-Ideen-Runde 30.09., docs/design/fable-ideen-feldspiel-
  // 30-09.md Abschnitt 4, "die Football-Fassung von K3"). `feldspielWert()` bucht Football
  // bisher ausschliesslich Yards (passYards/25+laufYards/10+fangYards/10) -- ein 5-Yard-Lauf
  // bei 3rd&4 (rettet die Serie) zaehlt exakt gleich viel wie derselbe Lauf bei 3rd&12
  // (bringt nichts). EPA (Expected Points Added) macht genau diesen Unterschied sichtbar:
  // EP(Zustand) ist die GEMESSENE mittlere Folge-Punktzahl (wer auch immer als naechstes
  // trifft, aus Sicht der Seite, die GERADE den Ball haelt) fuer (Down, Distanzklasse,
  // Feldstand in Zehnerschritten) -- aus dem EIGENEN Motor gezogen (scripts/messe-football-
  // epa-tabelle.mjs, 240 Spiele, dieselbe Ehrlichkeit wie `kurve.skillMittel`), KEINE echte
  // NFL-Tabelle. `FOOTBALL_EP_TABELLE` ist die feine Stufe (down|distanzklasse|zehner),
  // `FOOTBALL_EP_TABELLE_GROB` der Rueckfall nur nach Feldstand (fuer Zellen, die in 240
  // Spielen zu selten besucht wurden, um einen eigenen Mittelwert zu tragen -- v.a. 4th
  // Down bei kurzer Distanz tief im eigenen Feld).
  // GEZOGEN, NICHT ERFUNDEN (scripts/messe-football-epa-tabelle.mjs, 240 Spiele, 26821
  // Snaps, 1411 Punktgewinne, Standard-EPA-Methodik "naechster Punkt im Spiel", s. dortiger
  // Kopfkommentar). `FOOTBALL_EP_TABELLE` ist die Feinzelle (down|distanzklasse|zehner, 102
  // von 120 moeglichen Zellen mit >=25 Besuchen), `FOOTBALL_EP_TABELLE_GROB` der Rueckfall
  // nur nach Feldstand (alle zehn Zehner-Zellen besetzt) fuer die restlichen, zu seltenen
  // Kombinationen (v.a. "1st & mittel", das strukturell kaum vorkommt, weil toGo im 1.
  // Versuch immer min(10,spot) ist). Neu ziehen, wenn sich Rezept/Korridor spuerbar
  // verschieben -- derselbe Pflegehinweis wie bei `kurve.skillMittel`.
  const FOOTBALL_EP_TABELLE={"1|lang|70":1.03,"2|mittel|70":1.21,"3|kurz|60":1.2,"1|lang|60":1.86,"2|kurz|50":2.69,"1|lang|40":3.15,"2|lang|40":2.88,"3|lang|40":1.87,"4|lang|40":0.43,"1|lang|90":-0.66,"2|mittel|80":0.8,"3|kurz|80":-0.64,"2|lang|70":0.7,"3|kurz|70":0.82,"3|lang|60":0.41,"1|lang|50":2.49,"2|lang|50":1.81,"3|mittel|50":1.67,"4|mittel|50":-0.72,"1|lang|80":0.3,"3|mittel|80":-0.43,"1|lang|30":3.86,"2|lang|30":3.14,"1|lang|10":5.43,"2|lang|10":5.12,"3|mittel|10":4.16,"4|kurz|0":2.6,"2|lang|90":-1.63,"2|kurz|40":3.04,"1|lang|20":4.51,"3|lang|70":-0.27,"4|lang|70":-1.83,"2|lang|20":4.01,"4|kurz|10":2.71,"2|mittel|50":2.09,"2|mittel|40":3.08,"3|mittel|40":2.48,"4|mittel|40":1,"2|kurz|80":1.3,"2|kurz|70":-0.27,"3|mittel|60":1.14,"2|lang|60":1.14,"2|mittel|10":4.86,"3|mittel|70":0.37,"1|lang|0":5.85,"3|kurz|40":3.19,"4|kurz|40":1.76,"2|kurz|30":3.41,"3|kurz|20":3.88,"2|mittel|60":1.49,"2|kurz|0":6.26,"3|kurz|0":5.86,"3|kurz|50":2.11,"2|mittel|20":4.59,"1|mittel|0":6.4,"4|kurz|70":-0.27,"2|kurz|20":4.45,"2|kurz|10":5.34,"3|lang|20":3.27,"3|kurz|10":4.78,"3|lang|10":4.23,"1|kurz|0":6.58,"2|kurz|60":1.62,"3|lang|30":2.41,"4|lang|30":1.19,"2|mittel|90":-0.39,"2|mittel|0":5.99,"3|lang|50":1.26,"4|lang|60":-1.16,"2|lang|0":4.75,"2|mittel|30":3.44,"4|kurz|20":1.76,"3|kurz|30":3.69,"4|kurz|30":2.36,"4|lang|10":2.91,"3|mittel|0":4.76,"4|mittel|0":3,"3|lang|90":-3.77,"3|mittel|30":2.63,"4|mittel|30":1.2,"4|kurz|60":-0.29,"4|mittel|20":1.44,"4|kurz|50":1.1,"3|mittel|20":3.6,"2|lang|80":-0.48,"3|lang|80":-1.24,"4|lang|50":0.04,"4|lang|90":-3.55,"4|lang|20":2.13,"4|mittel|60":-0.49,"4|mittel|70":-1.68,"4|lang|80":-2.17,"3|mittel|90":-0.71,"4|mittel|10":3.11};
  const FOOTBALL_EP_TABELLE_GROB={"0":5.76,"10":4.93,"20":4.02,"30":3.31,"40":2.78,"50":2,"60":1.31,"70":0.65,"80":-0.31,"90":-1.34};
  function footballEpDistanzklasse(toGo){ return toGo<=3?"kurz":toGo<=7?"mittel":"lang"; }
  function footballEpZehner(spot){ return Math.max(0,Math.min(90,Math.floor(spot/10)*10)); }
  function footballEpVon(down,toGo,spot){
    const d=Math.max(1,Math.min(4,down)), z=footballEpZehner(spot);
    const key=d+"|"+footballEpDistanzklasse(toGo)+"|"+z;
    if(FOOTBALL_EP_TABELLE[key]!=null)return FOOTBALL_EP_TABELLE[key];
    if(FOOTBALL_EP_TABELLE_GROB[z]!=null)return FOOTBALL_EP_TABELLE_GROB[z];
    return 0; // nie erreicht, wenn die Tabelle alle zehn Zehner-Zellen traegt (s. Messsonde)
  }
  // SPLIT PASSER/RECEIVER NACH DEMSELBEN VERHAELTNIS, DAS HEUTE YARDS TEILT (Auftrag F1):
  // feldspielWert() bucht passYards/25 gegen fangYards/10 -- ein Receiver-Yard zaehlt 2,5x
  // so viel wie ein Passer-Yard. Dieselbe Quote auf die Offense-EPA eines kompletten Passes.
  const FB_EPA_RECEIVER_ANTEIL=(1/10)/((1/25)+(1/10));   // 0,7143
  const FB_EPA_PASSER_ANTEIL=1-FB_EPA_RECEIVER_ANTEIL;    // 0,2857
  // AKTUELL UNGENUTZT (Review-Auflage PR #1149): war als Gewicht fuer eine EPA-Spalte in
  // feldspielWert() gedacht, falls F1 doch verdrahtet wird. F1 wurde nach Messung verworfen
  // (s. feldspielWert()s Football-Zweig und docs/design/feldspiel-rezeptrunde-f1-b1-
  // umsetzung-03-10.md) -- diese Konstante wird von keiner Wertformel gelesen. Stehen
  // gelassen als Parameter fuer eine moegliche spaetere additive (nicht ersetzende) Variante.
  const FB_EPA_GEWICHT=1.0;
  function footballDownWeiter(fb,yards,traeger){
    // MESSPUNKT + PRODUKTIONSBUCHUNG IN EINEM: `fb.down/toGo/spot` sind hier noch der
    // Zustand VOR diesem Spielzug (footballDownWeiter mutiert sie erst unten) -- exakt die
    // Groesse, die die Messsonde (starteSnap, s. dort) fuer DIESELBE Momentaufnahme braucht.
    const epVorher=footballEpVon(fb.down,fb.toGo,fb.spot);
    const neuerSpot=Math.max(0,Math.min(100,fb.spot-yards));
    if(neuerSpot<=0){
      if(traeger)traeger.punkte+=6;
      fsPunkte[fb.side]+=6;
      feed(fb.side,(traeger?traeger.n:"")+" — TOUCHDOWN!",true,
        traeger?waehleCaption(CAPTION_TOUCHDOWN,traeger.n):undefined,"touchdown");
      schwebe({x:0,y:0,txt:"TOUCHDOWN!",life:1.7,crit:true,_gross:true,_spieler:traeger&&traeger.id});
      // Der Football-Motor kennt keine Fouls: der Schiri hebt beim Touchdown den Arm (reale Torsignal-Geste).
      if(traeger)schiriPfeift(traeger,null,{still:true});
      logZug(fb.side,"treffer",{spieler:traeger,punkte:6});
      // F1-MESSPUNKT: der real erzielte Punktwert dieses Zugs (6 oder 7) ist die EP-
      // Entsprechung eines "naechsten Treffers" mit Index 0 -- derselbe Zug, der den
      // Zustand aufgeloest hat, s. Kopfkommentar der Messsonde zu `epaScores`.
      let fbPunkteGesamt=6;
      if(rr()<FB().live.downs.xpQuote){ fsPunkte[fb.side]+=1; feedEreignis(fb.side,"Extra-Punkt ist gut."); fbPunkteGesamt=7; }
      if(fsFbLog){
        fsFbLog.tds++;
        if(fsFbLog.epaZustaende)fsFbLog.epaScores.push({idx:fsFbLog.epaZustaende.length-1,side:fb.side,punkte:fbPunkteGesamt});
      }
      fsLive.football=null; naechsterAngriff(1-fb.side);
      return fbPunkteGesamt-epVorher;
    }
    const neuesToGo=fb.toGo-yards;
    if(neuesToGo<=0){
      feed(fb.side,"Erster Versuch!");
      fb.down=1; fb.spot=neuerSpot; fb.toGo=Math.min(10,neuerSpot);
      return footballEpVon(fb.down,fb.toGo,fb.spot)-epVorher;
    }
    fb.spot=neuerSpot; fb.toGo=Math.min(neuesToGo,neuerSpot); fb.down++;
    if(fb.down>fb.max){
      feedEreignis(fb.side,"Turnover on Downs.");
      const spotGegner=100-neuerSpot;
      fkNaechsterSpot=spotGegner; fsLive.football=null; naechsterAngriff(1-fb.side);
      return -footballEpVon(1,Math.min(10,spotGegner),spotGegner)-epVorher;
    }
    return footballEpVon(fb.down,fb.toGo,fb.spot)-epVorher;
  }
  // MONEY-DOWN-KONVERSION (NFL-Runde, s. FB_NFL): auf 3./4. Versuch wird gebucht, wer die
  // Serie am Leben haelt (Raumgewinn >= Distanz) bzw. wer sie beendet. Rein buchhalterisch,
  // kein Wurf; MUSS vor footballDownWeiter() laufen, das fb.down/toGo veraendert.
  function fbKonversion(fb,yards,traeger,verteidiger){
    if(!fbGeldDown(fb))return;
    if(yards>=fb.toGo){ if(traeger)traeger.fbKonv=(traeger.fbKonv||0)+1; }
    else if(verteidiger)verteidiger.fbKonv=(verteidiger.fbKonv||0)+1;
  }
  function vollziehFootballErgebnis(erg,fb){
    const off=fbVmTeam(fb.side), def=fbVmTeam(1-fb.side);
    if(erg.typ==="fg"){
      if(erg.erfolg){
        fsPunkte[fb.side]+=3;
        feed(fb.side,"Field Goal von "+Math.round(erg.distanz)+" Yards ist gut — drei Punkte!",true,undefined,"fieldGoal");
        schwebe({x:0,y:0,txt:"FIELD GOAL!",life:1.4,crit:true,_gross:true});
        // KEIN Kicker-Slot (Football-Plan D) — logZug() BRAUCHT trotzdem einen echten
        // Spieler (die Boxscore-Sonde liest e.spieler.id ungeprueft, s.
        // scripts/miss-feldspiel-rangtreue.mjs), deshalb ein symbolischer Namenstraeger
        // ohne mechanische Wirkung (der Punktestand haengt allein an fsPunkte oben).
        const fgSpieler=fkLos(off,"PASSGENAUIGKEIT");
        logZug(fb.side,"treffer",{spieler:fgSpieler,punkte:3});
        schiriPfeift(fgSpieler,null,{still:true});
        if(fsFbLog){
          fsFbLog.fgAtt++; fsFbLog.fgMade++;
          // F1-MESSPUNKT: ein Field Goal ist ein realer Punktgewinn wie ein Touchdown (s.
          // footballDownWeiter) -- ohne ihn wuerde die EP-Tabelle die vielen Drives, die in
          // einem Field Goal statt einem Touchdown enden, als "nie bepunktet" verbuchen und
          // den Feldstand vor dem gegnerischen Ziel systematisch unterschaetzen. KEINE
          // Produktions-EPA-Gutschrift an den symbolischen Namenstraeger (s. Kommentar oben
          // "ohne mechanische Wirkung") -- nur die Messsonde liest `epaScores`.
          fsFbLog.epaScores.push({idx:fsFbLog.epaZustaende.length-1,side:fb.side,punkte:3});
        }
        fsLive.football=null; naechsterAngriff(1-fb.side);
      } else {
        feedEreignis(fb.side,"Field-Goal-Versuch von "+Math.round(erg.distanz)+" Yards verfehlt.");
        if(fsFbLog)fsFbLog.fgAtt++;
        fkNaechsterSpot=100-fb.spot; fsLive.football=null; naechsterAngriff(1-fb.side);
      }
      return;
    }
    if(erg.typ==="punt"){
      // F1 -- FELDPOSITIONS-EPA AUF DEN PUNTER (Auftrag, "entsteht von selbst"). KEIN
      // fkLos()-Zug hier: fkLos() wuerfelt (gewichtetesLosNach()), und ein zusaetzlicher
      // rr()-Aufruf an dieser Stelle wuerde die komplette restliche Zufallsfolge des Spiels
      // verschieben -- genau die Kaskade, vor der CLAUDE.md warnt (Zoneneintritt-Lehre).
      // Stattdessen eine DETERMINISTISCHE Auswahl (groesste PASSGENAUIGKEIT im Kader) ohne
      // jeden Wurf -- derselbe symbolische Namenstraeger-Gedanke wie beim Field Goal oben,
      // nur ohne dessen rr()-Kosten (die dort schon vor dieser Aenderung bestanden).
      const epVorher=footballEpVon(fb.down,fb.toGo,fb.spot);
      const spotGegner=100-Math.max(1,fb.spot-erg.yards);
      const epNachher=-footballEpVon(1,Math.min(10,spotGegner),spotGegner);
      const punter=off.reduce((a,b)=>b.PASSGENAUIGKEIT>a.PASSGENAUIGKEIT?b:a,off[0]);
      punter.epa=(punter.epa||0)+(epNachher-epVorher);
      feed(fb.side,"Punt — Ballwechsel.");
      if(fsFbLog)fsFbLog.punts++;
      fkNaechsterSpot=spotGegner;
      fsLive.football=null; naechsterAngriff(1-fb.side);
      return;
    }
    if(erg.typ==="sack"){
      fbKonversion(fb,erg.yards,null,erg.verteidiger);
      erg.spieler.passYards+=erg.yards; erg.verteidiger.bloecke++;
      if(fsFbLog)fsFbLog.sacks++;
      feed(erg.verteidiger.side,erg.verteidiger.n+" sackt "+erg.spieler.n+" — "+FB().wortBlock+"!",true,undefined,"sack");
      schwebe({x:0,y:0,txt:FB().wortBlock.toUpperCase()+"!",life:1.1,crit:true,_def:true,_spieler:erg.verteidiger.id});
      logZug(erg.verteidiger.side,"block",{verteidiger:erg.verteidiger,spieler:erg.spieler});
      // F1: der Sacker ("Rusher") bekommt die NEGATIVE Offense-EPA dieses Zugs als
      // Defensiv-Gutschrift (Auftrag) -- additiv zu `bloecke*1.0` in feldspielWert(), kein
      // Ersatz dafuer. Der Passer bekommt hier bewusst KEINE EPA (ein Sack ist fuer ihn
      // schon ueber `passYards` negativ, s. Zeile oben).
      const offenseEpa=footballDownWeiter(fb,erg.yards);
      erg.verteidiger.epa=(erg.verteidiger.epa||0)-offenseEpa;
      return;
    }
    if(erg.typ==="fumble"){
      // NFL-RUNDE: drei Herkuenfte. Lauf-Fumble (wie bisher), Fang-Fumble (Pass war komplett,
      // der Receiver verliert den Ball beim Tackle — Passer/Receiver behalten Yards und
      // Completion) und Strip-Sack (zaehlt als Sack fuer den Rusher).
      if(erg.fangFumble){
        erg.passer.passYards+=erg.yards; erg.passer.assists++; erg.spieler.fangYards+=erg.yards;
        erg.spieler.verluste++;
        if(fsFbLog){ fsFbLog.fumbles++; fsFbLog.passAtt++; fsFbLog.passComp++; }
      } else if(erg.sackFumble){
        erg.spieler.passYards+=erg.yards; erg.spieler.verluste++; erg.verteidiger.bloecke++;
        if(fsFbLog){ fsFbLog.fumbles++; fsFbLog.sacks++; }
      } else {
        erg.spieler.laufYards+=erg.yards; erg.spieler.verluste++;
        if(fsFbLog){ fsFbLog.fumbles++; fsFbLog.rushAtt++; }
      }
      const gewinntDef=rr()<0.58; // real ~55-60% aller Fumbles landen bei der Defense
      if(fsFbLog&&gewinntDef)fsFbLog.fumblesLost++;
      const recover=gewinntDef?fkLos(def,"ABWEHR_LAUF"):fkLos(off,"BALLSICHERHEIT");
      recover.rebounds++;
      feed(recover.side,erg.spieler.n+" verliert den Ball — "+recover.n+" mit der "+FB().wortRebound+"!",true,undefined,"fumble");
      schwebe({x:0,y:0,txt:"FUMBLE!",life:1.2,crit:true,_spieler:erg.spieler.id});
      logZug(recover.side,"steal",{verteidiger:recover,spieler:erg.spieler});
      // BUG GEFUNDEN UND BEHOBEN (Rezept-Feinkalibrierung, docs/design/football-rezept-
      // kalibrierung.md): kein `traeger` uebergeben, wenn die OFFENSE ihren eigenen
      // Fumble selbst zurueckholt. Erreichte `erg.yards` dabei zufaellig genau den Rest
      // bis zur Torlinie (spot-yards<=0), loeste footballDownWeiter() die TOUCHDOWN-
      // Verzweigung MIT `traeger===undefined` aus — logZug() schrieb ein "treffer"-
      // Ereignis ganz ohne e.spieler, und jede Sonde, die e.spieler.id liest (u.a.
      // scripts/miss-feldspiel-rangtreue.mjs, feldspielProbe), stuerzte darauf ab. Beim
      // ersten Kalibrierungslauf mit angehobenem `steil` bei n=24 reproduzierbar
      // getroffen. Der Recoverer IST ab diesem Moment real der Ballfuehrer — genau der,
      // den footballDownWeiter fuer Punktegutschrift und Feed-Text braucht.
      if(!gewinntDef){ footballDownWeiter(fb,erg.yards,recover); return; }
      fkNaechsterSpot=100-Math.max(0,fb.spot-erg.yards); fsLive.football=null; naechsterAngriff(1-fb.side);
      return;
    }
    if(erg.typ==="interception"){
      fbKonversion(fb,-99,null,erg.verteidiger);
      erg.spieler.verluste++; erg.verteidiger.steals++;
      if(fsFbLog){ fsFbLog.passAtt++; fsFbLog.passInt++; }
      feed(erg.verteidiger.side,erg.verteidiger.n+" fängt den Pass ab — Interception!",true,undefined,"interception");
      schwebe({x:0,y:0,txt:"INTERCEPTION!",life:1.3,crit:true,_def:true,_spieler:erg.verteidiger.id});
      logZug(erg.verteidiger.side,"steal",{verteidiger:erg.verteidiger,spieler:erg.spieler});
      // F1: der Interceptor bekommt die negative Offense-EPA (Auftrag) -- additiv zu
      // `steals*2.0` in feldspielWert(). `fb.down/toGo/spot` sind hier noch unmutiert
      // (dieser Zweig ruft footballDownWeiter() nie auf), exakt der Zustand, den die
      // Messsonde fuer denselben Snap in starteSnap() festgehalten hat.
      const epVorher=footballEpVon(fb.down,fb.toGo,fb.spot);
      const spotGegner=100-fb.spot;
      const epNachher=-footballEpVon(1,Math.min(10,spotGegner),spotGegner);
      erg.verteidiger.epa=(erg.verteidiger.epa||0)-(epNachher-epVorher);
      fkNaechsterSpot=spotGegner; fsLive.football=null; naechsterAngriff(1-fb.side);
      return;
    }
    if(erg.typ==="incomplete"){
      if(fsFbLog)fsFbLog.passAtt++;
      // NFL-RUNDE: Pass verteidigt (PFF "pass breakup"/PD) fuer den Deckungsspieler.
      if(erg.verteidiger)erg.verteidiger.fbPD=(erg.verteidiger.fbPD||0)+1;
      fbKonversion(fb,0,null,erg.verteidiger);
      feed(fb.side,erg.spieler.n+" wirft — "+erg.receiver.n+" kann nicht fangen. Unvollständig.");
      footballDownWeiter(fb,0);
      return;
    }
    if(erg.typ==="komplett"){
      erg.spieler.passYards+=erg.yards; erg.spieler.assists++; erg.receiver.fangYards+=erg.yards;
      // SOLO-TACKLE (Opus-Plan 10.09. Abschnitt 5.4). Der Motor zieht ohnehin jeden Snap
      // einen `erg.verteidiger` (seit der Bewegungs-Runde 06.09. an lauf/komplett/
      // incomplete/sack/interception vorhanden) und schrieb ihn bis hierher NIRGENDS gut:
      // ein Verteidiger sammelte in einem ganzen Spiel im Mittel 0,5 Box-Score-Ereignisse
      // (Sacks 1,7 + INTs 0,7 + Fumble-Recoveries 0,5 je Team, auf sechs Leute) und war
      // die halbe Spielzeit unsichtbar. Der Solo-Tackle ist die defensive Standardzeile
      // JEDES NFL-Boxscores — dasselbe hat das Projekt bei Hockey schon einmal getan
      // (Steals nachgetragen, weil "Puck erobern eine Hauptaufgabe ist", s. feldspielWert).
      // `checks` existiert an jeder Einheit (Hockey-Bodycheck) und wird ausserhalb der
      // jeweiligen Disziplin nie inkrementiert — kein neues Feld noetig.
      // KEIN TACKLE AUF EINEM TOUCHDOWN-ZUG (Korridor-Refit-Runde, Opus-Review PR #884
      // Fund F5): `footballDownWeiter` entscheidet ERST danach, ob `fb.spot-erg.yards<=0`
      // die Endzone erreicht — bis hierher wurde der Solo-Tackle unbedingt gebucht, auch
      // wenn der Zug in genau diesem Moment ein Touchdown war (~5 % aller Tkl-Eintraege bei
      // ~2,6 TDs je Team/Spiel, so vom Review nachgemessen). Reine Box-Score-Korrektheit,
      // KEINE Wirkung auf Punktestand/Down/Distance/eine Wahrscheinlichkeit — rho-neutral.
      if(erg.verteidiger&&fb.spot-erg.yards>0)erg.verteidiger.checks++;
      if(fsFbLog){ fsFbLog.passAtt++; fsFbLog.passComp++; }
      fbKonversion(fb,erg.yards,erg.receiver,erg.verteidiger);
      feed(fb.side,erg.spieler.n+" zu "+erg.receiver.n+" für "+erg.yards+" Yards.");
      // F1: Passer und Receiver teilen sich die Offense-EPA dieses Zugs im selben
      // Verhaeltnis, das feldspielWert() heute bei Yards anlegt (FB_EPA_PASSER_ANTEIL/
      // FB_EPA_RECEIVER_ANTEIL, s. dortiger Kommentar); der Tackler bekommt die negative
      // Offense-EPA als Defensiv-Gutschrift, additiv zu `checks*0.15` oben.
      const offenseEpa=footballDownWeiter(fb,erg.yards,erg.receiver);
      erg.spieler.epa=(erg.spieler.epa||0)+offenseEpa*FB_EPA_PASSER_ANTEIL;
      erg.receiver.epa=(erg.receiver.epa||0)+offenseEpa*FB_EPA_RECEIVER_ANTEIL;
      if(erg.verteidiger)erg.verteidiger.epa=(erg.verteidiger.epa||0)-offenseEpa;
      return;
    }
    if(erg.typ==="lauf"){
      erg.spieler.laufYards+=erg.yards;
      // KEIN TACKLE AUF EINEM TOUCHDOWN-ZUG, s. Zweig "komplett" oben (F5).
      if(erg.verteidiger&&fb.spot-erg.yards>0){
        erg.verteidiger.checks++;
        // NFL-RUNDE: Run Stop (Tackle bis 2 Yards) und verpasster erster Tackle.
        if(erg.yards<=2)erg.verteidiger.fbStops=(erg.verteidiger.fbStops||0)+1;
      }
      if(erg.gebrochen&&erg.erstTackler){
        erg.erstTackler.fbVerpasst=(erg.erstTackler.fbVerpasst||0)+1;
        erg.spieler.fbBruch=(erg.spieler.fbBruch||0)+1;
      }
      fbKonversion(fb,erg.yards,erg.spieler,erg.verteidiger);
      if(fsFbLog)fsFbLog.rushAtt++;
      feed(fb.side,erg.spieler.n+" läuft für "+erg.yards+" Yards.");
      // F1: der Laeufer bekommt die Offense-EPA dieses Zugs VOLL (Auftrag), der Tackler die
      // negative Offense-EPA als Defensiv-Gutschrift, additiv zu `checks*0.15` oben.
      const offenseEpa=footballDownWeiter(fb,erg.yards,erg.spieler);
      erg.spieler.epa=(erg.spieler.epa||0)+offenseEpa;
      if(erg.verteidiger)erg.verteidiger.epa=(erg.verteidiger.epa||0)-offenseEpa;
    }
  }

  // BETRETEN DER SNAP-STANDPHASE (Football-Plan B.2 Punkt 3, analog zu Basketballs
  // Freiwurf-Formation und Hockeys Bully, s. Kommentar bei fsLive.phase in
  // initFeldspielLive). Waehlt Spielzug UND — Chris' Zusatzauftrag — je EINE sichtbar
  // unterschiedliche Offense-/Defense-Formation, stellt beide Seiten an der Line of
  // Scrimmage auf. Anders als Basketballs Freiwurf laeuft die Spieluhr waeter (fsT+=dt
  // bleibt in stepFeldspielLive aktiv, s. dort) — ein Play Clock ist Teil der echten
  // Spielzeit, keine separate Pause.
  function starteSnap(){
    const fb=fsLive.football;
    // F1-MESSPUNKT (s. fsFbLog-Kopfkommentar in bauFeldspiel): JEDER Snap genau einmal,
    // bevor irgendeine Entscheidung (Spielzugwahl, 4th-Down-Logik) faellt -- der Zustand
    // ist unabhaengig davon, was als naechstes gewuerfelt wird. Reine Buchfuehrung, kein
    // rr()-Aufruf, ausserhalb der Messsonde ungelesen.
    if(fsFbLog)fsFbLog.epaZustaende.push({down:fb.down,toGo:fb.toGo,spot:fb.spot,side:fb.side});
    fbDsStrafe(fb);   // 33-04: Flagge aus dem Streit nach dem Pfiff
    // NFL-RUNDE: reiner Zaehler fuer die deterministische Rotation der Linien-Duell-Paarung
    // (fbLinienDuelle), kein Wurf.
    fsLive.fbSnapNr=(fsLive.fbSnapNr||0)+1;
    const vierter=fb.down===fb.max?waehleVierterVersuch(fb.spot,fb.toGo):null;
    const spielTyp=vierter&&vierter!=="go"?vierter:waehlePlayCall(fb.down,fb.toGo);
    const formOff=waehleFormationOffense(fb.down,fb.toGo);
    const formDef=(spielTyp==="fg"||spielTyp==="punt")?"basis":waehleFormationDefense(fb.down,fb.toGo);
    const losX=fkLosX(fb.side,fb.spot), zumFeld=fb.side===0?1:-1;
    const offTab=(spielTyp==="fg"||spielTyp==="punt")?SLOTS_FOOTBALL_OFF.weit:SLOTS_FOOTBALL_OFF[formOff];
    const defTab=SLOTS_FOOTBALL_DEF[formDef];
    const plaetze={};
    fbVmTeam(fb.side).forEach((u,i)=>{
      const s=offTab[i%offTab.length];
      plaetze[u.id]=fkClamp(losX-zumFeld*s.tiefe,H/2+s.breite);
    });
    fbVmTeam(1-fb.side).forEach((u,i)=>{
      const s=defTab[i%defTab.length];
      plaetze[u.id]=fkClamp(losX+zumFeld*s.tiefe,H/2+s.breite);
    });
    fsLive.phase="snap";
    // VIZ-SNAP-URSPRUNG (Klasse-A-Slice, football-kickoff-slot-plan-14-10.md Schritt 1,
    // K5-Konzept Abschnitt 3.3): Slot 0 ist laut SLOTS_FOOTBALL_OFF/starteSnap-Vergabe oben
    // der QB-/Center-Platz, unabhaengig davon, wer beim Snap tatsaechlich als Passer/
    // Laeufer ausgewuerfelt wird (das bleibt unveraendert `fkLos`-Lotterie, s. resolvePass/
    // resolveLauf — dieser Slice ruehrt NICHT an, wer wirft, nur woher der Ball optisch
    // startet). `plaetze[...]` steht hier schon fest (reine Geometrie, kein rr()), also rein
    // lesend uebernommen — faellt auf losX/H/2 zurueck, falls Slot 0 je keinen Platz hat.
    if(fbVm)for(const team of FSTEAM)for(const u of team)if(fbVmRaus(u))plaetze[u.id]=fbVmAbseits(u);   // 33-06
    const qbSlotSpieler=fbVmTeam(fb.side)[0];
    const qbSlotPlatz=qbSlotSpieler&&plaetze[qbSlotSpieler.id];
    const vizSnapX=qbSlotPlatz?qbSlotPlatz.x:losX, vizSnapY=qbSlotPlatz?qbSlotPlatz.y:H/2;
    fsLive.snap={stufe:"formation",t:0,spielTyp,formOff,formDef,losX,zumFeld,plaetze,
      vizSnapX,vizSnapY,ergebnis:null};
    // DIREKT AN DEN PLATZ, NICHT HINLAUFEN LASSEN. Chris' Zusatzauftrag (Visualpruefung
    // 03.09.): mit dem normalen bewegeSpielerLive-Lauftempo (~230px/s) erreichte niemand
    // die neue Formation, BEVOR der naechste Snap (alle ~2,4-3,2s) schon wieder eine ganz
    // andere Line of Scrimmage vorgab — die Line of Scrimmage kann von Zug zu Zug um
    // hunderte Pixel wandern (ein Fluss ueber mehrere Downs, kein lokaler Freiwurf-
    // Wiederanlauf wie bei Basketball). Ergebnis: ein Spielfeld-weiter Klumpen aus zwoelf
    // Spielern, die alle demselben wandernden Ziel hinterherlaufen, nie eine erkennbare
    // Formation. Football spielt real auch keinen Sprint quer ueber das Feld zwischen zwei
    // Downs — die Formation STEHT, sobald der Snap beginnt. `stehtStill` (s.
    // bewegeSpielerLive) haelt sie danach nur noch dort fest.
    for(const team of FSTEAM)for(const u of team){
      const p=plaetze[u.id];
      if(p){ u.x=p.x; u.y=p.y; u.vx=0; u.vy=0; }
      u.hatBall=false;
    }
    fsLive.ball.traeger=null; fsLive.ball.flug=null; fsLive.ball.frei=null;
    fsBall={sichtbar:true,x:losX,y:H/2,traegerId:null};
    fsAktuell=null;
  }
  const FK_SNAP_FORMATION=0.9, FK_SNAP_NACH=0.6;
  // FG/PUNT-MOMENTUM AUS DER SCHON AUFGELOESTEN DISTANZ (Klasse-A-Slice, football-kickoff-
  // slot-plan-14-10.md Schritt 1, K5-Konzept Abschnitt 3.5: "kein eigenes Momentum"). Rein
  // lesend aus `erg.distanz` (resolveFieldgoal) bzw. `erg.yards` (resolvePunt) — beide stehen
  // laengst fest, wenn diese Funktion laeuft (kein zweiter rr()-Aufruf, keine Rueckwirkung
  // auf erfolg/distanz/yards selbst). NUR die Bogenhoehe (fsBall.y, reine Zeichenkoordinate)
  // skaliert mit der Distanz, NICHT die Zug-Dauer: `FK_ZUG_DAUER[s.spielTyp]` bleibt fest,
  // weil die Football-Snap-Phase — anders als Basketballs Freiwurf, der fsT bewusst anhaelt
  // (s. "DIE UHR STEHT"-Kommentar oben) — die echte Spieluhr (fsT) weiterlaufen laesst
  // (Kommentar bei starteSnap: "ein Play Clock ist Teil der echten Spielzeit"). Eine
  // distanzabhaengige DAUER wurde hier zuerst versucht und gemessen VERWORFEN: sie
  // verschob rho-Spannweite ueber die Kader-Familie von 0,127 auf 0,132 (node
  // scripts/miss-alle-disziplinen.mjs 24 football, vor/nach Vergleich dieser PR) — derselbe
  // Spielzeit-Konsum-Mechanismus, den CLAUDE.md als "mehr Ereignisse helfen fast nie"
  // beschreibt, hier als Nebenwirkung einer eigentlich rein optischen Aenderung. Die
  // Bogenhoehe hat denselben Effekt auf die Wahrnehmung (laengere Kicks sehen hoeher aus),
  // ohne fsT/die Anzahl Snaps je Spiel zu beruehren — bit-identisch gemessen (PR-Beschreibung).
  function fkKickHoch(spielTyp,erg){
    if(spielTyp==="fg"){
      const d=erg&&erg.distanz!=null?erg.distanz:40;
      return 34+Math.max(0,Math.min(36,(d-20)*0.75));
    }
    const y=erg&&erg.yards!=null?erg.yards:40;
    return 40+Math.max(0,Math.min(34,(y-25)*0.85));
  }
  function stepSnapPhase(dt){
    const s=fsLive.snap, fb=fsLive.football;
    s.t+=dt;
    if(s.stufe==="formation"){
      fsBall={sichtbar:true,x:s.losX,y:H/2,traegerId:null};
      if(s.t>=FK_SNAP_FORMATION){
        s.ergebnis=loeseFootballZug(s.spielTyp,fb);
        if(s.spielTyp==="fg"||s.spielTyp==="punt")s.vizKickHoch=fkKickHoch(s.spielTyp,s.ergebnis);
        s.stufe="zug"; s.t=0;
      }
      return;
    }
    if(s.stufe==="zug"){
      const dauer=FK_ZUG_DAUER[s.spielTyp]||1.0;
      const phase=Math.min(1,s.t/dauer);
      animiereFootballZug(s,phase);
      if(phase>=1&&!s.fbVmGeprueft&&!GF){ s.fbVmGeprueft=true; if(fbVmNachZug(s)){ s.fbDsGeprueft=true; return; } }   // 33-06: kein Streit aus diesem Zug
      if(phase>=1&&!s.fbDsGeprueft&&fbDsAn()&&!GF){ s.fbDsGeprueft=true; if(fbDsNachPfiff(s))return; }   // 33-04
      if(phase>=1){ vollziehFootballErgebnis(s.ergebnis,fb); s.stufe="nach"; s.t=0; }
      return;
    }
    if(s.t<FK_SNAP_NACH)return;
    // Serie kann inzwischen vorbei sein (Touchdown/Turnover -> naechsterAngriff hat schon
    // entweder eine neue Serie gestartet — dann laeuft fsLive.snap bereits frisch, dieser
    // Aufruf hier laueft ins Leere, s. `s` oben als lokale Kopie — oder die Viertelpause
    // uebernommen, dann ist fsLive.phase nicht mehr "snap" und stepFeldspielLive ruft
    // diese Funktion naechsten Tick gar nicht mehr auf).
    if(fsLive.phase==="snap"&&fsLive.snap===s)starteSnap();
  }
  // KICKOFF-RETURN (football-kickoff-slot-plan-14-10.md Schritt 4, Abschnitt 3.1 — Chris'
  // Q1 vom 14.10., woertlich "ja": eine echte Rueckgabemechanik soll gebaut werden). Letzter
  // der vier Schritte aus diesem Plan (Klasse-A-Slice PR #1224, Kicker/Punter-Slot PR #1225,
  // QB-Slot PR #1226, dieser hier) — bewusst zuletzt, weil er als einziger einen komplett
  // neuen Spielzustand zwischen zwei Serien braucht (s. starteKickoff()-Kommentar unten).
  //
  // REZEPT, PRIMAERWEG/NEBENWEG (CLAUDE.md „mehrere Wege zum Erfolg", Plan 3.1): Returner
  // ueber LAUFKRAFT (derselbe Sub-Skill, den resolveLauf() oben schon fuer Laufspielzuege
  // zieht, power:41/health:33/speed:26, UNVERAENDERT rho 0,909 zur Eignung) — bewusst NICHT
  // LAUFTEMPO (das ist die rein physische Lauf-Animationsformel, disziplinuebergreifend,
  // kein fachlicher Football-Kanal, s. LAUFTEMPO-Kommentar im Rezeptblock weiter oben).
  // Kickende Seite ueber ABWEHR_LAUF (torment:55/power:30/health:15, dieselbe Formel, die
  // resolveLauf() fuer die Verteidigung zieht) als Nebenweg — eine Verlustchance IM
  // Mittelwert der Rueckgabe, kein eigener Wurf. KEIN neuer Sub-Skill auf beiden Seiten.
  //
  // TOUCHBACK-ANTEIL FEST, NICHT ATTRIBUTABHAENGIG (Plan 3.1): ein Touchback ist eine
  // taktische Entscheidung des Kickers (hoch/tief statt flach/kurz kicken), keine Faehigkeit
  // des Returners — ein Kicker-Attributkanal dafuer gehoert in den Kicker/Punter-Slot
  // (Schritt 2, PR #1225, AUSDAUER), nicht hierher. 67% real (Rueckgabequote ~32,8%,
  // K5-Papier Abschnitt 2.1).
  //
  // ONSIDE KICK: ausdruecklich NICHT Teil dieser Runde (Plan 3.1, "aus Risikogruenden" —
  // seltenstes aller Ereignisse mit dem hoechsten Rauschrisiko pro Ereignis).
  const KICKOFF_TOUCHBACK_QUOTE=0.67;
  const KICKOFF_CATCH_YARDLINE=8;       // Yards vor der eigenen Torlinie, an der eine Rueckgabe typischerweise beginnt (ein Hang-Time-Kick landet selten IN der Endzone, s. loeseKickoffReturn-Kommentar)
  const KICKOFF_RETURN_BASIS=22;        // Basis-Rueckgabe-Yards — PLATZHALTER wie der Rest von Football (s. FELDSPIEL_ART.football.kurve-Kommentar "ALLE ZAHLEN HIER SIND PLATZHALTER"), grob am NFL-Mittel orientiert
  const KICKOFF_RETURN_DIFF_SLOPE=0.14; // Verschiebung des Mittelwerts je Punkt LAUFKRAFT-ABWEHR_LAUF-Differenz
  const KICKOFF_RETURN_SIGMA=10;        // Gauss-Streuung in Yards
  const KICKOFF_FLUG_DAUER=1.3, KICKOFF_RETURN_DAUER=0.9, KICKOFF_NACH=0.5; // Animationsdauern, analog FK_SNAP_FORMATION/FK_SNAP_NACH

  // KICKOFF-EIGENE GEWICHTETE LOTTERIE UND GAUSS-ZIEHUNG, AUF DEM UNABHAENGIGEN
  // `kickoffRr()`-STROM (s. Kommentar dort oben bei dessen Deklaration) — bewusst NICHT
  // `fkLos()`/`gewichtetesLosNach()` wiederverwendet, weil beide hart auf die GEMEINSAME
  // `rr()` verdrahtet sind. `kickoffLos()` dupliziert nur die GewichtungsFORMEL aus
  // `fkLos()` (`Math.pow(Math.max(1,u[rolle]-LOS_NULLPUNKT),FK_LOS_KAPPA)`, dieselben
  // Modul-Konstanten `LOS_NULLPUNKT`/`FK_LOS_KAPPA`) — dasselbe Rezept, nur auf einer
  // anderen Ziehungsfolge gezogen, kein neues Gewichtungsschema.
  function kickoffLos(team,rolle){
    const gewichte=team.map(u=>Math.max(0.01,Math.pow(Math.max(1,u[rolle]-LOS_NULLPUNKT),FK_LOS_KAPPA)));
    const summe=gewichte.reduce((s,x)=>s+x,0);
    let r=kickoffRr()*summe;
    for(let i=0;i<team.length;i++){ r-=gewichte[i]; if(r<=0)return team[i]; }
    return team[team.length-1];
  }
  // Einfache Box-Muller-Transformation (Plan 3.1 verlangt ausdruecklich eine echte
  // Gauss-Verteilung fuer die Rueckgabe-Yards) — unbedenklich auf dem unabhaengigen Strom:
  // verbraucht zwei `kickoffRr()`-Ziehungen, ruehrt die gemeinsame `rr()`-Folge nicht an.
  function kickoffRrGauss(){
    let u=0,v=0;
    while(u<=0)u=kickoffRr();
    while(v<=0)v=kickoffRr();
    return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
  }

  // ERGEBNIS EINES KICKOFFS — reine Entscheidung, keine Animation/kein Zustand (dieselbe
  // Trennung wie resolveLauf()/resolvePass() gegenueber vollziehFootballErgebnis()).
  // `empfang` ist die Mannschaft, die den Kickoff annimmt (die naechste Serie beginnt),
  // `kick` die, die gerade gekickt hat. Returner/Deckung werden NUR gezogen, wenn es
  // ueberhaupt zu einer Rueckgabe kommt — bei einem Touchback (67%) faellt kein einziger
  // zusaetzlicher Lotterie-Wurf an. JEDE Ziehung hier laeuft ueber `kickoffRr()`/
  // `kickoffLos()`/`kickoffRrGauss()`, NIE ueber `rr()`/`fkLos()` (s. Kommentar bei
  // `kickoffRr` oben fuer den gemessenen Grund: eine fruehe Fassung auf der GEMEINSAMEN
  // `rr()`-Folge senkte rho je Spiel kaderfest auf 0,783-0,791, durchgefallen unter der
  // 0,80-Schranke — selbst eine Variante OHNE jede echte Rueckgabe, nur mit der einen
  // zusaetzlichen Touchback-Ziehung auf der gemeinsamen Folge, kostete bereits 0,804->0,800.
  // Der unabhaengige Strom haelt jede Nicht-Kickoff-Ziehung dieses Spiels bit-identisch und
  // bringt rho zurueck auf den Schritt-3-Stand (0,804, volle Zahlen in der PR-Beschreibung).
  function loeseKickoffReturn(empfang,kick){
    if(kickoffRr()<KICKOFF_TOUCHBACK_QUOTE)return{typ:"touchback"};
    const returner=kickoffLos(empfang,"LAUFKRAFT");
    const coverage=kickoffLos(kick,"ABWEHR_LAUF");
    const diff=returner.LAUFKRAFT-coverage.ABWEHR_LAUF;
    const meanYds=Math.max(5,Math.min(45,KICKOFF_RETURN_BASIS+diff*KICKOFF_RETURN_DIFF_SLOPE));
    const yards=Math.max(-5,Math.round(meanYds+kickoffRrGauss()*KICKOFF_RETURN_SIGMA));
    // Spot-Konvention wie ueberall (fkLosX-Kommentar: "spot = Yards bis zum GEGNERISCHEN
    // Ziel der angreifenden Seite"). Geklemmt auf [1,99] — ein Rueckgabe-Touchdown ist in
    // der realen NFL ein Ereignis von deutlich unter 1 je 100 Rueckgaben (seltener noch als
    // der bewusst ausgeklammerte Onside Kick) und wird hier wie jeder andere Lauf-/
    // Pass-Yardwert an den Feldrand geklemmt statt als eigener Score-Pfad modelliert.
    const spot=Math.max(1,Math.min(99,100-(KICKOFF_CATCH_YARDLINE+yards)));
    return{typ:"return",spieler:returner,verteidiger:coverage,yards,spot};
  }

  // KICKOFF-PHASE — eine NEUE, football-eigene Zustandsmaschine (analog zu starteSnap(), mit
  // eigenem `stufe`-Automat: "flug" -> ggf. "return" -> "nach" -> naechster Snap). Der
  // einzige Moment in Football, in dem kurzzeitig KEIN laufender Down/Distance-Zustand
  // existiert (`fsLive.football` ist waehrend dieser Phase `null`, s. Plan 3.1
  // "Risiko/Chassis") — erreicht AUSSCHLIESSLICH aus beginneFootballSerie() (football-eigen),
  // NICHT aus dem generischen stepFeldspielLive()-Dispatcher direkt: der einzige neue Zweig
  // dort steht hinter dem bereits bestehenden `if(istFootball())`-Block (s. dortiger
  // Kommentar) — Basketball/Hockey/Tennis lesen `fsLive.phase==="kickoff"` nie und bleiben
  // vollstaendig unberuehrt (git diff zeigt das).
  function starteKickoff(seite){
    fsLive.phase="kickoff";
    fsLive.football=null;
    for(const team of FSTEAM)for(const u of team)u.hatBall=false;
    fsLive.ball.traeger=null; fsLive.ball.flug=null; fsLive.ball.frei=null;
    const erg=loeseKickoffReturn(fbVmTeam(seite),fbVmTeam(1-seite));
    // VIZ, GROB VEREINFACHT (wie der Rest der Kick-Visualisierung, s. fkKickHoch-Kommentar):
    // Abschlag vom Mittelfeld der kickenden Seite, Landung beim Fangpunkt der empfangenden
    // Seite — echte Kickoff-/Deckungsformationen sind nicht Teil dieser Runde.
    const startX=fkLosX(1-seite,50);
    const fangSpot=Math.max(1,Math.min(99,100-KICKOFF_CATCH_YARDLINE));
    const landeX=fkLosX(seite,fangSpot);
    fsLive.kickoff={stufe:"flug",t:0,seite,erg,startX,landeX,zielX:null};
    fsBall={sichtbar:true,x:startX,y:H/2,traegerId:null};
  }
  function stepKickoffPhase(dt){
    const k=fsLive.kickoff; if(!k)return;
    k.t+=dt;
    if(k.stufe==="flug"){
      const phase=Math.min(1,k.t/KICKOFF_FLUG_DAUER);
      const hoch=Math.sin(phase*Math.PI)*50;
      fsBall={sichtbar:true,x:k.startX+(k.landeX-k.startX)*phase,y:H/2-hoch,traegerId:null};
      if(phase>=1){
        if(k.erg.typ==="touchback"){
          feed(k.seite,"Touchback.");
        } else {
          feedEreignis(k.seite,k.erg.spieler.n+" faengt den Kickoff.");
          k.zielX=fkLosX(k.seite,k.erg.spot);
        }
        k.stufe=k.erg.typ==="touchback"?"nach":"return"; k.t=0;
      }
      return;
    }
    if(k.stufe==="return"){
      const phase=Math.min(1,k.t/KICKOFF_RETURN_DAUER);
      fsBall={sichtbar:true,x:k.landeX+(k.zielX-k.landeX)*phase,
        y:H/2+Math.sin(phase*Math.PI*3)*12,traegerId:k.erg.spieler.id};
      if(phase>=1){
        // KREDIT IN laufYards, KEIN NEUES FELD (Plan 3.1: "kein neuer Sub-Skill noetig" —
        // dasselbe gilt fuer die Box-Score-Gutschrift, s. feldspielWert()-Kommentar
        // "passYards/25 + laufYards/10 + fangYards/10"): eine Kickoff-Rueckgabe ist
        // mechanisch ein Laufgewinn ueber LAUFKRAFT, exakt der Kanal, den die bereits
        // gemessene Wertformel schon kennt. NUR SICHER, WEIL DIE ZIEHUNG AUF DEM
        // UNABHAENGIGEN `kickoffRr()`-STROM LIEGT (s. Kommentar dort oben): eine fruehe
        // Fassung dieser PR zog Returner/Deckung/Yards noch auf der GEMEINSAMEN `rr()`,
        // und DORT senkte derselbe Kredit rho je Spiel kaderfest auf 0,788 (durchgefallen)
        // — nicht durch den Kredit selbst, sondern durch die Kaskade der zusaetzlichen
        // Ziehungen auf die ganze restliche Zufallsfolge des Spiels (s. Kommentar bei
        // `kickoffRr`). Mit dem unabhaengigen Strom GEMESSEN (node scripts/miss-alle-
        // disziplinen.mjs 48 football): MIT Kredit 0,807, OHNE Kredit 0,805 — der Kredit
        // selbst ist nicht nur unschaedlich, sondern minimal foerderlich.
        k.erg.spieler.laufYards+=k.erg.yards;
        feed(k.seite,k.erg.spieler.n+" bringt die Rueckgabe bis zur eigenen "
          +Math.round(100-k.erg.spot)+"-Yard-Linie — "+k.erg.yards+" Yards.");
        k.stufe="nach"; k.t=0;
      }
      return;
    }
    if(k.t<KICKOFF_NACH)return;
    // Dieselbe Lebend-Pruefung wie am Ende von stepSnapPhase (`fsLive.snap===s`): eine
    // neue Phase kann die alte inzwischen ersetzt haben (hier strukturell nicht erreichbar,
    // da nichts anderes waehrend "kickoff" in fsLive.phase schreibt — Absicherung statt
    // beobachteten Fehlers, derselbe Vorsichtsstil wie dort).
    if(fsLive.phase==="kickoff"&&fsLive.kickoff===k){
      const d=FB().live.downs;
      const spot=k.erg.typ==="touchback"?d.startSpot:k.erg.spot;
      // Touchback: wie vorher ueber spielmacherLos() (bit-identischer Ballfuehrer-Zug wie am
      // Spielbeginn). Rueckgabe: der Returner selbst ist der Ballfuehrer, mit dem die naechste
      // Serie beginnt — keine zweite, zusaetzliche Ballfuehrer-Ziehung noetig oder sinnvoll.
      ballUebernehmen(k.erg.typ==="touchback"?spielmacherLos(fbVmTeam(k.seite)):k.erg.spieler);
      fsLive.football={side:k.seite,down:1,toGo:Math.min(d.distanz,spot),max:d.max,spot,puntNetto:d.puntNetto};
      starteSnap();
    }
  }

  // SERIENSTART. `fkNaechsterSpot` (falls gesetzt, s. vollziehFootballErgebnis) gilt fuer
  // GENAU eine Serie und wird sofort verbraucht — ein Punt/Turnover/Turnover-on-Downs/
  // verfehltes Field Goal setzt IMMER vorher einen konkreten Feldstand (`fkNaechsterSpot`,
  // s. die fuenf Zuweisungen in vollziehFootballErgebnis), ein KICKOFF (Spielbeginn ueber den
  // Muenzwurf, oder nach Touchdown/erfolgreichem Field Goal) dagegen nie — genau DAS ist das
  // vorhandene, zuverlaessige Signal "hier beginnt ein Kickoff", ohne einen neuen Zustand
  // extra mitfuehren zu muessen. `fkNaechsterSpot==null` ist deshalb der einzige
  // Verzweigungspunkt hier; der Punt-/Turnover-Pfad bleibt BIT-IDENTISCH zum Stand vor
  // diesem Schritt. Rueckgabemechanik: s. starteKickoff() oben (football-kickoff-slot-plan-
  // 14-10.md Schritt 4) — bis hierher fuhr jeder Kickoff unsichtbar auf d.startSpot, kein
  // Kick-Flug, kein Returner, keine Deckung.
  function beginneFootballSerie(seite){
    if(fkNaechsterSpot==null){ starteKickoff(seite); return; }
    const d=FB().live.downs;
    ballUebernehmen(spielmacherLos(istFootball()?fbVmTeam(seite):FSTEAM[seite]));
    const spot=Math.max(1,Math.min(99,fkNaechsterSpot));
    fkNaechsterSpot=null;
    fsLive.football={side:seite,down:1,toGo:Math.min(d.distanz,spot),max:d.max,spot,puntNetto:d.puntNetto};
    starteSnap();
  }

  // WELLE 2, Footballs zweiter Fund: nach 76 Spielsekunden war die Tabelle bis auf den
  // Touchdown-Scorer leer, weil `fsBisher()`/der generische Feldspiel-Default weder Yards
  // noch Sacks noch Interceptions/Fumble-Recoveries kennt — die liegen alle NUR direkt an
  // der Einheit (`passYards/laufYards/fangYards/bloecke/steals/verluste`, s.
  // vollziehFootballErgebnis). „Kompl\" ist football-eigen dasselbe Feld `assists`, das bei
  // Hockey/Basketball Vorlagen zaehlt — hier zaehlt es Completions (s. Z. 6811).
  // TACKLE-ZAEHLER JETZT DA (Opus-Plan 10.09. Abschnitt 5.4) — der frueher hier stehende
  // Vorbehalt ("KEIN eigener Tackle-Zaehler ... der Motor hat keine einzige
  // Play-Auswertung, die einem Verteidiger einen Tackle fuer sich gutschreibt") ist
  // eingeloest: vollziehFootballErgebnis bucht in den Zweigen "lauf"/"komplett" den
  // ohnehin gezogenen `erg.verteidiger` als Solo-Tackle auf `u.checks`. „Tkl" ist damit
  // die zweite echte Verteidiger-Zahl neben „Int/Rec" und die Standardzeile, die jeder
  // NFL-Boxscore fuehrt.
  function WERTUNG_FOOTBALL(art){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,
      u,imp:feldspielWert(u,"football")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"pkt",   kopf:"Pkt",   top:true, titel:"Touchdown-Punkte (6 je TD)", wert:z=>z.u.punkte||null},
        {id:"passy", kopf:"PassY", titel:"Passyards (Sack-Yards eingerechnet)", wert:z=>z.u.passYards||null},
        {id:"laufy", kopf:"LaufY", titel:"Laufyards", wert:z=>z.u.laufYards||null},
        {id:"fangy", kopf:"FangY", titel:"Fangyards", wert:z=>z.u.fangYards||null},
        {id:"kompl", kopf:"Kompl", titel:"angekommene Pässe (Completions)", wert:z=>z.u.assists||null},
        {id:"tkl",   kopf:"Tkl",   titel:"Tackles — der Verteidiger, der den Lauf bzw. den gefangenen Pass gestellt hat", wert:z=>z.u.checks||null},
        {id:"sack",  kopf:"Sack",  titel:"Sacks (als Verteidiger)", wert:z=>z.u.bloecke||null},
        {id:"intr",  kopf:"Int/Rec", titel:"Interceptions + Fumble-Recoveries (als Verteidiger)", wert:z=>z.u.steals||null},
        {id:"to",    kopf:"TO",    titel:"eigene Turnover — Fumbles verloren oder Interception geworfen", wert:z=>z.u.verluste||null},
        // NFL-RUNDE (15.11., s. FB_NFL): die vier neuen Kanaele sichtbar machen.
        {id:"blkw",  kopf:"BlkW",  titel:"gewonnene Blocks in den Linien-Duellen (Pass Block / Run Block Win, ESPN-Definition)", wert:z=>z.u.fbBlockSiege||null},
        {id:"druck", kopf:"Druck", titel:"gewonnene Linien-Duelle als Verteidiger (Pass Rush Win / Run Stop Win)", wert:z=>z.u.fbDruck||null},
        {id:"stop",  kopf:"Stop",  titel:"Run Stops — Tackle bei hoechstens 2 Yards Raumgewinn", wert:z=>z.u.fbStops||null},
        {id:"mt",    kopf:"MT",    titel:"verpasste erste Tackles (als Verteidiger)", wert:z=>z.u.fbVerpasst||null},
        {id:"konv",  kopf:"3./4.", titel:"Money Downs: verwandelte (Angriff) bzw. verhinderte (Abwehr) 3./4. Versuche", wert:z=>z.u.fbKonv||null},
        {id:"pd",    kopf:"PD",    titel:"verteidigte Pässe (Deckungsspieler bei unvollständigem Pass)", wert:z=>z.u.fbPD||null},
        {id:"imp",   kopf:"Imp",   titel:"Kompositwert — exakt der Wert aus MOTOREN.football.wert() (feldspielWert, Fantasy-Scoring)",
          wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig",   kopf:"Eig",   wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„PassY\" enthält die verlorenen Yards eines Sacks. „Kompl\" zählt angekommene Pässe. „Tkl\" ist der Solo-Tackle: der Verteidiger, der den Lauf oder den gefangenen Pass gestellt hat — Sacks stehen eigens unter „Sack\", Interceptions und eroberte Fumbles unter „Int/Rec\". „BlkW\"/„Druck\" sind die Linien-Duelle jedes Snaps (Block gegen Pass Rush bzw. Run Stop), „Stop\" ein Tackle bei höchstens 2 Yards, „MT\" ein verpasster Tackle, „3./4.\" ein verwandelter bzw. verhinderter Money Down. „Imp\" ist derselbe Wert, den auch die Rangtreue-Messung benutzt."};
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Football-Zweig aus feldspielWert() (33-01), Aufruf dort als
  // `if((dId||feldspielDisc)==="football")return feldspielWertFootball(u);`. Rumpf unveraendert, kein rr().
  function feldspielWertFootball(u){ return feldspielWertFootballOhneStreit(u)+fbDsBonus(u); }   // fbDsBonus: Verhindertes durch Stoeren und Beschuetzen (33-04), ohne Umschlag 0
  function feldspielWertFootballOhneStreit(u){
    // ANGELEHNT AN STANDARD-FANTASY-FOOTBALL-SCORING (reale, breit zitierte Konvention,
    // nicht erfunden): ~1 Punkt je 10 Yards Lauf/Fang, ~1 Punkt je 25 Yards Pass, 6 je
    // Touchdown, Turnover-Abzuege. PLATZHALTER-Gewichte fuer Sack/Interception/Fumble-
    // Recovery (Fantasy-Standardscoring kennt dafuer nur die IDP-Variante, die nicht
    // jede Liga spielt) — ohne die generische Fallback-Formel (unten) waeren Yards, die
    // in Football die wichtigste kontinuierliche Faehigkeits-Anzeige sind, komplett
    // unsichtbar fuer die Rangtreue-Messung.
    // SOLO-TACKLE mit 0,15 (Opus-Plan 10.09. Abschnitt 5.4, GEMESSEN gegen 0,12/0,20/
    // 0,35): der defensive Standard-Eintrag jedes NFL-Boxscores. Er war die einzige
    // grosse Luecke im Box Score — der Motor zieht jeden Snap einen Verteidiger, schrieb
    // ihn aber nirgends gut, sodass sechs Verteidiger je Team um im Mittel 0,5
    // Ereignisse konkurrierten. Wirkung kaderfest gemessen: rho je Spiel 0,775 -> 0,800,
    // Kader-Spannweite 0,091 -> 0,054. Das Gewicht liegt auf einem FLACHEN Plateau
    // (0,12 -> 0,794; 0,20 -> 0,792; 0,35 -> 0,772), ist also robust und nicht
    // uebergefittet. `checks` ist football-seitig ausschliesslich der Solo-Tackle aus
    // vollziehFootballErgebnis (Zweige "lauf"/"komplett").
    // F1 -- EPA STATT YARDS, GEBAUT UND GEMESSEN, NICHT UEBERNOMMEN (Task #33,
    // docs/design/fable-ideen-feldspiel-30-09.md Abschnitt 4, volle Messreihe in
    // docs/design/feldspiel-rezeptrunde-f1-b1-umsetzung-*.md). `u.epa` wird WEITERHIN
    // vollstaendig gebucht (vollziehFootballErgebnis/footballDownWeiter, Passer/Receiver-
    // Split, voller Laeufer-Kredit, negative Defensiv-Gutschrift Tackler/Rusher/
    // Interceptor, Punter-Feldpositionswert — ueber FOOTBALL_EP_TABELLE, aus 240 Spielen
    // des eigenen Motors gezogen, scripts/messe-football-epa-tabelle.mjs) -- NUR diese
    // Wertformel liest es nicht mehr. GEMESSEN (miss-alle-disziplinen.mjs 24 football,
    // Kader-Familie): die reine Ersetzung der drei Yards-Terme durch Passer/Receiver-
    // Offense-EPA (ohne jede Defensiv-/Punter-Gutschrift) senkte rho je Spiel bereits von
    // 0,814 auf 0,680; mit allen Gutschriften (wie im Auftrag beschrieben) auf 0,399 --
    // beide WEIT unter der 0,80-Schranke und ausserhalb jeder Kader-Spannweite. Grund
    // (Befund, nicht nur Vermutung): die EP-Tabelle ist stufig in Down/Distanzklasse/
    // Zehner-Feldstand, ein Yard-Gewinn, der eine Bucket-Grenze NICHT ueberschreitet, zaehlt
    // oft NICHTS oder sogar negativ (Down "verbraucht"), waehrend derselbe Gewinn in Yards
    // immer positiv war — das macht die Spielerwertung stufig/diskontinuierlich statt
    // glatt skaliert mit der tatsaechlichen Sub-Skill-Differenz, und trifft die Tackler-/
    // Interceptor-Gutschrift am haertesten: wer einen groesen gegnerischen Gewinn beendet
    // (die eigentliche Verteidigungsleistung), wird dafuer mit der GROSSEN negativen
    // Offense-EPA dieses Zugs bestraft, obwohl der Gewinn selbst meist an der Coverage
    // woanders lag. Als „nicht erfolgreich, verworfen" dokumentiert (CLAUDE.md erlaubt
    // das ausdruecklich) -- die drei Original-Terme bleiben deshalb unten stehen.
    return u.punkte*1.0 + (u.passYards||0)/25 + (u.laufYards||0)/10 + (u.fangYards||0)/10
      + u.assists*0.3 + u.bloecke*1.0 + u.steals*2.0 + u.rebounds*1.0 - u.verluste*2.0
      + (u.checks||0)*0.15
      // NFL-RUNDE (15.11., s. FB_NFL): Linien-Note, Run Stops, verpasste Tackles,
      // Money-Down-Konversionen, verteidigte Paesse.
      + (u.fbLinie||0)*FB_NFL.wLinie + (u.fbStops||0)*FB_NFL.wStop - (u.fbVerpasst||0)*FB_NFL.wVerpasst
      + (u.fbKonv||0)*FB_NFL.wKonv + (u.fbPD||0)*FB_NFL.wPD;
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Football-Zweig aus stepFeldspielLive() (34-03, nach Spieluhr und Spielende-Erkennung),
  // Aufruf dort als `if(istFootball()){ footballLiveSchritt(dt); return; }`. Rumpf unveraendert, das `return` steht im Chassis.
  function footballLiveSchritt(dt){
    bewegeSpielerLive(dt);
    bewegeSchiri(dt); // 17.11.: Pfiff-Geste beim Touchdown/Field Goal braucht den Ablauf von pfiffT (nur Anzeige)
    if(fsLive.phase==="snap")stepSnapPhase(dt);
    // KICKOFF-RETURN (football-kickoff-slot-plan-14-10.md Schritt 4): derselbe Zweig,
    // nur fuer die neue Phase — bleibt innerhalb des bestehenden `if(istFootball())`-
    // Blocks, den Basketball/Hockey/Tennis nie erreichen (s. Kommentar oben), also ohne
    // jede Wirkung ausserhalb von Football.
    else if(fsLive.phase==="kickoff")stepKickoffPhase(dt);
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Football-Zweig der Ball-Kette in zeichneFeldspiel() (35-05), Aufruf dort als
  // `if(istFootball()){ zeichneFootballBall(bx,by,traeger,bvy); } else if(istHockey()){...}`. Reine Zeichnung.
  function zeichneFootballBall(bx,by,traeger,bvy){
    // DER FOOTBALL. Kein Dribbeln (anders als Basketball) — fester Schlagschatten am
    // Fuss des Traegers statt der Dribbel-Amplitude, sonst dieselbe getragen/
    // geflogen-Unterscheidung ueber traegerId wie beim Basketball.
    ctx.save();
    if(traeger){
      ctx.fillStyle="rgba(0,0,0,.22)";
      ctx.beginPath();ctx.ellipse(bx,traeger.y+bvy+19,6,2.5,0,0,6.3);ctx.fill();
    }
    if(fkDa("ball_football")){
      ctx.save();ctx.translate(bx,by-26);
      // Laengsachse in Bewegungsrichtung drehen (Kenneys Sprite ist 14x16, die
      // Naehte laufen laengs) — ohne Drehung laege der Ball immer "quer".
      ctx.rotate(Math.atan2((traeger&&traeger._zvy)||0,(traeger&&traeger._zvx)||1));
      ctx.drawImage(fkBild.ball_football,-7,-8,14,16);
      ctx.restore();
    } else {
      ctx.fillStyle="#7a4a26";
      ctx.beginPath();ctx.ellipse(bx,by-26,8,5,0,0,6.3);ctx.fill();
      ctx.strokeStyle="rgba(250,250,250,.85)";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(bx-4,by-26);ctx.lineTo(bx+4,by-26);ctx.stroke();
    }
    ctx.restore();
  }

  // PHASE 2 SCHRITT 2 (06.12., Feldspiel): der Football-Zweig aus bodenFeldspiel() (35-03), Aufruf dort als
  // `if(feldspielDisc==="football"){ footballFeldZeichnen(); return; }`. Reine Zeichnung.
  function footballFeldZeichnen(){
    // Ein echtes Football-Feld: zwei Endzonen, Yard-Linien alle 10 %, Mittellinie
    // betont — zeichnerisch sogar einfacher als der Basketball-Court, weil es nur
    // Geraden sind. Keine Torstangen (waeren am Canvas-Rand kaum lesbar); die
    // Endzonen-Fuellung allein macht das Feld schon eindeutig als Football statt
    // Fussball erkennbar. Spielrichtung LINKS↔RECHTS entlang W (der langen
    // Canvas-Achse), die Seitenlinien liegen auf H — wie ein echtes Feld im TV, nicht
    // hochkant in einen 1240×470-Canvas gepresst.
    ctx.strokeStyle="rgba(255,255,255,.5)";ctx.lineWidth=2;
    ctx.strokeRect(W*0.04,50,W*0.92,H-100);
    ctx.fillStyle="rgba(255,255,255,.07)";
    ctx.fillRect(W*0.04,50,W*0.09,H-100);
    ctx.fillRect(W*0.87,50,W*0.09,H-100);
    ctx.strokeStyle="rgba(255,255,255,.28)";ctx.lineWidth=1;
    for(let i=1;i<10;i++){
      const x=W*0.13+W*0.74*(i/10);
      ctx.beginPath();ctx.moveTo(x,50);ctx.lineTo(x,H-50);ctx.stroke();
    }
    ctx.strokeStyle="rgba(255,255,255,.55)";ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(W/2,50);ctx.lineTo(W/2,H-50);ctx.stroke();
    // YARD-ZAHLEN (Chris' Fund, 06.09.: "die yard linien und zahlen fehlen komplett" —
    // die Linien standen schon, die ZAHLEN nie; hier genuin nachgebaut, kein Verdrahtungs-
    // fehler). Reale NFL-Zaehlweise: von jeder Torlinie aufsteigend bis 50 (Mittellinie),
    // dann wieder absteigend — an jeder der neun Zehn-Yard-Linien einmal nah an jeder
    // Seitenlinie, spiegelbildlich fuer beide Blickrichtungen (kein Rotationsaufwand fuer
    // eine reine Draufsicht noetig, beide Teams lesen dieselbe liegende Zahl).
    ctx.save();
    ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillStyle="rgba(255,255,255,.45)";
    for(let i=1;i<10;i++){
      const x=W*0.13+W*0.74*(i/10);
      const yardWert=i<=5?i*10:100-i*10; // 10,20,30,40,50,40,30,20,10
      ctx.fillText(String(yardWert),x,50+18);
      ctx.fillText(String(yardWert),x,H-50-18);
    }
    ctx.restore();
  }

