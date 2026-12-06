  // ================== SHOWCASE: TALENTSHOW-GERUEST (PR S0, Konzept 17.09.) ==================
  // docs/design/showcase-talentshow-konzept-17-09.md, Abschnitt 5, "PR S0 — Geruest und
  // Act-Ableitung". Diese PR ist die erste von vieren (S0-S3) und baut NUR das Geruest:
  // Flag (s. BUEHNE_ART.showcase), die sechs Acts, ihre deterministische Ableitung
  // (actVon()), die Talentshow-Auftrittsreihenfolge (s. bauBuehne(), Kuer-Praezedenzfall)
  // und eine kleine Feed-Zierde (s. stepBuehne()). `stepShowcase()`/`zeichneShowcase()`
  // veraendern in dieser PR noch NICHTS Sichtbares -- sie sind zunaechst reine Durchreicher
  // (zeichneShowcase() ist 1:1 der bisherige generische Zweig). Buehnenbild (PR S1) und die
  // sechs Acts selbst (PR S2) kommen in spaeteren PRs.
  //
  // SECHS ACTS (Konzept Abschnitt 3.1): Kampfkunst, Schuetzenkunst, Zaubershow, Gesang,
  // Kraftakt, Akrobatik. Fuer PR S0 genuegen `id`/`label`/`text` (die Feed-Zierde) --
  // `pose`/`waffe` sind Platzhalter fuer PR S2 (zeichneAct[id]()), werden hier noch
  // NIRGENDS ausgewertet.
  const SHOWCASE_ACTS=[
    {id:"kampfkunst",    label:"Kampfkunst",     pose:"slash", waffe:"eigene",
      text:{erfolg:"die Klinge singt, das Publikum tobt", fail:"der Hieb geht daneben, verlegenes Räuspern im Saal"}},
    {id:"schuetzenkunst",label:"Schützenkunst", pose:"shoot", waffe:"eigene",
      text:{erfolg:"ein Trickschuss, der ins Schwarze trifft", fail:"der Schuss geht haarscharf am Ziel vorbei"}},
    {id:"zaubershow",    label:"Zaubershow",     pose:"shoot", waffe:null,
      text:{erfolg:"ein Funkenregen aus dem Nichts, das Publikum staunt", fail:"der Zauber verpufft mit einem traurigen Fauchen"}},
    {id:"gesang",        label:"Gesang",         pose:"walk",  waffe:null,
      text:{erfolg:"eine Stimme, die den ganzen Saal trägt", fail:"die Stimme kippt weg, ein Buzzer leuchtet auf"}},
    {id:"kraftakt",      label:"Kraftakt",       pose:"slash", waffe:null,
      text:{erfolg:"der Fels zerbirst unter dem Griff, das Publikum johlt", fail:"der Fels bleibt ganz und fällt zu Boden"}},
    {id:"akrobatik",     label:"Akrobatik",      pose:"hop",   waffe:null,
      text:{erfolg:"ein Salto, butterweich gelandet", fail:"ein Sturz, kurzes Aufstöhnen aus dem Publikum"}}
  ];

  // SHOWCASE_ACT_PUNKTE / actVon(): dasselbe Muster wie PW/leitePers() weiter unten
  // (:16744) -- jede Quelle vergibt Punkte, die hoechste Summe je Act gewinnt. BAU-
  // Bauplan ist die staerkste Quelle (3 Punkte), weil er das ist, was der Zuschauer
  // tatsaechlich SIEHT (Waffe, Vollbild, Effekt, Fluegel, s. Konzept Abschnitt 2.2/3.2).
  // Klasse (2)/Unterklassen (je 2)/Rasse (1)/Traits (je 1) sind dieselbe Kaskade wie bei
  // der Persoenlichkeit. Attribute zaehlen NUR als Kipp-Regel mit einem einzigen Punkt
  // (Konzept Abschnitt 3.2, Punkt 3) -- sonst wuerde dieselbe Eignungsmatrix
  // (charisma/spirit/...), die auch `eig`/das Rezept speist, den Act mitbestimmen, und
  // genau DAS ist die Validitaetsluecke, die Abschnitt 4.1 ausdruecklich vermeidet:
  // actVon() liest `eig`/`wert()`/`rr()` nirgends und fliesst nirgends dorthin zurueck,
  // nur umgekehrt (rein lesend aus BAU/Klasse/Rasse/Sub/Traits/Attributen).
  const SHOWCASE_ACT_PUNKTE={
    bauWaffe:{
      schwert:{kampfkunst:3}, axt:{kampfkunst:3}, zweihaender:{kampfkunst:3},
      bogen:{schuetzenkunst:3}, pistole:{schuetzenkunst:3}, schrotflinte:{schuetzenkunst:3}, sturmgewehr:{schuetzenkunst:3},
      stab:{zaubershow:3}
    },
    // KRAFTAKT VS. AKROBATIK UNTER DEN VOLLBILD-KREATUREN (Konzept 3.1): schwer/massig
    // stampft (Kraftakt), leicht/gewandt springt oder schwebt (Akrobatik). werwolf/spinne
    // (gewandt, springt/klettert) und treant/schiff_pirat (schwer, unbeweglich) sind im
    // Konzept nicht explizit vergeben -- hier nach demselben Bild einsortiert, s.
    // docs/design/showcase-s0-geruest-17-09.md.
    bauVollbild:{
      golem:{kraftakt:3}, mech_gross:{kraftakt:3}, mech_transformer:{kraftakt:3}, roboter:{kraftakt:3},
      krokodil:{kraftakt:3}, drache_hydra:{kraftakt:3}, drache_gold:{kraftakt:3}, treant:{kraftakt:3}, schiff_pirat:{kraftakt:3},
      taube:{akrobatik:3}, singvogel:{akrobatik:3}, geist:{akrobatik:3}, kraken:{akrobatik:3}, froschmensch:{akrobatik:3},
      werwolf:{akrobatik:3}, spinne:{akrobatik:3}
    },
    bauFluegel:{akrobatik:3},
    bauEffekt:{zaubershow:3},
    klasse:{
      Warlord:{kampfkunst:2}, Berserker:{kampfkunst:2}, Tank:{kampfkunst:2}, Hero:{kampfkunst:2,gesang:2},
      Badass:{kampfkunst:2}, Templar:{kampfkunst:2},
      Mage:{zaubershow:2}, Overseer:{zaubershow:2}, Tactician:{zaubershow:2},
      Bard:{gesang:2}
    },
    sub:{
      Warrior:{kampfkunst:2}, Knight:{kampfkunst:2}, Viking:{kampfkunst:2}, Swashbuckler:{kampfkunst:2},
      Ninja:{kampfkunst:2,akrobatik:2}, Monk:{kampfkunst:2}, Executioner:{kampfkunst:2},
      Hunter:{schuetzenkunst:2}, Scout:{schuetzenkunst:2}, "Spec Ops":{schuetzenkunst:2}, Amazoness:{schuetzenkunst:2},
      Agent:{schuetzenkunst:2}, Engineer:{schuetzenkunst:2},
      Mage:{zaubershow:2}, Warlock:{zaubershow:2}, Alchemist:{zaubershow:2}, Apparition:{zaubershow:2},
      Succubus:{zaubershow:2}, Wraith:{zaubershow:2}, Druid:{zaubershow:2}, Shaman:{zaubershow:2},
      Royalty:{gesang:2}, Ambassador:{gesang:2}, Servant:{gesang:2},
      Behemoth:{kraftakt:2}, Destroyer:{kraftakt:2}, Beast:{kraftakt:2}, Creature:{kraftakt:2},
      Trickster:{akrobatik:2}, Assassin:{akrobatik:2}, Wayfarer:{akrobatik:2}
    },
    rasse:{ Construct:{kraftakt:1} },
    plus:{ Eloquent:{gesang:1}, FanFavorite:{gesang:1} },
    minus:{}
  };

  // actVon(u): reine, deterministische Funktion. Liest ausschliesslich BAU[u.n] und die
  // Adapter-Felder u.c/u.r/u.sub/u.tp/u.tn/u.a (dieselben, die `p` im Kader traegt, s.
  // setz()-Kommentar "ACT-ABLEITUNG" oben) -- KEIN neues Persistenz-Feld, KEIN rr(). Wird
  // von stepShowcase() einmalig pro Teilnehmer aufgerufen (s. dort) und von der Sonde
  // window.__arena.showcaseActProbe() direkt.
  function actVon(u){
    const b=BAU[u.n]||BAU_STD;
    const sc={}, warum=[];
    const add=(pts,label)=>{ if(!pts)return; for(const[k,v] of Object.entries(pts))sc[k]=(sc[k]||0)+v; warum.push(label); };
    if(b.waffe)add(SHOWCASE_ACT_PUNKTE.bauWaffe[b.waffe],"Waffe: "+b.waffe);
    if(b.vollbild)add(SHOWCASE_ACT_PUNKTE.bauVollbild[b.vollbild],"Vollbild: "+b.vollbild);
    if(b.fluegel)add(SHOWCASE_ACT_PUNKTE.bauFluegel,"Flügel");
    if(b.effekt)add(SHOWCASE_ACT_PUNKTE.bauEffekt,"Effekt: "+(b.effekt.typ||"?"));
    add(SHOWCASE_ACT_PUNKTE.klasse[u.c],"Klasse: "+u.c);
    (u.sub||[]).forEach(x=>add(SHOWCASE_ACT_PUNKTE.sub[x],"Sub: "+x));
    add(SHOWCASE_ACT_PUNKTE.rasse[u.r],"Rasse: "+u.r);
    (u.tp||[]).forEach(x=>add(SHOWCASE_ACT_PUNKTE.plus[x],"Trait: "+x));
    (u.tn||[]).forEach(x=>add(SHOWCASE_ACT_PUNKTE.minus[x],"Trait: "+x));
    // ATTRIBUTE-KIPP-REGEL (Konzept 3.2, Punkt 3): das Maximum aus {charisma,power,
    // intelligence,dexterity/speed} gibt genau EINEN Punkt an Gesang/Kraftakt/Zaubershow/
    // Akrobatik -- absichtlich klein gegen die Bau-/Klassen-/Sub-Quellen, sonst wuerde die
    // Eignungsmatrix (dieselben Attribute!) den Act zu stark mitbestimmen.
    const a=u.a||{};
    const kipp=[["gesang",a.charisma||0],["kraftakt",a.power||0],["zaubershow",a.intelligence||0],
      ["akrobatik",Math.max(a.dexterity||0,a.speed||0)]];
    let kb=kipp[0]; for(const k of kipp)if(k[1]>kb[1])kb=k;
    sc[kb[0]]=(sc[kb[0]]||0)+1; warum.push("Attribut-Kipp: "+kb[0]);
    // HOECHSTE SUMME GEWINNT. GLEICHSTAND: cypherHash(u.id,11) statt u.id nackt -- u.id
    // ist ein Laufindex (0..jeSeite*2-1) und wuerde bei nackter Verwendung die Seiten
    // systematisch verzerren (Konzept 3.2, Punkt 4). Kein rr(), deterministisch, stabil
    // je Teilnehmer innerhalb desselben Spiels.
    let best=-1, gleiche=[];
    for(const A of SHOWCASE_ACTS){
      const v=sc[A.id]||0;
      if(v>best){best=v;gleiche=[A.id];}
      else if(v===best)gleiche.push(A.id);
    }
    let act=gleiche[0];
    if(gleiche.length>1){
      act=gleiche[cypherHash(u.id,11)%gleiche.length];
      warum.push("Gleichstand ("+gleiche.join("/")+") per Hash entschieden");
    }
    return {act,punkte:sc,warum};
  }

  // stepShowcase()/zeichneShowcase() -- angeschlossen ueber `art.showcase` in
  // buehnenBewegung()/zeichneBuehne() (s. dort, Praezedenzfall Tennis/Fechten).
  //
  // PR S1 (Konzept Abschnitt 3.3/5, "Buehnenbild und Rampenlicht") baut ZWEI RAENGE, wie
  // schon bei Breaking (zeichneBreaking()-Kommentar "ZWEI RAENGE STATT ZWOELF GLEICHER",
  // :16649): der AKTIVE (der Teilnehmer, dessen Durchgang gerade laeuft) steht in voller
  // Groesse im Rampenlicht; alle anderen warten backstage links/rechts, klein (0,72) und
  // hinter einer Vignette. NEU sind ausschliesslich viz*-Felder (u.vizX/u.vizY/u.vizScale)
  // -- u.summe/u.runden/u.aktuell/u.lunge/buehneAkt/buehneZeiger/done werden nirgends
  // geschrieben, rr() wird nie aufgerufen (Vertrag aus buehnenBewegung()-Kommentar, :13711).
  //
  // WER IST "DER AKTIVE"? bauBuehne() baut buehneQueue fuer Showcase je Teilnehmer
  // ZUSAMMENHAENGEND (PR S0, alle rundenN Eintraege hintereinander, s. dortiger Kommentar
  // "TALENTSHOW-AUFTRITTSREIHENFOLGE"). Der zuletzt enthuellte Eintrag (buehneQueue[
  // buehneZeiger-1]) ist deshalb ueber den GESAMTEN Auftritt (rundenN Enthuellungen a
  // rundenDauer) derselbe Teilnehmer -- eine reine, lesende Ableitung, kein neuer
  // Motorzustand. Vor der allerersten Enthuellung (buehneZeiger===0) gilt der erste
  // Eintrag der Warteschlange als aktiv (er tritt als naechstes auf).
  function showcaseAktiver(){
    if(!buehneQueue.length)return null;
    return buehneQueue[buehneZeiger>0?buehneZeiger-1:0]||null;
  }
  // ZIELPOSITION je Teilnehmer: der Aktive in die Buehnenmitte, alle anderen in eine feste
  // Backstage-Spalte ihrer Seite (links Heim, rechts Gast) -- fester Index ueber
  // TEILNEHMER.filter(...).indexOf(u), damit die Spalte nicht neu mischt, sobald jemand in
  // die Mitte wechselt (die Luecke bleibt einfach offen, wie in einem echten Backstage-
  // Bereich, in dem der aktuelle Act nicht an seinem Wartestuhl sitzt).
  function showcaseZielPos(u,aktiver){
    if(u===aktiver)return {x:W/2,y:H*0.50,scale:1};
    const g=TEILNEHMER.filter(x=>x.side===u.side);
    const n=Math.max(1,g.length), i=g.indexOf(u);
    const x=u.side===0?W*0.13:W*0.87;
    const y=H*0.20+(H*0.55)*(n>1?i/(n-1):0.5);
    return {x,y,scale:0.72};
  }
  // AKTUELLE Zeichenposition -- fallback auf die Zielposition, solange stepShowcase() noch
  // nicht ein einziges Mal gelaufen ist (derselbe Fallback-Gedanke wie orte.set() bei
  // zeichneBreaking, :16706-16708, fuer den allerersten Redraw vor dem ersten stepBuehne()).
  function showcasePosVon(u,aktiver){
    const ziel=showcaseZielPos(u,aktiver);
    return {
      x:u.vizX!=null?u.vizX:ziel.x,
      y:u.vizY!=null?u.vizY:ziel.y,
      scale:u.vizScale!=null?u.vizScale:ziel.scale
    };
  }
  // ================== SHOWCASE: DIE SECHS ACT-ZEICHENFUNKTIONEN (PR S2, Talentshow- =========
  // Konzept 17.09., Abschnitt 3.1/5) ===========================================================
  // Vertrag (Konzept Abschnitt 3.2/4.3, woertlich): jede Act-Zeichenfunktion liest NUR
  // u.runden[u.aktuell].ereignis (Erfolg/Fehlschlag), u.lunge, buehneT, u.id, u.vizAct --
  // schreibt NUR viz*-Felder. Niemals wert()/rr()/u.summe/u.runden/u.aktuell aendern. Wird
  // NUR fuer den gerade Aktiven aufgerufen (aus zeichneShowcase(), s. zeichneShowcaseAct()
  // unten), nie fuer Backstage-Wartende.
  //
  // Z-SKALIERUNG (bekannter Fallstrick, Konzept "Zwei bekannte Fallstricke"): jede neue
  // Requisite/jeder neue Versatz hier ist mit demselben Z multipliziert, das zeichneSprite()
  // selbst benutzt (groesseFaktor*hoehenKorrektur*bauSkala) -- sonst driftet sie 5-10px je
  // nach Charaktergroesse (dieselbe Lehre wie die Zeitfahr-Weste-Runde).
  const showcaseZ=(u)=>groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(BAU[u.n]||BAU_STD);
  // Fortschritt seit der zuletzt enthuellten Runde: 0 im Enthuellungs-Frame, 1 nach 0,5
  // realen Sekunden -- dieselbe u.lunge-Uhr wie Tennis-Ball/Showcase-Buzzer (kein neues Feld).
  const showcaseFortschritt=(u)=>Math.min(1,Math.max(0,1-(u.lunge||0)/0.5));
  const showcaseErgebnis=(u)=>(u.aktuell>=0&&u.runden&&u.runden[u.aktuell])?u.runden[u.aktuell]:null;

  // ---------- ZIELSCHEIBE (Schuetzenkunst-Requisite, Konzept: "3 Ringe, Stil FOLTER_GERAETE")
  // Reine Canvas-Primitive im selben "zeichne an lokalem Ursprung, Aufrufer uebernimmt
  // Translate"-Stil wie FOLTER_GERAETE oben.
  function zeichneZielscheibe(x,y,s){
    ctx.save();ctx.translate(x,y);
    const ringe=[[16,"#f2f4f7"],[10.5,"#c0392b"],[5,"#f2f4f7"]];
    for(const [r,farbe] of ringe){
      ctx.fillStyle=farbe;ctx.beginPath();ctx.arc(0,0,r*s,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle="#c0392b";ctx.beginPath();ctx.arc(0,0,2*s,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="rgba(20,16,4,.6)";ctx.lineWidth=Math.max(1,1.2*s);
    ctx.beginPath();ctx.arc(0,0,16*s,0,Math.PI*2);ctx.stroke();
    // Staender: kurzer dunkler Fuss unter der Scheibe.
    ctx.fillStyle="#3c3026";ctx.fillRect(-1.6*s,16*s,3.2*s,14*s);
    ctx.restore();
  }
  // Feste Position am Buehnenrand -- rechts neben der Mitte auf Rampenlichthoehe, unabhaengig
  // von der Seite des Performers (ein Trickschuss zielt immer auf dasselbe Ziel).
  function showcaseZielPosFix(){ return {x:W*0.86,y:H*0.42}; }

  // ---------- FELSBROCKEN (Kraftakt-Requisite, Konzept: "zwei Haelften, zerbricht bei
  // Erfolg, faellt bei 'verpatzt' ganz") ----------
  function zeichneFelsbrocken(x,y,s,fortschritt,ereignis,art){
    const erfolg=!!(ereignis&&art&&ereignis.ereignis===art.erfolgWort);
    const fail=!!(ereignis&&art&&ereignis.ereignis===art.failWort);
    ctx.save();ctx.translate(x,y);
    if(fail){
      // Verpatzt: der ganze Brocken faellt -- kippt weg und blendet aus, statt sich zu teilen.
      ctx.translate(0,fortschritt*18*s);ctx.rotate(fortschritt*0.6);
      ctx.globalAlpha=1-fortschritt*0.7;
      ctx.fillStyle="#5b5347";
      ctx.beginPath();ctx.ellipse(0,0,10*s,8*s,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#726a5c";
      ctx.beginPath();ctx.ellipse(-2*s,-2*s,4*s,3*s,0.4,0,Math.PI*2);ctx.fill();
    } else {
      // Erfolg: zwei Haelften bewegen sich mit fortschritt auseinander, bis sie sichtbar
      // zerbrechen. Vor der Enthuellung (fortschritt/ereignis noch leer) bleiben sie
      // zusammen -- ein ganzer, ungehobener Fels.
      const spalt=erfolg?fortschritt*9*s:0;
      ctx.fillStyle="#6b6255";
      ctx.beginPath();ctx.moveTo(-spalt,0);ctx.lineTo(-spalt-9*s,-2*s);ctx.lineTo(-spalt-8*s,7*s);
      ctx.lineTo(-spalt-1*s,8*s);ctx.closePath();ctx.fill();
      ctx.fillStyle="#7d7364";
      ctx.beginPath();ctx.moveTo(spalt,0);ctx.lineTo(spalt+9*s,-3*s);ctx.lineTo(spalt+8*s,7*s);
      ctx.lineTo(spalt+1*s,8*s);ctx.closePath();ctx.fill();
      if(erfolg&&fortschritt>0.15){
        ctx.strokeStyle="rgba(255,225,150,"+(0.6*(1-fortschritt)).toFixed(3)+")";
        ctx.lineWidth=Math.max(1,1.4*s);
        ctx.beginPath();ctx.moveTo(0,-1.5*s);ctx.lineTo(0,7*s);ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- 1. GESANG/REDE ----------
  function zeichneActGesang(u,x,y,Z){
    // Noten-Primitive steigen auf -- dieselbe "billige Sinusform, kein Array"-Bauart wie
    // zeichnePartikelEffekt() innerhalb zeichneSprite(), hier eigenstaendig, weil jene
    // Closure von aussen (zeichneShowcaseAct()) nicht erreichbar ist.
    for(let i=0;i<3;i++){
      const phase=buehneT*0.9+u.id*1.6+i*2.1;
      const lauf=(phase%2.4)/2.4;
      const nx=x+Math.sin(phase*1.7+i)*10*Z;
      const ny=y-40*Z-lauf*34*Z;
      const alpha=0.75*(1-lauf);
      if(alpha<=0.02)continue;
      ctx.globalAlpha=alpha;ctx.font=(9+3*Z).toFixed(1)+"px sans-serif";
      ctx.fillStyle=i%2?"#f6c750":"#ffe9a8";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(i%2?"♪":"♫",nx,ny);
    }
    ctx.globalAlpha=1;
  }

  // ---------- 2. KAMPFKUNST ----------
  function zeichneActKampfkunst(u,x,y,Z,fortschritt){
    if(!(u.lunge>0))return;
    const b=BAU[u.n]||BAU_STD;
    // Funken am Klingenweg -- entlang eines kurzen Bogens vor der Figur, waehrend des
    // Ausfallschritts (dieselbe u.lunge-Uhr wie ueberall sonst in dieser Datei), im selben
    // Radial-Funken-Stil wie der Klingenkontakt-Funke bei zeichneFechten().
    const spitze=Math.sin(fortschritt*Math.PI);
    const bx=x+22*Z*fortschritt, by=y-30*Z+8*Z*spitze;
    ctx.save();ctx.globalAlpha=(1-fortschritt)*0.9;ctx.globalCompositeOperation="lighter";
    const grad=ctx.createRadialGradient(bx,by,0,bx,by,10*Z);
    grad.addColorStop(0,"#fff6d0");grad.addColorStop(0.5,"#f2c94c");grad.addColorStop(1,"rgba(242,201,76,0)");
    ctx.fillStyle=grad;ctx.beginPath();ctx.arc(bx,by,10*Z,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#fff6d0";ctx.lineWidth=1.2;
    for(let s=0;s<4;s++){
      const ang=(s/4)*Math.PI*2+fortschritt*7;
      ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+Math.cos(ang)*6*Z,by+Math.sin(ang)*6*Z);ctx.stroke();
    }
    ctx.restore();
    // Schildschlag: ein kurzer Impact-Ring vor der Figur, nur bei b.schild.
    if(b.schild){
      ctx.save();ctx.globalAlpha=(1-fortschritt)*0.7;
      ctx.strokeStyle="#c6cfdd";ctx.lineWidth=Math.max(1,2*Z);
      ctx.beginPath();ctx.arc(x-16*Z,y-20*Z,8*Z*(0.6+fortschritt*0.6),0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
  }

  // ---------- 3. ZAUBERSHOW ----------
  // Kein eigener Aufwand mehr noetig hier -- u.vizEffekt/u.vizPose sind bereits ueber die
  // beiden geteilten Beruehrungen in zeichneSprite() sichtbar (s. dort). Eine leere Funktion
  // haelt trotzdem den SHOWCASE_ACT_ZEICHNEN-Vertrag "je Act eine Zeichenfunktion" ein und
  // ist der Ort, an dem eine spaetere Zusatzschicht ansetzen wuerde.
  function zeichneActZaubershow(){ }

  // ---------- 4. KRAFTAKT ----------
  function zeichneActKraftakt(u,x,y,Z,fortschritt,ereignis,art){
    // Felsbrocken ueber dem Kopf -- Position unabhaengig von der Stauchung (die trifft den
    // Koerper in zeichneShowcaseAct(), nicht die Requisite).
    zeichneFelsbrocken(x,y-58*Z,Z,fortschritt,ereignis,art);
    if(u.lunge>0){
      zeichneBodenstaub(x-10*Z,y+18*Z,u.id);
      zeichneBodenstaub(x+10*Z,y+18*Z,u.id+1);
    }
  }

  // ---------- 5. SCHUETZENKUNST ----------
  function zeichneActSchuetzenkunst(u,x,y,Z,fortschritt,ereignis,art){
    const ziel=showcaseZielPosFix();
    zeichneZielscheibe(ziel.x,ziel.y,1.1);
    if(!(u.lunge>0))return;
    const erfolg=!!(ereignis&&ereignis.ereignis===art.erfolgWort);
    // Flugbogen wie zeichneTennis()s Ball (u.lunge 0,5->0 als Fortschritt, Sinusbogen) --
    // bei Fehlschlag haelt der Schuss vor dem Ziel bzw. driftet daran vorbei.
    const startY=y-14*Z;
    const zielX=erfolg?ziel.x:(x+(ziel.x-x)*0.82);
    const zielY=erfolg?ziel.y:(startY+(ziel.y-startY)*0.7);
    const bx=x+(zielX-x)*fortschritt;
    const by=startY+(zielY-startY)*fortschritt-Math.sin(fortschritt*Math.PI)*16*Z;
    ctx.fillStyle="#e8e2d0";ctx.strokeStyle="#8a8578";ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(bx,by,Math.max(1.4,2*Z),0,Math.PI*2);ctx.fill();ctx.stroke();
  }

  // ---------- 6. AKROBATIK ----------
  function zeichneActAkrobatik(u,x,y,Z,fortschritt){
    if(u.vizSturz||!(u.lunge>0))return;
    // Landung mit Staub, kurz bevor der Sprungbogen (s. zeichneShowcaseAct) den Boden
    // wieder erreicht.
    if(fortschritt>0.82)zeichneBodenstaub(x,y+18*Z,u.id);
  }

  const SHOWCASE_ACT_ZEICHNEN={
    gesang:zeichneActGesang, kampfkunst:zeichneActKampfkunst, zaubershow:zeichneActZaubershow,
    kraftakt:zeichneActKraftakt, schuetzenkunst:zeichneActSchuetzenkunst, akrobatik:zeichneActAkrobatik
  };
  // TON JE ACT (PR S3, Konzept Abschnitt 5, Tabellenzeile "klinge/schuss/zauber/stampf"):
  // Ereignisnamen in TON_KATALOG.showcase, gelesen von stepShowcase() an der Enthuellungs-
  // Kante (s. dort). Gesang/Akrobatik tauchen bewusst nicht auf -- die Konzepttabelle nennt
  // nur die vier waffen-/effektnahen Acts.
  const SHOWCASE_AKTIONSTON={
    kampfkunst:"klinge", schuetzenkunst:"schuss", zaubershow:"zauber", kraftakt:"stampf"
  };

  // Choreografie + Dispatch fuer den einen aktiven Performer -- ersetzt den blossen
  // `zeichneSprite(ctx,aktiver,x,y)`-Aufruf aus PR S1. Positions-/Rotationstransforme
  // (Kraftakt-Stauchung, Akrobatik-Sprungbogen) liegen HIER statt in den einzelnen
  // Act-Funktionen, weil sie den zeichneSprite()-Aufruf selbst umschliessen muessen und
  // dadurch UNIFORM fuer LPC-Koerper UND Vollbild-/reiherMech-Kreaturen wirken (Konzept,
  // bekannter Vollbild-Fallstrick) -- eine Transformation UM den Aufruf herum trifft beide
  // Zeichenpfade gleich, ein Eingriff INNERHALB zeichneSprite() (hinter deren fruehen
  // `return;`s) nicht.
  function zeichneShowcaseAct(u,x,y,art){
    const Z=showcaseZ(u);
    const fortschritt=showcaseFortschritt(u);
    const ereignis=showcaseErgebnis(u);
    const b=BAU[u.n]||BAU_STD;
    const act=u.vizAct;
    if(act==="kraftakt"&&u.lunge>0){
      // Stauchung/Kippung um den Fusspunkt (y+19*Z, dieselbe Fusshoehe wie die
      // Schatten-Ellipse in showcasePosVon()/zeichneTennis()): beim Stampfen sackt die
      // Figur kurz zusammen (Y schrumpft, X waechst leicht) und kippt minimal nach vorn --
      // ein Wums, kein Sprung.
      const pivotY=y+19*Z;
      const wums=Math.sin(fortschritt*Math.PI);
      ctx.save();
      ctx.translate(x,pivotY);ctx.scale(1+wums*0.10,1-wums*0.14);ctx.rotate(wums*0.05);
      ctx.translate(-x,-pivotY);
      zeichneSprite(ctx,u,x,y);
      ctx.restore();
    } else if(act==="akrobatik"&&!b.fluegel&&u.lunge>0&&!u.vizSturz){
      // Sprungbogen ueber die Buehnenmitte: Hoehe aus einem Sinusbogen, EINE volle Rotation
      // (Salto) um den Koerpermittelpunkt waehrend des Bogens -- Pivot bei (angehobene
      // Fusshoehe)-14*Z, die ungefaehre Koerpermitte des 64px-Rahmens (Kopf bei y-46*Z,
      // Sohle bei y+18*Z). Fluegler (b.fluegel) schweben statt zu springen (Konzept
      // Abschnitt 3.1) -- fuer sie greift dieser Zweig nicht, sie fallen auf den normalen,
      // unrotierten Aufruf unten durch.
      const hoehe=Math.sin(fortschritt*Math.PI)*30*Z;
      const drawYA=y-hoehe, pivotYA=drawYA-14*Z;
      ctx.save();
      ctx.translate(x,pivotYA);ctx.rotate(fortschritt*Math.PI*2);ctx.translate(-x,-pivotYA);
      zeichneSprite(ctx,u,x,drawYA);
      ctx.restore();
    } else {
      zeichneSprite(ctx,u,x,y);
    }
    const fn=SHOWCASE_ACT_ZEICHNEN[act];
    if(fn)fn(u,x,y,Z,fortschritt,ereignis,art);
  }

  function stepShowcase(dt,art){
    // NAECHER(): woertlich derselbe exponentielle Anaeherungs-Stil wie stepCypher()s
    // gleichnamige Closure (:14347) -- hier auf kartesische x/y/scale statt Polarkoordinaten
    // angewandt, weil die Showcase-Buehne (Mitte vs. zwei feste Backstage-Spalten) kein
    // Ringlayout braucht.
    const NAECHER=(u,feld,ziel,tau)=>{ u[feld]+=(ziel-u[feld])*(1-Math.exp(-dt/tau)); };
    const aktiver=showcaseAktiver();
    for(const u of TEILNEHMER){
      if(u.vizAct==null){
        u.vizAct=actVon(u).act;
        // TON-MERKER (PR S3, Konzept Abschnitt 5): vizShowcaseTonAktuell haelt den zuletzt
        // VERTONTEN Durchgang fest (Vorbild: stepFechten()s vizFechtAktuell-Vergleich).
        // vizWarAktiv war waehrend S-F1 (Paket 1, 30.09.-14.10., inzwischen gestrichen, s.
        // Kommentar bei `art.showcase` in bauBuehne()) extra auf FLANKEN- statt EINWEG-Erkennung
        // umgestellt, weil ein Act unter S-F1 ZWEIMAL aktiv wurde (kurzer Casting-Durchgang,
        // spaeter die zusammenhaengende Show) und ein Einweg-Merker den Jingle beim
        // Wiedereintritt verschluckt haette. Seit S-F1 weg ist, wird jeder Act wieder genau
        // einmal aktiv (buehneQueue gruppiert seine rundenN Enthuellungen wieder zusammenhaengend,
        // wie vor S-F1, PR S0) -- die Flankenerkennung bleibt trotzdem stehen, weil sie fuer
        // diesen Einzelblock-Fall dasselbe Ergebnis liefert wie ein Einweg-Merker, nur ohne
        // Sonderfall fuer den Fall, dass ein Act doch wieder mehrfach aktiv wird.
        u.vizWarAktiv=false; u.vizShowcaseTonAktuell=-1;
        // S-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): Zaehler fuer die X-Wand dieses
        // Acts, s. Kante "frisch enthuellt" unten.
        u.vizXWand=0; u.vizXFlutSeit=null;
      }
      // ACT-UEBERSCHREIBUNGEN (PR S2, Konzept Abschnitt 4.3/5): NUR am gerade aktiven
      // Performer gesetzt, sonst immer `undefined`/`false` -- exakt der Vertrag "u.vizWaffe =
      // b.waffe NUR fuer den aktuell aktiven Teilnehmer, nur waehrend seines Auftritts".
      // Jede dieser Zeilen laeuft JEDEN Frame fuer JEDEN Teilnehmer neu -- ein Performer, der
      // gerade abgetreten ist, verliert seine Ueberschreibung im selben Frame wieder (kein
      // Nachleuchten der Requisite/Pose beim naechsten Auftritt eines anderen). Kein rr(),
      // reine Ableitung aus u.vizAct/BAU/istHeiler()/u.lunge (alles erlaubte Lesequellen).
      const istAktiv=(u===aktiver);
      // AUFTRITTS-JINGLE (TON_KATALOG.showcase.auftritt, PR S3): feuert an der STEIGENDEN
      // FLANKE "wird aktiv" (vor der allerersten Enthuellung zaehlt bereits der erste
      // Warteschlangeneintrag als aktiv, s. showcaseAktiver()-Kommentar, deshalb feuert der
      // Jingle fuer den allerersten Performer schon im allerersten stepShowcase()-Frame).
      // Feuert seit S-F1s Streichung (s. vizWarAktiv-Kommentar oben) wieder genau einmal je Act.
      if(istAktiv && !u.vizWarAktiv)sfx("showcase","auftritt");
      u.vizWarAktiv=istAktiv;
      const b=BAU[u.n]||BAU_STD;
      u.vizWaffe=(istAktiv&&(u.vizAct==="kampfkunst"||u.vizAct==="schuetzenkunst"))?b.waffe:undefined;
      // FEHLZUENDER BEI "VERPATZT" (Konzept Abschnitt 3.1: "Bei 'verpatzt' ein kurzer
      // Fehlzuender (Alpha bricht ab)"): dieselbe u.lunge-Uhr wie beim Erfolg, aber die
      // Streuung faellt STATT zu wachsen sofort wieder auf 0 -- ein kurzes Aufflackern, das
      // abbricht, statt des vollen 6->18-Ausbruchs. r0Z liest nur u.runden[u.aktuell].
      // ereignis (erlaubte Lesequelle) und schreibt ausschliesslich in dieses eine viz*-Feld.
      const zsFortschritt=Math.min(1,Math.max(0,1-(u.lunge||0)/0.5));
      const zsRunde=(istAktiv&&u.vizAct==="zaubershow"&&u.aktuell>=0)?u.runden[u.aktuell]:null;
      const zsFail=!!(zsRunde&&zsRunde.ereignis===art.failWort);
      u.vizEffekt=(istAktiv&&u.vizAct==="zaubershow")
        ? {typ:(b.effekt&&b.effekt.typ)||(istHeiler(u)?"heilig":"arkan"), pos:"koerper",
           // Erfolg/unentschieden: Streuung 6->18 waehrend lunge (Konzept Abschnitt 5,
           // PR-S2-Punkt 3) -- dieselbe u.lunge-Uhr wie der Tennis-Ball/Showcase-Buzzer (0,5
           // im Enthuellungs-Frame -> 0 nach 0,5 realen Sekunden), kein neues Feld/keine neue
           // Uhr. Fehlschlag: kurzer Flacker (6 im Enthuellungs-Frame), der binnen 0,125s
           // (Anteil 0,25 der 0,5s-Uhr) auf 0 abbricht.
           streuung:zsFail?6*Math.max(0,1-zsFortschritt*4):6+12*zsFortschritt}
        : undefined;
      u.vizPose=(istAktiv&&(u.vizAct==="gesang"||u.vizAct==="akrobatik"))?"walk"
        :(istAktiv&&u.vizAct==="zaubershow")?"shoot":undefined;
      u.vizMikro=!!(istAktiv&&u.vizAct==="gesang");
      // STURZ BEI "VERPATZT" (Akrobatik, Konzept Abschnitt 5 Punkt 6): u.vizSturz ist
      // bereits ein generisches, act-neutral gelesenes Feld (zeichneSprite() ":3543"
      // `kuerSturz=!!u.vizSturz`) -- WIEDERVERWENDET OHNE JEDEN UMBAU an zeichneSprite() (der
      // vom Konzept ausdruecklich geforderte Vorab-Check: "pruefen, ob dieser Pfad
      // act-gegated wiederverwendbar ist" -- Antwort: ja). Fenster identisch zum
      // Buzzer/Tennis-Ball-Muster: die 0,5s nach der Enthuellung (u.lunge 0,5->0), nur wenn
      // die soeben enthuellte Runde art.failWort traegt.
      const rAkt=(istAktiv&&u.vizAct==="akrobatik"&&u.aktuell>=0)?u.runden[u.aktuell]:null;
      u.vizSturz=!!(rAkt&&rAkt.ereignis===art.failWort&&u.lunge>0);
      // TON AN DER ENTHUELLUNGS-KANTE (TON_KATALOG.showcase, PR S3): u.aktuell wird
      // AUSSCHLIESSLICH von der generischen Buehnen-Enthuellung weiter oben geschrieben
      // (buehnenBewegung() laeuft in DEMSELBEN Tick DANACH, s. Aufrufstelle) -- diese
      // Funktion liest es nur, "frisch enthuellt" erkannt exakt wie stepFechten()s
      // vizFechtAktuell-Vergleich. Feuert nur fuer den Teilnehmer, dessen Durchgang
      // GERADE enthuellt wurde -- das ist immer der aktuelle `aktiver` (buehneQueue
      // dequeued genau ihn), ein zusaetzliches istAktiv-Gate ist deshalb nicht noetig.
      if(u.aktuell>=0 && u.aktuell!==u.vizShowcaseTonAktuell){
        u.vizShowcaseTonAktuell=u.aktuell;
        // ACT-AKTIONSTON, unabhaengig vom Ausgang -- woertlich das Fechten-Vorbild
        // (sfx("fechten","klingen") feuert bei stepFechten() auf BEIDEN Ausgaengen, nur
        // der zweite Ton traegt den Ausgang). Gesang/Akrobatik haben keinen Eintrag hier
        // (Konzept-Tabelle Abschnitt 5 nennt nur die vier waffen-/effektnahen Acts).
        const aktionsTon=SHOWCASE_AKTIONSTON[u.vizAct];
        if(aktionsTon)sfx("showcase",aktionsTon);
        const r=u.runden[u.aktuell];
        if(r){
          if(r.ereignis===art.erfolgWort)sfx("showcase","applaus");
          else if(r.ereignis===art.failWort){
            sfx("showcase","buzzer");
            // S-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): das n-te X DIESES Acts zuendet
            // Buzzer n dauerhaft (s. zeichneShowcase()) -- ein reiner Zaehler auf bereits
            // enthuellte Fehlschlaege, kein cypherHash mehr noetig. Beim dritten X flutet
            // die Rueckwand kurz rot (u.vizXFlutSeit, ein Frame lang gesetzt).
            // BUEHNE MEHR INHALT (29.11.): die drei X gelten je Auftrittsrunde (Reset am Rundenbeginn).
            if(bnLokal(art,u.aktuell)===0&&u.aktuell>0){ u.vizXWand=0; u.vizXFlutSeit=null; }
            u.vizXWand=(u.vizXWand||0)+1;
            if(u.vizXWand===3){ u.vizXFlutSeit=buehneT; sfx("showcase","buzzer"); }
          }
        }
        // S-B2 (Applaus-Meter, Tagesbestwert): der bisherige Bestwert VOR diesem Durchgang
        // (ohne den gerade enthuellten Wert), damit ein neuer Rekord an dieser Kante genau
        // einmal einen Gold-Blitz ausloest. Reine Ablesung ueber alle TEILNEHMER, kein rr().
        if(r){
          let bestVor=-Infinity;
          for(const x of TEILNEHMER){
            if(!x.runden)continue;
            for(let i=0;i<=x.aktuell;i++){
              if(x===u&&i===u.aktuell)continue;
              const r2=x.runden[i]; if(r2&&r2.punkte>bestVor)bestVor=r2.punkte;
            }
          }
          u.vizMeterPunkte=r.punkte; u.vizMeterSeit=buehneT;
          if(bestVor>-Infinity && r.punkte>bestVor) u.vizGoldBlitzSeit=buehneT;
        }
        // S-B4 (Urteilsmoment mit Jury-Stuehlen, Broadcast-Optik Buehne-Auftritt 27.09.,
        // Prio 2, Klasse A, Variante A/Ueberblendung wie vom Papier empfohlen): an der Kante
        // "letzter Durchgang dieses Acts gerade enthuellt" merkt sich der Act den Zeitpunkt
        // fuer die gut 1,5s lange Jury-Stuhl-Sequenz (u.vizUrteilSeit, s. zeichneShowcase())
        // und der Trommelwirbel faellt EINMAL. Laeuft als Ueberblendung, WAEHREND der
        // naechste Act ohnehin schon hereingleitet (NAECHER() oben, tau 0,45s) -- der
        // Enthuellungstakt (buehneAkt) wird NICHT angefasst, anders als Variante B im Papier.
        // BUEHNE MEHR INHALT (29.11.): das Urteil faellt am Ende JEDER Auftrittsrunde (bei einem Block = am Ende des Acts);
        // goldener Buzzer und Kategoriesieger bleiben beim letzten Durchgang (Endsumme), s. `endeAct` unten.
        const endeAct=u.aktuell+1>=art.rundenN;
        if(bnLokal(art,u.aktuell)===bnBlockN(art)-1){
          u.vizUrteilSeit=buehneT;
          sfx("showcase","trommel");
          // S-F3 (Jury-Spruch mit Standbezug, "Etiketten und Stimmen" Paket 2, 01.10.,
          // Klasse A): EIN Satz je Act, genau an dieser Kante (Act gerade fertig), ueber
          // feed() -- kein Punkt, kein Wuerfel, s. showcaseJurySpruch()-Kommentar oben.
          // `kind` (statt leer) erzwingt die "ereignis"-Ticker-Stufe (feed()s tickerZeigt()),
          // damit der Spruch nicht vom Routine-Budget verschluckt wird, waehrend `big`
          // bewusst false bleibt -- das ist Kommentar, kein Banner wie der goldene Buzzer.
          feed(u.side,showcaseJurySpruch(u,art),false,undefined,"jurystimme");
          // S-B5 (Goldener Buzzer als Bildereignis, Prio 2, Klasse A): hoechstens EINMAL je
          // Spiel (showcaseGoldVergeben, N1-Reset s. reset()), fuer den ERSTEN Act, der (a)
          // ALLE seine Durchgaenge fehlerfrei steht UND (b) mit seiner Endsumme JEDEN bereits
          // fertigen Act uebertrifft, fruehestens ab dem vierten fertig gewordenen Act --
          // woertlich die Regel aus dem Papier (Abschnitt 3.2, S-B5). Ein spaeterer Act kann
          // den Gold-Act rechnerisch noch ueberholen (die Regel bewertet nur den Stand zum
          // jeweiligen Enthuellungszeitpunkt, genau wie im Original nie vorab bekannt) --
          // KEIN Punktbonus (das waere Review S4, Klasse C), reines Bildereignis.
          if(endeAct&&!showcaseGoldVergeben){
            const fehlerfrei=(u.runden||[]).every(x=>x&&x.ereignis===art.erfolgWort);
            const vorherigeFertige=TEILNEHMER.filter(x=>x!==u&&x.runden&&(x.aktuell+1)>=x.runden.length);
            if(fehlerfrei && vorherigeFertige.length>=3){
              const bester=Math.max(0,...vorherigeFertige.map(x=>x.summe||0));
              if((u.summe||0)>bester){
                showcaseGoldVergeben=true;
                u.vizGoldBuzzer=true; u.vizGoldBuzzerSeit=buehneT;
                sfx("showcase","goldbuzzer");
                feed(u.side,"GOLDENER BUZZER — "+u.n+"!",true,undefined,"goldenerBuzzer");
              }
            }
          }
          // S-F2 (Bester Act je Kategorie, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
          // erst ab dem Act, der ALLE anderen zu fertigen macht (showcaseAlleFertig()), steht
          // der Kategoriesieger ueberhaupt fest -- ein frueherer Zeitpunkt wuerde eine noch
          // nicht enthuellte Konkurrenz uebersehen (dieselbe Spoiler-Regel wie ueberall sonst
          // in dieser Datei). Hoechstens EINMAL je Spiel (showcaseEtikettenVergeben, N1-Reset
          // s. reset()) -- eine Ticker-Zeile je Kategorie mit mindestens einem Teilnehmer, die
          // Wertungstabelle zeigt dasselbe Etikett dauerhaft (s. WERTUNG_AUFTRITT()-Spalte
          // "etikett"). Reine Anzeige: liest nur u.vizAct/u.summe, schreibt kein Punktefeld.
          if(endeAct&&!showcaseEtikettenVergeben && showcaseAlleFertig()){
            showcaseEtikettenVergeben=true;
            const sieger=showcaseKategoriesieger();
            for(const A of SHOWCASE_ACTS){
              const w=sieger[A.id];
              if(w)feed(w.side,"Bester "+A.label+": "+w.n,false,undefined,"kategoriesieg");
            }
          }
        }
      }
      const ziel=showcaseZielPos(u,aktiver);
      if(u.vizX==null){
        // Erstinitialisierung (erster stepShowcase()-Durchlauf fuer diesen Teilnehmer):
        // direkt auf die Zielposition setzen, kein Glide aus dem Nichts.
        u.vizX=ziel.x; u.vizY=ziel.y; u.vizScale=ziel.scale;
        continue;
      }
      NAECHER(u,"vizX",ziel.x,0.45);
      NAECHER(u,"vizY",ziel.y,0.45);
      NAECHER(u,"vizScale",ziel.scale,0.35);
    }
  }

  function zeichneShowcase(art){
    if(!TEILNEHMER.length)return;
    const aktiver=showcaseAktiver();
    const farbeVon=(u)=>u.side===0?css("--home"):css("--away");
    const schriftAn=(txt,x,y,farbe,groesse,gewicht)=>{
      ctx.font=(gewicht||"400")+" "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.strokeText(txt,x,y);ctx.fillStyle=farbe;ctx.fillText(txt,x,y);
    };
    // S-B2 (Applaus-Meter): EINMAL je Bild berechnet, Applaus-Ring UND Meter teilen sich
    // dieselbe Spanne.
    const spanne=showcaseDurchgangsSpanne();

    // ---------- BACKSTAGE: alle ausser dem Aktiven, klein + spaeter abgedunkelt ----------
    for(const u of TEILNEHMER){
      if(u===aktiver)continue;
      const p=showcasePosVon(u,aktiver);
      const fussY=p.y+19*p.scale;
      ctx.fillStyle=farbeVon(u);ctx.globalAlpha=0.14;
      ctx.beginPath();ctx.ellipse(p.x,fussY,11,4,0,0,6.2832);ctx.fill();
      ctx.globalAlpha=1;
      ctx.save();
      ctx.translate(p.x,fussY);ctx.scale(p.scale,p.scale);ctx.translate(-p.x,-fussY);
      zeichneSprite(ctx,u,p.x,p.y);
      ctx.restore();
    }

    // ---------- VIGNETTE: Backstage tritt zurueck, die Mitte tritt vor ----------
    // Dasselbe Mittel wie zeichneBreaking() (:16739-16743): ein einziger radialer Verlauf
    // ueber die ganze Flaeche statt eines von aussen gesetzten globalAlpha (das
    // zeichneSprite() fuer Effekt-/Partikelfiguren intern selbst wieder zurueckstellt und
    // damit ueberschreiben wuerde).
    const vig=ctx.createRadialGradient(W/2,H*0.50,H*0.16,W/2,H*0.50,W*0.62);
    vig.addColorStop(0,"rgba(6,3,10,0)");
    vig.addColorStop(0.6,"rgba(6,3,10,.40)");
    vig.addColorStop(1,"rgba(6,3,10,.74)");
    ctx.fillStyle=vig;ctx.fillRect(0,0,W,H);

    // S-B3 (Broadcast-Optik Buehne-Auftritt 27.09.): "Top 3 bisher"-Tafel oben links, im
    // Stil von zeichneEisStand() -- NACH der Vignette gezeichnet, damit sie wie ein
    // HUD-Panel lesbar bleibt statt vom Verlauf abgedunkelt zu werden. Nur FERTIGE Acts
    // (Spoiler-Regel), plus eine Zeile fuer den gerade Auftretenden mit seinem
    // hypothetischen Rang, bräche er jetzt ab.
    (function zeichneShowcaseTop3(){
      const top3=showcaseTop3();
      if(!top3.length&&!aktiver)return;
      // LESBARKEIT (Broadcast-Audit Runde 2, 30.09., Punkt 23, Abschnitt 3.5): "Jury/Top-3-
      // Tafel schwer lesbar" -- Schrift ~1px groesser je Zeile, Box entsprechend breiter/
      // hoeher, Flaeche/Rahmen kontrastreicher. Reine Groessen-/Farbwerte, keine neue
      // Zeile, keine neue Information.
      const pad=9, zeilH=17, kopfH=17;
      const rows=top3.length+(aktiver?1:0);
      const br=W*0.215, hoeh=kopfH+rows*zeilH+pad, x0=W*0.015, y0=(SEITEN_RAND_L>x0)?Math.min(H*0.55,Math.max(H*0.185,SEITEN_UNTEN_L+4)):H*0.185; // SEITENRAND (05.12.): unter den linken Kartenstapel
      const rund=(x,y,w,h,r)=>{ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r);
        ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); };
      ctx.globalAlpha=0.92; ctx.fillStyle="#1a1024"; rund(x0,y0,br,hoeh,7); ctx.fill();
      ctx.globalAlpha=1; ctx.lineWidth=1.3; ctx.strokeStyle="rgba(246,199,80,.7)"; rund(x0,y0,br,hoeh,7); ctx.stroke();
      ctx.textAlign="left"; ctx.textBaseline="middle";
      ctx.font="700 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f6c750";
      ctx.fillText("TOP 3 BISHER",x0+pad,y0+kopfH*0.6);
      let k=0;
      top3.forEach((u,i)=>{
        const y=y0+kopfH+k*zeilH+zeilH*0.5; k++;
        ctx.fillStyle=u.side===0?css("--home"):css("--away");
        ctx.fillRect(x0+pad,y-5.5,2.5,11);
        ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=i===0?"#f2d75a":"#dfe3ec";
        ctx.fillText(String(i+1)+".",x0+pad+8,y);
        const namen=u.n.split(" ")[0]||"?";
        ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f3f6fb";
        ctx.fillText(namen.length>13?namen.slice(0,12)+"…":namen,x0+pad+25,y);
        ctx.textAlign="right"; ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#eef2f8";
        ctx.fillText(String(u.summe||0),x0+br-pad,y);
        ctx.textAlign="left";
      });
      if(aktiver){
        const y=y0+kopfH+k*zeilH+zeilH*0.5;
        ctx.fillStyle=aktiver.side===0?css("--home"):css("--away");
        ctx.fillRect(x0+pad,y-5.5,2.5,11);
        ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e5c15a";
        ctx.fillText("läuft",x0+pad+8,y);
        const namen=aktiver.n.split(" ")[0]||"?";
        ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f3f6fb";
        ctx.fillText(namen.length>9?namen.slice(0,8)+"…":namen,x0+pad+37,y);
        // Hypothetischer Rang, bräche der Auftritt jetzt ab -- nur gegen bereits FERTIGE
        // Acts verglichen, kein Spoiler ueber noch kommende Acts.
        const fertige=showcaseFertige();
        const rang=1+fertige.filter(x=>x!==aktiver&&(x.summe||0)>(aktiver.summe||0)).length;
        ctx.textAlign="right"; ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
        ctx.fillText((aktiver.summe||0)+" (#"+rang+")",x0+br-pad,y);
        ctx.textAlign="left";
      }
    })();

    // ---------- DER AKTIVE: volle Groesse im Rampenlicht ----------
    if(aktiver){
      const p=showcasePosVon(aktiver,aktiver);
      const x=p.x,y=p.y,c=farbeVon(aktiver);
      const licht=ctx.createRadialGradient(x,y+8,0,x,y+8,70);
      licht.addColorStop(0,"rgba(255,232,150,.30)");
      licht.addColorStop(1,"rgba(255,232,150,0)");
      ctx.fillStyle=licht;ctx.beginPath();ctx.ellipse(x,y+8,70,48,0,0,6.2832);ctx.fill();
      // BUEHNE FUELLEN (Broadcast-Audit Runde 2, 30.09., Punkt 23, Abschnitt 3.5/5,
      // Bild 19 "winzige Figur auf dunkler Buehne"): der Aktive stand bislang in derselben
      // Groesse da wie jede Backstage-Silhouette (showcaseZielPos() gibt ihm scale:1, exakt
      // wie ein gewoehnlicher Kampf-Sprite) -- auf der leeren, dunklen Buehnenflaeche wirkte
      // das winzig. `aktivSkala` vergroessert NUR die Zeichnung (Schatten/Figur), gepivotet
      // EXAKT auf den Fusspunkt (x,y+19) -- derselbe Fuss-Offset, den auch der Schatten
      // jeder anderen Buehnenfigur benutzt (s. z.B. zeichneBuehne() oben: "ellipse(x,y+19,...)").
      // Weil Schatten UND Figur INNERHALB derselben Transformation an genau diesem Pivot
      // gezeichnet werden, bleiben die Fuesse exakt am Fleck (Pivot bewegt sich unter jeder
      // Skalierung nicht) und wachsen nur ihre Radien/die Figur selbst mit -- kein Abdriften
      // wie bei einer Naeherungsformel. Das Spotlicht (oben, y+8) bleibt bewusst unskaliert:
      // atmosphaerische Buehnenbeleuchtung, kein Teil der Figur. Name/Schild/Punkte/
      // Fortschritt unten bleiben an ihren angestammten `y`-Versaetzen (nicht mitskaliert) --
      // reiner Zeichenmassstab, liest/schreibt keinen TEILNEHMER-Zustand, rr()/wert()
      // unberuehrt.
      const aktivSkala=1.5, fussY=y+19;
      ctx.save();
      ctx.translate(x,fussY);ctx.scale(aktivSkala,aktivSkala);ctx.translate(-x,-fussY);
      ctx.fillStyle=c;ctx.globalAlpha=0.22;
      ctx.beginPath();ctx.ellipse(x,fussY,17,6,0,0,6.2832);ctx.fill();
      ctx.globalAlpha=1;
      // PR S2 (Talentshow-Konzept, Abschnitt 5): zeichneShowcaseAct() ersetzt den blossen
      // zeichneSprite()-Aufruf -- sie zeichnet die Figur selbst (ggf. mit Kraftakt-/
      // Akrobatik-Transform) UND die act-eigene Zusatzschicht (Requisite/Funken/Noten/...).
      zeichneShowcaseAct(aktiver,x,y,art);
      ctx.restore();
      const name=aktiver.n.length>13?aktiver.n.slice(0,12)+"…":aktiver.n;
      schriftAn(name,x,y+44,c,10.5,"700");

      // ACT-SCHILD (Konzept Abschnitt 5, PR S1, Punkt 3): kleines Textschild unter dem
      // Namen, zeigt SHOWCASE_ACTS[u.vizAct].label (PR S0). Nur der Aktive traegt eines --
      // die Backstage-Wartenden sind unbeschriftete Silhouetten, dasselbe Sparsamkeits-
      // Prinzip wie Rang 1 bei zeichneBreaking().
      const ACT=SHOWCASE_ACTS.find(a=>a.id===aktiver.vizAct);
      if(ACT){
        const label=ACT.label.toUpperCase();
        const schildB=label.length*6.2+16, schildX=x-schildB/2, schildY=y+52;
        ctx.fillStyle="rgba(20,12,26,.78)";ctx.fillRect(schildX,schildY,schildB,14);
        ctx.strokeStyle="rgba(246,199,80,.55)";ctx.lineWidth=1;ctx.strokeRect(schildX,schildY,schildB,14);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f6c750";
        ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillText(label,x,schildY+7.5);
      }

      schriftAn(String(aktiver.summe)+" Pkt",x,y+72,"#dfe6ef",9);
      const maxSumme=Math.max(1,...TEILNEHMER.map(u=>u.summe));
      const w=30,pr=Math.min(1,aktiver.summe/maxSumme);
      ctx.fillStyle=css("--line");ctx.fillRect(x-w/2,y+80,w,3);
      ctx.fillStyle=css("--ok");ctx.fillRect(x-w/2,y+80,w*pr,3);
      ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.textAlign="center";
      // BUEHNE MEHR INHALT (29.11.): "Runde 2 · 3/5" statt "8/15".
      ctx.fillText(bnBloecke(art)>1
        ?bnBlockWort(art)+" "+(bnBlockVon(art,aktiver.aktuell)+1)+" · "+(bnLokal(art,Math.max(0,aktiver.aktuell))+1)+"/"+bnBlockN(art)
        :(aktiver.aktuell+1)+"/"+art.rundenN,x,y+92);

      // ---------- BUZZER/APPLAUS-REAKTION (Konzept Punkt 4, erweitert S-B1/S-B2) ----------
      // u.lunge als Uhr, exakt dasselbe Muster wie der Tennis-Ball (zeichneTennis()-
      // Kommentar ":15108-15110": 0,5 im Enthuellungs-Frame -> 0 nach 0,5 realen Sekunden,
      // keine neue Uhr, kein neues Feld). Liest nur u.runden[u.aktuell]/art.erfolgWort/
      // art.failWort -- dieselben Felder, ueber die auch WERTUNG_AUFTRITT auswertet.
      if(aktiver.lunge>0 && aktiver.aktuell>=0){
        const r=aktiver.runden[aktiver.aktuell];
        const fortschritt=Math.min(1,Math.max(0,1-aktiver.lunge/0.5));
        if(r&&r.ereignis===art.erfolgWort){
          // S-B2: Applaus-Ring bekommt eine STAERKE -- Radius und Ringzahl aus demselben
          // Ausschlag wie das Applaus-Meter (spanne), statt einem einzelnen 0,5s-Ring fuer
          // jeden Erfolg gleichermassen.
          const anteil=(spanne&&spanne.max>spanne.min)
            ?Math.max(0,Math.min(1,(r.punkte-spanne.min)/(spanne.max-spanne.min))):0.5;
          const ringe=1+Math.round(anteil*2);
          for(let ri=0;ri<ringe;ri++){
            const f2=Math.min(1,fortschritt+ri*0.12);
            const ry=showcasePublikumY()-f2*H*0.30;
            ctx.save();ctx.globalAlpha=(1-f2)*0.8*(1-ri*0.15);
            ctx.strokeStyle="#f6c750";ctx.lineWidth=2;
            ctx.beginPath();ctx.arc(x,ry,10+(12+anteil*20)*f2,0,6.2832);ctx.stroke();
            ctx.restore();
          }
        }
      }
      // S-B1 (Broadcast-Optik Buehne-Auftritt 27.09.): X-WAND UND PERMANENTE BUZZER --
      // ersetzt den alten 0,5s-Zufallsblitz (cypherHash) durch einen dauerhaften Stand:
      // u.vizXWand zaehlt NUR bereits enthuellte Fehlschlaege DIESES Acts (s. stepShowcase()),
      // bleibt sichtbar bis der Act abtritt.
      const xWand=aktiver.vizXWand||0;
      for(let bi=0;bi<3;bi++){
        const bp=showcaseBuzzerPos(bi), an=bi<xWand;
        ctx.globalAlpha=an?1:0.4;
        ctx.fillStyle=an?"#ff5a4a":"#3a2a44";
        ctx.beginPath();ctx.arc(bp.x,bp.y,9,0,6.2832);ctx.fill();
        if(an){
          ctx.strokeStyle="rgba(255,255,255,.5)";ctx.lineWidth=1;ctx.stroke();
          // Grosses, duennes rotes X an der Rueckwand ueber dem Knopf (unter dem Vorhang).
          ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#ff5a4a";
          ctx.textAlign="center";ctx.textBaseline="middle";
          ctx.fillText("X",bp.x,H*0.205);
        }
        ctx.globalAlpha=1;
      }
      // Drittes X: 0,6s roter Flutstoss ueber die Rueckwand -- einmaliger Kantentreffer aus
      // vizXFlutSeit (s. stepShowcase()). Die Nummer LAEUFT WEITER (kein Abbruch, das waere
      // Klasse C, Review S4).
      if(aktiver.vizXFlutSeit!=null){
        const seitX=buehneT-aktiver.vizXFlutSeit;
        if(seitX<0.6){
          ctx.globalAlpha=(1-seitX/0.6)*0.5;
          ctx.fillStyle="#ff2d2d";
          ctx.fillRect(0,0,W,H*0.16);
          ctx.globalAlpha=1;
        }
      }
      // S-B2: APPLAUS-METER, senkrecht rechts zwischen Vorhang und Backstage-Spalte, mit
      // Tagesbestwert-Marke -- reine Anzeige aus bereits enthuellten r.punkte.
      if(spanne && spanne.max>spanne.min){
        const mx0=W*0.955, my1=H*0.80, mw=9, my0=(SEITEN_RAND_R>W-mx0)?Math.min(my1-80,Math.max(H*0.30,SEITEN_UNTEN_R+14)):H*0.30; // SEITENRAND (05.12.): Marke unter den rechten Kartenstapel
        ctx.fillStyle="rgba(16,20,28,.7)"; ctx.fillRect(mx0-mw/2,my0,mw,my1-my0);
        ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1; ctx.strokeRect(mx0-mw/2,my0,mw,my1-my0);
        let bester=null;
        for(const u2 of TEILNEHMER)if(u2.vizMeterSeit!=null&&(!bester||u2.vizMeterSeit>bester.vizMeterSeit))bester=u2;
        if(bester){
          const seitM=buehneT-bester.vizMeterSeit;
          if(seitM<1.5){
            const anteilM=Math.max(0,Math.min(1,(bester.vizMeterPunkte-spanne.min)/(spanne.max-spanne.min)));
            const fh=(my1-my0)*anteilM;
            ctx.globalAlpha=0.35+0.55*(1-seitM/1.5);
            ctx.fillStyle=bester.side===0?css("--home"):css("--away");
            ctx.fillRect(mx0-mw/2+1,my1-fh,mw-2,fh);
            ctx.globalAlpha=1;
          }
        }
        ctx.strokeStyle="#f6c750"; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(mx0-mw/2-4,my0); ctx.lineTo(mx0+mw/2+4,my0); ctx.stroke();
        ctx.font="700 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f6c750"; ctx.textAlign="center";
        ctx.fillText("TAGESBEST",mx0,my0-6);
        if(bester&&bester.vizGoldBlitzSeit!=null){
          const seitB=buehneT-bester.vizGoldBlitzSeit;
          if(seitB<0.8){
            ctx.globalAlpha=1-seitB/0.8;
            ctx.strokeStyle="#f6c750"; ctx.lineWidth=3;
            ctx.beginPath(); ctx.arc(mx0,my0,14+seitB*20,0,6.2832); ctx.stroke();
            ctx.globalAlpha=1;
          }
        }
      }
    }

    // S-B4 (Urteilsmoment mit Jury-Stuehlen, Broadcast-Optik Buehne-Auftritt 27.09., Prio 2,
    // Klasse A, Variante A/Ueberblendung): der zuletzt fertig gewordene Act traegt seinen
    // Urteilszeitpunkt in u.vizUrteilSeit (s. stepShowcase()) -- gesucht wird der JUENGSTE,
    // damit zwei schnell aufeinanderfolgende Urteile sich nicht ueberlagern. Unabhaengig von
    // `aktiver`: die Sequenz zeigt den Act, der GERADE fertig wurde, nicht den, der schon
    // hereingleitet.
    (function zeichneShowcaseUrteil(){
      let u=null;
      for(const x of TEILNEHMER)if(x.vizUrteilSeit!=null&&(!u||x.vizUrteilSeit>u.vizUrteilSeit))u=x;
      if(!u)return;
      const seit=buehneT-u.vizUrteilSeit;
      if(seit<0||seit>1.5)return;
      const alpha=seit<1.3?1:Math.max(0,1-(seit-1.3)/0.2);
      ctx.save(); ctx.globalAlpha=alpha;
      ctx.fillStyle="rgba(4,2,8,.55)"; ctx.fillRect(0,0,W,H);
      // RANG UNTER ALLEN FERTIGEN ACTS (inklusive u selbst, das ist zu diesem Zeitpunkt
      // bereits fertig) bestimmt die Stuhlzahl: oberes Drittel drei, Mitte zwei, unteres
      // Drittel einer, ganz letzter keiner -- woertlich die Regel aus dem Papier.
      const fertige=showcaseFertige();
      const n=Math.max(1,fertige.length);
      const rang=1+fertige.filter(x=>x!==u&&(x.summe||0)>(u.summe||0)).length;
      const stuehle=rang<=Math.ceil(n/3)?3:(rang<=Math.ceil(2*n/3)?2:(rang>=n?0:1));
      const anzX=W/2, anzY=H*0.32;
      for(let i=0;i<3;i++){
        const p=Math.max(0,Math.min(1,(seit-i*0.25)/0.25));
        const dreht=i<stuehle && p>0;
        const px=anzX+(i-1)*56;
        ctx.save(); ctx.translate(px,anzY);
        // HALBDREHUNG ALS UEBERGANG (0<=p<1), DANACH UNGESPIEGELT STEHEN BLEIBEN: cos(p*PI)
        // laeuft von 1 (unbewegt) nach -1 (Ruecken zur Kamera) -- bei p===1 waere die
        // Ellipse selbst zwar wieder rund (Skalierung -1 auf einer Ellipse sieht man ihr
        // nicht an), der "JA"-TEXT darin aber WUERDE gespiegelt gezeichnet, wenn die
        // Transformation ueber den fertigen Zustand hinaus stehen bliebe (nachgemessen im
        // Playwright-Bild: aus "JA" wurde ein gespiegeltes, kaum lesbares Glyph). Deshalb
        // gilt die Skalierung nur WAEHREND des Uebergangs, der fertig gedrehte Stuhl (p>=1)
        // steht wieder ungespiegelt da.
        if(dreht&&p<1)ctx.scale(Math.cos(p*Math.PI),1);
        ctx.fillStyle="#3a2a44"; ctx.beginPath(); ctx.ellipse(0,0,17,23,0,0,6.2832); ctx.fill();
        ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.lineWidth=1.4; ctx.stroke();
        if(dreht&&p>=1){
          ctx.fillStyle="#f6c750"; ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
          ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("JA",0,0);
        }
        ctx.restore();
      }
      if(seit>=0.9){
        const c=u.side===0?css("--home"):css("--away");
        ctx.textAlign="center"; ctx.textBaseline="alphabetic";
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=c;
        ctx.fillText("PLATZ "+rang+" · "+(u.summe||0)+" Pkt",W/2,anzY+58);
      }
      ctx.restore();
    })();

    // S-B5 (Goldener Buzzer als Bildereignis, Broadcast-Optik Buehne-Auftritt 27.09., Prio
    // 2, Klasse A): reines Bildereignis -- der mittlere Pult-Knopf wird gold, goldenes Licht
    // flutet die Buehne, Konfetti aus Canvas-Rechtecken mit Farbhash aus u.id (cypherHash(),
    // wie ueberall sonst in dieser Datei statt eines zweiten rr()-Zugs). Der Callout-Banner
    // laeuft bereits ueber feed(...,true) in stepShowcase(), hier nur das Buehnenbild.
    (function zeichneShowcaseGold(){
      let u=null;
      for(const x of TEILNEHMER)if(x.vizGoldBuzzerSeit!=null&&(!u||x.vizGoldBuzzerSeit>u.vizGoldBuzzerSeit))u=x;
      if(!u)return;
      const seit=buehneT-u.vizGoldBuzzerSeit;
      if(seit<0||seit>2.2)return;
      const alpha=seit<1.6?1:Math.max(0,1-(seit-1.6)/0.6);
      ctx.save();
      ctx.globalAlpha=alpha*0.5;
      const gl=ctx.createRadialGradient(W/2,H*0.4,10,W/2,H*0.4,W*0.6);
      gl.addColorStop(0,"rgba(255,215,110,.6)"); gl.addColorStop(1,"rgba(255,215,110,0)");
      ctx.fillStyle=gl; ctx.fillRect(0,0,W,H);
      ctx.globalAlpha=alpha;
      const bp=showcaseBuzzerPos(1);
      ctx.fillStyle="#f6c750"; ctx.beginPath(); ctx.arc(bp.x,bp.y,10,0,6.2832); ctx.fill();
      ctx.strokeStyle="#fff6d0"; ctx.lineWidth=1.4; ctx.stroke();
      for(let i=0;i<24;i++){
        const h=cypherHash(u.id,i);
        const cx=(h%97)/97*W, cy=((seit*(60+h%40))%H+((h>>3)%40));
        ctx.fillStyle=(h%3===0)?"#f6c750":((h%3===1)?"#ff9a3c":"#fff6d0");
        ctx.save(); ctx.translate(cx,cy); ctx.rotate(((h>>5)%628)/100);
        ctx.fillRect(-2.5,-4,5,8);
        ctx.restore();
      }
      ctx.restore();
    })();

    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      if(f._teilnehmer!=null){
        const u=TEILNEHMER.find(x=>x.id===f._teilnehmer);
        if(u){
          const p=showcasePosVon(u,aktiver);
          ctx.fillText(f.txt,p.x,p.y-30-((1-f.life)*20));
        }
      }
      ctx.globalAlpha=1;
    }
  }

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

  // ================== GEWICHTHEBEN: EIGENES BUEHNENBILD (Plan S2) ==================
  // Zwei Heber mittig, eine Hantel mit der angesagten Last, gueltig/ungueltig als Geste,
  // Duellstand gross, Gesamtlast klein, die wartenden Paare klein am Rand — genau die
  // Liste aus Plan Abschnitt 7. Kein neues Sprite-Rendering: zeichneSprite() von den
  // Auftritts-Disziplinen wird nur GROESSER und MITTIGER platziert.
  //
  // LAMPEN-GRENZE, NICHT ENTHUELLUNGS-GRENZE (Folgefund zu PR #1091, Task #35, 01.10.): die
  // hoechste Runden-Nummer, die ein Leser auf dieser Buehne ansehen darf, OHNE dem laufenden
  // Versuch vorzugreifen -- dieselbe Formel wie in hebenSichtbareSumme() (s. dort),
  // hier ausgelagert, weil bestBisher()/die Versuchstafel (zeichneHeben(), "besteIdx"-Block
  // unten) sie jetzt BEIDE brauchen, statt sie je fuer sich zu wiederholen. Waehrend
  // "antritt"/"zug" steht das Urteil des laufenden Versuchs im Motor zwar schon fest
  // (`u.runden[u.aktuell].gueltig`), ist aber erst am Uebergang zu "hoch"/"ablage" GEZEIGT
  // (Kampfrichterlampen/Versuchstafel/Team-Feier/Ticker schalten dort um, s.
  // hebenFeierAmUrteil()/hebenTickerAmUrteil()) -- bis dahin zaehlt nur der VORHERIGE Versuch.
  // Nach `done` gilt wie dort nur die Enthuellung (dann ist ohnehin alles gezeigt).
  function hebenLampenIndex(u){
    if(!u)return -1;
    const n=u.aktuell==null?-1:u.aktuell;
    return (n>=0&&!done&&(u.vizPhase==="antritt"||u.vizPhase==="zug"))?n-1:n;
  }
  // BESTES GUELTIGES GEWICHT BIS ZUR LAMPE (nicht bis zur Enthuellung): vor dem Folgefund
  // zaehlte diese Funktion `i<=u.aktuell`, also auch den gerade erst enthuellten, noch nicht
  // lampen-entschiedenen Versuch -- die Wertungstabelle (Reiss/Stoss/Zwei), die Zweikampf-
  // Zeile unter jedem Heber und die Bedarfszeile ("braucht X kg") sprangen dadurch schon
  // waehrend "antritt"/"zug" auf den neuen Wert, bis zu ANTRITT_T+ZUG_T (~2s) vor der Lampe --
  // derselbe Fehlertyp wie `u.summe` in PR #1091, hier nur eine Enthuellung statt des ganzen
  // Duells zu frueh. Alle sechs Aufrufstellen lesen ausschliesslich diese eine Funktion, kein
  // rr(), kein Schreibzugriff.
  function bestBisher(u,uebung){
    const n=hebenLampenIndex(u);
    let m=0;
    for(let i=0;i<=n;i++){const r=u.runden[i];
      if(r&&r.uebung===uebung&&r.gueltig)m=Math.max(m,r.kg);}
    return m;
  }

  // WERTUNGSTABELLE — BUEHNEN-DEFAULTS (Plan Abschnitt 3.4/4). Drei Chassis-Varianten,
  // weil sich das Bühnenbild in drei Familien teilt: Duell (Speed-Schach/I-Spy/Tennis/
  // Fechten, `duell:true`), Auftritt (Wettessen/Showcase/Eiskunstlauf/Breaking) und
  // Gewichtheben (`heben:true`, eigener Rundenrechner).
  //
  // SPOILER-REGEL (Plan 1.4), GENAU GESAGT. Jede laufende Spalte liest ausschliesslich
  // `runden[0..aktuell]`/`verlauf[aktuell]`/`bestBisher()`. Die EINE Spalte "Stand" muss
  // dagegen den Ausgang nennen — sie liest deshalb sehr wohl eine Endgroesse
  // (`verlauf[rundenN-1]` bzw. `duellGewonnen`), aber NUR hinter `z.fertig`. Die Trennung
  // haengt damit an dieser Klammer, nicht an der Datenquelle: wer hier eine Spalte
  // ergaenzt, hat `z.u` vollstaendig in der Hand — `vorteil`, `zweikampf`, `duellGewonnen`
  // und `besteReissen/Stossen` liegen alle offen — und muss den Spoiler selbst verhindern.
  // `z.fertig` kommt aus paarFertig() (s. dort) und meint BEIDE Seiten der Paarung; eine
  // Pruefung nur auf den eigenen `aktuell` verraet den Sieger einen Zug zu frueh.
  //
  // LEISTUNG WIE IM KAMPF: der Beitrag (hier: die eigene Punktsumme) gemessen gegen den
  // Anteil, den die Eignung am Feld erwarten laesst — dieselbe Idee wie leistungVon(),
  // nur ueber TEILNEHMER statt U.
  function leistungBuehne(u){
    const gesamt=TEILNEHMER.reduce((a,x)=>a+x.summe,0), gesamtEig=TEILNEHMER.reduce((a,x)=>a+(x.eig||1),0);
    if(gesamt<=0||gesamtEig<=0)return null;
    const erwartet=(u.eig||1)/gesamtEig*gesamt;
    return erwartet>0?Math.round(u.summe/erwartet*100):null;
  }

  // WANN IST EIN DUELL WIRKLICH ENTSCHIEDEN? Nicht, wenn DIESER Teilnehmer seinen letzten
  // Zug/Versuch gezeigt hat, sondern erst, wenn BEIDE ihn gezeigt haben. Die Warteschlange
  // enthuellt paarweise nacheinander (buehneQueue) — wer zuerst dran ist, waere sonst einen
  // Zug vor dem Gegner "fertig", und weil beide Seiten denselben Ausgang haben, stuende der
  // Sieger in der Tabelle, BEVOR der entscheidende letzte Zug/Versuch gelaufen ist.
  // Nachgemessen (Opus-Review 06.09., vor dieser Klammer): Gewichtheben zeigte "Niederlage"
  // bei 6 von 6 gezeigten Versuchen des einen, waehrend der andere erst 5 gezeigt hatte —
  // damit war der Gewinner des Duells eine Hebung zu frueh verraten. Speed-Schach dasselbe
  // einen Zug zu frueh. Das ist genau der Spoiler, den Plan 1.4 ausschliesst.
  function duellPartner(u){
    const schluessel=(x)=>x.duellNr!=null?"d"+x.duellNr:(x.brett!=null?"b"+x.brett:null);
    const k=schluessel(u); if(k==null)return null;
    return TEILNEHMER.find(x=>x!==u&&x.side!==u.side&&schluessel(x)===k)||null;
  }
  function paarFertig(u,art){
    if(u.aktuell+1<art.rundenN)return false;
    const g=duellPartner(u);
    return !g||g.aktuell+1>=art.rundenN;
  }

  // DUELL (Speed-Schach, I-Spy, Tennis, Fechten): Brett i ist mein Teilnehmer i gegen
  // Gegner i, wie ein Schach-Mannschaftskampf mit mehreren Brettern. SORTIERUNG NACH
  // BRETT, NICHT NACH PUNKTEN (Chris' Entscheidung, 06.09.): beide Team-Bloecke zeigen
  // so dieselbe Paarung auf einer Zeile nebeneinander.
  function WERTUNG_DUELL(art){
    const w=art.wertungTabelle||{};
    // VOKABULAR JE DUELL-ART (30.09., duellWorte()-Kommentar oben, ":14669"): ersetzt die
    // vorher hartcodierten Schach-Woerter ("Brett"/"Zug"/"Vorteil"), die auch bei Tennis
    // und Fechten in der Tabelle standen, obwohl `art.wertungTabelle` bei Fechten eine
    // FUNKTION ist (kein Objekt mit `.duellWort` o.ae.) und bei Tennis gar nicht gesetzt
    // ist -- `w.duellWort` etc. griffen dort also nie, nur der Default "Brett" kam durch.
    // `duellWorte(art)` liest stattdessen direkt `art.tennis`/`art.fechten`.
    const worte=duellWorte(art);
    const bisher=(u)=>u.runden.slice(0,Math.max(0,u.aktuell+1));
    const zeilen=()=>TEILNEHMER.map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,brett:u.brett??0,
      r:bisher(u), fertig:paarFertig(u,art)}));
    return {namen:"Teilnehmer", zeilen, sortierung:(a,b)=>a.brett-b.brett,
      spalten:[
        {id:"brett",kopf:w.duellWort||worte.brett, titel:"gegen wen", wert:z=>(w.duellWort||worte.brett).slice(0,1)+(z.brett+1)},
        {id:"zug",  kopf:worte.zug,  titel:worte.zugTitel, wert:z=>z.r.length+"/"+art.rundenN},
        {id:"pkt",  kopf:"Pkt",  top:true, titel:"eigene Punkte bisher", wert:z=>z.u.summe||null},
        {id:"stark",kopf:w.erfolgKopf||"Stark", titel:art.erfolgWort, wert:z=>z.r.filter(r=>r.ereignis===art.erfolgWort).length||null},
        {id:"fail", kopf:w.failKopf||"Fehl", titel:art.failWort, wert:z=>z.r.filter(r=>r.ereignis===art.failWort).length||null},
        {id:"best", kopf:"Best", top:true, titel:"stärkster "+worte.zug+" bisher", wert:z=>z.r.length?Math.max(...z.r.map(r=>r.punkte)):null},
        // FECHTEN ZEIGT HIER DEN TREFFERUNTERSCHIED, NICHT `verlauf` (30.09., F1-Fix
        // 26.09. fortgesetzt): genau die Tabellenzelle, die im Audit als "VORT +109 neben
        // einem verlorenen Gefecht" auffiel — der laufende Vorteil (`u.verlauf`) ist fuer
        // Fechten seit F1 eine interne Rechengroesse, keine Anzeigegroesse (s. Auftrag).
        // Schach liest unveraendert `u.verlauf`, nur das Spaltenwort wechselt.
        //
        // T-F1a -- TENNIS ZEIGT HIER JETZT DEN ECHTEN PUNKTABSTAND, NICHT MEHR `verlauf`
        // (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F1, Paket 2): dasselbe Muster wie
        // Fechtens Trefferumstellung direkt darueber -- "Punkt" hiess hier bisher woertlich
        // der Vorsprung, nur umbenannt (duellWorte()-Kommentar oben). Gezaehlt werden
        // AUSSCHLIESSLICH bereits enthuellte Runden (`z.r`, dieselbe `bisher(u)`-Historie wie
        // jede andere Spalte) -- kein Spoiler. `z.u.side` ist die absolute Seite dieses
        // Teilnehmers (0/1), `r.punktGewinner` traegt denselben Massstab (s. bauBuehne()).
        // "Stand" (Spalte darunter) bleibt bewusst unveraendert vorsprung-basiert -- der
        // Brettsieger aendert sich durch diese Spalte nicht, s. Kommentar dort/PR-Text.
        {id:"vort", kopf:worte.vort, titel:worte.vortTitel,
          wert:z=>{
            if(art.fechten){
              if(!z.r.length)return 0;
              const gegner=TEILNEHMER.find(x=>x.brett===z.u.brett&&x.side!==z.u.side);
              return (z.u.treffer||0)-(gegner?gegner.treffer||0:0);
            }
            if(art.tennis){
              if(!z.r.length)return 0;
              let eigen=0,gegn=0;
              for(const rr of z.r){
                if(rr.punktGewinner==null)continue;
                if(rr.punktGewinner===z.u.side)eigen++; else gegn++;
              }
              return eigen-gegn;
            }
            return z.r.length&&z.u.verlauf?z.u.verlauf[z.r.length-1]:0;
          },
          fmt:v=>(v>0?"+":"")+v, farbe:v=>v>0?"var(--ok)":v<0?"var(--crit)":null},
        {id:"stand",kopf:"Stand", titel:worte.brett+" entschieden (+ Sieg, = Remis, − Niederlage)",
          // AUF ZEIT ENTSCHIEDEN (Speed-Schach Stufe 1, nur mit BUEHNE_FLAGS.speedSchachUhr):
          // `u.zeitSieg` schlaegt den Vorteil, ⌛ macht den Grund lesbar (Konzept 3.2: "die
          // Wertungstabelle bekommt in ‚Stand' ein ⌛ neben + / −"). Ohne Flag nie gesetzt.
          //
          // S-F1 (nur Schach): `u.schachRemis` schlaegt den Vorteil VOR der normalen
          // Vorzeichenpruefung -- ein durch die Mannschaftstaktik erzwungenes Remis zeigt "="
          // auch dann, wenn `verlauf[rundenN-1]` selbst nicht exakt 0 ist (Vorteil/Verlauf
          // bleiben unangetastet, s. stepBuehne()-Kommentar). Reihenfolge wie bisher sonst
          // unveraendert: zuerst Zeit, dann Remis, zuletzt der rohe Vorzeichenfall.
          // EIN MASS (0b): Tennis liest den Platz-Ausgang aus dem sichtbaren Punktestand (duellBrettPunkte), nicht `verlauf`.
          wert:z=>!z.fertig?"…":((art.tennis&&einMassNeu())||(art.schach&&z.u.partien))?(()=>{const p=duellBrettPunkte(art,z.u);
              // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- "+ 2½:½".
              const m=z.u.partien?" "+fmtBrettpunkte(z.u.matchPunkte??0)+":"+fmtBrettpunkte(bnBloecke(art)-(z.u.matchPunkte??0)):"";
              return (p>0.5?"+":p<0.5?"−":"=")+m;})()
            :(z.u.zeitSieg!=null?(z.u.zeitSieg?"+⌛":"−⌛")
            :(art.schach&&z.u.schachRemis)?"="
            :((z.u.verlauf||[])[art.rundenN-1]>0?"+":(z.u.verlauf||[])[art.rundenN-1]<0?"−":"=")),
          farbe:v=>v[0]==="+"?"var(--ok)":v[0]==="−"?"var(--crit)":null},
        {id:"leist",kopf:"Leist", titel:"Beitrag gegen Erwartung", wert:z=>leistungBuehne(z.u), fmt:v=>v+" %",
          farbe:v=>v>=140?"var(--ok)":v<=60?"var(--crit)":null},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:w.fuss||worte.fuss};
  }

  // AUFTRITT (Wettessen, Showcase, Eiskunstlauf, Breaking): kein Duell, jeder Teilnehmer
  // steht fuer sich; sortiert nach Gesamtpunkten wie bisher der Buehnenbalken.
  function WERTUNG_AUFTRITT(art){
    const w=art.wertungTabelle||{};
    const bisher=(u)=>u.runden.slice(0,Math.max(0,u.aktuell+1));
    // GAUNTLET (22.09.): `raus` faerbt die Tabellenzeile (renderWertungTabelle()s
    // ".raus"-Klasse, bisher von keiner WERTUNG_AUFTRITT-Disziplin genutzt) -- reveal-
    // gegated ueber dieselbe `r`-Historie wie die vier Gauntlet-Spalten oben, kein Spoiler.
    const zeilen=()=>TEILNEHMER.map(u=>{
      const r=bisher(u);
      return {n:u.n,side:u.side,raus:!!(art.gauntlet&&r.length&&r[r.length-1].hpNach<=0),eig:u.eig,u,r};
    });
    return {namen:"Teilnehmer", zeilen, sortierung:(a,b)=>b.u.summe-a.u.summe,
      spalten:[
        // GAUNTLET (Breaking, 22.09.): "X/art.rundenN" ergibt hier keinen Sinn mehr -- ein
        // Ueberlebender sammelt ueber mehrere Duelle hinweg beliebig viele eigene Zuege (s.
        // BUEHNE_ART.breaking.gauntlet-Kommentar), art.rundenN ist nur noch der Startwert der
        // Folterbank-Eskalation. Die rohe Anzahl ohne Nenner ist hier ehrlicher.
        {id:"dg",   kopf:"Dg",   titel:"eigene Züge bisher",
          wert:z=>art.gauntlet?String(z.r.length):z.r.length+"/"+art.rundenN},
        {id:"pkt",  kopf:"Pkt",  top:true, titel:"Punkte gesamt", wert:z=>z.u.summe||null},
        // WUERSTCHEN (S2, Coney-Island-Tafel, 23.09., docs/design/wettessen-format-opus-
        // gegencheck-23-09.md Abschnitt 5): dieselbe reine Anzeige-Skala wie im Buehnenbild
        // (wettessenWuerstchen()/wettessenWuerstchenText(), s. dort) -- NUR bei Wettessen.
        // "Pkt" bleibt die Spalte, an der sich die Rangtreue misst; diese Spalte ist reine
        // Zierde wie die I-Spy-Spalten direkt unten.
        // W-F2: Kopf/Titel kommen aus dem Gericht des Tages (wettessenMenuWahl) statt des
        // fest einprogrammierten "Wü"/"Würstchen" -- WERTUNG_AUFTRITT(art) wird je Bild neu
        // aufgerufen, liest also immer den aktuellen Stand.
        ...(art.wettessen?[
          {id:"wuerstchen",kopf:wettessenMenuWahl.einheit,
            titel:wettessenMenuWahl.n+" (Anzeige-Skala aus „Pkt“, s. Fußnote)",
            wert:z=>z.u.summe?wettessenWuerstchenText(wettessenWuerstchen(z.u.summe)):null}
        ]:[]),
        // S-F2 (Bester Act je Kategorie, "Etiketten und Stimmen" Paket 2, 01.10., Klasse A):
        // dieselbe Tabellenspiegelung der Ticker-Zeile (s. stepShowcase()-Kommentar
        // "showcaseEtikettenVergeben") -- reine Anzeige, steht erst, sobald alle Acts fertig
        // sind (showcaseAlleFertig(), dieselbe Spoiler-Regel wie "funde"/"reak" bei I-Spy
        // unten). `art.showcase` ist der einzige Nutzer dieser Spalte.
        ...(art.showcase?[
          {id:"etikett",kopf:"Etikett", titel:"Bester Act seiner Kategorie (steht erst, wenn alle Acts fertig sind)",
            wert:z=>{
              if(!showcaseAlleFertig())return null;
              const sieger=showcaseKategoriesieger();
              if(sieger[z.u.vizAct]!==z.u)return null;
              const ACT=SHOWCASE_ACTS.find(a=>a.id===z.u.vizAct);
              return "🏆 "+(ACT?ACT.label:z.u.vizAct);
            }}
        ]:[]),
        // GAUNTLET-SPALTEN: HP/Kampf/Gegner/Status machen die Kette auch in der Tabelle
        // nachvollziehbar, nicht nur im Ticker/Buehnenbild -- dieselbe "Praesentation
        // nachvollziehbar" Vorgabe. `art.gauntlet` ist der einzige aktuelle Nutzer, exakt
        // das art.schatzsuche-Gate-Muster direkt unten. KEIN SPOILER: alle vier lesen
        // ausschliesslich `z.r` (die bereits enthuellte Runden-Historie dieses Teilnehmers,
        // s. `bisher()` oben) statt der rohen `u.bout`/`u.gegnerN`/`u.raus`-Felder, die am
        // Ende des ganzen Baus schon den FERTIGEN Ausgang tragen -- exakt dasselbe Prinzip
        // wie WERTUNG_HEBEN() mit `bestBisher()`/`paarFertig()` direkt unten.
        ...(art.gauntlet?[
          {id:"hp",   kopf:"HP",   titel:"aktueller HP-Stand (0 = ausgeschieden)",
            wert:z=>Math.max(0,gauntletHpJetzt(z.u)), fmt:v=>ttBauteAktiv?String(v):v+"/"+gauntletHpMax(),
            farbe:v=>v<=0?"var(--crit)":null},
          {id:"kampf",kopf:ttBauteAktiv?"Gang":"Kampf", titel:ttBauteAktiv?"laufende Gang-Nummer":"laufende Kampf-Nummer in der Kette",
            wert:z=>z.r.length?z.r[z.r.length-1].bout:null},
          {id:"gauntlet-gegner",kopf:"Gegner", titel:"aktueller/letzter Gegner in der Kette",
            wert:z=>z.r.length?z.r[z.r.length-1].gegnerN:null},
          {id:"status",kopf:"Status", titel:"noch im Ring oder schon ausgeschieden?",
            wert:z=>z.r.length&&z.r[z.r.length-1].hpNach<=0?"raus":(ttBauteAktiv&&ttGezeigt&&!ttAktive().includes(z.u)?"Bank":"im Ring"),
            farbe:v=>v==="raus"?"var(--crit)":"var(--ok)"}
        ]:[]),
        {id:"schnitt",kopf:"Ø", top:true, titel:"Punkte je Durchgang", wert:z=>z.r.length?Math.round(z.r.reduce((a,r)=>a+r.punkte,0)/z.r.length):null},
        {id:"best", kopf:"Best", top:true, titel:"bester Durchgang", wert:z=>z.r.length?Math.max(...z.r.map(r=>r.punkte)):null},
        {id:"letzt",kopf:"Letzt", titel:"letzter Durchgang", wert:z=>z.r.length?z.r[z.r.length-1].punkte:null},
        {id:"fail", kopf:w.failKopf||"Fehl", titel:art.failWort, wert:z=>z.r.filter(r=>r.ereignis===art.failWort).length||null},
        {id:"serie",kopf:"Serie", titel:"Durchgänge ohne "+(w.failKopf||"Fehler")+" in Folge",
          wert:z=>{let s=0; for(let i=z.r.length-1;i>=0;i--){ if(z.r[i].ereignis===art.failWort)break; s++; } return s||null;}},
        {id:"abfall",kopf:"Abfall", titel:"späte gegen frühe Hälfte — wer hinten raus einbricht, steht im Minus",
          wert:z=>{const n=z.r.length; if(n<4)return null; const halb=Math.floor(n/2);
            const avg=(a)=>a.reduce((s,r)=>s+r.punkte,0)/a.length;
            return Math.round(avg(z.r.slice(halb))-avg(z.r.slice(0,halb)));},
          fmt:v=>(v>0?"+":"")+v, farbe:v=>v<0?"var(--crit)":v>0?"var(--ok)":null},
        // I-SPY-SPALTEN (PR 4, Politur): u.funde/u.reaktionen sind PR-1/2-Anzeigefelder,
        // rein additiv (nie in u.summe/wert() eingeflossen, s. Kommentar bei ihrer
        // Befuellung, ":14629"/":14634" ff.) — hier nur die TABELLEN-DARSTELLUNG dazu, exakt
        // das art.schatzsuche-Gate, mit dem auch der Feed-Zweig in stepBuehne() arbeitet.
        // `art.schatzsuche` ist der einzige aktuelle Nutzer dieser beiden Spalten;
        // Wettessen/Showcase/Eiskunstlauf/Breaking (die anderen vier WERTUNG_AUFTRITT-
        // Disziplinen) fuehren u.funde/u.reaktionen nicht und sehen die Spalten deshalb nie.
        ...(art.schatzsuche?[
          {id:"funde",kopf:"Funde", titel:"geknackte Fundorte nach Stufe: Notiz/Akte/Tresor (1/2/3)",
            wert:z=>{const f=z.u.funde; if(!f)return null;
              const s1=f[1]||0,s2=f[2]||0,s3=f[3]||0; return (s1+s2+s3)?s1+"/"+s2+"/"+s3:null;}},
          {id:"reak", kopf:"Reak", titel:"wie oft er als Läufer zu einem sichtbaren fremden Fund geschickt wurde (R-2)",
            wert:z=>z.u.reaktionen||null}
        ]:[]),
        {id:"leist",kopf:"Leist", titel:"Beitrag gegen Erwartung", wert:z=>leistungBuehne(z.u), fmt:v=>v+" %",
          farbe:v=>v>=140?"var(--ok)":v<=60?"var(--crit)":null},
        {id:"eig",  kopf:"Eig",  wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:w.fuss||""};
  }

  // GEWICHTHEBEN (`heben:true`): eigener Rundenrechner (baueHebenDuelle), eigene Felder
  // (rolle/duellNr/besteReissen.../zweikampf/duellGewonnen — die vier letzten sind
  // Endgroessen und daher SPOILER, s.o. — bestBisher() liest stattdessen nur die bisher
  // enthuellten Versuche). Chris' Entscheidung (Rueckfrage, 06.09.): "Last" zeigt die
  // zuletzt gehobene Last, NICHT die angesagte naechste (die im Motor ohnehin Teil der
  // vorberechneten Runden ist).
  function WERTUNG_HEBEN(art){
    const w=art.wertungTabelle||{};
    // `hebenDuellEntschieden(u,true)` STATT des generischen `paarFertig()` (Folgefund zu
    // PR #1091, Task #35, 01.10.): `paarFertig()` synchronisiert nur die ENTHUELLUNG beider
    // Duellanten (06.09.-Fund, s. Kommentar dort) -- fuer Heben kam seitdem mit
    // hebenFeierAmUrteil()/der Lampen-Moment-Regel (30.09./01.10.) eine STRENGERE Grenze
    // dazu: das Urteil des jeweils letzten Versuchs muss nicht nur enthuellt, sondern
    // LAMPEN-GEZEIGT sein (vizPhase nicht mehr antritt/zug). Mit `paarFertig()` sprang die
    // "Stand"-Spalte (Sieg/Niederlage, liest `u.duellGewonnen` -- genau wie `u.summe` schon ab
    // baueHebenDuelle() der FERTIGE Ausgang) auf den Endstand, sobald beide Heber ihren
    // sechsten Versuch enthuellt hatten, bis zu ANTRITT_T+ZUG_T (~2s) bevor die letzte Lampe
    // tatsaechlich zeigt, wer gewonnen hat -- derselbe Fehlertyp wie `u.summe` in PR #1091,
    // hier aber mit dem Spielausgang selbst statt nur einer Zwischensumme. `#score` (HUD) und
    // hebenFeierAmUrteil() nutzen `hebenDuellEntschieden(u,true)` schon dafuer; diese Tabelle
    // jetzt auch.
    const zeilen=()=>TEILNEHMER.map(u=>({n:u.n,side:u.side,raus:false,eig:u.eig,u,
      fertig:hebenDuellEntschieden(u,true)}));
    return {namen:"Heber", zeilen, sortierung:(a,b)=>(a.u.duellNr??0)-(b.u.duellNr??0)||a.u.side-b.u.side,
      spalten:[
        {id:"duell",kopf:"Duell", titel:"Duell-Nummer, gegen wen", wert:z=>z.u.duellNr!=null?"D"+(z.u.duellNr+1):null},
        {id:"rolle",kopf:"Rolle", titel:"Versuchsstrategie", wert:z=>z.u.rolle||null},
        {id:"reiss",kopf:"Reiß", top:true, titel:"bestes gültiges Reißen bisher",
          wert:z=>{const kg=bestBisher(z.u,"reissen"); return kg?sinclairAnzeige(kg,z.u.groesse):null;}},
        {id:"stoss",kopf:"Stoß", top:true, titel:"bestes gültiges Stoßen bisher",
          wert:z=>{const kg=bestBisher(z.u,"stossen"); return kg?sinclairAnzeige(kg,z.u.groesse):null;}},
        // LAMPEN-GEGATET, NICHT ENTHUELLUNGS-GEGATET (Folgefund zu PR #1091, Task #35,
        // 01.10.): beide Spalten lasen vorher `z.u.aktuell` direkt -- "Vers" zaehlte den
        // gerade erst enthuellten, noch nicht lampen-entschiedenen Versuch schon im Nenner
        // UND im Zaehler mit ("2/3" sprang auf "3/3", noch bevor die Lampe zeigte, ob er
        // gueltig war), "Last" zeigte dessen `r.gueltig` genauso frueh (eine Zahl = Erfolg,
        // leer = Fehlversuch). `hebenLampenIndex()` ist dieselbe Grenze wie bei bestBisher().
        {id:"vers", kopf:"Vers", titel:"gültige Versuche von den bisher gezeigten",
          wert:z=>{const bis=z.u.runden.slice(0,hebenLampenIndex(z.u)+1); return bis.length?bis.filter(r=>r.gueltig).length+"/"+bis.length:null;}},
        {id:"zwei", kopf:"Zwei", top:true, titel:"Zweikampf bisher (Reißen + Stoßen)",
          wert:z=>{const st=bestBisher(z.u,"stossen"); if(!st)return null; return sinclairAnzeige(bestBisher(z.u,"reissen")+st,z.u.groesse);}},
        {id:"last", kopf:"Last", titel:"zuletzt gehobene Last (nicht die angesagte nächste)",
          wert:z=>{const n=hebenLampenIndex(z.u); const r=n>=0?z.u.runden[n]:null; return r&&r.gueltig?sinclairAnzeige(r.kg,z.u.groesse):null;}},
        {id:"stand",kopf:"Stand", titel:"Duell entschieden?", wert:z=>!z.fertig?"…":(z.u.duellGewonnen?"Sieg":"Niederlage"),
          farbe:v=>v==="Sieg"?"var(--ok)":v==="Niederlage"?"var(--crit)":null},
        {id:"eig",  kopf:"Eig", wert:z=>z.eig?Math.round(z.eig):null}],
      fuss:w.fuss||"„Last\" ist die zuletzt gehobene Last (Sinclair-normiert), nicht die angesagte nächste. „Vers\" zählt gültige Versuche von den bisher gezeigten. „Stand\" wird erst am Ende des Duells entschieden."};
  }

  // Phase der Hantel an der Hand (s. HEBEN_PHASEN/zeichneHantel oben), aus buehneAkt/
  // art.rundenDauer — DERSELBEN Zahl, mit der die alte freistehende Hantel schon
  // animierte. Hierher verschoben (statt lokal in zeichneHeben), weil zeichneSprite()
  // diese Phase auch fuer den WARTENDEN Gegner braucht (s. Aufrufstelle bei HEBEN_HAND).
  // Kein zweiter Zeitgeber, keine Formel — reine Ableitung aus vorhandenem Zustand, ruft
  // niemals rr() auf und schreibt nichts auf u/TEILNEHMER.
  function hebePhase(u){
    const zug=letzterHebenZug;
    if(!zug||zug.u!==u)return "boden"; // wartender Gegner haelt die Stange am Boden
    const art=BB();
    const fortschritt=Math.max(0,Math.min(1,1-buehneAkt/(art.rundenDauer||1)));
    if(fortschritt<0.12)return "boden";
    if(fortschritt<0.35)return "zug";
    if(zug.r.gueltig)return "hoch";
    return fortschritt<0.55?"abwurf":"boden";
  }
  // DIE ZWEI PODESTPLAETZE, als Anteil der Buehnenbreite (13.09.). Vorher standen die zwei
  // Zahlen 0.30/0.70 an ZWEI Stellen woertlich im Code (hier im forEach der beiden Heber und
  // unten bei `bx` fuer die Textkarte) — eine Konstante, damit sie nicht auseinanderlaufen
  // koennen und der Wert genau einmal begruendet dasteht.
  //
  // 0.38/0.62 statt 0.30/0.70 (Chris, 13.09.: "momentan stehen die 2 spieler unnoetig weit
  // am rand statt zentraler im vergleich in der mitte"). Auf der 1240px-Buehne ruecken die
  // Saeulen damit von 372/868 auf 471/769, der Abstand der beiden Mittelachsen schrumpft von
  // 496 auf 298px. Naeher geht es NICHT beliebig, und die Schranke ist nachgerechnet, nicht
  // geraten: die Hantel ist im Profil 34*Z lang, mit der aeussersten Scheibe reicht sie bis
  // ~54*Z von der Mittelachse. Die groesste Figur im Beispielkader zeichnet mit Z~1.71
  // (Krag'Zul, per scripts/messe-heben-geometrie.mjs), macht ~92px Halbbreite je Seite — bei
  // 0.38/0.62 bleiben zwischen den beiden Stangenenden (563 und 677) noch 114px Luft. Bei
  // 0.42/0.58 (Abstand 198px) waeren es nur noch 14px, zwei grosse Heber wuerden ihre
  // Scheiben kreuzen. Die Namens-/Zweikampfzeilen darunter sind schmaler als die Hantel
  // (16 Zeichen bei 11px sind deutlich schmaler als die Hantel-Halbbreite, unabhaengig
  // von der genauen Schrift, s. font-vereinheitlichung-raniraseason-30-09) und deshalb
  // nicht die bindende Schranke.
  const HEBEN_SPALTE=[0.38,0.62];
  function zeichneHeben(art){
    if(!TEILNEHMER.length)return;
    const gesamtDuelle=Math.max(1,...TEILNEHMER.map(u=>(u.duellNr??0)+1));
    // Aktives Duell: das des zuletzt enthuellten Zugs. Vor dem allerersten Zug (noch
    // nichts in letzterHebenZug) ist es das erste Duell — dieselbe Regel, mit der die
    // Warteschlange startet.
    const aktivNr=letzterHebenZug?(letzterHebenZug.u.duellNr??0):0;
    const a=TEILNEHMER.find(u=>u.side===0&&u.duellNr===aktivNr);
    const b=TEILNEHMER.find(u=>u.side===1&&u.duellNr===aktivNr);
    if(!a||!b)return;

    // GROSSE DUELLSTAND-ZEILE ENTFERNT (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6):
    // stand bei H*0.10 -- genau dort, wo der HTML-Score-Bug (.bbug, top:8px) ohnehin schon
    // dieselbe Zahl zeigt ("dieselbe Zahl wie im DOM-Score (#score)", s. Kommentar, der hier
    // stand). Zwei uebereinanderliegende Ebenen mit identischem Inhalt sind keine zweite
    // Information, nur eine Kollision (Bild 04, "gewichtheben bug ueber canvas stand") --
    // der Bug bleibt die einzige Instanz dieser Zahl, die Buehne zeigt darunter nur noch die
    // Duell-/Rollen-Zeile, die der Bug NICHT tragen kann.
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
    ctx.fillText("Duell "+(aktivNr+1)+" von "+gesamtDuelle+" · "+(a.rolle||"Heber"),W/2,H*0.155);
    // Fuer die "Zuletzt"-Zeile weiter unten (Paket B, B1): wird erst gesetzt, NACHDEM die
    // Bedarfszeile entschieden hat, ob sie selbst an derselben Stelle zeichnet.
    let bedarfGezeigt=false;

    // TEAM-PUBLIKUM (Konzept team-publikum-feiermomente 3.1): die zehn Heber, die gerade NICHT
    // auf der Plattform stehen, sitzen als Teambank links (Heim) bzw. rechts (Gast) neben der
    // Plattform und feiern mit (teamFeierHaltung(), Ausloeser hebenFeierAmUrteil() in
    // stepHeben()). Vor den beiden aktiven Hebern gezeichnet. KLATSCHEN beim Antritt des
    // eigenen Hebers: dieselbe Wippe wie die Publikumssilhouetten in bodenHeben()
    // (klatschWippe), nur auf die Bank der Seite von letzterHebenZug.u -- damit bewegt sich bei
    // JEDEM der 72 Versuche etwas Menschliches im Bild. Reine Anzeige, liest nur
    // TEILNEHMER/letzterHebenZug/buehneT.
    teamFeierFarbenLesen();
    {
      const klatschSeite=(letzterHebenZug&&letzterHebenZug.u.vizPhase==="antritt")?letzterHebenZug.u.side:null;
      const klatsch=klatschSeite!=null?-Math.abs(Math.sin(buehneT*2*Math.PI*4.2))*2.2:0;
      [0,1].forEach(s=>{
        // nach duellNr, symmetrisch: das fruehere Duell steht jeweils naeher an der Plattform
        const bank=TEILNEHMER.filter(u=>u.side===s&&u.duellNr!==aktivNr)
          .sort((p,q)=>(s===0?-1:1)*((p.duellNr??0)-(q.duellNr??0)));
        zeichneTeambank(bank,s,hebenBankRect(s),HEBEN_BANK_SKALA,s===klatschSeite?klatsch:0);
      });
    }

    // VERSUCHSUHR AUSGELAGERT (Broadcast-Sendungsrhythmus Paket B, B1, 06.10.): stand hier
    // bisher zentriert bei H*0.27 -- GENAU in der Zone, in der auch #bbugcallout erscheint
    // (s. Kommentar bei kuerBahn() weiter oben: der HTML-Banner kann je nach Fensterbreite
    // deutlich in die Leinwand hineinreichen), die Fuellgrafik verschwand also bei jedem
    // Highlight-Banner. Die Uhr lebt jetzt in der Anzeigetafel oben rechts (bodenHeben(),
    // VERSUCHSUHR-Kommentar dort) -- derselbe Rest/Fortschritt, nur ein kollisionsfreier Ort.
    // Die "Zuletzt"-Zeile bleibt auf der Buehne, zieht aber direkt unter die Duell-
    // Kopfzeile (s. unten, nach der Bedarfszeile) -- ebenfalls aus derselben Bannerzone
    // heraus.

    // BEDARFSZEILE (H2.1, Broadcast-Optik-Recherche 27.09., Klasse A): "braucht X kg fuer
    // den Duellsieg" bzw. "fuehrt, Gegner braucht Y" — die eine Zahl, die laut Recherche
    // (Abschnitt 2.1) "aus einem Versuch ein Finale macht". Nur im Stossen, und nur sobald
    // der Gegner seinen letzten Versuch gemacht hat ODER der aktive Heber selbst im dritten
    // Versuch steht (Doku H2.1). Reine Ableitung aus bereits LAMPEN-ENTSCHIEDENEN Bestwerten
    // (bestBisher(), seit dem Folgefund zu PR #1091 auf die Lampen- statt die Enthuellungs-
    // Grenze gegated, dieselbe Spoiler-Grenze wie ueberall sonst auf dieser Buehne) — nichts
    // Neues wird geschrieben, nur gelesen und gezeichnet.
    //
    // EINHEIT (H2.1-Warnung im Dokument woertlich): gerechnet wird in RAW kg, GENAU der
    // Einheit, in der baueHebenDuelle() ueber a.zweikampf/b.zweikampf entscheidet — NICHT
    // Sinclair-normiert, obwohl Sinclair ueberall sonst auf dieser Buehne angezeigt wird.
    // Angezeigt wird das Ergebnis trotzdem ueber sinclairAnzeige(), wie jede andere Zahl
    // hier — der Umrechnungsfaktor ist je Heber konstant (haengt nur an dessen `groesse`),
    // die Umrechnung aendert also nichts an der WER-braucht-WAS-Aussage, nur an der
    // Masseinheit, in der sie auf dem Bildschirm steht.
    //
    // Ausgelassen, wenn gerade der KUEHNER-VERSUCH-Badge (kuehnZeileY unten) an derselben
    // Bildstelle steht: beide Einblendungen erzaehlen in der Praxis fast immer denselben
    // Moment (die Aufholjagd im dritten Stossversuch), zwei Ueberschriften uebereinander
    // waeren doppelt gemoppelt.
    if(letzterHebenZug && !(letzterHebenZug.r&&letzterHebenZug.r.kuehn)){
      const zu=letzterHebenZug.u, zr=letzterHebenZug.r;
      if(zr && zr.uebung==="stossen" && zu.duellNr===aktivNr){
        const gegner=zu===a?b:a;
        const gegnerFertig=gegner.aktuell>=2*hebenVersucheAnzahl()-1; // alle Versuche enthuellt (sechs, in der Regel "kurz" vier)
        if(gegnerFertig||zr.versuch===hebenVersucheAnzahl()){
          const eigenReissen=bestBisher(zu,"reissen"), eigenStossen=bestBisher(zu,"stossen");
          const gegnerReissen=bestBisher(gegner,"reissen"), gegnerStossen=bestBisher(gegner,"stossen");
          // Nullwertung auf einer Seite: der Zweikampf ist fuer sie schon entschieden (s.
          // baueHebenDuelle-Kommentar "wer im Reissen genullt hat, steht bei 0") — die
          // Bedarfszeile wuerde sonst eine Zahl behaupten, die der Motor gar nicht mehr
          // werten kann.
          if(eigenReissen>0 && gegnerReissen>0){
            const eigenZw=eigenReissen+eigenStossen, gegnerZw=gegnerReissen+gegnerStossen;
            const txt=(eigenZw>gegnerZw)
              ? zu.n.split(" ")[0]+" führt, "+gegner.n.split(" ")[0]+" braucht "
                +sinclairAnzeige(Math.round(eigenZw-gegnerReissen)+1,gegner.groesse)+" kg"
              : zu.n.split(" ")[0]+" braucht "
                +sinclairAnzeige(Math.round(gegnerZw-eigenReissen)+1,zu.groesse)
                +" kg für den Duellsieg";
            ctx.font="700 10.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
            ctx.lineWidth=2.5;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
            ctx.strokeText(txt,W/2,H*0.183);
            ctx.fillStyle="#d6ac36";
            ctx.fillText(txt,W/2,H*0.183);
            bedarfGezeigt=true;
          }
        }
      }
    }

    // ZULETZT-ZEILE (Broadcast-Sendungsrhythmus Paket B, B1, 06.10.): unter die Duell-
    // Kopfzeile verschoben (vorher Teil der jetzt in die Anzeigetafel ausgelagerten
    // Versuchsuhr, s. Kommentar oben), damit sie nicht mehr in der Bannerzone (H*0.27)
    // steht. Ausgelassen, wenn an derselben Stelle schon die Bedarfszeile direkt darueber
    // (`bedarfGezeigt`, H*0.183) oder — bei kuehnem Versuch — der Kuehn-Badge (kuehnZeileY
    // weiter unten, H*0.20) steht: dieselbe "keine zwei Ueberschriften uebereinander"-Regel,
    // die die Bedarfszeile bereits gegenueber dem Kuehn-Badge befolgt (s. deren Kommentar).
    // LAMPEN-GEGATET (liest letzterHebenLampenZug, nur in hebenTickerAmUrteil() gesetzt,
    // s. dort) — unveraendert aus der alten Zeile uebernommen, nur der Ort ist neu.
    if(letzterHebenLampenZug&&letzterHebenLampenZug.r&&!bedarfGezeigt
       &&!(letzterHebenZug&&letzterHebenZug.r&&letzterHebenZug.r.kuehn)){
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.fillText("Zuletzt: "+letzterHebenLampenZug.u.n.split(" ")[0]+" — "+letzterHebenLampenZug.r.ereignis,
        W/2,H*0.155+13);
    }

    // ZWEI HEBER MITTIG, Kopf an Kopf statt in Reihen uebereinander — das Bild, das
    // Chris beschrieben hat ("immer 2 gleichzeitig").
    const y=H*0.46;
    [[a,W*HEBEN_SPALTE[0],"--home"],[b,W*HEBEN_SPALTE[1],"--away"]].forEach(([u,x,farbVar])=>{
      const c=css(farbVar);
      ctx.globalAlpha=u.lunge>0?1:0.94;
      ctx.fillStyle=c;ctx.globalAlpha=0.22;
      ctx.beginPath();ctx.ellipse(x,y+26,22,8,0,0,6.3);ctx.fill();
      ctx.globalAlpha=1;
      // GESAMTLAST BISHER — vorgezogen (frueher erst unten bei der Namensbeschriftung
      // berechnet), weil u._vizKg direkt darunter sie schon braucht.
      const zwSoFar=bestBisher(u,"reissen")+bestBisher(u,"stossen");
      // PRAESENTATIONALES GEWICHT AN DER HANTEL (s. zeichneHantel/HEBEN_HAND, Aufruf in
      // zeichneSprite): der gerade aktive Heber zeigt seine enthuellte Last, der
      // wartende Gegner seine bislang beste Zweikampf-Summe (vor dem ersten Versuch:
      // leere Stange). Rein praesentational — in keiner Formel gelesen, dasselbe
      // Praefix-Prinzip wie die viz*-Felder aus buehnenBewegung (PR 0).
      u._vizKg=(letzterHebenZug&&letzterHebenZug.u===u)?letzterHebenZug.r.kg:zwSoFar;
      // `true` als vierter Parameter erzwingt dieselbe Weiche, die Feldspiel (Korbleger/
      // Wurf) schon nutzt (s. Kommentar bei zeichneSprite): die "shoot"-Pose (einzige
      // Ueberkopf-Bewegung im Baukasten, kein Waffen-Overlay) statt "slash"/"shoot" MIT
      // sichtbarem Schwert/Pfeil — Chris' Fund (06.09.): "da ist gar kein gewicht als asset
      // was die spieler versuchen zu stämmen sondern es wird sich nur aus der ferne
      // gehauen". Ohne diesen Parameter waehlte zeichneSprite() bei u.lunge>0 (s. dort,
      // gesetzt in stepBuehne fuer JEDEN enthuellten Versuch) je nach Bausatz-Waffe eine
      // Schwert-/Axt-/Bogen-Kampfanimation — ein Heber schlug oder schoss, hob aber nie
      // etwas. Die Hantel haengt jetzt an der Hand, s. HEBEN_HAND-Aufruf in zeichneSprite.
      zeichneSprite(ctx,u,x,y,true);
      const schrift=(txt,dy,farbe,groesse,gewicht)=>{
        ctx.font=(gewicht||"400")+" "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy);
      };
      // NAME UND ZWEIKAMPF 12px TIEFER (13.09., dy 70/84 statt 58/72). Die Textkarte des
      // AKTIVEN Hebers steht in derselben Spalte (bx) und schreibt ihre Versuchszeile bei
      // textY+48, also y+50 — der Name lag mit y+58 acht Pixel darunter, bei 10- bzw.
      // 11px-Schrift heisst das ueberlappend. Im Vorher-Screenshot
      // (docs/design/gewichtheben-vorher-13-09.png) steht "Reißen, 1. Versuch" sichtbar im
      // Namen "Greenkraut". Mit y+70 bleiben 20px Abstand; nach unten ist Platz bis zur
      // Warteschlangen-Zeile bei H*0.90 (= y+207).
      schrift(u.n.length>16?u.n.slice(0,15)+"…":u.n,70,c,11);
      // GESAMTLAST KLEIN — der laufende Zweikampf (bestes Reissen plus bestes Stossen,
      // nur was schon enthuellt ist), auf der Groesse angezeigt statt Sinclair-normiert.
      schrift("Zweikampf "+(zwSoFar>0?sinclairAnzeige(zwSoFar,u.groesse)+" kg":"—"),84,"#8a93a3",8.5);

      // VERSUCHSTAFEL (H1, Broadcast-Optik-Recherche 27.09., Klasse A): 3+3 Kaestchen je
      // Heber, Reissen und Stossen durch eine kleine Luecke getrennt — die IWF-Anzeigetafel,
      // "das Bild, das jeder aus dem Fernsehen kennt" (Doku H1). Reine Anzeige: liest
      // ausschliesslich u.runden[0..u.aktuell] (Spoiler-Regel, dieselbe Grenze wie
      // bestBisher() oben) und u.vizPhase, schreibt nur Canvas-Pixel — kein rr(), kein
      // Schreiben auf u. Position bei y+98, 14px unter der Zweikampf-Zeile (y+84) und weit
      // vor der Warteschlangen-Zeile bei H*0.90 (Doku-Vorschlag H1: "dazwischen liegen rund
      // 100 px").
      {
        const boxW=13,boxH=11,gapKlein=2,gapGross=9;
        const gruppeW=3*boxW+2*gapKlein;
        const tafelX0=x-(gruppeW*2+gapGross)/2, tafelY=y+98;
        const istAktiverZug=letzterHebenZug&&letzterHebenZug.u===u;
        const phaseJetzt=istAktiverZug?(u.vizPhase||hebePhase(u)):null;
        // AUFGELOEST heisst: der Uebergang zug->hoch|ablage ist schon passiert — derselbe
        // Zeitpunkt, in dem auch die drei Kampfrichterlampen in bodenHeben() umschlagen
        // (Spoiler-Falle, H1: "Das Kästchen des laufenden Versuchs wird erst nach dem
        // Übergang … eingefärbt, also im selben Moment wie die Lampen").
        const aufgeloest=!istAktiverZug||phaseJetzt==="hoch"||phaseJetzt==="ablage";
        // BESTES GUELTIGES KAESTCHEN je Uebung — nur unter den schon LAMPEN-ENTSCHIEDENEN
        // Versuchen (hebenLampenIndex(u), dieselbe Grenze wie bestBisher()), NICHT nur
        // enthuellten (i<=u.aktuell). FOLGEFUND ZU PR #1091 (Task #35, 01.10.): die alte
        // Grenze liess den GOLD-RAHMEN schon ans laufende, noch graue "laufend"-Kaestchen
        // (s. `laufend`/`aufgeloest` oben) springen, sobald der im Motor schon feststehende
        // Versuch gueltig UND besser als der bisherige Bestwert war -- ein Rahmen um ein noch
        // graues Kaestchen verriet "gueltig", bevor es nach `aufgeloest` gruen umschlaegt.
        const besteIdx={reissen:-1,stossen:-1}, besteKg={reissen:-1,stossen:-1};
        for(let i=0;i<=Math.min(hebenLampenIndex(u),5);i++){
          const r0=u.runden[i]; if(!r0||!r0.gueltig)continue;
          if(r0.kg>besteKg[r0.uebung]){besteKg[r0.uebung]=r0.kg;besteIdx[r0.uebung]=i;}
        }
        for(let i=0;i<6;i++){
          const gruppe=i<3?0:1;
          const bx=tafelX0+gruppe*(gruppeW+gapGross)+(i%3)*(boxW+gapKlein);
          const r0=u.runden[i];
          const laufend=istAktiverZug&&i===u.aktuell&&!aufgeloest;
          const enthuellt=i<=u.aktuell&&!laufend;
          ctx.lineWidth=1;
          if(!enthuellt&&!laufend){
            // LEER — "kommt noch" (H1).
            ctx.fillStyle="rgba(255,255,255,.05)";ctx.fillRect(bx,tafelY,boxW,boxH);
            ctx.strokeStyle="rgba(255,255,255,.22)";ctx.strokeRect(bx,tafelY,boxW,boxH);
          } else if(laufend){
            // GRAU MIT RAHMEN — der laufende Versuch. Das Ergebnis steht im Motor (r0.gueltig)
            // zwar schon fest, wird aber erst mit den Lampen enthuellt; die angesagte Last
            // selbst ist kein Spoiler (sie steht schon auf der Anzeigetafel/Textkarte).
            ctx.fillStyle="#3a3d46";ctx.fillRect(bx,tafelY,boxW,boxH);
            ctx.strokeStyle="#c7ccd6";ctx.lineWidth=1.4;ctx.strokeRect(bx,tafelY,boxW,boxH);
            // MIKROTEXT-FUND (Broadcast-Audit Runde 2, Punkt 24, 30.09.): 6.5px lag deutlich
            // unter der 9px-Schwelle. Das Kaestchen selbst ist mit 13x11px fest (IWF-
            // Anzeigetafel-Optik, s. Kommentar oben) zu klein fuer 10-11px Text, ohne die
            // Tafel zu verbreitern (Audit Punkt 26, ragt schon rechts aus dem Canvas --
            // nicht Teil dieses Auftrags, also nicht noch vergroessert); 8px ist das Maximum,
            // das in der Box noch nicht abschneidet.
            ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
            ctx.textAlign="center";ctx.textBaseline="middle";
            ctx.fillText(String(sinclairAnzeige(r0.kg,u.groesse)),bx+boxW/2,tafelY+boxH/2+0.5);
          } else {
            // GRUEN/ROT — dieselben Farben wie die Kampfrichterlampen in bodenHeben().
            ctx.fillStyle=r0.gueltig?"#f2ede0":"#c0392b";
            ctx.fillRect(bx,tafelY,boxW,boxH);
            ctx.strokeStyle="rgba(10,12,16,.5)";ctx.strokeRect(bx,tafelY,boxW,boxH);
            ctx.font="700 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
            ctx.fillStyle=r0.gueltig?"#1b1d22":"#f2ede0";
            ctx.textAlign="center";ctx.textBaseline="middle";
            ctx.fillText(String(sinclairAnzeige(r0.kg,u.groesse)),bx+boxW/2,tafelY+boxH/2+0.5);
          }
          const uebungHier=i<3?"reissen":"stossen";
          if(besteIdx[uebungHier]===i){
            // BESTES KAESTCHEN JE UEBUNG FETT GERAHMT — "denn nur das zählt zum Zweikampf" (H1).
            ctx.lineWidth=2;ctx.strokeStyle="#f2d75a";
            ctx.strokeRect(bx-1.5,tafelY-1.5,boxW+3,boxH+3);
          }
        }
      }
    });

    // TON BEI PHASENUEBERGANG (A4, 4.4): gueltig/stange_hoch beim Uebergang zug->hoch,
    // ungueltig/scheiben_fall beim Uebergang zug->ablage (Ziel 1: stepHeben() ueberspringt
    // "hoch" bei einem ungueltigen Versuch und geht direkt von "zug" nach "ablage" — genau
    // dieser direkte Sprung, an `zug._tonPhase==="zug"` erkennbar, ist jetzt das Signal fuer
    // den Fehlversuch; ein gueltiger Versuch durchlaeuft "hoch" zuerst und erfuellt die
    // Bedingung deshalb nie). `letzterHebenZug._tonPhase` merkt sich, welche Phase fuer
    // DIESEN Zug schon vertont wurde, damit nicht jeder Frame den Ton erneut abfeuert — ein
    // Feld auf dem transienten {u,r}-Container, nicht auf u selbst, rein praesentational
    // (sfx() ist ein No-Op ohne AudioContext, s. dort). u.vizPhase (stepHeben()) mit Fallback
    // auf das alte hebePhase(), SOLANGE u.vizPhase noch null ist — s. Kommentar am
    // Aufruf in zeichneSprite.
    const zug=letzterHebenZug;
    if(zug){
      const jetzt=zug.u.vizPhase||hebePhase(zug.u);
      if(jetzt!==zug._tonPhase){
        if(jetzt==="hoch"&&zug._tonPhase==="zug"){
          sfx("gewichtheben","gueltig"); sfx("gewichtheben","stange_hoch");
          // H3 (Broadcast-Optik-Recherche 27.09.): AUSBRUCH, zusaetzlich zum bestehenden
          // "gueltig"-Doppelton -- das Publikum, nicht nur die Anzeigetafel, feiert den
          // Erfolg (Doku: "Ausbruch: tonRauschen-Anschwellen").
          sfx("gewichtheben","ausbruch");
        }
        if(jetzt==="ablage"&&zug._tonPhase==="zug"){
          sfx("gewichtheben","ungueltig"); sfx("gewichtheben","scheiben_fall");
          // H3: RAUNEN bei einem ECHTEN Fehlversuch (derselbe Direktsprung zug->ablage, der
          // oben schon den Fehlversuch von einer normalen Ablage nach "hoch" unterscheidet)
          // -- "tiefes, kurzes Rauschen" (Doku), zusaetzlich zum bestehenden Buzzer.
          sfx("gewichtheben","raunen");
        }
        if(jetzt==="abwurf"&&zug._tonPhase!=="abwurf"){ sfx("gewichtheben","ungueltig"); sfx("gewichtheben","scheiben_fall"); }
        // H3: KLATSCHRHYTHMUS beim Antritt (Doku: "Klatschrhythmus, der schneller wird").
        // Drei Klicks mit enger werdendem Abstand (220/150/100ms) ueber setTimeout, exakt
        // dasselbe Schema wie das lub-dub des Herzschlags bei TON_KATALOG.breaking.
        // herzschlag (s. dort) -- ein einziger sfx()-Aufruf am Phasenwechsel selbst plus
        // zwei verzoegerte Nachzuegler, kein neuer Dauer-Loop, kein rr().
        if(jetzt==="antritt"&&zug._tonPhase!=="antritt"){
          sfx("gewichtheben","klatschen");
          setTimeout(()=>{try{sfx("gewichtheben","klatschen",0.5);}catch(e){}},220);
          setTimeout(()=>{try{sfx("gewichtheben","klatschen",0.6);}catch(e){}},370);
        }
        zug._tonPhase=jetzt;
      }
    }
    // `bx` — die Bildschirm-Spalte des GERADE aktiven Hebers (dieselbe Regel wie aktivNr
    // oben), fuer die TEXT-KARTE unten. Die Hantel selbst haengt seit Ziel 1 (10.09.) an
    // der Hand (HEBEN_HAND/zeichneHantel, Aufruf in zeichneSprite) statt hier freistehend
    // gezeichnet zu werden — die alte, an keinem Koerperpunkt verankerte Primitive
    // (Chris' Fund, 06.09.: "da ist gar kein gewicht als asset was die spieler versuchen
    // zu stämmen") entfaellt ersatzlos.
    const aktiverHeber=zug?zug.u:null;
    const bx=aktiverHeber?(aktiverHeber.side===0?W*HEBEN_SPALTE[0]:W*HEBEN_SPALTE[1]):W/2;

    // TEXT-KARTE bleibt an einer FESTEN Hoehe, unabhaengig von der Hantel, die jetzt an
    // der Hand haengt und sich mit dem Phasenwechsel (hebePhase) bewegt — sonst haetten
    // Zahl/Wort waehrend der Hebung mitgezittert, statt ruhig lesbar zu bleiben.
    const textY=y+2;
    // ZWEI OBERE ZEILEN AUS DER FLUGBAHN DER STANGE GENOMMEN (13.09.). kg-Zahl und
    // Kuehn-Badge sassen bei textY-34 bzw. textY-58, also 32 bzw. 56px ueber dem Fusspunkt
    // — genau dort, wo die Stange in der Phase "hoch" jetzt steht. Vorher ging das nur
    // deshalb auf, weil die Stange mit dy=-49 hoch ueber die ganze Karte hinausflog; genau
    // das war Chris' "wird quasi weit ueber den kopf geworfen". Mit der korrigierten
    // Ueberkopf-Hoehe muss stattdessen die Karte weichen.
    //
    // FESTE BUEHNENHOEHE statt eines Abstands zum Fusspunkt, weil die Ueberkopf-Hoehe am Z
    // der jeweiligen Figur haengt und ueber den Beispielkader um ~28px streut (gemessen:
    // Stangenoberkante zwischen Buehnen-y 167 bei Johanna/Z~1.04 und 138 bei Krag'Zul/
    // Z~1.71, s. docs/design/gewichtheben-hantel-recherche-13-09.md). Ein fester Abstand
    // haette fuer die eine Figur gepasst und fuer die andere nicht. H*0.245 (=115px bei
    // H=470) liegt ueber BEIDEN, und noch unter der Duell-Kopfzeile bei H*0.155 (=73px).
    const kopfZeileY=H*0.245, kuehnZeileY=H*0.20;
    ctx.textAlign="center";ctx.textBaseline="middle";
    if(zug){
      const gueltig=zug.r.gueltig;
      const zeigeKg=sinclairAnzeige(zug.r.kg,zug.u.groesse);
      ctx.font="700 22px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";
      ctx.strokeText(zeigeKg+" kg",bx,kopfZeileY);
      ctx.fillStyle=gueltig?css("--ok"):css("--crit");
      ctx.fillText(zeigeKg+" kg",bx,kopfZeileY);
      // GUELTIG/UNGUELTIG ALS GESTE: ein Haken bzw. Kreuz UND das Wort, nicht nur Farbe —
      // Nullwertungsdrama soll man auch ohne Farbsehen erkennen.
      ctx.font="700 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillText((gueltig?"✓ ":"✗ ")+(gueltig?"gültig":"ungültig"),bx,textY+34);
      ctx.font="400 10px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.fillText((zug.r.uebung==="reissen"?"Reißen":"Stoßen")+", "+zug.r.versuch+". Versuch",bx,textY+48);
      // KUEHNER VERSUCH — eigenes Badge OBERHALB der kg-Zahl, NUR die visuelle Anzeige
      // (kein Effekt auf u.summe/u.zweikampf, s. HEBEN_WAGNIS_MAX_KG-Kommentar oben). Gold
      // fuer den Punktesieg (dieselbe Farbe wie der Sieg-Glow in zeichneSchach), --crit fuer
      // Misslingen/Verletzung — ANSAGE_FARBE waere hier eine dritte, unnoetig Farbe, weil
      // der Ausgang schon feststeht, sobald dieser Versuch enthuellt wird. OBERHALB statt
      // unterhalb der Versuchszeile, weil dort schon der Lifter-Name/die Zweikampf-Anzeige
      // sitzt (schrift() direkt darueber im [[a,...],[b,...]]-forEach) -- ein
      // Badge dort kollidierte sichtbar mit beidem (im Playwright-Screenshot geprueft).
      // Seit 13.09. sitzt es zusammen mit der kg-Zahl im festen oberen Band (kuehnZeileY,
      // s. dort) statt in Abstaenden zum Fusspunkt — aus demselben Grund: die Stange
      // erreicht in der Phase "hoch" die alte Badge-Hoehe.
      if(zug.r.kuehn){
        const kuehnTxt=zug.r.verletzt?"⚠ KÜHNER VERSUCH — VERLETZT"
          :gueltig?"★ KÜHNER VERSUCH — PUNKTESIEG!"
          :"KÜHNER VERSUCH GESCHEITERT";
        ctx.font="700 12.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.5;ctx.strokeStyle="rgba(8,10,14,.9)";ctx.lineJoin="round";
        ctx.strokeText(kuehnTxt,bx,kuehnZeileY);
        ctx.fillStyle=zug.r.verletzt?css("--crit"):gueltig?"#f2d75a":css("--crit");
        ctx.fillText(kuehnTxt,bx,kuehnZeileY);
      }
    } else {
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
      ctx.fillText("Erste Ansage folgt …",bx,kopfZeileY);
    }

    // ================= BROADCAST-SENDUNGSRHYTHMUS PAKET B (06.10.): B2 + B3 =================
    // Lower-Third-Flaeche unterhalb der Plattformkante (bodenHeben(): platY+platH=H*0.80) und
    // oberhalb der "wartende Paare"-Zeile (H*0.90) -- ein bisher ungenutzter Streifen, den
    // weder Teambank (Fusslinie H*0.70, Koerper reichen nicht so tief) noch Plattform selbst
    // erreichen. B2 (Duell-Bauchbinde) und B3 (Zwischenstand nach dem Reissen) teilen sich
    // dieselbe Flaeche und denselben Fade-Helfer, weil sie praktisch nie gleichzeitig noetig
    // sind (B2 feuert GENAU beim Duellwechsel, B3 fruehestens drei enthuellte Runden spaeter,
    // s. Ausloeser unten) und beide dieselbe "kurz eingeblendete Unterzeile"-Sprache sprechen.
    //
    // WANDZEIT, NICHT SIMULATIONSZEIT (CLAUDE.md-Auftrag woertlich: "jetztMs(), NICHT
    // rr()-Simulationszeit"): beide Fenster sollen bei jedem Tempo (1x/4x/Pause) dieselbe
    // ECHTE Sichtdauer haben, nicht eine, die bei Tempo 4x viermal so schnell verschwindet.
    // Reines Lesen/Schreiben praesentationaler Modulvariablen (s. deren Deklaration weiter
    // oben), kein rr(), kein Einfluss auf TEILNEHMER/u.summe/MOTOREN["gewichtheben"].wert().
    const hebenBauchbindeFade=(seitMs,bisMs)=>{
      const jetzt=jetztMs();
      if(jetzt>=bisMs)return 0;
      const t=jetzt-seitMs;
      if(t<0)return 0;
      if(t<220)return t/220;
      const rest=bisMs-jetzt;
      if(rest<300)return Math.max(0,rest/300);
      return 1;
    };
    // B2: Duellwechsel erkennen -- `aktivNr` ist oben bereits dieselbe Groesse, die auch die
    // Duell-Kopfzeile nutzt.
    if(aktivNr!==hebenLetzteAktivNr){
      hebenLetzteAktivNr=aktivNr;
      hebenBauchbindeSeitMs=jetztMs();
      hebenBauchbindeBisMs=hebenBauchbindeSeitMs+2500;
    }
    const bauchbindeAlpha=hebenBauchbindeFade(hebenBauchbindeSeitMs,hebenBauchbindeBisMs);
    // B3: erst wenn BEIDE Duellanten ihren DRITTEN Reissversuch unter der LAMPE gezeigt haben
    // (hebenLampenIndex(u)>=2 -- Index 0..2 sind die drei Reiss-Versuche, dieselbe
    // Lampen-Grenze wie bestBisher()/die Versuchstafel, s. dort), einmal je Duell
    // (hebenZwischenstandGezeigt-Dedup, dasselbe Muster wie hebenTeamBannerGezeigt oben).
    if(hebenLampenIndex(a)>=2 && hebenLampenIndex(b)>=2 && !hebenZwischenstandGezeigt.has(aktivNr)){
      hebenZwischenstandGezeigt.add(aktivNr);
      hebenZwischenstandDuell=aktivNr;
      hebenZwischenstandSeitMs=jetztMs();
      hebenZwischenstandBisMs=hebenZwischenstandSeitMs+3000;
    }
    // `hebenZwischenstandDuell===aktivNr`-Gate: sobald das naechste Duell beginnt (aktivNr
    // wechselt), verschwindet eine noch laufende B3-Tafel SOFORT, statt ueber ein fremdes,
    // schon aktives Duell weiterzulaufen -- verhindert jede Ueberlappung mit B2 von selbst.
    const zwischenstandAlpha=(hebenZwischenstandDuell===aktivNr)
      ?hebenBauchbindeFade(hebenZwischenstandSeitMs,hebenZwischenstandBisMs):0;
    if(bauchbindeAlpha>0||zwischenstandAlpha>0){
      const boxY0=H*0.805, boxH=32, boxW=W*0.66, boxX=W/2-boxW/2;
      ctx.save();
      ctx.globalAlpha=Math.max(bauchbindeAlpha,zwischenstandAlpha);
      ctx.fillStyle="rgba(10,12,16,.82)";
      ctx.fillRect(boxX,boxY0,boxW,boxH);
      ctx.strokeStyle="rgba(242,195,77,.6)";ctx.lineWidth=1.3;
      ctx.strokeRect(boxX,boxY0,boxW,boxH);
      ctx.textAlign="center";ctx.textBaseline="middle";
      if(bauchbindeAlpha>=zwischenstandAlpha){
        // B2-INHALT. Der Stand kommt AUSSCHLIESSLICH aus #score (updateHudBuehne(), s. dort)
        // -- demselben lampengesteuerten Text, den der Score-Bug oben schon zeigt
        // (duelle(s)-Zaehlung dort ist hinter hebenDuellEntschieden(u,true) gegated) --
        // KEINE zweite, eigene Zaehlung, die der Lampe vorgreifen koennte (SEHR WICHTIG
        // laut CLAUDE.md-Auftrag).
        const scoreEl=(typeof document!=="undefined")?document.getElementById("score"):null;
        const standTxt=(scoreEl&&scoreEl.textContent)||"0 : 0";
        ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f2c34d";
        ctx.fillText("DUELL "+(aktivNr+1)+" VON "+gesamtDuelle,W/2,boxY0+11);
        ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
        ctx.fillText(a.n.split(" ")[0]+" ("+(a.rolle||"Heber")+") gegen "+b.n.split(" ")[0]+" · Stand "+standTxt,
          W/2,boxY0+23);
      } else {
        // B3-INHALT. bestBisher() ist dieselbe lampen-gegatete Funktion wie ueberall sonst
        // auf dieser Buehne -- zum Zeitpunkt des Ausloesers oben sind beide Reiss-Bloecke
        // bereits vollstaendig LAMPEN-gezeigt, also kein Spoiler.
        const ra=bestBisher(a,"reissen"), rb=bestBisher(b,"reissen");
        const saReissen=sinclairAnzeige(ra,a.groesse), sbReissen=sinclairAnzeige(rb,b.groesse);
        const diff=saReissen-sbReissen;
        const diffTxt=diff===0?"gleichauf":("("+(diff>0?"+":"")+diff+")");
        ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#f2c34d";
        ctx.fillText("NACH DEM REISSEN",W/2,boxY0+11);
        ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#e8e2d0";
        ctx.fillText(a.n.split(" ")[0]+" "+saReissen+" kg · "+b.n.split(" ")[0]+" "+sbReissen+" kg "+diffTxt,
          W/2,boxY0+23);
      }
      ctx.restore();
    }

    // B4 (Kreidewolke waehrend des Antritts): adressiert den Audit-Befund "keine Bewegung in
    // der Vorbereitungsphase" -- liest ausschliesslich letzterHebenZug.u.vizPhase/vizPhaseT
    // (stepHeben(), dieselbe reveal-gegatete Quelle wie die Publikums-Reaktion in
    // bodenHeben()) und den Simulationszeit-Stempel hebenKreideKnallBisT (stepBuehne(), s.
    // dort) -- beides reine Anzeige, kein rr(), kein Schreibzugriff auf TEILNEHMER/u.summe.
    // Laeuft bei JEDEM der 72 Versuche kurz an (nicht nur bei einer Ansage-Aenderung), weil
    // "antritt" selbst jeden Versuch durchlaeuft -- der groessere Ring unten ist der
    // zusaetzliche Akzent GENAU am bestehenden sfx("gewichtheben","kreide")-Aufruf.
    {
      const kz=letzterHebenZug;
      const kreideKx=W*0.08+13, kreideKy=H*0.80-7; // Mitte der Kiste, s. bodenHeben()
      if(kz&&kz.u.vizPhase==="antritt"){
        const antrittDauer=HEBEN_ANTRITT_T*(art.rundenDauer||1);
        const t=Math.max(0,Math.min(1,(kz.u.vizPhaseT||0)/(antrittDauer||1)));
        ctx.save();
        for(let i=0;i<3;i++){
          const pt=Math.min(1,t*1.4-i*0.18);
          if(pt<=0)continue;
          ctx.globalAlpha=Math.max(0,(1-pt)*0.5);
          ctx.fillStyle="#e9e6de";
          ctx.beginPath();ctx.arc(kreideKx+(i-1)*4,kreideKy-pt*10,4+pt*10,0,Math.PI*2);ctx.fill();
        }
        ctx.restore();
      }
      if(buehneT<hebenKreideKnallBisT){
        const knallT=Math.max(0,Math.min(1,1-(hebenKreideKnallBisT-buehneT)/0.6));
        ctx.save();
        ctx.globalAlpha=Math.max(0,0.6*(1-knallT));
        ctx.strokeStyle="#e9e6de";ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(kreideKx,kreideKy,10+knallT*22,0,Math.PI*2);ctx.stroke();
        ctx.restore();
      }
    }

    // WARTENDE PAARE AM RAND — alle Duelle ausser dem aktiven, klein am unteren Rand,
    // mit Ergebnis sobald entschieden. Das ist das "was noch kommt/kam"-Gedaechtnis, das
    // beim Reihenbild der anderen Buehnen die zwoelf sichtbaren Figuren selbst leisten.
    const paare=[];
    for(let d=0;d<gesamtDuelle;d++){
      if(d===aktivNr)continue;
      const pa=TEILNEHMER.find(u=>u.side===0&&u.duellNr===d), pb=TEILNEHMER.find(u=>u.side===1&&u.duellNr===d);
      if(!pa||!pb)continue;
      const fertig=pa.aktuell+1>=art.rundenN;
      const status=!fertig&&pa.aktuell<0?"wartet":!fertig?"läuft":(pa.duellGewonnen?"1:0 für "+pa.n.split(" ")[0]:"1:0 für "+pb.n.split(" ")[0]);
      paare.push({d,pa,pb,fertig,status});
    }
    paare.sort((x,y)=>x.d-y.d);
    ctx.textAlign="center";
    const ry=H*0.90, spanne=W-120;
    paare.forEach((p,i)=>{
      const rx=60+spanne*(paare.length>1?i/(paare.length-1):0.5);
      ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=p.fertig?"#8a93a3":"#c7ccd6";
      ctx.fillText((p.d+1)+". "+p.pa.n.split(" ")[0]+" – "+p.pb.n.split(" ")[0],rx,ry);
      ctx.font="400 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=p.fertig?css(p.pa.duellGewonnen?"--home":"--away"):"#5f6675";
      ctx.fillText(p.status,rx,ry+11);
    });
    // TEAM-FEIER-EFFEKTE (Konzept 3.1/2.4) als letzte Ebene: Konfetti/Blitz einer Feier ohne
    // eigenen Anker steigen ueber der Bank der feiernden Seite auf.
    teamFeierEffekte(s=>{ const r=hebenBankRect(s); return {x:(r.x0+r.x1)/2,y:r.fussY-24}; });
  }
  // TEAMBANK-GEOMETRIE (Konzept 3.1, per Screenshot nachjustiert): links/rechts neben der
  // Plattform (W/2+-0,23W, also x 335-905), unter der Anzeigetafel oben rechts (y 64-162,
  // bodenHeben()) und ueber der Duell-Textzeile bei H*0.90. Fusslinie H*0.70 (=329) statt der
  // im Konzept vorgeschlagenen H*0.74 (=348): dort stand die Gastbank mitten im Hantelstaender
  // (W*0.90, y 336-376) und die Heimbank auf der Kreidekiste (W*0.08, y 362-376). Skala 0,8
  // statt 0,62: bei der im Spiel ~0,77-fach verkleinerten Leinwand waren die Figuren sonst kaum
  // als Menschen und ihr Huepfer kaum als Bewegung zu erkennen.
  const HEBEN_BANK_SKALA=0.8;
  function hebenBankRect(s){ return s===0?{x0:34,x1:302,fussY:H*0.70}:{x0:W-302,x1:W-34,fussY:H*0.70}; }

  // ================== SPEED-SCHACH: EIGENES BUEHNENBILD (Fable-Plan 05.09., Teil A) ==================
  // Ein Fokus-Brett gross in der Mitte, beide Spieler daneben, zwei Schachuhren, ein
  // Bewertungsbalken (lichess-Art), der letzte Zug mit Pfeil und Annotation (!/?!), eine
  // Zugliste, und die uebrigen fuenf Bretter klein am unteren Rand — dasselbe Muster wie
  // zeichneHeben (Abschnitt A.1 des Plans: "aktives Duell" wird "Fokus-Brett", "Hantel"
  // wird "Brett mit Figuren", "wartende Paare" werden "die anderen fuenf Bretter").
  //
  // WAS ECHT IST UND WAS KULISSE: Punkte und Vorteil (a.verlauf/a.vorteil) kommen
  // unveraendert aus dem Durchgangs-Rechner oben (baueDuell/stepBuehne) — hier wird
  // NICHTS davon gelesen ausser zur ANZEIGE. Die Stellung ist eine von sechs echten
  // Eroeffnungen (SCHACH_PARTIEN), Brett i spielt Partie i; sie zeigt nur, WO gerade
  // gezogen wird, nicht WARUM ein Zug stark oder schwach ist. Die Annotation (!/?!) und
  // die Uhr sind dagegen WAHR: sie lesen das Ereignis des zuletzt enthuellten Zuges
  // (r.ereignis === art.erfolgWort) direkt aus derselben Simulation.
  const SCHACH_PARTIEN=[
    {name:"Opera-Partie (Morphy 1858)", z:"e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5"},
    {name:"Unsterbliche Partie (Anderssen 1851)", z:"e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 f3h4 h6g5 h4f5 c7c6 g2g4 h5f6"},
    {name:"Immergrüne Partie (Anderssen 1852)", z:"e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4 c5b4 c2c3 b4a5 d2d4 e5d4 e1g1 d4d3 d1b3 d8f6 e4e5 f6g6 f1e1 g8e7"},
    {name:"Damengambit, Orthodox", z:"d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 b8d7 a1c1 c7c6 f1d3 d5c4 d3c4 f6d5 g5e7 d8e7"},
    {name:"Sizilianisch, Najdorf", z:"e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3 c8e6 f2f3 f8e7 d1d2 e8g8 e1c1 b8d7"},
    {name:"Spanisch, geschlossen", z:"e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3 c6a5 b3c2 c7c5"}
  ].map(P=>({...P, zuege:P.z.split(" ")}));
  // schachStellung() liest Halbzuege in Koordinatennotation (z.B. "e2e4"): Start-/
  // Zielfeld, keine Zugart noetig (Schlag/Rochade folgen aus der Stellung selbst). Alle
  // sechs Partien vorab durchgespielt und auf "Zugfeld besetzt, Farbe am Zug" geprueft
  // (Plan A.4) — hier nur noch angewendet, kein Motor, kein Risiko.
  const SCHACH_IDX={p:0,r:1,n:2,b:3,q:4,k:5};
  function schachGrund(){
    const B=[]; const r="rnbqkbnr";
    for(let y=0;y<8;y++){B.push([]);for(let x=0;x<8;x++){
      let p=null; if(y===0)p="b"+r[x]; if(y===1)p="bp"; if(y===6)p="wp"; if(y===7)p="w"+r[x];
      B[y].push(p);
    }}
    return B;
  }
  function schachStellung(partie,halbzuege){
    const B=schachGrund(); let letzter=null;
    const f=(c)=>c.charCodeAt(0)-97, r=(c)=>8-Number(c);
    for(let i=0;i<Math.min(halbzuege,partie.zuege.length);i++){
      const z=partie.zuege[i];
      const x0=f(z[0]),y0=r(z[1]),x1=f(z[2]),y1=r(z[3]); const p=B[y0][x0]; if(!p)continue;
      const schlag=!!B[y1][x1]; B[y1][x1]=p; B[y0][x0]=null;
      // Rochade als Koenigszug ueber zwei Felder — der Turm folgt aus derselben Zeile.
      if(p[1]==="k"&&Math.abs(x1-x0)===2){
        if(x1===6){B[y0][5]=B[y0][7];B[y0][7]=null;} else {B[y0][3]=B[y0][0];B[y0][0]=null;}
      }
      letzter={x0,y0,x1,y1,p,schlag,z,nr:i};
    }
    return {B,letzter};
  }
  // Feld des Koenigs einer Farbe ("w"/"b") in der aktuellen Stellung -- fuers
  // Sieger-Glow (s. zeichneSchach): Heim ist immer Weiss, Gast immer Schwarz (dieselbe
  // Zuordnung wie die "Weiß"/"Schwarz"-Beschriftung neben den Spielern unten), also ist der
  // Koenig der GEWINNENDEN Seite eindeutig "w" oder "b".
  function schachKoenigsfeld(B,farbe){
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(B[y][x]===farbe+"k")return {x,y};
    return null;
  }
  // Zeichnet EIN Brett (Fokus oder Mini) an (bx,by) mit Feldgroesse q. `gross` schaltet
  // Figuren-Sprites und den Zug-Pfeil zu — auf 6-px-Mini-Feldern traegt ohnehin keine
  // 48er-Figur, dort bleiben es Kreise (derselbe Rueckfall wie ohne geladenes Blatt).
  // `gleit` (Ziel 5, M2, optional): {frac 0..1, x0,y0,x1,y1} — waehrend frac<1 wird die
  // Figur auf dem ZIELFELD des zuletzt enthuellten Zuges beim normalen Durchlauf
  // uebersprungen (s. unten) und stattdessen separat an einer zwischen Start- und Zielfeld
  // interpolierten Position gezeichnet: sie GLEITET herueber statt zu springen. Nur am
  // Fokus-Brett wirksam (gross&&gleit) — die Minis zeigen weiterhin sofort die fertige
  // Stellung, s. stepSchach()-Kommentar ("nur das Fokus-Brett bekommt eine Animation").
  function zeichneSchachBrett(bx,by,q,B,letzter,gross,gleit){
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      ctx.fillStyle=((x+y)%2===0)?"#e9dcc3":"#7a5236"; ctx.fillRect(bx+x*q,by+y*q,q,q);
      if(letzter&&((x===letzter.x0&&y===letzter.y0)||(x===letzter.x1&&y===letzter.y1))){
        ctx.fillStyle="rgba(255,214,90,.55)"; ctx.fillRect(bx+x*q,by+y*q,q,q);
      }
    }
    ctx.strokeStyle="#2b2016"; ctx.lineWidth=gross?3:1; ctx.strokeRect(bx-1,by-1,8*q+2,8*q+2);
    const gleitAktiv=gross&&gleit&&gleit.frac<1?gleit:null;
    const zeichneFigur=(p,fx,fy)=>{
      const blatt=p[0]==="w"?"schach_weiss":"schach_schwarz";
      if(gross&&sbDa(blatt)){
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(sbBild[blatt],SCHACH_IDX[p[1]]*48,0,48,48,bx+fx*q,by+fy*q-q*0.15,q,q);
        ctx.imageSmoothingEnabled=true;
      } else {
        ctx.fillStyle=p[0]==="w"?"#fff6e6":"#26221f";
        ctx.beginPath(); ctx.arc(bx+fx*q+q/2,by+fy*q+q/2,q*0.32,0,6.283); ctx.fill();
        ctx.strokeStyle=p[0]==="w"?"#6b5a45":"#000"; ctx.lineWidth=0.7; ctx.stroke();
      }
    };
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      if(gleitAktiv&&x===gleitAktiv.x1&&y===gleitAktiv.y1)continue; // separat unten gezeichnet
      const p=B[y][x]; if(!p)continue;
      zeichneFigur(p,x,y);
    }
    if(gleitAktiv){
      const p=B[gleitAktiv.y1][gleitAktiv.x1];
      if(p){
        const f=gleitAktiv.frac;
        zeichneFigur(p, gleitAktiv.x0+(gleitAktiv.x1-gleitAktiv.x0)*f, gleitAktiv.y0+(gleitAktiv.y1-gleitAktiv.y0)*f);
      }
    }
    if(letzter&&gross){
      // Pfeil vom Start- zum Zielfeld — nur am Fokus-Brett, die Minis bleiben ruhig.
      const ax=bx+letzter.x0*q+q/2, ay=by+letzter.y0*q+q/2, zx=bx+letzter.x1*q+q/2, zy=by+letzter.y1*q+q/2;
      ctx.save(); ctx.strokeStyle="rgba(40,120,60,.85)"; ctx.fillStyle="rgba(40,120,60,.85)";
      ctx.lineWidth=4; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(zx,zy); ctx.stroke();
      const w=Math.atan2(zy-ay,zx-ax);
      ctx.beginPath(); ctx.moveTo(zx,zy);
      ctx.lineTo(zx-10*Math.cos(w-0.5),zy-10*Math.sin(w-0.5));
      ctx.lineTo(zx-10*Math.cos(w+0.5),zy-10*Math.sin(w+0.5));
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  // Ist ein Klick auf ein Mini-Brett / einen Kadernamen gerade sinnvoll? Nur bei
  // laufendem Speed-Schach — dieselbe Torwaechter-Idee wie fokusAuswahlMoeglich/
  // rennplanMoeglich daneben.
  function schachKlickMoeglich(){ return istBuehne(disc)&&!!BB().schach; }
  // Klick pinnt/loest ein Brett fest — EIN Zustand (schachPin), kein Stapel: derselbe
  // Klick auf dasselbe Brett loest wieder, ein Klick auf ein anderes wechselt.
  function schachPinUmschalten(i){
    if(!schachKlickMoeglich())return;
    schachPin=(schachPin===i)?null:i;
  }
  function zeichneSchach(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    const gueltigesBrett=(b)=>{const [x,y]=paar(b); return !!x&&!!y;};

    // REGIE. Ein Klick auf ein Mini-Brett pinnt es fest und schaltet die Automatik ab
    // (schachPinUmschalten, ueber den #cv-Klick-Handler); geloest oder auf ein
    // ungueltiges/fertiges Brett gezeigt, uebernimmt die Automatik wieder: alle 3 s
    // springt der Fokus auf das Brett mit dem engsten laufenden Vorteil — kein Sprung
    // je Enthuellung, kein Flackern. Sind alle Bretter fertig, zeigt der Fokus das
    // Brett des eigenen (Seite 0) besten Spielers (hoechste u.summe) — das Ergebnis,
    // das man am Ende ansehen will.
    const alleFertig=Array.from({length:bretter},(_,b)=>b).every(b=>{
      const [x,y]=paar(b); return !x||!y||(fertig(x)&&fertig(y));
    });
    if(schachPin!=null&&gueltigesBrett(schachPin)){
      schachFokus=schachPin;
    } else if(alleFertig){
      let best=schachFokus,bs=-Infinity;
      for(let b=0;b<bretter;b++){const [x]=paar(b); if(!x)continue; if(x.summe>bs){bs=x.summe;best=b;}}
      schachFokus=best;
    } else if(duellLaufendesBrett()!=null&&gueltigesBrett(duellLaufendesBrett())){
      // DUELLE NACHEINANDER (28.11.): das laufende Brett, nicht alle drei Sekunden das knappste.
      schachFokus=duellLaufendesBrett();
    } else if(Math.floor(buehneT/3)!==Math.floor((buehneT-1/60)/3)||buehneT<1/30){
      // S-B2 -- REGIE SPRINGT ZUR ZEITNOT (Broadcast-Optik-Dokument 27-09, Abschnitt 4,
      // Prioritaet 2): "Jede Blitz-Regie schneidet auf das Brett mit der knappsten Uhr."
      // VOR der Wahl "knappster laufender Vorteil" zuerst ein noch laufendes Brett, auf
      // dem eine Uhr unter der S-B1-Schwelle (<30s, dieselbe Konstante wie die
      // Zeitnot-Warnfarbe an der Uhr selbst) steht. `schachUhrWert()` ist reine
      // Ableitung aus bereits enthuellten `runden[]` (kein neuer Zustand, kein rr()) --
      // exakt dieselbe Funktion, die die Uhr-Anzeige selbst benutzt, hier nur fuer ALLE
      // Bretter statt nur des aktuellen Fokus-Bretts ausgewertet (stepSchach() pflegt
      // u.vizUhrAnzeige nur fuer das jeweils fokussierte Brett, s. dortiger Kommentar --
      // die rohe Formel bleibt dagegen fuer jedes Brett jederzeit berechenbar). Erstes
      // Brett in Reihenfolge gewinnt (kein weiteres Tiebreak-Kriterium noetig, Zeitnot ist
      // laut Dokument-Tabelle selten genug, dass zwei gleichzeitig kaum vorkommen).
      //
      // S-F2 -- KAMERA MEIDET VORZEITIG ENTSCHIEDENE BRETTER (s. buehneMaxRestPunkte()-/
      // "DAS LETZTE BRETT ENTSCHEIDET"-Kommentar in stepBuehne()): `u.vizSchachAufgegeben`
      // ist ein reines Anzeige-Flag, hier nur GELESEN. Beide Kandidatenlisten unten
      // (Zeitnot wie "knappster Vorteil") schliessen aufgegebene Bretter aus, SOLANGE es
      // noch mindestens ein offenes, nicht aufgegebenes Brett gibt -- bleiben nur noch
      // aufgegebene Bretter uebrig (Sonderfall, z.B. beide letzten Bretter kippen im selben
      // Zug), faellt die Automatik auf ALLE offenen Bretter zurueck, statt den Fokus auf
      // nichts zeigen zu lassen.
      const offenNichtAufgegeben=[];
      for(let b=0;b<bretter;b++){
        const [x,y]=paar(b); if(!x||!y||(fertig(x)&&fertig(y))||x.vizSchachAufgegeben)continue;
        offenNichtAufgegeben.push(b);
      }
      const kandidaten=offenNichtAufgegeben.length?offenNichtAufgegeben:
        Array.from({length:bretter},(_,b)=>b).filter(b=>{const [x,y]=paar(b); return x&&y&&!(fertig(x)&&fertig(y));});
      let zeitnotBrett=null;
      for(const b of kandidaten){
        const [x,y]=paar(b);
        if(schachUhrWert(x,art)<30||schachUhrWert(y,art)<30){ zeitnotBrett=b; break; }
      }
      if(zeitnotBrett!=null){
        schachFokus=zeitnotBrett;
      } else {
        let best=kandidaten.includes(schachFokus)?schachFokus:kandidaten[0],bv=Infinity;
        for(const b of kandidaten){
          const [a]=paar(b);
          const v=(a.aktuell>=0&&a.verlauf)?Math.abs(a.verlauf[a.aktuell]):0;
          if(v<bv){bv=v;best=b;}
        }
        schachFokus=best;
      }
    }
    const fb=schachFokus, [a,b]=paar(fb); if(!a||!b)return;
    // BUEHNE MEHR INHALT (29.11.): Match ueber drei Partien -- das Brett zeigt die LAUFENDE Partie (eigene Zugfolge je Partie,
    // Halbzuege innerhalb der Partie gezaehlt). Bei einer Partie: partieNr 0, halb wie bisher.
    const schachMatchAn=bnBloecke(art)>1;
    const partieNr=schachMatchAn?bnBlockVon(art,Math.max(a.aktuell,b.aktuell,0)):0;
    const lokalAnz=(u)=>schachMatchAn?Math.max(0,Math.min(bnBlockN(art),u.aktuell+1-partieNr*bnBlockN(art))):(u.aktuell+1);
    const partie=SCHACH_PARTIEN[(fb+partieNr)%SCHACH_PARTIEN.length];
    const halb=lokalAnz(a)+lokalAnz(b);
    const {B,letzter}=schachStellung(partie,halb);

    // DUELLSTAND gross wie beim Heben: gewonnene Bretter je Seite. Die Zahl selbst wird NICHT
    // mehr hier oben gezeichnet (F1-Broadcast-Audit Runde 2, 30.09., Punkt 6, Bild 20,
    // "speed-schach bug ueber canvas"): bei H*0.075 stand sie exakt unter dem HTML-Score-Bug
    // (.bbug, top:8px), der dieselbe "bretter(0):bretter(1)"-Zahl bereits zeigt
    // (updateHudBuehne()s BB().duell-Zweig) -- zwei identische Zahlen uebereinander. `gew()`
    // bleibt als reine Ableitung stehen: die Sieger-Kennung unten (SIEG-Rahmen/-Text) braucht
    // sie weiterhin.
    //
    // S-F1: `duellBrettPunkte()` statt `duellBrettSieg()` -- `gew()` summiert jetzt echte
    // Brettpunkte (1/½/0) statt gewonnener Bretter zu zaehlen, sonst wuerde ein Remis fuer
    // BEIDE Seiten verschwinden (0 statt ½), und 2 Siege + 2 Remis + 2 Niederlagen zeigte
    // "2:2" statt der korrekten "3:3".
    const gew=(s)=>{let n=0;for(let i=0;i<bretter;i++){const [x,y]=paar(i); if(x&&y&&fertig(x)&&fertig(y))n+=duellBrettPunkte(BB(),s===0?x:y);}return n;};
    ctx.textAlign="center";ctx.textBaseline="middle";
    // Opus-Review-Fund (06.09.): dass die Regie gerade ABGESCHALTET ist, war nirgends zu
    // sehen — der gelbe Rahmen unten wird nur an Mini-Brettern gezeichnet, und das
    // gepinnte Brett ist nie eines. Ohne Hinweis sieht ein stehender Fokus aus wie eine
    // haengende Automatik. Der Zusatz haengt an derselben Kopfzeile, damit er nicht mit
    // den Uhren (by-38) kollidiert.
    // SIEGER AUF DEM BRETT (Chris' Wunsch 06.09.: "man den sieger dann auch auf dem brett
    // erkennen kann"), nicht nur im HUD-Score oder im generischen #endstand-Overlay (das
    // fuer Buehne bislang ohnehin nie aufgerufen wird, s. finish()/renderEndstand -- reiner
    // Kampf-Pfad). Erst wenn ALLE Bretter fertig sind (`alleFertig`, oben schon fuer die
    // Regie berechnet) gilt das Duell als entschieden -- derselbe `gew()` von oben
    // ("gewonnene Bretter", u.vorteil>0) wie die grosse Duellstand-Zeile, dieselbe Zaehlung
    // wie updateHudBuehne()s BB().duell-Zweig. Heim ist per Konvention immer Weiss, Gast
    // immer Schwarz (dieselbe Zuordnung wie die Beschriftung neben den Spielern unten) --
    // Rahmen-Glow und Koenigs-Glow nutzen deshalb dieselben --home/--away-Tokens wie
    // ueberall sonst im Motor (kein neuer Farbbegriff), der Koenig der siegreichen Farbe
    // ("w" fuer Heim/Weiss, "b" fuer Gast/Schwarz) ist damit eindeutig bestimmt.
    const siegSeite=alleFertig?(gew(0)>gew(1)?0:gew(1)>gew(0)?1:null):undefined;
    const siegGlueh=alleFertig?(siegSeite!=null?css(siegSeite===0?"--home":"--away"):"#f2d75a"):null;
    // TON (A4, Ziel 5): "matt" feuert genau einmal je Spiel, sobald das gesamte Duell
    // entschieden ist (alle Bretter fertig UND ein eindeutiger Sieger, kein Unentschieden)
    // — schachMattGehoert wird in bauBuehne() bei jedem neuen Match zurueckgesetzt (s.
    // dortiger Kommentar), sonst wuerde jeder weitere Frame nach dem Sieg den Ton erneut
    // abspielen.
    if(alleFertig&&siegSeite!=null&&!schachMattGehoert){ schachMattGehoert=true; sfx("speed-schach","matt"); }
    if(alleFertig){
      // ERSETZT die Brett/Zug-Info-Zeile statt eine zweite Zeile daneben zu setzen --
      // sonst kollidiert der Text mit den Schachuhren direkt darunter (by-38).
      ctx.font="700 13px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=siegGlueh; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.9)";
      const siegTxt=(siegSeite!=null?"SIEG — "+VEREIN[siegSeite].name:"UNENTSCHIEDEN")+" ("+gew(0)+":"+gew(1)+")";
      const siegY=H*0.225+8*24+48;   // QA 16.11.: wie die Brett/Zug-Zeile unter dem Tisch (s. dort), nicht hinter dem Anzeige-Kasten
      ctx.strokeText(siegTxt,W/2,siegY); ctx.fillText(siegTxt,W/2,siegY);
    } else {
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=schachPin!=null?"#f2d75a":"#8a93a3";
      // S-F2: nur sichtbar, wenn ein ANGEHEFTETES (schachPin) Brett trotz Regie-Meidung im
      // Fokus steht -- die Automatik selbst zeigt ein aufgegebenes Brett ja gar nicht mehr an.
      // QA 16.11. (Fix-Paket C): bei 59px (H*0.125) lag die Zeile hinter dem mittleren
      // Anzeige-Kasten (Unterkante ~69px), zwischen Kasten und Schachuhren (Oberkante ~68px) ist
      // aber kein Platz -- die Zeile steht jetzt als Unterschrift unter dem Tisch (zwischen den
      // Tischbeinen/Mannschaftsleiste und der Miniaturreihe bei H*0.80), mit dunkler Kontur.
      const schInfo="Brett "+(fb+1)+" von "+bretter
        +(schachMatchAn
          ?" · Partie "+(partieNr+1)+" von "+bnBloecke(art)+" · Zug "+Math.max(1,Math.max(lokalAnz(a),lokalAnz(b)))+"/"+bnBlockN(art)
            +" · Match "+(()=>{const st=schachMatchStandLaufend(art,a); return fmtBrettpunkte(st.pa)+":"+fmtBrettpunkte(st.pb);})()
          :" · Zug "+Math.min(art.rundenN,Math.max(a.aktuell,b.aktuell)+1)+"/"+art.rundenN)
        +" · "+partie.name
        +(schachPin!=null?"  ·  angeheftet, Klick aufs Brett löst":"")
        +(a.vizSchachAufgegeben?"  ·  vorzeitig entschieden":"");
      const schInfoY=H*0.225+8*24+48;
      ctx.save(); ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.75)"; ctx.strokeText(schInfo,W/2,schInfoY); ctx.restore();
      ctx.fillText(schInfo,W/2,schInfoY);
    }

    // TISCH + BRETT — zwei braune Rechtecke und zwei Beine, wie die Hantel beim Heben:
    // keine neue Sprite-Pipeline, nur Primitiven.
    const q=24, bw=8*q, bx=W/2-bw/2, by=H*0.225;
    ctx.fillStyle="#3b2a1c"; ctx.fillRect(bx-26,by-14,bw+52,bw+30);
    ctx.fillStyle="#5a3f2a"; ctx.fillRect(bx-22,by-10,bw+44,bw+22);
    ctx.fillStyle="#2a1d13"; ctx.fillRect(bx-20,by+bw+16,10,22); ctx.fillRect(bx+bw+10,by+bw+16,10,22);
    // GLEITEN (Ziel 5, M2): stepSchach() zaehlt a.vizSchachGlideT von SCHACH_GLEIT_T auf 0
    // herunter, sobald dieses Brett einen neuen Halbzug enthuellt bekommt — waehrend das
    // laeuft, interpoliert zeichneSchachBrett() die zuletzt gezogene Figur zwischen Start-
    // und Zielfeld, statt sie sofort auf dem Zielfeld zu zeigen. `a` ist derselbe
    // TEILNEHMER, auf dem stepSchach() das Feld fuehrt (s. dortiger Kommentar).
    const gleit=(letzter&&a.vizSchachGlideT>0)
      ? {frac:Math.max(0,Math.min(1,1-a.vizSchachGlideT/SCHACH_GLEIT_T)),x0:letzter.x0,y0:letzter.y0,x1:letzter.x1,y1:letzter.y1}
      : null;
    zeichneSchachBrett(bx,by,q,B,letzter,true,gleit);
    // Fuer den Loese-Klick merken (s. verdrahteSchachPin): nur die Brettflaeche selbst,
    // nicht die Tischplatte — daneben liegen Bewertungsbalken und Zugliste.
    schachFokusRect={x0:bx,y0:by,x1:bx+bw,y1:by+bw};
    // Glow-Ring UEBER dem Koenig der siegreichen Farbe, wie ein Scheinwerfer auf dem Feld,
    // das gerade "gewonnen" hat — MUSS NACH zeichneSchachBrett gemalt werden (Opus-Review-Fund
    // auf PR #838: vorher malte dieser Block VOR dem Brett, dessen opake Feld-Rechtecke den
    // Glow sofort wieder zudeckten — die Figur landete "normal obendrauf", aber der Glow selbst
    // war unsichtbar). "lighter" statt normalem alpha-Blend, damit die Koenigsfigur selbst unter
    // dem additiv aufgehellten Glow erkennbar bleibt statt zugedeckt zu werden.
    if(alleFertig&&siegSeite!=null){
      const kf=schachKoenigsfeld(B,siegSeite===0?"w":"b");
      if(kf){
        ctx.save();
        const cx=bx+kf.x*q+q/2, cy=by+kf.y*q+q/2;
        const grad=ctx.createRadialGradient(cx,cy,q*0.12,cx,cy,q*0.9);
        grad.addColorStop(0,siegGlueh); grad.addColorStop(1,"rgba(0,0,0,0)");
        ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=0.75; ctx.fillStyle=grad;
        ctx.beginPath(); ctx.arc(cx,cy,q*0.9,0,6.283); ctx.fill();
        ctx.restore();
      }
    }

    if(alleFertig){
      // Goldener/Team-farbener Gluehrahmen ums ganze Brett -- auf den ersten Blick sichtbar,
      // auch ohne die Kopfzeile zu lesen, und unabhaengig vom Koenigs-Glow oben (der nur bei
      // eindeutigem Sieger erscheint, dieser Rahmen auch bei Unentschieden).
      ctx.save();
      ctx.shadowColor=siegGlueh; ctx.shadowBlur=20;
      ctx.strokeStyle=siegGlueh; ctx.lineWidth=5;
      ctx.strokeRect(bx-4,by-4,bw+8,bw+8);
      ctx.restore();
    }

    // ANNOTATION am Zielfeld: ! bei starkem Zug, ?! bei Zeitverlust — das Ereignis des
    // zuletzt enthuellten Zuges dieses Bretts, dieselbe Information, die sonst nur im
    // Feed steht.
    const letzterZieher=(halb%2===1)?a:b; const rr_=letzterZieher.runden[letzterZieher.aktuell];
    if(letzter&&rr_){
      const gut=rr_.ereignis===art.erfolgWort;
      // S-B4 -- ??/!! BEIM KIPP-ZUG STATT IMMER ?!/! (Broadcast-Optik-Dokument 27-09,
      // Abschnitt 4, Prioritaet 2): dieselbe Bedingung wie `vorteilKipptBig` im
      // feed()-Kommentar von stepBuehne() (":16443" ff.), hier rein aus dem bereits
      // enthuellten `verlauf`-Paar dieses Zuges abgeleitet -- kein neuer Zustand, kein
      // rr(). Konvention (Dokument-Tabelle Abschnitt 4): `??` ist der Patzer, der die
      // Partie dreht, `!!` der starke Zug, der sie zurueckdreht; alle anderen Zuege
      // behalten `!`/`?!`.
      const vNach=(letzterZieher.aktuell>=0&&letzterZieher.verlauf)?letzterZieher.verlauf[letzterZieher.aktuell]:0;
      const vVor=(letzterZieher.aktuell>0&&letzterZieher.verlauf)?letzterZieher.verlauf[letzterZieher.aktuell-1]:0;
      const kipptBig=letzterZieher.aktuell>0&&bnLokal(art,letzterZieher.aktuell)>0&&Math.sign(vNach)!==Math.sign(vVor);
      const symbol=kipptBig?(gut?"!!":"??"):(gut?"!":"?!");
      ctx.font="800 16px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=gut?css("--ok"):css("--crit"); ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineWidth=3;
      const tx=bx+letzter.x1*q+q-2, ty=by+letzter.y1*q+4;
      ctx.strokeText(symbol,tx,ty); ctx.fillText(symbol,tx,ty);
      // TON (A4, Ziel 5): Figurenklack (oder Schlagklack bei einem Schlagzug,
      // `letzter.schlag` steht schon in schachStellung()) plus der Druck auf die
      // Schachuhr, an derselben Stelle, wo die !/?!-Annotation dasselbe Ereignis liest.
      // `_tonHalb` auf dem tatsaechlichen Zieher (a/b sind persistente TEILNEHMER, keine
      // transiente Zugkarte wie letzterHebenZug beim Gewichtheben) verhindert Wiederholung,
      // wenn die Regie (alle 3s) zwischenzeitlich auf ein anderes Brett springt und
      // spaeter zu diesem Halbzug zurueckkehrt.
      if(letzterZieher._tonHalb!==halb){
        letzterZieher._tonHalb=halb;
        sfx("speed-schach",letzter.schlag?"schlag":"zug");
        sfx("speed-schach","uhr");
        // S-B4 -- BLITZ-ZEITSTEMPEL: `buehneT` ist dieselbe bereits vorhandene, rein
        // praesentationale Zeitbasis, die auch die 3s-Fokus-Regie nutzt. Nur beim ERSTEN
        // Zeichnen dieses Halbzugs gesetzt (derselbe `_tonHalb`-Guard) -- ein spaeterer
        // Regie-Ruecksprung auf dieses Brett loest den Blitz nicht erneut aus.
        if(kipptBig)letzterZieher.vizKippFlashSeit=buehneT;
      }
    }

    // BEWERTUNGSBALKEN links vom Brett (lichess-Art): Weiss-Anteil aus dem laufenden
    // Vorteil — exakt die Zahl, die im Reihenbild als "+X Vorteil" unter der Figur steht.
    const v=(a.aktuell>=0&&a.verlauf)?a.verlauf[a.aktuell]:0;
    const maxV=Math.max(60,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
    const anteil=0.5+0.5*Math.max(-1,Math.min(1,v/maxV));
    ctx.fillStyle="#1a1a1a"; ctx.fillRect(bx-42,by,12,bw); ctx.fillStyle="#f4f0e8"; ctx.fillRect(bx-42,by+bw*(1-anteil),12,bw*anteil);
    ctx.strokeStyle="#000"; ctx.lineWidth=1; ctx.strokeRect(bx-42,by,12,bw);
    // S-B4 -- WEISSER BLITZ auf dem Balken, 0,4s nach einem Kipp-Zug (Zeitstempel oben) --
    // rein zeitbasiert aus `buehneT`, kein weiterer Zustand, keine Wertung beruehrt.
    if(letzterZieher.vizKippFlashSeit!=null){
      const seit=buehneT-letzterZieher.vizKippFlashSeit;
      if(seit>=0&&seit<0.4){
        ctx.save(); ctx.globalAlpha=1-(seit/0.4); ctx.fillStyle="#fff";
        ctx.fillRect(bx-42,by,12,bw); ctx.restore();
      }
    }
    ctx.font="600 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=v>0?css("--ok"):(v<0?css("--crit"):"#8a93a3"); ctx.fillText((v>0?"+":"")+v,bx-36,by-10);

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3/4, S-B5): ein
    // Kaestchen je Brett, Olympiade-Schach-Konvention "1 / ½ / 0". `fertig(x)&&fertig(y)`
    // (Dokument Abschnitt 3, Q2) -- erst dann ist das Brettergebnis kein Spoiler mehr;
    // laufend zeigt sie den Vorteil des Heim-Spielers dieses Bretts, exakt derselbe Wert,
    // der im Reihenbild schon als "+X Vorteil" unter der Figur steht. UNTER dem Brett statt
    // in der Kopfzeile (Opus-Review-Fund dieser PR): die Kopfzeile hat zwischen der grossen
    // Duellstand-Zahl und den Schachuhren keinen Platz mehr uebrig. Direkt unter dem Brett
    // (by+bw), NOCH VOR den Tischbeinen (die erst bei by+bw+16 einsetzen und ohnehin nur an
    // den beiden aeusseren Raendern liegen, nicht in der Mitte) bis kurz vor den
    // Mini-Brettern (deren Kachel bei ry-kw/2 beginnt, ry=H*0.80, NICHT bei H*0.80 selbst --
    // ry ist ihre MITTE, ein zweiter Opus-Review-Fund dieser PR: die erste Fassung nahm
    // H*0.80 faelschlich als Kachel-Oberkante und liess Q1 in die Mini-Bretter hineinlaufen).
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===fb};
      const brettFertig=fertig(pa)&&fertig(pb);
      if(brettFertig){
        // S-F1: `duellBrettPunkte()` statt des rohen `pa.vorteil`-Vorzeichens -- deckt neben
        // dem seltenen echten Punktgleichstand jetzt auch ein durch die Mannschaftstaktik
        // erzwungenes Remis (`u.schachRemis`) und ein auf Zeit entschiedenes Brett
        // (`u.zeitSieg`) ab, statt nur den internen `vorteil` zu lesen.
        const pkt=duellBrettPunkte(art,pa);
        return {fertig:true,text:pkt>0.5?"1":pkt<0.5?"0":"½",farbVar:pkt>0.5?"--home":pkt<0.5?"--away":null,fokus:i===fb};
      }
      const vLauf=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      return {fertig:false,text:(vLauf>0?"+":"")+vLauf,farbVar:null,fokus:i===fb};
    });
    zeichneMannschaftsLeiste(W/2,by+bw+4,Math.min(bw+80,bretter*46),leisteBoxen,14);

    // Q1 -- VERLAUFSKURVE unter dem Brett (Broadcast-Optik-Dokument 27-09, Abschnitt 3/4,
    // S-B3): macht aus dem Balken oben (Zustand) eine Geschichte (Verlauf) -- derselbe `a`,
    // Breite des Bretts, direkt unter der Mannschafts-Leiste, endet klar vor der
    // Mini-Bretter-Oberkante (H*0.80-24).
    zeichneVerlaufKurve(bx,by+bw+21,bw,26,a);

    // SCHACHUHREN ueber dem Brett: 3:00 Blitz, ein starker Zug kostet 8 s, ein
    // verpatzter 20 s — wer am Zug ist, hat die helle Uhr. `uhr()` selbst ist unveraendert
    // (jetzt schachUhrWert(), s. stepSchach()-Kommentar) — die ANZEIGE liest bevorzugt
    // u.vizUhrAnzeige (Ziel 5, M2: stepSchach() naehert sie stetig an denselben Wert an,
    // statt bei jedem Zug in 8er/20er-Spruengen zu springen — "sichtbar heruntertickend"),
    // mit Rueckfall auf den harten Wert, solange stepSchach() noch nie gelaufen ist (Pause
    // vor dem ersten "Kampf starten").
    const uhr=(u)=>schachUhrWert(u,art);
    const mmss=(t)=>Math.floor(t/60)+":"+String(Math.floor(t)%60).padStart(2,"0");
    const amZug=(halb%2===0)?a:b;
    [[a,bx+bw*0.25],[b,bx+bw*0.75]].forEach(([u,x])=>{
      const dran=u===amZug;
      const rest=u.vizUhrAnzeige!=null?u.vizUhrAnzeige:uhr(u);
      // S-B1 -- ZEITNOT-WARNFARBE (Broadcast-Optik-Dokument 27-09, Abschnitt 4, Prioritaet 1):
      // liest ausschliesslich `rest` (dieselbe bereits vorhandene Uhr-Anzeige wie vorher),
      // schreibt nichts -- reine Farbentscheidung nach Lichess-Vorbild (Dokument-Tabelle:
      // <60s Gelb-Rand, <30s Rot mit weissen Ziffern, <10s rot blinkend mit 2 Hz). `buehneT`
      // ist dieselbe bereits vorhandene, rein praesentationale Zeitbasis, die auch die
      // 3s-Fokus-Regie oben nutzt -- kein neuer Zustand, kein rr()-Aufruf.
      const rot=rest<30, gelb=!rot&&rest<60, kritisch=rest<10;
      const blinkAn=!kritisch||Math.floor(buehneT*4)%2===0;
      ctx.fillStyle=rot?(blinkAn?"#3a1414":"#160707"):(dran?"#f2e9d8":"#2a2233");
      ctx.fillRect(x-34,by-38,68,22);
      ctx.strokeStyle=rot?(blinkAn?"#ff6b5c":"#7a2620"):(gelb?"#e6c34d":"#000");
      ctx.lineWidth=rot?2.2:(gelb?1.8:1);
      ctx.strokeRect(x-34,by-38,68,22);
      ctx.font="700 14px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=rot?(blinkAn?"#fff":"#e0463c"):(dran?"#111":"#8a93a3");
      ctx.fillText(mmss(rest),x,by-27);
    });

    // DIE ZWEI SPIELER am Tisch (Sitz-Animation ist bewusst nicht Teil dieser Runde —
    // Chris/Fable-Entscheidung, s. Plan A.3/A.6 Schritt 5; blickAus() laesst sie ueber
    // ihre Seite ohnehin schon einander zugewandt stehen: Seite 0 blickt rechts, Seite 1
    // links, genau zueinander).
    // TAUZIEH-VERSATZ (Chris, 22.09., s. buehneTauziehVersatz()-Kommentar oben): dieselbe
    // Funktion, dieselben `v`/`maxV` wie der Bewertungsbalken zwei Zeilen ueber diesem
    // Kommentar — ein fuehrender Spieler rueckt naeher ans Brett, der zurueckliegende weiter
    // weg. 25px: die Zugliste beginnt bei bx+bw+34, Schwarz steht bei bx+bw+110 — selbst der
    // volle Vorruecke-Versatz (-25) laesst 51px Luft zur Zugliste; Weiss (bx-110) hat zur
    // Bewertungsbalken-Saeule (bx-42) bei vollem Versatz (+25) 43px Luft. Groesser waere an
    // dieser Geometrie schon knapp, s. PR-Beschreibung.
    const schachVersatzPx=25;
    const zug=buehneTauziehVersatz(v,maxV,schachVersatzPx);
    const py=by+bw*0.55;
    [[a,bx-110+zug,"--home","Weiß"],[b,bx+bw+110+zug,"--away","Schwarz"]].forEach(([u,x,farbVar,farbe])=>{
      const c=css(farbVar); ctx.fillStyle=c; ctx.globalAlpha=0.22; ctx.beginPath();ctx.ellipse(x,py+26,22,8,0,0,6.3);ctx.fill(); ctx.globalAlpha=1;
      // `true` (Ziel 5, A3) erzwingt dieselbe Weiche, die zeichneHeben() schon nutzt (s.
      // Kommentar dort): schaltet den istSchach()-Requisitenblock in zeichneSprite() frei
      // (die Schachuhr an der Hand, DISZIPLIN_PROP["speed-schach"]) und waehlt bei
      // u.lunge>0 die "shoot"-Ueberkopf-Pose statt eines Schwert-/Bogen-Schwungs.
      zeichneSprite(ctx,u,x,py,true);
      const schrift=(txt,dy,f,g)=>{ctx.font="400 "+g+"px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.lineWidth=3;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.strokeText(txt,x,py+dy);ctx.fillStyle=f;ctx.fillText(txt,x,py+dy);};
      schrift(u.n.length>16?u.n.slice(0,15)+"…":u.n,58,c,11); schrift(farbe+" · "+u.summe+" Pkt",72,"#8a93a3",8.5);
      // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
      // in Hoehe des Figuren-Schattens (py+26), nach aussen versetzt (weg vom Brett) --
      // ausserhalb der Schattenellipse (rx=22) und weit vor Bewertungsbalken/Zugliste.
      zeichneSpielerKachel(u,u===a?x-46:x+46,py+26,24,farbVar);
    });
    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Spieler des neu fokussierten Bretts (Broadcast-Optik-Dokument Abschnitt 3).
    zeichneBauchbinde("schach-"+fb,a,art,W/2,H-16,260);

    // ZUGLISTE rechts vom Brett — die letzten acht Halbzuege.
    ctx.textAlign="left"; ctx.font="400 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
    const von=Math.max(0,halb-8);
    for(let i=von;i<halb;i++){
      const z=partie.zuege[i]; if(!z)break;   // rundenN*2 == 20 Halbzuege je Partie; laeuft
      // rundenN je hoeher, endet die Zugliste hier still statt an z.slice() zu werfen.
      const zeile=Math.floor(i/2); const zieher=i%2===0?a:b; const idx=Math.floor(i/2)+partieNr*bnBlockN(art); const r=zieher.runden[idx];
      const gut=r&&r.ereignis===art.erfolgWort;
      // S-B4 -- dieselben ??/!!-Zeichen wie die Zielfeld-Annotation oben, aus demselben
      // `verlauf`-Vorzeichenvergleich, hier je Zeile der Zugliste wiederholt.
      const zvN=(idx>=0&&zieher.verlauf)?zieher.verlauf[idx]:0;
      const zvV=(idx>0&&zieher.verlauf)?zieher.verlauf[idx-1]:0;
      const zKipptBig=idx>0&&bnLokal(art,idx)>0&&Math.sign(zvN)!==Math.sign(zvV);
      const zSymbol=zKipptBig?(gut?"!!":"??"):(gut?"!":"?!");
      ctx.fillStyle=i===halb-1?"#f2e9d8":"#8a93a3";
      ctx.fillText((i%2===0?(zeile+1)+". ":"   …")+z.slice(0,2)+"–"+z.slice(2)+" "+zSymbol,bx+bw+34,by+10+(i-von)*13);
    }
    ctx.textAlign="center";

    // DIE ANDEREN BRETTER klein am unteren Rand — Kreise auf 48x48 px mit zwei
    // Textzeilen, wie die wartenden Paare beim Heben. Klick pinnt (schachPinUmschalten
    // ueber den #cv-Handler); die Rechtecke werden hier fuer den Trefftest gemerkt.
    schachMiniRects=[];
    const klein=[]; for(let i=0;i<bretter;i++){ if(i===fb)continue; klein.push(i); }
    const kq=6, kw=8*kq, ry=H*0.80, spanne=W-160;
    klein.forEach((i,k)=>{
      const [pa,pb]=paar(i); if(!pa||!pb)return;
      const rx=80+spanne*(klein.length>1?k/(klein.length-1):0.5);
      schachMiniRects.push({i,rx,ry,halbW:Math.max(kw/2,26),halbH:kw/2+22});
      // S-F2 -- "BILD": ein vorzeitig entschiedenes Brett dimmt sich in der Miniaturreihe
      // (reines ctx.globalAlpha, kein neuer Zustand, save/restore haelt es auf dieses eine
      // Brett begrenzt) und traegt den Zusatz "entschieden" in seiner Beschriftungszeile --
      // dieselbe Information, die auch die Kamera-Regie oben schon nutzt (u.vizSchachAufgegeben).
      const aufgegeben=!!pa.vizSchachAufgegeben;
      if(aufgegeben){ ctx.save(); ctx.globalAlpha=0.5; }
      // BUEHNE MEHR INHALT (29.11.): auch die Mini-Bretter zeigen die laufende Partie des Matches.
      const kNr=bnBloecke(art)>1?bnBlockVon(art,Math.max(pa.aktuell,pb.aktuell,0)):0;
      const kLok=(u)=>bnBloecke(art)>1?Math.max(0,Math.min(bnBlockN(art),u.aktuell+1-kNr*bnBlockN(art))):(u.aktuell+1);
      const P=SCHACH_PARTIEN[(i+kNr)%SCHACH_PARTIEN.length]; const h=kLok(pa)+kLok(pb); const {B:KB,letzter:kl}=schachStellung(P,h);
      zeichneSchachBrett(rx-kw/2,ry-kw/2,kq,KB,kl,false);
      if(i===schachPin){ ctx.strokeStyle="#f2d75a"; ctx.lineWidth=2; ctx.strokeRect(rx-kw/2-3,ry-kw/2-3,kw+6,kw+6); }
      const kv=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
      ctx.fillText("Brett "+(i+1)+" · "+pa.n.split(" ")[0]+" – "+pb.n.split(" ")[0]+(aufgegeben?" (entschieden)":""),rx,ry+kw/2+10);
      ctx.fillStyle=kv>0?css("--ok"):(kv<0?css("--crit"):"#8a93a3"); ctx.fillText((kv>0?"+":"")+kv+(bnBloecke(art)>1
        ?" · P"+(kNr+1)+" Zug "+Math.max(kLok(pa),kLok(pb))+"/"+bnBlockN(art)
        :" · Zug "+(Math.max(pa.aktuell,pb.aktuell)+1)+"/"+art.rundenN),rx,ry+kw/2+21);
      const bwk=kw, halb2=Math.min(bwk/2,(bwk/2)*Math.abs(kv)/maxV); ctx.fillStyle=css("--line"); ctx.fillRect(rx-bwk/2,ry+kw/2+26,bwk,3);
      ctx.fillStyle=kv>=0?css("--ok"):css("--crit"); ctx.fillRect(kv>=0?rx:rx-halb2,ry+kw/2+26,halb2,3);
      if(aufgegeben)ctx.restore();
    });

    // SCHWEBETEXTE nur fuer das Fokus-Brett, am jeweiligen Spieler.
    for(const f of floats){
      if(f._teilnehmer!==a.id&&f._teilnehmer!==b.id)continue;
      ctx.globalAlpha=Math.max(0,f.life); ctx.fillStyle=f.crit?css("--ok"):css("--ink"); ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      // +zug: derselbe Tauzieh-Versatz wie bei den Spieler-Sprites oben, damit der
      // Schwebetext ueber dem tatsaechlich gezeichneten Kopf schwebt statt an der alten,
      // unverschobenen Stelle.
      const x=(f._teilnehmer===a.id?bx-110:bx+bw+110)+zug; ctx.fillText(f.txt,x,py-30-((1-f.life)*20)); ctx.globalAlpha=1;
    }
  }

  // ================== BREAKING: EIGENE "CYPHER"-BUEHNE (Fable-Recherche 08.09.,
  // docs/design/breaking-folter-survival-visuelle-identitaet-recherche-08-09.md, und Opus-
  // Synthese docs/pm-briefings/opus-synthese-eiskunstlauf-breaking-08-09.md) ==================
  // Dritte bespoke Buehne nach exakt demselben Muster wie zeichneHeben()/zeichneSchach():
  // BUEHNE_ART.breaking.cypher schaltet zeichneBuehne() auf diese Funktion um. Uebersetzt
  // die kanonische, bereits produktive React/SVG-Buehne
  // (app/foundation/discipline-stage/arena/disciplines/breaking.tsx) 1:1 in Canvas-
  // Primitiven: vier Druck-Ringe (GEBROCHEN/SCHMERZGRENZE/STONE FACE/MIND FORTRESS,
  // breaking.tsx:62-67), ein pulsierender Survivor-Kern (breaking.tsx:123-139), neun
  // deterministische Boden-Risse (breaking.tsx:111-121, derselbe Zickzack-Stil wie der
  // gluehende Lava-Golem-Riss oben, :2302ff, nur ohne Feuerfarbe).
  //
  // EINZIGE bewusste Abweichung von breaking.tsx, ausdruecklich begruendet (Recherche
  // Abschnitt 3.3.C): breaking.tsx zeichnet einen einzelnen gemischten Ring aus bis zu N
  // Teams (offene Lobby, keine Teamtrennung noetig). Dieses Chassis ist ein festes
  // 6-gegen-6-Duell zweier Seiten (art.jeSeite) -- ein gemischter Ring wuerde die
  // Team-Zugehoerigkeit unkenntlich machen, die die bestehende Zwei-Reihen-Ansicht heute
  // klar zeigt. Loesung: zwei Halbkreise statt zwei Reihen, Heim links (100-260 Grad),
  // Gast rechts (-80-80 Grad), innerhalb der eigenen Haelfte nach Index verteilt (derselbe
  // "13er-Schritt gegen Klumpen" wie breaking.tsx:52, auf sechs statt N Positionen
  // heruntergerechnet). Radius bleibt exakt breaking.tsx's Formel (Naehe zum Zentrum
  // proportional zum Punktestand) -- hier ueber die im Motor bereits vorhandene
  // maxSumme-Normierung (:11654/:11615, dieselbe Zahl, die die Punktesaeule der anderen
  // acht Buehnen-Disziplinen relativ zum Feld haelt) statt eines eigenen finalMax.
  //
  // REIN PRAESENTATIONAL, exakt wie zeichneHeben() (s. Kommentar dort): liest ausschliesslich
  // bereits vorhandene Felder (u.summe/u.side/u.aktuell/u.runden/u.lunge/u.n/u.groesse/
  // u.id, art.rundenN/art.erfolgWort/art.failWort), schreibt nichts Neues auf TEILNEHMER.
  // disziplinProbe()/miss-alle-disziplinen.mjs rufen stepBuehne() weiterhin direkt mit
  // festem 1/60 auf, lesen buehneAkt/buehneT nie fuer die Wertung und durchlaufen diese
  // Zeichenfunktion nie -- Rangtreue bleibt unberuehrt.
  // BODENSTAUB (Ziel 4, Opus-Plan 7.1/7.2, urspruenglich nur fuer Breaking beim Aufbaeumen
  // [vizMove===2]) -- ein paar kleine, deterministisch aus u.id/buehneT berechnete Punkte am
  // Fusspunkt, dieselbe "keine Partikel-Arrays, nur billige Sinusformen"-Idee wie
  // zeichnePartikelEffekt() in zeichneSprite (s. dort). AUF MODULEBENE GEHOBEN (PR S2,
  // Talentshow-Konzept 17.09. Abschnitt 5, Punkt 4: "zeichneBodenstaub aus zeichneBreaking()
  // in eine gemeinsame Hilfsfunktion heben, damit keine Kopie entsteht") -- Showcase
  // benutzt dieselbe Funktion fuer den Kraftakt-Stampfer UND die Akrobatik-Landung
  // (s. zeichneActKraftakt/zeichneActAkrobatik weiter unten). War bis zu dieser PR eine
  // lokale Closure INNERHALB zeichneBreaking(); Koerper/Aufrufstelle in zeichneBreaking()
  // unveraendert, nur die Definition ist umgezogen -- bit-identisch fuer Breaking selbst.
  function zeichneBodenstaub(fx,fy,id){
    // PixelLab-Staubwolke (17.11., fx_bodenstaub, Schleife 0,6 s); Rueckfall: die fuenf Punkte unten.
    if(zeichneFxBild("fx_bodenstaub",fx,fy,(buehneT/0.6+id*0.37)%1,null,1.25))return;
    ctx.fillStyle="#cbb98a";
    for(let i=0;i<5;i++){
      const ph=buehneT*6+id*1.7+i*1.3;
      const lauf=(ph%1);
      const wx=fx+Math.cos(id+i)*10*lauf, wy=fy-4*lauf*(1-lauf)*4;
      ctx.globalAlpha=0.5*(1-lauf);
      ctx.beginPath(); ctx.arc(wx,wy,1.6,0,6.2832); ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function zeichneBreaking(art){
    if(!TEILNEHMER.length)return;
    const cx=W/2, cy=H*0.54, rOut=Math.min(W*0.46,H*0.44), rIn=rOut*0.14, KY=0.82;
    // `paar` wird hier vorgezogen (frueher erst kurz vor Rang 1 berechnet), weil B3
    // (Herzschlag statt Beat, s.u.) den Ertragenden schon fuer den Kern-Puls braucht, der
    // VOR Rang 1 gezeichnet wird -- dieselbe reine, seiteneffektfreie Funktion, nur einmal
    // statt zweimal aufgerufen.
    const paar=cypherPaar();
    // B3 (Herzschlag statt Beat, Broadcast-Optik-Recherche 27.09., Klasse A): der feste
    // 100-BPM-Takt (BREAKING_BPM, ein Breakdance-Ueberbleibsel, s. CLAUDE.md) wird fuer den
    // GAUNTLET durch den Herzschlag DES ERTRAGENDEN ersetzt -- 70 BPM bei vollen HP, 150 BPM
    // kurz vor 0 (gauntletHerzschlagBpm(), dieselbe Formel wie in stepGauntletHp() fuer den
    // Ton). Ausserhalb des Gauntlets (falls je ein anderes Cypher-Chassis existiert) bleibt
    // BREAKING_BPM unveraendert bestehen. Reine Anzeige: liest nur bereits enthuellten HP-
    // Stand (gauntletHpJetzt(), reveal-gegatet), schreibt nichts.
    const bpmJetzt=(art.gauntlet&&paar&&paar.ertraeger)?gauntletHerzschlagBpm(paar.ertraeger):BREAKING_BPM;
    // BRUCHGEFAHR (B3): unter 30% HP zieht sich die Vignette zusammen, das Publikum wird im
    // Ton leiser (Stille vor dem Bruch) und die Schrift auf der Tafel des Ertragenden wird
    // rot -- die Uebersetzung von "wird er aufgeben?" in ein Koerpersignal.
    const bruchgefahr=!!(art.gauntlet&&paar&&paar.ertraeger
      &&Math.max(0,gauntletHpJetzt(paar.ertraeger))/(paar.ertraeger.hpMax||GAUNTLET_HP_MAX)<0.3);

    // A. Grundflaeche: vollflaechiger radialer Verlauf, 1:1 aus breaking.tsx's brkBg-Gradient
    // (Canvas createRadialGradient statt SVG radialGradient) -- UEBER bodenBuehne()s eigenem
    // Verlauf (schon dunkel-violett, :11625ff): radikalisiert die vorhandene Buehnenfarbe,
    // statt eine neue gegen eine neutrale Flaeche durchzusetzen (Recherche Abschnitt 3.1).
    const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,rOut*1.5);
    bg.addColorStop(0,"hsl(275 55% 22%)");
    bg.addColorStop(0.55,"hsl(278 50% 13%)");
    bg.addColorStop(1,"hsl(280 45% 7%)");
    // KULISSE (Kulissen-Integration 07.11.): liegt der Kerker der PixelLab-Szene darunter, kommt der
    // violette Verlauf nur durchscheinend darueber -- die Folter-Stimmung bleibt, der Ort wird sichtbar.
    // Batch 12 (08.11., Kulissen-Audit Rang 6): 45 % -> 20 %. Bei 45 % lag ein Schleier ueber der
    // Szene, Fackeln und Publikum waren nur Schemen; das Licht (Fackelglut, Lichtinsel auf dem Rund)
    // steckt jetzt in der Kulisse selbst (scripts/baue-kulisse-buehnen.py, breaking_licht()).
    if(kulisseSichtbar())ctx.globalAlpha=0.2;
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=1;

    // B. Vier Druck-Ringe, exakt breaking.tsx:62-67s vier Zonen und Radien.
    const zonen=[[1.0,"GEBROCHEN"],[0.72,"SCHMERZGRENZE"],[0.46,"STONE FACE"],[0.22,"MIND FORTRESS"]];
    for(const [f,label] of zonen){
      const rr=rIn+(rOut-rIn)*f;
      ctx.setLineDash([4,8]); ctx.strokeStyle="rgba(214,150,255,.16)"; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.ellipse(cx,cy,rr,rr*KY,0,0,6.2832); ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign="center"; ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle="rgba(214,170,255,.5)";
      ctx.fillText(label,cx,cy-rr*KY-3);
    }

    // Boden-Risse -- neun deterministische Zickzack-Pfade vom Kern nach aussen (fester
    // Index statt Math.random(), dieselbe Idee wie breaking.tsx:111-121), damit die Buehne
    // bei jedem Redraw identisch aussieht.
    ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=1.4;
    for(let i=0;i<9;i++){
      const a=(i/9)*Math.PI*2+0.4;
      const r1=rIn+6, r2=rOut*(0.6+((i*37)%40)/100);
      const mx=cx+Math.cos(a)*(r1+r2)*0.5+(((i*53)%20)-10);
      const my=cy+Math.sin(a)*(r1+r2)*0.5*KY;
      ctx.beginPath();
      ctx.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1*KY);
      ctx.quadraticCurveTo(mx,my,cx+Math.cos(a)*r2,cy+Math.sin(a)*r2*KY);
      ctx.stroke();
    }

    // Survivor-Kern (Zentrum) -- pulsierend ueber buehneT (bereits vorhandene Motor-Zeit,
    // kein neuer Zustand, dieselbe Idee wie zeichneHeben()s buehneAkt-getriebene Animation).
    // AUF EINE 4-SCHLAG-PHRASE GERASTERT (Ziel 4, Plan 7.4), seit B3 (27.09.) im Gauntlet
    // nach `bpmJetzt` statt der festen BREAKING_BPM -- derselbe Takt, den die Druckachse
    // (`takt` unten) und der Geraet-Schwung des Peinigers referenzieren.
    const PULS_PERIODE=60/bpmJetzt*4;
    const puls=0.5+0.5*Math.sin(buehneT*2*Math.PI/PULS_PERIODE);
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,rIn*2.4);
    glow.addColorStop(0,"rgba(214,150,255,"+(0.5*puls).toFixed(3)+")");
    glow.addColorStop(1,"rgba(214,150,255,0)");
    ctx.fillStyle=glow;
    ctx.beginPath(); ctx.ellipse(cx,cy,rIn*2.4,rIn*2.4*KY,0,0,6.2832); ctx.fill();
    ctx.setLineDash([6,5]); ctx.lineWidth=1.6; ctx.strokeStyle="#f2d75a";
    ctx.globalAlpha=0.5+0.5*puls;
    ctx.beginPath(); ctx.ellipse(cx,cy,rIn,rIn*KY,0,0,6.2832); ctx.stroke();
    ctx.globalAlpha=1; ctx.setLineDash([]);
    ctx.font="900 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a"; ctx.textAlign="center";
    ctx.fillText("SURVIVOR · UNBROKEN",cx,cy-rIn*KY-8);

    // Feld-Wasserzeichen, wie breaking.tsx:142-146.
    ctx.textAlign="left"; ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
    ctx.fillStyle="rgba(214,170,255,.55)"; ctx.fillText("BREAKING",16,24);

    // FLECKEN UM DEN FOLTERPLATZ (13.09.). Sieben deterministisch aus dem Index berechnete,
    // sehr dunkle Rotflecken rund um die Mitte -- derselbe Determinismus-Grundsatz wie bei den
    // Boden-Rissen oben (fester Index statt Math.random(), kein Geflacker). Das ist der
    // billigste mögliche Hinweis darauf, WAS hier in der Mitte passiert, und er kostet sieben
    // Ellipsen.
    ctx.fillStyle="rgba(96,10,16,.30)";
    for(let i=0;i<7;i++){
      const a=i*2.39996, rr=rIn*1.2+((i*61)%40)/40*rIn*2.2;
      ctx.beginPath();
      ctx.ellipse(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*KY,5+((i*29)%7),3+((i*17)%4),a,0,6.2832);
      ctx.fill();
    }

    // DER PFAHL IN DER MITTE (Nur-PixelLab-Audit 17.11., 0 Gen.): der bezahlte PixelLab-Bindepfahl
    // `breaking_pfahl` steht auf dem Folterplatz, der Fuss auf derselben Bodenlinie wie die Fuesse
    // eines Duellanten in der Mitte (o.y+19). Er wird VOR beiden Raengen gezeichnet: tritt der
    // Ertragende in die Mitte, steht er vor dem Pfahl, statt von ihm verdeckt zu werden. Reine
    // Kulisse, kein Zustand. Fehlt das Bild, bleibt die Mitte wie bisher leer.
    if(aDa("breaking_pfahl")){
      ctx.save(); ctx.imageSmoothingEnabled=false;
      ctx.drawImage(aBild.breaking_pfahl,Math.round(cx-14),Math.round(cy+21-64),28,64);
      ctx.restore();
    }

    // ================== C. ZWEI RÄNGE STATT ZWÖLF GLEICHER (13.09.) ==================
    // Chris' Befund an der alten Fassung, woertlich: „so ist das weird wenn alle im kreis
    // stehen in der mitte kurz rein ploppen und dann punkte raus kommen. Du verstehst was ich
    // meine? speed schach takeshi spurt usw sind wirklich gut und unique und man erkennt sie
    // sofort - hier wird es schwer bei breaking es hervorzuheben."
    //
    // Der Befund ist richtig, und er lag NICHT an der Mechanik: stepCypher() markiert laengst
    // genau einen Aktiven. Er lag daran, dass dieser eine im Bild nichts hatte, was ihn von den
    // elf anderen unterschied ausser einem etwas kleineren Radius -- und dass ihm niemand
    // GEGENUEBERSTAND. Zwoelf gleich grosse, gleich helle, gleich beschriftete Figuren sind
    // zwoelf Unbeteiligte; ein Zweikampf braucht zwei Beteiligte und zehn Zuschauer.
    //
    // Diese Fassung zeichnet deshalb in zwei Raengen:
    //   RANG 1 (zehn): klein (0,72), unbeschriftet, am aeusseren Ring, anschliessend von einer
    //           Vignette zusaetzlich abgedunkelt -- Publikum, kein Mitspieler.
    //   RANG 2 (zwei): das Paar aus cypherPaar(), in voller Groesse und Helligkeit, NACH der
    //           Vignette gezeichnet (also unabgedunkelt), mit Namensschild, Rolle, Haltung,
    //           Folterwerkzeug und einer Druckachse zwischen beiden.
    // Die Vignette ist bewusst das Mittel der Wahl statt globalAlpha auf den Sprites:
    // zeichneSprite() setzt fuer Effekt-/Partikelfiguren (EFFEKT_ARTEN) intern selbst
    // globalAlpha und stellt es auf 1 zurueck -- ein von aussen gesetztes Alpha ueberlebt das
    // nicht zuverlaessig. Eine Flaeche darueber schon.
    // (`paar` steht bereits oben, vor dem Survivor-Kern-Puls, s. B3-Kommentar dort.)
    const maxSumme=Math.max(1,...TEILNEHMER.map(u=>u.summe));
    // Fuehrer = Survivor: kleinster Radius, also die hoechste Summe -- derselbe Rang-1-
    // Begriff wie breaking.tsx:158 (t.rank===1).
    let fuehrer=TEILNEHMER[0];
    for(const u of TEILNEHMER)if(u.summe>fuehrer.summe)fuehrer=u;
    const grad=Math.PI/180;
    const hemis=[[0,100*grad,260*grad],[1,-80*grad,80*grad]];
    // POSITIONEN einmal fuer alle zwoelf bestimmen, damit beide Raenge und die Druckachse
    // dieselben Koordinaten benutzen statt sie zweimal auszurechnen.
    // POSITION AUS stepCypher() (Ziel 4, Plan 7.1): u.vizA/u.vizR statt Score-Radius und
    // Index-Permutation -- der Radius ist Choreografie (rOut im Ring, ~0 in der Mitte), nicht
    // mehr der Score. Fallback nur fuer den allerersten Redraw VOR dem ersten
    // stepBuehne()-Aufruf (reset() zeichnet einmal vor dem ersten step).
    const orte=new Map();
    for(const [side,startA,endA] of hemis){
      const g=TEILNEHMER.filter(u=>u.side===side);
      const n=Math.max(1,g.length);
      g.forEach((u,i)=>{
        const perm=(i*13)%n;
        const frac=n>1?perm/(n-1):0.5;
        const a=u.vizA!=null?u.vizA:startA+(endA-startA)*frac;
        const radius=u.vizR!=null?u.vizR:rOut-(u.summe/maxSumme)*(rOut-rIn);
        orte.set(u,{a,radius,x:cx+Math.cos(a)*radius,y:cy+Math.sin(a)*radius*KY});
      });
    }
    const farbeVon=(u)=>u.side===0?css("--home"):css("--away");

    // ---------- RANG 1: die zehn Zuschauer am Ring ----------
    // TEAM-FEIER (Konzept team-publikum-feiermomente 3.2): die Zuschauer der Seite, deren
    // Gegner gerade gebrochen ist, huepfen (teamFeierHaltung().dy, in Bildschirm-Pixeln vor der
    // 0,72-Skalierung); die Gegenseite sackt kurz ein (h.sackt steckt schon in h.dy). Ohne
    // laufende Feier ist h.dy===0 und h.pose===false -- dann wird Zeichen fuer Zeichen derselbe
    // Aufruf mit demselben echten `u` gemacht wie vorher. Die Pose geht nur ueber den
    // Stellvertreter (teamFeierSpriteArg), nie ueber ein Feld an `u`. Die hier huepfenden
    // Figuren bleiben bewusst UNTER der Vignette (der Ring tritt zurueck, die Mitte bleibt vorn).
    teamFeierFarbenLesen();
    for(const u of TEILNEHMER){
      if(istDuellant(u,paar))continue;
      const o=orte.get(u); if(!o)continue;
      const fussY=o.y+19;
      const h=teamFeierHaltung(u);
      ctx.fillStyle=farbeVon(u); ctx.globalAlpha=0.16;
      ctx.beginPath(); ctx.ellipse(o.x,fussY,11,4,0,0,6.2832); ctx.fill();
      ctx.globalAlpha=1;
      ctx.save();
      ctx.translate(o.x,fussY+h.dy); ctx.scale(0.72,0.72); ctx.translate(-o.x,-fussY);
      zeichneSprite(ctx,(h.pose&&TEAM_FEIER_JUBEL_BILD!=null)?teamFeierSpriteArg(u,h,true):u,o.x,o.y);
      ctx.restore();
      // Die Krone gehoert dem Punktbesten, auch wenn der gerade nur zusieht. Ohne diesen Zweig
      // verschwaende sie in jedem Frame, in dem der Fuehrende nicht zufaellig im Paar steht --
      // und das ist der Normalfall (zwei von zwoelf).
      if(u===fuehrer){
        ctx.font="13px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
        ctx.fillText("👑",o.x,o.y-28+h.dy);
      }
    }

    // ---------- DIE VIGNETTE: der Ring tritt zurueck, die Mitte tritt vor ----------
    // Ein einziger radialer Verlauf ueber die ganze Flaeche, in der Mitte durchsichtig, zum
    // Rand hin fast schwarz. Er dunkelt die zehn Zuschauer UND alles andere am Rand ab; die
    // beiden Duellanten werden danach gezeichnet und bleiben deshalb voll hell. Das ist der
    // gesamte "Fokus"-Mechanismus dieser Buehne -- ein Fill, kein Zustand.
    //
    // BRUCHGEFAHR (B3, Broadcast-Optik-Recherche 27.09.): unter 30% HP zieht sich die
    // Vignette sichtbar zusammen und faerbt sich rot -- die Uebersetzung von "wird er
    // aufgeben?" in ein Koerpersignal, im selben Herzschlag-Takt wie der Survivor-Kern
    // (`puls`, s.o.).
    const vigInnenSkala=bruchgefahr?(0.30-0.09*(0.5+0.5*puls)):0.30;
    const vig=ctx.createRadialGradient(cx,cy,rOut*vigInnenSkala,cx,cy,rOut*1.25);
    if(bruchgefahr){
      vig.addColorStop(0,"rgba(60,4,4,0)");
      vig.addColorStop(0.55,"rgba(56,4,6,.52)");
      vig.addColorStop(1,"rgba(20,2,4,.86)");
    } else {
      vig.addColorStop(0,"rgba(6,3,10,0)");
      vig.addColorStop(0.55,"rgba(6,3,10,.42)");
      vig.addColorStop(1,"rgba(6,3,10,.78)");
    }
    ctx.fillStyle=vig; ctx.fillRect(0,0,W,H);
    if(bruchgefahr){
      ctx.font="900 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="alphabetic";
      ctx.globalAlpha=0.55+0.45*puls; ctx.fillStyle="#ff3b3b";
      ctx.fillText("BRUCHGEFAHR",cx,H*0.78);
      ctx.globalAlpha=1;
    }

    // ---------- DIE FOLTERBANK: zehn Geraete, eskalierend ----------
    // Chris: „dass da so ein tisch ist mit 10 folterinstrumenten und die charaktere nutzen die
    // dann sogar und gehen zum tisch nehmen sie auf step by step und sie werden immer
    // schlimmer". Der Tisch steht im VORDERGRUND (nach der Vignette gezeichnet, also nicht
    // abgedunkelt) am unteren Rand -- dort, wo bei dieser Buehne ohnehin nichts steht.
    // Stufe = Durchgang des gerade Ertragenden (s. folterStufe oben). Die Leiter ist immer
    // vollstaendig zu sehen: was schon dran war, ist ausgegraut; was noch kommt, steht dunkel
    // bereit. Genau das macht „es wird immer schlimmer" ueberhaupt sichtbar.
    //
    // B4.1 (Broadcast-Optik-Recherche 27.09., Klasse A): `gauntletZugImBout()` statt
    // `paar.ertraeger.aktuell` -- die Stufe gehoert zum LAUFENDEN KAMPF, s. Kommentar dort.
    // Bei art.rundenN=8 erreicht ein Kampf, der laenger als acht eigene Zuege dauert, damit
    // wieder den Hammer (statt schon beim ersten Anschlag des naechsten Kampfes dort zu
    // kleben) -- exakt dieselbe Skalierung wie zuvor, nur pro Kampf statt pro Karriere.
    // B1/B5 (Fable 30.09., Paket 3): die ANZEIGE liest jetzt dieselbe Stufe, die der Zug
    // tatsaechlich BENUTZT hat (`r.stufe`, von baueGauntlet() je Runde mitgefuehrt, s.
    // Kommentar dort) -- vorher rechnete die Anzeige `folterStufe(gauntletZugImBout(...))`
    // unabhaengig neu und haette eine B5-Provokation (die das Geraet einen Zug frueher
    // wechseln laesst) nicht gezeigt. Vor der allerersten Enthuellung (noch keine Runde
    // gezogen) faellt die Anzeige auf die alte Herleitung zurueck, exakt wie zuvor.
    const ertragerZugFolter=paar&&paar.ertraeger?gauntletZugJetzt(paar.ertraeger):null;
    const stufe=ertragerZugFolter&&ertragerZugFolter.stufe!=null?ertragerZugFolter.stufe
      :(paar&&paar.ertraeger?folterStufe(gauntletZugImBout(paar.ertraeger,paar.ertraeger.aktuell),art.rundenN):0);
    const geraet=FOLTER_GERAETE[stufe];
    const folterFarbe=FOLTER_FAMILIE_FARBE[geraet.familie]||"#f2d75a";
    const geraetProvoziert=!!(ertragerZugFolter&&ertragerZugFolter.provoziert);
    const tischB=Math.min(W*0.84,920), tischX=cx-tischB/2, tischY=H-24;
    const fachB=tischB/FOLTER_GERAETE.length;
    ctx.fillStyle="#2c2129"; ctx.fillRect(tischX,tischY,tischB,9);
    ctx.fillStyle="#4a3a45"; ctx.fillRect(tischX,tischY,tischB,2);
    ctx.fillStyle="#1a1319";
    ctx.fillRect(tischX+10,tischY+9,8,10); ctx.fillRect(tischX+tischB-18,tischY+9,8,10);
    for(let i=0;i<FOLTER_GERAETE.length;i++){
      const fx=tischX+fachB*(i+0.5), fy=tischY-11;
      if(i===stufe){
        // In Benutzung: leerer Platz, golden markiert -- das Geraet ist gerade in der Faust
        // des Peinigers (unten gezeichnet), nicht auf dem Tisch.
        ctx.setLineDash([3,3]); ctx.strokeStyle="rgba(242,215,90,.9)"; ctx.lineWidth=1.3;
        ctx.strokeRect(fx-fachB*0.36,fy-12,fachB*0.72,24); ctx.setLineDash([]);
        // B4.2: die aktive Stufe traegt ihre Qual-Zahl GROSS (Doku B4.2), im Tisch selbst
        // (goldene Schrift auf dem dunklen Holz), statt sie mit den uebrigen neun kleinen
        // Zahlen zu verwechseln.
        ctx.font="800 7px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText(qualAnzeige(QUAL_ZAHLEN[i]),fx,tischY+4.5);
        continue;
      }
      ctx.save();
      // Schon benutzt: ausgegraut und schwach. Kommt noch: fast voll sichtbar -- WEIL der Blick
      // nach rechts auf das gehen soll, was noch bevorsteht.
      // PERFORMANCE (Review 16.11.): das Ausgrauen lief als `ctx.filter="grayscale(1)"` je Bild und
      // Geraet (Breaking 13,9 -> 48 Bilder/s ohne Filter, Software-Rendering). Jetzt wird jedes
      // benutzte Geraet EINMAL entsaettigt vorgerendert (folterGeraetGrau) und je Bild nur noch als
      // Bild gezeichnet. Gleiche Alpha-Staffel, gleiche Lage, gleiches Aussehen.
      ctx.translate(fx-fachB*0.32,fy); ctx.scale(0.95,0.95);
      if(i<stufe){
        const gg=folterGeraetGrau(i);
        ctx.drawImage(gg.cv,-gg.ox,-gg.oy,gg.cv.width/gg.s,gg.cv.height/gg.s);
      } else {
        ctx.globalAlpha=0.82;
        FOLTER_GERAETE[i].zeichne(ctx);
      }
      ctx.restore();
      // B4.2 (Broadcast-Optik-Recherche 27.09., Klasse A): QUAL-ZAHL je Geraet, klein, im
      // Tischbrett selbst -- "die Leiter wird damit zur Zahl, die man vorher sieht" (Doku).
      // Ausdruecklich KEINE Schadenszahl/kein "+X%" (Doku-Wortlaut), rein die aufsteigende
      // Reihe aus QUAL_ZAHLEN, in derselben Grau-/Hell-Staffelung wie das Geraet daneben.
      ctx.save();
      ctx.globalAlpha=i<stufe?0.22:0.55;
      ctx.font="600 6px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(qualAnzeige(QUAL_ZAHLEN[i]),fx,tischY+4.5);
      ctx.restore();
    }
    ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    // B1 (Paket 3): der Geraetename traegt jetzt die FAMILIENFARBE statt des einheitlichen
    // Golds (ZERMUERBUNG blau, HIEB orange, WUCHT rot, s. FOLTER_FAMILIE_FARBE oben) -- "man
    // soll sehen, welcher Kanal hier gerade geprueft wird", ohne eine Zahl lesen zu muessen.
    ctx.font="800 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle=folterFarbe;
    ctx.fillText(geraet.name+"  ·  STUFE "+(stufe+1)+"/"+FOLTER_GERAETE.length+"  ·  QUAL "+qualAnzeige(QUAL_ZAHLEN[stufe]),cx,tischY-30);
    ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(214,170,255,.6)";
    ctx.textAlign="left"; ctx.fillText("FOLTERBANK",tischX,tischY-30);
    // B5 (Paket 3): "gib mir die Saege" -- sichtbarer Hinweis, dass der Ertragende selbst zu
    // diesem haerteren Geraet provoziert hat (hohes WAGNIS), statt dass die Leiter von allein
    // dorthin gelangt waere.
    if(geraetProvoziert){
      ctx.font="800 8px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#ff9a4a";
      ctx.textAlign="right"; ctx.fillText("PROVOZIERT",tischX+tischB,tischY-30);
    }

    // ---------- RANG 2: die beiden, um die es gerade geht ----------
    const ertraeger=paar?paar.ertraeger:null, peiniger=paar?paar.peiniger:null;

    // DRUCKACHSE: drei Winkel, die vom Peiniger auf den Ertragenden zeigen, im Takt
    // pulsierend. Sie beantwortet die Frage, die das alte Bild offen liess -- WER setzt hier
    // gerade WEM zu.
    if(ertraeger&&peiniger&&ertraeger.vizPhase!=="ring"){
      const a=orte.get(peiniger), b=orte.get(ertraeger);
      if(a&&b){
        const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy)||1;
        const ux=dx/len, uy=dy/len, nx=-uy, ny=ux;
        const takt=0.45+0.55*Math.abs(Math.sin(buehneT*Math.PI*bpmJetzt/60));
        ctx.strokeStyle="#ff5a4a"; ctx.lineWidth=1.6; ctx.lineCap="round";
        ctx.globalAlpha=0.30*takt;
        ctx.beginPath(); ctx.moveTo(a.x+ux*22,a.y+uy*22); ctx.lineTo(b.x-ux*20,b.y-uy*20); ctx.stroke();
        ctx.globalAlpha=0.75*takt;
        for(let k=0;k<3;k++){
          const t=0.42+k*0.16, px=a.x+dx*t, py=a.y+dy*t;
          ctx.beginPath();
          ctx.moveTo(px-ux*5+nx*5,py-uy*5+ny*5);
          ctx.lineTo(px+ux*4,py+uy*4);
          ctx.lineTo(px-ux*5-nx*5,py-uy*5-ny*5);
          ctx.stroke();
        }
        ctx.globalAlpha=1; ctx.lineCap="butt";
      }
    }

    // Ein Duellant, vollstaendig gezeichnet: Schatten, Haltung, Sprite, Ausgangsring,
    // Namensschild. `rolle` ist "ertraegt" oder "peinigt" -- die einzige Unterscheidung, aus
    // der alles Weitere folgt.
    const zeichneDuellant=(u,rolle)=>{
      const o=orte.get(u); if(!o)return;
      const x=o.x, y=o.y, radius=o.radius;
      const fussY=y+19; // derselbe Bodenpunkt, an dem der Schatten schon immer sass
      const c=farbeVon(u);
      const phase=u.vizPhase||"ring";
      // Schatten-Streckung (Plan 7.2): je naeher am Zentrum, desto mehr Bewegungs-"Zug".
      const naeheZumKern=phase==="ring"?0:Math.max(0,1-radius/rOut);
      const streckX=16*(1+naeheZumKern*0.7), streckY=6*(1-naeheZumKern*0.3);
      ctx.save();
      ctx.translate(x,fussY);
      ctx.fillStyle=c; ctx.globalAlpha=0.24;
      ctx.beginPath(); ctx.ellipse(0,0,streckX,streckY,0,0,6.2832); ctx.fill();
      ctx.globalAlpha=1;
      ctx.restore();

      // Standlicht: ein Kegel unter dem Duellanten, damit die zwei auch dann aus dem Feld
      // herausstechen, wenn gerade niemand in der Mitte steht. Der Ertragende bekommt das
      // hellere -- er steht im Scheinwerfer, das ist die ganze Idee des SURVIVOR-Kerns.
      const hell=rolle==="ertraegt";
      const lichtG=ctx.createRadialGradient(x,y+4,0,x,y+4,hell?46:34);
      lichtG.addColorStop(0,hell?"rgba(255,232,150,.34)":"rgba(255,90,74,.18)");
      lichtG.addColorStop(0.6,hell?"rgba(242,215,90,.14)":"rgba(255,90,74,.07)");
      lichtG.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=lichtG;
      ctx.beginPath(); ctx.ellipse(x,y+4,hell?46:34,hell?34:22,0,0,6.2832); ctx.fill();

      // D. HALTUNGEN. Ausschliesslich Canvas-Transformationen um den Bodenpunkt (fussY),
      // keine neuen Sprite-Blaetter, keine Aenderung an zeichneSprite()/u.down/u.lunge.
      //
      // 13.09.: die vier Breakdance-Posen (Toprock/Footwork/Windmill/Freeze) sind ERSETZT.
      // Die alte vizMove===2-Pose liess die Figur mit ctx.rotate(buehneT*9+u.id) um den
      // Fusspunkt KREISEN -- ein Windmill, und damit die eine Zeile, die das ganze Bild
      // „wie breakdance" aussehen liess. Ersetzt durch vier Reaktionen auf Schmerz.
      ctx.save();
      if(rolle==="ertraegt"){
        if(phase==="throwdown"){
          if(u.vizMove===0){
            // Standhalten: aufrecht, aber im Zittern -- hochfrequent, winzige Amplitude.
            ctx.translate(Math.sin(buehneT*46+u.id)*1.3,0);
          } else if(u.vizMove===1){
            // Zusammenkruemmen: in sich zusammensacken, um den Bodenpunkt gestaucht.
            ctx.translate(x,fussY); ctx.scale(1.04,0.80); ctx.translate(-x,-fussY);
          } else if(u.vizMove===2){
            // Aufbaeumen: der Oberkoerper reisst nach hinten, die Fuesse bleiben stehen --
            // eine begrenzte Kippung um den Fusspunkt, KEINE volle Rotation.
            ctx.translate(x,fussY);
            ctx.rotate(-0.34*Math.abs(Math.sin(buehneT*10+u.id)));
            ctx.translate(-x,-fussY);
            zeichneBodenstaub(x,fussY,u.id);
          } else {
            // Steingesicht: vollkommen reglos. Absichtlich KEINE Transformation -- in einem
            // Bild, in dem alles andere wackelt, ist Stillstand die auffaelligste Haltung.
          }
        } else if(phase==="freeze"){
          // Ausgang „haelt stand": aufgerichtet, Kinn hoch.
          ctx.translate(x,fussY); ctx.rotate(-0.10); ctx.translate(-x,-fussY);
        } else if(phase==="rueckzug"){
          // Ausgang „bricht ein": sackt weg und taumelt aus der Mitte.
          ctx.translate(x,fussY); ctx.scale(1,0.78); ctx.rotate(0.26); ctx.translate(-x,-fussY);
          ctx.translate(Math.sin(u.vizPhaseT*40+u.id)*2.5,0);
        }
      } else {
        // Der Peiniger lehnt sich in den Schlag hinein, waehrend sein Gegenueber aushaelt.
        const zusetzen=ertraeger&&ertraeger.vizPhase==="throwdown";
        const neig=(u.side===0?1:-1)*(zusetzen?0.16:0.06);
        ctx.translate(x,fussY); ctx.rotate(neig); ctx.translate(-x,-fussY);
      }
      zeichneSprite(ctx,u,x,y);
      ctx.restore();

      // DAS GERAET IN DER FAUST (nur der Peiniger). Dieselbe zeichne()-Funktion wie auf dem
      // Tisch, nur in ein anderes Frame gestellt: Ursprung = Hand, +x zeigt zum Gegenueber
      // (Spiegelung ueber das Vorzeichen der x-Skalierung), Drehung = Ausholen im Takt.
      if(rolle==="peinigt"){
        const dir=u.side===0?1:-1;
        const zusetzen=ertraeger&&ertraeger.vizPhase==="throwdown";
        const schwung=zusetzen
          ? -0.95+1.75*Math.abs(Math.sin(buehneT*Math.PI*bpmJetzt/60))
          : -0.60;
        ctx.save();
        ctx.translate(x+dir*11,y+2);
        ctx.scale(dir*1.05,1.05);
        ctx.rotate(schwung);
        geraet.zeichne(ctx);
        ctx.restore();
      }

      // Erfolg/Fehlschlag-Ringe, aus u.vizPhase (stepCypher) gelesen -- exakt, weil vizPhase
      // die Zustandsmaschine ist, die diese Ausgaenge ueberhaupt erst erzeugt
      // (u.runden[u.aktuell].ereignis gegen art.erfolgWort/art.failWort, s. dort).
      if(phase==="freeze"){
        // N-Fix (PR 0.4 #3): Divisor an FREEZE_T (0,15s, s. stepCypher) angeglichen.
        const p=Math.max(0,1-u.vizPhaseT/FREEZE_T);
        ctx.globalAlpha=0.75*p; ctx.strokeStyle="#f2d75a"; ctx.lineWidth=3;
        ctx.beginPath(); ctx.arc(x,y,8+14*p,0,6.2832); ctx.stroke();
        ctx.globalAlpha=1;
      } else if(phase==="rueckzug"){
        // Riss-Flash an der Mitte gebunden (Plan 7.2) -- (x,y) IST bereits die Mitte, weil
        // radius hier noch nahe 0 liegt. N-Fix (PR 0.4 #3): Divisor an RUECKZUG_T angeglichen.
        const p=Math.max(0,1-u.vizPhaseT/RUECKZUG_T);
        ctx.globalAlpha=0.85*p; ctx.strokeStyle="#ff3b3b"; ctx.lineWidth=2; ctx.lineCap="round";
        ctx.beginPath();
        const segs=4;
        for(let s=0;s<=segs;s++){
          const py=y-14+28*(s/segs);
          const zick=Math.sin(u.id*4.1+s*2.3)*7;
          if(s===0)ctx.moveTo(x+zick,py); else ctx.lineTo(x+zick,py);
        }
        ctx.stroke(); ctx.globalAlpha=1; ctx.lineCap="butt";
      }

      // BESCHRIFTUNG BEWUSST KNAPP: Rolle und Name, mehr nicht. Punktzahl und Durchgang stehen
      // schon auf der Seitentafel (unten) -- eine dritte Zeile unter dem Sprite hatte im ersten
      // Anlauf nur dafuer gesorgt, dass sich die Schilder der beiden Duellanten ueberlappten.
      ctx.textAlign="center"; ctx.textBaseline="middle";
      const schrift=(txt,dy,farbe,groesse,fett)=>{
        ctx.font=(fett?"700 ":"400 ")+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=3.5; ctx.strokeStyle="rgba(8,10,14,.92)"; ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy); ctx.fillStyle=farbe; ctx.fillText(txt,x,y+dy);
      };
      schrift(rolle==="ertraegt"?"ERTRÄGT":"PEINIGT",36,rolle==="ertraegt"?"#f2d75a":"#ff7a66",9,true);
      schrift(u.n.length>13?u.n.slice(0,12)+"…":u.n,48,c,10,true);

      // E. Survivor-Krone (aus derselben Vorlage wie breaking.tsx:177-181): der aktuelle
      // Rang-1-Teilnehmer bekommt dasselbe 👑-Textzeichen ueber dem Sprite, kein neues Asset.
      // Unveraendert score-basiert (u.summe), unabhaengig von der Ringposition.
      if(u===fuehrer){ ctx.font="14px sans-serif"; ctx.fillText("👑",x,y-34); }
      ctx.textBaseline="alphabetic";
    };
    // Der Peiniger zuerst, der Ertragende darueber -- wer ausgehalten wird, steht im Bild vorn.
    if(peiniger)zeichneDuellant(peiniger,"peinigt");
    if(ertraeger)zeichneDuellant(ertraeger,"ertraegt");

    // ---------- DIE ZWEI SEITENTAFELN ----------
    // Die grossen leeren Raender links und rechts des Rings (der Ring ist hoehenbegrenzt,
    // rOut=min(W*0,46;H*0,44), bei Breitbild bleibt also links und rechts viel Platz) tragen
    // jetzt die eine Information, die das Bild bisher gar nicht hatte: WER gegen WEN, mit
    // welcher Rolle. Das ist das Gegenstueck zu Speed-Schachs Brett oder Spurts Bahnen -- das
    // Element, an dem man die Disziplin auf einen Blick erkennt.
    const tafel=(u,rolle,links)=>{
      if(!u)return;
      // GAUNTLET (22.09.) braucht eine vierte Zeile (HP-Balken UND Punkte/Kampf-Nummer
      // getrennt, s.u.) -- die Tafel waechst dafuer um 12px, statt die drei bestehenden
      // Zeilen zu stauchen. NOCH EINMAL UM 12PX (Q1, Konzeptrunde K4 14.10., s.u.) fuer die
      // ANGRIFF/HALT-Zeile.
      const bw=Math.min(190,W*0.20), bh=art.gauntlet?98:64;
      const bx=links?12+SEITEN_RAND_L:W-12-SEITEN_RAND_R-bw, by=cy-bh/2-18;
      ctx.fillStyle="rgba(10,6,14,.78)"; ctx.fillRect(bx,by,bw,bh);
      ctx.fillStyle=farbeVon(u); ctx.fillRect(bx,by,3,bh);
      ctx.strokeStyle=rolle==="ertraegt"?"rgba(242,215,90,.55)":"rgba(255,90,74,.5)";
      ctx.lineWidth=1; ctx.strokeRect(bx+0.5,by+0.5,bw-1,bh-1);
      ctx.textAlign="left"; ctx.textBaseline="alphabetic";
      ctx.font="800 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.fillStyle=rolle==="ertraegt"?"#f2d75a":"#ff7a66";
      // Dasselbe Wort wie am Sprite-Schild (s. schrift(...) oben): Seitentafel und Figur
      // beschriften dieselbe Rolle im selben Bild, also duerfen sie nicht zweierlei sagen.
      ctx.fillText(rolle==="ertraegt"?"ERTRÄGT":"PEINIGT",bx+12,by+17);
      ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#eef3fa";
      ctx.fillText(u.n.length>16?u.n.slice(0,15)+"…":u.n,bx+12,by+35);
      ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#9aa4b4";
      if(art.gauntlet){
        // GAUNTLET (22.09.): "Durchgang X/rundenN" ergibt hier keinen Sinn mehr -- ein
        // Ueberlebender sammelt ueber mehrere Duelle hinweg beliebig viele eigene Zuege (s.
        // BUEHNE_ART.breaking.gauntlet-Kommentar). Die Seitentafel zeigt stattdessen den
        // HP-Stand, wie er GERADE enthuellt ist (gauntletHpJetzt(), nicht der Endstand
        // u.hp), plus die laufende Kampf-Nummer -- exakt die "Kette nachvollziehbar"-
        // Vorgabe der Praesentation.
        // B2 (Broadcast-Optik-Recherche 27.09.): die ASCII-Bloecke sind durch die zwei
        // gespiegelten HP-Balken ganz oben ersetzt (zeichneHpBalken() unten in dieser
        // Funktion) -- die Zahl hier bleibt fuer die Barrierefreiheit stehen, nur ohne
        // Blockzeichen (Doku B2: "dann aber ohne Blockzeichen").
        const hpJetzt=Math.max(0,gauntletHpJetzt(u)), hpMax=u.hpMax||GAUNTLET_HP_MAX;
        // BRUCHGEFAHR (B3): die Schrift auf der Tafel DES ERTRAGENDEN wird rot, sobald er
        // unter 30% HP steht (Doku B3) -- derselbe Schwellwert, der oben die Vignette und
        // den Herzschlag treibt.
        ctx.fillStyle=(rolle==="ertraegt"&&bruchgefahr)?"#ff5a4a":"#9aa4b4";
        ctx.fillText("HP "+hpJetzt+"/"+hpMax,bx+12,by+50);
        ctx.fillStyle="#9aa4b4";
        // KEIN SPOILER: `u.bout` ist am Ende von baueGauntlet() schon der FERTIGE Endwert
        // (Review-Fund: die Tafel zeigte "Kampf 9", waehrend der Ticker fuer denselben
        // Moment noch "Kampf 8" meldete) -- der bereits enthuellte Zug (gauntletZugJetzt())
        // traegt die richtige, reveal-gegatete Kampf-Nummer; vor der allerersten eigenen
        // Enthuellung (noch kein Zug gezeigt) ist "Kampf 1" der einzig plausible Anfangswert.
        const zug=gauntletZugJetzt(u);
        ctx.fillText(u.summe+" Pkt  ·  Kampf "+(zug?zug.bout:1),bx+12,by+61);
        // B6 (Broadcast-Optik-Recherche 27.09., Klasse A): STANDZEIT UND ANSCHLAGZAEHLER,
        // nur auf der Tafel des gerade Ertragenden (Doku: "Auf der Tafel des Ertragenden").
        // `gauntletZugImBout()` (s. B4.1-Kommentar oben) zaehlt die eigenen Anschlaege
        // dieses Bouts, `gauntletBoutStartT` ist der Buehnen-Zeitstempel des Bout-Beginns
        // (s. Setzstelle in stepBuehne) -- beide reveal-gegatet, kein Spoiler.
        if(rolle==="ertraegt"){
          const anschlagN=gauntletZugImBout(u,u.aktuell)+1;
          const standSek=Math.max(0,buehneT-(gauntletBoutStartT??buehneT));
          const mm=Math.floor(standSek/60), ss=Math.floor(standSek%60);
          ctx.fillStyle="#9aa4b4";
          ctx.fillText("Anschlag "+anschlagN+" · Standzeit "+mm+":"+String(ss).padStart(2,"0"),bx+12,by+72);
        }
        // Q1 (Konzeptrunde K4, 14.10., docs/design/breaking-phasen-peiniger-konzept-14-10.md
        // Abschnitt 6): Chris' Wunsch, Offensiv-/Defensivstaerke an den Charakteren sichtbar
        // zu machen -- woertlich: "man muss auch sehen koennen welcher Spieler eher offensiv
        // stark ist wie Assassinen und wer defensiv gut einstecken kann". Liest ZWEI BEREITS
        // BESTEHENDE, produktive Kanaele derselben Disziplin-Rezeptur -- keine neue Formel,
        // kein rr(), kein Einfluss auf gauntletRunde()/baueGauntlet()/wert():
        //   ANGRIFF = u.SPITZENMOMENT -- der Kanal, den gauntletSchadenFaktor() (B2, "der
        //     Peiniger wirkt", Fable 30.09.) seit dem Paket-3-Umbau bereits in echten Schaden
        //     uebersetzt.
        //   HALT    = Mittel aus u.TECHNIK/u.NERVEN -- dieselben beiden Kanaele, aus denen
        //     gauntletRunde()s `mixAlt` (Grundlage der Standhalte-Chance `erfolg`) gebildet
        //     wird.
        // Eigenschaft des KAEMPFERS selbst, nicht der laufenden Rolle: beide Zahlen bleiben
        // gleich, ob er gerade peinigt oder ertraegt (ein Kaempfer mit hohem ANGRIFF ist in
        // BEIDEN Rollen ein "Assassine", s. Chris' Wortlaut). Kein Spoiler und deshalb
        // ungegatet, anders als Stufe/HP/Anschlag oben: reine Roster-Attribute aus der
        // laengst produktiven Rezeptur, unabhaengig vom tatsaechlichen Spielausgang dieses
        // Kampfes.
        const angriff=Math.round(u.SPITZENMOMENT), halt=Math.round((u.TECHNIK+u.NERVEN)/2);
        ctx.font="700 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.fillStyle="#ff9a85"; ctx.fillText("ANGRIFF "+angriff,bx+12,by+86);
        ctx.fillStyle="#f2d75a"; ctx.fillText("HALT "+halt,bx+bw/2+6,by+86);
      } else {
        ctx.fillText(u.summe+" Pkt  ·  Durchgang "+(u.aktuell+1)+"/"+art.rundenN,bx+12,by+50);
      }
    };
    if(ertraeger&&peiniger){
      const heim=ertraeger.side===0?ertraeger:peiniger;
      const gast=ertraeger.side===0?peiniger:ertraeger;
      tafel(heim,heim===ertraeger?"ertraegt":"peinigt",true);
      tafel(gast,gast===ertraeger?"ertraegt":"peinigt",false);
    } else if(ertraeger){
      tafel(ertraeger,"ertraegt",ertraeger.side===0);
    }

    // ================== KETTENLEISTE (B1, Broadcast-Optik-Recherche 27.09., Klasse A) ==================
    // Chris' Kernidee vom 22.09., woertlich: "Sieger kaempft dann gegen Spieler 2 [...] HP
    // nimmt er mit" -- und heute sieht man die Kette nirgends, nur das gerade laufende Paar
    // auf den Seitentafeln oben. Am oberen Rand steht jetzt links die Heim-, rechts die
    // Gast-Aufstellung in Kampfreihenfolge (`gauntletReihen`, s. baueGauntlet()), je Kaempfer
    // ein Platz -- dasselbe Kachinuki-Tafelbild wie im echten Kendo.
    //
    // SPOILER-REGEL, GENAU WIE BEI DEN SEITENTAFELN OBEN: ausschliesslich ueber bereits
    // enthuellte Felder gerechnet. `gauntletRausJetzt()` (reveal-gegatet) statt des am Ende
    // von baueGauntlet() bereits FERTIGEN `u.raus`; `letzterGauntletZug` (reveal-gegatet,
    // s. stepBuehne()) statt `u.bout`, das ebenfalls schon der Endwert ist; die lokalen
    // ai/bi-Zaehler aus baueGauntlet() sind ausserhalb der Funktion ohnehin nicht sichtbar.
    // Die SIEGESSERIE des Stehenden folgt aus derselben reveal-gegateten Zahl: seine eigene
    // allererste enthuellte Runde traegt den Kampf, in dem er selbst eingestiegen ist
    // (`u.runden[0].bout`); die Differenz zur aktuellen Kampf-Nummer ist genau die Zahl der
    // Gegner, die er seitdem besiegt hat (jeder gewonnene Kampf erhoeht den globalen Zaehler
    // um genau eins, s. baueGauntlet()).
    if(art.gauntlet && gauntletReihen){
      // FREIRAUM UEBER DEM BROADCAST-BUG (.bbug/.bbugcallout, HTML-Overlay, `top:8px`): bei
      // der getesteten 1300px-Breite belegt er bis zu 10% der Leinwandhoehe, bei schmaleren
      // Fenstern deutlich mehr (s. Kommentar bei kuerFlaeche() oben, dieselbe Messung).
      // `.bahnhud` reserviert dafuer bereits 15% -- dieselbe Sicherheitsmarge hier fuer die
      // Kettenleiste/HP-Balken, statt sie mit den Team-Karten zu ueberlagern (Sicht-QA
      // 27.09.: ohne diesen Abstand liegen beide unter der Team-Karte).
      const topY=H*0.155;
      const aktuellerBout=letzterGauntletZug?letzterGauntletZug.r.bout:1;
      let stehenderTxt={0:null,1:null}, stehend={0:null,1:null};
      const zeichneKette=(side,linksbuendig)=>{
        const reihe=gauntletReihen[side]||[];
        const slotW=26,slotH=16,gap=3;
        const gesamtB=reihe.length*slotW+Math.max(0,reihe.length-1)*gap;
        const x0=linksbuendig?16+SEITEN_RAND_L:W-16-SEITEN_RAND_R-gesamtB, y0=topY+13;
        reihe.forEach((u,i)=>{
          const sx=x0+i*(slotW+gap);
          const gebrochen=u.aktuell>=0&&gauntletRausJetzt(u);
          const c=farbeVon(u);
          ctx.lineWidth=1;
          if(gebrochen){
            // GEBROCHENE: grau und diagonal gestrichen, mit kleiner Kampfnummer (H1-Doku B1:
            // "✗ K3") -- der Kampf, in dem genau dieser Anschlag sie zu Fall brachte.
            ctx.globalAlpha=0.4; ctx.fillStyle="#3a3d46"; ctx.fillRect(sx,y0,slotW,slotH);
            ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.strokeRect(sx,y0,slotW,slotH);
            ctx.beginPath(); ctx.moveTo(sx+2,y0+2); ctx.lineTo(sx+slotW-2,y0+slotH-2); ctx.stroke();
            ctx.globalAlpha=1;
            const koBout=u.runden[u.aktuell].bout;
            ctx.font="700 6.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
            ctx.textAlign="center"; ctx.textBaseline="middle";
            ctx.fillText("✗K"+koBout,sx+slotW/2,y0+slotH/2);
          } else if(u.aktuell<0){
            // WARTENDE: volle Farbe, aber gedimmt.
            ctx.globalAlpha=0.42; ctx.fillStyle=c; ctx.fillRect(sx,y0,slotW,slotH); ctx.globalAlpha=1;
            ctx.strokeStyle="rgba(255,255,255,.18)"; ctx.strokeRect(sx,y0,slotW,slotH);
          } else {
            // DER STEHENDE: Rahmen in Teamfarbe, darunter eine Mini-HP-Linie, daneben die
            // Siegesserie (unten als Text unter der ganzen Reihe).
            ctx.globalAlpha=0.30; ctx.fillStyle=c; ctx.fillRect(sx,y0,slotW,slotH); ctx.globalAlpha=1;
            ctx.strokeStyle=c; ctx.lineWidth=2; ctx.strokeRect(sx,y0,slotW,slotH);
            const hpJetzt=Math.max(0,gauntletHpJetzt(u)), hpMax=u.hpMax||GAUNTLET_HP_MAX;
            const hpFrac=hpMax>0?hpJetzt/hpMax:0;
            ctx.fillStyle="rgba(255,255,255,.18)"; ctx.fillRect(sx+1,y0+slotH-3,slotW-2,2);
            ctx.fillStyle=hpFrac<0.3?"#ff5a4a":c; ctx.fillRect(sx+1,y0+slotH-3,Math.max(0,(slotW-2)*hpFrac),2);
            const eintrittsBout=u.runden[0]?u.runden[0].bout:aktuellerBout;
            const serie=Math.max(0,aktuellerBout-eintrittsBout);
            stehenderTxt[side]=(serie>0?serie+" in Folge":"steht")+" · "+u.n.split(" ")[0];
            stehend[side]=u;
          }
        });
      };
      zeichneKette(0,true);
      zeichneKette(1,false);
      ctx.font="700 7.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textBaseline="alphabetic";
      if(stehenderTxt[0]){ ctx.fillStyle="#eef3fa"; ctx.textAlign="left"; ctx.fillText(stehenderTxt[0],16+SEITEN_RAND_L,topY+42); }
      if(stehenderTxt[1]){ ctx.fillStyle="#eef3fa"; ctx.textAlign="right"; ctx.fillText(stehenderTxt[1],W-16-SEITEN_RAND_R,topY+42); }
      // MITTIG: Kampf-Nummer und Ueberlebensstand -- "Kampf 5", "noch 4:2 im Ring", die Zahl,
      // die beim Kachinuki die Tafel traegt (Doku B1). VOKABULAR-FIX (30.09.,
      // docs/design/f1-broadcast-audit-runde-2-30-09.md Prio-2-Punkt-11): Breaking ist
      // Folter/Survival, kein Rennen (s. CLAUDE.md, Chris 13.09.) -- "im Rennen" war hier
      // reines Textrelikt aus einer frueheren Formulierung, keine Zahl aendert sich.
      const nochLinks=(gauntletReihen[0]||[]).filter(u=>!(u.aktuell>=0&&gauntletRausJetzt(u))).length;
      const nochRechts=(gauntletReihen[1]||[]).filter(u=>!(u.aktuell>=0&&gauntletRausJetzt(u))).length;
      ctx.font="700 10px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
      ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText("KAMPF "+aktuellerBout,W/2,topY+7);
      ctx.font="400 8.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7ccd6";
      ctx.fillText("noch "+nochLinks+" : "+nochRechts+" im Ring",W/2,topY+19);
      ctx.textBaseline="alphabetic";

      // ================== B2: HP-BALKEN IM KAMPFSPIEL-STIL (Broadcast-Optik-Recherche
      // 27.09., Klasse A) ==================
      // Ersetzt die ASCII-Bloecke ("HP 212/400 █████░░░░░", gauntletBalken()) durch zwei
      // GESPIEGELTE Balken ganz oben -- Heim links, verankert am linken Bildrand und nach
      // innen (zur Mitte) schrumpfend; Gast rechts, spiegelbildlich am rechten Rand
      // verankert. Der Unterschied zwischen 10 HP (standgehalten) und 24 HP (eingebrochen)
      // wird damit sichtbar, ohne dass jemand eine Zahl liest (Doku B2).
      //
      // NACHLAUFENDES SCHADENSSTUECK: `u.vizHpAnzeige` naehert sich `gauntletHpJetzt(u)`
      // exponentiell an (stepGauntletHp(), Vorbild u.vizUhrAnzeige bei stepSchach) statt
      // sofort zu springen. Der Bereich zwischen dem noch nicht nachgezogenen alten Wert
      // und dem neuen, echten Wert wird hell eingefaerbt -- der "gerade verlorene Teil", der
      // kurz aufleuchtet und dann abläuft.
      const balkenB=Math.min(220,W*0.19), balkenH=7, balkenY=topY;
      const zeichneHpBalken=(u,linksbuendig)=>{
        if(!u)return;
        const c=farbeVon(u), hpMax=u.hpMax||GAUNTLET_HP_MAX;
        const trueFrac=hpMax>0?Math.max(0,Math.min(1,gauntletHpJetzt(u)/hpMax)):0;
        const vizRoh=u.vizHpAnzeige!=null?u.vizHpAnzeige:gauntletHpJetzt(u);
        const vizFrac=hpMax>0?Math.max(0,Math.min(1,vizRoh/hpMax)):0;
        const grossFrac=Math.max(trueFrac,vizFrac);
        const bx0=linksbuendig?16+SEITEN_RAND_L:W-16-SEITEN_RAND_R-balkenB;
        ctx.fillStyle="rgba(10,6,14,.72)"; ctx.fillRect(bx0,balkenY,balkenB,balkenH);
        const fuellen=(frac,farbe)=>{
          const bw=balkenB*frac; if(bw<=0)return;
          const fx=linksbuendig?bx0:bx0+balkenB-bw;
          ctx.fillStyle=farbe; ctx.fillRect(fx,balkenY,bw,balkenH);
        };
        if(grossFrac>trueFrac+0.001)fuellen(grossFrac,"#f2ede0");
        fuellen(trueFrac,trueFrac<0.3?"#ff5a4a":c);
        ctx.strokeStyle="rgba(255,255,255,.28)"; ctx.lineWidth=1;
        ctx.strokeRect(bx0+0.5,balkenY+0.5,balkenB-1,balkenH-1);
      };
      zeichneHpBalken(stehend[0],true);
      zeichneHpBalken(stehend[1],false);
      // B2 (Fable 30.09., Paket 3): "der Peiniger wirkt" -- die tatsaechliche Schadenszahl
      // dieses Zuges wird jetzt sichtbar, GROSS und rot bei einem harten Peiniger (`schaden`
      // deutlich ueber dem alten Festwert, s. gauntletSchadenFaktor() oben). Vorher liess sich
      // nur aus der Balkenbreite erahnen, wie viel HP gerade verloren ging; jetzt steht die
      // Zahl daneben, auf der Seite des Ertragenden. `ertragerZugFolter` ist derselbe,
      // reveal-gegatete Zug, den auch die Folterbank oben liest.
      if(ertragerZugFolter&&ertragerZugFolter.schaden!=null&&paar&&paar.ertraeger){
        const seite=paar.ertraeger.side;
        const basisSchaden=ertragerZugFolter.ereignis===art.erfolgWort?GAUNTLET_SCHADEN_ERFOLG:GAUNTLET_SCHADEN_FAIL;
        const hart=ertragerZugFolter.schaden>basisSchaden*1.08;
        const bx0=seite===0?16+SEITEN_RAND_L:W-16-SEITEN_RAND_R-balkenB;
        ctx.font=(hart?"800 11px":"700 9px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.fillStyle=hart?"#ff5a4a":"#eef3fa";
        ctx.textAlign=seite===0?"left":"right"; ctx.textBaseline="alphabetic";
        ctx.fillText("-"+ertragerZugFolter.schaden+" HP",seite===0?bx0:bx0+balkenB,balkenY+balkenH+11);
      }
    }

    // TEAM-FEIER-EFFEKTE (Konzept team-publikum-feiermomente 3.2): NACH der Vignette (sonst
    // dunkelte sie den Funkenregen ab), aber VOR dem "GEBROCHEN"-Stempel direkt darunter, damit
    // dessen Schrift obenauf lesbar bleibt. Ursprung: die Ring-Haelfte der feiernden Seite
    // (Heim links, 100-260 Grad; Gast rechts, -80-80 Grad, s. `hemis` oben).
    teamFeierEffekte(s=>({x:cx+(s===0?-1:1)*rOut*0.78,y:cy+rOut*KY*0.25}));

    // ================== B5: DER MOMENT „GEBROCHEN" (Broadcast-Optik-Recherche 27.09.,
    // Klasse A, "nur Standbild/Stempel, kein C-Pause-Umbau") ==================
    // Doku B5 schlaegt drei Schritte vor: Standbild+Stempel, Zeitlupe des letzten
    // Anschlags (dasselbe Bild-im-Bild-Bauteil wie H5/C6, in dieser Runde bewusst NICHT
    // gebaut, s. PR-Beschreibung) und eine "Wand der Gebrochenen" (dieselbe Information wie
    // B1s Kettenleiste oben, laut Doku selbst "nur als Bild" -- hier nicht verdoppelt).
    // Gebaut ist Schritt 1: ein kurzer, ECHT (in Buehnenzeit) ABLAUFENDER Stempel ueber dem
    // ganzen Bild -- KEINE Pause der Enthuellung (`buehneAkt`/`buehneZeiger` laufen
    // unveraendert weiter, die naechste Runde enthuellt puenktlich), nur eine zusaetzliche
    // Ueberlagerung, die von selbst ausblendet. `letzterGauntletBruch` ist reveal-gegatet
    // (s. Setzstelle in stepBuehne), also kein Spoiler.
    if(art.gauntlet && letzterGauntletBruch){
      const seit=buehneT-letzterGauntletBruch.bruchT;
      if(seit>=0 && seit<BRUCH_STEMPEL_DAUER && !(buehneZwischenstand&&buehneT<buehneZwischenstand.bis)){
        const p=1-seit/BRUCH_STEMPEL_DAUER; // 1 -> 0, linear ausblendend
        ctx.save();
        // Entsaettigung/Verdunklung des ganzen Bildes -- das "Standbild"-Gefuehl, ohne den
        // Takt tatsaechlich anzuhalten.
        ctx.fillStyle="rgba(8,3,5,"+(0.40*p).toFixed(3)+")";
        ctx.fillRect(0,0,W,H);
        ctx.textAlign="center"; ctx.textBaseline="middle";
        // B3 (Fable-Ideen 30.09., Politur A, Klasse A): derselbe Stempel, aber mit dem Wort,
        // das `gauntletAusscheidenWort()` fuer DIESEN Ausscheidenden liest -- "GEBROCHEN"
        // (hohes NERVEN, kaempft bis HP 0) oder "GIBT AUF" (niedriges NERVEN, winkt ab).
        // Reine Textwahl, derselbe Stempel-Ablauf/dieselbe Dauer/derselbe Ausgang fuer beide.
        const bruchWort=gauntletAusscheidenWort(letzterGauntletBruch.u);
        ctx.save();
        ctx.translate(cx,cy); ctx.rotate(-0.07);
        ctx.font="900 34px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.globalAlpha=Math.min(1,p*1.8);
        ctx.lineWidth=4; ctx.strokeStyle="rgba(8,4,4,.88)"; ctx.lineJoin="round";
        ctx.strokeText(bruchWort,0,0);
        ctx.fillStyle="#ff3b3b"; ctx.fillText(bruchWort,0,0);
        ctx.restore();
        ctx.globalAlpha=Math.min(1,p*1.8);
        ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
        ctx.fillText(letzterGauntletBruch.u.n+" scheidet aus",cx,cy+30);
        ctx.restore();
      }
    }
  }

  function stats(p,dId){const rec=rezeptVon(dId),o={};
    for(const k of KEYS)o[k]=mische(p,rec[k]);
    o.MANA=mische(p,MANAREZEPT);
    return o;}
  // ECHTE KAMPFWERTE FUER DIE VORSCHAU (Opus-Review/Fable-Audit, 03.11.): renderBoard()
  // zeigte bisher stats(p,disc) direkt -- den ROHENTWURF vor Slot-/Form-/Mutator-Aufschlag
  // und vor aufEignung(). Nur bei Eignung genau 50 stimmte das zufaellig; bei Eignung 80
  // zeigte das Board z.B. "Leben 300" statt der tatsaechlichen 365, die baueEinheit() fuer
  // den echten Kampf ausrechnet -- Stars wurden dadurch systematisch zu schwach angezeigt.
  // Dieselben sechs Schritte wie baueEinheit() (engPunkte/breitPunkte/eigWert/attr/sMod),
  // nur ohne die rein positionalen Felder (side/row/x/y/id/...), die eine Vorschau nicht
  // braucht -- ABSICHTLICH eine eigene, kleine Funktion statt baueEinheit() selbst
  // umzubauen: die Vorschau darf nie das Risiko tragen, am echten, gezaehlten Kampf (dessen
  // Fingerabdruck in mehreren Tests bit-identisch geprueft wird) auch nur ein Bit zu aendern.
  function kampfwerteVorschau(p,d,slId){
    const engPunkte=slId?slotAufschlag(p,slId,d):0;
    const breitPunkte=breitPunkteVon(p,d);
    const eigOhneMutator=(p.d[d]!=null?p.d[d]:gewichtet(p.a,BASIS_JE_DISC[d]||{}))+engPunkte+breitPunkte+eigHebung(p,d);
    const eigWert=eigOhneMutator+eigMutator(p,d);
    let attr=mitAufschlag(gehoben(p),engPunkte,betroffeneAttribute(slId,d,true),d);
    attr=mitAufschlag(attr,breitPunkte,betroffeneAttribute(slId,d,false),d);
    return aufEignung(stats({...p,a:attr},d),eigWert);
  }
  // NUR GANZE ZAHLEN ANZEIGEN (Chris, 08.11.: "bitte nur gerade Zahlen zeigen").
  // aufEignung() skaliert LP/ANG/VER mit einem krummen Faktor; die aufgeklappte Karte
  // in der Aufstellung zeigte deshalb "LP 89.48130901737728 · ANG 82.36347761826772".
  // Gerundet wird NUR fuer die Anzeige -- kampfwerteVorschau() und der Kampf rechnen
  // weiter mit den ungerundeten Werten.
  const kampfzahl=(x)=>String(Math.round(Number(x)||0));
  function kampfwerteZeile(s){
    return "LP "+kampfzahl(s.LP)+" · ANG "+kampfzahl(s.ANG)+" · VER "+kampfzahl(s.VER)+" · TMP "+kampfzahl(s.TMP);
  }
  // Anzeige-Hilfe: was ein Grundschlag dieses Spielers gegen eine bestimmte Verteidigung
  // wirklich abzieht. Dieselbe Rechnung, die die Arena fuehrt.
  const dmgOf=(atk,vr)=>Math.max(1,Math.round(12*(atk/50)*(100/(100+vr))));

  let disc="tdm",sel=null;
  const place={},order={},zielOf={};
  // DIE PERSOENLICHKEIT WIRD NICHT GEWAEHLT — SIE ENTSTEHT.
  // Aus Klasse, Rasse, Unterklassen und Traits. Alles Daten, die es im Spiel schon gibt.
  // Jede Quelle vergibt Punkte; wer die meisten hat, gewinnt. Damit ist die Herleitung
  // nachvollziehbar und laesst sich im Tooltip auch begruenden.
  const PW={
    klasse:{Tank:{bollwerk:3},Templar:{bollwerk:3},Berserker:{draufgaenger:3},Charger:{draufgaenger:2},
      Rogue:{schleicher:3},Sprinter:{schleicher:2},Bard:{opportunist:2},Overseer:{opportunist:2},
      Mage:{opportunist:2},Tactician:{opportunist:2},Warlord:{duellant:2},Hero:{duellant:2},Badass:{duellant:2},Kosten:{duellant:1}},
    rasse:{Construct:{bollwerk:1},Animal:{draufgaenger:1},Divine:{beschuetzer:1},Demon:{draufgaenger:1},
      Elf:{schleicher:1},Orc:{draufgaenger:1},Human:{duellant:1},Alien:{opportunist:1}},
    sub:{Guardian:{beschuetzer:3},Knight:{bollwerk:2},Behemoth:{bollwerk:2},Assassin:{draufgaenger:2},
      Ninja:{schleicher:3},Agent:{schleicher:2},Trickster:{opportunist:2},Servant:{beschuetzer:1},
      Warrior:{duellant:2},Destroyer:{draufgaenger:2},Monk:{bollwerk:1},Beast:{draufgaenger:1},
      Angel:{beschuetzer:2},Alchemist:{opportunist:1},Warlock:{opportunist:1},Bot:{bollwerk:1},
      Apparition:{schleicher:1},Augmented:{duellant:1},Jungle:{bollwerk:1},Druid:{beschuetzer:1},
      "Pet Master":{opportunist:1}},
    plus:{Loyal:{beschuetzer:2},Diligent:{bollwerk:1},FiredUp:{draufgaenger:2},Ambitious:{duellant:1},
      Caring:{beschuetzer:2},Altruistic:{beschuetzer:2},Cool:{schleicher:1},Motivated:{duellant:1},
      Relaxed:{opportunist:1},Flexible:{opportunist:2},Healthy:{bollwerk:1},Eloquent:{beschuetzer:1}},
    minus:{FaintHearted:{schleicher:2},Renegade:{draufgaenger:2},Feisty:{draufgaenger:1},Paranoid:{opportunist:2},
      Devious:{opportunist:1},ColdBlooded:{duellant:1},Lazy:{opportunist:1},Timid:{schleicher:2},
      Obsessive:{duellant:1},Manipulative:{opportunist:1},Mercenary:{opportunist:1}}
  };
  function leitePers(p){
    const sc={},warum=[];
    const add=(tab,key,label)=>{const w=tab[key];if(!w)return;
      for(const[k,v]of Object.entries(w))sc[k]=(sc[k]||0)+v;warum.push(label);};
    add(PW.klasse,p.c,p.c);
    add(PW.rasse,p.r,p.r);
    (p.sub||[]).forEach(x=>add(PW.sub,x,x));
    (p.tp||[]).forEach(x=>add(PW.plus,x,x));
    (p.tn||[]).forEach(x=>add(PW.minus,x,x));
    let best="duellant",bv=-1;
    for(const[k,v]of Object.entries(sc))if(v>bv){bv=v;best=k;}
    return{key:best,warum};
  }
  const persOf={},persWarum={};
  // `neuPersBerechnen()`: fuellt persOf/persWarum aus dem AKTUELLEN SQUAD/OPP neu. `const`
  // bleibt bewusst `const` — geleert und neu befuellt statt neu deklariert, damit jede
  // Closure, die auf dieselbe Referenz zeigt (behav/baueEinheit/renderKader/bauSpurt/...),
  // den aktuellen Stand sieht. Muss nach JEDEM Austausch von SQUAD/OPP nach dem Start laufen
  // (s. kaderSetzen() und disziplinProbe()s Kaderfamilie weiter unten) — sonst bleibt
  // persOf auf der Belegung vom Modul-Start eingefroren und jeder neue Spieler faellt auf
  // den generischen "duellant"-Fallback zurueck (s. PR-Beschreibung fuer den Befund).
  function neuPersBerechnen(){
    for(const k in persOf)delete persOf[k];
    for(const k in persWarum)delete persWarum[k];
    [...SQUAD,...OPP].forEach(p=>{const r=leitePers(p);persOf[p.n]=r.key;persWarum[p.n]=r.warum;});
  }
  // Beide Seiten. Vorher lief das nur ueber SQUAD, und die Gegner bekamen ihre
  // Persoenlichkeit stattdessen aus einer Rotation ["bollwerk","draufgaenger",...][i%6].
  // Damit hing das Verhalten eines Gegners an seiner Zeilennummer statt an seiner Klasse.
  neuPersBerechnen();  // Startbelegung: die beste aller Zuteilungen von elf Spielern auf sechs Slots
  // (332.640 Moeglichkeiten, durchgerechnet mit den echten Slot-Profilen), Summe 361,4.
  // Draco hat mit 66,1 den hoechsten TDM-Wert des Kaders und steht trotzdem als
  // Shotcaller — seine Charisma 89 bringt dort nur +0,4, aber jeder andere Slot kostet
  // das Team mehr, als er Draco einbringt. Genau solche Abwaegungen sollen sichtbar
  // werden. Krolach ist der grosse Gewinner: +8,5 als Vanguard, die Obergrenze.
  [["Krolach","vanguard"],["Johanna","holdline"],["Lava Golem","breaker"],
   ["Rhyx'Tal","skirmisher"],["Draco","shotcaller"],["King Arlen Morgolor","rallypoint"]]
    .forEach(([n,sl])=>{place[n]={d:"tdm",slot:sl};order[n]=slotOrd(sl);});
  // Spurt hat im Entwurf noch keine Slot-Rollen — die liegen im Spiel unter derselben
  // Funktion bereit, sind hier aber nicht abgeschrieben. Bis dahin behelfsweise ohne Slot.
  [["Jorund","blockstart"],["Lulu","acceleration"],
   ["Xelara","topspeed"],["Gram","lanecontrol"]]
    .forEach(([n,sl])=>{place[n]={d:"spurt",slot:sl};order[n]=slotOrd(sl);});

  // DIE ECHTE AUFSTELLUNG AUS DEM SPIEL — und sie kommt bewusst ERST HIER, nach der
  // Beispiel-Tafel darueber.
  //
  // `place` ist die Tabelle „welcher Spieler steht in welchem Slot welcher Disziplin",
  // Spielername -> {d, slot}. Gefuellt hat sie bisher AUSSCHLIESSLICH die
  // Aufstellungstafel dieses Mockups (die beiden Listen darueber). Der Produktivpfad
  // reichte nur Kader durch, nie eine Aufstellung — deshalb lief `slotFuer` in
  // bauFeldspiel immer in den Reihum-Rueckfall, und Chris' Zuweisung („der Center gehoert
  // unter den Korb") hatte auf das Spiel keinerlei Wirkung. Es fehlte das Rohr, nicht die
  // Buchse.
  //
  // WARUM DIE REIHENFOLGE ZAEHLT — nachgemessen, nicht vermutet: eingespielt VOR den
  // beiden Listen kam von sechs gesetzten Basketball-Spielern genau EINER an. `place[n]`
  // ist eine Zuweisung, kein Zusammenfuegen; die Beispiel-Tafel ueberschrieb jeden
  // Spieler, den sie selbst kennt. Uebrig blieb der einzige, der in keiner der beiden
  // Beispiel-Listen steht.
  //
  // Die echte Aufstellung gewinnt also gegen die Beispiel-Aufstellung: sie kommt aus dem
  // Spielstand, jene ist Anschauungsmaterial fuer den Standalone-Betrieb. Ein Spieler,
  // den der Manager auf einen Feldspiel-Slot gesetzt hat, wird damit aus der
  // Beispiel-Aufstellung herausgeloest — richtig so, er kann nicht in zwei Disziplinen
  // gleichzeitig antreten.
  //
  // Fehlt die Aufstellung ganz — Standalone, Artefakt, alte Aufrufer, kein Entwurf
  // gesetzt —, bleibt alles wie bisher. Das ist die Bedingung, unter der jede bestehende
  // Messung gueltig bleibt.
  //
  // ZWEI WIRKUNGEN, und die zweite ist die groessere: `slotFuer` gibt dem Spieler seinen
  // Slot-Aufschlag (+-8,5 ueber slotAufschlag), UND `inDisc()` waehlt aus, WER ueberhaupt
  // antritt — mit gesetzter Aufstellung spielt, wen der Manager gesetzt hat, statt der
  // besten n nach Disziplinwert.
  if(echterKader&&echterKader.aufstellung&&typeof echterKader.aufstellung==="object"){
    for(const n of Object.keys(echterKader.aufstellung)){
      const e=echterKader.aufstellung[n];
      if(e&&typeof e.d==="string"&&typeof e.slot==="string"){
        // DRITTES FELD `haltung` (04.10., Uebergabe {d,slot,haltung} aus dem Grundgeruest der
        // Konsultation 02.10., Zeile 0): optional, nur uebernommen, wenn es ein String ist.
        // Gelesen ausschliesslich von buehneHaltungVon() — und dort nur, solange das Flag der
        // jeweiligen Disziplin an ist (BUEHNE_FLAGS). Fehlt es (jeder heutige Aufrufer), ist
        // `place[n]` exakt das alte {d,slot}.
        place[n]=typeof e.haltung==="string"?{d:e.d,slot:e.slot,haltung:e.haltung}:{d:e.d,slot:e.slot};
        // STAFFEL O7 "EINGESPIELTE PAARE" (11.10., lib/season/staffel-wechsel-paar-bonus-service.ts):
        // drei weitere optionale Felder, nur am NEHMER eines Paares mit Geschichte gesetzt —
        // Bonus auf Q, Name des erwarteten Gebers, "eingespielt". Uebernommen nur vollstaendig
        // und typrichtig; sonst bleibt `place[n]` exakt wie oben. Gelesen ausschliesslich von
        // bauSpurt()/setz() fuer die Staffel und im WECHSEL-Block (staffelPaarVon()). Die
        // Obergrenze (STAFFEL_PAAR_BONUS_MAX) greift erst dort — die Konstante steht weiter
        // unten und ist hier, beim Modul-Aufbau, noch nicht initialisiert.
        if(typeof e.wechselPaarBonus==="number"&&Number.isFinite(e.wechselPaarBonus)&&e.wechselPaarBonus>0
           &&typeof e.wechselPaarGeber==="string"&&e.wechselPaarGeber){
          place[n].wechselPaarBonus=e.wechselPaarBonus;
          place[n].wechselPaarGeber=e.wechselPaarGeber;
          place[n].wechselPaarEingespielt=e.wechselPaarEingespielt===true;
        }
        // P4 ECHTE FORMKARTE/INTENSITAET (s. breitPunkteVon()): nur uebernommen, wenn `form` eine
        // endliche Zahl ist — die App setzt das Feld ausschliesslich fuer Disziplinen in
        // FORMKARTEN_ECHT_DISCIPLINE_IDS. Fehlt es, bleibt `place[n]` exakt wie oben.
        if(typeof e.form==="number"&&Number.isFinite(e.form)){
          place[n].form=e.form;
          if(e.intensitaet==="schonen"||e.intensitaet==="normal"||e.intensitaet==="push")place[n].intensitaet=e.intensitaet;
        }
        // BREAKING-WAFFENFOLGE (22.11., lib/lineups/breaking-waffen.ts): optionale Waffe je eigenem Gang; nur uebernommen, wenn es
        // ein Feld ist, und nur fuer Breaking. Gelesen ausschliesslich von ttWaffeWaehlen() (ungueltige Eintraege faellt dort die KI).
        if(e.d==="breaking"&&Array.isArray(e.waffen))place[n].waffen=e.waffen.slice(0,6);
        order[n]=slotOrd(e.slot);
      }
    }
  }

  // Ein Tooltip wie im Vorbild: Titel plus genaue Wirkung. Was hier steht, TUT die
  // Simulation — sonst darf es hier nicht stehen.
  //
  // GEMELDET (Chris, 25.08.): „die tooltips im end screen von Schaden Erlitten und IMP
  // funktionieren nicht man soll sehen wie es sich zusammen setzt". Im Browser nachgestellt
  // (Playwright, TDM bis zum Endscreen durchgespielt, echter Maus-Hover): die Zelle bekommt
  // beim Hover korrekt Titel UND Aufschluesselung (tipOn/impZerlegung liefern nicht-leeren
  // Text) — der Bug liegt nicht in den Daten, sondern in der Platzierung der Box selbst.
  // `tipBox` haengte bisher an `document.body`, alle Regeln in battle-mode.css stehen aber
  // unter `.oly-battle-arena .tipbox` (dieselbe Kapselung wie ueberall in dieser Datei, s.
  // FARBWURZEL-Befund weiter unten). Ein body-Kind ist dort NIE ein Nachfahre — weder
  // standalone (das Skript haengt hinter, nicht in, .oly-battle-arena) noch eingebettet
  // (FoundationBattleArenaHost.tsx haengt das Skript als GESCHWISTER von .oly-battle-arena
  // ein, nicht als Kind). Die Box blieb dadurch vollstaendig unstyled: position:static statt
  // absolute, kein Hintergrund, keine Farbe — sie landete unsichtbar ganz unten im
  // Seitenfluss, weit ausserhalb des Bildschirms, waehrend die gesetzten inline-Koordinaten
  // (style.top/left) ohne position:absolute wirkungslos blieben. Nachgemessen: exakt dieselbe
  // Ursache traf schon den Canvas-Farb-Bug (s. FARBWURZEL unten) — derselbe Fix hier: den
  // naechsten `.oly-battle-arena`-Vorfahren suchen, `document.body` bleibt der Rueckfall,
  // falls die Klasse einmal fehlt (dann verhaelt es sich wie bisher, nichts wird schlechter).
  const TIPWURZEL=document.querySelector(".oly-battle-arena")||document.body;
  const tipBox=document.createElement("div");tipBox.className="tipbox";tipBox.hidden=true;
  TIPWURZEL.appendChild(tipBox);
  function tipOn(node,titel,text){
    const show=(ev)=>{
      tipBox.textContent="";
      const h=document.createElement("b");h.textContent=titel;tipBox.appendChild(h);
      const pgf=document.createElement("p");pgf.textContent=text;tipBox.appendChild(pgf);
      tipBox.hidden=false;
      const r=node.getBoundingClientRect();
      const top=r.top+window.scrollY-8;
      tipBox.style.left=Math.min(window.innerWidth-330,r.left+window.scrollX)+"px";
      tipBox.style.top=Math.max(8,top-tipBox.offsetHeight)+"px";
    };
    node.addEventListener("mouseenter",show);
    node.addEventListener("focus",show);
    node.addEventListener("mouseleave",()=>{tipBox.hidden=true;});
    node.addEventListener("blur",()=>{tipBox.hidden=true;});
  }

  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;};
  const inDisc=(d)=>SQUAD.filter(p=>place[p.n]&&place[p.n].d===d);

