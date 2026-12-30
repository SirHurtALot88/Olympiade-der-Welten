  function zeichneSpurt(){
    // <hash-aus> CLIMBING MAUERSTURM (65-07): eigene Buehne, reine Anzeige (erst, wenn die Rechnung zwei Burgen fuehrt)
    if(bahnMauersturmAktiv&&MS&&MS.burgen){ mauersturmZeichnen(); return; }
    if(cv.dataset.mwb){ delete cv.dataset.mwb; cv.title=""; }
    // </hash-aus>
    if(typeof tkLive!=="undefined"&&tkLive&&bahnDisc==="takeshis-castle"){ tkLiveZeichnen(); return; }   // Takeshi-Pool (63-12): eigene Iso-Welt
    // <hash-aus> SPURT ISO (65-03): nur mit Schalter, reine Anzeige
    if(spiIsoAn()){ spiZeichnen(); return; }
    if(stiAn()){ stiZeichnen(); return; }
    // </hash-aus>
    zeichneBoden();
    // DIE HATZ (s. BAHN_FLAGS/stepSpurtHatz): nur die zusaetzliche Bedrohungs-Zeichnung,
    // ohne `bahnHatzAktiv` ist das ein No-Op -- die Figuren selbst zeichnet der Rest dieser
    // Funktion unveraendert (u.raus/u.pos tragen die Hatz-Information schon, s. dort).
    if(bahnHatzAktiv)zeichneHatzUeberlagerung();
    // HYROX-STATIONEN (s. BAHN_FLAGS/stepSpurtHyrox): No-Op ausserhalb des Formats,
    // dasselbe Muster wie der Hatz-Zweig direkt darueber.
    if(bahnHyroxAktiv)zeichneHyroxUeberlagerung();
    // TEAM-FEIER STAFFEL (Konzept 3.3): Teamfarben einmal je Frame (Befund B5). Nur Staffel --
    // jede andere Bahn zeichnet ohne Feier-Publikum und bleibt Zeichen fuer Zeichen wie vorher.
    const staffelFeier=!!BA().staffel;
    if(staffelFeier)teamFeierFarbenLesen();
    // AUF DER ROUTE nach Bildschirm-y sortiert zeichnen: wer weiter unten steht, ueberdeckt
    // den, der weiter oben steht — dieselbe Tiefenstaffelung wie im Feldspiel. Auf der
    // geraden Bahn gibt es nichts zu staffeln (jede Spur hat ihre eigene Zeile), dort
    // bleibt die Reihenfolge unveraendert.
    const zfSeiteAn=zfSeite();      // Zeitfahren-Seitenansicht (Task #155): eine Strasse, Tiefenstaffelung wie auf der Route
    const zfIsoAn=zfSeiteAn&&zfIso(); // Zeitfahren in der Iso-Welt (61-09): Reihenfolge nach Bodentiefe, Szene eingeflochten
    // Seitenansicht: der Fokus-Laeufer (dem die Kamera folgt) wird ZULETZT gezeichnet, steht also nie hinter einem
    // Nebenmann (Rework 16.11.); unter den uebrigen bleibt die Tiefenstaffelung nach y.
    const reihe=zfIsoAn?[...LAEUFER].sort((a,b)=>zfIsoSchluessel(a,rennFertig.indexOf(a))-zfIsoSchluessel(b,rennFertig.indexOf(b))||(a.id||0)-(b.id||0)):(istRoute()||istHyroxHalle()||zfSeiteAn)?[...LAEUFER].sort((a,b)=>(zfSeiteAn?((a.id===bahnFokus)-(b.id===bahnFokus)):0)||laeuferXY(a).y-laeuferXY(b).y):LAEUFER;
    // Die Figur waechst mit der Kamera, damit sie auf einer bei 3,4x 190 px breiten Route
    // nicht als 32-px-Sprite verloren geht. Bei Zoom 1 ist sie so gross wie bisher.
    // Name, Plan und Sterne bleiben im Bildschirmraum, skalieren also NICHT mit.
    // Seitenansicht: die Figur waechst ein wenig mit dem Zoom der Folgekamera (Rework 16.11., bei Zoom 2,3 um 1/5).
    const sk0=istHyroxHalle()?Math.min(1.35,0.75+0.15*cam.zoom):(istRoute()?Math.min(1.3,0.9+0.12*cam.zoom):(zfSeiteAn?(zfIsoAn?zfIsoFigur():Math.min(1.2,0.95+0.11*cam.zoom)):1));
    // ETIKETTEN-KOLLISIONSVERMEIDUNG (Broadcast-Audit Runde 2, Punkt 14, 30.09.): dasselbe
    // Muster wie Phase 5 im Kampf (draw()s labelPositionen/labelVersatz, s. dortiger
    // Kommentar) -- hier fuer die Bahn uebernommen, wo es bislang GAR KEINE Kollisions-
    // vermeidung gab (Audit Bild 12/13: an einer Takeshi-Falle bzw. der Time-Trial-
    // Ziellinie stapelten sich Name/Plan/Platz mehrerer Laeufer und der GEIST-Marker exakt
    // uebereinander). Jede weitere Figur, die einem schon gezeichneten Laeufer in x/y zu
    // nahe kommt, staffelt ihren GESAMTEN Etikettenblock (Name/Plan/Badge-Zeile) um eine
    // Zeilenhoehe weiter vom Kopf weg -- gedeckelt bei BAHN_LABEL_MAX_VERSATZ, damit ein
    // Zehnerpulk (Takeshi-Falle) keinen unlesbar hohen Turm aufbaut, sondern die
    // ueberzaehligen Etiketten ab dort denselben Versatz teilen. Frei stehende Laeufer
    // (Normalfall) bekommen Versatz 0 und damit exakt dieselbe Position wie vorher. Reine
    // Anzeige: liest nur die schon berechneten Bildschirmpositionen aus laeuferXY(),
    // schreibt nichts in u.pos/u.fertig/rr()/MOTOREN[...].wert() zurueck.
    //
    // POD-NACHBESSERUNG (Visueller Audit 16.11., Task #152): die 11-px-Zeilenhoehe oben war
    // an EINER Namenszeile bemessen, nicht am ganzen Etikettenblock -- Plan-/Namens-/Punkte-
    // Zeile liegen aber 10-11 px AUSEINANDER (y-40/-30/-19, s. die drei schrift()-Aufrufe
    // unten), der Block ist also rund 21 px hoch. Mit nur 11 px Versatz je Stufe rutschte
    // die PUNKTEZEILE des naechsten Laeufers (y-19-dy) exakt auf die NAMENSZEILE (y-30) des
    // vorigen -- zwei verschiedene Laeufer-Zeilen UEBEREINANDER statt sauber gestapelt (Beleg:
    // docs/design/bahn-pod-label-ueberlappung-16-11/takeshi-vorher.png, ein dichter
    // Pulk aus 24 Laeufern an der ersten Takeshi-Station wird zu einem unlesbaren Textblock).
    // Im DUELL (`bahnPodKader` null) bleiben beide Konstanten unveraendert (11/3) -- bit-
    // identisch zum Vorherstand, weil dort nie mehr als eine Handvoll Laeufer kollidieren
    // (Audit-Beleg war ohnehin "Zehnerpulk", nie real im 1v1). Nur wenn ein Bahn-Pod sichtbar
    // ist (Staffel/Takeshi's Castle mit vier Teams, bis zu 4xk Laeufer auf derselben Bahn)
    // wird die Stufenhoehe auf die volle Blockhoehe angehoben (kein Zeilen-Verschnitt mehr)
    // und die Zahl der Stufen verdoppelt (3 -> 7), weil ein Pod-Pulk routinemaessig groesser
    // ist als die Zweier-/Dreier-Haeufchen, fuer die der alte Deckel gedacht war. Reine
    // Zeichenkonstanten -- aendert nichts an laeuferXY()/wert()/rr(), nur WIE weit ein
    // Etikett vom Kopf weg gezeichnet wird.
    const BAHN_LABEL_KLUSTER_DX=42,BAHN_LABEL_KLUSTER_DY=20,
      // QA 16.11. (Fix-Paket C): auch das Takeshi-DUELL (zwoelf Laeufer auf der Route, sechs je Seite)
      // gehoert in die grosse Stufung -- mit 11px/3 Stufen lagen die Zeilen im Startpulk uebereinander.
      BAHN_LABEL_ZEILENHOEHE=(bahnPodKader||zfSeiteAn||BA().takeshi)?22:11,        // Seitenansicht: zwoelf Laeufer auf EINER Strasse, ganzer Etikettenblock je Stufe
      BAHN_LABEL_MAX_VERSATZ=(bahnPodKader||BA().takeshi)?7:(zfSeiteAn?4:3);
    const bahnLabelPositionen=[];
    // ZWEITE HAELFTE DESSELBEN MUSTERS (wie labelSchwebeBoxen im Kampf): die tatsaechlich
    // gezeichnete Box der beiden breitesten Zeilen -- Name und die Platz-/Status-Zeile --
    // damit Schwebetexte weiter unten ihnen ausweichen, statt sie zu ueberdecken.
    const bahnLabelSchwebeBoxen=[];
    // Klassenfarben der Rollen-Marke am Namen (Spurt): dieselben vier Gruppen wie KLASSENFARBE (20-03), Farben aus der Bahn-Palette.
    const SPURT_KLASSENTON={rot:"#e0685f",gruen:"#6fe0a0",blau:"#78beff",gelb:"#e0c46a"};
    const zfSchnaufListe=[];     // Seitenansicht: Atemwolken werden nach ALLEN Figuren gezeichnet, damit keine Nachbarfigur sie ueberdeckt
    const zfZielListe=[];        // Seitenansicht: Etiketten der Eingelaufenen, nach allen Figuren mit Kollisionsvermeidung gezeichnet (zeichneZfZielEtiketten)
    zfEtik=[];
    // Vorgemerkte Etikettentexte (s. `ctx.fillText=bahnTextMerkF` in der Laeuferschleife unten).
    const bahnSpaeteTexte=[], bahnTextOrigF=ctx.fillText, bahnTextOrigS=ctx.strokeText;
    // <hash-aus> O44 (13.12.): Besitzer-Marken fuer die Etiketten-Entzerrung (reine Anzeige, kein rr(), nichts am Laeuferobjekt).
    const bahnTextBesitzer=[];
    // </hash-aus>
    // LESBARKEIT TAKESHI-POD (Welle 4, 22.11., Chris: "unuebersichtlich"): bei 24 Laeufern auf einer Route stapelten
    // sich 24 dreizeilige Etiketten. Im Vier-Team-Pod tragen nur noch die Hauptdarsteller Name/Plan/Punkte: das eigene
    // Team (`bahnEigeneSeite`), der Fuehrende JEDES Teams und alle im Ziel. Alle anderen bekommen eine kleine Marke in
    // Teamfarbe ueber dem Kopf (Teamzugehoerigkeit bleibt lesbar), der Name steht weiter im Ticker und der Wertung.
    // Liest nur u.pos/u.seite/u.fertig/u.raus, schreibt nichts zurueck; Menge in WeakSet-freier Lokalvariable je Bild.
    const takeshiHaupt=new Set();
    const podLesbar=!!BA().takeshi&&bahnPodAnzeigeAktiv()&&LAEUFER.length>12;
    if(podLesbar)takeshiHauptdarsteller(takeshiHaupt);   // Fuehrende je Team (61-04)
    let bahnTextAus=false;
    const bahnTextMerk=(fuell)=>(t,x,y)=>{
      if(bahnTextAus)return;
      bahnSpaeteTexte.push({fuell,t,x,y,font:ctx.font,fs:ctx.fillStyle,ss:ctx.strokeStyle,lw:ctx.lineWidth,
        ga:ctx.globalAlpha,ta:ctx.textAlign,tb:ctx.textBaseline,lj:ctx.lineJoin,fi:ctx.filter});
    };
    const bahnTextMerkF=bahnTextMerk(true), bahnTextMerkS=bahnTextMerk(false);
    const takeshiStartListe=[];   // Takeshi: wer noch am Start steht (takeshiStartfeldZeichnen, 61-04)
    // FOLGEKAMERA (Rework 16.11.): Startnummer = Platz in der Startreihenfolge, dieselbe Zaehlung wie die Chips der
    // Laeuferwahl (zeitfahrenFokusReihe). Wer nicht der Fokus ist, traegt im Bild nur dieses Namensschild.
    const zfNr=new Map();
    if(zfSeiteAn)zeitfahrenFokusReihe().forEach((o,i)=>zfNr.set(o.id,i+1));
    // Opus-Review #1526: try/finally, damit eine Exception in der Etikettenberechnung (burgpunkte, fmtZielzeit ...)
    // die ueberschriebenen ctx.fillText/strokeText nicht auf dem Kontext stehen laesst (sonst fehlen alle Texte des Bildes).
    // Annahme beim verzoegerten Zeichnen: Transform, Clip, shadow* und globalCompositeOperation werden NICHT mitgemerkt --
    // zwischen Vormerken und Zeichnen darf deshalb kein translate/Schatten um die Etiketten gelegt werden.
    try{
    for(const u of reihe){
      // <hash-aus> O44: ab hier gehoeren die vorgemerkten Etikettentexte diesem Laeufer.
      bahnTextBesitzer.push({von:bahnSpaeteTexte.length,u});
      // </hash-aus>
      const platz=rennFertig.indexOf(u);
      if(zfIsoAn)zfIsoSzeneBis(zfIsoSchluessel(u,platz));   // alles, was hinter ihm liegt und ihn nicht verdecken darf, ist jetzt gemalt
      let {x,y}=laeuferXY(u);
      if(zfIsoAn&&u.fertig==null)zfIsoLaeuferMerken(u,x,y,sk0);   // fuer Klicks auf Laeufer im Bild
      // WARTENDE AM START (Seitenansicht, Task #155): zwoelf Namen auf einem Podest waren der "Textsalat".
      // Nur der naechste Starter traegt Etiketten (und von den Eingelaufenen nur die letzten drei plus der Hot Seat), die uebrigen sind schlichte Figuren (die
      // Rampenuhr nennt den Naechsten ohnehin). `zfWk` -1 = steht nicht auf der Rampe.
      const zfWk=(zfSeiteAn&&u.fertig==null&&(u.startT||0)>rennT)?zfWarteIndex(u):-1;
      if(zfWk>=ZF_RAMPE_SICHT&&u.id!==bahnFokus&&!zfRfRasterVon(u))continue;   // 61-12 (R3): in der Aufstellung des Massenstarts stehen alle zwoelf sichtbar     // mehr als fuenf Wartende passen nicht aufs Podest, die uebrigen stehen dahinter (Rampenuhr zaehlt sie)
      const zfFokusU=zfSeiteAn&&u.id===bahnFokus;                          // der Laeufer, dem die Kamera folgt
      const zfFremd=zfSeiteAn&&!zfIsoAn&&!zfFokusU&&u.fertig==null;                  // unterwegs oder auf der Rampe, aber nicht im Fokus: nur Startnummer, gedaempft
      const zfBlase=zfFokusU&&!zfIsoAn&&u.fertig==null;                              // der Fokus traegt die Blase statt Name/Plan (auf der Rampe mit dem Countdown)
      const zfLabelAus=zfIsoAn||!zfFokusU&&(zfWk>=1||zfFremd||(zfSeiteAn&&u.fertig!=null&&platz>=0&&platz<rennFertig.length-1&&u.id!==bahnHotSeatId));
      let bahnLabelVersatz=0;
      if(!zfLabelAus)for(const p of bahnLabelPositionen){
        if(Math.abs(x-p.x)<BAHN_LABEL_KLUSTER_DX&&Math.abs(y-p.y)<BAHN_LABEL_KLUSTER_DY)bahnLabelVersatz++;
      }
      bahnLabelVersatz=Math.min(bahnLabelVersatz,BAHN_LABEL_MAX_VERSATZ);
      // QA 16.11. (Fix-Paket C): STAFFEL-WARTEZONE -- die Wartenden stehen im Abstand von ~25px
      // uebereinander, ihr dreizeiliger Etikettenblock (Plan/Name/Zahl) ist 21px hoch und die
      // naechste Figur malt ueber die Zeilen der vorigen. Wer einen Wartenden nahe ueber/unter
      // sich hat, zeigt nur noch seinen Namen (die Plan-Zeile entfaellt, s. unten); der erste
      // der Reihe behaelt den vollen Block.
      let wartePulkNah=0;
      if(!zfLabelAus&&BA().staffel&&!u.aktiv&&u.fertig==null)for(const p of bahnLabelPositionen){
        if(Math.abs(x-p.x)<BAHN_LABEL_KLUSTER_DX&&Math.abs(y-p.y)<60)wartePulkNah++;
      }
      if(!zfLabelAus)bahnLabelPositionen.push({x,y});
      const bahnLabelDy=bahnLabelVersatz*BAHN_LABEL_ZEILENHOEHE;
      // TT-2: HOT SEAT (broadcast-optik-bahn-27-09.md Abschnitt 2.3). Der aktuelle
      // Bestzeithalter bekommt eine eigene, erhoehte Stelle -- ein Podest -- statt in der
      // Ziel-Warteschlange unterzugehen. Reine Positions-Verschiebung fuer DIESE Zeichnung;
      // `rennFertig`/`laeuferXY()`/`bahnRangliste()` bleiben unberuehrt, `platz` (seine
      // Reihenfolge in der Warteschlange) zaehlt normal weiter mit.
      const hotSeat=BA().startAbstand&&u.fertig!=null&&u.id===bahnHotSeatId;
      if(hotSeat&&!zfIsoAn){
        y-=34;
        ctx.fillStyle="rgba(40,30,10,.55)"; ctx.fillRect(x-16,y+38,32,6);
        ctx.fillStyle="rgba(120,90,30,.8)"; ctx.fillRect(x-11,y+32,22,8);
      }
      // AN DER ZIELLINIE WARTEND (nur Staffel, Abschnitt 3 des Recherche-Dokuments):
      // etwas kleiner und gedimmt, damit auf einen Blick klar ist, wer GERADE
      // laeuft — ihre Eignung bleibt trotzdem lesbar (Namenszeile/HUD unveraendert).
      // Der NAECHSTE am Start (s. staffelNaechsterAmStart) steht startklar in voller Groesse und Farbe.
      const wartet=BA().staffel && !u.aktiv && u.fertig==null && !staffelNaechsterAmStart(u);
      // AUSGESCHIEDEN: GEDIMMT UND ENTSAETTIGT STATT WIE EIN AKTIVER LAEUFER (Opus-Review
      // 27.09.). `u.raus` (exklusiv Takeshi's Castle, s. nervenKosten-Zweig in stepSpurt
      // ":30329") blieb hier bisher ungeprueft -- ein Ausgeschiedener stand seither an
      // seiner Ausscheide-Position bewegungslos, aber in vollen Farben und derselben
      // Groesse wie jeder Laufende, ununterscheidbar von jemandem, der nur kurz stolpert.
      // Dieselbe Dimm-Mechanik wie beim wartenden Staffel-Laeufer oben (`wartet`), nur
      // deutlich staerker (0,4 statt 0,72) und mit `ctx.filter` zusaetzlich entsaettigt --
      // reine Anzeige, liest nur das bestehende, schon von stepParcours gesetzte Feld
      // (`u.vizZustand==="ausgeschieden"`, ":30872"), schreibt nichts, aendert nichts an
      // wert()/rr()/rho.
      const raus=!!u.raus&&!zfSchiriBleibt(u);   // 61-14: der des Feldes Verwiesene bleibt bis zum Ende des Urteils voll sichtbar, danach grau
      const sk=(wartet||zfFremd)?sk0*0.88:sk0;
      // TEAM-FEIER STAFFEL (Konzept 3.3): wer gerade nicht laeuft, ist Publikum (Wartende im
      // Innenfeld, nach dem Ziel die eingelaufene Mannschaft, s. staffelFeierBild()).
      // Huepfer (teamFeierHaltung) + Anfeuern-Welle (staffelAnfeuernDy) gehen als reiner
      // Zeichen-Versatz in den Bewegungs-Transform unten (Befund B1: die Sprite-Uhr steht auf
      // der Bahn). Waehrend einer EIGENEN Feier faellt die 0,72-Dimmung der Wartenden weg --
      // sonst verpufft der Jubel im Grau. Die Rechnung steht in staffelFeierBild() (eine
      // Quelle fuer Zeichnung und Sonde window.__arena.staffelFeierProbe()).
      const feierBild=staffelFeier?staffelFeierBild(u):null;
      const feierDy=feierBild?feierBild.dy:0;
      const dimAlpha=raus?0.4:(zfFremd?0.82:(wartet&&!(feierBild&&feierBild.feiert)?0.72:1));
      ctx.globalAlpha=dimAlpha;
      ctx.fillStyle="#000";
      ctx.globalAlpha*=0.25;
      ctx.beginPath();ctx.ellipse(x,y+16,14*sk,5*sk,0,0,6.283);ctx.fill();
      ctx.globalAlpha=dimAlpha;
      // BLICKRICHTUNG AUS DER TANGENTE (Plan 6.2). Auf der geraden Bahn schaut jeder nach
      // rechts (vx:4) — das ist dort auch die Laufrichtung. Auf der Route dreht der Weg;
      // wer auf dem Abstieg zum See seitwaerts laeuft, sieht falsch aus. blickAus() kennt
      // vier Richtungen und braucht dafuer nur vx/vy — hier die Tangente, auf 4 skaliert
      // (die Schwelle |vy|>2 in blickAus verlangt einen Betrag ueber 2).
      // HYROX-FAHRPLAN (Design-Dokument 7.6): `hyroxZ` ist der einmal je Figur gelesene
      // Fahrplan-Zustand (Bogenlaengen-Anteil `s`, Abschnittsart/-gruppe, Arbeitsfortschritt
      // `prog`) -- `null` fuer jede andere Bahn (u.hyroxPlan ist dort undefined).
      const hyroxZ=(bahnHyroxAktiv&&u.hyroxPlan)?hyroxZustand(u):null;
      // HALLE: Tangente aus hallenXY(z.s), ungeachtet u.stolper -- in der Halle "schaut die
      // Figur zur Station, die Pose uebernimmt die Bewegung" (Design-Dokument 7.6), die
      // alte u.stolper<=0-Schwelle der Route gilt hier nicht (u.stolper wird mit aktivem
      // Fahrplan ohnehin nie mehr gesetzt, s. stepSpurtHyrox()).
      const tg=(istHyroxHalle()&&hyroxZ)?hallenXY(hyroxZ.s):(istRoute()&&u.stolper<=0?routeXY(u.pos):null);
      // WAND: KLETTERT NACH OBEN STATT NACH RECHTS ZU LAUFEN (Climbing-Neubau PR 1, 24.09.).
      // blickAus() kennt bereits eine "nach oben"-Richtung (vy<0, Rueckenansicht/LPC-Norden,
      // s. dortiger Kommentar) -- genau das Bild eines Kletterers, der der Wand zugewandt
      // nach oben steigt, statt seitwaerts zu laufen. Gilt nur, wenn `istWand()` wahr ist
      // (also nur fuer Climbing); jede andere Bahn bleibt bei ihrem vx:4/vy:0-Standardblick.
      const wandBlick=istWand()&&u.stolper<=0;
      // WARTENDE JOGGEN NICHT AUF DER STELLE (Fund aus der 05-09-Recherche, Teil 4:
      // vx:4 liess sie sichtbar laufen, obwohl sie stehen — vx:0 nutzt das schon
      // vorhandene idle-Blatt in zeichneSprite, kein neues Asset noetig).
      // ANLAUF, WEITER (stepStaffel, Ziel 6 M1): der wartende Naechste wechselt sichtbar
      // von der Idle-Pose in den Laufzyklus, sobald u.vizAnlauf ueber die Haelfte seines
      // Vorlaufs gestiegen ist -- reiner Lesezugriff auf ein Feld, das ausschliesslich
      // stepStaffel schreibt, greift NUR bei Staffel (wartet ist sonst immer false).
      const anlaufLaeuft=wartet && u.vizAnlauf>0.4;
      //
      // TAKESHI M4-POSEN (Ziel 3, Plan Abschnitt 4.3): drei zusaetzliche Haltungen, gesteuert
      // ausschliesslich ueber die neuen viz*-Felder aus stepParcours() -- rein praesentational,
      // nichts hier fliesst in tempoVon()/rr()/MOTOREN["takeshis-castle"].wert() zurueck. Fuer
      // jede andere Bahn ist u.vizZustand/u.vizFalleTyp/u.vizAufrappelnT undefined, alle drei
      // Werte bleiben also bei ihrem Neutralwert (0/1/0) und der Zeichenpfad bit-identisch.
      const parcTakeshi=BA().takeshi;
      // SPRUNG UEBER DIE HUERDE: waehrend u.huerde laeuft, ein kurzer Bogen nach oben --
      // Fortschritt aus dem Verhaeltnis von noch verbleibendem u.huerde zur vollen Preis-Dauer
      // (BA().huerdePreis), sinusfoermig 0 -> Scheitel -> 0 (Absprung/Landung), NICHT fuer die
      // STEHEN-Fallen (s. parcDuck direkt darunter -- dort wird geduckt, nicht gehopst).
      const parcHop=(parcTakeshi&&u.vizZustand==="fallenkontakt"&&u.vizFalleTyp!=="STEHEN"&&u.huerde>0)
        ? Math.sin(Math.PI*Math.min(1,1-u.huerde/(BA().huerdePreis||0.8)))*7*sk0 : 0;
      // GEBUECKT IM SCHLAMM: STEHEN ist im Fallenkatalog Bridge Ball/Schlamm
      // (`fallenBild.STEHEN`, `:18456`) -- der einzige Fallentyp, an dem der Plan ausdruecklich
      // eine Duckhaltung statt eines Sprungs will (waten/robben statt hopsen).
      const parcDuck=(parcTakeshi&&u.vizZustand==="fallenkontakt"&&u.vizFalleTyp==="STEHEN")?0.82:1;
      // TAUMELN NACH DEM STURZ: u.vizAufrappelnT (stepParcours) laeuft rein kosmetisch aus,
      // NACHDEM u.stolper (der physische Malus) schon bei 0 ist -- ein abklingendes Schlingern
      // statt des harten Schnitts "liegt" -> "rennt wie frisch" (u.down ist zu diesem Zeitpunkt
      // laengst false, s. down:u.stolper>0 unten).
      const parcTaumel=(parcTakeshi&&u.vizZustand==="aufrappeln")
        ? Math.sin(t*16+u.id)*0.10*(u.vizAufrappelnT/PARCOURS_AUFRAPPELN_T) : 0;
      // BLICKRICHTUNG FOLGT DER BEWEGUNG (07.12., Chris live: "models laufen zum teil falsch rum"):
      //   - Staffel-Oval: staffelAnzeigeBewegung() (62-08) -- Tangente des Ovals, Wartende in Laufrichtung.
      //   - Route/Halle (tg): Tangente mit Hysterese (blickAusWinkel); waehrend eines Sturzes (tg null)
      //     bleibt die zuletzt gezeigte Richtung stehen, statt auf den Seiten-Rueckfall von blickAus()
      //     (Seite 1 = links) zu springen.
      //   - Gerade Bahn: immer nach rechts (dort die Laufrichtung), auch im Stehen/Stolpern.
      //   - Wand (Climbing): unveraendert (vy:-4 = Ruecken).
      // Das Ergebnis geht als `vizBlick` ins Sprite-Argument (ein Zeichen-Stellvertreter, kein Laeuferfeld).
      const ovalBew=istOval()?staffelAnzeigeBewegung(u,feierBild):null;
      // ZEITFAHREN ISO (Chris, 13.12.): Blick aus der Wegrichtung im Bild, acht Sektoren (zfIsoBlick in 61-09); sonst unveraendert.
      const zfSieger=zfIsoAn&&zfSwJubelAuf(u.id);
      const zfBlick=zfIsoAn?zfIsoBlick(u,platz):null;
      const bahnBlickR=zfBlick?zfBlick.r4:ovalBew?ovalBew.r
        :(tg?blickAusWinkel(u,tg.tx,tg.ty)
        :(istRoute()&&!istWand()?blickAusWinkel(u,0,0)
        :(!istWand()&&!istHyroxHalle()?3:undefined)));
      if(zfIsoAn)zfBlickGezeigt.set(u,(zfBlick&&figurHatDiagonale(u))?10+zfBlick.k:bahnBlickR);   // Sicht-Waechter (64-06 zfSichtLauf): die gezeigte Richtung, nur Anzeige (WeakMap, kein Feld am Laeufer)
      // Richtung fuer das Startnummernband unten -- dieselbe Richtung wie der zeichneSprite()-Aufruf
      // direkt darunter, damit Band und Laeufer nie auseinanderlaufen.
      const parcRicht=parcTakeshi
        ? (bahnBlickR!=null?bahnBlickR:blickAus({vx:u.stolper>0?0:(tg?tg.tx*4:(wartet?0:4)),vy:tg?tg.ty*4:0,side:u.seite})) : 0;
      // HYROX-ARBEITSPOSE (Nahkamera-PR, 08.11., s. docs/design/spurt-hyrox-nahkamera-08-11.md
      // Abschnitt 2, ersetzt die erste Fassung "immer dieselbe liegende Stolper-Pose" aus
      // PR #1368): `u.hyroxGruppe`/`u.stolper` sind rein kosmetische Felder, die ausschliesslich
      // stepSpurtHyrox() an der Stationsmarke setzt (s. dort) -- diese Zeichnung liest sie nur.
      // `hyroxProg` laeuft 0..1 ueber genau dasselbe 0,4-s-Fenster, das `u.stolper` schon vorher
      // fuer die alte Pose mass (keine neue Zeitgroesse). `hyroxLunge` faellt von 0,2 auf 0 (statt
      // umgekehrt), weil zeichneSprite()/zeichnePixelFigur() `u.lunge` genau so lesen (Ausfall-
      // schritt-Windup zu -Treffer, s. dortige Formel `(1-u.lunge/0.2)*n`) -- derselbe bestehende
      // Kanal liefert damit fuer ALLE DREI Gruppen eine vorwaerts laufende Ausfallschritt-/
      // "angriff"-Pose (Baukasten: ani="slash", s. dortiger `u.lunge>0`-Zweig; PixelLab-Figuren:
      // "angriff", s. istAngriff in zeichnePixelFigur), OHNE dass diese Funktion selbst zwischen
      // Baukasten und PixelLab unterscheiden muesste -- "bestehende Animationsart nutzen, bevor
      // man neu generiert" (Auftrag), hier durch Wiederverwendung des Lunge-Kanals.
      // FAHRPLAN-PR (Design-Dokument 7.6): mit aktivem Fahrplan (`hyroxZ`) entscheidet
      // `hyroxZustand(u).art==="arbeit"` ueber die Arbeitspose -- `u.stolper` wird seit dem
      // Fahrplan von stepSpurtHyrox() nicht mehr gesetzt (die alte Stationsschleife ist
      // uebersprungen, s. dort), und `prog` laeuft SCHLEIFEND ueber die ganze Stationsdauer
      // statt ueber ein einzelnes 0,4-s-Fenster. Ohne Fahrplan (sollte nie vorkommen) bleibt
      // die alte Fassung als Rueckfall.
      const hyroxAktivPose=hyroxZ?(hyroxZ.art==="arbeit"?hyroxZ.gruppe:null):((bahnHyroxAktiv&&u.stolper>0)?u.hyroxGruppe:null);
      const hyroxProg=hyroxZ?hyroxZ.prog:(hyroxAktivPose?Math.max(0,Math.min(1,1-(u.stolper||0)/0.4)):0);
      const hyroxLunge=hyroxAktivPose?Math.max(0.001,(1-hyroxProg)*0.2):0;
      // Sprite-Argumentobjekt in einer Variablen (statt inline wie zuvor), weil das
      // Startnummernband unten DIESELBE Z-Formel braucht, die zeichneSprite() intern fuer
      // GENAU dieses Objekt berechnet (Review-Fund 12.09.: ohne sie driftete das Band 5-10px
      // je nach Laeufergroesse) — Wiederverwendung statt einer zweiten, potenziell
      // abweichenden Berechnung.
      const parcSpriteArg={n:u.n,id:u.id,
        // WARTENDE JOGGEN NICHT AUF DER STELLE (Staffel-Oval, s. Kommentar oben):
        // vx:0 statt der sonst ueberall geltenden 4, wenn u wartet -- AUSSER er ist der
        // Naechste in der Wechselzone und laut vizAnlauf schon am Anlaufen.
        // STAFFEL-OVAL (07.12.): Gang und Richtung aus staffelAnzeigeBewegung() (s. oben).
        vx:zfBlick?(u.stolper>0?0:zfBlick.tx*4):ovalBew?(ovalBew.laeuft?ovalBew.tx*4:0):(u.stolper>0?0:(tg?tg.tx*4:(wandBlick?0:((wartet&&!anlaufLaeuft)?0:4)))),
        vy:zfBlick?(u.stolper>0?0:zfBlick.ty*4):ovalBew?(ovalBew.laeuft?ovalBew.ty*4:0):(tg?tg.ty*4:(wandBlick?-4:0)), side:u.seite,
        vizBlick:bahnBlickR, vizBlick8:zfBlick?zfBlick.k:undefined,
        // SCHRITTPHASE AUS DEM EIGENEN TEMPO (Zeitfahren, Ziel 8, s. stepZeitfahren):
        // ausschliesslich stepZeitfahren schreibt u.vizSchritt, diese Zeichenfunktion
        // liest es nur. Fuer jede andere Bahn ist es undefined und zeichneSprite faellt
        // auf die bisherige Weltuhr-Formel zurueck (s. dort) — bit-identisch.
        vizAniPhase:u.vizSchritt,
        // u.lungeVis statt u.kraft (Item 2, #846): dieselbe Stoss-Pose, aber an einem rein
        // kosmetischen Feld, das u.kraft (den gemessenen Tempo-/Kraftverbrauchs-Malus)
        // nicht beruehrt -- s. Setzstelle im Tackle-Zweig oben. Max() mit `hyroxLunge`, nicht
        // Summe: beide sind unabhaengige Ausloeser fuer dieselbe Pose, sollen sich aber nicht
        // gegenseitig verstaerken, falls sie je zusammenfielen.
        // S-N5b: dieselbe Pose auch im Stationsduell (stationsDuellStoss, rein kosmetisch).
        // STURZ STATT TOD (Opus-Review 10.11., ingame-qualitaets-review-10-11.md Abschnitt 5.3):
        // `down`/`vizSturz` bleiben ausserhalb von Hyrox wie bisher (laesst zeichnePixelFigur()
        // beim Abrutschen/Stolpern die treffer- statt die tod-Animation zeigen). INNERHALB von
        // Hyrox bleiben beide false (DOWN NUR AUSSERHALB VON HYROX, s. Kommentar oben) -- sonst
        // wuerde u.stolper>0 (hier der Arbeitspose-Zeitgeber, kein echter Sturz) ueber `vizSturz`
        // denselben istUnten-Zweig ausloesen und die HYROX-Arbeitspose (hyroxGid) nie erreichen.
        lunge:Math.max((u.lungeVis>0||stationsDuellStoss(u))?0.15:0,hyroxLunge,zfKoLunge(u)),
        // STAFFEL (07.12.): u.stolper>0 ist dort die Uebergabe (der Nehmer laeuft mit 35 % Tempo an), kein
        // Sturz -- die Treffer-Pose zeigt nur ein echter Fehlwechsel (ovalBew.sturz), sonst laeuft er.
        down:bahnHyroxAktiv?false:(ovalBew?ovalBew.sturz:(u.stolper>0)),
        vizSturz:bahnHyroxAktiv?false:(ovalBew?ovalBew.sturz:(u.stolper>0)),
        // BAHN-KONTAKT (H4b): Rausschub = Treffer-Blatt, Lava-Sturz = Tod-Blatt, ueber die eigene Anzeige-Art (vizArt/vizArtProg, Fortschritt 0..1, letztes Bild
        // gehalten); die Bahn zaehlt `t` nicht hoch, ein down/vizSturz-Blatt bliebe deshalb auf dem ersten Bild stehen. Beide undefined ausserhalb des Kontakts.
        vizArt:zfKoArt(u), vizArtProg:zfKoProg(u),
        hyroxPose:hyroxAktivPose, hyroxProg,
        hp:1,max:1,
        // GROESSE (Chris 12.12.: 5 ist Standard, ein 10er wirkt gegen einen 5er massiv): nur in der Iso-Welt reicht die Bahn die Spielergroesse an die
        // Figurenzeichnung durch (groesseFaktor, 10-01: 0,8 bis 1,3, nicht ganzzahlig); jede andere Bahn-Zeichnung bleibt wie vorher (undefined = 1,0).
        groesse:zfIsoAn?u.groesse:undefined, vizJubel:zfSieger||undefined};
      // ZEITFAHREN-KOERPERHALTUNG (Opus-Plan 9.2, Teil 2): reiner Lesezugriff auf
      // `u.vizNeigung`, das ausschliesslich stepZeitfahren schreibt -- fuer jede andere Bahn
      // ist es undefined und `zfTilt`/`zfHaltung` bleiben bei ihrem Neutralwert (0/1), diese
      // Zeichnung also bit-identisch zum Vorherstand. Steigung (vizNeigung>0): sichtbare
      // Vorlehnung (Rotation um den Fusspunkt) plus ein leicht geduckter Rumpf -- Abfahrt
      // (vizNeigung<0): kein Lehnwinkel, dafuer minimal gestreckter/aufrechter als in der
      // Ebene. Beide Auspraegungen sind absichtlich klein (<=9°, <=5% Skalierung): Chris'
      // Auftrag nennt "leicht", nicht eine neue Silhouette.
      const zfNeigung=BA().zeitfahren?(u.vizNeigung||0):0;
      const zfTilt=Math.max(0,zfNeigung)*0.16;
      const zfHaltung=1-Math.max(0,zfNeigung)*0.05+Math.max(0,-zfNeigung)*0.03;
      // M4: HUERDENFLUG-POSE (Ziel 11, Opus-Plan Top-Zehn-ueber-90 16.09. Abschnitt 5.2.c):
      // reiner Lesezugriff auf `u.vizHuerde` (0..1, weich nachgezogen aus `u.huerde>0`),
      // das ausschliesslich stepHuerden schreibt -- fuer jede andere Bahn ist es undefined
      // und `huerdeHop`/`huerdeHaltung` bleiben bei ihrem Neutralwert (0/1), diese
      // Zeichnung also bit-identisch zum Vorherstand. Exakt nach dem zfTilt/zfHaltung-
      // Muster (PR #948, zwei Zeilen darueber) gebaut: eine kleine Sprunghoehe (nach oben
      // verschoben) plus eine minimal gestreckte Silhouette waehrend des Huerdensprungs --
      // "leicht", nicht eine neue Silhouette, wie schon bei zfTilt/zfHaltung.
      // HYROX TECHNIK-STATION (Nahkamera-PR, 08.11.): reiner Zeichen-Zuschlag auf exakt dieselbe
      // Sprunghoehe/-Streckung wie die bestehende Huerdenflug-Pose direkt darueber -- ein
      // Sinusbogen ueber `hyroxProg` (0..1, s. Kommentar an der Deklaration oben) statt der
      // ausklingenden Exponentialkurve von `u.vizHuerde`, weil hier kein echter Huerdenkontakt
      // dahintersteht, den `stepHuerden()` ausloest, sondern ein rein kosmetisches Zeitfenster.
      // Fuer Baukasten-Figuren OHNE eigene PixelLab-Animation ist das die sichtbare Differenz
      // zur KLETTERN-/KRAFT-Pose (beide nutzen stattdessen `u.lunge`/`hyroxKraftHaltung`, s.u.).
      const hyroxTechnikHop=(hyroxAktivPose==="technik")?Math.sin(Math.PI*hyroxProg):0;
      const huerdeAusschlag=BA().spurt?Math.max(u.vizHuerde||0,hyroxTechnikHop):0;
      const huerdeHop=huerdeAusschlag*6*sk0;
      const huerdeHaltung=1-huerdeAusschlag*0.06;
      // HYROX KRAFT-STATION: eine kurze Stauchung (statt Streckung) waehrend des Schiebens/
      // Tragens -- dieselbe Sinusbogen-Form wie der Technik-Hop oben, nur als Skalierungs-
      // Multiplikator statt als Versatz, damit die Figur sichtbar in die Knie geht statt zu
      // hopsen. Nur fuer Baukasten-Figuren sichtbar (PixelLab-Figuren tragen ihre eigene oder
      // die generische "angriff"-Pose, s. zeichnePixelFigur/HYROX_PIXEL_ART oben).
      const hyroxKraftHaltung=(hyroxAktivPose==="kraft")?(1-0.16*Math.sin(Math.PI*hyroxProg)):1;
      // feierDy (Team-Feier Staffel, s. `feierFigur` oben): Bildschirm-Pixel VOR der Skalierung,
      // der Fussschatten oben bleibt am Boden -- genau das macht den Sprung lesbar.
      // SEITENANSICHT (Task #155): die Figur legt sich mit der Strasse (60 % des Strassenwinkels,
      // Drehpunkt Fuss) und beugt sich, je erschoepfter sie ist (`u.vizErschoepft` 0..1, weich aus der
      // Puste -- liest nur). Beides 0 ausserhalb der Seitenansicht und fuer Wartende/Eingelaufene.
      const zfAufStrecke=zfSeiteAn&&u.fertig==null&&zfWk<0;
      const zfSeiteWinkel=(zfAufStrecke&&!zfIsoAn)?zfWinkel(u.pos)*0.25:0;
      const zfErsch=(zfAufStrecke&&!zfIsoAn)?Math.max(0,Math.min(1,u.vizErschoepft||0)):0;
      // Iso-Welt (64-11): Haltung nach Kraft (vorgebeugt in Laufrichtung, wankend), Humpeln, Jubelsprung. Nur Bild; ausserhalb bleibt alles bei Null.
      const zfSwH=zfIsoAn?zfSwHaltung(u,zfBlick?zfBlick.tx:0,sk0):null, zfSwW=zfSwH?zfSwH.w:0;
      if(zfSwH&&zfSwH.phase)parcSpriteArg.vizAniPhase+=zfSwH.phase;
      if(zfIsoAn)zfIsoBodenmarke(u,x,y,u.fertig!=null);   // Ring und Kuerzel am Boden statt Namen und Zahlen ueber dem Kopf
      // BAHN-KONTAKT (H4b, Anzeige): das getackelte Opfer hebt ab und kippt zur Seite des Versatzes (Drehpunkt Fuss), danach steht es wieder auf
      const zfKoKipp=zfIsoAn?zfKoKippen(u):0, zfKoWinkel=zfKoKipp>0?zfKoKipp*(x>=zfKoKontaktXY(u).x?1:-1):0, zfKoDeck=zfIsoAn?zfKoDeckkraft(u):1, zfKoHopPx=zfIsoAn?(zfKoSprung(u)+zfKoTaumelSprung(u)*0.6)*10*sk0:0, zfKoTaumelW=zfIsoAn?zfKoTaumelWinkel(u,x):0;
      const zfVmHier=zfIsoAn&&momentVerletzt.has(u.n), zfVmTr0=zfVmHier?ctx.getTransform():null;   // 64-09: Verletzte kommen nach der Szene obenauf
      vmMarkeSpaeter=zfVmHier;
      ctx.save(); ctx.translate(x,y+16-parcHop-huerdeHop+feierDy-zfKoHopPx+(zfSwH?zfSwH.dy:0)); if(parcTaumel||zfTilt||zfSeiteWinkel||zfErsch||zfKoWinkel||zfKoTaumelW||zfSwW)ctx.rotate(parcTaumel+zfTilt+zfSeiteWinkel+zfErsch*0.12+zfKoWinkel+zfKoTaumelW+zfSwW);
      ctx.scale(sk,sk*parcDuck*zfHaltung*huerdeHaltung*hyroxKraftHaltung*(1-zfErsch*0.06)*(zfSwH?zfSwH.h:1)); ctx.translate(-x,-(y+16));
      if(zfKoDeck<1)ctx.globalAlpha*=zfKoDeck;
      if(zfIsoAn){ const zfVd=zfSwDeckkraft(u); if(zfVd<1)ctx.globalAlpha*=zfVd; }   // 64-11: verdeckt er einen gemeinten Laeufer, wird er durchsichtig
      // ENTSAETTIGT STATT VOLLFARBIG (s. Kommentar an `raus` oben): `ctx.filter` gilt nur
      // innerhalb dieses save/restore-Blocks, also nur fuer die Figur selbst -- Name, Plan
      // und Puste-Leiste (ausserhalb dieses Blocks gezeichnet) bleiben scharf und tragen
      // ihre eigene Dimmung ueber `dimAlpha` (oben).
      // PERFORMANCE (Review 16.11.): statt `ctx.filter` auf JEDER der vielen Zeichenoperationen des
      // Sprites wird der Ausgeschiedene in ein kleines Offscreen-Blatt gezeichnet, dort einmal
      // entsaettigt und als Bild aufgelegt (zeichneSpriteGrau). Rueckfall auf den alten Filter nur,
      // wenn die Transformation das nicht hergibt (stark gezoomt/ohne getTransform).
      if(zfIsoAn)ctx.imageSmoothingEnabled=false;   // Pixel-Look: Figuren in der Iso-Welt scharf, nicht weichgezeichnet
      if(raus){
        if(!zeichneSpriteGrau(ctx,parcSpriteArg,x,y)){
          ctx.filter="grayscale(1) brightness(0.8)";
          zeichneSprite(ctx,parcSpriteArg,x,y);
          ctx.filter="none";
        }
      } else zeichneSprite(ctx,parcSpriteArg,x,y);
      vmMarkeSpaeter=false;
      if(zfVmHier)zfVmObenMerken(u,parcSpriteArg,x,y,sk,zfVmTr0,ctx.getTransform(),zfKoWinkel);
      if(zfIsoAn&&!raus&&u.fertig==null&&!(zfVmHier&&zfVmAnim(u)))zfRGeistMerken(parcSpriteArg,x,y);   // 61-10: ganz hinter Gelaende? dann am Szenenende noch einmal als Geist (nur Anzeige)
      // STARTNUMMERNBAND (Takeshi, im save/scale-Block der Figur): takeshiStartnummerZeichnen() (61-04).
      if(parcTakeshi&&u.fertig==null)takeshiStartnummerZeichnen(u,x,y,parcSpriteArg,parcRicht);
      // STARTNUMMER-WESTE (Zeitfahren, im save/scale-Block der Figur): zeitfahrenWesteZeichnen() (61-06).
      if(BA().zeitfahren&&u.fertig==null&&!zfIsoAn)zeitfahrenWesteZeichnen(u,x,y,parcSpriteArg,zfNeigung);
      // SPIKES (Spurt, im save/scale-Block der Figur): spurtSpikesZeichnen() (63-04).
      if(BA().spurt&&u.fertig==null)spurtSpikesZeichnen(u,x,y,parcSpriteArg);
      ctx.restore();
      if(zfIsoAn&&zfKoAn)zfKoEffektZeichnen(u,x,y,sk0);   // BAHN-KONTAKT (H4b, Anzeige): Treffer-Blitz, Staub, Lavaspritzer
      if(zfIsoAn&&(zfRfSchattenAn()||zfBzFadenAn()||zfSchiriZeigt()||(zfKnAn()&&zfKontaktHalt())||zfPaarMarkeSteht()||(disc==="time-trial"&&zrAn())))zfRfSchattenMerken(u,x,y,sk0,parcSpriteArg);   // R5 (61-12): feine Luftstriche zum Vordermann im Windschatten (nur Bild)
      if(zfIsoAn)zfSwMarke(u,x,y,sk0,parcSpriteArg,zfBlick?zfBlick.tx:0);   // 64-11: Atem, Schweiss, Ruf, Jubel an der Figur (nur Bild)
      if(zfIsoAn&&zfAbAn())zfSpezMarke(u,x,y,sk0,parcSpriteArg);   // S3: Pfeil ueber dem Spezialisten am Beginn seines Abschnitts (nur Bild)
      if(zfIsoAn&&zfAbsListe)zfAbsMarke(u,x,y,sk0);   // S2: Ring und Pfeil Angreifer -> Getackelter an der Engstelle (nur Bild)
      // SCHNAUFEN (Task #155): Atemwolken sammeln, gezeichnet werden sie nach der Schleife (s. dort).
      if(zfAufStrecke&&!zfIsoAn&&zfErsch>0.3&&(zfFokusU||u.leer))zfSchnaufListe.push({x,y,u,zfErsch});
      // C6.2: BALANCE-RING (nur Climbing, `istWand()`): climbingBalanceRingZeichnen() (65-01).
      if(istWand() && u.fertig==null && u.stolper<=0)climbingBalanceRingZeichnen(u,x,y,sk);
      // DER STAB (Staffel, nur der aktuelle Traeger): staffelStabZeichnen() (62-08).
      if(BA().staffel && u.aktiv)staffelStabZeichnen(u,x,y,sk,sk0);
      // WINDSCHATTEN SICHTBAR MACHEN. Ohne Anzeige ist der Sog eine Zahl im Code —
      // man sieht nur, dass jemand schneller wird, und weiss nicht warum.
      if(u.imSchatten&&u.fertig==null){
        ctx.save();
        const g=ctx.createLinearGradient(x-30,y,x+6,y);
        g.addColorStop(0,"rgba(120,190,255,0)"); g.addColorStop(1,"rgba(120,190,255,.38)");
        ctx.fillStyle=g;
        ctx.beginPath();ctx.moveTo(x+6,y-9);ctx.lineTo(x-30,y-3);
        ctx.lineTo(x-30,y+3);ctx.lineTo(x+6,y+9);ctx.closePath();ctx.fill();
        ctx.restore();
      }
      // PUSTE als schmaler Balken unter den Fuessen — der Ersatz fuer den Lebensbalken
      // des Kampfes. Rot ab einem Fuenftel, weg wenn er im Ziel ist. SEIT 13.09. traegt
      // die Kachelleiste (renderKader) dieselbe Groesse: eine Leiste, drei Chassis; der
      // Name "Puste" ist Chris' Entscheidung und loest "Kraftreserve" ueberall ab.
      //
      // IM ZEITFAHREN DEUTLICHER (Chris' Fund 13.09., Punkt 4: "ausdauer muss besser
      // funktionieren"). Die Mechanik funktionierte schon — gemessen kam der Letzte des
      // Testrennens mit 0 % Reserve und dem "eingebrochen"-Vermerk ins Ziel, der Sieger
      // mit 58 % — aber 26x3 px unter zwoelf Figuren sind nicht zu lesen. Auf der
      // Einzelstart-Bahn (nur Time-Trial) ist der Balken darum breiter und hoeher, hat
      // eine Rahmenlinie und eine Marke bei einem Drittel Restreserve: DAS ist der Punkt,
      // ab dem `mued`/`leer` in tempoVon spuerbar zubeissen. Reine Zeichenarbeit.
      // SEITENANSICHT: zwoelf Balken uebereinander auf einer Strasse waeren wieder Salat -- dort zeigt nur
      // der Fokussierte, wer eingebrochen ist und wer unter ein Drittel Puste faellt den Balken.
      // FOLGEKAMERA (Rework 16.11.): den Balken tragen der Fokus (immer, mit Richtungspfeil und Wort) und wer
      // eingebrochen ist; die uebrigen im Bild bleiben schlank.
      if(u.fertig==null&&(zfSeiteAn?(zfWk<0&&(zfFokusU||u.leer)):!zfLabelAus)){
        // FARBEN UNVERAENDERT gruen / orange unter 20 % / rot — dieselbe Sprachregelung,
        // die docs/design/hockey-ausdauer-checks-konzept-13-09.md (Abschnitt 9.6, "Eine
        // Leiste, drei Chassis", Branch claude/hockey-ausdauer-konzept-13-09, noch nicht
        // gemergt) fuer ALLE bewegungsintensiven Disziplinen festschreiben will. Diese PR
        // macht die Leiste nur GROESSER und beschriftet sie im Fokus-Panel; die Skala
        // selbst bleibt bewusst die, auf die sich das Konzept einigt.
        const breit=!!BA().startAbstand;
        const bw=zfBlase?56:(breit?38:26), bh=zfBlase?7:(breit?5:3), a=Math.max(0,u.reserve/u.reserveMax);
        ctx.fillStyle="rgba(8,10,14,.55)";ctx.fillRect(x-bw/2,y+20,bw,bh);
        ctx.fillStyle=u.leer?"#c0504a":(a<0.2?"#d98b3a":"#5FD08A");
        ctx.fillRect(x-bw/2,y+20,bw*a,bh);
        if(breit){
          ctx.strokeStyle="rgba(8,10,14,.8)"; ctx.lineWidth=1;
          ctx.strokeRect(x-bw/2+0.5,y+20.5,bw-1,bh-1);
          // Marke bei 20 %: die Schwelle, ab der die Leiste umschlaegt — und ungefaehr
          // die Gegend, in der `mued`/`leer` in tempoVon spuerbar zubeissen.
          ctx.fillStyle="rgba(255,255,255,.45)";
          ctx.fillRect(x-bw/2+bw*0.2,y+20,1,bh);
        }
        // RICHTUNG DER PUSTE (Rework 16.11., s. stepZeitfahren 3b): steigt der Balken wieder -- im Windschatten
        // des eigenen Tempos, bergab, in der Verschnaufpause nach dem Einbruch --, steht es da, statt dass man
        // es am Balken erraten muss. Der Fokus bekommt es als Wort, ein eingebrochener Nebenmann als Pfeil.
        if(zfSeiteAn){
          const steigt=zfPusteSteigt(u), faellt=zfPusteFaellt(u);
          if(zfBlase||steigt){
            ctx.font="800 10.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
            ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
            const pz=zfBlase?("Puste "+Math.round(a*100)+" %"+(steigt?" ▲ erholt sich":(u.leer?" · schnauft":(faellt?" ▼":"")))):"▲";
            ctx.strokeText(pz,x,y+bh+33); ctx.fillStyle=steigt?"#7fe0a0":(u.leer?"#e0685f":(a<0.2?"#d98b3a":"#dfe4ee")); ctx.fillText(pz,x,y+bh+33);
            ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
          }
        }
        // TK-3: NERVEN SICHTBAR (Takeshi, Leiste unter der Puste): takeshiNervenLeisteZeichnen() (61-04).
        if(BA().nervenKosten && u.nervenMax)takeshiNervenLeisteZeichnen(u,x,y,bw);
      }
      // STARTRAMPE (Zeitfahren, Countdown ueber dem Wartenden): zeitfahrenRampeZeichnen() (61-06), Aufruf unten.
      // QA 16.11. (Fix-Paket C): ab hier bis zur Zeile `if(zfBlase)zeichneZfBlase` steht NUR Beschriftung
      // (Startuhr, Zwischenzeit, Name, Plan, Burgpunkte, Platz). Die Texte werden vorgemerkt und
      // nach der Laeuferschleife gezeichnet (`bahnSpaeteTexte`) -- sonst malte jeder spaeter
      // gezeichnete Laeufer (Nachbarbahn, Staffel-Wartereihe, Takeshi-Pulk) seinen Sprite ueber die
      // Etiketten der frueheren. Position, Schrift, Farbe, Kontur und Deckkraft sind unveraendert.
      bahnTextAus=podLesbar&&u.seite!==bahnEigeneSeite()&&u.fertig==null&&!takeshiHaupt.has(u);
      if(podLesbar)takeshiPodMarkeZeichnen(u,x,y,bahnTextAus);   // Takeshi-Pod: Marke/Bodenring (61-04)
      if(takeshiAmStart(u)){ takeshiStartListe.push({u,x,y}); bahnTextAus=true; }   // am Start: gesammelt statt gestapelt
      ctx.fillText=bahnTextMerkF; ctx.strokeText=bahnTextMerkS;
      if(u.vizRampe>0&&!zfLabelAus&&!zfBlase)zeitfahrenRampeZeichnen(u,x,y,bahnLabelDy);
      // TT-1: ZWISCHENZEIT-TAFEL (Zeitfahren): zeitfahrenZzTafelZeichnen() (61-06).
      if(u.vizZzFlash && rennT<u.vizZzFlash.bis && !zfIsoAn)zeitfahrenZzTafelZeichnen(u,x,y,bahnLabelDy);
      ctx.textAlign="center";
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      const txt=u.n.length>13?u.n.slice(0,12)+"…":u.n;
      const nameY=y-30-bahnLabelDy;
      if(!zfLabelAus&&!zfBlase&&!(u.fertig!=null&&BA().staffel&&hudErlebnisTraegtPod())&&!(zfSeiteAn&&u.fertig!=null)&&(!istHyroxHalle()||hyroxNamenIds.has(u.id))){
      ctx.strokeText(txt,x,nameY);ctx.fillStyle=bahnSeitenFarbe(u.seite);ctx.fillText(txt,x,nameY);
      bahnLabelSchwebeBoxen.push({x,y:nameY,halbBreite:ctx.measureText(txt).width/2+4});
      // ROLLE IM FELD (20.12., Spurt): die Klasse des Spielers (Rogue, Tank, Sprinter ...) klein in Klassenfarbe rechts neben dem Namen,
      // dieselbe Angabe wie in der Endtabelle. Nur Spurt, nur Laufende, reine Anzeige (liest nur den Kader-Eintrag zum Namen).
      if(disc==="spurt"&&u.fertig==null&&!istHyroxHalle()){
        const kl=(SPIELER_NACH_NAME[u.n]||{}).c;
        if(kl){
          const nb=ctx.measureText(txt).width;
          setzeFont(ctx,"600 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left"; ctx.lineWidth=2.5;
          const kt=kl.toUpperCase(), kx=x+nb/2+3;
          ctx.strokeText(kt,kx,nameY); ctx.fillStyle=SPURT_KLASSENTON[KLASSENFARBE[kl]]||"#8795A9"; ctx.fillText(kt,kx,nameY);
          bahnLabelSchwebeBoxen.push({x:kx+ctx.measureText(kt).width/2,y:nameY,halbBreite:ctx.measureText(kt).width/2+3});
          ctx.textAlign="center"; ctx.lineWidth=3; setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
        }
      }
      }
      // Der Rennplan steht dabei, damit man die Aufstellung im Rennen wiedererkennt.
      //
      // ER LIEST u.plan JEDES BILD NEU — deshalb braucht die Rennplan-Ansage hier gar
      // nichts Eigenes, um zu wirken: in dem Bild, in dem planWechsel() zugewiesen hat,
      // steht der neue Name ueber dem Kopf. Was dazukommt, ist nur die Aufmerksamkeit:
      // fuer ANSAGE_NACHLEUCHTEN Sekunden steht er fett und in der Ansage-Farbe, damit
      // man in einem Feld aus zwoelf Laeufern SIEHT, welcher gerade umgestellt hat.
      if(u.fertig==null&&!zfLabelAus&&!zfBlase&&!wartePulkNah&&!istHyroxHalle()){
        const frisch=u.ansageBei!=null&&(rennT-u.ansageBei)<ANSAGE_NACHLEUCHTEN;
        setzeFont(ctx,(frisch?"700 9px":"400 8px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
        const pl=((BA().plaene)[u.plan]||{}).label||"";
        const zus=frisch?" ◂ neu":(u.leer?" · leer":(u.imSchatten?" · Sog":""));
        ctx.strokeText(pl+zus,x,y-40-bahnLabelDy);
        ctx.fillStyle=frisch?ANSAGE_FARBE:(u.leer?"#c0504a":(u.imSchatten?"#78beff":"#8795A9"));
        ctx.fillText(pl+zus,x,y-40-bahnLabelDy);
        if(disc==="spurt")bahnLabelSchwebeBoxen.push({x,y:y-40-bahnLabelDy,halbBreite:ctx.measureText(pl+zus).width/2+4});   // Schwebetexte weichen auch der Plan-Zeile aus
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // BURGPUNKTE AM LAEUFER (Takeshi): takeshiBurgpunkteZeichnen() (61-04).
      if(BA().takeshi&&u.fertig==null)takeshiBurgpunkteZeichnen(u,x,y,bahnLabelDy);
      // "RAUS" STATT STILLSCHWEIGEN (Opus-Review 27.09.): auf der Route gab es fuer einen
      // Ausgeschiedenen -- anders als fuer einen Finisher, s. Kommentar am Platz-Etikett
      // unten -- bislang gar keine Zeile, nur die stumme, unbewegte Figur (jetzt immerhin
      // gedimmt/entsaettigt, s. oben). Eigener, kurzer Hinweis statt des Burgpunkte-Labels
      // (das nur fuer `u.fertig==null` gilt und fuer Ausgeschiedene deshalb ohnehin fehlt).
      if(raus){
        setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
        ctx.strokeText("✕ Raus",x+16,y-19-bahnLabelDy); ctx.fillStyle="#8795A9"; ctx.fillText("✕ Raus",x+16,y-19-bahnLabelDy);
        ctx.textAlign="center"; setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // EINGELAUFENE STEHEN AUF DER ROUTE OHNE TEXTZEILE im Burghof (Plan 6.1): zwoelf
      // Finisher waeren zwoelf Zeilen "Platz n · Zeit · ★" uebereinander auf dem Pflaster,
      // und die Ziffern stehen ohnehin in der Wertungstabelle daneben. Auf der geraden
      // Bahn (Spurt, Staffel, ...) bleibt die Zeile, dort stehen die Fertigen einzeln
      // gestaffelt rechts neben der Ziellinie.
      // ZEITSKALA-FIX (derselbe Fund wie beim Ticker oben, s. dortiger Kommentar): auch
      // dieses Etikett am Zieleinlauf schrieb `bahnZeit(u)` roh in Simulationssekunden.
      // `fmtZielzeit` liefert dieselbe gestreckte, minutenfaehige Zeit wie Ticker und
      // Wertungstabelle — inklusive der Einheit, das frueher separat angehaengte " s" faellt
      // deshalb weg.
      // TT-2: HOT SEAT statt "Platz n" (Abschnitt 2.3) -- "ein Schild 'HOT SEAT' und seine
      // Zeit". `hotSeat` (oben, dieselbe Bedingung wie beim Podest) gilt exklusiv Time-
      // Trial; jede andere Bahn bleibt bei ihrer alten "Platz n"-Zeile.
      if(zfSeiteAn&&u.fertig!=null&&!zfLabelAus){
        // Seitenansicht: nicht hier malen, sondern sammeln (Kollisionsvermeidung im Zielraum, s. zeichneZfZielEtiketten)
        zfZielListe.push({u,x,y,txt,hotSeat:hotSeat?1:0,platz,pt:hotSeat?"HOT SEAT · "+fmtZielzeit(bahnZeit(u)):(u.raus?(zfVmAusgeschieden(u)?"VERLETZT":"PLATZVERWEIS"):"Platz "+(platz+1)+" · "+fmtZielzeit(bahnZeit(u)))});   // raus = Platzverweis (61-14)
      // STAFFEL IM HUD (29.11.): am Ziel der Runde stapelten sich zwoelf Zeilen "Platz n · Zeit" uebereinander;
      // Platz und Zeit je Team stehen in der Pod-Zeile des HUD, hier deshalb nur die Namen. Reine Anzeige.
      } else if(u.fertig!=null&&!istRoute()&&!istHyroxHalle()&&!zfLabelAus&&!(BA().staffel&&hudErlebnisTraegtPod())){const pt=hotSeat?"HOT SEAT · "+fmtZielzeit(bahnZeit(u))
        :(u.raus&&BA().zeitfahren?(zfVmAusgeschieden(u)?"VERLETZT":"PLATZVERWEIS"):"Platz "+(rennFertig.indexOf(u)+1)+" · "+fmtZielzeit(bahnZeit(u)))+
        // DEUTSCHES KOMMA (s. Kommentar am Burgpunkte-Etikett oben, dasselbe Muster hier
        // am Zieleinlauf-Etikett).
        (BA().takeshi?" · ★ "+burgwertung(u).toFixed(1).replace(/\.0$/,"").replace(".",","):"");
        const ptY=y-19-bahnLabelDy;
        ctx.strokeText(pt,x,ptY);ctx.fillStyle=hotSeat?"#f2d75a":"#e0c46a";ctx.fillText(pt,x,ptY);
        bahnLabelSchwebeBoxen.push({x,y:ptY,halbBreite:ctx.measureText(pt).width/2+4});}
      delete ctx.fillText; delete ctx.strokeText;
      if(zfBlase)zeichneZfBlase(u,x,y-(sk0-1)*46,zfNr.get(u.id),bahnLabelSchwebeBoxen);
      else if(zfFremd)zeichneZfNummer(u,x,y-(sk0*0.88-1)*46,zfNr.get(u.id));
    }
    }finally{ delete ctx.fillText; delete ctx.strokeText; }
    if(zfIsoAn)zfIsoSzeneRest();                          // Requisiten und Kacheln vor dem letzten Laeufer
    if(zfIsoAn)zfSupportKarteTakt();                      // 64-06 (20.12.): die Support-Karte steht nur, solange Akteur und Ziel im Bild stehen (nur Anzeige)
    if(zfIsoAn&&(zfRfSchattenAn()||zfBzFadenAn()||zfSchiriZeigt()||(zfKnAn()&&zfKontaktHalt())||zfPaarMarkeSteht()||(disc==="time-trial"&&zrAn())))zfRfSchattenAlle();       // R5 (61-12): Luftstriche ZULETZT, sonst deckt das Gelaende vor dem Laeufer sie wieder zu
    if(zfIsoAn)zfVmObenZeichnen();                          // 64-09: Verletzte (Figur am Boden, Marke) ueber allem
    if(istHyroxHalle())zeichneHyroxArenaSchilder();
    // <hash-aus> O44 (13.12.): ETIKETTEN-ENTZERRUNG FUER ALLE BAHN-DISZIPLINEN (Takeshi-Pulk, Hatz, Staffel-Warteraum, Zeitfahren ...).
    // Ursache: die Stufung oben (bahnLabelVersatz) zaehlt nur Figuren-Naehe und ist nach oben gedeckelt; im dichten Startpulk lagen die
    // Namen, Plan- und Punktzeilen verschiedener Laeufer trotzdem uebereinander. Jetzt wird der fertig vorgemerkte Textblock je Laeufer
    // (Plan, Name, Punkte ... = ein Block) nach Rang der Wichtigkeit gelegt: Fokus-Laeufer, eigene Seite (`bahnEigeneSeite`), Fuehrende, Rest.
    // Kollidiert ein Block mit einem schon gelegten, rutscht er hoch (gerade so weit, dass er frei steht), mit duenner Haltelinie zur
    // Figur. Passt ein fremder Block nicht in die Hoehe, entfaellt er (Lesbarkeit vor Vollstaendigkeit); der eigene bleibt immer.
    // Reine Anzeige: aendert nur die Zeichenliste dieses Bildes (Position/Entfall), keine Wertung, kein rr().
    if(bahnSpaeteTexte.length>2&&bahnTextBesitzer.length){
      const BLK_MAX_HOCH=110, BLK_MAX_HOCH_EIGEN=260;
      const bloecke=[]; let bi=-1;
      for(let i=0;i<bahnSpaeteTexte.length;i++){
        while(bi+1<bahnTextBesitzer.length&&bahnTextBesitzer[bi+1].von<=i)bi++;
        if(bi<0)continue;
        const own=bahnTextBesitzer[bi];
        let blk=bloecke.length&&bloecke[bloecke.length-1].u===own.u?bloecke[bloecke.length-1]:null;
        if(!blk){ blk={u:own.u,eintraege:[],items:new Map()}; bloecke.push(blk); }
        const q=bahnSpaeteTexte[i], key=q.t+"|"+q.x+"|"+q.y;
        let it=blk.items.get(key);
        if(!it){ it={q,idx:[]}; blk.items.set(key,it); blk.eintraege.push(it); }
        it.idx.push(i);
      }
      const prio=(u)=>u.id===bahnFokus?0:(u.seite===bahnEigeneSeite()?1:(takeshiHaupt.has(u)?2:3));
      const reihenfolge=bloecke.map((b,i)=>({b,i,p:prio(b.u)})).sort((a,b)=>a.p-b.p||a.i-b.i);
      // Sichtgrenzen in Weltkoordinaten (Kamera-Transform ohne Drehung; sonst keine Grenze): unterhalb der Kopfleiste, oberhalb der Fusszeile.
      const tr=ctx.getTransform(), kam=Math.abs(tr.b)<1e-6&&Math.abs(tr.c)<1e-6&&tr.d>0;
      const sichtOben=kam?(54-tr.f)/tr.d:null, sichtUnten=kam?(ctx.canvas.height-34-tr.f)/tr.d:null;
      ctx.save();
      const gelegt=[], haltelinien=[], weg=new Set();
      for(const {b,p} of reihenfolge){
        for(const it of b.eintraege){
          const q=it.q, m=/(\d+(?:\.\d+)?)px/.exec(q.font||""), px=m?+m[1]:9.5;
          ctx.font=q.font; const w=ctx.measureText(q.t).width+3;
          const x0=q.ta==="left"?q.x:(q.ta==="right"?q.x-w:q.x-w/2);
          it.box={l:x0-1,r:x0+w,t:q.y-px*0.9,b:q.y+px*0.2};
        }
        // Suche: erst nach oben (gerade so weit, dass der Block frei steht und noch im Bild bleibt), sonst nach unten unter den Pulk.
        const hoch=(sichtOben)=>{
          let dy=0;
          for(let runde=0;runde<14;runde++){
            let stoss=null;
            for(const it of b.eintraege)for(const g of gelegt){
              if(it.box.r>g.l&&it.box.l<g.r&&it.box.b+dy>g.t&&it.box.t+dy<g.b){ const z=g.t-it.box.b-1; if(stoss===null||z<stoss)stoss=z; }
            }
            if(stoss===null)return (sichtOben===null||Math.min(...b.eintraege.map(c=>c.box.t))+dy>=sichtOben)?dy:null;
            dy=stoss;
          }
          return null;
        };
        const runter=(sichtUnten)=>{
          let dy=0;
          for(let runde=0;runde<14;runde++){
            let stoss=null;
            for(const it of b.eintraege)for(const g of gelegt){
              if(it.box.r>g.l&&it.box.l<g.r&&it.box.b+dy>g.t&&it.box.t+dy<g.b){ const z=g.b-it.box.t+1; if(stoss===null||z>stoss)stoss=z; }
            }
            if(stoss===null)return (sichtUnten===null||Math.max(...b.eintraege.map(c=>c.box.b))+dy<=sichtUnten)?dy:null;
            dy=stoss;
          }
          return null;
        };
        let dy=hoch(sichtOben);
        const maxHoch=p<=1?BLK_MAX_HOCH_EIGEN:BLK_MAX_HOCH;
        if(dy!==null&&-dy>maxHoch)dy=null;
        if(dy===null){ const d2=runter(sichtUnten); if(d2!==null&&d2<=maxHoch)dy=d2; }
        if(dy===null){
          if(p>1){ for(const it of b.eintraege)for(const i of it.idx)weg.add(i); continue; }
          dy=hoch(null)||0;   // eigener Block bleibt immer, notfalls auch angeschnitten
        }
        for(const it of b.eintraege){
          const box={l:it.box.l,r:it.box.r,t:it.box.t+dy,b:it.box.b+dy};
          gelegt.push(box);
          if(dy!==0){ for(const i of it.idx)bahnSpaeteTexte[i].y+=dy; if(it.q.ta!=="right")bahnLabelSchwebeBoxen.push({x:(box.l+box.r)/2,y:it.q.y+dy,halbBreite:(box.r-box.l)/2}); }
        }
        if(Math.abs(dy)>14){
          const nameIt=b.eintraege.reduce((a,c)=>(c.box.b>a.box.b?c:a));
          const unten=Math.max(...b.eintraege.map(c=>c.box.b))+dy, oben=Math.min(...b.eintraege.map(c=>c.box.t))+dy;
          haltelinien.push(dy<0?{x:nameIt.q.x,y0:unten+1,y1:nameIt.box.b+1,fs:nameIt.q.fs}:{x:nameIt.q.x,y0:nameIt.box.b+1,y1:oben-1,fs:nameIt.q.fs});
        }
      }
      if(weg.size){ const rest=bahnSpaeteTexte.filter((_,i)=>!weg.has(i)); bahnSpaeteTexte.length=0; for(const q of rest)bahnSpaeteTexte.push(q); }
      ctx.globalAlpha=0.55; ctx.lineWidth=1;
      for(const l of haltelinien){ ctx.strokeStyle=l.fs; ctx.beginPath(); ctx.moveTo(l.x,l.y0); ctx.lineTo(l.x,l.y1); ctx.stroke(); }
      ctx.restore();
    }
    // </hash-aus>
    if(bahnSpaeteTexte.length){
      ctx.save();
      for(const q of bahnSpaeteTexte){
        ctx.font=q.font; ctx.fillStyle=q.fs; ctx.strokeStyle=q.ss; ctx.lineWidth=q.lw; ctx.globalAlpha=q.ga;
        ctx.textAlign=q.ta; ctx.textBaseline=q.tb; ctx.lineJoin=q.lj;
        if(typeof q.fi==="string")ctx.filter=q.fi;
        (q.fuell?bahnTextOrigF:bahnTextOrigS).call(ctx,q.t,q.x,q.y);
      }
      ctx.restore();
    }
    if(takeshiStartListe.length)takeshiStartfeldZeichnen(takeshiStartListe);
    if(zfSeiteAn)zeichneZfZielEtiketten(zfZielListe,bahnLabelSchwebeBoxen);
    // SCHNAUFEN (Zeitfahren-Seitenansicht): zeitfahrenSchnaufenZeichnen() (61-06).
    zeitfahrenSchnaufenZeichnen(zfSchnaufListe);
    if(zfIsoAn&&zfAbsListe)zfAbsMarkePost(bahnTextOrigF);
    if(zfIsoAn&&zfAbAn())zfSpezPost();   // S3: die Pfeile der Spezialisten ueber allen Figuren   // S2: Ring, Pfeil und Beschriftung des Tackles an der Engstelle ueber allen Figuren
    if(zfIsoAn){ zfSwPost(bahnTextOrigF); zfBoPost(bahnTextOrigF); }   // 64-11: Atemwolken, Schweiss, Jubel und der eine Ruf ueber allem
    ctx.globalAlpha=1;   // s. `wartet`-Dimmung oben — nichts Nachfolgendes soll sie erben.
    // S-N5b STATIONSDUELL-TAFEL MIT SIEGER (Spurt): spurtStationsduellTafelZeichnen() (63-04).
    if(BA().spurt && spurtSaeule.aktiv && !istRoute() && !istHyroxHalle())spurtStationsduellTafelZeichnen();
    // ST-2: STAND NACH JEDEM WECHSEL (Staffel): staffelWechselTafelZeichnen() (62-08).
    if(BA().staffel && staffelWechselAnzeige && rennT<staffelWechselAnzeige.bis)staffelWechselTafelZeichnen();
    // TAKESHI-ZIELBAND (20.12.): Finisher mit Zielzeit und Abstand, takeshiZielbandZeichnen() (61-04).
    if(BA().takeshi)takeshiZielbandZeichnen();
    // TT-3: GEISTERFAHRER (Zeitfahren): zeitfahrenGeistZeichnen() (61-06).
    if(BA().startAbstand && bahnFokus!=null)zeitfahrenGeistZeichnen(zfSeiteAn,bahnLabelSchwebeBoxen);
    // AUSGEWAEHLT FUER EINE ANSAGE — und zwar ZULETZT gezeichnet, ueber allen Figuren.
    // Im Pulk (die Kamera zoomt bis 3,4x heran) malen die spaeter gezeichneten Sprites
    // sonst ueber die Marke des frueher gezeichneten Laeufers, und ausgerechnet im
    // dichten Feld — dort, wo man sie braucht — ist sie dann weg.
    //
    // Sie liegt am BODEN, nicht ueber dem Kopf: dort stehen schon Name (y-30) und Plan
    // (y-40), und die Bahnen liegen nur rund 30 px auseinander. Zwei Ringe statt eines
    // dicken — der aeussere hebt sich vor der hellen Bahn ab, der innere vor dem
    // dunklen Schatten darunter. Dazu ein kurzer Strich nach unten, damit die Marke
    // auch dann noch zu finden ist, wenn zwei Figuren uebereinanderstehen.
    const gewaehlt=bahnWahl==null?null:LAEUFER.find(u=>u.id===bahnWahl&&u.fertig==null);
    if(gewaehlt){
      const {x:gx,y:gy}=laeuferXY(gewaehlt);
      ctx.save();
      ctx.strokeStyle=ANSAGE_FARBE;ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(gx,gy+16,18,7.5,0,0,6.283);ctx.stroke();
      ctx.globalAlpha=0.65;ctx.lineWidth=1.4;
      ctx.beginPath();ctx.ellipse(gx,gy+16,12,5,0,0,6.283);ctx.stroke();
      ctx.globalAlpha=1;ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(gx,gy+24);ctx.lineTo(gx,gy+30);ctx.stroke();
      ctx.restore();
    }
    // PARTIKEL-EFFEKTE AUF DER BAHN (Item 1, s. Recherche-Dokument oben): dasselbe
    // EFFEKTE/zeichneEffekte, das draw() im Kampf am Ende aufruft, war auf der Bahn nie
    // verdrahtet -- effekt() wurde an den Chaos-Stellen in stepSpurt zwar schon gefuellt
    // (Rempler-Treffer/Ausweichen/Gedraenge, s. dort), aber nie gezeichnet. Vor den
    // Schwebetexten, damit ein Text nie unter einem frischen Effekt verschwindet --
    // dieselbe Reihenfolge wie im Kampf-draw().
    zeichneEffekte(1/60);
    // TEAM-FEIER STAFFEL (Konzept 3.3/2.4): Lichtblitz, Konfetti, Feuerwerk -- nach den
    // Figuren und vor den Schwebetexten (Zahlen bleiben lesbar). Ohne eigenen Anker (das
    // "finale" aus endstandVormerken()) kommt der Ursprung vom Schlusslaeufer der Seite, sonst
    // vom gerade laufenden Laeufer -- beide ueber staffelFeierAnker() unter das Bahn-HUD
    // gezogen; aus demselben Grund liegt das Feuerwerk-Band bei 0,50-0,68 H statt im oberen
    // Drittel (s. teamFeierEffekte). Nur Staffel; jede andere Bahn ruft das hier nicht.
    if(staffelFeier)teamFeierEffekte(s=>{
      const o=LAEUFER.find(l=>l.seite===s&&l.bein===(BA().jeSeite-1)&&l.fertig!=null)
        ||LAEUFER.find(l=>l.seite===s&&l.aktiv);
      return o?staffelFeierAnker(laeuferXY(o)):null;
    },{feuerwerkAb:0.50});
    // SCHWEBETEXTE. Sie fehlten auf der Bahn komplett: stepSpurt ruft schwebe() an acht
    // Stellen ("stolpert", "getackelt", "eingebrochen", "Stab weiter", "ausgeschieden"
    // ...), gezeichnet wurden sie aber nur im Kampf (draw), im Feldspiel und auf der
    // Buehne — draw() springt fuer die Bahn vorher mit `return` hier herein. Die
    // Ereignisse standen damit nur im Ticker, nie am Laeufer.
    //
    // Verankert am LAEUFER (_laeufer), nicht an den festen Koordinaten aus dem Moment
    // des Ereignisses: die Bahnkamera zoomt und schwenkt (kameraUpdate), ein fester
    // Punkt waere schon nach einem halben Sekundenbruchteil neben der Figur. Dieselbe
    // Loesung wie im Feldspiel (_spieler dort). Ohne Anker bleibt x/y als Rueckfall.
    // KOLLISIONSVERMEIDUNG FUER SCHWEBETEXTE (Broadcast-Audit Runde 2, Punkt 14, 30.09.,
    // dieselbe zweite Haelfte des Phase-5-Musters wie im Kampf, s. draw()s
    // floatPositionen-Kommentar dort): bislang gab es auf der Bahn UEBERHAUPT keine
    // Kollisionspruefung fuer Schwebetexte -- an einer Takeshi-Falle mit mehreren
    // gleichzeitig auftreffenden Laeufern ("gerammt"/"haelt stand"/"stolpert") lagen ihre
    // Schwebetexte deckungsgleich uebereinander. `bahnFloatPositionen` sammelt die bereits
    // versetzte Endposition jedes in DIESEM Frame gezeichneten Schwebetexts; kollidiert der
    // naechste (gleiche Bahn-Reihe UND ueberlappende gemessene Breite) mit einem schon
    // gezeichneten ODER mit einer der Name-/Platz-/GEIST-Boxen aus `bahnLabelSchwebeBoxen`
    // oben, wandert er eine Zeile weiter vom Kopf weg -- exakt dieselbe Bauart wie im Kampf,
    // nur dass hier Text rechtsbuendig NACH LINKS waechst (textAlign:"right") bzw. bei der
    // Ansage nach rechts, statt zentriert nach oben.
    const BAHN_FLOAT_DY_TOL=13,BAHN_FLOAT_ZEILENHOEHE=14,BAHN_FLOAT_SICHERHEIT=5;
    const bahnFloatPositionen=[];
    // AUSDUENNEN (29.11., Abgleich Arena-HUD Punkt 8): bei einem Puste-Einbruch mehrerer Fahrer standen bis zu acht
    // "eingebrochen"/"fängt sich" zugleich auf der Leinwand und deckten die Namensschilder. Gezeigt werden hoechstens
    // BAHN_FLOAT_MAX Schwebetexte, je gleichem Text hoechstens BAHN_FLOAT_JE_TEXT (Ansagen und kritische zuerst, dann die
    // frischesten); der Rest steht weiter im Ticker. Reine Anzeige: `floats` selbst bleibt unberuehrt.
    const BAHN_FLOAT_MAX=4,BAHN_FLOAT_JE_TEXT=2;
    const bahnFloatZeigen=new Set();
    {
      const jeText=new Map();
      const reihe=floats.slice().sort((a,b)=>(b.ansage?1:0)-(a.ansage?1:0)||(b.crit?1:0)-(a.crit?1:0)||b.life-a.life);
      for(const f of reihe){
        if(!f.ansage&&bahnFloatZeigen.size>=BAHN_FLOAT_MAX)continue;
        const n=jeText.get(f.txt)||0;
        if(!f.ansage&&n>=BAHN_FLOAT_JE_TEXT)continue;
        jeText.set(f.txt,n+1); bahnFloatZeigen.add(f);
      }
    }
    for(const f of floats){
      if(zfIsoAn)continue;   // Iso-Welt: keine Schwebetexte ueber den Figuren (Ticker und Regie-Feld tragen sie)
      if(!bahnFloatZeigen.has(f))continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.ansage?ANSAGE_FARBE:f.crit?css("--crit"):css("--ink");
      setzeFont(ctx,(f.ansage?"800 17px":f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
      // SIE STEHEN NEBEN DEM KOPF, NICHT DARUEBER. Ueber dem Kopf ist die Spalte voll
      // (Name y-30, Plan y-40) — und zwoelf Laeufer liegen bei enger Kamera nur rund
      // 30 px auseinander, ein hoch gesetzter Text landet also im Namen des Laeufers
      // ZWEI BAHNEN WEITER OBEN. Seitlich ist Platz: die Bahn ist breit, und in einer
      // Spur laeuft nur einer. Die Ansage rechts, alles Uebrige links — so ueberdeckt
      // der Ruf nie das Ereignis, das ihn ausgeloest haben koennte.
      ctx.textAlign=f.ansage?"left":"right";
      let fx=f.x, fy=f.y;
      if(f._laeufer!=null){
        const u=LAEUFER.find(x=>x.id===f._laeufer);
        if(u){ const p=laeuferXY(u); fx=p.x+(f.ansage?20:-20);
               fy=p.y-22-((1-f.life)*14); }
      }
      const halbBreite=ctx.measureText(f.txt).width/2+BAHN_FLOAT_SICHERHEIT;
      // MITTE DES TEXTES (20.12., Sichtung Spurt: "stolpert"/"getackelt" lagen ueber Namen und Plan): `fx` ist bei rechtsbuendigem Text
      // der RECHTE Rand (bei der Ansage der linke), die Kollisionspruefung verglich ihn aber mit den Mitten der Etiketten. Im Spurt
      // vergleicht sie jetzt die echte Mitte; ausserhalb des Spurts bleibt die alte Rechnung (Bild dort bit-gleich).
      const spurtF=disc==="spurt";
      const fm=spurtF?(f.ansage?fx+halbBreite-BAHN_FLOAT_SICHERHEIT:fx-halbBreite+BAHN_FLOAT_SICHERHEIT):fx;
      let versatz=0,frei=false;
      while(!frei){
        frei=true;
        for(const p of bahnFloatPositionen){
          if(Math.abs(fy-versatz*BAHN_FLOAT_ZEILENHOEHE-p.fy)<BAHN_FLOAT_DY_TOL
            &&Math.abs(fm-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        if(frei)for(const p of bahnLabelSchwebeBoxen){
          if(Math.abs(fy-versatz*BAHN_FLOAT_ZEILENHOEHE-p.y)<BAHN_FLOAT_DY_TOL
            &&Math.abs(fm-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        if(!frei)versatz++;
        if(spurtF&&versatz>6)break;
      }
      fy-=versatz*BAHN_FLOAT_ZEILENHOEHE;
      if(spurtF)fy=Math.max(fy,bahnOben()+6);   // nie in die Stationsetiketten ueber der obersten Bahn
      bahnFloatPositionen.push({x:fm,fy,halbBreite});
      if(spurtF&&(f.crit||SPURT_KAM_EREIGNIS.has(f.txt))){
        ctx.lineWidth=2.5; ctx.lineJoin="round"; ctx.strokeStyle="rgba(8,10,14,.8)"; ctx.strokeText(f.txt,fx,fy);   // Kontur wie die Namen: lesbar auf Bahn und Wasser
      }
      ctx.fillText(f.txt,fx,fy);
      ctx.globalAlpha=1;
    }
    zeichneStreckenband();
    if(bahnPodAnzeigeAktiv())zeichneBahnPodTafel();
  }

  // G-2: STRECKENBAND / COURSE STRIP (Abschnitt 7, "groesster Einzelnutzen ueber vier
  // Bahnen"). Ein schmaler Ueberblicksstreifen, der IMMER die ganze Strecke zeigt -- eine
  // eigene, lineare Positionsabbildung (`bandX`), unabhaengig von Kamera-Zoom/-Schwenk
  // (bewusst NICHT camX/camY, die genau daran haengen). Voreinstellung Abschnitt 9.4:
  // unten im Zeitfahren (oben steht dort schon das Hoehenprofil-Panel neben der Leinwand),
  // oben in den anderen drei (bei Takeshi ist unten ohnehin das Burgpunkte-Band). Reine
  // Anzeige, zuletzt gezeichnet (also immer oben auf dem Bild) -- liest nur Felder, die die
  // Simulation ohnehin fuehrt (u.pos/u.fertig/u.raus/BA().hindernisse/gesamtfortschritt),
  // schreibt nichts, ruft nie rr().
  function zeichneStreckenband(){
    const A=BA();
    if(A.startAbstand&&zfSeite()){ zeichneZfProfilstreifen(); if(zfIso()){ zfIsoKopf(); zfIsoUeberlagerung(); } else zeichneZfKopf(); return; }
    const unten=!!A.startAbstand;                  // Zeitfahren: Band unten, sonst oben
    const rand=26, bx0=rand, bx1=W-rand, by=unten?H-13:13;
    const bandX=(frac)=>bx0+Math.max(0,Math.min(1,frac))*(bx1-bx0);
    ctx.save();
    ctx.fillStyle="rgba(8,10,14,.55)";
    ctx.fillRect(bx0-6,by-7,(bx1-bx0)+12,14);
    ctx.strokeStyle="rgba(255,255,255,.30)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(bx0,by); ctx.lineTo(bx1,by); ctx.stroke();
    if(A.staffel){
      // TEAM-FORTSCHRITT STATT EINZEL-LAEUFER (Abschnitt 7: "die Punkte zeigen den
      // Teamfortschritt (gesamtfortschritt(seite)), nicht den einzelnen Laeufer").
      const n=A.jeSeite||6;
      ctx.strokeStyle="rgba(255,225,120,.5)"; ctx.lineWidth=1;
      for(let i=1;i<n;i++){ const x=bandX(i/n); ctx.beginPath(); ctx.moveTo(x,by-6); ctx.lineTo(x,by+6); ctx.stroke(); }
      for(let seite=0;seite<bahnSeitenN();seite++){
        const x=bandX(gesamtfortschritt(seite));
        ctx.beginPath(); ctx.arc(x,by,4.5,0,6.283);
        ctx.fillStyle=bahnSeitenFarbe(seite); ctx.fill();
        ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineWidth=1; ctx.stroke();
      }
    } else {
      // STATIONEN/FALLEN/ZWISCHENZEITEN ALS STRICHE -- dieselbe Streckenliste, die die
      // Bahn selbst schon fuehrt (BA().hindernisse; Time-Trial zusaetzlich seine ZZ).
      // ARENA B: die Marken sitzen dort, wo die Wegtabelle die sieben Arbeitsabschnitte hat (Bogenlaenge s),
      // in der Farbe ihrer Gruppe -- sonst liefen Marken (gleichmaessig 0,14..0,86) und Laeuferpunkte (s)
      // auseinander.
      const arenaMarken=(bahnHyroxAktiv&&istHyroxHalle()&&HYROX_WEG)?HYROX_WEG.abschnitte.filter(q=>q.art==="arbeit"):null;
      const gBand={technik:"rgba(69,176,201,.95)", kletter:"rgba(242,160,61,.95)", kraft:"rgba(199,68,68,.95)"};
      if(arenaMarken){
        arenaMarken.forEach((q)=>{ const x=bandX((q.s0+q.s1)/2);
          ctx.strokeStyle=gBand[q.gruppe]||"rgba(255,255,255,.45)"; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(x,by-5); ctx.lineTo(x,by+5); ctx.stroke(); });
      } else for(const frac of (A.hindernisse||[])){
        const x=bandX(frac);
        ctx.strokeStyle=A.takeshi?"rgba(220,190,120,.65)":"rgba(255,255,255,.45)"; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(x,by-5); ctx.lineTo(x,by+5); ctx.stroke();
      }
      for(const frac of (A.zwischenzeiten||[])){
        const x=bandX(frac);
        ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.4;
        ctx.beginPath(); ctx.moveTo(x,by-6); ctx.lineTo(x,by+6); ctx.stroke();
      }
      { const x=bandX(1); ctx.strokeStyle="#fff"; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(x,by-6); ctx.lineTo(x,by+6); ctx.stroke(); }
      // LAEUFER-PUNKTE. `u.pos` ist bei allen vier Bahnen dieselbe 0..1-Streckengroesse
      // (auch auf Takeshis Route und im Zeitfahren, s. bahnHochrechnung()/bahnRangliste()),
      // deshalb genuegt EINE Formel statt einer Fallunterscheidung je Bahn-Art.
      // DER FUEHRENDE TRAEGT EINEN RING (Runde 2, Regel 6: Marker am Akteur) -- dieselbe ID,
      // die der Ticker fuer den Fuehrungswechsel schon fuehrt (bahnHotSeatId/
      // bahnFuehrenderId, s. updateHudBahn G-1), hier nur zusaetzlich sichtbar.
      const leaderId=A.startAbstand?bahnHotSeatId:bahnFuehrenderId;
      // HYROX-FAHRPLAN (Design-Dokument 7.8): mit aktivem Fahrplan sitzen die Laeuferpunkte
      // bei `hyroxZustand(u).s`, nicht bei `u.pos` -- sonst zeigte das Band (wie die
      // Rangleiste) vom Start an den Endstand (Abschnitt 2.2). Jede andere Bahn liest
      // weiterhin `u.pos` unveraendert.
      const hyroxFahrplanAktiv=bahnHyroxAktiv&&LAEUFER[0]&&LAEUFER[0].hyroxPlan;
      for(const u of LAEUFER){
        const x=bandX(Math.min(1,Math.max(0,hyroxFahrplanAktiv?hyroxZustand(u).s:u.pos)));
        // AUSGESCHIEDEN BLEIBT ALS GRAUES ✗ AN SEINER STELLE STEHEN (Abschnitt 7: "so sieht
        // man auch im Band, WO das Feld zerlegt wurde") -- exklusiv Takeshi, jede andere
        // Bahn kennt kein `u.raus`.
        if(A.takeshi&&u.raus){
          ctx.fillStyle="#8795A9"; setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
          ctx.fillText("✕",x,by+3); setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
          continue;
        }
        ctx.beginPath(); ctx.arc(x,by,u.id===leaderId?4.5:2.6,0,6.283);
        ctx.fillStyle=bahnSeitenFarbe(u.seite); ctx.fill();
        if(u.id===leaderId){ ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.6; ctx.stroke(); }
      }
    }
    ctx.restore();
  }

