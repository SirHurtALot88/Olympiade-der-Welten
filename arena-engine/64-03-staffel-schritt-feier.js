  // ================== STAFFEL: DIE FLIEGENDE UEBERGABE (stepStaffel, Ziel 6) ==================
  // Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 5.2/7.1. Angeschlossen ueber bahnBewegung()
  // oben, exklusiv auf art.staffel gegated (kein anderer Bahn-Achter traegt dieses Flag).
  // DERSELBE VERTRAG WIE bahnBewegung/buehnenBewegung, WOeRTLICH: stepStaffel() schreibt
  // AUSSCHLIESSLICH neue, praesentationale viz*-Felder auf LAEUFER-Eintraege, NIEMALS
  // u.pos/u.aktiv/u.bahnZ/u.etappenZeit/u.wechselKonto/u.wechselVerlust/u.stolper/rennT/
  // rennFertig/done, und ruft NIEMALS rr() auf — disziplinProbe()/miss-alle-disziplinen.mjs
  // durchlaufen sie mit jedem Frame mit (Verifikation: bit-identische Rangtreue vor/nach
  // dieser PR, s. PR-Beschreibung).
  //
  // DREI LUECKEN, MIT DER TECHNIK GESCHLOSSEN, DIE stepKuer() SCHON EINMAL VORGEMACHT HAT:
  //
  //  1. ANLAUF. Der naechste Laeufer stand bewegungslos in seiner Wechselzone, bis er im
  //     selben Bild von 0 auf Volltempo sprang (aktiv=true, s. stepSpurt). u.vizAnlauf
  //     (0..1, reine Bildschirmgroesse) zieht ihn ab ~86% des Vordermann-Abschnitts sichtbar
  //     aus der Wartereihe — ovalPunkt() (oben, ":18889") und zeichneSpurt() (unten) lesen
  //     es, ausschliesslich stepStaffel schreibt es. Reiner Lesezugriff auf
  //     laufAnteil(vorgaenger); nichts an vorgaenger wird angefasst.
  //  2. DER STAB. u.durch kippt fuer den GEBER genau einmal auf true (":19902") — NUR
  //     GELESEN, nie geschrieben, exakt das Muster, das stepKuer() fuer u.aktuell nutzt
  //     (":12056", "NUR gelesen, nie geschrieben"). u.wechselN waere derselbe Ausloeser
  //     gewesen, zaehlt aber fuer GEBER UND NEHMER im selben Tick hoch (":19958") — ein
  //     Vergleich darauf haette den Stabwechsel zweimal ausgeloest, einmal je Beteiligtem.
  //     u.durch aendert sich nur beim Geber, deshalb hier die Wahl. u.vizDurchGesehen haelt
  //     den Uebergang einmalig fest. Der Nehmer bekommt einen 0,55-Sekunden-Timer
  //     (u.vizUebergabeT) plus die Geber-Id; zeichneSpurt() laesst den Stab waehrenddessen
  //     vom Geber zum Nehmer wandern statt ihn hart springen zu lassen.
  //  3. DER TON. TON_KATALOG.staffel steht seit PR 0.1 vollstaendig (startschuss/uebergabe/
  //     fehlwechsel/ziel/publikum), nur nie aufgerufen — genau das Muster, mit dem
  //     stepCypher() bereits sfx("breaking","hieb") direkt aus einer step*-Funktion
  //     ausloest (":12225", selbst dem viz-Vertrag unterworfen). uebergabe/fehlwechsel
  //     unterscheidet u.gestolpert: die Funktion inkrementiert es fuer den GEBER genau
  //     einmal (":19961"), im selben stepSpurt()-Tick, in dem u.durch auf true kippt — und
  //     bei Staffel (hindernisse:[]) ist das die EINZIGE Stelle, die u.gestolpert je
  //     veraendert (die Huerden-Schleife, ":19730", hat bei leerem hindernisse-Array nichts
  //     zu iterieren) — ein reiner Lesevergleich, kein zweiter Zufallszug.
  const STAFFEL_ANLAUF_AB=0.86;       // ab wie viel Vordermann-Fortschritt der Naechste anzieht
  const STAFFEL_ANLAUF_JE_MARKE={absichern:0.92, normal:0.86, angreifen:0.78};  // B4.1, nur mit Marke
  // ECHTE SEKUNDEN, nicht Simulationssekunden (Fix 21.11., Chris live: "der Stab fliegt herum"): stepStaffel zaehlt
  // sie mit `dtSicht` herunter. Vorher lief der Timer mit der Simulations-`dt`, und die ist bei ZEIT_DEHNUNG.staffel=14,65
  // rund 15-mal kuerzer als die Uhr des Zuschauers -- aus 0,55 s wurden gut acht echte Sekunden, in denen der Stab
  // hinter dem davonlaufenden Nehmer her durchs Innenfeld segelte. Reine Anzeige (Wertung liest den Timer nie).
  const STAFFEL_UEBERGABE_DAUER=0.35;
  // BAHN_SCHRITT_PX: dieselbe Schrittlaenge/Herleitung wie ZF_SCHRITT_PX bei stepZeitfahren
  // weiter unten (46 px, s. dortiger Kommentar fuer die volle Rechnung mit v~110-135 ->
  // ~170 Schritte/Minute) — eigener Name statt Wiederverwendung von ZF_SCHRITT_PX, weil
  // dieser Wert hier VOR jeder Zeitfahren-spezifischen Logik gebraucht wird und stepStaffel/
  // stepParcours/stepClimbing nichts ueber Zeitfahren wissen sollen. Derselbe Zahlenwert,
  // weil u.v in allen fuenf Bahn-Disziplinen dieselbe Einheit ist (Bildschirm-Pixel je
  // Simulationssekunde, s. stepSpurt: `u.pos+=u.v*dt/strecke`).
  const BAHN_SCHRITT_PX=46;
  let staffelStartschussAn=false;     // rein praesentational; s. reset() fuer den N1-Fix (PR #879-Muster)
  // UEBERGABE SICHTBAR MACHEN (21.11.): die Wechselzone liegt auf der oberen Geraden, und dort steht das
  // Staffel-HUD (#bahnHud, top:15%) genau ueber der Bahn -- Geber, Nehmer und Stab waren bei jedem Wechsel
  // verdeckt, "es passiert nichts". Rund um den Wechsel wird das HUD deshalb durchsichtig (nur DOM-Deckkraft,
  // kein Eingriff in Simulation oder Zeichnung); danach kehrt es von selbst zurueck.
  let staffelHudDurchsicht=false;
  function staffelHudDurchsichtSetzen(an){
    if(an===staffelHudDurchsicht)return;
    staffelHudDurchsicht=an;
    try{
      if(typeof document==="undefined")return;
      const h=document.getElementById("bahnHud");
      if(h){ h.style.transition="opacity .3s"; if(an)h.style.setProperty("opacity","0.16","important"); else h.style.removeProperty("opacity"); }
    }catch(e){}
  }
  function stepStaffel(dt,art){
    // STARTSCHUSS: einmal je Rennen, beim allerersten Aufruf nach bau(). Modul-Flagge statt
    // eines Laeufer-Feldes, dasselbe Muster wie hebenPublikumAn/takeshiPublikumAn/
    // hockeyPublikumAn — reset() setzt sie explizit zurueck (N1-Fix), sonst bliebe der
    // Startschuss ab dem zweiten Staffel-Rennen stumm.
    if(!staffelStartschussAn){ sfx("staffel","startschuss"); staffelStartschussAn=true; }
    // EIGENE SCHRITTPHASE STATT DER EINGEFRORENEN WELTUHR (Bahn-Animation, 14.09., Befund
    // aus PR #908/stepZeitfahren, dort dieselbe Ursache fuer Time-Trial behoben: die globale
    // Sprite-Uhr `t` zaehlt nur in stepSim() hoch, HINTER dem `istBahn(disc)`-Ruecksprung —
    // auf der gesamten Bahn wird `t+=dt` also nie erreicht, und der Bildindex in
    // zeichneSprite() `Math.floor((t*7+u.id)%n)` ist bei eingefrorenem `t` je Laeufer eine
    // KONSTANTE. Nachgeprueft fuer Staffel trotz der grossen Ueberarbeitung in PR #916: kein
    // Aufruf in stepStaffel schrieb bislang `u.vizSchritt`, PR #916 hat also nur die Strecken-
    // /Zeit-/Positionslogik beruehrt, nicht die Sprite-Animation. dtSicht*u.v/BAHN_SCHRITT_PX
    // ist exakt dieselbe Formel wie stepZeitfahren (s. dort) — nur die Bedingung, WANN sie
    // laeuft, ist die staffelspezifische: ausschliesslich der aktuell aktive Laeufer bewegt
    // sich (`u.aktiv`, dieselbe Bedingung wie das `if(BA().staffel&&!u.aktiv)continue;` in
    // stepSpurt, das u.v fuer wartende Laeufer gar nicht erst neu berechnet — ohne diese
    // Bedingung wuerde ein Laeufer nach seinem Wechsel mit seinem zuletzt gemessenen,
    // moeglicherweise hohen u.v in der Wechselzone stehend "weiterlaufen"). DERSELBE
    // VERTRAG: neues, rein praesentationales viz*-Feld, niemals rr(), niemals u.pos/u.v
    // selbst gelesen fuer irgendetwas ausser dieser Anzeige.
    const dtSicht=dt*zeitFaktor();
    staffelSichtUhr+=dtSicht;
    for(const u of LAEUFER){
      if(u.vizInitDone==null){
        u.vizDurchGesehen=!!u.durch; u.vizUebergabeT=0; u.vizUebergabeGeberId=null;
        u.vizAnlauf=0; u.vizZielGesehen=false; u.vizInitDone=true; u.vizSchritt=(u.id||0)*2.3;
        u.vizStolperAnteil=null;
      }
      if(u.aktiv && u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/BAHN_SCHRITT_PX;
      // ---- 0. STOLPERN/PATZER HAELT DIE FIGUR AUCH OPTISCH AN (Chris' Meldung, s.
      // PR-Beschreibung). u.stolper>0 ist bei der Staffel ausschliesslich die Uebergabe
      // (`naechster.stolper=verlust`, stepSpurt) — physisch bremst tempoVon() ihn auf 35%
      // Tempo statt auf 0 (Absicht, s. Kommentar dort: "verloren geht rund zwei Drittel der
      // Stolperdauer"), `u.pos` kriecht also weiter. Fuer die ZEICHNUNG haelt ovalPunkt()
      // (":26241") die Figur stattdessen an genau dem Bahnpunkt fest, an dem das Stolpern
      // einsetzte — `u.vizStolperAnteil` traegt diesen Punkt, ausschliesslich hier
      // geschrieben, nur dort gelesen. Sobald u.stolper wieder auf 0 ist, wird der Punkt
      // geloescht und die Zeichnung folgt wieder der lebenden Position. NUR praesentational:
      // u.pos/u.v selbst, etappenZeit, bahnLeistung()/wert() sehen dieses Feld nie.
      if(u.stolper>0){
        if(u.vizStolperAnteil==null)u.vizStolperAnteil=ovalAnteil(u);
      } else {
        u.vizStolperAnteil=null;
      }
      // ---- 1. ANLAUF, s. Kommentar oben. Nur wer der NAECHSTE in der Wartereihe ist (sein
      // Vordermann laeuft gerade), bekommt ein Zielwert>0; ein Laeufer, der noch zwei oder
      // mehr Abschnitte entfernt ist, der Startlaeufer (kein Vordermann) und wer selbst schon
      // laeuft oder fertig ist, bleiben bei 0.
      if(!u.aktiv && u.fertig==null && !u.durch){
        const vorgaenger=LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein-1);
        const fortschritt=vorgaenger&&vorgaenger.aktiv?laufAnteil(vorgaenger):0;
        // B4.1 ANLAUFMARKE SICHTBAR (Marke und Zug, Konzept 3.5.1): die weite Marke zieht
        // frueher an (0,78), die kurze spaeter (0,92) — man SIEHT die Marke, bevor der Stab
        // kommt. Ohne `u.marke` (Schalter aus) der alte Wert 0,86. Reine Anzeige.
        const anlaufAb=u.marke?(STAFFEL_ANLAUF_JE_MARKE[u.marke]??STAFFEL_ANLAUF_AB):STAFFEL_ANLAUF_AB;
        const ziel=fortschritt>anlaufAb
          ?Math.min(1,(fortschritt-anlaufAb)/(1-anlaufAb)):0;
        u.vizAnlauf+=(ziel-u.vizAnlauf)*(1-Math.exp(-dt/0.15));
      } else {
        u.vizAnlauf=0;
      }
      // ---- 2. DER STAB WECHSELT DIE HAND, s. Kommentar oben. `!u.vizDurchGesehen` haelt
      // den Uebergang einmalig fest, genau wie vizAktuell es in stepKuer fuer u.aktuell tut.
      if(u.durch && !u.vizDurchGesehen){
        u.vizDurchGesehen=true;
        staffelUebergabeZeit.set(u,staffelSichtUhr);
        const naechster=LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein+1);
        if(naechster){
          naechster.vizUebergabeT=STAFFEL_UEBERGABE_DAUER;
          naechster.vizUebergabeGeberId=u.id;
          sfx("staffel", u.gestolpert>0 ? "fehlwechsel" : "uebergabe");
          staffelFeierUebergabe(u,naechster);   // TEAM-FEIER 3.3, s. dort; liest nur
        }
      }
      if(u.vizUebergabeT>0)u.vizUebergabeT=Math.max(0,u.vizUebergabeT-dtSicht);
      // ---- 3. ZIEL. Genau EIN Laeufer je Seite durchlaeuft in stepSpurt den Zielcheck (der
      // Schlusslaeufer, Bein art.jeSeite-1) — derselbe, dessen u.fertig dort tatsaechlich NEU
      // gesetzt wird; die uebrigen fuenf werden im selben Tick nur MITgesetzt (s. ":19979").
      // Der Wachposten haengt deshalb am Bein, nicht an "wurde gerade fertig", sonst loest
      // ein Sechser-Ziel den Ton sechsfach aus.
      if(u.fertig!=null && !u.vizZielGesehen && u.bein===(art.jeSeite-1)){
        u.vizZielGesehen=true; sfx("staffel","ziel");
        staffelFeierZiel(u,art);              // TEAM-FEIER 3.3, s. dort; liest nur
      }
    }
    // HUD rund um den Wechsel durchsichtig (s. staffelHudDurchsichtSetzen)
    staffelHudDurchsichtSetzen(LAEUFER.some(o=>(staffelNaechsterAmStart(o)&&(o.vizAnlauf||0)>0.3)||(staffelUebergabeZeit.has(o)&&staffelSichtUhr-staffelUebergabeZeit.get(o)<2.2)));
  }

  // ================== TEAM-FEIER STAFFEL (Feiermomente-Konzept 3.3, Phase 2, 11.10.) ==================
  // docs/design/team-publikum-feiermomente-konzept-30-09.md Abschnitt 3.3: das Publikum steht
  // schon im Bild -- die fuenf gerade nicht laufenden Teamkollegen im Innenfeld an ihrer
  // Wechselzone (ovalPunkt()). Duenner Adapter auf den Baukasten (teamFeierAusloesen/
  // teamFeierHaltung/teamFeierEffekte, s. Block "TEAM-FEIER" oben), exakt wie
  // hebenFeierAmUrteil() (Gewichtheben) und der Bruch-Haken in stepBuehne() (Breaking).
  //
  // VIER AUSLOESER, alle an Flanken, die es vorher schon gab:
  //   Uebergabe       stepStaffel(), Flanke `u.durch&&!u.vizDurchGesehen` (dort faellt schon
  //                   sfx uebergabe/fehlwechsel)                  -> staffelFeierUebergabe()
  //   Fuehrungswechsel updateHudBahn(), `staffelFuehrendeSeite` wechselt -> mittel, inline dort
  //   Team im Ziel    stepStaffel(), Flanke `vizZielGesehen` (Schlusslaeufer) -> staffelFeierZiel()
  //   Rennen entschieden  updateHudBahn() erster done-Frame -> endstandVormerken() loest
  //                   "finale" fuer den Sieger aus stand.seiten aus (seit 07.10. fuer alle Bahnen
  //                   gebaut); dieses Paket macht es auf dem Oval nur SICHTBAR (Effekte in
  //                   zeichneSpurt(), Huepfer der eingelaufenen Mannschaft).
  //
  // VERTRAG (Klasse A, Konzept Abschnitt 4): REINE ANZEIGE. Kein rr(), kein Math.random(),
  // kein Schreibzugriff auf irgendein Feld an `u`/`naechster` -- gelesen werden nur
  // u.seite/u.gestolpert/u.fertig/u.bein und Bildschirmpositionen ueber laeuferXY(). Beide
  // Funktionen kehren bei `stumm` SOFORT zurueck, noch bevor laeuferXY() fuer den Anker gerufen
  // wird -- NICHT, weil der rho/Pp-Messpfad (disziplinProbe()/miss-alle-disziplinen.mjs) hier
  // stumm waere (nachgemessen: ist er fuer Staffel nicht, `stumm` bleibt dort false, s.
  // Kopfkommentar bei teamFeierAusloesen weiter oben), sondern weil `stumm` an den vier
  // Stellen, an denen es wirklich true ist (stepSimStumm/bahnLauf/staffelPaarProbe/spieleBahn),
  // dasselbe strukturell folgenlose No-Op ist wie ueberall sonst in diesem Baukasten.
  // KONFETTI-ANKER (Konzept: laeuferXY() des ausloesenden Laeufers) -- mit EINER Abweichung,
  // gefunden in der Sichtprobe: die Ziellinie und die ganze Zielgerade liegen im oberen
  // Leinwand-Drittel, und genau dort liegt im Spiel das Bahn-HUD (#bahnHud mit "AKTUELL/
  // NAECHSTE" und dem Fuehrungsbalken, DOM ueber der Leinwand). Ein dort geworfenes Konfetti
  // (Scheitel 46-139 px ueber dem Anker) verschwand vollstaendig hinter den Kaesten. Die
  // Waagerechte bleibt die des Laeufers, die Senkrechte wird auf mindestens 0,66 H gezogen
  // (unteres Innenfeld): der Wurf steigt dann sichtbar ueber Innenfeld/Gegengerade auf und
  // bleibt unter dem HUD. Auf der Gegengeraden (y ~ 400) aendert sich nichts.
  const STAFFEL_FEIER_ANKER_MIN_Y=H*0.66;
  function staffelFeierAnker(p){ return p?{x:p.x,y:Math.max(p.y,STAFFEL_FEIER_ANKER_MIN_Y)}:null; }
  function staffelFeierUebergabe(u,naechster){
    if(stumm)return;
    // Anker = der Nehmer: er ist in diesem Tick schon aktiv und steht damit AUF der Laufspur
    // genau am Uebergabepunkt (laeuferXY(u) wuerde den Geber schon ins Innenfeld stellen).
    // ("klein" wirft ohnehin kein Konfetti -- der Anker ist nur der Vollstaendigkeit halber da.)
    const anker=staffelFeierAnker(laeuferXY(naechster));
    // FEHLWECHSEL (u.gestolpert>0 -- stepSpurt zaehlt es fuer den Geber im selben Tick, in dem
    // u.durch kippt, und bei der Staffel ist das die einzige Stelle, s. Kopf von stepStaffel):
    // KEINE Feier fuer die eigene Seite. Die Gegenseite freut sich klein, die patzende Seite
    // sackt kurz ein (opt.raunen, s. teamFeierAusloesen).
    if(u.gestolpert>0)teamFeierAusloesen(1-u.seite,"klein",anker,{raunen:true});
    else teamFeierAusloesen(u.seite,"klein",anker);
  }
  function staffelFeierZiel(u,art){
    if(stumm)return;
    const gegner=LAEUFER.find(o=>o.seite!==u.seite&&o.bein===(art.jeSeite-1));
    // SIEGER, wenn der Schlusslaeufer der Gegenseite noch nicht fertig ist (Konzept). Kommen
    // beide im SELBEN Tick an, entscheidet die Einlaufreihenfolge in rennFertig (dieselbe,
    // aus der bahnRangliste()/stand.seiten den Sieger lesen) -- sonst bekaeme der Sieger nur
    // "klein", weil der Gegner im Moment seiner Flanke formal schon `fertig` ist.
    const sieger=!gegner||gegner.fertig==null||rennFertig.indexOf(u)<rennFertig.indexOf(gegner);
    teamFeierAusloesen(u.seite,sieger?"gross":"klein",staffelFeierAnker(laeuferXY(u)));
  }
  // Laeuft fuer diese Seite gerade eine Feier? (fuer die Dimm-Aufhebung in zeichneSpurt():
  // ueber die ganze Feierdauer, nicht nur waehrend dy<0 -- sonst flackerte die Dimmung
  // zwischen zwei Huepfern an und aus).
  function teamFeierLaeuftFuer(seite){
    if(!teamFeiern.length)return false;
    const jetzt=jetztMs();
    return teamFeiern.some(f=>f.seite===seite&&jetzt-f.seitMs>=0&&jetzt-f.seitMs<=TEAM_FEIER_STUFEN[f.stufe].dauer);
  }
  // ANFEUERN OHNE EREIGNIS (Konzept 3.3, "die Welle"): wartende Teamkollegen an der
  // Wechselzone, der sich der EIGENE aktive Laeufer naehert (Abstand < 0,12 Runde in
  // Laufrichtung), wippen mit 3 px bei 3 Hz. Die Zone eines Wartenden ist sein eigenes
  // ovalAnteil() (er steht exakt auf einer Beingrenze, s. ovalPunkt()); verglichen wird modulo
  // EINE Runde, weil die Kollegen an der PHYSISCHEN Stelle stehen, an der der Laeufer gerade
  // vorbeikommt -- so wandert die Welle mit dem Laeufer ums Oval (Ziellinie -> Gegengerade ->
  // Ziellinie). Reines Lesen von u.pos ueber ovalAnteil(); Uhr jetztMs() (Befund B3,
  // Sonden-Modus deterministisch). Nur waehrend das Rennen laeuft (kein Wippen vor dem
  // Startschuss, in der Pause oder nach dem Ziel).
  const STAFFEL_ANFEUERN_ZONE=0.12, STAFFEL_ANFEUERN_AMP=3, STAFFEL_ANFEUERN_HZ=3;
  function staffelAnfeuernDy(u){
    if(done||!(rennT>0)||!(running||sondenAktiv))return 0;
    if(u.aktiv||u.fertig!=null)return 0;
    const laeufer=LAEUFER.find(o=>o.seite===u.seite&&o.aktiv&&o.fertig==null);
    if(!laeufer)return 0;
    // Dieselbe gezeichnete Position wie ovalPunkt() (beim Stolpern der festgehaltene Punkt).
    const la=(laeufer.stolper>0&&laeufer.vizStolperAnteil!=null)?laeufer.vizStolperAnteil:ovalAnteil(laeufer);
    const vorAus=((((ovalAnteil(u)-la)%1)+1)%1);   // Runden bis zur Zone, in Laufrichtung
    if(vorAus>=STAFFEL_ANFEUERN_ZONE)return 0;
    // Weich einsetzen (letzte 0,03 Runde vor der Schwelle), damit niemand auf einen Schlag losspringt.
    const ein=Math.min(1,(STAFFEL_ANFEUERN_ZONE-vorAus)/0.03);
    // |sin(pi*f*t)| hat f Huepfer je Sekunde; der Versatz je Bein laesst die Gruppe wellen.
    const phase=(u.bein||0)*0.9;
    return -Math.abs(Math.sin(Math.PI*STAFFEL_ANFEUERN_HZ*jetztMs()/1000+phase))*STAFFEL_ANFEUERN_AMP*ein;
  }
  // BILD EINER STAFFEL-FIGUR ALS PUBLIKUM: {publikum, dy, feiert, anfeuern}. Publikum ist, wer
  // gerade NICHT laeuft: die Wartenden im Innenfeld (`!u.aktiv`) und nach dem Zieleinlauf die
  // ganze eingelaufene Mannschaft inklusive Schlusslaeufer (`u.fertig!=null` -- er bleibt
  // formal `aktiv`, laeuft aber nicht mehr; ohne ihn huepfte beim Ziel-Jubel ausgerechnet der
  // Held nicht mit). Ausgenommen der Naechste im sichtbaren Anlauf (vizAnlauf>0,4, dieselbe
  // Schwelle wie `anlaufLaeuft` in zeichneSpurt): wer gerade auf die Bahn sprintet, huepft
  // nicht. dy = Huepfer (teamFeierHaltung, inkl. Einsacken der Gegenseite) + Anfeuern-Welle;
  // feiert = eine EIGENE Feier laeuft (hebt die Dimmung auf). Liest nur, schreibt nichts.
  function staffelFeierBild(u){
    const wartet=!u.aktiv&&u.fertig==null;
    if(!(!u.aktiv||u.fertig!=null)||(wartet&&u.vizAnlauf>0.4))return {publikum:false,dy:0,feiert:false,anfeuern:0};
    const anfeuern=staffelAnfeuernDy(u);
    return {publikum:true,dy:teamFeierHaltung(u).dy+anfeuern,feiert:teamFeierLaeuftFuer(u.seite),anfeuern};
  }

  // ---------------- LESEN: STAFFEL ----------------
  // Messpunkte sind die Uebergaben: je Abschnitt die Gesamtzeit (Etappe + Wechselbilanz, dieselbe
  // Zahl wie die Spalte "Gesamt" im Endstand, bahnTeamstand().gesamtVon) beider Teams.
  function liveStandStaffel(){
    const ts=bahnTeamstand();
    const beinN=Math.max(staffelBeineVon(0),staffelBeineVon(1));
    const gesamt=(u)=>u&&u.etappenZeit!=null?u.etappenZeit-(u.wechselKonto||0):null;
    const zeilen=[], diffs=[];
    let kum=0, kumGueltig=true;
    for(let b=0;b<beinN;b++){
      const h=LAEUFER.find(o=>o.seite===0&&o.bein===b), g=LAEUFER.find(o=>o.seite===1&&o.bein===b);
      const gh=gesamt(h), gg=gesamt(g);
      const st=(u,v)=>v!=null?lsZeit(v):(u&&u.aktiv?"läuft":"–");
      let delta="", kumTxt="";
      // GLEICHSTAND (Review PR #1560): unter der Anzeigeschaerfe (0,05 s) weder "−0,0" noch Heim gut.
      const gleich=(v)=>bahnSpanneAnzeige(Math.abs(v))<0.05;
      if(gh!=null&&gg!=null){ const d=gh-gg; diffs.push(gleich(d)?0:d); kum+=d; delta=gleich(d)?"±0,0":(d<0?"−":"+")+lsKomma(bahnSpanneAnzeige(Math.abs(d))); }
      else kumGueltig=false;
      if(kumGueltig&&gh!=null&&gg!=null)kumTxt=gleich(kum)?"gleichauf":(kum<0?lsVerein(0):lsVerein(1))+" "+lsKomma(bahnSpanneAnzeige(Math.abs(kum)));
      zeilen.push({id:"b"+b,rang:String(b+1),name:(h?lsKurz(h.n,9):"–")+" / "+(g?lsKurz(g.n,9):"–"),
        wertL:st(h,gh),wertR:st(g,gg),abstand:delta,gutL:gh!=null&&gg!=null&&!gleich(gh-gg)&&gh<gg,gutR:gh!=null&&gg!=null&&!gleich(gh-gg)&&gg<gh,
        kum:kumTxt,dim:gh==null&&gg==null&&!(h&&h.aktiv)&&!(g&&g.aktiv),blink:!!((h&&h.aktiv)||(g&&g.aktiv))});
    }
    // FUEHRUNG JETZT: dieselbe Quelle wie #bhDelta und die Kopfzeile (staffelZeitDelta()).
    const fertig=ts.gewertet;
    const d=staffelZeitDelta();
    let chance=null, progTxt="offen";
    // AM ZIEL: Sieger mit Vorsprung (dieselbe Zeile wie der Sieger-Banner, ts.bannerZusatz), Gleichstand ohne Sieger.
    if(fertig){ chance=ts.seiten[0]>ts.seiten[1]?1:ts.seiten[1]>ts.seiten[0]?0:0.5;
      progTxt=chance===0.5?"Gleichstand":(chance===1?lsVerein(0):lsVerein(1))+" gewinnt"+(ts.bannerZusatz?" "+ts.bannerZusatz:""); }
    else if(!d.unklar){
      const offenBeine=Math.max(...[0,1].map(s=>LAEUFER.filter(o=>o.seite===s&&o.etappenZeit==null).length));
      const zeiten=LAEUFER.filter(o=>o.etappenZeit!=null).map(o=>o.etappenZeit);
      let sdBein=lsStreuung(diffs);
      if(sdBein==null||diffs.length<2)sdBein=zeiten.length?0.12*zeiten.reduce((a,b)=>a+b,0)/zeiten.length:null;
      if(sdBein!=null&&offenBeine>0){
        const vor=(d.seite===0?1:-1)*d.delta;
        chance=lsPhi(vor/(sdBein*Math.sqrt(offenBeine)));
        progTxt=chance>=0.5?lsVerein(0)+" "+Math.round(chance*100)+" %":lsVerein(1)+" "+Math.round((1-chance)*100)+" %";
      }
    }
    const fuehrungTxt=d.unklar?"—":(d.delta>0?lsVerein(d.seite)+" +"+lsKomma(bahnSpanneAnzeige(d.delta))+" s":"gleichauf");
    const band=[
      {k:"Führung",v:fuehrungTxt,z:"Abschnitt "+Math.min(beinN,1+Math.max(...[0,1].map(s=>LAEUFER.filter(o=>o.seite===s&&o.etappenZeit!=null).length)))+"/"+beinN},
      {k:"Siegchance",chance:chance,prog:true},
      {k:"Abschnitte",v:diffs.filter(x=>x<0).length+" : "+diffs.filter(x=>x>0).length,z:"gewonnen"}];
    return {typ:"staffel",titel:"STAFFEL",messpunkte:null,aktiv:"jetzt",auto:true,
      spalten:{name:"Abschnitt · Läufer"},zeilen,
      fuss:{links:lsVerein(0),mitte:"Prognose "+progTxt,rechts:lsVerein(1)},
      grundlage:fertig?"Endstand · gewertet nach Zieleinlauf":"Prognose aus der Führung und der Streuung der gelaufenen Abschnitte",band};
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Staffel-Zweig des Zieleinlaufs aus stepSpurt() (alle Laeufer der Seite fertig, Bilanz, Bein-Duell),
  // Aufruf dort als `if(BA().staffel)staffelZielEinlauf(u); else {...}` an derselben Stelle. Kein rr().
  function staffelZielEinlauf(u){
    // Die MANNSCHAFT ist im Ziel, nicht der Schlusslaeufer. Alle sechs bekommen
    // dieselbe Zeit und denselben Platz — eine Staffel wird als Team gewertet.
    if(u.beineListe)staffelBeinZeitBuchen(u);   // Doppellaeufer: s. dort
    else u.etappenZeit=rennT-(u.startT||0)-u.wechselVerlust;
    const team=LAEUFER.filter(o=>o.seite===u.seite);
    for(const o of team){ if(o.fertig==null){o.fertig=rennT; rennFertig.push(o);} }
    // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): der erste
    // Zieleinlauf einer Seite ist bei der Staffel ein EINMALIGES Ereignis (die
    // Mannschaft ist im Ziel, nicht ein Einzelner) -- immer big.
    feed(u.seite,u.n+" bringt die Staffel ins Ziel — "+fmtZielzeit(rennT)+".",true,undefined,"zieleinlauf");
    // B4.6 ANWEISUNGSBILANZ (Marke und Zug, Fable 4.2): hat sich der Rennplan gelohnt?
    if(u.haltung==="angreifen")u.zugErgebnis=u.zugBilanz>=0?"getragen":"eingebrochen";
    if(u.haltung){ const b=staffelBilanz(u.seite); feedEreignis(u.seite,b.text);
      // Duell des LETZTEN Beins: nach dem zweiten Zieleinlauf laeuft updateHudBahn()
      // nicht mehr, deshalb hier (feed/callout sind im stummen Messpfad No-Ops).
      staffelBeinDuellPruefen(); }
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Wechsel-Zweig aus stepSpurt() (Uebergabezeit, Marke, Patzer, fliegender Gewinn, Wechselkonto),
  // Aufruf dort als `if(BA().staffel && u.beinBis<1 && u.pos>=u.beinBis){ staffelWechsel(u,strecke); continue; }` --
  // das `continue` bleibt im Chassis. Dieselben drei rr() (zwei fuer die Streuung, eins fuer den Patzer) in derselben Folge.
  function staffelWechsel(u,strecke){
    // ---- WECHSEL. Der Stab geht weiter, und beide sind daran beteiligt: geprueft wird
    // mit dem Schnitt aus dem Wechselwert des Abgebenden und des Annehmenden. Misslingt
    // er, verliert die MANNSCHAFT Zeit — nicht der Einzelne. Genau deshalb zaehlt in
    // dieser Disziplin die Teamzeit und nicht die eigene.
    // NUR EIN LAEUFER GEMELDET (unterbesetzt, s. `staffelBeinZiel` in bauSpurt): das naechste
    // Bein ist sein eigenes, er ist also selbst `naechster`. Er geht trotzdem durch die
    // Wechselzone wie jeder andere (Stab ablegen und neu aufnehmen, Uebergabezeit aus seinem
    // eigenen TECHNIK) — sonst sparte ein Ein-Mann-Team alle k-1 Wechsel und lief schneller
    // als eines mit zwei Laeufern (gemessen: 30 statt 14 Siege von 30 in einer Paarung).
    const selbst=!!(u.beineListe&&u.beineListe[u.beineIdx+1]===u.bein+1);
    const naechster=selbst?u:LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein+1);
    const uebergabePos=u.beinBis;
    // Unterbesetzt: das Wechselkonto (Teil des Einzelwerts) zaehlt nur die Uebergaben an
    // seinem ERSTEN Bein, wie bei jedem anderen Laeufer; die uebrigen landen in
    // `wechselKontoZusatz` (nur Anzeige/Diagnose). Voll besetzt sind beide Schalter true.
    const geberErstes=!u.beineListe||u.beineIdx===0;
    u.aktiv=false; u.pos=u.beinBis; u.durch=true;
    if(u.beineListe)staffelBeinZeitBuchen(u);
    else u.etappenZeit=rennT-(u.startT||0)-u.wechselVerlust;
    // ZUG-ERGEBNIS am Beinende (B4.6 Anweisungsbilanz) — nur Buchhaltung, s. zugBilanz.
    if(u.haltung==="angreifen")u.zugErgebnis=u.zugBilanz>=0?"getragen":"eingebrochen";
    // Allein: schon jetzt auf das naechste Bein umsetzen, damit Beingrenzen und Fliegender
    // Start unten fuer DIESES Bein rechnen.
    if(selbst)staffelNaechstesBein(u);
    if(naechster){
      const nehmerErstes=!naechster.beineListe||(!selbst&&naechster.beineIdx===0);
      // Ein Doppellaeufer, der den Stab ein zweites Mal nimmt: wieder "unterwegs" fuer die
      // Anzeige (u.durch kippt beim naechsten Abgeben erneut, s. vizDurchGesehen).
      if(naechster.beineListe&&naechster.beineFertig>0){
        naechster.durch=false; naechster.vizDurchGesehen=false;
      }
      naechster.aktiv=true; naechster.pos=uebergabePos; naechster.startT=rennT;
      // ============ DIE UEBERGABE IST EINE ZEIT, KEIN MUENZWURF ============
      // Vorher war der Wechsel ein Ja/Nein: mit Wahrscheinlichkeit `gut` sauber, sonst
      // eine feste Strafe. Das ist aus zwei Gruenden schlecht.
      //
      // ERSTENS MISST ES NICHTS. Jeder Laeufer ist an hoechstens zwei Uebergaben
      // beteiligt, der Start- und der Schlusslaeufer sogar nur an einer. Ein Muenzwurf
      // mit ein bis zwei Wuerfen je Spieler ist als Mass unbrauchbar — die Streuung
      // erschlaegt das Koennen. Nachgemessen blieb die Rangtreue der Staffel damit bei
      // rho 0,31 je Spiel, obwohl sie ueber die Saison schon 0,67 erreichte: die
      // Mechanik belohnte das Richtige, aber viel zu laut.
      //
      // ZWEITENS IST ES UNREALISTISCH. Eine Stabuebergabe gelingt nicht oder
      // misslingt — sie ist schneller oder langsamer. Der Unterschied zwischen einem
      // guten und einem mittelmaessigen Wechsel sind Zehntel, nicht ein Totalausfall.
      //
      // Jetzt: der Zeitverlust faellt STUFENLOS aus dem Schnitt beider
      // TECHNIK-Werte — beide sind daran beteiligt, wie schon vorher. Der echte
      // Patzer bleibt als seltener Ausreisser erhalten, sonst faellt das Drama weg,
      // das eine Staffel ausmacht.
      const koennen=(u.TECHNIK+naechster.TECHNIK)/2;
      let verlust=Math.max(WECHSEL_MIN,WECHSEL_MAX-koennen*WECHSEL_K);
      // AUSFUEHRUNG (13.09., s. den ausfuehrlichen Block an WECHSEL_STREU_MAX oben).
      // Bis hierher stand der Verlust damit FEST — dieselben zwei Laeufer ergaben in
      // jedem Rennen dieselbe Zahl, und das Rennen war ein Abspielen statt eines
      // Wettkampfs. Zwei Wuerfe ergeben eine dreiecksfoermige Streuung um 0: das
      // Timing in der Wechselzone sitzt meistens ungefaehr, selten sehr gut und selten
      // schlecht. Die Breite engt das Koennen ein, ein gutes Paar schwankt also
      // weniger — die Rangtreue bleibt dadurch am TECHNIK-Wert haengen.
      const streu0=Math.max(WECHSEL_STREU_MIN,WECHSEL_STREU_MAX-koennen*WECHSEL_STREU_K);
      // B1 MARKE (Staffel "Marke und Zug"): die Haltung des NEHMERS ist seine Anlaufmarke.
      // Ohne `naechster.marke` (Schalter aus) ist `mk` null und alle drei Stellen unten
      // rechnen Zeichen fuer Zeichen die alte Formel — gleiche Zahl und Reihenfolge der
      // rr()-Zuege, die Marke multipliziert nur Breite und Schwelle.
      const mk=naechster.marke?STAFFEL_MARKE[naechster.marke]:null;
      // STAFFEL O7 "EINGESPIELTE PAARE" (s. Kopfkommentar bei staffelPaarVon): ohne Paar-Felder
      // null, dann rechnen die beiden O7-Stellen unten (Streuung hier, Q weiter unten) nichts.
      const paar=staffelPaarVon(u,naechster);
      let streu=mk?streu0*mk.s:streu0;
      if(paar&&paar.eingespielt){ streu*=STAFFEL_PAAR_STREU_DAEMPFUNG; naechster.wechselPaarGedaempft=true; }
      verlust=Math.max(WECHSEL_MIN,verlust+streu*((rr()+rr())-1));
      // VERLAESSLICHKEIT. ROBUST heisst in der Staffel so (s. BAHN_ART.staffel.lang)
      // und war dort ebenso arbeitslos wie WUCHT: es federt sonst Rempler ab, und
      // gerempelt wird hier nicht. Jetzt senkt es die Chance auf den echten Patzer —
      // genau das, was "verlaesslich" heisst. Gerechnet wird mit dem Schnitt beider
      // Beteiligten, wie beim Koennen auch.
      const verlaesslich=(u.ROBUST+naechster.ROBUST)/2;
      // Boden jetzt WECHSEL_PATZER_MIN statt 0,01: der alte Boden hat die ganze
      // Formel darueber ueberschrieben (der Ausdruck wird bei den ueblichen Werten
      // negativ) und den Patzer damit auf 1 % je Wechsel eingefroren — s. den Block
      // an WECHSEL_STREU_MAX oben, Ursache 2.
      const patzerChance0=Math.max(WECHSEL_PATZER_MIN,WECHSEL_PATZER-koennen*WECHSEL_PATZER_K
                                      -verlaesslich*WECHSEL_ROBUST_K);
      const patzer=rr()<(mk?patzerChance0*mk.p:patzerChance0);
      if(patzer)verlust+=WECHSEL_PATZER_KOSTEN
        *Math.max(0.40,1-naechster.WENDIGKEIT*(BA().wendigErholt??0));
      // B1 FLIEGENDER GEWINN (K4/ST-P1, Konzept 3.2): der Nehmer laeuft auf seine Marke
      // los und "hat schon Tempo", wenn der Stab kommt. Q aus TECHNIK beider (Hand),
      // ENDTEMPO des Gebers (Einlauf), ANTRITT des Nehmers (Anlauf) und WUCHT beider
      // ("Absprache", Spirit/Charisma). netto = verlust - gewinn; negativ heisst: der
      // Wechsel war SCHNELLER als ein Stand-Start. Ohne Marke (Schalter aus) ist
      // netto===verlust und der Zweig unten der alte.
      let netto=verlust;
      if(mk){
        let Q=0.35*koennen/100+0.20*u.ENDTEMPO/100+0.20*naechster.ANTRITT/100
          +0.25*((u.WUCHT+naechster.WUCHT)/2)/100;
        // STAFFEL O7: das eingespielte Paar trifft die Marke besser — Summand auf Q.
        if(paar){ Q+=paar.bonus; naechster.wechselPaarWirkung=paar.bonus; }
        const gewinn=(staffelMarkeZug.fliegMax||0)*Q*mk.g;
        netto=verlust-gewinn;
        naechster.wechselNetto=netto; naechster.wechselGewinn=gewinn; naechster.wechselPatzer=patzer;
      }
      if(netto<0){
        // GEWINN PHYSISCH: der Nehmer steht 0,65*|netto| Sekunden weiter vorn (dieselbe
        // 0,65, mit der ein Verlust unten als Stolpern auf 35 % Tempo wirkt — Gewinn
        // und Verlust sind damit symmetrisch). `startT` rueckt um denselben Betrag vor
        // (K4 woertlich: "er startet in der Uhr frueher"), damit die ETAPPENZEIT ein
        // Stand-Start-Mass bleibt und der Gewinn allein im Wechselkonto steht — kein
        // Bein-Bias. Kein rr(), deterministisch aus den Werten beider.
        const vorlauf=-netto*0.65;
        naechster.startT=rennT-vorlauf;
        naechster.pos=Math.min(naechster.beinBis,naechster.pos+tempoVon(naechster)*vorlauf/strecke);
        verlust=netto;
      } else if(mk){
        verlust=netto;
      }
      // Der Verlust ist physisch: der Annehmende steht so lange im Weg wie er dauert.
      // Damit schlaegt er auf die Teamzeit durch, entscheidet also wirklich Rennen.
      if(verlust>0)naechster.stolper=verlust;
      // ...und er wird aus der ETAPPENZEIT des Annehmenden herausgerechnet.
      //
      // Sonst zahlt er zweimal: einmal ueber die laengere Etappe, einmal ueber das
      // Konto. Schlimmer noch, es verzerrt die Abschnitte gegeneinander — der
      // STARTLAEUFER bekommt gar keine Uebergabe und ist damit systematisch schnell,
      // ohne besser zu sein. Nachgemessen (40 Rennen) lief Bein 1 im Schnitt 1,92 s
      // bei einer mittleren Eignung von 41,5, waehrend Bein 5 bei Eignung 51,9 auf
      // 2,11 s kam: die Etappenzeit mass den ABSCHNITT und erst danach den Laeufer.
      //
      // Der Faktor 0,65: waehrend `stolper` laeuft, kommt der Laeufer nicht zum
      // Stehen, sondern auf 35 % Tempo (s. tempoVon) — verloren geht also rund
      // zwei Drittel der Stolperdauer.
      // (Ein fliegender GEWINN, verlust<0, ist oben schon ueber `startT` aus der Etappe
      // herausgerechnet — hier nur der Verlust.)
      if(verlust>0)naechster.wechselVerlust+=verlust*0.65;
      // ...und er wird BEIDEN angeschrieben, je zur Haelfte, in Sekunden. Ohne dieses
      // Konto stuende der Abgebende nach seinem eigenen Patzer sauber da (seine
      // Etappenzeit ist zu dem Zeitpunkt schon gestoppt) und der Annehmende buesste
      // allein dafuer.
      if(geberErstes)u.wechselKonto-=verlust/2;
      else u.wechselKontoZusatz=(u.wechselKontoZusatz||0)-verlust/2;
      if(nehmerErstes)naechster.wechselKonto-=verlust/2;
      else naechster.wechselKontoZusatz=(naechster.wechselKontoZusatz||0)-verlust/2;
      u.wechselN++; naechster.wechselN++;
      if(patzer){
        naechster.reserve=Math.max(0,naechster.reserve-12);
        u.gestolpert++;
        staffelFehlwechselAnzeige.add(naechster);   // nur Anzeige (Taumel-Pose statt Anlaufen), s. staffelAnzeigeBewegung
        schwebe({...laeuferSchwebeXY(u,-20),txt:"Wechsel verpatzt",life:1.2,crit:true,_laeufer:u.id});
        // HIGHLIGHT-SCHAERFUNG (Broadcast Runde 2, Vorschlag 1, 26.09.): eine verpatzte
        // Uebergabe ist der Staffel-Moment schlechthin (die "Fumble"-Entsprechung) --
        // selten (nur bei `patzer`) und sofort verstaendlich.
        // B4.2 (Marke und Zug): bei weiter Marke sagt die Zeile, woran es lag.
        feed(u.seite,u.n+(selbst?" verliert in der Wechselzone den Stab":" verpatzt die Übergabe an "+naechster.n)
          +(naechster.marke==="angreifen"?" bei weiter Marke":"")+" — "+fmtDauer(verlust)+" verloren.",true,undefined,"uebergabeVerpatzt");
      } else if(selbst){
        // Allein unterwegs (unterbesetzt): kein Partner, nur die Wechselzone.
        schwebe({...laeuferSchwebeXY(u,-20),txt:"allein weiter",life:.8,crit:false,_laeufer:u.id});
        feedEreignis(u.seite,u.n+" läuft allein weiter — "+fmtDauer(Math.max(0,verlust))+" in der Wechselzone.");
      } else if(mk){
        // B4.2 WECHSEL-ZEILE MIT VORZEICHEN (Konzept 3.5, die Schwimm-Zahl): gewonnen
        // oder verloren gegenueber einem Stand-Start, dazu die Marke des Nehmers.
        schwebe({...laeuferSchwebeXY(u,-20),txt:verlust<0?"scharf!":"Stab weiter",life:.8,crit:false,_laeufer:u.id});
        const art2=naechster.marke==="angreifen"?"scharfer Wechsel":naechster.marke==="absichern"?"sicher übergeben":"Wechsel";
        feedEreignis(u.seite,u.n+" → "+naechster.n+": "+art2+" "
          +(verlust<0?"−"+fmtDauer(-verlust)+" gewonnen":"+"+fmtDauer(verlust))+".");
      } else {
        schwebe({...laeuferSchwebeXY(u,-20),txt:"Stab weiter",life:.7,crit:false,_laeufer:u.id});
        feedEreignis(u.seite,u.n+" übergibt an "+naechster.n+" — "+fmtDauer(verlust)+" im Wechsel.");
      }
    }
    // Unterbesetzt: hat er noch ein Bein, geht er (mit seiner Erschoepfung) in dessen
    // Wechselzone und wartet dort. Erst NACH der Suche nach `naechster` umgesetzt, weil die
    // Suche ueber `bein` laeuft.
    if(!selbst&&u.beineListe&&u.beineIdx+1<u.beineListe.length){
      staffelNaechstesBein(u);
      u.pos=u.beinVon;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen (direkt nach tempoVon()), Aufruf dort als
  // `if(u.haltung==="angreifen")staffelZugBilanz(u,dt);` -- `haltung` traegt nur ein Staffel-Laeufer. Kein rr().
  function staffelZugBilanz(u,dt){
    // STAFFEL "MARKE UND ZUG" (B2/B4.5): ZUG-BILANZ des Angreifers — wie viel Zeit der
    // Angriff gegenueber Normal bisher gebracht (+) oder gekostet (-) hat. In diesem Tick
    // legt er die Strecke von h*dt Normal-Sekunden in dt zurueck, gewinnt also (h-1)*dt.
    // Reine Buchhaltung + Anzeige (kein rr(), nie zurueckgelesen in tempoVon()/wert()):
    // faellt die Bilanz unter null, ist der Vorsprung aus der ersten Beinhaelfte
    // aufgebraucht — "er bricht ein, der Angriff traegt nicht" (Konzept 3.3/3.5.5).
    u.zugBilanz=(u.zugBilanz||0)+(zugFaktor(u)-1)*dt;
    if(!u.zugEingebrochen && u.zugBilanz<0){
      u.zugEingebrochen=true;
      schwebe({...laeuferSchwebeXY(u,-20),txt:"bricht ein",life:1.2,crit:true,_laeufer:u.id});
      const dz=staffelZeitDelta();
      feed(u.seite,u.n+" bricht ein — der Angriff trägt nicht.",
        !dz.unklar&&dz.seite===u.seite,undefined,"einbruch");
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen (Anfang des Schritts, nach stationsDuellSchritt()), Aufruf dort als
  // `if(BA().staffel)staffelVerlaufMitschreiben();`. Kein rr().
  function staffelVerlaufMitschreiben(){
    // BROADCAST-HUD: Verlaufspuffer je Seite mitschreiben (nur push, s. Deklaration
    // an fortschrittVerlauf oben). Push-only bei echtem Fortschritt haelt den
    // Puffer klein und monoton in `p`, genau was staffelZeitDelta fuer die
    // Interpolation braucht.
    for(let s=0;s<bahnSeitenN();s++){
      const p=gesamtfortschritt(s), buf=fortschrittVerlauf[s];
      if(!buf.length||p>buf[buf.length-1].p)buf.push({t:rennT,p});
    }
  }

  // ===================================================================================
  // SONDEN STAFFEL (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenStaffel()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenStaffel(){ return {
    // GANZE RUNDE (17.11.): Kalibrier-/Sondenschnittstelle der Staffel-Puste. `staffelRundePuste(neu)`
    // setzt Felder von BAHN_ART.staffel.rundePuste fuer diese Sitzung (nur Messskripte),
    // `staffelRundeLauf(saat)` faehrt ein stummes Duell und liefert je Laeufer tiefsten Stand/Einbruch.
    staffelRundePuste:(neu)=>{
      const P=BAHN_ART.staffel.rundePuste;
      if(P&&neu&&typeof neu==="object")for(const k of Object.keys(neu))if(k in P)P[k]=neu[k];
      if(neu&&typeof neu==="object"){
        for(const k of ["kraftBasis","kraftSpanne","leerTempoBasis","zehrKoeff","zehrExponent"])
          if(Number.isFinite(neu[k]))BAHN_ART.staffel[k]=neu[k];
        if(neu.plaene&&typeof neu.plaene==="object")for(const [id,w] of Object.entries(neu.plaene))
          if(BAHN_ART.staffel.plaene[id])Object.assign(BAHN_ART.staffel.plaene[id],w);
      }
      const S=BAHN_ART.staffel;
      return P?{...P, kraftBasis:S.kraftBasis, kraftSpanne:S.kraftSpanne, leerTempoBasis:S.leerTempoBasis,
        zehrKoeff:S.zehrKoeff, zehrExponent:S.zehrExponent}:null;
    },
    // `jeSeite` (optional, 17.11. Review S1): Laeufer/Beine je Seite fuer diesen einen Lauf (2..6) --
    // die Liga und der Pod laufen meist k = 4; ohne Angabe bleibt es das Duell mit art.jeSeite (6).
    staffelRundeLauf:(saat,jeSeite)=>{
      const S=BAHN_ART.staffel, jsAlt=S.jeSeite;
      if(Number.isInteger(jeSeite)&&jeSeite>=1&&jeSeite<=6)S.jeSeite=jeSeite;
      const M=MOTOREN.staffel, g=M.sichern(); M.vorher();
      let guard=0; stumm=true;
      try{ M.bau(saat||1337); while(!done&&rennT<bahnMaxT()&&guard<20000){ stepSpurt(1/60); guard++; } }
      finally{ stumm=false; S.jeSeite=jsAlt; }
      const erg={zeit:+rennT.toFixed(3), laeufer:staffelRundeStand()};
      M.zurueck(g);
      return erg;
    },
    // BLICK UND GANG (07.12.): je Laeufer die gezeichnete Richtung (blickAus-Schluessel 0 hinten, 1 links,
    // 2 vorn, 3 rechts), ob er laeuft, ob er taumelt, und der Bildschirmpunkt -- dieselbe Quelle wie die
    // Zeichnung (staffelAnzeigeBewegung, laeuferXY). Reine Anzeige-Sonde.
    staffelBlickProbe:()=>BA().staffel?LAEUFER.map(u=>{ const b=staffelAnzeigeBewegung(u), p=laeuferXY(u);
      return {n:u.n,seite:u.seite,bein:u.bein,aktiv:!!u.aktiv,fertig:u.fertig!=null,stolper:u.stolper>0,
        anteil:+ovalAnteil(u).toFixed(4),x:Math.round(p.x),y:Math.round(p.y),r:b.r,laeuft:b.laeuft,sturz:b.sturz}; }):null,
    staffelFeierProbe:()=>BA().staffel?LAEUFER.map(u=>({id:u.id,seite:u.seite,bein:u.bein,aktiv:!!u.aktiv,
      fertig:u.fertig!=null,gestolpert:u.gestolpert||0,anteil:ovalAnteil(u),...staffelFeierBild(u)})):null,
    // STAFFEL "MARKE UND ZUG" (Paket O2, 04.10.) — QA-SCHALTER nach dem Muster
    // sandsackVorschau(): der EINZIGE Weg, `staffelMarkeZug.aktiv` einzuschalten. Ein echtes
    // Spiel laeuft ohne ihn exakt wie vorher (Isolationsnachweis s. Kopfkommentar bei
    // STAFFEL_MARKE). staffelMarkeZug(true,{modus,fliegMax}) schaltet ein, (false) aus.
    // `modus`: "ki" (Standard, Automatik Stufe 1), "kader", "normal", "angreifen",
    // "absichern", "zufall". Wirkt ab dem naechsten Rennaufbau (bauSpurt).
    staffelMarkeZug:(an,opt)=>{
      const o=opt||{};
      staffelMarkeZug=an
        ?{aktiv:true, modus:o.modus||"ki", fliegMax:o.fliegMax!=null?+o.fliegMax:0.24}
        :{aktiv:false, modus:"ki", fliegMax:0.24};
      return {...staffelMarkeZug};
    },
    // STAFFEL O7 "EINGESPIELTE PAARE" — MESS-SONDE (11.10.), s. staffelPaarSondeSetzen(). Ein
    // echtes Spiel ruft das nie; der Bonus kommt dort ausschliesslich ueber die Aufstellung.
    // staffelPaarSonde({modus:"zufall"|"alle"|"stufe", spiele, stufen}) schaltet ein,
    // staffelPaarSonde(null) aus. Wirkt ab dem naechsten Rennaufbau (bauSpurt).
    staffelPaarSonde:(opt)=>{
      staffelPaarSonde=opt&&typeof opt==="object"
        ?{modus:opt.modus||"zufall", spiele:opt.spiele!=null?+opt.spiele:null,
          stufen:Array.isArray(opt.stufen)?opt.stufen.map(Number):null}
        :null;
      return staffelPaarSonde?{...staffelPaarSonde}:null;
    },
    // Je Laeufer einer Staffel die O7-Felder — welcher Bonus aus Aufstellung/Sonde anlag, welcher
    // Geber erwartet war und was im Wechsel davon tatsaechlich wirkte (`wirkung` = Summand auf Q,
    // `gedaempft` = engere Streuung). Mit `saat`: baut und faehrt EIN Rennen stumm (derselbe
    // M.bau()/M.lauf()-Pfad wie spieleBahn()) und stellt den vorherigen Zustand danach wieder her;
    // ohne `saat`: liest das gerade gebaute/laufende Rennen. Fuer scripts/verify-staffel-o7-
    // eingespielte-paare-paket-11-10.mjs. Kein eigener rr()-Zug, kein Eingriff in die Simulation.
    staffelPaarProbe:(saat)=>{
      const lesen=()=>LAEUFER.map(u=>({n:u.n, seite:u.seite, bein:u.bein,
        bonus:u.wechselPaarBonus??null, geber:u.wechselPaarGeber??null,
        eingespielt:u.wechselPaarEingespielt??null, wirkung:u.wechselPaarWirkung??null,
        gedaempft:!!u.wechselPaarGedaempft, gewinn:u.wechselGewinn??null, marke:u.marke??null,
        etappe:u.etappenZeit??null, wechselKonto:+(u.wechselKonto||0).toFixed(6)}));
      if(saat==null)return BA().staffel?lesen():null;
      const M=MOTOREN.staffel; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      stumm=true;
      try{ M.bau(saat); M.lauf(); return lesen(); }
      finally{ stumm=false; M.zurueck(g); }
    },
    // BREAK-EVEN-SONDE (Konzept 5.2/7.4): faehrt fuer jeden Laeufer der echten Kader (nach
    // M.bau, also mit Slot/Form/Trait-Werten) SEIN Bein isoliert dreimal — Normal, Angreifen,
    // Absichern — mit genau der tempoVon()-Formel des Rennens, ohne Wechsel und ohne rr().
    // `gewinnAngriff` > 0 heisst: der Angriff traegt (schneller als Normal). Reine Diagnose;
    // rennT/LAEUFER/Kader werden vollstaendig wiederhergestellt.
    staffelZugProbe:(opt)=>{
      const o=opt||{}, n=o.n||8, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN.staffel, gesichert=M.sichern(), kaderVorher={SQUAD,OPP};
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const zeilen=[];
      const beinZeit=(u0,haltung)=>{
        const u={...u0, haltung, pos:u0.beinVon, startT:0, stolper:0, huerde:0, kraft:0,
          leer:false, imSchatten:false, wechsel:0};
        const dt=1/60, strecke=W-170; let t=0; rennT=0;
        while(t<30){
          rennT+=dt; t+=dt;
          const sch=tempoVon(u)*dt/strecke;
          if(u.pos+sch>=u.beinBis){ t-=dt*(1-(u.beinBis-u.pos)/sch); break; }
          u.pos+=sch;
        }
        return t;
      };
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            M.bau(saat0+i*schritt);
            for(const u of LAEUFER){
              const tn=beinZeit(u,null), ta=beinZeit(u,"angreifen"), ts=beinZeit(u,"absichern");
              zeilen.push({label:v?v.label:null, n:u.n, bein:u.bein, pers:u.pers,
                traeger:+staffelTraeger(u).toFixed(1), stehen:u.STEHEN,
                normal:+tn.toFixed(4), angreifen:+ta.toFixed(4), absichern:+ts.toFixed(4),
                gewinnAngriff:+(tn-ta).toFixed(4)});
            }
          }
        }
      } finally {
        M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return zeilen;
    },
    // RENN-STATISTIK (Konzept 5.3/7.3): je Rennen Sieger, Zielabstand, Patzer, Angriffe
    // getragen/eingebrochen, Fuehrungswechsel ueber die Strecke (wer erreicht jeden
    // Fortschritt 1..99 % zuerst, aus fortschrittVerlauf) und die vergebenen Haltungen —
    // mit dem GERADE gesetzten Schalterstand. Dieselbe Saatfolge wie disziplinProbe, damit
    // "Sieger kippt" zwischen zwei Schalterstaenden je Rennen vergleichbar ist.
    staffelRennStatistik:(opt)=>{
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN.staffel, gesichert=M.sichern(), kaderVorher={SQUAD,OPP};
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const art=BAHN_ART.staffel, altJeSeite=art.jeSeite;
      if(o.jeSeite)art.jeSeite=o.jeSeite;
      const rennen=[], mutatorenVorher=MUTATOREN;
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=zieheMutatorenWieSpiel(20260823+i*15485863);   // wie disziplinProbe "je-spiel"
            M.bau(saat0+i*schritt); M.lauf();
            const z=[0,1].map(s=>{ const u=LAEUFER.find(x=>x.seite===s&&x.fertig!=null); return u?u.fertig:null; });
            const zeitBei=(s,p)=>{ const b=fortschrittVerlauf[s]; const k=b.findIndex(pt=>pt.p>=p); return k<0?Infinity:b[k].t; };
            let fw=0, vorn=null;
            for(let k=1;k<=99;k++){
              const t0=zeitBei(0,k/100), t1=zeitBei(1,k/100);
              if(t0===t1)continue;
              const f=t0<t1?0:1; if(vorn!=null&&f!==vorn)fw++; vorn=f;
            }
            const zaehl=(feld,wert)=>LAEUFER.filter(u=>u[feld]===wert).length;
            rennen.push({label:v?v.label:null, saat:saat0+i*schritt,
              sieger:z[0]==null?1:z[1]==null?0:(z[0]<=z[1]?0:1),
              abstand:z[0]!=null&&z[1]!=null?+Math.abs(z[0]-z[1]).toFixed(4):null,
              patzer:LAEUFER.reduce((s,u)=>s+(u.gestolpert||0),0),
              getragen:zaehl("zugErgebnis","getragen"), eingebrochen:zaehl("zugErgebnis","eingebrochen"),
              fuehrungswechsel:fw,
              bein:{angreifen:zaehl("haltung","angreifen"), absichern:zaehl("haltung","absichern"), normal:zaehl("haltung","normal")},
              marke:{angreifen:zaehl("marke","angreifen"), absichern:zaehl("marke","absichern"), normal:zaehl("marke","normal")},
              gewinnSumme:+LAEUFER.reduce((s,u)=>s+(u.wechselGewinn||0),0).toFixed(4)});
          }
        }
      } finally {
        art.jeSeite=altJeSeite; MUTATOREN=mutatorenVorher;
        M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return rennen;
    },
    // STAFFEL-VIZ-PROBE (Ziel 6, Opus-Plan Abschnitt 5.2/6): rein diagnostisch, wie
    // cypherVizProbe direkt oberhalb — liest die stepStaffel()-eigenen viz*-Felder aller
    // LAEUFER von aussen. `vizInitDoneGesetzt:false` bei EINEM Laeufer beweist bereits, dass
    // stepStaffel() fuer das laufende Rennen noch nie aufgerufen wurde (die Lazy-Init in
    // stepStaffel setzt es beim allerersten Durchlauf) — das ist der schaerfere, code-nahe
    // Ton-Leck-Beweis fuer Geschwister-Bahn-Disziplinen (Takeshi/Zeitfahren/Spurt teilen
    // sich sfx()-Klangbausteine mit Staffel bis auf die Frequenz hinaus, ein reiner
    // Oszillator-Fingerabdruck waere dort mehrdeutig): stepStaffel() ist die EINZIGE Stelle,
    // die sfx("staffel",...) aufruft, und sie wird ausschliesslich ueber bahnBewegung()
    // erreicht, gegated auf art.staffel — laeuft eine andere Bahn-Disziplin, bleibt jedes
    // vizInitDoneGesetzt hier false. Reines Lesen, kein Einfluss auf die Simulation.
    staffelVizProbe:()=>(typeof LAEUFER!=="undefined"?LAEUFER:[]).map(u=>({
      n:u.n, seite:u.seite, bein:u.bein, aktiv:!!u.aktiv, durch:!!u.durch,
      vizInitDoneGesetzt:u.vizInitDone!==undefined,
      vizAnlauf:u.vizAnlauf===undefined?null:+u.vizAnlauf.toFixed(3),
      vizUebergabeT:u.vizUebergabeT===undefined?null:+u.vizUebergabeT.toFixed(3)})),
  }; }

