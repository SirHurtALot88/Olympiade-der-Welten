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
            const v2Wenig=v2Arbeit&&(u.vizIspyFn-u.vizIspyFv)<0.15;
            if(u.vizIspyErfolg)u.vizJubelT=ISPY_VIZ_JUBEL_T;
            else if(!v2Arbeit||v2Wenig)u.vizIspyKopfschuettelT=ISPY_VIZ_KOPFSCHUETTEL_T;
            // ERFOLGS-/FEHL-TON (TON_KATALOG["i-spy"].geknackt/.tresor/.fehl, Konzept 5.4):
            // dieselbe Phasenkante, "tresor" (der krasse Fund) nur bei Stufe 3, sonst
            // "geknackt" fuer Notiz/Akte -- u.vizIspyStufe/-Erfolg kommen unveraendert aus
            // der Erkennungsschleife oben (r.stufe/r.ereignis===art.erfolgWort), kein
            // neuer Zustand.
            if(u.vizIspyErfolg)sfx("i-spy",u.vizIspyStufe===3?"tresor":"geknackt");
            else if(!v2Arbeit||v2Wenig)sfx("i-spy","fehl");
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

