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
    // DOPPELBUEHNE (S2): der erste der zwei gleichzeitig auftretenden Acts (Heim vor Gast); die Liste aller steht in showcaseAktive().
    const DP=showcaseDoppelPlan();
    if(DP){ const g=DP.gruppen[showcaseDoppelGruppeIdx()]; return g?g.us[0]:null; }
    if(!buehneQueue.length)return null;
    return buehneQueue[buehneZeiger>0?buehneZeiger-1:0]||null;
  }
  // ALLE gerade Auftretenden: ein Act in der alten Talentshow, bis zu zwei (Heim, Gast) in der Doppelbuehne.
  function showcaseAktive(){
    const DP=showcaseDoppelPlan();
    if(DP){ const g=DP.gruppen[showcaseDoppelGruppeIdx()]; return g?g.us.slice():[]; }
    const a=showcaseAktiver(); return a?[a]:[];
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
    const aktive=showcaseAktive();
    // DOPPELBUEHNE (S2): Gunst-Wechsel, Rundenbeginn und Rundenende melden (reine Anzeige aus dem gerechneten Plan).
    if(showcaseDoppelPlan())showcaseDoppelTick();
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
      const istAktiv=aktive.includes(u);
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
        // DOPPELBUEHNE (S2): das Urteil faellt am Ende des Auftritts (= Rundenende), nicht alle fuenf Durchgaenge; die Trommel nur einmal je Runde.
        if(showcaseDoppelPlan()?endeAct:bnLokal(art,u.aktuell)===bnBlockN(art)-1){
          u.vizUrteilSeit=buehneT;
          if(!showcaseDoppelPlan()||aktive[0]===u)sfx("showcase","trommel");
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
    // <hash-aus> S1 (18.12.): isometrische Buehne (46-07) mit Stempel arenaKern, sonst die flache Buehne darunter
    if(showcaseIsoAktiv()){ showcaseIsoZeichnen(art); return; }
    // </hash-aus>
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

  // PHASE 2 SCHRITT 2 (06.12.): der Showcase-Zweig der Enthuellung aus stepBuehne() (Act-Zierde im Ticker).
  // Aufruf dort an derselben Stelle (nur mit gesetztem u.vizAct; ohne laeuft wie vorher der Auftritt-Zweig am Ende).
  function showcaseEnthuellungMelden(u,r,vorherSumme){
    // ACT-ZIERDE IM FEED (Konzept Abschnitt 4.2): `r.ereignis` bleibt UNVERAENDERT
    // erfolgWort/failWort -- WERTUNG_AUFTRITT zaehlt Fehlschlaege ueber
    // `r.ereignis===art.failWort` (:15667/:15669), ein act-eigenes Wort an dieser
    // Stelle wuerde die Tabelle brechen. Der Act-Text ist nur Zierde AM Feed, kein
    // zweiter Ereignisname. u.vizAct wird von stepShowcase() einmalig gesetzt (s. dort)
    // -- vor dem ersten stepShowcase()-Durchlauf (erster Frame) faellt dieser Zweig auf
    // den generischen Text im else-Zweig unten zurueck.
    const ACT=SHOWCASE_ACTS.find(a=>a.id===u.vizAct);
    const showMoment=buehneAuftrittBig(u,r,vorherSumme);
    const zier=ACT?ACT.text[r.ereignis===BB().erfolgWort?"erfolg":"fail"]:null;
    // DOPPELBUEHNE (29.12.): ohne Punktzahl und Durchgangszaehler, die niemandem etwas sagen -- wer, welcher Act, was passiert.
    if(showcaseDoppelPlan()){
      const gut=r.ereignis===BB().erfolgWort, schlecht=r.ereignis===BB().failWort;
      feed(u.side,u.n+" — "+(ACT?ACT.label+": "+(gut||schlecht?zier:"ein solider Durchgang"):r.ereignis)+".",!!showMoment,undefined,showMoment);
      return;
    }
    feed(u.side,u.n+" — "+(ACT?ACT.label+": "+zier:r.ereignis)
      +" ("+r.punkte+" Punkte, "+(bnBloecke(BB())>1
        ?bnBlockWort(BB())+" "+(bnBlockVon(BB(),u.aktuell)+1)+", Durchgang "+(bnLokal(BB(),u.aktuell)+1)+"/"+bnBlockN(BB())
        :"Durchgang "+(u.aktuell+1)+"/"+BB().rundenN)+").",
      !!showMoment,undefined,showMoment);
  }

  // PHASE 2 SCHRITT 2 (06.12.): der Showcase-Block aus bauBuehne() (Auftrittsreihenfolge).
  // Aufruf dort als `if(art.showcase){ showcaseBuehneBauen(art); return; }` an derselben Stelle. Kein rr().
  function showcaseBuehneBauen(art){
    // DOPPELBUEHNE (S2, 18.12.): zwei Acts je Runde gleichzeitig; die Durchgaenge je Spieler sind schon gerechnet (unveraendert), hier nur Reihenfolge, Rollen und Gunst.
    showcaseDoppel=null;
    if(showcaseRegelNeu()){ showcaseDoppelBauen(art); return; }
    // TALENTSHOW-AUFTRITTSREIHENFOLGE (PR S0, Talentshow-Konzept 17.09., Abschnitt 3.3/5):
    // wortgleich zum DUETT-Praezedenzfall direkt oberhalb, nur OHNE Fusion/Paarbildung --
    // in einer Talentshow tritt jeder Teilnehmer fuer sich auf, nicht als Paar. Schwaechste
    // Eignung zuerst, staerkste (der "Star") zuletzt, Seiten verzahnt, damit kein Team
    // geschlossen zuerst dran ist.
    //
    // RANGTREUE-NEUTRAL AUS DEMSELBEN GRUND WIE BEIM DUETT: die Warteschlange bestimmt
    // AUSSCHLIESSLICH, in welcher Reihenfolge bereits vollstaendig vorberechnete `runden[]`-
    // Eintraege aufgedeckt werden. stepBuehne() addiert je Enthuellung `u.summe+=r.punkte`
    // -- eine Summe ueber dieselbe Menge, also reihenfolgeunabhaengig -- und zieht dabei NIE
    // rr(). Laenge und Spieldauer bleiben identisch (12 Teilnehmer x rundenN Eintraege).
    // Deshalb liefert miss-alle-disziplinen.mjs eine bit-identische Zahl fuer Showcase.
    // S-F1 ("Casting und Show", Fable-Ideen Buehne-Auftritt 30.09., Klasse A) baute hier bis
    // zum 14.10. zwei Bloecke -- ein kurzer, durchmischter "Casting"-Durchgang aller zwoelf
    // Acts, dann die "Show" neu geordnet nach dessen Ergebnis. GESTRICHEN (Chris' Fable-
    // Konzept-Feedback 13.10., docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt
    // 3.1.6/9 Frage E6, Antwort 14.10. "ja"): genau dieser kurze, seitenverzahnte Casting-
    // Durchgang war das "Hin-und-her" zwischen allen zwoelf Acts, das Chris mit der
    // Matchup-Folge (Task #118, DisciplineStageNativeArena.tsx, "✨ VS"-Karte) fuer Showcase
    // bereits abgeschafft haben wollte -- ein Act tritt jetzt wieder nur EINMAL an, mit allen
    // `rundenN` Durchgaengen am Stueck, wie vor S-F1. Der Schlussplatz ("pimp slot") bleibt
    // dabei verdient, nur nicht mehr aus dem Casting-Ergebnis, sondern wie VOR S-F1 aus der
    // Aufstellung (aufsteigend nach Eignung) -- exakt die Doku-Vorgabe aus Abschnitt 3.1.6:
    // "nicht mehr aus dem Casting verdient, sondern aus der Aufstellung". Eiskunstlaufs E-F1
    // (Kurzprogramm/Kuer) bleibt unangetastet, s. EISKUNSTLAUF_KURZPROGRAMM_N oben -- nur das
    // gleichnamige S-F1 fuer Showcase faellt, Chris' Antwort galt nur ihm.
    //
    // RANGTREUE-NEUTRAL: dieselbe Warteschlange, nur ein Block statt zwei -- `runden[]` ist
    // laengst vollstaendig vorberechnet (s. Kommentar oben), die Reihenfolge der Enthuellung
    // aendert nichts an `u.summe`. miss-alle-disziplinen.mjs showcase bleibt bit-identisch.
    const jeSeiteAufsteigend=[0,1].map(seite=>
      TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>x.eig-y.eig));
    buehneQueue=[];
    // BUEHNE MEHR INHALT (29.11.): drei Auftrittsrunden zu je `blockN` Durchgaengen. Runde 1 wie bisher (aufsteigend nach
    // Eignung), Runde 2 und 3 je Seite aufsteigend nach dem Zwischenstand (die Fuehrenden treten zuletzt auf). Bei einem Block
    // genau die alte Folge. Rangtreue-neutral: nur die Reihenfolge der Enthuellung bereits gerechneter runden[].
    const NB=bnBlockN(art);
    for(let blk=0;blk<bnBloecke(art);blk++){
      const zwischen=(u)=>u.runden.slice(0,blk*NB).reduce((acc,r)=>acc+(r?r.punkte:0),0);
      const folge=blk===0?jeSeiteAufsteigend
        :jeSeiteAufsteigend.map(arr=>arr.slice().sort((x,y)=>zwischen(x)-zwischen(y)||x.eig-y.eig));
      const maxLen=Math.max(folge[0].length,folge[1].length);
      for(let i=0;i<maxLen;i++){
        for(const seite of [0,1]){
          const u=folge[seite][i];
          if(!u)continue;
          for(let r=0;r<NB;r++)buehneQueue.push(u);
        }
      }
    }
    buehneBlockGrenzenBauen(art);
    return;
  }


  // ================== SHOWCASE: DOPPELBUEHNE (Scheibe S2, 18.12.) ==================
  // Konzept docs/design/showcase-varianten-15-12.md Variante A, Bau docs/design/showcase-doppelbuehne-bau-18-12.md, Regel lib/resolve/showcase-regel.ts (Stempel `seasonState.showcaseRegel`,
  // Schalter OLY_SHOWCASE, Umschlag `formatByDisciplineId.showcaseRegel`: nur der Rueckweg "alt" reist mit; ohne Feld rechnet der Motor die Doppelbuehne).
  //
  // WAS DIE REGEL TUT: je Runde stehen von jedem Team EIN Act gleichzeitig auf der Buehne (Heim links, Gast rechts); bei vollem Kader (k=6) sechs Runden zu 20 Durchgaengen im
  // Abstand von 2 s (= 40 s je Runde, rund vier Minuten mit den Zwischenstand-Pausen). Jeder Spieler tritt in genau einer Runde auf (die Folge je Team wie in der alten Talentshow:
  // schwaechste Eignung zuerst, der Star zuletzt; Runde r paart den r-ten beider Teams, in der letzten Runde stehen die beiden Besten gegeneinander). Bei k < 6 gibt es k Runden
  // (nicht gestreckt), bei ungleich grossen Teams hat das kleinere in den letzten Runden keinen Act (dann zaehlt nur der andere).
  // DIE DURCHGAENGE JEDES SPIELERS SIND UNVERAENDERT (dieselben rr()-Zuege im bestehenden Rezept, `u.runden`, `u.summe`): Einzelwertung, PP, Boxscore, rho und Pp je Spieler bewegen
  // sich nicht. NEU ist nur das Mannschaftsergebnis, die PUBLIKUM-GUNST:
  //   Gunst eines Durchgangs = Punkte des Acts (bestehendes Rezept: Charisma ueber GRUNDLAGE/PUBLIKUM, Spirit ueber GRUNDLAGE/NERVEN/AUSDAUER, ...) x (1 +- Ensemble-Zuschlag der Runde)
  //   Ensemble-Zuschlag der Runde (Heim) = clamp(0,30 x (E_heim - E_gast), -0,08, +0,08), fuer den Gast das Negative: hoechstens +-8 % der Rundengunst.
  //   E_team = Summe ueber die Ensemble-Mitglieder (Staerke - 0,5) / (k - 1); Staerke = (NERVEN + AUSDAUER) / 200 -- beides Kanaele des Rezepts, in denen Spirit (Matrix 16) und
  //   Determination (14) sitzen; Helfer tragen nichts bei (ihre Wirkung kommt mit S3). Die Summe der Gunst ueber alle Runden ist die Publikum-Stimme, in S2 das Endergebnis
  //   (in S4 kommt die Jury-Schlusswertung dazu); im Wertungsmodus "Solo-Duelle" zaehlt je Runde der Sieger der Rundengunst.
  // ROLLEN sind eine Tendenz nach Attributen, nie eine Quote: wer nicht auftritt, ist je Runde Ensemble oder Helfer; die Neigung (Spirit und etwas Charisma zum Ensemble, Intelligenz,
  // Geschick und Torment zur Buehnentechnik) ist die Wahrscheinlichkeit einer Hash-Entscheidung je Spieler und Runde (cypherHash, kein rr()).
  // BILD = WERTUNG: das Ensemble steht ab Rundenbeginn im Ring von `SHOWCASE_DOPPEL.ringR` (2,2 m, zweite Reihe +0,8 m, hoechstens 3,4 m) um seinen Act (die Zeichnung in 46-07 liest dieselbe Konstante), nur
  // dann gilt der Zuschlag; die Balken- und Rundenzahlen im Bild lesen showcaseGunstStand(), dieselbe Funktion wie Kopf, Zwischenstand, Endstand und Buchung.
  // Messhebel window.__arena.showcaseRegel("alt"|"neu"|null); "alt" rechnet Zeichen fuer Zeichen die alte Talentshow (Schutzsumme SHOWCASE-ALT im Fingerabdruck).
  let SHOWCASE_REGEL_EXPLIZIT=null;
  function showcaseRegelNeu(){
    if(SHOWCASE_REGEL_EXPLIZIT!=null)return SHOWCASE_REGEL_EXPLIZIT!=="alt";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.showcaseRegel;
    return f!=="alt";
  }
  const SHOWCASE_DOPPEL=Object.freeze({
    tickFaktor:2,            // ein Durchgangs-Paar dauert doppelt so lang wie ein Einzel-Durchgang (rundenDauer): 20 Paare = 40 s je Runde
    ensSkala:0.30, ensGrenze:0.08,
    ringR:2.2, ringMax:3.4, // Ensemble-Ring um den Act (Meter; S3: weiter, Chris 18.12.) und die Abstandsgrenze (Zuschlag gilt im Ring, zweite Reihe +0,8 m)
    schwellePkt:6, schwelleAnteil:0.03   // ab diesem Vorsprung der Rundengunst gilt ein Fuehrungswechsel
  });
  let showcaseDoppel=null;
  function showcaseDoppelPlan(){ return (buehneDisc==="showcase"&&showcaseDoppel)?showcaseDoppel:null; }
  function showcaseDoppelAktiv(){ return !!showcaseDoppelPlan(); }
  // S3 (Chris 18.12.): Doppelbuehne zeigt unter der Uhr und im Banner nicht "Solo-Duelle" (Platz gegen Platz), sondern was wirklich zaehlt; null = alte Talentshow (Text bleibt wie er war). Reine Anzeige.
  function showcaseDoppelModusLabel(){ return showcaseDoppelPlan()?(wertungsModusVon("showcase")==="solo"?"Runden · Publikum-Gunst":"Publikum-Gunst"):null; }
  // Dauer eines Ticks: das Paar zweier Acts (bzw. der Einzelact einer ungleichen Runde) dauert zwei Einzel-Durchgaenge.
  function showcaseTickFaktor(){ return showcaseDoppelPlan()?SHOWCASE_DOPPEL.tickFaktor:1; }
  // Wie viele Warteschlangen-Eintraege der naechste Tick enthuellt (1 oder 2).
  function showcaseDoppelGruppe(zeiger){
    const DP=showcaseDoppelPlan(); if(!DP)return 1;
    const gi=DP.gruppeVonIdx[zeiger]; if(gi==null)return 1;
    return Math.min(DP.gruppen[gi].n,buehneQueue.length-zeiger);
  }
  // Index der Gruppe, die gerade auf der Buehne steht: vor dem Start die erste, in der Pause zwischen zwei Runden schon die naechste (sie laeuft ein), sonst die zuletzt enthuellte.
  function showcaseDoppelGruppeIdx(){
    const DP=showcaseDoppelPlan(); if(!DP||!DP.gruppen.length)return -1;
    const z=buehneZeiger;
    if(z<=0)return 0;
    if(z<DP.queueLaenge&&buehneT<buehneBlockPauseBis)return DP.gruppeVonIdx[z];
    return DP.gruppeVonIdx[Math.min(z,DP.queueLaenge)-1];
  }
  const showcaseEnsembleStaerke=(u)=>((u.NERVEN||0)+(u.AUSDAUER||0))/200;
  // ROLLE ALS TENDENZ: Wahrscheinlichkeit fuers Ensemble aus Attributen, die Entscheidung ein fester Hash je Spieler und Runde.
  function showcaseRolleWaehlen(u,runde){
    const a=u.a||{};
    const zug=(a.spirit||0)+0.25*(a.charisma||0);
    const gegen=0.5*((a.intelligence||0)+(a.dexterity||0))+0.2*(a.torment||0);
    const p=1/(1+Math.exp(-(zug-gegen-25)/18)); // Mitte 25: etwa die Haelfte Ensemble, die andere Helfer (Spirit zieht zum Ensemble, nie feste Quote)
    const wurf=(cypherHash(u.id,31+runde*7)%1000)/1000;
    return wurf<p?"ensemble":"helfer";
  }
  function showcaseDoppelBauen(art){
    const D=SHOWCASE_DOPPEL;
    const seiten=[0,1].map(seite=>TEILNEHMER.filter(x=>x.side===seite).sort((x,y)=>x.eig-y.eig));
    const R=Math.max(seiten[0].length,seiten[1].length), N=art.rundenN;
    buehneQueue=[];
    const runden=[], gruppen=[], gruppeVonIdx=[], grenzen=new Map();
    const schiriCtx=showcaseSabotageSchiri();   // S3: null ohne Schiri-Schalter (Modul 46-08)
    const ds=showcaseDsStart({N, dt:(art.rundenDauer||1)*D.tickFaktor, schiriCtx});   // Buehnensturm/Beschuetzen/Duell (46-17); null ohne Dirty-Sport-Regel
    if(ds)ds.gesamt=R*N;
    for(let r=0;r<R;r++){
      const akt=[seiten[0][r]||null,seiten[1][r]||null];
      // wer nicht auftritt: Ensemble oder Helfer (ohne eigenen Act im Team gibt es nichts zu verstaerken)
      const rollen=[0,1].map(s=>seiten[s].filter(x=>x!==akt[s]).map(x=>({u:x,rolle:akt[s]?showcaseRolleWaehlen(x,r):"helfer"})));
      const ens=[0,1].map(s=>{ const rest=Math.max(1,seiten[s].length-1);
        return rollen[s].filter(x=>x.rolle==="ensemble").reduce((a,x)=>a+(showcaseEnsembleStaerke(x.u)-0.5),0)/rest; });
      const tilt=(akt[0]&&akt[1])?Math.max(-D.ensGrenze,Math.min(D.ensGrenze,D.ensSkala*(ens[0]-ens[1]))):0;
      const sab=showcaseSabotagePlan(r,akt,rollen,N,schiriCtx);   // S3: Sabotage, Publikum wirft, Schiri-Urteil (46-08); Faktoren je Durchgang, kein rr()
      const cumH=[], cumA=[], fuehrer=[], wechsel=[]; let h=0, a=0, f=null;
      if(ds)scDsRunde(ds,r,akt,rollen,sab);
      for(let t=0;t<N;t++){
        const rh=akt[0]&&akt[0].runden[t], ra=akt[1]&&akt[1].runden[t];
        let tl=tilt;
        if(ds){   // Buehnensturm: der Act verliert, was er gestoert war; wer unterwegs ist, fehlt seinem Ensemble
          ds.gi=r*N+t;
          const res=scDsDurchgang(ds,t);
          scDsKosten(ds,0,t,res); scDsKosten(ds,1,t,res);
          scDsFrust(ds,t);   // Frust (20-09), ohne die Regel ein Nichts
          if(akt[0]&&akt[1]){
            const e2=[0,1].map(s=>rollen[s].filter(x=>x.rolle==="ensemble").reduce((q,x)=>q+(showcaseEnsembleStaerke(x.u)-0.5)*(1-Math.min(1,res.weg.get(x.u)||0)),0)/Math.max(1,seiten[s].length-1));
            tl=Math.max(-D.ensGrenze,Math.min(D.ensGrenze,D.ensSkala*(e2[0]-e2[1])));
          }
        }
        h+=(rh?rh.punkte:0)*(1+tl)*sab.fak[0][t]; a+=(ra?ra.punkte:0)*(1-tl)*sab.fak[1][t];
        cumH.push(h); cumA.push(a);
        const d=h-a, sw=Math.max(D.schwellePkt,D.schwelleAnteil*(h+a));
        const neu=d>sw?0:d<-sw?1:f;
        if(neu!==f&&f!=null)wechsel.push(t);
        f=neu; fuehrer.push(f);
      }
      runden.push({r,akt,rollen,ens,tilt,cumH,cumA,fuehrer,wechsel,sab});
      const us=akt.filter(Boolean);
      if(r>0)grenzen.set(buehneQueue.length,{block:r,doppel:true});
      for(let t=0;t<N;t++){
        const gi=gruppen.length;
        gruppen.push({von:buehneQueue.length,n:us.length,runde:r,t,us});
        for(const u of us){ gruppeVonIdx[buehneQueue.length]=gi; buehneQueue.push(u); }
      }
    }
    buehneBlockGrenzen=grenzen.size?grenzen:null;
    showcaseDoppel={runden,gruppen,gruppeVonIdx,grenzen,R,N,queueLaenge:buehneQueue.length,gemeldet:-1,schiri:schiriCtx?schiriCtx.schiri:null,ds};
    SC_DS_BILANZ=showcaseDsBilanz(ds);
    showcaseDoppel.jury=showcaseJuryBauen(showcaseDoppel);   // S4 (46-09): Jury-Schlusswertung, null ohne Jury-Regel
  }
  // DER GUNSTSTAND, gezeigt = gebucht: nur bereits enthuellte Durchgaenge zaehlen (Spoiler-Regel), nach `done` alle.
  function showcaseGunstStand(){
    const DP=showcaseDoppelPlan(); if(!DP)return null;
    let h=0, a=0, aktuelleRunde=0;
    const runden=DP.runden.map((pr)=>{
      const u=pr.akt[0]||pr.akt[1];
      const n=u?Math.max(0,Math.min(DP.N,(u.aktuell|0)+1)):0;
      const rh=n>0?pr.cumH[n-1]:0, ra=n>0?pr.cumA[n-1]:0;
      h+=rh; a+=ra;
      if(n>0)aktuelleRunde=pr.r;
      const fertig=n>=DP.N;
      return {r:pr.r,n,h:rh,a:ra,fertig,fuehrer:n>0?pr.fuehrer[n-1]:null,sieger:fertig?(rh>ra?0:rh<ra?1:null):null,tilt:pr.tilt};
    });
    return {h,a,anteil:(h+a)>0?h/(h+a):0.5,seiten:[Math.round(h),Math.round(a)],runden,runde:aktuelleRunde,R:DP.R,N:DP.N};
  }
  // Der Stand fuer Kopf, Zwischenstand, Endstand und Buchung. Team-Score: die Gunst-Punkte beider Teams; Solo-Duelle: gewonnene Runden (Gleichstand einer Runde = 1/2).
  function showcaseDoppelStand(modus){
    const g=showcaseGunstStand(); if(!g)return null;
    if(modus==="solo"){
      let pa=0, pb=0; const paare=[];
      for(const r of g.runden){ if(!r.fertig)continue; const w=r.h>r.a?1:r.h<r.a?0:0.5; pa+=w; pb+=1-w; paare.push([Math.round(r.h),Math.round(r.a),w]); }
      const jr=showcaseJuryRunde();   // S4: die Jury zaehlt wie eine weitere Runde, sobald ihre Ergebnistafel gezeigt wurde
      if(jr){ pa+=jr[0]; pb+=jr[1]; }
      return {a:pa,b:pb,text:fmtBrettpunkte(pa)+" : "+fmtBrettpunkte(pb),einheit:null,paare};
    }
    return {a:g.seiten[0],b:g.seiten[1],text:g.seiten[0]+" : "+g.seiten[1],einheit:"Gunst"};
  }
  // Seitensumme fuer die Stellen, die bisher die Summe der Acts lasen (Kopf, Kaderleiste, Endstand, Buchung): in der Doppelbuehne die Gunst, sonst genau die alte Summe.
  function showcaseSeitenSumme(s){
    const g=showcaseGunstStand();
    if(g)return Math.round((s===0?g.h:g.a)+showcaseJuryZuschlag(s));   // S4: Publikum-Gunst plus Jury-Zuschlag (0 ohne Jury oder vor der Ergebnistafel)
    return TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0);
  }
  // Rolle eines Spielers in der laufenden Runde: "act" | "ensemble" | "helfer" | null (keine Doppelbuehne).
  function showcaseRolleVon(u){
    const DP=showcaseDoppelPlan(); if(!DP)return null;
    const g=DP.gruppen[showcaseDoppelGruppeIdx()]; if(!g)return null;
    const pr=DP.runden[g.runde];
    if(pr.akt[u.side===1?1:0]===u)return "act";
    const e=pr.rollen[u.side===1?1:0].find(x=>x.u===u);
    return e?e.rolle:null;
  }
  // Anzeige-Meldungen je Tick (Rundenbeginn, Gunst-Wechsel, Rundenende): Ticker und Ton, keine Wertung.
  function showcaseDoppelTick(){
    const DP=showcaseDoppelPlan(); if(!DP||buehneZeiger<=0)return;
    const gi=DP.gruppeVonIdx[Math.min(buehneZeiger,DP.queueLaenge)-1];
    if(gi==null)return;
    while(DP.gemeldet<gi){
      const g=DP.gruppen[++DP.gemeldet], pr=DP.runden[g.runde];
      const name=(s)=>pr.akt[s]?pr.akt[s].n:"–";
      scDsTick(DP,DP.gemeldet);   // Buehnensturm: Ticker-Zeilen und Impact je Durchgang (46-17)
      if(g.t===0){
        feed(null,"Runde "+(g.runde+1)+" von "+DP.R+": "+name(0)+" gegen "+name(1)+" — zwei Acts, eine Bühne.",false,undefined,"gunst");
        sfx("showcase","auftritt");
      }
      if(pr.wechsel.includes(g.t)){
        const f=pr.fuehrer[g.t];
        feed(f,"Die Gunst kippt zu "+VEREIN[f].name+" (Runde "+(g.runde+1)+").",true,undefined,"gunstwechsel");
        sfx("showcase","applaus");
      }
      // S3: Sabotage, Schiri-Urteil und Wuerfe des Publikums als Ticker (die Bilder dazu zeichnet 46-07); jede gerechnete Aktion steht hier UND im Bild
      for(const v of pr.sab.versuche){
        if(!v)continue;
        if(v.t0===g.t){ feed(v.seite,v.saboteur.n+" kappt das Seil: der Sandsack fällt auf "+v.opfer.n+" ("+VEREIN[1-v.seite].name+" verliert Gunst).",true,undefined,"sabotage"); sfx("showcase","buzzer"); }
        if(v.t0+1===g.t&&v.gesehen&&v.text)feed(v.seite,v.text,true,"Schiedsrichter · "+v.schiri.name,"schiri");
        else if(v.t0+1===g.t&&v.schiri&&!v.gesehen&&v.entscheidung==="nicht-gesehen")feed(v.seite,v.schiri.name+" hat nichts gesehen: "+v.saboteur.n+" kommt davon.",false,"Schiedsrichter · "+v.schiri.name,"schiri");
      }
      for(const w of pr.sab.wuerfe)if(w.t===g.t)feed(1-w.seite,"Das Publikum wirft "+(w.art==="tomate"?"eine Tomate":"eine Unterhose")+" auf "+w.ziel.n+".",false,undefined,"wurf");
      if(g.t===DP.N-1){
        const h=Math.round(pr.cumH[g.t]), a=Math.round(pr.cumA[g.t]), w=h>a?0:h<a?1:null;
        const proz=(h+a)>0?Math.round(100*Math.max(h,a)/(h+a)):50;
        feed(w==null?0:w,"Runde "+(g.runde+1)+(w==null?" bleibt unentschieden.":" geht an "+VEREIN[w].name+" ("+proz+" % des Publikums)."),false,undefined,"gunst");
      }
    }
  }

  // ===================================================================================
  // SONDEN SHOWCASE (Phase 2 Schritt 3, 06.12.): die Mess- und Lesesonden dieser Disziplin aus
  // `window.__arena`, vorher im Objektliteral in 90-03-sonden-export-bootstrap.js. Rumpf jeder Eigenschaft
  // unveraendert. Aufgerufen wird die Funktion nur an EINER Stelle: 90-03 mischt ihr Objekt mit `...sondenShowcase()`
  // in das window.__arena-Literal (am Ende der IIFE, alle Namen sind dann initialisiert). Dieselben Schluessel,
  // dieselben Funktionen (Waechter tests/arena-sonden-schluessel.test.ts).
  function sondenShowcase(){ return {
    // SHOWCASE-ACT-SONDE (PR S0, Talentshow-Konzept 17.09., Abschnitt 5): reine
    // Diagnose-Sonde, dasselbe Prinzip wie hoehenKorrProbe direkt oberhalb -- kein
    // Gameplay, kein rr(), liest den Kader (SQUAD/OPP) genauso wie renderProbe. `id:0` ist
    // ein fester Platzhalter fuer den Gleichstand-Hash (cypherHash(u.id,11) in actVon()):
    // ausserhalb eines echten Auftritts gibt es kein TEILNEHMER.id, und im Demokader
    // entscheidet ohnehin nirgends ein Gleichstand (nachgemessen, s.
    // docs/design/showcase-s0-geruest-17-09.md) -- innerhalb eines echten Spiels traegt
    // stepShowcase() das echte u.id ein, s. dort.
    // DOPPELBUEHNE (S2): Messhebel der Regel ("alt" = die alte Talentshow, "neu" = Doppelbuehne, null = Umschlag/Standard) und Leseprobe des Plans.
    showcaseJury:(a)=>showcaseJuryHebel(a),
    showcaseJuryProbe:()=>showcaseJuryProbe(),
    // Buehnensturm (27.12.): Messhebel (true|false|null = Umschlag), Probewerte, Bilanz des letzten gebauten Spiels.
    showcaseDirtySport:(a,werte)=>{ const vor=SC_DS_EXPLIZIT; SC_DS_EXPLIZIT=(a===true||a===false)?a:null; SC_DS_PROBE=werte||null; return vor; },
    showcaseDirtySportStand:()=>SC_DS_BILANZ,
        showcaseSchiri:(a)=>{ const vor=SC_SCHIRI_QA; SC_SCHIRI_QA=(a===true||a===false)?a:null; return vor; },
    showcaseRegel:(r)=>{ const vor=SHOWCASE_REGEL_EXPLIZIT; SHOWCASE_REGEL_EXPLIZIT=(r==="alt"||r==="neu")?r:null; return vor; },
    showcaseDoppelProbe:()=>{
      const DP=showcaseDoppelPlan(); if(!DP)return null;
      return {R:DP.R,N:DP.N,gruppen:DP.gruppen.length,
        runden:DP.runden.map(pr=>({r:pr.r,heim:pr.akt[0]?pr.akt[0].n:null,gast:pr.akt[1]?pr.akt[1].n:null,tilt:pr.tilt,
          rollen:pr.rollen.map(l=>l.map(x=>({n:x.u.n,rolle:x.rolle}))),wechsel:pr.wechsel.slice(),
          gunst:[Math.round(pr.cumH[DP.N-1]),Math.round(pr.cumA[DP.N-1])]})),
        stand:showcaseGunstStand()};
    },
    showcaseActProbe:(name)=>{
      const p=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      if(!p)return null;
      const u={n:p.n,id:0,c:p.c,r:p.r,sub:p.sub,tp:p.tp,tn:p.tn,a:p.a};
      return actVon(u);
    },
  }; }

