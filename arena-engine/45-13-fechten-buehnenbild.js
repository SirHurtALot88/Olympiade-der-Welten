  // ================== FECHTEN: EIGENES BUEHNENBILD (Ziel 10, 16.09.) ==================
  // Exklusiv auf `art.fechten` gegated (BUEHNE_ART.fechten) — dasselbe Muster wie die vier
  // Zweige davor (Heben/Schach/Breaking/Tennis) in zeichneBuehne(): eigener Flag, eigene
  // Funktion, kein Eingriff in den generischen Zweig, den I-Spy/Showcase/Wettessen weiterhin
  // unveraendert durchlaufen.
  //
  // PISTE STATT DER GENERISCHEN ZWEI-REIHEN-FLAeCHE (Auftrag Punkt 2): eine Fechtbahn ist ein
  // schmaler, LANGER Streifen, auf dem sich zwei Gegner aufeinander zu und wieder auseinander
  // bewegen — strukturell naeher an Tennis' Ballwechsel-Achse als an der generischen
  // Zwei-Reihen-Aufstellung (dort steht ein ganzes TEAM in einer Reihe, nicht ein Gegner-Paar
  // gegenueber). Deshalb ein voelliger Layout-Bruch mit dem generischen Zweig, nach demselben
  // Vorbild wie zeichneSchach()s eigenes Tisch-plus-Brett-Bild: JEDES Brett bekommt seine
  // eigene horizontale Bahn, Heim links, Gast rechts — blickAus() liefert bei u.vx=u.vy=0
  // (der Ruhezustand jedes Buehnen-Teilnehmers, s. bauBuehne()s `setz()`) fuer Seite 0 ohnehin
  // schon "rechts" und fuer Seite 1 "links" (s. Kommentar bei blickAus()), Heim und Gast
  // stehen sich also automatisch zugewandt gegenueber, ohne dass diese Funktion je u.vx/u.vy
  // anfasst.
  //
  // ALLE BRETTER GLEICHZEITIG, KEIN SPOTLIGHT (wie Tennis, ANDERS als Speed-Schach) — ein
  // Fechtgefecht ist mit neun Gaengen kurz genug, dass eine Spotlight-Regie hier mehr Zustand
  // gekostet als Klarheit gebracht haette. Bei mehr als zwei Brettern schrumpfen die Figuren
  // (`sk`, dieselbe ctx.scale-um-den-Fusspunkt-Technik wie bei den wartenden Eiskunstlauf-
  // Paaren, s. Kommentar bei "WER NICHT LAEUFT, WIRD KLEIN..." weiter unten), damit sich die
  // Bahnen bei jeSeite:6 nicht ueberlappen.
  //
  // BEWEGUNG UND FUNKEN LESEN AUSSCHLIESSLICH stepFechten()s viz*-Felder (vizFechtPhase/
  // vizFechtT ueber fechtVersatz(), vizFechtBob, vizFunkeT) — kein neuer buehnenBewegung()-
  // Zweig hier, kein rr()-Aufruf.
  function zeichneFechten(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    // AKTIV = mitten in Ausfall/Erholung/Parade, oder der Funke eines gerade gesetzten
    // Treffers ist noch sichtbar — alles ausser der ruhenden En-garde-Stellung. Fuettert
    // duellFokusWaehlen()s aktivFn (s. Kommentar dort): ein Ausfallschritt ist kurz genug,
    // dass die reine 3s-Uhr ihn oft verpassen wuerde.
    const fechtenAktiv=(u)=>(u.vizFechtPhase&&u.vizFechtPhase!=="engarde")||((u.vizFunkeT||0)>0);
    fechtenFokus=duellFokusWaehlen(fechtenFokus,bretter,paar,art.rundenN,fechtenAktiv);
    const xL=140, xR=W-140, mitte=(xL+xR)/2, bahnLen=xR-xL;
    // En-garde-Abstand ~15% der Bahnlaenge vom Zentrum je Seite — das FIE-Regelwerk setzt die
    // En-garde-Linien 2 m von der Mitte auf einer 14 m langen Bahn (~14%), hier aufgerundet
    // fuer sichtbaren Abstand zwischen den Sprites.
    const gardeAbstand=bahnLen*0.15;
    // TAUZIEH-VERSATZ (s. buehneTauziehVersatz()-Kommentar oben): hoechstens 30 % des
    // En-garde-Abstands. Selbst im Extremfall (voller Versatz UND volle gleichzeitige
    // Ausfallschritt-Auslenkung, FECHT_AUSFALL_PX=30) bleibt jeder Fechter auf seiner
    // eigenen Bahnhaelfte — gardeAbstand*0.3+30 < gardeAbstand fuer jeden Bahnmassstab
    // dieser Funktion (gardeAbstand=144 bei der Standard-Canvasbreite: 43+30=73<144),
    // die beiden koennen sich also nie ueberschneiden.
    // F-B2 -- TAUZIEH AUF TREFFERDIFFERENZ (Broadcast-Optik-Dokument 27-09, Abschnitt 5,
    // Prioritaet 2): vorher lief der Versatz auf `vorteil`, obwohl seit F1 (26.09.) der
    // Trefferstand das Ergebnis ist (`gefechtSieg`) -- derselbe Widerspruch, den F1 im
    // Ergebnis behoben hat, stand im Bild noch offen (ein Fechter mit WENIGER Treffern
    // konnte trotzdem sichtbar vorruecken). Bodenwert 5 statt eines berechneten Max
    // (Dokument-Vorschlag woertlich: "buehneTauziehVersatz(treffer_a - treffer_b, 5, …)")
    // -- ein Treffervorsprung von 5 (mehr als die Haelfte der neun Gaenge) zeigt bereits
    // den vollen Versatz.
    const vorteilVersatzPx=gardeAbstand*0.3;
    const posMap=new Map();

    ctx.textAlign="center"; ctx.textBaseline="middle";
    if(bretter>1){
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("Bahn "+(fechtenFokus+1)+" von "+bretter,W/2,H*0.12);
    }

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Trefferstand ("4:3"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen in
    // Teamfarbe" statt 1/½/0, weil Fechten keine Unentschieden kennt -- gefechtSieg
    // entscheidet immer eindeutig, s. BUEHNE_ART.fechten-Kommentar).
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===fechtenFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): Treffergleichstand = "½" ohne Teamfarbe statt eines verdeckten Prioritaets-Siegers.
      if(brettFertig)return pa.gefechtRemis?{fertig:true,text:"½",farbVar:null,fokus:i===fechtenFokus}
        :{fertig:true,text:"✓",farbVar:pa.gefechtSieg?"--home":"--away",fokus:i===fechtenFokus};
      return {fertig:false,text:(pa.treffer||0)+":"+(pb.treffer||0),farbVar:null,fokus:i===fechtenFokus};
    });
    zeichneMannschaftsLeiste(W/2,H*0.145,Math.min(W-40,bretter*50),leisteBoxen);

    // EINE BAHN ZEICHNEN — `gross` waehlt zwischen der grossen Nahansicht des Fokus-
    // Gefechts (volle Bahn, Kopfzeile, Klingenfunke) und einer kompakten Mini-Bahn fuer
    // die uebrigen Gefechte (nur Figuren + Trefferstand, wie zeichneSchach()s Mini-Bretter).
    // Ersetzt den alten, immer-alle-Bahnen-gleich-grossen Zweig (Rang-2-Befund des Audits:
    // "sechs Duelle immer als Miniaturuebersicht, nie eine Nahansicht").
    const zeichneBahn=(i,cx,cw,laneY,sk,gross)=>{
      const [a,b]=paar(i); if(!a||!b)return;
      const halbH=15*sk;
      const baseX0=cx-cw, baseX1=cx+cw;
      if(gross){
        // BAHN: schmaler heller Streifen mit Mittellinie, zwei gelben En-garde-Linien und den
        // beiden roten Grenzlinien am Bahnende — das FIE-Bild einer Fechtbahn, keine erfundene
        // Form. Nur am Fokus-Gefecht — die Mini-Bahnen zeigen nur die Figuren selbst.
        ctx.fillStyle="rgba(60,66,82,.9)"; ctx.fillRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.35)"; ctx.lineWidth=1.5;
        ctx.strokeRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.55)";
        ctx.beginPath(); ctx.moveTo(mitte,laneY-halbH); ctx.lineTo(mitte,laneY+halbH); ctx.stroke();
        ctx.strokeStyle="rgba(226,195,77,.6)"; ctx.setLineDash([3,3]);
        [baseX0,baseX1].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.setLineDash([]);
        ctx.strokeStyle="rgba(196,60,50,.75)"; ctx.lineWidth=2.5;
        [xL,xR].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.lineWidth=1;
        // F-B1 -- TREFFERLAMPEN (Broadcast-Optik-Dokument 27-09, Abschnitt 5, Prioritaet 1):
        // liest ausschliesslich a.vizLampeT/b.vizLampeT (stepFechten() setzt sie beim frisch
        // enthuellten Erfolg, 2,5 s Nachleuchten), zeichnet nur. ECHTE FARBEN (Q4/offene
        // Frage 1, Voreinstellung Chris): rot links (Heim steht immer links), gruen rechts --
        // unabhaengig von --home/--away, weil die Lampe an einem festen Bahnende haengt, nie
        // an einer Figur. Gleiche Zeile wie die Kopfzeile (laneY-halbH-14), aber an den
        // aeussersten Bahnenden -- die Kopfzeile ist zentriert und reicht nicht annaehernd so
        // weit nach aussen.
        const lampY=laneY-halbH-14;
        const lampeAn=(t)=>(t||0)>0;
        ctx.beginPath(); ctx.arc(xL+14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(a.vizLampeT)?"#e0463c":"rgba(224,70,60,.16)"; ctx.fill();
        ctx.strokeStyle="rgba(230,232,240,.4)"; ctx.lineWidth=1; ctx.stroke();
        ctx.beginPath(); ctx.arc(xR-14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(b.vizLampeT)?"#3fb56a":"rgba(63,181,106,.16)"; ctx.fill();
        ctx.stroke();
        if(lampeAn(a.vizLampeT)&&lampeAn(b.vizLampeT)){
          ctx.font="800 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
          ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.textAlign="center";
          ctx.strokeText("DOPPELTREFFER",cx,laneY-halbH-30); ctx.fillText("DOPPELTREFFER",cx,laneY-halbH-30);
        }
      }
      // TAUZIEH-VERSATZ (Chris, 22.09., s. buehneTauziehVersatz()-Kommentar oben) -- seit F-B2
      // auf die Trefferdifferenz umgestellt (s. Kommentar bei `vorteilVersatzPx` oben), NICHT
      // mehr auf `vorteil`. Positive Trefferdifferenz fuer a (Heim) schiebt BEIDE x-Koordinaten
      // in dieselbe Richtung — a nach rechts, in Richtung b (vorruecken), UND b ebenfalls
      // nach rechts, von a weg (zurueckweichen), weil b schon rechts von a steht.
      const tDiff=(a.treffer||0)-(b.treffer||0);
      const zug=buehneTauziehVersatz(tDiff,5,vorteilVersatzPx);
      // FECHTER-POSITIONEN: Grundstand +/- fechtVersatz() (Ausfall/Parade) +/- Tauzieh-Versatz,
      // plus der Grundstellungs-Wipper aus stepFechten() fuer den y-Versatz. Mini-Bahnen
      // (gross===false) lassen Ausfall/Tauzieh-Versatz weg (dxA/dxB/zug*0) — bei sk=0.42 wuerde
      // der volle Ausschlag Nachbar-Chips beruehren, und die Bewegung ist ohnehin kaum zu
      // erkennen, solange das Gefecht nicht im Fokus steht.
      const dxA=gross?fechtVersatz(a):0, dxB=gross?fechtVersatz(b):0, zugEff=gross?zug:0;
      const ax=baseX0+dxA+zugEff, ay=laneY+(gross?(a.vizFechtBob||0):0);
      const bx=baseX1-dxB+zugEff, by=laneY+(gross?(b.vizFechtBob||0):0);
      posMap.set(a.id,{x:ax,y:ay}); posMap.set(b.id,{x:bx,y:by});
      [[a,ax,ay,"--home"],[b,bx,by,"--away"]].forEach(([u,px,py,farbVar])=>{
        const c=css(farbVar);
        // KOPF-KACHEL-KOLLISION BEI VOLLBILD-KREATUREN (Review-Fund, 30.09., zu Punkt 23):
        // die Spielerkachel (zeichneSpielerKachel() unten, fest bei py-70, Radius 11 ->
        // Kachel-Unterkante bei py-59) hat KEINEN Spielraum nach oben — ihre Oberkante
        // (py-81) liegt in der UNVERAENDERTEN Basis-Geometrie nur 0-2px unter der
        // Mannschafts-Leiste darueber (H*0.145, Hoehe 20 -> Unterkante ~88px bei H=470;
        // Kachel-Oberkante bei laneY=H*0.36 ~88.2px). Die Kachel kann also nicht weiter
        // ausweichen; die erste PR-Fassung hatte diesen Abstand mit der Kachel-MITTE statt
        // der Kachel-OBERKANTE gerechnet und kam faelschlich auf ~11px "Luft".
        //
        // Die einzige verbleibende Stellschraube ist deshalb die Figur selbst. Fuer
        // `b.vollbild`-Kreaturen (Lava Golem/Krolach/Krag'Zul/Vorrak/Tidesprinter, alle
        // golem_walk.png o.ae.) reicht das Blatt nativ bis Zelle 0 (Kopf-/Hornspitze, s.
        // Kommentar am `ctx.drawImage(...,y-46*Z,...)`-Aufruf im b.vollbild-Zweig weiter
        // oben) -- die Kopf-Oberkante landet also im schlechtesten Fall (z.B. waehrend
        // eines Ausfallschritts) bei `py-46*Z*sk`, deterministisch nachgestellt per
        // `window.__arena.sondenLauf()` und Screenshot: bei sk=1.45 beruehrt Lava Golems
        // Horn sichtbar die Kachel, bei sk=1.3 (dem bisherigen, bereits als sicher
        // erprobten Wert) bestand noch ein klarer Spalt. Reiher-Mech (Seraph-11, `b.
        // reiherMech`) bleibt aussen vor: sein Scheitel sitzt nur bei Zelle 27, also 19
        // statt 46 Zellen ueber dem Anker (s. Kommentar bei `zeichneReiherMech` oben) --
        // dieselbe Groessenordnung wie ein Standardkoerper, kein Kollisionsrisiko.
        //
        // `skEff` deckelt deshalb NUR `b.vollbild`-Kreaturen auf den bisherigen Wert --
        // fuer jede ANDERE Kreatur (heutiger UND kuenftiger Kader) bleibt es exakt `sk`,
        // keine Regression fuer normal grosse Fechter. Betrifft Skalierung UND den
        // Namenszug darunter (`py+42*skEff` statt `py+42*sk`), damit Name und Figur
        // zusammen skalieren; die Kachel-Position selbst (`py-70`) bleibt unangetastet.
        const skEff=(BAU[u.n]||BAU_STD).vollbild?Math.min(sk,1.3):sk;
        ctx.save(); ctx.translate(px,py); ctx.scale(skEff,skEff); ctx.translate(-px,-py);
        ctx.fillStyle=c; ctx.globalAlpha=0.2;
        ctx.beginPath(); ctx.ellipse(px,py+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;
        // `true` schaltet den istFechten()-Requisitenblock in zeichneSprite() frei (Degen an
        // der Hand statt des alten Schwert-Overlays, s. FECHTEN_HAND-Kommentar oben).
        zeichneSprite(ctx,u,px,py,true);
        ctx.restore();
        // NAMEN NUR AM FOKUS-GEFECHT — bei den engen Mini-Bahnen (miniCw=22) wuerden zwei
        // Namenszuege nebeneinander kollidieren; die kombinierte "Bahn X · Treffer"-Zeile
        // unten deckt die Mini-Gefechte ab (s. else-Zweig weiter unten).
        if(!gross)return;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.2; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
        const name=u.n.length>13?u.n.slice(0,12)+"…":u.n;
        ctx.strokeText(name,px,py+42*skEff); ctx.fillStyle=c; ctx.fillText(name,px,py+42*skEff);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // ueber dem Fechter, weit genug ueber dem skalierten Kopf (sk=1.3, s. Kommentar
        // oben zu `skEff`), unterhalb der Mannschafts-Leiste.
        zeichneSpielerKachel(u,px,py-70,22,farbVar);
      });
      if(gross){
        // F-B2 -- FIE-ANZEIGETAFEL statt "Treffer/Vorteil/Gang" (Broadcast-Optik-Dokument
        // 27-09, Abschnitt 5, Prioritaet 2): "die Tafel, die ueber jeder echten Bahn
        // haengt". Trefferzahlen gross in Lampenfarbe -- echte Farben (Q4/offene Frage 1,
        // Voreinstellung Chris), dieselben Hex-Werte wie die Trefferlampen oben, weil beide
        // an derselben festen Bahnseite haengen, nie an einer Figur. "Vorteil" verschwindet
        // aus dem Bild (Dokument: "er bleibt Messwert (rho) ... im Bild konkurriert er
        // nicht mehr mit dem Trefferstand") -- `v`/`u.vorteil` bleiben unangetastet, nur
        // diese Anzeige aendert sich.
        const gangJetzt=Math.max(a.aktuell,b.aktuell)+1;
        // PERIODE + GEFECHTSUHR: dieselbe Dreiteilung wie der Ticker-Beat in stepBuehne()
        // ("PERIODE BEENDET", proPeriode=rundenN/3=3 bei Fechten). Die Uhr zaehlt NICHT aus
        // echter Zeit, sondern aus dem Enthuellungsfortschritt DIESES Brettes herunter --
        // dieselbe "erzaehlende, keine entscheidende Uhr" wie die Schachuhr, hier bewusst
        // OHNE Zehntel/Zwischenwerte (Dokument-Text), damit niemand sie fuer eine Wertung
        // haelt: ein neuer Wert nur, wenn ein neuer Gang enthuellt wird, kein rr(), kein
        // dt-getriebener Zustand.
        const proPeriode=Math.max(1,Math.round(art.rundenN/3));
        const periode=Math.min(3,Math.ceil(gangJetzt/proPeriode));
        const gangInPeriode=gangJetzt-(periode-1)*proPeriode;
        const uhrRest=Math.max(0,180-Math.round((gangInPeriode/proPeriode)*180));
        const uhrTxt=Math.floor(uhrRest/60)+":"+String(uhrRest%60).padStart(2,"0");
        // PRIORITAETS-LAMPE "P": NUR wenn `gefechtGleichstand` UND beide Fechter ihren
        // letzten Gang enthuellt haben (Abschnitt 1, Befund 2 des Dokuments: `prioritaet`
        // steht schon beim Bau fest, ist vor dem letzten Gang also ein Spoiler-Leck).
        const beideFertig=fertig(a)&&fertig(b);
        const prioA=beideFertig&&a.gefechtGleichstand&&a.prioritaet;
        const prioB=beideFertig&&b.gefechtGleichstand&&b.prioritaet;
        const tafelY=laneY-halbH-14;
        const segA=(prioA?"[P] ":"")+(a.treffer||0);
        const segMid="  ·  "+periode+". PERIODE  "+uhrTxt+"  ·  Gang "+gangJetzt+"/"+art.rundenN+"  ·  ";
        const segB=(b.treffer||0)+(prioB?" [P]":"");
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wA=ctx.measureText(segA).width, wB=ctx.measureText(segB).width;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wMid=ctx.measureText(segMid).width;
        let tsx=cx-(wA+wMid+wB)/2;
        ctx.textAlign="left"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
        ctx.strokeText(segA,tsx,tafelY); ctx.fillText(segA,tsx,tafelY); tsx+=wA;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2e9d8";
        ctx.strokeText(segMid,tsx,tafelY); ctx.fillText(segMid,tsx,tafelY); tsx+=wMid;
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#3fb56a";
        ctx.strokeText(segB,tsx,tafelY); ctx.fillText(segB,tsx,tafelY);
        ctx.textAlign="center";
        // KLINGENKONTAKT-FUNKE (Auftrag Punkt 1, Treffer-Fall): stepFechten() setzt vizFunkeT
        // auf BEIDEN Beteiligten gleichzeitig — genau EINE Zeichnung am Beruehrungspunkt reicht.
        const funke=Math.max(a.vizFunkeT||0,b.vizFunkeT||0);
        if(funke>0){
          const leben=funke/FECHT_FUNKE_T;
          const fx=(ax+bx)/2, fy=(ay+by)/2;
          // PixelLab-Funke (17.11., fx_klingen, 2-fach, 7 Bilder ueber FECHT_FUNKE_T); Rueckfall: Canvas-Funke.
          if(!zeichneFxBild("fx_klingen",fx,fy,1-leben,null,2)){
          ctx.save(); ctx.globalAlpha=leben; ctx.globalCompositeOperation="lighter";
          const grad=ctx.createRadialGradient(fx,fy,0,fx,fy,16);
          grad.addColorStop(0,"#fff6d0"); grad.addColorStop(0.5,"#f2c94c"); grad.addColorStop(1,"rgba(242,201,76,0)");
          ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(fx,fy,16,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle="#fff6d0"; ctx.lineWidth=1.4;
          for(let s=0;s<5;s++){
            const ang=(s/5)*Math.PI*2+funke*9;
            ctx.beginPath(); ctx.moveTo(fx,fy); ctx.lineTo(fx+Math.cos(ang)*10*leben,fy+Math.sin(ang)*10*leben); ctx.stroke();
          }
          ctx.restore();
          }
        }
        // Q1 -- TREFFER-TREPPE unter der Bahn (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // die Fechten-Variante der Verlaufskurve, weil seit F1 der Trefferstand das Ergebnis
        // ist, nicht der Vorteil.
        zeichneTrefferTreppe(xL,laneY+halbH+8,bahnLen,20,a,b,art);
      } else {
        // LESBARKEIT DER NEBENBAHNEN (Broadcast-Audit Runde 2, 30.09., Punkt 23, Abschnitt
        // 3.5: "Nebenbahnen winzig, Trefferstand kaum lesbar") -- 1.5px groessere Schrift,
        // hellerer Ton (naeher an --ink als am gedaempften --faint-Grau), reine Anzeige.
        ctx.font="600 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7cedb";
        const bahnTxt="Bahn "+(i+1)+" · "+(a.treffer||0)+":"+(b.treffer||0);
        ctx.fillText(bahnTxt,cx,laneY-halbH-8);
        // F-B1 MINI-LAMPE (Dokument Abschnitt 5): "wo passiert gerade was" der uebrigen
        // Bahnen auf einen Blick, ohne die kompakte Zeile zu sprengen.
        if((a.vizLampeT||0)>0||(b.vizLampeT||0)>0){
          const tw=ctx.measureText(bahnTxt).width;
          ctx.beginPath(); ctx.arc(cx+tw/2+7,laneY-halbH-10,2,0,Math.PI*2);
          ctx.fillStyle=(a.vizLampeT||0)>0?"#e0463c":"#3fb56a"; ctx.fill();
        }
      }
    };

    // GROSSE NAHANSICHT: das Fokus-Gefecht, deutlich groesser als zuvor (Broadcast-Audit
    // Runde 2, 30.09., Punkt 23, Abschnitt 3.5: "obere Canvas-Haelfte leer") -- sk 1.45
    // statt 1.3 (Rang-2-Befund des ersten Audits war bereits "sk 1.3 statt hoechstens
    // 1.0/0.55", jetzt noch etwas deutlicher). `laneY` bleibt bei H*0.36: die Mannschafts-
    // Leiste (H*0.145, Hoehe 20, Unterkante ~88px bei H=470) und die Kachel-OBERKANTE am
    // Fokusgefecht (laneY=H*0.36, ~88.2px) liegen im bestehenden Layout nur 0-2px auseinander
    // -- die Kachel kann nicht weiter ausweichen, ein Hochziehen von `laneY` wuerde sie in
    // die Leiste schieben. Die Stellschraube ist deshalb die Figur selbst: `b.vollbild`-
    // Kreaturen werden ueber `skEff` auf sk=1.3 gedeckelt, s. Kollisionsrechnung dort.
    // Reine Zeichenmasse, `gross`-Zweig liest nur a/b.treffer/aktuell/vizLampeT/vizFunkeT --
    // kein neuer Zustand.
    zeichneBahn(fechtenFokus,mitte,gardeAbstand,H*0.36,1.45,true);

    // DIE UeBRIGEN GEFECHTE KLEIN AM UNTEREN RAND — kompakte Mini-Bahnen statt eines zweiten
    // gleich grossen Streifens, dieselbe Idee wie zeichneSchach()s Mini-Bretter/zeichneTennis()s
    // Mini-Chips oben. JEDE Mini-Bahn bekommt ihr EIGENES Zentrum (rx) und einen schmalen
    // eigenen Fechter-Abstand (miniCw, fest statt gardeAbstand*Bahnlaenge) -- sonst wuerden
    // alle Mini-Gefechte exakt uebereinander auf der grossen Bahnmitte landen.
    const andere=[]; for(let i=0;i<bretter;i++){ if(i!==fechtenFokus)andere.push(i); }
    const miniY=H*0.87, miniCw=22, spanne=W-160;
    andere.forEach((i,k)=>{
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      zeichneBahn(i, rx, miniCw, miniY, 0.42, false);
    });

    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Fechter des neu fokussierten Gefechts (Broadcast-Optik-Dokument Abschnitt 3).
    const [fechtenFokusHeim]=paar(fechtenFokus);
    zeichneBauchbinde("fechten-"+fechtenFokus,fechtenFokusHeim,art,W/2,H-16,260);

    // SCHWEBETEXTE ("+X"/"kommt zu spaet"/"setzt den Treffer", aus stepBuehne()s schwebe())
    // — ueber der gemeinsamen posMap (Fokus-Gefecht UND Mini-Gefechte), weil die Bahn-
    // Positionen (anders als bei Tennis) je Brett UND je Ausfall-/Parade-Phase schwanken.
    for(const f of floats){
      if(f._teilnehmer==null)continue;
      const p=posMap.get(f._teilnehmer); if(!p)continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      ctx.fillText(f.txt,p.x,p.y-34-((1-f.life)*20));
      ctx.globalAlpha=1;
    }
  }

