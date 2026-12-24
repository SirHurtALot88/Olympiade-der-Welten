  // ================= DISZIPLIN_PROP: POSITIVE Requisite an einem Koerperpunkt =================
  // (PR 0.2, Zehn-Disziplinen-Plan 10.09., Abschnitt 3.2). DISZIPLIN_WAFFE oben kann nur
  // WEGNEHMEN (null) oder eine bestehende Kosmetikwaffe ERZWINGEN ("schwert") — was fehlt,
  // ist eine dritte Moeglichkeit: eine EIGENE, an einem Koerperpunkt verankerte Requisite.
  // Genau die gibt es im Motor bereits zweimal, ad hoc und nicht wiederverwendbar:
  //   - zeichneHockeyschlaeger()/HOCKEY_HAND/HOCKEY_PHASEN (oben, :264-347)
  //   - zeichneHantel()/HEBEN_HAND/HEBEN_PHASEN (oben, :358-426, PR #876)
  // Diese Tabelle verallgemeinert das MUSTER der beiden — sie ist die Form, in der eine
  // kuenftige Requisite (Eiskunstlauf-Kufe, Staffelstab, Schachuhr, ...) in einer spaeteren
  // PR registriert wird. Jeder Eintrag:
  //   hand    — vier Koerperpunkte {x,y}, wie HEBEN_HAND/HOCKEY_HAND, Reihenfolge wie
  //             blickAus() (0 hinten, 1 links, 2 vorn, 3 rechts), per Pixelscan der
  //             Alphakontur ausgemessen, nicht geschaetzt (docs/design/sprite-handpunkte*.md).
  //             "hand" ist der Tabellenname aus dem Plan; der Verankerungspunkt selbst kann
  //             je Requisite ein anderer Koerperteil sein (z.B. der Fuss bei einer Kufe).
  //   phasen  — Zustand -> Geometrie relativ zum Ankerpunkt, wie HEBEN_PHASEN (anteil/neigung)
  //             oder HOCKEY_PHASEN (schaftA/kelleA); die Form ist frei, `zeichne` interpretiert
  //             sie selbst.
  //   zeichne — (ctx,x,y,s,richtung,phase,extra) => {...}; x/y ist bereits der umgerechnete
  //             Bildschirmpunkt (s. Aufrufstelle bei istHeben() unten), extra ein optionaler
  //             vierter Nutzwert wie kg bei der Hantel (bei Hockey ungenutzt).
  //
  // DIESE PR liefert NUR die zwei BESTEHENDEN Requisiten als Eintraege — kein Neubau. Ueber
  // die Tabelle aufgerufen wird ausschliesslich Gewichtheben, an der Stelle, an der
  // zeichneHantel() bisher direkt stand (s. istHeben()-Block unten). Hockey bleibt an all
  // seinen bestehenden Aufrufstellen (zeichneSprite oben, Kader-Vorschau, Vollbild-Pfad)
  // unangetastet direkt verdrahtet und wird in DIESER PR nirgends ueber die Tabelle
  // aufgerufen — das haelt Hockey trivial bit-identisch und bleibt im vom Plan vorgegebenen
  // Regionszuschnitt (Abschnitt 3.2/7.1: nur :2185-2200 und :2980-2990). Der Hockey-Eintrag
  // steht trotzdem vollstaendig hier, als Beweis, dass die Form auch fuer das AELTERE der
  // beiden Ad-hoc-Muster passt (andere Phasen-Schluessel, `zeichne` ohne den vierten
  // `extra`-Parameter). zeichneHantel()/zeichneHockeyschlaeger() selbst sind NICHT veraendert
  // — die Tabelle referenziert exakt dieselben Funktions-/Datenobjekte, keine Kopien.
  //
  // ================== STAFFEL: DER STAB (zeichneStab, Ziel 6, Opus-Plan Abschnitt 5.2) ====
  // A3 war 0: "es gibt keinen Staffelstab-Sprite ... die Disziplin heisst nach dem
  // Gegenstand, den man nicht sieht." Ueber genau diese Tabelle, im selben Muster wie
  // Hantel/Hockeyschlaeger — eine an einem Koerperpunkt verankerte, gezeichnete Requisite.
  //
  // HANDPUNKT: KEINE neue Pixelscan-Runde. STAFFEL_HAND ist woertlich HOCKEY_HAND (oben,
  // ":305-310"). Beide Requisiten sitzen an DERSELBEN gemessenen Stelle desselben
  // Koerperblatts (body_walk, die VORDERE Hand im Profil-Vollausschlag der Laufanimation,
  // docs/design/sprite-handpunkte.md, Tabelle "Links/rechts ... Spalte 5") — ein
  // Staffellaeufer traegt den Stab in genau der Hand, mit der ein Hockeyspieler seinen
  // Schlaeger haelt. Seit 07.12. folgt die Richtung auf dem Oval der Bewegung (Tangente, alle vier
  // Richtungen, s. staffelAnzeigeBewegung); HOCKEY_HAND hat fuer alle vier einen gemessenen Punkt.
  const STAFFEL_HAND=HOCKEY_HAND;
  // Kein Phasen-Faecher wie HOCKEY_PHASEN/HEBEN_PHASEN — der Stab aendert seine Haltung nie
  // (kein Schuss, kein Heben, nur Halten). `phase` bleibt trotzdem im Funktionskopf, weil
  // DISZIPLIN_PROP.zeichne(...) es an jeder Aufrufstelle immer mitgibt.
  function zeichneStab(ctx,x,y,s,richtung,phase){
    const blick=richtung===3?1:richtung===1?-1:0;
    const seitlich=blick!==0;
    // Front/Ruecken (kein Profil): kurzer Stummel quer vor dem Koerper, dieselbe Idee wie
    // die verkuerzte Kelle des Hockeyschlaegers dort (":327", `seitlich?9:4`).
    const laenge=(seitlich?22:11)*s;
    const winkel=0.20*(blick||1);
    const ux=Math.cos(winkel), uy=-Math.sin(winkel);
    // Ankerpunkt (Hand) bei 35% der Laenge statt in der Mitte — ein Staffelstab wird am
    // unteren Drittel gefasst, das laengere Stueck ragt nach vorn ueber die Faust hinaus.
    const x1=x-ux*laenge*0.35, y1=y-uy*laenge*0.35;
    const x2=x+ux*laenge*0.65, y2=y+uy*laenge*0.65;
    // 21.11.: dunkle Unterlage, damit der Stab auf Rasen und Bahn als Gegenstand lesbar bleibt.
    ctx.strokeStyle="rgba(20,12,8,.75)"; ctx.lineWidth=Math.max(2,4.8*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.strokeStyle="#e0502a"; ctx.lineWidth=Math.max(1,3.2*s);
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    // Griffband am Ankerpunkt, wie bei Hantel/Hockeyschlaeger.
    ctx.fillStyle="#e8e2d0";
    ctx.beginPath();ctx.arc(x,y,Math.max(0.9,1.25*s),0,Math.PI*2);ctx.fill();
    // Zwei helle Endkappen — ohne sie waere der Stab in der kurzen Uebergabe-Animation
    // (s. stepStaffel weiter unten) schwer als eigenes Objekt von Arm/Schaft zu unterscheiden.
    ctx.fillStyle="#ffcf6b";
    ctx.beginPath();ctx.arc(x2,y2,Math.max(1,1.5*s),0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(x1,y1,Math.max(1,1.2*s),0,Math.PI*2);ctx.fill();
    return {x1,y1,x2,y2};
  }
  // ================= TAKESHI: STARTNUMMERNBAND (Ziel 3, Plan Abschnitt 4.3, A3 20→25) ==========
  // Dritter Eintrag, diesmal ein wirklicher NEUBAU (die beiden oben registrieren nur
  // Bestehendes). Feld heisst wie im Plan-Vertrag vorgeschrieben `hand` (s. Kommentar oben,
  // ":2202-2205") — nur der verankerte Koerperpunkt ist ein anderer, genau wie das Beispiel
  // dort ("z.B. der Fuss bei einer Kufe"): Takeshi's Castle/Sasuke geben jedem Kandidaten ein
  // Startnummernband am OBERARM, kein Handgeraet, aber das Tabellenfeld bleibt `hand`, damit
  // ein generischer `.hand`-Leser Takeshi nicht stillschweigend uebergeht (Review-Fund
  // 12.09.: mit einem eigenen Feldnamen `arm` funktionierte es nur zufaellig, weil beide
  // heutigen Konsumenten den Schluessel hartkodieren).
  //
  // Per Pixelscan der Sprite-Alphakontur vermessen — window.__arena.renderProbe("takeshi"-
  // Laeufer, body_walk, 64px-Zellraster) in einer echten Browser-Session (Review 12.09.,
  // nachdem der urspruenglich hier geschaetzte Anker um 5-7px zu tief lag, genau auf dem am
  // Sprite bereits gezeichneten Gueertel mit Schnalle statt am Oberarm). Schulter bei y=32,
  // Armende/Hand bei y=49-50, Oberarm (25 % zwischen beiden) bei y=36-39 je Richtung.
  // Beweisbild: docs/design/sprite-armpunkte-beweis-takeshi.png. Reihenfolge wie blickAus():
  // 0 hinten, 1 links, 2 vorn, 3 rechts.
  const TAKESHI_HAND=[
    {x:43,y:36}, // hinten
    {x:26,y:37}, // links
    {x:20,y:37}, // vorn
    {x:37,y:37}, // rechts
  ];
  // Neigung des Bands je Zustand — nutzt dieselben vier stepParcours()-Zustaende, an die es
  // ohnehin gebunden ist (kein fuenfter Zustand extra fuers Band): im Sturz haengt es schief,
  // beim Aufrappeln schwingt es sich wieder ein.
  const TAKESHI_PHASEN={
    laufen:        {neigung:0.05},
    fallenkontakt: {neigung:0.12},
    sturz:         {neigung:0.45},
    aufrappeln:    {neigung:0.20},
  };
  // x/y ist der Bandmittelpunkt (aus TAKESHI_HAND, bereits ueber dieselbe x-32*Z+cx*Z-Formel
  // wie HOCKEY_HAND/HEBEN_HAND auf den Bildschirm umgerechnet, s. Aufrufstelle), s ist DIESES
  // Z (nicht mehr ein fester Wert, Review-Fund 12.09.: ohne Z-Skalierung driftete das Band
  // 5-10px je nach Laeufergroesse), richtung 0..3 wie blickAus(), phase einer der vier
  // TAKESHI_PHASEN-Schluessel (unbekannt faellt auf "laufen" zurueck, dasselbe Sicherheitsnetz
  // wie bei zeichneHantel/-Hockeyschlaeger), nummer die anzuzeigende Startnummer (rein
  // praesentational, aus u.id).
  function zeichneStartnummer(ctx,x,y,s,richtung,phase,nummer){
    const p=TAKESHI_PHASEN[phase]||TAKESHI_PHASEN.laufen;
    const seite=(richtung===1||richtung===0)?-1:1; // links/hinten kippt anders als rechts/vorn
    ctx.save(); ctx.translate(x,y); ctx.rotate(p.neigung*seite);
    ctx.fillStyle="#e8c34a"; ctx.strokeStyle="rgba(20,16,4,.55)"; ctx.lineWidth=Math.max(0.6,0.8*s);
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-4*s,-3*s,8*s,6*s,1.3*s); else ctx.rect(-4*s,-3*s,8*s,6*s);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle="#241d09"; ctx.font=Math.max(5,5*s).toFixed(1)+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(String(nummer??""),0,0.4*s);
    ctx.restore();
  }
  // EISKUNSTLAUF (Welle 1, Opus-Plan 09-10 Abschnitt 4.4, A3 15->25): erster Eintrag
  // dieser Tabelle mit einem ANDEREN Verankerungsfeld als "hand" — `fuss`, s. Kommentar bei
  // FUSS_EISKUNSTLAUF/zeichneKufe oben. Beweist, dass die Tabelle das ohne Umbau traegt:
  // ein Objektliteral-Feld ist frei benennbar, kein Konsument liest hier ein hartkodiertes
  // "hand". Aufgerufen wird sie an der istEis()-Stelle unten (zeichneSprite()), analog zur
  // istHeben()-Stelle daneben.
  //
  // ================== TENNIS: SCHLAEGER AN DER HAND (Feinschliff 14.09.) ==================
  // Fuenfter Eintrag, nach demselben Muster wie Hantel/Hockeyschlaeger/Schachuhr/Kufe oben.
  // Tennis hatte bislang KEINE eigene Requisite und keinen eigenen Zeichenzweig — es lief
  // durch den generischen Buehnen-Zweig wie I-Spy/Fechten/Showcase/Wettessen (docs/design/
  // gesamtstand-fertigstellungsgrad-alle-disziplinen-09-10.md, Tennis-Abschnitt: "Movement
  // 20: nichts Eigenes im Motor"). DISZIPLIN_WAFFE.tennis ist bewusst null (ein Schlaeger
  // ist keine "Waffe", s. Kommentar dort) — das liess einen Tennisspieler bei jeder
  // enthuellten Runde (u.lunge>0) bisher einen unbewaffneten Faustschlag ("slash" ohne
  // sichtbare Waffe, s. `ani`-Weiche in zeichneSprite) schwingen, ANSTATT eines Schlaegers.
  //
  // ANKERPUNKT: SCHACH_HAND wiederverwendet, nicht neu vermessen — derselbe Standardkoerper,
  // derselbe stehende Griffpunkt, dieselbe Wiederverwendung wie STAFFEL_HAND=HOCKEY_HAND
  // oben. `feldspiel=true` (s. Aufruf in zeichneTennis()) schaltet wie bei Heben/Schach bei
  // u.lunge>0 kurz auf die "shoot"-Ueberkopf-Pose um — bei einem Aufschlag/Ueberkopf-Schlag
  // sogar die inhaltlich richtigere Pose, kein reiner Nebeneffekt wie bei der Schachuhr.
  const TENNIS_HAND=SCHACH_HAND;
  // Zwei Phasen wie die Schachuhr ("ruhend"/"schlag") statt der mehrstufigen Sequenz der
  // Hantel — ein Ballwechsel kennt nur "gerade dran" (u.lunge>0) oder nicht, keine
  // Zwischenstufen. `winkel` ist der Ausschlag der Schlaegerachse ab der Senkrechten, wie
  // schaftA bei HOCKEY_PHASEN.
  const TENNIS_PHASEN={
    ruhend:{winkel:0.25},
    schlag:{winkel:-1.15},
  };
  // x/y ist die Hand (TENNIS_HAND), s die Groesse (Z), richtung 0..3 wie blickAus() (0
  // hinten, 1 links, 2 vorn, 3 rechts), phase "ruhend"/"schlag" (unbekannt faellt auf
  // "ruhend" zurueck, derselbe Schutz wie bei den drei anderen Requisiten). Reine Canvas-
  // Primitiven statt eines neuen Sprite-Blatts (Bordmittel, wie schon Hantel/Kufe): Griff +
  // Schaft als eine Linie, ovaler Rahmen mit angedeuteter Bespannung am Ende.
  function zeichneSchlaeger(ctx,x,y,s,richtung,phase){
    const p=TENNIS_PHASEN[phase]||TENNIS_PHASEN.ruhend;
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    const winkel=p.winkel*eff;
    const ux=Math.sin(winkel), uy=-Math.cos(winkel);
    const griffL=9*s, schaftL=13*s;
    const gx=x-ux*griffL*0.3, gy=y-uy*griffL*0.3;
    const kx=x+ux*schaftL, ky=y+uy*schaftL;
    // Griff (dunkel) + Schaft (heller) als eine durchgehende Linie vom Griffende bis zum
    // Rahmenansatz — dieselbe Zwei-Ton-Idee wie Schaft+helle Kante beim Hockeyschlaeger.
    ctx.strokeStyle="#2c2620"; ctx.lineWidth=Math.max(1,2*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(x,y);ctx.stroke();
    ctx.strokeStyle="#8a6a3a"; ctx.lineWidth=Math.max(1,1.8*s);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(kx,ky);ctx.stroke();
    // Griffband am Ankerpunkt, wie bei jeder anderen Requisite dieser Tabelle.
    ctx.fillStyle="#e8e2d0";
    ctx.beginPath();ctx.arc(x,y,Math.max(0.8,1.1*s),0,Math.PI*2);ctx.fill();
    // Ovaler Rahmen am Schaftende, quer zur Schlaegerachse gedreht.
    ctx.save();ctx.translate(kx,ky);ctx.rotate(winkel);
    ctx.strokeStyle="#d9cfa8"; ctx.lineWidth=Math.max(1,1.4*s);
    ctx.beginPath();ctx.ellipse(0,0,4.4*s,6.2*s,0,0,Math.PI*2);ctx.stroke();
    // Bespannung nur angedeutet (ein Kreuz), nicht vollstaendig gerastert — bei
    // Kader-Distanz waere ein volles Gitter nur Rauschen.
    ctx.strokeStyle="rgba(230,230,220,.5)"; ctx.lineWidth=Math.max(0.5,0.6*s);
    ctx.beginPath();ctx.moveTo(0,-5.6*s);ctx.lineTo(0,5.6*s);ctx.moveTo(-3.6*s,0);ctx.lineTo(3.6*s,0);ctx.stroke();
    ctx.restore();
    return {kx,ky};
  }
  // ================== FECHTEN: DEGEN AN DER HAND (Ziel 10, 16.09.) ==================
  // Sechster Eintrag, nach demselben Muster wie Hantel/Hockeyschlaeger/Schachuhr/Kufe/
  // Schlaeger oben. Fechten hatte bislang KEINE eigene Requisite in diesem Sinn — nur die
  // globale Kosmetikwaffen-Ueberschreibung DISZIPLIN_WAFFE.fechten="schwert" (weiter oben),
  // die ausschliesslich WAeHREND der kurzen "slash"-Animation greift (0,5->0,2s Ausfallfenster,
  // s. Kommentar bei `ani` in zeichneSprite) und nur bei `!feldspiel` — in der stehenden
  // Grundstellung (u.lunge===0, die meiste Zeit jedes Gefechts) trug ein Fechter also GAR
  // NICHTS in der Hand, exakt der Scorecard-Befund ("keine Waffen-Requisite in der Hand der
  // Fechter", docs/design/gesamtstand-fertigstellungsgrad-alle-disziplinen-09-10.md). Wie
  // schon bei Tennis (14.09.) ersetzt der eigene Buehnen-Zweig (zeichneFechten() unten) den
  // generischen Duell-Zweig komplett und ruft zeichneSprite mit `feldspiel=true` — das
  // schaltet den alten Schwert-Overlay-Pfad ab (der greift nur bei `!feldspiel`) und diesen
  // hier frei, GENAU wie beim Schlaeger-Tausch bei Tennis.
  //
  // ANKERPUNKT: SCHACH_HAND wiederverwendet, nicht neu vermessen — dieselbe Begruendung wie
  // bei TENNIS_HAND: ein Fechter in Grundstellung ist ein STEHENDER Koerper, keine Laufpose,
  // derselbe Standardkoerper-Ankerpunkt wie Schachuhr/Schlaeger.
  const FECHTEN_HAND=SCHACH_HAND;
  // DREI PHASEN statt der zwei bei Schachuhr/Schlaeger — ein Gefecht kennt mehr als "ruhend"/
  // "schlag": die Grundstellung (Klinge schraeg nach vorn-oben, angriffsbereit), den Ausfall
  // (Klinge fast waagerecht durchgestreckt, s. stepFechten() weiter unten) und die Parade
  // (Klinge hochgerissen, zum Abwehren). `winkel` ist der Ausschlag zur Waagerechten (0 =
  // Klinge zeigt exakt zum Gegner), `laenge` ein Reichweiten-Faktor je Phase — beim Ausfall
  // reicht die Klinge sichtbar weiter, bei der Parade wird sie verkuerzt gehalten.
  const FECHTEN_PHASEN={
    // 07.12. (Chris: Klingen zeigten "in die Luft"): Grundstellung mit der Spitze auf den Gegner (0,22 statt 0,55 rad),
    // dazu "getroffen" (Klinge sinkt) fuer die Treffer-Reaktion der Regie in stepFechten().
    engarde: {winkel:0.22, laenge:0.8},
    ausfall: {winkel:0.05, laenge:1.16},
    parade:  {winkel:1.05, laenge:0.62},
    getroffen:{winkel:-0.45, laenge:0.72},
  };
  // x/y ist die Hand (aus FECHTEN_HAND), s die Groesse (Z), richtung 0..3 wie blickAus() (0
  // hinten, 1 links, 2 vorn, 3 rechts), phase eine der drei FECHTEN_PHASEN-Schluessel
  // (unbekannt faellt auf "engarde" zurueck, dasselbe Sicherheitsnetz wie bei den anderen vier
  // Requisiten). Reine Canvas-Primitiven (Bordmittel, wie Hantel/Kufe/Schlaeger): eine duenne
  // helle Klinge, ein kurzer dunkler Griff, eine Glocke (Parierteller) am Ankerpunkt — bewusst
  // KEIN ovaler Rahmen wie beim Tennisschlaeger, ein Degen ist keine Saitenflaeche.
  let tennisSchlaegerAus=false;   // Iso-Court (46-12): dort liegt der Schlaeger an der gemessenen Hand
  let fechtDegenNeigung=0, fechtDegenAus=false;   // Iso-Planke (46-10): Klinge folgt der schraegen Bahn (rad, 0 = alte Bahn); wartende Fechter auf der Galerie ohne Degen
  function zeichneDegen(ctx,x,y,s,richtung,phase){
    if(fechtDegenAus)return;
    const p=FECHTEN_PHASEN[phase]||FECHTEN_PHASEN.engarde;
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    const winkel=p.winkel-eff*fechtDegenNeigung;
    const ux=eff*Math.cos(winkel), uy=-Math.sin(winkel);
    const klingeL=30*s*p.laenge, griffL=5*s;
    const gx=x-ux*griffL, gy=y-uy*griffL;
    const kx=x+ux*klingeL, ky=y+uy*klingeL;
    // Griff, kurz und dunkel.
    ctx.strokeStyle="#2c2620"; ctx.lineWidth=Math.max(1,2.1*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(x,y);ctx.stroke();
    // Klinge — duenn und hell, ein Degen ist kein Schwert.
    ctx.strokeStyle="#d8dde6"; ctx.lineWidth=Math.max(0.6,1.0*s);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(kx,ky);ctx.stroke();
    // Glocke (Parierteller) am Ankerpunkt — der Umriss, an dem man einen Degen von jeder
    // anderen Requisite dieser Tabelle sofort unterscheidet.
    ctx.fillStyle="#8f96a3"; ctx.strokeStyle="#3a3d46"; ctx.lineWidth=Math.max(0.5,0.7*s);
    ctx.beginPath();ctx.arc(x,y,Math.max(1.6,2.3*s),0,Math.PI*2);ctx.fill();ctx.stroke();
    // Klingenspitze — kleiner heller Punkt, derselbe Punkt, an dem zeichneFechten() bei einem
    // Treffer den Klingenkontakt-Funken zeichnet.
    ctx.fillStyle="#f2f4f7";
    ctx.beginPath();ctx.arc(kx,ky,Math.max(0.6,0.85*s),0,Math.PI*2);ctx.fill();
    return {kx,ky};
  }
  // ================== SHOWCASE: KAMPFKUNST/SCHUETZENKUNST-WAFFE (A0.1, 19.09.) ==================
  // Siebter/achter Eintrag, ANGELEGT statt vom bestehenden Sprite-Overlay abgeleitet. Der
  // Grund steht ausfuehrlich am Requisiten-Hook in zeichneSprite (s. dort, "SHOWCASE-
  // KAMPFKUNST/-SCHUETZENKUNST-WAFFE"): das bestehende Waffen-Overlay (schwertbg_slash/
  // schwertfg_slash/bogen_shoot, `:3796 ff.`) ist an den Lauf-/Angriffs-Frameindex `f`/
  // `waffenF` des STANDARDKOERPERS gebunden — weder ein vollbild-Blatt (eigene vf-Zaehlung,
  // eigenes Blattraster) noch der prozedurale Reiher-Mech (gar kein Frame-Konzept) hat diesen
  // Index. Statt das Sprite-Overlay kuenstlich an zwei fremde Zeichensysteme anzuschliessen,
  // nach demselben Bordmittel wie Schlaeger/Schachuhr/Degen oben: eine einfache, an EINEM
  // Punkt verankerte Canvas-Form. Kampfkunst bekommt dieselbe Klinge wie Fechten
  // (zeichneDegen wiederverwendet, kein zweites Klingen-Rezept), Schuetzenkunst einen neuen,
  // ebenso simplen Bogen (zeichneShowcaseBogen).
  //
  // GEGATET WIRD NICHT UEBER feldspiel&&istXxx() wie die fuenf Requisiten oberhalb, sondern
  // ueber `u.vizWaffe` (gesetzt von stepShowcase() ausschliesslich am aktiven Kampfkunst-/
  // Schuetzenkunst-Performer, s. dortiger Kommentar) — derselbe Vertrag wie beim Mikrofon
  // (u.vizMikro). ANKERPUNKT: SCHACH_HAND wiederverwendet, aus derselben Begruendung wie bei
  // Tennis/Fechten/Mikrofon — ein Kampfkunst-/Schuetzenkunst-Performer steht in Grundstellung,
  // keine Laufpose.
  //
  // HEUTE INERT: kein einziger vollbild-/reiherMech-BAU-Eintrag traegt ein eigenes `waffe`-
  // Feld (nachgesehen, keiner der 65 Vollbild-Kreaturen/Seraph-11 — Bauplan-Daten wurden dafuer
  // NICHT angefasst, s. Auftrag), `u.vizWaffe` bleibt fuer sie also bis auf Weiteres immer
  // `undefined` und dieser Zweig zeichnet nichts. Trotzdem hier geschlossen, statt offen
  // gelassen: Chris' eigene Befunde ("Vorrak — kein Bogen sichtbar", "Terradon — kein
  // Schwert") beschreiben exakt diese Kombination, und ein spaeter ergaenztes `waffe`-Feld
  // (oder eine kuenftige vollbild-/reiherMech-Kreatur mit Waffe) darf nicht denselben Fehler
  // ein zweites Mal reproduzieren.
  const NAHKAMPF_WAFFEN=["schwert","axt","zweihaender","stab"];
  // x/y ist die Hand (aus SCHACH_HAND ueber DISZIPLIN_PROP.kampfkunst.hand), s die Groesse
  // (Z), richtung 0..3 wie blickAus(), phase "engarde"/"ausfall"/"parade" wie bei
  // FECHTEN_PHASEN (unbekannt faellt auf "engarde" zurueck, s. zeichneDegen). Kein eigenes
  // Klingen-Rezept: eine Kampfkunst-Klinge und ein Fechtdegen sind auf Kader-Distanz nicht zu
  // unterscheiden, ein zweites, fast identisches Rezept waere reine Kopie.
  //
  // x/y ist die Hand, s die Groesse (Z), richtung 0..3 wie blickAus(), phase "ruhend"/"schuss"
  // (unbekannt faellt auf "ruhend" zurueck, dasselbe Sicherheitsnetz wie bei jeder anderen
  // Requisite dieser Tabelle). Reine Canvas-Primitiven wie Schlaeger/Degen: ein gebogener
  // Bogenkoerper mit Sehne, die bei "schuss" sichtbar weiter gespannt ist. EIN Rezept fuer
  // ALLE vier Schuetzenkunst-Waffentypen (bogen/pistole/schrotflinte/sturmgewehr) — dieselbe
  // Vereinfachung wie bei der generischen Eiskunstlauf-Kufe im vollbild-Zweig ("Genauigkeit
  // auf Kosten vieler Einzelmessungen waere hier unverhaeltnismaessig"): auf Kader-Distanz
  // zaehlt "haelt eine Fernkampfwaffe", nicht die genaue Silhouette.
  function zeichneShowcaseBogen(ctx,x,y,s,richtung,phase){
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    const spannung=phase==="schuss"?0.40:0.16;
    ctx.save();ctx.translate(x,y);ctx.rotate(0.10*eff);
    ctx.strokeStyle="#6b4a2f"; ctx.lineWidth=Math.max(1,1.6*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.arc(0,0,10*s,Math.PI*0.62,Math.PI*1.38); ctx.stroke();
    const topX=10*s*Math.cos(Math.PI*0.62), topY=10*s*Math.sin(Math.PI*0.62);
    const botX=10*s*Math.cos(Math.PI*1.38), botY=10*s*Math.sin(Math.PI*1.38);
    ctx.strokeStyle="#e8e2d0"; ctx.lineWidth=Math.max(0.5,0.7*s);
    ctx.beginPath(); ctx.moveTo(topX,topY); ctx.lineTo(-spannung*10*s*eff,0); ctx.lineTo(botX,botY); ctx.stroke();
    ctx.restore();
    ctx.fillStyle="#e8e2d0";
    ctx.beginPath();ctx.arc(x,y,Math.max(0.8,1.1*s),0,Math.PI*2);ctx.fill();
  }
  // ================== TIME-TRIAL: STARTNUMMER-WESTE AUF DER BRUST (Ziel 10, Opus-Plan =========
  // 16.09., NACHGEBESSERT nach Review-Fund an PR #952) ==================
  // ERSTER ENTWURF WAR EIN AERO-HELM AM KOPF — per unabhaengiger Review an der VOLLEN
  // 17-koepfigen SQUAD/OPP-Demoliste (nicht nur ein, zwei Beispielfiguren) verworfen: der
  // Kopf-Anker war an `renderProbe("__Sondentest", ...)` gemessen, einer FIKTIVEN, komplett
  // unDEKORIERTEN Referenzfigur, die im echten Kader gar nicht vorkommt. Nachgesehen im
  // BAU-Katalog (`:1165 ff.`): alle 17 Kaderfiguren haben am Kopf bereits etwas — Helm+
  // Hoerner (Draco), Krone+Haar (King Arlen Morgolor, Inefinna), langes Haar (Johanna,
  // Jorund, Lulu, Ralazar the Balanced, Cassandra), Kapuze (Greenkraut) oder sind komplett
  // vollbild/reiherMech (Lava Golem, Krolach, Krag'Zul, Tidesprinter, Seraph-11, je ein
  // eigenes Blatt statt des LPC-Baukastens). Ein zweiter, GROESSERER/kontrastreicherer
  // Kopf-Entwurf haette denselben Fehler nur weniger deutlich wiederholt — jede Requisite AM
  // KOPF konkurriert dort mit etwas, das laut BAU-Katalog schon da ist.
  //
  // DESHALB: WEG VOM KOPF, AUF DIE BRUST — das ist eine der beiden Alternativen, die der
  // Opus-Plan selbst als Ausweichoption nennt ("eine Zeitfahr-Rueckennummer in eigener
  // Farbe", Abschnitt 8 Punkt 2). Per renderProbe-Pixelscan NEU gemessen (dieselbe Methode,
  // diesmal fuer den Torso statt den Kopf): die Torsobreite ist ueber y=35..49 durchgehend
  // 30+ px breit UND UEBER ALLE VIER RICHTUNGEN STABIL (anders als der schmale, stark
  // dekorierte Kopfbereich) — kein BAU-Flag setzt dort eine eigene Dekoration, `ruest`
  // faerbt nur die Grundflaeche ein, auf der eine hell-kontrastierte Weste TROTZDEM aufliegt
  // (dasselbe Prinzip wie das Startnummernband auf dem Arm: es sitzt auf JEDER Armfarbe,
  // weil es nach der Figur gezeichnet wird und selbst die Farbe vorgibt, nicht die Haut/
  // Ruestung durchscheinen laesst).
  //
  // ANKERPUNKT gemessen (window.__arena.renderProbe("__Sondentest","walk",false,dir),
  // Alphakontur y=28..52 abgesucht): bei y=41 (Torso-Mitte, deutlich unter der Schulterzeile
  // y=32 aus dem TAKESHI_HAND-Befund und deutlich ueber der Hand-/Huefthoehe y=49-50) ist der
  // Torso in JEDER Richtung mindestens 21px breit. x variiert leicht mit der Blickrichtung
  // (der Torso dreht sich im Profil sichtbar), im Gegensatz zum praktisch fixen Kopf-x.
  // Reihenfolge wie blickAus(): 0 hinten, 1 links, 2 vorn, 3 rechts.
  const ZF_BRUST=[
    {x:32,y:41}, // hinten
    {x:34,y:41}, // links
    {x:32,y:41}, // vorn
    {x:30,y:41}, // rechts — der einzige praktisch erreichte Fall auf der geraden Bahn (kein
                 // `route:true`, s. vorheriger Kommentar an dieser Stelle vor der Ueberarbeitung)
  ];
  // Drei Auspraegungen, weiterhin gesteuert von `u.vizNeigung` (PR #948) — dieselbe Kopplung
  // wie beim verworfenen Helm-Entwurf, jetzt als leichte Vor-/Rueckneigung der ganzen Weste
  // statt eines Helmkeils.
  const ZF_BRUST_PHASEN={
    steigung:{neigung:-0.06},
    abfahrt: {neigung:0.10},
    ebene:   {neigung:0.02},
  };
  // x/y ist die Brustmitte (aus ZF_BRUST), s die Groesse (Z), richtung 0..3 wie blickAus(),
  // phase einer der drei ZF_BRUST_PHASEN-Schluessel (unbekannt faellt auf "ebene" zurueck,
  // dasselbe Sicherheitsnetz wie bei den anderen acht Requisiten). Reine Canvas-Primitiven:
  // eine helle, rechteckige Weste mit diagonalem Rennstreifen (Motorsport-Zeitfahr-Optik)
  // und einer angedeuteten Ziffer — bewusst GROSS und FLAECHIG statt filigran, damit sie auf
  // JEDER Ruestungs-/Hautfarbe als eigener Farbfleck lesbar bleibt, unabhaengig davon, was
  // am Kopf ueber ihr passiert. Das Erkennungsmerkmal, das kein anderer Bahn-Laeufer traegt
  // (Startnummernband am Arm=Takeshi, Stab=Staffel, Weste auf der Brust=Time-Trial).
  function zeichneZeitfahrWeste(ctx,x,y,s,richtung,phase){
    const p=ZF_BRUST_PHASEN[phase]||ZF_BRUST_PHASEN.ebene;
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    ctx.save(); ctx.translate(x,y); ctx.rotate(p.neigung*eff);
    // Grundflaeche: kraeftiges Magenta/Pink — NICHT das zuerst gewaehlte Gelb (Review-
    // Nachbesserung, zweite Runde): `RUEST_TON.gold` faerbt Ruestungen bereits in
    // "#D19B2E"/"#F0C858" (`:887 ff.`), praktisch demselben Ton wie das erste Gelb — bei
    // King Arlen Morgolor UND Inefinna (beide `ruestTon:"gold"`) waere die Weste gegen die
    // eigene Ruestungsfarbe verschwunden, GENAU der Fehler, den dieser Auftrag beheben soll,
    // nur an anderer Stelle wiederholt. Kein Farbton im BAU-Katalog (gold/bronze/dunkel,
    // die drei `RUEST_TON`-Rampen, dazu alle `vollbildFarbe`- und Hautfarbwerte) liegt nahe
    // an Magenta — nachgesehen, nicht angenommen (s. Kommentar bei ZF_BRUST fuer den
    // Diff-Beleg gegen alle 17 SQUAD/OPP-Figuren).
    ctx.fillStyle="#ff2f92"; ctx.strokeStyle="rgba(20,16,4,.7)"; ctx.lineWidth=Math.max(0.7,0.8*s);
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-5.2*s,-5.6*s,10.4*s,11.2*s,1.6*s); else ctx.rect(-5.2*s,-5.6*s,10.4*s,11.2*s);
    ctx.fill(); ctx.stroke();
    // Diagonaler Rennstreifen quer ueber die Weste — Motorsport-Zeitfahr-Optik, zweiter
    // Kontrastanker neben der Grundfarbe.
    ctx.strokeStyle="#1f2a3a"; ctx.lineWidth=Math.max(1,2.2*s); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(-4.4*s,-4.4*s); ctx.lineTo(4.4*s,4.4*s); ctx.stroke();
    // Ziffer (angedeutet als kurzer heller Balken statt echter Glyphe, wie die schmale
    // Bespannungs-Andeutung beim Tennisschlaeger) — signalisiert "Startnummer", ohne eine
    // echte Zifferngrafik zu brauchen.
    ctx.fillStyle="rgba(20,16,4,.85)";
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-1.6*s,-2.4*s,3.2*s,4.8*s,0.8*s); else ctx.rect(-1.6*s,-2.4*s,3.2*s,4.8*s);
    ctx.fill();
    ctx.restore();
  }
  // ================== SPURT: SPIKES AM FUSS (Ziel 11, Opus-Plan 16.09.) ==================
  // Zehnter Eintrag. Fuss-Anker statt Hand — ein Huerdenlaeufer traegt nichts in der Hand,
  // s. Kommentar bei FUSS_EISKUNSTLAUF/DISZIPLIN_PROP.eiskunstlauf ("fuss" statt "hand" ist
  // ein frei benennbares Feld, kein Umbau des Vertrags). SPURT_FUSS=FUSS_EISKUNSTLAUF
  // WIEDERVERWENDET, NICHT NEU VERMESSEN — dieselbe Wiederverwendung wie STAFFEL_HAND=
  // HOCKEY_HAND oben, hier sogar exakter: FUSS_EISKUNSTLAUF ist laut eigenem Kommentar am
  // GENERISCHEN `body_walk`/`bodyw_walk`-Sprite gemessen (nicht an einem Eiskunstlauf-
  // eigenen Blatt) — demselben Blatt, das jeder Bahn-Laeufer (Spurt eingeschlossen) fuer
  // seinen Laufzyklus benutzt. Eine zweite, eigene Fuss-Geometrie fuer Spurt zu vermessen
  // waere dieselbe Zahl noch einmal erhoben.
  const SPURT_FUSS=FUSS_EISKUNSTLAUF;
  // Zwei Auspraegungen statt der drei bei ZF_BRUST — ein Huerdenlauf kennt keine Steigung/
  // Abfahrt, nur "laufen" und "ueber der Huerde" (s. `u.vizHuerde`/parcHop-Aufrufstelle
  // unten): `hoehe` hebt den Spike-Ansatz waehrend des Sprungs sichtbar an, `kippe` neigt
  // die Sohle nach vorn wie ein Fuss im Absprung.
  const SPIKES_PHASEN={
    laufen: {hoehe:0, kippe:0.05},
    huerde: {hoehe:2.4, kippe:0.35},
  };
  // x/y ist der Fuss (aus SPURT_FUSS), s die Groesse (Z), richtung 0..3 wie blickAus(),
  // phase "laufen"/"huerde" (unbekannt faellt auf "laufen" zurueck, dasselbe Sicherheitsnetz
  // wie bei den anderen neun Requisiten). Reine Canvas-Primitiven wie zeichneKufe daneben:
  // eine kurze, helle Spikes-Sohle mit angedeuteten Zacken statt eines zweiten Sprite-Blatts.
  function zeichneSpikes(ctx,x,y,s,richtung,phase){
    const p=SPIKES_PHASEN[phase]||SPIKES_PHASEN.laufen;
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    const fy=y-p.hoehe*s;
    ctx.save(); ctx.translate(x,fy); ctx.rotate(p.kippe*eff);
    // Sohle: kurzer heller Balken unter dem Fuss.
    ctx.fillStyle="#e8e2d0"; ctx.strokeStyle="rgba(20,16,4,.55)"; ctx.lineWidth=Math.max(0.5,0.6*s);
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(-3.6*s,-0.9*s,7.2*s,1.8*s,0.8*s); else ctx.rect(-3.6*s,-0.9*s,7.2*s,1.8*s);
    ctx.fill(); ctx.stroke();
    // Zacken: drei kurze dunkle Dreiecke unter der Sohle, das Spikes-Erkennungsmerkmal.
    ctx.fillStyle="#2b2f3a";
    for(const dx of [-2.2,0,2.2]){
      ctx.beginPath();
      ctx.moveTo((dx-0.6)*s,0.8*s); ctx.lineTo((dx+0.6)*s,0.8*s); ctx.lineTo(dx*s,1.8*s);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // ================== SHOWCASE: MIKROFON AN DER HAND (Gesang, Talentshow-Konzept 17.09., ====
  // PR S2 Abschnitt 5, Punkt 1) ==================
  // Elfter Eintrag, dieselbe Bauart wie Schlaeger/Schachuhr/Degen oben. Showcase hatte bis
  // PR S1 keine eigene Requisite -- DISZIPLIN_WAFFE.showcase ist bewusst null (Konzept
  // Abschnitt 1.2), ein Mikrofon ist keine "Waffe" und braucht deshalb einen eigenen
  // DISZIPLIN_PROP-Eintrag statt einer Kosmetikwaffen-Freigabe.
  //
  // ANKERPUNKT: SCHACH_HAND WIEDERVERWENDET -- DRITTE Wiederverwendung nach TENNIS_HAND/
  // FECHTEN_HAND (s. dortige Kommentare), aus derselben Begruendung: ein Saenger/Redner ist
  // ein STEHENDER Koerper in Grundstellung, keine Laufpose, derselbe Standardkoerper-
  // Ankerpunkt wie Schachuhr/Schlaeger/Degen. Kein Pixelscan noetig (Konzept Abschnitt 5,
  // PR-S2-Punkt 1).
  const MIKRO_HAND=SCHACH_HAND;
  // Zwei Phasen wie Schachuhr/Schlaeger -- "ruhend" (Mikrofon locker gehalten) und "canto"
  // (waehrend u.lunge>0, angehoben zum Mund, wie mitten in der Zeile).
  const MIKRO_PHASEN={
    ruhend:{winkel:0.15,hoehe:0},
    canto: {winkel:-0.30,hoehe:-2},
  };
  // x/y ist die Hand (MIKRO_HAND), s die Groesse (Z), richtung 0..3 wie blickAus() (0
  // hinten, 1 links, 2 vorn, 3 rechts), phase "ruhend"/"canto" (unbekannt faellt auf
  // "ruhend" zurueck, dasselbe Sicherheitsnetz wie bei jeder anderen Requisite dieser
  // Tabelle). Reine Canvas-Primitiven: kurzer dunkler Griff, heller Mikrofonkopf mit
  // angedeutetem Gitter.
  function zeichneMikrofon(ctx,x,y,s,richtung,phase){
    const p=MIKRO_PHASEN[phase]||MIKRO_PHASEN.ruhend;
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    const griffY=y+p.hoehe*s, kopfY=griffY-10*s;
    ctx.strokeStyle="#2c2620"; ctx.lineWidth=Math.max(1,2*s); ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(x,griffY);ctx.lineTo(x,kopfY);ctx.stroke();
    ctx.save();ctx.translate(x,kopfY);ctx.rotate(p.winkel*eff);
    ctx.fillStyle="#e8e2d0";ctx.strokeStyle="#8a8578";ctx.lineWidth=Math.max(0.6,0.8*s);
    ctx.beginPath();ctx.arc(0,-2.6*s,2.6*s,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle="rgba(60,56,48,.55)";ctx.lineWidth=Math.max(0.4,0.5*s);
    ctx.beginPath();ctx.moveTo(-1.6*s,-3.6*s);ctx.lineTo(1.6*s,-1.6*s);
    ctx.moveTo(-1.6*s,-1.6*s);ctx.lineTo(1.6*s,-3.6*s);ctx.stroke();
    ctx.restore();
    ctx.fillStyle="#e8e2d0";
    ctx.beginPath();ctx.arc(x,y,Math.max(0.7,1*s),0,Math.PI*2);ctx.fill();
  }

  // ================== I-SPY: DIE LUPE AN DER HAND (PR 3, Konzept 5.3) ==================
  // docs/design/i-spy-schatzsuche-konzept-21-09.md Abschnitt 5.3: "Ring + Griff, Glas mit
  // Schimmer, nur am Teilnehmer in Phase `suchen`". Vierte Wiederverwendung von SCHACH_HAND
  // nach TENNIS_HAND/FECHTEN_HAND/MIKRO_HAND (s. dortige Kommentare, alle wortgleich
  // SCHACH_HAND) -- ein Detektiv, der eine Truhe untersucht, ist derselbe STEHENDE Koerper
  // in Grundstellung wie Schachspieler/Redner, keine Laufpose, kein eigener Pixelscan noetig.
  const LUPE_HAND=SCHACH_HAND;
  // Zwei Phasen wie Schachuhr/Mikrofon -- "ruhend" (Lupe locker an der Hand, ausserhalb der
  // `suchen`-Phase nie gezeichnet, s. Aufrufstelle) und "suchen" (angehoben vors Gesicht,
  // pulsierendes Glas). `winkel` kippt die Lupe zur Blickrichtung wie MIKRO_PHASEN.winkel.
  const LUPE_PHASEN={
    ruhend: {winkel:0.20, hoehe:0},
    suchen: {winkel:-0.45,hoehe:-5},
  };
  // HEISS/KALT ALS FUNDSTUFE, NICHT ALS ERFUNDENE NAEHE (I4, Broadcast-Optik-Recherche
  // 27.09., Abschnitt 4/I4): "die Mechanik kennt keine Naehe zur Loesung" -- eine echte
  // heiss/kalt-Anzeige waere Theater (derselbe Fehler wie I0). Was ehrlich geht: die Farbe
  // der FUNDSTUFE, die der Spuersinn dieses Zuges tatsaechlich gesehen hat (`r.stufe`,
  // stepSchatzsuche() liest das bereits unveraendert in `u.vizIspyStufe`, s. dort) -- kalt
  // (blau) fuer eine Notiz, warm (orange) fuer eine Akte, heiss (rot, mit zusaetzlichem
  // Gluehen) fuer einen Tresor. Reine Farbwahl auf einem bereits gelesenen Feld, keine neue
  // Formel, kein rr().
  const LUPE_HITZE_GLAS={1:"rgba(200,225,255,.28)",2:"rgba(255,196,130,.32)",3:"rgba(255,120,90,.40)"};
  const LUPE_HITZE_RAND={1:"#e8e2d0",2:"#f2d29a",3:"#ffb199"};
  // x/y ist die Hand (LUPE_HAND), s die Groesse (Z), richtung 0..3 wie blickAus(), phase
  // "ruhend"/"suchen" (unbekannt faellt auf "ruhend" zurueck, dasselbe Sicherheitsnetz wie
  // jede andere Requisite dieser Tabelle). `stufe` (1/2/3, optional -- jede andere
  // DISZIPLIN_PROP.zeichne-Funktion hat dieses siebte Argument nicht und ignoriert es
  // einfach, JS-ueblich) faerbt das Glas nach I4 oben. Das Glas pulsiert im Takt von
  // `buehneT` (rein praesentational, kein rr()) -- Griff + Ring + ein heller Schimmerbogen,
  // reine Canvas-Primitiven wie zeichneMikrofon direkt oberhalb.
  function zeichneLupe(ctx,x,y,s,richtung,phase,stufe){
    const p=LUPE_PHASEN[phase]||LUPE_PHASEN.ruhend;
    const blick=richtung===3?1:richtung===1?-1:0;
    const eff=blick||1;
    const griffY=y+p.hoehe*s;
    const puls=phase==="suchen"?1+0.08*Math.sin(buehneT*8):1;
    ctx.save();ctx.translate(x,griffY);ctx.rotate(p.winkel*eff);
    ctx.strokeStyle="#6b4a2e";ctx.lineWidth=Math.max(1,1.6*s);ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(7*s,7*s);ctx.stroke();
    ctx.save();ctx.translate(7*s,7*s);ctx.scale(puls,puls);
    // TRESOR-GLUEHEN (Stufe 3): ein weicher Schein HINTER dem Glas, bevor das Glas selbst
    // gezeichnet wird -- "diese Figur hat den Tresor gesehen" (I4).
    if(stufe===3){
      const glut=ctx.createRadialGradient(0,0,1,0,0,7*s);
      glut.addColorStop(0,"rgba(255,110,60,.55)"); glut.addColorStop(1,"rgba(255,110,60,0)");
      ctx.fillStyle=glut; ctx.beginPath(); ctx.arc(0,0,7*s,0,Math.PI*2); ctx.fill();
    }
    ctx.fillStyle=LUPE_HITZE_GLAS[stufe]||LUPE_HITZE_GLAS[1];
    ctx.strokeStyle=LUPE_HITZE_RAND[stufe]||LUPE_HITZE_RAND[1];
    ctx.lineWidth=Math.max(0.8,1.2*s);
    ctx.beginPath();ctx.arc(0,0,4.6*s,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle="rgba(255,255,255,.55)";ctx.lineWidth=Math.max(0.5,0.7*s);
    ctx.beginPath();ctx.arc(-1.2*s,-1.2*s,1.6*s,Math.PI*1.1,Math.PI*1.7);ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
  const DISZIPLIN_PROP={
    gewichtheben:{ hand:HEBEN_HAND,   phasen:HEBEN_PHASEN,  zeichne:zeichneHantel },
    takeshi:     { hand:TAKESHI_HAND, phasen:TAKESHI_PHASEN,zeichne:zeichneStartnummer },
    hockey:      { hand:HOCKEY_HAND,  phasen:HOCKEY_PHASEN, zeichne:zeichneHockeyschlaeger },
    staffel:     { hand:STAFFEL_HAND, phasen:null,          zeichne:zeichneStab },
    // ELFTER EINTRAG (PR S2, Talentshow-Konzept 17.09., Abschnitt 5 Punkt 1): das Mikrofon,
    // s. MIKRO_HAND/MIKRO_PHASEN/zeichneMikrofon oben. Aufrufstelle in zeichneSprite() unten,
    // gegated auf u.vizMikro statt feldspiel&&istXxx() -- Showcase zeichnet die Requisite nur
    // am AKTIVEN Gesang-Performer, nicht an allen Buehnen-Teilnehmern gleichzeitig.
    showcase:    { hand:MIKRO_HAND,   phasen:MIKRO_PHASEN,  zeichne:zeichneMikrofon },
    // DRITTER EINTRAG (Ziel 5, Opus-Plan 09-10 Abschnitt 5.1, A3 20->25, 12.09.): die
    // Schachuhr, s. SCHACH_HAND/SCHACH_UHR_PHASEN/zeichneSchachuhr oben. Aufrufstelle wie
    // bei den zwei bestehenden Eintraegen, s. istSchach()-Block unten bei zeichneSprite.
    "speed-schach":{ hand:SCHACH_HAND, phasen:SCHACH_UHR_PHASEN, zeichne:zeichneSchachuhr },
    eiskunstlauf:{ fuss:FUSS_EISKUNSTLAUF, phasen:KUFE_PHASEN, zeichne:zeichneKufe },
    tennis:      { hand:TENNIS_HAND, phasen:TENNIS_PHASEN, zeichne:zeichneSchlaeger },
    fechten:     { hand:FECHTEN_HAND, phasen:FECHTEN_PHASEN, zeichne:zeichneDegen },
    // NEUNTER EINTRAG (Ziel 10, Opus-Plan Top-Zehn-ueber-90 16.09. Abschnitt 5.1,
    // NACHGEBESSERT nach Review an PR #952 — Kopf-Entwurf gegen die volle Kaderliste
    // verworfen, s. Kommentar bei ZF_BRUST oben): die Startnummer-Weste,
    // s. ZF_BRUST/ZF_BRUST_PHASEN/zeichneZeitfahrWeste oben. Aufrufstelle in
    // zeichneSpurt(), neben dem Startnummernband, gegated auf `BA().zeitfahren`.
    "time-trial":{ brust:ZF_BRUST, phasen:ZF_BRUST_PHASEN, zeichne:zeichneZeitfahrWeste },
    // ZEHNTER EINTRAG (Ziel 11, Opus-Plan Top-Zehn-ueber-90 16.09. Abschnitt 5.2): die
    // Spikes, s. SPURT_FUSS/SPIKES_PHASEN/zeichneSpikes oben. Aufrufstelle in
    // zeichneSpurt(), gegated auf `BA().spurt`.
    spurt:       { fuss:SPURT_FUSS, phasen:SPIKES_PHASEN, zeichne:zeichneSpikes },
    // ZWOELFTER/DREIZEHNTER EINTRAG (A0.1, 19.09.): Kampfkunst-/Schuetzenkunst-Waffe fuer
    // reiherMech/vollbild, s. Kommentar bei NAHKAMPF_WAFFEN/zeichneShowcaseBogen oben. Anders
    // als die elf Eintraege oberhalb wird diese Tabelle NICHT vom Standardkoerper-Zeichenpfad
    // gelesen (der hat sein eigenes, sprite-basiertes Waffen-Overlay, s. Kommentar an der
    // Aufrufstelle in zeichneSprite) -- nur die beiden fruehen Zweige.
    kampfkunst:     { hand:SCHACH_HAND, phasen:FECHTEN_PHASEN, zeichne:zeichneDegen },
    schuetzenkunst: { hand:SCHACH_HAND, phasen:null,           zeichne:zeichneShowcaseBogen },
    // VIERZEHNTER EINTRAG (PR 3, I-Spy-Buehnenbild/-Bewegung, 21.09.): die Lupe, s.
    // LUPE_HAND/LUPE_PHASEN/zeichneLupe oben. Aufrufstelle wie bei den elf fruehen
    // Eintraegen (istIspy()-Block unten bei zeichneSprite), zusaetzlich auf
    // u.vizPhase==="suchen" gegated -- anders als Schachuhr/Schlaeger/Degen (die ganze
    // Auftrittsdauer sichtbar) traegt ein Detektiv die Lupe nur, WAEHREND er sucht.
    "i-spy":     { hand:LUPE_HAND,   phasen:LUPE_PHASEN,  zeichne:zeichneLupe },
  };
  // VERLETZUNGS-MARKE (29.11., docs/design/verletzung-transparenz-28-11.md). Chris: „verletzungen müssen sich ingame in der sim
  // auch auswirken … und sichtbar sein mit hinweis“. Wer sich an diesem Spieltag verletzt, tritt mit 50 % seiner Eignung an (das
  // traegt schon der Kader, buildArenaTeam); hier bekommt seine Figur in JEDER Disziplin dieselbe Marke ueber dem Kopf: das
  // vorhandene Verletzungs-Symbol (/sprites/icons/postfach/verletzung.png, keine neue Animation), ohne Bild ein rotes Kreuz. Die
  // Namen kommen aus dem Umschlag (`__olyArenaKader.meta.verletzt`, nur wenn die Einsatzliste steht). REINE ANZEIGE: liest nur u.n,
  // u.down und u.groesse, aendert kein Spielerobjekt; ohne Liste (Messlaeufe, Mockup) wird nichts gezeichnet.
  let verletztNamenSet=null, verletztBild=null;
  function verletztNamen(){
    if(verletztNamenSet)return verletztNamenSet;
    const k=(typeof window!=="undefined"&&window.__olyArenaKader)||null;
    const liste=(k&&k.meta&&Array.isArray(k.meta.verletzt))?k.meta.verletzt:[];
    verletztNamenSet=new Set(liste.map(String));
    return verletztNamenSet;
  }
  // VERLETZUNG ALS MOMENT (23.12., Regel `verletzungsMoment`, lib/verletzung/verletzungs-moment.ts), GEMEINSAM FUER ALLE DISZIPLINEN: der Kader traegt je Disziplin einen Plan
  // `p.vm[disziplin]={ab (Anteil 0..1), faktor (0,5 | 0), name, schwere, ursache}`; vor dem Moment volle Staerke. Ohne Plan rechnet jede Disziplin Zeichen fuer Zeichen wie vorher.
  let vmMarkeSpaeter=false;   // Zeitfahren: die Marke wird erst nach der Szene und aufrecht gezeichnet (64-09)
  const momentVerletzt=new Set();   // Namen, die IM BILD schon verletzt sind (Marke ueber dem Kopf, auch am Liegenden); nur Anzeige, beim Start eines Abspielens geleert
  // SZENE AM BODEN (nur Anzeige): Figur -> {ab (Spielzeit t), richtung (+1|-1: faellt nach rechts bzw. links)}. Kein neues Bild: die vorhandene Pose kippt um den Fuss,
  // haelt sich kurz (leichtes Wiegen) und steht wieder auf. Ausgeschiedene liegen ohnehin (u.down), sie brauchen das nicht.
  const vmLiegt=new WeakMap();
  const VM_POSE=Object.freeze({knick:0.25, fall:0.5, aufAb:1.8, ende:2.2, winkel:1.35});
  function vmSturzPose(L){ return vmPoseAlter(t-L.ab); }
  // Dieselbe Pose fuer Buehnen mit eigener Uhr (Mini-DM, Heben, Breaking, Staffel): `a` = Sekunden seit dem Moment.
  function vmPoseAlter(a){
    const P=VM_POSE; if(!(a>=0&&a<P.ende))return null;
    if(a<P.knick){ const q=a/P.knick; return {winkel:0.2*q, hoehe:1-0.2*q}; }
    if(a<P.fall){ const q=(a-P.knick)/(P.fall-P.knick); return {winkel:0.2+(P.winkel-0.2)*q, hoehe:0.8+0.2*q}; }
    if(a<P.aufAb)return {winkel:P.winkel+0.05*Math.sin(a*9), hoehe:1};
    const q=(a-P.aufAb)/(P.ende-P.aufAb); return {winkel:P.winkel*(1-q), hoehe:1-0.2*Math.sin(Math.PI*q)};
  }
  // Eintrag der Nachlese `r.verletzungen` (App: `arenaVorfaelleAusProtokoll`), Namen statt IDs.
  function vmVorfall(n,von,art,takt,anteil,plan,abstandM){
    return {n, von:von||null, art, takt, anteil:+(+anteil).toFixed(3), name:plan.name, schwere:plan.schwere||null, raus:plan.faktor<=0, abstandM:abstandM==null?null:+(+abstandM).toFixed(2)};
  }
  function verletzungsPlan(p,dId){
    const v=p&&p.vm&&p.vm[dId];
    return v&&typeof v.ab==="number"&&typeof v.faktor==="number"?v:null;
  }
  // Der Spieler mit dem Abzug: Eignung (`d`) und Attribute (`a`) mal `faktor`, dieselbe Rundung wie `scaleArenaPlayerByMultiplier` in der App.
  function verletzungsSchwaechen(p,faktor){
    const sk=(w)=>typeof w==="number"?Math.round(Math.max(0,Math.min(100,w*faktor))*100)/100:w;
    const m=(o)=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[k,sk(v)]));
    return {...p, d:m(p.d), a:m(p.a)};
  }
  // Der eine Satz zum Moment (Ticker und Banner). `art`: ausschaltung|treffer|falle|sturz|unfall|abschuss|angeschlagen; `von`: Name des Verursachers oder null.
  function verletzungsSatz(wer,von,art,diagnose,raus){
    const d=diagnose?diagnose:"Verletzung";
    const wie=art==="angeschlagen"?"geht angeschlagen an den Start"
      :art==="falle"?(von?"wird von "+von+" in die Stachelfalle gestoßen":"tritt in die Stachelfalle")
      :art==="rausschub"?"wird von "+von+" von der Strecke geschoben"
      :von?"verletzt sich im Zweikampf mit "+von
      :"verletzt sich ohne Fremdeinwirkung";
    const folge=raus?"Ausgeschieden.":art==="angeschlagen"?"Nur mit halber Kraft.":"Weiter mit halber Kraft.";
    return wer+" "+wie+": "+d+". "+folge;
  }
