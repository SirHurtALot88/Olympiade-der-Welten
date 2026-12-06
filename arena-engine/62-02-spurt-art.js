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

