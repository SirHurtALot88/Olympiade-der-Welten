  // ==================== TAKESHI POOL: LIVE-RENNEN (Anschluss ans Bahn-Chassis, Scheibe 6) ====================
  // Nur mit Stempel takeshiPool="pool" (tkPoolAn). Die Rechnung (tkPoolRennen, 63-11) laeuft EINMAL beim Rennbau mit den echten
  // Laeufern; Uhr, Zielzeiten, Punkte, Rangliste und Bild lesen alle dieses eine Ergebnis (gezeigt = gebucht). Ohne Stempel bleibt
  // tkLive null und der alte Takeshi-Kurs laeuft Zeichen fuer Zeichen wie bisher. `var` statt `let`: das Chassis fragt tkLive auch
  // aus Modulen, die vor diesem geladen werden.
  var tkLive=null;
  var tkLetzteBegegnungen=null;   // Sozial-Baustein: Begegnungen des zuletzt GERECHNETEN Rennens (ueberlebt M.zurueck), null = keines seit dem letzten Zuruecksetzen
  const tkLiveAttr=new WeakMap();
  // MENGE AUS DER EIGNUNG, FORM AUS DEM REZEPT (wie beim alten Takeshi und bei der Staffel): jeder Wert der Rechnung ist
  // anker + (Disziplinwert - anker) * spreizung + Zuschlaege (Slot, Form, Moral, Mutator: einfach) + (Attribut - Mittel) * form. Ohne das ordnet der Kurs die Laeufer fast zufaellig
  // (kleine Stichprobe 22.12.: rho 0,05 mit den rohen Attributen, die Stationen gewichten anders als die Matrix).
  const TK_LIVE_WERTE=Object.freeze({anker:40,spreizung:3,form:0.25});
  // Punkte: Tempopunkte nach EIGENZEIT (Zielzeit ohne Schlange und Raeuberleiter-Dienst) gegen den Median des Rennens, dazu ein
  // kleiner Zielbonus nach Einlaufplatz im ganzen Feld ((N - Index) * bonus).
  const TK_LIVE_PUNKTE=Object.freeze({basis:10,potenz:4,bonus:0.1,nachlaufS:3,vorstartS:2});
  function tkLiveAn(){ return bahnDisc==="takeshis-castle"&&tkPoolAn(); }
  function tkLiveMerken(L,attr){ if(tkLiveAn())tkLiveAttr.set(L,attr); }
  function tkLiveBauen(saat){
    tkLive=null;
    if(!tkLiveAn()||!LAEUFER.length)return;
    const teams=[], zahl={}, eingabe=[];
    for(const u of LAEUFER){
      const team="S"+u.seite; if(teams.indexOf(team)<0)teams.push(team);
      const slot=(zahl[team]=(zahl[team]||0)+1);
      const l=tkPoolLaeufer(kontaktSpielerMap.get(u),{id:"R"+u.id,team,slot});
      // Form aus den Attributen des Laeuferbaus (s. setz() in 63-02), Menge aus seiner Eignung (mit Slot, Breite, Stufe, Mutator)
      const a=tkLiveAttr.get(u)||l.werte, mittel=TK_POOL_WERTE.reduce((s,k)=>s+(+a[k]||0),0)/TK_POOL_WERTE.length, W0=TK_LIVE_WERTE;
      const p=kontaktSpielerMap.get(u), basis=p.d[bahnDisc]!=null?p.d[bahnDisc]:gewichtet(p.a,BASIS_JE_DISC[bahnDisc]||{});
      for(const k of TK_POOL_WERTE)l.werte[k]=W0.anker+(basis-W0.anker)*W0.spreizung+(u.eig-basis)+((+a[k]||0)-mittel)*W0.form;
      l.eig=u.eig; l.roh=p;
      eingabe.push(l);
    }
    const rechnen=(begegnung)=>tkPoolRennen({laeufer:eingabe,teams,k:Math.max(...teams.map(t=>zahl[t])),saat,sozial:sozAn(),begegnung});
    const erg=dsAn()?tkDsRennen(saat,rechnen):rechnen();   // Stoeren und Streit (63-13)
    if(!erg.ok){ console.warn("Takeshi-Rechnung: "+(erg.probleme||[]).join("; ")); return; }
    const ids=Object.keys(erg.laeufer), reihe=ids.slice().sort((a,b)=>erg.laeufer[a].zielzeit-erg.laeufer[b].zielzeit);
    const eigen={}; for(const id of ids){ const l=erg.laeufer[id]; eigen[id]=l.zielzeit-l.stationen.reduce((s,x)=>s+x.wartet+x.hilfe,0)-(l.dsGut||0); }
    const nachEigen=ids.slice().sort((a,b)=>eigen[a]-eigen[b]), med=eigen[nachEigen[Math.floor((nachEigen.length-1)/2)]], punkte={}, P=TK_LIVE_PUNKTE;
    reihe.forEach((id,i)=>{ punkte[id]={tempo:P.basis*Math.pow(med/eigen[id],P.potenz),bonus:(reihe.length-i)*P.bonus,platz:i+1}; });
    const welle={}; erg.wellen.forEach((w,i)=>{ welle[w.id]={start:w.start,nr:i}; });
    tkLive={erg,punkte,welle,plaene:[],dauer:erg.gesamtDauer,saat};
    tkLetzteBegegnungen=tkLiveBegegnungen();
  }
  // Sozial-Baustein: Helfen, Schubsen, Seil kappen des eben gerechneten Rennens fuer die Beziehungen (Namen, Abstand in Metern); leer ohne Stempel sozialBaustein.
  function tkLiveBegegnungen(){
    const frust=dsNachlese();   // Frust im eigenen Team (20-09): ohne die Regel leer
    if(!tkLive||!sozAn())return frust;
    const L=tkLive.erg.laeufer, aus=[];
    for(const e of tkLive.erg.ereignisse){ const t=TK_SOZIAL_ART[e.art], a=L[e.akteur], b=L[e.ziel]; if(t&&a&&b)aus.push({art:t.art,a:a.name,b:b.name,abstandM:e.abstand_m}); }
    return sozNachlese(aus).concat(frust);
  }
  // Strecke eines Laeufers 0..1 zu seiner Wellenzeit: die Stationen liegen an ihren Kursmarken (TK_KURS_STANDARD), dazwischen linear.
  function tkLivePos(l,t){
    const marken=[[0,0]];
    for(const s of l.stationen){ const k=TK_KURS_STANDARD.find(e=>e.id===s.id); if(k)marken.push([s.von,k.pos-0.02],[s.bis,k.pos+0.02]); }
    marken.push([l.zielzeit,1]);
    let i=0; while(i<marken.length-2&&t>=marken[i+1][0])i++;
    const a=marken[i], b=marken[i+1];
    return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,(t-a[0])/Math.max(1e-6,b[0]-a[0])));
  }
  function tkLiveSchritt(dt){
    rennT+=dt;
    for(const u of LAEUFER){
      if(u.fertig!=null)continue;
      const l=tkLive.erg.laeufer["R"+u.id], t=rennT-tkLive.welle[l.welle].start;
      if(t>=l.zielzeit){ u.fertig=l.zielzeit; u.pos=u.hoch=1; rennFertig.push(u); }
      else if(t>0)u.pos=u.hoch=tkLivePos(l,t);
    }
    if(rennT>=tkLive.dauer+TK_LIVE_PUNKTE.nachlaufS)done=true;
  }
  // Wertung eines Laeufers: waehrend des Rennens je geschaffter Station ein Teil der Tempopunkte, im Ziel Tempo plus Zielbonus.
  function tkLivePunkte(u){
    const p=tkLive.punkte["R"+u.id]; if(!p)return 0;
    if(u.fertig!=null)return p.tempo+p.bonus;
    const l=tkLive.erg.laeufer["R"+u.id], t=rennT-tkLive.welle[l.welle].start;
    return p.tempo*l.stationen.filter(s=>t>=s.bis).length/(l.stationen.length+1);
  }
  // Anzeige: je Welle ein Plan des Iso-Planers (61-18), erst beim ersten Zeichnen gebaut (Kopflos-Laeufe zeichnen nicht).
  function tkLivePlan(wi){
    let e=tkLive.plaene[wi];
    if(!e){
      const plan=tkiRechnungPlanBauen({erg:tkLive.erg,welle:wi,kurs:"kurz",saat:tkLive.saat});
      // Kamera zwischen den Ereignissen kurz auf den Fuehrenden der Welle (61-18, tkrKameraBauen)
      plan.fuehrer=(t)=>tkLiveFuehrer(plan,t);
      plan.kamera=tkrKameraBauen(plan);
      const liste=plan.ids.map(id=>{ const u=LAEUFER.find(x=>"R"+x.id===id); pixelFigurLaden(u.n);
        return {n:u.n,id:u.id,seite:u.seite,groesse:u.groesse,arg:{n:u.n,id:u.id,side:u.seite,hp:1,max:1,groesse:u.groesse}}; });
      e=tkLive.plaene[wi]={plan,liste};
    }
    return e;
  }
  // Vorn in der Welle: wer noch laeuft und am weitesten ist (Index im Plan), null wenn alle im Ziel sind.
  function tkLiveFuehrer(plan,t){
    let best=null, bv=-1;
    plan.ids.forEach((id,i)=>{ const l=tkLive.erg.laeufer[id]; if(t>=l.zielzeit)return; const v=tkLivePos(l,Math.max(0,t)); if(v>bv){ bv=v; best=i; } });
    return best;
  }
  // Fuehrungswechsel im Team-Stand: kleines Schild oben rechts statt des grossen Banners ueber der Szene, nicht bei den ersten Punkten.
  const TK_LIVE_SCHILD_S=2;
  function tkLiveFuehrung(neu,alt){
    if(!alt||tkLivePunkte(alt)<=0)return;
    feed(neu.seite,neu.n+" übernimmt die Führung.",false,undefined,"fuehrungswechsel");
    tkLive.schild={text:"Führungswechsel: "+neu.n,seite:neu.seite,t0:rennT};
  }
  function tkLiveSchild(text,seite,x,y,rechts){
    const px=Math.round(Math.max(13,H*0.034)); ctx.save();
    ctx.font="700 "+px+"px 'Barlow Condensed',sans-serif"; ctx.textBaseline="middle"; ctx.textAlign="left";
    const b=Math.round(ctx.measureText(text).width)+px*1.4, h=Math.round(px*1.7), x0=Math.round(rechts?x-b:x), y0=Math.round(Math.max(4,Math.min(H-h-4,y)));
    ctx.fillStyle="rgba(12,16,24,.88)"; ctx.beginPath(); ctx.roundRect(x0,y0,b,h,7); ctx.fill();
    ctx.fillStyle=bahnSeitenFarbe(seite); ctx.fillRect(x0,y0+3,5,h-6);
    ctx.fillStyle="#eef1f6"; ctx.fillText(text,x0+px*0.75,y0+h/2+1);
    ctx.restore();
  }
  // Der Fuehrende der Welle ausserhalb des Bildes: Schild am Rand in seiner Richtung.
  function tkLiveRandschild(e,t){
    const i=tkLiveFuehrer(e.plan,t); if(i==null||t<2.6)return;
    const z=tkiLaeuferBei(e.plan.spuren[i],t), q=tkiBildPunkt(z.gx,z.gy,z.z);
    if(q[0]>=30&&q[0]<=W-30&&q[1]>=60&&q[1]<=H*0.84)return;
    const rechts=q[0]>W/2, pfeil=q[0]>W-30?" ▶":q[0]<30?"◀ ":q[1]<60?"▲ ":"▼ ";
    const text=q[0]>W-30?"Vorn: "+e.liste[i].n+pfeil:pfeil+"Vorn: "+e.liste[i].n;
    tkLiveSchild(text,e.liste[i].seite,rechts?W-8:8,q[1]-20<90?90:Math.min(H*0.74,q[1]-20),rechts);
  }
  function tkLiveZeichnen(){
    const W2=tkLive.erg.wellen; let wi=0;
    for(let i=1;i<W2.length;i++)if(rennT>=W2[i].start-TK_LIVE_PUNKTE.vorstartS)wi=i;
    tkiKursWaehlen("kurz");
    const e=tkLivePlan(wi);
    const t=rennT-W2[wi].start;
    // oy 0.48 statt 0.58: die Knopfleiste der Arena liegt ueber dem unteren Bildrand
    const info=tkiVorschauZeichnen({plan:e.plan,liste:e.liste,t,saat:tkLive.saat,oy:0.48});
    tkLiveRandschild(e,Math.max(0,Math.min(e.plan.L,t)));
    const s=tkLive.schild; if(s&&rennT-s.t0<TK_LIVE_SCHILD_S)tkLiveSchild(s.text,s.seite,W-10,8,true);
    return info;
  }
  // Platz unter den bisher Angekommenen nach eigener Laufzeit (die Wellen starten nacheinander, die Einlauf-Reihenfolge sagt nichts).
  function tkLivePlatz(u){ return LAEUFER.filter(x=>x.fertig!=null&&x.fertig<u.fertig).length+1; }
  // Spalten der Wertungstabelle: nur, was bis jetzt im Bild geschehen ist (Stationen mit Ende vor der Wellenuhr).
  function tkLiveSpalten(){
    const bis=(z)=>{ const l=tkLive.erg.laeufer["R"+z.u.id], t=rennT-tkLive.welle[l.welle].start; return {l,t,fertig:l.stationen.filter(s=>t>=s.bis)}; };
    return [
      {id:"stat",kopf:"Stat",titel:"Stationen geschafft",wert:z=>{const b=bis(z); return b.fertig.length+"/"+b.l.stationen.length;}},
      {id:"nerv",kopf:"Nerv",titel:"verlorene Nerven durch Treffer, Stürze und falsche Türen",top:false,wert:z=>-bis(z).fertig.reduce((s,x)=>s+Math.min(0,x.nerven||0),0)||null},
      {id:"warte",kopf:"Warte",titel:"Sekunden in der Schlange vor den Stationen",wert:z=>+bis(z).fertig.reduce((s,x)=>s+(x.wartet||0),0).toFixed(1)||null,fmt:v=>String(v).replace(".",",")+" s"},
      {id:"hilfe",kopf:"Hilfe",titel:"anderen geholfen (Räuberleiter)",top:true,wert:z=>{const b=bis(z); return b.fertig.length===b.l.stationen.length&&b.l.helferPunkte?b.l.helferPunkte:null;}}];
  }
  // Sonde (window.__arena.tkLiveStand): Uhr, Wellen und Ereignisse des laufenden Rennens mit Namen -- fuer Waechter und Aufnahmen, reine Lesefunktion.
  // tkLiveStand({pruefen:true}) legt je Welle den Pruefauszug des Iso-Planers dazu (Naehe, Treffer, Regie, Tempo, wie tkIsoPlan).
  function sondenTkLive(){ return { tkLiveStand:(opt)=>{
    if(!tkLive)return null;
    const erg=tkLive.erg, nm=(id)=>{ const l=erg.laeufer[id]; return l?l.name:id; };
    return {rennT:+rennT.toFixed(3),done,dauer:tkLive.dauer,
      pruefung:opt&&opt.pruefen?erg.wellen.map((w,i)=>{ tkiKursWaehlen("kurz"); return tkrPlanAuszug(tkLivePlan(i).plan); }):undefined,
      wellen:erg.wellen.map(w=>({start:w.start,dauer:w.dauer,laeufer:w.laeufer.map(nm)})),
      ereignisse:[].concat(...erg.wellen.map(w=>w.ereignisse.map(e=>({t:+(w.start+e.t).toFixed(2),art:e.art,akteur:nm(e.akteur),ziel:e.ziel?nm(e.ziel):null})))).sort((a,b)=>a.t-b.t),
      szenen:[].concat(...erg.wellen.map(w=>(w.szenen||[]).map(z=>({typ:z.typ,welle:w.id,t:+(w.start+z.tS).toFixed(2),D:z.D,zeilen:z.zeilen.map(q=>q.text)})))),
      stand:LAEUFER.map(u=>({n:u.n,seite:u.seite,pos:+u.pos.toFixed(3),fertig:u.fertig,punkte:+tkLivePunkte(u).toFixed(2)}))};
  } }; }
