  // TDM-LAUFTEMPO (30.12., Chris „Tausch mit Gewichtheben, 6 %“): wie weit eine Figur je Takt kommt, haengt an Speed (80 %) und etwas
  // Ausdauer (20 %). Nur wenn Speed in der TDM-Matrix Gewicht hat (Matrix-Stand speed-tdm, neue Spiele); sonst ist der Faktor genau 1 und
  // alles rechnet wie bisher. Kein Wuerfelaufruf. Die Lauf-Anzeige (82-10) liest denselben Faktor.
  const TDM_TEMPO={speed:0.8, stamina:0.2, mitte:50, halb:35, spanne:0.15};   // 35 Punkte ueber/unter der Mitte = volle +-15 %
  const TDM_TEMPO_WERT=new WeakMap();   // Kaempfer -> Faktor (nicht am Objekt: der Fingerabdruck bliebe sonst nicht gleich)
  let TDM_TEMPO_HEBEL=null;             // Messhebel `window.__arena.tdmTempoSpanne(x)`
  function tdmTempoSetzen(kf,attr){
    if(!((BASIS_JE_DISC.tdm&&BASIS_JE_DISC.tdm.speed)>0))return;
    const wert=TDM_TEMPO.speed*(attr.speed||0)+TDM_TEMPO.stamina*(attr.stamina||0);
    const spanne=TDM_TEMPO_HEBEL!=null?TDM_TEMPO_HEBEL:TDM_TEMPO.spanne;
    TDM_TEMPO_WERT.set(kf,1+spanne*Math.max(-1,Math.min(1,(wert-TDM_TEMPO.mitte)/TDM_TEMPO.halb)));
  }
  // PROBE (31.12., nicht fuer main): seltener und haerter. F=1 ist der Stand wie bisher.
  let TDM_PROBE_F=1;
  function tdmTempoFaktor(kf){ return (TDM_TEMPO_WERT.get(kf)??1)*TDM_PROBE_F; }
