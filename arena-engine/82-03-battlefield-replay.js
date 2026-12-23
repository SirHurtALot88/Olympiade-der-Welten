  // ===================================================================================
  // DAS REPLAY — die sichtbare Arena spielt das fertige Gefecht ab (02.11.).
  //
  // Alle vier Teams stehen gleichzeitig auf demselben Feld und kaempfen gleichzeitig an allen drei
  // Orten; nur WER WEN TRIFFT, WER FAELLT und WER WELCHEN ORT NIMMT, steht vorher fest (das
  // Protokoll aus bfffaGefecht). Nichts davon wird hier gewuerfelt — die Anzeige zeigt genau den
  // Kampf, den die Liga bucht. stepSim() leitet im Pod mit Replay hierher um (s. dort), das Duell
  // erreicht diesen Code nie (KP.pod gibt es nur im Pod).
  //
  // Zeitachse in Kampfsekunden: zuerst ANMARSCH (die Kaempfer laufen aus ihren Ecken an ihre Orte),
  // dann je Takt BFFFA.taktSek. Die Schlaege eines Taktes sind ueber den Takt verteilt (fester
  // Versatz je Kaempfer, kein Wurf), K.o.s, Eroberungen und Punkte fallen ans Taktende.
  const BF_REPLAY_ANMARSCH=6, BF_REPLAY_TEMPO=95;
  let bfPodSpuren=[];
  function bfPodReplayStarten(g){
    if(!KP||!KP.pod)return;
    KP.pod.replay={g, takt:0, erledigt:new Set(), ende:BF_REPLAY_ANMARSCH+g.gespielt*bfPodTaktSek()};
    // Derselbe fuenfte Platzierungsschluessel wie bei der Buchung (bfPodPlatzierungAus `zusatz`).
    KP.pod.zusatz=g.teamWert.slice();
    // Mit Buendnis (23.12.) gilt ein hoeheres Punktelimit: die Anzeige nennt das Ziel der Rechnung.
    if(g.takte.some(x=>x.bund))KP.punkteZumSieg=BFB.punkteZumSieg;
    bfPodSpuren=[];
    g.kaempfer.forEach((k,i)=>{ const u=U[i]; if(u){ u.bfIdx=i; u.bfAnteil=g.anteil[k.n]||0; u.tgt=null; u.bfHp=1; u.bfRespawnT=null; } });
  }
  const bfPodReplayAktiv=()=>!!(KP&&KP.pod&&KP.pod.replay);
  // Wo ein Kaempfer an einem Ort steht: links (Seite 0/2) oder rechts (1/3) vom Ort, auf der Hoehe
  // seiner Ecke versetzt, wenn ein zweites Team von derselben Seite dort steht; die Kameraden in
  // einem Raster nach aussen (zwei Reihen), damit sich Figuren und Namen nicht decken.
  function bfPodReplayPlatz(u,ort,stand){
    if(bfIstD5(bfPodFormat()))return bfd5ReplayPlatz(u,ort,stand);
    const o=KP.orte[ort];
    const amOrt=(x)=>x.bfIdx!=null&&!x.down&&stand.k[x.bfIdx]&&stand.k[x.bfIdx].ort===ort;
    const am=U.filter(x=>x.side===u.side&&amOrt(x));
    const nebenan=U.some(x=>x.side!==u.side&&x.side%2===u.side%2&&amOrt(x));
    const j=Math.max(0,am.indexOf(u)), m=Math.max(1,am.length);
    const sx=u.side%2===0?-1:1, cy=nebenan?(u.side<2?-1:1)*36:0;
    const reihen=m>1&&!nebenan?2:1, spalte=Math.floor(j/reihen), reihe=j%reihen;
    const y=o.y+cy+(reihen>1?(reihe-0.5)*58:0);
    return {x:o.x+sx*(92+spalte*60), y:Math.max(40,Math.min(H-30,y))};
  }
  // Zeitpunkt eines Ereignisses im Takt (Anteil): Schlaege verteilt, ein Buendnis gilt ab Taktbeginn, alles andere faellt ans Taktende.
  const bfPodIstSchlag=(e)=>e.typ==="treffer"||e.typ==="schwachstelle"||e.typ==="daneben"||e.typ==="leer"||e.typ==="verrat";
  const bfPodEreignisZeit=(e)=>bfPodIstSchlag(e)?0.12+0.66*((e.wer*0.6180339887)%1):e.typ==="bund"||e.typ==="bundende"?0.04:0.9;
  function bfPodReplaySchritt(dt){
    const R=KP.pod.replay, g=R.g, D=bfPodTaktSek();
    // Laufender Takt (0 = Anmarsch) und der Stand, auf den die Figuren gerade zulaufen.
    const takt=t<BF_REPLAY_ANMARSCH?0:Math.min(g.gespielt,1+Math.floor((t-BF_REPLAY_ANMARSCH)/D));
    const standVor=takt<=1?g.start:g.takte[takt-2];
    const imTakt=takt>=1?g.takte[takt-1]:null;
    const taktStart=BF_REPLAY_ANMARSCH+(takt-1)*D, anteilTakt=takt>=1?Math.max(0,Math.min(1,(t-taktStart)/D)):0;
    // 1) BEWEGUNG: jeder Stehende laeuft an seinen Platz (unterwegs: an den Zielort).
    for(const u of U){
      if(u.bfIdx==null)continue;
      u.lunge=Math.max(0,(u.lunge||0)-dt);
      if(u.down)continue;
      const k=standVor.k[u.bfIdx];
      const ort=k.ort!=null?k.ort:k.nach;
      // FUENF PUNKTE (17.11.): wer an der Basis steht (Start, nach dem Respawn), laeuft zu seiner Ecke.
      const d5=bfIstD5(bfPodFormat());
      if(ort==null&&!(d5&&k.basis))continue;
      // KAMPF-ROLLEN (82-06): auf den gerechneten Platz dieses Takts (dort fallen die Schlaege).
      const krP=imTakt&&imTakt.plaetze&&imTakt.plaetze[u.bfIdx];
      if(krP)KR_AM_PLATZ.add(u); else KR_AM_PLATZ.delete(u);
      const ziel=krP?krBfLeinwand(KP.orte[krP.ort],krP):ort==null?bfd5BasisFuer(u):bfPodReplayPlatz(u,ort,{k:standVor.k.map(x=>({ort:x.ort!=null?x.ort:x.nach}))});
      const tempo=d5?BF_D5.replayTempo:BF_REPLAY_TEMPO;
      const ddx=ziel.x-u.x, ddy=ziel.y-u.y, weg=Math.hypot(ddx,ddy), schritt=tempo*dt;
      if(weg>0.5){ const f=Math.min(1,schritt/weg); u.x+=ddx*f; u.y+=ddy*f; u.vx=ddx/weg*tempo; u.vy=ddy/weg*tempo; }
      else { u.vx=0; u.vy=0; }
    }
    // 1b) TICKER (28.11., "domination5frei"): beginnt an einem Ort ein Kampf mit drei oder vier Teams, meldet ihn der Ticker
    // einmal ("Dreikampf an der Mitte"). Reine Anzeige aus dem Protokoll des Taktes.
    if(imTakt&&KP.pod.format==="domination5frei"&&R.kampfGemeldet!==takt){
      R.kampfGemeldet=takt;
      const seitenAm=(st)=>KP.orte.map((_,oi)=>[...new Set(st.k.map((x,i)=>!x.raus&&x.ort===oi?g.kaempfer[i].side:null).filter(x=>x!=null))]);
      const jetzt=seitenAm(imTakt), vorher=seitenAm(standVor);
      jetzt.forEach((sd,oi)=>{ if(sd.length>=3&&vorher[oi].length<3)
        feedEreignis(KP.orte[oi].besitz!=null?KP.orte[oi].besitz:sd[0],(sd.length===3?"Dreikampf":"Vierkampf")+" an "+(bfPodOrtName(oi)==="Mitte"?"der Mitte":"Punkt "+bfPodOrtName(oi))+": "+sd.map(kampfTeamName).join(", ")+"."); });
    }
    // 2) DIE SCHLAEGE DIESES TAKTES, jeder zu seinem festen Zeitpunkt im Takt.
    if(imTakt){
      imTakt.ereignisse.forEach((e,ei)=>{
        const schl=R.takt+":"+(takt)+":"+ei;
        if(R.erledigt.has(schl))return;
        const zeitpunkt=bfPodEreignisZeit(e);
        if(anteilTakt<zeitpunkt)return;
        R.erledigt.add(schl);
        bfPodReplayEreignis(e,g);
      });
    }
    // 3) ORTE UND PUNKTE: vom Stand vor dem Takt zum Stand danach, gleitend.
    if(imTakt){
      KP.orte.forEach((o,i)=>{
        const a=standVor.orte[i], b=imTakt.orte[i];
        o.besitz=anteilTakt>=0.9?b.besitz:a.besitz;
        if(anteilTakt>=0.9){ o.erobertVon=b.erobertVon; o.fortschritt=b.fortschritt; }
        else if(a.erobertVon!=null&&a.erobertVon===b.erobertVon){ o.erobertVon=a.erobertVon; o.fortschritt=a.fortschritt+(b.fortschritt-a.fortschritt)*anteilTakt/0.9; }
        else if(b.erobertVon!=null&&a.besitz===b.besitz){ o.erobertVon=b.erobertVon; o.fortschritt=b.fortschritt*anteilTakt/0.9; }
        else { o.erobertVon=a.erobertVon; o.fortschritt=a.fortschritt; }
      });
      for(let s=0;s<KP.punkte.length;s++)KP.punkte[s]=standVor.punkte[s]+(imTakt.punkte[s]-standVor.punkte[s])*anteilTakt;
    }
    for(const sp of bfPodSpuren)sp.life-=dt;
    bfPodSpuren=bfPodSpuren.filter(sp=>sp.life>0);
    // 4) ENDE: der Endstand ist exakt der des Gefechts (Platzierung liest KP/U).
    if(t>=R.ende){
      const last=g.takte[g.gespielt-1]||g.start;
      for(const e of (g.takte.flatMap((tk,ti)=>tk.ereignisse.map((x,ei)=>({x,schl:R.takt+":"+(ti+1)+":"+ei})))))
        if(!R.erledigt.has(e.schl)){ R.erledigt.add(e.schl); bfPodReplayEreignis(e.x,g,true); }
      KP.orte.forEach((o,i)=>{ o.besitz=last.orte[i].besitz; o.erobertVon=last.orte[i].erobertVon; o.fortschritt=last.orte[i].fortschritt; });
      for(let s=0;s<KP.punkte.length;s++){ KP.punkte[s]=last.punkte[s]; KP.pod.rausT[s]=last.rausTakt[s]==null?null:last.rausTakt[s]*D; }
      U.forEach(u=>{ if(u.bfIdx!=null&&g.kaempfer[u.bfIdx].raus&&!u.down)u.down=true; });
      finish();
    }
    updateHud();
  }
  // EIN EREIGNIS DES PROTOKOLLS SICHTBAR MACHEN. `still`: nur den Zustand nachziehen (Endstand),
  // keine Spuren und keine Schwebeschrift.
  function bfPodReplayEreignis(e,g,still){
    const U_=(i)=>U.find(u=>u.bfIdx===i)||null;
    const name=(s)=>kampfTeamName(s);
    switch(e.typ){
      // BATTLEFIELD-BUND (23.12., 82-07): Buendnis, Ende, Verrat (der Stich selbst wird wie ein Treffer gebucht).
      case "bund": if(!still)feed(e.a,"Bündnis: "+name(e.a)+" und "+name(e.b)+" gemeinsam gegen "+name(e.gegen)+".",true,undefined,"bund"); break;
      case "bundende": if(!still)feedEreignis(e.a,"Das Bündnis von "+name(e.a)+" und "+name(e.b)+" läuft aus."); break;
      case "verrat": case "treffer": case "schwachstelle": {
        const A=U_(e.wer), Z=U_(e.ziel); if(!A||!Z)break;
        const k=g.kaempfer[e.ziel], anteil=e.wucht/Math.max(1e-9,k.stand0), d=anteil*Z.max, hpVorher=Z.hp;
        Z.hp=Math.max(1,Z.hp-d); A.st.dmg+=d; Z.st.tank+=d; A.tgt=Z;
        if(!still){
          A.lunge=0.16;
          if(e.typ==="verrat")feed(e.side,"Verrat! "+A.n+" ("+name(e.side)+") fällt "+Z.n+" ("+name(e.opfer)+") in den Rücken. Das Bündnis ist gebrochen.",true,undefined,"verrat");
          bfPodSpuren.push({x1:A.x,y1:A.y,x2:Z.x,y2:Z.y,farbe:kampfSeitenFarbe(A.side),life:0.5,dick:e.typ!=="treffer"});
          schwebe({x:Z.x,y:Z.y-26,txt:"−"+Math.round(d),life:.9,crit:e.typ==="schwachstelle"});
          blutTreffer(A,Z,hpVorher,e.typ==="schwachstelle"); // BLUT-EFFEKTE (07.12.): reine Anzeige, s. 70-01
        }
        break;
      }
      case "daneben": { const A=U_(e.wer), Z=U_(e.ziel); if(A&&Z&&!still){ A.lunge=0.16; A.tgt=Z;
        bfPodSpuren.push({x1:A.x,y1:A.y,x2:Z.x+18,y2:Z.y-14,farbe:kampfSeitenFarbe(A.side),life:0.35,dick:false}); } break; }
      case "leer": { const Z=U_(e.ziel); if(Z&&!still)schwebe({x:Z.x,y:Z.y-40,txt:"ausgewichen",life:.8}); break; }
      case "position": { const Z=U_(e.wer); if(Z&&!still)schwebe({x:Z.x,y:Z.y-40,txt:"stellt sich klug",life:.9,skill:true}); break; }
      case "atem": { const Z=U_(e.wer); if(Z){ Z.hp=Math.max(1,Math.round(Z.max*0.02)); if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"letzter Atem",life:1.1,crit:true});
        feedEreignis(Z.side,Z.n+" bleibt mit letzter Kraft stehen."); } } break; }
      case "ko": {
        const Z=U_(e.ziel), A=e.wer!=null?U_(e.wer):null; if(!Z||Z.down)break;
        if(!still)blutTod(A,Z); // BLUT-EFFEKTE (07.12.): reine Anzeige, einmal je K.o. (auch wenn schalteAus() folgt)
        Z.hp=0;
        if(bfIstD5(bfPodFormat())&&!still)Z.bfRespawnT=t+BF_D5.respawnTakte*BF_D5.taktSek;
        // FUENF PUNKTE (17.11.): mit Respawn ist ein K.o. kein Ausscheiden -- eigene, leise Buchung
        // statt schalteAus() (dessen Texte "ist ausgeschieden"/"kann nicht mehr weiter" waeren falsch).
        if(A&&!still&&bfIstD5(bfPodFormat())){
          Z.down=true; Z.st.tode++; A.st.ko++; A.st.koAnteil+=1; 
          feedRoutine(Z.side,Z.n+" fällt gegen "+A.n+" — in "+Math.round(BF_D5.respawnTakte*BF_D5.taktSek)+" s zurück an der Ecke, mit weniger HP.");
          schwebe({x:Z.x,y:Z.y-40,txt:"K.o.",life:.9,crit:true});
        }
        else if(A&&!still)schalteAus(Z,A);
        else { Z.down=true; Z.st.tode++; if(A){A.st.ko++; A.st.koAnteil+=1;} }
        break;
      }
      case "team-raus": if(!still)feed(e.side,name(e.side)+" ist ausgeschieden — seine Orte fallen auf neutral.",true,undefined,"kontrollpunkt"); break;
      case "erobert": if(!still)feed(e.side,name(e.side)+" übernimmt Punkt "+bfPodOrtName(e.ort)+(KP.pod.format==="domination5frei"&&e.ort===BF_D5F.mitte?" — die Mitte zählt doppelt.":"."),true,undefined,"kontrollpunkt"); break;
      // FUENF PUNKTE (17.11.): Respawn -- er steht an seiner Ecke wieder auf (still: nur Zustand).
      case "respawn": { const Z=U_(e.wer); if(Z){ const f=e.hp!=null?e.hp:1; Z.down=false; Z.hp=Math.max(1,Z.max*f); Z.bfHp=f; Z.bfRespawnT=null; const b=bfd5BasisFuer(Z); Z.x=b.x; Z.y=b.y;
        if(!still){ schwebe({x:Z.x,y:Z.y-40,txt:"zurück · "+Math.round(f*100)+" % HP",life:1.1});
          if(f<1)feedRoutine(Z.side,Z.n+" ist zurück im Spiel, mit nur noch "+Math.round(f*100)+" % der HP."); } } break; }
      default: break;
    }
  }
  function zeichneBfPodSpuren(){
    if(!bfPodSpuren.length)return;
    ctx.save();
    for(const sp of bfPodSpuren){
      ctx.globalAlpha=Math.max(0,Math.min(1,sp.life/0.5))*.85;
      ctx.strokeStyle=sp.farbe; ctx.lineWidth=sp.dick?3.5:2; ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(sp.x1,sp.y1); ctx.lineTo(sp.x2,sp.y2); ctx.stroke();
    }
    ctx.restore();
  }

