  // ================== TAKESHI'S CASTLE: ZEHN FALLEN-BILDER ==================
  // (docs/design/takeshi-schach-optik-gameplay-plan-05-09.md, Teil B.3/B.6.) Typ und
  // Durchgang bestimmen das Bild: Station i<7 zeigt die erste Fassung, i>=7 die zweite —
  // mit dem gewaehlten Kurs (HUERDEN_TYP, s. bauSpurt) folgt das Bild dem TYP der Falle,
  // nicht der Stationsnummer, also wechselt es mit dem Kurs.
  function fallenTyp(i){ return HUERDEN_TYP(i); }
  function fallenLook(i){ const A=BA(); const t=fallenTyp(i); const v=A.fallenBild[t]||["huerde"];
    return v[Math.floor(i/A.hindernisTypen.length)%v.length]; }
  // BURGPUNKTE (B.5 des Plans, Chris' Entscheidung 05.09.: sie SIND die Wertung fuer
  // Takeshi's Castle, nicht nur Anzeige) — W4: je Falle Stufe x (1 - Stopp-Anteil),
  // ein Sturz kostet die halbe Stufe, sauber/durchgebrochen zaehlen ohne Abzug voll bzw.
  // schon ueber den kleineren Stopp-Anteil. Dieselbe Formel liest MOTOREN["takeshis-
  // castle"].wert() (mit Zielbonus fuer Finisher) und die Anzeige hier (ohne Zielbonus,
  // waehrend das Rennen noch laeuft — ein Laeufer, der noch nicht im Ziel ist, hat keinen
  // Platz, den der Bonus lesen koennte).
  function burgpunkte(u){ const St=BA().fallenStufe||{}; let p=0;
    for(const f of (u.fallen||[])){ const st=St[f.typ]??1; p+=st*(1-f.stoppAnteil)-(f.aus==='sturz'?st*0.5:0); }
    // TAKESHI-KURS lang (29.11.): jede Falle zaehlt 14/fallen -- die Sterne bleiben auf der alten Skala, der Zielbonus behaelt sein Gewicht.
    return BA().fallenNorm?p*BA().fallenNorm:p; }
  // ZIELBONUS (der W4-Anteil, den die Sterne allein nicht tragen): wer ins Ziel kommt,
  // bekommt (N - Platz) / 2, Ausgeschiedene nichts. Der Platz steht fest, sobald der
  // Laeufer im Ziel ist (rennFertig ist die Zielreihenfolge; Ausgeschiedene stehen zwar
  // auch darin, zaehlen aber nicht mit) — der Bonus ist also LIVE berechenbar, nicht erst
  // am Rennende. Genau dieselbe Zahl, die MOTOREN["takeshis-castle"].wert() vergibt
  // (dort: N minus Index in der nach `fertig` sortierten Reihe, Ausgeschiedene nach den
  // Finishern, also identisch).
  function zielbonus(u){
    if(u.fertig==null||u.raus)return 0;
    // 0-BASIERTER Index, absichtlich nicht platz-1-basiert: die alte wert()-Formel (vor
    // diesem Umzug) rechnete `(LAEUFER.length - reihe.indexOf(u)) * 0.5` mit `reihe` = ALLE
    // Laeufer nach `fertig` sortiert (Ausgeschiedene fallen ans Ende) — reihe.indexOf(u)
    // ist fuer einen echten Finisher derselbe 0-basierte Index wie hier. Mit `+1`
    // (1-basierter Platz) waere jeder Bonus um 0,5 zu klein gewesen — bei der Umsetzung
    // nachgemessen: das aenderte rho je Spiel nicht (konstanter Versatz fuer alle
    // Finisher), verschob aber rho Saison von 0,930 auf 0,923, weil Teilnehmer mit
    // unterschiedlicher Finish-Quote den Versatz unterschiedlich oft einsammeln. Ohne
    // `+1` ist wert() wieder bit-identisch zu main.
    const idx=rennFertig.filter(x=>!x.raus).indexOf(u);
    return idx>=0?(LAEUFER.length-idx)*0.5:0;
  }
  // DIE EINE ZAHL: Sterne plus Zielbonus = W4 = die Wertung. Mauer, Laeuferzeile,
  // Kopfzeile, Overlay und wert() lesen alle diese Funktion (Prototyp 06.09.).
  function burgwertung(u){ return (typeof tkLive!=="undefined"&&tkLive)?tkLivePunkte(u):burgpunkte(u)+zielbonus(u); }
  // FALLEN-AUSGANG FUER DIE ZEICHNUNG (Item 3, Recherche-Dokument Abschnitt 2.2/2.3):
  // reine Lesefunktion auf u.fallen[...].aus, das stepSpurt laengst schreibt (:'sauber'/
  // 'durchbruch'/'sturz') -- schreibt selbst nichts zurueck, kein rr()-Aufruf, kein Einfluss
  // auf wert()/Burgpunkte. `u.fallen.length-1===i` funktioniert, weil jeder Laeufer dieselbe
  // Fallen-Reihenfolge in derselben Zaehlung durchlaeuft (kein Ueberspringen moeglich) --
  // der Eintrag an Index `u.fallen.length-1` IST also die Falle Nummer i. `u.huerde>0` ist
  // derselbe Zaehler, der den Stopp an der Falle laufen laesst (":Zeile 17029"), hier als
  // "wie lange steht er noch davor" gelesen. Bei mehreren Laeufern an derselben Falle
  // gewinnt der schwerere Ausgang (Sturz vor Durchbruch vor Sauber), damit die Falle nie
  // den harmlosesten Fall zeigt, waehrend nebenan jemand stuerzt.
  function fallenAusgang(i){
    let aus=null;
    for(const u of LAEUFER){
      if(!(u.huerde>0)||!u.fallen||!u.fallen.length||u.fallen.length-1!==i)continue;
      const a=u.fallen[u.fallen.length-1].aus;
      if(a==="sturz")return "sturz";
      if(a==="durchbruch")aus="durchbruch";
      else if(a==="sauber"&&!aus)aus="sauber";
    }
    return aus;
  }
  // KULISSEN-QS NACHBESSERUNG (08.11., zu PR #1362): Chris am Vorher/Nachher-Screenshot,
  // woertlich: "da ist ja einfach nur so ein Viereck Wasser, das ist ja gar nicht in die
  // Karte integriert ... Kann man das irgendwie noch anpassen und drehen, dass es wenigstens
  // auch der Neigung der Strecke entspricht und dass das sauber aussieht". `wasser()` und der
  // `fillRect`-Block von "eis" zeichneten bildschirm-achsenparallel, ohne jede Ruecksicht auf
  // die lokale Streckenrichtung -- und mit einer harten Rechteckkante obendrauf. Zwei
  // unabhaengige Korrekturen, beide rein zeichnerisch, keine Positions-/Trefferlogik:
  //  1. ROTATION: `zeichneFalleTakeshi` bekommt den optionalen Parameter `winkel` (Radiant,
  //     Default 0 -- der zweite Aufrufer, die Burgpunkte-Spur mit ihren geraden, parallelen
  //     Bahnen, bleibt damit unveraendert). Der Routen-Aufrufer uebergibt
  //     Math.atan2(r.ty,r.tx) -- `r.tx,r.ty` ist die Tangente, die routeXY() (nur lesend
  //     benutzt) an der Fallen-Position ohnehin schon liefert.
  //  2. WEICHE KANTE: `weicheFlaeche()` ersetzt die harte Rechteckkante durch eine leicht
  //     unregelmaessige Uferlinie (Vorbild: der Ellipse-Clip, den "steine" fuer die
  //     einzelnen Trittsteine schon nutzt, Zeile ~43421 unten) plus einen weichen
  //     Schlagschatten/Vignette-Rand -- damit die Flaeche wie ins Gelaende eingelassen wirkt
  //     statt wie ein Sticker obendrauf. `i` (die Fallen-Nummer) liefert den Formzufall
  //     deterministisch, keine neue Zufallsquelle.
  // Systematisch durchgesehen: "schlamm" (Dragon God Lake) hat denselben Fehler (reiner
  // `fillRect`, keine Rotation, harte Kante) und bekommt dieselbe Behandlung. Alle anderen
  // Faelle (tuer, raeder, seilwand, walzen, spitzen, labyrinth) zeichnen aufrecht stehende
  // oder ohnehin schon rotierte/animierte Objekte (Tuer, Rad, Leiter, Walze, Pfahl, Mauer) --
  // keine flaechige Boden-Textur, also kein Fall fuer diese Behandlung.
  const uferPfad=(cx,cy,rx,ry,i)=>{
    ctx.beginPath();
    const n=14;
    for(let k=0;k<=n;k++){ const ang=(k/n)*6.283;
      const j=1+0.09*Math.sin(ang*3+i*2.3)+0.05*Math.sin(ang*5+i*1.1);
      const px=cx+Math.cos(ang)*rx*j, py=cy+Math.sin(ang)*ry*j;
      if(k===0)ctx.moveTo(px,py); else ctx.lineTo(px,py); }
    ctx.closePath();
  };
  const weicheFlaeche=(cx,cy,rx,ry,i,zeichnen)=>{
    ctx.save();
    uferPfad(cx,cy,rx,ry,i);
    ctx.save(); ctx.clip();
    zeichnen();
    // weicher Schlagschatten/Vignette am Rand -- eingelassen statt aufgeklebt.
    const grad=ctx.createRadialGradient(cx,cy,Math.min(rx,ry)*0.45,cx,cy,Math.max(rx,ry)*1.05);
    grad.addColorStop(0,"rgba(0,0,0,0)"); grad.addColorStop(1,"rgba(0,0,0,.40)");
    ctx.fillStyle=grad; ctx.fillRect(cx-rx*1.3,cy-ry*1.3,rx*2.6,ry*2.6);
    ctx.restore();
    // dunkler, leicht unregelmaessiger Uferrand (Kiesel-/Schlamm-Andeutung).
    uferPfad(cx,cy,rx,ry,i);
    ctx.strokeStyle="rgba(28,20,12,.55)"; ctx.lineWidth=2; ctx.stroke();
    ctx.restore();
  };
  function zeichneFalleTakeshi(i,x,y,b,winkel=0){
    const look=fallenLook(i), t=rennT;
    const aus=fallenAusgang(i);
    const wasser=()=>{ if(!(aDa("hind_wasser_l")&&aDa("hind_wasser_r")))return false;
      const yo=Math.round(y-15);
      ctx.save(); ctx.translate(x,y); ctx.rotate(winkel); ctx.translate(-x,-y);
      weicheFlaeche(x+16,y+1,48,15,i,()=>{
        ctx.drawImage(aBild.hind_wasser_l,Math.round(x-32),yo); ctx.drawImage(aBild.hind_wasser_r,Math.round(x),yo);
      });
      ctx.restore();
      return true; };
    switch(look){
      case "labyrinth": { // Honeycomb Maze: zwei Mauerstuecke, die Luecke sitzt je Bahn woanders.
        // REAGIERT AUF DEN AUSGANG (Item 4): bei durchbruch wackeln die stehenbleibenden
        // Mauerstuecke kurz nach, bei sauber gluehen die Kanten der Luecke kurz gruen.
        if(!aDa("burg_mauer"))break; const m=aBild.burg_mauer; const luecke=((b+i)%3);
        const wackel=aus==="durchbruch"?Math.sin(t*30)*2:0;
        const teile=[[x-30,0],[x-8,1],[x+14,2]]; for(const [tx,k] of teile){ if(k===luecke)continue; ctx.drawImage(m,k*40,8,36,56,Math.round(tx+wackel),Math.round(y-24),18,28);}
        if(aus==="sauber"){ ctx.strokeStyle="rgba(120,220,140,.75)"; ctx.lineWidth=2;
          ctx.strokeRect(Math.round(teile[luecke][0]-2),Math.round(y-26),22,32); }
        break; }
      case "steine": { // Skipping Stones: Wasser und drei Trittsteine.
        // REAGIERT AUF DEN AUSGANG: der zuletzt genommene Stein (Kandidat unter dem
        // Laeufer) hellt bei sauber kurz auf, kippt sichtbar bei durchbruch/sturz — bei
        // sturz zusaetzlich ein Wasserring, derselbe Ring-Baustein wie bei den Blasen.
        wasser(); const st=aMust("boden_stein");
        const mitte=(b+i)%3;
        const dxs=[-18,0,18];
        dxs.forEach((dx,k)=>{
          const treffer=aus&&k===mitte%3;
          const kipp=treffer&&(aus==="durchbruch"||aus==="sturz")?0.22:0;
          ctx.save(); ctx.translate(x+dx,y-4); if(kipp)ctx.rotate(kipp);
          ctx.beginPath(); ctx.ellipse(0,0,7,5,0,0,6.283); ctx.clip();
          ctx.fillStyle=treffer&&aus==="sauber"?"#c9c2ae":(st||"#9a9486"); ctx.fillRect(-8,-6,16,12);
          ctx.restore();
          ctx.strokeStyle="rgba(0,0,0,.45)"; ctx.lineWidth=1; ctx.beginPath(); ctx.ellipse(x+dx,y-4,7,5,0,0,6.283); ctx.stroke();
          if(treffer&&aus==="sturz"){ ctx.strokeStyle="rgba(150,200,230,.6)"; ctx.lineWidth=1.5;
            ctx.beginPath(); ctx.ellipse(x+dx,y-2,11,6,0,0,6.283); ctx.stroke(); }
        });
        break; }
      case "tuer": { // Knock Knock: Tueren — je Bahn eine aus Papier (hell) oder aus Holz.
        // REAGIERT AUF DEN AUSGANG (Item 3): 'sauber' schwingt die Tuer weit auf (schmalere
        // Breite ab der linken Angel), 'durchbruch' ruettelt sie samt Riss-Blitz, 'sturz'
        // wackelt sie nur leicht nach.
        if(!aDa("falle_tuer"))break;
        const jitter=aus==="durchbruch"?Math.sin(t*40)*3:(aus==="sturz"?Math.sin(t*22)*1.5:0);
        const w=aus==="sauber"?14:24;
        ctx.drawImage(aBild.falle_tuer,Math.round(x-12+jitter),Math.round(y+3-48),w,48);
        if((b+i)%2===0){ ctx.globalAlpha=0.38; ctx.fillStyle="#fff7e0"; ctx.fillRect(x-10+jitter,y+3-44,w-4,40); ctx.globalAlpha=1; }
        if(aus==="durchbruch"){ ctx.strokeStyle="rgba(255,90,60,.85)"; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(x-2,y-30); ctx.lineTo(x+3,y-18); ctx.lineTo(x-2,y-6); ctx.stroke(); }
        break; }
      case "brueckenball": { // Bridge Ball: Planke ueber Wasser, ein Pendelball schwingt quer.
        // REAGIERT AUF DEN AUSGANG: bei durchbruch/sturz schlaegt der Ball sichtbar staerker
        // und schneller aus (Vorschlag des Berichts, Abschnitt 2.3), bei sturz zusaetzlich rot.
        wasser(); if(aDa("hind_balken"))ctx.drawImage(aBild.hind_balken,Math.round(x-32),Math.round(y-2-32));
        const heftig=aus==="durchbruch"||aus==="sturz";
        const amp=heftig?1.35:0.7, tempo=heftig?4.4:2.2;
        const w=Math.sin(t*tempo+b*0.9)*amp, px=x+Math.sin(w)*26, py=y-52+Math.cos(w)*26;
        ctx.strokeStyle="#d9c9a0"; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(x,y-54); ctx.lineTo(px,py); ctx.stroke();
        ctx.fillStyle=aus==="sturz"?"#e0685f":"#c0504a"; ctx.beginPath(); ctx.arc(px,py,heftig?7.5:6,0,6.283); ctx.fill(); ctx.strokeStyle="#5a1f1c"; ctx.stroke(); break; }
      case "eis": { // Slip Way: eine Eisbahn quer ueber die Spur.
        // REAGIERT AUF DEN AUSGANG: bei sturz eine zusaetzliche, dunklere Rutschspur quer
        // ueber die Bahn — die Linie, die der Sturz auf dem Eis hinterlassen haette.
        const e=aMust("boden_eis");
        ctx.save(); ctx.translate(x,y); ctx.rotate(winkel); ctx.translate(-x,-y);
        weicheFlaeche(x,y-9,24,15,i,()=>{
          ctx.globalAlpha=0.9; ctx.fillStyle=e||"#bfe9ff"; ctx.fillRect(x-24,y-24,48,30); ctx.globalAlpha=1;
          ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=1; for(let k=0;k<3;k++){ctx.beginPath();ctx.moveTo(x-20+k*14,y-20);ctx.lineTo(x-8+k*14,y-2);ctx.stroke();}
          if(aus==="sturz"){ ctx.strokeStyle="rgba(70,110,140,.55)"; ctx.lineWidth=3;
            ctx.beginPath(); ctx.moveTo(x-20,y-6); ctx.lineTo(x+20,y-14); ctx.stroke(); }
        });
        ctx.restore();
        break; }
      case "raeder": { // High Rollers: ein rollendes Rad pendelt ueber die Spur.
        // REAGIERT AUF DEN AUSGANG: schneller/weiter bei durchbruch, dazu ein paar Funken;
        // langsamer, weiter ausholender Pendelschlag bei sturz.
        if(!aDa("deko_rad"))break;
        const heftig=aus==="durchbruch", gebremst=aus==="sturz";
        const ox=Math.sin(t*(gebremst?2.6:1.3)+b*0.7)*(gebremst?26:18);
        ctx.save(); ctx.translate(x+ox,y-12); ctx.rotate(t*(heftig?6:3)+b); ctx.drawImage(aBild.deko_rad,-14,-14,28,28); ctx.restore();
        ctx.globalAlpha=0.25; ctx.fillStyle="#000"; ctx.beginPath(); ctx.ellipse(x+ox,y+2,12,4,0,0,6.283); ctx.fill(); ctx.globalAlpha=1;
        if(heftig){ ctx.strokeStyle="rgba(255,210,90,.9)"; ctx.lineWidth=1.5;
          for(const ang of [0.3,2.4,4.5]){ ctx.beginPath();
            ctx.moveTo(x+ox+Math.cos(ang)*14,y-12+Math.sin(ang)*14);
            ctx.lineTo(x+ox+Math.cos(ang)*22,y-12+Math.sin(ang)*22); ctx.stroke(); } }
        break; }
      case "seilwand": { // Border Wall: Palisade mit Strickleiter.
        // REAGIERT AUF DEN AUSGANG: die Leiter schwingt bei durchbruch/sturz sichtbar aus,
        // ruhig bei sauber.
        if(aDa("hind_wand"))ctx.drawImage(aBild.hind_wand,Math.round(x-16),Math.round(y+3-64));
        const heftig=aus==="durchbruch"||aus==="sturz";
        const schwung=heftig?Math.sin(t*10)*4:0;
        if(aDa("falle_strickleiter")){ctx.globalAlpha=0.95;
          ctx.save(); ctx.translate(schwung,0);
          ctx.drawImage(aBild.falle_strickleiter,8,0,24,64,Math.round(x-8),Math.round(y+1-60),16,60);
          ctx.restore(); ctx.globalAlpha=1;}
        break; }
      case "walzen": { // Roller Game: zwei Rollen, die auf und ab wippen.
        // REAGIERT AUF DEN AUSGANG: staerkeres, schnelleres Wippen bei durchbruch/sturz.
        if(!aDa("falle_walze"))break;
        const heftig=aus==="durchbruch"||aus==="sturz";
        for(const k of [-13,13]){ const dy=Math.sin(t*(heftig?9:4)+b+k)*(heftig?6:3); ctx.drawImage(aBild.falle_walze,Math.round(x+k-14),Math.round(y-18+dy),28,28);}
        break; }
      case "schlamm": { // Dragon God Lake: Schlammgrube mit Blasen.
        // REAGIERT AUF DEN AUSGANG: ein Sturz loest statt der ruhigen Blasen einen kurzen
        // Spritzer aus (mehr, groessere Blasen, kurzzeitig) — ausgeloest statt zeitgesteuert.
        // Dasselbe Muster wie "eis"/"wasser" (reiner fillRect, keine Rotation, harte Kante),
        // im Kulissen-QS-Nachtrag 08.11. systematisch gefunden -- dieselbe Behandlung. Die
        // Blasen bleiben bewusst ausserhalb der Rotation: sie sind kreisrund und saisonal
        // unabhaengig von der Streckenneigung, eine Drehung aendert an ihnen nichts Sichtbares.
        // Nur-PixelLab-Audit 17.11.: die Grube liest die PixelLab-Kachel `boden_schlamm` (dieselbe,
        // die das Seeufer der Route schon traegt) statt der LPC-Erde, die erst per Multiply zu
        // Schlamm abgedunkelt werden musste. Die Schlammkachel ist schon dunkelbraun-nass, das
        // Multiply faellt deshalb weg. Rueckfall ohne Kachel: exakt die alte Primitiv-Flaeche.
        const er=aMust("boden_schlamm");
        ctx.save(); ctx.translate(x,y); ctx.rotate(winkel); ctx.translate(-x,-y);
        weicheFlaeche(x,y-9,28,15,i,()=>{
          ctx.fillStyle=er||"#4a3a28"; ctx.fillRect(x-28,y-24,56,30);
          if(!er){ ctx.globalCompositeOperation="multiply"; ctx.fillStyle="#6a5a44"; ctx.fillRect(x-28,y-24,56,30); ctx.globalCompositeOperation="source-over"; }
        });
        ctx.restore();
        const spritzer=aus==="sturz";
        ctx.strokeStyle="rgba(255,255,255,.35)"; for(let k=0;k<3;k++){const ph=(t*0.9+k*0.37+b*0.11)%1; ctx.beginPath(); ctx.arc(x-16+k*16,y-4-ph*14,2+ph*3,0,6.283); ctx.stroke();}
        if(spritzer&&!zeichneFxBild("fx_spritzer",x,y-4,(t*1.45)%1,"#b08d5e",1.5)){ ctx.strokeStyle="rgba(255,255,255,.6)";
          for(let k=0;k<5;k++){const ph=(t*2.4+k*0.31)%1; ctx.beginPath(); ctx.arc(x-24+k*12,y-6-ph*22,2+ph*4,0,6.283); ctx.stroke();} }
        break; }
      case "spitzen": { // Final Fall: spanischer Reiter.
        // REAGIERT AUF DEN AUSGANG: bei durchbruch/sturz ein kurzer roter Aufprallblitz.
        if(!aDa("falle_spitzen"))break; ctx.drawImage(aBild.falle_spitzen,0,96,32,32,Math.round(x-16),Math.round(y+3-32),32,32);
        if(aus==="durchbruch"||aus==="sturz"){ ctx.strokeStyle="rgba(220,80,60,.7)"; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(x-10,y-20); ctx.lineTo(x+2,y-10); ctx.lineTo(x-6,y-2); ctx.stroke(); }
        break; }
      default: { ctx.fillStyle="#e6e0d2";ctx.fillRect(x-14,y-13,28,3); ctx.fillStyle="#9a9486";ctx.fillRect(x-14,y-10,3,10);ctx.fillRect(x+11,y-10,3,10); }
    }
  }

  // Spurt: Rasen, Bahnen, Huerden, Baumreihe. Bahnen und Huerden kommen aus DENSELBEN
  // Konstanten, mit denen das Rennen rechnet (BAHNEN, HUERDEN, bahnY) — vorher zeigte der
  // Boden vier Bahnen und drei Huerden, waehrend die Simulation mit acht und vier lief.
  // ============ TAKESHI'S CASTLE: DIE ROUTE DURCH MIDORIYAMA ============
  // Kein Bahn-Rechteck, keine waagerechten Spuren: eine Karte des Gelaendes, EINE
  // gewundene Route darauf, die zehn Fallen-Bilder aus der Burgpunkte-Runde an ihren
  // Wegpunkten, die Burg am Routenende. Alles unter der Weltkamera (translate/scale),
  // damit die Burg beim Heranzoomen wirklich naeher kommt und die Kachelmuster mitwachsen.
  // Nur das HUD (Burgpunkte, Kursname, Zoom) liegt im Bildschirmraum.
  // Entwurf und Quellen: docs/design/takeshi-schlammroute-plan-06-09.md, Abschnitt 3/4.
  //
  // TON (Ziel 3, A4, 10.09.): Publikums-Loop, exakt dasselbe Muster wie hebenPublikumAn/
  // tonLoopStart("gewichtheben") bei bodenHeben() (:12119) und der Breaking-Publikums-Loop
  // aus PR #875/#876 -- inklusive des N1-Fixes aus Opus-Review PR #879 (Abschnitt 6):
  // reset() setzt takeshiPublikumAn unten explizit zurueck, sonst haelt die Flagge nach
  // dem ersten Reset "schon gestartet" und der Loop kommt im zweiten Takeshi-Kampf nie
  // wieder.
