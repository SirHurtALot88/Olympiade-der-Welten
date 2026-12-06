  // ================== I-SPY: TEILNEHMER-BILD (PR 3, Konzept 5.2/5.3) ==================
  // Exklusiv auf `art.schatzsuche` gegated (BUEHNE_ART["i-spy"]) — dasselbe Muster wie die
  // sechs Zweige davor in zeichneBuehne(). Position kommt ausschliesslich aus
  // stepSchatzsuche()s u.vizX/u.vizY (Fallback ispyHeimatXY(), solange stepSchatzsuche()
  // noch nie gelaufen ist — derselbe "solange vizX==null"-Vertrag wie bei stepKuer/
  // stepShowcase). `true` schaltet den istIspy()-Requisitenblock in zeichneSprite() frei
  // (Lupe an der Hand, nur waehrend u.vizPhase==="suchen").
  // ANTEIL DES EIGENEN BILDZYKLUS (0..1), aus u.vizIspyT und ispyVizZyklus() -- dieselbe Uhr,
  // gegen die stepSchatzsuche() die Phasen schaltet. Reine Ablesung.
  function ispyZyklusAnteil(u,art){
    const T=ispyVizZyklus(art);
    return T>0?Math.max(0,Math.min(1,(u.vizIspyT||0)/T)):1;
  }
  // FORTSCHRITT DES VERWEILENS (Chris 16.11.: "Verweilen mit Fortschrittsbalken"): 0..1 ueber die
  // "suchen"-Phase. Der Ausgang steht bei der Enthuellung schon fest (u.vizIspyErfolg) -- ein
  // Fehlversuch stockt sichtbar kurz vor dem Ziel (Konzept fable-kontakt-interaktionen-16-11.md
  // 4.2 Baustein 3: "knapp gescheitert: Balken stockt bei 90 %"), ein Erfolg laeuft durch.
  // Der Starke ist frueher fertig (u.vizIspySuchEnde, Konzept 5.2). Kein rr(), nur Ablesung.
  function ispyVerweilFortschritt(u,art){
    const a=ispyZyklusAnteil(u,art);
    const ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
    const p=Math.max(0,Math.min(1,(a-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,ende-ISPY_VIZ_GEHEN_ANTEIL)));
    // KNACK-MOTOR V2 (17.11.): der Balken zeigt den ECHTEN Fortschritt an der Truhe, von r.fv
    // nach r.fn (beim Knacken 1) -- ein Tresor braucht sichtbar mehr Zuege als eine Notiz, und
    // ein Starker fuellt ihn je Zug weiter.
    if(u.vizIspyFv!=null&&u.vizIspyFn!=null)return u.vizIspyFv+(u.vizIspyFn-u.vizIspyFv)*p;
    return u.vizIspyErfolg?p:Math.min(p,0.86);
  }
  function zeichneSchatzsuche(art){
    if(!TEILNEHMER.length)return;
    ispyHalleAnwenden();
    const posMap=new Map();
    // SICHTBARE WEGE (Chris 16.11.: "man soll sehen, wohin jeder Spieler laeuft"). Eigener
    // Durchgang VOR allen Figuren, damit keine Linie ueber einem Kopf liegt. Waehrend "gehen":
    // gestrichelter Weg vom Laeufer zu seinem Fach (Teamfarbe; gelb, wenn er auf einen
    // gegnerischen Fund reagiert, Konzept 5.2), dahinter die schon gelaufene Spur blass, am Ziel
    // ein pulsierender Ring auf dem Boden. Waehrend "suchen"/"ergebnis" bleibt die Spur noch
    // stehen und blendet aus -- so liest man auch nach der Ankunft, woher jemand kam. Liest nur
    // vizIspyVon*/vizIspyZiel*/vizX/vizY (stepSchatzsuche()), schreibt nichts.
    for(const u of TEILNEHMER){
      if(u.vizIspyVonX==null||u.vizIspyZielX==null||u.vizPhase==null||u.vizPhase==="idle")continue;
      const c=u.side===0?css("--home"):css("--away");
      const fuss=17;
      const x=u.vizX!=null?u.vizX:u.vizIspyVonX, y=u.vizY!=null?u.vizY:u.vizIspyVonY;
      const a=ispyZyklusAnteil(u,art);
      ctx.save(); ctx.lineCap="round";
      if(u.vizPhase==="gehen"){
        ctx.globalAlpha=0.35; ctx.strokeStyle=c; ctx.lineWidth=2.4;
        ctx.beginPath(); ctx.moveTo(u.vizIspyVonX,u.vizIspyVonY+fuss); ctx.lineTo(x,y+fuss); ctx.stroke();
        // dunkle Unterlage, damit der Weg auf hellem Boden (Rasen, Hof) lesbar bleibt
        ctx.globalAlpha=0.55; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=4;
        ctx.beginPath(); ctx.moveTo(x,y+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        ctx.globalAlpha=0.95; ctx.strokeStyle=u.vizIspyReaktion?"#f2d75a":c; ctx.lineWidth=2.2;
        ctx.setLineDash([6,4]); ctx.lineDashOffset=-buehneT*30;
        ctx.beginPath(); ctx.moveTo(x,y+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        ctx.setLineDash([]);
        const puls=0.5+0.5*Math.sin(buehneT*9+u.id);
        ctx.globalAlpha=0.55+0.35*puls; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.ellipse(u.vizIspyZielX,u.vizIspyZielY+fuss,9+2*puls,3.5+0.8*puls,0,0,Math.PI*2); ctx.stroke();
      } else {
        const rest=Math.max(0,1-(a-ISPY_VIZ_GEHEN_ANTEIL)/Math.max(0.01,1-ISPY_VIZ_GEHEN_ANTEIL)*1.6);
        if(rest>0){
          ctx.globalAlpha=0.28*rest; ctx.strokeStyle=c; ctx.lineWidth=2;
          ctx.beginPath(); ctx.moveTo(u.vizIspyVonX,u.vizIspyVonY+fuss); ctx.lineTo(u.vizIspyZielX,u.vizIspyZielY+fuss); ctx.stroke();
        }
      }
      ctx.restore();
    }
    [0,1].forEach(side=>{
      const g=TEILNEHMER.filter(u=>u.side===side);
      const c=side===0?css("--home"):css("--away");
      g.forEach(u=>{
        const heim=ispyHeimatXY(u);
        const x=u.vizX!=null?u.vizX:heim.x, y=(u.vizY!=null?u.vizY:heim.y)+(u.vizIspyBob||0);
        posMap.set(u.id,{x,y});

        // REAGIEREN (Konzept 5.2): gestrichelte Linie vom Laeufer zum Fundort +
        // Ausrufezeichen ueber dem Kopf, waehrend der "gehen"-Phase des Ticks, in dem
        // r.reaktion gesetzt war (Vorbild: die Ansage-Linien der Arena, ":12683" ff., hier
        // gestrichelt zum ZIEL statt eines Fokus-Rings um den Laeufer selbst).
        // Die gestrichelte Linie selbst zeichnet seit 16.11. der Wege-Durchgang oben (gelb).
        if(u.vizPhase==="gehen"&&u.vizIspyReaktion){
          ctx.save();
          setzeFont(ctx,"800 13px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
          ctx.textAlign="center"; ctx.textBaseline="alphabetic";
          ctx.fillText("!",x,y-46);
          ctx.restore();
        }

        // GROSSES LUPENSYMBOL UEBER DEM KOPF (Konzept 5.3: "Ring, Griff, Blinken im Takt
        // von buehneAkt") — zusaetzlich zur kleinen Requisite an der Hand
        // (DISZIPLIN_PROP["i-spy"], s. istIspy()-Aufrufstelle in zeichneSprite), nur
        // waehrend "suchen".
        if(u.vizPhase==="suchen"){
          ctx.save();
          ctx.globalAlpha=0.55+0.45*Math.abs(Math.sin(buehneAkt*20));
          ctx.translate(x,y-52);
          ctx.strokeStyle="#6b4a2e"; ctx.lineWidth=1.8; ctx.lineCap="round";
          ctx.beginPath(); ctx.moveTo(-3,3); ctx.lineTo(3,9); ctx.stroke();
          ctx.fillStyle="rgba(200,225,255,.30)"; ctx.strokeStyle="#e8e2d0"; ctx.lineWidth=1.4;
          ctx.beginPath(); ctx.arc(-3,-2,6.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        // SPRECHBLASEN-IKONEN (28a, Q8, Task #129 Punkt 28, Chris 13.10.): "verschiedene
        // Icons ... um zu sehen was der Spieler gerade denkt und tun will" — die grosse
        // Lupe oben beantwortet nur "er sucht etwas", nicht WELCHEN Sub-Skill. Drei
        // Zustaende, alle reine viz*-Ablesung, kein rr():
        //  - "suchen": Skill-Kuerzel (dieselbe Badge-Sprache wie ispyFundortBadge() am
        //    Fundort selbst, Kuerzel aus u.vizIspySkill via ISPY_SKILL_KUERZEL) OBERHALB der
        //    Lupe (y-70, die Lupe selbst reicht nur bis etwa y-60 -- geprueft per Screenshot-
        //    Zoom, s. PR-Beschreibung, erster Entwurf bei x+15,y-58 ueberlappte den Lupenring)
        //    -- der Zuschauer sieht, AN WELCHEM Fundort-Typ dieser Spieler gerade arbeitet,
        //    ohne das Ergebnis zu verraten (ISPY_SKILL_KUERZEL/u.vizIspySkill sind beide
        //    bereits VOR dem Wurf feststehende Referenzdaten).
        //  - "gehen" OHNE Reaktion (die MIT Reaktion behaelt ihr eigenes "!"-Bild, s. oben):
        //    ein Pfeil -- "will dorthin" (Q8-Tabelle, Konzept Abschnitt 3.8).
        //  - "idle" (kein Ziel diesen Tick, Teilnehmer bleibt stehen): "…" -- derselbe
        //    "wartet"-Fall, den die Q8-Tabelle fuer I-Spy vorsieht (dort fuer einen besetzten
        //    Fundort gedacht, hier schon heute erreichbar, wenn kein Fundort frei/sichtbar
        //    war — 28b/die Besetzungsregel selbst bleibt Papier, s. Konzeptdokument).
        if(u.vizPhase==="suchen"&&u.vizIspySkill){
          const kuerzel=ISPY_SKILL_KUERZEL[u.vizIspySkill]||u.vizIspySkill;
          ispySprechblase(x,y-70,kuerzel,"#9fd8c2");
        } else if(u.vizPhase==="gehen"&&!u.vizIspyReaktion){
          ispySprechblase(x,y-46,"→","#dfe6ef");
        } else if(u.vizPhase==="idle"){
          ispySprechblase(x,y-46,"…","#8a93a3");
        }

        ctx.globalAlpha=0.20; ctx.fillStyle=c;
        ctx.beginPath(); ctx.ellipse(x,y+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;

        // JUBEL/KOPFSCHUeTTELN (Konzept 5.2 "ergebnis"): kleiner Sprung nach oben bei
        // Erfolg (u.vizJubelT), kleines seitliches Wackeln bei Fehlschlag
        // (u.vizIspyKopfschuettelT) — reine Bildschirm-Verschiebung des Zeichenpunkts,
        // die Sprite-Zeichnung selbst bleibt unangetastet.
        let dx=0, dy2=0;
        if(u.vizJubelT>0){
          dy2=-Math.sin(Math.min(1,1-u.vizJubelT/ISPY_VIZ_JUBEL_T)*Math.PI)*10;
        } else if(u.vizIspyKopfschuettelT>0){
          dx=Math.sin(u.vizIspyKopfschuettelT*40)*3;
        }
        zeichneSprite(ctx,u,x+dx,y+dy2,true);

        // ERGEBNIS AN DER TRUHE (Konzept 5.1: "leere Truhe mit offenem Deckel" / "eine
        // angebrochene Truhe ... mit sichtbarem Riss und '+15%'-Anzeige"): ephemere
        // Ueberlagerung genau an DIESES Teilnehmers eigenem Fundort, nur waehrend seiner
        // "ergebnis"-Phase — liest ausschliesslich die eigenen, bereits enthuellten
        // viz*-Felder (vizIspyErfolg/vizIspyStufe). Keine Rekonstruktion eines globalen
        // Truhenstands: jede Seite spielt ohnehin ihre eigene, unabhaengige Truhenkopie
        // (s. Kopfkommentar bei baueSchatzsuche(), "ARCHITEKTUR-ENTSCHEIDUNG").
        if(u.vizPhase==="ergebnis"){
          ctx.save(); ctx.translate(x,y-30);
          if(u.vizIspyErfolg){
            ctx.strokeStyle="#f2d75a"; ctx.lineWidth=1.6;
            ctx.beginPath(); ctx.moveTo(-9,4); ctx.quadraticCurveTo(0,-10,9,4); ctx.stroke();
          } else if(u.vizIspyStufe===3){
            ctx.strokeStyle="rgba(255,90,60,.85)"; ctx.lineWidth=2;
            ctx.beginPath(); ctx.moveTo(-4,-6); ctx.lineTo(1,2); ctx.lineTo(-3,4); ctx.lineTo(4,10); ctx.stroke();
            setzeFont(ctx,"700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#f2d75a";
            ctx.textAlign="center"; ctx.textBaseline="alphabetic"; ctx.fillText("+15%",0,18);
          }
          ctx.restore();
        }

        // VERWEILBALKEN (Chris 16.11.): unter den Fuessen, ueber dem Namen. "suchen": fuellt sich
        // in Teamfarbe (ein Fehlversuch stockt bei 86 % und flackert), "ergebnis": kurz voll
        // gold bzw. rot stehen geblieben, dann ausblenden. Nur Ablesung (ispyVerweilFortschritt()).
        if(u.vizPhase==="suchen"||u.vizPhase==="ergebnis"){
          const a=ispyZyklusAnteil(u,art), ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
          const sicht=u.vizPhase==="suchen"?1:Math.max(0,1-Math.max(0,(a-ende)/Math.max(0.01,1-ende)-0.35)*1.6);
          if(sicht>0){
            const p=ispyVerweilFortschritt(u,art);
            const bw=28, bh=4, bx=x-bw/2, by=y+27;
            ctx.save(); ctx.globalAlpha=sicht;
            ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(bx-1,by-1,bw+2,bh+2);
            let farbe=c;
            if(u.vizPhase==="ergebnis")farbe=u.vizIspyErfolg?"#f2d75a":"#e0573f";
            else if(!u.vizIspyErfolg&&p>=0.86)farbe=(Math.floor(buehneT*14)%2)?c:"#e0573f";
            ctx.fillStyle=farbe; ctx.fillRect(bx,by,bw*p,bh);
            ctx.restore();
          }
        }

        ctx.textAlign="center"; ctx.textBaseline="middle";
        const schrift=(txt,dyN,farbe,groesse)=>{
          setzeFont(ctx,"400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif");
          ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
          ctx.strokeText(txt,x+dx,y+dy2+dyN); ctx.fillStyle=farbe; ctx.fillText(txt,x+dx,y+dy2+dyN);
        };
        // Opus-Review #1533: das Namensschild zeigt wie der Bug-Spielstand und der Ticker den Stand NACH der
        // Enthuellung (stepBuehne() bucht r.punkte dort auf u.summe). Ein Abziehen bis zum Ergebnis haette Schild
        // und Teamstand dauerhaft auseinanderlaufen lassen (und nach schnellDurch() falsche Punkte eingefroren);
        // nur das "+N" ueber dem Kopf kommt erst im Ergebnis.
        schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,44,c,9.5);
        schrift(String(u.summe)+" Pkt",56,"#dfe6ef",9);
        setzeFont(ctx,"400 8px 'RaniraSeason',Georgia,'Times New Roman',serif"); ctx.fillStyle="#8a93a3";
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText((u.aktuell+1)+"/"+art.rundenN,x+dx,y+dy2+66);
      });
    });

    // ERGEBNIS-SCHWEBER ERST AM ENDE DES VERWEILENS (16.11.): der generische Schwebetext aus
    // stepBuehne() (floats, "+N") entsteht schon bei der Enthuellung, also bevor der Laeufer
    // ueberhaupt am Fach steht -- mit sichtbarem Weg und Verweilbalken waere er ein Spoiler.
    // I-Spy zeichnet die floats deshalb nicht mehr, sondern denselben Text "+r.punkte" beim
    // Eintritt in "ergebnis", steigend und ausblendend ueber diese Phase. Ablesung von
    // u.runden[u.aktuell] (schon enthuellt), kein neuer Zustand.
    for(const u of TEILNEHMER){
      if(u.vizPhase!=="ergebnis")continue;
      const p=posMap.get(u.id); if(!p)continue;
      const r=u.aktuell>=0&&u.runden?u.runden[u.aktuell]:null;
      if(!r||!(r.punkte>0))continue;
      const ende=u.vizIspySuchEnde||ISPY_VIZ_SUCHE_SCHWACH_ENDE;
      const t=Math.max(0,Math.min(1,(ispyZyklusAnteil(u,art)-ende)/Math.max(0.01,1-ende)));
      const gross=u.vizIspyStufe===3&&u.vizIspyErfolg;
      ctx.globalAlpha=Math.max(0,1-t*t);
      ctx.fillStyle=gross?css("--ok"):css("--ink");
      setzeFont(ctx,(gross?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif");
      ctx.textAlign="center";
      ctx.fillText("+"+r.punkte,p.x,p.y-34-t*20);
      ctx.globalAlpha=1;
    }
  }

