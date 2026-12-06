  // =====================================================================================
  // STAFFEL: GANZE RUNDE, PUSTE WIRKT (17.11., Block 2 der Vier-Teams-Runde,
  // docs/design/vier-teams-staffel-battlefield-17-11.md). Alles hier haengt an
  // `BAHN_ART.staffel.rundePuste`; keine andere Bahn fuehrt das Feld und erreicht keine Zeile.
  //
  // FADE: unter `fadeAb` Rest-Puste verliert der Laeufer stetig Tempo, bis `fadeMin` bei leerem
  // Tank -- das "Sterben" auf der Zielgeraden einer 400-m-Runde, kein Schalter von voll auf leer.
  function staffelRundeFade(u){
    const P=BA().rundePuste;
    if(!P||!(u.reserveMax>0))return 1;
    const f=Math.max(0,Math.min(1,u.reserve/u.reserveMax));
    if(f>=P.fadeAb)return 1;
    return P.fadeMin+(1-P.fadeMin)*(f/P.fadeAb);
  }
  // TIEFSTER STAND UND EINBRUCH JE LAEUFER -- reine Buchhaltung fuer Sonde/Anzeige, NEBEN dem
  // Laeufer (WeakMap), damit kein neues Feld am Laeuferobjekt den Rennzustand aufblaeht.
  const STAFFEL_RUNDE_BUCH=new WeakMap();
  function staffelRundeBuchen(u){
    if(!(u.reserveMax>0))return;
    let b=STAFFEL_RUNDE_BUCH.get(u);
    if(!b){ b={min:1, eingebrochen:false}; STAFFEL_RUNDE_BUCH.set(u,b); }
    const f=u.reserve/u.reserveMax;
    if(f<b.min)b.min=f;
    if(u.reserve<=0)b.eingebrochen=true;
  }
  // RENNEINTEILUNG NACH DER EIGENEN PUSTE (statt nach dem Slot): reicht der Vorrat fuer eine
  // Volllast-Runde, geht er an ("angehen"); sonst teilt er sich ein ("halten"). Der Slot spielt
  // keine Rolle mehr (kein Bias je Abschnitt, s. K2 an BAHN_ART.staffel.plaene); "Schlussmann"
  // bleibt als Ansage-Option. "Reicht" heisst: erwarteter Volllast-Verbrauch der Runde <= Vorrat * planSchwelle. Der
  // erwartete Verbrauch kommt aus derselben Formel wie stepSpurt (Volllast, ohne Sog), die
  // erwartete Laufzeit aus Grundtempo und ENDTEMPO -- eine Schaetzung des Laeufers ueber sich
  // selbst, keine Vorschau auf das Rennen. Die Schaetzung liegt systematisch rund ein Viertel unter
  // dem echten Verbrauch (Antritt, Kurve, Fade fehlen darin); `planSchwelle` 0,72 ist deshalb
  // GEMESSEN, nicht hergeleitet: ab Quote ~0,72 war "Halten" fuer die Mehrheit schneller als
  // Volllast (scripts/miss-staffel-runde-puste.mjs --vergleich, Quintile der Quote).
  // BEINLAENGE (Review S1): Verbrauch und Erholung der Staffel-Puste sind auf ein Bein von 1/6 der
  // Strecke geeicht (`beineEich`). Laeuft eine Seite nb Beine, ist jedes Bein 6/nb so lang und
  // dauert entsprechend laenger; der Faktor nb/6 macht beides zu einer Groesse je Bein (= je Runde),
  // so dass die Puste-Verteilung bei k = 2/4/6 dieselbe ist. Bei nb = 6 ist er exakt 1.
  function staffelRundeMass(u){
    const P=BA().rundePuste, eich=(P&&P.beineEich)||6;
    return (u.beineGesamt||eich)/eich;
  }
  function staffelPlanNachPuste(L){
    const A=BA(), P=A.rundePuste, plaene=A.plaene;
    if(!P||!plaene)return;
    const tempo=A.grundTempo+L.ENDTEMPO*A.tempoSpanne;
    // Echte Beinzahl (Review S2: der Aufruf steht jetzt hinter `L.beineGesamt=nb`). Mit dem
    // Beinlaengen-Mass ist die Quote damit unabhaengig von nb: laengeres Bein, gleicher Anteil.
    const beine=L.beineGesamt||A.jeSeite||6;
    const laufzeit=(W-170)/beine/Math.max(1,tempo);
    const zehrVoll=(0.55+1*(A.zehrKoeff??1.9))*P.zehrFaktor*staffelRundeMass(L)*10;
    const quote=zehrVoll*laufzeit/Math.max(1,L.reserveMax);
    STAFFEL_RUNDE_BUCH.set(L,{min:1, eingebrochen:false, quote});
    if(!P.planNachPuste)return;
    const reicht=quote<=(P.planSchwelle??1);
    const id=reicht?"angehen":"halten";
    const pl=plaene[id]; if(!pl)return;
    L.plan=id; L.tempo=pl.tempo; L.sucht=pl.sucht; L.ab=pl.ab; L.label=pl.label; L.text=pl.text;
  }
  // QA/Sonde: tiefster Puste-Stand und Einbruch je Laeufer des letzten Rennens.
  function staffelRundeStand(){
    return LAEUFER.map(u=>{ const b=STAFFEL_RUNDE_BUCH.get(u)||{min:1,eingebrochen:false};
      return {n:u.n, seite:u.seite, bein:u.bein, plan:u.plan, reserveMax:u.reserveMax,
        minPuste:+b.min.toFixed(4), eingebrochen:b.eingebrochen, quote:b.quote==null?null:+b.quote.toFixed(4),
        etappe:u.etappenZeit==null?null:+u.etappenZeit.toFixed(4)}; });
  }

