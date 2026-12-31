  // ===================================================================================
  // LAUFWEG-MODUL — Laufwege mit Absicht (Benchmark Basketball Runde 2, 17.11.,
  // docs/design/benchmark-basketball-17-11.md Abschnitt 7, docs/design/spacing-modul-17-11.md
  // Abschnitt 6). Das SPACING-MODUL oben sorgt dafuer, dass niemand klumpt; dieses Modul gibt
  // den Laufwegen eine erkennbare ABSICHT: Center am Block, Post-up, Deny + Backdoor-Cut,
  // Pick-and-Roll / Pick-and-Pop als Formation, Ausboxen beim Wurf, Fast-Break-Lanes, Help-
  // Rotation, Tempowechsel (Zoegern/Antritt statt Dauerlauf). Parameter je Disziplin in
  // FELDSPIEL_ART[d].laufwege — ohne Block liefert jede Funktion `null` bzw. das alte Ziel,
  // die Aufrufstellen bleiben dann zeichengleich (Hockey/Football unberuehrt).
  //
  // Zustand NICHT an den Spielerobjekten (CLAUDE.md, Fingerabdruck): eine WeakMap je Spieler,
  // mit Spiel-Generation, damit ein neues bauFeldspiel() nie alten Zustand erbt.
  // Zaehler (lwZaehler) sind reine Sonde (window.__arena.diagSpielzuege), keine Formel liest sie.
  // ===================================================================================
  const laufwegeVon=()=>{ const a=feldArtLive(); return a&&a.laufwege?a.laufwege:null; };
  const LW_ZUST=new WeakMap();
  let lwGen=0, lwZaehler={}, lwBesitzNr=0;
  function lwZ(u){
    let z=LW_ZUST.get(u);
    if(!z||z.gen!==lwGen){
      z={gen:lwGen,art:null,bis:0,cd:0,denySeit:null,deny:false,boxt:false,rot:false,
         postSeit:null,pnrFuer:null,ballSeit:null,denyBesitz:-1,ueberspieltBis:0,rollZaehlt:0,cutZaehlt:0,rotZaehlt:0,wurfArt:null,wurfT:-9};
      LW_ZUST.set(u,z);
    }
    return z;
  }
  function lwNeuesSpiel(){ lwGen++; lwZaehler={}; lwBesitzNr=0; }
  function lwZaehle(k,n){ lwZaehler[k]=(lwZaehler[k]||0)+(n==null?1:n); }
  // Logik-Punkt relativ zum Korb (radius laengs, quer) -> Bildschirm.
  function lwKorbPunkt(korbX,side,laengsL,querL){
    const v=feldVersatz((side===0?-1:1)*laengsL,querL);
    return {x:korbX+v.x,y:H/2+v.y};
  }
  // TEMPOWECHSEL (Ballfuehrer): Zoegern -> Antritt -> Reisetempo, je Ballbesitz phasenversetzt
  // nach Spieler-id. Mittel ueber eine Periode ~1,0 (kein Netto-Tempogewinn), sichtbar als
  // Rhythmus statt Dauerlauf.
  function lwTempoBall(u,lw){
    const T=lw.tempo, p=((fsLive.angriffSeit+u.id*0.37)%T.periode)/T.periode;
    return p<T.zoegernAnteil?T.zoegern:p<T.zoegernAnteil+T.antrittAnteil?T.antritt:1;
  }
  // BALLFUEHRER: Post-up, Nutzung eines gestellten Blocks (Pick-and-Roll), Tempowechsel.
  function lwBallfuehrer(u,zx,zy,korbX,lw){
    const z=lwZ(u);
    const zumKorb=feldLogikDist(u,{x:korbX,y:H/2});
    const innen=u.slotIdx===0||(u.SCHUSS_NAH-u.SCHUSS_FERN)>=lw.postUp.profil;
    if(lw.postUp&&innen&&zumKorb<lw.postUp.radius&&zumKorb>lw.postUp.innen){
      if(z.postSeit==null){ z.postSeit=fsT; lwZaehle("postUps"); }
      z.art="postup";
      return {x:korbX,y:H/2,tempo:lw.postUp.tempo};
    }
    z.postSeit=null;
    const screener=FSTEAM[u.side].find(s=>s.screent&&s.screent.fuer===u&&fsT<s.screent.bis);
    const decker=FSTEAM[1-u.side].find(v=>v.deckt===u);
    if(lw.pickRoll&&screener&&decker&&zumKorb<lw.pickRoll.halbfeld&&dist(screener,decker)<lw.pickRoll.gestellt){
      if(z.pnrFuer!==screener.screent){ z.pnrFuer=screener.screent; lwZaehle("pickNutzung"); }
      // Um den Block herum: auf die vom Decker abgewandte Seite des Screeners, Richtung Korb.
      const ax=screener.x-decker.x, ay=screener.y-decker.y, al=Math.hypot(ax,ay)||1;
      const k=lwKorbPunkt(korbX,u.side,0,0), kx=k.x-screener.x, ky=k.y-screener.y, kl=Math.hypot(kx,ky)||1;
      z.art="pnr";
      return {x:screener.x+ax/al*lw.pickRoll.umlauf+kx/kl*lw.pickRoll.umlauf,
              y:screener.y+ay/al*lw.pickRoll.umlauf+ky/kl*lw.pickRoll.umlauf,tempo:lw.pickRoll.antritt};
    }
    z.art=null;
    const weg=Math.hypot(zx-u.x,zy-u.y);
    return {x:zx,y:zy,tempo:lw.tempo.periode&&weg>lw.tempo.abWeg?lwTempoBall(u,lw):1};
  }
  // ANGREIFER OHNE BALL (Halbfeld): Center am Block der Ballseite, Backdoor-Cut gegen einen
  // ueberspielenden Decker, Joggen statt Sprinten in der Naehe des eigenen Spots.
  // Rueckgabe {x,y,tempo} oder null (= Slotziel bleibt).
  function lwAngreifer(u,bx,by,korbX,lw){
    const z=lwZ(u);
    const traeger=fsLive.ball.traeger;
    if(z.art==="backdoor"&&fsT<z.bis){
      const quer=Math.sign(u.y-H/2)||1;
      const p=lwKorbPunkt(korbX,u.side,lw.backdoor.ziel,quer*lw.backdoor.zielQuer);
      return {x:p.x,y:p.y,tempo:lw.backdoor.sprint};
    }
    if(z.art==="backdoor"){ z.art=null; z.cd=fsT+lw.backdoor.cd; }
    if(traeger&&traeger.side===u.side&&traeger!==u){
      const decker=FSTEAM[1-u.side].find(v=>v.deckt===u);
      const dz=decker?lwZ(decker):null;
      if(lw.backdoor&&dz&&dz.deny&&dz.denySeit!=null&&fsT-dz.denySeit>=lw.backdoor.reaktion&&fsT>=z.cd&&u.slotIdx!==0){
        z.cd=fsT+lw.backdoor.pruefCd;
        const chance=Math.min(lw.backdoor.chanceMax,Math.max(lw.backdoor.chanceMin,
          lw.backdoor.chanceBasis+(u.TECHNIK-50)*lw.backdoor.chanceK));
        if(rr()<chance){
          z.art="backdoor"; z.bis=fsT+lw.backdoor.dauer; lwZaehle("backdoorCuts");
          dz.denySeit=null; dz.ueberspieltBis=fsT+lw.backdoor.deckerZoegern;
        }
      }
      if(lw.postBlock&&u.slotIdx===0){
        // Center: Block-zu-Block auf der Ballseite (unter dem Korb, nicht an der Freiwurflinie).
        const seite=Math.sign(traeger.y-H/2)||(u.id%2?1:-1);
        const p=lwKorbPunkt(korbX,u.side,lw.postBlock.laengs,seite*lw.postBlock.quer);
        return {x:p.x,y:p.y,tempo:Math.hypot(p.x-u.x,p.y-u.y)<lw.tempo.joggenNah?lw.tempo.joggen:1};
      }
    }
    return lw.tempo.joggen&&Math.hypot(bx-u.x,by-u.y)<lw.tempo.joggenNah?{x:bx,y:by,tempo:lw.tempo.joggen}:null;
  }
  // FAST-BREAK-LANES: die zwei Sprinter fuellen die Aussenbahnen, der Rest trabt hinterher.
  function lwFastbreakLane(u,korbX,lw,istSprinter){
    if(!istSprinter||!lw.fastbreak)return null;
    const tr=fsLive.ball.traeger;
    const quer=(tr?Math.sign(u.y-tr.y):0)||(u.id%2?1:-1);
    return lwKorbPunkt(korbX,u.side,lw.fastbreak.tief,quer*lw.fastbreak.quer);
  }
  // VERTEIDIGER: Ausboxen beim Wurf/Abpraller, Deny eine Passstation vom Ball, Help-Rotation.
  // Rueckgabe {x,y,tempo} oder null (= Manndeckung wie bisher).
  function lwVerteidiger(u,eigenerKorbX,lw,jaeger){
    const z=lwZ(u), man=u.deckt;
    z.boxt=false; z.rot=false;
    if(!man)return null;
    const flug=fsLive.ball.flug;
    const wurfInDerLuft=flug&&(flug.art==="wurf"||flug.art==="alley")&&flug.schuetze&&flug.schuetze.side!==u.side;
    const abpraller=fsLive.ball.frei&&fsLive.ball.frei.vonSeite!==u.side&&!(jaeger&&jaeger.has(u));
    if(lw.ausboxen&&(wurfInDerLuft||abpraller)){
      const kx=eigenerKorbX-man.x, ky=H/2-man.y, kl=Math.hypot(kx,ky)||1;
      z.boxt=true; z.deny=false; z.denySeit=null;
      return {x:man.x+kx/kl*lw.ausboxen.abstand,y:man.y+ky/kl*lw.ausboxen.abstand,tempo:lw.ausboxen.tempo};
    }
    const tr=fsLive.ball.traeger;
    if(!tr||tr.side===u.side){ z.deny=false; z.denySeit=null; return null; }
    // HELP-ROTATION: hilft ein Mitspieler am Ball, rueckt der naechste freie Verteidiger auf
    // dessen Mann zwischen ihn und den Korb (X-out light).
    const helfer=FSTEAM[u.side].find(h=>h!==u&&h.hilfeBis&&fsT<h.hilfeBis&&h.deckt&&h.deckt!==tr);
    if(lw.rotation&&helfer&&u.deckt!==tr){
      const offen=helfer.deckt;
      let naechster=null, nd=Infinity;
      for(const v of FSTEAM[u.side]){
        if(v===helfer||v.deckt===tr||(v.hilfeBis&&fsT<v.hilfeBis))continue;
        const d=dist(v,offen); if(d<nd){nd=d;naechster=v;}
      }
      if(naechster===u&&nd<lw.rotation.reichweite){
        if(z.rotZaehlt!==helfer.hilfeBis){ z.rotZaehlt=helfer.hilfeBis; lwZaehle("rotationen"); }
        z.rot=true;
        const kx=eigenerKorbX-offen.x, ky=H/2-offen.y;
        return {x:offen.x+kx*lw.rotation.anteil,y:offen.y+ky*lw.rotation.anteil,tempo:lw.rotation.tempo};
      }
    }
    // DENY: steht mein Mann eine Passstation vom Ball (Fluegel/Ecke), ueberspiele ich die
    // Passlinie — jeder zweite Ballbesitz (gerade/ungerade Spieler-id), nie gegen den Center.
    const passWeit=feldLogikDist(man,tr);
    const ueberspielt=fsT<(z.ueberspieltBis||0);
    // Hysterese: wer schon ueberspielt, bleibt dabei, bis sein Mann 25 % weiter weg ist
    // (sonst flackert die Deny-Stellung bei jedem Dribbling an der Grenze).
    const grenze=lw.deny.passWeit*(z.deny?1.25:1);
    if(lw.deny&&!ueberspielt&&man.slotIdx!==0&&passWeit<grenze&&((u.id+lwBesitzNr)%2===0)){
      if(!z.deny){ z.deny=true; z.denySeit=fsT; if(z.denyBesitz!==lwBesitzNr){ z.denyBesitz=lwBesitzNr; lwZaehle("denies"); } }
      const dx=tr.x-man.x, dy=tr.y-man.y, dl=Math.hypot(dx,dy)||1;
      return {x:man.x+dx/dl*lw.deny.versatz,y:man.y+dy/dl*lw.deny.versatz,tempo:1.1};
    }
    z.deny=false; z.denySeit=null;
    if(ueberspielt&&lw.backdoor){ const kx=eigenerKorbX-man.x; return {x:man.x+Math.sign(kx)*10,y:man.y,tempo:lw.backdoor.deckerTempo}; }
    return null;
  }
  // CRASH: waehrend ein eigener Wurf fliegt, gehen die zwei korbnaechsten Mitspieler zum
  // Abpraller-Raum (Offensiv-Rebound), die anderen bleiben/sichern (SPACING Ruecklauf).
  function lwCrash(u,korbX,lw){
    const flug=fsLive.ball.flug;
    if(!lw.crash)return null;
    if(!flug||!(flug.art==="wurf"||flug.art==="alley")||!flug.schuetze||flug.schuetze.side!==u.side||flug.schuetze===u)return null;
    const k={x:korbX,y:H/2};
    const nah=FSTEAM[u.side].filter(m=>m!==flug.schuetze&&!stehtImTor(m))
      .sort((a,b)=>feldLogikDist(a,k)-feldLogikDist(b,k)).slice(0,lw.crash.anzahl);
    if(nah.indexOf(u)<0)return null;
    const quer=(Math.sign(u.y-H/2)||1)*lw.crash.quer;
    return lwKorbPunkt(korbX,u.side,lw.crash.laengs,quer);
  }
  // PASS-ART (reine Anzeige + Sonde): Lob zum Cutter/Abroller am Korb, Bodenpass, wenn ein
  // Verteidiger nahe der Passlinie steht, sonst Brustpass. Bestimmt aus der Geometrie beim
  // Abspiel, kein Zufall, keine Formel liest es.
  const LW_PASS=new WeakMap();
  function lwPassArtBestimmen(flug,von,nach,minD){
    const nz=lwZ(nach), lw0=laufwegeVon();
    const amKorb=feldLogikDist(nach,{x:korbXVon(nach.side),y:H/2})<KORB_NAH_RADIUS;
    const schneidet=nz.art==="backdoor"||(nach.cutBis||0)>fsT||(nach.rollBis||0)>fsT;
    const art=(schneidet&&amKorb)||(amKorb&&minD<lw0.passArt.lobNah)?"lob":minD<lw0.passArt.bodenNah?"bodenpass":"brustpass";
    LW_PASS.set(flug,art); lwZaehle("pass_"+art);
    return art;
  }
  // WURF-ABSICHT (reine Anzeige + Sonde): Spot-up (gefangen und sofort hoch), Drive (mit Tempo
  // zum Ring), Pull-up (aus dem Dribbling gestoppt), Post-up (mit dem Ruecken zum Korb).
  function lwWurfAbsicht(schuetze,tier,zug){
    const z=lwZ(schuetze);
    const tempo=Math.hypot(schuetze.vx||0,schuetze.vy||0);
    const art=zug?"alleyoop":z.art==="postup"?"postup":(tier==="dunk"||tier==="nah")&&tempo>1.5?"drive"
      :fsT-(z.ballSeit==null?-9:z.ballSeit)<laufwegeVon().wurfAbsicht.spotupFenster?"spotup":"pullup";
    z.wurfArt=art; z.wurfT=bkAnzeigeUhr; lwZaehle("wurf_"+art);
    return art;
  }
  // ---- Anzeige der Laufwege (liest nur, schreibt nichts, das eine Formel liest) ----
  // Ballhoehe je Pass-Art: Brustpass flach, Bodenpass mit Aufsetzer bei 55 %, Lob im Bogen.
  function lwPassZ(art,phase){
    if(art==="lob")return 26+Math.sin(phase*Math.PI)*58;
    if(art==="bodenpass"){ const k=0.55; return phase<k?26*(1-phase/k)+2:2+24*Math.sin((phase-k)/(1-k)*Math.PI/2); }
    return 24;
  }
  const LW_WURF_LABEL={spotup:"SPOT-UP",pullup:"PULL-UP",drive:"DRIVE",postup:"POST-UP",alleyoop:"ALLEY-OOP"};
  const LW_WURF_DAUER=0.75;
  // Figur mit Haltung zeichnen: Wurf-Absicht als Sprung (Squash/Stretch, Hoehe, Vorlage),
  // Post-up mit dem Ruecken zum Korb, Ausboxen geduckt mit Blick auf den Mann. Nur ctx-
  // Transformationen und eine kurzzeitig gedrehte Blickrichtung (vx/vy werden sofort
  // zurueckgesetzt), kein neues Animationsblatt (CLAUDE.md: neue PixelLab-Animationen gesperrt).
  function lwZeichneFigur(u,x,y){
    const z=lwZ(u), fussY=y+19;
    let sx=1, sy=1, dx=0, dy=0, vxAlt=u.vx, vyAlt=u.vy, blickTausch=false;
    const tw=bkAnzeigeUhr-z.wurfT;
    if(z.wurfArt&&tw>=0&&tw<LW_WURF_DAUER){
      const p=tw/LW_WURF_DAUER, sprung=Math.sin(Math.min(1,Math.max(0,(p-0.12)/0.88))*Math.PI);
      const zumKorb=Math.sign(korbXVon(u.side)-u.x)||1;
      if(p<0.12){ sx=1.08; sy=0.88; } else { sx=1-0.05*sprung; sy=1+0.07*sprung; }
      if(z.wurfArt==="spotup")dy=-12*sprung;
      else if(z.wurfArt==="pullup")dy=-16*sprung;
      else if(z.wurfArt==="drive"){ dy=-20*sprung; dx=zumKorb*10*p; sy+=0.04*sprung; }
      else if(z.wurfArt==="postup"){ dy=-11*sprung; dx=-zumKorb*7*p; }
    }
    if(u.hatBall&&z.art==="postup"){ u.vx=-(u.vx||0)||-(Math.sign(korbXVon(u.side)-u.x)||1); u.vy=-(u.vy||0); blickTausch=true; sx*=1.03; sy*=0.95; }
    else if(z.boxt&&u.deckt){ u.vx=(Math.sign(u.deckt.x-u.x)||1)*3; u.vy=0; blickTausch=true; sx*=1.07; sy*=0.9; }
    ctx.save();
    if(sx!==1||sy!==1||dx||dy){ ctx.translate(x+dx,fussY+dy); ctx.scale(sx,sy); ctx.translate(-x,-fussY); }
    zeichneSprite(ctx,u,x,y,true);
    ctx.restore();
    if(blickTausch){ u.vx=vxAlt; u.vy=vyAlt; }
    if(z.wurfArt&&tw>=0&&tw<LW_WURF_DAUER&&LW_WURF_LABEL[z.wurfArt]){
      ctx.save(); ctx.globalAlpha=Math.max(0,1-tw/LW_WURF_DAUER)*0.85;
      ctx.font="700 10px system-ui,sans-serif"; ctx.textAlign="center";
      ctx.fillStyle="rgba(0,0,0,.55)"; ctx.fillText(LW_WURF_LABEL[z.wurfArt],x+1,fussY+15);
      ctx.fillStyle="#fff"; ctx.fillText(LW_WURF_LABEL[z.wurfArt],x,fussY+14);
      ctx.restore();
    }
  }
  // Spielzug-Zeichen am Boden (Taktiktafel-Stil): gestrichelter Pfeil fuer Cuts (Backdoor,
  // Give-and-Go, Roll/Pop, Fast-Break-Lane, Post-up), ein Balken fuer den gestellten Block.
  function lwZeichneBoden(){
    const lw=laufwegeVon(); if(!lw||!fsLive||fsLive.phase!=="laufend")return;
    const pfeil=(u,farbe,alpha,txt)=>{
      const tx=u._zielHomeX, ty=u._zielHomeY; if(tx==null)return;
      const x0=u.x+(u._zvx||0), y0=u.y+(u._zvy||0)+19, x1=tx, y1=ty+19;
      const l=Math.hypot(x1-x0,y1-y0); if(l<26)return;
      const ux=(x1-x0)/l, uy=(y1-y0)/l;
      ctx.save(); ctx.globalAlpha=alpha; ctx.strokeStyle=farbe; ctx.fillStyle=farbe; ctx.lineWidth=2;
      ctx.setLineDash([6,5]); ctx.beginPath(); ctx.moveTo(x0+ux*14,y0+uy*14); ctx.lineTo(x1-ux*8,y1-uy*8); ctx.stroke();
      ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x1-ux*9-uy*5,y1-uy*9+ux*5); ctx.lineTo(x1-ux*9+uy*5,y1-uy*9-ux*5); ctx.closePath(); ctx.fill();
      if(txt){ ctx.globalAlpha=alpha*1.4; ctx.font="700 9px system-ui,sans-serif"; ctx.textAlign="center";
        ctx.fillStyle="rgba(0,0,0,.5)"; ctx.fillText(txt,(x0+x1)/2+1,(y0+y1)/2-3);
        ctx.fillStyle="#fff"; ctx.fillText(txt,(x0+x1)/2,(y0+y1)/2-4); }
      ctx.restore();
    };
    const fb=fsLive.fastbreak&&fsT<fsLive.fastbreak.bis?fsLive.fastbreak:null;
    for(const team of FSTEAM)for(const u of team){
      const c=u.side===0?css("--home"):css("--away"), z=lwZ(u);
      if(z.art==="backdoor"&&fsT<z.bis)pfeil(u,c,0.75,"BACKDOOR");
      else if(u.rollBis>fsT)pfeil(u,c,0.6,(u.SCHUSS_FERN-u.SCHUSS_NAH)>=(lw.pickRoll?lw.pickRoll.popProfil:99)?"POP":"ROLL");
      else if(u.cutBis>fsT&&!u.hatBall)pfeil(u,c,0.4,null);
      else if(fb&&fb.seite===u.side&&!u.hatBall&&Math.hypot(u.vx||0,u.vy||0)>2)pfeil(u,c,0.35,null);
      else if(u.hatBall&&z.art==="postup")pfeil(u,c,0.45,"POST-UP");
    }
  }
  // Ueber den Figuren: der gestellte Block (PICK) — am Boden verdeckte ihn der Screener selbst.
  function lwZeichneOben(){
    const lw=laufwegeVon(); if(!lw||!fsLive||fsLive.phase!=="laufend")return;
    for(const team of FSTEAM)for(const u of team){
      if(u.screent&&fsT<u.screent.bis){
        const bf=u.screent.fuer, d=FSTEAM[1-bf.side].find(v=>v.deckt===bf);
        if(d&&dist(u,d)<(lw.pickRoll?lw.pickRoll.gestellt:34)){
          const ax=d.x-bf.x, ay=d.y-bf.y, al=Math.hypot(ax,ay)||1, nx=-ay/al, ny=ax/al;
          const bx=u.x+(u._zvx||0), by=u.y+(u._zvy||0)+19;
          const c=u.side===0?css("--home"):css("--away");
          ctx.save(); ctx.globalAlpha=0.85; ctx.lineCap="round";
          ctx.strokeStyle="rgba(0,0,0,.55)"; ctx.lineWidth=7;
          ctx.beginPath(); ctx.moveTo(bx-nx*15,by-8-ny*15*0.6); ctx.lineTo(bx+nx*15,by-8+ny*15*0.6); ctx.stroke();
          ctx.strokeStyle=c; ctx.lineWidth=4;
          ctx.beginPath(); ctx.moveTo(bx-nx*15,by-8-ny*15*0.6); ctx.lineTo(bx+nx*15,by-8+ny*15*0.6); ctx.stroke();
          ctx.font="800 10px system-ui,sans-serif"; ctx.textAlign="center";
          ctx.fillStyle="rgba(0,0,0,.6)"; ctx.fillText("PICK",bx+1,by+7); ctx.fillStyle="#fff"; ctx.fillText("PICK",bx,by+6); ctx.restore();
        }
      }
    }
  }
  // HANDPUNKTE FUER DEN GETRAGENEN BALL (Chris, 03.09.: "die Spieler den tragen mit den
  // Animationen"). Reine Uebernahme der Messung aus docs/design/sprite-handpunkte.md
  // (Profil-Laufbilder, Spalten 0-8 = ANIBILDER.walk, Zellen-Pixel mit Fusspunkt bei
  // (32,46)) — nur die "vordere Hand" (in Bewegungsrichtung), das reicht fuer einen
  // einhaendig getragenen Ball. Spalten ohne eigene Handkontur (0-2, 7-8) tragen dort
  // schon die im Dokument empfohlene Interpolation, keine eigene Messung.
  const BK_HAND_LINKS=[[24,46],[24,46],[24,46],[25,36],[22,45],[20,45],[23,45],[24,44],[24,44]];
  const BK_HAND_RECHTS=[[40,46],[40,46],[40,46],[38,36],[41,45],[43,45],[40,45],[40,44],[40,44]];
  // NACHTRAG 26.09. (Ball-Pose-Fix, Bewegungs-Audit + Fable-Recherche Abschnitt 2.3, Weg
  // A): die Handpunkte oben decken nur "links"/"rechts" (Profil) ab — "hinten"/"vorn"
  // fielen bisher auf einen ungemessenen Festwert ([44,47], nie eigens vermessen, nur von
  // HOCKEY_HAND uebernommen) zurueck, der Bild fuer Bild GLEICH blieb: der Ball klebte in
  // diesen beiden Blickrichtungen sichtbar unbewegt am Rumpf statt mit dem Laufzyklus zu
  // schwingen (Sichtbeleg: renderProbe-Serie im Scratchpad dieser Runde, Charakter "vorn"/
  // "hinten" zeigte den Ball praktisch mittig ueber dem Torso ueberlappend, waehrend
  // "links"/"rechts" mit den vermessenen Werten oben bereits sauber neben dem Koerper
  // sitzt — s. PR-Beschreibung fuer die Vergleichsbilder). Per Pixelscan derselben
  // Guertelband-Methode wie HOCKEY_HAND/BK_HAND_LINKS/-RECHTS neu vermessen
  // (scripts/messe-basketball-dribbel-handpunkt.mjs, y-Band 28..54 statt 44..50, weil der
  // Ausschlag bei Spalte 3 sonst abgeschnitten wird — derselbe Spalte-3-Ausschlag, den
  // BK_HAND_LINKS/-RECHTS an dieser Stelle mit y=36 schon zeigen). In Front-/Ruecken-
  // ansicht bewegt sich nur die X-Koordinate spuerbar (± 1 px, Spalte 3 macht die
  // erwartete Ausnahme); Y bleibt bewusst ungenutzt wie bei BK_HAND_LINKS/-RECHTS auch
  // (nur hp[0] geht unten in handOffX ein, s. dort) — der Baukasten-Torso in Front-/
  // Ruecken-Projektion zeigt keinen zweiten, separat messbaren Hoehen-Freiheitsgrad.
  const BK_HAND_HINTEN=[[48,38],[48,38],[48,38],[47,36],[48,38],[48,38],[48,39],[48,40],[48,39]];
  const BK_HAND_VORN=[[48,38],[48,38],[48,38],[48,39],[48,38],[48,38],[48,39],[47,38],[48,39]];

  // AUFGABE 3 (Chris' Wunsch: "Positionen unterschiedliche Gewichtungen ... eine
  // Scoring-Maschine oder ein Rebound-Monster bauen, wenn der richtige Spieler da
  // reinkommt"): ein kleiner, basketball-spezifischer Modifier je Slot auf die SUB-SKILLS
  // selbst — nicht auf `eig`/engP wie slotAufschlag oben, das bleibt unveraendert und
  // unabhaengig davon bestehen. Verschiebt nur, WESSEN Attribute in einem Slot mehr
  // zaehlen, nicht WELCHE der neun fuer Basketball erlaubten Attribute insgesamt benutzt
  // werden. Groessenordnung bewusst klein gegenueber slotAufschlag (dort +-8,5 auf den
  // GESAMTwert, SLOT_PROFILE_MODIFIER_SCALE): hier +-1 bis +-4 auf einen einzelnen
  // Sub-Skill, weil es zusaetzlich zum bestehenden engP/breitP-Zuschlag kommt, statt ihn
  // zu ersetzen. rimpressure (Center/Pivot-artig, attackiert laut Slot-Text den Ring)
  // bekommt genau den von Chris verlangten Bonus auf ZWEITCHANCE/SCHUSS_NAH und Malus auf
  // SCHUSS_FERN/AUFBAU; floorgeneral (Guard-artig, fuehrt Possessions) das Spiegelbild
  // davon. Die vier uebrigen Slots (perimeter/helpdefense/clutchshot/fastbreak) folgen
  // demselben Prinzip an ihrem jeweiligen Slot-Text (SLOTS_JE_DISC.basketball oben).
  const BASKETBALL_POS_MOD={
    floorgeneral: {AUFBAU:4,  SCHUSS_FERN:2, SCHUSS_NAH:-2, ZWEITCHANCE:-3},
    rimpressure:  {SCHUSS_NAH:4, ZWEITCHANCE:3, SCHUSS_FERN:-4, AUFBAU:-3},
    perimeter:    {SCHUSS_FERN:3, AUFBAU:1, SCHUSS_NAH:-2},
    helpdefense:  {ABWEHR:3,  ZWEITCHANCE:2, SCHUSS_FERN:-1},
    clutchshot:   {SCHUSS_FERN:4, SCHUSS_NAH:-2},
    fastbreak:    {AUFBAU:2,  SCHUSS_NAH:2, ZWEITCHANCE:-2}
  };
  // ROLLE -> COURT-PLATZ (26.09., Konzeptreview-Fund L1/Abschnitt 2.2: "wo ein Spieler
  // steht, entscheidet sein SCHUSS_NAH-Rang" statt seiner tatsaechlichen Rolle — Chris
  // woertlich: "Ein Center ist viel mehr innen als ein Shooting Guard"). Bildet jede der
  // sechs Rollen auf GENAU EINEN der sechs SLOTS-Plaetze ab (s. SLOTS oben: 0 Korbnaehe/
  // Paint, 1 Top of Key/zentral, 2/3 Fluegelpaar, 4/5 Eckenpaar):
  //   rimpressure  (Center/Power-Forward-artig, attackiert den Ring)      -> 0, Paint
  //   floorgeneral (Point-Guard-artig, fuehrt Possessions)                -> 1, Top of Key
  //   fastbreak    (Slasher/Umschaltspieler, SCHUSS_NAH-lastig)           -> 2, Fluegel
  //   helpdefense  (Rotations-/Rebound-Verteidiger, kaum Fernwurf)        -> 3, Fluegel
  //   perimeter    (Winkelspieler, SCHUSS_FERN-lastig)                    -> 4, Ecke
  //   clutchshot   (reinster Distanzschuetze, hoechster SCHUSS_FERN-Bonus)-> 5, Ecke
  // Reihenfolge der vier aeusseren Rollen (fastbreak/helpdefense/perimeter/clutchshot)
  // folgt der Netto-Neigung aus BASKETBALL_POS_MOD (SCHUSS_NAH minus SCHUSS_FERN: +2/+1/
  // -5/-6) — je naeher am Ring ein Sub-Skill-Profil liegt, desto naeher am Paint-Ende der
  // vier verbleibenden Plaetze (Fluegel vor Ecke). Wing/Ecke sind sich radial fast gleich
  // (150 gegen 145 px, s. SLOTS) — hier bleibt kein starker Unterschied, nur eine klare,
  // dokumentierte statt zufaellige Zuordnung.
  //
  // NUR WIRKSAM, WENN DIE GANZE AUFSTELLUNG ECHTE ROLLEN TRAEGT (s. zuordneSlots): jeder
  // Rueckfall (Kader ohne Aufstellung, Unterzahl, doppelt vergebene Rolle) bleibt exakt
  // beim alten SCHUSS_NAH-Sortierverfahren. Insbesondere die kaderfeste Rangtreue-Sonde
  // (miss-alle-disziplinen.mjs/feldspielProbe) setzt nie eine Aufstellung (`place` bleibt
  // leer) — sie durchlaeuft diesen Zweig also nie und misst bit-identisch weiter.
  const BASKETBALL_ROLLE_SLOT={
    rimpressure:0, floorgeneral:1, fastbreak:2, helpdefense:3, perimeter:4, clutchshot:5
  };
  function bauFeldspiel(saat){
    bkNachlauf=null;
    spielzeitFeldAnwenden(); // SPIELZEIT-REGEL (30.11.): Periodendauer von Hockey/Basketball
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat);
    // Eigener Kickoff-Saatstrom, fester Versatz auf denselben Spiel-Seed (s. Kommentar bei
    // `kickoffRr` oben) -- deterministisch reproduzierbar, aber unkorreliert zu `seed`/`rr`.
    kickoffSeed=(normalisiereSaat(saat)+777777)>>>0;
    fsT=0; done=false; fsZeiger=0; fsAkt=0; fsAktMax=1; fsAktuell=null;
    lwNeuesSpiel(); // LAUFWEG-MODUL: Zustand/Zaehler je Spiel neu (WeakMap-Generation)
    tfNeuesSpiel(); // TEAMFOUL-/BONUS-MODUL
    hkVmNeu(); // 34-06: Verletzungs-Moment je Spiel neu
    fbVmNeu(); // 33-06
    bkFxNeuesSpiel(); // EFFEKT-/TON-MODUL
    bbNeuesSpiel(); // BASKETBALL-REGEL "DEFENSE" (28.11.) und Defense-Zaehler (Stufe 0)
    hkNeuesSpiel(); // HOCKEY-ROLLEN (28.11.): Regel dieses Spiels, Zaehler und Rollen (WeakMaps)
    // HOCKEY-SHOOTOUT (29.11.): gilt das zweite Format fuer dieses Spiel? Sonst bleibt alles Zeichen fuer Zeichen das Feldspiel.
    HS=null; HS_SKILL=new WeakMap();
    const hsBau=feldspielDisc==="hockey"&&hsModusAn();
    // HOCKEY KUERZER (01.12., docs/design/hockey-kuerzer-01-12.md): das Paket der Spielzeit-Regel "kurz" gilt nur im Feldspiel der Regel "rollen".
    // Ohne es (Torwart-alt, Rollen-alt, Shootout) bleiben auch die Drittel bei der alten Laenge -- kurze Drittel ohne das Paket fielen auf rho 0,71.
    hkK=(hkR&&!hsBau&&feldspielDisc==="hockey")?(spielzeitRegel().hk||null):null;
    if(feldspielDisc==="hockey"&&!hkK&&FELDSPIEL_ART.hockey.live)FELDSPIEL_ART.hockey.live.periodenDauer=SPIELZEIT_KONSTANTE.alt.hockeyDauer;
    // BASKETBALL-DREIER-SHOOTOUT (29.11.): gilt das zweite Basketball-Format fuer dieses Spiel? Sonst bleibt alles das Feldspiel.
    BD=null; BD_SKILL=new WeakMap();
    const bdBau=feldspielDisc==="basketball"&&bdAn();
    // FOOTBALL-GOAL-LINE-STAND (30.11.): gilt das zweite Football-Format fuer dieses Spiel? Sonst bleibt alles das Football-Spiel.
    GF=null; GF_SKILL=new WeakMap();
    const gfBau=feldspielDisc==="football"&&gfAn();
    // ENDSTAND-OVERLAY-WAECHTER (Broadcast-Audit Runde 2, Punkt 4, 30.09.): dasselbe
    // Einmal-Melden-Muster wie `buehneEndeGemeldet`/`bahnEndeGemeldet` (s. dort) -- ohne
    // diese Bremse wuerde updateHudFeldspiel() das #endstand-Overlay bei JEDEM Frame nach
    // `done` erneut aufbauen. Reset hier statt in reset(), aus demselben Grund wie
    // buehneEndeGemeldet/bahnEndeGemeldet: bauFeldspiel() laeuft garantiert bei jedem
    // neuen Feldspiel-Match.
    fsEndeGemeldet=false;
    fsBall={sichtbar:false,x:0,y:0}; fsPunkte=[0,0]; floats.length=0; fsLive=null; fsSchiri=null; hkPuckGleit=null;
    // LINESCORE-RESET (Broadcast-Paket A, Punkt 4): gehoert zum ABGELAUFENEN Spiel, s.
    // HIGHLIGHTS-Reset in reset() fuer dasselbe Muster.
    fsPeriodenStand=[]; fsPeriodenVorPunkte=[0,0];
    // passerPgSum/passerTgSum/passerN NEU (Korridor-Refit-Runde, Opus-Plan 10.09. Abschnitt
    // 6.1): messen den TATSAECHLICH von fkLos(off,"PASSGENAUIGKEIT") gezogenen Passer statt
    // den Kadermittelwert — genau der Unterschied, den kappa=3 zwischen "Referenzakteur der
    // Lotterie" und "Kadermittel" aufreisst (s. FELDSPIEL_ART.football.kurve.skillMittel-
    // Kommentar). scripts/miss-football-korridor.mjs liest sie ueber denselben generischen
    // fsFbLog-Mechanismus wie jede andere Kennzahl hier.
    fsFbLog=feldspielDisc==="football"?{passAtt:0,passComp:0,passInt:0,sacks:0,rushAtt:0,
      fumbles:0,fumblesLost:0,tds:0,fgAtt:0,fgMade:0,punts:0,
      passerPgSum:0,passerTgSum:0,passerN:0,
      // F1 -- EPA-MESSPUNKTE (scripts/messe-football-epa-tabelle.mjs), reine Buchfuehrung,
      // kein rr()-Aufruf: `epaZustaende` haelt JEDEN Snap als {down,toGo,spot,side} in
      // Spielreihenfolge fest (gefuellt in starteSnap(), s. dort), `epaScores` jeden
      // tatsaechlichen Punktgewinn (Touchdown/Field-Goal) als {idx,side,punkte} mit `idx`
      // = Index des Snaps in `epaZustaende`, der den Punkt erzielt hat. Aus beiden zusammen
      // zieht die Sonde "mittlere Folge-Punkte je Zustand" (EP), dieselbe Ehrlichkeit wie
      // `passerPgSum` oben. Ausserhalb der Messsonde ungelesen -- footballEpVon() liest
      // ausschliesslich die EINMAL gezogene Konstante FOOTBALL_EP_TABELLE, nicht diese Arrays.
      epaZustaende:[],epaScores:[]}:null;
    // HOCKEY-ROLLEN (Pp-Runde 28.11.): die Regel "rollen" ersetzt einzelne Rezeptzeilen (`hkR.rezept`, je Sub-Skill eine ganze
    // Zeile); die Matrix bleibt unberuehrt, ohne die Regel gilt das Rezept Zeichen fuer Zeichen.
    // HOCKEY KUERZER (05.12.): das Paket der Spielzeit-Regel "kurz" ersetzt darueber hinaus die Zeilen der geschaerften Teilwerte (`hkK.rezept`).
    const art=FB(), n=art.jeSeite, R0=(hkR&&feldspielDisc==="hockey"&&hkR.rezept&&Object.keys(hkR.rezept).length)?{...art.rezept,...hkR.rezept}:matrixRezept(art),
      R=(hkK&&hkK.rezept)?{...R0,...hkK.rezept}:R0;
    const slotListe=slotsVon(feldspielDisc);
    const gesetzt=inDisc(feldspielDisc);
    // WER GESETZT IST, SPIELT — auch wenn es weniger als n sind.
    //
    // Chris ausdruecklich: „pruefe dass man auch mit 3v6 antreten kann, das ist erlaubt
    // aber natuerlich ist man dann deutlich schwaecher." Eine unvollstaendige Aufstellung
    // ist also kein Versehen, das der Motor stillschweigend repariert, sondern eine
    // Entscheidung des Managers mit einer Folge. Ein Auffuellen nach Disziplinwert wuerde
    // ihm genau diese Entscheidung wegnehmen.
    //
    // Ein Zwischenstand dieses PRs hatte das falsch herum gebaut (auffuellen bis n), weil
    // ein Review den 3-gegen-6-Fall als Bruchstelle gemeldet hatte. Er ist keine: der
    // Motor traegt Unterzahl (nachgemessen, s. unten), sie ist nur teuer — und teuer sein
    // soll sie.
    //
    // Ohne jede Aufstellung gilt weiterhin der Rueckfall: die besten n nach
    // Disziplinwert.
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[feldspielDisc]||0)-(a.d[feldspielDisc]||0)).slice(0,n);
    const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
    // DIE GASTSEITE LIEST DIE AUFSTELLUNG GENAUSO — sonst macht dieses Rohr die beiden
    // Seiten ungleich, und Ungleichheit zwischen Heim und Gast ist genau der Fehler, gegen
    // den der Spiegeltest (scripts/miss-arena-feldspiel-spiegel.mjs) als Waechter steht.
    // Ein Overseer-Review hat den Punkt gefunden: `place` enthaelt beide Aufstellungen,
    // und slotFuer wirkt deshalb laengst auf beiden Seiten — aber die AUSWAHL, wer
    // ueberhaupt antritt, las bisher nur die Heimseite aus der Aufstellung.
    //
    // Dieselbe Regel wie oben, Unterzahl eingeschlossen: wer gesetzt ist, spielt. Ohne
    // Aufstellung die besten n wie die Heimseite (gastRueckfallReihe in 51-01; Rueckweg "alt" = `OPP.slice(0,n)`).
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===feldspielDisc);
    const gegner=(gastGesetzt.length?gastGesetzt:gastRueckfallReihe(feldspielDisc)).slice(0,n);
    // Eine Slot-Kennung, die der Motor nicht kennt, liefert stillschweigend Aufschlag 0.
    // Das passiert real: vier Disziplinen fuehren im Motor nur vier Slots, ihre
    // Themenliste im Spiel aber sechs — ein gespeicherter slotIndex 4 oder 5 zeigt dann
    // ins Leere. Ein Hinweis auf der Konsole statt eines lautlosen Nullwerts, damit der
    // naechste, der eine ausbleibende Wirkung sucht, ihn nicht erst messen muss.
    // `slotGesetzt` unterscheidet eine ECHTE Manager-Entscheidung (Aufstellungsbildschirm,
    // `place[p.n]`) vom reinen Rundlauf-Ruecfall unten (`i % slotListe.length`) — ohne
    // diese Unterscheidung sah `bestimmeTorwaerter` (dort) beide Faelle gleich aus und
    // hielt den Ruecfall-Slot faelschlich fuer eine Wahl (Fund: hockey-archetypen-probe.md).
    const slotFuer=(p,i)=>{
      const gesetzterSlot=(place[p.n]&&place[p.n].d===feldspielDisc)?place[p.n].slot:null;
      if(gesetzterSlot){
        if(!SLOTVON[gesetzterSlot]&&typeof console!=="undefined"&&console.warn){
          console.warn("[arena] Slot \""+gesetzterSlot+"\" ist in "+feldspielDisc
            +" nicht angemeldet — "+p.n+" bekommt keinen Slot-Aufschlag.");
        }
        return {sl:gesetzterSlot,gesetzt:true};
      }
      return {sl:(slotListe[i%Math.max(1,slotListe.length)]||{}).id||null,gesetzt:false};
    };
    let id=0;
    // BEIDE SEITEN GLEICH BAUEN (Chris' Fund, urspruenglich im TDM: 0:6 in 24 von 24
    // Kaempfen, weil unsere Einheiten Slot, Form und Stufe bekamen, der Gegner nur seinen
    // Disziplinwert — s. docs/BATTLE_ARENA_UEBERGABE.md Fehler #1). Im Kampf (baueEinheit)
    // und auf der Bahn (bauSpurt) laengst behoben; hier im Feldspiel stand derselbe Fehler
    // noch: `istGegner` schaltete Slot-Aufschlag, Positions-Modifier UND Intensitaet fuer
    // die Gegnerseite komplett ab. Nachgemessen per Spiegeltest (identischer Kader gegen
    // sich selbst, scripts/miss-arena-feldspiel-spiegel.mjs): der Bug erzeugt keinen dramatischen
    // Sieganteil-Ausschlag (die Wirkung ist fit-abhaengig, nicht einseitig), aber er baut
    // die zwei Seiten nachweisbar durch verschiedene Formeln — der Gegner bekam nie den
    // Aufgabe-3-Positions-Modifier (BASKETBALL_POS_MOD), egal welchen Slot er stellte.
    // Jetzt genau derselbe Aufruf fuer beide Seiten, kein `istGegner`-Sonderfall mehr.
    const bauSpieler=(p,seite,idx)=>{
      const {sl,gesetzt:slotGesetzt}=slotFuer(p,idx);
      const engP=sl?slotAufschlag(p,sl,feldspielDisc):0;
      const breitP=breitPunkteVon(p,feldspielDisc);
      let attr=mitAufschlag(gehoben(p),engP,betroffeneAttribute(sl,feldspielDisc,true),feldspielDisc);
      attr=mitAufschlag(attr,breitP,betroffeneAttribute(sl,feldspielDisc,false),feldspielDisc);
      const R2={}; for(const k in R)R2[k]=Math.round(mische({a:attr},R[k]));
      // SUB-SKILL-SONDE mit `vor` (05.12., nur Messung): Hebung VOR der Schaerfe, so wirkt sie wie eine Attribut-Hebung (geschaerft mal Faktor).
      if(SKILL_HEBUNG&&SKILL_HEBUNG.vor&&SKILL_HEBUNG.wer===p.n&&R2[SKILL_HEBUNG.skill]!=null)R2[SKILL_HEBUNG.skill]=Math.max(1,Math.min(99,R2[SKILL_HEBUNG.skill]+SKILL_HEBUNG.plus));
      if(hkK&&hkK.schaerfe&&hkK.schaerfe!==1)hkSchaerfen(R2);
      // SUB-SKILL-SONDE (Hockey-Rollen Pp-Runde 28.11., nur Messung): hebt EINEN Sub-Skill eines benannten Spielers direkt an
      // (s. subskillEinflussVon). Ohne Sonde (null) kein Unterschied.
      // HOCKEY KUERZER (01.12.): unter der Zweikampf-Schaerfe liegt die Obergrenze bei `hkK.oben` (sonst klebte die Sonde an 99).
      if(SKILL_HEBUNG&&!SKILL_HEBUNG.vor&&SKILL_HEBUNG.wer===p.n&&R2[SKILL_HEBUNG.skill]!=null)R2[SKILL_HEBUNG.skill]=Math.min(hkK&&hkK.oben>99?hkK.oben:99,R2[SKILL_HEBUNG.skill]+SKILL_HEBUNG.plus);
      // Positions-Modifier (Aufgabe 3, s. BASKETBALL_POS_MOD oben) — nur fuer Basketball
      // und nur, wenn ein Slot gesetzt ist (jede Seite bekommt einen, s. `sl` oben).
      if(feldspielDisc==="basketball"&&sl&&BASKETBALL_POS_MOD[sl]){
        const mod=BASKETBALL_POS_MOD[sl];
        for(const k in mod)if(R2[k]!=null)R2[k]=Math.max(1,Math.min(99,R2[k]+mod[k]));
      }
      // Chris' Fund (25.08.): p.d haelt nur "tdm"/"spurt" vorberechnet — fuer jede neuere
      // Disziplin (Basketball eingeschlossen) fiel das auf 0 zurueck, und `eig` bestand nur
      // noch aus den kleinen Slot-/Form-Zuschlaegen (typisch -5 bis +10 statt eines echten
      // Fertigkeitswerts). gewichtet(p.a, BASIS_JE_DISC[...]) ist dieselbe Formel, mit der
      // p.d.tdm ueberhaupt erst entstanden ist — hier live nachgerechnet statt vorgebacken.
      // Bis zum 10.09. stand hier eine Verzweigung auf `FB().spielEignung` — ein
      // Prototyp-Schalter, mit dem NUR Football seine Eignung an der Anzeige-Ordnung vorbei
      // aus p.a rechnete. Der ist weg: zwischen dem 10.09. und dem 14.11. standen Footballs
      // eigene Gewichte stattdessen in lib/player-generator/spiel-eignung-overrides.ts; seit
      // deren Rueckbau (Chris 14.11., docs/design/football-matrix-rueckkehr-14-11.md) hat
      // Football dort gar keinen Eintrag mehr und faellt wie jede andere Disziplin auf die
      // offizielle Matrix zurueck. `produktionsWert`/`p.d.football`/`BASIS_JE_DISC.football`
      // liefern damit alle dieselbe, matrixbasierte Rangfolge — eine Zeile, eine Quelle.
      const basisWert=p.d[feldspielDisc]!=null?p.d[feldspielDisc]:gewichtet(p.a,BASIS_JE_DISC[feldspielDisc]||{});
      const spielerNeu={id:id++,n:p.n,side:seite,seite,vx:0,vy:0,down:false,lunge:0,
        // groesse (Skala 1-10, s. groesseFaktor): reine ZEICHEN-Angabe fuer zeichneSprite,
        // faehrt in KEINE hier oben schon berechnete Zahl ein (eig/R2 stehen VOR dieser
        // Zeile fest) — kann also nichts an TDM/Formkarte/Slot-Rechnung aendern.
        groesse:p.groesse??null,
        eig:basisWert+engP+breitP,mutatorTreffer:mutatorTreffer(p),...R2,
        // B2a (fable-ideen-feldspiel-30-09.md §3 B2, nur der Freiwurf-Teil): Eingang der
        // Freiwurf-Formel, s. FREIWURF_KANAL bei verbucheFreiwurf. Nur Basketball rechnet
        // ihn aus; jede andere Disziplin traegt null und liest ihn nie.
        ftWert:feldspielDisc==="basketball"?mische({a:attr},FREIWURF_KANAL):null,
        // `slotId` haelt fest, AUF WELCHEN Slot dieser Spieler gesetzt wurde — bisher
        // wurde die Rolle nur zum Berechnen des Aufschlags gebraucht und danach
        // weggeworfen. Der Torwart ist aber ein Slot, kein Attributwert: der Motor muss
        // spaeter noch wissen, wer im Tor steht (s. bestimmeTorwaerter).
        slotId:sl, slotGesetzt, torwart:false,
        // Nach einem Bodycheck: `taumeltBis` bremst, `downBis` legt kurz hin. Beide in
        // Spielzeit (fsT), beide ausserhalb von Hockey immer 0 und damit wirkungslos.
        taumeltBis:0, downBis:0,
        // REINE ZEICHEN-FELDER fuer den Bodycheck-Aufprall (s. HK_CHECK_VIS/versucheSteal).
        // Keine Formel liest sie, ausserhalb von Hockey setzt sie nichts.
        wuchtVis:0, wuchtZielX:0, wuchtZielY:0,
        // Dasselbe fuer den leichten Stockcheck (s. HK_STEAL_VIS/versucheSteal,
        // Erfolgszweig ohne Koerpereinsatz). Ebenfalls reine Zeichnung.
        steckVis:0, steckZielX:0, steckZielY:0,
        // PUSTE (s. FELDSPIEL_ART.hockey.puste). `pusteMax` bleibt 0, wo die Disziplin
        // kein Puste-Rezept fuehrt — dann ist jede Puste-Zeile im Motor wirkungslos.
        // `pusteMin` haelt den TIEFSTEN Stand des Spiels fest (fuer die Abnahme: ein
        // Spieler, der einmal leer war und sich wieder gefangen hat, sieht am Ende aus
        // wie einer, der nie leer war). `weg` ist die gelaufene Strecke in Pixeln.
        puste:pusteMaxVon(R2), pusteMax:pusteMaxVon(R2), pusteMin:pusteMaxVon(R2), weg:0,
        // Strafbank: `strafeBis` ist der Zeitpunkt (Spielzeit fsT), ab dem er wieder
        // aufs Eis darf, `strafminuten` die Statistikspalte. Ausserhalb von Hockey
        // bleiben beide 0 — `aufDemEis` liest dann immer true.
        strafeBis:0, strafminuten:0,
        // Laufende Schusssequenz (s. HOCKEY_SCHUSS/hockeySchussPhase). null = kein Schuss.
        schussSeit:null, schussArt:null,
        punkte:0,rebounds:0,steals:0,bloecke:0,verluste:0,assists:0,
        // Nur Hockey: A1/A2 getrennt gezaehlt (s. loeseHockeySchuss/feldspielWert) — der
        // NHL Game Score gewichtet eine erste Vorlage hoeher als eine zweite (0,7 gegen
        // 0,55), `assists` bleibt die Summe fuer Boxscore/Anzeige unveraendert.
        assists1:0,assists2:0,
        // NUR HOCKEY: aufsummierte Torwahrscheinlichkeit (pTor) jedes Schusses, der aufs
        // Tor kam (K3, hockey-naechster-hebel-recherche-fable.md 3.3). Ausserhalb von
        // Hockey immer 0 und ungelesen (feldspielWert liest u.xg nur im Hockey-Zweig).
        xg:0,
        // NUR BASKETBALL: aufsummierte Trefferwahrscheinlichkeit (technik) jedes Feldkorb-
        // versuchs (K3-Analog, s. wirf()/feldspielWert). Ausserhalb von Basketball immer 0
        // und ungelesen.
        xp:0,
        // NUR BASKETBALL (B1 -- Gravity-Assist Stufe 1, s. wirf()/loeseFlugAuf/
        // feldspielWert): Anzahl der gefallenen Feldkoerbe eines Mitspielers, bei denen
        // dieser Spieler SELBST nicht geworfen hat, aber sein Verteidiger im Abwurfmoment
        // naeher an der Hilfe-/Ball-Position stand als an ihm. Ausserhalb von Basketball
        // immer 0 und ungelesen.
        gravityAssist:0,
        checks:0,saves:0,gegentore:0,
        fouls:0,freiwuerfe:0,freiwurfTreffer:0,feldwuerfe:0,feldwuerfeTreffer:0,
        // NUR FOOTBALL: Yards nach Quelle getrennt (feldspielWert unten), wie eine reale
        // Box-Score-Zeile. Ausserhalb von Football immer 0 und ungelesen.
        passYards:0,laufYards:0,fangYards:0,
        // NUR FOOTBALL (F1 -- EPA statt Yards, s. footballDownWeiter/vollziehFootballErgebnis):
        // aufsummierte Expected-Points-Added, aus Passer-/Receiver-Split, vollem Laeufer-
        // Kredit, negativer Defensiv-Gutschrift (Tackler/Rusher/Interceptor) und Punter-
        // Feldpositionswert. Ausserhalb von Football immer 0 und ungelesen.
        epa:0,
        x:0,y:0};
      if(feldspielDisc==="hockey"||((feldspielDisc==="football"||feldspielDisc==="basketball")&&dsAn()))kontaktSpielerMap.set(spielerNeu,p); // 34-04, 33-04, 34-05: Charakter, Attribute und Beziehungen fuer den Streit (WeakMap, kein Spielerfeld)
      // BASKETBALL-REGEL "DEFENSE" (28.11.): Antizipation der Help Defense -- zweites Rezept auf denselben Attributen
      // (inkl. Slot-/Form-Aufschlag), in der WeakMap statt am Spielerobjekt (Fingerabdruck).
      if(bbR)bbDef(spielerNeu).antiz=mische({a:attr},bbR.antiz);
      // BASKETBALL-REBOUND "KRAFT" (19.12.): Power/Health-Anteil des Rebound-Mischwerts (WeakMap, kein Spielerfeld).
      if(bbKraft)BB_REBOUND.set(spielerNeu,mische({a:attr},bbKraft.rezept));
      // HOCKEY-ROLLEN (28.11.): KOERPER (Primaerweg der Defensive) -- zweites Rezept auf denselben Attributen, WeakMap.
      if(hkR)hkDef(spielerNeu).koerper=mische({a:attr},hkR.koerper)+(SKILL_HEBUNG&&SKILL_HEBUNG.wer===p.n&&SKILL_HEBUNG.skill==="KOERPER"?SKILL_HEBUNG.plus:0);
      // HOCKEY KUERZER (05.12.): die Eignung, an der die stetige Torwart-Basis abliest (`hkK.twEig`) -- dieselbe Eignung wie `eig`, aber aus den
      // Attributen, mit denen er tatsaechlich spielt (Messhebel und Mutator wie bei den Teilwerten). WeakMap, kein Feld am Spieler.
      if(hkK&&hkK.twEig){ const W=BASIS_JE_DISC.hockey||{}; HK_TW_EIG.set(spielerNeu,spielerNeu.eig+gewichtet(gehoben(p),W)-gewichtet(p.a,W)); }
      // HOCKEY-SHOOTOUT (29.11.): die vier Kanaele des Budget-Rezepts auf denselben Attributen (inkl. Aufschlag), WeakMap.
      if(hsBau)HS_SKILL.set(spielerNeu,hsSkillVon(attr));
      // BASKETBALL-DREIER-SHOOTOUT (29.11.): die vier Kanaele des Budget-Rezepts auf denselben Attributen, WeakMap.
      if(bdBau)BD_SKILL.set(spielerNeu,bdSkillVon(attr));
      // FOOTBALL-GOAL-LINE-STAND (30.11.): die fuenf Kanaele des Budget-Rezepts auf denselben Attributen, WeakMap.
      if(gfBau)GF_SKILL.set(spielerNeu,gfSkillVon(attr));
      hkVmSpieler(spielerNeu,p,R2); // 34-06
      fbVmSpieler(spielerNeu,p,R2); // 33-06
      return spielerNeu;
    };
    FSTEAM=[mine.map((p,i)=>bauSpieler(p,0,i)), gegner.map((o,i)=>bauSpieler(o,1,i))];
    FSTEAM.forEach((team,side)=>team.forEach((u,i)=>{
      const p=fsIdlePos(side,i,team.length); u.x=p.x; u.y=p.y;
    }));
    // HOCKEY-SHOOTOUT (29.11.): eigener Baupfad -- der ganze Ablauf steht danach fest, stepFeldspiel spielt ihn ab.
    if(hsBau){ hsBauen(); return; }
    if(bdBau){ bdBauen(); return; } // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(gfBau){ gfBauen(); return; } // FOOTBALL-GOAL-LINE-STAND (30.11.)

    // FELDSPIEL LAEUFT AB HIER LIVE, wenn die Disziplin einen `live`-Block traegt (Chris'
    // Entscheidung: Feldspiel soll sich wie Kampf/Bahn anfuehlen — Ereignisse entstehen
    // beim Zusehen, nicht vorab feststehend). Basketball war am 25.08. der erste Umzug
    // (initFeldspielLive/stepFeldspielLive, damals nur fuer diese eine Disziplin
    // geschrieben) — Hockey ist am 02.09. gefolgt, Football am 03.09.; beide haengen
    // heute am selben `art.live`-Zweig, mit eigenen istHockey()/istFootball()-
    // Verzweigungen im Live-Motor selbst. Tennis ist stattdessen auf die Buehne
    // umgezogen (:4750) und durchlaeuft bauFeldspiel ueberhaupt nicht mehr.
    if(art.live){ initFeldspielLive(art); return; }

    // ALLE ZUEGE VORAB DURCHRECHNEN — dieselbe Ehrlichkeit wie Buehne: der Spielstand
    // steht fest, bevor die Enthuellung beginnt.
    //
    // STAND 10.09.: dieser Durchlauf faehrt fuer KEINE Disziplin mehr. Nicht Tennis'
    // Umzug auf die Buehne (03.09., 15:10 UTC) hat das bewirkt — Football lief hier bis
    // zum selben Nachmittag noch durch —, sondern Footballs eigene Live-Migration rund
    // zwei Stunden spaeter (03.09., 17:12 UTC); Hockey war schon am 02.09. gegangen.
    // NICHT LOESCHEN: der Block bleibt die Naht fuer eine spaetere Vorab-Disziplin (und
    // das Denkduell-Muster), nur die Beschriftung war falsch.
    fsZuege=[];
    const gesamtZuege=art.zuegeJeSeite*2;
    let amBall=0; // 0 oder 1, wer beginnt
    for(let z=0;z<gesamtZuege;z++){
      const team=FSTEAM[amBall], gegnerTeam=FSTEAM[1-amBall];
      // AUFBAU statt Reihum — wer den Zug einleitet, war bisher schlicht team[z%n], also
      // voellig unabhaengig vom eigenen Wert. Jetzt gewichtet nach AUFBAU: ein Spielmacher
      // hat den Ball haeufiger in der Hand als jemand, dessen Matrix dort nichts hergibt.
      const anspieler=gewichtetesLos(team,"AUFBAU");
      const verteidiger=gewichtetesLos(gegnerTeam,"ABWEHR");
      // TEAMGEIST — ERST TEAM-DURCHSCHNITT, DANN VERWORFEN. Ein Durchschnitt ueber
      // sechs Spieler verduennt jede Messung: hebt einflussVon() EINEN Spieler um 15,
      // bewegt das den Sechser-Schnitt nur um 2,5 — egal wie hoch der Koeffizient steht,
      // das Signal bleibt schwach. Jetzt zaehlt TEAMGEIST des Ballfuehrers selbst (seine
      // eigene Spielverbindung, wenn ER am Ball ist) — dasselbe Prinzip wie ueberall
      // sonst in diesem Entwurf: der Beitrag haengt an der Person, nicht am Teamschnitt.
      const ermued=1-Math.max(0,(60-anspieler.AUSDAUER))*0.003*(z/Math.max(1,gesamtZuege-1));
      const aufbauChance=Math.min(0.94,Math.max(0.20,
        0.50+(anspieler.AUFBAU-verteidiger.ABWEHR)*0.0035+anspieler.TEAMGEIST*0.0060))*Math.max(0.5,ermued);
      const eintrag={seite:amBall,spieler:anspieler,verteidiger,art:"steal",punkte:0,passgeber:null,zug:null};
      if(rr()>=aufbauChance){
        eintrag.art="steal"; verteidiger.steals++; anspieler.verluste++;
        amBall=1-amBall; fsZuege.push(eintrag); continue;
      }
      // DER PASS. Vorher endete jeder Zug beim Ballfuehrer selbst — kein Zuspiel, keine
      // Assists, nichts, das "den Ball hin- und herspielen" sichtbar machte. Jetzt gibt
      // der Aufbauspieler den Ball oft an den besten Abschluss-Spieler im Team weiter
      // (ABSCHLUSS war bis hierhin ein Wert, der berechnet, aber NIE gelesen wurde — tote
      // Kalibriermasse, jetzt hat er eine Aufgabe). Faellt der Korb, bekommt der
      // Passgeber den Assist.
      //
      // SPIELZUEGE: bevor der normale Passempfaenger (nach ABSCHLUSS) gelost wird,
      // prueft die Simulation der Reihe nach jeden in art.spielzuege deklarierten Zug —
      // eine Veredelung DIESES Passes, kein eigener Ereignistyp (docs/
      // ARENA_INTERAKTION_KONZEPT.md, Abschnitt "Spielzüge"). Der erste, der auslöst,
      // gewinnt; sein Finisher wird über die zugeigene Rolle gelost (z. B. ZWEITCHANCE
      // beim Alley-Oop), nicht über ABSCHLUSS wie beim Normalpass.
      let ballfuehrer=anspieler, passgeber=null, zug=null;
      if(team.length>1){
        const passChance=Math.min(0.75,Math.max(0.20,0.35+anspieler.AUFBAU*0.0030));
        if(rr()<passChance){
          const mitspieler=team.filter(x=>x!==anspieler);
          for(const key in (art.spielzuege||{})){
            const sz=art.spielzuege[key];
            const kandidat=gewichtetesLos(mitspieler,sz.rolle);
            if(rr()<sz.neigung(anspieler,kandidat)){
              zug=key; ballfuehrer=kandidat; passgeber=anspieler; break;
            }
          }
          if(!zug){
            ballfuehrer=gewichtetesLos(mitspieler,"ABSCHLUSS");
            passgeber=anspieler;
          }
        }
      }
      eintrag.spieler=ballfuehrer; eintrag.passgeber=passgeber; eintrag.zug=zug;
      const szDef=zug?art.spielzuege[zug]:null;
      // Spielzuege sind Nahdistanz-Kombinationen — ein Alley-Oop von der Dreierlinie
      // gibt es nicht, ein Field Goal ist semantisch etwas anderes als ein Deep Ball.
      const fernwurf=szDef?false:(rr()<art.fernAnteil);
      const technik=szDef ? szDef.abschluss(passgeber,ballfuehrer)
        : Math.min(0.92,0.16+ballfuehrer.TECHNIK*0.0050+ballfuehrer.TEAMGEIST*0.0060
          -(fernwurf?0.10:0));
      if(rr()<technik){
        const pkt=fernwurf?art.punkteFern:art.punkteNah;
        eintrag.art="treffer"; eintrag.punkte=pkt; eintrag.fern=fernwurf;
        ballfuehrer.punkte+=pkt; fsPunkte[amBall]+=pkt;
        if(passgeber)passgeber.assists++;
        amBall=1-amBall;
      } else {
        // ZWEITCHANCE vs. ABWEHR: wer sammelt den verpassten Abschluss auf.
        const rebounder=gewichtetesLos(team,"ZWEITCHANCE");
        const chance=Math.min(0.85,Math.max(0.15,
          0.45+(rebounder.ZWEITCHANCE-verteidiger.ABWEHR)*0.0035));
        if(rr()<chance){
          eintrag.art="rebound"; rebounder.rebounds++; eintrag.fern=fernwurf; eintrag.rebounder=rebounder;
          // Ballbesitz bleibt beim Team — derselbe Zugindex zaehlt nicht doppelt gegen
          // das Kontingent, aber fuer die Enthuellung ist es ein eigenes Ereignis.
        } else {
          eintrag.art="block"; verteidiger.bloecke++; eintrag.fern=fernwurf;
          amBall=1-amBall;
        }
      }
      fsZuege.push(eintrag);
    }
  }

  // WAS BISHER ENTHUELLT IST — nicht, was am Ende herauskommt. Das alte Vorab-Modell (oben,
  // seit Footballs Live-Migration (03.09.) fuer KEINE Disziplin mehr aktiv, s. Kommentar
  // bei der Vorab-Schleife) rechnet die ganze Partie im Voraus durch
  // und schreibt dabei direkt in die Spielerobjekte (punkte, assists, rebounds, steals,
  // bloecke, verluste) und in fsPunkte: bequem zum Bauen, aber als Anzeige wären es
  // Spoiler — genau der Fehler, der im Denkduell schon einmal behoben wurde (u.vorteil
  // statt u.verlauf[u.aktuell]). Jede Stelle, die live etwas anzeigt (Score, Kader-Panel,
  // Spielerzeile auf dem Feld), fragt deshalb HIER nach statt die Objektfelder direkt zu
  // lesen — nur bis fsZeiger, dem Stand der Enthuellung.
  //
  // Fuer die Basketball-Live-Engine (unten) ist dieselbe Funktion ein reiner Mitschnitt:
  // logZug() haengt jedes Ereignis an, sobald es passiert, und haelt fsZeiger dabei
  // deckungsgleich mit fsZuege.length — "bisher enthuellt" ist dort automatisch "alles".
  // Ein Feldname weicht ab: die Live-Engine traegt den Rebounder als e.spieler statt
  // e.rebounder (logZug(...,"rebound",{spieler:gewinner})), daher der Fallback unten.
  function fsBisher(){
    const team=[0,0], spieler=new Map();
    const s=(u)=>{ if(!spieler.has(u.id))spieler.set(u.id,{punkte:0,assists:0,rebounds:0,steals:0,bloecke:0,verluste:0,fouls:0,feldwuerfe:0,feldwuerfeTreffer:0});
      return spieler.get(u.id); };
    for(const e of fsZuege.slice(0,fsZeiger)){
      if(e.art==="treffer"){
        team[e.seite]+=e.punkte; s(e.spieler).punkte+=e.punkte;
        if(e.passgeber)s(e.passgeber).assists++;
        // Zweite Vorlage (nur Hockey, s. loeseHockeySchuss/merkeBeruehrung) — sonst
        // zeigt die Live-Enthuellung eine Vorlage weniger als am Ende im Boxscore steht.
        if(e.zweitpassgeber)s(e.zweitpassgeber).assists++;
        // FG-ZAEHLUNG (Chris' Fund: "Trefferquote als FG 3/6 im Boxscore"): ein Freiwurf
        // (e.freiwurf, s. verbucheFreiwurf) ist kein Feldwurf-Versuch, zaehlt hier also
        // NICHT mit — real-basketball-konform (FT% und FG% sind getrennte Statistiken).
        if(!e.freiwurf){ s(e.spieler).feldwuerfe++; s(e.spieler).feldwuerfeTreffer++; }
      }
      else if(e.art==="rebound") s(e.rebounder||e.spieler).rebounds++;
      else if(e.art==="block"){ s(e.verteidiger).bloecke++; s(e.spieler).feldwuerfe++; } // geblockter Versuch zaehlt als FGA
      else if(e.art==="fehlwurf") s(e.spieler).feldwuerfe++;
      else if(e.art==="steal"){ s(e.verteidiger).steals++; s(e.spieler).verluste++; }
      else if(e.art==="turnover") s(e.spieler).verluste++; // eigener Fehlpass, s. passeAb — kein Steal-Gutschrift fuer einen Verteidiger
      // Fouls: keine eigene Box-Score-Spalte (die Wertungstabelle hat feste 6 Spalten,
      // geteilt mit Kampf — s. Bericht, bewusst nicht angefasst), aber fuer Feed/Debug
      // mitgezaehlt, gleiches Muster wie die anderen Zaehler. Ein gefoulter FEHLWURF (kein
      // and-eins) hat keinen eigenen "fehlwurf"-Eintrag (der Pfiff ersetzt ihn komplett,
      // s. loeseFlugAuf) — zaehlt hier trotzdem als FGA, echtem Basketball-Boxscore-Verhalten
      // entsprechend.
      else if(e.art==="foul"){ s(e.verteidiger).fouls++; if(!e.undEins&&!e.ohneWurf)s(e.spieler).feldwuerfe++; }
    }
    return {team,spieler};
  }

