  // ANZEIGE-ZUSTAND DER BAHN (Time-Trial-Broadcast-Paket 07.10., docs/design/time-trial-
  // broadcast-paket-plan-07-10.md Abschnitt 2.3): genau die Globals, die bauSpurt() neben
  // dem Rennzustand zuruecksetzt -- ohne `seed` (s. Alternativ-Rechner-Kommentar weiter
  // unten). Seit e0fb49da ruft renderEndstandBahn() bahnLauf() auf; ohne diese Sicherung
  // leerte jeder Zweitlauf bahnEndeGemeldet/bahnZzGemeldet & Co., und updateHudBahn()
  // meldete im naechsten Frame alles neu -- inklusive des Endstands selbst, der wieder
  // renderEndstandBahn() ausloeste, das wieder neue Zweitlaeufe baute: eine Endlosschleife
  // je Frame (Time-Trial 1025 Ticker-Zeilen nach dem Zieleinlauf, 1,6 statt 60 Bilder/s).
  // WER IN bauSpurt() EIN NEUES ANZEIGE-GLOBAL ZURUECKSETZT, TRAEGT ES HIER EIN.
  function bahnAnzeigeSichern(){
    return {fortschrittVerlauf, letzterBuehneBahnGrossT, bahnFallenTypen, bahnKursName,
      bahnKursChaos, bahnGedraengeGemeldet, bahnKoennenGemeldet, bahnEndeGemeldet,
      bahnFuehrenderId, bahnFuehrenderSeit, staffelFuehrendeSeite, bahnHotSeatId,
      bahnZzGemeldet, ttAmpelGemeldet, ttRegieSeit, bahnBauchbindeIdx,
      bahnBauchbindeNaechste, bahnFalleGemeldet, bahnFalleAnzeige, staffelAktivVorher,
      staffelWechselAnzeige, staffelVerlauf, staffelBeinMarken, staffelAnkerGezeigt,
      staffelBeinDuellGemeldet, spurtStationBest, spurtFotofinishGezeigt,
      spurtStationStats, cam, camR, bahnWahl, bahnFokus, bahnFokusAuto, ttPanelSig,
      routeCache, waldCache,
      // DIE HATZ (s. BAHN_FLAGS/baueHatz): gehoert hier dazu wie jedes andere Bahn-
      // Anzeigefeld -- ohne diese zwei Zeilen wuerde ein headless Messlauf MITTEN in einem
      // sichtbaren Hatz-Rennen (M.sichern()/M.bau()/.../M.zurueck()) das sichtbare Rennen
      // nach der Messung faelschlich wieder als Hatz (oder umgekehrt) zeigen.
      bahnHatzAktiv, HATZ_WELLEN,
      // HYROX-STATIONEN: dieselbe Begruendung wie bei den zwei Zeilen direkt darueber --
      // ohne sie wuerde ein headless Messlauf ein sichtbares Hyrox-Rennen verwechseln.
      bahnHyroxAktiv, HYROX_STATIONEN,
      // NAHKAMERA-ZUSTAND (Nahkamera-PR, 08.11.): gehoert hier dazu wie bahnHyroxAktiv direkt
      // darueber -- sonst wuerde ein headless Messlauf mitten in einem sichtbaren Hyrox-Rennen
      // dessen Schnitt-Takt verwerfen.
      hyroxCamStationIdx, hyroxCamNaechsterSchnitt, hyroxCamGruppe,
      // HALLENRUNDE (Stufe 2, Design-Dokument 7.9): `hyroxCamZiel` und `HYROX_WEG`
      // mitnehmen -- dieselbe Begruendung wie bei den Hyrox-Feldern direkt darueber.
      hyroxCamZiel, HYROX_WEG, bahnCanyonAktiv, bahnCanyonLang, CANYON, bahnMauersturmAktiv, MS,
      // ZEITFAHREN-STRECKE (28.11.): die Regel des sichtbaren Rennens, sonst saehe es nach einem Messlauf die andere Strecke.
      bahnZfStrecke, bahnZfTyp,
      // TAKESHI-KURS (29.11.): ebenso der Kurs des sichtbaren Rennens (Route, Fallen, Faktor).
      bahnTkKurs, bahnTkArt};
  }
  function bahnAnzeigeZurueck(a){
    if(!a)return;
    bahnHatzAktiv=!!a.bahnHatzAktiv; HATZ_WELLEN=a.HATZ_WELLEN??null;
    bahnHyroxAktiv=!!a.bahnHyroxAktiv; HYROX_STATIONEN=a.HYROX_STATIONEN??null;
    hyroxCamStationIdx=a.hyroxCamStationIdx??-1; hyroxCamNaechsterSchnitt=a.hyroxCamNaechsterSchnitt??0;
    hyroxCamGruppe=a.hyroxCamGruppe??null;
    hyroxCamZiel=a.hyroxCamZiel??null; HYROX_WEG=a.HYROX_WEG??HYROX_WEG;
    bahnCanyonAktiv=!!a.bahnCanyonAktiv; bahnCanyonLang=!!a.bahnCanyonLang; CANYON=a.CANYON??null;
    bahnMauersturmAktiv=!!a.bahnMauersturmAktiv; MS=a.MS??null;
    bahnZfStrecke=a.bahnZfStrecke||ZF_STRECKE_KONSTANTE.alt;
    if(a.bahnZfTyp){ bahnZfTyp=a.bahnZfTyp; zfTypSetzen(BAHN_ART["time-trial"],bahnZfTyp); }
    bahnTkKurs=a.bahnTkKurs||TK_KURS_KONSTANTE.alt; bahnTkArt=a.bahnTkArt||null;
    fortschrittVerlauf=a.fortschrittVerlauf; letzterBuehneBahnGrossT=a.letzterBuehneBahnGrossT;
    bahnFallenTypen=a.bahnFallenTypen; bahnKursName=a.bahnKursName; bahnKursChaos=a.bahnKursChaos;
    bahnGedraengeGemeldet=a.bahnGedraengeGemeldet; bahnKoennenGemeldet=a.bahnKoennenGemeldet;
    bahnEndeGemeldet=a.bahnEndeGemeldet; bahnFuehrenderId=a.bahnFuehrenderId;
    bahnFuehrenderSeit=a.bahnFuehrenderSeit; staffelFuehrendeSeite=a.staffelFuehrendeSeite;
    bahnHotSeatId=a.bahnHotSeatId; bahnZzGemeldet=a.bahnZzGemeldet; ttAmpelGemeldet=a.ttAmpelGemeldet;
    ttRegieSeit=a.ttRegieSeit; bahnBauchbindeIdx=a.bahnBauchbindeIdx;
    bahnBauchbindeNaechste=a.bahnBauchbindeNaechste; bahnFalleGemeldet=a.bahnFalleGemeldet;
    bahnFalleAnzeige=a.bahnFalleAnzeige; staffelAktivVorher=a.staffelAktivVorher;
    staffelWechselAnzeige=a.staffelWechselAnzeige; staffelVerlauf=a.staffelVerlauf;
    staffelBeinMarken=a.staffelBeinMarken; staffelAnkerGezeigt=a.staffelAnkerGezeigt;
    staffelBeinDuellGemeldet=a.staffelBeinDuellGemeldet; spurtStationBest=a.spurtStationBest;
    spurtFotofinishGezeigt=a.spurtFotofinishGezeigt; spurtStationStats=a.spurtStationStats;
    cam=a.cam; camR=a.camR; bahnWahl=a.bahnWahl; bahnFokus=a.bahnFokus;
    bahnFokusAuto=a.bahnFokusAuto; ttPanelSig=a.ttPanelSig; routeCache=a.routeCache;
    waldCache=a.waldCache;
  }
  // JEDE BAHN-DISZIPLIN MELDET SICH SELBST AN. Sie teilen sich einen Motor, also teilen
  // sie sich auch die Messung — was hier steht, gilt fuer Spurt genauso wie fuer das
  // Zeitfahren und die Wand. Kommt eine sechste Bahn dazu, reicht ein Eintrag in
  // BAHN_ART; hier ist nichts nachzutragen.
  for(const bd of Object.keys(BAHN_ART)){
    MOTOREN[bd]={
      // POD-ZUSTAND (bahnPodKader/bahnPodJeTeam) gehoert mit dazu, seit die Arena ein Vier-Team-
      // Rennen auch SICHTBAR zeigt (bahnPodAnzeige): ein headless Lauf mitten in diesem Rennen
      // (spieleBahn, spieleBahnPod, Sonden) startet ueber vorher() garantiert ohne Pod-Kader und
      // gibt den sichtbaren ueber zurueck() wieder her. Im Duell sind beide immer null.
      sichern:()=>({disc, bahnDisc, LAEUFER, rennFertig, rennT, done, anzeige:bahnAnzeigeSichern(),
                    podKader:bahnPodKader, podJeTeam:bahnPodJeTeam,
                    // KONTAKT (Schritt 1): eigener Strom und Laeuferliste des laufenden Rennens.
                    kontaktSeed, kontaktLetzteBahn,
                    tk:typeof tkLive!=="undefined"?tkLive:null,   // Takeshi-Pool (63-12)
                    // ZEITFAHREN-RUNDFAHRT (61-12): Satz, Etappe und Zeitsummen des laufenden Rennens.
                    rundfahrt:zfRfSichern()}),
      zurueck:(a)=>{disc=a.disc; bahnDisc=a.bahnDisc; LAEUFER=a.LAEUFER;
                    bahnPodKader=a.podKader??null; bahnPodJeTeam=a.podJeTeam??null;
                    if(typeof tkLive!=="undefined")tkLive=a.tk??null;
                    if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;
                    if(a.kontaktLetzteBahn)kontaktLetzteBahn=a.kontaktLetzteBahn;
                    rennFertig=a.rennFertig; rennT=a.rennT; done=a.done;
                    // Die Schwebetexte der MESSUNG gehoeren nicht zum wiederhergestellten
                    // Rennen: ihre _laeufer-Verweise zeigen auf die Laeufer des Durchgangs,
                    // den es nicht mehr gibt — die ids gibt es im echten Rennen aber auch,
                    // also klebten sie sonst am falschen Mann. Vorher fiel das nicht auf,
                    // weil zeichneSpurt Schwebetexte gar nicht gezeichnet hat.
                    floats.length=0;
                    // Anzeige-Zustand ZULETZT zurueckstellen (Time-Trial-Broadcast-Paket
                    // 07.10.): bauSpurt() im Zweitlauf hat ihn geleert, hier kommt er zurueck.
                    bahnAnzeigeZurueck(a.anzeige); zfRfZurueck(a.rundfahrt);},
      vorher:()=>{disc=bd; bahnDisc=bd; bahnPodKader=null; bahnPodJeTeam=null;},
      bau:(saat)=>{bahnDisc=bd; bauSpurt(saat);},
      lauf:()=>{let g=0; while(!done&&g<bahnMaxT()){ stepSpurt(1/60); g+=1/60; }},
      namen:()=>LAEUFER.map(u=>u.n),
      // WORAN "BESSER" GEMESSEN WIRD — die einzige Entscheidung, die je Disziplin faellt.
      //
      // Im Einzelrennen ist es die PLATZIERUNG, negativ genommen, damit groesser besser
      // heisst. Absolute Zeit waere dort falsch: ein Rempler macht nicht mich schneller,
      // sondern den anderen langsamer, und eine relative Waffe an einem absoluten
      // Massstab liest sich als null.
      //
      // In der Staffel ist es umgekehrt. Alle sechs einer Mannschaft teilen sich
      // dieselbe Zeit und damit denselben Platz — Plaetze kippen nur, wenn die beiden
      // Teams tauschen, und das ist ein Muenzwurf, kein Mass. Gemessen las damit JEDES
      // Attribut exakt 0 %. Hier ist die Teamzeit richtig, und sie ist es gefahrlos:
      // getackelt wird in einer Staffel nicht.
      wert:()=>{
        if(BAHN_ART[bd].staffel){
          // NACHGEZOGEN, WEIL ES NACHWEISLICH NICHTS GEMESSEN HAT. Hier stand die
          // TEAMZEIT: `-(u.fertig)`, und `fertig` ist fuer alle sechs einer Mannschaft
          // dieselbe Zahl. Damit hatte jeder Laeufer eines Teams exakt denselben Wert,
          // und die Rangfolge innerhalb einer Mannschaft war gar nicht vorhanden. Die
          // Rangtreue der Staffel lag gemessen bei rho -0,038 — statistisch null. Ein
          // schneller Laeufer war von einem langsamen nicht zu unterscheiden.
          //
          // Der Kommentar an dieser Stelle begruendete die Teamzeit damit, dass eine
          // verpatzte Uebergabe "die Mannschaft" Zeit kostet und nicht den Einzelnen.
          // Das stimmt fuer die WERTUNG DES RENNENS und ist dort unveraendert: gewonnen
          // hat, wer zuerst im Ziel ist. Es stimmt aber nicht fuer die Frage, was EIN
          // Laeufer beigetragen hat — und genau die misst `wert()`.
          //
          // Jetzt zwei Groessen, die es beide nur in einer Staffel gibt:
          //   ETAPPENZEIT    die Zeit fuer den eigenen Abschnitt. Alle sechs Abschnitte
          //                  sind gleich lang, die Zeiten also direkt vergleichbar.
          //   WECHSELKONTO   die Bilanz der Uebergaben, an denen er beteiligt war —
          //                  abgebend wie annehmend, je +1 sauber und -1 verpatzt.
          //                  Ohne diesen Posten stuende der Abgebende nach seinem eigenen
          //                  Patzer sauber da (seine Etappenzeit ist ja vorbei) und der
          //                  Annehmende buesste allein dafuer.
          //
          // WECHSEL_GEWICHT ist PLATZHALTER: 0,35 s je Uebergabe entspricht ungefaehr der
          // Zeitstrafe, die ein verpatzter Wechsel im Motor tatsaechlich kostet
          // (wechselStrafe 1,55 auf das Tempo, ueber rund eine halbe Sekunde) — damit
          // wiegt ein Patzer im Wert etwa so schwer wie auf der Bahn.
          // `wechselKonto` steht bereits in SEKUNDEN (s. die Uebergabe in stepSpurt), es
          // wird also einfach addiert — kein Gewicht, das man einstellen koennte und das
          // dann jemand einstellt.
          const o={};
          for(const u of LAEUFER)
            o[u.n]=-(u.etappenZeit??(u.fertig??60))+u.wechselKonto;
          return o;
        }
        // TAKESHI'S CASTLE: BURGPUNKTE SIND DIE WERTUNG, NICHT NUR ANZEIGE.
        //
        // Chris' Entscheidung (05.09., nach Rueckfrage): die Platzierung nach Zeit ist
        // gemessen die beste Groesse fuer dieses Rennen (0,886 kaderfest je Spiel,
        // docs/design/takeshi-schach-optik-gameplay-plan-05-09.md, Anhang B.5/B.7) — aber
        // Chris will die Burgpunkte ("immer wenn Spieler es schaffen gibt's nen Punkt ...
        // am Ende wird zusammengezaehlt") als die ECHTE Wertung, nicht nur als Anzeige
        // neben ihr. Das ist W4 aus dem Plan: je Falle Stufe x (1 - Stopp-Anteil) — die
        // stetige Zeit, die der Sub-Skill an der Falle spart —, ein Sturz kostet die
        // halbe Stufe, und wer im Ziel ankommt, bekommt einen Zielbonus nach Platz.
        // Gemessen kaderfest, und zwar in der Fassung, die hier WIRKLICH laeuft — W4
        // ZUSAMMEN MIT den drei Kursen (S3+W4), nicht W4 allein: 0,866 je Spiel bei 6 je
        // Seite (Spannweite 0,126, Saison 0,937), bei 2/3/5 je Seite 0,842/0,902/0,882.
        // W4 ohne Kurse maesse 0,881 / 0,842 / 0,886 / 0,880 — diese Zahlen standen hier
        // vorher und gehoeren zu einer Variante, die nicht ausgeliefert wird. Unter der
        // reinen Platzierung (0,886), aber ueber der 0,80-Schranke bei jeder Kadergroesse,
        // die der Saisonplan wuerfelt. `u.fallen` fuehrt jede Falle bereits mit (stepSpurt,
        // rho-neutrales Protokoll), diese Formel liest nur.
        if(BAHN_ART[bd].takeshi){
          // Dieselbe Zahl wie Mauer, Laeuferzeile, Kopfzeile und Endstand-Overlay
          // (burgwertung = burgpunkte + zielbonus). Vorher stand die Bonus-Rechnung hier
          // ein zweites Mal ausgeschrieben; die Werte sind bit-identisch (nachgemessen,
          // 0,861 kaderfest vor wie nach dem Umzug).
          const o={};
          for(const u of LAEUFER)o[u.n]=burgwertung(u);
          return o;
        }
        // CLIMBING: NICHT-ANGEKOMMENE NACH HOECHSTMARKE, NICHT NACH BAHNREIHENFOLGE
        // (Gegencheck 2.3/3.4, Pflichtfix): mit einem Zeitlimit bleiben nach dem Ablauf
        // Kletterer `fertig==null` uebrig, und die generische Zeile darunter setzt fuer
        // sie ALLE dieselbe `99`, sodass die stabile Sortierung sie in `LAEUFER`-Reihenfolge
        // (also Bahn-Reihenfolge) belaesst — genau das misst dann die Bahnvergabe statt der
        // Hoehe (gemessen: 0,686 statt 0,830 bei 1,2x). `bahnRangliste()` (die echte
        // Wertung im Spiel) ordnet Nicht-Angekommene schon richtig; dieser Zweig zieht
        // dieselbe Regel fuer die Messfunktion nach: Zeit zuerst, darunter Hoechstmarke.
        // NUR fuer Climbing (`BAHN_ART[bd].climbing`) — jede andere Bahn faellt in den
        // `else`-Zweig, Zeichen fuer Zeichen die alte Zeile.
        if(bahnMauersturmAktiv){
          const o={}; bahnRangliste().reihe.forEach((u,pl)=>{o[u.n]=-(pl+1);}); return o;
        }
        if(BAHN_ART[bd].climbing){
          const cmp=(a,b)=>{
            const fa=bahnZeit(a), fb=bahnZeit(b);
            if(fa!=null&&fb!=null)return fa-fb;
            if((fa!=null)!==(fb!=null))return fa!=null?-1:1;
            return (b.hoch??b.pos)-(a.hoch??a.pos);
          };
          const o={}; [...LAEUFER].sort(cmp).forEach((u,pl)=>{o[u.n]=-(pl+1);}); return o;
        }
        // TIME-TRIAL: DIESELBE FORMEL WIE DIE PRODUKTIONS-PP, UEBER DENSELBEN AUFRUF
        // (Task #105, 15.10., Diagnose Abschnitt 2.1: "eine Aenderung an der
        // Produktions-PP allein, ohne M.wert() mitzuziehen, wuerde die Mess-Sonde von dem
        // entkoppeln, was tatsaechlich ausgezahlt wird"). Ruft `bahnRangliste()` direkt
        // auf, statt die Formel ein zweites Mal auszuschreiben — kein Zwillings-Code, der
        // auseinanderlaufen kann, wenn `marginAnteil` je wieder angefasst wird. Fuer jede
        // andere Bahn (`BA().marginAnteil` dort `undefined`) liefert `bahnRangliste()`
        // weiterhin reine Rangpunkte, bit-identisch zum generischen Zweig unten — deshalb
        // NUR fuer time-trial ein eigener Zweig, Spurt faellt weiter in den `else`-Pfad.
        if(bd==="time-trial"){
          const w=bahnRangliste();
          const o={};
          for(const u of LAEUFER)o[u.n]=w.punkte.get(u.id)??0;
          return o;
        }
        // EIGENE LAUFZEIT (bahnZeit), nicht die Zieluhrzeit — dieselbe Korrektur wie in
        // bahnRangliste (s. dort), hier fuer die Rangtreue-Messung selbst: `disziplinProbe`
        // liest `M.wert()`, nicht bahnRangliste. Fuer jede Bahn ausser Zeitfahren ist
        // `bahnZeit(u) === u.fertig`, also bit-identisch.
        const o={}; [...LAEUFER].sort((a,b)=>(bahnZeit(a)??99)-(bahnZeit(b)??99))
          .forEach((u,pl)=>{o[u.n]=-(pl+1);}); return o;
      }
    };
  }

  // ABNAHME DER RENNPLAN-ANSAGE. Spielt EIN Rennen einer beliebigen Bahn headless
  // durch (feste 1/60-Ticks, kein Rendering — dasselbe Muster wie spieleBasketball
  // in window.__arena) und kann dabei Ansagen ausloesen: `ansagen` ist eine Liste
  // {n, plan, bei}, also "wenn <n> die Streckenmarke <bei> (0..1) erreicht hat, sag
  // ihm <plan> an". Ohne die Liste ist der Durchlauf zeichenweise der von vorher —
  // genau das ist die Determinismus-Kontrolle: zweimal derselbe Aufruf, einmal mit und
  // einmal ohne Liste, und ohne Liste muessen alle Zeiten identisch sein.
  //
  // Geht durch planWechsel(), also durch DIESELBE Funktion, die auch der Klick in der
  // UI aufruft — es gibt keine zweite Wechsel-Logik fuer die Messung.
  //
  // STANDALONE FUNKTIONSDEKLARATION statt Objekt-Methode auf window.__arena (01.10.,
  // Alternativ-Rechner, Abschnitt 1.3 des Fable-Dokuments): Funktionsdeklarationen
  // werden in diesem IIFE gehoben, genau wie `rr()`/`seed` weiter unten in derselben
  // Datei schon vor ihrer eigenen Textzeile aufrufbar sind (s. deren Kommentar) — jeder
  // Aufrufer in DIESEM Modul, der vor dem window.__arena-Objekt steht (renderEndstandBahn
  // weiter oben), kann `bahnLauf(...)` deshalb schon beim Laden referenzieren, ohne dass
  // sich am Zeitpunkt der tatsaechlichen AUSFUEHRUNG (immer erst nach vollstaendigem
  // Laden des Moduls) etwas aendert. window.__arena.bahnLauf (s. dort, "bahnLauf,") ist
  // exakt dieselbe Funktion, kein zweiter Code-Pfad, kein Verhaltensunterschied.
  function bahnLauf(d,saat,ansagen){
    const bd=d||"spurt";
    if(!BAHN_ART[bd])throw new Error("bahnLauf: \""+bd+"\" ist keine Bahn-Disziplin");
    const M=MOTOREN[bd];
    const gesichert=M.sichern(); M.vorher(); M.bau(saat||1337);
    const offen=(ansagen||[]).map(a=>({n:a.n,plan:a.plan,bei:a.bei||0,getan:false}));
    let guard=0;
    // stumm: die Messung soll den Ticker nicht vollschreiben und keine Schwebetexte
    // hinterlassen — dieselbe Klammer wie stepSimStumm im Kampf.
    stumm=true;
    try{
      while(!done&&rennT<bahnMaxT()&&guard<20000*zfRfEtappenN()){
        for(const a of offen){
          if(a.getan)continue;
          const u=LAEUFER.find(x=>x.n===a.n&&x.seite===0&&x.fertig==null);
          if(u&&u.pos>=a.bei)a.getan=planWechsel(u,a.plan);
        }
        stepSpurt(1/60); guard++;
      }
    } finally { stumm=false; }
    // DIE SONDE MELDET, WAS DAS SPIEL WERTET — nicht, was bahnRangliste rechnen KANN.
    // `seiten` kam vorher immer aus bahnRangliste, auch bei Staffel/Takeshi: die Sonde
    // sagte dann `wertung:"zieleinlauf"` und lieferte im selben Objekt Rangpunkte
    // (Staffel z.B. 21:57), waehrend die Anzeige 6:6 zeigte. Ein Test darauf haette den
    // falschen Vertrag festgeschrieben. Jetzt kommen `seiten` und `punkte` aus
    // bahnTeamstand — demselben Dispatch, den HUD, Kader und Overlay lesen; `punkte` ist
    // null, wo es (noch) keine Punkte je Laeufer gibt. Die Reihenfolge/`platz` kommt aus
    // bahnRangliste.reihe, damit die Sonde exakt die Plaetze des Overlays nennt statt
    // einer zweiten, leicht abweichenden Sortierung (fertig??99 ordnete Unfertige nicht
    // nach Strecke).
    const w=bahnRangliste(), st=bahnTeamstand();
    const erg={disziplin:bd, saat:saat||1337, zeit:+rennT.toFixed(3),
      wertung:BAHN_ART[bd].wertung||"zieleinlauf", seiten:st.seiten, gewertet:st.gewertet,
      // ZEITFAHREN-RUNDFAHRT (61-12): nur in einer Rundfahrt (Satz, Etappenzeiten, Summe der abgeschlossenen Etappen); sonst fehlt der Schluessel ganz (Fingerabdruck).
      ...(zfRfAn()?{rundfahrt:zfRfStand()}:{}),
      ...(zfAbAn()&&zfAbsStat.length?{abschnitteStand:zfAbsStand()}:{}),   // S2 (61-13): Abschnitte und Zaehler je Etappe, nur mit Stempel im Frostpass
      laeufer:w.reihe.map((u,pl)=>({
        platz:pl+1, n:u.n, seite:u.seite, plan:u.plan,
        punkte:st.punkte?st.punkte.get(u.id):null, rangpunkte:w.punkte.get(u.id),
        raus:!!u.raus,
        ab:+u.ab.toFixed(4), tempo:u.tempo, sucht:u.sucht,
        // Ausgeschiedene: kein `zeit`. u.fertig traegt bei ihnen nur den Sortierschluessel
        // 90..100 (s. renderEndstandBahn), das ist keine gelaufene Zeit. `zeit` ist die
        // EIGENE Laufzeit (bahnZeit), nicht die Zieluhrzeit — bei gestaffeltem Start
        // (Zeitfahren) sonst durch die Startzeit verzerrt; fuer jede andere Bahn
        // bit-identisch, weil `startT` dort 0 bleibt.
        zeit:(u.fertig==null||u.raus)?null:+bahnZeit(u).toFixed(4), pos:+u.pos.toFixed(5),
        startT:+(u.startT||0).toFixed(3),
        zwischenzeiten:(u.zz||[]).map(v=>v==null?null:+v.toFixed(4)),
        bein:u.bein==null?null:(u.beineListe?u.beineListe[0]:u.bein),   // nur Staffel: welchen Abschnitt er laeuft (Doppellaeufer: sein erster)
        // Nur unterbesetzte Staffel: alle Beine dieses Laeufers und die Zeiten der Zusatzbeine.
        ...(u.beineListe?{beine:[...u.beineListe],
          zusatzEtappen:u.zusatzZeiten.map(v=>+v.toFixed(4))}:{}),
        etappe:u.etappenZeit==null?null:+u.etappenZeit.toFixed(4),
        wechselKonto:+(u.wechselKonto||0).toFixed(4),
        burg:BAHN_ART[bd].takeshi?{stern:+burgpunkte(u).toFixed(3),bonus:zielbonus(u)}:null,
        reserve:Math.round(u.reserve), reserveMax:u.reserveMax, leer:!!u.leer,
        // Wie oft er sich nach einem Einbruch wieder gefangen hat (13.09., s.
        // `pusteFangen` in stepSpurt) — die Zahl, an der sich "manche laufen aus und
        // muessen kurz regenerieren" ueberhaupt erst messen laesst. Ohne
        // Puste-Erholung immer 0.
        gefangen:u.gefangen||0,
        sogAnteil:+(u.schattenS/Math.max(0.1,u.schattenS+u.spitzeS)).toFixed(3),
        ansagen:u.ansagen||0,
        // KONTAKT-BOXSCORE (Schritt 1, Konzept 5.1): NUR mit eingeschalteten Stufen -- ohne Flag
        // fehlt der Schluessel ganz, das Ergebnis (und der Fingerabdruck) bleibt bit-identisch.
        // Reine Statistik, geht nie in wert()/bahnRangliste().
        ...(kontaktBahnAktiv(bd)?{kontakt:kontaktBoxscore(u)}:{})}))};
    M.zurueck(gesichert);
    return erg;
  }

  // ZEITFENSTER EINES BUEHNEN-LAUFS (Sim-s): 120 s wie bisher; Tag-Team (22.11.) und mehrere Bloecke (BUEHNE MEHR INHALT, 29.11.:
  // drei Runden/Gaenge/Partien plus Zwischenstand-Pausen) richten sich nach der Warteschlange, sonst fehlte der Rest in u.summe.
  function buehneLaufGrenze(bd){
    const art=BUEHNE_ART[bd]; if(!art)return 120;
    // BREAKING TAG-TEAM (29.12.): ein Zug je Phase mit Pausen (43-01) -- ohne die laengere Grenze fehlte der Rest in u.summe.
    if(bd==="breaking"&&ttBauteAktiv&&buehneQueue.length)return Math.max(120,ttTaktDauer()*1.1);
    // FECHTEN auf der Iso-Planke (22.12.): laengerer Enthuellungstakt, sonst fehlte der Rest in u.summe.
    if(bd==="fechten"&&fechtPlankeTaktAktiv()&&buehneQueue.length)return Math.max(120,fechtPlankeDauer()*1.1);
    // DAUER (01.12.): Tafel-Pausen des Tag-Teams und die zweite Kette des Gauntlets zaehlen mit.
    if(ttBauteAktiv&&bd==="breaking")return Math.max(120,buehneQueue.length*art.rundenDauer*1.1+(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+5);
    if(bd==="breaking"&&gauntletRundenN()>1)return Math.max(120,buehneQueue.length*art.rundenDauer*1.1+(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+30);
    // SCHACH ZWEI BRETTER (23.12.): ruhigerer Takt, das allein stehende Brett doppelt (schachWellenTakt) -- sonst fehlte der Rest in u.summe.
    if(bd==="speed-schach"&&schachWellen)return Math.max(120,buehneQueue.length*art.rundenDauer*SCHACH_WELLEN_TAKT*2
      +(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+30);
    if(bnBloecke(art)>1)return Math.max(120,buehneQueue.length*art.rundenDauer*1.1
      +(buehneBlockGrenzen?buehneBlockGrenzen.size:0)*BUEHNE_BLOCK_PAUSE+30+(bd==="showcase"&&showcaseJuryPlan()?SC_JURY_DAUER+4:0));
    return 120;
  }
  // JEDE BUeHNE-DISZIPLIN MELDET SICH SELBST AN — wie die Bahnen. Die Wertung ist hier
  // am einfachsten von allen: die Summe der Durchgangspunkte ist bereits eine Zahl, bei
  // der groesser besser heisst, keine Platzierung noetig.
  for(const bd of Object.keys(BUEHNE_ART)){
    MOTOREN[bd]={
      // LASTEN_FINALE additiv mitgesichert (Sandsack-Finale, Paket 1): sonst koennte ein
      // verschachtelter M.bau()/M.zurueck()-Aufruf (z.B. in einer Mess-Sonde) den Stand
      // eines FREMDEN Laufs stehen lassen, obwohl TEILNEHMER/buehneQueue schon zurueckgesetzt
      // sind. Fuer jede Nicht-Heben-Buehne bleibt LASTEN_FINALE ohnehin immer null.
      // SANDSACK_WEGC (Weg C, Stufe 2) aus demselben Grund mitgesichert; bei Flag 0 immer null.
      // SANDSACK_PAR_FILM/_SZENE (Weg C parallel, Stufe 3) aus demselben Grund: eine Mess-Sonde
      // waehrend eines laufenden Live-Spiels (bauBuehne() setzt beide zurueck) loeschte sonst
      // das Bild der Schicht. Bei Flag != 10 immer null.
      // BUEHNE MEHR INHALT (29.11.): Bloecke der gesicherten Disziplin und der Zwischenstand-Zustand mitgesichert, sonst stuende
      // ein Live-Spiel nach einer Mess-Sonde mit der Blockzahl des Messlaufs da.
      sichern:()=>({disc, buehneDisc, TEILNEHMER, buehneT, buehneZeiger, buehneQueue, buehneAkt, done, LASTEN_FINALE, SANDSACK_WEGC, SANDSACK_PAR_FILM, SANDSACK_PAR_SZENE, SEIL, kontaktSeed,
        inhaltBloecke:BUEHNE_ART[buehneDisc]&&BUEHNE_ART[buehneDisc].rundenNBasis!=null?BUEHNE_ART[buehneDisc].bloecke:null,
        hebenVersuche:buehneDisc==="gewichtheben"&&BUEHNE_ART[buehneDisc]?BUEHNE_ART[buehneDisc].rundenN/2:null,
        blockZustand:{buehneBlockGrenzen, buehneBlockPauseBis, buehneBlockPauseGedient, buehneZwischenstand, buehneUhrAbzug}, schachWellen}),
      zurueck:(a)=>{disc=a.disc; buehneDisc=a.buehneDisc; TEILNEHMER=a.TEILNEHMER; if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;
                    if(a.inhaltBloecke!=null)buehneInhaltAnwenden(a.buehneDisc,a.inhaltBloecke);
                    if(a.hebenVersuche!=null)spielzeitHebenAnwenden(a.buehneDisc,a.hebenVersuche);
                    if(a.blockZustand){ buehneBlockGrenzen=a.blockZustand.buehneBlockGrenzen; buehneBlockPauseBis=a.blockZustand.buehneBlockPauseBis;
                      buehneBlockPauseGedient=a.blockZustand.buehneBlockPauseGedient; buehneZwischenstand=a.blockZustand.buehneZwischenstand; buehneUhrAbzug=a.blockZustand.buehneUhrAbzug||0; }
                    buehneT=a.buehneT; buehneZeiger=a.buehneZeiger; buehneQueue=a.buehneQueue; schachWellen=a.schachWellen??null;
                    buehneAkt=a.buehneAkt; done=a.done; LASTEN_FINALE=a.LASTEN_FINALE;
                    SANDSACK_WEGC=a.SANDSACK_WEGC??null;
                    SANDSACK_PAR_FILM=a.SANDSACK_PAR_FILM??null; SANDSACK_PAR_SZENE=a.SANDSACK_PAR_SZENE??null; SEIL=a.SEIL??null;},
      vorher:()=>{disc=bd; buehneDisc=bd;},
      bau:(saat)=>{buehneDisc=bd; bauBuehne(saat);},
      // Tag-Team (22.11.): das Fenster richtet sich nach der Warteschlange (ein Anschlag je rundenDauer), sonst wuerde ein langer Kampf nach
      // 120 s abgeschnitten und der Rest fehlte in u.summe. Alle anderen Buehnen bleiben bei 120 s (bitgleich).
      lauf:()=>{let g=0; const grenze=buehneLaufGrenze(bd); while(!done&&g<grenze){ stepBuehne(1/60); g+=1/60; }},
      namen:()=>TEILNEHMER.map(u=>u.n),
      // Duell (Speed-Schach, I-Spy): "besser" ist der eigene Vorteil am Brett, nicht die
      // absolute Punktesumme — ein Brett kann man mit wenigen, aber besseren Zuegen
      // gewinnen. Sonst wie ueberall: die Summe der Durchgangspunkte.
      // EIGENE PUNKTE, AUCH IM DUELL. Hier stand fuer Speed-Schach und I-Spy der
      // VORTEIL, also die Differenz zum Gegner am selben Brett. Das drueckt die
      // Rangtreue konstruktionsbedingt: wer an einem starken Brett alles richtig macht,
      // steht trotzdem negativ da. Fable hat es an denselben Spielen gegengerechnet —
      // rho(Eignung, Vorteil) 0,541 und 0,548, rho(Eignung, eigene Punkte) 0,948 und
      // 0,782. Die Mechanik war nie das Problem, nur das Mass.
      //
      // Gewichtheben macht es schon richtig und begruendet es an Ort und Stelle: "ein
      // Heber, der an einem starken Slot 380 kg hebt, hat 380 kg gehoben, auch wenn er
      // verliert". Derselbe Satz gilt am Schachbrett.
      //
      // Der DUELLSTAND bleibt unangetastet — er entscheidet weiter das Spiel und steht
      // weiter im Ticker. Geaendert ist nur, woran der Beitrag EINES Spielers gemessen
      // wird.
      // Wettessen (46-18): das verhinderte Essen zaehlt fuer den Spieler, nicht fuers Team.
      wert:()=>{const o={}; for(const u of TEILNEHMER)o[u.n]=u.summe+(buehneDisc==="wettessen"?wettessenDsBonus(u):0); return o;}
    };
  }
  // JEDES FELDSPIEL MELDET SICH SELBST AN. "Besser" ist hier ein kleiner Box-Score:
  // Punkte zaehlen voll, Rebounds und Abwehr-Ereignisse (Steal/Block) etwas weniger,
  // ein Ballverlust zieht ab — dieselbe Grundidee wie eine echte Plus/Minus-Statistik.
  for(const fd of Object.keys(FELDSPIEL_ART)){
    MOTOREN[fd]={
      // fsLive: nur waehrend eines Basketball-Spiels gesetzt (initBasketballLive), fuer
      // die drei Vorab-Disziplinen bleibt es null — kein Sonderfall im Motor, einfach
      // mitgesichert wie alles andere.
      // HS/HS_SKILL: der Zustand eines Hockey-Shootouts (29.11.), null im Feldspiel.
      sichern:()=>({disc, feldspielDisc, FSTEAM, fsZuege, fsZeiger, fsAkt, fsT, fsPunkte, done, fsLive, fsSchiri, kontaktSeed, HS, HS_SKILL, BD, BD_SKILL, GF, GF_SKILL}),
      zurueck:(a)=>{disc=a.disc; feldspielDisc=a.feldspielDisc; FSTEAM=a.FSTEAM; if(a.kontaktSeed!=null)kontaktSeed=a.kontaktSeed;
                    fsZuege=a.fsZuege; fsZeiger=a.fsZeiger; fsAkt=a.fsAkt; fsT=a.fsT;
                    fsPunkte=a.fsPunkte; done=a.done; fsLive=a.fsLive; fsSchiri=a.fsSchiri;
                    HS=a.HS||null; HS_SKILL=a.HS_SKILL||new WeakMap(); BD=a.BD||null; BD_SKILL=a.BD_SKILL||new WeakMap(); GF=a.GF||null; GF_SKILL=a.GF_SKILL||new WeakMap();},
      vorher:()=>{disc=fd; feldspielDisc=fd;},
      bau:(saat)=>{feldspielDisc=fd; bauFeldspiel(saat);},
      // Opus-Review-Fund (30.08.): das Budget stand bei 120 — exakt SPIELDAUER_BASKETBALL,
      // also OHNE Reserve. Waehrend jeder Freiwurf-Standphase steht die Uhr (fsT), aber
      // dieses `g` zaehlt echte Simulationssekunden weiter — jede Sequenz (3,7-7,9s) ging
      // also voll zulasten des Budgets, bevor `fsT` je 120 erreichte. Foulstarke Builds
      // brachen ihr eigenes Spiel dadurch systematisch frueher ab, mit direkter Wirkung auf
      // einflussVon()/boxscoreSerie() (die Pp-Messung selbst). 60s Reserve deckt den
      // schlimmsten plausiblen Fall (mehrere Sequenzen a ~8s) sicher ab.
      // Das Budget muss ueber SPIELDAUER_BASKETBALL plus Reserve fuer die Standphasen
      // liegen (s. Opus-Review-Fund oben) — mit der Spieldauer aus Eingriff (d) auf 180 s
      // sind 180 hier exakt die Spieldauer und damit wieder OHNE Reserve, genau der
      // Fehler, den der Kommentar darueber beschreibt. Direkt aus der Konstante
      // abgeleitet statt als zweite Zahl gepflegt, damit beide nicht auseinanderlaufen
      // koennen; die 60 s Reserve decken den schlimmsten plausiblen Fall (mehrere
      // Freiwurf-Sequenzen a ~8 s) unveraendert ab.
      // Je Disziplin abgeleitet, nicht mehr fest aus Basketballs Konstante: Hockey faehrt
      // 240 s, Basketball 360 s, die Vorab-Disziplinen so lange wie ihre Zuege dauern.
      // Die 60 s Reserve fuer Standphasen bleiben unveraendert.
      lauf:()=>{const budget=(HS?HS.dauer:(BD?BD.dauer:(GF?GF.dauer:(spieldauerVon(fd)||SPIELDAUER_BASKETBALL))))+60; // HOCKEY-SHOOTOUT: eigene Dauer
                let g=0; while(!done&&g<budget+fbDsHaltSekunden()){ stepFeldspiel(1/60); g+=1/60; }},
      namen:()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>u.n),
      wert:()=>{const o={}; for(const u of [...FSTEAM[0],...FSTEAM[1]])
        o[u.n]=feldspielWert(u,fd); return o;}
    };
  }

  // NUR EINER BEKOMMT DIE PUNKTE.
  //
  // Zwei Anlaeufe vorher waren falsch, beide aus demselben Grund — ich hatte nicht
  // ueberlegt, WAS die Groesse eigentlich misst:
  //
  //   1. Mittlere Platzverbesserung ueber ALLE Teilnehmer -> immer exakt null. Plaetze
  //      sind ein Nullsummenspiel; wer einen gutmacht, nimmt ihn einem anderen weg.
  //   2. Mittlere ZIELZEIT bei Anhebung aller -> misst nur, was schneller macht. Damit
  //      kann Wucht nie gewinnen: ein Rempler macht nicht MICH schneller, sondern den
  //      anderen langsamer. Eine relative Waffe an einem absoluten Massstab gemessen.
  //
  // Richtig ist: nur EINER bekommt die Punkte, und gezaehlt wird, wie viel ER dadurch
  // gewinnt. Das erfasst besser werden UND andere aufhalten.
  const EINFLUSS_ATTR=["power","health","stamina","intelligence","awareness","determination",
                       "speed","dexterity","charisma","will","spirit","torment"];
  // MESS-LECK HOCKEY (04.10., docs/design/stand-aller-disziplinen.md, Sechzehnter Nachtrag):
  // "Target page, context or browser has been closed" bei messe-arena-einfluss.mjs hockey
  // n>=12. URSACHE, gemessen statt vermutet: nicht der V8-Heap (der bleibt nach GC bei 5-16 MB
  // flach), sondern das DOM. feed() schreibt seit dem Protokoll-Reiter (Broadcast-Audit Runde
  // 2, Punkt 8, 01.10.) JEDE Zeile ungedeckelt nach #protokoll; geleert wird das nur von
  // tickerZuruecksetzen() beim Start eines ECHTEN Spiels. Die Messsonden riefen M.lauf() aber
  // ohne `stumm` -- obwohl mehrere Kommentare im Motor (Fallakte, Fechten-Periodenbanner)
  // genau das voraussetzen ("die Abnahme ruft M.lauf() mit stumm=true, feed() kehrt sofort
  // zurueck"). Bei Disziplinen, deren lauf() selbst stumm schaltet (Bahn, Kampf ueber
  // stepSimStumm), fiel das nie auf; die Feldspiel-Motoren rufen stepFeldspiel() direkt.
  // Hockey: rund 1000 DOM-Knoten je Spiel (Zeile + 2-3 Spans), einflussVon(hockey,n) faehrt
  // 145*n Spiele in EINEM synchronen Aufruf -> bei n=48 rund 7 Mio. Knoten, mehrere GB
  // Renderer-Speicher, cgroup-OOM. Mit stumm bleibt die Knotenzahl konstant.
  // BIT-IDENTISCH: `stumm` steuert ausschliesslich Anzeige (feed/callout/schwebe/effekt/
  // Feiern, alle ohne rr() und ohne Schreibzugriff auf Teilnehmer), nachgemessen ueber
  // miss-alle-disziplinen.mjs 24 (alle zwanzig) und messe-arena-einfluss.mjs vor/nach.
  // try/finally wie bei spieleBahn()/bahnLauf(): ein Fehler im Lauf darf den Schalter nicht
  // dauerhaft auf stumm stehen lassen.
  function messLaufStumm(M){
    const vorher=stumm; stumm=true;
    try{ M.lauf(); } finally { stumm=vorher; }
  }

