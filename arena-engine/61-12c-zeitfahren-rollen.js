  // ==================== ZEITFAHREN: ROLLEN, HELFER MIT PREIS, ETAPPENPUNKTE (02.01., Stempel rennRollen, docs/regeln/zeitfahren-rollen.md) ====================
  // Chris 02.01.: "Helfer, die einfach versuchen, den Wind aufzufangen fuer den Team-Captain ... Und den Rest macht der Spieler." NUR im Team-Rennen der Rundfahrt und nur mit
  // `formatByDisciplineId.rennRollen="neu"`; ohne Feld liefert alles hier falsch/1/null und der Motor rechnet wie vorher. Kein rr(), kein Feld an Figur-Objekten.
  // DATEN (Taktikseite und Live-Eingriffe schreiben spaeter dieselbe Form): echterKader.rennRollen = [Seite0, Seite1], je {"<Name>":{rolle:"helfer", schuetzling:"<Name>"|null (Kapitaen), tempo:"schneller"|"schonen"|null}}.
  // Ohne Angabe fuer eine Seite gilt der Vorschlag unten.
  const ZF_RO=Object.freeze({
    wind:1.30,           // Verbrauch des Helfers, solange er wirklich vor seinem Schuetzling im Wind faehrt
    muede:0.0025, muedeMax:0.20,                 // Preis der Wind-Arbeit: je Anzeige-Sekunde im Wind 0,25 % Tempo fuer den Rest der Etappe (schwere Beine), hoechstens 20 %
    zug:1.01,            // Tempo des Schuetzlings im Windschatten eines Helfers (der Helfer nimmt ihm den Wind)
    schneller:1.03, schonen:0.97,                // Dauerzustand je Fahrer: Tempofaktor, Verbrauch in der dritten Potenz
    abstandM:6, pauseS:4, kraftMin:0.25,         // Helfer geht wieder vor, wenn er nah genug und noch bei Kraft ist
    lohnS:60, lohnAb:0.3, lohnBoden:0.9, lohnSieg:0.2,   // Helferlohn: volle Arbeit = 60 Anzeige-s im Wind; ab 30 % mindestens 90 % der erwarteten Punkte; Sieg des Schuetzlings bis 20 % seiner Punkte
    abriss:0.12, rueck:0.7,  // Abriss nach dem Helfen: 12 % langsamer, bis das 0,7-Fache des Schubs (Tempo ueber dem eigenen) wieder verloren ist
    kapAbstand:7         // Vorschlag: kein Helfer, wenn der Kapitaen mehr als so viele Eignungspunkte unter dem besten Mitfahrer liegt
  });
  // Etappenpunkte je Teilnehmerzahl: Feld-Etappe nach Reihenfolge im Ziel (steil), Zeitfahr-Etappe nach Zeit (gleichmaessige Stufen), Summe je Zeile gleich.
  const ZF_RO_FELD=Object.freeze({4:[25,15,8,3], 6:[25,17,11,7,4,1], 8:[25,18,13,9,6,4,2,1], 10:[25,18,14,11,8,6,4,2,1,0], 12:[25,18,15,12,10,8,6,4,2,1,0,0]});
  const ZF_RO_ZEIT=Object.freeze({4:[18,15,11,7], 6:[18,15,12,9,7,4], 8:[17,15,13,11,9,7,4,2], 10:[16,14,13,11,10,8,7,5,3,2], 12:[15,14,13,11,10,9,8,7,6,4,3,1]});
  let ZF_RO_QA=null;     // Messhebel/Test: false = aus, true = an, {rollen:[Seite0,Seite1]} = an mit Plan; null = Umschlag
  const zfRoAn=()=>{
    if(disc!=="time-trial"||!zfRfAn()||zfRfSolo())return false;
    if(ZF_RO_QA!=null)return !!ZF_RO_QA;
    return !!(typeof echterKader!=="undefined"&&echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.rennRollen==="neu");
  };
  // Stand je Spiel (Namen, nicht Figuren): Punkte der gelaufenen Etappen, geleistete Wind-Arbeit je Helfer, Pause bis zum naechsten Versuch
  let zfRoZ={punkte:new Map(), etappen:[], arbeit:new Map(), pause:new Map(), beine:new Map(), schuld:new Map(), vorschlag:[null,null]};
  let zfRoCache=null;
  function zfRoNeu(){ zfRoZ={punkte:new Map(), etappen:[], arbeit:new Map(), pause:new Map(), beine:new Map(), schuld:new Map(), vorschlag:[null,null]}; zfRoCache=null; }
  function zfRoSichern(){ return {punkte:new Map(zfRoZ.punkte), etappen:zfRoZ.etappen.slice(), arbeit:new Map(zfRoZ.arbeit), pause:new Map(zfRoZ.pause), beine:new Map(zfRoZ.beine), schuld:new Map(zfRoZ.schuld), vorschlag:zfRoZ.vorschlag.slice()}; }
  function zfRoZurueck(a){ zfRoCache=null; if(!a){ zfRoNeu(); return; } zfRoZ={punkte:new Map(a.punkte), etappen:a.etappen.slice(), arbeit:new Map(a.arbeit), pause:new Map(a.pause), beine:new Map(a.beine), schuld:new Map(a.schuld), vorschlag:a.vorschlag.slice()}; }
  // Vorschlag: Kapitaen ist Startplatz 1; Helfer sind die naechststaerksten (ab vier Fahrern bleibt der Zweite frei), ab fuenf Fahrern zwei. Kein Helfer, wenn der Kapitaen zu schwach ist.
  function zfRoVorschlag(seite){
    let v=zfRoZ.vorschlag[seite]; if(v)return v;
    v={}; const kap=zfZrKapitaen(seite), andere=LAEUFER.filter(u=>u.seite===seite&&u!==kap).sort((a,b)=>b.eig-a.eig||(a.n<b.n?-1:1));
    if(kap&&andere.length&&kap.eig>=andere[0].eig-ZF_RO.kapAbstand){
      const k=andere.length+1, ab=k>=4?1:0, nH=k>=5?2:1;
      for(const u of andere.slice(ab,ab+nH))v[u.n]={rolle:"helfer", schuetzling:null};
    }
    zfRoZ.vorschlag[seite]=v; return v;
  }
  // ROLLEN AUS DER AUFSTELLUNG (Rollen-Bildschirm bzw. dessen Vorschlag, lib/rollen/time-trial.ts -> arena-aufstellung-adapter): place[name].rolle/rolleFuer/rolleGehtMit.
  const zfRoAufW=new WeakMap();   // je Laeufer-Feld einmal gelesen
  function zfRoAusAufstellung(seite){
    if(typeof place==="undefined")return null;
    let beide=zfRoAufW.get(LAEUFER);
    if(!beide){
      beide=[null,null];
      for(const u of LAEUFER){ const a=place[u.n]; if(a&&a.d==="time-trial"&&a.rolle){ (beide[u.seite]||(beide[u.seite]={}))[u.n]={rolle:a.rolle, schuetzling:a.rolleFuer||null, gehtMit:a.rolleGehtMit||null}; } }
      zfRoAufW.set(LAEUFER,beide);
    }
    return beide[seite];
  }
  function zfRoPlan(seite){
    const q=ZF_RO_QA&&ZF_RO_QA.rollen&&ZF_RO_QA.rollen[seite];
    const e=typeof echterKader!=="undefined"&&echterKader&&echterKader.rennRollen&&echterKader.rennRollen[seite];
    return q||e||zfRoAusAufstellung(seite)||zfRoVorschlag(seite);
  }
  // MACHT ER MIT? Nur die Helfer-Rolle verlangt etwas fuer andere: dieselbe Kurve wie bei den Anweisungen (20-06, Teamgeist und Profi), einmal je Spiel aus der Spielsaat. Wer nicht hoert, faehrt frei.
  const ZF_RO_ZWECK=45;
  function zfRoHoert(u){
    if(!chaAn())return true;
    const p=kontaktSpielerMap.get(u); return kernHash(zfRfSaat0,chaNamenZahl(u.n),ZF_RO_ZWECK)<chaFolgtChance(p);
  }
  const zfRoEintrag=(u)=>{ if(!zfRoAn())return null; const p=zfRoPlan(u.seite)[u.n]||null; return p&&(p.rolle!=="helfer"||zfRoHoert(u))?p:null; };
  // WIRKUNG DER ROLLE auf die Angriffs-Entscheidung (R6, 61-12): Faktor je Lage ("berg", "spez" = Belag, "aus" = frueh im Flachen); Sprinter spart sich fuer das Finale. Ohne Rolle exakt 1.
  const ZF_RO_NEIG=Object.freeze({
    kapitaen:Object.freeze({berg:1.0, spez:0.8, aus:0.3}),
    helfer:Object.freeze({berg:0.2, spez:0.2, aus:0.2}),
    bergfahrer:Object.freeze({berg:2.4, spez:0.5, aus:0.3}),
    ausreisser:Object.freeze({berg:0.8, spez:0.8, aus:2.6}),
    sprinter:Object.freeze({berg:0.25, spez:0.25, aus:0.15}),
    spezialist:Object.freeze({berg:0.5, spez:2.4, aus:0.5})
  });
  const ZF_RO_SPRINT=1.35;   // Sprinter: sein Schlusssprint-Zuschlag zaehlt um diesen Faktor mehr
  const zfRoNeig=(u,lage)=>{ const p=zfRoEintrag(u); const n=p&&ZF_RO_NEIG[p.rolle]; return n?(n[lage]??1):1; };
  const zfRoSprint=(u)=>{ const p=zfRoEintrag(u); return p&&p.rolle==="sprinter"?ZF_RO_SPRINT:1; };
  // "Geht mit, wenn … ausreisst": der benannte Mitspieler (oder jeder Gegner) wird sicher mitgegangen bzw. nachgejagt, solange er in Reichweite und bei Kraft ist
  const zfRoGehtMit=(o,u)=>{ const p=zfRoEintrag(o); if(!p||!p.gehtMit)return false; return p.gehtMit==="gegner"?o.seite!==u.seite:(o.seite===u.seite&&p.gehtMit===u.n); };
  // nur eine ausdrueckliche Rolle "kapitaen" (Aufstellung bzw. Messhebel) zaehlt; nie der Vorschlag (der fragt selbst nach dem Kapitaen)
  const zfRoKapitaen=(seite)=>{ if(!zfRoAn())return null; const q=ZF_RO_QA&&ZF_RO_QA.rollen&&ZF_RO_QA.rollen[seite], p=q||zfRoAusAufstellung(seite); return p?LAEUFER.find(o=>o.seite===seite&&p[o.n]&&p[o.n].rolle==="kapitaen")||null:null; };
  // Dauerzustand "schneller"/"schonen" (Taktik, spaeter Live-Eingriff): Tempofaktor; der Verbrauch folgt in der dritten Potenz (zfZrZehr)
  const zfRoTempo=(u)=>{ const p=zfRoEintrag(u); return p&&p.tempo==="schneller"?ZF_RO.schneller:(p&&p.tempo==="schonen"?ZF_RO.schonen:1); };
  // Schwere Beine: wer in dieser Etappe im Wind gearbeitet hat, faehrt den Rest etwas langsamer (das ist die Zeit, die der Helfer zahlt)
  const zfRoBeine=(u)=>{ if(!zfRoAn())return 1; const a=zfRoZ.beine.get(zfRfSchluessel(u)); return a?1-Math.min(ZF_RO.muedeMax,ZF_RO.muede*bahnRealSek(a)):1; };
  // Abriss: wer geholfen hat und nicht mehr in der Helfer-Reihe ist, faellt sichtbar zurueck, bis der Schub zurueckgezahlt ist
  const zfRoAbriss=(u)=>zfRoAn()&&zfRoZ.schuld.get(zfRfSchluessel(u))>0&&!zfZsHelfer(u)?1-ZF_RO.abriss:1;
  // Rechtzeitig aufhoeren: reicht die Reststrecke gerade noch, um den Schub zurueckzuzahlen, geht der Helfer raus (sonst kaeme er mit geschenkter Zeit ins Ziel). restS = eigene Fahrzeit bis ins Ziel
  const zfRoMussRaus=(u,restS)=>{ if(!zfRoAn())return false; const p=zfRoEintrag(u), s=zfRoZ.schuld.get(zfRfSchluessel(u))||0; return !!(p&&p.rolle==="helfer"&&s>0&&s/ZF_RO.abriss>=restS-zfSimVon(3)); };
  // Zug: der Schuetzling, der wirklich im Wind seines Helfers haengt, kommt etwas schneller voran
  const zfRoZug=(u)=>{ if(!zfRoAn()||!u.imSchatten)return 1; const so=zfRfSog.get(u); return so&&so.schutz?ZF_RO.zug:1; };
  // Helfer nach Plan wieder vor den Schuetzling schicken (Herausfallen regelt zfZsSchritt: leer, abgehaengt)
  function zfRoSchritt(){
    if(!zfRoAn()||!zfRfGridAn()||rennT<=ZF_RF_AUFSTELLUNG_S)return;
    const L=zfRfL();
    for(const u of LAEUFER){
      const p=zfRoEintrag(u); if(!p||p.rolle!=="helfer"||u.fertig!=null||u.raus||u.leer)continue;
      const ziel=(p.schuetzling&&LAEUFER.find(o=>o.seite===u.seite&&o.n===p.schuetzling))||zfZrKapitaen(u.seite);
      if(!ziel||ziel===u||ziel.fertig!=null||ziel.raus||zfZsReihe(u.seite).some(x=>x.n===u.n))continue;
      const k=zfRfSchluessel(u);
      if((zfRoZ.pause.get(k)||0)>rennT||zfRoZ.schuld.get(k)>0||zfRfR6Rf(u)<ZF_RO.kraftMin||Math.abs(u.pos-ziel.pos)*L>ZF_RO.abstandM)continue;
      zfRoZ.pause.set(k,rennT+zfSimVon(ZF_RO.pauseS));
      zfZsDazu(u,ziel.n);
    }
  }
  // Wind-Arbeit mitzaehlen (aus zfZsBuchen): nur solange der Helfer wirklich vor seinem Schuetzling faehrt
  function zfRoBuchen(u,dt){
    if(!zfRoAn())return;
    const x=zfZsHelfer(u), k=zfRfSchluessel(u), s=zfRoZ.schuld.get(k)||0;
    // Schub-Konto: was der Helfer-Regler ihn ueber sein eigenes Tempo schiebt (Warten zaehlt dagegen), zahlt er danach beim Abreissen zurueck
    if(x){ const w=zfZsW.get(u); if(w)zfRoZ.schuld.set(k,Math.max(0,s+(w.f-1)*dt*ZF_RO.rueck)); }
    else if(s>0)zfRoZ.schuld.set(k,Math.max(0,s-ZF_RO.abriss*dt));
    if(!x||!x.jetzt)return;
    zfRoZ.arbeit.set(k,(zfRoZ.arbeit.get(k)||0)+dt); zfRoZ.beine.set(k,(zfRoZ.beine.get(k)||0)+dt);
  }
  // Reihenfolge der laufenden Etappe: im Ziel nach Etappenzeit (bei Gleichstand Zieleinlauf), dahinter nach Strecke
  function zfRoEtappeJetzt(){
    const zeit=(u)=>{ const v=bahnZeit(u); return v==null?null:v-zfRfVorherVon(u); };
    const im=(u)=>{ const i=rennFertig.indexOf(u); return i<0?999:i; };
    const feld=zfRfGridAn();
    const reihe=LAEUFER.filter(u=>!u.raus).sort((a,b)=>{
      const za=zeit(a), zb=zeit(b);
      if(za!=null&&zb!=null)return feld?(im(a)-im(b)):(za-zb||im(a)-im(b));
      if((za!=null)!==(zb!=null))return za!=null?-1:1;
      if(!feld){ const ha=bahnHochrechnung(a), hb=bahnHochrechnung(b); if(ha!==hb)return ha-hb; }
      return b.pos-a.pos||a.id-b.id;
    });
    const n=LAEUFER.length, T=feld?ZF_RO_FELD:ZF_RO_ZEIT, tab=T[n]||T[n+1]||T[12], m=new Map();
    reihe.forEach((u,i)=>m.set(zfRfSchluessel(u),{punkte:tab[i]||0, platz:i+1}));
    return m;
  }
  // Gesamtstand je Schluessel: gelaufene Etappen plus laufende (vorlaeufig). Je Rechenschritt einmal.
  function zfRoStand(){
    const key=zfRfIdx+"|"+rennT+"|"+rennFertig.length+"|"+LAEUFER.length;
    if(zfRoCache&&zfRoCache.key===key&&zfRoCache.l===LAEUFER)return zfRoCache.m;
    const jetzt=rennT>0?zfRoEtappeJetzt():new Map(), m=new Map();
    for(const u of LAEUFER){ const k=zfRfSchluessel(u), j=jetzt.get(k); m.set(k,{summe:(zfRoZ.punkte.get(k)||0)+(j?j.punkte:0), platz:j?j.platz:LAEUFER.length}); }
    zfRoCache={key,l:LAEUFER,m}; return m;
  }
  const zfRoPunkte=(u)=>(zfRoStand().get(zfRfSchluessel(u))||{summe:0}).summe;
  // Etappenende (zfRfEtappenEnde, VOR dem Bau der naechsten Etappe)
  function zfRoEtappeBuchen(){
    if(!zfRoAn())return;
    const j=zfRoEtappeJetzt(), e={};
    for(const [k,v] of j){ zfRoZ.punkte.set(k,(zfRoZ.punkte.get(k)||0)+v.punkte); e[k]=v.punkte; }
    zfRoZ.etappen.push(e); zfRoZ.pause.clear(); zfRoZ.beine.clear(); zfRoZ.schuld.clear(); zfRoCache=null;
  }
  const zfRoTeam=()=>{ const s=[0,0]; for(const u of LAEUFER)s[u.seite]+=zfRoPunkte(u); return s; };
  // Rangordnung der Wertung: Pseudo-Zeit aus Etappenpunkten (kleiner = besser), Gleichstand nach Rang der Gesamtzeit (rang)
  function zfRoWertZeit(u,rang){ const s=zfRoStand(), v=s.get(zfRfSchluessel(u))||{summe:0}; let max=0; for(const x of s.values())if(x.summe>max)max=x.summe; return (max-v.summe+1)+0.01*rang; }
  // HELFERLOHN, nur Spielerpunkte (nie das Teamergebnis), erst wenn alle im Ziel sind: wer im Wind gearbeitet hat, bekommt mindestens die nach Eignung erwarteten Punkte,
  // und gewinnt sein Schuetzling, bis zu 40 % von dessen Punkten dazu, nach geleisteter Arbeit.
  function zfRoLohn(reihe,punkte){
    if(!zfRoAn()||!LAEUFER.every(u=>u.fertig!=null))return;
    const N=LAEUFER.length, erwartet=[...LAEUFER].sort((a,b)=>b.eig-a.eig||a.id-b.id);
    for(const u of LAEUFER){
      const p=zfRoEintrag(u); if(!p||p.rolle!=="helfer")continue;
      const w=Math.min(1,bahnRealSek(zfRoZ.arbeit.get(zfRfSchluessel(u))||0)/ZF_RO.lohnS); if(w<=0)continue;
      let pk=punkte.get(u.id)??0;
      if(w>=ZF_RO.lohnAb)pk=Math.max(pk,ZF_RO.lohnBoden*(N-erwartet.indexOf(u)));
      const ziel=(p.schuetzling&&LAEUFER.find(o=>o.seite===u.seite&&o.n===p.schuetzling))||zfZrKapitaen(u.seite);
      if(ziel&&reihe[0]===ziel)pk+=ZF_RO.lohnSieg*(punkte.get(ziel.id)??0)*w;
      punkte.set(u.id,pk);
    }
  }
  // Lesesonde (Anzeige, Probe): Rollen, Arbeit und Punkte je Fahrer
  function zfRoBericht(){
    if(!zfRoAn())return null;
    const s=zfRoStand();
    return {team:zfRoTeam(), fahrer:Object.fromEntries(LAEUFER.map(u=>{ const k=zfRfSchluessel(u), p=zfRoEintrag(u);
      return [k,{rolle:p&&p.rolle||null, punkte:(s.get(k)||{summe:0}).summe, arbeitS:+bahnRealSek(zfRoZ.arbeit.get(k)||0).toFixed(1), eig:Math.round(u.eig)}]; })), etappen:zfRoZ.etappen.slice()};
  }
