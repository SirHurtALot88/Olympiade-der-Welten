  function bodenFeldspiel(){
    // TON (Assets 80->100, TON_KATALOG.hockey.publikum): Publikums-Loop beenden, falls wir
    // GERADE von Hockey herkommen (s. eisflaeche() unten) und jetzt eine andere Feldspiel-
    // Disziplin zeichnen, ohne dass zwischendurch reset() lief — dasselbe Bookkeeping wie
    // bodenBuehne() fuer hebenPublikumAn bzw. bodenSpurt() fuer takeshiPublikumAn.
    if(feldspielDisc!=="hockey"&&hockeyPublikumAn){ tonLoopStop(); hockeyPublikumAn=false; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Basketball bekommt
    // Tribuene und Belag (Parkett bzw. Streetcourt) der PixelLab-Szene; das Feld liegt in der Kulisse
    // genau auf W*0.06..W*0.94 x 60..H-60. Ersetzt Verlauf, Zuschauer-Sprites und Parkett-Kachel;
    // Linien, Zonen und Koerbe zeichnet der Motor weiter. Football (Batch 5): Belag im Feld
    // W*0.04..W*0.96 x 50..H-50, Yard-Linien/Zahlen vom Motor. Hockey (Batch 5): Eis der Szene im
    // RINK-Rundweg, eisflaeche() laesst dann nur seine Eisfuellung weg.
    const mitKulisse=kulisseZeichnen();
    const g=ctx.createLinearGradient(0,0,0,H);
    // Ausserhalb der Spielflaeche: Rasenton fuer die Feldsportarten, kalte Halle fuer
    // das Eis. Ein gruener Rand um eine Eisflaeche liest sich sofort falsch.
    if(feldspielDisc==="hockey"){ g.addColorStop(0,"#141c26"); g.addColorStop(1,"#0d141c"); }
    else { g.addColorStop(0,"#1c2e1e"); g.addColorStop(1,"#152418"); }
    if(!mitKulisse){ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
    if(feldspielDisc==="football"){
      // Ein echtes Football-Feld: zwei Endzonen, Yard-Linien alle 10 %, Mittellinie
      // betont — zeichnerisch sogar einfacher als der Basketball-Court, weil es nur
      // Geraden sind. Keine Torstangen (waeren am Canvas-Rand kaum lesbar); die
      // Endzonen-Fuellung allein macht das Feld schon eindeutig als Football statt
      // Fussball erkennbar. Spielrichtung LINKS↔RECHTS entlang W (der langen
      // Canvas-Achse), die Seitenlinien liegen auf H — wie ein echtes Feld im TV, nicht
      // hochkant in einen 1240×470-Canvas gepresst.
      ctx.strokeStyle="rgba(255,255,255,.5)";ctx.lineWidth=2;
      ctx.strokeRect(W*0.04,50,W*0.92,H-100);
      ctx.fillStyle="rgba(255,255,255,.07)";
      ctx.fillRect(W*0.04,50,W*0.09,H-100);
      ctx.fillRect(W*0.87,50,W*0.09,H-100);
      ctx.strokeStyle="rgba(255,255,255,.28)";ctx.lineWidth=1;
      for(let i=1;i<10;i++){
        const x=W*0.13+W*0.74*(i/10);
        ctx.beginPath();ctx.moveTo(x,50);ctx.lineTo(x,H-50);ctx.stroke();
      }
      ctx.strokeStyle="rgba(255,255,255,.55)";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(W/2,50);ctx.lineTo(W/2,H-50);ctx.stroke();
      // YARD-ZAHLEN (Chris' Fund, 06.09.: "die yard linien und zahlen fehlen komplett" —
      // die Linien standen schon, die ZAHLEN nie; hier genuin nachgebaut, kein Verdrahtungs-
      // fehler). Reale NFL-Zaehlweise: von jeder Torlinie aufsteigend bis 50 (Mittellinie),
      // dann wieder absteigend — an jeder der neun Zehn-Yard-Linien einmal nah an jeder
      // Seitenlinie, spiegelbildlich fuer beide Blickrichtungen (kein Rotationsaufwand fuer
      // eine reine Draufsicht noetig, beide Teams lesen dieselbe liegende Zahl).
      ctx.save();
      ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle="rgba(255,255,255,.45)";
      for(let i=1;i<10;i++){
        const x=W*0.13+W*0.74*(i/10);
        const yardWert=i<=5?i*10:100-i*10; // 10,20,30,40,50,40,30,20,10
        ctx.fillText(String(yardWert),x,50+18);
        ctx.fillText(String(yardWert),x,H-50-18);
      }
      ctx.restore();
      return;
    }
    if(feldspielDisc==="hockey"){ eisflaeche(); return; }
    if(feldspielDisc!=="basketball"){
      ctx.strokeStyle="rgba(255,255,255,.14)";ctx.lineWidth=2;
      ctx.strokeRect(60,H*0.10,W-120,H*0.80);
      ctx.beginPath();ctx.moveTo(MID,H*0.10);ctx.lineTo(MID,H*0.90);ctx.stroke();
      ctx.beginPath();ctx.arc(MID,H/2,44,0,6.3);ctx.stroke();
      for(const x of [60,W-60]){
        ctx.beginPath();ctx.arc(x,H/2,70,x<MID?-1.05:Math.PI-1.05,x<MID?1.05:Math.PI+1.05);ctx.stroke();
      }
      return;
    }
    // Zuschauer (Fables Recherche, 24.08.): Streifen ausserhalb der Seitenlinien, oben
    // und unten. Zwei Wipp-Bilder im Blatt (je 40x66 bei x=0/40) — welches gerade zeigt,
    // haengt an `t` (Spielzeit), damit die Menge im Takt der Zeit "atmet", ohne einen
    // eigenen Animationszustand fuehren zu muessen.
    if(!mitKulisse&&bkDa("zuschauer")){
      const zFrame=Math.floor(t*2)%2, zw=40, zh=66;
      const zReihen=[{y:60-zh*0.55},{y:H-60-zh*0.45}];
      for(const {y} of zReihen)
        for(let x=W*0.04;x<W*0.96;x+=zw)
          ctx.drawImage(bkBild.zuschauer,zFrame*zw,0,zw,zh,x,y,zw,zh);
    }
    // Parkett-Ton statt Rasen — es ist eine Halle, kein Feld. Spielrichtung
    // LINKS↔RECHTS: die beiden Koerbe haengen an den Schmalseiten (X), nicht an den
    // Grund-/Deckenlinien eines hochkant gedachten Courts.
    const parkett=bkMust("parkett");
    if(!mitKulisse){
    ctx.fillStyle=parkett||"rgba(120,84,46,.18)";
    ctx.fillRect(W*0.06,60,W*0.88,H-120);
    }
    // FIBA-COURT (Benchmark Basketball 17.11., docs/design/benchmark-basketball-17-11.md). Alle
    // Linien kommen aus BK_FIBA (echte Meter, 38,97 px/m laengs, 23,33 px/m quer) — vorher hingen
    // Zone (W-basiert, 220 px tief) und Dreierbogen (H*0,24 = 112,8 px Kreis) an zwei
    // verschiedenen Massstaeben: der Dreierbogen lag INNERHALB der Zone, war also keine
    // erkennbare Dreierlinie (Chris: "jede map sollte eine 3er linie haben"). Jetzt: gerade
    // Eckenlinien 0,9 m vor der Seitenlinie, Bogen 6,75 m um den Ring, Zone bis 4,225 m vor dem Ring x 4,9 m,
    // Freiwurfkreis, No-Charge-Halbkreis, Mittelkreis — auf JEDER Kulisse, weil der Motor sie
    // ueber Parkett und Streetcourt gleichermassen zeichnet. Die Spiellogik liest dieselben
    // Masse (klassifiziereWurfdistanz + feldLogikDist): gezeigt = gebucht.
    // BODEN-OVERLAY (Fable 17.11., scripts/baue-basketball-assets.py): liegt eine Kulisse
    // darunter und ist ihr Linien-PNG (<kulisse>_linien.png) geladen, ersetzt es die
    // Vektorlinien — mit Farbabrieb und Mittelkreis-Wappen, aber derselben Geometrie (das Skript
    // baut mit den BK_FIBA-Massen, s. dort). Sonst die Vektorlinien als Rueckfall.
    if(!(mitKulisse&&bkLinienOverlay()))zeichneBasketballLinien();
    // Die Korbanlage selbst steht NICHT hier im Boden, sondern wird in zeichneFeldspiel nach y
    // zwischen die Figuren sortiert (Tiefe), s. zeichneKorbAnlage.
    zeichneShotClock();
  }
  // Linien-Overlay der aktiven Basketball-Kulisse zeichnen; false = nicht verfuegbar.
  const bkOverlayBilder={};
  function bkLinienOverlay(){
    if(!kulisseAktiv||!kulisseAktiv.bild)return false;
    const pfad=kulisseAktiv.bild.replace(/\.jpg$/,"_linien.png");
    if(pfad===kulisseAktiv.bild)return false;
    let im=bkOverlayBilder[pfad];
    if(!im){ im=new Image(); im.src=pfad; bkOverlayBilder[pfad]=im; }
    if(!im.complete||!im.naturalWidth)return false;
    ctx.drawImage(im,0,0,W,H);
    return true;
  }
