  // ================== EISKUNSTLAUF: REMPLER AUFS EIS, DAZWISCHENGEHEN, KRACH IM KISS & CRY (28.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07/20-09) an die Kuer. Doku: docs/regeln/dirty-sport.md, Abschnitt "Eiskunstlauf".
  // Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"`; ohne ihn bleibt kuerBuehneBauen Zeichen fuer Zeichen wie vorher.
  // Zufall nur aus der Kette des Kerns, alles wird beim Bau vorgerechnet (auch ungezeichnet), das Bild spielt die festgehaltenen Schritte ab.
  //  - Je Auftritt eines Paares zwei Fenster: AUFS EIS (waehrend des Programms: wer an der Bande wartet oder im Kiss & Cry sitzt, kann
  //    hinueberfahren und den Laeufer angehen; eigene Leute gehen dazwischen) und KISS & CRY (Frust nach der Wertung, 20-09).
  //  - Ein Fenster, in dem nichts passiert, wird verworfen: die Enthuellung laeuft dann ohne Halt weiter.
  //  - KOSTEN: nur wer gerade laeuft, verliert: in der Zeit, in der er liegt oder ringt, geht das naechste Element schlechter.
  //  - IMPACT: wer einen Laeufer stoert oder einen Stoss abwehrt, bekommt das erwartbar Verhinderte in seinen Wert, sobald das Element faellt.
  const EIS_DS=Object.freeze({
    h:0.2, fensterS:24, ruhigS:6, nachS:1.6, gehMs:3.6, stehM:0.7, haeufigkeit:0.022, rangeleiAb:22, duellAb:38, duellLust:2, schutzFrueh:0.5,
    dauer:Object.freeze({rangelei:Object.freeze([2.5,4]), duell:Object.freeze([7,9])}),
    elementS:3, anteil:0.45, charismaAb:65, charismaZurueck:0.5, frustFaktor:1.2, ausbruchChance:0.7, lageS:30, wiederholung:Object.freeze([1,0.7,0.5]),
    feld:Object.freeze({x0:-12,x1:12,y0:-7,y1:4.8})
  });
  let EIS_DS_EXPLIZIT=null, EIS_DS_PROBE=null, eisDs=null, eisDsBilanz=null;
  const eisDsAn=()=>EIS_DS_EXPLIZIT!=null?EIS_DS_EXPLIZIT:dsAn();
  const eisDsWerte=()=>EIS_DS_PROBE?{...EIS_DS,...EIS_DS_PROBE}:EIS_DS;
  // Orte wie EIS_WARTE / EIS_KISS in 46-14 (dort Anzeige, hier Rechnung).
  const eisDsWarte=(slot,seite)=>({x:-4.2-slot*1.7+seite*0.55, y:-6.2-seite*0.2});
  const eisDsKiss=(seite)=>({x:4.9+seite*0.6, y:-5.9});
  // Wo ein Paar waehrend des Programms faehrt (Rechnung): langsame Schleife auf dem Eis.
  const eisDsBahn=(S,t,seite)=>({x:3.6*Math.sin(0.45*t+S.phase)+seite*1.2, y:-1.2+1.9*Math.sin(0.62*t+S.phase*1.7)});

  // Neues Spiel (aus kuerBuehneBauen): null ohne Regel.
  function eisDsStart(art){
    eisDs=null; eisDsBilanz=null;
    if(!eisDsAn())return null;
    const W=eisDsWerte();
    const S={W, art, liste:TEILNEHMER.slice(), idx:new Map(), pos:new Map(), heim:new Map(), frames:[], akt:new Set(), fenster:"eis", phase:0, t:0,
      szenen:new Map(), boni:new Map(), meldungen:new Map(), log:[], paarZahl:new Map(), verloren:new Map(), bonus:new Map(), taeter:new Map(), schutz:new Set(), sperre:new Map(), besuch:0, offen:[], sammel:null};
    S.liste.forEach((u,i)=>S.idx.set(u,i));
    let eig=0; for(const u of S.liste)eig+=u.eig||0;
    S.eigMittel=S.liste.length?eig/S.liste.length:1;
    const c={
      saat:"eiskunstlauf-ds|"+S.liste.map(u=>u.n+":"+Math.round((u.eig||0)*10)).join(","),
      ort:(u)=>S.pos.get(u)||{x:0,y:0},
      frei:(u)=>S.heim.has(u)&&!(S.sperre.get(u)>S.besuch),
      nutzen:(a,b)=>S.fenster==="eis"&&S.akt.has(b)&&a.side!==b.side?Math.max(-1,Math.min(1,0.45+((b.eig||0)-(a.eig||0))/60)):-0.6,
      // Angegangen wird nur, wer laeuft (und zurueck, wer angefangen hat); im Kiss & Cry gibt es nur den Frust der eigenen Leute.
      erlaubt:(art,a,b)=>{
        if(art==="trick"||art==="eigener")return false;
        if(S.fenster!=="eis")return false;
        if(art==="schutz"||art==="hilfe")return !S.akt.has(a);
        if(S.akt.has(a))return S.taeter.get(a)===b;
        return S.akt.has(b)||S.schutz.has(a.id+">"+b.id)||S.schutz.has(b.id+">"+a.id);
      },
      vorrang:(a,b)=>S.akt.has(b),
      bleibt:(u)=>S.akt.has(u),
      abgelenkt:(u)=>S.akt.has(u),
      frust:EIS_DS_EXPLIZIT===true?true:undefined,
      haeufigkeit:W.haeufigkeit*Math.max(1,Math.min(1.8,12/Math.max(2,S.liste.length))), rufM:12, sichtM:16,
      rangeleiAb:W.rangeleiAb, duellAb:W.duellAb, duellLust:W.duellLust, schutzFrueh:W.schutzFrueh, dauer:W.dauer,
      frustFaktor:W.frustFaktor, ausbruchChance:W.ausbruchChance, alleingang:false, aufgeben:false,
      // Auf dem Eis ist schon der offene Stoss verboten.
      foul:(art,a,b,{dreckig})=>art==="nachtreten"?"krass":art==="trick"?"heimlich":"dreckig",
      spielAnteil:()=>S.besuch/Math.max(1,S.gesamt),
      schiri:(v)=>{ if(v.karte==="zeitstrafe")S.sperre.set(v.wer,S.besuch+3); else if(v.karte==="platzverweis")S.sperre.set(v.wer,1e9); return true; },
      melde:(e)=>{ if(S.sammel)S.sammel.meldungen.push({t:S.t, e}); },
      ereignis:(e)=>{
        if(e.art==="tackling"){ const a=S.nachName.get(e.wer), b=S.nachName.get(e.gegen); if(a&&b)S.taeter.set(b,a); }
        S.log.push({besuch:S.besuch, ...e});
      }
    };
    S.d=dsNeu(c); S.nachName=new Map();
    for(const u of S.liste){ const p=kontaktSpielerMap.get(u)||(u.side===1?OPP:SQUAD).find(x=>x&&x.n===u.n); dsFigur(S.d,u,{name:u.n, seite:u.side, p}); S.nachName.set(u.n,u); }
    eisDs=S;
    return S;
  }
  // Wer ist sichtbar da? Das laufende Paar, die zwei naechsten Paare an der Bande, das eben fertige im Kiss & Cry.
  function eisDsAufstellen(S,paar,vorher,danach){
    S.akt=new Set(paar); S.heim.clear(); S.pos.clear();
    const setze=(u,p)=>{ if(S.heim.has(u))return; S.heim.set(u,p); S.pos.set(u,{x:p.x,y:p.y}); };
    const seite=(grp,i)=>grp.length>1?(i?1:-1):0;
    paar.forEach((u,i)=>setze(u,eisDsBahn(S,0,seite(paar,i))));
    danach.filter(g=>g&&!g.some(u=>paar.includes(u))).slice(0,2).forEach((grp,slot)=>grp.forEach((u,i)=>setze(u,eisDsWarte(slot,seite(grp,i)))));
    if(vorher&&!vorher.some(u=>paar.includes(u)))vorher.forEach((u,i)=>setze(u,eisDsKiss(seite(vorher,i))));
  }
  // Alles zurueck auf Anfang; die Kuehlung zwischen zwei Fenstern laeuft ohne Handelnde.
  function eisDsRuhe(S){
    const d=S.d; S.heim.clear(); S.pos.clear(); S.akt=new Set(); S.sammel=null;
    d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear(); d.gesten.length=0; d.zeichen.length=0; d.nachbild=null; S.taeter.clear(); S.schutz.clear();
    for(const f of d.figuren.values()){ f.benommenBis=d.t; f.liegt=false; f.wutBis=-1e9; }
  }
  function eisDsLaufen(S,u,h){
    const d=S.d, o=S.pos.get(u); if(!o||dsBenommen(d,u)>0||dsErwartet(d,u))return;
    const sz=dsSzeneVon(d,u), act=S.akt.has(u);
    let ziel=null, halt=0;
    if(sz){ if(act)return; const g=S.pos.get(sz.a===u?sz.b:sz.a); ziel=g; halt=S.W.stehM; }
    else {
      const w=dsRaus(d,u)?null:dsWunsch(d,u);
      if(w&&(!act||w.art==="hin")){ ziel=w.punkt; if(w.art==="hin"||w.art==="schutz")halt=S.W.stehM; }
      else if(act&&S.fenster==="eis"){ const p=S.heim.get(u); ziel=eisDsBahn(S,S.t,p&&S.akt.size>1?(u===[...S.akt][0]?-1:1):0); }
      else ziel=S.heim.get(u);
    }
    if(!ziel)return;
    const dx=ziel.x-o.x, dy=ziel.y-o.y, l=Math.hypot(dx,dy); if(l<=halt+0.01)return;
    const k=Math.min(1,S.W.gehMs*h/l,(l-halt)/l), F=S.W.feld;
    o.x=Math.max(F.x0,Math.min(F.x1,o.x+dx*k)); o.y=Math.max(F.y0,Math.min(F.y1,o.y+dy*k));
  }
  // Verhindertes dem Stoerer bzw. Retter: was der Gestoerte nach seiner Eignung im Element geholt haette.
  function eisDsGutschrift(S,sz,u,opfer,anteil,punkte){
    const key=u.id+">"+opfer.id, n=S.paarZahl.get(key)||0; S.paarZahl.set(key,n+1);
    const f=S.W.wiederholung[Math.min(S.W.wiederholung.length-1,n)];
    const pkt=Math.round(anteil*punkte*((opfer.eig||S.eigMittel)/(S.eigMittel||1))*f);   // ganze Punkte wie jede Kuer-Wertung
    if(!(pkt>0))return;
    sz.boni.push({u,pkt}); S.bonus.set(u,(S.bonus.get(u)||0)+pkt);
  }
  // Ein Fenster: die Uhr laeuft in Schritten, jeder Schritt wird festgehalten. Rueckgabe null = nichts passiert.
  function eisDsFenster(S,art,vorne){
    const d=S.d, W=S.W, h=W.h;
    S.fenster=art; S.t=0; S.phase=d.rr()*6.28;
    const sz={art, meldungen:[], boni:[], frames:[], gestoert:new Map(), stoerer:new Map()};
    S.sammel=sz;
    const vorher=S.log.length, vProt=d.protokoll.length, vVerh=d.verhindert.length, vBeg=d.begegnungen.length, vAus=d.ausbrueche.length;
    let start=null, ende=0;
    const SZENEN=art==="eis"?["tackling","rangelei","duell","schutz","abschirmen","sucht"]:["zoff","eigenrempler","ruhig","aufbau","wut","abwinken"];
    for(let k=0;k<Math.round(W.fensterS/h);k++){
      S.t=(k+1)*h;
      for(const u of S.heim.keys())eisDsLaufen(S,u,h);
      if(vorne)vorne(h,k);
      for(const x of d.helfer)S.schutz.add(x.u.id+">"+x.gegen.id);
      dsTakt(d,h);
      if(art==="eis")for(const b of S.akt){
        for(const u of S.heim.keys())if(u.side!==b.side&&!S.akt.has(u)&&dsNah(d,u,b))dsGelegenheit(d,u,b);
        const s=dsSzeneVon(d,b), ringt=s&&(s.art==="rangelei"||s.art==="duell"), benommen=dsBenommen(d,b)>0;
        if(!ringt&&!benommen)continue;
        sz.gestoert.set(b,(sz.gestoert.get(b)||0)+h);
        const a=ringt?(s.a===b?s.b:s.a):S.taeter.get(b);
        if(a&&a.side!==b.side){ let m=sz.stoerer.get(b); if(!m)sz.stoerer.set(b,m=new Map()); m.set(a,(m.get(a)||0)+h); }
      }
      sz.frames.push(scDsBildchen(S));
      const neu=d.protokoll.slice(vProt).some(e=>SZENEN.includes(e.art));
      if(neu&&start==null)start=Math.max(0,k-2);
      const laeuft=d.szenen.length||d.helfer.length||[...d.wuensche.values()].some(w=>w.art==="hin")||(d.nachbild&&d.t<d.nachbild.bis);
      if(laeuft)ende=k;
      else if(start!=null&&(k-ende)*h>=W.nachS)break;
      if(start==null&&S.t>=W.ruhigS)break;
    }
    S.sammel=null;
    // Nur was man sieht, zaehlt als Szene: auf dem Eis mindestens ein Kontakt, im Kiss & Cry ein Streit oder ein Aufrichten.
    const gesehen=art==="eis"
      ?S.log.slice(vorher).some(e=>["tackling","rangelei","duell","rettung","hilfe","aufhelfen"].includes(e.art))||d.verhindert.length>vVerh
      :d.begegnungen.length>vBeg||d.ausbrueche.slice(vAus).some(e=>e.ende==="solo");
    if(!gesehen||start==null)return null;
    sz.frames=sz.frames.slice(start);
    const t0=sz.frames[0].t-h;
    sz.meldungen=sz.meldungen.map(m=>({t:Math.max(0,m.t-(start)*h), e:m.e}));
    sz.dauer=sz.frames.length*h; sz.t0=t0;
    sz.teil=[...S.heim.keys()];
    sz.verhindert=d.verhindert.slice(vVerh);
    return sz;
  }
  // AUFS EIS: waehrend des Auftritts `paar`, vor dem Element `element`. `punkte` werden im selben Durchlauf abgezogen.
  function eisDsAuftritt(S,o){
    const {paar, vorher, danach, von, bis, qStart}=o;
    S.besuch++;
    if(!paar.length||bis-von<3)return;
    eisDsRuhe(S);
    // Die Zeit seit dem letzten Auftritt kuehlt Spannung und Frust ab.
    for(let i=0;i<8;i++)dsTakt(S.d,1);
    eisDsAufstellen(S,paar,vorher,danach);
    const element=von+1+Math.floor(S.d.rr()*(bis-von-2));
    const sz=eisDsFenster(S,"eis");
    if(!sz)return;
    const qi=qStart+(element-von)*paar.length;
    // Kosten: nur das eine Element des Gestoerten.
    for(const b of paar){
      const s=sz.gestoert.get(b)||0, r=b.runden[element]; if(!s||!r)continue;
      let anteil=Math.min(1,s/S.W.elementS)*S.W.anteil;
      if(((b.a&&b.a.charisma)||0)>=S.W.charismaAb)anteil*=1-S.W.charismaZurueck;
      const vorherP=r.punkte, verlust=Math.round(vorherP*anteil);
      r.punkte=vorherP-verlust; S.verloren.set(b,(S.verloren.get(b)||0)+verlust);
      for(const [a,x] of sz.stoerer.get(b)||[])eisDsGutschrift(S,sz,a,b,Math.min(1,x/S.W.elementS)*S.W.anteil,vorherP);
    }
    for(const v of sz.verhindert)if(v.art==="schutz"&&v.abgewehrtVon){
      const retter=S.nachName.get(v.abgewehrtVon), opfer=S.nachName.get(v.opfer);
      if(retter&&opfer&&paar.includes(opfer)&&opfer.runden[element])eisDsGutschrift(S,sz,retter,opfer,Math.min(1,(v.sek||0)/S.W.elementS)*S.W.anteil,opfer.runden[element].punkte);
    }
    sz.element=element; sz.paar=paar.slice();
    S.szenen.set(qi,sz);
  }
  // KISS & CRY: direkt nach dem Auftritt. Gemessen wird nur, was schon gezeigt ist (bisEl = Elemente dieses Paares).
  function eisDsNachWertung(S,o){
    const {paar, danach, dran, bisEl, qEnde}=o, d=S.d;
    if(!d.frustAn||!paar.length)return;
    eisDsRuhe(S);
    S.heim.clear();
    const seite=(grp,i)=>grp.length>1?(i?1:-1):0;
    const setze=(u,p)=>{ if(S.heim.has(u))return; S.heim.set(u,p); S.pos.set(u,{x:p.x,y:p.y}); };
    paar.forEach((u,i)=>setze(u,eisDsKiss(seite(paar,i))));
    danach.filter(g=>g&&!g.some(u=>paar.includes(u))).slice(0,2).forEach((grp,slot)=>grp.forEach((u,i)=>setze(u,eisDsWarte(slot,seite(grp,i)))));
    const punkte=new Map(), stand=[0,0];
    for(const [u,n] of dran){ let p=0; for(let k=0;k<n;k++)p+=(u.runden[k]&&u.runden[k].punkte)||0; punkte.set(u,p); stand[u.side===1?1:0]+=p; }
    const anteil=S.besuch/Math.max(1,S.gesamt), R=S.art;
    const lage=(dt)=>dsLage(d,dt,{anteil, stand, leistung:(u)=>punkte.has(u)?punkte.get(u):null});
    const sz=eisDsFenster(S,"kiss",(h,k)=>{
      if(k===0){
        lage(S.W.lageS);
        // Wer in diesem Auftritt am meisten verpatzt hat, liefert den Anlass, wenn es spaet oder eng ist.
        let schwach=null, n=0;
        for(const u of paar){ const f=u.runden.slice(Math.max(0,bisEl-7),bisEl).filter(r=>r&&r.ereignis===R.failWort&&!r.knapp).length; if(f>n){ n=f; schwach=u; } }
        const spaet=anteil>=DSF.patzer.ab, eng=Math.abs(stand[0]-stand[1])<=0.1*(stand[0]+stand[1]);
        if(schwach&&(spaet||eng))dsPatzer(d,schwach,{eng,spaet});
      } else lage(h);
    });
    if(!sz)return;
    sz.paar=paar.slice();
    S.szenen.set(qEnde,sz);
  }
  function eisDsFertig(S){
    if(!S)return;
    eisDsRuhe(S);
    const zaehl=(art)=>S.log.filter(e=>e.art===art).length;
    const je=(m)=>Object.fromEntries([...m].map(([u,v])=>[u.n,Math.round(v*10)/10]));
    eisDsBilanz={stoesse:zaehl("tackling"), rangeleien:zaehl("rangelei"), duelle:zaehl("duell"), rettungen:zaehl("rettung"), zoff:zaehl("zoff")+zaehl("eigenrempler"), ruhig:zaehl("ruhig")+zaehl("aufbau"),
      szenen:[...S.szenen].map(([qi,s])=>({qi, art:s.art, sekunden:Math.round(s.dauer*10)/10, element:s.element==null?null:s.element, paar:s.paar.map(u=>u.n), teil:s.teil.map(u=>u.n), was:s.meldungen.filter(m=>m.e.art!=="sucht").map(m=>m.e.art)})),
      karten:S.d.karten.map(k=>({...k})), verloren:je(S.verloren), verhindert:je(S.bonus)};
  }
  // Ticker-Zeile einer Meldung; `seite` kommt vom Handelnden.
  function eisDsZeile(e){
    const u=e.ua||e.ub;
    if(!e.text||!u||["sucht","ablassen","ausweichen","weicht","hinter","uebersehen"].includes(e.art))return;
    const jury=e.art==="karte"||e.art==="ermahnung"||e.art==="pfiff";
    const melde=()=>feed(u.side,e.text.replace(/Der Schiri|der Schiri/,"Die Jury"),e.art==="duell"&&!dsTafelSteht(),jury?"Jury":undefined,jury?"schiri":"sabotage");
    if(e.nachDuell)dsNachDuell(melde,true); else melde();
  }
  // Ein Element ist enthuellt (aus kuerEnthuellungMelden): Verhindertes gutschreiben, ungezeigte Zeilen nachholen.
  function eisDsEnthuellt(){
    const S=eisDs; if(!S)return;
    for(const qi of [buehneZeiger-1, buehneZeiger>=buehneQueue.length?buehneQueue.length:-1]){
      const sz=S.szenen.get(qi); if(!sz||sz.gebucht)continue;
      sz.gebucht=true;
      for(const b of sz.boni)b.u.summe=(b.u.summe||0)+b.pkt;
      if(!sz.gemeldet){ sz.gemeldet=true; for(const m of sz.meldungen)eisDsZeile(m.e); }
    }
  }

  // <hash-aus> ---------------- Bild (nur Anzeige, spielt die festgehaltenen Schritte ab) ----------------
  // Laeuft gerade eine Szene? {sz, t (Sekunden in der Szene, <0 = Anlauf der Kamera), fr, rg, kr}
  const EIS_DS_VOR=1.2;
  const EIS_DS_ANS=Object.freeze({ans:Object.freeze({a:0.5,b:0.25,c:-0.5,d:0.25})});   // Boden -> Schirm der Eishalle
  function eisDsFrame(S,sz,t){
    const x=Math.max(0,Math.min(sz.frames.length-1,t/S.W.h)), i=Math.floor(x);
    return {S:{...sz.bild, idx:S.idx, heim:sz.heim, frames:sz.frames, W:S.W, d:S.d, istAct:()=>false}, a:sz.frames[i], b:sz.frames[Math.min(sz.frames.length-1,i+1)], k:x-i};
  }
  // KRACH IM KISS & CRY, nur Bild: die zwei Streitenden treten aus der Reihe (zwei Schritte vor die Bande) und stehen sich allein
  // gegenueber. Verschoben wird eine Bildkopie der festgehaltenen Schritte; Rechnung und Punkte sind laengst gebucht.
  const EIS_DS_REIHE=Object.freeze({y:-3.9, halb:0.6, gehS:0.9});
  function eisDsAusDerReihe(S,sz){
    if(sz.art!=="kiss")return;
    const i0=sz.frames.findIndex(f=>f.szenen.length); if(i0<0)return;
    const s=sz.frames[i0].szenen[0], ia=S.idx.get(s.a), ib=S.idx.get(s.b), F=sz.frames[i0].figuren; if(!F[ia]||!F[ib])return;
    const mx=(F[ia].x+F[ib].x)/2, links=F[ia].x<=F[ib].x?ia:ib;
    const n=Math.max(1,Math.round(EIS_DS_REIHE.gehS/S.W.h));
    sz.frames=sz.frames.map((f,k)=>{
      const w=Math.max(0,Math.min(1,(k-(i0-n))/n)); if(!w)return f;
      const figuren=f.figuren.slice();
      for(const i of [ia,ib]){ const A=figuren[i], zx=mx+(i===links?-EIS_DS_REIHE.halb:EIS_DS_REIHE.halb); figuren[i]={...A, x:A.x+(zx-A.x)*w, y:A.y+(EIS_DS_REIHE.y-A.y)*w}; }
      return {...f, figuren};
    });
  }
  function eisDsJetzt(){
    const S=eisDs, l=eisIsoSt.lauf; if(!S||!l||done)return null;
    const t=buehneT-l.t0-EIS_DS_VOR; if(t>l.sz.dauer)return null;
    const sz=l.sz; if(!sz.bild){ sz.bild={}; sz.heim=new Map(); eisDsAusDerReihe(S,sz); }
    const fr=eisDsFrame(S,sz,Math.max(0,t)), rg=scDsRegie(fr,EIS_DS_ANS);
    return {S,sz,t,fr,rg};
  }
  // Wo eine beteiligte Figur im Bild steht; null = nicht beteiligt.
  function eisDsOrtVon(j,u){
    if(!j||!j.sz.teil.includes(u))return null;
    const i=j.S.idx.get(u), A=j.fr.a.figuren[i], B=j.fr.b.figuren[i]||A, o=j.rg&&j.rg.orte.get(u);
    if(o)return {x:o.x+(o.vx||0), y:o.y+(o.vy||0), o};
    if(!A)return null;
    return {x:A.x+(B.x-A.x)*j.fr.k, y:A.y+(B.y-A.y)*j.fr.k, o:A.pose?{pose:A.pose, zu:A.zu}:null};
  }
  // Regie: die naechste Enthuellung wartet, bis die Szene davor gezeigt ist. Aus eisRegie() (46-14).
  function eisDsRegieTakt(){
    const S=eisDs; if(!S)return;
    if(eisIsoSt.lauf&&(eisIsoSt.lauf.queue!==buehneQueue||buehneT<eisIsoSt.lauf.t0-5))eisIsoSt.lauf=null;
    const l=eisIsoSt.lauf;
    if(l){
      const t=buehneT-l.t0-EIS_DS_VOR, m=l.sz.meldungen;
      while(l.gesagt<m.length&&m[l.gesagt].t<=t)eisDsZeile(m[l.gesagt++].e);
      if(t>l.sz.dauer||done){ while(l.gesagt<m.length)eisDsZeile(m[l.gesagt++].e); eisIsoSt.lauf=null; }
      return;
    }
    if(!eisGezeigt()||done)return;
    const sz=S.szenen.get(buehneZeiger);
    if(!sz||sz.gezeigt===buehneQueue)return;
    // Erst der Halt der Wertung bzw. des Sturzes, dann die Szene.
    if(buehneT<buehneBlockPauseBis)return;
    sz.gezeigt=buehneQueue; sz.gemeldet=true;
    eisIsoSt.lauf={sz, t0:buehneT, queue:buehneQueue, gesagt:0};
    buehneBlockPauseBis=Math.max(buehneBlockPauseBis,buehneT+EIS_DS_VOR+sz.dauer);
  }
  const eisDsHaelt=()=>!!eisDs&&eisIsoSt.bildQueue===buehneQueue&&eisIsoAktiv()&&(!!eisIsoSt.lauf||(eisDs.szenen.has(buehneQueue.length)&&eisDs.szenen.get(buehneQueue.length).gezeigt!==buehneQueue));
  // Die Kamera geht zum Streit und haelt drauf (Duell vor Rangelei vor Abblocken vor Stoss).
  const eisDsKam={mix:0,x:0,y:0,t:0};
  function eisDsKamera(k,j){
    const z=j&&j.rg&&scDsBlickziel(j.rg), dt=Math.max(0,Math.min(0.1,buehneT-eisDsKam.t)); eisDsKam.t=buehneT;
    const ziel=z||(j?eisDsMitte(j)||eisDsSchwerpunkt(j):null);
    if(ziel){ if(eisDsKam.mix<0.05){ eisDsKam.x=ziel.x; eisDsKam.y=ziel.y; } const a=1-Math.exp(-dt*5); eisDsKam.x+=(ziel.x-eisDsKam.x)*a; eisDsKam.y+=(ziel.y-eisDsKam.y)*a; }
    eisDsKam.mix=eisKlemm(eisDsKam.mix+(ziel?dt*1.8:-dt*1.6),0,1);
    if(eisDsKam.mix<=0)return k;
    const m=eisDsKam.mix*eisDsKam.mix*(3-2*eisDsKam.mix), T=k.T+(Math.max(k.T,112)-k.T)*m;
    const p=eisP(k,eisDsKam.x,eisDsKam.y,0), zx=p[0]+(k.mitte-p[0])*m, zy=p[1]+(H*0.62-p[1])*m;
    return {...k, T, ex:zx-T*(eisDsKam.x-eisDsKam.y)*0.5, ey:zy-T*(eisDsKam.x+eisDsKam.y)*0.25};
  }
  // Wo gleich etwas passiert: zwischen denen, die gerade handeln.
  function eisDsMitte(j){
    let n=0,x=0,y=0;
    for(const u of j.sz.teil){ const i=j.S.idx.get(u), A=j.fr.a.figuren[i]; if(A&&(A.pose||A.geht)&&A.zu){ x+=A.x; y+=A.y; n++; const g=j.fr.a.figuren[j.S.idx.get(A.zu)]; if(g){ x+=g.x; y+=g.y; n++; } } }
    return n?{x:x/n,y:y/n}:null;
  }
  // Solange noch keiner zupackt (Anlaufen), schaut die Kamera schon auf die Beteiligten.
  function eisDsSchwerpunkt(j){
    let n=0,x=0,y=0;
    for(const u of j.sz.teil){ const q=eisDsOrtVon(j,u); if(q){ x+=q.x; y+=q.y; n++; } }
    return n?{x:x/n,y:y/n}:null;
  }
  // Tafel, Rufe, Karten und Blitze ueber den Figuren (derselbe Zeichner wie in Showcase).
  function eisDsZeichnen(k,j,gemalt,farben){
    if(!j)return;
    const d=scDsAnzeige(j.fr,j.rg); if(!d)return;
    const wo=new Map(gemalt.map(g=>[g.o.e.u,g.m]));
    const schirm=(u)=>{ const m=wo.get(u); if(m)return {x:m.px, y:m.py, h:62*m.fig}; const q=eisDsOrtVon(j,u)||{x:0,y:0}, p=eisP(k,q.x,q.y,0); return {x:p[0], y:p[1], h:62*k.T*0.0205}; };
    if(typeof SC_DS_KARTEN!=="undefined"&&!SC_DS_KARTEN)SC_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    dsZeichne(ctx,d,{w:W,h:H*1.45,schirm,farbe:(u)=>farben[u.side===1?1:0],oben:H*0.09/1.45,spruchOben:H*0.2,tafel:true,karten:{gelb:ok(SC_DS_KARTEN.gelb),rot:ok(SC_DS_KARTEN.rot)}});
    const m=H/1080;
    // Die Schildchen (ERMAHNT, GELB, winkt ab ...): ohne Schiri-Figur auf dem Eis malt sie dsZeichne hier nicht.
    for(const z of d.zeichen){ if(!(d.t<z.bis)||!wo.has(z.u))continue; const a=schirm(z.u); dsSchildchen(ctx,z.text,a.x,a.y-a.h-8*m,z.farbe,26*m); }
    for(const [u,o] of j.rg?j.rg.orte:[]){
      const a=schirm(u);
      if(o.blitz){ ctx.save(); ctx.globalCompositeOperation="lighter"; const R=a.h*0.55, g=ctx.createRadialGradient(a.x,a.y-a.h*0.55,0,a.x,a.y-a.h*0.55,R); g.addColorStop(0,"rgba(255,245,200,.95)"); g.addColorStop(1,"rgba(255,170,60,0)"); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(a.x,a.y-a.h*0.55,R,0,6.2832); ctx.fill(); ctx.restore(); }
      if(o.unten)dsSterne(ctx,a.x,a.y-a.h*0.6,30*m,j.rg.T);
    }
    for(const g of j.rg?j.rg.gruppen:[])if(g.art==="abschirmen"){
      const a=schirm(g.teil[0]), b=schirm(g.teil[1]);
      eisText(g.q>0.6?g.teil[0].n+" blockt ab!":g.teil[0].n+" stellt sich vor "+g.teil[2].n+"!",(a.x+b.x)/2,Math.max(a.y,b.y)+44*m,Math.round(34*m),"#ffd34d","center",true);
    }
  }
  // </hash-aus>
