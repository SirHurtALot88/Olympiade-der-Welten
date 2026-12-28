  // ===================================================================================
  // MINI-DM: FALLEN, SCHUBSEN, WARNEN, BEUTE (28.12.) -- Chris: keine Maschinen, sondern ein echter Wettkampf mit Entscheidungen und Schwaechen.
  //
  // Nur mit Stempel `seasonState.minidmFallen` (lib/resolve/minidm-fallen.ts; Umschlag `formatByDisciplineId.minidmFallen="an"` bzw. Event-Option
  // `minidmFallen:"an"`; Messhebel `window.__arena.miniDmFallen("an"|"alt"|null)`) UND nur mit Kampf-Rollen (82-06, dort stehen die Orte). Ohne sie rechnet
  // jeder Takt Zeichen fuer Zeichen wie vorher.
  //
  // Jede neue Entscheidung liest die vorhandenen Kanaele (Setzen/Halten aus Torment, Power, Will, Health; Positionierung und Schwachstellen-Blick aus
  // Intelligence; Geist aus Spirit; Ermuedung aus Stamina). Die Eignungsmatrix bleibt unberuehrt.
  //
  //   SCHUBSEN  Ein Nahkaempfer neben seinem Ziel, das nah an einer Stachelplatte steht, stoesst statt zu schlagen. Er kann am Gegner scheitern, das Ziel
  //             kann sich am Rand fangen (Positionierung), und wer muede danebenstoesst, tritt selbst hinein (Konter fuer den Gegner).
  //   WARNEN    Partner im Zweckbuendnis oder Freund ruft "Vorsicht!" -- das hilft beim Fangen. Vor dem Finisher kann er sich dazwischenstellen.
  //   BEUTE     Zweimal je Runde faellt eine Kiste. Wer angeschlagen oder gierig ist, laesst den Schlag aus und holt sie; kommen zwei an, wird gezerrt.
  // ===================================================================================
  const MDF=Object.freeze({
    // Stachelplatten in Protokoll-Koordinaten (Kreis um 0/0). `reich`: so nah muss das Ziel an der Platte stehen; `nachladen`: Takte Ruhe je Platte.
    fallen:Object.freeze([Object.freeze({x:-82,y:44}),Object.freeze({x:82,y:-44})]), reich:104, nachladen:6,
    versuch:0.5, basis:0.15, schaden:1.6, fangen:0.6, warnPlus:0.25, selbst:0.3, konter:0.8,
    warnReich:190, warn:0.4, deckReich:96, deck:0.45,
    // Beute: Anteile der Kampfzeit, Fenster in Takten, Laufweite, Heilung (Anteil vom vollen Stand) und Punkte fuer die Kampfrichter.
    beuteAb:Object.freeze([0.2,0.6]), fenster:3, lockt:200, nimmt:34, heil:0.08, wert:2, zerren:0.5,
    orte:Object.freeze([Object.freeze({x:0,y:0}),Object.freeze({x:-8,y:-70}),Object.freeze({x:8,y:72})])
  });
  // Feste Zweck-Nummern fuer mdffaZufall: hinter denen aus MDFFA_ZWECK, damit kein alter Wurf seine Zahl wechselt.
  const MDF_Z=Object.freeze({versuch:21, stoss:22, fang:23, selbst:24, warn:25, deck:26, gier:27, zerr:28, ort:29});
  let MDF_EXPLIZIT=null, MDF_LAUF=null;
  function mdfAktiv(){
    if(MDF_EXPLIZIT!=null)return MDF_EXPLIZIT==="an";
    if(MDF_LAUF!=null)return MDF_LAUF==="an";
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.minidmFallen;
    return f==="an";
  }
  const mdfKlemm=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  function mdfStart(takte,wurf){
    return {bereit:MDF.fallen.map(()=>2), beute:null, plan:MDF.beuteAb.map(a=>Math.max(2,Math.round(takte*a))), ort:(t)=>MDF.orte[Math.floor(wurf(5,t,MDF_Z.ort)*MDF.orte.length)%MDF.orte.length]};
  }
  // Wer fuer `Z` mitdenkt: der Partner im Buendnis, sonst ein Freund (Sozial-Baustein). Der Naechste steht vorn.
  function mdfHelfer(Z,A,stehend,partnerVon,reich,soz){
    const p=partnerVon(Z);
    return stehend.filter(k=>k!==Z&&k!==A&&!k.raus&&kzwDist(k,Z)<=reich&&(k.side===p||(soz&&Math.max(sozWertVon(k,Z.n),sozWertVon(Z,k.n))>=SOZ.schwelle)))
      .sort((a,b)=>kzwDist(a,Z)-kzwDist(b,Z)||a.side-b.side)[0]||null;
  }
  const mdfRund=(v)=>+v.toFixed(1);
  // EIN STOSS statt eines Schlags. Gibt `true`, wenn der Angriff damit verbraucht ist. `ctx.schade(von,opfer,dmg)` bucht Schaden und Gutschrift wie ein Treffer.
  function mdfStoss(F,x,ctx){
    const {t,wurf,stehend,partnerVon,soz,schade,aus,gestossen}=ctx, A=x.A, Z=x.ziel;
    if(!krVorn(A)||Z.raus||Z.stand<=0||gestossen.has(Z)||gestossen.has(A))return false;
    let i=-1, bd=MDF.reich;
    MDF.fallen.forEach((f,j)=>{ const d=kzwDist(Z,f); if(F.bereit[j]<=t&&d<=bd){ bd=d; i=j; } });
    if(i<0)return false;
    // Die Entscheidung: nur wer die Luecke sieht (Intelligence), versucht es.
    if(wurf(A.side,t,MDF_Z.versuch)>=mdfKlemm(MDF.versuch+(A.schwach-0.5),0.25,0.85))return false;
    F.bereit[i]=t+MDF.nachladen;
    const f=MDF.fallen[i], e={typ:"stoss", wer:A.side, ziel:Z.side, falle:i, vx:Math.round(Z.x), vy:Math.round(Z.y)};
    const helfer=mdfHelfer(Z,A,stehend,partnerVon,MDF.warnReich,soz);
    let gewarnt=false;
    if(helfer&&wurf(helfer.side,t,MDF_Z.warn)<mdfKlemm(MDF.warn+helfer.geist,0.1,0.85)){ gewarnt=true; e.retter=helfer.side; }
    const kraft=1/(1+Math.exp(-(MDF.basis+A.setzen-Z.halten)));
    if(wurf(A.side*4+Z.side,t,MDF_Z.stoss)>=kraft){
      // Der Gegner haelt dagegen. Steht der Angreifer selbst am Rand und ist muede, verliert er das Gleichgewicht.
      if(kzwDist(A,f)<=MDF.reich&&wurf(A.side,t,MDF_Z.selbst)<mdfKlemm(MDF.selbst*A.ermuedung,0.05,0.6)){
        e.ausgang="selbst"; const dmg=MDF.konter*Z.wucht; schade(Z,A,dmg); e.wucht=mdfRund(dmg); e.ax=Math.round(A.x); e.ay=Math.round(A.y); gestossen.set(A,{x:f.x,y:f.y});
      }else e.ausgang=gewarnt?"gewarnt":"gehalten";
    }else if(wurf(Z.side,t,MDF_Z.fang)<mdfKlemm(MDF.fangen*Z.position+(gewarnt?MDF.warnPlus:0),0,0.75)){
      e.ausgang=gewarnt?"gewarnt":"rand"; Z.st.ausgewichen++;
    }else{
      e.ausgang="drin"; const dmg=MDF.schaden*A.wucht; schade(A,Z,dmg); e.wucht=mdfRund(dmg); gestossen.set(Z,{x:f.x,y:f.y});
    }
    aus.push(e);
    return true;
  }
  // Vor dem Finisher: stellt sich der Partner oder Freund dazwischen?
  function mdfDeckt(Z,A,ctx){
    const h=mdfHelfer(Z,A,ctx.stehend,ctx.partnerVon,MDF.deckReich,ctx.soz);
    if(!h||ctx.wurf(h.side,ctx.t,MDF_Z.deck)>=mdfKlemm(MDF.deck+h.geist,0.1,0.85))return null;
    return h;
  }
  // BEUTE, erster Teil (vor den Schlaegen): faellt eine Kiste, und wer laeuft hin? Gibt die Holer; sie schlagen in diesem Takt nicht.
  function mdfBeuteWahl(F,ctx){
    const {t,wurf,stehend,ereignisse}=ctx;
    if(F.beute&&t>F.beute.bis){ ereignisse.push({typ:"beute-weg"}); F.beute=null; }
    if(!F.beute&&F.plan.length&&t>=F.plan[0]){
      F.plan.shift(); const o=F.ort(t); F.beute={x:o.x,y:o.y,bis:t+MDF.fenster};
      ereignisse.push({typ:"beute-da", x:o.x, y:o.y});
      return [];   // erst liegt sie da, im naechsten Takt wird gerannt
    }
    if(!F.beute)return [];
    return stehend.filter(k=>{
      const d=kzwDist(k,F.beute); if(d>MDF.lockt)return false;
      return wurf(k.side,t,MDF_Z.gier)<(k.angeschlagen?0.8:0.3+(k.stand<0.7*k.stand0?0.2:0));
    }).sort((a,b)=>kzwDist(a,F.beute)-kzwDist(b,F.beute)||a.side-b.side).slice(0,2);
  }
  // BEUTE, zweiter Teil (nach den Laufwegen): hinlaufen, greifen oder zerren.
  function mdfBeuteHolen(F,holer,ctx){
    const {t,wurf,schade,ereignisse}=ctx; if(!F.beute||!holer.length)return;
    const B=F.beute, da=[];
    holer.forEach((k,i)=>{
      const zx=B.x+(holer.length<2?0:(k.x<holer[1-i].x?-22:22)), dx=zx-k.x, dy=B.y-k.y, d=Math.hypot(dx,dy), f=d>KZW["mini-dm"].schritt?KZW["mini-dm"].schritt/d:1;
      k.x=Math.round((k.x+dx*f)*10)/10; k.y=Math.round((k.y+dy*f)*10)/10;
      if(kzwDist(k,B)<=MDF.nimmt)da.push(k); else ereignisse.push({typ:"beute-lauf", wer:k.side});
    });
    if(!da.length)return;
    let sieger=da[0];
    if(da.length>1){
      const [a,b]=da, p=1/(1+Math.exp(-((a.setzen+a.halten)-(b.setzen+b.halten))));
      sieger=wurf(a.side*4+b.side,t,MDF_Z.zerr)<p?a:b; const verlierer=sieger===a?b:a, dmg=MDF.zerren*sieger.wucht;
      schade(sieger,verlierer,dmg); ereignisse.push({typ:"zerren", wer:sieger.side, ziel:verlierer.side, wucht:mdfRund(dmg)});
    }
    const heil=Math.min(sieger.stand0-sieger.stand,MDF.heil*sieger.stand0);
    sieger.stand+=Math.max(0,heil); sieger.wert+=MDF.wert;
    ereignisse.push({typ:"beute-greift", wer:sieger.side, heil:Math.round(Math.max(0,heil))});
    F.beute=null;
  }
