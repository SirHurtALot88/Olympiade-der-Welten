    "i-spy":{
      // MATRIX: intelligence 18, torment 17, spirit 13, will 12, charisma 9,
      // determination 8, speed 8, dexterity 8, awareness 5, health 2. Zehn Attribute mit
      // Gewicht — die breiteste Matrix aller zwanzig Disziplinen. KEIN power (BASIS_JE_DISC
      // kennt es nicht) — gemessen laeuft es mit r=-0,539 gegen die I-Spy-Eignung (Gegencheck
      // Abschnitt 0), deshalb liest KEIN Sub-Skill unten `power`.
      //
      // SCHATZSUCHE STATT SPEED-SCHACH-DUELL (PR 1, docs/design/
      // i-spy-schatzsuche-konzept-21-09.md + i-spy-opus-gegencheck-21-09.md, Chris'
      // Sprachnachricht 21.09.): I-Spy war die einzige Disziplin, die die 0,80-Schranke NICHT
      // nahm (rho 0,684, data/generated/rangtreue-basislinie.json:119) — ein Speed-Schach mit
      // anderen Zahlen (sechs Bernoulli-Wuerfe, zehn duenn gewichtete Attribute). `duell:true`
      // faellt hier zugunsten von `schatzsuche:true` weg: Chris' Bild ist eine Schatzsuche nach
      // Informationen (zwoelf Fundorte mit drei Stufen und drei Raetselarten), kein Duell Brett
      // gegen Brett. Der Chassis-Dispatch faellt damit automatisch auf den bestehenden
      // Auftritt-Pfad (WERTUNG_AUFTRITT/spieleBuehneAuftritt, s. dortige "GENERISCH ueber..."
      // Kommentare) — kein neuer Einstiegspunkt.
      //
      // ACHT TICKS STATT SECHS DURCHGAENGE (Konzept 2.3): mehr, aber vor allem GESTUFTE
      // Ereignisse — jeder Tick traegt eine SPUEREN-Entscheidung (welche Truhe?) UND eine
      // KNACKEN-Entscheidung (gelingt sie?), statt eines einzigen Bernoulli-Wurfs mit festem
      // Punktbetrag. `baueSchatzsuche()` (s.u., vor stepBuehne()) ist der dritte eigene
      // Bühnen-Rechner (Vorbild `baueHebenDuelle()`): die zwoelf Fundorte sind EIN geteilter,
      // veraenderlicher Zustand aller zwoelf Teilnehmer (Fortschritt/Leerung wirkt
      // seitenneutral, 1.4), laesst sich also nicht je Teilnehmer fuer sich vorausrechnen.
      // Anders als Heben KEHRT der Aufruf in bauBuehne() aber nicht zurueck — I-Spy braucht
      // kein `.vorteil`/Duell-Paarungsergebnis, nur befuellte `runden[]`, und die bestehende
      // Enthuellungs-Warteschlange (die generische REIHENFOLGE ganz am Ende von bauBuehne())
      // funktioniert dafuer unveraendert, exakt wie fuer jede andere Auftritt-Buehne.
      label:"I-Spy", jeSeite:6, rundenN:32, rundenDauer:60/(32*6*2), schatzsuche:true,
      failAbzug:0.55, failWort:"übersieht das Detail", erfolgWort:"entdeckt den Hinweis",
      // SIEBEN SUB-SKILLS STATT DER GETEILTEN SIEBEN-ROLLEN-FORMEL (Konzept 1.2, Football-
      // Praezedenzfall: eigene Sub-Skill-Namen statt GRUNDLAGE/TECHNIK/... — dort acht eigene,
      // hier sieben nach den sechs vorhandenen Slots benannt). SPUERSINN entscheidet in
      // baueSchatzsuche(), WELCHE Truhenstufen ein Spieler in einem Tick ueberhaupt sieht;
      // LOGIK/MENSCHENKENNTNIS/FINGERFERTIGKEIT sind die drei Raetselarten (1.5); NERVEN
      // entscheidet die Bearbeitungsreihenfolge, wenn mehrere Teilnehmer im selben Tick um
      // dieselbe (durch F2 fuer alle attraktive) Truhe konkurrieren — der Teil von "Reihenfolge
      // am Fundort" (3.3), der schon OHNE die Reaktionsmechanik aus PR 2 greift, weil die
      // Fundorte ohnehin geteilter Zustand ueber alle zwoelf Teilnehmer sind; AUSDAUER ist der
      // Konzentrationsverlust ueber die Ticks (Analogon zu `ermued` in der generischen
      // Rundenformel oben). TEAMGEIST ist PR-2-Vorarbeit: ihr Reaktionswurf wird in
      // baueSchatzsuche() JEDEN Tick gezogen und VERWORFEN (Bauplan 7.2: "Reaktionswurf wird
      // trotzdem schon gezogen und verworfen, damit PR 2 den rr()-Verbrauch nicht
      // verschiebt") — TEAMGEIST traegt in DIESER PR deshalb noch KEIN mechanisches Gewicht,
      // das ist beabsichtigt, nicht vergessen.
      //
      // BUDGET-KALIBRIERUNG (Pflichtpruefung, CLAUDE.md) — DIESE ZAHLEN SIND NICHT DER
      // KONZEPT-VORSCHLAG AUS 1.2, SONDERN DAS ERGEBNIS EINER MESSREIHE, wie die Aufgabe
      // verlangt ("nach der Budget-Methode kalibrieren, nicht die Vorschlagszahlen ungeprueft
      // uebernehmen"). Zwei Befunde trugen die Kalibrierung, beide gemessen mit
      // `scripts/messe-arena-einfluss.mjs i-spy` (n=48 UND n=96) und
      // `scripts/miss-alle-disziplinen.mjs 24 i-spy` gegeneinander:
      //
      //  1. AWARENESS IN SPUERSINN war wie im Gegencheck (Abschnitt 6.5-Nachtrag) vorhergesagt
      //     der erste Pp-Kandidat — von den vorgeschlagenen 25 % auf 10 % gesenkt.
      //  2. GROESSERER BEFUND, den das Konzept nicht vorhersah: TORMENT (Matrixgewicht 17,
      //     zweithoechstes) korreliert auf dem 17-Spieler-Testkader nur mit r=+0,038 mit der
      //     I-Spy-Eignung (Gegencheck Abschnitt 0) — praktisch UNKORRELIERT, obwohl es
      //     matrixschwer ist. Ein Sub-Skill-Mix, der Torment sein volles Matrixgewicht gibt
      //     (wie 1.2 es vorschlaegt: SPUERSINN 30 %, MENSCHENKENNTNIS 50 %), erfuellt zwar das
      //     Budget, drueckt aber rho je Spiel spuerbar, weil er ein Zehntel des Ergebnisses an
      //     ein Attribut haengt, das mit der GESAMT-Eignung dieses Kaders kaum etwas zu tun
      //     hat. Umgekehrt greift INTELLIGENZ (r=+0,650, die staerkste Einzelkorrelation) UND
      //     WILL (r=+0,627): SPUERSINN staerker auf Intelligenz zu legen (60 statt 45 %) und
      //     LOGIK von Intelligenz weg auf Will/Determination zu verschieben (Intelligenz sitzt
      //     dort schon ausreichend ueber SPUERSINN) hob rho je Spiel (Median ueber die
      //     Kader-Familie) von 0,624 auf 0,707 bei gleichzeitig BESSERER Pp-Abweichung
      //     (23,3/21,2 bei n=48/96 gegen budget-konforme, aber rho-schwaechere Alternativen).
      //     Torment bleibt trotzdem MIT vollem Matrixpreis vertreten (17,7 %/-0,4 Pp
      //     Abweichung) — nur eben nicht ueberproportional draufgesattelt.
      //
      // TEILPUNKTE BEI FEHLSCHLAG (ISPY_TEILPUNKTE_ANTEIL, s.u.) ist der zweite,
      // groessere Kalibrierhebel — er wirkt auf die VERLAESSLICHKEIT (Ereignisrauschen bei nur
      // acht Ticks), nicht auf die Validitaet/das Budget hier; Begruendung und Abtastung
      // stehen bei der Konstante selbst.
      //
      // KALIBRIERRUNDE 2 (22.09., PR-Beschreibung des Branches i-spy-kalibrierrunde-2-rho-22-09): DAS REZEPT
      // OBEN blieb unangetastet (durchgemessen, aber kein Gewinn gefunden — s. Grid-Tabelle
      // im PR-Text). Der Hebel, der rho tatsaechlich weiterbewegte, sass in der SPUEREN-Phase
      // (ISPY_SIEHT2_*/ISPY_SIEHT3_*, s.u.) und in ISPY_TEILPUNKTE_ANTEIL — beide dort
      // dokumentiert. rho je Spiel (Median): 0,730 → 0,778.
      //
      // Isolationsnachweis: `node scripts/miss-alle-disziplinen.mjs 24` (alle zwanzig, vor
      // und nach dieser PR) — nur i-spy bewegt sich, die anderen neunzehn Zeilen sind
      // bit-identisch (s. PR-Beschreibung).
      //
      // NACHGEZOGEN, NICHTS GEAENDERT (Task #46, 02.10., docs/design/i-spy-pp-rezeptrunde-
      // diagnose-02-10.md). Aktueller Ist-Stand kaderfest (n=24): rho je Spiel 0,750 (Spannw.
      // 0,177), rho Saison 0,881 (Spannw. 0,210) — "knapp" (0,70-0,80), dieselbe Groessenordnung
      // wie am 26.09. (0,756/0,909), Abweichung liegt innerhalb der Kaderrauschen-Spannweite,
      // keine Regression (data/generated/rangtreue-basislinie.json traegt exakt diese Zahlen).
      // Pp sauber im Budget: 16,6/12,8 (zwei unabhaengige Saatstroeme, n=48) — der
      // Ziel-konflikt-Fall (rho vs. Pp, CLAUDE.md) liegt hier NICHT vor, das Rezept belohnt
      // bereits die richtigen Attribute. Getestet, in einer isolierten Kopie, NICHT committet:
      // ein additiver EV-Bonus (F2, Fable-Idee I-6, "Rotation der Raetselart nach jedem
      // Versuch") auf die zuletzt NICHT gespielte Raetselart, 0,1/0,2/0,4 Staerke — rho je
      // Spiel blieb bei 0,760/0,740/0,747, flach und innerhalb der eigenen Kaderrauschen-
      // Spannweite, kein Hebel. Grund (Diagnose-Dokument Abschnitt 3): der GETEILTE
      // Truhen-Pool erzwingt die Durchmischung ueber die drei Raetselarten bereits (derselbe
      // Mechanismus, dessen FEHLEN den P1-Prototyp Saison-Validitaet gekostet hat) — ein
      // zusaetzlicher expliziter Bonus traegt ueber diese bereits vorhandene Durchmischung
      // hinaus nichts weiter bei. Die verbleibende Luecke (Verlaesslichkeit 0,724, noetig
      // fuer 0,80 bei der gemessenen Validitaet waere 0,825) ist eine Konzeptfrage (Fable,
      // fable-ideen-arena-ispy-30-09.md, I-1/I-2/I-3/I-4 — allesamt Klasse M, Chris'
      // Entscheidung), keine Rezept-/Zahlenfrage mehr.
      //
      // KALIBRIERRUNDE 3 (27.10., Task #197, docs/design/organisch-tdm-battlefield-ispy-27-10.md
      // Abschnitt 2): 32 STATT 8 TICKS + TRESOR 45 STATT 60 (ISPY_PUNKTWERT unten).
      //
      // WARUM MEHR TICKS DIESMAL HELFEN: die "8->16 Ticks bringt nur +0,011"-Zahl aus
      // Abschnitt 7 von stand-aller-disziplinen.md stammt von einem aelteren Motorstand und gilt
      // nicht mehr. Wichtig fuer jede kuenftige Tick-Messung: `rundenDauer` MUSS mitskaliert
      // werden — MOTOREN[bd].lauf() bricht nach 120 s Buehnenzeit ab, und wert() liest nur
      // ENTHUELLTE Runden. Wer nur rundenN hochsetzt, misst stillschweigend abgeschnittene Spiele
      // (genau das liess 20/24/32 Ticks in der ersten Messreihe dieser Runde flach aussehen).
      //
      // WARUM TRESOR 45: die tatsaechlich verdiente Punktmasse je Raetselart lag bei Logik 42,0 /
      // Verhoer 38,6 / Mechanik 19,4 % statt der Matrix-Zielanteile 37,6/36,5/25,9
      // (ISPY_ZIEL_ANTEIL) — nur Logik/Verhoer haben Tresore, die 60er zogen die Masse dorthin.
      // Gemessen bestaetigt: der Saison-Rangfehler eines Spielers korreliert positiv mit LOGIK
      // (partiell r=+0,41) und negativ mit FINGERFERTIGKEIT/MENSCHENKENNTNIS. Mit 45 liegen die
      // Anteile bei 39,8/35,4/24,7 %, und der Jackpot-Anteil am Einzelspielrauschen sinkt.
      //
      // ERGEBNIS (kaderfest, n=48 je Paarung, Standard-Saatstrom / zweiter Strom saat0=5 000 000):
      // rho je Spiel 0,749 -> 0,817 / 0,710 -> 0,811 (5 von 5 Paarungen besser, beide Stroeme),
      // Saison 0,839 -> 0,888 / 0,895, Star Rang 1 47,1 -> 54,2 % / 52,1 %, erste zwei
      // 77,1 -> 84,2 % / 81,7 %, Star letzter 0 %, Paartreue (>=15) 94,5 -> 96,8 % / 96,6 % —
      // G1* auf beiden Stroemen erfuellt. Tick-Reihe (Tresor 45, beide Stroeme): 8 0,784/0,779 ·
      // 16 ~0,79 · 24 0,807/0,802 · 32 0,817/0,811 · 40 0,828/0,813 · 48 0,830/0,802 — ab 32 flach.
      // Geprueft und verworfen in derselben Runde (alle flach oder schlechter): steilere Knack-/
      // Sichtkurve, breites Matrix-Sichttor (bestaetigt Kennerblick-Befund: breiterer Zugang
      // kostet Validitaet), Teilpunkte 0,4/0,7, NERVEN-Anteil 0,1, Nachfuellfolgen mit
      // Mechanik-Tresor (Validitaet hoch, Verlaesslichkeit runter), Art-Punktfaktoren.
      // rundenDauer folgt der 60-s-Konvention aller Buehnen (60/(rundenN*jeSeite*2)) — die
      // Enthuellung laeuft dadurch viermal so schnell wie vorher (Anzeige-Frage, s. PR).
      // MATRIX-STAND max30 (31.12., nur neue Spiele): auf die neuen Anteile eingestellt (`matrixRezept`, docs/regeln/matrix-stand.md).
      rezeptMax30:{
        SPUERSINN:        {intelligence:49,torment:29,awareness:11,charisma:6,speed:5},
        LOGIK:            {will:39,intelligence:27,determination:26,spirit:8},
        MENSCHENKENNTNIS: {charisma:45,spirit:32,torment:23},
        FINGERFERTIGKEIT: {dexterity:43,speed:32,torment:25},
        NERVEN:           {dexterity:30,awareness:29,will:15,determination:14,speed:12},
        TEAMGEIST:        {spirit:48,charisma:29,awareness:23},
        AUSDAUER:         {spirit:54,speed:29,health:17},
        DURCHSETZEN:      {torment:71,spirit:18,will:11},
        KOMBINIEREN:      {intelligence:21,torment:18,awareness:14,spirit:12,charisma:11,determination:7,dexterity:6,speed:6,will:4,health:1}
      },
      rezept:{
        // PP-RUNDE 06.12. (docs/design/ispy-pp-06-12.md): intelligence trug gepoolt +5,3 Pp ueber
        // seinem Matrixgewicht (Hauptkanal SPUERSINN, ~30 % des Einflusses), speed/charisma/dexterity
        // je rund -2. SPUERSINN gibt 13 intelligence an awareness/charisma/speed ab, LOGIK 2 int und
        // 5 determination an spirit, NERVEN verschiebt will/determination zu dexterity/speed,
        // AUSDAUER 10 health zu speed. Vorher: SPUERSINN {intelligence:60,torment:30,awareness:10},
        // LOGIK {intelligence:22,will:48,determination:30}, NERVEN {will:25,awareness:20,
        // determination:25,dexterity:20,speed:10}, AUSDAUER {spirit:50,health:30,speed:20}.
        SPUERSINN:        {intelligence:47,torment:30,awareness:11,charisma:6,speed:6},
        LOGIK:            {intelligence:20,will:47,determination:25,spirit:8},
        MENSCHENKENNTNIS: {torment:22,charisma:40,spirit:38},
        FINGERFERTIGKEIT: {dexterity:45,speed:35,torment:20},
        NERVEN:           {will:18,awareness:22,determination:13,dexterity:32,speed:15},
        TEAMGEIST:        {spirit:55,charisma:25,awareness:20},
        AUSDAUER:         {spirit:50,health:20,speed:30},
        // DURCHSETZEN (17.11., Knack-Motor V2 + Schubsen, docs/design/ispy-knacken-ortswahl-
        // schubsen-17-11.md): der Duellwert beim Schubsen am Doppelmoebel (ispyV2Kontakt()).
        // Nur Attribute mit Matrixgewicht (Budget-Guard); Mischung per Pp-Messung gewaehlt.
        DURCHSETZEN:      {torment:65,spirit:20,will:15},
        // KOMBINIEREN (07.12., docs/design/i-spy-rho-sym-07-12.md): die allgemeine Ermittler-
        // Kompetenz im Knack-Tempo (ispyKEff, 80 %) und im Reihenfolge-Schluessel. Gewichte = exakt
        // die Matrixzeile, damit der Allround-Anteil das Budget von selbst einhaelt.
        KOMBINIEREN:      {intelligence:18,torment:17,spirit:13,will:12,charisma:9,determination:8,speed:8,dexterity:8,awareness:5,health:2}
      },
      // ZWOELF FUNDORTE (Konzept 2.1, KORRIGIERTES Layout aus dem Gegencheck Abschnitt 3.4/T5
      // — nicht die Drittel-Anzahl-Fassung des ersten Entwurfs): Logik 5 (4x Notiz/Akte + EIN
      // Tresor), Verhoer 3 (2x Akte + EIN Tresor), Mechanik 4 (2x Notiz + 2x Akte). Das
      // verteilt die PUNKTMASSE (nicht die Fundort-ANZAHL) proportional zum Matrixanspruch
      // jeder Raetselart (1.5: Logik 37,6 %, Verhoer 36,5 %, Mechanik 25,9 % — das
      // Drittel-Anzahl-Layout traf stattdessen 22,6/38,7/38,7 % und gab beide Tresore an
      // Mechanik+Verhoer, keinen an Logik, das schwerste Matrixattribut der Disziplin).
      // Fuenf Spiegelpaare plus zwei Fundorte auf der Mittelachse (x=0.50, je gleich weit von
      // Heim links/Gast rechts) — SPIEGELSYMMETRIE IST PFLICHT (`miss-arena-buehne-spiegel.mjs`
      // muss Heim:Gast nahe 50:50 lesen), deshalb aendert `ispyAktiveFundorte()` (s.u.) bei
      // kleinen Kadern nur GANZE Bloecke, nie eine Haelfte eines Spiegelpaars.
      //
      // MEHRWEGE-TRESORE (`neben`, Konzept 1.6 + Chris' asymmetrischer Nachtrag): die zwei
      // Tresore (Stufe 3) haben je einen Nebenweg — Primaerweg (die native Raetselart dieser
      // Truhe) zahlt den vollen Punktwert, der Nebenweg nur 65 % (Variante A "weniger Punkte",
      // s. ISPY_NEBENWEG_PUNKTFAKTOR unten — Variante B, ein zusaetzlicher Chance-Abzug, blieb
      // bewusst ungesetzt, um die KNACK-Formel nicht doppelt zu strafen; A allein reicht, um
      // Chris' "die bringen dann nicht so viele Punkte" woertlich abzubilden). ZWEI
      // VERSCHIEDENE Paarungen (nicht zweimal dieselbe): der Logik-Tresor bekommt
      // FINGERFERTIGKEIT als Nebenweg, der Verhoer-Tresor LOGIK — die dritte moegliche Paarung
      // (Fingerfertigkeit+Menschenkenntnis) bleibt fuer eine spaetere Runde offen. Feste
      // Paarung je FUNDORT-POSITION (nicht per Saat neu gewuerfelt) — Frage aus Konzept
      // Abschnitt 1.6/8 damit fuer PR 1 entschieden: Wiedererkennbarkeit vor Abwechslung, damit
      // eine kaderfeste Messung dieselbe Mechanik ueber alle Saaten sieht.
      //
      // DIE TUER IST BILD, KEINE SPERRE (`bild:"tuer"`, Konzept 2.1 + Gegencheck Abschnitt 2 —
      // beide Mechanik-Akten in den unteren Ecken, je eine nahe der eigenen Startseite): wer
      // keinen guten FINGERFERTIGKEIT-Spieler hat, laesst diese Truhe liegen und verliert ihre
      // Punkte — er verliert KEINEN Zug, und er blockiert niemanden. Genau das ist Chris'
      // "Power"-Bild (uebersetzt in die matrixlegale Nachbarin FINGERFERTIGKEIT, da
      // BASIS_JE_DISC["i-spy"] kein power kennt und power r=-0,539 gegen die Eignung liest),
      // ohne die gemessen schaedliche Sperre (ein Gate wuerde ganzen Seiten Zuege durch die
      // Schwaeche eines einzigen Mitspielers nehmen — dieselbe Fehlerklasse wie Takeshis
      // `tackleNerven`, 0,937 -> 0,902, nur ueber die ganze Seite statt einen Zug). `bild` wird
      // vom Motor in PR 1 nicht gelesen — reine Datenzeile fuer PR 3 (Bühnenbild).
      // HINWEISTEXTE (I-5 "Die Fallakte", Task #42, Konzept-Abschnitt s.o.): reine
      // Datenzeile je Fundort, GENAU wie `bild:"tuer"` zwei Zeilen weiter unten schon
      // "vom Motor in PR 1 nicht gelesen" ist -- kein rr()-verbrauchender Code liest
      // `hinweis`, nur die neue Anzeige an der Enthuellung (ispyFallakteVermerken(), s.
      // bei ISPY_FALLAKTE_KATEGORIE). Cluedo-Kategorien je Raetselart (1.5-Verteilung
      // oben: Logik 5/Verhoer 3/Mechanik 4 Fundorte): LOGIK->Womit (die Tatwaffe, per
      // Deduktion), VERHOER->Wer (die/der Verdaechtige, durch Befragung), MECHANIK->Wo
      // (der Tatort, am Schloss/an der Tuer erschlossen).
      // `fundorte` bleibt der FALLBACK/Standardraum fuer jeden Code, der noch nichts von
      // Raeumen weiss (identisch mit ISPY_FUNDORTE_WERKSTATT, s. Kopfkommentar "I-SPY: DREI
      // RAEUME" oben) -- `baueSchatzsuche()` ersetzt ihn je Seite durch den TATSAECHLICH
      // gewaehlten Raum (ISPY_RAEUME[archiv|werkstatt|salon], s. dort).
      fundorte:ISPY_FUNDORTE_WERKSTATT,
      // WERTUNGSTABELLE (nur Woerter, wie bei Wettessen/Speed-Schach — Spalten kommen
      // unveraendert aus WERTUNG_AUFTRITT, s. Kommentar dort: "keine Aenderung an der
      // geteilten Buehnen-Punkteformel").
      // WERTUNGSTABELLE-FUSS (PR 4, Politur): "Funde"/"Reak" sind die beiden additiven
      // Anzeigefelder u.funde/u.reaktionen (PR 1/2, ":14629"/":14634" ff.) — die Spalten
      // selbst kommen aus WERTUNG_AUFTRITT()s `art.schatzsuche`-Gate (s. dort), nur die
      // Woerter im Fuss stehen hier, wie failKopf/das Fuss-Muster ueberall sonst.
      wertungTabelle:{failKopf:"Übersehen",
        fuss:"„Pkt\" sind die Punktwerte der geknackten Fundorte (10 Notiz / 25 Akte / 60 Tresor) plus Teilpunkte für angebrochene, nicht geknackte Truhen. „Übersehen\" zählt Ticks ohne vollen Fund. „Funde\" zeigt geknackte Fundorte nach Stufe (Notiz/Akte/Tresor). „Reak\" zählt, wie oft er als Läufer zu einem sichtbaren fremden Fund geschickt wurde (R-2) — beide rein additiv, ohne Einfluss auf „Pkt\". „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."}
    },

