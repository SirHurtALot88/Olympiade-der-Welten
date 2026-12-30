  // ================== I-SPY BEWEGT SICH (stepSchatzsuche, PR 3, Konzept 5.2) ==================
  // docs/design/i-spy-schatzsuche-konzept-21-09.md Abschnitt 5.2. Angeschlossen ueber
  // buehnenBewegung() oben, exklusiv auf `art.schatzsuche` gegated.
  //
  // HARTER VERTRAG WIE BEI stepFechten()/stepTennis() (Kommentar dort woertlich
  // uebernommen): niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/
  // u.lunge/buehneAkt/buehneZeiger/done anfassen — geschrieben werden AUSSCHLIESSLICH neue,
  // praesentationale viz*-Felder. Alle Phasen lesen ausschliesslich u.aktuell/
  // u.runden[u.aktuell]/buehneAkt/u.lunge/u.id-Hashes (Konzept 5.2, letzter Satz) —
  // disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktion mit jedem Frame
  // mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt.
  //
  // ZUSTAENDE (u.vizPhase, wie im Konzept benannt): "gehen" (0-35% der Zugzeit, Gleitflug
  // zum Fundort, NAECHER()-Vorbild aus stepShowcase()/stepKuer() hier als lineare
  // Interpolation, weil die Zugzeit mit 0,625s zu kurz fuer eine spuerbare Exponential-
  // Naeherung ist), "suchen" (35% bis zur Sub-Skill-abhaengigen oberen Grenze — ein starker
  // Knacker ist SICHTBAR frueher fertig, Konzept: "reine viz*-Arithmetik ... kein rr(),
  // keine gemessene Zahl bewegt sich"), "ergebnis" (Rest der Zugzeit), "idle" (kein Fundort
  // diesen Tick gewaehlt — der Teilnehmer bleibt stehen, kein Ausfallschritt ins Leere).
  // Die "leicht gebeugte" Suchpose (Konzept: "Ausfallpose wie u.lunge") braucht KEIN neues
  // Feld: stepBuehne() setzt u.lunge=0,5 bei jeder Enthuellung und baut es ueber 0,5s ab
  // (":14767"/":14934" ff.) — bei einer 0,625s-Zugzeit ist u.lunge damit ueber fast die
  // gesamte "suchen"-Phase hinweg noch >0, exakt das Fenster, das die Suchpose braucht,
  // ohne dass diese Funktion u.lunge je SCHREIBT (verboten, s. Vertrag oben).
  const ISPY_VIZ_GEHEN_ANTEIL=0.35;
  const ISPY_VIZ_SUCHE_STARK_ENDE=0.60, ISPY_VIZ_SUCHE_SCHWACH_ENDE=0.80;
  const ISPY_VIZ_STARK_SCHWELLE=60;
  const ISPY_VIZ_JUBEL_T=0.35, ISPY_VIZ_KOPFSCHUETTEL_T=0.30;
  // SCHLOSS-KLICK-TAKT (PR 4, TON_KATALOG["i-spy"].schloss): alle 0,12s ein leiser Klick
  // waehrend "suchen" -- kurz genug, um bei der kuerzesten Suchphase (0,25 x 0,625s =
  // 0,156s bei starkem Knacker) wenigstens einmal zu klicken, lang genug, um bei der
  // laengsten (0,45 x 0,625s = 0,281s) nicht wie ein Dauerrasseln zu klingen.
  const ISPY_TON_SCHLOSS_INTERVALL=0.12;
  // STARTPLATZ AM RAND, bevor der erste Fundort enthuellt ist (Konzept-Vertrag "solange
  // vizX==null" wie bei stepKuer/stepShowcase) — Heim links, Gast rechts, genau die Seite,
  // die `naeher` in ispySeiteTick() (":14680") schon fuer die Truhenwahl bevorzugt.
  // AUSSENRAND DER EIGENEN HAELFTE (I1, Split-Screen, Broadcast-Optik-Recherche 27.09.):
  // x=0,045/0,955 lagen schon VOR dem Split ganz am linken/rechten Bildrand -- nach dem
  // Split ist das automatisch der Aussenrand GENAU der eigenen Haelfte (Heim-Fundorte
  // 4-46 %, Gast-Fundorte 54-96 %, s. ispyFundortXY()), ohne dass diese Funktion selbst
  // etwas anders rechnen muesste. EINE HALLE (16.11.): der Split ist zurueckgenommen; x bleibt
  // die eigene Aussenwand der Halle, die Hoehe ist auf H*0,24..0,70 gestaucht, damit die
  // Namensschilder der Wartenden nicht ins Zugtabellen-Band unten ragen.
  function ispyHeimatXY(u){
    const seite=TEILNEHMER.filter(x=>x.side===u.side);
    const i=Math.max(0,seite.indexOf(u));
    const n=Math.max(1,seite.length-1);
    return {x:u.side===0?W*0.045:W*0.955, y:H*0.24+(H*0.46)*(seite.length>1?i/n:0.5)};
  }
  // ZYKLUS STATT ENTHUELLUNGSTAKT (Darstellungsrunde 16.11., Chris: "sichtbare Wege",
  // "Verweilen mit Fortschrittsbalken"): stepBuehne() enthuellt EINEN Teilnehmer je
  // `rundenDauer` (60/384 s), reihum ueber alle Teilnehmer (buehneQueue, s. bauBuehne()). Die
  // Phasenuhr unten lief bisher gegen `rundenDauer` selbst -- Gehen, Suchen und Ergebnis waren
  // nach 0,16 s durch, der Lauf dauerte 0,05 s (sah aus wie Teleport), danach stand jeder
  // ~1,7 s im Ergebnis. Jetzt laeuft die Bilduhr ueber die Zeit bis zur NAECHSTEN eigenen
  // Enthuellung (rundenDauer x Teilnehmerzahl), mit 8 % Puffer, damit das Ergebnis vor dem
  // naechsten Lauf noch sichtbar steht. Reine Anzeige: dieselben viz*-Felder wie bisher, kein
  // rr(), Enthuellungsreihenfolge und u.summe unberuehrt.
  function ispyVizZyklus(art){
    return art.rundenDauer*Math.max(1,TEILNEHMER.length)*0.92;
  }
  function stepSchatzsuche(dt,art){
    if(!TEILNEHMER.length)return;
    ispyHalleAnwenden();
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild: stepFechten()s/stepTennis()s
    // u.vizFechtAktuell-/u.vizSchlagAktuell-Vergleich). I-Spy hat kein Brett und keinen
    // Ballwechsel-Partner — jeder Teilnehmer laeuft fuer sich, deshalb eine Schleife ueber
    // ALLE Teilnehmer wie bei Tennis/Fechten, nicht nur ueber ein Paar.
    for(const u of TEILNEHMER){
      if(u.vizIspyAktuell==null)u.vizIspyAktuell=-1;
      if(u.vizX==null){ const h=ispyHeimatXY(u); u.vizX=h.x; u.vizY=h.y; }
      if(u.aktuell>=0 && u.aktuell!==u.vizIspyAktuell){
        u.vizIspyAktuell=u.aktuell;
        const r=u.runden[u.aktuell];
        u.vizIspyVonX=u.vizX; u.vizIspyVonY=u.vizY;
        if(r&&r.fundort!=null){
          // GEZEICHNETES Laufziel aus ISPY_VISUELLES_LAYOUT (s. Kommentar bei
          // ISPY_LAYOUT_VARIANTEN oben) statt art.fundorte direkt — dieselbe Karte, die
          // bodenSchatzsuche() diesem Spiel schon zeichnet. r.fundort bleibt der
          // MECHANISCHE Fundort-Index (ispySeiteTick()), unveraendert.
          const vis=(ISPY_VISUELLES_LAYOUT&&ISPY_VISUELLES_LAYOUT[r.fundort])||art.fundorte[r.fundort];
          // EINE HALLE: `u.side` waehlt das eigene Fach des Doppelmoebels (ispyStandXY) -- der Laeufer zielt auf
          // seine EIGENE Truhe (s. ispyFundortXY()-Kommentar), nie auf die des Gegners.
          const ziel=ispyStandXY(vis,u.side);
          u.vizIspyZielX=ziel.x; u.vizIspyZielY=ziel.y;
          // STARKER KNACKER WIRD FRUEHER FERTIG (Konzept 5.2): die obere Grenze der
          // "suchen"-Phase kommt aus dem Sub-Skill, der DIESEN Fund entschieden hat
          // (ISPY_RAETSEL_SUBSKILL[r.art], dieselbe Tabelle, die ispyBesterWeg() oben fuer
          // die Erfolgschance liest) — reine viz*-Arithmetik, kein rr(), keine gemessene
          // Zahl bewegt sich; die optische Antwort auf Chris' "loest es schneller" (1.3).
          const skill=ISPY_RAETSEL_SUBSKILL[r.art];
          u.vizIspySuchEnde=(skill&&u[skill]>=ISPY_VIZ_STARK_SCHWELLE)
            ?ISPY_VIZ_SUCHE_STARK_ENDE:ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          u.vizIspyErfolg=r.ereignis===art.erfolgWort;
          u.vizIspyStufe=r.stufe||1;
          // WELCHEN SUB-SKILL DIESER ZUG BRAUCHT (28a, Task #129 Punkt 28): reines
          // Lesefeld fuer die Sprechblasen-Ikone in zeichneSchatzsuche() -- derselbe `skill`
          // zwei Zeilen darueber, nur auf `u` gemerkt statt nur lokal verwendet. Kein neuer
          // Wert, keine zweite Berechnung.
          u.vizIspySkill=skill||null;
          // REAGIEREN (Konzept 5.2, "Tick-Beginn, wenn r.reaktion aus PR 2 gesetzt ist"):
          // r.reaktion ist ein reines Lesefeld aus baueSchatzsuche() (PR 2, ":14654"/
          // ":14661") — markiert einen Laeufer, der auf ein sichtbares gegnerisches
          // Ereignis reagiert (R-2). zeichneSchatzsuche() liest dieses Feld waehrend der
          // ganzen "gehen"-Phase fuer die gestrichelte Linie + das Ausrufezeichen.
          u.vizIspyReaktion=!!r.reaktion;
          // KNACK-MOTOR V2 (17.11.): echter Balkenstand vor/nach diesem Zug (r.fv/r.fn, Anteil am
          // Aufwand der Truhe) fuer ispyVerweilFortschritt(); Schubser als Schwebetext und Stoss.
          u.vizIspyFv=r.fv!=null?r.fv:null; u.vizIspyFn=r.fn!=null?r.fn:null;
          // RUHIG (27.12.): Weiterraetseln und Ansetzen haben noch kein Ergebnis (kein Ton, kein Kopfschuetteln); wer
          // ansetzt, bleibt den ganzen Zug ueber dran, ein Fehlversuch ist immer sichtbar.
          u.vizIspyStill=!!(r.ruhe&&!r.versuch); u.vizIspyFehl=!!(r.ruhe&&r.versuch&&r.versuch!=="an"&&!u.vizIspyErfolg);
          if(r.versuch==="an"){ u.vizIspyStill=true; u.vizIspySuchEnde=1; }
          u.vizIspyStoss=0;
          if(r.schubs){
            const S=r.schubs, opfer=S.rolle==="opfer";
            const txt=opfer
              ?({treffer:"weggeschubst!",ausgewichen:"weicht aus",abgeprallt:"hält stand",haenger:"Gerangel",foul:"Foul!"}[S.ausgang])
              :({treffer:"schubst",ausgewichen:"drängt",abgeprallt:"prallt ab",haenger:"Gerangel",foul:"Foul — Zeitstrafe"}[S.ausgang]);
            if(opfer&&(S.ausgang==="treffer"||S.ausgang==="ausgewichen"))u.vizIspyStoss=S.ausgang==="treffer"?1:0.5;
            if(txt&&(opfer||S.ausgang!=="ausgewichen"))
              schwebe({x:u.vizIspyZielX,y:u.vizIspyZielY-38,txt,life:1.1,crit:S.ausgang==="treffer"&&opfer});
          }
          u.vizPhase="gehen";
          // ALARM-TON (TON_KATALOG["i-spy"].alarm, Konzept 5.4: "wenn die Reaktion der
          // Gegenseite beginnt"): genau an dieser Kante, dem Moment, in dem PR 2s
          // r.reaktion sichtbar wird und der Laeufer lossgeschickt wird -- kein neuer
          // Vergleichszustand noetig, die Kante ist dieselbe "frisch enthuellt"-Kante wie
          // fuer jeden anderen Zug auch.
          if(u.vizIspyReaktion)sfx("i-spy","alarm");
        } else {
          // KEIN ZIEL DIESEN TICK (Konzept-Rechner: "punkte:0, ereignis:art.failWort" ohne
          // fundort, wenn keine Truhe frei/sichtbar war) — der Teilnehmer bleibt stehen.
          u.vizIspyZielX=u.vizX; u.vizIspyZielY=u.vizY;
          u.vizIspySuchEnde=ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          u.vizIspyErfolg=false; u.vizIspyStufe=0; u.vizIspyReaktion=false;
          u.vizIspySkill=null;
          u.vizIspyFv=null; u.vizIspyFn=null; u.vizIspyStoss=0;
          u.vizIspyStill=!!(r&&r.ruhe); u.vizIspyFehl=false;
          u.vizPhase="idle";
        }
        u.vizIspyT=0;
        // SCHLOSS-ZAEHLER (TON_KATALOG["i-spy"].schloss) fuer jeden neuen Zug zurueckgesetzt,
        // s. Klick-Zaehlung in der Phasen-Uhren-Schleife unten.
        u.vizIspySchlossN=0;
      }
    }
    // PHASEN-UHREN. Getrennt von der Erkennungs-Schleife oben, damit ein frisch
    // enthuellter Teilnehmer im SELBEN Frame schon eine (winzige) Fortschrittszahl bekommt
    // statt einen Frame lang bei 0 zu haengen — dieselbe Reihenfolge wie
    // stepFechten()/stepTennis().
    const T=ispyVizZyklus(art);
    const klickTakt=ISPY_TON_SCHLOSS_INTERVALL*(art.rundenDauer>0?T/art.rundenDauer:1);
    for(const u of TEILNEHMER){
      u.vizIspyT=(u.vizIspyT||0)+dt;
      const anteil=T>0?Math.min(1,u.vizIspyT/T):1;
      if(u.vizPhase!=="idle"){
        const suchEnde=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
        if(anteil<ISPY_VIZ_GEHEN_ANTEIL){
          u.vizPhase="gehen";
          const g=ISPY_VIZ_GEHEN_ANTEIL>0?Math.min(1,anteil/ISPY_VIZ_GEHEN_ANTEIL):1;
          u.vizX=u.vizIspyVonX+(u.vizIspyZielX-u.vizIspyVonX)*g;
          u.vizY=u.vizIspyVonY+(u.vizIspyZielY-u.vizIspyVonY)*g;
        } else if(anteil<suchEnde){
          u.vizPhase="suchen"; u.vizX=u.vizIspyZielX; u.vizY=u.vizIspyZielY;
          // SCHUBSER (Knack-Motor V2): wer weggeschubst wurde, wird kurz vom Fach weggestossen
          // und kommt zurueck -- reiner Zeichenversatz auf den Standplatz (s. ispyStandXY()).
          if(u.vizIspyStoss>0){
            const g=Math.min(1,(anteil-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,suchEnde-ISPY_VIZ_GEHEN_ANTEIL));
            u.vizX+=(u.side===1?1:-1)*14*u.vizIspyStoss*Math.max(0,1-g*1.6);
          }
          // SCHLOSS-KLICKS (TON_KATALOG["i-spy"].schloss, Konzept 5.4: "tonKlick leise,
          // wiederholt -- Phase suchen"): zeitgetriebener Zaehler, KEIN rr()-Verbrauch,
          // dasselbe Zaehler-Vergleichsmuster wie TON_KATALOG.climbing.griff/-.zug
          // (u.vizGriffN/u.vizZugN, ":27759"/":27763") -- hier auf u.vizIspyT statt einem
          // Motorzustand, weil "suchen" selbst keinen zaehlbaren Fortschrittswert hat.
          const klickN=Math.floor((u.vizIspyT-ISPY_VIZ_GEHEN_ANTEIL*T)/klickTakt);
          if(klickN>(u.vizIspySchlossN||0)){ u.vizIspySchlossN=klickN; sfx("i-spy","schloss"); }
        } else {
          u.vizX=u.vizIspyZielX; u.vizY=u.vizIspyZielY;
          if(u.vizPhase!=="ergebnis"){
            u.vizPhase="ergebnis";
            // EINMAL-AUSLOeSER beim Betreten von "ergebnis" (Vorbild: stepFechten()s
            // vizFunkeT-Zuendung an der Phasen-Kante): Jubel-Huepfer bei Erfolg,
            // Kopfschuetteln bei Fehlschlag. Der "+X"-Schweber selbst kommt bereits
            // generisch aus stepBuehne()s schwebe()-Aufruf (unveraendert seit PR 1/2) —
            // hier wird nur die KOeRPERREAKTION ausgeloest.
            // KNACK-MOTOR V2 (17.11.): ein Zug ohne Knacken ist Fortschritt am Balken, kein
            // Scheitern -- Kopfschuetteln/Fehl-Ton nur noch, wenn er (fast) nichts geschafft hat.
            const v2Arbeit=u.vizIspyFv!=null&&!u.vizIspyErfolg;
            const v2Wenig=u.vizIspyFehl||(!u.vizIspyStill&&v2Arbeit&&(u.vizIspyFn-u.vizIspyFv)<0.15);
            if(u.vizIspyErfolg)u.vizJubelT=ISPY_VIZ_JUBEL_T;
            else if(v2Wenig||(!v2Arbeit&&!u.vizIspyStill))u.vizIspyKopfschuettelT=ISPY_VIZ_KOPFSCHUETTEL_T;
            // ERFOLGS-/FEHL-TON (TON_KATALOG["i-spy"].geknackt/.tresor/.fehl, Konzept 5.4):
            // dieselbe Phasenkante, "tresor" (der krasse Fund) nur bei Stufe 3, sonst
            // "geknackt" fuer Notiz/Akte -- u.vizIspyStufe/-Erfolg kommen unveraendert aus
            // der Erkennungsschleife oben (r.stufe/r.ereignis===art.erfolgWort), kein
            // neuer Zustand.
            if(u.vizIspyErfolg)sfx("i-spy",u.vizIspyStufe===3?"tresor":"geknackt");
            else if(v2Wenig||(!v2Arbeit&&!u.vizIspyStill))sfx("i-spy","fehl");
          }
        }
      }
      if(u.vizJubelT>0)u.vizJubelT=Math.max(0,u.vizJubelT-dt);
      if(u.vizIspyKopfschuettelT>0)u.vizIspyKopfschuettelT=Math.max(0,u.vizIspyKopfschuettelT-dt);
      // ANTI-FREEZE (M1-Muster wie stepFechten()s vizFechtBounceT/stepTennis()s
      // vizSchlagBounceT): laeuft IMMER, auch in "idle" — ein wartender/zielloser
      // Teilnehmer wippt statt einzufrieren. `+u.id` phasenverschiebt jeden Teilnehmer
      // gegen die anderen, damit nicht alle im Gleichtakt wippen.
      u.vizIspyBounceT=(u.vizIspyBounceT||0)+dt;
      u.vizIspyBob=Math.sin(u.vizIspyBounceT*5+u.id)*1.3;
    }
  }
  // ================== I-SPY: TEILNEHMER-BILD (PR 3, Konzept 5.2/5.3) ==================
  // Exklusiv auf `art.schatzsuche` gegated (BUEHNE_ART["i-spy"]) — dasselbe Muster wie die
  // sechs Zweige davor in zeichneBuehne(). Position kommt ausschliesslich aus
  // stepSchatzsuche()s u.vizX/u.vizY (Fallback ispyHeimatXY(), solange stepSchatzsuche()
  // noch nie gelaufen ist — derselbe "solange vizX==null"-Vertrag wie bei stepKuer/
  // stepShowcase). `true` schaltet den istIspy()-Requisitenblock in zeichneSprite() frei
  // (Lupe an der Hand, nur waehrend u.vizPhase==="suchen").
  // ANTEIL DES EIGENEN BILDZYKLUS (0..1), aus u.vizIspyT und ispyVizZyklus() -- dieselbe Uhr,
  // gegen die stepSchatzsuche() die Phasen schaltet. Reine Ablesung.
  function ispyZyklusAnteil(u,art){
    const T=ispyVizZyklus(art);
    return T>0?Math.max(0,Math.min(1,(u.vizIspyT||0)/T)):1;
  }
  // FORTSCHRITT DES VERWEILENS (Chris 16.11.: "Verweilen mit Fortschrittsbalken"): 0..1 ueber die
  // "suchen"-Phase. Der Ausgang steht bei der Enthuellung schon fest (u.vizIspyErfolg) -- ein
  // Fehlversuch stockt sichtbar kurz vor dem Ziel (Konzept fable-kontakt-interaktionen-16-11.md
  // 4.2 Baustein 3: "knapp gescheitert: Balken stockt bei 90 %"), ein Erfolg laeuft durch.
  // Der Starke ist frueher fertig (u.vizIspySuchEnde, Konzept 5.2). Kein rr(), nur Ablesung.
  function ispyVerweilFortschritt(u,art){
    const a=ispyZyklusAnteil(u,art);
    const ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
    const p=Math.max(0,Math.min(1,(a-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,ende-ISPY_VIZ_GEHEN_ANTEIL)));
    // KNACK-MOTOR V2 (17.11.): der Balken zeigt den ECHTEN Fortschritt an der Truhe, von r.fv
    // nach r.fn (beim Knacken 1) -- ein Tresor braucht sichtbar mehr Zuege als eine Notiz, und
    // ein Starker fuellt ihn je Zug weiter.
    if(u.vizIspyFv!=null&&u.vizIspyFn!=null)return u.vizIspyFv+(u.vizIspyFn-u.vizIspyFv)*p;
    return u.vizIspyErfolg?p:Math.min(p,0.86);
  }
  // NAMENSSCHILDER OHNE UEBERLAPPUNG (Chris 23.12.): frueher standen Name, Punkte und Zugzaehler fest 44/56/66 px unter jeder
  // Figur und lagen ueber Nachbarn und Fundorten. Jetzt EIN Schild (Name, Punkte) je Figur, nach allen Figuren gezeichnet, an
  // der ersten freien von sieben Stellen; sonst an der mit der kleinsten Ueberdeckung. Der Zugzaehler je Figur entfaellt (der
  // Zug steht oben im Kasten und unten im Zugband). Die gewaehlte Stelle bleibt, solange sie frei ist (kein Flackern). Reine
  // Anzeige: kein rr(), nichts am Teilnehmerobjekt (WeakMap).
  // PUNKTE = Stand NACH der Enthuellung wie Bug und Ticker (stepBuehne() bucht dort auf u.summe, Opus-Review #1533); nur das
  // "+N" ueber dem Kopf kommt erst im Ergebnis.
  const ispySchildStelle=new WeakMap();
  function ispySchilderZeichnen(art,schilder){
    const belegt=[];
    // Hindernisse: die Figuren selbst (Kopf bis Verweilbalken) und die Doppelmoebel samt Sternen und Skill-Zeile.
    for(const s of schilder){
      belegt.push({l:s.x-15,r:s.x+15,t:s.y-36,b:s.y+31,u:s.u});
      // Lupe und Denkblase ueber dem Kopf: auch das eigene Schild bleibt darunter bzw. daneben.
      const ph=s.u.vizPhase;
      if(ph==="suchen"||ph==="gehen"||ph==="idle")belegt.push({l:s.x-14,r:s.x+14,t:s.y-(ph==="suchen"?76:52),b:s.y-36});
    }
    for(const [idx,f] of (art.fundorte||[]).entries()){
      const p=ispyFundortXY((ISPY_VISUELLES_LAYOUT&&ISPY_VISUELLES_LAYOUT[idx])||f);
      belegt.push({l:p.x-26,r:p.x+26,t:p.y-39,b:p.y+11});
    }
    const ueber=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineJoin="round";
    for(const s of schilder){
      const u=s.u, name=u.n.length>13?u.n.slice(0,12)+"…":u.n, pkt=String(u.summe)+" Pkt";
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      const w=Math.max(ctx.measureText(name).width,ctx.measureText(pkt).width)+4, h=22;
      // Stellen als [Mitte x, Oberkante y]: darunter, tiefer, rechts, links, unten rechts, unten links, ueber dem Kopf.
      const stellen=[
        [s.x,s.y+32],[s.x,s.y+50],[s.x+17+w/2,s.y-6],[s.x-17-w/2,s.y-6],
        [s.x+w/2+4,s.y+32],[s.x-w/2-4,s.y+32],[s.x,s.y-100],
      ];
      const kasten=([cx,top])=>{
        const mx=Math.max(w/2+2,Math.min(W-w/2-2,cx)), my=Math.max(2,Math.min(H-h-2,top));
        return {l:mx-w/2,r:mx+w/2,t:my,b:my+h};
      };
      const deckung=k=>belegt.reduce((a,o)=>o.u===u?a:a+ueber(k,o),0);
      let wahl=ispySchildStelle.get(u);
      if(wahl==null||deckung(kasten(stellen[wahl]))>0){
        let beste=Infinity; wahl=0;
        for(let i=0;i<stellen.length;i++){
          const d=deckung(kasten(stellen[i]));
          if(d<beste){ beste=d; wahl=i; }
          if(d===0)break;
        }
        ispySchildStelle.set(u,wahl);
      }
      const k=kasten(stellen[wahl]), mx=(k.l+k.r)/2;
      belegt.push(k);
      ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      ctx.strokeText(name,mx,k.t+6); ctx.fillStyle=s.c; ctx.fillText(name,mx,k.t+6);
      setzeFont(ctx,"400 9px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.strokeText(pkt,mx,k.t+17); ctx.fillStyle="#dfe6ef"; ctx.fillText(pkt,mx,k.t+17);
    }
    ctx.restore();
  }
  function zeichneSchatzsuche(art){
    if(!TEILNEHMER.length)return;
    ispyHalleAnwenden();
    const posMap=new Map();
    // SICHTBARE WEGE (Chris 16.11.: "man soll sehen, wohin jeder Spieler laeuft"). Eigener
    // Durchgang VOR allen Figuren, damit keine Linie ueber einem Kopf liegt. Waehrend "gehen":
    // gestrichelter Weg vom Laeufer zu seinem Fach (Teamfarbe; gelb, wenn er auf einen
    // gegnerischen Fund reagiert, Konzept 5.2), dahinter die schon gelaufene Spur blass, am Ziel
    // ein pulsierender Ring auf dem Boden. Waehrend "suchen"/"ergebnis" bleibt die Spur noch
    // stehen und blendet aus -- so liest man auch nach der Ankunft, woher jemand kam. Liest nur
    // vizIspyVon*/vizIspyZiel*/vizX/vizY (stepSchatzsuche()), schreibt nichts.
    for(const u of TEILNEHMER){
      if(u.vizIspyVonX==null||u.vizIspyZielX==null||u.vizPhase==null||u.vizPhase==="idle")continue;
      const c=u.side===0?css("--home"):css("--away");
      const fuss=17;
      const x=u.vizX!=null?u.vizX:u.vizIspyVonX, y=u.vizY!=null?u.vizY:u.vizIspyVonY;
      const a=ispyZyklusAnteil(u,art);
      ctx.save(); ctx.lineCap="round";
      if(u.vizPhase==="gehen"){
        ctx.globalAlpha=0.35; ctx.strokeStyle=c; ctx.lineWidth=2.4;
        ctx.beginPath(); ctx.moveTo(u.vizIspyVonX,u.vizIspyVonY+fuss); ctx.lineTo(x,y+fuss); ctx.stroke();
        // dunkle Unterlage, damit der Weg auf hellem Boden (Rasen, Hof) lesbar bleibt
        ctx.globalAlpha=0.55; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=4;
        ctx.beginPath(); ctx.moveTo(x,y+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        ctx.globalAlpha=0.95; ctx.strokeStyle=u.vizIspyReaktion?"#f2d75a":c; ctx.lineWidth=2.2;
        ctx.setLineDash([6,4]); ctx.lineDashOffset=-buehneT*30;
        ctx.beginPath(); ctx.moveTo(x,y+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        ctx.setLineDash([]);
        const puls=0.5+0.5*Math.sin(buehneT*9+u.id);
        ctx.globalAlpha=0.55+0.35*puls; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.ellipse(u.vizIspyZielX,u.vizIspyZielY+fuss,9+2*puls,3.5+0.8*puls,0,0,Math.PI*2); ctx.stroke();
      } else {
        const rest=Math.max(0,1-(a-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,1-ISPY_VIZ_GEHEN_ANTEIL)*1.6);
        if(rest>0){
          ctx.globalAlpha=0.28*rest; ctx.strokeStyle=c; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(u.vizIspyVonX,u.vizIspyVonY+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        }
      }
      ctx.restore();
    }
    const schilder=[];
    [0,1].forEach(side=>{
      const g=TEILNEHMER.filter(u=>u.side===side);
      const c=side===0?css("--home"):css("--away");
      g.forEach(u=>{
        const heim=ispyHeimatXY(u);
        const x=u.vizX!=null?u.vizX:heim.x, y=(u.vizY!=null?u.vizY:heim.y)+(u.vizIspyBob||0);
        posMap.set(u.id,{x,y});

        // REAGIEREN (Konzept 5.2): gestrichelte Linie vom Laeufer zum Fundort +
        // Ausrufezeichen ueber dem Kopf, waehrend der "gehen"-Phase des Ticks, in dem
        // r.reaktion gesetzt war (Vorbild: die Ansage-Linien der Arena, ":12683" ff., hier
        // gestrichelt zum ZIEL statt eines Fokus-Rings um den Laeufer selbst).
        // Die gestrichelte Linie selbst zeichnet seit 16.11. der Wege-Durchgang oben (gelb).
        if(u.vizPhase==="gehen"&&u.vizIspyReaktion){
          ctx.save();
          setzeFont(ctx,"800 13px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
          ctx.textAlign="center"; ctx.textBaseline="alphabetic";
          ctx.fillText("!",x,y-46);
          ctx.restore();
        }

        // GROSSES LUPENSYMBOL UEBER DEM KOPF (Konzept 5.3: "Ring, Griff, Blinken im Takt
        // von buehneAkt") — zusaetzlich zur kleinen Requisite an der Hand
        // (DISZIPLIN_PROP["i-spy"], s. istIspy()-Aufrufstelle in zeichneSprite), nur
        // waehrend "suchen".
        if(u.vizPhase==="suchen"){
          ctx.save();
          ctx.globalAlpha=0.55+0.45*Math.abs(Math.sin(buehneAkt*20));
          ctx.translate(x,y-52);
          ctx.strokeStyle="#6b4a2e"; ctx.lineWidth=1.8; ctx.lineCap="round";
          ctx.beginPath(); ctx.moveTo(-3,3); ctx.lineTo(3,9); ctx.stroke();
          ctx.fillStyle="rgba(200,225,255,.30)"; ctx.strokeStyle="#e8e2d0"; ctx.lineWidth=1.4;
          ctx.beginPath(); ctx.arc(-3,-2,6.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        // SPRECHBLASEN-IKONEN (28a, Q8, Task #129 Punkt 28, Chris 13.10.): "verschiedene
        // Icons ... um zu sehen was der Spieler gerade denkt und tun will" — die grosse
        // Lupe oben beantwortet nur "er sucht etwas", nicht WELCHEN Sub-Skill. Drei
        // Zustaende, alle reine viz*-Ablesung, kein rr():
        //  - "suchen": Skill-Kuerzel (dieselbe Badge-Sprache wie ispyFundortBadge() am
        //    Fundort selbst, Kuerzel aus u.vizIspySkill via ISPY_SKILL_KUERZEL) OBERHALB der
        //    Lupe (y-70, die Lupe selbst reicht nur bis etwa y-60 -- geprueft per Screenshot-
        //    Zoom, s. PR-Beschreibung, erster Entwurf bei x+15,y-58 ueberlappte den Lupenring)
        //    -- der Zuschauer sieht, AN WELCHEM Fundort-Typ dieser Spieler gerade arbeitet,
        //    ohne das Ergebnis zu verraten (ISPY_SKILL_KUERZEL/u.vizIspySkill sind beide
        //    bereits VOR dem Wurf feststehende Referenzdaten).
        //  - "gehen" OHNE Reaktion (die MIT Reaktion behaelt ihr eigenes "!"-Bild, s. oben):
        //    ein Pfeil -- "will dorthin" (Q8-Tabelle, Konzept Abschnitt 3.8).
        //  - "idle" (kein Ziel diesen Tick, Teilnehmer bleibt stehen): "…" -- derselbe
        //    "wartet"-Fall, den die Q8-Tabelle fuer I-Spy vorsieht (dort fuer einen besetzten
        //    Fundort gedacht, hier schon heute erreichbar, wenn kein Fundort frei/sichtbar
        //    war — 28b/die Besetzungsregel selbst bleibt Papier, s. Konzeptdokument).
        if(u.vizPhase==="suchen"&&u.vizIspySkill){
          const kuerzel=ISPY_SKILL_KUERZEL[u.vizIspySkill]||u.vizIspySkill;
          ispySprechblase(x,y-70,kuerzel,"#9fd8c2");
        } else if(u.vizPhase==="gehen"&&!u.vizIspyReaktion){
          ispySprechblase(x,y-46,"→","#dfe6ef");
        } else if(u.vizPhase==="idle"){
          ispySprechblase(x,y-46,"…","#8a93a3");
        }

        ctx.globalAlpha=0.20; ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(x,y+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;

        // JUBEL/KOPFSCHUeTTELN (Konzept 5.2 "ergebnis"): kleiner Sprung nach oben bei
        // Erfolg (u.vizJubelT), kleines seitliches Wackeln bei Fehlschlag
        // (u.vizIspyKopfschuettelT) — reine Bildschirm-Verschiebung des Zeichenpunkts,
        // die Sprite-Zeichnung selbst bleibt unangetastet.
        let dx=0, dy2=0;
        if(u.vizJubelT>0){
          dy2=-Math.sin(Math.min(1,1-u.vizJubelT/ISPY_VIZ_JUBEL_T)*Math.PI)*10;
        } else if(u.vizIspyKopfschuettelT>0){
          dx=Math.sin(u.vizIspyKopfschuettelT*40)*3;
        }
        zeichneSprite(ctx,u,x+dx,y+dy2,true);

        // ERGEBNIS AN DER TRUHE (Konzept 5.1: "leere Truhe mit offenem Deckel" / "eine
        // angebrochene Truhe ... mit sichtbarem Riss und '+15%'-Anzeige"): ephemere
        // Ueberlagerung genau an DIESES Teilnehmers eigenem Fundort, nur waehrend seiner
        // "ergebnis"-Phase — liest ausschliesslich die eigenen, bereits enthuellten
        // viz*-Felder (vizIspyErfolg/vizIspyStufe). Keine Rekonstruktion eines globalen
        // Truhenstands: jede Seite spielt ohnehin ihre eigene, unabhaengige Truhenkopie
        // (s. Kopfkommentar bei baueSchatzsuche(), "ARCHITEKTUR-ENTSCHEIDUNG").
        if(u.vizPhase==="ergebnis"){
          ctx.save(); ctx.translate(x,y-30);
          if(u.vizIspyErfolg){
            ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.6;
            ctx.beginPath(); ctx.moveTo(-9,4); ctx.quadraticCurveTo(0,-10,9,4); ctx.stroke();
          } else if(u.vizIspyStufe===3){
            ctx.strokeStyle="rgba(255,90,60,.85)"; ctx.lineWidth=2;
            ctx.beginPath(); ctx.moveTo(-4,-6); ctx.lineTo(1,2); ctx.lineTo(-3,4); ctx.lineTo(4,10); ctx.stroke();
            setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
            ctx.textAlign="center"; ctx.textBaseline="alphabetic"; ctx.fillText("+15%",0,18);
          }
          ctx.restore();
        }

        // VERWEILBALKEN (Chris 16.11.): unter den Fuessen, ueber dem Namen. "suchen": fuellt sich
        // in Teamfarbe (ein Fehlversuch stockt bei 86 % und flackert), "ergebnis": kurz voll
        // gold bzw. rot stehen geblieben, dann ausblenden. Nur Ablesung (ispyVerweilFortschritt()).
        if(u.vizPhase==="suchen"||u.vizPhase==="ergebnis"){
          const a=ispyZyklusAnteil(u,art), ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          const sicht=u.vizPhase==="suchen"?1:Math.max(0,1-Math.max(0,(a-ende)/Math.max(0.01,1-ende)-0.35)*1.6);
          if(sicht>0){
            const p=ispyVerweilFortschritt(u,art);
            const bw=28, bh=4, bx=x-bw/2, by=y+27;
            ctx.save(); ctx.globalAlpha=sicht;
            ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(bx-1,by-1,bw+2,bh+2);
            let farbe=c;
            if(u.vizPhase==="ergebnis")farbe=u.vizIspyErfolg?"#f2d75a":"#e0573f";
            else if(!u.vizIspyErfolg&&p>=0.86)farbe=(Math.floor(buehneT*14)%2)?c:"#e0573f";
            ctx.fillStyle=farbe; ctx.fillRect(bx,by,bw*p,bh);
            ctx.restore();
          }
        }

        // Name und Punkte kommen erst NACH allen Figuren (ispySchilderZeichnen), damit keine Figur ueber einem Schild liegt.
        schilder.push({u,x:x+dx,y:y+dy2,c});
      });
    });
    ispySchilderZeichnen(art,schilder);

    // ERGEBNIS-SCHWEBER ERST AM ENDE DES VERWEILENS (16.11.): der generische Schwebetext aus
    // stepBuehne() (floats, "+N") entsteht schon bei der Enthuellung, also bevor der Laeufer
    // ueberhaupt am Fach steht -- mit sichtbarem Weg und Verweilbalken waere er ein Spoiler.
    // I-Spy zeichnet die floats deshalb nicht mehr, sondern denselben Text "+r.punkte" beim
    // Eintritt in "ergebnis", steigend und ausblendend ueber diese Phase. Ablesung von
    // u.runden[u.aktuell] (schon enthuellt), kein neuer Zustand.
    for(const u of TEILNEHMER){
      if(u.vizPhase!=="ergebnis")continue;
      const p=posMap.get(u.id); if(!p)continue;
      const r=u.aktuell>=0&&u.runden?u.runden[u.aktuell]:null;
      if(!r||!(r.punkte>0))continue;
      const ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
      const t=Math.max(0,Math.min(1,(ispyZyklusAnteil(u,art)-ende)/Math.max(0.01,1-ende)));
      const gross=u.vizIspyStufe===3&&u.vizIspyErfolg;
      ctx.globalAlpha=Math.max(0,1-t*t);
      ctx.fillStyle=gross?css("--ok"):css("--ink");
      setzeFont(ctx,(gross?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.textAlign="center";
      ctx.fillText("+"+r.punkte,p.x,p.y-34-t*20);
      ctx.globalAlpha=1;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): der I-Spy-Zweig der Enthuellung aus stepBuehne() (Ticker-Zeile, Fallakte, Abschluss).
  // Aufruf dort an derselben Stelle, Verhalten unveraendert (kein rr(); `versuchBig` = r.punkte>=60 wie dort).
  function ispyEnthuellungMelden(u,r,versuchBig){
    // TICKER-FEINSCHLIFF (PR 4, Konzept Abschnitt 4/7.2): ispyTickerZeile() baut das
    // Textmuster aus dem Konzept, s. Kommentar dort. `r.ereignis` bleibt UNVERAENDERT
    // erfolgWort/failWort -- dieselbe Zierde-statt-zweites-Ereigniswort-Regel wie beim
    // Showcase-Zweig direkt oberhalb.
    //
    // I6 -- HIGHLIGHT-DOSIS (Broadcast-Optik-Recherche 27.09., Abschnitt 4/I6): `big`
    // blieb bislang nur der geknackte Tresor (`versuchBig`, `r.punkte>=60`, Runde 2 mass
    // dafuer bereits ~7 je Spiel -- "im Rahmen der heutigen 7 je Spiel, also schon gut
    // dosiert"). Zusaetzlich jetzt der FUEHRUNGSWECHSEL (dieselbe Groesse wie I5s
    // Trennsteg/Raumrahmen, `u.summe` je Seite): `vorherSeite` zieht `r.punkte` wieder
    // von der Seite ab, die gerade enthuellt, `nachherSeite` liest den bereits
    // aktualisierten Zustand (u.summe+=r.punkte lief oben schon) -- ein echter Wechsel
    // (nicht bloss "erstmals gepunktet", `vorherSeite`/`nachherSeite` muessen beide
    // eine Seite nennen) markiert die Zeile big. Deckt automatisch auch "der letzte Zug
    // aendert noch die Fuehrung" ab, weil diese Pruefung auf JEDER enthuellten Runde
    // laeuft, auch der letzten. Kein rr(), keine neue Formel -- nur eine weitere
    // Bedingung fuer dasselbe `big`-Flag, das feed() ohnehin schon entgegennimmt.
    const vorherSeite=ispyFuehrungMit(u.side===0?-r.punkte:0,u.side===1?-r.punkte:0);
    const nachherSeite=ispyFuehrungMit(0,0);
    // KNACK-MOTOR V2 (17.11.): Spur-Punkte fliessen jetzt jeden Zug, die Fuehrung kippt bei
    // knappem Stand dadurch staendig -- als grosser Moment zaehlt sie nur noch, wenn ein
    // geknackter TRESOR sie kippt (r.fv==null: alter Motor, unveraendert). Mit jedem Fund
    // als Kipp-Moment lag der Ticker bei 31,9 Zeilen/min (Schranke 30).
    const fuehrungswechsel=vorherSeite!=null&&nachherSeite!=null&&vorherSeite!==nachherSeite
      &&(r.fv==null||(r.ereignis===BUEHNE_ART["i-spy"].erfolgWort&&r.stufe===3));
    // I-5 "DIE FALLAKTE" (Task #42, Klasse A): nur bei einem ENTHUELLTEN Fund (nicht bei
    // einem Fehlschlag) vermerkt und an die bestehende Ticker-Zeile angehaengt -- "die
    // sich mit jedem Fund fuellt". Reine Textzierde wie die ACT-Zierde im Showcase-Zweig
    // oberhalb: `ispyTickerZeile(u,r)` selbst bleibt unveraendert, nur der Anhang ist neu.
    const ispyErfolg=r.ereignis===BUEHNE_ART["i-spy"].erfolgWort;
    if(ispyErfolg)ispyFallakteVermerken(u.side,r);
    const fallakteAnhang=(ispyErfolg&&ispyFallakteStand(u.side))
      ?" — Fallakte "+ispyFallakteStand(u.side):"";
    // TICKER-STUFE (Punkt 8, s. feed()): eine erfolglose Untersuchung ist Routine und steht
    // nur im Protokoll; jeder Fund (Punkte) bleibt im Ticker, solange das Budget reicht.
    // KIND-FALLE (I-Spy-Ticker-Paket, 07.10., dieselbe wie bei TDM/Breaking/Time-Trial/
    // Schach/Fechten/Takeshi): `kind` stand bedingungslos auf "tresor" ODER
    // "fuehrungswechsel" -- nie undefined. feed() stuft jede Zeile mit gesetztem kind
    // immer als "ereignis" ein (big||kind?"ereignis":stufe), unabhaengig vom big-Flag
    // UND vom stufe="routine" direkt darunter -- das liess jede einzelne Untersuchung
    // (Erfolg wie Fehlschlag) ungebremst durch (gemessen 95,4 Zeilen/min, 97 von 99
    // Protokollzeilen im Ticker). Jetzt kind nur noch, wenn tatsaechlich big.
    // RUHIG (27.12.): gross ist nur der geknackte Tresor; Ansetzen und jedes Ergebnis stehen im Ticker, Weiterraetseln nirgends.
    const ruhigGross=r.ruhe&&ispyErfolg&&r.stufe===3;
    // GEMEINSAM (I2): kein grosses Tresor-Band, es verdeckt die gemeinsamen Raetsel; Schild an der Figur und Kamera zeigen es.
    const ispyBig=!r.gemeinsam&&((r.ruhe?ruhigGross:versuchBig)||fuehrungswechsel);
    if(!r.arbeit)feed(u.side,isiRaumText(u.side,r,ispyTickerZeile(u,r))+fallakteAnhang,ispyBig,undefined,
      ispyBig?((r.ruhe?ruhigGross:versuchBig)?"tresor":"fuehrungswechsel"):undefined,undefined,undefined,
      // KNACK-MOTOR V2 (17.11.): Notizen und Akten werden jetzt fast jeden Zug geknackt (der
      // Balken laeuft ueber mehrere Zuege, der Ueberschuss traegt weiter) -- sie stehen nur
      // noch im Protokoll, sonst sprengt der Ticker die 30 Zeilen/min (verify-i-spy-ticker-
      // paket-07-10.mjs: 34,7/min mit Akten). Tresore, grosse Momente und jeder Schubser-
      // Treffer bzw. jedes Foul bleiben sichtbar.
      r.ruhe||(r.ereignis===BUEHNE_ART["i-spy"].erfolgWort&&(r.fv==null||(r.stufe||1)>=3))||ispyBig
        ||(r.schubs&&r.schubs.rolle==="taeter"&&(r.schubs.ausgang==="treffer"||r.schubs.ausgang==="foul"))
        ?undefined:"routine",
      // RUHIG: im Band oben nur der Kern; Zuschlag und Grund stehen schon an der Figur.
      r.ruhe&&ispyBig?isiRaumText(u.side,r,u.n+" knackt den Tresor: +"+r.punkte):undefined);
    // AM ENDE DER ENTHUELLUNG (Konzept: "am Ende blendet der Ticker [...] ein"): die
    // generische Enthuellungs-Warteschlange (s. Kopfkommentar bei BUEHNE_ART["i-spy"])
    // hat hier ihren letzten Eintrag ausgegeben -- `buehneZeiger` wurde bereits oben
    // (vor diesem ganzen if/else) inkrementiert, `>=buehneQueue.length` ist deshalb schon
    // jetzt wahr, nicht erst einen Frame spaeter. Zwei zusaetzliche, rein narrative
    // Zeilen -- eine je Seite -- NACH der letzten regulaeren Ticker-Zeile, kein Einfluss
    // auf `done`/u.summe/MOTOREN["i-spy"].wert().
    if(buehneZeiger>=buehneQueue.length){
      feed(0,"Team Heim löst den Fall: "+ispyFallakteSatz(0)+".",false);
      feed(1,"Team Gast löst den Fall: "+ispyFallakteSatz(1)+".",false);
    }
  }


