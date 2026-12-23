  // ===================== OVAL DER STAFFEL =====================
  // Chris (06.09.), woertlich: "staffel findet in einem groesseren oval statt! und
  // die uebergabe ist IMMER an der ziel linie also nach einer gesamten runde ...
  // aber auf jeden fall OVAL und man sieht dann immer nur die aktuellen spieler
  // und die kommenden warten dann an der ziellinie". Recherche und Herleitung:
  // docs/design/staffel-oval-broadcast-hud-recherche-06-09.md, Abschnitt 2.
  //
  // DIE SIMULATION BLEIBT EINDIMENSIONAL, GENAU WIE BEI DER TAKESHI-ROUTE OBEN.
  // `u.pos` ist weiter 0..1 ueber das GANZE Rennen, `beinVon`/`beinBis` bleiben
  // 1/n-Abschnitte, der Wechsel- und der Zielcheck (weiter unten in stepSpurt)
  // lesen unveraendert `u.beinBis<1`/`u.pos>=1`. Es aendert sich einzig die
  // ABBILDUNG auf den Bildschirm: `laufAnteil(u)` — die Groesse, auf der Tempo,
  // Kurve und Ermuedung ohnehin schon rechnen (s. dort) — wird zum Winkel auf
  // einer Ellipse statt zu camX(u.pos). Weil `laufAnteil` bei JEDEM Beinwechsel
  // wieder bei 0 beginnt (u.pos===u.beinVon), ist jede Runde ein voller Umlauf,
  // und die Uebergabe liegt immer am selben Punkt — der Ziellinie, Winkel -90°.
  // Kein Leser von `laufAnteil`/`u.pos` sitzt hier: reine Zeichenfunktion, exakt
  // wie `ovalXY()` im Recherche-Dokument Abschnitt 2.3 vorschlaegt.
  //
  // ===== UEBERARBEITUNG 13.09. — Chris, woertlich, nach dem ersten Live-Rennen: =====
  // "da war ja das alte oval deutlich huebscher was wir hatten, bitte anpassen das sieht
  // haesslich aus ... das oval muss groesser werden damit nicht staendig ueberrundet wird!"
  //
  // WAS AM ALTEN BILD FALSCH WAR, an einem echten Stadion nachgesehen (Quellen unten):
  //
  //  1. EINE ELLIPSE IST KEINE LAUFBAHN. Eine 400-m-Bahn ist eine STADIONFORM: zwei
  //     Geraden von je 84,39 m und zwei HALBKREISE (Innenradius 36,5 m) — nicht eine
  //     durchgehend gekruemmte Ellipse. Das Auge kennt den Unterschied sofort; der alte
  //     Ring las sich als Reifen, nicht als Bahn. Quelle: World Athletics, Track and
  //     Field Facilities Manual 2019, "400 Metre Standard Track, Marking Plan", und
  //     dimensions.com/element/track-and-field-400m-running-track (Gesamtmass 176,91 m x
  //     92,52 m, Gerade 84,39 m, Innenradius 36,5 m, Bahnbreite 1,22 m).
  //
  //  2. DIE BAHNEN LIEFEN INEINANDER. Der alte Code zog alle Bahngrenzen als konzentrische
  //     Ellipsen mit DEMSELBEN OVAL_RX und nur verschiedenem Radius in y. Das ist keine
  //     Parallelkurve: an den beiden Scheiteln links und rechts (3 und 9 Uhr) fiel der
  //     Bahnabstand auf NULL, die Linien klebten dort aufeinander und faecherten oben und
  //     unten wieder auf. Auf dem Vorher-Bild ist genau das der haessliche Teil. Bei der
  //     Stadionform ist der Parallelversatz dagegen trivial und exakt: eine Stadionform um
  //     d nach aussen versetzt ist wieder eine Stadionform mit gleicher Geradenlaenge und
  //     Radius r+d. Der Bahnabstand ist damit ueberall gleich — wie auf einer echten Bahn.
  //
  //  3. DAS SEITENVERHAELTNIS. Alt: RX/RY = 478/141 = 3,4:1. Eine echte Bahn ist
  //     176,91/92,52 = 1,91:1. Ein Bild mit 3,4:1 ist keine Bahn von oben, das ist eine
  //     plattgedrueckte Bahn. 1,91:1 passt bei 1240x470 aber nicht hinein (die Bahn waere
  //     nur 650 px breit und liesse links und rechts die halbe Leinwand leer).
  //     AUFLOESUNG, UND ZWAR DIE REALISTISCHE: eine Uebertragung zeigt die Bahn NIE
  //     unverzerrt von senkrecht oben, sondern von einer erhoehten Kamera — und die
  //     staucht die Tiefenachse. Wir zeichnen deshalb die ECHTEN Proportionen und stauchen
  //     y um OVAL_STAUCH=0,57, was einem Kamerawinkel von rund 35 Grad entspricht
  //     (sin 35 Grad = 0,57). Das ist dieselbe Verkuerzung, die man auf jedem
  //     Stadion-Weitwinkel sieht, statt einer frei erfundenen Ellipse.
  //
  //  4. FARBE. #8a4a32 ist ein stumpfes Braun. Wettkampfbahnen sind Ziegelrot (Mondo,
  //     Tokio 2020 und alle Spiele davor; Paris 2024 erstmals Violett — s.
  //     olympics.com/en/news/paris-2024-olympic-paralympic-athletics-mondo-purple-track).
  //     Wir bleiben beim klassischen Ziegelrot, aber gesaettigt statt schlammig, mit
  //     hellerem Randstein (der weisse Innenbord ist auf jedem Bild das Erste, was die
  //     Bahn vom Innenraum trennt) und einem dunkleren Innenfeld.
  //
  //  5. KEINE MARKIERUNGEN. Eine echte Staffelbahn traegt an jeder Wechselzone
  //     Dreiecke in der Bahnmitte (30-m-Zone seit 2018, World Athletics). Die zeichnen wir
  //     jetzt — sie sagen dem Zuschauer ausserdem, WO der naechste Wechsel faellt.
  //
  // WIEVIEL GROESSER: halbe Breite von 478 auf 560 px (Bahn 1120 statt 957 px breit), die
  // Hoehe ist durch das Broadcast-HUD oben (#bahnHud, top:15% = y 70..116) und den
  // Leinwandrand unten gedeckelt — mehr als +-167 px um die Mitte geht nicht, ohne unter
  // das HUD zu laufen. Der spuerbare Gewinn kommt darum aus der Breite UND daraus, dass
  // die Laeufer nicht mehr sechsmal, sondern dreimal herumlaufen (s. OVAL_RUNDEN unten).
  //
  // Reine Zeichengeometrie: keine dieser Konstanten wird von tempoVon()/stepSpurt()/
  // MOTOREN.staffel.wert() gelesen. Rangtreue bit-identisch, s. PR-Beschreibung.
  const OVAL_CX=W/2, OVAL_CY=H*0.615;
  const OVAL_STAUCH=0.57;                      // Kameraverkuerzung der Tiefenachse, s. Punkt 3
  const OVAL_HL=263;                           // halbe Geradenlaenge (= 84,39 m massstaeblich)
  const OVAL_R_AUSSEN=288;                     // Aussenradius der Kurve (= 92,52/2 m), 263/288 = 0,913 wie real
  const OVAL_BAHN_ABSTAND=26;                  // Bahnbreite in Zeichen-Einheiten, s. Kommentar an OVAL_BAHNEN
  // WIEVIELE BAHNEN GEZEICHNET WERDEN. Mechanisch laufen genau zwei Mannschaften
  // (`bahnenFest:2`, BAHNEN_N()===2) — eine Bahn, auf der nur zwei Spuren liegen, sieht
  // aber nicht aus wie ein Stadion, sondern wie eine Radrennbahn. Ein echter Wettkampf
  // hat acht. Wir zeichnen SECHS und setzen die beiden Mannschaften auf die Spuren 2 und 3
  // (nebeneinander, mittig) — rein praesentational, `u.bahnZ` bleibt 0/1 und wird beim
  // Zeichnen nur verschoben. Die echte Bahnbreite (1,22 m von 46,26 m Aussenradius, also
  // 2,6 % davon) waere bei unserem Massstab 7,7 px und die beiden Laeufer damit auf den
  // Geraden nur 4 px auseinander — unter 32-px-Figuren unsichtbar. 26 px ueberzeichnet die
  // Bahnbreite bewusst um gut das Dreifache, damit die zwei Mannschaften trennbar bleiben;
  // das ist dieselbe Lesbarkeits-Ueberzeichnung wie bei den Spielfeldlinien im Feldspiel.
  const OVAL_BAHNEN=6;
  const OVAL_SPUR0=2;                          // auf welche gezeichnete Spur Mannschaft 0 gelegt wird
  const istOval=()=>!!BA().staffel;
  // WIE VIELE RUNDEN DAS GANZE RENNEN LANG SIND — der eigentliche Fund hinter Chris'
  // "damit nicht staendig ueberrundet wird" und "man weiss gar nicht wer fuehrt".
  //
  // ALT: `laufAnteil(u)` wurde zum Winkel. Das ist der Fortschritt IM EIGENEN ABSCHNITT und
  // faengt bei JEDEM Wechsel wieder bei 0 an — jedes Bein war damit eine volle Runde, das
  // Rennen sechs. Der Fehler daran ist nicht die Rundenzahl, sondern dass die Bildposition
  // dann NICHT MEHR SAGT, WER FUEHRT: uebergibt Mannschaft A an der Ziellinie, waehrend B
  // noch bei 90 % ihres Beins steht, springt A auf 0 Grad zurueck und steht sichtbar HINTER
  // B — obwohl A fuehrt. Weil die Uebergabe genau auf der Ziellinie liegt, passiert das bei
  // JEDEM Wechsel. Das ist das "staendige Ueberrunden", und es ist kein Ueberrunden,
  // sondern ein Anzeigefehler.
  //
  // NEU: der Winkel kommt aus dem GESAMTfortschritt `u.pos` (0..1 ueber das ganze Rennen),
  // mal OVAL_RUNDEN. Damit ist die Winkelreihenfolge beider Mannschaften ueber das ganze
  // Rennen dieselbe wie die Rennreihenfolge, solange der Rueckstand kleiner als eine Runde
  // ist — bei drei Runden also kleiner als ein Drittel des Rennens (rund 60 reale
  // Sekunden). Gemessener Zielabstand im Median: 1,05 Sim-s von 10,5, also ein Zehntel
  // davon. WER VORNE LAEUFT, FUEHRT — ab jetzt immer.
  //
  // WARUM DREI UND NICHT EINE: sechs Beine zu je einer halben Runde sind 6 x 200 m = 1200 m,
  // also die Staffel-Variante, die es wirklich gibt (4x200 m steht im Regelwerk von World
  // Athletics, en.wikipedia.org/wiki/4_%C3%97_200_metres_relay). Eine einzige Runde
  // (6 x 66 m) waere zwar noch eindeutiger, wuerde die Figuren aber auf ein Drittel des
  // bisherigen Tempos bremsen — und "sehr sehr statisch" ist genau der andere Punkt auf
  // Chris' Liste. Drei Runden halten rund 36 px/s Bildtempo (vorher 70, bei einer Runde
  // waeren es 12) und legen die Wechsel abwechselnd auf die Ziellinie (Beine 0/2/4) und auf
  // die Gegengerade (Beine 1/3/5) — zwei feste Wechselzonen, wie auf einer echten Bahn.
  //
  // UEBERHOLT 17.11. (Chris, woertlich: "bei staffel laufen die spieler auch immer nur eine halbe
  // runde das ist falsch, sondern jeder laeuft eine ganze runde!"): JEDES BEIN IST JETZT EINE GANZE
  // RUNDE (4x400-m-Muster), die Uebergabe liegt immer an der Ziellinie. Zweiter Befund dabei: die
  // Rundenzahl kam aus `BA().jeSeite` (immer 6) statt aus der echten Beinzahl -- bei k=4 (Pod/Liga)
  // waren die Beine damit 0,75 Runden lang, und die Wartenden standen ueber drei Kurvenpunkte verteilt.
  // Jetzt zaehlt `u.beineGesamt` (die echte Beinzahl der Seite, s. bauSpurt). Reine Anzeige: u.pos,
  // die Etappenzeiten und die Wertung lesen nichts davon.
  const OVAL_BEINE_JE_RUNDE=1;
  const OVAL_RUNDEN=(u)=>Math.max(1,((u&&u.beineGesamt)||BA().jeSeite||6)/OVAL_BEINE_JE_RUNDE);
  // Wie weit ist diese Mannschaft auf dem Oval — in Runden, ab der Ziellinie im
  // Uhrzeigersinn. Ganze Zahl = Ziellinie (oben, Mitte der Zielgeraden), x,5 = Gegengerade.
  const ovalAnteil=(u)=>u.pos*OVAL_RUNDEN(u);
  // EIN PUNKT AUF DER STADIONFORM. `anteil` 0..1 ist der Bruchteil EINER Runde ab der
  // Ziellinie (oben Mitte) im Uhrzeigersinn, `r` der Kurvenradius dieser Spur (vor der
  // Stauchung). Bogenlaengen-treu parametrisiert, damit ein Laeufer auf der Geraden und in
  // der Kurve dasselbe Tempo zeigt: Umfang = 4*HL + 2*PI*r, davon 4*HL auf den beiden
  // Geraden. Reihenfolge ab der Ziellinie: halbe Zielgerade nach rechts, Rechtskurve,
  // ganze Gegengerade nach links, Linkskurve, halbe Zielgerade zurueck zur Mitte.
  function bahnPunkt(anteil,r){
    const U=4*OVAL_HL+2*Math.PI*r;
    let s=(((anteil%1)+1)%1)*U;
    const ry=(dy)=>OVAL_CY+dy*OVAL_STAUCH;
    if(s<OVAL_HL)                 return {x:OVAL_CX+s, y:ry(-r)};
    s-=OVAL_HL;
    if(s<Math.PI*r){ const w=-Math.PI/2+s/r;
      return {x:OVAL_CX+OVAL_HL+Math.cos(w)*r, y:ry(Math.sin(w)*r)}; }
    s-=Math.PI*r;
    if(s<2*OVAL_HL)               return {x:OVAL_CX+OVAL_HL-s, y:ry(r)};
    s-=2*OVAL_HL;
    if(s<Math.PI*r){ const w=Math.PI/2+s/r;
      return {x:OVAL_CX-OVAL_HL+Math.cos(w)*r, y:ry(Math.sin(w)*r)}; }
    s-=Math.PI*r;
    return {x:OVAL_CX-OVAL_HL+s, y:ry(-r)};
  }
  // Radius der gezeichneten Spur `i` (0 = innen) in ihrer MITTE.
  const ovalSpurR=(i)=>OVAL_R_AUSSEN-(OVAL_BAHNEN-i-0.5)*OVAL_BAHN_ABSTAND;
  // LAUFRICHTUNG AUF DEM BILDSCHIRM an einem Oval-Anteil (07.12., Chris live: "models laufen zum teil
  // falsch rum"): Einheitsvektor der Tangente in Laufrichtung (Anteil waechst = im Uhrzeigersinn: oben
  // nach rechts, rechte Kurve nach unten, Gegengerade nach links, linke Kurve nach oben). Als Differenz
  // zweier bahnPunkt()-Werte gerechnet, damit die Stauchung der Kurven von selbst drinsteckt. Reine
  // Zeichengeometrie, liest keinen Laeufer.
  function ovalTangente(anteil,r){
    const e=0.0015, a=bahnPunkt(anteil-e,r), b=bahnPunkt(anteil+e,r);
    const dx=b.x-a.x, dy=b.y-a.y, l=Math.hypot(dx,dy)||1;
    return {x:dx/l, y:dy/l};
  }
  // DIESELBE Stadionform als Canvas-Pfad. Die zwei Halbkreise werden nach der Stauchung zu
  // Halb-ELLIPSEN mit rx=r, ry=r*OVAL_STAUCH — deckungsgleich mit bahnPunkt() oben, damit
  // Boden und Laeufer nie auseinanderlaufen. Die Stauchung steckt in den Radien und NICHT
  // in einem ctx.scale(), sonst wuerde sie die Linienstaerke mitverzerren.
  //
  // HAENGT NUR AN, oeffnet KEINEN neuen Pfad: der Belag wird als Flaeche zwischen zwei
  // Stadionformen gefuellt, und dafuer muessen beide Konturen im SELBEN Pfad liegen
  // (Fuellregel "evenodd" stanzt die innere dann heraus). Ein ctx.beginPath() hier haette
  // die erste Kontur jedes Mal weggeworfen — genau dieser Fehler hat beim ersten Anlauf
  // das Innenfeld ziegelrot und die Bahn gruen gefaerbt. Jeder Aufrufer setzt sein
  // ctx.beginPath() selbst.
  function bahnPfad(r){
    const ry=r*OVAL_STAUCH;
    ctx.moveTo(OVAL_CX-OVAL_HL,OVAL_CY-ry);
    ctx.lineTo(OVAL_CX+OVAL_HL,OVAL_CY-ry);
    ctx.ellipse(OVAL_CX+OVAL_HL,OVAL_CY,r,ry,0,-Math.PI/2,Math.PI/2);
    ctx.lineTo(OVAL_CX-OVAL_HL,OVAL_CY+ry);
    ctx.ellipse(OVAL_CX-OVAL_HL,OVAL_CY,r,ry,0,Math.PI/2,3*Math.PI/2);
    ctx.closePath();
  }
  // Liegt dieser Oval-Anteil an der Ziellinie (oben) oder auf der Gegengeraden (unten)?
  // Beides sind GERADEN, die Tangente ist dort also waagerecht und "quer zur Laufrichtung"
  // heisst an beiden Zonen schlicht: die Bildschirm-Y-Achse. Genau deshalb funktioniert die
  // Auffaecherung der Wartenden unten an beiden Wechselzonen mit derselben Rechnung.
  const ovalAmZiel=(anteil)=>{const f=(((anteil%1)+1)%1); return f<0.25||f>0.75;};
  // STAFFEL-UEBERGABE, REINE ANZEIGE (21.11., s. ovalPunkt): wer als NAECHSTER dran ist (Vordermann laeuft,
  // er selbst hat noch nicht uebernommen) steht an der Linie auf seiner Spur; wer gerade abgegeben hat, geht
  // von der Linie ins Innenfeld. Der Zeitpunkt der Uebergabe liegt in einer WeakMap NEBEN dem Laeufer
  // (kein neues Feld am Laeufer -> Wertungs-Fingerabdruck bleibt gleich). Nichts davon wird je geschrieben
  // ausser vom Anzeige-Schritt stepStaffel.
  const STAFFEL_WARTE_VORSPRUNG_PX=18;
  const STAFFEL_GEBER_ABGANG_S=1.2;
  const staffelUebergabeZeit=new WeakMap();
  // Nehmer, deren Uebergabe ein echter Fehlwechsel war (stepStaffel, patzer) -- nur fuer die Taumel-Pose in
  // staffelAnzeigeBewegung (u.wechselPatzer gibt es nur mit eingeschalteter Marke). Kein Laeuferfeld.
  const staffelFehlwechselAnzeige=new WeakSet();
  let staffelSichtUhr=0;   // Zuschauer-Sekunden seit dem ersten Staffel-Schritt (waechst nur in stepStaffel)
  function staffelNaechsterAmStart(o){
    if(!BA().staffel||o.aktiv||o.fertig!=null||o.durch)return false;
    const vor=LAEUFER.find(q=>q.seite===o.seite&&q.bein===o.bein-1);
    return !!(vor&&vor.aktiv);
  }
  // WARTEPLATZ IM INNENFELD (aus ovalPunkt gezogen, 23.12.): Wartende und eingelaufene Vorlaeufer teilen ihn sich.
  function staffelWarteplatz(u,idx){
    const rInnenkante=OVAL_R_AUSSEN-OVAL_BAHNEN*OVAL_BAHN_ABSTAND;
    // EINE WECHSELZONE (17.11., ganze Runde je Bein): jetzt warten bis zu fuenf je Mannschaft an
    // derselben Ziellinie. Sie stehen deshalb als kleiner Block je Mannschaft im Innenfeld: zwei
    // nebeneinander, bis zu drei Reihen (Radius 106/61/16), die Mannschaften nebeneinander (vx unten).
    const eineZone=OVAL_BEINE_JE_RUNDE===1;
    const bahnR=eineZone
      ? Math.max(16,rInnenkante-26-Math.floor(Math.min(4,idx)/2)*45)
      : Math.max(16,rInnenkante-26-Math.min(4,idx)*30);
    // ZWEI WARTEBEREICHE STATT EINEM: ohne einen seitenfesten Horizontal-Schub staenden
    // die beiden Warteschlangen ineinander, denn an einer Wechselzone liegen die Spuren
    // beider Mannschaften senkrecht untereinander. Seite 0 links, Seite 1 rechts von der
    // Zonenmitte: zwei Wechselzonen nebeneinander, wie bei einer echten Staffel.
    let vx=(u.seite===0?-1:1)*40;
    // VIER MANNSCHAFTEN / EINE ZONE (17.11.): je Mannschaft ein eigener Block an der Ziellinie,
    // mittig verteilt (150 px Abstand, im Duell +-80), darin zwei Laeufer nebeneinander (62 px),
    // damit sich Figuren und Namensschilder nicht decken.
    const seitenN=bahnSeitenN();
    if(eineZone)vx=(seitenN>2?(u.seite-(seitenN-1)/2)*150:(u.seite===0?-1:1)*80)+((Math.min(4,idx)%2)-0.5)*62;
    else if(seitenN>2)vx=(u.seite-(seitenN-1)/2)*52;
    return {bahnR,vx};
  }
  // `endPunkt` (07.12.): fuer den Geber nach der Uebergabe den ZIELpunkt im Innenfeld liefern statt der
  // Zwischenposition auf dem Weg dorthin (staffelAnzeigeBewegung braucht die Gehrichtung).
  function ovalPunkt(u,endPunkt){
    const platz=rennFertig.indexOf(u);
    // GESTUERZTER/STOLPERNDER LAEUFER BLEIBT AUCH OPTISCH STEHEN (Chris' Meldung, s.
    // PR-Beschreibung). u.stolper ist bei der Staffel PHYSISCH (tempoVon() drosselt auf 35%
    // Tempo, s. dort — u.pos kriecht also waehrend eines Wechsels/Patzers trotzdem weiter,
    // genau das kostet ihn Zeit) UND zugleich schon heute das Signal fuer die "liegt"-Pose
    // (`down:u.stolper>0` in zeichneSpurt) — nur die POSITION folgte bisher weiter der
    // lebenden `u.pos`, die Figur "lag" also sichtbar und rutschte dabei ueber die Bahn.
    // `u.vizStolperAnteil` (ausschliesslich von stepStaffel geschrieben, s. dort) haelt den
    // Bahnpunkt beim Einsetzen des Stolperns fest; hier wird er nur GELESEN. Reine
    // Zeichenkorrektur: u.pos selbst, etappenZeit, bahnLeistung()/bahnRangliste() und
    // MOTOREN.staffel.wert() lesen `anteil` hier nicht mit und bleiben unveraendert.
    const anteil=(u.stolper>0 && u.vizStolperAnteil!=null)?u.vizStolperAnteil:ovalAnteil(u);
    // SPUR: mechanisch gibt es zwei (u.bahnZ 0/1), gezeichnet werden sechs — die beiden
    // Mannschaften liegen auf den mittleren Spuren OVAL_SPUR0 und OVAL_SPUR0+1. u.bahnZ
    // wird waehrend eines Bahnwechsels weich interpoliert und ist dann gebrochen; das
    // traegt sich hier unveraendert durch, der Laeufer wandert also weiterhin sichtbar
    // zwischen den Spuren statt zu springen.
    let bahnR=ovalSpurR(OVAL_SPUR0+u.bahnZ);
    let vx=0, vy=0;                            // Bildschirm-Versatz, nur fuer Wartende/Fertige
    if(platz>=0){
      // GANZE MANNSCHAFT IM ZIEL (Staffel wird als Team gewertet, s. stepSpurt): sie
      // bekommen alle dieselbe Zielzeit, stehen aber NICHT alle am selben Punkt — hier
      // stand bis zum Review 13.09. das Gegenteil ("alle sechs liegen auf u.pos=1"), und
      // das war seit der Umstellung auf den Gesamtfortschritt falsch.
      //
      // Nur der SCHLUSSLAEUFER laeuft bis `u.pos=1`. Die anderen fuenf behalten das `u.pos`
      // ihrer Uebergabe (`u.pos=u.beinBis` im Wechselzweig von stepStaffel) und bleiben
      // damit an der Wechselzone stehen, an der sie den Stab abgegeben haben. Bei sechs
      // Beinen sind das 1/6 ... 5/6, mal OVAL_RUNDEN=3 also abwechselnd halbe und ganze
      // Runden: nachgemessen liegen Bein 2, 4 und 6 an der Ziellinie und Bein 1, 3 und 5
      // auf der Gegengeraden — drei und drei, nicht sechs auf einem Punkt. Die Mannschaft
      // steht im Ziel also so verteilt, wie sie gelaufen ist.
      //
      // Ueberlagern koennen sich damit nur die drei je Zone, und dagegen faechert der
      // Versatz entlang der Tangente auf: an BEIDEN Zonen ist die waagerecht (beides sind
      // Geraden, s. ovalAmZiel), also entlang x, genau wie der camX-Zweig auf der Geraden.
      // Gemessen bleiben zwischen zwei Figuren derselben Zone 18 px.
      // 23.12. (gebuchtes Spiel, Vierergruppe): bei EINER Wechselzone standen dort alle fertigen Laeufer aller Mannschaften
      // als ein Knaeuel. Wer schon uebergeben hatte, bleibt jetzt auf seinem Warteplatz im Innenfeld (kein Sprung), nur der
      // Schlusslaeufer steht hinter der Linie, je Mannschaft nach Einlauf weiter rechts. Reine Zeichenposition.
      if(OVAL_BEINE_JE_RUNDE===1){
        const team=LAEUFER.filter(o=>o.seite===u.seite).sort((a,b)=>(a.bein??0)-(b.bein??0));
        const idx=team.indexOf(u);
        if(idx>=0&&idx<team.length-1)({bahnR,vx}=staffelWarteplatz(u,idx));
        else vx=12+[...new Set(rennFertig.map(o=>o.seite))].indexOf(u.seite)*34;
      } else vx=12+platz*9;
    } else if(!u.aktiv && u.fertig==null){
      // WARTENDE STEHEN AN IHRER EIGENEN WECHSELZONE. u.pos steht fuer sie exakt auf einer
      // Beingrenze (`L.pos=L.beinVon` beim Aufstellen, `naechster.pos=u.beinBis` beim
      // Wechsel) — mal OVAL_RUNDEN ist das eine ganze Zahl (Ziellinie) oder x,5
      // (Gegengerade). Sie liegen also OHNE jede Sonderrechnung schon auf der richtigen
      // Zone, und zwar jetzt auf ZWEI Zonen verteilt statt alle sechs auf einem Haufen an
      // der Ziellinie — das war auf Chris' Bild der unleserliche Namensbrei.
      //
      // Gruppe = die Team-Kollegen an DERSELBEN Zone, nicht mehr alle Wartenden der
      // Mannschaft: sonst bekaeme ein Laeufer an der Gegengeraden einen Versatz, der fuer
      // die Warteschlange an der Ziellinie gedacht war.
      //
      // NACH ZONE, NICHT NACH u.pos (Review-Fund 13.09.). Der erste Anlauf gruppierte ueber
      // `Math.abs(o.pos-u.pos)<1e-6` — und traf damit NIE zu. Zwei Wartende an derselben
      // SICHTBAREN Zone haben verschiedene `u.pos`: `L.pos=L.beinVon=idx/6` unterscheidet
      // sich je Bein, und die Beine 0/2/4 landen nur deshalb am selben Bildpunkt, weil sie
      // sich um GANZE RUNDEN unterscheiden (anteil = pos*3 = 0 / 1 / 2). Die Gruppen waren
      // damit ausnahmslos einelementig, `idx` immer 0 und die Auffaecherung tot: drei
      // Laeufer standen auf der Gegengeraden auf demselben Pixel, zwei weitere an der
      // Ziellinie. Massgeblich ist die ZONE, und die sagt `ovalAmZiel()` — genau die
      // Funktion, die den Ganzzahl-/Halbrunden-Unterschied wegrechnet.
      const wartende=LAEUFER.filter(o=>o.seite===u.seite&&!o.aktiv&&o.fertig==null
          &&!staffelNaechsterAmStart(o)
          &&ovalAmZiel(ovalAnteil(o))===ovalAmZiel(anteil))
        .sort((a,b)=>(a.bein??0)-(b.bein??0));
      const idx=Math.max(0,wartende.indexOf(u));
      // SIE STEHEN IM INNENFELD, NICHT AUF DER BAHN. Umgesetzt ueber den RADIUS statt ueber
      // einen Pixel-Versatz: ein kleinerer Radius ist auf der Stadionform ueberall "weiter
      // innen", und beide Wechselzonen liegen auf einer GERADEN, wo ein kleinerer Radius
      // genau senkrecht von der Bahn wegfuehrt. Ein fester vy haette an der Ziellinie nach
      // innen und auf der Gegengeraden nach aussen gezeigt — oder umgekehrt.
      // WIE VIELE ES JE ZONE WIRKLICH SIND. Die Beine wechseln sich zwischen den zwei Zonen
      // ab (gerade Beine Ziellinie, ungerade Gegengerade), bei sechs je Seite also drei und
      // zwei — der Aktive faellt aus der Zaehlung, es warten hoechstens DREI an einer Zone.
      // `idx` laeuft damit 0..2 und der Radius ueber 106 / 76 / 46 px: drei klar getrennte
      // Ringe im Innenfeld. Nachgemessen (echtes Rennen im Browser, Position ueber
      // laeuferXY ausgelesen) stehen zwei Wartende derselben Zone 17,1 px auseinander
      // (30 px Radius mal OVAL_STAUCH), kein Paar naeher als 12 px — vorher lagen drei
      // Figuren auf der Gegengeraden und zwei an der Ziellinie auf DEMSELBEN Pixel.
      // Das `Math.max` darunter ist reine Absicherung und im Spiel nie
      // aktiv — es faengt ab, dass ein Radius je negativ wuerde (ab idx=4 taete er das, und
      // ein negativer Radius spiegelt den Punkt auf die andere Bahnseite, statt nur eng zu
      // werden). Kadergroessen sind 2/4/5/6 (s. season-discipline-schedule.ts), und in jeder
      // davon bleibt die groesste Zonengruppe bei drei.
      ({bahnR,vx}=staffelWarteplatz(u,idx));
      // ANLAUF (stepStaffel, Ziel 6 M1/M2): der NAECHSTE in der Wartereihe (idx===0) zieht
      // sichtbar Richtung Bahn, sobald sein Vordermann sich der Wechselzone naehert.
      // u.vizAnlauf (0..1) schreibt ausschliesslich stepStaffel; hier wird es nur GELESEN,
      // um ihn aus dem Innenfeld auf SEINE Spur zu ziehen — u.pos/u.bahnZ/u.aktiv bleiben
      // unangetastet, es ist dieselbe reine Bildschirm-Interpolation wie u.vizX/u.vizY in
      // stepKuer. Interpoliert wird jetzt der RADIUS (Wartepunkt -> Laufspur) statt eines
      // Pixel-Versatzes: er tritt damit sichtbar aus dem Innenfeld in seine Bahn, statt
      // im letzten Bild dorthin zu springen.
      if(idx===0 && u.vizAnlauf>0){
        const zug=Math.min(1,u.vizAnlauf);
        bahnR+=(ovalSpurR(OVAL_SPUR0+u.bahnZ)-bahnR)*zug;
        vx*=(1-0.75*zug);
      }
      // UEBERGABE-ANZEIGE (Chris, Live 19./20.11.: "die Uebergabe findet nicht statt, der Stab fliegt
      // herum"): der NAECHSTE Laeufer wartet nicht mehr irgendwo im Innenfeld, sondern an Start/Ziel
      // auf seiner EIGENEN Spur, knapp VOR der Linie (Laufrichtung), und tritt bis zur Uebergabe an
      // sie heran (vizAnlauf 0..1). Beim Wechsel steht er dadurch schon exakt dort, wo sein Bein
      // beginnt -- kein Sprung mehr aus dem Innenfeld, und der Stab hat nur eine Handbreit zu fliegen.
      // Reine Zeichenposition: u.pos/u.aktiv/u.durch werden nur gelesen.
      if(staffelNaechsterAmStart(u)){
        bahnR=ovalSpurR(OVAL_SPUR0+u.bahnZ);
        vx=STAFFEL_WARTE_VORSPRUNG_PX*(1-Math.min(1,u.vizAnlauf||0));
      }
    }
    // GEBER NACH DER UEBERGABE: bleibt an der Linie und geht dann ueber ~1,2 s ins Innenfeld zu den
    // uebrigen Wartenden (vorher sprang er im selben Bild dorthin), s. staffelUebergabeZeit.
    const p=bahnPunkt(anteil,bahnR);
    const geberT=(u.durch&&u.fertig==null&&!u.aktiv&&platz<0)?staffelUebergabeZeit.get(u):undefined;
    if(geberT!=null&&!endPunkt){
      const w=Math.max(0,Math.min(1,(staffelSichtUhr-geberT)/STAFFEL_GEBER_ABGANG_S));
      if(w<1){
        const e=w*w*(3-2*w);
        const bahn=bahnPunkt(anteil,ovalSpurR(OVAL_SPUR0+u.bahnZ));
        return {x:bahn.x+(p.x+vx-bahn.x)*e, y:bahn.y+(p.y+vy-bahn.y)*e};
      }
    }
    return {x:p.x+vx, y:p.y+vy};
  }
  // BLICK UND GANG AUF DEM OVAL (07.12., Chris live in der Staffel-Vierergruppe: "models laufen zum teil
  // falsch rum und lumen serene laeuft nicht sondern greift an"). Vorher bekam JEDER laufende
  // Staffellaeufer vx:4 (Blick nach rechts) -- auf der Gegengeraden lief er damit rueckwaerts, in den Kurven
  // seitwaerts, und wer stand (vx:0), schaute je nach Seite nach links oder rechts (blickAus-Rueckfall
  // `side%2`). Jetzt folgt der Blick der tatsaechlichen Bewegung:
  //   - Laufender (auch waehrend der Uebergabe, u.stolper>0): Tangente des Ovals an seinem gezeichneten Punkt.
  //     Die Uebergabe zeigt NICHT mehr die Treffer-/Sturz-Pose -- er nimmt den Stab und laeuft an. Nur ein
  //     echter Fehlwechsel (u.wechselPatzer) taumelt wie bisher.
  //   - Geber auf dem Weg ins Innenfeld (STAFFEL_GEBER_ABGANG_S): geht in Richtung seines Warteplatzes.
  //   - Wartende, Naechster an der Linie, Eingelaufene: stehen und schauen in Laufrichtung der Bahn an ihrem
  //     Punkt (an der Ziellinie also nach rechts); der Naechste laeuft ab vizAnlauf>0,4 an (Ziel 6 M1).
  //   - Eigene Team-Feier: Blick nach vorn (zur Kamera).
  // Die Richtung kommt aus blickAusWinkel() (Hysterese gegen Flackern in der Kurve, WeakMap neben dem
  // Laeufer). Liest nur, schreibt kein Laeuferfeld, kein rr(). r im blickAus()-Schluessel (0..3).
  // feierBild: staffelFeierBild(u) des Aufrufers (zeichneSpurt), sonst leer.
  function staffelAnzeigeBewegung(u,feierBild){
    const platz=rennFertig.indexOf(u);
    const spurR=ovalSpurR(OVAL_SPUR0+u.bahnZ);
    const anteil=(u.stolper>0&&u.vizStolperAnteil!=null)?u.vizStolperAnteil:ovalAnteil(u);
    const tan=ovalTangente(anteil,spurR);
    if(u.aktiv&&u.fertig==null&&platz<0){
      return {r:blickAusWinkel(u,tan.x,tan.y), tx:tan.x, ty:tan.y, laeuft:true, sturz:u.stolper>0&&(!!u.wechselPatzer||staffelFehlwechselAnzeige.has(u))};
    }
    if(feierBild&&feierBild.feiert){ blickAusWinkel(u,tan.x,tan.y); return {r:2, tx:0, ty:0, laeuft:false, sturz:false}; }
    const geberT=(u.durch&&u.fertig==null&&!u.aktiv&&platz<0)?staffelUebergabeZeit.get(u):undefined;
    if(geberT!=null&&(staffelSichtUhr-geberT)<STAFFEL_GEBER_ABGANG_S){
      const von=bahnPunkt(anteil,spurR), nach=ovalPunkt(u,true);
      const dx=nach.x-von.x, dy=nach.y-von.y, l=Math.hypot(dx,dy);
      if(l>2)return {r:blickAusWinkel(u,dx/l,dy/l), tx:dx/l, ty:dy/l, laeuft:true, sturz:false};
    }
    const anlauf=staffelNaechsterAmStart(u)&&u.vizAnlauf>0.4;
    return {r:blickAusWinkel(u,tan.x,tan.y), tx:tan.x, ty:tan.y, laeuft:anlauf, sturz:false};
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus zeichneSpurt() gezogen (nach der Laeuferschleife), Aufruf dort als
  // `if(BA().staffel && staffelWechselAnzeige && rennT<staffelWechselAnzeige.bis)staffelWechselTafelZeichnen();`.
  function staffelWechselTafelZeichnen(){
    // ST-2: STAND NACH JEDEM WECHSEL (broadcast-optik-bahn-27-09.md Abschnitt 4.3, "das
    // Gegenstueck zu TT-1"). Die Tafel haengt an der Position, an der der GEBENDE Laeufer
    // gerade steht -- `u.pos=u.beinBis` seit dem Wechsel (stepSpurt), also exakt die
    // Wechselzone, an der er den Stab abgegeben hat. `staffelWechselAnzeige` wird
    // ausschliesslich in updateHudBahn() gesetzt/erkannt (s. dort); diese Zeichnung liest
    // sie nur.
    const sw=staffelWechselAnzeige;
    const geber=LAEUFER.find(o=>o.seite===sw.seite&&o.bein===sw.bein-1);
    const swp=geber?laeuferXY(geber):{x:W/2,y:H*0.5};
    // Mit Marke (B4.4) in der Farbe der WECHSELNDEN Mannschaft, deren Abstand die Zeile nennt.
    const farbSeite=sw.netto!=null?sw.seite:sw.fSeite;
    const farbe=farbSeite==null?"#dfe4ee":(farbSeite===0?"#f2a03d":"#45b0c9");
    let zeile1="NACH BEIN "+sw.bein+(sw.fSeite==null?"":" · "+VEREIN[sw.fSeite].name+" +"+fmtDauer(sw.fDelta));
    let zeile2=sw.verlust==null?null:(sw.verpatzt?"VERPATZT +"+fmtDauer(sw.verlust):"Wechsel "+fmtDauer(sw.verlust));
    // B4.4 ABSTANDSUHR + B4.2 VORZEICHEN (Marke und Zug, nur mit Marke): der Abstand aus
    // Sicht der wechselnden Mannschaft ("+0,31 s" hinten, "−0,08 s" vorn, Ekiden-Muster)
    // und der Wechsel mit Vorzeichen und Marke. Reine Anzeige aus staffelWechselAnzeige.
    if(sw.netto!=null){
      if(sw.fSeite!=null)zeile1="NACH BEIN "+sw.bein+" · "+VEREIN[sw.seite].name+" "
        +(sw.fSeite===sw.seite?"−":"+")+fmtDauer(sw.fDelta);
      const markeWort=sw.marke==="angreifen"?"WEITE MARKE":sw.marke==="absichern"?"KURZE MARKE":"MARKE";
      zeile2=sw.patzer?"VERPATZT · "+markeWort+" +"+fmtDauer(Math.max(0,sw.netto))
        :markeWort+" "+(sw.netto<0?"−"+fmtDauer(-sw.netto)+" GEWONNEN":"+"+fmtDauer(sw.netto));
    }
    // 20.12. (Vision-Sichtung Staffel: der Einblender lag ueber Figuren und Namensschildern): die Tafel steht jetzt auf einer dunklen Platte im
    // leeren Innenfeld, auf der Seite der Mitte, die der Wechselzone GEGENUEBERLIEGT (die Wartenden stehen an der Zone, nicht dort).
    // Die Teamfarbe steht als Balken links an der Platte. Nur Anzeige: gleiche Texte und Farben wie vorher.
    const oben=swp.y<OVAL_CY;
    const px=Math.max(130,Math.min(W-130,swp.x)), py=OVAL_CY+(oben?1:-1)*54;
    setzeFont(ctx,"700 11px 'RaniraSeason',Georgia,'Times New Roman',serif");
    const breite=Math.max(ctx.measureText(zeile1).width, zeile2?(setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"),ctx.measureText(zeile2).width):0)+22;
    const hoehe=zeile2?32:20;
    ctx.save();
    ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(px-breite/2,py-hoehe/2,breite,hoehe);
    ctx.fillStyle=farbe; ctx.fillRect(px-breite/2,py-hoehe/2,3,hoehe);
    ctx.strokeStyle="rgba(255,255,255,.18)"; ctx.lineWidth=1; ctx.strokeRect(px-breite/2+.5,py-hoehe/2+.5,breite-1,hoehe-1);
    ctx.restore();
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
    const y1=zeile2?py-8:py;
    setzeFont(ctx,"700 11px 'RaniraSeason',Georgia,'Times New Roman',serif");
    ctx.fillStyle=farbe; ctx.fillText(zeile1,px,y1);
    if(zeile2){
      setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.fillStyle=(sw.verpatzt||sw.patzer)?"#e0685f":(sw.netto!=null&&sw.netto<0?"#7fd18b":"#a9b6c8"); ctx.fillText(zeile2,px,py+8);
    }
    ctx.textBaseline="alphabetic";
    setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Laeuferschleife von zeichneSpurt() gezogen, Aufruf dort an derselben Stelle als
  // `if(BA().staffel && u.aktiv)staffelStabZeichnen(u,x,y,sk,sk0);`. Reine Zeichnung.
  function staffelStabZeichnen(u,x,y,sk,sk0){
    // DER STAB (A3/M-Ziel 6, DISZIPLIN_PROP.staffel/zeichneStab, s. dort): nur der
    // AKTUELLE Traeger zeigt ihn -- im Normalfall der gerade Laufende, waehrend der
    // 0,55-Sekunden-Uebergabe-Animation (stepStaffel, s. dort) eine Zwischenposition
    // zwischen Geber- und Nehmerhand. Reiner Lesezugriff auf viz*-Felder, die
    // ausschliesslich stepStaffel schreibt -- diese Zeichenfunktion selbst schreibt nichts.
    const prop=DISZIPLIN_PROP.staffel;
    // staffelBlickRichtung() statt hart Richtung 3 (Review-Fund PR #901, Befund 2, s.
    // Kommentar an der Funktion oben): waehrend u.stolper>0 (direkt nach einer
    // Uebergabe) faellt ein Seite-1-Laeufer auf Richtung 1 ("links") zurueck.
    const r=staffelBlickRichtung(u);
    const hp=prop.hand[r]||prop.hand[2];
    // Derselbe Massstab (sk) und dieselbe Transform-Mitte (x,y+16), mit der die Figur
    // gerade oben gezeichnet wurde (ctx.translate/scale-Block) -- reproduziert exakt,
    // wohin die Hand auf dem Bildschirm gerutscht ist, ohne den Canvas-Zustand selbst
    // dafuer erneut zu skalieren.
    const handPunkt=(px,py,skala,punkt)=>({x:px+skala*(punkt.x-32), y:(py+16)+skala*(punkt.y-62)});
    let stab=handPunkt(x,y,sk,hp);
    if(u.vizUebergabeT>0 && u.vizUebergabeGeberId!=null){
      const geber=LAEUFER.find(o=>o.id===u.vizUebergabeGeberId);
      if(geber){
        // DER STAB SCHWEBTE FREI (Chris' Meldung, s. PR-Beschreibung): `laeuferXY(geber)`
        // fragt `ovalPunkt()`, und die stellt einen Geber, der gerade erst uebergeben hat
        // (`geber.aktiv===false`, `geber.fertig` bleibt bis zum TEAM-Ziel null), genau wie
        // einen noch gar nicht gestarteten Laeufer in die Wechselzonen-Warteschlange im
        // Innenfeld (":26251", der Radius-/vx-Block) -- ein anderer Punkt als der, an dem
        // die Uebergabe wirklich stattfand. Die Interpolation unten startete deshalb an
        // dieser falschen Innenfeld-Position statt am echten Streckenpunkt, der Stab
        // schien freizuschweben, bevor er beim Nehmer "ankam". Der WIRKLICHE Uebergabepunkt
        // ist der Bahn-Punkt zu `geber.pos` (unveraendert seit dem Wechsel, s. stepSpurt
        // "u.aktiv=false; u.pos=u.beinBis") auf seiner LAUFSPUR (`ovalSpurR`, dieselbe
        // Formel wie ovalPunkt() fuer einen aktiven Laeufer nimmt, statt der
        // Innenfeld-Sonderbehandlung fuer Wartende). Reine Zeichenkorrektur -- liest nur
        // bestehende Felder, schreibt nichts, aendert nichts an wert()/rho.
        // 21.11. (Chris, Live: "der Stab fliegt herum"): der Stab startet jetzt an der HAND des
        // Gebers dort, wo der gerade GEZEICHNET wird (er bleibt nach der Uebergabe an der Linie
        // stehen und geht dann ins Innenfeld, s. ovalPunkt), statt an einem errechneten Bahnpunkt.
        const gp=(istOval()?laeuferXY(geber):null)||bahnPunkt(ovalAnteil(geber), ovalSpurR(OVAL_SPUR0+geber.bahnZ));
        const gsk=sk0;
        // staffelBlickRichtung() statt der alten Inline-Formel (dieselbe Korrektur wie
        // beim Nehmer oben) -- fuer den Geber war sie schon richtig, jetzt aus derselben
        // einen Quelle statt zweimal von Hand nachgebaut.
        const gr=staffelBlickRichtung(geber);
        const ghp=prop.hand[gr]||prop.hand[2];
        const geberStab=handPunkt(gp.x,gp.y,gsk,ghp);
        const t=1-u.vizUebergabeT/STAFFEL_UEBERGABE_DAUER;
        stab={x:geberStab.x+(stab.x-geberStab.x)*t, y:geberStab.y+(stab.y-geberStab.y)*t};
      }
    }
    prop.zeichne(ctx,stab.x,stab.y,sk,r,"halten");
  }

