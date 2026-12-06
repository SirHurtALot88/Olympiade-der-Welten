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

