  // ================== WETTESSEN: EIGENES BUEHNENBILD (Opus-Plan Naechste-Drei-Disziplinen ====
  // 17-09, Abschnitt 3.2, D2.a; umgebaut auf die "Coney-Island-Tafel" nach dem Opus- =========
  // Gegencheck 23.09., docs/design/wettessen-format-opus-gegencheck-23-09.md, Abschnitt 5,
  // S1) =========================================================================================
  // Vorbild fuer die Motive ist app/foundation/discipline-stage/arena/disciplines/platter.tsx
  // ("Banquet-Tafel frontal ... Tellerstapel waechst unter jedem Esser ... Magen-Meter unten
  // mit Gabel-Marker des Fuehrenden") -- NICHT 1:1 uebernommen (SVG vs. Canvas-Primitiven,
  // andere Aufloesung), sondern dieselbe visuelle Sprache im Massstab von
  // bodenHeben()/bodenShowcase() daneben. Ersetzt den generischen violetten
  // Drei-Scheinwerferkegel-Boden (bodenBuehne()) durch eine Bankett-Halle: warmes
  // Kerzenlicht statt kaltem Buehnenlicht.
  //
  // S1, ECHTES NATHAN'S-BILD STATT ZWEI REIHEN (Gegencheck Abschnitt 1.1/1.3): im echten
  // Wettessen stehen ALLE Esser NEBENEINANDER an einem langen Tisch, mit dem Gesicht zum
  // Publikum -- sie sitzen sich NICHT gegenueber. Die alte Fassung hatte hier zwei Reihen,
  // die (wie bei jeder anderen Buehnen-Disziplin) einander an der Tafel gegenuebersassen; das
  // ist genau die Abweichung, die der Gegencheck als "generisches Boxscore-Raster" benennt.
  // Die Tafel laeuft deshalb jetzt WEITER UNTEN, direkt unter der EINEN Sitzreihe aus
  // zeichneWettessen() (s. wettessenSitzplaetze() dort) -- Heim links, Gast rechts,
  // Trikotfarbe plus Faehnchen am Platz statt zweier Bloecke, die sich anschauen.
  //
  // W-F2 ("Menue des Spieltags", Paket 3, 01.10., Klasse A): kleine Neon-Plakette mit dem
  // Gericht des Tages (wettessenMenuWahl, s. bauBuehne()). ABSICHTLICH NICHT an der
  // Stelle, an der bis zum 30.09. ein Schild "WETTESSEN" stand (y:4-30, s. Kommentar bei
  // bodenWettessen()) -- genau dort liegt der HTML-Score-Bug (.bbug, top:8px), mit dem das
  // alte Schild nachweislich kollidierte (F1-Broadcast-Audit Runde 2, Punkt 6, Bild 11).
  // Diese Plakette steht stattdessen links aussen (x 10-106), UNTERHALB des Bugs: NACHGEMESSEN
  // (getBoundingClientRect(), s. zeichneWettessenMenuSchild()) reicht .bbug mit seinen zwei
  // Zeilen (Teamname + "X am Tisch") bis ~61px Canvas-Innenkoordinate, nicht nur bis 30px wie
  // der alte Kommentar nahelegt -- bei einer Sicht-QA mit y0=48 ueberlappte die erste
  // Schildzeile sichtbar mit der Bug-Unterkante. y0=66 laesst Luft. Links vom Kopf-an-Kopf-
  // Band (beginnt erst bei x=W*0.14) -- reine Anzeige, kein rr(), liest nur wettessenMenuWahl.
  function zeichneWettessenMenuSchild(){
    // y0=66 statt der anfangs vermuteten 48: NACHGEMESSEN (getBoundingClientRect() des
    // HTML-Score-Bugs .bbug, auf 1240x470 Canvas-Innenkoordinaten umgerechnet), nicht nur
    // aus dem alten "y:4-30"-Entfernungskommentar uebernommen -- der Bug ist mit zwei
    // Zeilen (Teamname fett + "X am Tisch" klein) in Wirklichkeit bis ~61px hoch, nicht nur
    // 30px. Bei y0=48 ueberlappte die erste Schildzeile sichtbar mit der unteren Kante des
    // Bugs (Sicht-QA 01.10., Crop-Screenshot). y0=66 laesst durchgehend ~5px Luft.
    const x0=10,bw=96,bh=30, y0=(SEITEN_RAND_L>x0)?Math.min(H*0.45,Math.max(66,SEITEN_UNTEN_L+4)):66; // SEITENRAND (05.12.): unter den linken Kartenstapel
    ctx.fillStyle="rgba(20,10,6,.75)"; ctx.fillRect(x0,y0,bw,bh);
    ctx.strokeStyle="rgba(242,193,78,.6)"; ctx.lineWidth=1; ctx.strokeRect(x0,y0,bw,bh);
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(242,193,78,.8)";
    ctx.fillText("HEUTE AUF DER TAFEL",x0+bw/2,y0+9);
    ctx.font="800 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#fff6df";
    ctx.fillText(wettessenMenuWahl.n,x0+bw/2,y0+21);
  }
  function bodenWettessen(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }

    // GRUNDFLAECHE: warmes Bankett-Kerzenlicht statt bodenBuehne()s kaltem Wettkampf-Podest.
    // KULISSE (03.11., s. kulisseZeichnen): gibt es einen illustrierten Jahrmarkt fuer dieses
    // Spiel, steht die Tafel vor ihm statt vor dem Verlauf — alles darueber (Schild, Wimpel,
    // Tafel, Uhr, Band) bleibt unveraendert.
    if(!kulisseZeichnen()){
      const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#2a1a12");g.addColorStop(1,"#120b08");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    }

    // NEON-SCHILD "WETTESSEN" ENTFERNT (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6, Bild
    // 11, "wettessen zwei uhren zwei staende"): stand bei y:4-30, exakt unter dem HTML-
    // Score-Bug (.bbug, top:8px), der Stand+Uhr fuer JEDE Disziplin ohnehin schon zeigt --
    // und die Disziplin selbst steht bereits dauerhaft in der Fbar oben (#arenaDisc), auch
    // wenn dieses Schild verschwindet. Die 10:00-Uhr (S3) und das Kopf-an-Kopf-Band (S3)
    // haben eigene Zonen im Bild: die Uhr im Bug, das Band als Bauchbinde unten
    // (Uebersichts-Paket 03.11., PR 1, s. zeichneWettessenBand()/zeichneWettessenCountdown()).
    //
    // W-F2 BRINGT EIN NEUES, EIGENES SCHILD ZURUECK -- AN EINER ANDEREN STELLE. Nicht bei
    // y:4-30 (der Grund fuer die Entfernung oben gilt unveraendert), sondern links aussen,
    // unterhalb der Wimpelkette (die bis y 42 reicht) und links vom Kopf-an-Kopf-Band
    // (zeichneWettessenBand(): Band beginnt erst bei x=W*0.14 ≈ 174px bei W=1240) -- eine
    // Flaeche, die bislang kein anderes Wettessen-Element belegt.
    zeichneWettessenMenuSchild();

    // WIMPELKETTE, dieselbe Idee wie platter.tsx' Banner-Band.
    ctx.fillStyle="rgba(230,210,180,.35)";
    for(let i=0;i<18;i++){
      const wx=(i+0.5)*W/18;
      ctx.beginPath();ctx.moveTo(wx,32);ctx.lineTo(wx+7,42);ctx.lineTo(wx-7,42);ctx.closePath();ctx.fill();
    }

    // LANGE BANKETTAFEL, karierte Tischdecke, quer durchs Bild -- jetzt UNTER der einzigen
    // Sitzreihe (WETTESSEN_REIHE_Y in wettessenSitzplaetze(), s. dort), statt zwischen zwei
    // einander gegenuebersitzenden Reihen wie vorher.
    const tafelY0=H*0.665, tafelY1=H*0.755, felder=28;
    ctx.fillStyle="#5a2416";ctx.fillRect(0,tafelY0,W,tafelY1-tafelY0);
    ctx.fillStyle="rgba(242,237,226,.14)";
    for(let i=0;i<felder;i+=2)ctx.fillRect(i*W/felder,tafelY0,W/felder,tafelY1-tafelY0);
    ctx.strokeStyle="rgba(0,0,0,.35)";ctx.lineWidth=1.5;ctx.strokeRect(0,tafelY0,W,tafelY1-tafelY0);

    // KETCHUP-/SENF-FLASCHEN entlang der Tafel (platter.tsx' Buffet-Requisiten) — rein
    // dekorativ, ohne Bezug zu einem einzelnen Teilnehmer.
    for(let i=0;i<6;i++){
      const bx=W*0.10+i*(W*0.80)/5;
      ctx.fillStyle=i%2?"#f2c14e":"#e6432e";
      ctx.fillRect(bx-2.5,tafelY0-14,5,14);
      ctx.fillRect(bx-1.5,tafelY0-19,3,6);
    }
  }

