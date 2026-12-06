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
  const bahnMaxT=()=>90*tkKursF()*(bahnCanyonLang?4:1);
  function bauSpurt(saat){
    // TAKESHI-KURS (29.11., s. TK_KURS_KONSTANTE): VOR dem ersten BA() dieses Rennens (Kurswahl, Stationen, Route lesen es schon).
    bahnTkKurs=bahnDisc==="takeshis-castle"?takeshiKursWaehlen():TK_KURS_KONSTANTE.alt;
    bahnTkArt=bahnTkKurs.faktor!==1?tkLangArt(bahnTkKurs):null;
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat); kontaktLetzteBahn=[]; kontaktLetzteMessung=kontaktLetzteBahn; rennT=0; done=false; LAEUFER=[]; rennFertig=[]; floats.length=0;
    // Ein Verlaufspuffer je Seite (im Duell {0:[],1:[]} wie bisher, im Pod einer je Team).
    fortschrittVerlauf={};
    for(let s=0;s<bahnSeitenN();s++)fortschrittVerlauf[s]=[];
    // BUEHNE/BAHN-DROSSEL NEU AUFSETZEN (s. buehneBahnGrossDrosseln, Kommentar bei bauBuehne()).
    letzterBuehneBahnGrossT=-Infinity;
    // DREI BENANNTE KURSE JE SAAT (Takeshi's Castle, B.4 des Plans, Chris' Entscheidung
    // 05.09.: fest verdrahtet, nicht hinter einem Debug-Flag). Obere Bits des LCG
    // (`(s0>>>8)/16777216`) wie zieheFormkarten seit dessen Fix — die untersten Bits
    // eines LCG mit gerader Modulusbasis haben eine kurze Periode und waeren fuer eine
    // Kursauswahl aus drei Werten genauso ungeeignet wie sie es fuer Formkarten war.
    //
    // ABER: ein EINZELNER LCG-Schritt auf der Saat ist eine affine Abbildung, und die
    // mischt benachbarte ZAHLEN-Saaten nicht. Saat n und n+1 liegen danach nur
    // 1664525/2^32 ~ 0,00039 auseinander; man braucht ~860 aufeinanderfolgende Saaten,
    // um von einem Drittel des Wertebereichs ins naechste zu rutschen. Nachgerechnet
    // ueber 300k fortlaufende Saaten: P(gleicher Kurs wie bei Saat n-1) = 0,9988 statt
    // der erwarteten 0,3333 — dieselbe Fehlerklasse wie der zieheFormkarten-Bug
    // (CLAUDE.md), nur eine Etage hoeher: dort zu kurze Periode der untersten Bits, hier
    // zu geringe Durchmischung eines einzigen Schrittes.
    //
    // Heute faellt es nicht auf, weil der Produktivpfad TEXT-Saaten uebergibt
    // ("${saveId}:${seasonId}:...:${matchdayId}"), die normalisiereSaat schon durch
    // FNV-1a schickt. Es faellt in dem Moment auf, in dem irgendein Aufrufer eine
    // FORTLAUFENDE Zahl als Saat nimmt (Debug, eine Sonde, ein kuenftiger Zaehler): dann
    // zieht jedes Rennen denselben Kurs, und "drei Kurse" ist still wirkungslos.
    //
    // BEHOBEN, ohne die Auswahl von der Saat zu entkoppeln (sie bleibt deterministisch):
    // dieselbe FNV-1a-Mischung wie normalisiereSaat (Offset 2166136261, Prime 16777619),
    // hier ueber die vier Bytes der Zahl-Saat und zweimal angewandt, danach der bekannte
    // LCG-Schritt. Warum zwei Runden UND der LCG-Schritt, gemessen ueber je 300k Saaten:
    //   FNV allein (eine Runde, ohne LCG)  P(gleich) = 0,3656 — Hochbits bleiben roh
    //   FNV einmal + LCG-Schritt           P(gleich) = 0,3224 — schon brauchbar
    //   FNV zweimal + LCG-Schritt          P(gleich) = 0,3333 — Sollwert
    // (Die 0,3656 stand hier bis zum Review 06.09. als "0,928" — eine Zahl, die das
    // Nachweis-Skript nirgends liefert; nachgefahren ergibt die Zeile 0,3656. Der Schluss
    // bleibt: eine FNV-Runde allein liegt merklich ueber dem Sollwert 1/3.)
    // Zwei bis drei LCG-Schritte statt FNV waeren die andere naheliegende Variante, sind
    // aber unzuverlaessig: gemessen 2 Schritte 0,728, 3 Schritte 0,054 (anti-korreliert),
    // 4 Schritte 0,889 — die Gitterstruktur des LCG schwingt weiter, statt zu mischen.
    // Gleichverteilung bleibt in beiden Faellen erhalten (0,3341/0,3331/0,3328 ueber
    // 300k Saaten); Textsaaten waren nie betroffen und bleiben es (0,3220 vorher, 0,3339
    // nachher). Nachrechnen: docs/design/takeshi-kursmischer-nachweis-06-09.mjs.
    bahnFallenTypen=null; bahnKursName=null; bahnKursChaos=null; bahnGedraengeGemeldet=new Set();
    bahnKoennenGemeldet=new Set();
    if(BA().kurse&&BA().kurse.length){
      let s0=(Number(seed)>>>0)||1;
      for(let runde=0;runde<2;runde++){
        let h=2166136261;
        for(let i=0;i<4;i++){ h^=(s0>>>(i*8))&255; h=Math.imul(h,16777619); }
        s0=(h>>>0)||1;
      }
      const rnd=()=>{s0=(Math.imul(s0,1664525)+1013904223)>>>0; return (s0>>>8)/16777216;};
      const kurs=BA().kurse[Math.floor(rnd()*BA().kurse.length)];
      bahnFallenTypen=kurs.typen; bahnKursName=kurs.name; bahnKursChaos=kurs.chaos??null;
    }
    bahnEndeGemeldet=false;
    bahnFuehrenderId=null; bahnFuehrenderSeit=-999; staffelFuehrendeSeite=null;
    // BROADCAST-OPTIK 27.09. (G-1/TT-1/TT-2/ST-2/TK-1): dieselbe Rueckstell-Stelle wie die
    // Fuehrungswechsel-Variablen oben -- jede dieser Anzeigen darf beim naechsten Rennen
    // nicht mehr vom vorigen wissen.
    bahnHotSeatId=null; bahnZzGemeldet=new Set();
    ttAmpelGemeldet=new Set(); ttRegieSeit=-999;
    bahnBauchbindeIdx=0; bahnBauchbindeNaechste=0;
    bahnFalleGemeldet=new Set(); bahnFalleAnzeige=null;
    staffelAktivVorher=[null,null]; staffelWechselAnzeige=null;
    // PRIO-2 BROADCAST-OPTIK (27.09., Abschnitt 4.3/3.3): dieselbe Rueckstell-Stelle wie
    // die Prio-1-Variablen direkt darueber -- keine dieser Anzeigen darf vom vorigen
    // Rennen wissen.
    staffelVerlauf=[]; staffelBeinMarken=[]; staffelAnkerGezeigt=[false,false];
    staffelBeinDuellGemeldet=new Set();
    spurtStationBest=[]; spurtFotofinishGezeigt=false;
    spurtStationStats=(BA().hindernisse||[]).map(()=>({sauber:0,durch:0,sturz:0}));
    cam={zoom:1,cx:0.5}; bahnWahl=null; bahnFokus=null; bahnFokusAuto=true; ttPanelSig="";
    // Route: Kameramitte auf den Start setzen und die Bogenlaengen-Tabelle verwerfen —
    // letzteres, damit ein spaeterer Ausbau (eine Wegpunkt-Liste JE KURS, Plan 4.3 C)
    // beim Kurswechsel nicht auf der alten Kurve zeichnet.
    routeCache=null; waldCache=null; bodenCacheT=bodenCacheT===false?false:null;
    if(BA().route){ const r0=routeXY(0); camR={x:r0.x,y:r0.y}; }
    const d=bahnDisc, art=BA(), n=art.jeSeite;
    // ZEITFAHREN-STRECKE (28.11., s. ZF_STRECKE_KONSTANTE): einmal je Rennen gewaehlt, jede andere Bahn faehrt mit Faktor 1.
    bahnZfStrecke=art.zeitfahren?zeitfahrenStreckeWaehlen():ZF_STRECKE_KONSTANTE.alt;
    // ERSATZAUFSTELLUNG. Fuer Spurt stellt Chris von Hand auf; fuer die anderen Bahnen
    // gibt es noch keine Aufstellung, und ohne Laeufer laesst sich nichts messen. Also:
    // wer nicht gesetzt ist, wird nach EIGNUNG gesetzt — die besten n der Disziplin, jeder
    // auf den Slot, der der Reihe nach frei ist. Das ist keine Taktik, sondern ein
    // Ausgangspunkt; sobald jemand von Hand aufstellt, gilt seine Aufstellung.
    const gesetzt=inDisc(d);
    const slotListe=slotsVon(d);
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0)).slice(0,n);
    // ============ STAFFEL: DIE BEINE IN AUFSTELLUNGSREIHENFOLGE (O7-Vorbedingung, 11.10.) =====
    // NACHGEMESSEN, nicht vermutet (Playwright, echte Kaderfamilie, Aufstellung ueber
    // window.__olyArenaKader wie im Produktivpfad): bis hierher bekam `L.bein` den Index in
    // `inDisc(d)` — und inDisc() FILTERT nur den Kader, es sortiert nicht. Im Spiel ist der Kader
    // nach TDM-Eignung sortiert (`buildArenaTeam`, arena-kader-adapter.ts), also lief Bein 1, wer
    // die hoechste TDM-Eignung hatte, egal in welchem Slot er stand: ein als "Anchor" gesetzter
    // Laeufer lief das ERSTE Bein, der "Start Runner" das letzte (gemessen, alle sechs Beine
    // vertauscht bei umgekehrter Slotfolge). Der Slot wirkte nur auf Slot-Aufschlag und Rennplan
    // (planJeSlot: "schluss" fuer den Anchor — auf Bein 1). Die Entwurfspapiere gingen vom
    // Gegenteil aus ("Im Spiel stellt Chris selbst auf, ueber die sechs Staffel-Slots",
    // staffel-offene-fragen-plus-takeshis-castle-05-09.md 1.2), und die kaderfeste Messung misst
    // ohnehin Slot i = Bein i (Ersatzaufstellung, slotFuer reihum).
    //
    // Fuer O7 "Eingespielte Paare" ist das keine Nebensache: ein Paar ist Bein i -> Bein i+1 in der
    // Reihenfolge, die der Manager setzt; ohne diese Zeile tauschten im Rennen andere Laeufer den
    // Stab als die, deren Zaehler steigt. Deshalb: NUR fuer die Staffel, NUR wenn JEDER gesetzte
    // Laeufer einen eindeutigen, bekannten Staffel-Slot hat, werden die Gesetzten nach Slot-Index
    // geordnet (stabil). Jeder andere Fall — andere Bahn, keine Aufstellung (Messung,
    // Ersatzaufstellung), unbekannter oder doppelter Slot — laeuft Zeichen fuer Zeichen wie vorher.
    const staffelNachSlot=(liste)=>{
      if(!art.staffel||liste.length<2)return liste;
      const idx=liste.map(p=>slotListe.findIndex(s=>s.id===(place[p.n]&&place[p.n].slot)));
      if(idx.some(i=>i<0)||new Set(idx).size!==idx.length)return liste;
      return liste.map((p,i)=>({p,i:idx[i]})).sort((a,b)=>a.i-b.i).map(x=>x.p);
    };
    const mine=(gesetzt.length?staffelNachSlot(gesetzt):ersatz).slice(0,n);
    const slotFuer=(p,i)=>(place[p.n]&&place[p.n].d===d)?place[p.n].slot
                          :((slotListe[i%Math.max(1,slotListe.length)]||{}).id||null);
    // DIE GASTSEITE LIEST DIE AUFSTELLUNG GENAUSO WIE DIE HEIMSEITE — sonst rechnet die
    // Bahn immer mit `art.jeSeite` Gegnern, egal wie viele der Gegner-Manager tatsaechlich
    // gesetzt hat. Zeichen fuer Zeichen wie bauFeldspiel/bauBuehne (dort `feldspielDisc`/
    // `buehneDisc`, hier `d`, das oben bereits `bahnDisc` ist). Ohne Aufstellung Zeichen
    // fuer Zeichen das alte `OPP.slice(0,n)`.
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===d);
    // Staffel: dieselbe Slot-Reihenfolge fuer die Gastseite (s. staffelNachSlot oben).
    const gegen=(gastGesetzt.length?staffelNachSlot(gastGesetzt):OPP).slice(0,n);
    // STAFFEL: BEINZAHL JE SEITE = TATSAECHLICH AUFGESTELLTE LAEUFER, NICHT art.jeSeite
    // (Opus-Review PR #1295, 19.10., Chris' Meldung "Staffel zeigt 0,0"). Die Saison wuerfelt die
    // Feldgroesse JEDER Disziplin gleichverteilt 2..6 (`buildSeasonPlayerCountByDiscipline()`),
    // die Aufstellung traegt dann z. B. FUENF Staffel-Slots — `mine`/`gegen` haben fuenf
    // Laeufer, die Beingrenzen standen aber fest auf `idx/6`. Der fuenfte Laeufer endete damit
    // bei `beinBis = 5/6 < 1`, der WECHSEL-Zweig in stepSpurt fand keinen sechsten Nehmer, und
    // die Mannschaft blieb fuer immer auf 5/6 der Strecke stehen: keine Seite kam je ins Ziel,
    // `spieleBahn()` lieferte nach dem Zeitbudget `[0,0]`, gebucht als Remis — nachgemessen an
    // einem echten 20-Spieltage-Battle-Save: ALLE 64 Staffel-Zeilen [0,0]/1:1. Ohne Aufstellung
    // (Ersatzaufstellung, jede kaderfeste Messung) laufen immer `n` = 6 Laeufer, `idx/6` bleibt
    // dort Zeichen fuer Zeichen derselbe Wert — rho/Pp-Messungen sind dadurch unberuehrt.
    // POD (N Teams, s. `bahnPodKader`): jedes Team liest seine Aufstellung genau wie die
    // Heimseite (`place` haelt dann die zusammengefuehrten Aufstellungen aller N Teams, s.
    // spieleBahnPod()), ohne Aufstellung die besten n nach Eignung DIESER Disziplin — die
    // Ersatzaufstellung der Heimseite, fuer alle Teams gleich. Im Duell bleibt es bei
    // [mine, gegen], Zeichen fuer Zeichen wie vorher.
    const seitenListen=bahnPodKader
      ? bahnPodKader.map(kader=>{
          const ges=kader.filter(p=>place[p.n]&&place[p.n].d===d);
          return (ges.length?staffelNachSlot(ges)
            :[...kader].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0))).slice(0,ges.length?n:(bahnPodJeTeam||n));
        })
      : [mine,gegen];
    // FEHLENDE LAEUFER LAUFEN DOPPELT (Chris 02.11., Option (a) aus bahn-pod-vier-teams-01-11.md
    // 6.7). Bis hierher bekam jede Seite so viele Beine, wie sie Laeufer gemeldet hatte — ein Team
    // mit zwei Laeufern lief zwei lange Beine mit EINEM Wechsel gegen sechs kurze mit fuenf und
    // gewann damit ueberdurchschnittlich oft (Liga-Abnahme 02.11.: 3 von 4 betroffenen Rennen).
    // Jetzt laufen ALLE Seiten dieselbe Beinzahl: die groesste gemeldete Laeuferzahl, im Pod
    // mindestens die Kopfzahl des Spielplan-Slots (`bahnPodJeTeam`). Eine unterbesetzte Seite
    // verteilt die fehlenden Beine reihum auf ihre Laeufer (Bein j -> Laeufer j % m), und wer ein
    // zweites Mal laeuft, laeuft MIT SEINER ERSCHOEPFUNG: Puste (`reserve`/`leer`) wird zwischen den
    // Beinen nicht aufgefuellt, und die Ermuedung (`mued` in tempoVon) zaehlt die schon gelaufenen
    // Beine mit (`beineFertig`). Chris dazu: "nicht, dass dann einfach der beste Spieler nochmal
    // laufen darf und dann das Ergebnis besser ist, als wenn irgendein anderer das gemacht haette".
    // Bei voller Besetzung (alle Seiten gleich viele Laeufer) bleibt `staffelBeine` Zeichen fuer
    // Zeichen derselbe Wert wie vorher, und kein Laeufer bekommt `beineListe` — das abgenommene
    // Duell (0,937) und alle Fingerabdruecke bleiben unberuehrt.
    const staffelBeinZiel=art.staffel
      ? Math.max(1,...seitenListen.map(l=>l.length),
          bahnPodKader&&Number.isInteger(bahnPodJeTeam)?Math.min(n,bahnPodJeTeam):0)
      : 0;
    const staffelBeine=seitenListen.map(l=>art.staffel?staffelBeinZiel:Math.max(1,l.length));
    const seitenN=seitenListen.length;
    let id=0;
    const setz=(p,seite,bahn,istGegner,idx)=>{
      // BEIDE SEITEN GLEICH BAUEN. Hier stand derselbe Fehler, der im TDM die 0:6 in
      // 24 von 24 Kaempfen verursacht hat: unsere Laeufer bekamen Slot, Form und Stufe,
      // der Gegner nur seinen Disziplinwert. Im Kampf ist das laengst behoben, auf der
      // Bahn stand es noch — der Gegner lief ohne Slot-Aufschlag und ohne Stufe, und im
      // Bild bekamen alle sechs denselben Rennplan, weil die Zuordnung an einem Slot
      // haengt, den sie gar nicht hatten.
      const sl=slotFuer(p,idx);
      const engP=sl?slotAufschlag(p,sl,d):0;
      const breitP=breitPunkteVon(p,d);
      let attr=mitAufschlag(gehoben(p),engP,betroffeneAttribute(sl,d,true),d);
      attr=mitAufschlag(attr,breitP,betroffeneAttribute(sl,d,false),d);
      const w=spurtWerte(p,attr);
      // STAFFEL: MENGE AUS DER EIGNUNG, FORM AUS DEM REZEPT (wie aufEignung in der Arena).
      // Uebertragen aus docs/design/staffel-modellierung-recherche-05-09.md, Teil 3.1 (K1):
      // gemessen an Kopien kaderfest 0,681 -> 0,858 (rho je Spiel), NUR fuer die Staffel
      // gegated (art.staffel) — Spurt/Zeitfahren behalten ihre alte Kopplung "Rezept gibt
      // Form UND Menge, Eignung nur Anzeige" unveraendert, das ist eine offene Frage an
      // Chris (Bericht Teil 6, Frage 1), nicht Teil dieser Aenderung.
      if(art.staffel){
        const eigW=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d);
        // PP-KALIBRIERUNG (Task #40, 02.10.): `m` war 0,73*ANTRITT+0,27*ENDTEMPO, also nur
        // Speed/Spirit/Stamina/Will (ANTRITT/ENDTEMPO lesen kein Awareness/Dexterity/
        // Charisma/Determination/Health). Gemessen (messe-arena-einfluss.mjs staffel 48, zwei
        // Saatstroeme) stand die Abweichung zur Matrix bei 61,9 Pp: Speed (Matrix 24) kam
        // nur auf 8,9 %, Spirit (Matrix 16) auf 3,5 % — beide sitzen SOWOHL im Zaehler
        // (eigW, ueber die Matrix) ALS AUCH im Nenner (m, ueber ANTRITT/ENDTEMPO) und damit
        // kuerzt sich ihr Einfluss auf f=eigW/m grossteils weg. Awareness/Dexterity/
        // Charisma/Determination/Health sitzen NUR im Zaehler (ueber TECHNIK/WENDIGKEIT/
        // STEHEN/ROBUST) und wurden dadurch ungedaempft durchgereicht: Awareness mass
        // 21,2 % gegen Matrix 12, Dexterity 15,8 % gegen 8, Determination 10,4 % gegen 4.
        //
        // FIX: `m` jetzt wie bei Takeshi/Climbing (`art.mengeAusEignung` unten) das
        // GLEICHGEWICHTETE Mittel ALLER sieben Sub-Skills statt nur der zwei Tempo-Werte —
        // dann sitzt jedes Attribut, das in irgendeinem Sub-Skill vorkommt, auch im Nenner.
        // Gemessen (messe-arena-einfluss.mjs staffel 48, zwei Saatstroeme, s. PR-
        // Beschreibung): 37,7/41,1 Pp (vorher 61,9/61,9) bei rho/Spiel weiterhin > 0,80
        // (0,893/0,895 kaderfest gegen Basis 0,898/0,888) — eine deutliche Verbesserung,
        // aber NICHT das Ziel <=25.
        //
        // WEITERE VERSUCHE (dokumentiert, nicht gewaehlt, s. PR-Beschreibung fuer die
        // vollstaendigen Messwerte): (a) ein per kleinsten-Quadraten GEWICHTETES statt
        // gleichgewichtetes Mittel der sieben Sub-Skills — verschlechterte auf 47-50 Pp,
        // weil `m`s eigene Attribut-Zusammensetzung kein guter Stellvertreter fuer den
        // tatsaechlich simulierten Einfluss ist; (b) Speed aus WENDIGKEIT/WUCHT entfernen
        // (Entflechtung von ANTRITT/ENDTEMPO) — verschlechterte auf 49-50 Pp, weil es Speeds
        // Praesenz im Nenner SENKT statt hebt und die Daempfung damit schwaecht statt
        // staerkt; (c) Rezept-Anteile direkt umschichten (Speed/Stamina runter, Awareness/
        // Dexterity/Charisma/Health rauf, innerhalb derselben Sub-Skills) — 42 Pp, ebenfalls
        // schlechter, UND gegenlaeufig zur Richtung der Verschiebung (Dexterity/Charisma
        // sanken trotz hoeherem Rezeptanteil). Der gemeinsame Befund: TECHNIK/WENDIGKEIT
        // wirken ueber den Schnitt ZWEIER Laeufer und nur an ihren eigenen ein bis zwei von
        // fuenf Wechseln/Kurven — eine strukturelle Verduennung, die keine Rezept- oder
        // Nenner-Umschichtung innerhalb der bestehenden Kanaele auflösen kann; eine echte
        // Schliessung auf <=25 braucht entweder eine groessere Mechanik-Aenderung (ausserhalb
        // dieser Klasse-A-Runde) oder eine eigene Messung der WECHSEL_*/KURVE_*-Konstanten
        // (als "PLATZHALTER" markiert, s. oben), die diese Runde nicht mehr geschafft hat.
        //
        // Eigenes `if`, nicht `art.mengeAusEignung` selbst (das bleibt allein Takeshi/
        // Climbing vorbehalten) — Spurt/Zeitfahren/Climbing/Takeshi bleiben dadurch
        // unberuehrt, bit-identisch bestaetigt (`miss-alle-disziplinen.mjs 24 spurt
        // time-trial takeshis-castle climbing` vor/nach, s. PR-Beschreibung).
        const ks=Object.keys(w); const m=ks.reduce((s,k)=>s+w[k],0)/ks.length;
        const f=m>0?eigW/m:1;
        for(const k in w)w[k]=Math.round(Math.max(1,Math.min(100,w[k]*f)));
      }
      // TAKESHI: MENGE AUS DER EIGNUNG, MIT DEM MITTEL DER SIEBEN — eigenes Gate
      // `mengeAusEignung`, NICHT `art.staffel` (das bleibt allein der Staffel und ihrer
      // Tempoformel vorbehalten, damit diese Aenderung Staffel/Spurt/Zeitfahren/Klettern
      // bit-identisch laesst). Anders als bei der Staffel ist bei Takeshi die Falle so
      // entscheidend wie das Tempo (T1b mit dem Tempo-Mix verzerrte die anderen fuenf
      // Sub-Skills, rho 0,608 statt 0,689) — deshalb hier das Mittel aller sieben
      // Sub-Skills statt des Tempo-Mixes. Uebertragen aus
      // docs/design/staffel-offene-fragen-plus-takeshis-castle-05-09.md, Teil 3.3, Schritt 2
      // (T1a), zusammen mit den nachgezogenen Budgets (T1f) im BAHN_ART-Block.
      if(art.mengeAusEignung){
        const eigW=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d);
        const ks=Object.keys(w); const m=ks.reduce((s,k)=>s+w[k],0)/ks.length;   // Mittel der sieben, nicht der Tempo-Mix
        const f=m>0?eigW/m:1;
        for(const k in w)w[k]=Math.round(Math.max(1,Math.min(100,w[k]*f)));
      }
      const P=BA().plaene, JS=BA().planJeSlot;
      const planId=(sl&&JS[sl])||Object.keys(P)[1]||Object.keys(P)[0];
      const L={id:id++,n:p.n,seite,bahn,...w,
        groesse:p.groesse??null,
        // ZWEI KOPPLUNGEN, BEIDE VERTRETBAR — aber sie sind verschieden, und das sollte
        // niemand fuer ein Versehen halten. In der Arena setzt aufEignung() die MENGE der
        // Kampfwerte auf die Eignung; die Rezepte geben nur die Form. Auf der Bahn geben
        // die Rezepte Form UND Menge, und die Eignung steht hier nur zur Anzeige.
        //
        // Das ist kein Fehler: die Eignung ist selbst eine gewichtete Summe derselben
        // Attribute. Wer sie auf der Bahn zusaetzlich anlegte, zaehlte sie doppelt.
        // Die Folge ist trotzdem eine Frage an Chris: auf der Bahn entscheidet damit
        // NICHT der Disziplinrang, sondern nur die Attribute, aus denen er entsteht. Zwei
        // Laeufer mit gleichen Attributen laufen gleich schnell, auch wenn der eine im
        // Spurt auf Rang 6 und der andere auf Rang 20 steht.
        // DIESELBE LUECKE WIE IM FELDSPIEL UND AUF DER BUEHNE, hier nie geschlossen —
        // und auf der Bahn hat sie am meisten angerichtet. `p.d` haelt genau ZWEI
        // Disziplinwerte vorberechnet: "tdm" und "spurt". Fuer die anderen drei Bahnen
        // (Staffel, Zeitfahren, Klettern) und fuer Takeshi fiel der Basiswert damit auf
        // 0 zurueck, und `eig` bestand nur noch aus Slot- und Formzuschlaegen.
        //
        // NACHGEMESSEN, nicht vermutet: in der Staffel lagen die Eignungswerte zwischen
        // -8,4 und +11,8 statt zwischen 40 und 70. Die Rangtreue mass damit den
        // Formkarten-Zufall gegen die Rennzeit und las rho -0,038 — statistisch null.
        // Und es erklaert, warum ausgerechnet Spurt als einzige Bahn bestand: es ist die
        // einzige, deren Disziplinwert vorberechnet vorliegt.
        //
        // gewichtet(p.a, BASIS_JE_DISC[...]) ist dieselbe Formel, mit der p.d.tdm
        // ueberhaupt erst entstanden ist — hier live nachgerechnet statt vorgebacken,
        // Zeichen fuer Zeichen wie in bauFeldspiel und bauBuehne. Das VERHALTEN der
        // Rennen aendert sich dadurch nicht: die Laufwerte kommen aus dem Rezept (R2),
        // nicht aus `eig`.
        // MUTATOR ORGANISCH (29.09.): `eig` traegt den Tagesbonus mit (wie eigHebung), die
        // Rangtreue-Sonde misst aber gegen `eigOhneMutator` — der Mutator soll absichtlich
        // von der Eignung abweichen, und genau diese Abweichung soll die Abnahme sehen.
        eig:(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d)+eigMutator(p,d),
        eigOhneMutator:(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engP+breitP+eigHebung(p,d),
        mutatorTreffer:mutatorTreffer(p),
        // BALANCE/HOECHSTMARKE (Climbing-Neubau PR 2): harmlose Init-Felder fuer JEDE Bahn
        // — nur Climbing liest/schreibt sie in stepSpurt weiter (`BA().balanceSteigungGrad`/
        // `BA().climbing`), jede andere Bahn traegt sie nur ungenutzt mit.
        pos:0, hoch:0, balance:1, umgesetzt:0, abgerutscht:0, rastCount:0,
        v:0, stolper:0, huerde:0, kraft:0, tackleCd:0, ziel:null,
        plan:planId, ...P[planId],
        // Bahn als Kommazahl: der Wechsel laeuft ueber mehrere Zehntel, statt zu springen.
        bahnZ:bahn, wechselCd:0, wechsel:0,
        reserve:0, reserveMax:0, leer:false, imSchatten:false, schattenS:0, spitzeS:0,
        pers:persOf[p.n]||"duellant", getackelt:0, tackles:0, gestolpert:0, fertig:null,
        // Chaos/Outsmart (Takeshi's Castle): ausgewichene Rempler, Gedraenge-Stopps und
        // die dabei verlorene Zeit. Auf jeder anderen Bahn bleiben sie 0.
        ausgewichen:0, gedraengt:0, gedraengeZeit:0,
        // STAFFEL, WAS EINEN EINZELNEN MESSBAR MACHT. `etappenZeit` ist die Zeit fuer den
        // EIGENEN Abschnitt, `wechselKonto` die Bilanz aus allen Uebergaben, an denen er
        // beteiligt war (abgebend wie annehmend). Ausserhalb der Staffel bleiben beide
        // null und werden nie gelesen.
        etappenZeit:null, wechselKonto:0, wechselN:0, wechselVerlust:0};
      L.reserveMax=KRAFT_VON(L); L.reserve=L.reserveMax;
      kontaktSpielerMap.set(L,p); kontaktLetzteBahn.push(L);   // Kontakt-Schicht (Schritt 0): p fuer kontaktProfilEinheit(), ohne Feld am Laeufer
      L.nervenMax=L.STEHEN*2.2; L.nerven=L.nervenMax;
      // STAFFEL: jeder bekommt seinen Abschnitt und wartet dort. Nur der Startlaeufer ist
      // von Anfang an unterwegs; die uebrigen stehen sichtbar in ihrer Wechselzone, was
      // genau das ist, was man bei einer Staffel sieht.
      if(art.staffel){
        const nb=staffelBeine[seite];   // s. `staffelBeine` oben — die echte Beinzahl DIESER Seite
        L.bein=idx; L.beinVon=idx/nb; L.beinBis=(idx+1)/nb;
        L.pos=L.beinVon; L.aktiv=(idx===0); L.bahn=seite; L.bahnZ=seite; L.startT=0;
        L.beineGesamt=nb;
        // UNTERBESETZT (s. `staffelBeinZiel` oben): Laeufer idx laeuft die Beine idx, idx+m,
        // idx+2m, ... Nur dann bekommt er die Liste; bei voller Besetzung bleibt sie weg, und
        // jede Stelle in stepSpurt/tempoVon rechnet wie vorher.
        const m=seitenListen[seite].length;
        if(m<nb){
          L.beineListe=[]; for(let b=idx;b<nb;b+=m)L.beineListe.push(b);
          L.beineIdx=0; L.beineFertig=0; L.wechselVerlustBisher=0; L.zusatzZeiten=[];
        }
        // STAFFEL O7 "EINGESPIELTE PAARE": der Paar-Bonus des NEHMERS aus der Aufstellung (s.
        // Parser bei echterKader.aufstellung). Ohne die Felder bekommt der Laeufer keines der
        // drei — staffelPaarVon() im WECHSEL-Block liefert dann null, die Formel ist die alte.
        const pl=place[p.n];
        if(pl&&pl.d===d&&pl.wechselPaarBonus>0&&pl.wechselPaarGeber){
          L.wechselPaarBonus=pl.wechselPaarBonus; L.wechselPaarGeber=pl.wechselPaarGeber;
          L.wechselPaarEingespielt=!!pl.wechselPaarEingespielt;
        }
      }
      // PLAN NACH PUSTE erst HIER (Review S2, 17.11.): die Selbsteinschaetzung braucht die echte
      // Beinzahl `L.beineGesamt`, die erst der Staffel-Block oben setzt. Vorher stand der Aufruf
      // vor diesem Block und las immer `A.jeSeite` (6) -- bei k = 4 lag die Quote um den Faktor 4/6
      // zu tief. Zwischen alter und neuer Stelle liest nichts den Plan; im Duell (nb = 6) bleibt
      // alles Zeichen fuer Zeichen gleich.
      if(art.rundePuste)staffelPlanNachPuste(L);
      // GESTAFFELTER START (Zeitfahren, K5): gated hinter `startAbstand`, das nur
      // Time-Trial setzt — jede andere Bahn bleibt bei `startT` unveraendert (undefined,
      // liest sich ueberall als 0).
      //
      // STARTFOLGE JETZT IM WECHSEL STATT SEITENWEISE (Chris' Fund 13.09., woertlich: "es
      // wird sich nur mit gleichbleibender geschwindikeit bewegt also gewinnt der der am
      // anfang vorne ist auch auf jeden fall"). Bisher stand hier `L.id`, und `id` wird
      // seitenweise vergeben (erst `mine.forEach`, dann `gegen.forEach`, s. unten) — die
      // GESAMTE Heimseite fuhr also vor der gesamten Gastseite los (startT 0,0-4,0 gegen
      // 4,8-8,8). Auf dem Bildschirm lagen damit ueber fast das ganze Rennen sechs
      // Heimfahrer vorn und sechs Gastfahrer hinten, ohne dass das irgendetwas ueber
      // Tempo gesagt haette. Nachgemessen (scripts/probe-zeitfahren-anzeige.mjs, vor
      // dieser PR): die ersten vier Plaetze auf dem Bild waren ueber das ganze Rennen
      // Draco/Lava Golem/Krolach/Johanna — alle vier Heimseite, alle vier
      // Startnummern 1-4 — waehrend der spaetere Sieger Tidesprinter (Startnummer 9) dort
      // nie auftauchte. Genau Chris' "vorhin beim laufen war er optisch aber nur 4.".
      //
      // `idx*2+seite` staffelt im Wechsel (Heim 0, Gast 1, Heim 2, ...), wie es ein
      // echtes Zeitfahren mit zwei Mannschaften auch setzen wuerde. Der Startabstand
      // selbst (0,8 s) und die Gesamtdauer bleiben unveraendert.
      //
      // DIES IST DIE EINZIGE ZEILE DIESER PR, DIE DIE SIMULATION BERUEHRT — alles andere
      // ist Anzeige. Deshalb hier die Messung im Klartext, statt sie zu behaupten:
      //
      //   nur die Anzeige-Aenderungen, Startfolge unveraendert  0,828 / 0,832 (Spannw. 0,087)
      //   mit dieser Zeile (Startfolge im Wechsel)              0,825 / 0,825 (Spannw. 0,082)
      //
      // Die Rennen sind untereinander unabhaengig (`schatten:false, tackle:false` —
      // vordermann() liefert sofort null, kein Bahnwechsel, und waehrend eines Zeitfahrens
      // faellt ueberhaupt kein rr()-Aufruf an), und gewertet wird `bahnZeit()` = eigene
      // Laufzeit, nicht die Zieluhrzeit. Die Startfolge kann die Rangordnung deshalb
      // ANALYTISCH nicht verschieben; was bleibt, ist die Tick-Quantisierung am
      // Startgatter: eine um einen Tick (1/60 s) verschobene Startfreigabe aendert eine
      // Zehn-Sekunden-Zeit um 0,17 % und kippt damit gelegentlich ein enges Paar. Die
      // 0,003 liegen weit INNERHALB der Kader-Spannweite von 0,082 und sind nach der Regel
      // aus docs/design/messgrundlage-kaderfest.md von null nicht zu unterscheiden.
      // Wer trotzdem Ziffern-Identitaet will, ersetzt `(idx*2+seite)` wieder durch `L.id`
      // — dann steht wieder die gesamte Heimseite vor der gesamten Gastseite, mit der
      // Optik, die Chris gemeldet hat.
      //
      // E5 UEBERHOLT DIESE ZEILE (Chris, 14.10., docs/design/fable-konzept-chris-feedback-13-10.md
      // Abschnitt 9, woertlich: "ja favorit zuletzt -> fahrer aus den teams abwechselnd"). Die
      // Zuweisung je Laeufer braucht die EIGNUNG aller zwoelf, die erst nach beiden forEach-
      // Durchlaeufen vollstaendig in LAEUFER steht — deshalb hier nur ein Platzhalter (Reihenfolge
      // wie bisher, nur eine Zwischenstufe) und die eigentliche Umkehr im Block direkt nach
      // `gegen.forEach` unten ("E5 — STARTFOLGE 'FAVORIT ZULETZT, TEAMS IM WECHSEL'"), der jedes
      // `L.startT` hier noch einmal ueberschreibt.
      if(art.startAbstand)L.startT=(idx*seitenN+seite)*(art.zeitfahren?bahnZfStrecke.startAbstand:art.startAbstand);
      // TAGESFORM (Zeitfahren, K5, Recherche Abschnitt 3.6): EINMAL je Laeufer gezogen,
      // nicht je Tick — sonst waere es kein "Tagesform"-Rauschen, sondern ein zufaelliges
      // Zittern ueber das ganze Rennen. Gated hinter `art.tagesform`; ohne das Feld bleibt
      // `u.formTag` undefined und tempoVon() liest `(u.formTag||1)` als 1.
      if(art.tagesform)L.formTag=1+(rr()-0.5)*2*art.tagesform;
      LAEUFER.push(L);
    };
    // Bahn i*N+s: die Teams liegen im Wechsel nebeneinander. Fuer N=2 genau die alten zwei
    // Zeilen (Heim i*2, Gast i*2+1, erst alle Heim-, dann alle Gastlaeufer).
    seitenListen.forEach((liste,s)=>liste.forEach((p,i)=>setz(p,s,i*seitenN+s,s>0,i)));
    // E5 — STARTFOLGE "FAVORIT ZULETZT, TEAMS IM WECHSEL" (Chris, 14.10.,
    // docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 9, Frage E5, woertlich:
    // "ja favorit zuletzt -> fahrer aus den teams abwechselnd"). Das dreht die bisherige
    // Reihenfolge um — bisher startete der staerkste Fahrer je Team ZUERST (Platzhalter-Zeile
    // oben, `idx*2+seite` mit idx=Rang je Team, 0=bester) —, ohne das eine echte Antwort auf J1
    // (`docs/design/time-trial-nachtkonzept-03-10.md` Abschnitt 3.2) zu sein: Chris lehnte J1 am
    // 04.10. ab ("So lassen"), die Frage wurde fuer 5a (echtes Einzelzeitfahren) am 13.10. neu
    // gestellt und heute mit Ja plus einer Ergaenzung beantwortet, die J1 so nicht vorschlug
    // (dort: "Seitenwechsel wird aufgegeben, weil die Sortierung ueber beide Teams laeuft") —
    // Chris will die Teams dabei WEITER im Wechsel sehen, nicht einen reinen Gesamt-Sort.
    //
    // Begruendung aus der Empfehlung zu E5: "Ohne J1 ist ein echtes Einzelzeitfahren nach dem
    // ersten Zieleinlauf entschieden (Hot-Seat-Wechsel Median 0)" — der zuerst gestartete
    // Fahrer ist meist der Favorit und faehrt gegen eine Zeit, die noch niemand gesetzt hat;
    // danach verlieren alle anderen nur noch. Jetzt faehrt der GESAMT-FAVORIT (hoechste `eig`
    // ueber BEIDE Teams) als Letzter — gegen eine Bestzeit, die bereits auf der Tafel steht.
    //
    // ALGORITHMUS. (1) Favorit = Laeufer mit der hoechsten `eig` ueber das ganze Feld, er bekommt
    // IMMER den letzten Startplatz. (2) Die uebrigen werden je Team aufsteigend nach `eig`
    // sortiert (schwaechster zuerst) und dann im Teamwechsel zusammengefuehrt — abwechselnd das
    // naechste (schwaechste verbleibende) Mitglied des Teams, das NICHT zuletzt an der Reihe war;
    // ist dieses Team leer, bleibt nur das andere (kann bei ungleich grossen Aufstellungen
    // vorkommen, s. `gastGesetzt`/`gesetzt` oben) — dann eben zwei Starts desselben Teams
    // hintereinander, nicht vermeidbar. Mit den hier ueblichen 6 gegen 6 ist das irrelevant: die
    // Abwechslung ist lueckenlos, und weil dem Favoriten vorher genau ein Startplatz (der letzte)
    // entzogen wurde, bleiben in seinem Team nach dem Merge-Schritt eines WENIGER Namen als im
    // anderen — der letzte Platz VOR dem Favoriten faellt dadurch immer dem ANDEREN Team zu, nie
    // demselben Team zweimal in Folge am Ende.
    //
    // REINE STARTREIHENFOLGE, KEINE SIMULATIONSAENDERUNG (wie beim letzten Startfolge-Umbau
    // 13.09., s. Kommentar am Platzhalter oben): `L.startT` ist nur der Zeitpunkt, ab dem ein
    // Laeufer von der Rampe darf; gewertet wird `bahnZeit()` = `u.fertig-u.startT`, die GEFAHRENE
    // Zeit. Kein Fahrer liest einen anderen (`schatten:false, tackle:false` bei Time-Trial, s.
    // `vordermann()`), `formTag` wird oben in fester Reihenfolge gezogen, unabhaengig von
    // `startT` — wer welchen der zwoelf exakten Werte `0, startAbstand, 2*startAbstand, ...`
    // bekommt, aendert an dessen eigener Physik nichts. Es bleibt nur dieselbe
    // Tick-Quantisierung am Startgatter, die der letzte Startfolge-Umbau schon auf 0,003
    // (innerhalb der Kader-Spannweite) bezifferte — hier mit `miss-alle-disziplinen.mjs 24
    // time-trial` vor/nach erneut nachgemessen, s. PR-Beschreibung.
    if(art.startAbstand&&LAEUFER.length){
      const favorit=LAEUFER.reduce((a,b)=>b.eig>a.eig?b:a);
      const rest=LAEUFER.filter(u=>u!==favorit);
      const jeTeam=new Map();
      for(const u of rest){
        if(!jeTeam.has(u.seite))jeTeam.set(u.seite,[]);
        jeTeam.get(u.seite).push(u);
      }
      for(const liste of jeTeam.values())liste.sort((a,b)=>a.eig-b.eig);   // je Team schwach->stark
      const teams=[...jeTeam.keys()];
      const reihenfolge=[]; let letztesTeam=null;
      while(reihenfolge.length<rest.length){
        let kandidaten=teams.filter(t=>jeTeam.get(t).length&&t!==letztesTeam);
        if(!kandidaten.length)kandidaten=teams.filter(t=>jeTeam.get(t).length);
        let bestT=kandidaten[0];
        for(const t of kandidaten)if(jeTeam.get(t)[0].eig<jeTeam.get(bestT)[0].eig)bestT=t;
        reihenfolge.push(jeTeam.get(bestT).shift());
        letztesTeam=bestT;
      }
      reihenfolge.push(favorit);
      const abstand=art.zeitfahren?bahnZfStrecke.startAbstand:art.startAbstand;
      reihenfolge.forEach((u,i)=>{u.startT=i*abstand;});
    }
    // STAFFEL "MARKE UND ZUG" (B3 Stufe 1): Haltungen erst NACH dem Aufbau beider Seiten,
    // weil die Marke vom Paar (Geber = Bein davor) abhaengt. Nur bei eingeschaltetem
    // QA-Schalter — sonst traegt kein Laeufer `haltung`/`marke`, s. Kopfkommentar dort.
    if(art.staffel&&staffelMarkeZug.aktiv)staffelHaltungenSetzen();
    // STAFFEL O7 MESS-SONDE: nur bei eingeschaltetem Schalter (Standard null) — s. dort.
    if(art.staffel&&staffelPaarSonde)staffelPaarSondeSetzen();
    // SPURT "DIE SAEULE MUSS LAUFEN" (S-N1/S-N2): Joker-Station und Kriechfaktor je Laeufer,
    // nur bei eingeschaltetem QA-Schalter — sonst traegt kein Laeufer jokerIdx/kriechK.
    if(art.spurt&&spurtSaeule.aktiv)spurtSaeuleSetzen();
    // ZEITFAHREN-FOKUS: die Kamera startet auf dem ersten Fahrer der Startrampe, nicht auf
    // "niemand" — sonst zeigt das erste Bild eines Zeitfahrens die Feldansicht, obwohl nur
    // einer unterwegs ist.
    if(art.startAbstand&&LAEUFER.length)
      bahnFokus=[...LAEUFER].sort((a,b)=>(a.startT||0)-(b.startT||0))[0].id;
    // DIE HATZ (Format-Fundament, 08.11.): NUR fuer Spurt (`art.spurt`) und nur, wenn
    // explizit angefordert (BAHN_FLAGS.spurtFormat, s. dort) -- ohne das Flag bleibt
    // `bahnHatzAktiv` false und bauSpurt() endet hier bit-identisch zu vorher. `art.spurt`
    // statt `d==="spurt"`, dasselbe Gate wie bei spurtSaeuleSetzen() direkt darueber.
    const spurtFmt=art.spurt?spurtFormatWaehlen(saat):"klassisch";
    if(art.spurt)spurtFormatAktuell=spurtFmt;
    bahnHatzAktiv=!!(art.spurt&&spurtFmt==="hatz");
    HATZ_WELLEN=null;
    if(bahnHatzAktiv)baueHatz();
    // HYROX-STATIONEN (Format 3, 08.11., s. Hook-Punkt-Liste in
    // docs/design/spurt-format-die-hatz-08-11.md Abschnitt 7 und
    // docs/design/spurt-format-hyrox-stationen-08-11.md): derselbe Schalter, derselbe
    // Hook-Punkt wie bahnHatzAktiv direkt darueber -- NUR fuer Spurt (`art.spurt`), NUR
    // explizit angefordert. Ohne das Flag bleibt `bahnHyroxAktiv` false und bauSpurt()
    // endet bit-identisch zu vorher (s. scripts/pruefe-wertung-fingerabdruck.mjs).
    bahnHyroxAktiv=!!(art.spurt&&spurtFmt==="hyrox");
    HYROX_STATIONEN=null;
    if(bahnHyroxAktiv)baueHyroxStationen();
    // CLIMBING-FORMAT "CANYON" (live seit 18.11.): nur Climbing; welches Format, sagt climbingFormatWaehlen().
    // Im Format "standard" bleibt `bahnCanyonAktiv` false und bauSpurt() endet hier bit-identisch zum Stand vor
    // dem Canyon-Bau (Fingerabdruck-Zeilen `spiele climbing/standard`).
    bahnCanyonAktiv=!!(art.climbing&&climbingFormatWaehlen()==="canyon");
    bahnCanyonLang=bahnCanyonAktiv&&canyonRouteWaehlen()==="lang";
    CANYON=null;
    if(bahnCanyonAktiv)baueCanyon();
  }

  // Wie schnell einer GERADE laeuft. Antritt traegt die ersten Sekunden, danach uebernimmt
  // das Endtempo; Stehvermoegen bestimmt, wie viel davon bis zum Ziel uebrig bleibt.
  // WINDSCHATTEN. Wer dicht hinter einem anderen laeuft — hoechstens zwei Zehntel der
  // Strecke zurueck, hoechstens eine Bahn daneben —, laeuft im Sog: etwas schneller und
  // vor allem SPARSAMER. Das ist der Kern des Rennens: vorn laufen kostet, hinten haengen
  // spart, und irgendwann muss man trotzdem vorbei.
  const SCHATTEN_ABSTAND=0.062, SCHATTEN_TEMPO=1.045, SCHATTEN_SPAREN=0.66;
  function vordermann(u){
    // Kein Windschatten im Zeitfahren und an der Wand: dort faehrt/klettert jeder fuer
    // sich, und ein Sog waere geschenkte Zeit, die die Disziplin nicht kennt.
    if(!BA().schatten)return null;
    let best=null, bestD=9;
    for(const o of LAEUFER){
      if(o===u||o.fertig!=null)continue;
      // WER STEHT, SPENDET KEINEN WINDSCHATTEN (Fable-Fund, Bahn-Recherche). Diese
      // Pruefung fehlte, und in der Staffel richtet das echten Schaden an: die wartenden
      // Laeufer stehen sichtbar in ihrer Wechselzone auf der Strecke, und `vordermann`
      // hat sie als Sogquelle gezaehlt. Nachgemessen hingen die Beine zwei bis fuenf 35
      // bis 40 % ihrer Zeit im Sog eines STEHENDEN Mannes, Bein sechs (vor dem niemand
      // mehr wartet) exakt 0 % — der Windschatten war also gar kein Rennelement, sondern
      // eine Praemie darauf, welchen Abschnitt man zugeteilt bekam. Laeufer auf Bein
      // fuenf wechselten sogar die Bahn, um an dem Stehenden vorbeizukommen.
      //
      // Ausserhalb der Staffel ist `aktiv` nie gesetzt und die Zeile wirkungslos.
      if(BA().staffel&&o.aktiv===false)continue;
      const d=o.pos-u.pos;
      if(d<=0.004||d>SCHATTEN_ABSTAND)continue;
      if(Math.abs(o.bahnZ-u.bahnZ)>1.05)continue;
      if(d<bestD){bestD=d;best=o;}
    }
    return best;
  }

  // ============================ DIE KURVE ============================
  // Chris' Auftrag woertlich: "dann support stats bei der staffel zb in
  // kurvengeschwindigkeit oder staffelstab uebergabe ueberleiten damit es nicht nur der
  // reine speed ist".
  //
  // WARUM DAS DIE STAFFEL BRAUCHT. Bis hierher war WENDIGKEIT in der Staffel praktisch
  // arbeitslos: zwei Bahnen, keine freie Spur, keine Huerden. Sie wirkte an genau EINER
  // Stelle — beim Aufraeumen nach einer verpatzten Uebergabe, also nur dann, wenn schon
  // etwas schiefgegangen war. Ein Wert, der nur im Schadensfall zaehlt, ist im Boxscore
  // unsichtbar.
  //
  // Jetzt hat jeder Abschnitt eine Kurve, und wer sie traegt, verliert dort weniger
  // Tempo. Das ist keine erfundene Regel: eine 4x400-Staffel laeuft ueberwiegend in der
  // Kurve, und der Unterschied zwischen einem guten und einem schlechten Kurvenlaeufer
  // ist eine der wenigen Groessen, die im Staffellauf ueberhaupt neben der reinen
  // Schnelligkeit steht.
  //
  // KURVE_ANTEIL sagt, welcher Teil eines Abschnitts Kurve ist; die Zahlen darunter, wie
  // viel Tempo sie kostet und wie viel davon Bahnarbeit zurueckholt. Alle drei sind
  // PLATZHALTER, bis die Bahn-Recherche eigene Zahlen liefert — sie stehen hier als
  // Struktur, nicht als eingemessene Groesse.
  // UEBERGABE. Der Zeitverlust im Wechsel, stufenlos aus dem Koennen beider Beteiligten.
  // Real trennt einen guten von einem mittelmaessigen Wechsel ungefaehr eine Zehntel-
  // sekunde; ein echter Patzer kostet ein Vielfaches davon. Alle fuenf Zahlen sind
  // PLATZHALTER, bis die Bahn-Recherche eigene liefert.
  const WECHSEL_MAX=0.42;          // Verlust bei Koennen 0
  const WECHSEL_K=0.0036;          // wieviel je Punkt Koennen zurueckkommt
  const WECHSEL_MIN=0.04;          // schneller als das geht kein Wechsel
  // K3 (staffel-modellierung-recherche-05-09.md, Teil 3.3): halbiert. 0,22 traf real
  // ~9% der Wechsel als Patzer; real fallen ~21% der Teams je Rennen aus (~4,5-4,6% je
  // Wechsel bei fuenf Wechseln) — 0,11 liegt in dieser Groessenordnung. Gemessen (E2b+PATZ):
  // rho je Spiel 0,906, kostet nichts an anderer Stelle.
  const WECHSEL_PATZER=0.11;       // Grundchance auf einen echten Patzer
  const WECHSEL_PATZER_K=0.0020;   // wieviel Koennen sie senkt
  const WECHSEL_ROBUST_K=0.0012;   // wieviel Verlaesslichkeit die Patzerchance senkt
  // ============ DIE UEBERGABE BEKOMMT EINE AUSFUEHRUNG (13.09.) ============
  // Chris, woertlich, nach dem ersten Live-Rennen: "und auch hier gilt spieler sollen ggf.
  // mal aufholen koennen usw und momentan ist es schon sehr sehr statiscch".
  //
  // NACHGEMESSEN, und er hat noch untertrieben. Ueber 200 Rennen mit 200 verschiedenen
  // Saaten (Sonde: Fuehrung an jeder der sechs Beingrenzen aus `etappenZeit` und
  // `wechselKonto` rekonstruiert):
  //
  //   * Die Wechselverluste waren ZEICHENGLEICH IDENTISCH ueber alle Saaten hinweg —
  //     Seite 0 bekam in JEDEM Rennen 0.166 / 0.278 / 0.332 / 0.254 / 0.260 Sim-Sekunden.
  //   * Fuehrungswechsel: in 100 % der Rennen exakt einer, immer an derselben Stelle.
  //     Wer nach Bein 1 fuehrte, gewann in 0,0 % der Rennen — nicht, weil es spannend
  //     waere, sondern weil ES IMMER DASSELBE RENNEN WAR.
  //   * Zielabstand: Median 1,05 Sim-s von 10,5, also zehn Prozent. Nie ein Fotofinish.
  //
  // ZWEI URSACHEN, beide hier:
  //
  //  1. `verlust` war eine REINE FUNKTION von TECHNIK. max(MIN, MAX - koennen*K) hat
  //     keinen Zufallsanteil. Zwei feste Kader ergaben damit fuenf feste Zahlen.
  //  2. Der Patzer, der das auffangen sollte, feuerte praktisch nie. Seine Chance ist
  //     max(0.01, 0.11 - koennen*0.0020 - verlaesslich*0.0012); bei den ueblichen Werten
  //     (koennen und verlaesslich je 40-55) wird der Ausdruck NEGATIV und faellt auf den
  //     Boden 0,01. Der Kommentar an WECHSEL_PATZER oben zielte auf 4,5-4,6 % je Wechsel
  //     — angekommen sind 1 %, weil der Boden die eigentliche Zahl ueberschrieb.
  //
  // WAS ECHTE STAFFELN SPANNEND MACHT, ist genau das, was hier fehlte: die AUSFUEHRUNG
  // der Uebergabe schwankt von Lauf zu Lauf, auch bei denselben zwei Laeufern. Der
  // Abnehmende startet auf seine Marke und muss auf Hoechsttempo sein, wenn der Stab
  // kommt; passt das Timing in der 30-m-Zone nicht, kostet es Zehntel, ohne dass jemand
  // etwas falsch gemacht haette (World Athletics, 30-m-Wechselzone seit 2018). Genau das
  // — und NICHT irgendein erfundener Zusatzmechanismus — kommt jetzt dazu:
  //
  //   verlust = Grundwert(TECHNIK) + Ausfuehrungsstreuung + ggf. Patzer
  //
  // Die Streuung ist DREIECKSFOERMIG ((rr()+rr())-1 statt 2*rr()-1): kleine Abweichungen
  // sind haeufig, grosse selten — dieselbe Form, die eine echte Uebergabe hat. Ihre
  // BREITE sinkt mit dem Koennen, gute Paare liefern also verlaesslicher ab. Damit bleibt
  // die Rangtreue am Koennen haengen und nicht am Wurf.
  //
  // WIE BREIT, NACHGEMESSEN STATT GERATEN. Ein erster Anlauf mit 0,24/0,0022/0,06 kostete
  // an Rangtreue NICHTS (rho je Spiel 0,915 -> 0,918, bei einer Kader-Spannweite von
  // 0,099 — also nicht von Null unterscheidbar), bewegte aber auch nur wenig: die Zahl
  // VERSCHIEDENER Rennausgaenge stieg von 27 auf 60 je 200 Saaten. Weil die Rangtreue so
  // viel Luft hat (Schranke 0,80, gemessen 0,92), ist die Streuung danach fast verdoppelt
  // worden — die Messung unten in der PR-Beschreibung zeigt, was das bringt und was es
  // kostet. Mehr geht bewusst nicht: die Uebergabe soll ein Wettkampf sein, kein Wuerfeln.
  const WECHSEL_STREU_MAX=0.40;    // Streubreite bei Koennen 0 (Sim-Sekunden, +/-)
  const WECHSEL_STREU_K=0.0035;    // wieviel Koennen sie einengt
  const WECHSEL_STREU_MIN=0.10;    // enger wird auch ein Weltklasse-Paar nicht
  // PATZERBODEN statt 0,01: die Zahl, die der Kommentar an WECHSEL_PATZER immer gemeint
  // hat (4,5 % je Wechsel, real ~21 % der Teams je Rennen). Bei zehn Uebergaben je Rennen
  // sieht damit rund ein Drittel der Rennen einen echten Patzer statt einem von zehn.
  const WECHSEL_PATZER_MIN=0.045;
  // ...UND ER KOSTET WENIGER. 0,9 Sim-s waren 13 reale Sekunden auf ein Rennen von 154 —
  // 8,6 % der Gesamtzeit. Ein wirklich verpatzter Wechsel kostet real eher 0,5 bis 1,0 s
  // auf 38 s eines 4x100, also 1,3 bis 2,6 %. 0,34 Sim-s sind 5 reale Sekunden = 3,2 %,
  // in derselben Groessenordnung. Der Patzer wird damit HAEUFIGER UND KLEINER — er
  // entscheidet ein enges Rennen, statt es als seltener Totalausfall zu erschlagen.
  const WECHSEL_PATZER_KOSTEN=0.34;
  const SPITZE_ZUG=0.0038;         // wieviel WUCHT die Fuehrungsarbeit verbilligt (Staffel)
  // =====================================================================================
  // STAFFEL "MARKE UND ZUG" — Paket O2 (docs/design/staffel-nachtkonzept-03-10.md, Chris'
  // Freigabe "Ja, O2", Traeger 0,5*WUCHT+0,5*TECHNIK, FLIEG_MAX 0,24). Klasse B.
  //
  // HINTER EINEM SCHALTER, STANDARD AUS (Muster `sandsackVorschauAktiv`, Gewichtheben-
  // Sandsack-Finale): `staffelMarkeZug.aktiv` setzt ausschliesslich der QA-Einstieg
  // window.__arena.staffelMarkeZug(). Solange er aus ist, bekommt kein Laeufer `u.haltung`/
  // `u.marke` (staffelHaltungenSetzen() laeuft nicht), und JEDE neue Zeile unten haengt an
  // genau diesen beiden Feldern — tempoVon() multipliziert mit exakt 1, der Wechselzweig
  // laeuft Zeichen fuer Zeichen den alten Weg, kein zusaetzlicher rr()-Zug. Der
  // Isolationsnachweis ist dadurch strukturell, nicht nur gemessen.
  //
  // EINE HALTUNG JE LAEUFER, ZWEI STELLEN (Konzept 3.1): im WECHSEL ist sie die Anlaufmarke
  // des Nehmers (`u.marke`, B1), auf dem BEIN das Tempo (`u.haltung`, B2). Beide sind eigene
  // Felder, weil die Persoenlichkeitstabelle (B3, Konzept 3.4) sie je Persoenlichkeit
  // getrennt setzt (ein Bollwerk laeuft Normal, sichert aber die Uebergabe ab).
  //
  // B1 MARKE: Gewinn/Streuung/Patzer-Multiplikatoren aus Konzept 3.2 (Opus 26.09.).
  const STAFFEL_MARKE={
    absichern:{g:0.6, s:0.7, p:0.5, label:"kurze Marke"},
    normal:   {g:1.0, s:1.0, p:1.0, label:"normale Marke"},
    angreifen:{g:1.4, s:1.3, p:2.0, label:"weite Marke"}
  };
  // B2 ZUG: +5 % bis 45 % des Beins, danach ein linearer Fade, den der Traeger
  // (0,5*WUCHT+0,5*TECHNIK, "Zug und Uebersicht") abfedert; Boden 0,80. Absichern laeuft
  // gleichmaessig 1,2 % unter Normal (Konzept 3.3).
  //
  // ZUG_FADE IST AM MOTOR KALIBRIERT, NICHT AUS DEM KONZEPT UEBERNOMMEN. Das Konzept nennt
  // 0,00004 und verspricht damit einen Break-even bei traeger ~65. Nachgerechnet traegt das
  // nicht: bei 0,00004 liegt der Break-even (Angriff gleich schnell wie Normal) unter
  // traeger 30 — der Angriff waere fuer fast jeden Kaderlaeufer ein Gewinn, also genau der
  // "Knopf, der immer besser ist" (Designregel 3), nur umgekehrt zu Konzept 5.2. Der Motor
  // misst die Beinzeit mit echter Ermuedung (`mued` faellt bei STEHEN 50 schon ab ~60 % des
  // Beins auf den Boden 0,60), dadurch wiegt die zweite Beinhaelfte zeitlich doppelt. Der
  // Wert unten ist mit window.__arena.staffelZugProbe() auf den Kaderprofilen der
  // Kaderfamilie (480 Beine, n=8 je Paarung) so gesetzt, dass der Break-even bei traeger
  // 62,9 liegt (Kalibrierziel 5.2, "60-65"): ab traeger 65 traegt der Angriff in 100 % der
  // Beine (+11 bis +41 ms), unter 55 in 0 % (-24 bis -115 ms). 0,00009 lag bei 71,6.
  // Tabelle in docs/design/stand-aller-disziplinen.md (Sechzehnter Nachtrag, 04.10.).
  const ZUG_PLUS=0.05, ZUG_AB=0.45, ZUG_BODEN=0.80, ZUG_ABSICHERN=0.012;
  const ZUG_FADE=0.000068;
  // FLIEG_MAX 0,24 (Konzept 6/8.7, Kompromiss) steht als Schalterfeld `staffelMarkeZug.
  // fliegMax` (Deklaration weiter oben bei staffelAktivVorher, vor bauSpurt()), damit die
  // QA-Sonde `fliegMax:0` den Designregel-1-Nachweis fahren kann ("alle Normal ohne
  // fliegenden Gewinn" muss bit-identisch zu heute messen).
  const staffelTraeger=(u)=>0.5*(u.WUCHT||0)+0.5*(u.TECHNIK||0);
  // Tempofaktor der Haltung auf dem Bein. Ohne `u.haltung` (Schalter aus) und bei "normal"
  // exakt 1 — tempoVon() bleibt damit bit-identisch.
  function zugFaktor(u){
    if(u.haltung==="angreifen"){
      const a=laufAnteil(u);
      if(a<ZUG_AB)return 1+ZUG_PLUS;
      return Math.max(ZUG_BODEN,1+ZUG_PLUS-(100-staffelTraeger(u))*ZUG_FADE*(a-ZUG_AB)*100);
    }
    if(u.haltung==="absichern")return 1-ZUG_ABSICHERN;
    return 1;
  }
  // B3 STUFE 1 — DIE AUTOMATIK AUS DER PERSOENLICHKEIT (Konzept 3.4), Muster
  // sandsackPersoenlichkeit(): deterministisch aus `u.pers` (persOf, dieselbe leitePers()-
  // Herleitung aus Klasse/Rasse/Unterklasse/Traits, die Arena und Sandsack-Finale lesen) und
  // den Laeuferwerten, KEIN rr(), keine Oberflaeche. KI und Mensch bekommen dieselbe Regel.
  // Die Tabelle steht je Persoenlichkeit mit ihrem PERSZIEL/PERSDEF-Kanal:
  //   draufgaenger (speer, wild)          Bein Angreifen        Marke Angreifen
  //   duellant     (bedrohung)            Bein Normal           Marke Normal
  //   opportunist  (schwach)              Angreifen nur bei traeger>=65 (er rechnet), Marke Normal
  //   bollwerk     (naechster, vorsichtig) Bein Normal          Marke Absichern bei Paar-TECHNIK<50
  //   beschuetzer  (schild, defensiv)     Bein Absichern        Marke Absichern
  //   schleicher   (hinten)               Bein Normal           Marke Normal
  // DUELLANT BEWUSST OHNE DIE BEDINGTE HALTUNG ("Angreifen, wenn die Seite beim Beinstart
  // hinten liegt"): das ist Option O3 (bedingter Schlussmann) und war NICHT Teil der
  // Freigabe ("nur O2"). Ohne O3 laeuft er Normal.
  // KADER-REGEL UEBER DER PERSOENLICHKEIT (Konzept 3.4): ein Paar mit TECHNIK-Schnitt unter
  // 45 sichert immer ab, eine weite Marke braucht mindestens 55 — der Draufgaenger mit
  // Butterfingern bekommt keine weite Marke.
  // Bein 1 (Index 0) laeuft aus dem Block: keine Marke (`u.marke` bleibt null).
  const STAFFEL_PERS_HALTUNG={
    draufgaenger:{bein:"angreifen", marke:"angreifen"},
    duellant:    {bein:"normal",    marke:"normal"},
    opportunist: {bein:"rechnet",   marke:"normal"},
    bollwerk:    {bein:"normal",    marke:"vorsicht50"},
    beschuetzer: {bein:"absichern", marke:"absichern"},
    schleicher:  {bein:"normal",    marke:"normal"}
  };
  const STAFFEL_ZUG_RECHNET=65, STAFFEL_MARKE_SCHARF_AB=55, STAFFEL_MARKE_SICHER_UNTER=45;
  // Deterministischer Namens-Hash fuer die QA-Variante "zufall" (Konzept 7.3, "Hash aus dem
  // Namen, wie im Modell") — nur in der Sonde erreichbar.
  const staffelNamensHash=(s)=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
  function staffelHaltungenSetzen(){
    const modus=staffelMarkeZug.modus||"ki";
    const HALT=["absichern","normal","angreifen"];
    for(const u of LAEUFER){
      const geber=u.bein>0?LAEUFER.find(o=>o.seite===u.seite&&o.bein===u.bein-1):null;
      const paarTechnik=geber?(geber.TECHNIK+u.TECHNIK)/2:null;
      let bein="normal", marke="normal";
      if(modus==="ki"||modus==="kader"){
        if(modus==="kader"){
          // Die im Modell gemessene reine Kader-Regel (Konzept 5.3 "KI-Vorgabe"): Angreifen
          // bei traeger>=65, Absichern bei Paar-TECHNIK<45 — als Vergleichsvariante.
          const h=staffelTraeger(u)>=STAFFEL_ZUG_RECHNET?"angreifen":"normal";
          bein=h; marke=h;
        } else {
          const t=STAFFEL_PERS_HALTUNG[u.pers]||STAFFEL_PERS_HALTUNG.duellant;
          bein=t.bein==="rechnet"?(staffelTraeger(u)>=STAFFEL_ZUG_RECHNET?"angreifen":"normal"):t.bein;
          marke=t.marke==="vorsicht50"?(paarTechnik!=null&&paarTechnik<50?"absichern":"normal"):t.marke;
        }
        if(paarTechnik!=null){
          if(paarTechnik<STAFFEL_MARKE_SICHER_UNTER)marke="absichern";
          else if(marke==="angreifen"&&paarTechnik<STAFFEL_MARKE_SCHARF_AB)marke="normal";
        }
      } else if(modus==="zufall"){
        const h=staffelNamensHash(u.n);
        bein=HALT[h%3]; marke=HALT[Math.floor(h/3)%3];
      } else if(HALT.includes(modus)){
        bein=modus; marke=modus;
      }
      u.haltung=bein;
      u.marke=geber?marke:null;
      u.zugBilanz=0; u.zugErgebnis=null; u.zugEingebrochen=false;
      u.wechselNetto=null; u.wechselGewinn=null; u.wechselPatzer=false;
    }
  }
  // =====================================================================================
  // STAFFEL O7 "EINGESPIELTE PAARE" (docs/design/fable-ideen-bahn-30-09.md 4.1, eingeordnet als
  // O7 in staffel-nachtkonzept-03-10.md; Chris' Freigabe 11.10.: "Ja, bauen"). Klasse S.
  //
  // Ein Geber/Nehmer-Paar mit gemeinsamer Staffel-Geschichte (Zaehler im Spielstand, gepflegt in
  // lib/season/staffel-wechsel-paar-bonus-service.ts) bekommt im WECHSEL zwei Dinge:
  //   1. einen kleinen Bonus auf Q (drei Stufen 0,03/0,06/0,10 nach 1/2/3+ gemeinsamen Spielen —
  //      die Stufen leben in der TS-Schicht, der Motor bekommt nur den fertigen Wert ueber die
  //      Aufstellung und klemmt ihn auf STAFFEL_PAAR_BONUS_MAX),
  //   2. ab "eingespielt" (drei gemeinsame Spiele) eine etwas engere Ausfuehrungsstreuung.
  // Beides am NEHMER (`naechster`), weil Q dort berechnet wird. Der Gewinn landet wie jeder
  // Wechsel haelftig auf beiden Konten (wechselKonto) — symmetrisch, wie Fable 4.1 es verlangt,
  // und er geht in Q, nicht in die Etappe.
  //
  // KEIN ZUSAETZLICHER rr()-ZUG: der Bonus ist ein Summand im bestehenden Q, die Daempfung ein
  // Faktor auf die bestehende Streubreite — gleiche Zahl und Reihenfolge der Wuerfe, mit oder ohne
  // Paar. Ohne Paar-Felder liefert staffelPaarVon() null, und beide Stellen rechnen Zeichen fuer
  // Zeichen die alte Formel (strukturelle Isolation, gemessen bit-identisch: PR-Beschreibung).
  //
  // GEBER-PRUEFUNG: der Bonus gilt nur, wenn der TATSAECHLICHE Geber der ist, den die Aufstellung
  // erwartet (`wechselPaarGeber`). Faellt ein gesetzter Laeufer aus dem Arena-Kader (fehlender
  // Attributbogen), ruecken die Beine auf und andere tauschen den Stab — dann verfaellt der Bonus
  // des Nehmers, statt auf ein fremdes Paar zu wandern.
  const STAFFEL_PAAR_BONUS_MAX=0.10;        // Obergrenze auf Q (Fable 4.1: "bis zu +0,10")
  const STAFFEL_PAAR_STREU_DAEMPFUNG=0.90;  // Streubreite eines eingespielten Paares: x0,90
  function staffelPaarVon(geber,nehmer){
    if(!(nehmer.wechselPaarBonus>0)||!nehmer.wechselPaarGeber||nehmer.wechselPaarGeber!==geber.n)return null;
    return {bonus:Math.min(STAFFEL_PAAR_BONUS_MAX,nehmer.wechselPaarBonus), eingespielt:!!nehmer.wechselPaarEingespielt};
  }
  // MESS-SONDE (Schalter `staffelPaarSonde`, Standard null — im Spiel nie gesetzt). Die kaderfeste
  // Messung (disziplinProbe/einflussVon) stellt keine Staffel auf, kennt also keine Paar-Geschichte;
  // ohne diese Sonde liesse sich der Bonus nicht gegen rho/Pp abnehmen. Sie setzt jedem Nehmer OHNE
  // Bonus aus der Aufstellung einen, nach `modus`:
  //   "zufall"  gemeinsame Spiele 0..3 gleichverteilt aus einem Hash der beiden NAMEN — fest je
  //             Paar ueber alle Saaten (wie ein Spielstand), aber UNABHAENGIG vom Koennen. Das ist
  //             der vorsichtige Fall: ein Bonus, der mit dem Koennen korreliert (Fable: "gute
  //             Wechsler bleiben oefter zusammen"), haette rho eher geholfen.
  //   "alle"    jedes Paar eingespielt (oberste Stufe + Daempfung) — die Obergrenze der Wirkung.
  //   "stufe"   jedes Paar mit genau `spiele` (0..3) gemeinsamen Spielen.
  // `stufen` (optional, vier Werte) ersetzt die Standardstufen; Standard = STAFFEL_PAAR_BONUS_STUFEN
  // der TS-Schicht. Kein rr(), nur Felder am Laeufer, die auch das Aufstellungs-Rohr setzen wuerde.
  const STAFFEL_PAAR_SONDE_STUFEN=[0,0.03,0.06,0.10];
  function staffelPaarSondeSetzen(){
    const o=staffelPaarSonde||{};
    const stufen=Array.isArray(o.stufen)&&o.stufen.length===4?o.stufen.map(Number):STAFFEL_PAAR_SONDE_STUFEN;
    for(const u of LAEUFER){
      if(!(u.bein>0)||u.wechselPaarBonus>0)continue;
      const geber=LAEUFER.find(x=>x.seite===u.seite&&x.bein===u.bein-1);
      if(!geber)continue;
      const spiele=o.modus==="alle"?3
        :o.modus==="stufe"?Math.max(0,Math.min(3,Math.floor(Number(o.spiele)||0)))
        :staffelNamensHash(geber.n+">"+u.n)%4;
      const bonus=stufen[spiele]||0;
      if(!(bonus>0))continue;
      u.wechselPaarBonus=bonus; u.wechselPaarGeber=geber.n; u.wechselPaarEingespielt=spiele>=3;
    }
  }
  // =====================================================================================
  // SPURT "DIE SAEULE MUSS LAUFEN" — Paket S-N1+S-N2 (docs/design/spurt-nachtkonzept-03-10.md,
  // Chris' Freigabe 04.10.). Klasse B, hinter dem QA-Schalter `spurtSaeule` (Standard aus).
  //
  // S-N1 JOKER-STATION (Rallycross-Joker, Konzept 3.1): jeder Laeufer laeuft GENAU EINMAL
  // statt einer Station eine Umlaufschleife von `jokerLaenge` (8 % der Strecke) — kein Stopp,
  // kein Wurf, kein Sturz, normales Tempo und normaler Puste-Verbrauch, aber ohne die
  // Atempause der Station ("zwei Waehrungen": Puste statt Standzeit). Primaerweg bleibt die
  // Station (TECHNIK/WENDIGKEIT/WUCHT je Typ), der Joker ist der knappe Nebenweg ueber das
  // Laufen. NUR DIE KI-VORGABE ist gebaut (die gemessene Variante): Joker an der Station mit
  // dem TEUERSTEN eigenen Stopp (huerdePreis x wuchtPreisFaktor x (1-0,8*Skill/100)), bei
  // Gleichstand die spaeteste. Die Manager-Anweisung (Klasse M) ist nicht Teil dieses Pakets.
  //
  // S-N2 STATION ALS BEWEGUNG (Konzept 3.2): statt Vollstopp kriecht er mit k=0,25 seines
  // Tempos ueber das Hindernis, die Stoppdauer waechst um 1/(1-k) — der Zeitverlust bleibt
  // rechnerisch identisch (D/(1-k) - k*D/(1-k) = D). Die volle Puste-Gutschrift am Hindernis
  // wird mit (1-k) skaliert, sonst kaeme je Station mehr Puste zurueck als heute und der
  // SP-P1-Haushalt bindet nicht mehr (Konzept: Restpuste 32 % statt 14 % ohne Skalierung).
  // Kein neuer rr()-Zug; der Joker laesst die Wuerfe SEINER Station aus (gewollt, Klasse B).
  function spurtSaeuleSetzen(){
    const A=BA(), N=HUERDEN_N();
    for(const u of LAEUFER){
      u.kriechK=spurtSaeule.kriechen?(A.kriechAnteil||0):0;
      u.jokerIdx=null; u.jokerGenommen=false; u.umwegRest=0; u.jokerPos=null;
      if(!spurtSaeule.joker||!A.jokerLaenge||!A.hindernisTypen)continue;
      let best=-1, bestKosten=-Infinity;
      N.forEach((h,i)=>{
        const typ=HUERDEN_TYP(i);
        const kosten=(A.huerdePreis??0)*(typ==="WUCHT"?(A.wuchtPreisFaktor??1):1)*(1-0.8*(u[typ]||0)/100);
        if(kosten>=bestKosten){ bestKosten=kosten; best=i; }   // >= : bei Gleichstand die spaetere
      });
      u.jokerIdx=best>=0?best:null;
    }
  }
  // S-N5 (Klasse A, nur mit QA-Schalter): Stationsbestzeit je Station. Gemeldet wird eine
  // neue Bestzeit erst ab der dritten sauberen Passage — gedrosselt, damit der Ticker die
  // Stillen fuellt und nicht jede Station siebenfach meldet. Liest nur den bereits
  // feststehenden Stationspreis, kein rr(), nie zurueckgelesen.
  const SPURT_FOTOFINISH_SEK=0.1;
  function spurtStationSauber(u,i,wort){
    if(i<0||u.stationPreis==null)return;
    const b=spurtStationBest[i]=spurtStationBest[i]||{zeit:Infinity,n:null,sauber:0};
    b.sauber++;
    if(u.stationPreis<b.zeit){
      b.zeit=u.stationPreis; b.n=u.n;
      if(b.sauber>=3)feedEreignis(u.seite,u.n+" fliegt über "+(wort||("Station "+(i+1)))
        +" — schnellste Zeit an Station "+(i+1)+" ("+fmtDauer(u.stationPreis)+").");
    }
  }
  // B4.6 ANWEISUNGSBILANZ je Seite (Konzept 3.5.6): was die fliegenden Wechsel gebracht
  // haben (Summe der Gewinne, dazu die Netto-Wechselzeit) und wie viele Angriffe getragen
  // haben bzw. eingebrochen sind. Liest nur Buchhaltungsfelder, schreibt nichts.
  function staffelBilanz(seite){
    const team=LAEUFER.filter(o=>o.seite===seite);
    let gewinn=0, netto=0;
    for(const o of team){ if(o.wechselNetto!=null){ gewinn+=o.wechselGewinn||0; netto+=o.wechselNetto; } }
    const getragen=team.filter(o=>o.zugErgebnis==="getragen").length;
    const eingebrochen=team.filter(o=>o.zugErgebnis==="eingebrochen").length;
    // POD (N Teams, 01.11.): VEREIN kennt nur die zwei Duell-Seiten; Seite 2/3 eines Pods
    // bekommt einen neutralen Namen (der Text geht ohnehin nur in den im Pod stummen Ticker).
    const text=(VEREIN[seite]||{name:"Team "+(seite+1)}).name+" — Rennplan-Bilanz: fliegend gewonnen −"+fmtDauer(gewinn)
      +" (Wechsel netto "+(netto<0?"−":"+")+fmtDauer(Math.abs(netto))+") · Angriffe: "
      +getragen+" getragen, "+eingebrochen+" eingebrochen.";
    return {gewinn, netto, getragen, eingebrochen, text};
  }
  const KURVE_ANTEIL=0.55;        // Anteil eines Abschnitts, der in der Kurve liegt
  // KURVE_KOSTEN 0,12 -> 0,20 (Sechzehnter Nachtrag, Staffel-Sentinel-Runde, s. Rezept-
  // Kommentar oben): `kurvenFaktor` ist NUR fuer die Staffel scharf (`if(!BA().staffel)
  // return 1`, gehoert also nicht dem geteilten Bahn-Chassis) und ausserhalb von TECHNIK/
  // WUCHT der einzige Hebel, der Awareness/Dexterity ohne den Wechsel-/Zug-Mechanismus
  // anzufassen mehr Gewicht auf der Uhr gibt. KURVE_WENDIG bleibt proportional (bei
  // WENDIGKEIT 100 weiterhin der volle Kurvenverlust ausgeglichen).
  const KURVE_KOSTEN=0.20;        // wieviel Tempo eine Kurve maximal kostet
  const KURVE_WENDIG=KURVE_KOSTEN/100; // wieviel davon je Punkt WENDIGKEIT zurueckkommt
  // Liegt dieser Laeufer gerade in der Kurve seines Abschnitts? Ausserhalb der Staffel
  // gibt es keine Abschnitte — dort ist der Faktor immer 1 und die Zeile wirkungslos.
  // WIE WEIT IST ER AUF SEINER EIGENEN STRECKE? Ausserhalb der Staffel ist das die
  // Rennposition selbst. In der Staffel laeuft jeder nur seinen Abschnitt — und zwar von
  // vorn: der Schlusslaeufer uebernimmt frisch, er hat nicht fuenf Sechstel Rennen in den
  // Beinen.
  //
  // DAS WAR DER ZWEITE STAFFEL-FEHLER, und er sass tiefer als der erste. Ermuedung
  // (`mued`, ab pos>0,45) und Angriffspunkt (`planT`, ab pos>=u.ab) lasen die GLOBALE
  // Rennposition. Der Startlaeufer lief damit seinen Abschnitt immer im Bereich 0,00 bis
  // 0,17 — also nie ermuedet und nie im Angriff — und der Schlusslaeufer immer im
  // Bereich 0,83 bis 1,00, also mit voller Ermuedungsstrafe. Die Etappenzeit hing damit
  // vor allem daran, WELCHEN Abschnitt jemand lief, und erst danach daran, WER er ist.
  // Ein Weltklasse-Schlusslaeufer sah aus wie ein mittelmaessiger Startlaeufer.
  const laufAnteil=(u)=>{
    if(!BA().staffel||u.beinVon==null)return u.pos;
    const laenge=(u.beinBis-u.beinVon)||1;
    return Math.max(0,Math.min(1,(u.pos-u.beinVon)/laenge));
  };
  // UNTERBESETZTE STAFFEL, BUCHHALTUNG JE BEIN (s. `staffelBeinZiel` in bauSpurt). Nur fuer
  // Laeufer mit `beineListe`; voll besetzte Staffeln kommen hier nie an.
  // Der EINZELWERT eines Doppellaeufers ist sein ERSTES Bein (`etappenZeit`, wie jeder andere
  // Laeufer genau eines hat) — er misst den Laeufer, nicht die Unterbesetzung. Die weiteren Beine
  // stehen in `zusatzZeiten` und wirken voll ueber die Teamzeit, also dort, wo die Liga bucht.
  function staffelBeinZeitBuchen(u){
    const zeit=rennT-(u.startT||0)-(u.wechselVerlust-u.wechselVerlustBisher);
    if(u.beineFertig===0)u.etappenZeit=zeit; else u.zusatzZeiten.push(zeit);
    u.wechselVerlustBisher=u.wechselVerlust;
    u.beineFertig++;
  }
  function staffelNaechstesBein(u){
    const b=u.beineListe[++u.beineIdx], nb=u.beineGesamt;
    u.bein=b; u.beinVon=b/nb; u.beinBis=(b+1)/nb;
  }
  function kurvenFaktor(u){
    if(!BA().staffel||u.beinVon==null)return 1;
    const imBein=laufAnteil(u);
    // Die Kurve liegt in der MITTE des Abschnitts: Anlauf gerade, Kurve, Zielgerade —
    // dieselbe Reihenfolge wie auf einer echten Rundbahn.
    const rand=(1-KURVE_ANTEIL)/2;
    if(imBein<rand||imBein>1-rand)return 1;
    const verlust=KURVE_KOSTEN*Math.max(0,1-u.WENDIGKEIT*KURVE_WENDIG/KURVE_KOSTEN);
    return 1-Math.max(0,Math.min(KURVE_KOSTEN,verlust));
  }

  // ============================ GELAENDE (Zeitfahren, K5) ============================
  // Chris' Auftrag woertlich: "manchmal wirds auch etwas huegelig oder so wo dann andere
  // stats noch rein spielen". Ersetzt die neun Kurven-Huerden mit Sturzrisiko
  // (docs/design/zeitfahren-recherche-06-09.md Abschnitt 3.1) durch ein STETIGES
  // Streckenprofil: eine Zone kostet (oder schenkt) Tempo an ihrem Rand nichts und in
  // ihrer Mitte am meisten, OHNE rr()-Aufruf und ohne Sturz/Ausscheiden — ein echtes
  // Hoehenprofil statt einer Falle. Nur aktiv, wenn `BA().gelaende` gesetzt ist (heute
  // nur Time-Trial); jede andere Bahn bleibt bit-identisch, weil `gelaendeAn` dort sofort
  // `null` liefert und `gelaendeFaktor`/`gelaendeZehrFaktor` dann 1 zurueckgeben.
  function skillLesen(u,name){ return u[name]||0; }
  function gelaendeAn(pos){
    const zn=BA().gelaende; if(!zn)return null;
    for(const z of zn){ if(pos>=z.von&&pos<=z.bis){
      const mitte=(z.von+z.bis)/2, halb=(z.bis-z.von)/2||1;
      return {art:z.art, staerke:1-Math.abs(pos-mitte)/halb};
    }}
    return null;
  }
  function gelaendeFaktor(u){
    const z=gelaendeAn(u.pos); if(!z)return 1;
    const A=BA();
    // STEIGUNG: kostet Tempo, abgefedert durch die Bergfaehigkeit (ENDTEMPO — "wer hinten
    // noch Reserven hat, holt am Berg etwas raus", genau Chris' Fiktion).
    //
    // NEBENWEG WUCHT (Pp-Fix, 23.09., zweiter Kalibrierschritt nach der kurveSkill-Aenderung
    // oben). WUCHT (torment:40,dexterity:32,awareness:28) hatte in Time-Trial ueberhaupt
    // keinen Kanal: sein einziger Leser war der Huerden-Sturz-Zweig in stepSpurt, und der
    // laeuft nie, weil `hindernisse:[]` (K5) die Schleife auf null Durchlaeufe setzt — genau
    // dieselbe Lehre wie bei TECHNIK oben, nur beim naechsten toten Sub-Skill. Torment liest
    // dadurch seit K5 durchgaengig 0 %, wo die Matrix 3 sagt.
    // Statt eines dritten, eigenen Gelaende-Zweigs (Time-Trial hat nur drei Zonenarten, s.
    // BAHN_ART["time-trial"].gelaende) bekommt WUCHT hier einen NEBENWEG im BESTEHENDEN
    // Steigungs-Kanal — dasselbe Primaer-/Nebenweg-Muster, das Chris am 21.09. fuer I-Spy
    // eingefuehrt und ausdruecklich verallgemeinert hat ("auf genau diese Art und Weise
    // kannst du auch Attribute in allen moeglichen Disziplinen nutzen"). ENDTEMPO bleibt der
    // Primaerweg (volles Gewicht); WUCHT zieht als Nebenweg mit, moderat gewichtet
    // (`bergNebenAnteil`, nur time-trial setzt sie) — wer den Huegel eher mit Kraft und
    // Robustheit als mit Renntempo nimmt, kommt trotzdem etwas voran. Ohne `bergNebenSkill`
    // (jede andere Bahn) bleibt die Zeile exakt die alte Formel, bit-identisch.
    if(z.art==="steigung"){
      const primaer=skillLesen(u,A.bergSkill||"ENDTEMPO");
      const nebenName=A.bergNebenSkill, nebenAnteil=nebenName?(A.bergNebenAnteil??0):0;
      const skill=nebenAnteil?primaer*(1-nebenAnteil)+skillLesen(u,nebenName)*nebenAnteil:primaer;
      return 1-Math.max(0,(A.bergKosten??0.16)*z.staerke*(1-skill/100));
    }
    // ABFAHRT: schenkt Tempo, mehr fuer wendige Laeufer — dieselbe Faehigkeit wie die
    // Kurve, weil eine Abfahrt technisch genau das ist: eine lange, offene Kurve.
    if(z.art==="abfahrt"){ const skill=skillLesen(u,A.abfahrtSkill||"WENDIGKEIT");
      return 1+(A.abfahrtBonus??0.08)*z.staerke*(skill/100); }
    // KURVE: technischer Streckenabschnitt, kostet Tempo, abgefedert durch WENDIGKEIT —
    // ersetzt die alte Sturz-Huerde, aber STETIG statt binaer.
    if(z.art==="kurve"){ const skill=skillLesen(u,A.kurveSkill||"WENDIGKEIT");
      return 1-Math.max(0,(A.kurveKosten??0.10)*z.staerke*(1-skill/100)); }
    return 1;
  }
  // Reserve-Mehrverbrauch am Anstieg, dieselbe Idee wie `steigung` beim Klettern, nur
  // ZONAL statt ueber die ganze Strecke — eine Wand ist durchgehend steil, ein Zeitfahren
  // nur an den Huegeln.
  function gelaendeZehrFaktor(pos){
    const z=gelaendeAn(pos); if(!z||z.art!=="steigung")return 1;
    return 1+((BA().bergZehr??1)-1)*z.staerke;
  }

  // =====================================================================================
  // STAFFEL: GANZE RUNDE, PUSTE WIRKT (17.11., Block 2 der Vier-Teams-Runde,
  // docs/design/vier-teams-staffel-battlefield-17-11.md). Alles hier haengt an
  // `BAHN_ART.staffel.rundePuste`; keine andere Bahn fuehrt das Feld und erreicht keine Zeile.
  //
  // FADE: unter `fadeAb` Rest-Puste verliert der Laeufer stetig Tempo, bis `fadeMin` bei leerem
  // Tank -- das "Sterben" auf der Zielgeraden einer 400-m-Runde, kein Schalter von voll auf leer.
  function staffelRundeFade(u){
    const P=BA().rundePuste;
    if(!P||!(u.reserveMax>0))return 1;
    const f=Math.max(0,Math.min(1,u.reserve/u.reserveMax));
    if(f>=P.fadeAb)return 1;
    return P.fadeMin+(1-P.fadeMin)*(f/P.fadeAb);
  }
  // TIEFSTER STAND UND EINBRUCH JE LAEUFER -- reine Buchhaltung fuer Sonde/Anzeige, NEBEN dem
  // Laeufer (WeakMap), damit kein neues Feld am Laeuferobjekt den Rennzustand aufblaeht.
  const STAFFEL_RUNDE_BUCH=new WeakMap();
  function staffelRundeBuchen(u){
    if(!(u.reserveMax>0))return;
    let b=STAFFEL_RUNDE_BUCH.get(u);
    if(!b){ b={min:1, eingebrochen:false}; STAFFEL_RUNDE_BUCH.set(u,b); }
    const f=u.reserve/u.reserveMax;
    if(f<b.min)b.min=f;
    if(u.reserve<=0)b.eingebrochen=true;
  }
  // RENNEINTEILUNG NACH DER EIGENEN PUSTE (statt nach dem Slot): reicht der Vorrat fuer eine
  // Volllast-Runde, geht er an ("angehen"); sonst teilt er sich ein ("halten"). Der Slot spielt
  // keine Rolle mehr (kein Bias je Abschnitt, s. K2 an BAHN_ART.staffel.plaene); "Schlussmann"
  // bleibt als Ansage-Option. "Reicht" heisst: erwarteter Volllast-Verbrauch der Runde <= Vorrat * planSchwelle. Der
  // erwartete Verbrauch kommt aus derselben Formel wie stepSpurt (Volllast, ohne Sog), die
  // erwartete Laufzeit aus Grundtempo und ENDTEMPO -- eine Schaetzung des Laeufers ueber sich
  // selbst, keine Vorschau auf das Rennen. Die Schaetzung liegt systematisch rund ein Viertel unter
  // dem echten Verbrauch (Antritt, Kurve, Fade fehlen darin); `planSchwelle` 0,72 ist deshalb
  // GEMESSEN, nicht hergeleitet: ab Quote ~0,72 war "Halten" fuer die Mehrheit schneller als
  // Volllast (scripts/miss-staffel-runde-puste.mjs --vergleich, Quintile der Quote).
  // BEINLAENGE (Review S1): Verbrauch und Erholung der Staffel-Puste sind auf ein Bein von 1/6 der
  // Strecke geeicht (`beineEich`). Laeuft eine Seite nb Beine, ist jedes Bein 6/nb so lang und
  // dauert entsprechend laenger; der Faktor nb/6 macht beides zu einer Groesse je Bein (= je Runde),
  // so dass die Puste-Verteilung bei k = 2/4/6 dieselbe ist. Bei nb = 6 ist er exakt 1.
  function staffelRundeMass(u){
    const P=BA().rundePuste, eich=(P&&P.beineEich)||6;
    return (u.beineGesamt||eich)/eich;
  }
  function staffelPlanNachPuste(L){
    const A=BA(), P=A.rundePuste, plaene=A.plaene;
    if(!P||!plaene)return;
    const tempo=A.grundTempo+L.ENDTEMPO*A.tempoSpanne;
    // Echte Beinzahl (Review S2: der Aufruf steht jetzt hinter `L.beineGesamt=nb`). Mit dem
    // Beinlaengen-Mass ist die Quote damit unabhaengig von nb: laengeres Bein, gleicher Anteil.
    const beine=L.beineGesamt||A.jeSeite||6;
    const laufzeit=(W-170)/beine/Math.max(1,tempo);
    const zehrVoll=(0.55+1*(A.zehrKoeff??1.9))*P.zehrFaktor*staffelRundeMass(L)*10;
    const quote=zehrVoll*laufzeit/Math.max(1,L.reserveMax);
    STAFFEL_RUNDE_BUCH.set(L,{min:1, eingebrochen:false, quote});
    if(!P.planNachPuste)return;
    const reicht=quote<=(P.planSchwelle??1);
    const id=reicht?"angehen":"halten";
    const pl=plaene[id]; if(!pl)return;
    L.plan=id; L.tempo=pl.tempo; L.sucht=pl.sucht; L.ab=pl.ab; L.label=pl.label; L.text=pl.text;
  }
  // QA/Sonde: tiefster Puste-Stand und Einbruch je Laeufer des letzten Rennens.
  function staffelRundeStand(){
    return LAEUFER.map(u=>{ const b=STAFFEL_RUNDE_BUCH.get(u)||{min:1,eingebrochen:false};
      return {n:u.n, seite:u.seite, bein:u.bein, plan:u.plan, reserveMax:u.reserveMax,
        minPuste:+b.min.toFixed(4), eingebrochen:b.eingebrochen, quote:b.quote==null?null:+b.quote.toFixed(4),
        etappe:u.etappenZeit==null?null:+u.etappenZeit.toFixed(4)}; });
  }

  // Wie schnell einer GERADE laeuft. Antritt traegt die ersten Sekunden, danach uebernimmt
  // das Endtempo. Darauf wirken: sein Rennplan, der Windschatten, seine Kraftreserve und
  // was ihm gerade zugestossen ist.
  function tempoVon(u){
    // JEDER HAT SEINE EIGENE ANFAHRT. Bisher hing die Phase an der Rennuhr: nach 3,2
    // Sekunden war ANTRITT fuer alle erledigt. In einer Staffel ist das falsch — der
    // Schlusslaeufer uebernimmt bei Sekunde neun aus dem Stand und muss selbst erst in
    // Fahrt kommen. Gemessen trug Spirit (das im Antritt sitzt) exakt 0 %, obwohl die
    // Matrix es mit 16 fuehrt.
    // ZEITFAHREN-STRECKE (28.11.): auf der langen Strecke traegt der Antritt dieselbe Wegstrecke (3,2 s x Faktor).
    const phase=Math.min(1,(rennT-(u.startT||0))/(zfStreckeF()!==1?3.2*zfStreckeF():3.2));
    const grund=u.ANTRITT*(1-phase)+u.ENDTEMPO*phase;
    // Der Plan: bis zum Angriffspunkt laeuft er verhalten, danach alles.
    const planT=laufAnteil(u)>=u.ab?1.0:u.tempo;
    // Ermuedung: wer wenig Stehvermoegen hat, verliert ab der Haelfte spuerbar.
    // ERMUEDUNG. Der Beiwert entscheidet, wie stark das Stehvermoegen die zweite
    // Haelfte bestimmt — und damit, wie viel Wille und Entschlossenheit tragen. In
    // Spurt lasen sie zusammen 55 %, wo die Matrix 29 sagt; der Kraftvorrat war nicht
    // die Ursache (mehr Reserve aenderte 59,6 auf 58,9), sondern diese Zeile.
    // DOPPELTER LAEUFER BEHAELT SEINE ERSCHOEPFUNG (Staffel unterbesetzt, s. `staffelBeinZiel` in
    // bauSpurt): `beineFertig` zaehlt die Beine, die er schon gelaufen ist. Ein zweites Bein
    // beginnt damit dort, wo das erste aufgehoert hat, und nicht frisch bei 0. Ohne Liste (jede
    // voll besetzte Staffel, jede andere Bahn) ist es die alte Zeile.
    const anteil=u.beineFertig?laufAnteil(u)+u.beineFertig:laufAnteil(u);
    // GANZE RUNDE (17.11.): ein Doppellaeufer (unterbesetzte Staffel, ab seinem zweiten Bein) faellt
    // tiefer als der Boden 0,60 -- eine zweite 400-m-Runde ohne Erholung. Ohne das war ein muede
    // zweimal laufender Bester nicht langsamer als der schwaechste Frische, und "mit fuenf statt sechs"
    // gewann wieder oefter (tests/staffel-unterbesetzt-doppellauf.test.ts). Jede andere Bahn und jeder
    // Laeufer mit einem Bein liest hier 0,60 wie bisher. 0,52 -> 0,45 mit dem Pod-Rezept des Review-
    // Nachtrags (17.11., docs/design/vier-teams-staffel-battlefield-17-11.md 2.7): sonst war "fuenf statt
    // sechs" im Pod-A/B im Mittel wieder minimal besser platziert (2,42 gegen 2,50).
    const muedBoden=(u.beineFertig&&BA().rundePuste)?BA().rundePuste.doppelMuedBoden:0.60;
    const mued=anteil>0.45?Math.max(muedBoden,1-(100-u.STEHEN)*(BA().muedGrad??0.00055)*(anteil-0.45)*100):1;
    const stolper=u.stolper>0?0.35:1;
    const sog=u.imSchatten?SCHATTEN_TEMPO:1;
    // LEER heisst leer — aber nicht liegengeblieben. Wer seine Reserve verbraucht hat,
    // faellt zurueck und kommt nicht mehr heran.
    //
    // Der Faktor stand auf 0,66 und riss das Feld auf: der Letzte brauchte 21,0 s gegen
    // 8,4 s des Siegers, also Faktor 2,5. Ein Sprintfeld spreizt sich nie so weit — das
    // Modell hatte schlicht keinen BODEN. Mit 0,80 bleibt der Einbruch die Entscheidung
    // des Rennens, ohne dass ein Laeufer aus dem Bild faellt. Stehvermoegen federt ihn
    // zusaetzlich ab: wer zaeh ist, schleppt sich besser ins Ziel als einer, der es nicht
    // ist — genau das, wofuer der Wert da ist.
    // EINBRUCH ALS EINBRUCH (TT-P1/SP-P1, Opus-Konzeptreview 26.09.): `leerTempoBasis`
    // ersetzt die feste 0,74 nur dort, wo eine Bahn sie setzt (unten in time-trial/spurt) —
    // jede andere Bahn liest hier weiter exakt 0,74, bit-identisch zu vorher.
    const leer=u.leer?((BA().leerTempoBasis??0.74)+u.STEHEN*0.0012):1;
    // ANGESCHLAGEN. Wo es Nerven gibt, sind sie keine reine Schwelle: wer schon zweimal
    // im Wasser lag, geht die naechste Falle zaghafter an. Ohne das wirkte der Wille nur
    // im Moment des Ausscheidens — gemessen 8,9 % bei einem Matrixgewicht von 22.
    const nerv=(BA().nervenKosten&&u.nervenMax)?0.78+0.22*Math.max(0,u.nerven/u.nervenMax):1;
    // Ein Bahnwechsel kostet Tempo, solange er laeuft.
    const quer=u.wechsel>0?0.94:1;
    // GESPUER (Pp-Fix Time-Trial, 23.09.): streckenweiter Dexterity/Awareness-Kanal, s.
    // Kommentar bei `gespuerSkill` in BAHN_ART["time-trial"]. Gated auf `BA().gespuerSkill`
    // (nur time-trial setzt es) — jede andere Bahn liest hier `undefined`, `gespuer` bleibt
    // exakt 1, diese Zeile also bit-identisch zu vorher.
    const gespuerSkill=BA().gespuerSkill;
    const gespuer=gespuerSkill?1-(100-skillLesen(u,gespuerSkill))*(BA().gespuerGrad??0):1;
    return (BA().grundTempo+grund*BA().tempoSpanne)*planT*mued*stolper*sog*leer*nerv*quer
           // S-N2 (Spurt, QA-Schalter): an der Station kriecht er mit `u.kriechK` statt zu
           // stehen. Ohne Schalter ist kriechK undefined, (undefined||0) also 0 wie vorher.
           *kurvenFaktor(u)*(kontaktHaengerBremse(u)||(u.kraft>0?0.82:1))*(u.huerde>0?(u.kriechK||0):1)
           // GELAENDE + TAGESFORM (Zeitfahren, K5): fuer jede andere Bahn ist
           // gelaendeFaktor(u) immer 1 und u.formTag immer undefined (||1) — bit-
           // identisch, s. Kommentar bei gelaendeAn.
           *gelaendeFaktor(u)*(u.formTag||1)*gespuer
           // STAFFEL "MARKE UND ZUG" (B2): Haltung auf dem Bein. Ohne `u.haltung` (Schalter
           // aus, jede andere Bahn) steht hier exakt *1 — bit-identisch.
           *(u.haltung?zugFaktor(u):1)
           // GANZE RUNDE, PUSTE WIRKT (17.11., nur Staffel, s. BAHN_ART.staffel.rundePuste). Jede
           // andere Bahn liest hier `undefined` und multipliziert mit exakt 1 -- bit-identisch.
           *(BA().rundePuste?staffelRundeFade(u):1);
  }

  // ===================================================================================
  // RENNPLAN-ANSAGE — der Plan eines eigenen Laeufers, MITTEN IM RENNEN gewechselt.
  //
  // Das Gegenstueck zum Fokus-Doppeln im Basketball (#685): auf der Bahn gibt es keine
  // Verteidigung zu verschieben, aber es gibt die eine Entscheidung, die ein Rennen
  // ausmacht — WANN gehe ich? Bisher stand sie vor dem Start fest (planJeSlot) und lief
  // dann elf Sekunden lang von allein ab. Zuschauen heisst dabei: sehen, dass der Plan
  // nicht aufgeht, und nichts tun koennen.
  //
  // WARUM DAS FAST NICHTS KOSTET. Der Plan ist keine Zustandsmaschine, sondern reine
  // Zahlen: `tempo`, `sucht`, `ab`. tempoVon() (oben) und der Kraftverbrauch in
  // stepSpurt lesen sie JEDEN TICK neu. Ein Wechsel ist damit eine Zuweisung — kein
  // Nachrechnen, keine Umschaltphase, kein zweiter Codepfad neben dem, den die
  // KI-Aufstellung ohnehin nimmt.
  //
  // DER EINE STOLPERSTEIN IST `ab`. Das ist der ANGRIFFSPUNKT: eine Position im
  // Rennverlauf (0..1), ab der der Laeufer alles gibt (`planT = pos>=ab ? 1.0 : tempo`).
  // Er ist eine SCHWELLE, kein Ereignis — deshalb muss man beim Wechsel zwei Faelle
  // trennen, sonst wirkt der neue Plan rueckwaerts in die schon gelaufene Strecke:
  //
  //   1. Er ist noch NICHT angegangen (pos < ab). Dann gilt der neue Angriffspunkt
  //      unveraendert. Liegt er bereits hinter ihm, geht er JETZT los — das ist eine
  //      Entscheidung in diesem Moment, keine rueckwirkende: nachgezahlt wird nichts,
  //      weil `zehr` und `planT` je Tick aus den AKTUELLEN Werten entstehen. Genau das
  //      ist die Ansage "Schlusssprint, sofort".
  //   2. Er ist schon angegangen (pos >= ab). Dann darf ein Plan mit spaeterem
  //      Angriffspunkt den Antritt NICHT zurueckdrehen — man kann einen Sprint nicht
  //      ungeschehen machen. Der Angriffspunkt wird deshalb auf hoechstens die aktuelle
  //      Position geklemmt: der Laeufer bleibt vorn, uebernimmt aber `tempo`/`sucht` des
  //      neuen Plans fuer alles Weitere (im Sprint heisst das: er sucht wieder Sog und
  //      spart darin ein Drittel Reserve).
  //
  // KEIN KONTINGENT, KEINE ABKLINGZEIT. Der Preis steht schon in der Fiktion und ist
  // vollstaendig simuliert: ein falscher Plan verbrennt Reserve (`reserve`, s.
  // KRAFT_VON) und auf Takeshis Bahn zusaetzlich Nerven. Wer dreimal umdisponiert,
  // laeuft dreimal ueber seiner Schwelle und ist vor dem Ziel leer. Ein zweites
  // Kostenmodell obendrauf wuerde dieselbe Sache doppelt berechnen.
  //
  // GILT FUER ALLE FUENF BAHNEN. Jede fuehrt in BAHN_ART ihre eigenen drei Plaene, und
  // alle drei Felder werden vom gemeinsamen Motor gelesen — Spurt und Staffel nutzen
  // zusaetzlich `sucht` (Windschatten), Zeitfahren/Wand/Takeshi fuehren es mit 0. Die
  // Staffel ist der einzige Sonderfall, und er ist harmlos: dort laeuft je Mannschaft
  // nur einer (`u.aktiv`), die Wartenden stehen in ihrer Wechselzone. Eine Ansage an
  // einen Wartenden ist trotzdem sinnvoll — sie stellt seinen Abschnitt ein, bevor er
  // den Stab bekommt.
  const ANSAGE_NACHLEUCHTEN=1.4;   // Sekunden Rennzeit, die die Marke am Kopf nachleuchtet
  function planWechsel(u,planId){
    const p=(BA().plaene||{})[planId];
    if(!p||u.plan===planId)return false;
    const schonAngegangen=u.pos>=u.ab;
    u.plan=planId;
    u.tempo=p.tempo; u.sucht=p.sucht; u.label=p.label; u.text=p.text;
    u.ab=schonAngegangen?Math.min(p.ab,u.pos):p.ab;
    // VIERTES FELD (Gegencheck 3.11, nur Climbing setzt `rastUnter` je Plan): unveraendert
    // `undefined` fuer jede andere Bahn, liest sich am Griff als "nie rasten".
    u.rastUnter=p.rastUnter;
    u.ansagen=(u.ansagen||0)+1;
    u.ansageBei=rennT;               // nur fuer die Anzeige, s. zeichneSpurt
    return true;
  }

  // Gesamtfortschritt einer Seite ueber das GANZE Rennen (0..1) — dieselbe Zahl wie
  // die des aktiven Laeufers (`u.pos`, unveraendert von der Oval-Zeichnung oben),
  // oder 1, wenn die Mannschaft schon im Ziel ist. Nur lesend, fuer das Broadcast-
  // HUD (staffelZeitDelta unten) und dessen Verlaufspuffer.
  function gesamtfortschritt(seite){
    const a=LAEUFER.find(o=>o.seite===seite&&o.aktiv);
    if(a)return a.pos;
    const team=LAEUFER.filter(o=>o.seite===seite);
    return team.length&&team.every(o=>o.fertig!=null)?1:0;
  }
  // LIVE-ZEIT-DELTA (Recherche-Dokument Abschnitt 4.2): dieselbe Fortschritt-Zeit-
  // Interpolation, mit der Radsport-/Zeitfahren-Uebertragungen den Rueckstand zum
  // Fuehrenden einblenden. Sucht in `fortschrittVerlauf` der FUEHRENDEN Seite den
  // Zeitpunkt, an dem sie beim Fortschritt der ZURUECKLIEGENDEN Seite stand, und
  // vergleicht ihn mit der aktuellen Rennzeit. Laeuft jeden Frame neu, springt nie,
  // konvergiert am Ziel exakt auf den echten Zieleinlauf-Abstand (beide Groessen
  // sind dieselbe Messung, einmal geschaetzt, einmal final). Liest nur `rennT`/
  // `u.pos`/den Verlaufspuffer — schreibt nichts, aendert nichts an wert()/rho.
  function staffelZeitDelta(){
    const p0=gesamtfortschritt(0), p1=gesamtfortschritt(1);
    const fuehrend=p0>=p1?0:1, pH=fuehrend===0?p1:p0;
    const buf=fortschrittVerlauf[fuehrend];
    const i=buf.findIndex(pt=>pt.p>=pH);
    if(i<=0)return {seite:fuehrend, delta:0, unklar:true};  // noch keine Vergleichsbasis
    const a=buf[i-1], b=buf[i];
    const frac=(pH-a.p)/((b.p-a.p)||1);
    const zeitFuehrendBeiPH=a.t+(b.t-a.t)*frac;
    return {seite:fuehrend, delta:Math.max(0,rennT-zeitFuehrendBeiPH), unklar:false};
  }

  // ===================================================================================
  // DIE HATZ — FORMAT 2 FUER SPURT (08.11., docs/design/spurt-format-die-hatz-08-11.md).
  //
  // ZEICHENFRAGE AUS DEM ENTWURF, HIER ENTSCHIEDEN: Rundkurs bleibt eine THEMATISCHE
  // Umdeutung, das Bahn-Chassis bleibt linear. `istOval()` (s. dort, "!!BA().staffel")
  // zeichnet zwar schon einen Rundkurs, ist aber fest an die Staffel verdrahtet -- genau
  // ZWEI Bahnen fuer zwei MANNSCHAFTEN (ovalPunkt() liest `OVAL_SPUR0+u.bahnZ`, bahnZ nur
  // 0/1). Zwoelf EINZELNE Laeufer auf einem echten Rundkurs zu zeigen (eigene Spurzuteilung,
  // Ueberrunden, Start/Ziel-Geometrie fuer zwoelf statt zwei) ist ein eigenes Zeichenprojekt,
  // kein Format-Fundament. Der "Rundkurs" bleibt deshalb eine THEMATISCHE Umdeutung: der
  // Fegearm jagt auf der GERADEN Bahn von hinten nach vorn, "eine Runde" ist eine Welle.
  //
  // ABLAUF. Wellen zu je HATZ_WELLEN_DAUER Sim-Sekunden (Entwurf: ~12), dazwischen
  // HATZ_NEUORDNUNG_DAUER Sekunden Neuordnung (keine Ausdauer-Belohnung ueber Wellen
  // hinweg -- stamina ist mit 4 das schwaechste Matrixgewicht, s. CLAUDE.md). Jede Welle
  // bewertet alle noch aktiven Laeufer mit `hatzWelleScore()` und entfernt die beiden mit
  // der schwaechsten Note -- AUSSER der letzten Welle (<=4 noch aktiv): die bewertet ALLE
  // Verbliebenen auf einen Schlag, die unteren zwei werden Rang 3/4, die oberen zwei direkt
  // Rang 1/2 (der "Sprint der verbliebenen zwei um Platz 1" aus dem Entwurf -- eine Welle
  // entscheidet beides, keine sechste Phase).
  //
  // SUB-SKILLS: ausschliesslich das bestehende Spurt-Rezept (BAHN_ART.spurt.rezept, s.
  // "DIE SIEBEN ROLLEN" am Kopf von BAHN_ART) -- ANTRITT/TECHNIK/WENDIGKEIT/WUCHT/ROBUST/
  // STEHEN/ENDTEMPO werden NICHT neu gewichtet (die Matrix ist gesperrt, CLAUDE.md), nur
  // anders KOMBINIERT: ANTRITT in jeder Welle ausser der letzten ("jede Welle ein
  // Neustart"), ENDTEMPO nur in der letzten. HATZ_W/HATZ_RAUSCHEN sind das einzige freie
  // Rad dieser Kalibrierung -- Kalibrierweg (Startwerte, Messwerte, Korrekturen) steht in
  // docs/design/spurt-format-die-hatz-08-11.md.
  //
  // `u.fertig` TRAEGT HIER DEN RANG, NICHT EINE ZEIT. MOTOREN["spurt"].wert() (der
  // generische Bahn-Zweig, unveraendert) sortiert nach `bahnZeit(u)=u.fertig-(u.startT||0)`
  // aufsteigend und vergibt -(Platz) -- fuer Spurt ist `u.startT` immer 0 (kein
  // `art.startAbstand`), also bahnZeit(u)===u.fertig. Weil `baueHatz()` JEDEM Laeufer einen
  // EINDEUTIGEN Rang 1..N zuweist (`u.hatzRang`) und `stepSpurtHatz()` genau diesen Rang
  // als `u.fertig` eintraegt, reproduziert der bestehende, unveraenderte Zweig exakt die
  // Ausscheidereihenfolge -- kein eigener wert()-Zweig fuer "hatz" noetig.
  // SPIELZEIT-REGEL (30.11.): Wellendauer und Neuordnung kommen aus der Regel dieses Rennens (alt 12 / 3, kurz 11 / 2,5); `HATZ_SPANNE` ist der
  // Streckenanteil, den das ganze Rennen abdeckt (0,92 in beiden Regeln: das Ziel wird auch im kuerzeren Rennen erreicht, Kamera und Zielbogen
  // bleiben stehen). Die Figuren ruecken in der Hatz wellenweise vor (kosmetisch, `u.pos`); die Anzeigegeschwindigkeit liegt weit unter Laufgeschwindigkeit
  // und wird mit der kuerzeren Regel etwa verdreifacht, bleibt aber ein langsames Vorruecken, kein Lauf (Messung s. Doku, Abschnitt Hatz).
  let HATZ_WELLEN_DAUER=12, HATZ_NEUORDNUNG_DAUER=3, HATZ_SPANNE=0.92, HATZ_RAUSCH_REGEL=null, HATZ_W_REGEL=null;
  // KOMBINATIONSGEWICHTE (Kalibrierweg: docs/design/spurt-format-die-hatz-08-11.md).
  // ZWEI KOMBINATIONS-PROFILE, nicht eines: eine fruehe Welle entscheidet nur 2 von N
  // Raengen (Gedraenge, viel Chaos/Rauschen passt dazu) -- die letzte Welle entscheidet
  // Rang 1-4 auf einen Schlag und soll dabei hoeren lassen, WER wirklich besser ist (wenig
  // Rauschen, mehr ENDTEMPO/STEHEN statt ANTRITT/WUCHT). Kalibrierweg im Design-Dokument.
  const HATZ_W={haupt:0.36, technik:0.16, wendig:0.06, wucht:0.08, robust:0.20, stehen:0.14};
  const HATZ_W_FINALE={haupt:0.52, technik:0.10, wendig:0.00, wucht:0.00, robust:0.12, stehen:0.26};
  // MUTIERBAR NUR UEBER window.__arena.hatzGewichte({...}) (s. dort) -- Objekte statt
  // simplen `const`s, damit die Kalibrierungs-Schnittstelle sie innerhalb einer Sitzung
  // aendern kann, ohne die Seite neu zu laden.
  const HATZ_RAUSCHEN_AKTUELL={nichtFinale:0.25, finale:0.02};
  // FUENF UNABHAENGIGE WUERFE STATT EINEM (Kalibrierweg, s. Design-Dokument): eine Welle hat
  // laut Entwurf "zwei Huerden, ein Rempel-Fenster" -- EIN einzelner verrauschter
  // Gesamt-Score (ein rr()-Wurf) machte das Messergebnis instabil (Pp schwankte zwischen 20
  // und 37 je nach Laufzahl, s. PR-Beschreibung): bei nur einem Wurf entscheidet eine
  // einzelne ungluecklich gezogene Zahl ueber die ganze Welle, und WELCHES Attribut davon
  // profitiert, haengt empfindlich von der genauen Gewichtsmischung ab. Fuenf separat
  // gewuerfelte Teilereignisse (Antritt/Endtempo, zwei Huerden, Rempel-Fenster, Stehen)
  // glaetten das genauso, wie die sieben Huerden/hundert Ticks des klassischen Formats es
  // tun -- derselbe Grund, aus dem CLASSISCH ueberhaupt stabil misst.
  function hatzWelleScore(u,finale){
    const W=finale?HATZ_W_FINALE:(HATZ_W_REGEL||HATZ_W);
    const rauschen=finale?HATZ_RAUSCHEN_AKTUELL.finale:(HATZ_RAUSCH_REGEL!=null?HATZ_RAUSCH_REGEL:HATZ_RAUSCHEN_AKTUELL.nichtFinale);
    const wurf=(basis)=>basis*(1+(rr()-0.5)*2*rauschen);
    // ENDTEMPO-ANTEIL DER ZWISCHENWELLE (06.12., docs/design/spurt-mischung-pp-06-12.md): mit `W.endtempo` (nur Regel "kurz") ist der
    // Hauptwert der Zwischenwelle eine Mischung aus Antritt und Endtempo statt reinem Antritt -- sonst trug power ueber ANTRITT zu viel
    // und will/stamina (nur ueber ENDTEMPO) zu wenig. Ohne das Feld (Regel "alt", Kalibrierschnittstelle) bit-gleich wie vorher.
    const haupt=finale?(u.ENDTEMPO||0):(W.endtempo?(1-W.endtempo)*(u.ANTRITT||0)+W.endtempo*(u.ENDTEMPO||0):(u.ANTRITT||0));
    // SECHS UNABHAENGIGE WUERFE statt einem gemeinsamen (Kalibrierweg, s. Design-Dokument):
    // je einer fuer Antritt/Endtempo, die zwei Huerden (Technik/Wendigkeit), den Rempler
    // (Wucht), das Wegstecken (Robust) und das Stehen -- dieselbe Glaettung, die das
    // klassische Format ueber Dutzende Ticks/sieben Huerden ohnehin bekommt.
    return wurf(haupt*W.haupt) + wurf((u.TECHNIK||0)*W.technik) + wurf((u.WENDIGKEIT||0)*W.wendig)
         + wurf((u.WUCHT||0)*W.wucht) + wurf((u.ROBUST||0)*W.robust) + wurf((u.STEHEN||0)*W.stehen);
  }
  function baueHatz(){
    const SZ=spielzeitRegel();
    HATZ_WELLEN_DAUER=SZ.hatzWellenDauer; HATZ_NEUORDNUNG_DAUER=SZ.hatzNeuordnung; HATZ_SPANNE=0.92; HATZ_RAUSCH_REGEL=SZ.hatzRauschen!=null?SZ.hatzRauschen:null; HATZ_W_REGEL=SZ.hatzW||null;
    let aktiv=[...LAEUFER], naechsterRang=aktiv.length, welleIdx=0, letzteBleibt=null, t=0;
    HATZ_WELLEN=[];
    while(aktiv.length>2){
      const finale=aktiv.length<=4;
      const bewertet=aktiv.map(u=>({u,score:hatzWelleScore(u,finale)})).sort((a,b)=>a.score-b.score);
      // SPIELZEIT "kurz": die (einzige) Zwischenwelle scheidet alle bis auf vier aus statt je zwei.
      const rausN=finale?(aktiv.length-2):(SZ.hatzZwischenwellen>0?aktiv.length-4:Math.min(2,aktiv.length-2));
      const raus=bewertet.slice(0,rausN), bleibt=bewertet.slice(rausN);
      // Innerhalb der Rausgruppe: der schwaechste (Index 0, Note am niedrigsten) bekommt den
      // schlechtesten noch freien Rang.
      // SPIELZEIT "kurz": die Rausgruppe kann viele Laeufer umfassen (alle bis auf vier); der Schwaechste (Index 0) bekommt den schlechtesten Rang.
      // Die alte Regel (hoechstens zwei) vergibt sie umgekehrt und bleibt Zeichen fuer Zeichen so (Fingerabdruck SPIELZEIT-ALT).
      if(SZ.hatzZwischenwellen>0){ for(let i=0;i<raus.length;i++)raus[i].u.hatzRang=naechsterRang--; }
      else for(let i=0;i<raus.length;i++)raus[raus.length-1-i].u.hatzRang=naechsterRang--;
      t+=HATZ_WELLEN_DAUER;
      HATZ_WELLEN.push({welle:welleIdx, finale, ende:t, rausIds:raus.map(x=>x.u.id), revealed:false});
      aktiv=bleibt.map(x=>x.u); letzteBleibt=bleibt;
      if(!finale)t+=HATZ_NEUORDNUNG_DAUER;
      welleIdx++;
    }
    if(!HATZ_WELLEN.length)HATZ_WELLEN.push({welle:0, finale:true, ende:HATZ_WELLEN_DAUER, rausIds:[], revealed:false});
    // Die letzten (<=2) Laeufer: Reihenfolge aus der zuletzt berechneten Wellen-Note oben
    // ("letzteBleibt") -- oder, falls das Feld mit <=2 Laeufern startet (sehr kleine
    // Ersatzaufstellung, Edge-Case), eine letzte eigene Bewertung.
    const rest=(letzteBleibt?letzteBleibt.filter(x=>aktiv.includes(x.u))
      :aktiv.map(u=>({u,score:hatzWelleScore(u,true)}))).sort((a,b)=>a.score-b.score);
    if(SZ.hatzZwischenwellen>0){ for(let i=0;i<rest.length;i++)rest[i].u.hatzRang=naechsterRang--; }
    else for(let i=0;i<rest.length;i++)rest[rest.length-1-i].u.hatzRang=naechsterRang--;
    for(const u of LAEUFER)if(u.hatzRang==null)u.hatzRang=naechsterRang--; // Sicherheitsnetz
  }
  function hatzAktuelleWelle(){
    if(!HATZ_WELLEN)return null;
    return HATZ_WELLEN.find(w=>!w.revealed)||HATZ_WELLEN[HATZ_WELLEN.length-1]||null;
  }
  function stepSpurtHatz(dt){
    if(done)return;
    rennT+=dt;
    const letzte=HATZ_WELLEN[HATZ_WELLEN.length-1];
    for(const w of HATZ_WELLEN){
      if(w.revealed||rennT<w.ende)continue;
      w.revealed=true;
      for(const id of w.rausIds){
        const u=LAEUFER.find(x=>x.id===id); if(!u)continue;
        // `u.fertig`=Rang (s. Kopfkommentar), `u.raus`/`u.stolper` sind reine Anzeige --
        // dieselbe Dimm-/"liegt"-Behandlung, die Takeshi's Castle/ein Hürdensturz schon
        // bekommen (s. zeichneSpurt, "AUSGESCHIEDEN"/`down:u.stolper>0`). Niemand faellt
        // hier generisch nach vorn/hinten um (CLAUDE.md, PixelLab-Tod-Animationen): die
        // vom Fegearm Erwischten liegen sichtbar auf der Bahn, dieselbe Pose wie ein
        // Huerdensturz -- nicht die 0815-Umkipp-Variante, die der Abschnitt ausschliesst.
        u.fertig=u.hatzRang; u.raus=true; u.stolper=Math.max(u.stolper||0,1);
        rennFertig.push(u);
      }
      if(w===letzte){
        const rest=LAEUFER.filter(x=>x.fertig==null).sort((a,b)=>(a.hatzRang||99)-(b.hatzRang||99));
        for(const u of rest){ u.fertig=u.hatzRang; rennFertig.push(u); }
      }
    }
    // KOSMETISCHE POSITIONS-ANIMATION (reine Anzeige -- schreibt nur `u.pos`, nie
    // `u.fertig`/rr()/MOTOREN["spurt"].wert()). Ausgeschiedene bleiben stehen, wo der Arm
    // sie erwischt hat.
    const gesamtWellen=HATZ_WELLEN.length;
    for(const u of LAEUFER){
      if(u.raus)continue;
      const w=hatzAktuelleWelle();
      const localStart=w?w.ende-HATZ_WELLEN_DAUER:0;
      const frac=w?Math.max(0,Math.min(1,(rennT-localStart)/HATZ_WELLEN_DAUER)):1;
      const basis=w?(w.welle+frac)/gesamtWellen:1;
      const jitter=((u.id*53)%37)/37*0.015;
      u.pos=Math.max(0,Math.min(0.97, basis*HATZ_SPANNE+jitter));
      u.bahn=u.bahnZ;
    }
    if(rennT>=letzte.ende+0.05||rennFertig.length>=LAEUFER.length)done=true;
  }
  // SWEEP-ARM/BEDROHUNGS-OVERLAY (reine Zeichnung, kein rr()-Aufruf, kein Einfluss auf
  // u.pos/wert()/rho). Seit 17.11. zeichnet das bezahlte PixelLab-Bild
  // `falle_fegearm` den Arm (s. unten); der prozedurale Balken ist nur noch Rueckfall -- derselbe Balken, mit dem das Bahn-Chassis auch sonst Zustand
  // zeichnet (Hot-Seat-Podest, Ziellinie), damit kein Asset-Generierungsprojekt an einem
  // Format-Fundament haengt.
  function zeichneHatzUeberlagerung(){
    const w=hatzAktuelleWelle(); if(!w)return;
    const localStart=w.ende-HATZ_WELLEN_DAUER;
    const frac=Math.max(0,Math.min(1,(rennT-localStart)/HATZ_WELLEN_DAUER));
    // ETWAS HINTER DEM NACHZUEGLER, NIE AUF GLEICHER HOEHE (sonst verschwindet der duenne
    // Balken optisch unter den Laeufer-Sprites, die ERST NACH diesem Aufruf gezeichnet
    // werden, s. Kopfkommentar/PR-Beschreibung "Screenshot-Beleg"): der Arm bleibt 0,05
    // Streckenanteile HINTER der Welle, bis er sie im letzten Fuenftel der Welle einholt.
    const n=Math.max(1,BAHNEN_N());
    const y0=bahnY(0)-26, y1=bahnY(n-1)+26;
    const welleZielPos=Math.min(0.95,((w.welle+1)/Math.max(1,HATZ_WELLEN.length))*HATZ_SPANNE);
    const armPos=Math.max(0,welleZielPos-0.06+frac*0.06);
    const xPos=camX(armPos);
    ctx.save();
    if(aDa("falle_fegearm") && Math.max(1,y1-y0)>=(18+41)){
      // NUR-PIXELLAB-AUDIT 17.11.: der Arm ist das bezahlte PixelLab-Bild `falle_fegearm` (84x24,
      // liegend: Drehpfosten links, Warnstreifen-Ausleger, Pralltopf rechts) statt des roten
      // Balkens. Um 90 Grad gedreht haengt der Pfosten oben ueber Bahn 1, der Topf unten unter der
      // letzten Bahn; dazwischen wird der Warnstreifen-Abschnitt (x 18..31, zwei Streifenperioden)
      // gekachelt, damit der Arm jede Bahnzahl ueberspannt, ohne das Pixelraster zu ziehen. Die
      // Dringlichkeit (Alpha waechst mit frac) bleibt als roter Schein hinter dem Arm.
      // Doppelte Pixelgroesse (Z=2, ganzzahlig): bei 1x war der Ausleger nur ~8 px breit und las
      // sich schwaecher als der alte 18-px-Balken.
      const L=Math.max(1,y1-y0), img=aBild.falle_fegearm, KOPF=18, MUSTER=14, FUSS=41;
      // Z ganzzahlig: 2 wenn Kopf+Fuss (118 px) in die Bahnhoehe passen, sonst 1 (59 px); darunter
      // (sehr wenige Bahnen) greift der alte Balken im else-Zweig -- der Arm ragt nie unter die letzte Bahn.
      const Z=L>=(KOPF+FUSS)*2?2:1;
      ctx.fillStyle="rgba(200,20,20,"+(0.18+0.42*frac*frac).toFixed(3)+")";
      ctx.fillRect(xPos-18,y0,36,L);
      ctx.save(); ctx.translate(Math.round(xPos),Math.round(y0)); ctx.rotate(Math.PI/2);
      ctx.imageSmoothingEnabled=false;
      const mitte=Math.max(0,L-(KOPF+FUSS)*Z);
      ctx.drawImage(img,0,0,KOPF,24,0,-12*Z,KOPF*Z,24*Z);
      for(let d=0;d<mitte;d+=MUSTER*Z){ const s=Math.min(MUSTER*Z,mitte-d); ctx.drawImage(img,18,0,s/Z,24,KOPF*Z+d,-12*Z,s,24*Z); }
      ctx.drawImage(img,43,0,FUSS,24,KOPF*Z+mitte,-12*Z,FUSS*Z,24*Z);
      ctx.restore();
    } else {
      ctx.fillStyle="rgba(200,20,20,"+(0.30+0.45*frac*frac).toFixed(3)+")";
      ctx.fillRect(xPos-9,y0,18,Math.max(1,y1-y0));
      ctx.strokeStyle="rgba(255,220,60,0.9)"; ctx.lineWidth=2;
      ctx.strokeRect(xPos-9,y0,18,Math.max(1,y1-y0));
    }
    ctx.fillStyle="#fff"; ctx.font="bold 13px sans-serif"; ctx.textAlign="center";
    // QA 16.11. (Fix-Paket C): y0-8 (~51px) liegt unter dem Spiel-Anzeige-Balken; unterhalb der
    // Stationsetiketten (hudBandUnten()+9, Statistikzeile +18) in der naechsten freien Zeile.
    ctx.fillText(w.finale?"ENDSPURT":"FEGEARM",xPos,Math.max(y0-8,hudBandUnten()+30));
    ctx.restore();
  }

  // ===================================================================================
  // HYROX-STATIONEN (Format 3, 08.11.). Chris' Kritik an Spurt: "lame im Vergleich zu
  // Time Trial" -- und die Erinnerung, dass die sieben Stationen im Boden (Huerde/
  // Balken/Palisade/Seil/Wassergraben/Mauer/Strohballen, `BAHN_ART.spurt.hindernisBilder`/
  // `hindernisNamen`) heute reine Kulisse sind: JEDE von ihnen laeuft ueber denselben
  // generischen Huerden-Stolper (HUERDEN_TYP(i) aus `hindernisTypen`, unabhaengig vom
  // gezeigten Bild) -- eine "Wassergraben"-Station bremst mechanisch genauso wie eine
  // "Huerde", nur mit einem anderen Sprite darunter. Dieses Format macht die STATIONEN
  // selbst zur Mechanik, mit einer inhaltlich passenden Sub-Skill-Kombination je Gruppe --
  // Design/Kalibrierweg: docs/design/spurt-format-hyrox-stationen-08-11.md.
  //
  // RUNDKURS? NEIN -- dieselbe Entscheidung wie bei der Hatz (s. deren Kopfkommentar/
  // Design-Dokument Abschnitt 2): die Bahn bleibt LINEAR, die sieben Stationen liegen an
  // denselben Positionen wie heute (BA().hindernisse, 0,14..0,86 Streckenanteile).
  //
  // SIEBEN STATIONEN, DREI CHECKS. Sieben unabhaengige rr()-Wuerfe je Laeufer wuerden das
  // Ergebnis verwaschen (CLAUDE.md, "Mehr Ereignisse helfen fast nie" -- derselbe Befund,
  // der die Hatz von einem auf fuenf GROB passende Wuerfe je Welle gebracht hat, hier
  // andersherum: von sieben AUF drei). Gruppiert nach Inhalt, nicht nach Position:
  //   TECHNIK  (Huerde + Balken)              -- TECHNIK/WENDIGKEIT (bestehendes Rezept)
  //   KLETTERN (Palisade + Seil)               -- TECHNIK/ROBUST (Grip & Durchhalten)
  //   KRAFT    (Wassergraben + Mauer + Strohballen) -- WUCHT/STEHEN (Schieben/Tragen/Kaelte aushalten)
  // Jede Gruppe liest AUSSCHLIESSLICH die sieben bestehenden Spurt-Sub-Skills (s. "DIE
  // SIEBEN ROLLEN" am Kopf von BAHN_ART, dasselbe Rezept wie Klassisch/Hatz) -- keine neue
  // Sub-Skill-Formel, nur eine andere KOMBINATION, exakt wie bei der Hatz.
  //
  // `u.fertig` TRAEGT HIER EINE ECHTE ZEIT (wie Klassisch/Time-Trial), KEINEN RANG (anders
  // als die Hatz): `baueHyroxStationen()` berechnet je Laeufer einmal, deterministisch aus
  // der Renn-Saat, eine Zielzeit `u.hyroxZeit` aus Grundtempo (ANTRITT/ENDTEMPO) minus den
  // drei Stationschecks. `stepSpurtHyrox()` laesst die Uhr laufen und traegt `u.fertig`
  // ein, sobald `rennT` die Zielzeit erreicht -- MOTOREN["spurt"].wert() (der generische
  // Bahn-Zweig, unveraendert) sortiert danach aufsteigend nach `bahnZeit(u)=u.fertig`
  // (startT ist bei Spurt immer 0) und vergibt -(Platz). Kein eigener wert()-Zweig noetig.
  const HYROX_MIN_SEK=6;
  // NAHKAMERA-KONSTANTEN/-HELFER (Nahkamera-PR, 08.11.): hier statt lokal in kameraUpdate()
  // deklariert, weil zeichneHyroxUeberlagerung() (Rangleiste, s. dort) dieselbe Stations-
  // zuordnung braucht, um zu markieren, wer gerade im Kamera-Ausschnitt steht -- eine Quelle
  // statt zweier Kopien, die auseinanderlaufen koennten.
  const HYROX_CAM_SCHNITT_SEK=3.5;
  // HALLENRUNDE-NAHKAMERA, EIGENER SCHNITT-TAKT (Stufe 2, Design-Dokument 8.3): Nebenbefund
  // 2.4 -- `HYROX_CAM_SCHNITT_SEK=3,5` ist Simulationszeit und ergab mit
  // `ZEIT_DEHNUNG.spurt=11,14` real ~39s statt der beabsichtigten 3-4s. Fuer die neue Halle
  // gilt deshalb eine EIGENE, kleinere Konstante (0,8 Sim-s ≈ 9s Zuschauzeit) statt die Bahn-
  // Konstante einfach wiederzuverwenden. Die Bahn-Nahkamera (Ansicht "bahn") bleibt bei ihren
  // 3,5s -- sie zu aendern ist nicht Teil dieser PR, nur als Befund festgehalten.
  const HYROX_HALLE_SCHNITT_SEK=0.8;
  // Naechstgelegene Station zu einer Rennposition, per Minimalabstand (kein Schwellwert) -- s.
  // ausfuehrliche Begruendung am kameraUpdate()-Hyrox-Zweig (Entscheidung 1): ordnet JEDEN
  // Laeufer genau einer Station zu, auch wenn er weit von allen entfernt zwischen zwei
  // Stationen steht.
  function hyroxNaechsteStation(pos){
    let bi=0, bd=Infinity;
    for(let i=0;i<HYROX_STATIONEN.length;i++){
      const d=Math.abs(pos-HYROX_STATIONEN[i].pos);
      if(d<bd){bd=d;bi=i;}
    }
    return bi;
  }
  // BASIS/SKALA MUTIERBAR NUR UEBER window.__arena.hyroxGewichte({...}) -- Objekte statt
  // simplen `const`s, dasselbe Muster wie HATZ_RAUSCHEN_AKTUELL (s. dort).
  const HYROX_BASIS_SEK_AKTUELL={wert:26}, HYROX_SKALA_SEK_AKTUELL={wert:0.165};
  // KOMBINATIONSGEWICHTE (Kalibrierweg: docs/design/spurt-format-hyrox-stationen-08-11.md
  // Abschnitt 5). `pace` ist die Strecke zwischen den Stationen (Antritt/Endtempo-Mix wie
  // im klassischen Format), die drei Stationsgewichte zusammen tragen die Haelfte des
  // Scores -- die Stationen sollen wirklich etwas kosten, nicht nur ein kleiner Zuschlag
  // neben dem Lauftempo sein. MUTIERBAR NUR UEBER window.__arena.hyroxGewichte({...}).
  // SPURT-MISCHUNG PP (06.12., docs/design/spurt-mischung-pp-06-12.md): vorher {pace .40, technik .20, kletter .20, kraft .20}, Strecke
  // 0,55 Antritt / 0,45 Endtempo, Kraft 0,55 Wucht / 0,45 Stehen -- power ueber Antritt/Wucht zu hoch, will/stamina/torment zu niedrig
  // (HYROX allein Pp 18,4/20,5/19,4 in drei Stroemen). Jetzt mehr Endtempo auf der Strecke, mehr Stehen an den Kraftstationen, weniger
  // Technikstation: Pp 7,1/7,3/9,0.
  const HYROX_W={pace:0.44, technik:0.10, kletter:0.24, kraft:0.22, endtempo:0.65, kraftStehen:0.55};
  const HYROX_RAUSCHEN_AKTUELL={wert:0.18};
  // DREI UNABHAENGIGE WUERFE statt sieben (Kalibrierweg, s. Design-Dokument) -- je einer
  // fuer die Strecke und die drei Stationsgruppen, dieselbe Glaettung wie bei der Hatz
  // (fuenf Wuerfe statt einem je Welle).
  function hyroxScore(u){
    const W=HYROX_W, rauschen=HYROX_RAUSCHEN_AKTUELL.wert;
    const wurf=(basis)=>basis*(1+(rr()-0.5)*2*rauschen);
    // ENDTEMPO-ANTEIL DER STRECKE und STEHEN-ANTEIL DER KRAFTSTATIONEN als Gewichte (06.12., docs/design/spurt-mischung-pp-06-12.md).
    const pace=(1-W.endtempo)*(u.ANTRITT||0)+W.endtempo*(u.ENDTEMPO||0);
    // TECHNIK-STATIONEN (Huerde+Balken): Tritt-Technik und Balance -- dasselbe Paar, das
    // der klassische Huerdenlauf an jeder Huerde schon nutzt.
    const technik=0.6*(u.TECHNIK||0)+0.4*(u.WENDIGKEIT||0);
    // KLETTER-STATIONEN (Palisade+Seil): ueberwiegend ROBUST (Festhalten/Durchhalten unter
    // Schmerz -- health/torment/will/dex), TECHNIK nur als Nebenweg (wer wenig Grip hat,
    // kommt ueber geschickte Technik trotzdem rueber, nur langsamer) -- "mehrere Wege zum
    // Erfolg" (CLAUDE.md).
    const kletter=0.3*(u.TECHNIK||0)+0.7*(u.ROBUST||0);
    // KRAFT-STATIONEN (Wassergraben+Mauer+Strohballen): Schieben/Tragen (WUCHT) als
    // Primaerweg, STEHEN (Kaelte/Erschoepfung aushalten) als zweiter Kanal -- die drei
    // haertesten Stationen am Streckenende, bewusst zusammengefasst statt dreifach
    // gewuerfelt.
    const kraft=(1-W.kraftStehen)*(u.WUCHT||0)+W.kraftStehen*(u.STEHEN||0);
    // VIER TEILWERTE ZUSAETZLICH FESTHALTEN (Hallenrunde-PR, Design-Dokument Abschnitt 5.2):
    // rein kosmetisch fuer hyroxFahrplan() -- die Summe/Reihenfolge der vier wurf()-Aufrufe
    // bleibt WORT FUER WORT dieselbe Gleitkommarechnung wie vorher (JS wertet
    // a+b+c+d linksassoziativ und von links nach rechts aus), also bitgleich zu
    // u.hyroxZeit. KEIN zusaetzlicher rr()-Aufruf.
    const a=wurf(pace*W.pace), b=wurf(technik*W.technik), c=wurf(kletter*W.kletter), d=wurf(kraft*W.kraft);
    u.hyroxTeile={lauf:a, technik:b, kletter:c, kraft:d};
    return a+b+c+d;
  }
  // STATIONSLISTE FUER DIE ZEICHNUNG (reine Anzeige -- dieselben sieben Positionen/Bilder/
  // Namen wie BA().hindernisse/hindernisBilder/hindernisNamen, nur mit ihrer Gruppe
  // (Technik/Klettern/Kraft) markiert, damit die Ueberlagerung zeigen kann, WELCHER Check
  // gerade zaehlt). Kein Einfluss auf rr()/wert()/u.hyroxZeit -- die liegen schon fest,
  // bevor dieses Array gebaut wird.
  const HYROX_GRUPPE_JE_STATION=["technik","technik","kletter","kletter","kraft","kraft","kraft"];
  // ================= FAHRPLAN (Hallenrunde-PR, Design-Dokument Abschnitt 5) =================
  // Zerlegt `u.hyroxZeit` -- bitgleich -- in Lauf-/Roxzone-/Stationsabschnitte, damit die
  // Figur an einer Station wirklich LANGSAMER vorankommt statt mit konstantem Tempo
  // durchzugleiten. `u.pos = rennT/z` BLEIBT die Wertungsgroesse (Abschnitt 9) -- gezeichnet
  // wird ab hier aus `hyroxZustand(u).s`, einer reinen Lesegroesse ohne jeden rr()-Aufruf.
  //
  // Anteile je Abschnittsart INNERHALB des Budgets einer Stationsgruppe (5.4): auf der
  // Hallenrunde teilt sich das Budget in Roxzone/Zwischenweg/Arbeit, auf der GERADEN BAHN
  // (kein Rox/Zone-Konzept, 7.1) geht das ganze Gruppenbudget in die Arbeitsabschnitte.
  const HYROX_ANTEIL_ROX=0.30, HYROX_ANTEIL_ZONE=0.10, HYROX_ANTEIL_ARBEIT=0.60;
  const HYROX_ANTEILE_HALLE={rox:HYROX_ANTEIL_ROX, zone:HYROX_ANTEIL_ZONE, arbeit:HYROX_ANTEIL_ARBEIT};
  const HYROX_ANTEILE_BAHN={arbeit:1};
  // Eine Arbeitsbewegung (Schub/Zug/Sprung) je 0,12 Sim-s (~1,3 Zuschau-s bei Dehnung 11,14) --
  // `hyroxZustand().prog` laeuft damit SCHLEIFEND 0..1 ueber die ganze Stationsdauer, statt
  // (wie vorher `hyroxProg`) ueber ein einziges 0,4-s-Fenster.
  const HYROX_ARBEIT_TAKT_SEK=0.12;
  // 1-D-ABSCHNITTSPLAN AUF DER GERADEN BAHN (7.1): Lauf bis pos_i-0,02, Arbeit pos_i+-0,02,
  // kein Rox/Zone. Positions-Deltas dienen als "Laenge" -- dimensionslos, nur das
  // Verhaeltnis zaehlt (dieselbe Rolle wie Quellpixel-Laenge auf der Hallenrunde). Haengt
  // nur an BA().hindernisse (fest, kein Seed) -- einmal gebaut, wiederverwendet.
  let HYROX_WEG_BAHN=null;
  function baueHyroxWegBahn(){
    const pos=(BA().hindernisse||[]).slice(), HALB=0.02;
    const abschnitte=[]; let s0=0;
    pos.forEach((p,i)=>{
      const a=Math.max(s0,p-HALB), b=Math.min(1,p+HALB);
      if(a>s0)abschnitte.push({art:"lauf", gruppe:null, station:-1, lauf:0, s0, s1:a, laenge:a-s0});
      abschnitte.push({art:"arbeit", gruppe:HYROX_GRUPPE_JE_STATION[i%HYROX_GRUPPE_JE_STATION.length],
        station:i, lauf:0, s0:a, s1:b, laenge:b-a});
      s0=b;
    });
    if(s0<1)abschnitte.push({art:"lauf", gruppe:null, station:-1, lauf:0, s0, s1:1, laenge:1-s0});
    return {abschnitte};
  }
  // Teilt `roh` (die vier normierten Zeitbudgets) auf eine Abschnittsliste auf -- dieselbe
  // Funktion fuer die Halle (6.3) und die gerade Bahn (oben), nur mit verschiedener
  // `anteile`-Tabelle. `lauf`-Abschnitte bekommen IMMER das volle Laufbudget, proportional
  // zur Weglaenge; `rox`/`zone` proportional zur Weglaenge INNERHALB ihrer Gruppe;
  // `arbeit` zu GLEICHEN Teilen auf die Stationen ihrer Gruppe (2/2/3).
  function hyroxVerteileZeit(abschnitte, roh, anteile){
    const sumLen={}, cntArbeit={}; let sumLauf=0;
    for(const a of abschnitte){
      if(a.art==="lauf"){ sumLauf+=a.laenge; continue; }
      const key=a.art+":"+a.gruppe;
      sumLen[key]=(sumLen[key]||0)+a.laenge;
      if(a.art==="arbeit")cntArbeit[a.gruppe]=(cntArbeit[a.gruppe]||0)+1;
    }
    return abschnitte.map((a)=>{
      if(a.art==="lauf")return sumLauf>0?roh.lauf*(a.laenge/sumLauf):0;
      const frac=anteile[a.art]!=null?anteile[a.art]:1;
      if(a.art==="arbeit")return frac*roh[a.gruppe]/(cntArbeit[a.gruppe]||1);
      const key=a.art+":"+a.gruppe, sum=sumLen[key]||1;
      return frac*roh[a.gruppe]*(a.laenge/sum);
    });
  }
  // Baut `u.hyroxPlan` aus den vier in hyroxScore() festgehaltenen Teilwerten -- KEIN
  // rr()-Aufruf, reine Funktion von bereits feststehenden Werten (Design-Dokument 5.3/9).
  // `f` normiert exakt auf `u.hyroxZeit`; der letzte Abschnitt bekommt den Rundungsrest
  // zugeschlagen (5.4), damit `t0[n]===u.hyroxZeit` bitgleich gilt.
  function hyroxFahrplan(u){
    const B=HYROX_BASIS_SEK_AKTUELL.wert, k=HYROX_SKALA_SEK_AKTUELL.wert, Wg=HYROX_W, T=u.hyroxTeile;
    const roh={lauf:Wg.pace*B-k*T.lauf, technik:Wg.technik*B-k*T.technik,
               kletter:Wg.kletter*B-k*T.kletter, kraft:Wg.kraft*B-k*T.kraft};
    for(const g in roh)roh[g]=Math.max(0.15*(g==="lauf"?Wg.pace:Wg[g])*B, roh[g]);
    const f=u.hyroxZeit/(roh.lauf+roh.technik+roh.kletter+roh.kraft);
    for(const g in roh)roh[g]*=f;
    const halle=!!HYROX_WEG, weg=halle?HYROX_WEG:HYROX_WEG_BAHN, anteile=halle?HYROX_ANTEILE_HALLE:HYROX_ANTEILE_BAHN;
    const A=weg.abschnitte, dauer=hyroxVerteileZeit(A,roh,anteile);
    const n=A.length, t0=new Float64Array(n+1);
    for(let i=0;i<n;i++)t0[i+1]=t0[i]+Math.max(1e-6,dauer[i]);
    if(n>0)t0[n]=u.hyroxZeit;
    return {t0, A};
  }
  // Zustand zum Zeitpunkt `rennT`: Bogenlaengen-Anteil `s` (0..1, dieselbe Bedeutung wie
  // `u.pos`), Abschnittsart/-gruppe/-station, `prog` (0..1 schleifend waehrend der Arbeit).
  // Reine Lesefunktion, kein rr()-Aufruf, kein Schreibzugriff.
  function hyroxZustand(u){
    const P=u.hyroxPlan;
    if(!P||!P.A.length)return {s:u.pos||0, art:"lauf", gruppe:null, station:-1, lauf:0, prog:0, j:-1};
    const A=P.A, t=Math.min(rennT, u.hyroxZeit);
    let lo=0, hi=P.t0.length-1;
    while(hi-lo>1){ const m=(lo+hi)>>1; if(P.t0[m]<=t)lo=m; else hi=m; }
    const j=Math.min(lo, A.length-1), seg=A[j];
    const span=Math.max(1e-9, P.t0[j+1]-P.t0[j]);
    const frac=Math.max(0,Math.min(1,(t-P.t0[j])/span));
    const s=seg.s0+(seg.s1-seg.s0)*frac;
    const prog=seg.art==="arbeit" ? (((t-P.t0[j])/HYROX_ARBEIT_TAKT_SEK)%1) : 0;
    return {s, art:seg.art, gruppe:seg.gruppe||null, station:seg.station??-1, lauf:seg.lauf||0, prog, j};
  }

  // ================= HYROX-ARENA (Variante B, 17.11., docs/design/hyrox-optik-konzept-17-11.md 3.4) =============
  // Der Quellraum ist jetzt die Leinwand selbst: HALLE_QW x HALLE_QH = 1240 x 470 = das Breitformat der
  // PixelLab-Arena `public/sprites/arena/hyrox_arena.jpg` (792x300, wie die I-Spy-Hallen auf die Leinwand
  // gezogen). HALLE_S bleibt als Faktor Quellraum->Welt erhalten (jetzt 1), damit alle Stellen, die in
  // Quellpixeln rechnen und mit HALLE_S multiplizieren, unveraendert gueltig sind. Die Kamera ist die
  // FESTE TOTALE (Zoom 1, Mitte der Leinwand); der alte Regie-Zweig (Schnitte auf Zonen, stufenloser Zoom)
  // bleibt hinter HYROX_REGIE_AN=false im Code stehen und ist der Haken fuer Variante C.
  const HALLE_QW=1240, HALLE_QH=470;
  const HALLE_S=W/HALLE_QW;
  const HALLE_ZOOM_MIN=H/(HALLE_QH*HALLE_S), HALLE_ZOOM_MAX=2;
  const HYROX_REGIE_AN=false;
  // Breite quer zur Laufrichtung je Abschnittsart/-gruppe (Quellpixel): Laufrunde 56, Roxzone 30, je Insel
  // vier (TECHNIK, KRAFT) bzw. drei (KLETTERN) Bahnen in einem 188 px hohen Feld.
  const HYROX_BREITE_ART={lauf:56, rox:30};
  const HYROX_BREITE_GRUPPE={technik:188, kraft:188, kletter:188};
  // Geometrie der Arena (Quellpixel = Leinwandpixel). Ring: Mittellinie der Laufrunde; Inseln: die drei
  // Stationsfelder in einer Reihe, Mittellinie y=INS_Y; Bahnen je Insel 4/3/4.
  const HYROX_RING={l:78, r:1168, o:164, u:438, rad:44, brt:56};
  const HYROX_INSEL_Y=305, HYROX_INSEL_H=200;
  // INSELN IN DER LINKEN HAELFTE (Opus-Review #1550, S2/S4): die drei Felder sitzen nahe beieinander, rechts davon
  // bleibt Auslauf. Grund ist das Tempo: der Fahrplan (HYROX_ZEITWEG) gibt je Abschnitt die ZEIT vor, die Geometrie
  // die Strecke -- Kraft-OUT (Zeitanteil gross) hatte nur ~140 px Weg, Kraft-IN (Zeitanteil klein) ~970 px. Mit
  // Inseln weiter links wird der IN-Weg zur Kraft-Insel kuerzer und der OUT-Weg zur Startlinie laenger.
  const HYROX_INSELN={
    technik:{x0:150, x1:395, bahnen:4},
    kletter:{x0:424, x1:670, bahnen:3},
    kraft:{x0:698, x1:925, bahnen:4},
  };
  // Mitte der Gassen zwischen den Inseln (Auf-/Abstieg zur Roxzone-Bahn) und Ende der Roxzone-Linie (OUT/START).
  const HYROX_GASSE=[409, 684, 939];
  const HYROX_X_AUS=1100;
  // Die sieben Geraete (Mitte x je Station, die vier/drei Bahnen darunter). Reihenfolge = Stationsnummer.
  // Echte HYROX-Stationen (Rudern entfaellt: im Figurenbestand gibt es keine Sitzpose). Die x-Werte sind so
  // gewaehlt, dass die Zonen zwischen den Geraeten im Verhaeltnis der Fahrplan-Zeitanteile liegen (S2).
  const HYROX_GERAETE=[
    {x:215, gruppe:"technik", name:"BURPEE BROAD JUMPS", bild:"hyrox_burpee"},
    {x:306, gruppe:"technik", name:"WALL BALLS",         bild:"hyrox_wallball"},
    {x:499, gruppe:"kletter", name:"SKIERG",             bild:"hyrox_skierg"},
    {x:598, gruppe:"kletter", name:"SLED PULL",          bild:"hyrox_schlitten_zug"},
    {x:757, gruppe:"kraft",   name:"SLED PUSH",          bild:"hyrox_schlitten_schub"},
    {x:814, gruppe:"kraft",   name:"FARMERS CARRY",      bild:"hyrox_farmers"},
    {x:871, gruppe:"kraft",   name:"SANDBAG LUNGES",     bild:"hyrox_sandsack"},
  ];
  // ZEITPARAMETRISIERUNG DES FAHRPLANS (unveraendert seit der Hallenrunde, 09.11.): je Abschnitt
  // [s0, s1, laenge] der urspruenglichen 1680x960-Wegtabelle. `hyroxVerteileZeit()` teilt die Zielzeit
  // nach diesen Laengen auf (Lauf proportional zur Weglaenge, Roxzone/Zone proportional innerhalb ihrer
  // Gruppe, Arbeit zu gleichen Teilen) -- die ZEITANTEILE des Fahrplans bleiben damit exakt die der
  // Hallenrunde (Konzept 4/R1: "nur Koordinaten und Zeichnung aendern sich"), und `u.hyroxPlan`, das die
  // Wertungs-Fingerabdruck-Probe mitliest, bleibt bitgleich. `s` ist also eine ZEITKOORDINATE; die
  // Zeichenposition ordnet hallenXY() je Abschnitt dem Weg der Arena B zu (gleicher Abschnittsanteil
  // entlang des NEUEN Wegstuecks). Aendert man diese Tabelle, aendert man das Fahrplan-Timing -- nicht
  // die Arena-Geometrie (die steht in HYROX_RING/HYROX_INSELN und baueHyroxWeg()).
  const HYROX_ZEITWEG=[
    [0,0.20021518861914428,3710.6570446703145], [0.20021518861914428,0.207769140943286,140], [0.207769140943286,0.21366789371819053,109.32361670424825],
    [0.21366789371819053,0.2179844379034144,80], [0.2179844379034144,0.2206822780191793,50], [0.2206822780191793,0.2279664463317445,134.99999999999955],
    [0.2279664463317445,0.23228299051696835,80], [0.23228299051696835,0.24172543092214552,175], [0.24172543092214552,0.3404704501501704,1830.0754490787958],
    [0.3404704501501704,0.34802440247431216,140], [0.34802440247431216,0.5482395910934568,3710.65704467032], [0.5482395910934568,0.5581602735367631,183.86342439892178],
    [0.5581602735367631,0.5667933619072107,160], [0.5667933619072107,0.5689516339998227,40], [0.5689516339998227,0.5797429944628824,200],
    [0.5797429944628824,0.5829804026018002,60], [0.5829804026018002,0.5921530589954008,170], [0.5921530589954008,0.6057233477035456,251.5028342273963],
    [0.6057233477035456,0.8059385363226914,3710.657044670341], [0.8059385363226914,0.8718504686846767,1221.5685424949243], [0.8718504686846767,0.8737389567657122,35],
    [0.8737389567657122,0.8780555009509361,80], [0.8780555009509361,0.879674205020395,30], [0.879674205020395,0.8829116131593129,60],
    [0.8829116131593129,0.8845303172287718,30], [0.8845303172287718,0.8888468614139957,80], [0.8888468614139957,0.8907353494950311,35],
    [0.8907353494950311,0.972068491794487,1507.3751373215819], [0.972068491794487,1,517.6642611675634]
  ];
  // Baut die 29-Abschnitte-Wegtabelle im Quellraum (= Leinwandpixel, s. HALLE_QW): eine gemeinsame Mittellinie
  // fuer alle zwoelf Laeufer, analytisch abgetastete Viertelboegen, Geraden direkt. ABSCHNITTSLISTE (Art,
  // Gruppe, Station, Reihenfolge) und damit die Zeitanteile je Abschnitt sind exakt die der Hallenrunde
  // (Hallenrunde-PR 6.3) -- NEU sind nur die KOORDINATEN der Arena B (17.11.): ein Ring aus drei Seiten
  // und der Roxzone-Bahn unten, darin drei Inseln in einer Reihe, alle Inseln von links nach rechts
  // durchlaufen. IN-Bogen links an der Laufrunde, OUT/START unten rechts, ZIEL rechts an der Runde.
  // Haengt nur an fester Geometrie (kein Seed) -- wird deshalb nur einmal gebaut (s. baueHyroxStationen()).
  function baueHyroxWeg(){
    const pts=[]; const abschnitte=[];
    const push=(x,y)=>{ const p={x,y};
      if(!pts.length||Math.hypot(p.x-pts[pts.length-1].x,p.y-pts[pts.length-1].y)>1e-6)pts.push(p); };
    const R=HYROX_RING, rad=R.rad, yI=HYROX_INSEL_Y, yIn=290, xAus=HYROX_X_AUS, G=HYROX_GASSE;
    const gx=(i)=>HYROX_GERAETE[i].x;
    // Viertelbogen um (cx,cy) mit Radius `rad`, von Winkel a0 nach a1 (Grad), 8 Stuetzpunkte.
    const arc=(cx,cy,a0,a1)=>{ const n=8;
      for(let k=1;k<=n;k++){ const a=(a0+(a1-a0)*k/n)*Math.PI/180;
        push(cx+Math.cos(a)*rad, cy+Math.sin(a)*rad); } };
    // Eine Laufrunde: von OUT/START (xAus, unten) gegen den Uhrzeigersinn um die rechte, obere und linke
    // Seite bis zum IN-Bogen links (R.l, yIn).
    const runde=()=>{ push(R.r-rad,R.u); arc(R.r-rad,R.u-rad,90,0); push(R.r,R.o+rad); arc(R.r-rad,R.o+rad,0,-90);
      push(R.l+rad,R.o); arc(R.l+rad,R.o+rad,-90,-180); push(R.l,yIn); };
    // Die Laufrunden 2 und 3 laufen durch den IN-Bogen weiter bis in die untere linke Ecke (R.l+rad, R.u): die
    // Strecke gehoert zur Runde, nicht zur Roxzone. Grund (S2): die Zeitanteile von Kletter-/Kraft-IN sind klein, der
    // Weg dorthin ist lang -- die Runde nimmt den ersten Teil des Wegs mit (~10 % mehr Weg in 2 von 4 Runden).
    const ecke=()=>{ push(R.l,R.u-rad); arc(R.l+rad,R.u-rad,180,90); };
    // Abschnitt anlegen: Weg ab dem letzten Punkt, Index-Grenzen in `seg` (unten).
    const teil=(art,gruppe,station,lauf,fn)=>{ const i0=pts.length-1; fn();
      abschnitte.push({art,gruppe,station,lauf,i0,i1:pts.length-1}); };
    // Weg in der unteren Ringbahn nach rechts bis zur Gasse x (Kletter-/Kraft-Insel) und durch die Gasse hinauf.
    const unten=(xGasse)=>{ push(xGasse-45,R.u); push(xGasse-14,R.u-12);
      push(xGasse,R.u-38); push(xGasse,yI+15); push(xGasse+13,yI); };
    // Weg von der Insel hinunter durch die Gasse hinter ihr und auf der unteren Ringbahn nach rechts.
    const aus=(xGasse,yUnten,xBis)=>{ push(xGasse,yI+15); push(xGasse,R.u-yUnten); push(xGasse+16,R.u); push(xBis,R.u); };
    // Arbeitsstrecke eines Geraets: +-hw um die Geraetemitte (Station = Index in HYROX_GERAETE).
    const HWT=14, HWK=8;
    push(xAus,R.u);                                                          // Start
    teil("lauf",null,-1,1, runde);                                           // 1  Lauf 1
    teil("rox","technik",-1,0, ()=>{ push(R.l+8,yIn+13); push(R.l+42,yI); });  // 2  IN-Bogen
    teil("rox","technik",-1,0, ()=>{ push(165,yI); });                       // 3
    teil("zone","technik",-1,0, ()=>{ push(gx(0)-HWT,yI); });                // 4
    teil("arbeit","technik",0,0, ()=>{ push(gx(0)+HWT,yI); });               // 5  Burpee Broad Jumps
    teil("zone","technik",-1,0, ()=>{ push(gx(1)-HWT,yI); });                // 6
    teil("arbeit","technik",1,0, ()=>{ push(gx(1)+HWT,yI); });               // 7  Wall Balls
    teil("zone","technik",-1,0, ()=>{ push(HYROX_INSELN.technik.x1,yI); });  // 8
    teil("rox","technik",-1,0, ()=>{ aus(G[0],28,xAus-60); });               // 9
    teil("rox","technik",-1,0, ()=>{ push(xAus,R.u); });                     // 10 OUT-Bogen
    teil("lauf",null,-1,2, ()=>{ runde(); ecke(); });                        // 11 Lauf 2
    teil("rox","kletter",-1,0, ()=>{ unten(G[0]); });                        // 12 IN
    teil("zone","kletter",-1,0, ()=>{ push(gx(2)-HWT,yI); });                // 13
    teil("arbeit","kletter",2,0, ()=>{ push(gx(2)+HWT,yI); });               // 14 SkiErg
    teil("zone","kletter",-1,0, ()=>{ push(gx(3)-HWT,yI); });                // 15
    teil("arbeit","kletter",3,0, ()=>{ push(gx(3)+HWT,yI); });               // 16 Sled Pull
    teil("zone","kletter",-1,0, ()=>{ push(HYROX_INSELN.kletter.x1,yI); });  // 17
    teil("rox","kletter",-1,0, ()=>{ aus(G[1],28,xAus-60); push(xAus,R.u); }); // 18 OUT
    teil("lauf",null,-1,3, ()=>{ runde(); ecke(); });                        // 19 Lauf 3
    teil("rox","kraft",-1,0, ()=>{ unten(G[1]); });                          // 20 IN
    teil("zone","kraft",-1,0, ()=>{ push(gx(4)-HWK,yI); });                  // 21
    teil("arbeit","kraft",4,0, ()=>{ push(gx(4)+HWK,yI); });                 // 22 Sled Push
    teil("zone","kraft",-1,0, ()=>{ push(gx(5)-HWK,yI); });                  // 23
    teil("arbeit","kraft",5,0, ()=>{ push(gx(5)+HWK,yI); });                 // 24 Farmers Carry
    teil("zone","kraft",-1,0, ()=>{ push(gx(6)-HWK,yI); });                  // 25
    teil("arbeit","kraft",6,0, ()=>{ push(gx(6)+HWK,yI); });                 // 26 Sandbag Lunges
    teil("zone","kraft",-1,0, ()=>{ push(HYROX_INSELN.kraft.x1,yI); });      // 27
    teil("rox","kraft",-1,0, ()=>{ aus(G[2],23,xAus); });                    // 28 OUT
    teil("lauf",null,0,0, ()=>{ push(R.r-rad,R.u); arc(R.r-rad,R.u-rad,90,0); push(R.r,yI); }); // 29 Schluss
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
    const len=cum[cum.length-1];
    // `seg`: Strecke (Weglaenge ab Start) von Anfang und Ende jedes Abschnitts im NEUEN Weg -- bewusst
    // neben `abschnitte` statt darin, damit die Abschnittsobjekte (Teil von u.hyroxPlan) unveraendert bleiben.
    const seg=abschnitte.map(a=>({c0:cum[a.i0], c1:cum[a.i1]}));
    abschnitte.forEach((a,j)=>{ const z=HYROX_ZEITWEG[j]; a.s0=z[0]; a.s1=z[1]; a.laenge=z[2]; delete a.i0; delete a.i1; });
    return {pts, cum, len, abschnitte, seg};
  }
  // Zeichenposition zur Zeitkoordinate s: Abschnitt suchen, den Anteil darin auf das neue Wegstueck
  // abbilden (s. HYROX_ZEITWEG), Punkt und Tangente aus der neuen Wegtabelle.
  function hallenXY(s){
    const W_=HYROX_WEG, A=W_.abschnitte, j=hyroxAbschnittBeiS(A,Math.max(0,Math.min(1,s))), a=A[j], g=W_.seg[j];
    const f=a.s1>a.s0?Math.max(0,Math.min(1,(s-a.s0)/(a.s1-a.s0))):0;
    return tabelleXY(W_,(g.c0+(g.c1-g.c0)*f)/W_.len);
  }
  // Abschnittsindex zu einer Bogenlaengen-Position s (0..1) -- eigene, von hyroxZustand()
  // UNABHAENGIGE Suche (die liest u.hyroxPlan/rennT, hier geht es rein um die GEOMETRIE bei
  // einem gegebenen s, das auch von einer anderen Figur/einem anderen Zeitpunkt stammen kann).
  function hyroxAbschnittBeiS(A,s){
    let lo=0,hi=A.length-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(A[m].s0<=s)lo=m; else hi=m; }
    return (hi<A.length&&A[hi].s0<=s)?hi:lo;
  }
  const hyroxBreiteWert=(a)=>a.art==="lauf"?HYROX_BREITE_ART.lauf:(a.art==="rox"?HYROX_BREITE_ART.rox:(HYROX_BREITE_GRUPPE[a.gruppe]||HYROX_BREITE_ART.lauf));
  // Breite quer zur Laufrichtung bei Bogenlaengen-Position s, ueber die ersten HYROX_BLENDE (40) Quellpixel
  // der neuen Breite linear zur vorigen Breite uebergeblendet (6.4), damit niemand springt. Der Uebergang beginnt
  // am ersten Abschnitt der Reihe mit gleicher Breite (Review #1550): die kurzen Zonen der Arena B (30-70 px) sind
  // kuerzer als 60 px, die Blende lief vorher an jeder Abschnittsgrenze neu an und sprang dabei.
  const HYROX_BLENDE=40;
  function hyroxBreite(s){
    const A=HYROX_WEG.abschnitte, j=hyroxAbschnittBeiS(A,s), a=A[j], w1=hyroxBreiteWert(a);
    let j0=j; while(j0>0&&hyroxBreiteWert(A[j0-1])===w1)j0--;
    if(j0===0)return w1;
    const g=HYROX_WEG.seg[j], f=a.s1>a.s0?Math.max(0,Math.min(1,(s-a.s0)/(a.s1-a.s0))):0;
    const distIn=g.c0+f*(g.c1-g.c0)-HYROX_WEG.seg[j0].c0;
    if(distIn>=HYROX_BLENDE)return w1;
    return hyroxBreiteWert(A[j0-1])+(w1-hyroxBreiteWert(A[j0-1]))*(distIn/HYROX_BLENDE);
  }

  // Zeichenposition (Quellpixel) eines Laeufers mit Bahn `bahnZ` bei Zeitkoordinate `s` im Abschnitt der Gruppe `gruppe`.
  // IN DEN INSELN AUF DIE GERAETE-REIHEN (Review #1550, S1): die zwoelf Laeufer verteilten sich gleichmaessig ueber die
  // ganze Inselbreite und standen zwischen den vier/drei Geraete-Reihen. Hier bekommt jeder die Reihe `bahnZ % n`
  // (n = Reihen der Insel, hyroxBahnY); je breiter die Bahn gerade ist (56 Runde -> 188 Insel), desto mehr gilt die
  // Reihe, damit der Uebergang an den Bogen stetig bleibt. Nur Zeichenposition, u.pos/hyroxZustand bleiben unberuehrt.
  function hyroxAnzeigeXY(s,bahnZ,gruppe){
    const r=hallenXY(s), w=hyroxBreite(s);
    let q=((bahnZ+0.5)/BAHNEN_N()-0.5)*(w-14);
    if(gruppe&&HYROX_INSELN[gruppe]){
      const b=Math.max(0,Math.min(1,(w-HYROX_BREITE_ART.lauf)/(HYROX_BREITE_GRUPPE.technik-HYROX_BREITE_ART.lauf)));
      if(b>0){ const n=HYROX_INSELN[gruppe].bahnen; q=q*(1-b)+(hyroxBahnY(bahnZ%n,n)-HYROX_INSEL_Y)*b; }
    }
    return {x:r.x+r.nx*q, y:r.y+r.ny*q};
  }
  function baueHyroxStationen(){
    const art=BA(), pos=art.hindernisse||[], bilder=art.hindernisBilder||[], namen=art.hindernisNamen||[];
    HYROX_STATIONEN=pos.map((p,i)=>({pos:p, bild:bilder[i]||null, name:namen[i]||("Station "+(i+1)),
      gruppe:HYROX_GRUPPE_JE_STATION[i%HYROX_GRUPPE_JE_STATION.length]}));
    // NAHKAMERA NEU AUFSETZEN (Nahkamera-PR, 08.11.): wie jedes andere Hyrox-Feld hier, nicht
    // erst in kameraUpdate() -- sonst erbt ein zweites Rennen den Schnitt-Zeitpunkt/die Station
    // des vorigen (s. Kommentar an der Deklaration oben).
    hyroxCamStationIdx=-1; hyroxCamNaechsterSchnitt=0; hyroxCamGruppe=null;
    for(const u of LAEUFER){
      const score=hyroxScore(u);
      u.hyroxZeit=Math.max(HYROX_MIN_SEK, HYROX_BASIS_SEK_AKTUELL.wert-HYROX_SKALA_SEK_AKTUELL.wert*score);
      u.hyroxStationIdx=-1;   // kosmetisch: welche Station zuletzt eine Arbeits-Pose ausgeloest hat
      u.hyroxGruppe=null;     // kosmetisch: TECHNIK/KLETTERN/KRAFT dieser Station, s. stepSpurtHyrox
    }
    // HALLENRUNDE (Stufe 2, Design-Dokument 7.3): dieselbe Feststellung wie bei
    // HYROX_WEG_BAHN -- keine Seed-Abhaengigkeit, also nur einmal gebaut.
    if(!HYROX_WEG)HYROX_WEG=baueHyroxWeg();
    // FAHRPLAN JE LAEUFER (s. Block oben): `BA().hindernisse` ist eine feste Konstante (kein
    // Seed), die 1-D-Wegtabelle wird deshalb nur einmal gebaut. KEIN rr()-Aufruf hier.
    if(!HYROX_WEG_BAHN)HYROX_WEG_BAHN=baueHyroxWegBahn();
    for(const u of LAEUFER)u.hyroxPlan=hyroxFahrplan(u);
    hyroxCamZiel=null;
    // KAMERA AUF DIE HALLE SETZEN (7.3): `bauSpurt()` setzt `cam={zoom:1,cx:0.5}`, BEVOR
    // dieser Format-Hook laeuft (s. dortiger Kommentar) -- diese Zeile steht also richtig
    // dahinter. Totale auf den Start, damit das erste Bild nicht mitten in der Halle zoomt.
    if(istHyroxHalle()){ const p=hallenXY(0); camR=HYROX_REGIE_AN?{x:p.x*HALLE_S, y:p.y*HALLE_S}:{x:W/2, y:H/2}; cam.zoom=HYROX_REGIE_AN?1.6:1; }
  }
  function stepSpurtHyrox(dt){
    if(done)return;
    rennT+=dt;
    for(const u of LAEUFER){
      if(u.stolper>0)u.stolper-=dt;
      if(u.fertig!=null)continue;
      const z=u.hyroxZeit||HYROX_BASIS_SEK_AKTUELL.wert;
      const vorher=u.pos||0;
      // KOSMETISCHER FORTSCHRITT (reine Anzeige -- schreibt nur `u.pos`/`u.bahn`/`u.stolper`,
      // nie rr()/wert()/u.hyroxZeit, dasselbe Prinzip wie die Positions-Animation der Hatz).
      // `u.pos` bleibt EXAKT `rennT/z` -- die Wertungsgroesse (Abschnitt 9 des Design-
      // Dokuments). Gezeichnet wird seit dem Fahrplan aus `hyroxZustand(u).s`, nicht mehr
      // hier.
      u.pos=Math.max(0,Math.min(0.99, rennT/z));
      u.bahn=u.bahnZ;
      // ARBEITS-POSE AN JEDER STATION, ALTE FASSUNG (nur Rueckfall ohne Fahrplan, sollte nie
      // vorkommen -- baueHyroxStationen() setzt u.hyroxPlan immer): beim Ueberschreiten
      // einer Stationsmarke kurz eine zur Gruppe passende Pose zeigen. Die Stationspositionen
      // beziehen sich auf `u.pos`, das nach dem Fahrplan nicht mehr die gezeichnete Position
      // ist -- liefe diese Schleife trotzdem, kaemen Geister-Posen an falscher Stelle
      // (Design-Dokument 7.4). Die Felder sind rein kosmetisch, keine Wertung liest sie.
      if(!u.hyroxPlan){
        for(let i=0;i<HYROX_STATIONEN.length;i++){
          const st=HYROX_STATIONEN[i];
          if(vorher<st.pos&&u.pos>=st.pos){ u.stolper=Math.max(u.stolper||0,0.4); u.hyroxStationIdx=i; u.hyroxGruppe=st.gruppe; }
        }
      }
      if(rennT>=z){ u.pos=1; u.fertig=z; rennFertig.push(u); }
    }
    if(rennFertig.length>=LAEUFER.length)done=true;
    // KAMERA-TICK (Nahkamera-PR, 08.11.): `stepSpurt()`s gemeinsamer Nachlauf ruft
    // `kameraUpdate(dt)` erst NACH der Hatz/Hyrox-Weiche auf (`if(bahnHyroxAktiv){
    // stepSpurtHyrox(dt); return; }`, s. dort) -- ein Hyrox-Rennen erreichte diesen Aufruf also
    // nie, `cam` blieb die ganze Zeit auf ihrem Startwert {zoom:1,cx:0.5} stehen (nachgemessen:
    // derselbe Leerlauf gilt schon fuer die Hatz, s. docs/design/spurt-hyrox-nahkamera-08-11.md
    // Abschnitt 1 -- dort bewusst NICHT mitbehoben, der Auftrag gilt nur Hyrox). Hier statt dort
    // behoben, NUR fuer Hyrox: `stepSpurt()`s eigener Aufruf bleibt unangetastet (Klassisch
    // unveraendert), `stepSpurtHatz()` bekommt keinen eigenen Aufruf (Hatz bleibt exakt wie
    // heute, auch mit ihrer eigenen Kamera-Luecke -- s. Auftrag: "Klassisch/Hatz bleiben exakt
    // wie heute"). Reine Anzeige, kein rr()-Aufruf, kein Einfluss auf u.pos/wert()/rho.
    kameraUpdate(dt);
  }
  // STATIONS-UEBERLAGERUNG (reine Zeichnung, kein rr()-Aufruf, kein Einfluss auf
  // u.pos/wert()/rho). Kein neues PixelLab-Asset fuer die Schilder: die sieben Sprites zeichnet
  // `zeichneBoden()` bereits (Batch 15 Kulissen-Rework); diese Funktion ergaenzt nur ein
  // kleines Gruppen-Schild ueber jeder Station, damit sichtbar ist, dass TECHNIK/KLETTERN/KRAFT
  // jetzt echte Checks sind, nicht nur ein Bild.
  const HYROX_GRUPPEN_LABEL={technik:"TECHNIK", kletter:"KLETTERN", kraft:"KRAFT"};
  const HYROX_GRUPPEN_FARBE={technik:"rgba(69,176,201,0.85)", kletter:"rgba(242,160,61,0.85)", kraft:"rgba(199,68,68,0.9)"};
  // VIER KAMERA-/UEBERLAGERUNGS-ZIELE DER HALLE (Stufe 2, Design-Dokument 8.2, Tabelle):
  // feste Kaesten in Quellpixeln -- dieselben, die kameraUpdate()s Hallenzweig fuer den
  // Stationsschnitt benutzt (s. dort), hier zusaetzlich fuer die Zonenschilder.
  const HYROX_ZONEN=(()=>{
    const label={technik:"TECHNIK · BURPEES/WALL BALLS", kletter:"KLETTERN · SKIERG/SLED PULL", kraft:"KRAFT · SLED PUSH/CARRY/LUNGES"};
    const o={};
    for(const g of ["technik","kletter","kraft"]){ const I=HYROX_INSELN[g];
      o[g]={x0:I.x0, y0:HYROX_INSEL_Y-HYROX_INSEL_H/2, x1:I.x1, y1:HYROX_INSEL_Y+HYROX_INSEL_H/2, label:label[g]}; }
    return o;
  })();
  // ARENA B: Gruppenschilder und Geraetenamen, NACH den Figuren gezeichnet (sonst stehen die Laeufer der
  // oberen Bahn ueber den Schildern). Aufruf am Ende von zeichneSpurt().
  function zeichneHyroxArenaSchilder(){
    // Je Insel ein Gruppenschild ueber dem Rahmen mit der Belegung ("3 am Geraet" =
    // gerade in einem Arbeitsabschnitt dieser Gruppe, "2 unterwegs" = in Roxzone/Zone dieser Gruppe),
    // (die Geraetenamen stehen im Boden, s. bodenHyroxHalle). Liest nur hyroxZustand(u) -- kein rr().
    const am={technik:0,kletter:0,kraft:0}, unterwegs={technik:0,kletter:0,kraft:0};
    for(const u of LAEUFER){ if(u.fertig!=null||!u.hyroxPlan)continue;
      const z=hyroxZustand(u); if(!z.gruppe)continue;
      if(z.art==="arbeit")am[z.gruppe]++; else if(z.art==="rox"||z.art==="zone")unterwegs[z.gruppe]++; }
    ctx.save();
    for(const g of ["technik","kletter","kraft"]){
      const b=HYROX_ZONEN[g], p=weltZuSchirm(b.x0*HALLE_S, b.y0*HALLE_S);
      const txt=HYROX_GRUPPEN_LABEL[g]+" · "+(am[g]?am[g]+" am Gerät":"frei")+(unterwegs[g]?" · "+unterwegs[g]+" unterwegs":"");
      // 10 px statt 9 px (Review #1550, K1): RaniraSeason hat nur einen Schnitt, und das grosse K ("KLETTERN",
      // "KRAFT") faellt bei 9 px auf die Hoehe eines kleinen k zusammen.
      setzeFont(ctx,"700 10px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
      const tw=Math.ceil(ctx.measureText(txt).width)+10;
      ctx.fillStyle="rgba(10,8,6,.86)"; ctx.fillRect(p.x,p.y-16,tw,15);
      ctx.fillStyle=HYROX_GRUPPEN_FARBE[g]; ctx.fillRect(p.x,p.y-16,3,15);
      ctx.fillStyle="#f1e9d6"; ctx.fillText(txt,p.x+7,p.y-5);
    }
    ctx.restore();
  }
  function zeichneHyroxUeberlagerung(){
    if(!HYROX_STATIONEN||!HYROX_STATIONEN.length)return;
    if(istHyroxHalle()){
      zeichneHyroxRangleiste();
      return;
    }
    ctx.save();
    ctx.font="bold 11px sans-serif"; ctx.textAlign="center";
    for(const st of HYROX_STATIONEN){
      const x=camX(st.pos), y=bahnY(0)-34;
      ctx.fillStyle=HYROX_GRUPPEN_FARBE[st.gruppe]||"rgba(120,120,120,0.85)";
      ctx.fillRect(x-28,y-14,56,16);
      ctx.fillStyle="#fff";
      ctx.fillText(HYROX_GRUPPEN_LABEL[st.gruppe]||"", x, y-2);
    }
    ctx.restore();
    zeichneHyroxRangleiste();
  }
  // RANGLEISTE (Nahkamera-PR, 08.11., Entscheidung 3 im kameraUpdate()-Kommentar oben): die
  // Nahkamera zeigt immer nur einen Stationsausschnitt -- ohne diese Leiste wuesste der
  // Zuschauer nicht mehr, wer insgesamt fuehrt, waehrend neun der zwoelf Laeufer gerade
  // ausserhalb des Bildes unterwegs sind. Dasselbe Bedarfsmuster wie die Roster-Leiste der
  // Zeitfahren-Einzelkamera (`#ttroster`/`renderZeitfahrenPanel`, verlinkt vom Auftrag als
  // bestehendes Muster) -- hier als Canvas-Zeichnung statt DOM-Panel: die Bahn fuehrt fuer
  // Spurt kein eigenes DOM-Overlay (anders als Zeitfahren/Staffel mit `#ttfokus`/`#bahnHud`),
  // ein drittes DOM-Panel nur fuer dieses eine Format haette mehr Flaechen angefasst
  // (battle-mode.html/.css) als diese eine Zeichenfunktion.
  //
  // SPOILERFREI SEIT DEM FAHRPLAN (Design-Dokument 7.8, behebt Befund 2.2): `bahnRangliste()`
  // sortiert Unfertige nach `u.pos` (~1/Zielzeit) -- mit konstantem Tempo durch alle
  // Stationen stand die Rangfolge damit praktisch ab dem ersten Tick fest, die Leiste zeigte
  // vom Start an den Endstand. MIT aktivem Fahrplan sortiert diese Funktion selbst: Fertige
  // nach `u.fertig` aufsteigend (wie bahnRangliste()), Unfertige nach tatsaechlicher
  // STRECKENPOSITION (`hyroxZustand(u).s` absteigend) -- `bahnRangliste()` selbst bleibt
  // unangetastet (Wertung/rho/Pp unberuehrt), sie wird hier nur nicht mehr als Anzeigequelle
  // benutzt. Ohne Fahrplan (Rueckfall) bleibt die alte Quelle.
  // RANGBAND DER ARENA (Variante B, 17.11.): in der festen Totale sind alle zwoelf immer im Bild, die
  // Rangleiste liegt deshalb nicht mehr als Kasten ueber den Geraeten, sondern als schmales Band in der
  // Rueckwand-Zone unter der Anzeige: ein Chip je Laeufer in Rangfolge (Platz, Name, Status). Die drei
  // Ersten tragen zusaetzlich ihren Namen am Kopf (hyroxNamenIds, gelesen in zeichneSpurt()).
  function zeichneHyroxRangband(rang){
    hyroxNamenIds=new Set(rang.slice(0,3).filter(u=>u.fertig==null).map(u=>u.id));
    const statusKurz={technik:"TECH", kletter:"KLET", kraft:"KRAFT"};
    const statusVon=(u)=>{
      if(u.fertig!=null)return {t:"\u2713", f:"#8fdc9a"};
      if(!u.hyroxPlan)return {t:"", f:"#bbb"};
      const z=hyroxZustand(u);
      if(z.art==="lauf")return {t:z.lauf>=1&&z.lauf<=3?"L"+z.lauf:"ZIEL", f:"#e6e0d2"};
      return {t:statusKurz[z.gruppe]||"", f:z.gruppe==="technik"?"#6fd0e6":(z.gruppe==="kletter"?"#f5b25a":"#ee7b7b")};
    };
    const y0=hudBandUnten()+4, n=rang.length, cw=Math.floor((W-16)/n), ch=15;
    ctx.save();
    setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textBaseline="alphabetic";
    ctx.fillStyle="rgba(6,5,4,.35)"; ctx.fillRect(0,y0-2,W,ch+4);
    rang.forEach((u,i)=>{
      const x=8+i*cw, st=statusVon(u);
      ctx.fillStyle="rgba(10,8,6,.74)"; ctx.fillRect(x,y0,cw-2,ch);
      ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fillRect(x,y0,2,ch);
      const name=u.n.length>9?u.n.slice(0,8)+"\u2026":u.n;
      ctx.textAlign="left"; ctx.fillStyle=u.fertig!=null?"#bfeac7":"#f1e9d6"; ctx.fillText((i+1)+" "+name,x+5,y0+11);
      ctx.textAlign="right"; ctx.fillStyle=st.f; ctx.fillText(st.t,x+cw-5,y0+11);
    });
    ctx.restore();
  }
  function zeichneHyroxRangleiste(){
    const hat=!!(LAEUFER[0]&&LAEUFER[0].hyroxPlan);
    const rang=hat
      ? [...LAEUFER].sort((a,b)=>{
          if((a.fertig!=null)!==(b.fertig!=null))return a.fertig!=null?-1:1;
          if(a.fertig!=null)return a.fertig-b.fertig;
          return hyroxZustand(b).s-hyroxZustand(a).s;
        })
      : bahnRangliste().reihe;
    if(!rang.length)return;
    const halle=istHyroxHalle();
    if(halle){ zeichneHyroxRangband(rang); return; }
    const st=hyroxCamStationIdx>=0?HYROX_STATIONEN[hyroxCamStationIdx]:null;
    // OBEN war 58 (Kopf bei 40px) -- das lag unter dem Spiel-Anzeige-Balken (Unterkante ~69px) und
    // verdeckte Kopfzeile und erste Rangzeilen (QA 16.11., Fix-Paket C); jetzt ab der Balken-Unterkante.
    const ZEILE=15.5, OBEN=Math.max(58,hudBandUnten()+20), BREITE=halle?166:142;
    const x0=W-BREITE-10;
    ctx.save();
    ctx.fillStyle="rgba(15,15,20,.62)";
    ctx.fillRect(x0,OBEN-18,BREITE,18+rang.length*ZEILE+4);
    ctx.font="bold 10px sans-serif"; ctx.textAlign="left"; ctx.fillStyle="#fff";
    // KOPFZEILE: welche Zone/Station die Nahkamera gerade zeigt -- sagt dem Zuschauer, WARUM
    // der Ausschnitt gerade hier ist, bevor er in der Leiste nach dem Gesamtstand sucht.
    const kopf=halle
      ? (hyroxCamZiel==="strecke"?"STRECKE":(HYROX_ZONEN[hyroxCamZiel]?.label||"HYROX"))
      : (st?(st.name.toUpperCase()+" · "+(HYROX_GRUPPEN_LABEL[st.gruppe]||"")):"STATIONEN");
    ctx.fillText(kopf, x0+6, OBEN-5);
    ctx.font="10px sans-serif";
    // STATUSSPALTE (Halle, 7.8, im Stil der echten HYROX-Grafik "Run 3"/"Station 3"):
    // L1/L2/L3 auf Laufabschnitten, ZIEL auf dem Schlussstueck, TECH/KLET/KRAFT in Roxzone/
    // Zone/Arbeit der jeweiligen Gruppe, ✓ bei Fertigen -- bei laufenden Runden die einzige
    // verlaessliche Auskunft darueber, wer wie weit ist (bei echtem HYROX ist das genauso).
    const statusKurz={technik:"TECH", kletter:"KLET", kraft:"KRAFT"};
    const statusVon=(u)=>{
      if(u.fertig!=null)return "✓";
      if(!halle||!u.hyroxPlan)return "";
      const z=hyroxZustand(u);
      if(z.art==="lauf")return z.lauf>=1&&z.lauf<=3?"L"+z.lauf:"ZIEL";
      return statusKurz[z.gruppe]||"";
    };
    rang.forEach((u,i)=>{
      const y=OBEN+i*ZEILE;
      // IM BILD: derselbe Fenstertest wie kameraUpdate() fuer die Kamera-Spanne selbst (s.
      // hyroxCamGruppe-Kommentar dort) -- wer gerade zu sehen ist, bekommt eine helle Zeile,
      // der Rest bleibt gedimmt lesbar statt zu verschwinden.
      const imBild=st && u.fertig==null && hyroxCamGruppe && hyroxCamGruppe.has(u.id);
      if(imBild){ ctx.fillStyle="rgba(255,255,255,.16)"; ctx.fillRect(x0+2,y-11,BREITE-4,ZEILE-1); }
      ctx.fillStyle=u.fertig!=null?"rgba(140,220,150,.9)":(imBild?"#fff":"rgba(220,220,230,.62)");
      const platz=(i+1)+". ";
      const name=u.n.length>(halle?11:14)?u.n.slice(0,(halle?10:13))+"…":u.n;
      ctx.fillText(platz+name, x0+6, y);
      ctx.textAlign="right";
      if(halle)ctx.fillText(statusVon(u), x0+BREITE-7, y);
      else if(u.fertig!=null)ctx.fillText("✓", x0+BREITE-7, y);
      ctx.textAlign="left";
    });
    ctx.restore();
  }

