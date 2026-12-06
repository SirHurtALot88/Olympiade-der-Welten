  // ================== EISKUNSTLAUF: DUETT-BUEHNENBILD (#856/#857, gehaertet Ziel 2) ==================
  // Eigene Zeichenfunktion, exklusiv hinter `art.duett` (BUEHNE_ART.eiskunstlauf) — die
  // einzige Beruehrung mit dem geteilten `zeichneBuehne()`-Dispatcher ist die eine
  // Zeile dort, genau das von der Opus-Synthese verlangte Muster (Abschnitt 7 der
  // Recherche / Abschnitt 4 der Synthese: eigener Flag, eigene Funktion, kein Eingriff
  // in den generischen Zweig, den die sieben Geschwister-Buehnen weiter durchlaufen).
  //
  // BORDMITTEL STATT NEUEM SPRITE-RIG (Recherche Abschnitt 6, Vorbild zeichneHeben()):
  // zeichneSprite()-Aufrufe plus selbst gezeichnete Kufenspuren — reine Canvas-Primitiven,
  // wie die Hantel bei Gewichtheben.
  //
  // DREI ROLLEN STATT EINES GEDRAENGES (13.09.). Bis hierher zeigte diese Funktion ALLE
  // Paare gleichzeitig in voller Groesse. Jetzt richtet sie sich nach u.vizRolle (aus
  // stepKuer(), s. dort): das Paar im Spotlight wird unveraendert gross mit Kufenspur,
  // Elementen und voller Beschriftung gezeichnet, der Startbereich an der Bande klein
  // (0,58) und gedimmt mit blosser Startnummer, das Kiss-and-Cry mittelgross mit seiner
  // Endpunktzahl auf einem Monitor, und wer laenger fertig ist, blendet ueber u.vizAus aus.
  // Der Solo-Rest bei ungerader Feldgroesse ("Frage A" im bauBuehne()-Kommentar) ist dabei
  // einfach eine Gruppe mit einem Mitglied, kein Sonderfall.
  //
  // DAZU DIE ZWISCHENSTAND-TAFEL (zeichneEisStand() direkt darueber) — Chris' "man hat gar
  // keine indikation welche leute sich gerade besser schlagen als andere".
  //
  // DIE FUSION SELBST PASSIERT NICHT HIER. Sie steht in bauBuehne() (Kommentar "DUETT"
  // dort), lange bevor irgendetwas gezeichnet wird — diese Funktion liest nur `u.duettN`
  // (von derselben Stelle gesetzt), um zu wissen, wer neben wem steht. `u.summe`/
  // `u.runden` sind zu diesem Zeitpunkt schon die fertig fusionierten Werte, exakt wie bei
  // jeder anderen Buehnen-Disziplin — deshalb reicht hier derselbe "Pkt"/Punktesaeule-Code
  // wie im generischen Zweig, nur mit anderer Positionierung.
  //
  // OPUS-PLAN 10.09., ZIEL 2, ABSCHNITT 5.3-HAeRTUNG (gegenueber der urspruenglichen
  // Fassung): Position kommt aus stepKuer()s u.vizX/u.vizY statt aus einem festen
  // Rasterplatz — mit Rueckfall auf den Platz, den stepKuer() im ersten Durchlauf ohnehin
  // setzen wird, SOLANGE u.vizX==null ist (also nur im allerersten Bild, bevor stepKuer()
  // ueberhaupt einmal gelaufen ist; das alte Zwei-Reihen-Raster als Rueckfall ist mit der
  // Spotlight-Rotation gegenstandslos geworden). Die
  // statische Doppelellipse weicht der echten, ausblendenden Kufenspur (u.vizSpur). Weil
  // sich Paare jetzt frei ueber die Flaeche bewegen statt in zwei festen Reihen zu stehen,
  // kommt eine Tiefensortierung nach vizY dazu (der alte Rastercode brauchte das nicht).
  // Etiketten haengen an vizY und klappen nahe am unteren Bandenrand nach oben (die
  // Sicht-QA zeigte hier "schneidet in die Podestkante").
  function zeichneEisstaub(x,y,seed){
    // M4 (Abschnitt 5.4): kurzlebige helle Partikel am Kufenpunkt bei Landung/Pirouette.
    // Eigene, kleine Routine statt der zeichnePartikelEffekt()-Closure aus zeichneSprite()
    // (die dort lokal ist und nur fuer b.effekt-Requisiten EINES Sprites gebaut wird) —
    // gleiche Bauart wie diese: rein aus buehneT/seed berechnet, kein Array, kein rr().
    // PixelLab-Eisspray (17.11., fx_eisstaub, Schleife 0,5 s); Rueckfall: die fuenf Punkte.
    if(zeichneFxBild("fx_eisstaub",x,y,(buehneT*2+seed*0.173)%1,null,3))return;
    for(let i=0;i<5;i++){
      const phase=(buehneT*2.6+seed*1.7+i*1.3)%1;
      const a=0.7*(1-phase);
      if(a<=0.03)continue;
      const ang=seed*2.1+i*1.9, dist=phase*11;
      ctx.globalAlpha=a; ctx.fillStyle="#eaf6ff";
      ctx.beginPath(); ctx.arc(x+Math.cos(ang)*dist,y+Math.sin(ang)*dist*0.5,1.3,0,6.2832); ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  // FUEHRUNG IM BILD -- GEMEINSAME SORTIERUNG (Broadcast Runde 2, Vorschlag 2, 26.09.).
  // Exakt dieselbe Sortierregel, die zeichneEisStand() fuer die Zwischenstand-Tafel schon
  // brauchte -- jetzt einmal herausgezogen, damit Bandenlicht/Vorsprungsbalken (bodenEis)
  // und die Tafel selbst niemals unterschiedliche Fuehrende zeigen koennen. Reine
  // Ableseung von `u.summe`/`side`, keine neue Formel.
  function kuerZwischenstandZeilen(gruppen,aktiv){
    // E-F1 (Paket 1, 30.09.): "gelaufen" war `i<=aktiv` -- eine reine Positions-Annahme, die
    // voraussetzte, dass jedes Paar GENAU EINMAL auftritt und die Paare streng der Reihe
    // nach (Index 0,1,2,...) besucht werden. Seit die Kuer-Startreihenfolge aus dem
    // Kurzprogramm-Zwischenstand kommt (aufsteigend, s. bauBuehne()), kann ein Paar mit
    // NIEDRIGEM Index seine Kuer SPAETER laufen als eines mit hohem Index -- `i<=aktiv`
    // wuerde dann faelschlich "schon fertig" fuer ein Paar zeigen, das seine Kuer noch gar
    // nicht begonnen hat. Der robuste Ersatz fragt den ZUSTAND statt der Position: "hat
    // dieses Paar ueberhaupt schon eine Enthuellung gehabt" (`u.aktuell>=0`). Fuer den alten
    // Einzelblock-Fall (jede andere Buehnen-Disziplin, und Eiskunstlauf vor E-F1) ist das
    // exakt dieselbe Menge wie `i<=aktiv`, weil dort "schon dran gewesen" und "Index<=aktiv"
    // zusammenfallen (Gruppen werden dort streng der Reihe nach besucht) -- unveraendertes
    // Verhalten. Fuer E-F1s zwei Besuche bleibt es richtig: ein Paar zaehlt ab seinem ERSTEN
    // Kurzprogramm-Element als "gelaufen" (zeigt ab da seine laufend wachsende Punktsumme)
    // und bleibt es ueber die Wartezeit vor der Kuer hinweg -- genau das Verhalten, das
    // "PLATZ n nach dem Kurzprogramm" (E-B3-Plakette, s. zeichneDuett()) jetzt braucht, ohne
    // eine eigene neue Plakette schreiben zu muessen.
    const zeilen=gruppen.map((grp,i)=>({
      grp, i, gelaufen:grp.some(u=>(u.aktuell??-1)>=0),
      pkt:grp.reduce((s,u)=>s+(u.summe||0),0),
      side:grp[0].side
    }));
    zeilen.sort((a,b)=>(a.gelaufen===b.gelaufen)?(a.gelaufen?b.pkt-a.pkt:a.i-b.i):(a.gelaufen?-1:1));
    return zeilen;
  }
  // FUEHRENDE SEITE AUFS EIS UEBERSETZT (Vorschlag 2a/2c): Seite des Zwischenstand-
  // Fuehrenden plus die bisher enthuellten Punktsummen je Team -- alles, was das
  // Bandenlicht und der Vorsprungsbalken in bodenEis() brauchen. Ruft kuerStartliste()/
  // kuerAktiveGruppe() selbst auf, weil bodenEis() (Boden, vor den Teilnehmern gezeichnet)
  // anders als zeichneDuett() noch keine `gruppen`/`aktiv` zur Hand hat.
  function kuerEisFuehrung(){
    const gruppen=kuerStartliste();
    if(!gruppen.length)return null;
    const aktiv=kuerAktiveGruppe(gruppen);
    const gelaufen=kuerZwischenstandZeilen(gruppen,aktiv).filter(z=>z.gelaufen);
    if(!gelaufen.length)return null;
    const heim=gelaufen.filter(z=>z.side===0).reduce((s,z)=>s+z.pkt,0);
    const gast=gelaufen.filter(z=>z.side===1).reduce((s,z)=>s+z.pkt,0);
    return {side:gelaufen[0].side, heim, gast};
  }
  // L/C-VERGLEICH BEIM GLEICHEN ELEMENTSTAND (Broadcast-Optik Buehne-Auftritt 27.09., E-B2):
  // "liegt der Laeufer gerade ueber oder unter dem Fuehrenden" -- die NBC-Ecke, die die
  // Zwischenstand-Tafel bislang nicht beantwortet. FUEHRENDER (L) ist das bislang beste
  // VOLLSTAENDIG GELAUFENE Paar (nicht das gerade aktive -- sonst vergliche sich ein Paar mit
  // sich selbst), CURRENT (C) das gerade laufende Paar, BEIDE auf demselben Elementstand `k`
  // (das MINIMUM der beiden u.aktuell im aktiven Paar -- ein Partner, der schneller vorankam,
  // wird damit nicht ueber seinen EIGENEN Stand hinaus gelesen, dieselbe Spoiler-Regel wie bei
  // den Elementkaesten). Rein additiv aus runden[].punkte, keine neue Formel, kein rr().
  function kuerLC(){
    const gruppen=kuerStartliste();
    if(!gruppen.length)return null;
    const aktiv=kuerAktiveGruppe(gruppen);
    const zeilen=kuerZwischenstandZeilen(gruppen,aktiv);
    const fertige=zeilen.filter(z=>z.gelaufen&&z.i!==aktiv);
    if(!fertige.length)return null; // "vor der ersten fertigen Gruppe gibt es keine Referenz"
    const grpAktiv=gruppen[aktiv]||[];
    if(!grpAktiv.length)return null;
    const k=Math.min(...grpAktiv.map(u=>u.aktuell));
    if(k<0)return null;
    const summeBisK=(grp)=>grp.reduce((s,u)=>s+u.runden.slice(0,k+1).reduce((s2,r)=>s2+(r?r.punkte:0),0),0);
    return {l:summeBisK(fertige[0].grp), c:summeBisK(grpAktiv)};
  }
  // ZWISCHENSTAND-TAFEL (13.09., Chris: "man hat gar keine indikation welche leute sich
  // gerade besser schlagen als andere"). Direkt nach dem Vorbild der Wertungsgrafik, die
  // in jeder ISU-Uebertragung oben links steht: sie "always lists the event leader at the
  // top", darunter die laufende Punktzahl des gerade Laufenden, und darunter eine Reihe
  // farbiger Kaesten je Element — gruen sauber, rot gestuerzt/abgewertet (Sports
  // Illustrated, "How to Understand the Top-Left Scoring Graphic in Figure Skating
  // Broadcasts", 21.02.2018; Quellen gesammelt in
  // docs/design/eiskunstlauf-startreihenfolge-spotlight-recherche-13-09.md Abschnitt 3).
  //
  // RECHNET NICHTS. Jede Zahl hier ist eine bereits vorhandene: `u.summe` (von stepBuehne()
  // Enthuellung fuer Enthuellung aufgebaut), `u.aktuell`, `u.runden[r].ereignis` gegen
  // art.erfolgWort/art.failWort — dieselben Felder, die die Wertungstabelle
  // (WERTUNG_AUFTRITT) und zeichneBreaking() schon lesen. Kein neues Feld, keine neue
  // Formel, kein Schreibzugriff.
  //
  // SPOILER-REGEL (wie bei WERTUNG_AUFTRITT, s. dort): gelesen wird ausschliesslich
  // `runden[0..aktuell]`, also nur, was bereits aufgedeckt ist. Ein noch nicht gelaufenes
  // Paar zeigt seine Startnummer, keine Punktzahl.
  // ZEILEN-ANIMATION (E-B3, dritte Stufe): wenn eine Zeile ihren Platz in der sortierten
  // Tafel wechselt, gleitet sie in 0,4s auf ihre neue Y-Position statt hart zu springen --
  // das F1-Signal "Position gewechselt". Reiner Zeichenzustand (Modulvariable, wie
  // eisBandeSide/-Seit oben), keine Wirkung auf Wertung/Reihenfolge selbst.
  const kuerZeilenAnim=new Map();
  function kuerZeilenY(key,zielY){
    let rec=kuerZeilenAnim.get(key);
    // QA 16.11. (Fix-Paket C): die Uhr war buehneT (Sim-Zeit) -- die steht nach Spielende still
    // (und springt bei Quick-Sim), die Zeilen blieben mitten im Gleiten haengen: Zeilen
    // uebereinander, eine Luecke, Rangzahlen durcheinander. Jetzt Wanduhr (jetztMs, in Sonden
    // simuliert), und nach Spielende rasten alle Zeilen auf ihrem Platz ein.
    const jetztS=jetztMs()/1000;
    if(!rec){ rec={y:zielY,ziel:zielY,seit:jetztS-1}; kuerZeilenAnim.set(key,rec); return zielY; }
    if(done){ rec.y=zielY; rec.ziel=zielY; rec.von=null; return zielY; }
    if(rec.ziel!==zielY){ rec.von=rec.y; rec.ziel=zielY; rec.seit=jetztS; }
    const p=Math.max(0,Math.min(1,(jetztS-rec.seit)/0.4));
    rec.y=rec.von!=null?rec.von+(rec.ziel-rec.von)*p:zielY;
    return rec.y;
  }
  function zeichneEisStand(art,gruppen,aktiv){
    if(!gruppen.length)return;
    const pad=8, zeilH=19, kopfH=19, kastenH=28;
    // L/C-ZEILE (E-B2): braucht eine eigene Kopfzeilenhoehe, nur wenn kuerLC() etwas liefert
    // (vor der ersten fertigen Gruppe gibt es keine Referenz, s. dort) -- kopfHeff schiebt
    // ALLES Folgende (Trennlinie/Zeilen/Elementkaesten) unveraendert nach unten, ohne jede
    // Stelle unten einzeln anzufassen.
    const lc=kuerLC(), lcH=lc?12:0, kopfHeff=kopfH+lcH;
    // Breite/Lage so gewaehlt, dass die Tafel und die Kuerbahn sich nicht beruehren: die
    // Tafel endet bei W*0.29, der am weitesten links moegliche Laeufer steht bei
    // W*0.54-W*0.168-34px ≈ W*0.345, sein Etikett (30 px Versatz, ~28 px halbe Breite)
    // beginnt bei ~W*0.298. Zehn Pixel Luft, im Playwright-Bild nachgeprueft.
    const br=W*0.205, x0=W*0.085;
    const hoeh=kopfHeff+gruppen.length*zeilH+kastenH+pad;
    // SEITENRAND (05.12.): ragt die Tafel unter den linken Kartenstapel der App, rutscht sie unter dessen Unterkante (Host: __arena.seitenRand).
    const y0=(SEITEN_RAND_L>x0)?Math.min(H-hoeh-34,Math.max(H*0.50-hoeh/2,SEITEN_UNTEN_L+4)):H*0.50-hoeh/2;
    const rund=(x,y,w,h,r)=>{ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r);
      ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); };
    ctx.globalAlpha=0.88; ctx.fillStyle="#10141c"; rund(x0,y0,br,hoeh,7); ctx.fill();
    ctx.globalAlpha=1; ctx.lineWidth=1; ctx.strokeStyle="rgba(214,172,54,.55)"; rund(x0,y0,br,hoeh,7); ctx.stroke();
    ctx.textBaseline="middle"; ctx.textAlign="left";
    ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d6ac36";
    ctx.fillText("ZWISCHENSTAND",x0+pad,y0+kopfH*0.55);
    ctx.textAlign="right"; ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
    ctx.fillText("Paar "+(aktiv+1)+"/"+gruppen.length,x0+br-pad,y0+kopfH*0.55);
    if(lc){
      const delta=lc.c-lc.l;
      ctx.textAlign="left"; ctx.font="600 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=delta>=0?"#5fd38a":"#9aa6b6";
      ctx.fillText("L "+lc.l+" · C "+lc.c+" ("+(delta>=0?"+":"")+delta+")",x0+pad,y0+kopfH+lcH*0.5);
    }
    ctx.strokeStyle="rgba(255,255,255,.12)"; ctx.beginPath();
    ctx.moveTo(x0+pad,y0+kopfHeff); ctx.lineTo(x0+br-pad,y0+kopfHeff); ctx.stroke();

    // REIHENFOLGE DER TAFEL: wer schon gelaufen ist (oder gerade laeuft), steht nach
    // Punkten oben — der Fuehrende zuoberst, wie im Vorbild. Wer noch kommt, haengt in
    // Startreihenfolge darunter, mit der Startnummer statt einer Zahl. Das ist zugleich
    // Ergebnisliste UND Startliste, genau wie die Anzeigetafel in der Halle. Sortierung
    // jetzt aus kuerZwischenstandZeilen() (s. oben) — dieselbe Formel wie zuvor, nur
    // herausgezogen, damit Bandenlicht/Vorsprungsbalken sie mitbenutzen koennen.
    const zeilen=kuerZwischenstandZeilen(gruppen,aktiv);
    let rang=0;
    zeilen.forEach((z,k)=>{
      const zielY=y0+kopfHeff+k*zeilH+zeilH*0.5;
      const y=kuerZeilenY(z.grp.map(u=>u.id).join(","),zielY);
      const laeuft=z.i===aktiv;
      if(laeuft){
        ctx.globalAlpha=0.22; ctx.fillStyle="#d6ac36";
        ctx.fillRect(x0+3,y-zeilH*0.5+1,br-6,zeilH-2); ctx.globalAlpha=1;
      }
      ctx.fillStyle=z.side===0?css("--home"):css("--away");
      ctx.fillRect(x0+pad,y-5,2.5,10);
      ctx.textAlign="left"; ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      if(z.gelaufen){ rang++; ctx.fillStyle=rang===1?"#f2d75a":"#c7cedb"; ctx.fillText(String(rang)+".",x0+pad+7,y); }
      else { ctx.fillStyle="#6d7686"; ctx.fillText("–",x0+pad+7,y); }
      const namen=z.grp.map(u=>u.n.split(" ")[0]).join(" & ");
      ctx.fillStyle=z.gelaufen?"#e7edf6":"#7f8899";
      ctx.fillText(namen.length>21?namen.slice(0,20)+"…":namen,x0+pad+22,y);
      ctx.textAlign="right";
      if(z.gelaufen){ ctx.fillStyle=laeuft?"#f2d75a":"#dfe6ef"; ctx.font="600 10px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.fillText(String(z.pkt),x0+br-pad,y); }
      else { ctx.fillStyle="#6d7686"; ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.fillText("Start "+(z.i+1),x0+br-pad,y); }
    });

    // ELEMENTKAESTEN des laufenden Paares — das Vorbild-Detail aus der SI-Beschreibung:
    // "a series of colored boxes representing each planned movement", gruen fuer sauber
    // ausgefuehrt, rot fuer Sturz/Abwertung. EINE REIHE JE LAEUFER (nicht eine gemeinsame
    // Reihe fuers Paar): im Vorbild gehoert die Kastenreihe zu der Person, die gerade
    // laeuft, und bei zwei Laeufern mit getrennten Durchgaengen ist die ehrliche
    // Uebersetzung zwei Reihen. Eine zusammengefasste Reihe muesste ausserdem "einer von
    // beiden gestuerzt" in eine dritte Farbe pressen und faerbte bei der realen
    // Sturzhaeufigkeit fast jeden Kasten bernstein — sie saehe schlechter aus, als das
    // Paar gelaufen ist.
    //
    // SPOILERREGEL wie in WERTUNG_AUFTRITT: gefuellt wird nur bis `u.aktuell`, alles
    // danach bleibt grau. Der Vorname davor sagt, welche Reihe zu wem gehoert.
    const grp=gruppen[aktiv]||[];
    const n=art.rundenN, bx=x0+pad+13, bw=(br-pad-13-pad-(n-1)*1.6)/n;
    const by=y0+kopfHeff+gruppen.length*zeilH+3;
    grp.slice(0,2).forEach((u,j)=>{
      const zy=by+j*7;
      ctx.textAlign="left"; ctx.font="400 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#6d7686";
      ctx.fillText((u.n.split(" ")[0]||"?").slice(0,1),x0+pad,zy+2.5);
      for(let r=0;r<n;r++){
        const z=r<=u.aktuell?u.runden[r]:null;
        // E-B1 (Broadcast-Optik 27.09.): DRITTE FARBE fuer "knapp daneben" (unterdreht/
        // Hand am Eis) -- r.knapp liegt seit #1034 vor, wurde hier bisher nur nicht
        // gelesen. Pirouette/Schritte/Choreo heissen im Fehlschlag NIE "stuerzt" (Review
        // 2.3), zeigen also IMMER die Bernsteinfarbe statt Rot, unabhaengig von r.knapp --
        // nur ein Sprung-Fehlschlag OHNE r.knapp bleibt echtes Rot.
        const elB=KUER_ELEMENTE[r]||KUER_ELEMENTE[KUER_ELEMENTE.length-1];
        let farbe="rgba(255,255,255,.10)";
        if(z){
          if(z.ereignis!==art.failWort)farbe="rgba(70,200,120,.92)";
          else if(elB.typ!=="sprung"||z.knapp)farbe="rgba(214,172,54,.92)";
          else farbe="rgba(216,84,84,.92)";
        }
        ctx.fillStyle=farbe;
        ctx.fillRect(bx+r*(bw+1.6),zy,bw,5);
      }
    });
    const bisWo=grp.length?Math.max(...grp.map(u=>u.aktuell)):-1;
    ctx.textAlign="left"; ctx.font="400 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#6d7686";
    ctx.fillText("Elemente "+Math.max(0,bisWo+1)+"/"+n,x0+pad,by+grp.slice(0,2).length*7+7);
  }

  function zeichneDuett(art){
    const maxSumme=Math.max(1,...TEILNEHMER.map(u=>u.summe));
    const posMap=new Map();
    // E-B2 (Broadcast-Optik Buehne-Auftritt 27.09.): EINMAL je Bild berechnet, nicht je
    // Laeufer -- beide Partner desselben Paares teilen sich denselben L/C-Vergleich, s.
    // kuerLC()/Eis-Halo unten.
    const lc=kuerLC();
    // STARTLISTE UND SPOTLIGHT: dieselbe Quelle wie stepKuer() (kuerStartliste()/
    // kuerAktiveGruppe(), s. dort) — die Zeichnung bildet keine zweite Gruppenliste mehr,
    // sonst koennten Bewegung und Bild auf verschiedene Paare zeigen.
    const gruppen=kuerStartliste();
    const aktiv=kuerAktiveGruppe(gruppen);
    const grpVon=new Map();
    gruppen.forEach((grp,i)=>grp.forEach(u=>grpVon.set(u.id,i)));
    // FALLBACK-PLATZ, solange u.vizX==null (5.3-Vertrag: nur das allererste Bild, bevor
    // stepKuer() ueberhaupt einmal gelaufen ist). Frueher war das ein Zwei-Reihen-Raster;
    // seit dem Spotlight ist der richtige Rueckfall schlicht derselbe Platz, den stepKuer()
    // im ersten Durchlauf ohnehin setzt.
    const fallback=(u)=>{
      const gi=grpVon.get(u.id)??0, B=kuerBahn();
      if(gi===0)return {x:B.cx,y:B.cy};
      const p=kuerWarte(gi-1);
      return {x:p.x,y:p.y};
    };
    const schriftAn=(x,y,txt,dy,farbe,groesse)=>{
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      ctx.strokeText(txt,x,y+dy); ctx.fillStyle=farbe; ctx.fillText(txt,x,y+dy);
    };
    const punktsaeule=(x,y,u,breite)=>{
      const p=Math.min(1,u.summe/maxSumme);
      ctx.fillStyle=css("--line");ctx.fillRect(x-breite/2,y,breite,3);
      ctx.fillStyle=css("--ok");ctx.fillRect(x-breite/2,y,breite*p,3);
    };
    zeichneEisStand(art,gruppen,aktiv);
    // TIEFENSORTIERUNG (5.3): nach der tatsaechlichen Bildhoehe (vizY, sonst Fallback-y)
    // gezeichnet, sonst laufen frei bewegte Paare durcheinander — der alte Rastercode
    // brauchte das nicht, weil jede Zeile eine feste Bildhoehe hatte.
    const anzeige=TEILNEHMER.map(u=>{
      const g=fallback(u);
      return {u, px:(u.vizX!=null?u.vizX:g.x), py:(u.vizY!=null?u.vizY:g.y)};
    }).filter(a=>(a.u.vizAus==null||a.u.vizAus>0.02)).sort((a,b)=>a.py-b.py);
    for(const {u,px,py} of anzeige){
      const c=u.side===0?css("--home"):css("--away");
      const rolle=u.vizRolle||"kuer";
      // WER NICHT LAEUFT, WIRD KLEIN UND RUHIG GEZEICHNET (13.09.). Der Startbereich an
      // der Bande und die Kiss-and-Cry-Bank sind keine zweite Buehne — sie sollen zeigen,
      // wer noch kommt und wer eben fertig ist, ohne dem laufenden Paar die Aufmerksamkeit
      // zu nehmen. Groesse/Deckkraft sind reine Zeichen-Transformationen (ctx.scale um den
      // eigenen Fusspunkt), kein zweites Sprite-Rig.
      const skala=rolle==="kuer"?1:(rolle==="warte"?0.58:0.78);
      const grund=(rolle==="warte"?0.72:1)*(u.vizAus==null?1:u.vizAus);
      if(rolle!=="kuer"){
        ctx.save();
        ctx.translate(px,py); ctx.scale(skala,skala); ctx.translate(-px,-py);
        ctx.globalAlpha=grund*0.25; ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(px,py+19,15,5,0,0,6.2832); ctx.fill();
        ctx.globalAlpha=grund;
        zeichneSprite(ctx,u,px,py,true);
        ctx.globalAlpha=1;
        ctx.restore();
        posMap.set(u.id,{x:px,y:py});
        continue;
      }
      // KUFENSPUR (5.1/5.3/5.4): u.vizSpur als ausblendender heller Streckenzug statt der
      // urspruenglichen statischen Doppelellipse. Solange noch keine Spur existiert (ganz
      // erster Frame), bleibt die alte, statische Schatten-Ellipse als Rueckfall stehen.
      if(u.vizSpur&&u.vizSpur.length>1){
        // Zwei Durchgaenge statt einem: ein weicher dunkler Schatten (liest sich als Rille
        // im Eis) plus ein schmaler blauer Kern obendrauf — ein einzelner heller Strich
        // (die urspruengliche Fassung) verschwand gegen die fast weisse Eisflaeche fast
        // vollstaendig (im Playwright-Screenshot geprueft).
        ctx.beginPath();
        u.vizSpur.forEach((p,i)=>{ if(i===0)ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y); });
        ctx.lineJoin="round"; ctx.lineCap="round";
        ctx.globalAlpha=0.22; ctx.strokeStyle="rgba(20,40,60,.6)"; ctx.lineWidth=3.2; ctx.stroke();
        ctx.globalAlpha=0.65; ctx.strokeStyle="rgba(90,165,220,.85)"; ctx.lineWidth=1.4; ctx.stroke();
        ctx.globalAlpha=1;
      } else {
        ctx.globalAlpha=0.20; ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(px,py+19,16,6,0,0,6.2832); ctx.fill();
        ctx.globalAlpha=1;
      }
      // E-B5 (Sturzmarke, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse A): zwei
      // gekreuzte, graue Striche an jeder bereits aufgezeichneten Sturzstelle DIESES Paares
      // (u.vizEisMarken, s. stepKuer()) -- bleiben liegen, solange die Rolle "kuer" gilt
      // (Programmende = Rollenwechsel), unter dem Sprite gezeichnet wie die Kufenspur direkt
      // darueber. Reine Ablesung eines bereits geschriebenen viz*-Feldes, kein rr().
      if(u.vizEisMarken&&u.vizEisMarken.length){
        ctx.globalAlpha=0.3; ctx.strokeStyle="#9aa6b6"; ctx.lineWidth=1.4;
        for(const m of u.vizEisMarken){
          ctx.beginPath();
          ctx.moveTo(m.x-5,m.y-5); ctx.lineTo(m.x+5,m.y+5);
          ctx.moveTo(m.x+5,m.y-5); ctx.lineTo(m.x-5,m.y+5);
          ctx.stroke();
        }
        ctx.globalAlpha=1;
      }
      // ELEMENT-/STURZ-DARSTELLUNG (M4, Abschnitt 5.4): reine Zeichen-Transformationen aus
      // u.vizPhase/u.vizPhaseT/u.vizSturz — stepKuer() liefert nur den Zustand, gezeichnet
      // wird ausschliesslich hier.
      const sturz=!!u.vizSturz, phase=u.vizPhase;
      let rx=px, ry=py;
      if(!sturz&&phase==="hebung"&&u.lunge>0){
        // Hebefigur: vertikaler Versatz nach oben, "shoot"-Pose (Arme hoch) kommt automatisch
        // aus u.lunge>0+feldspiel=true unten (dieselbe Weiche wie bisher).
        ry=py-14;
      } else if(!sturz&&phase==="wurf"&&u.vizPhaseT>0){
        // Wurf: ein kurzer Bogen laengs der Fahrtrichtung, landet ~40px weiter.
        const p=Math.min(1,1-u.vizPhaseT/KUER_ELEMENT_DAUER), ri=u.vizRi||0;
        rx=px+Math.cos(ri)*40*p; ry=py+Math.sin(ri)*40*p-Math.sin(Math.min(1,p)*Math.PI)*16;
      }
      ctx.save();
      if(sturz){
        // Sturz: hurt-Pose (ueber u.vizSturz, s. zeichneSprite()) plus liegende Kippung —
        // NICHT u.down, das ist ein Kampf-Feld und wuerde in andere Zweige lecken.
        // WACKLER (E0): eine flachere Kippung statt der vollen liegenden Drehung -- derselbe
        // Fehlschlag, aber "knapp daneben" (s. u.vizWackler/KUER_KNAPP_ANTEIL), rein optisch,
        // keine andere Uhr/Dauer/Wertung.
        ctx.translate(rx,ry); ctx.rotate(u.vizWackler?0.4:1.15); ctx.translate(-rx,-ry);
      } else if(phase==="pirouette"&&u.vizPhaseT>0){
        // Pirouette: Drehung auf der Stelle um den eigenen Fusspunkt.
        ctx.translate(rx,ry); ctx.rotate((buehneT*9+u.id)%6.2832); ctx.translate(-rx,-ry);
      }
      ctx.globalAlpha=u.lunge>0?1:0.92;
      zeichneSprite(ctx,u,rx,ry,true);
      ctx.globalAlpha=1;
      ctx.restore();
      // EISSTAUB (M4): bei sauberer Landung oder waehrend einer laufenden Pirouette.
      if(!sturz){
        const zug=u.aktuell>=0?u.runden[u.aktuell]:null;
        if(u.lunge>0&&zug&&zug.ereignis===art.erfolgWort) zeichneEisstaub(rx,ry+16,u.id);
        else if(phase==="pirouette"&&u.vizPhaseT>0) zeichneEisstaub(rx,ry+16,u.id+7);
      }
      // EIS-HALO (E-B2, Runde 2 Vorschlag 2b): am Kufenpunkt, gross und teamfarben, solange
      // das laufende Paar UEBER der L/C-Referenz liegt, klein und grau darunter -- blinkt
      // beim Ueberqueren kurz auf (Regel 7, "Wechsel signalisieren"). Nur fuers gerade
      // laufende Paar (rolle==="kuer", s. Aufrufstelle oben), lc ist EINMAL je Bild
      // berechnet und fuer beide Partner identisch.
      if(lc){
        const ueber=lc.c>=lc.l;
        if(kuerHaloUeber!==ueber){ kuerHaloUeber=ueber; kuerHaloSeit=buehneT; }
        const puls=Math.max(0,1-(buehneT-kuerHaloSeit)/0.6);
        const rad=(ueber?14:7)+puls*8;
        ctx.globalAlpha=(ueber?0.35:0.16)+puls*0.4;
        ctx.fillStyle=ueber?c:"#96a0af";
        ctx.beginPath(); ctx.ellipse(rx,ry+16,rad,rad*0.42,0,0,6.2832); ctx.fill();
        ctx.globalAlpha=1;
      }
      posMap.set(u.id,{x:rx,y:ry});
      // ETIKETTEN (5.3): an vizY gehaengt, nahe am unteren Bandenrand nach oben geklappt —
      // die Sicht-QA zeigte hier "schneidet in die Podestkante". Die neue kuerBahn() endet
      // unten bei H*0.645, die Etiketten reichen damit bis H*0.80 und bleiben innerhalb der
      // Bande (H*0.875) — die Klappregel greift auf dieser Bahn also nicht mehr, bleibt
      // aber als Schutz stehen, falls jemand die Bahn wieder nach unten zieht.
      // BESCHRIFTUNG ERST AUF DEM EIS (13.09.): ein Paar faehrt zu Beginn seines Auftritts
      // rund 500 px vom Startbereich an der Bande bis in die Kuerbahn. Waehrend dieser
      // knapp zwei Sekunden lagen Name/Punkte/Fortschritt ueber den WARTENDEN Paaren und
      // machten genau die Ecke unleserlich, die zeigen soll, wer noch kommt. W*0.78 liegt
      // zwischen dem rechten Rand der Bahn (W*0.708) und dem Startbereich (W*0.875).
      if(px<W*0.78){
        const flip=py>H*0.68;
        const dyName=flip?-46:44, dyPkt=flip?-58:56, dyBar=flip?-70:64, dyProg=flip?-80:74;
        // ETIKETTEN AUSEINANDERGESCHOBEN (13.09.): beide Partner standen bisher auf
        // derselben Bildspalte und schrieben Name/Punkte/Balken uebereinander (in den
        // Vorher-Bildern als Zahlensalat zu sehen, z. B. "Nrolach 55 Pkt" in "Johanna
        // 92 Pkt"). vizVersatz (-1/+1, aus stepKuer) schiebt die Beschriftung jedes
        // Partners auf seine eigene Seite.
        const lx=px+(u.vizVersatz||0)*30;
        schriftAn(lx,py,u.n.split(" ")[0],dyName,c,8.5);
        schriftAn(lx,py,String(u.summe)+" Pkt",dyPkt,"#dfe6ef",8.5);
        punktsaeule(lx,py+dyBar,u,26);
        ctx.font="400 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
        ctx.textAlign="center";
        ctx.fillText((u.aktuell+1)+"/"+art.rundenN,lx,py+dyProg);
      }
    }
    // GRUPPEN-ETIKETTEN: einmal je Startgruppe, am Mittelpunkt der AKTUELLEN
    // Zeichenpositionen (posMap, nach der Element-/Wurf-Transformation) statt eines festen
    // Rasterplatzes. Je nach Rolle drei verschiedene Beschriftungen — das laufende Paar
    // bekommt wie bisher "DUETT", der Startbereich nur seine Startnummer, das Kiss-and-Cry
    // die Endpunktzahl auf einem kleinen Monitor (so, wie die Bank in der Halle einen
    // Monitor mit dem Ergebnis hat, s. Recherche Abschnitt 3).
    gruppen.forEach((grp,gi)=>{
      const pos=grp.map(u=>posMap.get(u.id)).filter(Boolean);
      if(!pos.length)return;
      const rolle=grp[0].vizRolle||"kuer";
      if(rolle==="weg")return;
      const mx=pos.reduce((s,p)=>s+p.x,0)/pos.length, oben=Math.min(...pos.map(p=>p.y));
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.lineWidth=2.5; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
      if(rolle==="kuer"){
        if(pos.some(p=>p.x>=W*0.78))return;   // noch im Einlaufen, s. "BESCHRIFTUNG ERST AUF DEM EIS" oben
        // E-F4 ("Jedes Paar hat ein Programm", Paket 3, 01.10., Klasse A): Programmtitel +
        // Stimmung, kurz eingeblendet sobald das Paar/der Solo-Lauf wirklich auf dem Eis
        // steht (derselbe Einlaufen-Waechter wie "DUETT" unten) -- reine Ablesung aus
        // vizKuerSeit (stepKuer(), s. dort) und eiskunstlaufProgramm() (reine Funktion,
        // kein rr()). Gilt fuer Duett UND Solo-Rest, deshalb VOR dem grp.length-Zweig unten.
        const seitKuer=buehneT-(grp[0].vizKuerSeit??buehneT);
        if(seitKuer<EISKUNSTLAUF_PROGRAMM_DAUER){
          const prog=eiskunstlaufProgramm(grp[0]);
          ctx.globalAlpha=seitKuer>EISKUNSTLAUF_PROGRAMM_DAUER-0.6
            ?Math.max(0,(EISKUNSTLAUF_PROGRAMM_DAUER-seitKuer)/0.6):1;
          ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
          ctx.strokeText("„"+prog.titel+"“",mx,oben-46); ctx.fillText("„"+prog.titel+"“",mx,oben-46);
          ctx.font="400 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7cedb";
          ctx.strokeText(prog.stimmung,mx,oben-35); ctx.fillText(prog.stimmung,mx,oben-35);
          ctx.globalAlpha=1;
        }
        if(grp.length!==2)return;
        // UNTER das Paar statt darueber (13.09.): oben haengen die Schwebetexte ("+92"),
        // die sich mit dem Etikett gegenseitig unleserlich gemacht haben. Unten ist die
        // Spalte zwischen den beiden auseinandergeschobenen Namensetiketten frei.
        const unten=Math.max(...pos.map(p=>p.y));
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
        ctx.strokeText("DUETT",mx,unten+86); ctx.fillText("DUETT",mx,unten+86);
      } else if(rolle==="warte"){
        // Startnummer NEBEN das wartende Paar (13.09.): ueber ihm lag sie im Bild des
        // naechsthoeheren Warteplatzes.
        ctx.textAlign="right";
        ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#9aa6b6";
        const t=String(gi+1)+".";
        const lx=Math.min(...pos.map(p=>p.x))-16, ly=pos.reduce((s,p)=>s+p.y,0)/pos.length;
        ctx.strokeText(t,lx,ly); ctx.fillText(t,lx,ly);
      } else {
        // E-B3 (Broadcast-Optik Buehne-Auftritt 27.09.), SCHWACHE FASSUNG (Empfehlung des
        // Papiers, Abschnitt 2.2: "erst die schwache Fassung ohne Zurueckhalten"). `u.summe`
        // bleibt die ganze Zeit live sichtbar (Etikett/Tafel/Balken/Bug) -- der Kiss & Cry
        // liefert NICHTS Neues an Zahlen, sondern INSZENIERT drei Stufen aus vizKissT:
        //   0,0-1,2s "WERTUNG FOLGT ..." (pulsierender Monitor)
        //   1,2-3,0s Gesamt + Stuerze n (nur Klasse A: keine Elemente/Ausstrahlungs-
        //            Aufschluesselung, die haette ein neues r.pub-Feld gebraucht, A')
        //   ab 3,0s  Plakette "PLATZ n" in Teamfarbe (Klang s. Durchgang 2 oben)
        const pkt=grp.reduce((s,u)=>s+(u.summe||0),0);
        const t=grp[0].vizKissT||0;
        const mw=90, mh=t<1.2?20:(t<3?28:24), my=oben-34;
        ctx.globalAlpha=0.9; ctx.fillStyle="#10141c";
        ctx.fillRect(mx-mw/2,my-mh/2,mw,mh); ctx.globalAlpha=1;
        ctx.strokeStyle="rgba(214,172,54,.6)"; ctx.lineWidth=1;
        ctx.strokeRect(mx-mw/2,my-mh/2,mw,mh);
        if(t<1.2){
          const puls=0.55+0.45*Math.abs(Math.sin(buehneT*6));
          ctx.globalAlpha=puls;
          ctx.font="700 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d6ac36";
          ctx.fillText("WERTUNG FOLGT …",mx,my);
          ctx.globalAlpha=1;
        } else if(t<3){
          const stuerze=grp.reduce((s,u)=>s+u.runden.filter((r,idx)=>r&&r.ereignis===art.failWort&&!r.knapp
            &&(KUER_ELEMENTE[idx]||KUER_ELEMENTE[KUER_ELEMENTE.length-1]).typ==="sprung").length,0);
          ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
          ctx.fillText("GESAMT",mx,my-8);
          ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
          ctx.fillText(String(pkt),mx,my+2);
          ctx.font="400 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d08a8a";
          ctx.fillText("Stürze "+stuerze,mx,my+12);
        } else {
          const zeilenK=kuerZwischenstandZeilen(gruppen,aktiv).filter(z=>z.gelaufen);
          const platz=zeilenK.findIndex(z=>z.i===gi)+1;
          const farbeP=grp[0].side===0?css("--home"):css("--away");
          ctx.font="700 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
          ctx.fillText("GESAMT "+pkt,mx,my-9);
          ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=farbeP;
          ctx.fillText(platz>0?"PLATZ "+platz:"–",mx,my+4);
        }
      }
    });
    for(const f of floats){
      if(f._teilnehmer==null)continue;
      const pos=posMap.get(f._teilnehmer);
      if(!pos)continue;
      // NUR FUER DAS LAUFENDE PAAR: ein "+92" ueber einer Figur, die am Startbereich steht
      // oder schon im Kiss-and-Cry sitzt, gehoert dort nicht hin — Punkte entstehen nur auf
      // dem Eis. (Praktisch kann das ohnehin nur die Kiss-and-Cry-Gruppe treffen, deren
      // letzter Schweber noch ein paar Zehntel nachlebt.)
      const traeger=TEILNEHMER.find(u=>u.id===f._teilnehmer);
      if(traeger&&traeger.vizRolle&&traeger.vizRolle!=="kuer")continue;
      if(pos.x>=W*0.78)continue;   // noch im Einlaufen, s. "BESCHRIFTUNG ERST AUF DEM EIS" oben
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      // Auf die eigene Paarhaelfte geschoben (13.09., derselbe Grund wie bei den Etiketten
      // oben): beide Partner werden im Abstand von 0,425 s enthuellt, ihre Schweber lagen
      // sonst uebereinander ("+56" auf "+33").
      //
      // OBERGRENZE H*0.27 (13.09.): der Schweber ist die EINZIGE Beschriftung dieser
      // Disziplin, die nach oben wandert (bis 50 px ueber den Fusspunkt, und waehrend er
      // ausblendet nochmal 20 px weiter). Ohne Deckel schiebt er sich bei schmaler
      // Darstellung unter den Broadcast-Bug — s. die Messtabelle bei kuerBahn(). H*0.27
      // liegt ueber dem Bug bis hinunter zu einem 600-px-Fenster (dort 23,0 % H).
      const fy=Math.max(H*0.27,pos.y-30-((1-f.life)*20));
      ctx.fillText(f.txt,pos.x+(traeger&&traeger.vizVersatz?traeger.vizVersatz*22:0),fy);
      ctx.globalAlpha=1;
    }
    // E-B4 (Zeitlupen-Wiederholung, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2, Klasse
    // A): NACH allen echten Zeichnungen dieses Bildes aufgerufen -- die kleine "ruhige"
    // Darstellung der Kiss-&-Cry-Gruppe (rolle!=="kuer"-Zweig oben) ist damit schon fertig
    // gemalt, bevor zeichneKuerReplay() gleich KURZFRISTIG einige ihrer viz*-Felder
    // ueberschreibt (und wiederherstellt), um dieselbe Figur ein zweites Mal, historisch,
    // im PIP-Kasten zu zeigen.
    zeichneKuerReplay(art,gruppen,aktiv);
  }

  // E-B4 (Broadcast-Optik Buehne-Auftritt 27.09.), BILD-IM-BILD: spielt den in
  // kuerBerechneReplay() ausgeschnittenen Clip mit 0,4-facher Geschwindigkeit ab, waehrend
  // das Paar im Kiss & Cry sitzt (grp[0].vizReplayClip, s. stepKuer() Durchgang 2). 0,4-fache
  // Geschwindigkeit heisst: ein Sekunde Original-Zeit braucht 1/0,4=2,5 Sekunden Wanduhr, s.
  // `sourceT` unten -- fuer ein 1,4s-Element (KUER_ELEMENT_DAUER) also 3,5s, bequem innerhalb
  // der rund 10s Kiss-&-Cry-Zeit (12x2x0,425s). KEIN Vollbild (das naechste Paar laeuft
  // schon), KEIN rr(), KEINE Wirkung auf u.summe/Wertung -- reine Wiederholung bereits
  // geschriebener Ringpuffer-Frames.
  //
  // WARUM `t` (die globale Sprite-Animationsuhr) HIER NICHT VERSTELLT WERDEN MUSS: s.
  // ausfuehrlicher Kommentar bei der Ringpuffer-Aufzeichnung in stepKuer() Durchgang 3 --
  // `t` bleibt auf der gesamten Buehne bei 0 eingefroren (stepSim() gibt fuer jede
  // Buehnen-Disziplin VOR der Zeile `t+=dt` zurueck), zeichneSprite()s Gliedmassenanimation
  // ist deshalb schon im LIVE-Bild ein Standbild je Figur -- eine Zeitlupen-Verzerrung, vor
  // der das Papier warnt, gibt es hier nicht zu beheben.
  function zeichneKuerReplay(art,gruppen,aktiv){
    const gi=gruppen.findIndex(g=>g&&g[0]&&g[0].vizRolle==="kiss");
    if(gi<0)return;
    const grp=gruppen[gi];
    const clip=grp[0]&&grp[0].vizReplayClip;
    if(!clip)return;
    const kissT=grp[0].vizKissT||0;
    // EINBLENDEN ueber die ersten 0,3s (Regel 7, "Wechsel signalisieren") statt eines harten
    // Auftauchens -- dieselbe Blendzeit wie die 0,4s-Zeilen-Slide-Animation bei E-B3.
    const einblend=Math.min(1,kissT/0.3);
    if(einblend<=0)return;
    const sourceT=Math.min(clip.tEnd,clip.tStart+kissT*0.4);

    // LAGE (Playwright-Bild gegen Bug/Team-Boxen/Vorsprungsbalken/Startbereich geprueft,
    // s. Abnahme-Abschnitt 7 des Papiers): rechts oben kollidierte eine 30%x22%-Kachel bei
    // H*0.06 mit der Team-Namens-Box UND dem Vorsprungsbalken (beide oberhalb der
    // Kuerbahn, s. dessen Kommentar "Sprite-Kopf ab H*0.26"). Kleiner und tiefer angesetzt,
    // klar UNTER beiden -- die verbleibende Ueberlappung mit der Startbereich-Spalte (kleine
    // "wer kommt noch"-Symbole) ist die einzig verbliebene, und laut Papier ("kein
    // Vollbild, weil das naechste Paar schon laeuft") ohnehin bewusst in Kauf genommen: ein
    // PIP deckt IMMER etwas ab, hier die am wenigsten wichtige Flaeche.
    const bw=Math.min(W*0.22,180), bh=H*0.20, bx=W-bw-10, by=(SEITEN_RAND_R>10)?Math.max(H*0.234,SEITEN_UNTEN_R+14):H*0.234;
    ctx.save();
    ctx.globalAlpha=einblend;
    ctx.beginPath(); ctx.rect(bx,by,bw,bh); ctx.clip();
    ctx.fillStyle="rgba(8,12,18,.92)"; ctx.fillRect(bx,by,bw,bh);
    ctx.fillStyle="rgba(210,230,245,.06)"; ctx.fillRect(bx,by+bh*0.58,bw,bh*0.42);

    const {minX,maxX,minY,maxY}=clip.bbox;
    const spanX=Math.max(24,maxX-minX), spanY=Math.max(24,maxY-minY), pad=16;
    const scale=Math.min((bw-2*pad)/spanX,(bh-2*pad)/spanY,1.6);
    const cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const boxCx=bx+bw/2, boxCy=by+bh/2+4;

    for(let pi=0;pi<clip.frames.length;pi++){
      const u=grp[pi]; if(!u)continue;
      const frames=clip.frames[pi]; if(!frames.length)continue;
      // Letzter aufgezeichneter Frame <= sourceT (Deckel: nach Clip-Ende bleibt die
      // Endpose stehen statt zu verschwinden).
      let f=frames[frames.length-1];
      for(let k=0;k<frames.length;k++){ if(frames[k].bt<=sourceT)f=frames[k]; else break; }
      // KURZFRISTIGE UEBERSCHREIBUNG, SOFORT WIEDERHERGESTELLT: zeichneSprite() liest Pose/
      // Sturz eines Teilnehmers ausschliesslich von `u` selbst, es gibt keinen Parameter
      // dafuer. JS ist synchron -- kein anderer Zeichenaufruf in diesem Frame sieht die
      // Verstellung, weil save/restore hier ohne jeden await zwischen den Zeilen liegen.
      const save={sturz:u.vizSturz,wackler:u.vizWackler,phase:u.vizPhase,phaseT:u.vizPhaseT,lunge:u.lunge};
      u.vizSturz=f.sturz; u.vizWackler=f.wackler; u.vizPhase=f.phase; u.vizPhaseT=f.phaseT; u.lunge=0;
      let rx=f.x, ry=f.y;
      ctx.save();
      ctx.translate(boxCx,boxCy); ctx.scale(scale,scale); ctx.translate(-cx,-cy);
      if(f.sturz){ ctx.translate(rx,ry); ctx.rotate(f.wackler?0.4:1.15); ctx.translate(-rx,-ry); }
      else if(f.phase==="pirouette"&&f.phaseT>0){ ctx.translate(rx,ry); ctx.rotate((f.bt*9+u.id)%6.2832); ctx.translate(-rx,-ry); }
      else if(f.phase==="wurf"&&f.phaseT>0){
        const p=Math.min(1,1-f.phaseT/KUER_ELEMENT_DAUER), ri=f.ri||0;
        rx=f.x+Math.cos(ri)*40*p; ry=f.y+Math.sin(ri)*40*p-Math.sin(Math.min(1,p)*Math.PI)*16;
      }
      zeichneSprite(ctx,u,rx,ry,true);
      ctx.restore();
      u.vizSturz=save.sturz; u.vizWackler=save.wackler; u.vizPhase=save.phase; u.vizPhaseT=save.phaseT; u.lunge=save.lunge;
    }
    ctx.restore();

    ctx.globalAlpha=einblend;
    ctx.strokeStyle="rgba(214,172,54,.7)"; ctx.lineWidth=1.5; ctx.strokeRect(bx,by,bw,bh);
    ctx.fillStyle="rgba(10,8,4,.85)"; ctx.fillRect(bx,by-14,bw,14);
    ctx.textAlign="center"; ctx.textBaseline="middle";
    // MIKROTEXT-FUND (Broadcast-Audit Runde 2, Punkt 24, 30.09.): 8px lag unter der
    // 9px-Lesbarkeitsschwelle -- der 14px hohe Kopfstreifen direkt darueber traegt 10px
    // problemlos.
    ctx.font="700 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
    ctx.fillText("WIEDERHOLUNG · "+clip.label,bx+bw/2,by-7);
    ctx.globalAlpha=1;
  }

