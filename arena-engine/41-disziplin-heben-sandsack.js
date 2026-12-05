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

  // =====================================================================================
  // SANDSACK-FINALE — Paket 1 (03.10., docs/design/gewichtheben-sandsack-rennen-opus-
  // konzept-03-10.md, Chris' Freigabe "1 ja / 2 3 Stationen / 3 Fable-Koexistenz / 4
  // Lastenplan nach Traits"). Siebter Mannschaftspunkt NACH den sechs Hantel-Duellen.
  //
  // BAUREGEL (Abschnitt 7.1 des Konzepts, fuer die Bit-Identitaet der Hantel): diese ganze
  // Sektion liest NUR u.LAST/u.TECHNIK/u.NERVEN/u.ANSAGE/u.ERHOLUNG (die laengst VOR
  // baueHebenDuelle() auf TEILNEHMER stehen, s. setz() oben) und schreibt NIE in u.summe,
  // u.zweikampf, u.runden, u.duellGewonnen, u.tagesmax, ansage[] oder buehneQueue. Neue
  // Felder sind ausschliesslich u.lastKg/u.lastSaecke/u.lastRutscher/u.lastPausen/
  // u.lastDoppelt (additiv, wie u.kuehneVersuche es fuer den kuehnen Versuch ist) und das
  // eigene Objekt LASTEN_FINALE. `seiten`/`duelle(s)` in spieleBuehneHeben() bleiben in
  // diesem Paket UNVERAENDERT — das Verdrahten des Finalpunkts in die Arena-Tabelle (Opus
  // 10, Schritt 3 "erst dann seiten in die Arena-Wertung") ist bewusst ZURUECKGESTELLT,
  // bis die Praesentation (Paket 2) existiert; vorher eine Tabellenwirkung ohne sichtbares
  // Rennen zu verdrahten waere eine neue, aus Chris' vier Antworten nicht ableitbare
  // Spielablauf-Aenderung (s. PR-Beschreibung, "Offene Frage").
  //
  // DREI STATIONEN (Chris, 03.10., Antwort 2), Gewichte/Strecken aus Opus 4.1. `label` ist
  // der mechanische Name, `fableLabel` die Fable-Praesentationsbezeichnung (Depot/Steg/
  // Rampe & Silo, docs/design/gewichtheben-sandsack-rennen-fable-praesentation-03-10.md
  // Abschnitt 2.2) — reines Flavour-Text-Feld fuer Paket 2, OHNE jede mechanische Wirkung
  // (Auftrag: "Fable-Namen nur als Label/Flavour-Text, Opus-Formeln als mechanische
  // Wahrheit").
  const SANDSACK_STATIONEN=[
    {id:"hof",       label:"Der Hof",       fableLabel:"Depot",        saecke:[15,20,25,30,35,40], d:24, steig:1,   kante:false, doppelnErlaubt:true},
    {id:"rampe",     label:"Die Rampe",     fableLabel:"Steg",         saecke:[30,40,50,60,70],    d:16, steig:1.3, kante:false, doppelnErlaubt:true},
    {id:"ladekante", label:"Die Ladekante", fableLabel:"Rampe & Silo", saecke:[60,75,90,105],      d:8,  steig:1,   kante:true,  doppelnErlaubt:false}
  ];
  const SANDSACK_SAECKE_GESAMT=SANDSACK_STATIONEN.reduce((s,st)=>s+st.saecke.length,0); // 15
  // sichere Traglast K = 30 + 1,2*LAST (Opus 4.1). Paket-1b-Kalibrierrunde (04.10., Task #60,
  // docs/design/gewichtheben-sandsack-finale-paket1b-kalibrierung-04-10.md): K_LAST auf 1,3
  // angehoben (Hebel A dort) — der bei weitem wichtigste Pp-Hebel, misst aber rho-empfindlich
  // (nicht-monotone Reaktion auf Nachbarwerte, s. Dokument Abschnitt 2).
  const SANDSACK_K_BASIS=30, SANDSACK_K_LAST=1.3;
  // Wagnis-Flex (Opus 4.2): Kf = K*(1+0,012*(ANSAGE-50))
  const SANDSACK_WAGNIS_FLEX=0.012;
  // vLeer = 3,6 + 0,6*TECHNIK/100. Paket-1b: TECHNIK_K von 0,006 auf 0,003 halbiert (Hebel B,
  // s.o.) — behebt die dexterity/speed-Ueberzeichnung aus Paket 1 ohne rho zu schaden.
  const SANDSACK_VLEER_BASIS=3.6, SANDSACK_VLEER_TECHNIK_K=0.003;
  // Biss: nur oberhalb rf>0,7, dann 1+0,25*(NERVEN-50)/50
  const SANDSACK_BISS_SCHWELLE=0.7, SANDSACK_BISS_NERVEN_K=0.005;
  // vLast-Kurve
  const SANDSACK_VLAST_FAKTOR=0.85, SANDSACK_VLAST_EXPONENT=1.6, SANDSACK_VLAST_MIN=0.18;
  const SANDSACK_VLAST_ERMUEDUNG_K=0.35;     // (1-0,35*E/100) im Lasttempo
  const SANDSACK_RUECKWEG_ERMUEDUNG_K=0.25;  // (1-0,25*E/100) im Leertempo des Rueckwegs
  // Doppeln (Opus 4.3): (kg1+kg2)/Kf <= 0,40+0,005*(ANSAGE-50)
  const SANDSACK_DOPPELN_SCHWELLE=0.40, SANDSACK_DOPPELN_ANSAGE_K=0.005;
  // Erschoepfung (Opus 4.5). Paket-1b: ERMUEDUNG_K von 60 auf 130 angehoben (Hebel D, wichtigster
  // Einzelfund der Kalibrierrunde — verstaerkt LASTs Vorteil KUMULATIV ueber die 15 Saecke statt
  // nur je Sack). Ein scharfes lokales Optimum: 150/180 brechen rho stark ein (mehr Teams
  // erreichen das Zeitlimit, die Zeit-Rangordnung zerfaellt), 90/100 sind schwaecher als 130.
  const SANDSACK_ERMUEDUNG_K=130, SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS=1.35, SANDSACK_ERMUEDUNG_ERHOLUNG_K=0.7;
  const SANDSACK_RUECKWEG_E_K=2;             // E -= 2*ERHOLUNG/100*d/20 auf dem Rueckweg
  const SANDSACK_RAST_E_BASIS=2, SANDSACK_RAST_E_ERHOLUNG_K=4; // E -= (2+4*ERHOLUNG/100) je Sekunde Ruhe (Staffel-Partner)
  // Pause (Opus 4.6)
  const SANDSACK_PAUSE_SCHWELLE_BASIS=50, SANDSACK_PAUSE_SCHWELLE_NERVEN_K=0.35, SANDSACK_PAUSE_ZIEL_ABSTAND=25;
  // Paket-1b: PAUSE_RATE_ERHOLUNG_K von 5 auf 9 angehoben (Hebel I) — daempft das durch die
  // hoehere Erschoepfungskurve eingefuehrte Pausen-Rauschen, letzter Schritt von rho 0,782 auf
  // 0,794. Werte darueber (10/13) bringen keinen weiteren Gewinn (Plateau bzw. Verschlechterung).
  const SANDSACK_PAUSE_RATE_BASIS=3, SANDSACK_PAUSE_RATE_ERHOLUNG_K=9;
  // Rutscher (Opus 4.7), Wahrscheinlichkeit auf [0,005; 0,45] gedeckelt
  const SANDSACK_RUTSCHER_BASIS=0.02, SANDSACK_RUTSCHER_RF_K=0.35, SANDSACK_RUTSCHER_RF_SCHWELLE=0.6;
  const SANDSACK_RUTSCHER_E_K=0.15, SANDSACK_RUTSCHER_TECHNIK_K=0.04;
  const SANDSACK_RUTSCHER_MIN=0.005, SANDSACK_RUTSCHER_MAX=0.45;
  const SANDSACK_RUTSCHER_ZEIT_BASIS=0.8, SANDSACK_RUTSCHER_ZEIT_R_K=0.8;
  const SANDSACK_RUTSCHER_NERVEN_BASIS=1.3, SANDSACK_RUTSCHER_NERVEN_K=0.6;
  const SANDSACK_RUTSCHER_E_ZUSCHLAG=4;
  // Wechsel (Opus 4.8) und Zeitlimit/Medley-Regel (Opus 4.4)
  const SANDSACK_WECHSEL_SEK=0.3;
  const SANDSACK_ZEITLIMIT=190;
  // Ladekante-Wuchtbonus (Opus 4.2, "auf die Ladekante wuchten"): 0,6 + FAKTOR*max(0,r-0,5).
  // Eigener, benannter Hebel (Paket 1b Kalibrierrunde) statt des Inline-Literals 1,5 — wirkt
  // NUR an Station C (schwerste Saecke, hoechstes rf) und damit gezielter auf LAST als eine
  // globale K_LAST-Aenderung, die alle drei Stationen gleichzeitig verschiebt.
  const SANDSACK_KANTE_WUCHT_BASIS=0.6, SANDSACK_KANTE_WUCHT_R_K=1.5;

  // -------------------------------------------------------------------------------------
  // TEAM-TAKTIK AUS PERSOENLICHKEIT (Chris' Antwort 4, 03.10.): KEIN neues Trait-System —
  // dieselben vier Kanaele, die PR #1133 im bestehenden PERSZIEL/PERSDEF-Bund fuer die
  // Arena schon nutzt (Zielneigung, Haltung, Zusammenhalt, Bindung). `leitePers(p)` ist
  // eine reine Funktion von Klasse/Rasse/Unterklasse/Traits (s. oben) — hier DIREKT auf
  // die ORIGINAL-Spielerobjekte (mine[i]/gegner[i], mit .c/.r/.sub/.tp/.tn) angewendet,
  // NICHT ueber das globale `persOf` (das haengt am zuletzt gesetzten SQUAD/OPP und ist
  // Arena-Zustand, den dieser Code nicht mitlesen soll — kein Shared-State-Lauf zwischen
  // Gewichtheben und der Arena).
  //
  // ABLEITUNGSREGEL (Designentscheidung dieses Pakets, dokumentiert statt stillschweigend
  // gewaehlt — s. PR-Beschreibung):
  //   - Zusammenhalt (PERSDEF[pk].z, Skala SK(ZUSAMMEN,.)) UND Bindung (PERSDEF[pk].b,
  //     Skala SK(BINDUNG,.)) sind die beiden direktesten Signale aus Chris' eigenem Satz
  //     ("ob sie besser zusammenarbeiten" = Zusammenhalt; "denken sie waeren besser als
  //     ihre Kollegen" = eine geringe BINDUNG/Verlaesslichkeit gegenueber dem Team, nicht
  //     Opportunismus im Kampf-Sinn, sondern derselbe Kanal uebertragen auf die Werkbank).
  //     Zusammen 70 % Gewicht (0,40/0,30), weil sie im Bestandssystem bereits GENAU
  //     "wie nah bleibt er bei der Mannschaft" (z) bzw. "wie verlaesslich/stetig" (b)
  //     bedeuten.
  //   - Zielneigung (PERSZIEL[pk]) traegt 20 %: "speer" (die gegnerische Spitze ALLEIN
  //     aufbrechen) und "bedrohung" (den Staerksten direkt herausfordern) sind
  //     Dominanz-/Alleingang-Signale; "schild" (fuer die eigenen Leute freiraeumen) und
  //     "hinten" (die unauffaellige Rand-Rolle) sind Team-Signale; "naechster"/"schwach"
  //     sind geometrisch/opportunistisch und werten neutral.
  //   - Haltung (PERSDEF[pk].h) traegt die restlichen 10 % als kleiner Zuschlag: "wild"/
  //     "offensiv" (ruecksichtslos, kaempft/traegt allein bis zum Ende) hebt den Ego-Wert
  //     leicht, "defensiv"/"vorsichtig" senkt ihn leicht.
  // Ergebnis: team=0 reiner Alleingang/Ego, team=1 reiner Mannschaftsspieler. Teamwert
  // ueber 0,60 -> Staffel-Neigung, unter 0,40 -> Anker-Neigung, dazwischen -> Stationen
  // (die ausgewogene Mitte). Die Schwellen sind bewusst symmetrisch um 0,5 und lassen eine
  // breite neutrale Zone fuer "Stationen" (Mehrwege-Leitlinie: ein Team ohne klare
  // Mannschafts- oder Ego-Schlagseite bekommt trotzdem einen eigenen, plausiblen Plan statt
  // eines erzwungenen Extrems).
  const SANDSACK_ZIEL_EGO={bedrohung:0.5, speer:1, schild:-1, hinten:-0.5, naechster:0, schwach:0};
  const SANDSACK_HALTUNG_EGO={defensiv:-1, vorsichtig:-0.5, ausgewogen:0, offensiv:0.5, wild:1};
  const SANDSACK_STAFFEL_SCHWELLE=0.60, SANDSACK_ANKER_SCHWELLE=0.40;
  function sandsackPersoenlichkeit(p){
    const pk=leitePers(p).key, def=PERSDEF[pk]||PERSDEF.duellant;
    const z=SK(ZUSAMMEN, def.z), b=SK(BINDUNG, def.b);
    const zielEgo=SANDSACK_ZIEL_EGO[PERSZIEL[pk]]||0;
    const haltungEgo=SANDSACK_HALTUNG_EGO[def.h]||0;
    const team=Math.max(0,Math.min(1, 0.40*z + 0.30*b + 0.20*(0.5-zielEgo/2) + 0.10*(0.5-haltungEgo/2)));
    return {pers:pk, team};
  }
  function sandsackLastenplan(spieler){
    const profile=spieler.map(p=>sandsackPersoenlichkeit(p));
    const mittel=profile.length?profile.reduce((s,x)=>s+x.team,0)/profile.length:0.5;
    const plan=mittel>=SANDSACK_STAFFEL_SCHWELLE?"staffel":(mittel<=SANDSACK_ANKER_SCHWELLE?"anker":"stationen");
    return {plan, mittel, profile};
  }

  // -------------------------------------------------------------------------------------
  // ROLLENVERTEILUNG INNERHALB DES GEWAEHLTEN PLANS. Chris' Antwort 4 entscheidet NUR den
  // PLAN per Persoenlichkeit — WER konkret welche Station traegt, ist davon unberuehrt und
  // bleibt eine kleine, dokumentierte Eignungs-Heuristik (kein Auftrag, hier ebenfalls
  // weg von Leistung zu geben; die Opus-846-Kombinationen-Suche aus Stufe 1 des
  // Konzeptpapiers ist durch die trait-gesteuerte Planwahl bereits ersetzt).
  //
  // ZWEI VERWORFENE FASSUNGEN VOR DIESER (Selbstverifikation dieses Pakets, s. PR-
  // Beschreibung): eine reine Sub-Skill-Gewichtung und ein 65/35-Mix aus `u.eig` und
  // Sub-Skills liessen beide wiederholt einen Spieler mit sehr niedrigem LAST (z.B. 22) an
  // der Ladekante (60-105 kg) landen, weil sein NERVEN/ERHOLUNG den Linearwert trotzdem
  // hob — `K=30+1,2*LAST` macht so jemanden an schweren Saecken katastrophal langsam
  // (r=kg/K bis ueber 1,8), was `scripts/miss-sandsack-finale.mjs` als vollstaendige
  // Favoriten-Umkehr in zwei von fuenf Paarungen zeigte (Team lief sogar ins Zeitlimit).
  // Ein LINEARER Blend aus Sub-Skills kann diese K-Kapazitaetsschwelle nicht abbilden, egal
  // wie die Gewichte stehen.
  //
  // FIX: keine Gewichte mehr raten — direkt die ECHTE Gang-Formel (sandsackGang, Opus 4.2)
  // fragen, wie lange DIESER Spieler fuer DIESE Station solo braeuchte (E=0, kein Rutscher-
  // Wurf — eine Schaetzung fuer die Zuteilung, nicht die eigentliche, variable Simulation
  // weiter unten). Das bildet die K-Schwelle automatisch korrekt ab UND erzeugt die von
  // Opus 6.3 gewollte Spezialisierung (Agile vorn, Kraft hinten) als Konsequenz der echten
  // Formel, nicht als zusaetzliche Handarbeit. Der Anker (Opus 5.1, woertlich "Der Beste
  // traegt jeden Sack") ist damit wer die geschaetzte GESAMTZEIT ueber alle drei Stationen
  // minimiert.
  const sandsackSchaetzStationszeit=(u,station)=>{
    let t=0; for(const kg of station.saecke)t+=sandsackGang(u,kg,station,0,1).dauer;
    return t;
  };
  const sandsackSchaetzGesamtzeit=(u)=>SANDSACK_STATIONEN.reduce((s,st)=>s+sandsackSchaetzStationszeit(u,st),0);
  const sandsackSuitAnker=(u)=>-sandsackSchaetzGesamtzeit(u);
  const sandsackSuitStation=(u,s)=>-sandsackSchaetzStationszeit(u,SANDSACK_STATIONEN[s]);
  function sandsackZuteilung(plan,u6){
    const n=SANDSACK_STATIONEN.length;
    if(!u6.length)return SANDSACK_STATIONEN.map(()=>({leute:[]}));
    if(plan==="anker"||u6.length<2){
      const carrier=[...u6].sort((a,b)=>sandsackSuitAnker(b)-sandsackSuitAnker(a))[0];
      return SANDSACK_STATIONEN.map(()=>({leute:[carrier]}));
    }
    const fallback=[...u6].sort((a,b)=>sandsackSuitAnker(b)-sandsackSuitAnker(a))[0];
    if(plan==="staffel"){
      const pool=[...u6]; const paare=new Array(n).fill(null);
      for(let s=0;s<n&&pool.length>=2;s++){
        let best=null;
        for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
          const score=sandsackSuitStation(pool[i],s)+sandsackSuitStation(pool[j],s);
          if(!best||score>best.score)best={i,j,score};
        }
        paare[s]=[pool[best.i],pool[best.j]];
        pool.splice(Math.max(best.i,best.j),1); pool.splice(Math.min(best.i,best.j),1);
      }
      return paare.map(p=>({leute:p||[fallback]}));
    }
    // "stationen": drei Spezialisten, je einer pro Station, groedig bestes Paar
    // (Spieler,Station) zuerst vergeben — kein Auftrag fuer eine erschoepfende
    // Zuteilungssuche, eine deterministische Heuristik reicht fuer Paket 1.
    const pool=[...u6]; const zuteilung=new Array(n).fill(null);
    for(let runde=0;runde<Math.min(n,u6.length);runde++){
      let best=null;
      for(const u of pool)for(let s=0;s<n;s++){
        if(zuteilung[s])continue;
        const score=sandsackSuitStation(u,s);
        if(!best||score>best.score)best={u,s,score};
      }
      if(!best)break;
      zuteilung[best.s]=best.u; pool.splice(pool.indexOf(best.u),1);
    }
    return zuteilung.map(u=>({leute:[u||fallback]}));
  }

  // -------------------------------------------------------------------------------------
  // FALLE 17, WOERTLICH ERNST GENOMMEN (Opus 4.7, Handbuch-Falle 17): Doppeln veraendert
  // die Zahl der Gaenge, deshalb duerfen die Rutscher-Wuerfe NICHT "on demand" je Gang
  // gezogen werden (sonst verschiebt eine hoehere ANSAGE die Ziehungsfolge). Stattdessen:
  // GENAU 15 feste Ziehungen je Team, VOR dem Rennen, indiziert nach Sack-Position
  // (0..14) in der GESAMTEN 15-Sack-Reihenfolge — ein Gang nutzt den Wurf seines ersten
  // Sack-Index, der zweite Index bei einem Doppel-Gang verfaellt ungenutzt, wird aber
  // trotzdem gezogen (das Array hat immer Laenge 15, unabhaengig davon, wie viele Gaenge
  // das Rennen am Ende tatsaechlich braucht).
  //
  // EIGENER SAATSTROM (Opus 5.7.1/7.1): eine komplett separate, lokal seedende Quelle statt
  // eines Zugriffs auf den globalen `rr()`/`seed` der Hantel — damit ist nicht nur die
  // ZAHL der Ziehungen fix (Falle 17), sondern es gibt ueberhaupt KEINEN gemeinsamen
  // veraenderlichen Zustand mit baueHebenDuelle()/hebeUebung() mehr, der je verschoben
  // werden koennte. `saat` ist der rohe bauBuehne()-Aufrufwert (s. Aufrufstelle oben), die
  // XOR-Konstanten trennen Heim- von Gastziehungen UND das Finale von jedem anderen
  // Verbraucher derselben Spielsaat (z.B. Mutatoren, Formkarten).
  function sandsackWuerfe(saat,seite){
    let s=(normalisiereSaat(saat)^(seite===1?0x9E3779B1:0x2545F491)^0x53414E44)>>>0;
    const z=[];
    for(let i=0;i<SANDSACK_SAECKE_GESAMT;i++){ s=(s*1664525+1013904223)>>>0; z.push(s/4294967296); }
    return z;
  }

  // Eine Last-Gang-Zeit (Opus 4.2) plus Rutscher-Ausgang (Opus 4.7) fuer EINEN Traeger.
  // `E` ist die Erschoepfung VOR diesem Gang (0..100, theoretisch unbegrenzt nach oben —
  // deshalb die defensiven Max(0,1; ...)-Boeden in vLast/Leertempo, die im Opus-Papier
  // nicht explizit stehen, aber jede Division vor einem negativen/Null-Nenner schuetzen,
  // ohne die Werte im normalen Bereich (E bis ~150) ueberhaupt zu beruehren).
  // `k` (optional, Weg C Stufe 2): eigene Werte fuer die fuenf Hebel kLast/wagnisFlex/
  // vleerTechnikK/bissNervenK/rutscherTechnikK. Ohne `k` (jeder Paket-1-Aufruf) exakt die
  // SANDSACK_*-Konstanten wie bisher — Paket 1/1b bleibt Zeichen fuer Zeichen unveraendert.
  function sandsackGang(u,kg,station,E,wurf,k){
    const K=SANDSACK_K_BASIS+(k?k.kLast:SANDSACK_K_LAST)*u.LAST;
    const Kf=K*(1+(k?k.wagnisFlex:SANDSACK_WAGNIS_FLEX)*(u.ANSAGE-50));
    const r=kg/K, rf=kg/Kf;
    const vLeer=SANDSACK_VLEER_BASIS+(k?k.vleerTechnikK:SANDSACK_VLEER_TECHNIK_K)*u.TECHNIK;
    const biss=rf>SANDSACK_BISS_SCHWELLE?1+(k?k.bissNervenK:SANDSACK_BISS_NERVEN_K)*(u.NERVEN-50):1;
    const vLast=vLeer*Math.max(SANDSACK_VLAST_MIN,1-SANDSACK_VLAST_FAKTOR*Math.pow(rf,SANDSACK_VLAST_EXPONENT))
                *Math.max(0.1,1-SANDSACK_VLAST_ERMUEDUNG_K*E/100)*biss;
    let dauer=(0.5+0.6*r) + (station.d*station.steig)/vLast
      + (station.kante?SANDSACK_KANTE_WUCHT_BASIS+SANDSACK_KANTE_WUCHT_R_K*Math.max(0,r-0.5):0)
      + station.d/(vLeer*Math.max(0.1,1-SANDSACK_RUECKWEG_ERMUEDUNG_K*E/100));
    const p=Math.min(SANDSACK_RUTSCHER_MAX,Math.max(SANDSACK_RUTSCHER_MIN,
      SANDSACK_RUTSCHER_BASIS+SANDSACK_RUTSCHER_RF_K*Math.max(0,rf-SANDSACK_RUTSCHER_RF_SCHWELLE)
      +SANDSACK_RUTSCHER_E_K*Math.pow(E/100,2)-(k?k.rutscherTechnikK:SANDSACK_RUTSCHER_TECHNIK_K)*(u.TECHNIK-50)/50));
    let rutscher=false;
    if(wurf<p){
      rutscher=true;
      dauer+=(SANDSACK_RUTSCHER_ZEIT_BASIS+SANDSACK_RUTSCHER_ZEIT_R_K*r)*(SANDSACK_RUTSCHER_NERVEN_BASIS-SANDSACK_RUTSCHER_NERVEN_K*u.NERVEN/100);
    }
    return {dauer,rutscher,r};
  }

  // Ein Rennen fuer EINE Seite: drei Stationen nacheinander (Opus 4.1), je nach Plan ein
  // Alleingang (anker/stationen-Spezialist) oder ein alternierendes Paar (staffel).
  function sandsackSeiteLauf(bahnen,wuerfe){
    const E=new Map(); const getE=(u)=>E.get(u)||0; const setE=(u,v)=>E.set(u,Math.max(0,v));
    let t=0, abgeliefertKg=0, saeckeGesamt=0, rutscherN=0, pausenN=0, doppeltN=0;
    let letzterTraeger=null, sackIdx=0, zeitlimitErreicht=false;
    const protokoll=[], pausen=[];
    for(let s=0;s<SANDSACK_STATIONEN.length && !zeitlimitErreicht;s++){
      const station=SANDSACK_STATIONEN[s], leute=bahnen[s].leute;
      if(!leute.length)continue;
      let partnerIdx=0, i=0;
      while(i<station.saecke.length){
        if(t>=SANDSACK_ZEITLIMIT){ zeitlimitErreicht=true; break; }
        const carrier=leute[partnerIdx%leute.length];
        // gangStart/pauseDauer: nur fuer das Protokoll (Weg-C-6v6-Messvariante, s.
        // baueSandsack6v6), dieselbe Rechnung wie vorher.
        const gangStart=t; let pauseDauer=0;
        // Pause: deterministisch, VOR dem Gang (Opus 4.6).
        let eStand=getE(carrier);
        const schwelle=SANDSACK_PAUSE_SCHWELLE_BASIS+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(carrier.NERVEN-50);
        if(eStand>=schwelle){
          const ziel=schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND;
          const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*carrier.ERHOLUNG/100;
          pauseDauer=(eStand-ziel)/rate; t+=pauseDauer; pausenN++; pausen.push({u:carrier});
          setE(carrier,ziel); eStand=ziel;
        }
        // Doppeln: deterministisch, nur Station A/B (Opus 4.3).
        let kg=station.saecke[i], saeckeDiesmal=1, doppelt=false;
        if(station.doppelnErlaubt && i+1<station.saecke.length){
          const K=SANDSACK_K_BASIS+SANDSACK_K_LAST*carrier.LAST;
          const Kf=K*(1+SANDSACK_WAGNIS_FLEX*(carrier.ANSAGE-50));
          const kombiniert=station.saecke[i]+station.saecke[i+1];
          if(kombiniert/Kf<=SANDSACK_DOPPELN_SCHWELLE+SANDSACK_DOPPELN_ANSAGE_K*(carrier.ANSAGE-50)){
            kg=kombiniert; saeckeDiesmal=2; doppelt=true;
          }
        }
        // Wechsel: 0,3 s, nur wenn sich der Traeger seit dem letzten Gang aendert (Opus 4.8).
        if(letzterTraeger&&letzterTraeger!==carrier)t+=SANDSACK_WECHSEL_SEK;
        letzterTraeger=carrier;
        const wurf=wuerfe[sackIdx]??1;
        const {dauer,rutscher,r}=sandsackGang(carrier,kg,station,eStand,wurf);
        t+=dauer;
        if(rutscher)rutscherN++;
        if(doppelt)doppeltN++;
        // Erschoepfung NACH dem Gang (Opus 4.5): r*r, nicht r — die relative Last entscheidet.
        let e2=eStand+SANDSACK_ERMUEDUNG_K*r*r*(station.d*station.steig/20)
          *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*carrier.ERHOLUNG/100);
        if(rutscher)e2+=SANDSACK_RUTSCHER_E_ZUSCHLAG;
        e2-=SANDSACK_RUECKWEG_E_K*(carrier.ERHOLUNG/100)*(station.d/20);
        setE(carrier,e2);
        // Staffel: der ruhende Partner erholt sich waehrend dieser Gangzeit (Opus 4.5, dritte Zeile).
        if(leute.length===2){
          const partner=leute[(partnerIdx+1)%2];
          setE(partner,getE(partner)-(SANDSACK_RAST_E_BASIS+SANDSACK_RAST_E_ERHOLUNG_K*partner.ERHOLUNG/100)*dauer);
        }
        // Felder ab stationIdx: additiv (Weg-C-6v6-Messvariante, Tragenote je Gang), von
        // Paket 1/2 nicht gelesen.
        protokoll.push({u:carrier,kg,saecke:saeckeDiesmal,rutscher,doppelt,
          stationIdx:s, kgListe:doppelt?[station.saecke[i],station.saecke[i+1]]:[station.saecke[i]],
          gangDauer:dauer, pauseDauer, start:gangStart, ende:t});
        abgeliefertKg+=kg; saeckeGesamt+=saeckeDiesmal;
        i+=saeckeDiesmal; sackIdx+=saeckeDiesmal;
        if(leute.length===2)partnerIdx++;
      }
    }
    return {zeit:t, fertig:!zeitlimitErreicht, abgeliefertKg, saecke:saeckeGesamt,
      rutscherN, pausenN, doppeltN, protokoll, pausen};
  }

  // EINSTIEGSPUNKT: nach baueHebenDuelle() aufgerufen (s. Aufrufstelle oben). `saat` ist der
  // rohe bauBuehne()-Aufrufwert, NICHT die mutierte globale `seed`.
  function baueSandsackFinale(art,mine,gegner,saat){
    const rosterSeiten=[mine,gegner];
    const ergebnis=[];
    for(let side=0;side<2;side++){
      const spieler=rosterSeiten[side]||[];
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const personenMitU=spieler.filter(p=>u6.some(u=>u.n===p.n));
      const {plan,mittel}=sandsackLastenplan(personenMitU.length?personenMitU:spieler);
      const bahnen=sandsackZuteilung(plan,u6);
      const wuerfe=sandsackWuerfe(saat,side);
      // RANDFALL: eine Seite ohne jeden Teilnehmer (SQUAD/OPP leer — ausserhalb jedes echten
      // Spielstands) darf nicht als "fertig in 0 Sekunden" gegen eine echte Mannschaft
      // gewinnen; sandsackSeiteLauf() selbst kann das nicht unterscheiden (leere Stationen
      // sehen wie ein Rennen ohne Gaenge aus, s. dort). Betrifft keinen echten Spielstand
      // (mine/gegner kommen immer aus einer befuellten SQUAD/OPP-Aufstellung).
      const lauf=u6.length?sandsackSeiteLauf(bahnen,wuerfe)
        :{zeit:Infinity,fertig:false,abgeliefertKg:0,saecke:0,rutscherN:0,pausenN:0,doppeltN:0,protokoll:[],pausen:[]};
      ergebnis.push({plan,teamScore:+mittel.toFixed(3),...lauf});
      for(const u of u6){ u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0; }
      for(const e of lauf.protokoll){
        e.u.lastKg+=e.kg; e.u.lastSaecke+=e.saecke;
        if(e.rutscher)e.u.lastRutscher++; if(e.doppelt)e.u.lastDoppelt++;
      }
      for(const pa of lauf.pausen)pa.u.lastPausen++;
    }
    const [A,B]=ergebnis;
    // Medley-Regel (Opus 4.4): beide fertig -> kuerzere Zeit; einer fertig -> der ist Sieger;
    // keiner fertig -> mehr abgeliefertes Gewicht, dann mehr Saecke, dann kuerzere Zeit.
    let sieger=null;
    if(A.fertig&&B.fertig)sieger=A.zeit===B.zeit?null:(A.zeit<B.zeit?0:1);
    else if(A.fertig!==B.fertig)sieger=A.fertig?0:1;
    else if(A.abgeliefertKg!==B.abgeliefertKg)sieger=A.abgeliefertKg>B.abgeliefertKg?0:1;
    else if(A.saecke!==B.saecke)sieger=A.saecke>B.saecke?0:1;
    else sieger=A.zeit<=B.zeit?0:1;
    LASTEN_FINALE={
      plan:[A.plan,B.plan], teamScore:[A.teamScore,B.teamScore],
      zeit:[+A.zeit.toFixed(2),+B.zeit.toFixed(2)], fertig:[A.fertig,B.fertig],
      abgeliefertKg:[A.abgeliefertKg,B.abgeliefertKg], saecke:[A.saecke,B.saecke],
      rutscher:[A.rutscherN,B.rutscherN], pausen:[A.pausenN,B.pausenN],
      doppelt:[A.doppeltN,B.doppeltN], sieger
    };
  }

  // =====================================================================================
  // SANDSACK WEG C — STUFE 2: DIE FORMAT-MECHANIK (05.10., docs/design/gewichtheben-sandsack-
  // finale-wegc-format-05-10.md). Chris' Freigabe "Weg C — Rennen ist das neue Gewichtheben"
  // (Fable-Praesentation 03.10., Abschnitt 8): DREI Sandsack-Laeufe ERSETZEN die sechs Hantel-
  // Duelle vollstaendig. Festlegungen: halbe Bahnbreite, drei Stationen mit Steg, vorzeitiger
  // Schluss bei uneinholbarem Vorsprung. NUR aktiv bei BUEHNE_FLAGS.gewichthebenSandsack>=1
  // (Aufrufstelle in bauBuehne()); bei 0 erreicht kein einziger Aufruf diesen Block.
  //
  // STRUKTURENTSCHEIDUNG (Doku Abschnitt 2): ZWEI GEGEN ZWEI JE LAUF, PAARE UEBER DEN SLOT.
  // Lauf k traegt die Slot-Plaetze 2k und 2k+1 beider Seiten (Power Opener + Safe Lift,
  // Pressure + Technical Lift, Grip Anchor + Final Attempt) — dieselbe Index-Paarung, mit der
  // baueHebenDuelle() heute Slot gegen Slot setzt. Jeder der sechs traegt in genau EINEM Lauf,
  // und in JEDEM Paar-Plan an JEDER der drei Stationen (s. sandsackWegCPaarPlan).
  // Verworfen: "jeder Lauf ist ein Mannschaftslauf mit allen sechs" (Paket-1-Plaene) — beim
  // Anker-Plan traegt einer alles, bei Stationen drei von sechs; wer keinen Sack traegt, hat
  // keinen Spielerwert, und die Einzelspiel-Rangtreue misst Nullen (Doku Abschnitt 2.2).
  //
  // WIEDERVERWENDET, NICHT NEU ERFUNDEN: sandsackGang() (Gangzeit + Rutscher, Paket 1/1b
  // kalibriert), sandsackPersoenlichkeit() (PERSZIEL/PERSDEF-Teamwert), sandsackWuerfe()
  // (Falle 17: feste Ziehung je Sack-Index aus eigenem Saatstrom) und die SANDSACK_*-Konstanten
  // fuer Erschoepfung, Pause, Doppeln, Rutscher, Wechsel und Rast auf ihren Paket-1b-Werten —
  // einzige Abweichung: Erschoepfung je Gang x1,5 (halbe Strecke, s. SANDSACK_WEGC_KONF). Neu ist
  // nur, was das Format verlangt: ein Lauf-Kern mit Ereignisprotokoll und Zwischenstaenden (fuer
  // den vorzeitigen Schluss), die Paar-Taktik und der Spielerwert. sandsackSeiteLauf() selbst
  // bleibt unangetastet (Paket 1 laeuft bei Flag 0 bit-identisch weiter).
  // =====================================================================================

  // HALBE BAHNBREITE (Chris, Fable-Frage 1): alle Stationsstrecken mal 0,5 — bei gleichem Takt
  // halbiert das die Geh- und Tragezeit, die festen Anteile (Aufnehmen, Wuchten) bleiben.
  const SANDSACK_WEGC_STRECKE=0.5;
  // DREI STATIONEN MIT STEG, DREI SAECKE JE STATION (neun je Lauf). Gewichte aus der Paket-1-
  // Leiter (Opus 4.1) ausgeduennt, je Station leicht/mittel/schwer, damit jede Station ihre
  // Lastklasse behaelt. Strecke/Steigung/Kante wie Paket 1. DREI je Station (nicht zwei), damit
  // in JEDEM Paar-Plan beide Traeger an JEDER Station tragen (s. sandsackWegCPaarPlan) — erste
  // Fassung mit zwei je Station und Stationsaufteilung: der Spielerwert hing am Stationsmix
  // (Doku Abschnitt 6.1), und sechs Saecke liessen keine Ermuedung entstehen (0,01 Pausen/Lauf).
  const SANDSACK_WEGC_STATIONEN=[
    {id:"hof",       label:"Der Hof",       fableLabel:"Depot",        saecke:[20,30,40],  d:24*SANDSACK_WEGC_STRECKE, steig:1,   kante:false, doppelnErlaubt:true},
    {id:"rampe",     label:"Die Rampe",     fableLabel:"Steg",         saecke:[40,55,70],  d:16*SANDSACK_WEGC_STRECKE, steig:1.3, kante:false, doppelnErlaubt:true},
    {id:"ladekante", label:"Die Ladekante", fableLabel:"Rampe & Silo", saecke:[65,85,105], d:8*SANDSACK_WEGC_STRECKE,  steig:1,   kante:true,  doppelnErlaubt:false}
  ];
  const SANDSACK_WEGC_HOF_VARIANTEN=[[20,30,40],[25,40],[30]];
  let SANDSACK_WEGC_SAECKE=0, SANDSACK_WEGC_SACK_STATION=[];
  // Sack-Index -> Station, fuer die feste Zuteilung je Sack; neu gebildet, wenn der Kalibrierhebel
  // hofSaecke die Hof-Saecke tauscht.
  const sandsackWegCAbleiten=()=>{
    SANDSACK_WEGC_SAECKE=SANDSACK_WEGC_STATIONEN.reduce((s,st)=>s+st.saecke.length,0);
    SANDSACK_WEGC_SACK_STATION=SANDSACK_WEGC_STATIONEN.flatMap((st,s)=>st.saecke.map(()=>s));
  };
  sandsackWegCAbleiten();
  const SANDSACK_WEGC_JE_LAUF=2;      // Traeger je Seite und Lauf
  // ZEITLIMIT JE LAUF (Medley-Regel wie Paket 1, 4.4): deckelt die Sendezeit eines Laufs. Bei
  // 1:1-Wiedergabe (Paket-2-Pacing) hoechstens 65 Zuschausekunden je Lauf (Kalibrierung Doku 6).
  const SANDSACK_WEGC_ZEITLIMIT=65;
  // SPIELERWERT: Referenzprofile (alle fuenf Sub-Skills gleich) fuer die Tragenote,
  // s. sandsackWegCNote().
  const SANDSACK_WEGC_REF_MITTE=50, SANDSACK_WEGC_REF_SPANNE=10;
  // DIE WEG-C-WERTE DER HEBEL (Startwerte = gemessener Stand, Doku Abschnitt 6). Die fuenf
  // Gang-Hebel und die zwei Doppeln-Hebel stehen auf den Paket-1b-Werten (unveraendert
  // uebernommen); sie stehen hier nur als eigene Kopie, damit eine kuenftige Weg-C-Kalibrierung
  // Paket 1 nicht mitzieht. Veraenderlich NUR ueber window.__arena.sandsackWegCKalib()
  // (Messlaeufe, scripts/miss-sandsack-wegc.mjs --kalib=...), nie im Spiel:
  //   schlussAbStation  vorzeitiger Schluss erst, wenn JEDER Traeger beider Seiten an dieser
  //                     Station (0 Hof, 1 Steg, 2 Ladekante) mindestens einen Sack abgeliefert
  //                     hat. 1 = Steg: ab 0 (nur Hof) traegt die Messung nicht (Doku 6.2).
  //   vorzeitig         false: kein vorzeitiger Schluss (Lauf endet mit dem Sieger)
  //   ermuedungFaktor   Erschoepfung je Gang mal Faktor. 1,5: die halbe Strecke halbiert die
  //                     Muedigkeit der Paket-1-Formel (d/20), 1,5 holt einen Teil zurueck — mehr
  //                     kostet Rangtreue (2,0: 0,851), weniger laesst die Pausen verschwinden.
  //   planZwang         0 Persoenlichkeit (Spiel); 1/2/3 alle Paare Staffel/Stationen/Anker
  //   hofSaecke         0 [20,30,40] (Spiel); 1 [25,40]; 2 [30] — Sendezeit-Varianten
  //   noteModus         1 Inversion (Spiel); 0 gepoolte Log-Zeit (erste Fassung, Doku 6.1)
  //   pauseSchwelle     E-Schwelle der Pause bei NERVEN 50 (Paket 1: 50)
  const SANDSACK_WEGC_KONF={schlussAbStation:1, vorzeitig:true, ermuedungFaktor:1.5,
    kLast:SANDSACK_K_LAST, wagnisFlex:SANDSACK_WAGNIS_FLEX, vleerTechnikK:SANDSACK_VLEER_TECHNIK_K,
    bissNervenK:SANDSACK_BISS_NERVEN_K, rutscherTechnikK:SANDSACK_RUTSCHER_TECHNIK_K,
    doppelnSchwelle:SANDSACK_DOPPELN_SCHWELLE, doppelnAnsageK:SANDSACK_DOPPELN_ANSAGE_K,
    planZwang:0, hofSaecke:0, zeitlimit:SANDSACK_WEGC_ZEITLIMIT, noteModus:1,
    pauseSchwelle:SANDSACK_PAUSE_SCHWELLE_BASIS};
  const sandsackWegCRefProfil=(v)=>({LAST:v,TECHNIK:v,NERVEN:v,ANSAGE:v,ERHOLUNG:v});
  const SANDSACK_WEGC_REF=[
    sandsackWegCRefProfil(SANDSACK_WEGC_REF_MITTE-SANDSACK_WEGC_REF_SPANNE),
    sandsackWegCRefProfil(SANDSACK_WEGC_REF_MITTE),
    sandsackWegCRefProfil(SANDSACK_WEGC_REF_MITTE+SANDSACK_WEGC_REF_SPANNE)
  ];

  // -------------------------------------------------------------------------------------
  // DER LAUF-KERN FUER EINE SEITE. Dieselben Formeln, in derselben Reihenfolge wie
  // sandsackSeiteLauf() (Pause vor dem Gang, Doppeln, Wechsel, Gang, Erschoepfung danach,
  // Rast fuer den Wartenden), mit drei Unterschieden, die das Format braucht:
  //   1. `zuteilung` ist entweder {wechsel:[A,B]} (Staffel: Gang um Gang im Wechsel, der
  //      Zaehler laeuft ueber alle Stationen weiter — sonst truege der Startlaeufer an jeder
  //      Station den leichteren Sack) oder {traeger:[u je Sack-Index]} (feste Zuteilung je
  //      Sack). Doppeln setzt bei fester Zuteilung voraus, dass beide Saecke DEMSELBEN Traeger
  //      zugeteilt sind (wer seinen Sack abgibt, kann ihn nicht mitnehmen).
  //   2. Der Wartende erholt sich ueber Pause + Wechsel + Gang (Paket 1: nur ueber den Gang) —
  //      er steht in jeder dieser Sekunden still.
  //   3. Jeder Gang wird mit Start/Ende protokolliert, und nach jedem Gang wird der Zustand
  //      gesichert: aus jedem Zwischenstand laesst sich der Rest mit erzwungenem Wurf weiter-
  //      rechnen (wurfVon=()=>1: kein Rutscher, untere Schranke; ()=>0: jeder Sack rutscht,
  //      obere Schranke) — die Grundlage fuer "uneinholbar".
  // `wurfVon(sackIdx)` liefert den Rutscher-Wurf je Sack-Index (Falle 17: fest je Index, nie je
  // Gang gezogen). `limit` null = ohne Zeitlimit (Schranken-Rechnung).
  function sandsackWegCSimuliere(zuteilung,alle,wurfVon,start,limit){
    const st=SANDSACK_WEGC_STATIONEN;
    const z=start?{...start,E:new Map(start.E)}
      :{t:0,s:0,i:0,sackIdx:0,partnerIdx:0,letzter:null,E:new Map()};
    const getE=(u)=>z.E.get(u)||0, setE=(u,v)=>z.E.set(u,Math.max(0,v));
    const gaenge=[], zustaende=[];
    let zeitlimitErreicht=false;
    const wechsel=!!zuteilung.wechsel;
    while(z.s<st.length){
      const station=st[z.s];
      if(z.i>=station.saecke.length){ z.s++; z.i=0; continue; }
      if(limit!=null&&z.t>=limit){ zeitlimitErreicht=true; break; }
      const carrier=wechsel?zuteilung.wechsel[z.partnerIdx%2]:zuteilung.traeger[z.sackIdx];
      const gangStart=z.t;
      let eStand=getE(carrier), pauseDauer=0;
      const schwelle=SANDSACK_WEGC_KONF.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(carrier.NERVEN-50);
      if(eStand>=schwelle){
        const ziel=Math.max(0,schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
        const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*carrier.ERHOLUNG/100;
        pauseDauer=(eStand-ziel)/rate; z.t+=pauseDauer;
        setE(carrier,ziel); eStand=ziel;
      }
      let kgListe=[station.saecke[z.i]], doppelt=false;
      if(station.doppelnErlaubt&&z.i+1<station.saecke.length
         &&(wechsel||zuteilung.traeger[z.sackIdx+1]===carrier)){
        const KO=SANDSACK_WEGC_KONF;
        const K=SANDSACK_K_BASIS+KO.kLast*carrier.LAST;
        const Kf=K*(1+KO.wagnisFlex*(carrier.ANSAGE-50));
        const kombiniert=station.saecke[z.i]+station.saecke[z.i+1];
        if(kombiniert/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(carrier.ANSAGE-50)){
          kgListe=[station.saecke[z.i],station.saecke[z.i+1]]; doppelt=true;
        }
      }
      const kg=kgListe.reduce((a,b)=>a+b,0);
      let wechselDauer=0;
      if(z.letzter&&z.letzter!==carrier){ wechselDauer=SANDSACK_WECHSEL_SEK; z.t+=wechselDauer; }
      z.letzter=carrier;
      const g=sandsackGang(carrier,kg,station,eStand,wurfVon(z.sackIdx),SANDSACK_WEGC_KONF);
      z.t+=g.dauer;
      let e2=eStand+SANDSACK_WEGC_KONF.ermuedungFaktor*SANDSACK_ERMUEDUNG_K*g.r*g.r*(station.d*station.steig/20)
        *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*carrier.ERHOLUNG/100);
      if(g.rutscher)e2+=SANDSACK_RUTSCHER_E_ZUSCHLAG;
      e2-=SANDSACK_RUECKWEG_E_K*(carrier.ERHOLUNG/100)*(station.d/20);
      setE(carrier,e2);
      const ruhe=pauseDauer+wechselDauer+g.dauer;
      for(const o of alle)if(o!==carrier)setE(o,getE(o)-(SANDSACK_RAST_E_BASIS+SANDSACK_RAST_E_ERHOLUNG_K*o.ERHOLUNG/100)*ruhe);
      gaenge.push({u:carrier, stationIdx:z.s, kgListe, kg, saecke:kgListe.length, doppelt, eVor:eStand,
        rutscher:g.rutscher, pauseDauer, gangDauer:g.dauer, start:gangStart, ende:z.t, sackIdx:z.sackIdx});
      z.i+=kgListe.length; z.sackIdx+=kgListe.length;
      if(wechsel)z.partnerIdx++;
      zustaende.push({t:z.t,s:z.s,i:z.i,sackIdx:z.sackIdx,partnerIdx:z.partnerIdx,letzter:z.letzter,E:new Map(z.E)});
    }
    const abgeliefertKg=gaenge.reduce((a,g)=>a+g.kg,0), saecke=gaenge.reduce((a,g)=>a+g.saecke,0);
    return {zeit:z.t, fertig:!zeitlimitErreicht&&saecke>=SANDSACK_WEGC_SAECKE, abgeliefertKg, saecke, gaenge, zustaende};
  }

  // -------------------------------------------------------------------------------------
  // PAAR-TAKTIK (Paket-1-Automatik "Lastenplan nach Traits", auf zwei Traeger uebertragen).
  // Der PLAN kommt weiter aus der Persoenlichkeit (sandsackPersoenlichkeit, Mittel der beiden,
  // dieselben Schwellen 0,60/0,40). Jeder Plan laesst BEIDE an JEDER Station tragen — der Plan
  // entscheidet, WER WIE VIEL traegt, nicht wer welche Station bekommt:
  //   staffel   (Mannschaftsspieler): Gang um Gang im Wechsel ueber den ganzen Lauf; wer
  //             anfaengt, entscheidet die schnellere der zwei Reihenfolgen.
  //   stationen (ausgewogen, "Spezialisten"): an jeder Station traegt, wer DORT schneller ist,
  //             zwei der drei Saecke, der andere einen.
  //   anker     (Ego, Chris: "denken sie waeren besser als ihre Kollegen"): der Egoistischere
  //             (niedrigerer Teamwert) beansprucht an JEDER Station zwei der drei Saecke — ob er
  //             dort der Schnellere ist oder nicht. Das ist der eingebaute Preis des Egos.
  // WELCHEN der drei Saecke einer Station der Einzelne bekommt (leicht/mittel/schwer), rechnet
  // die echte Lauf-Formel (deterministisch, ohne Rutscher): von allen 27 Kombinationen die
  // schnellste — wie Paket 1 nach seinem Rollen-Fix ("keine Gewichte raten, die Formel fragen").
  // Bei Unterzahl (ein Traeger): Alleingang ueber alle neun Saecke.
  function sandsackWegCPaarPlan(personen,u2){
    const st=SANDSACK_WEGC_STATIONEN;
    const prof=personen.map(p=>sandsackPersoenlichkeit(p));
    const mittel=prof.length?prof.reduce((s,x)=>s+x.team,0)/prof.length:0.5;
    if(u2.length<2){
      return {plan:"alleingang", teamScore:+mittel.toFixed(3),
        zuteilung:{traeger:SANDSACK_WEGC_SACK_STATION.map(()=>u2[0])}};
    }
    let plan=mittel>=SANDSACK_STAFFEL_SCHWELLE?"staffel":(mittel<=SANDSACK_ANKER_SCHWELLE?"anker":"stationen");
    if(SANDSACK_WEGC_KONF.planZwang)plan=["","staffel","stationen","anker"][SANDSACK_WEGC_KONF.planZwang];
    const schaetze=(zut)=>sandsackWegCSimuliere(zut,u2,()=>1,null,null).zeit;
    const [A,B]=u2;
    let kandidaten=[];
    if(plan==="staffel"){
      kandidaten=[{wechsel:[A,B]},{wechsel:[B,A]}];
    } else {
      // Je Station: wer traegt zwei Saecke ("haupt"), und welcher der drei geht an den anderen.
      let hauptJeStation;
      if(plan==="anker"){
        const ego=prof[1].team<prof[0].team?B:A;
        hauptJeStation=st.map(()=>ego);
      } else {
        const solo=(u,s)=>sandsackSchaetzStationszeitWegC(u,st[s]);
        hauptJeStation=st.map((_,s)=>solo(A,s)<=solo(B,s)?A:B);
      }
      const laengen=st.map(x=>x.saecke.length);
      const kombis=laengen.reduce((a,b)=>a*b,1);
      for(let kombi=0;kombi<kombis;kombi++){
        // Index des Sacks, den der Nicht-Haupttraeger je Station bekommt (gemischte Basis).
        const abgabe=[]; let rest=kombi;
        for(const l of laengen){ abgabe.push(rest%l); rest=Math.floor(rest/l); }
        const traeger=[];
        st.forEach((station,s)=>{
          const haupt=hauptJeStation[s], neben=haupt===A?B:A;
          station.saecke.forEach((_,i)=>traeger.push(i===abgabe[s]?neben:haupt));
        });
        kandidaten.push({traeger});
      }
    }
    let beste=null;
    for(const zut of kandidaten){ const t=schaetze(zut); if(!beste||t<beste.t)beste={zut,t}; }
    return {plan, teamScore:+mittel.toFixed(3), zuteilung:beste.zut};
  }
  // Solo-Schaetzung einer Station (E=0, kein Rutscher) — wie sandsackSchaetzStationszeit (Paket 1),
  // nur fuer die Weg-C-Stationen.
  const sandsackSchaetzStationszeitWegC=(u,station)=>{
    let t=0; for(const kg of station.saecke)t+=sandsackGang(u,kg,station,0,1,SANDSACK_WEGC_KONF).dauer;
    return t;
  };

  // -------------------------------------------------------------------------------------
  // DER SPIELERWERT (das, was MOTOREN.gewichtheben.wert() bei Flag 1 liest): die TRAGENOTE.
  // Ein Paar teilt sich EINE Laufzeit — die taugt nicht als Spielerwert (zwei Traeger, eine
  // Zahl). Gemessen werden deshalb die EIGENEN Gaenge, jeder gegen einen Referenztraeger, der
  // GENAU DIESELBE Last traegt (alle fuenf Sub-Skills gleich v, frisch, ohne Rutscher):
  //   v_g   = die Stufe v in [0;100], bei der der Referenztraeger fuer diese Last so lange
  //           braeuchte wie der Spieler selbst (Gang + eigene Pause davor; Rutscher zaehlt mit)
  //   w_g   = ln(T_ref40 / T_ref60) — wie scharf diese Last ueberhaupt zwischen Staerkeren und
  //           Schwaecheren trennt (an 20 kg im Hof fast gar nicht, an 105 kg an der Kante stark)
  //   Note  = Summe(w_g * v_g) / Summe(w_g);  Spielerwert = round(Note x10)
  // Die Note liegt damit auf der Sub-Skill-Skala ("traegt wie ein 62er") und ist unabhaengig
  // davon, WELCHE Saecke einer bekommen hat — der Plan (wer den 105er traegt) verschiebt sie
  // nicht, die Gewichtung w_g sorgt nur dafuer, dass aussagekraeftige Lasten mehr zaehlen. Ein
  // Doppel-Gang wird gegen zwei Einzelgaenge der Referenz gemessen (der gesparte Weg ist der Lohn
  // des Mutes, ANSAGE). Wechselzeit (0,3 s) zaehlt nicht: sie ist Teamzeit. Die Begrenzung auf
  // [0;100] verhindert, dass ein einziger Gang an der Tempo-Untergrenze (Spieler weit unter der
  // Traglast) die ganze Note bestimmt — genau das passierte in der gepoolten ersten Fassung
  // (noteModus 0, Doku 6.1/6.3).
  const sandsackWegCRefCache=new Map();
  function sandsackWegCRefZeit(profilIdx,station,kg){
    const key=profilIdx+"|"+station.id+"|"+kg;
    let t=sandsackWegCRefCache.get(key);
    if(t==null){ t=sandsackGang(SANDSACK_WEGC_REF[profilIdx],kg,station,0,1,SANDSACK_WEGC_KONF).dauer; sandsackWegCRefCache.set(key,t); }
    return t;
  }
  // Erste Fassung (noteModus 0): gepoolte Log-Zeit 50+20*ln(T50/T_eigen)/ln(T40/T60) ueber alle
  // eigenen Saecke — nur noch fuer den Nachweis in der Doku erreichbar.
  function sandsackWegCNote(gaenge){
    if(!gaenge.length)return null;
    if(SANDSACK_WEGC_KONF.noteModus===1)return sandsackWegCNoteInvers(gaenge);
    const ref=[0,0,0]; let eigen=0;
    for(const g of gaenge){
      const station=SANDSACK_WEGC_STATIONEN[g.stationIdx];
      for(let p=0;p<3;p++)ref[p]+=g.kgListe.reduce((a,kg)=>a+sandsackWegCRefZeit(p,station,kg),0);
      eigen+=g.gangDauer+g.pauseDauer;
    }
    const spreizung=Math.log(ref[0]/ref[2])/(2*SANDSACK_WEGC_REF_SPANNE);
    return SANDSACK_WEGC_REF_MITTE+Math.log(ref[1]/eigen)/Math.max(1e-6,spreizung);
  }

  // NOTE PER INVERSION (noteModus 1, die Spielfassung, s. Kommentar ueber sandsackWegCRefCache):
  // Bisektion ueber v; die Referenz-Gangzeit faellt streng mit v (alle Sub-Skills wirken in
  // dieselbe Richtung), 24 Schritte genuegen fuer 1e-5 Stufen.
  function sandsackWegCRefLast(v,g){
    const station=SANDSACK_WEGC_STATIONEN[g.stationIdx], prof=sandsackWegCRefProfil(v);
    return g.kgListe.reduce((a,kg)=>a+sandsackGang(prof,kg,station,0,1,SANDSACK_WEGC_KONF).dauer,0);
  }
  function sandsackWegCNoteInvers(gaenge){
    let summe=0, gewicht=0;
    for(const g of gaenge){
      const eigen=g.gangDauer+g.pauseDauer;
      let lo=0, hi=100;
      if(sandsackWegCRefLast(hi,g)>=eigen)lo=hi;
      else if(sandsackWegCRefLast(lo,g)<=eigen)hi=lo;
      else for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sandsackWegCRefLast(m,g)>eigen)lo=m; else hi=m; }
      const v=(lo+hi)/2;
      const w=Math.log(sandsackWegCRefLast(40,g)/sandsackWegCRefLast(60,g));
      summe+=v*w; gewicht+=w;
    }
    return gewicht>0?summe/gewicht:null;
  }

  // -------------------------------------------------------------------------------------
  // "UNEINHOLBAR", STRENG (Chris' Festlegung: vorzeitiger Schluss bei uneinholbarem Vorsprung).
  // Nach jedem abgelieferten Gang (egal welcher Seite) wird geprueft, ob der Lauf entschieden
  // ist — ausschliesslich aus dem SICHTBAREN Zwischenstand (wer traegt, wie viele Saecke noch,
  // wie erschoepft), nie aus kuenftigen Wuerfen:
  //   obere Schranke der Fuehrenden  = Restlauf, in dem JEDER verbleibende Sack rutscht
  //   untere Schranke der Verfolger  = Restlauf ganz ohne Rutscher (Pausen bleiben, sie sind
  //                                    deterministisch)
  // Uneinholbar heisst: selbst wenn der Fuehrenden ab jetzt alles misslingt und den Verfolgern
  // alles gelingt, kommen die Verfolger nicht mehr vorher an — und die Fuehrenden schaffen es
  // auch im schlechtesten Fall noch im Zeitlimit. Zusaetzlich wird gegen den tatsaechlich
  // gerechneten Ausgang geprueft (rein defensiv: Pausen koennen die Monotonie in seltenen
  // Randfaellen brechen; die Sonde zaehlt solche Faelle, gemessen 0).
  // BEDINGUNG "JEDER HAT AM STEG GETRAGEN" (schlussAbStation 1): geprueft wird erst, wenn alle
  // vier Traeger BEIDER Seiten an der Rampe/am Steg (oder spaeter) mindestens einen Sack
  // abgeliefert haben; endet der Lauf regulaer (Sieger fertig), bevor das erfuellt ist, laeuft
  // die Verfolgerseite noch, bis es erfuellt ist. Grund: der Spielerwert braucht wenigstens eine
  // Last, die Staerkere von Schwaecheren trennt — Hof-Saecke tun das kaum. Mit Schluss schon nach
  // dem Hof (schlussAbStation 0) fiel die Rangtreue auf 0,740 und Pp auf 29/24 (Doku 6.2).
  function sandsackWegCSchranke(lauf,alle,zuteilung,idx,wurf){
    if(idx>=lauf.gaenge.length&&lauf.fertig)return lauf.zeit;
    const start=idx>0?lauf.zustaende[idx-1]:null;
    return sandsackWegCSimuliere(zuteilung,alle,()=>wurf,start,null).zeit;
  }
  function sandsackWegCMedley(A,B){
    if(A.fertig&&B.fertig)return A.zeit===B.zeit?null:(A.zeit<B.zeit?0:1);
    if(A.fertig!==B.fertig)return A.fertig?0:1;
    if(A.abgeliefertKg!==B.abgeliefertKg)return A.abgeliefertKg>B.abgeliefertKg?0:1;
    if(A.saecke!==B.saecke)return A.saecke>B.saecke?0:1;
    return A.zeit===B.zeit?null:(A.zeit<B.zeit?0:1);
  }

  // EIN LAUF: zwei Paare, beide Bahnen gleichzeitig. `nr` 0..2, `saat` der rohe bauBuehne()-Wert.
  function sandsackWegCLauf(nr,paare,saat){
    // EIGENER SAATSTROM JE LAUF (Falle 17 wie Paket 1): sandsackWuerfe() zieht je Seite eine
    // feste Folge nach Sack-Index; der Lauf-Index wird vorher in die Saat gemischt, damit die
    // drei Laeufe unabhaengige Folgen bekommen. Kein Zugriff auf rr().
    const saatLauf=(normalisiereSaat(saat)^Math.imul(nr+1,0x5BD1E995))>>>0;
    const seiten=[0,1].map(side=>{
      const P=paare[side];
      const taktik=sandsackWegCPaarPlan(P.personen,P.u2);
      const wuerfe=sandsackWuerfe(saatLauf,side);
      const lauf=sandsackWegCSimuliere(taktik.zuteilung,P.u2,(i)=>wuerfe[i]??1,null,SANDSACK_WEGC_KONF.zeitlimit);
      return {...taktik, u2:P.u2, lauf};
    });
    const [A,B]=seiten.map(s=>s.lauf);
    let sieger=sandsackWegCMedley(A,B);
    // Exakter Gleichstand (gleiche Zeit auf die Nanosekunde): seeded Los aus dem Hash, kein rr().
    if(sieger==null)sieger=cypherHash(saatLauf,977)%2;
    const traegerAlle=[...seiten[0].u2,...seiten[1].u2];
    const ab=SANDSACK_WEGC_KONF.schlussAbStation;
    const hatGetragen=(t)=>traegerAlle.every(u=>seiten.some(s=>s.lauf.gaenge.some(g=>g.u===u&&g.ende<=t&&g.stationIdx>=ab)));
    // REGULAERES ENDE: der Sieger liefert seinen letzten Sack ab; ohne Fertige das Zeitlimit
    // (letzter begonnener Gang). Danach ggf. bis "jeder hat einmal getragen" verlaengert.
    let ende=seiten[sieger].lauf.fertig?seiten[sieger].lauf.zeit:Math.max(A.zeit,B.zeit);
    const ereignisse=[...new Set([...A.gaenge,...B.gaenge].map(g=>g.ende))].sort((x,y)=>x-y);
    if(!hatGetragen(ende)){
      const t=ereignisse.find(e=>e>=ende&&hatGetragen(e));
      if(t!=null)ende=t;
    }
    let vorzeitig=false, schrankenWiderspruch=0;
    for(const t of (SANDSACK_WEGC_KONF.vorzeitig?ereignisse:[])){
      if(t>=ende)break;
      if(!hatGetragen(t))continue;
      const idx=seiten.map(s=>s.lauf.gaenge.filter(g=>g.ende<=t).length);
      const ob=seiten.map((s,i)=>sandsackWegCSchranke(s.lauf,s.u2,s.zuteilung,idx[i],0));
      const un=seiten.map((s,i)=>sandsackWegCSchranke(s.lauf,s.u2,s.zuteilung,idx[i],1));
      let entschieden=null;
      for(const x of [0,1])if(ob[x]<un[1-x]&&ob[x]<=SANDSACK_WEGC_KONF.zeitlimit)entschieden=x;
      if(entschieden==null)continue;
      if(entschieden!==sieger){ schrankenWiderspruch++; continue; }
      ende=t; vorzeitig=true; break;
    }
    // AUSWERTUNG BIS `ende`: nur Gaenge, die bis dahin abgeliefert sind, zaehlen — fuer den
    // Spielerwert, das Silo und die Anzeige gleichermassen (Anzeige und Messung laufen nie
    // auseinander).
    const zaehlt=seiten.map(s=>s.lauf.gaenge.filter(g=>g.ende<=ende));
    const spieler=[];
    seiten.forEach((s,side)=>{
      for(const u of s.u2){
        const eigene=zaehlt[side].filter(g=>g.u===u);
        spieler.push({u, side, note:sandsackWegCNote(eigene),
          kg:eigene.reduce((a,g)=>a+g.kg,0), saecke:eigene.reduce((a,g)=>a+g.saecke,0),
          rutscher:eigene.filter(g=>g.rutscher).length, pausen:eigene.filter(g=>g.pauseDauer>0).length,
          doppelt:eigene.filter(g=>g.doppelt).length});
      }
    });
    return {nr, sieger, ende:+ende.toFixed(2), vorzeitig, schrankenWiderspruch,
      plan:seiten.map(s=>s.plan), teamScore:seiten.map(s=>s.teamScore),
      traeger:seiten.map(s=>s.u2.map(u=>u.n)),
      zuteilung:seiten.map(s=>s.zuteilung.wechsel?{wechsel:s.zuteilung.wechsel.map(u=>u.n)}
        :{traeger:s.zuteilung.traeger.map(u=>u.n)}),
      zeitVoll:[+A.zeit.toFixed(2),+B.zeit.toFixed(2)], fertigVoll:[A.fertig,B.fertig],
      abgeliefertKg:zaehlt.map(g=>g.reduce((a,x)=>a+x.kg,0)),
      saecke:zaehlt.map(g=>g.reduce((a,x)=>a+x.saecke,0)),
      gaenge:zaehlt.map(gs=>gs.map(g=>({n:g.u.n, station:SANDSACK_WEGC_STATIONEN[g.stationIdx].id,
        kg:g.kg, saecke:g.saecke, doppelt:g.doppelt, rutscher:g.rutscher,
        pause:+g.pauseDauer.toFixed(2), start:+g.start.toFixed(2), ende:+g.ende.toFixed(2)}))),
      spieler};
  }

  // EINSTIEGSPUNKT (bauBuehne(), nur bei BUEHNE_FLAGS.gewichthebenSandsack>=1). Ersetzt
  // baueHebenDuelle() + baueSandsackFinale(): KEIN rr()-Aufruf, keine Hantel-Rechnung. Schreibt
  // je Teilnehmer `summe` (= Tragenote x10, das was wert() liest) und die Boxscore-Felder
  // lastKg/lastSaecke/lastRutscher/lastPausen/lastDoppelt (dieselben Namen wie Paket 1, jetzt je
  // Lauf statt je Finale), dazu laufNr/laufGewonnen. `buehneQueue` bleibt leer: die Hantel-
  // Enthuellung gibt es in diesem Format nicht, das Bild der Laeufe ist Stufe 3.
  function baueSandsackWegC(art,mine,gegner,saat){
    const n=Math.min(mine.length,gegner.length);
    const laeufe=[];
    for(let k=0;k*SANDSACK_WEGC_JE_LAUF<n;k++){
      const paare=[mine,gegner].map((liste,side)=>{
        const personen=liste.slice(k*SANDSACK_WEGC_JE_LAUF,Math.min(n,(k+1)*SANDSACK_WEGC_JE_LAUF));
        const u2=personen.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
        return {personen:personen.filter(p=>u2.some(u=>u.n===p.n)), u2};
      });
      if(!paare[0].u2.length||!paare[1].u2.length)continue;
      laeufe.push(sandsackWegCLauf(laeufe.length,paare,saat));
    }
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null;
    }
    for(const L of laeufe)for(const sp of L.spieler){
      const u=sp.u;
      u.tragenote=sp.note==null?null:+sp.note.toFixed(2);
      u.summe=sp.note==null?0:Math.round(sp.note*10);
      u.lastKg=sp.kg; u.lastSaecke=sp.saecke; u.lastRutscher=sp.rutscher;
      u.lastPausen=sp.pausen; u.lastDoppelt=sp.doppelt;
      u.laufNr=L.nr; u.laufGewonnen=L.sieger===sp.side;
    }
    for(const L of laeufe)delete L.spieler; // nur Namen/Zahlen im Ergebnisobjekt, keine u-Referenzen
    const seiten=[0,1].map(s=>laeufe.filter(L=>L.sieger===s).length);
    SANDSACK_WEGC={laeufe, seiten,
      sendezeitSim:+laeufe.reduce((a,L)=>a+L.ende,0).toFixed(2),
      abgeliefertKg:[0,1].map(s=>laeufe.reduce((a,L)=>a+L.abgeliefertKg[s],0))};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C IM SECHSER-BILD — REINE MESSVARIANTE (05.10., docs/design/gewichtheben-sandsack-wegc-
  // 6v6-vergleich-05-10.md). Chris' Frage: wie saehe Weg C aus, wenn statt der Paare (Stufe 2)
  // das Paket-1-Sechserbild laeuft — alle sechs eines Teams in EINEM Rennen, Lastenplan
  // Staffel/Stationen/Anker aus der Persoenlichkeit? Aktiv NUR bei
  // BUEHNE_FLAGS.gewichthebenSandsack 2..5 (Messskripte, --flags=...), nie im Spiel, kein Bild:
  //   2  drei volle 6-gegen-6-Rennen, Mannschaft = gewonnene Rennen (bestes aus drei)
  //   3  EIN 6-gegen-6-Rennen ersetzt die sechs Duelle (Referenzpunkt; Rennen 1 ist Zeichen fuer
  //      Zeichen das Paket-1-Finale, das bei Flag 0 additiv hinter den Duellen laeuft)
  //   4  wie 2, aber Plan fuer jedes Team Staffel erzwungen (alle sechs tragen) — Diagnose: die
  //      fuer die Rangtreue guenstigste Sechser-Fassung, NICHT Chris' Lastenplan
  //   5  wie 3 (EIN Rennen), Plan Staffel erzwungen — dieselbe Diagnose im Sendezeit-Fenster
  // WIEDERVERWENDET, UNVERAENDERT: sandsackLastenplan() (Plan aus Persoenlichkeit),
  // sandsackZuteilung() (wer welche Station), sandsackWuerfe() (Falle 17), sandsackSeiteLauf()
  // (das Rennen: Paket-1b-Konstanten, volle Strecke, 15 Saecke, Zeitlimit 190 s) und
  // sandsackWegCMedley() (Laufsieger). Neu ist nur der Spielerwert: dieselbe Tragenote per
  // Inversion wie Stufe 2 (sandsackWegCNoteInvers), gemessen gegen die Paket-1-Stationen und
  // -Konstanten, ueber die eigenen Gaenge ALLER Rennen. Plan und Zuteilung haengen nicht am
  // Zufall — wer in Rennen 1 nichts traegt, traegt auch in Rennen 2 und 3 nichts und hat
  // keinen Spielerwert (summe 0, wie ein Heber ohne gueltigen Versuch).
  // Erschoepfung beginnt in jedem Rennen bei 0 (eigene Rennen mit Pause dazwischen).
  // =====================================================================================
  const SANDSACK_6V6_VARIANTEN={2:{laeufe:3,plan:null},3:{laeufe:1,plan:null},4:{laeufe:3,plan:"staffel"},5:{laeufe:1,plan:"staffel"}};
  function sandsack6v6RefLast(v,g){
    const station=SANDSACK_STATIONEN[g.stationIdx], prof=sandsackWegCRefProfil(v);
    return g.kgListe.reduce((a,kg)=>a+sandsackGang(prof,kg,station,0,1).dauer,0);
  }
  // Wie sandsackWegCNoteInvers(), nur mit sandsack6v6RefLast (Paket-1-Stationen/-Konstanten).
  function sandsack6v6Note(gaenge){
    let summe=0, gewicht=0;
    for(const g of gaenge){
      const eigen=g.gangDauer+g.pauseDauer;
      let lo=0, hi=100;
      if(sandsack6v6RefLast(hi,g)>=eigen)lo=hi;
      else if(sandsack6v6RefLast(lo,g)<=eigen)hi=lo;
      else for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sandsack6v6RefLast(m,g)>eigen)lo=m; else hi=m; }
      const v=(lo+hi)/2;
      const w=Math.log(sandsack6v6RefLast(40,g)/sandsack6v6RefLast(60,g));
      summe+=v*w; gewicht+=w;
    }
    return gewicht>0?summe/gewicht:null;
  }
  function baueSandsack6v6(art,mine,gegner,saat){
    const V=SANDSACK_6V6_VARIANTEN[ghSandsackFlag()]||SANDSACK_6V6_VARIANTEN[2];
    // Aufbau je Seite genau wie baueSandsackFinale(): Plan aus der Persoenlichkeit, Bahnen aus
    // sandsackZuteilung().
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const personenMitU=spieler.filter(p=>u6.some(u=>u.n===p.n));
      const lp=sandsackLastenplan(personenMitU.length?personenMitU:spieler);
      const plan=V.plan||lp.plan;
      return {u6, plan, teamScore:+lp.mittel.toFixed(3), bahnen:sandsackZuteilung(plan,u6)};
    });
    const leer={zeit:Infinity,fertig:false,abgeliefertKg:0,saecke:0,rutscherN:0,pausenN:0,doppeltN:0,protokoll:[],pausen:[]};
    const laeufe=[], gaengeVon=new Map();
    for(let nr=0;nr<V.laeufe;nr++){
      // Rennen 1 mit der rohen Saat (= Paket-1-Finale), Rennen 2/3 mit eingemischter Nummer.
      const saatLauf=nr===0?saat:((normalisiereSaat(saat)^Math.imul(nr,0x5BD1E995))>>>0);
      const ls=seitenDaten.map((S,side)=>S.u6.length?sandsackSeiteLauf(S.bahnen,sandsackWuerfe(saatLauf,side)):leer);
      let sieger=sandsackWegCMedley(ls[0],ls[1]);
      if(sieger==null)sieger=cypherHash(normalisiereSaat(saatLauf),977)%2;
      for(const L of ls)for(const e of L.protokoll){
        if(!gaengeVon.has(e.u))gaengeVon.set(e.u,[]);
        gaengeVon.get(e.u).push(e);
      }
      const zeit=ls.map(L=>L.zeit);
      laeufe.push({nr, sieger, plan:seitenDaten.map(S=>S.plan), teamScore:seitenDaten.map(S=>S.teamScore),
        // Ende im Bild: Sieger im Ziel (ohne Fertige: letzter begonnener Gang); endeBeide: bis auch
        // die Verlierer fertig sind (so zeigt es die Paket-2-Szene).
        ende:+(ls[sieger].fertig?zeit[sieger]:Math.max(...zeit)).toFixed(2),
        endeBeide:+Math.max(...zeit).toFixed(2),
        zeit:zeit.map(t=>+t.toFixed(2)), fertig:ls.map(L=>L.fertig),
        abgeliefertKg:ls.map(L=>L.abgeliefertKg), saecke:ls.map(L=>L.saecke),
        rutscher:ls.map(L=>L.rutscherN), pausen:ls.map(L=>L.pausenN), doppelt:ls.map(L=>L.doppeltN),
        traeger:ls.map(L=>[...new Set(L.protokoll.map(e=>e.u.n))])});
    }
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null;
    }
    for(const [u,gs] of gaengeVon){
      const note=sandsack6v6Note(gs);
      u.tragenote=note==null?null:+note.toFixed(2);
      u.summe=note==null?0:Math.round(note*10);
      u.lastKg=gs.reduce((a,g)=>a+g.kg,0); u.lastSaecke=gs.reduce((a,g)=>a+g.saecke,0);
      u.lastRutscher=gs.filter(g=>g.rutscher).length; u.lastPausen=gs.filter(g=>g.pauseDauer>0).length;
      u.lastDoppelt=gs.filter(g=>g.doppelt).length;
      // Diagnose (Sonde): an welchen Stationen dieser Spieler getragen hat.
      u.sandsack6v6Stationen=[...new Set(gs.map(g=>SANDSACK_STATIONEN[g.stationIdx].id))].join("+");
    }
    const seiten=[0,1].map(s=>laeufe.filter(L=>L.sieger===s).length);
    SANDSACK_WEGC={format:"6v6", variante:ghSandsackFlag(), laeufe, seiten,
      sendezeitSim:+laeufe.reduce((a,L)=>a+L.ende,0).toFixed(2),
      sendezeitBeide:+laeufe.reduce((a,L)=>a+L.endeBeide,0).toFixed(2),
      abgeliefertKg:[0,1].map(s=>laeufe.reduce((a,L)=>a+L.abgeliefertKg[s],0))};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C PARALLEL — ALLE SECHS GLEICHZEITIG AN DEN STATIONEN (05.10., docs/design/
  // gewichtheben-sandsack-wegc-parallel-stationen-05-10.md). REINE MESSVARIANTE wie 2..5,
  // aktiv NUR bei BUEHNE_FLAGS.gewichthebenSandsack 6/7 (Messskripte, --flags=...), kein Bild.
  //
  // Chris' Korrektur zum sequentiellen Sechser-Bild (Flag 2..5), woertlich: "6v6 muss
  // funktionieren, ALLE sollen gleichzeitig aktiv sein! nicht nacheinander. Sie sollen sich
  // dann nur aufteilen auf die Stationen. Zb sind die schwersten Saecke in Station 3 und da
  // gehen zb die starken Spieler hin. Die leichten Saecke muessen vom Start also Station 1 bis
  // zur Endstation getragen werden, die schweren von Station 3 nur bis zur Endstation."
  //
  // UMSETZUNG (Annahmen im Dokument, Abschnitt 1, ausdruecklich als Annahmen markiert):
  //   * Eine gerade Bahn: Start = Station 1 — Station 2 — Station 3 — Silo (Endstation), je
  //     8 m Abstand. Tragestrecke also 24 / 16 / 8 m — genau die Paket-1-Strecken, die damit
  //     zum ersten Mal eine zusammenhaengende Geometrie bekommen.
  //   * JEDE Station hat EINE feste Sackklasse (SANDSACK_PAR_KONF.kg1..kg3), leicht/mittel/
  //     schwer; nichts steigt mit der Zeit.
  //   * Zwei Spieler je Station (bei sechs je Seite). Beide tragen GLEICHZEITIG, jeder auf
  //     eigener Spur vom eigenen Stapel — kein Warten, kein Wechsel, keine Staffel.
  //   * Eine SCHICHT mit festem Zeitfenster (SANDSACK_PAR_KONF.zeitfenster Sim-Sekunden):
  //     jeder traegt in Zyklen (holen -> zum Silo -> zurueck) bis zur Schlusshupe. Ein Sack
  //     zaehlt, wenn er VOR der Hupe im Silo liegt. Mannschaft: mehr kg im Silo gewinnt (dann
  //     mehr Saecke, dann Los aus cypherHash, kein rr()).
  //   * Am Silo wird jeder Sack gewuchtet (kante:true fuer alle drei Stationen — es ist
  //     derselbe Silo); Doppeln (zwei Saecke auf einmal, ANSAGE) nur an Station 1/2.
  //   * STATIONSZUTEILUNG (Team-Taktik):
  //       Flag 6  Standardregel: nach LAST sortiert (dasselbe Sub-Skill, das heute die
  //               Traglast K = 30 + 1,3*LAST bestimmt) — die zwei Staerksten an Station 3,
  //               die naechsten zwei an Station 2, der Rest an Station 1.
  //       Flag 7  "Manager rechnet": von allen 90 Aufteilungen 2/2/2 die mit der hoechsten
  //               erwarteten Silo-Menge (dieselbe Formel, ohne Rutscher) — die Obergrenze
  //               dessen, was eine Taktikwahl ueberhaupt herausholen kann.
  //
  // WIEDERVERWENDET, UNVERAENDERT: sandsackGang() (Gangzeit + Rutscher, mit eigenem
  // Konstantensatz `k` wie Weg C), die Paket-1b-Formeln fuer Pause, Erschoepfung, Doppeln,
  // die Medley-Logik (kg, dann Saecke) und der Spielerwert per Inversion (Stufe 2, 3.4):
  // Tragenote = die Stufe v, bei der ein Referenztraeger (alle fuenf Sub-Skills = v) fuer
  // GENAU DIESE Last an DIESER Station so lange braeuchte. Die Note haengt damit nicht daran,
  // WELCHE Station einer bekommen hat — sonst stuende der Rang schon mit der Zuteilung fest
  // (genau die Falle, die die 6v6-Messung bei "alle tragen" fand, Abschnitt 3 dort).
  // =====================================================================================
  // DIE HEBEL DIESER MESSVARIANTE (Startwerte = gemessener Stand, Doku Abschnitt 4).
  // Veraenderlich NUR ueber window.__arena.sandsackParKalib() bzw. window.__olySandsackParKalib
  // vor dem Laden (Messlaeufe), nie im Spiel:
  //   zeitfenster       Schichtlaenge in Sim-Sekunden (1:1-Wiedergabe = Sendezeit der Schicht)
  //   kg1/kg2/kg3       feste Sackklasse je Station
  //   d1/d2/d3          Tragestrecke Station -> Silo
  //   ermuedungFaktor   Erschoepfung je Gang mal Faktor (Paket-1b-Formel, die fuer EINEN Gang
  //                     je 15 Saecke gebaut war; hier traegt jeder ununterbrochen)
  //   pauseSchwelle     E-Schwelle der Pause bei NERVEN 50 (Paket 1: 50)
  //   rastK             Erholung auf dem Rueckweg: E -= rastK*ERHOLUNG/100*d/20 (Paket 1: 2)
  //   noteModus         0 Gang-Inversion (Stufe 2, je Gang gegen einen Referenz-Gang)
  //                     1 Schicht-Inversion: die Stufe v, bei der ein Referenztraeger an
  //                       DERSELBEN Station unter denselben Regeln (eigenes Doppeln, eigene
  //                       Pausen, eigene Ermuedung) seinen n-ten Sack im selben Moment im Silo
  //                       haette wie der Spieler (n = abgelieferte Saecke des Spielers)
  //   doppeln           1 Doppeln an Station 1/2 erlaubt (Paket-1-Regel), 0 nie
  //   zuteilungHeim/-Gast  0 wie das Flag (6 LAST, 7 Formel), 1 LAST, 2 Formel — je Seite, fuer
  //                     die Messung "bringt die Manager-Wahl im direkten Duell etwas?"
  const SANDSACK_PAR_KONF={zeitfenster:150, kg1:35, kg2:80, kg3:115, d1:24, d2:16, d3:8,
    noteModus:1, doppeln:1, zuteilungHeim:0, zuteilungGast:0,
    ermuedungFaktor:0.15, pauseSchwelle:SANDSACK_PAUSE_SCHWELLE_BASIS, rastK:SANDSACK_RUECKWEG_E_K,
    kLast:SANDSACK_K_LAST, wagnisFlex:SANDSACK_WAGNIS_FLEX, vleerTechnikK:SANDSACK_VLEER_TECHNIK_K,
    bissNervenK:SANDSACK_BISS_NERVEN_K, rutscherTechnikK:SANDSACK_RUTSCHER_TECHNIK_K,
    doppelnSchwelle:SANDSACK_DOPPELN_SCHWELLE, doppelnAnsageK:SANDSACK_DOPPELN_ANSAGE_K,
    // NUR Flag 8 (Kette mit Entscheidungen, Block "WEG C KETTE" unten) — Flag 6/7 lesen keinen
    // dieser Schluessel:
    ketteMarke:8, ketteFenster:1.5, rastSek:0.75, ablegenK:0.5, ermuedungFaktorKette:0.2,
    ablagePlaetze:1, rastRateModus:1, rastRateFaktor:3, noteKetteModus:3,
    entscheidModus:0, kiDirektReserve:0.35, kiDirektTeamK:0.3,
    kiDurchReserve:0.55, kiDurchMutK:0.4,
    // NUR Flag 9 (Kette auch an Station 3, Uebergabe am Rampenfuss) — Flag 6/7/8 lesen keinen
    // dieser Schluessel:
    //   ketteMarke3            RAMPENFUSS = Uebergabepunkt der Station-3-Kette, m nach dem
    //                          Station-3-Stapel (0 oder >= d3: keine Kette an Station 3). Stand 6:
    //                          6 m eben, die letzten 2 m sind die Rampe zum Silo. Die Mitte (4 m)
    //                          macht "normal" fast zum toten Knopf (Ablegen+Aufheben von 115 kg
    //                          kostet mehr, als die Rast bringt) und kostet Rangtreue (Doku 10.3).
    //   ermuedungFaktorKette3  Erschoepfungsfaktor der Station-3-Kette; -1 = ermuedungFaktorKette
    //   noteKetteMass3         Mass der Kontext-Inversion an Station 3: -1 wie noteKetteModus
    //                          (Arbeit je Bewegungssekunde), 0 Arbeit bis zur Hupe, 1 je aktiver Sek.
    //   entscheidModus3        -1 wie entscheidModus; 0 KI, 1/2/3 feste Wahl NUR an Station 3
    //                          (nur Messung: "kein Knopf ist immer besser" an Station 3)
    ketteMarke3:6, ermuedungFaktorKette3:-1, noteKetteMass3:-1, entscheidModus3:-1,
    // NUR Flag 10 (freie Stationswahl, Block "WEG C FREI" unten) — Flag 6..9 lesen keinen
    // dieser Schluessel:
    //   freiModus        0 KI nach awareness, 1 fest (kein Wechsel = Flag 9), 2 zufaellig
    //                    gleichverteilt je Entscheidung, 3 zufaellig mit Rate freiZufallRate,
    //                    4 perfekt (Vorschau ohne Rauschen und ohne Sturheit, fuer alle)
    //   freiHorizont     Vorschau der KI in Sekunden (Grenzbeitrag hier gegen dort)
    //   Vorteil, Rauschen und Schwellen sind EINHEITENFREI: Anteil dessen, was ein Referenz-
    //   traeger der Stufe 50 an der eigenen Station im Vorschaufenster schafft.
    //   freiRauschen     Wahrnehmungsfehler (Standardabweichung) bei awareness 0 (x (1 - aw/100))
    //   freiSchwelle     Mindestvorteil fuer einen Wechsel (auch bei awareness 100)
    //   freiStur         zusaetzliche Sturheit bei awareness 0 (x (1 - aw/100))
    //   freiZufallRate   Wechselwahrscheinlichkeit je Entscheidung im Modus 3
    //   freiMinBesetzung 1 = der Letzte an einer Station geht nicht weg, 0 = keine Regel
    //   freiPlaetze      hoechstens so viele arbeiten gleichzeitig an einer Station (0 = keine
    //                    Grenze). Ohne beide Regeln laeuft fast die ganze Mannschaft zu Station 3
    //                    (115 kg auf 8 m bringt je Sekunde mehr Silo-kg als 35 kg auf 24 m, fuer
    //                    jeden Spieler; Doku Abschnitt 3)
    //   freiRMax         niemand WECHSELT an eine Station, deren Sack ueber dem freiRMax-fachen
    //                    seiner Traglast K liegt (0 = keine Grenze). Die Startaufstellung ist davon
    //                    nicht betroffen (Mortal Sin stellt Traeger mit r ~ 1,23 an Station 3).
    //                    Ohne die Grenze helfen Schwache (LAST ~ 40, r ~ 1,4) an Station 3 aus und
    //                    tragen am Tempo-Boden SANDSACK_VLAST_MIN, wo die Note kaum trennt
    //   freiWertung      Waehrung der KI UND Mannschaftswertung (immer gemeinsam, damit die KI das
    //                    optimiert, wonach gewertet wird): 0 Silo-kg (A5 wie Flag 6..9), 1
    //                    ARBEITSWERT (jeder Sack zaehlt die Sekunden, die ein Referenztraeger der
    //                    Stufe 50 an seiner Station je Sack braucht; Diagnose aus dem Parallel-
    //                    Dokument, Abschnitt 6). Mit 1 waere jede Station fuer einen 50er gleich
    //                    viel wert, und die Wahl wuerde Staerke und Bedarf statt dem schwersten
    //                    Sack folgen — CHRIS' ENTSCHEIDUNG (Task #74): SILO-KG, nicht Arbeitswert.
    //                    Default deshalb 0; 1 bleibt nur als Messvariante erreichbar.
    //   freiWarten       1 = zweite Entscheidung nach Auffassungsgabe: wer leer vom Silo an den
    //                    Uebergabepunkt kommt und dort nichts vorfindet, waegt per Vorschau ab, ob
    //                    er auf den naechsten Beladenen seiner Station wartet (Direktuebergabe)
    //                    statt zum Stapel zu gehen — gegen das erzwungene "durch". 0 = aus (wie 9)
    //   freiNoteAw       0 = Referenz der Kontext-Inversion hat die awareness des Spielers
    //                    (awareness wirkt aufs Team, nicht auf die eigene Note; Matrixgewicht 0),
    //                    1 = Referenz hat awareness 50 (Gegenprobe)
    //   freiNoteMass     Mass der Kontext-Inversion, NUR fuer die interne Spielernote (u.summe,
    //                    Boxscore-Spalte "Note") -- beeinflusst NICHT die Mannschaftswertung
    //                    (freiWertung) und NICHT die KI-Stationswahl (sandsackFreiWertJeKg liest
    //                    freiWertung, nicht freiNoteMass): 0 kg x Meter je Bewegungssekunde (wie
    //                    Flag 8/9) -- ZWISCHEN STATIONEN NICHT VERGLEICHBAR (Doku freie
    //                    Stationswahl Abschnitt 6: Station 3 liefert jedem mehr kg·m/s als Station 1,
    //                    unabhaengig vom Koennen), misst also bei freier Stationswahl die falsche
    //                    Rangordnung, sobald zwei Spieler verschiedene Stationen laufen. 1 ARBEITSWERT
    //                    je Bewegungssekunde (jede Teilstrecke mit den Referenz-50-Sekunden je kg
    //                    ihrer Station gewichtet): stationsneutral, DESHALB DEFAULT, auch nachdem
    //                    freiWertung (die Mannschaftswertung, Chris' Entscheidung Task #74) auf
    //                    Silo-kg steht -- die Note ist ein internes Messdetail fuer die Rangtreue,
    //                    kein Teil der von Chris entschiedenen sichtbaren Wertung.
    //   freiNoteRef      0 = der Referenztraeger der Kontext-Inversion waehlt seine Stationen selbst
    //                    (mit awareness und Entscheidungs-Strom des Spielers), 1 = er FOLGT dem
    //                    Stationsverlauf des Spielers (zu jeder Entscheidung dorthin, wo der Spieler
    //                    zu dieser Zeit war): die Note misst dann nur das Tragen, die Stationswahl
    //                    wirkt nur aufs Team
    //   freiNoteSchritt  Rasterweite v der Kontext-Inversion
    //   freiAwFest       >= 0: alle Spieler mit dieser awareness (nur Messung), -1 echte Werte
    //   freiAwHeim/-Gast >= 0: nur diese Seite mit dieser awareness (nur Messung: "bringt hohe
    //                    Auffassungsgabe im direkten Duell etwas?"), -1 wie freiAwFest
    //   freiModusHeim/-Gast >= 0: freiModus nur fuer diese Seite (nur Messung), -1 wie freiModus
    //   freiOhneNote     1 = keine Kontext-Inversion und keine Knopf-Diagnose (nur Messung der
    //                    Mannschaftsebene, ~30x schneller); Spielerwerte sind dann 0
    freiModus:0, freiHorizont:45, freiRauschen:0.2, freiSchwelle:0.15, freiStur:0.3, freiZufallRate:0.05,
    freiMinBesetzung:1, freiPlaetze:3, freiRMax:1.3, freiWertung:0, freiWarten:0, freiNoteAw:0, freiNoteMass:1, freiNoteRef:1, freiNoteSchritt:4, freiAwFest:-1,
    freiAwHeim:-1, freiAwGast:-1, freiModusHeim:-1, freiModusGast:-1, freiOhneNote:0};
  try{
    const startKalib=window.__olySandsackParKalib;
    if(startKalib&&typeof startKalib==="object")
      for(const k of Object.keys(SANDSACK_PAR_KONF))
        if(Number.isFinite(Number(startKalib[k])))SANDSACK_PAR_KONF[k]=Number(startKalib[k]);
  }catch(e){}
  const SANDSACK_PAR_WUERFE=96; // feste Ziehungen je Spieler (Falle 17), mehr als je ein Spieler traegt
  const sandsackParStationen=()=>{
    const K=SANDSACK_PAR_KONF;
    return [
      {id:"station1", label:"Station 1", fableLabel:"Depot", kg:K.kg1, d:K.d1, steig:1, kante:true, doppelnErlaubt:true},
      {id:"station2", label:"Station 2", fableLabel:"Steg",  kg:K.kg2, d:K.d2, steig:1, kante:true, doppelnErlaubt:true},
      {id:"station3", label:"Station 3", fableLabel:"Rampe & Silo", kg:K.kg3, d:K.d3, steig:1, kante:true, doppelnErlaubt:false}
    ];
  };
  // EIGENER SAATSTROM JE SPIELER (Falle 17 wie Paket 1): feste Folge nach Sack-Index, je Seite
  // und Aufstellungsplatz eine eigene, kein Zugriff auf rr(). Doppeln verbraucht zwei Indizes.
  function sandsackParWuerfe(saat,seite,platz){
    let s=(normalisiereSaat(saat)^(seite===1?0x9E3779B1:0x2545F491)^Math.imul(platz+1,0x27D4EB2F)^0x50415241)>>>0;
    const z=[];
    for(let i=0;i<SANDSACK_PAR_WUERFE;i++){ s=(s*1664525+1013904223)>>>0; z.push(s/4294967296); }
    return z;
  }
  // EINE SCHICHT FUER EINEN TRAEGER an seiner Station, unabhaengig von allen anderen (eigene
  // Spur, eigener Stapel). Dieselbe Reihenfolge wie sandsackSeiteLauf(): Pause vor dem Gang ->
  // Doppeln -> Gang -> Erschoepfung danach. `ablieferung` = Zeitpunkt, an dem der Sack im Silo
  // liegt (Gang ohne den Rueckweg); nur Saecke mit ablieferung <= zeitfenster zaehlen.
  // `wurfVon(i)` liefert den Rutscher-Wurf je Sack-Index; ()=>1 = ohne Rutscher (Schaetzung).
  function sandsackParSchicht(u,station,wurfVon,zeitfenster,bisSaecke){
    const KO=SANDSACK_PAR_KONF;
    let t=0, E=0, sackIdx=0;
    const gaenge=[];
    for(let guard=0;guard<SANDSACK_PAR_WUERFE;guard++){
      if(bisSaecke!=null&&sackIdx>=bisSaecke)break;
      const gangStart=t;
      let eStand=E, pauseDauer=0;
      const schwelle=KO.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(u.NERVEN-50);
      if(eStand>=schwelle){
        const ziel=Math.max(0,schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
        const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*u.ERHOLUNG/100;
        pauseDauer=(eStand-ziel)/rate; eStand=ziel;
      }
      let kgListe=[station.kg], doppelt=false;
      if(station.doppelnErlaubt&&KO.doppeln){
        const K=SANDSACK_K_BASIS+KO.kLast*u.LAST;
        const Kf=K*(1+KO.wagnisFlex*(u.ANSAGE-50));
        if(2*station.kg/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(u.ANSAGE-50)){ kgListe=[station.kg,station.kg]; doppelt=true; }
      }
      const kg=kgListe.reduce((a,b)=>a+b,0);
      const g=sandsackGang(u,kg,station,eStand,wurfVon(sackIdx),KO);
      // Rueckweg genau wie in sandsackGang() (letzter Summand dort) — abgezogen ergibt das den
      // Moment, in dem der Sack im Silo liegt.
      const vLeer=SANDSACK_VLEER_BASIS+KO.vleerTechnikK*u.TECHNIK;
      const rueck=station.d/(vLeer*Math.max(0.1,1-SANDSACK_RUECKWEG_ERMUEDUNG_K*eStand/100));
      const ablieferung=gangStart+pauseDauer+g.dauer-rueck;
      if(ablieferung>zeitfenster)break; // Hupe: Sack noch nicht im Silo
      t=gangStart+pauseDauer+g.dauer;
      let e2=eStand+KO.ermuedungFaktor*SANDSACK_ERMUEDUNG_K*g.r*g.r*(station.d*station.steig/20)
        *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*u.ERHOLUNG/100);
      if(g.rutscher)e2+=SANDSACK_RUTSCHER_E_ZUSCHLAG;
      e2-=KO.rastK*(u.ERHOLUNG/100)*(station.d/20);
      E=Math.max(0,e2);
      gaenge.push({u, kgListe, kg, saecke:kgListe.length, doppelt, rutscher:g.rutscher, eVor:eStand,
        pauseDauer, gangDauer:g.dauer, start:gangStart, ablieferung, ende:t, sackIdx});
      sackIdx+=kgListe.length;
    }
    return gaenge;
  }
  // Tragenote per Inversion (wie sandsackWegCNoteInvers), gegen die Parallel-Station. Alle Gaenge
  // eines Spielers liegen an derselben Station mit derselben Last; das Gewicht w_g bleibt trotzdem
  // drin (Doppel-Gaenge trennen anders als Einzel-Gaenge).
  function sandsackParRefLast(v,g,station){
    const prof=sandsackWegCRefProfil(v);
    return g.kgListe.reduce((a,kg)=>a+sandsackGang(prof,kg,station,0,1,SANDSACK_PAR_KONF).dauer,0);
  }
  // SCHICHT-INVERSION (noteModus 1): Zeitpunkt, an dem ein Referenztraeger der Stufe v an dieser
  // Station seinen n-ten Sack im Silo hat (frisch, ohne Rutscher, ohne Zeitfenster).
  function sandsackParRefSchicht(v,station,n){
    const gs=sandsackParSchicht(sandsackWegCRefProfil(v),station,()=>1,Infinity,n);
    return gs.length?gs[gs.length-1].ablieferung:0;
  }
  function sandsackParNoteSchicht(gaenge,station){
    if(!gaenge.length)return null;
    const n=gaenge.reduce((a,g)=>a+g.saecke,0), eigen=gaenge[gaenge.length-1].ablieferung;
    let lo=0, hi=100;
    if(sandsackParRefSchicht(hi,station,n)>=eigen)return 100;
    if(sandsackParRefSchicht(lo,station,n)<=eigen)return 0;
    for(let it=0;it<20;it++){ const m=(lo+hi)/2; if(sandsackParRefSchicht(m,station,n)>eigen)lo=m; else hi=m; }
    return (lo+hi)/2;
  }
  function sandsackParNote(gaenge,station){
    if(SANDSACK_PAR_KONF.noteModus===1)return sandsackParNoteSchicht(gaenge,station);
    let summe=0, gewicht=0;
    for(const g of gaenge){
      const eigen=g.gangDauer+g.pauseDauer;
      let lo=0, hi=100;
      if(sandsackParRefLast(hi,g,station)>=eigen)lo=hi;
      else if(sandsackParRefLast(lo,g,station)<=eigen)hi=lo;
      else for(let it=0;it<24;it++){ const m=(lo+hi)/2; if(sandsackParRefLast(m,g,station)>eigen)lo=m; else hi=m; }
      const v=(lo+hi)/2;
      const w=Math.log(sandsackParRefLast(40,g,station)/sandsackParRefLast(60,g,station));
      summe+=v*w; gewicht+=w;
    }
    return gewicht>0?summe/gewicht:null;
  }
  // STATIONSZUTEILUNG. Rueckgabe: Stationsindex (0..2) je Spieler in u6-Reihenfolge.
  // Plaetze je Station: n=6 -> 2/2/2; allgemein Rang i (nach LAST absteigend) -> Station
  // 2-floor(3i/n), damit bei kleineren Kadern (--je-seite) Station 3 zuerst besetzt wird.
  function sandsackParZuteilung(u6,modus){
    const n=u6.length;
    const rangStation=(i)=>2-Math.floor(3*i/n);
    const nachLast=u6.map((u,i)=>({u,i})).sort((a,b)=>b.u.LAST-a.u.LAST||a.i-b.i);
    const regel=new Array(n);
    nachLast.forEach((x,rang)=>{ regel[x.i]=rangStation(rang); });
    if(modus!=="formel"||n<2)return regel;
    // "Manager rechnet": alle Aufteilungen mit denselben Platzzahlen je Station, erwartete
    // Silo-kg ohne Rutscher (Schaetzung je Spieler und Station einmal vorab).
    const st=sandsackParStationen(), T=SANDSACK_PAR_KONF.zeitfenster;
    const kgVon=u6.map(u=>st.map(s=>sandsackParSchicht(u,s,()=>1,T).reduce((a,g)=>a+g.kg,0)));
    const plaetze=[0,0,0]; regel.forEach(s=>plaetze[s]++);
    let beste=null;
    const zut=new Array(n), frei=plaetze.slice();
    const suche=(i,summe)=>{
      if(i===n){ if(!beste||summe>beste.summe)beste={summe,zut:zut.slice()}; return; }
      for(let s=2;s>=0;s--){ if(!frei[s])continue; frei[s]--; zut[i]=s; suche(i+1,summe+kgVon[i][s]); frei[s]++; }
    };
    suche(0,0);
    return beste.zut;
  }
  function baueSandsackParallel(art,mine,gegner,saat){
    if(ghSandsackFlag()===10)return baueSandsackParallelFrei(art,mine,gegner,saat);
    if(ghSandsackFlag()===8||ghSandsackFlag()===9)return baueSandsackParallelKette(art,mine,gegner,saat);
    const modus=ghSandsackFlag()===7?"formel":"last";
    const st=sandsackParStationen(), T=SANDSACK_PAR_KONF.zeitfenster;
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null; u.parStation=null;
    }
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const wahl=side===0?SANDSACK_PAR_KONF.zuteilungHeim:SANDSACK_PAR_KONF.zuteilungGast;
      const zut=sandsackParZuteilung(u6,wahl===1?"last":(wahl===2?"formel":modus));
      const traeger=u6.map((u,platz)=>{
        const w=sandsackParWuerfe(saat,side,platz);
        const gaenge=sandsackParSchicht(u,st[zut[platz]],(i)=>w[i]??1,T);
        return {u, station:zut[platz], gaenge};
      });
      const alle=traeger.flatMap(t=>t.gaenge);
      return {u6, traeger,
        kg:alle.reduce((a,g)=>a+g.kg,0), saecke:alle.reduce((a,g)=>a+g.saecke,0),
        kgm:traeger.reduce((a,t)=>a+t.gaenge.reduce((b,g)=>b+g.kg*st[t.station].d,0),0),
        rutscher:alle.filter(g=>g.rutscher).length, pausen:alle.filter(g=>g.pauseDauer>0).length,
        doppelt:alle.filter(g=>g.doppelt).length};
    });
    // DIAGNOSE (nur Messung, keine Wertung): "Arbeitswert" je Seite — jeder Sack zaehlt so viele
    // Sekunden, wie ein Referenztraeger der Stufe 50 an dieser Station je Sack braucht. Damit
    // waere jede Station fuer die Mannschaft gleich viel wert (Silo-kg gewichtet Station 3 ~60 %).
    const sekJeSack=st.map(s=>{ const gs=sandsackParSchicht(sandsackWegCRefProfil(50),s,()=>1,T);
      const n=gs.reduce((a,g)=>a+g.saecke,0); return n?gs[gs.length-1].ablieferung/n:0; });
    for(const S of seitenDaten)S.arbeit=S.traeger.reduce((a,t)=>a+t.gaenge.reduce((b,g)=>b+g.saecke,0)*sekJeSack[t.station],0);
    const [A,B]=seitenDaten;
    let sieger=A.kg!==B.kg?(A.kg>B.kg?0:1):(A.saecke!==B.saecke?(A.saecke>B.saecke?0:1):null);
    if(sieger==null)sieger=cypherHash(normalisiereSaat(saat),977)%2;
    for(const S of seitenDaten)for(const t of S.traeger){
      const u=t.u, gs=t.gaenge;
      const note=sandsackParNote(gs,st[t.station]);
      u.tragenote=note==null?null:+note.toFixed(2);
      u.summe=note==null?0:Math.round(note*10);
      u.parStation=t.station+1;
      u.lastKg=gs.reduce((a,g)=>a+g.kg,0); u.lastSaecke=gs.reduce((a,g)=>a+g.saecke,0);
      u.lastRutscher=gs.filter(g=>g.rutscher).length; u.lastPausen=gs.filter(g=>g.pauseDauer>0).length;
      u.lastDoppelt=gs.filter(g=>g.doppelt).length;
      u.laufNr=0; u.laufGewonnen=sieger===u.side;
    }
    const lauf={nr:0, sieger, ende:T, endeBeide:T, zeit:[T,T], fertig:[false,false],
      abgeliefertKg:[A.kg,B.kg], saecke:[A.saecke,B.saecke], kgm:[A.kgm,B.kgm], arbeit:[A.arbeit,B.arbeit],
      rutscher:[A.rutscher,B.rutscher], pausen:[A.pausen,B.pausen], doppelt:[A.doppelt,B.doppelt],
      stationen:seitenDaten.map(S=>S.traeger.map(t=>({n:t.u.n, station:t.station+1}))),
      traeger:seitenDaten.map(S=>S.traeger.filter(t=>t.gaenge.length).map(t=>t.u.n))};
    SANDSACK_WEGC={format:"parallel", variante:ghSandsackFlag(), zuteilung:modus,
      laeufe:[lauf], seiten:[sieger===0?1:0, sieger===1?1:0],
      sendezeitSim:T, sendezeitBeide:T, abgeliefertKg:[A.kg,B.kg]};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C KETTE — DAS PARALLELE FORMAT MIT ENTSCHEIDUNGEN JE TRAEGER (Flag 8, 05.10., docs/
  // design/gewichtheben-sandsack-wegc-parallel-entscheidungen-05-10.md). REINE MESSVARIANTE
  // wie 6/7, kein Bild, kein Spielpfad. Flag 6/7 laufen unveraendert durch
  // baueSandsackParallel(); nur Flag 8 springt hierher.
  //
  // Chris' Ergaenzungen, woertlich: "die Spieler können es an jeder Station am Start ablegen,
  // oder komplett durchpowern wenn sie sich fit fühlen. man kann wenn ein verbündeter da ist
  // auch direkt in die hand übergeben das ist schneller als wenn man es aufheben muss." und
  // "die Spieler sollen selber die entscheidung treffen, sie können auch ein paar schritte
  // weiter gehen und ihrem ally das überreichen. dann können die aber nicht kurz durchatmen und
  // bisschen ausdauer regenerieren, sonst müssen sie pause machen oder es rutscht ihnen aus der
  // hand."
  //
  // UMSETZUNG (alles Annahmen dieser Runde, im Dokument Abschnitt 1):
  //   * Stationen, Sackklassen, Zuteilung nach LAST, Schicht 150 s, Silo-kg: wie Flag 6.
  //   * Der VERBUENDETE ist der Stationspartner (gleicher Stapel, gleiche Sackklasse). Die
  //     beiden an Station 1 bzw. 2 bilden eine Zweier-Kette auf ihrer Strecke; die
  //     ZONENGRENZE (die Ablage) ist die naechste Station auf dem Weg zum Silo, 8 m nach dem
  //     Stapel (Station 1 -> Ablage an Station 2, Station 2 -> Ablage an Station 3).
  //     Station 3 hat keine Station mehr vor dem Silo und traegt wie Flag 6 (eigene Spur).
  //   * Wer beladen vom Stapel an der Ablage ankommt, entscheidet:
  //       normal  ablegen (ablegenK*(0,5+0,6r) s), RAST (rastSek s, E sinkt mit der
  //               Staffel-Ruherate SANDSACK_RAST_E_*), zurueck zum Stapel. Der Partner hebt
  //               den Sack vom Boden auf (0,5+0,6r s wie am Stapel) und traegt ihn zum Silo.
  //               Nur moeglich, wenn der Partner hinter der Ablage ist (er kommt vom Silo
  //               zurueck oder wartet) — sonst laege der Sack, bis keiner mehr kommt.
  //       durch   ueber die Ablage hinaus bis zum Silo, KEINE Rast. Steht E schon an der
  //               Pausenschwelle, erst die bestehende Zwangspause (Paket-1b-Formel).
  //       direkt  nur wenn der Partner an der Ablage wartet oder innerhalb von ketteFenster
  //               Sekunden dort ankaeme: beide gehen aufeinander zu (der Traeger "ein paar
  //               Schritte weiter"), Hand-zu-Hand in SANDSACK_WECHSEL_SEK (0,3 s), kein
  //               Ablegen, kein Aufheben, KEINE Rast.
  //     Wer auf die Rast verzichtet, baut E auf; die Folgen sind die BESTEHENDEN zwei
  //     Mechaniken: Zwangspause ab der Pausenschwelle und die E-abhaengige Rutscher-
  //     Wahrscheinlichkeit (SANDSACK_RUTSCHER_E_K) samt Zeitverlust und E-Zuschlag.
  //   * KI-Vorgabe deterministisch (kein Live-Eingriff), aus Ausdauer-Reserve und
  //     Persoenlichkeit (Haltung/Zielneigung -> Wagemut, Zusammenhalt/Bindung -> Teamsinn,
  //     dieselben Kanaele wie sandsackPersoenlichkeit()), s. sandsackKetteWahl().
  //   * Spielerwert: ARBEITS-Inversion. W = sum kg x getragene Meter bis zur Hupe (die laufende
  //     Strecke anteilig). Note = die Stufe v, bei der ein Referenzpaar (beide v, neutrale
  //     Persoenlichkeit, dieselben Regeln, ohne Rutscher) je Kopf genauso viel W haette.
  //     Station 3 behaelt die Schicht-Inversion aus Flag 6.
  // =====================================================================================
  const sandsackKetteKap=(u)=>{
    const KO=SANDSACK_PAR_KONF, K=SANDSACK_K_BASIS+KO.kLast*u.LAST;
    return {K, Kf:K*(1+KO.wagnisFlex*(u.ANSAGE-50))};
  };
  const sandsackKetteVLeer=(u,E)=>(SANDSACK_VLEER_BASIS+SANDSACK_PAR_KONF.vleerTechnikK*u.TECHNIK)
    *Math.max(0.1,1-SANDSACK_RUECKWEG_ERMUEDUNG_K*E/100);
  // Lasttempo genau wie in sandsackGang() (Biss, Last-Exponent, Ermuedung), ohne den Weg.
  function sandsackKetteVLast(u,kg,E){
    const KO=SANDSACK_PAR_KONF, {Kf}=sandsackKetteKap(u), rf=kg/Kf;
    const vLeer=SANDSACK_VLEER_BASIS+KO.vleerTechnikK*u.TECHNIK;
    const biss=rf>SANDSACK_BISS_SCHWELLE?1+KO.bissNervenK*(u.NERVEN-50):1;
    return vLeer*Math.max(SANDSACK_VLAST_MIN,1-SANDSACK_VLAST_FAKTOR*Math.pow(rf,SANDSACK_VLAST_EXPONENT))
      *Math.max(0.1,1-SANDSACK_VLAST_ERMUEDUNG_K*E/100)*biss;
  }
  // Erschoepfung je beladenem Meterstueck: die Paket-1b-Formel (r*r*d/20*...) mal
  // ermuedungFaktorKette statt ermuedungFaktor — die 0,15 aus Flag 6 war die Daempfung OHNE
  // Rastpunkte; mit echten Rastpunkten darf das Tragen wieder ermueden.
  // `f` (optional, nur Flag 9 an Station 3): eigener Faktor statt ermuedungFaktorKette.
  const sandsackKetteDE=(u,kg,len,f)=>{
    const {K}=sandsackKetteKap(u), r=kg/K;
    return (f!=null?f:SANDSACK_PAR_KONF.ermuedungFaktorKette)*SANDSACK_ERMUEDUNG_K*r*r*(len/20)
      *(SANDSACK_ERMUEDUNG_ERHOLUNG_BASIS-SANDSACK_ERMUEDUNG_ERHOLUNG_K*u.ERHOLUNG/100);
  };
  // Ruherate der RAST: rastRateModus 1 = dieselbe Atem-Rate wie die Zwangspause
  // (SANDSACK_PAUSE_RATE_*), 0 = die langsamere Ruherate des Staffel-Partners aus Paket 1
  // (SANDSACK_RAST_E_*). Mit 0 ist die Rast pro Sekunde schlechter als eine Zwangspause, und
  // "nie rasten, bei Bedarf pausieren" schlaegt "normal" immer (gemessen, Doku Abschnitt 4).
  const sandsackKetteRuheRate=(u)=>SANDSACK_PAR_KONF.rastRateModus===1
    ?SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*u.ERHOLUNG/100
    :SANDSACK_RAST_E_BASIS+SANDSACK_RAST_E_ERHOLUNG_K*u.ERHOLUNG/100;
  // Die RAST (freiwillig, kurz, VOR der Erschoepfung) atmet um rastRateFaktor schneller als die
  // Zwangspause (die erst an der Schwelle kommt). Warten an der Ablage bleibt bei der Grundrate.
  const sandsackKetteRastRate=(u)=>SANDSACK_PAR_KONF.rastRateFaktor*sandsackKetteRuheRate(u);
  const sandsackKetteRegen=(u,len)=>SANDSACK_PAR_KONF.rastK*(u.ERHOLUNG/100)*(len/20);
  // Wagemut und Teamsinn aus der Persoenlichkeit (kein neues Trait-System): Wagemut aus der
  // Haltung (70 %) und der Zielneigung (30 %), Teamsinn = sandsackPersoenlichkeit().team.
  function sandsackKetteHaltung(p){
    if(!p)return {mut:0.5, team:0.5, pers:null};
    try{
      const pk=leitePers(p).key, def=PERSDEF[pk]||PERSDEF.duellant;
      const ego=0.7*(SANDSACK_HALTUNG_EGO[def.h]||0)+0.3*(SANDSACK_ZIEL_EGO[PERSZIEL[pk]]||0);
      return {mut:Math.max(0,Math.min(1,0.5+0.5*ego)), team:sandsackPersoenlichkeit(p).team, pers:pk};
    }catch(e){ return {mut:0.5, team:0.5, pers:null}; }
  }
  // DIE KI-VORGABE. Rueckgabe "normal" | "durch" | "direkt" | "erzwungen" (= durch, weil
  // niemand hinter der Ablage ist, der den Sack abholen koennte).
  //   reserve      = (Pausenschwelle - E) / Pausenschwelle — "wie fit fuehlt er sich"
  //   reserveNach  = dasselbe nach der Strecke Ablage -> Silo, die er bei "durch" zusaetzlich
  //                  traegt (E-Zuwachs exakt nach sandsackKetteDE)
  //   direkt       wenn moeglich und reserve >= kiDirektReserve - kiDirektTeamK*(team-0,5)
  //                (Teamsinn senkt die Huerde: wer fuer die Mannschaft denkt, uebergibt eher)
  //   durch        wenn reserveNach >= kiDurchReserve - kiDurchMutK*(mut-0,5)
  //                (Wagemut senkt die Huerde)
  //   sonst        normal (die sichere Standardoption)
  // entscheidModus (nur Messung): 0 KI, 1 immer normal, 2 immer durch, 3 direkt wo moeglich
  // sonst normal. "erzwungen" gilt in jedem Modus.
  function sandsackKetteWahl(a,ctx){
    const KO=SANDSACK_PAR_KONF, modus=a.modus!=null?a.modus:KO.entscheidModus;
    // normal nur mit Abholer und freier Ablage (ctx.nimmtAb); sonst bleibt durch (= erzwungen,
    // wenn auch direkt nicht moeglich oder nicht gewaehlt ist).
    if(!ctx.nimmtAb&&!ctx.direktMoeglich)return "erzwungen";
    if(modus===1)return ctx.nimmtAb?"normal":"erzwungen";
    if(modus===2)return "durch";
    if(modus===3)return ctx.direktMoeglich?"direkt":(ctx.nimmtAb?"normal":"erzwungen");
    const s=a.schwelle, reserve=(s-a.E)/s, reserveNach=(s-a.E-ctx.dELeg)/s;
    if(ctx.direktMoeglich&&reserve>=KO.kiDirektReserve-KO.kiDirektTeamK*(a.h.team-0.5))return "direkt";
    if(!ctx.nimmtAb)return "erzwungen";
    const noetig=KO.kiDurchReserve-KO.kiDurchMutK*(a.h.mut-0.5);
    return reserveNach>=noetig?"durch":"normal";
  }
  // EINE SCHICHT FUER EINE STATIONS-MANNSCHAFT (ein oder zwei Traeger) als Ereignis-Simulation.
  // crew[i] = {u, haltung, wurfVon(i), modus?}. Jeder Traeger hat seinen eigenen Wurfstrom
  // (Falle 17 wie Flag 6: fest nach Index, je beladener Teilstrecke ein Wurf; die Rutscher-
  // Wahrscheinlichkeit der Teilstrecke ist die Gang-Wahrscheinlichkeit mal Laenge/Strecke).
  // Zustaende: amStapel · anAblage (beladen, vom Stapel) · traegtAb (beladen, ab Ablage oder
  // Treffpunkt zum Silo) · zurueck (leer vom Silo zur Ablage, unterbrechbar) · wartet.
  // Flag 9: `station.ketteMarke` / `station.ermFaktor` (nur an der Station-3-Kopie gesetzt)
  // ersetzen ketteMarke / ermuedungFaktorKette; fehlen sie (Flag 8), gilt alles wie bisher.
  function sandsackKetteSchicht(crew,station,T){
    const KO=SANDSACK_PAR_KONF, D=station.d, m=station.ketteMarke!=null?station.ketteMarke:KO.ketteMarke;
    const fE=station.ermFaktor!=null?station.ermFaktor:null;
    const hatAblage=m>0&&m<D;
    const ag=crew.map(c=>({u:c.u, h:c.haltung||{mut:0.5,team:0.5}, wurfVon:c.wurfVon||(()=>1),
      modus:c.modus!=null?c.modus:null, t:0, E:0, pos:0, zustand:"amStapel", last:null, wIdx:0,
      legs:[], seg:[], pausen:0, pausenZeit:0, rutscher:0, doppelt:0, rastZeit:0, wartZeit:0, walk:null, wartetSeit:0,
      entsch:{normal:0,durch:0,direkt:0,erzwungen:0},
      schwelle:KO.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(c.u.NERVEN-50)}));
    const haufen=[], lieferungen=[], protokoll=[];
    const partner=(a)=>ag.length===2?(a===ag[0]?ag[1]:ag[0]):null;
    const pause=(a)=>{
      if(a.E<a.schwelle)return;
      const ziel=Math.max(0,a.schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
      const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*a.u.ERHOLUNG/100;
      const d=(a.E-ziel)/rate; a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=ziel; a.pausen++; a.pausenZeit+=d;
    };
    const ruhe=(a,sek)=>{ if(sek>0){ a.E=Math.max(0,a.E-sandsackKetteRuheRate(a.u)*sek); } };
    // Warten an der Ablage auf die Direktuebergabe ist Stehen = Ruhe; die Zeit wird fuer den
    // Spielerwert (noteKetteModus 1) wie die Rast aus der aktiven Zeit genommen.
    const warte=(a,bis)=>{ const sek=Math.max(0,Math.min(bis,T)-Math.min(a.wartetSeit,T)); ruhe(a,bis-a.wartetSeit); a.wartZeit+=sek; };
    const gehe=(a,len)=>{ const d=len/sandsackKetteVLeer(a.u,a.E); a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=Math.max(0,a.E-sandsackKetteRegen(a.u,len)); };
    const leg=(a,von,bis,mitWurf)=>{
      const len=bis-von; if(len<=1e-9)return;
      const L=a.last, start=a.t, {K,Kf}=sandsackKetteKap(a.u), r=L.kg/K, rf=L.kg/Kf;
      let dauer=len/sandsackKetteVLast(a.u,L.kg,a.E), rut=false;
      if(mitWurf){
        const p=Math.min(SANDSACK_RUTSCHER_MAX,Math.max(SANDSACK_RUTSCHER_MIN,
          SANDSACK_RUTSCHER_BASIS+SANDSACK_RUTSCHER_RF_K*Math.max(0,rf-SANDSACK_RUTSCHER_RF_SCHWELLE)
          +SANDSACK_RUTSCHER_E_K*Math.pow(a.E/100,2)-KO.rutscherTechnikK*(a.u.TECHNIK-50)/50))*len/D;
        if(a.wurfVon(a.wIdx++)<p){
          rut=true; a.rutscher++;
          dauer+=(SANDSACK_RUTSCHER_ZEIT_BASIS+SANDSACK_RUTSCHER_ZEIT_R_K*r)*(SANDSACK_RUTSCHER_NERVEN_BASIS-SANDSACK_RUTSCHER_NERVEN_K*a.u.NERVEN/100);
        }
      }
      a.E=Math.max(0,a.E+sandsackKetteDE(a.u,L.kg,len,fE)+(rut?SANDSACK_RUTSCHER_E_ZUSCHLAG:0));
      a.t+=dauer;
      a.seg.push({start, ende:a.t});
      a.legs.push({kg:L.kg, saecke:L.saecke, kgListe:L.kgListe, len, start, ende:a.t, rutscher:rut});
    };
    const liefere=(a)=>{
      const L=a.last, r=L.kg/sandsackKetteKap(a.u).K;
      a.t+=station.kante?SANDSACK_KANTE_WUCHT_BASIS+SANDSACK_KANTE_WUCHT_R_K*Math.max(0,r-0.5):0;
      lieferungen.push({kg:L.kg, saecke:L.saecke, ablieferung:a.t, u:a.u});
      a.last=null; a.pos=D;
      if(hatAblage){ const v=sandsackKetteVLeer(a.u,a.E); a.walk={t0:a.t,E0:a.E,v}; a.zustand="zurueck"; a.t+=(D-m)/v; }
      else { gehe(a,D); a.pos=0; a.zustand="amStapel"; }
    };
    const nimmVomHaufen=(a)=>{
      const h=haufen.shift();
      a.t=Math.max(a.t,h.bereit); pause(a);
      a.last=h.last; a.t+=0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K;
      a.pos=m; a.zustand="traegtAb";
    };
    const zumStapel=(a,von)=>{ gehe(a,von); a.pos=0; a.zustand="amStapel"; };
    for(let guard=0;guard<5000;guard++){
      let a=null;
      for(const x of ag)if(x.zustand!=="wartet"&&(!a||x.t<a.t))a=x;
      if(!a||a.t>T)break;
      if(a.zustand==="amStapel"){
        pause(a);
        let kgListe=[station.kg];
        if(station.doppelnErlaubt&&KO.doppeln){
          const {Kf}=sandsackKetteKap(a.u);
          if(2*station.kg/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(a.u.ANSAGE-50)){ kgListe=[station.kg,station.kg]; a.doppelt++; }
        }
        const kg=kgListe.reduce((x,y)=>x+y,0);
        a.last={kg, saecke:kgListe.length, kgListe};
        a.t+=0.5+0.6*kg/sandsackKetteKap(a.u).K;
        if(hatAblage){ leg(a,0,m,true); a.pos=m; a.zustand="anAblage"; }
        else { leg(a,0,D,true); liefere(a); }
      }else if(a.zustand==="anAblage"){
        const P=partner(a), t0=a.t;
        const direktMoeglich=!!P&&P.E<P.schwelle&&(P.zustand==="wartet"||(P.zustand==="zurueck"&&P.t-t0<=KO.ketteFenster));
        // Ablegen geht nur, wenn der Partner hinter der Ablage ist UND die Ablage frei ist
        // (ablagePlaetze, Annahme: ein Platz — man stapelt an der Uebergabe keine Saecke).
        const nimmtAb=!!P&&(P.zustand==="wartet"||P.zustand==="zurueck"||P.zustand==="traegtAb")
          &&(!KO.ablagePlaetze||haufen.length<KO.ablagePlaetze);
        const wahl=sandsackKetteWahl(a,{direktMoeglich, nimmtAb, haufen:haufen.length,
          dELeg:sandsackKetteDE(a.u,a.last.kg,D-m,fE)});
        a.entsch[wahl]++;
        protokoll.push({u:a.u, t:t0, wahl, E:a.E, schwelle:a.schwelle, haufen:haufen.length, direktMoeglich});
        if(wahl==="normal"){
          a.t+=KO.ablegenK*(0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K);
          haufen.push({last:a.last, bereit:a.t}); a.last=null;
          a.E=Math.max(0,a.E-sandsackKetteRastRate(a.u)*KO.rastSek); a.rastZeit+=Math.max(0,Math.min(a.t+KO.rastSek,T)-Math.min(a.t,T)); a.t+=KO.rastSek;
          zumStapel(a,m);
          if(P&&P.zustand==="wartet"){ warte(P,haufen[0].bereit); P.t=P.wartetSeit; nimmVomHaufen(P); }
        }else if(wahl==="direkt"){
          let x=m;
          if(P.zustand==="zurueck"){
            const vA=sandsackKetteVLast(a.u,a.last.kg,a.E), gap=(P.t-t0)*P.walk.v, tau=gap/(vA+P.walk.v);
            x=m+vA*tau;
            leg(a,m,x,false);           // die "paar Schritte" (kein eigener Rutscher-Wurf)
            P.seg.push({start:P.walk.t0, ende:t0+tau});
            P.E=Math.max(0,P.walk.E0-sandsackKetteRegen(P.u,D-x));
          }else{
            warte(P,t0);
          }
          const tUeb=a.t+SANDSACK_WECHSEL_SEK;
          P.last=a.last; P.pos=x; P.t=tUeb; P.zustand="traegtAb"; P.walk=null;
          a.last=null; a.t=tUeb;
          zumStapel(a,x);
        }else{ // durch / erzwungen
          if(P&&P.zustand==="wartet"){ warte(P,t0); P.t=t0; zumStapel(P,m); }
          pause(a);                     // Zwangspause, wenn E an der Schwelle steht
          leg(a,m,D,true); liefere(a);
        }
      }else if(a.zustand==="traegtAb"){
        pause(a);
        leg(a,a.pos,D,true); liefere(a);
      }else if(a.zustand==="zurueck"){
        a.E=Math.max(0,a.walk.E0-sandsackKetteRegen(a.u,D-m)); a.seg.push({start:a.walk.t0, ende:a.t}); a.walk=null; a.pos=m;
        const P=partner(a);
        if(haufen.length)nimmVomHaufen(a);
        else if(P&&P.zustand==="anAblage"&&P.t-a.t<=KO.ketteFenster&&a.E<a.schwelle){
          a.zustand="wartet"; a.wartetSeit=a.t; a.t=Infinity;
        }else zumStapel(a,m);
      }
    }
    return {agenten:ag, lieferungen:lieferungen.filter(l=>l.ablieferung<=T), protokoll, haufenRest:haufen.length};
  }
  // Getragene Arbeit bis zur Hupe: kg x Meter, die laufende Teilstrecke anteilig nach Zeit.
  const sandsackKetteW=(legs,T)=>legs.reduce((s,l)=>s+l.kg*l.len*
    (l.ende<=T?1:(l.start>=T?0:(T-l.start)/(l.ende-l.start))),0);
  // Das Mass, das die Note invertiert. noteKetteModus 0: W (Arbeit bis zur Hupe). 1: W je
  // AKTIVER Sekunde (Schicht minus freiwillige Rast minus Warten auf die Uebergabe; Zwangs-
  // pausen bleiben drin, sie sind Folge der Ermuedung). Begruendung im Dokument, Abschnitt 3.
  // `km` (optional, nur Flag 9 an Station 3, noteKetteMass3) ersetzt noteKetteModus als Mass.
  const sandsackKetteMass=(A,T,km)=>{
    const w=sandsackKetteW(A.legs,T);
    const KM=km!=null?km:SANDSACK_PAR_KONF.noteKetteModus;
    if(KM===1)return w/Math.max(1,T-A.rastZeit-A.wartZeit);
    if(KM>=2)return w/Math.max(1,A.seg.reduce((s,g)=>s+Math.max(0,Math.min(g.ende,T)-Math.min(g.start,T)),0));
    return w;
  };
  // ARBEITS-INVERSION: Tabelle W je Kopf eines Referenzpaars (beide Stufe v, neutrale
  // Persoenlichkeit, ohne Rutscher), v = 0..100 in Zweierschritten, monoton gemacht, gecacht je
  // Station, Mannschaftsgroesse und Konfiguration.
  const sandsackKetteRefCache=new Map();
  function sandsackKetteRefTabelle(station,groesse){
    const KO=SANDSACK_PAR_KONF, key=station.id+"|"+(station.ketteMarke??"")+"|"+(station.ermFaktor??"")+"|"+(station.noteMass??"")+"|"+groesse+"|"+JSON.stringify(KO);
    let tab=sandsackKetteRefCache.get(key);
    if(tab)return tab;
    tab=[];
    for(let v=0;v<=100;v+=2){
      const prof=sandsackWegCRefProfil(v);
      const crew=Array.from({length:groesse},()=>({u:prof, haltung:{mut:0.5,team:0.5}, wurfVon:()=>1}));
      const erg=sandsackKetteSchicht(crew,station,KO.zeitfenster);
      tab.push({v, w:erg.agenten.reduce((s,x)=>s+sandsackKetteMass(x,KO.zeitfenster,station.noteMass),0)/groesse});
    }
    for(let i=1;i<tab.length;i++)tab[i].w=Math.max(tab[i].w,tab[i-1].w);
    if(sandsackKetteRefCache.size>64)sandsackKetteRefCache.clear();
    sandsackKetteRefCache.set(key,tab);
    return tab;
  }
  function sandsackKetteNote(w,station,groesse){
    const tab=sandsackKetteRefTabelle(station,groesse);
    if(w<=tab[0].w)return 0;
    if(w>=tab[tab.length-1].w)return 100;
    for(let i=0;i<tab.length-1;i++){
      const a=tab[i], b=tab[i+1];
      if(w>=a.w&&w<=b.w)return b.w>a.w?a.v+(b.v-a.v)*(w-a.w)/(b.w-a.w):a.v;
    }
    return 100;
  }
  // KONTEXT-INVERSION (noteKetteModus 3): die Stufe v, bei der ein Referenztraeger (alle fuenf
  // Sub-Skills = v, neutrale Persoenlichkeit) AN DIESER STELLE DIESER MANNSCHAFT — neben dem
  // echten Partner mit dessen Werten und dessen Persoenlichkeit, unter denselben Regeln, ohne
  // Rutscher — dieselbe Arbeitsrate haette. Haelt den Partner fest und nimmt damit die
  // Rollenverteilung der Kette (wer vorn rastet, wer hinten traegt) aus dem Vergleich, die sonst
  // vom Partner abhinge. Tabelle v = 0..100 in Viererschritten, monoton gemacht, linear.
  function sandsackKetteNoteKontext(crew,k,station,mass){
    const T=SANDSACK_PAR_KONF.zeitfenster, tab=[];
    for(let v=0;v<=100;v+=4){
      const c2=crew.map((c,j)=>j===k?{u:sandsackWegCRefProfil(v), haltung:{mut:0.5,team:0.5}, wurfVon:()=>1, modus:c.modus}
        :{u:c.u, haltung:c.haltung, wurfVon:()=>1, modus:c.modus});
      tab.push({v, w:sandsackKetteMass(sandsackKetteSchicht(c2,station,T).agenten[k],T,station.noteMass)});
    }
    for(let i=1;i<tab.length;i++)tab[i].w=Math.max(tab[i].w,tab[i-1].w);
    if(mass<=tab[0].w)return 0;
    if(mass>=tab[tab.length-1].w)return 100;
    for(let i=0;i<tab.length-1;i++){
      const a=tab[i], b=tab[i+1];
      if(mass>=a.w&&mass<=b.w)return b.w>a.w?a.v+(b.v-a.v)*(mass-a.w)/(b.w-a.w):a.v;
    }
    return 100;
  }
  // FLAG 9 (05.10., Fortsetzung): zusaetzlich Station 3 als eigene Zweier-Kette. Die
  // Uebergabe liegt am RAMPENFUSS, ketteMarke3 m nach dem Station-3-Stapel (Stand 6 von 8 m,
  // die letzten 2 m sind die Rampe). Sonst gelten an Station 3 dieselben Regeln, dieselbe
  // KI-Vorgabe, dieselbe Erschoepfung (0,2) und dieselbe Kontext-Inversion wie an Station 1/2.
  // Die beiden an Station 3 tauschen NUR ihre eigenen 115-kg-Saecke (eigener Stapel, eigene
  // Ablage, eigener Aufruf von sandsackKetteSchicht) — Station 1/2 bleiben genau wie Flag 8.
  // Die Sackklassen koennen sich damit strukturell nicht mischen; gemessen wird es trotzdem
  // (u.parSackKlassen, nur Flag 9, Doku ...-parallel-entscheidungen-05-10.md Abschnitt 10).
  function baueSandsackParallelKette(art,mine,gegner,saat){
    const KO=SANDSACK_PAR_KONF, T=KO.zeitfenster, alleDrei=ghSandsackFlag()===9;
    const st=sandsackParStationen();
    if(alleDrei)st[2]={...st[2], ketteMarke:KO.ketteMarke3,
      ...(KO.ermuedungFaktorKette3>=0?{ermFaktor:KO.ermuedungFaktorKette3}:{}),
      ...(KO.noteKetteMass3>=0?{noteMass:KO.noteKetteMass3}:{})};
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null; u.parStation=null;
      u.parEntsch=null; u.parHaltung=null; u.parOptionKg=null; u.parRolle=null;
      u.parSackKlassen=undefined;
    }
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const wahl=side===0?KO.zuteilungHeim:KO.zuteilungGast;
      const zut=sandsackParZuteilung(u6,wahl===2?"formel":"last");
      const wurf=u6.map((u,platz)=>{ const w=sandsackParWuerfe(saat,side,platz); return (i)=>w[i]??1; });
      const haltung=u6.map(u=>sandsackKetteHaltung(spieler.find(p=>p.n===u.n)));
      const spieler6=[];
      let kg=0, saecke=0, kgm=0, rutscher=0, pausen=0, doppelt=0, haufenRest=0;
      const entsch={normal:0,durch:0,direkt:0,erzwungen:0};
      for(let s=0;s<st.length;s++){
        const idx=u6.map((u,i)=>i).filter(i=>zut[i]===s);
        if(!idx.length)continue;
        const kette=s<2?(KO.ketteMarke>0&&KO.ketteMarke<st[s].d)
          :(alleDrei&&KO.ketteMarke3>0&&KO.ketteMarke3<st[s].d);
        if(!kette){
          for(const i of idx){
            const gs=sandsackParSchicht(u6[i],st[s],wurf[i],T);
            const note=sandsackParNote(gs,st[s]);
            kg+=gs.reduce((a,g)=>a+g.kg,0); saecke+=gs.reduce((a,g)=>a+g.saecke,0);
            kgm+=gs.reduce((a,g)=>a+g.kg*st[s].d,0);
            rutscher+=gs.filter(g=>g.rutscher).length; pausen+=gs.filter(g=>g.pauseDauer>0).length;
            doppelt+=gs.filter(g=>g.doppelt).length;
            spieler6.push({u:u6[i], station:s, note, kg:gs.reduce((a,g)=>a+g.kg,0),
              saecke:gs.reduce((a,g)=>a+g.saecke,0), rutscher:gs.filter(g=>g.rutscher).length,
              pausen:gs.filter(g=>g.pauseDauer>0).length, doppelt:gs.filter(g=>g.doppelt).length,
              entsch:null, haltung:haltung[i], rolle:"spur",
              sackKlassen:[...new Set(gs.flatMap(g=>g.kgListe))].sort((a,b)=>a-b)});
          }
          continue;
        }
        // entscheidModus3 (nur Messung, nur Flag 9): feste Wahl nur fuer die Station-3-Kette.
        const modus3=alleDrei&&s===2&&KO.entscheidModus3>=0?KO.entscheidModus3:undefined;
        const crew=idx.map(i=>({u:u6[i], haltung:haltung[i], wurfVon:wurf[i], ...(modus3!=null?{modus:modus3}:{})}));
        const erg=sandsackKetteSchicht(crew,st[s],T);
        kg+=erg.lieferungen.reduce((a,l)=>a+l.kg,0); saecke+=erg.lieferungen.reduce((a,l)=>a+l.saecke,0);
        haufenRest+=erg.haufenRest;
        // DIAGNOSE "kein toter Knopf": dieselbe Schicht mit denselben Wurfstroemen, einmal je
        // Traeger mit fester Wahl (1 normal, 2 durch, 3 direkt wo moeglich), Partner bleibt KI.
        // Gemessen wird die Silo-Menge der Stationsmannschaft.
        const optKg=crew.map((c,k)=>[1,2,3].map(mo=>sandsackKetteSchicht(crew.map((cc,j)=>j===k?{...cc,modus:mo}:cc),st[s],T)
          .lieferungen.reduce((a,l)=>a+l.kg,0)));
        const kiKg=erg.lieferungen.reduce((a,l)=>a+l.kg,0);
        erg.agenten.forEach((A,k)=>{
          const w=sandsackKetteW(A.legs,T);
          kgm+=w; rutscher+=A.rutscher; pausen+=A.pausen; doppelt+=A.doppelt;
          for(const e of Object.keys(entsch))entsch[e]+=A.entsch[e];
          const mass=sandsackKetteMass(A,T,st[s].noteMass);
          spieler6.push({u:A.u, station:s, note:KO.noteKetteModus===3&&crew.length>1
              ?sandsackKetteNoteKontext(crew,k,st[s],mass):sandsackKetteNote(mass,st[s],crew.length),
            kg:w/st[s].d, saecke:A.legs.reduce((a,l)=>a+l.saecke*l.len*(l.ende<=T?1:0),0)/st[s].d,
            rutscher:A.rutscher, pausen:A.pausen, doppelt:A.doppelt, entsch:{...A.entsch},
            haltung:A.h, rolle:"kette", optionKg:[...optKg[k],kiKg], E:A.E, rastZeit:A.rastZeit,
            pausenZeit:A.pausenZeit,
            sackKlassen:[...new Set(A.legs.flatMap(l=>l.kgListe))].sort((a,b)=>a-b)});
        });
      }
      return {u6, spieler6, kg, saecke, kgm, rutscher, pausen, doppelt, entsch, haufenRest};
    });
    const [A,B]=seitenDaten;
    let sieger=A.kg!==B.kg?(A.kg>B.kg?0:1):(A.saecke!==B.saecke?(A.saecke>B.saecke?0:1):null);
    if(sieger==null)sieger=cypherHash(normalisiereSaat(saat),977)%2;
    for(const S of seitenDaten)for(const x of S.spieler6){
      const u=x.u;
      u.tragenote=x.note==null?null:+x.note.toFixed(2);
      u.summe=x.note==null?0:Math.round(x.note*10);
      u.parStation=x.station+1;
      u.lastKg=Math.round(x.kg); u.lastSaecke=+x.saecke.toFixed(2);
      u.lastRutscher=x.rutscher; u.lastPausen=x.pausen; u.lastDoppelt=x.doppelt;
      u.parEntsch=x.entsch; u.parHaltung={mut:+x.haltung.mut.toFixed(3), team:+x.haltung.team.toFixed(3), pers:x.haltung.pers||null};
      u.parOptionKg=x.optionKg||null; u.parRolle=x.rolle;
      if(alleDrei)u.parSackKlassen=x.sackKlassen;
      u.laufNr=0; u.laufGewonnen=sieger===u.side;
    }
    const lauf={nr:0, sieger, ende:T, endeBeide:T, zeit:[T,T], fertig:[false,false],
      abgeliefertKg:[A.kg,B.kg], saecke:[A.saecke,B.saecke], kgm:[A.kgm,B.kgm], arbeit:[A.saecke,B.saecke],
      rutscher:[A.rutscher,B.rutscher], pausen:[A.pausen,B.pausen], doppelt:[A.doppelt,B.doppelt],
      entsch:[A.entsch,B.entsch], haufenRest:[A.haufenRest,B.haufenRest],
      stationen:seitenDaten.map(S=>S.spieler6.map(x=>({n:x.u.n, station:x.station+1}))),
      traeger:seitenDaten.map(S=>S.spieler6.map(x=>x.u.n))};
    SANDSACK_WEGC={format:"parallel-kette", variante:alleDrei?9:8, zuteilung:"last",
      laeufe:[lauf], seiten:[sieger===0?1:0, sieger===1?1:0],
      sendezeitSim:T, sendezeitBeide:T, abgeliefertKg:[A.kg,B.kg]};
    buehneQueue=[];
  }

  // =====================================================================================
  // WEG C FREI — FREIE STATIONSWAHL NACH AUFFASSUNGSGABE (Flag 10, 05.10., docs/design/
  // gewichtheben-sandsack-wegc-freie-stationswahl-05-10.md). REINE MESSVARIANTE wie 6..9, kein
  // Bild, kein Spielpfad. Flag 6..9 laufen unveraendert durch ihre eigenen Bloecke; nur Flag 10
  // springt hierher (erste Zeile von baueSandsackParallel()).
  //
  // Chris, woertlich: "JEDER SPIELER kann JEDE station betreten! das muss KI basiert sein und
  // auf der auffassungsgabe vom spieler basieren"
  //
  // UMSETZUNG (Annahmen im Dokument, Abschnitt 1):
  //   * Alles wie Flag 9 (drei Ketten, Ablage an der naechsten Station bzw. am Rampenfuss, KI
  //     normal/durch/direkt, Kontext-Inversion), aber die sechs eines Teams laufen in EINER
  //     Ereignis-Simulation ueber alle drei Stationen. Die Kettenlogik ist von "der eine
  //     Partner" auf "alle anderen, die gerade an dieser Station arbeiten" verallgemeinert. Bei
  //     genau zwei je Station ist es dieselbe Rechnung (freiModus 1 = Flag 9, gemessen).
  //   * Startaufstellung wie bisher nach LAST (2/2/2, die Staerksten an Station 3).
  //   * Nach jedem Zyklus (leer zurueck am Stapel) entscheidet jeder: bleiben oder wechseln. Ein
  //     Wechsel kostet den Fussweg zwischen den Stapeln (|d_s - d_s'|, 8 m je Stationsschritt) im
  //     Leertempo. Beladen wechselt niemand: ein Sack verlaesst seine Station nie und behaelt
  //     seine Klasse; wer wechselt, traegt dort die dortige Klasse.
  //   * DIE KI (sandsackFreiWahl): kurze Vorschau (freiHorizont s, ohne Wuerfel) des eigenen
  //     GRENZBEITRAGS je Station = Arbeit der Station mit mir minus ohne mich, Arbeit in Silo-kg-
  //     Aequivalenten (kg x getragene Meter / Stationsstrecke). Wechsel lohnt, wenn der
  //     Grenzbeitrag dort den hiesigen uebersteigt. Das erfasst "wo bringe ich selbst am
  //     meisten" (eigenes Tempo bei dieser Last, eigene Ermuedung, Fussweg) UND "wo werde ich
  //     gebraucht" (einer Kette ohne Abholer hilft ein Dritter; eine Kette, die ich verlasse,
  //     bricht, und mein Partner muss durchpowern).
  //   * AUFFASSUNGSGABE = awareness (Anzeige "Gespuer"). Sie bestimmt, wie GENAU der Spieler den
  //     Grenzbeitrag wahrnimmt (Normalrauschen freiRauschen x (1 - aw/100)) und wie STUR er an
  //     seiner Station klebt (Schwelle freiSchwelle + freiStur x (1 - aw/100)). Das Rauschen
  //     kommt aus einem eigenen Entscheidungs-Strom je Seite und Platz (Falle 17); die Rutscher-
  //     Stroeme aus sandsackParWuerfe() bleiben unberuehrt.
  //   * Spielerwert: Kontext-Inversion wie Flag 8/9, aber ueber die GANZE Mannschaft: der
  //     Referenztraeger (alle fuenf Sub-Skills = v, neutrale Persoenlichkeit, ohne Rutscher)
  //     startet an der Startstation des Spielers und entscheidet selbst, mit DESSEN awareness
  //     und DESSEN Entscheidungs-Strom (freiNoteAw 0). awareness hat in der Gewichtheben-Matrix
  //     das Gewicht 0: Die Auffassungsgabe soll das Mannschaftsergebnis tragen, nicht die
  //     eigene Note (Matrix gesperrt, CLAUDE.md).
  // =====================================================================================
  const sandsackFreiStationen=()=>{
    const KO=SANDSACK_PAR_KONF, st=sandsackParStationen();
    st[2]={...st[2], ketteMarke:KO.ketteMarke3,
      ...(KO.ermuedungFaktorKette3>=0?{ermFaktor:KO.ermuedungFaktorKette3}:{})};
    return st;
  };
  // WERT JE KG je Station in der Waehrung von freiWertung: Silo-kg (1 je kg) oder Arbeitswert
  // (Referenz-50-Sekunden je Sack / kg je Sack, dieselbe Groesse wie `sekJeSack` in
  // baueSandsackParallel()). Gecacht je Konfiguration.
  const sandsackFreiSekCache=new Map();
  function sandsackFreiSekJeKg(st){
    const KO=SANDSACK_PAR_KONF, key=JSON.stringify(KO);
    let w=sandsackFreiSekCache.get(key);
    if(w)return w;
    const T=KO.zeitfenster;
    w=st.map(s=>{ const gs=sandsackParSchicht(sandsackWegCRefProfil(50),s,()=>1,T);
      const n=gs.reduce((a,g)=>a+g.saecke,0); return n?gs[gs.length-1].ablieferung/n/s.kg:0; });
    if(sandsackFreiSekCache.size>32)sandsackFreiSekCache.clear();
    sandsackFreiSekCache.set(key,w);
    return w;
  }
  const sandsackFreiWertJeKg=(st)=>SANDSACK_PAR_KONF.freiWertung===1?sandsackFreiSekJeKg(st):[1,1,1];
  // Fussweg zwischen zwei Stapeln (alle Stapel liegen auf derselben Bahn, d1 - d Meter nach dem
  // Start: 0 / 8 / 16 m).
  const sandsackFreiWeg=(st,s1,s2)=>Math.abs(st[s1].d-st[s2].d);
  // EIGENER ENTSCHEIDUNGS-STROM je Seite und Aufstellungsplatz (Falle 17), unabhaengig von den
  // Rutscher-Wuerfen.
  const SANDSACK_FREI_WUERFE=256;
  function sandsackFreiWuerfe(saat,seite,platz){
    let s=(normalisiereSaat(saat)^(seite===1?0x7F4A7C15:0x1B873593)^Math.imul(platz+1,0x85EBCA6B)^0x46524549)>>>0;
    const z=[];
    for(let i=0;i<SANDSACK_FREI_WUERFE;i++){ s=(s*1664525+1013904223)>>>0; z.push(s/4294967296); }
    return z;
  }
  // team[i] = {u, haltung, wurfVon, entVon, aw, s (Startstation 0..2), frei (Modus oder null =
  // kein Wechsel), modus? (feste Kettenwahl, nur Messung)}.
  function sandsackFreiStart(team){
    const KO=SANDSACK_PAR_KONF;
    const leerEntsch=()=>({normal:0,durch:0,direkt:0,erzwungen:0});
    return {ag:team.map((c,i)=>({i, u:c.u, h:c.haltung||{mut:0.5,team:0.5}, wurfVon:c.wurfVon||(()=>1),
        modus:c.modus!=null?c.modus:null, frei:c.frei!=null?c.frei:null, aw:c.aw!=null?c.aw:50,
        entVon:c.entVon||(()=>0.5), eIdx:0, s:c.s, bereit:false, pfad:c.pfad||[], pfadStart:c.s,
        t:0, E:0, pos:0, zustand:"amStapel", last:null, wIdx:0,
        legs:[], seg:[], pausen:0, pausenZeit:0, rutscher:0, doppelt:0, rastZeit:0, wartZeit:0, walk:null,
        wartetSeit:0, wartetAuf:-1, entsch:leerEntsch(), entschSt:[leerEntsch(),leerEntsch(),leerEntsch()],
        wechsel:[], warten:0,
        schwelle:KO.pauseSchwelle+SANDSACK_PAUSE_SCHWELLE_NERVEN_K*(c.u.NERVEN-50)})),
      haufen:[[],[],[]], lieferungen:[], protokoll:null, entscheidungen:null, verstoesse:0};
  }
  // DIE EREIGNIS-SIMULATION. Dieselben Schritte wie sandsackKetteSchicht() (Rechnung Zeichen fuer
  // Zeichen uebernommen), mit drei Unterschieden: (1) die Station haengt am Traeger (a.s), (2)
  // "Partner" heisst jeder andere an derselben Station, und wer an der Ablage wartet, merkt sich,
  // auf wen (wartetAuf), (3) am Stapel nach einem Zyklus die Stationswahl (nur mitWechsel).
  // Laeuft bis zum ersten Ereignis nach tStop (Schicht: T; Vorschau der KI: a.t + Horizont).
  function sandsackFreiLauf(Z,st,T,tStop,mitWechsel){
    const KO=SANDSACK_PAR_KONF, ag=Z.ag;
    const markeVon=(S)=>S.ketteMarke!=null?S.ketteMarke:KO.ketteMarke;
    const fEVon=(S)=>S.ermFaktor!=null?S.ermFaktor:null;
    // FILM (Stufe 3 des parallelen Formats, 06.10., reine Anzeige): NUR im Hauptlauf von
    // baueSandsackParallelFrei() gesetzt (sandsackFreiSchicht mit protokoll), nie in einer
    // Vorschau der KI und nie in der Kontext-Inversion. `rec` schreibt AUSSCHLIESSLICH in
    // Z.film — jede Rechnung oben und unten bleibt Zeichen fuer Zeichen dieselbe (gemessen:
    // scripts/pruefe-sandsack-wegc-isolation.mjs, Flag 0..10 bit-identisch). Ein Eintrag je
    // Abschnitt eines Traegers: typ (pause/auf/trag/wucht/geh/ablegen/rast/wartet/uebergabe/
    // wechsel), Zeit t0..t1, Station s, Position x0 -> x1 in Metern ab dem eigenen Stapel, E am
    // Ende des Abschnitts (Puste-Ring) und bei Lasten die Sack-Referenz (dieselbe Objekt-
    // Identitaet ueber Ablage und Direktuebergabe hinweg, fuer den Beitrag je Spieler).
    const F=Z.film||null;
    const rec=(a,typ,t0,t1,x0,x1,o)=>{ F.spuren[a.i].push({typ,t0,t1,s:a.s,x0,x1,E:a.E,...(o||{})}); };
    const pause=(a)=>{
      if(a.E<a.schwelle)return;
      const ziel=Math.max(0,a.schwelle-SANDSACK_PAUSE_ZIEL_ABSTAND);
      const rate=SANDSACK_PAUSE_RATE_BASIS+SANDSACK_PAUSE_RATE_ERHOLUNG_K*a.u.ERHOLUNG/100;
      const d=(a.E-ziel)/rate; a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=ziel; a.pausen++; a.pausenZeit+=d;
      if(F)rec(a,"pause",a.t-d,a.t,a.pos,a.pos,{kg:a.last?a.last.kg:0, saecke:a.last?a.last.saecke:0, sack:a.last||null});
    };
    const ruhe=(a,sek)=>{ if(sek>0){ a.E=Math.max(0,a.E-sandsackKetteRuheRate(a.u)*sek); } };
    const warte=(a,bis)=>{ const sek=Math.max(0,Math.min(bis,T)-Math.min(a.wartetSeit,T)); ruhe(a,bis-a.wartetSeit); a.wartZeit+=sek; };
    const gehe=(a,len)=>{ const d=len/sandsackKetteVLeer(a.u,a.E); a.seg.push({start:a.t, ende:a.t+d}); a.t+=d; a.E=Math.max(0,a.E-sandsackKetteRegen(a.u,len)); };
    const leg=(a,von,bis,mitWurf)=>{
      const S=st[a.s], D=S.d, fE=fEVon(S);
      const len=bis-von; if(len<=1e-9)return;
      const L=a.last, start=a.t, {K,Kf}=sandsackKetteKap(a.u), r=L.kg/K, rf=L.kg/Kf;
      let dauer=len/sandsackKetteVLast(a.u,L.kg,a.E), rut=false, rutZeit=0;
      if(mitWurf){
        const p=Math.min(SANDSACK_RUTSCHER_MAX,Math.max(SANDSACK_RUTSCHER_MIN,
          SANDSACK_RUTSCHER_BASIS+SANDSACK_RUTSCHER_RF_K*Math.max(0,rf-SANDSACK_RUTSCHER_RF_SCHWELLE)
          +SANDSACK_RUTSCHER_E_K*Math.pow(a.E/100,2)-KO.rutscherTechnikK*(a.u.TECHNIK-50)/50))*len/D;
        if(a.wurfVon(a.wIdx++)<p){
          rut=true; a.rutscher++;
          // (zuerst ausgerechnet, dann addiert: dieselbe Gleitkomma-Rechnung wie vorher
          // `dauer+=(…)*(…)`, der Film braucht den Zeitverlust des Rutschers einzeln)
          rutZeit=(SANDSACK_RUTSCHER_ZEIT_BASIS+SANDSACK_RUTSCHER_ZEIT_R_K*r)*(SANDSACK_RUTSCHER_NERVEN_BASIS-SANDSACK_RUTSCHER_NERVEN_K*a.u.NERVEN/100);
          dauer+=rutZeit;
        }
      }
      a.E=Math.max(0,a.E+sandsackKetteDE(a.u,L.kg,len,fE)+(rut?SANDSACK_RUTSCHER_E_ZUSCHLAG:0));
      a.t+=dauer;
      a.seg.push({start, ende:a.t});
      // ISOLATION: der Sack gehoert zu der Station, an der er aufgehoben wurde, und hat deren
      // Klasse. Strukturell garantiert (Wechsel nur leer), hier trotzdem gezaehlt.
      if(L.s!==a.s||L.kgListe.some(k=>k!==S.kg))Z.verstoesse++;
      a.legs.push({kg:L.kg, saecke:L.saecke, kgListe:L.kgListe, len, start, ende:a.t, rutscher:rut, s:a.s});
      if(F)rec(a,"trag",start,a.t,von,bis,{kg:L.kg, saecke:L.saecke, sack:L, rut, rutZeit, len, D, mitWurf});
    };
    const liefere=(a)=>{
      const S=st[a.s], D=S.d, m=markeVon(S), hatAblage=m>0&&m<D;
      const L=a.last, r=L.kg/sandsackKetteKap(a.u).K;
      const tW=a.t;
      a.t+=S.kante?SANDSACK_KANTE_WUCHT_BASIS+SANDSACK_KANTE_WUCHT_R_K*Math.max(0,r-0.5):0;
      Z.lieferungen.push({kg:L.kg, saecke:L.saecke, ablieferung:a.t, u:a.u, s:a.s, quelle:L.s, kgListe:L.kgListe});
      if(F)rec(a,"wucht",tW,a.t,D,D,{kg:L.kg, saecke:L.saecke, sack:L});
      a.last=null; a.pos=D;
      if(hatAblage){ const v=sandsackKetteVLeer(a.u,a.E); a.walk={t0:a.t,E0:a.E,v}; a.zustand="zurueck"; a.t+=(D-m)/v; }
      else { const tG=a.t; gehe(a,D); if(F)rec(a,"geh",tG,a.t,D,0); a.pos=0; a.zustand="amStapel"; a.bereit=true; }
    };
    const nimmVomHaufen=(a)=>{
      const m=markeVon(st[a.s]);
      const h=Z.haufen[a.s].shift();
      const tVor=a.t;
      a.t=Math.max(a.t,h.bereit);
      if(F&&a.t>tVor)rec(a,"wartet",tVor,a.t,m,m);
      pause(a);
      a.last=h.last;
      const tA=a.t;
      a.t+=0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K;
      if(F){ if(h.film)h.film.t1=tA; rec(a,"auf",tA,a.t,m,m,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last, vomBoden:true}); }
      a.pos=m; a.zustand="traegtAb";
    };
    const zumStapel=(a,von)=>{ const tG=a.t; gehe(a,von); if(F)rec(a,"geh",tG,a.t,von,0); a.pos=0; a.zustand="amStapel"; a.bereit=true; };
    // Wer auf einen anderen gewartet hat: der Warte-Abschnitt endet jetzt (nur Film).
    const warteEnde=(y,bis)=>{ if(F&&bis>y.wartetSeit)rec(y,"wartet",y.wartetSeit,bis,y.pos,y.pos,{auf:y.wartetAuf}); };
    const andere=(a)=>ag.filter(x=>x!==a&&x.s===a.s);
    const wartetAufA=(a)=>{ for(const x of ag)if(x.zustand==="wartet"&&x.wartetAuf===a.i&&x.s===a.s)return x; return null; };
    for(let guard=0;guard<40000;guard++){
      let a=null;
      for(const x of ag)if(x.zustand!=="wartet"&&(!a||x.t<a.t))a=x;
      if(!a||a.t>tStop)break;
      const S=st[a.s], D=S.d, m=markeVon(S), fE=fEVon(S), hatAblage=m>0&&m<D, haufen=Z.haufen[a.s];
      if(a.zustand==="amStapel"){
        if(a.bereit){
          a.bereit=false;
          if(mitWechsel&&a.frei!=null){
            const ziel=sandsackFreiWahl(Z,st,T,a);
            if(ziel!==a.s){
              const von=a.s, tLos=a.t;
              // Wer auf a gewartet hat (freiWarten), geht jetzt doch zum Stapel.
              for(const y of ag)if(y.zustand==="wartet"&&y.wartetAuf===a.i){
                warte(y,a.t); warteEnde(y,a.t); y.t=a.t; y.wartetAuf=-1; zumStapel(y,markeVon(st[y.s]));
              }
              gehe(a,sandsackFreiWeg(st,von,ziel));
              a.s=ziel;
              a.wechsel.push({t:tLos, ankunft:a.t, von, nach:ziel});
              if(F)rec(a,"wechsel",tLos,a.t,0,0,{s:von, nach:ziel});
              continue;
            }
          }
        }
        pause(a);
        let kgListe=[S.kg];
        if(S.doppelnErlaubt&&KO.doppeln){
          const {Kf}=sandsackKetteKap(a.u);
          if(2*S.kg/Kf<=KO.doppelnSchwelle+KO.doppelnAnsageK*(a.u.ANSAGE-50)){ kgListe=[S.kg,S.kg]; a.doppelt++; }
        }
        const kg=kgListe.reduce((x,y)=>x+y,0);
        a.last={kg, saecke:kgListe.length, kgListe, s:a.s};
        const tA=a.t;
        a.t+=0.5+0.6*kg/sandsackKetteKap(a.u).K;
        if(F)rec(a,"auf",tA,a.t,0,0,{kg, saecke:kgListe.length, sack:a.last});
        if(hatAblage){ leg(a,0,m,true); a.pos=m; a.zustand="anAblage"; }
        else { leg(a,0,D,true); liefere(a); }
      }else if(a.zustand==="anAblage"){
        const t0=a.t, W=wartetAufA(a);
        // Direktuebergabe an den, der auf a wartet, sonst an den, der gerade vom Silo kommt und
        // binnen ketteFenster an der Ablage waere (der fruehste). Bei zwei je Station ist das
        // genau der Partner aus sandsackKetteSchicht().
        let P=null;
        if(W&&W.E<W.schwelle)P=W;
        else for(const x of andere(a))
          if(x.zustand==="zurueck"&&x.E<x.schwelle&&x.t-t0<=KO.ketteFenster&&(!P||x.t<P.t))P=x;
        const direktMoeglich=!!P;
        const nimmtAb=andere(a).some(x=>x.zustand==="wartet"||x.zustand==="zurueck"||x.zustand==="traegtAb")
          &&(!KO.ablagePlaetze||haufen.length<KO.ablagePlaetze);
        const wahl=sandsackKetteWahl(a,{direktMoeglich, nimmtAb, haufen:haufen.length,
          dELeg:sandsackKetteDE(a.u,a.last.kg,D-m,fE)});
        a.entsch[wahl]++; a.entschSt[a.s][wahl]++;
        if(Z.protokoll)Z.protokoll.push({i:a.i, s:a.s, t:t0, wahl, E:a.E, schwelle:a.schwelle, haufen:haufen.length, direktMoeglich});
        if(F)F.entsch.push({i:a.i, s:a.s, t:t0, wahl, an:wahl==="direkt"?P.i:(wahl==="normal"&&W?W.i:-1), kg:a.last.kg});
        if(wahl==="normal"){
          const tL=a.t;
          a.t+=KO.ablegenK*(0.5+0.6*a.last.kg/sandsackKetteKap(a.u).K);
          if(F)rec(a,"ablegen",tL,a.t,m,m,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last});
          const hf=F?{s:a.s, kg:a.last.kg, saecke:a.last.saecke, x:m, t0:a.t, t1:Infinity, von:a.i}:null;
          if(hf)F.haufen.push(hf);
          haufen.push({last:a.last, bereit:a.t, ...(hf?{film:hf}:{})}); a.last=null;
          a.E=Math.max(0,a.E-sandsackKetteRastRate(a.u)*KO.rastSek); a.rastZeit+=Math.max(0,Math.min(a.t+KO.rastSek,T)-Math.min(a.t,T)); a.t+=KO.rastSek;
          if(F)rec(a,"rast",a.t-KO.rastSek,a.t,m,m);
          zumStapel(a,m);
          if(W){ warte(W,haufen[0].bereit); W.t=W.wartetSeit; W.wartetAuf=-1; nimmVomHaufen(W); }
        }else if(wahl==="direkt"){
          let x=m;
          if(P.zustand==="zurueck"){
            const vA=sandsackKetteVLast(a.u,a.last.kg,a.E), gap=(P.t-t0)*P.walk.v, tau=gap/(vA+P.walk.v);
            x=m+vA*tau;
            leg(a,m,x,false);
            P.seg.push({start:P.walk.t0, ende:t0+tau});
            P.E=Math.max(0,P.walk.E0-sandsackKetteRegen(P.u,D-x));
            if(F)rec(P,"geh",P.walk.t0,t0+tau,D,x);
          }else{
            warte(P,t0);
            warteEnde(P,t0);
          }
          const tUeb=a.t+SANDSACK_WECHSEL_SEK;
          if(F){ rec(a,"uebergabe",a.t,tUeb,x,x,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last, rolle:"gibt", an:P.i});
            rec(P,"uebergabe",a.t,tUeb,x,x,{kg:a.last.kg, saecke:a.last.saecke, sack:a.last, rolle:"nimmt", von:a.i}); }
          P.last=a.last; P.pos=x; P.t=tUeb; P.zustand="traegtAb"; P.walk=null; P.wartetAuf=-1;
          a.last=null; a.t=tUeb;
          zumStapel(a,x);
        }else{ // durch / erzwungen
          if(W){ warte(W,t0); warteEnde(W,t0); W.t=t0; W.wartetAuf=-1; zumStapel(W,m); }
          pause(a);
          leg(a,m,D,true); liefere(a);
        }
      }else if(a.zustand==="traegtAb"){
        pause(a);
        leg(a,a.pos,D,true); liefere(a);
      }else if(a.zustand==="zurueck"){
        a.E=Math.max(0,a.walk.E0-sandsackKetteRegen(a.u,D-m)); a.seg.push({start:a.walk.t0, ende:a.t});
        if(F)rec(a,"geh",a.walk.t0,a.t,D,m);
        a.walk=null; a.pos=m;
        if(haufen.length)nimmVomHaufen(a);
        else{
          let Q=null;
          for(const x of andere(a))
            if(x.zustand==="anAblage"&&x.t-a.t<=KO.ketteFenster&&!wartetAufA(x)&&(!Q||x.t<Q.t))Q=x;
          if(Q&&a.E<a.schwelle){ a.zustand="wartet"; a.wartetSeit=a.t; a.wartetAuf=Q.i; a.t=Infinity; }
          else{
            // FLAG 10, freiWarten: kommt bald ein Beladener (am Stapel oder auf dem Weg zur
            // Ablage, noch von niemandem erwartet), waegt a ab, ob er wartet.
            let R=null;
            if(mitWechsel&&KO.freiWarten&&a.frei!=null&&a.E<a.schwelle)
              for(const x of andere(a))
                if((x.zustand==="amStapel"||x.zustand==="anAblage")&&!wartetAufA(x)&&(!R||x.t<R.t))R=x;
            if(R&&sandsackFreiWarteWahl(Z,st,T,a,R)){ a.zustand="wartet"; a.wartetSeit=a.t; a.wartetAuf=R.i; a.t=Infinity; a.warten++; }
            else zumStapel(a,m);
          }
        }
      }
    }
    // FILM: was bei der Schlusshupe noch offen ist (Rueckweg vom Silo, Warten an der Ablage).
    if(F)for(const a of ag){
      if(a.zustand==="zurueck"&&a.walk){ const S=st[a.s]; rec(a,"geh",a.walk.t0,a.t,S.d,markeVon(S)); }
      else if(a.zustand==="wartet")rec(a,"wartet",a.wartetSeit,Infinity,a.pos,a.pos,{auf:a.wartetAuf});
    }
    return Z;
  }
  function sandsackFreiSchicht(team,st,T,protokoll){
    const Z=sandsackFreiStart(team);
    // FILM (Stufe 3, reine Anzeige) nur im Hauptlauf — derselbe Schalter wie das Protokoll.
    if(protokoll){ Z.protokoll=[]; Z.entscheidungen=[]; Z.warteEntscheidungen=[];
      Z.film={spuren:Z.ag.map(()=>[]), haufen:[], entsch:[]}; }
    sandsackFreiLauf(Z,st,T,T,true);
    return {agenten:Z.ag, lieferungen:Z.lieferungen.filter(l=>l.ablieferung<=T), protokoll:Z.protokoll,
      entscheidungen:Z.entscheidungen, warteEntscheidungen:Z.warteEntscheidungen, haufenRest:Z.haufen.reduce((s,h)=>s+h.length,0), verstoesse:Z.verstoesse,
      film:Z.film||null};
  }
  // VORSCHAU DER KI: Arbeit (Silo-kg-Aequivalente) an Station x von jetzt (a.t) bis tEnd, mit
  // oder ohne Traeger a, alle anderen dort im jetzigen Zustand, ohne Wuerfel, ohne weitere
  // Wechsel. Mit a an einer anderen Station: a kommt erst nach dem Fussweg dort an.
  function sandsackFreiVorschau(Z,st,T,a,x,mitA,tEnd,aufbau){
    const leer=()=>({normal:0,durch:0,direkt:0,erzwungen:0});
    const kl=(y)=>({...y, wurfVon:()=>1, legs:[], seg:[], walk:y.walk?{...y.walk}:null, entsch:leer(),
      entschSt:[leer(),leer(),leer()], wechsel:[], frei:null, bereit:false});
    const ag=[];
    for(const y of Z.ag)if(y!==a&&y.s===x)ag.push(kl(y));
    if(mitA&&aufbau){ const c=kl(a); aufbau(c); ag.push(c); }
    else if(mitA){
      const c=kl(a);
      if(x!==a.s){
        const len=sandsackFreiWeg(st,a.s,x);
        c.t+=len/sandsackKetteVLeer(c.u,c.E); c.E=Math.max(0,c.E-sandsackKetteRegen(c.u,len)); c.s=x;
      }
      ag.push(c);
    }
    if(!ag.length)return 0;
    const V={ag, haufen:[0,1,2].map(j=>j===x?Z.haufen[x].slice():[]), lieferungen:[], protokoll:null,
      entscheidungen:null, verstoesse:0};
    sandsackFreiLauf(V,st,T,tEnd,false);
    const t0=a.t, D=st[x].d, wk=sandsackFreiWertJeKg(st)[x];
    let w=0;
    for(const y of ag)for(const l of y.legs){
      const lo=Math.max(l.start,t0), hi=Math.min(l.ende,tEnd);
      if(hi<=lo)continue;
      w+=wk*l.kg*l.len/D*(l.ende>l.start?(hi-lo)/(l.ende-l.start):1);
    }
    return w;
  }
  // DIE STATIONSWAHL. Rueckgabe: Zielstation (a.s = bleiben).
  //   a.frei 0  KI nach awareness: wahrgenommener Vorteil = delta + Rauschen - Schwelle, das
  //             Maximum gewinnt, wenn es > 0 ist.
  //          2  zufaellig gleichverteilt unter den drei Stationen (schlechtester Fall)
  //          3  zufaellig: mit freiZufallRate wechseln, Ziel gleichverteilt unter den zwei anderen
  //          4  perfekt: delta ohne Rauschen und ohne Sturheit (nur freiSchwelle)
  // delta[x] = Grenzbeitrag an x minus Grenzbeitrag hier (Vorschau, s.o.). Bei Protokoll wird je
  // Entscheidung auch die Orakel-Wahl (perfekt) und das Bedauern (delta Orakel - delta Wahl)
  // notiert — damit laesst sich messen, ob hohe awareness wirklich besser entscheidet.
  function sandsackFreiWahl(Z,st,T,a){
    const KO=SANDSACK_PAR_KONF, r=()=>a.entVon(a.eIdx++);
    // freiNoteRef 1 (nur Referenztraeger der Kontext-Inversion): dorthin, wo der Spieler zu
    // dieser Zeit war (bei einem Wechsel unterwegs: sein Ziel). Keine Formatregeln, denn die
    // Referenz steht an der Stelle des Spielers, der sie schon eingehalten hat.
    if(a.frei===5){ let z=a.pfadStart; for(const w of a.pfad)if(w.t<=a.t)z=w.nach; return z; }
    // FORMATREGELN (gelten fuer KI UND Zufall): der Letzte an einer Station geht nicht weg
    // (freiMinBesetzung), und eine volle Station nimmt niemanden mehr auf (freiPlaetze; wer
    // gerade dorthin unterwegs ist, zaehlt schon mit).
    const kopf=[0,0,0];
    for(const y of Z.ag)kopf[y.s]++;
    if(KO.freiMinBesetzung>=1&&kopf[a.s]<=KO.freiMinBesetzung)return a.s;
    const offen=(x)=>x!==a.s&&(!KO.freiPlaetze||kopf[x]<KO.freiPlaetze)
      &&(!(KO.freiRMax>0)||st[x].kg/sandsackKetteKap(a.u).K<=KO.freiRMax);
    const ziele=[0,1,2].filter(offen);
    if(!ziele.length)return a.s;
    const braucheDelta=a.frei===0||a.frei===4||!!Z.entscheidungen;
    const delta=[0,0,0];
    if(braucheDelta){
      const tEnd=Math.min(T,a.t+KO.freiHorizont);
      const hier=sandsackFreiVorschau(Z,st,T,a,a.s,true,tEnd)-sandsackFreiVorschau(Z,st,T,a,a.s,false,tEnd);
      // EINHEITENFREI: Vorteil als Anteil dessen, was ein Referenztraeger der Stufe 50 an MEINER
      // Station im Vorschaufenster schafft (in der Waehrung von freiWertung). Rauschen und
      // Schwellen gelten damit fuer Silo-kg und Arbeitswert gleich.
      const basis=Math.max(1e-6,(tEnd-a.t)*sandsackFreiWertJeKg(st)[a.s]/Math.max(1e-9,sandsackFreiSekJeKg(st)[a.s]));
      for(const x of ziele)
        delta[x]=(sandsackFreiVorschau(Z,st,T,a,x,true,tEnd)-sandsackFreiVorschau(Z,st,T,a,x,false,tEnd)-hier)/basis;
    }
    let orakel=a.s, obest=0;
    for(const x of ziele)if(delta[x]-KO.freiSchwelle>obest){ obest=delta[x]-KO.freiSchwelle; orakel=x; }
    let ziel=a.s;
    if(a.frei===2){ const w=[a.s,...ziele]; ziel=w[Math.min(w.length-1,Math.floor(r()*w.length))]; }
    else if(a.frei===3){ const u1=r(), u2=r(); if(u1<KO.freiZufallRate)ziel=ziele[Math.min(ziele.length-1,Math.floor(u2*ziele.length))]; }
    else{
      const perfekt=a.frei===4, aw=Math.max(0,Math.min(100,a.aw))/100;
      const sig=perfekt?0:KO.freiRauschen*(1-aw), thr=KO.freiSchwelle+(perfekt?0:KO.freiStur*(1-aw));
      let best=0;
      for(const x of ziele){
        const u1=Math.max(1e-12,r()), u2=r(), z=Math.sqrt(-2*Math.log(u1))*Math.cos(2*Math.PI*u2);
        const p=delta[x]+sig*z-thr;
        if(p>best){ best=p; ziel=x; }
      }
    }
    if(Z.entscheidungen)Z.entscheidungen.push({i:a.i, t:a.t, s:a.s, ziel, orakel, delta:delta.slice(),
      aw:a.aw, bedauern:delta[orakel]-delta[ziel]});
    return ziel;
  }
  // WARTEN AM UEBERGABEPUNKT (freiWarten 1): Vorschau der eigenen Station mit a wartend auf R
  // gegen a zurueck zum Stapel, dieselbe Einheit, dasselbe Rauschen, dieselbe Sturheit wie die
  // Stationswahl (die Gewohnheit ist "zurueck zum Stapel"). Rueckgabe true = warten.
  function sandsackFreiWarteWahl(Z,st,T,a,R){
    const KO=SANDSACK_PAR_KONF, r=()=>a.entVon(a.eIdx++);
    const tEnd=Math.min(T,a.t+KO.freiHorizont), m=st[a.s].ketteMarke!=null?st[a.s].ketteMarke:KO.ketteMarke;
    const vWarte=sandsackFreiVorschau(Z,st,T,a,a.s,true,tEnd,(c)=>{ c.zustand="wartet"; c.wartetSeit=a.t; c.wartetAuf=R.i; c.t=Infinity; });
    const vGehe=sandsackFreiVorschau(Z,st,T,a,a.s,true,tEnd,(c)=>{
      c.t+=m/sandsackKetteVLeer(c.u,c.E); c.E=Math.max(0,c.E-sandsackKetteRegen(c.u,m)); c.pos=0; c.zustand="amStapel"; });
    const basis=Math.max(1e-6,(tEnd-a.t)*sandsackFreiWertJeKg(st)[a.s]/Math.max(1e-9,sandsackFreiSekJeKg(st)[a.s]));
    const d=(vWarte-vGehe)/basis;
    const u1=Math.max(1e-12,r()), u2=r(), z=Math.sqrt(-2*Math.log(u1))*Math.cos(2*Math.PI*u2);
    if(a.frei===2||a.frei===3)return u1<0.5;
    const perfekt=a.frei===4, aw=Math.max(0,Math.min(100,a.aw))/100;
    const sig=perfekt?0:KO.freiRauschen*(1-aw), thr=KO.freiSchwelle+(perfekt?0:KO.freiStur*(1-aw));
    if(Z.warteEntscheidungen)Z.warteEntscheidungen.push({i:a.i, d, aw:a.aw});
    return d+sig*z-thr>0;
  }
  // DAS MASS DER NOTE (freiNoteMass): Arbeit je Bewegungssekunde wie sandsackKetteMass() mit
  // noteKetteModus >= 2, die Arbeit aber je Teilstrecke in der Waehrung der Station.
  function sandsackFreiMass(A,T,st){
    if(SANDSACK_PAR_KONF.freiNoteMass!==1)return sandsackKetteMass(A,T);
    const sek=sandsackFreiSekJeKg(st);
    const w=A.legs.reduce((s,l)=>s+sek[l.s]*l.kg*l.len/st[l.s].d*
      (l.ende<=T?1:(l.start>=T?0:(T-l.start)/(l.ende-l.start))),0);
    return w/Math.max(1,A.seg.reduce((s,g)=>s+Math.max(0,Math.min(g.ende,T)-Math.min(g.start,T)),0));
  }
  // KONTEXT-INVERSION UEBER DIE MANNSCHAFT: wie sandsackKetteNoteKontext(), nur dass der
  // Referenztraeger in der ganzen Mannschaft steht (Startstation des Spielers) und selbst
  // die Stationen waehlt. freiNoteAw 0: mit der awareness des Spielers, 1: mit awareness 50.
  function sandsackFreiNoteKontext(team,k,st,mass,pfad){
    const KO=SANDSACK_PAR_KONF, T=KO.zeitfenster, tab=[], schritt=Math.max(1,KO.freiNoteSchritt);
    const folgt=KO.freiNoteRef===1&&team[k].frei!=null;
    for(let v=0;v<=100+1e-9;v+=schritt){
      const t2=team.map((c,j)=>j===k?{...c, u:sandsackWegCRefProfil(v), haltung:{mut:0.5,team:0.5}, wurfVon:()=>1,
          aw:KO.freiNoteAw===1?50:c.aw, ...(folgt?{frei:5, pfad:pfad||[]}:{})}
        :{...c, wurfVon:()=>1});
      tab.push({v, w:sandsackFreiMass(sandsackFreiSchicht(t2,st,T,false).agenten[k],T,st)});
    }
    for(let i=1;i<tab.length;i++)tab[i].w=Math.max(tab[i].w,tab[i-1].w);
    if(mass<=tab[0].w)return 0;
    if(mass>=tab[tab.length-1].w)return tab[tab.length-1].v;
    for(let i=0;i<tab.length-1;i++){
      const a=tab[i], b=tab[i+1];
      if(mass>=a.w&&mass<=b.w)return b.w>a.w?a.v+(b.v-a.v)*(mass-a.w)/(b.w-a.w):a.v;
    }
    return tab[tab.length-1].v;
  }
  // Zeit je Station in der Schicht (Index 3 = unterwegs zwischen zwei Stapeln).
  function sandsackFreiStationZeit(A,start,T){
    const z=[0,0,0,0];
    let s=start, t=0;
    for(const w of A.wechsel){
      const t1=Math.min(w.t,T), t2=Math.min(w.ankunft,T);
      z[s]+=Math.max(0,t1-t); z[3]+=Math.max(0,t2-t1); s=w.nach; t=t2;
    }
    z[s]+=Math.max(0,T-t);
    return z;
  }
  function baueSandsackParallelFrei(art,mine,gegner,saat){
    const KO=SANDSACK_PAR_KONF, T=KO.zeitfenster, st=sandsackFreiStationen();
    const freiVon=(side)=>{ const m=side===0?KO.freiModusHeim:KO.freiModusGast; const mo=m>=0?m:KO.freiModus; return mo===1?null:mo; };
    for(const u of TEILNEHMER){
      u.runden=[]; u.summe=0; u.aktuell=-1;
      u.lastKg=0; u.lastSaecke=0; u.lastRutscher=0; u.lastPausen=0; u.lastDoppelt=0;
      u.laufNr=null; u.laufGewonnen=false; u.tragenote=null; u.parStation=null;
      u.parEntsch=null; u.parHaltung=null; u.parOptionKg=null; u.parRolle=null;
      u.parSackKlassen=undefined; u.parFrei=undefined;
    }
    const awVon=(u)=>{
      const seitenFest=u.side===0?KO.freiAwHeim:KO.freiAwGast;
      if(seitenFest>=0)return seitenFest;
      return KO.freiAwFest>=0?KO.freiAwFest:Math.max(0,Math.min(100,Number(u.attr&&u.attr.awareness)||0));
    };
    const seitenDaten=[mine,gegner].map((spieler,side)=>{
      const u6=spieler.map(p=>TEILNEHMER.find(x=>x.side===side&&x.n===p.n)).filter(Boolean);
      const wahl=side===0?KO.zuteilungHeim:KO.zuteilungGast;
      const zut=sandsackParZuteilung(u6,wahl===2?"formel":"last");
      const team=u6.map((u,i)=>{
        const w=sandsackParWuerfe(saat,side,i), e=sandsackFreiWuerfe(saat,side,i);
        return {u, haltung:sandsackKetteHaltung(spieler.find(p=>p.n===u.n)), wurfVon:(j)=>w[j]??1,
          entVon:(j)=>e[j]??0.5, aw:awVon(u), s:zut[i], frei:freiVon(side)};
      });
      const erg=sandsackFreiSchicht(team,st,T,true);
      const kgVon=(e)=>e.lieferungen.reduce((a,l)=>a+l.kg,0);
      const kg=kgVon(erg), saecke=erg.lieferungen.reduce((a,l)=>a+l.saecke,0);
      // Arbeitswert (immer berechnet; Mannschaftswertung nur bei freiWertung 1) und kg je Station
      const sekJeKg=sandsackFreiSekJeKg(st);
      const arbeit=erg.lieferungen.reduce((a,l)=>a+l.kg*sekJeKg[l.s],0);
      const kgJeStation=[0,1,2].map(j=>erg.lieferungen.filter(l=>l.s===j).reduce((a,l)=>a+l.kg,0));
      // DIAGNOSE "kein toter Knopf" wie Flag 8/9: ein Traeger mit fester Kettenwahl (1 normal,
      // 2 durch, 3 direkt wo moeglich), alle anderen KI, gleiche Wuerfe; Silo-kg der MANNSCHAFT.
      const optKg=KO.freiOhneNote?team.map(()=>[0,0,0]):team.map((c,k)=>[1,2,3].map(mo=>kgVon(sandsackFreiSchicht(team.map((cc,j)=>j===k?{...cc,modus:mo}:cc),st,T,false))));
      const entsch={normal:0,durch:0,direkt:0,erzwungen:0};
      let kgm=0, rutscher=0, pausen=0, doppelt=0, wechsel=0;
      const spieler6=erg.agenten.map((A,k)=>{
        const w=sandsackKetteW(A.legs,T);
        kgm+=w; rutscher+=A.rutscher; pausen+=A.pausen; doppelt+=A.doppelt; wechsel+=A.wechsel.length;
        for(const x of Object.keys(entsch))entsch[x]+=A.entsch[x];
        const mass=sandsackFreiMass(A,T,st);
        const anteil=(l)=>l.ende<=T?1:(l.start>=T?0:(T-l.start)/(l.ende-l.start));
        const ents=(erg.entscheidungen||[]).filter(x=>x.i===k);
        const klassen={1:[],2:[],3:[]};
        for(const l of A.legs)for(const kgS of l.kgListe)if(!klassen[l.s+1].includes(kgS))klassen[l.s+1].push(kgS);
        return {u:A.u, station:team[k].s, note:KO.freiOhneNote?null:sandsackFreiNoteKontext(team,k,st,mass,A.wechsel),
          kg:A.legs.reduce((a,l)=>a+l.kg*l.len*anteil(l)/st[l.s].d,0),
          saecke:A.legs.reduce((a,l)=>a+l.saecke*l.len*(l.ende<=T?1:0)/st[l.s].d,0),
          rutscher:A.rutscher, pausen:A.pausen, doppelt:A.doppelt, entsch:{...A.entsch}, haltung:A.h,
          optionKg:[...optKg[k],kg],
          frei:{aw:team[k].aw, wechsel:A.wechsel.length,
            pfad:A.wechsel.map(x=>[x.von+1,x.nach+1,+x.t.toFixed(1)]),
            zeit:sandsackFreiStationZeit(A,team[k].s,T).map(x=>+x.toFixed(1)),
            entschSt:A.entschSt.map(x=>({...x})),
            entscheidungen:ents.length, bedauern:ents.length?+(ents.reduce((a,x)=>a+x.bedauern,0)/ents.length).toFixed(4):0,
            orakelTreffer:ents.filter(x=>x.ziel===x.orakel).length,
            orakelWechsel:ents.filter(x=>x.orakel!==x.s).length, warten:A.warten,
            klassen}};
      });
      return {u6, spieler6, kg, saecke, arbeit, kgJeStation, kgm, rutscher, pausen, doppelt, entsch, wechsel,
        haufenRest:erg.haufenRest, verstoesse:erg.verstoesse,
        quelleOk:erg.lieferungen.every(l=>l.quelle===l.s&&l.kgListe.every(x=>x===st[l.s].kg)),
        // nur fuer SANDSACK_PAR_FILM (Stufe 3, Anzeige) — geht in keine Wertung
        film:erg.film, filmTeam:team, filmAgenten:erg.agenten, filmLieferungen:erg.lieferungen};
    });
    const [A,B]=seitenDaten;
    // Mannschaft: freiWertung 0 mehr Silo-kg (dann Saecke), 1 mehr Arbeitswert (dann Silo-kg).
    let sieger=KO.freiWertung===1
      ?(A.arbeit!==B.arbeit?(A.arbeit>B.arbeit?0:1):(A.kg!==B.kg?(A.kg>B.kg?0:1):null))
      :(A.kg!==B.kg?(A.kg>B.kg?0:1):(A.saecke!==B.saecke?(A.saecke>B.saecke?0:1):null));
    if(sieger==null)sieger=cypherHash(normalisiereSaat(saat),977)%2;
    for(const S of seitenDaten)for(const x of S.spieler6){
      const u=x.u;
      u.tragenote=x.note==null?null:+x.note.toFixed(2);
      u.summe=x.note==null?0:Math.round(x.note*10);
      u.parStation=x.station+1;
      u.lastKg=Math.round(x.kg); u.lastSaecke=+x.saecke.toFixed(2);
      u.lastRutscher=x.rutscher; u.lastPausen=x.pausen; u.lastDoppelt=x.doppelt;
      u.parEntsch=x.entsch; u.parHaltung={mut:+x.haltung.mut.toFixed(3), team:+x.haltung.team.toFixed(3), pers:x.haltung.pers||null};
      u.parOptionKg=x.optionKg; u.parRolle="kette"; u.parFrei=x.frei;
      u.laufNr=0; u.laufGewonnen=sieger===u.side;
    }
    const lauf={nr:0, sieger, ende:T, endeBeide:T, zeit:[T,T], fertig:[false,false],
      abgeliefertKg:[A.kg,B.kg], saecke:[A.saecke,B.saecke], kgm:[A.kgm,B.kgm], arbeit:[A.arbeit,B.arbeit],
      kgJeStation:[A.kgJeStation,B.kgJeStation], wertung:KO.freiWertung===1?"arbeitswert":"silo-kg",
      rutscher:[A.rutscher,B.rutscher], pausen:[A.pausen,B.pausen], doppelt:[A.doppelt,B.doppelt],
      entsch:[A.entsch,B.entsch], haufenRest:[A.haufenRest,B.haufenRest],
      wechsel:[A.wechsel,B.wechsel], verstoesse:[A.verstoesse,B.verstoesse], quelleOk:[A.quelleOk,B.quelleOk],
      stationen:seitenDaten.map(S=>S.spieler6.map(x=>({n:x.u.n, station:x.station+1}))),
      traeger:seitenDaten.map(S=>S.spieler6.map(x=>x.u.n))};
    SANDSACK_WEGC={format:"parallel-frei", variante:10, zuteilung:"last", freiModus:KO.freiModus,
      laeufe:[lauf], seiten:[sieger===0?1:0, sieger===1?1:0],
      sendezeitSim:T, sendezeitBeide:T, abgeliefertKg:[A.kg,B.kg]};
    // STUFE 3 (Sichtbarkeit, 06.10.): der Film der Schicht fuer das Buehnenbild — eigener
    // Global, NICHT in SANDSACK_WEGC (das die Messskripte ausgeben und hashen). Nur Lesestoff fuer
    // sandsackParSzeneBauen(); kein Feld hiervon geht in Wertung, Spielerwert oder Sieger.
    SANDSACK_PAR_FILM={T, sieger, wertung:lauf.wertung, sekJeKg:sandsackFreiSekJeKg(st),
      stationen:st.map(s=>({id:s.id, label:s.label, fable:s.fableLabel, kg:s.kg, d:s.d,
        marke:s.ketteMarke!=null?s.ketteMarke:KO.ketteMarke})),
      seiten:seitenDaten.map((S,side)=>({side, arbeit:S.arbeit, kg:S.kg, saecke:S.saecke,
        spuren:S.film?S.film.spuren:[], haufen:S.film?S.film.haufen:[], entsch:S.film?S.film.entsch:[],
        lieferungen:S.filmLieferungen.map(l=>({t:l.ablieferung, kg:l.kg, saecke:l.saecke, s:l.s, n:l.u.n})),
        traeger:S.filmTeam.map((c,i)=>({u:c.u, start:c.s, aw:c.aw, schwelle:S.filmAgenten[i].schwelle}))}))};
    buehneQueue=[];
  }

  // =====================================================================================
  // SANDSACK-FINALE: PRAeSENTATION (Paket 2, 04.10., Task #58,
  // docs/design/gewichtheben-sandsack-finale-paket2-praesentation-04-10.md). Baut
  // ausschliesslich auf bereits ENTHUELLTEN, von baueSandsackFinale() oben gelieferten Daten
  // auf: LASTEN_FINALE, u.lastKg/u.lastSaecke/u.lastRutscher/u.lastPausen/u.lastDoppelt, sowie
  // den rein deterministischen (KEIN rr(), KEIN neuer Zufallsverbrauch, kein Seiteneffekt)
  // Helfern sandsackZuteilung()/SANDSACK_STATIONEN. KEINE Aenderung an einer SANDSACK_*-
  // Konstante, an baueSandsackFinale()/sandsackSeiteLauf()/sandsackGang()/sandsackWuerfe()/
  // sandsackLastenplan()/sandsackPersoenlichkeit() oder an LASTEN_FINALE selbst — diese
  // gesamte Sektion LIEST nur, so wie der Auftrag es verlangt ("nur LESEN der Datenfelder,
  // die die Mechanik bereits liefert").
  //
  // GATE (wie `seiten` in spieleBuehneHeben(), s. dort): diese Szene laeuft NUR, wenn
  // `sandsackVorschauAktiv` true ist — gesetzt ausschliesslich vom Probe-Einstieg
  // window.__arena.sandsackVorschau() (s. window.__arena-Objekt weiter unten). Ein echtes
  // Spiel zeigt sie nie, solange Chris nicht entscheidet, WANN/OB das Sandsack-Finale
  // Sendezeit bekommt (Fable-Papier gewichtheben-sandsack-rennen-fable-praesentation-03-10.md
  // Abschnitt 8, Weg A/B/C — dieselbe offene Frage, die Paket 1 schon bei `seiten` liegen
  // liess). Bei sandsackVorschauAktiv===false (Default, jeder echte Spielstand) erreichen
  // buehnenBewegung()/zeichneBuehne() diesen gesamten Block gar nicht (s. die beiden
  // Gate-Zeilen dort, direkt vor den bestehenden stepHeben()/zeichneHeben()-Zweigen) — der
  // Isolationsnachweis ist dadurch strukturell erfuellt, nicht nur gemessen.
  let sandsackVorschauAktiv=false;
  let SANDSACK_SZENE=null, sandsackSzeneT=0, sandsackSzenePublikumAn=false;

  // SACK-STUFEN (Fable-Papier 3.1): sechs Stufen, rein optisch, KEIN Motorwert — dieselbe
  // Idee wie HEBEN_SCHEIBEN_STUFEN weiter oben. `anker` "schulter" fuer die Stufen 1-3,
  // "brust" (= der bestehende Front-Rack-Anker HEBEN_PHASEN.zug.anteil, den die Ladestrecke
  // schon fuer den Scheibenstapel nutzt) fuer 4-6.
  // 05.10. (Chris/Ramona zur Trage-Pose: "Das sieht aus wie Kuchen, eher wie Sandsaecke waere
  // gut"): laenglicher statt fast quadratisch (w/h ~1,6 statt ~1,4), dazu `bauch` (wie prall
  // gestopft — schwere Saecke beulen staerker aus). `naht` zaehlt jetzt Kreuzstich-Naehte
  // (1 = zugenaehtes Ende, 2 = + Laengsnaht, 3 = + aufgenaehter Flicken) statt waagrechter
  // Trennstriche, `band` ist ein zweiter, quer umgeschlungener Strick (Stufe 6).
  const SANDSACK_VIZ_STUFEN=[
    {w:16,h:10,  farbe:"#c9a86a",naht:1,anker:"schulter",bauch:0.90},
    {w:17,h:10.5,farbe:"#bd9b5e",naht:1,anker:"schulter",bauch:0.95},
    {w:19,h:11.5,farbe:"#ab8a50",naht:2,anker:"schulter",bauch:1.00},
    {w:21,h:13,  farbe:"#937444",naht:2,anker:"brust",   bauch:1.05},
    {w:23,h:14,  farbe:"#7d6239",naht:3,anker:"brust",   bauch:1.10},
    {w:26,h:15.5,farbe:"#6a5230",naht:3,anker:"brust",   bauch:1.15,band:true},
  ];
  // Stufen-Index 0..5 aus dem Sackgewicht relativ zur schwersten Station (105 kg, Ladekante)
  // — reine Anzeige-Ableitung ohne jede Wirkung auf eine Formel.
  function sandsackVizStufe(kg){
    const r=Math.max(0,Math.min(1,(kg||0)/105));
    return SANDSACK_VIZ_STUFEN[Math.min(5,Math.floor(r*6))];
  }

  // Praesentationszeiten (Sekunden) fuer die Pantomimen — NICHT Teil der Mechanik, reine
  // Pacing-Werte aus dem Fable-Papier Abschnitt 3.3/3.4. Aendern diese Werte spaeter einmal,
  // bleibt LASTEN_FINALE/die Rangtreue davon vollstaendig unberuehrt (s. Gate-Kommentar oben).
  const SANDSACK_VIZ_RUTSCHER_DAUER=1.3, SANDSACK_VIZ_PAUSE_DAUER=1.8;
  const SANDSACK_VIZ_UEBERGABE_DAUER=0.9, SANDSACK_VIZ_AUFSTELLUNG_DAUER=1.5;
  const SANDSACK_VIZ_ZIELEINLAUF_DAUER=1.2, SANDSACK_VIZ_MAX_DAUER=150;

  // SZENE BAUEN, EINE SEITE. Liest TEILNEHMER (bereits mit u.last* befuellt) und
  // LASTEN_FINALE.plan[side]; ruft sandsackZuteilung() ein ZWEITES Mal auf, um zu erfahren,
  // WER welche Station bekam — LASTEN_FINALE selbst traegt das nicht einzeln, nur Summen je
  // Seite. sandsackZuteilung() ist eine reine Funktion (kein rr(), kein globaler Zustand,
  // s. deren eigener Kopfkommentar oben) — ein zweiter Aufruf mit denselben Eingaben liefert
  // exakt dasselbe Ergebnis wie der erste in baueSandsackFinale(), aendert also nichts.
  //
  // EHRLICH (Design-Dokument Abschnitt 3): die genaue Position jedes Rutschers/jeder Pause/
  // jedes Doppel-Gangs ist von der Mechanik NICHT einzeln exponiert — LASTEN_FINALE und
  // u.lastRutscher/u.lastPausen/u.lastDoppelt tragen nur die SUMME je Athlet. Die Verteilung
  // unten (greedy, in Stations-/Gangreihenfolge) ist deshalb eine deterministische
  // Anzeige-Heuristik, keine Replik der echten, internen Simulation.
  function sandsackSzeneSeite(side){
    const u6=TEILNEHMER.filter(u=>u.side===side&&u.lastSaecke!=null);
    const plan=(LASTEN_FINALE&&LASTEN_FINALE.plan)?LASTEN_FINALE.plan[side]:"stationen";
    const bahnen=sandsackZuteilung(plan,u6);
    const budget=new Map(u6.map(u=>[u,{doppelt:u.lastDoppelt||0,rutscher:u.lastRutscher||0,pausen:u.lastPausen||0}]));
    const trips=[];
    SANDSACK_STATIONEN.forEach((station,s)=>{
      const leute=((bahnen[s]&&bahnen[s].leute)||[]).filter(Boolean);
      if(!leute.length)return;
      let i=0,partnerIdx=0;
      while(i<station.saecke.length){
        const carrier=leute[partnerIdx%leute.length];
        const b=budget.get(carrier)||{doppelt:0,rutscher:0,pausen:0};
        let doppelt=false,n=1;
        if(station.doppelnErlaubt&&i+1<station.saecke.length&&b.doppelt>0){ doppelt=true;n=2;b.doppelt--; }
        let rutscher=false; if(b.rutscher>0){ rutscher=true; b.rutscher--; }
        let pause=false; if(b.pausen>0){ pause=true; b.pausen--; }
        trips.push({stationIdx:s,station,u:carrier,
          kg:doppelt?station.saecke[i]+station.saecke[i+1]:station.saecke[i],
          doppelt,rutscher,pause,
          uebergabe:leute.length===2&&partnerIdx>0});
        i+=n; if(leute.length===2)partnerIdx++;
      }
    });
    return {side,plan,u6,bahnen,trips};
  }

  // ZEITPLAN: verteilt die bereits bekannte ECHTE Gesamtzeit LASTEN_FINALE.zeit[side] auf die
  // oben gebauten Trips, gewichtet nach Sackgewicht plus einem festen Aufschlag fuer
  // Doppeln/Rutscher/Pause/Uebergabe — reines Pacing fuer die Anzeige, aendert nichts an der
  // Zahl selbst (sie wird nur umverteilt, nicht neu berechnet). Faellt LASTEN_FINALE.zeit auf
  // Infinity (Randfall leeres Team, s. Kommentar in baueSandsackFinale()), wird stattdessen
  // direkt die Basiszeit verwendet.
  function sandsackSzeneZeitplan(seite){
    const basis=seite.trips.map(tr=>
      0.6+0.045*tr.kg+(tr.doppelt?0.4:0)+(tr.rutscher?SANDSACK_VIZ_RUTSCHER_DAUER:0)
      +(tr.pause?SANDSACK_VIZ_PAUSE_DAUER:0)+(tr.uebergabe?SANDSACK_VIZ_UEBERGABE_DAUER:0));
    const summeBasis=basis.reduce((s,x)=>s+x,0)||1;
    const echtZeit=LASTEN_FINALE?LASTEN_FINALE.zeit[seite.side]:null;
    const ziel=(typeof echtZeit==="number"&&isFinite(echtZeit)&&echtZeit>0)
      ?Math.min(echtZeit,SANDSACK_VIZ_MAX_DAUER):summeBasis;
    const faktor=ziel/summeBasis;
    let t=SANDSACK_VIZ_AUFSTELLUNG_DAUER;
    const geplant=seite.trips.map((tr,i)=>{
      const dauer=Math.max(0.5,basis[i]*faktor);
      const start=t; t+=dauer; return {...tr,start,dauer,_tickerDone:false};
    });
    return {...seite,trips:geplant,gesamtDauer:t+SANDSACK_VIZ_ZIELEINLAUF_DAUER};
  }

  // EINSTIEG: baut beide Seiten aus dem AKTUELLEN LASTEN_FINALE. Jeder gebaute
  // gewichtheben-Buehnenaufbau hat LASTEN_FINALE bereits gesetzt (baueSandsackFinale() laeuft
  // unmittelbar nach baueHebenDuelle(), s. Aufrufstelle oben) — diese Funktion rechnet selbst
  // nichts Neues, sie liest nur und ordnet fuer die Anzeige.
  function sandsackSzeneBauen(){
    if(!LASTEN_FINALE)return null;
    SANDSACK_SZENE={seiten:[0,1].map(side=>sandsackSzeneZeitplan(sandsackSzeneSeite(side)))};
    sandsackSzeneT=0;
    return SANDSACK_SZENE;
  }

  function sandsackBadgeText(side){
    const seite=SANDSACK_SZENE&&SANDSACK_SZENE.seiten[side]; if(!seite)return "";
    const label=seite.plan==="staffel"?"Staffel":seite.plan==="anker"?"Alleingang":"Stationen";
    return (side===0?"Heim":"Gast")+": "+label;
  }
  function sandsackTickerName(u){ return ((u&&u.n)||"").split(" ")[0]||"Jemand"; }

  // TICKER (Fable-Papier Abschnitt 5, Haus-Stil wie hebenTickerAmUrteil()): jede Zeile wird
  // AM MOMENT des Ereignisses geschrieben (ein Trip meldet sich erst, wenn sandsackSzeneT
  // seinen Start erreicht hat — Spoiler-Regel wie bei den Kampfrichterlampen), nie an einer
  // Enthuellung vorab. Elf unterscheidbare Zeilenarten (aufstellung/start/station/last/
  // uebergabe/rutscher(2)/pause(2)/laufsieg(2)/nachlese) decken Fable's Tabelle ab.
  function sandsackTickerPruefen(){
    if(!SANDSACK_SZENE)return;
    if(!SANDSACK_SZENE._aufstellungGemeldet&&sandsackSzeneT>=0.05){
      SANDSACK_SZENE._aufstellungGemeldet=true;
      SANDSACK_SZENE.seiten.forEach(seite=>{
        const wer=seite.plan==="anker"
          ?sandsackTickerName(seite.u6[0])+" trägt allein, sechs Säcke."
          :seite.bahnen.map((b,i)=>{
              const namen=(b.leute||[]).filter(Boolean).map(sandsackTickerName);
              return namen.length?namen.join(" & ")+" an "+SANDSACK_STATIONEN[i].fableLabel:null;
            }).filter(Boolean).join(", ")+".";
        feed(seite.side,"Sandsack-Rennen: "+sandsackBadgeText(seite.side)+" — "+wer,false,undefined,"aufstellung");
        sfx("gewichtheben","hupe");
      });
    }
    SANDSACK_SZENE.seiten.forEach(seite=>{
      seite.trips.forEach((tr,idx)=>{
        if(tr._tickerDone||sandsackSzeneT<tr.start)return;
        tr._tickerDone=true;
        const name=sandsackTickerName(tr.u), st=tr.station.fableLabel;
        const vorige=idx>0?seite.trips[idx-1]:null;
        if(!vorige||vorige.stationIdx!==tr.stationIdx){
          feed(seite.side,name+" erreicht "+st+" — "+tr.kg+" kg.",false,undefined,"zwischenstand");
          sfx("gewichtheben","sack_auf");
        }
        if(tr.station.kante&&tr.kg>=90)
          feed(seite.side,"Schwerer Sack: "+tr.kg+" kg auf der Ladekante für "+name+".",false,undefined,"last");
        if(tr.uebergabe){
          feed(seite.side,"Übergabe an "+st.toLowerCase()+": "+name+" übernimmt.",false,undefined,"uebergabe");
          sfx("gewichtheben","uebergabe");
        }
        if(tr.rutscher){
          feed(seite.side,name+" verliert den Sack auf "+st+" — rutscht ihm weg.",false,undefined,"rutscher");
          sfx("gewichtheben","sack_fall");
        }
        if(tr.pause){
          const txt=seite.plan==="anker"
            ?name+" setzt ab, wieder — allein alle Säcke zu tragen, das kostet."
            :name+" muss durchatmen — der Sack steht neben sich.";
          feed(seite.side,txt,false,undefined,"pause");
          sfx("gewichtheben","sack_ab");
        }
      });
    });
    if(!SANDSACK_SZENE._zielGemeldet){
      const seiten=SANDSACK_SZENE.seiten;
      const fertig=seiten.every(s=>{
        const letzter=s.trips[s.trips.length-1];
        return !letzter||sandsackSzeneT>=letzter.start+letzter.dauer;
      });
      if(fertig){
        SANDSACK_SZENE._zielGemeldet=true;
        sfx("gewichtheben","sack_silo");
        const sieger=LASTEN_FINALE?LASTEN_FINALE.sieger:null;
        if(sieger==null){
          feed(0,"Beide Seiten gleichzeitig im Silo — denkbar knapp.",true,undefined,"laufsieg");
        }else{
          const verlierer=1-sieger;
          const zA=LASTEN_FINALE.zeit[sieger], zB=LASTEN_FINALE.zeit[verlierer];
          const knapp=isFinite(zA)&&isFinite(zB)&&(zB-zA)<zA*0.08;
          const siegName=(side=>side===0?"Heim":"Gast")(sieger);
          feed(sieger,knapp
            ?"Letzter Sack im Silo — "+siegName+" gewinnt das Sandsack-Rennen hauchdünn."
            :"Letzter Sack im Silo — das Sandsack-Rennen geht klar an "+siegName+".",
            true,undefined,"laufsieg");
          sfx("gewichtheben","laufsieg");
          if(knapp)feed(verlierer,"So nah dran — "+((side=>side===0?"Heim":"Gast")(verlierer))+" verliert das Rennen um Schritte.",false,undefined,"nachlese");
        }
      }
    }
  }

  // SCHRITT: treibt die Trips der Reihe nach, schreibt AUSSCHLIESSLICH neue viz*-Felder auf
  // die betroffenen TEILNEHMER-Objekte (u.vizSandsack*/u.vizPuste/u.vizSchritt/u.vizAniPhase)
  // — exakt derselbe Vertrag wie stepFechten()/stepTennis()/stepSchatzsuche() (s. deren
  // Kopfkommentare): nie u.summe/u.runden/u.lastKg/..., nie rr(). Nur aktiv, solange
  // sandsackVorschauAktiv true ist (s. Gate-Kommentar oben).
  function sandsackTripAktiv(trips,tSzene){
    for(const tr of trips) if(tSzene>=tr.start&&tSzene<tr.start+tr.dauer) return tr;
    return null;
  }
  function stepSandsackVorschau(dt){
    if(!SANDSACK_SZENE){ sandsackSzeneBauen(); if(!SANDSACK_SZENE)return; }
    sandsackSzeneT+=dt;
    SANDSACK_SZENE.seiten.forEach(seite=>{
      const tr=sandsackTripAktiv(seite.trips,sandsackSzeneT);
      seite.u6.forEach(u=>{
        if(!tr||tr.u!==u){ u.vizSandsackAktiv=false; return; }
        u.vizSandsackAktiv=true;
        const p=Math.max(0,Math.min(0.999,(sandsackSzeneT-tr.start)/tr.dauer));
        const sonderDauer=tr.rutscher?SANDSACK_VIZ_RUTSCHER_DAUER:tr.pause?SANDSACK_VIZ_PAUSE_DAUER:0;
        const sonderAnteil=Math.min(0.7,sonderDauer/tr.dauer);
        const sonderStart=sonderDauer?Math.max(0.15,0.5-sonderAnteil/2):0;
        const sonderEnde=sonderStart+sonderAnteil;
        let phase="hin",phaseP=p/Math.max(0.0001,sonderDauer?sonderStart:0.55);
        if(sonderDauer&&p>=sonderStart&&p<sonderEnde){
          phase=tr.rutscher?"rutscher":"pause"; phaseP=(p-sonderStart)/Math.max(0.0001,sonderEnde-sonderStart);
        }else if(p>=(sonderDauer?sonderEnde:0.55)){
          phase="rueck"; phaseP=(p-(sonderDauer?sonderEnde:0.55))/Math.max(0.0001,1-(sonderDauer?sonderEnde:0.55));
        }
        u.vizSandsackPhase=phase; u.vizSandsackPhaseP=Math.max(0,Math.min(1,phaseP));
        u.vizSandsackKg=tr.kg; u.vizSandsackStation=tr.stationIdx;
        u.vizSandsackLast=phase==="rueck"?0:Math.max(0,Math.min(1,tr.kg/105));
        const anstrengung=(phase==="hin"?p:phase==="rueck"?0:0.6)*(1+u.vizSandsackLast);
        let puste=Math.max(0,Math.min(1,1-anstrengung*0.22-(u.lastRutscher||0)*0.03));
        if(phase==="pause")puste=Math.min(1,puste+phaseP*0.55);
        u.vizPuste=puste;
        if(u.vizSchritt==null)u.vizSchritt=(u.id||0)*2.3;
        if(phase!=="rutscher"&&phase!=="pause")u.vizSchritt+=dt*(2.3-1.1*u.vizSandsackLast);
        u.vizAniPhase=(u.vizSchritt/9)%1;
      });
    });
    sandsackTickerPruefen();
  }

  // ZEICHNEN: Sack als abgerundetes Rechteck mit Zipfel/Naht/Schatten — Sackleinen, kein Logo,
  // keine Zahl (Fable 3.1: "waere unter 9 px"). x/y ist die MITTE des Sacks.
  // `g` (optional, Trage-Pose 05.10.): Zielkontext. Ohne Argument wie bisher die Buehne
  // (`ctx`) — fuer die bestehenden Aufrufer (Depot-Stapel, Rutscher/Pause) zeichengleich.
  // `ohneSchatten` (optional): am Koerper getragen wirft der Sack keinen eigenen
  // Bodenschatten-Fleck auf Brust/Schulter.
  //
  // NEU 05.10. (Chris/Ramona zur Trage-Pose: "Das sieht aus wie Kuchen, eher wie Sandsaecke
  // waere gut"): das abgerundete Rechteck mit waagrechten Trennstrichen und Dreiecks-Zipfel
  // las als Tortenschicht. Jetzt ein LIEGENDER JUTESACK: unregelmaessiger, praller Umriss mit
  // zwei Eck-"Ohren" am zugenaehten Ende, am anderen Ende zum Hals zusammengerafft und mit
  // einer Kordel abgebunden, darueber der ausgefranste Zipfel (schraeg nach oben); Falten
  // laufen vom Abbinder in den Bauch, Sackleinen-Webmuster, Kreuzstich-Naehte (stufe.naht),
  // bei Stufe 6 zusaetzlich ein quer umgeschlungener Strick (stufe.band).
  // `o` (optional, 05.10.): {richtung: +1 = Bindeende rechts / -1 links (Default +1),
  // haengen: 0..1 = die Enden sacken nach unten, wie ueber die Schulter gelegt}.
  // Reine Anzeige wie bisher — Groesse/Farbe weiter nur aus SANDSACK_VIZ_STUFEN.
  // Umriss in Einheiten von (w/2, h/2), Bindeende rechts: Start oben links am Eck-Ohr, dann
  // quadratische Segmente [kontrollX,kontrollY, endX,endY].
  const SANDSACK_UMRISS_START=[-0.97,-0.82];
  const SANDSACK_UMRISS=[
    [-0.30,-1.00,  0.40,-0.80],  // Oberkante, leicht gewoelbt
    [ 0.62,-0.76,  0.74,-0.70],  // verjuengt sich zum Hals (oben)
    [ 0.83,-0.59,  0.92,-0.48],  // Hals, abgebunden
    [ 1.08, 0.02,  0.78, 0.66],  // pralles Ende unter dem Hals
    [ 0.30, 1.12, -0.45, 0.96],  // Bauch, sackt nach unten durch
    [-0.82, 0.94, -0.98, 0.86],  // unteres Eck-Ohr
    [-0.80, 0.00, -0.97,-0.82],  // zugenaehtes Ende, zwischen den Ohren eingezogen
  ];
  const SANDSACK_ZIPFEL=[[0.74,-0.70],[0.78,-1.08],[0.88,-0.92],[0.98,-1.14],[1.03,-0.88],[1.17,-0.90],[1.05,-0.62],[0.92,-0.48]];
  function sandsackVizZeichneSack(zx,zy,s,stufe,g,ohneSchatten,o){
    const c=g||ctx; o=o||{};
    const w=stufe.w*s,h=stufe.h*s,a=w/2,b=h/2;
    const dir=o.richtung===-1?-1:1, haengen=Math.max(0,Math.min(1,o.haengen||0));
    const bauch=stufe.bauch||1, saat=stufe.w*1.7;
    // Einheits- -> Sackkoordinaten (vor der Spiegelung): Bauch beult die Mitte aus, `haengen`
    // biegt die Enden nach unten, ein fester (pro Stufe gleicher) Wellenanteil macht den Umriss
    // unregelmaessig — fest, damit nichts von Bild zu Bild flackert.
    const P=(u,v)=>{
      let vv=v*(1+(bauch-1)*(1-Math.min(1,u*u)));
      vv+=0.035*Math.sin(u*9+saat)+haengen*(0.75*u*u-0.22);
      const uu=u+0.02*Math.sin(v*7+saat);
      return [uu*a,vv*b];
    };
    const lw=Math.max(0.55,0.8*s);
    // Umriss abtasten (quadratische Bezier, je Segment 7 Punkte) und durch P() verformen.
    const umriss=[];
    let p0=SANDSACK_UMRISS_START;
    umriss.push(P(p0[0],p0[1]));
    for(const sg of SANDSACK_UMRISS){
      for(let i=1;i<=7;i++){
        const t=i/7, m=1-t;
        umriss.push(P(m*m*p0[0]+2*m*t*sg[0]+t*t*sg[2], m*m*p0[1]+2*m*t*sg[1]+t*t*sg[3]));
      }
      p0=[sg[2],sg[3]];
    }
    const pfad=(pts)=>{ c.beginPath(); c.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]); c.closePath(); };
    const linie=(pts)=>{ c.beginPath(); c.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]); };
    // Kreuzstich entlang einer Strecke (Einheitskoordinaten), ein "x" etwa alle 2,6*s px.
    const kreuznaht=(u1,v1,u2,v2)=>{
      const A=P(u1,v1), B=P(u2,v2), len=Math.hypot(B[0]-A[0],B[1]-A[1]);
      const n=Math.max(2,Math.round(len/(2.6*s))), k=Math.max(0.6,0.75*s);
      c.beginPath();
      for(let i=0;i<n;i++){
        const t=(i+0.5)/n, q=P(u1+(u2-u1)*t, v1+(v2-v1)*t);
        c.moveTo(q[0]-k,q[1]-k); c.lineTo(q[0]+k,q[1]+k);
        c.moveTo(q[0]+k,q[1]-k); c.lineTo(q[0]-k,q[1]+k);
      }
      c.stroke();
    };
    c.save(); c.translate(zx,zy);
    if(!ohneSchatten){
      c.fillStyle="rgba(0,0,0,.28)";
      c.beginPath(); c.ellipse(0,h*0.58,w*0.52,h*0.2,0,0,Math.PI*2); c.fill();
    }
    c.scale(dir,1);
    c.lineJoin="round"; c.lineCap="round";
    // Zipfel ueber dem Abbinder (hinter dem Hals, der Bauch ueberdeckt seinen Ansatz).
    const zipfel=SANDSACK_ZIPFEL.map(q=>P(q[0],q[1]));
    c.fillStyle=stufe.farbe; pfad(zipfel); c.fill();
    c.fillStyle="rgba(0,0,0,.18)"; c.fill();
    c.strokeStyle="rgba(38,24,10,.85)"; c.lineWidth=lw; c.stroke();
    // Sackkoerper.
    c.fillStyle=stufe.farbe; pfad(umriss); c.fill();
    c.save(); pfad(umriss); c.clip();
    // Licht oben, Last unten (der Sand sackt in den Bauch).
    const lg=c.createLinearGradient(0,-b,0,b*1.1);
    lg.addColorStop(0,"rgba(255,238,200,.22)"); lg.addColorStop(0.45,"rgba(255,238,200,0)");
    lg.addColorStop(0.7,"rgba(0,0,0,0)"); lg.addColorStop(1,"rgba(0,0,0,.30)");
    c.fillStyle=lg; c.fillRect(-a*1.3,-b*1.6,a*2.6,b*3.2);
    // Sackleinen: grobes Webmuster aus zwei Diagonalscharen.
    c.strokeStyle="rgba(40,26,12,.13)"; c.lineWidth=Math.max(0.4,0.45*s);
    const sp=Math.max(1.6,1.9*s);
    c.beginPath();
    for(let d=-a-b*2;d<a+b*2;d+=sp){ c.moveTo(d,-b*1.4); c.lineTo(d+b*2.8,b*1.4); c.moveTo(d,b*1.4); c.lineTo(d+b*2.8,-b*1.4); }
    c.stroke();
    // Falten: vom Abbinder in den Bauch gezogen — das zusammengeraffte Leinen.
    c.strokeStyle="rgba(30,18,6,.32)"; c.lineWidth=Math.max(0.5,0.6*s);
    linie([P(0.80,-0.56),P(0.58,-0.42),P(0.36,-0.40)]); c.stroke();
    linie([P(0.82,-0.50),P(0.66,-0.20),P(0.50,-0.02)]); c.stroke();
    linie([P(0.86,-0.44),P(0.80,-0.10),P(0.70,0.22)]); c.stroke();
    // Kreuzstich-Naehte: zugenaehtes Ende immer; Laengsnaht ab naht 2; Flicken ab naht 3.
    c.strokeStyle="rgba(42,26,10,.80)"; c.lineWidth=Math.max(0.45,0.5*s);
    kreuznaht(-0.80,-0.62,-0.82,0.64);
    if(stufe.naht>=2)kreuznaht(-0.62,0.70,0.52,0.66);
    if(stufe.naht>=3){
      const fl=[P(-0.34,-0.46),P(0.10,-0.52),P(0.14,0.10),P(-0.30,0.16)];
      c.fillStyle="rgba(255,228,170,.16)"; pfad(fl); c.fill();
      c.fillStyle="rgba(0,0,0,.08)"; c.fill();
      c.strokeStyle="rgba(42,26,10,.55)"; c.lineWidth=Math.max(0.4,0.45*s); c.stroke();
      c.strokeStyle="rgba(42,26,10,.80)"; c.lineWidth=Math.max(0.45,0.5*s);
      kreuznaht(-0.34,-0.46,0.10,-0.52); kreuznaht(0.14,0.10,-0.30,0.16);
    }
    c.restore();
    c.strokeStyle="rgba(38,24,10,.85)"; c.lineWidth=lw; pfad(umriss); c.stroke();
    // Stufe 6: zweiter Strick, quer um den Sack geschlungen (gedrehte Kordel).
    if(stufe.band){
      const bA=[-0.22,-0.98], bB=[-0.10,1.02];
      const seil=[0,0.25,0.5,0.75,1].map(t=>P(bA[0]+(bB[0]-bA[0])*t,bA[1]+(bB[1]-bA[1])*t));
      c.strokeStyle="#3a2412"; c.lineWidth=Math.max(1.2,1.7*s); linie(seil); c.stroke();
      c.strokeStyle="rgba(214,178,120,.70)"; c.lineWidth=Math.max(0.4,0.45*s);
      c.beginPath();
      for(let i=1;i<9;i++){ const q=P(bA[0]+(bB[0]-bA[0])*i/9,bA[1]+(bB[1]-bA[1])*i/9);
        c.moveTo(q[0]-0.6*s,q[1]-0.5*s); c.lineTo(q[0]+0.6*s,q[1]+0.5*s); }
      c.stroke();
    }
    // Kordel um den Hals, mit herabhaengendem Ende.
    c.strokeStyle="#3a2412"; c.lineWidth=Math.max(1.1,1.5*s);
    linie([P(0.68,-0.78),P(0.97,-0.42)]); c.stroke();
    c.lineWidth=Math.max(0.7,0.9*s);
    linie([P(0.95,-0.45),P(1.08,-0.28),P(1.10,-0.08)]); c.stroke();
    c.strokeStyle="rgba(214,178,120,.65)"; c.lineWidth=Math.max(0.35,0.4*s);
    linie([P(0.72,-0.74),P(0.93,-0.47)]); c.stroke();
    c.restore();
  }
  // PUSTE-RING (Fable 3.2): Kreisbogen ueber dem Kopf, Fuellung = puste, Farbe amber->grau->
  // crit. Bewusst AUSSERHALB jeder Rotation/Stauchung der Figur gezeichnet (bleibt lesbar wie
  // ein HUD-Element, dieselbe Entscheidung wie die Kampfrichterlampen ueber der Plattform).
  function sandsackVizPusteRing(x,y,puste,g){
    const c=g||ctx; // optionaler Zielkontext wie bei sandsackVizZeichneSack (Posen-Probe)
    const p=Math.max(0,Math.min(1,puste==null?1:puste));
    const farbe=p>0.5?"#d6ac36":p>0.2?"#5f6675":(css("--crit")||"#e05a4e");
    c.save();
    c.strokeStyle="rgba(255,255,255,.18)"; c.lineWidth=2.5;
    c.beginPath(); c.arc(x,y,7,0,Math.PI*2); c.stroke();
    c.strokeStyle=farbe; c.lineWidth=2.5;
    c.beginPath(); c.arc(x,y,7,-Math.PI/2,-Math.PI/2+p*Math.PI*2); c.stroke();
    c.restore();
  }
  // =====================================================================================
  // TRAGE-POSE (Weg C, Stufe 1, 05.10. — docs/design/gewichtheben-sandsack-trage-pose-05-10.md).
  // Ersetzt die Behelfsloesung "ganze Figur kippen + Sack an einen Anker haengen" durch eine
  // eigene Koerperhaltung je Last-Stufe. REINE PRAESENTATION (Klasse A) wie der ganze
  // Paket-2-Block: kein rr(), kein neuer Spielzustand, liest nur u.vizSandsack*/u.vizPuste/
  // u.vizAniPhase (von stepSandsackVorschau() aus u.last*/LASTEN_FINALE abgeleitet) und
  // zeichnet. Laeuft ausschliesslich hinter sandsackVorschauAktiv (s. Gate-Kommentar oben).
  //
  // WIE, OHNE NEUES SPRITE-BLATT: das Blatt kennt nur walk/slash/shoot/hurt, keine
  // Trage-Animation. Die Figur wird deshalb zweimal in eine Zwischenleinwand gezeichnet
  // (ueber die ECHTE zeichneSprite()-Pipeline, also mit Kopf/Ruestung/Haar/Helm jeder Figur):
  //   (A) im laufenden Schrittbild — liefert die BEINE,
  //   (B) im Ruhebild des Gehzyklus (Arme anliegend) — liefert RUMPF und KOPF. Wer einen
  //       Sack schleppt, schwingt die Arme nicht: das ist der erste sichtbare Posenwechsel.
  // Danach wird die Figur in Streifen wieder zusammengesetzt, jeder Streifen mit eigener
  // Transformation — ein Gelenk-Rig aus vier Teilen auf einem Pixelblatt:
  //   Unterschenkel (Sohle fest, Knie nach vorn geschert), Oberschenkel (Knie -> Huefte,
  //   Becken nach hinten geschert, Huefte abgesenkt) = KNIEBEUGE;
  //   Rumpf um den Hueftpunkt gedreht = RUECKENBEUGE;
  //   Kopf um den Nackenpunkt gedreht/abgesenkt = KOPFHALTUNG.
  // Dazu Unterarme/Haende als Canvas-Striche in der GEMESSENEN Hand-/Aermelfarbe der Figur
  // (sandsackHandFarbe(), Pixelprobe am Frontbild wie sprite-handpunkte.md), die um den
  // Sack greifen bzw. in der Pause auf die Knie gestuetzt sind.
  //
  // KOERPERANTEILE (0 = Scheitel, 1 = Sohle), am Standardkoerper NEU gemessen (Zeilenbreiten
  // der Alpha-Silhouette, renderProbe("__Std","walk",false,3)): Kinn/Nacken 0,41, Schulter
  // 0,45, Guertel/Huefte 0,68, Knie 0,83. Nicht die Hantel-Schulter 0,30 (HEBEN_PHASEN-
  // Kommentar, Zelle 26,8): die liegt beim grossen LPC-Chibi-Kopf auf AUGENHOEHE — genau
  // deshalb sass der alte Brust-Anker (0,326) des Sacks vor dem Gesicht.
  const SANDSACK_KOERPER_ANTEIL={nacken:0.41, schulter:0.45, huefte:0.68, knie:0.83};
  // Rumpfbild (B) je Griff — alle 13 Bilder des "shoot"-Blatts per renderProbe (vizJubel/
  // vizAniPhase) gesichtet, 05.10.; ein echtes Umarm-Bild gibt es im Baukasten NICHT:
  //  - Schulter/Pause: Spalte 0 des 9er-Gehzyklus (Arme anliegend, sprite-handpunkte.md).
  //  - Brust: shoot-Bild 2 — der nahe Arm ist angewinkelt, Ellbogen hinten, Unterarm vor
  //    dem Bauch nach vorn. Der gezeichnete Unterarm unter dem Sack setzt genau diese
  //    Bewegung fort; zusammen liest es sich als "Arm um den Sack".
  //  - Buecken: shoot-Bild 3 — beide Arme nach vorn gestreckt; mit dem Rumpf tief gekippt
  //    zeigen sie von selbst nach unten zum gefallenen Sack.
  // Ueber u.vizJubel erreicht (lunge 0, feldspiel false -> keine Hantel), u.vizWaffe=null
  // unterdrueckt Bogen/Muendungsfeuer, die sonst am shoot-Bild haengen.
  const SANDSACK_TP_RUHEBILD=0.5/9, SANDSACK_TP_UMARMBILD=2.5/13, SANDSACK_TP_GREIFBILD=3.5/13;
  // SECHS POSEN, eine je Sack-Stufe (SANDSACK_VIZ_STUFEN), im Stil von HEBEN_PHASEN: wenige
  // benannte Groessen, alles Winkel (rad) oder Anteile, nichts in festen Pixeln.
  //   rumpf   Vorneigung des Oberkoerpers um die Huefte
  //   kopf    Kopf relativ zum Rumpf (+ nickt nach vorn/unten, - Kinn hoch, Blick nach vorn)
  //   knie    Kniebeuge 0..1 (Huefte sinkt, Knie wandert vor, Becken zurueck)
  //   schwank Ausschlag des Torkelns je Schritt (px bei Z=1), zittern: Zittern von Armen/Sack
  //   griff   "schulter" (Sack auf der Schulter, eine Hand haelt) / "brust" (umarmt, vor dem
  //           Bauch, beide Haende); sackY Hoehe der Sackmitte als Koerperanteil
  const SANDSACK_TRAGE_POSEN=[
    {rumpf:0.02, kopf:-0.03, knie:0.00, schwank:0.3, zittern:0,    griff:"schulter", sackY:0.44}, // 1 beilaeufig
    {rumpf:0.05, kopf: 0.00, knie:0.10, schwank:0.6, zittern:0,    griff:"schulter", sackY:0.44}, // 2 locker
    {rumpf:0.10, kopf: 0.06, knie:0.22, schwank:1.0, zittern:0,    griff:"schulter", sackY:0.45}, // 3 Kopf weicht dem Sack
    {rumpf:0.15, kopf:-0.08, knie:0.36, schwank:1.5, zittern:0.25, griff:"brust",    sackY:0.57}, // 4 umarmt
    {rumpf:0.24, kopf:-0.14, knie:0.55, schwank:2.1, zittern:0.5,  griff:"brust",    sackY:0.59}, // 5 gebeugt
    {rumpf:0.34, kopf:-0.20, knie:0.74, schwank:2.8, zittern:0.85, griff:"brust",    sackY:0.61}, // 6 kaempft
  ];
  // Sonderhaltungen der beiden Pantomimen (Fable 3.3/3.4): Pause = vornuebergebeugt, Haende
  // auf den Knien, Atemheben; Buecken = tief nach dem gefallenen Sack greifen.
  const SANDSACK_POSE_PAUSE ={rumpf:0.42, kopf:-0.16, knie:0.40, schwank:0, zittern:0, griff:"knie",    sackY:0.6, atem:1};
  const SANDSACK_POSE_BUECKEN={rumpf:0.66, kopf:-0.30, knie:0.72, schwank:0, zittern:0, griff:"greifen", sackY:0.6, atem:0};

  function sandsackPoseMisch(a,b,k){
    const m=(p,q)=>(p||0)+((q||0)-(p||0))*k;
    return {rumpf:m(a.rumpf,b.rumpf), kopf:m(a.kopf,b.kopf), knie:m(a.knie,b.knie),
      schwank:m(a.schwank,b.schwank), zittern:m(a.zittern,b.zittern), sackY:m(a.sackY,b.sackY),
      atem:m(a.atem,b.atem), griff:k<0.5?a.griff:b.griff};
  }
  // Pose aus Stufe, Puste und Pantomimen-Phase. Erschoepfung (puste klein) beugt zusaetzlich
  // und laesst den Kopf haengen — dieselbe Zahl, die der Puste-Ring zeigt.
  function sandsackTragePoseAus(stufeIdx,puste,phase,pp){
    const i=Math.max(0,Math.min(5,stufeIdx|0));
    const basis={...SANDSACK_TRAGE_POSEN[i],atem:0};
    const muede=1-Math.max(0,Math.min(1,puste==null?1:puste));
    basis.rumpf+=muede*(0.03+0.015*i); basis.kopf+=muede*0.14; basis.knie=Math.min(1,basis.knie+muede*0.08);
    const glatt=k=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };
    if(phase==="pause"){
      if(pp<0.15)return sandsackPoseMisch(basis,SANDSACK_POSE_PAUSE,glatt(pp/0.15));
      if(pp>0.85)return sandsackPoseMisch(SANDSACK_POSE_PAUSE,basis,glatt((pp-0.85)/0.15));
      return {...SANDSACK_POSE_PAUSE};
    }
    if(phase==="rutscher"){
      if(pp<0.3)return basis;
      if(pp<0.5)return sandsackPoseMisch(basis,SANDSACK_POSE_BUECKEN,glatt((pp-0.3)/0.2));
      if(pp<0.85)return {...SANDSACK_POSE_BUECKEN};
      return sandsackPoseMisch(SANDSACK_POSE_BUECKEN,basis,glatt((pp-0.85)/0.15));
    }
    return basis;
  }

  // HAND-/AERMELFARBE JE FIGUR, gemessen statt geraten (Muster hoehenKorrektur()): einmal je
  // Name das Frontbild (Ruhebild) in eine Messleinwand, Pixelprobe an der vermessenen
  // linken Hand (Zelle 20/47, sprite-handpunkte.md) bzw. am Unterarm (21/41). Bei jedem
  // Fehlschlag die Standard-Hautfarbe des Blatts.
  const sandsackHandFarbeSpeicher=new Map();
  function sandsackHandFarbe(u){
    const key=(u&&u.n)||"";
    if(sandsackHandFarbeSpeicher.has(key))return sandsackHandFarbeSpeicher.get(key);
    let erg={hand:"#f9d5ba",aermel:"#f9d5ba",kontur:"#4a2c25"};
    sandsackHandFarbeSpeicher.set(key,erg);
    try{
      const b=BAU[key]||BAU_STD, M=128, ax=64, ay=88;
      const Zm=hoehenKorrektur({n:key})*bauSkala(b);
      const c=document.createElement("canvas"); c.width=M; c.height=M;
      const cx=c.getContext("2d"); cx.imageSmoothingEnabled=false;
      zeichneSprite(cx,{n:key,vx:0,vy:5,id:0,lunge:0,down:false,side:0,hop:0,vizAniPhase:SANDSACK_TP_RUHEBILD,vizOhneSchild:true},ax,ay,false);
      const px=cx.getImageData(0,0,M,M).data;
      const probe=(zx,zy)=>{
        const kand=[];
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const X=Math.round(ax+(zx-32)*Zm)+dx, Y=Math.round(ay+(zy-46)*Zm)+dy, o=(Y*M+X)*4;
          if(X<0||Y<0||X>=M||Y>=M||px[o+3]<200)continue;
          kand.push([px[o],px[o+1],px[o+2]]);
        }
        if(!kand.length)return null;
        kand.sort((p,q)=>(p[0]+p[1]+p[2])-(q[0]+q[1]+q[2]));
        return kand[Math.floor(kand.length*0.6)]; // hell-mittig: Kontur-Pixel fallen heraus
      };
      const hand=probe(21,47), arm=probe(21,41)||hand;
      if(hand){
        const rgb=p=>"rgb("+p[0]+","+p[1]+","+p[2]+")";
        erg={hand:rgb(hand),aermel:rgb(arm),kontur:rgb(hand.map(v=>Math.round(v*0.32)))};
        sandsackHandFarbeSpeicher.set(key,erg);
      }
    }catch(e){}
    return erg;
  }

  // Zwei wiederverwendete Zwischenleinwaende (Beine/Rumpf), gross genug fuer Z bis ~1,8
  // samt Fluegeln/Hoernern; Zeichenpunkt der Figur darin fest bei (AX,AY).
  const SANDSACK_TP_LEINWAND=200, SANDSACK_TP_AX=100, SANDSACK_TP_AY=136;
  let sandsackTpBeine=null, sandsackTpRumpf=null;
  function sandsackTpLeinwand(alt){
    if(alt)return alt;
    const c=document.createElement("canvas"); c.width=SANDSACK_TP_LEINWAND; c.height=SANDSACK_TP_LEINWAND;
    return c;
  }

  // ZEICHNET DEN TRAEGER in Pose. g = Zielkontext (Buehne oder Probe-Leinwand), x/fussY wie
  // bisher in zeichneSandsackTraeger(), o = {vor (+1 rechts/-1 links), stufeIdx 0..5, puste,
  // phase "hin"/"pause"/"rutscher", pp 0..1, t Szenenzeit}. Gibt den Scheitelpunkt zurueck
  // (fuer Puste-Ring/Schweiss). Vollbild-Kreaturen/Reiher-Mech haben kein Ebenen-Rig mit
  // diesen Koerperanteilen — sie bekommen die Posenwerte als Ganzkoerper-Neigung/-Stauchung
  // (ehrliche Grenze wie Fable 7.3, dieselbe wie bei der Hantel).
  function zeichneSandsackTragePose(g,u,x,fussY,o){
    const b=BAU[u.n]||BAU_STD;
    const vor=o.vor>=0?1:-1, t=o.t||0;
    const stufe=SANDSACK_VIZ_STUFEN[Math.max(0,Math.min(5,o.stufeIdx|0))];
    const pose=sandsackTragePoseAus(o.stufeIdx,o.puste,o.phase,o.pp||0);
    const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(b);
    const kh=(HEBEN_KOERPER_STD.unten-HEBEN_KOERPER_STD.oben)*Z;
    const y0=fussY-19, sohleY=y0+(HEBEN_KOERPER_STD.unten-46)*Z;
    const sk=0.85*Z, sw=stufe.w*sk, sh=stufe.h*sk;
    // Schrittpuls aus derselben Schrittphase, die die Beine treibt (u.vizAniPhase): zwei
    // Schritte je Gehzyklus -> sin(4*pi*phase). Torkeln = Vorwaertsruck plus Wanken des Rumpfs.
    const sp=(((u.vizAniPhase||0)%1)+1)%1;
    const puls=Math.sin(sp*Math.PI*4);
    const wankX=vor*puls*pose.schwank*0.6*Z;
    const zit=Math.sin(t*2*Math.PI*11+(u.id||0))*pose.zittern*(1.3-(o.puste==null?1:o.puste))*0.8*Z;
    const atem=(pose.atem||0)*Math.sin(t*2*Math.PI*1.6);
    const theta=vor*(pose.rumpf+puls*0.012*pose.schwank+atem*0.05);
    const sackBoden=(gx)=>({x:gx,y:sohleY-sh/2+0.5});
    const zeichneBodenSack=()=>{
      // Rutscher: faellt vom Trageplatz nach vorn auf den Boden, Sandwolke, liegt, wird
      // gegen Ende wieder aufgenommen. Pause: wird abgestellt und wieder gegriffen.
      const ziel=sackBoden(x+vor*0.30*kh), pp=o.pp||0;
      let p=ziel, start=o._tragePunkt||ziel;
      if(o.phase==="rutscher"){
        if(pp<0.3){ const k=pp/0.3; p={x:start.x+(ziel.x-start.x)*k, y:start.y+(ziel.y-start.y)*k*k-Math.sin(k*Math.PI)*3*Z}; }
        else if(pp>0.88){ const k=(pp-0.88)/0.12; p={x:ziel.x+(start.x-ziel.x)*k, y:ziel.y+(start.y-ziel.y)*k}; }
        if(pp>=0.3&&pp<0.5){
          const k=(pp-0.3)/0.2;
          g.fillStyle="rgba(138,122,85,"+(0.55*(1-k)).toFixed(3)+")";
          for(let i=0;i<7;i++){ const a=i/7*Math.PI*2;
            g.beginPath(); g.arc(ziel.x+Math.cos(a)*(4+8*k)*Z,ziel.y+sh*0.4+Math.sin(a)*2*Z-k*3*Z,1.2*Z,0,Math.PI*2); g.fill(); }
        }
      }else{
        if(pp<0.15){ const k=pp/0.15; p={x:start.x+(ziel.x-start.x)*k, y:start.y+(ziel.y-start.y)*k}; }
        else if(pp>0.85){ const k=(pp-0.85)/0.15; p={x:ziel.x+(start.x-ziel.x)*k, y:ziel.y+(start.y-ziel.y)*k}; }
      }
      sandsackVizZeichneSack(p.x,p.y,sk,stufe,g,false,{richtung:vor});
      return p;
    };

    // ---- Vollbild/Reiher-Mech: Ganzkoerper-Rueckfall --------------------------------
    if(b.vollbild||b.reiherMech){
      const scheitelY=y0-46*Z+HEBEN_KOERPER_STD.oben*Z;
      const anker={x:x+(pose.griff==="schulter"?-0.10:0.14)*vor*kh, y:scheitelY+kh*(pose.griff==="schulter"?0.30:0.50)};
      g.save();
      g.translate(x,fussY); g.rotate(theta*0.6); g.scale(1,1-0.10*pose.knie); g.translate(-x,-fussY);
      zeichneSprite(g,{...u,vx:vor,vy:0,lunge:0,down:false,vizOhneSchild:true},x,y0);
      if(o.phase==="hin")sandsackVizZeichneSack(anker.x+zit,anker.y,sk,stufe,g,true,
        pose.griff==="schulter"?{richtung:-vor,haengen:0.6}:{richtung:vor});
      g.restore();
      if(o.phase!=="hin"){ o._tragePunkt=anker; zeichneBodenSack(); }
      return {x, y:scheitelY};
    }

    // ---- Ebenen-Figur: Gelenk-Rig aus Streifen ---------------------------------------
    const OS=SANDSACK_TP_LEINWAND, ax=SANDSACK_TP_AX, ay=SANDSACK_TP_AY;
    sandsackTpBeine=sandsackTpLeinwand(sandsackTpBeine);
    sandsackTpRumpf=sandsackTpLeinwand(sandsackTpRumpf);
    const cb=sandsackTpBeine.getContext("2d"), cr=sandsackTpRumpf.getContext("2d");
    cb.setTransform(1,0,0,1,0,0); cr.setTransform(1,0,0,1,0,0);
    cb.clearRect(0,0,OS,OS); cr.clearRect(0,0,OS,OS);
    cb.imageSmoothingEnabled=false; cr.imageSmoothingEnabled=false;
    // vizOhneSchild (05.10., Chris: "Die Leute sollten kein Schild tragen"): beim Schleppen
    // keinen Schild am Arm; Waffen unterdrueckt schon vizWaffe:null. Helm/Krone/Ruestung bleiben.
    const arg={...u,vx:vor*5,vy:0,lunge:0,down:false,hop:0,vizJubel:false,vizPose:undefined,vizWaffe:null,vizOhneSchild:true};
    zeichneSprite(cb,arg,ax,ay);
    zeichneSprite(cr,
      pose.griff==="brust"?{...arg,vizJubel:true,vizAniPhase:SANDSACK_TP_UMARMBILD}
      :pose.griff==="greifen"?{...arg,vizJubel:true,vizAniPhase:SANDSACK_TP_GREIFBILD}
      :{...arg,vizAniPhase:SANDSACK_TP_RUHEBILD},ax,ay);
    const T=ay+(HEBEN_KOERPER_STD.oben-46)*Z, S=ay+(HEBEN_KOERPER_STD.unten-46)*Z;
    const A=SANDSACK_KOERPER_ANTEIL;
    const nackY=T+A.nacken*kh, huefY=T+A.huefte*kh, knieY=T+A.knie*kh;
    // Aus (A) nur die Beine: alles oberhalb von knapp unter dem Guertel loeschen — damit
    // auch die im Schrittbild schwingenden Haende (Gehzyklus-Spalten 3-6 auf Hueft-/
    // Guertelhoehe, sprite-handpunkte.md). Rumpf, Arme und Kopf kommen allein aus (B).
    const bis=huefY+3*Z;
    cb.clearRect(0,0,OS,bis);

    const tiefe=pose.knie*0.075*kh+(1-Math.cos(sp*Math.PI*4))*0.5*pose.knie*0.9*Z;
    const knieVor=vor*pose.knie*0.07*kh, beckenZurueck=-vor*pose.knie*0.05*kh;
    const wx=x+wankX, wy=y0;
    const streifen=(quelle,y1,y2,Y1,Y2,o1,o2)=>{
      const d=(Y2-Y1)/(y2-y1), c=(o2-o1)/(y2-y1);
      g.save(); g.transform(1,0,c,d,wx-ax+o1-c*y1,wy-ay+Y1-d*y1);
      g.drawImage(quelle,0,y1,OS,y2-y1,0,y1,OS,y2-y1);
      g.restore();
    };
    // Unterschenkel (Sohle bleibt stehen), dann Oberschenkel bis an die Huefte.
    streifen(sandsackTpBeine,knieY-1,S+3,knieY-1+tiefe*0.45,S+3,knieVor,0);
    streifen(sandsackTpBeine,bis-0.5,knieY+0.6,bis-0.5+tiefe,knieY+0.6+tiefe*0.45,beckenZurueck,knieVor);

    // Rumpf-Transformation: Hueftpunkt der Leinwand -> Weltpunkt, Drehung theta.
    const hX=wx+beckenZurueck, hY=wy-ay+huefY+tiefe;
    const ct=Math.cos(theta), st=Math.sin(theta);
    const welt=(px,py)=>{ const dx=px-ax, dy=py-huefY; return {x:hX+dx*ct-dy*st, y:hY+dx*st+dy*ct}; };
    const imRumpf=(fn)=>{ g.save(); g.translate(hX,hY); g.rotate(theta); g.translate(-ax,-huefY); fn(); g.restore(); };
    // Kopf: zusaetzlich um den Nacken, bei schwerer Last etwas zwischen die Schultern gezogen.
    const kopfWinkel=vor*pose.kopf, kopfSenk=pose.knie*0.6*Z;
    const zeichneKopf=()=>imRumpf(()=>{
      g.translate(ax,nackY+kopfSenk); g.rotate(kopfWinkel); g.translate(-ax,-nackY);
      g.drawImage(sandsackTpRumpf,0,0,OS,nackY+1.5*Z,0,0,OS,nackY+1.5*Z);
    });
    const zeichneRumpf=()=>imRumpf(()=>{
      g.drawImage(sandsackTpRumpf,0,nackY-1,OS,huefY+3*Z-(nackY-1),0,nackY-1,OS,huefY+3*Z-(nackY-1));
    });
    // Sackmitte im Rumpf-Rahmen (Leinwandkoordinaten vor der Drehung).
    const schulter=pose.griff==="schulter";
    // Schulter: hinter dem Kopf auf der Schulterlinie, so weit nach hinten, dass der grosse
    // Chibi-Kopf ihn nicht ganz verdeckt. Brust: vor dem Bauch, Kinn knapp darueber.
    const sackL={x:ax+(schulter?-vor*(0.15*kh+sw*0.10):vor*(0.10*kh+sw*0.16)), y:schulter?T+A.schulter*kh-sh*0.30:T+pose.sackY*kh};
    const sackW=welt(sackL.x,sackL.y);
    o._tragePunkt=sackW;
    const farbe=sandsackHandFarbe(u);
    const strich=(p,q,breite,col)=>{
      g.save(); g.lineCap="round";
      g.strokeStyle=farbe.kontur; g.lineWidth=breite+1.3*Z;
      g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.stroke();
      g.strokeStyle=col; g.lineWidth=breite;
      g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.stroke();
      g.restore();
    };
    const hand=(p,r,dunkel)=>{
      g.save(); g.fillStyle=farbe.kontur;
      g.beginPath(); g.arc(p.x,p.y,r+0.65*Z,0,Math.PI*2); g.fill();
      g.fillStyle=farbe.hand; if(dunkel)g.globalAlpha=0.8;
      g.beginPath(); g.arc(p.x,p.y,r,0,Math.PI*2); g.fill();
      g.restore();
    };
    const armB=1.9*Z, handR=1.25*Z;
    // Pause/Rutscher: der Sack wandert in zeichneBodenSack() vom Trageplatz (o._tragePunkt)
    // auf den Boden und zurueck, die Arme folgen der Sonderhaltung.
    const getragen=o.phase==="hin";

    if(getragen&&schulter){
      // Schulter: Sack liegt hinter dem Kopf auf der Schulter. Der Arm kommt hinter dem Kopf
      // hervor (Schultergelenk am Nacken, vom Kopf verdeckt) und die Hand haelt den Sack
      // oben — der Kopf wird ZULETZT gezeichnet, damit nichts quer uebers Gesicht laeuft.
      zeichneRumpf();
      // Bindeende nach hinten, Enden haengen ueber die Schulter (05.10.).
      imRumpf(()=>sandsackVizZeichneSack(sackL.x,sackL.y+zit*0.3,sk,stufe,g,true,{richtung:-vor,haengen:0.6}));
      const H=welt(sackL.x+vor*sw*0.12,sackL.y-sh*0.42+zit*0.3);
      const E=welt(ax-vor*0.05*kh,T+0.50*kh);
      strich(E,H,armB,farbe.aermel); hand(H,handR);
      zeichneKopf();
    }else if(getragen){
      // Brust: Sack vor dem Bauch, Kinn knapp darueber. Der angewinkelte Arm des Umarm-Bilds
      // (SANDSACK_TP_UMARMBILD) fuehrt vor den Bauch; der gezeichnete Unterarm setzt ihn
      // waagrecht unter dem Sack nach vorn fort, die Hand fasst die vordere Unterkante. Die
      // hintere Hand greift oben vorn an.
      zeichneRumpf();
      zeichneKopf();
      imRumpf(()=>sandsackVizZeichneSack(sackL.x+zit*0.4,sackL.y+zit*0.3,sk,stufe,g,true,{richtung:vor}));
      hand(welt(sackL.x+vor*sw*0.40+zit*0.4,sackL.y-sh*0.36),handR*0.9,true);
      const uy=sackL.y+sh*0.36;
      const E=welt(ax-vor*0.04*kh,uy), H=welt(sackL.x+vor*sw*0.40+zit*0.4,uy);
      strich(E,H,armB,farbe.aermel); hand(H,handR);
    }else{
      // Pause/Rutscher: Sack am Boden (bzw. auf dem Weg dorthin/zurueck), Figur darueber.
      zeichneBodenSack();
      zeichneRumpf();
      zeichneKopf();
      if(pose.griff==="knie"){
        // Pause: Hand auf dem vorderen Knie abgestuetzt (beim Buecken zeigen die Arme des
        // Umarm-Bilds von selbst nach unten zum Sack, ohne zusaetzlichen Strich).
        const E=welt(ax+vor*0.06*kh,T+0.56*kh);
        const K={x:wx+knieVor+vor*1.2*Z, y:wy-ay+knieY+tiefe*0.45-1*Z};
        strich(E,K,armB,farbe.aermel); hand(K,handR);
      }
    }
    return welt(ax,T);
  }

  // FIGUR MIT SACK (Paket 2, seit 05.10. ueber zeichneSandsackTragePose() oben): hin = Pose
  // der Last-Stufe, Rutscher/Pause = eigene Pantomimen-Haltungen, rueck = leer, normaler
  // Gang mit Armschwung — der Kontrast "beladen/leer" ist Teil der Erzaehlung (Fable 3.5).
  function zeichneSandsackTraeger(u,side,zoneX0,zoneW,laneY){
    const s=u.vizSandsackStation||0, x0=zoneX0+s*zoneW, x1=x0+zoneW;
    const phase=u.vizSandsackPhase||"hin", pp=u.vizSandsackPhaseP||0;
    let x;
    if(phase==="hin")x=x0+(x1-x0)*Math.min(1,pp*1.08);
    else if(phase==="rutscher"||phase==="pause")x=x0+(x1-x0)*0.55;
    else x=x1-(x1-x0)*Math.min(1,pp*1.08);
    const fussY=laneY;
    const puste=u.vizPuste==null?1:u.vizPuste;
    // BLICKRICHTUNG (05.10., Nebenbefund): BEIDE Bahnen laufen von x0 nach x1, also nach
    // rechts (Fable 2.1 "zwei Bahnen, gleiche Richtung"). Die Paket-2-Fassung setzte
    // side===0?1:-1 — der Gast lief damit auf dem Hinweg rueckwaerts (Blick nach links).
    // Mit einer Vorbeuge-Haltung waere das ein Ruecklehnen gegen die Laufrichtung.
    const vorRichtung=1;
    let kopf;
    if(phase==="rueck"){
      const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
      ctx.save();
      ctx.translate(x,fussY); ctx.rotate(-0.03); ctx.translate(-x,-fussY);
      zeichneSprite(ctx,{...u,vx:-1,vy:0,lunge:0,down:false,vizOhneSchild:true},x,fussY-19);
      ctx.restore();
      kopf={x,y:fussY-19-46*Z+HEBEN_KOERPER_STD.oben*Z};
    }else{
      const stufeIdx=Math.max(0,SANDSACK_VIZ_STUFEN.indexOf(sandsackVizStufe(u.vizSandsackKg||0)));
      kopf=zeichneSandsackTragePose(ctx,u,x,fussY,{vor:vorRichtung,stufeIdx,puste,phase,pp,t:sandsackSzeneT});
    }
    sandsackVizPusteRing(kopf.x,kopf.y-10,puste);
    if(puste<0.4&&phase!=="rueck"){
      ctx.fillStyle="rgba(207,227,255,.75)";
      ctx.beginPath(); ctx.arc(kopf.x+3*vorRichtung,kopf.y+6+((sandsackSzeneT*3)%6),1.3,0,Math.PI*2); ctx.fill();
    }
  }

  // BUEHNENBILD "DER HOF" (Fable-Papier Abschnitt 2): zwei Bahnen, drei Stationen (Depot/
  // Steg/Rampe & Silo — SANDSACK_STATIONEN[*].fableLabel, reines Flavour-Feld aus Paket 1),
  // Silo als Spielstand-ohne-Zahl (2.3), Wartezone hinter dem Depot (2.4), Taktik-Badge
  // (4.3). Alles Canvas-Formen, kein neues Sprite-Blatt (Ehrlichkeits-Prinzip, Fable 7.3).
  function zeichneSandsackBuehne(art){
    if(!SANDSACK_SZENE)sandsackSzeneBauen();
    if(!SANDSACK_SZENE)return;
    if(!sandsackSzenePublikumAn){ tonLoopStart("gewichtheben"); sandsackSzenePublikumAn=true; }
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#181c24"); g.addColorStop(0.55,"#101319"); g.addColorStop(1,"#0a0b0e");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    ctx.textAlign="center"; ctx.textBaseline="middle";
    // Review-Auflage PR #1150: H*0.08/H*0.14 lag genau unter der bestehenden Spielstand-HUD
    // (Team-Boxen/Uhr, oberer Bildrand) und war dort unleserlich -- auf H*0.20/H*0.26
    // verschoben, klar unterhalb der HUD und mit Abstand ueber den Bahnen (ab H*0.36).
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d6ac36";
    ctx.fillText("SANDSACK-RENNEN",W/2,H*0.20);
    ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
    ctx.fillText(sandsackBadgeText(0)+"   ·   "+sandsackBadgeText(1),W/2,H*0.26);

    const laneY=[H*0.36,H*0.62], laneH=H*0.17;
    const zoneX0=W*0.08, zoneX1=W*0.92, zoneW=(zoneX1-zoneX0)/SANDSACK_STATIONEN.length;
    const FLOOR=["#3b3426","#20242c","#181c22"];

    SANDSACK_STATIONEN.forEach((station,s)=>{
      const x0=zoneX0+s*zoneW;
      [0,1].forEach(side=>{
        ctx.fillStyle=FLOOR[s]; ctx.globalAlpha=0.55;
        ctx.fillRect(x0,laneY[side]-laneH/2,zoneW,laneH); ctx.globalAlpha=1;
      });
    });
    ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1;
    SANDSACK_STATIONEN.forEach((station,s)=>{
      const x0=zoneX0+s*zoneW;
      if(s>0){ ctx.beginPath(); ctx.moveTo(x0,laneY[0]-laneH/2-8); ctx.lineTo(x0,laneY[1]+laneH/2+8); ctx.stroke(); }
      ctx.font="400 9px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(255,255,255,.6)";
      ctx.fillText(station.fableLabel,x0+zoneW/2,laneY[0]-laneH/2-12);
    });
    ctx.strokeStyle="rgba(255,255,255,.14)";
    [0,1].forEach(side=>{
      ctx.beginPath(); ctx.moveTo(zoneX0,laneY[side]+laneH/2); ctx.lineTo(zoneX1,laneY[side]+laneH/2); ctx.stroke();
      ctx.save(); ctx.strokeStyle=(side===0?css("--home"):css("--away"))||"rgba(255,255,255,.3)";
      ctx.globalAlpha=0.35; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(zoneX0,laneY[side]+laneH/2); ctx.lineTo(zoneX1,laneY[side]+laneH/2); ctx.stroke();
      ctx.restore();
    });

    // Depot-Stapel (Station 0): noch nicht abgeholte Saecke dieser Seite, als Pyramide.
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      const stationTrips=seite.trips.filter(t=>t.stationIdx===0);
      const rest=stationTrips.filter(t=>sandsackSzeneT<t.start).length;
      const bx=zoneX0+16, by=laneY[side]+laneH/2-6;
      for(let i=0;i<Math.min(rest,6);i++)
        sandsackVizZeichneSack(bx+(i%3)*5,by-6-Math.floor(i/3)*9,0.8,SANDSACK_VIZ_STUFEN[0],undefined,false,{richtung:i%2?-1:1});
    });

    // Silo je Seite am rechten Rand der letzten Station — Fuellstand statt Zahl (2.3).
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      const gesamtKg=seite.trips.reduce((s,t)=>s+t.kg,0)||1;
      const abgeliefertKg=seite.trips.filter(t=>sandsackSzeneT>=t.start+t.dauer).reduce((s,t)=>s+t.kg,0);
      const fuell=Math.max(0,Math.min(1,abgeliefertKg/gesamtKg));
      const sx=zoneX1-20, sTop=laneY[side]-laneH/2-6, sH=laneH+10, sW=16;
      ctx.fillStyle="#3a3f4c"; ctx.fillRect(sx,sTop,sW,sH);
      ctx.fillStyle="#0c0d10"; ctx.fillRect(sx+2,sTop+2,sW-4,sH-4);
      const farbe=(side===0?css("--home"):css("--away"))||(side===0?"#8ab4f8":"#f28b82");
      const fH=(sH-4)*fuell;
      ctx.fillStyle=farbe; ctx.fillRect(sx+2,sTop+2+(sH-4-fH),sW-4,fH);
      if(fuell>=0.999){ ctx.save(); ctx.globalAlpha=0.5; ctx.fillStyle=farbe;
        ctx.fillRect(sx-3,sTop-3,sW+6,sH+6); ctx.restore(); }
      ctx.font="700 8px Georgia,serif"; ctx.fillStyle="#cfd6e3";
      const erledigt=seite.trips.filter(t=>sandsackSzeneT>=t.start+t.dauer).length;
      ctx.fillText(erledigt+"/"+seite.trips.length,sx+sW/2,sTop+sH+9);
    });

    // Wartezone hinter dem Depot: wer gerade keinen Trip faehrt.
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      const wartend=seite.u6.filter(u=>!u.vizSandsackAktiv);
      if(wartend.length)
        // Kopien mit vizOhneSchild (05.10.): auch wer am Depot wartet, traegt keinen Schild —
        // sonst taucht er zwischen zwei Gaengen auf und verschwindet wieder.
        zeichneTeambank(wartend.map(u=>({...u,vizOhneSchild:true})),side,{x0:W*0.015,x1:W*0.065,fussY:laneY[side]+laneH/2+6},0.7,0);
    });

    // Taktik-Badge am Bahnanfang (4.3), bleibt den ganzen Lauf sichtbar.
    ctx.textAlign="left";
    [0,1].forEach(side=>{
      ctx.font="700 9px Georgia,'Times New Roman',serif";
      ctx.fillStyle=(side===0?css("--home"):css("--away"))||(side===0?"#8ab4f8":"#f28b82");
      ctx.fillText(sandsackBadgeText(side),zoneX0,laneY[side]-laneH/2-24);
    });

    // Aktive Traeger je Seite.
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      seite.u6.forEach(u=>{ if(u.vizSandsackAktiv)zeichneSandsackTraeger(u,side,zoneX0,zoneW,laneY[side]); });
    });
  }

  // =====================================================================================
  // SANDSACK WEG C PARALLEL — STUFE 3: SICHTBARKEIT DER FLAG-10-SCHICHT (06.10., docs/design/
  // gewichtheben-sandsack-wegc-parallel-stufe3-sichtbarkeit-06-10.md). Das Bild der freien
  // Stationswahl (BUEHNE_FLAGS.gewichthebenSandsack=10) im ECHTEN Spiel: sechs gegen sechs,
  // alle gleichzeitig, drei Stationen, 150-s-Schicht. Gebaut NUR von build() (Live-Pfad) aus
  // SANDSACK_PAR_FILM, nie von MOTOREN[bd].bau() — die Messung sieht die Szene nie.
  //
  // REINE ANZEIGE (Klasse A): kein rr(), kein Schreiben in u.summe/u.last*/u.par*/SANDSACK_WEGC,
  // nur Lesen des Films und viz-Felder (vizAniPhase/vizPuste). Der Film ist KEINE Heuristik:
  // sandsackFreiLauf() hat jeden Abschnitt jedes Traegers mit Zeit, Ort, Last und Erschoepfung
  // protokolliert (Pause, Aufheben, Tragen, Wuchten, Gehen, Ablegen, Rast, Warten, Direkt-
  // uebergabe, Stationswechsel). Die Szene spielt genau das 1:1 ab (Simulationssekunde =
  // Zuschausekunde). Rekonstruiert ist nur, WO innerhalb einer Teilstrecke der Rutscher passiert
  // (bei 45 % des Wegs, wie in Stufe 3 der Laeufe) — Beginn, Ende und Zeitverlust sind exakt.
  //
  // DARSTELLUNG ZWOELF GLEICHZEITIGER TRAEGER: eine gerade Bahn je Station und Team (Stapel bei
  // 0 / 8 / 16 m, Silo bei 24 m), die drei Stationen als drei REIHEN untereinander, die beiden
  // Teams gespiegelt (Heim laeuft nach rechts, Gast nach links, beide Silos in der Mitte). Damit
  // steht jede Station in einer eigenen Bildzone, und die Geometrie bleibt woertlich die der
  // Mechanik (der Stapel von Station 2 liegt genau ueber der Ablage von Station 1). KAMERA:
  // eine Fokus-Reihe (Regie mit Vorschau auf den Film: Rutscher > Pause/Wechsel > Direkt-
  // uebergabe; ohne Ereignis ein langsamer Rundgang), die groesser und heller gezeigt wird; die
  // anderen beiden bleiben sichtbar, nur kleiner.
  //
  // WERTUNG: angezeigt wird SILO-KG (CHRIS' ENTSCHEIDUNG, Task #74 — Silo-kg statt Arbeitswert,
  // Default seitdem freiWertung:0). Arbeitswert bleibt als Diagnosewert daneben sichtbar
  // (Doku freie Stationswahl, Abschnitt 3 und 10.1 beschreiben die offene Frage von vor der
  // Entscheidung).
  // =====================================================================================
  // DIE SCHICHT (29.11.): Spieldauer-Zielband (Chris 29.11.: mindestens 3 Minuten, etwa 3 bis 5) -- Auftakt 3 -> 6 s, Aufstellung 3,5 -> 12 s
  // (die Startaufstellung nach Kraft steht lesbar da), Schluss 5 -> 12,5 s (Endstand); die Schicht selbst (150 s) und damit jede Messzahl bleiben.
  const SSP_AUFTAKT=6.0, SSP_AUFSTELLUNG=12.0, SSP_SCHLUSS=12.5;
  const SSP_FOKUS_HALTEN=3.0, SSP_FOKUS_VORSCHAU=2.0, SSP_FOKUS_RUNDGANG=9.0, SSP_FOKUS_BLENDE=0.6;
  // Reihenbereich: oben liegt die HTML-Spielstandleiste ueber der Leinwand (Paket-2-Fund:
  // H*0.08/0.14 war dort unleserlich), unten das Band mit Uhr, Silo-kg und Belegung.
  const SSP_REIHE_Y0=104, SSP_REIHE_Y1=412;
  const SSP_RAND=58, SSP_SILO_ABSTAND=50, SSP_SILO_B=30;
  const SSP_KG_SKALA=6500; // Silo-Fuellstand: kg je Turm (gemessen ~4800 je Seite, Doku 0)
  const SSP_REIHE_FARBE=["#2f2a20","#2a2620","#23252b"];
  const SSP_WAHL_TEXT={normal:"ABLAGE", durch:"DURCH!", erzwungen:"DURCH", direkt:"DIREKT"};
  const sspZeit=(s)=>{ const v=Math.max(0,s); const m=Math.floor(v/60), r=Math.floor(v-60*m);
    return m+":"+(r<10?"0":"")+r; };
  const sspName=(u)=>((u&&u.n)||"").split(" ")[0]||"Jemand";
  const sspTeam=(side)=>(VEREIN[side]&&VEREIN[side].name)||(side===0?"Heim":"Gast");
  const sspFarbe=(side)=>(side===0?css("--home"):css("--away"))||(side===0?"#8ab4f8":"#f28b82");
  const sspGlatt=(k)=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };

  // GEOMETRIE: Meter g auf der gemeinsamen Bahn (0 = Stapel Station 1, Dmax = Silo) -> x.
  function sspGeo(){
    const F=SANDSACK_PAR_FILM; const Dmax=F?Math.max(...F.stationen.map(s=>s.d)):24;
    const xSilo=W/2-SSP_SILO_ABSTAND, pxm=(xSilo-SSP_RAND)/Dmax;
    return {Dmax, pxm, xSilo};
  }
  const sspX=(geo,side,g)=>side===0?SSP_RAND+g*geo.pxm:W-SSP_RAND-g*geo.pxm;
  // Meter auf der gemeinsamen Bahn aus Station s und Position x (Meter ab dem eigenen Stapel).
  const sspGVon=(sz,s,x)=>sz.Dmax-sz.stationen[s].d+x;

  // ZEIT IN DER SCHICHT (tau): -1 vor der Hupe, sonst 0..T.
  function sspTau(sz){
    if(!sz)return -1;
    if(sz.t<sz.laufVon)return -1;
    return Math.min(sz.T,sz.t-sz.laufVon);
  }
  function sspAbschnitt(sz){
    if(sz.t<SSP_AUFTAKT)return "auftakt";
    if(sz.t<sz.laufVon)return "aufstellung";
    if(sz.t<sz.schlussVon)return "schicht";
    return "schluss";
  }

  // RUTSCHER-ZEITPUNKT einer Teilstrecke: der Zeitverlust steht im Film, der Ort ist wie in der
  // Laeufe-Szene auf 45 % des Wegs gesetzt (Bewegung mit gleichmaessigem Tempo). Laeuft die
  // Teilstrecke ueber die Schlusshupe, rutscht der Sack spaetestens 0,5 s vor der Hupe — die
  // Mechanik zaehlt den Rutscher (gewuerfelt beim Losgehen), also soll man ihn auch sehen.
  function sspRutschAnteil(r,T){
    const m=Math.max(1e-6,(r.t1-r.t0)-(r.rutZeit||0));
    if(T!=null&&r.t0+0.45*m>T-0.5)return Math.max(0,Math.min(0.45,(T-0.5-r.t0)/m));
    return 0.45;
  }
  function sspRutschVon(r,T){ const m=Math.max(1e-6,(r.t1-r.t0)-(r.rutZeit||0)); return r.t0+sspRutschAnteil(r,T)*m; }

  // STUFE DER TRAGE-POSE je Station (Auftrag Punkt 2): Station 1 bleibt bei den leichten Stufen
  // (1, gedoppelt 2), Station 2 bei den mittleren (3/4), Station 3 bei den schweren (5/6). Die
  // obere Stufe der Station waehlt die RELATIVE Last kg/K (K = Traglast des Spielers): wer an
  // seiner Grenze traegt, kaempft sichtbar mehr als ein Kraftpaket mit demselben Sack.
  function sspStufe(s,kg,u){
    const K=sandsackKetteKap(u).K, r=kg/Math.max(1,K);
    if(s===0)return kg>=60?1:0;
    if(s===1)return r>=0.75?3:2;
    return r>=0.95?5:4;
  }

  // HOEHEPUNKTE aus dem Film (fuer Regie, Ticker und Etiketten): Rutscher, Zwangspause,
  // Stationswechsel, Direktuebergabe, Durchpowern (frei/erzwungen), Ablage.
  function sspHoehepunkte(sz){
    const L=[];
    sz.seiten.forEach(S=>{
      S.traeger.forEach(tr=>tr.spur.forEach(r=>{
        if(r.t0>sz.T)return;
        if(r.typ==="trag"&&r.rut){ const ts=sspRutschVon(r,sz.T);
          if(ts<=sz.T)L.push({t:ts, side:S.side, i:tr.i, s:r.s, typ:"rutscher", prio:4, kg:r.kg, dauer:r.rutZeit}); }
        else if(r.typ==="pause")L.push({t:r.t0, side:S.side, i:tr.i, s:r.s, typ:"pause", prio:3, kg:r.kg, dauer:r.t1-r.t0});
        else if(r.typ==="wechsel")L.push({t:r.t0, side:S.side, i:tr.i, s:r.nach, von:r.s, nach:r.nach, typ:"wechsel", prio:3, dauer:r.t1-r.t0});
        else if(r.typ==="uebergabe"&&r.rolle==="gibt")L.push({t:r.t0, side:S.side, i:tr.i, an:r.an, s:r.s, typ:"direkt", prio:2, kg:r.kg});
      }));
      S.entsch.forEach(e=>{
        if(e.t>sz.T)return;
        if(e.wahl==="durch"||e.wahl==="erzwungen")L.push({t:e.t, side:S.side, i:e.i, s:e.s, typ:e.wahl, prio:e.wahl==="durch"?1:0.6, kg:e.kg});
        else if(e.wahl==="normal")L.push({t:e.t, side:S.side, i:e.i, s:e.s, typ:"ablage", prio:0.5, kg:e.kg, an:e.an});
      });
    });
    L.sort((a,b)=>a.t-b.t||b.prio-a.prio);
    return L;
  }

  // REGIE (Kamera-Fokus): vorab aus dem Film geplant, also eine reine Funktion der Szenenzeit
  // (Vorspulen und Bildfolge liefern dasselbe). Alle 0,1 s: Fokus mindestens SSP_FOKUS_HALTEN
  // halten; dann auf die Reihe mit dem wichtigsten Ereignis der naechsten SSP_FOKUS_VORSCHAU
  // Sekunden schneiden (Prioritaet >= 2), sonst nach SSP_FOKUS_RUNDGANG Sekunden zur naechsten
  // Reihe weiter. Ein bevorstehendes, gleich wichtiges Ereignis in der jetzigen Reihe haelt sie.
  function sspFokusPlan(sz){
    const L=sz.hoehepunkte.filter(h=>h.prio>=2);
    const erst=L.length?L[0].s:2;
    const plan=[{t:0, row:erst, grund:null}];
    let f=erst, seit=0;
    for(let k=1;k*0.1<=sz.T+1e-9;k++){
      const t=k*0.1;
      if(t-seit<SSP_FOKUS_HALTEN)continue;
      let best=null, hier=null;
      for(const h of L){
        if(h.t<t)continue; if(h.t>t+SSP_FOKUS_VORSCHAU)break;
        if(h.s===f){ if(!hier||h.prio>hier.prio)hier=h; continue; }
        if(!best||h.prio>best.prio)best=h;
      }
      if(best&&(!hier||best.prio>hier.prio)){ f=best.s; seit=t; plan.push({t, row:f, grund:best}); }
      else if(!hier&&t-seit>=SSP_FOKUS_RUNDGANG){ f=(f+1)%3; seit=t; plan.push({t, row:f, grund:null}); }
    }
    return plan;
  }
  // Gewicht je Reihe (0..1) zur Schichtzeit tau; vor und nach der Schicht alle 0 (gleich gross).
  function sspFokusGewichte(sz){
    const w=[0,0,0];
    const ab=sz?sspAbschnitt(sz):null;
    if(!sz||(ab!=="schicht"&&ab!=="schluss"))return {w, row:-1, grund:null};
    const tau=ab==="schluss"?sz.T:sspTau(sz), P=sz.fokus;
    let k=0; while(k+1<P.length&&P[k+1].t<=tau)k++;
    const b=sspGlatt((tau-P[k].t)/SSP_FOKUS_BLENDE);
    w[P[k].row]+=k===0?1:b;
    if(k>0)w[P[k-1].row]+=1-b;
    // KEIN RUCK (29.11., Sichtpruefung: bis 35 px in einem Bild bei der Schlusshupe): beim Schichtbeginn ein-, nach der Hupe
    // ausblenden statt von jetzt auf gleich zwischen gleich grossen Reihen und der Fokus-Reihe zu springen.
    const an=ab==="schluss"?1-sspGlatt((sz.t-sz.schlussVon)/SSP_FOKUS_BLENDE):sspGlatt((sz.t-sz.laufVon)/SSP_FOKUS_BLENDE);
    for(let i=0;i<3;i++)w[i]*=an;
    return {w, row:P[k].row, grund:P[k].grund, seit:P[k].t};
  }
  // REIHEN-LAYOUT aus den Fokus-Gewichten: Hoehe, Fusslinie, Figurenmassstab.
  function sspReihen(sz){
    const {w}=sspFokusGewichte(sz);
    const extra=0.8, summe=3+extra*(w[0]+w[1]+w[2]), Hb=SSP_REIHE_Y1-SSP_REIHE_Y0;
    let y=SSP_REIHE_Y0;
    return [0,1,2].map(s=>{ const h=Hb*(1+extra*w[s])/summe;
      const r={s, top:y, h, fuss:y+h*0.84, sk:0.84+0.30*w[s], w:w[s]}; y+=h; return r; });
  }

  // SZENE BAUEN (aus build(), nur wenn baueSandsackParallelFrei() einen Film hinterlassen hat).
  function sandsackParSzeneBauen(){
    const F=SANDSACK_PAR_FILM; if(!F)return null;
    const T=F.T, Dmax=Math.max(...F.stationen.map(s=>s.d));
    const laufVon=SSP_AUFTAKT+SSP_AUFSTELLUNG, schlussVon=laufVon+T, gesamt=schlussVon+SSP_SCHLUSS;
    const seiten=F.seiten.map(S=>{
      const traeger=S.traeger.map((tr,i)=>{
        const u=TEILNEHMER.find(x=>x.side===S.side&&x.n===tr.u.n)||tr.u;
        const spur=(S.spuren[i]||[]).slice().sort((a,b)=>a.t0-b.t0||a.t1-b.t1);
        return {i, u, side:S.side, start:tr.start, aw:tr.aw, schwelle:tr.schwelle||50, spur, idx:0};
      });
      // BEITRAG je Spieler (Boxscore, Auftrag Punkt 6): jeder bis zur Hupe abgelieferte Sack
      // verteilt sein Gewicht (Silo-kg, Chris' Entscheidung Task #74) nach GETRAGENEN METERN auf
      // alle, die ihn getragen haben (Ablage und Direktuebergabe teilen einen Sack), gutgeschrieben
      // im Moment der Ablieferung. Die Summe je Team ist genau das Silo-kg der Mannschaftswertung.
      // `aw` (Arbeitswert) bleibt daneben erhalten, nur als Diagnosewert (s. sandsackFreiMass()).
      // (29.11.) dieselbe Rechnung wie die Buchung: sspGutschriftAus() (Wertung im einen Mass, ghSchichtStand()).
      const gutschrift=sspGutschriftAus(S.spuren,T,F.sekJeKg);
      return {side:S.side, traeger, haufen:S.haufen, entsch:S.entsch, lieferungen:S.lieferungen,
        gutschrift, arbeitEnde:S.arbeit, kgEnde:S.kg};
    });
    const sz={t:0, gesamt, laufVon, schlussVon, T, Dmax, stationen:F.stationen, sekJeKg:F.sekJeKg,
      sieger:ghSchichtSieger(), wertung:F.wertung, fertig:false, seiten, ereignisse:[], fokus:null, hoehepunkte:null};
    sz.hoehepunkte=sspHoehepunkte(sz);
    sz.fokus=sspFokusPlan(sz);
    sspEreignisseBauen(sz);
    SANDSACK_PAR_SZENE=sz;
    return sz;
  }

  // TICKER UND TON. Jede Zeile steht mit Szenenzeit fest und wird AM MOMENT geschrieben, an dem
  // sie im Bild passiert. Wechsel, Rutscher und Zwangspausen immer; Direktuebergabe und
  // Durchpowern sind zu haeufig fuer den Ticker (rund 120 Entscheidungen je Schicht): die erste
  // Direktuebergabe je Team immer, danach nur in der Fokus-Reihe und mit Mindestabstand.
  function sspEreignisseBauen(sz){
    const E=sz.ereignisse, add=(t,fn)=>E.push({t,fn,getan:false});
    const T0=sz.laufVon, st=sz.stationen;
    const tr=(side,i)=>sz.seiten[side].traeger[i];
    add(0.2,()=>feed(0,"Sandsack-Schicht: "+sz.seiten[0].traeger.length+" gegen "+sz.seiten[1].traeger.length+
      ", alle gleichzeitig an drei Stationen, "+Math.round(sz.T)+" Sekunden. "+(ghSchichtModus()==="solo"?"Gewertet werden Solo-Duelle (Slot gegen Slot nach Beitrag zum Silo-kg).":"Gewertet wird der Team-Score: Silo-kg."),false,undefined,"aufstellung"));
    add(SSP_AUFTAKT+0.2,()=>sz.seiten.forEach(S=>{
      const teil=[2,1,0].map(s=>"Station "+(s+1)+": "+(S.traeger.filter(x=>x.start===s).map(x=>sspName(x.u)).join(" & ")||"—"));
      feed(S.side,sspTeam(S.side)+" — "+teil.join(" · ")+".",false,undefined,"aufstellung");
    }));
    add(T0,()=>{ sfx("gewichtheben","hupe"); feed(0,"Hupe — die Schicht läuft.",false,undefined,"zwischenstand"); });
    const ersteDirekt=[false,false];
    let letzteEntschZeile=-99;
    const fokusZu=(t)=>{ let k=0; while(k+1<sz.fokus.length&&sz.fokus[k+1].t<=t)k++; return sz.fokus[k].row; };
    for(const h of sz.hoehepunkte){
      const a=tr(h.side,h.i), name=sspName(a.u), wo="Station "+(h.s+1);
      if(h.typ==="wechsel"){
        add(T0+h.t,()=>feed(h.side,name+" wechselt von Station "+(h.von+1)+" zu Station "+(h.nach+1)+".",false,undefined,"zwischenstand"));
      }else if(h.typ==="rutscher"){
        add(T0+h.t,()=>{ feed(h.side,name+" rutscht der Sack weg — "+h.kg+" kg an "+wo+".",false,undefined,"rutscher"); sfx("gewichtheben","sack_fall"); });
      }else if(h.typ==="pause"){
        add(T0+h.t,()=>{ feed(h.side,name+" muss verschnaufen ("+wo+") — zu lange ohne Rast.",false,undefined,"pause"); sfx("gewichtheben","keuchen"); });
      }else if(h.typ==="direkt"){
        const b=tr(h.side,h.an);
        const imFokus=fokusZu(h.t)===h.s;
        if(!ersteDirekt[h.side]||(imFokus&&h.t-letzteEntschZeile>=6)){
          const erste=!ersteDirekt[h.side]; ersteDirekt[h.side]=true; letzteEntschZeile=h.t;
          add(T0+h.t,()=>{ feed(h.side,(erste?"Erste Direktübergabe: ":"")+name+" gibt "+sspName(b.u)+" den Sack direkt in die Hand ("+wo+", keine Rast).",false,undefined,"zwischenstand",undefined,undefined,"routine"); sfx("gewichtheben","uebergabe"); });
        }
      }else if(h.typ==="durch"){
        if(fokusZu(h.t)===h.s&&h.t-letzteEntschZeile>=6){
          letzteEntschZeile=h.t;
          add(T0+h.t,()=>feed(h.side,name+" powert durch bis zum Silo ("+wo+", "+h.kg+" kg) statt abzulegen.",false,undefined,"zwischenstand",undefined,undefined,"routine"));
        }
      }
    }
    for(let m=30;m<sz.T;m+=30)add(T0+m,()=>{ const st2=sspStand(), gs=ghSchichtStand(m); feed(0,"Zwischenstand nach "+sspZeit(m)+": "+(gs.modus==="solo"?"Duelle "+gs.text+", ":"")+"Silo "+
      Math.round(st2.kg[0])+" : "+Math.round(st2.kg[1])+" kg (Arbeitswert "+Math.round(st2.aw[0])+" : "+Math.round(st2.aw[1])+").",false,undefined,"zwischenstand"); });
    add(sz.schlussVon,()=>{
      sfx("gewichtheben","hupe");
      const s=sz.sieger, st2=sspStand(), gs=ghSchichtStand(Infinity);
      feed(s==null?0:s,"Schlusshupe — "+(s==null?"unentschieden"+(gs.modus==="solo"?" ("+gs.text+" Duelle)":""):sspTeam(s)+" gewinnt die Schicht"+(gs.modus==="solo"?" ("+gs.text+" Duelle)":""))+". Silo "+Math.round(st2.kg[0])+" : "+Math.round(st2.kg[1])+
        " kg (Arbeitswert "+Math.round(st2.aw[0])+" : "+Math.round(st2.aw[1])+").",false,undefined,"laufsieg");
      sfx("gewichtheben","laufsieg");
      if(s!=null)teamFeierAusloesen(s,"gross",null);
    });
    E.sort((a,b)=>a.t-b.t);
  }

  // ===== DIE SCHICHT: WERTUNG IM EINEN MASS (29.11., docs/design/gewichtheben-schicht-bau-29-11.md) =====
  // Eine Quelle fuer Kopf (#score, #kmitte), Banner, Endstand UND Buchung (spieleBuehneHeben): ghSchichtStand(). Team-Score = Silo-kg
  // je Seite (die abgelieferten Kilogramm); Solo-Duelle = Slot i gegen Slot i nach dem eigenen BEITRAG zum Silo-kg (jeder bis zur Hupe
  // abgelieferte Sack verteilt sein Gewicht nach getragenen Metern auf alle, die ihn getragen haben, sspGutschriftAus()), verglichen
  // auf ganze kg wie im Boxscore, Gleichstand = Remis (½ : ½, kein verdeckter Tiebreak). Die Summe der Beitraege je Seite ist das
  // Silo-kg der Seite. `u.schichtSlot` (Aufstellungs-Slot, bauBuehne) steht NUR im Schicht-Format.
  function ghSchichtModus(){
    if(GH_WM_EXPLIZIT==="team"||GH_WM_EXPLIZIT==="solo")return GH_WM_EXPLIZIT;
    return wertungsModusVon("gewichtheben")==="team"?"team":"solo";
  }
  function sspGutschriftAus(spuren,T,sekJeKg){
    const sp=spuren.map(a=>(a||[]).slice().sort((x,y)=>x.t0-y.t0||x.t1-y.t1));
    const legs=new Map();
    sp.forEach((spur,i)=>spur.forEach(r=>{ if(r.typ==="trag"&&r.sack){ const l=legs.get(r.sack)||[]; l.push({i, len:r.len}); legs.set(r.sack,l); } }));
    const gutschrift=[];
    sp.forEach((spur,i)=>spur.forEach(r=>{
      if(r.typ!=="wucht"||!(r.t1<=T)||!r.sack)return;
      const aw=r.kg*sekJeKg[r.s], kg=r.kg, l=legs.get(r.sack)||[{i, len:1}];
      const sum=l.reduce((a,x)=>a+x.len,0)||1;
      for(const x of l)gutschrift.push({t:r.t1, i:x.i, aw:aw*x.len/sum, kg:kg*x.len/sum});
    }));
    gutschrift.sort((a,b)=>a.t-b.t);
    return gutschrift;
  }
  let GH_GUTSCHRIFT_CACHE=null;
  function ghSchichtGutschrift(F){
    if(GH_GUTSCHRIFT_CACHE&&GH_GUTSCHRIFT_CACHE.F===F)return GH_GUTSCHRIFT_CACHE.G;
    const G=F.seiten.map(S=>sspGutschriftAus(S.spuren,F.T,F.sekJeKg));
    GH_GUTSCHRIFT_CACHE={F,G}; return G;
  }
  // tau: Schichtzeit (Sekunden); ab F.T der Endstand. Gibt null ohne Schicht.
  function ghSchichtStand(tau){
    const F=SANDSACK_PAR_FILM; if(!F)return null;
    const T=F.T, ende=!(tau<T), t=ende?T:tau, modus=ghSchichtModus();
    const G=ghSchichtGutschrift(F);
    const jeTraeger=(side)=>{ const o=F.seiten[side].traeger.map(()=>0); for(const g of G[side])if(g.t<=t+1e-9)o[g.i]+=g.kg; return o; };
    if(modus==="solo"){
      const k=[0,1].map(jeTraeger);
      const jeSlot=(side)=>{ const m=new Map(); F.seiten[side].traeger.forEach((tr,i)=>{ const sl=tr.u&&tr.u.schichtSlot; if(sl!=null)m.set(sl,Math.round(k[side][i])); }); return m; };
      const A=jeSlot(0), B=jeSlot(1); let a=0, b=0; const paare=[];
      for(const sl of [...A.keys()].sort((x,y)=>x-y)){
        if(!B.has(sl))continue;
        const va=A.get(sl), vb=B.get(sl);
        if(!ende&&va===0&&vb===0)continue;
        const r=va>vb?1:va<vb?0:0.5; a+=r; b+=1-r; paare.push([sl,va,vb,r]);
      }
      return {modus, a, b, text:fmtBrettpunkte(a)+" : "+fmtBrettpunkte(b), einheit:null, paare, kg:[0,1].map(sd=>Math.round(k[sd].reduce((x,y)=>x+y,0)))};
    }
    const kg=[0,1].map(side=>Math.round(ende?F.seiten[side].kg:F.seiten[side].lieferungen.filter(l=>l.t<=t+1e-9).reduce((x,l)=>x+l.kg,0)));
    return {modus, a:kg[0], b:kg[1], text:kg[0]+" : "+kg[1], einheit:"kg", kg};
  }
  // Sieger der Schicht im gewaehlten Mass (null = Remis).
  function ghSchichtSieger(){ const st=ghSchichtStand(Infinity); return !st||st.a===st.b?null:(st.a>st.b?0:1); }
  function ghWertungWort(){ return ghSchichtModus()==="solo"?"Solo-Duelle":"Silo-kg · Team-Score"; }

  // STAND IM BILD: Arbeitswert, Silo-kg und Saecke je Seite bis zur gezeigten Schichtzeit (dieselben
  // Lieferungen, dieselbe Reihenfolge, dieselbe Rechnung wie die Mannschaftswertung).
  function sspStand(){
    const sz=SANDSACK_PAR_SZENE; if(!sz)return {aw:[0,0], kg:[0,0], saecke:[0,0]};
    const tau=done?sz.T:sspTau(sz);
    const aw=[0,0], kg=[0,0], saecke=[0,0];
    sz.seiten.forEach(S=>{
      const ls=S.lieferungen.filter(l=>l.t<=tau);
      aw[S.side]=ls.reduce((a,l)=>a+l.kg*sz.sekJeKg[l.s],0);
      kg[S.side]=ls.reduce((a,l)=>a+l.kg,0);
      saecke[S.side]=ls.reduce((a,l)=>a+l.saecke,0);
    });
    return {aw, kg, saecke};
  }
  // WAS EIN SPIELER BIS JETZT IM BILD GETAN HAT (Boxscore live). Nach `done` stehen genau die
  // Werte der Mechanik da (u.lastSaecke/u.lastPausen/u.lastRutscher/u.parEntsch/u.parFrei).
  function sspTraegerVon(u){
    const sz=SANDSACK_PAR_SZENE; if(!sz||!u)return null;
    const S=sz.seiten[u.side]; return S?S.traeger.find(x=>x.u===u)||null:null;
  }
  // `nurFilm` (nur QA-Sonde): auch nach `done` die aus dem Film gezaehlten Werte.
  function sspSichtbar(u,nurFilm){
    const sz=SANDSACK_PAR_SZENE, tr=sspTraegerVon(u);
    const leer={saecke:0,pausen:0,rutscher:0,wechsel:0,entsch:{normal:0,durch:0,direkt:0,erzwungen:0},beitrag:0,beitragAw:0,stationen:[],gezeigt:false};
    if(!sz||!tr)return leer;
    const tau=done?sz.T:sspTau(sz);
    const T=sz.T, sp=tr.spur;
    const stationen=[tr.start];
    let saecke=0, pausen=0, rutscher=0, wechsel=0;
    for(const r of sp){
      if(r.typ==="trag"&&r.t1<=tau&&r.t1<=T)saecke+=r.saecke*r.len/r.D;
      if(r.typ==="trag"&&r.rut&&sspRutschVon(r,T)<=tau)rutscher++;
      if(r.typ==="pause"&&r.t0<=tau)pausen++;
      if(r.typ==="wechsel"&&r.t0<=tau){ wechsel++; stationen.push(r.nach); }
    }
    const entsch={normal:0,durch:0,direkt:0,erzwungen:0};
    for(const e of sz.seiten[u.side].entsch)if(e.i===tr.i&&e.t<=tau)entsch[e.wahl]++;
    // beitrag ist Silo-kg (Chris' Entscheidung Task #74); beitragAw bleibt als Diagnosewert.
    const gutJeTr=sz.seiten[u.side].gutschrift.filter(g=>g.i===tr.i&&g.t<=tau);
    const beitrag=gutJeTr.reduce((a,g)=>a+g.kg,0), beitragAw=gutJeTr.reduce((a,g)=>a+g.aw,0);
    if(done&&!nurFilm){
      return {saecke:u.lastSaecke||0, pausen:u.lastPausen||0, rutscher:u.lastRutscher||0,
        wechsel:u.parFrei?u.parFrei.wechsel:wechsel, entsch:u.parEntsch||entsch, beitrag, beitragAw, stationen, gezeigt:true};
    }
    return {saecke, pausen, rutscher, wechsel, entsch, beitrag, beitragAw, stationen, gezeigt:tau>=0};
  }

  // ZUSTAND EINES TRAEGERS zur Schichtzeit tau, aus dem Film: Phase, Station, Ort (Meter ab dem
  // eigenen Stapel), Last, Blickrichtung (+1 zum Silo), Erschoepfung E.
  function sspZustand(sz,tr,tau){
    const sp=tr.spur;
    if(!sp.length)return {typ:"steht", s:tr.start, x:0, E:0, dir:1};
    let k=tr.idx; if(k>=sp.length||sp[k].t0>tau)k=0;
    while(k+1<sp.length&&sp[k+1].t0<=tau)k++;
    tr.idx=k;
    const r=sp[k], Evor=k>0?sp[k-1].E:0;
    if(tau<r.t0)return {typ:"steht", s:tr.start, x:0, E:0, dir:1};
    if(tau>=r.t1){
      const s=r.typ==="wechsel"?r.nach:r.s;
      return {typ:"steht", s, x:r.typ==="wechsel"?0:r.x1, E:r.E, dir:1, r};
    }
    const p=Number.isFinite(r.t1)?Math.max(0,Math.min(1,(tau-r.t0)/Math.max(1e-6,r.t1-r.t0))):0;
    const E=Evor+(r.E-Evor)*p;
    const z={typ:r.typ, s:r.s, x:r.x0, E, dir:1, r, p, kg:r.kg||0, saecke:r.saecke||0};
    switch(r.typ){
      case "pause": z.phase="pause"; z.pp=p; z.last=r.kg>0; if(!z.kg)z.kg=sz.stationen[r.s].kg; break;
      case "auf": z.phase="pause"; z.pp=0.85+0.15*p; break;
      case "ablegen": z.phase="pause"; z.pp=0.15*p; break;
      case "wucht": z.phase="hin"; z.x=r.x0; z.hub=Math.sin(p*Math.PI); break;
      case "trag": {
        const m=Math.max(1e-6,(r.t1-r.t0)-(r.rutZeit||0));
        let frac;
        if(r.rut){ const fa=sspRutschAnteil(r,sz.T), ts=r.t0+fa*m;
          if(tau<ts)frac=(tau-r.t0)/m;
          else if(tau<ts+r.rutZeit){ frac=fa; z.phase="rutscher"; z.pp=(tau-ts)/Math.max(1e-6,r.rutZeit); }
          else frac=(tau-r.t0-r.rutZeit)/m;
        } else frac=(tau-r.t0)/m;
        frac=Math.max(0,Math.min(1,frac));
        z.x=r.x0+(r.x1-r.x0)*frac; if(!z.phase)z.phase="hin"; z.laeuft=z.phase==="hin"; break;
      }
      case "geh": z.x=r.x0+(r.x1-r.x0)*p; z.dir=r.x1>=r.x0?1:-1; z.laeuft=true; break;
      case "rast": z.atmet=true; break;
      case "wartet": z.dir=-1; break; // schaut dem kommenden Traeger entgegen (zum Stapel)
      case "uebergabe":
        if(r.rolle==="gibt"){ if(p<0.5){ z.phase="hin"; } else { z.typ="steht"; } }
        else { if(p>=0.5){ z.phase="hin"; } else { z.dir=-1; } }
        z.uebergabe=true; break;
      case "wechsel": {
        const g0=sspGVon(sz,r.s,0), g1=sspGVon(sz,r.nach,0);
        z.wechsel={von:r.s, nach:r.nach, g0, g1, p}; z.g=g0+(g1-g0)*p; z.dir=g1>=g0?1:-1; z.laeuft=true; break;
      }
    }
    // Naehe zu einer Direktuebergabe (0,4 s davor bis 0,4 s danach): fuer den Bild-Versatz von
    // Geber und Nehmer, damit beide nicht auf demselben Pixel stehen und nichts springt.
    for(const q of [sp[k-1],r,sp[k+1]]){
      if(!q||q.typ!=="uebergabe")continue;
      const d=tau<q.t0?q.t0-tau:(tau>q.t1?tau-q.t1:0), w=Math.max(0,1-d/0.4);
      if(w>0){ z.ueb={rolle:q.rolle, w}; break; }
    }
    return z;
  }

  // SCHRITT: Szenenzeit vorwaerts, Ticker-Ereignisse. Schreibt nur in die Szene, kein rr().
  function stepSandsackParSzene(dt){
    const sz=SANDSACK_PAR_SZENE; if(!sz)return;
    sz.t=Math.min(sz.gesamt,sz.t+dt);
    for(const e of sz.ereignisse){ if(e.t>sz.t)break; if(!e.getan){ e.getan=true; try{ e.fn(); }catch(err){} } }
    if(sz.t>=sz.gesamt)sz.fertig=true;
  }

  // ---------------------------------------------------------------------------------------
  // ZEICHNEN
  function sspSprite(u,x,fussY,vor,laeuft,sk,aniPhase){
    ctx.save();
    ctx.translate(x,fussY); ctx.scale(sk,sk); ctx.translate(-x,-fussY);
    zeichneSprite(ctx,{...u,vx:vor,vy:0,lunge:0,down:false,hop:0,vizOhneSchild:true,vizWaffe:null,
      vizAniPhase:laeuft?aniPhase:SANDSACK_TP_RUHEBILD},x,fussY-19);
    ctx.restore();
    const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
    return {x, y:fussY-(19+46*Z-HEBEN_KOERPER_STD.oben*Z)*sk};
  }
  function sspPose(u,x,fussY,sk,o){
    ctx.save();
    ctx.translate(x,fussY); ctx.scale(sk,sk); ctx.translate(-x,-fussY);
    const k=zeichneSandsackTragePose(ctx,u,x,fussY,o);
    ctx.restore();
    return {x:x+(k.x-x)*sk, y:fussY+(k.y-fussY)*sk};
  }
  function sspStapel(x,fussY,stufe,sk,dir){
    for(let i=0;i<4;i++){
      const ix=i<3?(i-1)*stufe.w*0.55*sk:0, iy=i<3?0:-stufe.h*0.7*sk;
      sandsackVizZeichneSack(x+ix,fussY-stufe.h*0.45*sk+iy,0.7*sk,stufe,undefined,i>0,{richtung:i%2?-dir:dir});
    }
  }
  function sspEtikett(x,y,text,farbe,sk,alpha){
    ctx.save(); ctx.globalAlpha=alpha;
    ctx.font="700 "+Math.round(8+3*sk)+"px Georgia,'Times New Roman',serif";
    const w=ctx.measureText(text).width+8, h=Math.round(11+3*sk);
    ctx.fillStyle="rgba(10,11,14,.82)"; ctx.fillRect(x-w/2,y-h,w,h);
    ctx.strokeStyle=farbe; ctx.lineWidth=1; ctx.strokeRect(x-w/2+0.5,y-h+0.5,w-1,h-1);
    ctx.fillStyle=farbe; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y-h/2+0.5);
    ctx.restore();
  }

  function zeichneSandsackParBuehne(art){
    const sz=SANDSACK_PAR_SZENE; if(!sz)return;
    if(!hebenPublikumAn){ tonLoopStart("gewichtheben"); hebenPublikumAn=true; }
    const geo=sspGeo(), abschnitt=sspAbschnitt(sz), tau=sspTau(sz), tauB=Math.max(0,tau);
    const reihen=sspReihen(sz), fokus=sspFokusGewichte(sz);
    const st=sz.stationen;
    // HINTERGRUND: die Hofhalle, dunkel, Licht von oben (wie die Laeufe-Szene).
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#1a1d25"); g.addColorStop(0.55,"#11141a"); g.addColorStop(1,"#0a0b0e");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    // REIHEN (eine je Station), Fokus-Reihe heller und mit Spot.
    reihen.forEach(R=>{
      ctx.fillStyle=SSP_REIHE_FARBE[R.s]; ctx.globalAlpha=0.55+0.35*R.w; ctx.fillRect(0,R.top+1,W,R.h-2); ctx.globalAlpha=1;
      if(R.w>0.02){
        const sp=ctx.createLinearGradient(0,R.top,0,R.top+R.h);
        sp.addColorStop(0,"rgba(255,226,170,0)"); sp.addColorStop(0.75,"rgba(255,226,170,"+(0.10*R.w).toFixed(3)+")"); sp.addColorStop(1,"rgba(255,226,170,0)");
        ctx.fillStyle=sp; ctx.fillRect(0,R.top,W,R.h);
        ctx.fillStyle="rgba(214,172,54,"+(0.9*R.w).toFixed(3)+")"; ctx.fillRect(0,R.top+2,3,R.h-4); ctx.fillRect(W-3,R.top+2,3,R.h-4);
      }
      const S_=st[R.s];
      // Stationsname links/rechts aussen, je Team die eigene Bahn.
      ctx.textBaseline="middle";
      ctx.font="700 "+Math.round(9+2*R.w)+"px Georgia,'Times New Roman',serif";
      ctx.fillStyle=R.w>0.5?"#d6ac36":"rgba(220,226,236,.75)";
      ctx.textAlign="left"; ctx.fillText("S"+(R.s+1),6,R.top+11);
      ctx.textAlign="right"; ctx.fillText("S"+(R.s+1),W-6,R.top+11);
      [0,1].forEach(side=>{
        const xSt=sspX(geo,side,sspGVon(sz,R.s,0)), xSi=sspX(geo,side,geo.Dmax), dir=side===0?1:-1;
        // Bahn: Boden in Teamfarbe, von Stapel bis Silo.
        ctx.save(); ctx.strokeStyle=sspFarbe(side); ctx.globalAlpha=0.35+0.25*R.w; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(xSt-dir*14,R.fuss+1); ctx.lineTo(xSi,R.fuss+1); ctx.stroke(); ctx.restore();
        // Ablage (Station 1/2: an der naechsten Station) bzw. Rampenfuss (Station 3).
        const xA=sspX(geo,side,sspGVon(sz,R.s,S_.marke));
        ctx.fillStyle="rgba(120,96,58,.85)"; ctx.fillRect(xA-9,R.fuss-1,18,3);
        if(R.s===2){
          // RAMPE: die letzten Meter zum Silo steigen an.
          ctx.fillStyle="#3a3f4c";
          ctx.beginPath(); ctx.moveTo(xA,R.fuss+2); ctx.lineTo(xSi,R.fuss-8*R.sk); ctx.lineTo(xSi,R.fuss+2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle="rgba(214,172,54,.6)"; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(xA,R.fuss+1); ctx.lineTo(xSi,R.fuss-8*R.sk); ctx.stroke();
        }
        // Stapel (Saecke dieser Station; die Schicht ist zeitbegrenzt, der Stapel leert sich nicht).
        sspStapel(xSt-dir*7*R.sk,R.fuss,SANDSACK_VIZ_STUFEN[[0,2,4][R.s]],R.sk,dir);
        // Beschriftung ueber dem Stapel.
        ctx.font="400 "+Math.round(8+R.w*1.5)+"px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(200,206,218,"+(0.55+0.4*R.w).toFixed(2)+")";
        ctx.textAlign=side===0?"left":"right";
        ctx.fillText(S_.fable+" · "+S_.kg+" kg · "+S_.d+" m",xSt-dir*16,R.top+11);
        ctx.font="400 8px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(200,206,218,.45)"; ctx.textAlign="center";
        if(R.w>0.4)ctx.fillText(R.s===2?"Rampenfuß":"Ablage",xA,R.fuss+10);
      });
    });

    // SILOS: ein Turm je Team in der Mitte, Einlauf je Reihe; Fuellstand = Silo-kg im Bild.
    const stand=sspStand();
    [0,1].forEach(side=>{
      const x0=side===0?geo.xSilo:W-geo.xSilo-SSP_SILO_B, top=SSP_REIHE_Y0+4, bot=SSP_REIHE_Y1-2;
      ctx.fillStyle="#3a3f4c"; ctx.fillRect(x0,top,SSP_SILO_B,bot-top);
      ctx.fillStyle="#0c0d10"; ctx.fillRect(x0+3,top+3,SSP_SILO_B-6,bot-top-6);
      const f=Math.max(0,Math.min(1,stand.kg[side]/SSP_KG_SKALA)), fh=(bot-top-6)*f;
      ctx.fillStyle=sspFarbe(side); ctx.globalAlpha=0.85; ctx.fillRect(x0+3,bot-3-fh,SSP_SILO_B-6,fh); ctx.globalAlpha=1;
      ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.lineWidth=1;
      for(let y=bot-3-30;y>top;y-=30){ ctx.beginPath(); ctx.moveTo(x0+3,y); ctx.lineTo(x0+SSP_SILO_B-3,y); ctx.stroke(); }
      reihen.forEach(R=>{ ctx.fillStyle="#555b68"; ctx.fillRect(side===0?x0-4:x0+SSP_SILO_B,R.fuss-12*R.sk,4,10*R.sk); });
      ctx.save(); ctx.translate(x0+SSP_SILO_B/2,(top+bot)/2); ctx.rotate(-Math.PI/2);
      ctx.font="700 9px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(233,237,245,.55)"; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText("SILO · "+Math.round(stand.kg[side])+" kg",0,0); ctx.restore();
    });

    // ABGELEGTE SAECKE an Ablage/Rampenfuss (der naechste Traeger hebt sie dort auf).
    sz.seiten.forEach(S=>{
      for(const h of S.haufen){
        if(!(tauB>=h.t0&&tauB<h.t1)||tau<0)continue;
        const R=reihen[h.s], dir=S.side===0?1:-1;
        const x=sspX(geo,S.side,sspGVon(sz,h.s,h.x))+dir*9*R.sk;
        const stufe=SANDSACK_VIZ_STUFEN[[0,2,4][h.s]+(h.saecke>1?1:0)];
        sandsackVizZeichneSack(x,R.fuss-stufe.h*0.45*R.sk,0.85*R.sk,stufe,undefined,false,{richtung:dir});
      }
    });

    // FIGUREN: alle Traeger beider Teams, hinten (kleinerer Versatz) zuerst.
    const figuren=[];
    sz.seiten.forEach(S=>{
      const dirTeam=S.side===0?1:-1;
      S.traeger.forEach(tr=>{
        const u=tr.u;
        let z;
        if(abschnitt==="auftakt"||abschnitt==="aufstellung"){
          // AUFSTELLUNG: von aussen an die Startstation.
          const p=abschnitt==="auftakt"?0:sspGlatt((sz.t-SSP_AUFTAKT)/SSP_AUFSTELLUNG);
          const gZiel=sspGVon(sz,tr.start,0)-0.6, g0=-2.2;
          z={typ:"steht", s:tr.start, g:g0+(gZiel-g0)*p, E:0, dir:1, laeuft:p>0&&p<1};
        } else z=sspZustand(sz,tr,abschnitt==="schluss"?sz.T:tauB);
        if(abschnitt==="schluss"){ z.laeuft=false; }
        const s=z.wechsel?z.wechsel.von:z.s;
        const gM=z.g!=null?z.g:sspGVon(sz,s,z.x);
        let fuss, sk;
        if(z.wechsel){
          const A=reihen[z.wechsel.von], B=reihen[z.wechsel.nach], k=sspGlatt(z.wechsel.p);
          fuss=A.fuss+(B.fuss-A.fuss)*k; sk=A.sk+(B.sk-A.sk)*k;
        } else { fuss=reihen[s].fuss; sk=reihen[s].sk; }
        // eigene Spur je Traeger innerhalb der Reihe (leichter Hoehenversatz nach Platz).
        const platz=tr.i%3;
        fuss-=platz*4*sk;
        let x=sspX(geo,S.side,gM);
        // KEIN STAPELN (29.11., Sichtpruefung): die Mitspieler derselben Startstation stehen am selben Stapel -- ohne seitlichen
        // Versatz lagen zwei Figuren auf demselben Pixel. Fester Versatz je Traeger nach Rang in der Startgruppe (aendert sich nie, also
        // kein Sprung); die Mechanik und der Film bleiben unberuehrt.
        { const grp=S.traeger.filter(q=>q.start===tr.start), rg=grp.indexOf(tr); x+=(rg-(grp.length-1)/2)*24*sk; fuss-=(rg%2)*5*sk; }
        // DIREKTUEBERGABE: beide stehen am selben Meter. Im Bild steht der Geber einen halben
        // Schritt hinter, der Nehmer einen halben Schritt vor dem Uebergabeort, einander
        // zugewandt, bis der Sack die Hand gewechselt hat — die Hand-zu-Hand-Geste.
        if(z.ueb)x+=(z.ueb.rolle==="gibt"?-1:1)*dirTeam*9*sk*z.ueb.w;
        if(z.uebergabe&&z.r){ const gibt=z.r.rolle==="gibt";
          if(!gibt&&!z.phase)z.dir=-1; if(gibt&&!z.phase)z.dir=1; }
        figuren.push({tr, u, z, x, fuss, sk, side:S.side, dir:z.dir*dirTeam, gM, platz, reihe:s});
      });
    });
    figuren.sort((a,b)=>a.fuss-b.fuss);
    const etiketten=[];
    for(const f of figuren){
      const {u,z,tr}=f;
      const puste=Math.max(0,Math.min(1,1-(z.E||0)/Math.max(1,tr.schwelle)));
      u.vizPuste=puste;
      // Schrittbild aus dem zurueckgelegten Weg (deterministisch, Vorspulen-fest): ein Gehzyklus
      // je 1,4 m, beladen kuerzere Schritte.
      const ani=(((f.gM/(z.phase==="hin"?1.1:1.4))%1)+1)%1;
      u.vizAniPhase=ani;
      // DURCHPOWERN (Auftrag Punkt 3): kurze Beschleunigung nach der Entscheidung — Vorlage
      // und Tempostriche, 0,9 s lang.
      const ent=abschnitt==="schicht"?sz.seiten[f.side].entsch.find(e=>e.i===tr.i&&tauB>=e.t&&tauB<e.t+0.9&&(e.wahl==="durch"||e.wahl==="erzwungen")):null;
      let kopf;
      if(z.phase){
        const stufeIdx=sspStufe(z.s,z.kg,u);
        ctx.save();
        if(ent){ const k=1-(tauB-ent.t)/0.9; ctx.translate(f.x,f.fuss); ctx.rotate(f.dir*0.10*k); ctx.translate(-f.x,-f.fuss); }
        kopf=sspPose(u,f.x,f.fuss-(z.hub||0)*2*f.sk,f.sk,{vor:f.dir,stufeIdx,puste,phase:z.phase,pp:z.pp||0,t:sz.t});
        ctx.restore();
        if(ent){
          const k=1-(tauB-ent.t)/0.9;
          ctx.save(); ctx.strokeStyle="rgba(214,172,54,"+(0.8*k).toFixed(3)+")"; ctx.lineWidth=1.5;
          for(let j=0;j<3;j++){ const yy=f.fuss-(14+j*9)*f.sk, x1=f.x-f.dir*(12+j*3)*f.sk;
            ctx.beginPath(); ctx.moveTo(x1,yy); ctx.lineTo(x1-f.dir*(14+6*k)*f.sk,yy); ctx.stroke(); }
          ctx.restore();
        }
        if(z.saecke>1&&z.phase==="hin")etiketten.push({x:kopf.x+f.dir*12*f.sk,y:kopf.y+8*f.sk,text:"×2",farbe:"#cfd6e3",sk:f.sk*0.7,a:0.9});
      } else {
        kopf=sspSprite(u,f.x,f.fuss,f.dir,!!z.laeuft,f.sk,ani);
        if(z.atmet){ ctx.fillStyle="rgba(207,227,255,.55)"; ctx.beginPath();
          ctx.arc(kopf.x+f.dir*6*f.sk,kopf.y+10*f.sk-((sz.t*2)%1)*4,1.8*f.sk,0,Math.PI*2); ctx.fill(); }
      }
      // Puste-Ring und Name.
      if(abschnitt!=="auftakt"){
        ctx.save(); ctx.translate(kopf.x,kopf.y-8*f.sk); ctx.scale(Math.max(0.7,f.sk),Math.max(0.7,f.sk));
        sandsackVizPusteRing(0,0,puste); ctx.restore();
      }
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.font="700 "+Math.round(6+3*f.sk)+"px Georgia,'Times New Roman',serif";
      ctx.fillStyle=sspFarbe(f.side); ctx.globalAlpha=0.6+0.4*Math.min(1,f.sk);
      ctx.fillText(sspName(u),f.x,f.fuss+7+f.platz*0.5);
      ctx.globalAlpha=1;
      f.kopf=kopf;
    }

    // UEBERGABEN, WECHSELWEGE, ETIKETTEN — ueber den Figuren.
    if(abschnitt==="schicht"){
      sz.seiten.forEach(S=>{
        const dirTeam=S.side===0?1:-1;
        S.traeger.forEach(tr=>{
          // DIREKTUEBERGABE (Auftrag Punkt 3): Hand zu Hand — der Sack wandert im Bogen vom
          // Geber zum Nehmer, dazu ein Ring am Uebergabeort (1,2 s sichtbar).
          for(const r of tr.spur){
            if(r.typ!=="uebergabe"||r.rolle!=="gibt")continue;
            if(tauB<r.t0||tauB>r.t0+1.2)continue;
            const R=reihen[r.s], x=sspX(geo,S.side,sspGVon(sz,r.s,r.x0)), k=(tauB-r.t0)/1.2;
            ctx.save(); ctx.strokeStyle="rgba(127,209,139,"+(0.9*(1-k)).toFixed(3)+")"; ctx.lineWidth=2;
            ctx.beginPath(); ctx.ellipse(x,R.fuss-2,(10+14*k)*R.sk,(4+5*k)*R.sk,0,0,Math.PI*2); ctx.stroke(); ctx.restore();
            if(tauB<r.t1+0.25){
              const q=Math.max(0,Math.min(1,(tauB-r.t0)/Math.max(0.05,r.t1-r.t0+0.25)));
              const sx=x-dirTeam*8*R.sk+dirTeam*16*R.sk*q, sy=R.fuss-30*R.sk-Math.sin(q*Math.PI)*8*R.sk;
              sandsackVizZeichneSack(sx,sy,0.75*R.sk,SANDSACK_VIZ_STUFEN[sspStufe(r.s,r.kg,tr.u)],undefined,true,{richtung:dirTeam});
            }
          }
          // STATIONSWECHSEL (Auftrag Punkt 4): gestrichelter Weg vom alten zum neuen Stapel.
          for(const r of tr.spur){
            if(r.typ!=="wechsel"||tauB<r.t0||tauB>r.t1+0.6)continue;
            const A=reihen[r.s], B=reihen[r.nach];
            const xa=sspX(geo,S.side,sspGVon(sz,r.s,0)), xb=sspX(geo,S.side,sspGVon(sz,r.nach,0));
            ctx.save(); ctx.strokeStyle=sspFarbe(S.side); ctx.globalAlpha=0.8; ctx.lineWidth=1.5; ctx.setLineDash([4,3]);
            ctx.beginPath(); ctx.moveTo(xa,A.fuss-4); ctx.lineTo(xb,B.fuss-4); ctx.stroke(); ctx.setLineDash([]);
            const ang=Math.atan2(B.fuss-A.fuss,xb-xa);
            ctx.beginPath(); ctx.moveTo(xb,B.fuss-4); ctx.lineTo(xb-8*Math.cos(ang-0.4),B.fuss-4-8*Math.sin(ang-0.4));
            ctx.lineTo(xb-8*Math.cos(ang+0.4),B.fuss-4-8*Math.sin(ang+0.4)); ctx.closePath(); ctx.fillStyle=sspFarbe(S.side); ctx.fill();
            ctx.restore();
          }
        });
      });
      // ETIKETTEN ueber dem Kopf: Wahl an der Ablage, Rutscher, Pause, Wechsel. In der Fokus-
      // Reihe alle, sonst nur die wichtigen (Rutscher, Pause, Wechsel, Direkt).
      for(const h of sz.hoehepunkte){
        // sichtbar, solange das Ereignis dauert (Pause, Rutscher, Fussweg), mindestens 1,4 s
        const bis=h.t+Math.max(1.4,(h.typ==="pause"||h.typ==="rutscher"||h.typ==="wechsel")?(h.dauer||0)+0.5:0);
        if(tauB<h.t||tauB>bis)continue;
        const f=figuren.find(x=>x.side===h.side&&x.tr.i===h.i); if(!f||!f.kopf)continue;
        const imFokus=fokus.row===f.reihe;
        if(!imFokus&&h.prio<2)continue;
        const text=h.typ==="rutscher"?"RUTSCHER":h.typ==="pause"?"PAUSE":h.typ==="wechsel"?"→ STATION "+(h.nach+1)
          :h.typ==="ablage"?"ABLAGE + RAST":SSP_WAHL_TEXT[h.typ]||h.typ.toUpperCase();
        const farbe=h.typ==="rutscher"?(css("--crit")||"#e05a4e"):h.typ==="pause"?"#8ab4f8":h.typ==="direkt"?"#7fd18b"
          :h.typ==="wechsel"?"#e9edf5":h.typ==="durch"?"#d6ac36":"#aab2c0";
        const a=Math.min(1,(bis-tauB)/0.4);
        etiketten.push({x:f.kopf.x,y:f.kopf.y-16*f.sk,text,farbe,sk:imFokus?1:0.6,a});
      }
    }
    for(const e of etiketten)sspEtikett(e.x,e.y,e.text,e.farbe,e.sk,e.a);
    // Fuer die QA-Sonde (Lupen-Ausschnitte der Screenshots): wo stand wer im letzten Bild.
    sz.letzteFiguren=figuren.map(f=>({n:f.u.n, side:f.side, x:Math.round(f.x), y:Math.round(f.fuss), reihe:f.reihe}));

    // OBEN: Titel, Schichtuhr, Fokus-Zeile.
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d6ac36";
    ctx.fillText("SANDSACK-SCHICHT · "+sz.seiten[0].traeger.length+" GEGEN "+sz.seiten[1].traeger.length,W/2,H*0.185);
    if(abschnitt==="schicht"&&fokus.row>=0){
      ctx.font="400 9px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(214,172,54,.8)";
      const gr=fokus.grund, grText=!gr?"Rundgang":gr.typ==="rutscher"?"Rutscher":gr.typ==="pause"?"Pause":gr.typ==="wechsel"?"Wechsel":gr.typ==="direkt"?"Direktübergabe":"";
      ctx.fillText("Kamera: Station "+(fokus.row+1)+(grText?" ("+grText+")":""),W/2,H*0.185+12);
    }

    // UNTEN: Schichtuhr gegen die Hupe, Silo-kg, Belegung je Station, Wertungshinweis.
    {
      const by=H*0.935, bx0=W/2-170, bx1=W/2+170;
      ctx.fillStyle="rgba(255,255,255,.08)"; ctx.fillRect(bx0,by-3,bx1-bx0,6);
      ctx.fillStyle=tauB>=sz.T-10&&abschnitt==="schicht"?(css("--crit")||"#e05a4e"):"#d6ac36";
      ctx.fillRect(bx0,by-3,(bx1-bx0)*Math.min(1,tauB/sz.T),6);
      ctx.font="700 12px Georgia,'Times New Roman',serif"; ctx.fillStyle="#e9edf5"; ctx.textAlign="center";
      const rest=abschnitt==="schicht"?sz.T-tauB:(abschnitt==="schluss"?0:sz.T);
      ctx.fillText((abschnitt==="schluss"?"Schichtende":"Schicht noch ")+(abschnitt==="schluss"?"":sspZeit(Math.ceil(rest-1e-9))),W/2,by-11);
      ctx.font="400 8px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(200,206,218,.55)";
      ctx.fillText(ghSchichtModus()==="solo"?"Wertung: Solo-Duelle "+ghSchichtStand(done?Infinity:tauB).text+" (Slot gegen Slot nach Beitrag zum Silo-kg)":"Wertung: Team-Score, Silo-kg (die tatsächlich transportierten Kilogramm)",W/2,by+12);
      [0,1].forEach(side=>{
        const x=side===0?16:W-16, al=side===0?"left":"right";
        ctx.textAlign=al; ctx.font="700 12px Georgia,'Times New Roman',serif"; ctx.fillStyle=sspFarbe(side);
        ctx.fillText(Math.round(stand.kg[side])+" kg",x,by-9);
        // BELEGUNG je Station (Auftrag Punkt 5): Punkte in Teamfarbe, wer gerade wohin geht hohl.
        const bel=[[],[],[]];
        figuren.filter(f=>f.side===side).forEach(f=>{ const z=f.z;
          if(z.wechsel)bel[z.wechsel.nach].push(true); else bel[f.reihe].push(false); });
        let xx=side===0?x:x-180;
        ctx.font="400 9px Georgia,'Times New Roman',serif"; ctx.textAlign="left";
        for(let s=0;s<3;s++){
          ctx.fillStyle="rgba(200,206,218,.75)"; ctx.fillText("S"+(s+1),xx,by+9); xx+=14;
          for(const unterwegs of bel[s]){ ctx.beginPath(); ctx.arc(xx+3,by+9,3.2,0,Math.PI*2);
            if(unterwegs){ ctx.strokeStyle=sspFarbe(side); ctx.lineWidth=1.2; ctx.stroke(); } else { ctx.fillStyle=sspFarbe(side); ctx.fill(); }
            xx+=9; }
          xx+=12;
        }
      });
    }

    // TAFELN: Auftakt, Aufstellung, Schicht-Ende.
    const tafel=(zeilen,alpha)=>{
      const bw=W*0.5, bh=22+zeilen.length*16, bx=W/2-bw/2, by=H*0.30;
      ctx.save(); ctx.globalAlpha=alpha;
      ctx.fillStyle="rgba(10,11,14,.88)"; ctx.fillRect(bx,by,bw,bh);
      ctx.strokeStyle="rgba(214,172,54,.55)"; ctx.lineWidth=1; ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
      ctx.textAlign="center"; ctx.textBaseline="middle";
      zeilen.forEach((z,i)=>{ ctx.font=z.font||"400 10px Georgia,'Times New Roman',serif"; ctx.fillStyle=z.farbe||"#cfd6e3";
        ctx.fillText(z.text,W/2,by+17+i*16); });
      ctx.restore();
    };
    const ein=(p,rand)=>Math.max(0,Math.min(1,Math.min(p/rand,(1-p)/rand)));
    if(abschnitt==="auftakt"){
      tafel([{text:"SANDSACK-SCHICHT",font:"700 13px 'RaniraSeason',Georgia,serif",farbe:"#d6ac36"},
        {text:"Alle gleichzeitig: je zwei an Station 1 (35 kg, 24 m), 2 (80 kg, 16 m) und 3 (115 kg, 8 m über die Rampe)."},
        {text:"Ablegen und kurz rasten, durchpowern oder direkt in die Hand geben — und jeder darf die Station wechseln."},
        {text:Math.round(sz.T)+" Sekunden. "+(ghSchichtModus()==="solo"?"Gewertet werden Solo-Duelle: Slot gegen Slot nach dem Beitrag zum Silo-kg.":"Gewertet wird der Team-Score: Silo-kg."),farbe:"rgba(200,206,218,.75)"}],ein(sz.t/SSP_AUFTAKT,0.12));
    } else if(abschnitt==="aufstellung"){
      const z=[{text:"STARTAUFSTELLUNG — die Stärksten an Station 3",font:"700 12px 'RaniraSeason',Georgia,serif",farbe:"#d6ac36"}];
      sz.seiten.forEach(S=>z.push({text:sspTeam(S.side)+": "+[2,1,0].map(s=>"S"+(s+1)+" "+(S.traeger.filter(x=>x.start===s).map(x=>sspName(x.u)).join(" & ")||"—")).join(" · "),
        font:"700 10px Georgia,serif",farbe:sspFarbe(S.side)}));
      z.push({text:"Danach wählt jeder selbst — nach Gespür (Auffassungsgabe).",farbe:"rgba(200,206,218,.75)"});
      tafel(z,ein((sz.t-SSP_AUFTAKT)/SSP_AUFSTELLUNG,0.1));
    } else if(abschnitt==="schluss"){
      const s=sz.sieger, p=(sz.t-sz.schlussVon)/SSP_SCHLUSS, gs=ghSchichtStand(Infinity);
      tafel([{text:s==null?"SCHICHTENDE — UNENTSCHIEDEN"+(gs.modus==="solo"?" · "+gs.text+" Duelle":""):"SCHICHTENDE — "+sspTeam(s).toUpperCase()+" GEWINNT"+(gs.modus==="solo"?" · "+gs.text+" Duelle":""),font:"700 13px 'RaniraSeason',Georgia,serif",farbe:s==null?"#e9edf5":sspFarbe(s)},
        {text:"Silo "+Math.round(stand.kg[0])+" : "+Math.round(stand.kg[1])+" kg  ·  Säcke "+stand.saecke[0]+" : "+stand.saecke[1]+"  ·  Arbeitswert "+Math.round(stand.aw[0])+" : "+Math.round(stand.aw[1])},
        {text:gs.modus==="solo"?"Wertung: Solo-Duelle — Slot gegen Slot nach dem Beitrag zum Silo-kg, Gleichstand = Remis.":"Wertung: Team-Score — Silo-kg, die tatsächlich transportierten Kilogramm.",farbe:"rgba(200,206,218,.7)"}],Math.min(1,p/0.1));
    }
    teamFeierEffekte(side=>({x:side===0?geo.xSilo+SSP_SILO_B/2:W-geo.xSilo-SSP_SILO_B/2, y:SSP_REIHE_Y0+20}));
  }

  // BOXSCORE DER SCHICHT (Auftrag Punkt 6): je Spieler Station(en), Saecke, Wahl an der Ablage
  // (Anteile), Pausen, Rutscher, Wechsel, Beitrag zum Silo-kg des Teams, dazu die Note (erst am Ende).
  // SPOILERFREI wie die Laeufe-Tabelle: alles waechst mit dem Bild (sspSichtbar()); nach `done`
  // stehen genau die Werte der Mechanik.
  function WERTUNG_SANDSACK_PAR(art){
    const zeilen=()=>TEILNEHMER.map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,sv:sspSichtbar(u)}));
    const zahl=(v)=>v?v:null;
    const anteil=(z,k)=>{ const e=z.sv.entsch, n=e.normal+e.durch+e.direkt+e.erzwungen; if(!n)return null;
      const v=k==="durch"?e.durch+e.erzwungen:e[k]; return Math.round(100*v/n); };
    const pfad=(z)=>{ const tr=sspTraegerVon(z.u); if(!tr)return null; return z.sv.stationen.map(s=>s+1).join("→"); };
    return {namen:"Träger", zeilen,
      sortierung:(a,b)=>{ const ta=sspTraegerVon(a.u), tb=sspTraegerVon(b.u);
        return (tb?tb.start:0)-(ta?ta.start:0)||(b.sv.beitrag-a.sv.beitrag); },
      spalten:[
        {id:"st",  kopf:"St", titel:"Startstation und jeder Wechsel (1 = 35 kg/24 m, 2 = 80 kg/16 m, 3 = 115 kg/8 m)", wert:z=>pfad(z)},
        {id:"sack",kopf:"Säcke", titel:"getragene Säcke, anteilig nach Metern (wer übergibt oder ablegt, teilt den Sack)",
          wert:z=>z.sv.saecke?z.sv.saecke:null, fmt:v=>v.toFixed(1).replace(".",",")},
        {id:"abl", kopf:"Abl%", titel:"Anteil seiner Entscheidungen an der Ablage: ablegen + kurz rasten", wert:z=>anteil(z,"normal")},
        {id:"dur", kopf:"Dur%", titel:"Anteil durchpowern bis zum Silo (frei und erzwungen, wenn kein Abholer da war)", wert:z=>anteil(z,"durch")},
        {id:"dir", kopf:"Dir%", titel:"Anteil Direktübergabe in die Hand", wert:z=>anteil(z,"direkt")},
        {id:"pau", kopf:"Pau", titel:"Zwangspausen", wert:z=>zahl(z.sv.pausen)},
        {id:"rut", kopf:"Rut", titel:"Rutscher", wert:z=>zahl(z.sv.rutscher)},
        {id:"wch", kopf:"Wch", titel:"Stationswechsel", wert:z=>zahl(z.sv.wechsel)},
        {id:"kg",  kopf:"kg", top:true, titel:"Anteil am Silo-kg des Teams: jeder abgelieferte Sack nach getragenen Metern verteilt (Wertung: Silo-kg, Chris' Entscheidung Task #74)",
          wert:z=>z.sv.beitrag?z.sv.beitrag:null, fmt:v=>String(Math.round(v))},
        {id:"note",kopf:"Note", top:true, titel:"Tragenote (Spielerwert = Note ×10), erst nach der Schlusshupe",
          wert:z=>done&&z.u.tragenote!=null?z.u.tragenote:null, fmt:v=>v.toFixed(1).replace(".",",")},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Sechs gegen sechs, alle gleichzeitig. „St\" zeigt Startstation und Wechsel. „Säcke\" zählt anteilig nach getragenen Metern. „Abl/Durch/Direkt\" sind die Anteile seiner Entscheidungen an der Ablage (Durch schließt erzwungenes Durchpowern ein). „kg\" ist sein Beitrag zum Silo-kg des Teams — die Wertung ist Silo-kg, die tatsächlich transportierten Kilogramm (Chris' Entscheidung, Task #74). „Note\" ist der Spielerwert/10 und steht erst nach der Schlusshupe fest."};
  }

  function baueHebenDuelle(art,mine,gegner){
    const n=Math.min(mine.length,gegner.length);
    const paar=[];
    for(let i=0;i<n;i++){
      const a=TEILNEHMER.find(x=>x.side===0&&x.n===mine[i].n);
      const b=TEILNEHMER.find(x=>x.side===1&&x.n===gegner[i].n);
      if(!a||!b)continue;
      // PAARUNG UEBER DEN SLOT, nicht ueber die Punktzahl: mein Power Opener gegen ihren
      // Power Opener. `mine`/`gegner` sind hier (seit 08.11.) die nach Slot geordneten
      // Kopien (`mineGeordnet`/`gegnerGeordnet`, s. Aufrufstelle in bauBuehne()), der Index
      // ist damit wirklich die Rolle, nicht mehr nur die Kaderlisten-Position. Ein bewusst
      // schwach besetzter Slot ist dadurch ein Zug und kein Unfall.
      const plan=HEBEN_ROLLEN[i%HEBEN_ROLLEN.length];
      a.rolle=plan.rolle; b.rolle=plan.rolle; a.duellNr=i; b.duellNr=i;
      a.gegnerN=b.n; b.gegnerN=a.n;
      paar.push([a,b,plan]);
    }
    for(let i=0;i<paar.length;i++){
      const [a,b,plan]=paar[i];
      // G1: die Lage VOR diesem Duell -- liest nur bereits entschiedene Duelle (k<i), die
      // Reihenfolge der Schleife garantiert das (jedes Duell setzt duellGewonnen erst am
      // Ende seiner eigenen Iteration, s.u.).
      const teamLage=hebenTeamLage(paar,i);
      for(const u of [a,b]){
        u.runden=[]; u.summe=0; u.aktuell=-1;
        u.tagesmax=(HEBEN_KG_BASIS+u.LAST*HEBEN_KG_PRO_LAST)*(1+(u.ANSAGE-50)*HEBEN_TAGESMAX_ANSAGE_K);
        u.maxReissen=u.tagesmax*HEBEN_ANTEIL_REISSEN;
        // Wer schlecht erholt, hat im Stossen weniger uebrig. 0,94 bei ERHOLUNG 50.
        u.maxStossen=u.tagesmax*(1-HEBEN_ANTEIL_REISSEN)
                     *(0.94+(u.ERHOLUNG-50)*HEBEN_ERHOLUNG_K);
        u.besteReissen=0; u.besteStossen=0; u.versucheBis=0; u.nullwertung=false;
        // KUEHNER VERSUCH — reine Zaehl-/Anzeigefelder (s. HEBEN_WAGNIS_MAX_KG oben).
        // Keines davon fliesst in u.summe/u.zweikampf oder MOTOREN[...].wert() ein — sie
        // sind additiv fuer Ticker/Buehnenbild/Boxscore, wie u.torwart es fuer Hockey ist
        // (battle-mode-arena-team-points.ts, ArenaFixtureBoxscoreEintrag).
        u.kuehneVersuche=0; u.kuehneErfolge=0; u.kuehnVerletzt=0;
        // G1: nur fuer Ticker/Banner (s. zeichneHeben()) -- liest hebeUebung() nicht selbst,
        // die Mechanikfunktion bekommt `teamLage` direkt als Parameter.
        u.teamLage=teamLage;
      }
      hebeUebung(a,b,plan,"reissen",teamLage);
      hebeUebung(a,b,plan,"stossen",teamLage);
      for(const u of [a,b]){
        u.nullwertung=(u.besteReissen<=0||u.besteStossen<=0);
        u.zweikampf=u.nullwertung?0:Math.round(u.besteReissen+u.besteStossen);
        // `summe` ist die Zahl, die MOTOREN[...].wert() liest — also die Rangtreue misst.
        // Bewusst die EIGENEN Kilogramm und nicht die Differenz zum Gegner: ein Heber, der
        // an einem starken Slot 380 kg hebt, hat 380 kg gehoben, auch wenn er verliert.
        // Der Gegnerbezug steckt im Duellstand, nicht im Spielerwert.
        u.summe=u.zweikampf;
        u.anzeigeKg=sinclairAnzeige(u.zweikampf,u.groesse);
      }
      // DUELLENTSCHEID. Gleicher Zweikampf: es gewinnt, wer weniger Versuche gebraucht hat
      // (IWF seit 2017). Auch gleich: das Los, seeded — nicht mehr "die Reihenfolge, also A".
      // Das war ein zweiter, kleiner Heimvorteil, der den Gastvorteil aus der festen
      // Hebereihenfolge (s. hebeUebung) teilweise verdeckte: allein diesen Tiebreak zu losen,
      // verschob den Spiegeltest von 36:184 auf 28:203; beides zusammen bringt ihn auf 50:50.
      // Ein halber Punkt bleibt praktisch ausgeschlossen — anders als bei Speed-Schach gibt
      // es hier kein Remis.
      let sieger=null;
      if(a.zweikampf!==b.zweikampf)sieger=a.zweikampf>b.zweikampf?a:b;
      else if(a.zweikampf>0)sieger=a.versucheBis!==b.versucheBis?(a.versucheBis<b.versucheBis?a:b):(rr()<0.5?a:b);
      a.duellGewonnen=sieger===a; b.duellGewonnen=sieger===b;
      a.vorteil=a.zweikampf-b.zweikampf; b.vorteil=-a.vorteil;
    }
    // WARTESCHLANGE: Duell fuer Duell, zwei auf der Buehne (Chris' Bild). Innerhalb einer
    // Uebung hebt, wer die leichtere Last angesagt hat — die reale Regel, und sie macht
    // das Bild ehrlich: der Schwaechere eroeffnet, der Staerkere wartet.
    buehneQueue=[];
    for(const [a,b] of paar){
      for(let v=0;v<art.rundenN;v++){
        const ra=a.runden[v], rb=b.runden[v];
        const zuerst=(ra&&rb&&rb.kg<ra.kg)?[b,a]:[a,b];
        for(const u of zuerst)if(u.runden[v])buehneQueue.push(u);
      }
    }
  }

  // Eine Uebung (Reissen oder Stossen) fuer ein Duellpaar, Versuch fuer Versuch im
  // Wechsel. Beide Heber im selben Durchlauf, weil der dritte Versuch auf den Stand des
  // Gegners reagiert.
  //
  // WER HEBT ZUERST? (Opus-Fund auf PR #820, docs/design/gewichtheben-duell-reihenfolge-
  // plan-06-09.md.) Bis 06.09. lief jeder Durchgang fest als [a,b], a = Heim. Im ersten und
  // zweiten Versuch ist das egal (niemand reagiert), im dritten nicht: b kannte a's FERTIGES
  // Ergebnis, a nur b's Stand nach zwei Versuchen — das letzte Wort hatte immer der Gast.
  // Im Spiegeltest (identischer Kader gegen sich selbst, 1000 Spiele, auf #820-Basis) gewann
  // Gast 613:125. Jetzt gilt im dritten Versuch die reale IWF-Regel, die buehneQueue fuers
  // Buehnenbild schon immer nutzte: beide sagen auf DEMSELBEN Stand (nach zwei Versuchen) an,
  // die leichtere Ansage hebt zuerst, die schwerere zuletzt — und darf nach dem Ausgang noch
  // einmal nachziehen (nur aufwaerts, wie im Wettkampf). Gleiche Ansage: das Los, seeded ueber
  // rr() (die Losnummer der Wiegung). Das letzte Wort hat damit, wer mehr angesagt hat — in
  // der Regel der Fuehrende, und das ist verdient, nicht die Seite. Spiegeltest danach 349:326.
  function hebeUebung(a,b,plan,uebung,teamLage){
    // G1: Standardwert "offen" fuer jeden anderen/aelteren Aufrufer (es gibt heute nur die
    // zwei aus baueHebenDuelle oben, aber Default haelt die Funktion fuer sich genommen
    // unveraendert aufrufbar) -- bei "offen" ist jede Zeile unten bit-identisch zu vor G1.
    teamLage=teamLage||"offen";
    const max=(u)=>uebung==="reissen"?u.maxReissen:u.maxStossen;
    const beste=(u)=>uebung==="reissen"?u.besteReissen:u.besteStossen;
    const setzeBeste=(u,kg)=>{ if(uebung==="reissen")u.besteReissen=kg; else u.besteStossen=kg; };
    // DER ZWEIKAMPF-STAND, NICHT DER UEBUNGS-STAND (s. HEBEN_DUELL_ZWEIKAMPF oben).
    // `gebucht` ist, was aus der ANDEREN Uebung schon endgueltig auf dem Konto steht — im
    // Reissen beidseitig 0 (das Stossen kommt erst), im Stossen das fertige Reiss-Ergebnis.
    // `duellStand` ist damit genau die Zahl, die im Wettkampf auf der Anzeigetafel steht,
    // inklusive der Haerte des Sports: wer im Reissen genullt hat, steht bei 0, egal was im
    // Stossen noch kommt (dieselbe Regel, die baueHebenDuelle als u.nullwertung auswertet).
    const gebucht=(x)=>(HEBEN_DUELL_ZWEIKAMPF&&uebung==="stossen")?x.besteReissen:0;
    const duellStand=(x)=>(HEBEN_DUELL_ZWEIKAMPF&&uebung==="stossen"&&x.besteReissen<=0)
      ?0:gebucht(x)+beste(x);
    const ansage={};
    // Nachskalierung der geplanten Spruenge, damit der Eroeffnungs-Versatz aus (B) das
    // geplante ZIELGEWICHT nicht verschiebt — s. HEBEN_DUELL_EROEFFNUNG_K oben. 1 bedeutet
    // "kein Versatz", und dann rechnet der Sprung unten bit-identisch wie bisher.
    const sprungFaktor={};
    for(const u of [a,b]){
      // Deckel bei 97 % des Tagesmaximums: ohne ihn eroeffnete ein Heber mit ANSAGE nahe
      // 99 rechnerisch ueber 100 % seines Maximums (0,94 Basis + 49*0,0016 = 1,018) und
      // riss den ERSTEN Versuch fast sicher — genau die Kalibrierungsfalle, die schon bei
      // den dritten Versuchen ohne Deckel auftrat (s. Kommentar bei "REAKTION AUF DEN
      // DUELLSTAND" unten). Der Deckel laesst ANSAGE weiter die Eroeffnungshoehe heben,
      // ohne sie ins garantierte Misslingen zu schicken.
      const anteilRein=Math.min(0.97,plan.eroeffnung+(u.ANSAGE-50)*HEBEN_ANSAGE_EROEFFNUNG);
      // DUELLBEWUSSTE EROEFFNUNG (s. HEBEN_DUELL_EROEFFNUNG_K oben). `kraft` ist der
      // erreichbare Zweikampf-Stand: schon Gebuchtes plus das, was in dieser Uebung noch
      // maximal geht. Im Reissen ist das das Verhaeltnis der Tagesmaxima (die "Meldeleistung",
      // die im echten Wettkampf vor der Sitzung bekannt ist); im Stossen zaehlt der tatsaechlich
      // gehobene Reiss-Ausgang mit, ein im Reissen Abgestuerzter eroeffnet das Stossen also
      // mutig — genau Pizzolatos 212 kg.
      const gegner=u===a?b:a;
      const kraftU=gebucht(u)+max(u), kraftG=gebucht(gegner)+max(gegner);
      const lage=kraftG>0?kraftU/kraftG-1:0;
      // G1, LAGE "entscheidend": zusaetzlicher Versatz Richtung SICHER fuer BEIDE Heber,
      // unabhaengig von der eigenen Duellstaerke -- "sichern, nicht zocken" (Dokument-
      // Tabelle, Zeile 3). Die normale, duellstaerke-abhaengige Richtung (lage oben) bleibt
      // unveraendert bestehen; der Bias kommt nur OBENDRAUF und nur nach unten (der obere
      // Deckel HEBEN_DUELL_EROEFFNUNG_MAX bleibt exakt wie zuvor, keine aggressivere
      // Eroeffnung wird dadurch moeglich). Bei "offen"/"entschieden" ist der Bias 0 und die
      // Zeile unten bit-identisch zur Basisformel.
      const teamBias=(teamLage==="entscheidend")?-HEBEN_TEAM_SICHERN_VERSATZ:0;
      const versatzMin=-HEBEN_DUELL_EROEFFNUNG_MAX+Math.min(0,teamBias);
      const versatz=Math.max(versatzMin,
        Math.min(HEBEN_DUELL_EROEFFNUNG_MAX,-HEBEN_DUELL_EROEFFNUNG_K*lage+teamBias));
      // MUTIGER EROEFFNEN JA, UEBER DIE EIGENE SICHERHEIT HINAUS NEIN. Die Lehrmeinung ist an
      // dieser Stelle eindeutig: die Eroeffnung ist "ein Gewicht, das der Heber schon oft
      // gemacht hat und dem er voll vertraut" (Greg Everett) — "missing an opener is a bad way
      // to start a meet". Der Versatz nach OBEN darf den Heber deshalb hoechstens bis an seinen
      // eigenen Risiko-Massstab schieben (denselben, den die Erfolgskurve unten als risikoMax
      // benutzt, s. HEBEN_WAGNIS_ANSAGE_FLEX), nie darueber.
      // OHNE DIESEN DECKEL GEMESSEN (200 Spiele): das Gelingen im ersten Reissversuch fiel von
      // 85,3 auf 81,3 % und damit unter den IWF-Korridor (84-90 %) — ein vorsichtiger Heber
      // (niedrige ANSAGE, also niedriger risikoMax) wurde von der Duell-Lage in eine Eroeffnung
      // gedraengt, die er nach der eigenen Risikokurve gar nicht halten kann. Math.max mit
      // anteilRein sorgt dafuer, dass der Deckel nur den ZUSCHLAG begrenzt und nie die heutige
      // Eroeffnung absenkt; bei versatz<=0 ist er ohne Wirkung. Der 0,97-Deckel bleibt daneben
      // wie bisher bestehen (er haelt einen Heber mit hoher ANSAGE davon ab, den ERSTEN Versuch
      // quasi sicher zu reissen, s. Kommentar darunter).
      const mutDeckel=Math.max(anteilRein,
        Math.min(0.97,1+(u.ANSAGE-50)*HEBEN_WAGNIS_ANSAGE_FLEX));
      const anteil=Math.min(0.97,mutDeckel,Math.max(0.5,anteilRein+versatz));
      // Zielgewicht-Invarianz: anteil*(1+s1')*(1+s2') = anteilRein*(1+s1)*(1+s2), erreicht
      // ueber denselben Faktor auf BEIDE Spruenge — deshalb bleibt die von der Lehrmeinung
      // geforderte ABNEHMENDE Sprungfolge (93-97-100) erhalten und die sechs Slot-Rollen
      // bleiben in derselben Reihenfolge unterscheidbar. Immer wenn anteil am Ende gleich
      // anteilRein ist — ausgeglichenes Duell (versatz=0) oder einer der beiden Deckel
      // schneidet den Versatz weg — ist der Faktor exakt 1 und der Sprung unten bit-identisch.
      sprungFaktor[u.id]=Math.sqrt(anteilRein/anteil);
      ansage[u.id]=Math.max(1,Math.round(max(u)*anteil));
      u.letzteLast=0;
    }
    // KUEHN_FLAG: haelt fest, ob der ZULETZT von lastFuer() berechnete Versuch des Hebers
    // ueber das nackte Ausgleichskilo hinausging (s. HEBEN_WAGNIS_MAX_KG oben). lastFuer()
    // wird pro Versuch zweimal aufgerufen (einmal zur Reihenfolge-Sortierung, einmal fuer
    // den tatsaechlichen Versuch direkt danach) — der zweite, tatsaechlich genutzte Aufruf
    // ueberschreibt den Wert des ersten, bevor er unten gelesen wird, also ist stets der
    // fuer den ECHTEN Versuch gueltige Stand zu sehen.
    const kuehnFlag={};
    // Die Last des naechsten Versuchs — die geplante Ansage, im dritten Versuch dazu die
    // Reaktion auf den Duellstand. Als Funktion, weil die Reihenfolge des dritten Versuchs
    // (s.u.) beide Ansagen kennen muss, BEVOR einer von beiden gehoben hat.
    // G3 (Fable-Ideen 30.09., Politur A, Klasse A): "DIE ANSAGE-AENDERUNG WIRD SICHTBAR".
    // Haelt NUR fest, was die geplante Ansage VOR der Duellstand-Reaktion war, wenn genau
    // diese Reaktion sie tatsaechlich ueberschreibt (der "Ansage 126 — geaendert auf 128"-
    // Moment am Meldetisch) -- reine Lesebuchfuehrung auf einer lokalen Map, kein rr(), kein
    // Einfluss auf kg/u.summe/wert(). `ansageAltMap[u.id]` wird wie `kuehnFlag[u.id]` bei
    // JEDEM Aufruf von lastFuer() neu gesetzt; da der fuer die Anzeige/den Boxscore relevante
    // Aufruf der LETZTE vor dem Lesen ist (exakt dasselbe Vertragsmuster wie kuehnFlag, s.
    // Schleife unten), spiegelt sie immer den tatsaechlich genutzten Stand.
    const ansageAltMap={};
    const lastFuer=(u,v)=>{
      const gegner=u===a?b:a;
      let kg=ansage[u.id];
      kuehnFlag[u.id]=false;
      ansageAltMap[u.id]=null;
      // REAKTION AUF DEN DUELLSTAND: liegt der Heber vor dem dritten Versuch hinter dem
      // Gegner, zieht er auf dessen Last plus ein Kilo. Das ist die IWF-Idee "nimm ein
      // Kilo mehr fuer den Sieg" — und es macht aus zwei Nebeneinander-Auftritten ein
      // Wechselspiel. Ob er es schafft, entscheiden LAST (wie weit ueber seinem Maximum
      // die Ansage liegt) und NERVEN.
      // ...aber nur, wenn es ueberhaupt in Reichweite ist. Ohne den Deckel sprang ein
      // Heber, der gegen einen viel staerkeren Gegner antrat, weit ueber sein
      // Tagesmaximum und riss fast sicher — gemessen fiel die Gelingensquote im dritten
      // Versuch dadurch auf 36,7 % (Ziel 50 bis 63) und die Nullwertungen stiegen auf
      // 4,8 % (Ziel hoechstens 3). Real versucht das auch niemand: wer sechs Prozent
      // ueber seinem Maximum ansagen muesste, hebt sein eigenes Programm zu Ende.
      // ZWEIKAMPF STATT UEBUNG (s. HEBEN_DUELL_ZWEIKAMPF oben): verglichen wird der Stand auf
      // der Anzeigetafel, nicht der Stand in der laufenden Uebung. Im Reissen ist `gebucht`
      // beidseitig 0 und `duellStand` identisch `beste` — der Ausdruck reduziert sich dort
      // exakt auf den alten Math.round(beste(gegner))+1, die Aenderung greift also nur im
      // dritten Stossversuch. Wer im Reissen genullt hat, kann den Zweikampf nicht mehr
      // gewinnen (Zweikampf 0) und hebt sein eigenes Programm zu Ende, statt eine Jagd zu
      // fahren, die ihm nichts mehr bringen kann.
      const kannZweikampf=!(HEBEN_DUELL_ZWEIKAMPF&&uebung==="stossen"&&u.besteReissen<=0);
      if(v===2&&kannZweikampf&&duellStand(gegner)>duellStand(u)){
        // Was in DIESER Uebung noetig ist, damit der eigene Zweikampf-Stand vorn liegt:
        // gebucht(u) + kg > duellStand(gegner).
        const basisZiel=Math.round(duellStand(gegner)-gebucht(u))+1;
        // KUEHNER VERSUCH: freiwilliger Zuschlag ueber das Ausgleichskilo hinaus,
        // deterministisch aus ANSAGE — ein selbstbewusster Heber wagt mehr, kein
        // zusaetzlicher Wuerfel an dieser Stelle (s. HEBEN_WAGNIS_MAX_KG oben).
        // G1: das Wagnis-FENSTER (der Deckel, nicht die ANSAGE-Nutzung darunter) atmet mit
        // der Team-Lage -- "entscheidend" schliesst es auf das nackte Ausgleichskilo (0
        // Zuschlag, sichern statt zocken), "entschieden" oeffnet es weiter (das Team-Ergebnis
        // steht ohnehin fest, "fuer die Tafel" heben), "offen" laesst es wie heute. ANSAGE
        // entscheidet weiterhin unveraendert, WIE VIEL von einem gegebenen Fenster genutzt
        // wird (derselbe HEBEN_WAGNIS_ANSAGE_K-Koeffizient).
        const wagnisMaxKg=teamLage==="entscheidend"?0
          :teamLage==="entschieden"?HEBEN_WAGNIS_MAX_KG*HEBEN_TEAM_OFFEN_WAGNIS_FAKTOR
          :HEBEN_WAGNIS_MAX_KG;
        const zuschlag=Math.min(wagnisMaxKg, Math.max(0,u.ANSAGE-50)*HEBEN_WAGNIS_ANSAGE_K);
        const ziel=basisZiel+Math.round(zuschlag);
        if(ziel<=max(u)*1.06){
          // G3: die geplante Ansage, BEVOR der Duellstand sie ueberschreibt -- nur gesetzt,
          // wenn `ziel` sie tatsaechlich anhebt (reiner Vorher-Wert fuer die Anzeige).
          if(ziel>kg)ansageAltMap[u.id]=kg;
          kg=Math.max(kg,ziel);
          // "kuehn" heisst: der tatsaechlich genutzte Zielwert liegt ECHT ueber dem nackten
          // Ausgleichskilo — nicht nur die unveraenderte Minimalreaktion.
          if(kg>basisZiel)kuehnFlag[u.id]=true;
        }
      }
      // Die Last steigt nie und geht nie abwaerts unter die schon gehobene.
      return Math.max(kg,Math.round(beste(u))+ (beste(u)>0?1:0));
    };
    // SPIELZEIT-REGEL (30.11.): `NV` Versuche je Uebung (3 = alt). Bei 2 ist der zweite der ENTSCHEIDUNGSVERSUCH und rechnet wie der alte
    // dritte (Quote BASIS[2], Reaktion auf den Duellstand, NERVEN-Zuschlag); der Sprung dorthin ist die Summe beider alten Spruenge.
    const NV=hebenVersucheAnzahl();
    for(let v=0;v<NV;v++){
      const vi=(NV===2&&v===1)?(spielzeitRegel().hebenFinalStufe??2):v; // Index der alten Versuchsstufe
      const letzter=v===NV-1;
      // Erster und zweiter Versuch: Reihenfolge ohne Folgen, niemand reagiert. Dritter
      // Versuch: die leichtere Ansage zuerst (IWF), gleiche Ansage per Los — s. Kopfkommentar.
      // Wer als Zweiter hebt, rechnet seine Last unten NEU (lastFuer liest den frischen
      // Stand) und zieht damit ggf. auf den Ausgang des Ersten nach; nur aufwaerts, weil
      // lastFuer nie unter die geplante Ansage geht.
      let reihe=[a,b];
      if(letzter){
        const ka=lastFuer(a,vi), kb=lastFuer(b,vi);
        reihe=ka<kb?[a,b]:kb<ka?[b,a]:(rr()<0.5?[a,b]:[b,a]);
      }
      for(const u of reihe){
        const kg=lastFuer(u,vi);
        // KUEHNER VERSUCH: der ZULETZT (also fuer DIESEN Versuch) berechnete Stand von
        // kuehnFlag — der obige lastFuer(u,v)-Aufruf hat ihn gerade neu gesetzt.
        const kuehn=!!kuehnFlag[u.id];
        // Risiko-Massstab statt nacktem Tagesmax: s. HEBEN_WAGNIS_ANSAGE_FLEX oben. Nur
        // fuer die Erfolgschance gedehnt — Tagesmax/Sinclair-Anzeige bleiben unangetastet.
        const risikoMax=Math.max(1,max(u)*(1+(u.ANSAGE-50)*HEBEN_WAGNIS_ANSAGE_FLEX));
        const ueber=Math.max(0,kg/risikoMax-1);
        // KEINE NEUE KURVE: ein kuehnerer (also groesserer) kg-Wert erhoeht `ueber`
        // automatisch — dieselbe -ueber*HEBEN_WAGNIS_K-Gerade bewertet jeden Versuch,
        // ob Eroeffnung, Sprung oder kuehner Ausgleichsversuch (Recherche Abschnitt 2.3).
        const p=Math.max(0.05,Math.min(0.97,
          HEBEN_BASIS[uebung][vi]
          +(u.TECHNIK-50)*HEBEN_TECHNIK_K
          +(u.NERVEN-50)*HEBEN_NERVEN_K
          +(vi===2?(u.NERVEN-50)*HEBEN_NERVEN_K_DRITT:0)
          // WIEDERHOLUNG IST LEICHTER ALS EINE NEUE ANSAGE. Die Quoten aus der Studie
          // gelten fuer den PLANMAESSIGEN Versuchsaufbau; ein wiederholtes Gewicht ist
          // dagegen eine Last, die der Heber schon einmal angegriffen hat und die unter
          // seinem urspruenglichen Plan liegt. Ohne diesen Zuschlag lagen die
          // Nullwertungen bei 4,4 % (Ziel hoechstens 3): wer einmal riss, riss meist
          // wieder, weil dieselbe Zahl mit derselben Wahrscheinlichkeit gewuerfelt wurde.
          // G4: der Zuschlag selbst atmet jetzt mit ERHOLUNG statt flach 0,19 zu sein (s.
          // HEBEN_WIEDERHOLUNG_BASIS-Kommentar oben) -- bei ERHOLUNG 50 bit-identisch zum
          // alten Flachwert.
          +(kg<=u.letzteLast?(HEBEN_WIEDERHOLUNG_BASIS+(u.ERHOLUNG/100)*HEBEN_WIEDERHOLUNG_ERHOLUNG_K):0)
          -ueber*HEBEN_WAGNIS_K));
        u.letzteLast=kg;
        // G2 (Fable-Ideen 30.09., Politur A, Klasse A): "DREI KAMPFRICHTER, DREI LAMPEN, EIN
        // KNAPP!". `wurf` ist GENAU derselbe einzelne rr()-Zug, der gueltig/gueltig vorher
        // ohne Zwischenspeicherung bestimmt hat -- nur jetzt in einer Variablen gehalten, die
        // rr()-Reihenfolge/der Verbrauch ist bit-identisch unveraendert. `marge` (Abstand zur
        // Schwelle) ist reine Anzeigeableitung fuer die drei Kampfrichterlampen in
        // bodenHeben() -- fliesst in keine Formel/kein wert() ein.
        const wurf=rr();
        const gueltig=wurf<p;
        const marge=p-wurf;
        // PUNKTESIEG/VERLETZUNG: nur beim kuehnen Versuch, und nur je einer der beiden je
        // Versuch (Erfolg schliesst Verletzung aus, s. HEBEN_INJURY_BASIS-Kommentar oben).
        let punktesieg=false, verletzt=false;
        if(kuehn){
          u.kuehneVersuche++;
          if(gueltig){
            // BELOHNUNG BEI GELINGEN — bewusst NICHT in u.summe/u.zweikampf (s. grosser
            // Kommentar bei HEBEN_WAGNIS_MAX_KG oben; die echt gehobenen Kilogramm zaehlen
            // dort schon ganz regulaer ueber setzeBeste() unten). "Punktesieg" ist eine
            // reine Ticker-/Boxscore-Auszeichnung neben der gewerteten Zahl, kein
            // zusaetzliches Kilogramm und keine zusaetzliche PPS-Injektion in wert().
            punktesieg=true;
            u.kuehneErfolge++;
          } else {
            // VERLETZUNG BEI MISSLINGEN — selten (Ziel ~0,7 % der kuehnen Versuche,
            // Recherche 3.2), rein kosmetisch: kein zusaetzlicher Malus auf summe, die
            // andere Uebung oder kuenftige Versuche. Der einzige numerische Effekt eines
            // misslungenen kuehnen Versuchs bleibt der ohnehin bestehende Fehlversuch
            // (0 Punkte fuer diese Uebung, s. HEBEN_FEHL_REDUKTION-Zweig unten).
            const pVerletzt=Math.min(HEBEN_INJURY_CAP, HEBEN_INJURY_BASIS+HEBEN_INJURY_K*ueber);
            if(rr()<pVerletzt){ verletzt=true; u.kuehnVerletzt++; }
          }
        }
        if(gueltig){
          setzeBeste(u,kg);
          u.versucheBis+=vi+1;
          // Naechste Ansage: geplanter Sprung, groesser bei hoher ANSAGE.
          const sprungF=1+(u.ANSAGE-50)*HEBEN_ANSAGE_SPRUNG;
          let basisSprung=NV===2?((1+plan.sprung1*sprungF)*(1+plan.sprung2*sprungF)-1)
            :(v===0?plan.sprung1:plan.sprung2)*sprungF;
          if(NV===2&&spielzeitRegel().hebenSprungK!=null)basisSprung=(1+basisSprung)**spielzeitRegel().hebenSprungK-1;
          // Nachskalierung aus (B): sie haelt das geplante Zielgewicht trotz verschobener
          // Eroeffnung fest (s. sprungFaktor oben). Faktor 1 = unveraendert. Der Boden
          // Math.max(kg+1,...) bleibt die reale IWF-Mindeststeigerung von 1 kg.
          const sprung=(1+basisSprung)*sprungFaktor[u.id]-1;
          ansage[u.id]=Math.max(kg+1,Math.round(kg*(1+sprung)));
        } else {
          // Fehlversuch: die Last SENKEN statt zu wiederholen (Chris' Fund, s.
          // HEBEN_FEHL_REDUKTION oben) — ein realistischerer Versuchsplan reagiert auf einen
          // gerissenen Versuch, statt ihn stur zu wiederholen. Der Floor am Kopf der naechsten
          // Runde ("Last steigt nie... unter die schon gehobene") verhindert, dass das je unter
          // eine bereits erfolgreich gehobene Last faellt.
          ansage[u.id]=Math.max(1,Math.round(kg*(1-HEBEN_FEHL_REDUKTION)));
        }
        // G2, ZUSATZ "WO ES SCHEITERT": rein ableitend aus bereits vorhandenen Sub-Skills
        // (TECHNIK vs. LAST), kein neuer Wurf. Nur fuer einen Stossen-Fehlversuch belegt --
        // ein schwacher Techniker scheitert im Umsetzen (Clean), ein schwacher Kraftheber im
        // Ausstoss (Jerk). Reine Beschriftung der Fehlversuch-Zeile im Ticker.
        const scheiterOrt=(uebung==="stossen"&&!gueltig)
          ?(u.TECHNIK<u.LAST?"Umsetzen":"Ausstoß"):null;
        u.runden.push({kg, gueltig, uebung, versuch:v+1, kuehn, punktesieg, verletzt, marge,
          ansageAlt:ansageAltMap[u.id], scheiterOrt,
          punkte:gueltig?kg:0,
          ereignis:(uebung==="reissen"?"Reißen":"Stoßen")+", "+(v+1)+". Versuch, "+kg+" kg — "
                   +(gueltig?"gültig":"ungültig")+(kuehn?" (kühner Versuch)":"")});
      }
   };
  }

