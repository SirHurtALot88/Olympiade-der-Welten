  function zeichneBuehne(){
    // BODEN-DISPATCH (Opus-Plan 10.09., Ziel 2, Abschnitt 5.2, erweitert per Opus-Review
    // PR #879, Abschnitt 8): Gewichtheben und Eiskunstlauf bekommen je eine eigene
    // Bodenzeichnung statt des generischen violetten Podests -- dasselbe Muster wie der
    // Zweig direkt darunter (art.heben/schach/cypher/duett), nur fuer den BODEN statt fuer
    // die Teilnehmer-Zeichnung. Faellt ein spaeterer Agent eine weitere eigene Boden-
    // funktion dazu, ist das eine weitere else-if-Zeile hier, keine Umstrukturierung.
    const art=BB();
    // SANDSACK-FINALE VORSCHAU (Paket 2, Task #58): exklusiv auf `sandsackVorschauAktiv`
    // gegated, s. Kommentar bei buehnenBewegung() oben -- bei jedem echten Spielstand false.
    // WEG C PARALLEL (Stufe 3): Buehnenbild der Schicht, nur mit gebauter Szene.
    // <hash-aus> Gewichtheben-Iso (46-15): Standard fuer Schicht und Hantel-Duell, alte Ansicht per ?hebeniso=0
    if(art.heben&&SEIL){ seilZeichnen(); return; }
    if(art.heben&&hebenIsoAktiv()){ hebenIsoZeichnen(); return; }
    // </hash-aus>
    if(art.heben && SANDSACK_PAR_SZENE){ zeichneSandsackParBuehne(art); return; }
    if(art.heben && sandsackVorschauAktiv && typeof zeichneSandsackBuehne==="function"){ zeichneSandsackBuehne(art); return; }
    // SHOWCASE (PR S1, Konzept 17.09.): eigener Boden statt des generischen Podests --
    // dasselbe else-if-Muster wie Heben/Eiskunstlauf, s. bodenShowcase() oben.
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, D2.a): genau die weitere
    // else-if-Zeile, die der Kommentar oben ankuendigt -- s. bodenWettessen() oben.
    // <hash-aus> Eiskunstlauf auf der Iso-Buehne (46-14), nur Anzeige
    if(art.duett&&typeof eisIsoAktiv==="function"&&eisIsoAktiv())eisIsoBoden(); else
    // </hash-aus>
    // <hash-aus> I-Spy Iso (46-15) zeichnet Boden und Halle selbst
    if(art.schatzsuche&&typeof ispyIsoAktiv==="function"&&ispyIsoAktiv()){} else
    // </hash-aus>
    if(art.fechten&&fechtIsoAktiv())fechtIsoBoden(); else if(art.tennis&&typeof tennisIsoAktiv==="function"&&tennisIsoAktiv())tiBodenIso(); else if(art.heben)bodenHeben(); else if(art.duett)bodenEis(); else if(art.showcase&&typeof bodenShowcase==="function")bodenShowcase(); else if(art.wettessen&&wettessenIsoAktiv()){} else if(art.wettessen&&typeof bodenWettessen==="function")bodenWettessen(); else if(art.schatzsuche&&typeof bodenSchatzsuche==="function")bodenSchatzsuche(); else if(art.tennis&&typeof bodenTennis==="function")bodenTennis(); else bodenBuehne();
    // GEWICHTHEBEN BEKOMMT EIN EIGENES BUEHNENBILD (Plan Schritt S2, Abschnitt 7): zwei
    // Heber mittig statt zwoelf Teilnehmer in zwei Reihen — echtes Gewichtheben zeigt nie
    // mehr als ein Duell gleichzeitig auf der Plattform. Die anderen sechs Buehnen-
    // Disziplinen (Auftritte, Speed-Schach/I-Spy-Duelle) behalten das Reihenbild.
    if(art.heben){ zeichneHeben(art); return; }
    // <hash-aus> Schach-Iso (46-13): Standard, alte Ansicht per ?schachiso=0
    if(art.schach&&schachIsoAktiv()){ schachIsoZeichnen(); return; }
    // </hash-aus>
    if(art.schach){ zeichneSchach(art); return; }
    // <hash-aus> Breaking auf der Iso-Buehne (46-11), nur Anzeige
    if(art.cypher&&typeof breakingIsoAktiv==="function"&&breakingIsoAktiv()){ breakingIsoZeichnen(); return; }
    // </hash-aus>
    if(art.cypher){ if(ttBauteAktiv&&gauntletReihen)zeichneBreakingTagTeam(art); else zeichneBreaking(art); return; }
    // TENNIS (Feinschliff 14.09.): eigener Zweig, exklusiv auf `art.tennis` gegated (s.
    // BUEHNE_ART.tennis) — dasselbe Muster wie die drei Zweige direkt oberhalb. Schlaeger an
    // der Hand (DISZIPLIN_PROP.tennis) + Ballwechsel-Visualisierung, s. zeichneTennis()
    // unten. Aendert nichts an Eiskunstlauf (eigener Duett-Zweig direkt darunter) oder den
    // verbleibenden Nicht-Heben/Nicht-Schach/Nicht-Breaking/Nicht-Tennis-Buehnen (I-Spy/
    // Showcase/Fechten/Wettessen), die ueber die jeweils eigenen Zweige unten laufen.
    if(art.tennis){ if(typeof tennisIsoAktiv==="function"&&tennisIsoAktiv()){ tennisIsoZeichnen(); return; } zeichneTennis(art); return; }   // 22.12.: isometrischer Hartplatz (46-12), alte Ansicht per ?tennisiso=0
    // FECHTEN (Ziel 10, 16.09.): eigener Zweig, exklusiv auf `art.fechten` gegated (s.
    // BUEHNE_ART.fechten) — dasselbe Muster wie die vier Zweige oberhalb. Eigene Fechtbahn +
    // Degen an der Hand (DISZIPLIN_PROP.fechten) + Ausfallschritt-/Parade-Bewegung, s.
    // stepFechten()/zeichneFechten() weiter unten. Aendert nichts an den verbleibenden
    // Nicht-Heben/Nicht-Schach/Nicht-Breaking/Nicht-Tennis/Nicht-Fechten-Buehnen (I-Spy/
    // Showcase/Wettessen), die ueber die jeweils eigenen Zweige unten laufen.
    if(art.fechten){ if(fechtIsoAktiv()){ fechtIsoZeichnen(art); return; } zeichneFechten(art); return; }   // 22.12.: immer die isometrische Planke (46-10), auch ohne Planke-Stempel
    // WETTESSEN (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.2, D2.a): eigener
    // Zweig, exklusiv auf `art.wettessen` gegated (s. BUEHNE_ART.wettessen) — dasselbe
    // Muster wie die fuenf Zweige oberhalb. Banketttafel (bodenWettessen()) + Latz-
    // Serviette/Tellerstapel/Magen-Meter, s. zeichneWettessen() weiter unten. Aendert
    // nichts an I-Spy/Showcase, die weiterhin den generischen bzw. eigenen Zweig darunter
    // durchlaufen.
    if(art.wettessen){ if(wettessenIsoAktiv()){ wettessenIsoZeichnen(art); return; } zeichneWettessen(art); return; }   // 22.12.: Iso-Halle mit Band (45-16) nur mit Schalter
    // SHOWCASE (PR S0, Talentshow-Konzept 17.09., docs/design/showcase-talentshow-konzept-
    // 17-09.md Abschnitt 5): eigener Zweig, exklusiv auf `art.showcase` gegated (s.
    // BUEHNE_ART.showcase) -- dasselbe Muster wie die fuenf Zweige oberhalb. Fuer PR S0
    // zeichnet zeichneShowcase() noch 1:1 denselben generischen Zweig weiter (s. dessen
    // Funktionskopf) -- Buehnenbild (PR S1) und die sechs Acts (PR S2) folgen. Aendert
    // nichts an I-Spy, das weiterhin den generischen Zweig unten durchlaeuft.
    if(art.showcase && typeof zeichneShowcase==="function"){ zeichneShowcase(art); return; }
    // EISKUNSTLAUF-DUETT (#856/#857): eigener Zweig, exklusiv auf `art.duett` gegated —
    // die einzige Beruehrung mit diesem geteilten Dispatcher, s. Kommentar bei
    // zeichneDuett() unten. Die verbleibende Nicht-Heben/Nicht-Schach/Nicht-Breaking/
    // Nicht-Tennis/Nicht-Fechten/Nicht-Wettessen/Nicht-Showcase-Buehne (I-Spy) durchlaeuft
    // den generischen Zweig darunter weiterhin unveraendert.
    // <hash-aus> Eiskunstlauf auf der Iso-Buehne (46-14), nur Anzeige
    if(art.duett&&typeof eisIsoAktiv==="function"&&eisIsoAktiv()){ eisIsoZeichnen(art); return; }
    // </hash-aus>
    if(art.duett){ zeichneDuett(art); return; }
    // I-SPY (PR 3, Buehnenbild/Bewegung/Lupe, Konzept 5): eigener Zweig, exklusiv auf
    // `art.schatzsuche` gegated (s. BUEHNE_ART["i-spy"]) — dasselbe Muster wie die sechs
    // Zweige oberhalb. Escape-Room-Fundorte (bodenSchatzsuche()) + Gehen/Suchen/Ergebnis-
    // Bewegung + Lupe an der Hand, s. stepSchatzsuche()/zeichneSchatzsuche() weiter unten.
    // Die verbleibende Nicht-Heben/Nicht-Schach/Nicht-Breaking/Nicht-Tennis/Nicht-Fechten/
    // Nicht-Wettessen/Nicht-Showcase/Nicht-Duett-Buehne durchlaeuft weiterhin den
    // generischen Zweig darunter unveraendert (heute: keine).
    // <hash-aus> I-Spy auf der Iso-Buehne (46-15), nur Anzeige; alte Ansicht per ?ispyiso=0
    if(art.schatzsuche&&typeof ispyIsoAktiv==="function"&&ispyIsoAktiv()){ ispyIsoZeichnen(art); return; }
    // </hash-aus>
    if(art.schatzsuche && typeof zeichneSchatzsuche==="function"){ zeichneSchatzsuche(art); return; }
    // Zwei Reihen — V-W oben, A-A unten — jeder Teilnehmer als stehende Figur mit
    // Punktesaeule darunter. Wer gerade dran war, bekommt kurz eine Ausfallpose (lunge).
    const jeReihe=Math.max(TEILNEHMER.filter(u=>u.side===0).length,1);
    const maxSumme=Math.max(1,...TEILNEHMER.map(u=>u.summe));
    [0,1].forEach(side=>{
      const g=TEILNEHMER.filter(u=>u.side===side);
      const y=side===0?H*0.32:H*0.66;
      g.forEach((u,i)=>{
        const x=90+(W-180)*(g.length>1?i/(g.length-1):0.5);
        ctx.globalAlpha=u.lunge>0?1:0.92;
        const c=side===0?css("--home"):css("--away");
        ctx.fillStyle=c;ctx.globalAlpha=0.20;
        ctx.beginPath();ctx.ellipse(x,y+19,16,6,0,0,6.3);ctx.fill();
        ctx.globalAlpha=1;
        zeichneSprite(ctx,u,x,y);
        ctx.textAlign="center";ctx.textBaseline="middle";
        const schrift=(txt,dy,farbe,groesse)=>{
          ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
          ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
          ctx.strokeText(txt,x,y+dy);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy);
        };
        schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,44,c,9.5);
        if(art.duell){
          // DUELL: der LAUFENDE Vorteil bis zum enthuellten Zug, nicht der fertige
          // Endstand. u.vorteil ist das Endergebnis der ganzen Partie und stand vorher
          // hier — verriet das Ergebnis, bevor auch nur ein Zug gezeigt wurde (ein Brett
          // zeigte "-606 Vorteil" bei "Zug 0/10"). u.verlauf[u.aktuell] ist der Stand
          // NACH dem zuletzt enthuellten Zug; vor dem ersten Zug (aktuell=-1) neutral.
          const v=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
          schrift((v>0?"+":"")+v+" Vorteil",56,v>0?css("--ok"):(v<0?css("--crit"):"#8a93a3"),9);
          const maxVorteil=Math.max(1,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
          const w=30,mitte=x,halb=Math.min(w/2,(w/2)*Math.abs(v)/maxVorteil);
          ctx.fillStyle=css("--line");ctx.fillRect(mitte-w/2,y+64,w,3);
          ctx.fillStyle=v>=0?css("--ok"):css("--crit");
          ctx.fillRect(v>=0?mitte:mitte-halb,y+64,halb,3);
          ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
          ctx.fillText("Brett "+((u.brett??0)+1)+" · Zug "+(u.aktuell+1)+"/"+art.rundenN,x,y+74);
          // TREFFERSTAND (Option 2, s. BUEHNE_ART.fechten-Kommentar): eigene, kleine
          // Zeile neben der Vorteils-Anzeige — Zierde, kein zweiter Wertungsmassstab
          // (der bleibt v/u.vorteil oben). Nur Fechten fuehrt u.treffer, die uebrigen
          // Duell-Buehnen (Schach/Tennis/I-Spy) zeigen diese Zeile deshalb gar nicht.
          if(art.fechten){
            const fechtGegner=TEILNEHMER.find(gg=>gg.brett===u.brett&&gg.side!==u.side);
            ctx.fillText("Treffer "+(u.treffer||0)+":"+(fechtGegner?fechtGegner.treffer||0:0),x,y+84);
          }
        } else {
          schrift(String(u.summe)+" Pkt",56,"#dfe6ef",9);
          // Punktesaeule: wie weit im Feld, nicht absolut — sonst waere Gewichtheben
          // (kurze Zahlen) neben Wettessen (viele Runden) optisch schief.
          const w=30,p=Math.min(1,u.summe/maxSumme);
          ctx.fillStyle=css("--line");ctx.fillRect(x-w/2,y+64,w,3);
          ctx.fillStyle=css("--ok");ctx.fillRect(x-w/2,y+64,w*p,3);
          // Fortschritt: wie viele Durchgaenge schon enthuellt
          ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
          ctx.fillText((u.aktuell+1)+"/"+art.rundenN,x,y+74);
        }
      });
    });
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      if(f._teilnehmer!=null){
        const u=TEILNEHMER.find(x=>x.id===f._teilnehmer);
        if(u){const seite=u.side, g=TEILNEHMER.filter(x=>x.side===seite);
          const i=g.indexOf(u);
          const x=90+(W-180)*(g.length>1?i/(g.length-1):0.5);
          const y=(seite===0?H*0.32:H*0.66)-30-((1-f.life)*20);
          ctx.fillText(f.txt,x,y);
        }
      }
      ctx.globalAlpha=1;
    }
  }

