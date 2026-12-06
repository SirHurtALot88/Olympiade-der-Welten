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
    if(feldspielDisc==="football"){ footballFeldZeichnen(); return; } // Endzonen, Yard-Linien und -Zahlen (33-02)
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
    // BASKETBALL (alles ab hier): Zuschauer, Parkett, FIBA-Linien, Shot Clock in basketballBodenZeichnen() (35-06).
    basketballBodenZeichnen(mitKulisse);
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
