  // ===================================================================================
  // DIE ANGEZEIGTE ZEIT IST DIE ZEIT, DIE MAN ZUGESCHAUT HAT (Chris' Fund 13.09.).
  //
  // Chris woertlich: "und auch hier hat er bei ner diszi die 1:26 dauert nur 8,1 sekunden
  // gebraucht. macht keinen sinn das sind ja erfundene stats! du sollst es ja simulieren
  // und dann dauert es logischerweise auch so lang wie der spieler braucht in der diszi!"
  //
  // NACHGEMESSEN, und er hat recht: `bahnZeit()` liefert SIMULATIONSSEKUNDEN. Die Uhr
  // oben im HUD rechnet dagegen seit jeher `rennT*zeitFaktor()` auf ECHTE Sekunden um
  // (s. updateHudBahn) — bei ZEIT_DEHNUNG["time-trial"]=4,38 laufen beide also um
  // Faktor 4,38 auseinander. Ein Rennen, das 1:26 zu sehen ist, endet mit einer
  // Siegerzeit von "8,1 s". Gemessen (scripts/probe-zeitfahren-anzeige.mjs, vor dieser
  // PR): Uhr 1:26, Tidesprinter Platz 1 mit bahnZeit 8,079 s — exakt Chris' Zahlen.
  //
  // DASSELBE TICKET STAND SCHON EINMAL OFFEN, halb erledigt. Fuer Spurt sagte Chris am
  // 06.09. woertlich: "und bei den spurt zeiten sollte das dann auch so stehen! und nicht
  // es dauert 3 minuten und zeit steht 13,5 sekunden!" — PR #830 hat davon nur die ERSTE
  // Haelfte umgesetzt (die Zuschauzeit auf drei Minuten gestreckt) und die zweite
  // ausdruecklich liegen lassen ("Die angezeigte Zielzeit haengt NICHT an ZEIT_DEHNUNG:
  // sie bleibt rennT im Simulationsmassstab"). Das ist der Rest jener Runde.
  //
  // REINE ANZEIGE, ABSICHTLICH NEBEN `bahnZeit()` STATT DARIN. `bahnZeit()` ist der
  // Sortierschluessel von bahnRangliste() und die Groesse, an der
  // MOTOREN["time-trial"].wert() und miss-alle-disziplinen.mjs die Rangtreue messen —
  // sie bleibt unangetastet im Simulationsmassstab. `bahnZeitAnzeige()` multipliziert nur
  // mit demselben `zeitFaktor()`, den die Uhr schon benutzt: eine KONSTANTE, positive
  // Zahl, also rangordnungserhaltend (dieselbe Reihenfolge, dieselben Punkte) — und fuer
  // jede Disziplin ohne ZEIT_DEHNUNG-Eintrag ist der Faktor 1 und die Funktion Zeichen
  // fuer Zeichen `bahnZeit()`.
  // In der Hatz (63-08) traegt `u.fertig` den Rang, keine Zeit: dort gibt es keine Laufzeit anzuzeigen.
  const bahnZeitAnzeige=(u)=>{ const z=bahnHatzAktiv?null:bahnZeit(u); return z==null?null:z*zeitFaktor(); };
  // Dieselbe Umrechnung fuer eine BEREITS berechnete Zeitspanne in Simulationssekunden
  // (Zwischenzeiten `u.zz[ci]`, Rueckstaende aus bahnBesteZeit) — damit im Panel, im
  // Endstand und im Ticker nur EIN Massstab vorkommt und nie zwei nebeneinander.
  const bahnSpanneAnzeige=(s)=>s==null?null:s*zeitFaktor();
  // Sekunden als "m:ss,s" ab einer Minute, darunter "12,4 s" — eine Zeitfahrzeit von
  // 35 s liest sich als Zahl, eine von 95 s nicht mehr.
  function bahnZeitText(sek){
    if(sek==null)return "—";
    if(sek<60)return sek.toFixed(1).replace(".",",")+" s";
    const m=Math.floor(sek/60), r=sek-m*60;
    return m+":"+(r<10?"0":"")+r.toFixed(1).replace(".",",")+" min";
  }
  // ================= ANGEZEIGTE ZEIT STATT SIMULATIONSZEIT (13.09.) =================
  // Chris, woertlich: "und auch die zeiten passen nicht, wenn die diszi 3 minuten dauert
  // dann sind auch die zeiten der laeufer 3 minutneun und nicht 1,5 sekunden!"
  //
  // Er hat recht, und es war ein reiner Anzeigefehler. Die Rennuhr im HUD rechnete laengst
  // richtig (`rennT*zeitFaktor()` in updateHudBahn, seit dem Spurt-Fix) — JEDE ANDERE
  // Zeitangabe der Staffel gab dagegen rohe SIMULATIONSSEKUNDEN aus: die Etappenzeit im
  // Endstand und im Boxscore, der Wechselverlust, der Zieleinlauf-Abstand und das
  // Broadcast-Delta. Bei ZEIT_DEHNUNG.staffel=14,65 heisst das, dass eine Etappe von
  // gemessenen 1,75 Sim-Sekunden als "1.8 s" dastand, obwohl der Zuschauer sie 25,7
  // Sekunden lang sieht, und ein Rueckstand von 0,1 Sim-Sekunden als "+0.1s", obwohl es
  // real 1,5 Sekunden sind. Deshalb wirkte das Delta-Feld auch bedeutungslos: es zeigte
  // fast immer 0.0 oder 0.1.
  //
  // Dieselbe Umrechnung wie die Uhr, an EINER Stelle. Reine Anzeige: `u.etappenZeit`,
  // `u.wechselKonto`, `u.fertig` und `rennT` selbst bleiben unangetastet, und
  // `bahnLeistung()`/`MOTOREN.staffel.wert()` rechnen weiter in Simulationssekunden —
  // die Rangtreue kann sich daran nicht aendern (nachgemessen, s. PR-Beschreibung).
  //
  // EINE Umrechnung und EIN Zahlenformat fuer alle fuenf Bahn-Disziplinen. Diese Zeilen
  // hiessen bis zum Rebase auf PR #908 eigene Implementierungen — `bahnRealSek` war
  // zeichengleich das dort entstandene `bahnSpanneAnzeige`, und die Ausgabe stand auf
  // Punkt-Dezimaltrennung ohne Einheit ("2:59.6", "24.4 s"). Beides waere im selben
  // Endstand neben dem Zeitfahren gelandet, das ueber `bahnZeitText` mit Komma und
  // Einheit schreibt ("2:59,6 min", "24,4 s"): dieselbe Groesse in zwei Schreibweisen
  // auf einem Bildschirm. Deshalb sind die Staffel-Namen jetzt duenne Aliasse auf die
  // generischen Funktionen — kein zweiter Massstab, kein zweites Format, und die
  // staffelspezifischen Aufrufstellen behalten ihre sprechenden Namen.
  const bahnRealSek=bahnSpanneAnzeige;
  // Kurze Dauer (eine Etappe, ein Wechselverlust, ein Rueckstand): "24,4 s".
  const fmtDauer=(sim)=>bahnZeitText(bahnRealSek(sim));
  // Lange Dauer (eine Zielzeit): "2:59,6 min" — Minuten, sobald es welche gibt. Zwei
  // Einstiege, damit eine Spalte, die ihren Wert zum Sortieren ohnehin schon in ECHTEN
  // Sekunden haelt, ihn nicht erst durch zeitFaktor() zurueckrechnen muss: dieser
  // Rundungs-Umweg liess dieselbe Zielzeit einmal als 2:59.6 (Kopfzeile) und einmal als
  // 2:59.5 (Wertungstabelle) erscheinen.
  const fmtRealZielzeit=bahnZeitText;
  const fmtZielzeit=(sim)=>bahnZeitText(bahnRealSek(sim));
  // BESTZEIT IM FELD AN EINEM CHECKPOINT (Zeitfahren, Fable-Entscheidung 3: die Diff-
  // Anzeige vergleicht gegen den BIS DAHIN schnellsten Laeufer, nicht gegen einen festen
  // Rivalen — dieselbe "vorlaeufig, aber ehrlich"-Logik wie bahnRangliste). `ci` ist der
  // Checkpoint-Index (0=ZZ1, 1=ZZ2, ...), `-1` meint die Zielzeit. Liest nur `u.zz`/
  // `bahnZeit`, schreibt nichts.
  function bahnBesteZeit(ci){
    let best=null;
    for(const u of LAEUFER){
      const v=ci<0?bahnZeit(u):(u.zz&&u.zz[ci]!=null?u.zz[ci]:null);
      if(v!=null&&(best==null||v<best))best=v;
    }
    return best;
  }
  // HOT SEAT (Broadcast-Optik-Recherche 27.09., Abschnitt 2.3 TT-2, Abschnitt 0.1 G-1):
  // der Bestzeithalter unter den ECHT im Ziel angekommenen Fahrern -- keine Hochrechnung,
  // das ist genau der Punkt (Inner Ring 2013, s. Dokument: "the single production idea of
  // the last decade"). Reine Ableitung aus `bahnZeit()`/`u.fertig`, die die Wertung
  // (bahnRangliste/MOTOREN["time-trial"].wert) ohnehin schon liest -- kein rr()-Aufruf,
  // kein neues Feld in der Simulation.
  function bahnHotSeat(){
    let bester=null, beste=Infinity;
    for(const u of LAEUFER){
      if(u.fertig==null)continue;
      const z=bahnZeit(u);
      if(z<beste){beste=z;bester=u;}
    }
    return bester?{u:bester,zeit:beste}:null;
  }
  // TT-3: GEISTERFAHRER (Abschnitt 2.3, "die Schwimm-Weltrekordlinie aus Runde 2, uebersetzt
  // ins Zeitfahren"). Rekonstruiert, wo der Hot-Seat-Halter nach `te` Sekunden GEFAHRENER
  // Zeit war -- stueckweise linear aus den Stuetzpunkten (0,0), (zz[0],ZZ1-Anteil),
  // (zz[1],ZZ2-Anteil), (Zielzeit,1), also GENAU den Punkten, die `BA().zwischenzeiten`
  // ohnehin als Streckenanteile fuehrt. Reiner Lesezugriff auf `hs.u.zz`/`hs.zeit`, die
  // `stepSpurt` fuer das Panel laengst schreibt -- kein neues Feld, kein rr()-Aufruf.
  // `te` ausserhalb [0,hs.zeit] wird gekappt: vor dem Start steht der Geist am Start, nach
  // dessen Zieleinlauf am Ziel ("ohne einen ersten Finisher gibt es keinen Geist" gilt schon
  // eine Ebene hoeher, s. Aufrufstelle in zeichneSpurt).
  function bahnGeistPosition(hs,te){
    const cps=BA().zwischenzeiten||[];
    const pkt=[[0,0]];
    cps.forEach((frac,ci)=>{ if(hs.u.zz&&hs.u.zz[ci]!=null)pkt.push([hs.u.zz[ci],frac]); });
    pkt.push([hs.zeit,1]);
    if(te<=pkt[0][0])return pkt[0][1];
    for(let i=1;i<pkt.length;i++){
      if(te<=pkt[i][0]){
        const [t0,p0]=pkt[i-1],[t1,p1]=pkt[i];
        const frac=(t1-t0)>0?(te-t0)/(t1-t0):0;
        return p0+(p1-p0)*frac;
      }
    }
    return 1;
  }
  // TT-4: "ZEIT FUER DEN TEAMSIEG" (Abschnitt 2.3, SMT-Vorbild "time to take the yellow
  // jersey"). Reine Arithmetik aus genau den Feldern, die bahnTeamstand()s "zeit"-Zweig fuer
  // die Hochrechnung ohnehin liest (u.fertig/bahnZeit/u.seite) -- eine eigene, rein lesende
  // Kopie statt eines Rueckgabewerts an bahnTeamstand() selbst, damit die WERTUNGS-Funktion
  // unangetastet bleibt. Nur `wertung:"zeit"` (Time-Trial) hat ueberhaupt eine Team-
  // Zeitsumme, fuer die diese Ansage Sinn ergibt.
  function bahnZeitFuerSieg(){
    if(BA().wertung!=="zeit")return null;
    const summe=[0,0], voll=[0,0], seitenZahl=[0,0];
    for(const u of LAEUFER){
      seitenZahl[u.seite]++;
      if(u.fertig!=null){ summe[u.seite]+=bahnZeit(u); voll[u.seite]++; }
    }
    for(const s of [0,1]){
      const g=1-s;
      if(seitenZahl[s]>0 && seitenZahl[s]===voll[s] && voll[g]<seitenZahl[g]){
        const nochOffen=seitenZahl[g]-voll[g];
        const bedarf=(summe[s]-summe[g])/nochOffen;
        return {seite:g,nochOffen,bedarf,chancenlos:bedarf<=0};
      }
    }
    return null;
  }
  // HOCHRECHNUNG FUER DEN, DER NOCH FAEHRT (Chris' Fund 13.09.). Der vorlaeufige Stand
  // sortierte die noch Laufenden nach `b.pos-a.pos`, also nach ROHER STRECKE. Bei einem
  // Massenstart ist das richtig — dort sind alle gleich lange unterwegs, mehr Strecke
  // heisst schneller. Bei GESTAFFELTEM Start (`startAbstand`, nur Time-Trial) ist es
  // schlicht die falsche Groesse: wer 8,8 s frueher von der Rampe gerollt ist, hat immer
  // mehr Strecke, ohne deshalb schneller zu sein. Nachgemessen (scripts/probe-zeitfahren-
  // anzeige.mjs, Stand vor dieser PR): bei rennT=0,26 s — EIN Laeufer hatte sich ueberhaupt
  // bewegt — stand oben im HUD schon "57 : 21", der rechnerisch groesstmoegliche Vorsprung
  // (12+11+10+9+8+7 gegen 6+5+4+3+2+1). Weil `id` seitenweise vergeben wird (mine zuerst,
  // dann gegen, s. bauSpurt) und `startT = id * startAbstand`, faehrt die GESAMTE Heimseite
  // vor der gesamten Gastseite los — der vorlaeufige Stand zeigte also ueber fast das ganze
  // Rennen die Startreihenfolge und kippte erst im Ziel auf das echte Ergebnis. Genau das
  // ist Chris' "die Diszi ist nach 1:26 vorbei und dann steht es ploetzlich 38:40" und sein
  // "dort sieht man Tidesprinter als schnellsten mit Abstand, vorhin beim Laufen war er
  // optisch aber nur 4.".
  //
  // Die ehrliche vorlaeufige Groesse ist die HOCHGERECHNETE EIGENE ZEIT: wie lange er fuer
  // die ganze Strecke braucht, wenn er sein bisheriges Mitteltempo haelt —
  // `(rennT - startT) / pos`. Das ist dieselbe "vorlaeufig, aber ehrlich"-Idee, mit der
  // bahnRangliste den Zwischenstand ueberhaupt eingefuehrt hat, nur mit der Uhr, die zu
  // einem Einzelstart gehoert. Wer noch auf der Rampe steht (pos=0), hat keine Information
  // und landet hinten (Infinity) — richtig so, er hat noch keinen Meter gezeigt.
  //
  // GEGATED auf `BA().startAbstand`: fuer Spurt, Climbing, Takeshi und die Staffel (alle
  // ohne dieses Feld) bleibt die Zeile Zeichen fuer Zeichen die alte `b.pos-a.pos`.
  // RHO-NEUTRAL, nicht nur behauptet: dieser Zweig greift AUSSCHLIESSLICH, solange
  // mindestens einer noch faehrt. Am Rennende (`done`), wo MOTOREN["time-trial"].wert()
  // und miss-alle-disziplinen.mjs die Rangliste lesen, ist `u.fertig` fuer jeden gesetzt
  // und nur der `fa&&fb`-Zweig darueber laeuft — unveraendert. Nachgemessen: 0,828 rho je
  // Spiel / 0,832 Saison vor UND nach dieser PR (s. PR-Beschreibung).
  function bahnHochrechnung(u){
    if(u.pos<=0)return Infinity;
    return (rennT-(u.startT||0))/u.pos;
  }
  function bahnRangliste(){
    const N=LAEUFER.length;
    const staffel=!!BA().staffel;
    const einzelstart=!!BA().startAbstand;
    const reihe=[...LAEUFER].sort((a,b)=>{
      // <hash-aus> HATZ-ZWISCHENSTAND (23.12.): waehrend des Rennens gilt die Reihenfolge auf der Strecke (65-03); am Ende bleibt die Rangfolge unten. Reine Anzeige.
      if(bahnHatzAktiv&&!done){ const r=sphStandVergleich(a,b); if(r)return r; }
      // </hash-aus>
      if(staffel){
        const la=bahnLeistung(a), lb=bahnLeistung(b);
        if(la!=null&&lb!=null)return lb-la;
        if((la!=null)!==(lb!=null))return la!=null?-1:1;
        if(!!a.aktiv!==!!b.aktiv)return a.aktiv?-1:1;
        return (a.bein??0)-(b.bein??0);
      }
      if(bahnMauersturmAktiv)return MS.burgen&&!MS.fair?mwbWert(b)-mwbWert(a):msWert(b)-msWert(a);   // Mauersturm (64-11): Hoehe, Restzeit, Zug, Halt, Abwehr; MS.fair s. msWertungNeu
      const fa=a.fertig!=null, fb=b.fertig!=null;
      if(fa&&fb)return zfRfWertZeit(a)-zfRfWertZeit(b);   // R5: im Solo-Modus der Rundfahrt zaehlen Punkte statt Zeit (61-12)
      if(fa!==fb)return fa?-1:1;
      if(einzelstart){
        const ha=bahnHochrechnung(a), hb=bahnHochrechnung(b);
        if(ha!==hb)return ha-hb;
        return b.pos-a.pos;                       // beide noch auf der Rampe: Startfolge
      }
      // HOECHSTMARKE STATT AKTUELLER POSITION, NUR CLIMBING (Gegencheck 3.3, Aenderung 1):
      // ein Abrutschen (A-2) senkt `u.pos`, nie `u.hoch` — der hoechste kontrollierte Griff
      // zaehlt, wie im echten Lead (IFSC §9.1). Jede andere Bahn hat `u.hoch===u.pos`
      // (monoton steigend, kein Abrutschen), die Gate haelt den Vergleich trotzdem explizit
      // getrennt, statt sich auf diese Gleichheit zu verlassen.
      if(BA().climbing)return (b.hoch??b.pos)-(a.hoch??a.pos);
      return b.pos-a.pos;
    });
    const punkte=new Map(), seiten=[0,0];
    // MARGIN-FORMEL (Task #105, PP nach Zeit statt Platz, 15.10., Diagnose Abschnitt 2,
    // umgesetzt nach der Stamina-Kalibrierung desselben Tages). NUR Time-Trial setzt
    // `BA().marginAnteil` (s. BAHN_ART["time-trial"]) -- jede andere Bahn liest hier
    // `undefined`, der Zweig unten greift dann nicht und `punkte`/`seiten` bleiben exakt
    // die alte Zeile (reine Rangpunkte N..1), bit-identisch zu vorher.
    //
    // ANKER N..1 BLEIBT: bester Laeufer N Punkte, schlechtester 1 -- wie bisher, s.
    // Variante A/D/E der Diagnose. NUR DIE ZWISCHENSCHRITTE aendern sich: statt gleicher
    // Eins-Schritte liegt ein Laeufer linear nach seinem ZEITABSTAND ZUM FELD (relativ zur
    // Feldspanne, bester..schlechtester Zielzeit dieses Rennens) zwischen den Ankern --
    // ein knapper Vorsprung bleibt nah am Nachbarn, ein grosser Abstand reisst eine
    // groessere Luecke, genau wie Chris' Befund ("manche Spieler zeitlich einen Vorsprung
    // rausholen") es verlangt. Gemischt mit `marginAnteil` (0,20, s. dort) statt die reinen
    // Rangpunkte zu ersetzen -- Variante D/E, nicht die ungedaempfte Variante A, die auf
    // beiden Saatstroemen die 25-Pp-Schranke riss (Diagnose Abschnitt 2.3).
    //
    // NUR LAEUFER MIT ECHTER ZIELZEIT (`u.fertig!=null`) LIEFERN EINEN ZEITABSTAND. Ein
    // Nicht-Fertiger (DNF/raus) hat keine `bahnZeit()` -- derselbe Fall, den die Sortierung
    // oben schon ans Feldende stellt (`fa!==fb`); er faellt hier auf die reine Rangpunktzahl
    // zurueck, keine Division durch eine nicht vorhandene Zeit.
    const marginAnteil=BA().marginAnteil||0;
    let zeitBest=null, zeitSpanne=0;
    if(marginAnteil>0){
      const fertigeZeiten=reihe.filter(u=>u.fertig!=null&&!u.raus).map(zfRfWertZeit);   // raus (nur Platzverweis im Zeitfahren, 61-14) gibt dem Feld keine Spanne
      if(fertigeZeiten.length){
        zeitBest=Math.min(...fertigeZeiten);
        zeitSpanne=Math.max(...fertigeZeiten)-zeitBest;
      }
    }
    // KEIN STAND VOR DEM START (Chris' Live-Befund 18.11., Spieltag 1, D1 Climbing: vor dem
    // Anpfiff stand oben "7 · 3" und unten in der Kaderleiste "7:3"). Vor dem ersten Tick hat
    // noch niemand einen Meter gezeigt, alle stehen gleich -- die Sortierung oben ist dann
    // nur die stabile LAEUFER-Reihenfolge (Heim zuerst bzw. Bahnfolge), und die Rangpunkte
    // N..1 darauf sahen aus wie ein Ergebnis. Vor dem Start bekommt deshalb jeder 0 Punkte,
    // beide Seiten stehen 0 : 0; HUD, Kaderleiste (#kmitte) und Kacheln lesen alle diese
    // Funktion. Reine Anzeige: sobald `rennT>0` ist (erster Sim-Tick) gilt die alte Zeile
    // unveraendert -- am Rennende, wo wert()/Sonde/Endstand lesen, also bit-identisch.
    const vorStart=!done&&!(rennT>0);
    reihe.forEach((u,i)=>{
      const rangP=N-i;
      let p=rangP;
      if(marginAnteil>0&&zeitSpanne>0&&u.fertig!=null&&!u.raus){
        const marginP=N-(zfRfWertZeit(u)-zeitBest)/zeitSpanne*(N-1);
        p=(1-marginAnteil)*rangP+marginAnteil*marginP;
        // BAHN-KONTAKT (H4b): Support-Impact des Helfers (Teil des Zeitgewinns des Geholfenen), dieselbe Funktion fuer Anzeige und Buchung.
        if(zfKoAn)p+=zfKontaktSupportPunkte(u,zeitSpanne,N,marginAnteil);
      }
      if(bahnMauersturmAktiv&&MS.fair)p=msPunkte(u,N);   // CLIMBING-WERTUNG (01.01.): absolute Punkte statt Rang
      if(vorStart)p=0;
      punkte.set(u.id,p); seiten[u.seite]+=p;
    });
    if(zfRoAn()&&!vorStart){ zfRoLohn(reihe,punkte); seiten[0]=0; seiten[1]=0; for(const u of reihe)seiten[u.seite]+=punkte.get(u.id)||0; }   // Helferlohn (61-12c), nur Spielerpunkte
    return {reihe,punkte,seiten,vorStart};
  }
  // Der Wert, nach dem die Bahnen ihre Solo-Duelle paaren (Stand UND Duellkarten): Laeuferpunkte auf eine Nachkommastelle.
  function wmBahnWert(w,u){ return Math.round((w.punkte.get(u.id)??0)*10)/10; }
  function wmBahnKarten(){
    const w=bahnRangliste(), seite=(s)=>LAEUFER.filter(u=>u.seite===s);
    return wmSoloKarten(seite(0),seite(1),u=>wmBahnWert(w,u),!!w.vorStart);
  }
  function wmBahnStand(){
    const w=bahnRangliste();
    const alleFertig=LAEUFER.length>0&&LAEUFER.every(u=>u.fertig!=null);
    const werte=(s)=>LAEUFER.filter(u=>u.seite===s).map(u=>wmBahnWert(w,u));
    const p=w.vorStart?{seiten:[0,0],paare:[]}:wmSoloPaarung(werte(0),werte(1),false);
    const gewertet=BA().wertung==="zeit"?alleFertig:true;
    return {seiten:p.seiten, suffix:WM_TEXT.solo+(gewertet||done?"":" (Zwischenstand)"), punkte:w.punkte, gewertet,
      vorStart:!!w.vorStart, bannerZusatz:null, delta:null, deltaSeite:null, fmt:(v)=>typeof v==="number"?fmtBrettpunkte(v):v,
      zeiten:null, paare:p.paare, wertungsModus:"solo"};
  }
  let bahnEndeGemeldet=false;
  // FUEHRUNGSWECHSEL (Broadcast-Praesentation Runde 2, Vorschlag 1, 22.09./26.09.): das
  // Ereignis, das laut Konzept "jede Rennuebertragung als erstes zeigt" und das der Ticker
  // bisher gar nicht kannte. Merkt sich nur die ID des zuletzt gemeldeten Fuehrenden --
  // updateHudBahn() vergleicht sie jeden Frame gegen bahnRangliste().reihe[0] (dieselbe
  // Rangliste wie HUD/Endstand) und meldet nur den WECHSEL, nie den Dauerzustand.
  let bahnFuehrenderId=null, bahnFuehrenderSeit=-999;
  // STAFFEL FUEHRT EIGENE FUEHRUNGS-QUELLE (Bugfix 27.09., s. broadcast-optik-bahn-27-09.md
  // Abschnitt 0.1): `bahnRangliste()` sortiert die Staffel nach `bahnLeistung` (der
  // ETAPPENZEIT), das ist "wer laeuft gerade am schnellsten", nicht "wer fuehrt insgesamt" —
  // und stand im Widerspruch zu `#bhDelta`, das denselben Moment aus `staffelZeitDelta()`
  // zeigt (dem kumulierten Zeitrueckstand, s. dort). Eigene Seiten-Variable statt
  // `bahnFuehrenderId`, weil die Staffel-Fuehrung ein TEAM ist, keine Person.
  let staffelFuehrendeSeite=null;
  // HOT SEAT (Broadcast-Optik-Recherche 27.09., TT-2/G-1 fuer Time-Trial, Abschnitt 0.1/2.3):
  // dieselbe Merk-ID-Idee wie `bahnFuehrenderId` oben, aber eine eigene Variable, weil der
  // Hot Seat NUR aus echten Zielzeiten entsteht (bahnHotSeat(), s. dort) und nie aus der
  // Hochrechnung, die `bahnFuehrenderId` fuer Spurt/Climbing weiter nutzt.
  let bahnHotSeatId=null;
  // BAUCHBINDE FUER STILLE STRECKEN (Broadcast-Audit Runde 2, Punkt 19, 30.09.): Staffel,
  // Spurt und Time-Trial haben laut Messung 17-22 s VOLLSTAENDIGE Stille (kein Banner, keine
  // neue Tickerzeile, Tabelle 6.1) -- reiner Anzeige-Rundlauf ueber `callout()` (denselben
  // Kanal, den die Messung als "Banner" zaehlt), der nur greift, wenn dort gerade NICHTS
  // Echtes steht. `bahnBauchbindeIdx` waehlt reihum den Nachrichtentyp,
  // `bahnBauchbindeNaechste` haelt den naechsten erlaubten `jetztMs()`-Zeitpunkt, damit die
  // Bauchbinde nicht jeden Frame neu ansetzt.
  const BAHN_BAUCHBINDE_PAUSE_MS=6000;
  let bahnBauchbindeIdx=0, bahnBauchbindeNaechste=0;
  // TT-1: ZWISCHENZEIT-TAFELN (Abschnitt 2.3). Haelt fest, welche "Laeufer|Checkpoint"-Paare
  // schon eine Tafel bekommen haben, damit `updateHudBahn()` jeden ZZ-Durchgang genau einmal
  // meldet. Liest nur `u.zz[]`, das `stepSpurt` fuer eine andere Anzeige (Panel, Ticker-
  // Bestand) ohnehin schon fuehrt -- diese Anzeige schreibt nichts in den Sim-Schritt zurueck.
  let bahnZzGemeldet=new Set();
  // J2 LIVE-AMPEL (Time-Trial): welche (Fahrer, Messpunkt)-Paare schon ausgewertet sind und
  // seit wann die Regie auf dem aktuellen Fokus steht (Mindestverweildauer). Je Rennen geleert.
  let ttAmpelGemeldet=new Set(), ttRegieSeit=-999;
  const TT_REGIE_NAEHE=0.03, TT_REGIE_MIN_SEK=4;   // J2-Regie: 3 % am Hot Seat, 4 echte Sekunden Verweildauer
  // TK-1: FALLEN-LOWER-THIRD (Abschnitt 5.3). Haelt fest, welche Fallen-Indizes ihren
  // Namensschild-Einblender schon hatten (einmal je Falle, ausgeloest vom ERSTEN Laeufer,
  // der sie erreicht) und die aktuell laufende Einblendung ({i, bis}).
  let bahnFalleGemeldet=new Set(), bahnFalleAnzeige=null;
  // ST-2: STAND NACH JEDEM WECHSEL (Abschnitt 4.3). `staffelAktivVorher[seite]` merkt sich
  // die ID des zuletzt aktiven Laeufers je Seite -- genau das Muster, das `#bahnHud` fuer
  // "aktueller Laeufer" ohnehin jeden Frame abfragt (s. dort) --, damit `updateHudBahn()`
  // einen Beinwechsel am Wechsel dieser ID erkennt. `staffelWechselAnzeige` ist die aktuell
  // laufende Tafel an der Wechselzone.
  let staffelAktivVorher=[null,null], staffelWechselAnzeige=null;
  // STAFFEL "MARKE UND ZUG" (Paket O2): QA-Schalter, Standard AUS — Bedeutung und Gate
  // s. Kopfkommentar bei STAFFEL_MARKE (nahe stepSpurt). Nur window.__arena.staffelMarkeZug()
  // schreibt ihn. `modus`: "ki" (Automatik Stufe 1 aus der Persoenlichkeit), "kader" (die im
  // Modell gemessene reine Kader-Regel), "normal"/"angreifen"/"absichern" (alle gleich),
  // "zufall" (Namens-Hash). `fliegMax`: fliegender Gewinn, 0,24 = Chris' Kompromisswert.
  // Hier deklariert (vor bauSpurt()), nicht neben den Konstanten — kein TDZ-Risiko.
  let staffelMarkeZug={aktiv:true, modus:"ki", fliegMax:0.24};
  // STAFFEL O7 "EINGESPIELTE PAARE" — MESS-SONDE, Standard AUS (null). Im Spiel kommt der
  // Paar-Bonus ausschliesslich ueber die Aufstellung (`place[n].wechselPaarBonus`, s. Parser bei
  // echterKader.aufstellung); die kaderfeste Messung (disziplinProbe/einflussVon) setzt aber nie
  // eine Staffel-Aufstellung und saehe den Bonus damit nie. Nur window.__arena.staffelPaarSonde()
  // schreibt diesen Schalter; Bedeutung s. staffelPaarSondeSetzen() (nahe staffelHaltungenSetzen).
  // Hier deklariert (vor bauSpurt()) — kein TDZ-Risiko.
  let staffelPaarSonde=null;
  // B4.3 BEIN-DUELL-BANNER: welche Beine schon gemeldet sind (je Rennen geleert).
  let staffelBeinDuellGemeldet=new Set();
  // SPURT "DIE SAEULE MUSS LAUFEN" (Paket S-N1+S-N2, docs/design/spurt-nachtkonzept-03-10.md):
  // QA-Schalter, Standard AUS, nur window.__arena.spurtSaeule() schreibt ihn. `joker`:
  // S-N1 Joker-Station (KI-Vorgabe, 8 %), `kriechen`: S-N2 Station als Bewegung (k=0,25,
  // Puste-Gutschrift skaliert). Beide Teilschalter fuer die Einzelmessung ("nie zwei
  // Eingriffe in einer Messung"); das freigegebene Paket ist beides zusammen. Bedeutung und
  // Gate s. spurtSaeuleSetzen() (nahe stepSpurt).
  let spurtSaeule={aktiv:true, joker:true, kriechen:true};
  // S-N5 Anzeigen: Stationsbestzeiten (saubere Station) und Fotofinish, je Rennen geleert.
  let spurtStationBest=[], spurtFotofinishGezeigt=false;
  // ST-4: FUEHRUNGSVERLAUF IM INNENFELD (Abschnitt 4.3). Ringpuffer aus
  // {t (echte Sekunden), delta, seite} -- ein Punkt je Frame, in updateHudBahn() gefuellt,
  // von bauSpurt() geleert. Reine Anzeige: liest nur staffelZeitDelta(), das die Simulation
  // ohnehin schon fuer #bhDelta berechnet, schreibt nichts zurueck.
  let staffelVerlauf=[];
  // Dieselben Zeitpunkte, an denen IRGENDEIN Wechsel stattfand (beide Seiten gemeinsam) --
  // fuer die "Beingrenzen"-Striche im Verlauf. Ein Team-Ergebnis-Graph hat nur eine
  // Zeitachse, die beiden Seiten wechseln aber zu unterschiedlichen Realzeiten; die
  // Striche markieren deshalb JEDEN Wechsel, nicht "Bein n beider Seiten gleichzeitig".
  let staffelBeinMarken=[];
  // ST-5: ANKER-EINBLENDUNG (Abschnitt 4.3), je Seite hoechstens einmal pro Rennen --
  // ausgeloest, sobald der neu aktive Laeufer dieser Seite das letzte Bein laeuft.
  let staffelAnkerGezeigt=[false,false];
  // SP-2: STATIONSSTATISTIK (Abschnitt 3.3, Klasse A*: die drei Zaehler werden in
  // stepSpurt an den bestehenden sauber/durchbruch/sturz-Ausgaengen mitgezaehlt, s. dort).
  // Ein Eintrag je Hindernis-Index, {sauber,durch,sturz} -- reiner Anzeige-Zaehler, den
  // weder tempoVon() noch rr() noch wert() je lesen.
  let spurtStationStats=[];

  // TEAMSTAND DER BAHN, GENERISCH. Time-Trial/Spurt/Climbing tragen `wertung:"rang"` und
  // liefern Rangpunkte (bahnRangliste); Staffel traegt "etappe", Takeshi's Castle "burg"
  // (Prototyp 06.09., docs/design/endstand-punkte-staffel-takeshi-plan-06-09.md).
  // updateHudBahn, renderKader, die Sonde (bahnLauf) und das Endstand-Overlay
  // (renderEndstandBahn) lesen alle denselben Rueckgabewert:
  //   seiten    Teamstand, groesser gewinnt (Rangpunkte / 1:0 / Burgpunkte)
  //   punkte    Map id -> Punkte je Laeufer, oder null, wo es keine gibt
  //   gewertet  ob hinter dem Stand eine ECHTE Wertung steht
  //   fmt       optional, Anzeigeformat der Punkte (Burgpunkte: eine Nachkommastelle)
  //   zeitVon/zeitKopf/platzKopf/zusatz  optional, nur fuer das Overlay (Staffel: Etappe
  //             statt Teamzeit, Rang statt Platz, beide Zielzeiten in der Kopfzeile)
  // Der Zieleinlauf-Zaehler ist keine Wertung: bei Takeshi zaehlt er Ausgeschiedene mit
  // (rennFertig nimmt sie auf, s. nervenKosten-Zweig in stepSpurt), am Rennende stand
  // darum IMMER 6:6. Solange `gewertet` false ist, meldet das Rennen nur, DASS es zu Ende
  // ist — seit dem Prototyp betrifft das keine der fuenf Bahnen mehr.
  function bahnTeamstand(){
    // MAUERSTURM: der Teamstand ist auch in Solo-Duelle-Spielen die Summe der Hoehenmeter (30.12., Kopf = Buchung); die Einzelleistung steht je Spieler.
    if(bahnMauersturmAktiv){ const t=MS.burgen?mwbTeamstand():msTeamstand(); return {...t, punkteVon:(u)=>mwbDe((t.punkte&&t.punkte.get(u.id))||0),   // Punkte sind keine Meter
      gewertet:done&&t.gewertet, suffix:done?t.suffix:mwbSuffix(false), fmt:(v)=>typeof v==="number"?mwbDe(v)+" m":v,
      // Spalten der Endtafel (renderEndstandBahn): statt einer Zielzeit Hoehe, gehaltene Stuerze und Treffer
      zeitKopf:"Höhe", zeitVon:(u)=>mwbDe((mwbWerte(u)||{}).hoehe||0)+" m", wechselKopf:"Halt", wechselVon:(u)=>String((mwbWerte(u)||{}).halt||0), gesamtKopf:"Treffer", gesamtVon:(u)=>String((mwbWerte(u)||{}).treffer||0)}; }
    // WERTUNGSMODUS (28.11.): Spurt/Climbing/Zeitfahren als Solo-Duelle -- je Seite die Laeuferpunkte (bahnRangliste(),
    // auf eine Nachkommastelle wie angezeigt), Platz 1 gegen Platz 1 usw.; Kopf, Banner und Buchung (spieleBahn) lesen das.
    if((BA().wertung==="rang"||BA().wertung==="zeit")&&wmAnders(bahnDisc))return wmBahnStand();
    if(BA().wertung==="rang"){
      const w=bahnRangliste();
      // BANNERZUSATZ (Punkt 17, 30.09.): NUR fuer den Sieger-Banner-Text unten in
      // renderEndstandBahn() -- ein zusaetzliches Feld neben `zusatz` (das bleibt
      // unangetastet fuer die laufende HUD-Unterzeile, s. deren eigener Aufruf), damit der
      // Banner GENAU EINEN sprechenden Zusatz bekommt, ohne die Live-Anzeige zu beruehren.
      const diff=Math.round(Math.abs(w.seiten[0]-w.seiten[1])*10)/10;
      return {seiten:w.seiten, suffix:wmMarke(bahnDisc,"Punkte nach Rang"), punkte:w.punkte, gewertet:true,
        vorStart:!!w.vorStart,
        bannerZusatz:diff>0?"mit "+diff+" Punkten Vorsprung":null};
    }
    // TIME-TRIAL (22.09.): ZWEI Groessen, GENAU WIE BEI DER STAFFEL bewusst nicht eine
    // (s. "etappe"-Kommentar direkt darunter fuer dasselbe Prinzip). Chris woertlich: "da
    // werden wie bei tour de france oder so die zeiten aller im team addiert und das team
    // hat dann gewonnen" — das TEAM-Ergebnis (`seiten`) ist die Summe der individuellen
    // Zielzeiten, kleinste Summe gewinnt. Die PUNKTE JE LAEUFER bleiben unangetastet
    // `bahnRangliste().punkte` (dieselbe Rangpunkte-Groesse wie bei "rang" oben, s.
    // BAHN_ART["time-trial"].wertung-Kommentar) — daran haengt die Rangtreue-Messung, hier
    // nur gelesen, nie veraendert.
    //
    // GEZAEHLT WIRD `bahnZeit(u)`, NICHT DER ROHE `u.fertig`-Zeitstempel. Time-Trial startet
    // gestaffelt (`startAbstand`, s. dort) und die Startreihenfolge wechselt zwischen den
    // Seiten (`idx*2+seite`, s. Kommentar bei `baueEinheit`/"STARTFOLGE JETZT IM WECHSEL") —
    // bei sechs Laeufern je Seite bekaeme dadurch die zweite Seite systematisch
    // 6*startAbstand=4,8 Sim-Sekunden MEHR Rampenzeit in eine rohe `u.fertig`-Summe
    // eingerechnet als die erste, ein konstanter Buchhaltungs-Unterschied, keine echte
    // Leistung — GENAU der Fehler, den `bahnRangliste()` fuer den Einzelvergleich schon
    // vermeidet (s. deren Kommentar "38:40 nach 1:26", derselbe Rampen-Bias). `bahnZeit(u) =
    // u.fertig-u.startT` zieht den individuellen Rampen-Offset ab und liefert die echte
    // GEFAHRENE Zeit je Laeufer — exakt die Zahl, die eine Tour-de-France-Zeittabelle fuehrt
    // (der Fahrer, der zuletzt von der Rampe rollt, bekommt keinen Nachteil dafuer).
    //
    // WAEHREND DES RENNENS EINE HOCHGERECHNETE FUEHRUNG, GENAU DIESELBE LEHRE WIE BEI DER
    // STAFFEL (Chris 13.09.: "und dadurch dass es immer 0-0 steht weiss man aktuell gar
    // nicht wer fuehrt", s. "etappe"-Kommentar oben): eine Team-Zeitsumme braucht
    // eigentlich ALLE echten Zielzeiten — ohne eine Zwischenschaetzung stuende `seiten`
    // hier ueber die GESAMTE Renndauer bei [0,0] und spraenge erst am Ziel auf das
    // Endergebnis (nachgemessen mit scripts/probe-zeitfahren-anzeige.mjs VOR dieser
    // Ergaenzung: 99 % der Messpunkte auf dem allerersten Wert, exakt das Bild, das die
    // Staffel schon einmal gezeigt hat). Deshalb wird ein noch nicht fertiger Laeufer nicht
    // einfach uebersprungen, sondern ueber `bahnHochrechnung(u)` — dieselbe Projektion,
    // die `bahnRangliste()` fuer den Zwischenstand bei gestaffeltem Start schon nutzt
    // ((rennT-startT)/pos, auf 1.0 hochgerechnet) — durch eine GESCHAETZTE Zielzeit
    // ersetzt. Ein Laeufer noch auf der Rampe (`startT>rennT`) oder mit `pos<=0` liefert
    // keine sinnvolle Schaetzung (Division potenziell durch 0/negativ) und laesst die
    // Summe seiner Seite bewusst unvollstaendig — die Fuehrung erscheint dann erst, sobald
    // JEDER Laeufer beider Seiten entweder faehrt oder im Ziel ist, nie aus einem
    // Teilfeld. `gewertet` bleibt bis zum ECHTEN Zieleinlauf aller false: die Hochrechnung
    // darf die Anzeige fuellen, aber nicht die Schluss-Phrase ("X gewinnt") vorwegnehmen.
    if(BA().wertung==="zeit"){
      const w=bahnRangliste();
      const alleFertig=LAEUFER.length>0 && LAEUFER.every(u=>u.fertig!=null);
      const geschaetzteZeit=(u)=>{
        if(u.fertig!=null)return bahnZeit(u);
        if((u.startT||0)>rennT||u.pos<=0)return null;
        const h=bahnHochrechnung(u);
        return isFinite(h)?h:null;
      };
      const summe=[0,0], voll=[0,0], seitenZahl=[0,0];
      for(const u of LAEUFER){
        seitenZahl[u.seite]++;
        const z=geschaetzteZeit(u);
        if(z==null)continue;
        summe[u.seite]+=z; voll[u.seite]++;
      }
      const beideVollstaendig=seitenZahl[0]>0&&seitenZahl[1]>0
        &&voll[0]===seitenZahl[0]&&voll[1]===seitenZahl[1];
      const seiten=[0,0];
      let zusatz=null,delta=null,deltaSeite=null;
      if(beideVollstaendig){
        if(summe[0]<summe[1])seiten[0]=1;
        else if(summe[1]<summe[0])seiten[1]=1;
        // Gleichstand bleibt [0,0] -- Unentschieden, dieselbe Regel wie beim frueheren
        // Rangpunkte-Gleichstand (s. BAHN_ART["time-trial"].wertung-Kommentar) — gilt hier
        // nur im ECHTEN Endstand (`alleFertig`), ein Hochrechnungs-Gleichstand waehrend des
        // Rennens ist reiner Zufall zweier Schaetzungen und keine Aussage.
        zusatz=fmtDauer(summe[0])+" gegen "+fmtDauer(summe[1]);
        // PUNKT 18 (Broadcast-Audit Runde 2, 30.09.): `delta`/`deltaSeite` sind derselbe
        // Zeitrueckstand, den `zusatz` als "X gegen Y" schon ausschreibt -- hier zusaetzlich
        // als reine Differenz (Simulationssekunden, `fmtDauer()` skaliert beim Anzeigen mit
        // `zeitFaktor()`), damit updateHudBahn() daraus einen "+7,7 s"-Stand bauen kann statt
        // der binaeren 1:0-Fuehrungsanzeige in `seiten`. Kein neuer Wert, nur derselbe
        // `summe`-Vergleich ein zweites Mal gelesen.
        delta=Math.abs(summe[0]-summe[1]);
        deltaSeite=summe[0]<summe[1]?0:summe[1]<summe[0]?1:null;
      }
      // BANNERZUSATZ (Punkt 17): EIN Vorsprungswert statt der zwei Rohsummen oben (die
      // fuer die Live-Unterzeile bleiben, s. Kommentar am "rang"-Zweig) -- behebt genau das
      // Audit-Beispiel "0 : 1 NACH ZEITSUMME (7:02,2 MIN GEGEN 5:21,4 MIN)".
      const bannerZusatz=beideVollstaendig?"mit "+fmtDauer(Math.abs(summe[0]-summe[1]))+" Vorsprung":null;
      // QA 16.11. (Fix-Paket A): `w.punkte` sind Rangpunkte mit Gleichstandsmittelung -- der Endstand
      // druckte sie roh ("7.750253807106592"). Eine Nachkommastelle mit deutschem Komma, ganze Zahlen
      // (auch die 1/0 von `seiten`) ohne ",0" -- dasselbe Muster wie `f1` im Takeshi-Zweig unten.
      // Reine Anzeige; Punkte/Wertung selbst bleiben unveraendert.
      const fmt=(v)=>typeof v==="number"&&isFinite(v)?v.toFixed(1).replace(/\.0$/,"").replace(".",","):v;
      // ANZEIGE-ZAHL (21.11., Spieltagswertung): die beiden Zeitsummen in ANGEZEIGTEN Sekunden (wie `zusatz`),
      // nur am echten Ende; reine Nachlese, `seiten`/Wertung unberuehrt.
      const zeiten=(alleFertig&&beideVollstaendig)?[bahnRealSek(summe[0]),bahnRealSek(summe[1])]:null;
      // EIN MASS (0h, 28.11., Chris: zeitgewertete Team-Disziplinen nach der SUMME DER PUNKTE, Zeiten nur Info, fehlender
      // Fahrer = 0): `seiten` ist die Punktesumme je Seite (`w.seiten`, dieselben Punkte, die Tafel/Kaderleiste/Endstand
      // je Fahrer zeigen), auf eine Nachkommastelle wie angezeigt -- ein angezeigter Gleichstand ist ein Remis. Die
      // Zeitsummen bleiben als `zusatz` (Info), `zeiten` (Anzeige-Zahl der Buchung) entfaellt, weil sie nicht mehr das
      // Ergebnis ist. Vorher gewann WW mit 5 Fahrern gegen 6 ueber die kleinere Zeitsumme (29,8 gegen 39,5 Punkte).
      // ROLLEN (02.01., 61-12c): das Teamergebnis sind die Etappenpunkte; die Spielerpunkte (`punkte`, mit Helferlohn) bleiben getrennt.
      if(zfRoAn()){
        const pS=w.vorStart?[0,0]:zfRoTeam(), d=Math.abs(pS[0]-pS[1]);
        return {seiten:pS, suffix:alleFertig?"Etappenpunkte":"Etappenpunkte (Zwischenstand)", punkte:w.punkte, gewertet:alleFertig,
          vorStart:!!w.vorStart, zusatz, bannerZusatz:alleFertig&&d>0?"mit "+d+" Etappenpunkten Vorsprung":null,
          delta:null, deltaSeite:null, fmt, zeiten:null, einMass:true};
      }
      if(einMassNeu()){
        const r1=(v)=>Math.round(v*10)/10;
        const pS=[r1(w.seiten[0]),r1(w.seiten[1])];
        const pDiff=r1(Math.abs(pS[0]-pS[1]));
        return {seiten:pS, suffix:wmMarke(bahnDisc,alleFertig?"Punkte":"Punkte (Zwischenstand)"), punkte:w.punkte, gewertet:alleFertig,
          vorStart:!!w.vorStart, zusatz, bannerZusatz:alleFertig&&pDiff>0?"mit "+fmt(pDiff)+" Punkten Vorsprung":null,
          delta:null, deltaSeite:null, fmt, zeiten:null, einMass:true};
      }
      return {seiten, suffix:alleFertig?"nach Zeitsumme":"Zeitsumme (Hochrechnung)",
        punkte:w.punkte, gewertet:alleFertig, zusatz, bannerZusatz, delta, deltaSeite, fmt, zeiten};
    }
    // STAFFEL (Prototyp 06.09.): ZWEI Groessen, bewusst nicht eine. Das RENNEN entscheidet
    // die Mannschaft, die zuerst im Ziel ist (1 : 0) — eine Summe von Rangpunkten je
    // Laeufer kann dem Zieleinlauf widersprechen (gemessen, s. Plan Abschnitt 2.3), und
    // eine Staffel, die gewonnen hat, darf im Overlay nicht verlieren. Die Punkte JE
    // LAEUFER sind der Rang seiner Etappenleistung ueber alle Laeufer beider Seiten
    // (bahnRangliste, Sortierschluessel bahnLeistung) — dieselbe Groesse, an der die
    // Rangtreue gemessen wird. `seiten` ist hier also NICHT die Summe von `punkte`.
    if(BA().wertung==="etappe"){
      const w=bahnRangliste();
      const ziel=(s)=>{const u=LAEUFER.find(x=>x.seite===s&&x.fertig!=null); return u?u.fertig:null;};
      const z=[ziel(0),ziel(1)];
      const seiten=[0,0];
      if(z[0]!=null&&(z[1]==null||z[0]<z[1]))seiten[0]=1;
      else if(z[1]!=null&&(z[0]==null||z[1]<z[0]))seiten[1]=1;
      // ===== WER FUEHRT, STEHT JETZT AUCH WAEHREND DES RENNENS DA (13.09.) =====
      // Chris, woertlich: "und dadurch dass es immer 0-0 steht weiss man aktuell gar nicht
      // wer fuehrt". Genau so war es: `seiten` blieb [0,0], bis der ERSTE Schlusslaeufer
      // durchs Ziel lief — ueber die vollen zweieinhalb Minuten davor stand oben "0 : 0",
      // und die einzige Fuehrungsangabe war ein winziges "+0.1s"-Feld, das wegen des
      // Zeitfehlers oben (s. bahnRealSek) auch noch fast immer 0.0 zeigte.
      //
      // Jetzt zeigt der Stand WAEHREND des Rennens den Fuehrenden mit 1 : 0 an — dieselbe
      // Groesse, die am Ende ueber Sieg und Niederlage entscheidet (wer zuerst im Ziel
      // ist), nur vorlaeufig statt endgueltig. Der Fuehrende kommt aus `staffelZeitDelta()`,
      // also aus demselben Verlaufspuffer wie das Delta-Feld daneben: eine Wahrheit, kein
      // zweiter Vergleich, der ihr widersprechen koennte. `suffix` sagt ausserdem, dass es
      // vorlaeufig ist (updateHudBahn haengt " · vorlaeufig" an, solange nicht `done`).
      // Reine Anzeige — `bahnLeistung()` und MOTOREN.staffel.wert() sehen davon nichts.
      if(z[0]==null&&z[1]==null){
        const d=staffelZeitDelta();
        if(!d.unklar&&d.delta>0){ seiten[d.seite]=1; }
      }
      return {seiten, suffix:(z[0]!=null||z[1]!=null)?"nach Zieleinlauf":"in Führung",
        punkte:w.punkte, gewertet:z[0]!=null||z[1]!=null,
        // ANZEIGE-ZAHL (21.11., Spieltagswertung): beide Zielzeiten in angezeigten Sekunden, nur wenn beide im Ziel.
        zeiten:z[0]!=null&&z[1]!=null?[bahnRealSek(z[0]),bahnRealSek(z[1])]:null,
        zusatz:z[0]!=null&&z[1]!=null?fmtZielzeit(z[0])+" gegen "+fmtZielzeit(z[1]):null,
        // SIEGERZEIT ZUERST (QA 16.11., Fix-Paket A): "AA gewinnt / 3:12,4 gegen 2:40,9" nannte die
        // HEIMzeit zuerst, auch wenn der Gast gewann -- gelesen wie "3:12,4 schlaegt 2:40,9". Dieselben
        // zwei Zielzeiten, nur in Siegerreihenfolge (bei Gleichstand wie `zusatz`); nur die Anzeige am Ziel.
        zusatzSieger:z[0]!=null&&z[1]!=null
          ?(z[1]<z[0]?fmtZielzeit(z[1])+" gegen "+fmtZielzeit(z[0]):fmtZielzeit(z[0])+" gegen "+fmtZielzeit(z[1])):null,
        // BANNERZUSATZ (Punkt 17): derselbe Gedanke wie beim Zeitfahren oben -- EIN
        // Vorsprungswert statt zweier Zielzeiten fuer den Sieger-Banner.
        bannerZusatz:z[0]!=null&&z[1]!=null?"mit "+fmtZielzeit(Math.abs(z[0]-z[1]))+" Vorsprung":null,
        zeitVon:(u)=>u.etappenZeit==null?"—":fmtDauer(u.etappenZeit),
        // EIGENE SPALTE FUER DIE WECHSELDAUER (Chris' Meldung, s. PR-Beschreibung): vorher
        // haengte zeitVon oben die Wechselzeit nur AN, und nur wenn `u.wechselKonto<0` war —
        // in der Praxis fast immer wahr (jeder Wechsel kostet die Beteiligten Zeit, s.
        // stepSpurt "u.wechselKonto-=verlust/2"), aber unauffaellig in derselben Zelle wie die
        // Etappenzeit verklebt und beim kleinsten Rundungsfehler unsichtbar. Jetzt eine eigene,
        // IMMER gefuellte Spalte je Laeufer: `wechselN` (Anzahl seiner Uebergaben, 0/1/2 — der
        // Start- und der Schlusslaeufer haben nur eine, alle dazwischen zwei) sagt, ob er
        // ueberhaupt an einem Wechsel beteiligt war, `-wechselKonto` seine Bilanz aus allen
        // seinen Uebergaben in Sekunden (Chris' Wunsch: "damit man sieht wer da evtl.
        // gestuerzt ist" — ein auffaellig hoher Wert ist der Hinweis). Reine Anzeige, liest nur
        // die zwei bestehenden Felder, aendert nichts an bahnLeistung()/wert()/rho.
        // Mit Marke (Staffel "Marke und Zug", u.haltung gesetzt) kann ein Wechsel GEWINNEN
        // (wechselKonto>0) — dann mit Vorzeichen statt auf 0 geklemmt. Ohne Schalter wie vorher.
        wechselVon:(u)=>!u.wechselN?"—":(u.haltung
          ?(u.wechselKonto>0?"−"+fmtDauer(u.wechselKonto):"+"+fmtDauer(-u.wechselKonto))
          :fmtDauer(Math.max(0,-u.wechselKonto))),
        wechselKopf:"Wechsel",
        // GESAMTZEIT JE LAEUFER (Chris' Feedback 13.10., Punkt 12: "Bei Staffel fehlt auch
        // beim Ergebnis noch eine Gesamtzeit also Bahn + Wechsel"): reine Summe der zwei
        // Spalten, die direkt daneben ohnehin schon stehen -- Etappe (`u.etappenZeit`, die
        // eigene Laufzeit) plus die Wechselbilanz (`u.wechselKonto`, negativ = verloren,
        // positiv = gewonnen bei Marke-und-Zug). Keine neue Zahl, kein neuer Rechenpfad,
        // nur dieselbe Vorzeichenkonvention wie `wechselVon` direkt darueber ein zweites Mal
        // gelesen (`etappenZeit-wechselKonto`, weil ein NEGATIVES Konto die Gesamtzeit
        // VERGROESSERT). `null` nur, wenn `etappenZeit` selbst noch fehlt (Laeufer noch nicht
        // am Ziel seiner Etappe) -- derselbe Fall, den `zeitVon` oben schon mit "—" zeigt.
        gesamtVon:(u)=>u.etappenZeit==null?"—":fmtDauer(u.etappenZeit-(u.wechselKonto||0)),
        gesamtKopf:"Gesamt",
        zeitKopf:"Etappe", platzKopf:"Rang"};
    }
    // TAKESHI'S CASTLE (Prototyp 06.09.): die Burgpunkte SIND die Wertung (Chris 05.09.,
    // MOTOREN["takeshis-castle"].wert) — also stehen sie auch hier, je Laeufer und als
    // Teamsumme, mit dem Zielbonus (burgwertung), damit Mauer, Kader, Kopfzeile, Overlay
    // und Rangtreue-Messung EINE Zahl zeigen statt zwei.
    if(BA().wertung==="burg"){
      const punkte=new Map(), seiten=[0,0];
      for(const u of LAEUFER){const p=burgwertung(u); punkte.set(u.id,p); seiten[u.seite]+=p;}
      const r1=(v)=>Math.round(v*10)/10;
      // DEUTSCHES KOMMA STATT PUNKT (Broadcast-Audit Runde 2, Punkt 12, 30.09.): Burgpunkte
      // sind die einzige Bahn-Wertung mit Nachkommastelle — `toFixed(1)` liefert ".", jede
      // andere Zahl in der Sendung ("54,7 s") steht mit ",". Erst die ".0"-Kuerzung, dann
      // das verbleibende "." ersetzen (eine ganze Zahl wie "6" hat nach der Kuerzung keins
      // mehr, bei der die Ersetzung sonst ins Leere liefe).
      const f1=(v)=>v.toFixed(1).replace(/\.0$/,"").replace(".",",");
      const diff=r1(Math.abs(seiten[0]-seiten[1]));
      return {seiten:[r1(seiten[0]),r1(seiten[1])], suffix:"Burgpunkte", punkte, gewertet:true,
        fmt:f1,
        // BANNERZUSATZ (Punkt 17): derselbe Vorsprungsgedanke wie oben, hier in Burgpunkten.
        bannerZusatz:diff>0?"mit "+f1(diff)+" Punkten Vorsprung":null,
        // AUFSCHLUESSELUNG IM ENDSTAND (Chris 06.09., woertlich: "dann wenn man nach
        // burgpunkten geht muessten die in der wertung auch stehen damit man weiss wie
        // sich das zusammen setzt! also auch im end screen"). burgwertung() bleibt EINE
        // Zahl fuer Mauer, Laeuferzeile, Kopfzeile und Rangtreue-Messung -- hier, nur in
        // der Punkte-Spalte des Endstand-Overlays, zeigt sie zusaetzlich ihre zwei
        // Quellen: die Sterne (burgpunkte, aus den Fallen) und den Zielbonus (zielbonus,
        // aus dem Platz). Reine Anzeige -- ruft nur die zwei bestehenden Funktionen
        // zusammen, keine dritte Formel, kein neuer Motorwert.
        // Ausgeschiedene haben IMMER Zielbonus 0 (zielbonus() prueft u.raus) -- fuer sie
        // waere "+ 0 Ziel" nur Rauschen, darum bei ihnen nur die Summe.
        punkteVon:(u)=>{
          const stern=burgpunkte(u), bonus=zielbonus(u);
          return bonus>0 ? f1(stern+bonus)+" ("+f1(stern)+" Sterne + "+f1(bonus)+" Ziel)" : f1(stern+bonus);
        }};
    }
    // BUGFIX 27.09. (Opus-Review desselben Tages): `rennFertig` nimmt Ausgeschiedene beim
    // Ausscheiden genauso auf wie echte Finisher beim Zieleinlauf (s. Kommentar an
    // zielbonus() oben, ":26174", "Ausgeschiedene stehen zwar auch darin, zaehlen aber
    // nicht mit"). "N im Ziel" zaehlte bisher ALLE Eintraege, also auch Ausgeschiedene —
    // dieselbe `!x.raus`-Filterung wie dort und bei bahnRangliste() (":28393").
    const imZiel=(s)=>rennFertig.filter(x=>x.seite===s&&!x.raus).length;
    return {seiten:[imZiel(0),imZiel(1)], suffix:"im Ziel", punkte:null, gewertet:false};
  }

  // STAFFEL-BEINZAHL EINER SEITE fuer die ANZEIGE (Opus-Review PR #1295, 19.10.): seit bauSpurt()
  // die Beingrenzen nach den tatsaechlich aufgestellten Laeufern setzt (`staffelBeine`, s. dort),
  // ist ein Rennen mit fuenf Staffel-Slots ein Rennen ueber fuenf Abschnitte — "Abschnitt 3/6"
  // und ein Anker-Banner auf Bein 6 waeren dann falsch. Reiner Lesezugriff auf LAEUFER; ohne
  // Laeufer (vor dem ersten bauSpurt) derselbe Rueckfall wie bisher.
  function staffelBeineVon(seite){
    // Unterbesetzt laufen weniger Laeufer mehr Beine (`beineGesamt`, s. bauSpurt), sonst ist
    // die Beinzahl die Kopfzahl wie bisher.
    const team=LAEUFER.filter(o=>o.seite===seite);
    const k=(team[0]&&team[0].beineGesamt)||team.length;
    return k||BA().jeSeite||6;
  }
  // B4.3 BEIN-DUELL (Staffel "Marke und Zug"), s. Aufrufstelle in updateHudBahn().
  function staffelBeinDuellPruefen(){
    if(!staffelMarkeZug.aktiv||!BA().staffel)return;
    // Abschnitts-Duelle sind nur bei GLEICHER Beinzahl beider Seiten vergleichbar (gleiche
    // Abschnittslaenge) — sonst laeuft Abschnitt 2 der einen Seite eine andere Strecke.
    const beinN=staffelBeineVon(0);
    if(beinN!==staffelBeineVon(1))return;
    for(let b=0;b<beinN;b++){
      if(staffelBeinDuellGemeldet.has(b))continue;
      const h=LAEUFER.find(o=>o.seite===0&&o.bein===b), g=LAEUFER.find(o=>o.seite===1&&o.bein===b);
      if(!h||!g||h.etappenZeit==null||g.etappenZeit==null)continue;
      staffelBeinDuellGemeldet.add(b);
      const sieger=h.etappenZeit<=g.etappenZeit?h:g, zweiter=sieger===h?g:h;
      const txt="Abschnitt "+(b+1)+": "+sieger.n+" "+fmtDauer(sieger.etappenZeit)+" gegen "
        +zweiter.n+" "+fmtDauer(zweiter.etappenZeit)+" — Abschnitt gewonnen";
      feedEreignis(sieger.seite,txt+".");
      callout("ABSCHNITT-DUELL · "+txt);
      break;   // hoechstens ein Banner je Frame
    }
  }
  // Text nur schreiben, wenn er sich aendert (16.12., Bildrate): ein gleicher Wert loest sonst trotzdem Stil-/Layout-Arbeit und die Beobachter der Buehne aus.
  function textWenn(e,t){ if(e&&e.textContent!==t)e.textContent=t; }
  function updateHudBahn(){
    if(sgzAnschlussAktiv()){ sgzAnschlussHud(); return; }   // STAFFEL „GROSS“ (18.12., 84-03): Kopfzeile, Ende und Endstand des Liga-Rennens
    // Anzeige in ECHTEN Sekunden, nicht in Simulationssekunden: rennT selbst bleibt die
    // unangetastete physikalische Zeitbasis (Cooldowns, Ermuedung ...); was hier steht,
    // ist rennT * Zeitdehnung — also genau das, was der Zuschauer gerade erlebt.
    const angezeigt=rennT*zeitFaktor();
    textWenn(document.getElementById("clock"),
      Math.floor(angezeigt/60)+":"+String(Math.floor(angezeigt%60)).padStart(2,"0"));
    // "BEREIT" VOR DEM START + "VORBEI" NACH SPIELENDE (Broadcast-Audit Runde 2, Punkt
    // 12, 30.09.): dieselbe Ergaenzung wie bei updateHudBuehne() — Kampf/Feldspiel hatten
    // den Umstieg auf "Vorbei" schon, Bahn/Buehne blieben nach dem Ende auf
    // "Pause"/"Weiter" haengen.
    textWenn(document.getElementById("phase"),done?"beendet":(running?("läuft"+anzeigeBremseWort()):"bereit"));
    if(done)textWenn(document.getElementById("play"),"Vorbei");
    // Die Beschriftungen der Kampfanzeige stimmen auf der Bahn nicht: es gibt kein Sudden
    // Death, niemand ist "im Kampf", und die Punkte sind Zieleinlaeufe.
    const sd=document.querySelector(".hpbars .sd");
    textWenn(sd,(BA().hindernisWort==="Griff"?"Wand":"Strecke")+" — Schnitt der Mannschaft");
    // Nicht kumulativ ersetzen, s. Feldspiel-Pendant (updateHudFeldspiel): dataset.origHtml
    // haelt die Vorlage fest, damit ein Discipline-Wechsel hin und zurueck nicht ins Leere
    // ersetzt oder Text eines anderen Modus stehen laesst.
    document.querySelectorAll(".scoreline .tname em").forEach(e=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      const neuHtml=e.dataset.origHtml.replace(/im Kampf/g,"im Ziel"); if(e.innerHTML!==neuHtml)e.innerHTML=neuHtml;});
    // Nicht mehr per innerHTML-Ersetzung (Fable-Fund Runde 2): das zerstoerte bei jedem
    // Aufruf die Live-Spans #clock/#phase im selben Wrapper und fror die Uhr auf ihren
    // allerersten Stand ein. #klsuffix ist ein eigenes Element nur fuer dieses Wort.
    // BUGFIX 27.09.: dasselbe `!x.raus`-Fehlen wie bei bahnTeamstand()s `imZiel` oben
    // (":25225") — ohne den Filter zaehlte die Kopfzeile Ausgeschiedene mit.
    const imZiel=(s)=>rennFertig.filter(x=>x.seite===s&&!x.raus).length;
    textWenn(document.getElementById("aliveL"),String(imZiel(0)));
    textWenn(document.getElementById("aliveR"),String(imZiel(1)));
    // FUEHRUNGSWECHSEL (Broadcast Runde 2, Vorschlag 1, 26.09.). Chris: "so live tv artige
    // displays wie das bei rennen auch mal dargestellt wird" -- das Ereignis, das jede
    // Rennuebertragung als erstes zeigt und das der Ticker bisher gar nicht kannte.
    // `bahnRangliste()` ist dieselbe Rangliste, die HUD/Endstand/Kaderkacheln lesen: kein
    // neuer Vergleich. Ein 2-Sekunden-Cooldown verhindert, dass zwei fast gleich schnelle
    // Laeufer die Meldung zum Flackerprotokoll machen -- die Meldung selbst bleibt
    // unveraendert, nur ihre Haeufigkeit wird gedaempft (dieselbe Absicht wie Regel 8,
    // Abschnitt 2 des Konzepts).
    // BUGFIX 27.09. (broadcast-optik-bahn-27-09.md Abschnitt 0.1, reine Anzeige, keine
    // Wertungsaenderung): Staffel und Takeshi's Castle bekommen HIER eine je eigene
    // Fuehrungs-Quelle statt der gemeinsamen `bahnRangliste().reihe[0]`-Heuristik unten.
    // Jede Bahn bleibt fuer sich, keine gemeinsame Ersatzformel fuer beide.
    // POD (sichtbares Vier-Team-Rennen): die Staffel-Fuehrung kommt aus dem Vier-Team-Stand, der
    // Duell-Teil (Zeit-Delta Seite 0 gegen 1, Wechseltafel, Bein-Duell) bleibt aus.
    if(!done&&bahnPodAnzeigeAktiv()&&BA().staffel){
      bahnPodStaffelFuehrung();
    } else if(!done){
      if(BA().staffel){
        // STAFFEL: `bahnRangliste()` sortiert nach `bahnLeistung` (Etappenzeit) — das ist
        // die schnellste AKTUELLE Etappe, nicht das insgesamt fuehrende Team, und konnte
        // deshalb dem `#bhDelta`-Feld direkt darunter widersprechen, das denselben Moment
        // aus `staffelZeitDelta()` zeigt. Fuehrung kommt jetzt aus genau dieser Funktion —
        // demselben kumulierten Zeitrueckstand, den `#bhDelta` ohnehin anzeigt.
        const d=staffelZeitDelta();
        if(!d.unklar){
          if(staffelFuehrendeSeite==null){ staffelFuehrendeSeite=d.seite; }
          else if(d.seite!==staffelFuehrendeSeite && (rennT-bahnFuehrenderSeit)>2){
            staffelFuehrendeSeite=d.seite; bahnFuehrenderSeit=rennT;
            if(rennT*zeitFaktor()>=1)feed(d.seite,VEREIN[d.seite].name+" übernimmt die Führung.",true,undefined,"fuehrungswechsel");   // 20.12.: Anzeige 0:00 = Startaufstellung, keine Verlaufszeile (nur Anzeige)
            // TEAM-FEIER 3.3: das Team, das die Fuehrung UEBERNIMMT, feiert mittel -- Anker ist
            // sein gerade laufender Laeufer. Reine Anzeige (teamFeierAusloesen schreibt nur
            // `teamFeiern`), dieselbe Flanke wie die Tickerzeile direkt darueber.
            const fuehrAkt=LAEUFER.find(o=>o.seite===d.seite&&o.aktiv);
            teamFeierAusloesen(d.seite,"mittel",fuehrAkt?staffelFeierAnker(laeuferXY(fuehrAkt)):null);
          }
        }
        // ST-4: FUEHRUNGSVERLAUF (Abschnitt 4.3). Ein Punkt je Frame, exakt wie im Konzept
        // vorgeschlagen ("ein Anzeige-Puffer [rennT, delta, seite], je Frame in
        // updateHudBahn gefuellt") -- dieselbe Groesse, die #bhDelta darunter ohnehin zeigt,
        // hier nur zusaetzlich gesammelt. Kein Deckel: ein Rennen dauert Sekunden, kein
        // Speicherproblem, und bauSpurt() leert den Puffer vor jedem neuen Rennen.
        staffelVerlauf.push({t:rennT*zeitFaktor(), delta:d.unklar?0:d.delta, seite:d.unklar?null:d.seite});
        // ST-2: STAND NACH JEDEM WECHSEL (broadcast-optik-bahn-27-09.md Abschnitt 4.3,
        // "das Gegenstueck zu TT-1"). Ein Beinwechsel wird daran erkannt, dass sich der
        // AKTIVE Laeufer einer Seite aendert -- dasselbe Muster, das `#bahnHud` fuer
        // "aktueller Laeufer" ohnehin jeden Frame abfragt (aktivU, s. dort). Reiner
        // Lesezugriff auf u.aktiv/u.bein/wechselKonto, die `stepSpurt` fuer die Simulation
        // laengst fuehrt -- diese Anzeige schreibt nichts in den Sim-Schritt zurueck.
        for(const seite of [0,1]){
          const akt=LAEUFER.find(o=>o.seite===seite&&o.aktiv);
          const aktId=akt?akt.id:null;
          if(staffelAktivVorher[seite]!=null && aktId!==staffelAktivVorher[seite]){
            const alt=LAEUFER.find(o=>o.id===staffelAktivVorher[seite]);
            if(alt){
              // WECHSELQUALITAET AUS `wechselKonto` DES ANNEHMENDEN (nicht des Gebenden):
              // jeder Laeufer wird hoechstens einmal aktiv, indem er den Stab ANNIMMT (der
              // Startlaeufer ist von Anfang an aktiv, ohne je zu uebernehmen) -- `akt`
              // ist also gerade FRISCH aktiv geworden und sein `wechselKonto` traegt exakt
              // die Haelfte des Verlusts DIESES einen Wechsels, keine spaetere Ueberlagerung
              // (s. stepSpurt "u.wechselKonto-=verlust/2; naechster.wechselKonto-=verlust/2").
              const verlust=akt?Math.max(0,-2*akt.wechselKonto):null;
              staffelWechselAnzeige={
                seite, bein:(alt.bein??0)+1,
                fSeite:d.unklar?null:d.seite, fDelta:d.unklar?null:d.delta,
                verlust, verpatzt:verlust!=null&&verlust>WECHSEL_MAX,
                // B4.2/B4.4 (Marke und Zug): Netto-Wechsel mit Vorzeichen und die Marke des
                // Nehmers — nur gesetzt, wenn der QA-Schalter Marken vergeben hat.
                netto:akt&&akt.wechselNetto!=null?akt.wechselNetto:null,
                marke:akt&&akt.marke?akt.marke:null,
                patzer:!!(akt&&akt.wechselPatzer),
                bis:rennT+3/zeitFaktor()
              };
              // ST-4: "Beingrenzen"-Strich fuer den Verlauf -- jeder echte Wechsel, egal auf
              // welcher Seite, markiert einen Knick in der Kurve.
              staffelBeinMarken.push(rennT*zeitFaktor());
              // ST-5: ANKER-EINBLENDUNG (Abschnitt 4.3). Der neu aktive Laeufer laeuft das
              // LETZTE Bein (0-indiziert, jeSeite-1) -- einmal je Seite ein Lower Third mit
              // ihm, seinem Gegenueber und dem aktuellen Rueckstand. Ueber callout() DIREKT,
              // nicht ueber feed()/big ("nicht fett im Ticker", Abschnitt 4.3) -- reiner
              // Lesezugriff auf Felder, die #bahnHud ohnehin schon zeigt.
              if(!staffelAnkerGezeigt[seite] && akt.bein===staffelBeineVon(seite)-1){
                staffelAnkerGezeigt[seite]=true;
                const gegner=LAEUFER.find(o=>o.seite===1-seite&&o.aktiv);
                let lage="";
                if(!d.unklar&&d.delta>0.005)lage=d.seite===seite
                  ?(" · Vorsprung "+fmtDauer(d.delta)):(" · Rückstand "+fmtDauer(d.delta));
                callout("SCHLUSSLÄUFER · "+akt.n+" (Eig "+Math.round(akt.eig)+")"
                  +(gegner?" gegen "+gegner.n+" (Eig "+Math.round(gegner.eig)+")":"")+lage);
              }
            }
          }
          staffelAktivVorher[seite]=aktId;
        }
        // B4.3 BEIN-DUELL-BANNER (Marke und Zug, Konzept 3.5.3; Muster Tennis-Break-Banner):
        // sobald beide Laeufer DESSELBEN Beins ihre Etappe beendet haben, steht das Duell als
        // Banner im Bild — "gegen den Gegner auf demselben Bein", das Mass, das ST-P2 spaeter
        // braucht. Etappenzeit ist das Stand-Start-Mass (Wechsel herausgerechnet), also der
        // Laeufer selbst. Ueber callout() DIREKT (wie die Anker-Einblendung oben), nicht als
        // big-Feed: sechs Banner je Rennen sollen die Hoehepunkte nicht fluten. Nur mit
        // QA-Schalter; reiner Lesezugriff auf etappenZeit. Das LETZTE Bein meldet
        // der Staffel-Zieleinlauf in stepSpurt(), weil hier nach `done` nichts mehr laeuft.
        staffelBeinDuellPruefen();
      } else if(BA().takeshi){
        // TAKESHI'S CASTLE: `bahnRangliste()` sortiert jeden mit gesetztem `u.fertig` nach
        // vorn — auch Ausgeschiedene, die `u.fertig=90+...` bekommen (Nerven-Zweig in
        // stepSpurt). Scheidet jemand vor dem ersten Zieleinlauf aus, konnte der Ticker so
        // faelschlich "X uebernimmt die Fuehrung" direkt nach "X scheidet aus" melden.
        // Fuehrung kommt jetzt aus den echten Burgpunkten (`burgwertung()`, dieselbe Zahl,
        // die MOTOREN["takeshis-castle"].wert() vergibt), unabhaengig von `fertig`.
        let fuehrer=null,beste=-Infinity;
        for(const u of LAEUFER){ const w=burgwertung(u); if(w>beste){beste=w;fuehrer=u;} }
        if(fuehrer){
          if(bahnFuehrenderId==null){ bahnFuehrenderId=fuehrer.id; }
          else if(fuehrer.id!==bahnFuehrenderId && (rennT-bahnFuehrenderSeit)>2){
            const vorher=LAEUFER.find(x=>x.id===bahnFuehrenderId);
            bahnFuehrenderId=fuehrer.id; bahnFuehrenderSeit=rennT;
            if(typeof tkLive!=="undefined"&&tkLive&&bahnDisc==="takeshis-castle")tkLiveFuehrung(fuehrer,vorher);   // Takeshi-Pool (63-12): kleines Schild
            else feed(fuehrer.seite,fuehrer.n+" übernimmt die Führung.",true,undefined,"fuehrungswechsel");
          }
        }
        // TK-1: FALLEN-LOWER-THIRD (Abschnitt 5.3). Sobald (mindestens) ein Laeufer eine
        // Falle abgeschlossen hat -- `u.fallen.length` waechst genau dann um eins, s.
        // stepSpurt "u.fallen=u.fallen||[]; u.fallen.push(...)" --, zeigt bodenTakeshiRoute()
        // 2,5 echte Sekunden lang ihren Namen, ihre Sternezahl und ihren Primaerweg-Sub-
        // Skill (die Verbindung von Matrix-Eignung zu Bild, CLAUDE.md). Je Falle hoechstens
        // einmal, ausgeloest vom ERSTEN Laeufer -- reiner Lesezugriff auf `u.fallen`, das
        // `stepSpurt` fuer `burgpunkte()` ohnehin fuehrt.
        if(bahnFalleAnzeige==null||rennT>=bahnFalleAnzeige.bis){
          const N=(BA().hindernisse||[]).length;
          for(let i=0;i<N;i++){
            if(bahnFalleGemeldet.has(i))continue;
            if(LAEUFER.some(u=>u.fallen&&u.fallen.length>i)){
              bahnFalleGemeldet.add(i);
              bahnFalleAnzeige={i,bis:rennT+2.5/zeitFaktor()};
              break;
            }
          }
        }
      } else if(BA().startAbstand){
        // TIME-TRIAL: G-1s dritter, schwaecherer Fall (Abschnitt 0.1). Die alte Quelle war
        // `bahnRangliste()`, und die sortiert einen noch Fahrenden nach der HOCHRECHNUNG
        // (`bahnHochrechnung`, s. dort) -- ein Fahrer "uebernimmt die Fuehrung" schon nach
        // wenigen Prozent der Strecke. "So spricht keine Zeitfahr-Uebertragung" (Dokument,
        // Abschnitt 0.1). Fuehrung kommt jetzt aus dem HOT SEAT (TT-2): nur ECHTE
        // Zielzeiten zaehlen, kein Cooldown noetig, weil ein Hot-Seat-Wechsel ohnehin nur
        // bei einer neuen Bestzeit stattfindet.
        const hs=bahnHotSeat();
        if(hs){
          if(bahnHotSeatId==null){ bahnHotSeatId=hs.u.id; }
          else if(hs.u.id!==bahnHotSeatId){
            const alt=LAEUFER.find(x=>x.id===bahnHotSeatId);
            const diff=alt?bahnZeit(alt)-hs.zeit:null;
            bahnHotSeatId=hs.u.id;
            // 20.12.: gleiche Zehntel in der Anzeige (z. B. beide 0:49,1) heisst es im Verlauf ausdruecklich (nur Text, die Wertung bleibt)
            const gleichZehntel=alt&&fmtDauer(bahnZeit(alt))===fmtDauer(hs.zeit);
            feed(hs.u.seite,hs.u.n+" verdrängt "+(alt?alt.n:"?")+" vom Hot Seat"+
              (gleichZehntel?" — zeitgleich auf die Zehntel, die genauere Zeit entscheidet":diff!=null&&diff>0?" — −"+fmtDauer(diff):"")+".",true,undefined,"hotSeat");
          }
        }
      } else if(bahnMauersturmAktiv){ /* Mauersturm: die Fuehrung steht in Hoehenmetern im Score-Bug (65-07), keine Rang-Meldung je Laeufer */
      } else {
        const fuehrer=bahnRangliste().reihe[0];
        if(fuehrer){
          if(bahnFuehrenderId==null){ bahnFuehrenderId=fuehrer.id; }
          else if(fuehrer.id!==bahnFuehrenderId && (rennT-bahnFuehrenderSeit)>2){
            bahnFuehrenderId=fuehrer.id; bahnFuehrenderSeit=rennT;
            // <hash-aus> SPURT ISO (65-03): in Hatz und HYROX ist die Lage in u.pos nicht die gezeigte Lage, eine Fuehrungsmeldung widerspraeche dem Bild. Reine Anzeige.
            if((bahnHatzAktiv||bahnHyroxAktiv)&&spiIsoAn()){ /* keine Fuehrungsmeldung */ } else
            // </hash-aus>
            feed(fuehrer.seite,fuehrer.n+" übernimmt die Führung.",true,undefined,"fuehrungswechsel");
          }
        }
      }
    }
    // TT-1: ZWISCHENZEIT-TAFELN (Abschnitt 2.3). Ueberfaehrt ein Fahrer eine Zwischenzeit,
    // bekommt er ab dem naechsten Frame fuer 3 echte Sekunden eine Tafel ueber dem Kopf
    // (s. zeichneSpurt, `u.vizZzFlash`) und eine Ticker-Zeile -- fett nur bei neuer
    // Bestzeit an diesem Punkt (Highlight-Dosis, Abschnitt 8). Reiner Lesezugriff auf
    // `u.zz[]`, das `stepSpurt` fuer das Zeitfahren-Panel ohnehin schreibt
    // ("if(BA().zwischenzeiten)", s. dort); diese Anzeige schreibt nichts in den Sim-
    // Schritt zurueck, nur das rein kosmetische `u.vizZzFlash`-Feld auf demselben Objekt.
    if(BA().zwischenzeiten){
      BA().zwischenzeiten.forEach((cp,ci)=>{
        for(const u of LAEUFER){
          if(!(u.zz&&u.zz[ci]!=null))continue;
          const key=u.id+"|"+ci;
          if(bahnZzGemeldet.has(key))continue;
          bahnZzGemeldet.add(key);
          // "VOR DEM UEBERFAHREN" (Abschnitt 2.3): Vergleich mit der Bestzeit ALLER
          // ANDEREN an diesem Punkt -- bahnBesteZeit(ci) selbst wuerde den eigenen, gerade
          // erst gesetzten Wert mitzaehlen.
          let bestVorher=null,rang=1;
          for(const o of LAEUFER){
            if(o===u)continue;
            const v=o.zz&&o.zz[ci];
            if(v==null)continue;
            if(bestVorher==null||v<bestVorher)bestVorher=v;
            if(v<u.zz[ci])rang++;
          }
          const neueBest=bestVorher==null||u.zz[ci]<bestVorher;
          const delta=bestVorher==null?0:u.zz[ci]-bestVorher;
          u.vizZzFlash={ci,rang,neueBest,delta,bis:rennT+3/zeitFaktor()};
          feed(u.seite,u.n+" an ZZ"+(ci+1)+": "+(neueBest?"Bestzeit":(rang+"."))+
            (bestVorher!=null?" · "+(neueBest?"−":"+")+fmtDauer(Math.abs(delta)):""),
            neueBest,undefined,"bestzeit");
        }
      });
    }
    // J2 LIVE-AMPEL MIT KIPPPUNKTEN (Time-Trial, Klasse A, docs/design/time-trial-
    // nachtkonzept-03-10.md Abschnitt 3.3). An jedem stillen Messpunkt (`u.mp`, s. stepSpurt)
    // wird der Fahrer gegen den HOT-SEAT-HALTER an derselben Stelle verglichen (dessen
    // eigene Messpunktzeit — derselbe Bezug wie der Geisterfahrer), solange es noch keinen
    // gibt gegen die Bestzeit im Feld an diesem Punkt. Ergebnis ist `u.vizAmpel` (grün/rot,
    // gelesen vom Fokus-Panel). Der Ticker meldet NUR KIPPPUNKTE — den Moment, in dem die
    // Farbe eines Fahrers wechselt —, keine Zeile je Messpunkt. Reiner Lesezugriff auf
    // u.mp/bahnHotSeat(), kein rr(), schreibt nur das Anzeigefeld u.vizAmpel.
    if(BA().ampelPunkte){
      const P=BA().ampelPunkte, hs=bahnHotSeat();
      for(const u of LAEUFER){
        if(!u.mp)continue;
        for(let k=0;k<P.length;k++){
          if(u.mp[k]==null)continue;
          const key=u.id+"|"+k;
          if(ttAmpelGemeldet.has(key))continue;
          ttAmpelGemeldet.add(key);
          let ref=null, bezug=null;
          if(hs&&hs.u!==u&&hs.u.mp&&hs.u.mp[k]!=null){ ref=hs.u.mp[k]; bezug="der Hot Seat"; }
          else {
            for(const o of LAEUFER){ if(o===u||!o.mp||o.mp[k]==null)continue; if(ref==null||o.mp[k]<ref)ref=o.mp[k]; }
            if(ref!=null)bezug="die Bestzeit";
          }
          if(ref==null)continue;
          const delta=u.mp[k]-ref, farbe=delta<0?"gruen":"rot";
          const vorher=u.vizAmpel&&u.vizAmpel.farbe;
          u.vizAmpel={farbe,k,delta,ref,bezug,prozent:Math.round(P[k]*100)};
          if(vorher&&vorher!==farbe){
            // Warum es kippt, wenn es am Gelaende liegt: der Abschnitt seit dem letzten
            // Messpunkt (dieselbe Zonenliste wie das Hoehenprofil im Panel).
            const mitte=(P[k]+(k>0?P[k-1]:0))/2, z=gelaendeAn(mitte);
            const grund=farbe==="rot"&&z?(z.art==="steigung"?" — der Berg kostet":z.art==="kurve"?" — die Kurve kostet":""):
              (farbe==="gruen"&&z&&z.art==="abfahrt"?" — die Abfahrt bringt es":"");
            feed(u.seite,farbe==="gruen"
              ?u.n+" fährt grün — bei "+Math.round(P[k]*100)+" % schneller als "+bezug+grund+"."
              :u.n+" kippt auf rot — bei "+Math.round(P[k]*100)+" % langsamer als "+bezug+grund+".",
              false,undefined,undefined,undefined,undefined,"ereignis");
          }
        }
      }
      // J2-REGIE ABGELOEST (14.12., Zeitfahr-Anzeige Scheibe 3): die Kamera-Automatik des Zeitfahrens folgt jetzt den sieben Regie-Regeln aus
      // docs/design/zeitfahren-anzeige-13-12.md Abschnitt 4 (zfRegieSchritt in 64-06; Entscheidung, Zieleinlauf um einen Platz, Messpunkt-Moment,
      // enges Duell, Bester auf der Strecke, ruhige Phase), dazu die Rennmomente (Einblender) und der Bestzeit-Geist. Reine Anzeige, schreibt nur bahnFokus.
      zfRegieSchritt();
    }
    // POD: Kopfzeile, Balken und Endstand fuer vier Teams (s. updateHudBahnPod).
    if(bahnPodAnzeigeAktiv()){ updateHudBahnPod(); return; }
    // Punktestand ueber bahnTeamstand(): Rangpunkte fuer Time-Trial/Spurt/Climbing,
    // sonst weiter der alte Zieleinlauf-Zaehler (Staffel/Takeshi, unveraendert).
    const stand=bahnTeamstand();
    // "56 : 22" SIEHT AUS WIE EINE UHRZEIT (Chris' Fund 13.09., Punkt 6: "oben die punkte
    // zb 56:22 sagen gar nichts aus. Man kann es nicht nachvollziehen!"). Es SIND
    // Rangpunkte — die Summe beider Seiten ist immer N*(N+1)/2, bei zwoelf Laeufern also
    // 78, weshalb "56:22" und "38:40" dieselbe Groesse zeigen. Zwei Aenderungen, beide
    // reine Anzeige: ein Trennzeichen, das keine Uhr ist ("·" statt ":"), und ein Suffix,
    // das die Summe mitnennt, damit die Zahl einordenbar wird. Der ZWEITE, wichtigere
    // Teil dieses Punktes steckt nicht hier, sondern in bahnRangliste(): der vorlaeufige
    // Stand zeigte bei gestaffeltem Start ueber fast das ganze Rennen die Startreihenfolge
    // statt des Rennstands und sprang erst im Ziel auf das echte Ergebnis (s. dort).
    const rangSpiel=stand.gewertet&&BA().wertung==="rang"&&LAEUFER.length>0;
    textWenn(document.getElementById("klsuffix"),
      stand.suffix+(rangSpiel?" (von "+(LAEUFER.length*(LAEUFER.length+1)/2)+")":"")
      +(stand.vorStart?" · vor dem Start":stand.gewertet&&!done?" · vorläufig":""));
    // DEUTSCHES KOMMA AUCH HIER (Broadcast-Audit Runde 2, Punkt 12, 30.09.): `stand.seiten`
    // sind bei Takeshi (Burgpunkte) Dezimalwerte — ohne `stand.fmt` haette der rohe
    // Zahlenwert per String-Verkettung einen Punkt gezeigt ("40.1 : 22.7"), waehrend
    // `f1`/`fmt` (s. bahnTeamstand()) schon fuer genau diesen Fall mit Komma formatiert.
    const fmtSeite=(v)=>stand.fmt?stand.fmt(v):v;
    // PUNKT 18 (Broadcast-Audit Runde 2, 30.09.): Time-Trial und Staffel zeigten hier waehrend
    // des laufenden Rennens "0 : 1" -- eine binaere Fuehrungsanzeige ohne Einheit, obwohl der
    // echte Zeitabstand laengst berechnet wird (`staffelZeitDelta()` fuer die Staffel, dieselbe
    // Team-Zeitsumme, aus der `stand.delta`/`stand.zusatz` fuer Time-Trial entstehen) -- bisher
    // nur im separaten Bahn-HUD sichtbar (`#bhDelta`, und das auch nur bei der Staffel
    // ueberhaupt eingeblendet). Reine Anzeige: derselbe Vergleich, nur ein zweites Mal
    // gelesen. Der ECHTE Zieleinlauf (`done`) bleibt unten unveraendert bei "1 : 0" -- ein
    // entschiedenes Rennen darf weiter so heissen, das ist keine "0:1"-Verwechslung mehr.
    const scoreEl0=document.getElementById("score");
    if(!done&&BA().wertung==="etappe"){
      const d=staffelZeitDelta();
      if(d.unklar||d.delta<=0){ textWenn(scoreEl0,"Kopf an Kopf"); scoreEl0.style.color=""; }
      else {
        textWenn(scoreEl0,"+"+fmtDauer(d.delta));
        scoreEl0.style.color=d.seite===0?"var(--home)":"var(--away)";
      }
    } else if(!done&&BA().wertung==="zeit"&&stand.delta!=null){
      textWenn(scoreEl0,"+"+fmtDauer(stand.delta));
      scoreEl0.style.color=stand.deltaSeite===0?"var(--home)":stand.deltaSeite===1?"var(--away)":"";
    } else if(!done&&BA().wertung==="zeit"&&!stand.einMass){
      textWenn(scoreEl0,"Kopf an Kopf"); scoreEl0.style.color="";
    } else {
      textWenn(scoreEl0,fmtSeite(stand.seiten[0])+(rangSpiel&&!bahnMauersturmAktiv?" · ":" : ")+fmtSeite(stand.seiten[1]));
      scoreEl0.style.color="";
    }
    if(done&&!bahnEndeGemeldet){
      bahnEndeGemeldet=true;
      const [pL,pR]=stand.seiten;
      // Caption nur bei einem klaren Sieger — bei Unentschieden gibt es kein "s", fuer das
      // eine der ZIELEINLAUF-Phrasen (Abschnitt 5) einen Namen einsetzen koennte.
      const siegerName=pL>pR?VEREIN[0].name:pR>pL?VEREIN[1].name:null;
      feed(pL>pR?0:pR>pL?1:null,stand.gewertet
        ? (pL>pR?VEREIN[0].name+" gewinnt ":pR>pL?VEREIN[1].name+" gewinnt ":"Unentschieden ")
          +fmtSeite(Math.max(pL,pR))+":"+fmtSeite(Math.min(pL,pR))+" "+stand.suffix   // Siegerzahl zuerst
        : "Rennen beendet — "+fmtSeite(pL)+":"+fmtSeite(pR)+" "+stand.suffix
          +" (für diese Disziplin gibt es noch keine Wertung)",true,
        siegerName?waehleCaption(CAPTION_ZIELEINLAUF,siegerName):undefined,"endstand");
      // ENDSTAND-NACHLAUF (Feiermomente 2.6): s. updateHudBuehne()/endstandVormerken().
      endstandVormerken(renderEndstandBahn,pL>pR?0:pR>pL?1:null);
    }
    endstandNachlaufPruefen();
    // Die Balken zeigen den Streckenschnitt der Mannschaft, nicht Leben.
    //
    // BUGFIX 27.09. (Opus-Review desselben Tages, Staffel-Fortschrittsbalken): bei der
    // Staffel laufen nie alle sechs zugleich — die fuenf, die gerade nicht dran sind,
    // stehen fest auf ihrem Uebergabepunkt (`u.pos=u.beinBis`, s. stepSpurt ":30488").
    // Der reine Durchschnitt aus allen sechs `u.pos` zog den Balken darum weit unter den
    // echten Streckenanteil (z. B. 21/36 = 58 % statt tatsaechlich fertig). `u.pos` ist
    // bei der Staffel bereits die Gesamtstrecke ueber ALLE Beine (0..1, je Bein-Grenzen
    // `beinVon`/`beinBis`) — `gesamtfortschritt()` (":29697", schon fuer staffelZeitDelta()
    // im Broadcast-HUD genutzt) liest genau diese Zahl vom aktiven Laeufer, oder 1, sobald
    // das Team im Ziel ist. Fuer jede andere Bahn (kein `BA().staffel`) bleibt der alte
    // Sechs-Durchschnitt (bei ihnen laufen ohnehin alle gleichzeitig) unveraendert.
    const schnitt=(s)=>{
      if(BA().staffel)return gesamtfortschritt(s);
      const g=LAEUFER.filter(u=>u.seite===s);
      return g.length?g.reduce((a,u)=>a+u.pos,0)/g.length:0;
    };
    document.getElementById("thpL").style.width=(schnitt(0)*100)+"%";
    document.getElementById("thpR").style.width=(schnitt(1)*100)+"%";
    // BROADCAST-HUD DER STAFFEL (Recherche-Dokument Abschnitt 4): aktueller und
    // naechster Laeufer je Seite mit ihrer festen Eignung (u.eig, aendert sich
    // waehrend des Rennens nie), dazu das live geschaetzte Zeit-Delta. Fuer jede
    // andere Bahn-Disziplin bleibt das Panel ausgeblendet — dieselbe [hidden]-
    // Konvention wie beim Viertelpause-Overlay.
    const bhud=document.getElementById("bahnHud");
    if(bhud){
      if(!BA().staffel){ bhud.hidden=true; }
      else {
        bhud.hidden=false;
        const setzLaeufer=(prefix,u)=>{
          const nameEl=document.getElementById(prefix+"Name"), eigEl=document.getElementById(prefix+"Eig");
          if(nameEl)nameEl.textContent=u?u.n:"—";
          if(eigEl)eigEl.textContent=u?("Eig "+Math.round(u.eig)):"";
        };
        for(const [seite,praefix] of [[0,"bhL"],[1,"bhR"]]){
          const aktivU=LAEUFER.find(o=>o.seite===seite&&o.aktiv);
          const naechste=aktivU?LAEUFER.find(o=>o.seite===seite&&o.bein===aktivU.bein+1):null;
          setzLaeufer(praefix+"cur",aktivU);
          setzLaeufer(praefix+"next",naechste);
        }
        // DAS FUEHRUNGSFELD (13.09. ueberarbeitet). Vorher: ein 104 px schmales Kaestchen
        // mit "V-W +0.1s" — zu klein, um es waehrend des Rennens wahrzunehmen, und die
        // Zahl darin war Simulationszeit, also fast immer 0.0 oder 0.1 (s. bahnRealSek
        // oben). Jetzt steht dort in zwei Zeilen, was eine Uebertragung einblendet: WER
        // fuehrt, und um WIE VIEL in echten Sekunden — dazu ein Balken, der den Abstand
        // auch ohne Lesen zeigt. Der Fuehrende ist derselbe, den der Stand oben mit 1 : 0
        // meldet (beide aus staffelZeitDelta, s. bahnTeamstand).
        const deltaEl=document.getElementById("bhDelta");
        if(deltaEl){
          deltaEl.classList.remove("bh-home","bh-away");
          const balken=(anteil,klasse)=>'<span class="bhbar"><i class="'+klasse
            +'" style="width:'+Math.round(Math.max(3,Math.min(100,anteil*100)))+'%"></i></span>';
          // ST-3: ABSCHNITT-/RUNDENZEILE (Abschnitt 4.3, "Abschnitt 4/6 · Runde 2/3"). Runde 2
          // (Vorschlag 3) warnte ausdruecklich vor einer dritten HUD-Zeile JE SEITE --
          // deshalb hier im mittleren Delta-Feld statt in .bhside. Fuehrender Fortschritt
          // (welche Seite weiter ist) bestimmt, wessen Abschnitt gezaehlt wird; nach Zieleinlauf
          // einer Seite bleibt ihr letzter Abschnitt stehen (gesamtfortschritt()==1).
          const voran=gesamtfortschritt(0)>=gesamtfortschritt(1)?0:1;
          const aktivBein=LAEUFER.find(o=>o.seite===voran&&o.aktiv);
          const beinN=staffelBeineVon(voran), jeRunde=OVAL_BEINE_JE_RUNDE||1, rundenN=Math.ceil(beinN/jeRunde);
          const beinNr=Math.min(beinN,aktivBein?aktivBein.bein+1:beinN);
          // Bei 1 Bein je Runde (seit 17.11.) waeren Abschnitt und Runde dieselbe Zahl doppelt
          // ("Abschnitt 3/4 · Runde 3/4", Review N4) -- dann nur "Runde 3/4".
          const beinZeile='<small class="bhbein">'+(jeRunde===1?'Runde '+beinNr+'/'+beinN
            :'Abschnitt '+beinNr+'/'+beinN+' · Runde '+Math.min(rundenN,Math.ceil(beinNr/jeRunde))+'/'+rundenN)+'</small>';
          if(done){
            // AM ZIEL: derselbe Zieleinlauf-Abstand wie im Endstand-Overlay
            // (bahnTeamstand().zusatz, "2:34.2 gegen 2:19.8") — dieselbe Messung,
            // hier nur final statt interpoliert. Keine zwei Wahrheiten.
            const sieger=stand.seiten[0]>stand.seiten[1]?0:stand.seiten[1]>stand.seiten[0]?1:null;
            deltaEl.innerHTML='<b>'+(sieger==null?"Ziel":(VEREIN[sieger].name+" gewinnt"))+'</b>'
              +'<span class="bhsub">'+((sieger!=null&&stand.zusatzSieger)||stand.zusatz||"—")+'</span>'+beinZeile;
            if(sieger!=null)deltaEl.classList.add(sieger===0?"bh-home":"bh-away");
          } else {
            const d=staffelZeitDelta();
            if(d.unklar||d.delta<=0){
              deltaEl.innerHTML='<b>Kopf an Kopf</b><span class="bhsub">noch kein Abstand</span>'+beinZeile;
            } else {
              // Balkenlaenge relativ zu 5 realen Sekunden: darueber ist es ohnehin eine
              // klare Fuehrung, darunter macht jede Zehntelsekunde noch sichtbar etwas aus.
              const real=bahnRealSek(d.delta);
              deltaEl.innerHTML='<b>'+(d.seite===0?VEREIN[0].name:VEREIN[1].name)+' führt</b>'
                +'<span class="bhsub">+'+bahnZeitText(real)+'</span>'
                +balken(real/5,d.seite===0?"bh-home":"bh-away")+beinZeile;
              deltaEl.classList.add(d.seite===0?"bh-home":"bh-away");
            }
          }
        }
      }
    }
    // PUNKT 19 (Broadcast-Audit Runde 2, 30.09.): Staffel/Spurt/Time-Trial haben laut Messung
    // 17-22 s VOLLSTAENDIGE Stille (kein Banner, keine neue Tickerzeile, Tabelle 6.1). Die
    // rotierende Bauchbinde (s. bahnBauchbindeText()) nutzt denselben Callout-Kanal, den die
    // Messung als "Banner" zaehlt -- sie greift NUR, wenn dort gerade nichts Echtes steht
    // (Fuehrungswechsel/Hot-Seat/Anker-Meldungen oben behalten Vorrang) und hoechstens alle
    // BAHN_BAUCHBINDE_PAUSE_MS. Reine Anzeige, liest nur Rangliste/Positionen/Zeitabstaende.
    // <hash-aus> SPURT ISO (65-03): dasselbe fuer die Bauchbinde der HYROX-Halle (Abstaende aus u.pos). Reine Anzeige.
    if(bahnHyroxAktiv&&spiIsoAn()){ /* keine Bauchbinde */ } else
    // </hash-aus>
    if(!done&&!bahnHatzAktiv&&(BA().spurt||BA().startAbstand||BA().staffel)){
      const banner=document.getElementById("bbugcallout");
      const jetzt=jetztMs();
      if(banner&&banner.hidden&&jetzt>=bahnBauchbindeNaechste&&!(BA().startAbstand&&zfIso())){   // Zeitfahren Iso: Rangliste und Satz am unteren Rand sagen das schon (29.12.)
        const txt=bahnBauchbindeText();
        bahnBauchbindeNaechste=jetzt+BAHN_BAUCHBINDE_PAUSE_MS;
        if(txt){ callout(txt); bahnBauchbindeIdx++; }
      }
    }
    renderWertungTabelle();
    renderKader();
    aktualisiereBbug();
    renderZeitfahrenPanel();
  }
  // BAUCHBINDE-TEXTE (Punkt 19, s. Aufrufstelle oben): reihum drei Nachrichtentypen, alle aus
  // bereits vorhandenem Zustand -- Rangliste (bahnRangliste()/u.pos), Zeitabstand
  // (bahnHochrechnung(), dieselbe Projektion wie bahnTeamstand()s "zeit"-Zweig) und
  // Zwischenzeiten (bahnBesteZeit(), nur wo `BA().zwischenzeiten` existiert). Liefert `null`,
  // wenn fuer den aktuellen Typ gerade keine sinnvolle Aussage moeglich ist (z.B. noch kein
  // zweiter Laeufer unterwegs) -- der Aufrufer laesst den Callout dann einfach aus.
  function bahnBauchbindeText(){
    const typ=bahnBauchbindeIdx%3;
    if(BA().staffel){
      if(typ===0){
        const d=staffelZeitDelta();
        if(d.unklar||d.delta<=0)return "Kopf an Kopf — noch kein Abstand";
        return "Abstand zum Führenden: "+VEREIN[d.seite].name+" führt um "+fmtDauer(d.delta);
      }
      if(typ===1){
        const voran=gesamtfortschritt(0)>=gesamtfortschritt(1)?0:1;
        const aktivBein=LAEUFER.find(o=>o.seite===voran&&o.aktiv);
        if(!aktivBein)return null;
        return "Positionskampf: "+VEREIN[voran].name+" führt auf Abschnitt "
          +(aktivBein.bein+1)+"/"+staffelBeineVon(voran);
      }
      if(!staffelWechselAnzeige)return null;
      return "Letzter Wechsel: Abschnitt "+staffelWechselAnzeige.bein
        +(staffelWechselAnzeige.verpatzt?" — verpatzt":" — sauber");
    }
    // SPURT / TIME-TRIAL: generisch ueber u.pos/bahnHochrechnung, keine Staffel-Sonderfelder.
    const aktiv=LAEUFER.filter(u=>!u.raus);
    if(aktiv.length<2)return null;
    const rang=[...aktiv].sort((a,b)=>{
      const fa=a.fertig!=null, fb=b.fertig!=null;
      if(fa&&fb)return bahnZeit(a)-bahnZeit(b);
      if(fa!==fb)return fa?-1:1;
      return b.pos-a.pos;
    });
    if(typ===0){
      const fuehrer=rang[0], zweiter=rang[1];
      if(!fuehrer||!zweiter)return null;
      if(fuehrer.fertig!=null&&zweiter.fertig!=null){
        return "Abstand zum Führenden: "+zweiter.n+" "+fmtDauer(bahnZeit(zweiter)-bahnZeit(fuehrer))+" zurück";
      }
      if(fuehrer.fertig!=null||zweiter.pos<=0||fuehrer.pos<=zweiter.pos)return null;
      const luecke=(fuehrer.pos-zweiter.pos)*bahnHochrechnung(zweiter);
      if(!isFinite(luecke)||luecke<=0)return null;
      return "Abstand zum Führenden: "+zweiter.n+" "+fmtDauer(luecke)+" hinter "+fuehrer.n;
    }
    if(typ===1&&BA().zwischenzeiten&&BA().zwischenzeiten.length){
      for(let ci=BA().zwischenzeiten.length-1;ci>=0;ci--){
        const best=bahnBesteZeit(ci);
        if(best==null)continue;
        const halter=aktiv.find(u=>u.zz&&u.zz[ci]===best);
        if(!halter)continue;
        return "Zwischenzeit ZZ"+(ci+1)+": "+halter.n+" in "+fmtDauer(best)+" — Bestzeit im Feld";
      }
      return null;
    }
    // POSITIONSKAMPF: das engste Paar unter den noch nicht im Ziel angekommenen Laeufern.
    const laufend=rang.filter(u=>u.fertig==null);
    let bestesPaar=null,kleinsteLuecke=Infinity;
    for(let i=0;i<laufend.length-1;i++){
      const x=laufend[i],y=laufend[i+1];
      if(x.pos<=0||y.pos<=0)continue;
      const luecke=(x.pos-y.pos)*bahnHochrechnung(y);
      if(isFinite(luecke)&&luecke>=0&&luecke<kleinsteLuecke){kleinsteLuecke=luecke;bestesPaar=[x,y];}
    }
    if(!bestesPaar)return null;
    return "Positionskampf: "+bestesPaar[1].n+" "+fmtDauer(kleinsteLuecke)+" hinter "+bestesPaar[0].n;
  }

  // updateHud() laeuft je Tick (aus stepSim()); seine DOM-Schreibzugriffe (Uhr, Phase, Namens-
  // Wiederherstellung per innerHTML, Balken, Score-Bug) kosten je Aufruf eine Stil-Neuberechnung.
  // Waehrend ein Spiel laeuft, genuegt ~20 Mal je Sekunde (Quick-Sim: 4 Mal) -- s. Saisontest-Fund
  // an schnelldurchDomGedrosselt(). Ende, Reset und Sonden-Laeufe bleiben ungedrosselt.
  let hudZuletzt=0;
  function hudGedrosselt(){
    if(done||sondenAktiv||!(running||schnelldurchAktiv))return false;
    const jetzt=(typeof performance!=="undefined"?performance.now():Date.now());
    if(jetzt-hudZuletzt<(schnelldurchAktiv?250:50))return true;
    hudZuletzt=jetzt;
    return false;
  }
  function updateHud(){
    if(hudGedrosselt())return;
    // t bleibt die physikalische Zeitbasis (Sudden-Death-Schwelle, Abklingzeiten); die
    // Uhr zeigt t * Zeitdehnung — die echten Sekunden, die der Zuschauer gerade erlebt.
    // MINUTENUMBRUCH (TDM-HUD-Fix, 27.09.): vorher immer "0:"+Sekunden ohne Ueberlauf —
    // TDM laeuft seit dem Respawn-Umbau regulaer bis t>95, bei ZEIT_DEHNUNG.tdm 1,88 stand
    // hier "0:178", bei Battlefield (Faktor 5,00) bis "0:475". Dieselbe m:ss-Umrechnung,
    // die feed() fuer den Ticker-Zeitstempel schon nutzt.
    let klSek=Math.floor(t*zeitFaktor());
    // FORMAT "RESPAWN" (P7): die Uhr zaehlt die Restzeit herunter (4:00 bis 0:00; in der Verlaengerung 0:30 bis 0:00); reine Anzeige.
    const respUhr=tdmRespStand();
    if(respUhr)klSek=Math.ceil(respUhr.restSek);
    textWenn(document.getElementById("clock"),Math.floor(klSek/60)+":"+String(klSek%60).padStart(2,"0"));
    // "BEREIT" VOR DEM ANPFIFF (Broadcast-Audit Runde 2, Punkt 12, 30.09.): dieselbe
    // Ergaenzung wie in den anderen drei updateHud*()-Funktionen.
    textWenn(document.getElementById("phase"),done?"beendet":!running?"bereit":(t>KAMPF_SUDDEN_DEATH_T&&!tdmReplayAktiv()?"Sudden Death":(respUhr&&respUhr.phase==="schluss"?"Letzte 30 Sekunden":(respUhr&&respUhr.phase==="verlaengerung"?"Verlängerung":"läuft"))+tdmSerieWort()+anzeigeBremseWort()));
    // Regressionsfund beim Fable-Basketball-Fix (25.08.): Feldspiel/Buehne/Bahn ersetzen
    // ".sd" und die "im Kampf"-Beschriftung fuer ihren eigenen Kontext, stellen sie aber
    // nie zurueck — der Discipline-Umschalter (renderDbar) wechselt disc auf demselben DOM
    // ohne Neuladen, also blieb z.B. "Basketball — Live-Spielstand" auch nach dem Zurueck-
    // wechsel zu TDM stehen. updateHud() ist TDMs einzige Gelegenheit, das geradezuziehen.
    //
    // ARENA-ZEIT-FIX (27.09.): vorher wurde hier ein einmal zwischengespeicherter Text
    // ("Sudden Death 0:50" aus dem HTML) unveraendert zurueckgeschrieben — bei ZEIT_DEHNUNG
    // tdm=1,88/battlefield=5,00 begann Sudden Death auf der echten Uhr aber bei rund 1:34
    // bzw. 4:10, nie bei 0:50. Jetzt wird die Zahl bei jedem Aufruf neu aus
    // KAMPF_SUDDEN_DEATH_T*zeitFaktor() gebaut, mit derselben m:ss-Umrechnung wie #clock
    // zwei Zeilen darueber — fuer die gerade gewaehlte Kampf-Disziplin immer richtig, auch
    // nach einem Disziplin-Wechsel.
    const sd=document.querySelector(".hpbars .sd");
    if(sd){
      const sdSek=Math.round(KAMPF_SUDDEN_DEATH_T*zeitFaktor());
      // TDM-Gefecht hat kein Sudden Death auf der Uhr (Kampf bis zum Ende, s. TDM_GEFECHT_GRUND).
      textWenn(sd,tdmReplayAktiv()?"":"Sudden Death "+Math.floor(sdSek/60)+":"+String(sdSek%60).padStart(2,"0"));
    }
    document.querySelectorAll(".scoreline .tname em").forEach(e=>{
      if(e.dataset.origHtml===undefined)e.dataset.origHtml=e.innerHTML;
      if(e.innerHTML!==e.dataset.origHtml)e.innerHTML=e.dataset.origHtml;});
    // Nicht mehr per innerHTML-Restore (Fable-Fund Runde 2): das ueberschrieb bei jedem
    // Frame die Live-Spans #clock/#phase im selben Wrapper mit dem beim allerersten
    // Aufruf zwischengespeicherten Startwert — die Uhr stand im Kampf fest. #klsuffix
    // ist ein eigenes Element nur fuer das austauschbare Schlusswort.
    // BATTLEFIELD-DOMINATION, ANZEIGE UMGEDREHT (ARENA-ZEIT-FIX, 27.09.): die grosse
    // Score-Zahl zeigte bislang Battlefields Kontrollpunkt-Punkte, weil das zunaechst nach
    // dem "neuen" Sieg-Weg aussah — tatsaechlich entscheidet kampfSieger()/dominationSieger()
    // aber ZUERST ueber Ausschaltungen (komplette Ausloeschung einer Seite) und erst danach
    // ueber das KP-Punktelimit; in einem Testspiel stand der KP-Stand bis kurz vor Schluss
    // bei 0:0, waehrend die Ausschaltungen den Ausgang laengst 4:0 entschieden hatten. Die
    // grosse Zahl zeigt jetzt fuer ALLE Kampf-Disziplinen (tdm/mini-dm/battlefield) dieselben
    // Ausschaltungen, KP.punkte wandert in die kleine #kpzeile darunter (nur fuer Battlefield
    // sichtbar). Reine Anzeige-Vertauschung: kampfSieger()/dominationSieger()/kpTick bleiben
    // unveraendert, KP.punkte entscheidet den Sieg weiterhin genauso wie vorher.
    // S1 (TDM-Broadcast-Paket, 07.10., Plan Abschnitt 4): "Punkte" war hier falsch -- die
    // Saisonwertung vergibt 2/1/0 Punkte je Spiel (battle-mode-arena-team-points.ts), nicht die
    // Ausschaltungszahl. Endstand-Banner und Ticker nennen dieselbe Groesse schon "Ausschaltungen"
    // (renderEndstand()/finish()); jetzt heisst sie ueberall gleich.
    textWenn(document.getElementById("klsuffix"),(disc==="tdm"&&tdmReplay&&tdmReplay.serie)?"Gefechte":"Ausschaltungen");
    const kpzeile=document.getElementById("kpzeile");
    if(kpzeile){
      if(KP){
        kpzeile.style.display="";
        textWenn(document.getElementById("kpscore"),KP.pod
          ?"Lebende "+Array.from({length:KP.pod.N},(_,s)=>live(s).length).join(" · ")
          :Math.round(KP.punkte[0])+" : "+Math.round(KP.punkte[1]));
      } else {
        kpzeile.style.display="none";
      }
    }
    textWenn(document.getElementById("aliveL"),String(live(0).length));
    textWenn(document.getElementById("aliveR"),String(live(1).length));
    // PUNKTE = ausgeschaltete Gegner. Bei 6 gegen 6 holt ein komplett siegreiches Team 6.
    // TDM-HUD-FIX (27.09.): `(nR-live(1).length)` zaehlte nur die GERADE Gefallenen — unter
    // Respawn fiel das nach jedem Respawn wieder auf 0 zurueck, der Score sank sichtbar.
    // finish() (s. dort) und der Serien-Export nehmen fuer TDM schon laenger korrekt die
    // Summe der Ausschaltungen UEBER DAS GANZE SPIEL (u.st.ko je Seite) — dieselbe Summe
    // jetzt auch hier, damit die Live-Anzeige waehrend des Kampfs monoton steigt statt zu
    // schwanken. Battlefield hat keinen Respawn (bleibt bei schalteAus() unveraendert eine
    // dauerhafte Ausschaltung wie Mini-DM), fuer Battlefield/Mini-DM bleibt die
    // live()-Differenz deshalb weiterhin bitgleich mit der Ausschaltungssumme. #bbug
    // uebernimmt das automatisch: aktualisiereBbug() liest #score erst, NACHDEM diese Zeile
    // geschrieben hat (Aufruf am Ende dieser Funktion). S2 (TDM-Broadcast-Paket, 07.10.): die
    // Formel steht jetzt nur noch einmal, in kampfStandText(), das auch renderKader() ruft.
    textWenn(document.getElementById("score"),kampfStandText());
    const sum=s=>{const g=U.filter(u=>u.side===s);return g.reduce((a,u)=>a+u.hp,0)/g.reduce((a,u)=>a+u.max,0);};
    document.getElementById("thpL").style.width=(sum(0)*100)+"%";
    document.getElementById("thpR").style.width=(sum(1)*100)+"%";
    renderWertungTabelle();
    renderKader();
    aktualisiereBbug();
    // s. aktualisiereTdmNotizen() weiter unten: updateHud() ist TDMs eigener Kampf-Tick
    // (stepSim ruft sie bei jedem simulierten Schritt), deshalb hier zusaetzlich zu
    // reset()/dem Play-Knopf gegated -- rein defensiv, falls `running` je auf einem
    // anderen Weg als den beiden bekannten wechselt. Fuer jede Nicht-TDM-Disziplin ist
    // der Aufruf ein No-Op (disc!=="tdm" gilt dort ohnehin schon).
    aktualisiereTdmNotizen();
  }

