    breaking:{
      // MATRIX: will 28, torment 22, health 18, power 10, determination 10, stamina 8,
      // dexterity 2, intelligence 2. KEIN Charisma — anders als die anderen drei
      // Buehnen-Disziplinen traegt hier nicht das Lächeln, sondern die Praesenz im
      // Battle. Publikum speist sich deshalb aus Wille und Torment, nicht aus Charisma.
      // RUNDENZAHL VERDOPPELT (07.09., dieselbe Fable-Recherche wie bei Eiskunstlauf oben,
      // Abschnitt 4.3/4.4): derselbe Verlaesslichkeitsbefund, kleinerer Puffer — Breaking
      // stand bei rho je Spiel 0,804, nur 0,004 ueber der Schranke, bei einer Saisonzahl von
      // 0,937 (zweithoechste der drei Zieldisziplinen). Gemessen: rho je Spiel 0,804 -> 0,869
      // (n=24) / 0,873 (n=96), beide ueber der 0,85-Zielmarke, Saisonzahl kaum bewegt
      // (0,937 -> 0,951/0,958). rundenDauer halbiert (1,25 -> 0,625), Gesamtdauer bleibt bei
      // 60 s (8 x 6 x 2 x 0,625 s = 60 s, vorher 4 x 6 x 2 x 1,25 s = 60 s). Nebenbefund: ein
      // Breaking-Throw (WDSF-/Olympia-Bewertung) besteht aus mehreren Bewertungsmomenten
      // (Einstieg, Power-Move, Freeze/Ausstieg) ueber typischerweise mehr als einen Durchgang
      // — rundenN:4 bildete kaum mehr als einen Move-Zyklus ab, rundenN:8 sind zwei.
      // rundenDauer 0,625 -> 0,35 (22.09., Gauntlet-Kalibrierrunde): das 120-simulierte-
      // Sekunden-Messfenster (MOTOREN.breaking.lauf()) begrenzt, wie viele Zuege insgesamt
      // enthuellt werden koennen (120/rundenDauer) -- der Gauntlet braucht bei hoeherem
      // GAUNTLET_HP_MAX (s.u.) spuerbar mehr Zuege als die alten, festen acht je Teilnehmer
      // (bis zu elf Ausscheiden in einer Kette statt zwoelf unabhaengiger Achter-Auftritte).
      // Ohne diese Senkung waere ein Teil der Kette im Extremfall (fast alle 12 Kaempfer
      // ausgeschieden) nach 120 s noch nicht enthuellt gewesen -- u.summe haette dann nur den
      // enthuellten Teil gezaehlt, ein stiller Messfehler statt einer echten Rezeptzahl.
      label:"Breaking", jeSeite:6, rundenN:8, rundenDauer:0.35,
      // GAUNTLET STATT AUFTRITT (22.09., Chris' Sprachnachricht, woertlich): „breaking point
      // faend ich vermutlich besser wenn da spieler 1 vs 1 kaempft und der sieger kaempft dann
      // vs spieler 2 aus dem anderen team usw. so kann zb ein starker spieler auf slot 6 noch
      // mal richtig aufholen und spieler 4 5 und 6 vom gegner besiegen. die HP nimmt er
      // natuerlich mit in die folgerunde, geht also angeschlagen in die kaempfe rein, wer
      // uebrig bleibt scored einen punkt." Ersetzt den bisherigen WERTUNG_AUFTRITT-Ablauf
      // (zwoelf unabhaengige Einzelauftritte, je art.rundenN feste Durchgaenge, s. der
      // generische Block in bauBuehne() unten) durch eine ECHTE Kette: Team-Slot 1 gegen
      // Team-Slot 1 (feste Aufstellungsreihenfolge, s. `mine`/`gegner`), der Sieger bleibt MIT
      // SEINEM AKTUELLEN HP-STAND im Ring (kein Reset) und tritt gegen den naechsten noch
      // nicht angetretenen Kaempfer des VERLIERER-Teams an, bis ein Team komplett aufgebraucht
      // ist. `gauntlet:true` ist die eine Weiche (baueGauntlet(), s. dort, analog zu
      // `heben`/`schatzsuche` oben) -- rezept/failAbzug/erfolgWort/failWort bleiben WOERTLICH
      // unveraendert, dieselbe Ertragende-Pruefung wie im generischen Auftritt-Block laeuft pro
      // Zug weiter (gauntletRunde(), reine Extraktion), nur jetzt so oft, wie ein Teilnehmer
      // tatsaechlich im Ring steht, statt einer festen Zahl. `u.summe` (die Zahl, die
      // MOTOREN.breaking.wert() liest, also die Rangtreue misst) bleibt deshalb unveraendert
      // "die Summe der eigenen Punkte" -- s. baueGauntlet()-Kommentar fuer die volle Herleitung
      // und die Vorher/Nachher-Kalibrierung in der PR-Beschreibung.
      gauntlet:true,
      // EIGENES BUEHNENBILD "BREAKING CYPHER" (Fable-Recherche
      // docs/design/breaking-folter-survival-visuelle-identitaet-recherche-08-09.md, Opus-
      // Synthese docs/pm-briefings/opus-synthese-eiskunstlauf-breaking-08-09.md, Umsetzung
      // 08.09.): cypher:true schaltet zeichneBuehne() auf zeichneBreaking() um -- dieselbe
      // Weiche wie heben/schach oben, dritte Instanz desselben Musters. Uebersetzt die
      // kanonische, bereits produktive React/SVG-Buehne
      // (app/foundation/discipline-stage/arena/disciplines/breaking.tsx: lila Druck-Arena,
      // vier Ring-Zonen GEBROCHEN/SCHMERZGRENZE/STONE FACE/MIND FORTRESS, zentraler
      // SURVIVOR-Spotlight) in Canvas-Primitiven. Rein zeichnerisch: rezept/failAbzug
      // bleiben unveraendert, keine Formel wird beruehrt.
      cypher:true,
      // WORTWAHL FOLTER STATT BREAKDANCE (13.09.). Chris, woertlich: „das ist doch quasch
      // sett den move oder so klingt wie breakdance" — und zur Klarstellung des Konzepts:
      // „wir hatten schon clarified dass breaking NICHT breakdance ist sondern ein foltern!!!!
      // […] einer schmerz zufügt der andere muss es aushalten dann ist wieder der andere dran
      // bis einer aufgibt". Die alten Worte („setzt den Move" / „Move bricht ab") stammten aus
      // dem Breakdance-Missverstaendnis und waren die EINZIGE Stelle, an der dieses Vokabular
      // noch im Ticker und in der Wertungstabelle sichtbar war — die sechs Slot-Namen
      // (SLOTS_JE_DISC.breaking: Bruchpunkt/Standhalten/Steingesicht/Aushalten/Zermuerbung/
      // Unbroken) und die vier Ring-Zonen tragen die Folter-Erzaehlung laengst.
      //
      // RANGTREUE-NEUTRAL PER BAUART, nicht per Hoffnung: erfolgWort/failWort werden im
      // gesamten File AUSSCHLIESSLICH ueber `art.erfolgWort`/`art.failWort` gelesen und
      // immer nur gegen sich selbst verglichen (:11549/:11552 schreiben `ereignis`,
      // :12254/:12423/:13127/:13128/:13157/:13632/:13700/:12547 vergleichen dagegen) —
      // kein einziger Vergleich gegen ein Stringliteral. Der Wert ist ein Etikett, kein
      // Eingabewert. Nachgemessen (miss-alle-disziplinen.mjs 24, alle zwanzig): bit-identisch.
      failAbzug:0.55, failWort:"bricht ein", erfolgWort:"hält stand",
      // NACHGEZOGEN: erste Messung stand bei 68,4 Pp. Dexterity (Matrixgewicht 2, quasi
      // irrelevant) sass in TECHNIK, der Erfolgschance-Rolle, und las dadurch 26,2 % —
      // mehr als Wille (28, der Hoechstwert). Torment (22, zweithoechster Wert) sass NUR
      // in den beiden nicht erfolgsgebundenen Rollen (SPITZENMOMENT, PUBLIKUM, WAGNIS)
      // und blieb bei 11,7 %. Jetzt traegt Torment auch die Erfolgschance mit, Dexterity
      // bleibt nur dort, wo die Matrix ihm ueberhaupt ein Gewicht gibt.
      //
      // GAUNTLET-KALIBRIERRUNDE (23.09., Review-Fund auf PR #1015): dieses Rezept ist eine
      // WOERTLICHE Extraktion aus der alten Auftritt-Mechanik (s. gauntletRunde()-Kommentar
      // oben) und trug deren vorbestehende Pp-Abweichung (26,8 Pp) unveraendert in den
      // Gauntlet — dort gemessen 32,5 Pp (n=6, systematisch zu guenstig, s. CLAUDE.md/
      // Handbuch 3.2: kleine Stichproben LESEN NIEDRIGER als der wahre Wert, nie hoeher).
      // URSACHE, NACHGEDACHT VOM FORMELBAU HER (nicht nur vom Rezept): TECHNIK/NERVEN
      // speisen `erfolg` in gauntletRunde() — und Erfolg entscheidet nicht nur ueber
      // GAUNTLET_SCHADEN_ERFOLG/FAIL (10 vs. 24 HP), sondern damit auch, wie lange ein
      // Ueberlebender im Ring bleibt und WIE VIELE eigene Zuege (also wie viel `u.summe`)
      // er ueberhaupt noch sammelt — ein Attribut in TECHNIK/NERVEN wird also nicht nur
      // ueber seinen Formel-Koeffizienten gehebelt, sondern zusaetzlich ueber die
      // Ueberlebensdauer VERSTAERKT (exakt der Mechanismus, der oben schon Dexterity bei
      // nur 2 Matrixpunkten auf 26,2 % trieb). Wille sass VOR dieser Runde in FUENF der
      // sieben Kanaele (GRUNDLAGE, TECHNIK, NERVEN, SPITZENMOMENT, PUBLIKUM) — darunter
      // BEIDE erfolgsgebundenen — und nahm sich dadurch einen Grossteil dieses Hebels,
      // obwohl die Matrix ihm mit 28 nur den ERSTEN Platz gibt, nicht die alleinige Rolle.
      // Torment (22) sass dagegen in KEINEM linearen, immer wirkenden Kanal (GRUNDLAGE) und
      // Power/Determination (je 10) kamen praktisch nur in den am staerksten verduennten
      // Kanaelen vor (SPITZENMOMENT/WAGNIS mit Faktor 0,35*(0,4+WAGNIS*0,006), s. Formel).
      //
      // NEUES REZEPT, PRINZIP STATT FEINJUSTAGE: jedes Attribut bekommt HOECHSTENS EINEN
      // der beiden erfolgsgebundenen (verstaerkten) Kanaele TECHNIK/NERVEN, nie beide —
      // Wille (28) und Torment (22), die beiden Matrix-Hoechstwerte, teilen sich die beiden
      // Kanaele zwischen NERVEN und TECHNIK, statt dass Wille beide dominiert. GRUNDLAGE
      // (immer wirkender Basiswert, Koeffizient 0,7) und PUBLIKUM (immer wirkender
      // Festbonus, Koeffizient 0,12) bilden jetzt zusammen die "sichere", nicht durch
      // Ueberlebensdauer verstaerkte Basis und sind zueinander proportional zur Matrix
      // gesetzt (Wille:Torment:Health:Stamina 28:22:18:8 in GRUNDLAGE, 28:22 in PUBLIKUM).
      // Power (10) bekommt in SPITZENMOMENT/WAGNIS jetzt sein eigenes Hauptgewicht statt
      // Torments drittem/viertem Kanal, Determination (10) bekommt neben TECHNIK zusaetzlich
      // AUSDAUER als zweiten, unverstaerkten Kanal. Dexterity (2) bleibt wie zuvor NUR in
      // WAGNIS, dem am staerksten verduennten Kanal — genau die Lehre aus der vorigen Runde.
      // ZWEITER SCHLIFF (23.09., Nachmessung n=4): erster Anlauf des neuen Rezepts (s.
      // vorherige Fassung im Git-Verlauf) mass 26 Pp -- Torment las 30 % gegen ein
      // Matrixgewicht von 22 (+8,0), Health 13,2 % gegen 18 (-4,8), Power 7,8 % gegen 10
      // (-2,2). Torment aus GRUNDLAGE/PUBLIKUM/TECHNIK etwas zurueckgenommen, der frei
      // werdende Anteil auf Health (GRUNDLAGE) und Power (TECHNIK zusaetzlich zu
      // SPITZENMOMENT/WAGNIS) verteilt.
      //
      // DRITTER SCHLIFF (23.09., Nachmessung n=4): der zweite Anlauf (s. Git-Verlauf) mass
      // 16,7 Pp (deutlich unter der 25er-Schranke) -- Power hatte jetzt ueberzogen (16,2 %
      // gegen 10, +6,2), weil es in DREI Kanaelen (SPITZENMOMENT/TECHNIK/WAGNIS) zu stark
      // vertreten war. Power in allen drei Kanaelen zurueckgenommen (zugunsten von Wille in
      // SPITZENMOMENT, Determination in TECHNIK, Dexterity in WAGNIS), Stamina zusaetzlich
      // ein Stueck GRUNDLAGE gegeben (war mit -2,4 die zweitgroesste verbleibende Luecke).
      // `n=4` ist eine bewusst kleine Stichprobe fuer die Kalibrierung selbst (schnelle
      // Iteration in dieser stark ausgelasteten Sandbox); die Abnahme-Pflichtzahl fuer die
      // PR-Beschreibung kommt aus zwei groesseren, unabhaengigen Saatstaemmen.
      //
      // VIERTER SCHLIFF (Paket 3, Fable 30.09., B1/gauntletRunde()): seit B1 ist TECHNIK nicht
      // mehr NUR eine Punktbonus-Quelle, sondern fuer die Hieb-Familie auch ein direkter
      // Erfolgschance-Kanal -- power sass damit gleichzeitig in SPITZENMOMENT (Wucht-Familie,
      // ebenfalls Erfolgschance) UND TECHNIK (Hieb-Familie), also ZWEIFACH im
      // Ueberlebensdauer-Hebel. Gemessen: power 17,9/18,3 % gegen Matrix 10 (+7,9/+8,3 Pp),
      // health 12,9 % gegen 18 (-5,1), rho 0,808->0,784 (unter die Schranke). Power aus TECHNIK
      // genommen (0 statt 15), die freien 15 Punkte proportional auf torment/determination
      // verteilt (50:35 -> 59:41) -- power sitzt jetzt nur noch in SPITZENMOMENT/WAGNIS, nicht
      // mehr zusaetzlich in TECHNIK. Zusammen mit `GAUNTLET_FAMILIE_GEWICHT` 0,5->0,35 (s. dort)
      // und der Wucht-Familie 4->3 Geraete (s. FOLTER_GERAETE oben) die Gegenmessung fuer die
      // PR-Beschreibung.
      //
      // BUDGET-KONSERVIERUNG (15.11., Task #133, Chris: "budget konservierung sollte eigentlich
      // jetzt fuer alle 20 diszis schon gelten!"): bis hierher kam intelligence (Matrixgewicht 2)
      // in KEINER der sieben Unterfertigkeiten vor -- seine Zeile war unloesbar, es trug faktisch
      // 0 statt 2 (gefunden von tests/buehne-rezept-budget-guard.test.ts, PR #1470). Jetzt sitzt
      // es mit 6 in NERVEN (der "MIND FORTRESS"-Zone: wer den Schmerz durchschaut, haelt laenger).
      // Zugleich ein multiplikativer Zeilenschritt gegen die GEMESSENEN Anteile (Mittel beider
      // Saatstroeme vorher: health 13,1 % gegen 18, determination 13,2 % gegen 10, will 29,5 %
      // gegen 28, power 11,5 % gegen 10): jede Zelle eines Attributs mal (Matrix/Ist)^0,6, je
      // Unterfertigkeit wieder auf 100 normiert. Gemessen (messe-arena-einfluss.mjs breaking 48,
      // Saatversatz 0 / 10 000 000): Pp 14,3/13,9 -> 12,5/10,2, intelligence 0 -> 0,8/1,2 %;
      // rho je Spiel (miss-alle-disziplinen.mjs 24 breaking) 0,867 -> 0,860, Spannweite 0,169 --
      // die Bewegung liegt weit innerhalb des Kaderrauschens.
      rezept:{
        GRUNDLAGE:    {will:32,torment:19,health:34,stamina:15},
        SPITZENMOMENT:{power:54,will:46},
        TECHNIK:      {torment:63,determination:37},
        PUBLIKUM:     {will:59,torment:41},
        NERVEN:       {will:42,health:52,intelligence:6},
        AUSDAUER:     {stamina:69,determination:31},
        WAGNIS:       {power:41,dexterity:59}
      }
    },

