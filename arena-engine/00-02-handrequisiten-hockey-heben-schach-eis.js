  // HOCKEYSCHLAEGER (02.09., Chris: "Hockeyschlaeger in die Haende der Figuren"). Reine
  // Zeichenfunktion, dieselbe Idee wie zeichneKameraKopf/zeichneReiherMech oben: kein
  // Sprite-Layer, sondern Formen aus Canvas-Befehlen, aus denselben zwei Gruenden — kein
  // CC0-Requisitenblatt trifft "duenner Schaft + abgewinkelte Kelle" in vier Blickrichtungen
  // UND vier Haltungen zugleich, und ein prozedural gezeichnetes Requisit bleibt scharfkantig
  // ohne Weichzeichnung, wie es imageSmoothingEnabled=false verlangt.
  //
  // NACHTRAG (02.09., Folgeauftrag "auch die Golems/Vollbild-Kreaturen brauchen einen"):
  // ausser dem NORMALEN Zeichenpfad (Standardkoerper body_walk/bodyw_walk) verdrahtet jetzt
  // auch der b.vollbild-Zweig und b.reiherMech (Seraph-11) sowie die Kader-Vorschau (figur())
  // einen Schlaeger, s. VOLLBILD_SCHLAEGER unten und die drei Aufrufstellen in zeichneSprite/
  // figur(). Chris' eigener Vorschlag fuer Kreaturen ohne Haende ("quer im Mund, quer im
  // Schnabel") ist die neue Phase "quer" (s. HOCKEY_PHASEN).
  //
  // Winkel werden "von der Senkrechten" gemessen (0 = schnurgerade nach unten), nicht "von
  // der Waagerechten" — sin() liefert dann den seitlichen Versatz, cos() den nach unten. Der
  // Vorteil: ein Vorzeichenwechsel bei "blick" spiegelt Schaft UND Kelle in einem Rutsch
  // richtig, weil sin() ungerade und cos() gerade ist (sin(blick*a)=blick*sin(a) faellt
  // exakt auf die andere Seite, cos(blick*a)=cos(a) bleibt gleich hoch) — kein zweiter
  // Formelsatz fuer die Spiegelseite noetig, wie schon bei zeichneReiherMechs Schnabel.
  const HOCKEY_PHASEN={
    // schaftA/kelleA: Winkel ab der Senkrechten (s.o.) bei Blick nach RECHTS (blick=+1) —
    // Linksblick spiegelt sich daraus automatisch, Front/Ruecken (kein echter Blick
    // vorhanden) nutzt dieselbe Tabelle mit einer festen Standardseite.
    // schaftL: Laenge Hand->Kellenferse. Bei halten absichtlich so bemessen, dass die
    // Kelle auf einer 64px-Figur (Fuesse auf y+18..19, s. Kommentar bei "Massstab 1" oben)
    // mit einer realistisch gegriffenen Hand (~24-28 Einheiten ueber dem Eis) GENAU auf dem
    // Eis aufsetzt statt in der Luft zu haengen — Chris' Vorgabe, "Schlaeger halten" statt
    // "Stock halten".
    halten:  {schaftA:0.16, schaftL:26, kelleA:1.62},
    // Kelle deutlich vom Eis abgehoben (kelleA jenseits von PI/2 -> cos wird negativ,
    // die Kelle wandert nach OBEN statt weiter nach unten) UND der Schaft weit zur Seite
    // gezogen — ein Ausholschwung reisst die Kelle sichtbar hoch und nach hinten.
    ausholen:{schaftA:-0.85,schaftL:27, kelleA:-1.9},
    // Durchzug: Schaft nach VORN (gleiches Vorzeichen wie blick) statt nach hinten, Kelle
    // fegt knapp ueber Eishoehe durch statt hoch in der Luft zu bleiben.
    schuss:  {schaftA:0.68, schaftL:29, kelleA:1.75},
    // NEU (02.09., "quer im Mund" fuer alle Kreaturen OHNE Haende — Kraken, Drachen, Spinne,
    // Schiff, Vogel/Taube, Krokodil, Seraph-11): schaftA=PI/2 ist die echte Waagerechte
    // (sin(PI/2)=1, cos(PI/2)=0 in der "ab der Senkrechten"-Konvention von oben), und zwar
    // ABSICHTLICH UNABHAENGIG von "blick" (s. eff-Sonderfall in zeichneHockeyschlaeger) — ein
    // quer im Maul haengender Gegenstand liegt gleich, ob die Kreatur nach links oder rechts
    // blickt, anders als ein gegriffener Schlaeger. kelleA nur leicht dagegen verkantet (statt
    // exakt gleicher Winkel), damit die Kelle als etwas dickerer, dunklerer Abschnitt neben
    // dem Schaft erkennbar bleibt statt in einer einzigen geraden Linie zu verschwinden.
    quer:    {schaftA:Math.PI/2, schaftL:22, kelleA:Math.PI/2+0.3}
  };
  // x/y IST DIE HAND — kommt von aussen (ein zweiter Agent misst sie am Sprite), diese
  // Funktion kennt die Hand selbst nicht und muss sie auch nicht kennen: Schaft und Kelle
  // haengen als reine Vektorkette an genau diesem einen Punkt.
  // richtung: 0 hinten, 1 links, 2 vorn, 3 rechts — dieselbe Zaehlung wie blickAus(). Im
  // Profil (1/3) zeigt die Kelle seitlich vom Koerper weg; in Front/Ruecken (0/2) ist sie
  // per Definition stark verkuerzt (man blickt fast die Schmalseite an) und bekommt deshalb
  // einen kurzen Stummel statt der vollen Laenge — keine Vereinfachung, sondern dieselbe
  // Perspektive, die auch ein echter Schlaeger von vorne zeigen wuerde.
  // phase: "halten"/"ausholen"/"schuss" (s. HOCKEY_PHASEN); eine unbekannte Phase faellt
  // auf "halten" zurueck, damit ein Tippfehler beim Aufrufer nie eine leere/kaputte Pose
  // zeichnet.
  // Ausgemessen am Sprite-Blatt, nicht geschaetzt: docs/design/sprite-handpunkte.md
  // haelt Verfahren, Zahlen und Beweisbilder. Reihenfolge wie blickAus(): 0 hinten,
  // 1 links, 2 vorn, 3 rechts.
  const HOCKEY_HAND=[
    {x:44,y:47}, // hinten — die rechte Hand, von hinten gesehen die rechte Bildhaelfte
    {x:20,y:45}, // links  — die vordere Hand im Profil
    {x:44,y:47}, // vorn
    {x:43,y:45}  // rechts — die vordere Hand im Profil
  ];
  // <hash-aus>
  let hkIsoEigenerStock=false;
  // </hash-aus>
  function zeichneHockeyschlaeger(ctx,x,y,s,richtung,phase){
    // <hash-aus> Hockey-Iso (61-32) zeichnet den Schlaeger selbst, in der Hand und in Laufrichtung; reine Anzeige.
    if(hkIsoEigenerStock)return null;
    // </hash-aus>
    // "quer" (s. HOCKEY_PHASEN-Kommentar): x/y ist hier NICHT das Griffende wie bei den drei
    // gegriffenen Posen, sondern die MITTE des Schafts (Mund/Schnabel) — sonst haengt der
    // Stock einseitig heraus statt symmetrisch quer zu liegen. Deshalb startet der Schaft
    // einen halben schaftL VOR dem Ankerpunkt statt direkt an ihm.
    const istQuer=phase==="quer";
    const blick=richtung===3?1:richtung===1?-1:0;
    const seitlich=blick!==0||istQuer;
    // Front/Ruecken: kein Blick zum Spiegeln da, feste Seite als Vorgabe. "quer" ignoriert
    // blick ganz bewusst (s. HOCKEY_PHASEN-Kommentar bei "quer") — eff bleibt fest 1.
    const eff=istQuer?1:(blick||1);
    const p=HOCKEY_PHASEN[phase]||HOCKEY_PHASEN.halten;
    const schaftWinkel=p.schaftA*eff, kelleWinkel=p.kelleA*eff;
    const startX=istQuer?x-Math.sin(schaftWinkel)*p.schaftL*s*0.5:x;
    const startY=istQuer?y-Math.cos(schaftWinkel)*p.schaftL*s*0.5:y;
    const ferseX=startX+Math.sin(schaftWinkel)*p.schaftL*s, ferseY=startY+Math.cos(schaftWinkel)*p.schaftL*s;
    const kelleLaenge=(seitlich?9:4)*s; // Front/Ruecken (gegriffen): Schmalseite, kuerzer.
    const spitzeX=ferseX+Math.sin(kelleWinkel)*kelleLaenge, spitzeY=ferseY+Math.cos(kelleWinkel)*kelleLaenge;
    // Schaft: dunkles Holz, dazu eine duenne hellere Kante parallel versetzt fuer Rundung
    // im Pixel-Look ohne Weichzeichner-Verlauf (dieselbe Idee wie das helle Ruecken-Oval
    // bei zeichneReiherMech oder die helle Gehaeusekante bei zeichneKameraKopf).
    const senkrechtX=Math.cos(schaftWinkel)*0.6*s, senkrechtY=-Math.sin(schaftWinkel)*0.6*s;
    ctx.strokeStyle="#4a2f16"; ctx.lineWidth=Math.max(1,2.2*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(startX,startY);ctx.lineTo(ferseX,ferseY);ctx.stroke();
    ctx.strokeStyle="#6b4523"; ctx.lineWidth=Math.max(1,0.8*s);
    ctx.beginPath();ctx.moveTo(startX+senkrechtX,startY+senkrechtY);ctx.lineTo(ferseX+senkrechtX,ferseY+senkrechtY);ctx.stroke();
    // Griffband: heller Punkt genau am Ankerpunkt — bei "quer" die Mitte des Schafts
    // (Mund/Schnabel), sonst die Hand, wo der obere Handschuh den Schaft fasst.
    ctx.fillStyle="#e8e2d0";
    ctx.beginPath();ctx.arc(x,y,Math.max(0.9,1.3*s),0,Math.PI*2);ctx.fill();
    // Kelle: kurzer, dickerer dunkler Strich ab der Ferse. Im Profil (bzw. immer bei "quer")
    // fast waagerecht mit leicht angehobener Spitze (s. HOCKEY_PHASEN-Kommentar), in Front/
    // Ruecken (nur gegriffen) ein kurzer Stummel.
    ctx.strokeStyle="#161616"; ctx.lineWidth=Math.max(1,(seitlich?2.4:3.2)*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(ferseX,ferseY);ctx.lineTo(spitzeX,spitzeY);ctx.stroke();
    return {startX,startY,ferseX,ferseY,spitzeX,spitzeY};
  }

  // ================== GEWICHTHEBEN: HANTEL AN DER HAND (Ziel 1, 10.09.) ==================
  // Vorbild ist zeichneHockeyschlaeger()/HOCKEY_HAND direkt oberhalb: x/y ist wieder die
  // HAND, nicht ein freischwebender Bildpunkt (Chris' Fund, 06.09.: "da ist gar kein
  // gewicht als asset was die spieler versuchen zu stämmen"). Ausgemessen an der
  // "shoot"-Pose — die zeichneHeben() ohnehin fuer jeden enthuellten Versuch erzwingt,
  // s. der feste vierte Parameter `true` am zeichneSprite()-Aufruf dort — ueber
  // window.__arena.renderProbe(name,"shoot",true,dir,lunge,256), Pixelscan der Alpha-
  // kontur statt Schaetzung. Verfahren und Rohbilder: docs/design/sprite-handpunkte.md,
  // Abschnitt "Gewichtheben". Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  //
  // SEIT 13.09. LIEST DER HANTEL-PFAD NUR NOCH `y` DARAUS. Die x-Werte bleiben unveraendert
  // stehen, weil sie gemessen und richtig sind — sie beschreiben eine Faust, und der
  // DISZIPLIN_PROP-Vertrag verlangt genau das. Fuer eine HANTEL ist eine Faust aber der
  // falsche Aufhaengepunkt: sie wird zweihaendig symmetrisch gegriffen, ihre Mitte gehoert
  // auf die Koerpermittelachse. Die Begruendung und die Messung stehen an hantelAnPunkt()
  // in zeichneSprite() bzw. in docs/design/gewichtheben-hantel-recherche-13-09.md
  // Abschnitt 6; hier nur der Hinweis, damit niemand die x-Werte fuer tot haelt.
  const HEBEN_HAND=[
    {x:39,y:38}, // hinten
    {x:11,y:32}, // links
    {x:24,y:37}, // vorn
    {x:52,y:32}, // rechts
  ];
  // Stangenhoehe RELATIV zur Hand (dy, positiv = tiefer) und Neigung je Phase — dieselbe
  // Idee wie HOCKEY_PHASEN (schaftA/kelleA relativ zum Handpunkt), nur fuer eine gerade
  // Stange statt Schaft+Kelle. Das Sprite-Blatt kennt keine eigene Hebe-Animation — die
  // Stange wandert an der Hand vorbei, genau das Bild, das die alte freistehende Hantel
  // schon zeigte (buehneAkt-Fortschritt, s. hebePhase() bei zeichneHeben), jetzt an einen
  // echten Koerperpunkt verankert statt an der Bildmitte.
  //
  // ALLE VIER dy NEU VERMESSEN (13.09., Chris' Befund: "dann hat nur einer eine hantel. die
  // ist viel zu weit unten und beim heben wird sie quasi weit ueber den kopf geworfen. Das
  // muss sich viel mehr am modell orientieren."). Die alten Zahlen waren nie an einer Figur
  // gemessen, sondern am freien Bildeindruck der Vorgaenger-Hantel gewaehlt — nachgemessen
  // per scripts/messe-heben-geometrie.mjs (Alpha-Differenz zweier echter renderProbe-
  // Renderings, Verfahren und volle Zahlen in docs/design/gewichtheben-hantel-recherche-13-09.md):
  //
  //   Phase    dy alt   Stange lag bei (Koerperanteil 0=Scheitel, 1=Sohle)
  //   boden      34     1,065  — also UNTER den Fuessen, im Boden
  //   zug         2     0,417  — unterhalb des Brustbeins, nicht im Front-Rack
  //   hoch      -49    -0,545  — eine halbe Koerperhoehe ueber dem Scheitel ("geworfen")
  //   ablage     40     1,181  — noch tiefer im Boden als "boden"
  //
  // Die neuen Zahlen sind aus den GEMESSENEN Koerperlandmarken des Standardblatts gerechnet
  // (Zellkoordinaten, Groesse 5: Scheitel 11,4 · Schulter 26,8 · Brustbein 30,6 · Huefte 43,1
  // · Sohle 62,3 · Koerperhoehe 51,0 Zellen; Handanker HEBEN_HAND liegt bei 32, also bei 0,40
  // der Koerperhoehe). Weil dy in ZELLEINHEITEN steht und die Koerperhoehe ~51 Zellen betraegt,
  // ist dy/51 direkt der Anteil der Koerperhoehe, um den die Stange vom Handanker abweicht —
  // unabhaengig von Z und damit von der Modellgroesse.
  //
  // ==== KORREKTUR 13.09., ZWEITE RUNDE: ANTEIL STATT ABSOLUTER ZELLEN ==================
  // Die erste Fassung dieser Tabelle stand in ABSOLUTEN Zelleinheiten relativ zum
  // Griffpunkt (dy). Das ist genau so lange richtig, wie jede Figur den Standardkoerper
  // benutzt — 51 Zellen hoch, Scheitel 11,4, Sohle 62,3. Die unabhaengige Review zu DIESER
  // PR hat nachgewiesen, dass das fuer die zwei ANDEREN Zeichenpfade nicht stimmt, und die
  // eigene Sonde scripts/pruefe-heben-hantel-vollzaehlig.mjs hatte es auch schon gezeigt:
  //
  //   Tidesprinter (vollbild)   boden 1,5 Zellen UNTER der Sohle · hoch 19,5 ueber Scheitel
  //   Seraph-11 (reiherMech)    boden 2,0 Zellen UNTER der Sohle · hoch 11,0 ueber Scheitel
  //   Inefinna (vollbild)       boden auf halber Rumpfhoehe SCHWEBEND (27,5 ueber Sohle)
  //   King Arlen/Krolach/...    hoch 2..3 Zellen UNTER dem Scheitel, Stange IM Kopf/Helm
  //
  // ZWEI unabhaengige Ursachen, beide dieselbe Wurzel "absolute Zellen an einem fremden
  // Blatt":
  //   1. DIE BLATTHOEHE. zeichneReiherMech zeichnet von cy-19*Z bis cy+19*Z, also 38 statt
  //      51 Zellen. Ein +25 aus der Standardkoerper-Kalibrierung schiesst an einem 38-Zellen-
  //      Koerper zwangslaeufig unter die Sohle, ein -27 zwangslaeufig weit ueber den Kopf.
  //      Ein anderer ANKERPUNKT haette daran nichts geaendert: kein einzelner fester Punkt
  //      kann "boden" UND "hoch" zugleich treffen, wenn die Hoehe selbst abweicht.
  //   2. DER ANKERPUNKT SELBST. Der vollbild-Pfad las die Griffhoehe aus VOLLBILD_SCHLAEGER
  //      — einer Tabelle mit FAUSTpunkten fuer den Hockeyschlaeger, deren y ueber die
  //      Blaetter von 8 (Inefinna) bis 45 (kraken) streut. Damit hing die Stangenhoehe an
  //      einer Groesse, die mit der Koerperhoehe gar nichts zu tun hat — bis zu einer
  //      viertel Koerperhoehe Fehler, je nachdem welches Blatt eine Figur benutzt.
  //
  // BEIDE Ursachen verschwinden, wenn die Stangenhoehe als ANTEIL DER KOERPERHOEHE des
  // JEWEILIGEN Blattes ausgedrueckt wird, gemessen vom Scheitel nach unten (0 = Scheitel,
  // 1 = Sohle). Der Griffpunkt geht in die Stangenhoehe dann ueberhaupt nicht mehr ein —
  // was richtig ist: eine zweihaendig gegriffene Hantel haengt am Koerper, nicht an einer
  // Faust (dieselbe Einsicht wie bei der x-Achse, s. hantelAnPunkt).
  //
  // DIE ZAHLEN SIND DIESELBE GEOMETRIE WIE VORHER, nur umgerechnet: anteil = (32+dy-11,4)/50,9
  // aus den Standardkoerper-Landmarken darueber. Fuer den Standardkoerper zeichnet das
  // deshalb PIXELGLEICH wie die dy-Fassung (nachgerechnet: boden 11,4+0,896*50,9 = 57,0
  // gegen 32+25 = 57; hoch 11,4-0,126*50,9 = 4,99 gegen 32-27 = 5) — die Aenderung wirkt
  // ausschliesslich auf die Blaetter, deren Hoehe von 51 Zellen abweicht.
  const HEBEN_PHASEN={
    // BODEN: Stangenmitte einen Scheibenradius ueber der Sohle (Sohle 62,3 minus ~5,5 Zellen
    // Scheibenradius = 56,8; 56,8-32 = 24,8). Genau so liegt eine belegte Stange auf der
    // Plattform: die Scheiben tragen, die Stange schwebt auf Scheibenmitte. Vorher lag sie
    // 3 Zellen UNTER der Sohle.
    boden:  {anteil:0.896, neigung:0.03}, // Stange auf der Plattform, Heber (praesentational) gebueckt
    // ANTRITT (Opus-Plan Zehn-Disziplinen 09-10, Abschnitt 4.1/Ziel 1, ueber stepHeben()
    // unten): der Heber tritt an die Plattform — die Stange liegt noch am Boden wie in
    // "boden", aber ohne dessen leichte Grund-Neigung (0 statt 0.03), damit der Uebergang
    // "boden"(Gegner wartet)->"antritt"(eigener Antritt) trotz gleicher Hoehe sichtbar bleibt.
    antritt:{anteil:0.896, neigung:0},
    // ZUG: Umsetzen, Stange im Front-Rack auf den Schluesselbeinen — Schulterlinie liegt bei
    // Zelle 26,8, das Schluesselbein gut eine Zelle darunter (28); 28-32 = -4. Vorher (dy 2)
    // lag sie unterhalb des Brustbeins, also eine knappe Handbreit zu tief fuer ein Umsetzen.
    zug:    {anteil:0.326, neigung:0},
    // HOCH: Ausstossen/Streckung. Scheitel liegt bei Zelle 11,4; die Stange steht ~6 Zellen
    // (0,12 Koerperhoehen) darueber, also klar ueber dem Kopf, aber noch in Reichweite der
    // Figur. -27 statt -49: die alte Zahl hob sie auf 0,545 Koerperhoehen ueber den Scheitel
    // — das ist der von Chris beschriebene "Wurf". Warum nicht die anatomisch korrekten ~0,25
    // Koerperhoehen einer echten Ausstossung: das Blatt hat gar keine Ueberkopf-Pose (die
    // erzwungene "shoot"-Pose ist ein seitlicher Stossgriff auf Brusthoehe, s. Kommentar an
    // HEBEN_HAND) — je hoeher die Stange ueber diesen Haenden steht, desto mehr schwebt sie
    // frei. 0,12 ist der Kompromiss, der "ueber Kopf" liest, ohne sich vom Modell zu loesen.
    hoch:   {anteil:-0.126,neigung:0},
    abwurf: {anteil:0.916, neigung:0.5},  // faellt, kippt zur Seite, Scheiben prallen — nur
                                   // noch vom LEGACY-Fallback hebePhase() genutzt (s. dort)
    // ABLAGE (wie ANTRITT): der gemeinsame Schlusszustand von stepHeben() nach "hoch",
    // ob der Versuch gueltig war oder nicht — im echten Gewichtheben wird die Stange nach
    // JEDEM Versuch aus der Ueberkopfposition fallen gelassen, nicht nur bei einem Fehlversuch
    // (s. Kommentar bei stepHeben). Eine Zelle tiefer als "boden" und staerker gekippt: die
    // Stange ist gefallen und liegt schief, aber weiterhin AUF der Plattform statt darunter.
    ablage: {anteil:0.916, neigung:0.4},
  };
  // Koerperspanne des STANDARDKOERPERS in Zellkoordinaten des 64er-Rahmens (die gemessenen
  // Landmarken oben: Scheitel 11,4 · Sohle 62,3). Zugleich der Rueckfall fuer jedes Blatt,
  // dessen Spanne sich nicht messen laesst — dann zeichnet es wie bisher.
  const HEBEN_KOERPER_STD={oben:11.4, unten:62.3};
  // Scheibengroesse/-anzahl AUS kg — schwerere Last = mehr/dickere Scheiben, statt der
  // alten vier immer gleich grossen Punkte. Schwellen grob am internen HEBEN_KG_BASIS/
  // HEBEN_KG_PRO_LAST-Bereich orientiert (s. dort), nicht an einer Formel — rein optisch.
  const HEBEN_SCHEIBEN_STUFEN=[
    {ab:0,   r:[6]},
    {ab:120, r:[8]},
    {ab:200, r:[10,7]},
    {ab:300, r:[11,9,6]},
    {ab:400, r:[12,10,8,6]},
  ];
  function scheibenFuer(kg){
    let stufe=HEBEN_SCHEIBEN_STUFEN[0];
    for(const s of HEBEN_SCHEIBEN_STUFEN) if(kg>=s.ab) stufe=s;
    return stufe.r;
  }
  // x/y ist die Hand (aus HEBEN_HAND), s die Groesse (Z), richtung 0..3 wie blickAus(),
  // phase einer der vier HEBEN_PHASEN-Schluessel (unbekannt faellt auf "zug" zurueck,
  // dasselbe Sicherheitsnetz wie bei zeichneHockeyschlaeger), kg die aktuell anzuzeigende
  // Last (u._vizKg, rein praesentational). Perspektive wie beim Schlaeger: im Profil die
  // volle Laenge, in Front/Ruecken ein verkuerzter Stummel.
  // y IST SEIT DEM 13.09. (zweite Runde) DER SCHEITEL, nicht mehr der Griffpunkt, und
  // koerperHoehe die Koerperhoehe DIESER Figur in Bildschirmpixeln (also bereits mit Z
  // multipliziert). Aus beidem zusammen ergibt sich die Stangenhoehe als Anteil der
  // Koerperhoehe — s. die ausfuehrliche Herleitung an HEBEN_PHASEN oben. Fehlt der Wert,
  // greift die Standardkoerper-Hoehe, dann rechnet es wie vor der Aenderung.
  // Der DISZIPLIN_PROP-Vertrag deckt das ab: "der Verankerungspunkt selbst kann je
  // Requisite ein anderer Koerperteil sein" (s. dort).
  function zeichneHantel(ctx,x,y,s,richtung,phase,kg,koerperHoehe){
    const p=HEBEN_PHASEN[phase]||HEBEN_PHASEN.zug;
    const kh=(typeof koerperHoehe==="number"&&koerperHoehe>0)
      ? koerperHoehe : (HEBEN_KOERPER_STD.unten-HEBEN_KOERPER_STD.oben)*s;
    const by=y+p.anteil*kh;
    const blick=richtung===3?1:richtung===1?-1:0;
    const seitlich=blick!==0;
    const halbLaenge=(seitlich?34:18)*s;
    const kippung=p.neigung*(blick||1);
    const ux=Math.cos(kippung), uy=Math.sin(kippung);
    const x1=x-ux*halbLaenge, y1=by-uy*halbLaenge;
    const x2=x+ux*halbLaenge, y2=by+uy*halbLaenge;
    ctx.strokeStyle="#9098a8"; ctx.lineWidth=Math.max(1,3*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    // ZWEI GRIFFBAENDER statt einem (13.09.). Bis dahin sass genau ein Band auf dem
    // Ankerpunkt — richtig, solange der Ankerpunkt EINE Faust war (HEBEN_HAND, Pixelscan
    // 10.09.). Seit der Anker die Koerpermittelachse ist (s. Kommentar an HEBEN_HAND), waere
    // ein einzelnes Band in der Stangenmitte sinnlos: dort ist beim Gewichtheben nichts, die
    // Haende liegen links und rechts davon. Zwei symmetrische Baender auf Schulterbreite
    // (+-9 Zellen im Profil, ~die gemessene Rumpfbreite der Standardfigur; in Front/Ruecken
    // ist die Stange nur ein verkuerzter Stummel, dort entsprechend +-5) zeigen einen
    // zweihaendigen Griff — genau das, was Chris mit "muss sich viel mehr am modell
    // orientieren" meint.
    const griffAbstand=(seitlich?9:5)*s;
    ctx.fillStyle="#e8e2d0";
    for(const seite of [-1,1]){
      ctx.beginPath();
      ctx.arc(x+ux*seite*griffAbstand,by+uy*seite*griffAbstand,Math.max(0.9,1.6*s),0,Math.PI*2);
      ctx.fill();
    }
    const radien=scheibenFuer(kg||0);
    const IWF_FARBEN=["#c0392b","#2f6fd1","#e2c23a","#3a9450"]; // 25/20/15/10 kg-Staffel
    [-1,1].forEach(seite=>{
      let entlang=halbLaenge*0.8;
      radien.forEach((r,i)=>{
        const rs=Math.max(2,r*s*0.6);
        const px=x+ux*seite*entlang, py=by+uy*seite*entlang;
        ctx.fillStyle=IWF_FARBEN[i%IWF_FARBEN.length];
        ctx.beginPath(); ctx.arc(px,py,rs,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=1; ctx.stroke();
        entlang+=rs*1.3;
      });
    });
  }

  // ================== SPEED-SCHACH: SCHACHUHR AN DER HAND (Ziel 5, Opus-Plan 09-10
  // Abschnitt 5.1/7.1, A3 20->25) ==================
  // Drittes Requisit nach demselben Muster wie HOCKEY_HAND/zeichneHockeyschlaeger und
  // HEBEN_HAND/zeichneHantel direkt oberhalb: x/y ist die HAND, per Pixelscan der
  // Alphakontur an der STAND-Pose gemessen (nicht geschaetzt) — Speed-Schach zwingt seine
  // Spieler anders als Gewichtheben NIE in die "shoot"-Pose (u.lunge ist die meiste Zeit
  // 0), deshalb ist die stehende Pose die richtige Referenz, dieselbe, die HOCKEY_HAND
  // schon nutzt. Verfahren, Beweisbilder und die vollstaendige Messung:
  // scripts/messe-schach-uhr-handpunkt.mjs, docs/design/speed-schach-fable-recherche-12-09.md
  // Abschnitt 3. Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  const SCHACH_HAND=[
    {x:46,y:44}, // hinten
    {x:23,y:44}, // links
    {x:46,y:44}, // vorn
    {x:40,y:44}, // rechts
  ];
  // Zwei Phasen statt der drei/vier bei Hantel/Schlaeger: eine Schachuhr haengt ruhig an
  // der Hand ("ruhend"), bis ein Zug enthuellt wird -- dann schlaegt die Hand kurz auf den
  // Knopf ("schlag", getrieben von u.vizUhrSchlagT, s. stepSchach() weiter unten). dy ist
  // relativ zur Hand wie bei HEBEN_PHASEN; schlagY hebt den Knopf beim Schlag kurz an, statt
  // ihn nur einzufaerben, damit die Bewegung auch im Standbild eines Screenshots sichtbar ist.
  const SCHACH_UHR_PHASEN={
    ruhend: {dy:20, schlagY:0},
    schlag: {dy:20, schlagY:1.2},
  };
  // x/y ist die Hand (aus SCHACH_HAND), s die Groesse (Z), richtung 0..3 wie blickAus()
  // (hier ungenutzt -- die Uhr haengt symmetrisch, anders als Schlaeger/Hantel kein
  // Laengenprofil, das sich mit der Blickrichtung streckt), phase "ruhend"/"schlag"
  // (unbekannt faellt auf "ruhend" zurueck, dasselbe Sicherheitsnetz wie bei den anderen
  // beiden Requisiten).
  function zeichneSchachuhr(ctx,x,y,s,richtung,phase){
    const p=SCHACH_UHR_PHASEN[phase]||SCHACH_UHR_PHASEN.ruhend;
    const by=y+p.dy*s;
    const bw=11*s, bh=6.5*s;
    ctx.fillStyle="#1c1f27"; ctx.fillRect(x-bw/2,by-bh/2,bw,bh);
    ctx.strokeStyle="#000"; ctx.lineWidth=Math.max(0.6,0.8*s); ctx.strokeRect(x-bw/2,by-bh/2,bw,bh);
    // Zwei Zifferblaetter, wie eine echte Doppel-Schachuhr.
    ctx.fillStyle="#e8e2d0";
    ctx.fillRect(x-bw*0.42,by-bh*0.26,bw*0.36,bh*0.52);
    ctx.fillRect(x+bw*0.06,by-bh*0.26,bw*0.36,bh*0.52);
    // Knopf obenauf, mittig — golden und kurz angehoben waehrend "schlag" (M4: die Hand,
    // die auf den Uhrenknopf schlaegt, s. DISZIPLIN_PROP-Aufrufstelle in zeichneSprite).
    ctx.fillStyle=phase==="schlag"?"#f2d75a":"#8a93a3";
    ctx.beginPath(); ctx.arc(x,by-bh/2-p.schlagY*s,Math.max(0.8,1.1*s),0,Math.PI*2); ctx.fill();
    // Die schlagende Hand selbst — ein kleiner heller Kreis, der beim Schlag naeher an den
    // Knopf heranrueckt, sonst knapp darueber ruht (nie ganz weg, sonst saehe es aus, als
    // wuerde die Hand jedes Mal neu ins Bild springen).
    ctx.fillStyle="#e0b48a";
    ctx.beginPath(); ctx.arc(x,by-bh/2-p.schlagY*s-2.6*s,Math.max(0.9,1.3*s),0,Math.PI*2); ctx.fill();
  }

  // ================== EISKUNSTLAUF: KUFE AM FUSSPUNKT (Welle 1, Opus-Plan 09-10 Abschnitt
  // 4.4, DISZIPLIN_PROP-Vorlage aus PR 0.2) ==================
  // ANDERER VERANKERUNGSPUNKT ALS HOCKEY/GEWICHTHEBEN: eine Kufe sitzt am FUSS, nicht an der
  // Hand — DISZIPLIN_PROP-Eintraege sind freie Objektliteral-Felder, die Tabelle selbst
  // verlangt kein festes "hand"-Feld (s. Kommentar bei DISZIPLIN_PROP: „hand ist der
  // Tabellenname aus dem Plan; der Verankerungspunkt selbst kann je Requisite ein anderer
  // Koerperteil sein"). Dieser Eintrag traegt deshalb `fuss` statt `hand` — bestehende
  // Konsumenten (`DISZIPLIN_PROP.gewichtheben.hand` an der istHeben()-Stelle) lesen ihr
  // eigenes Feld unveraendert, nichts davon wird hier angefasst.
  //
  // KORRIGIERT (Opus-Overseer-Review PR #903, Fund 1): die erste Fassung leitete cy=64
  // (Blattunterkante) aus "Massstab 1"/"Fuesse auf y+18..19" ab, OHNE das Blatt selbst
  // anzusehen — eine Verwechslung von "die Figur steht auf dem Schatten am unteren
  // Rahmenrand" mit "die unterste KOeRPERZEILE liegt auf dem Rahmenrand". Der Reviewer hat
  // `body_walk`/`bodyw_walk` per echtem Pixelscan der Alphakontur ueber alle 4 Richtungen x
  // 9 Laufbilder vermessen: die unterste Koerperzeile (Sohle) liegt bei cy=60..62, der
  // Schatten selbst nimmt die restlichen 2-4 Zeilen bis 64 ein. cy=64 liess die Kufe
  // sichtbar im Schatten unter der Sohle schweben. Auf den gemessenen Mittelwert **61**
  // korrigiert.
  //
  // x IST KEINE KONSTANTE, sondern wandert im Laufzyklus ueber x=21..42 (derselbe
  // Reviewer-Pixelscan) — anders als bei HEBEN_HAND/HOCKEY_HAND (an einer EINZELNEN
  // festen Pose gemessen, "shoot"/"halten") gibt es fuer den Fuss keine einzelne
  // repraesentative Pose, weil stepKuer()/zeichneDuett() ausschliesslich mit dem
  // Standard-"walk"-Zyklus zeichnen (kein fester "shoot"-Frame wie beim Hantel-/
  // Schlaeger-Griff) und diese Aufrufstelle keinen Zugriff auf den aktuellen
  // Animationsframe hat, um den Punkt frame-genau nachzufuehren. Die Werte unten (25/39
  // im Profil) sind EIN Punkt aus der gemessenen Bandbreite (21..42), kein Extremwert und
  // kein Mittelwert — eine bewusste Vereinfachung: die Kufe ist ein kleiner, rein
  // kosmetischer Knoechel-/Klingen-Akzent ohne Wirkung auf `rr()`/Rangtreue, ein paar Pixel
  // Wackeln relativ zum tatsaechlichen Laufzyklus-Fuss ist der akzeptierte Kompromiss
  // gegenueber einer frame-genauen Nachverfolgung (die einen eigenen Motor-Umbau braeuchte,
  // um den aktuellen Frame-Index an diese Aufrufstelle durchzureichen). Front/Ruecken
  // bleiben bei x=32 (Sprite-Mitte, keine Profilseite zum Verschieben).
  // Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  const FUSS_EISKUNSTLAUF=[
    {x:32,y:61}, // hinten
    {x:25,y:61}, // links  — ein Punkt aus der gemessenen Bandbreite x=21..42, s. Kommentar oben
    {x:32,y:61}, // vorn
    {x:39,y:61}, // rechts — ein Punkt aus der gemessenen Bandbreite x=21..42, s. Kommentar oben
  ];
  // Kufenwinkel relativ zum Fusspunkt je vizPhase (s. stepKuer()) — "gleiten"/"einlauf"
  // flach am Eis, "pirouette" auf der Kante (staerkere Neigung), "hebung"/"wurf" leicht
  // angehoben (das Bein ist in der Luft), "schlusspose" wieder flach.
  const KUFE_PHASEN={
    einlauf:    {neigung:0.05, laenge:15},
    gleiten:    {neigung:0.05, laenge:15},
    pirouette:  {neigung:0.55, laenge:13},
    hebung:     {neigung:0.30, laenge:12},
    wurf:       {neigung:0.30, laenge:12},
    schlusspose:{neigung:0.05, laenge:15},
  };
  // x/y ist der Fuss (aus FUSS_EISKUNSTLAUF), s die Groesse (Z), richtung 0..3 wie
  // blickAus(), phase einer der KUFE_PHASEN-Schluessel (unbekannt faellt auf "gleiten"
  // zurueck, dasselbe Sicherheitsnetz wie bei zeichneHockeyschlaeger/zeichneHantel).
  // `farbe` ist der vierte, freie DISZIPLIN_PROP-Nutzwert (wie `kg` bei der Hantel) — hier
  // die Kostuemfarbe des Paares (A3, s. Aufrufstelle), gemalt als kurzer Bund am Knoechel
  // direkt ueber der Kufe, statt eines zweiten, unabhaengigen Zeichenpfads.
  function zeichneKufe(ctx,x,y,s,richtung,phase,farbe){
    const p=KUFE_PHASEN[phase]||KUFE_PHASEN.gleiten;
    const blick=richtung===3?1:richtung===1?-1:0;
    const laenge=(blick!==0?p.laenge:p.laenge*0.6)*s;
    const winkel=p.neigung*(blick||1);
    const spitzeX=x+Math.cos(winkel)*laenge, spitzeY=y+Math.sin(winkel)*laenge*0.35;
    const fersenX=x-Math.cos(winkel)*laenge*0.35, fersenY=y-Math.sin(winkel)*laenge*0.12;
    // Kostuembund am Knoechel, direkt ueber dem Fusspunkt — der einzige Ort, an dem die
    // Paarfarbe (A3, Kostuem) auf dem Sprite selbst sichtbar wird.
    ctx.fillStyle=farbe||"#c7cedb";
    ctx.beginPath(); ctx.arc(x,y-3*s,Math.max(1,1.8*s),0,Math.PI*2); ctx.fill();
    // Kufe: helle, schmale Klinge knapp unter dem Fuss, mit dunklerem Schlittschuhstiefel
    // am Ansatz.
    ctx.strokeStyle="#2b2f3a"; ctx.lineWidth=Math.max(1,2*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(fersenX,fersenY); ctx.lineTo(x,y); ctx.stroke();
    ctx.strokeStyle="#e6edf5"; ctx.lineWidth=Math.max(0.8,1.1*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(fersenX,fersenY); ctx.lineTo(spitzeX,spitzeY); ctx.stroke();
  }
  // KOSTUEMFARBE JE PAAR (A3), EINMAL gebaut statt an beiden Kufen-Aufrufstellen in
  // zeichneSprite() dupliziert (normaler LPC-Koerper UND b.vollbild-Zweig, s. beide
  // istEis()-Bloecke dort, Opus-Overseer-Review PR #903 Fund 2). Derselbe paarId-Hash wie in
  // stepKuer() (kuerHash(paarId,...), Paar-ID = die kleinere der beiden u.id) — ein
  // Solo-Rest (ungerade Feldgroesse) bekommt seine eigene, ebenso stabile Farbe
  // (paarId=eigene u.id). Nur gelesen, nie rr(), deshalb rangtreue-neutral wie jede andere
  // PROP-Zeichnung hier.
  function eiskunstlaufKostuemfarbe(u){
    const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
    const paarId=partner?Math.min(u.id,partner.id):u.id;
    return "hsl("+Math.floor(kuerHash(paarId,11)*360)+" 70% 55%)";
  }
  // ================= E-F4 — "JEDES PAAR HAT EIN PROGRAMM" (Fable-Ideen Buehne-Auftritt ========
  // Paket 3, 01.10., docs/design/fable-ideen-buehne-auftritt-30-09.md Abschnitt 2 "E-F4",
  // Klasse A, klein) =============================================================================
  // Reine Identitaet, "nach dem Showcase-Act-Muster" (actVon(), weiter unten): ein
  // Programmtitel und eine Stimmung, deterministisch aus Klasse/Rasse/Traits -- als
  // Einblender beim Betreten des Eises (zeichneDuett(), GRUPPEN-ETIKETTEN). Kein Punkt,
  // kein Wuerfel: eiskunstlaufProgramm() liest ausschliesslich u.c/u.r/u.tp/u.tn (dieselben
  // Showcase-Adapterfelder, auch auf Eiskunstlauf-Teilnehmern gesetzt, s. actVon()-
  // Kommentar "dieselben, die `p` im Kader traegt") und kuerHash() -- KEIN rr(), KEIN
  // Einfluss auf eig/wert()/rundenN, exakt derselbe Vertrag wie actVon()/
  // eiskunstlaufKostuemfarbe() oben.
  //
  // MOOD-GRUPPEN: dieselbe Vierer-Farbgruppierung wie KLASSENFARBE (s. dort) statt einer
  // neuen Kategorisierung -- vier bestehende Archetyp-Gruppen, keine fuenfte Tabelle.
  // Sprinter/Rogue/Charger (KLASSENFARBE "gruen") fallen bewusst auf den Default "elegant":
  // schnell/leichtfuessig liegt naeher an elegant als an einer der drei anderen Stimmungen,
  // eine eigene vierte Gruppe fuer drei Klassen waere fuer ein "klein, ein halber Tag"-
  // Feature reiner Mehraufwand ohne Mehrwert.
  const EISKUNSTLAUF_PROGRAMM_MOOD_KLASSE={
    Berserker:"kraftvoll", Warlord:"kraftvoll", Tank:"kraftvoll",
    Mage:"mystisch", Overseer:"mystisch", Templar:"mystisch",
    Bard:"verspielt", Hero:"verspielt", Badass:"verspielt", Tactician:"verspielt"
  };
  const EISKUNSTLAUF_PROGRAMM_MOOD_RASSE={
    Divine:"mystisch", Voidborn:"mystisch",
    Demon:"kraftvoll", Orc:"kraftvoll", Tauren:"kraftvoll", Construct:"kraftvoll",
    Elf:"elegant", Aqua:"elegant", Plant:"elegant", Animal:"elegant",
    Goblin:"verspielt", Lizard:"verspielt", Alien:"verspielt"
    // Human traegt wie jede unbekannte Rasse keinen Punkt (s. add() in
    // eiskunstlaufProgrammMood() -- `if(!mood)return;`).
  };
  const EISKUNSTLAUF_PROGRAMM_MOOD_TRAIT={
    Eloquent:"verspielt", FanFavorite:"verspielt", Flexible:"verspielt", Cool:"verspielt",
    Stoic:"kraftvoll", Fearless:"kraftvoll", Loyal:"kraftvoll"
  };
  // Drei Programme je Stimmung -- "Nocturne" und "Sturm über den Klippen" sind woertlich
  // die beiden Beispiele aus dem Konzeptpapier (Abschnitt 2, E-F4).
  const EISKUNSTLAUF_PROGRAMME={
    kraftvoll:[
      {titel:"Sturm über den Klippen", stimmung:"kraftvoll, aufwühlend"},
      {titel:"Eiserner Thron", stimmung:"wuchtig, entschlossen"},
      {titel:"Lawine", stimmung:"roh, unaufhaltsam"}
    ],
    mystisch:[
      {titel:"Nocturne", stimmung:"mystisch, schwebend"},
      {titel:"Nebelgesang", stimmung:"geheimnisvoll, leise"},
      {titel:"Sternenschleier", stimmung:"verträumt, fern"}
    ],
    verspielt:[
      {titel:"Funkenregen", stimmung:"verspielt, leichtfüßig"},
      {titel:"Karussell", stimmung:"übermütig, bunt"},
      {titel:"Lausbubenstück", stimmung:"frech, humorvoll"}
    ],
    elegant:[
      {titel:"Schwanenfeder", stimmung:"elegant, fließend"},
      {titel:"Morgentau", stimmung:"zart, ruhig"},
      {titel:"Seidenlinie", stimmung:"geschmeidig, präzise"}
    ]
  };
  // Wie lange der Einblender in zeichneDuett() steht (Sekunden), die letzten 0,6s davon als
  // Ausblendung -- reine Taktzahl, aendert nichts an rundenDauer/rundenN.
  const EISKUNSTLAUF_PROGRAMM_DAUER=3.2;
  function eiskunstlaufProgrammMood(u){
    const punkte={};
    const add=(mood,n)=>{ if(!mood)return; punkte[mood]=(punkte[mood]||0)+n; };
    add(EISKUNSTLAUF_PROGRAMM_MOOD_KLASSE[u.c],3);
    add(EISKUNSTLAUF_PROGRAMM_MOOD_RASSE[u.r],1);
    (u.tp||[]).forEach(t=>add(EISKUNSTLAUF_PROGRAMM_MOOD_TRAIT[t],1));
    (u.tn||[]).forEach(t=>add(EISKUNSTLAUF_PROGRAMM_MOOD_TRAIT[t],1));
    let best="elegant", bestP=0;
    for(const m in punkte)if(punkte[m]>bestP){bestP=punkte[m];best=m;}
    return best;
  }
  // paarId wie eiskunstlaufKostuemfarbe() oben (die KLEINERE der beiden u.id, Solo-Rest
  // traegt seine eigene) -- dasselbe Paar zeigt bei zwei Besuchen (E-F1, Kurzprogramm+Kuer)
  // deshalb immer DENSELBEN Titel. Die Mood kommt vom "Fuehrer" des Paares (der mit der
  // kleineren u.id) statt von beiden gemischt -- ein Programm hat EINEN Titel, kein
  // Mittelwert aus zwei Stimmungen.
  function eiskunstlaufProgramm(u){
    const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
    const paarId=partner?Math.min(u.id,partner.id):u.id;
    const fuehrer=(!partner||u.id===paarId)?u:partner;
    const mood=eiskunstlaufProgrammMood(fuehrer);
    const pool=EISKUNSTLAUF_PROGRAMME[mood]||EISKUNSTLAUF_PROGRAMME.elegant;
    return pool[Math.floor(kuerHash(paarId,31)*pool.length)%pool.length];
  }

  // GRIFFPUNKTE FUER VOLLBILD-/REIHERMECH-KREATUREN (02.09.). Reihenfolge je Eintrag wie
  // blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts. Koordinaten sind Zell-Koordinaten
  // (0..63) IM SELBEN 64x64-Rahmen, in dem renderProbe zeichnet — unabhaengig von der
  // nativen Blattgroesse (cw/ch) jedes einzelnen Vollbild-Eintrags, weil der b.vollbild-
  // Zweig IMMER auf dh=64*Z skaliert (s. Kommentar dort). Gemessen per Augenschein an
  // hochskalierten renderProbe-PNGs mit 8px-Gitter, NICHT per automatischem Pixel-Scan wie
  // bei body_walk (docs/design/sprite-handpunkte.md) — diese Blaetter sind zu klein/zu
  // wenige Frames fuer einen verlaesslichen Silhouetten-Scan, und mehrere davon haben gar
  // keine eigene Hand-/Maulkontur (s. Markdown fuer die einzelnen Faelle und die
  // Beweisbilder): docs/design/vollbild-schlaeger-griffpunkte.md.
  //
  // modus:"gegriffen" nutzt dieselbe Schaft/Kelle-Mechanik wie der Standardkoerper (Hand
  // haelt das Griffende). modus:"quer" nutzt die neue "quer"-Phase (Ankerpunkt = Mitte des
  // Schafts, s. HOCKEY_PHASEN) fuer alles ohne Haende.
  const VOLLBILD_SCHLAEGER={
    // --- GEGRIFFEN --------------------------------------------------------------------
    // golem: Faust klar als eigene Form am Blatt sichtbar (blockiger Arm, s. Beweisbild).
    // Front/Ruecken nutzen dieselbe (rechte) Faust wie HOCKEY_HAND es beim Standardkoerper
    // tut — beide Blattzeilen zeigen ohnehin symmetrisch zwei Fäuste, welche Seite man
    // nimmt, ist gleichwertig.
    golem:            {modus:"gegriffen", punkte:[{x:54,y:32},{x:22,y:33},{x:54,y:32},{x:42,y:33}]},
    // froschmensch: KEINE eigene Handkontur am Blatt (kleiner geduckter Koerper, Arme eng
    // am Rumpf wie beim Standardkoerper-Ruheframe, s. sprite-handpunkte.md) — Naeherung an
    // der Rumpfseite auf Schulterhoehe, keine Messung.
    froschmensch:     {modus:"gegriffen", punkte:[{x:48,y:38},{x:24,y:38},{x:48,y:38},{x:40,y:38}]},
    // werwolf: Front zeigt eine klar abgesetzte haengende Pranke (gemessen). Profil zeigt
    // stattdessen eine geduckte Vierbeiner-Laufpose ohne freie Pranke — dort Naeherung
    // (gleiche Hoehe, etwas nach vorn verschoben), keine Messung.
    werwolf:          {modus:"gegriffen", punkte:[{x:47,y:42},{x:20,y:40},{x:47,y:42},{x:44,y:40}]},
    // roboter (Alarm): Front zeigt beide Faeuste angehoben auf Kopfhoehe (gemessen, eigene
    // Pose dieses Blatts). Profil zeigt eine gesenkte Faust seitlich am Torso (gemessen).
    roboter:          {modus:"gegriffen", punkte:[{x:56,y:8}, {x:44,y:36},{x:56,y:8}, {x:20,y:36}]},
    // mech_gross (Robofighter): eine Seite hat eine Faust (gemessen), die andere eine
    // eingebaute Kanone statt einer Hand — deshalb wie bei golem dieselbe (Faust-)Seite fuer
    // Front/Ruecken. Profil: Greifpunkt am Gewehrschaft (gemessen, dort haelt die Figur
    // ohnehin schon etwas Laengliches).
    mech_gross:       {modus:"gegriffen", punkte:[{x:13,y:23},{x:28,y:24},{x:13,y:23},{x:36,y:24}]},
    // mech_transformer (Tavascron): Front zeigt zwei Faeuste (gemessen). Profil zeigt eine
    // ungewoehnliche, schwer lesbare Haltung (s. Beweisbild) — Greifpunkt dort eine
    // vorsichtige Naeherung, keine praezise Messung.
    mech_transformer: {modus:"gegriffen", punkte:[{x:50,y:14},{x:26,y:26},{x:50,y:14},{x:38,y:26}]},
    // treant: Front zeigt eine hochgereckte Asthand mit Blattbuendel (gemessen). Profil
    // zeigt keinen frei stehenden Ast — Naeherung (gleiche Hoehe, Richtung Bewegung
    // verschoben), keine Messung.
    treant:           {modus:"gegriffen", punkte:[{x:50,y:26},{x:22,y:26},{x:50,y:26},{x:40,y:33}]},
    // --- QUER (kein Griff, Schaft liegt quer auf Maul-/Kopfhoehe) ----------------------
    // geist (Nocture): trotz aufrechter Silhouette KEINE Arm-/Handkontur — eine reine
    // schwebende Robe ohne Gliedmassen (s. Beweisbild). Genau der Fall, fuer den der
    // Auftrag die Rueckfallregel vorsieht ("mittig, quer, auf Rumpfhoehe") — deshalb hier
    // bei QUER statt bei GEGRIFFEN, auch wenn Chris' eigene Aufzaehlung "Geist" bei den
    // gegriffenen Beispielen nennt.
    geist:            {modus:"quer", punkte:[{x:32,y:26},{x:32,y:26},{x:32,y:26},{x:32,y:26}]},
    // kraken: bauchiger Mantelkoerper, keine Tentakel-"Hand" — Ansatzpunkt der Tentakel am
    // Mantel (sichtbar als Verengung/Augenpaar) ist ueber alle vier Richtungen fast gleich
    // (gemessen, das Blatt ist in allen Richtungen fast dieselbe Kugel).
    kraken:           {modus:"quer", punkte:[{x:32,y:45},{x:32,y:45},{x:32,y:45},{x:32,y:45}]},
    // drache_gold/drache_hydra: Front/Ruecken zeigen die Kreatur von oben mit der
    // Kopfspitze oben mittig (gemessen, beide Richtungen sehen auf diesem Blatt nahezu
    // gleich aus). Profil zeigt Kopf/Maul klar an einem Ende (gemessen).
    drache_gold:      {modus:"quer", punkte:[{x:30,y:12},{x:16,y:30},{x:30,y:12},{x:48,y:30}]},
    drache_hydra:     {modus:"quer", punkte:[{x:30,y:12},{x:16,y:30},{x:30,y:12},{x:48,y:30}]},
    // schiff_pirat: KEINE Anatomie ueberhaupt — ein einzelnes Standbild ohne Figur/Gesicht
    // (rows:1, s. VOLLBILD-Eintrag). Reine Rueckfallregel (Mitte des Rumpfs), keine
    // Messung moeglich, gilt deshalb fuer alle vier Richtungen gleich.
    schiff_pirat:     {modus:"quer", punkte:[{x:32,y:42},{x:32,y:42},{x:32,y:42},{x:32,y:42}]},
    // spinne: Kopf/Kieferpartie klar als eigene Form vom Hinterleib abgesetzt (gemessen,
    // beide Richtungen deutlich).
    spinne:           {modus:"quer", punkte:[{x:32,y:20},{x:16,y:20},{x:32,y:20},{x:48,y:20}]},
    // krokodil: Front/Ruecken (Draufsicht) zeigen die Schnauzenspitze oben mittig
    // (gemessen). Profil zeigt Kopf klar an einem Ende, ACHTUNG seitenverkehrt zur
    // Blickrichtung (rechts-Blick zeigt den Kopf links im Bild und umgekehrt, s.
    // Beweisbild-Markdown) — beide Werte trotzdem direkt am gerenderten Bild gemessen.
    krokodil:         {modus:"quer", punkte:[{x:32,y:6}, {x:58,y:27},{x:32,y:6}, {x:10,y:27}]},
    // taube (Vigil): dieselbe gemessene Kamera-Kopf-Position wie b.kamera (s. dort,
    // "kameraVersatz"), nur auf Schnabelhoehe (etwas tiefer) statt Kameramitte — sonst
    // liegt der Schlaeger mitten in der Kamera-Requisite statt darunter am Schnabel.
    taube:            {modus:"quer", punkte:[{x:32,y:45},{x:24,y:45},{x:32,y:45},{x:40,y:45}]}
  };

  // WELCHE RAMPE STEHT IM BLATT? Nachgemessen, nicht angenommen.
  //
  // faerbe() suchte fest die HELLE Hautrampe und tauschte sie gegen die Zielrampe. Fuer
  // den Koerper stimmt das — `k_slash` liegt zu 100 % in `light`. Fuer die KOEPFE stimmt
  // es nicht, und das war unsichtbar, weil ein gruener Echsenkopf gruen aussieht, ob man
  // ihn nun umfaerbt oder gar nicht anfasst.
  //
  // Ausgezaehlt ueber alle zwanzig Kopfblaetter, Anteil der Pixel je Rampe:
  //
  //   light      alien 99, human 97, vampire 96
  //   green      lizard 97, orc 95, troll 95, goblin 80
  //   fur_brown  wolf 98, wartotaur 92, boarman 91
  //   keiner     skeleton 0, zombie 0, jack 2, minotaur 4 (eigene Sonderpaletten)
  //
  // Elf der zwanzig Koepfe liegen also NICHT in `light` und wurden nie umgefaerbt. Die
  // Zusage im Baukasten-README — "ein gruener Ork und eine blaue Echse sind dieselbe
  // Datei" — galt fuer den Koerper und war fuer den Kopf schlicht falsch.
  //
  // Jetzt bestimmt jedes Blatt seine Quellrampe selbst, einmal, und merkt sie sich am
  // Bild. Trifft keine Rampe (Skelett, Zombie, Kuerbiskopf), bleibt das Blatt unberuehrt —
  // richtig so: ein Knochenschaedel hat keinen Hautton, den man tauschen koennte.
  const RAMPEN=Object.keys(HAUT).map(k=>({name:k,
    rgb:HAUT[k].map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)])}));
  const trifft=(q,i,r)=>Math.abs(q[i]-r[0])<10&&Math.abs(q[i+1]-r[1])<10&&Math.abs(q[i+2]-r[2])<10;
  function quellRampe(q){
    if(q.__rampe!==undefined)return q.__rampe;
    let best=null,bestN=0,gesamt=0;
    for(let i=0;i<q.data.length;i+=4)if(q.data[i+3]>200)gesamt++;
    for(const r of RAMPEN){
      let n=0;
      for(let i=0;i<q.data.length;i+=4){
        if(q.data[i+3]<=200)continue;
        for(const c of r.rgb)if(trifft(q.data,i,c)){n++;break;}
      }
      if(n>bestN){bestN=n;best=r;}
    }
    // Unter 60 % ist es keine Hautrampe, sondern eine eigene Palette. Dann lieber nichts.
    return (bestN*100/Math.max(1,gesamt))>=60?best.rgb:null;
  }

  function faerbe(img,ton){
    const ziel=HAUT[ton]; if(!ziel||!img.width) return img;
    const c=document.createElement("canvas");c.width=img.width;c.height=img.height;
    const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0);
    const d=x.getImageData(0,0,c.width,c.height),q=d.data;
    const quelle=img.__rampe!==undefined?img.__rampe:(img.__rampe=quellRampe(d));
    if(!quelle)return img;
    const zi=ziel.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
    for(let i=0;i<q.length;i+=4){
      if(q[i+3]===0)continue;
      for(let k=0;k<quelle.length;k++){
        if(trifft(q,i,quelle[k])){
          q[i]=zi[k][0];q[i+1]=zi[k][1];q[i+2]=zi[k][2];break;}
      }
    }
    x.putImageData(d,0,0);return c;
  }
