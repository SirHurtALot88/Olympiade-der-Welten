  // ================== EISKUNSTLAUF: EISFLAECHE STATT PODEST (bodenEis) ==================
  // Opus-Plan 10.09., Ziel 2, Abschnitt 5.2. Sicht-QA-Befund (docs/design/
  // sicht-qa-10-09-eiskunstlauf.png): "Es gibt kein Eis. Die Kuer laeuft auf
  // bodenBuehne() — dunkelviolettes Podest mit Scheinwerferkegeln." Vorbild ist
  // eisflaeche() weiter oben (bislang nur fuer Hockey) — uebernommen werden Idee und
  // Farbwelt (kalter Verlauf, weisse Bande, goldene Kante), AUSDRUeCKLICH NICHT der
  // Hockey-Aufbau: keine blaue Linie, kein Bullykreis, kein Tor. `eisRundweg()` (bei
  // eisflaeche() definiert) ist eine reine Pfad-Routine aus einem {l,r,o,u,ecke}-Objekt
  // und kennt kein Hockey-spezifisches Detail — hier mit eigenen Grenzen wiederverwendet,
  // keine Kopie. `kuerFlaeche()` (weiter oben) ist die EINE Stelle, aus der das Oval
  // kommt. Die BEWEGUNG begrenzt sie seit dem Spotlight-Umbau (13.09.) nicht mehr — dafuer
  // gibt es kuerBahn()/kuerWarte()/kuerKiss(), s. dortigen Kommentar; auch diese drei
  // stehen an genau einer Stelle, damit Bewegung und Zeichnung nie auseinanderlaufen.
  // Publikums-Loop, dasselbe Muster wie hebenPublikumAn/tonLoopStart("gewichtheben") bei
  // bodenHeben() und takeshiPublikumAn/tonLoopStart("takeshis-castle") bei
  // bodenTakeshiRoute() — die Flagge wird in bodenBuehne() (Wechsel auf eine andere
  // Buehnen-Disziplin) UND in reset() (naechster Kampf, s. dort fuer die N1-Falle)
  // zurueckgesetzt.
  let eiskunstlaufPublikumAn=false;
  function bodenEis(){
    if(!eiskunstlaufPublikumAn){ tonLoopStart("eiskunstlauf"); eiskunstlaufPublikumAn=true; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Halle bzw. Waldsee
    // aus der PixelLab-Szene, das Eis der Szene schon genau im eisRundweg(k) unten. Ersetzt Verlauf,
    // Lichtkegel, Bodenband und die gemalte Eisflaeche; Bande, Fuehrungssaum, Balken, Kampfgericht,
    // Startbereich und Kiss-and-Cry zeichnet der Motor weiter.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    const bg=ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#11151f");bg.addColorStop(1,"#080a10");
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    // Scheinwerferkegel von oben — dieselbe Bauart wie bodenBuehne(), nur kaelteres Licht,
    // damit die Kulisse trotz eigener Eisflaeche denselben Buehnen-Rahmen behaelt.
    for(const x of [W*0.22,W*0.5,W*0.78]){
      const s=ctx.createRadialGradient(x,0,10,x,H*0.55,W*0.28);
      s.addColorStop(0,"rgba(210,235,255,.16)");s.addColorStop(1,"rgba(210,235,255,0)");
      ctx.fillStyle=s;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-90,H);ctx.lineTo(x+90,H);
      ctx.closePath();ctx.fill();
    }
    // Zuschauerraenge unten — wie bodenBuehne()s dunkle Reihen, dieselbe Bauart.
    ctx.fillStyle="#171c26";ctx.fillRect(0,H*0.90,W,H*0.10);
    ctx.strokeStyle="rgba(255,255,255,.08)";ctx.lineWidth=1;
    for(let i=1;i<10;i++){ctx.beginPath();ctx.moveTo(i*W/10,H*0.90);ctx.lineTo(i*W/10,H);ctx.stroke();}
    }

    const F=kuerFlaeche();
    const k={l:F.cx-F.ax*1.18,r:F.cx+F.ax*1.18,o:F.cy-F.ay*1.34,u:F.cy+F.ay*1.34,ecke:56};
    // Eisflaeche: derselbe kalte Verlauf wie eisflaeche() (Hockey), eigene Grenzen.
    const eis=ctx.createLinearGradient(0,k.o,0,k.u);
    eis.addColorStop(0,"#dce9f2");eis.addColorStop(0.5,"#eef5fa");eis.addColorStop(1,"#d3e2ee");
    if(!mitKulisse){eisRundweg(k,0);ctx.fillStyle=eis;ctx.fill();}
    ctx.lineWidth=6;ctx.strokeStyle="#f2f4f7";eisRundweg(k,0);ctx.stroke();
    // Goldene Bandenkante — der eine Farbakzent, den der Plan ausdruecklich nennt.
    ctx.lineWidth=2;ctx.strokeStyle="rgba(214,172,54,.85)";eisRundweg(k,4);ctx.stroke();

    // FUEHRUNG IM BILD (Broadcast-Praesentation Runde 2, 22.09., Vorschlag 2a+2c, umgesetzt
    // 26.09.). Chris woertlich: "da fehlt mir auf dem eis noch ein gefuehl dafuer fuer wen
    // es gut laeuft und fuer wen weniger gut da kann man eigentlich nur links auf die
    // grafik gucken". Beide Ebenen lesen ausschliesslich kuerEisFuehrung() -- dieselbe
    // Sortierung wie die Zwischenstand-Tafel (zeichneEisStand), keine zweite Berechnung,
    // kein neuer Wert, nichts geschrieben ausser den beiden rein zeichnerischen
    // Modulvariablen eisBandeSide/eisBandeSeit (Crossfade-Zeitpunkt).
    const fuehrung=kuerEisFuehrung();
    if(fuehrung && fuehrung.side!=null){
      // (a) BANDENLICHT: die Bande selbst leuchtet in der Farbe des fuehrenden Teams --
      // dezent im Dauerzustand (30% Deckkraft), fuer 1,4s nach einem Fuehrungswechsel voll
      // gesaettigt (Voreinstellung aus Abschnitt 9, Frage 2 des Konzepts: "permanent, aber
      // dezent, beim Wechsel kurz voll"). Liegt zwischen der weissen Aussenkante (0px) und
      // der goldenen Innenkante (4px), damit beide sichtbar bleiben.
      if(eisBandeSide!==fuehrung.side){ eisBandeSide=fuehrung.side; eisBandeSeit=buehneT; }
      const seitWechsel=buehneT-eisBandeSeit;
      const voll=Math.max(0,Math.min(1,1-seitWechsel/1.4));
      ctx.globalAlpha=0.30+0.65*voll;
      ctx.lineWidth=4;
      ctx.strokeStyle=fuehrung.side===0?css("--home"):css("--away");
      eisRundweg(k,1.5);ctx.stroke();
      ctx.globalAlpha=1;

      // (c) VORSPRUNGSBALKEN: waagerechter Balken knapp innerhalb der oberen Bande, in der
      // Mitte geteilt, der sich zur fuehrenden Seite hin fuellt -- Laenge aus der bisher
      // enthuellten Punktdifferenz relativ zur bisher enthuellten Gesamtpunktzahl. Chris'
      // "wer besiegt wen aktuell" als Teamfrage im Bild statt nur im Panel links. Liegt
      // deutlich oberhalb der Kuerbahn (kuerBahn(): Sprite-Kopf ab H*0.26) und unterhalb der
      // Zwischenstand-Tafel (vertikal um H*0.5 zentriert) -- keine Ueberlappung mit beiden.
      const gesamt=fuehrung.heim+fuehrung.gast;
      if(gesamt>0){
        const anteil=Math.max(-1,Math.min(1,(fuehrung.heim-fuehrung.gast)/gesamt));
        const bw=(k.r-k.l)*0.62, bx0=(k.l+k.r)/2-bw/2, by=k.o+16, bh=6, mitte=bx0+bw/2;
        ctx.fillStyle="rgba(16,20,28,.68)"; ctx.fillRect(bx0,by,bw,bh);
        ctx.strokeStyle="rgba(255,255,255,.20)"; ctx.lineWidth=1; ctx.strokeRect(bx0,by,bw,bh);
        const fuell=(bw/2)*Math.abs(anteil);
        // Heim fuellt nach LINKS, Gast nach RECHTS (Konzept 5.2c: "der sich nach links
        // (Heim) oder rechts (Gast) fuellt").
        ctx.fillStyle=anteil>=0?css("--home"):css("--away");
        if(anteil>=0) ctx.fillRect(mitte-fuell,by+1,fuell,bh-2); else ctx.fillRect(mitte,by+1,fuell,bh-2);
        ctx.strokeStyle="rgba(255,255,255,.4)"; ctx.beginPath();
        ctx.moveTo(mitte,by); ctx.lineTo(mitte,by+bh); ctx.stroke();
      }
    }

    // Kampfgericht-Tisch, unterhalb der Bande am unteren Rand.
    ctx.fillStyle="#232838";ctx.fillRect(W*0.36,k.u+6,W*0.28,15);
    ctx.strokeStyle="rgba(255,255,255,.16)";ctx.lineWidth=1;ctx.strokeRect(W*0.36,k.u+6,W*0.28,15);
    ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#c7cedb";ctx.textAlign="center";
    ctx.fillText("KAMPFGERICHT",W*0.5,k.u+16);

    // STARTBEREICH UND KISS-AND-CRY (13.09.). Zwei Markierungen an der rechten Bande,
    // damit die beiden Warteplaetze der Spotlight-Rotation (kuerWarte()/kuerKiss(), s.
    // dort) als Orte lesbar sind und nicht wie zufaellig herumstehende Figuren. Reine
    // Canvas-Primitiven wie der Kampfgericht-Tisch darueber — kein neues Asset, dasselbe
    // Prinzip wie die Hantel bei Gewichtheben.
    const wo=kuerWarte(0), wu=kuerWarte(5), kk=kuerKiss();
    ctx.strokeStyle="rgba(110,140,170,.38)"; ctx.lineWidth=1.5;
    ctx.setLineDash([5,5]);
    ctx.beginPath(); ctx.moveTo(wo.x,wo.y-26); ctx.lineTo(wu.x,wu.y+18); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font="700 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(90,120,150,.85)";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText("STARTBEREICH",wo.x,wo.y-34);
    // Kiss-and-Cry: Bank plus kleiner Monitor-Sockel. Im echten Wettkampf liegt sie in
    // einer Ecke der Eisflaeche, hier an der rechten Bande unterhalb des Startbereichs.
    ctx.fillStyle="rgba(35,40,56,.85)";
    ctx.fillRect(kk.x-34,kk.y+13,68,9);
    ctx.strokeStyle="rgba(214,172,54,.45)"; ctx.lineWidth=1;
    ctx.strokeRect(kk.x-34,kk.y+13,68,9);
    ctx.fillStyle="rgba(20,26,36,.75)"; ctx.fillRect(kk.x-12,kk.y+24,24,8);
  }

