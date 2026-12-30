  // ================== HOCKEY: VERLETZUNG ALS MOMENT (30.12.) ==================
  // Anschluss an den gemeinsamen Baustein aus 11-02 (`verletzungsPlan`, `verletzungsSatz`, `vmVorfall`, `momentVerletzt`). Regel
  // `verletzungsMoment`, Doku docs/regeln/verletzung-folgen.md. Ohne `p.vm.hockey` im Kader ist `hkVm` null und das Spiel Zeichen fuer
  // Zeichen wie vorher (kein rr(), keine Spielerfelder). Nicht im Penaltyschiessen.
  // Der Moment haengt am ersten sitzenden Bodycheck nach `ab` (Opfer oder Checker); kommt bis `ab`+HK_VM.fenster keiner, ein Unfall ohne
  // Fremdeinwirkung. Die Uhr steht fuer die Szene. Halbe Kraft: Teilwerte mal Faktor. Schwer: liegt, wird an die Bande gezogen, Team in
  // Unterzahl; faellt der Torwart, geht der beste verbliebene Feldspieler ins Tor.
  const HK_VM=Object.freeze({fenster:0.35, spaetestens:0.93, halt:2.2, nahM:2, sek:2,
    kontakt:0.7, platzM:6.5, abstandM:1.4,
    gross:1.5});   // Bild: Sekunden bis zum Sturz (Check sichtbar), freier Kreis um das Opfer, Abstand zum Gegner; `gross` = Spielsekunden mit grossem Schild (~3 s Zuschauer)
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
    // Das grosse Band erst NACH der Szene, damit es den Verletzten nicht verdeckt (Ticker sofort).
    feed(u.side,verletzungsSatz(u.n,von?von.n:null,art,e.plan.name,raus),true,undefined,"verletzt",Math.round(HK_VM.halt*HK_VM.sek*1000),u.n);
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
      if(e.plan.ab<=0){ e.fertig=true; e.seit=fsT; momentVerletzt.add(u.n); if(e.plan.faktor<=0){ hkVmAusscheiden(u); zuordneSlots(u.side,liegtZurueck(u.side)); zuordneDeckung(true); } else hkVmSchwaechen(u,e.plan.faktor); continue; }
      const a=hkVmAnteil(), faellig=a>=Math.min(e.plan.ab+HK_VM.fenster,HK_VM.spaetestens);
      if(!hkVm.szene&&faellig&&((aufDemEis(u)&&!u.down)||a>=0.97))hkVmSetzen(u,null);
    }
  }
  const hkVmUhr=()=>hkVm&&feldspielDisc==="hockey"?hkVm.uhr:0;
  const hkVmHaelt=()=>!!(hkVm&&hkVm.szene);
  function hkVmHaltSchritt(dt){
    hkVm.szene.alter+=dt; hkVm.uhr+=dt;
    bewegeSpielerLive(dt);
    if(hkVm.szene.alter>=HK_VM.halt){ hkVm.je.get(hkVm.szene.u).seit=fsT; hkVm.szene=null; }
  }
  // Laufziel: wer in der Szene liegt, bleibt liegen; wer ausgeschieden ist, wird danach unten an die Bande gezogen.
  function hkVmZiel(u){
    if(!hkVm)return null;
    const z=hkVm.szene;
    if(z&&z.u===u)return {x:u.x,y:u.y};
    if(!hkVmRaus(u))return null;
    return {x:MID+(u.side===0?-1:1)*(150+(u.id%3)*34), y:RINK().u-10};
  }
  // Bild: erst der Kontakt (kontakt Sekunden stehen beide), dann kippt die Figur um den Fuss (`vmPoseAlter` in Zuschauersekunden) und steht wieder auf;
  // wer ausgeschieden ist, bleibt liegen. true = gezeichnet, sonst zeichnet die Buehne wie gewohnt.
  const hkVmAlter=()=>hkVm.szene.alter*HK_VM.sek-HK_VM.kontakt;
  function hkVmPose(u){
    const z=hkVm&&hkVm.szene, hier=!!(z&&z.u===u), raus=hkVmRaus(u);
    if(!hier&&!raus)return null;
    const liegen={winkel:VM_POSE.winkel,hoehe:1};
    if(!hier)return liegen;
    const a=hkVmAlter();
    if(a<0)return null;
    return raus&&a>=VM_POSE.fall?liegen:vmPoseAlter(Math.min(a,VM_POSE.ende-0.01));
  }
  function hkVmFigur(u,px,py,zeichnen){
    const pose=hkVmPose(u); if(!pose){
      const z=hkVm&&hkVm.szene; if(!z||z.u!==u)return false;
      const d=u.down, s=u.vizSturz; u.down=false; if(s)u.vizSturz=false;   // vor dem Sturz steht er noch
      try{ zeichnen(); } finally{ u.down=d; if(s)u.vizSturz=s; }
      return true;
    }
    const down=u.down, vs=u.vizSturz; u.down=false; if(vs)u.vizSturz=false;
    ctx.save(); ctx.translate(px,py); ctx.rotate((u.side===0?-1:1)*pose.winkel); ctx.scale(1,pose.hoehe); ctx.translate(-px,-py);
    hkIsoEigenerStock=true;
    try{ zeichnen(); } finally{ hkIsoEigenerStock=false; u.down=down; if(vs)u.vizSturz=vs; ctx.restore(); }
    return true;
  }
  // Bild-Ort waehrend der Szene (nur Zeichnung, die Rechnung bleibt): der Gegner faehrt in den Check und bleibt daneben, alle anderen ruecken weg.
  function hkVmStellung(u){
    const z=hkVm&&hkVm.szene; if(!z||z.u===u)return null;
    const M=hkDsMass(), o=z.u, dx=(u.x-o.x)*M.mx, dy=(u.y-o.y)*M.my, d=Math.hypot(dx,dy);
    let ziel, rx=d>0.01?dx/d:(u.side===0?-1:1), ry=d>0.01?dy/d:0;
    if(z.von===u){
      const q=Math.min(1,z.alter*HK_VM.sek/HK_VM.kontakt);
      ziel=HK_VM.abstandM*(q<1?2-1.35*q:Math.min(1,0.65+(z.alter*HK_VM.sek-HK_VM.kontakt)));
      rx=o.side===0?1:-1; ry=0;   // gegenueber der Fallrichtung (s. hkVmFigur), sonst faellt das Opfer in ihn hinein
    } else if(d<HK_VM.platzM)ziel=HK_VM.platzM;
    else return null;
    const k=RINK();
    return {x:Math.max(k.l+14,Math.min(k.r-14,o.x+rx*ziel/M.mx)), y:Math.max(k.o+14,Math.min(k.u-14,o.y+ry*ziel/M.my))};
  }
  const hkVmBlass=(u)=>{ const z=hkVm&&hkVm.szene; return !!(z&&z.u!==u&&z.von!==u); };
  // Nach dem Kontakt kein "BODYCHECK!" mehr ueber dem Schild.
  const hkVmWortWeg=()=>!!(hkVm&&hkVm.szene&&hkVmAlter()>0.5);
  // Fuer die Regie: waehrend der Szene nur das Opfer (und der Gegner) im Bild.
  function hkVmFokus(){
    const z=hkVm&&hkVm.szene; if(!z)return null;
    const p=[[z.u.x-70,z.u.y-60],[z.u.x+70,z.u.y+40]];
    if(z.von)p.push([z.von.x,z.von.y]);
    return p;
  }
  // Schild an der Figur: in der Szene "VERLETZT" direkt ueber ihr, kurz danach unter dem Namen "ANGESCHLAGEN" bzw. "AUSGESCHIEDEN", dann nur noch
  // ein kleines rotes Kreuz neben dem Namensschild (verdeckt keine Nachbarn).
  function hkVmSchild(kr,q){
    if(!hkVm)return;
    for(const u of hkVm.offen){
      const szene=hkVm.szene&&hkVm.szene.u===u, raus=hkVmRaus(u);
      if(!szene&&!raus&&!momentVerletzt.has(u.n))continue;
      if(szene&&hkVmAlter()<0)continue;
      const p=q(u); if(!p)continue;
      if(!szene&&fsT-hkVm.je.get(u).seit>=HK_VM.gross){
        const x=p.px+23, y=p.py+19*kr.fig;
        ctx.fillStyle="rgba(150,18,24,.95)"; ctx.fillRect(x-7,y-7,14,14); ctx.strokeStyle="#fff"; ctx.lineWidth=1.4; ctx.strokeRect(x-7,y-7,14,14);
        ctx.fillStyle="#fff"; ctx.fillRect(x-4.5,y-1.5,9,3); ctx.fillRect(x-1.5,y-4.5,3,9);
        continue;
      }
      const liegt=szene&&(hkVmPose(u)||{winkel:0}).winkel>0.6;
      const text=szene?"VERLETZT":raus?"AUSGESCHIEDEN":"ANGESCHLAGEN", gr=szene?20:13, y=p.py+(szene?-(liegt?50:74):36)*kr.fig;
      ctx.font="800 "+gr+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const br=ctx.measureText(text).width+14, tx=Math.max(br/2+4,Math.min(W-br/2-4,p.px));
      ctx.fillStyle="rgba(150,18,24,.95)"; ctx.fillRect(tx-br/2,y-gr*0.75,br,gr*1.5); ctx.strokeStyle="#fff"; ctx.lineWidth=1.6; ctx.strokeRect(tx-br/2,y-gr*0.75,br,gr*1.5);
      ctx.fillStyle="#fff"; ctx.fillText(text,tx,y+0.5);
    }
  }
  const hkVmNachlese=()=>hkVm?hkVm.liste.map(v=>({...v})):[];
