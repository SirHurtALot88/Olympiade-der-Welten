  // ================== HOCKEY: VERLETZUNG ALS MOMENT (30.12.) ==================
  // Anschluss an den gemeinsamen Baustein aus 11-02 (`verletzungsPlan`, `verletzungsSatz`, `vmVorfall`, `momentVerletzt`). Regel
  // `verletzungsMoment`, Doku docs/regeln/verletzung-folgen.md. Ohne `p.vm.hockey` im Kader ist `hkVm` null und das Spiel Zeichen fuer
  // Zeichen wie vorher (kein rr(), keine Spielerfelder). Nicht im Penaltyschiessen.
  // Der Moment haengt am ersten sitzenden Bodycheck nach `ab` (Opfer oder Checker); kommt bis `ab`+HK_VM.fenster keiner, ein Unfall ohne
  // Fremdeinwirkung. Die Uhr steht fuer die Szene. Halbe Kraft: Teilwerte mal Faktor. Schwer: liegt, wird an die Bande gezogen, Team in
  // Unterzahl; faellt der Torwart, geht der beste verbliebene Feldspieler ins Tor.
  const HK_VM=Object.freeze({fenster:0.35, spaetestens:0.93, halt:2.2, nahM:2, sek:2});
  let hkVm=null;
  function hkVmNeu(){ hkVm=null; momentVerletzt.clear(); }
  // Nach dem Bau eines Spielers: Plan merken (WeakMap, kein Feld am Spieler).
  function hkVmSpieler(u,p,teilwerte){
    const plan=(feldspielDisc==="hockey"&&!HS)?verletzungsPlan(p,"hockey"):null; if(!plan)return;
    if(!hkVm)hkVm={je:new WeakMap(), offen:[], liste:[], szene:null, uhr:0};
    hkVm.je.set(u,{plan, keys:Object.keys(teilwerte), fertig:false, raus:false}); hkVm.offen.push(u);
  }
  const hkVmRaus=(u)=>!!(hkVm&&hkVm.je.get(u)&&hkVm.je.get(u).raus);
  const hkVmAnteil=()=>fsT/(spieldauerVon("hockey")||240);
  function hkVmSchwaechen(u,faktor){
    const m=(w)=>Math.max(1,Math.round(w*faktor));
    for(const k of hkVm.je.get(u).keys)if(typeof u[k]==="number")u[k]=m(u[k]);
    if(hkR){ const d=hkDef(u); if(typeof d.koerper==="number")d.koerper*=faktor; }
    if(HK_TW_EIG.has(u))HK_TW_EIG.set(u,HK_TW_EIG.get(u)*faktor);
    if(u.pusteMax>0)u.puste=Math.min(u.puste,u.pusteMax*faktor);
  }
  function hkVmAusscheiden(u){
    hkVm.je.get(u).raus=true;
    u.down=true; u.downBis=Infinity; vizSturzSetzen(u,true);
    if(u.torwart){
      const rest=FSTEAM[u.side].filter(v=>v!==u&&!hkVmRaus(v));
      const neu=rest.reduce((b,v)=>!b||(v.PARADE||0)>(b.PARADE||0)?v:b,null);
      if(neu){ u.torwart=false; u.imTor=false; neu.torwart=true; neu.imTor=true; }
    }
  }
  // Der Moment selbst. `von` = Gegner beim Check oder null (Unfall).
  function hkVmSetzen(u,von){
    const e=hkVm.je.get(u), M=hkDsMass(), raus=e.plan.faktor<=0;
    const abstand=von?Math.hypot((u.x-von.x)*M.mx,(u.y-von.y)*M.my):null;
    e.fertig=true;
    const art=von?"treffer":"unfall";
    hkVm.liste.push(vmVorfall(u.n,von?von.n:null,art,hkVm.liste.length+1,hkVmAnteil(),e.plan,von?abstand:null));
    hkVm.szene={u, von, raus, alter:0};
    if(u.hatBall){
      u.hatBall=false; fsLive.ball.traeger=null; u.frischerPassVon=null;
      fsLive.ball.frei=haltePuckImFeld({x:u.x+22,y:u.y+14,vonSeite:u.side});
    }
    if(raus)hkVmAusscheiden(u);
    else { u.down=true; u.downBis=fsT+0.4; vizSturzSetzen(u,true); hkVmSchwaechen(u,e.plan.faktor); }
    momentVerletzt.add(u.n);
    feed(u.side,verletzungsSatz(u.n,von?von.n:null,art,e.plan.name,raus),true,undefined,"verletzt",undefined,u.n);
    zuordneSlots(u.side,liegtZurueck(u.side)); zuordneDeckung(true);
  }
  // Steht fuer diesen Check ein Moment an? Liefert [Opfer, Gegner] oder null (rein, aendert nichts).
  function hkVmFaellig(checker,opfer){
    if(!hkVm||hkVm.szene)return null;
    const M=hkDsMass(); if(Math.hypot((checker.x-opfer.x)*M.mx,(checker.y-opfer.y)*M.my)>HK_VM.nahM)return null;
    for(const [u,von] of [[opfer,checker],[checker,opfer]]){
      const e=hkVm.je.get(u);
      if(e&&!e.fertig&&e.plan.ab>0&&hkVmAnteil()>=e.plan.ab)return [u,von];
    }
    return null;
  }
  // Schon angeschlagen ins Spiel (zweite Disziplin) und der Unfall, wenn kein Check kam. Laeuft je Takt in der laufenden Phase.
  function hkVmTakt(){
    if(!hkVm)return;
    for(const u of hkVm.offen){
      const e=hkVm.je.get(u); if(e.fertig)continue;
      if(e.plan.ab<=0){ e.fertig=true; momentVerletzt.add(u.n); if(e.plan.faktor<=0){ hkVmAusscheiden(u); zuordneSlots(u.side,liegtZurueck(u.side)); zuordneDeckung(true); } else hkVmSchwaechen(u,e.plan.faktor); continue; }
      const a=hkVmAnteil(), faellig=a>=Math.min(e.plan.ab+HK_VM.fenster,HK_VM.spaetestens);
      if(!hkVm.szene&&faellig&&((aufDemEis(u)&&!u.down)||a>=0.97))hkVmSetzen(u,null);
    }
  }
  const hkVmUhr=()=>hkVm&&feldspielDisc==="hockey"?hkVm.uhr:0;
  const hkVmHaelt=()=>!!(hkVm&&hkVm.szene);
  function hkVmHaltSchritt(dt){
    hkVm.szene.alter+=dt; hkVm.uhr+=dt;
    bewegeSpielerLive(dt);
    if(hkVm.szene.alter>=HK_VM.halt)hkVm.szene=null;
  }
  // Laufziel: wer in der Szene liegt, bleibt liegen; wer ausgeschieden ist, wird danach unten an die Bande gezogen.
  function hkVmZiel(u){
    if(!hkVm)return null;
    const z=hkVm.szene;
    if(z&&z.u===u)return {x:u.x,y:u.y};
    if(!hkVmRaus(u))return null;
    return {x:MID+(u.side===0?-1:1)*(150+(u.id%3)*34), y:RINK().u-10};
  }
  // Bild: die stehende Figur kippt um den Fuss (dieselbe Pose wie auf den anderen Disziplinen, `vmPoseAlter` in Zuschauersekunden); wer ausgeschieden
  // ist, bleibt liegen. true = gezeichnet, sonst zeichnet die Buehne wie gewohnt.
  function hkVmFigur(u,px,py,zeichnen){
    const z=hkVm&&hkVm.szene, hier=!!(z&&z.u===u), raus=hkVmRaus(u);
    if(!hier&&!raus)return false;
    const pose=raus?(hier&&z.alter*HK_VM.sek<VM_POSE.fall?vmPoseAlter(z.alter*HK_VM.sek):{winkel:VM_POSE.winkel,hoehe:1}):vmPoseAlter(Math.min(z.alter*HK_VM.sek,VM_POSE.ende-0.01));
    if(!pose)return false;
    const down=u.down, vs=u.vizSturz; u.down=false; if(vs)u.vizSturz=false;
    ctx.save(); ctx.translate(px,py); ctx.rotate((u.side===0?-1:1)*pose.winkel); ctx.scale(1,pose.hoehe); ctx.translate(-px,-py);
    hkIsoEigenerStock=true;
    try{ zeichnen(); } finally{ hkIsoEigenerStock=false; u.down=down; if(vs)u.vizSturz=vs; ctx.restore(); }
    return true;
  }
  // Fuer die Regie: waehrend der Szene nur das Opfer (und der Gegner) im Bild.
  function hkVmFokus(){
    const z=hkVm&&hkVm.szene; if(!z)return null;
    const p=[[z.u.x-70,z.u.y-60],[z.u.x+70,z.u.y+40]];
    if(z.von)p.push([z.von.x,z.von.y]);
    return p;
  }
  // Schild an der Figur: in der Szene gross "VERLETZT", danach bleibt beim Ausgeschiedenen "AUSGESCHIEDEN" stehen.
  function hkVmSchild(kr,q){
    if(!hkVm)return;
    for(const u of hkVm.offen){
      const szene=hkVm.szene&&hkVm.szene.u===u; if(!szene&&!hkVmRaus(u))continue;
      const p=q(u); if(!p)continue;
      const text=szene?"VERLETZT":"AUSGESCHIEDEN", gr=szene?20:13, y=p.py-(szene?68:52)*kr.fig;
      ctx.font="800 "+gr+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const br=ctx.measureText(text).width+14, tx=Math.max(br/2+4,Math.min(W-br/2-4,p.px));
      ctx.fillStyle="rgba(150,18,24,.95)"; ctx.fillRect(tx-br/2,y-gr*0.75,br,gr*1.5); ctx.strokeStyle="#fff"; ctx.lineWidth=1.6; ctx.strokeRect(tx-br/2,y-gr*0.75,br,gr*1.5);
      ctx.fillStyle="#fff"; ctx.fillText(text,tx,y+0.5);
    }
  }
  const hkVmNachlese=()=>hkVm?hkVm.liste.map(v=>({...v})):[];
