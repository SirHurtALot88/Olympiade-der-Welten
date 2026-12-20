  // ==================== ZEITFAHREN: STRECKENTYP JE SPIEL (14.12.): flach, bergig, Kopfstein, Dirt ====================
  // Konzept: docs/design/zeitfahren-streckentypen-14-12.md. Chris, 13.12.: die Strecken sollen sich im Boden sichtbar unterscheiden (bergig, flach,
  // Kopfsteinpflaster, Dirt), und jeder Typ soll auf die Laeufer wirken. Ein Typ ist ein Satz Zahlen, der ueber die Strecke des Zeitfahrens gelegt wird:
  // die Gelaendezonen (`gelaende`: kurve, steigung, abfahrt), die Kosten der Zonen und ein BELAG (`belag`: Zonen mit `pflaster` oder `dirt`,
  // unabhaengig von der Hoehe). Die Mechanik bleibt stetig und ohne rr()-Wurf: der Belag wirkt wie eine Kurvenzone ueber `zfBelagFaktor` (Tempo,
  // abgefedert durch ROBUST bzw. GESPUER) und `zfBelagZehr` (Puste, nur Dirt). Kein neuer Wurf, kein neues Feld an Laeufer- oder Spielerobjekten.
  //
  // WAS GEWAEHLT WIRD: einmal je Rennen in bauSpurt() (63-02), `zfTypWaehlen()`. Quelle ist der Kader-Umschlag `formatByDisciplineId.zeitfahrenTyp`
  // (Stempel `seasonState.formatVarianten`, je Spiel gezogen, lib/resolve/format-varianten.ts), nie der Zufall des Rennens: Host, Chromium-Runner und
  // Node-Motor lesen denselben Wert (gezeigt = gebucht). Ohne Umschlagfeld bleibt es die Klassik-Strecke (BAHN_ART["time-trial"] unveraendert, bit-gleich,
  // Fingerabdruck GESAMT). Messhebel: window.__arena.zeitfahrenTyp("flach"|"bergig"|"kopfstein"|"dirt"|"klassisch"|null) vor dem Umschlag.
  // Jeder Typ ist ueberschreibend gesetzt und wird bei jedem Rennen von der Basis aus neu aufgetragen (`zfTypSetzen`), nie ueber einen alten Typ gelegt.
  const ZF_TYP_FELDER=Object.freeze(["gelaende","kurveKosten","bergKosten","bergZehr","abfahrtBonus","belag","pflasterKosten","pflasterSkill","dirtKosten","dirtSkill","dirtZehr","startH"]);
  const ZF_TYPEN=Object.freeze({
    klassisch:Object.freeze({name:"Klassik",art:null}),
    flach:Object.freeze({name:"Flach",art:Object.freeze({
      // drei weite Boegen, sonst Ebene: Tempo und Ausdauer ueber die ganze Strecke, die Linie in den Boegen
      gelaende:Object.freeze([{von:0.04,bis:0.17,art:"kurve"},{von:0.42,bis:0.55,art:"kurve"},{von:0.80,bis:0.93,art:"kurve"}]),
      kurveKosten:0.28})}),
    bergig:Object.freeze({name:"Bergig",art:Object.freeze({
      // drei Anstiege mit zwei Abfahrten und der mittleren Kurve (dort liegt die Bruecke): Bergankunft
      // `h` (Hoehenpunkte, 1 Punkt = 0,08 m, nur Anzeige: zfHoehe 61-06, die Rechnung liest nur die Art der Zone): Berg 5,6 m, Abfahrt 4 m, Huegel mit Abfahrt, Bergankunft ueber
      // 8 m (zusammen 12,8 m am Ziel). Ohne `h` waren es 4 m je Anstieg: Chris 20.12., "Frostpass bergig sieht flach aus"; jetzt echte Berge wie in der Rundfahrt (61-12).
      gelaende:Object.freeze([{von:0.05,bis:0.19,art:"steigung",h:70},{von:0.19,bis:0.25,art:"abfahrt",h:50},{von:0.42,bis:0.55,art:"kurve"},
        {von:0.58,bis:0.72,art:"steigung",h:70},{von:0.72,bis:0.78,art:"abfahrt",h:35},{von:0.82,bis:0.95,art:"steigung",h:105}]),
      bergKosten:0.36,bergZehr:1.35})}),
    kopfstein:Object.freeze({name:"Kopfstein",art:Object.freeze({
      // die Klassik-Zonen, dazu zwei Abschnitte Knochenpflaster: rueckt die Fahrsicherheit (ROBUST) in den Vordergrund
      belag:Object.freeze([{von:0.17,bis:0.40,art:"pflaster"},{von:0.60,bis:0.82,art:"pflaster"}]),
      pflasterKosten:0.24,pflasterSkill:"ROBUST"})}),
    dirt:Object.freeze({name:"Dirt",art:Object.freeze({
      // die Klassik-Zonen, dazu zwei Abschnitte lockerer Aschepfad: Gespuer fuer den Grip (GESPUER), der Pfad zehrt an der Puste
      belag:Object.freeze([{von:0.08,bis:0.32,art:"dirt"},{von:0.62,bis:0.88,art:"dirt"}]),
      dirtKosten:0.20,dirtSkill:"GESPUER",dirtZehr:1.9})})
  });
  let ZF_TYP_EXPLIZIT=null, ZF_TYP_UEBER=null, bahnZfTyp="klassisch", ZF_TYP_BASIS=null;   // ZF_TYP_UEBER: nur Messhebel (Kalibrierung), nie im Spiel
  function zfTypWaehlen(){
    if(ZF_TYP_EXPLIZIT)return ZF_TYP_EXPLIZIT;
    const rf=zfRfTyp();   // Rundfahrt (61-12): der Streckentyp der laufenden Etappe
    if(rf&&ZF_TYPEN[rf])return rf;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.zeitfahrenTyp;
    return (typeof f==="string"&&f!=="klassisch"&&ZF_TYPEN[f])?f:"klassisch";
  }
  // Basis (die Klassik-Strecke) einmal merken, bei jedem Aufruf zuerst zurueck auf die Basis, dann den Typ darueberlegen.
  function zfTypSetzen(art,typ){
    if(!art)return;
    if(!ZF_TYP_BASIS){ ZF_TYP_BASIS={}; for(const f of ZF_TYP_FELDER)ZF_TYP_BASIS[f]=Object.prototype.hasOwnProperty.call(art,f)?{v:art[f]}:null; }
    for(const f of ZF_TYP_FELDER){ const b=ZF_TYP_BASIS[f]; if(b)art[f]=b.v; else delete art[f]; }
    const o=ZF_TYPEN[typ]&&ZF_TYPEN[typ].art;
    if(o)for(const k of Object.keys(o))art[k]=o[k];
    { const rp=zfRfProfil(typ); if(rp)art.gelaende=rp; }   // Rundfahrt (61-12): Berg-Etappe mit echten Bergen und Huegeln
    { const sh=zfRfStartH(typ); if(sh)art.startH=sh; }   // 20.12. (61-12): Profil mit Start oben
    { const sc=zfElTypScharf(typ); if(sc)for(const k of Object.keys(sc))art[k]=sc[k]; }   // 20.12. (61-12, Stempel zeitfahrenEtappenLaenge): schaerfere Kosten je Typ
    if(ZF_TYP_UEBER)for(const k of Object.keys(ZF_TYP_UEBER))art[k]=ZF_TYP_UEBER[k];
  }
  // Belag an der Stelle pos (Anteil der Strecke): {art, staerke} oder null. Plateau statt Spitze: in den ersten und letzten 17 % des Abschnitts
  // steigt die Staerke von 0 auf 1 (Uebergang), dazwischen voll.
  function zfBelagAn(pos){
    const bl=BA().belag; if(!bl)return null;
    for(const z of bl){ if(pos>=z.von&&pos<=z.bis){
      const mitte=(z.von+z.bis)/2, halb=(z.bis-z.von)/2||1;
      return {art:z.art, staerke:Math.min(1,(1-Math.abs(pos-mitte)/halb)*3)};
    }}
    return null;
  }
  // Tempofaktor des Belags (1 ohne Belag): Pflaster kostet Tempo, abgefedert durch ROBUST (Fahrsicherheit), Dirt durch GESPUER (Grip).
  function zfBelagFaktor(u){
    const b=zfBelagAn(u.pos); if(!b)return 1;
    const A=BA();
    if(b.art==="pflaster")return 1-Math.max(0,(A.pflasterKosten??0.12)*b.staerke*(1-skillLesen(u,A.pflasterSkill||"ROBUST")/100));
    if(b.art==="dirt")return 1-Math.max(0,(A.dirtKosten??0.09)*b.staerke*(1-skillLesen(u,A.dirtSkill||"GESPUER")/100));
    return 1;
  }
  // Mehrverbrauch an Puste im Belag (1 ohne Belag oder ohne Zehrung): nur Dirt zehrt.
  function zfBelagZehr(pos){
    const b=zfBelagAn(pos); if(!b||b.art!=="dirt")return 1;
    return 1+((BA().dirtZehr??1)-1)*b.staerke;
  }
  // DARSTELLUNG: welcher Belag-Streifen (Bildname) liegt an der Stelle frac (Anteil der Strecke) auf der Strasse, oder null = der Hoellen-Pflasterring wie bisher.
  // flach: ueberall der glatte Basaltweg; bergig: auf Anstiegen und Abfahrten die Stufen; Kopfstein und Dirt: in den Belag-Abschnitten. Nur Anzeige.
  function zfBelagStreifenFuer(frac){
    const t=bahnZfTyp; if(!ZF_TYPEN[t]||t==="klassisch")return null;
    if(t==="flach")return "b_flach";
    if(t==="bergig"){ for(const z of (BA().gelaende||[]))if(frac>=z.von&&frac<=z.bis&&(z.art==="steigung"||z.art==="abfahrt"))return "b_bergig"; return null; }
    for(const z of (BA().belag||[]))if(frac>=z.von&&frac<=z.bis)return z.art==="pflaster"?"b_kopfstein":z.art==="dirt"?"b_dirt":null;
    return null;
  }
