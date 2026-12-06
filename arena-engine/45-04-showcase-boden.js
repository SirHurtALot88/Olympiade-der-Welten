  function bodenShowcase(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }
    if(!showcasePublikumAn){ tonLoopStart("showcase"); showcasePublikumAn=true; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Theater, Festival-
    // buehne oder Zirkus aus der PixelLab-Szene, Buehnenkante auf der Rampe (H*0.86). Ersetzt Verlauf,
    // Vorhaenge, Rampenlicht und Publikums-Silhouetten; Fuehrungssaum und Jury-Pult bleiben.
    const vorhangH=H*0.16;
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){

    // GRUNDFLAECHE: waermeres, violetteres Theaterlicht statt bodenBuehne()s neutralem
    // Wettkampf-Podest.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#241224");g.addColorStop(1,"#0f0810");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);

    // ROTER VORHANG oben, zwei Portale mit je vier gerafften Falten (showcase.tsx' Curtain-
    // Motiv, hier als Canvas-Primitiv statt SVG-Pfad).
    [[0,W*0.18],[W*0.82,W]].forEach(([x0,x1])=>{
      const falten=4, fw=(x1-x0)/falten;
      for(let i=0;i<falten;i++){
        const fx=x0+i*fw;
        ctx.fillStyle=i%2?"#6e1628":"#8c1f34";
        ctx.beginPath();
        ctx.moveTo(fx,0);
        ctx.quadraticCurveTo(fx+fw*0.5,vorhangH*0.7,fx,vorhangH);
        ctx.lineTo(fx+fw,vorhangH);
        ctx.quadraticCurveTo(fx+fw*0.6,vorhangH*0.6,fx+fw,0);
        ctx.closePath();ctx.fill();
      }
    });
    // S-B3 (Broadcast-Optik Buehne-Auftritt 27.09.): der Vorhangsaum uebernimmt die Farbe
    // des Teams mit der hoeheren bislang enthuellten Summe -- dasselbe Bandenlicht-Muster
    // wie bodenEis() (dezent, beim Fuehrungswechsel kurz voll gesaettigt), Chris'
    // "ohne Stats sehen, wer fuehrt" jetzt auch fuer Showcase. Solange niemand gepunktet
    // hat, bleibt die alte, neutrale Goldlinie stehen.
    }
    const fuehrungSide=showcaseFuehrung();
    if(fuehrungSide!=null){
      if(showcaseSaumSide!==fuehrungSide){ showcaseSaumSide=fuehrungSide; showcaseSaumSeit=buehneT; }
      const voll=Math.max(0,Math.min(1,1-(buehneT-showcaseSaumSeit)/1.4));
      ctx.strokeStyle=fuehrungSide===0?css("--home"):css("--away");
      ctx.globalAlpha=0.5+0.5*voll; ctx.lineWidth=2+voll*1.5;
    } else {
      ctx.strokeStyle="rgba(246,199,80,.5)";ctx.lineWidth=2;
    }
    ctx.beginPath();ctx.moveTo(0,vorhangH+2);ctx.lineTo(W,vorhangH+2);ctx.stroke();
    ctx.globalAlpha=1;

    // RAMPENLICHT: eine Reihe warmer Lichtkegel am Buehnenrand -- showcase.tsx' Footlights
    // (dort 13 LEDs im SVG-Massstab, hier 11 im Canvas-Massstab). VOR dem Publikum gezeichnet,
    // damit die Silhouetten (naeher an der Kamera, s. unten) davor stehen statt darin zu
    // versinken.
    const rampY=H*0.86;
    if(!mitKulisse){
    ctx.fillStyle="#2a2233";ctx.fillRect(0,rampY-4,W,10);
    for(let i=0;i<11;i++){
      const rx=W*0.06+i*(W*0.88)/10;
      const beam=ctx.createRadialGradient(rx,rampY,1,rx,rampY,H*0.28);
      beam.addColorStop(0,"rgba(255,232,180,.20)");beam.addColorStop(1,"rgba(255,232,180,0)");
      ctx.fillStyle=beam;ctx.beginPath();ctx.arc(rx,rampY,H*0.28,Math.PI,0);ctx.fill();
      ctx.fillStyle="#f6c750";ctx.beginPath();ctx.arc(rx,rampY,2.4,0,6.2832);ctx.fill();
    }
    }

    // JURY-PULT MIT DREI BUZZERN am unteren Rand -- showcase.tsx' "JURY BUZZER-PULT"-Zeile,
    // hier als gezeichnetes Pult mit drei Tasten (Positionen aus showcaseBuzzerPos(), damit
    // die Reaktionsanimation in zeichneShowcase() dieselben Koordinaten trifft).
    const pultB=Math.min(W*0.30,220), pultX=W/2-pultB/2, pultY=H-26;
    ctx.fillStyle="#1e1130";ctx.fillRect(pultX,pultY,pultB,20);
    ctx.strokeStyle="#4a3760";ctx.lineWidth=1.4;ctx.strokeRect(pultX,pultY,pultB,20);
    for(let i=0;i<3;i++){
      const p=showcaseBuzzerPos(i);
      ctx.fillStyle="#3a2a44";ctx.beginPath();ctx.arc(p.x,p.y,9,0,6.2832);ctx.fill();
      ctx.strokeStyle="rgba(255,255,255,.18)";ctx.lineWidth=1;ctx.stroke();
    }
    ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="rgba(255,95,168,.65)";
    ctx.textAlign="center";
    ctx.fillText("JURY",W/2,pultY-6);

    // PUBLIKUMS-SILHOUETTEN als dunkle Halbkreise, GANZ VORNE (naeher an der Kamera als
    // Rampenlicht und Jury-Pult) -- dasselbe Prinzip wie showcase.tsx' Audience-Silhouette
    // (dort zuletzt/vorne gezeichnet, Kommentar "Audience silhouette at bottom"). Ragt bewusst
    // etwas ueber den unteren Bildrand hinaus, wie ein Publikum im Vordergrund einer
    // Kamera-Perspektive.
    if(mitKulisse)return; // das Publikum sitzt schon in der Kulisse
    const publikumY=showcasePublikumY();
    ctx.fillStyle="rgba(0,0,0,.85)";
    const kn=22;
    for(let i=0;i<kn;i++){
      const px=(i+0.5)*W/kn, r=16+((i*37)%9);
      ctx.beginPath();ctx.arc(px,publikumY,r,Math.PI,0);ctx.fill();
    }
  }
  // Gemeinsame Y-Koordinate des Publikums -- bodenShowcase() (Silhouetten) und
  // zeichneShowcase() (Applaus-Ring, s. dort) muessen denselben Wert treffen.
  function showcasePublikumY(){ return H*0.98; }

