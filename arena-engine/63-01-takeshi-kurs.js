  // =====================================================================================
  // TAKESHI-KURS JE SAISON (29.11., docs/design/spieldauer-runde2-29-11.md). Chris 29.11. („bau das, alles mit deinen
  // Empfehlungen“, Vorschlag 5.11 aus docs/design/spieldauer-angleichen-29-11.md): statt Zeitlupe (Anzeige-Bremse 3,3) ein LAENGERER
  // PARCOURS bei normalem Tempo, Bremse zurueck auf 2, mindestens 3 Minuten auch im Vierer-Pod.
  //   lang  die Strecke ist `faktor`-mal so lang und traegt `fallen` Fallen statt 14, in derselben Dichte je Meter (Abstand ~0,07 der
  //         alten Strecke). Die Figuren laufen in Pixeln so schnell wie vorher: eine eigene, laengere Route durch Midoriyama
  //         (TK_ROUTE_LANG, Bogenlaenge ~1,73 x der alten) statt der alten Kurve. Was in Streckenanteilen eine ORTLICHE Groesse ist
  //         (Rempel-Fenster vor der Falle, Gedraenge-Radius, Rempel-Reichweite, Kamera-Vorlauf), ist durch `faktor` geteilt, also in
  //         Metern gleich; die Puste reicht wie bisher fuer das ganze Rennen (Verbrauch und Erholung je Sekunde / faktor, wie beim
  //         Zeitfahren). Die Burgpunkte der Fallen werden mit 14/fallen gewichtet: eine Falle zaehlt anteilig, der Zielbonus behaelt
  //         sein Gewicht, die Werte liegen auf der alten Skala (Anker, Abschnitt 4 der Doku). Ein Sturz kostet 0,75 der Nerven
  //         (`nervenNorm`): auf 24 Fallen faellt man oefter, so scheidet wie auf dem Grundkurs rund ein Viertel aus.
  //         Gemessen (Doku Abschnitt 3): rho je Spiel 0,844 -> 0,869, im Vierer-Pod 0,886 -> 0,902, Anzeige 200 s Duell / 192 s Pod.
  //   alt   der Kurs bis zum 29.11. (14 Fallen, alte Route; bit-gleich, Fingerabdruck `TAKESHI-KURS-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht im Spielstand (`seasonState.takeshiKurs`, lib/resolve/takeshi-kurs.ts) und reist im Kader-Umschlag
  // als `formatByDisciplineId.takeshiKurs` zu Host, Chromium-Runner und Node-Motor. Messhebel `window.__arena.takeshiKurs("alt"|"lang"|
  // {faktor,fallen,...}|null)` vor dem Umschlag vor der Vorgabe "lang". Gewaehlt wird EINMAL je Rennen am Anfang von bauSpurt()
  // (`bahnTkKurs`/`bahnTkArt`, in bahnAnzeigeSichern()/-Zurueck() mitgesichert). Hindernisse nur aus den vorhandenen Fallen-Bildern.
  // DIE LANGE ROUTE: Start oben links am Torii, durch den Wald nach rechts, Kehre nach links ueber die Holzbauten, hinunter an den
  // linken Rand, ueber den Steg den ganzen See entlang nach rechts, den Hang hinauf und von unten durch den Burghof ins Tor. Kein
  // Abschnitt kommt einem anderen naeher als 125 px (alte Route 180 px; die Route ist 56 px breit), keiner kreuzt. Die obere Gerade liegt
  // bei 0,27-0,33 H, nicht hoeher: weiter oben klemmt die Kamera am Kartenrand und die Laeufer landen unter der Anzeigetafel (Sichtpruefung).
  const TK_ROUTE_LANG=Object.freeze([[0.05,0.33],[0.20,0.27],[0.34,0.31],[0.41,0.46],[0.28,0.60],[0.12,0.60],[0.06,0.76],[0.16,0.91],
    [0.32,0.86],[0.48,0.92],[0.64,0.86],[0.78,0.92],[0.92,0.82],[0.94,0.62],[0.86,0.47],[0.79,0.36]]);
  // Gelaende-Zonen der langen Route (Bogenlaengen-Anteile wie `zonen` im Grundkurs): Sammelplatz am Torii, Holzbauten in der Kehre und
  // am linken Rand, der Steg ueber den See (die untere Gerade), der Hang hinauf, der Burghof.
  const TK_ZONEN_LANG=Object.freeze([{bis:0.10,boden:"pfad",um:"wiese"},{bis:0.42,boden:"kies",um:"waelle"},
    {bis:0.73,boden:"planken",um:"see"},{bis:0.90,boden:"pfad",um:"huegel"},{bis:1.00,boden:"pflaster",um:"hof"}]);
  const TK_TUEMPEL_LANG=Object.freeze([[0.56,0.66,60,20]]);
  // KURS "WEIT" (30.11., docs/design/takeshi-langer-kurs-30-11.md): Chris: keine Zeitlupe, die Dauer kommt aus mehr Inhalt; Ziel 3-5 min (240 s).
  // ZWEI ABSCHNITTE in einer 2,2-fach breiten Welt (`weltF`; die Kamera folgt, Zoom 1 zeigt nur ein Fenster davon):
  //   1. Midoriyama wie der Kurs lang (Torii, Wald, Holzbauten, See und Steg an der unteren Kante), bis zum AUSSENTOR bei x = 1,0 W;
  //   2. der BURGHOF hinter dem Tor, ein Kopfsteinpflaster-Hof mit Zinnenmauer, Tuermen und Bannern: ein Zinnengang nach rechts (untere
  //      Bahn), die Kehre am Ostwall, der Rueckweg nach links (mittlere Bahn) und der letzte Anstieg ins Haupttor der Burg.
  // 5010 px Route = 3,6 Grundkurse; bei Faktor 3,8 laufen die Figuren damit in Pixeln 0,95-mal so schnell wie auf dem Grundkurs (Verhaeltnis
  // 1,23 gegen 1,30; Faktor 3,8 und 64 Fallen bringen k=6 auf ~230 s, Ziel 240). Kein Abschnitt kommt einem anderen naeher als 126 px, keiner kreuzt. Nur vorhandene Bilder (Fallen, Torii, Burg, Tribuenen, Baeume).
  const TK_ROUTE_WEIT=Object.freeze([[0.05,0.33],[0.20,0.27],[0.34,0.31],[0.41,0.46],[0.28,0.60],[0.12,0.60],[0.06,0.76],[0.16,0.91],
    [0.32,0.86],[0.48,0.92],[0.64,0.86],[0.78,0.92],[0.92,0.88],[1.06,0.88],[1.30,0.91],[1.60,0.85],[1.90,0.91],[2.10,0.84],[2.16,0.70],
    [2.06,0.58],[1.85,0.60],[1.60,0.54],[1.38,0.60],[1.22,0.52],[1.13,0.43],[1.10,0.36]]);
  const TK_ZONEN_WEIT=Object.freeze([{bis:0.06,boden:"pfad",um:"wiese"},{bis:0.20,boden:"kies",um:"waelle"},
    {bis:0.40,boden:"planken",um:"see"},{bis:0.44,boden:"pfad",um:"huegel"},{bis:1.00,boden:"pflaster",um:"hof"}]);
  // Tribuenen (Bogenlaenge, Seite): im Hof an den Kehren, nicht auf dem Wasser.
  const TK_TRIBUENEN_WEIT=Object.freeze([[0.12,-1],[0.30,-1],[0.50,-1],[0.66,1],[0.80,-1]]);
  // KANAL-AUSGLEICH DES REZEPTS, nur Kurs weit (06.12., docs/design/takeshi-pp-06-12.md). Mit `mengeAusEignung` setzt die Eignung die
  // MENGE der sieben Sub-Skills, das Rezept nur ihre FORM (w_k / Mittel). Ein Attribut traegt deshalb Matrix + Summe_k I_k x (Anteil in k
  // minus mittlerer Anteil), I_k = wie viel Sub-Skill k im Rennen zaehlt. Auf dem Kurs weit (linear angepasst an messe-arena-einfluss,
  // Modellfehler 1,4 Pp): WUCHT 0,35, TECHNIK 0,28, STEHEN 0,18, ROBUST 0,10, WENDIGKEIT 0,07, ANTRITT 0,03, ENDTEMPO 0,00 -- auf 64
  // Fallen entscheiden die Fallen, das Lauftempo kaum. Speed und Stamina sassen nur in den zwei toten Tempo-Kanaelen (1,0 / 0,7 % statt
  // 4 / 6), Intelligence und Torment nur in den zwei schwersten (15,8 / 9,9 % statt 11 / 7). Ausgleich ohne neuen Kanal und ohne Matrix:
  // Speed und Stamina zusaetzlich in WUCHT (Anlauf, Kraftreserve beim Durchbrettern), Intelligence zusaetzlich in ENDTEMPO (die Strecke
  // einteilen), Torment ueberwiegend in ROBUST (Schmerz aushalten), in TECHNIK mehr Wille. ANTRITT, WENDIGKEIT, STEHEN wie im Grundrezept.
  // Kurs alt und lang lesen weiter BAHN_ART["takeshis-castle"].rezept (Rueckwege bit-gleich).
  const TK_REZEPT_WEIT=Object.freeze({
    ANTRITT:    {will:40,determination:32,speed:28},
    ENDTEMPO:   {will:32,determination:24,stamina:24,intelligence:20},
    TECHNIK:    {intelligence:32,awareness:22,dexterity:19,will:27},
    WENDIGKEIT: {charisma:40,dexterity:32,awareness:28},
    STEHEN:     {will:46,determination:34,health:20},
    WUCHT:      {charisma:18,determination:30,will:26,torment:3,speed:13,stamina:10},
    ROBUST:     {health:22,will:30,determination:22,charisma:16,torment:10}
  });
  const TK_KURS_KONSTANTE=Object.freeze({
    alt:Object.freeze({regel:"alt", faktor:1, fallen:14}),
    // nervenNorm 0,75: auf 24 statt 14 Fallen faellt man oefter; jeder Sturz kostet 0,75 der Nerven, damit wie auf dem Grundkurs
    // rund ein Viertel ausscheidet (gemessen 25-27 % gegen 24-25 %; mit vollen Kosten 45 %, mit 14/24 nur 12 %).
    lang:Object.freeze({regel:"lang", faktor:1.7, fallen:24, nervenNorm:0.75}),
    // weit (30.11.): Faktor 3,8, 64 Fallen (Dichte 16,8 je Grundkurs gegen 14,1 beim Kurs lang: der Hof ist dichter bestueckt), Nerven 0,44.
    weit:Object.freeze({regel:"weit", faktor:3.8, fallen:64, nervenNorm:0.44, weltF:2.2, innenhof:true,
      route:TK_ROUTE_WEIT, zonen:TK_ZONEN_WEIT, tribuenen:TK_TRIBUENEN_WEIT, rezept:TK_REZEPT_WEIT})
  });
  let TK_KURS_EXPLIZIT=null;
  let bahnTkKurs=TK_KURS_KONSTANTE.alt;
  function takeshiKursWaehlen(){
    if(TK_KURS_EXPLIZIT)return TK_KURS_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.takeshiKurs;
    return f==="alt"?TK_KURS_KONSTANTE.alt:(f==="lang"?TK_KURS_KONSTANTE.lang:TK_KURS_KONSTANTE.weit);
  }
  // Das abgeleitete Rezept des langen Kurses, je Parametersatz einmal gebaut (dieselbe Route bleibt dasselbe Objekt, routeCache haelt).
  const tkArtCache=new Map();
  function tkLangArt(p){
    const schl=JSON.stringify(p);
    if(tkArtCache.has(schl))return tkArtCache.get(schl);
    const g=BAHN_ART["takeshis-castle"], F=p.faktor, n=p.fallen;
    // Fallen in derselben Dichte je Meter wie der Grundkurs: die erste nach 0,07 alter Strecke, die letzte 0,04 vor dem Tor.
    const schritt=(F-0.11)/(n-1), hindernisse=[];
    for(let i=0;i<n;i++)hindernisse.push(+((0.07+i*schritt)/F).toFixed(4));
    // Object.create statt Kopie: alles, was der lange Kurs nicht selbst setzt, liest er LIVE aus dem Grundrezept -- auch `jeSeite`, das
    // die Pod-Sonden und -Messungen voruebergehend auf BAHN_ART["takeshis-castle"] umschreiben (bahnPodSonde, bahnPodEinfluss, ...).
    const art=Object.freeze(Object.assign(Object.create(g), {kursF:F, fallenNorm:14/n, hindernisse, pusteJeRennen:p.pusteJeRennen!==false,
      route:p.route||TK_ROUTE_LANG, zonen:p.zonen||TK_ZONEN_LANG, tuempel:p.tuempel||TK_TUEMPEL_LANG,
      ...(p.weltF?{weltF:p.weltF}:{}), ...(p.innenhof?{innenhof:true}:{}), ...(p.tribuenen?{tribuenen:p.tribuenen}:{}),
      ...(p.rezept?{rezept:p.rezept}:{}),
      tackleFenster:g.tackleFenster/F, gedraenge:{...g.gedraenge, radius:(g.gedraenge.radius??0.025)/F},
      ...(p.nervenNorm!=null?{nervenKosten:g.nervenKosten*(p.nervenNorm===true?14/n:p.nervenNorm)}:{})}));
    tkArtCache.set(schl,art); return art;
  }
  // Streckenfaktor der Bahn, die gerade laeuft (1 fuer jede andere Bahn und den Grundkurs) -- ortliche Streckenanteile werden dadurch
  // geteilt, und die Messschleifen laufen bis 90 x Faktor Sim-s statt 90.
  const tkKursF=()=>BA().kursF||1;
  // Breite der Welt des Takeshi-Kurses (Kurs weit: 2,2 W; sonst W) -- Kamera-Klemme, Boden und Boden-Cache lesen sie.
  const tkWeltW=()=>W*(BA().weltF||1);
  const bahnMaxT=()=>bahnMauersturmAktiv?200:(typeof tkLive!=="undefined"&&tkLive&&bahnDisc==="takeshis-castle")?tkLive.dauer+10:90*tkKursF()*(bahnCanyonLang?4:1)*zfRfEtappenN();   // Zeitfahren-Rundfahrt: drei Rennen hintereinander (sonst Faktor 1)
