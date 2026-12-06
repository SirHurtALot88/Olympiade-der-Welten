  // ============ WETTESSEN „DIE MAUER, DIE HALTUNG" (K1 + K2) ============
  // docs/design/wettessen-nachtkonzept-03-10.md, Abschnitt 3 (K1/K2) und Anhang A, gebaut 04.10.
  //
  // K1 — DIE MAUER ALS FUELLSTAND. Statt einer festen Mauer-Minute ein Magen-Budget: der
  // Fuellstand ist die Summe der bisher gegessenen Minutenpunkte, die Kapazitaet
  // K = 65 + AUSDAUER·k (AUSDAUER = stamina 50/health 30/will 20). Wer vorne mehr isst, ist
  // frueher voll — Chris' "mehr Risiko → uebertrifft sich oder bricht ein" als EINE Regel, ohne
  // Zusatzwuerfel. Drei Phasen ergeben sich, sie werden nicht gesetzt:
  //   vor der Mauer   Basis 20+GRUNDLAGE·0,7 (KEIN `ermued` mehr — AUSDAUER traegt jetzt K),
  //                   Erfolgschance und Bonus wie bisher
  //   hinter der Mauer Basis × Mauerfaktor (0,45+NERVEN·0,005, gedeckelt 0,4-0,95), Erfolg −0,05,
  //                   halber Bonus — ab hier isst nur noch der Wille
  //   Schlussminute   (Minute 10) WAGNIS-Trade-off doppelt, voller Bonus ("Final Bite")
  // Genau ein rr() je Minute wie im generischen Block; kein Zustand zwischen Essern (keine
  // Wechselwirkung — die Feldgroessen-Robustheit 2-6 bleibt per Bauart erhalten).
  //
  // K2 — DIE HALTUNG je Esser, vorab (kein Live-Eingriff):
  //   sprint         Minute 1-4: Basis ×1,10, Erfolg −0,10; Kapazitaet ×0,92 (frueher voll)
  //   gleichmaessig  bit-identisch zu K1 ohne Zusatz (der Standard)
  //   schlussspurt   Minute 1-7: Basis ×0,97; Minute 8-10: Bonus ×1,5, WAGNIS-Trade-off doppelt,
  //                  hinter der Mauer Mauerfaktor + max(0,NERVEN−50)·0,004 (Deckel 0,98)
  // KI-Vorgabe deterministisch aus den Werten des Essers (Muster berechneFokusAuto): nach
  // NERVEN — s. wettessenKiHaltung(). Der Konzepttext warnt: der erste Parametersatz ergab
  // "Sprint immer am besten" (toter Knopf). Kalibrierkriterium deshalb gemessen, nicht
  // angenommen: jede Haltung ist fuer mindestens ein Fuenftel der Esser die beste (Erwartung
  // ueber feste Zufallsstroeme, s. buehneDiagVon/scripts/miss-wettessen-mauer.mjs), und die beste
  // Haltung haengt an NERVEN, nicht an `eig`.
  const WETTESSEN_HALTUNGEN=["sprint","gleichmaessig","schlussspurt"];
  const WETTESSEN_K_BASIS=65, WETTESSEN_K_AUSDAUER=5;
  const WETTESSEN_MAUER_BASIS=0.45, WETTESSEN_MAUER_NERVEN=0.005;
  const WETTESSEN_MAUER_MIN=0.4, WETTESSEN_MAUER_MAX=0.95;
  const WETTESSEN_MAUER_ERFOLG=-0.05, WETTESSEN_MAUER_BONUS=0.5;
  // KALIBRIERT AM MOTOR (04.10., Kaderfamilie live-save, 12 Spiele × 5 Paarungen, Erwartung je
  // Esser ueber 40 feste Stroeme, s. scripts/miss-wettessen-mauer.mjs). Die Konzept-Startwerte
  // (Sprint-Erfolg −0,10, Schlussspurt-Bonus ×1,5, NERVEN-Zuschlag 0,004, frueh ×0,97) ergaben
  // am echten Motor genau die Falle, vor der das Papier warnt — nur andersherum: Sprint war fuer
  // 7 % der Esser die beste Wahl (toter Knopf), Schlussspurt fuer 69 % (Pflichtknopf), und die
  // beste Haltung hing staerker an der Eignung (0,46) als an NERVEN (0,39). Raster ueber
  // Sprint-Erfolg {−0,06 … −0,10}, Sprint-K {0,92 … 0,96}, Schlussspurt-Bonus {1,1 … 1,5},
  // NERVEN-Zuschlag {0,004 … 0,01}, frueh {0,96 … 0,97}: gewaehlt der ausgewogenste Satz —
  // beste Wahl Sprint 26 % · Gleichmaessig 27 % · Schlussspurt 47 %, nach NERVEN sortiert
  // (Mittel 64 / 44 / 73), rho(beste Haltung, NERVEN) 0,65 > rho(…, Eignung) 0,62.
  const WETTESSEN_SPRINT_MINUTEN=4, WETTESSEN_SPRINT_BASIS=1.10, WETTESSEN_SPRINT_ERFOLG=-0.07, WETTESSEN_SPRINT_K=0.92;
  const WETTESSEN_SCHLUSS_FRUEH_BASIS=0.965, WETTESSEN_SCHLUSS_AB_MINUTE=8, WETTESSEN_SCHLUSS_BONUS=1.18;
  const WETTESSEN_SCHLUSS_NERVEN_K=0.006, WETTESSEN_SCHLUSS_MAUER_MAX=0.98;
  const WETTESSEN_KI_SCHLUSS_AB=60, WETTESSEN_KI_GLEICH_UNTER=45;
  const wettessenKapazitaet=(L,haltung)=>
    (WETTESSEN_K_BASIS+L.AUSDAUER*WETTESSEN_K_AUSDAUER)*(haltung==="sprint"?WETTESSEN_SPRINT_K:1);
  function wettessenKiHaltung(L){
    if(L.NERVEN>=WETTESSEN_KI_SCHLUSS_AB)return "schlussspurt";
    if(L.NERVEN<WETTESSEN_KI_GLEICH_UNTER)return "gleichmaessig";
    return "sprint";
  }
  // DER MINUTENRECHNER — eine reine Funktion der Sub-Skills, der Haltung und einer Wurfquelle.
  // Im Spiel ist die Quelle rr() (genau ein Wurf je Minute, s. wettessenMauerSetz()), in der
  // Messdiagnose ein privater Strom. Liefert die fertigen runden[]-Eintraege.
  function wettessenMauerRunden(L,haltung,art,wurfQuelle){
    const sprint=haltung==="sprint", schluss=haltung==="schlussspurt";
    const K=wettessenKapazitaet(L,haltung);
    const mfGrund=Math.max(WETTESSEN_MAUER_MIN,Math.min(WETTESSEN_MAUER_MAX,
      WETTESSEN_MAUER_BASIS+L.NERVEN*WETTESSEN_MAUER_NERVEN));
    const runden=[]; let fuell=0, mauerGesehen=false;
    // BUEHNE MEHR INHALT (29.11.): drei Gaenge -- jeder Gang ist ein eigener Zehn-Minuten-Wettbewerb (Mauer, Sprint- und
    // Schlussspurt-Minuten, letzte Minute je Gang). Bei einem Gang ist NB=rundenN und alles bit-gleich zu vorher.
    const NB=bnBlockN(art);
    for(let ri=0;ri<art.rundenN;ri++){
      const rl=bnLokal(art,ri);
      if(rl===0&&ri>0){ fuell=0; mauerGesehen=false; }
      const minute=rl+1, letzte=rl===NB-1;
      const hinter=fuell>K;
      const mauerNeu=hinter&&!mauerGesehen; if(hinter)mauerGesehen=true;
      const spaet=schluss&&minute>=WETTESSEN_SCHLUSS_AB_MINUTE;
      let basis=20+L.GRUNDLAGE*0.7, dErf=0, bonusMul=1, wagMul=1;
      if(sprint&&minute<=WETTESSEN_SPRINT_MINUTEN){ basis*=WETTESSEN_SPRINT_BASIS; dErf+=WETTESSEN_SPRINT_ERFOLG; }
      if(schluss&&!spaet)basis*=WETTESSEN_SCHLUSS_FRUEH_BASIS;
      if(hinter){
        const mf=spaet?Math.min(WETTESSEN_SCHLUSS_MAUER_MAX,mfGrund+Math.max(0,L.NERVEN-50)*WETTESSEN_SCHLUSS_NERVEN_K):mfGrund;
        basis*=mf; dErf+=WETTESSEN_MAUER_ERFOLG; bonusMul*=WETTESSEN_MAUER_BONUS;
      }
      if(letzte){ wagMul=2; bonusMul=Math.max(bonusMul,1); }
      if(spaet){ wagMul=2; bonusMul*=WETTESSEN_SCHLUSS_BONUS; }
      const erfolg=Math.max(0.05,Math.min(0.94,0.15+L.TECHNIK*0.0055+L.NERVEN*0.0035
        -(L.WAGNIS-50)*BUEHNE_WAGNIS_RISIKO*wagMul+dErf));
      const wagnisFaktor=Math.max(0,0.7+(L.WAGNIS-50)*BUEHNE_WAGNIS_ERTRAG*wagMul);
      const wurf=wurfQuelle();
      let punkte, ereignis, knapp=false;
      if(wurf<erfolg){
        punkte=basis+L.SPITZENMOMENT*0.35*wagnisFaktor*bonusMul;
        ereignis=art.erfolgWort;
      } else {
        punkte=basis*art.failAbzug;
        ereignis=art.failWort;
        knapp=(wurf-erfolg)<(1-erfolg)*KUER_KNAPP_ANTEIL;
      }
      punkte=Math.max(0,Math.round(punkte+L.PUBLIKUM*0.12));
      fuell+=punkte;
      runden.push(bnBloecke(art)>1?{punkte,ereignis,knapp,mauer:hinter,mauerNeu,fuell,gang:bnBlockVon(art,ri)}
        :{punkte,ereignis,knapp,mauer:hinter,mauerNeu,fuell});
    }
    return runden;
  }
  // DER SPIELPFAD: Haltung waehlen (Messvorgabe > Aufstellung > KI) und die Minuten mit rr()
  // rechnen. Bei Flag-Stufe 1 (nur K1) gilt fuer alle "gleichmaessig" — die Haltung ist erst
  // Teil von Stufe 2.
  // STRATEGIE-VORLAGE (Pilot 17.11., s. STRATEGIE_VORLAGEN oben): die Team-Vorlage verschiebt die
  // KI-Haltung jedes Essers um EINE Stufe auf der Leiter gleichmaessig -> schlussspurt -> sprint
  // (Konzept Empfehlung 3: verschieben, nicht alle gleich setzen -- der Draufgaenger bleibt der
  // Wildeste). "kontrolliert" (-1) Richtung gleichmaessig, "reinhauen" (+1) Richtung sprint, an den
  // Enden geklemmt. Rangfolge (Konzept 3.2): Messvorgabe > Einzel-Haltung des Spielers > Vorlage des
  // Teams > KI-Vorgabe. Nur Verhalten: die drei Haltungen sind die seit 04.10. abgenommene
  // Mechanik (wettessenMauerRunden), dieselbe Zahl rr()-Wuerfe je Minute, kein Sub-Skill aendert sich.
  const WETTESSEN_VORLAGE_LEITER=["gleichmaessig","schlussspurt","sprint"];
  function wettessenVorlageHaltung(ki,richtung){
    const i=WETTESSEN_VORLAGE_LEITER.indexOf(ki);
    if(i<0)return ki;
    return WETTESSEN_VORLAGE_LEITER[Math.max(0,Math.min(WETTESSEN_VORLAGE_LEITER.length-1,i+richtung))];
  }
  function wettessenMauerSetz(L,p,seite,art){
    if(BUEHNE_FLAGS.wettessenMauer>=2){
      const vorgabe=buehneHaltungVon(p,seite,WETTESSEN_HALTUNGEN);
      const vorlage=vorgabe?null:strategieVorlageVon("wettessen",seite);
      if(vorlage){
        const ki=wettessenKiHaltung(L);
        L.haltung=wettessenVorlageHaltung(ki,STRATEGIE_VORLAGEN.wettessen[vorlage]);
        L.haltungQuelle="vorlage";
        strategieVorlageKF.set(L,{vorlage, ki});
      } else {
        L.haltung=vorgabe||wettessenKiHaltung(L);
        L.haltungQuelle=vorgabe?"vorgabe":"ki";
      }
    } else {
      L.haltung="gleichmaessig"; L.haltungQuelle="k1";
    }
    L.mauerK=wettessenKapazitaet(L,L.haltung);
    L.runden=wettessenMauerRunden(L,L.haltung,art,rr);
    const m=L.runden.findIndex(r=>r.mauerNeu);
    L.mauerMinute=m>=0?m+1:null;
  }

