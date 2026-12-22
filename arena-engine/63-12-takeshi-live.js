  // ==================== TAKESHI POOL: LIVE-RENNEN (Anschluss ans Bahn-Chassis, Scheibe 6) ====================
  // Nur mit Stempel takeshiPool="pool" (tkPoolAn). Die Rechnung (tkPoolRennen, 63-11) laeuft EINMAL beim Rennbau mit den echten
  // Laeufern; Uhr, Zielzeiten, Punkte, Rangliste und Bild lesen alle dieses eine Ergebnis (gezeigt = gebucht). Ohne Stempel bleibt
  // tkLive null und der alte Takeshi-Kurs laeuft Zeichen fuer Zeichen wie bisher. `var` statt `let`: das Chassis fragt tkLive auch
  // aus Modulen, die vor diesem geladen werden.
  var tkLive=null;
  const tkLiveAttr=new WeakMap();
  // MENGE AUS DER EIGNUNG, FORM AUS DEM REZEPT (wie beim alten Takeshi und bei der Staffel): jeder Wert der Rechnung ist
  // anker + (eig - anker) * spreizung + (Attribut - eigenes Mittel) * form. Ohne das ordnet der Kurs die Laeufer fast zufaellig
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
      for(const k of TK_POOL_WERTE)l.werte[k]=W0.anker+(u.eig-W0.anker)*W0.spreizung+((+a[k]||0)-mittel)*W0.form;
      eingabe.push(l);
    }
    const erg=tkPoolRennen({laeufer:eingabe,teams,k:Math.max(...teams.map(t=>zahl[t])),saat});
    if(!erg.ok){ console.warn("Takeshi-Rechnung: "+(erg.probleme||[]).join("; ")); return; }
    const ids=Object.keys(erg.laeufer), reihe=ids.slice().sort((a,b)=>erg.laeufer[a].zielzeit-erg.laeufer[b].zielzeit);
    const eigen={}; for(const id of ids){ const l=erg.laeufer[id]; eigen[id]=l.zielzeit-l.stationen.reduce((s,x)=>s+x.wartet+x.hilfe,0); }
    const nachEigen=ids.slice().sort((a,b)=>eigen[a]-eigen[b]), med=eigen[nachEigen[Math.floor((nachEigen.length-1)/2)]], punkte={}, P=TK_LIVE_PUNKTE;
    reihe.forEach((id,i)=>{ punkte[id]={tempo:P.basis*Math.pow(med/eigen[id],P.potenz),bonus:(reihe.length-i)*P.bonus,platz:i+1}; });
    const welle={}; erg.wellen.forEach((w,i)=>{ welle[w.id]={start:w.start,nr:i}; });
    tkLive={erg,punkte,welle,plaene:[],dauer:erg.gesamtDauer,saat};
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
      const liste=plan.ids.map(id=>{ const u=LAEUFER.find(x=>"R"+x.id===id); pixelFigurLaden(u.n);
        return {n:u.n,id:u.id,seite:u.seite,groesse:u.groesse,arg:{n:u.n,id:u.id,side:u.seite,hp:1,max:1,groesse:u.groesse}}; });
      e=tkLive.plaene[wi]={plan,liste};
    }
    return e;
  }
  function tkLiveZeichnen(){
    const W2=tkLive.erg.wellen; let wi=0;
    for(let i=1;i<W2.length;i++)if(rennT>=W2[i].start-TK_LIVE_PUNKTE.vorstartS)wi=i;
    tkiKursWaehlen("kurz");
    const e=tkLivePlan(wi);
    return tkiVorschauZeichnen({plan:e.plan,liste:e.liste,t:rennT-W2[wi].start,saat:tkLive.saat});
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
      stand:LAEUFER.map(u=>({n:u.n,seite:u.seite,pos:+u.pos.toFixed(3),fertig:u.fertig,punkte:+tkLivePunkte(u).toFixed(2)}))};
  } }; }
