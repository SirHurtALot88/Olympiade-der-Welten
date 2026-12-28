  // ================== EISKUNSTLAUF: KUER-BEWEGUNGSMASCHINE (stepKuer, Ziel 2) ==================
  // Opus-Plan 10.09. ("opus-plan-feinschliff-vier-disziplinen-09-10.md" Abschnitt 5.1).
  // Angeschlossen ueber buehnenBewegung() oben, exklusiv auf art.duett gegated
  // (BUEHNE_ART.eiskunstlauf — kein anderer Buehnen-Achter traegt dieses Flag, s. Kommentar
  // dort). DER VERTRAG AUS PR 0 GILT HIER WOeRTLICH: diese Funktion schreibt AUSSCHLIESSLICH
  // neue, praesentationale viz*-Felder auf `u`, NIEMALS u.summe/u.runden/u.aktuell/
  // u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done, und ruft NIEMALS rr() auf —
  // disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen sie mit jedem Frame mit.
  //
  // SPOTLIGHT STATT GEDRAENGE (13.09.). Bis hierher fuhren ALLE sechs Paare gleichzeitig
  // ueber die Flaeche — Chris: "aktuell bewegen sie sich zwar viel, aber ich weiss nicht ob
  // alle gleichzeitig sinnvoll ist". Im echten Eiskunstlauf ist die ganze Startgruppe nur
  // im sechsminuetigen Aufwaermen gemeinsam auf dem Eis; danach laeuft JEDES PAAR SEIN
  // PROGRAMM ALLEIN, die uebrigen warten ausserhalb (ISU-Format, Quellen in
  // docs/design/eiskunstlauf-startreihenfolge-spotlight-recherche-13-09.md Abschnitt 3).
  // Dieselbe strukturelle Korrektur, die stepCypher() Breaking schon gebracht hat ("in einem
  // echten Cypher tanzt IMMER GENAU EINER in der Mitte, der Rest steht im Ring"). Jeder
  // Teilnehmer traegt dafuer eine ROLLE (u.vizRolle: kuer / warte / kiss / weg), die sich
  // allein aus der Startgruppe und dem Stand der Warteschlange ergibt — s. kuerStartliste()
  // und kuerAktiveGruppe() unten. Die Reihenfolge selbst baut bauBuehne() (dortiger
  // Kommentar "STARTREIHENFOLGE"); hier wird sie nur GELESEN.
  //
  // GRUNDFAHRT: eine Lissajous-Figur (x=cx+a*sin(w1*t+phi), y=cy+b*sin(w2*t)), deren
  // Parameter phi/w1/w2 DETERMINISTISCH aus einer Paar-ID gehasht werden (kuerHash(), kein
  // rr()!) — dieselbe Grundidee wie eiskunst.tsx:80-109 (dort hash(t.code) fuer die
  // React-Buehne), hier zum ersten Mal auch im Motor. Beide Partner eines Duetts teilen
  // dieselbe Grundkurve (Paar-ID = die kleinere der beiden u.id, symmetrisch fuer beide
  // Partner berechenbar) und stehen mit festem Seitenversatz nebeneinander darauf (s.
  // u.vizVersatz unten). Das `t` darin ist seit 13.09. NICHT mehr die globale `buehneT`,
  // sondern u.vizBahnT — eine eigene Uhr je Paar, die bei einem Halt stehenbleibt; das ist
  // der Kern der Sturz-Teleport-Behebung, s. Kommentar bei KUER_TEMPO unten. Ein Solo-Rest
  // (ungerade Feldgroesse, s. bauBuehne()-Kommentar "FRAGE A") hat keinen Partner und faehrt
  // seine eigene Kurve allein (paarId=eigene u.id, eigenR=0).
  //
  // ELEMENTE: sobald stepBuehne() einen Durchgang enthuellt (u.aktuell zaehlt hoch — hier
  // NUR gelesen, nie geschrieben; u.vizAktuell haelt den zuletzt GESEHENEN Wert fest, damit
  // der Uebergang genau einmal pro Durchgang ausgeloest wird), wechselt vizPhase in ein
  // Element: pirouette/hebung/wurf nach u.aktuell%3 — deterministisch, kein Zufall. Erfolg/
  // Fehlschlag kommen direkt aus u.runden[u.aktuell].ereignis gegen art.erfolgWort/
  // art.failWort — genau die Unterscheidung, die zeichneBreaking() (oben) fuer sich schon
  // liest. Ein Fehlschlag ueberschreibt das Element optisch mit vizSturz (liegen bleiben,
  // dann weiterfahren) statt es sauber zu zeigen.
  function kuerHash(id,salt){
    const x=Math.sin(id*12.9898+salt*78.233+4.1)*43758.5453;
    return x-Math.floor(x);
  }
  // Eisflaeche fuer die ZEICHNUNG des Ovals (bodenEis() oben) — unveraendert, das Eis
  // behaelt seine Groesse. Die BEWEGUNG laeuft seit dem Spotlight-Umbau (13.09.) nicht
  // mehr auf dieser Flaeche, sondern auf der engeren kuerBahn() direkt darunter.
  function kuerFlaeche(){
    return {cx:W*0.5, cy:H*0.5, ax:W*0.35, ay:H*0.28};
  }
  // ---- SPOTLIGHT-GEOMETRIE (13.09.) ------------------------------------------------
  // DREI ZONEN auf derselben, unveraenderten Eisflaeche, alle aus EINER Stelle, damit
  // Bewegung (stepKuer) und Zeichnung (zeichneDuett) nie auseinanderlaufen — dasselbe
  // Prinzip, das kuerFlaeche() schon fuer Eisoval und Kufenbahn durchhaelt.
  //
  //   kuerBahn()   — die Kuerbahn des GERADE laufenden Paares (Mitte-rechts vom Eis).
  //   kuerWarte()  — Startbereich an der Bande: die Paare, die noch nicht dran waren.
  //   kuerKiss()   — "Kiss and Cry": das Paar, das eben fertig ist, wartet auf die Wertung.
  //
  // WARUM DIE BAHN OBEN NICHT WEITER HOCHREICHEN DARF. Chris, 13.09.: "das embedded ist
  // genau ueber den charakteren die duerften sich nicht darueber bewegen". Ueber der
  // Leinwand liegt ein HTML-Overlay — der Broadcast-Bug (.bbug, battle-mode.html/.css,
  // top:8px, rund 47 Anzeige-Pixel hoch) und, auf derselben Hoehe, der zentrierte
  // .bbugcallout. Weil die Leinwand responsiv skaliert (canvas{width:100%}, intern
  // 1240x470), belegen diese FESTEN CSS-Pixel je nach Darstellungsbreite immer mehr
  // LEINWANDHOEHE. Nachgemessen (Playwright, .bbug-Unterkante in Leinwand-Anteilen):
  //
  //     Fenster 1300px -> Leinwand 1242px -> Bug bis 10,0 % H
  //     Fenster 1024px -> Leinwand  966px -> Bug bis 12,9 % H
  //     Fenster  820px -> Leinwand  762px -> Bug bis 16,4 % H
  //     Fenster  600px -> Leinwand  542px -> Bug bis 23,0 % H
  //     Fenster  420px -> Leinwand  362px -> Bug bis 44,3 % H
  //
  // Das deckt sich mit dem, was der CSS-Kommentar bei .bahnhud (Staffel-HUD) schon als
  // getesteten Platzbedarf festhaelt ("15% Leinwandhoehe raeumt dem Bug in jeder
  // getesteten Groesse Platz") — und zeigt zugleich, dass es darunter noch enger wird.
  //
  // DIE ALTE BAHN (kuerFlaeche) reichte bis H*0.22, und Sprite-Koepfe stehen ~35 px, die
  // Schwebetexte bis 50 px UEBER dem Fusspunkt. Im Vorher-Beleg landete das
  // "DUETT"-Etikett bei y≈46 und ein "+111"-Schweber bei y≈47 — exakt auf der Unterkante
  // des Bugs (gemessen 47,2). Genau die Ueberlappung, die Chris beschreibt.
  //
  // JETZT: Bahn ab H*0.50-H*0.145 = H*0.355, Sprite-Kopf damit ab H*0.281; oberster
  // Warteplatz H*0.335, Kopf ab H*0.261. Beides bleibt bis hinunter zu einem 600-px-
  // Fenster ueber dem Bug. Die Schwebetexte bekommen in zeichneDuett() zusaetzlich eine
  // harte Obergrenze bei H*0.27, weil sie als einzige Beschriftung nach OBEN wandern.
  // Bei 420 px Fensterbreite frisst der Bug 44 % der Leinwandhoehe — dort hilft keine
  // Geometrie mehr, das ist ein CSS-Thema des Overlays selbst und nicht Sache der Kuer.
  function kuerBahn(){
    return {cx:W*0.54, cy:H*0.50, ax:W*0.168, ay:H*0.145};
  }
  // Warteplatz Nummer `slot` (0 = als naechstes dran) an der rechten Bande, von oben nach
  // unten. Bei sechs Startgruppen warten hoechstens fuenf, der unterste Platz liegt damit
  // bei H*0.335+4*H*0.082 = H*0.663 und bleibt ueber dem Kiss-and-Cry (H*0.755).
  function kuerWarte(slot){
    return {x:W*0.875, y:H*0.335+Math.min(Math.max(slot,0),4)*H*0.082};
  }
  function kuerKiss(){
    return {x:W*0.875, y:H*0.755};
  }
  const KUER_ELEMENT_DAUER=1.4, KUER_STURZ_DAUER=1.0;
  // ================== E0: DER KUER-BAUPLAN (Buehne-Auftritt-Konzeptreview 26.09., Abschnitt
  // 2.4) ==================
  // ERSETZT DIE MODULO-BESCHRIFTUNG. Vorher war das "Element", das dem Zuschauer angezeigt
  // wurde, nur `["pirouette","hebung","wurf"][u.aktuell%3]` (:16300 vor dieser PR) -- ein
  // Zaehler-Rest, kein Kuerplan, und ohne echten Elementnamen im Feed. `art.rundenN:12` trifft
  // laut Review schon die reale Groessenordnung einer Senioren-Kuer (sieben Sprungelemente,
  // drei Pirouetten, eine Schrittfolge, eine Choreosequenz), nur die BESCHRIFTUNG bildete das
  // bisher nicht ab. KUER_ELEMENTE ist deshalb ein fester Bauplan mit zwoelf Eintraegen, in
  // genau dieser Zaehlung (7/3/1/1) und einer plausiblen Reihenfolge (Review-Beispiel: Sprung,
  // Sprung, Pirouette, Sprung, Schritte, Sprung | Sprung, Pirouette, Sprung, Sprung, Choreo,
  // Pirouette) -- REIN DEKORATIV: `typ`/`name` steuern nur die Beschriftung im Feed (unten,
  // "EISKUNSTLAUF-ELEMENTNAME") und `pose` nur, welches u.vizPhase stepKuer() fuer dieses
  // Element setzt (s. Aufrufstelle) -- "pirouette"/"wurf" sind dieselben zwei Zeichen-Posen
  // wie vorher (Drehung bzw. Sprungbogen in zeichneDuett()), "schritte"/"choreo" sind neue
  // Werte ohne eigene Sonderzeichnung (fallen auf die normale Gleitpose zurueck, passend zu
  // Schrittfolge/Choreo, die im echten Sport kein einzelner Sprung-/Spinmoment sind). Nichts
  // davon beeinflusst `rezept`/`rr()`/`punkte`/`ereignis` -- diese bleiben exakt der
  // generische Durchgangs-Wurf aus bauBuehne() (s. dort), unveraendert.
  // KUERZEL (Broadcast-Optik Buehne-Auftritt 27.09., E-B1): die ISU-Kurzschreibweise je
  // Element, wie sie der technische Kampfrichter ausruft -- REIN DEKORATIV wie `name`/`pose`
  // oben, geht in keine Formel/kein rr() ein. Wird auf dem Eis ueber dem Punkte-Schweber und
  // in der Elementkasten-Legende gelesen (s. dortige Kommentare).
  const KUER_ELEMENTE=[
    {typ:"sprung",    name:"Doppelaxel",           pose:"wurf",      kuerzel:"2A"},
    {typ:"sprung",    name:"Dreifachlutz",         pose:"wurf",      kuerzel:"3Lz"},
    {typ:"pirouette", name:"Standpirouette",       pose:"pirouette", kuerzel:"SSp"},
    {typ:"sprung",    name:"Dreifachflip",         pose:"wurf",      kuerzel:"3F"},
    {typ:"schritte",  name:"Schrittfolge",         pose:"schritte",  kuerzel:"StSq"},
    {typ:"sprung",    name:"Dreifachrittberger",   pose:"wurf",      kuerzel:"3Lo"},
    {typ:"sprung",    name:"Dreifachtoeloop",      pose:"wurf",      kuerzel:"3T"},
    {typ:"pirouette", name:"Sitzpirouette",        pose:"pirouette", kuerzel:"SSp"},
    {typ:"sprung",    name:"Dreifachsalchow",      pose:"wurf",      kuerzel:"3S"},
    {typ:"sprung",    name:"Kombinationssprung",   pose:"wurf",      kuerzel:"3Lz+2T"},
    {typ:"choreo",    name:"Choreosequenz",        pose:"choreo",    kuerzel:"ChSq"},
    {typ:"pirouette", name:"Kombinationspirouette",pose:"pirouette", kuerzel:"CCoSp"}
  ];
  // STURZ VS. WACKLER (dieselbe Review, Abschnitt 2.4, E0 zweiter Teil): der Anteil der
  // Fehlschlagzone (zwischen der Erfolgsschwelle `erfolg` und 1), der noch als "knapp
  // daneben" (Wackler) statt "deutlich daneben" (Sturz) gilt -- s. bauBuehne()s Durchgangs-
  // schleife, Kommentar dort. Kalibriert auf den in der Review genannten Zielsplit (aus
  // vormals ~47% "stuerzt" werden rund 30% Wackler + 15% Stuerze); reiner Anzeigewert, geht
  // in keine Punkteformel und keinen weiteren rr()-Aufruf ein.
  const KUER_KNAPP_ANTEIL=0.65;
  // ================== DER STURZ-TELEPORT UND SEINE BEHEBUNG (13.09.) ==================
  // Chris, woertlich: "wenn caraktere fallen teleportieren sie sich dann weiter obwohl sie
  // ja am selben punkt bleiben muessten eigentlich."
  //
  // BEFUND, NACHGESTELLT UND BESTAETIGT. zielX/zielY waren eine reine Funktion der GLOBALEN
  // Buehnenuhr `buehneT` (Math.sin(w1*buehneT+phi)). Die Uhr laeuft weiter, WAEHREND ein
  // Laeufer stuerzt und deshalb absichtlich auf der Stelle bleibt (`haeltStelle` — das ist
  // NICHT der Fehler, das ist gewollt und bleibt). Der Fehler stand in der Zeile danach:
  //
  //     else if(!haeltStelle){ nx=zielX; ny=zielY; }
  //
  // — ein unbedingter Sprung auf den Punkt, an den die Kurve inzwischen weitergelaufen ist,
  // ohne jede Zwischenstufe. Genau das sieht man als Teleport, und zwar in dem Moment, in
  // dem der Laeufer wieder aufsteht (nach KUER_STURZ_DAUER = 1,0 s; bei bis zu 76 px/s
  // Bahngeschwindigkeit also ein Satz von bis zu 76 px in EINEM Bild).
  //
  // ZWEI BEHEBUNGEN, WEIL EINE ALLEIN NICHT REICHT:
  //
  // 1. EIGENE BAHNUHR JE PAAR (`u.vizBahnT`), die STEHENBLEIBT, solange das Paar haelt.
  //    Damit gibt es die Luecke gar nicht mehr, die der Sprung ueberbrueckt hat: beim
  //    Aufstehen laeuft die Kurve genau dort weiter, wo sie beim Sturz stehengeblieben
  //    ist — buchstaeblich Chris' "muessten ja am selben punkt bleiben". Ein reiner
  //    Tempo-Deckel haette das NICHT geloest: nachgemessen (Playwright-Zustandsabzug,
  //    t=40 s) trieben die beiden Partner eines Paares auf 249 px auseinander, weil
  //    jeder Partner rund die Haelfte der Zeit in einer Pirouette haelt und die Kurve in
  //    dieser Zeit schneller davonlaeuft, als ein gedeckelter Schritt sie wieder einholt.
  //    Die Uhr ist PAARWEISE gemeinsam (beide Partner tragen denselben Wert und sie steht
  //    still, sobald EINER von beiden haelt) — sonst laufen die Uhren der Partner
  //    auseinander und das Duett zerfaellt genauso. Nebenbei ist das die realistischere
  //    Darstellung: im Paarlauf werden Pirouetten nebeneinander gelaufen, und wer stuerzt,
  //    wird vom Partner abgewartet.
  //
  // 2. GEDECKELTER SCHRITT statt Sprung auf den Zielpunkt — das Muster, das vorher nur
  //    fuer die Schlusspose dastand (`Math.min(dist, tempo*dt)` entlang der
  //    Verbindungslinie), jetzt fuer JEDEN Zielpunkt. Auf der Bahn selbst ist es nach
  //    Behebung 1 praktisch ein No-Op (die Kurve wandert je Bild ≤1,3 px bei 60 fps, der
  //    Deckel erlaubt 4,3 px, KUER_TEMPO 260 px/s bei 60 fps — `Math.min` greift nicht,
  //    die Figur sitzt exakt auf zielX/zielY wie vorher); es ist das Sicherheitsnetz
  //    gegen jede kuenftige Quelle
  //    eines Sprungs und zugleich der Weg, auf dem die Spotlight-Rotation ein- und
  //    ausfaehrt.
  //
  // ZAHLEN: 260 px/s liegt weit ueber der schnellsten Stelle der Grundfahrt auf kuerBahn()
  // (ax*w1_max = W*0.175*0.24 ≈ 52 px/s waagerecht, ay*w2_max ≈ 14 px/s senkrecht, plus
  // Partnerversatz 24*0.5 = 12 px/s, zusammen ≤ ~78 px/s) — auf der Bahn greift der Deckel
  // deshalb im Normalfall gar nicht (bei 60 fps wandert das Ziel ≤1,3 px je Bild, erlaubt
  // sind 4,3 px), die Figur sitzt exakt auf zielX/zielY wie vorher. Er greift nur nach
  // einem EINSEITIGEN Halt (ein Partner liegt, der andere faehrt weiter: Rueckstand ≤39 px,
  // aufgeholt in ~0,2 s) und beim Ein-/Auslaufen der Spotlight-Rotation (gut 500 px von der
  // Bande zur Bahn: ~1,9 s, langsam genug, um als Fahrt lesbar zu bleiben, kurz genug, um
  // nicht in die Elemente des naechsten Paares hineinzuragen). EIN Tempo fuer alles — es
  // gibt keinen Fall, in dem zwei verschiedene besser waeren.
  const KUER_TEMPO=260;
  // Wie lange eine Figur beim Element/Sturz tatsaechlich stehen bleibt — kuerzer als die
  // Elementdauer, s. Begruendung bei u.vizHalt in stepKuer().
  const KUER_HALT=0.5;
  // ---- STARTLISTE UND SPOTLIGHT (13.09.) -------------------------------------------
  // Die Startliste ist die Gruppenfolge, in der bauBuehne() die Warteschlange gebaut hat
  // (s. dortigen "STARTREIHENFOLGE"-Kommentar) — hier NUR GELESEN und aus der Reihenfolge
  // des ersten Auftauchens in `buehneQueue` rekonstruiert, damit diese Funktion keine
  // zweite Quelle der Wahrheit aufmacht. Sie kommt auch mit einer nicht gruppierten
  // Warteschlange zurecht (dann steht jede Gruppe eben dort, wo ihr erster Partner zuerst
  // auftaucht) — kein Sonderfall, kein Absturzpfad.
  //
  // ZWISCHENGESPEICHERT, weil sie je Bild gebraucht wird und sich innerhalb eines Spiels
  // nie aendert: der Cache haengt an der Identitaet des buehneQueue-Arrays, das bauBuehne()
  // je Spiel genau einmal neu anlegt.
  let kuerListeCache=null, kuerListeQuelle=null;
  function kuerStartliste(){
    if(kuerListeQuelle===buehneQueue && kuerListeCache)return kuerListeCache;
    const gesehen=new Set(), gruppen=[];
    for(const u of buehneQueue){
      if(!u||gesehen.has(u.id))continue;
      gesehen.add(u.id);
      const p=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN&&!gesehen.has(x.id)):null;
      if(p){ gesehen.add(p.id); gruppen.push([u,p]); } else gruppen.push([u]);
    }
    kuerListeQuelle=buehneQueue; kuerListeCache=gruppen;
    return gruppen;
  }
  // Welche Startgruppe ist gerade im Spotlight? Der zuletzt enthuellte Teilnehmer bestimmt
  // sie — dieselbe Regel, mit der zeichneHeben() sein aktives Duell findet ("das des zuletzt
  // enthuellten Zugs", s. `aktivNr` dort). `buehneZeiger` wird hier ausschliesslich GELESEN;
  // vor der ersten Enthuellung (Zeiger 0) und nach der letzten (Zeiger === Laenge) faellt
  // der Index sauber auf die erste bzw. letzte Gruppe.
  function kuerAktiveGruppe(gruppen){
    if(!buehneQueue.length)return 0;
    const u=buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)];
    if(!u)return 0;
    for(let i=0;i<gruppen.length;i++)if(gruppen[i].indexOf(u)>=0)return i;
    return 0;
  }
  // ---- BESUCHE (E-F1, Paket 1, 30.09.) ----------------------------------------------
  // `kuerStartliste()`/`kuerAktiveGruppe()` oben bleiben UNVERAENDERT und werden weiter von
  // der Tafel/dem Replay/der L-C-Zeile benutzt (zeichneEisStand/kuerZwischenstandZeilen/
  // kuerLC/kuerEisFuehrung/zeichneDuett) -- sie identifizieren ein Paar ueber seine FESTE
  // Identitaet (die Paarzusammensetzung), nicht ueber seine Position in der Warteschlange,
  // und bleiben deshalb auch bei zwei Besuchen je Paar richtig (ein Paar bleibt "Paar 3",
  // egal in welcher Reihenfolge seine beiden Besuche kommen).
  //
  // Die SPOTLIGHT-ROLLE (wer steht gerade auf dem Eis/wartet/sitzt im Kiss & Cry/ist weg,
  // s. Durchgang 1/3 in stepKuer()) kann sich darauf dagegen NICHT mehr verlassen: ohne
  // E-F1 betritt jedes Paar das Eis GENAU EINMAL, und seine feste Identitaet IST zugleich
  // seine Position in einer streng monoton durchlaufenen Reihenfolge -- ein Vergleich
  // "Paar-Index vs. aktiver Paar-Index" reichte deshalb aus. Mit E-F1 betritt ein Paar das
  // Eis ZWEIMAL (Kurzprogramm, spaeter Kuer), und die Kuer-Reihenfolge muss nicht mit der
  // Kurzprogramm-Reihenfolge uebereinstimmen (das ist der ganze Witz der Idee) -- die feste
  // Paar-Identitaet reicht als Positionsmass dann nicht mehr.
  //
  // `kuerBesuchsliste()` zerlegt `buehneQueue` deshalb stattdessen in zusammenhaengende
  // BESUCHE: ein Besuch ist eine ununterbrochene Folge von Enthuellungen DESSELBEN Paares.
  // Ein Paar ohne E-F1 (oder vor seinem ersten Umbau) hat genau einen Besuch -- identisches
  // Verhalten zu vorher, weil `kuerAktiverBesuch()` sich dann exakt wie `kuerAktiveGruppe()`
  // verhaelt. Ein Paar mit E-F1 hat zwei, in der Reihenfolge, in der `buehneQueue` sie
  // tatsaechlich enthaelt (Kurzprogramm-Besuch zuerst, Kuer-Besuch an seiner neuen Stelle).
  // ZWISCHENGESPEICHERT wie kuerStartliste() oben, an derselben buehneQueue-Identitaet.
  let kuerBesucheCache=null, kuerBesucheQuelle=null;
  function kuerBesuchsliste(){
    if(kuerBesucheQuelle===buehneQueue && kuerBesucheCache)return kuerBesucheCache;
    const besuche=[]; let i=0;
    while(i<buehneQueue.length){
      const u=buehneQueue[i];
      if(!u){ i++; continue; }
      const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
      const mitglieder=partner?[u,partner]:[u];
      const ids=new Set(mitglieder.map(x=>x.id));
      let j=i;
      while(j<buehneQueue.length && buehneQueue[j] && ids.has(buehneQueue[j].id))j++;
      besuche.push(mitglieder);
      i=j;
    }
    kuerBesucheQuelle=buehneQueue; kuerBesucheCache=besuche;
    return besuche;
  }
  // Wortgleiches Gegenstueck zu kuerAktiveGruppe(), nur ueber `besuche` statt `gruppen`.
  function kuerAktiverBesuch(besuche){
    if(!buehneQueue.length)return 0;
    const u=buehneQueue[Math.min(Math.max(buehneZeiger-1,0),buehneQueue.length-1)];
    if(!u)return 0;
    for(let i=0;i<besuche.length;i++)if(besuche[i].indexOf(u)>=0)return i;
    return 0;
  }
  // ---- PHASENENDE: EIN KLANG, ZWEI AUSLOESER (14.09.) -------------------------------
  // Hier endet eine laufende Phase: der passende Klang faellt und die Figur geht zurueck
  // ins Gleiten. Die Klangregeln sind woertlich die aus PR #903 und stehen bewusst an
  // EINER Stelle, weil es seit der Spotlight-Rotation ZWEI Wege gibt, auf denen eine Phase
  // endet:
  //
  //   1. DIE UHR LAEUFT AB (u.vizPhaseT<=0) — der alte, einzige Weg.
  //   2. DIE NAECHSTE ENTHUELLUNG KOMMT ZUERST — neu und seit 13.09. der Normalfall.
  //
  // WARUM WEG 2 NOETIG WURDE (nachgemessen, nicht vermutet). Die Runden-Warteschlange von
  // vorher enthuellte jeden Laeufer nur alle ~5,1 s (12 Laeufer x 0,425 s Umlauf); die
  // Elementdauer von 1,4 s lief in dieser Luecke bequem ab, Weg 1 trug alles. Die
  // Startreihenfolge enthuellt die beiden Partner eines Paares abwechselnd alle ~0,867 s —
  // KUeRZER ALS KUER_ELEMENT_DAUER. Die naechste Enthuellung setzt u.vizPhaseT damit wieder
  // auf 1,4 s, BEVOR die Uhr je null erreicht: fuer ein sauber gestandenes Element kam Weg 1
  // nie mehr zum Zug und der Landungsklang fiel lautlos aus. Belegt mit
  // scripts/probe-eiskunstlauf-ton.mjs Teil C: "landung" 66 Treffer auf main, 0 auf diesem
  // Branch (sprung/kufe/sturz unveraendert, weil die alle am Enthuellungsrand haengen und
  // nicht an der Uhr). Genau diese Klasse Regression faengt die Sonde jetzt selbst ab, s.
  // dortige Abnahmebedingung.
  //
  // WELCHER KLANG WANN — unveraendert gegenueber PR #903, nur der Zeitpunkt wandert:
  //   "einlauf"     -> kufe    (einmaliger Bewegungsstart zu Beginn der Kuer)
  //   Element sauber-> landung (Pirouette/Hebung/Wurf zurueck ins Gleiten)
  //   Element Sturz -> STILL   (der Sturzklang ist beim Ansatz schon gefallen; ein
  //                             Wiederaufstehen ist keine Landung — dieselbe Unterscheidung,
  //                             die warSturzVorAblauf auf Weg 1 trifft)
  //   "schlusspose" -> STILL   (Programmende, kein Element)
  //   "gleiten"     -> STILL   (schon abgeschlossen; die Wache gegen ein zweites Feuern,
  //                             wenn beide Wege denselben Uebergang sehen)
  //
  // E-B4, AUSWAHL + ZEITFENSTER (Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse A):
  // waehlt EINMAL je Paar, beim Uebergang in die Rolle "kiss" (Aufrufstelle in stepKuer()
  // Durchgang 2), welches Element als Zeitlupen-Wiederholung laeuft, und schneidet aus den
  // Ringpuffern BEIDER Partner (vizReplayBuf, s. Durchgang 3) genau das Zeitfenster dieses
  // Elements aus. Alles Gelesene ist zu diesem Zeitpunkt bereits enthuellt (das Paar hat
  // seine Kuer komplett durchlaufen) -- kein rr(), keine neue Zufallsentscheidung, reine
  // Ableitung aus bereits geschriebenen runden[]/vizReplayBuf-Eintraegen.
  //
  // REIHENFOLGE WIE IM PAPIER (Abschnitt 2.2, "E-B4"), MIT EINER VEREINFACHUNG: Schritt 1
  // ("Fuehrender stuerzt / Fuehrung uebernommen") liest hier u.vizBigIdx -- denselben Wert,
  // den buehneAuftrittBig() ohnehin schon live fuer die Ticker-Zeile markiert (s. dortige
  // Aufrufstelle), statt ihn ein zweites Mal ueber eine eigene, zeitgenaue Kopie der
  // Fuehrungsermittlung ueber alle Paare hinweg zu rekonstruieren. Schritt 2 (Sturz mit dem
  // groessten Punktverlust) und Schritt 3 (Element mit den meisten Punkten) bleiben
  // woertlich die im Papier beschriebene Rangfolge.
  //
  // `grenze` (E-F1, Paket 1, 30.09.): OBERE SCHRANKE fuer den Elementindex, standardmaessig
  // unbegrenzt (Infinity) -- unveraendertes Verhalten fuer den alten Einzelblock-Aufruf, bei
  // dem "das Paar hat seine Kuer komplett durchlaufen" (s. Kommentar oben) tatsaechlich
  // stimmt. Mit E-F1 wird diese Funktion jetzt auch am ENDE DES KURZPROGRAMMS aufgerufen
  // (die erste der beiden Kiss-&-Cry-Sitzungen, s. stepKuer() Durchgang 2) -- dort hat das
  // Paar nur die ersten `kurzN` Elemente geschafft, `u.runden` traegt wegen "ALLE DURCHGAENGE
  // SOFORT DURCHRECHNEN" (bauBuehne()) aber schon alle zwoelf, inklusive der spaeteren Kuer.
  // Ohne diese Schranke wuerde die Zeitlupen-Wiederholung nach dem Kurzprogramm ein Element
  // zeigen koennen, das live erst in der Kuer passiert -- ein echter Spoiler, nicht nur ein
  // kosmetischer Fehler. Der Aufrufer uebergibt die Zahl der bislang tatsaechlich
  // enthuellten Elemente dieses Besuchs.
  function kuerBerechneReplay(grp,grenze){
    const limit=grenze==null?Infinity:grenze;
    let owner=null, idx=-1;
    for(const u of grp){ if(u.vizBigIdx!=null&&u.vizBigIdx<limit){ owner=u; idx=u.vizBigIdx; break; } }
    if(owner==null){
      let bestSturz=null;
      for(const u of grp){
        (u.runden||[]).forEach((r,i)=>{
          if(i>=limit)return;
          const el=KUER_ELEMENTE[i]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
          if(r&&r.ereignis===BB().failWort&&!r.knapp&&el.typ==="sprung"){
            if(!bestSturz||r.punkte<bestSturz.r.punkte)bestSturz={u,idx:i,r};
          }
        });
      }
      if(bestSturz){ owner=bestSturz.u; idx=bestSturz.idx; }
    }
    if(owner==null){
      let best=null;
      for(const u of grp){
        (u.runden||[]).forEach((r,i)=>{ if(i>=limit)return; if(r&&(!best||r.punkte>best.r.punkte))best={u,idx:i,r}; });
      }
      if(best){ owner=best.u; idx=best.idx; }
    }
    if(owner==null||idx<0||!owner.vizReplayBuf)return null;
    // FENSTER: alle bereits aufgezeichneten Frames DIESES Partners mit demselben Elementindex
    // (der Ringpuffer traegt idx je Frame, s. Durchgang 3) -- Anfang/Ende dieses Elements in
    // buehneT. Beide Partner teilen dieselbe buehneT-Achse (Durchgang 2 oben), das Fenster
    // gilt deshalb fuer BEIDE gleichermassen, auch wenn ihre eigenen u.aktuell-Zaehler nicht
    // exakt gleich schnell voranschreiten.
    const fenster=owner.vizReplayBuf.filter(f=>f.idx===idx);
    if(!fenster.length)return null;
    const tStart=fenster[0].bt, tEnd=fenster[fenster.length-1].bt;
    if(tEnd<=tStart)return null;
    const frames=grp.map(u=>(u.vizReplayBuf||[]).filter(f=>f.bt>=tStart&&f.bt<=tEnd));
    if(frames.some(fr=>!fr.length))return null;
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const fr of frames)for(const f of fr){
      if(f.x<minX)minX=f.x; if(f.x>maxX)maxX=f.x; if(f.y<minY)minY=f.y; if(f.y>maxY)maxY=f.y;
    }
    const element=KUER_ELEMENTE[idx]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
    return {tStart,tEnd,frames,label:element.kuerzel,bbox:{minX,maxX,minY,maxY}};
  }
  // Reine Praesentation wie alles hier: schreibt nur auf u.vizPhase, ruft kein rr().
  function kuerPhaseEnde(u,warSturz){
    if(u.vizPhase==null||u.vizPhase==="gleiten"||u.vizPhase==="schlusspose")return;
    if(u.vizPhase==="einlauf")sfx("eiskunstlauf","kufe");
    else if(!warSturz)sfx("eiskunstlauf","landung");
    u.vizPhase="gleiten";
  }
  function stepKuer(dt,art){
    const B=kuerBahn();
    const gruppen=kuerStartliste();
    const aktiv=kuerAktiveGruppe(gruppen);
    // E-F1 (Paket 1, 30.09.): `besuche`/`aktivBesuch` treiben ab hier Rolle und Position
    // (Durchgang 1/3) -- `gruppen`/`aktiv` bleiben daneben bestehen und werden weiter von
    // Durchgang 2s Bahnuhr-Schleife sowie von der Tafel/dem Replay/der L-C-Zeile gelesen (s.
    // Kommentar bei kuerBesuchsliste()).
    const besuche=kuerBesuchsliste();
    const aktivBesuch=kuerAktiverBesuch(besuche);

    // ---- DURCHGANG 1: Rolle, Elementphase, Haltezustand -----------------------------
    // Bewusst ein eigener Durchgang VOR der Bewegung: die Bahnuhr eines Paares (Schritt 2)
    // muss wissen, ob IRGENDEIN Partner haelt, und das steht erst fest, wenn die
    // Elementphase beider Partner in diesem Bild aktualisiert ist.
    for(const u of TEILNEHMER){
      if(u.vizSpur==null){
        // Erstinitialisierung. zeichneDuett() faellt bis hierhin auf seinen eigenen
        // Rueckfallplatz zurueck (5.3-Vertrag: "solange vizX==null") — ab dem ersten
        // stepKuer()-Aufruf gibt es eine echte Position.
        u.vizSpur=[]; u.vizPhase="einlauf"; u.vizPhaseT=1.0; u.vizSturz=false; u.vizWackler=false; u.vizAktuell=-1;
        u.vizX=B.cx; u.vizY=B.cy; u.vizRi=0; u.vizNeu=true; u.vizAus=1; u.vizBahnT=0;
      }
      // ROLLE IN DER ROTATION. `vizGrp`/`vizRolle` sind beides neue viz*-Felder; zeichneDuett()
      // liest nur sie und muss die Startliste nicht ein zweites Mal auswerten.
      //
      // E-F1 (Paket 1, 30.09.): GENERALISIERT AUF "BESUCHE" STATT AUF DIE FESTE PAAR-
      // IDENTITAET (s. Kommentar bei kuerBesuchsliste()). Ohne E-F1 betritt ein Paar das Eis
      // GENAU EINMAL, und seine feste Identitaet IST zugleich seine Position in einer streng
      // monoton durchlaufenen Reihenfolge -- ein Indexvergleich reichte. Mit E-F1 kann ein
      // Paar zwei BESUCHE haben (Kurzprogramm, dann an neuer Stelle die Kuer), also wird hier
      // der fuer DIESEN Moment relevante Besuch gesucht: der gerade aktive, sonst der zuletzt
      // abgeschlossene (fuer "kiss"), sonst der naechste noch bevorstehende (fuer "warte"),
      // sonst (alle Besuche laenger vorbei) der letzte vergangene (fuer "weg").
      let meineBesuche=[];
      for(let i=0;i<besuche.length;i++)if(besuche[i].indexOf(u)>=0)meineBesuche.push(i);
      let vi=meineBesuche.length?meineBesuche[meineBesuche.length-1]:0;
      if(meineBesuche.indexOf(aktivBesuch)>=0)vi=aktivBesuch;
      else if(meineBesuche.indexOf(aktivBesuch-1)>=0)vi=aktivBesuch-1;
      else { const kuenftig=meineBesuche.find(v=>v>aktivBesuch); if(kuenftig!=null)vi=kuenftig; }
      u.vizGrp=vi; u.vizGrpN=besuche.length;
      //   "kuer"  — laeuft gerade das Programm
      //   "warte" — steht am Startbereich an der Bande, noch nicht dran
      //   "kiss"  — eben fertig, wartet im Kiss-and-Cry auf die Wertung
      //   "weg"   — schon laenger fertig, verlaesst das Bild (die Zahlen bleiben im
      //             Zwischenstand stehen, s. zeichneEisStand)
      u.vizRolle=vi>aktivBesuch?"warte":(vi===aktivBesuch?"kuer":(vi===aktivBesuch-1?"kiss":"weg"));
      // AUSBLENDEN statt Verschwinden: eine Figur, die von einem Bild aufs naechste weg
      // ist, liest sich als Fehler. 0,8 s Ueberblendung, rein zeichnerisch.
      u.vizAus=u.vizRolle==="weg"?Math.max(0,(u.vizAus??1)-dt/0.8):1;
      // KISS-&-CRY-UHR (E-B3, Broadcast-Optik Buehne-Auftritt 27.09.): wie lange sitzt
      // dieses Paar schon im Kiss & Cry -- steuert die drei Enthuellungsstufen ("WERTUNG
      // FOLGT" -> Gesamt/Stuerze -> PLATZ-Plakette) in zeichneDuett(). Reiner neuer viz*-
      // Wert aus einem Rollenwechsel-Kantentreffer, kein rr(), keine Wirkung auf u.summe.
      // `vizKissBesuch` (E-F1) zaehlt mit, WIE OFT dieses Paar schon frisch in "kiss"
      // eingetreten ist -- ohne E-F1 immer hoechstens einmal (unveraendertes Verhalten),
      // mit E-F1 zweimal (Kurzprogramm-Zwischenstand, dann Kuer-Endstand). Durchgang 2
      // braucht das, um die Zeitlupen-Wiederholung beim ZWEITEN Mal neu zu berechnen statt
      // den Stand des ersten Mals stehenzulassen.
      if(u.vizRolle==="kiss"){
        u.vizKissT=u.vizRolleVorher==="kiss"?(u.vizKissT||0)+dt:0;
        if(u.vizRolleVorher!=="kiss")u.vizKissBesuch=(u.vizKissBesuch||0)+1;
      }
      // E-F4 (Paket 3, 01.10., Klasse A): seit wann steht dieses Paar/dieser Solo-Lauf in
      // diesem "kuer"-Besuch -- treibt ausschliesslich den Programmtitel-Einblender in
      // zeichneDuett() (GRUPPEN-ETIKETTEN, s. dort). Derselbe Rollenwechsel-Kantentreffer
      // wie vizKissT/vizKissBesuch oben. Kein rr(), keine Wirkung auf u.summe.
      if(u.vizRolle==="kuer"&&u.vizRolleVorher!=="kuer")u.vizKuerSeit=buehneT;
      u.vizRolleVorher=u.vizRolle;

      // TON (A4 0->20, Welle 1, Opus-Plan 09-10 Abschnitt 4.4, uebernommen aus PR #903):
      // TON_KATALOG.eiskunstlauf steht seit PR 0.1 vollstaendig (kufe/sprung/landung/sturz/
      // publikum). Alle vier Rufe unten schreiben NICHTS auf `u`, sie lesen nur bereits
      // gesetzte viz*-Felder und rufen sfx() auf — reine Praesentation, kein rr()-Aufruf,
      // deshalb rangtreue-neutral.
      //
      // KORREKTUR 14.09. (Review zu dieser PR): die erste Fassung dieses Kommentars behauptete,
      // die Spotlight-Rotation aendere an Zahl und Reihenfolge der Klaenge nichts. Fuer
      // sprung/sturz stimmt das — die haengen am Enthuellungsrand. Fuer landung/kufe stimmte
      // es NICHT: die haengen an der ablaufenden Phasenuhr, und die Enthuellungen kommen jetzt
      // dichter als die Elementdauer. Der Landungsklang fiel dadurch komplett aus (Sonde: 66
      // auf main, 0 hier). Behoben ueber kuerPhaseEnde() oben, das die Phase auch dann
      // abschliesst, wenn die naechste Enthuellung der Uhr zuvorkommt.

      // NEUEN DURCHGANG ERKENNEN — reiner Lesevergleich auf u.aktuell, kein Schreiben
      // darauf. vizAktuell ist selbst ein neues viz*-Feld.
      if(u.aktuell>=0 && u.aktuell!==u.vizAktuell){
        u.vizAktuell=u.aktuell;
        // ZUERST DIE VORIGE PHASE ABSCHLIESSEN, DANN DIE NEUE SETZEN. Die Enthuellung ist
        // der Moment, in dem der Ausgang des VORIGEN Elements feststeht — wer sein Element
        // sauber gestanden hat, landet jetzt. Ohne diese Zeile verschluckt die Zuweisung
        // darunter (vizPhase/vizPhaseT/vizSturz) den Uebergang ersatzlos, weil die Uhr des
        // vorigen Elements bei der Enthuellungsdichte der Startreihenfolge gar nicht mehr
        // ablaeuft — die ganze Begruendung steht bei kuerPhaseEnde() oben. u.vizSturz traegt
        // hier noch den Stand des VORIGEN Elements (ueberschrieben wird es erst unten), ist
        // also genau das, was warSturzVorAblauf auf dem Uhrenweg leistet.
        kuerPhaseEnde(u,u.vizSturz);
        if(u.aktuell+1>=art.rundenN){
          u.vizPhase="schlusspose"; u.vizPhaseT=0; u.vizSturz=false; u.vizWackler=false;
        } else {
          const zug=u.runden[u.aktuell];
          const fehl=!!(zug&&zug.ereignis===art.failWort);
          // KUER-BAUPLAN (E0, s. KUER_ELEMENTE oben) STATT MODULO: dieselbe Idee wie vorher
          // (drei Zeichen-Posen fuer alle zwoelf Elemente), nur jetzt aus einem festen Plan
          // gelesen statt aus `u.aktuell%3` -- rein praesentational, kein rr()-Aufruf, keine
          // Wirkung auf zug/ereignis/punkte.
          const element=KUER_ELEMENTE[u.aktuell]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
          u.vizPhase=element.pose;
          u.vizPhaseT=fehl?KUER_STURZ_DAUER:KUER_ELEMENT_DAUER;
          u.vizSturz=fehl;
          // STURZ VS. WACKLER, NUR OPTISCH/AKUSTISCH (E0, zweiter Teil): `zug.knapp` kommt
          // unveraendert aus bauBuehne() (derselbe rr()-Wurf, s. dort) -- u.vizWackler ist ein
          // rein neues viz*-Feld (Vertrag oben: stepKuer() darf sowas schreiben), u.vizSturz
          // bleibt bei JEDEM Fehlschlag true, weil die Halte-/Aufsteh-Choreo (unten, Sturz-
          // Teleport-Fix) fuer beide Faelle dieselbe bleiben soll -- nur der Klang und die
          // Kippung in zeichneDuett() unterscheiden sich (s. dort).
          u.vizWackler=fehl&&!!zug.knapp;
          // E-B5 (Sturzmarke, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse A): an
          // der Stelle eines ECHTEN Sturzes (nicht Wackler, nur Sprungelemente -- dieselbe
          // Bedingung wie die rote statt bernsteinfarbene Elementkasten-Farbe in
          // zeichneEisStand(), s. dort) bleibt eine kleine Kratzmarke auf dem Eis liegen, bis
          // das Programm dieses Paares vorbei ist (gezeichnet nur, solange u.vizRolle==="kuer"
          // gilt, s. zeichneDuett()) -- "man sieht auf einen Blick, wie viele Stuerze dieses
          // Paar hatte". u.vizX/u.vizY tragen hier noch die Position VOR diesem Element (die
          // Bewegung fuer dieses Bild laeuft erst in Durchgang 3 unten) -- fuer eine rein
          // dekorative Markierung reicht diese eine Frame Naeherung. Reines neues viz*-Feld
          // (Vertrag: stepKuer() darf das), KEIN rr(), KEINE Wirkung auf u.summe/Wertung.
          if(fehl&&!zug.knapp&&element.typ==="sprung"){
            (u.vizEisMarken=u.vizEisMarken||[]).push({x:u.vizX,y:(u.vizY||0)+16});
          }
          // Sprungansatz bei JEDEM neuen Element (Pirouette/Hebung/Wurf — das Motorbild
          // kennt keine feinere Unterscheidung, alle drei zaehlen hier als "Sprung"-Ansatz),
          // unabhaengig vom spaeteren Ausgang. Misslingt der Versuch, zusaetzlich sofort der
          // Sturz- bzw. Wackler-Klang — vizSturz/vizWackler sind in den Zeilen darueber schon
          // gesetzt.
          sfx("eiskunstlauf","sprung");
          if(fehl)sfx("eiskunstlauf",u.vizWackler?"wackler":"sturz");
        }
      }
      // warSturzVorAblauf: reiner Lesevergleich VOR dem Ablauf-Reset unten, damit "Landung"
      // (Klang) nur bei einem sauber abgeschlossenen Element feuert, nicht auch beim
      // Wiederaufstehen nach einem Sturz (dafuer steht der Sturz-Klang oben schon).
      const warSturzVorAblauf=u.vizSturz;
      if(u.vizPhaseT>0)u.vizPhaseT=Math.max(0,u.vizPhaseT-dt);
      if(u.vizSturz && u.vizPhaseT<=0)u.vizSturz=false;
      if(u.vizPhase!=="schlusspose" && u.vizPhaseT<=0 && !u.vizSturz){
        // WEG 1 (Uhr abgelaufen) — Klangregeln und Wachen stehen geschlossen in
        // kuerPhaseEnde() oben, damit beide Wege nicht auseinanderlaufen koennen. Die
        // `!=="gleiten"`-Wache steckt dort mit drin: ohne sie liefe dieser Zweig JEDEN Frame
        // erneut, solange u.aktuell nicht weiterzaehlt (vizPhaseT bleibt bei 0), und
        // "landung" feuerte nach dem ersten Uebergang bei jedem Frame neu.
        kuerPhaseEnde(u,warSturzVorAblauf);
        u.vizPhase="gleiten";
      }

      // HAELT DIE STELLE: waehrend Pirouette (Drehung auf der Stelle), Sturz (liegt) oder
      // Schlusspose (gehaltene Endpose — im echten Kuerlauf endet jedes Programm so, nicht
      // mit Weiterfahren). Die frueher an dieser Stelle stehende Schlusspose-ZIELPOSITION
      // (N2, PR #874: alle Paare verteilten sich am Ende ueber die Flaechenbreite) ist mit
      // dem Spotlight gegenstandslos — es steht ohnehin nur noch ein Paar auf dem Eis, und
      // die Pose wird dort gehalten, wo das letzte Element geendet hat. Danach uebernimmt
      // die Rolle "kiss" und faehrt das Paar an die Bank.
      //
      // DIE HALTEFENSTER SIND KUERZER ALS DIE ELEMENTE (13.09., nachgemessen). Ein
      // Durchgang wird alle 2*rundenDauer = 0,85 s je Partner enthuellt, die Elementdauern
      // sind aber 1,4 s (Element) bzw. 1,0 s (Sturz). Haelt die Figur die volle Elementdauer,
      // ueberlappen sich die Haltefenster beider Partner LUECKENLOS — im Playwright-Abzug
      // stand die Bahnuhr eines Paares nach zwoelf Sekunden immer noch bei bt=0,02 und ein
      // Partner war nie von seinem Startplatz an der Bande losgefahren. Gehalten wird
      // deshalb nur der ANFANG des Elements (0,5 s), gezeichnet wird weiter ueber die volle
      // Dauer (Drehung/Sturzpose in zeichneDuett()) — Halt und Optik sind zwei Dinge.
      u.vizHalt=u.vizRolle==="kuer"&&(
        (u.vizPhase==="schlusspose")
        ||(u.vizSturz&&u.vizPhaseT>KUER_STURZ_DAUER-KUER_HALT)
        ||(!u.vizSturz&&u.vizPhase==="pirouette"&&u.vizPhaseT>KUER_ELEMENT_DAUER-KUER_HALT));
    }

    // ---- DURCHGANG 2: die Bahnuhr JE PAAR -------------------------------------------
    // Der Kern der Teleport-Behebung, s. Kommentar bei KUER_TEMPO oben: die Uhr, aus
    // der die Lissajous-Grundfahrt entsteht, ist NICHT mehr die globale `buehneT`, sondern
    // eine eigene je Paar — und die steht still, solange einer der beiden Partner haelt.
    // Beide Partner tragen denselben Wert (einmal gerechnet, zweimal geschrieben), damit
    // ihre Kurven nicht auseinanderlaufen koennen. Sie laeuft nur, waehrend das Paar
    // tatsaechlich auf dem Eis ist — so beginnt jedes Programm am selben Kurvenanfang.
    for(const grp of gruppen){
      if(!grp.length)continue;
      // ALLE, NICHT EINER (13.09., nachgemessen): steht die Uhr schon, sobald EIN Partner
      // haelt, dann steht sie bei der gemessenen Sturzhaeufigkeit praktisch immer (s. den
      // Befund beim Haltefenster oben) und das Paar bewegt sich gar nicht mehr. Sie steht
      // deshalb nur bei einem GEMEINSAMEN Halt — beide gestuerzt, beide in der Pirouette,
      // beide in der Schlusspose. Haelt nur einer, bleibt er stehen und faehrt danach mit
      // dem gedeckelten Schritt wieder auf: der Rueckstand ist dabei durch
      // Haltefenster x Bahntempo begrenzt (0,5 s x ≤78 px/s ≈ 39 px) und binnen ~0,2 s
      // aufgeholt — eine weiche Korrektur, kein Sprung.
      const laeuft=grp[0].vizRolle==="kuer" && !grp.every(x=>x.vizHalt);
      const neu=(grp[0].vizBahnT||0)+(laeuft?dt:0);
      for(const x of grp)x.vizBahnT=neu;
      // E-B3: PLAKETTEN-KLANG AN DER 3s-KANTE, EINMAL JE PAAR (nicht je Partner -- beide
      // teilen dieselbe vizKissT-Uhr, s. oben). Eigener Katalogeintrag "plakette" (s.
      // TON_KATALOG.eiskunstlauf) -- "publikum" ist dort ein Loop-Eintrag und wuerde ueber
      // sfx() stumm bleiben (sfx() lehnt eintrag.loop ausdruecklich ab).
      if(grp[0].vizRolle==="kiss"){
        const t=grp[0].vizKissT||0;
        if(t>=3 && t-dt<3) sfx("eiskunstlauf","plakette");
        // E-B4 (Broadcast-Optik Buehne-Auftritt 27.09.): EINMAL BERECHNET JE KISS-BESUCH
        // (`vizReplayClipBesuch` haelt fest, fuer welchen `vizKissBesuch`-Stand der Clip
        // zuletzt berechnet wurde -- ohne E-F1 gibt es nur einen Besuch, unveraendertes
        // Verhalten). Mit E-F1 (Paket 1, 30.09.) sitzt dasselbe Paar zweimal im Kiss & Cry
        // (Kurzprogramm-Zwischenstand, dann Kuer-Endstand); ohne diese Unterscheidung bliebe
        // nach dem ersten Mal fuer immer derselbe Clip stehen. `grenze` begrenzt
        // kuerBerechneReplay() zusaetzlich auf die bislang tatsaechlich enthuellten Elemente
        // dieses Paares (beide Partner enthuellen im Gleichschritt, s. Durchgang 1/3, `u.
        // aktuell` ist deshalb bei Eintritt in "kiss" fuer beide bereits gleich) -- sonst
        // koennte die Zeitlupe nach dem Kurzprogramm ein Element aus der erst spaeter
        // laufenden Kuer zeigen, ein echter Spoiler (s. Kommentar bei kuerBerechneReplay()).
        if(grp[0].vizReplayClipBesuch!==grp[0].vizKissBesuch){
          grp[0].vizReplayClipBesuch=grp[0].vizKissBesuch;
          const grenze=Math.max(0,...grp.map(x=>(x.aktuell??-1)+1));
          grp[0].vizReplayClip=kuerBerechneReplay(grp,grenze)||null;
        }
      }
    }

    // ---- DURCHGANG 3: Zielpunkt und Bewegung ----------------------------------------
    for(const u of TEILNEHMER){
      // `gi`/`aktivBesuch` statt `aktiv` (E-F1, Paket 1, 30.09.): `vizGrp` traegt seit
      // Durchgang 1 den BESUCHS-Index, nicht mehr die feste Paar-Identitaet -- der
      // Warteplatz-Offset unten muss deshalb gegen `aktivBesuch` rechnen, sonst stuende ein
      // Paar, dessen Kuer-Besuch weit hinten in der neuen Reihenfolge liegt, am falschen
      // Warteplatz (oder ploetzlich wieder "vorn", wenn die alte Paar-Identitaet zufaellig
      // kleiner als die Besuchsposition waere).
      const gi=u.vizGrp||0, rolle=u.vizRolle;
      const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
      const paarId=partner?Math.min(u.id,partner.id):u.id;
      const phi=kuerHash(paarId,1)*6.2832, w1=0.15+kuerHash(paarId,2)*0.09, w2=0.11+kuerHash(paarId,3)*0.08;
      // PARTNERVERSATZ: FESTE SEITE STATT DIAMETRALER PHASE (13.09.).
      //
      // N1 (Opus-Overseer-Review PR #874, Abschnitt 6) hatte den Versatz ueber zwei um
      // Math.PI verschobene Phasen gebaut, weil unabhaengig gehashte Phasen den Abstand auf
      // 1,6 px zusammenfallen lassen konnten (5 von 30 Paarungen praktisch deckungsgleich).
      // Das Ziel dieser Haertung — nie deckungsgleich — bleibt und wird hier sogar
      // verschaerft; nur der Weg aendert sich: bei einer diametralen Phase steht das Paar
      // mal nebeneinander und mal UEBEREINANDER (cos nahe null), und im Spotlight, wo die
      // beiden allein auf dem Eis sind, schoben sich dann ihre Namens-/Punkte-Etiketten
      // ineinander (im Nachher-Beleg "Lava 217 Pkt" auf "Gram ... Pkt" gestapelt).
      //
      // Jetzt hat jeder Partner eine FESTE Seite (`vizVersatz`, -1 links / +1 rechts, aus
      // u.id===paarId; ein Solo-Rest hat 0) und der gemeinsame Rotationsanteil moduliert nur
      // noch den ABSTAND, nicht mehr die Seite. Der waagerechte Abstand ist damit
      // 2*eigenR*(0.75+0.25*cos) und liegt geometrisch garantiert zwischen 34 und 68 px —
      // nie null, nie uebereinander. Dieselbe -1/+1 verschiebt in zeichneDuett() auch
      // Etiketten und Schwebetexte auf die jeweils eigene Seite, sodass Figur und
      // Beschriftung zusammenbleiben. eigenR 19 -> 34, weil das Paar jetzt allein und
      // gross im Bild steht statt zu sechst.
      const rotPh=kuerHash(paarId,9)*6.2832, eigenR=partner?34:0;
      u.vizVersatz=partner?(u.id===paarId?-1:1):0;
      const bt=u.vizBahnT||0;
      const rot=bt*0.5+rotPh;
      const grundX=B.cx+B.ax*Math.sin(w1*bt+phi);
      const grundY=B.cy+B.ay*Math.sin(w2*bt+phi*1.6+kuerHash(paarId,4)*6.2832);
      // ZIELPUNKT JE ROLLE. Nur die Kuer faehrt die Lissajous-Grundfahrt; Warteplatz und
      // Kiss-and-Cry sind feste Punkte an der Bande. Der gedeckelte Schritt weiter unten
      // ist fuer alle drei derselbe — deshalb gibt es fuers Ein- und Auslaufen keinen
      // eigenen Codepfad und keinen zweiten Sprung.
      let zielX, zielY;
      if(rolle==="kuer"){
        zielX=grundX+u.vizVersatz*eigenR*(0.75+0.25*Math.cos(rot));
        zielY=grundY+u.vizVersatz*eigenR*0.3*Math.sin(rot);
      } else {
        const p=rolle==="warte"?kuerWarte(gi-aktivBesuch-1):kuerKiss();
        zielX=p.x+u.vizVersatz*14; zielY=p.y;
      }
      // Allererstes Bild: direkt auf den eigenen Platz setzen, statt ihn von der
      // Bahnmitte aus anzufahren — sonst zoege das ganze Feld im ersten Moment sichtbar
      // aus der Mitte an die Bande.
      if(u.vizNeu){ u.vizX=zielX; u.vizY=zielY; u.vizNeu=false; }

      let nx=u.vizX, ny=u.vizY;
      if(!u.vizHalt){
        // GEDECKELTER SCHRITT STATT SPRUNG — s. Kommentar bei KUER_TEMPO oben.
        // Dieselbe Rechnung wie die frueher hier stehende Schlusspose-Annaeherung, jetzt
        // fuer jeden Zielpunkt: Grundfahrt, Warteplatz, Kiss-and-Cry und der Weg zurueck
        // in die Bahn laufen alle durch diese eine Zeile.
        const dxs=zielX-u.vizX, dys=zielY-u.vizY, dist=Math.hypot(dxs,dys);
        if(dist>0.5){ const schritt=Math.min(dist,KUER_TEMPO*dt); nx=u.vizX+dxs/dist*schritt; ny=u.vizY+dys/dist*schritt; }
        else { nx=zielX; ny=zielY; }
      }
      if(Math.abs(nx-u.vizX)+Math.abs(ny-u.vizY)>0.05)u.vizRi=Math.atan2(ny-u.vizY,nx-u.vizX);
      u.vizX=nx; u.vizY=ny;

      // KUFENSPUR: Ringpuffer der letzten ~60 Positionen. N-Fix (PR 0.4 #2): waehrend
      // eines Halts (Pirouette/Sturz) bleibt die Position stehen -- ohne diese Bedingung
      // wuerde der Puffer sich mit ~60 identischen Punkten fuellen und die Spur faellt auf
      // einen Punkt zusammen, statt (unveraendert) zu ueberleben.
      //
      // NUR IN DER KUER (13.09.): wer am Startbereich steht oder im Kiss-and-Cry sitzt,
      // zieht keine Spur. Beim Rollenwechsel wird der Puffer geleert, damit kein alter
      // Streckenzug quer ueber das Eis stehen bleibt, waehrend die Figur schon an der
      // Bande sitzt.
      if(rolle==="kuer"){
        if(!u.vizHalt){
          u.vizSpur.push({x:u.vizX,y:u.vizY});
          if(u.vizSpur.length>60)u.vizSpur.shift();
        }
      } else if(u.vizSpur.length){
        u.vizSpur.length=0;
      }

      // E-B4 (Zeitlupen-Wiederholung, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2,
      // Klasse A): Ringpuffer JE PARTNER der zuletzt gelaufenen KUER-Frames -- Position,
      // Elementindex und alles, was zeichneKuerReplay() unten braucht, um denselben
      // Zeichenpfad (Sturz-/Pirouetten-Rotation, Wurfbogen) wie hier eben nachzustellen.
      // NUR waehrend rolle==="kuer" aufgezeichnet (wie u.vizSpur direkt darueber), gedeckelt
      // auf 800 Eintraege (~13s bei 60 fps -- die ganze Kuer eines Paares dauert rund 10,2s,
      // s. kuerZwischenstandZeilen()-Kommentar "12x2x0,425s"). Reine Aufzeichnung wie
      // u.vizSpur: KEIN rr(), KEINE Wirkung auf u.summe/Wertung. `buehneT` steht hier fuer
      // die Auswahl des Zeitfensters (kuerBerechneReplay() unten filtert danach) -- NICHT
      // die globale Sprite-Animationsuhr `t` (die bleibt auf der ganzen Buehne bei 0
      // eingefroren, nachgeprueft: stepSim() springt fuer jede Buehnen-Disziplin VOR
      // `t+=dt` aus der Funktion, s. Kommentar dort und bei feed()s `anzeigeT` --
      // zeichneKuerReplay() muss `t` deshalb NICHT verstellen, um die Gliedmassenanimation
      // "langsamer" zu machen, sie ist bei jeder Kuer ohnehin ein Standbild je Figur).
      if(rolle==="kuer"){
        const buf=(u.vizReplayBuf=u.vizReplayBuf||[]);
        buf.push({bt:buehneT, idx:u.aktuell, x:u.vizX, y:u.vizY,
          phase:u.vizPhase, phaseT:u.vizPhaseT, sturz:u.vizSturz, wackler:u.vizWackler, ri:u.vizRi});
        if(buf.length>800)buf.shift();
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Eiskunstlauf-Zweig der Enthuellung aus stepBuehne() (Elementname, Ticker-Zeile).
  // Aufruf dort an derselben Stelle, Verhalten unveraendert (kein rr(); `vorherSumme` = u.summe vor diesem Durchgang).
  function kuerEnthuellungMelden(u,r,vorherSumme){
    // EISKUNSTLAUF-ELEMENTNAME STATT "Durchgang X/Y" (E0, Buehne-Auftritt-Konzeptreview
    // 26.09., Abschnitt 2.4): reiner Textersatz -- `r.ereignis`/`r.punkte`/
    // `buehneAuftrittBig()` bleiben exakt dieselben Werte wie im generischen else-Zweig
    // unten (Wettessen), nur die BESCHRIFTUNG des Elements und eines Fehlschlags aendert
    // sich. `r.knapp` kommt unveraendert aus demselben rr()-Wurf wie `r.ereignis`
    // (bauBuehne(), s. dortiger Kommentar) -- kein zweiter Zufallszug, keine neue
    // Erfolgschance. Sprungelemente unterscheiden Sturz (deutlich) von "unterdreht/Hand
    // am Eis" (knapp); Pirouette/Schritte/Choreo heissen im Fehlschlag NIE "stürzt" (Review
    // 2.3: ein Fehlschlag bei einer Pirouette ist kein Sturz).
    const bb=BB(), element=KUER_ELEMENTE[u.aktuell]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
    if(typeof eisDsEnthuellt==="function")eisDsEnthuellt();   // Stoeren/Retten dieses Elements (46-19)
    let ereignisText=r.ereignis;
    if(r.ereignis===bb.failWort){
      ereignisText=element.typ==="sprung"
        ?(r.knapp?"unterdreht, Hand am Eis":bb.failWort)
        :(element.typ==="pirouette"?"verliert die Zentrierung":"stolpert");
    }
    const duettBig=buehneAuftrittBig(u,r,vorherSumme);
    // E-B4, AUSWAHL SCHRITT 1 (Broadcast-Optik Buehne-Auftritt 27.09.): "das Element, an
    // dem buehneAuftrittBig() fuer dieses Paar gefeuert hat" -- woertlich derselbe Wert,
    // der auch die Ticker-Zeile hier als big markiert, nur zusaetzlich auf dem Partner
    // gemerkt (kuerBerechneReplay() unten liest es beim Rollenwechsel in "kiss"). Feuert
    // die Regel mehrfach fuer dasselbe Paar, gewinnt das LETZTE Element -- deterministisch,
    // kein rr().
    if(duettBig)u.vizBigIdx=u.aktuell;
    // TICKER-STUFE (Punkt 8, s. feed()): ein sauber gestandenes Element ist Routine (gut
    // 60 % aller Eiskunstlauf-Zeilen) und steht nur im Protokoll; Fehler/Stuerze bleiben
    // im Ticker, big-Elemente sowieso.
    const zeile=[u.side,u.n+" — "+element.name+" — "+ereignisText
      +" ("+r.punkte+" Punkte, Element "+(u.aktuell+1)+"/"+bb.rundenN+").",
      !!duettBig,undefined,
      // STURZ statt PATZER (C3): nur ein deutlich verpatzter SPRUNG ist ein Sturz --
      // dieselbe Unterscheidung wie `ereignisText` oben ("unterdreht" ist keiner).
      duettBig==="patzer"&&element.typ==="sprung"&&!r.knapp?"sturz":duettBig,
      undefined,undefined,
      r.ereignis===bb.erfolgWort?"routine":undefined];
    // Neue Eishalle: die Zeile eines Sprungs erst bei der Landung (eisMelden, 46-14), sonst sofort wie bisher.
    if(typeof eisMelden==="function")eisMelden(u,zeile); else feed(...zeile);
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepBuehne() gezogen (Punkte-Schweber mit Element-Kuerzel), Aufruf dort an derselben Stelle.
  function kuerEnthuellungSchwebe(u,r,versuchBig){
    // E-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): das Kuerzel des GERADE ENTHUELLTEN
    // Elements steht klein vor dem Punkte-Schweber ("3Lz +71"/"3Lz< +40"), <=unterdreht,
    // F=echter Sturz -- nur fuer Sprungelemente unterschieden (Pirouette/Schritte/Choreo
    // heissen im Fehlschlag nie "stuerzt", s. Feed-Zweig unten). Reiner Textzusatz auf
    // demselben Schweber, kein neuer rr()-Zug, keine neue Anzeige.
    const elS=KUER_ELEMENTE[u.aktuell]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
    const symS=(r.ereignis===BB().failWort&&elS.typ==="sprung")?(r.knapp?"<":"F"):"";
    schwebe({x:0,y:0,txt:elS.kuerzel+symS+" +"+r.punkte,life:1,crit:versuchBig,_teilnehmer:u.id});
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Duett-Block aus bauBuehne() (Fusion auf Rundenebene, Startreihenfolge).
  // Aufruf dort als `if(art.duett){ kuerBuehneBauen(art); return; }` an derselben Stelle; die beiden `return`
  // hier beenden wie vorher den Bau (bauBuehne() kehrt nach dem Aufruf sofort zurueck). Kein rr().
  function kuerBuehneBauen(art){
    // DUETT (Eiskunstlauf, #856/#857) — FUSION AUF RUNDENEBENE, NICHT AUF SUMME. Die
    // urspruengliche Recherche wollte auf `summe` fusionieren; die Opus-Synthese (Abschnitt
    // 3.4) hat das korrigiert: `summe` existiert an dieser Stelle noch gar nicht (bleibt 0
    // bis stepBuehne() sie Enthuellung fuer Enthuellung aufbaut, `u.summe+=r.punkte`) — eine
    // Fusion dort haette den Live-Punktestand waehrend des Auftritts unfusioniert gelassen
    // und am Ende springen lassen, UND die Wertungstabelle (WERTUNG_AUFTRITT: "Pkt" aus
    // summe, aber "Ø"/"Best"/"Letzt" aus runden[]) inkonsistent gemacht (Oe x Durchgaenge
    // != Pkt, "Best" groesser als jeder Einzelbeitrag). Hier, VOR der Warteschlange, sind
    // beide Partner-`runden[]` schon vollstaendig berechnet — genau der Punkt, an dem sich
    // `punkte` je Durchgangsindex paarweise ueberschreiben laesst, bevor irgendetwas live
    // nachgezogen wird. Weil die Fusion LINEAR ist (0,8a+0,2b + 0,8b+0,2a = a+b), bleibt die
    // Teamsumme exakt erhalten — Score-Anzeige (":11612-11613") und `maxSumme`-Normierung
    // sehen keinen Unterschied, und das Endergebnis ist zahlengleich zum in der Recherche auf
    // Summenebene gemessenen Prototyp (rho/Spiel 0,903, n=24), bis auf Rundung je Durchgang.
    //
    // JE SEITE GETRENNT, NICHT GLOBAL (Opus-Synthese Abschnitt 3.2): `mine` faellt auf
    // `ersatz` zurueck, `gegner` auf `OPP` — die Seiten koennen unterschiedliche Laenge und
    // damit unterschiedliche Paritaet haben (Heim 5, Gast 6 ist moeglich). Derselbe
    // Unterzahl-Fix-Praezedenzfall wie die Duell-Variante direkt oben — deshalb zweimal,
    // einmal je Seite, nie ueber eine gemeinsame Zahl.
    //
    // PAARUNG NACH EIGNUNG, NICHT NACH AUFSTELLUNGS-REIHENFOLGE: `ersatz` kommt zwar schon
    // absteigend nach `p.d[buehneDisc]` sortiert aus dieser Funktion, `gesetzt` (Abschnitt 3
    // der Recherche) aber nicht garantiert — hier wird deshalb ausdruecklich nach dem echten
    // `eig` der TEILNEHMER sortiert (derselbe Wert, den auch die Rangtreue-Sonde misst),
    // unabhaengig vom Aufstellungsweg.
    //
    // FRAGE A (offene Chris-Entscheidung, Opus-Synthese Abschnitt 5, "mach weiter" statt
    // Antwort): was passiert bei ungerader Feldgroesse? In 2 von 5 Saisons ist Eiskunstlauf
    // ungerade (buildSeasonPlayerCountByDiscipline zieht {2,3,4,5,6} gleichverteilt) — kein
    // Randfall, ein zweiter Hauptpfad. Entscheidung: der uebrige Laeufer bleibt unveraendert
    // solo (kein Trio, keine neue Mechanik) — die einfachste, am wenigsten ueberraschende
    // Loesung, deckungsgleich mit jeder anderen Ungerade-Rest-Regel dieses Projekts.
    //
    // E-F2 (Fable-Ideen Buehne-Auftritt 30.09. Abschnitt "E-F2", Chris' Sammel-Antwort "ja
    // ueberall D, bau weiter"): verfeinert nur WER solo bleibt, nicht OB. Bis hierhin paarte
    // `fusioniereSeite` von oben (Rang 1+2, 3+4, …), wodurch der uebrige Rest am Ende der
    // absteigend sortierten Liste immer der SCHWAECHSTE Laeufer war — kein bewusster Teil der
    // Entscheidung oben, nur ein Nebeneffekt der Sortierrichtung. Ab jetzt wird von UNTEN
    // gepaart, so dass der STAERKSTE (`g[0]`, der Star) solo laeuft: ehrlicher zur Sportart
    // (Einzel/Paare sind getrennte Wettbewerbe, ein Team schickt seinen Besten solo) und die
    // 80/20-Fusion glaettet ohnehin Ausreisser, was dem Star am wenigsten nuetzt. Nur die
    // PaarungsRICHTUNG aendert sich; bei gerader Feldgroesse (`rest===0`) entstehen exakt
    // dieselben Paare wie zuvor (bit-identisch), weil es dort keinen Rest gibt.
    //
    // FRAGE B (dieselbe Quelle): greift Duett auch bei Feldgroesse 2 (die ganze Seite ist
    // ein einziges Paar)? Entscheidung: ja — konsistent mit "gerade Zahl -> automatisch
    // Duett", eine Ausnahme nur fuer die kleinste gerade Zahl waere eine unbegruendete
    // Inkonsistenz. Beides braucht hier keinen Sonderfall: die Schleife unten paart einfach
    // je zwei benachbarte Eintraege und laesst einen etwaigen letzten Rest unangetastet.
    const fusioniereSeite=(seite)=>{
      const g=TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>y.eig-x.eig);
      // E-F2: Rest-Index `rest` statt festem Start bei 0 -- bei ungerader Feldgroesse
      // (rest===1) bleibt `g[0]`, der Staerkste, unberuehrt und damit solo; die Paarung
      // beginnt erst ab Index 1 (g[1]+g[2], g[3]+g[4], …). Bei gerader Feldgroesse
      // (rest===0) unveraendert ab Index 0, bit-identisch zum alten Verhalten.
      const rest=g.length%2;
      for(let i=rest;i+1<g.length;i+=2){
        const a=g[i], b=g[i+1];
        a.duettN=b.n; b.duettN=a.n;
        for(let r=0;r<art.rundenN;r++){
          const ra=a.runden[r], rb=b.runden[r];
          if(!ra||!rb)continue;
          const pa=ra.punkte, pb=rb.punkte;
          ra.punkte=Math.round(0.8*pa+0.2*pb);
          rb.punkte=Math.round(0.8*pb+0.2*pa);
        }
      }
    };
    fusioniereSeite(0); fusioniereSeite(1);
    // STARTREIHENFOLGE STATT RUNDEN-SETZLISTE (13.09., Chris: "aktuell bewegen sie sich
    // zwar viel, aber ich weiss nicht ob alle gleichzeitig sinnvoll ist"). Der generische
    // Zweig unten enthuellt Durchgang 1 fuer ALLE, dann Durchgang 2 fuer alle — zwoelf
    // Laeufer wechseln sich also im Sekundentakt ab, und auf dem Eis ist deshalb immer
    // das ganze Feld gleichzeitig unterwegs. Im echten Eiskunstlauf gibt es das genau
    // einmal, im sechsminuetigen Aufwaermen der Startgruppe; danach verlaesst die Gruppe
    // das Eis und JEDES PAAR LAEUFT SEIN PROGRAMM ALLEIN (ISU-Wettkampfformat, s.
    // docs/design/eiskunstlauf-startreihenfolge-spotlight-recherche-13-09.md Abschnitt 2).
    // Dieselbe strukturelle Korrektur, die Breaking mit stepCypher() schon bekommen hat
    // ("in einem echten Cypher tanzt IMMER GENAU EINER in der Mitte") — dort reichte die
    // vorhandene Warteschlange, weil sie ohnehin einen Teilnehmer je Enthuellung markiert;
    // hier muss zusaetzlich die REIHENFOLGE zusammenhaengend werden, damit ein Paar seine
    // zwoelf Elemente am Stueck zeigt statt verteilt ueber das ganze Spiel.
    //
    // RANGTREUE-NEUTRAL, UND ZWAR BEWEISBAR: die Warteschlange bestimmt AUSSCHLIESSLICH,
    // in welcher Reihenfolge bereits vollstaendig vorberechnete `runden[]`-Eintraege
    // aufgedeckt werden. stepBuehne() addiert je Enthuellung `u.summe+=r.punkte` — eine
    // Summe ueber dieselbe Menge, also reihenfolgeunabhaengig — und zieht dabei NIE rr().
    // Laenge und damit Spieldauer bleiben identisch (12 Teilnehmer x rundenN Eintraege).
    // Deshalb liefert miss-alle-disziplinen.mjs bit-identische Zahlen, s. PR-Beschreibung.
    //
    // SCHWAECHSTE GRUPPE ZUERST, SEITEN ABWECHSELND. Im echten Wettkampf laufen die
    // schwaecher gesetzten Paare in den fruehen Startgruppen, die staerksten zuletzt —
    // der Wettkampf baut sich auf, statt nach dem ersten Auftritt entschieden zu sein.
    // `fusioniereSeite` hat je Seite bereits absteigend nach `eig` sortiert; hier wird
    // die Gruppenliste je Seite deshalb nur umgedreht und dann seitenweise verzahnt,
    // damit kein Team geschlossen zuerst dran ist (dieselbe Absicht wie im generischen
    // Zweig unten).
    //
    // E-F2 (Fable-Ideen Buehne-Auftritt 30.09. Abschnitt "E-F2", Chris' Sammel-Antwort
    // "ja ueberall D, bau weiter"): bei ungerader Feldgroesse bleibt jetzt der STAERKSTE
    // (`g[0]`, der Star) solo statt des Schwaechsten -- s. `fusioniereSeite` oben, die
    // denselben Rest-Index `rest` verwendet. Die Gruppenliste muss denselben Rest kennen,
    // sonst zeigt die Startreihenfolge ein anderes Solo-Paar als tatsaechlich fusioniert
    // wurde. Der Star-Solo-Block wird VOR der Schleife eingefuegt und bleibt nach dem
    // `reverse()` dadurch der LETZTE Starter seiner Seite -- Star schliesst ab, wie die
    // Doku verlangt ("ihn als letzten Starter seiner Seite setzen").
    const baueGruppenJeSeite=()=>[0,1].map(seite=>{
      const g=TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>y.eig-x.eig);
      const grp=[];
      const rest=g.length%2;
      if(rest)grp.push([g[0]]);
      for(let i=rest;i<g.length;i+=2)grp.push(g[i+1]?[g[i],g[i+1]]:[g[i]]);
      return grp.reverse();
    });
    // E-F1 (Paket 1, 30.09., Klasse A, s. Kommentar bei EISKUNSTLAUF_KURZPROGRAMM_N oben):
    // KURZPROGRAMM UND KUER STATT EINEM EINZIGEN PROGRAMM. `kurzN<1` ist ein reines
    // Sicherheitsnetz (heute unerreichbar, art.rundenN steht fest auf 12) -- faellt
    // `rundenN` je auf 1 oder 0, bleibt es beim alten Einzelblock, ohne dass unten ein
    // Sonderfall fuer "kein Kurzprogramm moeglich" noetig waere.
    // DAUER NACH KADERGROESSE (30.11.): mehrere Programme. Jeder Block ist ein volles Programm (Kurzprogramm, dann Kuer) mit `NBk`
    // Elementen; bei einem Block (Regel "alt") ist NBk=rundenN und alles bit-gleich zu vorher.
    const NBk=bnBlockN(art), BLK=bnBloecke(art);
    // Stoeren, Dazwischengehen, Krach im Kiss & Cry (46-19); null ohne Dirty-Sport-Regel. `dran` = gezeigte Elemente je Laeufer.
    const ds=typeof eisDsStart==="function"?eisDsStart(art):null, dran=new Map();
    const kurzN=Math.min(EISKUNSTLAUF_KURZPROGRAMM_N,NBk-1);
    if(kurzN<1){
      const gruppenJeSeite=baueGruppenJeSeite();
      buehneQueue=[];
      const maxGrp=Math.max(gruppenJeSeite[0].length,gruppenJeSeite[1].length);
      const folge=[];
      for(let blk=0;blk<BLK;blk++)for(let gi=0;gi<maxGrp;gi++)for(const seite of [0,1]){
        const grp=gruppenJeSeite[seite][gi];
        if(grp)folge.push({grp,von:blk*NBk,bis:(blk+1)*NBk});
      }
      if(ds)ds.gesamt=folge.length;
      kuerAuftritte(ds,folge,[],dran);
      buehneBlockGrenzenBauen(art);
      return;
    }
    // BLOCK 1, KURZPROGRAMM: Startreihenfolge wie bisher (schwaechste Eignung zuerst,
    // Seiten verzahnt) -- das ISU-Kurzprogramm selbst wird ausgelost/nach Eignung
    // gesetzt, nur die KUER-Reihenfolge wird im echten Sport verdient. Nur die ersten
    // `kurzN` der `NBk` Elemente je Paar. ZWISCHENRANG und KUER: je Seite aufsteigend nach der Teilsumme des
    // Kurzprogramms (die Besten laufen zuletzt, E-F1); nur die restlichen `NBk-kurzN` Elemente. Alles bereits
    // vorberechnete `runden[]`, hier nur GELESEN -- kein rr().
    const gruppenKurz=baueGruppenJeSeite();
    buehneQueue=[];
    if(ds)ds.gesamt=2*BLK*(gruppenKurz[0].length+gruppenKurz[1].length);
    let letzte=[];
    for(let blk=0;blk<BLK;blk++){
      const o=blk*NBk;
      const maxGrpKurz=Math.max(gruppenKurz[0].length,gruppenKurz[1].length);
      const folgeKurz=[];
      for(let gi=0;gi<maxGrpKurz;gi++){
        for(const seite of [0,1]){
          const grp=gruppenKurz[seite][gi];
          if(grp)folgeKurz.push({grp,von:o,bis:o+kurzN});
        }
      }
      letzte=kuerAuftritte(ds,folgeKurz,letzte,dran);
      const zwischenSumme=(grp)=>grp.reduce((s,u)=>
        s+u.runden.slice(o,o+kurzN).reduce((s2,r)=>s2+(r?r.punkte:0),0),0);
      const gruppenKuer=[0,1].map(seite=>
        gruppenKurz[seite].slice().sort((a,b)=>zwischenSumme(a)-zwischenSumme(b)));
      const maxGrpKuer=Math.max(gruppenKuer[0].length,gruppenKuer[1].length);
      const folgeKuer=[];
      for(let gi=0;gi<maxGrpKuer;gi++){
        for(const seite of [0,1]){
          const grp=gruppenKuer[seite][gi];
          if(grp)folgeKuer.push({grp,von:o+kurzN,bis:o+NBk});
        }
      }
      letzte=kuerAuftritte(ds,folgeKuer,letzte,dran);
    }
    if(ds)eisDsFertig(ds);
    buehneBlockGrenzenBauen(art);
    return;
  }

  // Die Auftritte der Reihe nach in die Warteschlange. Mit Dirty Sport (46-19) wird jeder Auftritt dabei durchgerechnet: erst
  // der Stoss aufs Eis (vor den Punkten, die er kostet), dann der Kiss & Cry danach. Rueckgabe: das zuletzt gelaufene Paar.
  function kuerAuftritte(ds,folge,vorher,dran){
    folge.forEach((a,i)=>{
      const danach=folge.slice(i+1).map(x=>x.grp), qStart=buehneQueue.length;
      if(ds)eisDsAuftritt(ds,{paar:a.grp, vorher, danach, von:a.von, bis:a.bis, qStart});
      for(let r=a.von;r<a.bis;r++)for(const u of a.grp)buehneQueue.push(u);
      for(const u of a.grp)dran.set(u,a.bis);
      if(ds)eisDsNachWertung(ds,{paar:a.grp, danach, dran, bisEl:a.bis, qEnde:buehneQueue.length});
      vorher=a.grp;
    });
    return vorher;
  }

  // ===================================================================================
  // SONDEN EISKUNSTLAUF (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenEiskunstlauf()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenEiskunstlauf(){ return {
    // E-F4-SONDE (Fable-Ideen Buehne-Auftritt Paket 3, 01.10., Klasse A): reine
    // Diagnose-Sonde, dasselbe Prinzip wie showcaseActProbe direkt oberhalb -- kein
    // Gameplay, kein rr(), liest den Kader (SQUAD/OPP) genauso wie renderProbe. `id:0`,
    // `duettN:null` (Solo-Fall, paarId=eigene id) -- ausserhalb eines echten Kuer-Auftritts
    // gibt es keine echte Paarung.
    eiskunstlaufProgrammProbe:(name)=>{
      const p=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      if(!p)return null;
      const u={n:p.n,id:0,side:0,c:p.c,r:p.r,sub:p.sub,tp:p.tp,tn:p.tn,a:p.a,duettN:null};
      return eiskunstlaufProgramm(u);
    },
    // Stoeren/Streit (46-19): an/aus erzwingen samt Probewerten; Stand des zuletzt gebauten Spiels.
    eiskunstlaufDirtySport:(a,werte)=>{ const vor=EIS_DS_EXPLIZIT; EIS_DS_EXPLIZIT=(a===true||a===false)?a:null; EIS_DS_PROBE=werte||null; return vor; },
    eiskunstlaufDirtySportStand:()=>eisDsBilanz,
    // <hash-aus> Sichtpruefung der Iso-Eishalle (46-14), nur Anzeige
    eisIsoQa:(v)=>{ eisIsoQaWunsch=v===undefined||v===null?null:!!v; if(!running)draw(); return eisIsoAktiv(); },
    eisIsoStand:()=>TEILNEHMER.map(u=>{ const s=eisIsoSt.weg.get(u); if(!s)return null; const t=eisTat({u,rolle:s.rolle},s);
      return {n:u.n,rolle:s.rolle||u.vizRolle,gx:Math.round(s.gx*10)/10,gy:Math.round(s.gy*10)/10,art:t&&!t.aus?t.art:null,q:t&&!t.aus?Math.round(t.q*100)/100:null,fehl:!!(t&&t.fehl),el:u.aktuell,summe:u.summe,runden:u.runden.slice(0,u.aktuell+1).reduce((a,r)=>a+(r?r.punkte:0),0),n2:u.runden.length,wartet:eisWartet(u),gross:eisGrossAn(),wertung:Math.round(eisWertungPhase()*10)/10,t:Math.round(buehneT*10)/10,done}; }).filter(Boolean),
    // </hash-aus>
  }; }

