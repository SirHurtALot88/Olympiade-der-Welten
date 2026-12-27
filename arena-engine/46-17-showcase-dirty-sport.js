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
    schritte:8, gehMs:2.8, stehM:0.9, ringM:2.3, haeufigkeit:0.02, rangeleiAb:22, duellAb:32, duellLust:2, schutzFrueh:0.3,
    dauer:Object.freeze({rangelei:Object.freeze([3,5]), duell:Object.freeze([7,9])}),
    actAnteil:0.45, applausAbCharisma:65, applausZurueck:0.5, zeitstrafeDurchgaenge:3, wiederholung:Object.freeze([1,0.7,0.5]),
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
      frames:[], meldungen:new Map(), bonus:new Map(), bonusListe:new Map(), verloren:new Map(), paarZahl:new Map(), taeter:new Map(), liste:TEILNEHMER.slice(), idx:new Map()};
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
        if(art==="tackling"||art==="rangelei"||art==="duell")return !istAct(a)||!!(S.d&&S.d.figuren.get(a)&&S.taeter.get(a)===b);
        return !istAct(a);
      },
      vorrang:(a,b)=>istAct(b),
      haeufigkeit:W.haeufigkeit*Math.max(1,Math.min(2,12/Math.max(2,S.liste.length))), rangeleiAb:W.rangeleiAb, duellAb:W.duellAb, duellLust:W.duellLust, schutzFrueh:W.schutzFrueh, dauer:W.dauer,
      bleibt:(u)=>istAct(u),
      abgelenkt:(u)=>istAct(u),
      // Auf der Buehne ist schon der offene Stoss verboten.
      foul:(art,a,b,{dreckig})=>art==="nachtreten"?"krass":art==="trick"?"heimlich":"dreckig",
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
    for(const u of S.liste){ dsFigur(S.d,u,{name:u.n, seite:u.side, p:kontaktSpielerMap.get(u)}); S.nachName.set(u.n,u); }
    return S;
  }
  // Neue Runde: neue Acts, neue Plaetze. Offene Szenen enden mit dem alten Auftritt.
  function scDsRunde(S,r,akt,rollen,sab){
    S.akt=akt; S.runde=r;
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
    if(dsBenommen(d,u)>0)return;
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
      dsTakt(d,h);
      // Stehen Gegner beim Act ohnehin nebeneinander, kann es auch so passieren.
      for(const s of [0,1]){ const b=S.akt[s]; if(!b)continue; for(const u of S.liste)if(u.side!==b.side&&dsNah(d,u,b)&&!S.sabo.get(u))dsGelegenheit(d,u,b); }
      for(const s of [0,1]){
        const b=S.akt[s]; if(!b)continue;
        const sz=dsSzeneVon(d,b), ringt=sz&&(sz.art==="rangelei"||sz.art==="duell"), benommen=dsBenommen(d,b)>0;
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
    return {stoesse:zaehl("tackling"), stoesseSitzen:zaehl("tackling",e=>e.ausgang==="sitzt"), rangeleien:zaehl("rangelei"), duelle:zaehl("duell"),
      rettungen:zaehl("rettung"), hilfen:zaehl("hilfe")+zaehl("aufhelfen"), karten:S.d.karten.map(k=>({...k})),
      ermahnungen:[...S.d.figuren.values()].reduce((s,f)=>s+f.z.ermahnt,0), verloren:je(S.verloren), verhindert:je(S.bonus), frames:S.frames.length,
      ereignisse:S.log.map(e=>({...e}))};
  }
  // Je enthuelltem Durchgang: Verhindertes in den eigenen Wert, die Szenen in den Ticker (nur aus showcaseDoppelTick).
  function scDsTick(DP,gi){
    const S=DP.ds; if(!S)return;
    for(const b of S.bonusListe.get(gi)||[])b.u.summe=Math.round(((b.u.summe||0)+b.pkt)*10)/10;
    const sch=S.sc&&S.sc.schiri;
    for(const e of S.meldungen.get(gi)||[]){
      if(e.art==="sucht"||e.art==="ablassen"||e.art==="ausweichen")continue;
      const u=e.ua||e.ub; if(!e.text||!u)continue;
      const pfiff=e.art==="karte"||e.art==="ermahnung"||e.art==="pfiff";
      feed(u.side,e.text,e.art==="duell"||e.art==="karte"||e.art==="nachtreten",pfiff&&sch?"Schiedsrichter · "+sch.name:undefined,pfiff?"schiri":"sabotage");
    }
  }

  // <hash-aus> ---------------- Bild (nur Anzeige, liest die festgehaltenen Schritte) ----------------
  // Der festgehaltene Schritt zum gezeigten Durchgang; `ph` 0..1 = wie weit der Durchgang im Bild ist.
  function scDsFrame(DP,gi,ph){
    const S=DP&&DP.ds; if(!S||!S.frames.length||gi==null||gi<0)return null;
    const K=S.W.schritte, x=Math.max(0,Math.min(S.frames.length-1,gi*K+Math.min(K-0.001,ph*K))), i=Math.floor(x);
    return {S, a:S.frames[i], b:S.frames[Math.min(S.frames.length-1,i+1)], k:x-i};
  }
  // Wer gerade im Streit steckt, steht dort, wo die Rechnung ihn hat. Rueckgabe: {pose, zu, geht} oder null.
  function scDsOrt(fr,u,p,dt){
    if(!fr)return null;
    const i=fr.S.idx.get(u), A=fr.a.figuren[i]; if(!A||!A.busy)return null;
    const B=fr.b.figuren[i]||A, x=A.x+(B.x-A.x)*fr.k, y=A.y+(B.y-A.y)*fr.k, dx=x-p.x, dy=y-p.y, d=Math.hypot(dx,dy);
    const v=dt>0?Math.min(d,Math.max(3.2,d*5)*dt):d;
    if(d>0.01){ p.x+=dx/d*v; p.y+=dy/d*v; }
    const geht=A.geht||d-v>0.15||(A.pose&&A.pose.pose==="walk")||Math.hypot(B.x-A.x,B.y-A.y)>0.05;
    p.bewegt=geht; if(geht&&d>0.01){ p.vx=dx/d; p.vy=dy/d; }
    let vx=0, vy=0;
    if(A.zu){ const j=fr.S.idx.get(A.zu), Z=fr.a.figuren[j]; if(Z){ const l=Math.hypot(Z.x-x,Z.y-y)||1; vx=(Z.x-x)/l*A.vor; vy=(Z.y-y)/l*A.vor; } }
    return {pose:A.pose, zu:A.zu, geht, vx, vy};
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
  function scDsAnzeige(fr,w){
    if(!fr)return null;
    const A=fr.a, ort=(u)=>{ const q=A.figuren[fr.S.idx.get(u)]; return q?{x:q.x,y:q.y}:{x:13,y:5}; };
    return {t:A.t, szenen:A.szenen, nachbild:A.nachbild, zeichen:A.zeichen, wuensche:new Map(), helfer:[], schiriF:null, c:{ort, bild:ort},
      figuren:{get:(u)=>({u,name:u.n}), values:()=>[]}};
  }
  // Worauf die Kamera haelt: Duell vor Rangelei vor Stoss vor Rettung.
  function scDsBlickziel(fr){
    if(!fr)return null;
    const rang={duell:4,rangelei:3,tackling:2,abschirmen:2,hilfe:1};
    let s=null; for(const x of fr.a.szenen)if(rang[x.art]&&(!s||rang[x.art]>rang[s.art]))s=x;
    const n=fr.a.nachbild, a=s?s.a:n&&n.a, b=s?s.b:n&&n.b; if(!a||!b)return null;
    const P=fr.a.figuren[fr.S.idx.get(a)], Q=fr.a.figuren[fr.S.idx.get(b)]; if(!P||!Q)return null;
    return {x:(P.x+Q.x)/2, y:(P.y+Q.y)/2, stark:s?rang[s.art]:4};
  }
  let SC_DS_KARTEN=null;
  function scDsZeichnen(kr,fr,farben){
    const d=scDsAnzeige(fr); if(!d||typeof dsZeichne!=="function")return;
    if(!SC_DS_KARTEN)SC_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const K=SC_DS_KARTEN, ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    const schirm=(u)=>{ const q=scSt.pos.get(u)||d.c.ort(u), b=scP(kr,q.x,q.y,SC_W.ZB); return {x:b[0], y:b[1], h:kr.fig*88*showcaseZ(u)}; };
    dsZeichne(ctx,d,{w:W,h:H,schirm,farbe:(u)=>farben[u.side===1?1:0],oben:H*0.02,karten:{gelb:ok(K.gelb),rot:ok(K.rot)}});
  }
  // </hash-aus>
