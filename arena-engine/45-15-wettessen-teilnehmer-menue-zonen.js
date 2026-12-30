  // ================== WETTESSEN: TEILNEHMER-BILD (Opus-Plan Naechste-Drei-Disziplinen ========
  // 17-09, Abschnitt 3.2, D2.a; umgebaut auf die "Coney-Island-Tafel" nach dem Opus- ==========
  // Gegencheck 23.09., docs/design/wettessen-format-opus-gegencheck-23-09.md, Abschnitt 5) ====
  // Exklusiv auf `art.wettessen` gegated (BUEHNE_ART.wettessen) -- dasselbe Muster wie die
  // fuenf Zweige davor (Heben/Schach/Breaking/Tennis/Fechten) in zeichneBuehne(): eigener
  // Flag, eigene Funktion, kein Eingriff in den generischen Zweig, den I-Spy weiterhin
  // unveraendert durchlaeuft (Showcase hat inzwischen ebenfalls einen eigenen Zweig).
  //
  // S1 -- EIN TISCH ZUM PUBLIKUM STATT ZWEI REIHEN (Gegencheck Abschnitt 5, S1): die alte
  // Fassung baute auf der generischen Zwei-Reihen-Geometrie auf (Heim oben, Gast unten, wie
  // bei Tennis/Fechten/Schach) -- Chris' eigener Befund war genau das: "generisches
  // Boxscore-Raster". `wettessenSitzplaetze()` (s. dort) ersetzt das durch EINE Sitzreihe,
  // Heim links / Gast rechts an derselben langen Tafel, mit leichter Staffelung fuer die bis
  // zu zwoelf Plaetze (Abschnitt 5, S1: "bei 12 Plaetzen braucht es eine leichte
  // Staffelung") und einem Team-Faehnchen je Platz zusaetzlich zur Trikotfarbe.
  //
  // S2 -- WENDETAFEL, EINHEIT WUERSTCHEN (Abschnitt 5, S2): `wettessenWuerstchen()` ist eine
  // REINE ANZEIGE-SKALA aus u.summe, kalibriert auf den echten Nathan's-Bereich (Median
  // ~30-40, Spitzen ~55-65 Wuerstchen, s. Kommentar dort) -- DIE WERTUNG SELBST BLEIBT
  // u.summe, PPs/Teamstand/rho lesen diese Funktion nirgends, exakt wie die Tafel-PR vom
  // 17.09. es fuer die alte "Pkt"-Anzeige schon vormachte (rho blieb bit-identisch).
  //
  // S3 -- UHR UND KOPF-AN-KOPF-BAND (Abschnitt 5, S3), seit dem Uebersichts-Paket 03.11. (PR 1)
  // umgezogen: die Uhr steht im Bug (updateHudBuehne()), vom Canvas-Uhrblock bleibt
  // zeichneWettessenCountdown(), das Band ist die Bauchbinde zeichneWettessenBand() am unteren
  // Rand -- beide REIN LESEND auf TEILNEHMER/u.summe/u.aktuell/buehneAkt/buehneGruppenGroesse,
  // die gemeinsame Zeitquelle ist wettessenRestSek(). Das "gleichzeitige Essen"
  // selbst ist NICHT nur eine Anzeige-Illusion, sondern echt: `buehneGruppenGroesse`
  // (bauBuehne()/stepBuehne(), s. dort) laesst bei Wettessen einen ganzen Runden-Block auf
  // einmal enthuellen, wodurch `u.aktuell` fuer ALLE Teilnehmer synchron laeuft -- diese
  // Funktion liest davon nur EINEN Teilnehmer, um die verbleibende Zeit abzuleiten.
  //
  // VIER BESPOKE ERGAeNZUNGEN aus platter.tsx, alle rein zeichnerisch:
  //   1. LATZ-SERVIETTE (rot-weiss gestreift) am Hals jedes Essers -- platter.tsx' Serviette,
  //      hier OHNE DISZIPLIN_PROP (kein Requisiten-Overlay, D2.d bewusst ausgelassen wegen
  //      moeglicher Kollision mit paralleler DISZIPLIN_PROP-Arbeit), direkt als eigenes
  //      Canvas-Primitiv oberhalb der Figur gezeichnet.
  //   2. TELLERSTAPEL unter jedem Esser -- waechst mit u.aktuell+1, genau der Zahl bereits
  //      enthuellter Durchgaenge (jetzt Minuten, s. BUEHNE_ART.wettessen.rundenN:10).
  //   3. (ENTFALLEN, Uebersichts-Paket 03.11., PR 1) Das "Magen-Meter" am unteren Rand zeigte
  //      keinen Magen, sondern den Anteil der gespielten Minuten -- dieselbe Information wie
  //      die Uhr; sein Platz gehoert jetzt der Bauchbinde (zeichneWettessenBand()).
  //   4. SPOTLIGHT auf die zwei Fuehrenden (S3, "das 1-gegen-1-Gefuehl, das Chris sucht,
  //      ohne jemanden vom Tisch zu nehmen") -- ein warmer Lichtkegel ueber ihren Plaetzen,
  //      alle uebrigen Plaetze bleiben im normalen Tafellicht statt komplett ausgeblendet.
  //
  // BEWEGUNG LIEST AUSSCHLIESSLICH stepWettessen()s viz*-Felder (vizEssPhase/vizEssT) fuer
  // einen kleinen Kau-/Schling-Wipper — kein neuer buehnenBewegung()-Zweig hier, kein
  // rr()-Aufruf.

  // WUERSTCHEN-SKALA (S2): reine Anzeige-Skala, EINE Quelle statt zweier Literale (dasselbe
  // Prinzip wie showcaseBuzzerPos()/ispyFundortXY() oben) -- zeichneWettessen() UND
  // zeichneWettessenBand() muessen dieselbe Zahl zeigen. Kalibriert an
  // window.__arena.disziplinProbe("wettessen",{n:12}) NACH der rundenN:10-Aenderung (S4):
  // Median 716, Spanne 339-1061 Rohpunkte -- durch 18 geteilt liegt der Median bei 39,8 und
  // die Spitzen bei ~59, der echte Nathan's-Bereich (Median 30-40, Spitzenwerte 55-70,
  // Gegencheck Abschnitt 1.1). Gerundet auf ein HALBES Wuerstchen statt eines Achtels wie im
  // echten Regelwerk -- fuer eine 9-11px-Anzeige ist das grob genug und trotzdem sichtbar
  // "kein Punktestand mehr".
  const WETTESSEN_WUERSTCHEN_SKALA=18;
  // ================= W-F2 — "DAS MENUE DES SPIELTAGS" (Fable-Ideen Buehne-Auftritt Paket 3, =
  // 01.10., docs/design/fable-ideen-buehne-auftritt-30-09.md Abschnitt 4 "W-F2", Klasse A, ===
  // klein) =======================================================================================
  // EIN Gericht pro Spiel (bauBuehne(), s. dort), aendert AUSSCHLIESSLICH die Anzeige --
  // Einheit auf der Wendetafel/im Band, Neon-Schild, Feed-Vokabular, Serviettenfarbe. Kein
  // Punkt, kein Wuerfel, keine Rollenverschiebung (Papier: "eine mechanische Fassung ... waere
  // der Validitaetsbruch, den CLAUDE.md beschreibt"). `skala` ersetzt
  // WETTESSEN_WUERSTCHEN_SKALA als reine Darstellungsumrechnung von u.summe -- die Wertung
  // selbst (u.summe/PPs/Teamstand/rho) liest `skala` nirgends.
  //
  // NUR DER ERSTE EINTRAG IST KALIBRIERT (WETTESSEN_WUERSTCHEN_SKALA, s. Kommentar oben:
  // disziplinProbe-Median 716 -> 39,8). Die anderen vier sind Startwerte fuer plausible
  // Groessenordnungen (Wings/Austern werden in Stueckzahlen gezaehlt und liegen bei echten
  // Major-League-Eating-Rekorden um ein Vielfaches hoeher als Nathan's Wuerstchenzahl, Chili
  // wird in Portionen gegessen und liegt deutlich niedriger) -- reine Kulisse, keine neue
  // Kalibrierrunde noetig, weil kein Attribut/keine Wertung an `skala` haengt.
  const WETTESSEN_MENU=[
    {n:"Würstchen",   einheit:"Wü", skala:WETTESSEN_WUERSTCHEN_SKALA, servFarbe:"#e6432e"},
    {n:"Wings",       einheit:"Wi", skala:4,   servFarbe:"#c9741f"},
    {n:"Pfannkuchen", einheit:"Pf", skala:9,   servFarbe:"#d9a441"},
    {n:"Chili",       einheit:"Ch", skala:60,  servFarbe:"#8a2a1a"},
    {n:"Austern",     einheit:"Au", skala:2.8, servFarbe:"#4a7a93"}
  ];
  // Modulweiter Default, bevor das erste bauBuehne() gelaufen ist (5.3-Vertrag wie
  // u.vizX==null) -- derselbe Wert, den jedes Spiel VOR W-F2 immer zeigte.
  let wettessenMenuWahl=WETTESSEN_MENU[0];
  // Im Iso-Bild ohne Gerichte-Karte ganze Zahlen (30.12., "788,5 Stück" las sich falsch), sonst halbe wie bisher. Nur Anzeige.
  function wettessenWuerstchen(summe){ const w=summe/wettessenMenuWahl.skala; return wettessenIsoAktiv()&&!weGerAn()?Math.round(w):Math.round(w*2)/2; }
  // Die beiden Teamstaende als Text: runden beide auf dieselbe Zahl, obwohl einer vorn liegt, zeigt eine Nachkommastelle wer.
  function wettessenTeamTexte(a,b){
    const x=wettessenWuerstchen(a), y=wettessenWuerstchen(b);
    if(x===y&&a!==b&&wettessenIsoAktiv()&&!weGerAn())return [a,b].map(v=>(v/wettessenMenuWahl.skala).toFixed(1).replace(".",","));
    return [wettessenWuerstchenText(x),wettessenWuerstchenText(y)];
  }
  function wettessenWuerstchenText(w){ return Number.isInteger(w)?String(w):w.toFixed(1).replace(".",","); }
  // Name der Zaehl-Einheit im Bild (30.12.): in der Iso-Halle wechselt das Gericht je Gang (45-16), gezaehlt wird darum "Stück".
  const wettessenEinheitName=()=>(wettessenIsoAktiv()&&!weGerAn())?"Stück":wettessenMenuWahl.n;
  // ANZEIGE-SUMME (W-B1, Broadcast-Optik Buehne-Auftritt 27.09.): `u.summe` springt bei
  // Wettessen einmal je Minute um den GANZEN Minutenwert (buehneGruppenGroesse enthuellt
  // die ganze Gruppe auf einmal, s. Kommentar bei stepBuehne()). Diese Funktion zaehlt die
  // laufende Minute stattdessen STETIG hoch, mit genau dem Fortschritt `f`, den
  // wettessenRestSek() ohnehin schon rechnet (1-buehneAkt/rundenDauer) -- KEINE neue Uhr,
  // KEIN neuer Rundenwert. Die Wertung selbst (u.summe/PPs/Teamstand/rho) liest diese
  // Funktion nirgends, exakt wie wettessenWuerstchen() es fuer die alte "Pkt"-Anzeige schon
  // vormachte.
  function wettessenAnzeigeSumme(u){
    if(!u.runden||u.aktuell<0)return 0;
    if(done||u.runden[u.aktuell]?.ger)return u.summe;
    const aktuelleRunde=u.runden[u.aktuell];
    if(!aktuelleRunde)return u.summe;
    const vorher=u.summe-aktuelleRunde.punkte;
    const art=BB();
    const f=(buehneGruppenGroesse>1)?Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))):1;
    return vorher+aktuelleRunde.punkte*f;
  }
  // TEMPO JE MINUTE (W-B2): der Punktewert EINER einzelnen Minute durch dieselbe Skala
  // geteilt wie die kumulierte Summe -- dimensional konsistent, weil die Skala linear ist
  // (Summe ueber zehn Minuten / 18 = Summe der Einzelminuten / 18). Reine Ablesung aus
  // runden[idx], kein rr().
  function wettessenTempo(u,idx){
    if(idx<0||!u.runden||!u.runden[idx])return null;
    return wettessenWuerstchen(u.runden[idx].punkte);
  }
  // RESTZEIT (W-B3): EINE Quelle statt mehrerer Kopien -- die Bug-Uhr (updateHudBuehne()), die
  // Bauchbinde zeichneWettessenBand() (Schlussminuten-Umschaltung) und der Countdown
  // zeichneWettessenCountdown() muessen dieselbe Zahl sehen.
  // OFF-BY-ONE BEHOBEN (Uebersichts-Paket 03.11., PR 1): die Enthuellung von runden[k] STARTET
  // die Zaehlung der Minute k+1 (wettessenAnzeigeSumme() zaehlt genau diesen Eintrag ueber die
  // folgenden rundenDauer Sekunden hoch) -- fertig sind also `aktuell` Minuten, nicht
  // `aktuell+1`. Die alte Formel liess Uhr und Minutenlabel eine Minute vorauslaufen: beim
  // Anpfiff stand "9:00 / MINUTE 2", waehrend die Tafeln die erste Minute zaehlten (Live-Bild
  // 03.11.: Bug "Minute 3/10" zu Callout "Durchgang 2/10"). Nach `done` (erst nach der letzten
  // Zaehlung, s. stepBuehne()) ist alles fertig.
  function wettessenMinutenFertig(){
    if(done)return BB().rundenN;
    const irgendeiner=TEILNEHMER[0];
    return irgendeiner?Math.max(0,irgendeiner.aktuell):0;
  }
  // BUEHNE MEHR INHALT (29.11.): Gang (0-basiert), fertige Minuten IM Gang und Minuten je Gang. Bei einem Gang: gang 0,
  // fertig = alle fertigen Minuten, N = rundenN (die alte Uhr).
  function wettessenGangLokal(art){
    const N=bnBlockN(art), m=wettessenMinutenFertig();
    const g=Math.min(bnBloecke(art)-1,Math.floor(m/N));
    return {gang:g, fertig:m-g*N, N};
  }
  function wettessenRestSek(art){
    const {fertig:minutenFertig,N}=wettessenGangLokal(art);
    const inLaufenderMinute=(buehneGruppenGroesse>1&&!done&&TEILNEHMER[0]&&TEILNEHMER[0].aktuell>=0)
      ?Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))):0;
    return Math.max(0,N*60-(minutenFertig*60+inLaufenderMinute*60));
  }
  // MINUTE x/10 (Uebersichts-Paket 03.11., PR 1): EINE Quelle fuer die kleine Zeile im Bug --
  // vorher stand dieselbe Zahl in Scoreline, Bug, Canvas-Uhr und zwoelfmal je Esser.
  function wettessenMinuteText(){
    const art=BB();
    if(TEILNEHMER[0]?.runden?.[0]?.ger){
      const {gang,fertig,N}=wettessenGangLokal(art);
      return WETTESSEN_GANG_NAMEN[gang].toUpperCase()+" · RUNDE "+Math.max(1,Math.min(N,fertig+(done?0:1)))+"/"+N;
    }
    if(bnBloecke(art)>1){
      const {gang,fertig,N}=wettessenGangLokal(art);
      return WETTESSEN_GANG_NAMEN[gang].toUpperCase()+" · MINUTE "+Math.max(1,Math.min(N,fertig+(done?0:1)))+"/"+N;
    }
    return "MINUTE "+Math.min(art.rundenN,wettessenMinutenFertig()+(done?0:1))+"/"+art.rundenN;
  }
  // TEAMSTAND IM BUG (Zone A): die Seitensumme in der Einheit des Tages, dieselbe geglaettete
  // Quelle wie #score (wettessenAnzeigeSumme()). Reiner Text fuer aktualisiereBbug().
  function wettessenBugStandHtml(seite){
    const s=[0,1].map(x=>TEILNEHMER.filter(u=>u.side===x).reduce((a,u)=>a+wettessenAnzeigeSumme(u),0));
    const einheit=wettessenIsoAktiv()?"<img src=\""+ENGINE_BILD_BASIS+"../sprites/arena/wettessen_teller_normal.png\" alt=\""+wettessenMenuWahl.n+"\" style=\"height:0.8em;vertical-align:-0.05em;image-rendering:pixelated\">":wettessenMenuWahl.einheit;   // 22.12.: Iso zeigt ein Teller-Symbol statt "Au"
    return "<span class=\"bbugstand\">"+wettessenTeamTexte(s[0],s[1])[seite]+" "+einheit+"</span>";
  }

  // SITZPLAETZE (S1): EINE Quelle statt zweier Literale -- die Figuren-/Wendetafel-/
  // Spotlight-Schleife in zeichneWettessen() UND der floats-Renderer am Ende der Funktion
  // muessen dieselbe Koordinate treffen (dasselbe Prinzip wie ispyFundortXY()/
  // showcaseBuzzerPos() oben). EIN TISCH: Heim links, Gast rechts derselben Reihe (statt
  // Heim oben/Gast unten wie beim generischen Zweig) -- leichte Staffelung (abwechselnd
  // WETTESSEN_ZIGZAG_Y tiefer) fuer die bis zu zwoelf Plaetze, exakt die "leichte
  // Staffelung", die der Gegencheck fuer 12 Plaetze an einem Tisch vorschlaegt (Abschnitt 5,
  // S1). REINE GEOMETRIE, liest nichts, das rr() zieht.
  //
  // TISCHDUELLE (Uebersichts-Paket 03.11., PR 3; Konzept Abschnitt 3.3, Variante B -- Chris'
  // Frage "oder sollten die spieler dort im 1v1 antreten?"): Heim und Gast sitzen ABWECHSELND,
  // Heim i neben Gast i -- jedes Nachbarpaar ist ein Duell mit Klammer und Abstand
  // (zeichneWettessen()), sechsmal 1 gegen 1 im selben Bild, ohne das Format (2-6 je Seite, Summe
  // zaehlt) anzufassen. Die Paarung folgt der Aufstellungsreihenfolge (TEILNEHMER je Seite,
  // bauBuehne(): gesetzte Aufstellung, sonst die Besten zuerst) -- bei ungleicher Kopfzahl
  // (lineup-roster-shortfall) bleibt der letzte Platz ohne Partner und ohne Klammer. Die
  // Staffelung (Zickzack) entfaellt: Paare brauchen eine gemeinsame Hoehe fuer die Klammer.
  // REINE GEOMETRIE, liest nichts, das rr() zieht; wettessenPaare() ist die EINE Quelle fuer
  // Sitzplaetze UND Klammern.
  const WETTESSEN_REIHE_Y=0.575, WETTESSEN_RAND=70, WETTESSEN_PAAR_INNEN=44, WETTESSEN_KLAMMER_DY=104;
  function wettessenPaare(){
    const heim=TEILNEHMER.filter(u=>u.side===0), gast=TEILNEHMER.filter(u=>u.side===1);
    const n=Math.max(heim.length,gast.length), paare=[];
    if(!n)return paare;
    const breite=(W-2*WETTESSEN_RAND)/n, innen=Math.min(WETTESSEN_PAAR_INNEN,breite*0.24);
    for(let i=0;i<n;i++){
      const mitte=WETTESSEN_RAND+breite*(i+0.5);
      paare.push({heim:heim[i]||null,gast:gast[i]||null,mitte,innen});
    }
    return paare;
  }
  function wettessenSitzplaetze(){
    const y=H*WETTESSEN_REIHE_Y, pos=new Map();
    for(const p of wettessenPaare()){
      if(p.heim)pos.set(p.heim.id,{x:p.mitte-p.innen,y});
      if(p.gast)pos.set(p.gast.id,{x:p.mitte+p.innen,y});
    }
    return pos;
  }

  // WENDETAFEL (S2): kleine "Kippziffernblatt"-Plakette hinter jedem Esser, Nathan's
  // Zaehltafel-Bildmotiv (Gegencheck Abschnitt 1.1: "hinter jedem Esser eine eigene, gut
  // sichtbare Zaehltafel") -- ein zweigeteiltes Rechteck (Trennlinie = Kipp-Falz) statt der
  // reinen Textzeile, die vorher an dieser Stelle stand.
  // ZWEIZEILIG (Uebersichts-Paket 03.11., PR 1): die Zahl gross (15 px), die Einheit des Tages
  // klein darunter -- EIN Element je Esser statt Tafel + Balken + "Min x/10" + Tempozeile.
  function zeichneWettessenTafel(x,y,zahl,einheit,betont){
    const b=58,h=32;
    ctx.fillStyle="#1c1108";ctx.fillRect(x-b/2,y-h/2,b,h);
    // W-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): `betont` markiert den Moment, in dem
    // die Tafel gerade um ein halbes Stueck umklappt -- ein kurzer Aufhellblitz statt
    // eines harten Zahlensprungs, s. Aufrufstelle (zeichneWettessen()).
    ctx.strokeStyle=betont?"rgba(242,193,78,.95)":"rgba(242,193,78,.6)";
    ctx.lineWidth=betont?1.6:1;ctx.strokeRect(x-b/2,y-h/2,b,h);
    ctx.strokeStyle="rgba(0,0,0,.5)";ctx.beginPath();ctx.moveTo(x-b/2,y+4);ctx.lineTo(x+b/2,y+4);ctx.stroke();
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="800 "+(betont?16:15)+"px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle=betont?"#fff6df":"#f2ede2";
    ctx.fillText(zahl,x,y-4);
    ctx.font="700 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="rgba(242,193,78,.9)";
    ctx.fillText(einheit,x,y+10);
  }

  // ================== WETTESSEN: ZEICHNUNG -- VIER ZONEN (Uebersichts-Paket 03.11., PR 1) ==========
  // docs/design/wettessen-uebersicht-format-1v1-03-11.md, Abschnitt 5.1. Chris (03.11.): "wettessen
  // sieht generell sehr unuebersichtlich aus". Befund 1.2 dort: HTML-Bug, HTML-Callout, das
  // Canvas-Band (0,115-0,205 H) und die Canvas-Uhr (0,275 H) lagen in denselben 130 px
  // uebereinander -- positioniereCallout() kennt nur #bbug/#ispyZugUhr/#bahnHud als Kanten, der
  // Callout stand deshalb in jeder zweiten Minute genau auf "VS"/Abstand/Uhr. Dazu fuenf Textzeilen
  // je Esser (60 Elemente bei 6 gegen 6), die Minute fuenfzehnmal im Bild, der Stand in drei
  // Waehrungen und ein "Magen-Meter", das keinen Magen, sondern die Uhr zeigte.
  //
  // JETZT VIER ZONEN:
  //   A  Kopf (HTML-Bug): Uhr in der Mitte, Teamstand in der Einheit des Tages an den Seiten,
  //      "MINUTE x/10" als kleine Zeile -- s. updateHudBuehne()/aktualisiereBbug().
  //   B  60-130 px: NUR der HTML-Callout und das Menueschild links aussen. Hier zeichnet der
  //      Canvas NICHTS mehr -- die alte Kopf-Uhr entfaellt (die Uhr steht im Bug), vom Uhr-Block
  //      bleibt nur der 10..1-Countdown der letzten zehn Sekunden (zeichneWettessenCountdown()).
  //   C  Der Tisch: je Esser GENAU Tafel (zweizeilig: Zahl gross, Einheit klein) und Namens-Chip
  //      in Teamfarbe. Balken, "Min x/10" (zwoelfmal dieselbe Zahl) und die Tempozeile entfallen.
  //   D  Bauchbinde am unteren Rand: Kopf an Kopf mit Abstand, Trend/Hochrechnung/"braucht +X"
  //      -- dieselben Funktionen wie im alten Band, nur dort, wo das Magen-Meter stand.
  // Rein zeichnerisch wie bisher: liest u.summe/u.aktuell/u.runden ueber dieselben Helfer
  // (wettessenAnzeigeSumme/wettessenWuerstchen/wettessenRestSek), schreibt nur viz*-Felder,
  // kein rr(). `miss-alle-disziplinen.mjs 24 wettessen` bleibt bit-identisch (0,910).
  const WETTESSEN_TAFEL_DY=60, WETTESSEN_NAME_DY=92, WETTESSEN_FLOAT_DY=34;
  function wettRundrect(x,y,w,h,r){
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
    ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
  }
  // NAMENS-CHIP in Teamfarbe (Zone C): ersetzt den konturierten 9,5-px-Schriftzug -- die Farbe
  // des Chips ist jetzt die zweite, vom Trikot unabhaengige Teamkennung am Platz (vorher das
  // Faehnchen am Stab, dessen Platz in PR 2 der Magen-Pegel bekommt).
  function zeichneWettessenNameChip(x,y,name,farbe){
    const txt=name.length>13?name.slice(0,12)+"…":name;
    ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const w=ctx.measureText(txt).width+12, h=13;
    ctx.fillStyle=farbe; wettRundrect(x-w/2,y-h/2,w,h,6.5); ctx.fill();
    ctx.fillStyle="#10141a"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(txt,x,y+0.5);
  }
  // MAGEN-PEGEL (PR 2, W-V3): 8 x 48 px, die Kapazitaetslinie K bei 70 % der Hoehe, damit der
  // Pegel sichtbar DARUEBER hinauslaufen kann (voll = ueber der Linie, rot). Unter 85 % gruen, kurz
  // vor der Mauer gelb. Ohne `u.mauerK` (Flag 0) wird nichts gezeichnet.
  const WETTESSEN_MAGEN_DX=-25, WETTESSEN_MAGEN_H=48, WETTESSEN_MAGEN_B=8, WETTESSEN_MAGEN_K=0.7;
  function zeichneWettessenMagen(x,y,u,gedimmt){
    if(!(u.mauerK>0))return;
    const gx=x+WETTESSEN_MAGEN_DX, gy0=y-30, gh=WETTESSEN_MAGEN_H, gw=WETTESSEN_MAGEN_B;
    const ra=u.aktuell>=0?u.runden[u.aktuell]:null;
    const anteil=(ra&&ra.ger?ra.fuell:wettessenAnzeigeSumme(u))/u.mauerK;
    const fuell=Math.min(1,anteil*WETTESSEN_MAGEN_K), hinter=anteil>1;
    ctx.globalAlpha=gedimmt;
    ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(gx,gy0,gw,gh);
    ctx.fillStyle=hinter?"#e0645f":(anteil>0.85?"#f2c14e":"#5fd38a");
    ctx.fillRect(gx,gy0+gh*(1-fuell),gw,gh*fuell);
    const ky=gy0+gh*(1-WETTESSEN_MAGEN_K);
    ctx.strokeStyle="rgba(242,193,78,.95)";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(gx-2,ky);ctx.lineTo(gx+gw+2,ky);ctx.stroke();
    // HINTER DER MAUER: der Rand pulsiert rot (W-V3 "roter Puls"), rein aus buehneT.
    const puls=hinter?0.55+0.45*Math.abs(Math.sin(buehneT*4)):0;
    ctx.strokeStyle=hinter?"rgba(230,67,46,"+(0.4+0.6*puls)+")":"rgba(0,0,0,.6)";
    ctx.lineWidth=hinter?1.5:1;ctx.strokeRect(gx,gy0,gw,gh);
    ctx.globalAlpha=1;
  }
  // STEMPEL UEBER DEM KOPF (PR 2): kleines Schild mit Grossbuchstaben in Signalfarbe; der
  // MAUER-Stempel kommt mit kurzem Aufpuls (Skalierung aus der Zeit seit der Enthuellung).
  const WETTESSEN_MAUER_STEMPEL_SEK=1.6;
  function zeichneWettessenStempel(x,y,u,art){
    const rAkt=(u.runden&&u.aktuell>=0)?u.runden[u.aktuell]:null;
    const seitMauer=u.vizMauerSeit!=null?(buehneT-u.vizMauerSeit):null;
    let txt=null, farbe=null, skala=1;
    if(u.vizGuertel){
      txt="GÜRTEL"; farbe="#b8780f";
    } else if(seitMauer!=null&&seitMauer<WETTESSEN_MAUER_STEMPEL_SEK){
      txt="MAUER"; farbe="#b4322a"; skala=1+0.35*Math.max(0,1-seitMauer/0.35);
    } else if(rAkt&&rAkt.ereignis===art.failWort&&!done){
      txt="PAUSE"; farbe="#6b6f7a";
    } else if(u.haltung==="sprint"&&bnLokal(art,u.aktuell)<WETTESSEN_SPRINT_MINUTEN&&!done){
      txt="SPRINT"; farbe="#1f7a4a";
    } else if(u.haltung==="schlussspurt"&&bnLokal(art,u.aktuell)+1>=WETTESSEN_SCHLUSS_AB_MINUTE&&!done){
      txt="SCHLUSSSPURT"; farbe="#b8780f";
    }
    if(!txt)return;
    ctx.save();ctx.translate(x,y-46);ctx.scale(skala,skala);
    ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const w=ctx.measureText(txt).width+10, h=12;
    ctx.fillStyle=farbe; wettRundrect(-w/2,-h/2,w,h,3); ctx.fill();
    ctx.fillStyle="#fff"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(txt,0,0.5);
    ctx.restore();
  }
  function zeichneWettessen(art){
    const sitz=wettessenSitzplaetze();

    // KOPF AN KOPF: die zwei Fuehrenden ueber BEIDE Seiten -- dieselbe Sortierung wie
    // WERTUNG_AUFTRITT (b.u.summe-a.u.summe), hier nur auf die ersten zwei gekappt. Traegt
    // sowohl das Spotlight (unten) als auch die Bauchbinde (zeichneWettessenBand()).
    const rangfolge=[...TEILNEHMER].sort((a,b)=>b.summe-a.summe);
    const erster=rangfolge[0]||null, zweiter=rangfolge[1]||null;
    const spotIds=new Set([erster,zweiter].filter(Boolean).map(u=>u.id));

    // SPOTLIGHT (S3), HINTER den Figuren gezeichnet: ein warmer Lichtkegel ueber den zwei
    // Fuehrenden-Plaetzen -- "das 1-gegen-1-Gefuehl ... ohne jemanden vom Tisch zu nehmen"
    // (Gegencheck Abschnitt 5, S3). Die uebrigen Plaetze werden nur LEICHT abgedunkelt
    // (0,82 statt 1 Alpha), nicht ausgeblendet -- am Tisch bleiben alle sichtbar.
    for(const u of [erster,zweiter]){
      if(!u)continue;
      const p=sitz.get(u.id); if(!p)continue;
      const beam=ctx.createRadialGradient(p.x,p.y-10,4,p.x,p.y-10,72);
      beam.addColorStop(0,"rgba(255,232,180,.30)");beam.addColorStop(1,"rgba(255,232,180,0)");
      ctx.fillStyle=beam;ctx.beginPath();ctx.arc(p.x,p.y-10,72,0,6.2832);ctx.fill();
    }

    for(const u of TEILNEHMER){
      const p=sitz.get(u.id); if(!p)continue;
      const x=p.x,y=p.y, side=u.side;
      const gedimmt=spotIds.has(u.id)?1:0.82;
      const c=side===0?css("--home"):css("--away");
      ctx.fillStyle=c;ctx.globalAlpha=0.20*gedimmt;
      ctx.beginPath();ctx.ellipse(x,y+19,16,6,0,0,6.3);ctx.fill();
      ctx.globalAlpha=gedimmt;

      // TELLERSTAPEL, VOR der Figur gezeichnet (liegt hinter ihr auf dem Tisch) --
      // dieselbe "je Durchgang ein Teller"-Idee wie platter.tsx' updateStackHeight(),
      // hier direkt aus u.aktuell statt einer animierten DOM-Ref abgeleitet.
      // BUEHNE MEHR INHALT (29.11.): je Gang ein neuer Stapel.
      const teller=bnBloecke(art)>1?(u.aktuell>=0?bnLokal(art,u.aktuell)+1:0):Math.max(0,Math.min(art.rundenN,u.aktuell+1));
      // NUR-PIXELLAB-AUDIT 17.11.: beim Gericht "Pfannkuchen" ist jeder Teller das bezahlte
      // PixelLab-Bild `wettessen_teller_normal` (32x20, gezeichnet 24x15). Das Bild zeigt einen
      // Pfannkuchenstapel -- bei Wuerstchen, Wings, Chili oder Austern waere es inhaltlich falsch,
      // dort bleiben die neutralen Ellipsen, bis ein leerer PixelLab-Teller bestellt ist. Der
      // Stapel steht RECHTS neben den Fuessen statt darunter: unter den Fuessen verdeckte die Figur
      // das Gericht, und die dunklen Tellerraender lasen sich wie eine Sprungfeder (Screenshot-
      // Vergleich, docs/design/pixellab-nur-neue-assets-17-11/). Deckend gezeichnet, damit die
      // unteren Teller nur als Rand unter dem oberen hervorschauen. Rueckfall: die alten Ellipsen.
      const tellerBild=(wettessenMenuWahl.n==="Pfannkuchen"&&aDa("wettessen_teller_normal"))?aBild.wettessen_teller_normal:null;
      for(let pl=0;pl<teller;pl++){
        if(tellerBild){
          ctx.globalAlpha=gedimmt;
          ctx.save(); ctx.imageSmoothingEnabled=false;   // Pixel-Look, keine Weichzeichnung beim Verkleinern
          ctx.drawImage(tellerBild,x+8,y+12-pl*2.2,24,15);
          ctx.restore();
          continue;
        }
        ctx.fillStyle="#f2ede2";ctx.strokeStyle="#b9ae9c";ctx.lineWidth=0.6;
        ctx.globalAlpha=gedimmt*(0.65+pl*0.03);
        ctx.beginPath();ctx.ellipse(x,y+22-pl*1.6,7,2.6,0,0,6.3);ctx.fill();ctx.stroke();
      }
      ctx.globalAlpha=gedimmt;

      // NAHAUFNAHME-LIGHT (PR 3, W-V7 "Regie auf die Geschichte"): die zwei Esser eines
      // Fuehrungswechsels wachsen fuer die laufende Minute um 18 % (um die Fuesse skaliert) --
      // die Kamera geht zum Duell, ohne das Bild zu beschneiden. u.vizZoomSeit setzt
      // wettessenMinuteBewerten(), reines viz*-Feld.
      const zoom=(u.vizZoomSeit!=null&&(buehneT-u.vizZoomSeit)<art.rundenDauer)?1.18:1;
      if(zoom>1){ ctx.save(); ctx.translate(x,y+20); ctx.scale(zoom,zoom); ctx.translate(-x,-(y+20)); }
      zeichneSprite(ctx,u,x,y);

      // LATZ-SERVIETTE am Hals -- platter.tsx' Serviette-Motiv. W-F2: der Farbstreifen
      // kommt aus dem Gericht des Tages (wettessenMenuWahl.servFarbe).
      for(let s=0;s<4;s++){
        ctx.fillStyle=s%2===0?"#f2ede2":wettessenMenuWahl.servFarbe;
        ctx.fillRect(x-7+s*3.5,y-21,3.2,5);
      }
      // SENFGUERTEL (PR 3, W-V8): der Tagesbeste nach der Nachzaehlung (stepWettessen()).
      if(u.vizGuertel){
        ctx.fillStyle="#f2c14e";ctx.fillRect(x-11,y+1,22,5);
        ctx.fillStyle="#b4322a";ctx.fillRect(x-3,y,6,7);
      }
      if(zoom>1)ctx.restore();

      // MAGEN-PEGEL (Uebersichts-Paket 03.11., PR 2, W-V3 "Der Bauch"): links neben der Figur,
      // dort, wo bis PR 1 das Faehnchen stand. Fuellstand = dieselbe geglaettete Anzeige-Summe
      // wie die Tafel gegen die Kapazitaet `u.mauerK` (wettessenMauerSetz(), Flag >= 1) -- der
      // Rundeneintrag fuehrt `fuell` als kumulierte Punktsumme, also ist die Tafelzahl der
      // Fuellstand. Ueber der Kapazitaetslinie wird der Pegel rot: "voll, ab jetzt isst nur
      // noch der Wille". Reine Ablesung, kein rr().
      zeichneWettessenMagen(x,y,u,gedimmt);

      // KAU-/SCHLING-WIPPER: ein kleiner, an vizEssPhase gebundener Ausschlag, damit ein
      // wartender Esser nicht als Standbild einfriert (Anti-Freeze wie stepFechten()s vizFechtBob).
      const essPhase=u.vizEssPhase, essT=u.vizEssT||0;
      let wipp=0;
      if(essPhase==="schlingen")wipp=Math.sin(essT*26)*2.2;
      else if(essPhase==="kauen")wipp=Math.sin(essT*18)*1.4;
      if(wipp){
        ctx.save();ctx.translate(x,y-8+wipp);
        ctx.fillStyle="rgba(0,0,0,.18)";ctx.beginPath();ctx.ellipse(0,0,5,3,0,0,6.3);ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha=1;

      // STEMPEL UEBER DEM KOPF (PR 2): genau EINER je Esser, in dieser Rangfolge -- MAUER (1,6 s
      // nach der Enthuellung, in der er voll ist), PAUSE (die ganze Minute, in der er "kurz
      // pausieren muss" -- Chris' Wort fuer den Fehlschlag), SPRINT (Minute 1-4, W-V4) oder
      // SCHLUSSSPURT (ab Minute 8, W-V4). Gleichmaessig ist der Standard und traegt kein Schild;
      // vor Minute 8 ebenso wenig der Schlussspurt (zwoelf Dauer-Schilder waeren wieder Laerm).
      zeichneWettessenStempel(x,y,u,art);

      // WENDETAFEL, EINHEIT DES TAGES (S2/W-F2): reine Anzeige-Skala aus u.summe
      // (wettessenWuerstchen()), NICHT die Wertung selbst. Zaehlt stetig hoch (W-B1,
      // wettessenAnzeigeSumme()); `betont` markiert das Umklappen um ein halbes Stueck --
      // kurzer Klick + Aufhellblitz statt eines stillen Zahlensprungs.
      const wuJetzt=wettessenWuerstchen(wettessenAnzeigeSumme(u));
      if(u.vizWuLetzte!==wuJetzt){
        if(u.vizWuLetzte!=null) sfx("wettessen","klapp");
        u.vizWuFlipSeit=buehneT; u.vizWuLetzte=wuJetzt;
      }
      // PR 3 (W-V8 Nachzaehlung): nach der Hupe blitzt jede Tafel noch einmal, von hinten nach
      // vorn (u.vizZaehlSeit aus stepWettessen(), Nachlauf-Uhr statt des nach `done`
      // eingefrorenen buehneT).
      const betontWu=(u.vizWuFlipSeit!=null&&(buehneT-u.vizWuFlipSeit)<0.15)
        ||(u.vizZaehlSeit!=null&&(wettessenNachlaufT-u.vizZaehlSeit)<0.3);
      zeichneWettessenTafel(x,y+WETTESSEN_TAFEL_DY,wettessenWuerstchenText(wuJetzt),wettessenMenuWahl.n.toUpperCase(),betontWu);
      zeichneWettessenNameChip(x,y+WETTESSEN_NAME_DY,u.n,c);
    }

    // TISCHDUELLE (PR 3): Klammer unter jedem vollstaendigen Paar, dazu der Abstand im direkten
    // Duell in der Einheit des Tages, Vorzeichen in der Farbe der fuehrenden Seite. Dieselbe
    // geglaettete Anzeige-Summe wie die Tafeln, kein rr().
    const ky=H*WETTESSEN_REIHE_Y+WETTESSEN_KLAMMER_DY;
    for(const p of wettessenPaare()){
      if(!p.heim||!p.gast)continue;
      const a=wettessenWuerstchen(wettessenAnzeigeSumme(p.heim)), b=wettessenWuerstchen(wettessenAnzeigeSumme(p.gast));
      const d=a-b, x0=p.mitte-p.innen, x1=p.mitte+p.innen;
      ctx.strokeStyle="rgba(255,255,255,.5)";ctx.lineWidth=1.2;
      ctx.beginPath();ctx.moveTo(x0,ky-5);ctx.lineTo(x0,ky);ctx.lineTo(x1,ky);ctx.lineTo(x1,ky-5);ctx.stroke();
      const gleich=Math.abs(d)<0.001;
      const txt=gleich?"±0":(d>0?"+":"−")+wettessenWuerstchenText(Math.abs(d));
      const farbe=gleich?"#9aa6b6":(d>0?css("--home"):css("--away"));
      ctx.font="800 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const bw=ctx.measureText(txt).width+10;
      ctx.fillStyle="rgba(10,6,4,.85)"; wettRundrect(p.mitte-bw/2,ky+1,bw,12,3); ctx.fill();
      ctx.fillStyle=farbe; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,p.mitte,ky+7.5);
    }

    zeichneWettessenBand(erster,zweiter,art);
    zeichneWettessenCountdown(art);

    // SCHWEBEZAHLEN "+Delta" (stepBuehne() setzt den Text, fuer Wettessen in der Einheit des
    // Tages): UEBER der Tafel des Essers, nicht mehr bei p.y-30 im Publikum der Kulisse.
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 12px":"600 11px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";ctx.textBaseline="alphabetic";
      if(f._teilnehmer!=null){
        const u=TEILNEHMER.find(x=>x.id===f._teilnehmer);
        const p=u?sitz.get(u.id):null;
        if(p)ctx.fillText(f.txt,p.x,p.y+WETTESSEN_FLOAT_DY-((1-f.life)*12));
      }
      ctx.globalAlpha=1;
    }
  }

  // BAUCHBINDE "KOPF AN KOPF" (Zone D): die zwei Fuehrenden ueber beide Teams mit Name, Stand
  // und Abstand, dazu EINE Kontextzeile -- "LETZTE MINUTE: X braucht +N" (W-B3), sonst der
  // Tempo-Trend "holt auf"/"faellt zurueck" (W-B2), sonst die Hochrechnung "auf Kurs fuer N"
  // (W-B4). Inhaltlich das alte Band, nur am unteren Rand als Lower Third, damit die Kopfzone
  // dem Callout gehoert. Liest ausschliesslich u.summe/u.side/u.n/u.runden, aendert nichts.
  function zeichneWettessenBand(erster,zweiter,art){
    if(!erster||!zweiter)return; // Wettessen hat min. 2 je Seite; defensiv trotzdem.
    const restSek=art?wettessenRestSek(art):null;
    const letzteMinute=restSek!=null&&restSek<=60&&!done;
    const bx0=W*0.07, bx1=W*0.93, bandY0=H-44, bandY1=H-8, mitteY=(bandY0+bandY1)/2;
    ctx.fillStyle=letzteMinute?"rgba(60,10,8,.82)":"rgba(10,6,4,.80)";
    ctx.fillRect(bx0,bandY0,bx1-bx0,bandY1-bandY0);
    ctx.strokeStyle=letzteMinute?"rgba(230,67,46,.7)":"rgba(242,193,78,.55)";
    ctx.lineWidth=1;ctx.strokeRect(bx0,bandY0,bx1-bx0,bandY1-bandY0);
    ctx.textBaseline="alphabetic";
    ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillStyle=letzteMinute?"rgba(255,150,130,.95)":"rgba(242,193,78,.85)";
    ctx.textAlign="left";ctx.fillText(letzteMinute?"LETZTE MINUTE":"KOPF AN KOPF",bx0+10,bandY0-3);

    const zeile=(u,links)=>{
      const c=u.side===0?css("--home"):css("--away");
      const tx=links?bx0+14:bx1-14;
      ctx.textAlign=links?"left":"right";
      ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle=c;
      ctx.fillText(u.n.length>18?u.n.slice(0,17)+"…":u.n,tx,mitteY-5);
      ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#dfe6ef";
      ctx.fillText(wettessenWuerstchenText(wettessenWuerstchen(wettessenAnzeigeSumme(u)))+" "+wettessenEinheitName(),tx,mitteY+9);
    };
    zeile(erster,true); zeile(zweiter,false);

    ctx.textAlign="center";
    const abstandJetzt=wettessenWuerstchen(wettessenAnzeigeSumme(erster))-wettessenWuerstchen(wettessenAnzeigeSumme(zweiter));
    ctx.font="800 13px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f2c14e";
    ctx.fillText(abstandJetzt<=0?"punktgleich":"+"+wettessenWuerstchenText(abstandJetzt),W/2,mitteY-4);

    // KONTEXTZEILE (eine von dreien, dieselbe Position, 9,5 px -- Mikrotext-Fund 30.09.: nie
    // unter 9 px).
    ctx.font="700 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
    if(letzteMinute){
      // "braucht +X" gegen den STAND VOR DER LETZTEN MINUTE, damit die Zahl waehrend der
      // laufenden letzten Minute nicht mitspoilert (Broadcast-Optik-Papier 2.2/4.3).
      // BUEHNE MEHR INHALT (29.11.): die letzte Minute des laufenden Gangs (bei einem Gang = die letzte Minute).
      const vorLetzter=(u)=>(u.aktuell>=0&&u.runden[u.aktuell]&&bnLokal(art,u.aktuell)===bnBlockN(art)-1)
        ?(u.summe-u.runden[u.aktuell].punkte):u.summe;
      const luecke=wettessenWuerstchen(vorLetzter(erster))-wettessenWuerstchen(vorLetzter(zweiter));
      if(luecke>0){
        ctx.fillStyle="#ff9a7a";
        ctx.fillText((zweiter.n.split(" ")[0]||"?")+" braucht +"+wettessenWuerstchenText(luecke),W/2,mitteY+10);
      }
    } else {
      const vorMinute=(u)=>(u.aktuell>=0&&u.runden[u.aktuell])?(u.summe-u.runden[u.aktuell].punkte):u.summe;
      const abstandVorher=wettessenWuerstchen(vorMinute(erster))-wettessenWuerstchen(vorMinute(zweiter));
      const trend=abstandJetzt-abstandVorher;
      if(Math.abs(trend)>=1){
        ctx.fillStyle=trend<0?"#5fd38a":"#e0645f";
        ctx.fillText((zweiter.n.split(" ")[0]||"?")+(trend<0?" holt auf":" fällt zurück"),W/2,mitteY+10);
      } else {
        // Hochrechnung NUR aus bereits gezeigten Minuten (W-V6/W-B4), nie aus der Zukunft.
        const minutenFertig=Math.max(0,erster.aktuell+1);
        if(minutenFertig>0){
          const aufKurs=Math.round(wettessenWuerstchen(erster.summe)/minutenFertig*art.rundenN);
          ctx.fillStyle="#9aa6b6";
          ctx.fillText((erster.n.split(" ")[0]||"?")+" auf Kurs für "+aufKurs,W/2,mitteY+10);
        }
      }
    }
  }

  // GROSSER COUNTDOWN 10..1 IN DER BILDMITTE (W-B3) -- der einzige Rest der alten Canvas-Uhr.
  // Die laufende Uhr selbst steht im Bug (updateHudBuehne(): #clock aus wettessenRestSek()),
  // damit Wettessen wie jede Disziplin GENAU EINE sichtbare Uhr hat (Broadcast-Audit 30.09.,
  // Punkt 10) und die Kopfzone frei fuer den Callout bleibt. Rein aus restSek, kein rr().
  function zeichneWettessenCountdown(art){
    const restSek=wettessenRestSek(art);
    if(!(restSek<=10&&restSek>0))return;
    const restGanz=Math.ceil(restSek-0.001);
    const bruch=restSek-Math.floor(restSek);
    const puls=1+0.22*Math.sin(bruch*Math.PI);
    ctx.save();
    ctx.translate(W/2,H*0.42);ctx.scale(puls,puls);
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="900 52px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.lineWidth=4;ctx.strokeStyle="rgba(0,0,0,.7)";ctx.lineJoin="round";
    ctx.strokeText(String(restGanz),0,0);
    ctx.fillStyle="#e6432e";ctx.fillText(String(restGanz),0,0);
    ctx.restore();
  }

