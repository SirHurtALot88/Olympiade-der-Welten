  // ===================================================================================
  // EFFEKT-/TON-MODUL BASKETBALL (Benchmark Runde 2, 17.11., Bogen-Zeilen 2/8/9). REINE
  // ANZEIGE: eine kleine Ereignis-Warteschlange (hoechstens BK_FX_MAX Eintraege, in Mess-
  // laeufen also kein Speicherwachstum), gefuellt an den Stellen, an denen der Ball am Ring
  // ankommt oder geblockt wird; gelesen nur in zeichneFeldspiel. Kein rr(), keine Felder an
  // Spielern (Fingerabdruck unberuehrt).
  //   * Ringwackeln     bei Ringtreffer (Fehlwurf) gedaempfte Schwingung, beim Dunk staerker
  //                     und mit Neigung (der ganze Korb samt Ring wackelt, PNG oder Primitiv)
  //   * Dunk            Funkenkranz am Ring, Staubring bei der Landung
  //   * Dreier          Leuchtspur hinter dem Ball, Goldfunken bei Treffer
  //   * Block           weisser Stern + Splitter am Blockpunkt
  //   * Staub/Schweiss  Staubwoelkchen beim Abstoppen (Pull-up) und Absprung (Drive),
  //                     Schweisstropfen beim Drive
  //   * Ton             WebAudio-Synthese aus den Bausteinen tonKlick/tonSchlag/tonMetall/
  //                     tonRauschen (kein Asset): Swish != Ringtreffer != Brett/Block, Dunk-
  //                     Wumms, Turnschuh-Quietschen, Publikum steigt bei knappem Stand im
  //                     letzten Viertel an. Erst nach einer Nutzergeste (Autoplay-Regel),
  //                     abschaltbar: window.__arena.bkSynthTon(false), gemerkt in
  //                     localStorage "bkSynthTon". Lautstaerke/Stumm ueber bkPegel (gleicher
  //                     Regler wie alle Basketball-Toene).
  // ===================================================================================
  const BK_FX_MAX=24;
  let bkFx=[], bkFxSpur=[], bkGesteDa=false;
  let bkSynthAn=(()=>{ try{ return localStorage.getItem("bkSynthTon")!=="0"; }catch(e){ return true; } })();
  try{
    if(typeof document!=="undefined"&&document.addEventListener){
      const geste=()=>{ bkGesteDa=true; };
      document.addEventListener("pointerdown",geste,{once:true,capture:true});
      document.addEventListener("keydown",geste,{once:true,capture:true});
    }
  }catch(e){}
  function bkFxPush(e){ if(feldspielDisc!=="basketball")return; e.t0=bkAnzeigeUhr; bkFx.push(e); if(bkFx.length>BK_FX_MAX)bkFx.shift(); }
  function bkFxNeuesSpiel(){ bkFx=[]; bkFxSpur=[]; }
  function bkTon(art){
    if(!bkSynthAn||!bkGesteDa||stumm||(typeof schnelldurchAktiv!=="undefined"&&schnelldurchAktiv))return;
    try{
      if(art==="swish"){ tonRauschen(0.22,5200,0.16); tonKlick(0.10,6500,0.05); }
      else if(art==="ring"){ tonMetall(0.30,1180,0.32); tonSchlag(0.12,420,240,0.10); }
      else if(art==="brett"){ tonSchlag(0.36,190,70,0.14); tonKlick(0.18,900,0.04); }
      else if(art==="dunk"){ tonSchlag(0.55,120,45,0.30); tonMetall(0.26,760,0.45); tonRauschen(0.14,900,0.6); }
      else if(art==="block"){ tonSchlag(0.40,260,90,0.12); tonKlick(0.22,1400,0.05); }
      else if(art==="quietschen"){ tonSchlag(0.07,2600,3500,0.07); }
      else if(art==="publikum"){ tonRauschen(0.16,800,1.3); }
    }catch(e){}
  }
  // Ein Ereignis wird beim ersten Zeichnen "gehoert": Ton genau einmal, danach nur Bild.
  function bkFxTonEinmal(e){
    if(e.tonGespielt)return; e.tonGespielt=true;
    if(e.art==="treffer"){ bkTon(e.dunk?"dunk":"swish"); if(e.knapp)bkTon("publikum"); }
    else if(e.art==="ring")bkTon(e.brett?"brett":"ring");
    else if(e.art==="block")bkTon("block");
    else if(e.art==="quietschen")bkTon("quietschen");
  }
  // Ring-Auslenkung je Seite (links = Korb bei kleinem x): {dx,dy,rot}
  function bkRingWackeln(links){
    let dx=0, dy=0, rot=0;
    for(const e of bkFx){
      if(e.links!==links||!(e.art==="ring"||(e.art==="treffer"&&e.dunk)))continue;
      const t=bkAnzeigeUhr-e.t0; if(t<0||t>0.9)continue;
      const amp=(e.art==="treffer"?3.6:e.brett?1.2:2.2)*Math.exp(-t*5.5);
      dy+=Math.sin(t*38)*amp; dx+=Math.sin(t*29+1)*amp*0.35;
      if(e.art==="treffer")rot+=Math.sin(t*31)*0.035*Math.exp(-t*5);
    }
    return {dx,dy,rot};
  }
  // Drei-Punkte-Spur: die Flugbahn der letzten ~30 % eines Distanzwurfs, aus derselben
  // Bahnformel wie der Ball selbst (bkBogenZ) — stimmt auch im Standbild.
  function bkFxSpurPflegen(){
    bkFxSpur=[];
    const fl=fsLive&&fsLive.ball.flug;
    if(!(fl&&fl.art==="wurf"&&fl.fern))return;
    const ph=Math.min(1,fl.t/fl.dauer), hoch=Math.min(70,18+feldLogikDist(fl.von,fl.nach)*0.32);
    for(let k=12;k>=0;k--){
      const q=ph-k*0.025; if(q<0)continue;
      bkFxSpur.push({x:fl.von.x+(fl.nach.x-fl.von.x)*q, y:fl.von.y+(fl.nach.y-fl.von.y)*q-bkBogenZ(q,hoch)});
    }
  }
  function bkFxZeichne(){
    bkFxSpurPflegen();
    if(bkFxSpur.length>1){
      ctx.save(); ctx.lineCap="round";
      for(let i=1;i<bkFxSpur.length;i++){
        const a=i/bkFxSpur.length;
        ctx.strokeStyle="rgba(255,196,64,"+(a*0.75)+")"; ctx.lineWidth=1+a*4;
        ctx.beginPath(); ctx.moveTo(bkFxSpur[i-1].x,bkFxSpur[i-1].y); ctx.lineTo(bkFxSpur[i].x,bkFxSpur[i].y); ctx.stroke();
      }
      ctx.restore();
    }
    // Staub/Schweiss aus den Wurf-Absichten (LAUFWEG-MODUL), Ereignis je Wurf einmal.
    if(typeof laufwegeVon==="function"&&laufwegeVon()){
      for(const team of FSTEAM)for(const u of team){
        const z=lwZ(u), tw=bkAnzeigeUhr-z.wurfT;
        if(z.wurfArt&&tw>=0&&tw<0.5&&z.fxWurfT!==z.wurfT){
          z.fxWurfT=z.wurfT;
          if(z.wurfArt==="pullup"||z.wurfArt==="drive"||z.wurfArt==="postup")
            bkFxPush({art:"staub",x:u.x,y:u.y+19,schweiss:z.wurfArt==="drive",id:u.id});
          if(z.wurfArt==="pullup")bkFxPush({art:"quietschen"});
        }
        if(z.art==="backdoor"&&z.fxCutBis!==z.bis){ z.fxCutBis=z.bis; bkFxPush({art:"staub",x:u.x,y:u.y+19}); bkFxPush({art:"quietschen"}); }
      }
    }
    const F=BK_FIBA;
    for(const e of bkFx){
      const t=bkAnzeigeUhr-e.t0; if(t<0)continue;
      bkFxTonEinmal(e);
      if(e.art==="treffer"&&(e.dunk||e.fern)&&t<0.7){
        const kx=e.x, ry=e.y-F.ringZ, n=e.dunk?14:10, r=8+t*(e.dunk?70:50), a=1-t/0.7;
        ctx.save(); ctx.globalAlpha=a;
        for(let i=0;i<n;i++){
          const w=i/n*Math.PI*2+(e.dunk?0:0.2);
          ctx.strokeStyle=e.dunk?(i%2?"#ffe08a":"#ff8a3a"):"#ffd34a"; ctx.lineWidth=e.dunk?2.4:1.8;
          ctx.beginPath(); ctx.moveTo(kx+Math.cos(w)*r*0.55,ry+Math.sin(w)*r*0.55*0.7);
          ctx.lineTo(kx+Math.cos(w)*r,ry+Math.sin(w)*r*0.7); ctx.stroke();
        }
        if(e.dunk&&t<0.18){ ctx.globalAlpha=(1-t/0.18)*0.8; ctx.fillStyle="#fff7d6";
          ctx.beginPath(); ctx.ellipse(kx,ry,F.ringRx*1.6,F.ringRy*1.6,0,0,6.3); ctx.fill(); }
        ctx.restore();
        if(e.dunk&&t>0.32&&t<0.9){ // Landung: Staubring unter dem Korb
          const q=(t-0.32)/0.58;
          ctx.save(); ctx.globalAlpha=(1-q)*0.45; ctx.strokeStyle="#d8d0c0"; ctx.lineWidth=3*(1-q)+1;
          ctx.beginPath(); ctx.ellipse(kx+(e.links?18:-18),e.y+14,10+q*30,4+q*10,0,0,6.3); ctx.stroke(); ctx.restore();
        }
      } else if(e.art==="block"&&t<0.55){
        const a=1-t/0.55, r=10+t*60;
        ctx.save(); ctx.globalAlpha=a; ctx.strokeStyle="#fff6c8"; ctx.lineWidth=3.5; ctx.lineCap="round";
        for(let i=0;i<8;i++){ const w=i/8*Math.PI*2;
          ctx.beginPath(); ctx.moveTo(e.x+Math.cos(w)*r*0.35,e.y+Math.sin(w)*r*0.35); ctx.lineTo(e.x+Math.cos(w)*r,e.y+Math.sin(w)*r); ctx.stroke(); }
        ctx.fillStyle="rgba(255,255,255,"+(a*0.6)+")"; ctx.beginPath(); ctx.arc(e.x,e.y,5*(1-t),0,6.3); ctx.fill();
        ctx.restore();
      } else if(e.art==="staub"&&t<0.6){
        const q=t/0.6;
        ctx.save(); ctx.globalAlpha=(1-q)*0.5; ctx.fillStyle="#cfc6b4";
        for(let i=0;i<5;i++){ const w=Math.PI*(0.15+i*0.17);
          ctx.beginPath(); ctx.arc(e.x+Math.cos(w)*(6+q*16)*(i%2?1:-1),e.y-Math.sin(w)*q*6,2+q*4,0,6.3); ctx.fill(); }
        if(e.schweiss&&t<0.45){ ctx.globalAlpha=(1-t/0.45)*0.85; ctx.fillStyle="#bfe6ff";
          for(let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(e.x+(i-1)*7+(i-1)*t*30,e.y-46-t*20+t*t*120,1.6,0,6.3); ctx.fill(); } }
        ctx.restore();
      }
    }
  }

  const BREAKING_BPM=100;
  // B5 (Broadcast-Optik-Recherche 27.09.): Dauer des "GEBROCHEN"-Stempels in Buehnenzeit
  // (buehneT-Domaene, also real ablaufend, keine Enthuellungs-Pause, s. zeichneBreaking()).
  const BRUCH_STEMPEL_DAUER=0.8;

