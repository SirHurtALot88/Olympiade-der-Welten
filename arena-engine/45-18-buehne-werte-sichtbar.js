  // <hash-aus> ================== WERTE SICHTBAR (30.12., Chris: „alle Disziplinen, alle Stats auch nutzen") ==================
  // Reine Anzeige: welcher Wert entscheidet gerade? Liest nur bereits Enthuelltes und den Attributbogen, kein rr(), kein Feld an
  // Teilnehmern. HOECHSTENS EINE Aussage gleichzeitig, danach eine Pause. Gelungen = gruen mit Haken, misslungen = rot mit Kreuz.
  const WSI=Object.freeze({dauerS:2.8, pauseS:3.2, ruheS:6});
  const WSI_NAMEN=Object.freeze({intelligence:"INTELLIGENZ", awareness:"ÜBERSICHT", determination:"ENTSCHLOSSENHEIT", will:"WILLENSKRAFT",
    dexterity:"GESCHICK", charisma:"CHARISMA", health:"GESUNDHEIT", stamina:"AUSDAUER"});
  const wsiBogen=new WeakMap();
  function wsiWert(u,k){
    let a=wsiBogen.get(u);
    if(!a){ const p=(u.side===1?OPP:SQUAD).find(x=>x&&x.n===u.n); a=(p&&p.a)||{}; wsiBogen.set(u,a); }
    const v=a[k]; return typeof v==="number"&&isFinite(v)?v:50;
  }
  const wsiSt={akt:null, frei:0, t:0, gesehen:new Set(), gesagt:new Set(), zahl:Object.create(null)};
  // Laeuft die Buehne rueckwaerts (neues Spiel, Zurueckspulen), faengt alles von vorn an.
  function wsiUhr(){
    if(buehneT<wsiSt.t-0.001){ wsiSt.akt=null; wsiSt.frei=0; wsiSt.gesehen.clear(); wsiSt.gesagt.clear(); wsiSt.zahl=Object.create(null); }
    wsiSt.t=buehneT;
  }
  // Die laufende Aussage {u,attr,gut,satz,t0,q} oder null.
  function wsiAktiv(){
    wsiUhr();
    const m=wsiSt.akt; if(!m||done)return null;
    const q=buehneT-m.t0; if(q<0||q>=WSI.dauerS)return null;
    m.q=q; return m;
  }
  // `liste`: Kandidaten {u,attr,gut,satz,prio,key}. Jeder `key` wird nur einmal geprueft; gezeigt wird der deutlichste, seltene Werte zuerst.
  // Dieselbe Aussage ueber dieselbe Figur faellt nur einmal je Spiel; Alltaegliches (prio unter 5) erst nach laengerer Ruhe.
  function wsiMelde(liste){
    wsiUhr();
    const frisch=liste.filter(c=>c&&!wsiSt.gesehen.has(c.key));
    for(const c of frisch)wsiSt.gesehen.add(c.key);
    if(!running||done||buehneT<wsiSt.frei||!frisch.length)return;
    let best=null, bv=-1e9;
    for(const c of frisch){ if(wsiSt.gesagt.has(c.u.id+"|"+c.satz)||(c.prio<5&&buehneT<wsiSt.frei+WSI.ruheS))continue; const v=c.prio+Math.abs(wsiWert(c.u,c.attr)-55)/10-(wsiSt.zahl[c.attr]||0)*1.5; if(v>bv){ bv=v; best=c; } }
    if(!best)return;
    wsiSt.gesagt.add(best.u.id+"|"+best.satz); wsiSt.akt={...best, t0:buehneT+(best.spaeter||0), q:0}; wsiSt.zahl[best.attr]=(wsiSt.zahl[best.attr]||0)+1;
    wsiSt.frei=buehneT+(best.spaeter||0)+WSI.dauerS+WSI.pauseS;
  }
  // Schild in Bildschirm-Pixeln: (x, y) ist der Punkt ueber dem Kopf. Es bleibt immer ganz in `F` {l,r,o,u}; waere oben kein Platz,
  // rueckt es neben die Figur. Oben der Wert, darunter ein kurzer Satz.
  function wsiSchild(x,y,m,mass,F){
    const k=mass||1, rand=m.gut?"#4fd06a":"#ff6b5e", kopf=(m.gut?"✓ ":"✗ ")+WSI_NAMEN[m.attr];
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font="800 "+17*k+"px 'Barlow Condensed',sans-serif"; const w1=ctx.measureText(kopf).width;
    ctx.font="700 "+14*k+"px 'Barlow Condensed',sans-serif"; const w=Math.max(w1,ctx.measureText(m.satz).width)+18*k, h=38*k;
    const seitlich=y-h<F.o, x0=x;
    if(seitlich){ x+=(x<(F.l+F.r)/2?1:-1)*(w/2+30*k); y=Math.max(F.o+h,y+h); }
    x=Math.max(F.l+w/2+2,Math.min(F.r-w/2-2,x)); y=Math.max(F.o+h,Math.min(F.u,y));
    ctx.fillStyle="rgba(10,13,20,.94)"; ctx.fillRect(x-w/2,y-h,w,h); ctx.strokeStyle=rand; ctx.lineWidth=2.4*k; ctx.strokeRect(x-w/2,y-h,w,h);
    // Pfeil zur Figur: unten, oder an der Seite, wenn das Schild neben ihr steht.
    ctx.fillStyle=rand; ctx.beginPath();
    if(seitlich){ const s=x0<x?-1:1, kx=x+s*w/2; ctx.moveTo(kx,y-h/2-6*k); ctx.lineTo(kx+s*9*k,y-h/2); ctx.lineTo(kx,y-h/2+6*k); }
    else { ctx.moveTo(x-6*k,y); ctx.lineTo(x,y+8*k); ctx.lineTo(x+6*k,y); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f2efe6"; ctx.fillText(m.satz,x,y-11*k);
    ctx.font="800 "+17*k+"px 'Barlow Condensed',sans-serif"; ctx.fillStyle=rand; ctx.fillText(kopf,x,y-28*k);
    ctx.restore();
  }

  // ---------------- Speed-Schach: was der letzte enthuellte Zug von `u` ueber einen Wert erzaehlt ----------------
  const wsiSatz=(u,attr,gut,satz,prio,key)=>({u,attr,gut,satz,prio,key});
  function wsiSchachZug(art,u,key){
    const r=u.runden[u.aktuell]; if(!r||r.gestoert)return [];
    const gut=r.ereignis===art.erfolgWort, lokal=bnLokal(art,u.aktuell), NB=bnBlockN(art);
    const v=u.verlauf?u.verlauf[u.aktuell]:0, vor=u.aktuell>0&&u.verlauf?u.verlauf[u.aktuell-1]:0;
    const W=(k)=>wsiWert(u,k), aus=[];
    const nimm=(attr,g,satz,prio)=>aus.push(wsiSatz(u,attr,g,satz,prio,key+":"+attr));
    if(r.uhr!=null&&r.uhr>0&&r.uhr<SCHACH_ZEITNOT_S){
      if(gut&&W("will")>=58)nimm("will",true,"ruhige Hand in Zeitnot",9);
      if(!gut&&W("will")<55)nimm("will",false,"die Hand zittert",9);
      if(gut&&W("dexterity")>=68)nimm("dexterity",true,"blitzschnell an der Uhr",8);
      if(!gut&&W("dexterity")<48)nimm("dexterity",false,"stößt fast eine Figur um",8);
    }
    const stark=W("intelligence")>=W("awareness")?"intelligence":"awareness";
    const schwach=W("intelligence")<=W("awareness")?"intelligence":"awareness";
    if(lokal>=2&&Math.sign(v)!==Math.sign(vor)&&Math.abs(v)>=30){
      if(gut&&W(stark)>=55)nimm(stark,true,stark==="intelligence"?"sieht die Gabel kommen":"hat die Drohung gesehen",8);
      if(!gut&&W(schwach)<60)nimm(schwach,false,schwach==="intelligence"?"rechnet falsch":"übersieht die Dame",8);
      for(const c of aus)if(c.prio===8&&c.attr!=="dexterity")c.spaeter=2.2;   // erst nach dem grossen KIPP-ZUG-Banner: nur eine Aussage zugleich
    } else {
      if(gut&&W(stark)>=72)nimm(stark,true,stark==="intelligence"?"rechnet drei Züge voraus":"liest das ganze Brett",4);
      if(!gut&&W(schwach)<45)nimm(schwach,false,schwach==="intelligence"?"verrechnet sich":"übersieht eine Figur",4);
    }
    if(v<=-60&&lokal>=5){
      if(gut&&W("determination")>=60)nimm("determination",true,"gibt noch nicht auf",7);
      if(!gut&&W("determination")<48)nimm("determination",false,"winkt innerlich ab",7);
    }
    if(lokal>=NB-3){
      if(!gut&&W("will")<48)nimm("will",false,"wird müde",6);
      if(gut&&W("will")>=72)nimm("will",true,"hält die Spannung",5);
      if(gut&&W("determination")>=72)nimm("determination",true,"beißt sich fest",5);
    }
    if(gut&&v>=50&&W("charisma")>=62)nimm("charisma",true,"grinst den Gegner an",5);
    if(!gut&&v<=-50&&W("charisma")<40)nimm("charisma",false,"wirkt verunsichert",3);
    return aus;
  }
  // Die Nahaufnahme (46-20: Fehlgriff, Zeitnot, Zoegern) benennt immer den Wert dahinter.
  function wsiSchachNah(n){
    const u=n.u, W=(k)=>wsiWert(u,k);
    if(n.art==="zeitnot")return W("will")>=55?wsiSatz(u,"will",true,"Zeitnot, aber ruhige Hand"):wsiSatz(u,"will",false,"Zeitnot, die Hand zittert");
    if(n.art==="zoegern")return W("determination")>=55?wsiSatz(u,"determination",true,"überlegt lange, bleibt dran"):wsiSatz(u,"determination",false,"traut sich nicht");
    const k=W("intelligence")<=W("awareness")?"intelligence":"awareness";
    return wsiSatz(u,k,false,k==="intelligence"?"Fehlgriff: verrechnet":"Fehlgriff: nicht gesehen");
  }
  // Haltung zur Aussage: Versatz der sitzenden Figur (zum Brett `zu` vor, sonst zurueck/zittern).
  function wsiHaltung(m,u,q,mitte){
    if(!m||m.u!==u)return null;
    const e=Math.min(1,m.q/0.35,(WSI.dauerS-m.q)/0.35), dx=mitte[0]-q[0], dy=mitte[1]-q[1], l=Math.hypot(dx,dy)||1;
    const zittern=!m.gut&&(m.attr==="will"||m.attr==="dexterity"||m.attr==="charisma");
    const vor=m.gut?(m.attr==="charisma"?0:16):(zittern?0:-13);
    return {dx:dx/l*vor*e+(zittern?Math.sin(buehneT*38)*3.4*e:0), dy:dy/l*vor*e*(u.side===1?0.3:1)+(m.gut||zittern?0:6*e),
      jubel:m.gut&&m.attr==="charisma", pose:!m.gut&&m.attr==="dexterity"&&m.q<0.9?"treffer":null, prog:m.q};
  }
  // </hash-aus>
