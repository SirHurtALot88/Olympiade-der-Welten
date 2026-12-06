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

