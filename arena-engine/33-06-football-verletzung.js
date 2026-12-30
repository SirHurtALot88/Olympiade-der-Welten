  // ================== FOOTBALL: VERLETZUNG ALS MOMENT (30.12.) ==================
  // Anschluss an den gemeinsamen Baustein aus 11-02 (`verletzungsPlan`, `verletzungsSatz`, `vmVorfall`, `momentVerletzt`), Muster Hockey (34-06).
  // Regel `verletzungsMoment`, Doku docs/regeln/verletzung-folgen.md. Ohne `p.vm.football` im Kader ist `fbVm` null und beide Formate (Spiel 33-02,
  // Goal Line 32-03) laufen Zeichen fuer Zeichen wie vorher (kein rr(), keine Spielerfelder).
  // SPIEL: der Moment haengt an einem Zweikampf nach `ab` (Lauf, Fang, Sack, Fumble: Traeger und Zupackender hoechstens 2 m auseinander), kommt bis
  // `ab`+fenster keiner, ein Unfall ohne Fremdeinwirkung am Ende eines Spielzugs. Die Uhr steht fuer die Szene, der Zug wird danach gebucht.
  // GOAL LINE: die Partie wird vorab gerechnet, der Moment entsteht dort beim Bau (Laeufer/Tackler oder Block-Paar), die Szene ist eine Pause im Zeitplan.
  // Halbe Kraft: Teilwerte mal Faktor. Schwer: scheidet aus (die Mannschaft spielt mit einem weniger) und steht danach an der Seitenlinie.
  const FB_VM=Object.freeze({fenster:0.3, spaetestens:0.9, halt:3.4, kontakt:0.7, gross:4, nahM:2, abstandM:1.3, platzM:5});
  let fbVm=null;
  function fbVmNeu(){ if(fbVm)momentVerletzt.clear(); fbVm=null; }
  function fbVmSpieler(u,p,teilwerte){
    const plan=feldspielDisc==="football"?verletzungsPlan(p,"football"):null; if(!plan)return;
    if(!fbVm){ momentVerletzt.clear(); fbVm={je:new WeakMap(), offen:[], liste:[], szene:null, uhr:0}; }
    fbVm.je.set(u,{plan, keys:Object.keys(teilwerte), fertig:false, raus:false, seit:0}); fbVm.offen.push(u);
  }
  const fbVmRaus=(u)=>!!(fbVm&&fbVm.je.get(u)&&fbVm.je.get(u).raus);
  // Wer noch mitspielt. Ohne Ausfall dieselbe Liste (gleiche Referenz), damit die Lotterien unveraendert ziehen.
  const fbVmTeam=(side)=>fbVm&&FSTEAM[side].some(fbVmRaus)?FSTEAM[side].filter(u=>!fbVmRaus(u)):FSTEAM[side];
  const fbVmAnteil=()=>fsT/(spieldauerVon("football")||280);
  function fbVmSchwaechen(u,faktor){
    const m=(w)=>Math.max(1,Math.round(w*faktor));
    for(const k of fbVm.je.get(u).keys)if(typeof u[k]==="number")u[k]=m(u[k]);
    const g=GF_SKILL.get(u); if(g)GF_SKILL.set(u,Object.fromEntries(Object.entries(g).map(([k,v])=>[k,v*faktor])));
  }
  // Der Moment selbst (ohne Bild). `von` = Verursacher oder null (Unfall).
  function fbVmVerletze(u,von,anteil,abstandM){
    const e=fbVm.je.get(u), art=von?"treffer":"unfall";
    e.fertig=true; if(e.plan.faktor<=0)e.raus=true; else fbVmSchwaechen(u,e.plan.faktor);
    return {u, von:von||null, art, raus:e.raus, name:e.plan.name, vorfall:vmVorfall(u.n,von?von.n:null,art,fbVm.liste.length+1,anteil,e.plan,von?abstandM:null)};
  }
  function fbVmMelden(z){
    fbVm.liste.push(z.vorfall); momentVerletzt.add(z.u.n);
    // Das grosse Band erst NACH der Szene, damit es den Verletzten nicht verdeckt (Ticker sofort).
    feed(z.u.side,verletzungsSatz(z.u.n,z.von?z.von.n:null,z.art,z.name,z.raus),true,undefined,"verletzt",Math.round(FB_VM.halt*1000),z.u.n);
  }
  // Platz an der Seitenlinie (vorn), je Seite auf der eigenen Haelfte.
  const fbVmAbseits=(u)=>GF?{x:GF_XG()-GF_YPX()*(2+(u.id%3)), y:H*0.86}:{x:MID+(u.side===0?-1:1)*(150+(u.id%3)*34), y:FIELD().u-8};
  // Meter je Leinwandpunkt im jeweiligen Format.
  const fbVmMass=()=>GF?{mx:0.9144/GF_YPX(), my:0.9144/GFI_QUER}:fbDsMass();

  // ---- Format SPIEL ----------------------------------------------------------------------------------------------------------------------
  // Schon angeschlagen ins Spiel (zweite Disziplin): vor dem ersten Snap wirksam.
  function fbVmTakt(){
    if(!fbVm||GF)return;
    for(const u of fbVm.offen){
      const e=fbVm.je.get(u); if(e.fertig||e.plan.ab>0)continue;
      fbVmVerletze(u,null,0,null); momentVerletzt.add(u.n); e.seit=-99;
      if(e.raus){ const p=fbVmAbseits(u); u.x=p.x; u.y=p.y; }
    }
  }
  // Nach dem Zug, vor der Buchung: steht ein Moment an? true = Szene beginnt, die Uhr steht.
  function fbVmNachZug(s){
    if(!fbVm||fbVm.szene)return false;
    const a=fbVmAnteil(), e0=s.ergebnis;
    const kampf=e0&&s.spielTyp!=="fg"&&s.spielTyp!=="punt"&&(e0.typ==="lauf"||e0.typ==="komplett"||e0.typ==="sack"||e0.typ==="fumble");
    const traeger=kampf?(e0.typ==="komplett"?e0.receiver:e0.spieler):null, greifer=kampf?e0.verteidiger:null;
    const M=fbDsMass(), abstand=traeger&&greifer?Math.hypot((traeger.x-greifer.x)*M.mx,(traeger.y-greifer.y)*M.my):null;
    let wahl=null;
    for(const u of fbVm.offen){
      const e=fbVm.je.get(u); if(e.fertig||a<e.plan.ab)continue;
      if(abstand!=null&&abstand<=FB_VM.nahM&&(u===traeger||u===greifer)){ wahl=[u,u===traeger?greifer:traeger,abstand]; break; }
      if(!wahl&&a>=Math.min(e.plan.ab+FB_VM.fenster,FB_VM.spaetestens))wahl=[u,null,null];
    }
    if(!wahl)return false;
    const z=fbVmVerletze(wahl[0],wahl[1],a,wahl[2]); z.alter=0; fbVm.szene=z; fbVmMelden(z);
    return true;
  }
  const fbVmHaelt=()=>!!(fbVm&&fbVm.szene&&!GF);
  const fbVmUhr=()=>fbVm&&!GF?fbVm.uhr:0;
  function fbVmHaltSchritt(dt){
    fbVm.szene.alter+=dt; fbVm.uhr+=dt;
    bewegeSpielerLive(dt); bewegeSchiri(dt);
    const z=fbVm.szene;
    if(z.alter<FB_VM.halt)return;
    fbVm.je.get(z.u).seit=fsT; fbVm.szene=null;
    if(z.raus){ const p=fbVmAbseits(z.u); z.u.x=p.x; z.u.y=p.y; z.u.vx=0; z.u.vy=0; z.u.hatBall=false; }
  }

  // ---- Bild (beide Formate) ----------------------------------------------------------------------------------------------------------------
  // Die laufende Szene: im Spiel aus der angehaltenen Uhr, im Goal-Line-Stand aus der Pause nach dem Versuch.
  function fbVmSzene(){
    if(!fbVm)return null;
    if(!GF)return fbVm.szene;
    for(const v of GF.ereignisse){
      const z=v.vm; if(z&&fsT>=v.tEnde&&fsT<v.tEnde+FB_VM.halt)return Object.assign(z,{alter:fsT-v.tEnde});
    }
    return null;
  }
  const fbVmAlter=(z)=>z.alter-FB_VM.kontakt;
  // Kipp-Grad der liegenden Figur 0..1 (Zuschauersekunden seit dem Kontakt).
  function fbVmKipp(z){
    const a=fbVmAlter(z); if(a<0)return 0;
    if(a<0.45)return a/0.45;
    const auf=FB_VM.halt-FB_VM.kontakt-0.6;
    return z.raus||a<auf?1:Math.max(0,1-(a-auf)/0.45);
  }
  // Fuer die Iso-Pose: undefined = nichts Besonderes, sonst Pose (auch null = stehen).
  function fbVmPose(u){
    if(!fbVm)return undefined;
    const z=fbVmSzene();
    if(z){
      if(u===z.u){ const k=fbVmKipp(z); return k>0?{sturz:true,kipp:k}:null; }
      if(u===z.von&&fbVmAlter(z)<0.35)return {angriff:z.u};
      return null;
    }
    return fbVmRaus(u)&&(!GF||fsT>=(fbVm.je.get(u).seit||0))?{sturz:true,kipp:1}:undefined;
  }
  // Bild-Ort waehrend der Szene (nur Zeichnung): der Verursacher steht direkt daneben, alle anderen ruecken weg.
  function fbVmStellung(u){
    const z=fbVmSzene(); if(!z||z.u===u)return null;
    const M=fbVmMass(), o=z.u, dx=(u.x-o.x)*M.mx, dy=(u.y-o.y)*M.my, d=Math.hypot(dx,dy), F=GF?null:FIELD();
    let ziel, rx=d>0.01?dx/d:(u.side===0?-1:1), ry=d>0.01?dy/d:0;
    if(z.von===u){
      const q=Math.min(1,z.alter/FB_VM.kontakt);
      ziel=FB_VM.abstandM*(1.6-0.6*q); rx=o.side===0?1:-1; ry=0;
    } else if(d<FB_VM.platzM)ziel=FB_VM.platzM;
    else return null;
    const x=o.x+rx*ziel/M.mx, y=o.y+ry*ziel/M.my;
    return F?{x:Math.max(F.l+14,Math.min(F.r-14,x)), y:Math.max(F.o+14,Math.min(F.u-10,y))}:{x,y};
  }
  const fbVmBlass=(u)=>{ const z=fbVmSzene(); return !!(z&&z.u!==u&&z.von!==u); };
  function fbVmFokus(){
    const z=fbVmSzene(); if(!z)return null;
    const p=[[z.u.x-60,z.u.y-50],[z.u.x+60,z.u.y+35]];
    if(z.von){ const o=fbVmStellung(z.von)||z.von; p.push([o.x,o.y]); }
    return p;
  }
  // Schild an der Figur: in der Szene "VERLETZT", kurz danach "ANGESCHLAGEN" bzw. "AUSGESCHIEDEN", dann nur noch ein kleines rotes Kreuz.
  function fbVmSchild(kr,punkte){
    if(!fbVm)return;
    const z=fbVmSzene();
    for(const u of fbVm.offen){
      const szene=!!(z&&z.u===u), e=fbVm.je.get(u);
      if(!szene&&!momentVerletzt.has(u.n))continue;
      if(szene&&fbVmAlter(z)<0)continue;
      const p=punkte.find(q=>q.u===u); if(!p)continue;
      if(!szene&&fsT-e.seit>=FB_VM.gross){
        const x=p.px+23, y=p.py+19*kr.fig;
        ctx.fillStyle="rgba(150,18,24,.95)"; ctx.fillRect(x-7,y-7,14,14); ctx.strokeStyle="#fff"; ctx.lineWidth=1.4; ctx.strokeRect(x-7,y-7,14,14);
        ctx.fillStyle="#fff"; ctx.fillRect(x-4.5,y-1.5,9,3); ctx.fillRect(x-1.5,y-4.5,3,9);
        continue;
      }
      const liegt=szene&&fbVmKipp(z)>0.6;
      const text=szene?"VERLETZT":e.raus?"AUSGESCHIEDEN":"ANGESCHLAGEN", gr=szene?22:13, y=p.py+(szene?-(liegt?70:94):40)*kr.fig;
      ctx.font="800 "+gr+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const br=ctx.measureText(text).width+14, tx=Math.max(br/2+4,Math.min(W-br/2-4,p.px));
      ctx.fillStyle="rgba(150,18,24,.95)"; ctx.fillRect(tx-br/2,y-gr*0.75,br,gr*1.5); ctx.strokeStyle="#fff"; ctx.lineWidth=1.6; ctx.strokeRect(tx-br/2,y-gr*0.75,br,gr*1.5);
      ctx.fillStyle="#fff"; ctx.fillText(text,tx,y+0.5);
      if(!szene||!z.name)continue;
      // Darunter die Diagnose (im Zusammenschnitt verschluckt der naechste Zug das Band aus dem Ticker).
      ctx.font="700 16px 'Barlow Condensed',sans-serif";
      const bn=ctx.measureText(z.name).width+12, yn=y+gr*0.75+11;
      ctx.fillStyle="rgba(8,11,17,.9)"; ctx.fillRect(tx-bn/2,yn-10,bn,20); ctx.fillStyle="#fff"; ctx.fillText(z.name,tx,yn+0.5);
    }
  }
  const fbVmNachlese=()=>fbVm?fbVm.liste.map(v=>({...v})):[];
