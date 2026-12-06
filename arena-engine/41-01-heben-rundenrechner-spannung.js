  // ================== GEWICHTHEBEN: DER HEBER-RUNDENRECHNER ==================
  // Gewichtheben-Plan Teil 4 bis 6, Schritt S1. Alle Zahlen PLATZHALTER, gegen den
  // Korridor in 6.1 zu messen (Schritt S3).
  //
  // WARUM DAS EIN EIGENER RECHNER IST UND KEIN SIEBTER DURCHGANG. Bei jeder anderen
  // Buehnen-Disziplin steht das Ergebnis eines Teilnehmers fuer sich fest, bevor der
  // Auftritt beginnt. Beim Gewichtheben nicht: der dritte Versuch haengt davon ab, ob der
  // Heber gerade hinten liegt. Genau das macht aus zwei Auftritten ein Duell — und es
  // laesst sich nur rechnen, wenn beide Heber im selben Durchlauf stehen.
  //
  // WAS AUS DEM ECHTEN SPORT UEBERNOMMEN IST (Quellen im Plan, Teil 2):
  //   * Zwei Uebungen, je drei Versuche. Zweikampf = bestes Reissen plus bestes Stossen.
  //   * Die Last steigt nie. Nach einem Fehlversuch wird dieselbe Last wiederholt.
  //   * Drei ungueltige Versuche in EINER Uebung sind die Nullwertung: der ganze
  //     Zweikampf ist 0. Das ist die Haerte, die diesen Sport ausmacht.
  //   * Gelingensquoten je Versuchsnummer (Sci Rep 2024, IWF-WM 2011-2023):
  //     Reissen 85,9 / 78,9 / 58,7 %, Stossen 89,3 / 74,4 / 51,4 %.
  //   * Reissen traegt rund 45 % des Zweikampfs.
  //   * Gleichstand: es gewinnt, wer die Last mit WENIGER Versuchen erreicht hat (die
  //     IWF-Regel seit 2017). Erst danach die Reihenfolge.
  // Stossen-3.-Versuch auf 0,55 angehoben (real 51,4 % Maenner / 53,6 % Frauen, Mittel
  // 52,5): mit den staerkeren ANSAGE/NERVEN-Koeffizienten (S3-Kalibrierung) lag die
  // gemessene Quote sonst bei 45-46 % statt im Korridor 50-63 % — der Zuschlag gleicht
  // aus, dass ein hoeher gewagter dritter Versuch (groesserer Sprung, Reaktion auf den
  // Duellstand) im Mittel oefter ueber dem Tagesmaximum liegt als die reine IWF-Quote.
  const HEBEN_BASIS={reissen:[0.885,0.789,0.587], stossen:[0.908,0.758,0.565]};
  const HEBEN_ANTEIL_REISSEN=0.455;
  // T_max = 100 + 3,8 x LAST Sinclair-kg, VOR dem ANSAGE-Faktor aus Variante B (s.
  // HEBEN_TAGESMAX_ANSAGE_K unten). Kontrolle an den Raendern (nur ueber LAST, ANSAGE=50
  // neutral): LAST 100 -> 480 (Talakhadze hebt 492), LAST 50 -> 290 (Weltklasse
  // 55-kg-Klasse: 294), LAST 10 -> 138 (ein Hobbyheber). Bewusst breiter als jede reale
  // Klasse, weil unser Kader beides enthaelt: Lava Golem und Lulu stehen in derselben Liga.
  // VERALTET-HINWEIS (Opus-Review C.3, docs/design/football-gewichtheben-opus-review.md):
  // seit Variante B multipliziert der ANSAGE-Faktor noch obendrauf, rechnerisch bis LAST
  // 100 x ANSAGE 99 -> 586 — ueber Talakhadzes Weltrekord. Praktisch tritt das nicht ein:
  // der staerkste Heber des echten live-save-Kaders (110 Spieler) landet bei 471 kg, weil
  // hohe LAST- und hohe ANSAGE-Werte im Kader nicht zusammenfallen (r(ANSAGE,LAST)=-0,093).
  const HEBEN_KG_BASIS=100, HEBEN_KG_PRO_LAST=3.8;
  // DIE SLOT-ROLLE IST DIE VERSUCHSSTRATEGIE. Die sechs Rollen des Gewichtheben-Slots
  // beschreiben schon Strategien, ohne dass es je jemand so gebaut hat: der Power Opener
  // setzt solide an, der Pressure Lift geht aggressiv, der Final Attempt hebt sich das
  // Wagnis fuer den dritten Versuch auf. Reale Referenz fuer die Spruenge: 5 kg bzw.
  // 2 bis 5 kg (USAW) bei Lasten um 150 bis 200 kg, also rund 3 % und 1,5 bis 3 %. Unsere
  // sind etwas groesser, damit sechs Rollen sichtbar verschieden heben.
  const HEBEN_ROLLEN=[
    {rolle:"Power Opener",   eroeffnung:0.92, sprung1:0.04, sprung2:0.03},
    {rolle:"Safe Lift",      eroeffnung:0.94, sprung1:0.03, sprung2:0.02},
    {rolle:"Pressure Lift",  eroeffnung:0.89, sprung1:0.06, sprung2:0.05},
    {rolle:"Technical Lift", eroeffnung:0.91, sprung1:0.05, sprung2:0.04},
    {rolle:"Grip Anchor",    eroeffnung:0.92, sprung1:0.04, sprung2:0.04},
    {rolle:"Final Attempt",  eroeffnung:0.90, sprung1:0.04, sprung2:0.06}
  ];
  // Wie stark die Sub-Skills die Kurve biegen. Alle PLATZHALTER.
  // KALIBRIERUNG S3 (24.09., nach der ersten Pp-Messung): die vier Zeilen unten waren
  // 4x/3x/3x zu schwach, um Charisma und Dexterity/Speed ausgangswirksam zu machen.
  // Erste Messung (einflussVon, n=48): Power 51,6 % (Matrix 28, +23,6 Pp), Charisma
  // 1,4 % (Matrix 23, -21,6 Pp), Abweichung GESAMT 66,3 Pp — weit ueber der 25-Pp-Schranke
  // (6.1) trotz des Kommentars "Charisma sitzt zweimal, beide ausgangswirksam": NERVEN
  // wirkt nur auf den dritten Versuch, ANSAGE nur auf Eroeffnungshoehe/Sprunggroesse, beide
  // innerhalb eines enormen Tagesmaximums (LAST allein spannt 104 bis 476 kg), das die
  // Ansage-Kanaele nur um wenige Prozentpunkte verschieben konnten. Angehoben, bis Pp im
  // Korridor lag (s. Abschlussbericht fuer die Messreihe).
  const HEBEN_TECHNIK_K=0.0035;   // je Punkt TECHNIK ueber 50 auf jede Gelingchance
  // NERVEN-KORREKTUR (Gameplay-Runde, 03.09.): frueher wirkte NERVEN nur auf den DRITTEN
  // Versuch (HEBEN_NERVEN_K=0,0090 auf 1 von 6 Ereignissen je Heber) — ein einzelner
  // Hebel, der schon am Wettkampfformat selbst kaum Angriffsflaeche hatte. Jetzt wirkt ein
  // kleinerer Grundbetrag auf JEDEN Versuch (Nerven zaehlen nicht nur beim letzten Zug)
  // und ein groesserer Zuschlag zusaetzlich auf den dritten — dieselbe Gesamthoehe am
  // dritten Versuch (0,004+0,006=0,010, vorher 0,009), aber sechsmal so viele Ereignisse,
  // an denen NERVEN ueberhaupt etwas bewegen kann.
  const HEBEN_NERVEN_K=0.0040;        // je Punkt NERVEN ueber 50, auf JEDEN Versuch
  const HEBEN_NERVEN_K_DRITT=0.0060;  // zusaetzlich je Punkt NERVEN ueber 50, nur auf den dritten
  const HEBEN_ANSAGE_EROEFFNUNG=0.0016; // je Punkt ANSAGE ueber 50 auf die Eroeffnungshoehe
  // ANSAGE_SPRUNG: von 0,015 auf 0,024 angehoben. Beim ersten Anlauf (Buehnenbild-Runde)
  // riss eine Anhebung allein (auf 0,032) den Korridor, weil ein hoeher gewagter Sprung
  // OHNE Gegenmassnahme das Risiko (WAGNIS) unveraendert liess — ein Zocker, der mehr
  // wagt, wurde nur haeufiger bestraft, nie mehr belohnt. HEBEN_WAGNIS_ANSAGE_FLEX unten
  // ist die Gegenmassnahme: dieselbe ANSAGE, die groessere Spruenge ansagt, macht den
  // Heber auch abgeklaerter GEGENUEBER dem eigenen Risiko (Buehnenerfahrung, nicht nur
  // Kuehnheit) — reale Referenz: Selbstwirksamkeit/mentale Staerke veraendert nachweislich
  // die tatsaechliche Wettkampfleistung, nicht nur die Bereitschaft, ein Gewicht
  // anzusagen (Bandura, Self-Efficacy; "Clutch"-Literatur im Spitzensport).
  const HEBEN_ANSAGE_SPRUNG=0.032;       // je Punkt ANSAGE ueber 50 auf die Sprunggroesse
  const HEBEN_ERHOLUNG_K=0.0012;  // je Punkt ERHOLUNG ueber 50 auf das Stossen-Maximum
  const HEBEN_WAGNIS_K=6.0;       // Malus je Anteil, den die Ansage ueber dem Tagesmax liegt
  // WAGNIS-FLEX: der fuer die Risikoformel (nicht fuer Tagesmax/Sinclair-Anzeige!) genutzte
  // Massstab ist nicht das nackte Tagesmaximum, sondern ein um ANSAGE gedehnter Massstab.
  // Ein Heber mit ANSAGE 99 behandelt eine Ansage bei 105 % seines echten Maximums wie
  // ein Heber mit ANSAGE 50 eine Ansage bei rund 90 % behandeln wuerde — er UEBERSCHAETZT
  // sein Risiko nicht so schnell. Ein Heber mit ANSAGE 1 tut das Gegenteil: fuer ihn wirkt
  // schon eine Last knapp am eigenen Maximum wie ein Wagnis. Das ist der zweite, groessere
  // Charisma-Hebel neben der Sprunggroesse (Plan Teil 5: "Charisma sitzt zweimal, beide
  // ausgangswirksam") — vorher blieb der zweite Platz (ANSAGE) auf die Eroeffnungshoehe
  // und die Sprunggroesse beschraenkt, beide nur Verschiebungen von wenigen Prozentpunkten
  // INNERHALB des riesigen LAST-Spielraums; jetzt greift er auch in die Erfolgschance
  // selbst, nicht nur in die Ansage.
  const HEBEN_WAGNIS_ANSAGE_FLEX=0.0045; // je Punkt ANSAGE ueber 50, Dehnung des Risiko-Massstabs
  // DER KUEHNE VERSUCH (Chris' Fund 06.09., Recherche mit Messung
  // docs/design/gewichtheben-risiko-versuch-recherche-06-09.md). Die REAKTION AUF DEN
  // DUELLSTAND unten zieht einen zurueckliegenden Heber im dritten Versuch schon immer auf
  // Gegner-Bestwert+1 -- exakt Cassandras "127 kg, weil Gram 126 schaffte", aber IMMER nur
  // das nackte Ausgleichskilo, nie mehr. Diese vier Konstanten fuegen einen FREIWILLIGEN
  // Zuschlag darueber hinaus hinzu -- deterministisch aus ANSAGE (kein neuer Wuerfel fuer
  // die Entscheidung "wie kuehn", s. lastFuer() unten; nur Ausgang und Verletzung wuerfeln
  // weiter ueber rr()). Die Erfolgschance braucht KEINE neue Kurve: ein groesseres Ziel
  // erhoeht automatisch `ueber` in der bestehenden HEBEN_WAGNIS_K-Gerade unten.
  //
  // GEMESSEN (Recherche Abschnitt 3, kaderfest, live-save-Kaderfamilie, n=24 UND n=96): der
  // Zuschlag allein bewegt rho NICHT messbar -- 0,887/0,884 gegen 0,887/0,884 Basis, im
  // Isolationstest (Zuschlag bis 20 kg statt 5, KEIN Bonuskanal) bit-identisch mit der
  // Basis. Rund 3,7 kuehne Versuche je Spiel, 77,4 % Erfolg, 0,7 % Verletzungsquote DER
  // KUEHNEN VERSUCHE (≈0,15 % aller dritten Versuche) bei den hier gewaehlten Werten
  // (Recherche 3.3 -- Ausgangswerte, keine Feinkalibrierung, s. dortiger Abschnitt 5.6).
  //
  // KRITISCH, NICHT VERHANDELBAR (Recherche Abschnitt 0.3/3.1, CLAUDE.md): die Belohnung
  // bei Gelingen ("Punktesieg") fliesst NICHT in `u.summe`/`u.zweikampf` -- ein Bonus DORT
  // ist der einzige gemessene Hebel, der rho ueberhaupt bewegt (ab +20-40 % auf die
  // Kilogramm, weit jenseits einer realistischen Belohnung). Sie bleibt eine Ticker-/
  // Boxscore-Auszeichnung ausserhalb der gewerteten Zahl, s. "PUNKTESIEG" unten.
  const HEBEN_WAGNIS_MAX_KG=5;      // hoechster Zuschlag ueber das Ausgleichs-Kilo hinaus
  const HEBEN_WAGNIS_ANSAGE_K=0.08; // kg Zuschlag je ANSAGE-Punkt ueber 50, VOR dem Max-Deckel
  const HEBEN_INJURY_BASIS=0.02;    // Grundrisiko bei jedem MISSLUNGENEN kuehnen Versuch
  const HEBEN_INJURY_K=0.10;        // zusaetzliches Risiko je Anteil UEBER der Risikokapazitaet
  const HEBEN_INJURY_CAP=0.12;      // hoechstens 12 % Verletzungsrisiko je misslungenem kuehnen Versuch
  // G4 (Fable-Ideen 30.09., Paket 2, Klasse M, klein): "DER WEG ZURUECK NACH DEM
  // FEHLVERSUCH LAEUFT UEBER ERHOLUNG". Der Zuschlag war bis hierher FLACH (0,19 fuer jeden
  // Heber gleich) -- im echten Sport entscheidet die Erholung in den zwei Minuten zwischen
  // zwei Versuchen, ob die Wiederholung gelingt, und das ist Physis, nicht Technik. ERHOLUNG
  // (stamina 40/health 35/will 25, Z. ~14100) hat heute genau EIN Zuhause (HEBEN_ERHOLUNG_K
  // oben, nur das Stossen-Maximum) -- das ist ein zweites, UNABHAENGIGES "mehrere Wege"-Ende
  // desselben Kanals: der Zaehe, der einen Fehlversuch wegsteckt und dieselbe Last beim
  // zweiten Mal hebt, bekommt damit einen eigenen Kanal, obwohl die Slot-Rolle "Grip Anchor"
  // genau diese Geschichte schon erzaehlt (Dokument-Abschnitt G4). NULLSTELLE BEI ERHOLUNG 50:
  // 0,12+(50/100)*0,14 = 0,12+0,07 = 0,19, exakt der alte Flachwert -- ein Heber mit
  // mittlerer ERHOLUNG hebt bit-identisch zu vor G4, nur die Raender (niedrige/hohe
  // ERHOLUNG) bewegen sich auseinander.
  // KORRIDOR-PFLICHT (Dokument-Abschnitt G4): die Nullwertungsquote (heute 1,6-3,1 %, Ziel
  // <=3 %) haengt direkt an diesem Bonus -- niedrige ERHOLUNG heisst mehr Nullwertungen,
  // deshalb die symmetrische Form um 0,19 statt eines einseitigen Auf- oder Abschlags.
  const HEBEN_WIEDERHOLUNG_BASIS=0.12;      // Sockel, unabhaengig von ERHOLUNG
  const HEBEN_WIEDERHOLUNG_ERHOLUNG_K=0.14; // Spanne ueber den vollen ERHOLUNG-Bereich (0..100)
  // NACH EINEM FEHLVERSUCH SENKEN, NICHT WIEDERHOLEN (Chris' Fund, 06.09., woertlich: "wenn
  // jemand zb wie gram 117kg nicht schafft sollte der naechste versuch dann zb 110 sein und
  // nicht 127kg weil das schafft er eh nicht und kostet ihn nur einen versuch"). Die
  // eigene Versuchs-SEQUENZ eines Hebers eskalierte nachweislich nie nach einem eigenen
  // Fehlversuch (diag-gewichtheben-nach-fehlversuch.mjs, v=0->1: 0 von 984 Faellen steigt,
  // 100% wiederholen exakt dieselbe Last; v=1->2 zeigt nur die unten unveraenderte, separate
  // Gegner-reaktive Ausnahme). Aber "wiederholen" ist trotzdem nicht, was Chris will: ein
  // Heber, der 117 reisst, soll als naechstes eher 110 ansagen als stur wieder 117 zu wagen.
  // 6% Abschlag trifft Chris' eigenes Zahlenbeispiel fast exakt (117*0,94=109,98 -> 110).
  // Der bestehende Floor direkt unten ("Last steigt nie... unter die schon gehobene") bleibt
  // unangetastet: eine bereits ERFOLGREICH gehobene Last kann die Reduktion nie unterschreiten,
  // nur der freie Raum darueber wird kleiner genutzt. Die separate Gegner-reaktive Ausnahme
  // (v===2, "REAKTION AUF DEN DUELLSTAND" unten) bleibt ebenfalls unangetastet — sie greift
  // NACH dieser Reduktion und darf weiterhin nur nach oben ziehen.
  const HEBEN_FEHL_REDUKTION=0.06;
  // ================ SPANNUNG IM DUELLVERLAUF (Chris' Fund 13.09.) ================
  // Woertlich: "man sieht ja am anfang schon der eine hebt hoehere gewichte als der andere von
  // anfang an und das wird dann auch der sein der am ende gewinnt". Recherche mit Messung:
  // docs/design/gewichtheben-spannung-recherche-13-09.md, Sonde
  // scripts/diag-gewichtheben-spannung.mjs.
  //
  // NACHGEMESSEN, NICHT VERMUTET (200 Spiele, 1200 Duelle): die hoehere EROEFFNUNGSANSAGE
  // gewinnt 82,8 % aller Duelle, und in 66,2 % liegt die Eroeffnung des einen Hebers schon
  // ueber dem HOECHSTEN Versuch, den der andere im ganzen Wettkampf ansagt — Chris' Satz als
  // Zahl. ABER: der Hauptgrund ist die PAARUNG (ueber den Slot, nicht ueber die Staerke, s.
  // baueHebenDuelle) bei einem Kader von 104 bis 476 kg Tagesmaximum, nicht die Planung. Nach
  // Kraefteverhaeltnis getrennt gewinnt der Fuehrende nach Versuch 1 in ENGEN Duellen
  // (Tagesmax-Abstand 3-10 %) nur 56,3 %, mit 59,8 % Fuehrungswechseln — die sind schon
  // spannend. In DEUTLICHEN (10-25 %) sind es 91,7 % bei 165 kg Abstand. Ein Eingriff, der so
  // ein Duell eng macht, waere gelogen und wuerde rho kosten. Beide Konstanten unten haben
  // deshalb ihre NULLSTELLE im ausgeglichenen Duell und greifen nur in schiefen.
  //
  // (A) DER ZWEIKAMPF ZAEHLT, NICHT DIE UEBUNG. hebeUebung("stossen") startet mit
  // besteStossen=0 fuer beide und verglich im dritten Versuch NUR besteStossen — der
  // Reiss-Ausgang steht zu dem Zeitpunkt endgueltig auf u.besteReissen und wurde nirgends
  // gelesen. Folge in beide Richtungen falsch: wer im Reissen 10 kg verlor, zog im Stossen auf
  // Gegner+1 und verlor den Zweikampf trotzdem um 9 (Risiko getragen, nichts davon gehabt);
  // und wer im Reissen 10 kg vorn lag, riskierte im Stossen einen Ausgleichsversuch, den er gar
  // nicht brauchte. Reale Referenz: Hou Zhihui, Paris 2024 — Rueckstand nach dem Reissen,
  // Aufholjagd ueber den ZWEIKAMPF im Stossen. IM REISSEN ist die neue Rechnung bit-identisch
  // zur alten (der gebuchte Vorlauf ist dort beidseitig 0), die Aenderung beruehrt
  // ausschliesslich den dritten Stossversuch — nachgemessen, die Reissen-Gelingensquoten sind
  // zeichengleich. Ein-Zeilen-Umkehr: auf false setzen.
  const HEBEN_DUELL_ZWEIKAMPF=true;
  // (B) DUELLBEWUSSTE EROEFFNUNG BEI UNVERAENDERTEM ZIELGEWICHT. Die Eroeffnung kannte den
  // Gegner ueberhaupt nicht, obwohl sie im echten Sport der am staerksten gegnerabhaengige Zug
  // des Tages ist: wer die Wahl hat, sichert erst den Zweikampf und eroeffnet konservativ; wer
  // sie nicht hat, zockt von Anfang an (Greg Everett/Catalyst: "open much higher than normal",
  // wenn Qualifikation oder Medaille auf dem Spiel steht — reale Referenz: Pizzolato, Paris
  // 2024, eroeffnet das Stossen bei 212 kg, 5 kg unter seinem Weltrekord, WEIL das Reissen
  // misslang).
  //
  // WARUM DAS ZIELGEWICHT FIX BLEIBEN MUSS — und das ist kein Balancing-Geschmack, sondern
  // zwingend: `ueber` in der Erfolgskurve unten ist NULL, solange die Ansage unter risikoMax
  // liegt. Einen Heber einfach hoeher eroeffnen zu lassen kostet ihn deshalb keine
  // Erfolgschance, hebt aber seine erreichbare Decke — ein Gratis-Buff, der die Rangtreue
  // verschoebe. Also wird nur der WEG veraendert, nicht die Decke: der Versatz auf den
  // Eroeffnungsanteil wird durch eine Nachskalierung BEIDER Spruenge exakt ausgeglichen
  // (sprungFaktor = Wurzel(anteilOhneVersatz/anteil), damit anteil*(1+s1')*(1+s2') unveraendert
  // bleibt). Weil beide Spruenge denselben Faktor bekommen, bleibt auch die von der Lehrmeinung
  // geforderte ABNEHMENDE Sprungfolge (93-97-100) erhalten und die sechs Slot-Rollen bleiben in
  // derselben Reihenfolge unterscheidbar.
  //
  // Der Spannungsgewinn steckt genau darin, dass der Favorit denselben Zielwert jetzt mit einem
  // GROESSEREN letzten Sprung erreicht (Rechenbeispiel Recherche 4.2: 368-383-394 wird zu
  // 349-373-395, die sichtbare Luecke bei Versuch 1 faellt von 55 auf 22 kg).
  // Ein-Zeilen-Umkehr: HEBEN_DUELL_EROEFFNUNG_MAX auf 0 setzen.
  const HEBEN_DUELL_EROEFFNUNG_K=0.30;   // Anteilsversatz je Anteil Kraeftevorsprung
  const HEBEN_DUELL_EROEFFNUNG_MAX=0.05; // Deckel des Versatzes in beide Richtungen
  // G1 (Fable-Ideen 30.09., Paket 2, Klasse M): "DER HEBER LIEST DIE MANNSCHAFTSTAFEL".
  // Die sechs Duelle waren bis hierher sechs Inseln -- jeder Heber plante, als gaebe es nur
  // sein eigenes Duell. `hebenTeamLage(paar,i)` liest denselben Duellstand, den die Buehne
  // ohnehin Duell fuer Duell enthuellt (Chris sieht ihn nach Duell 4), und gibt ihn an
  // hebeUebung() weiter -- NICHT als neuer Sub-Skill/Kanal, sondern als dritte Lage neben der
  // schon bestehenden Duell-Staerke `lage` (A) oben: "offen" (Duell 1-3, UNVERAENDERT, s.u.),
  // "entschieden" (die Mannschaft kann das Gesamtergebnis nicht mehr drehen -- "fuer die
  // Tafel" heben, das Wagnis-Fenster oeffnet sich WEITER) oder "entscheidend" (3:3 ist noch
  // moeglich/droht -- beide Heber sichern, Eroeffnung sicherer, GENAU der `versatz`-
  // Mechanismus aus (B) oben, nur in Richtung "sichern" statt richtungsabhaengig von der
  // eigenen Duellstaerke). Ausdruecklich KEIN kuehner Versuch fuer den FUEHRENDEN in seinem
  // EIGENEN Duell -- das ist der 13.09.-Befund (Recherche 5.6) und bleibt verworfen; hier geht
  // es um das TEAM, nicht um das eigene Duell, und wirkt nur in den beiden Lagen oben, nie in
  // "offen".
  //
  // "UNEINHOLBAR" IST STRENG, NICHT OPTIMISTISCH: eine Seite gilt erst dann als entschieden
  // fuehrend/hinten, wenn selbst ein 3:3-Patt (uebrige Duelle komplett an die andere Seite)
  // nicht mehr erreichbar ist -- siegeMine > siegeGegner + rest. Ein 3:0-Stand vor Duell 4
  // zaehlt deshalb bewusst NOCH als "entscheidend" (3:3 bliebe rechnerisch moeglich, der
  // Gesamt-kg-Tiebreak, s. `arenaTeamPointsForFixtureMitTiebreak()`, koennte dann noch kippen)
  // -- das ist die vorsichtigere, nicht die bequemere Lesart.
  //
  // NEBENFUND AUS DEM IDEENPAPIER GEPRUEFT: der Team-Tiebreak bei 3:3 ueber die Gesamt-
  // Kilogramm existiert bereits (Z. ~19390/42330, `arenaTeamPointsForFixtureMitTiebreak()`,
  // `gesamtKg`) -- ein Entscheidungsduell ohne Entscheidung waere sonst der falsche Witz,
  // ist hier aber keiner: der Fall ist produktiv abgedeckt, nichts zu ergaenzen.
  const HEBEN_TEAM_SICHERN_VERSATZ=0.04;    // zusaetzlicher Eroeffnungs-Versatz Richtung sicher, nur in "entscheidend"
  const HEBEN_TEAM_OFFEN_WAGNIS_FAKTOR=2.0; // Vervielfacher des Wagnis-Fensters (HEBEN_WAGNIS_MAX_KG), nur in "entschieden"
  function hebenTeamLage(paar,i){
    const n=paar.length;
    if(i<3||n<4)return "offen"; // Duell 1-3 (ZeroIdx 0-2): wie heute, unveraendert
    let siegeMine=0, siegeGegner=0;
    for(let k=0;k<i;k++){
      const [ak,bk]=paar[k];
      if(ak.duellGewonnen)siegeMine++; else if(bk.duellGewonnen)siegeGegner++;
    }
    const rest=n-i; // uebrige Duelle, dieses eingeschlossen
    if(siegeMine>siegeGegner+rest||siegeGegner>siegeMine+rest)return "entschieden";
    return "entscheidend";
  }
  // ANSAGE UND DIE PHYSISCHE OBERGRENZE — die von der letzten Runde offen gelassene
  // Architekturfrage (docs/design/gewichtheben-gameplay-fertig.md, "gehoert
  // Selbstvertrauen auch in die physische Obergrenze?"). Beide Interpretationen gemessen
  // (docs/design/gewichtheben-zufriedenstellend.md, kaderfest, jeSeite 6/4/2): bei 0 haengt
  // `tagesmax` (Zweikampf-Ceiling, Sinclair-Anzeige) ausschliesslich an LAST, Konfidenz
  // wirkt nur auf die Erfolgschance (WAGNIS_ANSAGE_FLEX oben); rho blieb dort bei 0,720.
  // Bei 0,0045 (derselbe Koeffizient wie WAGNIS_ANSAGE_FLEX — Konfidenz haengt genauso
  // stark an der Obergrenze wie am Risiko-Massstab) steigt rho auf 0,887 (jeSeite 6, ebenso
  // deutlich bei 4 und 2), Pp faellt von 23,1 auf 17,3 (Charisma liest fast exakt am
  // Matrixgewicht 23: 23,4 %), und der Korridor haelt bei beiden Werten. Das ist die erste
  // Aenderung ueberhaupt, die diese Disziplin ueber die 0,80-Schranke traegt — deshalb
  // gewaehlt, obwohl die konservativere Lesart (Obergrenze rein physisch) die a-priori
  // vorsichtigere gewesen waere. Ein-Zeilen-Umkehr, falls Chris die physische Obergrenze
  // lieber unangetastet von Charisma haette: Wert auf 0 setzen.
  const HEBEN_TAGESMAX_ANSAGE_K=0.0045;
  // GROESSE IST KEIN ATTRIBUT — sie steht in keiner Matrix, und einflussVon hebt sie
  // nicht. Wuerde sie die Kilogramm im ERGEBNIS verschieben, waere sie ein verstecktes
  // neuntes Gewicht, das keine Messung sieht. Sie verschiebt deshalb nur die ANZEIGE:
  // gerechnet wird Sinclair-normiert, angezeigt wird durch den Koeffizienten der
  // Koerpergewichts-Klasse geteilt. Groesse 1..10 auf 55..175,5 kg gelegt (geometrisch,
  // damit die Mitte nicht auf 115 kg faellt), Koeffizienten der Fassung 2017-2020.
  const HEBEN_SINCLAIR=[1.552,1.406,1.305,1.220,1.145,1.093,1.050,1.024,1.008,1.000];
  const sinclairAnzeige=(kg,groesse)=>{
    const g=Math.max(1,Math.min(10,Math.round(groesse||5)));
    return Math.round(kg/HEBEN_SINCLAIR[g-1]);
  };

