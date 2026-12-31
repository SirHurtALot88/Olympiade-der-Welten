  // ==================== LIVE-STIMMEN: Schnittstelle zum Stimmen-Dienst (31.12., nur Ton) ====================
  // Fuer Gespraechsregie und Einlauf. Ein Satz ist {sprecher:"gorrak"|"vex"|"kobold",
  // stimmung:"neutral"|"begeistert"|"wuetend"|"trocken"|"ruhig" (auch ""|"excited"|"angry"|"deadpan"|"calm"),
  // text:"fertiger Satz", tSpiel:Spielsekunde (auch abS)}; weitere Felder (id, figur ...) bleiben bei der Regie.
  //   stimmeVorausladen(saetze, jetztS)  fordert nur an, was in den naechsten 30 s dran ist
  //   await stimmeHolen(satz)            {url, dauerMs} oder null (dann still oder alte Aufnahme)
  //   stimmeAbbrechen()                  offene Anforderungen sofort beenden
  // Abgespielt wird mit bkPegel(x,"kommentar"). Ohne Nutzen wird nichts angefordert (stimmeErlaubt).
  // Server: app/api/kommentar/stimme, Doku docs/design/kommentar-stimmen-dienst.md. Kein rr(), keine Wertung.
  // <stimme> (Test tests/kommentar-stimme-client.test.ts wertet genau diesen Block aus)
  const STIMME_URL="/api/kommentar/stimme", STIMME_VORAUS_S=30, STIMME_MERKEN=60, STIMME_RUHE_MS=300000;
  const STIMME_STIMMUNG={"":"neutral",excited:"begeistert",angry:"wuetend",deadpan:"trocken",calm:"ruhig"};
  const stimmeStimmung=(s)=>STIMME_STIMMUNG[s.stimmung||""]||s.stimmung;
  const stimmeMerker=new Map();    // Satz-Schluessel -> {versprechen, abbruch, url}
  let stimmeStillBis=0;
  function stimmeErlaubt(){
    try{
      if(!komSchalter||stumm||schnelldurchAktiv||instanzGestoppt)return false;
      if(bkMuted||!(bkVolume>0)||!(tonKanal.kommentar>0))return false;
      return typeof fetch==="function"&&Date.now()>=stimmeStillBis;
    }catch(e){ return false; }
  }
  const stimmeSchluessel=(s)=>s.sprecher+"|"+stimmeStimmung(s)+"|"+s.text;
  function stimmeVergessen(k){
    const e=stimmeMerker.get(k); if(!e)return;
    e.abbruch.abort(); if(e.url)URL.revokeObjectURL(e.url);
    stimmeMerker.delete(k);
  }
  function stimmeHolen(satz){
    if(!satz||!satz.text||!stimmeErlaubt())return Promise.resolve(null);
    const k=stimmeSchluessel(satz), da=stimmeMerker.get(k); if(da)return da.versprechen;
    const e={abbruch:new AbortController(),url:null,versprechen:null};
    stimmeMerker.set(k,e);
    e.versprechen=fetch(STIMME_URL,{method:"POST",headers:{"Content-Type":"application/json"},signal:e.abbruch.signal,
      body:JSON.stringify({sprecher:satz.sprecher,stimmung:stimmeStimmung(satz),text:satz.text})}).then(async r=>{
        if(r.status!==200){
          const grund=r.headers.get("X-Stimme-Grund");
          // Dienst aus, Grenze erreicht oder nicht angemeldet: eine Weile gar nicht mehr fragen.
          if(grund==="aus"||grund==="grenze"||r.status===401)stimmeStillBis=Date.now()+STIMME_RUHE_MS;
          if(grund!=="tonhoehe")stimmeMerker.delete(k);
          return null;
        }
        const ton=await r.blob();
        if(stimmeMerker.get(k)!==e)return null;
        e.url=URL.createObjectURL(ton);
        return {url:e.url,dauerMs:Number(r.headers.get("X-Dauer-Ms"))||0};
      }).catch(()=>{ if(stimmeMerker.get(k)===e)stimmeMerker.delete(k); return null; });
    for(const alt of stimmeMerker.keys()){ if(stimmeMerker.size<=STIMME_MERKEN)break; stimmeVergessen(alt); }
    return e.versprechen;
  }
  function stimmeVorausladen(saetze,jetztS){
    if(!stimmeErlaubt())return 0;
    let n=0;
    for(const s of saetze||[]){ const bis=(s.tSpiel??s.abS??0)-jetztS; if(bis>=0&&bis<=STIMME_VORAUS_S){ stimmeHolen(s); n++; } }
    return n;
  }
  function stimmeAbbrechen(){
    for(const [k,e] of [...stimmeMerker]){ if(!e.url)stimmeVergessen(k); }
  }
  // </stimme>
