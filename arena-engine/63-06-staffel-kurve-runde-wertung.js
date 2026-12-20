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

  // STAFFEL (`staffel:true`): nur einer je Team laeuft gleichzeitig — die anderen fuenf
  // Spalten der Rennen-Vorlage passen deshalb nicht (kein individuelles Hindernis-Feld,
  // kein Windschatten-Anteil, der etwas ueber die STAFFEL aussagt). Eigene Spalten:
  // welcher Abschnitt, wie stand die eigene Etappe, wie viele Wechsel, wie viel dabei
  // verloren ging. `laufAnteil()` (oben) rechnet den Fortschritt im EIGENEN Abschnitt
  // bereits fuer die Kamera vor — hier wiederverwendet statt zweimal gebaut.
  function WERTUNG_STAFFEL(art){
    // Rang je Zeile EINMAL je Render mitgeben (staffelEtappenRaenge oben), statt ihn in
    // der Stand-Spalte fuer jede der zwoelf Zeilen neu aus bahnRangliste() zu suchen.
    const zeilen=()=>{
      const {raenge,von}=staffelEtappenRaenge();
      return LAEUFER.map(u=>({n:u.n,side:u.seite,raus:false,eig:u.eig,u,rang:raenge.get(u.id)??null,gelaufen:von}));
    };
    return {namen:"Läufer", zeilen, sortierung:(a,b)=>(a.u.bein??0)-(b.u.bein??0),
      spalten:[
        // "Bein" hiess diese Spalte bis 13.10. (1:1 von "Leg" uebersetzt, Chris' Feedback
        // Punkt 11, chris-feedback-breite-runde-13-10.md) — jetzt "Abschnitt", wie ueberall
        // sonst im Projekt (s. "Etappe"/"Abschnitt" auf der Spieltags-Buehne).
        {id:"bein", kopf:"Abschnitt", titel:"welcher Streckenabschnitt (1 von "+(art.jeSeite||6)+")", wert:z=>z.u.bein!=null?String(z.u.bein+1):null},
        // Beide Zeitspalten in ECHTEN Sekunden, nicht in Simulationssekunden (13.09.,
        // s. bahnRealSek oben) — vorher stand hier "1.8 s" fuer eine Etappe, die der
        // Zuschauer 25,7 Sekunden lang sieht. `wert` traegt weiterhin eine Zahl (die
        // Sortierung der Spalte haengt daran), nur eben die umgerechnete.
        {id:"etappe",kopf:"Etappe", titel:"Zeit für den eigenen Abschnitt",
          wert:z=>z.u.etappenZeit!=null?+bahnRealSek(z.u.etappenZeit).toFixed(1):null, fmt:bahnZeitText},
        {id:"wechs",kopf:"Wechs", titel:"Übergaben, an denen beteiligt", wert:z=>z.u.wechselN||null},
        {id:"verl", kopf:"Verl", titel:"bei Übergaben verlorene Zeit",
          wert:z=>z.u.wechselKonto<0?+bahnRealSek(-z.u.wechselKonto).toFixed(1):null, fmt:bahnZeitText},
        {id:"patz", kopf:"Patz", titel:"gestürzt oder Übergabe verpatzt", wert:z=>z.u.gestolpert||null},
        {id:"weit", kopf:"Weit", titel:"Fortschritt im eigenen Abschnitt", top:true,
          wert:z=>Math.round(laufAnteil(z.u)*100), fmt:v=>v+"%"},
        {id:"res",  kopf:"Pus", titel:"Puste — der disziplineigene Kraftvorrat aus STEHEN und ROBUST, NICHT die Saison-Fatigue. Wer einbricht, wird langsamer und kann sich wieder fangen.", wert:z=>z.u.leer?"leer":Math.round(z.u.reserve/Math.max(1,z.u.reserveMax)*100)+"%",
          farbe:v=>v==="leer"?"var(--crit)":null},
        {id:"team", kopf:"Team", titel:"Team-Zielzeit (alle Läufer gleich)",
          wert:z=>z.u.fertig!=null?+bahnRealSek(z.u.fertig).toFixed(1):null, fmt:fmtRealZielzeit},
        // STAND = LAUFENDER RANG (22.09., s. staffelEtappenRaenge): wer seine Etappe hinter
        // sich hat, steht hier nicht mehr als "uebergeben"/"Ziel", sondern mit seinem Rang
        // unter allen bisher gelaufenen Laeufern beider Seiten — "Rang 2/7" heisst: zweit-
        // schnellste von sieben bisher beendeten Etappen. Der Nenner waechst mit jeder
        // Uebergabe; derselbe Rang steht am Ende im Endstand-Overlay. Rang 1 gruen, wie
        // vorher "Ziel" — die eine Zeile, die man im Vorbeischauen sucht.
        {id:"stand",kopf:"Stand", titel:"laufender Rang der Etappenleistung unter allen Läufern beider Teams, die ihre Etappe schon beendet haben (Rang / bisher gelaufen) — aktualisiert sich mit jeder weiteren Übergabe",
          wert:z=>z.rang!=null?"Rang "+z.rang+"/"+z.gelaufen:z.u.aktiv?"läuft":"wartet",
          farbe:v=>v.startsWith("Rang 1/")?"var(--ok)":null},
        {id:"eig",  kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Kürzel: „Wechs\" = Übergaben, an denen er beteiligt war. „Verl\" = dabei verlorene Zeit. „Patz\" = gestürzt oder Übergabe verpatzt. „Weit\" = Fortschritt im eigenen Abschnitt. „Etappe\" ist die Zeit für den eigenen Abschnitt. „Team\" ist die gemeinsame Zielzeit der ganzen Mannschaft (für alle sechs gleich). „Stand\" zeigt für jeden, der seine Etappe schon gelaufen ist, laufend seinen Rang unter allen bisher gelaufenen Läufern beider Teams — dieselbe Rangfolge, die am Ende im Endstand steht."};
  }

