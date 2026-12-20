  // BODEN DER STAFFELBAHN. Stadionform statt Ellipse, s. die ausfuehrliche Herleitung
  // mit Quellen am OVAL_*-Block bei `ovalPunkt()` weiter unten. Diese Zeichnung folgt der
  // Laeufer-Geometrie 1:1, weil sie DIESELBE Funktion benutzt: `bahnPfad(r)` ist der
  // Canvas-Pfad zu genau der Kurve, die `bahnPunkt(anteil,r)` punktweise abfaehrt. Damit
  // kann Boden und Laeufer gar nicht mehr auseinanderlaufen — vorher waren es zwei
  // getrennte Formeln, die nur zufaellig dieselbe Ellipse trafen.
  //
  // TON (Ziel 6, A4, Opus-Plan Abschnitt 5.2): Publikums-Loop, exakt dasselbe Muster wie
  // hebenPublikumAn/tonLoopStart("gewichtheben") bei bodenHeben() und takeshiPublikumAn/
  // tonLoopStart("takeshis-castle") bei bodenTakeshiRoute() (":17578") -- inklusive des
  // N1-Fixes aus Opus-Review PR #879: reset() setzt staffelPublikumAn unten explizit
  // zurueck, sonst haelt die Flagge nach dem ersten Reset "schon gestartet" und der Loop
  // kommt im zweiten Staffel-Rennen nie wieder (Loop-Reset-Gegenversuch, s. PR-Verifikation).
  let staffelPublikumAn=false;
  function bodenSpurtOval(){
    if(!staffelPublikumAn){ tonLoopStart("staffel"); staffelPublikumAn=true; }
    // KULISSE (Kulissen-Integration 07.11., s. scripts/baue-kulisse-buehnen.py): Stadion der PixelLab-
    // Szene, Tartan genau im Bahnring von bahnPfad(), gestreifter Rasen innen. Ersetzt Rasen, Verlauf,
    // Innenfeld und Bahnfuellung; Linien, Wechselzonen-Marken und Ziel zeichnet der Motor weiter.
    const mitKulisse=kulisseZeichnen();
    const rAussen=OVAL_R_AUSSEN, rInnen=OVAL_R_AUSSEN-OVAL_BAHNEN*OVAL_BAHN_ABSTAND;
    if(!mitKulisse){
    const rasen=aMust("rasen");
    if(rasen){ ctx.fillStyle=rasen;ctx.fillRect(0,0,W,H); }
    else { const g=ctx.createLinearGradient(0,0,0,H);
      g.addColorStop(0,"#2f4a2a");g.addColorStop(1,"#22381f");
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H); }
    const v=ctx.createLinearGradient(0,0,0,H);
    v.addColorStop(0,"rgba(0,0,0,.28)");v.addColorStop(0.5,"rgba(0,0,0,0)");
    v.addColorStop(1,"rgba(0,0,0,.30)");
    ctx.fillStyle=v;ctx.fillRect(0,0,W,H);

    // ---- 1. INNENFELD, zuerst. Dunkleres, kuehleres Gruen als der Rasen aussen — der
    // Stadioninnenraum liegt im Schatten der Tribuenen. Ohne ihn ginge die Bahn in einer
    // durchgehenden Wiese unter, statt sich davon abzuheben.
    ctx.beginPath(); bahnPfad(rInnen);
    ctx.fillStyle="#1b3a21"; ctx.fill();

    // ---- 2. BELAG. Die Flaeche ZWISCHEN Aussen- und Innenkante, als Fuellung mit
    // "evenodd" (beide Konturen in EINEM Pfad — evenodd stanzt die innere heraus). Vorher
    // war es ein dicker STRICH auf der Mittellinie; ein Strich hat eine konstante Breite in
    // Pixeln, folgt der Stauchung also nicht, und genau dadurch wurde der Ring an den
    // Scheiteln links und rechts sichtbar zu dick.
    ctx.save();
    ctx.beginPath();
    bahnPfad(rAussen); bahnPfad(rInnen);
    ctx.fillStyle="#b5442f";                 // Ziegelrot (Mondo-Bahn), s. Herleitung Punkt 4
    ctx.fill("evenodd");
    // Leichte Aufhellung nach vorn: die untere Haelfte liegt naeher an der Kamera und
    // bekommt auf jedem Stadionbild mehr Licht ab als die Gegengerade im Hintergrund.
    ctx.clip("evenodd");
    const lg=ctx.createLinearGradient(0,OVAL_CY-rAussen*OVAL_STAUCH,0,OVAL_CY+rAussen*OVAL_STAUCH);
    lg.addColorStop(0,"rgba(0,0,0,.22)"); lg.addColorStop(0.55,"rgba(0,0,0,0)");
    lg.addColorStop(1,"rgba(255,255,255,.07)");
    ctx.fillStyle=lg; ctx.fillRect(0,0,W,H);
    // Dieselbe Koernung wie die Gerade (bodenSaat) — Struktur statt lackierter Flaeche.
    // Innerhalb des Clips gestreut, deshalb genuegt ein grobes Rechteckraster.
    ctx.globalAlpha=0.10;
    for(let i=0;i<420;i++){
      const x=bodenSaat(i+300)*W, y=OVAL_CY+(bodenSaat(i+340)*2-1)*rAussen*OVAL_STAUCH;
      ctx.fillStyle=bodenSaat(i+380)>0.5?"#fff":"#000";
      ctx.fillRect(x,y,2,2);
    }
    ctx.restore();
    }

    // ---- 3. BAHNLINIEN. Jetzt echte Parallelkurven (gleiche Geradenlaenge, Radius je
    // Spurgrenze) — der Abstand ist ueberall gleich, statt an den Scheiteln auf Null zu
    // fallen. Das war der groesste sichtbare Fehler am alten Bild.
    ctx.strokeStyle="rgba(255,255,255,.40)"; ctx.lineWidth=1.4;
    for(let i=1;i<OVAL_BAHNEN;i++){ ctx.beginPath(); bahnPfad(rInnen+i*OVAL_BAHN_ABSTAND); ctx.stroke(); }
    // Aussenkante etwas kraeftiger, Innenkante als weisser RANDSTEIN — auf jedem
    // Stadionbild die auffaelligste Linie ueberhaupt und das, was Bahn und Innenfeld
    // sichtbar trennt (World Athletics: erhoehter Bord an der Innenkante von Bahn 1).
    ctx.strokeStyle="rgba(255,255,255,.55)"; ctx.lineWidth=2;
    ctx.beginPath(); bahnPfad(rAussen); ctx.stroke();
    ctx.strokeStyle="rgba(255,255,255,.92)"; ctx.lineWidth=3;
    ctx.beginPath(); bahnPfad(rInnen); ctx.stroke();

    // ---- 3b. BAHNNUMMERN (Kulissen-Audit 08.11., Abschnitt 4.8c, Politur): jede echte Bahn
    // traegt ihre Nummer, innen=1 bis aussen=OVAL_BAHNEN (World Athletics zaehlt Bahn 1 von
    // innen). Etwas VOR der Ziellinie (anteil -0.045), damit die Ziffern die Wechselzonen-
    // Dreiecke aus Schritt 4 und den "ZIEL"-Schriftzug aus Schritt 5 nicht ueberdecken. Reine
    // Anzeige -- liest nur ovalSpurR()/bahnPunkt(), die die Simulation ohnehin schon fuer die
    // Wechselzonen benutzt.
    // 20.12. (Vision-Sichtung Staffel: "Bahnzahlen klein und blass"): groesser, fast weiss, mit dunklem Rand. Nur Anzeige.
    ctx.save();
    ctx.font="700 14px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.lineWidth=3; ctx.lineJoin="round"; ctx.strokeStyle="rgba(8,10,14,.8)";
    ctx.fillStyle="rgba(255,255,255,.92)";
    for(let i=0;i<OVAL_BAHNEN;i++){
      const p=bahnPunkt(-0.045,ovalSpurR(i));
      ctx.strokeText(String(i+1),p.x,p.y); ctx.fillText(String(i+1),p.x,p.y);
    }
    ctx.restore();

    // ---- 3c. WECHSELZONEN ALS FLAECHE (20.12., Vision-Sichtung Staffel: "Wechselzonen-Markierung fehlt"): ein getoenter Streifen quer ueber alle
    // Bahnen mit zwei Randlinien und der Aufschrift WECHSELZONE ausserhalb der Bahn. Die Dreiecke aus Schritt 4 bleiben. Nur Anzeige, liest nur
    // bahnPunkt()/ovalAmZiel(). Die Zone liegt vor und hinter der Beingrenze (Nehmer laeuft an, Geber uebergibt).
    ctx.save();
    for(let z=0;z<OVAL_BEINE_JE_RUNDE;z++){
      const a=z/OVAL_BEINE_JE_RUNDE, obenZone=ovalAmZiel(a);
      const a0=a-0.034, a1=a+0.014;
      const pi0=bahnPunkt(a0,rInnen), pi1=bahnPunkt(a1,rInnen), po0=bahnPunkt(a0,rAussen), po1=bahnPunkt(a1,rAussen);
      ctx.beginPath(); ctx.moveTo(pi0.x,pi0.y); ctx.lineTo(pi1.x,pi1.y); ctx.lineTo(po1.x,po1.y); ctx.lineTo(po0.x,po0.y); ctx.closePath();
      ctx.fillStyle="rgba(255,225,120,.17)"; ctx.fill();
      ctx.strokeStyle="rgba(255,225,120,.85)"; ctx.lineWidth=2; ctx.setLineDash([6,4]);
      ctx.beginPath(); ctx.moveTo(pi0.x,pi0.y); ctx.lineTo(po0.x,po0.y); ctx.moveTo(pi1.x,pi1.y); ctx.lineTo(po1.x,po1.y); ctx.stroke();
      ctx.setLineDash([]);
      // Aufschrift links neben der Zone (rechtsbuendig an der Startlinie), ausserhalb der Bahn: so kollidiert sie nicht mit den Namensschildern der Wartenden.
      const mx=po0.x-8, my=obenZone?Math.min(po0.y,po1.y)-8:Math.max(po0.y,po1.y)+10;
      ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="right"; ctx.textBaseline="middle";
      ctx.lineWidth=3; ctx.lineJoin="round"; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.fillStyle="#ffe17a";
      ctx.strokeText("WECHSELZONE",mx,my); ctx.fillText("WECHSELZONE",mx,my);
    }
    ctx.restore();

    // ---- 4. WECHSELZONEN. Auf einer echten Staffelbahn steht in der Bahnmitte an jeder
    // Zone ein Dreieck (30-m-Zone, World Athletics seit 2018). Bei uns liegen die Zonen an
    // den Beingrenzen, also — bei OVAL_BEINE_JE_RUNDE=2 — an der Ziellinie (Anteil 0) und
    // auf der Gegengeraden (Anteil 0,5). Sie sagen dem Zuschauer, wo der naechste Wechsel
    // faellt, und sind der zweite Grund, warum die Bahn jetzt als Bahn lesbar ist.
    for(let z=0;z<OVAL_BEINE_JE_RUNDE;z++){
      const a=z/OVAL_BEINE_JE_RUNDE, obenZone=ovalAmZiel(a);
      for(let i=0;i<OVAL_BAHNEN;i++){
        const p=bahnPunkt(a,ovalSpurR(i));
        const h=obenZone?6:-6;
        ctx.fillStyle="rgba(255,225,120,.75)";
        ctx.beginPath();
        ctx.moveTo(p.x,p.y+h); ctx.lineTo(p.x-4.5,p.y-h*0.35); ctx.lineTo(p.x+4.5,p.y-h*0.35);
        ctx.closePath(); ctx.fill();
      }
    }

    // ---- 5. ZIELLINIE, oben in der Mitte der Zielgeraden (Anteil 0). Beide Zonen liegen
    // auf einer GERADEN, die Linie steht dort also senkrecht auf der Bahn und ist ein
    // simples Lot von der Innen- zur Aussenkante. Kariert statt gestrichelt — das ist das
    // Muster, an dem man eine Ziellinie auf jedem Uebertragungsbild erkennt.
    const yA=OVAL_CY-rAussen*OVAL_STAUCH, yI=OVAL_CY-rInnen*OVAL_STAUCH;
    const kn=14, kh=(yI-yA)/kn;
    for(let i=0;i<kn;i++){
      ctx.fillStyle=(i%2===0)?"#fff":"rgba(20,20,20,.85)";
      ctx.fillRect(OVAL_CX-3.5,yA+i*kh,7,kh+0.5);
    }
    ctx.fillStyle="rgba(255,255,255,.85)";
    ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
    ctx.fillText("ZIEL",OVAL_CX,yI+11);

    // ST-4: FUEHRUNGSVERLAUF IM INNENFELD (Abschnitt 4.3, Chris' "ohne Stats sehen, wer wen
    // besiegt" fuer die Staffel). Die groesste leere Flaeche des Bildes (Abschnitt 4.1) wird
    // zu einer flachen Linie: x-Achse die Rennzeit, y-Achse das Delta aus
    // staffelZeitDelta() (oben Heim, unten Gast) -- ein Fuehrungswechsel ist sichtbar das
    // Kreuzen der Mittellinie, ein verpatzter Wechsel ein Knick (die "Game Flow"-Grafik aus
    // NBA-Uebertragungen, Sehgewohnheit). `staffelVerlauf`/`staffelBeinMarken` sind reine
    // Anzeige-Puffer, von updateHudBahn() gefuellt -- diese Zeichnung liest sie nur.
    if(staffelVerlauf.length>1){
      const maxT=staffelVerlauf[staffelVerlauf.length-1].t||1;
      const gx0=OVAL_CX-Math.min(110,rInnen*0.80), gx1=OVAL_CX+Math.min(110,rInnen*0.80);
      const gyMid=OVAL_CY, gyHalf=Math.min(34,rInnen*OVAL_STAUCH*0.55);
      const gxOf=(tm)=>gx0+Math.min(1,Math.max(0,tm/maxT))*(gx1-gx0);
      const gyOf=(delta,seite)=>{
        const signed=seite===0?delta:seite===1?-delta:0;
        return gyMid-Math.max(-1,Math.min(1,signed/5))*gyHalf;      // dieselbe 5-s-Skala wie #bhDelta
      };
      ctx.save();
      ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(gx0,gyMid); ctx.lineTo(gx1,gyMid); ctx.stroke();
      // SENKRECHTE STRICHE FUER DIE BEINGRENZEN (Abschnitt 4.3) -- jeder echte Wechsel,
      // egal welcher Seite, s. Kommentar an `staffelBeinMarken` oben.
      ctx.strokeStyle="rgba(255,225,120,.35)"; ctx.lineWidth=1;
      for(const tm of staffelBeinMarken){
        const x=gxOf(tm);
        ctx.beginPath(); ctx.moveTo(x,gyMid-gyHalf); ctx.lineTo(x,gyMid+gyHalf); ctx.stroke();
      }
      ctx.lineWidth=2.2;
      for(let i=1;i<staffelVerlauf.length;i++){
        const a=staffelVerlauf[i-1], b=staffelVerlauf[i];
        ctx.strokeStyle=b.seite===0?"#f2a03d":b.seite===1?"#45b0c9":"rgba(255,255,255,.4)";
        ctx.beginPath(); ctx.moveTo(gxOf(a.t),gyOf(a.delta,a.seite)); ctx.lineTo(gxOf(b.t),gyOf(b.delta,b.seite)); ctx.stroke();
      }
      ctx.restore();
    }
  }

