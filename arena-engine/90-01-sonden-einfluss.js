  // `saatVersatz` (Pp-Fix Time-Trial, 23.09., zweiter Saatstrang): additiver Parameter,
  // default 0 -> bit-identisch zum bisherigen Aufruf. Verschiebt BEIDE Seed-Reihen
  // (Formkarten und M.bau) um denselben Betrag, sodass ein zweiter Aufruf mit grossem,
  // disjunktem Versatz (z.B. 10_000_000, weit ausserhalb von i*104729/i*7919 fuer
  // realistische n) eine von der ersten Messung UNABHAENGIGE Saatreihe liefert, ohne die
  // bestehende deterministische Referenzmessung (versatz=0) zu veraendern. Ersetzt die
  // bisherige Handarbeit "mehrere kurze Teilmessungen mit disjunkten Offsets in Node
  // kombinieren" (s. Kommentar bei ISPY_REIHENFOLGE_NERVEN_ANTEIL) durch einen einzigen,
  // eingebauten Parameter — geprueft: einflussVon(d,n) und einflussVon(d,n,undefined,0)
  // liefern dieselben Zahlen.
  // `mutatorModus` (MUTATOR ORGANISCH, 29.09., Konzept Abschnitt 6.3): wie die Mutatoren
  // waehrend der Messung stehen. "je-lauf" (Standard): Lauf i zieht seinen Spieltagswurf wie im
  // Spiel ("2 aus 36"), mit einer Saat, die NUR von i und dem Versatz abhaengt — Grundlauf und
  // JEDER Hebungslauf sehen in Lauf i also denselben Wurf, der Vergleich bleibt gepaart und der
  // Mutator kann den Attributgewinn nicht kontaminieren. "aus": niemand trifft (Referenz A, die
  // reine Matrixfrage). "fest": der geladene Wurf bleibt stehen (das Verhalten vor dem 29.09.).
  // `jeSeite` (optional, 27.10., additiv): Kadergroesse der Arena-Disziplin fuer diese Messung,
  // wie disziplinProbe({jeSeite}). Ohne ihn exakt wie vorher.
  // `opt` (optional, 08.11., Oberflaechen-Effekte, Konzept Abschnitt 7): {kulisse, ziel}.
  // `kulisse` pinnt die Kulissen-Variante fuer die ganze Messung (Grund- UND Hebungslaeufe),
  // `ziel:"variante"` misst die Abweichung gegen W_variante = Matrix + K[d][kulisse] statt
  // gegen die Matrix. Ohne `opt` exakt wie vorher.
  // SUB-SKILL-SONDE (Hockey-Rollen Pp-Runde 28.11.): dieselbe Bauform wie einflussVon, aber je SUB-SKILL statt je Attribut
  // (Feldspiel-Rezept plus KOERPER der Hockey-Rollen). Der mittlere Wertgewinn je +plus auf einem Sub-Skill ist sein mechanisches
  // Gewicht; zusammen mit dem Rezept ergibt das die Attributanteile, ohne fuer jede Rezeptfassung neu zu messen (lineare Naeherung).
  // `vor` (05.12., Hockey kuerzer): Hebung vor der Zweikampf-Schaerfe (wirkt wie eine Attribut-Hebung); ohne ihn wie bisher.
  function subskillEinflussVon(dId,n,plus,saatVersatz,vor,nurSkills){
    const M=MOTOREN[dId];
    if(!M||!istFeldspiel(dId))return {disziplin:dId,fehler:"nur Feldspiel",reihen:[]};
    const hoehe=plus||15, versatz=saatVersatz||0;
    const gesichert=M.sichern(), mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();
    try{
      const durchlauf=(wer,skill)=>{
        SKILL_HEBUNG=skill?(vor?{wer,skill,plus:hoehe,vor:true}:{wer,skill,plus:hoehe}):null;
        const w={};
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+versatz+i*104729);
          MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
          M.bau(1337+versatz+i*7919);
          messLaufStumm(M);
          const e=M.wert();
          for(const k in e)w[k]=(w[k]||0)+e[k]/n;
        }
        return w;
      };
      M.bau(1337);
      const namen=M.namen();
      const grund=durchlauf(null,null);
      const skills=[...Object.keys(FELDSPIEL_ART[dId].rezept||{}),...(dId==="hockey"?["KOERPER"]:[])].filter(sk=>!nurSkills||nurSkills.indexOf(sk)>=0);
      const reihen=skills.map(sk=>{ let summe=0; for(const wer of namen)summe+=(durchlauf(wer,sk)[wer]-grund[wer]);
        return {skill:sk,gewinn:+(summe/namen.length).toFixed(4)}; });
      return {disziplin:dId,laeufe:n,anhebung:hoehe,saatVersatz:versatz,reihen,
        rezept:JSON.parse(JSON.stringify({...(FELDSPIEL_ART[dId].rezept||{}),...(hkR&&hkR.rezept?hkR.rezept:{}),...(hkK&&hkK.rezept?hkK.rezept:{})})),
        schaerfe:hkK?{f:hkK.schaerfe,nur:hkK.nur||null,vor:!!vor}:null,koerper:hkR?{...hkR.koerper}:{...HK_ROLLEN.koerper},
        matrix:{...(PP_MATRIX_JE_DISC[dId]||{})}};
    } finally { SKILL_HEBUNG=null; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823); }
  }
  function einflussVon(dId,n,plus,saatVersatz,mutatorModus,jeSeite,opt){
    const M=MOTOREN[dId];
    if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",reihen:[]};
    const eo=opt||{};
    const pinVorher=kulisseSondenPin;
    if(eo.kulisse!=null)kulisseSondenPin=eo.kulisse;
    try{
    const hoehe=plus||15; const versatz=saatVersatz||0;
    const modus=mutatorModus||"je-lauf";
    const artJS=jeSeite&&ARENA_ART[dId]?ARENA_ART[dId]:null, altJeSeite=artJS?artJS.jeSeite:undefined;
    if(artJS)artJS.jeSeite=jeSeite;
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG; const mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();

    const durchlauf=(wer,attribut)=>{
      ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
      const w={};
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        if(modus==="je-lauf")MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
        else if(modus==="aus")MUTATOREN=[];
        M.bau(1337+versatz+i*7919);
        // MESS-LECK HOCKEY/FELDSPIEL (04.10.): der Lauf ist STUMM, s. messLaufStumm() oben.
        messLaufStumm(M);
        const e=M.wert();
        for(const k in e)w[k]=(w[k]||0)+e[k]/n;
      }
      return w;
    };

    M.bau(1337);
    const namen=M.namen();
    const grund=durchlauf(null,null);
    // `opt.attribute` (05.12., nur Vorfilter): nur diese Attribute heben (gepaarte Saaten wie der volle Lauf); ohne die Option alle.
    const roh=EINFLUSS_ATTR.filter(at=>!eo.attribute||eo.attribute.indexOf(at)>=0).map(at=>{
      let summe=0;
      for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
      return {attribut:at, gewinn:+(summe/namen.length).toFixed(3)};
    });

    ATTR_HEBUNG=hebungVorher; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    if(artJS)artJS.jeSeite=altJeSeite;
    const summe=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/summe*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);

    // ABWEICHUNG ZUR MATRIX. Die eine Zahl, an der eine neue Disziplin haengt: Summe der
    // Betraege aus (gemessener Anteil minus Gewicht). Null hiesse, die Mechanik loest die
    // Wertung exakt ein; je hoeher, desto mehr belohnt sie etwas anderes. PP_MATRIX_JE_DISC
    // statt BASIS_JE_DISC (s. Kommentar bei dessen Definition): die Pp-Pflichtpruefung misst
    // ausdruecklich gegen die gesperrte Matrix, nicht gegen einen Anzeige-Override — fuer
    // alle Disziplinen ausser football bit-identisch.
    const W=eo.ziel==="variante"?kulisseZielgewichte(dId,eo.kulisse):(PP_MATRIX_JE_DISC[dId]||{});
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:dId, laeufe:n, anhebung:hoehe, mutatorModus:modus, saatVersatz:versatz,
      ...(eo.kulisse!=null?{kulisse:eo.kulisse}:{}), ...(eo.ziel?{ziel:eo.ziel, zielGewichte:W}:{}),
      abweichungPp:Math.round(abweichung*10)/10, reihen};
    } finally { kulisseSondenPin=pinVorher; }
  }
  // W_variante = PP_MATRIX_JE_DISC + K[d][id] (Konzept 2.1). Ohne Profil/Variante: die Matrix.
  function kulisseZielgewichte(d,id){
    const W={...(PP_MATRIX_JE_DISC[d]||{})};
    const P=KULISSEN_PROFILE[d]; const K=P&&id&&P.profil[id];
    if(K)for(const k in K)W[k]=(W[k]||0)+K[k];
    return W;
  }
  const spurtEinfluss=(n)=>einflussVon("spurt",n);

  // =====================================================================================
  // SLOT-BEWUSSTE PFLICHTSONDE FUER DEN QB-SLOT (football-kickoff-slot-plan-14-10.md
  // Schritt 3, "Was Schritt 3 braucht" in football-kicker-slot-14-10.md): einflussVon() oben
  // ruft M.bau() ohne jede Lineup-Platzierung — `place` bleibt leer, jeder Spieler laeuft
  // ueber den Rundlauf-Ruecfall mit `slotGesetzt:false`. bestimmeQB() (s. fkLosPasser-
  // Kommentar) liefert dort fuer JEDEN Spieler null, unabhaengig von QB_SLOT_BONUS — exakt
  // derselbe blinde Befund, den der Kicker/Punter-Slot (Schritt 2) schon hatte UND haben
  // durfte (sein Bonus ist additiv/klein, "kein No-Slot-Fall darf brechen" war die einzige
  // Auflage). Fuer den QB-Slot reicht das nicht: Chris' Auftrag verlangt ausdruecklich eine
  // SPUERBARE Wirkung ("genauso wie die blocker oder runner"), und ein bit-identisches
  // Ergebnis waere hier kein Beweis fuer Sicherheit, sondern ein blinder Fleck, der die
  // Kalibrierung verdeckt. Diese Sonde ist deshalb ein eigener, kleiner Zwilling von
  // einflussVon() (dasselbe Muster wie einflussVonSandsackFinale weiter oben) — JEDER
  // getestete Spieler wird zusaetzlich fuer die Dauer seines eigenen Durchlaufs per
  // `u.slotId/u.slotGesetzt` explizit in den uebergebenen Slot gezwungen (NACH M.bau(), VOR
  // M.lauf() — dasselbe Muster wie `slotErzwingen` in feldspielProbe oben), waehrend der
  // Grundlauf (kein Attribut gehoben) NIEMANDEN slottet. Das misst exakt das realistische
  // Kalibrierungsszenario: "ein Manager hat seinen besten Passer-Kandidaten als QB
  // aufgestellt — wie stark zahlt sich eine bessere Passer-Eignung jetzt aus?"
  //
  // KEIN Ersatz fuer die Blindmessung, eine ZWEITE Linse daneben: die Blindmessung
  // (einflussVon) bleibt die CLAUDE.md-Pflichtzahl fuer "bricht der No-Slot-Fall nicht" (hier
  // weiterhin bit-identisch erwartet, unabhaengig von QB_SLOT_BONUS); diese Sonde hier ist die
  // Pflichtzahl fuer "wirkt der Slot ueberhaupt, wenn er gesetzt ist" — beide zusammen, nicht
  // einzeln, sind die ehrliche Abnahme fuer einen Slot-Bonus, der laut Auftrag eine echte
  // Wirkung haben soll.
  function einflussVonMitSlot(dId,slotId,n,saatVersatz){
    const M=MOTOREN[dId];
    if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",reihen:[]};
    const hoehe=15; const versatz=saatVersatz||0;
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG; const mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();

    const erzwingeSlot=(wer)=>{
      if(!wer)return;
      for(const team of FSTEAM)for(const u of team)
        if(u.n===wer){u.slotId=slotId;u.slotGesetzt=true;}
    };
    const durchlauf=(wer,attribut)=>{
      ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
      const w={};
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
        M.bau(1337+versatz+i*7919);
        erzwingeSlot(wer); // NUR im Hebungslauf (wer!=null) -- Grundlauf bleibt ungeslottet.
        M.lauf();
        const e=M.wert();
        for(const k in e)w[k]=(w[k]||0)+e[k]/n;
      }
      return w;
    };

    M.bau(1337);
    const namen=M.namen();
    const grund=durchlauf(null,null);
    const roh=EINFLUSS_ATTR.map(at=>{
      let summe=0;
      for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
      return {attribut:at, gewinn:+(summe/namen.length).toFixed(3)};
    });

    ATTR_HEBUNG=hebungVorher; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    const summe=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/summe*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);
    // PP_MATRIX_JE_DISC statt BASIS_JE_DISC, s. Kommentar bei einflussVon() oben.
    const W=PP_MATRIX_JE_DISC[dId]||{};
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:dId, slotId, laeufe:n, anhebung:hoehe, saatVersatz:versatz,
      abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // =====================================================================================
  // E9-SONDE: WIRKT SICH DIE FORMKARTE SPUERBAR AUS? (Fable-Feedback 13.10., Abschnitt 9,
  // E9. Chris woertlich: "und funktioniert das mit der form sauber? wirkt es sich
  // spuerbar aus? Konntest du das schon messen?") Reine Messsonde, zero Wirkung auf ein
  // echtes Spiel — sie zieht Formkarten wie gewohnt (zieheFormkarten) und erzwingt danach
  // NUR FUER EINEN NAMENTLICH BENANNTEN SPIELER einen festen Kartenwert, genau wie
  // ATTR_HEBUNG ein Attribut nur fuer einen Spieler erzwingt. Gepaart wie einflussVon():
  // derselbe Lauf i liefert fuer "neutral" (Formkarte 0) und "stark" (Formkarte +hoehe)
  // denselben Mutatoren-/Gegner-Wurf, nur der eine Wert unterscheidet sich — der Unterschied
  // im Ergebnis ist deshalb ausschliesslich der Formkarte zuzuschreiben, nicht Rauschen.
  function formEinflussVon(dId,n,formPlus,saatVersatz){
    const M=MOTOREN[dId];
    if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",spieler:[]};
    const hoehe=formPlus==null?8:formPlus;
    const versatz=saatVersatz||0;
    const gesichert=M.sichern(); const formVorher=FORMKARTE; const mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();

    // EIN LAUF: zieht die Formkarten wie im Spiel, zwingt danach (falls gesetzt) `wer` auf
    // `erzwinge`, zieht die Mutatoren wie im Spiel (gepaart ueber i, s. einflussVon), baut
    // und spielt. Liefert `wert()` (das Mass, an dem auch die Pp-Abnahme haengt) UND den
    // RANG von `wer` im Feld (1 = bester), weil ein kleiner Prozentwert-Unterschied in
    // einer engen Partie trotzdem einen Rangplatz kosten/gewinnen kann.
    const durchlauf=(wer,erzwinge)=>{
      let wertSumme=0, rangSumme=0;
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        if(wer!=null&&erzwinge!=null)FORMKARTE[wer]=erzwinge;
        MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
        M.bau(1337+versatz+i*7919);
        M.lauf();
        const e=M.wert();
        wertSumme+=(e[wer]||0);
        if(wer!=null){
          const feld=Object.entries(e).sort((a,b)=>b[1]-a[1]);
          rangSumme+=1+feld.findIndex(([k])=>k===wer);
        }
      }
      return {wert:wertSumme/n, rang:wer!=null?rangSumme/n:null};
    };

    M.bau(1337);
    const namen=M.namen();
    const spieler=namen.map(wer=>{
      const neutral=durchlauf(wer,0);
      const stark=durchlauf(wer,hoehe);
      return {spieler:wer,
        wertNeutral:+neutral.wert.toFixed(3), wertStark:+stark.wert.toFixed(3),
        delta:+(stark.wert-neutral.wert).toFixed(3),
        rangNeutral:+neutral.rang.toFixed(2), rangStark:+stark.rang.toFixed(2),
        rangDelta:+(stark.rang-neutral.rang).toFixed(2)};
    });

    FORMKARTE=formVorher; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    const meanDelta=spieler.reduce((s,r)=>s+r.delta,0)/Math.max(1,spieler.length);
    const meanRangDelta=spieler.reduce((s,r)=>s+r.rangDelta,0)/Math.max(1,spieler.length);
    return {disziplin:dId, laeufe:n, formPlus:hoehe, saatVersatz:versatz,
      meanDelta:+meanDelta.toFixed(3), meanRangDelta:+meanRangDelta.toFixed(3), spieler};
  }

  // =====================================================================================
  // REINE DIAGNOSE-SONDE (CLAUDE.md "Formkarten-Kopplung", Punkt 30 aus chris-feedback-
  // breite-runde-13-10.md, Messrunde 15.10.): bewegt sich die MATRIX-GEWICHTETE Eignung
  // (gewichtet(a,BASIS_JE_DISC[d]) -- dieselbe Formel, mit der p.d.tdm/p.d.spurt ueberhaupt
  // erst entstanden sind, s. Kommentar bei bauSpurt) durch EXAKT den Attribut-Kanal, den die
  // Formkarte in Feldspiel/Buehne/Zeitfahren/Climbing/Spurt nimmt (mitAufschlag ueber
  // betroffeneAttribute(..,false)="breit"), um den erwarteten Kartenwert?
  //
  // Ruft NUR bestehende, reine Helferfunktionen auf (gewichtet, mitAufschlag,
  // betroffeneAttribute, BASIS_JE_DISC, SQUAD/OPP) -- schreibt NICHTS, mutiert KEINEN
  // Spielerzustand, ruft kein M.bau()/M.lauf() auf und hat keinen Bezug zu FORMKARTE/
  // MUTATOREN. Rein lesend, zero Wirkung auf ein echtes Spiel -- dasselbe Versprechen wie
  // jede andere Sonde in dieser Datei (s. z.B. formEinflussVon direkt darueber).
  //
  // Beantwortet NUR die halbe Frage: ob der ROHATTRIBUT-KANAL selbst matrixtreu ist. Die
  // andere Haelfte -- ob die tatsaechliche SPIELWERTUNG (die Sub-Skill-Rezepte R2, die die
  // jetzt veraenderten Attribute ANDERS gewichten koennen als die Matrix) denselben Effekt
  // zeigt -- deckt formEinflussVon() ab. Beide zusammen, nicht einzeln, sind die ehrliche
  // Abnahme fuer Punkt 30.
  function formAttrEigSonde(dId,formPlus){
    const hoehe=formPlus==null?4:formPlus;
    // PP_MATRIX_JE_DISC statt BASIS_JE_DISC: diese Sonde prueft ausdruecklich "ist der
    // Rohattribut-Kanal MATRIXtreu" (s. Kommentar oben), s. Begruendung bei dessen Definition.
    const W=PP_MATRIX_JE_DISC[dId]||{};
    const alle=[...SQUAD,...OPP];
    const reihen=alle.map(p=>{
      const vor=gewichtet(p.a,W);
      const nach=gewichtet(mitAufschlag(p.a,hoehe,betroffeneAttribute(null,dId,false),dId),W);
      return {spieler:p.n, eigVor:+vor.toFixed(3), eigNach:+nach.toFixed(3), delta:+(nach-vor).toFixed(3)};
    });
    const deltas=reihen.map(r=>r.delta);
    const mean=deltas.reduce((s,x)=>s+x,0)/Math.max(1,deltas.length);
    return {disziplin:dId, formPlus:hoehe, meanDelta:+mean.toFixed(3),
      minDelta:Math.min(...deltas), maxDelta:Math.max(...deltas), reihen};
  }

  // =====================================================================================
  // SANDSACK-FINALE-PFLICHTSONDE (Paket 1, Opus-Nebenbefund 1, docs/design/gewichtheben-
  // sandsack-rennen-opus-konzept-03-10.md Abschnitt 7.2/11.1): einflussVon() oben ist fuer
  // einen Teampunkt AUSSERHALB von `wert()` blind — es liest `M.wert()`, und das Finale
  // schreibt dort nie hinein (Bauregel oben bei baueSandsackFinale). Diese Sonde ist die
  // separate Budget-Methode fuer GENAU diesen Teampunkt: dieselbe Logik wie einflussVon
  // (ein Attribut bei einem Spieler um +10 heben, Gewinn messen, ueber alle Attribute
  // normieren, gegen die gesperrte Matrix vergleichen), aber mit einem ANDEREN "wert" —
  // der NEGIERTEN eigenen Rennzeit der Seite, auf der der Spieler steht (niedrigere Zeit
  // ist besser, s. sandsackFinaleWert unten). Absichtlich ein eigener, kleiner Zwilling
  // statt einer Erweiterung von einflussVon(): das haette jede bestehende Pp-Messung einer
  // Nicht-Heben-Disziplin unnoetig riskiert.
  //
  // SHARED-TEAM-ERGEBNIS, WIE BEI DER STAFFEL (vgl. VORGABE.staffel=144 oben): sechs
  // Traeger teilen sich EINE Rennzeit, deshalb gilt dieselbe n>=144-Lehre.
  function sandsackFinaleWert(){
    if(!LASTEN_FINALE)return {};
    const o={};
    for(const u of TEILNEHMER)o[u.n]=-LASTEN_FINALE.zeit[u.side];
    return o;
  }
  function einflussVonSandsackFinale(n,saatVersatz){
    const M=MOTOREN.gewichtheben;
    if(!M)return {disziplin:"gewichtheben-sandsack-finale", fehler:"kein Motor angemeldet", reihen:[]};
    const hoehe=10; // Opus 6.4: "je Spieler und Attribut +10 Punkte"
    const versatz=saatVersatz||0;
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG;
    if(M.vorher)M.vorher();

    const durchlauf=(wer,attribut)=>{
      ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
      const w={};
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        M.bau(1337+versatz+i*7919);
        messLaufStumm(M);
        const e=sandsackFinaleWert();
        for(const k in e)w[k]=(w[k]||0)+e[k]/n;
      }
      return w;
    };

    M.bau(1337);
    const namen=M.namen();
    const grund=durchlauf(null,null);
    const roh=EINFLUSS_ATTR.map(at=>{
      let summe=0;
      for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
      return {attribut:at, gewinn:+(summe/namen.length).toFixed(4)};
    });

    ATTR_HEBUNG=hebungVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    const summe=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/summe*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);
    const W=BASIS_JE_DISC.gewichtheben||{};
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:"gewichtheben-sandsack-finale", laeufe:n, anhebung:hoehe, saatVersatz:versatz,
      abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // BOXSCORE-SERIE: dasselbe Bau/Lauf-Muster wie einflussVon, aber statt eines
  // Einflussvektors ueber alle Attribute liefert sie Siegquote (favoritenlastig oder
  // ausgeglichen?) und, falls `heben` gesetzt ist, die Punkte EINES benannten Spielers je
  // Lauf — die direkte Antwort auf "gewinnt der Favorit oefter, und sieht man einen Star
  // im Boxscore". `heben` hat dieselbe Form wie ATTR_HEBUNG ({wer,attribut,plus}).
  function boxscoreSerie(dId,n,heben){
    const M=MOTOREN[dId];
    if(!M)return {fehler:"kein Motor angemeldet"};
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG;
    if(M.vorher)M.vorher();
    ATTR_HEBUNG=heben||null;
    let siegeL=0,siegeR=0,unentschieden=0; const punkteHeben=[], punkteTeamL=[], punkteTeamR=[];
    // AUFGABE-1-ABNAHME (Wurf-Distanz-Aufspaltung): zaehlt Feldwurf-VERSUCHE/TREFFER nach
    // Punktwert (2P="nah": dunk/nah/mit-Tier, 3P="fern": fern-Tier, s. `fern=tier==="fern"`
    // in wirf()) aus fsZuege (liegt in M.sichern() schon vor, s. MOTOREN[fd].sichern oben)
    // — insgesamt und, falls `heben` gesetzt ist, nur fuer den gehobenen Spieler. Nur
    // "treffer"/"fehlwurf" tragen `tier` im Log (block-Ereignisse nicht, s. loeseFlugAuf) —
    // bewusst nicht erweitert, um bei einer reinen Abnahme-Hilfsfunktion keine neue
    // Logging-Flaeche aufzumachen; die paar geblockten Versuche fehlen der Distanz-Zaehlung
    // dadurch, zaehlen aber weiterhin regulaer in feldwuerfe/feldwuerfeTreffer je Spieler.
    // Rein additiv, nur bei Feldspiel-Motoren gefuellt (sonst leer), aendert nichts an den
    // bisherigen Rueckgabefeldern.
    const fg={nah:{v:0,t:0},fern:{v:0,t:0}}, fgHeben={nah:{v:0,t:0},fern:{v:0,t:0}};
    for(let i=0;i<n;i++){
      zieheFormkarten(20260823+i*104729);
      M.bau(1337+i*7919);
      M.lauf();
      const s=M.sichern();
      punkteTeamL.push(s.fsPunkte[0]); punkteTeamR.push(s.fsPunkte[1]);
      if(s.fsPunkte[0]>s.fsPunkte[1])siegeL++; else if(s.fsPunkte[1]>s.fsPunkte[0])siegeR++; else unentschieden++;
      if(heben){
        const u=[...s.FSTEAM[0],...s.FSTEAM[1]].find(x=>x.n===heben.wer);
        if(u)punkteHeben.push(u.punkte);
      }
      if(s.fsZuege)for(const e of s.fsZuege){
        if(e.freiwurf||!(e.art==="treffer"||e.art==="fehlwurf")||e.tier==null)continue;
        const gruppe=e.tier==="fern"?"fern":"nah";
        fg[gruppe].v++; if(e.art==="treffer")fg[gruppe].t++;
        if(heben&&e.spieler&&e.spieler.n===heben.wer){
          fgHeben[gruppe].v++; if(e.art==="treffer")fgHeben[gruppe].t++;
        }
      }
    }
    ATTR_HEBUNG=hebungVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    return {n,siegeL,siegeR,unentschieden,punkteTeamL,punkteTeamR,punkteHeben,fg,fgHeben};
  }

  function bahnSerie(d,n){
    // WER SICH NICHT ANMELDET, WIRD NICHT STILL DURCH SPURT ERSETZT. BA() faellt ohne
    // Eintrag in BAHN_ART auf BAHN_ART.spurt zurueck — praktisch fuer den Normalfall,
    // gefaehrlich hier: ein Aufruf mit einer Buehnen- oder Arena-Disziplin wuerde sonst
    // lautlos Spurt-Zahlen unter falschem Namen ausliefern. Genau dieses Muster (eine
    // Konstruktion faellt still auf etwas Falsches zurueck) hat in dieser Sitzung schon
    // mehrfach Messungen verfaelscht.
    if(!BAHN_ART[d])throw new Error("bahnSerie: \""+d+"\" ist keine Bahn-Disziplin");
    const alt={disc, bahnDisc, LAEUFER, rennFertig, rennT, done};
    disc=d; bahnDisc=d;
    const summe={}; let leerGesamt=0, schattenGesamt=0, laeufe=0;
    // FALLEN-TYP-DIAGNOSE (Bahn Paket 2, 02.10., Isolationspruefung fuer die rezept.WUCHT-
    // Kalibrierung, docs/design/bahn-takeshi-wucht-kalibrierung-02-10.md): sauber/durchbruch/
    // sturz je Fallen-TYP (TECHNIK/WENDIGKEIT/WUCHT/STEHEN/ROBUST), aus `u.fallen` gelesen
    // (B.5/B.6 des Takeshi-Plans, s. Schreibstelle in stepSpurt). Reiner Zaehler -- liest nur,
    // schreibt nichts zurueck, kein rr()-Aufruf, kein Einfluss auf eine laufende Simulation.
    // Ausserhalb von Takeshi/Spurt fuehrt kein Laeufer `u.fallen`, bleibt also leer.
    const fallenTyp={};
    for(let i=0;i<n;i++){
      zieheFormkarten(20260823+i*104729);
      bauSpurt(1337+i*7919);
      let g=0; while(!done&&g<bahnMaxT()){ stepSpurt(1/60); g+=1/60; }
      laeufe++;
      // EIGENE LAUFZEIT (bahnZeit), nicht die Zieluhrzeit — dieselbe Korrektur wie in
      // bahnRangliste/MOTOREN[bd].wert() (s. dort); fuer jede Bahn ausser Zeitfahren
      // bit-identisch.
      const sortiert=[...LAEUFER].sort((a,b)=>(bahnZeit(a)??99)-(bahnZeit(b)??99));
      sortiert.forEach((u,platz)=>{
        const e=summe[u.n]||(summe[u.n]={n:u.n,seite:u.seite,plan:u.plan,eig:u.eig,
          platz:0,zeit:0,schatten:0,leer:0,stolper:0,tackles:0,getackelt:0,wechsel:0,
          // CHAOS-DIAGNOSE (Takeshi's Castle): ausgewichene Rempler und Gedraenge-Stopps
          // je Laeufer. Ausserhalb von Takeshi fuehrt keine Bahn die Felder, dort bleiben
          // beide Spalten 0 — die Serie zaehlt nur mit, sie rechnet nichts.
          ausgewichen:0,gedraengt:0,gedraengeZeit:0});
        e.platz+=platz+1; e.zeit+=bahnZeit(u)??90;
        e.schatten+=u.schattenS/Math.max(0.1,u.schattenS+u.spitzeS);
        e.leer+=u.leer?1:0; e.stolper+=u.gestolpert; e.tackles+=u.tackles; e.getackelt+=u.getackelt;
        e.ausgewichen+=u.ausgewichen||0; e.gedraengt+=u.gedraengt||0; e.gedraengeZeit+=u.gedraengeZeit||0;
        leerGesamt+=u.leer?1:0; schattenGesamt+=u.schattenS/Math.max(0.1,u.schattenS+u.spitzeS);
        for(const f of (u.fallen||[])){
          const t=fallenTyp[f.typ]||(fallenTyp[f.typ]={sauber:0,durchbruch:0,sturz:0,n:0});
          t.n++;
          if(f.aus==="durchbruch")t.durchbruch++; else if(f.aus==="sturz")t.sturz++; else t.sauber++;
        }
      });
    }
    disc=alt.disc; bahnDisc=alt.bahnDisc; LAEUFER=alt.LAEUFER; rennFertig=alt.rennFertig;
    rennT=alt.rennT; done=alt.done;
    zieheFormkarten(20260823);
    const reihen=Object.values(summe).map(e=>({n:e.n,seite:e.seite,plan:e.plan,
      eig:Math.round(e.eig*10)/10,
      platz:+(e.platz/laeufe).toFixed(2), zeit:+(e.zeit/laeufe).toFixed(2),
      schatten:Math.round(e.schatten/laeufe*100), leerQuote:Math.round(e.leer/laeufe*100),
      stolper:+(e.stolper/laeufe).toFixed(2), tackles:+(e.tackles/laeufe).toFixed(2),
      getackelt:+(e.getackelt/laeufe).toFixed(2),
      ausgewichen:+(e.ausgewichen/laeufe).toFixed(2), gedraengt:+(e.gedraengt/laeufe).toFixed(2),
      gedraengeZeit:+(e.gedraengeZeit/laeufe).toFixed(2)})).sort((a,b)=>a.platz-b.platz);
    const koepfe=Math.max(1,reihen.length);
    const fallenNachTyp=Object.fromEntries(Object.entries(fallenTyp).map(([t,c])=>[t,
      {n:c.n, sauberPct:Math.round(c.sauber/c.n*1000)/10, durchbruchPct:Math.round(c.durchbruch/c.n*1000)/10,
       sturzPct:Math.round(c.sturz/c.n*1000)/10}]));
    return {disziplin:d, laeufe, reihen,
      leerQuote:Math.round(leerGesamt/(laeufe*koepfe)*100),
      schattenAnteil:Math.round(schattenGesamt/(laeufe*koepfe)*100),
      fallenNachTyp};
  }
  const spurtSerie=(n)=>bahnSerie("spurt",n);

