  // <hash-aus> CLIMBING KURZFASSUNG ABSPIELEN (26.12., docs/design/climbing-kurzfassung-26-12.md): zeigt vom gerechneten Canyon nur die Szenen des Drehbuchs
  // (65-06), dazwischen Blende und stumm gerechnete Ticks, dazu Kamera (R10), Stand-Tafel (R9), Gespraech (70-03) und Zeitleiste. REINE ANZEIGE:
  // jeder Tick wird gerechnet wie sonst (anzeigeSechzigstel), kein rr(), kein Feld an Laeufern. EINE Uhr (kfaUhr) fuer Wanduhr (loop) und Sonde (kurzfassungBild).
  // Ohne kfMitschnitt/kfDrehbuch laeuft einfach das ganze Spiel. Rueckweg: localStorage olyKurzfassung="0".
  // EIN ABSPIELER FUER ALLE DISZIPLINEN (27.12.): Uhr, Schnitte, Blende, Gespraech, Zeitleiste und Bedienung stehen hier; was je Disziplin
  // verschieden ist (Mitschnitt, Drehbuch, Uhr, Proben, Kamera, Tafel), liefert ein ADAPTER (kfaAdapter): Climbing unten, I Spy in 46-17.
  const KFA_BLENDE=0.25, KFA_TAFEL=3, KFA_REAKTION=2, KFA_NACH_MAX=3.4, KFA_ZMAX=1.55;
  let kfaModus=null;          // "kurz" | "ganz", null = noch nicht gelesen
  let kfa=null;               // Zustand des laufenden Spiels (null = noch nicht entschieden)
  let kfaLetzte=null;         // Stand des letzten Kurzfassungs-Spiels fuer die Sonde
  let kfaDom=null;

  function kfaModusLesen(){
    if(kfaModus===null){ let aus=false; try{ aus=localStorage.getItem("olyKurzfassung")==="0"; }catch(e){} kfaModus=aus?"ganz":"kurz"; }
    return kfaModus;
  }
  // ADAPTER je Disziplin (Funktionen, keine Konstanten: so ist die Reihenfolge der Module egal)
  function kfaAdapter(){
    if(disc==="climbing")return kfaClimbing();
    if(disc==="i-spy"&&typeof kfiAdapter==="function")return kfiAdapter();
    return null;
  }
  function kfaDaFuerDisziplin(){ const A=kfaAdapter(); return !!A&&A.da(); }
  function kfaClimbing(){
    return {
      disc:"climbing",
      da:()=>!!bahnCanyonAktiv&&climbingIsoAktiv()&&typeof kfMitschnitt==="function"&&typeof kfDrehbuch==="function",
      mitschnitt:(saat)=>kfMitschnitt(saat), drehbuch:(m)=>kfDrehbuch(m),
      gespraech:(d,m,w)=>typeof kfGespraech==="function"?kfGespraech(d,m,w):null,
      zeit:()=>rennT,
      tick:()=>updateHudBahn(), nachTick:()=>{ updateHudBahn(); return 0; }, nachMax:KFA_NACH_MAX, haeltEndstand:false,
      probe:(q)=>{ const st=bahnTeamstand().seiten; return q.seiten.some((v,i)=>Math.abs(v-st[i])>0.01)?"Spielstand bei "+q.t+" s weicht ab":null; },
      abweichung:()=>kfaAbweichungCanyon(), aufraeumen:()=>kfaAufraeumenCanyon(),
      frei:()=>{ if(typeof ciSt!=="undefined")ciSt.frei=null; },
      tafelHtml:(sz)=>kfaTafelHtml(sz), bilder:()=>ciBilderFertig()
    };
  }
  const kfaLaeuft=()=>!!(kfa&&kfa.an);

  // Einmal je Spiel, vor dem ersten Tick: Mitschnitt und Drehbuch rechnen. `sonde` = Aufnahme ueber kurzfassungBild (sondenAktiv ist dort gewollt).
  function kfaEntscheiden(sonde){
    if(kfa)return kfa.an;
    if(!kfaDaFuerDisziplin()||done||ticksSeitReset!==0||schnelldurchAktiv||stumm||(sondenAktiv&&!sonde))return false;
    const A=kfaAdapter();
    kfa={an:false, abgebrochen:false, ad:A, disc:A.disc};
    if(kfaModusLesen()!=="kurz")return false;
    try{
      const t0=performance.now();
      const mit=A.mitschnitt(), dreh=mit&&A.drehbuch(mit);
      if(!dreh||!Array.isArray(dreh.szenen)||!dreh.szenen.length)return false;
      let gespraech=[];
      try{
        const meta=(echterKader&&echterKader.meta)||{}, je=(meta.jeDisziplin&&meta.jeDisziplin[A.disc])||meta;
        const g=A.gespraech(dreh,mit,{fakten:je.weltfakten||[], siegPunkte:je.siegPunkte, teams:[0,1].map(s=>(VEREIN[s]&&VEREIN[s].name)||"")});
        gespraech=(g&&g.zeilen)||[]; }catch(e){ console.warn("Kurzfassung: Gespraech nicht gebaut: "+(e&&e.message||e)); }
      const ms=performance.now()-t0;
      const szenen=dreh.szenen.slice().sort((a,b)=>a.von-b.von);
      Object.assign(kfa,{an:true, mit, dreh, szenen, gespraech, mitschnittMs:Math.round(ms), idx:0, phase:"szene", t:0, alpha:0, nach:0, schnitte:0, uebersprungen:0, geschnitten:false, begonnen:0,
        probe:0, abweichung:null, ende:Math.max(szenen[szenen.length-1].bis, +((mit&&mit.ende)||0))});
      kfaLetzte=kfa;
      // Die erste Szene beginnt nicht beim Anpfiff: gleich hinter schwarzem Bild vorrechnen
      if(szenen[0].von>0.05){ kfa.phase="spulen"; kfa.alpha=1; kfa.ziel=0; } else kfa.begonnen=1;
      kfaDomBauen();
      return true;
    }catch(e){
      console.warn("Kurzfassung abgeschaltet: "+(e&&e.message||e)); kfa={an:false, abgebrochen:true}; return false;
    }
  }
  function kfaUebernimmt(){
    if(kfa)return kfa.an;
    const an=kfaEntscheiden(false);
    if(an)last=0;   // die Rechenzeit des Mitschnitts zaehlt nicht als Spielzeit
    return an;
  }

  const kfaSzene=()=>kfa.szenen[kfa.idx];
  // Zuschauersekunden seit Szenenbeginn (nach dem Spielende laeuft die Uhr fuer das letzte Gespraech weiter)
  const kfaZeit=()=>kfa.ad.zeit();
  const kfaRel=()=>Math.max(0,(kfaZeit()-kfaSzene().von)*zeitFaktor())+kfa.nach;

  function kfaEin(){
    anzeigeSechzigstel(zeitFaktor());
    stepFloats();
    kfa.ad.tick();
    // Sicherung 1.4: an jeder Probe des Mitschnitts muss der Spielstand passen
    const P=kfa.mit&&kfa.mit.proben, jetzt=kfaZeit();
    while(P&&kfa.probe<P.length&&jetzt>=P[kfa.probe].t-0.002){
      const q=P[kfa.probe++];
      if(Math.abs(jetzt-q.t)<=0.002&&!kfa.abweichung){ const f=kfa.ad.probe(q); if(f)kfa.abweichung=f; }
    }
  }
  // Sicherung 1.4: das sichtbare Spiel muss Ereignis fuer Ereignis (und Probe fuer Probe im Stand, s. kfaEin) dem Mitschnitt gleichen. null = passt.
  function kfaAbweichung(){ return kfa.abweichung||kfa.ad.abweichung(); }
  function kfaAbweichungCanyon(){
    const soll=kfa.mit&&kfa.mit.ereignisse;
    if(!Array.isArray(soll)||!CANYON)return null;
    const ist=CANYON.ereignisse, gleich=(a,b)=>!!b&&a.typ===b.typ&&a.id===b.id&&Math.abs(a.t-b.t)<=0.002;
    for(let i=0;i<ist.length;i++)if(!gleich(ist[i],soll[i]))return "Ereignis "+i+" weicht ab";
    const naechste=soll[ist.length];
    return naechste&&naechste.t<rennT-0.05?"Ereignis "+ist.length+" fehlt":null;
  }
  function kfaAbbrechen(grund){
    console.warn("Kurzfassung abgeschaltet, ganzes Spiel laeuft weiter: "+grund);
    kfa.abgebrochen=true; kfaEnde();
  }
  function kfaEnde(){
    if(kfa)kfa.an=false;
    kfaDomWeg();
    if(kfa&&kfa.ad)kfa.ad.frei();
  }
  // Solange die Kurzfassung laeuft, wartet der Endstand-Bildschirm (70-01): das letzte Bild soll zu Ende gezeigt werden.
  function kfaHaeltEndstand(){ try{ return !!(kfa&&kfa.an&&kfa.ad&&kfa.ad.haeltEndstand); }catch(e){ return false; } }
  // Nach dem Schnitt: nichts aus der Luecke darf stehenbleiben, und die Kamera springt hart.
  function kfaAufraeumen(){ kfa.ad.aufraeumen(); }
  function kfaAufraeumenCanyon(){
    floats.length=0; EFFEKTE=[];
    calloutAus(); hudEinblenderWeg();
    viVorher.clear();
    ciSt.kam=null; ciSt.letzteUz=null; ciSt.rufe=[]; ciSt.wellen=[]; ciSt.staub=[]; ciSt.frei=null;
    ciSt.gelesen=CANYON.ereignisse.length;
    if(ciSt.versatz)ciSt.versatz.clear();
  }
  // Ausgelassene Ticks stumm rechnen (wie schnellDurch). budgetMs = Haeppchen je Bild (Sonde: alles in einem).
  function kfaSpulen(budgetMs){
    const ziel=kfa.ziel==null?Infinity:kfa.szenen[kfa.ziel].von, bis=wandMs()+budgetMs, von=kfaZeit(), vor=schnelldurchAktiv;
    let n=0;
    schnelldurchAktiv=true;
    try{ while(!done&&kfaZeit()+1e-9<ziel&&n<600000){ kfaEin(); n++; if(!(n&31)&&wandMs()>=bis)break; } }
    finally{ schnelldurchAktiv=vor; }
    kfa.uebersprungen+=kfaZeit()-von;
    if(!done&&kfaZeit()+1e-9<ziel)return false;
    return true;
  }
  function kfaSchnittBeginnen(zielIdx){
    kfa.phase="zu"; kfa.t=0; kfa.ziel=zielIdx; acc=0;
  }
  // DIE UHR. dtWand = Sekunden fuer Blenden, dtSpiel = Zuschauersekunden des Spiels (Tempo eingerechnet). Liefert die Zahl gerechneter Sechzigstel.
  function kfaUhr(dtWand,dtSpiel,budgetMs){
    let ticks=0;
    if(!kfaLaeuft())return ticks;
    if(done){
      if(kfa.phase!=="nach"){ kfa.phase="nach"; kfa.alpha=0; }
      kfa.nach+=dtSpiel; ticks+=kfa.ad.nachTick(dtSpiel); kfaNachPruefen(); return ticks;
    }
    if(kfa.phase==="szene"){
      acc+=dtSpiel;
      while(acc>=1/60&&!done){
        kfaEin(); acc-=1/60; ticks++;
        const sz=kfaSzene();
        if(!done&&kfaZeit()+1e-9>=sz.bis){
          const naechste=kfa.szenen[kfa.idx+1];
          if(naechste){
            if(naechste.von>kfaZeit()+0.05){ const f=kfaAbweichung(); if(f){ kfaAbbrechen(f); return ticks; } kfaSchnittBeginnen(kfa.idx+1); break; }
            if(kfaZeit()+1e-9>=naechste.von){ kfa.idx++; kfa.begonnen=kfa.idx+1; }
          } else if((kfa.ende-kfaZeit())*zeitFaktor()>1.5){ kfaSchnittBeginnen(null); break; }
        }
      }
    } else if(kfa.phase==="zu"){
      kfa.t+=dtWand; kfa.alpha=Math.min(1,kfa.t/KFA_BLENDE);
      if(kfa.t>=KFA_BLENDE-1e-9)kfa.phase="spulen";
    } else if(kfa.phase==="spulen"){
      kfa.alpha=1;
      if(kfaSpulen(budgetMs)){
        { const f=kfaAbweichung(); if(f){ kfaAbbrechen(f); return ticks; } }
        kfaAufraeumen();
        if(kfa.ziel!=null){ kfa.idx=kfa.ziel; kfa.begonnen=kfa.idx+1; }
        kfa.geschnitten=true; kfa.schnitte++; kfa.phase="auf"; kfa.t=0; acc=0; last=0;
      }
    } else if(kfa.phase==="auf"){
      kfa.t+=dtWand; kfa.alpha=Math.max(0,1-kfa.t/KFA_BLENDE);
      if(kfa.t>=KFA_BLENDE-1e-9){ kfa.phase="szene"; kfa.alpha=0; }
    }
    return ticks;
  }
  // Nach der Glocke: das letzte Gespraech zu Ende, dann alles wieder wie sonst (spaetestens wenn der Endstand steht).
  function kfaNachPruefen(){
    const es=document.getElementById("endstand");
    const nr=kfaSzene().nr, rest=kfa.gespraech.some(z=>z.szene===nr&&z.rel+z.dauer>kfaRel());
    const max=kfa.ad.nachMax;
    if((es&&!es.hidden)||(!rest&&kfa.nach>=Math.min(max,kfa.ad.nachMin||0))||kfa.nach>max)kfaEnde();
  }
  // Jedes Bild (auch pausiert, auch ohne laufende Uhr): Quick-Sim und Disziplinwechsel beenden die Kurzfassung, sonst das DOM nachfuehren.
  function kfaJeBild(){
    if(!kfaLaeuft())return;
    if(schnelldurchVersprechen||disc!==kfa.disc){ kfaEnde(); return; }
    if(done){ const es=document.getElementById("endstand"); if(es&&!es.hidden){ kfaEnde(); return; } }
    kfaDomZeichnen();
  }
  function kfaReset(){ kfaDomWeg(); kfa=null; }

  // ---------------- Kamera (R10) ----------------
  // Kurzfassung laeuft: Routen-Inset, VORN-Zeile und Spielerspalten sind weg
  const kfaBildAn=()=>kfaLaeuft();
  function kfaKletterer(wer){
    const id=wer&&typeof wer==="object"?wer.id:wer;   // Drehbuch: akteur/ziel = {id,n,seite}, beteiligt/reaktionAuf = ids
    if(id==null||!CANYON)return null;
    return CANYON.K.get(id)||[...CANYON.K.values()].find(K=>K.u.n===id)||null;
  }
  function kfaKamZiel(){
    if(!kfaLaeuft()||!CANYON)return null;
    const sz=kfaSzene(), rel=kfaRel(), F=ciFrei();
    const liste=(ids)=>[...new Set(ids.map(kfaKletterer).filter(Boolean))];
    let kern=liste([sz.akteur,sz.ziel]);
    if(!kern.length)kern=liste(sz.beteiligt||[]);
    // Steht das Ziel weit weg (Finale: die andere Hauptfigur haengt noch unten), bleibt die Kamera beim Akteur statt beide winzig zu zeigen
    let allein=false;
    let alle=liste([sz.akteur,sz.ziel].concat(sz.beteiligt||[]));
    // Finale: 4 s nach der Glocke zur unterlegenen Hauptfigur und dort bleiben (waehrenddessen wird die Wette eingeloest)
    const ab=sz.art==="finale"?sz.aktionRel+4:sz.reaktionRel, dauer=sz.art==="finale"?99:KFA_REAKTION;
    const reagiert=sz.reaktionAuf!=null&&ab!=null&&rel>=ab&&rel<ab+dauer&&kfaKletterer(sz.reaktionAuf);
    if(reagiert){ kern=alle=[kfaKletterer(sz.reaktionAuf)]; }
    if(!alle.length)return null;
    const ereignis=sz.ereignis&&(sz.ereignis.typ||sz.ereignis), faellt=(ereignis==="sturz"||ereignis==="rutsch")&&rel<(sz.reaktionRel||99);
    const rahmen=(ks)=>{
      const pts=[];
      for(const K of ks){ const q=ciOrtVon(K); pts.push([q[0],q[1]-CI.FIG*1.25],[q[0],q[1]+(faellt?110:14)]); }
      return pts;
    };
    const zMin=ciTotaleZiel().z;
    let pts=rahmen(kern), z=ciRahmenUm(pts,zMin,KFA_ZMAX,220,50);
    if(kern.length===2&&sz.art!=="vorstellung"&&!(ereignis&&sz.ereignis.m>=0)){
      const pa=rahmen([kern[0]]), za=ciRahmenUm(pa,zMin,KFA_ZMAX,220,50);
      if(z.z<za.z*0.6){ pts=pa; z=za; kern=[kern[0]]; allein=true; }
    }
    // die uebrigen Beteiligten nur dazunehmen, wenn die Figuren dabei kaum kleiner werden
    if(!allein&&alle.length>kern.length){ const mehr=rahmen(alle), zm=ciRahmenUm(mehr,zMin,KFA_ZMAX,220,50); if(zm.z>=z.z*0.8){ pts=mehr; z=zm; } }
    // moeglichst wenig Himmel: Oberkante der Sicht hoechstens knapp ueber der Felskante, solange alle im Bild bleiben
    const halb=(F.b-F.t)/(2*z.z), oben=Math.min(...pts.map(p=>p[1]));
    z.y=Math.min(Math.max(z.y,z.x*CI.K-40+halb),oben-8+halb);
    // Wer oben in der vorderen Reihe steht, traegt sein Schild unter den Fuessen: so weit nach oben ruecken, dass es ueber dem Gespraech bleibt
    const mx=(F.l+F.r)/2, my=(F.t+F.b)/2;
    let zuTief=0;
    for(const K of CANYON.K.values())if(K.zustand==="ziel"){
      const w=ciZielWeg(K), x=mx+(w.x-z.x)*z.z; if(w.q<1||w.pl.reihe||x<F.l||x>F.r)continue;
      zuTief=Math.max(zuTief,my+(w.y-z.y)*z.z+34-F.b);
    }
    if(zuTief>0)z.y+=Math.min(zuTief,Math.max(0,my+(oben-z.y)*z.z-F.schild-18))/z.z;
    if(kfaTafelSoll(sz,rel))kfaTafelAusweichen(z,F,pts);
    return z;
  }
  const kfaTafelSoll=(sz,rel)=>!!(kfa.geschnitten&&sz.tafel&&rel<KFA_TAFEL);
  // Solange die Stand-Tafel steht, haengt auch keine unbeteiligte Figur darunter: die Kamera rueckt die Welt so weit nach unten (sonst nach rechts),
  // wie es der Spielraum der Beteiligten (pts) zulaesst. Feld der Tafel: links neben der Anzeigetafel, bis zu ihrer Unterkante.
  function kfaTafelAusweichen(z,F,pts){
    const cb=cv.getBoundingClientRect(), sb=document.querySelector(".oly-hud-erlebnis .hud.sb"), r=sb&&sb.getBoundingClientRect();
    if(!cb.width||!r||!r.width)return;
    const k=W/cb.width, rechts=(r.left-cb.left)*k, unten=(r.bottom-cb.top)*k+4, mx=(F.l+F.r)/2, my=(F.t+F.b)/2;
    const unterTafel=()=>{
      let kopf=Infinity, links=Infinity;
      for(const K of CANYON.K.values()){
        const q=ciOrtVon(K), x=mx+(q[0]-z.x)*z.z, fuss=my+(q[1]-z.y)*z.z, oben=my+(q[1]-CI.FIG*1.3-z.y)*z.z, halb=CI.FIG*.4*z.z;
        if(x+halb>0&&x-halb<rechts&&fuss>0&&oben<unten){ kopf=Math.min(kopf,oben); links=Math.min(links,x-halb); }
      }
      return {kopf,links};
    };
    for(let i=0;i<4;i++){
      const u=unterTafel(); if(u.kopf===Infinity)return;
      const tief=Math.max(...pts.map(p=>my+(p[1]-z.y)*z.z)), dy=Math.min(unten-u.kopf,Math.max(0,F.b-tief));
      if(dy>0.5){ z.y-=dy/z.z; continue; }
      const breit=Math.max(...pts.map(p=>mx+(p[0]-z.x)*z.z)), dx=Math.min(rechts-u.links,Math.max(0,F.r-30-breit));
      if(dx<=0.5)return;
      z.x-=dx/z.z;
    }
  }

  // ---------------- Bild: Blende, Stand-Tafel, Gespraech, Zeitleiste (DOM ueber der Leinwand) ----------------
  const KFA_STIMMEN={gorrak:{name:"Gorrak Schädelspalter",bild:"/portraits/kommentatoren/gorrak-schaedelspalter.png"},vex:{name:"Vex Nightshade",bild:"/portraits/kommentatoren/vex-nightshade.png"}};
  function kfaStil(){
    if(document.getElementById("kfa-stil"))return;
    const s=document.createElement("style"); s.id="kfa-stil";
    s.textContent=[
      ".kfa-an .oly-hud-erlebnis .hud.kol,.kfa-an .oly-hud-erlebnis .hud.rating,.kfa-an .oly-hud-erlebnis .hud.einb{display:none!important}",
      // I Spy: in der Kurzfassung bleibt nur der Stand oben, Regeltext und Balken weg; Zug-Anzeige und Zugtabelle auch
      ".kfa-an #ispyZugUhr,.kfa-an #ispySplit{display:none!important}",
      ".kfa-an.kfa-i-spy .oly-hud-erlebnis .hud.sb .mass,.kfa-an.kfa-i-spy .oly-hud-erlebnis .hud.sb .viz{display:none!important}",
      ".kfa-wurzel{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:var(--schrift-zahl,'Barlow Condensed',sans-serif);color:#f4e6c4}",
      ".kfa-blende{position:absolute;inset:0;background:#07090d;z-index:29;opacity:0}",
      // Stand-Tafel links neben der Anzeigetafel (kfaTafelSetzen): Masse in em, die Grundgroesse --kfa-f passt kfaTafelSetzen an (nie unter 16 px)
      ".kfa-tafel{position:absolute;z-index:31;box-sizing:border-box;padding:3px 12px 4px;display:flex;flex-direction:column;justify-content:center;background:rgba(9,12,18,.93);border:1px solid #c9a24a;border-radius:4px;text-align:center;line-height:1.12;font-size:var(--kfa-f,18px);box-shadow:0 8px 24px rgba(0,0,0,.45);overflow-wrap:anywhere}",
      ".kfa-tafel[hidden]{display:none}",
      ".kfa-tafel .z1{display:flex;flex-wrap:wrap;column-gap:1.1em;justify-content:center;align-items:baseline;font-size:1.15em;font-weight:700}",
      ".kfa-tafel .z1 .uhr{color:#f0c35a}",
      ".kfa-tafel .z1 .st{font-family:var(--schrift-haus,serif);font-size:1.2em;font-weight:400}",
      ".kfa-tafel .z3{color:#b9c3d4}",
      ".kfa-tafel b{font-family:var(--schrift-haus,serif);font-weight:400}",
      ".kfa-rede{position:absolute;left:50%;transform:translateX(-50%);bottom:22px;z-index:31;width:min(92%,clamp(1180px,62vw,1650px));height:clamp(116px,6.4vw,164px);box-sizing:border-box;display:grid;grid-template-columns:auto 1fr auto;gap:16px;align-items:center;padding:8px 14px;background:rgba(9,12,18,.93);border:1px solid #c9a24a;border-radius:5px;box-shadow:0 8px 24px rgba(0,0,0,.45)}",
      ".kfa-kopf{display:flex;flex-direction:column;align-items:center;gap:2px;width:clamp(96px,5.6vw,144px);opacity:.38;filter:grayscale(.6);transition:opacity .15s,filter .15s}",
      ".kfa-kopf.an{opacity:1;filter:none}",
      ".kfa-kopf img{width:clamp(70px,4vw,104px);height:clamp(70px,4vw,104px);object-fit:cover;border:1px solid #c9a24a;border-radius:4px;background:#141a24}",
      ".kfa-kopf span{font-family:var(--schrift-haus,serif);font-size:clamp(13px,.75vw,19px);white-space:nowrap}",
      ".kfa-text{display:flex;flex-direction:column;justify-content:center;gap:5px;min-width:0;line-height:1.14}",
      ".kfa-vorige{font-size:clamp(16px,.9vw,23px);color:#9aa6ba;height:1.14em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".kfa-jetzt{font-size:clamp(24px,1.36vw,36px);font-weight:600;min-height:2.28em;display:flex;flex-direction:column;justify-content:center}",
      ".kfa-vorige.vex,.kfa-jetzt.vex{text-align:right}",
      ".kfa-leiste{position:absolute;left:12px;right:12px;bottom:6px;height:9px;z-index:31;background:rgba(9,12,18,.85);border:1px solid rgba(201,162,74,.55);border-radius:2px}",
      ".kfa-leiste i{position:absolute;top:0;bottom:0;background:#c9a24a;pointer-events:auto;cursor:help;min-width:3px}",
      ".kfa-leiste u{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;background:#fff}",
      ".kfa-hinweis{position:absolute;bottom:20px;z-index:32;max-width:520px;padding:6px 12px;background:rgba(9,12,18,.97);border:1px solid #c9a24a;border-radius:4px;font-size:clamp(16px,.95vw,23px);transform:translateX(-50%);width:max-content}"
    ].join("\n");
    document.head.appendChild(s);
  }
  function kfaDomBauen(){
    kfaDomWeg(); kfaStil();
    const rahmen=cv.closest(".frame")||cv.parentElement; if(!rahmen)return;
    const neu=(cls,eltern,tag)=>{ const e=document.createElement(tag||"div"); e.className=cls; eltern.appendChild(e); return e; };
    const w=neu("kfa-wurzel",rahmen);
    const d={rahmen,w,blende:neu("kfa-blende",w),tafel:neu("kfa-tafel",w),rede:neu("kfa-rede",w),leiste:neu("kfa-leiste",w),hinweis:null,sig:{}};
    d.tafel.hidden=true; d.tafel.setAttribute("data-testid","kurzfassung-tafel");
    d.rede.setAttribute("data-testid","kurzfassung-gespraech");
    const kopf=(wer)=>{ const k=neu("kfa-kopf",d.rede); const im=neu("",k,"img"); im.src=KFA_STIMMEN[wer].bild; im.alt=KFA_STIMMEN[wer].name; neu("",k,"span").textContent=KFA_STIMMEN[wer].name.split(" ")[0]; return k; };
    d.gorrak=kopf("gorrak");
    const t=neu("kfa-text",d.rede); d.vorige=neu("kfa-vorige",t); d.jetzt=neu("kfa-jetzt",t);
    d.vex=kopf("vex");
    if(!kfa.gespraech.length)d.rede.hidden=true;
    d.pos=neu("",d.leiste,"u");
    d.hinweis=neu("kfa-hinweis",w); d.hinweis.hidden=true;
    rahmen.classList.add("kfa-an","kfa-"+kfa.disc);
    kfaDom=d;
    kfa.ad.frei();
  }
  function kfaDomWeg(){
    if(!kfaDom)return;
    kfaDom.rahmen.classList.remove("kfa-an","kfa-climbing","kfa-i-spy"); kfaDom.w.remove(); kfaDom=null;
  }
  const kfaEsc=(t)=>lsEsc(t==null?"":String(t));
  // Solange die Kurzfassung laeuft, zeigt der grosse Stand im Solo-Duell nur ENTSCHIEDENE Duelle (springt mit der Glocke); sonst null.
  function kfaStandEntschieden(){ return kfaLaeuft()&&!done&&kfa.mit&&kfa.mit.modus==="solo"?kfEntschieden(kfa.mit,rennT):null; }
  // Fuer das HUD (71-01): Stand, Zeile unter der Uhr ("... fuehrt · a · b" bzw. "noch offen") -- die kleinen Duellkaesten bleiben live.
  function kfaHudStand(basis){
    const s=kfaStandEntschieden(); if(!s)return;
    basis.seiten=s;
    if(s[0]!==s[1])basis.stand=s[0]+" · "+s[1];
    else { basis.stand=""; basis.phase="noch offen"; basis.suffix=""; }
  }
  // Stand-Tafel (R9): neue Uhr, Gebiet, Spielstand, wer vorn ist, was seitdem passiert ist
  function kfaTafelHtml(sz){
    const T=sz.tafel||{};
    const uhr=typeof T.uhr==="number"?Math.floor(T.uhr/60)+":"+String(Math.floor(T.uhr%60)).padStart(2,"0"):T.uhr;
    const gebiet=typeof T.gebiet==="number"?CANYON_GEBIET_NAME[T.gebiet]:T.gebiet;
    let stand="";
    try{ const s=kfaStandEntschieden()||bahnTeamstand().seiten; stand=((VEREIN[0]&&VEREIN[0].kurz)||"Heim")+" "+String(s[0]).replace(".",",")+" : "+String(s[1]).replace(".",",")+" "+((VEREIN[1]&&VEREIN[1].kurz)||"Gast"); }catch(e){}
    const vorn=kfaKletterer(T.vornId), gegner=vorn&&canyonHudReihe().map(u=>CANYON.K.get(u.id)).find(K=>K&&K.u.seite!==vorn.u.seite);
    const m=T.vorsprungMeter!=null?Math.round(T.vorsprungMeter):null;
    const beideOben=vorn&&gegner&&vorn.ziel!=null&&gegner.ziel!=null;
    const vornOben=vorn&&vorn.ziel!=null&&!beideOben;
    const vornText=T.vornName?(vornOben?"":"Vorn: ")+"<b>"+kfaEsc(T.vornName)+"</b>"+(beideOben?", im Ziel vor <b>"+kfaEsc(gegner.u.n)+"</b>":vornOben?" ist im Ziel"+(gegner&&m>0?", <b>"+kfaEsc(gegner.u.n)+"</b> fehlen "+m+"\u00a0m":""):gegner&&m!=null?(m>0?", "+m+" m vor <b>"+kfaEsc(gegner.u.n)+"</b>":", gleichauf mit <b>"+kfaEsc(gegner.u.n)+"</b>"):""):"";
    const seit=(Array.isArray(T.seitdem)?T.seitdem.slice(0,2).join(" · "):T.seitdem)||"";
    return "<div class=\"z1\"><span class=\"uhr\">"+kfaEsc([uhr,gebiet].filter(Boolean).join(" · "))+"</span><span class=\"st\">"+kfaEsc(stand)+"</span></div>"
      +(vornText?"<div class=\"z2\">"+vornText+"</div>":"")+(seit?"<div class=\"z3\">Seitdem: "+kfaEsc(String(seit).replace(/^Seitdem:\s*/,""))+"</div>":"");
  }
  // Die Tafel steht links neben der Anzeigetafel, unter den kleinen Kaertchen oben links und nie tiefer als die Anzeigetafel: so verdeckt sie keine Figur
  // (das Band darueber haelt die Kamera frei, kfaRand). Passt der Text nicht, wird die Schrift kleiner (mindestens 16 px), dann faellt der zweite Satz weg.
  function kfaTafelSetzen(d,sz){
    d.tafel.innerHTML=kfa.ad.tafelHtml(sz);
    const rb=d.rahmen.getBoundingClientRect(), cb=cv.getBoundingClientRect();
    const masse=(sel)=>{ const e=document.querySelector(sel), r=e&&e.getBoundingClientRect(); return r&&r.width&&r.height?r:null; };
    const sb=masse(".oly-hud-erlebnis .hud.sb"), eck=masse(".oly-hud-erlebnis .hud.eck.l");
    const links=cb.left+8, rechts=sb&&sb.left-links>=260?sb.left-8:links+Math.max(260,cb.width*.24);
    const oben=eck?eck.bottom+4:cb.top+8, unten=sb?sb.bottom:oben+140;
    const st=d.tafel.style;
    st.left=Math.round(links-rb.left)+"px"; st.width=Math.round(rechts-links)+"px"; st.top=Math.round(oben-rb.top)+"px";
    const passt=()=>d.tafel.offsetHeight<=unten-oben+1;
    let f=Math.max(16,Math.min(26,Math.round(window.innerWidth*.0105)));
    st.setProperty("--kfa-f",f+"px");
    while(!passt()&&f>16)st.setProperty("--kfa-f",(--f)+"px");
    const z3=d.tafel.querySelector(".z3");
    if(!passt()&&z3&&z3.textContent.includes(" · "))z3.textContent=z3.textContent.split(" · ")[0];
  }
  function kfaDomZeichnen(){
    const d=kfaDom; if(!d||!kfaLaeuft())return;
    const sz=kfaSzene(), rel=kfaRel(), setze=(name,wert,fn)=>{ if(d.sig[name]!==wert){ d.sig[name]=wert; fn(); } };
    setze("blende",kfa.alpha.toFixed(3),()=>{ d.blende.style.opacity=kfa.alpha.toFixed(3); });
    const zeigen=kfa.phase!=="zu"&&kfa.phase!=="spulen";
    // Tafel nur nach einem Schnitt, die ersten Sekunden
    const tafel=zeigen&&kfaTafelSoll(sz,rel);
    setze("tafel",tafel?"an"+kfa.idx+"|"+window.innerWidth+"x"+window.innerHeight:"aus",()=>{
      d.tafel.hidden=!tafel;
      if(tafel)kfaTafelSetzen(d,sz);
      kfa.ad.frei();
    });
    // Gespraech: genau eine Zeile gross, die vorige klein darueber
    let jetzt=null, vorige=null;
    if(zeigen)for(const z of kfa.gespraech){ if(z.szene!==sz.nr||z.rel>rel+1e-6)continue; if(!jetzt||z.rel>=jetzt.rel){ vorige=jetzt; jetzt=z; } else if(!vorige||z.rel>vorige.rel)vorige=z; }
    // Ohne neuen Anlass ist Ruhe: eine Zeile steht nach ihrer Dauer hoechstens 2,5 s nach
    if(jetzt&&rel>jetzt.rel+jetzt.dauer+(jetzt.anlass==="stand"?0:2.5)){   // ein Duellstand bleibt nicht stehen: oben kann er sich schon geaendert haben
      jetzt=null; vorige=null; }
    setze("rede",jetzt?kfa.idx+"|"+jetzt.rel:"leer",()=>{
      d.jetzt.textContent=jetzt?jetzt.text:""; d.vorige.textContent=vorige?vorige.text:"";
      d.jetzt.className="kfa-jetzt "+(jetzt?jetzt.sprecher:""); d.vorige.className="kfa-vorige "+(vorige?vorige.sprecher:"");
      d.gorrak.classList.toggle("an",!!jetzt&&jetzt.sprecher==="gorrak"); d.vex.classList.toggle("an",!!jetzt&&jetzt.sprecher==="vex");
    });
    // Zeitleiste: nur begonnene Szenen (R12), Begruendung erst wenn die Szene vorbei ist (R11)
    const L=Math.max(1,kfa.ende), proz=(t)=>(Math.max(0,Math.min(1,t/L))*100).toFixed(2)+"%";
    setze("szenen",kfa.begonnen+"",()=>{
      d.leiste.querySelectorAll("i").forEach(e=>e.remove());
      kfa.szenen.slice(0,kfa.begonnen).forEach((s,i)=>{
        const e=document.createElement("i"); e.style.left=proz(s.von); e.style.width=(Math.max(0,Math.min(L,s.bis)-s.von)/L*100).toFixed(2)+"%";
        e.addEventListener("mouseenter",()=>{ if(!s.grund||(i===kfa.idx&&kfaZeit()<s.bis))return; d.hinweis.textContent=s.grund; d.hinweis.hidden=false;
          const rb=d.rahmen.getBoundingClientRect(), eb=e.getBoundingClientRect(); d.hinweis.style.left=Math.max(270,Math.min(rb.width-270,eb.left+eb.width/2-rb.left))+"px";
          d.hinweis.style.bottom=Math.round(rb.bottom-(d.rede.hidden?eb:d.rede.getBoundingClientRect()).top+6)+"px"; });
        e.addEventListener("mouseleave",()=>{ d.hinweis.hidden=true; });
        d.leiste.insertBefore(e,d.pos);
      });
    });
    setze("pos",proz(kfaZeit()),()=>{ d.pos.style.left=proz(kfaZeit()); });
  }
  // Belegte Teile der Leinwand (logische Pixel), unten das Gespraech, oben Anzeigetafel und Stand-Tafel: Kamera und Schilder halten sie frei
  function kfaRand(){
    const r={oben:0,unten:0};
    if(!kfaDom||!kfaLaeuft())return r;
    try{
      const cb=cv.getBoundingClientRect(); if(!cb.width)return r;
      const k=W/cb.width;
      const unter=kfaDom.rede.hidden?kfaDom.leiste:kfaDom.rede;
      r.unten=Math.max(0,(cb.bottom-unter.getBoundingClientRect().top)*k+4);
      // Die Anzeigetafel zaehlt immer mit, nicht erst die Stand-Tafel: die Kamera steht so schon beim ersten Bild nach dem Schnitt richtig
      const sb=document.querySelector(".oly-hud-erlebnis .hud.sb");
      const unten=Math.max(sb?sb.getBoundingClientRect().bottom:0, kfaDom.tafel.hidden?0:kfaDom.tafel.getBoundingClientRect().bottom);
      r.oben=Math.max(0,(unten-cb.top)*k+4);
    }catch(e){}
    return r;
  }

  // ---------------- Bedienung und Sonden ----------------
  function kurzfassungWahl(modus){
    if(modus===undefined){ const A=kfaAdapter(); return {modus:kfaModusLesen(), verfuegbar:!!A&&A.da(), bilder:A?A.bilder():false, laeuft:kfaLaeuft(), szene:kfaLaeuft()?kfaSzene().nr:null}; }
    if(modus!=="kurz"&&modus!=="ganz")return kurzfassungWahl();
    const lief=kfaLaeuft();
    kfaModus=modus;
    try{ localStorage.setItem("olyKurzfassung",modus==="ganz"?"0":"1"); }catch(e){}
    // Mitten in der Kurzfassung "ganzes Spiel": von vorn, ungeschnitten (Neustart wie der Startknopf)
    if(modus==="ganz"&&lief){ reset(); const b=document.getElementById("play"); if(b)b.click(); }
    // Vor dem ersten Tick darf neu entschieden werden
    else if(ticksSeitReset===0)kfaReset();
    return kurzfassungWahl();
  }
  function kurzfassungProbe(){
    const k=kfa&&kfa.szenen?kfa:kfaLetzte;
    if(!k)return {an:false, abgebrochen:!!(kfa&&kfa.abgebrochen)};
    return JSON.parse(JSON.stringify({an:k===kfa&&!!k.an, kennung:k.dreh.kennung, typ:k.dreh.typ, szene:k.szenen[k.idx].nr, phase:k.phase, szenen:k.szenen, gespraech:k.gespraech,
      dauer:k.dreh.dauer, schnitte:k.schnitte, uebersprungen:+k.uebersprungen.toFixed(2), abgebrochen:k.abgebrochen, mitschnittMs:k.mitschnittMs}));
  }
  // Aufnahme-Hilfe: die Kurzfassung um schrittSek Zuschauersekunden weiterstellen und einmal zeichnen -- dieselbe Uhr wie im Spiel, nur ohne Wanduhr.
  function kurzfassungBild(schrittSek){
    sondenAktiv=true;
    if(!kfa){
      anpfiffLauf=null; anpfiffOverlayAus(); anpfiffErfolgt=true;
      if(!kfaEntscheiden(true))return {an:false};
    }
    let rest=Math.max(0,+schrittSek||0);
    do{
      const dt=Math.min(rest,1/60); rest-=dt; sondenSimMs+=dt*1000;
      if(kfaLaeuft())kfaUhr(dt,dt,1e9);
      else if(!done){ acc+=dt; while(acc>=1/60){ kfaEin(); acc-=1/60; } }
      else if(kfa&&kfa.ad)kfa.ad.nachTick(dt);
    }while(rest>1e-9);
    draw(); kfaJeBild();
    return {an:kfaLaeuft(), szene:kfaLaeuft()?kfaSzene().nr:null, phase:kfaLaeuft()?kfa.phase:null, rel:kfaLaeuft()?+kfaRel().toFixed(2):null, rennT:+rennT.toFixed(3), t:kfa&&kfa.ad?+kfaZeit().toFixed(3):null, done};
  }
  // </hash-aus>
