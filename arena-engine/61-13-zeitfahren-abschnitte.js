  // ==================== ZEITFAHREN: STRECKEN-ABSCHNITTE S2 (Frostpass, 14.12.): Untergrund, Spuren, Engstellen, Eis ====================
  // Konzept: docs/design/strecken-abschnitte-14-12.md Abschnitte 3 bis 6 und 19 (S2). NUR mit dem Stempel streckenAbschnitte (zfAbAn, 61-12) UND in einem Gebiet aus ZF_ABS_AN (S3: alle vier Gebiete)
  // UND mit dem Kontakt-System (zfKoAn, wird mit dem Stempel eingeschaltet): sonst ist zfAbsListe null und jede Stelle, die danach fragt, bleibt bit-gleich
  // (Fingerabdruck). Kein rr(), kein Math.random(): alles aus kernHash und der Saat der Etappe. Neue Zustaende stehen modulweit (WeakMap, Array), nie am Laeufer.
  //
  // WAS DAS MODUL TUT
  //  1. ABSCHNITTE je Etappe aus der Saat: zwei Schichten. UNTERGRUND (geraeumt | Schnee | Eis) und BREITE (normal 3 Spuren | Ueberholstelle 4 | Engstelle 2 | Nadeloehr 1).
  //     Spannen statt fester Zahlen (Chris 14.12.): Engstellen+Nadeloehr 0 bis 4 (Zeitfahr-Etappe 0 bis 1, kein Nadeloehr), Eisflaechen 0 bis 3 (Zeitfahren 0 bis 1),
  //     Schneestuecke 2 bis 4 (Zeitfahren 1 bis 2) mit zusammen 30 bis 45 %. Nach jeder Engstelle eine Ueberholstelle von mindestens dem Anderthalbfachen, alle schmalen
  //     Stuecke zusammen hoechstens 15 %, Eis nie in einer Engstelle, nie auf der Bruecke und nie in Start- oder Zielfeld (dort laeuft der Trichter von 6 auf 3 Spuren, S1).
  //  2. UNTERGRUND WIRKT: Schnee kostet bis 14 % Tempo (abgefedert durch Durchhalten: 70 % ENDTEMPO, 30 % WUCHT), Kraft x 1,2. Eis: Wahl vorsichtig (sicheres Tempo
  //     0,90 + 0,13 mal Fahrsicherheit ROBUST) oder Risiko (Tempo +3 %, je 10 % ueber dem sicheren Tempo 3,2 Punkte je Anzeige-Sekunde Sturzgefahr). Je Laeufer HOECHSTENS EIN Sturz
  //     je Eisflaeche (Chris 14.12.: "mal einmal pro Eisflaeche oder halt nicht"). Die Gefahr ist ein Zeitintegral gegen eine Hash-Schwelle (Exponentialverteilung), kein Wurf.
  //  3. ENGSTELLE: Wer nicht neben den Vordermann passt, kommt nicht vorbei (Wegbreite in Spuren minus Platz des Vordermanns, Platz = Groesse / 5, Groesse 1 bis 10 aus dem
  //     Spielerbogen, 1:1) und bleibt dahinter. Nach 1,1 Anzeige-Sekunden Stau darf er gegen einen GEGNER tackeln (nur bei echter Naehe, Teamkameraden warten): Chance 30 % +
  //     6 je Groessenpunkt + 25 mal Kraft-Unterschied, 5 bis 75 %. Gelingt es, taumelt der Vordermann 0,6 s und der Angreifer darf vorbei; misslingt es, prallt er sichtbar ab.
  //  4. BILD: der gemalte Weg wird eingefaerbt (weiche Uebergaenge, kein Streifen), dazu kleine Flecken; schmale Stellen sind wirklich schmaler mit Felsen an den Kanten.
  //
  // NICHT in S2: Anstiege/Abfahrten bleiben beim Streckentyp (61-11/61-12), weil die Spannen dort das Hoehenprofil aendern wuerden; Windschatten gibt es im Zeitfahren
  // noch nicht (R5), der Anteil 0,8 im Schnee steht als Konstante bereit; die Figuren sind noch nicht 1:1 nach Groesse skaliert (eigene kleine Aufgabe).
  // GEBIETE (S3, 15.12.): jedes Gebiet hat eigene Belaege. "tief" = langsamer Untergrund (wirkt wie vorher der Schnee: Tempo bis -14 %, Kraft x 1,2), "glatt" = rutschiger Untergrund
  // (wirkt wie vorher das Eis: vorsichtig oder Risiko, je Laeufer hoechstens ein Sturz). Die Rechnung kennt weiter nur die Arten "schnee" und "eis" (Sonde, Tests); Name, Farben, Flecken
  // und Texte stehen hier. Frostpass: Schnee/Eis. Wuestenpfad: Sand/Schotter (Dirt). Pal = vier Deckfarben der Zellen (hell bis dunkel), alpha = Deckung auf dem gemalten Weg.
  const ZF_ABS_GEB=Object.freeze({
    frostpass:Object.freeze({tief:"Schnee",glatt:"Eis",glattIn:"auf dem Eis",sturz:"Eissturz",art:"frost",alpha:Object.freeze([1,0.8]),
      pal:Object.freeze({schnee:[[255,255,255],[240,246,253],[216,229,246],[188,208,236]],eis:[[226,244,255],[190,228,250],[158,212,242],[128,190,230]]}),
      effekt:Object.freeze(["#f2fbff","#8fd0ff","#dff1ff","#a9cfe8"])}),
    wuestenpfad:Object.freeze({tief:"Sand",glatt:"Schotter",glattIn:"auf dem Schotter",sturz:"Schottersturz",art:"wueste",alpha:Object.freeze([0.96,0.86]),
      pal:Object.freeze({schnee:[[238,208,148],[226,190,126],[210,172,104],[192,152,88]],eis:[[176,126,92],[154,108,78],[132,92,66],[108,76,54]]}),
      effekt:Object.freeze(["#fff0c8","#e0b060","#e6c88a","#b8905a"])}),
    // Moorwald: Matsch (dunkel, nass) und Bohlen (nasses Holz, rutschig). Hoellenschlund: Asche (grau, tief) und Lavakruste (dunkle Kruste mit Glutpunkten, bruechig).
    moorwald:Object.freeze({tief:"Matsch",glatt:"Bohlen",glattIn:"auf den Bohlen",sturz:"Bohlensturz",art:"moor",alpha:Object.freeze([0.95,0.88]),
      pal:Object.freeze({schnee:[[86,74,46],[72,62,38],[60,52,32],[48,42,28]],eis:[[120,90,56],[102,76,48],[86,64,40],[70,52,34]]}),
      effekt:Object.freeze(["#dff0b8","#8fb060","#7a6a46","#54462c"])}),
    hoellenschlund:Object.freeze({tief:"Asche",glatt:"Lavakruste",glattIn:"auf der Lavakruste",sturz:"Krustensturz",art:"hoelle",alpha:Object.freeze([0.95,0.9]),
      pal:Object.freeze({schnee:[[96,86,80],[78,68,62],[60,52,48],[44,38,36]],eis:[[74,48,44],[58,38,36],[44,30,30],[32,22,24]]}),
      effekt:Object.freeze(["#ffe6b0","#ff8a2a","#7a6e6a","#463e3c"])})
  });
  const ZF_ABS_AN=Object.freeze(["frostpass","wuestenpfad","moorwald","hoellenschlund"]);   // Gebiete mit Abschnitten (alle vier)
  const zfAbsGeb=()=>ZF_ABS_GEB[zfRfGebiet()]||ZF_ABS_GEB.frostpass;
  const ZF_ABS_L=290;   // Nennlaenge des Weges in Metern (S1: 280 bis 300): Meterabstaende in der RECHNUNG; Bild und Rechnung weichen hoechstens 5 % ab
  const ZF_ABS=Object.freeze({
    fs:(ZF_AB_FELD_M+ZF_AB_TRICHTER_M)/ZF_ABS_L,                       // Anteil des Weges fuer Startfeld und Trichter an jedem Ende (61-09)
    halb:Object.freeze({engstelle:1.75,nadeloehr:1.05,ueberhol:3.4}),   // halbe Wegbreite in m (3 Spuren = 2,6, S1)
    spuren:Object.freeze({engstelle:2,nadeloehr:1,ueberhol:4,normal:3}),
    schnee:Object.freeze({tempo:0.14,zehr:1.2,schatten:0.8}),          // schatten: Anteil des Windschatten-Vorteils im Schnee (R5, noch nicht in Gebrauch)
    eis:Object.freeze({tempo:0.03,sicherMin:0.90,sicherSk:0.13,gefahr:0.032,vorsicht:0.0015,sturzS:1.6,taumelS:0.7}),
    gapM:1.1,         // Abstand hinter dem Vordermann, den der Gestoppte haelt (unter der Naehe-Grenze 1,4 m)
    stauS:1.1,        // Anzeige-Sekunden Stau, bis der erste Tackle-Versuch moeglich ist
    stauWieder:2.5,   // und bis zum naechsten Versuch
    pauseS:3.0,       // Anzeige-Sekunden Pause nach einem Versuch
    tackle:Object.freeze({basis:0.30,jeGroesse:0.06,jeKraft:0.25,min:0.05,max:0.75})
  });
  let zfAbsListe=null, zfAbsBelag=[], zfAbsBreite=[], zfAbsSig="", zfAbsSaat=0;
  const zfAbsMarkeN=new WeakMap();           // nur Bild: Laeufer -> {t0,dauer,rolle:"a"|"b",ok,gegen} fuer Ring und Pfeil beim Tackle an der Engstelle
  let ZF_ABS_QA=null;                       // nur Messhebel (Aufnahme, Test): {risiko:bool|null, sturz:bool, tackle:"ok"|"fehl"|null, saat:Zahl (anderes Streckenbild)}
  const zfAbsStat=[];                       // je Etappe die Zaehler (Sonde zfAbschnitte)
  const zfAbsEis=new WeakMap(), zfAbsStau=new WeakMap(), zfAbsFrei=new WeakMap(), zfAbsCd=new WeakMap();
  const zfAbsKl=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const zfAbsUeber=(a0,a1,b0,b1,m)=>a0<b1+m&&b0<a1+m;
  const zfAbsBelagAn=(p)=>{ for(const z of zfAbsBelag)if(p>=z.von&&p<=z.bis)return z; return null; };
  const zfAbsBreiteAn=(p)=>{ for(const z of zfAbsBreite)if(p>=z.von&&p<=z.bis)return z; return null; };
  const zfAbsStaerke=(z,p)=>zfAbsKl(Math.min(p-z.von,z.bis-p)/0.012,0,1);   // weicher Rand: in den ersten und letzten 3,5 m steigt die Wirkung von 0 auf 1
  const zfAbsSpuren=(p)=>{ const z=zfAbsBreiteAn(p); return z?z.spuren:3; };
  const zfAbsPlatz=(u)=>(typeof u.groesse==="number"&&u.groesse>0?u.groesse:5)/5;   // Platz in Spuren: Groesse 1 bis 10, 5 = Mensch (Chris 14.12.)
  const zfAbsGroesse=(u)=>Math.round((typeof u.groesse==="number"&&u.groesse>0?u.groesse:5)*10)/10;
  // Aufruf aus bauSpurt() (63-02), nach zfKontaktBauen. Jeder Bau (auch der Uebergang zur naechsten Etappe) zieht die Abschnitte neu aus der Saat der Etappe.
  function zfAbsBauen(){
    zfAbsListe=null; zfAbsBelag=[]; zfAbsBreite=[]; zfAbsSig="";
    if(!zfAbAn()||!zfKoAn||!ZF_ABS_AN.includes(zfRfGebiet()))return;
    const feld=zfRfGridAn(), saat=(ZF_ABS_QA&&ZF_ABS_QA.saat)||zfRfSaatEtappe(zfRfIdx), H=(k)=>kernHash(saat,k,0x5e2d), fs=ZF_ABS.fs, a=fs, b=1-fs;
    zfAbsSaat=saat;
    const brk=ZF_KO.bruecke, imBrk=(x0,x1)=>zfAbsUeber(x0,x1,brk[0],brk[1],0.01);
    // --- BREITE: E Engstellen (davon hoechstens ein Nadeloehr), jede mit Ueberholstelle danach (mindestens 1,5 mal so lang)
    const E=feld?Math.floor(H(1)*5):Math.floor(H(1)*2);
    const iN=(feld&&E>=1&&H(2)<0.45)?Math.floor(H(3)*E):-1, bw=(b-a)/Math.max(1,E);
    for(let i=0;i<E;i++){
      const nad=i===iN, le=nad?0.020+0.008*H(10+i):0.027+0.009*H(10+i), lu=le*(1.5+0.5*H(20+i)), bay0=a+i*bw;
      for(let t=0;t<10;t++){
        const x0=bay0+0.006+H(30+i*10+t)*Math.max(0,bw-le-lu-0.012), x1=x0+le+lu;
        if(imBrk(x0,x1)||zfAbsBreite.some(z=>zfAbsUeber(x0,x1,z.von,z.bis,0.004)))continue;
        zfAbsBreite.push({von:x0,bis:x0+le,art:nad?"nadeloehr":"engstelle",spuren:nad?1:2},{von:x0+le,bis:x1,art:"ueberhol",spuren:ZF_ABS.spuren.ueberhol});
        break;
      }
    }
    if(!zfAbsBreite.length){   // keine Engstelle gewuerfelt oder gefunden: mindestens eine Ueberholstelle (Konzept Abschnitt 3)
      const lu=0.05+0.03*H(40);
      for(let t=0;t<10;t++){ const x0=a+0.02+H(41+t)*(b-a-0.04-lu); if(imBrk(x0,x0+lu))continue; zfAbsBreite.push({von:x0,bis:x0+lu,art:"ueberhol",spuren:ZF_ABS.spuren.ueberhol}); break; }
    }
    zfAbsBreite.sort((p,q)=>p.von-q.von);
    // --- UNTERGRUND Schnee: zwei bis vier getrennte Stuecke, zusammen 30 bis 45 %
    const ks=feld?2+Math.floor(H(50)*2):1+Math.floor(H(50)*2), T=0.30+0.15*H(51), bw2=(b-a)/ks;
    const rohL=[]; for(let i=0;i<ks;i++)rohL.push(0.7+0.6*H(52+i));
    const rohS=rohL.reduce((p,q)=>p+q,0);
    for(let i=0;i<ks;i++){
      const len=Math.min(bw2-0.02,T*rohL[i]/rohS), x0=a+i*bw2+0.008+H(60+i)*Math.max(0,bw2-len-0.016);   // die Stuecke teilen sich T im Verhaeltnis ihrer Wuerfe
      zfAbsBelag.push({von:x0,bis:x0+len,art:"schnee"});
    }
    // --- UNTERGRUND Eis: 0 bis 3 Flaechen (Zeitfahren 0 bis 1) von 3,5 bis 5 % Laenge; nie in einer Engstelle, nie auf der Bruecke, nie auf Schnee
    const m=feld?Math.floor(H(70)*4):Math.floor(H(70)*2), eis=[];
    for(let i=0;i<m;i++){
      const len=0.035+0.015*H(71+i);
      for(let t=0;t<30;t++){
        const x0=a+0.02+H(80+i*40+t)*(b-a-0.04-len), x1=x0+len;
        if(imBrk(x0,x1))continue;
        if(zfAbsBelag.some(z=>zfAbsUeber(x0,x1,z.von,z.bis,0.006)))continue;
        if(zfAbsBreite.some(z=>(z.art==="engstelle"||z.art==="nadeloehr")&&zfAbsUeber(x0,x1,z.von,z.bis,0.012)))continue;
        if(eis.some(z=>zfAbsUeber(x0,x1,z.von,z.bis,0.03)))continue;
        eis.push({von:x0,bis:x1,art:"eis"}); break;
      }
    }
    zfAbsBelag.push(...eis); zfAbsBelag.sort((p,q)=>p.von-q.von);
    // --- Zusammenfassung zu einer Liste von Abschnitten (Anzeige, Sonde): alle Grenzen beider Schichten. PM-Sichtung 15.12.: Konzept 12 bis 16 Abschnitte je Etappe.
    //     Zu viele: zuerst Eisflaechen, dann Engstellen (samt Ueberholstelle) weglassen; zu wenige: zusaetzliche Ueberholstellen auf freier Strecke (Konzept: Spuren 4 bis 5) einstreuen.
    const bauL=()=>{
      zfAbsBreite.sort((p,q)=>p.von-q.von); zfAbsBelag.sort((p,q)=>p.von-q.von);
      const cut=new Set([0,1,a,b]); for(const z of [...zfAbsBelag,...zfAbsBreite]){ cut.add(z.von); cut.add(z.bis); }
      const pts=[...cut].filter(x=>x>=0&&x<=1).sort((p,q)=>p-q), R=[];
      for(let i=0;i<pts.length-1;i++){
        const x0=pts[i], x1=pts[i+1]; if(x1-x0<0.002)continue;
        const mid=(x0+x1)/2, bz=zfAbsBelagAn(mid), br=zfAbsBreiteAn(mid), art=mid<a?"start":mid>b?"ziel":(br?br.art:"normal");
        R.push({von:x0,bis:x1,belag:bz?bz.art:"geraeumt",art,spuren:art==="start"||art==="ziel"?6:(br?br.spuren:3)});
      }
      return R;
    };
    const ZIEL_MAX=16, ZIEL_MIN=12;
    let L=bauL();
    for(let n=0;L.length>ZIEL_MAX&&n<12;n++){
      const ie=zfAbsBelag.map(z=>z.art).lastIndexOf("eis"), ne=zfAbsBreite.filter(z=>z.art==="engstelle"||z.art==="nadeloehr").length;
      if(ie>=0&&ne<=1){ zfAbsBelag.splice(ie,1); }
      else { const ix=zfAbsBreite.map(z=>z.art).lastIndexOf("engstelle"); const ix2=ix>=0?ix:zfAbsBreite.map(z=>z.art).lastIndexOf("nadeloehr"); if(ix2<0)break; zfAbsBreite.splice(ix2,zfAbsBreite[ix2+1]&&zfAbsBreite[ix2+1].art==="ueberhol"?2:1); }
      L=bauL();
    }
    const ziel=ZIEL_MIN+Math.floor(H(90)*(ZIEL_MAX-ZIEL_MIN+1));
    for(let n=0;L.length<ziel&&n<40;n++){
      const lu=0.030+0.020*H(91+n), x0=a+0.01+H(131+n)*(b-a-0.02-lu), x1=x0+lu;
      if(imBrk(x0,x1)||zfAbsBreite.some(z=>zfAbsUeber(x0,x1,z.von,z.bis,0.004)))continue;
      const alt=zfAbsBreite.slice();
      zfAbsBreite.push({von:x0,bis:x1,art:"ueberhol",spuren:ZF_ABS.spuren.ueberhol});
      const L2=bauL(); if(L2.length>ZIEL_MAX){ zfAbsBreite.length=0; zfAbsBreite.push(...alt); continue; }
      L=L2;
    }
    zfAbsListe=L;
    const q4=(x)=>Math.round(x*10000);
    zfAbsSig=JSON.stringify([zfAbsBelag.map(z=>[z.art[0],q4(z.von),q4(z.bis)]),zfAbsBreite.map(z=>[z.art[0],q4(z.von),q4(z.bis)])]);
    const sum=(art,liste)=>+liste.filter(z=>z.art===art).reduce((s,z)=>s+(z.bis-z.von),0).toFixed(4);
    zfAbsStat[zfRfIdx]={etappe:zfRfIdx+1, art:feld?"feld":"zeitfahren", abschnitte:L.length, engstellen:zfAbsBreite.filter(z=>z.art==="engstelle").length, nadeloehre:zfAbsBreite.filter(z=>z.art==="nadeloehr").length,
      ueberholstellen:zfAbsBreite.filter(z=>z.art==="ueberhol").length, schneeStuecke:zfAbsBelag.filter(z=>z.art==="schnee").length, eisFlaechen:zfAbsBelag.filter(z=>z.art==="eis").length,
      anteilSchnee:sum("schnee",zfAbsBelag), anteilEis:sum("eis",zfAbsBelag), anteilSchmal:+(sum("engstelle",zfAbsBreite)+sum("nadeloehr",zfAbsBreite)).toFixed(4),
      staus:0, stauAnzS:0, tackleVersuche:0, tackleOk:0, abprall:0, eisRisiko:0, eisVorsicht:0, ausrutscher:0, stuerze:0, tackleMaxM:0};
  }
  // ---- WIRKUNG IN DER RECHNUNG (Aufrufe: tempoVon 63-07, stepSpurt 64-02) ----
  const zfAbsEisSicher=(u)=>ZF_ABS.eis.sicherMin+ZF_ABS.eis.sicherSk*skillLesen(u,"ROBUST")/100;
  function zfAbsTempo(u){
    if(!zfAbsListe)return 1;
    const z=zfAbsBelagAn(u.pos); if(!z)return 1;
    const s=zfAbsStaerke(z,u.pos);
    if(z.art==="schnee"){ const sk=(0.7*skillLesen(u,"ENDTEMPO")+0.3*skillLesen(u,"WUCHT"))/100; return 1-(zfElAn()?ZF_EL_BELAG.tempo:ZF_ABS.schnee.tempo)*s*(1-sk); }
    const e=zfAbsEis.get(u), ziel=(e&&e.z===z&&e.risiko)?1+ZF_ABS.eis.tempo:zfAbsEisSicher(u);   // vorsichtig (oder noch ohne Wahl): sicheres Tempo
    return 1+(ziel-1)*s;
  }
  function zfAbsZehr(u){
    const z=zfAbsBelagAn(u.pos); if(!z||z.art!=="schnee")return 1;
    return 1+((zfElAn()?ZF_EL_BELAG.zehr:ZF_ABS.schnee.zehr)-1)*zfAbsStaerke(z,u.pos);
  }
  // Wer nicht neben den Vordermann passt, bleibt dahinter: Aufruf in stepSpurt direkt nach der Bewegung (vor = Position vor diesem Schritt)
  function zfAbsKlemme(u,vor){
    if(u.pos<=vor)return;
    let b=null, bg=9;
    for(const o of LAEUFER){ if(o===u||o.fertig!=null||(o.startT||0)>rennT||o.pos<=vor)continue; const d=o.pos-vor; if(d<bg){ b=o; bg=d; } }
    if(!b)return;
    const gap=ZF_ABS.gapM/ZF_ABS_L;
    if(u.pos<=b.pos-gap)return;
    const sp=Math.min(zfAbsSpuren(b.pos),zfAbsSpuren(u.pos));
    if(sp>2)return;                                           // breit genug: Ueberholen frei, wie vorher
    if(u.seite===b.seite&&(zfZsDabei(u)||zfZsDabei(b)))return;   // SCHUTZ (61-12b): Kapitaen und Helfer machen einander Platz
    if(sp-zfAbsPlatz(b)>=zfAbsPlatz(u)-1e-9)return;            // passt daneben (Gnom neben Mensch): vorbei
    const fr=zfAbsFrei.get(u); if(fr&&fr.has(b))return;        // nach gelungenem Tackle darf er an diesem Mann vorbei
    u.pos=Math.max(vor,b.pos-gap); u.v=Math.min(u.v||0,b.v||0);
    let s=zfAbsStau.get(u);
    if(!s||s.b!==b){ s={b,seit:0,n:0,naechst:ZF_ABS_QA&&ZF_ABS_QA.tackle?0.3:ZF_ABS.stauS,frisch:rennT}; zfAbsStau.set(u,s); const st=zfAbsStat[zfRfIdx]; if(st)st.staus++; }
    s.frisch=rennT;
  }
  function zfAbsEisBeginn(u,bz){
    const st=zfAbsStat[zfRfIdx], idx=zfAbsBelag.indexOf(bz), pr=kontaktProfil(null,u.pers);
    let vor=0, n=0; for(const o of LAEUFER){ if(o.fertig!=null||(o.startT||0)>rennT)continue; n++; if(o.pos>u.pos)vor++; }
    const rang=n>1?vor/(n-1):0;                                  // 0 = vorn, 1 = hinten: wer zurueckliegt, riskiert mehr, wer fuehrt, bleibt vorsichtig
    const neigung=zfAbsKl(0.12+0.45*pr.kb/100+0.25*(rang-0.5),0.05,0.8);
    let risiko=kernHash(zfAbsSaat+idx*977,u.id,5)<neigung;
    if(ZF_ABS_QA&&ZF_ABS_QA.risiko!=null)risiko=!!ZF_ABS_QA.risiko;
    const X=ZF_ABS_QA&&ZF_ABS_QA.sturz?0.001:-Math.log(1-0.999*kernHash(zfAbsSaat+idx*977,u.id,17));
    const e={z:bz,risiko,X,integral:0,taumelte:false,gefallen:false};
    zfAbsEis.set(u,e);
    if(st){ if(risiko)st.eisRisiko++; else st.eisVorsicht++; }
    if(!stumm&&(risiko||bahnFokus===u.id))schwebe({...laeuferSchwebeXY(u,-20),txt:zfAbsGeb().glatt+(risiko?": Risiko":": vorsichtig"),life:1.4,crit:false,_laeufer:u.id});
    return e;
  }
  // Aufruf in stepSpurt am Anfang jedes Schritts (nach zfKontaktSchritt): Eis (Taumeln, Sturz) und Tackle im Stau
  function zfAbsSchritt(dt){
    const R=zfKoR, DS=zfKoDS(), st=zfAbsStat[zfRfIdx]; if(!R||!st)return;
    if(ZF_ABS_QA&&ZF_ABS_QA.fokus){ const f=LAEUFER.find(o=>o.n===ZF_ABS_QA.fokus); if(f&&f.fertig==null){ bahnFokus=f.id; bahnFokusAuto=false; } }   // nur Messhebel (Aufnahme): die Kamera folgt diesem Fahrer
    for(const u of LAEUFER){
      if(u.fertig!=null||(u.startT||0)>rennT)continue;
      const zu=zfKoU.get(u); if(!zu)continue;
      // ---- EIS: vorsichtig oder Risiko, je Laeufer und Flaeche hoechstens ein Sturz
      const bz=zfAbsBelagAn(u.pos);
      if(bz&&bz.art==="eis"){
        let e=zfAbsEis.get(u); if(!e||e.z!==bz)e=zfAbsEisBeginn(u,bz);
        if(!e.gefallen&&zu.rest<=0){
          const ueber=Math.max(0,(1+ZF_ABS.eis.tempo-zfAbsEisSicher(u))/0.10);
          e.integral+=(e.risiko?ZF_ABS.eis.gefahr*ueber:ZF_ABS.eis.vorsicht)*dt*DS*zfAbsStaerke(bz,u.pos);
          if(e.integral>=e.X){
            e.gefallen=true; st.stuerze++;
            zfKoSperre(u,zu,"rutsch",ZF_ABS.eis.sturzS,0.15); zfKoSchnittSetzen(u,u,"sturz");
            feed(u.seite,u.n+" rutscht "+zfAbsGeb().glattIn+" aus und stürzt.",true,zfAbsGeb().glatt+" · "+(e.risiko?"Risiko gewählt":"vorsichtig")+" · Sturz kostet "+ZF_ABS.eis.sturzS.toFixed(1).replace(".",",")+" s","eisrutsch");
            R.log.push({t:+rennT.toFixed(3),art:"rutsch",a:u.n,b:u.n,pos:+u.pos.toFixed(4),abstandM:0});
          } else if(!e.taumelte&&e.integral>=0.6*e.X){
            e.taumelte=true; st.ausrutscher++;
            zfKoSperre(u,zu,"ausrutscher",ZF_ABS.eis.taumelS,0.5); zfKoTaumelN.set(u,{t0:rennT,dauer:ZF_KO_TAUMEL_S/DS,b:u});
            R.log.push({t:+rennT.toFixed(3),art:"ausrutscher",a:u.n,b:u.n,pos:+u.pos.toFixed(4),abstandM:0});
          }
        }
      }
      // ---- STAU AN DER ENGSTELLE und Tackle
      const s=zfAbsStau.get(u); if(!s)continue;
      if(rennT-s.frisch>1.5*dt){ zfAbsStau.delete(u); continue; }
      s.seit+=dt*DS; st.stauAnzS+=dt*DS;
      const b=s.b; if(u.seite===b.seite||s.seit<s.naechst||b.fertig!=null)continue;   // Teamkameraden warten
      const zb=zfKoU.get(b); if(!zb||zu.rest>0||zb.rest>0||rennT<(zfAbsCd.get(u)||0))continue;
      const dm=(b.pos-u.pos)*ZF_ABS_L; if(dm>ZF_KO.naeheM||!zfKoFussOk(u,b)||(zfKnAn()&&!zfKnFreiFuer(u,b)))continue;                      // nur bei echter Naehe (Chris 13.12.)
      s.n++; s.naechst=s.seit+ZF_ABS.stauWieder;
      const pr=kontaktProfil(null,u.pers), g=(k)=>kernHash(R.saat+k*131,u.id*64+b.id,s.n);
      if(!(ZF_ABS_QA&&ZF_ABS_QA.tackle)&&g(41)>=(0.35+0.65*pr.kb/100)*(1+zfSoz(u,b,"angreifen")))continue;           // Risikofreudige tackeln eher, wer wartet, wartet
      const ka=zfKoAttr.get(u), kb=zfKoAttr.get(b), kraft=(x)=>x?mische({a:x},{power:60,torment:40})/100:0.5;
      const T=ZF_ABS.tackle, p=zfAbsKl(T.basis+T.jeGroesse*(zfAbsGroesse(u)-zfAbsGroesse(b))+T.jeKraft*(kraft(ka)-kraft(kb)),T.min,T.max), pct=Math.round(p*100);
      let ok=g(42)<p; if(ZF_ABS_QA&&ZF_ABS_QA.tackle)ok=ZF_ABS_QA.tackle==="ok";
      st.tackleVersuche++; if(dm>st.tackleMaxM)st.tackleMaxM=+dm.toFixed(2); zfAbsCd.set(u,rennT+ZF_ABS.pauseS/DS);
      const cap="Chance "+pct+" % · Größe "+String(zfAbsGroesse(u)).replace(".",",")+" gegen "+String(zfAbsGroesse(b)).replace(".",",");
      const ereignis=(art)=>R.log.push({t:+rennT.toFixed(3),art,a:u.n,b:b.n,pos:+b.pos.toFixed(4),abstandM:+dm.toFixed(2),chance:pct,engstelle:true});
      if(ok){
        st.tackleOk++; R.rempler++;
        let f=zfAbsFrei.get(u); if(!f){ f=new Set(); zfAbsFrei.set(u,f); } f.add(b);
        zfKoSperre(u,zu,"stoss",0.3,0.85); zfKoSperre(b,zb,"taumeln",0.6,0.35); zfKoTaumelN.set(b,{t0:rennT,dauer:ZF_KO_TAUMEL_S/DS,b:u});
        feed(b.seite,b.n+" wird an der Engstelle von "+u.n+" zur Seite gedrückt"+zfBzZusatz(u,b)+".",true,"Tackle gelingt · "+cap,"engstelle");
        kommentarEreignis("allg_foul",{name:u.n,gegen:b.n});
        ereignis("raus"); zfKoSchnittSetzen(u,b,"raus"); zfAbsMarkeSetzen(u,b,true);
      } else {
        st.abprall++; R.abgeprallt++;
        zfKoSperre(u,zu,"abprall",0.6,0); zfKoTaumelN.set(u,{t0:rennT,dauer:ZF_KO_TAUMEL_S/DS,b});
        feed(u.seite,u.n+" prallt an der Engstelle an "+b.n+" ab"+zfBzZusatz(u,b)+".",true,"Angriff misslungen · "+cap,"abprall");
        ereignis("abprall"); zfKoSchnittSetzen(u,b,"abprall"); zfAbsMarkeSetzen(u,b,false);
      }
    }
    // erledigte Freigaben aufraeumen: wer weit vor dem Mann liegt, braucht keine mehr
    for(const u of LAEUFER){ const f=zfAbsFrei.get(u); if(f)for(const b of f)if(u.pos>b.pos+0.02)f.delete(b); }
  }
  // ---- DARSTELLUNG (Aufrufe aus 61-09) ----
  // halbe Wegbreite an der Stelle frac (Anteil der Strecke): die Strasse zieht sich in Engstelle und Nadeloehr zusammen, in der Ueberholstelle weitet sie sich (weiche Flanken)
  function zfAbsHalbBreite(frac,basis){
    if(!zfAbsListe)return basis;
    let w=basis;
    for(const z of zfAbsBreite){
      const t=zfAbsKl(Math.min(frac-z.von,z.bis-frac)/0.008,0,1); if(t<=0)continue;
      const ziel=z.art==="engstelle"?ZF_ABS.halb.engstelle:z.art==="nadeloehr"?ZF_ABS.halb.nadeloehr:ZF_ABS.halb.ueberhol;
      w=basis+(ziel-basis)*t*t*(3-2*t);
    }
    return w;
  }
  const zfAbsSchluessel=()=>zfAbsListe?"|abs"+zfAbsSig:"";
  // Faerbt den gemalten Weg ein (Atlas, 61-09 zfHAtlas, nach der Strassen-Schleife und VOR den Schatten): je Viertelmeter-Stueck eine Deckfarbe mit weich auslaufender Staerke in eine
  // eigene Schicht (Ueberlappung ersetzt, kein Doppelstrich), die Schicht liegt nur auf Weg-Bildpunkten. Danach kleine Flecken: Schneewehen, Eisglanz und Risse im Pixel-Raster.
  function zfAbsAtlasMalen(rg,w,scr,rv,AW,AH,leinwand){
    if(!zfAbsListe||!zfAbsBelag.length)return;
    // PM-Sichtung 15.12.: kein Raster, keine geraden Kanten. Der Belag besteht aus kleinen deckenden Zellen (0,3 m), die nur dort gesetzt werden, wo eine weiche Rauschkarte
    // (Verwehungen, Weg-Spur frei, mehr Schnee am Rand) die Schwelle ueberschreitet; Anfang und Ende laufen ueber die Staerke-Rampe unregelmaessig aus, das Pflaster schimmert durch.
    const fracVon=(s)=>(s-w.EXT)/w.L;
    const vn=(x,y,sd)=>{ const x0=Math.floor(x), y0=Math.floor(y), fx=x-x0, fy=y-y0, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy), h=(i,j)=>kernHash(x0+i,y0+j,sd);
      return (h(0,0)*(1-u)+h(1,0)*u)*(1-v)+(h(0,1)*(1-u)+h(1,1)*u)*v; };
    const GB=zfAbsGeb(), PAL=GB.pal, QL=0.92;   // QL: die Zellen reichen nur bis 92 % der Wegbreite (PM 15.12.: die Eisflaeche lief unten ueber den Wegrand auf die Klippe)
    const TLS={schnee:leinwand(AW,AH,true), eis:leinwand(AW,AH,true)}, DS=0.13;
    for(const k in TLS){ TLS[k].getContext("2d").imageSmoothingEnabled=false; }
    zfAbsBelag.forEach((z,zi)=>{
      const tl=TLS[z.art].getContext("2d"), sA=Math.max(0,w.EXT+z.von*w.L-1), sB=Math.min(w.len-0.01,w.EXT+z.bis*w.L+1), pal=PAL[z.art], schnee=z.art==="schnee";
      let prev=null; const fug=[];
      // PM-Sichtung 15.12. (3): BOHLEN = gemalte Holzplanken quer zur Laufrichtung (Brett 0,62 m tief, 2,1 m lang, je Reihe gegeneinander versetzt, dunkles nasses Holz, Fugen nur je Brett, unregelmaessige
      // Brettenden und ausgefranster Rand); LAVAKRUSTE = dunkle Schollen mit leuchtenden Rissen (Voronoi-Zellen, Risse dort, wo die zwei naechsten Mittelpunkte fast gleich weit weg sind), wie der Boden neben dem Weg.
      const bohle=GB.art==="moor"&&!schnee, kruste=GB.art==="hoelle"&&!schnee, PW=0.62, SL=2.1;
      const BOH=[[96,68,42],[84,60,38],[106,76,48],[74,54,34],[90,64,40]], KRU=[[84,64,54],[72,54,46],[60,45,40],[94,72,60]];
      // Weltkoordinaten (nicht Weg-Laenge und Quer-Abstand), um 0,6 rad gedreht, Gitterpunkte voll gestreut, je Scholle ein eigenes Gewicht (verschieden gross) und eine leichte Verwerfung der Koordinaten:
      // so entstehen unregelmaessige, rundliche 5- bis 7-eckige Schollen, die nicht nach dem Weg ausgerichtet sind (PM-Sichtung 15.12. (4): sonst liest sich das Netz als Gitter).
      const krusteFarbe=(wx,wy)=>{
        const CG=1.55, ca=Math.cos(0.6), sa=Math.sin(0.6), ux=wx*ca-wy*sa+1.1*(vn(wx/2.3,wy/2.3,0x84)-0.5), uy=wx*sa+wy*ca+1.1*(vn(wx/2.1+7,wy/2.1,0x85)-0.5), gx=Math.floor(ux/CG), gy=Math.floor(uy/CG);
        let d1=9, d2=9, id=0;
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){ const h1=kernHash(gx+i,gy+j,0x81), h2=kernHash(gx+i,gy+j,0x82), px=(gx+i+0.05+0.9*h1)*CG, py=(gy+j+0.05+0.9*h2)*CG, wt=0.75+0.6*kernHash(gx+i,gy+j,0x86), d=Math.hypot(ux-px,uy-py)/wt; if(d<d1){ d2=d1; d1=d; id=kernHash(gx+i,gy+j,0x83); } else if(d<d2)d2=d; }
        const dd=(d2-d1)/CG;   // 0 genau auf dem Riss
        if(dd<0.032)return [255,214,110];
        if(dd<0.06)return [255,132,34];
        if(dd<0.095)return [150,52,20];
        return KRU[Math.floor(id*KRU.length)%KRU.length].map((v)=>Math.min(255,Math.round(v*(0.9+0.2*Math.min(1,d1/CG)))));
      };
      const DSL=kruste?0.09:DS;   // feinere Zellen fuer die Risse der Lavakruste (sonst brechen sie in Punkte auf)
      for(let s=sA;s<sB;s+=DSL){
        const fm=fracVon(s+DSL/2), env=zfAbsStaerke(z,fm); if(env<=0.01){ prev=null; continue; }
        const hb=Math.max(1,zfHHalbBreite(s+DSL/2)), nq=Math.max(4,Math.round(2*hb/(DSL*1.3))), row=[];
        for(let qi=0;qi<=nq;qi++)row.push(scr(...rv(s,QL*(-1+2*qi/nq))));
        const row1=[]; for(let qi=0;qi<=nq;qi++)row1.push(scr(...rv(s+DSL,QL*(-1+2*qi/nq))));
        for(let qi=0;qi<nq;qi++){
          const qn=-1+2*(qi+0.5)/nq, qm=qn*hb*QL, aq=Math.abs(qn);
          const n1=vn((s+zi*37)/3.2,qm/2.6+zi*11,0x51), n2=vn((s+zi*13)/1.6,qm/1.3,0x52), n2b=vn((s+zi*29)/0.55,qm/0.5,0x54), n3=kernHash(Math.round(s/DSL)+zi*7919,qi,0x53), nz=0.62*n2+0.38*n2b;
          let cB=null, fugeHier=false;
          if(bohle){
            const sm2=s+DSL/2, rw=Math.floor(sm2/PW), fr=sm2/PW-rw, off=kernHash(rw+zi*53,1,0x61)*SL, kq=(qm+off)/SL, kk=Math.floor(kq), fq=kq-kk, lim=hb*QL*(0.84+0.16*kernHash(rw+zi*53,3,0x63));
            if(Math.abs(qm)>lim)continue;                                              // ausgefranster Rand: jede Reihe endet anders
            if(kernHash(rw+zi*53,kk+100,0x64)>env*1.3)continue;                         // am Anfang und Ende fehlen einzelne Bretter
            const ph=0.5*kernHash(rw+zi*53,kk+200,0x65), fr2=((sm2/PW+ph)%1+1)%1; fugeHier=fr2<0.24||fq<0.06;   // jedes Brett hat seine eigene Fugenlage (kein durchgehendes Raster)
            const idb=kernHash(rw*7+zi*53,kk,0x62); cB=BOH[Math.floor(idb*BOH.length)%BOH.length].map((v)=>Math.round(v*(0.92+0.16*n3)));
          }
          const cov=env*(1.05+0.5*(n1-0.5))+(schnee?0.12*aq:0);    // PM-Sichtung 15.12. (2): im Inneren keine Loecher (eckige dunkle Bloecke), Pflaster scheint nur ueber getoente Zellen durch; offene Stellen nur im auslaufenden Rand (env-Rampe)
          if(!bohle&&cov<=nz*0.9)continue;
          const sm=0.5*n1+0.5*n2, c=bohle?(fugeHier?[26,18,12]:cB):kruste?((pw)=>krusteFarbe(pw.gx,pw.gy))(w.stelle(s+DSL/2,qm)):pal[Math.min(pal.length-1,Math.floor((sm*0.8+(1-env)*0.5+(schnee?0.12*(1-aq):0.0))*pal.length))];
          const P=[row[qi],row[qi+1],row1[qi+1],row1[qi]], mx=(P[0][0]+P[1][0]+P[2][0]+P[3][0])/4, my=(P[0][1]+P[1][1]+P[2][1]+P[3][1])/4;
          const male=(ctx2,farbe,ex)=>{ ctx2.fillStyle="rgb("+farbe[0]+","+farbe[1]+","+farbe[2]+")"; ctx2.beginPath();
            P.forEach((pt,m)=>{ const aussen=(qi===0&&(m===0||m===3))||(qi===nq-1&&(m===1||m===2)), dx=pt[0]-mx, dy=pt[1]-my, l=Math.hypot(dx,dy)||1, e=aussen?0:ex, x=pt[0]+dx/l*e, y=pt[1]+dy/l*e; if(m)ctx2.lineTo(x,y); else ctx2.moveTo(x,y); });
            ctx2.closePath(); ctx2.fill(); };
          if(bohle&&fugeHier)fug.push([male,c]); else male(tl,c,bohle?1.4:2.6);
        }
      }
      for(const f of fug)f[0](tl,f[1],0.9);   // Fugen zuletzt: die Nachbarbretter ueberdecken sie nicht
    });
    rg.save(); rg.globalCompositeOperation="source-atop"; rg.globalAlpha=GB.alpha[0]; rg.drawImage(TLS.schnee,0,0); rg.globalAlpha=GB.alpha[1]; rg.drawImage(TLS.eis,0,0); rg.globalAlpha=1;
    // PM-Sichtung 15.12. (2): die Naehte zwischen den gemalten Wegstuecken sind halbdurchsichtig (Alpha < 255) und zeichnen auf hellem Schnee feine graue Linien. Wo Belag liegt, wird die Deckung auf voll gesetzt.
    { const RD2=rg.getImageData(0,0,AW,AH), a2=RD2.data, sd=TLS.schnee.getContext("2d").getImageData(0,0,AW,AH).data, ed=TLS.eis.getContext("2d").getImageData(0,0,AW,AH).data;
      for(let o=3;o<a2.length;o+=4){ if(a2[o]>0&&a2[o]<255&&(sd[o]>0||ed[o]>0))a2[o]=255; }
      rg.putImageData(RD2,0,0); }
    // Flecken (feste Hashes, Pixel-Raster 2): Schneewehen mit blauem Schatten, Eisglanz und Risse
    const G=2, blk=(x,y,wd,ht,f)=>{ rg.fillStyle=f; rg.fillRect(Math.round(x/G)*G,Math.round(y/G)*G,wd*G,ht*G); };
    const hoeheAt=(s)=>{ const f=zfHK(s,0,w.len)/w.SCHRITT, k=Math.min(w.n-2,Math.floor(f)); return zfHL(w.rhPx[k],w.rhPx[k+1],f-k); };
    const punkt=(s,q)=>{ const p=w.stelle(s,q); return scr(p.gx,p.gy,hoeheAt(s)); };
    zfAbsBelag.forEach((z,zi)=>{
      const s0=w.EXT+z.von*w.L, s1=w.EXT+z.bis*w.L, n=Math.round((s1-s0)/(z.art==="schnee"?1.5:1.1));
      for(let i=0;i<n;i++){
        const h=(k)=>kernHash(zi*131+i,k,0x71),  s=s0+(0.05+0.9*h(1))*(s1-s0), fm=fracVon(s), st=zfAbsStaerke(z,fm), hb=zfHHalbBreite(s), q=(h(2)*2-1)*(hb-0.5), p=punkt(s,q);
        if(st<0.4)continue;
        if(GB.art==="wueste"){
          // Sand: kleine Duenen-Wellen (hell oben, warmer Schatten darunter); Schotter: einzelne Kiesel verstreut, helle und dunkle, nie in einer Reihe (keine Linien)
          if(z.art==="schnee"){ const nb=2+Math.floor(h(3)*4); for(let b=0;b<nb;b++){ const ox=(b-nb/2)*G*2.4+(h(4+b)-0.5)*3, oy=(h(10+b)-0.5)*2.4, bw=2+Math.floor(h(20+b)*3); blk(p[0]+ox,p[1]+oy+G,bw,1,"rgba(140,92,48,0.5)"); blk(p[0]+ox,p[1]+oy,bw,1,"rgba(255,236,190,0.9)"); } }
          else { const nk=3+Math.floor(h(3)*4); for(let b=0;b<nk;b++){ const ox=(h(4+b)-0.5)*G*9, oy=(h(10+b)-0.5)*G*4, hell=h(20+b)<0.5; blk(p[0]+ox,p[1]+oy+G,1,1,"rgba(60,40,24,0.55)"); blk(p[0]+ox,p[1]+oy,1+(h(30+b)<0.4?1:0),1,hell?"rgba(226,196,156,0.9)":"rgba(70,46,32,0.85)"); } }
        } else if(GB.art==="moor"){
          // Matsch: nasse Glanzpunkte (hell-gruen) in dunklen Tuempeln; Bohlen: einzelne Moosflecken und helle Holzsplitter (keine Linien)
          if(z.art==="schnee"){ const nb=2+Math.floor(h(3)*4); for(let b=0;b<nb;b++){ const ox=(b-nb/2)*G*2.2+(h(4+b)-0.5)*3, oy=(h(10+b)-0.5)*2.4, bw=2+Math.floor(h(20+b)*3); blk(p[0]+ox,p[1]+oy+G,bw,1,"rgba(30,26,16,0.6)"); blk(p[0]+ox,p[1]+oy,bw,1,h(30+b)<0.5?"rgba(150,176,104,0.8)":"rgba(120,104,66,0.9)"); } }
          else { const nk=3+Math.floor(h(3)*4); for(let b=0;b<nk;b++){ const ox=(h(4+b)-0.5)*G*9, oy=(h(10+b)-0.5)*G*4, moos=h(20+b)<0.5; blk(p[0]+ox,p[1]+oy+G,1,1,"rgba(34,24,14,0.55)"); blk(p[0]+ox,p[1]+oy,1+(h(30+b)<0.4?1:0),1,moos?"rgba(96,140,70,0.9)":"rgba(176,146,98,0.9)"); } }
        } else if(GB.art==="hoelle"){
          // Asche: graue Haeufchen mit dunklem Schatten; Lavakruste: einzelne Glutpunkte (orange, gelb im Kern) zwischen dunklen Schollen, nie in einer Reihe
          if(z.art==="schnee"){ const nb=2+Math.floor(h(3)*4); for(let b=0;b<nb;b++){ const ox=(b-nb/2)*G*2.2+(h(4+b)-0.5)*3, oy=(h(10+b)-0.5)*2.4, bw=2+Math.floor(h(20+b)*3); blk(p[0]+ox,p[1]+oy+G,bw,1,"rgba(20,16,18,0.6)"); blk(p[0]+ox,p[1]+oy,bw,1,"rgba(150,142,142,0.85)"); } }
          else { const nk=3+Math.floor(h(3)*5); for(let b=0;b<nk;b++){ const ox=(h(4+b)-0.5)*G*9, oy=(h(10+b)-0.5)*G*4; blk(p[0]+ox,p[1]+oy,2,1,"rgba(255,120,30,0.9)"); if(h(20+b)<0.6)blk(p[0]+ox+G*0.5,p[1]+oy,1,1,"rgba(255,214,120,0.95)"); blk(p[0]+ox,p[1]+oy+G,2,1,"rgba(20,10,10,0.5)"); } }
        } else if(z.art==="schnee"){
          const nb=2+Math.floor(h(3)*5);
          for(let b=0;b<nb;b++){ const ox=(b-nb/2)*G*2.1+(h(4+b)-0.5)*3, oy=(h(10+b)-0.5)*2; blk(p[0]+ox,p[1]+oy+G,2+Math.floor(h(20+b)*2),1,"rgba(120,150,190,0.55)"); blk(p[0]+ox,p[1]+oy,2+Math.floor(h(20+b)*2),1,"rgba(255,255,255,0.92)"); }
        } else if(h(5)<0.62){
          const l=3+Math.floor(h(6)*5);                       // Eisglanz: helle Streifen laengs
          for(let b=0;b<l;b++)blk(p[0]+b*G*1.4,p[1]-b*G*0.7,1,1,b%3===0?"rgba(255,255,255,0.9)":"rgba(200,236,255,0.8)");
        } else {
          const l=3+Math.floor(h(7)*4), d=h(8)<0.5?1:-1;      // Riss: dunkelblaue Zickzacklinie
          for(let b=0;b<l;b++)blk(p[0]+b*G*d*1.3,p[1]+(b%2?G:0)+b*0.5*G,1,1,"rgba(40,78,130,0.8)");
        }
      }
    });
    rg.restore();
  }
  // Ring und Pfeil beim Tackle (nur Bild, PM-Sichtung 15.12.: im Gedraenge muss erkennbar sein, wer wen tackelt): Angreifer orange (Abprall blau), Getackelter gelb, dazwischen ein Pfeil.
  function zfAbsMarkeSetzen(a,b,ok){ const dauer=2.6/zfKoDS(); zfAbsMarkeN.set(a,{t0:rennT,dauer,rolle:"a",ok,gegen:b}); zfAbsMarkeN.set(b,{t0:rennT,dauer,rolle:"b",ok,gegen:a}); }
  // Aufruf je Figur in der Zeichenschleife (65-02): nur merken, wo sie steht; gezeichnet wird NACH allen Figuren (zfAbsMarkePost), damit kein grosser Nachbar Ring und Pfeil verdeckt.
  function zfAbsMarke(u,x,y,sk){
    const m=zfAbsMarkeN.get(u); if(!m||rennT<m.t0-1e-6||rennT>=m.t0+m.dauer)return;
    m.x=x; m.y=y; m.sk=sk; m.bild=rennT;
  }
  function zfAbsMarkePost(textF){
    for(const a of LAEUFER){
      const m=zfAbsMarkeN.get(a); if(!m||m.rolle!=="a"||m.bild!==rennT)continue;
      const mb=zfAbsMarkeN.get(m.gegen); if(!mb||mb.bild!==rennT)continue;
      const p=(rennT-m.t0)/m.dauer, g=Math.max(2,Math.round(zfIsoStufe()/18)), sk=m.sk, e=g*sk*0.42, al=0.95*(p<0.8?1:(1-p)/0.2), puls=1+0.1*Math.sin(p*18);   // e = eine Ring-Einheit in Bildpunkten
      const fa=m.ok?"#ff7a2a":"#7fc4ff", fb="#ffe14a", ya=m.y+16, yb=mb.y+16;
      ctx.save(); ctx.globalAlpha=al; ctx.lineWidth=Math.max(2,g*0.7); ctx.imageSmoothingEnabled=false;
      for(const [x,y,f,r] of [[mb.x,yb,fb,10],[m.x,ya,fa,8]]){ ctx.strokeStyle=f; ctx.beginPath(); ctx.ellipse(x,y,r*e*puls,r*e*0.5*puls,0,0,6.283); ctx.stroke(); }
      const dx=mb.x-m.x, dy=yb-ya, l=Math.hypot(dx,dy);
      if(l>14*e){
        const ux=dx/l, uy=dy/l, x0=m.x+ux*9*e, y0=ya+uy*4.5*e, x1=mb.x-ux*11*e, y1=yb-uy*5.5*e;
        ctx.strokeStyle=fa; ctx.fillStyle=fa; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1+ux*3*e,y1+uy*3*e); ctx.lineTo(x1-uy*3*e,y1+ux*3*e); ctx.lineTo(x1+uy*3*e,y1-ux*3*e); ctx.closePath(); ctx.fill();
      }
      // Pfeilspitzen ueber den Koepfen und die Beschriftung: wer (orange) tackelt wen (gelb)
      const kopf=(x,y,f)=>{ ctx.fillStyle=f; ctx.beginPath(); ctx.moveTo(x,y-46*sk*0.9); ctx.lineTo(x-5*e,y-46*sk*0.9-9*e); ctx.lineTo(x+5*e,y-46*sk*0.9-9*e); ctx.closePath(); ctx.fill(); };
      kopf(mb.x,mb.y,fb); kopf(m.x,m.y,fa);
      const fs=Math.round(4.2*g+8), t1=a.n.toUpperCase(), t2="  \u25B6  ", t3=m.gegen.n.toUpperCase(), t4=m.ok?"   Tackle gelingt":"   Abprall";
      ctx.font="bold "+fs+"px 'Barlow Condensed', sans-serif"; ctx.textAlign="left"; ctx.textBaseline="middle";
      const w1=ctx.measureText(t1).width, w2=ctx.measureText(t2).width, w3=ctx.measureText(t3).width, w4=ctx.measureText(t4).width, tw=w1+w2+w3+w4+fs, th=fs*1.6;
      const cx=(m.x+mb.x)/2, cy=Math.min(m.y,mb.y)-46*sk*0.9-18*e-th*0.7, x0=cx-tw/2+fs/2;
      ctx.globalAlpha=al*0.86; ctx.fillStyle="#0b1424"; ctx.fillRect(cx-tw/2,cy-th/2,tw,th);
      ctx.globalAlpha=al; ctx.strokeStyle=fa; ctx.lineWidth=2; ctx.strokeRect(cx-tw/2,cy-th/2,tw,th);
      const T=(t,x,f)=>{ ctx.fillStyle=f; textF.call(ctx,t,x,cy+1); };
      T(t1,x0,fa); T(t2,x0+w1,"#ffffff"); T(t3,x0+w1+w2,fb); T(t4,x0+w1+w2+w3,"#cfd8e6");
      ctx.restore();
    }
  }
  // Felsen an den Kanten der Engstellen (Aufruf aus 61-09 zfHWelt, nur mit eingebetteten Requisiten): vorn flache Teile (verdecken keine Figur), hinten hohe. c = {prop,posS,hAt,EXT,L}
  function zfAbsFelsen(gc,c){
    if(!zfAbsListe||!gc.req||!gc.req.fuss||!gc.req.fuss.r_fels_gross||!gc.req.fuss.r_fels_klein)return;
    for(const z of zfAbsBreite){
      if(z.art!=="engstelle"&&z.art!=="nadeloehr")continue;
      const s0=c.EXT+(z.von-0.006)*c.L, s1=c.EXT+(z.bis+0.006)*c.L;
      for(let s=s0,i=0;s<s1;s+=1.5,i++){
        const a=c.posS(s,0), vorn=(a.tx-a.ty)>=0?1:-1, hb=zfHHalbBreite(s);
        for(const sg of [-1,1]){
          const p=c.posS(s,sg*(hb+0.85+0.25*kernHash(i,sg,0x9c)));
          const name=sg===vorn?"fels_klein":(i%2?"fels_gross":(gc.req.fuss.r_fels_breit?"fels_breit":"fels_gross"));
          c.prop("r_"+name,p.gx,p.gy,c.hAt(p.gx,p.gy),1,{spiegel:((i+(sg>0?1:0))%2)===0});
        }
      }
    }
  }
  // ==================== S3: SPEZIALISTEN SICHTBAR (Chris 14.12.): Rahmen am Namen und Pfeil ueber der Figur ====================
  // NUR ANZEIGE (Fingerabdruck): gelesen werden die vorhandenen Werte ENDTEMPO, ANTRITT, ROBUST und der Slot-Rang (zfRfSlot, 61-12); geschrieben wird nur modulweiter Bildzustand
  // (WeakMap, Array), nie ein Feld am Laeufer, kein rr(). Nur mit dem Stempel streckenAbschnitte (zfAbAn). Konzept Abschnitt 8a, Stufe 2, Doku Abschnitt 20.
  //  - ROLLEN (je Fahrer hoechstens eine Spezialitaet): Bergfahrer = ENDTEMPO (Bergfaehigkeit, wie tempoVon am Anstieg), Sprinter = ANTRITT, Spezialist fuer schlechten Untergrund =
  //    ROBUST (Fahrsicherheit: Eis, Kopfstein). Gut heisst: mindestens 0,6 Standardabweichungen ueber dem eigenen Team, je Team und Typ hoechstens zwei, ein Fahrer nur ein Typ (zuerst der
  //    deutlichste). Kapitaen = Slot 1 der Aufstellung, immer gelb, daneben kann er zusaetzlich seine Spezialitaet tragen (links gelb, rechts die Spezialitaet).
  //  - PFEIL: ein Spezialist (nicht der Kapitaen als solcher) bekommt etwa 5 Sekunden einen kleinen Pfeil nach oben ueber der Figur, wenn sein passender Abschnitt BEGINNT:
  //    Anstieg (Steigungszone ab 6 % der Strecke Laenge), Zielgerade (letzte 14 %), Schnee, Eis, Kopfstein, Dirt. Ohne Text; die Farbe ist die des Rahmens.
  const ZF_SPEZ=Object.freeze({
    berg:Object.freeze({skill:"ENDTEMPO",farbe:"#e5534b",name:"Bergfahrer"}),
    sprint:Object.freeze({skill:"ANTRITT",farbe:"#4cc36a",name:"Sprinter"}),
    spez:Object.freeze({skill:"ROBUST",farbe:"#ffffff",name:"Spezialist"}),
    kap:Object.freeze({farbe:"#f2c230",name:"Kapitän"}),
    z:0.6, jeTeam:2, sekunden:5, steigMin:0.06, zielgerade:0.14
  });
  let zfSpezCache=null;
  const zfSpezSt=new WeakMap(), zfSpezListe=[];
  function zfSpezRollen(){
    const L=LAEUFER; if(!L.length)return null;
    if(zfSpezCache&&zfSpezCache.l0===L[0]&&zfSpezCache.n===L.length)return zfSpezCache.map;
    const map=new Map(), kand=[];
    for(const typ of ["berg","sprint","spez"]){
      const sk=ZF_SPEZ[typ].skill;
      for(const seite of [...new Set(L.map(u=>u.seite))]){   // gut heisst: gut IM EIGENEN TEAM (sonst bekaeme nur das staerkere Team Rahmen)
        const T=L.filter(u=>u.seite===seite), w=T.map(u=>skillLesen(u,sk)), m=w.reduce((p,q)=>p+q,0)/w.length, sd=Math.sqrt(w.reduce((p,q)=>p+(q-m)*(q-m),0)/w.length)||1;
        T.forEach((u,i)=>{ const z=(w[i]-m)/sd; if(z>=ZF_SPEZ.z)kand.push({u,typ,z}); });
      }
    }
    kand.sort((a,b)=>b.z-a.z||a.u.id-b.u.id);
    const jeTeam=new Map();
    for(const k of kand){
      if(map.has(k.u))continue;
      const key=k.u.seite+"|"+k.typ, n=jeTeam.get(key)||0; if(n>=ZF_SPEZ.jeTeam)continue;
      jeTeam.set(key,n+1); map.set(k.u,{kap:false,typ:k.typ});
    }
    for(const u of L){ const kap=zfRfSlot.get(u)===0; if(kap||!map.has(u))map.set(u,{kap,typ:(map.get(u)||{}).typ||null}); }
    zfSpezCache={l0:L[0],n:L.length,map};
    return map;
  }
  // {kap:bool, typ:"berg"|"sprint"|"spez"|null} oder null (ohne Stempel): fuer die Anzeige (64-06) und den Pfeil
  function zfRolleVon(u){
    if(!zfAbAn())return null;
    const m=zfSpezRollen(); return m?(m.get(u)||null):null;
  }
  // Beginn der passenden Abschnitte (Anteil der Strecke) fuer einen Typ
  function zfSpezBeginne(typ){
    if(typ==="berg")return (BA().gelaende||[]).filter(z=>z.art==="steigung"&&z.bis-z.von>=ZF_SPEZ.steigMin).map(z=>z.von);
    if(typ==="sprint")return [Math.min(1-ZF_SPEZ.zielgerade,1-ZF_ABS.fs-0.02)];
    return [...zfAbsBelag.filter(z=>z.art==="schnee"||z.art==="eis").map(z=>z.von),...(BA().belag||[]).map(z=>z.von)];
  }
  // Aufruf je Figur in der Zeichenschleife (65-02): merkt nur, wo sie steht, wenn ihr Pfeil gerade laeuft; gezeichnet wird nach allen Figuren (zfSpezPost)
  function zfSpezMarke(u,x,y,sk,arg){
    const r=zfRolleVon(u); if(!r||!r.typ||u.fertig!=null||u.raus)return;
    const ke=zfRfIdx+"|"+zfRfSaatEtappe(zfRfIdx);
    let st=zfSpezSt.get(u); if(!st||st.ke!==ke){ st={ke,hit:new Set(),t0:-1}; zfSpezSt.set(u,st); }
    const bg=zfSpezBeginne(r.typ);
    for(let i=0;i<bg.length;i++){
      if(st.hit.has(i))continue;
      if(u.pos>=bg[i]&&u.pos<bg[i]+0.05){ st.hit.add(i); st.t0=rennT; }       // nur wer den Abschnittsbeginn wirklich befaehrt (kein Pfeil im Nachhinein)
      else if(u.pos>=bg[i]+0.05)st.hit.add(i);
    }
    const dauer=ZF_SPEZ.sekunden/zfKoDS(), laeuft=st.t0>=0&&rennT>=st.t0&&rennT<st.t0+dauer, zeigt=zfSwHover===u.id;
    // 29.12. (nur Bild): das Dreieck (rot Bergfahrer, gruen Sprinter, weiss Spezialist) steht nur noch beim Zeigen auf den Fahrer (dann mit Wort) oder, wenn gerade sein Untergrund beginnt,
    // bei den Fahrern im Blick der Regie; sonst lagen ueber dem ganzen Feld unerklaerte Zeichen.
    if(!zeigt&&!(laeuft&&zfIsoImBlick(u)))return;
    zfSpezListe.push({x,y,sk,top:zfSpezOben(arg||u,y,sk),p:laeuft?(rennT-st.t0)/dauer:0.4,farbe:ZF_SPEZ[r.typ].farbe,u,wort:zeigt?ZF_SPEZ[r.typ].name:""});
  }
  // Sonde: wessen Pfeil gerade laeuft (nur Messung)
  function zfSpezAktiv(){ const d=ZF_SPEZ.sekunden/zfKoDS(); return LAEUFER.filter(u=>{ const st=zfSpezSt.get(u); return st&&st.t0>=0&&rennT>=st.t0&&rennT<st.t0+d; }).map(u=>u.n); }
  // Oberkante der sichtbaren Figur auf dem Schirm: dieselbe Figur (dasselbe Zeichen-Argument wie in 65-02) wird einmal an eine kleine Messleinwand gezeichnet, die oberste
  // nicht durchsichtige Zeile ist ihre Hoehe ueber dem Anker (gilt fuer Pixel- wie Baukasten-Figur); der Sprite wird um (x, y+16) mit sk skaliert gezeichnet (65-02)
  let zfSpezMess=null;
  function zfSpezOben(arg,y,sk){
    let h=36.5;
    try{
      const W=192, H=192, anker=150;
      if(!zfSpezMess){ zfSpezMess=document.createElement("canvas"); zfSpezMess.width=W; zfSpezMess.height=H; }
      const cx=zfSpezMess.getContext("2d",{willReadFrequently:true}); cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,W,H); cx.imageSmoothingEnabled=false;
      zeichneSprite(cx,{...arg,x:W/2,y:anker},W/2,anker,false);
      const px=cx.getImageData(0,0,W,H).data; let oben=-1;
      for(let yy=0;yy<H&&oben<0;yy++)for(let xx=0;xx<W;xx++)if(px[(yy*W+xx)*4+3]>16){ oben=yy; break; }
      if(oben>=0)h=anker-oben;
    }catch(err){}
    return y+16-(16+h)*sk;
  }
  function zfSpezPost(){
    if(!zfSpezListe.length)return;
    const g=Math.max(2,Math.round(zfIsoStufe()/18));
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.lineJoin="round";
    for(const q of zfSpezListe){
      // Chris 15.12.: nur ein kleiner Indikator, nicht groesser als der Kopf: ein schlankes Dreieck (Breite etwa Kopfbreite) knapp ueber dem Kopf, ohne Stiel
      const e=g*q.sk*0.42, wipp=0.8*e*Math.sin(q.p*5*6.283), al=q.p<0.8?1:(1-q.p)/0.2;
      const ax=Math.round(q.x), pl=zfEtikPlatz(ax,5*e,Math.round(q.top-5.7*e),Math.round(4.2*e)), by=Math.round(pl.y0+4.2*e+wipp);   // by = Unterkante des Dreiecks; weicht Namensschildern und Etiketten aus
      ctx.globalAlpha=al; ctx.lineWidth=Math.max(1,g*0.3); ctx.strokeStyle="#0b1424"; ctx.fillStyle=q.farbe;
      ctx.beginPath(); ctx.moveTo(ax,by-4.2*e); ctx.lineTo(ax+2.5*e,by); ctx.lineTo(ax-2.5*e,by); ctx.closePath();
      ctx.stroke(); ctx.fill();
      if(q.wort){ ctx.font="800 "+Math.max(14,Math.round(H*0.02))+"px "+ZF_SCHRIFT; ctx.textAlign="center"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.strokeText(q.wort,ax,by-4.2*e-6); ctx.fillText(q.wort,ax,by-4.2*e-6); }
    }
    ctx.restore(); zfSpezListe.length=0;
  }
  // ---- Sichern/Zurueck (zfRfSichern/zfRfZurueck, 61-12) und Sonde ----
  function zfAbsSichern(){ return {liste:zfAbsListe,belag:zfAbsBelag,breite:zfAbsBreite,sig:zfAbsSig,saat:zfAbsSaat,stat:zfAbsStat.map(s=>s&&{...s}),qa:ZF_ABS_QA}; }
  function zfAbsZurueck(a){
    if(!a){ zfAbsListe=null; zfAbsBelag=[]; zfAbsBreite=[]; zfAbsSig=""; return; }
    zfAbsListe=a.liste; zfAbsBelag=a.belag; zfAbsBreite=a.breite; zfAbsSig=a.sig; zfAbsSaat=a.saat; ZF_ABS_QA=a.qa;
    zfAbsStat.length=0; for(const s of a.stat)zfAbsStat.push(s);
  }
  function zfAbsStand(){
    return {an:!!zfAbsListe, gebiet:zfRfGebiet(), etappe:zfRfIdx+1,
      liste:zfAbsListe?zfAbsListe.map(z=>({von:+z.von.toFixed(4),bis:+z.bis.toFixed(4),belag:z.belag,art:z.art,spuren:z.spuren})):null,
      etappen:zfAbsStat.slice(0,zfRfIdx+1).map(s=>s&&{...s}),
      pfeile:zfAbAn()?zfSpezAktiv():null,
      rollen:zfAbAn()?LAEUFER.map(u=>{ const r=zfRolleVon(u); return {n:u.n,seite:u.seite,kap:!!(r&&r.kap),typ:r?r.typ:null,groesse:u.groesse}; }):null};
  }
