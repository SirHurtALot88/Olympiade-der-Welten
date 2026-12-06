  // ================== CLIMBING: EINE ECHTE WAND STATT EINER GERAUTEN BAHN (bodenWand, =======
  // ================== Climbing-Neubau PR 1, 24.09., ersetzt bodenClimbing() vom 17.09.) =====
  // Chris, 22.09., woertlich: "climbing ist total falsch geworden, das ist ja n hindernislauf
  // soll aber echtes indoor klettern darstellen". `bodenClimbing()` (17.09.) hatte die Wand nur
  // ALS TEXTUR unter eine unveraenderte HORIZONTALE Bahn gelegt (12 Spuren uebereinander, camX
  // laeuft nach rechts) -- genau der Befund aus docs/design/climbing-neukonzept-22-09.md
  // Abschnitt 0.3: "graue Wand mit Griffmarken -- additive Textur unter unveraenderter Bahn".
  // `bodenWand()` dreht die Abbildung wirklich: zwoelf Routen NEBENEINANDER (wandX), jede
  // Route steigt von UNTEN (Wandfuss, camY(0)) nach OBEN (Top-out, camY(1)) -- dieselbe
  // istOval()/istRoute()-Weiche, die laeuferXY() schon fuehrt, jetzt um istWand() ergaenzt
  // (s. dort). RHO-NEUTRAL: `u.pos`/`u.v`/`rr()`/`BAHN_ART.climbing.rezept` bleiben Wort fuer
  // Wort unangetastet, es aendert sich ausschliesslich, WAS gezeichnet wird -- dieselbe
  // Garantie wie bei jedem anderen `boden*()`.
  //
  // WAS GEZEICHNET WIRD (Konzept Abschnitt 5.1/5.3, Gegencheck Abschnitt 3.6/5, "PR 1" -- nur
  // was OHNE Mechanik-Aenderung sauber geht, Zonen/Balance/Zeitlimit-MECHANIK bleiben PR 2):
  //  1. FELSWAND-HINTERGRUND UND UEBERHANG-SCHATTIERUNG, jetzt "nach oben dunkler" statt
  //     "nach rechts dunkler" -- dieselbe Formel wie vorher (`steigung*ZW_UEBERHANG_MAX`),
  //     nur an camY statt camX gespiegelt.
  //  2. ZEHN GRIFFMARKEN an `BAHN_ART.climbing.hindernisse`, wie vorher, jetzt uebereinander
  //     statt nebeneinander -- x-Streuung je Route ueber `bodenSaat`, wie im Original.
  //  3. SICHERER AM WANDFUSS + SEIL DURCH DIE GEKLINKTEN EXEN (Gegencheck 3.6, "Chris' Wand
  //     wird konsequenter Lead statt Boulder"): eine Strichfigur je Route, ein Seil vom
  //     Sicherer durch die bereits erreichten der drei WAND_EXE_INDIZES-Griffe zum Kletterer.
  //     Reiner Lesezugriff auf `u.pos` gegen die BESTEHENDEN `hindernisse`-Werte -- es gibt
  //     noch KEIN `zonen`-Feld im Motor (das kommt erst mit PR 2), die drei Indizes sind ein
  //     rein visueller Vorgriff auf die dort vorgeschlagenen 0,26/0,53/0,80 (3./6./9. Griff),
  //     damit PR 2 dieselben drei Griffe uebernehmen kann, ohne dass sich am Bild etwas
  //     verschiebt. Eine geklinkte Exe faerbt sichtbar um (Gegencheck-Wortlaut: "Eine geklinkte
  //     Exe wechselt sichtbar die Farbe").
  //  4. EIN LAYOUT FUER ALLE ZWOELF ROUTEN (Gegencheck 3.8/5, "ein Layout je Spiel, fuer alle
  //     zwoelf Routen gleich, gemessen erst in PR 2"): `hindernisse` ist heute schon EINE
  //     einzige, geteilte Liste fuer alle Routen -- nichts zu tun, keine drei Kurs-Varianten
  //     vor der Kalibrierung.
  //  5. COUNTDOWN-GRUNDGERUEST (Gegencheck 3.5/5, "Zeitlimit-MECHANIK erst PR 2"): eine
  //     erkennbar inaktive Beschriftung, damit niemand eine echte Restzeit hineinliest, bevor
  //     `BAHN_ART.climbing.zeitlimit` ueberhaupt existiert.
  //  6. WORTWECHSEL "EXE" STATT "ZONE" (Gegencheck 3.6: "'Zone' ist Boulder-Vokabular"): NUR
  //     an dieser neuen Wand-Zeichnung und in den ebenfalls neuen, rein kosmetischen Zeilen in
  //     renderKader()/stepClimbing() unten -- der Motor fuehrte "Zone" nirgends fuer Climbing,
  //     es gibt also nichts Bestehendes umzubenennen, nur die neuen Stellen von vornherein
  //     richtig zu benennen.
  // Kein Asset-Download (Konzept 9, "kein Asset-Download"): Sicherer, Seil und Exen sind
  // Vektorformen wie der Rest der Bahn, kein neues Bild.
  const ZW_UEBERHANG_MAX=0.34;
  // Rein visuelle Exe-Positionen (s. Punkt 3 oben) -- Index in `hindernisse`, NICHT im Motor
  // gesetzt. 2/5/8 von 0 sind der 3., 6. und 9. der zehn Griffe, deckungsgleich mit den fuer
  // PR 2 vorgeschlagenen Zonen 0,26/0,53/0,80 (Konzept 2.1: hindernisse[2..8] liegen bei
  // 0,26/0,53/0,80 exakt an diesen drei Indizes).
  const WAND_EXE_INDIZES=[2,5,8];
  // STURZ-ANIMATION (Bug 3, reine Anzeige, s. Kommentar bei `u.vizFallVon=u.pos` im
  // ABRUTSCHEN-Zweig von stepSpurt): ohne diese Funktion springt der Kletterer im selben
  // Frame auf seine Sicherungsposition, weil `zeichneWand`/`laeuferXY` bislang roh `u.pos`
  // zeichneten. `u.vizFallVon`/`u.vizFallT` schreibt ausschliesslich der Motor-Frame des
  // Sturzes, hier wird nur gelesen -- reiner Bildschirm-Versatz wie `u.vizAnlauf`/`vizRampe`
  // bei Staffel/Spurt, `u.pos` selbst bleibt die ganze Zeit exakt der Motor-Wert.
  // CLIMBING_STURZ_DAUER steht wie `ANSAGE_NACHLEUCHTEN` in ZUSCHAUER-Sekunden, daher die
  // Umrechnung ueber `zeitFaktor()` (climbing=4.38) statt eines rohen rennT-Vergleichs.
  const CLIMBING_STURZ_DAUER=0.45;
  // C5 (Broadcast-Optik-Recherche 27.09.): wie lange eine Exe-Split-Einblendung sichtbar
  // bleibt, in BUEHNENZEIT (`rennT`-Domaene, wie `zeitlimit` oben) -- Doku C5: "2 s lang".
  const EXE_SPLIT_DAUER=2.0;
  function climbAnzeigeAnteil(u){
    const ziel=Math.max(0,Math.min(1,u.pos||0));
    if(u.vizFallVon==null)return ziel;
    const t=Math.min(1,Math.max(0,((rennT-(u.vizFallT||0))*zeitFaktor())/CLIMBING_STURZ_DAUER));
    if(t>=1)return ziel;
    const von=Math.max(0,Math.min(1,u.vizFallVon));
    return von+(ziel-von)*(t*t);   // ease-in: ein Sturz beschleunigt statt konstant zu fallen
  }

  // ===================== KLETTER-KULISSE "RAHMEN STATT MATERIAL" ======================
  // ===================== (Kulissen-QS 08.11., Batch 14, Rang 2 des Audits) ============
  // docs/design/kulissen-qualitaets-audit-08-11.md Abschnitt 4.2, Befund woertlich: "Fels liest
  // sich als Holzmaserung, Eis als blauer Vorhang, Wand als grauer Beton ... Es gibt kein Oben
  // und kein Unten: kein Boden mit Matten und Sicherern, kein Himmel oder Hallendach, keine
  // Wandkante, nichts, das Hoehe vermittelt". Diese PR haengt keine neue Mechanik an: alles hier
  // liest nur `camY()`/`wandX()`/`BAHNEN_N()`/`kulisseAktiv` (reine Anzeige-Groessen) und schreibt
  // nirgends in `u.*`/`BA()`/`hindernisse`/`rr()` -- bit-identische Rangtreue vor/nach dieser PR
  // (node scripts/pruefe-wertung-fingerabdruck.mjs, s. PR-Beschreibung).
  const KLETTER_PALETTE={
    wand:{ // Kletterhalle
      himmelOben:"#14161c", fernAkzent:"rgba(150,165,195,.45)",
      kante:"#5c6372", kanteHell:"rgba(235,240,255,.22)",
      bodenA:"#232a3a", bodenB:"#2c3650", bodenLinie:"rgba(255,255,255,.14)",
      dachA:"#0e1016", dachB:"#1a1e27", lichtband:"rgba(255,244,210,.55)",
    },
    fels:{ // Sandsteinschlucht
      himmelOben:"#e8884a", fernAkzent:"rgba(140,80,40,.5)",
      kante:"#8a5a30", kanteHell:"rgba(255,224,170,.3)",
      bodenA:"#6b4a2a", bodenB:"#7e5a34", bodenLinie:"rgba(0,0,0,.18)",
      dachA:"#d9733e", dachB:"#f6c179", lichtband:"rgba(255,214,150,.4)",
    },
    eis:{ // Eisfall
      himmelOben:"#aee0f6", fernAkzent:"rgba(150,205,235,.5)",
      kante:"#cdeaf7", kanteHell:"rgba(240,252,255,.4)",
      bodenA:"#d7e8ef", bodenB:"#c3dbe4", bodenLinie:"rgba(30,70,100,.3)",
      dachA:"#8fd0ee", dachB:"#eaf8ff", lichtband:"rgba(200,236,255,.4)",
    },
  };
  // Drei Routenfarben wie in der PixelLab-Rohszene (public/szenen/climbing/*.jpg, Routenlabel
  // "Route 4 - gruen" usw.): orange/gruen/violett, zyklisch ueber die zwoelf Bahnen -- reine
  // Zeichenaenderung im Griff-Loop unten, s. "ROUTENFARBE STATT GRAU".
  const KLETTER_ROUTE_FARBEN=[{h:"#e8923c",d:"#a8641f"},{h:"#5cb878",d:"#34804e"},{h:"#9b6bd1",d:"#6a429c"}];

  function bodenWand(){
    const n=BAHNEN_N(), steigung=BA().steigung??0.85;
    const griffe=BA().hindernisse||[];
    // VARIANTE/PALETTE: `kulisseAktiv.id` ("wand"/"fels"/"eis", aus battle-mode.kulissen.js) ist
    // auch VOR dem Laden des Fotos gesetzt (kulisseWaehlen() beim reset()) -- dieselbe Variable,
    // die kulisseZeichnen() unten schon fuer `dunkel` liest. Faellt auf "wand" zurueck, wenn keine
    // Kulissenliste existiert (Headless-Runner/alte Fassung ohne battle-mode.kulissen.js).
    const variante=(kulisseAktiv&&kulisseAktiv.disc==="climbing")?kulisseAktiv.id:"wand";
    const pal=KLETTER_PALETTE[variante]||KLETTER_PALETTE.wand;
    const kv=camViewV(), versatzY=kv.oben*cam.zoom;
    const wandX0=wandX(-0.5), wandX1=wandX(n-0.5);
    // DREI ZONEN IN DER HOEHE (Audit 4.2): camY(0)=Wandfuss, camY(1)=Top-out. camY faellt, wenn
    // posFrac steigt, also topY<bottomY immer -- Boden liegt UNTER bottomY, Top-out UEBER topY.
    const topY=camY(1), bottomY=camY(0);
    const wallY0=Math.max(0,Math.min(H,topY)), wallY1=Math.max(0,Math.min(H,bottomY));

    // ---- Zone 0: FERNE EBENE -- Halle/Schlucht/Eisklippe im Gegenlicht, HALBER Versatz (Audit
    // 4.2: "ferne Ebene, mit halbem Versatz scrollend = echtes Parallax"). Volle Leinwand, auch
    // hinter den Boden-/Top-out-Zonen, die gleich darueber gezeichnet werden.
    {
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,pal.himmelOben); g.addColorStop(1,pal.bodenA);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      const fernV=versatzY*0.5, TILE=H+260;
      ctx.save(); ctx.globalAlpha=0.55;
      for(let i=0;i<8;i++){
        const fy=bodenSaat(i+7000);
        const y=(((fy*TILE-fernV)%TILE)+TILE)%TILE-40;
        if(variante==="wand"){                          // Hallen-Dachbinder, waagerecht
          ctx.strokeStyle=pal.fernAkzent; ctx.lineWidth=3;
          ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke();
        } else if(variante==="fels"){                   // Schluchtwand-Baender
          ctx.fillStyle=pal.fernAkzent;
          ctx.fillRect(0,y,W,10+bodenSaat(i+7050)*14);
        } else {                                        // Eisklippen-Kanten, schraeg
          ctx.strokeStyle=pal.fernAkzent; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(0,y+14); ctx.lineTo(W,y-10); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ---- Zone BODEN (unten, Audit: "Matten, Sicherer, Kreidebeutel, Hallenboden bzw. Geroell
    // bzw. Gletscherfuss"). Volle Breite -- der Boden liegt unter der ganzen Halle/Schlucht, nicht
    // nur unter den zwoelf Bahnen. Nur gezeichnet, wenn der Wandfuss ueberhaupt im Bild ist.
    if(bottomY<H+2){
      const y0=Math.max(0,bottomY);
      ctx.save(); ctx.beginPath(); ctx.rect(0,y0,W,H-y0); ctx.clip();
      if(variante==="wand"){
        if(aDa("climbing_matte")){ ctx.fillStyle=aMust("climbing_matte"); ctx.fillRect(0,y0,W,H-y0); }
        else {
          const kach=48;
          for(let gx=0;gx<W;gx+=kach)for(let gy=Math.floor(y0/kach)*kach;gy<H;gy+=kach){
            ctx.fillStyle=((Math.round(gx/kach)+Math.round(gy/kach))%2)?pal.bodenA:pal.bodenB;
            ctx.fillRect(gx,gy,kach,kach);
          }
        }
        ctx.strokeStyle=pal.bodenLinie; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(0,y0+3); ctx.lineTo(W,y0+3); ctx.stroke();
      } else if(variante==="fels"){                     // Geroell/Schotter am Schluchtfuss
        ctx.fillStyle=pal.bodenA; ctx.fillRect(0,y0,W,H-y0);
        for(let i=0;i<60;i++){
          const x=bodenSaat(i+7100)*W, y=y0+bodenSaat(i+7140)*(H-y0), r=2+bodenSaat(i+7180)*4;
          ctx.fillStyle=bodenSaat(i+7220)<0.5?pal.bodenB:"rgba(0,0,0,.22)";
          ctx.beginPath(); ctx.ellipse(x,y,r*1.3,r*0.8,0,0,6.283); ctx.fill();
        }
      } else {                                          // Gletscherfuss mit Spaltenrissen
        ctx.fillStyle=pal.bodenA; ctx.fillRect(0,y0,W,H-y0);
        for(let i=0;i<10;i++){
          const x0=bodenSaat(i+7300)*W, y1=y0+10+bodenSaat(i+7340)*(H-y0-10);
          ctx.strokeStyle=pal.bodenLinie; ctx.lineWidth=1.5;
          ctx.beginPath(); ctx.moveTo(x0,y1);
          ctx.lineTo(x0+(bodenSaat(i+7380)-0.5)*40,y1+10+bodenSaat(i+7420)*18);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ---- Zone TOP-OUT (oben, Audit: "Hallendach mit Lichtbaendern bzw. Himmel ueber der
    // Schluchtkante bzw. Gipfel mit Wolken"). Volle Breite, nur wenn sichtbar.
    if(topY>-2){
      const y1=Math.max(0,Math.min(H,topY));
      ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,y1); ctx.clip();
      const g=ctx.createLinearGradient(0,0,0,y1);
      g.addColorStop(0,pal.dachA); g.addColorStop(1,pal.dachB);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,y1);
      if(variante==="wand"){                            // Hallendach mit Lichtbaendern
        for(let i=0;i<3;i++){ ctx.fillStyle=pal.lichtband; ctx.fillRect(0,y1*(0.25+i*0.28),W,4); }
      } else if(variante==="fels"){                     // Himmel ueber der Schluchtkante
        const sun=ctx.createRadialGradient(W*0.78,y1*0.3,4,W*0.78,y1*0.3,W*0.26);
        sun.addColorStop(0,"rgba(255,235,190,.8)"); sun.addColorStop(1,"rgba(255,235,190,0)");
        ctx.fillStyle=sun; ctx.fillRect(0,0,W,y1);
        ctx.fillStyle="rgba(50,28,14,.75)"; ctx.beginPath(); ctx.moveTo(0,y1);
        for(let i=0;i<=10;i++)ctx.lineTo(i*W/10,y1-6-bodenSaat(i+7500)*16);
        ctx.lineTo(W,y1); ctx.closePath(); ctx.fill();
      } else {                                          // Gipfel mit Wolken
        for(let i=0;i<5;i++){
          const cx=bodenSaat(i+7600)*W, cy=y1*(0.2+bodenSaat(i+7640)*0.5), r=18+bodenSaat(i+7680)*22;
          ctx.fillStyle="rgba(255,255,255,.55)";
          ctx.beginPath(); ctx.ellipse(cx,cy,r,r*0.45,0,0,6.283); ctx.fill();
        }
      }
      ctx.restore();
    }

    // ---- WAND ALS KOERPER, NICHT ALS TAPETE: Material nur noch zwischen den Routenraendern
    // (`wandX0..wandX1`), nicht mehr formatfuellend -- bisher fuellten Fotokulisse/Verlauf die
    // GANZE Leinwand (der Audit-Befund "Fels liest sich als Holzmaserung" u.ae. kam genau daher).
    // KULISSE (Kulissen-Integration 07.11.): Wandmaterial der PixelLab-Szene (Halle, Fels, Eis)
    // ohne deren Griffe und Volumen, laeuft mit der Kamera mit. Die Boden-/Top-out-Zonen von oben
    // ueberdecken gleich wieder, was hier oberhalb/unterhalb der Wandhoehe mitgemalt wird.
    ctx.save(); ctx.beginPath(); ctx.rect(wandX0,0,wandX1-wandX0,H); ctx.clip();
    const mitKulisse=kulisseZeichnen(versatzY);
    if(!mitKulisse){
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#413d38");g.addColorStop(1,"#242220");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }
    ctx.restore();
    if(bottomY<H+2){ const y0=Math.max(0,bottomY);
      ctx.fillStyle=pal.bodenA; ctx.fillRect(wandX0,y0,wandX1-wandX0,H-y0); }
    if(topY>-2){ const y1=Math.max(0,Math.min(H,topY));
      ctx.fillStyle=pal.dachA; ctx.fillRect(wandX0,0,wandX1-wandX0,y1); }

    // ================== FERNE FELSKULISSE/PARALLAX ENTFERNT (Chris, 13.10.,
    // docs/design/chris-feedback-breite-runde-13-10.md Abschnitt "Climbing" Punkt 7,
    // woertlich: "der leicht angehauchte 3D-Effekt beim Klettern wirkt komisch - da koennte
    // einem beim Zuschauen schlecht werden, dann evtl lieber doch in 2D bleiben" --
    // Entscheidung im Dokument: "climbing -> 2d") ==================
    // Hier stand bis zu dieser PR der GEGENTEILIGE Auftrag von frueher (Broadcast-Optik
    // Phase 5, Climbing-Audit-Fund 28.09., Klasse A): drei Bergsilhouetten-Baender HINTER
    // der Wand, die per Parallax (jede Schicht scrollt langsamer als die Wand selbst)
    // gezielt Tiefenwirkung erzeugen sollten -- "das Signal, das dem Auge 'das ist weit
    // weg, ich steige daran vorbei' sagt". Genau dieses Signal ist jetzt der gemeldete
    // Fehler, nicht mehr das Ziel: eine Schicht, die relativ zur Wand zurueckbleibt,
    // ist die klassische Ursache von Simulator-Uebelkeit (zwei widerspruechliche
    // Bewegungstiefen im selben Bild). Die Wand bleibt ohne jede Parallax-Kulisse bei ihrem
    // flachen Grund-Gradienten (zwei Zeilen oben) -- keine zusaetzliche Schicht, keine
    // Scroll-Rate, keine Tiefenillusion. Reine Zeichenaenderung: `scrollPx`/die Kachel-Werte
    // hatte ohnehin nie ein Leser in stepSpurt/tempoVon/MOTOREN.climbing.wert() -- bit-
    // identische Rangtreue vor/nach dieser PR (s. PR-Beschreibung, node scripts/miss-alle-
    // disziplinen.mjs 24 climbing).

    // ---- Schicht 1: Ueberhang-Schattierung, zehn gleich breite Baender von Wandfuss (0) zu
    // Top-out (1), Deckkraft linear zunehmend -- "die Wand wird nach oben steiler" ist jetzt
    // wortwoertlich "nach oben dunkler", exakt die Kletterrichtung.
    const UEBERHANG_BAENDER=10;
    for(let i=0;i<UEBERHANG_BAENDER;i++){
      const von=i/UEBERHANG_BAENDER, bis=(i+1)/UEBERHANG_BAENDER;
      const y0=camY(bis), y1=camY(von);           // camY faellt, wenn posFrac steigt
      if(y1<-20||y0>H+20)continue;
      const alpha=steigung*ZW_UEBERHANG_MAX*((i+1)/UEBERHANG_BAENDER);
      ctx.fillStyle="rgba(12,10,9,"+alpha.toFixed(3)+")";
      // KULISSEN-QS 08.11.: auf den Wandstreifen begrenzt (vorher W-breit) -- die Schattierung
      // gehoert zur Wandoberflaeche, nicht zu den neuen Boden-/Top-out-Zonen daneben.
      ctx.fillRect(wandX0,y0,wandX1-wandX0,Math.max(1,y1-y0));
    }
    // EISZAPFEN AM OBERSTEN UEBERHANG-BAND (Audit 4.2, nur Eisfall: "Eisfall mit blauem
    // Durchlicht und Eiszapfen am Ueberhang"). Reine Deko ueber die ganze Wandbreite verteilt,
    // unabhaengig von den zwoelf Routen -- kein `hindernisse`-Bezug.
    if(variante==="eis"){
      const topBandY=camY((UEBERHANG_BAENDER-1)/UEBERHANG_BAENDER);
      if(topBandY>-40&&topBandY<H+40){
        for(let i=0;i<9;i++){
          const ex=wandX0+(wandX1-wandX0)*((i+0.5)/9), el=10+bodenSaat(i+9500)*14;
          if(aDa("climbing_eiszapfen")){
            const im=aBild.climbing_eiszapfen, s=el/im.naturalHeight;
            ctx.drawImage(im,Math.round(ex-im.naturalWidth*s/2),Math.round(topBandY-2),im.naturalWidth*s,im.naturalHeight*s);
          } else {
            ctx.fillStyle="rgba(200,235,250,.55)";
            ctx.beginPath(); ctx.moveTo(ex-4,topBandY); ctx.lineTo(ex+4,topBandY); ctx.lineTo(ex,topBandY+el); ctx.closePath(); ctx.fill();
          }
        }
      }
    }
    // Riss-/Kantenlinien, dieselbe Koernung wie vorher (bodenSaat), nur um 90 Grad gedreht --
    // die Wand steht jetzt, sie liegt nicht mehr. SCROLLT JETZT MIT (Climbing-Audit-Fund
    // 28.09.): vorher waren x0/y0 reine Bildschirm-Bruchteile, unabhaengig von Kamera-Zoom
    // oder -Schwenk -- die Risse standen still, waehrend die Wand darunter fuhr, was die
    // Textur wie eine aufgeklebte Folie statt wie die Wand selbst aussehen liess. Derselbe
    // `scrollPx`-Trick wie bei der Felskulisse oben, aber RATE 1 (volles Tempo, wie die
    // Griffe/Kletterer selbst) -- die Risse sind Teil der Wandoberflaeche, nicht des
    // Hintergrunds, muessen also mit ihr mitlaufen. TILE_RISS deutlich groesser als H, damit
    // beim Kacheln nicht dieselben 22 Risse im selben Bildausschnitt doppelt auftauchen.
    if(!mitKulisse){
    ctx.save();
    // KULISSEN-QS 08.11.: Clip auf den Wandstreifen statt die ganze Leinwand (vorher 0,0,W,H).
    ctx.beginPath();ctx.rect(wandX0,0,wandX1-wandX0,H);ctx.clip();
    ctx.strokeStyle="rgba(0,0,0,.22)";ctx.lineWidth=1;
    {
      const vView=camViewV(), scrollPx=vView.oben*cam.zoom, TILE_RISS=H+240;
      for(let i=0;i<22;i++){
        // KULISSEN-QS 08.11.: x nur noch ueber den Wandstreifen gestreut (vorher fx*W).
        const fx=bodenSaat(i+900), fy=bodenSaat(i+940), len=40+bodenSaat(i+960)*70;
        const x0=wandX0+fx*(wandX1-wandX0), y0=(((fy*TILE_RISS-60-scrollPx)%TILE_RISS)+TILE_RISS)%TILE_RISS-60;
        const ang=(bodenSaat(i+980)-0.5)*0.9-0.3+Math.PI/2;
        ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x0+len*Math.cos(ang),y0+len*Math.sin(ang));ctx.stroke();
      }
    }
    ctx.restore();
    }

    // ---- WANDKANTEN links/rechts (Audit 4.2: "Wandkanten links und rechts ... Wand als Koerper,
    // nicht als Tapete"), nur innerhalb der sichtbaren Wandhoehe -- sonst liefen sie in die neuen
    // Boden-/Top-out-Zonen hinein, wo sie nichts mehr zu suchen haben.
    if(wallY1>wallY0){
      ctx.save(); ctx.beginPath(); ctx.rect(0,wallY0,W,wallY1-wallY0); ctx.clip();
      for(const [kx,innen] of [[wandX0,1],[wandX1,-1]]){
        ctx.fillStyle=pal.kante; ctx.fillRect(innen>0?kx:kx-7,wallY0,7,wallY1-wallY0);
        ctx.fillStyle=pal.kanteHell; ctx.fillRect(innen>0?kx:kx-2,wallY0,2,wallY1-wallY0);
      }
      ctx.restore();
    }

    // ---- LICHT (Audit 4.2: "Hallenscheinwerfer von oben, Felsschlucht mit Sonnenstreifen,
    // Eisfall mit blauem Durchlicht"). Innerhalb des Wandstreifens, ueber dem Material, unter den
    // Griffen (Schicht 3 unten zeichnet darueber).
    if(wallY1>wallY0){
      ctx.save(); ctx.beginPath(); ctx.rect(wandX0,wallY0,wandX1-wandX0,wallY1-wallY0); ctx.clip();
      const wallH=wallY1-wallY0;
      if(variante==="wand"){                            // Hallenscheinwerfer von oben
        for(const fx of [0.22,0.5,0.78]){
          const cx=wandX0+(wandX1-wandX0)*fx;
          const g=ctx.createLinearGradient(cx,wallY0,cx,wallY0+wallH*0.6);
          g.addColorStop(0,"rgba(255,246,210,.22)"); g.addColorStop(1,"rgba(255,246,210,0)");
          ctx.fillStyle=g; ctx.beginPath();
          ctx.moveTo(cx-6,wallY0); ctx.lineTo(cx+6,wallY0);
          ctx.lineTo(cx+46,wallY0+wallH*0.6); ctx.lineTo(cx-46,wallY0+wallH*0.6);
          ctx.closePath(); ctx.fill();
        }
      } else if(variante==="fels"){                     // Sonnenstreifen diagonal ueber den Fels
        ctx.strokeStyle="rgba(255,214,150,.22)"; ctx.lineWidth=14;
        for(let i=0;i<4;i++){
          const x0=wandX0+(wandX1-wandX0)*(i/3);
          ctx.beginPath(); ctx.moveTo(x0-40,wallY0); ctx.lineTo(x0+40,wallY1); ctx.stroke();
        }
      } else {                                          // blaues Durchlicht von der Seite
        const g=ctx.createLinearGradient(wandX1,0,wandX0,0);
        g.addColorStop(0,"rgba(190,230,255,.28)"); g.addColorStop(1,"rgba(190,230,255,0)");
        ctx.fillStyle=g; ctx.fillRect(wandX0,wallY0,wandX1-wandX0,wallH);
      }
      ctx.restore();
    }

    // ---- Schicht 2: zwoelf schwache Spaltentrenner -- bei zwoelf belegten Routen soll die
    // Bahnzugehoerigkeit trotz Kamera-Zoom lesbar bleiben (dasselbe Bild wie Fahrbahnlinien).
    // KULISSEN-QS 08.11.: y auf die sichtbare Wandhoehe begrenzt (vorher 0..H durchgehend).
    ctx.strokeStyle="rgba(255,255,255,.07)";ctx.lineWidth=1;
    for(let i=0;i<=n;i++){
      const x=wandX(i-0.5);
      ctx.beginPath();ctx.moveTo(x,wallY0);ctx.lineTo(x,wallY1);ctx.stroke();
    }

    // ---- Schicht 3: je Route Griffe, Sicherer, Seil und Exen.
    const routeBreite=BA().routeBreite||30;
    for(let bz=0;bz<n;bz++){
      const x=wandX(bz);
      // VOLUMEN: ein grosses graues Dreieck je Route (Audit 4.2: "Volumen als grosse Dreiecke in
      // Grau", genau die Form, die public/szenen/climbing/*.jpg schon zeigt). Reiner Vektor,
      // Position pseudo-zufaellig entlang der Route -- eigene bodenSaat-Indizes (+9000..+9150),
      // keine Kollision mit den Griff-Indizes (+1200+bz*37, max. ~1620) oder den Kreidespuren
      // unten (+9300..).
      { const vf=0.12+bodenSaat(bz+9000)*0.7, vy=camY(vf);
        if(vy>-60&&vy<H+60){
          const vx=x+(bodenSaat(bz+9050)-0.5)*routeBreite*1.6, vs=16+bodenSaat(bz+9090)*10;
          const vr=(bodenSaat(bz+9120)-0.5)*1.4;
          ctx.save(); ctx.translate(vx,vy); ctx.rotate(vr);
          ctx.fillStyle="rgba(0,0,0,.22)"; ctx.beginPath();
          ctx.moveTo(1.5,-vs+1.5); ctx.lineTo(vs*0.9+1.5,vs*0.55+1.5); ctx.lineTo(-vs*0.9+1.5,vs*0.55+1.5);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle="rgba(150,148,142,.55)"; ctx.beginPath();
          ctx.moveTo(0,-vs); ctx.lineTo(vs*0.9,vs*0.55); ctx.lineTo(-vs*0.9,vs*0.55);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle="rgba(255,255,255,.18)"; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(0,-vs); ctx.lineTo(vs*0.9,vs*0.55); ctx.stroke();
          ctx.restore();
        }
      }
      // KREIDESPUREN nahe ein paar Griffen (Audit 4.2, letzter Punkt). Eigene Indizes +9300..,
      // liest nur `griffe`/`camY` -- keine neue Motor-Groesse.
      ctx.fillStyle="rgba(255,255,255,.14)";
      for(let k=0;k<4;k++){ const gi=griffe.length?Math.floor(bodenSaat(bz*4+k+9300)*griffe.length):-1;
        const posFrac=gi>=0?griffe[gi]:null; if(posFrac==null)continue; const gy=camY(posFrac);
        if(gy<-20||gy>H+20)continue;
        const gx=x+(bodenSaat(gi+1200+bz*37)-0.5)*2*routeBreite+(bodenSaat(bz*4+k+9340)-0.5)*14;
        ctx.beginPath(); ctx.ellipse(gx,gy-9,3.2,2,0,0,6.283); ctx.fill();
      }
      // GRIFFE, x-Streuung wie vorher (bodenSaat), jetzt entlang y statt x. GRIFFART ALS
      // FORM (Bug 3 / Recherche C3): PR 2 hat fuenf Griffarten mit eigenem Sub-Skill
      // eingefuehrt (`HUERDEN_TYP(i)`), gezeichnet wurden bis hierhin zehn gleiche
      // Ellipsen -- Chris' "man soll einen Unterschied sehen, ob jemand eine meistert"
      // (13.09., s. CLAUDE.md) galt fuer die Wand nicht. `HUERDEN_TYP(i)`, NICHT
      // `BA().hindernisTypen` direkt, sonst zeigt die Wand das Grundlayout statt des fuer
      // dieses Spiel gewuerfelten Kurses (Ueberhang/Platte/Dach, s. `kurse` weiter oben).
      griffe.forEach((posFrac,i)=>{
        const y=camY(posFrac);
        if(y<-24||y>H+24)return;
        const gx=x+(bodenSaat(i+1200+bz*37)-0.5)*2*routeBreite;
        // ROUTENFARBE STATT GRAU, MIT SCHATTEN (Kulissen-QS 08.11., Audit 4.2: "Griffe farbig je
        // Route ... in der Routenfarbe und mit Schatten statt als graue Punkte"). Reine Zeichen-
        // aenderung -- `gx`/`y`/`typ`/die Form je Griffart bleiben wort fuer wort unveraendert,
        // nur `fillStyle` und eine Schatten-Ellipse davor sind neu. `KLETTER_ROUTE_FARBEN[bz%3]`,
        // NICHT `i%3`: die Farbe gehoert der ROUTE (bz), nicht dem einzelnen Griff -- deckt sich
        // mit den drei Routenfarben orange/gruen/violett der PixelLab-Rohszene.
        const typ=HUERDEN_TYP(i), rf=KLETTER_ROUTE_FARBEN[bz%3];
        ctx.fillStyle="rgba(0,0,0,.38)";
        ctx.beginPath();ctx.ellipse(gx+1.6,y+2.2,7,4.2,0,0,6.283);ctx.fill();
        ctx.fillStyle=i%2?rf.h:rf.d;
        if(typ==="TECHNIK"){                          // Leiste: flaches Rechteck
          ctx.fillRect(gx-7,y-1.5,14,3);
        } else if(typ==="WENDIGKEIT"){                // Sloper: halbe Kugel mit Glanz
          ctx.beginPath();ctx.arc(gx,y,7,Math.PI,0);ctx.closePath();ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.4)";
          ctx.beginPath();ctx.ellipse(gx-2,y-2,2.2,1.4,0,0,6.283);ctx.fill();
        } else if(typ==="WUCHT"){                     // Zange: hoher, schmaler Block
          ctx.fillRect(gx-3.5,y-8,7,16);
        } else if(typ==="ANTRITT"){                   // Dyno: zwei Griffe weit auseinander,
                                                       // Sprunglinie dazwischen
          ctx.beginPath();ctx.ellipse(gx-7,y,4,4,0,0,6.283);ctx.fill();
          ctx.beginPath();ctx.ellipse(gx+7,y,4,4,0,0,6.283);ctx.fill();
          ctx.strokeStyle="rgba(255,255,255,.45)";ctx.lineWidth=1;ctx.setLineDash([2,3]);
          ctx.beginPath();ctx.moveTo(gx-4,y);ctx.lineTo(gx+4,y);ctx.stroke();
          ctx.setLineDash([]);
        } else {                                      // Henkel mit Exe (STEHEN, deckt sich
                                                       // mit WAND_EXE_INDIZES): die
                                                       // urspruengliche Ellipse
          ctx.beginPath();ctx.ellipse(gx,y,8,6,0.35,0,6.283);ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.35)";
          ctx.beginPath();ctx.ellipse(gx-2,y-1,3,1.8,0.35,0,6.283);ctx.fill();
        }
      });

      // SICHERUNGSSTATION am Wandfuss. Bis zum Sicht-Audit 16.11. stand hier eine Strichfigur als
      // Sicherer (Gegencheck 3.6) -- die einzige gemalte Person neben lauter PixelLab-Figuren, im
      // Spiel als "Strichmaennchen" sofort sichtbar. Eine echte Sicherer-Figur waere ein neuer
      // Charakter (gesperrt, CLAUDE.md); stattdessen eine Requisite: Seilsack mit aufgeschossenem Seil
      // und Sicherungsgeraet am Bodenanker. Fuesse-Linie wie vorher (sy+17), Seil startet am Geraet.
      // Reine Zeichnung: `sy` und die Seil-/Exen-Geometrie darunter bleiben, wie sie waren.
      const sy=camY(0)+20;
      let seilY=sy-3;
      if(aDa("climbing_seilsack")){
        const ss=aBild.climbing_seilsack;
        ctx.drawImage(ss,Math.round(x-ss.naturalWidth/2),Math.round(sy+17-ss.naturalHeight));
        seilY=sy+17-ss.naturalHeight+6;
      } else {
        // Ersatz, solange das Bild laedt: aufgeschossenes Seil als drei Ringe, keine Person.
        ctx.strokeStyle="#5b6f9a";ctx.lineWidth=2;
        for(let r=0;r<3;r++){ctx.beginPath();ctx.ellipse(x,sy+12-r*3,9-r,3,0,0,6.283);ctx.stroke();}
        seilY=sy+4;
      }

      // KREIDEBEUTEL am Wandfuss (Audit 4.2: "Matten, Sicherer, Kreidebeutel ..."), nur an jeder
      // dritten Route -- Deko-Requisite, kein Einfluss auf Sicherer-/Seil-Geometrie oben.
      if(bz%3===0){
        if(aDa("climbing_kreidebeutel")){
          const kb=aBild.climbing_kreidebeutel;
          // links neben dem Seilsack (16 px halbe Breite), nicht mehr darin
          ctx.drawImage(kb,Math.round(x-18-kb.naturalWidth),Math.round(sy+17-kb.naturalHeight));
        } else {
          ctx.fillStyle="#3a3630"; ctx.beginPath();
          ctx.moveTo(x-13,sy+2); ctx.lineTo(x-7,sy+2); ctx.lineTo(x-6,sy+13); ctx.lineTo(x-15,sy+13);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle="rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(x-10,sy+1,3,2,0,0,6.283); ctx.fill();
        }
      }

      // SEIL vom Sicherer durch die bereits geklinkten Exen zum Kletterer. "Geklinkt" heisst
      // BUG 2 (Broadcast-Optik-Recherche 27.09., C2): `u.hoch` (die Hoechstmarke, nach der
      // tatsaechlich gewertet wird, s. stepSpurt/bahnRangliste()/MOTOREN.climbing.wert()),
      // NICHT `u.pos`. Nach einem Sturz sinkt `u.pos` auf die Exe darunter (ABRUTSCHEN,
      // stepSpurt) -- mit `u.pos` faerbten sich bereits geklinkte Exen dadurch wieder grau,
      // obwohl der Kletterer sie laengst kontrolliert erreicht hatte. `u.hoch` faellt nie.
      // Reiner Lesezugriff, keine neue Motor-Groesse.
      const u=LAEUFER.find(l=>Math.round(l.bahnZ)===bz);
      const hoch=u?Math.max(0,Math.min(1,(u.hoch??u.pos)||0)):0;
      // Live-Segment des Seils zum Kletterer selbst: die ANGEZEIGTE Position, inklusive der
      // Sturz-Animation aus Bug 3 (`climbAnzeigeAnteil`) -- sonst wuerde das Seil zur alten
      // Live-Position im selben Frame springen, waehrend die Figur noch sichtbar faellt.
      const live=u?climbAnzeigeAnteil(u):0;
      const punkte=[{x,y:seilY}];
      WAND_EXE_INDIZES.forEach(idx=>{
        const posFrac=griffe[idx]; if(posFrac==null||hoch<posFrac)return;
        punkte.push({x,y:camY(posFrac)});
      });
      if(u&&u.fertig==null)punkte.push({x,y:camY(live)});
      ctx.strokeStyle="rgba(230,225,210,.70)";ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(punkte[0].x,punkte[0].y);
      for(let i=1;i<punkte.length;i++)ctx.lineTo(punkte[i].x,punkte[i].y);
      ctx.stroke();

      // EXEN: kleine Karabinerform, faerbt sichtbar um, sobald geklinkt (Gegencheck-Wortlaut) --
      // und bleibt es, s. Bug-2-Kommentar oben (`hoch` statt `u.pos`).
      WAND_EXE_INDIZES.forEach(idx=>{
        const posFrac=griffe[idx]; if(posFrac==null)return;
        const y=camY(posFrac); if(y<-20||y>H+20)return;
        const geklinkt=hoch>=posFrac;
        ctx.strokeStyle=geklinkt?"#7fd858":"#9a9488";ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(x,y,4,6,0,0,6.283);ctx.stroke();
        if(geklinkt){ctx.fillStyle="rgba(127,216,88,.22)";ctx.beginPath();ctx.ellipse(x,y,4,6,0,0,6.283);ctx.fill();}
      });

      // ================== C4b: TOP-LAMPE (Broadcast-Optik-Recherche 27.09., Klasse A)
      // ==================
      // "eine Lampe wie das Zeit-Pad beim Speed": leuchtet in Teamfarbe, sobald diese Route
      // getoppt hat, daneben die bereits enthuellte Zielzeit -- `u.fertig` ist ein reiner
      // Lesezugriff (derselbe Zeitstempel, den bahnZeit()/bahnRangliste() fuer den Endstand
      // benutzen), keine neue Motor-Groesse. FESTE BILDSCHIRMHOEHE (`H*0.10`), NICHT am
      // Sicherer (`sy=camY(0)+20`): die Kamera folgt den Kletterern nach oben (`camY()`
      // haengt an `camViewV()`), sy waere also fast immer laengst aus dem Bild gescrollt,
      // genau in dem Moment, in dem ein Top-out ueberhaupt erst passiert (Sicht-QA-Fund,
      // s. PR-Beschreibung) -- eine Lampe, die niemand je sieht, waere keine Lampe.
      const lampX=x, lampY=H*0.10, getoppt=!!(u&&u.fertig!=null);
      const farbeSeite=u?(u.seite===0?css("--home"):css("--away")):"#7fd858";
      ctx.beginPath();ctx.arc(lampX,lampY,5,0,6.283);
      ctx.fillStyle=getoppt?farbeSeite:"#2a2e22"; ctx.fill();
      ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.lineWidth=1; ctx.stroke();
      if(getoppt){
        ctx.save();
        ctx.globalAlpha=0.30+0.25*Math.abs(Math.sin(buehneT*4));
        ctx.fillStyle=farbeSeite;
        ctx.beginPath();ctx.arc(lampX,lampY,9,0,6.283);ctx.fill();
        ctx.restore();
        const zielTxt=bahnZeitText(bahnSpanneAnzeige(bahnZeit(u)));
        ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=farbeSeite;
        ctx.textAlign="center"; ctx.fillText("TOP "+zielTxt,lampX,lampY-11);
      }
    }

    // ================== C4a: DUELL-BAND (Broadcast-Optik-Recherche 27.09., Klasse A)
    // ==================
    // Sechs Paare (`Math.floor(bahnZ/2)`, dieselbe Paarbildung wie `druckQuelle:"duell"`,
    // s. BAHN_ART.climbing-Kommentar) klettern auf gespiegelten Routen -- das ist laengst
    // Rock-Master-/Speed-Bildsprache, nur bisher nicht gezeigt. Ein Kaestchen zwischen den
    // beiden Routen eines Paars zeigt den Vorsprung des Fuehrenden IN GRIFFEN der
    // Hoechstmarke (`u.hoch`, dieselbe spoilerfreie Groesse wie beim Seil/den Exen oben),
    // in dessen Teamfarbe, grau bei Gleichstand. Eigener Durchlauf NACH dem Pro-Route-Block
    // oben, weil er BEIDE Routen eines Paars gleichzeitig braucht.
    // FESTE BILDSCHIRMHOEHE (`H*0.145`), NICHT am Sicherer (`camY(0)+50`): derselbe
    // Scroll-Befund wie bei der Top-Lampe (s. Kommentar dort) -- gegen Ende eines engen
    // Rennens, wenn das Band am meisten erzaehlt, waere `camY(0)` laengst nach oben aus dem
    // Bild gewandert. Unter der Top-Lampen-Reihe (`H*0.10`), damit sich beide nicht
    // ueberlappen.
    const bandY=H*0.145;
    for(let p=0;p<Math.floor(n/2);p++){
      const bzA=p*2, bzB=p*2+1;
      const a=LAEUFER.find(l=>Math.round(l.bahnZ)===bzA);
      const b=LAEUFER.find(l=>Math.round(l.bahnZ)===bzB);
      if(!a||!b)continue;
      const xA=wandX(bzA), xB=wandX(bzB), midX=(xA+xB)/2;
      const griffZahl=(hochVal)=>griffe.filter(pos=>hochVal>=pos).length;
      const gA=griffZahl(Math.max(0,Math.min(1,(a.hoch??a.pos)||0)));
      const gB=griffZahl(Math.max(0,Math.min(1,(b.hoch??b.pos)||0)));
      const diff=gA-gB;
      const fuehrtA=diff>0, fuehrtB=diff<0;
      const farbe=fuehrtA?(a.seite===0?css("--home"):css("--away"))
        :fuehrtB?(b.seite===0?css("--home"):css("--away")):"rgba(230,225,210,.55)";
      ctx.fillStyle="rgba(10,8,6,.62)"; ctx.fillRect(midX-17,bandY-9,34,18);
      ctx.strokeStyle=farbe; ctx.lineWidth=1.3; ctx.strokeRect(midX-17,bandY-9,34,18);
      ctx.font="800 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=farbe;
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(diff===0?"=":(diff>0?"+":"")+diff,midX,bandY+1);

      // C5 (Broadcast-Optik-Recherche 27.09., Klasse A): EXE-SPLITS. Sobald der ZWEITE
      // Partner eines Paars eine der drei WAND_EXE_INDIZES-Exen zum ersten Mal klinkt
      // (`vizExeT[k]` bei BEIDEN gesetzt, s. stepClimbing()), erscheint fuer
      // EXE_SPLIT_DAUER Buehnensekunden eine Delta-Einblendung neben dieser Exe, in
      // Teamfarbe des Schnelleren -- "Exe 2 · +1,4 s" (Doku). `bahnSpanneAnzeige()`
      // rechnet dieselbe Sim->Zuschauer-Umrechnung, die jede andere Bahnzeit auf dieser
      // Buehne schon benutzt (s. bahnZeitText-Kommentar oben).
      WAND_EXE_INDIZES.forEach((idx,k)=>{
        const posFrac=griffe[idx]; if(posFrac==null)return;
        const tA=a.vizExeT&&a.vizExeT[k], tB=b.vizExeT&&b.vizExeT[k];
        if(tA==null||tB==null)return;
        const zweiterT=Math.max(tA,tB);
        if(rennT-zweiterT>=EXE_SPLIT_DAUER)return; // laengst wieder ausgeblendet
        const y=camY(posFrac); if(y<-20||y>H+20)return;
        const deltaSim=Math.abs(tA-tB);
        const deltaTxt=bahnZeitText(bahnSpanneAnzeige(deltaSim));
        const schnellerFarbe=(tA<tB?a:b).seite===0?css("--home"):css("--away");
        ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=schnellerFarbe;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText("Exe "+(k+1)+" · +"+deltaTxt,midX,y-14);
      });
    }

    // ---- Countdown (Bug 1, Broadcast-Optik-Recherche 27.09., C1; UEBERARBEITET
    // Climbing-Audit-Fund, Broadcast-Optik Phase 5, 28.09., Klasse A): der Opus-Audit
    // verglich Climbing direkt mit dem Nachbarn Breaking und fand die bisherige Fassung --
    // 12px System-UI, kein Rahmen, 65 % Deckkraft, unten rechts -- "eine kaum sichtbare
    // Ecknotiz", waehrend Breaking "wie echte TV-Grafik" liest. Ersetzt durch dieselbe
    // Kastenform, die die Basketball-Wurfuhr (zeichneShotClock(), s. dort) fuer denselben
    // Anwendungsfall -- eine ablaufende Uhr, die der Zuschauer im Blick behalten soll --
    // im selben Paket schon zeigt: gefuellte Box mit Rahmen, fette Ziffern, rot und
    // pulsierend sobald es knapp wird, statt reinem Text auf der Felswand. Position bleibt
    // unten rechts (dort steht bei Climbing nichts im Weg, s. PR-Beschreibung/Screenshot-
    // Gegenprobe) -- rein die GROESSE und die Box machen aus der Notiz eine Anzeige.
    {
      const zl=BA().zeitlimit;
      const boxW=104, boxH=36, bx=W-14-boxW, by=H-14-boxH;
      ctx.save();
      ctx.textAlign="center";ctx.textBaseline="alphabetic";
      // OHNE ZEITLIMIT (18.11.): statt einer Restzeit, die es nicht mehr gibt, zaehlt die Box, wie
      // viele schon oben sind -- dieselbe Stelle, dieselbe Kastenform.
      if(!zl){
        const oben=LAEUFER.filter(u=>u.fertig!=null&&!u.raus).length, alle=LAEUFER.length;
        ctx.fillStyle="rgba(17,24,35,.82)"; ctx.fillRect(bx,by,boxW,boxH);
        ctx.strokeStyle="rgba(255,255,255,.4)"; ctx.lineWidth=1.4; ctx.strokeRect(bx,by,boxW,boxH);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(255,255,255,.78)";
        ctx.fillText("OBEN",bx+boxW/2,by+12);
        ctx.font="800 19px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff";
        ctx.fillText(oben+" / "+alle,bx+boxW/2,by+31);
      } else if(zl){
        const restEcht=Math.max(0,zl-rennT)*zeitFaktor();
        const mm=Math.floor(restEcht/60), ss=Math.floor(restEcht%60);
        const knapp=restEcht<=10;
        ctx.fillStyle=knapp
          ?("rgba(198,42,48,"+(0.75+0.25*Math.abs(Math.sin(rennT*6))).toFixed(3)+")")
          :"rgba(17,24,35,.82)";
        ctx.fillRect(bx,by,boxW,boxH);
        ctx.strokeStyle=knapp?"#fff":"rgba(255,255,255,.4)"; ctx.lineWidth=1.4;
        ctx.strokeRect(bx,by,boxW,boxH);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(255,255,255,.78)";
        ctx.fillText("ZEITLIMIT",bx+boxW/2,by+12);
        ctx.font="800 19px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff";
        ctx.fillText(mm+":"+String(ss).padStart(2,"0"),bx+boxW/2,by+31);
      } else {
        // Fallback, falls `zeitlimit` einmal fehlt (Sonden/Fallback-Rezepte): weiterhin klar
        // als inaktiv erkennbar, statt eine Zeit zu behaupten, die es nicht gibt.
        ctx.fillStyle="rgba(17,24,35,.6)"; ctx.fillRect(bx,by,boxW,boxH);
        ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.lineWidth=1; ctx.strokeRect(bx,by,boxW,boxH);
        ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(230,225,210,.6)";
        ctx.fillText("ZEITLIMIT",bx+boxW/2,by+16);
        ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(230,225,210,.5)";
        ctx.fillText("kein Limit",bx+boxW/2,by+29);
      }
      ctx.restore();
    }
    ctx.textAlign="left";
  }

