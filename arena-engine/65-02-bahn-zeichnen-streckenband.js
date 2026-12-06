  function zeichneSpurt(){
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
    // Seitenansicht: der Fokus-Laeufer (dem die Kamera folgt) wird ZULETZT gezeichnet, steht also nie hinter einem
    // Nebenmann (Rework 16.11.); unter den uebrigen bleibt die Tiefenstaffelung nach y.
    const reihe=(istRoute()||istHyroxHalle()||zfSeiteAn)?[...LAEUFER].sort((a,b)=>(zfSeiteAn?((a.id===bahnFokus)-(b.id===bahnFokus)):0)||laeuferXY(a).y-laeuferXY(b).y):LAEUFER;
    // Die Figur waechst mit der Kamera, damit sie auf einer bei 3,4x 190 px breiten Route
    // nicht als 32-px-Sprite verloren geht. Bei Zoom 1 ist sie so gross wie bisher.
    // Name, Plan und Sterne bleiben im Bildschirmraum, skalieren also NICHT mit.
    // Seitenansicht: die Figur waechst ein wenig mit dem Zoom der Folgekamera (Rework 16.11., bei Zoom 2,3 um 1/5).
    const sk0=istHyroxHalle()?Math.min(1.35,0.75+0.15*cam.zoom):(istRoute()?Math.min(1.3,0.9+0.12*cam.zoom):(zfSeiteAn?Math.min(1.2,0.95+0.11*cam.zoom):1));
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
    const zfSchnaufListe=[];     // Seitenansicht: Atemwolken werden nach ALLEN Figuren gezeichnet, damit keine Nachbarfigur sie ueberdeckt
    const zfZielListe=[];        // Seitenansicht: Etiketten der Eingelaufenen, nach allen Figuren mit Kollisionsvermeidung gezeichnet (zeichneZfZielEtiketten)
    zfEtik=[];
    // Vorgemerkte Etikettentexte (s. `ctx.fillText=bahnTextMerkF` in der Laeuferschleife unten).
    const bahnSpaeteTexte=[], bahnTextOrigF=ctx.fillText, bahnTextOrigS=ctx.strokeText;
    // LESBARKEIT TAKESHI-POD (Welle 4, 22.11., Chris: "unuebersichtlich"): bei 24 Laeufern auf einer Route stapelten
    // sich 24 dreizeilige Etiketten. Im Vier-Team-Pod tragen nur noch die Hauptdarsteller Name/Plan/Punkte: das eigene
    // Team (Seite 0, Heim), der Fuehrende JEDES Teams und alle im Ziel. Alle anderen bekommen eine kleine Marke in
    // Teamfarbe ueber dem Kopf (Teamzugehoerigkeit bleibt lesbar), der Name steht weiter im Ticker und der Wertung.
    // Liest nur u.pos/u.seite/u.fertig/u.raus, schreibt nichts zurueck; Menge in WeakSet-freier Lokalvariable je Bild.
    const takeshiHaupt=new Set();
    const podLesbar=!!BA().takeshi&&bahnPodAnzeigeAktiv()&&LAEUFER.length>12;
    if(podLesbar){
      const besterJeSeite={};
      for(const o of LAEUFER){ if(o.fertig!=null||o.raus)continue; const b=besterJeSeite[o.seite]; if(!b||o.pos>b.pos)besterJeSeite[o.seite]=o; }
      for(const k in besterJeSeite)takeshiHaupt.add(besterJeSeite[k]);
    }
    let bahnTextAus=false;
    const bahnTextMerk=(fuell)=>(t,x,y)=>{
      if(bahnTextAus)return;
      bahnSpaeteTexte.push({fuell,t,x,y,font:ctx.font,fs:ctx.fillStyle,ss:ctx.strokeStyle,lw:ctx.lineWidth,
        ga:ctx.globalAlpha,ta:ctx.textAlign,tb:ctx.textBaseline,lj:ctx.lineJoin,fi:ctx.filter});
    };
    const bahnTextMerkF=bahnTextMerk(true), bahnTextMerkS=bahnTextMerk(false);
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
      const platz=rennFertig.indexOf(u);
      let {x,y}=laeuferXY(u);
      // WARTENDE AM START (Seitenansicht, Task #155): zwoelf Namen auf einem Podest waren der "Textsalat".
      // Nur der naechste Starter traegt Etiketten (und von den Eingelaufenen nur die letzten drei plus der Hot Seat), die uebrigen sind schlichte Figuren (die
      // Rampenuhr nennt den Naechsten ohnehin). `zfWk` -1 = steht nicht auf der Rampe.
      const zfWk=(zfSeiteAn&&u.fertig==null&&(u.startT||0)>rennT)?zfWarteIndex(u):-1;
      if(zfWk>=ZF_RAMPE_SICHT&&u.id!==bahnFokus)continue;     // mehr als fuenf Wartende passen nicht aufs Podest, die uebrigen stehen dahinter (Rampenuhr zaehlt sie)
      const zfFokusU=zfSeiteAn&&u.id===bahnFokus;                          // der Laeufer, dem die Kamera folgt
      const zfFremd=zfSeiteAn&&!zfFokusU&&u.fertig==null;                  // unterwegs oder auf der Rampe, aber nicht im Fokus: nur Startnummer, gedaempft
      const zfBlase=zfFokusU&&u.fertig==null;                              // der Fokus traegt die Blase statt Name/Plan (auf der Rampe mit dem Countdown)
      const zfLabelAus=!zfFokusU&&(zfWk>=1||zfFremd||(zfSeiteAn&&u.fertig!=null&&platz>=0&&platz<rennFertig.length-1&&u.id!==bahnHotSeatId));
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
      if(hotSeat){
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
      const raus=!!u.raus;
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
      // Richtung fuer das Startnummernband unten -- dieselbe blickAus()-Eingabe wie der
      // zeichneSprite()-Aufruf direkt darunter, damit Band und Laeufer nie auseinanderlaufen.
      const parcRicht=parcTakeshi
        ? blickAus({vx:u.stolper>0?0:(tg?tg.tx*4:(wartet?0:4)),vy:tg?tg.ty*4:0,side:u.seite}) : 0;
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
        vx:u.stolper>0?0:(tg?tg.tx*4:(wandBlick?0:((wartet&&!anlaufLaeuft)?0:4))),
        vy:tg?tg.ty*4:(wandBlick?-4:0), side:u.seite,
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
        lunge:Math.max((u.lungeVis>0||stationsDuellStoss(u))?0.15:0,hyroxLunge),
        down:bahnHyroxAktiv?false:(u.stolper>0),
        vizSturz:bahnHyroxAktiv?false:(u.stolper>0),
        hyroxPose:hyroxAktivPose, hyroxProg,
        hp:1,max:1};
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
      const zfSeiteWinkel=zfAufStrecke?zfWinkel(u.pos)*0.25:0;
      const zfErsch=zfAufStrecke?Math.max(0,Math.min(1,u.vizErschoepft||0)):0;
      ctx.save(); ctx.translate(x,y+16-parcHop-huerdeHop+feierDy); if(parcTaumel||zfTilt||zfSeiteWinkel||zfErsch)ctx.rotate(parcTaumel+zfTilt+zfSeiteWinkel+zfErsch*0.12);
      ctx.scale(sk,sk*parcDuck*zfHaltung*huerdeHaltung*hyroxKraftHaltung*(1-zfErsch*0.06)); ctx.translate(-x,-(y+16));
      // ENTSAETTIGT STATT VOLLFARBIG (s. Kommentar an `raus` oben): `ctx.filter` gilt nur
      // innerhalb dieses save/restore-Blocks, also nur fuer die Figur selbst -- Name, Plan
      // und Puste-Leiste (ausserhalb dieses Blocks gezeichnet) bleiben scharf und tragen
      // ihre eigene Dimmung ueber `dimAlpha` (oben).
      // PERFORMANCE (Review 16.11.): statt `ctx.filter` auf JEDER der vielen Zeichenoperationen des
      // Sprites wird der Ausgeschiedene in ein kleines Offscreen-Blatt gezeichnet, dort einmal
      // entsaettigt und als Bild aufgelegt (zeichneSpriteGrau). Rueckfall auf den alten Filter nur,
      // wenn die Transformation das nicht hergibt (stark gezoomt/ohne getTransform).
      if(raus){
        if(!zeichneSpriteGrau(ctx,parcSpriteArg,x,y)){
          ctx.filter="grayscale(1) brightness(0.8)";
          zeichneSprite(ctx,parcSpriteArg,x,y);
          ctx.filter="none";
        }
      } else zeichneSprite(ctx,parcSpriteArg,x,y);
      // STARTNUMMERNBAND (DISZIPLIN_PROP.takeshi, PR 0.2-Format, A3 20→25/Assets 95→100 --
      // separater Bonus, s. PR-Beschreibung, nicht Teil der Movement-Rechnung oben). Nur
      // waehrend der Laeufer aktiv im Rennen ist (`u.fertig==null`) -- Ziel/Ausscheiden zeigen
      // ohnehin schon eine eigene Platz-/"ausgeschieden"-Zeile, s. weiter unten in dieser
      // Schleife, ein zusaetzliches Band dort waere nur Rauschen. Sitzt INNERHALB desselben
      // ctx.save/scale/restore-Blocks wie der Laeufer selbst, erbt also Position, Kamera-Zoom
      // und den Taumel-/Duck-Ausschlag der M4-Posen automatisch mit.
      //
      // ANKERFORMEL WIE HOCKEY/HEBEN (Review-Fund 12.09., zuvor bei :3011/:3026 kopiert,
      // s. Kommentar dort "eine Zellkoordinate (cx,cy) liegt auf dem Bildschirm bei
      // x-32*Z+cx*Z und y-46*Z+cy*Z"): Z ist derselbe Faktor, den zeichneSprite() intern fuer
      // parcSpriteArg berechnet (groesseFaktor*hoehenKorrektur*bauSkala) — hier repliziert,
      // weil der Aufruf ausserhalb von zeichneSprite liegt und dessen internes Z nicht
      // zurueckgibt. groesseFaktor(parcSpriteArg.groesse) ist fuer Bahn-Laeufer immer 1
      // (kein `.groesse`-Feld gesetzt), bleibt aber Teil der Formel fuer den Fall, dass sich
      // das aendert.
      if(parcTakeshi&&u.fertig==null){
        const prop=DISZIPLIN_PROP.takeshi, hp=prop.hand[parcRicht]||prop.hand[2];
        const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
          *bauSkala(BAU[u.n]||BAU_STD);
        prop.zeichne(ctx,x-32*parcZ+hp.x*parcZ,y-46*parcZ+hp.y*parcZ,parcZ,
          parcRicht,u.vizZustand||"laufen",(u.id??0)+1);
      }
      // STARTNUMMER-WESTE (DISZIPLIN_PROP["time-trial"], A3 55→80, Ziel 10, Opus-Plan
      // Top-Zehn-ueber-90 16.09. Abschnitt 5.1.a, NACHGEBESSERT nach Review an PR #952 --
      // s. Kommentar bei ZF_BRUST oben fuer den vollstaendigen Befund und die Begruendung
      // des Wechsels vom Kopf auf die Brust): sitzt wie das Startnummernband INNERHALB
      // desselben ctx.save/scale/restore-Blocks wie der Laeufer selbst -- erbt Position,
      // Kamera-Zoom und die M4-Duck-/Taumel-Ausschlaege automatisch mit, exakt wie beim
      // Startnummernband oben. `bahnRicht` (statt `parcRicht`, das nur fuer Takeshis
      // Routen-Tangente gilt) ist dieselbe blickAus()-Eingabe, die zeichneSprite() intern
      // fuer GENAU dieses parcSpriteArg berechnet -- Time-Trial kennt kein `route:true`
      // (anders als Takeshi), die Weste dreht sich also immer exakt mit dem Koerper, nie
      // eine zweite, potenziell abweichende Berechnung. `zfNeigung` ist dieselbe Zahl, die
      // zfTilt/zfHaltung zwei Zeilen oben fuer den Rumpf lesen -- die Weste zahlt auf GENAU
      // dasselbe Bild ein statt eine dritte, unabhaengige Neigungsquelle zu erfinden.
      if(BA().zeitfahren&&u.fertig==null){
        const prop=DISZIPLIN_PROP["time-trial"];
        const bahnRicht=blickAus(parcSpriteArg);
        const bp=prop.brust[bahnRicht]||prop.brust[2];
        const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
          *bauSkala(BAU[u.n]||BAU_STD);
        const zfWestePhase=zfNeigung>0.05?"steigung":zfNeigung<-0.05?"abfahrt":"ebene";
        prop.zeichne(ctx,x-32*parcZ+bp.x*parcZ,y-46*parcZ+bp.y*parcZ,parcZ,bahnRicht,zfWestePhase);
      }
      // SPIKES (DISZIPLIN_PROP.spurt, A3 55→80, Ziel 11, Opus-Plan Top-Zehn-ueber-90 16.09.
      // Abschnitt 5.2): dieselbe Aufrufstelle/Anker-Formel wie beim Aero-Helm oben, mit dem
      // Fuss statt des Kopfes als Anker. `u.huerde>0` waehlt die Sprungphase -- dieselbe
      // Bedingung, die `parcHop` bei Takeshi und die neue `u.vizHuerde`-Pose unten fuer den
      // Sprung ueber die Huerde benutzen, damit Spikes und Koerper nie auseinanderlaufen.
      if(BA().spurt&&u.fertig==null){
        const prop=DISZIPLIN_PROP.spurt;
        const bahnRicht=blickAus(parcSpriteArg);
        const hp=prop.fuss[bahnRicht]||prop.fuss[2];
        const parcZ=groesseFaktor(parcSpriteArg.groesse)*hoehenKorrektur(parcSpriteArg)
          *bauSkala(BAU[u.n]||BAU_STD);
        prop.zeichne(ctx,x-32*parcZ+hp.x*parcZ,y-46*parcZ+hp.y*parcZ,parcZ,bahnRicht,
          u.huerde>0?"huerde":"laufen");
      }
      ctx.restore();
      // SCHNAUFEN (Task #155): Atemwolken sammeln, gezeichnet werden sie nach der Schleife (s. dort).
      if(zfAufStrecke&&zfErsch>0.3&&(zfFokusU||u.leer))zfSchnaufListe.push({x,y,u,zfErsch});
      // ================== C6.2: BALANCE-RING (Broadcast-Optik-Recherche 27.09., Klasse A)
      // ==================
      // Konzept 5.3 (Climbing-Neubau, nicht gebaut) und Doku C6.2: "man sieht nicht, dass
      // jemand wackelt" -- `u.balance` (0..1, stepSpurt() senkt sie durch Steigung/leere
      // Puste/Kraftzug/Umsetzen, s. BAHN_ART.climbing.balanceSteigungGrad-Kommentar) wirkt
      // laengst auf den Duelldruck und die Grifferfolgschance, war aber nirgends abzulesen.
      // Reiner Lesezugriff auf ein bestehendes Motor-Feld, schreibt nichts, kein rr() --
      // derselbe Vertrag wie jede andere Zeichnung in dieser Funktion. Nur fuer Climbing
      // (`istWand()`) und nur, solange geklettert wird (kein Ring auf einer bereits
      // ausgestiegenen oder fertigen Figur, die ohnehin nicht mehr wackelt).
      if(istWand() && u.fertig==null && u.stolper<=0){
        const bal=u.balance??1;
        ctx.save();
        ctx.globalAlpha=0.85;
        ctx.lineWidth=2;
        // Ab 0,6 gelb, unter 0,4 rot und leicht zitternd (Doku: "ab 0,6 gelb, unter 0,4 rot
        // und zitternd") -- darueber ein ruhiger, kaum sichtbarer Ring, damit das Bild bei
        // guter Balance nicht unnoetig unruhig wird.
        const wackelt=bal<0.4;
        const jx=wackelt?Math.sin(buehneT*30+u.id)*1.6:0;
        ctx.strokeStyle=bal<0.4?"#ff5a4a":bal<0.6?"#f2d75a":"rgba(255,255,255,.30)";
        ctx.beginPath();
        ctx.arc(x+jx,y+2,15*sk,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0.06,bal));
        ctx.stroke();
        ctx.restore();
      }
      // DER STAB (A3/M-Ziel 6, DISZIPLIN_PROP.staffel/zeichneStab, s. dort): nur der
      // AKTUELLE Traeger zeigt ihn -- im Normalfall der gerade Laufende, waehrend der
      // 0,55-Sekunden-Uebergabe-Animation (stepStaffel, s. dort) eine Zwischenposition
      // zwischen Geber- und Nehmerhand. Reiner Lesezugriff auf viz*-Felder, die
      // ausschliesslich stepStaffel schreibt -- diese Zeichenfunktion selbst schreibt nichts.
      if(BA().staffel && u.aktiv){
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
        // TK-3: NERVEN SICHTBAR (broadcast-optik-bahn-27-09.md Abschnitt 5.3, "heute kommt
        // 'ausgeschieden' ohne Vorwarnung"). Eine zweite, schmale Leiste in Lila unter der
        // Puste -- reiner Lesezugriff auf u.nerven/u.nervenMax, dieselben Felder, die
        // tempoVon() und das Ausscheiden in stepSpurt laengst nutzen ("if(BA().nervenKosten
        // && u.nerven<=0)"), hier nur gezeichnet. Pulsiert unter 25 %, damit ein
        // bevorstehendes Ausscheiden ANGEKUENDIGT wird, statt aus dem Nichts zu kommen.
        if(BA().nervenKosten && u.nervenMax){
          const nb=Math.max(0,u.nerven/u.nervenMax);
          const vorAlpha=ctx.globalAlpha;
          if(nb<0.25)ctx.globalAlpha=vorAlpha*(0.55+0.45*Math.sin(rennT*10));
          ctx.fillStyle="rgba(8,10,14,.55)"; ctx.fillRect(x-bw/2,y+26,bw,3);
          ctx.fillStyle="#9b6fd6"; ctx.fillRect(x-bw/2,y+26,bw*nb,3);
          ctx.globalAlpha=vorAlpha;
        }
      }
      // STARTRAMPE (Chris' Fund 13.09., Punkt 1: "zum start laufen nicht alle gleichzeitig
      // los"). Der Einzelstart ist richtig und gewollt — er war nur nicht angesagt. Wer
      // noch wartet, bekommt jetzt einen sichtbaren Countdown ueber dem Kopf, in
      // ZUSCHAUsekunden (s. bahnSpanneAnzeige). `u.vizRampe` schreibt ausschliesslich
      // stepZeitfahren; jede andere Bahn laesst es undefined und diese Zeile aus.
      // QA 16.11. (Fix-Paket C): ab hier bis zur Zeile `if(zfBlase)zeichneZfBlase` steht NUR Beschriftung
      // (Startuhr, Zwischenzeit, Name, Plan, Burgpunkte, Platz). Die Texte werden vorgemerkt und
      // nach der Laeuferschleife gezeichnet (`bahnSpaeteTexte`) -- sonst malte jeder spaeter
      // gezeichnete Laeufer (Nachbarbahn, Staffel-Wartereihe, Takeshi-Pulk) seinen Sprite ueber die
      // Etiketten der frueheren. Position, Schrift, Farbe, Kontur und Deckkraft sind unveraendert.
      bahnTextAus=podLesbar&&u.seite!==0&&u.fertig==null&&!takeshiHaupt.has(u);
      if(podLesbar){
        // Marke in Teamfarbe (alle ausser Hauptdarstellern) bzw. Bodenring (eigenes Team): lesbar auch ohne Namen.
        const farbe=bahnSeitenFarbe(u.seite);
        if(bahnTextAus||u.raus){
          ctx.save(); ctx.globalAlpha=u.raus?0.45:1; ctx.fillStyle=farbe; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=1.5; ctx.lineJoin="round";
          ctx.beginPath(); ctx.moveTo(x-4.5,y-27); ctx.lineTo(x+4.5,y-27); ctx.lineTo(x,y-20); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
        }
        if(u.seite===0&&!u.raus&&u.fertig==null){
          ctx.save(); ctx.strokeStyle=farbe; ctx.globalAlpha=0.9; ctx.lineWidth=2;
          ctx.beginPath(); ctx.ellipse(x,y+17,12,4.2,0,0,6.283); ctx.stroke(); ctx.restore();
        }
      }
      ctx.fillText=bahnTextMerkF; ctx.strokeText=bahnTextMerkS;
      if(u.vizRampe>0&&!zfLabelAus&&!zfBlase){
        setzeFont(ctx,"700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
        ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        const txt="Start in "+bahnZeitText(bahnSpanneAnzeige(u.vizRampe));
        ctx.strokeText(txt,x,y-19-bahnLabelDy); ctx.fillStyle="#e0c46a"; ctx.fillText(txt,x,y-19-bahnLabelDy);
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // TT-1: ZWISCHENZEIT-TAFEL (broadcast-optik-bahn-27-09.md Abschnitt 2.3). Reine
      // Anzeige: `u.vizZzFlash` wird ausschliesslich in updateHudBahn() gesetzt (s. dort),
      // niemals in stepSpurt/stepZeitfahren -- ohne jede Rueckwirkung auf tempoVon()/rr()/
      // wert(). Dieselbe Bildschirmraum-Ankerung (y-19) wie der "Start in"-Countdown und
      // die Burgpunkte-/"Raus"-Zeile, die an dieser Stelle nur fuer andere Bahnen zeichnen.
      if(u.vizZzFlash && rennT<u.vizZzFlash.bis){
        const fz=u.vizZzFlash;
        const txt="ZZ"+(fz.ci+1)+" · "+(fz.neueBest?"BESTZEIT":(fz.rang+"."))+
          (fz.delta?(" · "+(fz.neueBest?"−":"+")+fmtDauer(Math.abs(fz.delta))):"");
        setzeFont(ctx,"700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="center";
        ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        ctx.strokeText(txt,x,y-19-bahnLabelDy);
        ctx.fillStyle=fz.neueBest?"#f2d75a":"#c0504a"; ctx.fillText(txt,x,y-19-bahnLabelDy);
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      ctx.textAlign="center";
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      const txt=u.n.length>13?u.n.slice(0,12)+"…":u.n;
      const nameY=y-30-bahnLabelDy;
      if(!zfLabelAus&&!zfBlase&&!(u.fertig!=null&&BA().staffel&&hudErlebnisTraegtPod())&&!(zfSeiteAn&&u.fertig!=null)&&(!istHyroxHalle()||hyroxNamenIds.has(u.id))){
      ctx.strokeText(txt,x,nameY);ctx.fillStyle=bahnSeitenFarbe(u.seite);ctx.fillText(txt,x,nameY);
      bahnLabelSchwebeBoxen.push({x,y:nameY,halbBreite:ctx.measureText(txt).width/2+4});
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
        setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
      // BURGPUNKTE AM LAEUFER (Teil B.6 des Plans): laufend waehrend des Rennens neben
      // der Figur, im Ziel zusammen mit Platz und Zeit — dieselbe Zahl, die jetzt auch
      // MOTOREN["takeshis-castle"].wert() liest (s. dort).
      if(BA().takeshi&&u.fertig==null){
        // DEUTSCHES KOMMA (Broadcast-Audit Runde 2, Punkt 12, Review-Nachtrag 30.09.):
        // dieselbe Luecke wie beim f1()-Formatierer in bahnTeamstand() -- `.replace(/\.0$/,"")`
        // kuerzt nur eine ueberfluessige ".0" bei Ganzzahlen, ersetzt den verbleibenden
        // Punkt bei jedem Nicht-Ganzzahlwert aber nicht. Das lief laufend neben jeder
        // Figur mit, war deshalb die am haeufigsten sichtbare der sechs Fundstellen.
        const bpz="★ "+burgpunkte(u).toFixed(1).replace(/\.0$/,"").replace(".",",");
        setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.textAlign="left";
        ctx.strokeText(bpz,x+16,y-19-bahnLabelDy); ctx.fillStyle="#f2d75a"; ctx.fillText(bpz,x+16,y-19-bahnLabelDy);
        ctx.textAlign="center"; setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
      }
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
        zfZielListe.push({u,x,y,txt,hotSeat:hotSeat?1:0,platz,pt:hotSeat?"HOT SEAT · "+fmtZielzeit(bahnZeit(u)):"Platz "+(platz+1)+" · "+fmtZielzeit(bahnZeit(u))});
      // STAFFEL IM HUD (29.11.): am Ziel der Runde stapelten sich zwoelf Zeilen "Platz n · Zeit" uebereinander;
      // Platz und Zeit je Team stehen in der Pod-Zeile des HUD, hier deshalb nur die Namen. Reine Anzeige.
      } else if(u.fertig!=null&&!istRoute()&&!istHyroxHalle()&&!zfLabelAus&&!(BA().staffel&&hudErlebnisTraegtPod())){const pt=hotSeat?"HOT SEAT · "+fmtZielzeit(bahnZeit(u))
        :"Platz "+(rennFertig.indexOf(u)+1)+" · "+fmtZielzeit(bahnZeit(u))+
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
    if(istHyroxHalle())zeichneHyroxArenaSchilder();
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
    if(zfSeiteAn)zeichneZfZielEtiketten(zfZielListe,bahnLabelSchwebeBoxen);
    // SCHNAUFEN (Seitenansicht, Task #155; Vorlage: das Durchschnaufen in public/szenen/time-trial/
    // standard.html). Echter Rennzustand statt Demo: ab `u.vizErschoepft`>0,3 (weich aus der Puste, s.
    // stepZeitfahren) steigen kleine Atemwolken vom Mund auf, bei `u.leer` (eingebrochen) dazu ein
    // Schweisstropfen. Eine echte STEHEN-BLEIBEN-Pause kennt die Mechanik nicht -- `u.leer` bremst nur
    // auf rund drei Viertel Tempo -- und wird hier deshalb nicht erfunden. Reine Zeichnung.
    for(const q of zfSchnaufListe){
      ctx.save();
      const ph=buehneT*1.5+q.u.id*0.37;
      for(let k=0;k<3;k++){
        const f=((ph+k/3)%1+1)%1;
        ctx.globalAlpha=Math.max(0,(1-f*0.9))*Math.min(1,q.zfErsch*1.5);
        ctx.fillStyle="#f4f7fa";ctx.strokeStyle="rgba(40,50,70,.55)";ctx.lineWidth=0.8;
        ctx.beginPath();ctx.arc(q.x+10+f*16,q.y-28-f*16,2.4+f*4,0,6.283);ctx.fill();ctx.stroke();
      }
      if(q.u.leer){
        const f=((ph*0.8)%1+1)%1;
        ctx.globalAlpha=Math.max(0,1-f);
        ctx.fillStyle="#9fd6ff";
        ctx.beginPath();ctx.ellipse(q.x-8-f*5,q.y-34+f*16,1.8,2.8,0,0,6.283);ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha=1;   // s. `wartet`-Dimmung oben — nichts Nachfolgendes soll sie erben.
    // S-N5b STATIONSDUELL-TAFEL MIT SIEGER (Chris 10.11.: "hier steht immer was von duellen, die
    // sieht man aber gar nicht"). `spurtSaeule.aktiv` ist der STANDARD (true), die Tafel laeuft
    // also live. Vorher: zwei unabhaengige Rest-Stationsbalken ohne Ausgang. Jetzt EIN
    // Tauzieh-Balken (Heim links/orange, Gast rechts/blau), dessen Zeiger sich ueber die
    // Duelldauer zum Vorne-Liegenden schiebt (stationsDuellZug), dazu der entscheidende Skill der
    // Station; nach dem Ausgang ein Aufblitzen am Sieger und "NAME GEWINNT DAS DUELL" fuer
    // STATIONSDUELL_ANZEIGE_S Sekunden. Liest nur, schreibt nichts (s. stationsDuellSchritt).
    // HALLENRUNDE (Nahkamera/Hallenrunde-PRs): die Tafel haengt an festen 1-D-Stationspositionen
    // (`BA().hindernisse`/`camX()`) -- in der HYROX-Halle (`istHyroxHalle()`) stehen die Stationen
    // in eigenen 2-D-Zonen, dieselbe Formel wuerde an der falschen Stelle zeichnen. Deshalb hier
    // ausgesetzt wie schon die S-N5-Vorgaengertafel (`!istHyroxHalle()`); die Hallenrunde zeigt den
    // Stationsstand ueber ihre eigene Rangleiste/Ueberlagerung (zeichneHyroxUeberlagerung()).
    if(BA().spurt && spurtSaeule.aktiv && !istRoute() && !istHyroxHalle()){
      const SKILLWORT={TECHNIK:"TECHNIK",WENDIGKEIT:"WENDIGKEIT",WUCHT:"WUCHT"};
      const namen=BA().hindernisNamen||[];
      const stName=i=>namen[i]||("STATION "+(i+1));
      const schrift=(g,px)=>g+" "+px+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      const farbe=s=>s===0?"#f2a03d":"#45b0c9";
      // ORT DER TAFEL: frueher 58 px UEBER der hoeheren der beiden Bahnen -- bei den oberen
      // Bahnen lag sie damit unter der Anzeigetafel (nachgemessen im Standbild). Jetzt rechts
      // neben der Station (dort ist die Bahn frei, beide stehen ja an der Station), auf halber
      // Hoehe zwischen den beiden Duellanten und in die Spielflaeche geklemmt; zwei duenne
      // Linien in Teamfarbe zeigen, WER gegen wen ringt.
      const tafelOrt=(st,a,b)=>({
        sx:Math.max(80,Math.min(W-80,camX(BA().hindernisse[st])+96)),
        sy:Math.max(72,Math.min(H-40,(bahnY(a.bahnZ)+bahnY(b.bahnZ))/2-8))});
      const verbinde=(sx,sy,o)=>{ const p=laeuferXY(o);
        ctx.strokeStyle=farbe(o.seite); ctx.lineWidth=1.2; ctx.globalAlpha=0.55;
        ctx.beginPath(); ctx.moveTo(p.x+6,p.y-14); ctx.lineTo(sx-70,sy+7); ctx.stroke(); ctx.globalAlpha=0.94; };
      const belegt=new Set();
      // 1) laufende Duelle: je Station die erste Paarung
      for(const a of LAEUFER){
        const b=a.seite===0?stationsDuellGegner(a):null;
        if(!b)continue;
        const st=STATIONSDUELL.get(a).station;
        if(belegt.has(st))continue; belegt.add(st);
        const {sx,sy}=tafelOrt(st,a,b);
        const zug=stationsDuellZug(a,b);            // + = Heim vorn
        const typ=stationsDuellTyp(st);
        ctx.save(); ctx.globalAlpha=0.94;
        verbinde(sx,sy,a); verbinde(sx,sy,b);
        ctx.fillStyle="rgba(8,10,14,.84)"; ctx.fillRect(sx-70,sy-13,140,40);
        ctx.textAlign="center"; setzeFont(ctx,schrift(700,8));
        ctx.fillStyle="#dfe4ee"; ctx.fillText("DUELL · "+stName(st)+(typ?" · "+(SKILLWORT[typ]||typ):""),sx,sy-3);
        // Tauzieh-Balken: Mitte = offen, Zeiger wandert zum Vorne-Liegenden.
        const bw=56, by=sy+4;
        ctx.fillStyle="rgba(242,160,61,.22)"; ctx.fillRect(sx-bw,by,bw,7);
        ctx.fillStyle="rgba(69,176,201,.22)"; ctx.fillRect(sx,by,bw,7);
        const zx=sx-buehneTauziehVersatz(zug,1,bw);
        ctx.fillStyle=zug>=0?farbe(0):farbe(1);
        ctx.fillRect(Math.min(sx,zx),by,Math.abs(zx-sx),7);
        ctx.fillStyle="#ffffff"; ctx.fillRect(zx-1.5,by-2,3,11);
        ctx.fillStyle="rgba(255,255,255,.5)"; ctx.fillRect(sx-0.5,by-1,1,9);
        setzeFont(ctx,schrift(600,7.5));
        ctx.textAlign="left"; ctx.fillStyle=zug>0.05?farbe(0):"#dfe4ee"; ctx.fillText(a.n.slice(0,11),sx-bw,by+18);
        ctx.textAlign="right"; ctx.fillStyle=zug<-0.05?farbe(1):"#dfe4ee"; ctx.fillText(b.n.slice(0,11),sx+bw,by+18);
        ctx.restore();
      }
      // 2) frisch entschiedene Duelle: Aufblitzen am Sieger + Siegerzeile
      const gezeigt=new Set();
      for(const u of LAEUFER){
        const z=STATIONSDUELL.get(u); const e=z&&z.letzter;
        if(!e||e.sieger!==u||gezeigt.has(e.station)||belegt.has(e.station))continue;
        const da=rennT-e.t; if(da<0||da>STATIONSDUELL_ANZEIGE_S)continue;
        gezeigt.add(e.station);
        const p=laeuferXY(u), {sx,sy}=tafelOrt(e.station,e.sieger,e.verlierer);
        const aus=Math.max(0,Math.min(1,(STATIONSDUELL_ANZEIGE_S-da)/0.4));
        ctx.save();
        if(da<0.4){
          const k=da/0.4;
          ctx.globalAlpha=1-k; ctx.strokeStyle=farbe(u.seite); ctx.lineWidth=3;
          ctx.beginPath(); ctx.arc(p.x,p.y-10,10+26*k,0,Math.PI*2); ctx.stroke();
          ctx.fillStyle="rgba(255,255,255,"+(0.55*(1-k)).toFixed(3)+")";
          ctx.beginPath(); ctx.arc(p.x,p.y-10,9*(1-k)+3,0,Math.PI*2); ctx.fill();
        }
        ctx.globalAlpha=aus;
        const z1=u.n.toUpperCase()+" GEWINNT DAS DUELL", z2=stName(e.station)+" · gegen "+e.verlierer.n+" · +Duell-PP";
        setzeFont(ctx,schrift(700,9.5)); const w1=ctx.measureText(z1).width;
        setzeFont(ctx,schrift(600,7.5)); const w2=ctx.measureText(z2).width;
        const bw=Math.max(w1,w2)/2+8;
        ctx.fillStyle="rgba(8,10,14,.86)"; ctx.fillRect(sx-bw,sy-13,bw*2,30);
        ctx.fillStyle=farbe(u.seite); ctx.fillRect(sx-bw,sy-13,3,30);
        ctx.textAlign="center";
        setzeFont(ctx,schrift(700,9.5)); ctx.fillStyle=farbe(u.seite); ctx.fillText(z1,sx,sy);
        setzeFont(ctx,schrift(600,7.5)); ctx.fillStyle="#dfe4ee"; ctx.fillText(z2,sx,sy+11);
        ctx.restore();
      }
    }
    // ST-2: STAND NACH JEDEM WECHSEL (broadcast-optik-bahn-27-09.md Abschnitt 4.3, "das
    // Gegenstueck zu TT-1"). Die Tafel haengt an der Position, an der der GEBENDE Laeufer
    // gerade steht -- `u.pos=u.beinBis` seit dem Wechsel (stepSpurt), also exakt die
    // Wechselzone, an der er den Stab abgegeben hat. `staffelWechselAnzeige` wird
    // ausschliesslich in updateHudBahn() gesetzt/erkannt (s. dort); diese Zeichnung liest
    // sie nur.
    if(BA().staffel && staffelWechselAnzeige && rennT<staffelWechselAnzeige.bis){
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
      ctx.textAlign="center"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
      setzeFont(ctx,"700 11px 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.strokeText(zeile1,swp.x,swp.y-56); ctx.fillStyle=farbe; ctx.fillText(zeile1,swp.x,swp.y-56);
      if(zeile2){
        setzeFont(ctx,"600 9px 'RaniraSeason',Georgia,'Times New Roman',serif");
        ctx.strokeText(zeile2,swp.x,swp.y-44);
        ctx.fillStyle=(sw.verpatzt||sw.patzer)?"#e0685f":(sw.netto!=null&&sw.netto<0?"#7fd18b":"#8795A9"); ctx.fillText(zeile2,swp.x,swp.y-44);
      }
      setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
    }
    // TT-3: GEISTERFAHRER (Abschnitt 2.3, "die Schwimm-Weltrekordlinie aus Runde 2,
    // uebersetzt ins Zeitfahren"). Auf der Spur des FOKUSSIERTEN Fahrers erscheint eine
    // senkrechte, halbtransparente Goldlinie dort, wo der Hot-Seat-Halter nach derselben
    // GEFAHRENEN Zeit war (bahnGeistPosition(), rein lesend). "Ohne einen ersten Finisher
    // gibt es keinen Geist" (Abschnitt 2.3): bahnHotSeat() liefert erst nach dem ersten
    // Zieleinlauf ueberhaupt etwas. Der Fokussierte selbst braucht keinen Geist auf sich
    // selbst -- exklusiv Time-Trial (`istRoute()`/`istOval()` sind hier ohnehin nie wahr).
    if(BA().startAbstand && bahnFokus!=null){
      const fok=LAEUFER.find(o=>o.id===bahnFokus);
      const hs=bahnHotSeat();
      if(fok && fok.fertig==null && hs && hs.u.id!==fok.id){
        const te=Math.max(0,rennT-(fok.startT||0));
        const frac=bahnGeistPosition(hs,te);
        // Seitenansicht (Task #155): der Geist steht auf der Strasse an dieser Stelle, nicht auf einer Spur.
        const gx=camX(frac), gy=zfSeiteAn?zfMitteY(frac)+5-16:bahnY(fok.bahnZ);
        if(gx>-20&&gx<W+20){
          ctx.save(); ctx.globalAlpha=0.75;
          ctx.strokeStyle="#f2d75a"; ctx.lineWidth=2; ctx.setLineDash([3,3]);
          ctx.beginPath(); ctx.moveTo(gx,gy-24); ctx.lineTo(gx,gy+20); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle="#f2d75a"; ctx.beginPath(); ctx.moveTo(gx,gy-24); ctx.lineTo(gx-4,gy-30); ctx.lineTo(gx+4,gy-30); ctx.closePath(); ctx.fill();
          ctx.textAlign="center"; setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif");
          ctx.lineWidth=2.4; ctx.strokeStyle="rgba(8,10,14,.85)";
          // Seitenansicht: das Etikett weicht Blase und Zielraum-Etiketten aus (zfEtikPlatz), Marke und Linie bleiben am Ort
          let gtx=gx, gty=gy-33;
          if(zfSeiteAn){
            const gw=ctx.measureText("GEIST · "+hs.u.n).width+6, q=zfEtikPlatz(gx,gw,gty-9,11); gtx=q.cx; gty=q.y0+9;
            // wer ausweichen musste, behaelt eine feine Leitlinie zur Marke (wie bei den Zielraum-Etiketten)
            if(Math.abs(gtx-gx)>10||Math.abs(gty-(gy-33))>8){
              ctx.save(); ctx.strokeStyle="rgba(240,235,220,.4)"; ctx.lineWidth=1; ctx.setLineDash([]);
              ctx.beginPath(); ctx.moveTo(gtx,gty+3); ctx.lineTo(gx,gy-30); ctx.stroke(); ctx.restore();
              ctx.lineWidth=2.4; ctx.strokeStyle="rgba(8,10,14,.85)";
            }
          }
          ctx.strokeText("GEIST · "+hs.u.n,gtx,gty); ctx.fillText("GEIST · "+hs.u.n,gtx,gty);
          // In dieselbe Kollisionsvermeidung wie Name/Platz aufgenommen (s. Kommentar an
          // bahnLabelSchwebeBoxen oben): der GEIST-Marker liegt haeufig direkt neben dem
          // fokussierten Laeufer, genau die Ueberlagerung aus Audit Bild 13 ("GEIST" ueber
          // "eingebrochen"/"fängt sich"). Schwebetexte weichen ihm dadurch aus.
          bahnLabelSchwebeBoxen.push({x:gtx,y:gty,halbBreite:ctx.measureText("GEIST · "+hs.u.n).width/2+4});
          ctx.restore(); setzeFont(ctx,"400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif");
        }
      }
    }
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
      let versatz=0,frei=false;
      while(!frei){
        frei=true;
        for(const p of bahnFloatPositionen){
          if(Math.abs(fy-versatz*BAHN_FLOAT_ZEILENHOEHE-p.fy)<BAHN_FLOAT_DY_TOL
            &&Math.abs(fx-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        if(frei)for(const p of bahnLabelSchwebeBoxen){
          if(Math.abs(fy-versatz*BAHN_FLOAT_ZEILENHOEHE-p.y)<BAHN_FLOAT_DY_TOL
            &&Math.abs(fx-p.x)<halbBreite+p.halbBreite){frei=false;break;}
        }
        if(!frei)versatz++;
      }
      fy-=versatz*BAHN_FLOAT_ZEILENHOEHE;
      bahnFloatPositionen.push({x:fx,fy,halbBreite});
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
    if(A.startAbstand&&zfSeite()){ zeichneZfProfilstreifen(); zeichneZfKopf(); return; }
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

