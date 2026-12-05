  // ===================================================================================
  // SPURT — ein Rennen, kein Kampf.
  //
  // Die sechs Kampfwerte (Leben, Angriff, Verteidigung ...) beschreiben eine Schlacht.
  // Fuer einen Huerdenlauf sagen sie nichts. Also sechs eigene Renn-Werte, aus DENSELBEN
  // zwoelf Attributen.
  //
  // Diese Rezepte sind meine Erfindung — anders als die Slot-Profile, die ich abgeschrieben
  // habe. Damit sie trotzdem nicht neben dem Spiel stehen, sind sie an die offiziellen
  // Spurt-Gewichte gebunden: legt man die sechs Rezepte uebereinander, muss dasselbe
  // Attributgewicht herauskommen wie in der Disziplinmatrix. Nachgerechnet weicht die
  // Summe um 1,3 Prozentpunkte ab (Speed 18,5 statt 18, Ausdauer 3,3 statt 4). Ein erster
  // Entwurf lag bei 23 Punkten — der haette eine zweite Wahrheit gebaut.
  // ===================================================================================
  // SPURT RECHNET NICHT MIT ANGRIFF, VERTEIDIGUNG UND LEBEN.
  //
  // Chris: "dort hat man ja nicht klassisch atk def lp, weil es ja Racing ist."
  // Richtig — und deshalb hat der Spurt SIEBEN eigene Werte, gezogen aus denselben zwoelf
  // Attributen wie alles andere. Kein Wert wird aus dem Kampf uebernommen.
  //
  // Der Ersatz fuer LEBEN ist die KRAFTRESERVE: sie geht nicht durch Schlaege verloren,
  // sondern durch Tempo. Wer schneller laeuft, als er kann, ist frueher leer — und wer
  // leer ist, faellt zurueck und kommt nicht mehr heran. Das ist die Waehrung des Rennens.
  //
  // Der Ersatz fuer VERTEIDIGUNG ist ROBUSTHEIT gegen Rempler und WENDIGKEIT, um ihnen
  // auszuweichen. Der Ersatz fuer ANGRIFF ist WUCHT — man raeumt jemanden von der Bahn,
  // statt ihn zu toeten.
  // ===================================================================================
  // ===================================================================================
  // DAS BAHN-CHASSIS.
  //
  // Fuenf der zwanzig Disziplinen sind im Kern dieselbe Sache: von einem Start zu einem
  // Ziel kommen, unterwegs stehen Hindernisse im Weg, und die Kraft reicht nicht fuer
  // alles. Spurt, Staffel, Time-Trial, Climbing, Takeshi's Castle. Sie fuenfmal zu
  // programmieren hiesse, denselben Fehler fuenfmal einbauen zu koennen.
  //
  // Also einmal Motor, fuenfmal Konfiguration. Was sich unterscheidet, steht hier; was
  // gleich ist, steht unten in bauSpurt/stepSpurt.
  //
  // DIE SIEBEN ROLLEN sind in allen fuenf dieselben — nur ihr Name und woraus sie sich
  // speisen, wechselt:
  //
  //   ANTRITT     wie schnell er in Fahrt kommt
  //   ENDTEMPO    was er ueber die Distanz haelt
  //   TECHNIK     ob er ein Hindernis SAUBER nimmt
  //   WENDIGKEIT  ob er die Spur wechselt, ausweicht, vorbeikommt
  //   STEHEN      wie viel bis zum Ziel uebrig bleibt
  //   WUCHT       ob er ein Hindernis mit Gewalt nimmt, wenn die Technik misslingt
  //   ROBUST      was er einsteckt, ohne liegenzubleiben
  //
  // Beim Klettern heisst ANTRITT „Zug" und WUCHT „Kraftzug", bei der Staffel heisst
  // TECHNIK „Wechsel" und WUCHT „Zug an der Spitze", bei Takeshi heisst TECHNIK „Falle
  // lesen". Dieselbe Mechanik, andere Sprache — und vor allem: andere Zutaten.
  //
  // DIE ZUTATEN KOMMEN AUS DER MATRIX. Chris' Grundsatz gilt hier zwanzigmal: „immer
  // ueber die Diszi-Gewichtungen gehen, um zu schauen, was die Leute antreibt." Jedes
  // Rezept unten benutzt nur Attribute, die die eigene Matrix ueberhaupt bepreist, und
  // gewichtet sie in deren Richtung. Ob das aufgeht, sagt nicht die Absicht, sondern
  //   node scripts/messe-arena-einfluss.mjs <disziplin> 12
  // ===================================================================================
  // FORMAT-FUNDAMENT (08.11., docs/design/spurt-format-die-hatz-08-11.md): dasselbe Muster
  // wie BUEHNE_FLAGS oben (s. dort) — ein Schalter fuer ein ZWEITES Format EINER Disziplin,
  // der NUR ueber window.__arena.bahnFlags({...}) (Messskripte) oder, fuer den Headless-
  // Runner, window.__olyBahnFlags VOR dem Laden gesetzt wird. Die echte App setzt beides
  // nie, deshalb bleibt `spurtFormat` immer "klassisch" und bauSpurt()/stepSpurt() laufen
  // bit-identisch zu vorher (s. scripts/pruefe-wertung-fingerabdruck.mjs, GESAMT-Hash
  // unveraendert). "hatz" baut das Wellen-Ausscheidungsformat (baueHatz(), stepSpurtHatz()
  // -- beide nahe stepSpurt() unten), "hyrox" das Stationen-Format (baueHyroxStationen(),
  // stepSpurtHyrox(), s. docs/design/spurt-format-hyrox-stationen-08-11.md). Bewusst NUR
  // fuer Spurt (einziger heute vorhandener Schluessel) -- ein weiteres Format ergaenzt
  // hier einen weiteren Wert, keinen weiteren Schalter. Die GROSSE Entscheidung "wie
  // waehlt das Spiel das Format" (Saisonkalender/Hash/Liga-Einstellung, Hatz-Design-
  // Dokument Abschnitt 6) ist ausdruecklich NICHT Teil dieses Schalters -- er ist nur der
  // Mess-/Vorschau-Zugriff, den noch niemand hatte.
  // `hyroxAnsicht` (Hallenrunde-PR, Design-Dokument 7.1): "bahn"|"halle". Standard "halle"
  // seit Stufe 2 (die Hallengeometrie existiert jetzt) -- "bahn" bleibt nur fuer Vorher-/
  // Nachher-Screenshots erreichbar (window.__arena.bahnFlags/window.__olyBahnFlags).
  // `spurtFormatExplizit`: true, sobald jemand das Format AUSDRUECKLICH setzt (startFlags/
  // window.__arena.bahnFlags). Nur ohne ausdruecklichen Wunsch greift im echten Spiel die
  // Formatwahl per Saat (spurtFormatWaehlen(), 16.11.).
  // `climbingFormat` (Climbing-Canyon-Bau 18.11., docs/design/climbing-canyon-bau-18-11.md): "canyon"
  // (die neue Wand mit drei Wegen, Engstelle, Rangeln und Seilschaften, s. baueCanyon()/
  // stepClimbingCanyon()) oder "standard" (die alte Wand bis 18.11.). LIVE SEIT 18.11. (Chris: "Ja, Canyon
  // soll live gehen", docs/design/climbing-canyon-live-18-11.md): Vorgabe ist "canyon". Das echte Spiel
  // reicht das gebuchte Format des Spieltags im Kader-Umschlag herein (`formatByDisciplineId.climbing`,
  // gesetzt von Host, Chromium- und Node-Runner aus demselben Saison-Stempel, lib/resolve/climbing-format.ts)
  // -- ein schon gewerteter Spieltag mit dem alten Format bleibt so auch in der Wiedergabe "standard".
  // `climbingFormatExplizit`: true, sobald jemand das Format AUSDRUECKLICH setzt (startFlags/bahnFlags);
  // dann gilt es vor dem Umschlag (Messskripte, Fingerabdruck, Format-Chips der Testansicht).
  const BAHN_FLAGS={spurtFormat:"klassisch", hyroxAnsicht:"halle", spurtFormatExplizit:false, climbingFormat:"canyon", climbingFormatExplizit:false};
  try{
    const startFlags=window.__olyBahnFlags;
    if(startFlags&&typeof startFlags==="object"&&typeof startFlags.spurtFormat==="string"){
      BAHN_FLAGS.spurtFormat=startFlags.spurtFormat; BAHN_FLAGS.spurtFormatExplizit=true;
    }
    if(startFlags&&typeof startFlags==="object"&&(startFlags.hyroxAnsicht==="bahn"||startFlags.hyroxAnsicht==="halle"))
      BAHN_FLAGS.hyroxAnsicht=startFlags.hyroxAnsicht;
    if(startFlags&&typeof startFlags==="object"&&(startFlags.climbingFormat==="standard"||startFlags.climbingFormat==="canyon"))
      { BAHN_FLAGS.climbingFormat=startFlags.climbingFormat; BAHN_FLAGS.climbingFormatExplizit=true; }
  }catch(e){}
  const BAHN_ART={
    spurt:{
      // `spurt:true` VORAB ERGAENZT IN PR 0.3 (Opus-Plan Zehn-Disziplinen 09-10, Abschnitt
      // 3.3): bahnBewegung() (s. unten, nahe stepSpurt()) braucht eine eigene Disziplin-
      // Schranke fuer Spurt, so wie `BAHN_ART.staffel.staffel` und `BAHN_ART["takeshis-
      // castle"].takeshi` (:18186 vor dieser PR) sie schon hatten. Ohne eigene Flagge waere
      // die einzige heute vorhandene Unterscheidung `feuerZiel`/`hindernisBilder` gewesen —
      // Werte, die zufaellig nur hier gesetzt sind, aber nicht dafuer gedacht sind, Spurt zu
      // erkennen. Rein deskriptiv, ohne Wirkung, bis Ziel-PR 9 `stepHuerden()` liefert.
      //
      // FELDGROESSE 4 -> 6 (Produktionsanbindung 14.09., docs/design/
      // spurt-modellierung-recherche-05-09.md Abschnitt 1.3, Opus-Review PR #881 Fund F1).
      // `jeSeite` war die einzige Konstante, in der eine Bahn-Motor-Feldgroesse von der
      // Saison-Maximalfeldgroesse abwich: `buildSeasonPlayerCountByDiscipline()`
      // (season-discipline-schedule.ts) wuerfelt fuer JEDE der zwanzig Disziplinen
      // gleichverteilt 2..6 Laeufer je Seite, aber der Motor liess fuer Spurt nur 4 auf die
      // Bahn (`mine=(gesetzt.length?gesetzt:ersatz).slice(0,n)` unten, `n=art.jeSeite`).
      // Gegen den echten Spielstand gemessen (`runArenaFixtures()`, 32 Teams, 64 Fixtures,
      // s. PR-Beschreibung): bei jeSeite 4 lieferten ALLE 64 Fixtures einen zu kleinen
      // Boxscore (512 statt 768 Eintraege — ueberzaehlige Laeufer fielen auf den alten
      // PPS-Pfad zurueck), UND 4 von 64 liefen 4-gegen-2 statt 4-gegen-4 (ein Team bekam
      // seine Aufstellung nicht vollstaendig angewendet). Mit jeSeite 6 stimmen Motor- und
      // Saison-Feldgroesse ueberein, genau wie bei Staffel/Takeshi's Castle/Time-Trial.
      // Kaderfest (n=24, Paket B unveraendert) gemessen: rho/Spiel bei 6 je Seite 0,918
      // (Spannweite 0,106, Saison 0,909) — BESSER als bei 4 (0,871/0,236/0,905), s.
      // spurt-offene-fragen-plus-optik-plan-05-09.md Abschnitt 3.3. Die zwei fehlenden
      // Slots (drivephase/photofinish, lib/lineups/matchday-slot-roles.ts fuehrte sie
      // schon, s. SLOTS_JE_DISC.spurt unten und scripts/generiere-arena-daten.ts) kommen
      // mit derselben Aenderung dazu.
      label:"Spurt", jeSeite:6, spurt:true, hindernisse:[0.14,0.26,0.38,0.50,0.62,0.74,0.86],
      // BILD JE STATION (U3). Parallel zu `hindernisse` und `hindernisTypen`: Index i ist
      // dieselbe Station. "wasser" zeichnet zwei Uferkacheln, "balken" dieselben zwei plus die
      // Planke darueber. Fehlt eine Kachel, faellt genau diese Station auf die alten Pfosten
      // zurueck (bodenSpurt). Andere Bahnen fuehren keine Liste und bleiben bit-identisch.
      hindernisBilder:["huerde","balken","wand","seil","wasser","mauer","heu"], feuerZiel:true,
      // SP-1: STATIONSNAMEN (broadcast-optik-bahn-27-09.md Abschnitt 3.3, uebernommen aus
      // dem Plan 05.09. §4.4, dort nie gebaut). `hindernisNamen` sind die Grossbuchstaben-
      // Schilder auf der Bahn (bodenSpurtGerade), `hindernisWorte` derselbe Name im
      // Akkusativ fuer den Ticker ("reißt die Palisade"/"nimmt das Seil mit Gewalt") --
      // Index i ist dieselbe Station wie in `hindernisBilder`/`hindernisTypen`. Reine
      // Datenzeilen, keine Wirkung auf stepSpurt/rr()/wert().
      hindernisNamen:["HÜRDE","BALKEN","PALISADE","SEIL","WASSERGRABEN","MAUER","STROHBALLEN"],
      hindernisWorte:["die Hürde","den Balken","die Palisade","das Seil","den Wassergraben","die Mauer","den Strohballen"],
      hindernisWort:"Hürde", schatten:true, tackle:true, grundTempo:88, tempoSpanne:0.95,
      technikBasis:0.24, technikSpanne:0.0060, kraftBasis:212, kraftSpanne:1.0,
      // ZEHR-HAUSHALT (SP-P1, Opus-Konzeptreview 26.09.): dieselbe Reparatur wie im
      // Zeitfahren, s. ausfuehrlicher Kommentar an `zehrExp`/`kraftBasis` in stepSpurt bzw.
      // time-trial. "Von vorn" gewann vorher 84 % der Rennen der Plan-Sonde (Anhang A des
      // Reviews), obwohl im Ziel noch 41-48 % Puste uebrig blieben, egal welcher Plan.
      // `kraftSpanne` 2.65 -> 1.0, denn STEHEN soll ueber Einbruch/Erholung mitentscheiden,
      // ohne dass seine reine GROESSE (Kapazitaet) die Terrain-/Tempokanaele verdraengt.
      // `zehrExponent`/`zehrKoeff`/`leerTempoBasis` schaerfen den Verbrauch bzw. den
      // Einbruch, `kraftBasis` (oben) und `pusteFangen` (unten) machen die Reserve knapper
      // und den Einbruch schwerer abzuschuetteln. Alle Werte gemessen (Plan-Sonde/Pp/rho,
      // s. PR-Beschreibung): max. Plan-Anteil 41,7 % (Ziel <=60), Pp 14,6 (Ziel <=25), rho/
      // Spiel 0,906 (Basislinie 0,903-0,907, Ziel >0,80).
      zehrExponent:3, zehrKoeff:2.2, leerTempoBasis:0.50,
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      // PUSTEFANGEN 0,12 -> 0,16 (SP-P1, 26.09.): Fangen bei einem sichtbar hoeheren
      // Vorrat, so dass ein Einbruch die Reservefrage nicht binnen Sekunden wieder aufloest
      // (dieselbe Zahl-Logik wie bei time-trial, s. dortiger Kommentar; niedriger als dort
      // gewaehlt, weil Spurt zusaetzlich rr()-Ereignisse hat und ein zu langer Einbruch
      // sonst mit dem Rempler-/Stolper-Rauschen zusammen zu grosse Zeitausreisser gibt).
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.16,
      // HINDERNISLAUF STATT ERMUEDUNGSSPRINT (Fable-Recherche 05.09.2026,
      // docs/design/spurt-modellierung-recherche-05-09.md, Prototyp P6). Gemessen trugen
      // Wille/Entschlossenheit 54 %, waehrend die drei "Hindernis"-Attribute (Dexterity,
      // Torment, Power — 36 % der Matrix) mechanisch fast tot waren: eine genommene Huerde
      // kostete nichts, ein Sturz ging im breiten Tempo-Rauschen unter. `hindernisTypen` und
      // `huerdePreis` geben jedem Hindernis einen STETIGEN Zeitpreis (s. stepSpurt/tempoVon),
      // dessen Dauer der zugehoerige Sub-Skill bestimmt — Skill 20 friert 0,84 s ein, Skill 80
      // nur 0,36 s. muedGrad halbiert und der Rempler gedaempft (tackleAb/tackleRate), damit
      // der neue Hindernis-Kanal nicht im alten Ermuedungs- und Rempler-Rauschen untergeht.
      // Kaderfest (n=24) gemessen: rho/Spiel 0,652 -> 0,857, Spannweite 0,559 -> 0,286,
      // Saison 0,690 -> 0,905, Dexterity-Einfluss 3,5 % -> 16,7 %.
      // PAKET B (Fable-Recherche 05.09.2026, docs/design/spurt-offene-fragen-plus-optik-plan-05-09.md,
      // Anhang B): feste Stationsfolge Huerde/Balken/Palisade/Seil/Graben/Mauer/Stroh statt
      // Dreierzyklus (T,Wd,W,W,Wd,W,T — der Wassergraben ist WENDIGKEIT, nicht WUCHT), dazu
      // wuchtPreisFaktor fuer die drei Kraft-Stationen. Kaderfest (n=24): rho/Spiel 0,857 ->
      // 0,871, Spannweite 0,286 -> 0,236, Saison 0,905 -> 0,905, Einfluss-Abweichung zur
      // Matrix 38,9 -> 16,7 Pp. Bei playerCount 2 (das reale jeSeite im Spiel): 0,700 -> 0,825.
      //
      // HUERDEPREIS 1,00 -> 1,45 (SP-P1-Folgeschritt, 26.09.). Die schaerfere Puste-Bindung
      // oben macht die Reserve zur Hauptvariable des Rennens und drueckte dabei den
      // Hindernis-Kanal (TECHNIK/WENDIGKEIT/WUCHT, 36 % der Matrix ueber Dexterity/
      // Awareness/Torment/Power) fast weg: Pp-Abweichung 36-49 trotz nachgezogenem
      // STEHEN-Rezept (s. dort). Ein teureres Hindernis haelt den Hindernis-Kanal als
      // GLEICHZEITIG grosse Zeitquelle neben der Reserve, statt dass die Reserve ihn
      // verdraengt — gemessen sank die Pp-Abweichung damit auf 14,6 (n=24), rho/Spiel stieg
      // sogar leicht (0,906 gegen Basis 0,903-0,907). Nur hier gesetzt; Climbing/Takeshi
      // fuehren ihre eigenen `huerdePreis`-Werte unveraendert (0,80/0,42, s. dort).
      muedGrad:0.00014, hindernisTypen:["TECHNIK","WENDIGKEIT","WUCHT","WUCHT","WENDIGKEIT","WUCHT","TECHNIK"], huerdePreis:1.45,
      wuchtPreisFaktor:1.4,   // Kraft-Hindernisse (Palisade, Seil, Mauer) kosten mehr Zeit als eine Huerde
      // "DIE SAEULE MUSS LAUFEN" (docs/design/spurt-nachtkonzept-03-10.md, Paket S-N1+S-N2):
      // Joker-Schleife 8 % der Strecke (11 % lag mit Pp 25,1 knapp ueber der Schranke) und
      // Kriechanteil k=0,25 an der Station. Beide Werte liest der Motor NUR bei
      // eingeschaltetem QA-Schalter `spurtSaeule` (s. spurtSaeuleSetzen()); ohne ihn wirkungslos.
      jokerLaenge:0.08, kriechAnteil:0.25,
      wendigErholt:0.0035, tackleAb:50, tackleRate:1.0, tackleKosten:0,
      // WERTUNG NACH RANG, dieselbe Regel und derselbe Grund wie beim Time-Trial (s. dort):
      // Chris' Entscheidung 06.09., docs/design/time-trial-einzelzeitfahren-wertung-plan-05-09.md.
      wertung:"rang",
      rezept:{
        // NACHGEZOGEN AN DIE SPURT-MATRIX. Gemessen: Speed trug 47,6 % dazu bei, ob
        // jemand Plaetze gutmacht — die Matrix bepreist ihn mit 18. Der Grund lag hier:
        // Antritt und Endtempo hingen zu 55 und 53 an Speed und multiplizieren direkt die
        // Grundgeschwindigkeit, waehrend alles andere nur moduliert. Wer Speed hatte,
        // gewann; wer Zaehigkeit hatte, nicht. Jetzt tragen Wille, Ausdauer und
        // Entschlossenheit mit — genau die Werte, die die Matrix mit 14, 4 und 15 fuehrt.
        // ZWEITE NACHZIEHUNG, diesmal gemessen statt geschaetzt. Mit der allgemeinen
        // Abnahmemessung stand Spurt bei 79,5 Pp — schlechter als die beiden neuen
        // Bahnen. Aufgeschluesselt: Will 32 % gegen Matrix 14, Ausdauer 21 gegen 4,
        // Torment 0 gegen 14, Dexterity 2,5 gegen 12, Power 1,8 gegen 10.
        //
        // Zwei Ursachen, beide dieselben wie im Zeitfahren: Will sass mit 37 im Endtempo,
        // das direkt die Geschwindigkeit multipliziert, und das Feld war so weit
        // gespreizt (8,5 s gegen 17,1 s), dass eine gerissene Huerde nie einen Platz
        // gekostet hat. Damit zahlte Technik nichts — und Wucht erst recht nicht.
        // BUDGET-KONSERVIERUNG (15.11., Chris: "budget konservierung sollte eigentlich jetzt
        // fuer alle 20 diszis schon gelten!"): EIN multiplikativer Zeilenschritt ueber alle
        // sieben Rollen gegen die gemessenen Anteile (OLY_FORM_MODUS=echt, Mittel beider
        // Saatstroeme vorher: dexterity 16,0 % gegen Matrix 12, determination 11,4 % gegen 15,
        // power 7,1 % gegen 10) -- jede Zelle mal (Matrix/Ist)^0,6, je Rolle auf 100 normiert,
        // Struktur unveraendert. Pp 18,5/15,4 -> 12,9/6,5 (Saatversatz 0 / 10 000 000),
        // ungesehener Strom 20 000 000: 15,5 -> 9,4; rho je Spiel 0,860 -> 0,876.
        ANTRITT:    {speed:39,power:36,determination:25},
        ENDTEMPO:   {speed:36,will:28,determination:25,stamina:11},
        TECHNIK:    {dexterity:46,awareness:32,determination:22},
        WENDIGKEIT: {dexterity:41,awareness:36,speed:23},
        // STEHEN NACHGEZOGEN (SP-P1, 26.09., Folgeschritt zur Puste-Bindung oben). Solange
        // die Reserve kaum band, war STEHEN mechanisch fast irrelevant — jetzt entscheidet
        // sie ueber Einbruch und Erholung mit. Mit dem alten Mix (Determination 44/Will 32/
        // Health 24) verdoppelte STEHEN aber genau die zwei Attribute, die ENDTEMPO schon
        // traegt (Will 30, Determination 22): gemessen riss das die Pp-Abweichung auf 35-49
        // (Ziel <=25), Determination/Will weit ueber ihr Matrixgewicht (15/14), Torment
        // (Matrix 14) und Dexterity/Power blieben trotz WUCHT/TECHNIK/WENDIGKEIT im Minus.
        // Torment/Health/Dexterity ersetzen Determination/Will hier — beide bleiben ueber
        // ANTRITT/ENDTEMPO/TECHNIK ohnehin die groessten Kanaele der Bahn, "Stehvermoegen"
        // passt inhaltlich mindestens so gut zu Schmerztoleranz (Torment) und Robustheit
        // (Health) wie zu Willen.
        STEHEN:     {torment:37,health:29,dexterity:19,will:15},
        WUCHT:      {torment:48,power:49,speed:3},
        ROBUST:     {health:27,torment:24,will:21,dexterity:17,awareness:11}
      },
      lang:{ANTRITT:"Antritt",ENDTEMPO:"Endtempo",TECHNIK:"Technik",WENDIGKEIT:"Wendigkeit",
            STEHEN:"Stehvermögen",WUCHT:"Wucht",ROBUST:"Robustheit"},
      plaene:{
        vorn:    {label:"Von vorn",      tempo:1.00, sucht:0.15, ab:0.70,
                  text:"Geht sofort an die Spitze und diktiert das Rennen. Kostet Kraft — im Wind läuft niemand billig."},
        schatten:{label:"Windschatten",  tempo:0.94, sucht:0.90, ab:0.78,
                  text:"Hängt sich an und spart Kraft, bis der Vordermann leer ist."},
        kick:    {label:"Schlusssprint", tempo:0.90, sucht:0.55, ab:0.62,
                  text:"Hält sich zurück und wirft alles auf das letzte Drittel."}
      },
      planJeSlot:{blockstart:"vorn", acceleration:"vorn", topspeed:"kick", lanecontrol:"schatten",
                  drivephase:"vorn", photofinish:"kick"}
      // DRIVEPHASE/PHOTOFINISH (Produktionsanbindung 14.09., Frage 6 aus
      // spurt-offene-fragen-plus-optik-plan-05-09.md): die beiden Slots, die
      // lib/lineups/matchday-slot-roles.ts fuer Spurt schon fuehrte, aber der Motor bei
      // jeSeite:4 nie brauchte. Ohne eigenen Eintrag waere `planJeSlot[sl]` `undefined`
      // gewesen und `Object.keys(P)[1]||Object.keys(P)[0]` haette beide auf "Windschatten"
      // zurueckfallen lassen (engine.js, `setz()`) — funktional harmlos, aber nicht die
      // Absicht der beiden Rollen. "Drive Phase" (Determination/Power) passt zu "Von vorn"
      // wie Blockstart/Acceleration; "Photo Finish" (Torment/Will) passt zum
      // Schlusssprint-Nervenmoment wie Topspeed.
    },

    "time-trial":{
      // MATRIX: dexterity 25, speed 22, intelligence 18, stamina 15, awareness 12,
      // power 5, torment 3.
      //
      // K5-UMSETZUNG (07.09., docs/design/zeitfahren-recherche-06-09.md, Chris' Auftrag
      // 06.09.: "time trial wie gesagt keine hindernisse ... manchmal wirds auch etwas
      // huegelig oder so wo dann andere stats noch rein spielen"). Die neun Kurven mit
      // echtem Sturzrisiko (`hindernisse`, dieselbe Technik/Wucht/Stolper-Mechanik wie
      // eine Spurt-Huerde, nur "Kurve" genannt) sind ERSATZLOS gestrichen — ein
      // Zeitfahren hat keine Gegner, die man umreissen oder von denen man gerempelt
      // werden koennte, und ein Sturz ohne Gegner war ohnehin nur eine verkleidete
      // Huerde. An ihre Stelle tritt ein STRECKENPROFIL aus Huegel- und technischen
      // Kurvenzonen (`gelaende`, s. gelaendeAn/gelaendeFaktor) — STETIG, ohne rr()-Wurf,
      // ohne Ausscheiden: eine Zone kostet Tempo an ihrem Rand nichts und in ihrer Mitte
      // am meisten, wie ein echtes Hoehenprofil statt einer Falle.
      //
      // Fable-Entscheidung 1 (Streckenanteil, Recherche Abschnitt 6 Frage 1): das
      // AUSGEDEHNTE Profil (~75 % der Strecke huegelig/technisch, nicht die moderaten
      // 57 %) — die Recherche mass fuer das moderate Profil einen Puffer von nur 0,024
      // ueber der 0,80-Schranke bei 0,087 Kaderrauschen (kleiner als das Rauschen selbst,
      // statistisch nicht von einem Fehlschlag zu unterscheiden). Das ausgedehnte Profil
      // gibt Dexterity/Awareness (ueber WENDIGKEIT) auf drei statt zwei Kurvenzonen einen
      // Kanal und bleibt trotzdem "mal huegelig, mal technisch" statt eines Dauer-
      // Slaloms — die beiden Huegel liegen an denselben Stellen wie im moderaten Profil,
      // nur die drei Kurvenzonen sind breiter (13 % statt 7 % je Zone).
      //
      // Fable-Entscheidung 2 (Tagesform, Frage 2): ±1,5 % Tempo, einmal je Rennen gezogen
      // (`tagesform`, s. `formTag` in bauSpurt) — der kleinste der drei gemessenen Werte
      // (0/1,5/3 %), gerade genug, damit dieselbe Kaderpaarung nicht jedes Mal exakt
      // dasselbe Rennen liefert, ohne den ohnehin duennen Puffer weiter zu verkleinern.
      technikBasis:0.20, technikSpanne:0.0060, wuchtBasis:0.12, wuchtSpanne:0.0085,
      wendigErholt:0.0050,
      wuchtKraft:16, wuchtZeit:0.16, stolperGrund:0.75, stolperSpanne:0.90, stolperKraft:6,
      // KRAFTBASIS 290 -> 170, KRAFTSPANNE 2.7 -> 1.0 (TT-P1, 26.09.: "Reserve knapper").
      // Vorher blieb Attacke im Ziel im Schnitt bei 14 % Rest, Gleichmaß bei 17 % — die
      // Reserve band nicht, ein Plan, der Kraft spart, sparte etwas, das niemand brauchte.
      // Beide Zahlen sind gemessen (Plan-Sonde/Pp-Gegenprobe, s. PR-Beschreibung), nicht
      // geschaetzt: 170 laesst Attacke real in die Reserve laufen; `kraftSpanne` ist bewusst
      // KLEINER als vorher (2.7 -> 1.0), sonst haette die Reservegroesse selbst so stark an
      // STEHEN/ROBUST gehaengt, dass die Pp-Abweichung ueber 25 gestiegen waere (gemessen:
      // 32 Pp bei 2.7) — Stamina soll durchreichen, aber nicht die Terrain-/Tempo-Kanaele
      // (Dexterity/Speed) verdraengen, die die Matrix schwerer gewichtet.
      kraftBasis:170, kraftSpanne:1.0,
      // ZEHR-EXPONENT/EINBRUCH (TT-P1, 26.09.): s. ausfuehrlicher Kommentar an `zehrExp` in
      // stepSpurt und an `leerTempoBasis` in tempoVon. Nur hier und in BAHN_ART.spurt
      // gesetzt; jede andere Bahn bleibt bit-identisch (Konvention, s. CLAUDE.md/Review
      // Abschnitt 6.1).
      zehrExponent:3, zehrKoeff:2.6, leerTempoBasis:0.50,
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      // PUSTEFANGEN 0,12 -> 0,30 (TT-P1, Opus-Konzeptreview 26.09., Abschnitt 1c: "Fangen
      // erst bei 30 %" statt 12 %). Ein Eingebrochener soll die Reserveknappheit nicht
      // binnen Sekunden wieder los sein — sonst ist der Einbruch nur ein kurzes Ruckeln,
      // keine Entscheidung. `zehrExponent`/`leerTempoBasis` (unten) schaerfen den
      // Verbrauch bzw. den Einbruch selbst, `kraftBasis` (oben, 290 -> s. dort) macht die
      // Reserve insgesamt knapper. Alle vier NUR fuer time-trial gesetzt (Konvention: ein
      // ungesetztes Feld ist wirkungslos), jede andere Bahn bleibt bit-identisch.
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.30,
      // `zeitfahren:true` VORAB ERGAENZT IN PR 0.3 (Opus-Plan Zehn-Disziplinen 09-10,
      // Abschnitt 3.3), aus demselben Grund wie `spurt:true` oben: bahnBewegung() braucht
      // eine eigene Schranke fuer Time-Trial. `startAbstand` waere als Weiche verfuegbar
      // gewesen (nur hier gesetzt), ist aber fuer den gestaffelten Start gedacht, nicht als
      // Disziplin-Erkennung — eine eigene, deskriptive Flagge haelt beides auseinander.
      // Rein deskriptiv, ohne Wirkung, bis Ziel-PR 8 `stepZeitfahren()` liefert.
      label:"Time-Trial", jeSeite:6, zeitfahren:true, hindernisse:[],
      boden:"#3c3f45", schatten:false, tackle:false, grundTempo:96, tempoSpanne:0.82,
      // GESTAFFELTER START (Fable-Entscheidung, Recherche Abschnitt 4.2): jeder Laeufer
      // faehrt fuer sich, ein Startrampen-Feld statt eines Massenstarts. ACHTUNG,
      // ZEIT_DEHNUNG.time-trial=4,38 (weiter unten) streckt jede SIMULATIONSSEKUNDE auf
      // 4,38 echte Sekunden Zuschauzeit — ein zu grosser Abstand wuerde nicht nur das Feld
      // gut staffeln, sondern die Zuschauzeit explodieren lassen: mit 2,2 s Abstand allein
      // fuer die Startrampe (11 Luecken bis der letzte Laeufer los faehrt) waeren das
      // 11×2,2×4,38 ≈ 106 REALE Sekunden, in denen nur EINER auf einer sonst leeren Bahn
      // zu sehen ist — deutlich laenger, als das alte Massenstart-Zeitfahren insgesamt
      // dauerte. 0,8 s haelt die Rampe sichtbar gestaffelt (jeder Start ≈3,5 reale
      // Sekunden nach dem vorigen), ohne dass die Gesamtzuschauzeit eines Zeitfahrens
      // (Rampe + Laufzeit, gestreckt) die anderer Bahnen sprengt. Betrifft NUR die
      // Praesentation (`stepSim`-Streckung, s. ZEIT_DEHNUNG-Kommentar) — Rangtreue haengt
      // an `bahnZeit()` (eigene Laufzeit), nicht am Abstand selbst; nachgemessen
      // unveraendert bei 0,8 wie bei 2,2 (s. PR-Beschreibung). `startT` existiert als
      // generisches Feld bereits (bisher nur von der Staffel gesetzt), `tempoVon()` liest
      // es schon generisch — s. `bahnZeit()` fuer die dazugehoerige Korrektur der Wertung
      // (eigene Laufzeit statt Zieluhrzeit).
      startAbstand:0.8,
      // ZWISCHENZEITEN (Recherche Abschnitt 4.4): an den Geraenden Uebergaengen der
      // beiden Huegel platziert — genau dort, wo ein Zuschauer fragt "haelt er den
      // Vorsprung vom Berg auf der Abfahrt?". Fable-Entscheidung 3: Diff gegen den BIS
      // DAHIN schnellsten Laeufer im Feld (dieselbe "vorlaeufig, aber ehrlich"-Logik wie
      // bahnRangliste fuer den laufenden Punktestand), nicht gegen einen festen Rivalen.
      zwischenzeiten:[0.40,0.76],
      // J2 "DIE LIVE-AMPEL" (docs/design/time-trial-nachtkonzept-03-10.md Abschnitt 3.3,
      // Klasse A): STILLE Messpunkte alle 10 % — ein EIGENES Feld, bewusst NICHT in
      // `zwischenzeiten` (das wuerde die Endstand-Spalten und die ZZ-Toene verlaengern, s.
      // Warnung dort). Erfasst wird nur die eigene Laufzeit je Punkt (`u.mp`), kein rr(), nie
      // zurueckgelesen in die Simulation; sie erscheinen nicht als Tafel, nur als Ampelfarbe.
      ampelPunkte:[0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9],
      gelaende:[
        {von:0.04,bis:0.17,art:"kurve"},
        {von:0.22,bis:0.34,art:"steigung"},{von:0.34,bis:0.40,art:"abfahrt"},
        {von:0.42,bis:0.55,art:"kurve"},
        {von:0.58,bis:0.70,art:"steigung"},{von:0.70,bis:0.76,art:"abfahrt"},
        {von:0.80,bis:0.93,art:"kurve"}
      ],
      bergSkill:"ENDTEMPO", bergKosten:0.22, bergZehr:1.1,
      // bergNebenSkill/-Anteil: s. Nebenweg-Kommentar an gelaendeFaktor() oben.
      // 0,30 -> 0,40 (Pp-Fix, 23.09., vierter Kalibrierschritt, nach n=24/n=48-Bestaetigung
      // von 38,0/34,6 Pp mit 0,30). Gemessen blieben Stamina (+9,8) und Dexterity/Awareness/
      // Torment (-6,3/-6,2/-2,5) die groessten Restausschlaege — und WUCHT (torment40,
      // dexterity32,awareness28) hat KEIN Stamina im Rezept, waehrend ENDTEMPO (das den
      // restlichen bergSkill-Anteil traegt) Stamina fuehrt. Den Nebenweg-Anteil anzuheben
      // verschiebt die Berg-Zone deshalb doppelt richtig: weniger Stamina-Gewicht, mehr
      // Dexterity/Awareness/Torment-Gewicht, exakt die vier groessten Restausschlaege. 0,40
      // haelt ENDTEMPO immer noch als klaren Primaerweg (60 %), nicht gleichauf.
      bergNebenSkill:"WUCHT", bergNebenAnteil:0.40,
      // GESPUER (Pp-Fix, 23.09., fuenfter Kalibrierschritt). Nach den ersten vier Schritten
      // (kurveSkill->TECHNIK, WUCHT-Nebenweg am Berg, Speed/Stamina in ANTRITT/ENDTEMPO/
      // STEHEN gesenkt, bergNebenAnteil 0,30->0,40) blieben Stamina (+9,8 Pp) und Speed
      // (+5,3 Pp) die groessten Ueberzeichner, Dexterity (-6,3) und Awareness (-6,2) die
      // groessten Loecher — TROTZ TECHNIK/WENDIGKEIT/WUCHT, weil alle drei nur an ihren
      // Gelaendezonen wirken (Kurve 3x13%, Berg/Abfahrt je 2x12%/2x6% der Strecke, macht
      // zusammen rund 45 %, nicht 100 %). Speed/Stamina dagegen sitzen ueber ANTRITT/
      // ENDTEMPO/STEHEN auf der GANZEN Strecke.
      // GESPUER schliesst genau diese Luecke: ein NEUER, zonen-UNABHAENGIGER Subskill
      // (`rezept.GESPUER`, reines Dexterity/Awareness — kein Speed/Stamina/Intelligence-
      // Beimix, damit er die beiden Loecher trifft, ohne Intelligence, das mit +2,2 Pp
      // schon nah am Ziel liegt, weiter zu ueberzeichnen), der in tempoVon() UEBER DIE
      // GESAMTE FAHRT wirkt — dasselbe Muster wie STEHEN in `mued` (dort schon
      // streckenweit), nur jetzt fuer Dexterity/Awareness. `gespuerSkill`/`gespuerGrad`
      // sind NUR fuer time-trial gesetzt; jede andere Bahn liest `BA().gespuerSkill`
      // als `undefined` und bleibt in tempoVon() bit-identisch (Faktor exakt 1).
      // Kein neuer Kanal in gelaendeFaktor/stepSpurt noetig — reiner Zusatzfaktor in
      // tempoVon(), additiv zu Antritt/Endtempo/Mued/Leer/Nerv wie die anderen dort.
      gespuerSkill:"GESPUER", gespuerGrad:0.00090,
      abfahrtSkill:"WENDIGKEIT", abfahrtBonus:0.08,
      // KURVE LIEST TECHNIK STATT WENDIGKEIT (Pp-Fix, 23.09., Folgeauftrag zu PR #1013 /
      // Anhang A der Recherche 06.09.: "TECHNIK bleibt dort ungenutzt ... ein offener
      // Anschlusspunkt, kein Fehler dieser Runde"). Seit K5 hatte TECHNIK
      // (intelligence:40,dexterity:34,awareness:26} — genau die drei Attribute, die die
      // Matrix nach Dexterity am schwersten fuehrt) UEBERHAUPT KEINEN Kanal: sein einziger
      // Leser war der Huerden-Sturz-Zweig, und Time-Trial fuehrt seit dem K5-Umbau
      // `hindernisse:[]` (keine Stuerze mehr). Gemessen (messe-arena-einfluss.mjs
      // time-trial 48): Dexterity 5,0 % (Matrix 25 — das mit Abstand groesste Loch),
      // Awareness 2,6 % (Matrix 12), macht zusammen mit dem toten Intelligence-Anteil den
      // groessten Teil der 68,7 Pp Abweichung aus, waehrend Speed/Stamina (in ANTRITT/
      // ENDTEMPO/STEHEN ueberall dabei) mit +16,5/+16,6 ueberzeichnen. WENDIGKEIT deckte
      // beide Gelaende-Kanaele (Kurve UND Abfahrt) allein ab, obwohl sein eigenes
      // TECHNIK-Geschwister danebenstand und nichts tat.
      // Die Kurve ("Linie" — TECHNIKs eigener `lang`-Name, s. unten) ist die technischere
      // der beiden Gelaendearten (Zignoli 2021, "in der Kurve ist die Leistung null",
      // docs/design/bahn-disziplinen-recherche-fable.md Abschnitt 3.2) und passt inhaltlich
      // zu TECHNIK; die Abfahrt bleibt bei WENDIGKEIT ("Umsetzen" — die Line unter Tempo
      // AUSFUEHREN). Reine Config-Zeile, `gelaendeFaktor()` selbst liest den Skill-Namen
      // ohnehin generisch (`A.kurveSkill||"WENDIGKEIT"`) — keine Aenderung an
      // tempoVon/gelaendeFaktor/stepSpurt, keine andere Bahn betroffen (kurveSkill/
      // abfahrtSkill existieren nur in BAHN_ART["time-trial"]).
      kurveSkill:"TECHNIK", kurveKosten:0.16,
      tagesform:0.015,
      // TEAMWERTUNG NACH ZEITSUMME, NICHT MEHR NACH RANGPUNKTEN (Chris, 22.09., woertlich:
      // "beim time trial gelten nicht die punkte wie zb beim spurt, sondern da werden wie
      // bei tour de france oder so die zeiten aller im team addiert und das team hat dann
      // gewonnen! und ich haette gedacht dass jeder spieler einzeln startet"). Der
      // gestaffelte Einzelstart war bereits da (`startAbstand` oben, K5) — nur der
      // TEAMSTAND folgte bis hierhin derselben Rangpunkte-Regel wie Spurt/Climbing
      // (`wertung:"rang"`, docs/design/time-trial-einzelzeitfahren-wertung-plan-05-09.md).
      // Jetzt eigen: `wertung:"zeit"`, NUR fuer Time-Trial (Spurt und Climbing behalten
      // "rang" unveraendert, s. dort) — bahnTeamstand() liest die neue Wertung ueber einen
      // dritten Sonderzweig, analog zu "etappe" (Staffel) und "burg" (Takeshi's Castle).
      //
      // WAS SICH NICHT AENDERT: die PUNKTE JE LAEUFER (die Groesse, an der die Rangtreue
      // gemessen wird, s. CLAUDE.md) bleiben exakt `bahnRangliste().punkte` — dieselben
      // Rangpunkte wie vorher, unangetastet. Nur `seiten`, das TEAM-Ergebnis, wechselt von
      // "Summe der Rangpunkte" auf "kleinste Summe der Zielzeiten gewinnt". Gleichstand
      // bleibt weiter Unentschieden (unveraendert aus der 06.09.-Entscheidung, jetzt auf
      // die Zeitsumme statt auf Rangpunkte angewandt).
      wertung:"zeit",
      // PP NACH ZEIT STATT PLATZ (Task #105, Margin-Formel, 15.10.-Umsetzung): die
      // Diagnose in docs/design/time-trial-sequenzieller-start-pp-zeit-15-10.md Abschnitt
      // 2 fand die Formel implementierungsreif (Variante D/E, 15-25 % Margin-Anteil,
      // Anker N..1 wie bisher), wartete aber auf Puffer — der Stamina-Kalibrierung vom
      // selben Tag (Zwanzigster Nachtrag, stand-aller-disziplinen.md) schuf ihn (Pp-
      // Abweichung 22,3/24,1 -> 13,5/14,1). `bahnRangliste()` liest DIESES Feld (s. dort,
      // "MARGIN-FORMEL"); 0 oder fehlend = unveraendertes Verhalten (reine Rangpunkte),
      // deshalb ist das Feld NUR hier gesetzt — jede andere Bahn (Spurt/Climbing/Staffel/
      // Takeshi's Castle) bleibt bit-identisch. 0,20 liegt in der Mitte des geprueften
      // 15-25-%-Korridors (Variante D/E), nicht an dessen Rand.
      marginAnteil:0.20,
      rezept:{
        // Dexterity stand hier in SECHS von sieben Werten und las sich mit 32 %, wo die
        // Matrix 25 sagt — waehrend Intelligence (18) und Awareness (12) bei 6 und 0
        // lagen. Ein Attribut, das ueberall mitzaehlt, gewinnt immer. Jetzt tragen Kopf
        // und Blick die Linie, und Dexterity haelt sie nur noch.
        // SPEED/STAMINA-ANTEIL GESENKT (Pp-Fix, 23.09., dritter Kalibrierschritt). ANTRITT
        // und ENDTEMPO tragen `grund` (tempoVon) UEBER DIE GESAMTE STRECKE, STEHEN die
        // Ermuedung (mued) UND, ueber KRAFT_VON, die Reservengrenze — anders als TECHNIK/
        // WENDIGKEIT/WUCHT, deren Wirkung auf ihre Gelaendezonen begrenzt bleibt (s.
        // gelaendeFaktor). Speed/Stamina sassen bisher in ALLEN DREI streckenweiten Kanaelen
        // (Speed in ANTRITT+ENDTEMPO, Stamina in ENDTEMPO+STEHEN) und ueberzeichneten deshalb
        // strukturell, unabhaengig vom kurveSkill-Fix oben: gemessen (n=24 nach Fix) Speed
        // 36,3 % (Matrix 22, +14,3), Stamina 30,5 % (Matrix 15, +15,5), waehrend Dexterity
        // mit 5,7 % (Matrix 25) und Awareness mit 2,7 % (Matrix 12) trotz TECHNIK/WENDIGKEIT/
        // WUCHT weiterhin das groesste Loch blieben, weil deren Zonen nur einen Teil der
        // Strecke abdecken. Die drei Kanaele bekommen deshalb selbst einen Dexterity-/
        // Awareness-Anteil auf Kosten von Speed/Stamina — moderat (Speed/Stamina bleiben
        // jeweils der groesste oder zweitgroesste Posten), aber strecken- statt zonenweit,
        // damit Dexterity/Awareness endlich ebenfalls die GANZE Fahrt lang zaehlen, nicht nur
        // in 75 % ihrer Gelaendezonen.
        ANTRITT:    {speed:40,power:28,dexterity:24,awareness:8},
        ENDTEMPO:   {speed:32,stamina:26,intelligence:24,dexterity:18},
        TECHNIK:    {intelligence:40,dexterity:34,awareness:26},
        WENDIGKEIT: {dexterity:44,awareness:38,speed:18},
        // STEHEN NACHGEZOGEN (Stamina-Kalibrierrunde, 15.10., docs/design/
        // time-trial-sequenzieller-start-pp-zeit-15-10.md Abschnitt 2.5, Ansatzpunkt "dieselbe
        // Budget-Methode wie bei Climbing 16.09."). STEHEN und ENDTEMPO sind die beiden
        // STRECKENWEITEN Stamina-Kanaele (mued/KRAFT_VON/leer/pusteRegen lesen u.STEHEN ueber
        // das GANZE Rennen, s. tempoVon/stepSpurt) — Stamina sass deshalb doppelt und
        // ueberzeichnete strukturell: Basislinie (messe-arena-einfluss.mjs time-trial 24, zwei
        // Saatstroeme) Stamina +8,8/+10,3 Pp, der groesste Einzelposten auf JEDEM Strom, bei
        // Dexterity (Matrix 25, das schwerste Attribut) als groesstem Loch (-4,4/-4,1).
        // STEHEN war vorher {stamina:34,intelligence:26,awareness:32,dexterity:8} — derselbe
        // Fehler wie Climbings vorreformiertes STEHEN (ein ueberzeichneter Kanal haelt ein
        // zonengebundenes Attribut knapp). Zwei Schritte, wie bei Climbing einzeln gemessen:
        // (1) dexterity 8->24 auf Kosten von stamina 34->18 schloss das Dexterity-Loch fast
        // vollstaendig (n=24: -4,4 -> -0,1), liess Stamina aber noch bei +5,1 Pp stehen; (2)
        // ein zusaetzlicher, kleiner Torment-Anteil (Matrix nur 3, aber auf 0,4-0,7 % tot,
        // weil sein einziger Kanal WUCHT nur in den Berg-Zonen wirkt) auf weitere Kosten von
        // Stamina (18->10) senkte Stamina auf +3,5/+4,2 Pp — unter die Haelfte des
        // Ausgangswerts auf BEIDEN Stroemen, ohne Dexterity erneut zu verschieben.
        // ROBUST/ANTRITT/TECHNIK/WENDIGKEIT/WUCHT/GESPUER unveraendert — ein Hebel (STEHEN),
        // zwei Messschritte, um Ursache und Wirkung sauber zuzuordnen, exakt wie beim
        // Climbing-Vorbild. rho je Spiel (kaderfest, n=24) 0,923 -> 0,943 (verbessert, nicht
        // nur gehalten), Spannweite 0,064 -> 0,049. Isolationsnachweis:
        // `miss-alle-disziplinen.mjs 24 staffel spurt time-trial takeshis-castle climbing`
        // — alle vier anderen Bahn-Disziplinen unveraendert (eigene, getrennte rezept-Dicts).
        STEHEN:     {stamina:10,intelligence:26,awareness:32,dexterity:24,torment:8},
        WUCHT:      {torment:40,dexterity:32,awareness:28},
        ROBUST:     {awareness:30,dexterity:26,stamina:24,intelligence:20},
        // GESPUER: reiner Dexterity/Awareness-Kanal, s. Kommentar bei `gespuerSkill` oben.
        // Existiert nur in time-trial (achter Rezept-Eintrag) — spurtWerte() liest
        // `for(const k in R)` generisch, jede andere Bahn bleibt bei ihren sieben Eintraegen.
        GESPUER:    {dexterity:58,awareness:42}
      },
      lang:{ANTRITT:"Antritt",ENDTEMPO:"Renntempo",TECHNIK:"Linie",WENDIGKEIT:"Umsetzen",
            STEHEN:"Durchhalten",WUCHT:"Risiko",ROBUST:"Fahrsicherheit",GESPUER:"Gespür"},
      plaene:{
        gleich:  {label:"Gleichmaß",     tempo:0.93, sucht:0, ab:0.75,
                  text:"Hält das Tempo konstant und kommt mit der Reserve hin. Der Klassiker im Zeitfahren."},
        negativ: {label:"Negativ-Split", tempo:0.88, sucht:0, ab:0.55,
                  text:"Erste Hälfte verhalten, zweite Hälfte alles. Verlangt Kopf und Reserve."},
        // Label "Attacke" bewusst NICHT umbenannt (Gegencheck 10.11.): `spiele()` schreibt das
        // Plan-Label mit in sein Ergebnis, ein geaenderter Name verschiebt dadurch trotz
        // identischer Zeiten/Raenge/Punkte den Fingerabdruck-Hash (GESAMT) -- s. Befund im
        // Nachtrag unten. Um die Pflicht-Regressionsschranke strikt byte-identisch zu halten,
        // bleibt der Schluessel UND das angezeigte Label "Attacke"; Chris kann das separat
        // entscheiden, falls ihm der Name noch wichtig ist.
        attacke: {label:"Attacke",       tempo:1.00, sucht:0, ab:0.60,
                  text:"Von Beginn an über der eigenen Schwelle. Geht auf oder geht schief."}
      },
      planJeSlot:{pacer:"gleich", linereader:"gleich", aerodrive:"attacke",
                  splitcontrol:"negativ", risksegment:"attacke", finishkick:"negativ"}
    },

    climbing:{
      // MATRIX: stamina 26, determination 16, speed 12, dexterity 12, health 10,
      // power 8, awareness 8, will 8.
      //
      // Ausdauer mit 26 ist der hoechste Einzelwert aller fuenf Bahn-Disziplinen. Eine
      // Wand ist kein Rennen, sondern ein Haushalt: die Reserve ist knapp, und die Wand
      // wird nach oben steiler. Deshalb zieht `steigung` den Verbrauch mit der Hoehe an —
      // wer oben noch etwas hat, kommt an. Wer unten alles gibt, haengt auf halber Hoehe.
      //
      // Zehn Griffe statt sieben Huerden: an jedem entscheidet erst der GRIFF (Dexterity,
      // Awareness), dann der KRAFTZUG (Power, Determination). Ein Fehlgriff wirft nicht
      // um, er kostet Zeit und Kraft — das ist der Unterschied zur Huerde.
      // Der Griff entscheidet die Wand. Misslingt er, hilft der KRAFTZUG — das kostet
      // Reserve, die hier ohnehin knapp ist. Der Haushalt liegt hoeher als im Sprint, weil
      // die Steigung ihn oben zusaetzlich zusammenzieht; mit dem Sprint-Wert war nach
      // zwoelf Laeufen jeder Einzelne leer.
      // BASISWERTE FUER DEN PR-2-GRIFF-BLOCK NACHGEZOGEN (26.09.): die alten Werte
      // (0,25/0,14) stammten aus der Zeit, in der Climbing kein `hindernisTypen` fuehrte
      // und `koennen`/`durch` deshalb IMMER die volle Eignung lasen (kein Mix auf eine
      // schwache Einzelfaehigkeit). Mit fuenf spezialisierten Griffarten trifft ein
      // Kletterer an zwei bis drei Griffen genau die Faehigkeit, in der er schwach ist —
      // kaderfest gemessen lag die Abrutschquote bei den alten Basiswerten bei 3,7 je
      // Rennen (Ziel 0,6-1,2, Gegencheck-Korridor 6.6). Angehoben auf ein Niveau, das den
      // PRIMAERWEG zur Regel macht und Nebenwege/Abrutschen zur Ausnahme.
      technikBasis:0.55, technikSpanne:0.0075, wuchtBasis:0.42, wuchtSpanne:0.0095,
      wendigErholt:0.0045,
      wuchtKraft:18, wuchtZeit:0.18, stolperGrund:0.42, stolperSpanne:0.5, stolperKraft:8,
      kraftBasis:310, kraftSpanne:3.1,
      // ====================================================================================
      // PR 2 (26.09., climbing-opus-gegencheck-24-09.md Abschnitt 5): GRIFFARTEN, ZONEN,
      // ABRUTSCHEN, BALANCE, DUELLDRUCK, ZEITLIMIT, RAST. Alle Felder unten sind NEU und
      // existieren nur bei Climbing — jede andere Bahn (Spurt/Staffel/Time-Trial/Takeshi)
      // liest sie nicht und bleibt bit-identisch (Bahn-Konvention, s. CLAUDE.md).
      //
      // GRIFFARTEN (Gegencheck 3.7): fuenf Arten wie Takeshis `hindernisTypen`, aber
      // Sloper/Volumen statt Tritt. `fallenKoennen` mischt das Koennen JEDER Griffart in
      // den Primaerwurf (dasselbe Muster, das bei Takeshi rho hob, 0,861 -> 0,883) — der
      // Wurf wird dadurch nicht lauter, sondern breiter: derselbe Mix aus fuenf Sub-Skills,
      // die auch die Stoppzeit tragen. `fallenDurchbruch` bleibt UNGESETZT (Takeshi
      // gemessen: 0,874 gegen 0,883 mit reiner WUCHT — kein Gewinn), der Kraftzug bleibt
      // darum reine WUCHT.
      fallenKoennen:0.50,
      // DREI ROUTEN-LAYOUTS (Gegencheck 3.8): "Überhang"/"Platte"/"Dach" statt "Kante",
      // dieselbe Multimenge an Griffarten (2 Leiste, 2 Sloper, 3 Henkel, 2 Zange, 1 Dyno)
      // in anderer Reihenfolge, je Saat gewaehlt (Takeshis `kurse[]`-Muster, `bauSpurt()`
      // liest es bereits generisch). Die drei Henkel-Slots (Index 2/5/8 = die `zonen`
      // unten) bleiben in ALLEN drei Layouts STEHEN — nur die uebrigen sieben Slots werden
      // gemischt. Die CRUX (Dyno/Zange) liegt in allen drei in der oberen Haelfte (Index
      // 6/7/9, Position >=0,62): das sind genau die drei nicht-Henkel-Slots der oberen
      // Haelfte, WUCHT x2 + ANTRITT x1 fuellt sie exakt, TECHNIK/WENDIGKEIT bleiben unten.
      kurse:[
        {name:"Überhang", typen:["TECHNIK","WENDIGKEIT","STEHEN","TECHNIK","WENDIGKEIT","STEHEN","WUCHT","ANTRITT","STEHEN","WUCHT"]},
        {name:"Platte",   typen:["WENDIGKEIT","TECHNIK","STEHEN","WENDIGKEIT","TECHNIK","STEHEN","ANTRITT","WUCHT","STEHEN","WUCHT"]},
        {name:"Dach",     typen:["TECHNIK","TECHNIK","STEHEN","WENDIGKEIT","WENDIGKEIT","STEHEN","WUCHT","WUCHT","STEHEN","ANTRITT"]}
      ],
      // Fallback/Default, falls `kurse` je uebersprungen wird (Sonden, die nicht ueber
      // `bauSpurt()` laufen) — identisch zu "Dach", einem der drei Kurse oben.
      hindernisTypen:["TECHNIK","TECHNIK","STEHEN","WENDIGKEIT","WENDIGKEIT","STEHEN","WUCHT","WUCHT","STEHEN","ANTRITT"],
      // JEDER GRIFF KOSTET ZEIT (P6-Fix, Gegencheck 2.3/Konzept 0.1): bisher kostete ein
      // gelungener Griff bei Climbing NICHTS (kein `hindernisTypen` gesetzt) — jetzt zahlt
      // die Griffart-Skill-Mischung tatsaechlich Zeit, gedaempft durchs Koennen wie ueberall
      // sonst (`1-0,8*Skill/100`).
      huerdePreis:0.42,
      // `pusteHindernis` FUER CLIMBING AKTIVIEREN (Gegencheck 3.3/Auftrag): das Feld
      // existiert im Motor bereits (Takeshi nutzt es, `engine.js` Puste-Ausdauer-Runde,
      // s. Griff-Block unten), war fuer Climbing aber nie gesetzt — Chris' eigener Massstab
      // ("haengt von Art UND Schwierigkeit ab") gilt hier genauso: an einer Zange oder
      // einem Sloper zahlt Muedigkeit voll (Kraft/Koerperspannung fehlt, wenn die Pumpe
      // leer ist), an einem Henkel NULL (dort haelt man sich, Kraft ist nicht das Limit).
      // Pump wird damit zur Hauptursache fuer Fehlgriffe/Abrutschen, wie im echten Lead
      // (Gegencheck 1.3), und stamina (Matrix 26, das schwerste Gewicht) traegt den Sturz
      // mit, nicht nur das Tempo.
      pusteHindernis:{WUCHT:0.10, WENDIGKEIT:0.09, ANTRITT:0.03, TECHNIK:0.03, STEHEN:0},
      // ECHTES `zonen`-FELD (Gegencheck-Auftrag: Motor-Feld statt nur visueller
      // Vorgriff aus PR 1). Dieselben drei Positionen wie `WAND_EXE_INDIZES=[2,5,8]`
      // (bodenWand()), hier als Werte statt Indizes, weil das Abrutschen unten eine
      // Positions-, keine Index-Suche braucht. MUESSEN mit `WAND_EXE_INDIZES` UND mit den
      // STEHEN-Slots aller drei `kurse[]` synchron bleiben.
      zonen:[0.26,0.53,0.80],
      // NEBENWEG 2: UMSETZEN (WENDIGKEIT, Gegencheck 3.7/Konzept 2.2/4). Dritter Weg durch
      // einen Griff, NACH dem Kraftzug: kostet nur Zeit (keine Reserve), dafuer laenger.
      // Entfaellt an Sloper-Griffen (dort ist WENDIGKEIT bereits der Primaerweg) — das
      // regelt der Griff-Block selbst ueber `hTyp!=="WENDIGKEIT"`.
      umsetzBasis:0.36, umsetzSpanne:0.0090, umsetzZeit:0.45,
      // ABRUTSCHEN, A-2 "ZURUECK ZUR EXE" MIT DEN DREI AENDERUNGEN AUS GEGENCHECK 3.3:
      //   1. Die HOECHSTMARKE zaehlt (`u.hoch`, s. stepSpurt/bahnRangliste/wert()), nicht
      //      die aktuelle Position nach dem Sturz.
      //   2. Balance wird GEDECKELT (min, nicht auf einen Wert gehoben) — ein Sturz
      //      belohnt niemanden.
      //   3. Kein Puste-Regen im Seil haengen — der Sturz setzt `u.huerde` NICHT, also
      //      greift die volle Rast-Gutschrift (nur `u.huerde>0`) hier nicht.
      // `abrutschROBUST` daempft Fallzeit UND Reservekosten wie Takeshis Nervenkosten
      // (`max(0,45; 1-ROBUST*0,0045)`) — dieselbe Form, health/stamina/will/determination
      // (ROBUST) bekommen damit ihren Kanal an der Wand.
      abrutschZeit:0.90, abrutschROBUST:0.0045, abrutschBalanceDeckel:0.6,
      // GLEICHGEWICHT ALS RESSOURCE (Gegencheck 2.4/3.3): passive Drains (Steigung, leere
      // Puste) und ein kleiner Regen unter Plantempo. `balanceSteigungGrad` ist zugleich
      // das Gate fuer den ganzen Balance-Block in stepSpurt — nur Climbing setzt es.
      balanceSteigungGrad:0.012, balanceLeerGrad:0.03, balancePlanGrad:0.04,
      // Balance-Abzuege an den Nebenwegen selbst (Kraftzug > Umsetzen, wie im Konzept) und
      // der Koeffizient, mit dem niedrige Balance die Grifferfolgschance senkt
      // (`balanceAbzug = balanceAbzugGrad*(1-balance)`, dieselbe Form wie `pusteAbzug`:
      // verschiebt nur die Schwelle, nie Zahl/Reihenfolge der `rr()`-Wuerfe).
      balanceKraftzug:0.10, balanceUmsetzen:0.05, balanceAbzugGrad:0.20,
      // DUELLDRUCK (G-2, Gegencheck 3.1): Heim-Slot i gegen Gast-Slot i auf gespiegelten
      // Routen (`Math.floor(bahnZ/2)` ist fuer beide Partner gleich, weil `bauSpurt()`
      // Heim/Gast bereits abwechselnd auf die Bahnen setzt, i*2/i*2+1 — "wechselseitig" ist
      // damit schon Konvention, keine neue Bahnvergabe noetig). KEIN Stoergriff/G-1 — der
      // ist laut Gegencheck vollstaendig gestrichen. Schreibt AUSSCHLIESSLICH die eigene
      // Balance des Betroffenen (Regel "kein Zug durch fremde Hand", s. CLAUDE.md); der
      // Sturz faellt weiter aus dessen eigenem Wurf im Griff-Block.
      // `druckQuelle` NACH DER MESS-ENTSCHEIDUNGSREGEL (Gegencheck 3.1) GESETZT: "duell"
      // (rho 0,814/0,802 ueber beide Saatstroeme) lag beide Male innerhalb der halben
      // Spannweite von "feld" (0,815/0,801, Spannweite 0,206/0,214) UND die eigene Spannweite
      // (0,214/0,230) blieb unter 0,25 -- beide Bedingungen der Regel erfuellt, also "duell",
      // das realistischere Bild (fester Gegner auf der gespiegelten Route statt "bester
      // Nachbar im Feld"). Pp-Abweichung unveraendert (16,9 gegen 17,0 mit "feld").
      druckQuelle:"duell", druckSchwelle:0.10, druckMax:0.6, druckGrad:0.02,
      // KREUZUNGSGRIFFE / HERUNTERZIEHEN / WEHREN (Climbing-Kontakt-Bau, 14.10.,
      // climbing-kontakt-konzept-14-10.md Anhang A, Chris' Freigabe E4 am 14.10.: "ja
      // möchte ich, unsere oly ist ja ein brutalerer sport als das normale climbing").
      // Zwei der zehn bestehenden `hindernisse`-Positionen (Index 4/7, siehe Konzept
      // Abschnitt 3 fuer die Begruendung der Indexwahl) werden zu Kreuzungsgriffen: der an
      // diesem Griff fuehrende Duellpartner kann den aufholenden herunterziehen, wenn beide
      // innerhalb von `zugSchwelle` beieinander sind. `zugBasis`/`zugDeckel` begrenzen den
      // Balanceverlust, `zugDeckelGewehrt` den Rest bei erfolgreichem Wehren. Reine
      // climbing-eigene Felder (gated hinter `kreuzungsPos` im Kontakt-Block unten) — jede
      // andere Bahn liest sie nicht und bleibt bit-identisch.
      kreuzungsPos:[0.44,0.71], zugSchwelle:0.02, zugBasis:0.30, zugDeckel:0.15,
      zugDeckelGewehrt:0.03, zugZeitAngriff:0.5, zugZeitWehr:0.25,
      // ZEITLIMIT (Gegencheck 3.5/PR-0-Nulllinie): geeicht auf eine Top-out-Quote von
      // 40-55 %, NICHT auf 1,6x Siegerzeit (das waere auf der Nulllinie 99,4 % Top-out
      // gewesen, s. climbing-nulllinie-24-09.md). Kalibriert gegen das FERTIGE Rezept
      // dieser PR (reduziertes pusteHindernis, druckQuelle:"feld", u.hoch-Wertung) ueber
      // wandProbe({n:196,k:[...]}): Top-out 44,8 % bei k=1,33 (Siegerzeit-Median 12,18 Sim-s
      // im Standardkader) -> 16,3 Sim-s, mitten im 40-55-%-Korridor. Das alte
      // Konzeptlimit (1,6x) waere auf DIESEM Rezept ebenfalls zu lasch gewesen (s.
      // PR-Beschreibung fuer die volle Tabelle).
      //
      // NEU GEEICHT (Kalibrierrunde 01.10., Validitaets-Fix `tempoSpanne` s. dort): die auf
      // 2,20 angehobene `tempoSpanne` beschleunigt jeden Kletterer (ENDTEMPO traegt die ganze
      // Kletterzeit, s. tempoVon()) -- der Siegerzeit-Median sank dadurch auf 8,22 Sim-s im
      // Standardkader (vorher 12,18-12,63 je nach Lauf), und das alte 16,3-s-Limit haette
      // damit ~weit ueber 55 % Top-out erlaubt -- genau das Risiko aus dem Gegencheck ("dann
      // entscheidet die Uhr, Climbing bleibt Speed"). Neu gegen denselben 40-55-%-Korridor
      // geeicht, ueber wandProbe({n:300,k:[...]}) auf dem FERTIGEN (tempoSpanne 2,20)
      // Rezept: Top-out 44,4 % bei k=1,29 -> 10,6 Sim-s, fast exakt derselbe Platz im
      // Korridor wie die urspruengliche 44,8-%-Eichung. Reine Nachfuehrung derselben bereits
      // beschlossenen Eichregel (Gegencheck 3.5), keine neue Zeit-/Rundenregel -- die Dauer
      // einer Climbing-Runde/eines Spieltags aendert sich dadurch nicht, nur WANN innerhalb
      // des Rennens die Uhr fuer einen einzelnen Kletterer ablaeuft.
      // ZEITLIMIT ENTFERNT (18.11., Chris: "Ende bitte erst wenn ALLE im Ziel sind"): das Lead-Limit
      // von 10,6 Sim-s (Eichung oben) beendete das Rennen, waehrend im Mittel 64 % der Kletterer noch
      // in der Wand hingen -- sie bekamen keine Zeit, nur einen Platz nach Hoehe. Jetzt klettert jeder
      // bis oben (Sicherheitsdeckel und Hochrechnung s. Rennende in stepSpurt()). Messung vorher/
      // nachher: docs/design/arena-start-ende-figuren-18-11.md.
      // RAST-SCHWELLEN JE PLAN (Gegencheck 3.11): `rastUnter` ist das vierte Feld im
      // `planWechsel()`-Vertrag (s. dort) — an einer Henkel-Exe wird zusaetzlich gerastet,
      // wenn die Reserve darunter faellt. `rastZeit` ist die zusaetzliche Stoppzeit, in der
      // die normale Huerden-Rast-Gutschrift (`u.huerde>0`) greift.
      rastZeit:1.2,
      // ====================================================================================
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.12,
      // `climbing:true` NACHTRAEGLICH ERGAENZT (Bahn-Animation, 14.09.): Climbing war die
      // einzige der fuenf Bahn-Disziplinen ganz ohne eigene Flagge in bahnBewegung() — nicht
      // einmal ein NO-OP-Zweig, sondern schlicht kein Treffer, s. dortiger Kommentar. Rein
      // deskriptiv, ohne Wirkung auf Rezept/Matrix/wert().
      // MENGE AUS DER EIGNUNG (Takeshi-Muster, `bauSpurt()` skaliert alle Sub-Skills auf
      // den MITTELWERT der Eignung, Relativabstaende zueinander bleiben erhalten). Vor PR 2
      // brauchte Climbing das nicht: mit nur ZWEI gelesenen Sub-Skills (TECHNIK/WUCHT fuer
      // jeden Griff gleich) war die Streuung klein. Mit fuenf spezialisierten Griffarten
      // entscheidet ein einzelner schwacher Sub-Skill jetzt zwei bis drei von zehn Griffen
      // -- ungebremst hat das kaderfest rho auf 0,66-0,67 gedrueckt (Verlaesslichkeit von
      // ~0,94 auf ~0,69), OHNE dass Balance/G-2/Zeitlimit beteiligt waren (isoliert
      // gemessen, PR-Beschreibung). `mengeAusEignung` bindet die acht Sub-Skills an
      // dieselbe Eignung, die auch die Rangtreue misst — genau das Werkzeug, das Takeshi
      // fuer denselben Fall (14 Fallen, sieben Sub-Skills) bereits nutzt.
      mengeAusEignung:true,
      label:"Climbing", jeSeite:6, climbing:true,
      hindernisse:[0.08,0.17,0.26,0.35,0.44,0.53,0.62,0.71,0.80,0.89],
      hindernisWort:"Griff", boden:"#5d5a54", baeume:false, schatten:false, tackle:false, grundTempo:80,
      // ====================================================================================
      // VALIDITAETS-KALIBRIERUNG (01.10., ABNAHME_OFFEN aus pruefe-rangtreue-schranke.mjs):
      // Opus hatte VOR dem Mutator-Feature schon 0,814 gemessen, danach (Mutator #1078, "je
      // Spiel gezogen wie im Spiel") fiel rho je Spiel auf 0,79-0,81 ueber vier unabhaengige
      // Saatstroeme (saat0 1337/424242/9001/7777777) -- UNTER der 0,80-Schranke, Puffer
      // praktisch null. DIAGNOSE: `gehoben()` hebt bei einem Mutator-Treffer ALLE zwoelf
      // Rohattribute um einen FLACHEN Betrag (+3,5/+7, `MUTATOR_ORGANISCH`, s. dort) -- fuer
      // ~18 % der Teilnehmer, eignungsUNABHAENGIG. Climbings eigene Paarungen liegen oft nur
      // 5-15 Eignungspunkte auseinander (CLAUDE.md: "Paare unter zwei Punkten Abstand kann
      // kein Motor der Welt ordnen", aber schon 9,5 Punkte massen hier nur 0,68 rho) -- ein
      // Mutator-Treffer ist dafuer OFT GROESSER als der ganze Eignungsabstand der Paarung und
      // kippt die Reihenfolge. Das ist kein Bug im Mutator (der ist Produktentscheidung, fuer
      // ALLE 15 arena-aufgeloesten Disziplinen gleich, hier nicht angefasst), sondern ein
      // Climbing-eigenes Signal-Problem: zu WENIG vom Eignungsunterschied kommt ÜBERHAUPT in
      // der Kletterzeit an, verglichen mit dem Rauschen aus Mutator UND den vielen rr()-Griff-
      // Wuerfen. `tempoVon()` traegt ueber `grund*tempoSpanne` die GANZE Kletterzeit (ENDTEMPO
      // dominiert nach 3,2 s Anfahrt) -- das ist der einzige KONTINUIERLICHE, hochgradig
      // eignungsgetreue Kanal (ENDTEMPO spiegelt seit dem Climbing-PR-2-Pp-Fix beinahe die
      // Matrix selbst, 22/18/13/11/10/9/9/8 ~ 26/16/12/12/10/8/8/8). Ihn zu verstaerken reicht
      // GENAU das Signal, das CLAUDE.md verlangt ("Attribut-Signal bei knappen Paarungen
      // staerker durchreichen"), staerker durch, OHNE den Zufallsanteil der Griffe/des
      // Mutators anzutasten (`CLAUDE.md`: "nicht den Zufallsanteil komplett entfernen" --
      // Verlaesslichkeit bleibt unberuehrt, nur die Validitaet steigt).
      //
      // GEMESSEN (kaderfest, Kader-Familie live-save, n=24, vier unabhaengige Saatstroeme,
      // Mutatoren "je-spiel" wie im echten Spiel):
      //   tempoSpanne 0,80 (vorher): rho je Spiel 0,791 / 0,796 / 0,791 / 0,807 -- Mittel 0,796
      //   tempoSpanne 2,20 (jetzt):  rho je Spiel 0,837 / 0,828 / 0,835 / 0,856 -- Mittel 0,839
      // Mittel +0,043, jeder einzelne Strom ueber 0,80 MIT Puffer (Opus-Ziel 0,83 erreicht),
      // UND die Kaderrauschen-Spannweite sank (0,21 -> 0,12-0,13) -- die Paarungen wurden
      // nicht nur im Schnitt treuer, sondern auch UNTEREINANDER konsistenter.
      //
      // Pp-ABWEICHUNG VERBESSERT SICH MIT (nicht trotz) DER AENDERUNG: 16,4/16,9 (alte
      // Scorecard) -> 14,2 (messe-arena-einfluss.mjs climbing 48, erster Saatstrom) / 11,1
      // (messe-arena-einfluss-zweiter-saatstamm.mjs climbing 48, zweiter Saatstrom) nach
      // dieser Runde -- ENDTEMPO ist der Kanal, der der Matrix ohnehin am naechsten liegt,
      // ihn zu verstaerken zieht die GESAMTE Mechanik naeher an die Matrix heran, statt sie
      // zu verzerren.
      //
      // WARUM GENAU 2,20 (nicht mehr, nicht weniger): 1,10/1,25/1,40 wurden zuerst probiert
      // (rho-Mittel 0,816/0,833/0,836) -- schon besser, aber mit weniger Puffer. 3,00 wurde
      // versucht und VERWORFEN: das Feld spreizt sich dabei unrealistisch weit (Zeit-zu-
      // Sieger-Median 1,51 und Zeit-zu-Sieger-Maximum 1,90 statt der im Gegencheck
      // recherchierten echten Lead-Werte ~1,25/~1,68, s. climbing-opus-gegencheck-24-09.md
      // Abschnitt 1.3/2.1) UND der Top-out-Korridor liess sich im sinnvollen k-Bereich nicht
      // mehr treffen (flach bei ~11 % ueber k=1,22-1,29). Bei 2,20 bleibt die Zeitverteilung
      // NAH AN DER NULLLINIE (Zeit-zu-Sieger-Median 1,30, Maximum 1,67 -- fast deckungsgleich
      // mit den recherchierten echten Werten), nur das Zeitlimit musste nachgezogen werden
      // (s. dort), weil die absolute Siegerzeit sank (12,6 -> 8,2 Sim-s im Standardkader).
      //
      // NUR CLIMBING BETROFFEN: `tempoSpanne` steht in JEDER `BAHN_ART`-Disziplin einzeln
      // (Spurt/Staffel/Zeitfahren/Takeshi fuehren ihre eigenen Werte an eigener Stelle) --
      // diese Zeile aendert ausschliesslich `BAHN_ART.climbing.tempoSpanne`, jede andere Bahn
      // bleibt bit-identisch (nachgemessen: miss-alle-disziplinen.mjs ohne "climbing" liefert
      // fuer alle uebrigen 19 Disziplinen exakt dieselben Zahlen wie vor dieser Aenderung).
      // ====================================================================================
      tempoSpanne:2.20,
      steigung:0.85,
      // WERTUNG NACH RANG, dieselbe Regel und derselbe Grund wie beim Time-Trial (s. dort):
      // Chris' Entscheidung 06.09., docs/design/time-trial-einzelzeitfahren-wertung-plan-05-09.md.
      wertung:"rang",
      rezept:{
        // STEHEN NEU GEWICHTET (Kalibrierrunde 16.09., docs/design/climbing-kalibrierung-
        // 16-09.md): `scripts/messe-arena-einfluss.mjs climbing 48` mass eine Abweichung
        // von 35 Pp zur Matrix — Stamina/Determination/Speed liefen 5-7 Pp ueber ihr
        // Matrixgewicht (26/16/12), waehrend WILL (8) mit 2,3 % praktisch tot las und
        // HEALTH (10) mit 4,8 % gut halb so viel wie sein Gewicht. Ursache, nachgemessen
        // mit `scripts/sondiere-feldspiel-subskills.mjs climbing`: ROBUST — wo genau diese
        // beiden Attribute mit 24/32 % ihr groesstes Zuhause hatten — traegt mechanisch
        // 0,0 % (sein einziger Kanal, das 0,3-Gewicht in der Reserve-Obergrenze neben
        // STEHENs 0,7, ist zu schwach, um je zu zaehlen). STEHEN traegt dagegen 30 % —
        // der schwerste aller sieben Sub-Skills. Die beiden verwaisten Attribute ziehen
        // deshalb hier ein, auf Kosten von Stamina/Determination, die STEHEN ohnehin schon
        // ueberzeichnet. ANTRITT/ENDTEMPO/TECHNIK/WUCHT/WENDIGKEIT/ROBUST unveraendert —
        // ein einzelner, isolierter Hebel.
        ANTRITT:    {power:38,dexterity:32,speed:30},
        // ENDTEMPO NEU GEWICHTET (Climbing-PR-2-Pp-Fix, 26.09.): `scripts/messe-arena-
        // einfluss.mjs climbing 24` mass nach den PR-2-Griffarten/Balance/Zeitlimit-
        // Aenderungen 41 Pp Abweichung -- stamina +12,9, speed +5,2 liefen weit ueber ihr
        // Matrixgewicht (26/12), waehrend dexterity -5,4, awareness -4,6 und power -6,0 die
        // groessten Loecher waren, TROTZ TECHNIK/WENDIGKEIT/WUCHT/ANTRITT, weil die nur an
        // ihren jeweiligen 2-3 von 10 Griffen wirken -- ENDTEMPO dagegen traegt ueber die
        // GANZE Kletterzeit (tempoVon()s `grund`, tempoSpanne 0,80) und ist damit der
        // staerkste einzelne Hebel. Ein erster Versuch, einen neunten, zonen-unabhaengigen
        // GESPUER-Kanal (Time-Trial-Muster) fuer dexterity/power/awareness danebenzusetzen,
        // machte es MESSBAR SCHLIMMER (41 -> 47,7, power fiel auf 0 %): `mengeAusEignung`
        // (s. dort) reskaliert ALLE Sub-Skills eines Laeufers auf denselben Mittelwert
        // (`eigW`, aus der GESPERRTEN Matrix, s. CLAUDE.md) -- ein zusaetzlicher Kanal, der
        // ein bereits kuenstlich angehobenes Attribut (`einflussVon`s `ATTR_HEBUNG`) weiter
        // in Sub-Skills traegt, hebt NUR den Mittelwert (`m`) an, senkt darueber den
        // Skalierungsfaktor `f=eigW/m` fuer ALLE acht Sub-Skills gleichermassen und frisst
        // damit den eigenen Vorteil UND den der anderen Kanaele auf. Der wirksame Hebel ist
        // deshalb, den STAERKSTEN bestehenden Kanal direkt umzuschichten, nicht einen
        // zusaetzlichen schwachen Kanal daneben zu stellen: ENDTEMPO spiegelt jetzt die
        // Matrix selbst (26/16/12/12/10/8/8/8 = 100), statt nur drei ueberrepraesentierte
        // Attribute zu tragen.
        // VIERTER SCHRITT: der Matrix-Spiegel allein (s. Kommentar oben) senkte stamina nur
        // von 38,9 auf 38,3/36,1 % (Ziel 26) und liess determination unter ihr Ziel fallen
        // (16,9 -> 12,4/12,5, Ziel 16) -- ENDTEMPO ist zwar der staerkste Kanal, aber
        // stamina sitzt zusaetzlich in STEHEN/ROBUST (KRAFT_VON/pusteRegen, unveraendert
        // gelassen, s. dortige Kommentare) und behaelt dadurch einen strukturellen Vorsprung.
        // Zweite Umschichtung, WEITER in Richtung Matrix, aber stamina/health/speed weiter
        // zugunsten von determination/power/awareness/dexterity gesenkt.
        // FUENFTER SCHRITT: Schritt 4 (stamina18/determination20/dexterity14/power12/
        // awareness10/speed10/will8/health8) senkte Pp auf 17,4 (n=24, erster Saatstrom) --
        // aber der ZWEITE, unabhaengige Saatstrom (miss-climbing-zweiter-saatstamm.mjs,
        // CLAUDE.md verlangt beide) fiel dabei auf rho 0,788 (unter die 0,80-Schranke, vorher
        // 0,805). Stamina in der EINZIGEN durchgehend wirksamen Tempo-Quelle so weit zu
        // kappen kostet also Rangtreue auf mindestens einem Saatstrom. Diese Fassung ist der
        // Mittelweg zwischen Schritt 3 (Matrix-Spiegel, stamina26, rho 0,811/0,805, Pp 27)
        // und Schritt 4 (stamina18, rho 0,811/0,788, Pp 17,4) -- rechnerisches Mittel beider.
        ENDTEMPO:   {stamina:22,determination:18,dexterity:13,speed:11,power:10,awareness:9,health:9,will:8},
        TECHNIK:    {dexterity:44,awareness:33,power:23},
        WENDIGKEIT: {dexterity:45,speed:32,awareness:23},
        // STEHEN NACHJUSTIERT (Climbing-PR-2-Pp-Fix, 26.09., zweiter Schritt): nach der
        // ENDTEMPO-Umschichtung (s. dort) blieb stamina bei +12,3 stehen (41 -> 29,9 Pp),
        // waehrend power (-4,0) und awareness (-4,1) die groessten Loecher waren. STEHEN ist
        // der zweite starke, IMMER aktive Kanal: es traegt nicht nur den Henkel-Griff (30 %
        // der Route), sondern ueber `KRAFT_VON()`/`pusteRegen` auch die Reserve-Obergrenze
        // und -Regenrate — stamina wirkt hier also doppelt. will/health/determination
        // unveraendert, nur stamina sinkt zugunsten von power/awareness.
        STEHEN:     {stamina:12,will:32,health:34,determination:10,power:6,awareness:6},
        WUCHT:      {power:42,determination:28,health:30},
        // ROBUST: ein dritter Rebalance-Versuch (stamina 28 -> 14, +power/+awareness) MASS
        // SCHLECHTER (27 -> 32,4 Pp, power sogar 4,0 -> 1,9 %) statt besser -- innerhalb der
        // Messtoleranz von n=24 nicht von Rauschen zu unterscheiden (Pp schwankte bei jedem
        // der drei Schritte um mehrere Punkte), aber kein reproduzierter Gewinn. ROBUST bleibt
        // deshalb bei den WERTEN AUS DER 16.09.-KALIBRIERUNG (s. Kommentar am Rezept-Objekt
        // oben) UNVERAENDERT -- der wirksame Hebel dieser Runde waren ENDTEMPO (s. dort) und
        // STEHEN (s. dort), nicht ROBUST.
        ROBUST:     {health:32,stamina:28,will:24,determination:16},
        // ACHTER SUB-SKILL (Gegencheck 2.4/3.3): der Kopf unter Druck, gestuetzt durch die
        // Angstforschung am Klettern (Pijpers/Oudejans/Bakker 2005, s. Gegencheck 1.3).
        // Kein neues Attribut — determination/will/awareness gehoerten der Matrix schon,
        // sie bekommen hier nur ihren dritten bzw. zweiten Wand-Kanal.
        GLEICHGEWICHT: {determination:40,will:30,awareness:30}
      },
      lang:{ANTRITT:"Zug",ENDTEMPO:"Ausdauertempo",TECHNIK:"Griff",WENDIGKEIT:"Umsetzen",
            STEHEN:"Kraftausdauer",WUCHT:"Kraftzug",ROBUST:"Zähigkeit",GLEICHGEWICHT:"Kopf"},
      // RAST-SCHWELLEN JE PLAN (Gegencheck 3.11, viertes Feld neben tempo/sucht/ab): ein
      // Anteil der Reserve, UNTER dem an einer Henkel-Exe zusaetzlich gerastet wird, statt
      // fester Booleans je Zone — "sparsam" rastet fast immer, "angriff" fast nie.
      plaene:{
        sparsam: {label:"Sparsam",   tempo:0.86, sucht:0, ab:0.72, rastUnter:0.80,
                  text:"Klettert unter der Schwelle und hebt sich alles für die Steilstufe auf."},
        stetig:  {label:"Stetig",    tempo:0.94, sucht:0, ab:0.66, rastUnter:0.55,
                  text:"Gleichmäßiger Zug. Kommt an, ohne zu glänzen."},
        angriff: {label:"Durchziehen",tempo:1.00, sucht:0, ab:0.55, rastUnter:0.30,
                  text:"Zieht von unten durch. Oben wird es eng — wenn die Reserve reicht."}
      },
      planJeSlot:{routereader:"stetig", gripspecialist:"stetig", paceclimber:"sparsam",
                  endurancewall:"sparsam", dynamicmove:"angriff", summitpush:"angriff"}
    }
,

    staffel:{
      // MATRIX: speed 24, stamina 16, spirit 16, awareness 12, charisma 10, dexterity 8,
      // will 8, determination 4, health 2.
      //
      // Eine Staffel ist die einzige Bahn, auf der nicht alle gleichzeitig laufen. Sechs
      // Laeufer, sechs Abschnitte, fuenf Wechsel — und immer nur EINER je Mannschaft ist
      // unterwegs. Das ist keine Kosmetik: es ist der Grund, warum Spirit mit 16 und
      // Charisma mit 10 in einer Laufdisziplin ueberhaupt vorkommen. Ein Stab wird
      // uebergeben, und das gelingt oder nicht.
      //
      // TECHNIK heisst hier WECHSEL und speist sich aus Awareness, Dexterity und
      // Charisma — geprueft wird mit dem Schnitt aus abgebendem und annehmendem Laeufer.
      // Wer sie verpatzt, verliert Zeit fuer die ganze Mannschaft; deshalb zaehlt hier
      // nicht die eigene Zeit, sondern die des Teams.
      //
      // Windschatten bleibt an — der Verfolger kann sich anhaengen. Getackelt wird nicht:
      // in einer Staffel raeumt niemand den Gegner von der Bahn.
      label:"Staffel", jeSeite:6, staffel:true, bahnenFest:2,
      hindernisse:[], hindernisWort:"Wechsel", boden:"#8a4a32",
      // WINDSCHATTEN AUS (vorher an). Zwei Gruende, der zweite gemessen.
      //
      // ERSTENS ist er hier unrealistisch: eine Staffel laeuft in ZUGETEILTEN Bahnen,
      // jede Mannschaft auf ihrer eigenen. Zwischen zwei Laeufern auf getrennten Bahnen
      // gibt es keinen Sog — das ist der Unterschied zu einem Massenstart.
      //
      // ZWEITENS war er ein Rauschsender. Solange `vordermann` auch WARTENDE Laeufer als
      // Sogquelle zaehlte (Fable-Fund, jetzt behoben), hingen die Beine zwei bis fuenf 35
      // bis 40 % ihrer Zeit hinter einem Stehenden — ein Vorteil, der an der
      // Abschnittsnummer hing und nicht am Koennen. Ohne diesen Fehler blieb nur noch der
      // Sog hinter dem GEGNER, und der faellt nur der zurueckliegenden Mannschaft zu.
      // Nachgemessen fiel die Validitaet dadurch von 0,762 auf 0,601: ein
      // situationsabhaengiger Vorteil, den das Koennen nicht steuert, ist genau das, was
      // eine Rangtreue frisst.
      schatten:false, tackle:false, grundTempo:92, tempoSpanne:0.90,
      // WERTUNG NACH ETAPPE (Prototyp 06.09.): Rennen = wer zuerst im Ziel ist (1 : 0),
      // Punkte je Laeufer = Rang der Etappenleistung (s. bahnLeistung/bahnTeamstand).
      // Nur Anzeige, keine Zeile der Rennmechanik haengt daran.
      wertung:"etappe",
      wechselBasis:0.24, wechselSpanne:0.0060, wechselStrafe:1.55,
      kraftBasis:60, kraftSpanne:2.4, wendigErholt:0.0040,
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      // STAFFEL, EHRLICHE EINSCHRAENKUNG: gemessen endet hier KEIN Laeufer unter 77 % Puste
      // (Median 88,3 %), also greift die Erholung praktisch nie und die Leiste steht weiter
      // nahe voll. Das ist Absicht in dieser Runde — die Staffel hat mit rho 0,915 die beste
      // Rangtreue des ganzen Feldes, und ihren Puste-Haushalt wirklich beissen zu lassen ist
      // eine eigene Kalibrierrunde mit eigener Messung (Konzeptdokument, offene Frage 8).
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.12,
      // GANZE RUNDE, PUSTE WIRKT (17.11., Chris woertlich: "jeder laeuft eine ganze runde! Und dort
      // ist puste anscheinend irrelevant weil alle ihre runde ohne probleme schaffen was unrealistisch
      // ist weil sie ja alle sprinten!"). Gemessen vorher (scripts/miss-bahn-puste.mjs 24 staffel):
      // Rest im Ziel 87,2 %, 0,0 % Einbrueche -- der Haushalt band nie. Jetzt ist jedes Bein eine
      // Runde (Anzeige: OVAL_BEINE_JE_RUNDE=1), und die Puste ist auf eine 400-m-Runde geeicht:
      //   - `zehrFaktor`: Volllast leert den Vorrat eines mittleren Laeufers kurz vor der Linie.
      //   - `fadeAb`/`fadeMin`: unter `fadeAb` Rest wird er STETIG langsamer (Laktat, das "Sterben"
      //     auf den letzten 100 m), bis `fadeMin` bei leerem Tank; `leerTempoBasis` ist der Rest-
      //     Abschlag im Zustand "eingebrochen" (statt der Bahn-Vorgabe 0,74, die fuer einen Einbruch
      //     mitten in einem Spurtfeld gedacht ist).
      //   - `planNachPuste`: die Renneinteilung (Plan) waehlt der Laeufer nach seinem EIGENEN Vorrat
      //     statt nach dem Slot (K2 hatte den Slot-Bias entfernt, s. `plaene`): reicht die Puste fuer
      //     Volllast, geht er an; sonst haelt er sich bis zum Angriffspunkt zurueck. Die Rennplan-
      //     Ansage kann das waehrend des Rennens umwerfen -- das ist die Pacing-Entscheidung.
      // Kalibrierung und Messung: docs/design/vier-teams-staffel-battlefield-17-11.md, Abschnitt 2.
      //   - `kraftBasis`/`kraftSpanne` (oben, 230/2,4 -> 60/2,4): der Vorrat haengt jetzt zu einem
      //     viel groesseren Teil am Stehvermoegen (STEHEN/ROBUST) statt an einem Sockel, den jeder hat.
      //   - `zehrKoeff`/`zehrExponent` (Bahn-Vorgabe 1,9 / quadratisch -> 4 / hoch 5): die Kosten
      //     steigen nahe Hoechsttempo steil (anaerob) -- 5 % weniger Tempo spart rund 15 % Puste je
      //     Meter. Erst damit ist Einteilen ueberhaupt eine Entscheidung (gemessen: bei quadratischen
      //     Kosten war "Halten" fuer KEINEN Laeufer besser als Volllast).
      //   - `beineEich` (Review S1, 17.11.): die Beinzahl, auf die das alles geeicht ist (Duell, 6).
      //     Verbrauch und Erholung laufen mit nb/beineEich, damit ein Bein bei k = 4 (Liga, Pod)
      //     oder k = 2 nicht 1,5- bzw. dreimal so viel Puste kostet (s. staffelRundeMass).
      rundePuste:{zehrFaktor:2.0, fadeAb:0.35, fadeMin:0.72, planNachPuste:true, planSchwelle:0.72, kraftMix:0.45,
        doppelMuedBoden:0.45, beineEich:6},
      leerTempoBasis:0.86, zehrKoeff:4, zehrExponent:5,
      // TEMPO-KANAL NACHGEZOGEN (Sechzehnter Nachtrag, Staffel-Sentinel-Runde, nach O2
      // "Marke und Zug"). O2 selbst war nicht die Ursache: der Sentinel vigilante-armageddon
      // blieb bei JEDER Marke/Zug-Variante unter 0,80 (beste 0,797), weil ANTRITT/ENDTEMPO —
      // ueber `grund*tempoSpanne` praktisch die GANZE Renndauer, s. tempoVon() — allein ueber
      // SPEED und STAMINA liefen (ANTRITT ohne Awareness/Dexterity, ENDTEMPO ohne Spirit) und
      // damit zu 90 % traegen (gemessen: `einflussVon`, zwei Saatstroeme, Speed +11,2/+11,3 Pp
      // ueber Matrix, Stamina +6,8/+7,1, macht zusammen >18 Pp von 36-37 Pp Gesamtabweichung).
      // In einer Paarung mit vielen Laeufern in enger Eignungsspanne (vigilante-armageddon,
      // acht von zwoelf zwischen Eig 39 und 46) entschied dadurch die REZEPTFORM statt die
      // Eignung, s. docs/design/stand-aller-disziplinen.md Sechzehnter Nachtrag.
      //
      // TECHNIK und WUCHT bleiben UNVERAENDERT — sie speisen `koennen`/`traeger` im Wechsel-
      // und Zug-Code (stepSpurt), dessen Break-even-Kalibrierung (ZUG_FADE 0,000068 auf
      // traeger 62,9) an genau dieser Zusammensetzung haengt; diese Runde ruehrt den Wechsel-/
      // Zug-Mechanismus nicht an (er war nachweislich nicht die Ursache, s.o.).
      //
      // ANTRITT verliert STAMINA (das Beinende traegt STEHEN ohnehin schon separat ueber die
      // Ermuedung) und gewinnt DEXTERITY/AWARENESS ("explosiv UND wach aus dem Startblock" —
      // dieselbe Zwei-Weg-Logik wie reale Sprintstarts: Reaktion so wichtig wie reine Kraft).
      // ENDTEMPO verliert einen Teil von SPEED/STAMINA an SPIRIT ("Zug haelt die Haltung auch
      // im letzten Drittel"). Matrix bleibt gesperrt (official-discipline-weights.ts) — nur
      // das Rezept wird nachgezogen, s. CLAUDE.md "Die Eignungsmatrix ist gesperrt".
      // TASK #150, SAEULE "SPEED/HEALTH" (16.11.): Health sass bislang NUR in ROBUST --
      // und ROBUST ist im DUELL ein totkanal, genau wie im PODREZEPT schon diagnostiziert
      // (s. Kommentar "WARUM DAS REZEPT UND NICHT DIE MATRIX" am podRezept unten): es
      // speist nur KRAFT_VON (0,3 Gewicht, und die Reserve bodet laut obigem Puste-
      // Kommentar ohnehin nie unter 77 %) und `verlaesslich` im WECHSEL-Patzer-Wurf, wo es
      // mit WECHSEL_ROBUST_K=0,0012 gegen WECHSEL_PATZER_K=0,0020 (TECHNIK) antritt --
      // bei den ueblichen Sub-Skill-Werten (40-100 nach der "Menge aus Eignung"-Skalierung)
      // liegt der Rohausdruck schon ohne ROBUST unter dem Patzerboden WECHSEL_PATZER_MIN
      // (s. Kommentar dort: "bei den ueblichen Werten ... wird der Ausdruck NEGATIV und
      // faellt auf den Boden"), also kann KEINE ROBUST-Zusammensetzung dort je ankommen.
      // NACHGEMESSEN (messe-arena-einfluss.mjs staffel 144, zwei Saatstroeme, VOR dieser
      // Aenderung): Health 0,0 % / 0,0 % gegen Matrix 2 -- ein echter Totkanal, nicht nur
      // ein kleines Gewicht.
      //
      // FIX, EIN SUB-SKILL-TAUSCH, KEINE NEUE MATRIX-ZELLE: Health wandert aus ROBUST in
      // STEHEN. STEHEN ist nachweislich lebendig -- es geht zu 0,7 in KRAFT_VON UND
      // DIREKT (nicht ueber die Reserve) in die Ermuedung `mued` in tempoVon()
      // (`(100-u.STEHEN)*muedGrad*(anteil-0.45)*100`), die ab 45 % Renndistanz JEDEN Tick
      // jedes Laeufers Tempo skaliert -- anders als ROBUST laeuft dieser Kanal nie gegen
      // einen Boden. Die drei verbliebenen Zellen in STEHEN weichen proportional (x0,85),
      // ROBUST verteilt Healths 24 Punkte proportional auf die drei uebrigen (stamina/
      // will/spirit). Speed bleibt unberuehrt (ANTRITT/ENDTEMPO/WENDIGKEIT/WUCHT,
      // gemessen bereits UEBER der Matrix: 28,3-29,0 % gegen 24).
      rezept:{
        ANTRITT:    {speed:28,spirit:34,dexterity:20,awareness:18},
        ENDTEMPO:   {speed:26,stamina:32,will:28,spirit:14},
        TECHNIK:    {awareness:38,dexterity:32,charisma:30},
        WENDIGKEIT: {dexterity:46,awareness:40,speed:14},
        STEHEN:     {stamina:42,will:31,determination:21,health:6},
        WUCHT:      {spirit:45,charisma:33,speed:22},
        ROBUST:     {stamina:40,will:34,spirit:26}
      },
      // POD-REZEPT (Vier-Team-Rennen, 02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 5.1;
      // Chris 01.11.: "die stats die vorgegeben sind sind verdammt wichtig, kannst du die
      // benoetigten sachen nicht anpassen dass es mehr unsere attribute anspricht?"). Gilt NUR,
      // wenn spieleBahnPod()/bahnPodSonde()/bahnPodEinfluss() laufen (s. spurtWerte); das Duell
      // liest weiter `rezept` oben, unveraendert (Staffel-Duell 0,937 bleibt bit-identisch).
      //
      // WARUM DAS REZEPT UND NICHT DIE MATRIX: mit "Menge aus der Eignung" (f = eig / Mittel der
      // sieben, s. bauSpurt) reicht die Matrix jedes Attribut ueber `eig` durch. Abweichen kann
      // ein Attribut nur, weil es in einem Sub-Skill sitzt, der MEHR oder WENIGER traegt als der
      // Schnitt der sieben: Anteil(a) ~ Matrix(a) + Summe_k (p_k - 1/7) x Rezept(k,a), p_k der
      // Wirkungsanteil des Sub-Skills. Aus den Pp-Messungen geschaetzt (Duell und Pod, je zwei
      // Stroeme): ANTRITT traegt weit ueber dem Schnitt, WUCHT und ROBUST fast nichts. Daraus
      // folgten genau die drei Ausreisser: Charisma (Matrix 10, gemessen 4) sass zu einem Drittel
      // in WUCHT, Health (2 -> 0) nur in ROBUST, Speed (24 -> 29) zu 28 % im starken ANTRITT.
      //
      // DIE DREI EINGRIFFE, jeder an genau einem Sub-Skill:
      //   WUCHT  "Zug an der Spitze" = Spirit + Speed (Charisma raus). Wer vorne zieht, braucht
      //          Beine und Haltung; das Charisma steht im Wechsel (TECHNIK) und im Antritt.
      //   ROBUST "Verlaesslichkeit" = Stamina, Dexterity, Awareness, Spirit (Health/Will raus):
      //          sauber laufen und den Stab sicher halten. Health und Will kommen damit voll aus
      //          der Matrix (ueber `eig`) statt gedaempft aus einem Sub-Skill, der kaum traegt.
      //   ANTRITT bekommt Charisma 12 (aus Speed/Spirit/Dexterity/Awareness): der fliegende Start
      //          in der Wechselzone geht auf ZURUF los — Geber und Nehmer muessen sich verstehen.
      //
      // GEMESSEN (02.11., n = 48, Strom 0 / 10 000 000): Pp 22,8 / 24,9 -> 9,3 / 10,1, rho je
      // Rennen (k = 6, 210 Gruppen) 0,878 / 0,881 -> 0,910 / 0,911, Gruppen unter 0,80 15/12 -> 0.
      // Volle Tabellen und die Kontrollen bei k = 2..5 und n = 96: Dokument Abschnitt 5.
      //
      // NACHGEZOGEN 17.11. (Review S1 zu PR #1561): die Pp-Sonde des Pods lief bis dahin IMMER mit k = 6
      // (art.jeSeite), auch wenn die Rangtreue mit --je-seite=4 gemessen wurde -- bei k < 6 war der Pod
      // nie abgenommen. Nachgemessen (bahnPodEinfluss mit `jeSeite`, n = 48, Strom 0): main k=4 34,0,
      // vor diesem Nachzug k=2/4/6 56,2/37,7/19,7 -- Stamina/Will/Determination weit ueber, Dexterity/
      // Awareness weit unter der Matrix, und das umso mehr, je laenger das Bein (weniger Wechsel, mehr
      // Abschnittstempo und Stehvermoegen). Budget-Methode, nur im Pod (das Duell liest `rezept`):
      //   ENDTEMPO "Abschnittstempo" = Speed, Spirit + Dexterity/Awareness (saubere Kurve, Linie halten)
      //            statt Stamina 32 / Will 28;
      //   STEHEN   "Stehvermoegen"  = Stamina, Will, Determination, Health + Awareness/Dexterity
      //            (Renneinteilung lesen, Schritt halten, wenn es weh tut).
      // GEMESSEN (n = 48, Strom 0 / 10 000 000): Pp k=2 17,0 · k=3 11,5 · k=4 8,0 · k=5 6,8/6,0 ·
      // k=6 5,7/7,5 (vorher 19,7/21,1). Tabelle und rho: docs/design/vier-teams-staffel-battlefield-17-11.md 2.7.
      podRezept:{
        ANTRITT:    {speed:26,spirit:32,dexterity:14,awareness:16,charisma:12},
        ENDTEMPO:   {speed:28,stamina:10,will:6,spirit:16,dexterity:20,awareness:20},
        STEHEN:     {stamina:22,will:10,determination:4,health:6,awareness:30,dexterity:28},
        WUCHT:      {spirit:45,speed:55},
        ROBUST:     {stamina:30,dexterity:26,awareness:24,spirit:20}
      },
      lang:{ANTRITT:"Antritt",ENDTEMPO:"Abschnittstempo",TECHNIK:"Wechsel",
            WENDIGKEIT:"Bahnarbeit",STEHEN:"Stehvermögen",WUCHT:"Zug an der Spitze",
            ROBUST:"Verlässlichkeit"},
      // K2 (staffel-modellierung-recherche-05-09.md, Teil 3.2): die Plaene bestraften
      // Beine 1/2/4/5 mit 4,6-6,1% weniger Tempo, ohne dass es je etwas zu sparen gab
      // (Restreserve am Beinende median 88%, s. Bericht Teil 1.2) — ein reiner Bein-Bias
      // durch `planJeSlot`. Alle drei Plaene laufen jetzt mit vollem Tempo; `sucht`/`ab`
      // bleiben unveraendert (Windschatten/Rempler-Verhalten, hier ohnehin ohne Tackle).
      // Gemessen zusammen mit K1: Spannweite 0,212 -> 0,140, Validitaet 0,888 -> 0,944.
      // GANZE RUNDE (17.11.): die Plaene sind wieder echte Renneinteilungen -- mit bindender Puste
      // (s. `rundePuste`) ist "volles Tempo" keine Gratisentscheidung mehr. Halten = 95 % bis 55 %
      // der Runde, dann alles; Angehen = Volllast von der Linie weg (ab 0); Schlussmann = 96 % bis
      // zur Haelfte. Welcher Laeufer welchen Plan bekommt, entscheidet seit 17.11. seine Puste
      // (`planNachPuste`), nicht mehr der Slot -- so kehrt der Slot-Bias aus K2 nicht zurueck.
      plaene:{
        halten:  {label:"Halten",     tempo:0.95, sucht:0.75, ab:0.55,
                  text:"Teilt sich die Runde ein und zieht auf der Zielgeraden an. Kommt nicht leer an."},
        angehen: {label:"Angehen",    tempo:1.00, sucht:0.20, ab:0.00,
                  text:"Geht seine Runde von vorn an und legt vor — hält er das durch?"},
        schluss: {label:"Schlussmann",tempo:0.96, sucht:0.85, ab:0.50,
                  text:"Läuft kontrolliert an und wirft ab der Gegengeraden alles hinein."}
      },
      planJeSlot:{startrunner:"angehen", tempolink:"halten", batontech:"halten",
                  curverunner:"angehen", chaserunner:"schluss", anchor:"schluss"}
    },

    "takeshis-castle":{
      // MATRIX: will 22, determination 18, charisma 14, intelligence 11, awareness 8,
      // torment 7, stamina 6, dexterity 6, health 4, speed 4.
      //
      // Zehn Attribute mit Gewicht, und der hoechste ist WILLE. Das ist keine Laufbahn,
      // das ist ein Spiessrutenlauf: vierzehn Fallen, jede kann einen umwerfen, und wer
      // aufsteht und weitermacht, kommt an. Speed steht mit 4 fast ganz unten — schnell
      // sein hilft hier kaum, DURCHKOMMEN ist alles.
      //
      // Deshalb drei Dinge anders als auf jeder anderen Bahn:
      //
      //   1. AUSSCHEIDEN. Wer dreimal faellt, ist raus. Das ist der Grund, warum Wille
      //      und Entschlossenheit hier oben stehen und nicht das Tempo — ein Rennen, das
      //      man verlieren kann, ohne langsam zu sein.
      //   2. Das PUBLIKUM. Charisma mit 14 ist fuer eine Hindernisbahn ungewoehnlich
      //      hoch, und es gibt nur einen Ort, an den es gehoert: die Menge traegt den,
      //      den sie mag. Wer Publikum hat, steht schneller wieder auf — Charisma sitzt
      //      deshalb in WENDIGKEIT, und Wendigkeit verkuerzt hier die Erholung.
      //   3. Die Fallen sind SCHWER (bei Technik 70 kommen 56 % sauber durch) und teuer.
      //      Eine Falle, die fast immer gelingt, waere Dekoration.
      label:"Takeshi's Castle", jeSeite:6,
      hindernisse:[0.07,0.14,0.21,0.28,0.35,0.42,0.49,0.56,0.63,0.70,0.77,0.84,0.91,0.96],
      hindernisWort:"Falle", boden:"#4a5f3a", schatten:false,
      // CHAOS AM HINDERNIS UND OUTSMART (Chris 06.09.: "takeshis castle soll halt so
      // chaotisch sein wo die leute sich tackeln rammen dann hindernisse kommen, jeder
      // versucht 'zu ueberleben'" + "faende es halt cool wenn man gegner dort auch
      // outsmarten kann ... weil takeshi ja als blaue diszi sicher auch int awareness
      // etc braucht"). Rezept aus docs/design/takeshi-chaos-tackle-plan-06-09.md,
      // Abschnitt 8.1 (Variante P10), kaderfest gemessen.
      //
      //   tackleFenster  Rempler nur in den letzten 5 % vor einer Falle — das Gedraenge
      //                  am Engpass, nicht Rempelei auf freier Strecke (Sendung, s. 2.)
      //   tackleAb 30    statt Spurts 50: WUCHT heisst hier "Durchbrettern" (Charisma 38,
      //                  Entschlossenheit 32, Torment 30) und liegt nach mengeAusEignung
      //                  im Median bei 43 — mit 50 duerften sieben von zehn nie rempeln.
      //   tackleRate 2.0 weil das Fenster die Gelegenheit auf ~0,45 s je Falle begrenzt.
      //                  Ergibt gemessen 13,3 Rempler und 5,4 Treffer je Rennen.
      //   tackleAusweichen  das Opfer sieht den Rempler kommen (TECHNIK gegen WUCHT).
      //   gedraenge      ab zwei Mann im Umkreis +-2,5 % der Strecke kostet jeder weitere
      //                  bis zu 0,12 s Stopp; `lesen` laesst dabei das Bessere aus WUCHT
      //                  und TECHNIK zaehlen (der Kluge findet die Luecke).
      //
      // Kaderfest (miss-alle-disziplinen.mjs 24, fuenf Paarungen): der Plan misst 0,860
      // (Saat 1337) und 0,872 (Saat 4242) gegen Basis 0,866 / 0,826, Star auf Rang 1 in
      // 84 % der Rennen gegen 73 %. Die Chaos-Kanaele belohnen WUCHT und ROBUST, und
      // beide korrelieren mit der Eignung zu 0,85 bzw. 0,88 — Rempler sind hier kein
      // Rauschen, sondern ein weiterer Kanal derselben Groesse.
      //
      // BEWUSST NICHT GESETZT, weil gemessen schaedlich (Abschnitt 3.3):
      //   tackleNerven  Rempler kosten Nerven und koennen ausscheiden lassen — Saison
      //                 0,937 -> 0,902. Ein Ausscheiden durch fremde Hand misst nicht die
      //                 eigene Eignung. Deshalb ist der Zweig auch nicht im Motor.
      //   lesenBonus    TECHNIK spart Stopp an JEDER Falle — 0,847 / 0,831. TECHNIK
      //                 korreliert nur 0,60 mit der Eignung; wer ihn auf vierzehn Fallen
      //                 legt, gewichtet ihn ueber die Matrix (Int 11 + Aw 8) hinaus.
      //   tackleAlleSeiten/tackleSpur  "jeder gegen jeden" (Chris 06.09.: nur gegen die
      //                 gegnerische Seite), kurse[].chaos  Intensitaet je Kurs (erst nach
      //                 der ersten Sichtung) — beide Felder liest der Motor, wenn sie da
      //                 sind; hier stehen sie absichtlich nicht.
      tackle:true, tackleAb:30, tackleRate:2.0, tackleKosten:0, tackleFenster:0.05,
      tackleAusweichen:{duell:0.35},
      gedraenge:{radius:0.025, frei:1, preis:0.12, lesen:true, melden:2},
      hindernisTypen:["TECHNIK","WENDIGKEIT","WUCHT","STEHEN","TECHNIK","ROBUST","WUCHT"], huerdePreis:0.80,
      // ZEHN FALLEN-BILDER AUF VIERZEHN STATIONEN (Teil B.3 des Plans): ein Bild je
      // Sub-Skill UND Durchgang (i<7 / i>=7), kein neuer Download — beide Schnitte aus
      // den zwei Paketen, die schon in public/sprites/arena/ liegen (s. quellen.json).
      // `takeshi:true` schaltet Burg-Kulisse und Fallen-Bilder in bodenSpurt/
      // zeichneFalleTakeshi frei; `fallenStufe` ist die Schwierigkeit je Sub-Skill fuer
      // die Burgpunkte (1-3 Sterne, s. burgpunkte() und MOTOREN["takeshis-castle"].wert).
      takeshi:true,
      // DIE ROUTE DURCH MIDORIYAMA (Chris 06.09.: "eine fortlaufende route ... bis zum
      // schloss"; docs/design/takeshi-schlammroute-plan-06-09.md). Zwoelf Wegpunkte in
      // Bruchteilen von W/H, also aufloesungsunabhaengig; dazwischen eine Catmull-Rom-
      // Kurve (s. routeTabelle/routeXY). Start unten links, Anstieg zur Mitte, Abstieg
      // ueber den See nach unten rechts, dann der Hang hinauf zur Burg oben rechts.
      // Entwurfsregeln: Leserichtung von unten links nach oben rechts, mindestens zwei
      // Richtungswechsel in y (nie drei Stationen auf einer Linie), kein Abschnitt kreuzt
      // einen anderen (bei Zoom 3,4x waere ein Kreuzungspunkt ein zweiter Pulk im Bild),
      // und die letzten 15 % laufen AUF die Burg zu — der letzte Wegpunkt IST das Tor.
      // Die Bogenlaenge ist 1390 px auf einer 1240x470-Leinwand, also 1,12 x W (Review
      // 06.09. nachgerechnet — hier stand "etwa 1,9 x W" und "fast doppelt so lang wie die
      // alte Bahn"; die alte Bahn misst camStrecke() = W-170 = 1070 px, die Route ist also
      // 1,30 x so lang, nicht 1,9 x). Sie ist damit laenger als die gerade Bahn, aber nicht
      // annaehernd doppelt — und weil `u.pos` weiter 0..1 laeuft, aendert die Laenge NUR
      // die Pixel je Streckenanteil, nie die Rennzeit oder eine gemessene Zahl.
      // ABWEICHUNG VOM ENTWURF, und zwar groesser als der Text daneben lange sagte
      // (Review 06.09.): nicht nur der LETZTE Wegpunkt ist verschoben, sondern die ganze
      // zweite Haelfte. Die Punkte 5-12 liegen um +0,02 H tiefer als in
      // takeshi-schlammroute-plan-06-09.md, die letzten drei zusaetzlich weiter rechts
      // und tiefer (0,86/0,56 -> 0,87/0,60 · 0,82/0,42 -> 0,84/0,47 · 0,77/0,31 ->
      // 0,79/0,36). Acht der zwoelf Wegpunkte weichen ab, nicht einer.
      // Der Grund ist derselbe fuer alle: das Torhaus ist 150 px hoch und steht MIT DEM
      // FUSS auf dem Routenende. Bei 0,31 H auf einer 470 px hohen Leinwand liegt seine
      // Oberkante bei Welt-y 5,7 — die Kamera ist auf [0,W]x[0,H] geklemmt und kann nicht
      // hoeher blicken, im Prototyp lief die Burgmauer deshalb am oberen Bildrand entlang,
      // ohne sichtbares Tor. Bei 0,36 H sind es 29 px Luft; die sieben Punkte davor sind
      // mitgezogen, damit der Anstieg zur Burg seine Form behaelt statt zu knicken.
      route:[[0.04,0.80],[0.13,0.86],[0.25,0.72],[0.32,0.50],[0.43,0.36],[0.55,0.44],
             [0.61,0.66],[0.71,0.82],[0.80,0.76],[0.87,0.60],[0.84,0.47],[0.79,0.36]],
      routeBreite:56,
      // FUENF GELAENDE-ZONEN wie auf dem Studiogelaende der Sendung (Chris 06.09.: "das
      // soll nicht alles Schlamm sein"). `boden` ist der Untergrund DER ROUTE in diesem
      // Abschnitt, `um` die Umgebung, die als Huelle um die Routenpunkte gelegt wird;
      // `bis` sind Bogenlaengen-Bruchteile, dieselbe Groesse wie `hindernisse[]`.
      //   Sammelplatz mit Tor (Wiese, Trampelpfad — General Tanis Aufmarsch)
      //   Holzbauten auf Kies (Knock Knock, Devil's House, Border Wall — Palisaden)
      //   der See mit Steg und Schlammufern (Dragon God's Pond, Gibraltar Strait)
      //   der Hang (Erdpfad, Felsen, trockenes Gras — Avalanche, Zweites Fort)
      //   Burghof (Kopfsteinpflaster — der Show-Down mit den Karts)
      // Schlamm gibt es damit an drei Stellen — Seeufer, Ein-/Ausstieg des Stegs und in
      // der Grube der Falle `schlamm` —, also dort, wo er in Midoriyama war.
      zonen:[{bis:0.12,boden:"pfad",    um:"wiese"},
             {bis:0.36,boden:"kies",    um:"waelle"},
             {bis:0.60,boden:"planken", um:"see"},
             {bis:0.86,boden:"pfad",    um:"huegel"},
             {bis:1.00,boden:"pflaster",um:"hof"}],
      tuempel:[[0.08,0.36,46,18],[0.30,0.14,52,18]],
      fallenBild:{TECHNIK:["labyrinth","eis"],WENDIGKEIT:["steine","walzen"],WUCHT:["tuer","seilwand"],STEHEN:["brueckenball","schlamm"],ROBUST:["raeder","spitzen"]},
      fallenStufe:{TECHNIK:2,WENDIGKEIT:1,WUCHT:3,STEHEN:2,ROBUST:3},
      // TK-1: FALLEN-NAMENSSCHILD (broadcast-optik-bahn-27-09.md Abschnitt 5.3, Tabelle).
      // Eigene, an die Show angelehnte deutsche Namen je Bild -- keine woertlich
      // uebernommenen Markennamen (Chris' Voreinstellung, Abschnitt 9, Frage 2). Reine
      // Datenzeile fuer den Wegpfahl/das Lower-Third, keine Wirkung auf burgpunkte()/wert().
      fallenName:{labyrinth:"Wabenlabyrinth",eis:"Rutschhang",steine:"Springende Steine",
        walzen:"Walzenlauf",tuer:"Klopf-Klopf-Türen",seilwand:"Seilwand",
        brueckenball:"Brückenball",schlamm:"Schlammgrube",raeder:"Riesenräder",spitzen:"Stachelgasse"},
      // WER DIESE FALLE MEISTERT — Chris 13.09. (docs/design/takeshi-hindernis-vs-
      // strecke-recherche-13-09.md):
      //
      //   "bei takeshi sollen nicht ALLE spieler immer gefuehlt an allen fallen hin fallen
      //    sondern man soll nen unterschied sehen ob jemand eine meistert und dadurch
      //    aufholt oder eben hinfaellt ... das kann auch n 80er sein der stark bei
      //    hindernissen ist und dazwischen nur avg."
      //
      // Der Befund (Abschnitt 1 der Recherche, 120 Rennen kaderfest): der Typ der Falle
      // entschied bis hier NUR ueber die Stoppdauer. Ob einer sauber durchkam, durchbrach
      // oder stuerzte, wuerfelte an ALLEN vierzehn Fallen dieselbe TECHNIK — gemessen war
      // die Sauber-Quote desselben Laeufers an seinem STAERKSTEN und seinem SCHWAECHSTEN
      // Fallentyp 1,3 Prozentpunkte auseinander. Es gab die Geschichte "er meistert DIESE
      // Falle" mechanisch also gar nicht, nur "der Techniker kommt ueberall etwas oefter
      // durch". Mit `fallenKoennen:0.75` sind es 13,8 Prozentpunkte.
      //
      // 0,75 und nicht 1,0: ein Viertel "Falle lesen" bleibt an JEDER Falle stehen — das
      // ist die blaue, mentale Seite der Disziplin (Intelligence 36 + Awareness 30 sitzen
      // in TECHNIK, s. takeshi-chaos-tackle-plan-06-09.md Abschnitt 3.2), und sie soll
      // nicht auf die vier TECHNIK-Stationen zusammenschnurren. Gemessen liegen 0,75 und
      // 1,0 bei rho gleichauf (0,883); 0,75 laesst den Star in der Abnahme-Saat seltener
      // gewinnen (75,8 % gegen 80,0 %). Die Star-Spalte haelt der Replikation ueber drei
      // Saatensaetze allerdings NICHT stand (Recherche 4.5) — die Entscheidung fuer 0,75
      // steht deshalb auf dem Konzept, nicht auf dieser Zahl.
      //
      // Warum das rho HEBT statt kostet (0,861 -> 0,883): der Wurf haengt nicht mehr an
      // TECHNIK allein, dem Sub-Skill, der mit der Eignung am schwaechsten laeuft
      // (r=0,60), sondern an der Kursmischung aus fuenf Sub-Skills (r=0,60 bis 0,88).
      // Deren Mittel IST nach `mengeAusEignung` die Eignung — der Kanal wird breiter,
      // nicht lauter. Das ist derselbe Grund, aus dem `lesenBonus` damals rausflog.
      fallenKoennen:0.75,
      // Der Durchbruch-Wurf bleibt reine WUCHT: mit Gewalt durchkommen ist Gewalt, egal
      // welche Falle davorsteht. `fallenDurchbruch` liest der Motor, wenn es da ist —
      // gemessen 0,874 gegen 0,883, also kein Gewinn, deshalb nicht gesetzt. Ebenso
      // `stufePreis` (Stoppzeit nach Schwierigkeit: 0,869 allein, 0,878 zusammen mit
      // fallenKoennen) und `fallenStolper` (Sturzdauer nach Typ: 0,869) — alle drei
      // unter den 0,883 von `fallenKoennen` allein.
      //
      // BAHN PAKET 2 (Task #28, 01.10.): `fallenDurchbruch` wurde fuer Pp bei vier
      // Werten (0,4 / 0,55 / 0,75, je zwei unabhaengige Saatstroeme n=48) GEMESSEN UND
      // WIEDER VERWORFEN — die Abweichung bewegt sich dabei nicht monoton und nicht
      // stromstabil (0,4: 31,5/23,5 — 0,55: 32,7/26,3 — 0,75: 24,4/36,3, gegen 32,0/31,8
      // ungesetzt). Kein getesteter Wert bringt BEIDE Stroeme unter die 25-Schranke.
      // Diagnose und volle Messreihe: docs/design/bahn-takeshi-pp-paket2-kalibrierung-01-10.md.
      //
      // Ab wann eine Falle eine Ticker-Zeile bekommt: der Sub-Skill dieser Falle muss
      // `fallenMelden` Punkte ueber (Glanz) oder unter (Patzer) dem Mittel seiner fuenf
      // Fallen-Sub-Skills liegen UND sein hoechster bzw. niedrigster sein. Reine Anzeige.
      fallenMelden:10,
      // WIE EINE FALLE FORDERT — Kategorisierung fuer die "Puste" (Chris 13.09., zur
      // Ausdauer-Runde: "ja das kann es beeinflussen je nach hindernis aber MUSS nicht
      // zwangsweise haengt von art und schwierigkeit ab -> du muesstest also realistisch
      // schwierigkeiten und arten von hindernissen vergeben und diese kategorisieren").
      // Die SCHWIERIGKEIT steht schon in `fallenStufe` (1-3); das hier ist die zweite
      // Achse, die ART. `koerperlich` sind die Fallen, an denen ein Muedes den Unterschied
      // spuert (Tuer und Seilwand durchbrechen, sich an Bruecke und Seil ueber dem Wasser
      // halten, Rollen und Schlaege wegstecken), `technisch` die, die ein Erschoepfter mit
      // Koennen trotzdem loest (Labyrinth, Eisflaeche — lesen und orientieren),
      // `gemischt` die Balance-Fallen (Trittsteine, Walzen: Koennen zuerst, aber muede
      // Beine wackeln).
      //
      // DIESER PR LIEST DAS FELD NICHT. Es ist reine Beschreibung, als Anschluss fuer die
      // Puste-Runde (Zweig claude/hockey-ausdauer-konzept-13-09) gedacht, damit die nicht
      // eine zweite, widerspruechliche Einteilung erfinden muss. Wer die Puste hier
      // ansetzt, misst sie kaderfest wie jede Mechanik — die Einteilung selbst ist eine
      // Behauptung ueber die Sendung, keine gemessene Zahl.
      fallenArt:{TECHNIK:"technisch",WENDIGKEIT:"gemischt",WUCHT:"koerperlich",
                 STEHEN:"koerperlich",ROBUST:"koerperlich"},
      // DREI BENANNTE KURSE (Teil B.4, Chris' Entscheidung 05.09.: fest verdrahtet, per
      // Saat gewaehlt — keine freie Ziehung). Jeder Kurs ist dieselbe Multimenge von
      // vierzehn Fallen (2x jeder der sieben Typen) in anderer Reihenfolge, deshalb
      // bewegt sich rho je Spiel gemessen nur innerhalb der Kader-Spannweite (Anhang A/B.4
      // des Plans: Basis 0,886, S3 0,876 bei einer Spannweite von 0,073). "Nordhof" ist
      // die heutige Folge zweimal — ohne Kurs-Auswahl waere sie ohnehin die einzige.
      kurse:[
        {name:"Nordhof", typen:["TECHNIK","WENDIGKEIT","WUCHT","STEHEN","TECHNIK","ROBUST","WUCHT",
                                 "TECHNIK","WENDIGKEIT","WUCHT","STEHEN","TECHNIK","ROBUST","WUCHT"]},
        {name:"Sumpfpfad", typen:["WENDIGKEIT","TECHNIK","STEHEN","WUCHT","ROBUST","TECHNIK","WUCHT",
                                   "WENDIGKEIT","STEHEN","TECHNIK","WUCHT","ROBUST","TECHNIK","WUCHT"]},
        {name:"Die Mauern", typen:["WUCHT","TECHNIK","WENDIGKEIT","ROBUST","TECHNIK","STEHEN","WUCHT",
                                    "WUCHT","TECHNIK","WENDIGKEIT","STEHEN","ROBUST","TECHNIK","WUCHT"]}
      ],
      // Falle lesen (Honeycomb Maze) · Aufstehen/Balance (Skipping Stones) · Durchbrettern (Knock Knock) ·
      // Wille (Bridge Ball) · Falle lesen · Nehmerqualitaet (Final Fall) · Durchbrettern — zweimal durch, 14 Fallen.
      // Skill 20 friert 0,67 s je Falle ein, Skill 80 nur 0,29 s. Kein Motor: stepSpurt/tempoVon lesen
      // beide Felder bereits (PR #794, fuer Spurt gebaut). Uebernommen aus
      // docs/design/staffel-offene-fragen-plus-takeshis-castle-05-09.md, Teil 3.3, Schritt 1 (T2b).
      grundTempo:92, tempoSpanne:0.70, mengeAusEignung:true,
      technikBasis:0.26, technikSpanne:0.0060, wuchtBasis:0.10, wuchtSpanne:0.0060,
      wuchtKraft:14, wuchtZeit:0.20, stolperGrund:0.80, stolperSpanne:0.95, stolperKraft:9,
      // Budgets an das Eignungs-Niveau angepasst (Kader-Mittel 42 statt Rezept-Mittel 53) — sonst
      // verdoppelt die Kopplung (mengeAusEignung) die Ausscheidequote, s. Bericht Teil 2.4/3.3 (T1f).
      wendigErholt:0.0030, kraftBasis:334, kraftSpanne:2.8, nervenKosten:27, nervenRegen:0.05,
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.12,
      // PUSTE AN DEN HINDERNISSEN — Chris' eigene Vorgabe, 13.09.: "ja das kann es
      // beeinflussen je nach hindernis aber MUSS nicht zwangsweise haengt von art und
      // schwierigkeit ab -> du muesstest also realistisch schwierigkeiten und arten von
      // hindernissen vergeben und diese kategorisieren".
      //
      // BEIDE KATEGORIEN GIBT ES BEREITS, und zwar genau so, wie er sie beschreibt — es
      // musste dafuer keine neue Taxonomie erfunden werden (wichtig, weil parallel eine
      // eigene Runde an Takeshis Hindernis-Balance arbeitet):
      //   ART           `hindernisTypen` — je Station der Sub-Skill, der sie entscheidet
      //                 (TECHNIK, WENDIGKEIT, WUCHT, STEHEN, ROBUST)
      //   SCHWIERIGKEIT `fallenStufe`    — 1 bis 3 Sterne je Art (WUCHT/ROBUST 3, TECHNIK/
      //                 STEHEN 2, WENDIGKEIT 1)
      //
      // `pusteHindernis` sagt je ART, wie stark ein leerer Laeufer dort zusaetzlich
      // scheitert. Die Staffelung ist die sportlich naheliegende und keine freie Wahl: an
      // einer Wucht- oder Nehmerqualitaets-Station zahlt Muedigkeit voll (man muss die
      // Kraft aufbringen, die man nicht mehr hat), an einer Technik- oder
      // Wendigkeits-Station kaum (die Bewegung sitzt oder sie sitzt nicht). Multipliziert
      // wird mit der Schwierigkeit aus `fallenStufe`, damit eine Drei-Sterne-Station
      // haerter bestraft als eine Ein-Stern-Station — genau Chris' "haengt von art UND
      // schwierigkeit ab".
      //
      // WIRKUNG NUR NACH UNTEN: bei voller Puste ist der Faktor exakt 1, die Station also
      // unveraendert. Nur ein leerer Laeufer verliert etwas.
      pusteHindernis:{WUCHT:0.30, ROBUST:0.26, STEHEN:0.20, TECHNIK:0.06, WENDIGKEIT:0.05},
      // TASK #150, SAEULE "SPEED" (16.11., UNTERSUCHT, NICHT GEAENDERT): Speed sitzt nur in
      // ANTRITT und misst 3,8 % / 0,0 % gegen Matrix 4 (messe-arena-einfluss.mjs
      // takeshis-castle 48, zwei Saatstroeme) -- einmal buchstaeblich null. ZWEI
      // Reparaturversuche, beide WIEDER VERWORFEN, weil sie Speed nicht verlaesslich anheben
      // und einen Strom sogar verschlechtern:
      //   (a) Speed zusaetzlich in ENDTEMPO (dem Kanal, der nach der kurzen ANTRITT-Phase,
      //       tempoVon()s `phase`, den Rest der Strecke traegt) -> 0,8 % / 0,0 %, EIN Strom
      //       blieb exakt bei Null.
      //   (b) Speed zusaetzlich in WENDIGKEIT ("Aufstehen", eine von Takeshis fuenf
      //       Fallen-lesenden Sub-Skills, anders als ANTRITT/ENDTEMPO) -> 2 % / 0 %, der
      //       zweite Strom blieb WIEDER exakt bei Null, der erste wurde schlechter (Pp 18,9
      //       -> 20,3).
      // BEFUND: welcher Sub-Skill es traegt, ist nicht die Ursache. Speed hat (anders als
      // Health in der Staffel, s. BAHN_ART.staffel) schon vorher ein betraechtliches
      // Rezept-Gewicht (28 in ANTRITT) bei einem winzigen Matrixgewicht (4) -- dieselbe
      // Zaehler/Nenner-Selbstkuerzung in `f=eigW/mean(w)` (art.mengeAusEignung, s. Kommentar
      // dort), die im alten Staffel-Speed/Spirit-Bug (Task #40) dokumentiert ist, nur mit
      // vertauschten Vorzeichen: ein hohes Rezept-Gewicht gegen ein niedriges Matrixgewicht
      // daempft sich IM NENNER staerker weg, je mehr Sub-Skills es zusaetzlich besetzt --
      // genau das Gegenteil von dem, was beide Versuche taten. Eine echte Schliessung
      // braeuchte entweder Speed GANZ aus jedem Sub-Skill zu entfernen (dann liefe es nur
      // ueber `eigW`, wie der Health-Fix unten) -- das aber waere eine dritte, noch nicht
      // gemessene Strukturaenderung, und ANTRITT/ENDTEMPO brauchen Speed fachlich ("Losstuermen"/
      // "Durchhaltetempo" ohne Tempo-Attribut waere unplausibel) -- oder eine Aenderung an der
      // f-Formel selbst, die ALLE Bahn-/Takeshi-Rezepte beruehrt und ausserhalb des Rahmens
      // dieser Aufgabe liegt. Rezept bewusst UNVERAENDERT gelassen, s. Bericht.
      rezept:{
        ANTRITT:    {will:40,determination:32,speed:28},
        ENDTEMPO:   {will:38,determination:33,stamina:29},
        TECHNIK:    {intelligence:36,awareness:30,dexterity:22,will:12},
        WENDIGKEIT: {charisma:40,dexterity:32,awareness:28},
        STEHEN:     {will:46,determination:34,health:20},
        // BAHN PAKET 2, WUCHT-KALIBRIERUNG (Task #45, 02.10., docs/design/
        // bahn-takeshi-wucht-kalibrierung-02-10.md): `fallenDurchbruch` war verworfen (s.
        // Kommentar bei `fallenKoennen` unten) -- die Pp-Diagnose (docs/design/
        // bahn-takeshi-pp-paket2-kalibrierung-01-10.md Abschnitt 4) empfahl stattdessen die
        // direkte Rezept-Kalibrierung. Diagnose: Torment ist in JEDEM Saatstrom das am
        // staerksten ueberzeichnete Attribut (Matrix 7, gemessen 9-16 %), weil es NUR hier
        // sitzt und dieser Kanal an allen 14 Fallen den Durchbruch-Wurf entscheidet
        // (A.fallenDurchbruch ungesetzt) UND an den 4 WUCHT-Fallen zu 75 % den Sauber-Wurf
        // (A.fallenKoennen:0.75) UND die Tackle-/Chaos-Schwelle (`u.WUCHT>tackleAb`)
        // entscheidet -- WUCHT ist dadurch der mit Abstand am staerksten "verstaerkte" Kanal
        // des Rezepts, genau wie ANSAGE es beim Gewichtheben war (PR #1102).
        //
        // ERSTER VERSUCH, VERWORFEN (reine Prozent-Umschichtung zwischen den drei
        // bestehenden Attributen, {charisma:30,determination:55,torment:15}): Determination
        // uebersteuerte dadurch IN DIESELBE Verstaerkung, die vorher Torment ueberzeichnet
        // hatte (gemessen +7,1 Pp statt vorher +2,3, Gesamt-Pp 32,0 -> 34,3 -- SCHLECHTER).
        // Torments eigene Abweichung bewegte sich dabei kaum (+2,2 -> +2,8), obwohl sein
        // Rezept-Anteil halbiert wurde -- derselbe Positiv-Summen-Normierungs-Effekt wie bei
        // `fallenDurchbruch` (s. Diagnose-Doku Abschnitt 3): ohne das Attribut zu WECHSELN,
        // das den verstaerkten Kanal belegt, wandert das Problem nur zum naechsten
        // Kandidaten, es verschwindet nicht.
        //
        // FIX (dieselbe Lehre wie die Gewichtheben-ANSAGE-Kalibrierung, die NICHT nur
        // power/charisma kuerzte, sondern die UNTERzeichneten Attribute will/dexterity/
        // health NEU in den verstaerkten Kanal aufnahm): Will ist Takeshis am staerksten
        // UNTERzeichnetes Attribut (Matrix 22, das hoechste Einzelgewicht ueberhaupt,
        // gemessen -6,2/-9,3) und fehlte im WUCHT-Rezept komplett, obwohl die Diagnose genau
        // das als Gegenstueck zu Torments Ueberzeichnung benennt (Abschnitt 1: "Will … fehlt
        // aber im Durchbruch-Wurf komplett, solange der rein WUCHT liest"). Statt Torment nur
        // zu kuerzen, nimmt WUCHT jetzt WILL neu auf -- derselbe verstaerkte Kanal, der
        // bisher ein mit 7 leichtgewichtiges Attribut ueberzeichnete, hebt jetzt gezielt das
        // mit 22 schwerste. Thema passt ebenfalls: "Durchbrettern" durch Willenskraft ist
        // dieselbe Eigenschaft, die anderswo in dieser Bahn "Wille"/"Nehmerqualitaet" heisst
        // (STEHEN/ROBUST).
        //
        // ZWEI ZWISCHENSCHRITTE bis zur hier stehenden Besetzung (volle Messreihe:
        // Commit-Botschaft/Diagnose-Doku): {charisma:35,determination:30,will:25,torment:10}
        // senkte Pp bereits deutlich (32,0/31,8 -> 26,1/25,6), liess Charisma aber zwischen
        // den Stroemen stark schwanken (+1,9/+7,5 -- dieselbe Normierungs-Empfindlichkeit
        // wie bei Torment vorher). Charisma von 35 auf 28 und Will von 25 auf 30 (bei
        // Determination unveraendert 32, Torment unveraendert 10) stabilisierte Charisma
        // (+0,6/+0,8) und drueckte Pp auf 18,9/17,7 -- beide Stroeme deutlich unter der
        // 25-Schranke, im fuer diese Runde vorgegebenen 15-18-Korridor (Auftragsvorgabe
        // Task #45, KEINE in CLAUDE.md/docs/design schriftlich festgehaltene Regel -- s.
        // Diagnose-Doku Abschnitt 7, Quellenkorrektur nach Review).
        //
        // ISOLATIONSPRUEFUNG (Diagnose-Doku Abschnitt 5/7): u.WUCHT ist EIN gemeinsam
        // berechneter Wert (`spurtWerte()`). NICHT nur `koennen`/`durch`/`tackleAb` lesen
        // ihn, sondern SECHS Stellen (volle Liste mit Zeilenankern: Diagnose-Doku Abschnitt
        // 7, von der Review nachgezogen): Hindernis-Zeitpreis + Sauber-Wurf an den 4
        // WUCHT-Fallen (ein gemeinsames `hSkill`), Durchbruch-Wurf an allen 14 Fallen,
        // Gedraenge-/Pulk-Kosten an JEDER Falle, Tackle-Schwelle, Tackle-Ausweich-Duell,
        // Tackle-Erfolgs-Duell ("stark" gegen ROBUST). Es gibt dafuer KEINEN getrennten
        // Lesepfad, ein struktureller Isolationsbeweis ("andere Mechanik, anderer Wert") ist
        // darum unmoeglich. Empirisch (scripts/takeshi-chaos-diag-02-10.mjs, volle Zahlen in
        // der Commit-Botschaft) bleiben Tackles/Getroffene/Ausgewichen/Gedraenge je Rennen
        // sowie Median/Spanne von u.WUCHT und die Sauber/Durchbruch/Sturz-Quoten an den
        // vier WUCHT-Fallen innerhalb weniger Prozentpunkte des Vorher-Stands (keine
        // Kennzahl kollabiert auf 0 % oder laeuft auf 100 % -- die Mechanik bleibt
        // praktisch unveraendert, nur WELCHE Attribute in den gemeinsamen Wert einzahlen,
        // hat sich verschoben). Diese Nettomessung deckt den Effekt aller sechs Stellen
        // zusammen ab, auch ohne dass sie hier einzeln vorgerechnet wird.
        WUCHT:      {charisma:28,determination:32,will:30,torment:10},
        ROBUST:     {health:28,will:30,determination:24,charisma:18}
      },
      lang:{ANTRITT:"Losstürmen",ENDTEMPO:"Durchhaltetempo",TECHNIK:"Falle lesen",
            WENDIGKEIT:"Aufstehen",STEHEN:"Wille",WUCHT:"Durchbrettern",ROBUST:"Nehmerqualität"},
      plaene:{
        vorsicht:{label:"Vorsichtig",  tempo:0.84, sucht:0, ab:0.80,
                  text:"Geht jede Falle langsam an. Kommt selten glanzvoll an — aber er kommt an."},
        stetig:  {label:"Beherzt",     tempo:0.93, sucht:0, ab:0.65,
                  text:"Nimmt die Fallen im Tempo und steht wieder auf, wenn es schiefgeht."},
        wild:    {label:"Kopf voran",  tempo:1.00, sucht:0, ab:0.50,
                  text:"Rennt durch und hofft. Das Publikum liebt es. Drei Stürze und Schluss."}
      },
      planJeSlot:{gatecrash:"wild", balancerun:"vorsicht", trapreader:"vorsicht",
                  ironwill:"stetig", chaosdodge:"wild", finalwall:"stetig"},
      // WERTUNGSTABELLE (Plan Abschnitt 4.3): schiebt eine "Nerv"-Spalte vor die
      // Kraftreserve — Nervenkostuem ist hier die zweite Ressource neben der Reserve,
      // und bei 0 scheidet der Laeufer aus (s. Ausscheiden-Logik oben). Dazu seit dem
      // Chaos-Rezept zwei Spalten hinter "Rempl" (die der Rennen-Default wegen
      // `tackle:true` jetzt selbst mitbringt): "Ausw" — wie oft der Laeufer einen
      // Rempler kommen sah und ihn ins Leere laufen liess, und "Gedr" — an wie vielen
      // Fallen er im Pulk stand und wie viel Zeit ihn das gekostet hat. Ohne die zwei
      // waere die Outsmart-Saeule im Boxscore unsichtbar. `schatten` bleibt aus, also
      // keine Sog-Spalte.
      // Feld heisst `wertungTabelle` (nicht `wertung`, Review-Fund 06.09.): `wertung` auf
      // BAHN_ART ist bereits aus #807 der String-Wertungsmodus fuer bahnTeamstand/bahnLauf
      // ("rang" oder Fallback "zieleinlauf") — eine Funktion hier haette das kollidieren
      // lassen (bahnTeamstand las eine Funktion statt "rang"/undefined, bahnLauf haette
      // eine Funktion statt "zieleinlauf" gemeldet).
      // WERTUNG "burg" (Prototyp 06.09.): Burgpunkte inkl. Zielbonus je Laeufer, Teamstand
      // die Summe — dieselbe Zahl wie MOTOREN["takeshis-castle"].wert (s. burgwertung).
      wertung:"burg",
      wertungTabelle:(basis,art)=>({...basis,
        spalten:basis.spalten.flatMap(s=>s.id==="res"
          // NIE UNTER NULL (Review-Fund 06.09.): der Sturz, der ausscheiden laesst, zieht
          // seinen vollen Betrag ab, BEVOR `u.nerven<=0` prueft — `u.nerven` landet damit
          // regelmaessig im Minus, und in der Tabelle stand dann "-12 %" fuer einen
          // Anteil, der per Definition zwischen 0 und 100 liegt (gemessen in einem
          // Rennen: Krag'Zul -8 %, Greenkraut -12 %). Geklemmt wird NUR in der ANZEIGE:
          // die Simulation liest `u.nerven` bereits ueberall durch `Math.max(0,…)`
          // (Tempofaktor `nerv` in stepSpurt), eine Klemme am Wert selbst waere derselbe
          // Effekt bei mehr Risiko. Der Fund ist aelter als dieser PR — die Spalte kam
          // mit der Burgpunkte-Runde (#810) und stand so schon auf `main`.
          ?[{id:"nerv",kopf:"Nerv",titel:"Nervenkostüm — bei 0 scheidet er aus",
              wert:z=>z.u.nervenMax?Math.round(Math.max(0,z.u.nerven)/z.u.nervenMax*100):null, fmt:v=>v+"%",
              farbe:v=>v<30?"var(--crit)":null}, s]
          :s.id==="rempl"
          ?[s,
            {id:"ausw",kopf:"Ausw",titel:"Rempler kommen gesehen und ins Leere laufen lassen",
              wert:z=>z.u.ausgewichen||null},
            {id:"gedr",kopf:"Gedr",titel:"Fallen, an denen er im Pulk stand",
              wert:z=>z.u.gedraengt||null, fmt:v=>v+"×"}]
          :[s]),
        fuss:"Vierzehn Fallen. „Sauber\" ist ohne Sturz und ohne Gewalt genommen, „Durch\" mit Gewalt durchgebrettert, „Sturz\" gerissen. Jeder Sturz kostet Nerven; sind sie leer, ist er raus („Stand\"). „Rempl\" ist ausgeteilt/eingesteckt vor einer Falle, „Ausw\" ein Rempler, den er kommen sah, „Gedr\" die Fallen, an denen er im Pulk stand. „Weit\" ist die erreichte Strecke, „Zeit\" nur für die, die ankommen."})
    }
  };

  // Welche Bahn gerade gerechnet wird. Steht getrennt von `disc`, weil eine Messung eine
  // Disziplin durchrechnen kann, ohne die Ansicht umzuschalten.
  // DIE KRAFTRESERVE — der Ersatz fuer Lebenspunkte. Sie geht nicht durch Schlaege
  // verloren, sondern durch Tempo: wer schneller laeuft, als er kann, ist frueher leer,
  // und wer leer ist, faellt zurueck und kommt nicht mehr heran.
  //
  // NACHGERECHNET, NICHT GERATEN. Der Verbrauch betraegt bei vollem Tempo
  // (0,55 + 1,0^2 x 1,9) x 10 = 24,5 je Sekunde, im Windschatten 16,2. Ein Sprint dauert
  // rund elf Sekunden — voll durchgelaufen kostet er ~270, im Sog gespart ~180. Eine
  // erste Fassung gab 180 bei mittleren Werten: 91 % der Laeufer brachen ein, und ein
  // Einbruch, den fast jeder hat, ist kein Drama, sondern Grundrauschen. Bei 240 kommt
  // durch, wer spart, und geht leer, wer von vorn durchzieht. Dort soll es entschieden
  // werden.
  //
  // Je Disziplin verschiebbar: an der Wand ist der Haushalt knapper (die Steigung zieht
  // zusaetzlich), im Zeitfahren grosszuegiger, weil dort niemand Sog erben kann.
  const KRAFT_VON=(u)=>{
    const a=BA();
    // GANZE RUNDE (17.11., nur Staffel): `rundePuste.kraftMix` ist der STEHEN-Anteil am Vorrat
    // (Rest ROBUST). Ohne das Feld (jede andere Bahn) die alte Zeile, Zeichen fuer Zeichen.
    const mix=a.rundePuste?a.rundePuste.kraftMix:null;
    if(mix!=null)return Math.round((a.kraftBasis??150) + (u.STEHEN*mix+u.ROBUST*(1-mix))*(a.kraftSpanne??1.8));
    return Math.round((a.kraftBasis??150) + (u.STEHEN*0.7+u.ROBUST*0.3)*(a.kraftSpanne??1.8));
  };

  // ALLE VIER CHASSIS-TABELLEN STEHEN JETZT — hier werden ihre Rezepte einmal
  // nachgezogen (s. rezeptAus() oben): wo die Daten-Datei battle-mode.rezepte.js die
  // Disziplin fuehrt, gewinnt sie; sonst bleibt das Rezept aus der Tabelle stehen.
  //
  // DIESE ZEILE MUSS VOR DER ERSTEN LESUNG EINES REZEPTS STEHEN. Die naechste Zeile
  // (SPURT_KEYS) ist genau so eine Lesung — alle uebrigen passieren erst im Spiel.
  for(const tabelle of [ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART])rezepteNachziehen(tabelle);

  let bahnDisc="spurt";
  // KONTAKT-FLAG-GERUEST (Schritt 0, s. KONTAKT_BASIS/kontaktFlagFeld): jetzt stehen alle vier
  // Art-Tabellen. `kontakt` je Disziplin = null, nicht aufzaehlbar. window.__olyKontaktFlags
  // (Headless, vor dem Laden) ist derselbe Weg wie __olyBahnFlags/__olyBuehneFlags.
  for(const tab of [ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART])kontaktFlagFeld(tab);
  // KONTAKT SCHARF, SPURT KLASSISCH (17.11., Konzept Abschnitt 6.5 Punkt 3; Chris: "schubsen
  // tacklen etc bitte auch einbauen, das kann ja die rho noch mal verändern und sollte drin sein
  // fuers messen"): der Standard fuer Spurt ist jetzt {stufe:3} (Stufen 1-3, Dosis 1) statt null.
  // Damit rempeln, schubsen, verhaken sich die Laeufer im echten Spiel UND in allen Messwerkzeugen
  // (miss-alle-disziplinen, miss-star-paartreue, messe-arena-einfluss, CI-Schranke, Fingerabdruck)
  // mit Kostenmodell und Persoenlichkeit. Wirkt NUR im klassischen Spurt: Hatz und HYROX haben eigene
  // Schritte ohne Rempler-Block (stepSpurtHatz/stepSpurtHyrox), Takeshi bleibt ausgenommen (eigener
  // Pilot, Schritt 3). Das Feld bleibt nicht aufzaehlbar (kontaktFlagFeld). Rueckweg: {spurt:null}
  // ueber kontaktFlags()/__olyKontaktFlags bzw. diese Zeile auf null -> GESAMT e80babacb68c.
  BAHN_ART.spurt.kontakt=Object.freeze({stufe:3});
  try{
    const startKontakt=window.__olyKontaktFlags;
    if(startKontakt&&typeof startKontakt==="object")kontaktFlagsSetzen(startKontakt);
    const startZwang=window.__olyKontaktPersZwang;
    if(startZwang)kontaktZwangSetzen(startZwang);
  }catch{ /* ohne Fenster/Flags: Standard null */ }
  // TAKESHI-KURS (29.11., s. TK_KURS_KONSTANTE bei bauSpurt): auf dem langen Kurs liefert BA() fuer Takeshi das daraus
  // abgeleitete Rezept (laengere Strecke, mehr Fallen, eigene Route) statt BAHN_ART["takeshis-castle"]. `null` = Grundkurs und jede
  // andere Bahn -- dann ist BA() Zeichen fuer Zeichen das alte. Hier oben deklariert, weil reset() schon beim Laden BA() ruft.
  let bahnTkArt=null;
  const BA=()=>(bahnTkArt&&bahnDisc==="takeshis-castle")?bahnTkArt:(BAHN_ART[bahnDisc]||BAHN_ART.spurt);
  const istBahn=(d)=>!!BAHN_ART[d];
  const SPURT_KEYS=Object.keys(BAHN_ART.spurt.rezept);
  // POD-REZEPT (Budget-Methode im Vier-Team-Format, 02.11., docs/design/bahn-pod-vier-teams-01-11.md
  // Abschnitt 5): laeuft gerade ein Pod (`bahnPodKader` gesetzt, s. unten) und fuehrt die Bahn ein
  // `podRezept`, ersetzt es die dort genannten Sub-Skills. Im Duell (`bahnPodKader===null`) und auf
  // jeder Bahn ohne `podRezept` ist R Zeichen fuer Zeichen das alte `BA().rezept`.
  function spurtWerte(p,extra){
    const a=extra||p.a, o={};
    const R=(bahnPodKader&&BA().podRezept)?{...BA().rezept,...BA().podRezept}:BA().rezept;
    for(const k in R)o[k]=Math.round(mische({a},R[k]));
    return o;
  }

  // SIEBEN HUERDEN STATT VIER. Mit vieren war das Rennen zu elf Sekunden fast reine
  // Gerade, und die Hindernisse konnten Speed nicht die Waage halten — genau der Punkt,
  // den Chris gemacht hat: "es gibt ja Hindernisse, das heisst, wenn Lulu mehr Speed auf
  // den Geraden hat, muesste Gram die Hindernisse besser wegraeumen." Dafuer muessen sie
  // oft genug kommen, um ins Gewicht zu fallen.
  // Bahnzahl und Hindernisorte kommen jetzt aus BAHN_ART. Beide Namen bleiben als
  // Funktion stehen, damit der Motor unveraendert lesen kann.
  // N BAHNEN STATT ZWEI SEITEN (Pod-Format, 01.11., Chris' Entscheidung: Takeshi und Staffel
  // als 4-Team-Disziplin wie Mini-DM). `bahnPodKader` ist `null` im klassischen Duell SQUAD
  // gegen OPP — dann ist `bahnSeitenN()` 2 und JEDE Zeile, die davon abhaengt (BAHNEN_N,
  // Bahnvergabe in bauSpurt, Startfolge), rechnet Zeichen fuer Zeichen wie vorher. Gesetzt
  // wird es ausschliesslich von `spieleBahnPod()`/`bahnPodSonde()` (weiter unten, im
  // try/finally, danach immer wieder `null`): eine Liste von N Team-Kadern, Seite s = Team s.
  // Die Bahnzahl waechst mit der Seitenzahl (je Laeufer eine Bahn wie im Duell), damit die
  // Rempler-/Bahnwechsel-Dichte je Laeufer dieselbe bleibt.
  let bahnPodKader=null;
  // SICHTBARER POD (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 6):
  // zeigt die Arena an einem Pod-Spieltag das Vier-Team-Rennen, bleibt `bahnPodKader` fuer die
  // GANZE Dauer des sichtbaren Rennens gesetzt (Bahnzahl, Gedraenge und Pod-Rezept lesen ihn auch in
  // stepSpurt/Zeichnung) — `bahnPodAnzeige` haelt dafuer, was beim naechsten reset() zurueck muss.
  // `null` im Duell und in jedem headless Lauf. Hier oben deklariert, weil reset() schon beim Laden
  // laeuft (s. bfPodAnzeigeVorgabe fuer denselben Grund).
  let bahnPodAnzeige=null, bahnPodAnzeigeVorgabe=null;
  // KOPFZAHL JE TEAM IM POD (k aus dem Spielplan-Slot), nur fuer Teams OHNE Aufstellung relevant:
  // deren Ersatzaufstellung nimmt dann die besten k statt `art.jeSeite`. `null` = wie bisher
  // (`art.jeSeite`). Mit Aufstellung zaehlt ohnehin, wen der Manager gesetzt hat.
  let bahnPodJeTeam=null;
  const bahnPodAnzeigeAktiv=()=>!!(bahnPodAnzeige&&bahnPodKader&&bahnPodKader===bahnPodAnzeige.kader);
  // Teamfarbe je Bahnseite: 0/1 exakt die bisherigen Literale der Bahn-Zeichnung, 2/3 nur im Pod
  // (dieselben zwei Farben wie im Battlefield-Pod, BF_POD_FARBEN).
  const BAHN_SEITEN_FARBEN=["#f2a03d","#45b0c9","#7BC86C","#C77DDB"];
  const bahnSeitenFarbe=(s)=>BAHN_SEITEN_FARBEN[s]||"#ddd";
  const bahnSeitenN=()=>bahnPodKader?bahnPodKader.length:2;
  const BAHNEN_N=()=>BA().bahnenFest?BA().bahnenFest*bahnSeitenN()/2:BA().jeSeite*bahnSeitenN();
  const HUERDEN_N=()=>BA().hindernisse;
  // FALLENFOLGE JE RENN-SAAT (Takeshi's Castle, B.4/B.6 des Plans): `BAHN_ART.kurse`
  // fuehrt nur Takeshi (Spurt/Staffel/Zeitfahren/Klettern haben kein `kurse`-Feld und
  // bleiben bit-identisch), also faellt HUERDEN_TYP() dort immer auf hindernisTypen[i%n]
  // zurueck — genau die Formel, die vorher an der einen Lesestelle in stepSpurt stand.
  let bahnFallenTypen=null, bahnKursName=null;
  // CHAOS AM HINDERNIS (docs/design/takeshi-chaos-tackle-plan-06-09.md, Abschnitt 8.2,
  // Schritt 1): Chaos-Faktor des gewaehlten Kurses (`kurse[].chaos`) — er multipliziert
  // die Rempler-Rate und den Gedraenge-Preis. `null` ausserhalb von Takeshi und auch
  // innerhalb, solange kein Kurs das Feld fuehrt; gelesen wird immer als
  // `(bahnKursChaos||1)`, also Faktor 1. Chris' Entscheidung 06.09.: die Intensitaet je
  // Kurs erst NACH der ersten Sichtung des Grund-Chaos einstellen — das Feld ist gebaut
  // und gemessen (0,859-0,861), aber in BAHN_ART bewusst nicht gesetzt.
  let bahnKursChaos=null;
  // Welche Fallen in diesem Rennen schon eine Gedraenge-Zeile im Ticker hatten. Reine
  // Anzeige-Buchhaltung, kein Simulationszustand.
  let bahnGedraengeGemeldet=new Set();
  // Dasselbe fuer die Staerken-/Schwaechen-Zeile an der Falle (`fallenMelden`, Chris
  // 13.09.: "man soll nen unterschied sehen ob jemand eine meistert ... oder eben
  // hinfaellt"). Ohne sie rechnet die neue Typ-Weiche zwar, ist im Ticker aber so
  // unsichtbar, wie es Rempler und Gedraenge vor der Animationsrunde waren. Schluessel
  // ist "Station|art", damit eine Falle je eine Glanz- und eine Patzer-Zeile bekommt und
  // nicht zwoelf. Reine Anzeige-Buchhaltung, kein Simulationszustand.
  let bahnKoennenGemeldet=new Set();
  const HUERDEN_TYP=(i)=>{ const T=bahnFallenTypen||BA().hindernisTypen; return T[i%T.length]; };
  let LAEUFER=[], rennFertig=[], rennT=0;
  // DIE HATZ (Format-Fundament, s. BAHN_FLAGS/baueHatz/stepSpurtHatz): `bahnHatzAktiv` ist
  // NUR waehrend eines mit BAHN_FLAGS.spurtFormat==="hatz" gebauten Spurt-Rennens true --
  // bauSpurt() setzt es bei JEDEM Aufruf neu (s. dort, Ende der Funktion), stepSpurt()/
  // zeichneSpurt() lesen es nur, um auf die Hatz-Varianten umzuschalten. `HATZ_WELLEN` ist
  // der vorab (baueHatz(), deterministisch aus derselben Saat) berechnete Wellenplan:
  // {welle, finale, ende, rausIds, revealed}. `null` ausserhalb der Hatz.
  let bahnHatzAktiv=false, HATZ_WELLEN=null;
  // HYROX-STATIONEN (Format 3, 08.11., s. docs/design/spurt-format-hyrox-stationen-08-11.md):
  // dasselbe Muster wie bahnHatzAktiv/HATZ_WELLEN direkt darueber, nur fuer das dritte
  // Spurt-Format. `bahnHyroxAktiv` nur waehrend BAHN_FLAGS.spurtFormat==="hyrox" true.
  // `HYROX_STATIONEN` ist die vorab (baueHyroxStationen(), deterministisch aus derselben
  // Saat) berechnete Stationsliste fuer die Ueberlagerungs-Zeichnung ({pos, bild, name,
  // gruppe}, dieselben sieben Positionen wie BA().hindernisse/hindernisBilder/
  // hindernisNamen) -- die eigentliche ZEITWIRKUNG steht je Laeufer in `u.hyroxZeit`
  // (s. baueHyroxStationen()). `null` ausserhalb von Hyrox.
  let bahnHyroxAktiv=false, HYROX_STATIONEN=null;
  // CLIMBING-FORMAT "CANYON" (Bau 18.11.): dasselbe Muster wie bahnHyroxAktiv -- nur waehrend eines mit
  // BAHN_FLAGS.climbingFormat==="canyon" gebauten Climbing-Rennens true. `CANYON` haelt den ganzen
  // Format-Zustand (Kletterer-Zustand je Laeufer-id, Seilschaften, Ereignisse), s. baueCanyon().
  let bahnCanyonAktiv=false, CANYON=null;
  // CLIMBING-ROUTE (30.11., docs/design/climbing-lange-route-30-11.md): true, wenn das Canyon-Rennen auf der langen Route (drei Gebiete) laeuft.
  let bahnCanyonLang=false;
  // HALLENRUNDE (Hallenrunde-PR, Design-Dokument Abschnitt 6/7.2): die Wegtabelle der
  // Hallenrunde (Quellpixel-Koordinaten + Abschnittsliste), gebaut von `baueHyroxWeg()`
  // (s. dort) -- `null` solange sie nicht existiert (Vorher-Stand/Ansicht "bahn"). Haengt
  // nicht an W/H/Seed, wird deshalb nur einmal gebaut (wie `HYROX_WEG_BAHN`, s. dort).
  let HYROX_WEG=null;
  // NAHKAMERA-ZUSTAND (Nahkamera-PR, 08.11., s. docs/design/spurt-hyrox-nahkamera-08-11.md und
  // der eigene kameraUpdate()-Zweig weiter unten): welche Station die Kamera gerade zeigt und
  // wann sie das naechste Mal neu entscheidet. Reine Anzeige, von keinem Motor-Wert gelesen --
  // zurueckgesetzt in baueHyroxStationen() wie jedes andere Hyrox-Feld, deshalb auch hier (nicht
  // erst in kameraUpdate()), damit ein zweites Rennen nicht den Schnitt-Takt des vorigen erbt.
  let hyroxCamStationIdx=-1, hyroxCamNaechsterSchnitt=0, hyroxCamGruppe=null;
  // HALLENRUNDE-NAHKAMERA (Stufe 2, Design-Dokument 8.2): `hyroxCamZiel` ist eines von
  // "technik"/"kletter"/"kraft"/"strecke" -- das Gegenstueck zu `hyroxCamStationIdx`, nur
  // fuer die 2-D-Hallenkamera (vier Ziele statt sieben Stationen). `null` ausserhalb der
  // Halle. Zurueckgesetzt wie jedes andere Hyrox-Feld in baueHyroxStationen().
  let hyroxCamZiel=null;
  // ARENA B: Namen am Kopf nur fuer die drei Ersten (Etiketten-Enge in der Totale), gesetzt von
  // zeichneHyroxRangband() einmal je Bild, gelesen in zeichneSpurt(). Leer ausserhalb der Arena.
  let hyroxNamenIds=new Set();
  // ALTERNATIV-RECHNER (Klasse A*, 01.10., docs/design/fable-ideen-bahn-30-09.md Abschnitt
  // 1.3): die SAAT des gerade gebuchten/interaktiven Rennens — gesetzt EINZIG in build()s
  // Bahn-Zweig (s. dort), NICHT von MOTOREN[bd].bau()/bahnLauf() selbst beruehrt, die ihre
  // Saat weiterhin als eigenes Funktionsargument fuehren (derselbe Vertrag wie bei
  // gebuchteSaatFuerAktuelleDisziplin: "jeder headless Mess-/Wertungspfad uebergibt seine
  // Saat explizit und liest diesen Zustand nicht"). renderEndstandBahn() liest ihn NUR nach
  // Rennende, um das soeben beendete Rennen mit identischer Aufstellung/Zufallslage fuer
  // die Alternativ-Anzeige erneut anzustossen — kein Simulationszustand, reine Anzeige-
  // Buchhaltung wie bahnFallenTypen/bahnKursChaos oben.
  let bahnAktuelleSaat=null;
  // BROADCAST-HUD DER STAFFEL: ZEIT-DELTA. Fortschritt-Zeit-Verlaufspuffer je Seite,
  // dieselbe Methode, mit der Radsport-/Zeitfahren-Uebertragungen den Rueckstand
  // in Echtzeit einblenden (Recherche-Dokument Abschnitt 4.2). Nur befuellt und
  // gelesen, wenn BA().staffel — reiner Beobachter, schreibt nie in u.pos/rennT/
  // etappenZeit/wechselKonto. {t: rennT, p: Gesamtfortschritt 0..1} je Eintrag,
  // push-only (in stepSpurt) und nur bei echtem Fortschritt, s. dort.
  let fortschrittVerlauf={0:[],1:[]};

  // WERTUNGSTABELLE — BAHN-DEFAULTS (Plan Abschnitt 3.4/4.3). Live-Motor, kein
  // Spoiler-Problem (Abschnitt 1.4): alle Felder duerfen direkt gelesen werden. KEINE
  // "Leist(ung)"-Spalte auf der Bahn (Chris' Entscheidung, 06.09.): Plaetze sind ein
  // Nullsummenspiel, anders als im Kampf/auf der Buehne, wo ein additiver Beitrag
  // existiert.
  function WERTUNG_RENNEN(art){
    const H=()=>HUERDEN_N(), hw=art.hindernisWort||"Hürde", wucht=(art.lang||{}).WUCHT||"Wucht";
    const zeilen=()=>LAEUFER.map(u=>{
      const erreicht=H().filter(h=>u.pos>=h).length;
      return {n:u.n,side:u.seite,raus:!!u.raus,eig:u.eig,u,erreicht,
        sauber:Math.max(0,erreicht-u.gestolpert-(u.durchbruch||0)),
        platz:u.fertig!=null&&!u.raus?rennFertig.filter(x=>!x.raus).indexOf(u)+1:null};
    });
    // HINDERNIS-SPALTEN NUR, WO ES WELCHE GIBT (Zeitfahren, K5): ohne sie waeren "Kurv
    // 0/0"/"Saub —"/... vier leere Spalten, die nichts mehr zeigen, seit die Kurven-
    // Huerden gestrichen sind (Abschnitt 3.1 der Recherche). `art.hindernisse` bleibt
    // fuer Spurt/Climbing/Takeshi unveraendert gesetzt, die Spalten bleiben dort also
    // bit-identisch.
    const mitHindernissen=!!(art.hindernisse&&art.hindernisse.length);
    const spalten=[
      ...(mitHindernissen?[
      {id:"hind", kopf:hw.slice(0,4), titel:hw+"n erreicht", wert:z=>z.erreicht+"/"+H().length},
      {id:"sauber",kopf:"Saub", titel:"sauber genommen", top:true, wert:z=>z.sauber||null},
      {id:"durch", kopf:wucht.slice(0,5), titel:wucht, wert:z=>z.u.durchbruch||null},
      {id:"sturz", kopf:"Sturz", wert:z=>z.u.gestolpert||null},
      // HINDERNIS-TEMPO (Chris' Fund 22.09., woertlich: "da waere es cool wenn man noch
      // sehen koennte wer zb die hindernisse am schnellsten genommen hat oder so weil das
      // ja nicht unbedingt der ist der am schnellsten gelaufen ist"). Eigene, zusaetzliche
      // Kennzahl NEBEN der Gesamtzeit (Spalte "Zeit" unten) statt an ihrer Stelle: die
      // Durchschnittszeit, die NUR an den Stationen selbst verloren geht (Kraftzug/Sturz,
      // bei Spurt/Takeshi zusaetzlich der Technik-/Wucht-Stopp `u.huerde`), nicht die Zeit
      // auf der Strecke dazwischen. `u.hindernisZeit` ist reine, additive Buchhaltung (s.
      // die drei Schreibstellen in stepSpurt oben) -- nie zurueckgelesen in tempoVon()/
      // rr()/MOTOREN[d].wert() oder bahnRangliste(), also ohne jeden Einfluss auf Eignung
      // oder Rang. `z.erreicht` (oben, live aus u.pos) ist der Nenner: ein sauber
      // genommenes Hindernis zaehlt mit 0 Sekunden Kosten mit und zieht den Schnitt damit
      // zu Recht nach unten -- genau der Fall, den Chris beschreibt, in dem ein insgesamt
      // langsamerer Laeufer an den Hindernissen selbst die beste Zeit zeigt. `bahnRealSek`
      // (derselbe Massstab wie die "Zeit"-Spalte) rechnet die Simulationssekunden in
      // Zuschauzeit um, `bahnZeitText` formatiert gleich.
      {id:"hindZeit", kopf:"Ø"+hw.slice(0,4), titel:"durchschnittliche Zeit an den "+hw.toLowerCase()+
        "n selbst (Kraftzug/Sturz"+(art.hindernisTypen?"/Technik-Stopp":"")+") — unabhängig von der reinen Laufgeschwindigkeit, niedriger ist besser",
        wert:z=>z.erreicht>0?+bahnRealSek((z.u.hindernisZeit||0)/z.erreicht).toFixed(2):null,
        fmt:v=>bahnZeitText(v)}]:[]),
      ...(art.schatten?[{id:"sog",kopf:"Sog",titel:"Anteil im Windschatten",
        wert:z=>Math.round(z.u.schattenS/Math.max(0.1,z.u.schattenS+z.u.spitzeS)*100),fmt:v=>v+"%"}]:[]),
      ...(art.tackle?[{id:"rempl",kopf:"Rempl",titel:"gerempelt / eingesteckt",
        wert:z=>(z.u.tackles||z.u.getackelt)?z.u.tackles+"/"+z.u.getackelt:null}]:[]),
      // KONTAKT (Schritt 1, Konzept 5.1): zwei verdichtete Spalten, Details im Titel. Nur bei
      // eingeschalteten Stufen; reine Anzeige aus den Zaehlern, nie Wertung.
      ...(kontaktBahnAktiv(bahnDisc)?[
        {id:"kont",kopf:"Kont",titel:"Kontakt: Versuche / Treffer (dazu: ins Leere, verzichtet, eingesteckt, ausgewichen, verhakt, Fouls)",
          wert:z=>{const k=kontaktBoxscore(z.u); return (k.versuche||k.getroffen)?k.versuche+"/"+k.treffer:null;}},
        {id:"kzeit",kopf:"±Zeit",titel:"Zeit durch Kontakt: anderen zugefügt / selbst bezahlt (Schätzung in Sekunden)",
          wert:z=>{const k=kontaktBoxscore(z.u); return (k.zeitZugefuegt||k.zeitBezahlt)?"+"+k.zeitZugefuegt.toFixed(1)+"/−"+k.zeitBezahlt.toFixed(1):null;}}]:[]),
      {id:"weit", kopf:"Weit", titel:"erreichte Strecke", top:true, wert:z=>Math.round(z.u.pos*100), fmt:v=>v+"%"},
      {id:"res",  kopf:"Pus", titel:"Puste — der disziplineigene Kraftvorrat aus STEHEN und ROBUST, NICHT die Saison-Fatigue. Wer einbricht, wird langsamer und kann sich wieder fangen.", wert:z=>z.u.leer?"leer":Math.round(z.u.reserve/Math.max(1,z.u.reserveMax)*100)+"%",
        farbe:v=>v==="leer"?"var(--crit)":null},
      // ZWISCHENZEITEN (Zeitfahren, K5): eine Spalte je Checkpoint, Diff gegen die
      // Bestzeit im Feld an genau diesem Checkpoint (Fable-Entscheidung 3, s.
      // bahnBesteZeit). Nur fuer Bahnen mit `art.zwischenzeiten` — heute nur Time-Trial.
      ...((art.zwischenzeiten||[]).map((cp,ci)=>({
        id:"zz"+ci, kopf:"ZZ"+(ci+1), titel:"Zwischenzeit bei "+Math.round(cp*100)+" % — Diff zur Bestzeit im Feld",
        // Rueckstand in ZUSCHAUsekunden (s. bahnZeitAnzeige) — derselbe Massstab wie die
        // Uhr oben und wie die Zeit-Spalte daneben.
        wert:z=>{const v=z.u.zz&&z.u.zz[ci]; if(v==null)return null;
          const best=bahnBesteZeit(ci), diff=bahnSpanneAnzeige(v-best); return Math.round(diff*100)/100;},
        fmt:v=>v<=0.005?"Bestzeit":"+"+v.toFixed(2).replace(".",",")+" s",
        farbe:v=>v<=0.005?"var(--ok)":null}))),
      {id:"zeit", kopf:"Zeit", titel:"eigene Laufzeit, in der Zeit gemessen, die man zugesehen hat",
        wert:z=>bahnZeitAnzeige(z.u)!=null&&!z.u.raus?+bahnZeitAnzeige(z.u).toFixed(1):null,
        fmt:v=>bahnZeitText(v)},
      // "Stand" zeigte auf der Bahn den ZIELEINLAUF ("Ziel 3"). Bei gestaffeltem Start ist
      // das nicht der Rang (wer frueher losfaehrt, kommt frueher an) — dort steht deshalb
      // der Rang aus bahnRangliste, dieselbe Quelle wie HUD und Endstand.
      // "NICHT IM ZIEL" STATT "LÄUFT"/"FÄHRT" NACH SPIELENDE (Broadcast-Audit Runde 2,
      // Punkt 12, 30.09.): wer bei Schlusspfiff (`done`) weder im Ziel noch ausgeschieden
      // ist, hat das Zeitlimit erreicht — die Tabelle zeigte ihn bis dahin unveraendert
      // weiter "faehrt"/"laeuft", als liefe das Rennen noch.
      {id:"stand",kopf:"Stand", wert:z=>{
        if(z.u.raus)return "raus";
        if(BA().startAbstand){
          if(z.u.fertig==null)return done?"nicht im Ziel":((z.u.startT||0)>rennT?"Rampe":"fährt");
          return "Rang "+(bahnRangliste().reihe.findIndex(x=>x.id===z.u.id)+1);
        }
        return z.platz?"Ziel "+z.platz:(done?"nicht im Ziel":"läuft");},
        farbe:v=>v==="raus"||v==="nicht im Ziel"?"var(--crit)":(v.startsWith&&(v.startsWith("Ziel")||v.startsWith("Rang")))?"var(--ok)":null},
      {id:"eig",  kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}];
    return {namen:"Läufer", zeilen, spalten,
      sortierung:(a,b)=>((bahnZeit(a.u)??99)-(bahnZeit(b.u)??99))||(b.u.pos-a.u.pos),
      fuss:mitHindernissen?("„Ø"+hw.slice(0,4)+"\" ist die Zeit an den "+hw.toLowerCase()+
        "n selbst, gemittelt über alle bisher erreichten — unabhängig von der Zeit auf der freien Strecke."):""};
  }

  // STAFFEL (`staffel:true`): nur einer je Team laeuft gleichzeitig — die anderen fuenf
  // Spalten der Rennen-Vorlage passen deshalb nicht (kein individuelles Hindernis-Feld,
  // kein Windschatten-Anteil, der etwas ueber die STAFFEL aussagt). Eigene Spalten:
  // welcher Abschnitt, wie stand die eigene Etappe, wie viele Wechsel, wie viel dabei
  // verloren ging. `laufAnteil()` (oben) rechnet den Fortschritt im EIGENEN Abschnitt
  // bereits fuer die Kamera vor — hier wiederverwendet statt zweimal gebaut.
  function WERTUNG_STAFFEL(art){
    // Rang je Zeile EINMAL je Render mitgeben (staffelEtappenRaenge oben), statt ihn in
    // der Stand-Spalte fuer jede der zwoelf Zeilen neu aus bahnRangliste() zu suchen.
    const zeilen=()=>{
      const {raenge,von}=staffelEtappenRaenge();
      return LAEUFER.map(u=>({n:u.n,side:u.seite,raus:false,eig:u.eig,u,rang:raenge.get(u.id)??null,gelaufen:von}));
    };
    return {namen:"Läufer", zeilen, sortierung:(a,b)=>(a.u.bein??0)-(b.u.bein??0),
      spalten:[
        // "Bein" hiess diese Spalte bis 13.10. (1:1 von "Leg" uebersetzt, Chris' Feedback
        // Punkt 11, chris-feedback-breite-runde-13-10.md) — jetzt "Abschnitt", wie ueberall
        // sonst im Projekt (s. "Etappe"/"Abschnitt" auf der Spieltags-Buehne).
        {id:"bein", kopf:"Abschnitt", titel:"welcher Streckenabschnitt (1 von "+(art.jeSeite||6)+")", wert:z=>z.u.bein!=null?String(z.u.bein+1):null},
        // Beide Zeitspalten in ECHTEN Sekunden, nicht in Simulationssekunden (13.09.,
        // s. bahnRealSek oben) — vorher stand hier "1.8 s" fuer eine Etappe, die der
        // Zuschauer 25,7 Sekunden lang sieht. `wert` traegt weiterhin eine Zahl (die
        // Sortierung der Spalte haengt daran), nur eben die umgerechnete.
        {id:"etappe",kopf:"Etappe", titel:"Zeit für den eigenen Abschnitt",
          wert:z=>z.u.etappenZeit!=null?+bahnRealSek(z.u.etappenZeit).toFixed(1):null, fmt:bahnZeitText},
        {id:"wechs",kopf:"Wechs", titel:"Übergaben, an denen beteiligt", wert:z=>z.u.wechselN||null},
        {id:"verl", kopf:"Verl", titel:"bei Übergaben verlorene Zeit",
          wert:z=>z.u.wechselKonto<0?+bahnRealSek(-z.u.wechselKonto).toFixed(1):null, fmt:bahnZeitText},
        {id:"patz", kopf:"Patz", titel:"gestürzt oder Übergabe verpatzt", wert:z=>z.u.gestolpert||null},
        {id:"weit", kopf:"Weit", titel:"Fortschritt im eigenen Abschnitt", top:true,
          wert:z=>Math.round(laufAnteil(z.u)*100), fmt:v=>v+"%"},
        {id:"res",  kopf:"Pus", titel:"Puste — der disziplineigene Kraftvorrat aus STEHEN und ROBUST, NICHT die Saison-Fatigue. Wer einbricht, wird langsamer und kann sich wieder fangen.", wert:z=>z.u.leer?"leer":Math.round(z.u.reserve/Math.max(1,z.u.reserveMax)*100)+"%",
          farbe:v=>v==="leer"?"var(--crit)":null},
        {id:"team", kopf:"Team", titel:"Team-Zielzeit (alle Läufer gleich)",
          wert:z=>z.u.fertig!=null?+bahnRealSek(z.u.fertig).toFixed(1):null, fmt:fmtRealZielzeit},
        // STAND = LAUFENDER RANG (22.09., s. staffelEtappenRaenge): wer seine Etappe hinter
        // sich hat, steht hier nicht mehr als "uebergeben"/"Ziel", sondern mit seinem Rang
        // unter allen bisher gelaufenen Laeufern beider Seiten — "Rang 2/7" heisst: zweit-
        // schnellste von sieben bisher beendeten Etappen. Der Nenner waechst mit jeder
        // Uebergabe; derselbe Rang steht am Ende im Endstand-Overlay. Rang 1 gruen, wie
        // vorher "Ziel" — die eine Zeile, die man im Vorbeischauen sucht.
        {id:"stand",kopf:"Stand", titel:"laufender Rang der Etappenleistung unter allen Läufern beider Teams, die ihre Etappe schon beendet haben (Rang / bisher gelaufen) — aktualisiert sich mit jeder weiteren Übergabe",
          wert:z=>z.rang!=null?"Rang "+z.rang+"/"+z.gelaufen:z.u.aktiv?"läuft":"wartet",
          farbe:v=>v.startsWith("Rang 1/")?"var(--ok)":null},
        {id:"eig",  kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„Etappe\" ist die Zeit für den eigenen Abschnitt, „Verl\" die dabei durch Übergaben verlorene Zeit. „Team\" ist die gemeinsame Zielzeit der ganzen Mannschaft (für alle sechs gleich). „Stand\" zeigt für jeden, der seine Etappe schon gelaufen ist, laufend seinen Rang unter allen bisher gelaufenen Läufern beider Teams — dieselbe Rangfolge, die am Ende im Endstand steht."};
  }

  // WELLE 2 (wertungstabelle-je-disziplin-plan-05-09.md Abschnitt 5, PM-Briefing
  // 06.09. Abschnitt 2a): Hockey unter Basketball-Woertern war Chris' konkreter Fund —
  // Reb=Abpraller, Blk=Blocks UND Torwart-Paraden GLEICHZEITIG (beide fsZuege-Ereignis
  // "block", s. loeseHockeySchuss/fsBisher), Strafminuten/Checks nirgends sichtbar, kein
  // eigenes Torwart-Feld. Liest NICHT mehr ueber fsBisher()/das Ereignisprotokoll (das
  // kennt weder "check" noch "strafe" noch Torwart-Felder, s. dortiger Kommentar), sondern
  // DIREKT an der Einheit — spoilerfrei, weil Hockey seit der Live-Migration ohnehin den
  // Live-Motor faehrt (Plan Abschnitt 1.4: "die Einheitenfelder sind kein Spoiler mehr").
  // Skater- und Torwart-Spalten stehen NEBENEINANDER in derselben Tabelle (eine Zeile pro
  // Spieler, ein fester Spaltensatz je Tabelle — anders kann der generische Renderer keine
  // Spalten je Zeile umschalten): ein Skater zeigt bei Par/GT/Fg% "—", der Torwart bei
  // Sch/Sch%/Puck/Blk/Chk/Abpr/Str "—" (die Felder bleiben bei ihm ohnehin auf 0, s.
  // Einheiten-Grundfelder Z. ~5416/5429).
  // HOCKEY-SHOOTOUT (29.11.): Live-Tabelle und Endstand. Jede Zahl aus HS.zahl (dieselben Zaehler wie der Spielerwert, gezeigt =
  // gebucht); „Imp“ ist feldspielWert (hsWert).
  function WERTUNG_HOCKEY_SHOOTOUT(){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,torwart:!!u.torwart,
      z:HS.zahl.get(u)||{},imp:feldspielWert(u,"hockey")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"rol", kopf:"Rolle", titel:"S = Schütze, T = Torwart (schießt nicht)", wert:z=>z.torwart?"T":(z.z.twSchuesse?"S/T":"S")},
        {id:"tore", kopf:"Tore", top:true, wert:z=>z.torwart?null:(z.z.tore||0)},
        {id:"sch", kopf:"Sch", titel:"Schüsse (jeder Puck ein Schuss)", wert:z=>z.torwart?null:(z.z.schuesse||null)},
        {id:"xg", kopf:"xG", top:true, titel:"Schussqualität: Summe der Torchancen gegen einen mittleren Torwart", wert:z=>z.torwart?null:(z.z.xg||null), fmt:v=>v.toFixed(1)},
        {id:"dir", kopf:"Dir", titel:"Direktschüsse (Schlagschuss vom Puck weg, Nebenweg)", wert:z=>z.torwart?null:(z.z.direkt||null)},
        {id:"par", kopf:"Par", titel:"Paraden", wert:z=>z.z.twSchuesse?(z.z.saves||0):null},
        {id:"gt", kopf:"GT", titel:"Gegentore", wert:z=>z.z.twSchuesse?(z.z.gegentore||0):null},
        {id:"fgp", kopf:"Fg%", titel:"Fangquote: Paraden / Schüsse aufs Tor", wert:z=>{ const a=(z.z.saves||0)+(z.z.gegentore||0); return a?Math.round((z.z.saves||0)/a*100):null; }, fmt:v=>v+"%"},
        {id:"imp", kopf:"Imp", titel:"Spielerwert der Buchung: Schütze ¼ Tore + ¾ xG; Torwart Basis + verhinderte Tore", wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Shootout: jeder Schütze hat 20 s, jeder Puck ist ein Schuss und ein Tor zählt 1 (keine Distanzpunkte). „Imp“ = ¼ Tore + ¾ Schussqualität (xG); beim Torwart Basis + verhinderte Tore (¼ tatsächlich, ¾ Erwartung aus seiner Güte)."};
  }
  function WERTUNG_HOCKEY(art){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,
      u,torwart:!!u.torwart,imp:feldspielWert(u,"hockey")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"tore", kopf:"Tore", top:true, wert:z=>z.u.punkte||null},
        {id:"ass",  kopf:"Ass",  titel:"Vorlagen (erste und zweite zusammen)", wert:z=>z.u.assists||null},
        {id:"sch",  kopf:"Sch",  titel:"Schüsse aufs Tor", wert:z=>z.u.feldwuerfe||null},
        {id:"schp", kopf:"Sch%", titel:"Anteil der Schüsse, die reingingen",
          wert:z=>z.u.feldwuerfe?Math.round(z.u.feldwuerfeTreffer/z.u.feldwuerfe*100):null, fmt:v=>v+"%"},
        {id:"puck", kopf:"Puck", titel:"eroberte lose Pucks (Steals)", wert:z=>z.u.steals||null},
        {id:"blk",  kopf:"Blk",  titel:"geblockte gegnerische Schüsse (nicht die Torwart-Paraden — die stehen unter Par)",
          wert:z=>z.torwart?null:z.u.bloecke||null},
        {id:"chk",  kopf:"Chk",  titel:"Bodychecks", wert:z=>z.torwart?null:z.u.checks||null},
        // HOCKEY-ROLLEN (28.11.): die Rolle und der Spielerwert getrennt nach Offensive und Abwehr (hkWertTeile -- dieselbe
        // Rechnung, die feldspielWert bucht: O + D - Abzuege = Imp). Nur mit der Regel "rollen".
        ...(hkR?[
          {id:"rol", kopf:"Rolle", titel:"Rolle: O = Scorer, P = Playmaker, D = Defensive, T = Torwart",
            wert:z=>z.torwart?"T":((hkRolleRoh(z.u)||{}).marke||null)},
          {id:"xgv", kopf:"xGV", top:true, titel:"verhinderte erwartete Tore: um wie viel er die Torchance gegnerischer Schüsse gesenkt hat (Störung, Schusslinie, Block), auch wenn der Schuss fiel",
            wert:z=>{ const t=hkWertTeile(z.u); return t&&t.xgv>0.005?t.xgv:null; }, fmt:v=>v.toFixed(2)},
          {id:"off", kopf:"O", titel:"Offensiv-Anteil am Imp (Tore, erwartete Tore, erwartete Vorlagen, Schüsse, Abpraller)",
            wert:z=>{ const t=hkWertTeile(z.u); return t?t.off:null; }, fmt:v=>v.toFixed(1)},
          {id:"def", kopf:"D", top:true, titel:"Abwehr-Anteil am Imp (xGV, Blocks, eroberte Pucks, Checks)",
            wert:z=>{ const t=hkWertTeile(z.u); return t?t.def:null; }, fmt:v=>v.toFixed(1)}]:[]),
        // PUSTE. Zwei Spalten, weil eine nicht reicht: ohne den TIEFSTEN Stand sieht ein
        // Spieler, der einmal leer war und sich in der Drittelpause wieder gefangen hat,
        // am Ende aus wie einer, der nie an seine Grenze kam — und genau dieser Unterschied
        // ist das, was Chris sehen will („manche laufen aus und muessen kurz regenerieren,
        // manche schaffen den kompletten Spieltag").
        {id:"pus",  kopf:"Pus",  titel:"Puste am Spielende — ein disziplineigener Kraftvorrat aus AUSDAUER, NICHT die Saison-Fatigue",
          wert:z=>z.u.pusteMax?Math.round(z.u.puste/z.u.pusteMax*100):null, fmt:v=>v+"%",
          farbe:v=>v<=0?"var(--crit)":v<20?"var(--warn)":null},
        {id:"tief", kopf:"Tief", titel:"tiefster Puste-Stand des Spiels — wer hier bei 0 steht, war einmal vollständig leer",
          wert:z=>z.u.pusteMax?Math.round(z.u.pusteMin/z.u.pusteMax*100):null, fmt:v=>v+"%",
          farbe:v=>v<=0?"var(--crit)":v<20?"var(--warn)":null},
        {id:"abpr", kopf:"Abpr", titel:"gewonnene lose Pucks nach einem Abpraller", wert:z=>z.u.rebounds||null},
        {id:"str",  kopf:"Str",  titel:"Strafminuten", wert:z=>z.torwart?null:z.u.strafminuten||null},
        {id:"par",  kopf:"Par",  titel:"Paraden (nur Torwart)", wert:z=>z.torwart?(z.u.saves||null):null},
        {id:"gt",   kopf:"GT",   titel:"Gegentore (nur Torwart)", wert:z=>z.torwart?(z.u.gegentore||null):null},
        {id:"fgp",  kopf:"Fg%",  titel:"Fangquote — Paraden / (Paraden + Gegentore), nur Torwart",
          wert:z=>z.torwart&&(z.u.saves+z.u.gegentore)?Math.round(z.u.saves/(z.u.saves+z.u.gegentore)*100):null, fmt:v=>v+"%"},
        {id:"imp",  kopf:"Imp",  titel:"Kompositwert — exakt der Wert aus MOTOREN.hockey.wert() (feldspielWert), beim Torwart über GSAA",
          wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„Blk\" zählt nur echte Schussblocks von Feldspielern, nicht die Torwart-Paraden — die stehen unter „Par\". „Abpr\" ist ein gewonnener loser Puck nach einem Abpraller, „Puck\" ein direkt erobert. Der Torwart zeigt statt der Feldspieler-Spalten „Par\"/„GT\"/„Fg%\" — seine Fangquote gegen die eigene Liga. „Imp\" ist derselbe Wert, den auch die Rangtreue-Messung benutzt."
        +(hkR?" „Rolle\": O Scorer, P Playmaker, D Defensive, T Torwart. „O\" und „D\" teilen den Imp in Offensive und Abwehr (Strafen und Puckverluste gehen ab); „xGV\" sind die verhinderten erwarteten Tore — jede Störung, jede Schusslinie und jede Block-Chance zählt leise mit, auch wenn der Schuss fällt.":"")};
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

  // RENNPLAN-ANSAGE, Bedienzustand: welcher EIGENE Laeufer gerade fuer eine Ansage
  // ausgewaehlt ist (u.id) — oder null. Reine Anzeigegroesse: die Simulation liest sie
  // nirgends, ein Rennen ohne Eingriff laeuft damit Tick fuer Tick wie vorher.
  let bahnWahl=null;

  // ZEITFAHREN-FOKUS, Bedienzustand (Recherche zeitfahren-06-09.md Abschnitt 4.3): welcher
  // Laeufer (u.id, beide Seiten) gerade die Einzelkamera traegt — oder null (Feldansicht).
  // Getrennt von `bahnWahl` (Rennplan-Ansage, nur eigene Laeufer): hier geht es ums
  // ZUSCHAUEN, nicht ums Eingreifen, deshalb sind beide Seiten waehlbar. Reine
  // Anzeigegroesse wie `bahnWahl` — die Simulation liest sie nirgends.
  let bahnFokus=null;
  // AUTOMATISCHES DURCHSCHALTEN wie eine TV-Uebertragung (Fable-Entscheidung 4, Recherche
  // Abschnitt 6 Frage 4): Standard ist AN, sobald ein Zeitfahren startet — sobald der
  // fokussierte Laeufer im Ziel ist, springt die Kamera zum naechsten, der noch unterwegs
  // ist (Startreihenfolge). Ein Klick auf einen Laeufer (Roster-Leiste, ◀/▶) schaltet auf
  // manuell um; der "Auto"-Knopf nimmt es wieder auf.
  let bahnFokusAuto=true;

  // ===================================================================================
  // KAMERA. Chris: "man kann ja auch raus zoomen oder rein zoomen und dann die ganze
  // strecke sehen ... die spieler werden in eine lane geforced wo man mehr miteinander
  // interagieren muss". Bahnwechsel, Windschatten und Rempler GIBT es schon (oben) —
  // was fehlte, war, sie zu SEHEN: bisher stand jeder Laeufer, egal wie eng das Feld
  // beieinander lag, ueber die volle Canvasbreite verteilt, weil die Position 0..1 immer
  // stur auf die volle Breite gestreckt wurde. Ein enges Feld sah dann aus wie ein weites.
  //
  // Die Kamera folgt stattdessen dem, was gerade zaehlt: dem Feld der noch Laufenden.
  // Eng beieinander (Start, Verfolgung im Windschatten) -> nah heran, man sieht Rempler
  // und Spurwechsel im Detail. Auseinandergezogen (nach einem Ausreisser) -> weiter weg,
  // man sieht die ganze Strecke wieder. Kein Regler, keine Handarbeit: die Zoomstufe IST
  // die Distanz zwischen Erstem und Letztem, mit etwas Polster vor und hinter dem Feld,
  // damit das naechste Hindernis schon ins Bild ragt statt ueberraschend aufzutauchen.
  let cam={zoom:1,cx:0.5};
  // ZEITFAHREN-SEITENANSICHT (16.11., Task #155): nur wenn zfSeite() wahr ist (Zeitfahren MIT sichtbarer
  // Kulisse), bekommt die Strecke links einen breiteren Rand (Startrampe mit Warteschlange) und rechts
  // einen Zielraum fuer die Eingelaufenen. Jede andere Bahn und jedes Zeitfahren ohne Kulisse
  // (Headless-Runner) bleibt bei 80/90 px, also Zeichen fuer Zeichen wie vorher.
  const ZF_RAND_L=190, ZF_RAND_R=140;
  const camRandL=()=>zfSeite()?ZF_RAND_L:80;
  const camStrecke=()=>W-(zfSeite()?ZF_RAND_L+ZF_RAND_R:170);
  function camView(){
    const strecke=camStrecke(), viewW=strecke/cam.zoom;
    const links=Math.max(0,Math.min(strecke-viewW,cam.cx*strecke-viewW/2));
    return {strecke,viewW,links};
  }
  // posFrac: Rennposition 0..1 -> Bildschirm-X unter der aktuellen Kamera.
  const camX=(posFrac)=>{const v=camView();return camRandL()+(posFrac*v.strecke-v.links)*cam.zoom;};

  // ===================== DIE WAND (Climbing-Neubau PR 1, 24.09.) =====================
  // Chris, 22.09., woertlich: "climbing ist total falsch geworden, das ist ja n
  // hindernislauf soll aber echtes indoor klettern darstellen". Diese PR haengt kein neues
  // Rezept und keine neue Wertung an -- rein die BILDSCHIRM-ABBILDUNG dreht sich um 90 Grad,
  // exakt wie `laeuferXY()`s bestehende istOval()/istRoute()-Zweige es fuer Staffel/Takeshi
  // schon vormachen (s. docs/design/climbing-neukonzept-22-09.md Abschnitt 5.2 und
  // docs/design/climbing-opus-gegencheck-24-09.md Abschnitt 3.6/5). `u.pos` bleibt 0..1
  // entlang der Route, `cam.zoom`/`cam.cx` bleiben dieselben zwei Zahlen, die kameraUpdate()
  // schon fuer JEDE gerade Bahn pflegt (die Zoom-Formel dort haengt nur an posFrac-Minima/
  // -Maxima, nie an einer Bildachse) -- camY() ist wortwoertlich camX(), nur mit H statt W
  // und gespiegelt (0 = Wandfuss = UNTEN im Bild, 1 = Top-out = OBEN im Bild, weil Klettern
  // nach oben geht, Bildschirm-Y aber nach unten waechst).
  // QA 16.11. (Fix-Paket C): H-170 setzte das Top-out bei y=80 -- der Fuehrende samt Namensschild
  // (~25px darueber) verschwand unter dem Spiel-Anzeige-Balken (Unterkante ~69px). 34px weniger
  // Wandhoehe schieben Top-out nach y=114; Wandfuss (H-90) bleibt. Reine Abbildung auf den
  // Bildschirm, u.pos (0..1) und Wertung unberuehrt.
  const camHoehe=()=>H-204;
  function camViewV(){
    const hoehe=camHoehe(), viewH=hoehe/cam.zoom;
    const oben=Math.max(0,Math.min(hoehe-viewH,cam.cx*hoehe-viewH/2));
    return {hoehe,viewH,oben};
  }
  // posFrac: Kletterhoehe 0..1 -> Bildschirm-Y unter der aktuellen Kamera.
  const camY=(posFrac)=>{const v=camViewV(); return (H-90)-((posFrac*v.hoehe-v.oben)*cam.zoom);};
  // istWand(): dieselbe Weiche wie istOval()/istRoute() (naechste Zeilen), nur auf das
  // bestehende, seit 14.09. rein deskriptive `BAHN_ART.climbing.climbing`-Feld gegated --
  // kein neues Feld noetig, jede andere Bahn liest hier `undefined`.
  const istWand=()=>!!BA().climbing;
  // Zwoelf Routen nebeneinander statt zwoelf Bahnen uebereinander: dieselbe Idee wie
  // bahnY(b) (naechste Definitionen unten), nur quer -- Route b liegt bei ihrem eigenen
  // Bildschirm-X, ueber die volle Breite verteilt.
  const wandX=(b)=>{const links=W*0.12,rechts=W*0.90; return links+(rechts-links)*((b+0.5)/BAHNEN_N());};

  // ===================== DIE ROUTE DURCH MIDORIYAMA =====================
  // Chris am 06.09.: "bei takeshi haette ich mir so eine fortlaufende route gewuenscht
  // die nicht so arena maessig aussieht sondern so schlamm, dann irgendwelche hindernisse
  // wo man drueber balancieren muss bis zum schloss" — und dazu: "das soll nicht alles
  // Schlamm sein! ... forsche nach was Takeshi's Castle als Serie immer so geboten hat".
  // Recherche und Entwurf: docs/design/takeshi-schlammroute-plan-06-09.md.
  //
  // DIE SIMULATION BLEIBT EINDIMENSIONAL. `u.pos` ist weiter 0..1, `u.bahnZ` weiter die
  // Spur — es aendert sich einzig die ABBILDUNG auf den Bildschirm: statt `x = pos *
  // Breite` liegt der Laeufer auf einer Catmull-Rom-Kurve durch die Wegpunkte in
  // `BAHN_ART.route`, quer dazu versetzt nach seiner Spur. Deshalb ist die ganze Route
  // rho-neutral, bevor man sie misst: kein Leser von camX/bahnY sitzt in stepSpurt.
  //
  // Die Tabelle wird je (W, H, route) einmal gebaut und nach Bogenlaenge parametrisiert,
  // damit `s` gleichmaessig ueber die Strecke laeuft und nicht ueber den Kurvenparameter
  // (sonst waeren die Laeufer in engen Kurven langsamer als auf den Geraden).
  let routeCache=null;
  // WALDCACHE (Task #9, Takeshi-Performance-Diagnose, 13.10.): die Waldpunkte unten
  // (bodenTakeshiRoute) haengen AUSSCHLIESSLICH an `R`(=routeTabelle()) und `breite` ab —
  // beide sind je Rennen fest, wie `routeCache` selbst. Vorher wurde die 130-Punkte-
  // Kandidatenliste MIT ihren je bis zu 260 `nahe()`-Abstandsmessungen (O(130*|R.pts|))
  // bei JEDEM draw()-Aufruf (also jedem Frame, nicht nur jedem Tick) komplett neu
  // berechnet, obwohl das Ergebnis zwischen zwei Frames nie wechselt. CPU-Profil (s.
  // docs/design/takeshi-performance-diagnose-13-10.md) wies `nahe()` als teuersten
  // Einzelposten im Takeshi-Draw aus. Gleiches Cache-Muster wie `routeCache`: gueltig
  // nur solange dieselbe Routen-Tabelle (`R`) UND dieselbe `breite` gelten.
  let waldCache=null;
  function routeTabelle(){
    const A=BA(); if(!A.route)return null;
    if(routeCache&&routeCache.W===W&&routeCache.H===H&&routeCache.src===A.route)return routeCache;
    const P=A.route.map(([fx,fy])=>({x:fx*W,y:fy*H}));
    const at=(i)=>P[Math.max(0,Math.min(P.length-1,i))];
    const pts=[];
    for(let i=0;i<P.length-1;i++){
      const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2);
      for(let k=0;k<24;k++){const t=k/24,t2=t*t,t3=t2*t;
        pts.push({x:0.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),
                  y:0.5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)});}
    }
    pts.push(P[P.length-1]);
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
    routeCache={W,H,src:A.route,pts,cum,len:cum[cum.length-1]}; return routeCache;
  }
  // s (Bogenlaenge 0..1) -> Weltpunkt, Tangente (tx,ty), Normale (nx,ny) -- IN EINER
  // Stuetzpunkt-/Bogenlaengen-Tabelle `R` ({pts,cum,len}). Herausgeloest aus `routeXY()`
  // (Hallenrunde-PR, Design-Dokument 7.2), damit die Hallenrunde (`hallenXY()`, s. dort)
  // dieselbe Bogenlaengen-Suche wiederverwendet statt einer zweiten, potenziell
  // abweichenden Kopie. Fuer Takeshi bitgleich, denn `routeXY(s)===tabelleXY(routeTabelle(),s)`
  // ist wortwoertlich derselbe Funktionskoerper. Binaersuche, ~8 Schritte bei 265 Stuetzpunkten.
  function tabelleXY(R,s){
    const d=Math.max(0,Math.min(1,s))*R.len;
    let lo=0,hi=R.cum.length-1; while(hi-lo>1){const m=(lo+hi)>>1; if(R.cum[m]<=d)lo=m; else hi=m;}
    const a=R.pts[lo], b=R.pts[hi], seg=(R.cum[hi]-R.cum[lo])||1, t=(d-R.cum[lo])/seg;
    let tx=b.x-a.x, ty=b.y-a.y; const l=Math.hypot(tx,ty)||1; tx/=l; ty/=l;
    return {x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t, tx,ty, nx:-ty, ny:tx};
  }
  function routeXY(s){ return tabelleXY(routeTabelle(),s); }
  // EINE Weiche fuer den ganzen Zeichenpfad. Der Prototyp hatte hier zwei (bodenSpurt
  // wich nur bei geladener Kachel aus, laeuferXY bei jedem `route`-Feld) — fehlte die
  // Kachel, stuenden die Laeufer auf der Route und der Boden zeigte die alte Bahn.
  // bodenTakeshiRoute hat fuer jede Kachel eine Farbfassung (M(name,farbe)) und braucht
  // die Bahn als Rueckfall nicht.
  const istRoute=()=>!!BA().route;
  // HYROX-HALLE (Hallenrunde-PR, Design-Dokument Abschnitt 7.1): dieselbe Weiche-Idee wie
  // istRoute()/istWand() -- wahr nur in einem aktiven Hyrox-Rennen MIT gebauter Wegtabelle
  // (HYROX_WEG, s. baueHyroxWeg()) UND solange die QA-Ansicht nicht ausdruecklich auf die
  // alte gerade Bahn zurueckgeschaltet ist (BAHN_FLAGS.hyroxAnsicht==="bahn", nur fuer
  // Vorher-/Nachher-Screenshots). Bleibt in Stufe 1 (dieser Commit) IMMER false, weil
  // HYROX_WEG erst mit der Hallenrunde gebaut wird -- der Fahrplan laeuft bis dahin auf der
  // 1-D-Fassung (HYROX_WEG_BAHN, s. baueHyroxStationen()).
  const istHyroxHalle=()=>bahnHyroxAktiv&&!!HYROX_WEG&&BAHN_FLAGS.hyroxAnsicht!=="bahn";
  let camR={x:W/2,y:H/2};                       // Kameramitte in WELTkoordinaten (nur Route)
  const weltZuSchirm=(wx,wy)=>({x:(wx-camR.x)*cam.zoom+W/2, y:(wy-camR.y)*cam.zoom+H/2});
  // ===================== OVAL DER STAFFEL =====================
  // Chris (06.09.), woertlich: "staffel findet in einem groesseren oval statt! und
  // die uebergabe ist IMMER an der ziel linie also nach einer gesamten runde ...
  // aber auf jeden fall OVAL und man sieht dann immer nur die aktuellen spieler
  // und die kommenden warten dann an der ziellinie". Recherche und Herleitung:
  // docs/design/staffel-oval-broadcast-hud-recherche-06-09.md, Abschnitt 2.
  //
  // DIE SIMULATION BLEIBT EINDIMENSIONAL, GENAU WIE BEI DER TAKESHI-ROUTE OBEN.
  // `u.pos` ist weiter 0..1 ueber das GANZE Rennen, `beinVon`/`beinBis` bleiben
  // 1/n-Abschnitte, der Wechsel- und der Zielcheck (weiter unten in stepSpurt)
  // lesen unveraendert `u.beinBis<1`/`u.pos>=1`. Es aendert sich einzig die
  // ABBILDUNG auf den Bildschirm: `laufAnteil(u)` — die Groesse, auf der Tempo,
  // Kurve und Ermuedung ohnehin schon rechnen (s. dort) — wird zum Winkel auf
  // einer Ellipse statt zu camX(u.pos). Weil `laufAnteil` bei JEDEM Beinwechsel
  // wieder bei 0 beginnt (u.pos===u.beinVon), ist jede Runde ein voller Umlauf,
  // und die Uebergabe liegt immer am selben Punkt — der Ziellinie, Winkel -90°.
  // Kein Leser von `laufAnteil`/`u.pos` sitzt hier: reine Zeichenfunktion, exakt
  // wie `ovalXY()` im Recherche-Dokument Abschnitt 2.3 vorschlaegt.
  //
  // ===== UEBERARBEITUNG 13.09. — Chris, woertlich, nach dem ersten Live-Rennen: =====
  // "da war ja das alte oval deutlich huebscher was wir hatten, bitte anpassen das sieht
  // haesslich aus ... das oval muss groesser werden damit nicht staendig ueberrundet wird!"
  //
  // WAS AM ALTEN BILD FALSCH WAR, an einem echten Stadion nachgesehen (Quellen unten):
  //
  //  1. EINE ELLIPSE IST KEINE LAUFBAHN. Eine 400-m-Bahn ist eine STADIONFORM: zwei
  //     Geraden von je 84,39 m und zwei HALBKREISE (Innenradius 36,5 m) — nicht eine
  //     durchgehend gekruemmte Ellipse. Das Auge kennt den Unterschied sofort; der alte
  //     Ring las sich als Reifen, nicht als Bahn. Quelle: World Athletics, Track and
  //     Field Facilities Manual 2019, "400 Metre Standard Track, Marking Plan", und
  //     dimensions.com/element/track-and-field-400m-running-track (Gesamtmass 176,91 m x
  //     92,52 m, Gerade 84,39 m, Innenradius 36,5 m, Bahnbreite 1,22 m).
  //
  //  2. DIE BAHNEN LIEFEN INEINANDER. Der alte Code zog alle Bahngrenzen als konzentrische
  //     Ellipsen mit DEMSELBEN OVAL_RX und nur verschiedenem Radius in y. Das ist keine
  //     Parallelkurve: an den beiden Scheiteln links und rechts (3 und 9 Uhr) fiel der
  //     Bahnabstand auf NULL, die Linien klebten dort aufeinander und faecherten oben und
  //     unten wieder auf. Auf dem Vorher-Bild ist genau das der haessliche Teil. Bei der
  //     Stadionform ist der Parallelversatz dagegen trivial und exakt: eine Stadionform um
  //     d nach aussen versetzt ist wieder eine Stadionform mit gleicher Geradenlaenge und
  //     Radius r+d. Der Bahnabstand ist damit ueberall gleich — wie auf einer echten Bahn.
  //
  //  3. DAS SEITENVERHAELTNIS. Alt: RX/RY = 478/141 = 3,4:1. Eine echte Bahn ist
  //     176,91/92,52 = 1,91:1. Ein Bild mit 3,4:1 ist keine Bahn von oben, das ist eine
  //     plattgedrueckte Bahn. 1,91:1 passt bei 1240x470 aber nicht hinein (die Bahn waere
  //     nur 650 px breit und liesse links und rechts die halbe Leinwand leer).
  //     AUFLOESUNG, UND ZWAR DIE REALISTISCHE: eine Uebertragung zeigt die Bahn NIE
  //     unverzerrt von senkrecht oben, sondern von einer erhoehten Kamera — und die
  //     staucht die Tiefenachse. Wir zeichnen deshalb die ECHTEN Proportionen und stauchen
  //     y um OVAL_STAUCH=0,57, was einem Kamerawinkel von rund 35 Grad entspricht
  //     (sin 35 Grad = 0,57). Das ist dieselbe Verkuerzung, die man auf jedem
  //     Stadion-Weitwinkel sieht, statt einer frei erfundenen Ellipse.
  //
  //  4. FARBE. #8a4a32 ist ein stumpfes Braun. Wettkampfbahnen sind Ziegelrot (Mondo,
  //     Tokio 2020 und alle Spiele davor; Paris 2024 erstmals Violett — s.
  //     olympics.com/en/news/paris-2024-olympic-paralympic-athletics-mondo-purple-track).
  //     Wir bleiben beim klassischen Ziegelrot, aber gesaettigt statt schlammig, mit
  //     hellerem Randstein (der weisse Innenbord ist auf jedem Bild das Erste, was die
  //     Bahn vom Innenraum trennt) und einem dunkleren Innenfeld.
  //
  //  5. KEINE MARKIERUNGEN. Eine echte Staffelbahn traegt an jeder Wechselzone
  //     Dreiecke in der Bahnmitte (30-m-Zone seit 2018, World Athletics). Die zeichnen wir
  //     jetzt — sie sagen dem Zuschauer ausserdem, WO der naechste Wechsel faellt.
  //
  // WIEVIEL GROESSER: halbe Breite von 478 auf 560 px (Bahn 1120 statt 957 px breit), die
  // Hoehe ist durch das Broadcast-HUD oben (#bahnHud, top:15% = y 70..116) und den
  // Leinwandrand unten gedeckelt — mehr als +-167 px um die Mitte geht nicht, ohne unter
  // das HUD zu laufen. Der spuerbare Gewinn kommt darum aus der Breite UND daraus, dass
  // die Laeufer nicht mehr sechsmal, sondern dreimal herumlaufen (s. OVAL_RUNDEN unten).
  //
  // Reine Zeichengeometrie: keine dieser Konstanten wird von tempoVon()/stepSpurt()/
  // MOTOREN.staffel.wert() gelesen. Rangtreue bit-identisch, s. PR-Beschreibung.
  const OVAL_CX=W/2, OVAL_CY=H*0.615;
  const OVAL_STAUCH=0.57;                      // Kameraverkuerzung der Tiefenachse, s. Punkt 3
  const OVAL_HL=263;                           // halbe Geradenlaenge (= 84,39 m massstaeblich)
  const OVAL_R_AUSSEN=288;                     // Aussenradius der Kurve (= 92,52/2 m), 263/288 = 0,913 wie real
  const OVAL_BAHN_ABSTAND=26;                  // Bahnbreite in Zeichen-Einheiten, s. Kommentar an OVAL_BAHNEN
  // WIEVIELE BAHNEN GEZEICHNET WERDEN. Mechanisch laufen genau zwei Mannschaften
  // (`bahnenFest:2`, BAHNEN_N()===2) — eine Bahn, auf der nur zwei Spuren liegen, sieht
  // aber nicht aus wie ein Stadion, sondern wie eine Radrennbahn. Ein echter Wettkampf
  // hat acht. Wir zeichnen SECHS und setzen die beiden Mannschaften auf die Spuren 2 und 3
  // (nebeneinander, mittig) — rein praesentational, `u.bahnZ` bleibt 0/1 und wird beim
  // Zeichnen nur verschoben. Die echte Bahnbreite (1,22 m von 46,26 m Aussenradius, also
  // 2,6 % davon) waere bei unserem Massstab 7,7 px und die beiden Laeufer damit auf den
  // Geraden nur 4 px auseinander — unter 32-px-Figuren unsichtbar. 26 px ueberzeichnet die
  // Bahnbreite bewusst um gut das Dreifache, damit die zwei Mannschaften trennbar bleiben;
  // das ist dieselbe Lesbarkeits-Ueberzeichnung wie bei den Spielfeldlinien im Feldspiel.
  const OVAL_BAHNEN=6;
  const OVAL_SPUR0=2;                          // auf welche gezeichnete Spur Mannschaft 0 gelegt wird
  const istOval=()=>!!BA().staffel;
  // WIE VIELE RUNDEN DAS GANZE RENNEN LANG SIND — der eigentliche Fund hinter Chris'
  // "damit nicht staendig ueberrundet wird" und "man weiss gar nicht wer fuehrt".
  //
  // ALT: `laufAnteil(u)` wurde zum Winkel. Das ist der Fortschritt IM EIGENEN ABSCHNITT und
  // faengt bei JEDEM Wechsel wieder bei 0 an — jedes Bein war damit eine volle Runde, das
  // Rennen sechs. Der Fehler daran ist nicht die Rundenzahl, sondern dass die Bildposition
  // dann NICHT MEHR SAGT, WER FUEHRT: uebergibt Mannschaft A an der Ziellinie, waehrend B
  // noch bei 90 % ihres Beins steht, springt A auf 0 Grad zurueck und steht sichtbar HINTER
  // B — obwohl A fuehrt. Weil die Uebergabe genau auf der Ziellinie liegt, passiert das bei
  // JEDEM Wechsel. Das ist das "staendige Ueberrunden", und es ist kein Ueberrunden,
  // sondern ein Anzeigefehler.
  //
  // NEU: der Winkel kommt aus dem GESAMTfortschritt `u.pos` (0..1 ueber das ganze Rennen),
  // mal OVAL_RUNDEN. Damit ist die Winkelreihenfolge beider Mannschaften ueber das ganze
  // Rennen dieselbe wie die Rennreihenfolge, solange der Rueckstand kleiner als eine Runde
  // ist — bei drei Runden also kleiner als ein Drittel des Rennens (rund 60 reale
  // Sekunden). Gemessener Zielabstand im Median: 1,05 Sim-s von 10,5, also ein Zehntel
  // davon. WER VORNE LAEUFT, FUEHRT — ab jetzt immer.
  //
  // WARUM DREI UND NICHT EINE: sechs Beine zu je einer halben Runde sind 6 x 200 m = 1200 m,
  // also die Staffel-Variante, die es wirklich gibt (4x200 m steht im Regelwerk von World
  // Athletics, en.wikipedia.org/wiki/4_%C3%97_200_metres_relay). Eine einzige Runde
  // (6 x 66 m) waere zwar noch eindeutiger, wuerde die Figuren aber auf ein Drittel des
  // bisherigen Tempos bremsen — und "sehr sehr statisch" ist genau der andere Punkt auf
  // Chris' Liste. Drei Runden halten rund 36 px/s Bildtempo (vorher 70, bei einer Runde
  // waeren es 12) und legen die Wechsel abwechselnd auf die Ziellinie (Beine 0/2/4) und auf
  // die Gegengerade (Beine 1/3/5) — zwei feste Wechselzonen, wie auf einer echten Bahn.
  //
  // UEBERHOLT 17.11. (Chris, woertlich: "bei staffel laufen die spieler auch immer nur eine halbe
  // runde das ist falsch, sondern jeder laeuft eine ganze runde!"): JEDES BEIN IST JETZT EINE GANZE
  // RUNDE (4x400-m-Muster), die Uebergabe liegt immer an der Ziellinie. Zweiter Befund dabei: die
  // Rundenzahl kam aus `BA().jeSeite` (immer 6) statt aus der echten Beinzahl -- bei k=4 (Pod/Liga)
  // waren die Beine damit 0,75 Runden lang, und die Wartenden standen ueber drei Kurvenpunkte verteilt.
  // Jetzt zaehlt `u.beineGesamt` (die echte Beinzahl der Seite, s. bauSpurt). Reine Anzeige: u.pos,
  // die Etappenzeiten und die Wertung lesen nichts davon.
  const OVAL_BEINE_JE_RUNDE=1;
  const OVAL_RUNDEN=(u)=>Math.max(1,((u&&u.beineGesamt)||BA().jeSeite||6)/OVAL_BEINE_JE_RUNDE);
  // Wie weit ist diese Mannschaft auf dem Oval — in Runden, ab der Ziellinie im
  // Uhrzeigersinn. Ganze Zahl = Ziellinie (oben, Mitte der Zielgeraden), x,5 = Gegengerade.
  const ovalAnteil=(u)=>u.pos*OVAL_RUNDEN(u);
  // EIN PUNKT AUF DER STADIONFORM. `anteil` 0..1 ist der Bruchteil EINER Runde ab der
  // Ziellinie (oben Mitte) im Uhrzeigersinn, `r` der Kurvenradius dieser Spur (vor der
  // Stauchung). Bogenlaengen-treu parametrisiert, damit ein Laeufer auf der Geraden und in
  // der Kurve dasselbe Tempo zeigt: Umfang = 4*HL + 2*PI*r, davon 4*HL auf den beiden
  // Geraden. Reihenfolge ab der Ziellinie: halbe Zielgerade nach rechts, Rechtskurve,
  // ganze Gegengerade nach links, Linkskurve, halbe Zielgerade zurueck zur Mitte.
  function bahnPunkt(anteil,r){
    const U=4*OVAL_HL+2*Math.PI*r;
    let s=(((anteil%1)+1)%1)*U;
    const ry=(dy)=>OVAL_CY+dy*OVAL_STAUCH;
    if(s<OVAL_HL)                 return {x:OVAL_CX+s, y:ry(-r)};
    s-=OVAL_HL;
    if(s<Math.PI*r){ const w=-Math.PI/2+s/r;
      return {x:OVAL_CX+OVAL_HL+Math.cos(w)*r, y:ry(Math.sin(w)*r)}; }
    s-=Math.PI*r;
    if(s<2*OVAL_HL)               return {x:OVAL_CX+OVAL_HL-s, y:ry(r)};
    s-=2*OVAL_HL;
    if(s<Math.PI*r){ const w=Math.PI/2+s/r;
      return {x:OVAL_CX-OVAL_HL+Math.cos(w)*r, y:ry(Math.sin(w)*r)}; }
    s-=Math.PI*r;
    return {x:OVAL_CX-OVAL_HL+s, y:ry(-r)};
  }
  // Radius der gezeichneten Spur `i` (0 = innen) in ihrer MITTE.
  const ovalSpurR=(i)=>OVAL_R_AUSSEN-(OVAL_BAHNEN-i-0.5)*OVAL_BAHN_ABSTAND;
  // DIESELBE Stadionform als Canvas-Pfad. Die zwei Halbkreise werden nach der Stauchung zu
  // Halb-ELLIPSEN mit rx=r, ry=r*OVAL_STAUCH — deckungsgleich mit bahnPunkt() oben, damit
  // Boden und Laeufer nie auseinanderlaufen. Die Stauchung steckt in den Radien und NICHT
  // in einem ctx.scale(), sonst wuerde sie die Linienstaerke mitverzerren.
  //
  // HAENGT NUR AN, oeffnet KEINEN neuen Pfad: der Belag wird als Flaeche zwischen zwei
  // Stadionformen gefuellt, und dafuer muessen beide Konturen im SELBEN Pfad liegen
  // (Fuellregel "evenodd" stanzt die innere dann heraus). Ein ctx.beginPath() hier haette
  // die erste Kontur jedes Mal weggeworfen — genau dieser Fehler hat beim ersten Anlauf
  // das Innenfeld ziegelrot und die Bahn gruen gefaerbt. Jeder Aufrufer setzt sein
  // ctx.beginPath() selbst.
  function bahnPfad(r){
    const ry=r*OVAL_STAUCH;
    ctx.moveTo(OVAL_CX-OVAL_HL,OVAL_CY-ry);
    ctx.lineTo(OVAL_CX+OVAL_HL,OVAL_CY-ry);
    ctx.ellipse(OVAL_CX+OVAL_HL,OVAL_CY,r,ry,0,-Math.PI/2,Math.PI/2);
    ctx.lineTo(OVAL_CX-OVAL_HL,OVAL_CY+ry);
    ctx.ellipse(OVAL_CX-OVAL_HL,OVAL_CY,r,ry,0,Math.PI/2,3*Math.PI/2);
    ctx.closePath();
  }
  // Liegt dieser Oval-Anteil an der Ziellinie (oben) oder auf der Gegengeraden (unten)?
  // Beides sind GERADEN, die Tangente ist dort also waagerecht und "quer zur Laufrichtung"
  // heisst an beiden Zonen schlicht: die Bildschirm-Y-Achse. Genau deshalb funktioniert die
  // Auffaecherung der Wartenden unten an beiden Wechselzonen mit derselben Rechnung.
  const ovalAmZiel=(anteil)=>{const f=(((anteil%1)+1)%1); return f<0.25||f>0.75;};
  // STAFFEL-UEBERGABE, REINE ANZEIGE (21.11., s. ovalPunkt): wer als NAECHSTER dran ist (Vordermann laeuft,
  // er selbst hat noch nicht uebernommen) steht an der Linie auf seiner Spur; wer gerade abgegeben hat, geht
  // von der Linie ins Innenfeld. Der Zeitpunkt der Uebergabe liegt in einer WeakMap NEBEN dem Laeufer
  // (kein neues Feld am Laeufer -> Wertungs-Fingerabdruck bleibt gleich). Nichts davon wird je geschrieben
  // ausser vom Anzeige-Schritt stepStaffel.
  const STAFFEL_WARTE_VORSPRUNG_PX=18;
  const STAFFEL_GEBER_ABGANG_S=1.2;
  const staffelUebergabeZeit=new WeakMap();
  let staffelSichtUhr=0;   // Zuschauer-Sekunden seit dem ersten Staffel-Schritt (waechst nur in stepStaffel)
  function staffelNaechsterAmStart(o){
    if(!BA().staffel||o.aktiv||o.fertig!=null||o.durch)return false;
    const vor=LAEUFER.find(q=>q.seite===o.seite&&q.bein===o.bein-1);
    return !!(vor&&vor.aktiv);
  }
  function ovalPunkt(u){
    const platz=rennFertig.indexOf(u);
    // GESTUERZTER/STOLPERNDER LAEUFER BLEIBT AUCH OPTISCH STEHEN (Chris' Meldung, s.
    // PR-Beschreibung). u.stolper ist bei der Staffel PHYSISCH (tempoVon() drosselt auf 35%
    // Tempo, s. dort — u.pos kriecht also waehrend eines Wechsels/Patzers trotzdem weiter,
    // genau das kostet ihn Zeit) UND zugleich schon heute das Signal fuer die "liegt"-Pose
    // (`down:u.stolper>0` in zeichneSpurt) — nur die POSITION folgte bisher weiter der
    // lebenden `u.pos`, die Figur "lag" also sichtbar und rutschte dabei ueber die Bahn.
    // `u.vizStolperAnteil` (ausschliesslich von stepStaffel geschrieben, s. dort) haelt den
    // Bahnpunkt beim Einsetzen des Stolperns fest; hier wird er nur GELESEN. Reine
    // Zeichenkorrektur: u.pos selbst, etappenZeit, bahnLeistung()/bahnRangliste() und
    // MOTOREN.staffel.wert() lesen `anteil` hier nicht mit und bleiben unveraendert.
    const anteil=(u.stolper>0 && u.vizStolperAnteil!=null)?u.vizStolperAnteil:ovalAnteil(u);
    // SPUR: mechanisch gibt es zwei (u.bahnZ 0/1), gezeichnet werden sechs — die beiden
    // Mannschaften liegen auf den mittleren Spuren OVAL_SPUR0 und OVAL_SPUR0+1. u.bahnZ
    // wird waehrend eines Bahnwechsels weich interpoliert und ist dann gebrochen; das
    // traegt sich hier unveraendert durch, der Laeufer wandert also weiterhin sichtbar
    // zwischen den Spuren statt zu springen.
    let bahnR=ovalSpurR(OVAL_SPUR0+u.bahnZ);
    let vx=0, vy=0;                            // Bildschirm-Versatz, nur fuer Wartende/Fertige
    if(platz>=0){
      // GANZE MANNSCHAFT IM ZIEL (Staffel wird als Team gewertet, s. stepSpurt): sie
      // bekommen alle dieselbe Zielzeit, stehen aber NICHT alle am selben Punkt — hier
      // stand bis zum Review 13.09. das Gegenteil ("alle sechs liegen auf u.pos=1"), und
      // das war seit der Umstellung auf den Gesamtfortschritt falsch.
      //
      // Nur der SCHLUSSLAEUFER laeuft bis `u.pos=1`. Die anderen fuenf behalten das `u.pos`
      // ihrer Uebergabe (`u.pos=u.beinBis` im Wechselzweig von stepStaffel) und bleiben
      // damit an der Wechselzone stehen, an der sie den Stab abgegeben haben. Bei sechs
      // Beinen sind das 1/6 ... 5/6, mal OVAL_RUNDEN=3 also abwechselnd halbe und ganze
      // Runden: nachgemessen liegen Bein 2, 4 und 6 an der Ziellinie und Bein 1, 3 und 5
      // auf der Gegengeraden — drei und drei, nicht sechs auf einem Punkt. Die Mannschaft
      // steht im Ziel also so verteilt, wie sie gelaufen ist.
      //
      // Ueberlagern koennen sich damit nur die drei je Zone, und dagegen faechert der
      // Versatz entlang der Tangente auf: an BEIDEN Zonen ist die waagerecht (beides sind
      // Geraden, s. ovalAmZiel), also entlang x, genau wie der camX-Zweig auf der Geraden.
      // Gemessen bleiben zwischen zwei Figuren derselben Zone 18 px.
      vx=12+platz*9;
    } else if(!u.aktiv && u.fertig==null){
      // WARTENDE STEHEN AN IHRER EIGENEN WECHSELZONE. u.pos steht fuer sie exakt auf einer
      // Beingrenze (`L.pos=L.beinVon` beim Aufstellen, `naechster.pos=u.beinBis` beim
      // Wechsel) — mal OVAL_RUNDEN ist das eine ganze Zahl (Ziellinie) oder x,5
      // (Gegengerade). Sie liegen also OHNE jede Sonderrechnung schon auf der richtigen
      // Zone, und zwar jetzt auf ZWEI Zonen verteilt statt alle sechs auf einem Haufen an
      // der Ziellinie — das war auf Chris' Bild der unleserliche Namensbrei.
      //
      // Gruppe = die Team-Kollegen an DERSELBEN Zone, nicht mehr alle Wartenden der
      // Mannschaft: sonst bekaeme ein Laeufer an der Gegengeraden einen Versatz, der fuer
      // die Warteschlange an der Ziellinie gedacht war.
      //
      // NACH ZONE, NICHT NACH u.pos (Review-Fund 13.09.). Der erste Anlauf gruppierte ueber
      // `Math.abs(o.pos-u.pos)<1e-6` — und traf damit NIE zu. Zwei Wartende an derselben
      // SICHTBAREN Zone haben verschiedene `u.pos`: `L.pos=L.beinVon=idx/6` unterscheidet
      // sich je Bein, und die Beine 0/2/4 landen nur deshalb am selben Bildpunkt, weil sie
      // sich um GANZE RUNDEN unterscheiden (anteil = pos*3 = 0 / 1 / 2). Die Gruppen waren
      // damit ausnahmslos einelementig, `idx` immer 0 und die Auffaecherung tot: drei
      // Laeufer standen auf der Gegengeraden auf demselben Pixel, zwei weitere an der
      // Ziellinie. Massgeblich ist die ZONE, und die sagt `ovalAmZiel()` — genau die
      // Funktion, die den Ganzzahl-/Halbrunden-Unterschied wegrechnet.
      const wartende=LAEUFER.filter(o=>o.seite===u.seite&&!o.aktiv&&o.fertig==null
          &&!staffelNaechsterAmStart(o)
          &&ovalAmZiel(ovalAnteil(o))===ovalAmZiel(anteil))
        .sort((a,b)=>(a.bein??0)-(b.bein??0));
      const idx=Math.max(0,wartende.indexOf(u));
      // SIE STEHEN IM INNENFELD, NICHT AUF DER BAHN. Umgesetzt ueber den RADIUS statt ueber
      // einen Pixel-Versatz: ein kleinerer Radius ist auf der Stadionform ueberall "weiter
      // innen", und beide Wechselzonen liegen auf einer GERADEN, wo ein kleinerer Radius
      // genau senkrecht von der Bahn wegfuehrt. Ein fester vy haette an der Ziellinie nach
      // innen und auf der Gegengeraden nach aussen gezeigt — oder umgekehrt.
      // WIE VIELE ES JE ZONE WIRKLICH SIND. Die Beine wechseln sich zwischen den zwei Zonen
      // ab (gerade Beine Ziellinie, ungerade Gegengerade), bei sechs je Seite also drei und
      // zwei — der Aktive faellt aus der Zaehlung, es warten hoechstens DREI an einer Zone.
      // `idx` laeuft damit 0..2 und der Radius ueber 106 / 76 / 46 px: drei klar getrennte
      // Ringe im Innenfeld. Nachgemessen (echtes Rennen im Browser, Position ueber
      // laeuferXY ausgelesen) stehen zwei Wartende derselben Zone 17,1 px auseinander
      // (30 px Radius mal OVAL_STAUCH), kein Paar naeher als 12 px — vorher lagen drei
      // Figuren auf der Gegengeraden und zwei an der Ziellinie auf DEMSELBEN Pixel.
      // Das `Math.max` darunter ist reine Absicherung und im Spiel nie
      // aktiv — es faengt ab, dass ein Radius je negativ wuerde (ab idx=4 taete er das, und
      // ein negativer Radius spiegelt den Punkt auf die andere Bahnseite, statt nur eng zu
      // werden). Kadergroessen sind 2/4/5/6 (s. season-discipline-schedule.ts), und in jeder
      // davon bleibt die groesste Zonengruppe bei drei.
      const rInnenkante=OVAL_R_AUSSEN-OVAL_BAHNEN*OVAL_BAHN_ABSTAND;
      // EINE WECHSELZONE (17.11., ganze Runde je Bein): jetzt warten bis zu fuenf je Mannschaft an
      // derselben Ziellinie. Sie stehen deshalb als kleiner Block je Mannschaft im Innenfeld: zwei
      // nebeneinander, bis zu drei Reihen (Radius 106/61/16), die Mannschaften nebeneinander (vx unten).
      const eineZone=OVAL_BEINE_JE_RUNDE===1;
      bahnR=eineZone
        ? Math.max(16,rInnenkante-26-Math.floor(Math.min(4,idx)/2)*45)
        : Math.max(16,rInnenkante-26-Math.min(4,idx)*30);
      // ZWEI WARTEBEREICHE STATT EINEM: ohne einen seitenfesten Horizontal-Schub staenden
      // die beiden Warteschlangen ineinander, denn an einer Wechselzone liegen die Spuren
      // beider Mannschaften senkrecht untereinander. Seite 0 links, Seite 1 rechts von der
      // Zonenmitte: zwei Wechselzonen nebeneinander, wie bei einer echten Staffel.
      vx=(u.seite===0?-1:1)*40;
      // VIER MANNSCHAFTEN / EINE ZONE (17.11.): je Mannschaft ein eigener Block an der Ziellinie,
      // mittig verteilt (150 px Abstand, im Duell +-80), darin zwei Laeufer nebeneinander (62 px),
      // damit sich Figuren und Namensschilder nicht decken.
      const seitenN=bahnSeitenN();
      if(eineZone)vx=(seitenN>2?(u.seite-(seitenN-1)/2)*150:(u.seite===0?-1:1)*80)+((Math.min(4,idx)%2)-0.5)*62;
      else if(seitenN>2)vx=(u.seite-(seitenN-1)/2)*52;
      // ANLAUF (stepStaffel, Ziel 6 M1/M2): der NAECHSTE in der Wartereihe (idx===0) zieht
      // sichtbar Richtung Bahn, sobald sein Vordermann sich der Wechselzone naehert.
      // u.vizAnlauf (0..1) schreibt ausschliesslich stepStaffel; hier wird es nur GELESEN,
      // um ihn aus dem Innenfeld auf SEINE Spur zu ziehen — u.pos/u.bahnZ/u.aktiv bleiben
      // unangetastet, es ist dieselbe reine Bildschirm-Interpolation wie u.vizX/u.vizY in
      // stepKuer. Interpoliert wird jetzt der RADIUS (Wartepunkt -> Laufspur) statt eines
      // Pixel-Versatzes: er tritt damit sichtbar aus dem Innenfeld in seine Bahn, statt
      // im letzten Bild dorthin zu springen.
      if(idx===0 && u.vizAnlauf>0){
        const zug=Math.min(1,u.vizAnlauf);
        bahnR+=(ovalSpurR(OVAL_SPUR0+u.bahnZ)-bahnR)*zug;
        vx*=(1-0.75*zug);
      }
      // UEBERGABE-ANZEIGE (Chris, Live 19./20.11.: "die Uebergabe findet nicht statt, der Stab fliegt
      // herum"): der NAECHSTE Laeufer wartet nicht mehr irgendwo im Innenfeld, sondern an Start/Ziel
      // auf seiner EIGENEN Spur, knapp VOR der Linie (Laufrichtung), und tritt bis zur Uebergabe an
      // sie heran (vizAnlauf 0..1). Beim Wechsel steht er dadurch schon exakt dort, wo sein Bein
      // beginnt -- kein Sprung mehr aus dem Innenfeld, und der Stab hat nur eine Handbreit zu fliegen.
      // Reine Zeichenposition: u.pos/u.aktiv/u.durch werden nur gelesen.
      if(staffelNaechsterAmStart(u)){
        bahnR=ovalSpurR(OVAL_SPUR0+u.bahnZ);
        vx=STAFFEL_WARTE_VORSPRUNG_PX*(1-Math.min(1,u.vizAnlauf||0));
      }
    }
    // GEBER NACH DER UEBERGABE: bleibt an der Linie und geht dann ueber ~1,2 s ins Innenfeld zu den
    // uebrigen Wartenden (vorher sprang er im selben Bild dorthin), s. staffelUebergabeZeit.
    const p=bahnPunkt(anteil,bahnR);
    const geberT=(u.durch&&u.fertig==null&&!u.aktiv&&platz<0)?staffelUebergabeZeit.get(u):undefined;
    if(geberT!=null){
      const w=Math.max(0,Math.min(1,(staffelSichtUhr-geberT)/STAFFEL_GEBER_ABGANG_S));
      if(w<1){
        const e=w*w*(3-2*w);
        const bahn=bahnPunkt(anteil,ovalSpurR(OVAL_SPUR0+u.bahnZ));
        return {x:bahn.x+(p.x+vx-bahn.x)*e, y:bahn.y+(p.y+vy-bahn.y)*e};
      }
    }
    return {x:p.x+vx, y:p.y+vy};
  }

  // ================= S-N5b STATIONSDUELL MIT SIEGER (Chris 10.11.) =================
  // Chris' Befund, woertlich: "hier steht immer was von duellen, die sieht man aber gar nicht".
  // Die alte S-N5-Tafel zeigte zwei UNABHAENGIGE Rest-Stationsbalken -- kein Sieger, keine
  // Auseinandersetzung. Jetzt: stehen ein Heim- und ein Gastlaeufer gleichzeitig an derselben
  // Station, ist das ein Duell mit Ausgang. SIEGER = wer die Station ZUERST verlaesst. Das ist
  // kein zweiter Wuerfel, sondern die Station selbst: ihre Dauer haengt am Sub-Skill des
  // Stationstyps (`hindernisTypen`: HUERDE/STROHBALLEN -> TECHNIK, BALKEN/WASSERGRABEN ->
  // WENDIGKEIT, PALISADE/SEIL/MAUER -> WUCHT; s. Stationspreis in stepSpurt), plus Ankunftszeit
  // und Kriechanteil. Gleichstand im selben Schritt: wer tiefer unter 0 gerutscht ist (frueher
  // im Schritt frei war), dann der hoehere Stations-Sub-Skill, dann Heim.
  // DESIGN-VORGABE (Chris 10.11.): "Gewonnene duelle koennen fuer die Spieler auch in die PPs mit
  // beitragen, bringen dem team aber keine zusaetzlichen punkte fuers scoring". Darum:
  //  - REINE BUCHHALTUNG: liest u.huerde/u.stationIdx/u.pos/u.fertig, schreibt NICHTS am Laeufer
  //    und ruft kein rr(). Der Zustand liegt in einer WeakMap NEBEN dem Laeufer -- so bleibt
  //    sogar das Rennprotokoll (rennFertig, serialisiert vom Wertungs-Fingerabdruck)
  //    zeichengleich, und Rennordnung/Teamstand (`bahnTeamstand()`) koennen es nicht sehen.
  //  - Die Siege gehen nur in spieleBahn()s Boxscore als `duelle` hinaus; die PP-Gutschrift
  //    passiert Node-seitig (`computeIndividualBoxscorePpsFromFixtureResults()`), `seiten`
  //    (die Team-Wertung) bleibt unberuehrt.
  const STATIONSDUELL=new WeakMap();
  const STATIONSDUELL_ANZEIGE_S=1.6;   // so lange steht "X GEWINNT DAS DUELL" nach dem Ausgang
  function stationsDuellZustand(u){
    let z=STATIONSDUELL.get(u);
    if(!z){ z={gegner:null,station:-1,seit:0,siege:0,letzter:null}; STATIONSDUELL.set(u,z); }
    return z;
  }
  function stationsDuellGegner(u){ const z=STATIONSDUELL.get(u); return z?z.gegner:null; }
  function stationsDuellSiege(u){ const z=STATIONSDUELL.get(u); return z?z.siege:0; }
  function stationsDuellTyp(idx){ const T=BA().hindernisTypen; return T&&idx>=0?T[idx%T.length]:null; }
  function stationsDuellSkill(u,idx){ const t=stationsDuellTyp(idx); return t?(u[t]||0):0; }
  // Je Schritt einmal (Anfang von stepSpurt): erst offene Duelle aufloesen, dann neue Paare bilden.
  function stationsDuellSchritt(){
    if(!BA().spurt||!spurtSaeule.aktiv||istRoute())return;
    for(const u of LAEUFER){
      const z=STATIONSDUELL.get(u);
      if(!z||!z.gegner||u.seite!==0)continue;
      const g=z.gegner, zg=stationsDuellZustand(g);
      const uFrei=!(u.huerde>0)||u.fertig!=null, gFrei=!(g.huerde>0)||g.fertig!=null;
      if(!uFrei&&!gFrei)continue;
      let sieger;
      if(uFrei!==gFrei)sieger=uFrei?u:g;
      else { const hu=u.huerde||0, hg=g.huerde||0;
        sieger=hu<hg?u:hg<hu?g:(stationsDuellSkill(g,z.station)>stationsDuellSkill(u,z.station)?g:u); }
      const verlierer=sieger===u?g:u;
      stationsDuellZustand(sieger).siege++;
      const ergebnis={sieger,verlierer,station:z.station,t:rennT};
      z.letzter=ergebnis; zg.letzter=ergebnis; z.gegner=null; zg.gegner=null;
      if(!stumm)feedRoutine(sieger.seite,sieger.n+" gewinnt das Duell am "+
        (((BA().hindernisNamen||[])[z.station])||"Hindernis")+" gegen "+verlierer.n+".");
    }
    const an=LAEUFER.filter(o=>o.fertig==null&&o.huerde>0&&o.stationIdx!=null&&o.stationDauer>0
      &&!stationsDuellGegner(o));
    for(const a of an){
      if(a.seite!==0||stationsDuellGegner(a))continue;
      let b=null, best=0.03;
      for(const o of an){
        if(o.seite!==1||o.stationIdx!==a.stationIdx||stationsDuellGegner(o))continue;
        const d=Math.abs(o.pos-a.pos); if(d<best){ b=o; best=d; }
      }
      if(!b)continue;
      const za=stationsDuellZustand(a), zb=stationsDuellZustand(b);
      za.gegner=b; zb.gegner=a; za.station=zb.station=a.stationIdx; za.seit=zb.seit=rennT;
    }
  }
  // ANZEIGE (nur gelesen von laeuferXY/Sprite/Tafel): wie weit der Zug zum Vorne-Liegenden steht.
  // Vorne liegt, wer weniger Rest-Stationszeit hat -- also genau der, der zuerst frei sein wird.
  // Der Zeiger startet in der Mitte und laeuft ueber die Duelldauer bis zum vollen Abstand, so
  // dass er beim Ausgang beim Sieger steht. Rueckgabe -1..1 aus Sicht des Heimlaeufers (+ = vorn).
  function stationsDuellZug(a,b){
    const za=STATIONSDUELL.get(a); if(!za)return 0;
    const ha=Math.max(0,a.huerde||0), hb=Math.max(0,b.huerde||0);
    const norm=0.35*Math.max(a.stationDauer||0,b.stationDauer||0,0.2);
    const lauf=Math.max(0,rennT-za.seit), fortschritt=lauf/(lauf+Math.min(ha,hb)+1e-6);
    return Math.max(-1,Math.min(1,(hb-ha)/norm))*fortschritt;
  }
  // Sprite-Versatz in Laufrichtung: im Duell schiebt sich der Vorne-Liegende sichtbar nach vorn,
  // der andere wird zurueckgedrueckt (Tauzieh-Muster wie buehneTauziehVersatz); nach dem Ausgang
  // springt der Sieger kurz nach vorn. Rein kosmetisch, u.pos bleibt der Motor-Wert.
  function stationsDuellVersatz(u){
    if(!BA().spurt||!spurtSaeule.aktiv)return 0;
    const z=STATIONSDUELL.get(u); if(!z)return 0;
    if(z.gegner){
      const zug=stationsDuellZug(u.seite===0?u:z.gegner,u.seite===0?z.gegner:u);
      const meins=u.seite===0?zug:-zug;
      return buehneTauziehVersatz(meins,1,6)+Math.sin(rennT*22+u.seite*Math.PI)*1.2;
    }
    if(z.letzter&&z.letzter.sieger===u){ const da=rennT-z.letzter.t; if(da>=0&&da<0.45)return 8*(1-da/0.45); }
    return 0;
  }
  // Stoss-Pose (dieselbe vorhandene Pose wie beim Rempler, `lunge`): im Duell drueckt abwechselnd
  // jeder, der Vorne-Liegende laenger; beim Ausgang stoesst sich der Sieger kurz ab.
  function stationsDuellStoss(u){
    if(!BA().spurt||!spurtSaeule.aktiv)return false;
    const z=STATIONSDUELL.get(u); if(!z)return false;
    if(z.gegner){
      const zug=stationsDuellZug(u.seite===0?u:z.gegner,u.seite===0?z.gegner:u);
      const meins=u.seite===0?zug:-zug, phase=((rennT/0.6)+(u.seite?0.5:0))%1;
      return phase<0.5+0.3*meins;
    }
    if(z.letzter&&z.letzter.sieger===u){ const da=rennT-z.letzter.t; return da>=0&&da<0.3; }
    return false;
  }

  // Bildschirmposition eines Laeufers — EINE Stelle statt camX/bahnY an sechs.
  function laeuferXY(u){
    const platz=rennFertig.indexOf(u);
    // HYROX-HALLENRUNDE (Stufe 2, Design-Dokument 7.5): VOR istOval(), wie der Auftrag
    // verlangt -- eigener Zweig, analog zu istWand()/istRoute() zwei Zeilen unten. Fertige
    // stehen NICHT auf der Strecke, auf der andere noch Runden laufen, sondern im
    // Zielpferch (Design-Dokument 6.5) -- das Gegenstueck zum `platz>=0`-Zweig unten.
    if(istHyroxHalle()){
      const pIdx=rennFertig.indexOf(u);
      if(pIdx>=0){ const P=HYROX_PFERCH; return weltZuSchirm(P.spX[pIdx%2]*HALLE_S, (P.y+Math.floor(pIdx/2)*P.dy)*HALLE_S); }
      const z=hyroxZustand(u), p=hyroxAnzeigeXY(z.s,u.bahnZ,z.gruppe);
      return weltZuSchirm(p.x*HALLE_S, p.y*HALLE_S);
    }
    if(istOval())return ovalPunkt(u);
    // WAND: Route b haengt fest bei wandX(b), die Hoehe ist camY(u.pos) -- kein platz-Bonus
    // wie auf der geraden Bahn (dort draengen sich Fertige gemeinsam hinter der Ziellinie;
    // an der Wand behaelt jede Route ihre eigene Spalte, auch nach dem Top-out).
    // BUG 3 (Broadcast-Optik-Recherche 27.09.): `climbAnzeigeAnteil(u)` statt rohem `u.pos`
    // -- sonst sprang der Kletterer nach einem Sturz im selben Frame auf seine
    // Sicherungsposition (Teleport statt sichtbarer Bewegung). `u.pos` selbst bleibt der
    // Motor-Wert, hier wird nur die gezeichnete Hoehe kurz interpoliert (s. Kommentar bei
    // `climbAnzeigeAnteil`, bodenWand()).
    if(bahnCanyonAktiv&&CANYON)return canyonSchirmXY(u);   // Climbing-Canyon: Ort aus der Wand-Geometrie
    if(istWand())return {x:wandX(u.bahnZ), y:camY(climbAnzeigeAnteil(u))};
    // ZEITFAHREN-SEITENANSICHT (Task #155): eine Strasse ueber dem Huegel statt zwoelf gerader Spuren.
    if(zfSeite())return zfSeitenXY(u,platz);
    // S-N1 JOKER-SCHLEIFE (Spurt, QA-Schalter): waehrend `u.umwegRest` offen ist, schwingt die
    // Figur in einem Bogen seitlich um die Station herum und kommt auf ihrer Bahn wieder an —
    // reine Zeichnung aus dem Schleifenfortschritt, `u.pos` bleibt an der Station.
    if(!istRoute()&&u.umwegRest>0){
      const L=BA().jokerLaenge||1, p=Math.max(0,Math.min(1,1-u.umwegRest/L));
      return {x:camX(u.pos)+Math.sin(p*Math.PI)*14, y:bahnY(u.bahnZ)+Math.sin(p*Math.PI)*34};
    }
    // HYROX-FAHRPLAN AUF DER GERADEN BAHN (Design-Dokument 7.1/7.5): `u.pos` bleibt die
    // Wertungsgroesse (Abschnitt 9), gezeichnet wird ab dem Fahrplan aus `hyroxZustand(u).s`
    // -- derselbe 0..1-Bogenlaengen-Anteil, nur stationsgewichtet statt linear in der Zeit.
    // Fuer jede andere Bahn (Hatz/Klassisch/Staffel/...) ist u.hyroxPlan undefined, also
    // bitgleich zur alten camX(u.pos)-Formel.
    const hyroxS=(bahnHyroxAktiv&&u.hyroxPlan)?hyroxZustand(u).s:null;
    if(!istRoute())return {x:camX(hyroxS!=null?hyroxS:u.pos)+(platz>=0?12+platz*9:0)+stationsDuellVersatz(u), y:bahnY(u.bahnZ)};
    const r=routeXY(u.pos), breite=BA().routeBreite||56;
    // Die zwoelf Spuren verschwinden nicht, sie werden schmal: bahnZ (0..11, bei einem
    // Spurwechsel weich interpoliert) wird zum Versatz QUER zur Route. Die Spur-Mechanik
    // selbst — Rempler nur bei |bahnZ-bahnZ'| <= 1,6, Wechsel weg von Blockierern —
    // bleibt Wort fuer Wort dieselbe; man sieht den Wechsel nur als Schritt zur Seite auf
    // dem Weg statt als Sprung in die Nachbarspur.
    const q=((u.bahnZ+0.5)/BAHNEN_N()-0.5)*(breite-14);
    const v=platz>=0?(14+platz*8):0;            // Eingelaufene: hinter dem Tor im Burghof
    return weltZuSchirm(r.x+r.nx*q+r.tx*v, r.y+r.ny*q+r.ty*v);
  }
  // SCHWEBETEXT-POSITION UEBER DER FIGUR (Climbing-Neubau PR 1, 24.09., Konzept Abschnitt 5.2:
  // "12 direkte camX(u.pos)- und 11 bahnY(u.bahnZ)-Aufrufe in schwebe()-Zeilen ... PR 1 zieht
  // die uebrigen nach"). Vorher rechneten die schwebe()-Aufrufe unten (stolpert/bricht durch/
  // eingebrochen/Rennplan-Ansage/...) ihre Bildschirmposition SELBST aus camX(u.pos)/
  // bahnY(u.bahnZ) -- an einer Wand (oder auf Takeshis Route) stand die Sprechblase dadurch an
  // der ALTEN horizontalen Bahn-Position, waehrend die Figur laengst woanders gezeichnet wurde.
  // laeuferXY() kennt die Weiche (Oval/Wand/Route/Bahn) bereits an einer Stelle -- diese
  // Funktion liest nur sie, dieselbe "eine Stelle statt sechs"-Idee wie am Kommentar direkt
  // ueber laeuferXY(). Fuer Spurt/Staffel/Zeitfahren/Takeshi bit-identisch zur alten
  // Direktrechnung dort, wo laeuferXY() ohnehin schon dieselbe Formel liefert (Bahn/Oval); auf
  // Takeshis Route und an der Wand RUECKT die Blase jetzt zur tatsaechlichen Figur -- eine
  // reine Anzeigekorrektur, kein rr()-Aufruf, keine neue Groesse, s. PR-Beschreibung fuer die
  // Screenshot-Gegenprobe.
  function laeuferSchwebeXY(u,dy){ const p=laeuferXY(u); return {x:p.x,y:p.y+(dy||0)}; }
  // ZEITFAHREN-EINZELKAMERA, Ausschnittsgroessen (Chris' Fund 13.09., s. kameraUpdate).
  // ZF_MIN_AUSSCHNITT 0,56 heisst: nie weniger als 56 % der Strecke im Bild (Zoom <= 1,8,
  // gegen die bisherigen 2,2). ZF_NACHBAR_FENSTER 0,30 zieht jeden Laeufer in den Kasten,
  // der hoechstens 30 % der Strecke entfernt ist; ZF_POLSTER laesst dem aeussersten noch
  // Luft fuer Namensschild und Reserve-Balken.
  const ZF_MIN_AUSSCHNITT=0.56, ZF_NACHBAR_FENSTER=0.30, ZF_POLSTER=0.14;
  // HYROX-KAMERA IN WANDZEIT (QA 16.11., Fix-Paket A): stepSpurtHyrox() feuert im interaktiven Spiel
  // nur alle zeitFaktor()/60 Wandsekunden mit dem festen dt=1/60 (s. anzeigeSechzigstel); die
  // Annaeherung `1-exp(-k*dt)` lief dadurch in SIM-Zeit und kroch bei ZEIT_DEHNUNG.spurt=11,14 mit
  // ~1/11 der gedachten Geschwindigkeit -- ~20 s lang leere Halle, bis die Kamera bei den Laeufern
  // ankam. Die Zeitkonstante gilt jetzt je WANDsekunde (dt*zeitFaktor()); bei zeitFaktor 1 ist es
  // dasselbe wie vorher. Exponentiell statt linear, damit der groessere Schritt nicht ueberschiesst.
  // Reine Anzeige: cam/camR werden von keiner Wertung gelesen.
  function hyroxKamT(dt,k){ return 1-Math.exp(-k*dt*zeitFaktor()); }
  function kameraUpdate(dt){
    // OVAL: die ganze Bahn liegt immer im Bild (Abschnitt 2.4 des Recherche-
    // Dokuments — das Oval ist genau darauf ausgelegt), es gibt nichts zu
    // schwenken oder heranzuzoomen. `ovalPunkt()` liest `cam` ohnehin nie.
    if(istOval())return;
    // ================== WAND: HEADROOM STATT HARTEM SCHNITT (Broadcast-Optik Phase 5,
    // Climbing-Audit-Fund 28.09., Klasse A) ==================
    // Der Opus-Audit verglich Climbing direkt mit dem Nachbarn Breaking und fand die
    // Kletterer "am oberen Rand des Bildes abgeschnitten". Nachgemessen, nicht vermutet: der
    // generische Zweig unten (der bis hierhin auch fuer die Wand lief) speist zielCx/
    // zielZoom NUR aus `aktiv=LAEUFER.filter(u=>u.fertig==null)` -- ein Kletterer, der
    // toppt, faellt in genau dem Moment aus dieser Menge heraus, in dem er am hoechsten
    // steht. Bleiben andere Routen weiter unten aktiv, zentriert der generische Zweig die
    // Kamera auf DIE, das Bildfenster rutscht nach unten, und der bereits getoppte
    // Kletterer (der weiter an seiner Position `u.pos=1` gezeichnet wird, s. laeuferXY())
    // steht ploetzlich OBERHALB des Kamerafensters -- camY() kennt dafuer keine Grenze nach
    // oben, das Bild schneidet ihn hart ab. Zusaetzlich liess derselbe Zweig nur 0,10
    // Gesamt-Polster symmetrisch um die Mitte -- zu wenig Luft fuer eine nach oben
    // greifende Figur plus Schwebetext (s. `laeuferSchwebeXY`-Kommentar oben), selbst wenn
    // sie im Fenster bleibt.
    //
    // Behoben mit einer eigenen, climbing-only Kamera (bewusst NICHT der generische Zweig
    // unten geaendert -- der bedient Spurt/Zeitfahren/Takeshi unveraendert weiter, keine
    // Nebenwirkung fuer andere Bahnen):
    //  1. ALLE LAEUFER statt nur der Aktiven -- ein getoppter Kletterer bleibt Teil der
    //     Kamera-Spanne, bis buchstaeblich jeder fertig ist (dann faellt ohnehin niemand
    //     mehr aus der Menge heraus). Reiner Lesezugriff auf `u.pos`, dieselbe Groesse, die
    //     laeuferXY() fuer die Position ohnehin schon liest -- kein neues Feld, kein rr().
    //  2. ASYMMETRISCHES POLSTER statt eines symmetrischen: mehr Luft UEBER dem hoechsten
    //     Kletterer (WAND_KOPF_LUFT) als UNTER dem niedrigsten (WAND_FUSS_LUFT) -- eine
    //     Figur reicht nach oben zum naechsten Griff, nicht nach unten, und am Wandfuss
    //     steht ohnehin schon der Sicherer mit seinem eigenen festen Rand (s. `sy` in
    //     bodenWand()).
    // `u.pos`/`camY`/`cam.zoom`/`cam.cx` bleiben exakt dieselben Groessen, die die Wand
    // ohnehin schon zeichnet -- rein die Eingabe fuer ihre Zielwerte aendert sich. Kein
    // Leser von `cam` sitzt in stepSpurt/tempoVon/MOTOREN.climbing.wert(), also rho-neutral
    // vor jeder Messung (s. PR-Beschreibung fuer die miss-alle-disziplinen.mjs-Gegenprobe).
    if(istWand()){
      if(!LAEUFER.length)return;
      let minP=LAEUFER[0].pos,maxP=LAEUFER[0].pos;
      for(const u of LAEUFER){if(u.pos<minP)minP=u.pos;if(u.pos>maxP)maxP=u.pos;}
      const WAND_KOPF_LUFT=0.085, WAND_FUSS_LUFT=0.04;
      const von=Math.max(0,minP-WAND_FUSS_LUFT), bis=Math.min(1,maxP+WAND_KOPF_LUFT);
      const spanne=Math.max(0.05,bis-von);
      const zielZoom=Math.max(1,Math.min(3.4,1/spanne));
      const zielCx=Math.max(0,Math.min(1,(von+bis)/2));
      const t=Math.min(1,dt*1.8);
      cam.zoom+=(zielZoom-cam.zoom)*t;
      cam.cx+=(zielCx-cam.cx)*t;
      return;
    }
    // ================== HYROX-STATIONEN: NAHKAMERA STATT ZWOELF-BAHNEN-UEBERSICHT (Nahkamera-
    // PR, 08.11., Chris woertlich: "ne ganz andere ... ansicht als das kleine mit den mini
    // Hindernissen Sondern näher dran wo man die einzelnen Stationen abarbeitet Da wären ja
    // nicht alle spieler gleichzeitig dabei oder?") ==================
    //
    // Der generische Zweig unten (jede andere Spurt-Variante inkl. Klassisch/Hatz) zoomt auf
    // die Spanne ALLER noch laufenden Bahnen -- bei HYROX-Stationen ist das nach wenigen
    // Sekunden fast immer das GANZE Feld (sieben Stationen auf 0,14..0,86 der Strecke, zwoelf
    // Laeufer laufen sie nacheinander ab, s. Design-Dokument), die Kamera zeigt dann dieselbe
    // breite Zwoelf-Bahnen-Uebersicht mit winzigen Figuren wie vorher -- genau das Bild, das
    // Chris nicht mehr wollte. EIGENER, climbing-artiger Zweig (wie `istWand()` oben), NICHT der
    // generische unten geaendert: jede andere Bahn bleibt Zeichen fuer Zeichen unberuehrt.
    //
    // ENTSCHEIDUNG 1 -- WESSEN STATION: nicht der Spitzenreiter (der ist nach dem Start fast
    // immer allein unterwegs, eine reine Einzelkamera liesse das Feld dahinter verschwinden,
    // genau der Fehler, den die Zeitfahren-Einzelkamera fuer EINEN Laeufer schon kennt -- s.
    // ZF_NACHBAR_FENSTER-Kommentar oben), sondern die Station mit der MEISTEN gleichzeitigen
    // Aktivitaet -- das ist die Station, an der gerade am meisten zu sehen ist (ein Pulk, der
    // sich an einer Huerde oder am Seil staut), genau wie eine echte HYROX-Regie auf den
    // dichtesten Punkt schneidet statt stur dem Ersten zu folgen.
    //
    // JEDER LAEUFER ZAEHLT FUER SEINE NAECHSTE STATION (`hyroxNaechsteStation()`, per Minimal-
    // abstand, KEIN Schwellwert) statt nur innerhalb eines festen Fensters mitgezaehlt zu
    // werden -- ein fester Fensteransatz (erster Anlauf dieser PR, per `hyroxKameraProbe()`
    // nachgemessen und verworfen) konnte bei einem bereits auseinandergezogenen Feld eine
    // Station mit nur einem einzelnen Nachzuegler waehlen UND, schlimmer, den Ausschnitt dann
    // bis zum naechsten Schnitt auf eine laengst verlassene, leere Stationsmarke einfrieren,
    // weil alle anderen Laeufer bereits ausserhalb des Fensters lagen. Die Minimalabstand-
    // Zuordnung ordnet dagegen IMMER jedem Laeufer genau eine Station zu (die Summe der
    // Zaehlungen ist immer die volle Feldgroesse), die gewaehlte Station hat also nie weniger
    // als einen fairen Anteil des Feldes und der Ausschnitt ist nie leer. Bei einem Gleichstand
    // gewinnt die FRUEHERE Station (kleinerer Index) -- dort steht typischerweise noch die
    // Verfolgergruppe, waehrend der Spitzenreiter schon einzeln weiterzieht.
    //
    // ENTSCHEIDUNG 2 -- SCHNITT-RHYTHMUS: alle HYROX_CAM_SCHNITT_SEK Sekunden neu entscheiden
    // (Auftrag: "Broadcast-Schnitt-Rhythmus ... alle 3-4s", hier 3,5s als Mittelwert), NICHT
    // jeden Frame -- sonst würde die Kamera bei zwei Stationen mit gleich viel Aktivitaet
    // zwischen ihnen flackern. Der UEBERGANG zur neuen Station bleibt trotzdem WEICH: derselbe
    // zielCx/zielZoom-Anziehungsmechanismus wie ueberall sonst in dieser Funktion (`t=...*dt`),
    // nur mit einem etwas hoeheren Faktor (2,2 statt der sonst ueblichen 1,8) fuer einen
    // zuegigeren Schwenk, der sich wie ein Kameraschwenk anfuehlt statt wie ein hartes Schnitt-
    // Bild zu springen -- genau das vom Auftrag verlangte "nicht ruckartig".
    //
    // ENTSCHEIDUNG 3 -- WER NICHT IM BILD IST: zeigt `zeichneHyroxUeberlagerung()`s Rangleiste
    // (neuer Teil derselben Funktion, s. dort) am rechten Bildrand -- alle zwoelf Laeufer nach
    // Rang, der Rest des Feldes bleibt damit sichtbar, auch wenn die Kamera nur einen
    // Stationsausschnitt zeigt. Dasselbe Prinzip wie die Roster-Leiste der Zeitfahren-
    // Einzelkamera (`#ttroster`, s. `renderZeitfahrenPanel`), hier als Canvas-Zeichnung statt
    // DOM-Panel, weil die Bahn sonst keine DOM-Overlays fuehrt (anders als Zeitfahren/Staffel).
    //
    // Reine Anzeige: liest nur u.pos/u.fertig (die `laeuferXY()`/`stepSpurtHyrox()` ohnehin
    // schon lesen/schreiben), schreibt nichts in die Simulation, kein rr()-Aufruf. `cam.zoom`/
    // `cam.cx` bleiben die exakt gleichen zwei Zahlen, die camX()/camView() fuer JEDE Bahn
    // schon lesen -- laeuferXY()/zeichneBoden() etc. brauchen deshalb KEINE Aenderung, sie
    // zeichnen einfach in den jetzt engeren Ausschnitt hinein.
    // ================== HYROX-HALLENRUNDE: 2-D-NAHKAMERA MIT VIER ZIELEN (Stufe 2,
    // Design-Dokument 8.2) ================== VOR dem 1-D-Stationszweig unten (der bleibt
    // fuer die Ansicht "bahn" unveraendert stehen und liest dort hyroxZustand(u).s statt
    // u.pos, s. 7.1/8.4): dieselben drei Entscheidungen (Aktivitaet statt Spitzenreiter,
    // eingefrorene Gruppe beim Schnitt, weicher Schwenk) bleiben gueltig, nur mit VIER
    // 2-D-ZIELEN statt sieben 1-D-Stationen -- drei feste Zonenkaesten (technik/kletter/
    // kraft, s. HYROX_ZONEN) plus "strecke" (kein fester Kasten, das dichteste Laeufer-
    // fenster auf den Laufabschnitten, s.u.).
    if(istHyroxHalle()){
      // FESTE TOTALE (Arena B, 17.11.): die ganze Arena ist immer im Bild, die Kamera steht auf der
      // Leinwandmitte bei Zoom 1 (Quellraum = Leinwand, HALLE_S=1). Der Regie-Zweig darunter (Zielwahl
      // mit Schnitt, stufenloser Zoom) bleibt unveraendert im Code und wird erst mit HYROX_REGIE_AN
      // (Variante C, ganzzahliger 2x-Schnitt) wieder gebraucht. Reine Anzeige, kein rr().
      if(!HYROX_REGIE_AN){ cam.zoom=1; camR.x=W/2; camR.y=H/2; return; }
      const laufend=LAEUFER.filter(u=>u.fertig==null);
      if(laufend.length){
        const zustand=new Map(); for(const u of laufend)zustand.set(u.id,hyroxZustand(u));
        if(hyroxCamZiel==null||rennT>=hyroxCamNaechsterSchnitt){
          // WAHL BEIM SCHNITT: das Ziel mit den meisten Zugehoerigen gewinnt -- die Summe ist
          // immer die Feldgroesse, der Kasten ist also nie leer. Gleichstand: eine Station vor
          // der Strecke, unter Stationen die FRUEHERE (dieselbe Minimalabstand-Idee wie beim
          // 1-D-Zweig).
          const zaehler={technik:0,kletter:0,kraft:0,strecke:0};
          for(const u of laufend){ const z=zustand.get(u.id); zaehler[z.art==="lauf"?"strecke":z.gruppe]++; }
          const reihenfolge=["technik","kletter","kraft","strecke"];
          let beste=reihenfolge[0], bester=-1;
          for(const g of reihenfolge)if(zaehler[g]>bester){bester=zaehler[g];beste=g;}
          hyroxCamZiel=beste;
          hyroxCamNaechsterSchnitt=rennT+HYROX_HALLE_SCHNITT_SEK;
          if(beste==="strecke"){
            // DICHTESTE LAEUFERGRUPPE AUF LAUFABSCHNITTEN: Schiebefenster der Breite 0,05 in
            // `s` (≈930 Quellpx Strecke) ueber die nach `s` sortierten Laeufer, das Fenster mit
            // den meisten gewinnt -- diese Laeufer werden eingefroren.
            const aufStrecke=laufend.filter(u=>zustand.get(u.id).art==="lauf")
              .sort((a,b)=>zustand.get(a.id).s-zustand.get(b.id).s);
            let bestVon=0, bestN=1;
            for(let i=0;i<aufStrecke.length;i++){
              let j=i; while(j+1<aufStrecke.length&&zustand.get(aufStrecke[j+1].id).s-zustand.get(aufStrecke[i].id).s<=0.05)j++;
              if(j-i+1>bestN){bestN=j-i+1;bestVon=i;}
            }
            hyroxCamGruppe=new Set(aufStrecke.slice(bestVon,bestVon+bestN).map(u=>u.id));
          } else {
            // GRUPPE BEIM SCHNITT EINFRIEREN (dasselbe Review-Verfahren wie im 1-D-Zweig
            // unten): nur Mitglieder, die GERADE im Ausflug dieser Gruppe sind (nicht "lauf").
            hyroxCamGruppe=new Set(laufend.filter(u=>{const z=zustand.get(u.id);
              return z.gruppe===beste&&z.art!=="lauf";}).map(u=>u.id));
          }
        }
        // KASTEN ZWISCHEN ZWEI SCHNITTEN.
        let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9, irgendwer=false;
        const nimm=(r)=>{x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x);y1=Math.max(y1,r.y);irgendwer=true;};
        if(hyroxCamZiel!=="strecke"){
          const b=HYROX_ZONEN[hyroxCamZiel]; x0=b.x0;y0=b.y0;x1=b.x1;y1=b.y1; irgendwer=true;
        }
        for(const u of laufend){
          if(!(hyroxCamGruppe&&hyroxCamGruppe.has(u.id)))continue;
          const z=hyroxZustand(u);
          // WER DURCH DEN OUT-BOGEN AUF DIE STRECKE GEHT, FAELLT AUS DEM STATIONSKASTEN (8.2):
          // sonst zoege ein einzelner Davonlaufender den Ausschnitt ueber die halbe Halle.
          if(hyroxCamZiel!=="strecke"&&z.art==="lauf")continue;
          if(hyroxCamZiel==="strecke"&&z.art!=="lauf")continue;
          nimm(hallenXY(z.s));
        }
        if(!irgendwer){ x0=0;y0=0;x1=HALLE_QW;y1=HALLE_QH; }   // Gruppe inzwischen leer: Totale
        const z0=cam.zoom||1, bw=(x1-x0)*HALLE_S+90/z0, bh=(y1-y0)*HALLE_S+130/z0;
        const zielZoom=Math.max(HALLE_ZOOM_MIN,Math.min(HALLE_ZOOM_MAX,Math.min(W/bw,H/bh)));
        const weltB=HALLE_QW*HALLE_S, weltH=HALLE_QH*HALLE_S, hw=W/2/zielZoom, hh=H/2/zielZoom;
        const cxWelt=((x0+x1)/2)*HALLE_S, cyWelt=((y0+y1)/2)*HALLE_S;
        const cx=weltB>2*hw?Math.max(hw,Math.min(weltB-hw,cxWelt)):weltB/2;
        const cy=weltH>2*hh?Math.max(hh,Math.min(weltH-hh,cyWelt)):weltH/2;
        const t=hyroxKamT(dt,2.2);
        cam.zoom+=(zielZoom-cam.zoom)*t; camR.x+=(cx-camR.x)*t; camR.y+=(cy-camR.y)*t;
        return;
      }
      // NIEMAND LAEUFT MEHR: Totale statt in den generischen Zweig unten zu fallen (der
      // rechnet cam.cx und haette in der Halle keine Wirkung, 8.2).
      const zielZoom=HALLE_ZOOM_MIN, cx=HALLE_QW*HALLE_S/2, cy=HALLE_QH*HALLE_S/2, t=hyroxKamT(dt,1.8);
      cam.zoom+=(zielZoom-cam.zoom)*t; camR.x+=(cx-camR.x)*t; camR.y+=(cy-camR.y)*t;
      return;
    }
    if(bahnHyroxAktiv && HYROX_STATIONEN && HYROX_STATIONEN.length){
      const laufend=LAEUFER.filter(u=>u.fertig==null);
      if(laufend.length){
        if(hyroxCamStationIdx<0||rennT>=hyroxCamNaechsterSchnitt){
          const zaehler=new Array(HYROX_STATIONEN.length).fill(0);
          for(const u of laufend)zaehler[hyroxNaechsteStation(u.pos)]++;
          let beste=0, bester=-1;
          for(let i=0;i<zaehler.length;i++)if(zaehler[i]>bester){bester=zaehler[i];beste=i;}
          hyroxCamStationIdx=beste;
          hyroxCamNaechsterSchnitt=rennT+HYROX_CAM_SCHNITT_SEK;
          // GRUPPE BEIM SCHNITT EINFRIEREN (Review-Fund waehrend der Bildbeleg-Pruefung dieser
          // PR, per `hyroxKameraProbe()`/Screenshot nachgemessen): "wem ist diese Station
          // gerade am naechsten" JEDEN Frame neu auszuwerten liess die Gruppe schon VOR dem
          // naechsten Schnitt leerlaufen, sobald sich alle ihr zugeordneten Laeufer ueber den
          // Mittelpunkt zur naechsten Station hinausbewegt hatten -- der Ausschnitt zeigte dann
          // bis zum naechsten Schnitt nur noch leere Bahn. Jetzt wird die Mitgliedschaft NUR
          // beim Schnitt selbst bestimmt und bis zum naechsten Schnitt festgehalten (IDs, nicht
          // Objekte, s. bahnAnzeigeSichern/-Zurueck) -- dieselben Laeufer bleiben fuer das ganze
          // Zeitfenster im Bild, auch wenn sie dabei ueber die naechste Stationsmarke hinaus-
          // laufen (genau das Bild, das ein echter Kameraschwenk zeigen wuerde).
          hyroxCamGruppe=new Set(laufend.filter(u=>hyroxNaechsteStation(u.pos)===beste).map(u=>u.id));
        }
        const st=HYROX_STATIONEN[hyroxCamStationIdx];
        // AUSSCHNITT: die Station selbst plus jeder Laufende aus der beim Schnitt eingefrorenen
        // Gruppe (s. oben) -- nie leer, weil die gewaehlte Station per Konstruktion mindestens
        // einen Laeufer in ihre Gruppe bekommen hat.
        let von=st.pos-0.045, bis=st.pos+0.045;
        for(const u of laufend)if(hyroxCamGruppe&&hyroxCamGruppe.has(u.id)){von=Math.min(von,u.pos);bis=Math.max(bis,u.pos);}
        von=Math.max(0,von-0.03); bis=Math.min(1,bis+0.03);
        const spanne=Math.max(0.10,bis-von);
        const zielZoom=Math.max(1,Math.min(5.5,1/spanne));
        const zielCx=Math.max(0,Math.min(1,(von+bis)/2));
        const t=hyroxKamT(dt,2.2);
        cam.zoom+=(zielZoom-cam.zoom)*t;
        cam.cx+=(zielCx-cam.cx)*t;
        return;
      }
      // NIEMAND LAEUFT MEHR (letzter Zieleinlauf): kein `return` hier -- die Funktion faellt
      // durch in den generischen Zweig unten, der bei leerem `aktiv` auf `LAEUFER` zurueckfaellt
      // und die Kamera wieder auf das volle, jetzt stehende Feld zieht (derselbe Zielbild-
      // Moment wie bei jeder anderen Bahn).
    }
    // EINZELKAMERA (Zeitfahren-Fokus, Recherche Abschnitt 4.3): zoomt eng auf GENAU einen
    // Laeufer, wie ein Kamerawagen, der neben ihm herfaehrt — statt der Bounding-Box aller
    // noch Laufenden darunter. Gated hinter `BA().startAbstand` (nur Time-Trial setzt es)
    // UND `bahnFokus`; jede andere Bahn nimmt weiterhin den Feld-Zoom. Reine Praesentation:
    // alle Laeufer werden unveraendert gemeinsam auf derselben Rennuhr simuliert
    // (schatten:false, tackle:false — niemand beeinflusst einen anderen), die Kamera
    // aendert nur, WAS man sieht, nicht WAS berechnet wird.
    if(BA().startAbstand&&bahnFokus!=null){
      const u=LAEUFER.find(x=>x.id===bahnFokus);
      if(u){
        // WEITER ALS BISHER (Chris' Fund 13.09., woertlich: "Der zoom ausschnitt muesste
        // ein wenig groesser sein dass man mehr von den spielern sieht"). Die Einzelkamera
        // stand fest auf Zoom 2,2 und zeigte damit rund 45 % der Strecke — in der Praxis
        // fast immer GENAU EINEN Laeufer, weil die uebrigen bei 0,8 s Startabstand weit
        // auseinanderliegen. Das war als "Kamerawagen neben dem Fahrer" gedacht, nimmt
        // aber jeden Vergleich weg, und Vergleichen ist beim Zeitfahren die ganze Sache.
        //
        // Jetzt: ein Kasten um den Fokus UND seine unmittelbaren Nachbarn auf der Strecke
        // (alle, die hoechstens ZF_NACHBAR_FENSTER der Strecke entfernt sind), mit einer
        // Mindestbreite ZF_MIN_AUSSCHNITT. Der Zoom bleibt damit zwischen 1,25 und 1,8 —
        // immer deutlich weiter als die alten 2,2, und er OEFFNET sich zusaetzlich, sobald
        // wirklich jemand in der Naehe ist. Reine Praesentation: kameraUpdate() schreibt
        // nur cam, und cam liest ausser dem Zeichnen niemand.
        // FOLGEKAMERA (Rework 16.11., Chris: "wenn im Time Trial die Leute hintereinander starten, dann
        // kann doch die Kamera den Leuten folgen ... nicht dass die alle nebeneinander herlaufen"):
        // in der Seitenansicht gibt es KEINEN Nachbarkasten mehr -- die Kamera haengt am Fokus-Laeufer
        // und ein fester Ausschnitt (0,40 der Strecke) laeuft mit ihm; wer sonst noch darin steht, steht
        // eben darin, wer nicht, ist im Profilstreifen unten (zeichneZfProfilstreifen). Der Fokus liegt
        // etwas links der Mitte (Blick nach vorn), und wartet er noch auf der Rampe, liegt die Rampe im Bild.
        const folge=zfSeite();
        // LANGE STRECKE (28.11., s. ZF_STRECKE_KONSTANTE): die Welt ist `zfStreckeF()`-mal so lang, die Kamera zeigt denselben
        // Bildschirm-Ausschnitt in Metern (Ausschnitt / F, Zoom x F) -- Figuren, Huegel und Tempo in Pixeln bleiben wie vorher.
        const F=folge?zfStreckeF():1;
        // Auf der langen Strecke sitzt der Fokus weiter links im Bild (hinten 0,025, vorn 0,22 statt 0,07/0,17): der Fokus ist
        // im Auto-Modus der Fruehestgestartete, also vorn auf der Strasse -- hinter ihm liegt das Feld, vor ihm die leere Strecke.
        // So stehen meist nur er und hoechstens ein Verfolger im Bild (docs/design/zeitfahren-laenger-28-11.md, Abschnitt 2).
        let von=u.pos, bis=u.pos;
        if(folge){ const hinten=F!==1?0.025:0.07, vorn=F!==1?0.22:0.17; von=u.pos-hinten/F; bis=u.pos+vorn/F; }
        else for(const o of LAEUFER){
          if(o===u||o.fertig!=null)continue;
          if((o.startT||0)>rennT)continue;                 // steht noch auf der Rampe
          if(Math.abs(o.pos-u.pos)>ZF_NACHBAR_FENSTER)continue;
          von=Math.min(von,o.pos); bis=Math.max(bis,o.pos);
        }
        // SEITENANSICHT (Task #155): die Laeufer sind Figuren auf einer Strasse, nicht Spuren; ein engerer
        // Ausschnitt (38 % statt 56 %, Nachbarfenster 0,22 statt 0,30, Zoom bis 2,3) zeigt die Huegel groesser. Ohne Seitenansicht
        // bleiben beide Zahlen wie vorher.
        const seiteAn=zfSeite();
        const spanne=folge?0.40/F:Math.max(ZF_MIN_AUSSCHNITT,(bis-von)+ZF_POLSTER);
        const zielZoom=Math.max(1,Math.min(seiteAn?2.3*F:1.8,1/spanne));
        const zielCx=Math.max(0,Math.min(1,(von+bis)/2));
        const t=Math.min(1,dt*1.8);
        cam.zoom+=(zielZoom-cam.zoom)*t;
        cam.cx+=(zielCx-cam.cx)*t;
        return;
      }
    }
    const aktiv=LAEUFER.filter(u=>u.fertig==null);
    const quelle=aktiv.length?aktiv:LAEUFER;
    if(!quelle.length)return;
    let minP=quelle[0].pos,maxP=quelle[0].pos;
    for(const u of quelle){if(u.pos<minP)minP=u.pos;if(u.pos>maxP)maxP=u.pos;}
    if(istRoute()){
      // ZWEIDIMENSIONALE KAMERA, gleiche Idee: ein Kasten um die Weltpunkte der noch
      // Laufenden, 0,10 der Strecke voraus (die naechste Falle soll schon im Bild sein)
      // und 0,04 zurueck. `cam.zoom` bleibt die Zahl, die das HUD zeigt; neu ist camR als
      // Weltmitte. Bei Zoom 1 zeigt die Leinwand die ganze Karte. Weil die Burg jetzt
      // Teil der Welt ist und nicht mehr Fries ueber der Bahn, kommt sie beim Heranzoomen
      // wirklich naeher.
      const breite=BA().routeBreite||56;
      let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      const nimm=(r)=>{x0=Math.min(x0,r.x);y0=Math.min(y0,r.y);x1=Math.max(x1,r.x);y1=Math.max(y1,r.y);};
      for(const u of quelle)nimm(routeXY(u.pos));
      const lx=(x0+x1)/2, ly=(y0+y1)/2;   // Mitte der Laufenden (vor dem Vorlauf), s. TAKESHI-KURS unten
      // TAKESHI-KURS lang (29.11.): Vorlauf und Rueckblick in Metern wie auf dem Grundkurs (Anteile / Faktor).
      const kf=tkKursF();
      nimm(routeXY(Math.min(1,maxP+0.10/kf))); nimm(routeXY(Math.max(0,minP-0.04/kf)));
      const z0=cam.zoom||1, bw=(x1-x0)+breite+90/z0, bh=(y1-y0)+breite+130/z0;   // Namen ueber dem Kopf, Balken darunter
      const zielZoom=Math.max(kf>2?0.85:1,Math.min(3.4,Math.min(W/bw,H/bh)));   // Kurs weit: bis 0,85, das Feld zieht sich ueber den Hof auseinander
      const hw=W/2/zielZoom, hh=H/2/zielZoom;
      // TAKESHI-KURS lang (29.11., Sichtpruefung): die lange Route knickt oft nach unten weg; mit der Kastenmitte standen die Laeufer
      // dann am oberen Bildrand unter der Anzeigetafel. Auf dem langen Kurs zielt die Kamera deshalb zu 60 % auf die Laufenden und nur
      // zu 40 % auf die Kastenmitte (der Vorlauf bleibt im Bild angeschnitten). Reine Anzeige; der Grundkurs bleibt wie er war.
      const mx=kf!==1?lx*0.6+(x0+x1)/2*0.4:(x0+x1)/2, my=kf!==1?ly*0.6+(y0+y1)/2*0.4:(y0+y1)/2;
      const cx=Math.max(hw,Math.min(tkWeltW()-hw,mx)), cy=2*hh>H?H/2:Math.max(hh,Math.min(H-hh,my));
      const t=Math.min(1,dt*1.8);               // weich nachziehen, derselbe Faktor wie unten
      cam.zoom+=(zielZoom-cam.zoom)*t; camR.x+=(cx-camR.x)*t; camR.y+=(cy-camR.y)*t;
      return;
    }
    const zielCx=Math.max(0,Math.min(1,(minP+maxP)/2));
    // 0,10 Polster: das naechste Hindernis soll schon sichtbar sein, bevor es dran ist.
    const spanne=Math.max(0.05,(maxP-minP)+0.10);
    const zielZoom=Math.max(1,Math.min(3.4,1/spanne));
    const t=Math.min(1,dt*1.8);           // weich nachziehen, kein Ruckeln
    cam.zoom+=(zielZoom-cam.zoom)*t;
    cam.cx+=(zielCx-cam.cx)*t;
  }

  const SPIELER_NACH_NAME=Object.fromEntries([...SQUAD,...OPP].map(p=>[p.n,p]));

  // FORMATWAHL IM ECHTEN SPIEL (16.11., Chris: "das muss in der Battle Arena auch drin sein"):
  // Die Formate "hatz" und "hyrox" standen seit 08.11. fertig im Motor, wurden aber von keinem
  // echten Spiel je angeschaltet (Formatwahl "nicht entschieden", s. docs/design/spurt-format-
  // die-hatz-08-11.md Abschnitt 7). Entscheidung: Option B (deterministischer Hash, wie die
  // Kulissen) -- ein Drittel klassisch, je ein Drittel Hatz/HYROX, gewaehlt NUR aus der Saat.
  // Die Saat ist im Vorlauf (Wertung), in der Arena und in der Battle Arena dieselbe
  // (gezeigt = gebucht), deshalb waehlen alle drei Wege dasselbe Format, ohne ein Flag
  // durchreichen zu muessen.
  // GATE: nur wenn ein ECHTER Kader eingehaengt wurde (echterKader.heim/gast, so setzen Host,
  // Headless-Runner und Node-Motor ihn) UND niemand das Format ausdruecklich gesetzt hat.
  // Messwerkzeuge ohne Kader (miss-alle-disziplinen, Fingerabdruck) bleiben dadurch
  // bit-identisch "klassisch"; Spurt-Messskripte setzen das Format ausdruecklich.
  const SPURT_FORMATE=["klassisch","hatz","hyrox"];
  // FORMAT DES GEZEIGTEN RENNENS FESTHALTEN (Opus-Review #1502): der Alternativ-Rechner rechnet
  // Spurt ueber Saaten basis+i*7919 -- jede wuerde per Hash ihr eigenes Format waehlen und
  // klassisch/Hatz/HYROX vermischen. `spurtFormatAktuell` merkt das zuletzt gebaute Format,
  // `spurtFormatFest` zwingt es waehrend der Zweitlaeufe (nur dort gesetzt, danach null).
  let spurtFormatAktuell=null, spurtFormatFest=null;
  function spurtFormatWaehlen(saat){
    if(spurtFormatFest)return spurtFormatFest;
    if(BAHN_FLAGS.spurtFormatExplizit)return BAHN_FLAGS.spurtFormat;
    const echt=echterKader&&Array.isArray(echterKader.heim)&&echterKader.heim.length
      &&Array.isArray(echterKader.gast)&&echterKader.gast.length;
    if(!echt)return BAHN_FLAGS.spurtFormat;
    // FORMAT-VARIANTEN JE SPIEL (29.11., lib/resolve/format-varianten.ts): in einer Saison mit Ziehung reicht der Host das
    // zu Saisonbeginn gezogene Format im Kader-Umschlag herein (`formatByDisciplineId.spurtFormat`) -- dann gilt es statt des
    // Hashes. Ohne das Feld (Saison ohne Ziehung, Messwerkzeuge) bleibt alles wie seit 16.11.
    const fv=echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.spurtFormat;
    if(fv&&SPURT_FORMATE.includes(fv))return fv;
    return SPURT_FORMATE[kulisseHash("spurt-format|"+(saat==null?"":String(saat)))%SPURT_FORMATE.length];
  }
  // CLIMBING-FORMAT DES GEBUCHTEN SPIELTAGS (live 18.11.): ausdruecklich gesetzt (bahnFlags/__olyBahnFlags)
  // vor dem Kader-Umschlag (`formatByDisciplineId.climbing`, aus dem Saison-Stempel), sonst die Vorgabe
  // "canyon". Host, Chromium-Runner und Node-Motor reichen denselben Umschlag herein: gezeigt = gebucht.
  function climbingFormatWaehlen(){
    if(BAHN_FLAGS.climbingFormatExplizit)return BAHN_FLAGS.climbingFormat;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.climbing;
    return (f==="standard"||f==="canyon")?f:BAHN_FLAGS.climbingFormat;
  }
  // CLIMBING-ROUTE JE SAISON (30.11., docs/design/climbing-lange-route-30-11.md): "lang" = drei Gebiete (Canyon, Eisfall, Halle) mit
  // Seilbruecke und Abseilen dazwischen, "kurz" = die eine Canyon-Wand bis zum 30.11. (bit-gleich, Fingerabdruck `CLIMBING-ROUTE-KURZ`).
  // Die Regel steht im Spielstand (`seasonState.climbingRoute`, lib/resolve/climbing-route.ts) und reist im Kader-Umschlag als
  // `formatByDisciplineId.climbingRoute`; Messhebel `window.__arena.climbingRoute("kurz"|"lang"|null)` vor dem Umschlag vor der Vorgabe "lang".
  let CANYON_ROUTE_EXPLIZIT=null;
  function canyonRouteWaehlen(){
    if(CANYON_ROUTE_EXPLIZIT)return CANYON_ROUTE_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.climbingRoute;
    return f==="kurz"?"kurz":"lang";
  }
  // ZEITFAHREN-STRECKE JE SAISON (28.11., docs/design/zeitfahren-laenger-28-11.md). Chris 27.11.: „beim time trial koennten die
  // strecken noch was laenger werden und die zeitabstaende wo die spieler starten damit man mehr fokus auf einzelne hat“.
  //   lang  die Strecke ist um `faktor` laenger (gleiches Profil, jede Zone um denselben Faktor gestreckt) und die Fahrer starten im
  //         Abstand `startAbstand` (Sim-s) statt 0,8. Damit die Mechanik dieselbe bleibt (rho/Pp), rechnet der Motor in STRECKE statt
  //         in Rennsekunden: der Antritt traegt dieselbe Wegstrecke (3,2 s x faktor), Puste-Verbrauch und -Erholung je Sekunde sind
  //         durch `faktor` geteilt -- je Meter also wie vorher. Gewertet wird die Punktesumme (Rang + relative Marge), die von der
  //         Laufzeit-Skala nicht abhaengt; der Startabstand bewegt nur die Tick-Quantisierung am Startgatter.
  //   alt   Strecke und Startabstand bis zum 28.11. (bit-gleich, Fingerabdruck `ZEITFAHREN-STRECKE-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht im Spielstand (`seasonState.zeitfahrenStrecke`, lib/resolve/zeitfahren-strecke.ts) und reist im
  // Kader-Umschlag als `formatByDisciplineId.zeitfahrenStrecke` zu Host, Chromium-Runner und Node-Motor. Messhebel
  // `window.__arena.zeitfahrenStrecke("alt"|"lang"|{faktor,startAbstand}|null)` vor dem Umschlag vor der Vorgabe "lang".
  // Gewaehlt wird EINMAL je Rennen in bauSpurt() (`bahnZfStrecke`, mit M.sichern()/M.zurueck() gesichert).
  const ZF_STRECKE_KONSTANTE=Object.freeze({
    alt:Object.freeze({regel:"alt", faktor:1, startAbstand:0.8}),
    // Startabstand 2,6 -> 3,0 Sim-s (29.11., Chris: „beim Zeitfahren kannst du auf 3 Sekunden Abstand gehen“; innerhalb von „lang“, weil
    // noch kein Spielstand den Stempel traegt -- docs/design/spieldauer-angleichen-29-11.md).
    lang:Object.freeze({regel:"lang", faktor:1.4, startAbstand:3.0})
  });
  let ZF_STRECKE_EXPLIZIT=null;
  let bahnZfStrecke=ZF_STRECKE_KONSTANTE.alt;
  function zeitfahrenStreckeWaehlen(){
    if(ZF_STRECKE_EXPLIZIT)return ZF_STRECKE_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenStrecke;
    return f==="alt"?ZF_STRECKE_KONSTANTE.alt:ZF_STRECKE_KONSTANTE.lang;
  }
  // Streckenfaktor des laufenden Rennens (1 fuer jede andere Bahn und fuer die alte Strecke).
  const zfStreckeF=()=>bahnZfStrecke.faktor;
