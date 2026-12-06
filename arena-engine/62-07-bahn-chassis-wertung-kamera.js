  // Welche Bahn gerade gerechnet wird. Steht getrennt von `disc`, weil eine Messung eine
  // Disziplin durchrechnen kann, ohne die Ansicht umzuschalten.
  // DIE KRAFTRESERVE — der Ersatz fuer Lebenspunkte. Sie geht nicht durch Schlaege
  // verloren, sondern durch Tempo: wer schneller laeuft, als er kann, ist frueher leer,
  // und wer leer ist, faellt zurueck und kommt nicht mehr heran.
  //
  // NACHGERECHNET, NICHT GERATEN. Der Verbrauch betraegt bei vollem Tempo
  // (0,55 + 1,0^2 x 1,9) x 10 = 24,5 je Sekunde, im Windschatten 16,2. Ein Sprint dauert
  // rund elf Sekunden — voll durchgelaufen kostet er ~270, im Sog gespart ~180. Eine
  // erste Fassung gab 180 bei mittleren Werten: 91 % der Laeufer brachen ein, und ein
  // Einbruch, den fast jeder hat, ist kein Drama, sondern Grundrauschen. Bei 240 kommt
  // durch, wer spart, und geht leer, wer von vorn durchzieht. Dort soll es entschieden
  // werden.
  //
  // Je Disziplin verschiebbar: an der Wand ist der Haushalt knapper (die Steigung zieht
  // zusaetzlich), im Zeitfahren grosszuegiger, weil dort niemand Sog erben kann.
  const KRAFT_VON=(u)=>{
    const a=BA();
    // GANZE RUNDE (17.11., nur Staffel): `rundePuste.kraftMix` ist der STEHEN-Anteil am Vorrat
    // (Rest ROBUST). Ohne das Feld (jede andere Bahn) die alte Zeile, Zeichen fuer Zeichen.
    const mix=a.rundePuste?a.rundePuste.kraftMix:null;
    if(mix!=null)return Math.round((a.kraftBasis??150) + (u.STEHEN*mix+u.ROBUST*(1-mix))*(a.kraftSpanne??1.8));
    return Math.round((a.kraftBasis??150) + (u.STEHEN*0.7+u.ROBUST*0.3)*(a.kraftSpanne??1.8));
  };

  // ALLE VIER CHASSIS-TABELLEN STEHEN JETZT — hier werden ihre Rezepte einmal
  // nachgezogen (s. rezeptAus() oben): wo die Daten-Datei battle-mode.rezepte.js die
  // Disziplin fuehrt, gewinnt sie; sonst bleibt das Rezept aus der Tabelle stehen.
  //
  // DIESE ZEILE MUSS VOR DER ERSTEN LESUNG EINES REZEPTS STEHEN. Die naechste Zeile
  // (SPURT_KEYS) ist genau so eine Lesung — alle uebrigen passieren erst im Spiel.
  for(const tabelle of [ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART])rezepteNachziehen(tabelle);

  let bahnDisc="spurt";
  // KONTAKT-FLAG-GERUEST (Schritt 0, s. KONTAKT_BASIS/kontaktFlagFeld): jetzt stehen alle vier
  // Art-Tabellen. `kontakt` je Disziplin = null, nicht aufzaehlbar. window.__olyKontaktFlags
  // (Headless, vor dem Laden) ist derselbe Weg wie __olyBahnFlags/__olyBuehneFlags.
  for(const tab of [ARENA_ART,FELDSPIEL_ART,BUEHNE_ART,BAHN_ART])kontaktFlagFeld(tab);
  // KONTAKT SCHARF, SPURT KLASSISCH (17.11., Konzept Abschnitt 6.5 Punkt 3; Chris: "schubsen
  // tacklen etc bitte auch einbauen, das kann ja die rho noch mal verändern und sollte drin sein
  // fuers messen"): der Standard fuer Spurt ist jetzt {stufe:3} (Stufen 1-3, Dosis 1) statt null.
  // Damit rempeln, schubsen, verhaken sich die Laeufer im echten Spiel UND in allen Messwerkzeugen
  // (miss-alle-disziplinen, miss-star-paartreue, messe-arena-einfluss, CI-Schranke, Fingerabdruck)
  // mit Kostenmodell und Persoenlichkeit. Wirkt NUR im klassischen Spurt: Hatz und HYROX haben eigene
  // Schritte ohne Rempler-Block (stepSpurtHatz/stepSpurtHyrox), Takeshi bleibt ausgenommen (eigener
  // Pilot, Schritt 3). Das Feld bleibt nicht aufzaehlbar (kontaktFlagFeld). Rueckweg: {spurt:null}
  // ueber kontaktFlags()/__olyKontaktFlags bzw. diese Zeile auf null -> GESAMT e80babacb68c.
  BAHN_ART.spurt.kontakt=Object.freeze({stufe:3});
  try{
    const startKontakt=window.__olyKontaktFlags;
    if(startKontakt&&typeof startKontakt==="object")kontaktFlagsSetzen(startKontakt);
    const startZwang=window.__olyKontaktPersZwang;
    if(startZwang)kontaktZwangSetzen(startZwang);
  }catch{ /* ohne Fenster/Flags: Standard null */ }
  // TAKESHI-KURS (29.11., s. TK_KURS_KONSTANTE bei bauSpurt): auf dem langen Kurs liefert BA() fuer Takeshi das daraus
  // abgeleitete Rezept (laengere Strecke, mehr Fallen, eigene Route) statt BAHN_ART["takeshis-castle"]. `null` = Grundkurs und jede
  // andere Bahn -- dann ist BA() Zeichen fuer Zeichen das alte. Hier oben deklariert, weil reset() schon beim Laden BA() ruft.
  let bahnTkArt=null;
  const BA=()=>(bahnTkArt&&bahnDisc==="takeshis-castle")?bahnTkArt:(BAHN_ART[bahnDisc]||BAHN_ART.spurt);
  const istBahn=(d)=>!!BAHN_ART[d];
  const SPURT_KEYS=Object.keys(BAHN_ART.spurt.rezept);
  // POD-REZEPT (Budget-Methode im Vier-Team-Format, 02.11., docs/design/bahn-pod-vier-teams-01-11.md
  // Abschnitt 5): laeuft gerade ein Pod (`bahnPodKader` gesetzt, s. unten) und fuehrt die Bahn ein
  // `podRezept`, ersetzt es die dort genannten Sub-Skills. Im Duell (`bahnPodKader===null`) und auf
  // jeder Bahn ohne `podRezept` ist R Zeichen fuer Zeichen das alte `BA().rezept`.
  function spurtWerte(p,extra){
    const a=extra||p.a, o={};
    const R=(bahnPodKader&&BA().podRezept)?{...BA().rezept,...BA().podRezept}:BA().rezept;
    for(const k in R)o[k]=Math.round(mische({a},R[k]));
    return o;
  }

  // SIEBEN HUERDEN STATT VIER. Mit vieren war das Rennen zu elf Sekunden fast reine
  // Gerade, und die Hindernisse konnten Speed nicht die Waage halten — genau der Punkt,
  // den Chris gemacht hat: "es gibt ja Hindernisse, das heisst, wenn Lulu mehr Speed auf
  // den Geraden hat, muesste Gram die Hindernisse besser wegraeumen." Dafuer muessen sie
  // oft genug kommen, um ins Gewicht zu fallen.
  // Bahnzahl und Hindernisorte kommen jetzt aus BAHN_ART. Beide Namen bleiben als
  // Funktion stehen, damit der Motor unveraendert lesen kann.
  // N BAHNEN STATT ZWEI SEITEN (Pod-Format, 01.11., Chris' Entscheidung: Takeshi und Staffel
  // als 4-Team-Disziplin wie Mini-DM). `bahnPodKader` ist `null` im klassischen Duell SQUAD
  // gegen OPP — dann ist `bahnSeitenN()` 2 und JEDE Zeile, die davon abhaengt (BAHNEN_N,
  // Bahnvergabe in bauSpurt, Startfolge), rechnet Zeichen fuer Zeichen wie vorher. Gesetzt
  // wird es ausschliesslich von `spieleBahnPod()`/`bahnPodSonde()` (weiter unten, im
  // try/finally, danach immer wieder `null`): eine Liste von N Team-Kadern, Seite s = Team s.
  // Die Bahnzahl waechst mit der Seitenzahl (je Laeufer eine Bahn wie im Duell), damit die
  // Rempler-/Bahnwechsel-Dichte je Laeufer dieselbe bleibt.
  let bahnPodKader=null;
  // SICHTBARER POD (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md Abschnitt 6):
  // zeigt die Arena an einem Pod-Spieltag das Vier-Team-Rennen, bleibt `bahnPodKader` fuer die
  // GANZE Dauer des sichtbaren Rennens gesetzt (Bahnzahl, Gedraenge und Pod-Rezept lesen ihn auch in
  // stepSpurt/Zeichnung) — `bahnPodAnzeige` haelt dafuer, was beim naechsten reset() zurueck muss.
  // `null` im Duell und in jedem headless Lauf. Hier oben deklariert, weil reset() schon beim Laden
  // laeuft (s. bfPodAnzeigeVorgabe fuer denselben Grund).
  let bahnPodAnzeige=null, bahnPodAnzeigeVorgabe=null;
  // KOPFZAHL JE TEAM IM POD (k aus dem Spielplan-Slot), nur fuer Teams OHNE Aufstellung relevant:
  // deren Ersatzaufstellung nimmt dann die besten k statt `art.jeSeite`. `null` = wie bisher
  // (`art.jeSeite`). Mit Aufstellung zaehlt ohnehin, wen der Manager gesetzt hat.
  let bahnPodJeTeam=null;
  const bahnPodAnzeigeAktiv=()=>!!(bahnPodAnzeige&&bahnPodKader&&bahnPodKader===bahnPodAnzeige.kader);
  // Teamfarbe je Bahnseite: 0/1 exakt die bisherigen Literale der Bahn-Zeichnung, 2/3 nur im Pod
  // (dieselben zwei Farben wie im Battlefield-Pod, BF_POD_FARBEN).
  const BAHN_SEITEN_FARBEN=["#f2a03d","#45b0c9","#7BC86C","#C77DDB"];
  const bahnSeitenFarbe=(s)=>BAHN_SEITEN_FARBEN[s]||"#ddd";
  const bahnSeitenN=()=>bahnPodKader?bahnPodKader.length:2;
  const BAHNEN_N=()=>BA().bahnenFest?BA().bahnenFest*bahnSeitenN()/2:BA().jeSeite*bahnSeitenN();
  const HUERDEN_N=()=>BA().hindernisse;
  // FALLENFOLGE JE RENN-SAAT (Takeshi's Castle, B.4/B.6 des Plans): `BAHN_ART.kurse`
  // fuehrt nur Takeshi (Spurt/Staffel/Zeitfahren/Klettern haben kein `kurse`-Feld und
  // bleiben bit-identisch), also faellt HUERDEN_TYP() dort immer auf hindernisTypen[i%n]
  // zurueck — genau die Formel, die vorher an der einen Lesestelle in stepSpurt stand.
  let bahnFallenTypen=null, bahnKursName=null;
  // CHAOS AM HINDERNIS (docs/design/takeshi-chaos-tackle-plan-06-09.md, Abschnitt 8.2,
  // Schritt 1): Chaos-Faktor des gewaehlten Kurses (`kurse[].chaos`) — er multipliziert
  // die Rempler-Rate und den Gedraenge-Preis. `null` ausserhalb von Takeshi und auch
  // innerhalb, solange kein Kurs das Feld fuehrt; gelesen wird immer als
  // `(bahnKursChaos||1)`, also Faktor 1. Chris' Entscheidung 06.09.: die Intensitaet je
  // Kurs erst NACH der ersten Sichtung des Grund-Chaos einstellen — das Feld ist gebaut
  // und gemessen (0,859-0,861), aber in BAHN_ART bewusst nicht gesetzt.
  let bahnKursChaos=null;
  // Welche Fallen in diesem Rennen schon eine Gedraenge-Zeile im Ticker hatten. Reine
  // Anzeige-Buchhaltung, kein Simulationszustand.
  let bahnGedraengeGemeldet=new Set();
  // Dasselbe fuer die Staerken-/Schwaechen-Zeile an der Falle (`fallenMelden`, Chris
  // 13.09.: "man soll nen unterschied sehen ob jemand eine meistert ... oder eben
  // hinfaellt"). Ohne sie rechnet die neue Typ-Weiche zwar, ist im Ticker aber so
  // unsichtbar, wie es Rempler und Gedraenge vor der Animationsrunde waren. Schluessel
  // ist "Station|art", damit eine Falle je eine Glanz- und eine Patzer-Zeile bekommt und
  // nicht zwoelf. Reine Anzeige-Buchhaltung, kein Simulationszustand.
  let bahnKoennenGemeldet=new Set();
  const HUERDEN_TYP=(i)=>{ const T=bahnFallenTypen||BA().hindernisTypen; return T[i%T.length]; };
  let LAEUFER=[], rennFertig=[], rennT=0;
  // DIE HATZ (Format-Fundament, s. BAHN_FLAGS/baueHatz/stepSpurtHatz): `bahnHatzAktiv` ist
  // NUR waehrend eines mit BAHN_FLAGS.spurtFormat==="hatz" gebauten Spurt-Rennens true --
  // bauSpurt() setzt es bei JEDEM Aufruf neu (s. dort, Ende der Funktion), stepSpurt()/
  // zeichneSpurt() lesen es nur, um auf die Hatz-Varianten umzuschalten. `HATZ_WELLEN` ist
  // der vorab (baueHatz(), deterministisch aus derselben Saat) berechnete Wellenplan:
  // {welle, finale, ende, rausIds, revealed}. `null` ausserhalb der Hatz.
  let bahnHatzAktiv=false, HATZ_WELLEN=null;
  // HYROX-STATIONEN (Format 3, 08.11., s. docs/design/spurt-format-hyrox-stationen-08-11.md):
  // dasselbe Muster wie bahnHatzAktiv/HATZ_WELLEN direkt darueber, nur fuer das dritte
  // Spurt-Format. `bahnHyroxAktiv` nur waehrend BAHN_FLAGS.spurtFormat==="hyrox" true.
  // `HYROX_STATIONEN` ist die vorab (baueHyroxStationen(), deterministisch aus derselben
  // Saat) berechnete Stationsliste fuer die Ueberlagerungs-Zeichnung ({pos, bild, name,
  // gruppe}, dieselben sieben Positionen wie BA().hindernisse/hindernisBilder/
  // hindernisNamen) -- die eigentliche ZEITWIRKUNG steht je Laeufer in `u.hyroxZeit`
  // (s. baueHyroxStationen()). `null` ausserhalb von Hyrox.
  let bahnHyroxAktiv=false, HYROX_STATIONEN=null;
  // CLIMBING-FORMAT "CANYON" (Bau 18.11.): dasselbe Muster wie bahnHyroxAktiv -- nur waehrend eines mit
  // BAHN_FLAGS.climbingFormat==="canyon" gebauten Climbing-Rennens true. `CANYON` haelt den ganzen
  // Format-Zustand (Kletterer-Zustand je Laeufer-id, Seilschaften, Ereignisse), s. baueCanyon().
  let bahnCanyonAktiv=false, CANYON=null;
  // CLIMBING-ROUTE (30.11., docs/design/climbing-lange-route-30-11.md): true, wenn das Canyon-Rennen auf der langen Route (drei Gebiete) laeuft.
  let bahnCanyonLang=false;
  // HALLENRUNDE (Hallenrunde-PR, Design-Dokument Abschnitt 6/7.2): die Wegtabelle der
  // Hallenrunde (Quellpixel-Koordinaten + Abschnittsliste), gebaut von `baueHyroxWeg()`
  // (s. dort) -- `null` solange sie nicht existiert (Vorher-Stand/Ansicht "bahn"). Haengt
  // nicht an W/H/Seed, wird deshalb nur einmal gebaut (wie `HYROX_WEG_BAHN`, s. dort).
  let HYROX_WEG=null;
  // NAHKAMERA-ZUSTAND (Nahkamera-PR, 08.11., s. docs/design/spurt-hyrox-nahkamera-08-11.md und
  // der eigene kameraUpdate()-Zweig weiter unten): welche Station die Kamera gerade zeigt und
  // wann sie das naechste Mal neu entscheidet. Reine Anzeige, von keinem Motor-Wert gelesen --
  // zurueckgesetzt in baueHyroxStationen() wie jedes andere Hyrox-Feld, deshalb auch hier (nicht
  // erst in kameraUpdate()), damit ein zweites Rennen nicht den Schnitt-Takt des vorigen erbt.
  let hyroxCamStationIdx=-1, hyroxCamNaechsterSchnitt=0, hyroxCamGruppe=null;
  // HALLENRUNDE-NAHKAMERA (Stufe 2, Design-Dokument 8.2): `hyroxCamZiel` ist eines von
  // "technik"/"kletter"/"kraft"/"strecke" -- das Gegenstueck zu `hyroxCamStationIdx`, nur
  // fuer die 2-D-Hallenkamera (vier Ziele statt sieben Stationen). `null` ausserhalb der
  // Halle. Zurueckgesetzt wie jedes andere Hyrox-Feld in baueHyroxStationen().
  let hyroxCamZiel=null;
  // ARENA B: Namen am Kopf nur fuer die drei Ersten (Etiketten-Enge in der Totale), gesetzt von
  // zeichneHyroxRangband() einmal je Bild, gelesen in zeichneSpurt(). Leer ausserhalb der Arena.
  let hyroxNamenIds=new Set();
  // ALTERNATIV-RECHNER (Klasse A*, 01.10., docs/design/fable-ideen-bahn-30-09.md Abschnitt
  // 1.3): die SAAT des gerade gebuchten/interaktiven Rennens — gesetzt EINZIG in build()s
  // Bahn-Zweig (s. dort), NICHT von MOTOREN[bd].bau()/bahnLauf() selbst beruehrt, die ihre
  // Saat weiterhin als eigenes Funktionsargument fuehren (derselbe Vertrag wie bei
  // gebuchteSaatFuerAktuelleDisziplin: "jeder headless Mess-/Wertungspfad uebergibt seine
  // Saat explizit und liest diesen Zustand nicht"). renderEndstandBahn() liest ihn NUR nach
  // Rennende, um das soeben beendete Rennen mit identischer Aufstellung/Zufallslage fuer
  // die Alternativ-Anzeige erneut anzustossen — kein Simulationszustand, reine Anzeige-
  // Buchhaltung wie bahnFallenTypen/bahnKursChaos oben.
  let bahnAktuelleSaat=null;
  // BROADCAST-HUD DER STAFFEL: ZEIT-DELTA. Fortschritt-Zeit-Verlaufspuffer je Seite,
  // dieselbe Methode, mit der Radsport-/Zeitfahren-Uebertragungen den Rueckstand
  // in Echtzeit einblenden (Recherche-Dokument Abschnitt 4.2). Nur befuellt und
  // gelesen, wenn BA().staffel — reiner Beobachter, schreibt nie in u.pos/rennT/
  // etappenZeit/wechselKonto. {t: rennT, p: Gesamtfortschritt 0..1} je Eintrag,
  // push-only (in stepSpurt) und nur bei echtem Fortschritt, s. dort.
  let fortschrittVerlauf={0:[],1:[]};

  // WERTUNGSTABELLE — BAHN-DEFAULTS (Plan Abschnitt 3.4/4.3). Live-Motor, kein
  // Spoiler-Problem (Abschnitt 1.4): alle Felder duerfen direkt gelesen werden. KEINE
  // "Leist(ung)"-Spalte auf der Bahn (Chris' Entscheidung, 06.09.): Plaetze sind ein
  // Nullsummenspiel, anders als im Kampf/auf der Buehne, wo ein additiver Beitrag
  // existiert.
  function WERTUNG_RENNEN(art){
    const H=()=>HUERDEN_N(), hw=art.hindernisWort||"Hürde", wucht=(art.lang||{}).WUCHT||"Wucht";
    const zeilen=()=>LAEUFER.map(u=>{
      const erreicht=H().filter(h=>u.pos>=h).length;
      return {n:u.n,side:u.seite,raus:!!u.raus,eig:u.eig,u,erreicht,
        sauber:Math.max(0,erreicht-u.gestolpert-(u.durchbruch||0)),
        platz:u.fertig!=null&&!u.raus?rennFertig.filter(x=>!x.raus).indexOf(u)+1:null};
    });
    // HINDERNIS-SPALTEN NUR, WO ES WELCHE GIBT (Zeitfahren, K5): ohne sie waeren "Kurv
    // 0/0"/"Saub —"/... vier leere Spalten, die nichts mehr zeigen, seit die Kurven-
    // Huerden gestrichen sind (Abschnitt 3.1 der Recherche). `art.hindernisse` bleibt
    // fuer Spurt/Climbing/Takeshi unveraendert gesetzt, die Spalten bleiben dort also
    // bit-identisch.
    const mitHindernissen=!!(art.hindernisse&&art.hindernisse.length);
    const spalten=[
      ...(mitHindernissen?[
      {id:"hind", kopf:hw.slice(0,4), titel:hw+"n erreicht", wert:z=>z.erreicht+"/"+H().length},
      {id:"sauber",kopf:"Saub", titel:"sauber genommen", top:true, wert:z=>z.sauber||null},
      {id:"durch", kopf:wucht.slice(0,5), titel:wucht, wert:z=>z.u.durchbruch||null},
      {id:"sturz", kopf:"Sturz", wert:z=>z.u.gestolpert||null},
      // HINDERNIS-TEMPO (Chris' Fund 22.09., woertlich: "da waere es cool wenn man noch
      // sehen koennte wer zb die hindernisse am schnellsten genommen hat oder so weil das
      // ja nicht unbedingt der ist der am schnellsten gelaufen ist"). Eigene, zusaetzliche
      // Kennzahl NEBEN der Gesamtzeit (Spalte "Zeit" unten) statt an ihrer Stelle: die
      // Durchschnittszeit, die NUR an den Stationen selbst verloren geht (Kraftzug/Sturz,
      // bei Spurt/Takeshi zusaetzlich der Technik-/Wucht-Stopp `u.huerde`), nicht die Zeit
      // auf der Strecke dazwischen. `u.hindernisZeit` ist reine, additive Buchhaltung (s.
      // die drei Schreibstellen in stepSpurt oben) -- nie zurueckgelesen in tempoVon()/
      // rr()/MOTOREN[d].wert() oder bahnRangliste(), also ohne jeden Einfluss auf Eignung
      // oder Rang. `z.erreicht` (oben, live aus u.pos) ist der Nenner: ein sauber
      // genommenes Hindernis zaehlt mit 0 Sekunden Kosten mit und zieht den Schnitt damit
      // zu Recht nach unten -- genau der Fall, den Chris beschreibt, in dem ein insgesamt
      // langsamerer Laeufer an den Hindernissen selbst die beste Zeit zeigt. `bahnRealSek`
      // (derselbe Massstab wie die "Zeit"-Spalte) rechnet die Simulationssekunden in
      // Zuschauzeit um, `bahnZeitText` formatiert gleich.
      {id:"hindZeit", kopf:"Ø"+hw.slice(0,4), titel:"durchschnittliche Zeit an den "+hw.toLowerCase()+
        "n selbst (Kraftzug/Sturz"+(art.hindernisTypen?"/Technik-Stopp":"")+") — unabhängig von der reinen Laufgeschwindigkeit, niedriger ist besser",
        wert:z=>z.erreicht>0?+bahnRealSek((z.u.hindernisZeit||0)/z.erreicht).toFixed(2):null,
        fmt:v=>bahnZeitText(v)}]:[]),
      ...(art.schatten?[{id:"sog",kopf:"Sog",titel:"Anteil im Windschatten",
        wert:z=>Math.round(z.u.schattenS/Math.max(0.1,z.u.schattenS+z.u.spitzeS)*100),fmt:v=>v+"%"}]:[]),
      ...(art.tackle?[{id:"rempl",kopf:"Rempl",titel:"gerempelt / eingesteckt",
        wert:z=>(z.u.tackles||z.u.getackelt)?z.u.tackles+"/"+z.u.getackelt:null}]:[]),
      // KONTAKT (Schritt 1, Konzept 5.1): zwei verdichtete Spalten, Details im Titel. Nur bei
      // eingeschalteten Stufen; reine Anzeige aus den Zaehlern, nie Wertung.
      ...(kontaktBahnAktiv(bahnDisc)?[
        {id:"kont",kopf:"Kont",titel:"Kontakt: Versuche / Treffer (dazu: ins Leere, verzichtet, eingesteckt, ausgewichen, verhakt, Fouls)",
          wert:z=>{const k=kontaktBoxscore(z.u); return (k.versuche||k.getroffen)?k.versuche+"/"+k.treffer:null;}},
        {id:"kzeit",kopf:"±Zeit",titel:"Zeit durch Kontakt: anderen zugefügt / selbst bezahlt (Schätzung in Sekunden)",
          wert:z=>{const k=kontaktBoxscore(z.u); return (k.zeitZugefuegt||k.zeitBezahlt)?"+"+k.zeitZugefuegt.toFixed(1)+"/−"+k.zeitBezahlt.toFixed(1):null;}}]:[]),
      {id:"weit", kopf:"Weit", titel:"erreichte Strecke", top:true, wert:z=>Math.round(z.u.pos*100), fmt:v=>v+"%"},
      {id:"res",  kopf:"Pus", titel:"Puste — der disziplineigene Kraftvorrat aus STEHEN und ROBUST, NICHT die Saison-Fatigue. Wer einbricht, wird langsamer und kann sich wieder fangen.", wert:z=>z.u.leer?"leer":Math.round(z.u.reserve/Math.max(1,z.u.reserveMax)*100)+"%",
        farbe:v=>v==="leer"?"var(--crit)":null},
      // ZWISCHENZEITEN (Zeitfahren, K5): eine Spalte je Checkpoint, Diff gegen die
      // Bestzeit im Feld an genau diesem Checkpoint (Fable-Entscheidung 3, s.
      // bahnBesteZeit). Nur fuer Bahnen mit `art.zwischenzeiten` — heute nur Time-Trial.
      ...((art.zwischenzeiten||[]).map((cp,ci)=>({
        id:"zz"+ci, kopf:"ZZ"+(ci+1), titel:"Zwischenzeit bei "+Math.round(cp*100)+" % — Diff zur Bestzeit im Feld",
        // Rueckstand in ZUSCHAUsekunden (s. bahnZeitAnzeige) — derselbe Massstab wie die
        // Uhr oben und wie die Zeit-Spalte daneben.
        wert:z=>{const v=z.u.zz&&z.u.zz[ci]; if(v==null)return null;
          const best=bahnBesteZeit(ci), diff=bahnSpanneAnzeige(v-best); return Math.round(diff*100)/100;},
        fmt:v=>v<=0.005?"Bestzeit":"+"+v.toFixed(2).replace(".",",")+" s",
        farbe:v=>v<=0.005?"var(--ok)":null}))),
      {id:"zeit", kopf:"Zeit", titel:"eigene Laufzeit, in der Zeit gemessen, die man zugesehen hat",
        wert:z=>bahnZeitAnzeige(z.u)!=null&&!z.u.raus?+bahnZeitAnzeige(z.u).toFixed(1):null,
        fmt:v=>bahnZeitText(v)},
      // "Stand" zeigte auf der Bahn den ZIELEINLAUF ("Ziel 3"). Bei gestaffeltem Start ist
      // das nicht der Rang (wer frueher losfaehrt, kommt frueher an) — dort steht deshalb
      // der Rang aus bahnRangliste, dieselbe Quelle wie HUD und Endstand.
      // "NICHT IM ZIEL" STATT "LÄUFT"/"FÄHRT" NACH SPIELENDE (Broadcast-Audit Runde 2,
      // Punkt 12, 30.09.): wer bei Schlusspfiff (`done`) weder im Ziel noch ausgeschieden
      // ist, hat das Zeitlimit erreicht — die Tabelle zeigte ihn bis dahin unveraendert
      // weiter "faehrt"/"laeuft", als liefe das Rennen noch.
      {id:"stand",kopf:"Stand", wert:z=>{
        if(z.u.raus)return "raus";
        if(BA().startAbstand){
          if(z.u.fertig==null)return done?"nicht im Ziel":((z.u.startT||0)>rennT?"Rampe":"fährt");
          return "Rang "+(bahnRangliste().reihe.findIndex(x=>x.id===z.u.id)+1);
        }
        return z.platz?"Ziel "+z.platz:(done?"nicht im Ziel":"läuft");},
        farbe:v=>v==="raus"||v==="nicht im Ziel"?"var(--crit)":(v.startsWith&&(v.startsWith("Ziel")||v.startsWith("Rang")))?"var(--ok)":null},
      {id:"eig",  kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}];
    return {namen:"Läufer", zeilen, spalten,
      sortierung:(a,b)=>((bahnZeit(a.u)??99)-(bahnZeit(b.u)??99))||(b.u.pos-a.u.pos),
      fuss:mitHindernissen?("„Ø"+hw.slice(0,4)+"\" ist die Zeit an den "+hw.toLowerCase()+
        "n selbst, gemittelt über alle bisher erreichten — unabhängig von der Zeit auf der freien Strecke."):""};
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
      fuss:"„Etappe\" ist die Zeit für den eigenen Abschnitt, „Verl\" die dabei durch Übergaben verlorene Zeit. „Team\" ist die gemeinsame Zielzeit der ganzen Mannschaft (für alle sechs gleich). „Stand\" zeigt für jeden, der seine Etappe schon gelaufen ist, laufend seinen Rang unter allen bisher gelaufenen Läufern beider Teams — dieselbe Rangfolge, die am Ende im Endstand steht."};
  }

  // WELLE 2 (wertungstabelle-je-disziplin-plan-05-09.md Abschnitt 5, PM-Briefing
  // 06.09. Abschnitt 2a): Hockey unter Basketball-Woertern war Chris' konkreter Fund —
  // Reb=Abpraller, Blk=Blocks UND Torwart-Paraden GLEICHZEITIG (beide fsZuege-Ereignis
  // "block", s. loeseHockeySchuss/fsBisher), Strafminuten/Checks nirgends sichtbar, kein
  // eigenes Torwart-Feld. Liest NICHT mehr ueber fsBisher()/das Ereignisprotokoll (das
  // kennt weder "check" noch "strafe" noch Torwart-Felder, s. dortiger Kommentar), sondern
  // DIREKT an der Einheit — spoilerfrei, weil Hockey seit der Live-Migration ohnehin den
  // Live-Motor faehrt (Plan Abschnitt 1.4: "die Einheitenfelder sind kein Spoiler mehr").
  // Skater- und Torwart-Spalten stehen NEBENEINANDER in derselben Tabelle (eine Zeile pro
  // Spieler, ein fester Spaltensatz je Tabelle — anders kann der generische Renderer keine
  // Spalten je Zeile umschalten): ein Skater zeigt bei Par/GT/Fg% "—", der Torwart bei
  // Sch/Sch%/Puck/Blk/Chk/Abpr/Str "—" (die Felder bleiben bei ihm ohnehin auf 0, s.
  // Einheiten-Grundfelder Z. ~5416/5429).
  // HOCKEY-SHOOTOUT (29.11.): Live-Tabelle und Endstand. Jede Zahl aus HS.zahl (dieselben Zaehler wie der Spielerwert, gezeigt =
  // gebucht); „Imp“ ist feldspielWert (hsWert).
  function WERTUNG_HOCKEY_SHOOTOUT(){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,torwart:!!u.torwart,
      z:HS.zahl.get(u)||{},imp:feldspielWert(u,"hockey")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"rol", kopf:"Rolle", titel:"S = Schütze, T = Torwart (schießt nicht)", wert:z=>z.torwart?"T":(z.z.twSchuesse?"S/T":"S")},
        {id:"tore", kopf:"Tore", top:true, wert:z=>z.torwart?null:(z.z.tore||0)},
        {id:"sch", kopf:"Sch", titel:"Schüsse (jeder Puck ein Schuss)", wert:z=>z.torwart?null:(z.z.schuesse||null)},
        {id:"xg", kopf:"xG", top:true, titel:"Schussqualität: Summe der Torchancen gegen einen mittleren Torwart", wert:z=>z.torwart?null:(z.z.xg||null), fmt:v=>v.toFixed(1)},
        {id:"dir", kopf:"Dir", titel:"Direktschüsse (Schlagschuss vom Puck weg, Nebenweg)", wert:z=>z.torwart?null:(z.z.direkt||null)},
        {id:"par", kopf:"Par", titel:"Paraden", wert:z=>z.z.twSchuesse?(z.z.saves||0):null},
        {id:"gt", kopf:"GT", titel:"Gegentore", wert:z=>z.z.twSchuesse?(z.z.gegentore||0):null},
        {id:"fgp", kopf:"Fg%", titel:"Fangquote: Paraden / Schüsse aufs Tor", wert:z=>{ const a=(z.z.saves||0)+(z.z.gegentore||0); return a?Math.round((z.z.saves||0)/a*100):null; }, fmt:v=>v+"%"},
        {id:"imp", kopf:"Imp", titel:"Spielerwert der Buchung: Schütze ¼ Tore + ¾ xG; Torwart Basis + verhinderte Tore", wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig", kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"Shootout: jeder Schütze hat 20 s, jeder Puck ist ein Schuss und ein Tor zählt 1 (keine Distanzpunkte). „Imp“ = ¼ Tore + ¾ Schussqualität (xG); beim Torwart Basis + verhinderte Tore (¼ tatsächlich, ¾ Erwartung aus seiner Güte)."};
  }
  function WERTUNG_HOCKEY(art){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,
      u,torwart:!!u.torwart,imp:feldspielWert(u,"hockey")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"tore", kopf:"Tore", top:true, wert:z=>z.u.punkte||null},
        {id:"ass",  kopf:"Ass",  titel:"Vorlagen (erste und zweite zusammen)", wert:z=>z.u.assists||null},
        {id:"sch",  kopf:"Sch",  titel:"Schüsse aufs Tor", wert:z=>z.u.feldwuerfe||null},
        {id:"schp", kopf:"Sch%", titel:"Anteil der Schüsse, die reingingen",
          wert:z=>z.u.feldwuerfe?Math.round(z.u.feldwuerfeTreffer/z.u.feldwuerfe*100):null, fmt:v=>v+"%"},
        {id:"puck", kopf:"Puck", titel:"eroberte lose Pucks (Steals)", wert:z=>z.u.steals||null},
        {id:"blk",  kopf:"Blk",  titel:"geblockte gegnerische Schüsse (nicht die Torwart-Paraden — die stehen unter Par)",
          wert:z=>z.torwart?null:z.u.bloecke||null},
        {id:"chk",  kopf:"Chk",  titel:"Bodychecks", wert:z=>z.torwart?null:z.u.checks||null},
        // HOCKEY-ROLLEN (28.11.): die Rolle und der Spielerwert getrennt nach Offensive und Abwehr (hkWertTeile -- dieselbe
        // Rechnung, die feldspielWert bucht: O + D - Abzuege = Imp). Nur mit der Regel "rollen".
        ...(hkR?[
          {id:"rol", kopf:"Rolle", titel:"Rolle: O = Scorer, P = Playmaker, D = Defensive, T = Torwart",
            wert:z=>z.torwart?"T":((hkRolleRoh(z.u)||{}).marke||null)},
          {id:"xgv", kopf:"xGV", top:true, titel:"verhinderte erwartete Tore: um wie viel er die Torchance gegnerischer Schüsse gesenkt hat (Störung, Schusslinie, Block), auch wenn der Schuss fiel",
            wert:z=>{ const t=hkWertTeile(z.u); return t&&t.xgv>0.005?t.xgv:null; }, fmt:v=>v.toFixed(2)},
          {id:"off", kopf:"O", titel:"Offensiv-Anteil am Imp (Tore, erwartete Tore, erwartete Vorlagen, Schüsse, Abpraller)",
            wert:z=>{ const t=hkWertTeile(z.u); return t?t.off:null; }, fmt:v=>v.toFixed(1)},
          {id:"def", kopf:"D", top:true, titel:"Abwehr-Anteil am Imp (xGV, Blocks, eroberte Pucks, Checks)",
            wert:z=>{ const t=hkWertTeile(z.u); return t?t.def:null; }, fmt:v=>v.toFixed(1)}]:[]),
        // PUSTE. Zwei Spalten, weil eine nicht reicht: ohne den TIEFSTEN Stand sieht ein
        // Spieler, der einmal leer war und sich in der Drittelpause wieder gefangen hat,
        // am Ende aus wie einer, der nie an seine Grenze kam — und genau dieser Unterschied
        // ist das, was Chris sehen will („manche laufen aus und muessen kurz regenerieren,
        // manche schaffen den kompletten Spieltag").
        {id:"pus",  kopf:"Pus",  titel:"Puste am Spielende — ein disziplineigener Kraftvorrat aus AUSDAUER, NICHT die Saison-Fatigue",
          wert:z=>z.u.pusteMax?Math.round(z.u.puste/z.u.pusteMax*100):null, fmt:v=>v+"%",
          farbe:v=>v<=0?"var(--crit)":v<20?"var(--warn)":null},
        {id:"tief", kopf:"Tief", titel:"tiefster Puste-Stand des Spiels — wer hier bei 0 steht, war einmal vollständig leer",
          wert:z=>z.u.pusteMax?Math.round(z.u.pusteMin/z.u.pusteMax*100):null, fmt:v=>v+"%",
          farbe:v=>v<=0?"var(--crit)":v<20?"var(--warn)":null},
        {id:"abpr", kopf:"Abpr", titel:"gewonnene lose Pucks nach einem Abpraller", wert:z=>z.u.rebounds||null},
        {id:"str",  kopf:"Str",  titel:"Strafminuten", wert:z=>z.torwart?null:z.u.strafminuten||null},
        {id:"par",  kopf:"Par",  titel:"Paraden (nur Torwart)", wert:z=>z.torwart?(z.u.saves||null):null},
        {id:"gt",   kopf:"GT",   titel:"Gegentore (nur Torwart)", wert:z=>z.torwart?(z.u.gegentore||null):null},
        {id:"fgp",  kopf:"Fg%",  titel:"Fangquote — Paraden / (Paraden + Gegentore), nur Torwart",
          wert:z=>z.torwart&&(z.u.saves+z.u.gegentore)?Math.round(z.u.saves/(z.u.saves+z.u.gegentore)*100):null, fmt:v=>v+"%"},
        {id:"imp",  kopf:"Imp",  titel:"Kompositwert — exakt der Wert aus MOTOREN.hockey.wert() (feldspielWert), beim Torwart über GSAA",
          wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„Blk\" zählt nur echte Schussblocks von Feldspielern, nicht die Torwart-Paraden — die stehen unter „Par\". „Abpr\" ist ein gewonnener loser Puck nach einem Abpraller, „Puck\" ein direkt erobert. Der Torwart zeigt statt der Feldspieler-Spalten „Par\"/„GT\"/„Fg%\" — seine Fangquote gegen die eigene Liga. „Imp\" ist derselbe Wert, den auch die Rangtreue-Messung benutzt."
        +(hkR?" „Rolle\": O Scorer, P Playmaker, D Defensive, T Torwart. „O\" und „D\" teilen den Imp in Offensive und Abwehr (Strafen und Puckverluste gehen ab); „xGV\" sind die verhinderten erwarteten Tore — jede Störung, jede Schusslinie und jede Block-Chance zählt leise mit, auch wenn der Schuss fällt.":"")};
  }

  // WELLE 2, Footballs zweiter Fund: nach 76 Spielsekunden war die Tabelle bis auf den
  // Touchdown-Scorer leer, weil `fsBisher()`/der generische Feldspiel-Default weder Yards
  // noch Sacks noch Interceptions/Fumble-Recoveries kennt — die liegen alle NUR direkt an
  // der Einheit (`passYards/laufYards/fangYards/bloecke/steals/verluste`, s.
  // vollziehFootballErgebnis). „Kompl\" ist football-eigen dasselbe Feld `assists`, das bei
  // Hockey/Basketball Vorlagen zaehlt — hier zaehlt es Completions (s. Z. 6811).
  // TACKLE-ZAEHLER JETZT DA (Opus-Plan 10.09. Abschnitt 5.4) — der frueher hier stehende
  // Vorbehalt ("KEIN eigener Tackle-Zaehler ... der Motor hat keine einzige
  // Play-Auswertung, die einem Verteidiger einen Tackle fuer sich gutschreibt") ist
  // eingeloest: vollziehFootballErgebnis bucht in den Zweigen "lauf"/"komplett" den
  // ohnehin gezogenen `erg.verteidiger` als Solo-Tackle auf `u.checks`. „Tkl" ist damit
  // die zweite echte Verteidiger-Zahl neben „Int/Rec" und die Standardzeile, die jeder
  // NFL-Boxscore fuehrt.
  function WERTUNG_FOOTBALL(art){
    const zeilen=()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,
      u,imp:feldspielWert(u,"football")}));
    return {namen:"Spieler", zeilen, sortierung:(a,b)=>b.imp-a.imp,
      spalten:[
        {id:"pkt",   kopf:"Pkt",   top:true, titel:"Touchdown-Punkte (6 je TD)", wert:z=>z.u.punkte||null},
        {id:"passy", kopf:"PassY", titel:"Passyards (Sack-Yards eingerechnet)", wert:z=>z.u.passYards||null},
        {id:"laufy", kopf:"LaufY", titel:"Laufyards", wert:z=>z.u.laufYards||null},
        {id:"fangy", kopf:"FangY", titel:"Fangyards", wert:z=>z.u.fangYards||null},
        {id:"kompl", kopf:"Kompl", titel:"angekommene Pässe (Completions)", wert:z=>z.u.assists||null},
        {id:"tkl",   kopf:"Tkl",   titel:"Tackles — der Verteidiger, der den Lauf bzw. den gefangenen Pass gestellt hat", wert:z=>z.u.checks||null},
        {id:"sack",  kopf:"Sack",  titel:"Sacks (als Verteidiger)", wert:z=>z.u.bloecke||null},
        {id:"intr",  kopf:"Int/Rec", titel:"Interceptions + Fumble-Recoveries (als Verteidiger)", wert:z=>z.u.steals||null},
        {id:"to",    kopf:"TO",    titel:"eigene Turnover — Fumbles verloren oder Interception geworfen", wert:z=>z.u.verluste||null},
        // NFL-RUNDE (15.11., s. FB_NFL): die vier neuen Kanaele sichtbar machen.
        {id:"blkw",  kopf:"BlkW",  titel:"gewonnene Blocks in den Linien-Duellen (Pass Block / Run Block Win, ESPN-Definition)", wert:z=>z.u.fbBlockSiege||null},
        {id:"druck", kopf:"Druck", titel:"gewonnene Linien-Duelle als Verteidiger (Pass Rush Win / Run Stop Win)", wert:z=>z.u.fbDruck||null},
        {id:"stop",  kopf:"Stop",  titel:"Run Stops — Tackle bei hoechstens 2 Yards Raumgewinn", wert:z=>z.u.fbStops||null},
        {id:"mt",    kopf:"MT",    titel:"verpasste erste Tackles (als Verteidiger)", wert:z=>z.u.fbVerpasst||null},
        {id:"konv",  kopf:"3./4.", titel:"Money Downs: verwandelte (Angriff) bzw. verhinderte (Abwehr) 3./4. Versuche", wert:z=>z.u.fbKonv||null},
        {id:"pd",    kopf:"PD",    titel:"verteidigte Pässe (Deckungsspieler bei unvollständigem Pass)", wert:z=>z.u.fbPD||null},
        {id:"imp",   kopf:"Imp",   titel:"Kompositwert — exakt der Wert aus MOTOREN.football.wert() (feldspielWert, Fantasy-Scoring)",
          wert:z=>z.imp||null, fmt:v=>v.toFixed(1)},
        {id:"eig",   kopf:"Eig",   wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:"„PassY\" enthält die verlorenen Yards eines Sacks. „Kompl\" zählt angekommene Pässe. „Tkl\" ist der Solo-Tackle: der Verteidiger, der den Lauf oder den gefangenen Pass gestellt hat — Sacks stehen eigens unter „Sack\", Interceptions und eroberte Fumbles unter „Int/Rec\". „BlkW\"/„Druck\" sind die Linien-Duelle jedes Snaps (Block gegen Pass Rush bzw. Run Stop), „Stop\" ein Tackle bei höchstens 2 Yards, „MT\" ein verpasster Tackle, „3./4.\" ein verwandelter bzw. verhinderter Money Down. „Imp\" ist derselbe Wert, den auch die Rangtreue-Messung benutzt."};
  }

  // RENNPLAN-ANSAGE, Bedienzustand: welcher EIGENE Laeufer gerade fuer eine Ansage
  // ausgewaehlt ist (u.id) — oder null. Reine Anzeigegroesse: die Simulation liest sie
  // nirgends, ein Rennen ohne Eingriff laeuft damit Tick fuer Tick wie vorher.
  let bahnWahl=null;

  // ZEITFAHREN-FOKUS, Bedienzustand (Recherche zeitfahren-06-09.md Abschnitt 4.3): welcher
  // Laeufer (u.id, beide Seiten) gerade die Einzelkamera traegt — oder null (Feldansicht).
  // Getrennt von `bahnWahl` (Rennplan-Ansage, nur eigene Laeufer): hier geht es ums
  // ZUSCHAUEN, nicht ums Eingreifen, deshalb sind beide Seiten waehlbar. Reine
  // Anzeigegroesse wie `bahnWahl` — die Simulation liest sie nirgends.
  let bahnFokus=null;
  // AUTOMATISCHES DURCHSCHALTEN wie eine TV-Uebertragung (Fable-Entscheidung 4, Recherche
  // Abschnitt 6 Frage 4): Standard ist AN, sobald ein Zeitfahren startet — sobald der
  // fokussierte Laeufer im Ziel ist, springt die Kamera zum naechsten, der noch unterwegs
  // ist (Startreihenfolge). Ein Klick auf einen Laeufer (Roster-Leiste, ◀/▶) schaltet auf
  // manuell um; der "Auto"-Knopf nimmt es wieder auf.
  let bahnFokusAuto=true;

  // ===================================================================================
  // KAMERA. Chris: "man kann ja auch raus zoomen oder rein zoomen und dann die ganze
  // strecke sehen ... die spieler werden in eine lane geforced wo man mehr miteinander
  // interagieren muss". Bahnwechsel, Windschatten und Rempler GIBT es schon (oben) —
  // was fehlte, war, sie zu SEHEN: bisher stand jeder Laeufer, egal wie eng das Feld
  // beieinander lag, ueber die volle Canvasbreite verteilt, weil die Position 0..1 immer
  // stur auf die volle Breite gestreckt wurde. Ein enges Feld sah dann aus wie ein weites.
  //
  // Die Kamera folgt stattdessen dem, was gerade zaehlt: dem Feld der noch Laufenden.
  // Eng beieinander (Start, Verfolgung im Windschatten) -> nah heran, man sieht Rempler
  // und Spurwechsel im Detail. Auseinandergezogen (nach einem Ausreisser) -> weiter weg,
  // man sieht die ganze Strecke wieder. Kein Regler, keine Handarbeit: die Zoomstufe IST
  // die Distanz zwischen Erstem und Letztem, mit etwas Polster vor und hinter dem Feld,
  // damit das naechste Hindernis schon ins Bild ragt statt ueberraschend aufzutauchen.
  let cam={zoom:1,cx:0.5};
  // ZEITFAHREN-SEITENANSICHT (16.11., Task #155): nur wenn zfSeite() wahr ist (Zeitfahren MIT sichtbarer
  // Kulisse), bekommt die Strecke links einen breiteren Rand (Startrampe mit Warteschlange) und rechts
  // einen Zielraum fuer die Eingelaufenen. Jede andere Bahn und jedes Zeitfahren ohne Kulisse
  // (Headless-Runner) bleibt bei 80/90 px, also Zeichen fuer Zeichen wie vorher.
  const ZF_RAND_L=190, ZF_RAND_R=140;
  const camRandL=()=>zfSeite()?ZF_RAND_L:80;
  const camStrecke=()=>W-(zfSeite()?ZF_RAND_L+ZF_RAND_R:170);
  function camView(){
    const strecke=camStrecke(), viewW=strecke/cam.zoom;
    const links=Math.max(0,Math.min(strecke-viewW,cam.cx*strecke-viewW/2));
    return {strecke,viewW,links};
  }
  // posFrac: Rennposition 0..1 -> Bildschirm-X unter der aktuellen Kamera.
  const camX=(posFrac)=>{const v=camView();return camRandL()+(posFrac*v.strecke-v.links)*cam.zoom;};

  // ===================== DIE WAND (Climbing-Neubau PR 1, 24.09.) =====================
  // Chris, 22.09., woertlich: "climbing ist total falsch geworden, das ist ja n
  // hindernislauf soll aber echtes indoor klettern darstellen". Diese PR haengt kein neues
  // Rezept und keine neue Wertung an -- rein die BILDSCHIRM-ABBILDUNG dreht sich um 90 Grad,
  // exakt wie `laeuferXY()`s bestehende istOval()/istRoute()-Zweige es fuer Staffel/Takeshi
  // schon vormachen (s. docs/design/climbing-neukonzept-22-09.md Abschnitt 5.2 und
  // docs/design/climbing-opus-gegencheck-24-09.md Abschnitt 3.6/5). `u.pos` bleibt 0..1
  // entlang der Route, `cam.zoom`/`cam.cx` bleiben dieselben zwei Zahlen, die kameraUpdate()
  // schon fuer JEDE gerade Bahn pflegt (die Zoom-Formel dort haengt nur an posFrac-Minima/
  // -Maxima, nie an einer Bildachse) -- camY() ist wortwoertlich camX(), nur mit H statt W
  // und gespiegelt (0 = Wandfuss = UNTEN im Bild, 1 = Top-out = OBEN im Bild, weil Klettern
  // nach oben geht, Bildschirm-Y aber nach unten waechst).
  // QA 16.11. (Fix-Paket C): H-170 setzte das Top-out bei y=80 -- der Fuehrende samt Namensschild
  // (~25px darueber) verschwand unter dem Spiel-Anzeige-Balken (Unterkante ~69px). 34px weniger
  // Wandhoehe schieben Top-out nach y=114; Wandfuss (H-90) bleibt. Reine Abbildung auf den
  // Bildschirm, u.pos (0..1) und Wertung unberuehrt.
  const camHoehe=()=>H-204;
  function camViewV(){
    const hoehe=camHoehe(), viewH=hoehe/cam.zoom;
    const oben=Math.max(0,Math.min(hoehe-viewH,cam.cx*hoehe-viewH/2));
    return {hoehe,viewH,oben};
  }
  // posFrac: Kletterhoehe 0..1 -> Bildschirm-Y unter der aktuellen Kamera.
  const camY=(posFrac)=>{const v=camViewV(); return (H-90)-((posFrac*v.hoehe-v.oben)*cam.zoom);};
  // istWand(): dieselbe Weiche wie istOval()/istRoute() (naechste Zeilen), nur auf das
  // bestehende, seit 14.09. rein deskriptive `BAHN_ART.climbing.climbing`-Feld gegated --
  // kein neues Feld noetig, jede andere Bahn liest hier `undefined`.
  const istWand=()=>!!BA().climbing;
  // Zwoelf Routen nebeneinander statt zwoelf Bahnen uebereinander: dieselbe Idee wie
  // bahnY(b) (naechste Definitionen unten), nur quer -- Route b liegt bei ihrem eigenen
  // Bildschirm-X, ueber die volle Breite verteilt.
  const wandX=(b)=>{const links=W*0.12,rechts=W*0.90; return links+(rechts-links)*((b+0.5)/BAHNEN_N());};

  // ===================== DIE ROUTE DURCH MIDORIYAMA =====================
  // Chris am 06.09.: "bei takeshi haette ich mir so eine fortlaufende route gewuenscht
  // die nicht so arena maessig aussieht sondern so schlamm, dann irgendwelche hindernisse
  // wo man drueber balancieren muss bis zum schloss" — und dazu: "das soll nicht alles
  // Schlamm sein! ... forsche nach was Takeshi's Castle als Serie immer so geboten hat".
  // Recherche und Entwurf: docs/design/takeshi-schlammroute-plan-06-09.md.
  //
  // DIE SIMULATION BLEIBT EINDIMENSIONAL. `u.pos` ist weiter 0..1, `u.bahnZ` weiter die
  // Spur — es aendert sich einzig die ABBILDUNG auf den Bildschirm: statt `x = pos *
  // Breite` liegt der Laeufer auf einer Catmull-Rom-Kurve durch die Wegpunkte in
  // `BAHN_ART.route`, quer dazu versetzt nach seiner Spur. Deshalb ist die ganze Route
  // rho-neutral, bevor man sie misst: kein Leser von camX/bahnY sitzt in stepSpurt.
  //
  // Die Tabelle wird je (W, H, route) einmal gebaut und nach Bogenlaenge parametrisiert,
  // damit `s` gleichmaessig ueber die Strecke laeuft und nicht ueber den Kurvenparameter
  // (sonst waeren die Laeufer in engen Kurven langsamer als auf den Geraden).
  let routeCache=null;
  // WALDCACHE (Task #9, Takeshi-Performance-Diagnose, 13.10.): die Waldpunkte unten
  // (bodenTakeshiRoute) haengen AUSSCHLIESSLICH an `R`(=routeTabelle()) und `breite` ab —
  // beide sind je Rennen fest, wie `routeCache` selbst. Vorher wurde die 130-Punkte-
  // Kandidatenliste MIT ihren je bis zu 260 `nahe()`-Abstandsmessungen (O(130*|R.pts|))
  // bei JEDEM draw()-Aufruf (also jedem Frame, nicht nur jedem Tick) komplett neu
  // berechnet, obwohl das Ergebnis zwischen zwei Frames nie wechselt. CPU-Profil (s.
  // docs/design/takeshi-performance-diagnose-13-10.md) wies `nahe()` als teuersten
  // Einzelposten im Takeshi-Draw aus. Gleiches Cache-Muster wie `routeCache`: gueltig
  // nur solange dieselbe Routen-Tabelle (`R`) UND dieselbe `breite` gelten.
  let waldCache=null;
  function routeTabelle(){
    const A=BA(); if(!A.route)return null;
    if(routeCache&&routeCache.W===W&&routeCache.H===H&&routeCache.src===A.route)return routeCache;
    const P=A.route.map(([fx,fy])=>({x:fx*W,y:fy*H}));
    const at=(i)=>P[Math.max(0,Math.min(P.length-1,i))];
    const pts=[];
    for(let i=0;i<P.length-1;i++){
      const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2);
      for(let k=0;k<24;k++){const t=k/24,t2=t*t,t3=t2*t;
        pts.push({x:0.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),
                  y:0.5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)});}
    }
    pts.push(P[P.length-1]);
    const cum=[0]; for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
    routeCache={W,H,src:A.route,pts,cum,len:cum[cum.length-1]}; return routeCache;
  }
  // s (Bogenlaenge 0..1) -> Weltpunkt, Tangente (tx,ty), Normale (nx,ny) -- IN EINER
  // Stuetzpunkt-/Bogenlaengen-Tabelle `R` ({pts,cum,len}). Herausgeloest aus `routeXY()`
  // (Hallenrunde-PR, Design-Dokument 7.2), damit die Hallenrunde (`hallenXY()`, s. dort)
  // dieselbe Bogenlaengen-Suche wiederverwendet statt einer zweiten, potenziell
  // abweichenden Kopie. Fuer Takeshi bitgleich, denn `routeXY(s)===tabelleXY(routeTabelle(),s)`
  // ist wortwoertlich derselbe Funktionskoerper. Binaersuche, ~8 Schritte bei 265 Stuetzpunkten.
  function tabelleXY(R,s){
    const d=Math.max(0,Math.min(1,s))*R.len;
    let lo=0,hi=R.cum.length-1; while(hi-lo>1){const m=(lo+hi)>>1; if(R.cum[m]<=d)lo=m; else hi=m;}
    const a=R.pts[lo], b=R.pts[hi], seg=(R.cum[hi]-R.cum[lo])||1, t=(d-R.cum[lo])/seg;
    let tx=b.x-a.x, ty=b.y-a.y; const l=Math.hypot(tx,ty)||1; tx/=l; ty/=l;
    return {x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t, tx,ty, nx:-ty, ny:tx};
  }
  function routeXY(s){ return tabelleXY(routeTabelle(),s); }
  // EINE Weiche fuer den ganzen Zeichenpfad. Der Prototyp hatte hier zwei (bodenSpurt
  // wich nur bei geladener Kachel aus, laeuferXY bei jedem `route`-Feld) — fehlte die
  // Kachel, stuenden die Laeufer auf der Route und der Boden zeigte die alte Bahn.
  // bodenTakeshiRoute hat fuer jede Kachel eine Farbfassung (M(name,farbe)) und braucht
  // die Bahn als Rueckfall nicht.
  const istRoute=()=>!!BA().route;
  // HYROX-HALLE (Hallenrunde-PR, Design-Dokument Abschnitt 7.1): dieselbe Weiche-Idee wie
  // istRoute()/istWand() -- wahr nur in einem aktiven Hyrox-Rennen MIT gebauter Wegtabelle
  // (HYROX_WEG, s. baueHyroxWeg()) UND solange die QA-Ansicht nicht ausdruecklich auf die
  // alte gerade Bahn zurueckgeschaltet ist (BAHN_FLAGS.hyroxAnsicht==="bahn", nur fuer
  // Vorher-/Nachher-Screenshots). Bleibt in Stufe 1 (dieser Commit) IMMER false, weil
  // HYROX_WEG erst mit der Hallenrunde gebaut wird -- der Fahrplan laeuft bis dahin auf der
  // 1-D-Fassung (HYROX_WEG_BAHN, s. baueHyroxStationen()).
  const istHyroxHalle=()=>bahnHyroxAktiv&&!!HYROX_WEG&&BAHN_FLAGS.hyroxAnsicht!=="bahn";
  let camR={x:W/2,y:H/2};                       // Kameramitte in WELTkoordinaten (nur Route)
  const weltZuSchirm=(wx,wy)=>({x:(wx-camR.x)*cam.zoom+W/2, y:(wy-camR.y)*cam.zoom+H/2});
