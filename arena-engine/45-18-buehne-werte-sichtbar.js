  // <hash-aus> ================== WERTE SICHTBAR (30.12., Chris: „alle Disziplinen, alle Stats auch nutzen") ==================
  // Reine Anzeige: welcher Wert entscheidet gerade? Liest nur bereits Enthuelltes und den Attributbogen, kein rr(), kein Feld an
  // Teilnehmern. HOECHSTENS EINE Aussage gleichzeitig, danach eine Pause. Gelungen = gruen mit Haken, misslungen = rot mit Kreuz.
  const WSI=Object.freeze({dauerS:2.8, pauseS:3.2, ruheS:6});
  // Dieselben Namen wie in der Spielerakte (PROGRESSION_ATTRIBUTE_LABEL, lib/training/klassen-texte.ts; der Test
  // tests/arena-werte-schild-namen.test.ts haelt beide gleich). Die Saetze bleiben deutsch.
  const WSI_NAMEN=Object.freeze({intelligence:"Intelligence", awareness:"Awareness", determination:"Determination", will:"Will",
    dexterity:"Dexterity", charisma:"Charisma", health:"Health", stamina:"Stamina"});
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
  // Zonen, in die kein Schild ragt: Spielstand mit Uhr oben Mitte, die Teamkarten oben links und rechts.
  const wsiSperren=()=>[{x:W/2-190,y:0,w:380,h:96},{x:0,y:0,w:250,h:86},{x:W-250,y:0,w:250,h:86}];
  // DAS SCHILD (Regeln: docs/regeln/werte-sichtbar.md), in Bildschirm-Pixeln. (ax, ay) = Scheitel der Figur, zu der es gehoert.
  // Oben "✓/✗ WERT", darunter "Name: Satz"; ein Zeiger fuehrt bis an den Kopf. Plaetze in dieser Reihenfolge: ueber dem Kopf,
  // rechts, links daneben, darunter. Genommen wird der erste, der ganz in `F` {l,r,o,u} liegt und keine Sperrzone {x,y,w,h}
  // (Spielstand, Tafeln, Zahlen) beruehrt.
  function wsiSchild(ax,ay,m,k,F,sperr,breit){
    const rand=m.gut?"#4fd06a":"#ff6b5e", kopf=(m.gut?"✓ ":"✗ ")+WSI_NAMEN[m.attr].toUpperCase(), text=String(m.u.n||"?")+": "+m.satz;
    const gross="800 "+19*k+"px 'Barlow Condensed',sans-serif", klein="700 "+16*k+"px 'Barlow Condensed',sans-serif";
    ctx.save(); ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.font=gross; const w1=ctx.measureText(kopf).width;
    ctx.font=klein; const w=Math.max(w1,ctx.measureText(text).width)+20*k, h=44*k;
    const s2=Math.max(34*k,(breit||0)+14*k);   // neben der Figur: an ihrer Breite vorbei, sonst deckt das Schild sie zu
    const orte=[[ax-w/2,ay-h-18*k],[ax-w/2,ay-h-48*k],[ax-s2-w,ay-h-18*k],[ax+s2,ay-h-18*k],[ax+s2,ay-h/2+12*k],[ax-s2-w,ay-h/2+12*k],[ax+s2,ay+40*k],[ax-s2-w,ay+40*k]];
    const frei=([x,y])=>x>=F.l&&x+w<=F.r&&y>=F.o&&y+h<=F.u&&!(sperr||[]).some(z=>x<z.x+z.w&&x+w>z.x&&y<z.y+z.h&&y+h>z.y);
    let o=orte.find(frei);
    if(!o)o=[Math.max(F.l,Math.min(F.r-w,ax-w/2)),Math.max(F.o,Math.min(F.u-h,ay-h-18*k))];
    const x=o[0], y=o[1];
    // Zeiger: vom Rand des Schilds bis an den Scheitel
    const px=Math.max(x+8*k,Math.min(x+w-8*k,ax)), py=Math.max(y,Math.min(y+h,ay)), tx=ax, ty=ay+2*k;
    ctx.lineCap="round"; ctx.strokeStyle="rgba(8,11,17,.9)"; ctx.lineWidth=6*k; ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(tx,ty); ctx.stroke();
    ctx.strokeStyle=rand; ctx.lineWidth=3*k; ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(tx,ty); ctx.stroke();
    ctx.fillStyle=rand; ctx.beginPath(); ctx.arc(tx,ty,4.5*k,0,6.2832); ctx.fill();
    ctx.fillStyle="rgba(10,13,20,.95)"; ctx.fillRect(x,y,w,h); ctx.strokeStyle=rand; ctx.lineWidth=2.4*k; ctx.strokeRect(x,y,w,h);
    ctx.font=gross; ctx.fillStyle=rand; ctx.fillText(kopf,x+w/2,y+13*k);
    ctx.font=klein; ctx.fillStyle="#f2efe6"; ctx.fillText(text,x+w/2,y+31*k);
    ctx.restore();
  }

  // HALTUNG (nur aus vorhandenen Bildern): die ganze Figur kippt um ihre Fuesse. `vor` = Richtung zum Tisch (+1 rechts, -1 links).
  // Gelungen: beugt sich vor und federt (Charisma: huepft). Misslungen: sackt zurueck und wird kleiner; Nerven (Wille, Geschick,
  // Charisma) zittern und schuetteln sich sichtbar.
  function wsiKippe(m,vor){
    const q=m.q, e=Math.max(0,Math.min(1,q/0.3,(WSI.dauerS-q)/0.3));
    const nerv=!m.gut&&(m.attr==="will"||m.attr==="dexterity"||m.attr==="charisma");
    if(m.gut)return {a:vor*0.24*e, sy:1, dx:0, dy:-Math.abs(Math.sin(q*7))*(m.attr==="charisma"?12:4)*e};
    if(nerv)return {a:Math.sin(q*24)*0.16*e, sy:1-0.06*e, dx:Math.sin(q*41)*4*e, dy:0};
    return {a:-vor*0.26*e, sy:1-0.14*e, dx:0, dy:3*e};
  }
  // Zeichnet `bild()` mit der Kippe um den Fusspunkt (fx, fy).
  function wsiGekippt(t,fx,fy,bild){
    if(!t){ bild(); return; }
    ctx.save(); ctx.translate(fx+t.dx,fy+t.dy); ctx.rotate(t.a); ctx.scale(1,t.sy); ctx.translate(-fx,-fy); bild(); ctx.restore();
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
  // ---------------- Wettessen: was diese Runde am Platz ueber einen Wert erzaehlt (`st` = weGbStand) ----------------
  function wsiWettessenRunde(art,u,st){
    const r=st.r, G=st.G, g=st.g; if(!g||G.gestoert||r.gestoert)return [];
    const W=(k)=>wsiWert(u,k), aus=[], key=u.id+":"+st.ri;
    const nimm=(attr,gut,satz,prio,ab)=>{ if(st.ph>=ab)aus.push({u,attr,gut,satz,prio,ri:st.ri,key:key+":"+attr+":"+satz}); };
    const stark=W("health")>=W("stamina")?"health":"stamina", schwach=W("health")<=W("stamina")?"health":"stamina";
    const ende=r.punkte?G.fertig:(G.ende||0.86), hinten=bnBlockVon(art,st.ri)===2;
    if(G.gewalt)nimm("determination",true,"stopft den letzten Bissen rein",9,ende-0.18);
    if(!r.punkte&&r.knapp&&!G.spei&&W("determination")<55)nimm("determination",false,"gibt beim letzten Bissen auf",8,ende-0.05);
    if(G.spei&&W("health")<60)nimm("health",false,"der Magen streikt",8,ende);
    if(r.mauer&&!r.punkte&&!G.spei&&W(schwach)<60)nimm(schwach,false,"da passt nichts mehr rein",8,G.start+0.12);
    if(r.mauer&&r.punkte&&W(stark)>=65)nimm(stark,true,"ist voll und isst trotzdem weiter",6,G.start+0.12);
    if((g.s==="gross"||g.s==="riesig")&&r.punkte&&G.need<0.8&&W(stark)>=65)
      nimm(stark,true,stark==="health"?"Riesenmagen, passt locker rein":"schaufelt ohne Pause weg",6,G.start+0.14);
    if(hinten&&r.punkte&&W("stamina")>=68)nimm("stamina",true,"hat hinten raus noch Luft",5,G.start+0.14);
    if(hinten&&!r.punkte&&!G.spei&&W("stamina")<55)nimm("stamina",false,"kaut nur noch, es geht nicht mehr",6,G.start+0.2);
    return aus;
  }
  // </hash-aus>
