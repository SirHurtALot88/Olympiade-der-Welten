  // <hash-aus> SZENEN DER I-SPY-HALLE AUS DEM DIRTY-SPORT-BAUSTEIN (27.12.). Nur Anzeige: liest ISPY_DS_SZENEN (42-03, haengt an den
  // Runden-Zeilen) und stellt die Beteiligten so, dass man eine Szene ganz sieht: hinschauen, loslaufen, Beruehrung nur, wenn beide
  // nebeneinander stehen, Wirkung. Eine Szene ist der Hauptort, bis sie zu Ende ist; es laeuft immer nur eine. Wer dran beteiligt
  // ist, geht erst zum naechsten Zug, wenn sie vorbei ist. Ohne die Regel gibt es keine Szenen und nichts aendert sich.
  // Alle Zeiten in ECHTEN Sekunden; die I-Spy-Anzeigeuhr (isiUhr) laeuft mit rund 0,37 je Sekunde, `uhrJeSek` rechnet um.
  // tempo in px je Sekunde; taumel 55 px ist gut ein Meter Figurenmass; nah/weit sind die Kamerastufen.
  const ISI_DS=Object.freeze({uhrJeSek:0.375, schau:0.6, kameraS:0.7, tempo:170, laufMin:0.8, laufMax:2.2, neben:36, taumel:55, holen:0.35, halt:0.15,
    ringen:2.8, ringWeite:18, nachlauf:7, arbeit:1.5, wartePause:1.6, nah:2.35,
    duellAb:44, schlag:0.7, duellNach:2.6});
  function isiDsNeu(){ isi.ds={lauf:null, nach:null, fertig:new Set(), wartet:new Map(), log:[], weg:new Map()}; }
  const isiDsListe=(u,d)=>{ const r=d>=0&&u.runden&&u.runden[d]; return r?ISPY_DS_SZENEN.get(r)||null:null; };
  const isiDsIst=(x,u)=>!!x&&x.n===u.n&&x.side===u.side;
  // Hat `u` in Zug `d` selbst etwas vor (stoert oder schuetzt)? Dann geht er nicht erst zum naechsten Kollegen.
  const isiDsHatVor=(u,d)=>(isiDsListe(u,d)||[]).some(z=>isiDsIst(z.a,u)||isiDsIst(z.h,u));
  // Der erste Zug nach `von` (bis `bis`), in dem `u` noch eine ungezeigte Szene hat, sonst `bis`.
  function isiDsNaechste(u,von,bis){
    const st=isi.ds; if(!st)return bis;
    for(let k=Math.max(0,von+1);k<bis;k++)if((isiDsListe(u,k)||[]).some(z=>!st.fertig.has(z)))return k;
    return bis;
  }
  function isiDsHaelt(u,s){
    const st=isi.ds, l=st&&isiDsListe(u,s.d); if(!l)return false;
    return l.some(z=>!st.fertig.has(z));
  }
  const isiDsWeich=(t)=>{ const k=Math.max(0,Math.min(1,t)); return k*k*(3-2*k); };
  const isiDsTeil=(t)=>Math.max(0,Math.min(1,t));
  function isiDsGeh(o,von,nach,t){
    const k=isiDsTeil(t);
    o.s.von=von; o.s.ziel=nach; o.x=von.x+(nach.x-von.x)*k; o.y=von.y+(nach.y-von.y)*k; o.phase=k<1?"gehen":"idle"; o.dreht=false; o.wartet=false; o.blickZu=null;
  }
  function isiDsSteh(o,p,blick){ o.s.von=p; o.s.ziel=p; o.x=p.x; o.y=p.y; o.phase="idle"; o.blickZu=blick||null; o.wartet=false; }
  // Wer mit Bogen, Flinte oder Zauber kaempft, traegt ihn auch in der Angriffs-Bewegung: er rempelt stattdessen (Lauf-Schritt mit Koerperstoss).
  const isiDsRempler=(u)=>{ const e=KAMPFROLLEN[u.n]; return !!e&&e[0]!=="nahkampf"&&e[0]!=="assassine"; };
  function isiDsHieb(o,dir,prog){
    if(!isiDsRempler(o.u)){ o.pose={art:"angriff",prog}; return; }
    const vor=Math.sin(Math.PI*isiDsTeil(prog));
    o.pose={art:"walk",prog:0.15+0.5*isiDsTeil(prog)}; o.x+=dir*11*vor; o.kipp=dir*0.2*vor;
  }
  // Liegen nur mit unblutigen Fall-Bildern. King Arlen steht in der Blutliste, das Rot in seinem Fall ist aber der Umhang (Bilder angesehen am 27.12.).
  const ISI_DS_ROT_IST_STOFF=new Set(["King Arlen Morgolor"]);
  const isiDsKannFallen=(u)=>{
    const z=PIXEL_FIGUR_AKTIV?pixelFigurLaden(u.n):null;
    return !!(z&&z.fig&&z.fig.a&&z.fig.a.tod)&&(!blutGesperrt(u.n,"d")||ISI_DS_ROT_IST_STOFF.has(u.n));
  };
  // Freier Boden: nicht in Moebeln und nicht am Beweistisch.
  function isiDsBoden(orte,q){
    if(q.x<60||q.x>W-60||q.y<150||q.y>404)return false;
    if(q.y>330&&(q.x<126||q.x>W-126))return false;
    // Figuren sind rund 70 px hoch: wer direkt vor einem Moebel steht, verdeckt es und sieht aus, als staecke er darin.
    for(const p of orte.values())if(Math.abs(q.x-p.x)<66&&q.y>p.y-52&&q.y<p.y+84)return false;
    return true;
  }
  // Wo gestritten wird: neben dem Raetsel `p`, so dass Stehplatz, Angreifer, Beschuetzer und Taumelweg frei sind.
  function isiDsPlatzWahl(orte,p,von,weite){
    let ersatz=null;
    for(const [dx,dy] of [[0,92],[64,88],[-64,88],[108,40],[-108,40],[118,0],[-118,0],[0,-62],[80,-56],[-80,-56],[130,80],[-130,80]]){
      const F={x:p.x+dx,y:p.y+dy}, erst=F.x>=von.x?1:-1;
      for(const dir of [erst,-erst]){
        const punkte=weite.map(v=>({x:F.x+dir*v,y:F.y}));
        const gut=punkte.filter(q=>isiDsBoden(orte,q)).length;
        if(gut===punkte.length)return {F,dir};
        if(!ersatz||gut>ersatz.gut)ersatz={F,dir,gut};
      }
    }
    return ersatz;
  }
  function isiDsStart(z,orte,A,B,H,clk){
    const PA={x:A.x,y:A.y}, PB={x:B.x,y:B.y}, PH=H?{x:H.x,y:H.y}:null;
    // Frust ohne Gegenueber (20-09): er bleibt, wo er ist.
    if(z.art==="solo")return {z,t0:clk,PA,PB:PA,PH:null,F:PA,K:PA,KH:null,dir:1,lauf:0,idx:A.s.idx,side:A.u.side,blk:ispyAnzeigeBlock,karte:null,funke:0};
    let ort=null, idx=B.s.idx;
    if(idx!=null)ort=orte.get(idx);
    if(!ort){ let d=1e9; for(const p of orte.values()){ const e=Math.hypot(p.x-PB.x,p.y-PB.y); if(e<d){ d=e; ort=p; idx=p.idx; } } }
    const weite=z.art==="duell"?[0,-ISI_DS.duellAb,-ISI_DS.duellAb-ISI_DS.taumel,ISI_DS.taumel]:[0,-ISI_DS.neben,-2*ISI_DS.neben,ISI_DS.taumel];
    const w=isiDsPlatzWahl(orte,ort||PB,PA,weite), F=w.F, dir=w.dir;
    const K={x:F.x-dir*(z.art==="rettung"?2*ISI_DS.neben:z.art==="duell"?ISI_DS.duellAb:ISI_DS.neben),y:F.y+1};
    const KH=H?{x:F.x-dir*ISI_DS.neben,y:F.y+2}:null;
    const lauf=Math.max(ISI_DS.laufMin,Math.min(ISI_DS.laufMax,Math.max(Math.hypot(K.x-PA.x,K.y-PA.y),Math.hypot(F.x-PB.x,F.y-PB.y))/ISI_DS.tempo));
    return {z,t0:clk,PA,PB,PH,F,K,KH,dir,lauf,idx,side:A.u.side,blk:ispyAnzeigeBlock,karte:null,funke:0};
  }
  const isiDsSek=(sz,clk)=>(clk-sz.t0)/ISI_DS.uhrJeSek;
  // Der Schlag: ausholen, Treffer, kurzer Halt, dann taumelt `weg` (Opfer oder abgeprallter Angreifer) zurueck.
  function isiDsSchlag(sz,n,A,B,pa,pb,abprall){
    const h=ISI_DS.holen, k=h+ISI_DS.halt, dir=sz.dir;
    isiDsSteh(A,pa,B); isiDsSteh(B,pb,A);
    if(n<h){ const q=n/h; A.x-=dir*10*Math.sin(Math.PI*q*0.8); isiDsHieb(A,dir,0.45*q); return; }
    A.x+=dir*7*(1-isiDsTeil((n-k)/0.25)); isiDsHieb(A,dir,n<k?0.62:Math.min(0.99,0.62+(n-k)));
    const weg=abprall?A:B, v=abprall?-dir:dir;
    if(n<k){ sz.funke=1; B.pose={art:"treffer",prog:0.3}; return; }
    const q=isiDsTeil((n-k)/0.45);
    weg.x+=v*ISI_DS.taumel*(1-(1-q)*(1-q));
    weg.pose=q<1?{art:"treffer",prog:q}:null;
    if(q<1)weg.zy=-Math.sin(Math.PI*q)*6;
  }
  // Ein Schritt der laufenden Szene: setzt Stellungen. Rueckgabe false = vorbei.
  function isiDsSpielen(sz,A,B,H,clk){
    const z=sz.z, t=isiDsSek(sz,clk), da=ISI_DS.schau+sz.lauf, dir=sz.dir, n=t-da;
    for(const o of [A,B,H])if(o){ o.inSzene=true; o.kipp=0; o.stoss=null; o.pose=null; o.stumm=true; o.dx=0; o.dy=0; }
    sz.karte=null; sz.ruf=null; sz.wink=null; sz.funke=0; sz.funkeBei=null; sz.daneben=null; sz.mitte={x:sz.F.x-dir*ISI_DS.neben/2,y:sz.F.y};
    if(z.art==="solo"){
      isiDsSteh(A,sz.PA,null); sz.mitte={x:sz.PA.x,y:sz.PA.y};
      if(z.frust==="aufgeben"){
        // Er setzt sich hin: die Fall-Bilder bis zur Haelfte und halten.
        A.pose=isiDsKannFallen(A.u)?{art:"tod",prog:Math.min(0.6,t)}:{art:"treffer",prog:0.45};
        sz.karte={kopf:A.u.n+" gibt auf",farbe:"#ff9a7a"};
        return t<2.6;
      }
      const n0=t-ISI_DS.kameraS;   // erst faehrt die Kamera hin, dann Geste und Tafel
      if(z.frust==="abwinken"){
        // Arm hoch, abgedreht, nach unten weggewischt: ein kurzes "lass mal".
        if(n0>0&&n0<1.5){ const k=n0<0.55?n0/0.55:1-(n0-0.55)/0.95; isiDsHieb(A,n0<0.55?dir:-dir,0.1+0.45*isiDsTeil(k)); if(n0>=0.55){ A.x-=dir*9*isiDsTeil((n0-0.55)/0.4); A.blickZu={x:A.x-dir*100,y:A.y-60}; } }
        if(n0>0.5&&n0<1.4)sz.wink={k:(n0-0.5)/0.9, dir:-dir};
        if(n0>=0)sz.karte={kopf:A.u.n+" winkt genervt ab",farbe:"#e9dfc8"};
        return n0<1.8;
      }
      const q=(Math.max(0,n0)%0.9)/0.9;
      if(n0>0&&n0<1.8){ A.pose={art:"angriff",prog:Math.min(0.5,q)}; A.zy=-6*Math.sin(Math.PI*q); }
      // Was gesagt wird, steht als zweite Zeile im Schild: ueber den Koepfen verdeckte es die Zug-Anzeige.
      if(n0>=0)sz.karte={kopf:z.frust==="alleingang"?A.u.n+" spielt ab jetzt für sich":A.u.n+" lässt den Frust raus",unter:z.spruch?"„"+z.spruch+"“":"",farbe:"#ff9a3d"};
      return n0<2.1;
    }
    if(t<ISI_DS.schau){
      // Erst hinschauen, dann loslaufen.
      isiDsSteh(A,sz.PA,B); if(H)isiDsSteh(H,sz.PH,B); isiDsSteh(B,sz.PB,null); B.phase="suchen";
      B.frageSzene=z.art==="klau"; B.stumm=z.art!=="klau";
      return true;
    }
    if(t<da){
      const q=(t-ISI_DS.schau)/sz.lauf;
      isiDsGeh(A,sz.PA,sz.K,q); isiDsGeh(B,sz.PB,sz.F,q*1.25); if(q>0.8)B.blickZu=A;
      if(H){ isiDsGeh(H,sz.PH,sz.KH,q*1.4); if(q*1.4>=1){ H.blickZu=A; H.schirm=A; sz.karte={kopf:H.u.n+" stellt sich vor "+B.u.n,farbe:"#8fe39a"}; } }
      B.frageSzene=z.art==="klau"; B.stumm=z.art!=="klau";
      return true;
    }
    if(z.art==="rettung"){
      // Der Stoss trifft den Beschuetzer, der Angreifer prallt an ihm ab.
      isiDsSteh(B,sz.F,A);
      isiDsSchlag(sz,n,A,H,sz.K,sz.KH,true);
      if(n>=ISI_DS.holen){ const q=isiDsTeil((n-ISI_DS.holen)/0.5); H.x+=dir*9*Math.sin(Math.PI*q); H.pose=q<1?{art:"treffer",prog:q}:null; }
      H.schirm=A;
      sz.karte={kopf:H.u.n+" stellt sich vor "+B.u.n,farbe:"#8fe39a"};
      return n<2.2;
    }
    if(z.art==="duell"){
      // Schlag fuer Schlag wie gerechnet; die Kraftbalken fallen nur bei Treffern, der des Verlierers ist beim letzten leer.
      isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.F,A);
      const auf=0.8, T=ISI_DS.schlag, N=z.schlaege.length, k=Math.floor((n-auf)/T), x=(n-auf)-k*T;
      const treffer=[0,1].map(i=>z.schlaege.filter(h=>h.ich===(i===0)&&h.trifft).length);
      const bisher=(ich)=>z.schlaege.filter((h,i)=>h.ich===ich&&h.trifft&&(i<k||(i===k&&x>=T*0.45))).length;
      // Der Balken zeigt, wie nah jemand am Verlieren ist: was der Verlierer laut Rechnung einbuesst, ist der ganze Balken (nur Anzeige).
      const ein=[1-z.kraftA,1-z.kraftB], ganz=Math.max(ein[0],ein[1]), unten=z.sieger&&isiDsIst(z.sieger,B.u)?0:1;
      const balken=(i,getan,von)=>Math.max(i===unten?0:0.12, 1-(ganz>0&&von?ein[i]/ganz*(getan/von):0));
      sz.kraft=[balken(0,bisher(false),treffer[1]), balken(1,bisher(true),treffer[0])];
      sz.karte={tafel:true,unter:"beide wollen es wissen"};
      if(n<auf){ A.pose={art:"angriff",prog:0.15}; B.pose={art:"angriff",prog:0.15}; return true; }
      if(k<N){
        const h=z.schlaege[k], wer=h.ich?A:B, ziel=h.ich?B:A, v=h.ich?dir:-dir, q=x/T;
        const vor=q<0.35?-16*(q/0.35):q<0.45?-16+44*((q-0.35)/0.1):28*(1-isiDsTeil((q-0.55)/0.4));
        wer.x+=v*vor; wer.pose={art:"angriff",prog:isiDsTeil(q/0.8)};
        if(q>=0.45){
          const w=isiDsTeil((q-0.45)/0.55), weg=Math.sin(Math.PI*w);
          if(h.trifft){ ziel.x+=v*34*weg; ziel.zy=-10*weg; ziel.pose={art:"treffer",prog:w}; if(q<0.8){ sz.funke=2; sz.funkeBei=ziel; } }
          else { ziel.x+=v*34*weg; if(q<0.8)sz.daneben=ziel; }
        } else ziel.pose={art:"angriff",prog:0.15};
        return true;
      }
      // Ende: der Verlierer taumelt und bleibt benommen, der Sieger steht.
      const m=n-auf-N*T, sieger=z.sieger&&isiDsIst(z.sieger,B.u)?B:A, verlierer=sieger===A?B:A, v=verlierer===B?dir:-dir;
      sz.kraft=[balken(0,1,1),balken(1,1,1)]; sz.kraft[unten]=0;
      const q=isiDsTeil(m/0.5);
      verlierer.x+=v*ISI_DS.taumel*(1-(1-q)*(1-q));
      if(isiDsKannFallen(verlierer.u)){
        // Hinfallen und wieder aufstehen: die Fall-Bilder vorwaerts und zurueck.
        const auf=ISI_DS.duellNach-0.75;
        verlierer.pose={art:"tod",prog:m<auf?Math.min(0.999,m/0.7):Math.max(0,0.999*(1-(m-auf)/0.65))};
      } else {
        verlierer.pose={art:"treffer",prog:Math.min(0.5,q)};   // ohne Fall-Bilder: er kippt sichtbar um und steht wieder auf
        const auf=ISI_DS.duellNach-0.75;
        verlierer.kipp=v*1.25*(m<auf?isiDsTeil(m/0.45):1-isiDsTeil((m-auf)/0.65));
      }
      sz.karte={tafel:true,unter:sieger.u.n+" gewinnt",text:z.karte||""};
      return m<ISI_DS.duellNach;
    }
    if(z.art==="rangelei"){
      // Beide greifen sich und schieben sich langsam hin und her (Schritte, gegeneinander gelehnt), dann gibt einer nach. Die Kamera haelt still.
      const R=ISI_DS.ringen;
      isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.F,A);
      if(n<R){
        const w=Math.sin(n/R*Math.PI*3)*ISI_DS.ringWeite*isiDsTeil(n/0.3);
        sz.fest=[sz.K,sz.F];
        A.x+=w; B.x+=w;
        for(const [o,v] of [[A,dir],[B,-dir]]){ o.pose={art:"walk",prog:(n*1.3+(v>0?0:0.5))%1}; o.kipp=v*0.14; }
        if(Math.abs(w)>ISI_DS.ringWeite*0.85)sz.funke=1;
        sz.karte={kopf:A.u.n+" und "+B.u.n+" zerren aneinander",farbe:"#ffb39c"};
        return true;
      }
      const q=isiDsTeil((n-R)/0.45), e=1-(1-q)*(1-q);
      const verlierer=z.sieger&&isiDsIst(z.sieger,A.u)?B:z.sieger?A:null;
      if(verlierer){
        verlierer.x+=(verlierer===B?dir:-dir)*ISI_DS.taumel*e; if(q<1)verlierer.pose={art:"treffer",prog:q};
        sz.karte={kopf:(verlierer===B?A:B).u.n+" setzt sich durch",farbe:"#f2d75a"};
      } else {
        if(z.ausgang!=="eskaliert"){ A.x-=dir*18*e; B.x+=dir*18*e; }
        sz.karte={kopf:z.ausgang==="eskaliert"?"Jetzt wird es ein Duell":"Sie lassen voneinander ab",farbe:"#ffb39c"};
      }
      return n<R+1.3;
    }
    if(z.art==="zoff"){
      // Anschreien: Angriffs-Bild ohne Treffer, zweimal vorgebeugt; der andere zuckt einmal und haelt dagegen, wenn er kann.
      isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.F,A);
      const laut=(n>0.1&&n<0.9)||(n>1.6&&n<2.4);
      if(laut){ A.pose={art:"angriff",prog:0.2+0.35*Math.abs(Math.sin(n*9))}; A.x+=dir*(9+5*Math.abs(Math.sin(n*9))); sz.ruf=n; }
      if((n>0.3&&n<1.1)||(n>1.8&&n<2.5)){ B.pose={art:"treffer",prog:0.4}; B.x+=dir*10; }
      const unter=(z.spruch?"„"+z.spruch+"“":"")+(z.antwort&&n>1.4?"   "+B.u.n+": „"+z.antwort+"“":"");
      if(n>=0.15)sz.karte={kopf:A.u.n+" schreit "+B.u.n+" aus dem eigenen Team an",unter,farbe:"#ff9a3d"};
      return n<3.6;
    }
    if(z.art==="ruhig"||z.art==="aufbau"){
      isiDsSteh(A,sz.K,B); isiDsSteh(B,sz.F,A);
      // Er tritt heran und legt die Hand an; der andere hoert auf zu beben.
      if(n>0.2&&n<2.4){ A.pose={art:"angriff",prog:0.34}; A.x+=dir*12*isiDsWeich((n-0.2)/0.4); }
      if(n>0&&n<0.8)B.x+=Math.sin(n*46)*2;
      if(n>=0.15)sz.karte={kopf:z.art==="ruhig"?A.u.n+" beruhigt "+B.u.n:A.u.n+" baut "+B.u.n+" auf",unter:z.spruch?"„"+z.spruch+"“":"",farbe:"#8fe39a"};
      return n<2.8;
    }
    if(z.art==="eigenrempler"){
      isiDsSchlag(sz,n,A,B,sz.K,sz.F,false);
      // Der Gestossene geht zu Boden und steht wieder auf.
      const q=n-ISI_DS.holen-ISI_DS.halt;
      // Gekippt um den Fusspunkt (wie im Hockey): das geht mit jeder Figur, auch ohne oder mit blutigen Fall-Bildern.
      if(q>0&&q<1.7){ B.pose={art:"treffer",prog:0.3}; B.kipp=dir*1.3*(q<0.3?q/0.3:q<1.2?1:1-(q-1.2)/0.5); B.zy=0; }
      if(n>=ISI_DS.holen)sz.karte={kopf:A.u.n+" rempelt "+B.u.n+" aus dem eigenen Team um",unter:z.spruch?"„"+z.spruch+"“":"",farbe:"#ff9a7a"};
      return n<2.6;
    }
    // STOSS und Klau: mit dem Treffer ist das Fragezeichen des Bestohlenen weg.
    const treffer=ISI_DS.holen, ende=ISI_DS.holen+ISI_DS.halt+0.45;
    isiDsSchlag(sz,n,A,B,sz.K,sz.F,!z.sitzt);
    B.frageSzene=z.art==="klau"&&n<treffer; B.stumm=!B.frageSzene;
    if(n>=treffer){
      sz.karte={kopf:z.art==="klau"?A.u.n+(z.uebernimmt?" schnappt "+B.u.n+" den Platz weg":" drängt "+B.u.n+" weg"):
        z.sitzt?A.u.n+" schubst "+B.u.n:A.u.n+" prallt an "+B.u.n+" ab",farbe:z.art==="klau"?"#f2d75a":"#ffb39c"};
    }
    if(z.art!=="klau"||!z.uebernimmt)return n<ende+0.8;
    // Der Dieb stellt sich an den normalen Arbeitsplatz und macht weiter.
    const m=n-ende-0.15;
    if(m>0){ isiDsGeh(A,sz.K,sz.PB,m/0.5); A.pose=null; if(m>=0.5){ A.s.idx=sz.idx; A.phase="suchen"; } }
    return m<0.6;
  }
  // Nach dem Klau bleibt das Bild beim Dieb, bis man ihn arbeiten sieht (naechster Zug aus der Rechnung).
  function isiDsNachlauf(liste,clk){
    const st=isi.ds, nach=st.nach; if(!nach)return;
    const o=liste.find(x=>x.u===nach.u), t=(clk-nach.t0)/ISI_DS.uhrJeSek;
    if(!o||nach.blk!==ispyAnzeigeBlock||t>ISI_DS.nachlauf){ st.nach=null; return; }
    o.inSzene=true; o.stumm=true; nach.mitte={x:o.x,y:o.y};
    if(o.s.d===nach.z.d){ isiDsSteh(o,nach.platz,null); o.s.idx=nach.idx; o.phase="suchen"; return; }
    const hier=o.r&&o.r.fundort===nach.idx;
    if(hier&&o.phase==="suchen"&&nach.werk==null)nach.werk=clk;
    if((nach.werk!=null&&(clk-nach.werk)/ISI_DS.uhrJeSek>ISI_DS.arbeit)||(!hier&&t>1.2))st.nach=null;
    else nach.karte={kopf:nach.kopf,farbe:"#f2d75a"};
  }
  function isiDsStellung(art,liste,orte){
    const st=isi.ds; if(!st)return;
    const clk=isiUhr(), finde=(x)=>x?liste.find(o=>isiDsIst(x,o.u)):null;
    if(st.lauf&&st.lauf.blk!==ispyAnzeigeBlock){ st.fertig.add(st.lauf.z); st.lauf=null; }
    isiDsNachlauf(liste,clk);
    if(!st.lauf&&!st.nach){
      const offen=[];
      for(const o of liste)for(const z of isiDsListe(o.u,o.s.d)||[])if(!st.fertig.has(z)&&!offen.includes(z))offen.push(z);
      offen.sort((a,b)=>a.d-b.d||a.t-b.t);
      for(const z of offen){
        const A=finde(z.a), B=finde(z.b), H=finde(z.h), alle=[A,B,H].filter(Boolean);
        if(!A||!B||(z.h&&!H)||alle.some(o=>o.s.d>z.d)){ st.fertig.add(z); continue; }
        if(!st.wartet.has(z))st.wartet.set(z,clk);
        if(alle.every(o=>o.s.d===z.d)&&(B.s.idx==null||B.alter>=B.z.geh)){ st.lauf=isiDsStart(z,orte,A,B,H,clk); st.log.push({art:z.art,d:z.d,t:clk,a:z.a.n,b:z.b.n}); break; }
        // Kommt einer nie an, wartet niemand ewig.
        if(clk-st.wartet.get(z)>ISI_DS.wartePause*ispyVizZyklus(art))st.fertig.add(z);
      }
    }
    const sz=st.lauf; if(!sz)return;
    const A=finde(sz.z.a), B=finde(sz.z.b), H=finde(sz.z.h);
    if(!A||!B||!isiDsSpielen(sz,A,B,H,clk)){
      st.fertig.add(sz.z); st.lauf=null;
      // Wo die Szene endet, steht man auch; nichts springt zurueck.
      for(const o of [A,B,H])if(o){ const p={x:o.x,y:o.y}; o.s.von=p; o.s.ziel=p; }
      if(A&&B&&sz.z.art==="klau"){
        B.s.idx=null; B.s.platz=0;
        if(sz.z.uebernimmt)st.nach={z:sz.z,u:A.u,idx:sz.idx,side:sz.side,t0:clk,blk:sz.blk,platz:sz.PB,mitte:{x:A.x,y:A.y},werk:null,kopf:A.u.n+" macht an "+B.u.n+"s Rätsel weiter",karte:null};
      }
    }
  }
  const isiDsFokus=()=>isi.ds&&(isi.ds.lauf||isi.ds.nach)||null;
  // Bildausschnitt der Szene: Mitte der Beteiligten; je naeher sie beisammen sind, desto naeher die Kamera.
  function isiDsRahmen(teil){
    const xs=teil.map(o=>o.x), ys=teil.map(o=>o.y), l=Math.min(...xs), r=Math.max(...xs), t=Math.min(...ys), b=Math.max(...ys);
    return {x:(l+r)/2, y:(t+b)/2-34, z:Math.max(ISI_ZOOM,Math.min(ISI_DS.nah,W/(r-l+260),H/(b-t+160)))};
  }
  // Wer nicht dazugehoert, haelt Abstand (nur im Bild, weich hin und zurueck), damit keiner die Szene verdeckt.
  function isiDsPlatz(liste){
    const st=isi.ds; if(!st)return;
    const sz=isiDsFokus(), teil=sz?liste.filter(o=>o.inSzene):[];
    const R=sz&&(sz.z.art==="rangelei"||sz.z.art==="duell")?100:68;
    for(const o of liste){
      let zx=0, zy=0;
      if(!o.inSzene)for(const t of teil){
        let dx=o.x-(t.x+(t.dx||0)), dy=(o.y-(t.y+(t.dy||0)))*1.6; let d=Math.hypot(dx,dy);
        if(d>=R){
          const tief=o.y-(t.y+(t.dy||0));
          if(tief>0&&tief<120&&Math.abs(dx)<66){ zx=(dx>=0?1:-1)*(66-Math.abs(dx)); break; }
          continue;
        }
        if(d<1){ dx=1; dy=0; d=1; }
        zx=dx/d*(R-d); zy=dy/d*(R-d)/1.6; break;
      }
      const war=st.weg.get(o.u)||{x:0,y:0}, neu={x:war.x+(zx-war.x)*0.3,y:war.y+(zy-war.y)*0.3};
      if(Math.hypot(neu.x,neu.y)<0.5){ st.weg.delete(o.u); continue; }
      if(Math.hypot(neu.x-war.x,neu.y-war.y)>0.6)o.schritt=(Math.hypot(neu.x,neu.y)/ISI_SCHRITT+o.u.id*0.37)%1;   // ausweichen heisst gehen, nicht gleiten
      st.weg.set(o.u,neu); o.dx=(o.dx||0)+neu.x; o.dy=(o.dy||0)+neu.y;
    }
  }
  // Dieselbe Duell-Tafel wie in den anderen Disziplinen (20-08): Namen, Kraft, Karten; wer links steht, steht auch links auf der Tafel.
  let ISI_DS_KARTE=null;
  function isiDsDuellTafel(sz,teil){
    if(!ISI_DS_KARTE)ISI_DS_KARTE=engineBild("../sprites/dirty-sport/karte-gelb.png");
    const text=sz.karte.text||"", seite=(name,i)=>{
      const o=teil.find(x=>isiDsIst(name,x.u)); if(!o)return {name:"",kraft:0,farbe:"#888",gelb:false};
      return {name:o.u.n, kraft:isiDsTeil(sz.kraft?sz.kraft[i]:1), farbe:o.u.side===0?css("--home"):css("--away"), gelb:["Gelb","Zeitstrafe"].some(w=>text.includes(w+" für beide")||text.includes(w+" für "+o.u.n))};
    };
    const A=seite(sz.z.a,0), B=seite(sz.z.b,1), aLinks=sz.dir>0;
    dsTafel(ctx,0,0,H*1.45/1080,{links:aLinks?A:B, rechts:aLinks?B:A, unter:sz.karte.unter, karte:text,
      bild:ISI_DS_KARTE.complete&&ISI_DS_KARTE.naturalWidth?ISI_DS_KARTE:null});
  }
  // Ueber den Figuren: Halt-Bogen des Beschuetzers, Funken beim Treffer und das Schild der Szene (die eine grosse Ansage).
  function isiDsWirkung(liste,sicht){
    const sz=isiDsFokus(); if(!sz)return;
    for(const o of liste){
      if(!o.schirm)continue;
      const g=o.schirm, mx=o.x+(g.x-o.x)*0.45, my=(o.y+g.y)/2-24, r=g.x>o.x?1:-1;
      ctx.save(); ctx.strokeStyle="#8fe39a"; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(mx,my,8,22,0,r>0?-1.2:Math.PI-1.2,r>0?1.2:Math.PI+1.2); ctx.stroke(); ctx.restore();
    }
    const teil=liste.filter(o=>o.inSzene);
    if(sz.z.art==="zoff"&&sz.ruf!=null){
      const A=teil.find(o=>isiDsIst(sz.z.a,o.u)), B=teil.find(o=>isiDsIst(sz.z.b,o.u));
      if(A&&B)dsRufBoegen(ctx,{x:A.x+(A.dx||0),y:A.y+(A.dy||0),h:70},{x:B.x+(B.dx||0)},sz.ruf,"#ffb14d");
    }
    if(sz.wink&&teil[0])dsWinkStriche(ctx,{x:teil[0].x+(teil[0].dx||0),y:teil[0].y+(teil[0].dy||0),h:70},sz.wink.dir,sz.wink.k);
    if(sz.daneben)isiText("daneben",sz.daneben.x,sz.daneben.y-108,"#dfe4ee",13,"800");
    if(sz.funke&&teil.length>1){
      // Zwischen den beiden, die sich beruehren (die zwei naechsten).
      let paar=null, nah=1e9;
      for(let i=0;i<teil.length;i++)for(let j=i+1;j<teil.length;j++){ const d=Math.hypot(teil[i].x-teil[j].x,teil[i].y-teil[j].y); if(d<nah){ nah=d; paar=[teil[i],teil[j]]; } }
      const am=sz.funkeBei, x=am?am.x:(paar[0].x+paar[1].x)/2, y=(am?am.y:(paar[0].y+paar[1].y)/2)-34, dreh=Math.floor(isiUhr()*14)*0.7, g=sz.funke>1?1.7:1;
      ctx.save(); ctx.strokeStyle="#ffe27a"; ctx.lineWidth=2.5*g;
      for(let i=0;i<8;i++){ const w=dreh+i*0.785; ctx.beginPath(); ctx.moveTo(x+Math.cos(w)*7*g,y+Math.sin(w)*7*g); ctx.lineTo(x+Math.cos(w)*17*g,y+Math.sin(w)*17*g); ctx.stroke(); }
      ctx.restore();
    }
    if(!sz.karte)return;
    // Das Schild steht oben in der Bildmitte, in Bildschirmgroesse: es verdeckt niemanden.
    // Unter Punktestand und Zug-Anzeige, die als HUD ueber der Leinwand liegen (sonst ueberlappen die Schriften).
    const k=1/(isiSt.zoom||1), mitte=(sicht.l+sicht.r)/2;
    const oben=isiHudFlaechen(sicht).reduce((y,f)=>f.l<mitte&&f.r>mitte?Math.max(y,f.b):y,sicht.t);
    ctx.save(); ctx.translate(mitte,oben+10*k); ctx.scale(k,k);
    if(sz.karte.tafel){ isiDsDuellTafel(sz,teil); ctx.restore(); return; }
    const unter=sz.karte.unter||"";
    setzeFont(ctx,"800 22px "+ISI_SCHRIFT); let w=ctx.measureText(sz.karte.kopf).width;
    if(unter){ setzeFont(ctx,"700 15px "+ISI_SCHRIFT); w=Math.max(w,ctx.measureText(unter).width); }
    w+=24; const h=unter?52:32;
    isiTafel(-w/2,0,w,h,sz.karte.farbe); isiText(sz.karte.kopf,0,16.5,sz.karte.farbe,22,"800");
    if(unter)isiText(unter,0,39,"#f2efe6",15,"700");
    ctx.restore();
  }
  // </hash-aus>
