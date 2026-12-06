  function zeichneTennis(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    tennisFokus=duellFokusWaehlen(tennisFokus,bretter,paar,art.rundenN,tennisSchlagAktiv);
    const maxVorteil=Math.max(1,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
    const posMap=new Map();

    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
    const [fa,fb]=paar(tennisFokus);
    // T-F4 -- BALLWECHSEL-LAENGE (Fable-Ideen Buehne-Duell 30.09., Abschnitt 2 "T-F4", Paket 1
    // "Regie & Bild", Klasse A). Die Rundenpunkte beider Seiten tragen bereits eine Zahl, die
    // sich als Schlagzahl des zuletzt enthuellten Ballwechsels lesen laesst (hohe Punkte beider
    // Seiten = langer Ballwechsel, ermued aus AUSDAUER macht spaete Runden kuerzer, s. Fable-
    // Dokument): reine Summe der beiden bereits vorhandenen `runden[idx].punkte`-Werte, kein
    // neues Feld auf TEILNEHMER, kein rr(). Das im selben Abschnitt vorgeschlagene "BREAK!"-
    // Banner brauchte einen diskreten Punktgewinner -- der existiert seit T-F1a (Paket 2,
    // `r.punktGewinner`/`r.aufschlag`, bauBuehne()s `art.duell`-Paarungsblock) und feuert jetzt
    // als eigene Ticker-/Callout-Zeile in stepBuehne() (s. dortiger "T-F1a -- BREAK-BANNER"-
    // Kommentar). Die volle T-F1-Mechanikaenderung (dieser Vergleich wird BRETTENTSCHEIDER
    // statt `vorteil`, plus 13-Runden-Zaehlung ohne Remis) bleibt weiterhin NICHT Teil dieses
    // Pakets -- eigene Messrunde + Chris' Zustimmung noetig, s. PR-Beschreibung.
    const letzterIdx=fa?fa.aktuell:-1;
    const schlagzahl=(letzterIdx>=0&&fa&&fb&&fa.runden[letzterIdx]&&fb.runden[letzterIdx])
      ?fa.runden[letzterIdx].punkte+fb.runden[letzterIdx].punkte:null;
    // T-F1a -- PUNKTE-STAND UND AUFSCHLAG IM FOKUS-BRETT (Paket 2). Rein additive HUD-Zeile:
    // `eigen`/`gegn` zaehlen nur bereits enthuellte Runden (`fa.aktuell`), exakt dieselbe
    // Zaehlweise wie die "vort"-Spalte in WERTUNG_DUELL() -- kein Spoiler. Aufschlag-Label
    // nennt die Seite, die laut `tennisAufschlagSeite()` den NAECHSTEN (oder, falls das Brett
    // fertig ist, letzten) Punkt aufschlaegt -- reine Anzeige, s. Kommentar bei der Funktion.
    let punkteText="";
    if(fa&&fb&&fa.aktuell>=0){
      let eigen=0,gegn=0;
      for(let ri2=0;ri2<=fa.aktuell;ri2++){
        const rr2=fa.runden[ri2]; if(!rr2||rr2.punktGewinner==null)continue;
        if(rr2.punktGewinner===fa.side)eigen++; else gegn++;
      }
      const naechste=Math.min(fa.aktuell+1,art.rundenN-1);
      const serverSeite=tennisAufschlagSeite(tennisFokus,naechste);
      const serverName=(serverSeite===fa.side?fa:fb).n;
      punkteText=" · Punkte "+eigen+":"+gegn+" · Aufschlag "+(serverName.length>12?serverName.slice(0,11)+"…":serverName);
    }
    // T-N1 DRUCKMESSER IM KOPF: Siegchance Heim : Gast des Fokus-Platzes aus `tennisDruck`
    // (nur am Gegen-Gate fortgeschrieben, also nie mit einer verdeckten Gegnerrunde). Vor der
    // ersten vollstaendigen Runde 50 : 50, nach der letzten nicht mehr gezeigt (dann steht der
    // Platz als Haekchen in der Mannschafts-Leiste).
    const fokusDruck=tennisDruck[tennisFokus];
    if(fa&&fb&&!(fertig(fa)&&fertig(fb))){
      const w=fokusDruck?fokusDruck.w:0.5;
      punkteText+=" · Siegchance "+tennisProzent(w,true)+" : "+tennisProzent(1-w,true);
    }
    // OPTISCHER BUG (Bug-Sichtung 14.10., eigener Screenshot-Durchlauf fuer diese PR, s.
    // PR-Beschreibung): diese Zeile stand bisher bei H*0.12 -- deutlich ueber der fuer die
    // Buehne bereits NACHGEMESSENEN und dokumentierten Sicherheitsgrenze des HTML-Score-Bugs
    // (.bbug/.bbugcallout, s. Kommentar bei stepKuer() oben: "15% Leinwandhoehe raeumt dem
    // Bug in jeder getesteten Groesse Platz", derselbe Fund, den Chris am 13.09. fuer
    // Eiskunstlauf meldete). Am 1300px-Teststand lag der zentrierte Punktestand-Callout
    // genau ueber dieser Zeile, "Ballwechsel"/"Aufschlag"/"Siegchance" waren dahinter
    // unleserlich. H*0.16 raeumt dem Bug Platz, ohne die Mannschafts-Leiste direkt darunter
    // zu verschieben.
    // QA 16.11. (Fix-Paket C): Zeile nie hoeher als 11px unter dem mittleren Anzeige-Kasten
    // (hudMitteUnten, waechst bei mehrzeiligem Kasten) und mit dunkler Kontur -- auf Sand/Tribuene
    // war das graue Dünnschrift-Etikett sonst kaum zu lesen.
    // EIN NAME FUER DASSELBE (29.11., Abgleich Arena-HUD Punkt 3): die Leinwand zaehlt wie Stand und Spielerkarten nach
    // DUELLEN (rubberIdx, das Doppel ist EIN Duell auf zwei Plaetzen), nicht nach Plaetzen ("Platz 5 von 6" gegen
    // "Duell 5 von 5"). Reine Anzeige.
    const tnSchluessel=[...new Set(TEILNEHMER.filter(x=>x.side===0).map(x=>x.rubberIdx??x.brett))].sort((a,b)=>a-b);
    const tnDuell=fa?(fa.rubberIdx??fa.brett):tennisFokus;
    const tnDoppel=!!fa&&TEILNEHMER.filter(x=>x.side===fa.side&&(x.rubberIdx??x.brett)===tnDuell).length>1;
    const tnInfo=(tnSchluessel.length?(tnDoppel?"Doppel · ":"")+"Duell "+(Math.max(0,tnSchluessel.indexOf(tnDuell))+1)+" von "+tnSchluessel.length
      :"Platz "+(tennisFokus+1)+" von "+bretter)
      +(fa?" · Ballwechsel "+Math.min(art.rundenN,fa.aktuell+1)+"/"+art.rundenN:"")
      +(schlagzahl!=null?" · "+schlagzahl+" Schläge":"")
      +punkteText;
    const tnInfoY=Math.max(H*0.16,hudMitteUnten()+11);
    ctx.save(); ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.75)"; ctx.strokeText(tnInfo,W/2,tnInfoY); ctx.restore();
    ctx.fillText(tnInfo,W/2,tnInfoY);

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Vorteil des Heim-Spielers ("+12"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen
    // in Teamfarbe (Fechten, Tennis)" -- ein echter Punktestand existiert erst mit T1+T2 aus
    // dem Konzeptreview, s. T-B5 im Dokument).
    // T-N1 SPANNUNGSLEISTE (Papier 3.1 Punkt 4): `spannung` = Wichtigkeit der NAECHSTEN Runde
    // dieses Platzes (tennisDruck[i].imp) -- sechs Leisten nebeneinander zeigen, wohin man
    // schauen soll. Vor der ersten vollstaendigen Runde der Startwert bei Stand 0, fertige
    // Plaetze 0.
    const startSpannung=tennisDruckStand(0,art.rundenN).imp;
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===tennisFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): fertig = Ausgang des Platzes nach Punkten (½ bei Gleichstand), laufend der sichtbare Punktestand
      // "6:4" statt des unsichtbaren Vorsprungs "+12". Rueckweg "alt" wie bisher.
      const einMassT=einMassNeu();
      if(brettFertig){
        if(einMassT){
          const pkt=duellBrettPunkte(art,pa);
          return {fertig:true,text:pkt===0.5?"½":"✓",farbVar:pkt>0.5?"--home":pkt<0.5?"--away":null,fokus:i===tennisFokus,spannung:0};
        }
        const wert=pa.vorteil||0;
        return {fertig:true,text:"✓",farbVar:wert>0?"--home":wert<0?"--away":null,fokus:i===tennisFokus,spannung:0};
      }
      const vLauf=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      const pLauf=einMassT?tennisRubberPunkte(pa,true):null;
      const dr=tennisDruck[i];
      return {fertig:false,text:pLauf?pLauf.eigen+":"+pLauf.gegn:(vLauf>0?"+":"")+vLauf,farbVar:null,fokus:i===tennisFokus,
        spannung:dr?dr.imp:startSpannung};
    });
    // Verschoben von H*0.145 auf H*0.185, zusammen mit der Info-Zeile direkt darueber (s.
    // deren Kommentar, Bug-Sichtung 14.10.) -- sonst stuende die Leiste jetzt UeBER der
    // Zeile, die sie erklaert.
    zeichneMannschaftsLeiste(W/2,tnInfoY+H*0.025,Math.min(W-40,bretter*50),leisteBoxen);

    // EIN SPIELER, GROSS ODER KLEIN — gemeinsame Zeichenroutine fuer die grosse Nahansicht
    // UND die Mini-Reihe der uebrigen Plaetze, nur mit anderem `scale`/`voll`. `voll`
    // schaltet die dritte Textzeile (Vorteil) ab, damit die Mini-Chips nicht kollidieren.
    const zeichneSpieler=(u,side,x,y,scale,voll)=>{
      if(!u)return;
      posMap.set(u.id,{x,y}); // Basisplatz bleibt stabil -- Ball/Label-Lookups rechnen weiter mit dieser Stelle.
      const c=side===0?css("--home"):css("--away");
      // T-B3 -- SPIELER IN BEWEGUNG (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b, Chris
      // woertlich: "spieler in bewegung, mal erreichen sie den ball mal nicht"). Bisher
      // standen beide Kontrahenten fuer die ganze Nahansicht bewegungslos auf demselben
      // festen Punkt -- nur der Schlaeger schwang. Waehrend der eigene Schlag laeuft, lehnt
      // sich die Figur seitlich (Bildschirm-X, dieselbe Achse wie die Platzbreite) in
      // Richtung ihres eigenen Ziels (`vizZielX`, reverskonstruiert in stepTennis()); wie
      // weit, entscheidet `vizReichweite` -- bei einem Ass/Winner GEGEN diese Seite nur
      // knapp die Haelfte (die Figur "kommt nicht mehr ganz heran"), sonst voll. Nur ein
      // Bild-Offset auf dem ohnehin festen Nahansicht-Platz, keine neue Positionslogik, kein
      // rr(), posMap haelt weiterhin die BASIS-Koordinate (Ball/Labels bleiben unberuehrt).
      let swayX=0;
      if(tennisSchlagAktiv(u)&&u.vizZielX!=null){
        const fortschritt=u.vizSchlagPhase==="ausholen"?Math.min(1,(u.vizSchlagT||0)/TENNIS_AUSHOL_T):1;
        const richtung=u.vizZielX>x?1:-1;
        swayX=richtung*Math.min(14,Math.abs(u.vizZielX-x)*0.10)*(u.vizReichweite??1)*fortschritt;
      }
      const sx=x+swayX;
      ctx.save(); ctx.translate(sx,y); ctx.scale(scale,scale); ctx.translate(-sx,-y);
      ctx.fillStyle=c; ctx.globalAlpha=0.20;
      ctx.beginPath(); ctx.ellipse(sx,y+19,16,6,0,0,6.3); ctx.fill(); ctx.globalAlpha=1;
      // `true` schaltet den istTennis()-Requisitenblock in zeichneSprite() frei (Schlaeger
      // an der Hand) und waehlt bei tennisSchlagAktiv(u) die "shoot"-Ueberkopf-Pose statt
      // eines unbewaffneten Faustschlags — dasselbe Muster wie Heben/Schach/vorher.
      zeichneSprite(ctx,u,sx,y,true);
      ctx.restore();
      const schrift=(txt,dy,farbe,groesse)=>{
        ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.6;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy*scale);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy*scale);
      };
      schrift(u.n.length>15?u.n.slice(0,14)+"…":u.n,44,c,voll?12:8.5);
      if(voll){
        // GEWONNENE BALLWECHSEL statt "+38 Punkt" (28.11.): der Vorsprung `verlauf` war fuer Zuschauer nicht lesbar; jetzt
        // die eigenen Punkte des Platzes, dieselbe Zaehlung wie die Duell-Kachel im Stand (tennisRubberPunkte, nur enthuellt).
        const pz=tennisRubberPunkte(u,true);
        schrift(pz.eigen+(pz.eigen===1?" Punkt":" Punkte"),58,pz.eigen>pz.gegn?css("--ok"):(pz.eigen<pz.gegn?css("--crit"):"#8a93a3"),10.5);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // "Neben ... Namen (Tennis)" -- seitlich auf Sprite-Hoehe, weit genug ausserhalb der
        // Schattenellipse (rx=16*scale<=22.4), damit sie nie den Schlaeger/Ball ueberdeckt.
        zeichneSpielerKachel(u,x-70,y,26,side===0?"--home":"--away");
      }
    };

    // GROSSE NAHANSICHT: die zwei Kontrahenten des Fokus-Platzes, deutlich groesser
    // (NAH_SKALA) und mittig, statt in der bisherigen Reihe aus bis zu sechs Spielern —
    // genau der Rang-2-Befund des Audits ("nie eine Nahansicht des aktiven Gefechts").
    // NAH_SKALA/fyOben/fyUnten so gewaehlt, dass der Text UNTER dem oberen Spieler (Name +
    // "Vorteil", bis zu +58*NAH_SKALA px tief) klar vor dem SICHTBAREN OBERRAND des unteren
    // Spielers endet (dessen Kopf reicht bei dieser Sprite-Groesse ca. 30*NAH_SKALA px ueber
    // fyUnten hinaus) — beim ersten Screenshot dieser PR (NAH_SKALA 1.55, fyOben/fyUnten
    // 0.24/0.52) ueberlappten sie sichtbar ("Draco"-Vorteilstext lag im Kopf von
    // "Greenkraut"). 1.4/0.23/0.56 laesst beiden Seiten ca. 20-30px Luft.
    const NAH_SKALA=1.4, fx=W/2, fyOben=H*0.23, fyUnten=H*0.56;
    const [gA,gB]=paar(tennisFokus);
    zeichneSpieler(gA,0,fx,fyOben,NAH_SKALA,true);
    zeichneSpieler(gB,1,fx,fyUnten,NAH_SKALA,true);

    // Q1 -- VERLAUFSKURVE unter dem unteren Spieler (Broadcast-Optik-Dokument 27-09,
    // Abschnitt 3): der Vorteilsverlauf des Heim-Spielers dieses Platzes, dieselbe Zahl, die
    // gerade als "+X Vorteil" ueber ihr steht. Unter der Namen-/Vorteilszeile (58*NAH_SKALA
    // tief) und deutlich vor der Mini-Reihe (ry=H*0.84).
    if(gA)zeichneVerlaufKurve(fx-90,fyUnten+58*NAH_SKALA+12,180,22,gA);

    // DIE UeBRIGEN PLAeTZE KLEIN AM UNTEREN RAND — dieselbe Idee wie zeichneSchach()s
    // Mini-Bretter: eine Reihe kompakter Chips statt eines zweiten grossen Duells.
    const andere=[]; for(let b=0;b<bretter;b++){ if(b!==tennisFokus)andere.push(b); }
    const MINI_SKALA=0.5, ry=H*0.84, spanne=W-160;
    andere.forEach((b,k)=>{
      const [ma,mb]=paar(b); if(!ma||!mb)return;
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      // KEINE zusaetzliche "Platz N"-Beschriftung hier -- zeichneSpieler() zeichnet die
      // (verkuerzten) Namen ohnehin schon unter jede Mini-Figur; eine zweite Zeile an
      // fast derselben Stelle kollidierte mit dem Namen des unteren Spielers (Opus-Review-
      // Fund am ersten Screenshot dieser PR).
      zeichneSpieler(ma,0,rx-16,ry-9,MINI_SKALA,false);
      zeichneSpieler(mb,1,rx+16,ry+9,MINI_SKALA,false);
    });

    // BALLWECHSEL — genau EIN Ball zur Zeit: stepBuehne() (":13159") dequeued global immer
    // nur EINEN Teilnehmer je Tick (buehneQueue ist nicht je Brett getrennt), es gibt also
    // nie zwei gleichzeitig frisch enthuellte Zuege, fuer die zwei Baelle noetig waeren.
    // Positionen kommen jetzt aus `posMap` (oben von zeichneSpieler gefuellt), NICHT mehr aus
    // einer eigenen posVon() — dieselben Koordinaten, ob der Ballwechsel auf dem Fokus-Platz
    // oder einem Mini-Platz laeuft (aktivFn oben laesst den Fokus ohnehin meist sofort dorthin
    // springen, aber ein Restrahmen bleibt fuer den Wechsel selbst).
    // T-B3 -- ZIELPUNKT ABSOLUT AUF DEM PLATZ, NICHT MEHR NUR ANTEIL DER STRECKE SPIELER-
    // ZU-SPIELER (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b): `stepTennis()` legt
    // `u.vizZielX`/`u.vizZielY` jetzt direkt in Platzkoordinaten ab (reverskonstruiert aus
    // dem echten Ausgang, s. dortiger Kommentar) -- vorher flog der Ball IMMER entlang der
    // EINEN Linie zwischen den beiden festen Spielerpunkten (Chris' Befund: "die bälle
    // sollen nicht immer in die mitte fliegen"), jetzt zu einer Ecke, ins Netz oder deutlich
    // ueber die Grundlinie hinaus. `vizFlugBogen` (TENNIS_SCHLAG_STIL) variiert zusaetzlich
    // die Bogenhoehe je Schlagart. `flugPunkt()` bleibt reine Ableitung aus u01 -- dieselbe
    // Funktion liefert hier den LIVE-Ball UND (bei kleineren u01) die Hawk-Eye-Spur, ohne
    // einen eigenen Ringpuffer/Zustand.
    const flugPunkt=(von,ziel,bogen,u01)=>({
      x:von.x+(ziel.x-von.x)*u01,
      y:von.y+(ziel.y-von.y)*u01-Math.sin(Math.min(1,u01)*Math.PI)*22*(bogen??1),
    });
    // ECHTER PUNKTGEWINNER STATT ERSTER TREFFER IN ARRAY-REIHENFOLGE: bisher nahm `.find()`
    // schlicht den ERSTEN aktiven Schlag in TEILNEHMER-Reihenfolge (immer erst alle
    // Heim-, dann alle Gast-Spieler, s. `mine.forEach`/`gegner.forEach` in bauBuehne()) --
    // ueberschnitten sich beide Seiten eines Punktes kurz (beide gleichzeitig
    // tennisSchlagAktiv), gewann IMMER die Heimseite den sichtbaren Ball, unabhaengig davon,
    // wer den Punkt wirklich gewann. Jetzt wird unter mehreren aktiven Schlaegen der
    // tatsaechliche Punktgewinner (`vizPunktGewonnen`) bevorzugt, sonst (beide verlieren
    // ihren eigenen Punkt bzw. nur einer ist aktiv) der erste wie bisher.
    const aktiveSchlaeger=TEILNEHMER.filter(u=>tennisSchlagAktiv(u)&&u.vizSchlagAktuell>=0);
    const schlaeger=aktiveSchlaeger.find(u=>u.vizPunktGewonnen)||aktiveSchlaeger[0];
    if(schlaeger){
      const von=posMap.get(schlaeger.id);
      const ziel={x:schlaeger.vizZielX,y:schlaeger.vizZielY};
      if(von&&ziel.x!=null&&ziel.y!=null){
        // Fortschritt AUS stepTennis()s Zustandsmaschine: 0 waehrend "ausholen" (Ball noch in
        // der Hand), 0->1 waehrend "treffer"/"fehlschlag" (Flugdauer `vizFlugDauer`, je nach
        // Schlagart, s. TENNIS_SCHLAG_STIL) — ersetzt die alte lineare Ableitung aus u.lunge
        // (":16122" vorher: "1-schlaeger.lunge/0.5").
        const dauer=schlaeger.vizFlugDauer||TENNIS_FLUG_T;
        const u01=schlaeger.vizSchlagPhase==="ausholen"?0:Math.min(1,Math.max(0,(schlaeger.vizSchlagT||0)/dauer));
        const bogen=schlaeger.vizFlugBogen??1;
        // HAWK-EYE-SPUR (Dokument Abschnitt 6): "die letzten ~8 Ballpositionen als
        // verblassende gelbe Punkte" -- sechs nachlaufende Punkte, aus derselben
        // `flugPunkt()`-Funktion bei kleineren u01-Werten, kein eigener Zustand.
        if(u01>0){
          for(let k=6;k>=1;k--){
            const u01k=u01-k*0.045; if(u01k<=0)continue;
            const p=flugPunkt(von,ziel,bogen,u01k);
            ctx.globalAlpha=(1-k/7)*0.5; ctx.fillStyle="#f0ff7a";
            ctx.beginPath(); ctx.arc(p.x,p.y,2.4,0,Math.PI*2); ctx.fill();
          }
          ctx.globalAlpha=1;
        }
        const ballPos=flugPunkt(von,ziel,bogen,u01);
        ctx.fillStyle="#f0ff7a"; ctx.strokeStyle="#b8d426"; ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(ballPos.x,ballPos.y,4,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
    }
    // T-B3 -- AUFSPRUNGMARKE AM ECHTEN ZIELPUNKT (Dokument Abschnitt 6: "bleibt 2,5s liegen
    // und verblasst") -- JEDER Teilnehmer mit einem noch laufenden `vizBallMarkT`
    // (stepTennis() setzt ihn beim Flugende, s. dortiger Kommentar), unabhaengig davon, ob
    // sein Ballwechsel gerade der fokussierte ist -- ein spaeterer Ballwechsel auf einem
    // ANDEREN Platz darf die Marke des vorherigen nicht verschlucken. Fuenf Ausgaenge statt
    // vorher drei: "Ass"/"Winner" bekommen jetzt ebenfalls ein kurzes Label (vorher gab es
    // fuer einen klaren Punktgewinn GAR KEIN Wort auf dem Platz, nur die neutrale gelbe
    // Marke) — "Kampf" (knapper, laufender Punkt) bleibt bewusst wortlos, sonst wuerde jeder
    // Punkt kommentiert.
    for(const u of TEILNEHMER){
      if(!(u.vizBallMarkT>0))continue;
      if(u.vizZielX==null||u.vizZielY==null)continue;
      const mp={x:u.vizZielX,y:u.vizZielY};
      const leben=Math.max(0,Math.min(1,u.vizBallMarkT/2.5));
      const modus=u.vizFlugModus;
      const farbe=modus==="netz"?"#c7ccd6":modus==="aus"?"#e0463c":modus==="ass"?"#f6c750":modus==="winner"?"#7fe0a0":"#f0ff7a";
      ctx.save(); ctx.globalAlpha=leben*0.85;
      ctx.fillStyle=farbe; ctx.beginPath(); ctx.ellipse(mp.x,mp.y+4,7,3,0,0,Math.PI*2); ctx.fill();
      if(modus==="netz"||modus==="aus"||modus==="ass"||modus==="winner"){
        ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
        ctx.lineWidth=2; ctx.strokeStyle="rgba(8,10,14,.85)";
        const wort=modus==="netz"?"NETZ":modus==="aus"?"AUS":modus==="ass"?"ASS":"WINNER";
        ctx.strokeText(wort,mp.x,mp.y-8); ctx.fillText(wort,mp.x,mp.y-8);
      }
      ctx.restore();
    }
    // T-B2 -- HAWK-EYE-INSET bei einem knappen "Aus" (Dokument Abschnitt 6): "nur bei
    // Fehlschlaegen, die das Vorzeichen des Vorteils kippen ... sonst wird es wieder ein
    // Protokoll" — `vizFlugKipp` kommt aus genau dieser Bedingung (stepTennis()-Kommentar).
    // Vereinfachung ggue. dem Dokument-Vorschlag ("Ausschnitt 3x vergroessert"): eine feste
    // Einblendung statt einer echten Zoom-Kamera, gleiche Aussage (IN/OUT-Farbe, "OUT"),
    // weniger neuer Zustand.
    const kippAus=TEILNEHMER.find(u=>u.vizFlugModus==="aus"&&u.vizFlugKipp&&u.vizBallMarkT>0);
    if(kippAus){
      const leben=Math.max(0,Math.min(1,kippAus.vizBallMarkT/2.5));
      // UNTER dem Team-Namens-Kaestchen oben rechts (DOM `#bbug`/Score-Bug-Bereich, s.
      // Abschnitt 1 der Doku-Tabelle "Score-Bug `#bbug`") -- ein erster Screenshot dieser
      // PR zeigte das Inset direkt darunter versteckt (Opus-Review-Fund).
      const ibw=132,ibh=40, ix=W-ibw-16, iy=58;
      ctx.save(); ctx.globalAlpha=leben;
      ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(ix,iy,ibw,ibh);
      ctx.strokeStyle="#e0463c"; ctx.lineWidth=1.4; ctx.strokeRect(ix,iy,ibw,ibh);
      ctx.textAlign="center";
      ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("HAWK-EYE",ix+ibw/2,iy+13);
      ctx.font="800 18px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
      ctx.fillText("OUT",ix+ibw/2,iy+30);
      ctx.restore();
    }
    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Spieler des neu fokussierten Platzes (Broadcast-Optik-Dokument Abschnitt 3).
    zeichneBauchbinde("tennis-"+tennisFokus,gA,art,W/2,H-16,260);
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      if(f._teilnehmer!=null){
        const p=posMap.get(f._teilnehmer);
        if(p){
          ctx.fillText(f.txt,p.x,p.y-30-((1-f.life)*20));
        }
      }
      ctx.globalAlpha=1;
    }
  }

