  // <hash-aus> TDM-DUELLSICHT (30.12., Chris: "weniger hektisch"): reine Anzeige (Kameraplan, Marken, Satz); kein rr(), kein Feld an Kaempfer- oder Einheitenobjekten.
  // ==================== TDM: EIN DUELL NACH DEM ANDEREN ====================
  // Die Kamera bleibt bei EINEM Paar (Angreifer und Ziel), mindestens rund 4,5 s, in derselben Naehe. Nur diese zwei tragen Namen (Gold = greift an, Rot = Ziel),
  // der Rest des Bildes ist abgedunkelt, unten steht ein Satz. Der Plan kommt aus dem vorab gerechneten Gefecht (Ereignisstrom der Regie, 82-04): Uhr in Zuschauersekunden.
  // Rueckweg: ?tdmregie=alt (die alte Regie mit Wichtigkeit und kleinem Fenster).
  const TDM_DUELL=Object.freeze({
    vorSek:5.0,       // so lange vor dem entscheidenden Ereignis darf das Paar ins Bild
    mindestVorSek:2.7,// mindestens so lange davor (sonst sieht man die Annaeherung nicht)
    nachSek:1.8,      // so lange bleibt das Paar nach dem Ereignis stehen
    wahlSek:1.5,      // unter den Ereignissen kurz nach dem ersten gewinnt das wichtigere
    totzone:0.7,      // Bodenmeter: kleinere Bewegungen des Paars verschieben die Kamera nicht
    fahrtRate:2.4,    // Kamerafahrt je Sekunde (Anteil des Restwegs)
  });
  const TDM_DUELL_RANG=Object.freeze({verletzung:3,"foul-gelb":3,"foul-zeit":3,"foul-rot":3,ko:2,falle:2,schwachstelle:1,taumeln:1});
  const tdmDuellAlt=typeof location!=="undefined"&&/[?&]tdmregie=alt(&|$)/.test(location.search||"");

  // Reine Funktion: Ereignisse (wie aus tdmRegieEreignisseAus) -> Abschnitte {von, bis, zeit, a, z, spanne, text, id}, zeitlich geordnet und ohne Ueberlappung.
  function tdmDuellPlan(ereignisse){
    const anker=(ereignisse||[]).filter(e=>e.meta&&TDM_DUELL_RANG[e.meta.typ]&&e.ort&&e.ort.figuren&&e.ort.figuren.length===2&&e.ort.figuren[0]!==e.ort.figuren[1])
      .slice().sort((p,q)=>p.zeit-q.zeit);
    const plan=[]; let ende=-1e9;
    for(;;){
      const erstes=anker.find(e=>e.zeit>=ende+TDM_DUELL.mindestVorSek);
      if(!erstes)break;
      let wahl=erstes;
      for(const e of anker)if(e.zeit>erstes.zeit&&e.zeit<=erstes.zeit+TDM_DUELL.wahlSek&&TDM_DUELL_RANG[e.meta.typ]>TDM_DUELL_RANG[wahl.meta.typ])wahl=e;
      const von=Math.max(ende,wahl.zeit-TDM_DUELL.vorSek), bis=wahl.zeit+TDM_DUELL.nachSek;
      plan.push({von,bis,zeit:wahl.zeit,a:wahl.ort.figuren[0],z:wahl.ort.figuren[1],spanne:wahl.ort.spanne,text:wahl.text,ortName:wahl.ortName,id:wahl.id});
      ende=bis;
    }
    return tdmDuellMitAufbruch(plan,ereignisse,anker);
  }
  // GEMEINSAMER AUFBRUCH (30.12.): fuer die Dauer des Rufs gehoert das Bild der ganzen Gruppe, ohne Abdunkeln. Faellt in dieser Zeit ein Ausfall, eine
  // Verletzung oder eine Falle, steht die Totale (beides zu sehen). Ohne "sturm"-Ereignisse bleibt der Plan, wie er war.
  function tdmDuellMitAufbruch(plan,ereignisse,anker){
    let r=plan, ende=-1e9;
    for(const e of (ereignisse||[]).filter(e=>e.meta&&e.meta.typ==="sturm"&&e.ort&&e.ort.figuren&&e.ort.figuren.length>1).sort((p,q)=>p.zeit-q.zeit)){
      const von=Math.max(ende,e.zeit-0.3), bis=e.zeit+2.8; if(von>=e.zeit+1)continue;
      const weit=anker.some(x=>TDM_DUELL_RANG[x.meta.typ]>=2&&x.zeit>=von&&x.zeit<=bis);
      const rest=[];
      for(const s of r){
        if(s.bis<=von||s.von>=bis){ rest.push(s); continue; }
        if(s.von<von)rest.push(Object.assign({},s,{bis:von}));
        if(s.bis>bis)rest.push(Object.assign({},s,{von:bis}));
      }
      rest.push({von,bis,zeit:e.zeit,gruppe:e.ort.figuren.slice(),weit,a:e.ort.figuren[0],z:e.ort.figuren[1],text:e.text,ortName:e.ortName,id:e.id});
      r=rest.sort((p,q)=>p.von-q.von); ende=bis;
    }
    return r;
  }
  // Der Abschnitt zur Uhrzeit: der letzte begonnene (in einer Luecke bleibt das Bild beim vorigen Paar), null vor dem ersten.
  function tdmDuellBei(plan,uhr){
    let r=null;
    for(const s of plan){ if(s.von>uhr)break; r=s; }
    return r;
  }

  // Gezeigtes Paar dieses Bildes (gesetzt von kernRegieKameraFuer): null heisst Totale ohne Marken.
  let tdmDuellJetzt=null;
  function tdmDuellSicht(){
    const d=tdmDuellJetzt; if(!d||disc!=="tdm")return null;
    const a=U[d.seg.a], z=U[d.seg.z];
    // Wer gefallen ist, geht zum Tor zurueck: fuer Bild und Kamera zaehlt dann die Stelle, an der er zuletzt stand.
    return a&&z?{a,z,seg:d.seg,halt:d,pa:a.down&&d.ort[0]?d.ort[0]:a,pz:z.down&&d.ort[1]?d.ort[1]:z}:null;
  }
  // Welcher Schwebetext bleibt im Duell? Schaden, Heilung und Wucht-Woerter am Paar, Rufe des Paars und Schiri-Meldungen; Statuswoerter nicht; die Charakterwoerter (20-10) immer.
  function tdmDuellText(d,f){
    if(f._schiri||f.ansage)return true;
    if(f.ruf)return f.ruf===d.a||f.ruf===d.z;
    if(f.wesen)return true;   // neun Charakterwerte (20-10): selten, und jede Wirkung muss an ihrer Figur zu sehen sein, auch abseits des Duells
    if(!f.crit&&!/^[−+-]?\d/.test(f.txt))return false;
    const nah=(u)=>Math.abs(f.x-u.x)<60&&f.y-u.y>-110&&f.y-u.y<45;
    return nah(d.pa)||nah(d.pz);
  }
  // HOECHSTENS EIN SCHILD zur gleichen Zeit (Ruf einer Figur oder Persoenlichkeitswort), derselbe Wortlaut nicht gleich noch einmal, und nach 3 s ist es weg.
  // Nach Wanduhr, nicht nach `life`: das sinkt je Bild und steht bei langsamer Bildrate viel laenger. Nur die Anzeige: die Texte selbst bleiben, sie werden hier nur nicht gezeigt.
  const TDM_RUF_PAUSE_MS=9000, TDM_RUF_DAUER_MS=3000;
  let tdmRufAktiv=null, tdmRufSeit=0;
  const tdmRufWeg=new WeakSet(), tdmRufZuletzt=new Map();   // Ruf-Text -> bis wann gesperrt
  function tdmRufeBegrenzen(liste){
    const ms=jetztMs();
    if(tdmRufAktiv&&(tdmRufAktiv.life<=0.05||liste.indexOf(tdmRufAktiv)<0||ms-tdmRufSeit>TDM_RUF_DAUER_MS)){ tdmRufWeg.add(tdmRufAktiv); tdmRufAktiv=null; }
    return liste.filter(f=>{
      if(!f.ruf&&!f.pers)return true;
      if(f===tdmRufAktiv){ tdmRufZuletzt.set(f.txt,ms+TDM_RUF_PAUSE_MS); return true; }
      if(tdmRufWeg.has(f))return false;
      if(!tdmRufAktiv&&!(tdmRufZuletzt.get(f.txt)>ms)){ tdmRufAktiv=f; tdmRufSeit=ms; tdmRufZuletzt.set(f.txt,ms+TDM_RUF_PAUSE_MS); return true; }
      tdmRufWeg.add(f); return false;
    });
  }
  // AUSEINANDERRUECKEN: stehen die beiden im Bild voreinander, werden sie seitlich um das Fehlende auseinandergeschoben (nur Bild, die Rechnung bleibt). Die Seite wird je Abschnitt festgehalten, damit nichts springt.
  function tdmDuellVersatz(kr,d,u){
    const i=u===d.a?0:u===d.z?1:-1; if(i<0)return 0;
    if(d.a.down||d.z.down)return 0;
    const pa=kernKoerper(kr,d.pa.x,d.pa.y), pz=kernKoerper(kr,d.pz.x,d.pz.y), breit=kr.ringRx*3.4, hoch=kr.ringRx*5;
    const dx=pz[0]-pa[0], dy=Math.abs(pz[1]-pa[1]);
    if(Math.abs(dx)>=breit||dy>=hoch)return 0;
    if(!d.halt.seite)d.halt.seite=dx<0?-1:1;
    const fehlt=Math.max(0,breit-dx*d.halt.seite)*Math.min(1,(hoch-dy)/(hoch*0.35));
    return (i===1?1:-1)*d.halt.seite*fehlt/2;
  }
  // SATZ UND SCHILDER IM SELBEN BILD: die Engine schreibt das Duell-Band (ArenaHudRegie) selbst, im selben draw() wie die Namen.
  function tdmDuellBand(){
    if(typeof document==="undefined"||!document.querySelector)return;
    const el=document.querySelector('[data-testid="arena-regie-duell"]'); if(!el)return;
    const d=tdmDuellStand(), sig=d?d.angreifer+"|"+d.ziel+"|"+d.satz:"";
    el.style.visibility=d?"visible":"hidden";
    if(el.dataset.sig===sig)return;
    el.dataset.sig=sig; el.classList.toggle("entschieden",!!(d&&d.entschieden));
    const setze=(id,text)=>{ const k=el.querySelector('[data-testid="'+id+'"]'); if(k)k.textContent=text; };
    setze("arena-regie-angreifer",d?d.angreifer:""); setze("arena-regie-ziel",d?d.ziel:""); setze("arena-regie-text",d?d.satz:"");
  }
  const TDM_DUELL_GOLD="#ffd45a", TDM_DUELL_ROT="#ff5d4f";
  // Unter den Figuren: Ringe am Boden und ein Pfeil vom Angreifer zum Ziel.
  function tdmDuellBodenMarken(kr,d){
    const pa=kernPunkt(kr,d.pa.x,d.pa.y), pz=kernPunkt(kr,d.pz.x,d.pz.y), rx=kr.ringRx*1.45, ry=kr.ringRy*1.45;
    pa[0]+=tdmDuellVersatz(kr,d,d.a); pz[0]+=tdmDuellVersatz(kr,d,d.z);
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    const ring=(p,farbe)=>{ ctx.beginPath(); ctx.ellipse(p[0],p[1],rx,ry,0,0,6.283); ctx.fillStyle=farbe; ctx.globalAlpha=.22; ctx.fill(); ctx.globalAlpha=1; ctx.strokeStyle="rgba(8,10,14,.8)"; ctx.lineWidth=6; ctx.stroke(); ctx.strokeStyle=farbe; ctx.lineWidth=3; ctx.stroke(); };
    ring(pa,TDM_DUELL_GOLD); ring(pz,TDM_DUELL_ROT);
    const dx=pz[0]-pa[0], dy=pz[1]-pa[1], len=Math.hypot(dx,dy), frei=rx*1.1;
    if(len>2*frei+12&&!d.a.down){
      const ux=dx/len, uy=dy/len, x0=pa[0]+ux*frei, y0=pa[1]+uy*frei, x1=pz[0]-ux*frei, y1=pz[1]-uy*frei;
      const strich=(farbe,breite)=>{ ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.moveTo(x1-ux*14-uy*10,y1-uy*14+ux*10); ctx.lineTo(x1,y1); ctx.lineTo(x1-ux*14+uy*10,y1-uy*14-ux*10); ctx.stroke(); };
      strich("rgba(8,10,14,.8)",8); strich(TDM_DUELL_GOLD,4);
    }
    ctx.restore();
  }
  // Ueber den Figuren, unter den Namen: alles ausserhalb des Paars wird dunkler.
  function tdmDuellDunkel(kr,d){
    const pa=kernKoerper(kr,d.pa.x,d.pa.y), pz=kernKoerper(kr,d.pz.x,d.pz.y);
    const mx=(pa[0]+pz[0])/2, my=(pa[1]+pz[1])/2, r0=Math.hypot(pz[0]-pa[0],pz[1]-pa[1])/2+75*kr.fig, r1=r0+110*kr.fig;
    const g=ctx.createRadialGradient(mx,my,r0,mx,my,r1);
    g.addColorStop(0,"rgba(4,6,10,0)"); g.addColorStop(1,"rgba(4,6,10,.5)");
    ctx.save(); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); ctx.restore();
  }
  // Ueber allem: wer im Duell gefallen ist, bekommt an seiner Fallstelle ein Kreuz mit Namen (die Figur selbst ist schon auf dem Weg zum Tor).
  function tdmDuellKreuze(kr,d){
    for(const [u,o,farbe] of [[d.a,d.pa,TDM_DUELL_GOLD],[d.z,d.pz,TDM_DUELL_ROT]]){
      if(!u.down||o===u)continue;
      const p=kernKoerper(kr,o.x,o.y), g=Math.max(14,13*kr.fig);
      ctx.save(); ctx.lineCap="round";
      for(const [f,b] of [["rgba(8,10,14,.9)",11],[farbe,6]]){ ctx.strokeStyle=f; ctx.lineWidth=b; ctx.beginPath(); ctx.moveTo(p[0]-g,p[1]-g); ctx.lineTo(p[0]+g,p[1]+g); ctx.moveTo(p[0]+g,p[1]-g); ctx.lineTo(p[0]-g,p[1]+g); ctx.stroke(); }
      ctx.font="400 17px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=4; ctx.strokeStyle="rgba(8,10,14,.9)"; ctx.lineJoin="round";
      const t=u.n+" ist raus"; ctx.strokeText(t,p[0],p[1]+g+16); ctx.fillStyle=farbe; ctx.fillText(t,p[0],p[1]+g+16);
      ctx.restore();
    }
  }
  // Lesesonde fuers HUD (ueber tdmRegieStand): wer gegen wen, ein Satz. Vor dem Ereignis wird nur angesagt, der Ausgang kommt erst, wenn er faellt.
  function tdmDuellStand(){
    const d=tdmDuellSicht(); if(!d)return null;
    const gefallen=regieUhr>=d.seg.zeit;
    return {angreifer:d.a.n, ziel:d.z.n, angreiferSeite:d.a.side, zielSeite:d.z.side, entschieden:gefallen, satz:gefallen?d.seg.text:d.a.n+" greift "+d.z.n+" an"};
  }

  // Kamera des gemeinsamen Aufbruchs: Mitte der Gruppe in mittlerer Naehe; passt sie nicht ins Bild, die Totale. Keine Duell-Marken, niemand abgedunkelt.
  function tdmAufbruchKamera(basis,uhr,dtU,knapp,seg){
    tdmDuellJetzt=null;
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H, leute=seg.gruppe.map(i=>U[i]).filter(u=>u&&!u.down);
    const zoom=REGIE_NAEHEN.mittel.zoom, sicht=tdmRegieSicht(basis).mittel*REGIE_REGELN.fahrtAnteil;
    let gx=b.breite/2, gy=b.tiefe/2, weit=knapp||seg.weit||!leute.length;
    if(leute.length){
      gx=leute.reduce((s,u)=>s+u.x*mx,0)/leute.length; gy=leute.reduce((s,u)=>s+u.y*my,0)/leute.length;
      if(leute.some(u=>Math.hypot(u.x*mx-gx,u.y*my-gy)>sicht))weit=true;
      const ni=b.innen||0; gx=Math.max(ni,Math.min(b.breite-ni,gx)); gy=Math.max(ni,Math.min(b.tiefe-ni,gy));
    }
    const naehe=weit?"weit":"mittel", text=seg.text, ziel={gx,gy,figuren:seg.gruppe.slice()};
    regieZ={aktuell:{naehe,ziel,text,grund:text,ortName:seg.ortName,etiketten:[],wichtigkeit:0,ereignisId:seg.id,seit:seg.von,art:"duell"},
      letzterHart:-1e9,geplant:null,fenster:null,fensterAus:null,kamera:{naehe,ziel,text,grund:text,quelle:"regie"},ansage:null,uhr};
    if(weit){ regieKam=null; return basis; }
    if(!regieKam||regieKam.id==null||(regieKam.id!==seg.id&&Math.hypot(gx-regieKam.gx,gy-regieKam.gy)>sicht)){ regieKam={naehe,gx,gy,id:seg.id,sx:gx,sy:gy}; }
    else{ regieKam.sx=gx; regieKam.sy=gy; regieKam.id=seg.id; const q=1-Math.exp(-dtU*TDM_DUELL.fahrtRate*1.6); regieKam.gx+=(gx-regieKam.gx)*q; regieKam.gy+=(gy-regieKam.gy)*q; }
    regieKrAbgeleitet=kernRegieKrBauen(basis,zoom,regieKam.gx,regieKam.gy,W/2,H*0.54,regieKrAbgeleitet);
    return regieKrAbgeleitet;
  }
  // Kamera des Duells: Ergebnis ist die abgeleitete Kamera oder die Totale `basis`. Zustand: regieDuell (Plan je Gefecht) und regieKam (Mitte) in 82-04.
  let tdmDuellGefecht=null, tdmDuellAbschnitte=[];
  function tdmDuellKamera(basis,uhr,dtU,knapp){
    if(tdmDuellGefecht!==regieEv){ tdmDuellGefecht=regieEv; tdmDuellAbschnitte=tdmDuellPlan(regieEv); }
    const seg=tdmDuellBei(tdmDuellAbschnitte,uhr), a=seg&&U[seg.a], z=seg&&U[seg.z];
    if(seg&&seg.gruppe&&uhr<=seg.bis)return tdmAufbruchKamera(basis,uhr,dtU,knapp,seg);
    const alt=tdmDuellJetzt&&seg&&tdmDuellJetzt.seg===seg?tdmDuellJetzt.ort:[null,null];
    tdmDuellJetzt=seg&&a&&z?{seg,ort:[a.down?alt[0]:{x:a.x,y:a.y},z.down?alt[1]:{x:z.x,y:z.y}]}:null;
    const zoom=REGIE_NAEHEN.mittel.zoom, sicht=tdmRegieSicht(basis).mittel*REGIE_REGELN.fahrtAnteil;
    // Totale: vor dem ersten Duell, beim knappen Ende und wenn die beiden nicht in ein Bild passen (Fernschuss).
    const weit=!tdmDuellJetzt||knapp||(seg.spanne!=null&&seg.spanne/2>sicht);
    const b=KERN_BUEHNEN.tdm, mx=b.breite/W, my=b.tiefe/H;
    let gx=b.breite/2, gy=b.tiefe/2;
    if(tdmDuellJetzt){
      // Mitte zwischen beiden; ist einer noch weit weg (laeuft an, wartet am Tor), bleibt die Kamera beim Ziel.
      const pa=a.down&&tdmDuellJetzt.ort[0]?tdmDuellJetzt.ort[0]:a, pz=z.down&&tdmDuellJetzt.ort[1]?tdmDuellJetzt.ort[1]:z;
      const weg=Math.hypot((pa.x-pz.x)*mx,(pa.y-pz.y)*my)/2>sicht;
      gx=weg?pz.x*mx:(pa.x+pz.x)/2*mx; gy=weg?pz.y*my:(pa.y+pz.y)/2*my;
      const ni=b.innen||0; gx=Math.max(ni,Math.min(b.breite-ni,gx)); gy=Math.max(ni,Math.min(b.tiefe-ni,gy));
    }
    const ziel=tdmDuellJetzt?{gx,gy,figuren:[seg.a,seg.z]}:null, naehe=weit?"weit":"mittel";
    const text=tdmDuellJetzt?seg.text:"Lage im Überblick";
    regieZ={aktuell:{naehe,ziel,text,grund:text,ortName:tdmDuellJetzt?seg.ortName:"Totale",etiketten:[],wichtigkeit:0,ereignisId:tdmDuellJetzt?seg.id:null,seit:tdmDuellJetzt?seg.von:uhr,art:"duell"},
      letzterHart:-1e9,geplant:null,fenster:null,fensterAus:null,kamera:{naehe,ziel,text,grund:text,quelle:"regie"},ansage:null,uhr};
    if(weit){ regieKam=null; return basis; }
    if(!regieKam||regieKam.id==null||(regieKam.id!==seg.id&&Math.hypot(gx-regieKam.gx,gy-regieKam.gy)>sicht)){ regieKam={naehe,gx,gy,id:seg.id,sx:gx,sy:gy}; }   // weit entfernt: ein Schnitt
    else{
      // Totzone: das Sollziel rueckt erst nach, wenn das Paar sich spuerbar bewegt; dann faehrt die Kamera weich hin.
      if(regieKam.id!==seg.id||Math.hypot(gx-regieKam.sx,gy-regieKam.sy)>TDM_DUELL.totzone){ regieKam.sx=gx; regieKam.sy=gy; regieKam.id=seg.id; }
      const q=1-Math.exp(-dtU*TDM_DUELL.fahrtRate);
      regieKam.gx+=(regieKam.sx-regieKam.gx)*q; regieKam.gy+=(regieKam.sy-regieKam.gy)*q;
    }
    regieKrAbgeleitet=kernRegieKrBauen(basis,zoom,regieKam.gx,regieKam.gy,W/2,H*0.54,regieKrAbgeleitet);   // etwas ueber der Mitte: das untere Namensschild bleibt ueber dem Satzkasten
    return regieKrAbgeleitet;
  }
  // </hash-aus>
