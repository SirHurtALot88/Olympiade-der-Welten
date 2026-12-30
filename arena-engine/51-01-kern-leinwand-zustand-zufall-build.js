  // SCHARFE LEINWAND (Arena-Vollbild, Chris 18.11.: "die Battle Arena braucht jeden cm Breite und
  // Hoehe", Hauptziel 4K-Monitor). Die Leinwand waechst per CSS auf die ganze Buehne (bis ~2500 CSS-px
  // breit bei devicePixelRatio 1,5-2) -- mit dem festen 1240x470-Bildpuffer waere das ein 3-faches
  // Hochskalieren, Schrift und Figuren matschig. Diese Funktion gibt der Leinwand einen Bildpuffer in
  // ihrer echten Geraetepixel-Groesse und laesst den Motor trotzdem in seinen LOGISCHEN Koordinaten
  // zeichnen:
  //  - `leinwand.width/height` lesen weiter 1240/470 (Getter auf der Instanz) -- W/H, jede Klick-/
  //    Hover-Umrechnung `(ev.clientX-r.left)*(leinwand.width/r.width)` und hudBoxUnten() bleiben
  //    damit unveraendert richtig.
  //  - setTransform/resetTransform/getTransform des Kontexts rechnen die Puffer-Skalierung (kx,ky)
  //    unsichtbar mit ein: "Identitaet" heisst weiter "logische Identitaet".
  //  - shadowBlur wirkt laut Canvas-Spezifikation in Geraetepixeln -- mitskaliert, damit Gluehen
  //    gleich breit bleibt.
  // Reine Anzeige: weder Simulation noch Wertung lesen etwas davon (Fingerabdruck unveraendert, s.
  // CLAUDE.md). Unter Faktor 1 wird nie verkleinert -- bei devicePixelRatio 1 und einer Leinwand bis
  // 1240 CSS-px bleibt alles exakt wie vorher. Deckel: Faktor 3 und ~5,2 Megapixel. Ohne Canvas-API
  // (Node-Stub) tut sie nichts.
  function leinwandScharf(leinwand,kontext){
    const nichts={pruefe(){ return false; }};
    if(!leinwand||!kontext||typeof window==="undefined"||typeof HTMLCanvasElement==="undefined"
      ||typeof CanvasRenderingContext2D==="undefined"||!(kontext instanceof CanvasRenderingContext2D))return nichts;
    const LW=leinwand.width, LH=leinwand.height;
    const dW=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,"width");
    const dH=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,"height");
    const kp=CanvasRenderingContext2D.prototype;
    const setT=kp.setTransform, getT=kp.getTransform;
    if(!(LW>0&&LH>0)||!dW||!dW.get||!dW.set||!dH||!dH.get||!dH.set||typeof setT!=="function")return nichts;
    const MAX_K=3, MAX_PX=LW*LH*9;
    let kx=1, ky=1, schmutzig=true;
    try{
      Object.defineProperty(leinwand,"width",{configurable:true,get:()=>LW,set:()=>{}});
      Object.defineProperty(leinwand,"height",{configurable:true,get:()=>LH,set:()=>{}});
    }catch(e){ return nichts; }
    kontext.setTransform=function(a,b,c,d,e,f){
      if(a!==null&&typeof a==="object"){
        const m=a; a=m.a??m.m11??1; b=m.b??m.m12??0; c=m.c??m.m21??0; d=m.d??m.m22??1; e=m.e??m.m41??0; f=m.f??m.m42??0;
      }
      return setT.call(this,a*kx,b*ky,c*kx,d*ky,e*kx,f*ky);
    };
    kontext.resetTransform=function(){ return setT.call(this,kx,0,0,ky,0,0); };
    if(typeof getT==="function"&&typeof DOMMatrix!=="undefined"){
      kontext.getTransform=function(){
        const m=getT.call(this);
        return new DOMMatrix([m.a/kx,m.b/ky,m.c/kx,m.d/ky,m.e/kx,m.f/ky]);
      };
    }
    const sb=Object.getOwnPropertyDescriptor(kp,"shadowBlur");
    if(sb&&sb.get&&sb.set){
      try{
        Object.defineProperty(kontext,"shadowBlur",{configurable:true,
          get(){ return sb.get.call(this)/kx; }, set(v){ sb.set.call(this,v*kx); }});
      }catch(e){}
    }
    try{
      if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>{ schmutzig=true; }).observe(leinwand);
      window.addEventListener("resize",()=>{ schmutzig=true; });
    }catch(e){}
    // Vor jedem Bild aufgerufen (loop()): nur nach einer Groessen-/Zoom-Aenderung misst sie, und nur
    // wenn sich die Puffergroesse wirklich aendert, setzt sie sie neu (das leert die Leinwand und den
    // Kontextzustand -- das naechste draw() zeichnet ohnehin alles neu und setzt seinen Zustand selbst).
    function pruefe(){
      if(!schmutzig)return false;
      schmutzig=false;
      const r=leinwand.getBoundingClientRect();
      if(!(r.width>0&&r.height>0))return false;
      const dpr=Math.max(1,Number(window.devicePixelRatio)||1);
      let k=Math.min(MAX_K,Math.max(1,r.width*dpr/LW));
      if(LW*LH*k*k>MAX_PX)k=Math.sqrt(MAX_PX/(LW*LH));
      const bw=Math.round(LW*k), bh=Math.round(LH*k);
      if(bw===dW.get.call(leinwand)&&bh===dH.get.call(leinwand))return false;
      dW.set.call(leinwand,bw); dH.set.call(leinwand,bh);
      kx=bw/LW; ky=bh/LH;
      setT.call(kontext,kx,0,0,ky,0,0);
      return true;
    }
    return {pruefe, faktor:()=>kx};
  }
  // Schutz gegen eine ueberholte Instanz: bei sehr schnell aufeinanderfolgenden Team-
  // Wechseln (der Host haengt bei jedem Wechsel eine frische Skript-Instanz ein, s.
  // FoundationBattleArenaHost.tsx) kann dieses Skript ausgefuehrt werden, NACHDEM sein
  // eigener Container schon wieder abgerissen und durch einen neueren ersetzt wurde —
  // #cv existiert dann nicht mehr in DIESEM Dokumentkontext. Ohne diesen Schutz wuerde
  // eine ueberholte Instanz mit "cv is null" abstuerzen, obwohl die aktuell sichtbare
  // Instanz laengst korrekt laeuft. Ein stiller Abbruch hier ist richtig: es gibt nichts
  // mehr zu initialisieren, das noch irgendwer sehen wuerde.
  const cv=document.getElementById("cv");
  if(!cv)return;
  const ctx=cv.getContext("2d");
  const W=cv.width,H=cv.height,MID=W/2;
  // SCHARFE LEINWAND (Arena-Vollbild, 18.11., s. leinwandScharf()): ab hier darf die Zeichenflaeche
  // groesser als 1240x470 sein -- W/H und alle Koordinaten bleiben logisch.
  const cvScharf=leinwandScharf(cv,ctx);
  let U=[],pfeile=[],running=false,speed=1,t=0,acc=0,last=0,done=false;
  // ANZEIGE-TREUE-FIX A1 (09.11.) + B1-NACHTRAG (10.11., scripts/miss-anzeige-treue-rest.mjs,
  // 24 Saaten je Disziplin): eigener Akkumulator fuer jedes Chassis, dessen Physik sich
  // ueber die Dauer eines Spiels per `rr()` summiert -- Bahn (istBahn(disc), A1), Kampf
  // (istKampf(disc): TDM/Mini-DM/Battlefield, B1-Nachtrag) UND Feldspiel (istFeldspiel(disc):
  // Hockey, B1-Nachtrag) --, getrennt von `acc`. Alle drei nachgemessen 24/24 Saaten
  // abweichend vor diesem Fix (Battlefield sogar im SIEGER). `acc` zaehlt weiterhin in
  // ECHTZEIT-Sechzigsteln (unveraendert, speist tickerSendeT/ticksSeitReset genau wie
  // vorher); `bahnSimAcc` zaehlt dieselben Echtzeit-Sechzigstel ein zweites Mal, aber loest
  // einen stepSim()-Aufruf erst aus, wenn `zeitFaktor()/60` davon zusammen sind -- und
  // dieser Aufruf bekommt dann den FESTEN Takt `1/60`, nicht `(1/60)/zeitFaktor()`. Buehne
  // bleibt AUSSEN VOR: derselbe B1-Nachtrag bestaetigt fuer Fechten/Gewichtheben (beide
  // ZEIT_DEHNUNG!=1) 24/24 Saaten UEBEREINSTIMMEND -- rundenbasierte Entscheidungspunkte
  // (stepBuehne()) sind tick-granularitaets-invariant, anders als die kontinuierliche
  // Positions-/Kontakt-Simulation in Kampf/Feldspiel (wie bei der Bahn).
  // s. ausfuehrliche Begruendung am Kommentar in loop() direkt vor seiner Verwendung.
  let bahnSimAcc=0;
  // SONDEN-MODUS (A0.2, docs/design/deterministischer-sonden-modus-19-09.md): additiver
  // Schalter fuer Screenshot-QA. `sondenAktiv` schaltet jetztMs() (s. dort, unten bei den
  // performance.now()-Lesestellen) von der echten Wanduhr auf eine SIMULATIONSGEBUNDENE Uhr
  // um, die window.__arena.sondenLauf() weiter unten in festen Tick-Schritten fortschreibt.
  // Ausserhalb eines Sonden-Laufs bleibt sondenAktiv false und jetztMs() liefert exakt
  // performance.now() wie bisher — byte-identisches Verhalten im echten Spiel, nichts an
  // loop()/requestAnimationFrame/rr()/wert() wird angefasst.
  let sondenAktiv=false, sondenSimMs=0;
  function jetztMs(){ return sondenAktiv?sondenSimMs:(typeof performance!=="undefined"?performance.now():Date.now()); }
  // FARB-TOKENS DER LEINWAND (Chris, 30.08.: "Spielernamen auf dem Feld in Teamfarbe").
  //
  // BEFUND, nachgemessen statt vermutet. Der Aufruf las bisher `document.body` — die
  // Design-Tokens (--home/--away/--ink/--ok/--crit/--pitch, 21 Aufrufstellen) stehen aber
  // auf `.oly-battle-arena`, also einem NACHFAHREN von body. Custom Properties vererben
  // nach UNTEN, nicht nach oben: getComputedStyle(document.body).getPropertyValue("--home")
  // liefert deshalb den leeren String — im Browser nachgeprueft, sowohl standalone als
  // auch eingebettet (dort setzt der Host seine --nl-*-Tokens ebenfalls auf den Container,
  // nicht auf body).
  //
  // WARUM DAS NIEMANDEM AUFFIEL: `ctx.fillStyle=""` ist im Canvas kein Fehler, sondern
  // ein STILLER NO-OP — die zuletzt gesetzte Farbe bleibt einfach stehen (im Browser
  // verifiziert: fillStyle "#ff0000", dann "" -> weiterhin "#ff0000"). Jede dieser 21
  // Stellen zeichnete also in der Farbe, die zufaellig davor an der Reihe war. Auf dem
  // Feld hiess das konkret: die Namenslabels trugen die Farbe des zuletzt gezeichneten
  // Objekts statt ihrer Teamfarbe — im Screenshot stand die GAST-Spielerin Cassandra in
  // Heim-Bernstein neben dem Gast-Mitspieler Krag'Zul in Cyan. Genau das hat Chris
  // gesehen. Der Rest (Team-Ring, Bewegungs-Schweif, Bodenfarben, Highlight-Farben) hing
  // an derselben kaputten Quelle.
  //
  // FIX an der Wurzel statt an der einen Aufrufstelle: der Container der Leinwand ist der
  // Knoten, auf dem die Tokens tatsaechlich stehen. `closest` findet ihn standalone wie
  // eingebettet; der body-Rueckfall haelt den Aufruf am Leben, falls die Klasse einmal
  // fehlt (dann verhaelt es sich exakt wie bisher, es wird also nichts schlechter).
  const FARBWURZEL=cv.closest(".oly-battle-arena")||document.body;
  // CACHE (Performance-Review 16.11.): css() rief je Aufruf getComputedStyle (bis ~30x je Bild,
  // erzwingt Style-Neuberechnung). Die Tokens aendern sich nur mit dem Thema, nicht je Bild:
  // der Wert wird je Token gemerkt und verworfen, wenn (a) reset() laeuft, (b) sich das
  // data-theme der Wurzel aendert oder (c) 500 ms vergangen sind (faengt einen Wechsel der
  // System-Einstellung prefers-color-scheme ab). Ein leerer Wert (Token noch nicht aufloesbar)
  // wird nicht gemerkt.
  const cssCache=new Map();
  let cssCacheThema=null, cssCacheT=0;
  const cssLesen=v=>getComputedStyle(FARBWURZEL).getPropertyValue(v).trim();
  const css=v=>{
    const jetzt=(typeof performance!=="undefined"?performance.now():Date.now());
    const thema=FARBWURZEL.getAttribute?FARBWURZEL.getAttribute("data-theme"):null;
    if(thema!==cssCacheThema||jetzt-cssCacheT>500){ cssCache.clear(); cssCacheThema=thema; cssCacheT=jetzt; }
    let w=cssCache.get(v);
    if(w===undefined){ w=cssLesen(v); if(w!=="")cssCache.set(v,w); }
    return w;
  };
  let seed=1337;const rr=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  // EIGENER, UNABHAENGIGER SAATSTROM FUER DEN FOOTBALL-KICKOFF (football-kickoff-slot-plan-
  // 14-10.md Schritt 4, Abschnitt 3.1) — dasselbe Grundprinzip, das dieses Modul bereits an
  // anderer Stelle kennt ("`o.mutatorSaat`: Versatz fuer einen unabhaengigen Mutator-
  // Saatstrom … trennt Mutator-Ziehungsrauschen von einer echten Wirkung", Kommentar bei
  // `disziplinProbe`), hier aber als ECHTE, parallel laufende zweite Ziehungsfolge statt
  // eines Saat-VERSATZES auf derselben Folge. GRUND, KADERFEST GEMESSEN (node scripts/
  // miss-alle-disziplinen.mjs 48 football): ein Kickoff ist der einzige Moment in Football,
  // der eine KOMPLETT NEUE Serie eroeffnet (Down 1, frischer Feldstand) — jede zusaetzliche
  // `rr()`-Ziehung dort verschiebt die GESAMTE restliche Zufallsfolge dieses Spiels (jeden
  // Sack/jede Completion/jede Interception aller folgenden Downs), nicht nur den Kickoff
  // selbst. Erstfassung (Kickoff-Zufall auf der GEMEINSAMEN `rr()`-Folge, wie ueberall sonst
  // in Football ueblich) senkte rho je Spiel je nach Rueckgabe-Formel auf 0,783-0,791
  // (durchgefallen, unter der 0,80-Schranke) — selbst eine Variante, die NIE eine echte
  // Rueckgabe auswuerfelt (Touchback-Quote testweise auf 100% gesetzt, bei UNVERAENDERTEM
  // Spielausgang in JEDEM Fall), kostete allein durch die eine zusaetzliche Ziehung schon
  // 0,804->0,800 — der eindeutige Beweis, dass der Schaden aus der VERSCHIEBUNG der
  // Zufallsfolge kam, nicht aus der Mechanik selbst (dieselbe "Kaskade", vor der CLAUDE.md
  // warnt). Mit einem eigenen, parallelen Strom bleibt jede Nicht-Kickoff-Ziehung dieses
  // Spiels BIT-IDENTISCH zum Stand vor diesem Schritt, unabhaengig davon, ob/wie oft ein
  // Kickoff-Touchback oder eine -Rueckgabe gezogen wird — rho kehrt damit auf 0,804 zurueck
  // (s. PR-Beschreibung). Reseeded in bauFeldspiel() (eigener, fester Versatz auf denselben
  // Spiel-Seed) -- weiterhin voll deterministisch/reproduzierbar je Spiel-Saat, nur
  // UNKORRELIERT zur Hauptfolge.
  let kickoffSeed=1337;
  const kickoffRr=()=>{kickoffSeed=(kickoffSeed*1664525+1013904223)>>>0;return kickoffSeed/4294967296;};
  // SAAT-NORMALISIERUNG (Bug, gefunden beim Bau von Battle-Mode-PR6, 30./31.08.): alle vier
  // `seed=saat||1337`-Stellen (bauFeldspiel/bauBuehne/build/bauSpurt) erwarten eine Zahl.
  // Uebergibt man stattdessen einen Text-Seed -- genau das Format, das der Battle-Mode-Plan
  // selbst fuer den Produktivbetrieb vorschlaegt, "${saveId}:${seasonId}:...:${matchdayId}" --
  // landet der String unveraendert in `seed`, weil `saat||1337` einen truthy String einfach
  // durchreicht. rr() rechnet dann `seed*1664525`: `Number(nicht-numerischer-String)` ist NaN,
  // und `NaN>>>0` ist 0. JEDER Text-Seed kollabierte damit auf denselben Lauf ab Seed 0 --
  // unbemerkt, weil die Determinismus-Abnahme in PR5 nur mit Zahlen-Seeds (424242, 99) lief.
  // PR6 hat das nur am eigenen Aufrufer umgangen (eigener FNV-1a-Hash vor jedem Aufruf) --
  // das hier ist der Fix an der Quelle, fuer JEDEN Aufrufer von bau(saat)/build(saat), nicht
  // nur den einen. Verhalten fuer Zahlen/undefined/leeren String bleibt exakt wie vorher
  // (`saat||1337`) -- Achtung, das gilt NICHT fuer numerische Strings ("424242"): die kamen
  // vorher unveraendert durch `saat*1664525` (JS koerziert numerische Strings klaglos), laufen
  // jetzt aber durch den Hash-Pfad und liefern damit einen ANDEREN Lauf als vor diesem Fix.
  // Nur echte, nicht-leere Text-Seeds waren vom Kollaps-Bug betroffen und sind das Ziel hier.
  // GAST-RUECKFALL SYMMETRISCH (07.12., Chris: „ja korrigieren“, docs/design/sonden-gast-symmetrie-07-12.md): ohne jeden
  // Eintrag in `place` fuer die Disziplin stellte die Heimseite ihre besten n nach `d[disz]`, die Gastseite aber die ersten n
  // im OPP-Array. Neu stellen beide Seiten ihre besten n nach derselben Sortierung (stabil, derselbe Vergleich wie die Heimseite).
  // Stempel `seasonState.gastRueckfall` (lib/resolve/gast-rueckfall.ts), Umschlag `formatByDisciplineId.gastRueckfall`: nur der
  // Rueckweg "alt" reist mit; ohne Feld gilt "neu". Messhebel `window.__arena.gastRueckfall("alt"|"neu"|null)` vor dem Umschlag.
  // Wirkt NUR, wenn die Gastseite fuer die Disziplin gar keinen Eintrag traegt; eine gesetzte Aufstellung bleibt unberuehrt.
  let GAST_RUECKFALL_EXPLIZIT=null;
  function gastRueckfallSym(){
    if(GAST_RUECKFALL_EXPLIZIT!=null)return GAST_RUECKFALL_EXPLIZIT!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.gastRueckfall;
    return f!=="alt";
  }
  // Die Reihe, aus der die Gastseite ohne Aufstellung ihre ersten n nimmt: "neu" sortiert wie die Heimseite, "alt" das OPP-Array.
  function gastRueckfallReihe(disz){
    return gastRueckfallSym()?[...OPP].sort((a,b)=>(b.d[disz]||0)-(a.d[disz]||0)):OPP;
  }
  function normalisiereSaat(saat){
    if(typeof saat==="string"&&saat.length){
      let h=2166136261;
      for(let i=0;i<saat.length;i++){h^=saat.charCodeAt(i);h=Math.imul(h,16777619);}
      return h>>>0;
    }
    return saat||1337;
  }

  function homeFor(side,row,i,n){
    // POD (s. bfPodHome unten): nur waehrend eines Pod-build(), sonst unveraendert.
    if(bfPodKader)return bfPodHome(side,row,i,n);
    const cols=[side===0?MID-140:MID+140,side===0?MID-300:MID+300,side===0?MID-460:MID+460];
    return{x:cols[row],y:70+(H-140)*(n<2?0.5:i/(n-1||1))};
  }

  // Ist die Flanke schon losgelassen? Je Seite eine Entscheidung, nicht je Kopf.
  let freigabe=[false,false];

  // DER KONTROLLPUNKT (s. ARENA_DOMINATION oben) — null ausser bei Battlefield, dort von
  // build() gesetzt: {x,y,radius,kapZeit,punkteJeSekunde,punkteZumSieg,rolleErobert,
  // besitz,fortschritt,erobertVon,punkte}. besitz ist 0/1/null (neutral), punkte ist
  // [seite0,seite1]. Von MOTOREN[d].sichern()/zurueck() mitgefuehrt wie freigabe/pfeile —
  // sonst wuerde eine laufende Messung (einflussVon &c., die build() zwischendurch fuer
  // andere Disziplinen aufruft) den Kontrollpunkt einer gerade sichtbaren Battlefield-
  // Partie unter der Hand vertauschen.
  let KP=null;

  // ===================================================================================
  // BATTLEFIELD IM POD-FORMAT: VIER TEAMS GLEICHZEITIG IM SELBEN KAMPF (02.11.).
  //
  // Chris am 01./02.11., woertlich: „nein auch bei battlefield reicht kein hinweistext! da sollen
  // 4 teams gleichzeitig FFA machen". Battlefield wird seit 01.11. als Vierergruppe (Pod, 2-1-0-0)
  // gewertet; die Arena zeigte bis hierher trotzdem ein Zwei-Team-Duell. Jetzt laufen alle vier
  // Teams als echtes Free-for-all im SELBEN Echtzeitkampf um dieselben drei Orte (Nord, Mitte,
  // Sued) — derselbe Motor (baueEinheit, stepSim, Kit-Skills, Rueckzug, Domination-Punktwahl),
  // nur mit N Seiten statt zwei. Konzept und Messung: docs/design/battlefield-pod-ffa-02-11.md.
  //
  // DAS DUELL BLEIBT BIT-IDENTISCH. Der Pod ist ausschliesslich ueber zwei Wege erreichbar:
  //  - `bfPodKader` ist NUR waehrend eines build()-Aufrufs gesetzt (headless: bfPodLauf(), Anzeige:
  //    bfPodAnzeigeBauen()) und sonst `null`; homeFor()/build() lesen ihn.
  //  - `KP.pod` traegt den gebauten Pod durch das Spiel (Seitenzahl, Ausscheidezeiten). KP wird von
  //    MOTOREN[d].sichern()/zurueck() mitgefuehrt, ein Pod-Lauf mitten in einem sichtbaren Duell
  //    (oder umgekehrt) kann sich also nicht gegenseitig den Zustand vertauschen.
  // Jede fuer N Seiten verallgemeinerte Zeile (kpPraesenzAm, kpTick, dominationZielWahl, ...)
  // rechnet fuer N=2 exakt dieselben Zahlen wie vorher — nachgeprueft per Fingerabdruck
  // (tests/battlefield-pod-ffa.test.ts, Teil 1).
  let bfPodKader=null;
  // BATTLEFIELD-POD-FORMAT (17.11., s. BF_D5): "domination5" | "orte3". SEIT 22.11. ist "domination5" die
  // MOTOR-VORGABE (Fuenf-Punkte-Domination mit Respawn bei sinkenden HP, docs/design/battlefield-5punkte-22-11.md);
  // "orte3" (das Gefecht je Ort, bit-identisch zum Stand vor dem 17.11.) bleibt als Rueckweg, ueber
  // `optionen.format`, `pod.format` (Host) oder window.__arena.battlefieldFormat("orte3"). Gebucht wird das
  // Format je Spieltag aus dem Spielstand-Stempel (lib/resolve/battlefield-format.ts), nie aus dieser Vorgabe.
  // Hier oben deklariert, weil reset() beim Laden laeuft; die Leser sind Funktionsdeklarationen.
  // SEIT 28.11. "domination5frei" (Fuenf Punkte frei, docs/design/battlefield-bau-28-11.md); "domination5" bleibt Rueckweg.
  let BF_POD_FORMAT="domination5frei";
  function bfPodFormatPruefen(f){
    if(f!=="orte3"&&f!=="domination5"&&f!=="domination5frei")throw new Error("Battlefield-Format unbekannt: "+f+" (erwartet orte3|domination5|domination5frei)");
    return f;
  }
  // Das Format des gerade gebauten Pods (Anzeige/Lauf), sonst das eingestellte.
  function bfPodFormat(){ return (KP&&KP.pod&&KP.pod.format)||BF_POD_FORMAT; }
  // FUENF-PUNKTE-FAMILIE (28.11.): "domination5" (Stand 22.11.) und "domination5frei" (docs/design/battlefield-bau-28-11.md)
  // teilen Geometrie, Takt, Respawn und Anzeige; nur Planung, Mitte-Ertrag und Wertung unterscheiden sich (bfd5Gefecht).
  function bfIstD5(f){ return f==="domination5"||f==="domination5frei"; }
  function bfPodTaktSek(){ return bfIstD5(bfPodFormat())?BF_D5.taktSek:BFFFA.taktSek; }
  function bfPodOrtName(i){ return bfIstD5(bfPodFormat())?(BF_D5.orte[i]||{}).name:BF_ORT_NAMEN[i]; }
  let bfPodAnzeigeVorgabe=null, bfPodAnzeigeVereinSnap=null; // Anzeige, s. bfPodAnzeigeKontext()
  const bfPodAktiv=()=>!!(KP&&KP.pod);
  const kampfSeitenN=()=>(KP&&KP.pod)?KP.pod.N:2;
  // FARBE JE KAMPFSEITE: Seite 0/1 exakt wie bisher (--home/--away), Seite 2/3 nur im Pod.
  // Gruen und Violett liegen im Farbkreis zwischen Orange (--home) und Tuerkis (--away) und sind
  // auf Sand wie auf Stein gegeneinander unterscheidbar.
  const BF_POD_FARBEN=["#7BC86C","#C77DDB"];
  const kampfSeitenFarbe=(s)=>s===0?css("--home"):s===1?css("--away"):BF_POD_FARBEN[(s-2)%BF_POD_FARBEN.length];
  const kampfTeamName=(s)=>(VEREIN[s]&&VEREIN[s].name)||("Team "+(s+1));
  // AUFSTELLUNG IM POD: vier Ecken. Seite 0 oben links, 1 oben rechts, 2 unten links, 3 unten
  // rechts. Die drei Orte liegen auf der Mittellinie (ARENA_DOMINATION) — damit hat JEDES Team
  // dieselbe Geometrie: einen nahen Ort (geteilt mit dem Nachbarn auf derselben Hoehe), die Mitte
  // (fuer alle gleich weit) und einen fernen Ort. Reihe 0 steht vorn (zur Mitte), Reihe 2 hinten.
  function bfPodHome(side,row,i,n){
    const links=side%2===0, oben=side<2;
    const versatz=[250,370,480][row]??480;
    // Spiegelbildlich um H/2 wie die Orte (85/235/385 von 470), oben Platz fuer die Vier-Team-Tafel.
    const y0=oben?72:H/2+30, y1=oben?H/2-30:H-72;
    return{x:links?MID-versatz:MID+versatz, y:n<2?(y0+y1)/2:y0+(y1-y0)*i/(n-1)};
  }

  // Der Platz, den ein Kaempfer wirklich einnimmt. Das Icon ist 40 breit, der Lebensbalken
  // 44, darunter stehen Name und Befehl — deshalb quer mehr als hoch.
  const KOERPER_X=58, KOERPER_Y=70;

  // REICHWEITEN WERDEN VOM KOERPER AUS GEMESSEN, nicht von Mittelpunkt zu Mittelpunkt.
  //
  // Das ist keine Kosmetik: seit sich niemand mehr in jemand anderem stehen kann, waere ein
  // Schlag mit Kit-Reichweite 18 nie wieder gelandet — die beiden stehen ja schon 48 px
  // auseinander, weil sie zwei Koerper sind. Die Zahl aus dem Kit ist der Arm, nicht der
  // Abstand der Fusspunkte.
  function reichweiten(skills,fern){
    if(fern)return{reach:KOERPER_X+SKILLS.shoot.reichweite,reichNah:KOERPER_X+SKILLS.shoot.reichweite};
    const sw=(skills||[]).find(id=>SKILLS[id]&&SKILLS[id].reichweiteSchwer);
    if(!sw)return{reach:KOERPER_X+RANGE,reichNah:KOERPER_X+RANGE};
    return{reach:KOERPER_X+SKILLS[sw].reichweiteSchwer,reichNah:KOERPER_X+SKILLS[sw].reichweite};
  }

  // EIN BAUWEG FUER BEIDE SEITEN.
  //
  // Bis hierher hatte jede Seite ihren eigenen. Unsere Spieler bekamen Slot-Aufschlag,
  // Traits, Formkarte und Intensitaetsstufe und wurden ueber mitAufschlag in den
  // Attributen angehoben; die Gegner bekamen nur Disziplinwert plus Formkarte, ihre
  // Persoenlichkeit aus einer Rotation nach Zeilennummer und nie einen Slot.
  //
  // Gemessen: im SPIEGELKAMPF — dasselbe Team gegen eine identische Kopie seiner selbst —
  // verlor die linke Seite 2:6 in 24 von 24 Kaempfen, und die "identischen" Klone hatten
  // nicht einmal dieselben Werte (Krolach 298 Leben links, 286 rechts). Ein Spiegel war
  // gar kein Spiegel. Damit war jede Serie eine Messung meiner zwei Codepfade, nicht der
  // Spieler. Vorher schon ausgeschlossen: Tempo (TMP 40 fuer alle -> 0:6 in 24 von 24),
  // Befehle (alle mitlinie -> 0:6), Seitentausch (A-A links -> 0:6). Es lag am Bauweg.
  //
  // Jetzt geht jede Einheit durch dieselbe Funktion. Unterschiede duerfen nur noch aus
  // DATEN kommen — Formkarte, Intensitaet, Ermuedung, Attribute, Slot —, nie mehr daraus,
  // auf welcher Seite jemand steht.
  // DER HEBEL FUER MESSUNGEN. einflussVon() will wissen, was ein Attribut wirklich
  // bewirkt, und hebt es dafuer bei EINEM Teilnehmer um ein paar Punkte an. Damit das
  // ueberall dieselbe Wirkung hat, gibt es genau eine Stelle, an der die Rohattribute
  // gelesen werden: hier. Wer stattdessen die fertigen Kampf- oder Laufwerte nachtraeglich
  // anfasst, umgeht Slot-Aufschlag, Form und Stufe — und misst dann eine kuerzere Kette,
  // als das Spiel sie rechnet. Im Spielbetrieb ist der Hebel immer null.
  let ATTR_HEBUNG=null;
  let SKILL_HEBUNG=null; // Sub-Skill-Sonde (subskillEinflussVon), nur Messung
  const hebungRoh=(p)=>{
    if(!ATTR_HEBUNG||ATTR_HEBUNG.wer!==p.n)return p.a;
    const a={...p.a};
    a[ATTR_HEBUNG.attribut]=Math.min(100,(a[ATTR_HEBUNG.attribut]||0)+ATTR_HEBUNG.plus);
    return a;
  };
  // MUTATOR ORGANISCH (29.09.): der Tagesbonus eines Mutator-Treffers sitzt an GENAU DIESER
  // Stelle — nach dem Messhebel, vor Slot-/Form-Aufschlag und vor jedem Rezept. Ohne Treffer
  // gibt mitMutator() dasselbe Objekt zurueck, der Pfad ist dann bitgleich zu vorher.
  const gehoben=(p)=>mitMutator(hebungRoh(p),mutatorTreffer(p));

  // DIE EIGNUNG MUSS MITGEHEN — sonst misst die Abnahme das Gegenteil von dem, was sie soll.
  //
  // Das war ein Fehler in MEINEM Massstab, und er hat die Arena-Zahlen erklaert. Im Spiel
  // ist die Eignung eine Funktion der Attribute: calculateRawDisciplineScore in
  // lib/player-formulas/discipline-rating-engine.ts summiert Attribut x Gewicht ueber die
  // Matrix. Wer Power gewinnt, gewinnt im TDM Eignung — das IST der Kanal, den die Matrix
  // beschreibt.
  //
  // Meine Messung hob das Attribut, liess die Eignung aber stehen. Und weil aufEignung()
  // die drei Kampfwerte auf genau diese Eignung normiert, war das Ergebnis vorbestimmt:
  // ein gehobenes Kampfattribut aendert nur noch die FORM (LP gegen ANG gegen VER), nie
  // die MENGE. Nur TMP und AUS liegen ausserhalb der Normierung — also las die Messung
  // ausgerechnet die Bewegung als das, was alles entscheidet. Im Fechten kam Speed damit
  // auf 94,5 %, im TDM Speed und Dexterity zusammen auf 67 %, waehrend Power bei
  // Matrixgewicht 28 auf 5,5 % lag.
  //
  // Der Kanal war nicht kaputt — ich hatte ihn zugehalten und mich dann ueber die Stille
  // gewundert. Jetzt hebt die Anhebung die Eignung mit, und zwar genau um das, was die
  // Matrix dafuer vorsieht.
  const eigHebung=(p,d)=>{
    if(!ATTR_HEBUNG||ATTR_HEBUNG.wer!==p.n)return 0;
    const w=(BASIS_JE_DISC[d]||{})[ATTR_HEBUNG.attribut]||0;
    if(!w)return 0;
    const alt=p.a[ATTR_HEBUNG.attribut]||0;
    return (Math.min(100,alt+ATTR_HEBUNG.plus)-alt)*w/100;
  };
  function baueEinheit(p,side,row,i,n,id,slId,ordung,zielPers,dId,slotDef){
    const d=dId||"tdm";
    // P1 (07.10.): Zusammenhalt/Bindung je Disziplin als Handwerk, s. persDefVon().
    const bh=behav(p.n,d);
    // MUTATOR ORGANISCH (29.09.): hier stand `+tr.netto` — der flache +6-Weg ueber die zwei
    // Slot-Fokus-Attribute ("eng"). Er ist ERSETZT, nicht ergaenzt: der Mutator wirkt jetzt in
    // allen vier Chassis gleich, ueber gehoben() auf alle zwoelf Attribute und ueber
    // eigMutator() auf die Eignung (s. MUTATOR_ORGANISCH). Beides nebeneinander waere dieselbe
    // Doppelbuchung, die das Konzeptdokument (Abschnitt 5.2) benennt — und der eng-Weg hob zwei
    // Attribute staerker als die uebrigen, verschob also Einflussanteile gegen die Matrix.
    const engPunkte=(slId?slotAufschlag(p,slId,d,slotDef):0);     // haengt an der Position
    const breitPunkte=breitPunkteVon(p,d);                       // trifft jeden gleich
    // DIESELBE LUECKE WIE IM FELDSPIEL, AUF DER BUEHNE UND AUF DER BAHN — die letzte der
    // vier. `p.d` haelt nur "tdm" und "spurt" vorberechnet; fuer Fechten, Mini-DM und
    // Battlefield fiel der Basiswert damit auf 0, und `eigWert` bestand nur aus Slot-,
    // Trait- und Formzuschlag. Nachgemessen (Fable, Arena-Recherche) lagen Fechtens
    // Eignungswerte zwischen -8,5 und +18,5; Johanna kaempfte mit 3 Lebenspunkten,
    // Cassandra mit 1,5. Fechtens gemessene 0,769 waren deshalb keine Fecht-Rangtreue.
    //
    // Und hier faellt der Fehler schwerer als in den anderen drei Chassis: `eigWert` geht
    // ueber aufEignung() direkt in die KAMPFWERTE ein, ist also nicht nur Anzeige.
    const eigOhneMutator=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))
                  +engPunkte+breitPunkte+eigHebung(p,d);
    const eigWert=eigOhneMutator+eigMutator(p,d);
    // Erst die Attribute heben, dann die Kampfwerte daraus ziehen — nicht umgekehrt.
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttribute(slId,d,true,slotDef),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttribute(slId,d,false,slotDef),d);
    // Rezepte geben die FORM, die Eignung gibt die MENGE.
    const sMod=aufEignung(stats({...p,a:attr},d),eigWert);
    const s={};
    for(const k of KEYS)s[k]=Math.round(sMod[k]*10)/10;
    s.MANA=sMod.MANA;
    const h=homeFor(side,row,i,n);
    const fern=p.fern===true;
    // BACKLOG #156, SCHRITT 1: Klassenwerte aus dem aufgeloesten Kampf-Archetyp statt aus
    // PLATZHALTER_ARCHETYP — s. Kommentar dort. `arch` ist reines Debug-/Mess-Feld (u.a.
    // disziplinProbe(), s. window.__arena weiter unten), veraendert kein Kampfverhalten.
    const archetyp=kampfArchetypVon(p);
    return {id,n:p.n,side,row,eig:eigWert,eigOhneMutator,mutatorTreffer:mutatorTreffer(p),charisma:p.a.charisma||0,slot:slId||null,
      // groesse (s. groesseFaktor/bauFeldspiel::bauSpieler): reine Zeichen-Angabe, rein
      // additiv nach allen Kampfwerten oben berechnet.
      groesse:p.groesse??null,
      arch:archetyp.name,stunResist:archetyp.stunResist,knockbackResist:archetyp.knockbackResist,
      ord:ordung||"mitlinie",zielP:zielPers||PERSZIEL[persOf[p.n]||"duellant"],heiler:istHeiler(p),...s,...bh,
      hp:s.LP*LEBEN_JE_LP,max:s.LP*LEBEN_JE_LP,x:h.x,y:h.y,hx:h.x,hy:h.y,cd:0,down:false,downBis:null,lunge:0,tgt:null,
      dodge:0,dx:0,dy:0,reev:0,retreat:0,lastHit:null,
      fern,...reichweiten(p.skills,fern),stun:0,
      skills:kitVon(p.skills),mp:vorrat(s.MANA),mpMax:vorrat(s.MANA),sp:vorrat(s.AUS),spMax:vorrat(s.AUS),
      ...regenAls(p.skills),cds:{},invuln:0,cast:null,castLeft:0,castZiel:null,trail:[],rtCd:0,
      schild:0,schildT:0,schildVon:null,wurzel:0,letzterSkill:null,bereit:{},leer:0,zwang:false,durch:false,
      durchAn:false,zielSeit:0,tgtVor:null,bindAn:null,cdTrenn:0,leineHielt:false,
      st:{dmg:0,heal:0,tank:0,verh:0,ko:0,koAnteil:0,cc:0,schild:0,wieder:0,ff:0,tode:0,beihilfe:0,gegen:{},fuehrung:0}};
  }

  // Die Slots einer Reihe, in der Reihenfolge, in der sie definiert sind. Unsere Seite
  // bekommt ihren Slot aus der Aufstellung; die Gegner haben keine Aufstellung, die wir
  // kennen — sie bekommen den Slot ihrer Reihe. Damit trifft sie derselbe Aufschlag nach
  // derselben Regel, statt gar keiner.
  const slotsDerReihe=(row,d)=>slotsVon(d||"tdm").filter(sl=>slotReihe(sl.id)===row);

  function build(saat){
    matrixStandAnwenden();
    // ZIELANSAGE zurueck auf Anfang — VOR den Weichen nach unten, damit ein Wechsel der
    // Disziplin (renderDbar ruft reset()) keine Ansage aus einem alten Kampf mitschleppt.
    // Die beiden Zeilen sind fuer Feldspiel/Buehne/Bahn wirkungslos: dort fragt sie niemand.
    KFOKUS=null; KFOKUS_CD=0;
    if(istFeldspiel(disc)){feldspielDisc=disc; return bauFeldspiel(saat);}
    // WEG C PARALLEL (Stufe 3): NUR hier, im Live-Pfad, bekommt die Flag-10-Schicht ihre Szene —
    // MOTOREN[bd].bau() ruft bauBuehne() direkt und baut nie eine. Bei jedem anderen Flag ist
    // SANDSACK_PAR_FILM null, die Zeile tut dann nichts.
    if(istBuehne(disc)){buehneDisc=disc; const erg=bauBuehne(saat); if(SANDSACK_PAR_FILM)sandsackParSzeneBauen(); return erg;}
    if(istBahn(disc)){bahnDisc=disc; bahnAktuelleSaat=saat; return bauSpurt(saat);}
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat);U=[];floats.length=0;t=0;done=false;freigabe=[false,false];pfeile=[];MESS={};
    // HIGHLIGHT-ZUSTAND EINES NEUEN KAMPFES (s. schalteAus oben): "erster Blutzoll" gehoert
    // zu GENAU diesem Spiel — ohne den Reset bliebe er nach dem ersten Kampf einer Sitzung
    // fuer immer "schon vergeben", und kein spaeteres Spiel haette je wieder ein First Blood.
    ersteAusschaltungVergeben=false;
    // GROSS-COOLDOWN (s. kampfGrossDrosseln oben) gehoert zu GENAU diesem Spiel — ohne
    // diesen Reset bliebe die letzte grosse Marke des vorigen Kampfes stehen und wuerde das
    // naechste Spiel um bis zu KAMPF_GROSS_COOLDOWN_SEK verkuerzt anlaufen lassen.
    letzterGrosserT=-Infinity;
    // KONTROLLPUNKT NEU AUFSETZEN (nur Battlefield, s. ARENA_DOMINATION) — VOR PLAN/id,
    // damit ein Wechsel weg von Battlefield (disc jetzt tdm/mini-dm) KP wieder auf null
    // setzt statt eine tote Kontrollpunkt-Anzeige/Wertung aus dem letzten Battlefield-Kampf
    // mitzuschleppen.
    {
      // DREI ORTE (27.10.): KP ist jetzt der Spielstand (punkte, Regeln) plus `orte`, je Ort
      // {name,x,y,besitz,fortschritt,erobertVon} — dieselben Felder, die der Einzelpunkt hatte.
      const kf=dominationVon(disc);
      KP=kf?{radius:kf.radius,kapZeit:kf.kapZeit,
        punkteJeSekunde:kf.punkteJeSekunde,punkteZumSieg:kf.punkteZumSieg,
        rolle:kf.rolle||{},
        orte:kf.orte.map(o=>({name:o.name,x:MID,y:Math.round(H*o.fy),besitz:null,fortschritt:0,erobertVon:null})),
        punkte:[0,0]}:null;
      // POD (s. bfPodKader): N Seiten statt zwei, je Seite ein Punktekonto und eine
      // Ausscheidezeit (null = noch im Spiel). Nur Battlefield hat Orte (KP), nur dort gibt es Pods.
      if(KP&&bfPodKader){
        const N=bfPodKader.length;
        KP.punkte=new Array(N).fill(0);
        KP.pod={N, rausT:new Array(N).fill(null)};
      }
    }
    PLAN=schlachtplan();
    let id=0;
    if(KP&&KP.pod){ bfPodBau(); dominationStart(); return; }

    // UNSERE SEITE — Slot aus der Aufstellung, Befehl aus dem Slot, Ziel aus der
    // Persoenlichkeit (oder aus dem, was der Spieler von Hand gesetzt hat).
    const d=disc, n=jeSeiteVon(d), slotListe=slotsVon(d);
    // ERSATZAUFSTELLUNG wie auf der Bahn: fuer TDM stellt Chris von Hand auf, eine neue
    // Arena-Disziplin hat noch keine Aufstellung — und ohne Kaempfer laesst sich nichts
    // messen. Wer nicht gesetzt ist, wird nach Eignung gesetzt. Stellt jemand von Hand
    // auf, gilt seine Aufstellung.
    const gesetzt=inDisc(d);
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[d]||0)-(a.d[d]||0)).slice(0,n);
    const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
    // TDM-GEFECHT (Verdrahtung 11.11., s. Kopfkommentar bei tdmDuellRoster() weiter unten):
    // das vorab entschiedene Gefecht ersetzt den alten kontinuierlichen Zweikampf-Aufbau
    // unten vollstaendig fuer TDM -- frueher Return, kein Byte der Reihen-/Slot-Logik darunter
    // wird fuer diese Disziplin noch erreicht. `tdmDuellRoster()` (statt einer zweiten Kopie
    // der Rollenauswahl hier) ist dieselbe Funktion, die auch `spieleTdmGefecht()` fuer die
    // Headless-Buchung ruft -- GARANTIERT dieselben zwei Seiten, "gezeigt = gebucht".
    if(d==="tdm"){
      if(startlaufAusgelassen&&!engineStartFertig)return;
      const {mine:mineTdm,gegner:gegnerTdm}=tdmDuellRoster();
      if(mineTdm.length&&gegnerTdm.length){
        const alleTdm=[...mineTdm,...gegnerTdm];
        const g=tdmGefecht([mineTdm,gegnerTdm],seed,n);
        const seitenZaehlerTdm=[0,0];
        U=g.kaempfer.map((k,i)=>{
          const p=alleTdm[i];
          const idxSeite=seitenZaehlerTdm[k.side]++;
          const seitenGroesse=k.side===0?mineTdm.length:gegnerTdm.length;
          return baueEinheit(p,k.side,1,idxSeite,seitenGroesse,i,k.slot,
            order[p.n]||slotOrd(k.slot),zielOf[p.n],d,SLOTVON[k.slot]);
        });
        // <hash-aus> LEBENSBALKEN (30.12., reine Anzeige): Schaden, Heilung und Regeneration des Protokolls stehen in den Lebenspunkten des GEFECHTS (`stand0`), nicht in `LP*LEBEN_JE_LP`
        // von baueEinheit(); ohne diese Zeilen war der Balken 2- bis 20-mal zu gross. Gelesen wird der Stand VOR dem ersten Takt (`k.stand0` kann eine Verletzung im Gefecht aendern).
        const startTdm=(g.gefechte&&g.gefechte.length?g.gefechte[0]:g).gefecht.start;
        U.forEach((u,i)=>{ const s=startTdm&&startTdm.k[i]; if(s&&s.stand>0)u.hp=u.max=s.stand; });
        // </hash-aus>
        tdmReplayStarten(g);
      }
      return;
    }
    // BATTLEFIELD: eigene Rollen je Kadergroesse (bfSlotsFuer), sonst unveraendert slotListe.
    const kSlotsHeim=bfSlotsFuer(d,mine.length);
    const slotListeHeim=kSlotsHeim||slotListe;
    const slotFuer=(p,i)=>(place[p.n]&&place[p.n].d===d)?place[p.n].slot
                          :((slotListeHeim[i%Math.max(1,slotListeHeim.length)]||{}).id||null);
    const byRow={0:[],1:[],2:[]};
    mine.forEach((p,i)=>byRow[slotReihe(slotFuer(p,i))].push(p));
    for(const row of[0,1,2]){
      byRow[row].forEach((p,i)=>{
        const slId=slotFuer(p,mine.indexOf(p));
        U.push(baueEinheit(p,0,row,i,byRow[row].length,id++,slId,
          order[p.n]||slotOrd(slId),zielOf[p.n],d,bfSlotDef(kSlotsHeim,slId)));
      });
    }

    // GEGNERSEITE — derselbe Aufruf. Der Slot kommt aus der Reihe, Befehl und Ziel aus
    // dem Schlachtplan der KI (das ist ihre Taktik, so wie die Aufstellung unsere ist);
    // fehlt der Plan, greift derselbe Standard wie bei uns.
    // Die Gegnerliste ist fuer sechs gebaut. Bei vier Koepfen je Seite werden die besten
    // vier genommen und neu auf die Reihen verteilt, statt zwei Reihen leer zu lassen.
    //
    // DIE GASTSEITE LIEST DIE AUFSTELLUNG GENAUSO WIE DIE HEIMSEITE — sonst rechnet die
    // Arena immer mit `art.jeSeite` Gegnern, egal wie viele der Gegner-Manager tatsaechlich
    // gesetzt hat. Zeichen fuer Zeichen wie bauFeldspiel/bauBuehne (dort `feldspielDisc`/
    // `buehneDisc`, hier `d`, das oben bereits `disc` ist). Ohne Aufstellung die besten n wie
    // die Heimseite (gastRueckfallReihe, Rueckweg "alt" = das alte `OPP.slice(0,n)`).
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===d);
    const gegner=(gastGesetzt.length?gastGesetzt:gastRueckfallReihe(d)).slice(0,n);
    // BATTLEFIELD-GASTSEITE (27.10.): derselbe Weg wie die Heimseite — Slot aus der Aufstellung,
    // sonst reihum aus den Rollen fuer GENAU diese Kopfzahl (bfSlotsFuer), Reihe aus dem Slot.
    // Vorher bekam die Gastseite den Slot ihrer Reihe aus der VIERER-Liste, bei 2 gegen 2 also
    // nie die Rollen der Heimseite. Alle anderen Arena-Disziplinen laufen unveraendert unten weiter.
    const kSlotsGast=bfSlotsFuer(d,gegner.length);
    if(kSlotsGast){
      const gByRow={0:[],1:[],2:[]};
      gegner.forEach((o,i)=>{
        const z=(PLAN&&PLAN.zuteilung[o.n])||{};
        const slId=(place[o.n]&&place[o.n].d===d)?place[o.n].slot
                   :(z.slot||(kSlotsGast[i%kSlotsGast.length]||{}).id||null);
        gByRow[slotReihe(slId)].push({o,slId,z});
      });
      for(const row of[0,1,2]){
        gByRow[row].forEach(({o,slId,z},i)=>{
          U.push(baueEinheit(o,1,row,i,gByRow[row].length,id++,slId,
            z.ord||slotOrd(slId),z.zielP||(o.jagd?"bedrohung":null),d,bfSlotDef(kSlotsGast,slId)));
        });
      }
      dominationStart();
      return;
    }
    const oByRow={0:[],1:[],2:[]};
    // Wertung-Bug (01.09., Chris live in der Arena: Score/Feed liefen, die Wertungstabelle
    // blieb aber komplett leer — kein Standbild-Fund wie Bug 1/2, sondern ein Absturz VOR dem
    // ersten Frame). Root Cause: o.row ist ein reiner STANDALONE-Mockup-Wert (die
    // handkuratierten OPP-Eintraege ganz oben in dieser Datei) — echte Spielstaende laufen
    // ueber arena-kader-adapter.ts::zuArenaSpieler, dessen ArenaSpieler-Typ gar kein `row`
    // Feld kennt. Sobald ein echter Gegnerkader GENAU so viele attributvollstaendige Spieler
    // stellt wie die Disziplin braucht (n===OPP.length — der Normalfall, kein Sonderfall),
    // griff dieser Zweig ungeprueft auf o.row zu: oByRow[undefined].push(o) wirft
    // "Cannot read properties of undefined (reading 'push')". Der Fehler flog uncaught aus
    // build() -> reset() -> der EINMALIGEN Zeile ganz unten in dieser Datei
    // ("renderAll();renderOpp();renderProfile();reset();requestAnimationFrame(loop)") — das
    // requestAnimationFrame(loop) DANACH in derselben Anweisung lief dadurch nie an. Der Motor
    // stand von Anfang an vollstaendig still: kein Frame, kein window.__arena, keine einzige
    // Wertungszeile — der Play-Klick blieb wirkungslos (sein eigener Klick-Handler war zwar
    // laengst registriert und schaltete "running" brav um, aber ohne laufende Schleife las das
    // nie jemand). Fix: o.row nur nehmen, wenn es wirklich eine gueltige Reihe (0/1/2) ist,
    // sonst dieselbe Verteilungsformel wie im n!==OPP.length-Fall — echte Kader fallen jetzt
    // automatisch auf die berechnete Verteilung zurueck, statt den ganzen Motor zu reissen.
    const gueltigeReihe=(o)=>typeof o.row==="number"&&oByRow[o.row]!==undefined;
    gegner.forEach((o,i)=>oByRow[n===OPP.length&&gueltigeReihe(o)?o.row:Math.min(2,Math.floor(i*3/n))].push(o));
    for(const row of[0,1,2]){
      oByRow[row].forEach((o,i)=>{
        const reihenSlots=slotsDerReihe(row,d);
        const z=(PLAN&&PLAN.zuteilung[o.n])||{};
        const slId=z.slot||(reihenSlots[i%Math.max(1,reihenSlots.length)]||{}).id
                   ||(slotListe[i%Math.max(1,slotListe.length)]||{}).id||null;
        U.push(baueEinheit(o,1,row,i,oByRow[row].length,id++,slId,
          z.ord||slotOrd(slId),z.zielP||(o.jagd?"bedrohung":null),d));
      });
    }
  }

  // DIE N SEITEN EINES POD-KAMPFES (s. bfPodKader oben). Jedes Team geht durch DENSELBEN Weg wie
  // die Heimseite im Duell: Aufstellung (`place`, je Pod-Team vom Aufrufer eingesetzt), ohne
  // Aufstellung die besten k nach Eignung DIESER Disziplin, Rollen fuer genau diese Kopfzahl
  // (bfSlotsFuer), Reihe aus der Rolle, Befehl aus der Rolle (oder dem Befehl des Managers).
  // Einziger bewusster Unterschied zur Heimseite: die Ersatzaufstellung sortiert nach der ECHTEN
  // Eignung (dieselbe Formel wie baueEinheit), nicht nach `p.d[d]` — das ist fuer Battlefield
  // nicht vorberechnet (s. Eignungsluecke in CLAUDE.md), die Sortierung waere sonst die
  // Kaderreihenfolge, und welches Team seine Besten bringt, haenge an der Zeilenfolge.
  function bfPodBau(){
    const d=disc, n=jeSeiteVon(d);
    const eigVon=(p)=>p.d&&p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{});
    let id=0;
    bfPodKader.forEach((kader,side)=>{
      const gesetzt=kader.filter(p=>place[p.n]&&place[p.n].d===d);
      const ersatz=[...kader].sort((a,b)=>eigVon(b)-eigVon(a)).slice(0,n);
      const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
      const kSlots=bfSlotsFuer(d,mine.length);
      const liste=kSlots||slotsVon(d);
      const slotFuer=(p,i)=>(place[p.n]&&place[p.n].d===d)?place[p.n].slot
                            :((liste[i%Math.max(1,liste.length)]||{}).id||null);
      const byRow={0:[],1:[],2:[]};
      mine.forEach((p,i)=>byRow[slotReihe(slotFuer(p,i))].push(p));
      for(const row of[0,1,2]){
        byRow[row].forEach((p,i)=>{
          const slId=slotFuer(p,mine.indexOf(p));
          U.push(baueEinheit(p,side,row,i,byRow[row].length,id++,slId,
            order[p.n]||slotOrd(slId),zielOf[p.n],d,bfSlotDef(kSlots,slId)));
        });
      }
    });
    for(let s=0;s<bfPodKader.length;s++)if(!FUEHRUNG[s])FUEHRUNG[s]={wert:0,wer:null};
  }

  // BEDROHUNG — wer Schaden macht, wird zum Ziel. Heilung zaehlt mit, aber schwaecher:
  // ein Heiler soll auffallen, aber nicht mehr als der, der gerade jemanden umbringt.
  const bedrohungVon=(u)=>u.st.dmg+u.st.heal*0.6+u.st.ko*120;

  // SCHADEN AN EINER STELLE. Nahkampf, Pfeil und Hammerschlag rechnen sonst leicht
  // auseinander — und "getankt" (Rohschaden vor Minderung) waere dann nicht mehr
  // dasselbe wie in der Tabelle behauptet.
  //
  // Der Schild von Blessed Shield sitzt VOR den Lebenspunkten: er schluckt den bereits
  // geminderten Schaden. Was er schluckt, wird dem Zauberer als Heilung gutgeschrieben —
  // verhinderter Schaden ist derselbe Beitrag wie geheilter.
  // Wer hat wem was getan. Ohne das ist "8.412 Schaden" eine Zahl ohne Adresse.
  function gegenZaehler(u,name,feld,wert){
    if(!u||!u.st)return;
    const g=u.st.gegen[name]||(u.st.gegen[name]={dmg:0,erl:0,ko:0,cc:0,heil:0});
    g[feld]+=wert;
  }

  function treffer(von,z,roh,sd){
    const d=Math.max(1,Math.round(roh*sd*(100/(100+z.VER))));
    // VERHINDERT: was seine Verteidigung von diesem Schlag weggenommen hat. Das ist keine
    // Deutung und kein Bonus — es ist die Differenz zwischen dem, was ankam, und dem, was
    // angekommen waere, und sie entsteht aus SEINEM Attributwert. Damit ist sie genau so
    // viel wert wie eine geheilte Lebenspunktezahl, und ein Tank steht endlich mit dem in
    // der Tabelle, wofuer er gebaut ist.
    z.st.tank+=roh*sd; z.st.verh+=roh*sd-d; von.st.dmg+=d;
    gegenZaehler(von,z.n,"dmg",d); gegenZaehler(z,von.n,"erl",d);
    // Wer wie viel an diesem Gegner gearbeitet hat — fuer die Aufteilung der Ausschaltung.
    (z.anteile||(z.anteile=new Map())).set(von,(z.anteile.get(von)||0)+d);
    let rest=d;
    if(z.schild>0){
      const weg=Math.min(z.schild,rest);
      z.schild-=weg; rest-=weg;
      if(z.schildVon&&z.schildVon!==z)z.schildVon.st.schild+=weg;
      schwebe({x:z.x,y:z.y-42,txt:"Schild −"+weg,life:.7,heil:true});
    }
    z.hp=Math.max(0,z.hp-rest);
    z.lastHit=von;
    return d;
  }

  // RUECKSTOSS — sichtbares Schieben. 219 Rueckstoss sind rund 48 px: genug, um eine
  // Linie aufzureissen, nicht genug, um jemanden vom Feld zu pusten.
  function stossen(z,fx,fy,knock){
    if(!knock)return;
    // Rueckstosswiderstand steht auf JEDER Klassenkarte und wurde bis eben ignoriert.
    // Ein Barbar (50 %) wird nur halb so weit geschoben wie jemand ohne Widerstand.
    const dx=z.x-fx,dy=z.y-fy,L=Math.hypot(dx,dy)||1,k=knock*0.22*(1-stossWiderstand(z));
    z.x=Math.max(34,Math.min(W-34,z.x+dx/L*k));
    z.y=Math.max(34,Math.min(H-34,z.y+dy/L*k));
  }

