  // ================== SHOWCASE: BUEHNENSTURM, BESCHUETZEN, DUELL (27.12.) ==================
  // Anschluss des Dirty-Sport-Bausteins (20-07) an die Doppelbuehne (46-01). Konzept: Gesamtkonzept Teil 2, Abschnitt 5.
  // Doku: docs/regeln/dirty-sport.md, Abschnitt "Showcase". Laeuft NUR mit Umschlag `formatByDisciplineId.dirtySport="neu"`
  // und Doppelbuehne; ohne ihn bleibt showcaseDoppelBauen Zeichen fuer Zeichen wie vorher. Zufall nur aus der Kette des Kerns.
  //  - Eigene Uhr: je Durchgang `dt` Zuschauersekunden in `schritte` Schritten, Laufwege auf der Buehne in Metern. Jeder
  //    Schritt wird festgehalten (Ort, Pose, Szenen): das Bild zeigt genau diese Orte (gezeigt = gerechnet).
  //  - Alle, die gerade nicht auftreten, koennen den Act des Gegners stuermen oder den eigenen schuetzen. Der Act fuehrt
  //    weiter auf, wehrt sich aber, wenn ihn einer angeht.
  //  - KOSTEN: nur der Act verliert etwas: in der Zeit, in der er benommen ist oder ringt, fuehrt er nur mit halber Kraft auf. Mit viel
  //    Charisma holt er die Haelfte zurueck ("macht weiter, das Publikum tobt"). Ein Ensemble-Mitglied, das unterwegs ist,
  //    zaehlt so lange nicht fuer seinen Act.
  //  - IMPACT: wer einen Act stoert oder einen Stoss abwehrt, bekommt das erwartbar Verhinderte in seinen eigenen Wert
  //    (u.summe), nie in die Publikum-Gunst seines Teams.
  //  - Die Sandsack-Sabotage (46-08) bleibt der einzige heimliche Trick, der Kern trickst hier nicht.
  const SC_DS=Object.freeze({
    schritte:8, siegerS:1.2, gehMs:2.8, stehM:0.7, ringM:2.3, haeufigkeit:0.05, rangeleiAb:22, duellAb:32, duellLust:2, schutzFrueh:0.3,
    dauer:Object.freeze({rangelei:Object.freeze([3,5]), duell:Object.freeze([7,9])}),
    actAnteil:0.45, applausAbCharisma:65, applausZurueck:0.5, zeitstrafeDurchgaenge:3, frustFaktor:1.1, ausbruchChance:0.65, wiederholung:Object.freeze([1,0.7,0.5]),
    haerte:Object.freeze({dreckig:0.45, heimlich:0.5, krass:1}), feld:Object.freeze({x0:5.2, x1:20.8, y0:1.6, y1:8.8})
  });
  let SC_DS_EXPLIZIT=null, SC_DS_PROBE=null, SC_DS_BILANZ=null;
  const scDsAn=()=>SC_DS_EXPLIZIT!=null?SC_DS_EXPLIZIT:dsAn();
  const scDsWerte=()=>SC_DS_PROBE?{...SC_DS,...SC_DS_PROBE}:SC_DS;
  // Warteplaetze wie SC_GASSE_D / SC_PLATZ in 46-07 (dort Anzeige, hier Rechnung).
  const SC_DS_PLATZ=Object.freeze([{x:9.2,y:5.1},{x:16.8,y:5.1}]);
  const scDsGasse=(s,i)=>s===0?{x:5.4+Math.floor(i/4)*1.1, y:3.5+(i%4)*1.3}:{x:20.6-(i%2)*1.1, y:1.9+Math.floor(i/2)*1.4};

  function showcaseDsStart(o){
    if(!scDsAn())return null;
    const {N,dt,schiriCtx}=o, W=scDsWerte();
    const S={W,N,dt,sc:schiriCtx, pos:new Map(), heim:new Map(), akt:[null,null], strafeBis:new Map(), sabo:new Map(), nr:0, gi:0,
      restS:1e9, frames:[], auftritt:new Map(), meldungen:new Map(), bonus:new Map(), bonusListe:new Map(), verloren:new Map(), paarZahl:new Map(), taeter:new Map(), liste:TEILNEHMER.slice(), idx:new Map()};
    S.liste.forEach((u,i)=>S.idx.set(u,i));
    let p=0,n=0, eig=0; for(const u of S.liste){ eig+=u.eig||0; for(const r of u.runden||[])if(r){ p+=r.punkte; n++; } }
    S.punkteMittel=n?p/n:0; S.eigMittel=S.liste.length?eig/S.liste.length:1;
    const istAct=(u)=>S.akt[u.side===1?1:0]===u;
    const beschaeftigt=(u)=>(S.sabo.get(u)||0)>0||(S.strafeBis.get(u)||0)>S.gi;
    const c={
      saat:"showcase-ds|"+S.liste.map(u=>u.id).join(",")+"|"+Math.round(p*10),
      ort:(u)=>S.pos.get(u)||{x:0,y:0},
      frei:(u)=>!beschaeftigt(u),
      // Stuermen lohnt beim Act des Gegners, umso mehr, je staerker der auf der Buehne ist als man selbst.
      nutzen:(a,b)=>istAct(b)&&a.side!==b.side?Math.max(-1,Math.min(1,0.45+((b.eig||0)-(a.eig||0))/60)):-0.5,
      erlaubt:(art,a,b)=>{
        if(art==="trick"||art==="eigener")return false;
        if(art==="duell"&&S.restS<dsDuellMinS()+SC_DS.siegerS)return false;   // kein Duell, das der Rundenwechsel abschnitte
        if(art==="tackling"||art==="rangelei"||art==="duell")return !istAct(a)||!!(S.d&&S.d.figuren.get(a)&&S.taeter.get(a)===b);
        return !istAct(a);
      },
      vorrang:(a,b)=>istAct(b),
      frustFaktor:W.frustFaktor, ausbruchChance:W.ausbruchChance,
      alleingang:false, aufgeben:false,   // Frust (20-09): auf der Buehne gibt es nichts zurueckzuhalten, der Vulkan rempelt
      haeufigkeit:W.haeufigkeit*Math.max(1,Math.min(2,12/Math.max(2,S.liste.length))), rangeleiAb:W.rangeleiAb, duellAb:W.duellAb, duellLust:W.duellLust, schutzFrueh:W.schutzFrueh, dauer:W.dauer,
      bleibt:(u)=>istAct(u),
      abgelenkt:(u)=>istAct(u),
      // Auf der Buehne ist schon der offene Stoss verboten.
      foul:(art,a,b,{dreckig})=>art==="nachtreten"?"krass":art==="trick"?"heimlich":"dreckig",
      duellRestS:()=>S.restS-SC_DS.siegerS,
      spielAnteil:()=>S.gi/Math.max(1,S.gesamt),
      strafeS:(k)=>k==="platzverweis"?Math.max(0,S.gesamt-S.gi)*S.dt:W.zeitstrafeDurchgaenge*S.dt,
      schiri:(v)=>{ if(v.karte==="zeitstrafe")S.strafeBis.set(v.wer,S.gi+W.zeitstrafeDurchgaenge); return true; },
      melde:(e)=>{
        let l=S.meldungen.get(S.gi); if(!l)S.meldungen.set(S.gi,l=[]);
        l.push(e);
      },
      ereignis:(e)=>{ if(e.art==="tackling"){ const a=S.nachName.get(e.wer), b=S.nachName.get(e.gegen); if(a&&b)S.taeter.set(b,a); } S.log.push({gi:S.gi, ...e}); }
    };
    // Nur ein Schiri: derselbe wie bei der Sabotage, mit demselben Kartenstand. Beim ersten Mal nur eine Ermahnung.
    if(schiriCtx)c.urteil=({u,gegen,sorte,abstandM})=>{
      const f=S.d.figuren.get(u), sch=schiriCtx.schiri, s=u.side===1?1:0;
      const e={art:"buehnensturm",disziplinId:"showcase",zeitS:Math.round(S.d.t*10)/10,aktor:{id:String(u.id),name:u.n,disziplin:f&&f.profil.di},ziel:{id:String(gegen.id),name:gegen.n},
        abstandM:Math.min(1.4,abstandM==null?1:abstandM),inRechnung:true,imBild:true,haerte:sorte==="krass"?W.haerte.krass:W.haerte[sorte]||0.45,
        beziehung:0,schiriAbstandM:Math.hypot(13-S.pos.get(u).x,10.1-S.pos.get(u).y),sicht:scSabBlick(sch,S.runde,S.t)===(1-s)?1:0.55,bestechung:0};
      const res=scSchiriBewerte(sch,schiriCtx.st,schiriCtx.prot,e,schiriCtx.saat);
      if(res.entscheidung==="nicht-gesehen"||res.entscheidung==="keine-interaktion")return null;
      if(f&&!f.ermahnt&&sorte!=="krass"){ schiriCtx.st.delete(String(u.id)); return "ermahnung"; }
      return res.entscheidung==="verwarnung"?"gelb":res.entscheidung==="zeitstrafe"?"zeit":res.entscheidung==="platzverweis"?"rot":"ermahnung";
    };
    S.d=dsNeu(c); S.log=[]; S.nachName=new Map();
    // Charakter (cw), Traits, Attribute und Beziehungen stehen im Kader-Eintrag: auf der Buehne fuellt niemand kontaktSpielerMap.
    for(const u of S.liste){ const p=kontaktSpielerMap.get(u)||(u.side===1?OPP:SQUAD).find(x=>x&&x.n===u.n); dsFigur(S.d,u,{name:u.n, seite:u.side, p}); S.nachName.set(u.n,u); }
    return S;
  }
  // Neue Runde: neue Acts, neue Plaetze. Offene Szenen enden mit dem alten Auftritt.
  function scDsRunde(S,r,akt,rollen,sab){
    S.akt=akt; S.runde=r;
    for(const a of akt)if(a)S.auftritt.set(a,r);
    const d=S.d; d.szenen.length=0; d.helfer.length=0; d.wartend.length=0; d.wuensche.clear(); S.taeter.clear(); S.sabo.clear();
    for(const f of d.figuren.values()){ f.benommenBis=d.t; f.liegt=false; }
    for(const s of [0,1]){
      const a=akt[s], pl=SC_DS_PLATZ[s], vz=s===0?-1:1;
      const ens=rollen[s].filter(x=>x.rolle==="ensemble").map(x=>x.u), hel=rollen[s].filter(x=>x.rolle==="helfer").map(x=>x.u);
      if(a){ S.heim.set(a,{x:pl.x,y:pl.y}); }
      // Ensemble: hinter und neben dem Act (aeussere Seite), Helfer in ihrer Gasse.
      ens.forEach((u,i)=>{ const w=-Math.PI/2+vz*(0.55+i*0.62); S.heim.set(u,{x:pl.x+Math.cos(w)*SC_DS.ringM, y:pl.y+Math.sin(w)*SC_DS.ringM}); });
      hel.forEach((u,i)=>S.heim.set(u,scDsGasse(s,i)));
    }
    for(const u of S.liste){ const h=S.heim.get(u); if(h)S.pos.set(u,{x:h.x,y:h.y}); }
    for(const v of sab.versuche)if(v)S.sabo.set(v.saboteur,1);   // wer am Seil haengt, mischt in dieser Runde nicht mit
  }
  function scDsLaufen(S,u,h){
    const d=S.d;
    if(dsBenommen(d,u)>0||dsErwartet(d,u))return;   // wer angeschrien wird, bleibt stehen
    const sz=dsSzeneVon(d,u);
    if(sz){   // im Stoss, Gerangel oder Duell stehen die beiden dicht voreinander (der Act bleibt, wo er ist)
      if(S.akt[u.side===1?1:0]===u)return;
      const o=S.pos.get(u), g=S.pos.get(sz.a===u?sz.b:sz.a); if(!o||!g)return;
      const dx=g.x-o.x, dy=g.y-o.y, l=Math.hypot(dx,dy); if(l<=S.W.stehM+0.01)return;
      const k=Math.min(1,S.W.gehMs*h/l,(l-S.W.stehM)/l); o.x+=dx*k; o.y+=dy*k;
      return;
    }
    let w=(S.strafeBis.get(u)||0)>S.gi||dsRaus(d,u)?null:dsWunsch(d,u);
    const act=S.akt[u.side===1?1:0]===u;
    if(act&&w&&w.art!=="hin")w=null;   // der Act bleibt auf seinem Platz
    const ziel=w?w.punkt:S.heim.get(u); if(!ziel)return;
    const o=S.pos.get(u), dx=ziel.x-o.x, dy=ziel.y-o.y, l=Math.hypot(dx,dy), halt=w&&(w.art==="hin"||w.art==="schutz")?S.W.stehM:0;
    if(l<=halt+0.01)return;
    const k=Math.min(1,S.W.gehMs*h/l,(l-halt)/l), F=S.W.feld;
    o.x=Math.max(F.x0,Math.min(F.x1,o.x+dx*k)); o.y=Math.max(F.y0,Math.min(F.y1,o.y+dy*k));
  }
  // Ein Schnappschuss fuers Bild: Orte, Posen, Szenen (Kopien, damit spaetere Schritte sie nicht veraendern).
  function scDsBildchen(S){
    const d=S.d;
    const figuren=S.liste.map(u=>{
      const p=S.pos.get(u), h=S.heim.get(u); if(!p)return null;
      const pose=dsPose(d,u), fern=h?Math.hypot(p.x-h.x,p.y-h.y):0, busy=!!(pose||dsSzeneVon(d,u)||fern>0.2||dsHelferVon(d,u));
      return {x:p.x, y:p.y, busy, pose, geht:!dsSzeneVon(d,u)&&!pose&&fern>0.2, vor:(pose&&pose.vor)||0, zu:(pose&&pose.zu)||null};
    });
    const kopie=(s)=>({...s, schlaege:s.schlaege&&s.schlaege.slice(), kraft:s.kraft&&new Map(s.kraft)});
    const n=d.nachbild;
    return {t:d.t, figuren, szenen:d.szenen.map(kopie), nachbild:n&&d.t<n.bis?{...n,kraft:n.kraft&&new Map(n.kraft)}:null,
      zeichen:d.zeichen.filter(z=>d.t<z.bis).map(z=>({...z}))};
  }
  // EIN DURCHGANG: die Uhr laeuft `dt` Sekunden. Rueckgabe: je Seite der Anteil, den der Act gestoert war, und wer dafuer zaehlt.
  function scDsDurchgang(S,t){
    S.t=t;
    const d=S.d, K=S.W.schritte, h=S.dt/K, stoer=[0,0], weg=new Map(), wer=[new Map(),new Map()];
    for(let k=0;k<K;k++){
      for(const u of S.liste)scDsLaufen(S,u,h);
      const vorSchutz=d.verhindert.length;
      S.restS=(S.N-t)*S.dt-(k+1)*h;   // nach diesem Schritt bis zum Rundenwechsel
      dsTakt(d,h);
      // Stehen Gegner beim Act ohnehin nebeneinander, kann es auch so passieren.
      for(const s of [0,1]){ const b=S.akt[s]; if(!b)continue; for(const u of S.liste)if(u.side!==b.side&&dsNah(d,u,b)&&!S.sabo.get(u))dsGelegenheit(d,u,b); }
      for(const s of [0,1]){
        const b=S.akt[s]; if(!b)continue;
        const sz=dsSzeneVon(d,b), ringt=sz&&(sz.art==="rangelei"||sz.art==="duell"||sz.art==="zoff"||sz.art==="eigenrempler"), benommen=dsBenommen(d,b)>0;
        if(!ringt&&!benommen)continue;
        stoer[s]+=1/K;
        const a=ringt?(sz.a===b?sz.b:sz.a):S.taeter.get(b);
        if(a&&a.side!==b.side)wer[s].set(a,(wer[s].get(a)||0)+1/K);
      }
      for(const u of S.liste)if(S.akt[u.side===1?1:0]!==u){
        const p=S.pos.get(u), q=S.heim.get(u);
        if(dsSzeneVon(d,u)||dsBenommen(d,u)>0||dsRaus(d,u)||(S.strafeBis.get(u)||0)>S.gi||(p&&q&&Math.hypot(p.x-q.x,p.y-q.y)>1.2))weg.set(u,(weg.get(u)||0)+1/K);
      }
      // Abgewehrtes: dem Retter gutschreiben, was der Stoss den Act gekostet haette.
      for(const v of d.verhindert.slice(vorSchutz))if(v.art==="schutz"&&v.abgewehrtVon&&S.akt[v.opfer.side===1?1:0]===v.opfer)
        scDsGutschrift(S,v.abgewehrtVon,v.opfer,Math.min(1,v.sek/S.dt)*S.W.actAnteil);
      S.frames.push(scDsBildchen(S));
    }
    return {stoer,weg,wer};
  }
  // ERWARTBAR, nicht gewuerfelt: was der Gestoerte nach seiner Eignung in `anteil` Durchgaengen geholt haette.
  function scDsGutschrift(S,u,opfer,anteil){
    const key=u.id+">"+opfer.id+"|"+S.runde, n=S.paarZahl.get(key)||0;
    S.paarZahl.set(key,n+1);
    const f=S.W.wiederholung[Math.min(S.W.wiederholung.length-1,Math.floor(n/S.W.schritte))];
    const pkt=anteil*S.punkteMittel*((opfer.eig||S.eigMittel)/(S.eigMittel||1))*f;
    let l=S.bonusListe.get(S.gi); if(!l)S.bonusListe.set(S.gi,l=[]);
    l.push({u,pkt});
    S.bonus.set(u,(S.bonus.get(u)||0)+pkt);
  }
  // Der Act verliert, was er gestoert war (nur seine Durchgangspunkte), mit Charisma einen Teil davon nicht.
  // FRUST (20-09): was schon gezeigt wurde, gegen die Erwartung. Auf der Buehne ist nur messbar, wer schon dran war.
  function scDsFrust(S,t){
    const d=S.d;
    if(!d.frustAn)return;
    const R=Math.max(1,(S.gesamt||S.N)/S.N), anteil=(S.gi+1)/Math.max(1,S.gesamt||S.N);
    const punkte=new Map();
    const stand=[0,0];
    for(const u of S.liste){
      const r=u.runden||[], dran=S.auftritt.get(u);
      if(dran==null)continue;
      let p=0; for(let k=0;k<(dran<S.runde?S.N:t+1);k++)p+=(r[k]&&r[k].punkte)||0;
      punkte.set(u,p); stand[u.side===1?1:0]+=p;
    }
    // Ein sehr schwacher Auftritt, wenn es spaet oder eng ist: das ist der Patzer.
    if(t===S.N-1)for(const a of S.akt){
      if(!a||!punkte.has(a))continue;
      const soll=S.N*S.punkteMittel*((a.eig||S.eigMittel)/(S.eigMittel||1));
      const spaet=S.runde>=Math.floor(R*DSF.patzer.ab), eng=Math.abs(stand[0]-stand[1])<=0.12*(stand[0]+stand[1]);
      if((spaet||eng)&&punkte.get(a)<0.9*soll)dsPatzer(d,a,{eng,spaet});
    }
    dsLage(d,S.dt,{anteil, stand, leistung:(u)=>punkte.has(u)?punkte.get(u):null});
  }
  function scDsKosten(S,s,t,res){
    const u=S.akt[s], r=u&&u.runden[t]; if(!r||!res.stoer[s])return;
    let anteil=Math.min(1,res.stoer[s])*S.W.actAnteil;   // er fuehrt weiter auf, nur schlechter
    const applaus=((u.a&&u.a.charisma)||0)>=S.W.applausAbCharisma;
    if(applaus)anteil*=1-S.W.applausZurueck;
    const verlust=r.punkte*anteil;
    r.punkte=Math.round((r.punkte-verlust)*10)/10;
    S.verloren.set(u,(S.verloren.get(u)||0)+verlust);
    for(const [a,x] of res.wer[s])scDsGutschrift(S,a,u,x*S.W.actAnteil);
    if(applaus){
      const key=S.runde+"|"+u.id;
      if(!S.paarZahl.has("applaus|"+key)){ S.paarZahl.set("applaus|"+key,1); let l=S.meldungen.get(S.gi); if(!l)S.meldungen.set(S.gi,l=[]); l.push({art:"applaus",ua:u,text:u.n+" macht einfach weiter, und das Publikum tobt."}); }
    }
  }
  function showcaseDsBilanz(S){
    if(!S)return null;
    const zaehl=(art,f)=>S.log.filter(e=>e.art===art&&(!f||f(e))).length;
    const je=(m)=>Object.fromEntries([...m].map(([u,v])=>[u.n,Math.round(v*10)/10]));
    return {stoesse:zaehl("tackling"), stoesseSitzen:zaehl("tackling",e=>e.ausgang==="sitzt"), rangeleien:zaehl("rangelei"), duelle:zaehl("duell"), rundeS:S.N*S.dt, duelleBegonnen:S.d.duelle,
      rettungen:zaehl("rettung"), hilfen:zaehl("hilfe")+zaehl("aufhelfen"), karten:S.d.karten.map(k=>({...k})),
      ermahnungen:[...S.d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0), verloren:je(S.verloren), verhindert:je(S.bonus), frames:S.frames.length,
      ereignisse:S.log.map(e=>({...e})),
      figuren:[...S.d.figuren.values()].map(f=>({name:f.name, seite:f.seite, lust:Math.round(f.lust*10)/10, reizbar:Math.round(f.reizbar*10)/10}))};
  }
  // Je enthuelltem Durchgang: Verhindertes in den eigenen Wert, die Szenen in den Ticker (nur aus showcaseDoppelTick).
  function scDsTick(DP,gi){
    const S=DP.ds; if(!S)return;
    for(const b of S.bonusListe.get(gi)||[])b.u.summe=Math.round(((b.u.summe||0)+b.pkt)*10)/10;
    const sch=S.sc&&S.sc.schiri;
    for(const e of S.meldungen.get(gi)||[]){
      if(e.art==="sucht"||e.art==="ablassen"||e.art==="ausweichen")continue;
      const u=e.ua||e.ub; if(!e.text||!u)continue;
      // kein grosses Band: es laege ueber der Duell-Tafel, die dasselbe sagt (wie Hockey 34-04)
      const pfiff=e.art==="karte"||e.art==="ermahnung"||e.art==="pfiff";
      const melde=()=>feed(u.side,e.text,e.art==="aufgeben",pfiff&&sch?"Schiedsrichter · "+sch.name:undefined,pfiff?"schiri":"sabotage");
      if(e.nachDuell)dsNachDuell(melde,true); else melde();
    }
  }

  // <hash-aus> ---------------- Bild (nur Anzeige, liest die festgehaltenen Schritte) ----------------
  // Der festgehaltene Schritt zum gezeigten Durchgang; `ph` 0..1 = wie weit der Durchgang im Bild ist.
  function scDsFrame(DP,gi,ph){
    const S=DP&&DP.ds; if(!S||!S.frames.length||gi==null||gi<0)return null;
    const K=S.W.schritte, x=Math.max(0,Math.min(S.frames.length-1,gi*K+Math.min(K-0.001,ph*K))), i=Math.floor(x);
    return {S, a:S.frames[i], b:S.frames[Math.min(S.frames.length-1,i+1)], k:x-i};
  }
  // ---- BILD-REGIE (nur Anzeige): stellt die Streitenden frei nebeneinander und spielt Schlag, Fallen, Schieben und Abblocken aus.
  // Zeiten sind die der Rechnung (frame.t), Abstaende bleiben unter 1,4 m: gezeigt wird, was gerechnet wurde, nur lesbar.
  const SC_DS_BILD=Object.freeze({abstand:Object.freeze({duell:1.15, rangelei:1.15, tackling:1.15, zoff:1.15, eigenrempler:1.15, ruhig:0.9, aufbau:0.9}), 
    nachlauf:Object.freeze({duell:4, abschirmen:2.5, rangelei:0.2, tackling:0.9, zoff:0.4, eigenrempler:0.9, ruhig:0.3, aufbau:0.3}), rang:Object.freeze({duell:4, zoff:3.5, eigenrempler:3.5, rangelei:3, abschirmen:2.5, tackling:2, ruhig:1.5, aufbau:1.5})});
  // Zwei Koerper nebeneinander: so weit wie ihre Breiten, nie ueber 1,4 m (echte Naehe).
  const scDsGap=(a,b,basis)=>Math.min(1.4,Math.max(basis,scRadius(a)+scRadius(b)+0.15));
  // Jede Szene einmal ueber alle Schritte eingesammelt: Beginn, Ende, Schlaege, Sieger.
  function scDsSzenen(S){
    if(S.rec&&S.recN===S.frames.length)return S.rec;
    const m=new Map();
    for(const f of S.frames){
      for(const z of f.szenen){
        if(!SC_DS_BILD.rang[z.art])continue;
        const t0=f.t-z.t, key=z.art+"|"+z.a.id+"|"+z.b.id+"|"+Math.round(t0);
        let r=m.get(key); if(!r)m.set(key,r={key,art:z.art,a:z.a,b:z.b,schuetzt:z.schuetzt,t0,ende:f.t,schlaege:[],kraft:null,sieger:null});
        r.ende=f.t; if(z.schlaege)r.schlaege=z.schlaege; if(z.kraft)r.kraft=z.kraft;
      }
      const n=f.nachbild;
      if(n)for(const r of m.values())if(r.art==="duell"&&r.a===n.a&&r.b===n.b&&f.t-r.ende<3){ r.sieger=n.sieger; if(n.kraft)r.kraft=n.kraft; }
    }
    for(const r of m.values())if(r.art==="duell"){
      r.verlierer=r.sieger?(r.sieger===r.a?r.b:r.a):null;
      const letzter=r.schlaege[r.schlaege.length-1]; r.fall=r.t0+(letzter?letzter.t:0)+0.45;
    }
    S.rec=[...m.values()]; S.recN=S.frames.length; return S.rec;
  }
  // Kraft-Balken der Anzeige: fallen nur bei Treffern, der des Verlierers ist beim letzten Treffer leer.
  function scDsKraft(r,T){
    const aus=new Map();
    for(const u of [r.a,r.b]){
      const treffer=r.schlaege.filter(h=>h.an===u&&h.trifft), getan=treffer.filter(h=>r.t0+h.t<=T).length;
      const ende=r.kraft?r.kraft.get(u):1;
      if(u===r.verlierer)aus.set(u,T>=r.fall?0:1-(treffer.length?0.85*getan/treffer.length:0));
      else aus.set(u,1-(1-Math.max(0.15,ende))*(treffer.length?getan/treffer.length:0));
    }
    return aus;
  }
  const scDsRampe=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
  // fr + Kamera -> {T, orte: Figur -> Anweisung, gruppen, duell}
  function scDsRegie(fr,kr){
    if(!fr)return null;
    const S=fr.S, T=fr.a.t+(fr.b.t-fr.a.t)*fr.k;
    // Waagerecht auf dem Schirm, in Metern am Boden (positiv = nach rechts)
    let ex=kr.ans.d, ey=-kr.ans.b; const el=Math.hypot(ex,ey)||1; ex/=el; ey/=el; if(kr.ans.a*ex+kr.ans.c*ey<0){ ex=-ex; ey=-ey; }
    const ort=(u)=>{ const i=S.idx.get(u), A=fr.a.figuren[i], B=fr.b.figuren[i]||A; return A?{x:A.x+(B.x-A.x)*fr.k, y:A.y+(B.y-A.y)*fr.k}:null; };
    const istAct=S.istAct||((u,p)=>{ const pl=SC_DS_PLATZ[u.side===1?1:0]; return Math.hypot(p.x-pl.x,p.y-pl.y)<0.15; });
    // Ein laufender Streit im eigenen Team geht dem Nachlauf eines frueheren Duells vor: sonst bliebe der Angeschrieene an seinem Platz stehen.
    const laeuft=(r)=>T<=r.ende&&DS_FRUST_SZENEN.includes(r.art)?1:0;
    const aktiv=scDsSzenen(S).filter(r=>T>=r.t0&&T<=r.ende+SC_DS_BILD.nachlauf[r.art]).sort((x,y)=>laeuft(y)-laeuft(x)||SC_DS_BILD.rang[y.art]-SC_DS_BILD.rang[x.art]||y.t0-x.t0);
    const rg={T, orte:new Map(), gruppen:[], duell:null, ex, ey};
    if(!S.seiten)S.seiten=new Map();
    for(const r of aktiv){
      const dritter=r.art==="abschirmen"?r.schuetzt:null;
      if(rg.orte.has(r.a)||rg.orte.has(r.b)||(dritter&&rg.orte.has(dritter)))continue;
      const pa=ort(r.a), pb=ort(r.b), pv=dritter?ort(dritter):null; if(!pa||!pb)continue;
      // Wer rechts steht, wird einmal je Szene festgelegt, damit niemand die Seite wechselt.
      let vz=S.seiten.get(r.key);
      if(!vz){ const u=pv||pa, v=pb, dx=(v.x-u.x)*ex+(v.y-u.y)*ey; vz=Math.abs(dx)>0.15?Math.sign(dx):(r.b.side===1?1:-1); S.seiten.set(r.key,vz); }
      const q=T-r.t0, rx=ex*vz, ry=ey*vz;   // rx,ry: von a (bzw. vom Geschuetzten) zu b
      const F=S.W.feld, setze=(u,p,o)=>{ rg.orte.set(u,{x:Math.max(F.x0,Math.min(F.x1,p.x)), y:Math.max(F.y0,Math.min(F.y1,p.y)), vx:0, vy:0, kipp:0, blitz:false, pose:null, geht:false, ...o}); };
      if(pv){   // ABBLOCKEN: Geschuetzter, davor der Beschuetzer (a), davor der Angreifer (b), der abprallt
        // Der Beschuetzer tritt neben den Mitspieler und einen halben Schritt nach vorn (zur Kamera), damit beide frei stehen.
        let fx=kr.ans.b, fy=kr.ans.d; const fl=Math.hypot(fx,fy)||1; fx/=fl; fy/=fl;
        const H={x:pv.x+rx*1.2+fx*0.65, y:pv.y+ry*1.2+fy*0.65}, G={x:H.x+rx*1.35, y:H.y+ry*1.35};
        const vor=q<0.6?0.65*scDsRampe(q,0.2,0.6):0.65-1.3*scDsRampe(q,0.6,0.85)+0.15*scDsRampe(q,1.4,2);
        const stemm=q>0.35&&q<1.1?0.2:0;
        setze(r.a,H,{blick:true, zu:r.b, pose:{pose:"angriff",prog:q<0.6?0.2:0.55}, vx:rx*stemm, vy:ry*stemm});
        setze(r.b,G,{blick:true, zu:r.a, pose:q<0.6?{pose:"angriff",prog:0.6*scDsRampe(q,0,0.6)}:{pose:"treffer",prog:Math.min(0.9,q-0.6)}, vx:-rx*vor, vy:-ry*vor, kipp:q>0.6&&q<1.6?vz*0.22:0, blitz:q>0.6&&q<0.75});
        setze(dritter,pv,{zu:r.b, pose:{pose:"steh"}});
        rg.gruppen.push({art:r.art, teil:[r.a,r.b,dritter], r, q});
        continue;
      }
      const gap=scDsGap(r.a,r.b,SC_DS_BILD.abstand[r.art]||0.85);
      let a, b;
      if(istAct(r.a,pa)){ a=pa; b={x:pa.x+rx*gap, y:pa.y+ry*gap}; }
      else if(istAct(r.b,pb)){ b=pb; a={x:pb.x-rx*gap, y:pb.y-ry*gap}; }
      else { const mx=(pa.x+pb.x)/2, my=(pa.y+pb.y)/2; a={x:mx-rx*gap/2,y:my-ry*gap/2}; b={x:mx+rx*gap/2,y:my+ry*gap/2}; }
      if(r.art==="duell"){
        const D={a:{vor:0,pose:{pose:"steh"},kipp:0,blitz:false}, b:{vor:0,pose:{pose:"steh"},kipp:0,blitz:false}};
        for(const h of r.schlaege){
          const d=T-(r.t0+h.t); if(d<-0.6||d>0.8)continue;
          const V=D[h.von===r.a?"a":"b"], N=D[h.an===r.a?"a":"b"];
          if(d<0.45){ V.vor=d<-0.3?-0.2*scDsRampe(d,-0.6,-0.3):d<0?-0.2+0.75*scDsRampe(d,-0.3,0):0.55*(1-scDsRampe(d,0.15,0.45)); V.pose={pose:"angriff",prog:scDsRampe(d,-0.6,0.4)}; }
          if(d>=0){ if(h.trifft){ N.vor=-0.45*scDsRampe(d,0,0.12)*(1-scDsRampe(d,0.45,0.8)); N.pose={pose:"treffer",prog:d/0.8}; N.kipp=d<0.5?-0.2:0; N.blitz=d<0.16; }
            else N.vor=-0.3*(1-scDsRampe(d,0.4,0.8)); }
        }
        if(r.verlierer&&T>=r.fall){
          const V=D[r.verlierer===r.a?"a":"b"], W=D[r.verlierer===r.a?"b":"a"], d=T-r.fall;
          const kann=typeof isiDsKannFallen==="function"&&isiDsKannFallen(r.verlierer);
          V.vor=-0.5*scDsRampe(d,0,0.35); V.pose={pose:"tod",prog:Math.min(0.999,d/0.7)}; V.kipp=(kann?0:-1.2)*scDsRampe(d,0,0.5); V.blitz=false; V.unten=true;
          W.vor=0; W.pose={pose:"steh"}; W.kipp=0;
        }
        for(const [k,u,p,v] of [["a",r.a,a,1],["b",r.b,b,-1]]){ const o=D[k];
          setze(u,p,{zu:u===r.a?r.b:r.a, pose:o.pose, vx:rx*v*o.vor, vy:ry*v*o.vor, kipp:v*vz*o.kipp, blitz:o.blitz, unten:o.unten}); }
        if(!rg.duell)rg.duell=r;
      } else if(r.art==="rangelei"){
        const w=Math.sin(q*3.4)*0.36*scDsRampe(q,0,0.4);
        for(const [u,p,v] of [[r.a,a,1],[r.b,b,-1]])setze(u,p,{zu:u===r.a?r.b:r.a, pose:{pose:"walk",prog:(q*1.4+(v>0?0:0.5))%1}, vx:rx*w, vy:ry*w, kipp:v*vz*0.09, geht:true});
      } else {
        const vor=0.3*scDsRampe(q,0,0.25)*(1-scDsRampe(q,0.45,0.8));
        const A=fr.a.figuren[S.idx.get(r.a)], B=fr.a.figuren[S.idx.get(r.b)];
        setze(r.a,a,{zu:r.b, pose:A.pose, vx:rx*vor, vy:ry*vor}); setze(r.b,b,{zu:r.a, pose:B.pose});
      }
      rg.gruppen.push({art:r.art, teil:[r.a,r.b], r, q});
    }
    return rg;
  }
  const S_hat=(fr,u)=>fr.S.heim.get(u);
  // Wer gerade im Streit steckt, steht dort, wo die Bild-Regie ihn hinstellt, sonst (unterwegs) wo die Rechnung ihn hat.
  function scDsOrt(fr,rg,u,p,dt){
    if(!fr)return null;
    if(!fr.S.bildOrt)fr.S.bildOrt=new WeakMap();
    let ziel=rg&&rg.orte.get(u), frei=null;
    if(!ziel){
      const i=fr.S.idx.get(u), A=fr.a.figuren[i]; if(!A||!A.busy){ fr.S.bildOrt.delete(u); return null; }
      const B=fr.b.figuren[i]||A;
      frei={x:A.x+(B.x-A.x)*fr.k, y:A.y+(B.y-A.y)*fr.k, zu:A.zu, pose:A.pose, vx:0, vy:0, kipp:0, geht:A.geht||(A.pose&&A.pose.pose==="walk")||Math.hypot(B.x-A.x,B.y-A.y)>0.05};
      // Wer nur herumsteht, verdeckt keinen Act: waagerecht auf dem Schirm mindestens eine Koerperbreite daneben.
      if(rg&&!frei.zu)for(const pl of SC_DS_PLATZ){
        const h=S_hat(fr,u); if(h&&Math.hypot(h.x-pl.x,h.y-pl.y)<0.15)continue;
        const ax=frei.x-pl.x, ay=frei.y-pl.y, quer=ax*rg.ex+ay*rg.ey;
        if(Math.hypot(ax,ay)<1.7&&Math.abs(quer)<1.15){ const mehr=(quer<0?-1.15:1.15)-quer; frei.x+=rg.ex*mehr; frei.y+=rg.ey*mehr; }
      }
      ziel=frei;
    }
    // Eigener Bild-Ort: die Laufregel der Buehne zieht jede Figur sonst gleichzeitig zu ihrem Warteplatz zurueck.
    const alt=fr.S.bildOrt.get(u)||{x:p.x,y:p.y};
    const dx=ziel.x-alt.x, dy=ziel.y-alt.y, d=Math.hypot(dx,dy), v=dt>0?Math.min(d,Math.max(3.2,d*5)*dt):d;
    if(d>0.01){ alt.x+=dx/d*v; alt.y+=dy/d*v; }
    fr.S.bildOrt.set(u,alt); p.x=alt.x; p.y=alt.y;
    const geht=ziel.geht||d-v>0.15;
    p.bewegt=geht; if(geht&&d>0.01){ p.vx=dx/d; p.vy=dy/d; }
    // Noch auf dem Weg: erst hinlaufen, dann die Pose.
    const unterwegs=!frei&&d-v>0.45;
    return {schaut:frei?!geht:(!unterwegs||!!ziel.blick), pose:unterwegs?null:ziel.pose, zu:ziel.zu, geht:unterwegs||(!!frei&&geht), vx:ziel.vx, vy:ziel.vy, kipp:unterwegs?0:ziel.kipp, blitz:ziel.blitz, unten:ziel.unten, teil:!frei};
  }
  // Die Pose an der Figur: Schuetzen und Zauberer rempeln (ihre Angriffs-Bilder schiessen), Fallen nur mit unblutigen Bildern.
  function scDsPoseSetzen(u,o){
    const P=o&&o.pose; if(!P||P.pose==="walk"||P.pose==="steh")return ()=>{};
    const alt={art:u.vizArt, prog:u.vizArtProg, lunge:u.lunge};
    let art=P.pose, prog=P.prog!=null?P.prog:Math.min(0.999,(P.seit||0)/0.6), sprung=0;
    if(art==="angriff"&&typeof isiDsRempler==="function"&&isiDsRempler(u)){ art="walk"; sprung=Math.sin(Math.PI*Math.min(1,prog))*5; }
    if(art==="tod"&&!(typeof isiDsKannFallen==="function"&&isiDsKannFallen(u))){ art="treffer"; prog=0.45; }
    u.vizArt=art; u.vizArtProg=Math.max(0,Math.min(0.999,prog)); u.lunge=0;
    if(sprung)ctx.translate(0,-sprung);
    return ()=>{ if(alt.art===undefined)delete u.vizArt; else u.vizArt=alt.art; if(alt.prog===undefined)delete u.vizArtProg; else u.vizArtProg=alt.prog; u.lunge=alt.lunge; };
  }
  // Ein kleiner Schluessel-Satz im Format des Kerns, damit 20-08 das Duell, die Rufe und die Karten zeichnet.
  function scDsAnzeige(fr,rg){
    if(!fr)return null;
    const A=fr.a, ort=(u)=>{ const q=A.figuren[fr.S.idx.get(u)]; return q?{x:q.x,y:q.y}:{x:13,y:5}; };
    const r=rg&&rg.duell, k=r&&scDsKraft(r,rg.T), passt=(x)=>k&&x.a===r.a&&x.b===r.b;
    const szenen=A.szenen.map(x=>x.art==="duell"&&passt(x)?{...x,kraft:k}:x), nachbild=A.nachbild&&passt(A.nachbild)?{...A.nachbild,kraft:k}:A.nachbild;
    // Erst wenn der letzte Schlag sitzt, steht der Sieger auf der Tafel.
    return {t:A.t, frustAn:fr.S.d.frustAn, szenen, nachbild, zeichen:A.zeichen, wuensche:new Map(), helfer:[], schiriF:null, c:{ort, bild:ort},
      figuren:{get:(u)=>({u,name:u.n}), values:()=>[]}};
  }
  // Worauf die Kamera haelt: Duell vor Rangelei vor Abblocken vor Stoss.
  function scDsBlickziel(rg){
    const g=rg&&rg.gruppen[0]; if(!g)return null;
    const P=rg.orte.get(g.teil[0]), Q=rg.orte.get(g.teil[1]); if(!P||!Q)return null;
    return {x:(P.x+Q.x)/2, y:(P.y+Q.y)/2, stark:SC_DS_BILD.rang[g.art]};
  }
  // Unbeteiligte, die eine Streitszene auf dem Schirm verdecken (Fluegel, grosse Koerper, Figuren davor oder dahinter).
  function scDsBlasse(kr,rg,figuren){
    const aus=new Set(); if(!rg||!rg.gruppen.length)return aus;
    const teil=new Set(); for(const g of rg.gruppen)for(const u of g.teil)teil.add(u);
    const kasten=(f)=>{ const b=scP(kr,f.p.x,f.p.y,SC_W.ZB), h=kr.fig*88*showcaseZ(f.u), w=Math.max(h*0.62,2*scRadius(f.u)*kr.T); return [b[0]-w/2,b[1]-h,b[0]+w/2,b[1]]; };
    const szene=figuren.filter(f=>teil.has(f.u)).map(kasten);
    for(const f of figuren){
      if(teil.has(f.u))continue;
      const k=kasten(f), luft=(k[2]-k[0])*0.25;
      if(szene.some(q=>k[0]-luft<q[2]&&k[2]+luft>q[0]&&k[1]<q[3]+10&&k[3]>q[1]-10))aus.add(f.u);
    }
    return aus;
  }
  let SC_DS_KARTEN=null;
  function scDsZeichnen(kr,fr,rg,farben){
    const d=scDsAnzeige(fr,rg); if(!d||typeof dsZeichne!=="function")return;
    if(!SC_DS_KARTEN)SC_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const K=SC_DS_KARTEN, ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    // Beim Streit sitzt der Spruch knapp ueber dem Kopf (die Figur steht nah an der Kamera) und nie unter der Punktetafel.
    const streit=new Set(); for(const x of d.szenen)if(DS_FRUST_SZENEN.includes(x.art)){ streit.add(x.a); streit.add(x.b); }
    const schirm=(u)=>{ const q=scSt.pos.get(u)||d.c.ort(u), b=scP(kr,q.x,q.y,SC_W.ZB); return {x:b[0], y:b[1], h:kr.fig*(streit.has(u)?56:88)*showcaseZ(u)}; };
    dsZeichne(ctx,d,{w:W,h:H*1.45,schirm,farbe:(u)=>farben[u.side===1?1:0],oben:H*0.02/1.45,spruchOben:H*0.17,tafel:true,karten:{gelb:ok(K.gelb),rot:ok(K.rot)}});
    // Zusaetze des Showcase-Bilds: Treffer-Blitz, Sterne ueber dem Gefallenen, Schrift zum Schieben und Abblocken.
    const m=H/1080, text=(t,x,y,px,farbe)=>{ ctx.save(); ctx.font="700 "+px+"px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineWidth=px*0.22; ctx.lineJoin="round"; ctx.strokeStyle="rgba(10,8,14,.92)"; ctx.strokeText(t,x,y); ctx.fillStyle=farbe; ctx.fillText(t,x,y); ctx.restore(); };
    for(const [u,o] of rg?rg.orte:[]){
      const a=schirm(u);
      if(o.blitz){ ctx.save(); ctx.globalCompositeOperation="lighter"; const R=a.h*0.55, g=ctx.createRadialGradient(a.x,a.y-a.h*0.55,0,a.x,a.y-a.h*0.55,R); g.addColorStop(0,"rgba(255,245,200,.95)"); g.addColorStop(1,"rgba(255,170,60,0)"); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(a.x,a.y-a.h*0.55,R,0,6.2832); ctx.fill(); ctx.restore(); }
      if(o.unten&&typeof dsSterne==="function")dsSterne(ctx,a.x,a.y-a.h*0.6,30*m,rg.T);
    }
    for(const g of rg?rg.gruppen:[])if(g.art==="abschirmen"){
      const H2=schirm(g.teil[0]), G=schirm(g.teil[1]), x=(H2.x+G.x)/2, y=H2.y-H2.h*0.6, k=scDsRampe(g.q,0.6,1.1);
      if(g.q>0.6&&k<1&&typeof dsStrahlen==="function")dsStrahlen(ctx,x,y,H2.h*0.8,k);
      // Unter den Figuren, damit die Schrift in der Nahaufnahme nicht aus dem Bild faellt.
      text(g.q>0.6?g.teil[0].n+" blockt ab!":g.teil[0].n+" stellt sich vor "+g.teil[2].n+"!",x,Math.max(H2.y,G.y)+62*m,44*m,"#ffd34d");
    }
  }
  // </hash-aus>
