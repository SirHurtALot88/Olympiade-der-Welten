  // EIGENE HEBEBUEHNE (Ziel 1, 10.09.) statt des Allzweck-Podests oben — Chris' Sicht-QA-
  // Screenshot-Befund: "generischer dunkler Buehnenboden" fuer eine Sportart mit einer
  // sehr konkreten, jedem bekannten Kulisse. Wettkampfplattform, drei Kampfrichterlampen,
  // Anzeigetafel (liest ausschliesslich letzterHebenZug, dieselbe Quelle wie die Textkarte
  // in zeichneHeben()), Kreide-/Magnesiakiste, Hantelstaender, Publikumssilhouetten.
  //
  // POLITUR-RUNDE 22.09. (Chris, dringend: "gewichtheben bitte dringend die arena bzw
  // buehne verbessern und die darstellung optisch noch schoener gestalten" — kein
  // Einzelfehler, allgemeine optische Aufwertung im Vergleich zu den spaeter gebauten
  // Buehnen wie Fechten/Speed-Schach/Eiskunstlauf/Showcase, die alle ein eigenes
  // Buehnenbild mit Requisiten/Scheinwerfern/Publikum bekommen haben). Sicht-QA-Befund am
  // Screenshot: die 26 Publikums-Punkte (#1c1f27 auf #14171d-Grund) unterschieden sich
  // kaum vom Hintergrund und lasen sich wie "verstreute graue Punkte", nicht wie ein
  // Publikum; bodenHeben() hatte KEINE Lichtfuehrung (bodenBuehne/bodenEis tragen das
  // Drei-Kegel-Muster; Tennis/Wettessen/I-Spy verzichten bewusst darauf, haben aber
  // eigenes Platz-/Kerzen-/Lampenlicht, s. Kommentar bei den Kegeln unten); die Plattform
  // war eine reine Flaeche ohne Wettkampf-Zierstreifen/Riffelung; der Hantelstaender ohne
  // Quertraeger/Grundplatte war leicht mit einem Stuhl zu verwechseln. Alle vier Punkte
  // rein optisch behoben, WIEDERVERWENDET wird dabei bewusst dasselbe Muster, das die
  // anderen Buehnen schon zeigen (Drei-Kegel wie bodenBuehne()/bodenEis(), Rang-mit-Gang-
  // Linien wie bodenBuehne()s Zuschauerblock) statt neuer Pixel-Art-Assets (s.
  // public/sprites/ — dort gibt es keine wiederverwendbaren Publikums-/Scheinwerfer-
  // Sprites, alle Buehnen-Kulissen sind reine Canvas-Primitiven, dasselbe Prinzip bleibt
  // hier gewahrt). NICHTS an der Zweikampf-Logik/wert()/Wertung angefasst — reine
  // Zeichenroutine, gegengemessen mit scripts/miss-alle-disziplinen.mjs (s. PR-Beschreibung).
  let hebenPublikumAn=false; // rein praesentational, s. bodenBuehne() oben fuer den Stop.
  function bodenHeben(){
    if(!hebenPublikumAn){ tonLoopStart("gewichtheben"); hebenPublikumAn=true; }
    // `art` NUR fuer die Versuchsuhr-Zeile der Anzeigetafel (Paket B, B1, s. dort) --
    // dieselbe BB()-Quelle, die jede andere Uhr dieser Buehne schon liest (z.B.
    // updateHudBuehne()), rein lesend, kein rr().
    const art=BB();
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): fuer das LIVE
    // laufende Hantel-Duell der Kopfstreifen der PixelLab-Szenen (Hafen, Oase, Lagerhalle) als
    // Hintergrund der Tribuene, darunter ihr Boden. Ersetzt Verlauf, Tribuenenflaeche und
    // Rueckwand; die Zuschauerreihen (wippen mit dem Heben) und die Plattform bleiben.
    const mitKulisse=kulisseZeichnen();
    if(!mitKulisse){
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#181c24");g.addColorStop(0.55,"#101319");g.addColorStop(1,"#0a0b0e");
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    } else {
      // Duell-Zeile und Kilo-Anzeige stehen frei ueber dem Kopfstreifen (Himmel der Oase ist hell)
      const kopf=ctx.createLinearGradient(0,0,0,130);
      kopf.addColorStop(0,"rgba(8,6,12,.55)");kopf.addColorStop(1,"rgba(8,6,12,0)");
      ctx.fillStyle=kopf;ctx.fillRect(0,0,W,130);
    }
    // PUBLIKUMS-REAKTION. Merge 01.10. (PR #1007 auf main): die frueheren 26 Punkt-
    // Silhouetten sind durch die Tribuene weiter unten ersetzt; die H3-Reaktion unten wirkt
    // seitdem unveraendert auf deren Zuschauerreihen (s. zuschauerReihe()).
    //
    // H3 (Broadcast-Optik-Recherche 27.09., Klasse A): PUBLIKUM REAGIERT AUF DIE PHASE
    // (Doku Abschnitt 4: "Silhouetten wippen im Takt" beim Antritt, stehen still beim Zug,
    // springen einmal beim gueltigen Versuch). Liest ausschliesslich `zug.u.vizPhase`
    // (stepHeben(), bereits reveal-/phasengegatet, dieselbe Quelle wie die Kampfrichter-
    // lampen/Textkarte weiter unten in dieser Funktion) und `zug.u.vizPhaseT` (derselbe
    // Phasen-eigene Timer, den stepHeben() ohnehin fuehrt -- kein neues Feld noetig).
    // `zug.r.gueltig` ist zu diesem Zeitpunkt bereits enthuellt (dieselbe Zahl, die die
    // Lampen/H1-Kaestchen weiter unten faerben), also kein Spoiler.
    const hebenZug=letzterHebenZug;
    const hebenPhase=hebenZug?hebenZug.u.vizPhase:null;
    // ANTRITT: Klatschrhythmus im Bild -- eine gemeinsame, schnelle Wippbewegung alle
    // Silhouetten, synchron zum "klatschen"-Ton (s. Trigger in zeichneHeben()).
    const klatschWippe=hebenPhase==="antritt"?Math.abs(Math.sin(buehneT*2*Math.PI*4.2))*2.2:0;
    // HOCH (gueltiger Versuch): ein einmaliger, abklingender Sprung genau beim Betreten der
    // Phase -- `vizPhaseT` startet bei 0 und waechst, exakt das Fenster, das gebraucht wird.
    const hebenSprung=(hebenPhase==="hoch")
      ?Math.max(0,Math.sin(Math.min(1,(hebenZug.u.vizPhaseT||0)/0.30)*Math.PI))*5:0;
    // ABLAGE nach einem ECHTEN Fehlversuch (nicht nach einer erfolgreichen Haltephase):
    // ein kurzes, abklingendes Absacken -- das "Raunen" im Bild.
    const hebenDroop=(hebenPhase==="ablage"&&hebenZug&&!hebenZug.r.gueltig)
      ?Math.max(0,1-(hebenZug.u.vizPhaseT||0)/0.35)*3:0;
    const publikumDy=-klatschWippe-hebenSprung+hebenDroop;

    // WETTKAMPFPLATTFORM-Geometrie vorgezogen — die Tribuene unten braucht platY, um genau
    // bis an den Plattform-Schatten heranzureichen, ohne zu ueberlappen.
    const platY=H*0.40, platW=W*0.46, platH=H*0.40;

    // TRIBUENE STATT VERSTREUTER PUNKTE: ein deutlich hellerer Rang-Block oben (dasselbe
    // "Block mit Gang-Linien"-Muster wie bodenBuehne()s Zuschauerraum, hier oben statt
    // unten, weil die Plattform hier mittig sitzt) mit ZWEI Sitzreihen aus Kopf+Rumpf statt
    // anonymer Punkte — in einer kleinen Farbpalette fuer Vielfalt, deutlich heller als der
    // Hintergrund, damit sie als Publikum lesbar bleiben.
    //
    // MITTLERE RUECKWAND OHNE PUBLIKUM (Merge 01.10.): die erste Fassung (22.09.) liess nur
    // die oberen ~35 % frei, fuer die damalige Duellstand-Zeile bei H*0.10. Seitdem stehen in
    // der Mittelspalte ueber der Plattform VIER Textebenen bis hinunter auf H*0.33 (Duell-
    // Zeile H*0.155, Bedarfszeile H*0.183, kuehn-/kg-Kopfzeile H*0.20/0.245 ueber den Hebern
    // bei HEBEN_SPALTE 0.38/0.62, Versuchsuhr+Balken+"Zuletzt" H*0.27..0.33) -- die zweite
    // Sitzreihe lag genau hinter Uhrbalken und "Zuletzt"-Zeile, die Koepfe liefen durch den
    // Text (Playwright-Abgleich gegen main). Deshalb ist die Mitte W*0.29..0.71 jetzt eine
    // dunkle Buehnen-Rueckwand (wie die Sponsorwand hinter einer echten IWF-Plattform), das
    // Publikum sitzt auf den beiden Fluegeln -- genau ueber den Teambaenken aus #1089, die
    // links/rechts der Plattform stehen. Die Scheinwerfer bei W*0.30/0.70 rahmen die Wand.
    const tribueneH=H*0.34;
    const wandX0=W*0.29, wandX1=W*0.71;
    if(!mitKulisse){
    ctx.fillStyle="#20242e"; ctx.fillRect(0,0,W,tribueneH);
    ctx.strokeStyle="rgba(255,255,255,.07)"; ctx.lineWidth=1;
    for(let i=1;i<12;i++){ ctx.beginPath(); ctx.moveTo(i*W/12,0); ctx.lineTo(i*W/12,tribueneH); ctx.stroke(); }
    ctx.fillStyle="#13161c"; ctx.fillRect(wandX0,0,wandX1-wandX0,tribueneH);
    ctx.strokeStyle="rgba(255,255,255,.09)"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(wandX0+0.5,0); ctx.lineTo(wandX0+0.5,tribueneH);
    ctx.moveTo(wandX1-0.5,0); ctx.lineTo(wandX1-0.5,tribueneH); ctx.stroke();
    }
    const TRIB_FARBEN=["#6b7690","#8a7a63","#6f8878","#8a6b76","#5f7488"];
    const zuschauerReihe=(rowY,n,r,phase)=>{
      for(let i=0;i<n;i++){
        const px=(i+0.5)*W/n, py=rowY+Math.sin(i*2.1+phase)*3+publikumDy;
        if(px+r*1.2>wandX0&&px-r*1.2<wandX1)continue; // Mitte bleibt Rueckwand, s. oben
        ctx.fillStyle=TRIB_FARBEN[i%TRIB_FARBEN.length];
        ctx.beginPath();ctx.ellipse(px,py+r*0.9,r*1.15,r*0.7,0,0,Math.PI*2);ctx.fill(); // Rumpf
        ctx.fillStyle="#d9c3a0";
        ctx.beginPath();ctx.arc(px,py,r*0.6,0,Math.PI*2);ctx.fill(); // Kopf
      }
    };
    zuschauerReihe(tribueneH*0.60,26,6,0);
    zuschauerReihe(tribueneH*0.92,32,7,1.4);
    ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(0,tribueneH); ctx.lineTo(W,tribueneH); ctx.stroke();

    // HALLENDACH: dunkler Traeger ganz oben mit drei Lampenpunkten — die Lichtquellen der
    // Scheinwerferkegel direkt darunter.
    ctx.fillStyle="#0c0e12"; ctx.fillRect(0,0,W,6);
    [W*0.30,W*0.5,W*0.70].forEach(x=>{
      ctx.fillStyle="#3a3f4c"; ctx.beginPath(); ctx.arc(x,6,3.5,0,Math.PI*2); ctx.fill();
    });

    ctx.fillStyle="#3a3f4c";
    ctx.fillRect(W/2-platW/2-4,platY-4,platW+8,platH+8);
    const pg=ctx.createLinearGradient(0,platY,0,platY+platH);
    pg.addColorStop(0,"#d8cfa8");pg.addColorStop(1,"#b9ad82");
    ctx.fillStyle=pg;
    ctx.fillRect(W/2-platW/2,platY,platW,platH);
    ctx.strokeStyle="#8f8560";ctx.lineWidth=2;
    ctx.strokeRect(W/2-platW/2,platY,platW,platH);
    // WETTKAMPF-ZIERSTREIFEN, wie die farbige Bordueré echter IWF-Plattformen, plus eine
    // diagonale Riffelung (Gummimatte statt glatter Flaeche) — Materialtreue fuer die
    // Plattform selbst, ergaenzend zur bereits vorhandenen IWF-Scheibenfarbstaffel an der
    // Hantel (s. HEBEN_SCHEIBEN_STUFEN/IWF_FARBEN oben).
    ctx.strokeStyle="rgba(192,57,43,.55)"; ctx.lineWidth=3;
    ctx.strokeRect(W/2-platW/2+5,platY+5,platW-10,platH-10);
    ctx.save();
    ctx.beginPath(); ctx.rect(W/2-platW/2,platY,platW,platH); ctx.clip();
    ctx.strokeStyle="rgba(143,133,96,.30)"; ctx.lineWidth=1;
    for(let i=-2;i<14;i++){
      ctx.beginPath();
      ctx.moveTo(W/2-platW/2+i*16, platY+platH);
      ctx.lineTo(W/2-platW/2+i*16+platH, platY);
      ctx.stroke();
    }
    ctx.restore();

    // SCHEINWERFERKEGEL AUF DIE PLATTFORM: drei Kegel von den Dachlampen, dasselbe Muster
    // wie bodenBuehne()/bodenEis() (bislang hatte bodenHeben() gar keine Lichtfuehrung;
    // Nachpruefung 01.10.: bodenTennis()/bodenWettessen()/bodenSchatzsuche() verzichten zwar
    // ebenfalls auf Kegel, aber bewusst und mit eigenem Licht -- Freiplatz, Kerzen-/
    // Lampenlicht -- die Halle hier hatte keins) — neutral-kaltes Hallenlicht statt bodenBuehne()s warmem
    // Theaterlicht, weil eine Wettkampfhalle keine Show ist. Alle drei laufen auf denselben
    // Punkt auf der Plattform zusammen, dort wo Hantel und Heber stehen.
    [W*0.30,W*0.5,W*0.70].forEach(x=>{
      const s=ctx.createRadialGradient(x,6,4,x,platY+platH*0.35,W*0.22);
      s.addColorStop(0,"rgba(224,234,248,.16)");s.addColorStop(1,"rgba(224,234,248,0)");
      ctx.fillStyle=s;
      ctx.beginPath();ctx.moveTo(x,6);ctx.lineTo(x-64,platY+platH*0.55);ctx.lineTo(x+64,platY+platH*0.55);
      ctx.closePath();ctx.fill();
    });
    // Heller Lichtfleck DIREKT AUF der Plattform — der eigentliche "Kegel trifft die
    // Hantel"-Effekt, additiv ueber die Matte gelegt, auf die Plattformflaeche geclippt.
    ctx.save();
    ctx.beginPath(); ctx.rect(W/2-platW/2,platY,platW,platH); ctx.clip();
    const poolG=ctx.createRadialGradient(W/2,platY+platH*0.42,4,W/2,platY+platH*0.42,platW*0.36);
    poolG.addColorStop(0,"rgba(255,250,235,.28)"); poolG.addColorStop(1,"rgba(255,250,235,0)");
    ctx.fillStyle=poolG;
    ctx.fillRect(W/2-platW/2,platY,platW,platH);
    ctx.restore();
    // DREI KAMPFRICHTERLAMPEN ueber der Plattform — weiss/rot je nach zug.r.gueltig. Das
    // ist die IWF-Geste, die es heute nur als "✓ gültig"-Text gibt (bleibt zusaetzlich
    // bestehen, s. zeichneHeben() Textkarte).
    //
    // G2 (Fable-Ideen 30.09., Politur A, Klasse A): "DREI KAMPFRICHTER, DREI LAMPEN, EIN
    // KNAPP!". Bisher schalteten alle drei Lampen gemeinsam weiss/rot (reiner Binaerwurf
    // r.gueltig). `r.marge` (= Schwelle minus Wurf, s. hebeUebung()) ist reine Anzeige-
    // ableitung desselben, bereits gezogenen `rr()`-Wurfs -- kein zweiter Zufallszug, keine
    // neue Formel, derselbe gueltig-Wert wie bisher bleibt die Wertungsgrundlage. Bei einem
    // KNAPPEN Urteil (Marge nahe der Schwelle) zeigen zwei Lampen sofort die Mehrheit, die
    // DRITTE (abweichende) schaltet erst 0,4s spaeter um ("Kampfrichter uneins") --
    // `zug._revealT` ist derselbe Enthuellungs-Zeitstempel, den jeder andere Lampen-/
    // Tafel-Wechsel dieser Buehne ohnehin schon reveal-gegatet liest.
    const zug=letzterHebenZug;
    const gueltig=zug?zug.r.gueltig:null;
    const marge=zug?zug.r.marge:null;
    const KNAPP_SCHWELLE_GUELTIG=0.15, KNAPP_SCHWELLE_UNGUELTIG=-0.10;
    const KNAPP_VERZOEGERUNG=0.4;
    let dissentIdx=null, mehrheitWeiss=gueltig;
    if(gueltig!=null && marge!=null){
      if(gueltig && marge<=KNAPP_SCHWELLE_GUELTIG){ mehrheitWeiss=true; dissentIdx=2; }
      else if(!gueltig && marge>=KNAPP_SCHWELLE_UNGUELTIG){ mehrheitWeiss=false; dissentIdx=0; }
    }
    const seitEnthuellung=zug?(buehneT-(zug._revealT||0)):0;
    const dissentAktiv=dissentIdx!=null && seitEnthuellung>=KNAPP_VERZOEGERUNG;
    const lampY=platY-24;
    [-1,0,1].forEach((i,idx)=>{
      const lx=W/2+i*22;
      const lampenWeiss=gueltig==null?null:((dissentAktiv&&idx===dissentIdx)?!mehrheitWeiss:mehrheitWeiss);
      ctx.beginPath();ctx.arc(lx,lampY,7,0,Math.PI*2);
      ctx.fillStyle=lampenWeiss==null?"#3a3d46":(lampenWeiss?"#f2ede0":"#c0392b");
      ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle="#15161a";ctx.stroke();
      if(lampenWeiss!=null){
        ctx.save();ctx.globalAlpha=0.5;ctx.fillStyle=lampenWeiss?"#fff9e8":"#ff5b45";
        ctx.beginPath();ctx.arc(lx,lampY,12,0,Math.PI*2);ctx.fill();ctx.restore();
      }
    });
    // "KAMPFRICHTER UNEINS" — Hinweistext, nur waehrend die abweichende Lampe tatsaechlich
    // zeigt (also erst nach der 0,4s-Verzoegerung, dasselbe Fenster wie oben).
    if(dissentAktiv){
      ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";ctx.fillStyle="#c7ccd6";
      ctx.fillText(gueltig?"knapp gültig — Kampfrichter uneins":"so knapp ungültig",W/2,lampY-14);
    }
    // ANZEIGETAFEL oben rechts: Uebung, Versuch, angesagte kg — liest ausschliesslich
    // letzterHebenZug, dieselbe Datenquelle wie die Textkarte in zeichneHeben().
    // tafelY unter der HTML-Team-Karte oben rechts (".card"/aufgetreten-Zeile, DOM-Overlay
    // ausserhalb des Canvas) statt darueber — sonst kollidieren beide Textbloecke, s.
    // Sicht-QA-Screenshot dieses PRs (docs/design/gewichtheben-nachher-10-09.png, erste
    // Fassung).
    // TAFELHOEHE (Broadcast-Audit Runde 2, 30.09., Punkt 26): 80 -> 98px, weil die
    // "Naechster"-Zeile unten jetzt zweizeilig ist (s. dort) -- ohne die zusaetzlichen
    // 18px liefe die "zieht nach"-Zeile aus dem Kasten.
    // 98 -> 122px (Paket B, B1, 06.10.): die Versuchsuhr zieht aus der Bannerzone in genau
    // diese Tafel (s. Kommentar beim neuen VERSUCHSUHR-Block unten) und braucht eine eigene
    // Zeile -- alle Zeilen darunter ruecken um denselben TAFEL_UHR_SHIFT nach unten, damit
    // keine zwei Zeilen uebereinander landen. CANVAS-RAND GEPRUEFT (B1-Auftrag): tafelX+
    // tafelW = W-146+132 = W-14, bleibt bei jeder Breite 14px innerhalb des Canvas rechts;
    // die Hoehe reicht jetzt bis tafelY+122=186 -- etwas TIEFER als die Plattform-Schattenkante
    // (platY-4=184) reicht, aber das liegt in einer ganz anderen Spalte: die Plattform sitzt
    // bei X 331-909 (W/2±platW/2, s. bodenHeben() weiter unten), die Tafel bei X 1094-1226 --
    // keine X-Ueberschneidung, also auch keine Y-Kollision trotz der paar Pixel Ueberlapp.
    const TAFEL_UHR_SHIFT=24;
    // SEITENRAND (05.12.): liegt die Tafel unter dem Kartenstapel der App (rechts), rutscht sie unter dessen Unterkante (Host: __arena.seitenRand).
    const tafelX=W-146, tafelW=132, tafelH=98+TAFEL_UHR_SHIFT;
    const tafelY=(SEITEN_RAND_R>0&&tafelX+tafelW>W-SEITEN_RAND_R)?Math.min(H*0.40,Math.max(64,SEITEN_UNTEN_R+4)):64;
    ctx.fillStyle="#0c0d10";ctx.fillRect(tafelX,tafelY,tafelW,tafelH);
    ctx.strokeStyle="#3a3d46";ctx.lineWidth=1;ctx.strokeRect(tafelX,tafelY,tafelW,tafelH);
    // GOLDENER ZIERSTREIFEN oben, wie die goldene Bandenkante bei bodenEis() — dasselbe
    // Akzent-Prinzip, hier auf die Anzeigetafel uebertragen, damit sie zur restlichen
    // Buehnen-Goldakzentuierung passt statt als reine Graubox zu stehen.
    ctx.strokeStyle="rgba(242,195,77,.75)";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(tafelX,tafelY+1);ctx.lineTo(tafelX+tafelW,tafelY+1);ctx.stroke();
    ctx.textAlign="left";ctx.textBaseline="middle";
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillStyle="#f2c34d";
    ctx.fillText(zug?(zug.r.uebung==="reissen"?"REISSEN":"STOSSEN"):"—",tafelX+10,tafelY+16);
    ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#c7ccd6";
    ctx.fillText(zug?("Versuch "+zug.r.versuch+"/"+hebenVersucheAnzahl()):"wartet",tafelX+10,tafelY+32);
    ctx.font="700 16px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
    ctx.fillText(zug?(sinclairAnzeige(zug.r.kg,zug.u.groesse)+" kg"):"—",tafelX+10,tafelY+46);
    // VERSUCHSUHR ALS TAFEL-ZEILE (Broadcast-Sendungsrhythmus Paket B, B1, 06.10.): zog
    // bisher zentriert in die Bannerzone (zeichneHeben(), uhrY=H*0.27) -- GENAU dort, wo
    // auch #bbugcallout erscheint (positioniereCallout() legt den Banner unter #bbug, der
    // bei schmalen Fensterbreiten bis zu 44% der Leinwandhoehe braucht, s. Kommentar bei
    // kuerBahn() weiter oben); die Fuellgrafik verschwand dadurch jedesmal, wenn ein
    // Highlight-Banner kam. Die Anzeigetafel hier ist ein HTML-unabhaengiger Fixpunkt oben
    // rechts, derselbe Ort, an dem Uebung/Versuch/kg schon kollisionsfrei stehen -- keine
    // neue Uhr, nur derselbe Rest/Fortschritt wie vorher (buehneAkt/art.rundenDauer,
    // zeitFaktor() fuer die ECHTE Sekunde, dasselbe Muster wie updateHudBuehne()). Schrift
    // 12px (Auftrag: "mindestens 12px", vorher 9,5px), letzte Sekunde rot statt Gold.
    // KEIN sfx("gewichtheben","hupe"): dieser Ton liegt im TON_KATALOG ausdruecklich im
    // Sandsack-Finale-Abschnitt ("ein echtes Spiel loest sie nie aus", s. dort) -- ein
    // echtes Spiel loest sie HIER ausgeloest haette genau diesen Satz falsch gemacht und
    // die beiden laut Auftrag strikt getrennten Pakete doch vermischt. Rein visuell bleibt
    // der Fix vollstaendig additiv, ohne das reservierte Sandsack-Geraeusch anzutasten.
    {
      const restEcht=Math.max(0,buehneAkt*zeitFaktor());
      const fortschritt=Math.max(0,Math.min(1,1-buehneAkt/(art.rundenDauer||1)));
      const letzteSekunde=restEcht<1;
      ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=letzteSekunde?"#e3523f":"#d6ac36";
      ctx.fillText("Nächster: "+Math.ceil(restEcht)+" s",tafelX+10,tafelY+64);
      const uhrBarW=tafelW-20,uhrBarH=4,uhrBarX=tafelX+10,uhrBarY=tafelY+72;
      ctx.fillStyle="rgba(255,255,255,.14)";ctx.fillRect(uhrBarX,uhrBarY,uhrBarW,uhrBarH);
      ctx.fillStyle=letzteSekunde?"#e3523f":"#d6ac36";
      ctx.fillRect(uhrBarX,uhrBarY,uhrBarW*fortschritt,uhrBarH);
    }
    // NAECHSTE ANSAGE (H2.2, Broadcast-Optik-Recherche 27.09., Klasse A): "Nächster Versuch:
    // Draco, 127 kg" — Taktik am Meldetisch (Doku 2.1, belegt). `buehneQueue[buehneZeiger]`
    // ist genau der naechste Teilnehmer, der als naechstes dequeued wird (reine Ablesung,
    // kein Schreiben) — sein naechster, noch nicht enthuellter Rundeneintrag traegt die
    // ANGESAGTE Last, die im Wettkampf oeffentlich am Meldetisch steht, bevor der Versuch
    // beginnt (kein Spoiler des ERGEBNISSES, nur der Last, genau wie beim laufenden Versuch
    // oben).
    //
    // SPOILER-FALLE (H2.2 woertlich): ein Fehlversuch senkt die naechste Last des SELBEN
    // Hebers um HEBEN_FEHL_REDUKTION — die naechste Ansage verriete also, ob der LAUFENDE
    // Versuch misslingt, wenn sie schon waehrend dessen Animation erscheint. Deshalb NUR
    // zeigen, wenn der laufende Versuch schon aufgeloest ist (u.vizPhase ist "hoch" oder
    // "ablage", dieselbe Grenze wie bei der Versuchstafel H1) — das ist zugleich die echte
    // Reihenfolge: die neue Ansage kommt nach dem Urteil.
    if(zug){
      const phaseJetzt=zug.u.vizPhase||hebePhase(zug.u);
      if(phaseJetzt==="hoch"||phaseJetzt==="ablage"){
        const naechsterU=buehneQueue[buehneZeiger];
        const naechsteR=naechsterU?naechsterU.runden[naechsterU.aktuell+1]:null;
        if(naechsterU&&naechsteR){
          // ZEILENUMBRUCH (Broadcast-Audit Runde 2, 30.09., Punkt 26): "Nächster: Lava
          // Golem, 247 kg" ragte bei langen Namen rechts aus dem Canvas -- die Zeile lief
          // ungebrochen und ungeprueft ueber die Tafelbreite (132px) UND teils ueber den
          // Canvasrand (W) selbst hinaus. Fix: Label und "Name, kg" auf zwei Zeilen, wie
          // die Audit-Empfehlung es vorschlaegt -- keine neue Information, nur Umbruch.
          ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#5f6675";
          const kgTxt=sinclairAnzeige(naechsteR.kg,naechsterU.groesse)+" kg";
          const naechsterName=naechsterU.n.length>13?naechsterU.n.slice(0,12)+"…":naechsterU.n;
          ctx.fillText("Nächster:",tafelX+10,tafelY+58+TAFEL_UHR_SHIFT);
          ctx.fillStyle="#c7ccd6";
          ctx.fillText(naechsterName+", "+kgTxt,tafelX+10,tafelY+69+TAFEL_UHR_SHIFT);
          // G3 (Fable-Ideen 30.09., Politur A, Klasse A): "DIE ANSAGE-AENDERUNG WIRD
          // SICHTBAR" — ersetzt die vorherige reine Delta-Zeile ("↑ zieht nach, +N kg",
          // gegen den EIGENEN vorigen Versuch) durch den tatsaechlichen Meldetisch-Moment:
          // die geplante Ansage, bevor der Duellstand sie ueberschrieben hat
          // (`naechsteR.ansageAlt`, s. lastFuer()-Kommentar in hebeUebung()), durchgestrichen,
          // dahinter der neue Wert. Reine Anzeige: beide Zahlen stehen schon fest, kein
          // Spoiler des ERGEBNISSES (nur der Last, wie die Zeile darueber).
          if(naechsteR.ansageAlt!=null){
            const altTxt=sinclairAnzeige(naechsteR.ansageAlt,naechsterU.groesse)+" kg";
            const neuTxt=" → "+sinclairAnzeige(naechsteR.kg,naechsterU.groesse)+" kg";
            ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
            ctx.fillStyle="#8a93a3";
            ctx.fillText(altTxt,tafelX+10,tafelY+91+TAFEL_UHR_SHIFT);
            const altW=ctx.measureText(altTxt).width;
            ctx.strokeStyle="#8a93a3";ctx.lineWidth=1;
            ctx.beginPath();ctx.moveTo(tafelX+10,tafelY+91+TAFEL_UHR_SHIFT);ctx.lineTo(tafelX+10+altW,tafelY+91+TAFEL_UHR_SHIFT);ctx.stroke();
            ctx.fillStyle="#d6ac36";
            ctx.fillText(neuTxt,tafelX+10+altW,tafelY+91+TAFEL_UHR_SHIFT);
          }
        }
      }
    }
    // KREIDE-/MAGNESIAKISTE, unten links auf der Plattformkante.
    ctx.fillStyle="#e9e6de";ctx.fillRect(W*0.08,platY+platH-14,26,14);
    ctx.strokeStyle="#9a9788";ctx.lineWidth=1;ctx.strokeRect(W*0.08,platY+platH-14,26,14);
    // HANTELSTAENDER am rechten Rand — zwei Saeulen mit je drei liegenden Scheiben, jetzt MIT
    // Quertraeger oben und Grundplatte unten (Chris' Sicht-QA-Notiz: die zwei blossen
    // Staender-Stangen ohne Verbindung lasen sich wie ein einzelner Stuhl; ein Quertraeger
    // plus Standflaeche macht daraus eindeutig ein Gewichtbaum-Gestell).
    const staX=W*0.90, staTopY=platY+platH-40, staBotY=platY+platH-2;
    ctx.fillStyle="#241f18"; ctx.fillRect(staX-6,staBotY,30,4);
    ctx.strokeStyle="#5c5346";ctx.lineWidth=3;
    for(const dx of [0,18]){
      ctx.beginPath();ctx.moveTo(staX+dx,staBotY);ctx.lineTo(staX+dx,staTopY);ctx.stroke();
    }
    ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(staX-4,staTopY);ctx.lineTo(staX+22,staTopY);ctx.stroke();
    ctx.fillStyle="#3a3227";
    for(const dy of [0,7,14]){
      ctx.beginPath();ctx.ellipse(staX+3,staTopY+dy,9,3,0,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.ellipse(staX+15,staTopY+dy,9,3,0,0,Math.PI*2);ctx.fill();
    }
  }

