  // TDM-SKILLS (31.12., Chris: "1 ulti verdienen ja", Schritt 1 des Skill-Konzepts). Stempel seasonState.tdmSkills (Standard AUS), docs/regeln/tdm-skills.md.
  //
  // Ein Skill ersetzt einen Schlag (bei "Verlangsamen": kostet einen Teil davon). Die Figur waehlt selbst nach Lage, hoechstens bei etwa jeder vierten Gelegenheit.
  // Staerke aus der TDM-Eignung: w = Wurzel(A/50 x 150/(100+V)), A = Anwender, V = Ziel. Nach Festhalten und Einfrieren schuetzt eine Frist vor der naechsten.
  // Sechs Grundwirkungen: Feuerwand (Schaden ueber Zeit auf einer Flaeche), Ranken (Festhalten), Eisblock (Einfrieren), Verlangsamen, Schild, Heilen.
  // Nutzen soll dem Preis entsprechen (etwa 1 Schlag); gemessen wird er in TDM_SKILL_LOG. Kein rr(), kein Wurf, kein Feld am Kaempfer (WeakMaps).
  // Gewichte der Matrix bleiben unberuehrt. Ohne Stempel rechnet das Gefecht Zeichen fuer Zeichen wie vorher.
  let TDM_SKILLS_EXPLIZIT=null;   // Messhebel `window.__arena.tdmSkills("an"|"aus"|null)`
  const tdmSkillsAktiv=()=>tdmRegelAn(TDM_SKILLS_EXPLIZIT,"tdmSkills");
  const TDM_SKILL=Object.freeze({
    wMin:0.5, wMax:1.6,
    anteil:4,            // hoechstens jede vierte Gelegenheit
    pause:3,             // Takte zwischen zwei Skills derselben Figur
    schwelle:0.6,        // geschaetzter Nutzen (in Schlaegen), ab dem die Figur den Skill statt des Schlags nimmt
    feuerwand:Object.freeze({takte:2, halb:92, radius:30, jeTakt:0.62, maxJeSeite:2, umweg:0.6}),   // halb = halbe Laenge in Punkten (44 = 1 m)
    ranken:Object.freeze({takte:2, schutz:4}),
    eisblock:Object.freeze({takte:2, schutz:4, einsteck:0.5}),
    verlangsamen:Object.freeze({takte:3, staerke:0.4, max:0.6, preis:0.6}),
    schild:Object.freeze({takte:4, pool:2.3, reich:88}),
    heilen:Object.freeze({menge:1.1, reich:88}),
  });
  const TDM_SKILL_NAME=Object.freeze({feuerwand:"Feuerwand", ranken:"Ranken", eisblock:"Eisblock", verlangsamen:"Kalter Griff", schild:"Heiliger Schild", heilen:"Große Heilung"});
  // Unterklasse -> Skill (fest, noch ohne Auslosung). Magier mit Eis-Element friert ein, sonst Feuerwand. Die erste passende Unterklasse zaehlt.
  function tdmSkillVon(p){
    if(p&&TDM_SKILL_NAME[p.tdmSkill])return p.tdmSkill;   // nur Film und Messung: fest vorgegeben
    for(const s of (p&&p.sub)||[]){
      if(s==="Mage")return Object.prototype.hasOwnProperty.call(KAMPFELEMENT,p.n)&&KAMPFELEMENT[p.n]==="eis"?"eisblock":"feuerwand";
      if(s==="Druid")return "ranken";
      if(s==="Wraith"||s==="Controller")return "verlangsamen";
      if(s==="Cleric")return "schild";
      if(s==="Healer")return "heilen";
    }
    return null;
  }
  const TDM_SKILL_FIGUR=new WeakMap();   // Kaempfer -> Skill-Kennung
  const tdmSkillMerken=(kf,p)=>{ const id=tdmSkillVon(p); if(id)TDM_SKILL_FIGUR.set(kf,id); };
  // Nachlese des letzten Gefechts je Anwendung: {n, skill, preis (Schlaege), nutzen (Schlaege)}; nur gelesen (Messung).
  const TDM_SKILL_LOG=[];
  const tdmSkillW=(A,V)=>Math.max(TDM_SKILL.wMin,Math.min(TDM_SKILL.wMax,Math.sqrt(Math.max(1,A.eig)/50*150/(100+(V?Math.max(0,V.eig):50)))));
  function tdmSkillStart(kaempfer){
    TDM_SKILL_LOG.length=0;
    const z=new Map();
    for(const k of kaempfer)z.set(k,{id:TDM_SKILL_FIGUR.get(k)||null, chancen:0, genutzt:0, bereitAb:0, fest:null, eis:null, lang:null, schild:null, frei:0, brennt:false});
    return {z, zonen:[], alle:kaempfer};
  }
  const tdmSkillZ=(SK,k)=>SK.z.get(k);
  const tdmSkillEis=(SK,k,t)=>{ const e=SK&&tdmSkillZ(SK,k).eis; return !!e&&t>=e.ab&&t<=e.bis; };
  const tdmSkillEinsteck=(SK,k,t)=>tdmSkillEis(SK,k,t)?TDM_SKILL.eisblock.einsteck:1;
  // Was das Eis an Schaden abhaelt, zaehlt gegen den Nutzen des Zaubers.
  const tdmSkillEisGehalten=(SK,k,menge)=>{ const e=tdmSkillZ(SK,k).eis; if(e)tdmSkillBuch(e.log,-menge); };
  // Taktbeginn: wer draussen ist, verliert alle Wirkungen; Abgelaufenes faellt weg.
  function tdmSkillTaktBeginn(SK,t){
    for(const k of SK.alle){
      const z=tdmSkillZ(SK,k);
      if(k.raus){ z.fest=null; z.eis=null; z.lang=null; z.schild=null; continue; }
      for(const f of ["fest","eis","lang","schild"])if(z[f]&&t>z[f].bis)z[f]=null;
    }
    SK.zonen=SK.zonen.filter(o=>t<=o.bis);
  }
  // Abstand des Punktes zur Mittellinie der Wand (Strecke quer zur Wurfrichtung).
  function tdmSkillWandAbstand(o,x,y){
    const dx=x-o.x, dy=y-o.y, q=Math.max(-o.halb,Math.min(o.halb,dx*o.nx+dy*o.ny));
    return Math.hypot(dx-q*o.nx,dy-q*o.ny);
  }
  // Beruehrt der gerade Weg a -> b die Wand? (Der gezeigte Weg ist in diesen Takten dieselbe Strecke, s. 82-16.)
  function tdmSkillWegImFeuer(o,a,b){
    const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/10));
    for(let i=0;i<=n;i++)if(tdmSkillWandAbstand(o,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n)<=TDM_SKILL.feuerwand.radius)return true;
    return false;
  }
  // Umweg um die Wand, nur wenn er kurz ist: ueber den naeheren Wandkopf, hoechstens so weit wie der gerechnete Schritt. Sonst null (dann hindurch).
  function tdmSkillUmweg(o,a,b){
    const lang=Math.hypot(b.x-a.x,b.y-a.y), ab=o.halb+TDM_SKILL.feuerwand.radius+14;
    let best=null, bl=Infinity;
    for(const s of [-1,1]){
      const E={x:o.x+s*ab*o.nx, y:o.y+s*ab*o.ny}, l=Math.hypot(E.x-a.x,E.y-a.y)+Math.hypot(b.x-E.x,b.y-E.y);
      if(l<bl){ bl=l; best=E; }
    }
    if(!best||bl-lang>KZW.tdm.schritt*TDM_SKILL.feuerwand.umweg)return null;
    const d=Math.hypot(best.x-a.x,best.y-a.y)||1, w=Math.min(d,Math.max(lang,40));
    const E={x:a.x+(best.x-a.x)/d*w, y:a.y+(best.y-a.y)/d*w}, F=KZW.tdm.feld;
    E.x=kzwKlemme(E.x,F.x0,F.x1); E.y=kzwKlemme(E.y,F.y0,F.y1);
    return tdmSkillWegImFeuer(o,a,E)?null:E;
  }
  // Wie weit die Figur in diesem Takt schlagen/schiessen/heilen kann (wie in kzwBewegen).
  function tdmSkillReichweite(x){
    if(x.heilen)return KZW_KOERPER.heilen.reich;
    const a=kzwKoerperArt(x.A);
    return a==="fern"?KZW_KOERPER.fern.reich:a==="heiler"?KZW_KOERPER.heiler.reich:KZW_KOERPER.flaeche.nahMax;
  }
  // Ein Schlag in Werten des Anwenders (Erwartung): die Einheit, in der Preis und Nutzen stehen.
  const tdmSkillSchlag=(A,V,muede)=>A.wucht*muede(A)*A.befehl*A.treffer*(1-(V?V.deckung:0.15));
  const tdmSkillBuch=(x,menge)=>{ if(x)x.nutzen+=menge/x.einheit; };
  // Nach dem Laufen: Festhalten, Eis und Verlangsamen nehmen Weg weg; die Feuerwand wird umlaufen, wenn der Umweg kurz ist. Danach gilt die Reichweite neu.
  // `vor` = Orte vor dem Lauf. Was dadurch an Schlaegen verloren geht, ist der Nutzen des Skills.
  function tdmSkillBewegung(SK,angriffe,vor,t,muede){
    const geaendert=new Set();
    const vorher=angriffe.map(x=>!!x.reicht);
    for(const k of SK.alle){
      if(k.raus)continue;
      const z=tdmSkillZ(SK,k), o=vor.get(k);
      if(!o)continue;
      if(z.eis&&t>=z.eis.ab){ k.x=o.x; k.y=o.y; geaendert.add(k); continue; }
      if(z.fest&&t>=z.fest.ab){ k.x=o.x; k.y=o.y; geaendert.add(k); continue; }
      if(z.lang&&t>=z.lang.ab){ k.x=Math.round((o.x+(k.x-o.x)*(1-z.lang.s))*10)/10; k.y=Math.round((o.y+(k.y-o.y)*(1-z.lang.s))*10)/10; geaendert.add(k); }
      for(const w of SK.zonen){
        if(t<w.ab||w.side===k.side||!tdmSkillWegImFeuer(w,o,k)||tdmSkillWandAbstand(w,o.x,o.y)<=TDM_SKILL.feuerwand.radius)continue;
        const E=tdmSkillUmweg(w,o,k);
        if(E){ k.x=Math.round(E.x); k.y=Math.round(E.y); geaendert.add(k); }
      }
    }
    angriffe.forEach((x,i)=>{
      if(!geaendert.has(x.A)&&!geaendert.has(x.ziel))return;
      if(x.rueck||x.kite||x.weg)return;
      x.reicht=kzwDist(x.A,x.heilen?x.patient:x.ziel)<=tdmSkillReichweite(x);
      // verlorener Schlag: ohne die Wirkung haette er getroffen, mit ihr nicht
      if(vorher[i]&&!x.reicht){
        const za=tdmSkillZ(SK,x.A), zz=tdmSkillZ(SK,x.ziel), q=za.eis||za.fest||za.lang||zz.fest||zz.lang;
        if(q&&q.log)tdmSkillBuch(q.log,tdmSkillSchlag(x.A,x.ziel,muede)*tdmSkillAnteilGelegenheit(x.A));
      }
    });
    // Wer im Eis steckt und in Reichweite waere, verliert den Schlag.
    for(const x of angriffe){
      const e=tdmSkillZ(SK,x.A).eis;
      if(e&&t>=e.ab&&x.reicht&&e.log)tdmSkillBuch(e.log,tdmSkillSchlag(x.A,x.ziel,muede)*tdmSkillAnteilGelegenheit(x.A));
    }
  }
  const tdmSkillAnteilGelegenheit=(A)=>1/tdmRuhigMal(A);
  // Zustand der Wirkungen auf einer Figur, fuer die Anzeige (Takt-Schnappschuss).
  function tdmSkillSnap(SK,k,t){
    const z=tdmSkillZ(SK,k), a={};
    if(z.eis&&t>=z.eis.ab)a.eis=z.eis.bis-t+1;
    if(z.fest&&t>=z.fest.ab)a.fest=z.fest.bis-t+1;
    if(z.lang&&t>=z.lang.ab)a.lang=z.lang.bis-t+1;
    if(z.schild&&z.schild.rest>0)a.schild=Math.round(z.schild.rest*10)/10;
    if(z.brennt)a.brennt=1;
    return a;
  }
  // Waehlen: je Gelegenheit (in Reichweite, nicht ausgesetzt) entscheidet die Figur nach Lage. `x.skill` ersetzt den Schlag (x.pause).
  function tdmSkillWaehlen(SK,angriffe,alle,t,muede,steht,ereignisse,Q){
    const S=TDM_SKILL, schild=(k)=>tdmSkillZ(SK,k).schild;
    for(const x of angriffe){
      const A=x.A, z=tdmSkillZ(SK,A);
      if(!z.id||!x.reicht||x.pause||steht(A)||x.rueck||x.kite||x.weg)continue;
      z.chancen++;
      if(t<z.bereitAb||(z.genutzt+1)*S.anteil>z.chancen+1)continue;
      const V=x.ziel, E=tdmSkillSchlag(A,x.heilen?null:V,muede);
      if(!(E>0))continue;
      let wahl=null;
      if(z.id==="heilen"){
        const kand=alle.filter(k=>!k.raus&&k.side===A.side&&k.stand>0&&k.stand0-k.stand>=S.schwelle*E&&kzwDist(A,k)<=S.heilen.reich).sort((p,q)=>p.stand/p.stand0-q.stand/q.stand0||p.idx-q.idx)[0];
        if(kand)wahl={ziel:kand};
      }else if(z.id==="schild"){
        const druck=(k)=>angriffe.filter(y=>y.ziel===k&&!y.heilen&&y.A.side!==A.side&&y.reicht).length;
        const kand=alle.filter(k=>!k.raus&&k.side===A.side&&!schild(k)&&kzwDist(A,k)<=S.schild.reich&&druck(k)>0).sort((p,q)=>druck(q)-druck(p)||p.stand/p.stand0-q.stand/q.stand0||p.idx-q.idx)[0];
        if(kand)wahl={ziel:kand};
      }else if(!x.heilen&&V&&!V.raus&&!V.schutz){
        const zv=tdmSkillZ(SK,V), frei=t>=zv.frei&&!zv.eis&&!zv.fest&&!zv.lang;
        if(z.id==="feuerwand"){
          const eigene=SK.zonen.filter(o=>o.side===A.side).length;
          const nahe=alle.filter(k=>!k.raus&&k.side!==A.side&&kzwDist(k,V)<=S.feuerwand.halb).length;
          if(eigene<S.feuerwand.maxJeSeite&&(nahe>=2||V.stand>E))wahl={ziel:V};
        }else if(frei){
          // Ein Ziel, das man ohnehin gleich erledigt, wird nicht eingefroren oder gefesselt.
          // Eis: nur wen gerade niemand sonst angeht (sonst schuetzt das Eis ihn mehr, als es nimmt) und wer selbst in Reichweite ist.
          const allein=z.id!=="eisblock"||(!angriffe.some(y=>y.A!==A&&y.A.side===A.side&&y.ziel===V&&y.reicht)&&angriffe.some(y=>y.A===V&&y.reicht));
          if(V.stand>1.5*E&&allein)wahl={ziel:V};
        }
      }
      if(!wahl)continue;
      const Z=wahl.ziel, w=tdmSkillW(A,Z.side===A.side?null:Z);
      const log={n:A.n, skill:z.id, preis:z.id==="verlangsamen"?S.verlangsamen.preis:1, nutzen:0, einheit:E, w:Math.round(w*100)/100};
      TDM_SKILL_LOG.push(log);
      z.genutzt++; z.bereitAb=t+S.pause;
      const e={typ:"skill", art:z.id, wer:A.idx, ziel:Z.idx, x:Math.round(Z.x), y:Math.round(Z.y)};
      const zz=tdmSkillZ(SK,Z), dauer=(n)=>Math.max(1,Math.round(n*w));
      if(z.id==="heilen"){
        const h=Math.min(Z.stand0-Z.stand,S.heilen.menge*w*E);
        Z.stand+=h; A.wert+=h*KZW_KOERPER.heilen.wert; A.st.geheilt=(A.st.geheilt||0)+h; tdmSkillBuch(log,h); e.heil=Math.round(h*10)/10;
        if(Z!==A&&tdmHeilPaar(A,Z)){ A.st.heilZahl=(A.st.heilZahl||0)+1; Z.st.hilfeBekommen=(Z.st.hilfeBekommen||0)+1; }
      }else if(z.id==="schild"){
        zz.schild={rest:S.schild.pool*w*E, bis:t+S.schild.takte-1, von:A, log};
        e.takte=S.schild.takte;
      }else if(z.id==="feuerwand"){
        const dx=Z.x-A.x, dy=Z.y-A.y, l=Math.hypot(dx,dy)||1, takte=S.feuerwand.takte;
        const o={side:A.side, von:A, x:Math.round(Z.x), y:Math.round(Z.y), nx:-dy/l, ny:dx/l, halb:S.feuerwand.halb, ab:t+1, bis:t+takte, mal:w, log};
        SK.zonen.push(o);
        e.nx=Math.round(o.nx*1000)/1000; e.ny=Math.round(o.ny*1000)/1000; e.halb=o.halb; e.ab=o.ab; e.bis=o.bis;
      }else{
        const D=S[z.id], n=dauer(D.takte), o={ab:t+1, bis:t+n, log};
        if(z.id==="verlangsamen"){ o.s=Math.min(D.max,D.staerke*w); zz.lang=o; zz.frei=t+2*n+1; x.skillMal=1-D.preis; }
        else { zz[z.id==="eisblock"?"eis":"fest"]=o; zz.frei=t+n+D.schutz+1; }
        e.ab=o.ab; e.bis=o.bis;
      }
      x.skill=z.id;
      if(z.id!=="verlangsamen")x.pause=true;   // der Skill ersetzt den Schlag; "verlangsamen" schwaecht ihn nur (x.skillMal)
      ereignisse.push(e);
    }
  }
  // Schild schluckt Schaden vor dem Leben; der Schildgeber bekommt ihn gutgeschrieben wie beim Abfangen.
  function tdmSkillSchildSchluckt(SK,Zi,dmg,ereignisse){
    const s=SK&&tdmSkillZ(SK,Zi).schild;
    if(!s||s.rest<=0)return dmg;
    const a=Math.min(s.rest,dmg); s.rest-=a;
    s.von.wert+=a*KZW_KOERPER.schutz.wert; s.von.st.abgefangen=(s.von.st.abgefangen||0)+a; tdmSkillBuch(s.log,a);
    ereignisse.push({typ:"schild-schluckt", wer:s.von.idx, ziel:Zi.idx, wucht:Math.round(a*10)/10});
    return dmg-a;
  }
  // Die Feuerwaende: jeder Gegner, dessen gerader Weg dieses Taktes die Wand beruehrt (oder der darin steht), verliert Leben. Die eigenen Leute nicht.
  function tdmSkillFeuer(SK,t,vor,schadenJe,ereignisse,muede,sf){
    for(const k of SK.alle)tdmSkillZ(SK,k).brennt=false;
    for(const o of SK.zonen){
      if(t<o.ab||t>o.bis)continue;
      for(const k of SK.alle){
        const z=tdmSkillZ(SK,k);
        if(k.raus||k.stand<=0||k.side===o.side||z.brennt||!tdmSkillWegImFeuer(o,vor.get(k)||k,k))continue;
        z.brennt=true;
        let d=TDM_SKILL.feuerwand.jeTakt*o.mal*o.log.einheit*sf(k)*tdmSkillEinsteck(SK,k,t);
        d=tdmSkillSchildSchluckt(SK,k,d,ereignisse);
        const wirklich=Math.min(d,k.stand);
        k.stand-=d; o.von.wert+=wirklich; o.von.st.wucht+=wirklich; tdmSkillBuch(o.log,wirklich);
        const m=schadenJe.get(k)||new Map(); m.set(o.von,(m.get(o.von)||0)+d); schadenJe.set(k,m);
        ereignisse.push({typ:"feuer", wer:o.von.idx, ziel:k.idx, wucht:Math.round(d*10)/10});
      }
    }
  }
  function sondenTdmSkills(){ return {
    tdmSkills:(v)=>{ const alt=TDM_SKILLS_EXPLIZIT; TDM_SKILLS_EXPLIZIT=v==="an"||v==="aus"?v:null; return alt; },
    // Nachlese des letzten Gefechts (Preis und Nutzen in Schlaegen je Anwendung).
    tdmSkillLog:()=>TDM_SKILL_LOG.map(l=>({n:l.n, skill:l.skill, preis:l.preis, nutzen:l.nutzen, einheit:l.einheit, w:l.w})),
    tdmSkillVon:(p)=>tdmSkillVon(p),
    // Lesesonde fuer den Film: wann im gezeigten Gefecht wer welchen Skill wirkt (Simulationssekunden).
    tdmSkillLage:()=>{ const R=tdmReplay; if(!R||!R.mitOrt)return null; const D=tdmTaktSek(R), liste=[];
      R.g.gefecht.takte.forEach((tk,i)=>{ for(const e of tk.ereignisse)if(e.typ==="skill")liste.push({takt:i+1, art:e.art, wer:U[e.wer].n, ziel:U[e.ziel].n,
        um:(R.tStart||0)+TDM_REPLAY_ANMARSCH+(i+KZW_ANZEIGE.schlagAb+KZW_ANZEIGE.schlagSpanne*((e.wer*0.6180339887)%1))*D}); });
      return {t, D, zf:zeitFaktor(), liste, takte:R.g.gefecht.gespielt}; },
  }; }
