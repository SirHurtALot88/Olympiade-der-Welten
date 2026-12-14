  // ==================== ZEITFAHREN: RUNDFAHRT AUS DREI ETAPPEN (R1, 14.12.): Satz, Etappen nacheinander, Gesamtzeit ====================
  // Konzept: docs/design/zeitfahren-rundfahrt-14-12.md. Chris 14.12.: die Disziplin hat IMMER drei Etappen, genau EINE ist ein Zeitfahren (an Stelle 1, 2 oder 3),
  // zwei sind keins (Feld-Etappen); Etappen koennen Rundkurse sein, muessen nicht; keine Bonussekunden; den Kapitaen bestimmt das Spiel selbst.
  //
  // WAS R1 TUT: der Satz (drei Etappen mit Art, Streckentyp, Gebiet) kommt aus dem Kader-Umschlag `formatByDisciplineId.zeitfahrenRundfahrt` (Stempel
  // `seasonState.zeitfahrenRundfahrt`, je Spiel aus Saison und Spieltag gezogen: lib/resolve/zeitfahren-rundfahrt.ts), nie aus dem Zufall des Rennens. Das erste
  // Rennen baut bauSpurt() wie immer; ist es im Ziel (stepSpurt, Rennende), baut zfRfEtappenEnde() das naechste Rennen mit demselben Kader, einem abgeleiteten
  // Saatwert und dem Streckentyp der naechsten Etappe -- OHNE `done` zu melden: kein Sprung zur naechsten Disziplin, der Endstand kommt erst nach der dritten
  // Etappe. Die Zeiten der abgeschlossenen Etappen summiert zfRfVorher (u.seite|u.n -> Sim-s); bahnZeit() addiert sie, damit bahnRangliste() (80 % Rangpunkte,
  // 20 % Zeitabstand), Team-Summe und Wertung auf der GESAMTZEIT laufen. Keine Bonussekunden, keine Zusatzpunkte.
  // Feld-Etappen laufen in R1 noch im heutigen Intervallstart; Massenstart, Windschatten, Angriffe und Fahrertypen sind R5 bis R7.
  //
  // FINGERABDRUCK: ohne Umschlagfeld bleibt zfRfSatz null, bahnZeit() liefert exakt den alten Wert und es entsteht keine Zufallszahl. Neue Zustaende stehen modulweit
  // (Map/Array), nie am Laeufer- oder Spielerobjekt. Kein rr(), kein Math.random(). Messhebel: window.__arena.zeitfahrenRundfahrt([{art,typ,gebiet}x3]|null) vor dem Bau.
  const ZF_RF_ETAPPEN_N=3;
  let ZF_RF_QA=null;                       // nur Messhebel/Test: erzwungener Satz (Array aus drei Etappen) oder null
  let zfRfSatz=null, zfRfIdx=0, zfRfSaat0=0, zfRfUebergang=false;
  const zfRfVorher=new Map();              // Schluessel -> Summe der Zeiten aller abgeschlossenen Etappen (Sim-s)
  const zfRfEtappenZeit=[];                // je abgeschlossener Etappe: Map Schluessel -> Zeit dieser Etappe (Sim-s), fuer die Anzeige (R2)
  const zfRfSchluessel=(u)=>u.seite+"|"+u.n;
  const ZF_RF_TYPEN=Object.freeze({klassisch:1,flach:1,bergig:1,kopfstein:1,dirt:1});
  function zfRfPruefen(a){
    if(!Array.isArray(a)||a.length!==ZF_RF_ETAPPEN_N)return null;
    let zf=0;
    for(const e of a){
      if(!e||(e.art!=="zeitfahren"&&e.art!=="feld")||!ZF_RF_TYPEN[e.typ])return null;
      if(e.art==="zeitfahren")zf++;
    }
    if(zf!==1)return null;                 // genau ein Zeitfahren, zwei Feld-Etappen (Chris, 14.12.)
    return a.map(e=>({art:e.art,typ:e.typ,gebiet:String(e.gebiet||"")}));
  }
  function zfRfSatzLesen(){
    if(ZF_RF_QA)return zfRfPruefen(ZF_RF_QA);
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenRundfahrt;
    return zfRfPruefen(f);
  }
  const zfRfAn=()=>!!zfRfSatz&&bahnDisc==="time-trial";
  const zfRfEtappenN=()=>zfRfAn()?ZF_RF_ETAPPEN_N:1;
  const zfRfVorherVon=(u)=>zfRfAn()?(zfRfVorher.get(zfRfSchluessel(u))||0):0;
  // Aufruf in bauSpurt() fuer das Zeitfahren, VOR der Wahl des Streckentyps. Ein Uebergang (zfRfEtappenEnde) behaelt den Stand, jeder andere Bau startet neu.
  function zfRfBeiBau(saat){
    if(zfRfUebergang){ zfRfUebergang=false; return; }
    zfRfSatz=zfRfSatzLesen(); zfRfIdx=0; zfRfSaat0=normalisiereSaat(saat); zfRfVorher.clear(); zfRfEtappenZeit.length=0;
  }
  // Aufruf in bauSpurt() fuer jede andere Bahn: kein Rundfahrt-Zustand ausserhalb des Zeitfahrens.
  function zfRfAus(){ zfRfSatz=null; zfRfIdx=0; zfRfUebergang=false; zfRfVorher.clear(); zfRfEtappenZeit.length=0; }
  // Streckentyp der laufenden Etappe (zfTypWaehlen in 61-11 fragt zuerst hier).
  const zfRfTyp=()=>zfRfSatz&&zfRfSatz[zfRfIdx]?zfRfSatz[zfRfIdx].typ:null;
  // Saatwert der Etappe idx: abgeleitet vom Saatwert des Spiels, damit jede Etappe ihren eigenen Rennverlauf hat und das Spiel trotzdem deterministisch bleibt.
  const zfRfSaatEtappe=(idx)=>((zfRfSaat0^Math.imul(idx+1,0x9E3779B1))>>>0)||1;
  // Rennende (stepSpurt): ist noch eine Etappe offen, die Zeiten sichern und das naechste Rennen bauen. Gibt true zurueck, wenn weitergefahren wird.
  function zfRfEtappenEnde(){
    if(!zfRfAn()||zfRfIdx>=ZF_RF_ETAPPEN_N-1)return false;
    const z=new Map();
    for(const u of LAEUFER){
      const k=zfRfSchluessel(u), alt=zfRfVorher.get(k)||0, gesamt=bahnZeit(u);
      const neu=gesamt==null?alt:gesamt;
      z.set(k,neu-alt); zfRfVorher.set(k,neu);
    }
    zfRfEtappenZeit.push(z);
    zfRfIdx++; zfRfUebergang=true;
    bauSpurt(zfRfSaatEtappe(zfRfIdx));
    return true;
  }
  // Sichern/Zurueck fuer MOTOREN["time-trial"] (83-02): ein Mess- oder Endstand-Lauf mitten in einem Live-Rennen darf dessen Stand nicht zerstoeren.
  function zfRfSichern(){ return {satz:zfRfSatz,idx:zfRfIdx,saat0:zfRfSaat0,uebergang:zfRfUebergang,vorher:new Map(zfRfVorher),zeit:zfRfEtappenZeit.slice(),qa:ZF_RF_QA}; }
  function zfRfZurueck(a){
    if(!a){ zfRfAus(); return; }
    zfRfSatz=a.satz; zfRfIdx=a.idx; zfRfSaat0=a.saat0; zfRfUebergang=a.uebergang;
    zfRfVorher.clear(); for(const [k,v] of a.vorher)zfRfVorher.set(k,v);
    zfRfEtappenZeit.length=0; for(const m of a.zeit)zfRfEtappenZeit.push(m);
  }
  // Stand fuer Anzeige und Sonde: laufende Etappe (1 bis 3), der Satz und die Etappenzeiten je Laeufer. Reiner Lesezugriff.
  function zfRfStand(){
    if(!zfRfAn())return null;
    return {etappe:zfRfIdx+1, von:ZF_RF_ETAPPEN_N, satz:zfRfSatz.map(e=>({...e})),
      etappenZeiten:zfRfEtappenZeit.map(m=>Object.fromEntries(m)), vorher:Object.fromEntries(zfRfVorher)};
  }
