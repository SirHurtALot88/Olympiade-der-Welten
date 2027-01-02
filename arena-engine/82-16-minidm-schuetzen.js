  // ===================================================================================
  // MINI-DM: WER BESCHOSSEN WIRD, WEHRT SICH (02.01.) -- Chris: ein schwaecherer Fernkaempfer haelt sich raus, ballert nur von hinten und sammelt Punkte.
  //
  // Nur mit Stempel `seasonState.minidmSchuetzen` (lib/resolve/minidm-schuetzen.ts; Umschlag `formatByDisciplineId.minidmSchuetzen="an"` bzw. Event-Option;
  // Messhebel `window.__arena.miniDmSchuetzen("an"|"alt"|null)`) UND nur mit Kampf-Rollen (82-06). Ohne sie rechnet jeder Takt wie vorher.
  //
  //   GENUG     Nach `schwelle` Treffern desselben Schuetzen geht der Getroffene `dauer` Takte lang auf ihn los (er laeuft hin, Reichweite wie immer).
  //   FREI      Wer keinen Gegner in Schlagweite hat, sucht sich Schuetzen, die niemand bedraengt.
  //   BEDRAENGT Ein Schuetze mit einem Nahkaempfer in Schlagweite trifft schlechter.
  //   ANTEIL    K.o.- und Finisher-Punkte gehen nach Anteil am Schaden an alle, die ihn gemacht haben; Schaden zaehlt nur bis zum vorhandenen Stand.
  // Alle Rechnung nur in Maps des Kampfes, kein neues Feld am Kaempfer-Objekt, keine neuen Wuerfe.
  // ===================================================================================
  const MDS=Object.freeze({schwelle:2, dauer:4, frei:0.15, bedraengt:0.15});
  let MDS_EXPLIZIT=null, MDS_LAUF=null;
  function mdsAktiv(){
    if(MDS_EXPLIZIT!=null)return MDS_EXPLIZIT==="an";
    if(MDS_LAUF!=null)return MDS_LAUF==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.minidmSchuetzen;
    return f==="an";
  }
  function mdsStart(){ return {zaehler:new Map(), groll:new Map(), anteil:new Map()}; }
  // Das Ziel des Grolls, solange er laeuft und der Schuetze noch erlaubt ist (nicht ausgeschieden, nicht verbuendet).
  function mdsGroll(S,A,feinde,t){
    const g=S.groll.get(A);
    return g&&t<=g.bis&&feinde.includes(g.gegen)?g.gegen:null;
  }
  // Ein Treffer eines Schuetzen: beim `schwelle`-ten hat der Getroffene genug.
  function mdsTreffer(S,A,Z,t,ereignisse){
    if(krVorn(A)||Z.raus)return;
    const g=S.groll.get(Z); if(g&&t<g.bis&&!g.gegen.raus)return;
    const m=S.zaehler.get(Z)||new Map(), n=(m.get(A)||0)+1; S.zaehler.set(Z,m);
    if(n<MDS.schwelle){ m.set(A,n); return; }
    m.set(A,0); S.groll.set(Z,{gegen:A, bis:t+MDS.dauer});
    ereignisse.push({typ:"gegenangriff", wer:Z.side, ziel:A.side});
  }
  // Schuetzen, an denen kein Nahkaempfer dran ist, sind ein lohnendes Ziel fuer jeden, der selbst niemanden vor sich hat.
  const mdsAmMann=(a,b)=>krDist(a,b)<=KR_MD.treffer;
  function mdsZusatz(A,alle,basis){
    const frei=krVorn(A)&&!alle.some(k=>k!==A&&!k.raus&&krVorn(k)&&mdsAmMann(A,k));
    return (B,d)=>{
      let w=basis(B,d);
      if(frei&&!krVorn(B)&&!alle.some(k=>k!==A&&k!==B&&!k.raus&&krVorn(k)&&(mdsAmMann(B,k)||k.kzwZiel===B.kzwI)))w+=MDS.frei;
      return w;
    };
  }
  function mdsBedraengt(A,alle){ return !krVorn(A)&&alle.some(k=>k!==A&&!k.raus&&krVorn(k)&&mdsAmMann(A,k)); }
  // Schaden merken (nur bis zum vorhandenen Stand); gibt den gutzuschreibenden Teil zurueck.
  function mdsSchaden(S,A,Z,dmg){
    const g=Math.max(0,Math.min(dmg,Z.stand));
    const m=S.anteil.get(Z)||new Map(); m.set(A,(m.get(A)||0)+g); S.anteil.set(Z,m);
    return g;
  }
  // `bonus` nach Anteil am Schaden auf alle verteilen, die `Z` beschaedigt haben. Gibt den mit dem groessten Anteil zurueck (sonst `ersatz`).
  function mdsTeile(S,Z,ersatz,bonus,alle,beute){
    const m=S.anteil.get(Z), teile=m?alle.filter(k=>k!==Z&&m.get(k)>0):[];
    const summe=teile.reduce((s,k)=>s+m.get(k),0);
    if(!(summe>0)){ ersatz.wert+=bonus; beute(ersatz,bonus); return ersatz; }
    let bester=teile[0];
    for(const k of teile){ const a=bonus*m.get(k)/summe; k.wert+=a; beute(k,a); if(m.get(k)>m.get(bester))bester=k; }
    return bester;
  }
