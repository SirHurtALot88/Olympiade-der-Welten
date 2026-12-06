  // ================ SPURT: DER SCHRITT KOMMT AUS DEM TEMPO (stepHuerden, Ziel 9) ================
  // Angeschlossen ueber bahnBewegung() oben, exklusiv auf `art.spurt` gegated
  // (`if(art.spurt && typeof stepHuerden==="function"){...}` — dieser Waechter wartete seit
  // PR 0.3 auf genau diese Funktion, "Rein deskriptiv, ohne Wirkung, bis Ziel-PR 9
  // stepHuerden() liefert", s. BAHN_ART.spurt-Kopfkommentar). Spurt war damit die letzte der
  // vier Bahnen ohne eigene Bewegungspose — Takeshi (stepParcours)/Staffel (stepStaffel)/
  // Zeitfahren (stepZeitfahren) hatten ihre schon.
  //
  // DIESELBE URSACHE WIE BEI ZEITFAHREN (Chris 13.09., "lauf animationen! momentan schweben
  // alle" — PR #908, s. stepZeitfahren-Kommentar direkt oberhalb): `stepSim()` springt fuer
  // JEDE Bahn-Disziplin ueber `if(istBahn(disc))return stepSpurt(dt);` aus der Funktion,
  // BEVOR die Zeile `t+=dt;` erreicht wird — die globale Sprite-Animationsuhr `t` bleibt auf
  // der gesamten Bahn eingefroren. `zeichneSpurt()`s `parcSpriteArg.vizAniPhase:u.vizSchritt`
  // liest deshalb, wenn niemand `u.vizSchritt` schreibt, `zeichneSprite()`s Rueckfallformel
  // `(t*7+u.id)` — bei eingefrorenem `t` eine KONSTANTE je Laeufer: jede Figur gleitet als
  // stehendes Einzelbild ueber die Bahn. PR #908 hat das nur fuer Time-Trial behoben
  // (`art.zeitfahren`-Zweig in bahnBewegung); dieselbe Lecke stand fuer Spurt weiterhin offen
  // (empirisch bestaetigt VOR dieser Aenderung: `typeof stepHuerden` war `"undefined"`, der
  // Waechter in bahnBewegung() also ein stiller No-Op, exakt wie der Kopfkommentar an
  // BAHN_ART.spurt es seit PR 0.3 ankuendigt).
  //
  // DAS MUSTER 1:1 AUS stepZeitfahren UEBERTRAGEN — mit einer Kuerzung: Spurt kennt keine
  // Startrampe (`art.startAbstand` ist nur bei Time-Trial gesetzt, s. BAHN_ART["time-trial"];
  // Spurts `u.startT` bleibt fuer jeden Laeufer 0, alle starten gemeinsam), der
  // `wartet`/`vizRampe`-Zweig aus stepZeitfahren entfaellt deshalb ganz. Neu dazu kommt der
  // Hindernis-Stopp: waehrend `u.huerde>0` (Technik-/Wucht-Wurf an einer Station laeuft, s.
  // BAHN_ART.spurt.hindernisTypen/huerdePreis) treten die Beine still, genau wie beim
  // Warten auf der Zeitfahren-Rampe.
  //
  // DERSELBE VERTRAG WIE stepZeitfahren/stepStaffel/stepParcours, WOeRTLICH: geschrieben
  // werden AUSSCHLIESSLICH neue, praesentationale viz*-Felder (`vizSchritt`,
  // `vizErschoepft`, seit dem Ton-/Pose-Auftrag unten zusaetzlich `vizHuerdeTon`,
  // `vizRissTon`, `vizZielTon`, `vizHuerde`), NIEMALS
  // u.pos/u.v/u.reserve/u.huerde/u.fertig/rennT/rennFertig/done, und es faellt KEIN
  // rr()-Aufruf an — disziplinProbe()/miss-alle-disziplinen.mjs durchlaufen diese Funktion
  // mit jedem Frame mit. NACHGEMESSEN, nicht nur behauptet: `node scripts/miss-alle-
  // disziplinen.mjs 24 spurt` liefert vor und nach dieser Funktion exakt dieselbe
  // Rangtreue (s. PR-Beschreibung) — die einzige Bewegung, die Spurt in dieser PR zeigt,
  // kommt aus der Feldgroessen-Aenderung (jeSeite 4->6) oben, nicht von hier. `sfx()` ruft
  // nachweislich nie `rr()` und ist ohne AudioContext ein stiller No-Op — derselbe Vertrag,
  // mit dem stepStaffel()/stepZeitfahren() oben schon Ton aus einer step*-Funktion loesen.
  const HUERDEN_SCHRITT_PX=46;   // dieselbe Trittfrequenz-Kalibrierung wie ZF_SCHRITT_PX oben
  let spurtStartschussAn=false;  // rein praesentational; s. reset() fuer den N1-Fix (PR #879-Muster)
  function stepHuerden(dt,art){
    // STARTSCHUSS: einmal je Rennen, dasselbe Modul-Flaggen-Muster wie
    // staffelStartschussAn (s. dort) — reset() setzt sie explizit zurueck (N1-Fix), sonst
    // bliebe der Startschuss ab dem zweiten Spurt-Rennen stumm.
    if(!spurtStartschussAn){ sfx("spurt","startschuss"); spurtStartschussAn=true; }
    const dtSicht=dt*zeitFaktor();          // Sekunden, die der ZUSCHAUER erlebt
    for(const u of LAEUFER){
      if(u.vizSchritt==null){
        u.vizSchritt=(u.id||0)*2.3; u.vizErschoepft=0;
        // TON-/POSE-MERKER (A4+M4, Opus-Plan 16.09. Abschnitt 5.2): dasselbe Init-Muster
        // wie bei stepZeitfahren oben. `vizHuerdeTon` haelt den zuletzt GESEHENEN
        // Huerde-Zustand fest (Kante, nicht Zustand — sonst ein Klick je Frame waehrend der
        // ganzen Huerdenberuehrung statt eines einzigen). `vizHuerde` ist NEU fuer M4 (den
        // Sprungausschlag in zeichneSpurt(), s. dort): weich nachgezogen aus `u.huerde>0`,
        // exakt dieselbe `1-Math.exp(-dt/…)`-Glaettung wie `vizErschoepft` zwei Zeilen
        // darunter.
        u.vizHuerdeTon=false; u.vizRissTon=false; u.vizZielTon=false; u.vizHuerde=0;
      }
      // BUGFIX (Chris' Meldung, Screenshot "Von vorn"/Nahili-Ke: "sie hat beim rennen
      // teilweise immer die stand animation noch mit drin"): die Zeile stand bis hierher
      // als `const faehrt=u.fertig==null && !(u.huerde>0); if(faehrt)u.vizSchritt+=...` —
      // "WAEHREND EINES HINDERNIS-STOPPS TRETEN DIE BEINE STILL, derselbe Gedanke wie
      // stepZeitfahrens Startrampe". Das stimmte, SOLANGE `u.huerde>0` auch wirklich
      // `u.v===0` bedeutete. Seit dem "Kriechen"-Paket (spurtSaeule.kriechen, per Default
      // AN, s. `let spurtSaeule={aktiv:true,...,kriechen:true}` oben und Chris' Freigabe
      // 04.10.) ist das nicht mehr so: tempoVon() multipliziert waehrend `u.huerde>0` mit
      // `(u.kriechK||0)` statt mit 0 (Spurt: `kriechAnteil:0.25`, s. BAHN_ART.spurt) — der
      // Laeufer KRIECHT mit 25% Tempo weiter vorwaerts, steht also nicht mehr wirklich.
      // Nachgemessen (Playwright, echtes Spurt-Rennen): `u.pos` ruckelt an jeder der sieben
      // Huerden-Stationen sichtbar weiter (v ~25% statt 0), waehrend `u.vizSchritt` hier
      // exakt einfriert (gemessen: 20 Frames in Folge exakt derselbe Wert) — die Figur
      // gleitet die ganze Stationsdauer (`huerdePreis`, hier 1,45s) im eingefrorenen
      // Gehbild voran: genau die "Stand-Animation mitten im Rennen", die Chris sah, und das
      // an JEDER der sieben Stationen, nicht nur bei einem echten Sturz (den zeigt ohnehin
      // schon `u.down` -> "hurt"/"tod", unabhaengig von dieser Zeile).
      //
      // FIX: derselbe Lesezugriff wie bei stepParcours/stepClimbing (`u.v`, das tempoVon()
      // bereits korrekt auf die Kriech-Geschwindigkeit herunterskaliert hat) OHNE die
      // zusaetzliche `!(u.huerde>0)`-Bremse — ist `u.v` durch das Kriechen klein, aber
      // nicht 0, laeuft die Schrittphase proportional langsam mit statt stillzustehen; ist
      // `u.v` (z. B. ohne das Kriechen-Paket, QA-Schalter aus) wirklich 0, bleibt die
      // Schrittphase trotzdem von selbst stehen (0*dt=0) — bit-identisch zum alten
      // Verhalten fuer genau den Fall, fuer den es gedacht war. Reine Praesentation: liest
      // nur `u.v`/`u.fertig`, schreibt ausschliesslich `u.vizSchritt` (dasselbe Feld wie
      // vorher), kein rr(), keine Ruecklesung durch tempoVon()/MOTOREN.spurt.wert() —
      // derselbe Vertrag wie der Rest dieser Funktion.
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/HUERDEN_SCHRITT_PX;
      // ---- HUERDEN-TON (TON_KATALOG.spurt.huerde), an der KANTE `u.huerde>0`: feuert nur
      // beim EINTRITT in den Hindernis-Stopp, nicht in jedem Frame, waehrend er anhaelt.
      const huerdeAktiv=u.huerde>0;
      if(huerdeAktiv && !u.vizHuerdeTon)sfx("spurt","huerde");
      u.vizHuerdeTon=huerdeAktiv;
      // M4: HUERDENFLUG-POSE, weich aus `u.huerde>0` nachgezogen (s. Kommentar oben) --
      // gelesen von zeichneSpurt() als Sprunghoehe/Beinstreckung, exakt nach dem
      // zfTilt/zfHaltung-Muster, das PR #948 fuer Zeitfahren vorgemacht hat.
      u.vizHuerde+=((huerdeAktiv?1:0)-u.vizHuerde)*(1-Math.exp(-dt/0.12));
      // ---- RISS-TON (TON_KATALOG.spurt.riss), an der Kante `u.leer` (Erschoepfung
      // erreicht) -- derselbe Zustand, den `ziel` zwei Zeilen unten fuer `vizErschoepft`
      // schon liest, hier nur als Einmal-Ereignis statt einer stetigen Anzeige.
      if(u.leer && !u.vizRissTon){ u.vizRissTon=true; sfx("spurt","riss"); }
      // ERSCHOEPFUNG, 0..1 — zeichenidentisch zu stepZeitfahren (s. dort fuer die
      // Begruendung der Konstanten 0,35).
      const anteil=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      const ziel=u.leer?1:Math.max(0,1-anteil/0.35);
      u.vizErschoepft+=(ziel-u.vizErschoepft)*(1-Math.exp(-dt/0.35));
      // ---- ZIEL-TON (TON_KATALOG.spurt.ziel), einmalig wie bei stepZeitfahren/stepStaffel.
      if(u.fertig!=null && !u.vizZielTon){ u.vizZielTon=true; sfx("spurt","ziel"); }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus dem Zieleinlauf von stepSpurt() gezogen, Aufruf dort an derselben Stelle als
  // `if(BA().spurt&&spurtSaeule.aktiv&&zielPlatz===2&&!spurtFotofinishGezeigt)spurtFotofinish(u);`. Kein rr().
  function spurtFotofinish(u){
    // S-N5 FOTOFINISH-LUPE (Spurt, nur mit QA-Schalter): liegt Platz 2 weniger als
    // 0,1 echte Sekunden hinter Platz 1, ein eigener Banner mit dem Abstand. KEINE
    // Pause, kein Standbild, keine Wandzeit — nur der Banner ueber den laufenden Bildern
    // (die angehaltene Sekunde aus dem Konzept waere Klasse T und ist nicht gebaut).
    const erster=rennFertig.filter(x=>!x.raus)[0];
    const real=erster?bahnRealSek(rennT-erster.fertig):null;
    if(real!=null&&real<SPURT_FOTOFINISH_SEK){
      spurtFotofinishGezeigt=true;
      callout("FOTOFINISH · "+erster.n+" vor "+u.n+" um "+real.toFixed(2).replace(".",",")+" s");
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Hindernis-Schleife von stepSpurt() gezogen, Aufruf dort als
  // `if(u.jokerIdx!=null && !u.jokerGenommen && HUERDEN_N().indexOf(h)===u.jokerIdx){ spurtJokerNehmen(u,A,h); continue; }`
  // -- das `continue` bleibt im Chassis. Kein rr().
  function spurtJokerNehmen(u,A,h){
  // S-N1 JOKER (Spurt, QA-Schalter): an SEINER Joker-Station kein Stopp, kein Wurf,
  // kein Sturz — er biegt in die Schleife ab. Der Ueberstand dieses Ticks zaehlt schon
  // als Schleifenstrecke. Ohne Schalter ist u.jokerIdx undefined, der Vergleich falsch.
    u.jokerGenommen=true; u.jokerPos=h;
    u.umwegRest=Math.max(0,(A.jokerLaenge||0)-(u.pos-h)); u.pos=h;
    const ji=u.jokerIdx, jw=(A.hindernisWorte||[])[ji]||("Station "+(ji+1));
    schwebe({...laeuferSchwebeXY(u,-20),txt:"JOKER",life:1.1,crit:false,_laeufer:u.id});
    feedEreignis(u.seite,u.n+" nimmt den Joker — läuft außen um "+jw+" herum.");
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus stepSpurt() gezogen (Fortschritt des Ticks), Aufruf dort als
  // `if(u.umwegRest>0)spurtJokerSchleife(u,dt,strecke); else u.pos+=u.v*dt/strecke;`. Kein rr().
  function spurtJokerSchleife(u,dt,strecke){
    // S-N1 JOKER-SCHLEIFE (Spurt, QA-Schalter): solange `u.umwegRest` offen ist, fliesst der
    // Fortschritt zuerst in die Schleife — er laeuft, aber nicht auf der Hauptstrecke. Ohne
    // Schalter ist umwegRest undefined und die Zeile im else-Zweig die alte.
    const schritt=u.v*dt/strecke, ab=Math.min(u.umwegRest,schritt);
    u.umwegRest-=ab; u.pos+=schritt-ab;
    if(u.umwegRest<=0){
      u.umwegRest=0;
      schwebe({...laeuferSchwebeXY(u,-20),txt:"zurück auf der Bahn",life:.8,crit:false,_laeufer:u.id});
    }
  }

