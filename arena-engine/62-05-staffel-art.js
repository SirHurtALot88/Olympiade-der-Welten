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

