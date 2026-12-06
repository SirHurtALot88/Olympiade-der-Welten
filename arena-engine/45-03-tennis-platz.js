  // ================== T-B1 -- TENNISPLATZ (Broadcast-Optik-Dokument 27-09, Abschnitt 4,
  // Prioritaet 1) ==================
  // "Die Nahansicht stellt die Spieler oben/unten -- genau die Hauptkamera-Perspektive jeder
  // Uebertragung. Ein Platz in Trapez-Perspektive dazwischen [...] Ohne diesen Schritt lesen
  // sich alle anderen Tennis-Vorschlaege nicht." Reine Kulisse -- liest nichts aus
  // TEILNEHMER, schreibt nichts, ruft nie rr() auf; dasselbe Wechsel-Fall-Bookkeeping wie
  // bodenShowcase()/bodenWettessen() daneben, falls wir GERADE von einer
  // Publikums-Loop-Buehne kommen. Belag fest Hartplatz blau (offene Frage 3 im Dokument,
  // Voreinstellung Chris: "fest Hartplatz blau; Belag bleibt reine Optik").
  // T-B3 -- GEMEINSAME PLATZ-GEOMETRIE (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b im Fable-
  // Konzept, docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 5.8): bodenTennis()
  // hielt topY/botY/netY/breiteBei()/einzugAussen bisher NUR lokal -- die Ballwechsel-Logik
  // (stepTennis()/zeichneTennis()) kannte den Platz selbst gar nicht und liess den Ball
  // deshalb immer entlang der EINEN festen Linie zwischen den beiden Spielerpunkten fliegen,
  // nie zu einer Ecke, nie wirklich ins Aus -- genau Chris' Befund ("die bälle sollen nicht
  // immer in die mitte fliegen ... auch mal ins aus"). Eine Quelle fuer die Linien wie
  // kuerFlaeche()/RINK() bei den anderen Baeuden, damit Zeichnung und Ballphysik nie
  // auseinanderlaufen.
  function tennisPlatzGeometrie(){
    // topY/botY liegen knapp ausserhalb der Spieler-Positionen aus zeichneTennis()
    // (fyOben=H*0.23/fyUnten=H*0.56), damit beide Kontrahenten sichtbar INNERHALB des
    // Platzes stehen.
    const topY=H*0.17, botY=H*0.615, netY=(topY+botY)/2;
    const topHalfAus=W*0.145, botHalfAus=W*0.30;
    const breiteBei=(y)=>topHalfAus+(botHalfAus-topHalfAus)*(y-topY)/(botY-topY);
    return {topY,botY,netY,breiteBei,einzugAussen:0.86}; // einzugAussen: Einzel-Seitenlinie als Anteil der Aussenlinie (Doppelgasse)
  }
  function bodenTennis(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }

    // TRAPEZ-PERSPEKTIVE: schmal oben (fern), breit unten (nah) -- dieselbe Kamera-Logik wie
    // eine echte Grundlinien-Uebertragung. Linien jetzt aus tennisPlatzGeometrie() (s.
    // Kommentar dort), nicht mehr lokal dupliziert.
    const {topY,botY,netY,breiteBei,einzugAussen}=tennisPlatzGeometrie();

    // KULISSE (Kulissen-Integration 07.11., s. kulisseZeichnen und scripts/baue-kulisse-
    // buehnen.py): Tribuene und Belag der PixelLab-Szene (Rasen, Sand, Hartplatz). Der Belag
    // liegt in der Kulisse schon genau im Trapez von tennisPlatzGeometrie() -- deshalb faellt
    // hier nur die gemalte Grundflaeche weg; Linien und Netz zeichnet der Motor weiter selbst.
    if(!kulisseZeichnen()){
    // GRUNDFLAECHE: dunkler Umraum -- der Platz selbst (unten) traegt schon genug Farbe,
    // anders als bodenBuehne()s neutrales violettes Podest braucht es hier keinen eigenen
    // Scheinwerferkegel-Akzent.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#141826"); g.addColorStop(1,"#0a0c14");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    // Gruener Auslauf, dann blauer Hartplatz obendrauf (US-Open-Palette).
    ctx.fillStyle="#1c5c3a";
    ctx.beginPath();
    ctx.moveTo(W/2-breiteBei(topY)*1.4,topY-30); ctx.lineTo(W/2+breiteBei(topY)*1.4,topY-30);
    ctx.lineTo(W/2+breiteBei(botY)*1.35,botY+34); ctx.lineTo(W/2-breiteBei(botY)*1.35,botY+34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle="#2a5f8f";
    ctx.beginPath();
    ctx.moveTo(W/2-breiteBei(topY),topY); ctx.lineTo(W/2+breiteBei(topY),topY);
    ctx.lineTo(W/2+breiteBei(botY),botY); ctx.lineTo(W/2-breiteBei(botY),botY);
    ctx.closePath(); ctx.fill();
    }

    // WEISSE LINIEN: Aussenlinie (Doppel), Einzel-Seitenlinien, Aufschlaglinien,
    // Mittelaufschlaglinie -- keine erfundene Form, das Standard-Tennisplatzbild.
    const linie=(x0,y0,x1,y1)=>{ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();};
    ctx.strokeStyle="rgba(255,255,255,.92)"; ctx.lineWidth=2;
    linie(W/2-breiteBei(topY),topY,W/2+breiteBei(topY),topY);
    linie(W/2-breiteBei(botY),botY,W/2+breiteBei(botY),botY);
    linie(W/2-breiteBei(topY),topY,W/2-breiteBei(botY),botY);
    linie(W/2+breiteBei(topY),topY,W/2+breiteBei(botY),botY);
    ctx.lineWidth=1.6;
    linie(W/2-breiteBei(topY)*einzugAussen,topY,W/2-breiteBei(botY)*einzugAussen,botY);
    linie(W/2+breiteBei(topY)*einzugAussen,topY,W/2+breiteBei(botY)*einzugAussen,botY);
    const aufTopY=netY-(netY-topY)*0.62, aufBotY=netY+(botY-netY)*0.62;
    linie(W/2-breiteBei(aufTopY)*einzugAussen,aufTopY,W/2+breiteBei(aufTopY)*einzugAussen,aufTopY);
    linie(W/2-breiteBei(aufBotY)*einzugAussen,aufBotY,W/2+breiteBei(aufBotY)*einzugAussen,aufBotY);
    linie(W/2,aufTopY,W/2,aufBotY);

    // NETZ: dunkles Band mit heller Bandkante auf halber Hoehe, Pfosten an beiden Enden.
    ctx.fillStyle="rgba(20,24,32,.85)";
    ctx.fillRect(W/2-breiteBei(netY)*1.08,netY-5,breiteBei(netY)*2.16,10);
    ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=1.6;
    linie(W/2-breiteBei(netY)*1.08,netY-5,W/2+breiteBei(netY)*1.08,netY-5);
    ctx.fillStyle="#e8e2d0";
    ctx.fillRect(W/2-breiteBei(netY)*1.1-3,netY-9,6,18);
    ctx.fillRect(W/2+breiteBei(netY)*1.1-3,netY-9,6,18);
  }
