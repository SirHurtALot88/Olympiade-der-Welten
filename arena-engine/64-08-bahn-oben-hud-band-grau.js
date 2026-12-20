  // SEITENRAND BAHN (06.12., docs/design/bahn-seitenrand-06-12.md): die Spielerkarten der App liegen links/rechts ueber der Leinwand (Host: __arena.seitenRand).
  // Die Bahnflaeche beginnt darum nicht bei H*0.14, sondern unter der Kartenunterkante plus 16 (Platz fuer die Stationsetiketten bei oben-13; hoechstens H*0.34, damit genug Bahnhoehe bleibt).
  // Ohne Karten (0/0, Pod, Motor, Tests) bleibt es H*0.14. Reine Anzeige: bahnY() und die Bodenzeichner lesen dieselbe Zahl, kein rr(), kein Laeufer-Feld.
  // SPURT-KOPFLUFT (20.12., Sichtung: der Laeufer der obersten Bahn stand mit Kopf und Namen unter den Spielerkarten, Kamera/Sturz
  // schnitt ihn ab): mit Karten (u>0) rutscht die Bahnflaeche im Spurt um 22 px nach unten, so dass Figur und Etiketten der obersten
  // Bahn unter der Kartenunterkante stehen. Nur Spurt, nur mit Karten (Pod/Motor/Tests bleiben bit-gleich), reine Anzeige.
  const SPURT_KOPFLUFT=22;
  function bahnOben(){
    const norm=H*0.14, ul=SEITEN_RAND_L>0?SEITEN_UNTEN_L:0, ur=SEITEN_RAND_R>0?SEITEN_UNTEN_R:0, u=Math.max(ul,ur);
    const luft=(u>0&&disc==="spurt")?SPURT_KOPFLUFT:0;
    return u>0?Math.max(norm,Math.min(H*0.34+luft,u+16+luft)):norm;
  }
  const bahnY=(b)=>{const oben=bahnOben(),unten=H*0.94;return oben+(unten-oben)*((b+0.5)/BAHNEN_N());};

  // OBERES BAND FREIHALTEN (QA 16.11., Fix-Paket C): der Spiel-Anzeige-Balken (#bbug, HTML-Overlay
  // bei top:8px) liegt immer ueber der Leinwand und ist in CSS-Pixeln fest hoch, die Leinwand aber
  // skaliert -- seine Unterkante in Leinwand-Pixeln haengt also an der Darstellungsbreite
  // (~69px bei 938px breiter Leinwand, mehr bei schmalerer). Wer Etiketten/Tafeln oben auf der
  // Leinwand zeichnet, legt sie UNTER diese Linie. Gemessen wird hoechstens alle 0,5 s (kein
  // Layout-Zwang je Frame), Rueckfall 75 (= Messwert bei 938px) ohne DOM/Bug. Reine Anzeige:
  // liest nur Boxmasse, schreibt nichts, kein rr().
  const hudBandCache={};
  function hudBoxUnten(id,rueckfall){
    const e=hudBandCache[id]||(hudBandCache[id]={v:rueckfall,t:-1e9});
    const jetzt=(typeof performance!=="undefined"&&performance.now)?performance.now():0;
    if(jetzt-e.t<500)return e.v;
    e.t=jetzt;
    try{
      const el=document.getElementById(id), cv=ctx.canvas;
      if(el&&!el.hidden&&cv){
        const r=el.getBoundingClientRect(), c=cv.getBoundingClientRect();
        if(c.height>0&&r.height>0)e.v=Math.max(rueckfall*0.8,Math.min(H*0.3,Math.ceil((r.bottom-c.top)*(cv.height/c.height))+6));
      }
    }catch(err){}
    return e.v;
  }
  // Unterkante des ganzen Balkens (Team-Kaesten links/rechts + Uhr in der Mitte) ...
  const hudBandUnten=()=>hudBoxUnten("bbug",75);
  // ... und nur des mittleren Kastens (Stand/Uhr, bei Battlefield mit KP-Zeile hoeher) -- fuer
  // zentrierte Zeilen, die die Team-Kaesten gar nicht beruehren.
  const hudMitteUnten=()=>hudBoxUnten("bbugMitte",58);

  // RENNPLAN-ANSAGE, Farbe. CSS-Gegenstueck: --ansage in battle-mode.css. Bewusst ein
  // Violett: es darf mit keiner Farbe verwechselbar sein, die auf der Bahn schon etwas
  // bedeutet — Team-Orange/Cyan (Namen), Gruen/Orange/Rot (Reserve), Blau (Sog).
  const ANSAGE_FARBE="#b98cff";
  // WELCHE RICHTUNG ZEIGT DIESER STAFFELLAEUFER GERADE (fuer den Stab, s. DISZIPLIN_PROP.
  // staffel/zeichneStab weiter unten)? Review-Fund an PR #901 (Befund 2): der Nehmer wurde
  // beim Uebergabe-Ausschnitt hart auf Richtung 3 ("rechts") gezeichnet, weil "ein laufender
  // Staffellaeufer bekommt immer vx:4" nur fuer den Normalfall stimmt. GENAU IN DER
  // Uebergabe-Animation ist das falsch: stepSpurt() setzt `naechster.stolper=verlust` im
  // selben Tick wie `naechster.aktiv=true` (s. dort), und der zeichneSprite()-Aufruf unten
  // liest bei `u.stolper>0` `vx:0` -- blickAus() faellt dann auf `u.side===0?3:1` zurueck,
  // fuer Seite 1 also Richtung 1 ("links"), nicht 3. Diese Funktion bildet EXAKT dieselbe
  // vx-Bedingung wie am zeichneSprite()-Aufruf ab (minus `tg`, das fuer Staffel/istOval()
  // immer null ist -- die Tangente gilt nur auf Takeshis Route), damit Koerperpose und
  // Stab-Handpunkt nie auseinanderlaufen, unabhaengig davon, ob `o` die Schleifenvariable
  // (der aktuelle Traeger) oder ein per LAEUFER.find() nachgeschlagener Geber ist.
  // 07.12.: die Koerperrichtung kommt jetzt fuer jeden Staffellaeufer aus staffelAnzeigeBewegung() (Tangente
  // des Ovals mit Hysterese, s. dort) -- diese Funktion fragt dieselbe Quelle, damit Stab-Hand und Figur
  // auch in Kurve und Gegengerade zusammenbleiben.
  function staffelBlickRichtung(o){
    return staffelAnzeigeBewegung(o).r;
  }
  // ENTSAETTIGTER SPRITE OHNE ctx.filter (Performance-Review 16.11., Takeshi: Ausgeschiedene).
  // Zeichnet zeichneSprite() mit derselben Transformation in ein festes Offscreen-Blatt (Fuss des
  // Sprites an einem festen Ankerpunkt, auf ganze Pixel gerundet -> beim Auflegen keine
  // Neuberechnung), rechnet dort `grayscale(1) brightness(0.8)` per Pixel (Rec.-709-Gewichte wie
  // der CSS-Filter, danach *0,8) und legt das Blatt 1:1 auf. Die Alpha-Staffel (dimAlpha) wird mit
  // ins Blatt gezeichnet, deshalb liegt es mit Alpha 1 auf -- "over" ist assoziativ, das Ergebnis
  // ist dasselbe wie die Einzelschichten direkt auf der Leinwand. Gibt false zurueck, wenn der
  // Weg nicht moeglich ist; der Aufrufer nimmt dann den alten Filterweg.
  const GRAU_B=240, GRAU_H=260, GRAU_AX=120, GRAU_AY=190;
  let grauBlatt=null, grauCtx=null;
  function zeichneSpriteGrau(c,arg,x,y){
    if(typeof c.getTransform!=="function")return false;
    const M=c.getTransform(), sc=Math.hypot(M.a,M.b);
    if(!(sc>0.5&&sc<1.5))return false;
    if(!grauBlatt){
      grauBlatt=document.createElement("canvas"); grauBlatt.width=GRAU_B; grauBlatt.height=GRAU_H;
      grauCtx=grauBlatt.getContext("2d");
      if(!grauCtx){ grauBlatt=null; return false; }
    }
    const gx=M.a*x+M.c*y+M.e, gy=M.b*x+M.d*y+M.f;
    const wx=Math.round(gx-GRAU_AX), wy=Math.round(gy-GRAU_AY);
    const g=grauCtx;
    g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.globalCompositeOperation="source-over";
    g.clearRect(0,0,GRAU_B,GRAU_H);
    g.save();
    try{
      g.imageSmoothingEnabled=c.imageSmoothingEnabled;
      g.font=c.font; g.textAlign=c.textAlign; g.textBaseline=c.textBaseline;
      g.lineWidth=c.lineWidth; g.lineCap=c.lineCap; g.lineJoin=c.lineJoin;
      g.fillStyle=c.fillStyle; g.strokeStyle=c.strokeStyle; g.globalAlpha=c.globalAlpha;
      g.setTransform(M.a,M.b,M.c,M.d,M.e-wx,M.f-wy);
      zeichneSprite(g,arg,x,y);
    } finally { g.restore(); }
    g.setTransform(1,0,0,1,0,0);
    // WELLE 4 (22.11., Takeshi "ruckelt"): vorher getImageData + Pixelschleife + putImageData je Ausgeschiedenem
    // und Bild (61k Pixel, GPU-Rueckleseweg; bei 24 Laeufern im Pod wuchs die Last mit jedem Ausscheiden).
    // Jetzt EIN gefiltertes drawImage des fertigen Blatts: derselbe Filter (grayscale(1) brightness(0.8)),
    // aber nur auf einem Bild statt auf jeder Zeichenoperation des Sprites und ohne Ruecklesen.
    c.save(); c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.imageSmoothingEnabled=false;
    c.filter="grayscale(1) brightness(0.8)";
    c.drawImage(grauBlatt,wx,wy);
    c.filter="none";
    c.restore();
    return true;
  }
